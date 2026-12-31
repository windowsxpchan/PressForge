/* How things on a page belong together, read from where they are: what lies on a shape, the caption of a picture, and evenly spaced rows and columns. Nothing is stored, so it is always true of the page as it looks now. SPDX-License-Identifier: AGPL-3.0-only */
import { app, page, clone } from './state.js';
import { bounds, union, scaleContent } from './model.js';
import { growText } from './text.js';

const D = Math.PI / 180, area = (b) => b.w * b.h, isLine = (o) => o.type === 'shape' && [20, 32].includes(o.shape) && !o.custom;
const list = () => page().objects, on = () => app.prefs?.relate !== false;
const free = (o) => !o.hidden && !o.locked && !o.alone, solid = (o) => o.type !== 'text' && o.type !== 'wordart' && !isLine(o) ? true : !!(o.fill && !isLine(o));
/** Something that covers most of the page is its background, and does not take the page along. */
const backdrop = (o) => !app.doc.page.infinite && area(bounds(o)) > 0.55 * app.doc.page.w * app.doc.page.h;
const over = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

/** What goes along with `o`: [{ o, kind: 'on' | 'caption', from }], each thing once. */
export function followers(o, all = list(), given = new Set()) {
  if (!on() || !free(o) || !all.includes(o)) return []; const out = [], seen = new Set([o.id, ...given]), queue = [o];
  while (queue.length) {
    const a = queue.shift(), A = bounds(a), i = all.indexOf(a); if (backdrop(a)) continue;
    if (solid(a)) for (const c of all.slice(i + 1)) { if (seen.has(c.id) || !free(c)) continue; const B = bounds(c), size = Math.max(area(B), 1e-6); if (size < area(A) * 0.95 && (isLine(c) ? B.x >= A.x - 1 && B.y >= A.y - 1 && B.x + B.w <= A.x + A.w + 1 && B.y + B.h <= A.y + A.h + 1 : over(A, B) / size > 0.9)) { seen.add(c.id); out.push({ o: c, kind: 'on', from: a }); queue.push(c); } }
    const t = a.type === 'image' && captionOf(a, all); if (t && !seen.has(t.id)) { seen.add(t.id); out.push({ o: t, kind: 'caption', from: a }); queue.push(t); }
  }
  return out;
}
function captionOf(a, all) {
  const A = bounds(a), near = Math.min(40, Math.max(18, A.h * 0.12)); let best = null;
  for (const t of all) { if (t.type !== 'text' || t.fill || t.rot || !free(t)) continue; const gap = t.y - A.y - A.h, mid = t.x + t.w / 2; if (gap < -3 || gap > near || mid < A.x || mid > A.x + A.w || t.w > A.w * 1.25 || t.h > A.h * 0.5) continue; if (!best || t.y < best.y) best = t; }
  return best;
}

// ---- rows and columns -----------------------------------------------------------------------------
/** A thing with its caption counts as one. */
const unit = (o, all) => { const cap = o.type === 'image' && captionOf(o, all); return { o, b: union([bounds(o), ...(cap ? [bounds(cap)] : [])]), cap }; };
/** The row (`x`) or column (`y`) that `o` stands in, in order, or null. Text counts from two, other things from three with even gaps. */
export function lineUp(o, axis, all = list()) {
  if (!on() || !free(o) || o.rot || isLine(o) || !all.includes(o) || backdrop(o)) return null;
  const [p, s, q, t] = axis === 'y' ? ['y', 'h', 'x', 'w'] : ['x', 'w', 'y', 'h'], units = all.filter((c) => free(c) && !c.rot && !isLine(c) && !backdrop(c)).map((c) => unit(c, all)), caps = new Set(units.map((u) => u.cap?.id).filter(Boolean)), me = units.find((u) => u.o === o); if (!me || caps.has(o.id)) return null;
  const pool = units.filter((u) => u !== me && !caps.has(u.o.id)), level = (a, b) => [0, 0.5, 1].some((k) => Math.abs(a[q] + a[t] * k - b[q] - b[t] * k) < 2);
  const step = (from, dir) => { let best = null; for (const u of pool) { const gap = dir > 0 ? u.b[p] - from.b[p] - from.b[s] : from.b[p] - u.b[p] - u.b[s]; if (gap < -1 || gap > Math.min(60, Math.max(14, 0.6 * Math.min(from.b[s], u.b[s]))) || !level(from.b, u.b)) continue; if (!best || gap < best.gap) best = { ...u, gap }; } return best; };
  const chain = [me], gaps = []; for (let u; (u = step(chain.at(-1), 1)) && chain.length < 60;) { chain.push(u); gaps.push(u.gap); } for (let u; (u = step(chain[0], -1)) && chain.length < 60;) { chain.unshift(u); gaps.unshift(u.gap); }
  const at = chain.indexOf(me), even = (l) => l.length > 1 && Math.max(...l) - Math.min(...l) <= 2.5;
  if (even(gaps)) return { chain, at, gap: gaps.reduce((a, b) => a + b, 0) / gaps.length, axis, even: true };
  // Text above text keeps its distance, even where the gaps differ.
  if (axis === 'y' && o.type === 'text') { let n = at; while (chain[n + 1]?.o.type === 'text') n++; if (n > at) return { chain: chain.slice(at, n + 1), at: 0, gap: null, axis, even: false }; } return null;
}

// ---- keeping them together --------------------------------------------------------------------------
const put = (o, s) => { for (const k of Object.keys(o)) delete o[k]; Object.assign(o, clone(s.o)); if (s.story) app.doc.stories[o.story] = clone(s.story); };
const keep = (o) => ({ o: clone(o), story: o.story && o.frame === undefined ? clone(app.doc.stories[o.story]) : null });
/** Notes how things stand around `o` before it changes. `given` are ids that change by themselves. */
export function capture(o, given = new Set()) {
  const all = list(); if (!on() || !all.includes(o) || !free(o)) return null;
  const mine = followers(o, all, given).map((f) => ({ ...f, s: keep(f.o) })), skip = new Set([o.id, ...given, ...mine.map((f) => f.o.id)]);
  const after = (axis) => { const l = lineUp(o, axis, all); if (!l) return []; const out = new Map(); for (const u of l.chain.slice(l.at + 1)) for (const x of [u.o, ...followers(u.o, all).map((f) => f.o)]) if (!skip.has(x.id)) out.set(x.id, { o: x, x: x.x, y: x.y }); return [...out.values()]; };
  const down = after('y'), right = after('x').filter((r) => !down.some((d) => d.o === r.o)); return mine.length || down.length || right.length ? { o, a: { ...bounds(o), rot: o.rot ?? 0, bx: { x: o.x, y: o.y, w: o.w, h: o.h } }, mine, down, right } : null;
}
/** Brings everything around the captured thing along. `f` is set when it was scaled evenly with its contents. */
export function follow(c, { f = null, off = false } = {}) {
  if (!c) return []; for (const m of c.mine) put(m.o, m.s); for (const r of [...c.down, ...c.right]) { r.o.x = r.x; r.o.y = r.y; } if (off) return [];
  const was = new Map([[c.o.id, c.a.bx]]), turn = (c.o.rot ?? 0) - c.a.rot, moved = [];
  for (const m of c.mine) {
    const o = m.o, a = was.get(m.from.id), b = m.from, o0 = { x: o.x, y: o.y, w: o.w, h: o.h }; was.set(o.id, o0); moved.push(o);
    const sized = Math.abs(a.w - b.w) > 0.01 || Math.abs(a.h - b.h) > 0.01, kx = b.w / a.w, ky = b.h / a.h;
    if (m.kind === 'caption') {
      const same = Math.abs(o.w - a.w) < 3, gap = o0.y - a.y - a.h; if (same && sized) { o.w = b.w; growText(app.doc, o); } o.x = same ? b.x + (o0.x - a.x) : b.x + b.w * ((o0.x + o0.w / 2 - a.x) / a.w) - o.w / 2; o.y = b.y + b.h + gap;
    } else {
      if (f && sized) scaleContent(app.doc, o, f, f);
      else if (sized && ['text', 'shape'].includes(o.type) && !isLine(o) && !o.rot) { const l = o0.x - a.x, r = a.x + a.w - o0.x - o0.w; if (l + r < a.w * 0.5) { o.w = Math.max(8, b.w - l - r); if (o.story) growText(app.doc, o); } }
      const cx = b.x + (o0.x + o0.w / 2 - a.x) * kx, cy = b.y + (o0.y + o0.h / 2 - a.y) * ky; o.x = cx - o.w / 2; o.y = cy - o.h / 2;
    }
  }
  if (turn) { const mx = c.o.x + c.o.w / 2, my = c.o.y + c.o.h / 2, cos = Math.cos(turn * D), sin = Math.sin(turn * D); for (const m of c.mine) { const o = m.o, dx = o.x + o.w / 2 - mx, dy = o.y + o.h / 2 - my; o.x = mx + dx * cos - dy * sin - o.w / 2; o.y = my + dx * sin + dy * cos - o.h / 2; o.rot = ((((o.rot ?? 0) + turn) % 360) + 360) % 360; } return moved; }
  // When it grew or shrank, what comes after it keeps its distance, as long as that stays on the page.
  const cap = c.mine.find((m) => m.kind === 'caption' && m.from === c.o), end = (o, k, s) => o[k] + o[s], P = app.doc.page;
  for (const [l, k, s] of [[c.down, 'y', 'h'], [c.right, 'x', 'w']]) {
    if (!l.length) continue; const size0 = c.a.bx[s], grew = Math.abs(c.o[s] - size0) > 0.05 || (cap && k === 'y' && Math.abs(cap.o.h - cap.s.o.h) > 0.05); if (!grew) continue;
    const by = cap && k === 'y' ? end(cap.o, 'y', 'h') - end(cap.s.o, 'y', 'h') : end(c.o, k, s) - end(c.a.bx, k, s); if (Math.abs(by) < 0.05) continue; const last = Math.max(...l.map((r) => end(bounds(r.o), k, s)));
    if (by > 0 && !P.infinite && last <= P[s] && last + by > P[s]) continue; for (const r of l) { r.o[k] += by; moved.push(r.o); }
  }
  return moved;
}
/** Runs a change to some things and lets the rest follow. */
export function keeping(objs, change) { const ids = new Set(objs.map((o) => o.id)), caps = objs.map((o) => capture(o, ids)); change(); for (const c of caps) follow(c); }
/** Closes the gap that deleting `o` leaves in an even row or column. Call `run` after it has gone. */
export function closing(o) {
  const all = list(); if (followers(o, all).length) return null; const l = ['y', 'x'].map((k) => lineUp(o, k, all)).find((x) => x?.even); if (!l) return null;
  const k = l.axis, by = l.chain[l.at].b[k === 'y' ? 'h' : 'w'] + l.gap, rest = new Set(l.chain.slice(l.at + 1).flatMap((u) => [u.o, ...followers(u.o, all).map((f) => f.o)])); return () => { for (const r of rest) if (all.includes(r)) r[k] -= by; };
}
/** Dropping one thing of an even row onto the place of another swaps the order, with the gaps kept. `line` is from before the drag. */
export function reorder(line, o) {
  if (!line?.even) return false; const [p, s, q, t] = line.axis === 'y' ? ['y', 'h', 'x', 'w'] : ['x', 'w', 'y', 'h'], me = line.chain[line.at], b = unit(o, list()).b, mid = b[p] + b[s] / 2, first = line.chain[0].b, last = line.chain.at(-1).b;
  if (Math.abs(b[q] + b[t] / 2 - me.b[q] - me.b[t] / 2) > me.b[t] * 0.5 || mid < first[p] || mid > last[p] + last[s]) return false;
  const others = line.chain.filter((u) => u !== me); let to = others.filter((u) => u.b[p] + u.b[s] / 2 < mid).length; if (to === line.at) return false;
  const order = [...others.slice(0, to), me, ...others.slice(to)]; let at = first[p]; for (const u of order) { const now = u === me ? b : u.b, by = { [p]: at - now[p], [q]: u === me ? me.b[q] - b[q] : 0 }; for (const x of u === me ? [o, ...followers(o).map((f) => f.o)] : u.all) { x[p] += by[p]; x[q] += by[q]; } at += u.b[s] + line.gap; } return true;
}
/** The row or column for `reorder`, with everything that goes along with each part. */
export function rowOf(o) { const l = ['x', 'y'].map((k) => lineUp(o, k)).find((x) => x?.even); if (l) for (const u of l.chain) u.all = [u.o, ...followers(u.o).map((f) => f.o)]; return l ?? null; }
/** What the person can see and switch off: what `o` takes along, what takes it along, and its row. */
export function ties(o) {
  const all = list(); if (!on() || !all.includes(o) || o.locked) return null; const was = o.alone; delete o.alone; const mine = followers(o, all), owner = all.find((x) => x !== o && free(x) && followers(x, all).some((f) => f.o === o)), row = rowOf(o); if (was) o.alone = was;
  const off = []; for (const x of all) if (x !== o && x.alone) { delete x.alone; if (followers(o, all).some((f) => f.o === x)) off.push(x); x.alone = true; }
  return mine.length || owner || row || off.length || was ? { mine, owner, row, off, alone: !!was } : null;
}
