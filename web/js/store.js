// Everything you make is saved in this browser. Audio and takes live in
// IndexedDB, and `state` is an in-memory copy the screens read from.
const NAME = 'ai-music-lab';
const STORES = ['takes', 'audio', 'briefs', 'duels', 'settings'];

export const state = { takes: [], briefs: [], duels: [], lessons: {}, ear: { clips: 0, right: 0, asked: 0, words: [] }, plans: {}, pieces: {}, saved: true };

let db = null;
const memoryAudio = new Map();
const listeners = new Set();
export const onChange = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
const changed = () => listeners.forEach((fn) => fn());

const ask = (request) => new Promise((ok, no) => { request.onsuccess = () => ok(request.result); request.onerror = () => no(request.error); });

function open() {
  return new Promise((ok, no) => {
    const r = indexedDB.open(NAME, 1);
    r.onupgradeneeded = () => STORES.forEach((s) => r.result.createObjectStore(s));
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
}

export async function load() {
  try {
    db = await open();
    for (const s of ['takes', 'briefs', 'duels']) state[s] = await ask(db.transaction(s).objectStore(s).getAll());
    for (const k of ['lessons', 'ear', 'plans', 'pieces']) state[k] = (await ask(db.transaction('settings').objectStore('settings').get(k))) ?? state[k];
    // Ask the browser not to clear the audio when disk space runs low.
    navigator.storage?.persist?.();
  } catch {
    db = null;
    state.saved = false;
  }
}

function put(store, key, value) {
  if (!db) return Promise.resolve();
  return new Promise((ok, no) => {
    const tx = db.transaction(store, 'readwrite');
    if (value === undefined) tx.objectStore(store).delete(key);
    else tx.objectStore(store).put(value, key);
    tx.oncomplete = ok;
    tx.onerror = tx.onabort = () => no(tx.error ?? new Error('Could not save.'));
  });
}

const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

async function add(store, item) {
  const row = { id: newId(), at: Date.now(), ...item };
  await put(store, row.id, row);
  state[store].push(row);
  changed();
  return row;
}

export async function addTake(take, blob) {
  const id = newId();
  if (db) await put('audio', id, blob); else memoryAudio.set(id, blob);
  return add('takes', { ...take, id });
}
export const addBrief = (brief) => add('briefs', brief);
export const addDuel = (duel) => add('duels', duel);

export async function updateTake(id, patch) {
  const take = state.takes.find((t) => t.id === id);
  Object.assign(take, patch);
  await put('takes', id, take);
  changed();
  return take;
}

export async function removeTake(id) {
  state.takes = state.takes.filter((t) => t.id !== id);
  memoryAudio.delete(id);
  await put('takes', id);
  await put('audio', id);
  changed();
}

export async function saveSetting(key, value) {
  state[key] = value;
  await put('settings', key, value);
  changed();
}

export async function audioOf(id) {
  return db ? ask(db.transaction('audio').objectStore('audio').get(id)) : memoryAudio.get(id);
}

const toBase64 = (blob) => new Promise((ok, no) => {
  const r = new FileReader();
  r.onload = () => ok(r.result);
  r.onerror = () => no(r.error);
  r.readAsDataURL(blob);
});

export async function exportAll({ withAudio }) {
  const audio = {};
  if (withAudio) for (const t of state.takes) { const b = await audioOf(t.id); if (b) audio[t.id] = await toBase64(b); }
  const { takes, briefs, duels, lessons, ear, plans, pieces } = state;
  return new Blob([JSON.stringify({ app: NAME, version: 1, at: Date.now(), takes, briefs, duels, lessons, ear, plans, pieces, audio })], { type: 'application/json' });
}

// Adds what a backup holds. Nothing already here is removed.
export async function importAll(text) {
  let data;
  try { data = JSON.parse(text); } catch { data = null; }
  if (data?.app !== NAME) throw new Error('That file is not a backup from this lab.');
  let count = 0;
  for (const store of ['takes', 'briefs', 'duels']) {
    for (const row of data[store] ?? []) {
      if (!row?.id || state[store].some((x) => x.id === row.id)) continue;
      const sound = data.audio?.[row.id];
      if (store === 'takes' && typeof sound === 'string' && sound.startsWith('data:')) {
        const blob = await (await fetch(sound)).blob();
        if (db) await put('audio', row.id, blob); else memoryAudio.set(row.id, blob);
      }
      await put(store, row.id, row);
      state[store].push(row);
      count++;
    }
  }
  await saveSetting('lessons', { ...data.lessons, ...state.lessons });
  await saveSetting('pieces', { ...data.pieces, ...state.pieces });
  if ((data.ear?.clips ?? 0) > state.ear.clips) await saveSetting('ear', data.ear);
  return count;
}
