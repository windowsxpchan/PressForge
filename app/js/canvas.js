/* The work area: view, selection, moving, scaling, rotating, cropping and snapping. SPDX-License-Identifier: AGPL-3.0-only */
import { ctrl, mac } from './mac.js';
import { app, page, find, selected, select, commit, emit, on, urlOf, clone, framesOf } from './state.js';
import { addMedia, placeMedia } from './media.js';
import { renderPage } from './render.js';
import { proof } from './inks.js';
import { TextEditor, growText } from './text.js';
import { scaleContent, bounds, union, copyObject, uid, isMade } from './model.js';
import { h, $, icon } from './dom.js';
import { exportArea } from './files.js';
import { prefs, moves } from './settings.js';
import { followers, capture, follow, keeping, rowOf, reorder } from './relate.js';
import { drawPoints, pointsDown, pointsDouble } from './points.js';
import { sizeText } from './lengths.js';

const D = Math.PI / 180;
let stage, world, over, hud, rulers = [], pageEl = null, drag = null, snapLines = [], space = false, queued = false;
const rot = (x, y, a) => [x * Math.cos(a * D) - y * Math.sin(a * D), x * Math.sin(a * D) + y * Math.cos(a * D)];
const vars = (e, o) => Object.assign(e.style, o);

export function initCanvas() {
  stage = $('#stage'); world = $('#world'); over = $('#over'); hud = $('#hud'); rulers = [$('#rulerX'), $('#rulerY')];
  for (const k of ['pointerdown', 'pointermove', 'dblclick', 'wheel', 'contextmenu']) stage.addEventListener(k, (e) => { if (!app.doc) e.stopImmediatePropagation(); }, { capture: true, passive: true }); // Nothing to act on before a design is open.
  stage.addEventListener('pointerdown', down); stage.addEventListener('pointermove', hover); const point = (e) => { if (!prefs.rulers) return; const r = stage.getBoundingClientRect(); mouse = e.type === 'pointerleave' ? null : [e.clientX - r.left, e.clientY - r.top]; drawRulers(); }; stage.addEventListener('pointermove', point); stage.addEventListener('pointerleave', point); stage.addEventListener('dblclick', dbl); stage.addEventListener('wheel', wheel, { passive: false }); stage.addEventListener('contextmenu', (e) => { e.preventDefault(); const id = hit(e); if (id && !app.sel.has(id)) select(id); emit('context', e.clientX, e.clientY, null, toWorld(e)); });
  stage.addEventListener('dragover', (e) => e.preventDefault()); stage.addEventListener('drop', (e) => { e.preventDefault(); emit('drop', e, toWorld(e)); });
  addEventListener('keydown', (e) => { if (e.code === 'Space' && !typing()) { space = true; stage.classList.add('pan'); e.preventDefault(); } }); addEventListener('keyup', (e) => { if (e.code === 'Space') { space = false; stage.classList.remove('pan'); } }); addEventListener('blur', () => { space = false; stage.classList.remove('pan'); });
  new ResizeObserver(() => { if (isFitted()) fit(fitted.how); else place(); }).observe(stage);
  for (const n of ['layout', 'prefs']) on(n, () => { if (isFitted()) glide(() => fit(fitted.how), 420); });
  for (const n of ['change', 'redraw', 'open']) on(n, draw); on('select', overlay); on('typing', (ed) => { sizeOf(ed.id); for (const o of follow(ed.near)) { const e = elOf(o.id); if (e) vars(e, { left: o.x + 'px', top: o.y + 'px' }); } overlay(); }); on('edited', draw); on('page', () => { draw(); arrive(); }); on('open', () => { settleView(); fit(); shown = null; arrive(); });
}
export const typing = () => !!app.editor || (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) && !/^(range|checkbox|color)$/.test(document.activeElement.type)) || document.activeElement?.isContentEditable;
export function toWorld(e) { const r = stage.getBoundingClientRect(), v = app.view; return [(e.clientX - r.left - v.x) / v.z, (e.clientY - r.top - v.y) / v.z]; }

// ---- drawing -----------------------------------------------------------------------------------
export function draw() {
  if (!app.doc || app.editor) return overlay(); const p = page(); if (!p) return;
  const shown = app.entry !== null && app.preview?.(), B = app.showGuides && !app.doc.page.infinite ? app.doc.bleed ?? 0 : 0; pageEl = proof((urls) => renderPage(shown?.doc ?? app.doc, shown?.page ?? p, urls, { skipMaster: !!app.masterId, bleed: B })); stage.classList.toggle('entry', !!shown); pageEl.classList.add('sheet'); world.replaceChildren(pageEl);
  if (app.showGuides && !app.doc.page.infinite) { const m = app.doc.margin, g = h('div', { class: 'margins', style: `left:${m.l}px;top:${m.t}px;right:${m.r}px;bottom:${m.b}px` }); pageEl.append(g); }
  if (B) world.append(h('div', { class: 'trimline', style: `width:${app.doc.page.w}px;height:${app.doc.page.h}px` }), h('div', { class: 'bleedline', style: `left:${-B}px;top:${-B}px;width:${app.doc.page.w + 2 * B}px;height:${app.doc.page.h + 2 * B}px` }));
  for (const [k, list] of Object.entries(app.showGuides ? app.doc.guides : {})) for (const v of list) world.append(h('div', { class: 'guide ' + k, style: k === 'h' ? `top:${v}px` : `left:${v}px` }));
  stage.classList.toggle('infinite', !!app.doc.page.infinite); place();
}
export const redraw = () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; draw(); }); };
function sizeOf(id) { const o = find(id)?.o, e = o && elOf(id); if (e) { e.style.height = o.h + 'px'; const b = e.querySelector('[data-body]')?.parentElement; if (b && o.type === 'text') b.style.height = o.h + 'px'; } }
export const elOf = (id) => world.querySelector(`[data-id="${CSS.escape(id)}"]`);
export function place() {
  if (quiet) return;
  const { x, y, z } = app.view; world.style.transform = `translate(${x}px,${y}px) scale(${z})`; world.style.setProperty('--px', 1 / z + 'px');
  if (app.doc?.page.infinite) { let g = 24 * z; while (g < 14) g *= 4; while (g > 80) g /= 4; stage.style.backgroundSize = `${g}px ${g}px`; stage.style.backgroundPosition = `${x}px ${y}px`; } else stage.style.backgroundSize = '';
  overlay(); emit('view');
}
/** The part of the canvas that no bar or panel covers. */
export function clear() {
  const s = getComputedStyle(document.body), r = parseFloat(s.getPropertyValue('--rule')) || 0, l = (parseFloat(s.getPropertyValue('--left')) || 100) + r, t = 126 + r, b = app.doc?.page.infinite || !prefs.pages ? 70 : 126;
  return { l, t, r: 12, b, w: stage.clientWidth - l - 12, h: stage.clientHeight - t - b };
}
const middle = () => { const c = clear(); return [c.l + c.w / 2, c.t + c.h / 2]; };
// Any change of view can glide: the new view is worked out first, then travelled to.
let trip = null;
function settleView() { if (!trip) return; cancelAnimationFrame(trip.raf); Object.assign(app.view, trip.to); trip = null; place(); }
export function glide(change, ms = 260) {
  const from = { ...app.view }; if (trip) { cancelAnimationFrame(trip.raf); Object.assign(app.view, trip.to); trip = null; }
  if (!moves() || document.hidden) return change(); quiet = true; try { change(); } finally { quiet = false; }
  const to = { ...app.view }, t0 = performance.now(), me = (trip = { to }), dz = to.z - from.z;
  const step = (now) => { if (trip !== me) return; const t = Math.min(1, Math.max(0, (now - t0) / ms)), e = 1 - (1 - t) ** 3, z = from.z * (to.z / from.z) ** e, k = Math.abs(dz) > 1e-6 ? (z - from.z) / dz : e; if (t === 1) { trip = null; Object.assign(app.view, to); } else { Object.assign(app.view, { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k, z }); me.raf = requestAnimationFrame(step); } place(); };
  Object.assign(app.view, from); me.raf = requestAnimationFrame(step);
}
let quiet = false, shown = null;
/** A page slides in from the side it comes from. */
function arrive() { const k = app.masterId ?? app.pageIdx, old = shown; shown = k; if (k === old || !pageEl || !moves()) return; const d = (typeof k === 'number' && typeof old === 'number' ? Math.sign(k - old) * 36 : 0) / app.view.z; pageEl.animate({ opacity: [0, 1], translate: [d ? `${d}px 0` : `0 ${14 / app.view.z}px`, '0 0'] }, { duration: 300, easing: 'cubic-bezier(.2,.85,.25,1)' }); }
export function zoomTo(z, cx = middle()[0], cy = middle()[1]) { const v = app.view; z = Math.min(16, Math.max(0.04, z)); v.x = cx - ((cx - v.x) * z) / v.z; v.y = cy - ((cy - v.y) * z) / v.z; v.z = z; place(); }
const viewKey = () => `${app.view.x},${app.view.y},${app.view.z}`; let fitted = null; const isFitted = () => { const v = trip?.to ?? app.view; return fitted && app.doc && !app.doc.page.infinite && fitted.key === `${v.x},${v.y},${v.z}`; }; // a fitted view stays fitted when the window or a panel changes size
export function fit(how) { fitView(how); fitted = { how: typeof how === "string" ? how : undefined, key: viewKey() }; }
function fitView(mode = 'page') {
  const a = exportArea(page()), c = clear(), pad = 14, w = c.w - pad * 2, hh = c.h - pad * 2; if (w < 20 || hh < 20 || !app.doc) return;
  if (app.doc.page.infinite && !page().objects.length) { Object.assign(app.view, { x: middle()[0], y: middle()[1], z: 1 }); return place(); }
  const z = Math.min(4, mode === 'width' ? w / a.w : Math.min(w / a.w, hh / a.h)); Object.assign(app.view, { z, x: c.l + pad + (w - a.w * z) / 2 - a.x * z, y: c.t + pad + (mode === 'width' ? 0 : (hh - a.h * z) / 2) - a.y * z }); place();
}
/** Middle of what is visible, in page units: where new things go. */
export function viewCentre() { if (!app.doc.page.infinite) return [app.doc.page.w / 2, app.doc.page.h / 2]; const v = app.view, [x, y] = middle(); return [(x - v.x) / v.z, (y - v.y) / v.z]; }
/** Reference size for new content, so it suits a business card as well as a poster. */
export function baseSize() { return app.doc.page.infinite ? { w: Math.min(900, clear().w / app.view.z), h: Math.min(700, clear().h / app.view.z) } : app.doc.page; }

let mouse = null;
function drawRulers() {
  if (!rulers[0] || !app.doc || document.body.classList.contains('no-rulers')) return; const { x, y, z } = app.view, U = app.unit ?? { k: 72 / 25.4, n: 'mm' }, dpr = devicePixelRatio || 1, cs = getComputedStyle(document.body), ink = cs.getPropertyValue('--text'), brand = cs.getPropertyValue('--brand');
  const nice = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000].find((s) => s * U.k * z >= 46) ?? 10000, step = nice * U.k * z, lead = +String(nice).replace(/[0.]/g, '')[0], parts = lead === 5 ? 5 : step >= 50 ? 10 : lead === 2 ? 4 : 5, area = app.sel.size && !app.nodes ? selectionArea() : null; $('#corner').textContent = U.n;
  rulers.forEach((c, i) => {
    const L = i ? c.clientHeight : c.clientWidth, T = i ? c.clientWidth : c.clientHeight; if (!L) return; c.width = c.clientWidth * dpr; c.height = c.clientHeight * dpr; const g = c.getContext('2d'); g.scale(dpr, dpr); const off = i ? y - c.offsetTop : x, bar = (p, l) => (i ? g.fillRect(0, p, T, l) : g.fillRect(p, 0, l, T));
    // The part the selection covers, then the marks, then where the pointer is.
    if (area) { g.fillStyle = brand; g.globalAlpha = 0.22; bar(off + (i ? area.y : area.x) * z, Math.max(1, (i ? area.h : area.w) * z)); }
    g.fillStyle = ink; g.strokeStyle = ink; g.globalAlpha = 0.72; g.font = '10px "Segoe UI",sans-serif'; g.lineWidth = 1; g.beginPath();
    for (let k = Math.floor(-off / step); off + k * step < L; k++) {
      const p = off + k * step; for (let m = 0; m < parts; m++) { const q = Math.round(p + (m * step) / parts) + 0.5, l = m ? (m * 2 === parts ? 7 : 4) : T; if (i) { g.moveTo(T, q); g.lineTo(T - l, q); } else { g.moveTo(q, T); g.lineTo(q, T - l); } }
      const s = String(Math.round(k * nice * 10) / 10 + 0); if (i) { g.save(); g.translate(10, p + 3); g.rotate(-Math.PI / 2); g.textAlign = 'right'; g.fillText(s, 0, 0); g.restore(); } else g.fillText(s, p + 3, 10);
    }
    g.stroke(); if (mouse) { g.globalAlpha = 1; g.fillStyle = brand; bar(Math.round(mouse[i] - (i ? c.offsetTop : 0)), 1); }
  });
}

// ---- geometry of nested objects ------------------------------------------------------------------
/** Centre, size and rotation on the page, through any groups. */
export function worldBox(id) {
  const f = find(id); if (!f) return null; let { o } = f, cx = o.x + o.w / 2, cy = o.y + o.h / 2, r = o.rot ?? 0;
  for (const g of [...f.path].reverse()) { let dx = cx - g.w / 2, dy = cy - g.h / 2; if (g.flipH) { dx = -dx; r = -r; } if (g.flipV) { dy = -dy; r = -r; } [dx, dy] = rot(dx, dy, g.rot ?? 0); cx = g.x + g.w / 2 + dx; cy = g.y + g.h / 2 + dy; r += g.rot ?? 0; }
  return { cx, cy, w: o.w, h: o.h, rot: r, path: f.path };
}
function toParent(path, x, y) { for (const g of path) { let [dx, dy] = rot(x - g.x - g.w / 2, y - g.y - g.h / 2, -(g.rot ?? 0)); if (g.flipH) dx = -dx; if (g.flipV) dy = -dy; x = dx + g.w / 2; y = dy + g.h / 2; } return [x, y]; }
/** After members move, a group's box follows them without anything shifting on the page. */
export function refit(path) {
  for (const g of [...path].reverse()) {
    const b = union(g.children.map(bounds)); if (!b || (Math.abs(b.x) < 0.01 && Math.abs(b.y) < 0.01 && Math.abs(b.w - g.w) < 0.01 && Math.abs(b.h - g.h) < 0.01)) continue;
    let dx = b.x + b.w / 2 - g.w / 2, dy = b.y + b.h / 2 - g.h / 2; if (g.flipH) dx = -dx; if (g.flipV) dy = -dy; [dx, dy] = rot(dx, dy, g.rot ?? 0); const cx = g.x + g.w / 2 + dx, cy = g.y + g.h / 2 + dy; g.children.forEach((c) => { c.x -= b.x; c.y -= b.y; }); g.x = cx - b.w / 2; g.y = cy - b.h / 2; g.w = b.w; g.h = b.h;
  }
}
const pageBounds = (id) => { const b = worldBox(id); return bounds({ x: b.cx - b.w / 2, y: b.cy - b.h / 2, w: b.w, h: b.h, rot: b.rot }); };

// ---- selection frame -------------------------------------------------------------------------------
export function overlay() { paintOver(); drawRulers(); }
function paintOver() {
  if (!over) return; over.textContent = ''; const objs = app.doc ? selected() : [], v = app.view, sx = (x) => x * v.z + v.x, sy = (y) => y * v.z + v.y;
  for (const l of snapLines) over.append(h('div', { class: 'snap', style: l.v ? `left:${sx(l.at)}px;top:0;bottom:0;width:1px` : `top:${sy(l.at)}px;left:0;right:0;height:1px` }));
  hud.hidden = true; if (app.nodes) { hudFor = ''; return drawPoints(over); } if (!objs.length) { hudFor = ''; return; }
  const multi = objs.length > 1, locked = objs.some((o) => o.locked); let frame;
  if (multi) { const u = union(objs.map((o) => pageBounds(o.id))); objs.forEach((o) => box(worldBox(o.id), 'thin')); tied(objs); frame = box({ cx: u.x + u.w / 2, cy: u.y + u.h / 2, w: u.w, h: u.h, rot: 0 }); if (!locked) handles(frame, ['nw', 'ne', 'se', 'sw']); }
  else {
    const o = objs[0], w = worldBox(o.id); if (!app.editor && app.cropping !== o.id) tied(objs); frame = box(w, (app.editor ? 'editing' : '') + (locked ? ' locked' : '') + (app.cropping === o.id ? ' cropping' : ''));
    if (!locked && !drag?.moved) { if (isLine(o)) handles(frame, ['p1', 'p2'], o); else { const small = o.w * v.z < 26 || o.h * v.z < 26; handles(frame, app.editor ? ['w', 'e'] : ['nw', 'ne', 'se', 'sw', ...(small ? [] : o.type === 'text' && o.auto ? ['w', 'e'] : ['n', 'e', 's', 'w']), ...(app.cropping ? [] : ['rot'])]); } }
    if (o.story && !o.auto) { const e = elOf(o.id)?.querySelector('[data-body]'), i = o.inset ?? [3, 3, 3, 3]; if (e && !app.editor && framesOf(app.doc, o.story).at(-1) === o && (o.columns > 1 ? e.scrollWidth > e.clientWidth + 2 : e.scrollHeight > o.h - i[1] - i[3] + 3)) frame.append(h('span', { class: 'overflow', title: 'Some text does not fit. Make the box larger or the text smaller.' }, 'A…')); }
  }
  if (drag?.moved || app.editor) return;
  const r = frame.getBoundingClientRect(), s = stage.getBoundingClientRect(); hud.hidden = false; emit('hud', hud, objs); const q = { width: hud.offsetWidth, height: hud.offsetHeight }, c = clear(); hud.style.left = Math.max(c.l, Math.min(s.width - q.width - 12, r.left - s.left + r.width / 2 - q.width / 2)) + 'px'; const top = r.top - s.top - q.height - 14; hud.style.top = (top > c.t - 8 ? top : Math.max(c.t, Math.min(s.height - c.b - q.height, r.bottom - s.top + 48))) + 'px';
  const key = [...app.sel].join(); if (key !== hudFor) { hudFor = key; if (moves()) hud.animate({ opacity: [0, 1], translate: ['0 8px', '0 0'] }, { duration: 200, easing: 'cubic-bezier(.2,.85,.25,1)' }); }
  function tied(l) { const ids = new Set(l.map((o) => o.id)); for (const o of l) for (const f of followers(o, page().objects, ids)) { ids.add(f.o.id); box(worldBox(f.o.id), 'tied'); } }
  function box(b, cls = '') { const e = h('div', { class: 'frame ' + cls }); vars(e, { left: sx(b.cx) - (b.w * v.z) / 2 + 'px', top: sy(b.cy) - (b.h * v.z) / 2 + 'px', width: b.w * v.z + 'px', height: b.h * v.z + 'px', transform: `rotate(${b.rot}deg)` }); over.append(e); return e; }
  function handles(f, list, o) { for (const k of list) { const e = h('i', { class: 'hd ' + k, 'data-h': k }); if (k === 'rot') e.append(icon('rotate-y-clockwise', 16)); if (k === 'p1' || k === 'p2') { const a = k === 'p1', l = a !== !!o.flipH, t = a !== !!o.flipV; vars(e, { left: l ? '0' : '100%', top: t ? '0' : '100%' }); } f.append(e); } }
}
let hudFor = '';
export const isLine = (o) => o.type === 'shape' && [20, 32].includes(o.shape) && !o.custom;

// ---- pointer ----------------------------------------------------------------------------------------
/** Topmost object under the pointer. Clicking inside a selected group reaches its members only on double click. */
function hit(e, deep = false) {
  let best = null; for (const el of document.elementsFromPoint(e.clientX, e.clientY)) { const n = el.closest?.('#world [data-id]'); if (!n || n.closest('[data-master]')) continue; const chain = []; for (let x = n; x; x = x.parentElement?.closest('[data-id]')) chain.unshift(x.dataset.id); const o = find(chain[0])?.o; if (o?.locked && !deep) continue; best = chain; break; }
  if (!best) { const [x, y] = toWorld(e), t = 5 / app.view.z; const o = [...page().objects].reverse().find((q) => !q.hidden && !q.locked && (isLine(q) || q.type === 'text' || q.type === 'image') && near(q, x, y, t)); if (!o) return null; best = [o.id]; }
  if (deep) return best.at(-1); return best.find((id) => app.sel.has(id)) ?? best[0];
}
function near(o, x, y, t) { const [dx, dy] = rot(x - o.x - o.w / 2, y - o.y - o.h / 2, -(o.rot ?? 0)); if (Math.abs(dx) > o.w / 2 + t || Math.abs(dy) > o.h / 2 + t) return false; if (!isLine(o)) return true; const s = !!o.flipH === !!o.flipV ? 1 : -1, l = Math.hypot(o.w, o.h) || 1; return Math.abs(dx * o.h * s - dy * o.w) / l < t; }
function hover(e) { if (drag) return; if (app.nodes) { stage.style.cursor = space ? 'var(--c-grab)' : ''; return; } stage.style.cursor = space ? 'var(--c-grab)' : hit(e) ? 'var(--c-move)' : ''; }

function down(e) {
  // The floating buttons can lie over the next thing to add to the selection. That click is for the thing, except on Group.
  if (e.target.closest('#hud')) { if (e.button !== 0 || !(ctrl(e) || e.shiftKey) || e.target.closest('.txt') || !hit(e)) return; hud.hidden = true; } settleView(); const handle = e.target.dataset?.h, r = stage.getBoundingClientRect();
  if (app.editor) { if (app.editor.host.contains(e.target)) return; if (!handle) { const inside = elOf(app.editor.id)?.contains(e.target); if (inside && app.editor.cell === null) { e.preventDefault(); return; } } app.editor.stop(); }
  document.activeElement?.blur?.(); if (e.button === 2 || (mac && e.ctrlKey)) return; e.preventDefault(); stage.setPointerCapture(e.pointerId); if (app.nodes && !space && e.button !== 1 && pointsDown(e, stage)) return;
  const base = { px: e.clientX, py: e.clientY, at: toWorld(e), moved: false };
  app.hold = true;
  if (space || e.button === 1) drag = { ...base, kind: 'pan', vx: app.view.x, vy: app.view.y };
  else if (handle) drag = { ...base, ...startHandle(handle, e) };
  else {
    const id = hit(e), prior = ctrl(e) && !e.shiftKey ? [...app.sel] : null; if (!id) { if (!e.shiftKey && !ctrl(e)) select([]); drag = { ...base, kind: 'marquee', keep: [...app.sel] }; }
    else {
      if (e.shiftKey) select(id, true); else if (!app.sel.has(id)) select(id); const objs = selected().filter((o) => !o.locked);
      drag = { ...base, kind: 'move', prior, hit: id, items: objs.map((o) => ({ o, x: o.x, y: o.y, path: find(o.id).path })), box: objs.length ? union(objs.map((o) => pageBounds(o.id))) : null, copy: e.altKey };
      // What belongs to the things being dragged goes along.
      if (!e.altKey && drag.items.every((i) => !i.path.length)) { const ids = new Set(objs.map((o) => o.id)); drag.row = objs.length === 1 ? rowOf(objs[0]) : null; for (const o of objs) for (const f of followers(o, page().objects, ids)) { ids.add(f.o.id); drag.items.push({ o: f.o, x: f.o.x, y: f.o.y, path: [], along: true }); } }
      if (drag.items.some((i) => i.o.frame !== undefined || i.o.wrap)) drag.full = true;
    }
  }
  const mv = (ev) => move(ev), up = (ev) => { stage.removeEventListener('pointermove', mv); stage.removeEventListener('pointerup', up); stage.removeEventListener('pointercancel', up); finish(ev, r); };
  stage.addEventListener('pointermove', mv); stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
}
const stateOf = (o) => ({ o: clone(o), stories: clone(Object.fromEntries([...ids(o)].map((s) => [s, app.doc.stories[s]]))) });
function* ids(o) { if (o.story) yield o.story; for (const c of o.children ?? []) yield* ids(c); }
function putBack(o, s) { for (const k of Object.keys(o)) delete o[k]; const c = clone(s); Object.assign(o, c.o); Object.assign(app.doc.stories, c.stories); }
function startHandle(k) {
  const objs = selected(); if (objs.length > 1) { const b = union(objs.map((o) => pageBounds(o.id))); const ids = new Set(objs.map((o) => o.id)), more = objs.flatMap((o) => followers(o, page().objects, ids).map((f) => (ids.add(f.o.id), f.o))); return { kind: 'multi', k, b, items: [...objs, ...more].map((o) => ({ o, s: stateOf(o) })) }; }
  const o = objs[0], w = worldBox(o.id); return k === 'rot' ? { kind: 'rotate', o, w, r0: o.rot ?? 0, near: capture(o) } : { kind: isLine(o) ? 'line' : 'resize', k, o, w, text: o.chart?.text, s: stateOf(o), near: isLine(o) || app.cropping === o.id ? null : capture(o) };
}

function move(e) {
  if (!drag) return; const d = drag, dx = (e.clientX - d.px) / app.view.z, dy = (e.clientY - d.py) / app.view.z;
  if (!d.moved && Math.hypot(e.clientX - d.px, e.clientY - d.py) < 3) return; if (!d.moved) { d.moved = true; if (d.kind === 'move' && d.copy) duplicateFor(d); }
  if (d.kind === 'pan') { const dt = Math.max(1, e.timeStamp - (d.t ?? e.timeStamp - 16)); d.vel = [((e.clientX - (d.lx ?? d.px)) / dt) * 0.5 + (d.vel?.[0] ?? 0) * 0.5, ((e.clientY - (d.ly ?? d.py)) / dt) * 0.5 + (d.vel?.[1] ?? 0) * 0.5]; d.t = e.timeStamp; d.lx = e.clientX; d.ly = e.clientY; app.view.x = d.vx + e.clientX - d.px; app.view.y = d.vy + e.clientY - d.py; return place(); }
  if (d.kind === 'marquee') { const [x, y] = toWorld(e), b = { x: Math.min(x, d.at[0]), y: Math.min(y, d.at[1]), w: Math.abs(x - d.at[0]), h: Math.abs(y - d.at[1]) }; app.sel = new Set([...d.keep, ...page().objects.filter((o) => { const q = bounds(o); return !o.locked && !o.hidden && q.x < b.x + b.w && q.x + q.w > b.x && q.y < b.y + b.h && q.y + q.h > b.y; }).map((o) => o.id)]); overlay(); const v = app.view; over.append(h('div', { class: 'marquee', style: `left:${b.x * v.z + v.x}px;top:${b.y * v.z + v.y}px;width:${b.w * v.z}px;height:${b.h * v.z}px` })); return; }
  if (d.kind === 'move') {
    if (!d.items.length) return; let mx = dx, my = dy; if (e.shiftKey) Math.abs(mx) > Math.abs(my) ? (my = 0) : (mx = 0); snapLines = [];
    if (!ctrl(e) && prefs.snap) { const s = snap({ x: d.box.x + mx, y: d.box.y + my, w: d.box.w, h: d.box.h }, new Set(d.items.flatMap((i) => [i.o.id, ...i.path.map((p) => p.id)]))); if (!e.shiftKey || mx) mx += s.dx; if (!e.shiftKey || my) my += s.dy; }
    for (const i of d.items) { let vx = i.along && ctrl(e) ? 0 : mx, vy = i.along && ctrl(e) ? 0 : my; for (const g of i.path) { [vx, vy] = rot(vx, vy, -(g.rot ?? 0)); if (g.flipH) vx = -vx; if (g.flipV) vy = -vy; } i.o.x = i.x + vx; i.o.y = i.y + vy; if (!d.full) { const el = elOf(i.o.id); if (el) { el.style.left = i.o.x + 'px'; el.style.top = i.o.y + 'px'; if (moves() && !d.lifted) el.classList.add('lifted'); } } }
    return d.full ? redraw() : overlay();
  }
  if (d.kind === 'rotate') { const [x, y] = toWorld(e), a = Math.atan2(y - d.w.cy, x - d.w.cx) / D - 90; let r = (((d.r0 + a - d.w.rot) % 360) + 360) % 360; const q = Math.round(r / 45) * 45; if (e.shiftKey) r = Math.round(r / 15) * 15; else if (Math.abs(r - q) < 3) r = q % 360; d.o.rot = Math.round(r * 10) / 10; follow(d.near, { off: ctrl(e) }); redraw(); tip(e, Math.round(d.o.rot) + '°'); return; }
  if (d.kind === 'line') return moveLine(e, d);
  if (d.kind === 'multi') {
    const { b, k } = d, wst = k.includes('w'), n = k.includes('n'), f = Math.max(0.05, Math.max((b.w + (wst ? -dx : dx)) / b.w, (b.h + (n ? -dy : dy)) / b.h)), ax = wst ? b.x + b.w : b.x, ay = n ? b.y + b.h : b.y, seen = new Set();
    for (const { o, s } of d.items) { putBack(o, s); const w0 = o.w, h0 = o.h, cx = ax + (o.x + w0 / 2 - ax) * f, cy = ay + (o.y + h0 / 2 - ay) * f; scaleContent(app.doc, o, f, f, { seen }); o.x = cx - o.w / 2; o.y = cy - o.h / 2; } redraw(); tip(e, Math.round(f * 100) + '%'); return;
  }
  if (d.kind === 'resize') resize(e, d);
}
/** Corners scale the object with everything in it. Sides, or a corner with Shift, only change the box. */
function resize(e, d) {
  const { k, w, o, s } = d, [mx, my] = rot(...((p) => [p[0] - d.at[0], p[1] - d.at[1]])(toWorld(e)), -w.rot); putBack(o, s); const o0 = s.o, side = k.length === 1; let nw = w.w + (k.includes('e') ? mx : k.includes('w') ? -mx : 0), nh = w.h + (k.includes('s') ? my : k.includes('n') ? -my : 0); const min = 4;
  if (app.cropping === o.id) { cropTo(o, o0, k, Math.max(min, nw), Math.max(min, nh)); nw = o.w; nh = o.h; }
  else if (side || e.shiftKey) {
    if (!ctrl(e) && prefs.snap && !w.rot) { const e1 = snapEdge(k, w, nw, nh, o.id); nw = e1.nw; nh = e1.nh; } nw = Math.max(o0.story ? Math.min(w.w, 24) : min, nw); nh = Math.max(min, nh);
    if (o.type === 'group') scaleContent(app.doc, o, nw / w.w, nh / w.h); else if (o.type === 'table') { const kx = nw / w.w, ky = nh / w.h; o.cols = o.cols.map((v) => v * kx); o.rows = o.rows.map((v) => v * ky); o.w = nw; o.h = nh; }
    else if (o.type === 'image' && side) { stretchCrop(o, o0, nw, nh); } else { o.w = nw; o.h = nh; if (o.story) growText(app.doc, o); nh = o.h; }
  } else {
    let f = Math.max((w.w + (nw - w.w)) / Math.max(1, w.w), nh / Math.max(1, w.h)); const d1 = Math.hypot(w.w, w.h), ux = ((k.includes('w') ? -1 : 1) * w.w) / d1, uy = ((k.includes('n') ? -1 : 1) * w.h) / d1; f = 1 + (mx * ux + my * uy) / d1; f = Math.max(min / Math.max(w.w, w.h), f);
    scaleContent(app.doc, o, f, f); if (o.auto) growText(app.doc, o); nw = o.w; nh = o.h;
  }
  // The opposite edge or corner stays where it was.
  const [sx, sy] = rot(((k.includes('w') ? -1 : k.includes('e') ? 1 : 0) * (nw - w.w)) / 2, ((k.includes('n') ? -1 : k.includes('s') ? 1 : o.type === 'text' && o.auto ? 1 : 0) * (nh - w.h)) / 2, w.rot), [cx, cy] = toParent(w.path, w.cx + sx, w.cy + sy); o.x = cx - nw / 2; o.y = cy - nh / 2; follow(d.near, { f: !side && !e.shiftKey ? o.w / o0.w : null, off: ctrl(e) }); redraw(); tip(e, sizeText(o.w, o.h));
}
/** Dragging a picture's side trims or reveals instead of squashing it. */
function stretchCrop(o, o0, nw, nh) {
  const [t, b, l, r] = o0.crop ?? [0, 0, 0, 0], fw = o0.w / (1 - l - r), fh = o0.h / (1 - t - b), z = Math.max(1, nw / fw, nh / fh), W = fw * z, H = fh * z, cx = ((l + (1 - r)) / 2) * W, cy = ((t + (1 - b)) / 2) * H, x = Math.min(Math.max(0, cx - nw / 2), W - nw), y = Math.min(Math.max(0, cy - nh / 2), H - nh);
  o.w = nw; o.h = nh; o.crop = [y / H, 1 - (y + nh) / H, x / W, 1 - (x + nw) / W].map((v) => Math.max(0, v));
}
function cropTo(o, o0, k, nw, nh) { const c = [...(o0.crop ?? [0, 0, 0, 0])], fw = o0.w / (1 - c[2] - c[3]), fh = o0.h / (1 - c[0] - c[1]); if (k.includes('w')) { nw = Math.min(nw, o0.w + c[2] * fw); c[2] += (o0.w - nw) / fw; } if (k.includes('e')) { nw = Math.min(nw, o0.w + c[3] * fw); c[3] += (o0.w - nw) / fw; } if (k.includes('n')) { nh = Math.min(nh, o0.h + c[0] * fh); c[0] += (o0.h - nh) / fh; } if (k.includes('s')) { nh = Math.min(nh, o0.h + c[1] * fh); c[1] += (o0.h - nh) / fh; } o.w = nw; o.h = nh; o.crop = c.map((v) => Math.max(0, v)); }
function moveLine(e, d) {
  const o = d.o, o0 = d.s.o, w = d.w, sx = o0.flipH ? -1 : 1, sy = o0.flipV ? -1 : 1, end = (s) => { const [x, y] = rot((s * sx * w.w) / 2, (s * sy * w.h) / 2, w.rot); return [w.cx + x, w.cy + y]; };
  const a = end(-1), b = end(1), m = toWorld(e), fixed = d.k === 'p1' ? b : a; if (e.shiftKey) { const l = Math.hypot(m[0] - fixed[0], m[1] - fixed[1]), t = Math.round(Math.atan2(m[1] - fixed[1], m[0] - fixed[0]) / (15 * D)) * 15 * D; m[0] = fixed[0] + l * Math.cos(t); m[1] = fixed[1] + l * Math.sin(t); }
  const p = toParent(w.path, ...(d.k === 'p1' ? m : a)), q = toParent(w.path, ...(d.k === 'p1' ? b : m)); Object.assign(o, { x: Math.min(p[0], q[0]), y: Math.min(p[1], q[1]), w: Math.abs(p[0] - q[0]), h: Math.abs(p[1] - q[1]), flipH: q[0] < p[0], flipV: q[1] < p[1], rot: 0 }); redraw();
}
function duplicateFor(d) { d.items = d.items.filter((i) => !i.along).map((i) => { const c = copyObject(i.o, app.doc, app.doc), f = find(i.o.id); f.list.splice(f.list.indexOf(i.o) + 1, 0, c); return { ...i, o: c }; }); app.sel = new Set(d.items.map((i) => i.o.id)); d.full = true; }
function tip(e, text) { let t = $('#tip'); if (!t) stage.append((t = h('div', { id: 'tip' }))); const r = stage.getBoundingClientRect(); t.textContent = text; vars(t, { left: e.clientX - r.left + 14 + 'px', top: e.clientY - r.top + 16 + 'px' }); }
function finish(e) {
  const d = drag; drag = null; app.hold = false; snapLines = []; $('#tip')?.remove(); if (!d) return;
  if (d.kind === 'pan' && d.vel && moves() && e.timeStamp - d.t < 70 && Math.hypot(...d.vel) > 0.25) glide(() => { app.view.x += d.vel[0] * 260; app.view.y += d.vel[1] * 260; place(); }, 780);
  if (!d.moved && d.prior) { app.sel = new Set(d.prior); select(d.hit, true); return; } // Ctrl+click adds to the selection or takes away
  if (d.moved && d.kind === 'move' && d.row && !d.copy && !ctrl(e)) reorder(d.row, d.items[0].o);
  if (d.moved && d.kind === 'resize') for (const { o } of d.items ?? [d]) if (isMade(o)) { emit('maker-fit', o, d.k.length === 1 ? d.text : null); redraw(); }
  if (d.moved && d.kind !== 'pan' && d.kind !== 'marquee') { for (const i of d.items ?? [{ o: d.o }]) { const f = find(i.o.id); if (f?.path.length) refit(f.path); } if (!commit()) draw(); }
  emit('select');
}
function targets(skip) {
  const xs = [], ys = [], P = app.doc.page, m = app.doc.margin; if (!P.infinite) { xs.push(0, P.w / 2, P.w, m.l, P.w - m.r); ys.push(0, P.h / 2, P.h, m.t, P.h - m.b); } if (!P.infinite && app.doc.bleed && app.showGuides) { const B = app.doc.bleed; xs.push(-B, P.w + B); ys.push(-B, P.h + B); } xs.push(...app.doc.guides.v); ys.push(...app.doc.guides.h);
  for (const o of page().objects) if (!skip.has(o.id) && !o.hidden) { const b = bounds(o); xs.push(b.x, b.x + b.w / 2, b.x + b.w); ys.push(b.y, b.y + b.h / 2, b.y + b.h); } return { xs, ys };
}
function snap(b, skip) {
  const T = 6 / app.view.z, { xs, ys } = targets(skip), best = (pts, list) => { let r = null; for (const p of pts) for (const t of list) if (Math.abs(t - p) < T && (!r || Math.abs(t - p) < Math.abs(r.d))) r = { d: t - p, at: t }; return r; };
  const x = best([b.x, b.x + b.w / 2, b.x + b.w], xs), y = best([b.y, b.y + b.h / 2, b.y + b.h], ys); snapLines = [x && { v: true, at: x.at }, y && { at: y.at }].filter(Boolean); return { dx: x?.d ?? 0, dy: y?.d ?? 0 };
}
function snapEdge(k, w, nw, nh, id) {
  const T = 6 / app.view.z, { xs, ys } = targets(new Set([id, ...w.path.map((p) => p.id)])), L = w.cx - w.w / 2, R = w.cx + w.w / 2, U = w.cy - w.h / 2, B = w.cy + w.h / 2, pick = (v, list) => list.find((t) => Math.abs(t - v) < T); snapLines = []; let t;
  if (k.includes('e') && (t = pick(L + nw, xs)) !== undefined) { nw = t - L; snapLines.push({ v: true, at: t }); } if (k.includes('w') && (t = pick(R - nw, xs)) !== undefined) { nw = R - t; snapLines.push({ v: true, at: t }); } if (k.includes('s') && (t = pick(U + nh, ys)) !== undefined) { nh = t - U; snapLines.push({ at: t }); } if (k.includes('n') && (t = pick(B - nh, ys)) !== undefined) { nh = B - t; snapLines.push({ at: t }); } return { nw, nh };
}
function wheel(e) {
  if (e.target.closest?.('#hud')) return; e.preventDefault(); const r = stage.getBoundingClientRect(), held = e.ctrlKey || e.metaKey, zoom = e.shiftKey ? held : held !== (prefs.wheel === 'zoom'), notch = Math.abs(e.deltaY) >= 60, k = e.deltaMode ? 20 : 1;
  const go = () => { if (zoom) zoomTo(app.view.z * Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * 0.004), e.clientX - r.left, e.clientY - r.top); else { app.view.x -= (e.shiftKey ? e.deltaY : e.deltaX) * k; app.view.y -= (e.shiftKey ? 0 : e.deltaY) * k; place(); } };
  if (notch && !drag) glide(go, 160); else { settleView(); go(); } // wheels turn in steps, touchpads are smooth already
}

export function edit(id, cell = null, all = false) { const o = find(id)?.o; if (!o || o.locked) return; app.editor?.stop(); if (app.entry !== null) { app.entry = null; draw(); emit('entry'); } if (!app.sel.has(id) || app.sel.size > 1) select(id); const el = elOf(id); if (!el || !(o.story || cell !== null)) return; const near = cell === null ? capture(o) : null; app.editor = new TextEditor(id, cell, el); app.editor.near = near; if (all) app.editor.selectAll(); overlay(); emit('caret'); }
function dbl(e) {
  if (app.nodes) return pointsDouble(e, stage); if (app.editor || e.target.closest('#hud')) return; const id = hit(e, true); if (!id) return; const o = find(id).o; if (o.locked) return; const made = find(id).path.find(isMade); if (made) { select(made.id); return emit('maker', made); } select(id);
  if (o.type === 'table') { const c = document.elementsFromPoint(e.clientX, e.clientY).map((x) => x.closest?.('[data-cell]')).find(Boolean); if (c) { edit(id, +c.dataset.cell); caretAt(e); } }
  else if (o.story) { edit(id); caretAt(e); } else if (o.type === 'image') { app.cropping = app.cropping === id ? null : id; emit('select-soft'); overlay(); }
  else if (o.type === 'shape' && !isLine(o)) { const s = uid('s'); app.doc.stories[s] = { paras: [{ align: 'center', runs: [{ t: '', font: 'Segoe UI', size: Math.max(6, Math.round(Math.min(o.w, o.h) / 6)), color: dark(o.fill) ? '#ffffff' : '#17181f' }] }] }; o.story = s; o.inset = [3, 3, 3, 3]; o.valign = 'middle'; draw(); edit(id); }
  else if (o.type === 'wordart') emit('wordart', o);
}
const dark = (f) => { const c = f?.color ?? f?.stops?.[0].color; if (!c) return false; const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); return r * 0.3 + g * 0.59 + b * 0.11 < 140; };
function caretAt(e) { const p = document.caretPositionFromPoint?.(e.clientX, e.clientY), r = p ? null : document.caretRangeFromPoint?.(e.clientX, e.clientY), n = p?.offsetNode ?? r?.startContainer; if (n && app.editor?.host.contains(n)) getSelection().collapse(n, p?.offset ?? r.startOffset); }

/** Adds objects to the page, selects them and records the step. */
export function insert(objs, { editText = false } = {}) { app.editor?.stop(); objs = [].concat(objs); page().objects.push(...objs); commit(); select(objs.map((o) => o.id)); if (moves() && objs.length < 30) for (const o of objs) elOf(o.id)?.animate({ opacity: [0, 1], scale: [0.9, 1] }, { duration: 260, easing: 'cubic-bezier(.34,1.45,.5,1)' }); if (editText && objs.length === 1) edit(objs[0].id, null, true); }
/** The size of a picture in pixels. Throws when it cannot be shown. */
export async function measure(data, mime) { const url = URL.createObjectURL(new Blob([data], { type: mime })), im = new Image(); im.src = url; try { await im.decode(); return { w: im.naturalWidth || 300, h: im.naturalHeight || 300 }; } catch { throw new Error('That picture could not be read.'); } finally { URL.revokeObjectURL(url); } }
/** Puts a picture in the gallery and on the page. */
export async function insertImage(data, mime, { at = null, name, credit } = {}) { return placeMedia(await addMedia(data, mime, { name, credit }), at); }
/** Export areas for a canvas without edges: what is selected, or what the window shows. */
export function selectionArea() { const u = union(selected().map((o) => { const w = worldBox(o.id); return bounds({ x: w.cx - w.w / 2, y: w.cy - w.h / 2, w: w.w, h: w.h, rot: w.rot }); })); return u; }
const free = () => selected().filter((o) => !o.locked);
/** What the size fields show: the box of one thing before it was turned, or the area around several. */
export function boxNow() { const l = free(); if (l.length !== 1) return l.length ? selectionArea() : null; const w = worldBox(l[0].id); return { x: w.cx - w.w / 2, y: w.cy - w.h / 2, w: w.w, h: w.h }; }
export function setPlace({ x, y }) {
  const l = free(), b = boxNow(); if (!b) return; const dx = x === undefined ? 0 : x - b.x, dy = y === undefined ? 0 : y - b.y; app.editor?.stop();
  keeping(l, () => { for (const o of l) { const w = worldBox(o.id), [cx, cy] = toParent(w.path, w.cx + dx, w.cy + dy); o.x = cx - o.w / 2; o.y = cy - o.h / 2; } }); for (const o of l) { const p = find(o.id)?.path; if (p?.length) refit(p); }
}
/** Gives the selection an exact size. The top left corner stays. With even, contents scale along; otherwise only the box changes, as when a side is dragged. */
export function setSize({ w: W, h: H, even = false }) {
  const l = free(), b = boxNow(); if (!b) return; app.editor?.stop(); const f = W !== undefined ? W / (b.w || 1) : H / (b.h || 1);
  if (l.length > 1) { const seen = new Set(); for (const o of l) { const w0 = o.w, h0 = o.h, cx = b.x + (o.x + w0 / 2 - b.x) * f, cy = b.y + (o.y + h0 / 2 - b.y) * f; scaleContent(app.doc, o, f, f, { seen }); o.x = cx - o.w / 2; o.y = cy - o.h / 2; if (isMade(o)) emit('maker-fit', o, null); } return; }
  const o = l[0], w = worldBox(o.id), near = isLine(o) ? null : capture(o), o0 = clone(o), text = o.chart?.text, nw = W ?? o.w, nh = H ?? o.h;
  if (even) { scaleContent(app.doc, o, f, f); if (o.auto) growText(app.doc, o); }
  else if (o.type === 'group') scaleContent(app.doc, o, nw / (o.w || 1), nh / (o.h || 1));
  else if (o.type === 'table') { const kx = nw / o.w, ky = nh / o.h; o.cols = o.cols.map((v) => v * kx); o.rows = o.rows.map((v) => v * ky); o.w = nw; o.h = nh; }
  else if (o.type === 'image' && nw > 0 && nh > 0) stretchCrop(o, o0, nw, nh);
  else { if (H !== undefined) o.auto = false; o.w = nw; o.h = nh; if (o.story) growText(app.doc, o); }
  if (isMade(o)) emit('maker-fit', o, even ? null : text);
  const [sx, sy] = rot((o.w - w.w) / 2, (o.h - w.h) / 2, w.rot), [cx, cy] = toParent(w.path, w.cx + sx, w.cy + sy); o.x = cx - o.w / 2; o.y = cy - o.h / 2; follow(near, { f: even ? f : null }); if (w.path.length) refit(w.path);
}
export function viewArea() { const v = app.view; return { x: -v.x / v.z, y: -v.y / v.z, w: stage.clientWidth / v.z, h: stage.clientHeight / v.z }; }
