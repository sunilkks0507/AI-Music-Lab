// Small building blocks shared by every screen.
export function el(tag, props = {}, ...kids) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v == null || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (k in node && !['list', 'form', 'style'].includes(k)) node[k] = v;
    else node.setAttribute(k, v === true ? '' : v);
  }
  node.append(...kids.flat(9).filter((x) => x != null && x !== false && x !== ''));
  return node;
}

export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const when = (at) => new Date(at).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

let timer;
export function notify(text, bad = false) {
  const box = document.getElementById('notice');
  box.textContent = text;
  box.className = bad ? 'show bad' : 'show';
  clearTimeout(timer);
  timer = setTimeout(() => { box.className = ''; }, bad ? 8000 : 4000);
}

// Runs an async click handler, blocks double clicks and reports failures.
export const busy = (fn, label) => async (event) => {
  const b = event.currentTarget;
  if (b.disabled) return;
  const old = [...b.childNodes];
  b.disabled = true;
  if (label) b.textContent = label;
  try { await fn(event); } catch (err) { notify(err.message, true); } finally { b.disabled = false; if (label) b.replaceChildren(...old); }
};

export function field(label, control, hint) {
  return el('label', { class: 'field' }, el('span', { class: 'label' }, label), control, hint && el('span', { class: 'hint' }, hint));
}

export function choice(name, options, value, onpick) {
  return el('div', { class: 'choice', role: 'group', 'aria-label': name }, options.map(([id, text]) => el('button', {
    type: 'button', 'aria-pressed': String(id === value), onclick: (e) => {
      for (const b of e.currentTarget.parentNode.children) b.setAttribute('aria-pressed', String(b === e.currentTarget));
      onpick(id);
    },
  }, text)));
}

export const bar = (share, label) => el('div', { class: 'bar', role: 'img', 'aria-label': label ?? `${Math.round(share * 100)}%` }, el('i', { style: `width:${Math.round(share * 100)}%` }));

// ---- player ----

let playing = null;
const stopOthers = (me) => { if (playing && playing !== me) playing.pause(); playing = me; };

const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

async function peaksOf(blob, count) {
  const ctx = new OfflineAudioContext(1, 1, 22050);
  const buf = await ctx.decodeAudioData(await blob.arrayBuffer());
  const data = buf.getChannelData(0);
  const size = Math.max(1, Math.floor(data.length / count));
  const peaks = Array.from({ length: count }, (_, i) => {
    let max = 0;
    for (let j = i * size; j < (i + 1) * size && j < data.length; j += 2) max = Math.max(max, Math.abs(data[j]));
    return max;
  });
  const top = Math.max(...peaks, 0.001);
  return { peaks: peaks.map((p) => p / top), seconds: buf.duration };
}

// `source` is a Blob, or a function that returns one when first needed.
export function player(source, { loop = false, tall = false, label = 'audio' } = {}) {
  const audio = new Audio();
  audio.loop = loop;
  let ready = null, wave = null, seconds = 0;
  const canvas = el('canvas', { 'aria-hidden': 'true' });
  const time = el('span', { class: 'time' }, '0:00');
  const button = el('button', { type: 'button', class: 'play', 'aria-label': `Play ${label}` });
  const seek = el('input', { type: 'range', min: 0, max: 1000, value: 0, 'aria-label': `Position in ${label}` });
  const root = el('div', { class: `player${tall ? ' tall' : ''}` }, button, el('div', { class: 'wave' }, canvas, seek), time);

  const draw = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !wave) return;
    const dpr = devicePixelRatio || 1;
    if (canvas.width !== Math.round(w * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    const g = canvas.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const n = Math.floor(w / 4), at = seconds ? audio.currentTime / seconds : 0;
    const on = css('--accent'), off = css('--wave');
    for (let i = 0; i < n; i++) {
      const p = wave[Math.floor((i / n) * wave.length)] ** 0.8;
      const y = Math.max(2, p * (h - 4));
      g.fillStyle = i / n < at ? on : off;
      g.fillRect(i * 4, (h - y) / 2, 2.4, y);
    }
  };
  const tick = () => {
    if (seconds) { seek.value = (audio.currentTime / seconds) * 1000; time.textContent = `${clock(audio.currentTime)} / ${clock(seconds)}`; }
    draw();
    if (!audio.paused && root.isConnected) requestAnimationFrame(tick);
    else if (!root.isConnected) audio.pause();
  };
  const prepare = () => (ready ??= (async () => {
    const blob = typeof source === 'function' ? await source() : source;
    if (!blob) throw new Error('This take’s audio is missing.');
    audio.src = URL.createObjectURL(blob);
    try { ({ peaks: wave, seconds } = await peaksOf(blob, 400)); } catch { throw new Error('This browser cannot play that file.'); }
    tick();
  })().catch((err) => { ready = null; throw err; }));

  button.onclick = async () => {
    try {
      await prepare();
      if (audio.paused) { stopOthers(audio); await audio.play(); } else audio.pause();
    } catch (err) { if (err.name !== 'AbortError') notify(err.message, true); }
  };
  seek.oninput = async () => { await prepare().catch(() => {}); if (seconds) audio.currentTime = (seek.value / 1000) * seconds; draw(); };
  audio.onplay = () => { root.classList.add('on'); button.setAttribute('aria-label', `Pause ${label}`); tick(); };
  audio.onpause = audio.onended = () => { root.classList.remove('on'); button.setAttribute('aria-label', `Play ${label}`); };
  new ResizeObserver(draw).observe(canvas);
  root.prepare = prepare;
  root.play = () => audio.paused && button.click();
  root.length = () => seconds;
  if (typeof source === 'function') {
    // In a long list, read each file only when its row comes into view.
    const seen = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { seen.disconnect(); prepare().catch(() => {}); } });
    seen.observe(root);
  } else prepare().catch((err) => notify(err.message, true));
  return root;
}

export const stopAll = () => { playing?.pause(); playing = null; };

export function download(blob, name) {
  const a = el('a', { href: URL.createObjectURL(blob), download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
}
