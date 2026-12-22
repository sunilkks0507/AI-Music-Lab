// What the Tools page says. Facts come from the project's research guide and
// were checked on this date. Update both together.
export const CHECKED = '22 December 2026';

export const PICKS = [
  { kind: 'Sound effects', first: 'ElevenLabs Sound Effects v3', second: 'Stable Audio 3 Small SFX', why: 'Follows prompts with several parts' },
  { kind: 'Background sound', first: 'ElevenLabs, with Loop on', second: 'Stable Audio 3 Medium', why: 'Makes loops with no audible join' },
  { kind: 'Background music', first: 'Stable Audio 3 Medium', second: 'Lyria 4', why: 'Built for instrumentals, low price' },
  { kind: 'Instruments', first: 'Stable Audio 3 Medium', second: 'Eleven Music, with “solo”', why: 'Has a tag for a single instrument' },
  { kind: 'Songs with lyrics', first: 'Lyria 4', second: 'ACE-Step 1.5, or Suno by import', why: 'Can change one part without redoing the song' },
];

export const SERVICES = {
  fal: { what: 'One key for two open models: Stable Audio 3 for instrumentals and ACE-Step 1.5 for songs. The cheapest place to start.', keys: 'https://fal.ai/dashboard/keys', cost: 'About $0.04 an instrumental, or $0.02 for 30 seconds of a song.' },
  elevenlabs: { what: 'Sound effects, seamless loops and music.', keys: 'https://elevenlabs.io/app/settings/api-keys', cost: 'About $0.01 for a five-second effect. The free plan includes 10,000 credits a month for sound effects.' },
  gemini: { what: 'Google’s Lyria models, for full songs and for changing one part of a song.', keys: 'https://aistudio.google.com/apikey', cost: '$0.10 a take with Lyria 4, edits included. $0.04 for a 30-second clip. Needs billing turned on.' },
};

export const OUTSIDE = [
  { name: 'Suno', url: 'https://suno.com', text: 'Strong for songs, but has no public API. Copy your prompt from the lab, make the song there, then import the file as a take. Free accounts get 7 trial downloads in total, for personal use only.' },
  { name: 'Udio', url: null, text: 'Skip for now, because downloads are turned off.' },
];

export const RIGHTS = [
  'Permission to sell a track is not the same as owning its copyright. A song made entirely by AI may not qualify for copyright. Lyrics you wrote yourself are yours.',
  'Rules differ by country, and Indian law has not been checked for this guide.',
  'The lab saves the tool, model, plan and licence note with each take, so you can show later what rights you had.',
  'Prices and terms change. Check the service’s own page before you pay or publish.',
];
