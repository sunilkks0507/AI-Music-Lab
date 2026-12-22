import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { createLab } from '../server/index.js';
import { findAudio } from '../server/providers/gemini.js';

const reply = (body, type = 'application/json', status = 200) => new Response(typeof body === 'string' || body instanceof Uint8Array ? body : JSON.stringify(body), { status, headers: { 'content-type': type } });

async function start(t, answer = () => reply({})) {
  const envFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'lab-')), '.env');
  const calls = [];
  const server = createLab({ envFile, env: {}, pause: 1, fetcher: async (url, o = {}) => { calls.push({ url, headers: o.headers ?? {}, body: o.body && JSON.parse(o.body) }); return answer(url, calls.length); } });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = async (p, body, headers = { 'X-Music-Lab': '1' }) => { const r = await fetch(base + p, { method: 'POST', headers, body: JSON.stringify(body) }); return { status: r.status, body: await r.json() }; };
  return { base, post, calls, envFile, port: server.address().port };
}

test('serves the lab and nothing outside it', async (t) => {
  const { base, port } = await start(t);
  assert.match(await (await fetch(base)).text(), /AI Music Lab/);
  const raw = (p, host = `localhost:${port}`) => new Promise((ok) => http.get({ port, host: '127.0.0.1', path: p, headers: { host } }, (r) => { r.resume(); ok(r.statusCode); }));
  assert.equal(await raw('/..%2f.env.example'), 404);
  assert.equal(await raw('/..%2fserver%2findex.js'), 404);
  assert.equal(await raw('/%'), 400);
  assert.equal(await raw('/', 'evil.example'), 403);
});

test('saves a key without ever sending it back, and can remove it', async (t) => {
  const { base, post, envFile } = await start(t);
  fs.writeFileSync(envFile, '# mine\nOTHER=1\n');
  const r = await post('/api/keys', { provider: 'fal', key: ' secret-123 ' });
  assert.equal(r.body.find((p) => p.id === 'fal').connected, true);
  assert.ok(!(await (await fetch(`${base}/api/engines`)).text()).includes('secret-123'));
  assert.equal(fs.readFileSync(envFile, 'utf8'), '# mine\nOTHER=1\nFAL_KEY=secret-123\n');
  assert.equal((await post('/api/keys', { provider: 'fal', key: 'a\nEVIL=1' })).status, 400);
  await post('/api/keys', { provider: 'fal', key: '' });
  assert.equal(fs.readFileSync(envFile, 'utf8'), '# mine\nOTHER=1\n');
});

test('refuses requests from other sites, and without a key', async (t) => {
  const { post, calls } = await start(t);
  const req = { engine: 'eleven-sfx-3', kind: 'sfx', prompt: 'door' };
  assert.equal((await post('/api/generate', req, {})).status, 403);
  assert.match((await post('/api/generate', req)).body.error, /Add your ElevenLabs key/);
  assert.equal(calls.length, 0);
});

test('ElevenLabs effects: names v3 and passes settings', async (t) => {
  const { post, calls } = await start(t, () => reply(new Uint8Array([1, 2, 3]), 'audio/mpeg'));
  await post('/api/keys', { provider: 'elevenlabs', key: 'k' });
  const r = await post('/api/generate', { engine: 'eleven-sfx-3', kind: 'ambience', prompt: 'rain', seconds: 99, loop: true, influence: 0.8 });
  assert.equal(r.body.audio, 'AQID');
  assert.equal(r.body.cost, 0.06);
  assert.equal(calls[0].headers['xi-api-key'], 'k');
  assert.deepEqual(calls[0].body, { text: 'rain', duration_seconds: 30, prompt_influence: 0.8, loop: true, model_id: 'eleven_text_to_sound_v3' });
});

const falQueue = (file) => (url, n) => {
  if (url.endsWith('/status')) return reply({ status: n < 3 ? 'IN_QUEUE' : 'COMPLETED' });
  if (url.includes('/requests/')) return reply({ audio: { url: file }, seed: 42 });
  if (url === file) return reply(new Uint8Array([9]), 'application/octet-stream');
  return reply({ status_url: 'https://queue.fal.run/fal-ai/x/requests/1/status', response_url: 'https://queue.fal.run/fal-ai/x/requests/1' });
};

test('fal: waits in the queue, then fetches the file without the key', async (t) => {
  const { post, calls } = await start(t, falQueue('https://files.example/a.flac'));
  await post('/api/keys', { provider: 'fal', key: 'k' });
  const r = await post('/api/generate', { engine: 'ace-step-1.5', kind: 'song', prompt: 'folk, 96 BPM, F sharp minor', lyrics: '[Verse]\nनमस्ते', seconds: 60, seed: 42 });
  assert.equal(r.body.mime, 'audio/flac');
  assert.equal(r.body.seed, 42);
  assert.deepEqual(calls[0].body, { prompt: 'folk, 96 BPM, F sharp minor', lyrics: '[Verse]\nनमस्ते', duration: 60, bpm: 96, key_scale: 'F# Minor', seed: 42 });
  assert.equal(calls.at(-1).headers.Authorization, undefined);
});

test('fal: instrumentals are tagged by kind', async (t) => {
  const { post, calls } = await start(t, falQueue('https://files.example/a.mp3'));
  await post('/api/keys', { provider: 'fal', key: 'k' });
  await post('/api/generate', { engine: 'stable-audio-3', kind: 'instrument', prompt: 'solo flute', negative: 'drums', seconds: 10 });
  assert.equal(calls[0].body.prompt, 'TrackType: Instrument, solo flute');
  assert.equal(calls[0].body.negative_prompt, 'drums');
});

test('Lyria: finds the audio, and an edit points at the earlier take', async (t) => {
  const { post, calls } = await start(t, (url, n) => reply(n === 1 ? { id: 'i1', status: 'in_progress' } : { id: 'i1', status: 'completed', steps: [{ type: 'model_output', content: [{ type: 'text', text: 'la' }, { type: 'audio', mime_type: 'audio/mpeg', data: 'AQID' }] }] }));
  await post('/api/keys', { provider: 'gemini', key: 'k' });
  const r = await post('/api/generate', { engine: 'lyria-4', kind: 'song', prompt: 'softer drums', editOf: 'i0', lyrics: 'x', seconds: 60 });
  assert.equal(r.body.audio, 'AQID');
  assert.equal(r.body.ref, 'i1');
  assert.deepEqual(calls[0].body, { model: 'lyria-4', input: 'softer drums', previous_interaction_id: 'i0' });
  assert.equal(findAudio({ steps: [{ content: [{ type: 'text', text: 'no' }] }] }), null);
});

test('explains service errors in plain words', async (t) => {
  const { post } = await start(t, () => reply({ detail: { message: 'quota exceeded' } }, 'application/json', 401));
  await post('/api/keys', { provider: 'elevenlabs', key: 'k' });
  const r = await post('/api/generate', { engine: 'eleven-sfx-3', kind: 'sfx', prompt: 'door' });
  assert.equal(r.status, 502);
  assert.match(r.body.error, /rejected the key.*quota exceeded/);
});
