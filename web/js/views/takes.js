import { el, field, player, busy, notify, when, download } from '../ui.js';
import { state, addTake, addDuel, audioOf, removeTake } from '../store.js';
import { KINDS, kindById } from '../../content/kinds.js';
import { takeScore, isAi } from '../progress.js';
import { money } from '../engines.js';
import { rate } from './lab.js';

const EXT = { 'audio/mpeg': 'mp3', 'audio/wav': 'wav', 'audio/x-wav': 'wav', 'audio/flac': 'flac', 'audio/ogg': 'ogg', 'audio/mp4': 'm4a' };
const filter = { kind: '', show: '' };

export function takes() {
  const list = el('ul', { class: 'takes' });
  const picked = new Set();
  const tray = el('div', { class: 'tray', hidden: true });
  const showTray = () => {
    tray.hidden = !picked.size;
    const [a, b] = [...picked].map((id) => state.takes.find((t) => t.id === id)).sort((x, y) => x.at - y.at);
    tray.replaceChildren(el('span', {}, picked.size === 1 ? 'Pick one more take to compare.' : 'Two takes picked.'), b ? el('a', { class: 'button main', href: `#/compare/${a.id}/${b.id}` }, 'Start blind test') : '');
  };
  const show = () => {
    const rows = state.takes.filter((t) => (!filter.kind || t.kind === filter.kind) && (!filter.show || (filter.show === 'kept' ? t.kept : filter.show === 'ai' ? isAi(t) : takeScore(t) == null))).sort((a, b) => b.at - a.at);
    list.replaceChildren(...(rows.length ? rows.map(row) : [el('li', { class: 'empty' }, state.takes.length ? 'No takes match. Try another filter.' : 'Takes you make in the lab appear here.', ' ', !state.takes.length && el('a', { href: '#/lab' }, 'Open the lab'))]));
  };
  const row = (t) => {
    const brief = state.briefs.find((b) => b.id === t.briefId);
    const score = takeScore(t);
    return el('li', { class: 'take' },
      el('div', { class: 'take-head' }, el('b', { class: 'big-score' }, score?.toFixed(1) ?? '–'), el('div', {}, el('p', { class: 'title' }, brief?.title ?? kindById(t.kind).name, t.kept && el('span', { class: 'tag' }, 'Kept')), el('p', { class: 'hint' }, [t.engineName, when(t.at), t.cost ? money(t.cost) : null].filter(Boolean).join(', '))),
        el('label', { class: 'check' }, el('input', { type: 'checkbox', onchange: (e) => { if (e.target.checked && picked.size === 2) { e.target.checked = false; notify('Two takes at a time.'); return; } if (e.target.checked) picked.add(t.id); else picked.delete(t.id); showTray(); } }), 'Compare')),
      player(() => audioOf(t.id), { loop: t.looped, label: `take from ${when(t.at)}` }),
      el('p', { class: 'said' }, t.prompt || 'No prompt saved'),
      el('details', {}, el('summary', {}, 'Score and details'), rate(t, show), el('dl', {}, facts(t).map(([k, v]) => [el('dt', {}, k), el('dd', {}, v)])),
        el('div', { class: 'row' },
          el('a', { class: 'button', href: `#/lab?from=${t.id}` }, 'Make a new version'),
          el('button', { type: 'button', class: 'button', onclick: busy(async () => { const b = await audioOf(t.id); if (!b) throw new Error('This take’s audio is missing.'); download(b, `${t.kind}-${t.id}.${EXT[b.type.split(';')[0]] ?? 'mp3'}`); }) }, 'Download'),
          remover(t, () => { picked.delete(t.id); showTray(); show(); }))));
  };
  show();
  return el('div', { class: 'page' }, el('h1', {}, 'Takes'),
    el('div', { class: 'filters' },
      field('Kind', el('select', { onchange: (e) => { filter.kind = e.target.value; show(); } }, el('option', { value: '' }, 'All kinds'), KINDS.map((k) => el('option', { value: k.id, selected: filter.kind === k.id }, k.name)))),
      field('Show', el('select', { onchange: (e) => { filter.show = e.target.value; show(); } }, [['', 'All takes'], ['kept', 'Kept'], ['ai', 'AI takes only'], ['new', 'Not scored yet']].map(([v, n]) => el('option', { value: v, selected: filter.show === v }, n))))),
    importer(show), tray, list);
}

// Asks once more in place, because a deleted take cannot be brought back.
function remover(t, then) {
  const b = el('button', { type: 'button', class: 'button quiet', onclick: async () => {
    if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Delete for good?'; setTimeout(() => { delete b.dataset.sure; b.textContent = 'Delete'; }, 4000); return; }
    try { await removeTake(t.id); then(); } catch (e) { notify(e.message, true); }
  } }, 'Delete');
  return b;
}

const facts = (t) => [
  t.lyrics && ['Lyrics', el('pre', {}, t.lyrics)], t.negative && ['Left out', t.negative], t.editOf && ['Edit of', 'an earlier take'], t.change && ['Changed', t.change], t.fault && ['Fault', t.fault],
  t.promptScore != null && ['Prompt score', `${t.promptScore} / 100`], t.seconds && ['Length asked for', `${t.seconds} s`], t.seed != null && ['Seed', String(t.seed)], t.loop && ['Loop', 'on'],
  t.influence != null && ['Prompt influence', String(t.influence)], t.service && ['Service', t.service], t.account && ['Plan', t.account], t.licence && ['Licence note', t.licence],
].filter(Boolean);

function importer(then) {
  const form = el('form', {
    onsubmit: async (e) => {
      e.preventDefault();
      const f = new FormData(form);
      const file = f.get('file');
      if (!file?.size) { notify('Choose an audio file first.', true); return; }
      try {
        await new OfflineAudioContext(1, 1, 22050).decodeAudioData(await file.arrayBuffer());
      } catch { notify('This browser cannot play that file. Try MP3 or WAV.', true); return; }
      try {
        await addTake({ kind: f.get('kind'), prompt: f.get('prompt').trim(), lyrics: '', briefId: f.get('brief') || null, parentId: null, change: '', engine: 'import', engineName: f.get('tool').trim(), service: f.get('tool').trim(), cost: f.get('cost') ? +f.get('cost') : null, licence: '', account: f.get('plan').trim() || 'not set', seed: null, scores: {}, kept: false, fault: '', promptScore: null, plan: null, looped: false }, new Blob([file], { type: file.type || 'audio/mpeg' }));
        form.reset(); box.open = false; notify('Imported. Open it below to score it.'); then();
      } catch (err) { notify(err.message, true); }
    },
  },
  field('Audio file', el('input', { type: 'file', name: 'file', accept: 'audio/*' })),
  field('Made with', el('input', { name: 'tool', required: true, placeholder: 'Suno v6' })),
  field('Kind', el('select', { name: 'kind' }, KINDS.map((k) => el('option', { value: k.id, selected: k.id === 'song' }, k.name)))),
  field('Brief', el('select', { name: 'brief' }, el('option', { value: '' }, 'None'), state.briefs.map((b) => el('option', { value: b.id }, b.title)))),
  field('Prompt you used', el('textarea', { name: 'prompt', rows: 3 })),
  field('Your plan there', el('input', { name: 'plan', placeholder: 'Free, Pro…' }), 'Free plans often do not allow commercial use.'),
  field('Cost in dollars', el('input', { name: 'cost', type: 'number', min: 0, step: '0.001' })),
  el('button', { class: 'button main' }, 'Import take'));
  form.elements.brief.addEventListener('change', () => { const b = state.briefs.find((x) => x.id === form.elements.brief.value); if (b) form.elements.kind.value = b.kind; });
  const box = el('details', { class: 'import' }, el('summary', {}, 'Import audio made in another tool'), form);
  return box;
}

export function compare(oldId, newId) {
  const [older, newer] = [oldId, newId].map((id) => state.takes.find((t) => t.id === id));
  if (!older || !newer) return el('div', { class: 'page' }, el('h1', {}, 'One of those takes is gone'), el('a', { href: '#/takes' }, 'Back to takes'));
  const order = Math.random() < 0.5 ? [older, newer] : [newer, older];
  const out = el('div', { role: 'status' });
  const heard = new Set();
  const buttons = el('div', { class: 'row' });
  const vote = (take) => busy(async () => {
    if (heard.size < 2) throw new Error('Play both before you choose.');
    const winner = !take ? 'tie' : take === newer ? 'new' : 'old';
    await addDuel({ kind: newer.kind, oldId, newId, winner, ai: isAi(older) && isAi(newer) });
    buttons.hidden = true;
    out.replaceChildren(el('h2', {}, { new: 'The newer take won', old: 'The older take won', tie: 'No clear winner' }[winner]),
      el('p', {}, { new: 'Your change helped. Carry on from this one.', old: 'Your change made it worse. Go back to the older prompt and try a different fix.', tie: 'The change did not matter to your ear. Try a bigger one.' }[winner]),
      el('div', { class: 'compare' }, order.map((t, i) => el('div', { class: 'side' }, el('h3', {}, `${'AB'[i]} was the ${t === newer ? 'newer' : 'older'} take`), el('blockquote', {}, t.prompt || 'No prompt saved'), el('p', { class: 'hint' }, t.engineName)))),
      el('div', { class: 'row' }, el('a', { class: 'button main', href: `#/lab?from=${winner === 'old' ? oldId : newId}` }, 'Improve the winner'), el('a', { class: 'button', href: '#/takes' }, 'Back to takes')));
  });
  buttons.append(...order.map((t, i) => el('button', { type: 'button', class: 'button main', onclick: vote(t) }, `${'AB'[i]} is better`)), el('button', { type: 'button', class: 'button', onclick: vote(null) }, 'Can’t tell'));
  return el('div', { class: 'page' }, el('h1', {}, 'Blind test'), el('p', { class: 'lead' }, 'One of these is the newer take. Play both, then choose with your ears.'),
    older.kind !== newer.kind && el('p', { class: 'notice-this' }, `These are different kinds of audio, so the result will say little.`),
    el('div', { class: 'compare' }, order.map((t, i) => { const p = player(() => audioOf(t.id), { tall: true, label: `take ${'AB'[i]}` }); p.querySelector('.play').addEventListener('click', () => heard.add(i)); return el('div', { class: 'side' }, el('h3', {}, 'AB'[i]), p); })),
    buttons, out);
}
