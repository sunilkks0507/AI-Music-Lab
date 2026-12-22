// fal.ai hosts open audio models behind one key.
// Docs: https://fal.ai/models/fal-ai/stable-audio-3/medium/text-to-audio/llms.txt
//       https://fal.ai/models/fal-ai/ace-step-1.5/llms.txt
//       https://fal.ai/docs/documentation/model-apis/inference/queue
import { call, clamp, ProviderError } from './http.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// The key goes only to fal's own queue, whatever address a response names.
const onQueue = (url) => {
  if (new URL(url).origin !== 'https://queue.fal.run') throw new ProviderError('fal.ai sent an unexpected address.');
  return url;
};

async function run(model, input, { key, fetcher, pause = 1500 }) {
  const headers = { Authorization: `Key ${key}`, 'Content-Type': 'application/json' };
  const job = await (await call('fal.ai', `https://queue.fal.run/${model}`, { method: 'POST', headers, body: JSON.stringify(input) }, fetcher)).json();
  const deadline = Date.now() + 280_000;
  for (;;) {
    const s = await (await call('fal.ai', onQueue(job.status_url), { headers }, fetcher)).json();
    if (s.status === 'COMPLETED') {
      if (s.error) throw new ProviderError(`fal.ai could not make this audio. It said: ${String(s.error).slice(0, 300)}`);
      break;
    }
    if (Date.now() > deadline) throw new ProviderError('fal.ai took longer than five minutes to answer.');
    await wait(pause);
  }
  const result = await (await call('fal.ai', onQueue(job.response_url), { headers }, fetcher)).json();
  const file = result.audio ?? result.audios?.[0]?.audio;
  if (!file?.url) throw new ProviderError('fal.ai finished but sent no audio.');
  const res = await call('fal.ai', file.url, {}, fetcher);
  const type = res.headers.get('content-type') ?? '';
  const guess = { mp3: 'audio/mpeg', wav: 'audio/wav', flac: 'audio/flac', ogg: 'audio/ogg' }[/\.(\w+)(?:\?|$)/.exec(file.url)?.[1]];
  return {
    audio: Buffer.from(await res.arrayBuffer()),
    mime: type.startsWith('audio/') ? type : guess ?? 'audio/mpeg',
    seed: result.seed ?? result.audios?.[0]?.seed ?? input.seed ?? null,
  };
}

const TRACK = { sfx: 'SFX', ambience: 'SFX', instrument: 'Instrument', bgm: 'Music', music: 'Music' };

export default {
  id: 'fal',
  name: 'fal.ai',
  env: 'FAL_KEY',
  engines: [
    {
      id: 'stable-audio-3',
      name: 'Stable Audio 3 Medium',
      kinds: ['bgm', 'instrument', 'music', 'ambience'],
      seconds: [1, 380],
      options: ['seed', 'negative'],
      price: { perTake: 0.0376 },
      licence: 'Commercial use allowed if your yearly revenue is under $1M.',
      tip: 'Not meant for clear vocals. Put unwanted sounds in “Leave out”.',
      generate: ({ kind, prompt, negative, seconds, seed }, ctx) => run('fal-ai/stable-audio-3/medium/text-to-audio', {
        prompt: /tracktype:/i.test(prompt) ? prompt : `TrackType: ${TRACK[kind] ?? 'Music'}, ${prompt}`,
        negative_prompt: negative ?? '',
        duration: clamp(seconds, 1, 380),
        ...(seed != null && { seed }),
      }, ctx),
    },
    {
      id: 'ace-step-1.5',
      name: 'ACE-Step 1.5',
      kinds: ['song', 'music', 'bgm'],
      seconds: [10, 600],
      options: ['seed'],
      // $0.0003 a second, doubled because "thinking" is on by default.
      price: { perSecond: 0.0006 },
      licence: 'MIT licence allows commercial use. Its makers ask you to check originality and say that AI was used.',
      tip: 'Reads the first 512 characters of the prompt. A tempo or key in your prompt is also sent as its own setting.',
      generate: ({ kind, prompt, lyrics, seconds, seed }, ctx) => {
        const bpm = /\b(\d{2,3})\s*bpm\b/i.exec(prompt)?.[1];
        const key = /\b([A-G])(?:\s?(sharp|flat)|(#|b))?\s(major|minor)\b/i.exec(prompt);
        const accidental = key && (key[2]?.toLowerCase() === 'sharp' || key[3] === '#' ? '#' : key[2] || key[3] ? 'b' : '');
        return run('fal-ai/ace-step-1.5', {
          prompt: prompt.slice(0, 512),
          lyrics: kind === 'song' && lyrics?.trim() ? lyrics.slice(0, 4096) : kind === 'song' ? '' : '[Instrumental]',
          duration: clamp(seconds, 10, 600),
          ...(bpm && { bpm: clamp(+bpm, 30, 300) }),
          ...(key && { key_scale: `${key[1].toUpperCase()}${accidental} ${key[4][0].toUpperCase()}${key[4].slice(1).toLowerCase()}` }),
          ...(seed != null && { seed }),
        }, ctx);
      },
    },
  ],
};
