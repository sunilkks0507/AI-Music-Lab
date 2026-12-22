// Ear training: the practice engine makes a clip from known facts, so the lab
// can check what you hear against what was really asked for.
import { el, player, busy, notify, plural } from '../ui.js';
import { state, saveSetting } from '../store.js';
import { practise, newSeed } from '../engines.js';
import { PASS } from '../../content/path.js';

const pick = (list) => list[Math.floor(Math.random() * list.length)];
const some = (list, n, must) => { const rest = list.filter((x) => x !== must).sort(() => Math.random() - 0.5).slice(0, n - 1); return [must, ...rest].sort(() => Math.random() - 0.5); };

const PLAYERS = ['piano', 'sitar', 'flute', 'violin', 'marimba', 'organ', 'trumpet', 'electric guitar'];
const HOW = { 'short notes': 'staccato', 'long notes': 'sustained', 'broken chords': 'arpeggios', 'whole chords': 'chords' };
const LAYERS = { rain: 'rain', wind: 'wind', 'ocean waves': 'ocean waves', birds: 'birds', crickets: 'crickets', fire: 'fire', traffic: 'traffic', 'people talking': 'chatter' };

const CLIPS = [
  () => {
    const who = pick(PLAYERS), how = pick(Object.keys(HOW)), speed = pick(['slow', 'fast']), room = pick(['dry', 'large']);
    return {
      kind: 'instrument', seconds: 7,
      prompt: `Solo ${who}, ${HOW[how]}, ${speed === 'slow' ? 62 : 138} BPM, ${pick(['D', 'G', 'A', 'C'])} ${pick(['minor', 'major'])}, ${room === 'dry' ? 'dry, no reverb' : 'large hall reverb'}, no other instruments`,
      asks: [['Which instrument is it?', who, some(PLAYERS, 4, who)], ['How is it played?', how, Object.keys(HOW)], ['How fast is it?', speed, ['slow', 'fast']], ['What is the space?', room, ['dry', 'large']]],
    };
  },
  () => {
    const mat = pick(['wood', 'metal', 'glass', 'gravel']), room = pick(['no echo', 'long echo']), near = pick(['close', 'distant']);
    const steps = mat === 'gravel';
    return {
      kind: 'sfx', seconds: 4,
      prompt: `${steps ? 'Footsteps on gravel' : `Single ${mat === 'wood' ? 'wooden' : mat} impact`}, ${near === 'close' ? 'close up' : 'distant'}, ${room === 'no echo' ? 'dry, no reverb' : 'in a cave, long echo'}`,
      asks: [['What is it made of?', mat, ['wood', 'metal', 'glass', 'gravel']], ['How much echo?', room, ['no echo', 'long echo']], ['How near is it?', near, ['close', 'distant']]],
    };
  },
  () => {
    const [one, two] = Object.keys(LAYERS).sort(() => Math.random() - 0.5);
    const names = Object.keys(LAYERS);
    return {
      kind: 'ambience', seconds: 8,
      prompt: `${LAYERS[one]} and ${LAYERS[two]}, seamless loop, no music`,
      asks: [['Name one layer you hear.', [one, two], some(names.filter((x) => x !== two), 4, one)], ['Name the other layer.', [one, two], some(names.filter((x) => x !== one), 4, two)]],
    };
  },
];

export function ear() {
  const tally = el('p', { class: 'hint' });
  const stage = el('div', { class: 'stage' });
  const showTally = () => {
    const { clips, right, asked } = state.ear;
    tally.textContent = clips ? `${plural(clips, 'clip')} so far, ${Math.round((right / asked) * 100)}% of answers right. Level 1 needs ${PASS.earClips} clips at ${PASS.earAccuracy * 100}% or better.` : `Level 1 needs ${PASS.earClips} clips with ${PASS.earAccuracy * 100}% of answers right.`;
  };

  const next = async () => {
    const clip = pick(CLIPS)();
    const { blob, loop } = await practise({ kind: clip.kind, prompt: clip.prompt, seconds: clip.seconds, seed: newSeed() });
    const p = player(blob, { loop, tall: true, label: 'the clip' });
    const answers = new Map();
    const done = el('div', { role: 'status' });
    const finishClip = async () => {
      const words = [...answers].filter(([, a]) => a.right).map(([, a]) => a.word);
      const e = state.ear;
      await saveSetting('ear', { clips: e.clips + 1, right: e.right + words.length, asked: e.asked + clip.asks.length, words: [...new Set([...e.words, ...words])] });
      showTally();
      done.replaceChildren(el('p', {}, `${words.length} of ${clip.asks.length} right. The clip was made from this prompt:`), el('blockquote', {}, clip.prompt), el('button', { type: 'button', class: 'button main', onclick: busy(next, 'Making a clip…') }, 'Next clip'));
      renderWords();
    };
    stage.replaceChildren(p, ...clip.asks.map(([q, right, options], i) => el('fieldset', { class: 'ask' }, el('legend', {}, q), el('div', { class: 'chips' }, options.map((o) => el('button', {
      type: 'button', class: 'chip big', onclick: (e) => {
        if (answers.has(i)) return;
        const ok = [].concat(right).includes(o) && ![...answers.values()].some((a) => a.word === o);
        answers.set(i, { right: ok, word: o });
        e.currentTarget.classList.add(ok ? 'right' : 'wrong');
        for (const b of e.currentTarget.parentNode.children) { b.disabled = true; if ([].concat(right).includes(b.textContent)) b.classList.add('right'); }
        if (answers.size === clip.asks.length) finishClip().catch((err) => notify(err.message, true));
      },
    }, o))))), done);
    await p.prepare();
    p.play();
  };

  const words = el('section', {});
  const renderWords = () => words.replaceChildren(...(state.ear.words.length ? [el('h2', {}, 'Your word list'), el('p', { class: 'hint' }, 'Words you have matched to a sound. Use them in prompts.'), el('div', { class: 'chips' }, state.ear.words.map((w) => el('span', { class: 'chip flat' }, w)))] : []));
  showTally();
  renderWords();
  stage.append(el('button', { type: 'button', class: 'button main', onclick: busy(next, 'Making a clip…') }, 'Play the first clip'));
  return el('div', { class: 'page narrow' }, el('p', { class: 'where' }, el('a', { href: '#/learn' }, 'Level 1, Listening')), el('h1', {}, 'Name what you hear'), el('p', { class: 'lead' }, 'Listen, answer, then see the prompt behind the clip. Headphones help.'), tally, stage, words);
}
