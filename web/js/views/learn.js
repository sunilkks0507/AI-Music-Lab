import { el, bar, plural, notify } from '../ui.js';
import { state, saveSetting } from '../store.js';
import { LEVELS, PASS, lessonById } from '../../content/path.js';
import { levelProgress, nextStep } from '../progress.js';
import { services } from '../engines.js';

export function learn() {
  const step = nextStep(state);
  return el('div', { class: 'page' },
    el('h1', {}, 'Learn to make sound with AI'),
    hero(step),
    el('ol', { class: 'levels' }, LEVELS.map((l) => levelCard(l, step.level?.id === l.id))));
}

function hero(step) {
  const connected = services.list.some((s) => s.connected);
  const say = {
    lesson: () => { const l = lessonById(step.lesson); return [`Level ${step.level.n}, ${step.level.name}`, l.title, `${l.minutes} minutes. Free, and works offline.`, `#/lesson/${l.id}`, 'Start lesson']; },
    ear: () => ['Level 1, Listening', 'Train your ear', `Name what you hear in ${PASS.earClips} short clips.`, '#/ear', 'Start listening'],
    brief: () => [`Level ${step.level.n}, ${step.level.name}`, 'Make something for a real brief', connected ? `Pass ${PASS.briefs} briefs with an AI tool. A brief passes at ${PASS.score} out of 5 within ${PASS.takes} takes.` : 'Briefs need a real AI tool. Connect one, or import audio you made elsewhere.', connected ? `#/lab?kind=${step.level.kind}` : '#/tools', connected ? 'Open the lab' : 'Connect a tool'],
    duel: () => ['Level 7, Editing and mixing', 'Beat your own best take', 'Improve one of your songs or tracks, then prove it in a blind test.', '#/takes', 'Choose a take'],
    done: () => ['All seven levels passed', 'Keep your ear sharp', 'Repeat your first briefs once a month and compare them blind.', '#/progress', 'See your progress'],
  }[step.type]();
  return el('section', { class: 'hero' },
    el('p', { class: 'where' }, say[0]), el('h2', {}, say[1]), el('p', {}, say[2]),
    el('div', { class: 'row' }, el('a', { class: 'button main', href: say[3] }, say[4]), step.type === 'lesson' && el('a', { class: 'button', href: '#/lab' }, 'Go straight to the lab')));
}

function levelCard(level, current) {
  const p = levelProgress(level, state);
  const lessons = level.lessons.map((id) => {
    const l = lessonById(id);
    const done = state.lessons[id]?.done;
    return el('li', { class: done ? 'done' : '' }, el('span', { class: 'lamp', 'aria-hidden': 'true' }), el('a', { href: `#/lesson/${id}` }, l.title), el('span', { class: 'hint' }, done ? 'done' : `${l.minutes} min`));
  });
  const practice = level.id === 'listening' ? ['#/ear', 'Ear training'] : level.needsDuel ? ['#/takes', 'Blind test on your takes'] : [`#/lab?kind=${level.kind}`, 'Briefs in the lab'];
  return el('li', { class: `level${current ? ' current' : ''}${p.passed ? ' passed' : ''}` },
    el('details', { open: current },
      el('summary', {}, el('span', { class: 'n' }, level.n), el('span', { class: 'name' }, level.name), el('span', { class: 'hint' }, p.passed ? 'passed' : `${p.lessons} of ${plural(p.lessonsTotal, 'lesson')}, ${p.have} of ${p.need} ${p.unit}`), bar(p.share, `${level.name}: ${Math.round(p.share * 100)}% complete`)),
      el('div', { class: 'level-body' },
        el('p', {}, level.learn),
        el('ul', { class: 'steps' }, lessons, el('li', { class: p.have >= p.need ? 'done' : '' }, el('span', { class: 'lamp', 'aria-hidden': 'true' }), el('a', { href: practice[0] }, practice[1]), el('span', { class: 'hint' }, `${p.have} of ${p.need} ${p.unit}`))),
        el('label', { class: 'check' }, el('input', {
          type: 'checkbox', checked: Boolean(state.pieces[level.id]),
          onchange: (e) => saveSetting('pieces', { ...state.pieces, [level.id]: e.target.checked }).then(() => e.target.checked && notify('Finished piece marked as done.')).catch((err) => notify(err.message, true)),
        }), el('span', {}, el('b', {}, 'Finished piece: '), level.piece)))));
}
