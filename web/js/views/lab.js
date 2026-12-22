import { el, field, busy, notify, player, choice, plural } from '../ui.js';
import { state, addTake, addBrief, updateTake, audioOf } from '../store.js';
import { KINDS, kindById } from '../../content/kinds.js';
import { SCORES, FAULTS, LEVELS, PASS } from '../../content/path.js';
import { allEngines, engineById, generate, price, money, newSeed, services } from '../engines.js';
import { coachPanel, planView } from '../coachView.js';
import { coachPrompt } from '../coach.js';
import { briefResult, changedParts, takeScore } from '../progress.js';

const DRAFT = 'music-lab-draft';
const readDraft = () => { try { return JSON.parse(sessionStorage.getItem(DRAFT)) ?? {}; } catch { return {}; } };

export function lab(query) {
  const d = { kind: 'sfx', prompt: '', lyrics: '', negative: '', engine: 'practice', seconds: null, lock: false, seed: newSeed(), briefId: null, parentId: null, editOf: null, change: '', loop: false, influence: 0.3, ...readDraft() };
  if (query.kind && query.kind !== d.kind) Object.assign(d, { kind: kindById(query.kind).id, prompt: '', lyrics: '', seconds: null, briefId: null, parentId: null, editOf: null, change: '' });
  if (query.from) {
    const t = state.takes.find((x) => x.id === query.from);
    if (t) Object.assign(d, { kind: t.kind, prompt: t.editOf ? '' : t.prompt, lyrics: t.lyrics ?? '', negative: t.negative ?? '', engine: t.engine === 'import' ? 'practice' : t.engine, seconds: t.seconds, briefId: t.briefId ?? null, parentId: t.id, seed: t.seed ?? newSeed(), lock: t.seed != null, change: '', editOf: null });
  }
  if (d.briefId && !state.briefs.some((b) => b.id === d.briefId)) d.briefId = null;
  if (d.parentId && !state.takes.some((t) => t.id === d.parentId)) { d.parentId = null; d.editOf = null; }
  const save = () => { try { sessionStorage.setItem(DRAFT, JSON.stringify(d)); } catch { /* private window */ } };
  save();

  const root = el('div', { class: 'lab' });
  const result = el('section', { class: 'result', 'aria-label': 'Latest take' });
  const strip = el('section', { class: 'strip' });

  const build = () => {
    const kind = kindById(d.kind);
    const brief = state.briefs.find((b) => b.id === d.briefId);
    const parent = state.takes.find((t) => t.id === d.parentId);
    const fits = allEngines().filter((e) => e.kinds.includes(kind.id));
    if (!fits.some((e) => e.id === d.engine && e.connected)) d.engine = 'practice';
    if (engineById(d.engine).options.includes('edit') === false) d.editOf = null;
    const engine = engineById(d.engine);
    d.seconds ??= brief?.seconds ?? kind.seconds.start;

    const prompt = el('textarea', { class: 'prompt', rows: 5, value: d.prompt, 'aria-label': d.editOf ? 'What to change' : 'Prompt', placeholder: d.editOf ? 'Replace the drums in the second chorus with brushed snare. Keep the vocals and melody the same.' : `Try: ${kind.example}`, spellcheck: true, oninput: () => { d.prompt = prompt.value; save(); } });
    const lyrics = kind.lyrics && !d.editOf ? el('textarea', { rows: 9, value: d.lyrics, placeholder: '[Verse]\nMorning rain on the station wall\nI wait for you, I wait for all\n\n[Chorus]\nStay with me, stay tonight\nHold on to the morning light', oninput: () => { d.lyrics = lyrics.value; save(); } }) : null;
    const diff = el('p', { class: 'diff', hidden: true });
    const coach = coachPanel({
      kind: () => kind, prompt, lyrics, onchange: (r) => {
        diff.hidden = !parent || d.editOf || parent.editOf || !parent.prompt;
        if (diff.hidden) return;
        const changed = changedParts(coachPrompt(kind, parent.prompt, parent.lyrics), r);
        diff.className = `diff${changed.length > 1 ? ' many' : ''}`;
        diff.textContent = !changed.length ? 'Same prompt parts as the last take.' : changed.length === 1 ? `One change since the last take: ${changed[0]}.` : `${changed.length} changes since the last take (${changed.join(', ')}). Change one at a time to learn what each does.`;
      },
    });
    coach.hidden = Boolean(d.editOf);
    coach.update();

    const cost = el('span', { class: 'cost' });
    const showCost = () => { const p = price(engine, d.seconds); cost.textContent = engine.id === 'practice' ? 'Free' : `About ${money(p)} from your ${engine.providerName} account`; };
    const [lo, hi] = [Math.max(engine.seconds[0], engine.id === 'practice' ? kind.seconds.min : 0.5), engine.id === 'practice' ? kind.seconds.max : Math.min(engine.seconds[1], ['sfx', 'ambience'].includes(kind.id) ? 30 : 240)];
    d.seconds = Math.min(hi, Math.max(lo, d.seconds));
    const secs = el('output', {}, `${d.seconds} s`);
    const length = el('input', { type: 'range', min: lo, max: hi, step: hi <= 30 && kind.id === 'sfx' ? 0.5 : 1, disabled: lo === hi, oninput: () => { d.seconds = +length.value; secs.textContent = `${d.seconds} s`; showCost(); save(); } });
    length.value = d.seconds;
    showCost();

    const make = el('button', {
      type: 'button', class: 'button main make', onclick: busy(async () => {
        const text = d.prompt.trim();
        if (!text) { prompt.focus(); throw new Error('Write a prompt first.'); }
        if (!d.lock) d.seed = newSeed();
        const usesSeed = engine.options.includes('seed');
        const input = { kind: kind.id, prompt: text, lyrics: kind.lyrics ? d.lyrics : '', negative: engine.options.includes('negative') ? d.negative.trim() : '', seconds: d.seconds, seed: usesSeed ? d.seed : null, loop: engine.options.includes('loop') && d.loop, influence: engine.options.includes('influence') ? d.influence : null, editOf: d.editOf };
        const made = await generate(engine, input);
        const take = await addTake({
          ...input, briefId: d.briefId, parentId: d.parentId, change: d.change.trim(),
          engine: engine.id, engineName: engine.name, service: engine.providerName, cost: made.cost, licence: made.licence, seed: made.seed ?? input.seed, ref: made.ref,
          account: engine.provider ? state.plans[engine.provider] ?? 'not set' : null, plan: made.plan, looped: made.loop, promptScore: d.editOf ? null : coach.report.score, scores: {}, kept: false, fault: '',
        }, made.blob);
        d.parentId = take.id; d.change = ''; d.editOf = null;
        if (input.editOf) d.prompt = '';
        save();
        build();
        showTake(take, made.blob, true);
      }, 'Making it…'),
    }, d.editOf ? 'Make the edit' : 'Make a take');

    const engines = el('select', { onchange: (e) => { d.engine = e.target.value; save(); build(); } }, fits.map((e) => el('option', { value: e.id, disabled: !e.connected, selected: e.id === d.engine }, e.id === 'practice' ? 'Practice engine (free, not AI)' : `${e.name}, ${e.providerName}${e.connected ? '' : ' (not connected)'}`)));
    const seedBox = el('input', { type: 'checkbox', checked: d.lock, onchange: () => { d.lock = seedBox.checked; save(); } });

    root.replaceChildren(
      el('div', { class: 'kinds', role: 'group', 'aria-label': 'Kind of audio' }, KINDS.map((k) => el('button', { type: 'button', 'aria-pressed': String(k.id === kind.id), onclick: () => { if (k.id === d.kind) return; Object.assign(d, { kind: k.id, prompt: '', lyrics: '', negative: '', seconds: null, briefId: null, parentId: null, editOf: null, change: '' }); save(); result.replaceChildren(); build(); } }, k.name))),
      el('div', { class: 'bench' },
        el('section', { class: 'write', 'aria-label': 'Write' },
          briefBox(kind, brief),
          el('div', { class: 'prompt-head' }, el('h2', {}, d.editOf ? 'What should change?' : 'Prompt'), !d.editOf && el('span', { class: 'hint' }, kind.formula)),
          prompt,
          d.editOf && el('p', { class: 'hint' }, 'Say what to change, where, and what must stay. ', el('button', { type: 'button', class: 'link', onclick: () => { d.editOf = null; d.prompt = parent?.prompt ?? ''; save(); build(); } }, 'Write a new prompt instead')),
          diff,
          lyrics && field('Lyrics', lyrics, 'Put [Verse] and [Chorus] on their own lines. Any language works.'),
          engine.options.includes('negative') && field('Leave out', el('input', { type: 'text', value: d.negative, placeholder: 'vocals, distortion', oninput: (e) => { d.negative = e.target.value; save(); } }), 'Sounds you do not want. Skip the word “no”.'),
          coach),
        el('section', { class: 'run', 'aria-label': 'Make and listen' },
          el('div', { class: 'console' },
            field('Engine', engines, engine.tip),
            !services.list.some((s) => s.connected) && el('p', { class: 'hint' }, el('a', { href: '#/tools' }, 'Connect an AI tool'), ' to hear real results.'),
            el('label', { class: 'field' }, el('span', { class: 'label' }, 'Length ', secs), length),
            engine.options.includes('loop') && el('label', { class: 'check' }, el('input', { type: 'checkbox', checked: d.loop, onchange: (e) => { d.loop = e.target.checked; save(); } }), el('span', {}, 'Loop, with no audible join')),
            engine.options.includes('influence') && field('Follow the prompt', choice('Follow the prompt', [[0.1, 'Loosely'], [0.3, 'Normal'], [0.8, 'Closely']], d.influence, (v) => { d.influence = v; save(); })),
            engine.options.includes('seed') && el('label', { class: 'check' }, seedBox, el('span', {}, 'Hold the random part still ', el('span', { class: 'hint' }, 'so only your prompt change makes a difference'))),
            parent && el('p', { class: 'hint' }, 'Building on your last take. ', el('button', { type: 'button', class: 'link', onclick: () => { d.parentId = null; d.editOf = null; d.change = ''; save(); build(); } }, 'Start fresh')),
            make, cost),
          result)));
    showStrip(kind);
    // On a phone the chosen kind may sit outside the visible row of tabs.
    const tab = root.querySelector('.kinds [aria-pressed=true]');
    requestAnimationFrame(() => { tab.parentNode.scrollLeft = tab.offsetLeft - tab.parentNode.offsetLeft - 40; });
  };

  const briefBox = (kind, brief) => {
    const level = LEVELS.find((l) => l.kind === kind.id && l.briefs.length);
    const mine = state.briefs.filter((b) => b.kind === kind.id);
    const unused = (level?.briefs ?? []).filter((b) => !mine.some((m) => m.source === b.id));
    const start = async (b) => { const row = await addBrief(b); Object.assign(d, { briefId: row.id, parentId: null, editOf: null, seconds: b.seconds ?? kind.seconds.start }); save(); build(); };
    const pickBrief = el('select', {
      'aria-label': 'Brief', onchange: (e) => {
        const v = e.target.value;
        if (v === 'new') { form.hidden = false; form.querySelector('input').focus(); return; }
        const given = unused.find((b) => b.id === v);
        if (given) { start({ kind: kind.id, title: given.title, use: given.use, wrong: given.wrong, seconds: given.seconds, source: given.id }).catch((err) => notify(err.message, true)); return; }
        Object.assign(d, { briefId: v || null, parentId: null, editOf: null });
        save(); build();
      },
    },
    el('option', { value: '' }, 'No brief, just playing'),
    mine.length ? el('optgroup', { label: 'Your briefs' }, mine.map((b) => { const r = briefResult(b, state.takes); return el('option', { value: b.id, selected: b.id === d.briefId }, `${b.title}${r.passed ? ' (passed)' : ''}`); })) : null,
    unused.length ? el('optgroup', { label: `Level ${level.n} briefs` }, unused.map((b) => el('option', { value: b.id }, b.title))) : null,
    el('option', { value: 'new' }, 'Write your own brief…'));
    const form = el('form', {
      class: 'new-brief', hidden: true, onsubmit: (e) => {
        e.preventDefault();
        const f = new FormData(form);
        start({ kind: kind.id, title: f.get('title').trim(), use: f.get('use').trim(), wrong: f.get('wrong').trim() }).catch((err) => notify(err.message, true));
      },
    },
    field('Name', el('input', { name: 'title', required: true, maxLength: 80 })),
    field('Where will it be used?', el('input', { name: 'use', maxLength: 160 })),
    field('What would make it wrong?', el('input', { name: 'wrong', maxLength: 160 })),
    el('button', { class: 'button' }, 'Save brief'));
    const r = brief && briefResult(brief, state.takes);
    return el('div', { class: 'brief-box' }, field('Brief', pickBrief), form,
      brief && el('div', { class: 'brief' }, brief.use && el('p', {}, el('b', {}, 'For: '), brief.use), brief.wrong && el('p', {}, el('b', {}, 'Wrong if: '), brief.wrong),
        el('p', { class: 'hint' }, r.passed ? `Passed in ${plural(r.inTakes, 'take')}.` : r.tries >= PASS.takes ? `${r.tries} AI takes made. The first ${PASS.takes} did not reach ${PASS.score} out of 5, so try a new brief when you are ready.` : `Pass: an AI take scoring ${PASS.score} out of 5 within ${PASS.takes} takes. ${r.tries} used.`)));
  };

  const showTake = (take, blob, play) => {
    const p = player(blob ?? (() => audioOf(take.id)), { loop: take.looped, tall: true, label: 'this take' });
    result.replaceChildren(p, planView(take.plan), rate(take, () => {
      result.querySelector('.after')?.replaceWith(after(take));
      showStrip(kindById(d.kind));
    }), after(take));
    p.prepare().then(() => play && p.play()).catch((e) => notify(e.message, true));
  };

  const after = (take) => {
    const box = el('div', { class: 'after' });
    if (takeScore(take) == null) return box;
    const fault = el('input', { type: 'text', value: take.fault, placeholder: 'drums too busy', list: 'faults', onchange: () => updateTake(take.id, { fault: fault.value.trim() }).catch((e) => notify(e.message, true)) });
    const change = el('input', { type: 'text', value: d.change, placeholder: 'name softer percussion', oninput: () => { d.change = change.value; save(); } });
    const engine = engineById(take.engine);
    box.append(el('h3', {}, 'Improve it'), el('datalist', { id: 'faults' }, FAULTS[take.kind].map((f) => el('option', { value: f }))),
      field('Biggest fault', fault), field('The one thing you will change', change),
      el('div', { class: 'row' },
        el('button', { type: 'button', class: 'button', onclick: () => { root.querySelector('textarea.prompt').focus(); root.querySelector('.write').scrollIntoView({ behavior: 'smooth' }); } }, 'Edit the prompt'),
        engine.options.includes('edit') && take.ref && el('button', { type: 'button', class: 'button', onclick: () => { Object.assign(d, { editOf: take.ref, parentId: take.id, engine: take.engine, prompt: '' }); save(); build(); } }, 'Change one part of this take'),
        take.parentId && state.takes.some((t) => t.id === take.parentId) && el('a', { class: 'button', href: `#/compare/${take.parentId}/${take.id}` }, 'Blind test against the last take')));
    return box;
  };

  const showStrip = (kind) => {
    const takes = state.takes.filter((t) => (d.briefId ? t.briefId === d.briefId : t.kind === kind.id && !t.briefId)).sort((a, b) => b.at - a.at).slice(0, 8);
    strip.replaceChildren(...(takes.length ? [el('h2', {}, d.briefId ? 'Takes for this brief' : 'Recent takes'), el('ul', {}, takes.map((t) => el('li', {}, el('button', { type: 'button', onclick: () => { d.parentId = t.id; save(); showTake(t, null, true); result.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } },
      el('b', {}, takeScore(t)?.toFixed(1) ?? 'Not scored'), el('span', {}, t.prompt), el('span', { class: 'hint' }, t.engineName)))))] : []));
  };

  build();
  const last = state.takes.find((t) => t.id === d.parentId);
  if (last) showTake(last);
  return el('div', { class: 'page wide' }, el('h1', { class: 'sr' }, 'Lab'), root, strip);
}

export function rate(take, onfull) {
  const total = el('span', { class: 'total' });
  const show = () => { const s = takeScore(take); total.textContent = s == null ? '' : `${s.toFixed(1)} out of 5`; };
  const keep = el('button', {
    type: 'button', class: 'button keep', 'aria-pressed': String(take.kept), onclick: busy(async () => {
      await updateTake(take.id, { kept: !take.kept });
      keep.setAttribute('aria-pressed', String(take.kept));
      keep.textContent = take.kept ? 'Kept' : 'Keep this take';
    }),
  }, take.kept ? 'Kept' : 'Keep this take');
  show();
  return el('div', { class: 'rate' }, el('div', { class: 'coach-head' }, el('h3', {}, 'Score it'), total),
    SCORES.map((s) => el('div', { class: 'score' }, el('div', {}, el('b', {}, s.name), el('span', { class: 'hint' }, s.ask)), choice(`${s.name}, 1 to 5`, [1, 2, 3, 4, 5].map((n) => [n, String(n)]), take.scores[s.id], async (n) => {
      try { await updateTake(take.id, { scores: { ...take.scores, [s.id]: n } }); show(); if (takeScore(take) != null) onfull?.(); } catch (e) { notify(e.message, true); }
    }))), keep);
}
