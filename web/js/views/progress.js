import { el, bar, busy, notify, download, when } from '../ui.js';
import { state, exportAll, importAll } from '../store.js';
import { KINDS, kindById } from '../../content/kinds.js';
import { LEVELS } from '../../content/path.js';
import { coachPrompt } from '../coach.js';
import { levelProgress, lastTwoPeriods, habits, takeScore, isAi } from '../progress.js';
import { money } from '../engines.js';

const svg = (tag, attrs, ...kids) => { const n = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); n.append(...kids); return n; };

export function progress(_, refresh) {
  const { now, before } = lastTwoPeriods(state);
  const h = habits(state, coachPrompt, KINDS);
  const file = el('input', {
    type: 'file', accept: 'application/json,.json', class: 'sr', id: 'restore', onchange: async () => {
      try { const n = await importAll(await file.files[0].text()); notify(`Backup added: ${n} new items.`); refresh(); } catch (e) { notify(e.message, true); }
    },
  });
  return el('div', { class: 'page' }, el('h1', {}, 'Progress'),
    el('section', {}, el('h2', {}, 'Last seven days'), el('p', { class: 'hint' }, 'Counts AI and imported takes. Practice takes are left out.'),
      el('div', { class: 'stats' },
        stat('Takes per keeper', now.takesPerKeeper, before.takesPerKeeper, (n) => n.toFixed(1), 'down', 'Keep a take to start this number'),
        stat('First-try match', now.firstTryMatch, before.firstTryMatch, (n) => `${n.toFixed(1)} / 5`, 'up', 'Score the first take of a brief'),
        stat('Cost per keeper', now.costPerKeeper, before.costPerKeeper, money, 'down', 'Keep a take to start this number'),
        stat('Blind wins for the newer take', now.blindWinRate, before.blindWinRate, (n) => `${Math.round(n * 100)}%`, 'up', 'Run a blind test on two takes'))),
    chart(),
    el('section', {}, el('h2', {}, 'What your prompts leave out'),
      h.prompts ? h.missed.length ? el('div', {}, el('p', { class: 'hint' }, `From your last ${h.prompts === 1 ? 'prompt' : `${h.prompts} prompts`}, practice included.`), el('ul', { class: 'habits' }, h.missed.map((m) => el('li', {}, el('b', {}, m.name), el('span', {}, `Missing from ${m.count} of ${h.prompts}`), el('span', { class: 'hint' }, m.ask))))) : el('p', {}, 'Nothing. Your recent prompts cover every part.') : el('p', { class: 'hint' }, 'Make a few takes and your most common gaps show up here.')),
    el('section', {}, el('h2', {}, 'Levels'), el('ul', { class: 'level-bars' }, LEVELS.map((l) => { const p = levelProgress(l, state); return el('li', {}, el('span', {}, `${l.n}. ${l.name}`), bar(p.share, `${Math.round(p.share * 100)}% complete`), el('span', { class: 'hint' }, p.passed ? 'passed' : `${Math.round(p.share * 100)}%`)); }))),
    el('section', {}, el('h2', {}, 'Backup'), el('p', {}, 'Your work is saved in this browser only. Download a backup now and then, or to move to another computer.'),
      el('div', { class: 'row' },
        el('button', { type: 'button', class: 'button main', onclick: busy(async () => download(await exportAll({ withAudio: true }), `music-lab-${new Date().toISOString().slice(0, 10)}.json`), 'Packing…') }, 'Download backup'),
        el('button', { type: 'button', class: 'button', onclick: busy(async () => download(await exportAll({ withAudio: false }), `music-lab-${new Date().toISOString().slice(0, 10)}-no-audio.json`)) }, 'Without audio (small)'),
        el('button', { type: 'button', class: 'button', onclick: () => file.click() }, 'Restore a backup'), file)));
}

function stat(name, value, old, format, good, empty) {
  const known = value != null;
  let trend = null;
  if (known && old != null && format(value) !== format(old)) {
    const better = good === 'up' ? value > old : value < old;
    trend = el('span', { class: better ? 'better' : 'worse' }, `${better ? 'Better' : 'Worse'} than ${format(old)} the week before`);
  }
  return el('div', { class: 'stat' }, el('span', { class: 'label' }, name), el('strong', {}, known ? format(value) : '–'), trend ?? el('span', { class: 'hint' }, known ? 'No change to compare yet' : empty));
}

// One dot per scored AI take, with the average of the last five as a line.
function chart() {
  const all = state.takes.filter((t) => isAi(t) && takeScore(t) != null).sort((a, b) => a.at - b.at).slice(-60);
  const box = el('section', {}, el('h2', {}, 'Scores over time'));
  if (all.length < 3) { box.append(el('p', { class: 'hint' }, `Score three AI takes to see your trend. ${all.length} so far.`)); return box; }
  const W = 720, H = 220, L = 28, R = 12, T = 12, B = 24;
  const x = (i) => L + (i / (all.length - 1)) * (W - L - R);
  const y = (s) => T + ((5 - s) / 4) * (H - T - B);
  const scores = all.map(takeScore);
  const mean = scores.map((_, i) => { const w = scores.slice(Math.max(0, i - 4), i + 1); return w.reduce((a, b) => a + b, 0) / w.length; });
  const tip = el('p', { class: 'hint tip', role: 'status' }, 'Dots are takes. The line is the average of the last five. Point at a dot for details.');
  const say = (i) => { tip.textContent = `${scores[i].toFixed(1)} out of 5, ${kindById(all[i].kind).name.toLowerCase()}, ${all[i].engineName}, ${when(all[i].at)}`; };
  const plot = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img', 'aria-label': `Scores of your last ${all.length} AI takes. Recent average ${mean.at(-1).toFixed(1)} out of 5.` },
    ...[1, 2, 3, 4, 5].flatMap((s) => [svg('line', { x1: L, x2: W - R, y1: y(s), y2: y(s), class: 'grid' }), svg('text', { x: 8, y: y(s) + 4 }, String(s))]),
    svg('path', { d: mean.map((m, i) => `${i ? 'L' : 'M'}${x(i)} ${y(m)}`).join(''), class: 'mean' }),
    ...scores.map((s, i) => { const g = svg('g', { class: 'dot' }, svg('circle', { cx: x(i), cy: y(s), r: 12, class: 'hit' }), svg('circle', { cx: x(i), cy: y(s), r: 4 })); g.addEventListener('pointerenter', () => say(i)); return g; }),
    svg('text', { x: L, y: H - 4 }, new Date(all[0].at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })),
    svg('text', { x: W - R, y: H - 4, 'text-anchor': 'end' }, new Date(all.at(-1).at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })));
  box.append(plot, tip, el('a', { href: '#/takes' }, 'See every take with its score'));
  return box;
}
