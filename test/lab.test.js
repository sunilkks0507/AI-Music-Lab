import test from 'node:test';
import assert from 'node:assert/strict';
import { KINDS, kindById } from '../web/content/kinds.js';
import { LESSONS, LEVELS, FAULTS, levelOfLesson } from '../web/content/path.js';
import { coachPrompt, coachLyrics, countSyllables, addPhrase } from '../web/js/coach.js';
import { render } from '../web/js/engine/practice.js';
import { SR, toWav, rng, pluck } from '../web/js/engine/dsp.js';
import { briefResult, levelProgress, measures, nextStep, changedParts } from '../web/js/progress.js';

const LYRICS = '[Verse]\nMorning rain on the station wall\nI wait for you, I wait for all\n[Chorus]\nStay with me, stay tonight\nHold on to the morning light';

test('content: weights add up, examples score full marks, starters score low', () => {
  for (const k of KINDS) {
    assert.equal(k.parts.reduce((s, p) => s + p.weight, 0), 100, k.id);
    assert.equal(coachPrompt(k, k.example, LYRICS).score, 100, k.id);
    assert.ok(coachPrompt(k, k.starter).score <= 30, k.id);
    assert.ok(FAULTS[k.id].length);
  }
});

test('content: every suggested phrase is one the coach recognises', () => {
  for (const k of KINDS) for (const p of k.parts) for (const chip of p.chips) {
    assert.ok(coachPrompt(k, chip).parts.find((x) => x.id === p.id).found.length, `${k.id}/${p.id}: ${chip}`);
  }
});

test('content: every lesson belongs to a level, and its starter does not already pass', () => {
  for (const l of LESSONS) {
    assert.ok(levelOfLesson(l.id), l.id);
    assert.ok(coachPrompt(kindById(l.kind), l.task.starter, l.task.lyricsStarter).score < l.task.pass, l.id);
  }
  assert.equal(LEVELS.flatMap((l) => l.lessons).length, LESSONS.length);
});

test('coach: flags vague words, clashes and artist names', () => {
  const ids = (p) => coachPrompt(kindById('bgm'), p).warnings.map((w) => w.id);
  assert.deepEqual(ids('nice calm aggressive piano'), ['vague', 'clash']);
  assert.deepEqual(ids('calm intro, then intense piano'), []);
  assert.deepEqual(ids('sounds like Someone Famous'), ['artist']);
});

test('coach: longer terms win over the words inside them', () => {
  const p = coachPrompt(kindById('bgm'), 'soft electric piano').parts.find((x) => x.id === 'instruments');
  assert.deepEqual(p.found.map((f) => f.text), ['electric piano']);
  assert.equal(p.state, 'partial');
});

test('coach: reads lyrics', () => {
  assert.equal(coachLyrics(LYRICS).score, 1);
  assert.equal(coachLyrics('').score, 0);
  assert.equal(countSyllables('Morning rain on the station wall'), 8);
  assert.ok(countSyllables('सुबह की बारिश') >= 4);
  assert.equal(addPhrase('Rain, ', 'soft wind'), 'Rain, soft wind');
});

test('practice engine: every kind makes clean, audible stereo of the right length', () => {
  for (const k of KINDS) for (const prompt of [k.starter, k.example, '']) for (const seed of [1, 2]) {
    const { mix, loop } = render({ kind: k.id, prompt, lyrics: LYRICS, seconds: 6, seed });
    let peak = 0, dc = 0;
    for (const v of mix.left) { assert.ok(Number.isFinite(v)); peak = Math.max(peak, Math.abs(v)); dc += v; }
    for (const v of mix.right) peak = Math.max(peak, Math.abs(v));
    assert.ok(peak > 0.5 && peak <= 0.9, `${k.id} peak ${peak}`);
    assert.ok(Math.abs(dc / mix.left.length) < 0.02, `${k.id} offset`);
    if (!loop) assert.equal(mix.left.length, 6 * SR);
  }
});

test('practice engine: same seed repeats, and a full prompt leaves nothing to guess', () => {
  const make = (seed) => render({ kind: 'instrument', prompt: kindById('instrument').example, seconds: 3, seed });
  assert.deepEqual(make(5).mix.left, make(5).mix.left);
  for (const k of KINDS) assert.deepEqual(render({ kind: k.id, prompt: k.example, lyrics: LYRICS, seconds: 4, seed: 3 }).plan.guessed.filter((g) => g.part !== 'key'), [], k.id);
});

test('practice engine: obeys tempo, key and “no”', () => {
  const p = (prompt, kind = 'music') => render({ kind, prompt, seconds: 4, seed: 9 }).plan;
  assert.equal(p('rock, 137 BPM').facts.bpm, 137);
  assert.equal(p('piano in F sharp minor').facts.key, 'F sharp minor');
  assert.ok(p('rock').guessed.some((g) => g.part === 'vocals'));
  assert.ok(!p('rock, no vocals').guessed.some((g) => g.part === 'vocals'));
  assert.ok(!p('rain, no thunder', 'ambience').facts.layers.includes('rolls of thunder'));
});

test('practice engine: plucked strings are in tune', () => {
  const s = pluck(1, 220, rng(3), { bright: 0.5, sustain: 0.997 }).subarray(SR * 0.3, SR * 0.6);
  let best = 0, at = 0;
  for (let lag = 150; lag < 260; lag++) { let c = 0; for (let i = 0; i + lag < s.length; i++) c += s[i] * s[i + lag]; if (c > best) { best = c; at = lag; } }
  assert.ok(Math.abs(SR / at - 220) < 3, `${SR / at} Hz`);
});

test('practice engine: loops join without a click', () => {
  const { mix, loop } = render({ kind: 'bgm', prompt: kindById('bgm').example, seconds: 8, seed: 4 });
  assert.ok(loop);
  const jump = Math.abs(mix.left[0] - mix.left.at(-1));
  assert.ok(jump < 0.15, `jump ${jump}`);
  assert.equal(new DataView(toWav(mix)).getUint32(40, true), mix.left.length * 4);
});

const full = (n) => ({ match: n, quality: n, clean: n, fit: n });
const blank = () => ({ takes: [], briefs: [], duels: [], lessons: {}, ear: { clips: 0, right: 0, asked: 0 }, pieces: {} });

test('progress: a brief passes only on an AI take within five tries', () => {
  const brief = { id: 'b', kind: 'sfx' };
  const take = (at, n, engine = 'eleven-sfx-3') => ({ briefId: 'b', at, engine, scores: full(n) });
  assert.equal(briefResult(brief, [take(1, 5, 'practice')]).passed, false);
  assert.deepEqual(briefResult(brief, [take(2, 4), take(1, 3)]), { tries: 2, passed: true, inTakes: 2 });
  assert.equal(briefResult(brief, [1, 2, 3, 4, 5].map((i) => take(i, 3)).concat(take(6, 5))).passed, false);
});

test('progress: numbers and next step', () => {
  const s = blank();
  assert.equal(nextStep(s).lesson, 'words-you-can-hear');
  s.briefs = [{ id: 'b', kind: 'sfx' }];
  s.takes = [{ briefId: 'b', at: 1, engine: 'x', cost: 0.1, scores: { match: 2 } }, { briefId: 'b', at: 2, engine: 'x', cost: 0.3, kept: true, scores: full(5) }, { at: 3, engine: 'practice', kept: true, scores: full(5) }];
  s.duels = [{ at: 1, ai: true, winner: 'new', kind: 'song' }, { at: 2, ai: true, winner: 'old', kind: 'song' }];
  const m = measures(s);
  assert.equal(m.takesPerKeeper, 2);
  assert.equal(m.firstTryMatch, 2);
  assert.ok(Math.abs(m.costPerKeeper - 0.4) < 1e-9);
  assert.equal(m.blindWinRate, 0.5);
  assert.equal(levelProgress(LEVELS.at(-1), s).have, 1);
  s.ear = { clips: 10, right: 5, asked: 30 };
  assert.equal(levelProgress(LEVELS[0], s).have, 9);
});

test('progress: spots how many parts of a prompt changed', () => {
  const k = kindById('music');
  const of = (p) => coachPrompt(k, p);
  assert.deepEqual(changedParts(of('calm rock, piano, 90 BPM'), of('calm rock, violin, 90 BPM')), ['Instruments']);
  assert.deepEqual(changedParts(of('calm rock, piano, 90 BPM'), of('calm rock, piano, 96 BPM')), ['Tempo']);
  assert.deepEqual(changedParts(of('calm rock, piano, 90 BPM'), of('tense jazz, piano, 90 BPM')), ['Genre', 'Mood']);
});
