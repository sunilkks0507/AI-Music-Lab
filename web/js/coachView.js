// The live checklist under a prompt box. Used by the lab and by lessons.
import { el } from './ui.js';
import { coachPrompt, addPhrase } from './coach.js';

export function coachPanel({ kind, prompt, lyrics, onchange }) {
  const score = el('strong');
  const meter = el('div', { class: 'meter' }, el('i'));
  const rows = el('ul', { class: 'parts' });
  const notes = el('div', { class: 'warnings' });
  const lyricList = el('ul', { class: 'lyric-checks' });
  const root = el('section', { class: 'coach', 'aria-label': 'Prompt coach' },
    el('div', { class: 'coach-head' }, el('h3', {}, 'Prompt coach'), score), meter, rows, lyricList, notes);
  let report;

  const update = () => {
    const k = kind();
    report = coachPrompt(k, prompt.value, lyrics?.value);
    score.textContent = `${report.score} / 100`;
    meter.firstChild.style.width = `${report.score}%`;
    rows.replaceChildren(...report.parts.map((p) => el('li', { class: p.state },
      el('span', { class: 'lamp', 'aria-hidden': 'true' }),
      el('div', {},
        el('b', {}, p.name), ' ',
        el('span', { class: 'sr' }, { found: 'covered. ', partial: 'partly covered. ', missing: 'missing. ' }[p.state]),
        p.found.length ? el('span', { class: 'found' }, p.found.slice(0, 4).map((f) => f.text).join(', ')) : null,
        p.state === 'found' ? null : el('p', {}, p.ask),
        p.state === 'found' ? null : el('div', { class: 'chips' }, p.chips.map((c) => el('button', {
          type: 'button', class: 'chip', 'aria-label': `Add “${c}” to the prompt`,
          onclick: () => { prompt.value = addPhrase(prompt.value, c); prompt.dispatchEvent(new Event('input', { bubbles: true })); prompt.focus(); },
        }, c))),
      ))));
    lyricList.hidden = !report.lyrics;
    if (report.lyrics) lyricList.replaceChildren(...report.lyrics.checks.map((c) => el('li', { class: c.ok ? 'ok' : '' }, el('span', { class: 'sr' }, c.ok ? 'Done: ' : 'Missing: '), c.text)));
    notes.replaceChildren(...report.warnings.map((w) => el('p', {}, w.text)));
    onchange?.(report);
  };
  prompt.addEventListener('input', update);
  lyrics?.addEventListener('input', update);
  root.update = update;
  Object.defineProperty(root, 'report', { get: () => report });
  return root;
}

// What the practice engine understood, and what it chose by itself.
export function planView(plan) {
  if (!plan) return ''; // only the practice engine explains itself
  return el('div', { class: 'plan' },
    plan.guessed.length ? el('div', { class: 'guessed' }, el('h4', {}, 'You left out, so it guessed'), el('ul', {}, plan.guessed.map((g) => el('li', {}, el('b', {}, g.part), `: ${g.choice}`)))) : el('p', { class: 'good' }, 'It had nothing left to guess.'),
    plan.heard.length ? el('div', { class: 'heard' }, el('h4', {}, 'It acted on'), el('ul', {}, plan.heard.map((h) => el('li', {}, el('b', {}, h.word), `: ${h.effect}`)))) : null,
    plan.warnings.map((w) => el('p', { class: 'hint' }, w)));
}
