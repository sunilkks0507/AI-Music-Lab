// The practice engine: a free, offline synthesizer that reads a prompt with
// simple rules. It is not AI. It exists to teach one habit: whatever a prompt
// leaves out gets picked at random, so naming a thing is how you control it.
//
//   plan(input)   -> what it understood, and what it had to guess
//   render(input) -> { mix, plan }
import { Mix, SR, rng, noise, osc, partials, env, shape, filter, sum, gain, drive, midiHz, mono, reverb, makeLoop, finish } from './dsp.js';
import { note, sing, DRUMS, INSTRUMENT_WORDS, RANGE, clearNotes } from './instruments.js';
import { findWord } from '../coach.js';
import { countSyllables, readLyrics } from '../coach.js';

const pick = (rand, list) => list[Math.floor(rand() * list.length)];

// ---------------------------------------------------------------- reading

class Reader {
  constructor(prompt) {
    this.text = prompt.toLowerCase();
    this.heard = [];
    this.guessed = [];
  }
  // First listed word in the prompt that isn't ruled out ("no drums").
  find(words) {
    let best = null;
    for (const w of [].concat(words)) {
      const m = findWord(this.text, w);
      if (m && !this.negated(m.start) && (!best || m.start < best.start)) best = m;
    }
    return best;
  }
  negated(at) {
    return /\b(?:no|without|not|never|minus)(?:\s+\w+)?\s+$/.test(this.text.slice(0, at)) && !/,\s*$/.test(this.text.slice(0, at));
  }
  has(words, effect) {
    const m = this.find(words);
    if (m && effect) this.note(m.text, effect);
    return Boolean(m);
  }
  says(words, effect) { // literal phrases, such as "no vocals"
    const m = [].concat(words).map((w) => findWord(this.text, w)).find(Boolean);
    if (m && effect) this.note(m.text, effect);
    return Boolean(m);
  }
  note(word, effect) {
    if (!this.heard.some((h) => h.word === word)) this.heard.push({ word, effect });
  }
  guess(part, choice) { this.guessed.push({ part, choice }); }
}

function readSpace(r, rand, guess = true) {
  const rooms = [
    ['cave', ['cave', 'cathedral', 'tunnel', 'canyon', 'long echo', 'long reverb', 'spacious', 'stone hallway'], 'a very long echo'],
    ['hall', ['hall', 'hallway', 'church', 'warehouse', 'stairwell', 'garage', 'echo', 'echoing', 'reverb', 'reverberant', 'wide', 'lush', 'airy'], 'a long echo'],
    ['room', ['room', 'kitchen', 'bathroom', 'indoors', 'studio', 'office', 'café', 'cafe', 'intimate'], 'a small room'],
  ];
  if (r.says(['no reverb', 'no echo', 'without reverb']) || r.has(['dry', 'anechoic'])) {
    r.note(r.find(['dry', 'anechoic'])?.text ?? 'no reverb', 'no echo at all');
    return 'dry';
  }
  for (const [room, words, effect] of rooms) if (r.has(words, effect)) return room;
  const room = pick(rand, ['dry', 'room', 'hall', 'cave']);
  if (guess) r.guess('space', { dry: 'no echo', room: 'a small room', hall: 'a large hall', cave: 'a cave' }[room]);
  return room;
}

function readDistance(r) {
  if (r.has(['close', 'close-up', 'close up', 'close-miked', 'nearby'], 'a near, full sound')) return 'close';
  if (r.has(['distant', 'far', 'far away', 'muffled', 'far-off'], 'a duller, quieter sound')) return 'far';
  return 'mid';
}

// ---------------------------------------------------------------- sound effects

const MATERIALS = {
  wood: { words: ['wood', 'wooden'], modes: [[1, 1, 0.09], [2.1, 0.6, 0.06], [3.7, 0.35, 0.04]], hz: 150, tick: 1400 },
  metal: { words: ['metal', 'metallic', 'steel', 'iron', 'brass'], modes: [[1, 0.8, 0.9], [2.32, 0.7, 0.7], [4.25, 0.5, 0.5], [6.63, 0.35, 0.3], [9.38, 0.2, 0.2]], hz: 340, tick: 5000 },
  glass: { words: ['glass', 'ceramic', 'marble', 'crystal'], modes: [[1, 0.6, 0.35], [2.4, 0.6, 0.28], [4.1, 0.45, 0.2], [6.8, 0.3, 0.12]], hz: 1500, tick: 7000 },
  stone: { words: ['stone', 'concrete', 'tile', 'rock'], modes: [[1, 0.8, 0.04], [1.9, 0.5, 0.03]], hz: 210, tick: 2600 },
  loose: { words: ['gravel', 'snow', 'sand', 'leaves', 'grass', 'mud'], modes: [[1, 0.25, 0.03]], hz: 120, tick: 3800, crunch: true },
  soft: { words: ['carpet', 'cloth', 'fabric', 'leather', 'rubber'], modes: [[1, 0.8, 0.05]], hz: 90, tick: 500 },
};

function hit(rand, mat, size = 1) {
  const m = MATERIALS[mat];
  const f = (m.hz / size) * (0.92 + rand() * 0.16);
  const body = partials(1.6, f, m.modes.map(([a, b, c]) => [a, b, c * size]));
  const thump = env(osc(0.3, (t) => 55 / size + 90 * Math.exp(-t / 0.02)), { a: 0.001, d: 0.06 * size, s: 0 });
  const tick = env(filter(noise(0.06, rand), 'low', m.tick), { a: 0.0005, d: 0.012, s: 0 });
  const parts = [gain(body, 0.6), gain(thump, mat === 'glass' ? 0.1 : 0.8 * size), gain(tick, 0.8)];
  if (m.crunch) parts.push(crackle(0.22, rand, 260, 3400));
  return sum(...parts);
}

function crackle(seconds, rand, perSecond, hz, fade = true) {
  const out = mono(seconds);
  const count = Math.round(seconds * perSecond);
  for (let k = 0; k < count; k++) {
    const at = Math.floor(rand() * out.length);
    const a = rand() ** 3 * (fade ? 1 - at / out.length : 1);
    const len = 20 + Math.floor(rand() * 160);
    for (let i = 0; i < len && at + i < out.length; i++) out[at + i] += (rand() * 2 - 1) * a * Math.exp(-i / (len / 4));
  }
  return filter(out, 'band', hz, 0.6);
}

const drip = (rand) => {
  const f = 700 + rand() * 900;
  return env(osc(0.12, (t) => f * (1 + t * 6)), { a: 0.002, d: 0.025, s: 0 });
};

// name, trigger words, maker(rand, material, reader, seconds, mix) — draws onto the mix
const EFFECTS = [
  ['a shatter', ['shatter', 'shatters', 'shattering', 'breaks', 'breaking', 'smash'], (x) => {
    x.mix.add(env(filter(noise(0.5, x.rand), 'high', 2600), { a: 0.001, d: 0.09, s: 0 }), 0.05, 0.9);
    for (let i = 0; i < 46; i++) {
      const f = 1800 + x.rand() * 6500;
      x.mix.add(partials(0.35, f, [[1, 0.2, 0.05 + x.rand() * 0.1], [1.5, 0.1, 0.05]]), 0.06 + x.rand() ** 2 * Math.min(1.6, x.seconds * 0.6), 0.5, x.rand() * 1.6 - 0.8);
    }
  }],
  ['a coin', ['coin', 'coins'], (x) => {
    const ting = (g) => gain(partials(0.9, 2350, [[1, 0.6, 0.28], [1.63, 0.5, 0.2], [2.4, 0.35, 0.12]]), g);
    x.mix.add(ting(1), 0.05);
    let at = 0.4, step = 0.26, g = 0.7;
    while (at < x.seconds - 0.1 && step > 0.018) { x.mix.add(ting(g), at, 0.8, 0.2); at += step; step *= 0.83; g *= 0.93; }
  }],
  ['a laser', ['laser', 'zap', 'blaster', 'gun'], (x) => x.repeat(() => env(gain(osc(0.4, (t) => 160 + 2600 * Math.exp(-t / 0.07), 'square'), 0.5), { a: 0.001, d: 0.12, s: 0 }), 0.5)],
  ['footsteps', ['footstep', 'footsteps', 'walking', 'walks', 'running', 'steps'], (x) => {
    const gap = x.r.has('running') ? 0.31 : 0.56;
    let side = -0.2;
    for (let t = 0.1; t < x.seconds - 0.2; t += gap * (0.95 + x.rand() * 0.1)) {
      x.mix.add(hit(x.rand, x.mat, 0.8), t, 0.75, side);
      x.mix.add(hit(x.rand, x.mat, 0.6), t + 0.09, 0.35, side);
      side = -side;
    }
  }],
  ['a creak', ['creak', 'creaks', 'creaking', 'scrape', 'scrapes', 'scraping'], (x) => {
    const len = Math.min(1.4, x.seconds * 0.5);
    let wobble = 0;
    const f = (t) => { wobble += (x.rand() - 0.5) * 0.004; return (55 + 70 * (t / len)) * (1 + wobble); };
    x.mix.add(env(gain(sum(...[620, 1150, 2100].map((hz) => filter(osc(len, f, 'saw'), 'band', hz, 6))), 0.8), { a: 0.2, r: 0.2 }), 0.05);
    x.at = len + 0.1;
  }],
  ['a whoosh', ['whoosh', 'sweeps', 'sweep', 'sweeping', 'passes', 'passing', 'swinging', 'arrow', 'sword', 'swish'], (x) => {
    const len = Math.min(x.seconds, 1.4);
    const bell = (t) => Math.sin(Math.PI * Math.min(1, t / len)) ** 2;
    const body = shape(filter(noise(len, x.rand), 'band', (t) => 300 + 2600 * bell(t), 1.3), bell);
    x.mix.add(shape(body.slice(), (t) => 1 - t / len), 0, 1.3, -0.7).add(shape(body, (t) => t / len), 0, 1.3, 0.7);
  }],
  ['a rising sweep', ['riser', 'rising', 'charging'], (x) => {
    const len = x.seconds * 0.9;
    x.mix.add(shape(filter(noise(len, x.rand), 'band', (t) => 250 * 24 ** (t / len), 1.5), (t) => (t / len) ** 2), 0, 1);
    x.mix.add(shape(gain(osc(len, (t) => 110 * 8 ** (t / len), 'saw'), 0.25), (t) => (t / len) ** 2), 0, 1);
  }],
  ['an explosion', ['explosion', 'explodes', 'exploding', 'boom', 'thunder', 'blast'], (x) => {
    const long = Math.min(x.seconds, 4);
    x.mix.add(shape(filter(noise(long, x.rand, 'brown'), 'low', (t) => 90 + 2400 * Math.exp(-t / 0.25)), (t) => Math.exp(-t / (long * 0.28)) * (1 + 0.5 * Math.sin(t * 17) * Math.exp(-t))), 0.02, 2.4);
    x.mix.add(env(osc(1.2, (t) => 34 + 60 * Math.exp(-t / 0.08)), { a: 0.002, d: 0.35, s: 0 }), 0.02, 1);
    x.mix.add(crackle(long * 0.6, x.rand, 90, 1500), 0.1, 0.5);
  }],
  ['a bell', ['bell', 'chime', 'notification', 'ringing', 'rings', 'phone', 'ding'], (x) => x.repeat(() => gain(note('bell', 1.2, midiHz(79 + pick(x.rand, [0, 2, 4, 7])), x.rand), 0.8), 0.45)],
  ['a beep', ['beep', 'alarm', 'siren', 'robot', 'button', 'horn', 'spaceship'], (x) => {
    for (let t = 0.05; t < (x.single ? 0.1 : x.seconds - 0.2); t += 0.36) x.mix.add(env(gain(osc(0.17, 880 + 330 * (Math.round(t / 0.36) % 2), 'square'), 0.35), { a: 0.003, r: 0.02 }), t, 0.7);
  }],
  ['clicks', ['click', 'clicks', 'clicking', 'keyboard', 'switch', 'ticking', 'clock', 'typing'], (x) => {
    const steady = x.r.has(['ticking', 'clock']);
    for (let t = 0.05; t < (x.single ? 0.1 : x.seconds - 0.1); t += steady ? 0.5 : 0.08 + x.rand() * 0.18) x.mix.add(sum(env(filter(noise(0.03, x.rand), 'band', 2800, 1.2), { a: 0.0005, d: 0.006, s: 0 }), gain(partials(0.05, 1900, [[1, 0.4, 0.008]]), 1)), t, 1, x.rand() * 0.4 - 0.2);
  }],
  ['an engine', ['engine', 'motor', 'revving', 'drill', 'car', 'train', 'machinery'], (x) => {
    const rev = x.r.has(['revving', 'starting', 'charging']) ? (t) => 42 + 60 * Math.min(1, t / (x.seconds * 0.6)) : () => 48;
    x.mix.add(env(filter(drive(gain(sum(osc(x.seconds, rev, 'saw'), osc(x.seconds, (t) => rev(t) * 1.51, 'square')), 0.4), 2.5), 'low', 700), { a: 0.15, r: 0.3 }), 0, 0.7);
  }],
  ['water', ['water', 'splash', 'splashing', 'dripping', 'drips', 'droplet', 'drop of water', 'rain'], (x) => {
    if (x.r.has(['splash', 'splashing'])) x.mix.add(env(filter(noise(0.8, x.rand), 'band', 1500, 0.6), { a: 0.01, d: 0.2, s: 0 }), 0.03, 1.2);
    for (let t = 0.1; t < x.seconds - 0.1; t += 0.12 + x.rand() * 0.5) x.mix.add(drip(x.rand), t, 0.35 + x.rand() * 0.5, x.rand() - 0.5);
  }],
  ['fire', ['fire', 'crackling', 'flame'], (x) => x.mix.add(crackle(x.seconds, x.rand, 40, 2400, false), 0, 1.4).add(filter(noise(x.seconds, x.rand, 'brown'), 'low', 260), 0, 0.5)],
  ['knocks', ['knock', 'knocks', 'knocking', 'bounces', 'bouncing'], (x) => [0.05, 0.3, 0.55].forEach((t) => x.mix.add(hit(x.rand, x.mat, 0.7), t, 0.9))],
  ['a heavy hit', ['door', 'slam', 'slams', 'slamming', 'impact', 'hits', 'hitting', 'strikes', 'punch', 'drops', 'dropping', 'falls', 'falling', 'lands', 'landing', 'closes', 'closing', 'opens', 'drum', 'hammer', 'thud', 'bottle', 'plate', 'chain', 'glass'], (x) => {
    const size = x.r.has(['heavy', 'big', 'huge', 'massive'], 'a bigger, deeper hit') ? 1.7 : 1;
    x.repeat(() => sum(hit(x.rand, x.mat, size), gain(env(filter(noise(0.25, x.rand), 'low', 500), { a: 0.001, d: 0.05 * size, s: 0 }), 0.8)), 0.6);
  }],
];

function renderSfx(r, rand, seconds, warnings) {
  const mix = new Mix(seconds);
  let mat = Object.keys(MATERIALS).find((k) => r.find(MATERIALS[k].words));
  if (mat) r.note(r.find(MATERIALS[mat].words).text, `${mat === 'loose' ? 'crunchy' : mat} surface`);
  const room = readSpace(r, rand);
  const distance = readDistance(r);
  const single = r.has(['single', 'once', 'one-shot', 'one shot', 'one'], 'happens one time');
  const times = r.has(['twice', 'two'], 'happens two times') ? 2 : r.has(['three', 'three times'], 'happens three times') ? 3 : single ? 1 : 0;

  let effects = EFFECTS.filter(([, words]) => r.find(words));
  // "door" is only a plain hit when nothing more specific was asked for.
  const plain = effects.find(([name]) => name === 'a heavy hit');
  if (plain && effects.length > 1 && !r.find(['slam', 'slams', 'slamming', 'impact', 'drops', 'falls', 'closes', 'hits', 'strikes', 'lands'])) effects = effects.filter((e) => e !== plain);
  if (r.find(['shatter', 'shatters', 'shattering']) && plain && !mat) mat = 'glass';
  if (!effects.length) {
    effects = [pick(rand, EFFECTS.filter(([n]) => !['fire', 'water', 'an engine'].includes(n)))];
    r.guess('sound', effects[0][0]);
    if (r.text.trim()) warnings.push('The practice engine has no recording of that sound, so it played something else. A connected AI tool can make it.');
  }
  const needsMaterial = effects.some(([n]) => ['a heavy hit', 'footsteps', 'knocks'].includes(n));
  if (!mat) {
    mat = pick(rand, ['wood', 'metal', 'stone', 'soft']);
    if (needsMaterial) r.guess('material', mat);
  }
  const x = { mix, rand, mat, r, seconds, single, at: 0.05 };
  let count = times;
  if (!count) {
    count = pick(rand, [1, 1, 2, 3]);
    if (needsMaterial && !effects.some(([n]) => n === 'footsteps')) r.guess('count', count === 1 ? 'one hit' : `${count} hits`);
  }
  x.repeat = (make, gap) => { for (let i = 0; i < count && x.at < seconds; i++, x.at += gap) mix.add(make(), x.at, 0.9); };
  // A creak comes before the slam it leads to.
  effects.sort((a, b) => (r.find(a[1])?.start ?? 0) - (r.find(b[1])?.start ?? 0));
  effects.slice(0, 3).forEach(([name, words, make]) => {
    const m = r.find(words);
    if (m) r.note(m.text, `plays ${name}`);
    make(x);
  });
  applyDistance(mix, distance);
  return { mix: reverb(mix, distance === 'far' && room === 'dry' ? 'room' : room), loop: false, facts: { room, distance, material: mat } };
}

function applyDistance(mix, distance) {
  if (distance !== 'far') return;
  for (const side of ['left', 'right']) { filter(mix[side], 'low', 1100); gain(mix[side], 0.6); }
}

// ---------------------------------------------------------------- background sound

const swell = (rand, rate, low) => { const a = rand() * 6, b = rand() * 6; return (t) => low + (1 - low) * (0.5 + 0.25 * Math.sin(t * rate + a) + 0.25 * Math.sin(t * rate * 1.73 + b)); };
const scatter = (x, every, make, g = 0.5) => { for (let t = x.rand() * every; t < x.len; t += every * (0.4 + x.rand() * 1.2)) x.mix.add(make(), t, g * (0.5 + x.rand() * 0.5), x.rand() * 1.6 - 0.8); };
const bed = (x, colour, type, hz, g, mod) => ['left', 'right'].forEach((side, i) => x.mix.add(shape(filter(noise(x.len, x.rand, colour), type, hz, 0.7), mod ?? (() => 1)), 0, g, i ? 0.9 : -0.9));
const bird = (rand) => {
  const f = 2400 + rand() * 2200, n = 2 + Math.floor(rand() * 5), out = mono(n * 0.11 + 0.1);
  for (let k = 0; k < n; k++) {
    const chirp = env(osc(0.08, (t) => f * (1 + 0.25 * Math.sin(t * 60 + k))), { a: 0.012, r: 0.04 });
    out.set(chirp, Math.floor(k * 0.11 * SR));
  }
  return out;
};

const LAYERS = [
  ['rain', ['rain', 'monsoon', 'drizzle'], 'steady rain', (x) => {
    bed(x, 'pink', 'high', 700, 0.5);
    const roof = x.r.has(['tin roof', 'roof', 'window', 'tent'], 'drops hitting a surface');
    x.mix.add(crackle(x.len, x.rand, roof ? 220 : 90, roof ? 2300 : 4200, false), 0, roof ? 1 : 0.5);
  }],
  ['thunder', ['thunder', 'storm'], 'rolls of thunder', (x) => scatter(x, 8, () => shape(filter(noise(4, x.rand, 'brown'), 'low', 130), (t) => Math.min(1, t / 0.3) * Math.exp(-t / 1.1) * (1 + 0.4 * Math.sin(t * 9))), 1.8)],
  ['wind', ['wind', 'breeze', 'mountain', 'desert'], 'wind that rises and falls', (x) => { const s = swell(x.rand, 0.5, 0.25); bed(x, 'pink', 'band', (t) => 260 + 420 * s(t), 0.8, s); }],
  ['waves', ['waves', 'ocean', 'sea', 'beach', 'shore'], 'waves', (x) => { const p = 6.5 + x.rand() * 2; bed(x, 'pink', 'low', (t) => 500 + 2600 * Math.max(0, Math.sin((t / p) * Math.PI)) ** 3, 1, (t) => 0.2 + 0.8 * Math.max(0, Math.sin((t / p) * Math.PI)) ** 2); }],
  ['birds', ['birds', 'birdsong', 'bird', 'forest', 'garden', 'dawn', 'morning', 'jungle'], 'birds', (x) => scatter(x, 1.5, () => bird(x.rand), 0.3)],
  ['crickets', ['crickets', 'insects', 'night', 'field'], 'crickets', (x) => { const chirp = (f) => shape(gain(osc(x.len, f), 0.1), (t) => (Math.sin(t * 2 * Math.PI * 1.3) > 0 ? Math.max(0, Math.sin(t * 2 * Math.PI * 27)) : 0)); x.mix.add(chirp(4300), 0, 0.7, -0.6).add(chirp(4720), 0, 0.5, 0.7); }],
  ['water', ['stream', 'river', 'dripping', 'water', 'underwater', 'cave', 'creek'], 'trickling water', (x) => { if (!x.r.find(['cave', 'dripping'])) bed(x, 'pink', 'band', 900, 0.4); scatter(x, x.r.find(['cave', 'dripping']) ? 0.9 : 0.09, () => drip(x.rand), 0.35); }],
  ['fire', ['fire', 'campfire', 'fireplace', 'crackling'], 'a crackling fire', (x) => { bed(x, 'brown', 'low', 300, 0.5); x.mix.add(crackle(x.len, x.rand, 26, 2200, false), 0, 1.5); }],
  ['chatter', ['chatter', 'voices', 'crowd', 'cafe', 'café', 'coffee shop', 'restaurant', 'market', 'station'], 'murmuring people', (x) => {
    for (let k = 0; k < 5; k++) {
      const f = 105 + x.rand() * 120, s = swell(x.rand, 9 + x.rand() * 5, -0.7);
      x.mix.add(shape(filter(osc(x.len, (t) => f * (1 + 0.1 * Math.sin(t * (2 + k))), 'saw'), 'band', (t) => 550 + 350 * s(t), 2.5), (t) => Math.max(0, s(t))), 0, 0.16, k / 2.5 - 0.8);
    }
    bed(x, 'pink', 'band', 600, 0.15);
  }],
  ['cups', ['cups', 'dishes', 'cafe', 'café', 'coffee shop', 'restaurant', 'kitchen'], 'cups and plates', (x) => scatter(x, 1.7, () => partials(0.3, 1900 + x.rand() * 1800, [[1, 0.5, 0.05], [2.3, 0.3, 0.04]]), 0.22)],
  ['traffic', ['traffic', 'city', 'street', 'cars', 'road'], 'passing traffic', (x) => { bed(x, 'brown', 'low', 420, 0.8, swell(x.rand, 0.7, 0.4)); scatter(x, 4, () => { const n = noise(3, x.rand, 'pink'); return shape(filter(n, 'band', (t) => 700 - 90 * t, 0.8), (t) => Math.sin((Math.PI * t) / 3) ** 2); }, 0.6); }],
  ['hum', ['hum', 'drone', 'spaceship', 'machinery', 'fan', 'engine', 'factory', 'office', 'train', 'airport', 'rumble'], 'a low hum', (x) => { x.mix.add(gain(partials(x.len, 55, [[1, 0.5, 999], [2, 0.3, 999], [3.01, 0.15, 999]]), 0.5), 0, 0.5); bed(x, 'brown', 'low', 240, 0.6); if (x.r.find('train')) for (let t = 0; t < x.len; t += 0.95) [0, 0.16].forEach((o) => x.mix.add(gain(hit(x.rand, 'metal', 1.3), 0.25), t + o)); }],
  ['bells', ['bells', 'temple', 'bell'], 'a far bell', (x) => scatter(x, 6, () => note('bell', 2, midiHz(67), x.rand), 0.3)],
];

function renderAmbience(r, rand, seconds, warnings) {
  const loop = r.has(['loop', 'loops', 'loopable', 'looping', 'seamless'], 'joins its end to its start');
  const over = loop ? Math.min(2.5, seconds / 3) : 0;
  const x = { mix: new Mix(seconds + over), rand, r, len: seconds + over };
  let layers = LAYERS.filter(([, words]) => r.find(words));
  if (!layers.length) {
    layers = [pick(rand, LAYERS), pick(rand, LAYERS)].filter((l, i, a) => a.indexOf(l) === i);
    r.guess('layers', layers.map((l) => l[2]).join(' and '));
    if (r.text.trim()) warnings.push('The practice engine did not find a place or layer it can make, so it chose one.');
  }
  for (const [, words, what, make] of layers) {
    const m = r.find(words);
    if (m) r.note(m.text, `adds ${what}`);
    make(x);
  }
  if (layers.length === 1) {
    const extra = pick(rand, LAYERS.filter((l) => l !== layers[0]));
    r.guess('second layer', extra[2]);
    extra[3](x);
  }
  if (!r.says(['no music', 'without music', 'no melody'], 'keeps music out')) {
    if (rand() < 0.6) {
      r.guess('music', 'a soft pad crept in');
      for (let t = 0; t < x.len; t += 5) [0, 7, 12].forEach((s) => x.mix.add(note('pad', 5, midiHz(45 + s + pick(rand, [0, 0, 5])), rand), t, 0.14));
    }
  }
  if (!loop) r.guess('ending', 'fades out instead of looping');
  if (r.has(['muffled', 'through a window', 'underwater', 'inside'], 'a duller, quieter sound')) applyDistance(x.mix, 'far');
  const room = r.find(['cave', 'cathedral', 'temple', 'station']) ? 'cave' : 'room';
  reverb(x.mix, room);
  return { mix: loop ? makeLoop(x.mix, seconds, over) : x.mix, loop, facts: { layers: layers.map((l) => l[2]) } };
}

// ---------------------------------------------------------------- music

const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], phrygian: [0, 1, 3, 5, 7, 8, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11], mixolydian: [0, 2, 4, 5, 7, 9, 10], bhairav: [0, 1, 4, 5, 7, 8, 11],
};
const RAGAS = { yaman: 'lydian', bhairav: 'bhairav', bhairavi: 'phrygian', kafi: 'dorian', khamaj: 'mixolydian', bilawal: 'major', darbari: 'minor' };
const ROOTS = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const NAMES = ['C', 'C sharp', 'D', 'E flat', 'E', 'F', 'F sharp', 'G', 'A flat', 'A', 'B flat', 'B'];

const STYLES = [
  { id: 'lofi', words: ['lo-fi', 'lofi', 'chillhop'], bpm: [70, 86], drums: 'lofi', chords: 'epiano', lead: 'epiano', swing: 0.16, crackle: true },
  { id: 'hiphop', words: ['hip hop', 'hip-hop', 'trap', 'rap', 'r&b'], bpm: [78, 98], drums: 'hiphop', chords: 'epiano', lead: 'synth', swing: 0.08 },
  { id: 'house', words: ['house', 'techno', 'trance', 'edm', 'disco', 'dance'], bpm: [120, 130], drums: 'four', chords: 'synth', lead: 'synth' },
  { id: 'synthwave', words: ['synthwave', 'electronic', '80s'], bpm: [92, 116], drums: 'rock', chords: 'pad', lead: 'synth' },
  { id: 'chiptune', words: ['chiptune', '8-bit'], bpm: [120, 150], drums: 'rock', chords: 'chip', lead: 'chip' },
  { id: 'rock', words: ['rock', 'metal', 'punk', 'indie'], bpm: [104, 146], drums: 'rock', chords: 'eguitar', lead: 'eguitar' },
  { id: 'jazz', words: ['jazz', 'bossa nova', 'blues', 'soul', 'funk'], bpm: [84, 132], drums: 'jazz', chords: 'piano', lead: 'sax', swing: 0.22 },
  { id: 'cinematic', words: ['cinematic', 'orchestral', 'soundtrack', 'trailer', 'epic', 'film score'], bpm: [72, 104], drums: 'taiko', chords: 'strings', lead: 'brass' },
  { id: 'classical', words: ['classical', 'waltz', 'lullaby'], bpm: [66, 104], drums: 'none', chords: 'strings', lead: 'piano' },
  { id: 'indian', words: ['bollywood', 'hindustani', 'carnatic', 'ghazal', 'qawwali', 'bhangra', 'sufi', 'filmi', 'raga', 'raag'], bpm: [80, 112], drums: 'tabla', chords: 'harmonium', lead: 'sitar' },
  { id: 'ambient', words: ['ambient', 'meditation', 'yoga', 'sleep', 'spa'], bpm: [58, 72], drums: 'none', chords: 'pad', lead: 'bell' },
  { id: 'folk', words: ['folk', 'acoustic', 'country', 'ballad', 'reggae'], bpm: [76, 112], drums: 'brush', chords: 'guitar', lead: 'guitar' },
  { id: 'pop', words: ['pop', 'k-pop', 'latin', 'afrobeat', 'gospel'], bpm: [92, 122], drums: 'rock', chords: 'piano', lead: 'synth' },
];
const STYLE_NAME = { lofi: 'lo-fi', hiphop: 'hip hop', house: 'house', synthwave: 'synthwave', chiptune: 'chiptune', rock: 'rock', jazz: 'jazz', cinematic: 'cinematic', classical: 'classical', indian: 'Indian', ambient: 'ambient', folk: 'folk', pop: 'pop' };

const DARK = ['sad', 'dark', 'melancholy', 'melancholic', 'tense', 'eerie', 'ominous', 'mysterious', 'scary', 'suspenseful', 'lonely', 'aggressive', 'angry', 'intense', 'nostalgic', 'bittersweet', 'wistful'];
const LIGHT = ['happy', 'joyful', 'cheerful', 'playful', 'uplifting', 'hopeful', 'triumphant', 'heroic', 'romantic', 'warm', 'calm', 'peaceful', 'relaxed', 'relaxing', 'confident', 'energetic', 'tender', 'gentle', 'dreamy', 'serene', 'cosy', 'cozy'];

// Step patterns in sixteenths of one bar.
const BEATS = {
  lofi: { kick: [0, 7, 10], snare: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14] },
  hiphop: { kick: [0, 3, 8, 11], snare: [4, 12], hat: [0, 2, 4, 6, 7, 8, 10, 12, 14, 15] },
  four: { kick: [0, 4, 8, 12], clap: [4, 12], open: [2, 6, 10, 14], hat: [0, 1, 3, 4, 5, 7, 8, 9, 11, 12, 13, 15] },
  rock: { kick: [0, 6, 8], snare: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14] },
  jazz: { kick: [0, 10], brush: [4, 12], hat: [0, 4, 6, 8, 12, 14] },
  brush: { kick: [0, 8], brush: [4, 12], shaker: [0, 2, 4, 6, 8, 10, 12, 14] },
  taiko: { taiko: [0, 6, 8, 11, 14] },
  tabla: { ge: [0, 6, 8, 14], na: [0, 2, 4, 6, 8, 10, 12, 13, 14] },
};
const DRUM_LEVEL = { kick: 0.85, snare: 0.42, clap: 0.4, brush: 0.4, hat: 0.16, open: 0.18, shaker: 0.2, taiko: 0.9, na: 0.42, ge: 0.8 };

function readMusic(r, rand, solo) {
  const style = STYLES.find((s) => r.find(s.words)) ?? null;
  const base = style ?? pick(rand, STYLES);
  if (style) r.note(r.find(style.words).text, 'sets the groove and default instruments');
  else if (!solo) r.guess('genre', STYLE_NAME[base.id]);

  const num = /\b(\d{2,3})\s*bpm\b/.exec(r.text);
  let bpm;
  if (num) { bpm = Math.min(200, Math.max(40, +num[1])); r.note(num[0], 'sets the exact speed'); }
  else if (r.has(['slow', 'slowly', 'adagio', 'largo', 'half-time', 'laid-back'], 'a slow speed, picked for you')) bpm = 58 + Math.round(rand() * 16);
  else if (r.has(['fast', 'uptempo', 'upbeat', 'allegro', 'double-time', 'driving', 'energetic'], 'a fast speed, picked for you')) bpm = 122 + Math.round(rand() * 28);
  else { bpm = Math.round(base.bpm[0] + rand() * (base.bpm[1] - base.bpm[0])); r.guess('tempo', `${bpm} BPM`); }

  const raga = /\braa?ga?\s+(\w+)/.exec(r.text);
  const key = /\b([a-g])(?:\s?(sharp|flat)|(#|b))?\s(major|minor)\b/.exec(r.text);
  let root = Math.floor(rand() * 12), scale;
  if (raga && RAGAS[raga[1]]) { scale = RAGAS[raga[1]]; root = 2; r.note(raga[0], 'sets the notes used'); }
  else if (key) {
    root = (ROOTS[key[1]] + (key[2] === 'sharp' || key[3] === '#' ? 1 : key[2] === 'flat' || key[3] === 'b' ? 11 : 0)) % 12;
    scale = key[4];
    r.note(key[0], 'sets the notes used');
  } else {
    const dark = r.find(DARK), light = r.find(LIGHT);
    if (dark && !(light && light.start < dark.start)) { scale = 'minor'; r.note(dark.text, 'a minor key'); }
    else if (light) { scale = 'major'; r.note(light.text, 'a major key'); }
    else scale = pick(rand, ['major', 'minor']);
    r.guess('key', `${NAMES[root]} ${scale}`);
  }

  const found = INSTRUMENT_WORDS
    .map(([id, words]) => ({ id, m: r.find(words) }))
    .filter((f) => f.m)
    .sort((a, b) => a.m.start - b.m.start)
    // "electric piano" should not also count as "piano"
    .filter((f, i, all) => !all.some((o) => o !== f && o.m.start <= f.m.start && o.m.end >= f.m.end && o.m.end - o.m.start > f.m.end - f.m.start));
  found.forEach((f) => r.note(f.m.text, f.id === 'bass' ? 'plays the low part' : 'plays'));
  return { base, bpm, root, scale, players: found.map((f) => f.id) };
}

const degree = (scale, d) => { const s = SCALES[scale]; return s[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7); };

function progression(scale, rand) {
  return scale === 'major' || scale === 'lydian' || scale === 'mixolydian'
    ? pick(rand, [[0, 4, 5, 3], [0, 5, 3, 4], [0, 3, 0, 4], [3, 0, 4, 5]])
    : pick(rand, [[0, 5, 2, 6], [0, 3, 5, 4], [0, 6, 5, 6], [0, 5, 3, 4]]);
}

// A short tune that sits on the chord at strong beats and moves by step between.
function makeMelody(rand, chords, { busy = 0.5 } = {}) {
  const rhythm = pick(rand, busy > 0.7 ? [[0, 2, 4, 6, 8, 10, 12, 14], [0, 2, 3, 6, 8, 10, 11, 14]] : busy < 0.3 ? [[0, 8], [0, 10], [0]] : [[0, 4, 6, 8, 12], [0, 3, 6, 8, 14], [0, 6, 8, 12, 14], [2, 4, 8, 11]]);
  const steps = [];
  let at = pick(rand, [0, 2, 4]);
  chords.forEach((c, bar) => {
    const cells = bar % 4 === 3 ? rhythm.slice(0, Math.max(1, Math.ceil(rhythm.length / 2))) : rhythm;
    cells.forEach((s, i) => {
      if (s % 8 === 0) at = [c, c + 2, c + 4, c + 7].reduce((best, x) => (Math.abs(x - at) < Math.abs(best - at) ? x : best), 99);
      else at += pick(rand, [-1, 1, 1, -1, 2, -2]);
      if (at > 9) at -= 3;
      if (at < -2) at += 3;
      steps.push({ bar, step: s, len: ((cells[i + 1] ?? 16) - s) || 1, deg: at });
    });
  });
  return steps;
}

function energyCurve(r, bars) {
  const flat = () => 1;
  const has = (w, e) => r.has(w, e);
  const intro = has(['intro', 'starts', 'begins', 'quiet intro'], 'starts with fewer parts');
  const outro = has(['outro', 'ends', 'fades'], 'thins out at the end');
  const build = has(['build', 'builds', 'building', 'crescendo', 'gradually', 'climax', 'swells'], 'adds parts over time');
  const drop = has(['drop', 'breakdown'], 'pulls back, then hits');
  const sections = has(['chorus'], 'a fuller second half') | has(['verse'], 'a lighter first half');
  if (!(intro || outro || build || drop || sections)) {
    if (r.has(['steady', 'constant', 'loopable', 'loop'], 'stays level throughout')) return flat;
    r.guess('structure', 'level from start to end');
    return flat;
  }
  return (bar) => {
    const p = bars > 1 ? bar / bars : 1;
    let e = build ? 0.3 + p * 0.9 : 0.85;
    if (sections && !build) e = (bar % 8 < 4) ? 0.55 : 1;
    if (drop) e = p < 0.4 ? 0.3 + p : p < 0.5 ? 0.15 : 1;
    if (intro && p < 0.2) e = Math.min(e, 0.3);
    if (outro && p >= 0.85) e = Math.min(e, 0.3);
    return e;
  };
}

function renderMusic(kind, r, rand, seconds, lyrics, warnings) {
  const isSolo = kind === 'instrument';
  const m = readMusic(r, rand, isSolo);
  const { base, bpm, root, scale } = m;
  const beat = 60 / bpm;
  const bar = beat * 4;
  const step = beat / 4;
  const bars = Math.max(1, Math.round(seconds / bar));
  const loop = r.has(['loop', 'loopable', 'looping', 'seamless'], 'joins its end to its start');
  const musicSeconds = loop ? bars * bar : seconds;
  const mix = new Mix(musicSeconds + (loop ? 1.5 : 0));
  const keysMix = new Mix(mix.left.length / SR);
  const swing = (s) => (s % 4 === 2 ? (base.swing ?? 0) * step * 2 : 0);
  const time = (b, s) => b * bar + s * step + swing(s);
  const hz = (midi) => midiHz(midi);
  const tonic = 48 + root;

  const melodic = m.players.filter((p) => p !== 'bass');
  let lead = melodic[0] ?? (isSolo && m.players[0]) ?? null;
  let chordsBy = melodic[1] ?? melodic[0] ?? base.chords;
  if (!lead) {
    lead = isSolo ? pick(rand, ['piano', 'guitar', 'flute', 'violin', 'sitar']) : base.lead;
    r.guess('instrument', { epiano: 'electric piano', eguitar: 'electric guitar', chip: '8-bit synth' }[lead] ?? lead);
  }
  if (melodic.length === 1 && !isSolo) chordsBy = ['flute', 'violin', 'sax', 'brass', 'sitar', 'bell'].includes(lead) ? base.chords : lead;
  if (r.find(['distorted', 'distortion']) && lead === 'guitar') { lead = 'eguitar'; r.note('distorted', 'a fuzzy tone'); }

  const prog = progression(scale, rand);
  const chords = Array.from({ length: bars + 1 }, (_, b) => prog[b % prog.length]);
  const energy = isSolo ? () => 1 : energyCurve(r, bars);
  const room = readSpace(r, rand, false);

  if (isSolo) {
    const tech = [
      ['arpeggio', ['arpeggio', 'arpeggios', 'arpeggiated', 'fingerpicked', 'fingerstyle', 'picked'], 'one note of the chord at a time'],
      ['chords', ['chords', 'strummed', 'strumming'], 'whole chords'],
      ['long', ['sustained', 'legato', 'slow phrases', 'long notes', 'drone', 'bowed'], 'long, joined notes'],
      ['short', ['staccato', 'pizzicato', 'muted', 'palm-muted', 'slap'], 'short, separate notes'],
      ['busy', ['runs', 'scales', 'riff', 'solo line', 'trills'], 'many quick notes'],
      ['tune', ['melody', 'phrases', 'phrase', 'plucked', 'groove', 'improvised'], 'a tune'],
    ];
    let how = tech.find(([, words]) => r.find(words));
    if (how) r.note(r.find(how[1]).text, how[2]);
    else { how = pick(rand, tech); r.guess('technique', how[2]); }
    const mid = RANGE[lead] ?? 62;
    const octave = Math.round((mid - tonic) / 12) * 12;
    const level = 0.7;
    if (how[0] === 'arpeggio' || how[0] === 'chords') {
      for (let b = 0; b < bars; b++) {
        const tones = [0, 2, 4, 7].map((d) => tonic + octave + degree(scale, chords[b] + d));
        if (how[0] === 'chords') [0, 4, 6, 10, 12].forEach((s, k) => tones.forEach((n, i) => mix.add(note(lead, beat * 0.95, hz(n), rand), time(b, s) + (k % 2 ? 3 - i : i) * 0.012, level * (k ? 0.4 : 0.5))));
        else [0, 2, 1, 3, 2, 1, 3, 2].forEach((i, k) => mix.add(note(lead, beat * 0.9, hz(tones[i]), rand), time(b, k * 2), level * (k % 4 ? 0.65 : 0.85), i * 0.1 - 0.15));
      }
    } else {
      const busy = { long: 0.1, short: 0.6, busy: 0.9, tune: 0.5 }[how[0]];
      for (const n of makeMelody(rand, chords.slice(0, bars), { busy })) {
        const len = how[0] === 'short' ? step * 0.7 : n.len * step * 0.96;
        mix.add(note(lead, Math.max(0.09, len), hz(tonic + octave + degree(scale, n.deg)), rand), time(n.bar, n.step), level);
      }
    }
    if (!r.has(['solo', 'isolated', 'alone', 'unaccompanied', 'only'], 'nothing else plays') && !r.says(['no other instruments', 'no backing', 'no accompaniment'], 'nothing else plays')) {
      const quiet = r.says('no drums', 'no drums');
      r.guess('backing', quiet ? 'bass joined in' : 'drums and bass joined in');
      addBass(mix, chords, bars, tonic, scale, time, beat, rand, () => 0.8);
      if (!quiet) addDrums(mix, base.drums === 'none' ? 'brush' : base.drums, bars, time, rand, () => 0.7);
    }
  } else {
    const tones = (b) => [0, 2, 4].map((d) => tonic + 12 + degree(scale, chords[b] + d));
    const sustained = ['pad', 'strings', 'organ', 'harmonium', 'choir', 'brass', 'violin', 'flute', 'sax'].includes(chordsBy);
    const drums = r.says(['no drums', 'without drums', 'no percussion'], 'no drums') ? 'none'
      : r.find(['tabla', 'dholak', 'mridangam']) ? 'tabla'
        : base.drums === 'none' && r.find(['drum', 'drums', 'percussion', 'kick', 'beat']) ? 'brush' : base.drums;
    const drumWord = r.find(['tabla', 'dholak', 'mridangam', 'drum', 'drums', 'percussion', 'kick', 'snare', 'beat', 'shaker', 'clap']);
    if (drumWord && drums !== 'none') r.note(drumWord.text, 'plays the beat');

    for (let b = 0; b < bars; b++) {
      const e = energy(b);
      const g = (sustained ? 0.2 : 0.27) * (0.6 + 0.4 * e);
      if (sustained) tones(b).forEach((n, i) => keysMix.add(note(chordsBy, bar * 0.98, hz(n), rand), time(b, 0), g, i * 0.35 - 0.35));
      else (e > 0.7 ? [0, 6, 10] : [0, 8]).forEach((s) => tones(b).forEach((n, i) => keysMix.add(note(chordsBy, beat * 1.5, hz(n), rand), time(b, s) + i * 0.008, g, i * 0.3 - 0.3)));
    }
    if (base.id === 'house' || r.find('sidechain')) for (const side of ['left', 'right']) shape(keysMix[side], (t) => 0.25 + 0.75 * Math.min(1, (t % beat) / (beat * 0.6)));
    mix.addMix(keysMix);
    if (base.id !== 'ambient') addBass(mix, chords, bars, tonic, scale, time, beat, rand, (b) => (energy(b) > 0.4 ? energy(b) : 0));
    if (drums !== 'none') addDrums(mix, drums, bars, time, rand, (b) => (energy(b) > 0.35 ? energy(b) : 0));

    const theme = makeMelody(rand, prog, { busy: base.id === 'ambient' ? 0.1 : 0.5 });
    const leadLow = Math.round(((RANGE[lead] ?? 69) - tonic) / 12) * 12;
    const quietLead = kind === 'bgm' ? 0.26 : 0.4;
    for (let b = 0; b < bars; b += prog.length) {
      for (const n of theme) {
        const at = b + n.bar;
        if (at >= bars || energy(at) < 0.5) continue;
        if (kind === 'song' || (kind === 'bgm' && Math.floor(b / prog.length) % 2)) continue;
        mix.add(note(lead, n.len * step * 0.95, hz(tonic + leadLow + degree(scale, n.deg)), rand), time(at, n.step), quietLead, 0.12);
      }
    }
    if (kind === 'song') singLyrics(mix, { r, rand, lyrics, bars, bar, beat, tonic, scale, chords, energy, warnings });
    else if (!r.says(['instrumental', 'no vocals', 'no singing', 'without vocals', 'no voice', 'no lyrics'], 'keeps voices out')) {
      r.guess('vocals', 'a voice hums along');
      const male = rand() < 0.5;
      for (const n of theme) if (n.bar < bars) mix.add(note('voice', n.len * step * 0.95, hz(tonic + (male ? 12 : 24) + degree(scale, n.deg) - (root > 6 ? 12 : 0)), rand), time(n.bar + (bars > 8 ? 4 : 0), n.step), 0.42, -0.1);
    }
    if (base.crackle || r.has(['vinyl', 'crackle', 'dusty'], 'adds record noise')) mix.add(crackle(mix.left.length / SR, rand, 14, 3000, false), 0, 0.12);
    if (r.has(['tape', 'warm', 'mellow', 'soft'], 'a softer top end') || base.id === 'lofi') for (const side of ['left', 'right']) filter(mix[side], 'low', 4600);
  }
  reverb(mix, room === 'cave' && !isSolo ? 'hall' : room);
  return {
    mix: loop ? makeLoop(mix, musicSeconds, 0.4) : mix,
    loop,
    fadeOut: loop ? 0 : Math.min(1.4, seconds / 8),
    facts: { bpm, key: `${NAMES[root]} ${scale}`, lead, room, style: base.id },
  };
}

function addBass(mix, chords, bars, tonic, scale, time, beat, rand, level) {
  for (let b = 0; b < bars; b++) {
    const g = level(b);
    if (!g) continue;
    let low = tonic - 12 + degree(scale, chords[b]);
    while (low > 47) low -= 12;
    while (low < 33) low += 12;
    [[0, 1.4], [6, 0.7], [10, 1.2]].forEach(([s, len]) => mix.add(note('bass', beat * len, midiHz(low), rand), time(b, s), 0.4 * g));
  }
}

function addDrums(mix, name, bars, time, rand, level) {
  const kit = {};
  for (const [part] of Object.entries(BEATS[name])) kit[part] = part === 'open' ? DRUMS.hat(rand, true) : DRUMS[part](rand);
  for (let b = 0; b < bars; b++) {
    const g = level(b);
    if (!g) continue;
    for (const [part, steps] of Object.entries(BEATS[name])) {
      if (g < 0.6 && ['kick', 'taiko'].includes(part) === false && part !== 'hat' && part !== 'na') continue;
      for (const s of steps) mix.add(kit[part], time(b, s) + (rand() - 0.5) * 0.004, DRUM_LEVEL[part] * Math.min(1, g) * (s % 4 ? 0.72 : 1), part === 'hat' || part === 'shaker' ? 0.25 : 0);
    }
  }
}

function singLyrics(mix, { r, rand, lyrics, bars, bar, beat, tonic, scale, chords, energy, warnings }) {
  const male = r.has(['male', 'baritone', 'tenor'], 'a lower voice');
  const female = !male && r.has(['female', 'soprano', 'alto'], 'a higher voice');
  if (!male && !female) r.guess('voice', 'picked for you');
  const low = male || (!female && rand() < 0.5);
  const breath = r.has(['breathy', 'whispered', 'husky', 'raspy'], 'more air in the voice') ? 0.3 : 0.05;
  const harmony = r.has(['harmonies', 'duet', 'choir', 'stacked harmonies'], 'a second voice');
  let sections = readLyrics(lyrics).filter((s) => s.lines.length);
  if (!sections.length) {
    r.guess('lyrics', 'sings “la la la”');
    sections = [{ tag: 'Verse', lines: Array.from({ length: 4 }, () => ({ text: 'la la la la la la' })) }];
  } else warnings.push('The practice voice sings the rhythm and vowels of your lyrics, not the words. An AI tool will sing the words.');
  const lines = sections.flatMap((s) => s.lines.map((l) => ({ ...l, chorus: /chorus|hook/i.test(s.tag ?? '') })));
  const start = bars > 6 ? 1 : 0;
  let shiftDown = tonic + (low ? 0 : 12);
  while (shiftDown > (low ? 53 : 65)) shiftDown -= 12;
  lines.forEach((line, i) => {
    const b = start + i;
    if (b >= bars) return;
    const vowels = [...line.text.toLowerCase().matchAll(/[aeiouy\u0900-\u0fff]+/g)].map((m) => ({ e: 'e', i: 'i', y: 'i', o: 'o', u: 'u' })[m[0][0]] ?? 'a');
    const count = Math.max(1, Math.min(14, countSyllables(line.text)));
    const slot = (bar * 0.9) / count;
    let at = chords[b % chords.length] + (line.chorus ? 4 : 0);
    for (let k = 0; k < count; k++) {
      const last = k === count - 1;
      if (k) at += last ? 0 : pick(rand, [0, 1, -1, 1, -1, 2]);
      if (last) at = [0, 2, 4, 7].map((d) => chords[b % chords.length] + d).reduce((x, y) => (Math.abs(y - at) < Math.abs(x - at) ? y : x));
      at = Math.max(-2, Math.min(11, at));
      const f = midiHz(shiftDown + degree(scale, at));
      const len = Math.min(slot * 0.97, beat * 1.6) + (last ? beat * 0.4 : 0);
      const loud = 0.62 * (line.chorus ? 1.1 : 0.9) * (0.7 + 0.3 * energy(b));
      mix.add(sing(len, f, rand, { vowel: vowels[k] ?? 'a', breath }), b * bar + k * slot, loud);
      if (harmony) mix.add(sing(len, midiHz(shiftDown + degree(scale, at + 2)), rand, { vowel: vowels[k] ?? 'a', breath }), b * bar + k * slot, loud * 0.45, 0.4);
    }
  });
  if (lines.length + start > bars) warnings.push(`There was room for ${Math.max(1, bars - start)} of your ${lines.length} lines. Choose a longer length to hear them all.`);
}

// ---------------------------------------------------------------- entry point

export function render({ kind, prompt = '', lyrics = '', seconds = 5, seed = 1 }) {
  const rand = rng(seed);
  const r = new Reader(prompt);
  const warnings = [];
  clearNotes();
  const out = kind === 'sfx' ? renderSfx(r, rand, seconds, warnings)
    : kind === 'ambience' ? renderAmbience(r, rand, seconds, warnings)
      : renderMusic(kind, r, rand, seconds, lyrics, warnings);
  finish(out.mix, { loop: out.loop, fadeOut: out.fadeOut ?? (kind === 'ambience' ? 1.2 : 0.05) });
  return { mix: out.mix, loop: out.loop, plan: { heard: r.heard, guessed: r.guessed, warnings, facts: out.facts } };
}
