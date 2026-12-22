// Reads and writes the .env file that holds your keys. The file is listed in
// .gitignore, and the server never sends a key back to the page.
import fs from 'node:fs';

export function readKeys(file) {
  let text = '';
  try { text = fs.readFileSync(file, 'utf8'); } catch { /* no keys yet */ }
  const keys = {};
  for (const line of text.split(/\r?\n/)) {
    const m = /^\s*([A-Z][A-Z0-9_]*)\s*=\s*(.*?)\s*$/.exec(line);
    if (m) keys[m[1]] = m[2].replace(/^(["'])(.*)\1$/, '$2');
  }
  return keys;
}

export function saveKey(file, name, value) {
  let lines = [];
  try { lines = fs.readFileSync(file, 'utf8').split(/\r?\n/); } catch { /* first key */ }
  lines = lines.filter((l) => !new RegExp(`^\\s*${name}\\s*=`).test(l));
  while (lines.length && !lines.at(-1).trim()) lines.pop();
  if (value) lines.push(`${name}=${value}`);
  fs.writeFileSync(file, lines.length ? `${lines.join('\n')}\n` : '', { mode: 0o600 });
}
