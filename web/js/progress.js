// Turns saved takes, briefs and lessons into progress. Pure functions only.
import { LEVELS, PASS, SCORES } from '../content/path.js';

const DAY = 86_400_000;
export const average = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : null);

export function takeScore(take) {
  const s = SCORES.map((x) => take.scores?.[x.id]).filter(Boolean);
  return s.length === SCORES.length ? average(s) : null;
}

// Practice takes teach prompting, but only real AI takes count as results.
export const isAi = (take) => take.engine !== 'practice';

export function briefResult(brief, takes) {
  const mine = takes.filter((t) => t.briefId === brief.id && isAi(t)).sort((a, b) => a.at - b.at);
  const index = mine.slice(0, PASS.takes).findIndex((t) => (takeScore(t) ?? 0) >= PASS.score);
  return { tries: mine.length, passed: index >= 0, inTakes: index + 1 };
}

export function levelProgress(level, state) {
  const lessons = level.lessons.filter((id) => state.lessons[id]?.done).length;
  let have, need, unit;
  if (level.id === 'listening') {
    const { clips = 0, right = 0, asked = 0 } = state.ear;
    have = Math.min(clips, PASS.earClips);
    need = PASS.earClips;
    unit = 'clips named';
    if (have === need && right / asked < PASS.earAccuracy) have = need - 1;
  } else if (level.needsDuel) {
    have = Math.min(1, state.duels.filter((d) => d.winner === 'new' && ['song', 'music'].includes(d.kind) && d.ai).length);
    need = 1;
    unit = 'blind wins';
  } else {
    have = Math.min(PASS.briefs, state.briefs.filter((b) => b.kind === level.kind && briefResult(b, state.takes).passed).length);
    need = PASS.briefs;
    unit = 'briefs passed';
  }
  const share = (lessons + have) / (level.lessons.length + need);
  return { lessons, lessonsTotal: level.lessons.length, have, need, unit, share, passed: share >= 1 };
}

export function nextStep(state) {
  for (const level of LEVELS) {
    const p = levelProgress(level, state);
    if (p.passed) continue;
    const lesson = level.lessons.find((id) => !state.lessons[id]?.done);
    if (lesson) return { type: 'lesson', level, lesson };
    // Without a connected tool, briefs can't be passed yet, so keep the lessons moving.
    if (level.id !== 'listening' && !state.takes.some(isAi)) {
      const later = LEVELS.find((l) => l.n > level.n && l.lessons.some((id) => !state.lessons[id]?.done));
      if (later) return { type: 'lesson', level: later, lesson: later.lessons.find((id) => !state.lessons[id]?.done) };
    }
    return { type: level.id === 'listening' ? 'ear' : level.needsDuel ? 'duel' : 'brief', level };
  }
  return { type: 'done' };
}

export function measures(state, from = 0, to = Infinity) {
  const takes = state.takes.filter((t) => isAi(t) && t.at >= from && t.at < to);
  const kept = takes.filter((t) => t.kept);
  const spent = takes.reduce((sum, t) => sum + (t.cost ?? 0), 0);
  const first = [];
  for (const brief of state.briefs) {
    const t = state.takes.filter((x) => x.briefId === brief.id && isAi(x)).sort((a, b) => a.at - b.at)[0];
    if (t && t.at >= from && t.at < to && t.scores?.match) first.push(t.scores.match);
  }
  const duels = state.duels.filter((d) => d.ai && d.at >= from && d.at < to && d.winner !== 'tie');
  return {
    takes: takes.length,
    kept: kept.length,
    spent,
    takesPerKeeper: kept.length ? takes.length / kept.length : null,
    firstTryMatch: average(first),
    costPerKeeper: kept.length ? spent / kept.length : null,
    blindWinRate: duels.length ? duels.filter((d) => d.winner === 'new').length / duels.length : null,
  };
}

export function lastTwoPeriods(state, days = 7, now = Date.now()) {
  return { now: measures(state, now - days * DAY), before: measures(state, now - 2 * days * DAY, now - days * DAY) };
}

// Which prompt parts you leave out most, over recent prompts of one kind.
export function habits(state, coach, kinds, limit = 12) {
  const missed = new Map();
  const recent = [...state.takes].filter((t) => t.prompt && !t.editOf).sort((a, b) => b.at - a.at).slice(0, limit);
  for (const t of recent) {
    const kind = kinds.find((k) => k.id === t.kind);
    for (const p of coach(kind, t.prompt, t.lyrics).parts) {
      if (p.state === 'found') continue;
      const m = missed.get(p.name) ?? { name: p.name, ask: p.ask, count: 0 };
      m.count++;
      missed.set(p.name, m);
    }
  }
  return { prompts: recent.length, missed: [...missed.values()].sort((a, b) => b.count - a.count).slice(0, 3) };
}

// Which parts of a prompt differ between two versions.
export function changedParts(before, after) {
  const words = (p) => p.found.map((f) => f.text.toLowerCase()).sort().join('|');
  return after.parts.filter((p) => {
    const old = before.parts.find((b) => b.id === p.id);
    return p.id === 'lyrics' ? old?.share !== p.share : !old || words(old) !== words(p);
  }).map((p) => p.name);
}
