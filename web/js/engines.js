// One way to make audio, whichever engine does the work.
export const PRACTICE = {
  id: 'practice', name: 'Practice engine', providerName: 'Built in', connected: true,
  kinds: ['sfx', 'ambience', 'instrument', 'bgm', 'music', 'song'], seconds: [1, 90], options: ['seed'], price: {},
  licence: 'Made by the lab’s own synthesizer. Yours to use.',
  tip: 'Free and offline. A simple synthesizer, not AI, for practising prompts.',
};

export const services = { online: false, list: [] };

export async function loadServices() {
  try {
    const res = await fetch('/api/engines');
    if (!res.ok || !res.headers.get('content-type')?.includes('json')) throw new Error();
    services.list = await res.json();
    services.online = true;
  } catch {
    services.online = false;
    services.list = [];
  }
}

export const allEngines = () => [PRACTICE, ...services.list.flatMap((p) => p.engines.map((e) => ({ ...e, provider: p.id, providerName: p.name, connected: p.connected })))];
export const engineById = (id) => allEngines().find((e) => e.id === id) ?? PRACTICE;

export function price(engine, seconds) {
  const { perTake = 0, perSecond = 0 } = engine.price ?? {};
  return perTake + perSecond * Math.min(engine.seconds[1], Math.max(engine.seconds[0], seconds));
}
export const money = (n) => (n == null ? 'unknown' : n === 0 ? 'free' : n < 0.01 ? `$${n.toFixed(3)}` : `$${n.toFixed(2)}`);

async function post(path, body) {
  let res;
  try {
    res = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Music-Lab': '1' }, body: JSON.stringify(body) });
  } catch {
    throw new Error('The lab’s server has stopped. Run start.bat again, then retry.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? 'The lab could not make this audio.');
  return data;
}

export async function saveKey(provider, key) {
  services.list = await post('/api/keys', { provider, key });
}

let worker;
let count = 0;
const waiting = new Map();
export function practise(input) {
  if (!worker) {
    worker = new Worker(new URL('./engine/worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => {
      const w = waiting.get(data.id);
      waiting.delete(data.id);
      if (data.error) w.no(new Error(data.error));
      else w.ok({ blob: new Blob([data.wav], { type: 'audio/wav' }), plan: data.plan, loop: data.loop });
    };
    worker.onerror = () => { for (const w of waiting.values()) w.no(new Error('The practice engine could not start in this browser.')); waiting.clear(); worker = null; };
  }
  return new Promise((ok, no) => {
    const id = ++count;
    waiting.set(id, { ok, no });
    worker.postMessage({ id, input });
  });
}

export async function generate(engine, input) {
  if (engine.id === 'practice') {
    const { blob, plan, loop } = await practise(input);
    return { blob, plan, loop, seed: input.seed, cost: 0, licence: engine.licence, ref: null };
  }
  const r = await post('/api/generate', { ...input, engine: engine.id });
  const bytes = Uint8Array.from(atob(r.audio), (c) => c.charCodeAt(0));
  return { blob: new Blob([bytes], { type: r.mime }), plan: null, loop: Boolean(input.loop), seed: r.seed, cost: r.cost, licence: r.licence, ref: r.ref };
}

export const newSeed = () => 1 + Math.floor(Math.random() * 999_999);
