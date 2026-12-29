/* Background remover: finds the subject on this computer, then lets you touch up the edges. SPDX-License-Identifier: AGPL-3.0-only */
import { app, urlOf, addImage, commit, find } from './state.js';
import { h, modal, toast, slider, icon } from './dom.js';
const N = 1024, BIG = 3000, WORK = 1600; let worker = null, idle = 0;
const canvas = (w, hh) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(hh)); const g = c.getContext('2d', { willReadFrequently: false }); g.imageSmoothingQuality = 'high'; return [c, g]; };
const load = async (id) => { const im = new Image(); im.src = urlOf(id); try { await im.decode(); } catch { throw new Error('This picture could not be read.'); } const w = im.naturalWidth || 600, hh = im.naturalHeight || 600, svg = /svg/.test(app.doc.images[id].mime), k = svg ? 1600 / Math.max(w, hh) : Math.min(1, BIG / Math.max(w, hh)), [c, g] = canvas(w * k, hh * k); g.drawImage(im, 0, 0, c.width, c.height); return c; };
const think = (buf) => new Promise((ok, no) => { clearTimeout(idle); worker ??= new Worker(new URL('./cutout-worker.js', import.meta.url), { type: 'module' }); const end = () => { idle = setTimeout(stop, 90000); }; worker.onerror = () => { stop(); no(new Error('The background remover is not part of this copy of PressForge.')); }; worker.onmessage = ({ data: d }) => { end(); if (!d.error) return ok(d); stop(); no(new Error(d.error === 'missing' ? 'The background remover is not part of this copy of PressForge.' : 'The background could not be removed. There may not be enough free memory.')); }; worker.postMessage(buf, [buf]); });
function stop() { clearTimeout(idle); worker?.terminate(); worker = null; }
const alphaCanvas = (a, w, hh) => { const [c, g] = canvas(w, hh), d = g.createImageData(w, hh); for (let i = 0; i < a.length; i++) d.data[i * 4 + 3] = a[i]; g.putImageData(d, 0, 0); return c; };
/** Finds the subject. Returns a mask, held in the alpha of a canvas. */
export async function findSubject(src) {
  const [c, g] = canvas(N, N); g.fillStyle = '#fff'; g.fillRect(0, 0, N, N); g.drawImage(src, 0, 0, N, N); const r = await think(g.getImageData(0, 0, N, N).data.buffer), k = Math.min(1, WORK / Math.max(src.width, src.height)), [m, mg] = canvas(src.width * k, src.height * k); mg.drawImage(alphaCanvas(new Uint8Array(r.mask), N, N), 0, 0, m.width, m.height); return { mask: m, clear: r.clear, seen: r.seen };
}
/** Cuts the picture out, taking the old background's colour off soft edges. */
export function cut(src, mask) {
  const w = src.width, hh = src.height, [c, g] = canvas(w, hh); g.drawImage(mask, 0, 0, w, hh); g.globalCompositeOperation = 'source-in'; g.drawImage(src, 0, 0); const out = g.getImageData(0, 0, w, hh), [q, qg] = canvas(w / 4, hh / 4); qg.drawImage(src, 0, 0, q.width, q.height);
  const [mc, mg] = canvas(q.width, q.height); mg.drawImage(mask, 0, 0, q.width, q.height); const s = qg.getImageData(0, 0, q.width, q.height), a = mg.getImageData(0, 0, q.width, q.height).data; for (let i = 3; i < a.length; i += 4) if (a[i] < 245) s.data[i] = 0; qg.putImageData(s, 0, 0);
  const [b, bg] = canvas(w, hh); bg.filter = `blur(${Math.max(2, Math.max(w, hh) / 220)}px)`; bg.drawImage(q, 0, 0, w, hh); const f = bg.getImageData(0, 0, w, hh).data, d = out.data; for (let i = 0; i < d.length; i += 4) { const al = d[i + 3]; if (al < 6) { d[i + 3] = 0; continue; } if (al > 248 || f[i + 3] < 12) continue; const t = 1 - al / 255; for (let n = 0; n < 3; n++) d[i + n] += (f[i + n] - d[i + n]) * t; }
  g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, w, hh); g.putImageData(out, 0, 0); return c;
}
export const putBack = (o) => { if (!o.uncut) return; o.img = o.uncut; delete o.uncut; commit(); };

/** The window: works out the cut-out, shows it, and has brushes for what the model got wrong. */
export async function removeBackground(o) {
  const id = o.uncut ?? o.img, busy = h('div', { class: 'cutbusy', role: 'status' }, h('i'), h('b', {}, 'Finding the subject…'), h('small', {}, 'This happens on your computer. The picture is not sent anywhere.')), view = h('canvas', { 'aria-label': 'Cut-out picture' }), ring = h('i', { class: 'cutring', hidden: true }), stage = h('div', { class: 'cutstage busy' }, view, ring, busy);
  let src, mask, mode = 'erase', size = 40, undo = [], peek = false, gone = false; const vg = view.getContext('2d');
  const draw = () => { vg.globalCompositeOperation = 'source-over'; vg.clearRect(0, 0, view.width, view.height); vg.drawImage(src, 0, 0, view.width, view.height); if (!peek && mask) { vg.globalCompositeOperation = 'destination-in'; vg.drawImage(mask, 0, 0, view.width, view.height); } };
  const copy = () => { const [c, g] = canvas(mask.width, mask.height); g.drawImage(mask, 0, 0); return c; }, tool = (m, t, ic) => h('button', { type: 'button', 'data-m': m, 'aria-pressed': String(m === mode), onclick: () => { mode = m; for (const b of tools.querySelectorAll('[data-m]')) b.setAttribute('aria-pressed', String(b.dataset.m === m)); } }, icon(ic, 18), t);
  const back = h('button', { type: 'button', class: 'plain', disabled: true, onclick: () => { mask = undo.pop(); back.disabled = !undo.length; draw(); } }, 'Undo stroke'), hold = h('button', { type: 'button', class: 'plain', onpointerdown: () => { peek = true; draw(); } }, 'Hold to see original'), tools = h('div', { class: 'cuttools' }, h('div', { class: 'chips' }, tool('erase', 'Erase', 'eraser'), tool('restore', 'Bring back', 'brush')), slider('Brush size', size, 6, 200, 1, (v) => { size = v; }), back, hold);
  const unpeek = () => { if (peek) { peek = false; draw(); } }; addEventListener('pointerup', unpeek);
  const d = modal('Remove background', [stage, tools], [{ label: 'Use cut-out', primary: true, run: async () => {
    if (!mask) return false; const now = find(o.id)?.o; if (!now) return; const c = cut(src, mask), blob = await new Promise((ok) => c.toBlob(ok, 'image/png')); if (!blob) { toast('The cut-out could not be made.'); return false; } const im = app.doc.images[id];
    now.uncut = id; now.img = addImage(new Uint8Array(await blob.arrayBuffer()), 'image/png', { name: `${(im.name ?? 'Picture').replace(/\.\w+$/, '')} cut-out`, w: c.width, h: c.height, ...(im.credit && { credit: im.credit }) }); commit();
  } }, { label: 'Cancel' }], 'cutdlg'); d.addEventListener('close', () => { gone = true; removeEventListener('pointerup', unpeek); if (!mask) stop(); });
  const use = d.querySelector('footer .primary'); use.disabled = true;
  const pos = (e) => { const r = view.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * mask.width, ((e.clientY - r.top) / r.height) * mask.height, mask.width / r.width]; }; let from = null;
  const stroke = (e) => { const [x, y, k] = pos(e), g = mask.getContext('2d'), w = size * k; g.save(); g.globalCompositeOperation = mode === 'erase' ? 'destination-out' : 'source-over'; g.lineCap = g.lineJoin = 'round'; g.lineWidth = w * 0.8; g.strokeStyle = '#000'; g.shadowColor = '#000'; g.shadowBlur = w * 0.16; g.beginPath(); g.moveTo(...(from ?? [x, y])); g.lineTo(x + 0.01, y); g.stroke(); g.restore(); from = [x, y]; draw(); };
  view.addEventListener('pointerdown', (e) => { if (!mask || e.button) return; view.setPointerCapture(e.pointerId); undo.push(copy()); if (undo.length > 12) undo.shift(); back.disabled = false; from = null; stroke(e); });
  stage.addEventListener('pointermove', (e) => { const r = stage.getBoundingClientRect(); ring.hidden = !mask; ring.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - r.left}px;top:${e.clientY - r.top}px`; if (from && view.hasPointerCapture(e.pointerId)) for (const q of e.getCoalescedEvents?.() ?? [e]) stroke(q); }); stage.addEventListener('pointerleave', () => { ring.hidden = true; }); for (const n of ['pointerup', 'pointercancel']) view.addEventListener(n, () => { from = null; });
  try {
    src = await load(id); const k = Math.min(1, 1500 / Math.max(src.width, src.height)); view.width = src.width * k; view.height = src.height * k; draw();
    if (o.uncut) { const was = await load(o.img); [mask] = canvas(Math.min(1, WORK / Math.max(src.width, src.height)) * src.width, Math.min(1, WORK / Math.max(src.width, src.height)) * src.height); mask.getContext('2d').drawImage(was, 0, 0, mask.width, mask.height); }
    else { const r = await findSubject(src); if (gone) return; mask = r.mask; if (!r.clear) { const g = mask.getContext('2d'); g.fillRect(0, 0, mask.width, mask.height); toast('No clear subject was found. You can erase the background by hand.', 6000); } }
    if (gone) return; busy.remove(); stage.classList.remove('busy'); use.disabled = false; draw();
  } catch (e) { if (!gone) { d.close(); toast(e.message, 7000); } }
}
