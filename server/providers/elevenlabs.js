// Docs: https://elevenlabs.io/docs/api-reference/text-to-sound-effects/convert
//       https://elevenlabs.io/docs/api-reference/music/compose
import { call, clamp } from './http.js';

async function post(path, body, { key, fetcher }) {
  const res = await call('ElevenLabs', `https://api.elevenlabs.io/v1/${path}`, {
    method: 'POST',
    headers: { 'xi-api-key': key, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }, fetcher);
  return { audio: Buffer.from(await res.arrayBuffer()), mime: 'audio/mpeg', seed: null };
}

export default {
  id: 'elevenlabs',
  name: 'ElevenLabs',
  env: 'ELEVENLABS_API_KEY',
  engines: [
    {
      id: 'eleven-sfx-3',
      name: 'Sound Effects v3',
      kinds: ['sfx', 'ambience'],
      seconds: [0.5, 30],
      options: ['loop', 'influence'],
      price: { perSecond: 0.002 },
      licence: 'Commercial use needs a paid plan. Free-plan audio is for personal use.',
      tip: 'Words such as whoosh, impact, one-shot, drone and braam have specific meanings here.',
      generate: ({ prompt, seconds, loop, influence }, ctx) => post('sound-generation', {
        text: prompt,
        duration_seconds: clamp(seconds, 0.5, 30),
        prompt_influence: clamp(influence ?? 0.3, 0, 1),
        loop: Boolean(loop),
        // v2 is the default until it is removed on 1 March 2027, so name v3.
        model_id: 'eleven_text_to_sound_v3',
      }, ctx),
    },
    {
      id: 'eleven-music-2.5',
      name: 'Eleven Music v2.5',
      kinds: ['music', 'bgm', 'song', 'instrument'],
      seconds: [3, 600],
      options: [],
      price: { perSecond: 0.0025 },
      licence: 'Needs a paid plan. What you may release depends on the plan.',
      tip: 'Adds vocals unless you say “instrumental”. Put “solo” before an instrument to isolate it.',
      generate: ({ kind, prompt, lyrics, seconds }, ctx) => post('music', {
        prompt: kind === 'song' && lyrics?.trim() ? `${prompt}\n\nLyrics:\n${lyrics}` : prompt,
        music_length_ms: Math.round(clamp(seconds, 3, 600) * 1000),
        model_id: 'music_v2_5',
        // Left to the prompt on purpose: forgetting "instrumental" is a lesson.
        force_instrumental: false,
      }, ctx),
    },
  ],
};
