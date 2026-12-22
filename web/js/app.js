import { el, stopAll, notify } from './ui.js';
import { load, state } from './store.js';
import { loadServices } from './engines.js';
import { learn } from './views/learn.js';
import { lesson } from './views/lesson.js';
import { ear } from './views/ear.js';
import { lab } from './views/lab.js';
import { takes, compare } from './views/takes.js';
import { progress } from './views/progress.js';
import { tools } from './views/tools.js';

const NAV = [['learn', 'Learn'], ['lab', 'Lab'], ['takes', 'Takes'], ['progress', 'Progress'], ['tools', 'Tools']];
const PARENT = { lesson: 'learn', ear: 'learn', compare: 'takes' };
const VIEWS = { learn, lab, takes, progress, tools, ear, lesson: (_, r, id) => lesson(id), compare: (_, r, a, b) => compare(a, b) };

function show(moved = true) {
  stopAll();
  if (moved) document.getElementById('notice').className = '';
  const [path, search = ''] = location.hash.replace(/^#\/?/, '').split('?');
  const [name, ...args] = path.split('/').map(decodeURIComponent);
  const view = VIEWS[name] ? name : 'learn';
  const query = Object.fromEntries(new URLSearchParams(search));
  // Forget one-off instructions in the address, so a reload keeps your draft.
  if (search) history.replaceState(null, '', `#/${view}`);
  const main = document.getElementById('main');
  main.replaceChildren(VIEWS[view](query, () => show(false), ...args));
  const at = PARENT[view] ?? view;
  document.querySelector('.top nav').replaceChildren(...NAV.map(([id, text]) => el('a', { href: `#/${id}`, 'aria-current': id === at ? 'page' : null }, text)));
  document.title = `${main.querySelector('h1')?.textContent ?? 'Lab'} · AI Music Lab`;
  if (moved) { scrollTo(0, 0); main.focus({ preventScroll: true }); }
}

await Promise.all([load(), loadServices()]);
addEventListener('hashchange', () => show());
show(false);
if (!state.saved) notify('This browser is blocking storage, so your work will be lost when you close the page.', true);
