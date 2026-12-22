// The prompt coach: reads a prompt and says what it pins down, what is missing,
// and what works against it. It is a set of plain rules, so it runs offline and
// gives the same answer every time. It judges the wording, never the audio.

const VAGUE = ['nice', 'good', 'cool', 'great', 'awesome', 'amazing', 'beautiful', 'epic', 'interesting', 'best', 'perfect', 'professional', 'high quality', 'high-quality', 'catchy', 'unique'];

const CLASHES = [
  [['calm', 'peaceful', 'relaxing', 'gentle', 'serene'], ['aggressive', 'angry', 'intense', 'chaotic']],
  [['sparse', 'minimal'], ['dense', 'lush', 'layered', 'wall of sound']],
  [['dry', 'no reverb'], ['echo', 'echoing', 'cathedral', 'long reverb', 'cave']],
  [['slow'], ['fast', 'uptempo']],
  [['instrumental', 'no vocals', 'no singing'], ['female voice', 'male voice', 'singer', 'breathy', 'belted', 'choir']],
  [['no drums'], ['punchy drums', 'big drums', '808', 'breakbeat']],
];
const CONTRAST = /\b(then|to|into|before|after|until|verse|chorus|intro|drop|build\w*)\b/;

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function findWord(text, word) {
  const re = word instanceof RegExp
    ? new RegExp(word.source, 'i')
    : new RegExp(`(?<![\\p{L}\\p{N}])${escape(word)}(?:s)?(?![\\p{L}\\p{N}])`, 'iu');
  const m = re.exec(text);
  return m && { text: m[0], start: m.index, end: m.index + m[0].length };
}

// Finds every listed word, dropping any match that sits inside a longer one
// ("piano" inside "electric piano").
export function findAll(text, words) {
  const hits = words.map((w) => findWord(text, w)).filter(Boolean);
  return hits
    .filter((a) => !hits.some((b) => b !== a && b.start <= a.start && b.end >= a.end && b.end - b.start > a.end - a.start))
    .filter((a, i, all) => all.findIndex((b) => b.start === a.start && b.end === a.end) === i)
    .sort((a, b) => a.start - b.start);
}

export function countSyllables(line) {
  let total = 0;
  for (const raw of line.toLowerCase().match(/[\p{L}\p{M}']+/gu) ?? []) {
    const word = raw.replace(/'/g, '');
    if (!/^[a-z]+$/.test(word)) {
      // Indic and other scripts: count letters that start a syllable, roughly.
      total += Math.max(1, (word.match(/\p{L}(?!\u094d)/gu) ?? []).length);
      continue;
    }
    const groups = word.replace(/(?:[^laeiouy]es|[^aeioudt]ed|[^laeiouy]e)$/, (m) => m[0]).match(/[aeiouy]+/g);
    total += Math.max(1, groups?.length ?? 0);
  }
  return total;
}

const rhymeEnd = (line) => {
  const words = line.toLowerCase().match(/\p{L}[\p{L}\p{M}']*/gu);
  if (!words) return '';
  const last = words.at(-1).replace(/'/g, '');
  const m = /[aeiouy]+[^aeiouy]*e?$/.exec(last);
  return m ? m[0].replace(/e$/, '').replace(/ght/, 't').replace(/^(ay|ey|ai)/, 'a').replace(/^(ie|y|igh)/, 'i') : last.slice(-2);
};

export function readLyrics(lyrics = '') {
  const sections = [];
  for (const raw of lyrics.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    const tag = /^\[(.+)\]$/.exec(line);
    if (tag) sections.push({ tag: tag[1], lines: [] });
    else {
      if (!sections.length) sections.push({ tag: null, lines: [] });
      sections.at(-1).lines.push({ text: line, syllables: countSyllables(line), rhyme: rhymeEnd(line) });
    }
  }
  return sections;
}

export function coachLyrics(lyrics = '') {
  const sections = readLyrics(lyrics);
  const lines = sections.flatMap((s) => s.lines);
  const has = (name) => sections.some((s) => s.tag && s.tag.toLowerCase().includes(name) && s.lines.length);
  const uneven = sections.filter((s) => {
    const n = s.lines.map((l) => l.syllables);
    return n.length > 1 && Math.max(...n) - Math.min(...n) > 4;
  });
  const rhymes = sections.some((s) => s.lines.some((l, i) => s.lines.slice(i + 1, i + 3).some((m) => m.rhyme && m.rhyme === l.rhyme)));
  const checks = [
    { ok: lines.length >= 4, text: 'At least four lines to sing' },
    { ok: has('verse'), text: 'A [Verse] tag' },
    { ok: has('chorus') || has('hook'), text: 'A [Chorus] tag' },
    { ok: lines.length > 1 && !uneven.length, text: uneven.length ? `Even line lengths (check ${uneven.map((s) => `[${s.tag ?? 'untagged'}]`).join(', ')})` : 'Even line lengths' },
    { ok: rhymes, text: 'A rhyme the ear can hold on to' },
  ];
  return { sections, checks, score: checks.filter((c) => c.ok).length / checks.length };
}

export function coachPrompt(kind, prompt, lyrics = '') {
  const text = prompt.trim();
  const lyricReport = kind.lyrics ? coachLyrics(lyrics) : null;

  const parts = kind.parts.map((part) => {
    if (part.id === 'lyrics') {
      return { ...part, found: [], share: lyricReport.score, state: stateOf(lyricReport.score) };
    }
    const found = findAll(text, part.words);
    const share = Math.min(1, found.length / (part.min ?? 1));
    return { ...part, found, share, state: stateOf(share) };
  });

  const warnings = [];
  const vague = findAll(text, VAGUE);
  if (vague.length) {
    warnings.push({ id: 'vague', cost: Math.min(12, vague.length * 4), text: `${list(vague.map((v) => `“${v.text}”`))} can mean anything. Swap for something you could hear, such as an instrument, a tempo or a room.` });
  }
  const lower = text.toLowerCase();
  for (const [a, b] of CLASHES) {
    const one = findAll(lower, a)[0];
    const two = findAll(lower, b)[0];
    if (one && two && !CONTRAST.test(lower)) {
      warnings.push({ id: 'clash', cost: 8, text: `“${one.text}” and “${two.text}” pull in opposite directions. Pick one, or say when each happens.` });
    }
  }
  if (/\b(?:sounds? like|in the style of|similar to)\s+(?!an?\b|the\b)\p{Lu}/u.test(text)) {
    warnings.push({ id: 'artist', cost: 8, text: 'Many tools block artist names. Describe what you like about them instead: the voice, the groove, the decade.' });
  }
  const words = text ? text.split(/\s+/).length : 0;
  if (words > 90) warnings.push({ id: 'long', cost: 8, text: `At ${words} words, later details may be ignored. Keep the ones you would notice if they were missing.` });

  const base = parts.reduce((sum, p) => sum + p.weight * p.share, 0);
  const cost = warnings.reduce((sum, w) => sum + w.cost, 0);
  const score = text ? Math.max(0, Math.round(base - cost)) : 0;
  const next = parts.filter((p) => p.share < 1).sort((a, b) => b.weight * (1 - b.share) - a.weight * (1 - a.share))[0] ?? null;
  return { score, parts, warnings, next, words, lyrics: lyricReport };
}

const stateOf = (share) => (share >= 1 ? 'found' : share > 0 ? 'partial' : 'missing');
const list = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`);

export function addPhrase(prompt, phrase) {
  const p = prompt.trim().replace(/[,.;\s]+$/, '');
  return p ? `${p}, ${phrase}` : phrase[0].toUpperCase() + phrase.slice(1);
}
