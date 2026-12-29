/* Helpers for the template designs: positions are fractions of the page and sizes are percent of its shorter side, so a design
 * fits any page. SPDX-License-Identifier: AGPL-3.0-only */
import { newText, newShape, newTable, para, uid } from './model.js';
import { styled, styleBy } from './wordart.js';

export const solid = (color) => ({ type: 'solid', color, alpha: 1 });
export const blend = (angle, ...c) => ({ type: 'gradient', kind: 'linear', angle, stops: c.map((color, i) => ({ p: Math.round((i * 100) / (c.length - 1)), color, alpha: 1 })) });
const fillOf = (c) => (typeof c === 'string' ? solid(c) : c);
const INK = '#17181f';

export function kit(d, w, h, u) {
  const m = Math.min(w, h), out = [], add = (o) => { out.push(o); return o; }, box = (x, y, bw, bh) => ({ x: x * w, y: y * h, w: bw * w, h: bh * h });
  const k = {
    out, w, h, u, m,
    /** Text: size in percent of the shorter side; s holds run styles, plus align, valign and after. */
    t(text, size, x, y, bw, bh, { align = 'left', valign = 'top', after, sp, ...s } = {}) { return add(newText(d, text.split('\n').map((t) => para(t, { size: Math.max(3, Math.round(size * u * 10) / 10), color: INK, ...s }, { align, ...(after && { after: after * u }), ...(sp && { leading: { sp } }) })), box(x, y, bw, bh), { auto: false, inset: [0, 0, 0, 0], valign })); },
    c(text, size, y, bh, s = {}) { return k.t(text, size, 0.06, y, 0.88, bh, { align: 'center', ...s }); },
    r(color, x, y, bw, bh, o = {}) { return add(newShape(1, box(x, y, bw, bh), { fill: color && fillOf(color), ...o })); },
    s(n, color, x, y, bw, bh, o = {}) { return add(newShape(n, box(x, y, bw, bh), { fill: color && fillOf(color), ...o })); },
    /** A shape that keeps its proportions: centre as fractions, size as a fraction of the shorter side. */
    q(n, color, cx, cy, size, o = {}) { const z = size * m; return add(newShape(n, { x: cx * w - z / 2, y: cy * h - z / 2, w: z, h: z }, { fill: color && fillOf(color), ...o })); },
    frame(color, inset, width = 0.35, n = 1) { const i = inset * m; return add(newShape(n, { x: i, y: i, w: w - 2 * i, h: h - 2 * i }, { fill: null, line: { color, w: width * u } })); },
    hl(color, x, y, bw, width = 0.3) { return add(newShape(1, { x: x * w, y: y * h, w: bw * w, h: Math.max(0.5, width * u) }, { fill: solid(color) })); },
    vl(color, x, y, bh, width = 0.3) { return add(newShape(1, { x: x * w, y: y * h, w: Math.max(0.5, width * u), h: bh * h }, { fill: solid(color) })); },
    wa(style, text, x, y, bw, bh, o = {}) { const b = box(x, y, bw, bh), s = styled(styleBy(style), text, b.h); return add({ id: uid(), rot: 0, ...s, ...b, ...o }); },
    /** Small shapes spread over an area in a fixed, uneven pattern. */
    scatter(list, colors, n, size, [x, y, bw, bh] = [0, 0, 1, 1]) { for (let i = 0; i < n; i++) { const a = (i * 0.754878 + 0.35) % 1, b = (i * 0.56984 + 0.21) % 1, z = size * (0.6 + ((i * 7) % 5) / 6), o = k.q(list[i % list.length], colors[i % colors.length], x + a * bw, y + b * bh, z); o.rot = (i * 47) % 360; } },
    /** Rows of name and price or time. */
    rows(list, size, x, y, bw, step, s = {}, s2 = {}, split = 0.72) { list.forEach(([a, b], i) => { k.t(a, size, x, y + i * step, bw * split, step, s); k.t(b, size, x + bw * split, y + i * step, bw * (1 - split), step, { align: 'right', ...s, ...s2 }); }); },
    /** One month as a table with ruled lines. `mini` leaves out the lines. */
    month(year, mon, x, y, bw, bh, { color = INK, head = '#cf3816', line = '#c9ccd6', size = 2.6, mini = false, font = 'Segoe UI', weekend = head, headFill } = {}) {
      const first = firstDay(), lead = (new Date(year, mon, 1).getDay() - first + 7) % 7, days = new Date(year, mon + 1, 0).getDate(), weeks = mini ? 6 : Math.ceil((lead + days) / 7), b = box(x, y, bw, bh), t = newTable(weeks + 1, 7, b), top = mini ? b.h / 7 : Math.min(b.h * 0.12, size * u * 2.6);
      if (headFill) add(newShape(1, { ...b, h: top }, { fill: solid(headFill) }));
      t.grid = { color: line, w: 0 }; t.rows = [top, ...Array(weeks).fill((b.h - top) / weeks)];
      for (const c of t.cells) { delete c.fill; const n = c.r ? (c.r - 1) * 7 + c.c - lead + 1 : 0, wd = (c.c + first) % 7, off = wd === 0 || wd === 6; c.paras = [para(c.r ? (n > 0 && n <= days ? String(n) : '') : dayName(wd, mini), { size: Math.max(3, Math.round(size * u * 10) / 10), font, color: c.r ? (off ? weekend : color) : head, b: !c.r }, { align: mini || !c.r ? 'center' : 'left' })]; }
      add(t); if (mini) return t; let yy = b.y + top; const L = (q) => add(newShape(1, q, { fill: solid(line) })), z = Math.max(0.5, 0.14 * u);
      for (let i = 0; i <= weeks; i++) { L({ x: b.x, y: yy - z / 2, w: b.w, h: z }); yy += t.rows[1]; } for (let i = 0; i <= 7; i++) L({ x: b.x + (b.w * i) / 7 - z / 2, y: b.y + top, w: z, h: b.h - top }); return t;
    },
  };
  return k;
}
/** 0 for Sunday, 1 for Monday, by the computer's region. */
function firstDay() { try { const l = new Intl.Locale(navigator.language), i = l.getWeekInfo?.() ?? l.weekInfo; return (i?.firstDay ?? 1) % 7; } catch { return 1; } }
const dayName = (wd, short) => new Date(2023, 0, 1 + wd).toLocaleDateString([], { weekday: short ? 'narrow' : 'short' });
export const monthName = (m) => new Date(2023, m, 1).toLocaleDateString([], { month: 'long' });
/** The year most calendars are made for: from October on, next year. */
export const calYear = () => { const n = new Date(); return n.getFullYear() + (n.getMonth() >= 9 ? 1 : 0); };
