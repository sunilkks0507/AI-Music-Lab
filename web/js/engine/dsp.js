// Small sound-synthesis toolkit. Everything works on plain Float32Arrays, so it
// runs the same in a browser worker and in Node tests.

export const SR = 44100;
const TAU = Math.PI * 2;

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const mono = (seconds) => new Float32Array(Math.max(1, Math.round(seconds * SR)));
export const midiHz = (m) => 440 * 2 ** ((m - 69) / 12);

export class Mix {
  constructor(seconds) {
    this.left = mono(seconds);
    this.right = mono(seconds);
  }
  add(sig, at = 0, gain = 1, pan = 0) {
    const start = Math.round(at * SR);
    const angle = ((pan + 1) * Math.PI) / 4;
    const gl = Math.cos(angle) * gain * Math.SQRT2;
    const gr = Math.sin(angle) * gain * Math.SQRT2;
    const { left, right } = this;
    const end = Math.min(left.length, start + sig.length);
    for (let i = Math.max(0, start); i < end; i++) {
      left[i] += sig[i - start] * gl;
      right[i] += sig[i - start] * gr;
    }
    return this;
  }
  addMix(other, gain = 1) {
    for (let i = 0; i < this.left.length && i < other.left.length; i++) {
      this.left[i] += other.left[i] * gain;
      this.right[i] += other.right[i] * gain;
    }
    return this;
  }
}

// ---- sources ----

export function noise(seconds, rand, colour = 'white') {
  const out = mono(seconds);
  let b0 = 0, b1 = 0, b2 = 0, brown = 0;
  for (let i = 0; i < out.length; i++) {
    const w = rand() * 2 - 1;
    if (colour === 'pink') {
      b0 = 0.99765 * b0 + w * 0.099046;
      b1 = 0.963 * b1 + w * 0.2965164;
      b2 = 0.57 * b2 + w * 1.0526913;
      out[i] = (b0 + b1 + b2 + w * 0.1848) * 0.2;
    } else if (colour === 'brown') {
      brown = (brown + 0.02 * w) / 1.02;
      out[i] = brown * 3.5;
    } else out[i] = w;
  }
  return out;
}

const asFn = (v) => (typeof v === 'function' ? v : () => v);

export function osc(seconds, freq, shape = 'sine') {
  const out = mono(seconds);
  const f = asFn(freq);
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const dt = f(i / SR) / SR;
    phase += dt;
    const p = phase - Math.floor(phase);
    if (shape === 'sine') out[i] = Math.sin(TAU * p);
    else if (shape === 'saw') out[i] = 2 * p - 1 - blep(p, dt);
    else if (shape === 'square') out[i] = (p < 0.5 ? 1 : -1) + blep(p, dt) - blep((p + 0.5) % 1, dt);
    else out[i] = 4 * Math.abs(p - 0.5) - 1;
  }
  return out;
}

// Rounds off the jump in saw and square waves, which would otherwise alias.
function blep(p, dt) {
  if (p < dt) { const x = p / dt; return 2 * x - x * x - 1; }
  if (p > 1 - dt) { const x = (p - 1) / dt; return x * x + 2 * x + 1; }
  return 0;
}

export function partials(seconds, freq, list) {
  const out = mono(seconds);
  for (const [ratio, amp, decay] of list) {
    const f = freq * ratio;
    if (f > SR / 2.2) continue;
    const step = TAU * f / SR;
    const fall = Math.exp(-1 / (decay * SR));
    let env = amp;
    for (let i = 0; i < out.length; i++) {
      out[i] += Math.sin(step * i) * env;
      env *= fall;
    }
  }
  return out;
}

export function pluck(seconds, freq, rand, { bright = 0.5, sustain = 0.996, bend } = {}) {
  const out = mono(seconds);
  const size = Math.ceil(SR / freq) * 2 + 4;
  const line = new Float32Array(size);
  const period = SR / freq;
  let last = 0;
  for (let i = 0; i < size; i++) {
    last += (rand() * 2 - 1 - last) * (0.15 + bright * 0.85);
    line[i] = i < period ? last : 0;
  }
  // Any constant offset would ring for longer than the note, so remove it.
  const n = Math.ceil(period);
  let mean = 0;
  for (let i = 0; i < n; i++) mean += line[i] / n;
  for (let i = 0; i < n; i++) line[i] -= mean;
  let prev = 0;
  for (let i = 0; i < out.length; i++) {
    if (i < period) { out[i] = line[i]; continue; }
    const delay = bend ? period / bend(i / SR) : period;
    const pos = i - delay;
    const at = Math.floor(pos);
    const frac = pos - at;
    const v = (at >= 0 ? out[at] : 0) * (1 - frac) + (at + 1 < i ? out[at + 1] : 0) * frac;
    const s = (v * (0.5 + bright * 0.45) + prev * (0.5 - bright * 0.45)) * sustain;
    prev = v;
    out[i] = Math.max(-1.5, Math.min(1.5, s));
  }
  return out;
}

// ---- shaping ----

export function env(sig, { a = 0.005, d = 0, s = 1, r = 0.05 } = {}) {
  const n = sig.length;
  const len = n / SR;
  const total = a + r > len ? len / (a + r) : 1;
  const A = a * total, R = r * total;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    let g = 1;
    if (t < A) g = t / A;
    else if (d) g = s + (1 - s) * Math.exp(-(t - A) / d);
    if (len - t < R) g *= (len - t) / R;
    sig[i] *= g;
  }
  return sig;
}

export function shape(sig, fn) {
  for (let i = 0; i < sig.length; i++) sig[i] *= fn(i / SR);
  return sig;
}

export function drive(sig, amount) {
  const norm = Math.tanh(amount);
  for (let i = 0; i < sig.length; i++) sig[i] = Math.tanh(sig[i] * amount) / norm;
  return sig;
}

// Second-order filter. `freq` may be a function of time for sweeps.
export function filter(sig, type, freq, q = 0.707) {
  const f = asFn(freq);
  const moving = typeof freq === 'function';
  let b0, b1, b2, a1, a2, x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  const set = (hz) => {
    const w = TAU * Math.min(SR * 0.45, Math.max(15, hz)) / SR;
    const c = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al;
    if (type === 'low') { b1 = (1 - c) / a0; b0 = b2 = b1 / 2; }
    else if (type === 'high') { b1 = -(1 + c) / a0; b0 = b2 = -b1 / 2; }
    else { b0 = al / a0; b1 = 0; b2 = -b0; }
    a1 = (-2 * c) / a0; a2 = (1 - al) / a0;
  };
  set(f(0));
  for (let i = 0; i < sig.length; i++) {
    if (moving && i % 32 === 0) set(f(i / SR));
    const x = sig[i];
    const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    sig[i] = y;
  }
  return sig;
}

export function sum(...sigs) {
  const out = new Float32Array(Math.max(...sigs.map((s) => s.length)));
  for (const s of sigs) for (let i = 0; i < s.length; i++) out[i] += s[i];
  return out;
}

export function gain(sig, g) {
  for (let i = 0; i < sig.length; i++) sig[i] *= g;
  return sig;
}

// ---- whole-mix effects ----

export const ROOMS = {
  dry: null,
  room: { wet: 0.16, time: 0.5, size: 0.7, damp: 0.45 },
  studio: { wet: 0.1, time: 0.35, size: 0.6, damp: 0.5 },
  hall: { wet: 0.34, time: 2.4, size: 1.25, damp: 0.3 },
  cave: { wet: 0.5, time: 3.8, size: 1.6, damp: 0.35 },
};

export function reverb(mix, room) {
  const set = ROOMS[room];
  if (!set) return mix;
  const combs = [1557, 1617, 1491, 1422, 1277, 1356];
  for (const [side, spread] of [['left', 0], ['right', 23]]) {
    const dry = mix[side];
    const wet = new Float32Array(dry.length);
    for (const c of combs) {
      const n = Math.round(c * set.size) + spread;
      const buf = new Float32Array(n);
      const fb = 10 ** ((-3 * n) / SR / set.time);
      let store = 0, k = 0;
      for (let i = 0; i < dry.length; i++) {
        const y = buf[k];
        store = y * (1 - set.damp) + store * set.damp;
        buf[k] = dry[i] + store * fb;
        if (++k === n) k = 0;
        wet[i] += y / combs.length;
      }
    }
    for (const a of [225, 556]) {
      const n = a + spread;
      const buf = new Float32Array(n);
      let k = 0;
      for (let i = 0; i < wet.length; i++) {
        const y = buf[k];
        const x = wet[i] + y * 0.5;
        buf[k] = x;
        wet[i] = y - x * 0.5;
        if (++k === n) k = 0;
      }
    }
    for (let i = 0; i < dry.length; i++) dry[i] = dry[i] * (1 - set.wet * 0.5) + wet[i] * set.wet * 2.2;
  }
  return mix;
}

// Folds the tail back over the start so the end runs into the beginning.
export function makeLoop(mix, seconds, overlap) {
  const n = Math.round(seconds * SR);
  const o = Math.round(overlap * SR);
  const out = new Mix(seconds);
  for (const side of ['left', 'right']) {
    out[side].set(mix[side].subarray(0, n));
    for (let i = 0; i < o; i++) {
      const x = (i / o) * (Math.PI / 2);
      out[side][i] = mix[side][i] * Math.sin(x) + (mix[side][n + i] ?? 0) * Math.cos(x);
    }
  }
  return out;
}

export function finish(mix, { peak = 0.89, fadeIn = 0.003, fadeOut = 0.03, loop = false } = {}) {
  let max = 0;
  for (const side of [mix.left, mix.right]) for (const v of side) max = Math.max(max, Math.abs(v));
  const g = max > 1e-6 ? peak / max : 0;
  const n = mix.left.length;
  for (const side of [mix.left, mix.right]) {
    for (let i = 0; i < n; i++) {
      let f = g;
      if (!loop) f *= Math.min(1, i / (fadeIn * SR), (n - 1 - i) / (fadeOut * SR));
      side[i] *= f;
    }
  }
  return mix;
}

export function toWav({ left, right }) {
  const n = left.length;
  const view = new DataView(new ArrayBuffer(44 + n * 4));
  const text = (at, s) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF'); view.setUint32(4, 36 + n * 4, true); text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 2, true);
  view.setUint32(24, SR, true); view.setUint32(28, SR * 4, true);
  view.setUint16(32, 4, true); view.setUint16(34, 16, true);
  text(36, 'data'); view.setUint32(40, n * 4, true);
  for (let i = 0; i < n; i++) {
    view.setInt16(44 + i * 4, Math.max(-1, Math.min(1, left[i])) * 32767, true);
    view.setInt16(46 + i * 4, Math.max(-1, Math.min(1, right[i])) * 32767, true);
  }
  return view.buffer;
}
