/* Changing an outline point by point: points, curve handles, adding, deleting and simplifying. SPDX-License-Identifier: AGPL-3.0-only */
import { app, on, emit, find, commit, selected } from './state.js';
import { h, btn, slider, pop, toast } from './dom.js';
import { walk } from './model.js';
import { shapePath } from './shapes.js';
import { redraw, refit, toWorld, overlay } from './canvas.js';
import { toLines, toPath, parsePath, wear, simplify, countPoints, nearest, split, soften, svgFile, dxfFile } from './curves.js';

export const hasOutline = (o) => !!o && (o.type === 'shape' || (o.type === 'image' && !!o.custom));
export const linesOf = (o) => toLines(parsePath(shapePath(o.shape ?? 1, o.adj, o.custom, o.w, o.h).d));
const frameOf = (o) => ({ x: o.x, y: o.y, w: o.w, h: o.h, rot: o.rot, flipH: o.flipH, flipV: o.flipV }), keyOf = (o) => JSON.stringify([frameOf(o), o.custom, o.shape, o.adj]);
const D = Math.PI / 180, turn = (x, y, a) => [x * Math.cos(a * D) - y * Math.sin(a * D), x * Math.sin(a * D) + y * Math.cos(a * D)];
/** From inside a box (turned and flipped) to what is around it, and back. */
const out1 = (g, x, y) => { let dx = x - g.w / 2, dy = y - g.h / 2; if (g.flipH) dx = -dx; if (g.flipV) dy = -dy; [dx, dy] = turn(dx, dy, g.rot ?? 0); return [g.x + g.w / 2 + dx, g.y + g.h / 2 + dy]; };
const in1 = (g, x, y) => { let [dx, dy] = turn(x - g.x - g.w / 2, y - g.y - g.h / 2, -(g.rot ?? 0)); if (g.flipH) dx = -dx; if (g.flipV) dy = -dy; return [dx + g.w / 2, dy + g.h / 2]; };
const toPage = (frame, path, x, y) => [frame, ...[...path].reverse()].reduce((p, g) => out1(g, ...p), [x, y]), toLocal = (frame, path, x, y) => [...path, frame].reduce((p, g) => in1(g, ...p), [x, y]);
const moved = (lines, fn) => lines.map((l) => ({ ...l, pts: l.pts.map((p) => { const [x, y] = fn(p.x, p.y); return { ...p, x, y, a: p.a && fn(...p.a), b: p.b && fn(...p.b) }; }) }));

// ---- starting and stopping --------------------------------------------------------------------------
export function editPoints(o = selected()[0]) { if (!hasOutline(o) || o.locked) return; app.editor?.stop(); app.cropping = null; app.nodes = { id: o.id, sel: new Set() }; read(); emit('select-soft'); overlay(); }
export function stopPoints() { if (!app.nodes) return; app.nodes = null; emit('select-soft'); overlay(); }
function read() { const n = app.nodes, o = find(n.id)?.o; if (!hasOutline(o) || o.locked) return stopPoints(); const was = n.lines && countPoints(n.lines); n.frame = frameOf(o); n.lines = linesOf(o); n.key = keyOf(o); if (countPoints(n.lines) !== was) n.sel.clear(); }
/** Puts the points as they are now into the object. */
function put() { const n = app.nodes, f = find(n.id); if (!f) return; wear(f.o, n.frame, n.lines); n.key = keyOf(f.o); redraw(); }
function done() { const n = app.nodes, f = find(n.id), sel = [...n.sel]; put(); if (f?.path.length) refit(f.path); commit(); read(); if (app.nodes) { app.nodes.sel = new Set(sel.filter((k) => { const [s, i] = k.split(',').map(Number); return app.nodes.lines[s]?.pts[i]; })); emit('select-soft'); overlay(); } }
on('select', () => { if (app.nodes && !(app.sel.size === 1 && app.sel.has(app.nodes.id))) stopPoints(); }); for (const n of ['page', 'open']) on(n, stopPoints);
on('change', () => { const n = app.nodes; if (!n || n.drag) return; const o = find(n.id)?.o; if (!o) return stopPoints(); if (keyOf(o) !== n.key) { read(); overlay(); } });

// ---- drawing ------------------------------------------------------------------------------------------
const NS = 'http://www.w3.org/2000/svg', el = (t, a) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); return e; };
export function drawPoints(over) {
  const n = app.nodes, f = find(n.id); if (!f) return; const v = app.view, L = moved(n.lines, (x, y) => { const [a, b] = toPage(n.frame, f.path, x, y); return [a * v.z + v.x, b * v.z + v.y]; }), svg = el('svg', { class: 'nodes' }), r = (x) => Math.round(x * 10) / 10; n.screen = L;
  const line = toPath(L).map((s) => s[0] + s.slice(1).map(r).join(' ')).join(''); svg.append(el('path', { class: 'ln under', d: line }), el('path', { class: 'ln', d: line })); const many = countPoints(L) > 400, near = new Set(n.sel); if (n.sel.size < 12) for (const k of n.sel) { const [s, i] = k.split(',').map(Number), c = L[s]?.pts.length; if (c) { near.add(`${s},${(i + 1) % c}`); near.add(`${s},${(i - 1 + c) % c}`); } }
  if (near.size < 60) for (const k of near) { const [s, i] = k.split(',').map(Number), p = L[s]?.pts[i]; if (p) for (const c of ['a', 'b']) if (p[c]) svg.append(el('line', { x1: r(p.x), y1: r(p.y), x2: r(p[c][0]), y2: r(p[c][1]) }), el('circle', { cx: r(p[c][0]), cy: r(p[c][1]), r: 5, 'data-n': `${k},${c}` })); }
  const q = many ? 3 : 4.5; L.forEach((l, s) => l.pts.forEach((p, i) => { const k = `${s},${i}`, on = n.sel.has(k); svg.append(p.smooth ? el('circle', { cx: r(p.x), cy: r(p.y), r: q + 0.5, class: 'pt' + (on ? ' on' : ''), 'data-n': k }) : el('rect', { x: r(p.x - q), y: r(p.y - q), width: q * 2, height: q * 2, class: 'pt' + (on ? ' on' : ''), 'data-n': k })); }));
  if (n.box) { const [a, b, c, d] = n.box; svg.append(el('rect', { class: 'mq', x: Math.min(a, c), y: Math.min(b, d), width: Math.abs(c - a), height: Math.abs(d - b) })); } over.append(svg);
}

// ---- pointer ------------------------------------------------------------------------------------------
/** Takes over a press on the work area while points are being edited. */
export function pointsDown(e, stage) {
  const n = app.nodes, f = find(n.id); if (!f) { stopPoints(); return false; } const r = stage.getBoundingClientRect(), here = (ev) => [ev.clientX - r.left, ev.clientY - r.top], start = here(e), k = e.target.dataset?.n?.split(','), local = (ev) => toLocal(n.frame, f.path, ...toWorld(ev)), from = local(e), key = k && `${k[0]},${k[1]}`, was = structuredClone(n.lines); let far = false; const before = new Set(n.sel);
  if (k && !k[2]) { if (e.shiftKey) { if (n.sel.has(key)) n.sel.delete(key); else n.sel.add(key); } else if (!n.sel.has(key)) n.sel = new Set([key]); emit('select-soft'); overlay(); }
  n.drag = app.hold = true;
  const move = (ev) => {
    const now = here(ev); if (!far && Math.hypot(now[0] - start[0], now[1] - start[1]) < 3) return; far = true;
    if (!k) { n.box = [...start, ...now]; const [a, b, c, d] = n.box, x0 = Math.min(a, c), x1 = Math.max(a, c), y0 = Math.min(b, d), y1 = Math.max(b, d); n.sel = new Set(e.shiftKey ? before : []); n.screen.forEach((l, s) => l.pts.forEach((p, i) => { if (p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1) n.sel.add(`${s},${i}`); })); return overlay(); }
    const at = local(ev); let dx = at[0] - from[0], dy = at[1] - from[1]; if (ev.shiftKey && !k[2]) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; }
    n.lines = structuredClone(was); if (!k[2]) for (const q of n.sel) { const [s, i] = q.split(',').map(Number), p = n.lines[s].pts[i]; p.x += dx; p.y += dy; for (const c of ['a', 'b']) if (p[c]) p[c] = [p[c][0] + dx, p[c][1] + dy]; }
    else { const p = n.lines[k[0]].pts[k[1]], c = k[2], o = c === 'a' ? 'b' : 'a'; p[c] = [p[c][0] + dx, p[c][1] + dy]; if (ev.altKey) p.smooth = false; else if (p.smooth && p[o]) { const l = Math.hypot(p[o][0] - p.x, p[o][1] - p.y), m = Math.hypot(p[c][0] - p.x, p[c][1] - p.y); if (m > 1e-6) p[o] = [p.x - ((p[c][0] - p.x) / m) * l, p.y - ((p[c][1] - p.y) / m) * l]; } }
    put();
  };
  const up = (ev) => {
    stage.removeEventListener('pointermove', move); stage.removeEventListener('pointerup', up); stage.removeEventListener('pointercancel', up); n.drag = app.hold = false; n.box = null; if (app.nodes !== n) return;
    if (!far && !k) { const b = n.screen.flatMap((l) => l.pts), [x, y] = here(ev), m = 24, outside = x < Math.min(...b.map((p) => p.x)) - m || x > Math.max(...b.map((p) => p.x)) + m || y < Math.min(...b.map((p) => p.y)) - m || y > Math.max(...b.map((p) => p.y)) + m; if (outside && !n.sel.size) return stopPoints(); n.sel.clear(); }
    if (far && k) done(); else { emit('select-soft'); overlay(); }
  };
  stage.addEventListener('pointermove', move); stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up); return true;
}
/** Double click: a point turns from smooth to corner and back, the line gets a new point. */
export function pointsDouble(e, stage) {
  const n = app.nodes, k = e.target.dataset?.n?.split(','); if (k?.[2]) return; if (k) { n.sel = new Set([`${k[0]},${k[1]}`]); return shape(n.lines[k[0]].pts[k[1]].smooth ? 'corner' : 'smooth'); }
  const r = stage.getBoundingClientRect(), hit = nearest(n.screen, e.clientX - r.left, e.clientY - r.top); if (!hit || hit.d > 12) return; const i = split(n.lines[hit.s], hit.i, hit.t); n.sel = new Set([`${hit.s},${i}`]); done();
}
export function pointsKey(e) {
  const n = app.nodes, k = e.key.toLowerCase(), c = e.ctrlKey || e.metaKey, d = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k], stop = (f) => { e.preventDefault(); f(); return true; };
  if (k === 'escape' || k === 'enter') return stop(stopPoints); if (k === 'delete' || k === 'backspace') return stop(drop); if (c && k === 'a') return stop(() => { n.lines.forEach((l, s) => l.pts.forEach((_, i) => n.sel.add(`${s},${i}`))); emit('select-soft'); overlay(); });
  if (d && n.sel.size) return stop(() => { const s = e.shiftKey ? 10 : 1, f = find(n.id), [x0, y0] = toLocal(n.frame, f.path, 0, 0), [x1, y1] = toLocal(n.frame, f.path, d[0] * s, d[1] * s); each((p) => { p.x += x1 - x0; p.y += y1 - y0; for (const q of ['a', 'b']) if (p[q]) p[q] = [p[q][0] + x1 - x0, p[q][1] + y1 - y0]; }); done(); });
  return !!d;
}
const each = (fn) => { for (const k of app.nodes.sel) { const [s, i] = k.split(',').map(Number), l = app.nodes.lines[s]; if (l?.pts[i]) fn(l.pts[i], l, i, s); } };
function shape(how) {
  const n = app.nodes; if (!n.sel.size) return toast('Click a point first.');
  each((p, l, i) => { const c = l.pts.length; if (how === 'corner') p.smooth = false; else if (how === 'smooth') soften(l, i); else { const q = l.pts[(i + 1) % c], o = l.pts[(i - 1 + c) % c]; p.a = p.b = null; p.smooth = false; if (l.closed || i < c - 1) q.a = null; if (l.closed || i) o.b = null; if (!q.a) q.smooth = false; if (!o.b) o.smooth = false; } }); done();
}
function drop() {
  const n = app.nodes; if (!n.sel.size) return; const left = n.lines.map((l, s) => ({ ...l, pts: l.pts.filter((_, i) => !n.sel.has(`${s},${i}`)) })).filter((l) => l.pts.length > (l.closed && !l.pts.some((p) => p.a || p.b) ? 2 : 1)); if (!left.length) return toast('That would delete the whole shape. Choose Done, then delete it.'); n.lines = left; n.sel.clear(); done();
}

// ---- simplify --------------------------------------------------------------------------------------------
/** A slider that takes points away and calms the line. It always starts from the outline as it was, so sliding back brings everything back. */
export function simplifyPanel(objs) {
  const list = [...walk(objs)].filter((o) => hasOutline(o) && !o.locked).map((o) => ({ id: o.id, frame: frameOf(o), lines: linesOf(o), keep: { ...frameOf(o), custom: o.custom, shape: o.shape, adj: o.adj } })), n0 = list.reduce((n, i) => n + countPoints(i.lines), 0), note = h('p', { class: 'note', role: 'status' }, `${n0.toLocaleString()} points`); let v = 0, round = false, wait = 0;
  const go = () => { wait = 0; let n = 0; for (const i of list) { const o = find(i.id)?.o; if (!o) continue; if (!v) { for (const [k, x] of Object.entries(i.keep)) if (x === undefined) delete o[k]; else o[k] = x; n += countPoints(i.lines); continue; } const l = simplify(i.lines, v, { round }); n += countPoints(l); wear(o, i.frame, l); } note.textContent = v ? `${n0.toLocaleString()} points, now ${n.toLocaleString()}` : `${n0.toLocaleString()} points`; if (app.nodes) { read(); app.nodes?.sel.clear(); } emit('redraw'); };
  const soon = () => { wait ||= requestAnimationFrame(go); }, end = () => { if (wait) { cancelAnimationFrame(wait); go(); } for (const i of list) { const f = find(i.id); if (f?.path.length) refit(f.path); } commit(); };
  return h('div', { class: 'stack simplify' }, slider('Simplify', 0, 0, 100, 1, (x) => { v = x; soon(); }, end), h('label', { class: 'check' }, h('input', { type: 'checkbox', onchange: (e) => { round = e.target.checked; if (v) { go(); end(); } } }), 'Round off sharp corners'), note);
}
/** The bar above the page while points are edited. */
export function pointTools() {
  const n = app.nodes, some = n.sel.size > 0, only = n.sel.size === 1 ? n.lines[+[...n.sel][0].split(',')[0]]?.pts[+[...n.sel][0].split(',')[1]] : null, T = (t, note, run, o = {}) => { const b = btn(null, note, run, { text: t, class: 'txt', ...o }); if (o.off) b.disabled = true; return b; };
  return [h('span', { class: 'hint' }, some ? `${n.sel.size === 1 ? '1 point' : n.sel.size.toLocaleString() + ' points'} selected` : 'Drag a point, or double-click the line to add one'), h('span', { class: 'sep' }), T('Smooth', 'Curve through this point', () => shape('smooth'), { off: !some, on: !!only?.smooth }), T('Corner', 'Move each handle on its own', () => shape('corner'), { off: !some, on: !!only && !only.smooth }), T('Straight', 'Straight lines on both sides', () => shape('straight'), { off: !some }), btn('trash', 'Delete points (Del)', drop), h('span', { class: 'sep' }), T('Simplify', 'Fewer points and calmer lines', (e) => pop(e.currentTarget, simplifyPanel([find(n.id).o]))), h('button', { type: 'button', class: 'primary small', onclick: stopPoints }, 'Done')];
}

// ---- for cutting machines and other programs ---------------------------------------------------------------
/** Outlines of the given objects in page points, or null when there are none. */
export function outlineFile(objs, kind) {
  const items = [], go = (o, path) => { if (o.hidden) return; if (o.children) return o.children.forEach((c) => go(c, [...path, o])); if (!hasOutline(o)) return; const c = o.fill?.color ?? o.fill?.stops?.[0].color; items.push({ lines: moved(linesOf(o), (x, y) => toPage(o, path, x, y)), fill: shapePath(o.shape ?? 1, o.adj, o.custom, o.w, o.h).open ? null : c, stroke: o.line?.color ?? (c ? null : '#000000'), width: o.line?.w ?? 1 }); };
  for (const o of objs) go(o, find(o.id)?.path ?? []); if (!items.length) return null; let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const i of items) for (const s of toPath(i.lines)) for (let k = 1; k < s.length; k += 2) { a = Math.min(a, s[k]); c = Math.max(c, s[k]); b = Math.min(b, s[k + 1]); d = Math.max(d, s[k + 1]); }
  const m = kind === 'svg' ? Math.max(...items.map((i) => (i.stroke ? i.width : 0))) : 0, box = { x: a - m, y: b - m, w: Math.max(c - a, 0.1) + 2 * m, h: Math.max(d - b, 0.1) + 2 * m }; return new TextEncoder().encode(kind === 'svg' ? svgFile(items, box) : dxfFile(items, box));
}
