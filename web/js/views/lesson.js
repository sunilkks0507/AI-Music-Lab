import { el, player, busy, notify } from '../ui.js';
import { state, saveSetting } from '../store.js';
import { lessonById, levelOfLesson, LESSONS } from '../../content/path.js';
import { kindById } from '../../content/kinds.js';
import { practise, newSeed } from '../engines.js';
import { coachPanel, planView } from '../coachView.js';

export function lesson(id) {
  const l = lessonById(id);
  if (!l) return el('div', { class: 'page' }, el('h1', {}, 'That lesson does not exist'), el('a', { href: '#/learn' }, 'Back to lessons'));
  const level = levelOfLesson(id);
  const kind = kindById(l.kind);
  const done = { quiz: false, task: false };
  const finish = el('section', { class: 'finish', hidden: true });

  const check = async () => {
    if (!done.quiz || !done.task || !finish.hidden) return;
    const next = LESSONS[LESSONS.indexOf(l) + 1];
    finish.hidden = false;
    finish.replaceChildren(el('h2', {}, 'Lesson done'), el('div', { class: 'row' },
      el('a', { class: 'button main', href: next ? `#/lesson/${next.id}` : '#/learn' }, next ? `Next: ${next.title}` : 'Back to lessons'),
      el('a', { class: 'button', href: level.kind ? `#/lab?kind=${level.kind}` : '#/ear' }, level.kind ? 'Use it in the lab' : 'Try ear training')));
    await saveSetting('lessons', { ...state.lessons, [id]: { done: true, at: state.lessons[id]?.at ?? Date.now() } });
  };

  const sharedSeed = newSeed();
  const shuffle = (setSeed) => (l.sameSeed ? sharedSeed : setSeed);
  return el('article', { class: 'page lesson' },
    el('p', { class: 'where' }, el('a', { href: '#/learn' }, `Level ${level.n}, ${level.name}`)),
    el('h1', {}, l.title),
    l.idea.map((t) => el('p', { class: 'lead' }, t)),
    el('section', {}, el('h2', {}, 'Hear the difference'),
      el('div', { class: 'compare' }, listen(l.a, kind, shuffle(newSeed()), l.sameSeed), listen(l.b, kind, shuffle(newSeed()), l.sameSeed)),
      el('p', { class: 'notice-this' }, l.notice)),
    el('section', {}, el('h2', {}, 'Quick check'), quiz(l.quiz, () => { done.quiz = true; check().catch((e) => notify(e.message, true)); })),
    el('section', {}, el('h2', {}, 'Your turn'), task(l, kind, () => { done.task = true; check().catch((e) => notify(e.message, true)); })),
    finish);
}

function listen(side, kind, seed, fixed) {
  const slot = el('div', { class: 'slot' }, el('p', { class: 'hint' }, 'Press Play to make it.'));
  const make = async (newOne) => {
    const { blob, plan, loop } = await practise({ kind: kind.id, prompt: side.prompt, lyrics: side.lyrics ?? '', seconds: kind.id === 'sfx' ? 4 : kind.id === 'ambience' || kind.id === 'instrument' ? 10 : 16, seed: newOne ? newSeed() : seed });
    const p = player(blob, { loop, label: side.label });
    slot.replaceChildren(p, planView(plan));
    await p.prepare();
    p.play();
    button.textContent = 'Again';
    button.hidden = Boolean(fixed);
  };
  let made = false;
  const button = el('button', { type: 'button', class: 'button', onclick: busy(async () => { await make(made); made = true; }) }, 'Play');
  return el('div', { class: 'side' }, el('h3', {}, side.label), el('blockquote', {}, side.prompt), side.lyrics && el('pre', {}, side.lyrics), button, slot);
}

function quiz(q, onright) {
  const say = el('p', { role: 'status' });
  const box = el('div', { class: 'quiz' }, el('p', {}, q.q), q.options.map((o, i) => el('button', {
    type: 'button', class: 'answer', onclick: (e) => {
      const right = i === q.answer;
      e.currentTarget.classList.add(right ? 'right' : 'wrong');
      say.textContent = right ? `Yes. ${q.why}` : 'Not that one. Have another go.';
      if (right) { box.querySelectorAll('.answer').forEach((b) => { b.disabled = true; }); onright(); }
    },
  }, o)), say);
  return box;
}

function task(l, kind, onpass) {
  const t = l.task;
  const prompt = el('textarea', { rows: 4, value: t.starter, 'aria-label': 'Your prompt', spellcheck: true });
  const lyrics = l.lyrics && el('textarea', { rows: 7, value: t.lyricsStarter ?? '', 'aria-label': 'Your lyrics' });
  const slot = el('div', { class: 'slot' });
  const goal = el('p', { class: 'goal' });
  let passed = false;
  const panel = coachPanel({
    kind: () => kind, prompt, lyrics, onchange: (r) => {
      goal.textContent = r.score >= t.pass ? 'Clear enough. Now listen to it.' : `Reach ${t.pass} to pass. You are at ${r.score}.`;
    },
  });
  panel.update();
  const go = el('button', {
    type: 'button', class: 'button main', onclick: busy(async () => {
      if (!prompt.value.trim()) throw new Error('Write a prompt first.');
      const score = panel.report.score;
      const { blob, plan, loop } = await practise({ kind: kind.id, prompt: prompt.value, lyrics: lyrics?.value ?? '', seconds: kind.seconds.start, seed: newSeed() });
      const p = player(blob, { loop, tall: true, label: 'your sound' });
      slot.replaceChildren(p, planView(plan));
      await p.prepare();
      p.play();
      if (score >= t.pass && !passed) { passed = true; onpass(); }
    }, 'Making it…'),
  }, 'Make it');
  return el('div', { class: 'task' }, el('p', { class: 'brief' }, t.brief), prompt, lyrics && el('div', {}, el('h3', {}, 'Lyrics'), lyrics), panel, goal, go, slot);
}
