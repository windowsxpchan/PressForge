/* Works out where pages go on sheets of paper: bleed and crop marks, folded booklets, several on a sheet. Lengths are points. SPDX-License-Identifier: AGPL-3.0-only */
const mm = (v) => (v * 72) / 25.4;
export const PAPERS = { A4: [mm(210), mm(297)], Letter: [612, 792], A3: [mm(297), mm(420)], Tabloid: [792, 1224], Legal: [612, 1008], SRA3: [mm(320), mm(450)] };
/** Label sheets: columns, rows, first label from the left and top, steps to the next one, and the size of one label. */
export const LABELS = {
  5160: { name: 'Avery 5160 (30 on Letter)', paper: 'Letter', cols: 3, rows: 10, x: 13.5, y: 36, dx: 198, dy: 72, w: 189, h: 72 },
  5163: { name: 'Avery 5163 (10 on Letter)', paper: 'Letter', cols: 2, rows: 5, x: 11.25, y: 36, dx: 301.5, dy: 144, w: 288, h: 144 },
  L7160: { name: 'Avery L7160 (21 on A4)', paper: 'A4', cols: 3, rows: 7, x: mm(7.25), y: mm(15.15), dx: mm(66), dy: mm(38.1), w: mm(63.5), h: mm(38.1) },
  L7159: { name: 'Avery L7159 (24 on A4)', paper: 'A4', cols: 3, rows: 8, x: mm(7.25), y: mm(12.9), dx: mm(66), dy: mm(33.9), w: mm(63.5), h: mm(33.9) },
  L7163: { name: 'Avery L7163 (14 on A4)', paper: 'A4', cols: 2, rows: 7, x: mm(4.65), y: mm(15.15), dx: mm(101.6), dy: mm(38.1), w: mm(99.1), h: mm(38.1) },
};
const LEN = 15, NEAR = 6, ways = (paper) => { const [a, b] = PAPERS[paper] ?? paper; return [[Math.min(a, b), Math.max(a, b)], [Math.max(a, b), Math.min(a, b)]]; };
/** Marks start past the bleed, so a slightly wrong cut never leaves one on the page. */
const slug = (bleed, marks) => (marks ? Math.max(bleed + 3, NEAR) + LEN : 0);
function corners(x, y, w, h, off, folds = []) {
  const out = []; for (const X of [x, x + w]) out.push([X, y - off - LEN, X, y - off], [X, y + h + off, X, y + h + off + LEN]); for (const Y of [y, y + h]) out.push([x - off - LEN, Y, x - off, Y], [x + w + off, Y, x + w + off + LEN, Y]);
  for (const X of folds) out.push([X, y - off - LEN, X, y - off, 1], [X, y + h + off, X, y + h + off + LEN, 1]); return out;
}
/**
 * Each layout is {sheets, k, trim, duplex}. A sheet is {w, h, name, items, marks}; an item puts page `i` with its corner at x, y, sized by k,
 * and shows `b` = [left, top, right, bottom] of it beyond the edge. A mark is a line [x1, y1, x2, y2, dashed].
 */
export function single(n, { w, h, bleed = 0, marks = false }) {
  const e = Math.max(bleed, slug(bleed, marks)), b = [bleed, bleed, bleed, bleed];
  return { k: 1, trim: [e, e, w, h], bleed, sheets: Array.from({ length: n }, (_, i) => ({ w: w + 2 * e, h: h + 2 * e, name: `Page ${i + 1}`, items: [{ i, x: e, y: e, k: 1, b }], marks: marks ? corners(e, e, w, h, Math.max(bleed + 3, NEAR)) : [] })) };
}
/** The order of the pages for folding: fronts and backs of each sheet, outside first. Null is a blank page. */
export function foldOrder(n, lastOnBack = false) {
  const N = Math.max(4, Math.ceil(n / 4) * 4), list = Array.from({ length: N }, (_, i) => (i < n ? i : null)); if (lastOnBack && n > 1 && n < N) { list[n - 1] = null; list[N - 1] = n - 1; }
  const out = []; for (let s = 0; s < N / 4; s++) out.push([list[N - 1 - 2 * s], list[2 * s]], [list[2 * s + 1], list[N - 2 - 2 * s]]); return out;
}
/** paper: a name from PAPERS, or null for sheets exactly as large as two pages. sides: 'both', 'front' or 'back'. */
export function booklet(n, { w, h, bleed = 0, marks = false, paper = null, sides = 'both', lastOnBack = false }) {
  const e = Math.max(bleed, slug(bleed, marks)), edge = marks ? LEN + NEAR : 0, B2 = marks ? 2 * bleed : 0; let W = 2 * w + 2 * e, H = h + 2 * e, k = 1;
  if (paper) { const best = ways(paper).map(([a, b]) => ({ a, b, k: Math.min(1, (a - 2 * edge) / (2 * w + B2), (b - 2 * edge) / (h + B2)) })).sort((p, q) => q.k - p.k || q.a - p.a)[0]; [W, H, k] = [best.a, best.b, best.k]; }
  const x = (W - 2 * w * k) / 2, y = (H - h * k) / 2, B = bleed;
  const sheets = foldOrder(n, lastOnBack).map(([l, r], i) => ({ w: W, h: H, name: `Sheet ${(i >> 1) + 1}, ${i % 2 ? 'inside' : 'outside'}`, back: i % 2 === 1, items: [l !== null && { i: l, x, y, k, b: [B, B, 0, B] }, r !== null && { i: r, x: x + w * k, y, k, b: [0, B, B, B] }].filter(Boolean), marks: marks ? corners(x, y, 2 * w * k, h * k, Math.max(bleed * k + 3, NEAR), [x + w * k]) : [] }));
  return { k, trim: [x, y, 2 * w * k, h * k], bleed: bleed * k, duplex: sides === 'both' ? (W > H ? 'shortEdge' : 'longEdge') : null, sheets: sheets.filter((s) => sides === 'both' || s.back === (sides === 'back')) };
}
/** units: lists of pages that belong together, such as the front and back of a card. per: how many on a sheet, 0 for as many as fit at full size. */
export function several(units, { w, h, bleed = 0, marks = false, paper = 'A4', per = 0, label = null, gap = 0, fill = false }) {
  const L = LABELS[label], g = Math.max(gap, bleed || marks ? 2 * bleed : 0), m = marks ? LEN + NEAR + bleed : Math.max(14, bleed); let c;
  if (L) { const [a, b] = PAPERS[L.paper], near = Math.abs(w - L.w) < 3 && Math.abs(h - L.h) < 3, k = near ? 1 : Math.min(1, L.w / w, L.h / h); c = { a, b, cols: L.cols, rows: L.rows, k, x: L.x + (L.w - w * k) / 2, y: L.y + (L.h - h * k) / 2, dx: L.dx, dy: L.dy }; }
  else {
    const tries = [], fit = (a, b, cols, rows, k) => { const dx = w * k + g, dy = h * k + g; return { a, b, cols, rows, k, dx, dy, x: (a - cols * dx + g) / 2, y: (b - rows * dy + g) / 2 }; };
    for (const [a, b] of ways(paper)) { const cols = Math.floor((a - 2 * m + g + 0.5) / (w + g)), rows = Math.floor((b - 2 * m + g + 0.5) / (h + g)); if (!per && cols > 0 && rows > 0) tries.push(fit(a, b, cols, rows, 1)); }
    if (!tries.length) for (const [a, b] of ways(paper)) for (let cols = 1; cols <= (per || 1); cols++) if ((per || 1) % cols === 0) { const rows = (per || 1) / cols, k = Math.min(1, (a - 2 * m - g * (cols - 1)) / cols / w, (b - 2 * m - g * (rows - 1)) / rows / h); if (k > 0) tries.push(fit(a, b, cols, rows, k)); }
    c = tries.sort((p, q) => q.cols * q.rows - p.cols * p.rows || q.k - p.k)[0]; if (!c) throw new Error('These pages do not fit on that paper.');
  }
  const n = c.cols * c.rows, deep = Math.max(...units.map((u) => u.length)), sheets = [], b = Math.min(bleed, L ? Math.max(0, Math.min(c.dx - w * c.k, c.dy - h * c.k) / 2) : bleed), cuts = [];
  if (marks && !L) { const x1 = c.x, x2 = c.x + (c.cols - 1) * c.dx + w * c.k, y1 = c.y, y2 = c.y + (c.rows - 1) * c.dy + h * c.k, off = Math.max(b + 3, NEAR), X = new Set(), Y = new Set(), key = (v) => Math.round(v * 100) / 100; for (let i = 0; i < c.cols; i++) X.add(key(c.x + i * c.dx)).add(key(c.x + i * c.dx + w * c.k)); for (let i = 0; i < c.rows; i++) Y.add(key(c.y + i * c.dy)).add(key(c.y + i * c.dy + h * c.k)); for (const v of X) cuts.push([v, y1 - off - LEN, v, y1 - off], [v, y2 + off, v, y2 + off + LEN]); for (const v of Y) cuts.push([x1 - off - LEN, v, x1 - off, v], [x2 + off, v, x2 + off + LEN, v]); }
  const step = fill ? 1 : n;
  for (let at = 0; at < units.length; at += step) { for (let p = 0; p < deep; p++) {
    const here = fill ? Array(n).fill(units[at]) : units.slice(at, at + n), items = here.map((u, j) => { const col = j % c.cols, x = c.x + (p % 2 ? c.cols - 1 - col : col) * c.dx, y = c.y + Math.floor(j / c.cols) * c.dy; return u[p] === undefined ? null : { i: u[p], x, y, k: c.k, b: [b, b, b, b] }; }).filter(Boolean);
    sheets.push({ w: c.a, h: c.b, name: `Sheet ${sheets.length + 1}`, items, marks: cuts });
  }
    // An odd number of pages leaves a back empty, so the next cards start on a front again.
    if (deep > 1 && deep % 2 && at + step < units.length) sheets.push({ w: c.a, h: c.b, name: `Sheet ${sheets.length + 1}`, items: [], marks: [] }); }
  return { k: c.k, sheets, per: n, cols: c.cols, rows: c.rows, duplex: deep > 1 ? (c.a > c.b ? 'shortEdge' : 'longEdge') : null };
}
