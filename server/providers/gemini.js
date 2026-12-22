// Google's Lyria models, through the Gemini API's Interactions endpoint.
// Docs: https://ai.google.dev/gemini-api/docs/music-generation
import { call, ProviderError } from './http.js';

const ROOT = 'https://generativelanguage.googleapis.com/v1beta/interactions';

// Audio can arrive in `output_audio` or inside a list of steps or outputs.
export function findAudio(node) {
  if (!node || typeof node !== 'object') return null;
  if (typeof node.data === 'string' && (node.type === 'audio' || /^audio\//.test(node.mime_type ?? node.mimeType ?? ''))) return node;
  for (const v of Object.values(node)) {
    const hit = findAudio(v);
    if (hit) return hit;
  }
  return null;
}

async function create(body, { key, fetcher, pause = 3000 }) {
  const headers = { 'x-goog-api-key': key, 'Content-Type': 'application/json' };
  let job = await (await call('Google', ROOT, { method: 'POST', headers, body: JSON.stringify(body) }, fetcher)).json();
  const deadline = Date.now() + 280_000;
  while (['in_progress', 'queued', 'pending'].includes(job.status) && Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, pause));
    job = await (await call('Google', `${ROOT}/${encodeURIComponent(job.id)}`, { headers }, fetcher)).json();
  }
  if (job.status === 'failed') throw new ProviderError(`Google could not make this audio. It said: ${job.errors?.[0]?.message ?? job.errors?.[0]?.code ?? 'no reason given'}`);
  const audio = findAudio(job.output_audio ? { ...job.output_audio, type: 'audio' } : job.steps ?? job.outputs ?? job);
  if (!audio) throw new ProviderError('Google finished but sent no audio. The prompt may have been blocked; artist names and well-known lyrics often are.');
  return { audio: Buffer.from(audio.data, 'base64'), mime: audio.mime_type ?? audio.mimeType ?? 'audio/mpeg', seed: null, ref: job.id ?? null };
}

const compose = ({ kind, prompt, lyrics, seconds }) => [
  prompt,
  kind === 'song' && lyrics?.trim() ? `Lyrics:\n${lyrics}` : '',
  seconds ? `Length: about ${Math.round(seconds)} seconds.` : '',
].filter(Boolean).join('\n\n');

export default {
  id: 'gemini',
  name: 'Google Gemini API',
  env: 'GEMINI_API_KEY',
  engines: [
    {
      id: 'lyria-4',
      name: 'Lyria 4',
      kinds: ['song', 'music', 'bgm'],
      seconds: [30, 300],
      options: ['edit'],
      price: { perTake: 0.1 },
      licence: 'Google claims no ownership. The audio carries a hidden watermark.',
      tip: 'Follows timing notes such as “the chorus kicks in at 22 seconds”. Can change one part of a take you already made.',
      generate: (req, ctx) => create({
        model: 'lyria-4',
        input: req.editOf ? req.prompt : compose(req),
        ...(req.editOf && { previous_interaction_id: req.editOf }),
      }, ctx),
    },
    {
      id: 'lyria-3-clip',
      name: 'Lyria 3 Clip',
      kinds: ['bgm', 'music', 'song', 'instrument'],
      seconds: [30, 30],
      options: [],
      price: { perTake: 0.04 },
      licence: 'Google claims no ownership. The audio carries a hidden watermark.',
      tip: 'Always 30 seconds. A cheap way to test a prompt before a full Lyria 4 take.',
      generate: (req, ctx) => create({ model: 'lyria-3-clip-preview', input: compose({ ...req, seconds: 0 }) }, ctx),
    },
  ],
};
