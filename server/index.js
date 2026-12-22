// The lab's local server: serves the pages and passes requests to the audio
// services, so your keys stay on this computer and out of the browser.
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { PROVIDERS, findEngine, costOf } from './providers/index.js';
import { readKeys, saveKey } from './keys.js';
import { ProviderError } from './providers/http.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };

export function createLab({ web = path.join(ROOT, 'web'), envFile = path.join(ROOT, '.env'), env = process.env, fetcher = fetch, pause } = {}) {
  const keyFor = (provider) => readKeys(envFile)[provider.env] || env[provider.env] || '';

  const engines = () => PROVIDERS.map((p) => ({
    id: p.id,
    name: p.name,
    env: p.env,
    connected: Boolean(keyFor(p)),
    engines: p.engines.map(({ generate, ...rest }) => rest),
  }));

  async function api(req, res, url) {
    if (req.method === 'GET' && url.pathname === '/api/engines') return json(res, 200, engines());
    if (req.method !== 'POST') return json(res, 404, { error: 'Not found.' });
    // Another website cannot send this header without permission, so it cannot
    // spend your credits by posting to this server in the background.
    if (req.headers['x-music-lab'] !== '1') return json(res, 403, { error: 'This request did not come from the lab.' });

    const body = await readJson(req);
    if (url.pathname === '/api/keys') {
      const provider = PROVIDERS.find((p) => p.id === body.provider);
      const value = String(body.key ?? '').trim();
      if (!provider) return json(res, 400, { error: 'Unknown service.' });
      if (/[\s"'=]/.test(value) || value.length > 400) return json(res, 400, { error: 'That does not look like a key. Copy it again without spaces or quotes.' });
      saveKey(envFile, provider.env, value);
      return json(res, 200, engines());
    }
    if (url.pathname === '/api/generate') {
      const found = findEngine(body.engine);
      if (!found) return json(res, 400, { error: 'Unknown engine.' });
      const { provider, engine } = found;
      const key = keyFor(provider);
      if (!key) return json(res, 400, { error: `Add your ${provider.name} key on the Tools page first.` });
      const prompt = String(body.prompt ?? '').trim();
      if (!prompt) return json(res, 400, { error: 'Write a prompt first.' });
      if (!engine.kinds.includes(body.kind)) return json(res, 400, { error: `${engine.name} does not make this kind of audio.` });
      const request = { ...body, prompt, seconds: Number(body.seconds) || engine.seconds[0] };
      const { audio, mime, seed, ref } = await engine.generate(request, { key, fetcher, pause });
      return json(res, 200, { audio: audio.toString('base64'), mime, seed, ref: ref ?? null, cost: costOf(engine, request.seconds), licence: engine.licence });
    }
    return json(res, 404, { error: 'Not found.' });
  }

  async function page(res, url) {
    let name;
    try { name = decodeURIComponent(url.pathname); } catch { return json(res, 400, { error: 'Bad address.' }); }
    const file = path.join(web, name === '/' ? 'index.html' : name);
    if (!file.startsWith(web + path.sep)) return json(res, 404, { error: 'Not found.' });
    try {
      const data = await fs.readFile(file);
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' });
      res.end(data);
    } catch {
      json(res, 404, { error: 'Not found.' });
    }
  }

  return http.createServer(async (req, res) => {
    try {
      // Only answer when addressed as this computer, which stops a website that
      // points its own name here from reading the lab.
      if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host ?? '')) return json(res, 403, { error: 'Open the lab at http://localhost.' });
      const url = new URL(req.url, 'http://localhost');
      await (url.pathname.startsWith('/api/') ? api(req, res, url) : page(res, url));
    } catch (err) {
      if (!(err instanceof ProviderError)) console.error(err);
      json(res, err instanceof ProviderError ? 502 : 500, { error: err instanceof ProviderError ? err.message : 'Something went wrong in the lab. The window running it shows the details.' });
    }
  });
}

function json(res, status, body) {
  if (res.headersSent) return res.end();
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}

async function readJson(req) {
  let text = '';
  req.setEncoding('utf8'); // keeps Hindi and other lyrics whole across chunks
  for await (const chunk of req) {
    text += chunk;
    if (text.length > 200_000) throw new ProviderError('That request is too long.');
  }
  try { return JSON.parse(text || '{}') ?? {}; } catch { throw new ProviderError('The lab could not read that request.'); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT) || 4321;
  const server = createLab();
  server.on('error', (err) => {
    console.error(err.code === 'EADDRINUSE' ? `Port ${port} is busy. The lab may already be running at http://localhost:${port}` : err);
    process.exit(1);
  });
  server.listen(port, '127.0.0.1', () => console.log(`AI Music Lab is running at http://localhost:${port}\nKeep this window open. Press Ctrl+C to stop.`));
}
