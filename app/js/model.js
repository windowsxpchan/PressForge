/* PressForge document model: creation, traversal and scaling. All lengths are points. SPDX-License-Identifier: AGPL-3.0-only */
export const UNITS = { mm: 72 / 25.4, cm: 72 / 2.54, in: 72, pt: 1, px: 0.75 };
const mm = (v) => v * UNITS.mm;
export const SIZES = [
  ['Print', [['A4', mm(210), mm(297), '210 × 297 mm'], ['A3', mm(297), mm(420), '297 × 420 mm'], ['A5', mm(148), mm(210), '148 × 210 mm'], ['Letter', 612, 792, '8.5 × 11 in'], ['Legal', 612, 1008, '8.5 × 14 in'], ['Tabloid', 792, 1224, '11 × 17 in']]],
  ['Publications', [['Tri-fold brochure', mm(297), mm(210), '297 × 210 mm'], ['Business card', 252, 144, '3.5 × 2 in'], ['Postcard', 432, 288, '6 × 4 in'], ['Invitation', 360, 504, '5 × 7 in'], ['Poster', 1296, 1728, '18 × 24 in'], ['Banner', 1728, 576, '24 × 8 in']]],
  ['Screen', [['Presentation', 1440, 810, '1920 × 1080 px'], ['Social post', 810, 810, '1080 × 1080 px'], ['Story', 810, 1440, '1080 × 1920 px'], ['Web banner', 900, 300, '1200 × 400 px']]],
];
export const PALETTE = ['#17181f', '#ffffff', '#cf3816', '#ffc53d', '#2f5fd0', '#8ecae6', '#fff1e6', '#5f616d'];

let n = 0;
export const uid = (p = 'o') => p + Date.now().toString(36) + (n++).toString(36) + Math.random().toString(36).slice(2, 5);
export const clone = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));

export function newDoc({ w, h, infinite = false, title = 'Untitled design' }) {
  const m = infinite ? 0 : Math.min(36, Math.min(w, h) * 0.06);
  return { app: 'pressforge', version: 1, id: uid('d'), title, page: { w, h, ...(infinite && { infinite: true }) }, margin: { l: m, t: m, r: m, b: m }, palette: [...PALETTE], pages: [newPage()], masters: [], stories: {}, images: {}, guides: { h: [], v: [] }, revisions: [] };
}
export const newPage = (master = null) => ({ id: uid('pg'), master, bg: null, objects: [] });
export const run = (t, s = {}) => ({ t, font: 'Segoe UI', size: 14, color: '#17181f', ...s });
export const para = (t, s = {}, p = {}) => ({ align: 'left', ...p, runs: [run(t, s)] });

export function newText(doc, paras, box, extra = {}) {
  const id = uid('s'); doc.stories[id] = { paras };
  return { id: uid(), type: 'text', rot: 0, shape: 1, fill: null, line: null, story: id, inset: [3, 3, 3, 3], valign: 'top', auto: true, ...box, ...extra };
}
export const newShape = (shape, box, extra = {}) => ({ id: uid(), type: 'shape', rot: 0, shape, fill: { type: 'solid', color: '#cf3816', alpha: 1 }, line: null, ...box, ...extra });
export function newTable(rows, cols, box) {
  const cells = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) cells.push({ r, c, rs: 1, cs: 1, paras: [para('', { size: 11 })], ...(r === 0 && { fill: '#fff1e6' }) });
  return { id: uid(), type: 'table', rot: 0, shape: 1, fill: null, line: null, grid: { color: '#8a8c98', w: 0.75 }, cols: Array(cols).fill(box.w / cols), rows: Array(rows).fill(box.h / rows), cells, ...box };
}

export function* walk(objects) { for (const o of objects) { yield o; if (o.children) yield* walk(o.children); } }
export const allPages = (doc) => [...doc.masters, ...doc.pages];
export const framesOf = (doc, story) => allPages(doc).flatMap((p) => [...walk(p.objects)]).filter((o) => o.story === story).sort((a, b) => (a.frame ?? 0) - (b.frame ?? 0));

/** Copies an object, giving it (and its text) new identities. */
export function copyObject(o, from, to) {
  const c = clone(o);
  for (const x of walk([c])) {
    x.id = uid(); delete x.pub; delete x.frame;
    if (x.story) { const id = uid('s'); to.stories[id] = { paras: stripPub(clone(from.stories[x.story]?.paras ?? [para('')])) }; x.story = id; }
    if (x.cells) x.cells.forEach((k) => stripPub(k.paras));
  }
  return c;
}
export const stripPub = (paras) => { for (const p of paras) { delete p.k; p.runs.forEach((r) => delete r.k); } return paras; };

const r2 = (v) => Math.round(v * 100) / 100;
export function scaleParas(paras, k) {
  for (const p of paras) {
    for (const f of ['before', 'after', 'first', 'left', 'right']) if (p[f]) p[f] *= k;
    if (p.leading?.pt) p.leading = { pt: p.leading.pt * k };
    if (p.tabs) p.tabs = p.tabs.map((t) => t * k);
    for (const r of p.runs) r.size = Math.max(0.5, r2(r.size * k));
  }
}
/**
 * Scales an object's size and everything inside it (text, strokes, insets, children, table tracks).
 * kx and ky may differ; type and strokes follow the smaller of the two so nothing outgrows its box.
 */
export function scaleContent(doc, o, kx, ky, opts = {}) {
  const k = Math.min(kx, ky);
  o.w *= kx; o.h *= ky;
  if (o.line) o.line.w *= k;
  if (o.grid) o.grid.w *= k;
  o.sides?.forEach((s) => s && (s.w *= k));
  if (o.art) o.art.w *= k;
  if (o.shadow) { o.shadow.x *= k; o.shadow.y *= k; if (o.shadow.blur) o.shadow.blur *= k; }
  if (o.inset) o.inset = o.inset.map((v) => v * k);
  if (o.gap) o.gap *= k;
  if (o.cols && o.type === 'table') { o.cols = o.cols.map((v) => v * kx); o.rows = o.rows.map((v) => v * ky); o.cells.forEach((c) => scaleParas(c.paras, k)); }
  if (o.story && doc.stories[o.story] && !opts.seen?.has(o.story)) { opts.seen?.add(o.story); if (opts.seen || framesOf(doc, o.story).length < 2) scaleParas(doc.stories[o.story].paras, k); }
  o.children?.forEach((c) => { c.x *= kx; c.y *= ky; scaleContent(doc, c, kx, ky, opts); });
}
/** Changes the page size. mode: 'fit' scales everything and centres it, 'keep' leaves sizes alone. */
export function resizePage(doc, w, h, mode = 'fit') {
  const k = Math.min(w / doc.page.w, h / doc.page.h), dx = (w - doc.page.w * k) / 2, dy = (h - doc.page.h * k) / 2, seen = new Set();
  if (mode === 'fit') {
    for (const p of allPages(doc)) for (const o of p.objects) {
      // Full-bleed backgrounds keep covering the page.
      const bleed = !o.rot && o.x <= 1 && o.y <= 1 && o.x + o.w >= doc.page.w - 1 && o.y + o.h >= doc.page.h - 1 && o.type === 'shape';
      if (bleed) { Object.assign(o, { x: 0, y: 0, w, h }); continue; }
      o.x = o.x * k + dx; o.y = o.y * k + dy; scaleContent(doc, o, k, k, { seen });
    }
    for (const s of ['l', 't', 'r', 'b']) doc.margin[s] *= k;
  } else for (const p of allPages(doc)) for (const o of p.objects) { o.x += (w - doc.page.w) / 2; o.y += (h - doc.page.h) / 2; }
  doc.page.w = w; doc.page.h = h;
}

/** Axis-aligned bounds of an object in its parent's space, rotation included. */
export function bounds(o) {
  if (!o.rot) return { x: o.x, y: o.y, w: o.w, h: o.h };
  const a = (o.rot * Math.PI) / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)), w = o.w * c + o.h * s, h = o.w * s + o.h * c;
  return { x: o.x + (o.w - w) / 2, y: o.y + (o.h - h) / 2, w, h };
}
export function union(list) {
  if (!list.length) return null;
  const x = Math.min(...list.map((b) => b.x)), y = Math.min(...list.map((b) => b.y));
  return { x, y, w: Math.max(...list.map((b) => b.x + b.w)) - x, h: Math.max(...list.map((b) => b.y + b.h)) - y };
}
export function group(objs) {
  const b = union(objs.map(bounds)), children = objs.map((o) => ({ ...o, x: o.x - b.x, y: o.y - b.y }));
  return { id: uid(), type: 'group', rot: 0, ...b, children };
}
/** Children of a group placed back on the page, keeping their look under the group's rotation and flips. */
export function ungroup(g) {
  const a = ((g.rot ?? 0) * Math.PI) / 180, cx = g.x + g.w / 2, cy = g.y + g.h / 2;
  return g.children.map((c) => {
    const o = clone(c); let dx = c.x + c.w / 2 - g.w / 2, dy = c.y + c.h / 2 - g.h / 2, rot = c.rot ?? 0;
    if (g.flipH) { dx = -dx; o.flipH = !o.flipH; rot = -rot; }
    if (g.flipV) { dy = -dy; o.flipV = !o.flipV; rot = -rot; }
    o.x = cx + dx * Math.cos(a) - dy * Math.sin(a) - c.w / 2; o.y = cy + dx * Math.sin(a) + dy * Math.cos(a) - c.h / 2;
    o.rot = (((rot + (g.rot ?? 0)) % 360) + 360) % 360; return o;
  });
}
export const plain = (paras) => paras.map((p) => p.runs.map((r) => r.t).join('')).join('\n');
export function nameOf(doc, o) {
  if (o.name) return o.name;
  if (o.story) { const t = plain(doc.stories[o.story]?.paras ?? []).replace(/\s+/g, ' ').trim(); if (t) return t.slice(0, 40); }
  return { text: 'Text box', image: 'Picture', table: 'Table', group: `Group of ${o.children?.length}`, wordart: o.wordArt?.text ?? 'WordArt' }[o.type] ?? ([20, 32].includes(o.shape) ? 'Line' : 'Shape');
}
