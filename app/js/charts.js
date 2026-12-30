/* Charts drawn from numbers as ordinary shapes and words. The numbers stay with the chart, so it can be changed later. SPDX-License-Identifier: AGPL-3.0-only */
import { uid, newShape, newText, run } from './model.js';
import { custom, boxOf } from './curves.js';
import { nice } from './ppt/chart.js';

export const CHARTS = { columns: 'Columns', bars: 'Bars', stack: 'Stacked', lines: 'Lines', area: 'Area', pie: 'Pie', ring: 'Ring' };
export const isRound = (k) => k === 'pie' || k === 'ring';
/** Told apart by people who see colours differently, in this order. */
export const CLEAR = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];
export const MOST = { cats: 40, series: 8 };

let pen; export function textWide(t, font, size, bold = false) { pen ??= document.createElement('canvas').getContext('2d'); pen.font = `${bold ? '700 ' : ''}100px "${font.replace(/["\\]/g, '')}"`; return (pen.measureText(t).width * size) / 100; }
/** A number as people type it: 1,234.50 or 1.234,50, with a currency or percent sign around it. Null when it is none. */
export function numberOf(t) {
  let s = String(t ?? '').replace(/[\s\u00a0'\u2019]/g, '').replace(/\u2212/g, '-'); const m = /^(\(|-)?([A-Z]{3}|[^\w.,()-]{0,3})(-)?([\d.,]+)([%\u00b0\u00b2\u20ac$\u00a3a-zA-Z]{0,4})\)?$/.exec(s), neg = !!(m?.[1] || m?.[3]); if (!m || !/\d/.test(m[4])) return null; s = m[4];
  const c = s.lastIndexOf(','), d = s.lastIndexOf('.'); if (c >= 0 && d >= 0) s = c > d ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, ''); else if (c >= 0) s = /^[1-9]\d{0,2}(,\d{3})+$/.test(s) ? s.replace(/,/g, '') : s.replace(',', '.'); else if ((s.match(/\./g) ?? []).length > 1) s = s.replace(/\./g, '');
  const v = Number(s); return Number.isFinite(v) ? (neg ? -Math.abs(v) : v) : null;
}
export const showNumber = (c, v) => (v < 0 ? '-' : '') + (c.pre ?? '') + Math.abs(+v.toPrecision(12)).toLocaleString('en-GB', { maximumFractionDigits: 2 }) + (c.post ?? '');
/** Rows of a list or worksheet as a chart's numbers. The first row and column are names unless they are numbers. */
export function fromRows(rows) {
  rows = rows.map((r) => r.map((x) => String(x ?? '').trim())).filter((r) => r.some(Boolean)); if (!rows.length) throw new Error('There is nothing in that list.');
  const wide = Math.max(...rows.map((r) => r.length)), years = rows.length > 1 && rows.slice(1).every((r) => /^(19|20)\d\d$/.test(r[0])), num = (x) => numberOf(x) !== null && !/[a-z]{3,}/i.test(x), named = wide > 1 && rows.some((r) => r[0] && !num(r[0])) || (wide > 1 && (!rows[0][0] || years)), from = named ? 1 : 0, head = rows.length > 1 && rows[0].slice(from).some((x) => x && (!num(x) || (years && !rows[0][0]))), body = head ? rows.slice(1) : rows;
  const use = Array.from({ length: wide - from }, (_, i) => i + from).filter((i) => body.some((r) => numberOf(r[i]) !== null)); if (!use.length) throw new Error('No numbers were found in that list.');
  return { cats: body.slice(0, MOST.cats).map((r, i) => (named ? r[0] ?? '' : String(i + 1))), series: use.slice(0, MOST.series).map((i, k) => ({ name: (head && rows[0][i]) || `Series ${k + 1}`, v: body.slice(0, MOST.cats).map((r) => numberOf(r[i])) })), cut: body.length > MOST.cats || use.length > MOST.series };
}

const mix = (c, k) => '#' + [1, 3, 5].map((i) => { const v = parseInt(c.slice(i, i + 2), 16); return Math.round(v + (255 - v) * k).toString(16).padStart(2, '0'); }).join('');
/** The colour of a series or slice. Past the last one, lighter steps follow instead of the same colours again. */
export const colorAt = (c, i) => { const l = c.colors?.length ? c.colors : CLEAR, t = Math.floor(i / l.length); return t ? mix(l[i % l.length], Math.min(0.75, t * 0.35)) : l[i]; };

/** The shapes and words of a chart of a size. Adds the words to the design's stories. */
export function chartKids(doc, c, w, h) {
  if (c.card) { const p = Math.min(c.text * 1.2, Math.min(w, h) * 0.08), kids = chartKids(doc, { ...c, card: null, back: c.card }, w - p * 2, h - p * 2); for (const k of kids) { k.x += p; k.y += p; } return [newShape(1, { x: 0, y: 0, w, h }, { fill: { type: 'solid', color: c.card, alpha: 1 }, name: 'Card' }), ...kids]; }
  const out = [], fs = c.text, F = c.font, ink = c.ink ?? '#191919', soft = c.soft ?? '#666666', rule = c.rule ?? '#d9dde2', round = isRound(c.kind), S = round ? c.series.slice(0, 1) : c.series, n = c.cats.length, LH = 1.36;
  const words = (t, x, y, ww, o = {}) => { const size = o.size ?? fs, lines = o.lines ?? 1; out.push(newText(doc, [{ align: o.align ?? 'left', runs: [run(t, { font: F, size: Math.max(0.5, size), color: o.color ?? ink, ...(o.b && { b: true }) })] }], { x, y, w: Math.max(1, ww), h: size * LH * lines }, { inset: [0, 0, 0, 0], valign: o.valign ?? 'middle', auto: false })); };
  const rect = (x, y, ww, hh, color, name) => { if (ww > 0.01 && hh > 0.01) out.push(newShape(1, { x, y, w: ww, h: hh }, { fill: { type: 'solid', color, alpha: 1 }, ...(name && { name }) })); }, solid = (color, alpha = 1) => ({ type: 'solid', color, alpha });
  const free = (p, extra) => { const b = boxOf(p); b.w = Math.max(b.w, 0.01); b.h = Math.max(b.h, 0.01); out.push(newShape(0, b, { custom: custom(p, b), fill: null, ...extra })); };
  const wide = (t, s = fs, b) => textWide(t, F, s, b) * 1.03 + 1, line = Math.max(0.35, fs / 22);
  let top = 0; if (c.title) { let s = fs * 1.5; const l = Math.min(3, Math.ceil(wide(c.title, s, true) / w)); words(c.title, 0, 0, w, { size: s, b: true, lines: l }); top = s * LH * l + fs * 0.5; }

  // ---- key: colour and name of every series or slice ----
  const key = (list, x, y, ww) => { let cx = x, cy = y; const box = fs * 0.72; for (const [t, color] of list) { const tw = Math.min(wide(t), ww - box - fs * 0.45); if (cx > x && cx + box + fs * 0.45 + tw > x + ww) { cx = x; cy += fs * LH * 1.12; } rect(cx, cy + (fs * LH - box) / 2, box, box, color, 'Key'); words(t, cx + box + fs * 0.45, cy, tw, { color: soft }); cx += box + fs * 0.45 + tw + fs * 1.2; } return cy + fs * LH; };

  if (round) {
    const v = c.cats.map((_, i) => Math.max(0, S[0]?.v[i] ?? 0)), sum = v.reduce((a, b) => a + b, 0), names = c.cats.map((t, i) => [`${t}${t && c.values ? '  ' : ''}${c.values ? (c.percent !== false ? (sum ? Math.round((v[i] / sum) * 1000) / 10 : 0) + '%' : showNumber(c, v[i])) : ''}`, colorAt(c, i)]).filter((_, i) => v[i] > 0), side = w > (h - top) * 1.25;
    const keyW = side ? Math.min(w * 0.5, Math.max(1, ...names.map((x) => wide(x[0]))) + fs * 1.2) : w, keyH = side ? 0 : (() => { const at = out.length, e = key(names, 0, 0, w); for (const o of out.splice(at)) if (o.story) delete doc.stories[o.story]; return e + fs * 0.7; })();
    const d = Math.max(4, Math.min(side ? w - keyW - fs * 1.4 : w, h - top - keyH)), r = d / 2, cx = side ? r + (w - keyW - fs * 1.4 - d) / 2 : w / 2, cy = top + r + (side ? (h - top - d) / 2 : Math.max(0, h - top - keyH - d) / 2), inner = c.kind === 'ring' ? r * 0.6 : 0; let a = -Math.PI / 2; const gap = v.filter((x) => x > 0).length > 1 ? { color: c.back ?? '#ffffff', w: Math.max(0.5, d / 130), join: 'round' } : null;
    v.forEach((x, i) => { if (!x || !sum) return; const b = a + (x / sum) * 2 * Math.PI, P = (R, t) => [cx + R * Math.cos(t), cy + R * Math.sin(t)], arc = (R, s, e) => { const k = Math.max(1, Math.ceil(Math.abs(e - s) / (Math.PI / 4))), q = (e - s) / k, m = (4 / 3) * Math.tan(q / 4); return Array.from({ length: k }, (_, j) => { const t = s + q * j, u = t + q, [x0, y0] = P(R, t), [x1, y1] = P(R, u); return ['C', x0 - m * R * Math.sin(t), y0 + m * R * Math.cos(t), x1 + m * R * Math.sin(u), y1 - m * R * Math.cos(u), x1, y1]; }); };
      const whole = x === sum, p = whole ? [['M', ...P(r, a)], ...arc(r, a, b), ['Z'], ...(inner ? [['M', ...P(inner, a)], ...arc(inner, a, b), ['Z']] : [])] : [['M', ...(inner ? P(inner, a) : [cx, cy])], ['L', ...P(r, a)], ...arc(r, a, b), ...(inner ? [['L', ...P(inner, b)], ...arc(inner, b, a)] : []), ['Z']]; free(p, { fill: solid(colorAt(c, i)), line: gap, name: c.cats[i] || 'Slice' }); a = b; });
    if (side) { const lh = Math.min(fs * LH * 1.25, (h - top) / Math.max(1, names.length)), y0 = top + (h - top - lh * names.length) / 2, x0 = w - keyW; names.forEach(([t, color], i) => { const b = fs * 0.72; rect(x0, y0 + lh * i + (lh - b) / 2, b, b, color, 'Key'); words(t, x0 + b + fs * 0.45, y0 + lh * i + (lh - fs * LH) / 2, keyW - b - fs * 0.45, { color: soft }); }); } else key(names, 0, h - keyH + fs * 0.7, w);
    return out;
  }

  if (S.length > 1) top = key(S.map((s, i) => [s.name, colorAt(c, i)]), 0, top, w) + fs * 0.6;
  const vals = S.flatMap((s) => s.v.filter((x) => x !== null)), stacked = c.kind === 'stack', sums = stacked ? c.cats.flatMap((_, i) => [S.reduce((a, s) => a + Math.max(0, s.v[i] ?? 0), 0), S.reduce((a, s) => a + Math.min(0, s.v[i] ?? 0), 0)]) : vals, one = S.length === 1, bar = c.kind === 'bars', drawn = c.kind === 'lines' || c.kind === 'area';
  let lo = Math.min(0, ...sums), hi = Math.max(0, ...sums); if (c.kind === 'lines' && lo === 0 && vals.length > 1) { const m = Math.min(...vals); if (m > 0 && hi - m < hi * 0.3) lo = m; } if (c.kind === 'lines' && hi === 0 && vals.length > 1) { const m = Math.max(...vals); if (m < 0 && m - lo < -lo * 0.3) hi = m; } if (lo === hi) hi = lo + 1;
  const every = c.values && (one || !drawn), axis = !(c.values && one), most = Math.max(2, Math.min(6, Math.floor((bar ? w / (fs * 6) : (h - top) / (fs * 2.6))))), step = nice(hi - lo, most); lo = Math.floor(lo / step + 1e-9) * step; hi = Math.ceil(hi / step - 1e-9) * step; const ticks = []; for (let i = 0; i <= Math.round((hi - lo) / step); i++) ticks.push(+(lo + i * step).toPrecision(12));
  const say = (v) => showNumber(c, v), tickW = axis ? Math.max(...ticks.map((t) => wide(say(t)))) : 0, valueSize = fs * 0.92;

  if (bar) {
    const names = Math.min(w * 0.4, Math.max(1, ...c.cats.map((t) => wide(t)))), left = names + fs * 0.7, tip = every ? Math.max(0, ...vals.map((v) => wide(say(v), valueSize))) + fs * 0.4 : axis ? tickW / 2 : 0, neg = lo < 0 && every ? tip : 0, x0 = left + neg, W = Math.max(4, w - x0 - tip), bottom = h - (axis ? fs * LH + fs * 0.3 : 0), X = (v) => x0 + ((v - lo) / (hi - lo)) * W, slot = (bottom - top) / Math.max(1, n), thick = (slot * (one ? 0.62 : 0.78)) / S.length;
    if (axis) for (const t of ticks) { rect(X(t) - line / 2, top, line, bottom - top, t === 0 ? soft : rule, 'Grid'); words(say(t), X(t) - tickW / 2, bottom + fs * 0.3, tickW, { align: 'center', color: soft }); } else rect(X(0) - line / 2, top, line, bottom - top, soft, 'Axis');
    c.cats.forEach((t, i) => { const y = top + slot * i, l = wide(t) > names && slot > fs * LH * 2 ? 2 : 1; words(t, 0, y + (slot - fs * LH * l) / 2, names, { align: 'right', lines: l });
      S.forEach((s, k) => { const v = s.v[i]; if (v === null || v === undefined) return; const y1 = y + (slot - thick * S.length) / 2 + thick * k, g = S.length > 1 ? thick * 0.06 : 0; rect(Math.min(X(0), X(v)), y1 + g, Math.abs(X(v) - X(0)), thick - g * 2, colorAt(c, k), `${s.name}: ${t}`); if (every && thick > valueSize * 0.7) { const tw = wide(say(v), valueSize); words(say(v), v < 0 ? X(v) - tw - fs * 0.35 : X(v) + fs * 0.35, y1 + (thick - valueSize * LH) / 2, tw, { size: valueSize, color: soft }); } }); });
    return out;
  }
  const lastW = drawn && c.values && !one ? Math.max(...S.map((s) => wide(say(s.v.findLast((x) => x !== null) ?? 0), valueSize))) + fs * 0.4 : 0, x0 = tickW ? tickW + fs * 0.6 : 0, W = Math.max(4, w - x0 - lastW), slot = W / Math.max(1, n);
  // Names under the columns: smaller first, then on two lines, then only some of them.
  let cs = fs; const word = (s) => Math.max(1, ...c.cats.map((t) => Math.max(...t.split(/\s+/).map((x) => wide(x, s))))); while (word(cs) > slot * 0.98 && cs > fs * 0.68) cs *= 0.95; const skip = Math.max(1, Math.ceil(word(cs) / (slot * 0.98))), two = c.cats.some((t) => wide(t, cs) > slot * skip * 0.98) ? 2 : 1;
  const head = every ? valueSize * LH : axis ? fs * 0.5 : 0, foot = every && lo < 0 && !drawn ? valueSize * LH : 0, bottom = h - cs * LH * two - fs * 0.35, y0 = top + head, H = Math.max(4, bottom - foot - y0), Y = (v) => y0 + ((hi - v) / (hi - lo)) * H;
  if (axis) for (const t of ticks) { rect(x0, Y(t) - line / 2, W, line, t === 0 ? soft : rule, 'Grid'); words(say(t), 0, Y(t) - (fs * LH) / 2, tickW, { align: 'right', color: soft }); } else rect(x0, Y(lo > 0 ? lo : Math.min(0, hi)) - line / 2, W, line, soft, 'Axis');
  c.cats.forEach((t, i) => { if (i % skip === 0 && t) words(t, x0 + slot * i - (slot * (skip - 1)) / 2, bottom + fs * 0.35, slot * skip, { align: 'center', size: cs, lines: two, valign: 'top', color: soft }); });
  if (drawn) {
    const px = (i) => x0 + slot * (i + 0.5), runs = (s) => { const l = [[]]; s.v.slice(0, n).forEach((v, i) => { if (v === null || v === undefined) l.push([]); else l.at(-1).push([px(i), Y(v), v]); }); return l.filter((r) => r.length); }, base = Y(lo > 0 ? lo : hi < 0 ? hi : 0);
    if (c.kind === 'area') S.forEach((s, k) => runs(s).forEach((r) => r.length > 1 && free([['M', r[0][0], base], ...r.map((p) => ['L', p[0], p[1]]), ['L', r.at(-1)[0], base], ['Z']], { fill: solid(colorAt(c, k), one ? 0.28 : 0.16), name: s.name })));
    S.forEach((s, k) => { for (const r of runs(s)) if (r.length > 1) free(r.map((p, i) => [i ? 'L' : 'M', p[0], p[1]]), { line: { color: colorAt(c, k), w: Math.max(0.75, fs * 0.2), join: 'round', cap: 'round' }, name: s.name }); });
    const dot = fs * 0.62, few = slot > dot * 1.6; S.forEach((s, k) => runs(s).flat().forEach(([x, y, v], i, l) => { if (few || l.length === 1) out.push(newShape(3, { x: x - dot / 2, y: y - dot / 2, w: dot, h: dot }, { fill: solid(colorAt(c, k)), name: 'Point' })); if (every) { const tw = Math.max(slot, wide(say(v), valueSize)); if (wide(say(v), valueSize) < slot || i % Math.ceil(wide(say(v), valueSize) / slot) === 0) words(say(v), x - tw / 2, y - dot * 0.6 - valueSize * LH, tw, { align: 'center', size: valueSize, color: soft }); } }));
    if (lastW) { const ends = S.map((s) => runs(s).flat().at(-1)).filter(Boolean).sort((a, b) => a[1] - b[1]); let y = -1e9; for (const [x, yy, v] of ends) { y = Math.max(yy - (valueSize * LH) / 2, y); words(say(v), x + dot * 0.9, y, lastW + slot / 2, { size: valueSize, color: soft }); y += valueSize * LH * 0.95; } }
    return out;
  }
  const thick = (slot * (one || stacked ? 0.62 : 0.78)) / (stacked ? 1 : S.length), roomy = one || vals.every((v) => wide(say(v), valueSize) <= thick * 1.02); // all numbers or none: the axis shows them too
  c.cats.forEach((t, i) => { let up = 0, down = 0; const left = x0 + slot * i + (slot - thick * (stacked ? 1 : S.length)) / 2;
    S.forEach((s, k) => { const v = s.v[i]; if (v === null || v === undefined) return; const from = stacked ? (v < 0 ? down : up) : 0, to = from + v; if (stacked) { if (v < 0) down = to; else up = to; } const g = stacked ? 0 : S.length > 1 ? thick * 0.06 : 0, x = left + (stacked ? 0 : thick * k) + g, hh = Math.abs(Y(from) - Y(to)), cut = stacked && from !== 0 ? Math.min(hh * 0.4, Math.max(0.6, fs * 0.09)) : 0; rect(x, Math.min(Y(from), Y(to)) + (v < 0 ? cut : 0), thick - g * 2, hh - cut, colorAt(c, k), `${s.name}: ${t}`);
      if (every && !stacked && roomy) { const tw = wide(say(v), valueSize), room = one ? slot : thick; if (tw <= room * 1.02) words(say(v), x + thick / 2 - g - room / 2, v < 0 ? Y(v) + fs * 0.1 : Y(v) - valueSize * LH, room, { align: 'center', size: valueSize, color: soft }); } });
    if (every && stacked && up) { const t2 = say(+up.toPrecision(12)); if (wide(t2, valueSize) <= slot * 1.02) words(t2, x0 + slot * i, Y(up) - valueSize * LH, slot, { align: 'center', size: valueSize, color: soft }); } });
  return out;
}
export const chartObject = (doc, c, box) => ({ id: uid(), type: 'group', rot: 0, ...box, name: c.title || 'Chart', chart: c, children: chartKids(doc, c, box.w, box.h) });
export const sample = () => ({ kind: 'columns', title: 'Sales by season', cats: ['Spring', 'Summer', 'Autumn', 'Winter'], series: [{ name: 'Sales', v: [120, 190, 150, 90] }], colors: [...CLEAR], font: 'Segoe UI', text: 12, values: true, pre: '', post: '' });
