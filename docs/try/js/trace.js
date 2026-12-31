/* Trace: turns the shapes in a picture into outlines that can be edited, filled, cut or exported. SPDX-License-Identifier: AGPL-3.0-only */
import { app, clone, commit, find, select } from './state.js';
import { h, modal, toast, slider } from './dom.js';
import { group, uid, newShape } from './model.js';
import { load, findSubject } from './cutout.js';
import { shapePath } from './shapes.js';
import { boxOf, toPath, pathData, custom, place, countPoints } from './curves.js';

const BIG = 1200, WAYS = [['dark', 'Dark parts'], ['light', 'Light parts'], ['color', 'One colour'], ['alpha', 'See-through edge'], ['subject', 'Main subject']];
const canvas = (w, hh) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(hh)); const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; return [c, g]; };
/** The part of the picture file that shows, as [top, bottom, left, right] cut off, with "fill the shape" worked in. */
function cropOf(o, iw, ih) { const [t, b, l, r] = o.crop ?? [0, 0, 0, 0]; if (o.fit !== 'cover') return [t, b, l, r]; const fw = o.w / (1 - l - r), fh = o.h / (1 - t - b), k = Math.max(fw / iw, fh / ih), u = fw / (iw * k), v = fh / (ih * k); return [(1 - v) / 2 + t * v, (1 - v) / 2 + b * v, (1 - u) / 2 + l * u, (1 - u) / 2 + r * u]; }
/** The picture as it looks on the page, without its turn. */
function shown(o, src, crop) {
  const [t, b, l, r] = crop, sw = src.width * (1 - l - r), sh = src.height * (1 - t - b), k = Math.min(3, BIG / Math.max(sw, sh)), long = Math.max(o.w, o.h), W = Math.max(8, o.w >= o.h ? Math.max(sw, sh) * k : (Math.max(sw, sh) * k * o.w) / long), H = Math.max(8, (W * o.h) / o.w), [c, g] = canvas(W, H);
  if (o.custom || (o.shape && ![0, 1, 75].includes(o.shape))) { g.save(); g.scale(c.width / o.w, c.height / o.h); g.clip(new Path2D(shapePath(o.shape ?? 1, o.adj, o.custom, o.w, o.h).d.replace(/\n/g, '')), 'evenodd'); g.scale(o.w / c.width, o.h / c.height); }
  g.drawImage(src, src.width * l, src.height * t, sw, sh, 0, 0, c.width, c.height); return c;
}
/** Numbers above zero are inside. */
export function fieldOf(px, w, hh, way, amount, { color, mask, area } = {}) {
  const f = new Float32Array(w * hh), d = px, k = amount / 100;
  if (way === 'subject') for (let i = 0; i < f.length; i++) f[i] = mask[i * 4 + 3] - 255 * (1 - k);
  else if (way === 'alpha') for (let i = 0; i < f.length; i++) f[i] = d[i * 4 + 3] - 255 * (1 - k);
  else { const [r, g, b] = color ?? [0, 0, 0]; for (let i = 0, j = 0; i < f.length; i++, j += 4) { const a = d[j + 3] / 255; if (way === 'color') f[i] = a < 0.5 ? -50 : k * 260 - Math.sqrt(2 * (d[j] - r) ** 2 + 4 * (d[j + 1] - g) ** 2 + 3 * (d[j + 2] - b) ** 2) / 1.6; else { const l = d[j] * 0.299 + d[j + 1] * 0.587 + d[j + 2] * 0.114; f[i] = way === 'dark' ? k * 255 - (l * a + 255 * (1 - a)) : a < 0.5 ? -50 : l - 255 * (1 - k); } } }
  if (area) { const [x0, y0, x1, y1] = area; for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) if (x < x0 || x > x1 || y < y0 || y > y1) f[y * w + x] = -Math.abs(f[y * w + x]) - 1; }
  return f;
}
/** What suits this picture best: { way, amount }. */
export function guess(px, w, hh) {
  const n = w * hh, hist = new Uint32Array(256); let clear = 0, edge = 0, count = 0; const lum = (i) => px[i * 4] * 0.299 + px[i * 4 + 1] * 0.587 + px[i * 4 + 2] * 0.114;
  for (let i = 0; i < n; i++) { if (px[i * 4 + 3] < 128) { clear++; continue; } hist[Math.round(lum(i))]++; } if (clear > n * 0.02) return { way: 'alpha', amount: 50 };
  let sum = 0, low = 0, wB = 0, best = -1, at = 128, end = 128; const total = n - clear; for (let i = 0; i < 256; i++) sum += i * hist[i]; for (let i = 0; i < 256; i++) { wB += hist[i]; if (!wB) continue; const wF = total - wB; if (!wF) break; low += i * hist[i]; const v = wB * wF * (low / wB - (sum - low) / wF) ** 2; if (v > best) { best = v; at = end = i; } else if (v === best) end = i; }
  const cut = (at + end) / 2; for (let x = 0; x < w; x++) for (const y of [0, hh - 1]) { edge += lum(y * w + x) <= cut ? 1 : 0; count++; } for (let y = 0; y < hh; y++) for (const x of [0, w - 1]) { edge += lum(y * w + x) <= cut ? 1 : 0; count++; }
  const way = edge > count / 2 ? 'light' : 'dark'; return { way, amount: Math.max(2, Math.min(98, Math.round(((way === 'dark' ? cut + 0.5 : 255 - cut) / 255) * 100))) };
}

export async function traceDialog(o) {
  const st = { way: 'dark', specks: 25, smooth: 25, outer: false, apart: false, look: 'line', then: 'keep', color: null, area: null }, amounts = {}, off = new Set();
  const view = h('canvas', { 'aria-label': 'Picture' }), NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), busy = h('div', { class: 'cutbusy', role: 'status', hidden: true }, h('i'), h('b', {}, 'Finding the subject…'), h('small', {}, 'This happens on your computer.')), frame = h('i', { class: 'trarea', hidden: true }), stage = h('div', { class: 'cutstage trstage' }, h('div', { class: 'trpic' }, view, svg, frame), busy), count = h('p', { class: 'note', role: 'status' });
  let pic, px, mask = null, pieces = [], gone = false, worker = new Worker(new URL('./trace-worker.js', import.meta.url), { type: 'module' }), running = false, again = false, turn = 0;
  const chips = (list, k, name, then) => { const g = h('div', { class: 'chips', role: 'group', 'aria-label': name }, list.map(([v, t]) => h('button', { type: 'button', 'data-v': v, 'aria-pressed': String(st[k] === v), onclick: () => { st[k] = v; g.show(); then?.(); } }, t))); g.show = () => { for (const b of g.children) b.setAttribute('aria-pressed', String(b.dataset.v === st[k])); }; return g; };
  const draw = () => {
    svg.replaceChildren(...pieces.map((p, i) => { const e = document.createElementNS(NS, 'path'); e.setAttribute('d', pathData(toPath(p.lines))); e.setAttribute('fill-rule', 'evenodd'); e.dataset.p = i; e.classList.toggle('off', off.has(i)); return e; })); const on = pieces.filter((_, i) => !off.has(i)), n = on.reduce((a, p) => a + countPoints(p.lines), 0);
    count.textContent = !pieces.length ? (st.way === 'color' && !st.color ? 'Click a colour in the picture.' : 'Nothing was found. Move the first slider, or find it another way.') : `${on.length.toLocaleString()} ${on.length === 1 ? 'shape' : 'shapes'}, ${n.toLocaleString()} points. Drag a box to trace one part. ${st.way === 'color' ? '' : 'Click a shape to leave it out.'}`; if (use) use.disabled = !on.length;
  };
  const run = () => {
    if (gone || !px) return; if (running) { again = true; return; } if ((st.way === 'color' && !st.color) || (st.way === 'subject' && !mask)) { pieces = []; off.clear(); return draw(); }
    running = true; again = false; stage.classList.add('working'); const f = fieldOf(px, pic.width, pic.height, st.way, amounts[st.way] ?? 50, { color: st.color, mask, area: st.area });
    worker.postMessage({ id: ++turn, field: f.buffer, w: pic.width, h: pic.height, opts: { specks: 4 + (st.specks / 100) ** 2 * pic.width * pic.height * 0.02, smooth: 0.45 * 14 ** (st.smooth / 100), outer: st.outer, round: false } }, [f.buffer]);
  };
  worker.onmessage = ({ data: d }) => { running = false; if (gone) return; if (again) return run(); stage.classList.remove('working'); if (d.error) { pieces = []; count.textContent = 'This picture could not be traced.'; return; } pieces = d.pieces; off.clear(); draw(); }; worker.onerror = () => { running = false; stage.classList.remove('working'); count.textContent = 'This picture could not be traced.'; };
  const amount = slider('How much to include', 50, 2, 98, 1, (v) => { amounts[st.way] = v; run(); }), dial = amount.querySelector('input'), setDial = () => { dial.value = amounts[st.way] ??= st.way === 'color' ? 25 : 50; dial.dispatchEvent(new Event('input')); };
  const ways = chips(WAYS, 'way', 'Find by', async () => {
    if (st.way === 'subject' && !mask) { busy.hidden = false; try { const s = await findSubject(pic); if (gone) return; const [c, g] = canvas(pic.width, pic.height); g.drawImage(s.mask, 0, 0, c.width, c.height); mask = g.getImageData(0, 0, c.width, c.height).data; if (!s.clear) toast('No clear subject was found, so this may be rough.', 5000); } catch (e) { toast(e.message, 6000); st.way = 'dark'; ways.show(); } finally { busy.hidden = true; } }
    setDial();
  });
  const check = (k, t) => h('label', { class: 'check' }, h('input', { type: 'checkbox', 'data-k': k, onchange: (e) => { st[k] = e.target.checked; run(); } }), t), whole = h('button', { type: 'button', class: 'plain', hidden: true, onclick: () => { st.area = null; frame.hidden = whole.hidden = true; run(); } }, 'Trace the whole picture');
  const looks = chips([['line', 'Line'], ['fill', 'Filled']], 'look', 'Look of the outline', () => svg.classList.toggle('filled', st.look === 'fill')), then = chips([['keep', 'Keep it'], ['replace', 'Remove it'], ['cut', 'Cut it to the outline']], 'then', 'The picture', () => { looks.parentElement.classList.toggle('dim', st.then === 'cut'); });
  const d = modal('Trace', [stage, count, h('div', { class: 'trset' }, h('div', { class: 'cuttools' }, h('b', {}, 'Find by'), ways, whole), h('div', { class: 'cuttools' }, amount, slider('Ignore specks', st.specks, 0, 100, 1, (v) => { st.specks = v; run(); }), slider('Smoothness', st.smooth, 0, 100, 1, (v) => { st.smooth = v; run(); })), h('div', { class: 'cuttools' }, check('outer', 'Outer edge only'), check('apart', 'A separate shape for each piece'), h('span', { class: 'trpair' }, h('b', {}, 'Outline'), looks), h('span', { class: 'trpair' }, h('b', {}, 'Picture'), then)))], [{ label: 'Add outline', primary: true, run: () => add() }, { label: 'Cancel' }], 'cutdlg trdlg');
  const use = d.querySelector('footer .primary'); use.disabled = true; d.addEventListener('close', () => { gone = true; worker.terminate(); });

  const spot = (e) => { const r = view.getBoundingClientRect(); return [Math.max(0, Math.min(pic.width, ((e.clientX - r.left) / r.width) * pic.width)), Math.max(0, Math.min(pic.height, ((e.clientY - r.top) / r.height) * pic.height))]; }; let from = null;
  const put = ([a, b, c, q]) => { frame.hidden = false; frame.style.cssText = `left:${(a / pic.width) * 100}%;top:${(b / pic.height) * 100}%;width:${((c - a) / pic.width) * 100}%;height:${((q - b) / pic.height) * 100}%`; }, boxTo = (e) => { const [x, y] = spot(e); return [Math.min(x, from.at[0]), Math.min(y, from.at[1]), Math.max(x, from.at[0]), Math.max(y, from.at[1])]; };
  stage.addEventListener('pointerdown', (e) => { if (e.button || !px) return; from = { at: spot(e), x: e.clientX, y: e.clientY, p: e.target.dataset?.p, moved: false }; stage.setPointerCapture(e.pointerId); });
  stage.addEventListener('pointermove', (e) => { if (!from) return; if (!from.moved && Math.hypot(e.clientX - from.x, e.clientY - from.y) < 5) return; from.moved = true; put(boxTo(e)); });
  stage.addEventListener('pointerup', (e) => {
    if (!from) return; const f = from, b = boxTo(e); from = null; if (f.moved) { if (b[2] - b[0] > 6 && b[3] - b[1] > 6) { st.area = b; whole.hidden = false; run(); } else if (st.area) put(st.area); else frame.hidden = true; return; }
    if (st.way === 'color') { const [x, y] = f.at, i = (Math.min(pic.height - 1, Math.floor(y)) * pic.width + Math.min(pic.width - 1, Math.floor(x))) * 4; if (px[i + 3] > 127) { st.color = [px[i], px[i + 1], px[i + 2]]; run(); } } else if (f.p !== undefined) { const i = +f.p; if (off.has(i)) off.delete(i); else off.add(i); draw(); }
  });
  function add() {
    const f = find(o.id), now = f?.o, mine = pieces.filter((_, i) => !off.has(i)); if (!now || !mine.length) return false; const kx = now.w / pic.width, ky = now.h / pic.height, scale = (l) => ({ ...l, pts: l.pts.map((p) => ({ x: p.x * kx, y: p.y * ky, a: p.a && [p.a[0] * kx, p.a[1] * ky], b: p.b && [p.b[0] * kx, p.b[1] * ky], smooth: p.smooth })) });
    const sets = (st.apart ? mine.map((p) => p.lines) : [mine.flatMap((p) => p.lines)]).map((l) => l.map(scale)), color = st.look === 'fill' ? average() : null, crop = cropOf(now, src.width, src.height), name = `${(now.name ?? app.doc.images[now.img]?.name ?? 'Picture').replace(/\.\w+$/, '')} outline`;
    const make = (lines) => { const p = toPath(lines), b = boxOf(p), at = place(now, b), c = custom(p, b), turnOf = { rot: now.rot ?? 0, ...(now.flipH && { flipH: true }), ...(now.flipV && { flipV: true }) }; if (st.then !== 'cut') return { ...newShape(0, at, { fill: color ? { type: 'solid', color, alpha: 1 } : null, line: color ? null : { color: '#17181f', w: Math.max(0.5, Math.round(Math.min(2, Math.max(now.w, now.h) / 300) * 4) / 4) } }), ...turnOf, custom: c, name };
      const [t, q, l, r] = crop, u = 1 - l - r, v = 1 - t - q, cut = { ...clone(now), id: uid(), ...at, custom: c, shape: 0, crop: [t + (b.y / now.h) * v, q + (1 - (b.y + b.h) / now.h) * v, l + (b.x / now.w) * u, r + (1 - (b.x + b.w) / now.w) * u].map((x) => Math.max(0, x)) }; delete cut.adj; delete cut.fit; delete cut.pub; return cut; };
    let out = sets.map(make); if (out.length > 1) { const g = group(out); g.name = name; out = [g]; } const i = f.list.indexOf(now); f.list.splice(st.then === 'keep' ? i + 1 : i, st.then === 'keep' ? 0 : 1, ...out); commit(); select(out[0].id); if (st.then === 'keep') toast('The outline lies on top of the picture. Drag it away, or choose Edit points to change it.', 5000);
  }
  /** The usual colour inside the outlines. */
  function average() { const [, g] = canvas(pic.width, pic.height); g.fill(new Path2D(pathData(toPath(pieces.filter((_, i) => !off.has(i)).flatMap((p) => p.lines)))), 'evenodd'); const m = g.getImageData(0, 0, pic.width, pic.height).data, bins = new Map(); for (let i = 0; i < m.length; i += 4) { if (m[i + 3] < 200 || px[i + 3] < 200) continue; const k = (px[i] >> 4) * 256 + (px[i + 1] >> 4) * 16 + (px[i + 2] >> 4), b = bins.get(k); if (b) { b[0]++; b[1] += px[i]; b[2] += px[i + 1]; b[3] += px[i + 2]; } else bins.set(k, [1, px[i], px[i + 1], px[i + 2]]); } const t = [...bins.values()].sort((a, b) => b[0] - a[0])[0]; return t ? '#' + [1, 2, 3].map((i) => Math.round(t[i] / t[0]).toString(16).padStart(2, '0')).join('') : '#17181f'; }
  let src; try {
    src = await load(o.img); if (gone) return; pic = shown(o, src, cropOf(o, src.width, src.height)); view.width = pic.width; view.height = pic.height; view.getContext('2d').drawImage(pic, 0, 0); stage.firstChild.style.aspectRatio = `${pic.width}/${pic.height}`; stage.style.setProperty('--ar', pic.width / pic.height); svg.setAttribute('viewBox', `0 0 ${pic.width} ${pic.height}`); svg.setAttribute('preserveAspectRatio', 'none');
    const [b, g] = canvas(pic.width, pic.height); g.filter = 'blur(0.6px)'; g.drawImage(pic, 0, 0); px = g.getImageData(0, 0, b.width, b.height).data; const s = guess(px, b.width, b.height); st.way = s.way; amounts[s.way] = s.amount; amounts.dark ??= s.way === 'light' ? 100 - s.amount : 50; amounts.light ??= 100 - amounts.dark; ways.show(); setDial();
  } catch (e) { if (!gone) { d.close(); toast(e.message, 7000); } }
}
