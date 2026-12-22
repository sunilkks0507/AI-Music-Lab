// One function per instrument. Each returns a mono note as a Float32Array.
import { SR, noise, osc, partials, pluck, env, shape, drive, filter, sum, gain } from './dsp.js';

const vibrato = (freq, rate, depth, delay = 0.25) => (t) =>
  freq * (1 + depth * Math.min(1, Math.max(0, (t - delay) / 0.4)) * Math.sin(2 * Math.PI * rate * t));

const VOWELS = {
  a: [[800, 1], [1250, 0.55], [2700, 0.25]],
  e: [[480, 1], [1900, 0.45], [2600, 0.3]],
  i: [[320, 1], [2250, 0.4], [3000, 0.3]],
  o: [[500, 1], [880, 0.6], [2600, 0.12]],
  u: [[350, 1], [750, 0.4], [2500, 0.08]],
};

export function sing(dur, freq, rand, { vowel = 'a', breath = 0.05, soft = false } = {}) {
  const slide = (t) => vibrato(freq, 5.4, 0.011)(t) * (1 - 0.06 * Math.exp(-t / 0.035));
  const source = sum(gain(osc(dur, slide, 'saw'), 0.5), gain(noise(dur, rand), breath));
  const bands = VOWELS[vowel].map(([hz, level]) => gain(filter(source.slice(), 'band', hz * (freq > 300 ? 1.08 : 1), 7), level * 2.4));
  const out = filter(sum(...bands, gain(osc(dur, slide), 0.22)), 'low', soft ? 2600 : 5200);
  return env(out, { a: 0.045, r: 0.09 });
}

const PLAYERS = {
  piano: (d, f, r) => {
    const long = Math.max(0.5, Math.min(3.2, 520 / f));
    const tone = partials(d + 0.25, f, [[1, 1, long], [2.001, 0.5, long * 0.7], [3.003, 0.28, long * 0.5], [4.008, 0.16, long * 0.36], [5.015, 0.09, long * 0.27], [6.03, 0.05, 0.2]]);
    const hammer = env(filter(noise(0.03, r), 'low', 2400), { a: 0.001, r: 0.025 });
    return env(sum(tone, gain(hammer, 0.18)), { a: 0.002, r: 0.22 });
  },
  epiano: (d, f) => {
    const n = d + 0.2;
    const mod = partials(n, f, [[1, 1, 1.2]]);
    const out = osc(n, f);
    for (let i = 0; i < out.length; i++) out[i] = Math.sin((2 * Math.PI * f * i) / SR + mod[i] * 1.1) * Math.exp(-i / SR / 1.5);
    return env(shape(out, (t) => 1 + 0.12 * Math.sin(2 * Math.PI * 4.6 * t)), { a: 0.004, r: 0.18 });
  },
  organ: (d, f) => env(gain(partials(d, f, [[1, 1, 99], [2, 0.7, 99], [3, 0.35, 99], [4, 0.3, 99], [6, 0.12, 99]]), 0.4), { a: 0.02, r: 0.06 }),
  harmonium: (d, f) => env(filter(gain(sum(osc(d, f * 1.002, 'saw'), osc(d, f * 0.997, 'square'), osc(d, f * 2, 'saw')), 0.24), 'low', 2100), { a: 0.09, r: 0.12 }),
  guitar: (d, f, r) => env(pluck(d + 0.5, f, r, { bright: 0.42, sustain: 0.9965 }), { a: 0.001, r: 0.25 }),
  eguitar: (d, f, r) => env(filter(drive(pluck(d + 0.2, f, r, { bright: 0.75, sustain: 0.999 }), 7), 'low', 3400), { a: 0.002, r: 0.1 }),
  sitar: (d, f, r) => {
    const bend = d > 0.45 ? (t) => 1 + 0.06 * Math.sin(Math.PI * Math.min(1, Math.max(0, (t - 0.12) / 0.4))) : undefined;
    const main = pluck(d + 0.9, f, r, { bright: 0.95, sustain: 0.9985, bend });
    // The sitar's flat bridge adds a bright edge that fades with the note.
    const buzz = gain(filter(drive(main.slice(), 9), 'high', 1800), 0.3);
    const ring = pluck(d + 0.9, f * 2, r, { bright: 0.6, sustain: 0.999 });
    return env(filter(sum(main, buzz, gain(ring, 0.18)), 'high', 160), { a: 0.001, r: 0.5 });
  },
  harp: (d, f, r) => env(sum(pluck(d + 0.8, f, r, { bright: 0.28, sustain: 0.998 }), gain(partials(d + 0.8, f, [[1, 1, 0.7]]), 0.35)), { a: 0.001, r: 0.4 }),
  bell: (d, f) => env(gain(partials(d + 1.4, f, [[1, 0.8, 1.6], [2.76, 0.45, 0.8], [5.4, 0.25, 0.4], [8.93, 0.1, 0.2]]), 0.8), { a: 0.001, r: 0.6 }),
  marimba: (d, f) => env(partials(0.9, f, [[1, 1, 0.22], [3.93, 0.3, 0.07], [9.2, 0.1, 0.03]]), { a: 0.001, r: 0.1 }),
  flute: (d, f, r) => {
    const v = vibrato(f, 5, 0.007);
    const tone = sum(osc(d, v), gain(osc(d, (t) => v(t) * 2), 0.22), gain(osc(d, (t) => v(t) * 3), 0.08));
    return env(sum(gain(tone, 0.7), gain(filter(noise(d, r), 'band', f * 2, 1.4), 0.22)), { a: 0.07, r: 0.09 });
  },
  violin: (d, f) => {
    const v = vibrato(f, 5.8, 0.009, 0.15);
    return env(sum(gain(filter(osc(d, v, 'saw'), 'low', 4200), 0.45), gain(filter(osc(d, v, 'saw'), 'band', 1100, 1.5), 0.4)), { a: 0.09, r: 0.12 });
  },
  strings: (d, f) => {
    const layer = [0.994, 1, 1.0065].map((x, i) => osc(d + 0.4, vibrato(f * x, 4.6 + i * 0.4, 0.005), 'saw'));
    return env(filter(gain(sum(...layer), 0.26), 'low', Math.min(3600, f * 7)), { a: 0.28, r: 0.45 });
  },
  brass: (d, f) => env(filter(gain(sum(osc(d, f, 'saw'), osc(d, f * 1.004, 'saw')), 0.42), 'low', (t) => 500 + f * 5 * Math.min(1, t / 0.09), 0.9), { a: 0.03, r: 0.1 }),
  sax: (d, f, r) => env(sum(filter(gain(osc(d, vibrato(f, 5.2, 0.01), 'saw'), 0.6), 'band', 950, 0.8), gain(filter(noise(d, r), 'band', 1800, 1), 0.05)), { a: 0.04, r: 0.1 }),
  synth: (d, f) => env(filter(gain(sum(osc(d, f * 0.996, 'saw'), osc(d, f * 1.004, 'saw')), 0.4), 'low', (t) => 700 + 3600 * Math.exp(-t / 0.18), 1.6), { a: 0.004, d: 0.3, s: 0.5, r: 0.08 }),
  chip: (d, f) => env(gain(osc(d, f, 'square'), 0.35), { a: 0.002, d: 0.12, s: 0.55, r: 0.02 }),
  pad: (d, f) => env(filter(gain(sum(osc(d + 0.8, f * 0.995, 'saw'), osc(d + 0.8, f * 1.005, 'saw'), osc(d + 0.8, f / 2, 'triangle')), 0.24), 'low', (t) => 650 + 420 * Math.sin(t * 0.7)), { a: 0.6, r: 0.8 }),
  choir: (d, f, r) => env(gain(sum(...[0.996, 1.004].map((x) => sing(d + 0.4, f * x, r, { vowel: 'o', soft: true }))), 0.6), { a: 0.3, r: 0.4 }),
  bass: (d, f) => env(filter(sum(osc(d, f), gain(osc(d, f, 'saw'), 0.35)), 'low', 620), { a: 0.006, d: 0.5, s: 0.6, r: 0.06 }),
  voice: (d, f, r) => sing(d, f, r, { vowel: 'u', soft: true }),
};

export const DRUMS = {
  kick: (r, hard = 1) => env(sum(osc(0.34, (t) => 46 + 130 * Math.exp(-t / 0.028)), gain(env(noise(0.01, r), { a: 0.0005, r: 0.008 }), 0.25 * hard)), { a: 0.001, d: 0.12, s: 0, r: 0.05 }),
  snare: (r) => sum(env(gain(osc(0.14, (t) => 185 + 60 * Math.exp(-t / 0.02)), 0.55), { a: 0.001, d: 0.05, s: 0 }), env(filter(noise(0.22, r), 'high', 1500), { a: 0.001, d: 0.07, s: 0 })),
  brush: (r) => env(filter(noise(0.2, r), 'band', 3200, 0.6), { a: 0.015, d: 0.07, s: 0 }),
  clap: (r) => shape(filter(noise(0.25, r), 'band', 1500, 1.1), (t) => (t < 0.03 ? 0.7 * (1 - (t % 0.01) / 0.012) : 1) * Math.exp(-t / 0.07) * 1.6),
  hat: (r, open) => env(filter(noise(open ? 0.26 : 0.06, r), 'high', 7200), { a: 0.001, d: open ? 0.09 : 0.018, s: 0 }),
  shaker: (r) => env(filter(noise(0.09, r), 'band', 6000, 1), { a: 0.03, d: 0.02, s: 0 }),
  na: (r) => sum(gain(partials(0.4, 330, [[1, 0.5, 0.12], [2.01, 0.6, 0.1], [3.02, 0.3, 0.07]]), 0.8), gain(env(filter(noise(0.02, r), 'high', 2500), { a: 0.001, r: 0.015 }), 0.5)),
  ge: () => env(osc(0.45, (t) => 82 + 34 * Math.min(1, t / 0.18)), { a: 0.003, d: 0.17, s: 0, r: 0.05 }),
  taiko: (r) => sum(env(osc(0.9, (t) => 62 + 40 * Math.exp(-t / 0.04)), { a: 0.001, d: 0.28, s: 0 }), gain(env(filter(noise(0.12, r), 'low', 900), { a: 0.001, d: 0.03, s: 0 }), 0.9)),
};

// Which player answers to which words. The first match in a prompt leads.
export const INSTRUMENT_WORDS = [
  ['epiano', ['electric piano', 'rhodes', 'wurlitzer', 'epiano']], ['piano', ['piano']], ['harmonium', ['harmonium', 'accordion']], ['organ', ['organ']],
  ['eguitar', ['electric guitar', 'distorted guitar', 'distortion guitar']], ['guitar', ['guitar', 'ukulele', 'banjo', 'mandolin']],
  ['sitar', ['sitar', 'veena', 'sarod', 'tanpura']], ['harp', ['harp', 'santoor', 'kalimba']],
  ['bell', ['bell', 'bells', 'glockenspiel', 'music box', 'chime', 'chimes', 'vibraphone']], ['marimba', ['marimba', 'xylophone']],
  ['flute', ['flute', 'bansuri', 'clarinet', 'whistle']], ['violin', ['violin', 'cello', 'fiddle', 'viola']], ['strings', ['strings', 'string section', 'orchestra', 'orchestral']],
  ['brass', ['brass', 'trumpet', 'trombone', 'horn', 'horns']], ['sax', ['saxophone', 'sax', 'shehnai']],
  ['chip', ['8-bit', 'chiptune']], ['pad', ['pad', 'pads', 'drone']], ['synth', ['synth', 'synthesizer', 'synths', 'arpeggio synth']],
  ['choir', ['choir']], ['bass', ['bass', '808', 'bassline']],
];

// Comfortable middle note for each lead, as a MIDI number.
export const RANGE = { bass: 38, violin: 67, flute: 74, bell: 79, sitar: 60, guitar: 57, eguitar: 55, brass: 60, sax: 62, harmonium: 62, marimba: 69, pad: 55, strings: 57, choir: 60, chip: 72 };

const cache = new Map();
export function note(player, dur, freq, rand) {
  // Reusing identical notes keeps a 60-second track quick to make.
  const key = `${player}|${dur.toFixed(3)}|${freq.toFixed(2)}`;
  if (!cache.has(key)) {
    if (cache.size > 400) cache.clear();
    cache.set(key, PLAYERS[player](dur, freq, rand));
  }
  return cache.get(key);
}
export const clearNotes = () => cache.clear();
