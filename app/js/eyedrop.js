/* The eyedropper: takes a colour from anywhere on the screen, or from the design where a browser cannot do that. SPDX-License-Identifier: AGPL-3.0-only */
import { app, selected, commit, emit } from './state.js';
import { toast } from './dom.js';
import { walk, isMade } from './model.js';
import { formatRuns } from './text.js';
import { fromSeen } from './inks.js';

const hexOf = (css) => { const m = /^rgba?\(([\d.]+)[, ]+([\d.]+)[, ]+([\d.]+)(?:[,/ ]+([\d.]+))?/.exec(css ?? ''); return !m || (m[4] !== undefined && +m[4] < 0.05) ? null : '#' + [1, 2, 3].map((i) => Math.round(+m[i]).toString(16).padStart(2, '0')).join(''); };
/** The colour of a picture under the pointer. */
async function dot(el, x, y) {
  const at = new DOMPoint(x, y).matrixTransform(el.getScreenCTM().inverse()), v = (k) => el[k].baseVal.value, im = new Image(); im.src = el.href.baseVal; await im.decode(); const c = document.createElement('canvas'); c.width = c.height = 1; const g = c.getContext('2d'), W = im.naturalWidth || 300, H = im.naturalHeight || 300;
  const cover = /slice/.test(el.getAttribute('preserveAspectRatio') ?? ''), kx = W / v('width'), ky = H / v('height'), k = Math.min(kx, ky), px = cover ? W / 2 + (at.x - v('x') - v('width') / 2) * k : (at.x - v('x')) * kx, py = cover ? H / 2 + (at.y - v('y') - v('height') / 2) * k : (at.y - v('y')) * ky;
  g.drawImage(im, -Math.floor(px), -Math.floor(py), W, H); const d = g.getImageData(0, 0, 1, 1).data; return d[3] < 13 ? null : hexOf(`rgb(${d[0]},${d[1]},${d[2]})`);
}
export async function colorAt(x, y) {
  for (const el of document.elementsFromPoint(x, y)) {
    if (!el.closest('#stage')) { if (!el.closest('html > body > *')) break; continue; } const s = getComputedStyle(el);
    if (el instanceof SVGImageElement) { const c = await dot(el, x, y).catch(() => null); if (c) return c; continue; }
    if (el instanceof SVGGeometryElement) { const c = hexOf(s.fill); if (c) return c; continue; }
    const own = el.tagName === 'SPAN' && el.textContent.trim() && hexOf(s.color); if (own) return own; const c = hexOf(s.backgroundColor); if (c) return c;
  } return null;
}
/** Without help from the browser: the next click on the design gives the colour. */
const byHand = () => new Promise((done) => {
  const off = (c) => { document.documentElement.classList.remove('dropping'); removeEventListener('pointerdown', down, true); removeEventListener('click', stop, true); removeEventListener('pointerup', stop, true); removeEventListener('keydown', key, true); done(c); }, stop = (e) => { e.preventDefault(); e.stopImmediatePropagation(); };
  const down = (e) => { stop(e); document.documentElement.classList.remove('dropping'); removeEventListener('pointerdown', down, true); colorAt(e.clientX, e.clientY).then((c) => { if (!c) toast('There is no colour there.'); setTimeout(() => off(c), 250); }); }, key = (e) => { if (e.key === 'Escape') { stop(e); off(null); } };
  document.documentElement.classList.add('dropping'); addEventListener('pointerdown', down, true); addEventListener('pointerup', stop, true); addEventListener('click', stop, true); addEventListener('keydown', key, true); toast('Click the colour you want. Esc stops.', 2600);
});
/** Lets the user pick one colour. Null when they change their mind. In CMYK mode a colour of the design keeps its exact inks. */
export async function pickColor() {
  let c; if (app.pickWith) c = await app.pickWith(); else if (window.EyeDropper) { try { c = (await new EyeDropper().open()).sRGBHex; } catch { return null; } } else c = await byHand();
  if (!c) return null; c = fromSeen(c.toLowerCase()); app.picked = [c, ...(app.picked ?? []).filter((x) => x !== c)].slice(0, 8); return c;
}
const isLine = (o) => o.type === 'shape' && [20, 32].includes(o.shape) && !o.custom;
/** Picks a colour and gives it to what is selected: letters in text, the inside of shapes. With nothing selected the colour is copied. */
export async function eyedrop() {
  const c = await pickColor(); if (!c || !app.doc) return; const objs = selected(), free = objs.filter((o) => !o.locked);
  if (!objs.length) { let ok = true; try { await navigator.clipboard.writeText(c); } catch { ok = false; } toast(`${c}${ok ? ' is copied. It' : ''} is also under Picked when you choose a colour.`, 5000); return; }
  if (!free.length) return toast('Unlock it first, then give it a colour.'); let n = 0; const words = free.filter((o) => o.type === 'text' || o.type === 'table');
  if (!app.editor) { const give = (o) => { if (o.locked) return; if (isLine(o)) { o.line = { ...(o.line ?? { w: 1 }), color: c }; n++; } else if (o.type === 'shape' || o.type === 'wordart') { o.fill = { type: 'solid', color: c, alpha: 1 }; n++; } else if (o.type === 'group' && !isMade(o)) o.children.forEach(give); }; free.forEach(give); if (n) { commit(); emit('redraw'); } }
  if (app.editor || words.length) { formatRuns(app.editor ? objs : words, (r) => { r.color = c; }); n++; } if (!n) toast(`${c} is under Picked when you choose a colour.`, 4000);
}
