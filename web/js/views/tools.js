import { el, field, busy, notify } from '../ui.js';
import { state, saveSetting } from '../store.js';
import { services, saveKey, money } from '../engines.js';
import { PICKS, SERVICES, OUTSIDE, RIGHTS, CHECKED } from '../../content/tools.js';

const priceText = (p) => [p.perTake && `${money(p.perTake)} a take`, p.perSecond && `${money(p.perSecond * 60)} a minute`].filter(Boolean).join(' plus ');
const out = (href, text) => el('a', { href, target: '_blank', rel: 'noopener' }, text);

export function tools(_, refresh) {
  return el('div', { class: 'page' }, el('h1', {}, 'Tools'),
    el('p', { class: 'lead' }, 'The practice engine is free. To make real audio, connect one of these with your own key. You pay the service directly.'),
    !services.online && el('p', { class: 'notice-this' }, 'You are viewing the lab without its server, so only the practice engine and imports work. Run start.bat on your computer to connect tools.'),
    el('div', { class: 'services' }, Object.keys(SERVICES).map((id) => service(id, refresh))),
    el('section', {}, el('h2', {}, 'Tools without a connection'), OUTSIDE.map((t) => el('p', {}, el('b', {}, t.url ? out(t.url, t.name) : t.name), `. ${t.text}`))),
    el('section', {}, el('h2', {}, 'Which to try first'), el('div', { class: 'scroll' }, el('table', {}, el('thead', {}, el('tr', {}, ['For', 'Start with', 'Compare against', 'Why'].map((t) => el('th', { scope: 'col' }, t)))), el('tbody', {}, PICKS.map((p) => el('tr', {}, el('th', { scope: 'row' }, p.kind), el('td', {}, p.first), el('td', {}, p.second), el('td', {}, p.why))))))
      , el('p', { class: 'hint' }, `Based on published features, prices and terms, checked ${CHECKED}. Nobody has compared them by ear yet. That is your job here.`)),
    el('section', {}, el('h2', {}, 'Before you publish'), el('ul', { class: 'plain' }, RIGHTS.map((r) => el('li', {}, r)))));
}

function service(id, refresh) {
  const info = SERVICES[id];
  const live = services.list.find((s) => s.id === id);
  const name = live?.name ?? { fal: 'fal.ai', elevenlabs: 'ElevenLabs', gemini: 'Google Gemini API' }[id];
  const key = el('input', { type: 'password', autocomplete: 'off', placeholder: live?.connected ? 'Saved. Paste a new key to replace it' : 'Paste your key' });
  const form = el('form', { onsubmit: (e) => { e.preventDefault(); form.querySelector('.save').click(); } },
    field('Key', key, live?.connected ? null : el('span', {}, out(info.keys, `Get a key from ${name}`), '. It is saved in the .env file on this computer.')),
    el('div', { class: 'row' },
      el('button', { type: 'button', class: 'button main save', onclick: busy(async () => { if (!key.value.trim()) throw new Error('Paste a key first.'); await saveKey(id, key.value); notify(`${name} key saved. Make a take in the lab to test it.`); refresh(); }) }, live?.connected ? 'Replace key' : 'Connect'),
      live?.connected && el('button', { type: 'button', class: 'button quiet', onclick: busy(async () => { await saveKey(id, ''); notify(`${name} key removed.`); refresh(); }) }, 'Remove key')));
  return el('section', { class: 'service' },
    el('div', { class: 'coach-head' }, el('h2', {}, name), el('span', { class: live?.connected ? 'tag on' : 'tag' }, live?.connected ? 'Key saved' : 'Not connected')),
    el('p', {}, info.what), el('p', { class: 'hint' }, info.cost),
    live && el('ul', { class: 'plain' }, live.engines.map((e) => el('li', {}, el('b', {}, e.name), `, ${priceText(e.price)}. ${e.licence}`))),
    services.online && form,
    services.online && field('Your plan', el('select', { onchange: (e) => saveSetting('plans', { ...state.plans, [id]: e.target.value }).catch((err) => notify(err.message, true)) }, ['not set', 'free', 'paid'].map((p) => el('option', { value: p, selected: (state.plans[id] ?? 'not set') === p }, p[0].toUpperCase() + p.slice(1)))), 'Saved with each take, as a record of your rights.'));
}
