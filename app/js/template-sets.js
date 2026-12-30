/* The template collections: occasions, each laid out several ways in different colour themes. Everything is made from shapes, text and
 * WordArt when a template is used, so the whole library is only a few kilobytes. SPDX-License-Identifier: AGPL-3.0-only */
import { THEMES, icon, on, contrast } from './template-art.js';
import { blend, monthName, calYear } from './template-kit.js';
import { styleBy } from './wordart.js';

const mm = 72 / 25.4, A4 = [210 * mm, 297 * mm], A4L = [297 * mm, 210 * mm], A5 = [148 * mm, 210 * mm], CARD = [252, 144], INV = [360, 504], POST = [1296, 1728], SQ = [810, 810], TICKET = [504, 180], LABEL = [288, 288];

// ---- helpers -----------------------------------------------------------------------------------
const heavy = (f) => /Black|Impact|Script|Franklin/.test(f);
export const H = (k, t, text, size, x, y, w, h, o = {}) => k.t(text, size, x, y, w, h, { font: t.hf, b: !heavy(t.hf), color: t.ink, sp: 0.95, ...o });
export const T = (k, t, text, size, x, y, w, h, o = {}) => k.t(text, size, x, y, w, h, { font: t.bf, color: t.ink, ...o });
export const mid = { align: 'center', valign: 'middle' }, cen = { align: 'center' };
/** A picture in theme colours that show up on `bg`. */
export function pic(k, t, name, cx, cy, size, bg = t.bg) {
  const l = [t.a, t.b, t.ink, t.s, t.bg, '#ffffff'].filter((c) => contrast(c, bg) > 1.7), a = l[0] ?? t.ink, seen = [t.b, t.s, t.bg, t.ink, '#ffffff'].filter((c) => c !== a && contrast(c, a) > 1.6), b = seen.find((c) => contrast(c, bg) > 1.25) ?? seen[0] ?? bg, c = l.find((x) => x !== a && x !== b && contrast(x, b) > 1.3) ?? a;
  icon(k, name, cx, cy, size, a, b, c);
}
/** Breaks a headline into up to n lines of about equal length. */
export function lines(text, max) {
  if (text.includes('\n') || text.length <= max) return text; const w = text.split(' '); if (w.length < 2) return text; let best = null;
  for (let i = 1; i < w.length; i++) { const a = w.slice(0, i).join(' '), b = w.slice(i).join(' '), d = Math.max(a.length, b.length); if (!best || d < best.d) best = { d, s: `${a}\n${b}` }; } return best.s;
}
/** WordArt that keeps letters near their natural width; centred in the space it is given. */
export function art(k, t, text, x, y, w, h, o = {}) {
  const s = styleBy(o.style ?? t.wa), rows = lines(text, 13).split('\n'), long = Math.max(...rows.map((r) => r.length)), bw = w * k.w, want = (bw / Math.max(3, long * 0.52)) * rows.length * 1.12, bh = Math.min(h * k.h, want), wide = Math.min(bw, (bh / rows.length / 1.12) * long * 0.9);
  const bg = o.bg ?? t.bg, plain = s.fill?.type === 'solid' && !s.layers && contrast(s.fill.color, bg) < 2.2; return k.wa(s.name, rows.join('\n'), x + (w - wide / k.w) / 2, y + (h - bh / k.h) / 2, wide / k.w, bh / k.h, { ...(plain && { fill: { type: 'solid', color: on(bg, t.a, t.b, t.ink), alpha: 1 } }) });
}
export const cap = (s) => s.toUpperCase();
const dark = (k, t) => (t.dark ? t.s : t.ink);

// ---- upright pages: flyers, posters, invitations, greeting cards -------------------------------
/** c: h headline, s line below it, d when and where (two lines), x small print, i picture. */
const SHEET = {
  Banner(k, c, t) { k.r(t.a, 0, 0, 1, 0.44); k.q(3, t.s, 0.5, 0.22, 0.56); pic(k, t, c.i, 0.5, 0.22, 0.36, t.s); H(k, t, lines(c.h, 14), 14, 0.07, 0.48, 0.86, 0.19, mid); T(k, t, c.s, 5, 0.1, 0.685, 0.8, 0.09, cen); k.r(dark(k, t), 0, 0.82, 1, 0.18); T(k, t, c.d, 5, 0.07, 0.835, 0.86, 0.1, { ...mid, b: true, color: on(dark(k, t), t.b) }); T(k, t, c.x, 3.6, 0.07, 0.94, 0.86, 0.04, { ...mid, color: on(dark(k, t), '#ffffff') }); return t.bg; },
  Framed(k, c, t) { k.frame(t.a, 0.045, 0.9); k.frame(t.a, 0.07, 0.25); pic(k, t, c.i, 0.5, 0.235, 0.3); H(k, t, lines(c.h, 15), 13, 0.12, 0.38, 0.76, 0.2, { ...mid, color: t.at }); k.hl(t.b, 0.38, 0.605, 0.24, 0.6); T(k, t, c.s, 4.8, 0.14, 0.63, 0.72, 0.09, cen); T(k, t, c.d, 5, 0.14, 0.74, 0.72, 0.1, { ...mid, b: true }); T(k, t, c.x, 3.6, 0.14, 0.865, 0.72, 0.045, { ...mid, color: t.mute }); return t.bg; },
  'Side stripe'(k, c, t) { k.r(t.a, 0, 0, 0.3, 1); for (const [y, z] of [[0.13, 0.2], [0.38, 0.2], [0.63, 0.2], [0.88, 0.2]]) pic(k, t, c.i, 0.15, y, z, t.a); H(k, t, lines(c.h, 11), 13, 0.36, 0.09, 0.58, 0.32, { valign: 'bottom', color: t.at }); k.hl(t.b, 0.36, 0.435, 0.2, 1); T(k, t, c.s, 5, 0.36, 0.47, 0.58, 0.16); T(k, t, c.d, 5.2, 0.36, 0.68, 0.58, 0.14, { b: true }); T(k, t, c.x, 3.8, 0.36, 0.89, 0.58, 0.06, { color: t.mute }); return t.bg; },
  Spotlight(k, c, t) { k.q(3, t.s, 0.5, 0.36, 0.92); k.q(3, t.a, 0.5, 0.36, 0.76); pic(k, t, c.i, 0.5, 0.25, 0.3, t.a); H(k, t, lines(c.h, 11), 10.5, 0.19, 0.37, 0.62, 0.14, { ...mid, color: t.onA }); T(k, t, c.s, 5, 0.1, 0.72, 0.8, 0.09, cen); T(k, t, c.d, 5.2, 0.1, 0.82, 0.8, 0.1, { ...mid, b: true, color: t.at }); T(k, t, c.x, 3.6, 0.1, 0.935, 0.8, 0.04, mid); return t.bg; },
  Corners(k, c, t) { k.s(6, t.a, 0, 0, 0.5, 0.26, { flipV: true }); k.s(6, t.b, 0, 0, 0.3, 0.155, { flipV: true }); k.s(6, t.a, 0.5, 0.74, 0.5, 0.26, { flipH: true }); k.s(6, t.b, 0.7, 0.845, 0.3, 0.155, { flipH: true }); pic(k, t, c.i, 0.72, 0.16, 0.28); H(k, t, lines(c.h, 14), 14, 0.08, 0.31, 0.84, 0.21, { valign: 'middle' }); T(k, t, c.s, 5, 0.08, 0.54, 0.8, 0.09); T(k, t, c.d, 5.4, 0.08, 0.65, 0.5, 0.11, { b: true, color: t.at }); T(k, t, c.x, 3.7, 0.08, 0.92, 0.44, 0.045); return t.bg; },
  'Big letters'(k, c, t) { k.scatter([12, 3, 187], [t.b, t.s, t.a], 16, 0.07, [0.02, 0.02, 0.96, 0.24]); art(k, t, c.h, 0.07, 0.27, 0.86, 0.26); pic(k, t, c.i, 0.5, 0.66, 0.26); T(k, t, c.s, 5, 0.1, 0.775, 0.8, 0.07, { ...mid }); T(k, t, c.d, 5, 0.1, 0.85, 0.8, 0.085, { ...mid, b: true, color: t.at }); T(k, t, c.x, 3.4, 0.1, 0.945, 0.8, 0.035, mid); return t.bg; },
  Halves(k, c, t) { k.r(t.a, 0, 0, 1, 0.5); H(k, t, lines(cap(c.h), 13), 14, 0.08, 0.08, 0.84, 0.24, { valign: 'middle', color: t.onA }); T(k, t, c.s, 4.8, 0.08, 0.33, 0.5, 0.12, { color: t.onA }); k.q(3, t.bg, 0.74, 0.5, 0.44); pic(k, t, c.i, 0.74, 0.5, 0.29); T(k, t, c.d, 6, 0.08, 0.68, 0.84, 0.14, { b: true }); k.hl(t.a, 0.08, 0.845, 0.84, 0.5); T(k, t, c.x, 4, 0.08, 0.87, 0.84, 0.06); return t.bg; },
  Photo(k, c, t) { k.r(t.s, 0, 0, 1, 0.52); T(k, t, 'Place a photo here', 3.4, 0.2, 0.1, 0.6, 0.05, { ...mid, color: t.onS }); pic(k, t, c.i, 0.5, 0.29, 0.26, t.s); k.r(t.a, 0.07, 0.45, 0.86, 0.2); H(k, t, lines(c.h, 16), 11, 0.11, 0.46, 0.78, 0.18, { ...mid, color: t.onA }); T(k, t, c.s, 4.8, 0.1, 0.69, 0.8, 0.09, cen); T(k, t, c.d, 5, 0.1, 0.8, 0.8, 0.1, { ...mid, b: true }); T(k, t, c.x, 3.6, 0.1, 0.93, 0.8, 0.04, { ...mid, color: t.mute }); return t.bg; },
  Blocks(k, c, t) { const l = [t.a, t.b, t.s, t.ink, t.s, t.a], u = 1 / 3, hh = 0.19; l.forEach((q, i) => k.r(q, (i % 3) * u, Math.floor(i / 3) * hh, u, hh)); k.q(3, t.b, u / 2, hh / 2, 0.2); pic(k, t, c.i, 0.5, hh / 2, 0.22, t.b); k.q(5, t.a, 2.5 * u, hh / 2, 0.2); pic(k, t, c.i, u / 2, hh * 1.5, 0.22, t.ink); k.q(12, t.a, 0.5, hh * 1.5, 0.22); k.q(23, t.s, 2.5 * u, hh * 1.5, 0.22); H(k, t, lines(c.h, 14), 14, 0.07, 0.41, 0.86, 0.21, { valign: 'middle' }); T(k, t, c.s, 5, 0.07, 0.64, 0.8, 0.09); T(k, t, c.d, 5.2, 0.07, 0.76, 0.86, 0.11, { b: true, color: t.at }); T(k, t, c.x, 3.7, 0.07, 0.92, 0.86, 0.045); return t.bg; },
  Quiet(k, c, t) { T(k, t, c.d.split('\n')[0], 3.8, 0.1, 0.08, 0.6, 0.04, { b: true, color: t.at }); k.hl(t.ink, 0.1, 0.13, 0.8, 0.25); H(k, t, lines(c.h, 11), 17, 0.1, 0.17, 0.8, 0.32, { sp: 0.9 }); pic(k, t, c.i, 0.77, 0.63, 0.26); T(k, t, c.s, 5, 0.1, 0.55, 0.48, 0.18); k.hl(t.ink, 0.1, 0.83, 0.8, 0.25); T(k, t, c.d, 4.6, 0.1, 0.85, 0.44, 0.09, { b: true }); T(k, t, c.x, 3.7, 0.55, 0.85, 0.35, 0.09, { align: 'right' }); return t.bg; },
  Burst(k, c, t) { k.q(60, t.s, 0.5, 0.36, 1.02); k.q(60, t.a, 0.5, 0.36, 0.86); k.q(3, t.bg, 0.5, 0.36, 0.6); pic(k, t, c.i, 0.5, 0.29, 0.22); H(k, t, lines(c.h, 11), 9, 0.25, 0.375, 0.5, 0.11, mid); T(k, t, c.s, 5, 0.08, 0.75, 0.84, 0.08, cen); k.s(2, t.b, 0.12, 0.835, 0.76, 0.1); T(k, t, c.d, 4.6, 0.14, 0.84, 0.72, 0.09, { ...mid, b: true, color: t.onB }); T(k, t, c.x, 3.3, 0.1, 0.945, 0.8, 0.035, mid); return t.bg; },
  Waves(k, c, t) { k.s(64, t.s, -0.05, -0.12, 1.1, 0.3); k.s(64, t.a, -0.05, -0.16, 1.1, 0.27); k.s(64, t.s, -0.05, 0.8, 1.1, 0.3); k.s(64, t.a, -0.05, 0.86, 1.1, 0.3); pic(k, t, c.i, 0.5, 0.295, 0.26); H(k, t, lines(c.h, 14), 13, 0.08, 0.4, 0.84, 0.18, { ...mid, color: t.at }); T(k, t, c.s, 5, 0.1, 0.59, 0.8, 0.09, cen); T(k, t, c.d, 5, 0.1, 0.69, 0.8, 0.1, { ...mid, b: true }); T(k, t, c.x, 3.8, 0.1, 0.935, 0.8, 0.045, { ...mid, color: t.onA }); return t.bg; },
  Window(k, c, t) { k.s(3, t.s, 0.14, 0.05, 0.72, 0.5); k.r(t.s, 0.14, 0.3, 0.72, 0.3); pic(k, t, c.i, 0.5, 0.26, 0.34, t.s); H(k, t, lines(c.h, 14), 11, 0.18, 0.42, 0.64, 0.16, { ...mid, color: on(t.s, t.a, t.ink) }); T(k, t, c.s, 4.8, 0.12, 0.64, 0.76, 0.09, cen); T(k, t, c.d, 5, 0.12, 0.75, 0.76, 0.1, { ...mid, b: true, color: t.at }); k.hl(t.a, 0.4, 0.87, 0.2, 0.5); T(k, t, c.x, 3.6, 0.12, 0.895, 0.76, 0.045, mid); return t.bg; },
  Ribbon(k, c, t) { pic(k, t, c.i, 0.5, 0.18, 0.36); k.s(6, on(t.a, t.ink), 0, 0.555, 0.06, 0.03, { flipV: true, flipH: true }); k.s(6, on(t.a, t.ink), 0.94, 0.555, 0.06, 0.03, { flipV: true }); k.r(t.a, 0, 0.36, 1, 0.195); H(k, t, lines(c.h, 16), 12, 0.07, 0.365, 0.86, 0.185, { ...mid, color: t.onA }); T(k, t, c.s, 5, 0.1, 0.62, 0.8, 0.09, cen); T(k, t, c.d, 5.4, 0.1, 0.73, 0.8, 0.11, { ...mid, b: true }); T(k, t, c.x, 3.7, 0.1, 0.9, 0.8, 0.045, { ...mid, color: t.mute }); return t.bg; },
  Sprinkle(k, c, t) { for (let i = 0; i < 9; i++) { const x = [0.12, 0.38, 0.64, 0.89, 0.08, 0.92, 0.14, 0.5, 0.87][i], y = [0.07, 0.12, 0.06, 0.13, 0.28, 0.31, 0.9, 0.94, 0.88][i]; pic(k, t, i % 2 ? 'star' : c.i, x, y, i % 2 ? 0.08 : 0.17); } H(k, t, lines(c.h, 13), 15, 0.1, 0.3, 0.8, 0.22, { ...mid, color: t.at }); T(k, t, c.s, 5.2, 0.14, 0.54, 0.72, 0.09, cen); k.s(2, t.a, 0.18, 0.65, 0.64, 0.11); T(k, t, c.d, 4.6, 0.2, 0.655, 0.6, 0.1, { ...mid, b: true, color: t.onA }); T(k, t, c.x, 3.6, 0.14, 0.785, 0.72, 0.045, mid); return t.bg; },
  Slope(k, c, t) { k.s(6, t.a, 0, 0.3, 1, 0.3, { flipH: true }); k.r(t.a, 0, 0.6, 1, 0.4); H(k, t, lines(c.h, 13), 14, 0.08, 0.06, 0.84, 0.21, { valign: 'top', color: t.at }); T(k, t, c.s, 5, 0.08, 0.285, 0.6, 0.09); pic(k, t, c.i, 0.74, 0.62, 0.32, t.a); T(k, t, c.d, 5.8, 0.08, 0.76, 0.6, 0.13, { b: true, color: t.onA }); T(k, t, c.x, 3.7, 0.08, 0.92, 0.84, 0.045, { color: t.onA }); return t.bg; },
  Poster(k, c, t) { pic(k, t, c.i, 0.5, 0.3, 0.72); k.r(t.ink, 0, 0.62, 1, 0.38); H(k, t, lines(cap(c.h), 13), 14, 0.07, 0.635, 0.86, 0.19, { ...mid, color: on(t.ink, t.b, t.bg) }); T(k, t, c.s, 4.4, 0.08, 0.83, 0.84, 0.05, { ...mid, color: on(t.ink, t.bg) }); T(k, t, c.d, 4.2, 0.08, 0.885, 0.84, 0.08, { ...mid, b: true, color: on(t.ink, t.bg) }); return t.s; },
  Glow(k, c, t) { k.q(3, t.a, 0.85, 0.12, 0.75); k.q(3, t.b, 0.1, 0.92, 0.6); pic(k, t, c.i, 0.3, 0.17, 0.3); H(k, t, lines(c.h, 12), 15, 0.08, 0.36, 0.84, 0.23, { valign: 'middle' }); T(k, t, c.s, 5, 0.08, 0.6, 0.78, 0.09); T(k, t, c.d, 5.2, 0.45, 0.76, 0.48, 0.12, { b: true, align: 'right' }); T(k, t, c.x, 3.6, 0.45, 0.9, 0.48, 0.05, { align: 'right' }); return t.bg; },
};
/** Greeting card fronts: h greeting, s second line, i picture. */
const GREET = {
  Portrait(k, c, t) { k.q(3, t.s, 0.5, 0.36, 0.72); pic(k, t, c.i, 0.5, 0.36, 0.5, t.s); H(k, t, lines(c.h, 15), 13, 0.08, 0.66, 0.84, 0.18, { ...mid, color: t.at }); T(k, t, c.s, 5, 0.1, 0.855, 0.8, 0.08, cen); return t.bg; },
  Garland(k, c, t) { for (let i = 0; i < 5; i++) { pic(k, t, c.i, 0.1 + i * 0.2, 0.09 + (i % 2) * 0.035, 0.16); pic(k, t, c.i, 0.1 + i * 0.2, 0.91 - (i % 2) * 0.035, 0.16); } H(k, t, lines(c.h, 13), 15, 0.08, 0.32, 0.84, 0.25, { ...mid, color: t.at }); k.hl(t.b, 0.4, 0.6, 0.2, 0.6); T(k, t, c.s, 5.2, 0.12, 0.635, 0.76, 0.1, { ...cen, i: true }); return t.bg; },
  'Big letters'(k, c, t) { k.scatter([12, 3, 74], [t.b, t.s, t.a], 18, 0.07); k.s(2, t.bg, 0.07, 0.17, 0.86, 0.66); art(k, t, c.h, 0.11, 0.2, 0.78, 0.27); pic(k, t, c.i, 0.5, 0.6, 0.26); T(k, t, c.s, 4.8, 0.12, 0.73, 0.76, 0.08, mid); return t.bg; },
  Bordered(k, c, t) { k.r(t.bg, 0.07, 0.05, 0.86, 0.9); k.frame(t.a, 0.1, 0.4); pic(k, t, c.i, 0.5, 0.29, 0.32); H(k, t, lines(c.h, 14), 12, 0.14, 0.45, 0.72, 0.21, { ...mid, color: t.at }); T(k, t, c.s, 4.8, 0.16, 0.7, 0.68, 0.12, cen); return t.a; },
  Medallion(k, c, t) { k.q(59, t.a, 0.5, 0.42, 0.9); k.q(3, t.bg, 0.5, 0.42, 0.68); k.q(3, null, 0.5, 0.42, 0.63, { line: { color: t.a, w: 0.4 * k.u } }); pic(k, t, c.i, 0.5, 0.33, 0.22); H(k, t, lines(c.h, 11), 9, 0.25, 0.43, 0.5, 0.15, mid); T(k, t, c.s, 5, 0.1, 0.81, 0.8, 0.1, { ...cen, color: t.ink }); return t.s === t.a ? t.bg : t.bg; },
  Split(k, c, t) { k.r(t.a, 0, 0, 1, 0.56); pic(k, t, c.i, 0.5, 0.29, 0.48, t.a); H(k, t, lines(c.h, 14), 13, 0.08, 0.6, 0.84, 0.2, mid); T(k, t, c.s, 5, 0.1, 0.82, 0.8, 0.09, { ...cen, color: t.at }); return t.bg; },
  Trio(k, c, t) { [t.a, t.b, t.s].forEach((q, i) => { k.r(q, 0.08 + i * 0.29, 0.08, 0.26, 0.4); pic(k, t, c.i, 0.21 + i * 0.29, 0.28, 0.2, q); }); H(k, t, lines(c.h, 13), 14, 0.08, 0.53, 0.84, 0.23, { valign: 'middle' }); T(k, t, c.s, 5, 0.08, 0.79, 0.84, 0.1, { color: t.at }); return t.bg; },
};
// ---- business cards ----------------------------------------------------------------------------
const PHONE = '000 0000 0000', WEB = 'name@example.com\nexample.com';
const BIZ = {
  'Left block'(k, c, t) { k.r(t.a, 0, 0, 0.36, 1); pic(k, t, c.i, 0.18, 0.5, 0.4, t.a); H(k, t, c.n, 11, 0.42, 0.17, 0.53, 0.19); T(k, t, c.h, 6, 0.42, 0.38, 0.53, 0.11, { color: t.at }); T(k, t, `${PHONE}\n${WEB}`, 4.8, 0.42, 0.61, 0.53, 0.28); return t.bg; },
  Centred(k, c, t) { pic(k, t, c.i, 0.5, 0.24, 0.27); H(k, t, c.n, 11, 0.06, 0.44, 0.88, 0.18, mid); T(k, t, c.h, 5.6, 0.06, 0.62, 0.88, 0.1, { ...mid, color: t.at }); k.hl(t.b, 0.42, 0.75, 0.16, 0.6); T(k, t, `${PHONE}   example.com`, 4.6, 0.06, 0.8, 0.88, 0.1, mid); return t.bg; },
  Underline(k, c, t) { H(k, t, c.n, 12, 0.07, 0.14, 0.62, 0.2); T(k, t, c.h, 6, 0.07, 0.36, 0.62, 0.11, { color: t.at }); pic(k, t, c.i, 0.84, 0.27, 0.32); k.r(t.a, 0, 0.7, 1, 0.3); T(k, t, PHONE, 5.2, 0.07, 0.79, 0.4, 0.12, { b: true, color: t.onA }); T(k, t, 'example.com', 5.2, 0.5, 0.79, 0.43, 0.12, { align: 'right', color: t.onA }); return t.bg; },
  'Round corner'(k, c, t) { k.q(3, t.s, 0.92, 0.95, 1.15); k.q(3, t.a, 0.96, 1, 0.9); pic(k, t, c.i, 0.85, 0.7, 0.34, t.a); H(k, t, c.n, 11, 0.07, 0.15, 0.8, 0.18); T(k, t, c.h, 6, 0.07, 0.35, 0.6, 0.11, { color: t.at }); T(k, t, `${PHONE}\n${WEB}`, 4.8, 0.07, 0.61, 0.45, 0.28); return t.bg; },
  Initials(k, c, t) { k.q(3, t.a, 0.2, 0.5, 0.56); H(k, t, c.n.split(' ').map((x) => x[0]).slice(0, 2).join(''), 15, 0.05, 0.37, 0.3, 0.26, { ...mid, color: t.onA }); H(k, t, c.n, 10, 0.4, 0.23, 0.55, 0.18); T(k, t, c.h, 5.8, 0.4, 0.42, 0.55, 0.11, { color: t.at }); k.hl(t.b, 0.4, 0.57, 0.12, 0.6); T(k, t, `${PHONE}\nname@example.com`, 4.8, 0.4, 0.64, 0.55, 0.2); return t.bg; },
  Bordered(k, c, t) { k.frame(t.a, 0.06, 0.7); H(k, t, c.n, 11, 0.1, 0.2, 0.8, 0.18, mid); T(k, t, c.h, 5.6, 0.1, 0.39, 0.8, 0.11, { ...mid, color: t.at }); pic(k, t, c.i, 0.5, 0.62, 0.18); T(k, t, `${PHONE}  |  example.com`, 4.6, 0.1, 0.76, 0.8, 0.1, mid); return t.bg; },
  Wave(k, c, t) { k.s(64, t.s, -0.05, 0.55, 1.1, 0.7); k.s(64, t.a, -0.05, 0.66, 1.1, 0.7); H(k, t, c.n, 11, 0.07, 0.12, 0.62, 0.18); T(k, t, c.h, 6, 0.07, 0.32, 0.62, 0.11, { color: t.at }); pic(k, t, c.i, 0.84, 0.27, 0.32); T(k, t, `${PHONE}   example.com`, 5, 0.07, 0.85, 0.86, 0.1, { b: true, color: t.onA }); return t.bg; },
  Tiles(k, c, t) { [[t.a, 0, 0], [t.b, 0, 1], [t.s, 1, 0], [t.ink, 1, 1]].forEach(([q, x, y]) => { k.r(q, 0.68 + x * 0.16, y * 0.5, 0.16, 0.5); pic(k, t, c.i, 0.76 + x * 0.16, 0.25 + y * 0.5, 0.18, q); }); H(k, t, c.n, 11, 0.06, 0.17, 0.58, 0.19); T(k, t, c.h, 6, 0.06, 0.38, 0.58, 0.11, { color: t.at }); T(k, t, `${PHONE}\n${WEB}`, 4.8, 0.06, 0.62, 0.58, 0.28); return t.bg; },
};
// ---- certificates ------------------------------------------------------------------------------
const sign = (k, t, x1, x2, y, w = 0.24) => { for (const [x, s] of [[x1, 'Date'], [x2, 'Signature']]) { k.hl(t.ink, x, y, w, 0.2); T(k, t, s, 2.8, x, y + 0.01, w, 0.05, cen); } };
const CERT = {
  Classic(k, c, t) { k.frame(t.a, 0.04, 0.9); k.frame(t.b, 0.065, 0.3); H(k, t, c.h, 9, 0.1, 0.11, 0.8, 0.14, { ...mid, color: t.at }); T(k, t, 'This certificate is presented to', 3.8, 0.1, 0.27, 0.8, 0.06, mid); H(k, t, 'Recipient’s name', 8, 0.15, 0.36, 0.7, 0.13, mid); k.hl(t.b, 0.25, 0.5, 0.5, 0.3); T(k, t, c.s, 4.2, 0.15, 0.53, 0.7, 0.1, cen); pic(k, t, c.i, 0.5, 0.77, 0.22); sign(k, t, 0.11, 0.65, 0.82); return t.bg; },
  'Side panel'(k, c, t) { k.r(t.a, 0, 0, 0.27, 1); k.q(3, t.s, 0.135, 0.5, 0.29); pic(k, t, c.i, 0.135, 0.5, 0.2, t.s); H(k, t, c.h, 9, 0.32, 0.12, 0.62, 0.15, { valign: 'middle', color: t.at }); T(k, t, 'Awarded to', 3.8, 0.32, 0.31, 0.6, 0.06); H(k, t, 'Recipient’s name', 8, 0.32, 0.38, 0.62, 0.13, { valign: 'middle' }); k.hl(t.b, 0.32, 0.525, 0.56, 0.3); T(k, t, c.s, 4.2, 0.32, 0.56, 0.6, 0.12); sign(k, t, 0.32, 0.66, 0.84); return t.bg; },
  'Corner folds'(k, c, t) { k.s(6, t.a, 0, 0, 0.24, 0.36, { flipV: true }); k.s(6, t.b, 0, 0, 0.13, 0.2, { flipV: true }); k.s(6, t.a, 0.76, 0.64, 0.24, 0.36, { flipH: true }); k.s(6, t.b, 0.87, 0.8, 0.13, 0.2, { flipH: true }); pic(k, t, c.i, 0.5, 0.15, 0.18); H(k, t, c.h, 9, 0.12, 0.26, 0.76, 0.14, { ...mid, color: t.at }); H(k, t, 'Recipient’s name', 8, 0.15, 0.43, 0.7, 0.13, mid); k.hl(t.b, 0.28, 0.57, 0.44, 0.3); T(k, t, c.s, 4.2, 0.17, 0.6, 0.66, 0.11, cen); sign(k, t, 0.14, 0.5, 0.84, 0.22); return t.bg; },
  'Top band'(k, c, t) { k.r(t.a, 0, 0, 1, 0.26); H(k, t, c.h, 10, 0.06, 0.04, 0.74, 0.18, { valign: 'middle', color: t.onA }); pic(k, t, c.i, 0.88, 0.13, 0.18, t.a); T(k, t, 'Presented with pride to', 3.8, 0.06, 0.33, 0.6, 0.06); H(k, t, 'Recipient’s name', 10, 0.06, 0.4, 0.88, 0.15, { valign: 'middle', color: t.at }); T(k, t, c.s, 4.2, 0.06, 0.58, 0.8, 0.11); sign(k, t, 0.06, 0.4, 0.84, 0.28); k.r(t.b, 0, 0.97, 1, 0.03); return t.bg; },
  'Big letters'(k, c, t) { k.scatter([12, 187], [t.b, t.s], 18, 0.08); k.s(2, t.bg, 0.07, 0.09, 0.86, 0.82, { line: { color: t.a, w: 0.8 * k.u } }); art(k, t, c.h, 0.13, 0.14, 0.74, 0.17); H(k, t, 'Recipient’s name', 8, 0.15, 0.37, 0.7, 0.13, mid); k.hl(t.b, 0.25, 0.505, 0.5, 0.3); T(k, t, c.s, 4.2, 0.17, 0.53, 0.66, 0.11, cen); pic(k, t, c.i, 0.5, 0.76, 0.18); sign(k, t, 0.13, 0.65, 0.81, 0.22); return t.bg; },
};
// ---- social posts ------------------------------------------------------------------------------
const POSTS = {
  Card(k, c, t) { k.s(2, t.bg, 0.07, 0.07, 0.86, 0.86); pic(k, t, c.i, 0.5, 0.27, 0.25); H(k, t, lines(c.h, 14), 12, 0.12, 0.43, 0.76, 0.24, { ...mid, color: t.at }); T(k, t, c.s, 4.4, 0.15, 0.69, 0.7, 0.11, cen); T(k, t, '@yourname', 3.2, 0.2, 0.84, 0.6, 0.05, mid); return t.a; },
  'Bold left'(k, c, t) { k.q(3, t.a, 0.95, 0.85, 0.85); pic(k, t, c.i, 0.8, 0.76, 0.34, t.a); H(k, t, lines(c.h, 12), 15, 0.08, 0.09, 0.84, 0.35, { sp: 0.9 }); T(k, t, c.s, 4.8, 0.08, 0.47, 0.5, 0.2); T(k, t, '@yourname', 3.4, 0.08, 0.88, 0.4, 0.05, { b: true, color: t.at }); return t.bg; },
  'Big letters'(k, c, t) { k.scatter([12, 3], [t.s, t.b], 14, 0.08, [0.02, 0.02, 0.96, 0.2]); art(k, t, c.h, 0.07, 0.24, 0.86, 0.3); pic(k, t, c.i, 0.5, 0.68, 0.22); T(k, t, c.s, 4.6, 0.12, 0.81, 0.76, 0.1, mid); return t.bg; },
  Split(k, c, t) { k.r(t.a, 0, 0, 0.42, 1); pic(k, t, c.i, 0.21, 0.5, 0.33, t.a); H(k, t, lines(c.h, 10), 11, 0.47, 0.18, 0.48, 0.34, { valign: 'bottom' }); k.hl(t.b, 0.47, 0.545, 0.14, 0.8); T(k, t, c.s, 4.4, 0.47, 0.58, 0.47, 0.22); T(k, t, '@yourname', 3.2, 0.47, 0.88, 0.47, 0.05, { color: t.at }); return t.bg; },
  Badge(k, c, t) { k.q(92, t.a, 0.5, 0.45, 0.8); pic(k, t, c.i, 0.5, 0.28, 0.2, t.a); H(k, t, lines(c.h, 10), 9.5, 0.24, 0.4, 0.52, 0.22, { ...mid, color: t.onA }); T(k, t, c.s, 4.4, 0.1, 0.87, 0.8, 0.09, mid); return t.bg; },
  Blend(k, c, t) { k.q(3, t.s, 0.08, 0.06, 0.5); pic(k, t, c.i, 0.2, 0.2, 0.24, t.s); H(k, t, lines(c.h, 13), 14, 0.08, 0.42, 0.84, 0.3, { valign: 'middle', color: t.onA }); T(k, t, c.s, 4.6, 0.08, 0.74, 0.84, 0.12, { color: t.onA }); T(k, t, '@yourname', 3.2, 0.08, 0.9, 0.5, 0.05, { color: t.onA }); return t.a; },
};
// ---- menus and price lists ---------------------------------------------------------------------
const rowsOf = (c) => c.rows.map((r) => r.split('=')), MENU = {
  Framed(k, c, t) { k.frame(t.a, 0.04, 0.6); pic(k, t, c.i, 0.5, 0.13, 0.18); H(k, t, c.h, 10, 0.1, 0.21, 0.8, 0.09, { ...mid, color: t.at }); T(k, t, c.s, 3.8, 0.1, 0.31, 0.8, 0.04, mid); k.rows(rowsOf(c), 4, 0.12, 0.39, 0.76, 0.068, { font: t.bf, color: t.ink }, { b: true, color: t.at }); T(k, t, 'Please tell us about any allergies', 3, 0.1, 0.92, 0.8, 0.035, mid); return t.bg; },
  'Top band'(k, c, t) { k.r(t.a, 0, 0, 1, 0.24); H(k, t, c.h, 12, 0.08, 0.04, 0.6, 0.12, { valign: 'middle', color: t.onA }); T(k, t, c.s, 3.8, 0.08, 0.17, 0.6, 0.045, { color: t.onA }); pic(k, t, c.i, 0.83, 0.12, 0.2, t.a); rowsOf(c).forEach((r, i) => { const y = 0.3 + i * 0.077; T(k, t, r[0], 4.4, 0.08, y, 0.64, 0.05, { valign: 'middle' }); T(k, t, r[1], 4.4, 0.72, y, 0.2, 0.05, { valign: 'middle', align: 'right', b: true, color: t.at }); k.hl(t.s, 0.08, y + 0.06, 0.84, 0.25); }); T(k, t, 'Prices include service', 3, 0.08, 0.945, 0.84, 0.035); return t.bg; },
  'Two columns'(k, c, t) { H(k, t, c.h, 11, 0.08, 0.05, 0.84, 0.1, { ...mid, color: t.at }); T(k, t, c.s, 3.8, 0.08, 0.155, 0.84, 0.04, mid); k.hl(t.a, 0.08, 0.215, 0.84, 0.5); const l = rowsOf(c); [l.slice(0, 4), l.slice(4)].forEach((g, n) => g.forEach((r, i) => { const x = 0.08 + n * 0.44, y = 0.26 + i * 0.105; k.s(2, t.s, x, y, 0.4, 0.09); T(k, t, r[0], 3.6, x + 0.025, y, 0.26, 0.09, { valign: 'middle', color: t.onS }); T(k, t, r[1], 4, x + 0.285, y, 0.095, 0.09, { valign: 'middle', align: 'right', b: true, color: t.onS }); })); k.r(t.a, 0, 0.72, 1, 0.28); pic(k, t, c.i, 0.5, 0.83, 0.2, t.a); T(k, t, 'Open every day, 10 am to 6 pm', 3.6, 0.08, 0.92, 0.84, 0.05, { ...mid, color: t.onA }); return t.bg; },
  'Side stripe'(k, c, t) { k.r(t.a, 0.7, 0, 0.3, 1); [0.14, 0.38, 0.62, 0.86].forEach((y) => pic(k, t, c.i, 0.85, y, 0.19, t.a)); H(k, t, lines(c.h, 12), 11, 0.07, 0.06, 0.58, 0.16, { valign: 'middle' }); T(k, t, c.s, 3.7, 0.07, 0.235, 0.58, 0.045, { color: t.at }); k.rows(rowsOf(c), 4, 0.07, 0.33, 0.57, 0.076, { font: t.bf, color: t.ink }, { b: true, color: t.at }, 0.74); return t.bg; },
};
// ---- newsletters -------------------------------------------------------------------------------
const LOREM = 'Write your story here. Say what happened, who took part and why it matters to your readers. Keep paragraphs short so that the page is easy to scan.', MORE = 'Add a second story here, such as a thank you, a date to remember or a short interview.';
const box = (k, t, x, y, w, h) => { k.r(t.s, x, y, w, h); T(k, t, 'Place a photo here', 2.4, x, y, w, h, { ...mid, color: t.onS }); };
const NEWS = {
  Masthead(k, c, t) { k.r(t.a, 0, 0, 1, 0.15); H(k, t, c.h, 11, 0.06, 0.02, 0.68, 0.11, { valign: 'middle', color: t.onA }); pic(k, t, c.i, 0.87, 0.075, 0.15, t.a); T(k, t, c.s, 2.8, 0.06, 0.165, 0.88, 0.03, { b: true, color: t.at }); H(k, t, 'Your main headline', 7, 0.06, 0.205, 0.88, 0.07); box(k, t, 0.06, 0.29, 0.88, 0.25); T(k, t, LOREM, 2.6, 0.06, 0.565, 0.42, 0.18); T(k, t, MORE, 2.6, 0.52, 0.565, 0.42, 0.18); k.r(t.s, 0.06, 0.77, 0.88, 0.17); H(k, t, 'Dates to remember', 4, 0.09, 0.785, 0.8, 0.04, { color: t.onS }); T(k, t, '3 May: open morning\n12 May: summer show\n28 May: last day of term', 2.8, 0.09, 0.835, 0.8, 0.09, { color: t.onS }); return t.bg; },
  Columns(k, c, t) { H(k, t, c.h, 13, 0.06, 0.03, 0.88, 0.11, mid); k.hl(t.ink, 0.06, 0.15, 0.88, 0.5); T(k, t, c.s, 2.6, 0.06, 0.158, 0.88, 0.028, mid); k.hl(t.ink, 0.06, 0.19, 0.88, 0.2); H(k, t, 'Your main headline', 6.4, 0.06, 0.205, 0.88, 0.06, { ...mid, color: t.at }); for (let i = 0; i < 3; i++) { const x = 0.06 + i * 0.3; if (i === 1) { box(k, t, x, 0.29, 0.28, 0.2); T(k, t, MORE, 2.5, x, 0.505, 0.28, 0.2); } else { T(k, t, LOREM, 2.5, x, 0.29, 0.28, 0.26); H(k, t, i ? 'Coming up' : 'In brief', 3.6, x, 0.58, 0.28, 0.035, { color: t.at }); T(k, t, MORE, 2.5, x, 0.62, 0.28, 0.15); } } k.r(t.a, 0, 0.82, 1, 0.18); pic(k, t, c.i, 0.13, 0.91, 0.15, t.a); T(k, t, 'Get in touch\nname@example.com   000 0000 0000', 3.4, 0.25, 0.86, 0.69, 0.1, { valign: 'middle', b: true, color: t.onA }); return t.bg; },
  Sidebar(k, c, t) { k.r(t.a, 0, 0, 0.32, 1); pic(k, t, c.i, 0.16, 0.11, 0.2, t.a); H(k, t, 'In this issue', 4, 0.035, 0.22, 0.25, 0.04, { color: t.onA }); T(k, t, 'Main story\nMeet the team\nDates to remember\nPuzzle page', 2.8, 0.035, 0.27, 0.25, 0.14, { color: t.onA, after: 0.8 }); H(k, t, 'Contact', 4, 0.035, 0.8, 0.25, 0.04, { color: t.onA }); T(k, t, `${WEB}\n${PHONE}`, 2.6, 0.035, 0.845, 0.25, 0.1, { color: t.onA }); H(k, t, lines(c.h, 14), 10, 0.36, 0.035, 0.6, 0.13, { valign: 'middle', color: t.at }); T(k, t, c.s, 2.7, 0.36, 0.175, 0.6, 0.03); H(k, t, 'Your main headline', 5.4, 0.36, 0.23, 0.6, 0.055); box(k, t, 0.36, 0.3, 0.6, 0.23); T(k, t, LOREM, 2.7, 0.36, 0.555, 0.6, 0.12); H(k, t, 'Second story', 4.4, 0.36, 0.7, 0.6, 0.045); T(k, t, MORE, 2.7, 0.36, 0.755, 0.6, 0.12); return t.bg; },
  Cards(k, c, t) { k.r(t.a, 0, 0, 1, 0.3); H(k, t, c.h, 12, 0.06, 0.04, 0.7, 0.11, { valign: 'middle', color: t.onA }); T(k, t, c.s, 3, 0.06, 0.16, 0.7, 0.03, { color: t.onA }); pic(k, t, c.i, 0.87, 0.1, 0.17, t.a); [[0.06, 0.22], [0.51, 0.22], [0.06, 0.6], [0.51, 0.6]].forEach(([x, y], i) => { k.s(2, t.dark ? t.s : '#ffffff', x, y, 0.43, 0.35, { adj: [900], line: { color: t.s, w: 0.2 * k.u } }); const q = t.dark ? t.s : '#ffffff'; k.r(t.s, x + 0.02, y + 0.02, 0.39, 0.12); pic(k, t, ['star', c.i, 'heart', 'bell'][i], x + 0.215, y + 0.08, 0.13, t.s); H(k, t, ['Main story', 'What’s new', 'Thank you', 'Coming up'][i], 4, x + 0.025, y + 0.15, 0.38, 0.045, { color: on(q, t.a, t.ink) }); T(k, t, i % 2 ? MORE : LOREM.slice(0, 91), 2.6, x + 0.025, y + 0.2, 0.38, 0.13, { color: on(q, t.ink) }); }); return t.bg; },
};
// ---- tickets and labels ------------------------------------------------------------------------
const cut = (k, t, x) => { for (let i = 0; i < 12; i++) k.vl(t.bg, x, 0.02 + i * 0.083, 0.045, 0.5); };
const TICK = {
  Stub(k, c, t) { k.r(t.a, 0, 0, 1, 1); cut(k, t, 0.74); pic(k, t, c.i, 0.13, 0.5, 0.5, t.a); H(k, t, c.h, 17, 0.27, 0.16, 0.44, 0.36, { valign: 'middle', color: t.onA }); T(k, t, c.s, 7, 0.27, 0.58, 0.44, 0.26, { color: t.onA }); T(k, t, 'No. 0001', 9, 0.76, 0.2, 0.22, 0.2, { ...mid, b: true, color: t.onA }); T(k, t, 'Admit one', 7, 0.76, 0.6, 0.22, 0.2, { ...mid, color: t.onA }); return t.bg; },
  Bordered(k, c, t) { k.frame(t.a, 0.05, 1.2); k.r(t.a, 0.8, 0.028, 0.172, 0.944); pic(k, t, c.i, 0.886, 0.4, 0.38, t.a); T(k, t, 'No. 0001', 6, 0.81, 0.7, 0.152, 0.18, { ...mid, b: true, color: t.onA }); H(k, t, c.h, 20, 0.06, 0.15, 0.7, 0.4, { ...mid, color: t.at }); T(k, t, c.s, 7, 0.06, 0.6, 0.7, 0.24, mid); return t.bg; },
  'Big letters'(k, c, t) { k.r(t.s, 0, 0, 0.2, 1); pic(k, t, c.i, 0.1, 0.5, 0.42, t.s); art(k, t, c.h, 0.24, 0.12, 0.72, 0.46); T(k, t, c.s, 7, 0.24, 0.66, 0.54, 0.22, { valign: 'middle' }); T(k, t, 'No. 0001', 6.4, 0.78, 0.66, 0.18, 0.22, { valign: 'middle', align: 'right', b: true, color: t.at }); return t.bg; },
}, TAG = {
  Round(k, c, t) { k.q(3, t.a, 0.5, 0.5, 0.96); k.q(3, t.bg, 0.5, 0.5, 0.84); k.q(3, null, 0.5, 0.5, 0.8, { line: { color: t.a, w: 0.5 * k.u } }); pic(k, t, c.i, 0.5, 0.29, 0.22); H(k, t, lines(c.h, 11), 11, 0.18, 0.42, 0.64, 0.24, { ...mid, color: t.at }); T(k, t, c.s, 4.6, 0.24, 0.68, 0.52, 0.12, cen); return null; },
  Seal(k, c, t) { k.q(59, t.a, 0.5, 0.5, 0.97); k.q(3, t.s, 0.5, 0.5, 0.74); pic(k, t, c.i, 0.5, 0.31, 0.2, t.s); H(k, t, lines(c.h, 11), 10, 0.22, 0.42, 0.56, 0.2, { ...mid, color: t.onS }); T(k, t, c.s, 4.4, 0.27, 0.64, 0.46, 0.12, { ...cen, color: t.onS }); return null; },
  Square(k, c, t) { k.r(t.a, 0, 0, 1, 0.42); pic(k, t, c.i, 0.5, 0.21, 0.3, t.a); H(k, t, lines(c.h, 13), 13, 0.08, 0.46, 0.84, 0.3, mid); T(k, t, c.s, 5, 0.1, 0.79, 0.8, 0.14, { ...cen, color: t.at }); return t.bg; },
};
// ---- calendars ---------------------------------------------------------------------------------
const monthOf = (k, t, i, x, y, w, h, o = {}) => k.month(calYear(), i, x, y, w, h, { color: t.ink, head: t.at, weekend: t.at, line: t.s, font: t.bf, ...o }), Y = () => String(calYear());
const CALS = {
  'Colour band': [A4L, 12, (k, c, t, i) => { k.r(t.a, 0, 0, 1, 0.18); H(k, t, monthName(i), 12, 0.04, 0.02, 0.6, 0.14, { valign: 'middle', color: t.onA }); H(k, t, Y(), 8, 0.65, 0.02, 0.19, 0.14, { valign: 'middle', align: 'right', color: t.onA }); pic(k, t, c.i, 0.91, 0.09, 0.13, t.a); monthOf(k, t, i, 0.04, 0.21, 0.92, 0.74); return t.bg; }],
  'Picture page': [A4, 12, (k, c, t, i) => { k.r(t.s, 0, 0, 1, 0.45); k.q(3, i % 2 ? t.b : t.a, 0.5, 0.225, 0.52); pic(k, t, c.pics[i % c.pics.length], 0.5, 0.225, 0.36, i % 2 ? t.b : t.a); H(k, t, monthName(i), 11, 0.07, 0.47, 0.6, 0.09, { valign: 'middle', color: t.at }); T(k, t, Y(), 6, 0.67, 0.47, 0.26, 0.09, { valign: 'middle', align: 'right' }); monthOf(k, t, i, 0.07, 0.575, 0.86, 0.385, { size: 2.4 }); return t.bg; }],
  'Year at a glance': [A4, 1, (k, c, t) => { k.r(t.a, 0, 0, 1, 0.12); H(k, t, Y(), 12, 0.06, 0.015, 0.5, 0.09, { valign: 'middle', color: t.onA }); pic(k, t, c.i, 0.88, 0.06, 0.13, t.a); for (let i = 0; i < 12; i++) { const x = 0.06 + (i % 3) * 0.305, y = 0.145 + Math.floor(i / 3) * 0.21; T(k, t, monthName(i), 3.4, x, y, 0.27, 0.027, { b: true, align: 'center', color: t.at }); monthOf(k, t, i, x, y + 0.03, 0.27, 0.165, { mini: true, size: 1.7 }); } return t.bg; }],
  'Week planner': [A4L, 1, (k, c, t) => { H(k, t, 'This week', 9, 0.14, 0.035, 0.4, 0.11, { valign: 'middle', color: t.at }); pic(k, t, c.i, 0.08, 0.09, 0.13); T(k, t, 'Week of ____________', 3.6, 0.55, 0.04, 0.41, 0.11, { align: 'right', valign: 'middle' }); for (let i = 0; i < 8; i++) { const x = 0.04 + (i % 4) * 0.2325, y = 0.18 + Math.floor(i / 4) * 0.39, q = i % 2 ? t.b : t.a; k.r(t.s, x, y, 0.222, 0.37); k.r(q, x, y, 0.222, 0.06); T(k, t, i < 7 ? new Date(2024, 0, 1 + i).toLocaleDateString([], { weekday: 'long' }) : 'Notes', 3, x + 0.01, y, 0.2, 0.06, { b: true, valign: 'middle', color: on(q, t.bg, t.ink) }); } return t.bg; }],
};

// ---- occasions: name | headline | second line | picture | moods | extra --------------------------
const WHEN = ['Saturday 14 June, 2 pm', 'Friday 9 May, 7.30 pm', 'Sunday 6 July, 11 am', 'Thursday 18 September, 6 pm', 'Saturday 4 October, 10 am', 'Friday 21 November, 8 pm', 'Sunday 23 March, 3 pm'], WHERE = ['Village Hall, Church Lane', 'The Old Mill, Mill Road', 'Community Centre, High Street', 'Riverside Park', 'Town Library', 'The Market Square', 'Oak Room, Station Road'];
const read = (s) => s.trim().split('\n').map((l) => { const [n, h, s2, i, m, x] = l.split('|'); return { n, h, s: s2, i, m, x }; });
const FLYERS = read(`
Garage sale|Garage sale|Bargains, books, toys and tools|house|fc|Come early for the best finds
Car wash|Car wash|Inside and out by our friendly team|car|fc|All money goes to the youth club
Gym opening|Get fit here|Try every class free for one week|weight|cd|Join at example.com
Pizza night|Pizza night|Wood-fired slices, two for one|pizza|fd|Book a table on 000 0000 0000
Coffee morning|Coffee morning|Hot drinks, home baking and good company|cup|ce|Everyone welcome
Dog walking|Dog walker|Daily walks, puppy visits and pet sitting|paw|fc|Call 000 0000 0000
Piano lessons|Learn piano|Patient teaching for all ages and levels|note|ec|First lesson free
Maths tutor|Maths tutor|Build confidence before the exams|chart|c|name@example.com
Garden care|Garden care|Mowing, planting, hedges and tidy-ups|leaf|cf|Free quotes on 000 0000 0000
Plumber|Plumbing and heating|Leaks, boilers and bathrooms|drop|c|24-hour help on 000 0000 0000
Handyman|Handy help|No job too small|tools|cf|Call 000 0000 0000
Art class|Art class|Paint, print and draw with us|palette|fe|Materials included
Book club|Book club|One good book each month|book|ec|New readers always welcome
Craft fair|Craft fair|Forty stalls of handmade gifts|gift|fe|Free entry
Farmers market|Farmers market|Fresh, local and in season|leaf|cf|Every Saturday, rain or shine
Photo walk|Photo walk|Bring any camera, even your phone|camera|cd|Free, but please book
Quiz night|Quiz night|Teams of up to six|bolt|fd|2 per person, prizes to win
Jazz night|Jazz night|Live trio and late bar|note|de|Tickets at the door
Open mic|Open mic|Songs, poems and stories|star|fd|Sign up from 7 pm
Football trials|Football trials|Under 11s to under 16s|ball|fc|Bring boots and water
Swim lessons|Swim lessons|Small groups in warm water|drop|cf|Book at example.com
Holiday club|Holiday club|Games, crafts and trips for ages 5 to 11|sun|f|Places are limited
Computer help|Computer help|Slow laptop? We can fix it|screen|cd|Call 000 0000 0000
Charity gala|Charity gala|Dinner, music and an auction|crown|ed|Tickets at example.com
Blood drive|Give blood|One hour can save three lives|drop|c|Book your slot today
Cycle ride|Cycle ride|An easy 15 miles with a cake stop|bike|fc|Helmets required
Plant sale|Plant sale|Seedlings, herbs and hanging baskets|flower|fe|Cash or card
Pet adoption|Adopt a friend|Meet cats and dogs looking for a home|paw|f|Ask our team for a visit
Travel talk|Travel talk|Mountains, trains and night skies|peaks|dc|Free with refreshments
Wine tasting|Wine tasting|Six glasses with bread and cheese|glass|ed|Over 18s only
Winter market|Winter market|Lights, gifts and hot chocolate|flake|ed|Free parking after 5 pm
Easter egg hunt|Easter egg hunt|Follow the clues and find the eggs|egg|f|Bring a basket
Bonfire night|Bonfire night|Fireworks, food and music|bolt|df|Gates open at 6 pm
Carol service|Carol service|Sing along by candlelight|candle|ed|Mince pies afterwards
Spring clean|Spring clean day|Help us tidy the park|leaf|cf|Gloves and bags provided
Recycling day|Recycle more|What goes in which bin|drop|c|See example.com for dates
First aid course|First aid course|Learn skills that save lives|plus|c|Certificate included
Summer sale|Summer sale|Up to half price in every department|sun|f|Ends Sunday
Black Friday|Black Friday|One day of our biggest offers|bolt|d|While stocks last
Hair salon offer|New look?|A free treatment with every cut|star|ef|Quote this flyer
Café opening|Now open|Coffee, cakes and all-day breakfast|cup|ce|Free pastry with your first coffee
Bakery|Fresh today|Bread, buns and birthday cakes|cake|ef|Baked from 5 am
Moving company|On the move?|Homes and offices, near or far|car|c|Free quote on 000 0000 0000
Language class|Say hello|Evening classes for beginners|flag|cf|Ten weeks, small groups`);
const POSTERS = read(`
Science fair|Science fair|Experiments you can touch|bolt|fc|Free entry
School play|The school play|A comedy in two acts|star|fe|Tickets from the office
Sports day|Sports day|Races, relays and a picnic|flag|f|Bring sun cream and water
Read more|Read more|Every book is a new place|book|ec|Your library
Wash your hands|Wash your hands|Twenty seconds with soap|drop|c|Thank you
Quiet please|Quiet please|People are working|moon|ce|Phones on silent
Save energy|Lights off|The last one out switches off|bolt|cd|Every bit helps
Recycle|Recycle|Paper, tins, glass and plastic|leaf|cf|Think before you bin it
Be kind|Be kind|It costs nothing|heart|fe|Pass it on
Dream big|Dream big|Start small and start today|star|fd|You can do it
Keep going|Keep going|One step, then the next|peaks|cd|Small steps count
Summer festival|Summer festival|Three stages and forty bands|sun|fd|Tickets at example.com
Rock concert|Loud and live|One night only|bolt|d|Doors open 7 pm
Classical concert|An evening of strings|Works for quartet|note|e|Free programme
Food festival|Food festival|Taste the whole street|pizza|f|Free entry
Coffee poster|But first, coffee|Freshly ground every morning|cup|ce|Ask for our house blend
Cat show|The cat show|Whiskers, tails and rosettes|paw|fe|Judging from noon
Dog show|The dog show|Waggiest tail wins|paw|f|All breeds welcome
Flower show|Flower show|Roses, dahlias and prize vegetables|flower|ef|Entries by 9 am
Car show|Classic car show|Polished chrome and old engines|car|ed|Free parking
Bike race|Bike race|Fifty miles, one winner|bike|cd|Road closed 9 am to 1 pm
Cup final|The cup final|Come and cheer us on|ball|fc|Kick-off 3 pm
Space exhibition|Into space|Rockets, rocks and real suits|moon|d|Until 30 September
Dinosaur exhibition|Meet the dinosaurs|Bigger than your bus|egg|f|Until 30 September
Travel poster|Visit the mountains|Fresh air and long views|peaks|ce|Trains every hour
Seaside poster|Down by the sea|Sand, sails and ice cream|sun|f|Only an hour away
Film club|Film club|A classic every Tuesday|ticket|de|Popcorn included
Book launch|The book launch|Meet the author and hear a chapter|book|ec|Signed copies on sale
Winter ball|The winter ball|Dancing until midnight|flake|ed|Dress to sparkle
Health week|Health week|Walk, sleep, eat and talk|heart|cf|Ideas at example.com`);
const INVITES = read(`
First birthday|One today!|Join us for Mia’s first birthday|cake|f|RSVP to 000 0000 0000
18th birthday|Eighteen!|Help Alex celebrate in style|star|fd|RSVP by 1 June
21st birthday|Twenty-one|A party for Jordan|glass|de|RSVP by 1 June
40th birthday|Forty and fabulous|Dinner and dancing with Sam|crown|ed|RSVP by 1 June
60th birthday|Sixty years young|Raise a glass to Pat|glass|e|No presents please
Surprise party|Shh! A surprise|Chris has no idea, so keep it quiet|gift|f|Please arrive by 6.30 pm
Pool party|Pool party|Bring a towel and a friend|sun|f|RSVP to 000 0000 0000
Barbecue|Fire up the grill|Burgers, salads and lawn games|pizza|f|Bring something to drink
Wedding|Clara and James|invite you to their wedding|rings|e|Dinner and dancing to follow
Save the date|Save the date|Nina and Tom are getting married|heart|e|Invitation to follow
Engagement party|We said yes!|Celebrate with Ana and Luke|rings|ef|RSVP by 1 May
Anniversary|Fifty golden years|Lunch with Rose and Arthur|rings|ed|RSVP by 1 May
Hen party|The hen do|One last weekend of mischief|crown|f|Wear something pink
Baby shower|A baby shower|for Emma and the bump|balloon|fe|RSVP by 1 March
Gender reveal|He or she?|Come and find out with us|balloon|f|Guess when you arrive
Naming day|Welcome, little one|A naming day for Theo|daisy|e|Lunch afterwards
Christening|A christening|Join us to celebrate Isla|candle|e|Tea and cake afterwards
Housewarming|Our new home|Come and see the place|house|cf|Bring only yourself
Tea party|Tea for two (or ten)|Sandwiches, scones and gossip|cup|ef|Hats encouraged
Cocktail evening|Cocktails at eight|Mixed, shaken and stirred|glass|de|Dress up a little
Dinner party|Come to dinner|Four courses, one long table|candle|de|Tell us about allergies
Games night|Games night|Boards, cards and snacks|bolt|fd|Bring your favourite
Film evening|Film night in|Blankets and popcorn provided|ticket|df|Lights down at 7.30 pm
Halloween|Trick or treat|Costumes, sweets and scares|pumpkin|fd|Come if you dare
Ghost party|A ghostly gathering|Things go bump from seven|ghost|d|Wear a costume
Christmas party|Christmas party|Mulled wine and bad jumpers|tree|ed|Secret gift under 10
New Year party|See in the new year|Fizz and fireworks|bolt|de|Carriages at 1 am
Graduation party|Hats off!|Celebrate Priya’s degree|cap|ec|RSVP by 1 July
Leaving party|So long, Lee|One last round with the team|flag|cf|Cards to the front desk
Retirement|Happy retirement|Thirty years deserve a party|sun|ec|RSVP by 1 May`);
const TRADES = read(`
Florist|Florist|Lily Marsh|flower|ef
Baker|Baker and cake maker|Rosa Finch|cake|fe
Barista|Coffee roaster|Theo Grant|cup|ce
Photographer|Photographer|Iris Cole|camera|cd
Musician|Pianist and composer|Leo Hart|note|de
Personal trainer|Personal trainer|Max Reed|weight|cd
Estate agent|Estate agent|Nora Banks|house|c
Plumber|Plumbing and heating|Ben Waters|drop|c
Electrician|Electrician|Kit Spark|bolt|cd
Handyman|Repairs and odd jobs|Sam Fix|tools|cf
Gardener|Garden design|Ivy Green|leaf|cf
Dog groomer|Dog grooming|Poppy Barker|paw|f
Vet|Veterinary surgeon|Jo Whitlock|paw|c
Artist|Painter and illustrator|Ada Moon|palette|fe
Teacher|Private tutor|Emma Page|book|ce
Accountant|Accountant|Owen Price|chart|c
IT support|IT support|Ravi Shah|screen|cd
Web designer|Web designer|Mila Frost|screen|cd
Jeweller|Jeweller|Pearl Stone|rings|e
Wedding planner|Wedding planner|Grace Bell|heart|e
Party planner|Party planner|Joy Carter|balloon|f
Chef|Private chef|Marco Bruno|pizza|fd
Bar owner|Cocktail bar|Olive Martin|glass|de
Mechanic|Car repairs|Rob Turner|car|cd
Taxi driver|Local taxis|Dev Patel|car|cf
Cyclist|Bicycle workshop|Finn Wheeler|bike|cf
Nurse|Home care nurse|Amy Bright|plus|c
Yoga teacher|Yoga teacher|Luna Day|sun|e
Travel agent|Travel adviser|Skye Miles|peaks|cf
Writer|Writer and editor|Paige Turner|book|ec
Football coach|Football coach|Danny Goal|ball|fc
Candle maker|Handmade candles|Wren Ash|candle|ed`).map((c) => ({ ...c, n: c.n, person: c.s }));
const CARDS = read(`
Birthday|Happy birthday|Have a wonderful day|cake|f
Birthday balloons|Hip hip hooray|It’s your day|balloon|f
Birthday star|Birthday star|Shine on|star|fd
For her birthday|Bloom where you are|Happy birthday|flower|ef
For his birthday|Cheers to you|Happy birthday|glass|de
Thank you|Thank you|You are very kind|flower|ef
Thank you teacher|Thank you, teacher|You made a difference|book|cf
Get well|Get well soon|Thinking of you|daisy|fe
Sympathy|With sympathy|Holding you in our thoughts|leaf|e
Congratulations|Congratulations|You did it|star|fd
Graduation|Well done, graduate|The world is yours|cap|ce
New job|Good luck|They are lucky to have you|chart|cf
New home|Welcome home|Happy new house|house|cf
New baby|Hello, little one|Welcome to the world|balloon|fe
Wedding day|On your wedding day|With love to you both|rings|e
Anniversary|Happy anniversary|Here’s to many more|rings|e
Valentine|Be mine|Happy Valentine’s Day|heart|fe
Love you|I love you|More than cake|heart|f
Mother’s Day|Happy Mother’s Day|Thank you for everything|flower|ef
Father’s Day|Happy Father’s Day|Best one there is|tools|c
Easter|Happy Easter|Hop to it|egg|f
Halloween|Happy Halloween|Stay spooky|pumpkin|df
Bonfire|Remember, remember|Sparkle safely|bolt|d
Christmas|Merry Christmas|And a happy new year|tree|ed
Snowman|Let it snow|Warm winter wishes|snowman|cf
Season’s greetings|Season’s greetings|Peace and joy|flake|ec
New year|Happy new year|Here’s to a good one|bell|de
Miss you|Miss you|See you soon|moon|de`);
const AWARDS = read(`
Achievement|Certificate of achievement|for outstanding work and commitment|star|ce
Completion|Certificate of completion|has completed the course “Course name”|cap|c
Appreciation|Certificate of appreciation|with thanks for your time and care|heart|e
Attendance|Perfect attendance|for being here every single day|sun|f
Employee of the month|Employee of the month|for going the extra mile|crown|cd
Star reader|Star reader|for reading twenty books this year|book|f
Maths award|Maths award|for clear thinking and hard work|chart|cf
Science award|Science award|for curiosity and careful experiments|bolt|fc
Art prize|Art prize|for imagination and skill|palette|f
Music award|Music award|for practice, passion and performance|note|ef
Sports award|Sports award|for teamwork and fair play|ball|fc
Swimming award|Swimming award|has swum 25 metres|drop|cf
Kindness award|Kindness award|for making the day better for others|heart|f
Volunteer award|Volunteer of the year|for giving so much to so many|flag|ce
Best in show|Best in show|for the finest entry of the day|crown|ed
First place|First place|in the annual competition|star|ed`);
const SOCIAL = read(`
Monday mood|Hello, Monday|New week, fresh start|cup|cf
Weekend|It’s the weekend|What are your plans?|sun|f
New post|New on the blog|Read it from the link in our profile|book|c
New arrival|Just landed|Our newest pieces are in|gift|fe
Flash sale|Flash sale|24 hours only|bolt|fd
Giveaway|Win it|Like, follow and tag a friend|gift|f
Now hiring|We’re hiring|Join a small and friendly team|chart|cd
Opening hours|New opening hours|Monday to Saturday, 9 am to 6 pm|bell|c
Quote|Do one thing well|and the rest will follow|star|ed
Tip of the day|Tip of the day|Write one useful tip here|bolt|cf
Behind the scenes|Behind the scenes|See how we make it|camera|cd
Meet the team|Meet the team|Say hello to Robin|smile|f
Customer review|Five stars|“Lovely service, will be back.”|star|ce
Thank you followers|Thank you|One thousand followers|heart|f
Recipe|Try this recipe|Ready in twenty minutes|pizza|f
Drink of the week|Drink of the week|Ask at the bar|glass|de
Workout|Move today|Ten minutes is enough|weight|cd
Pet of the week|Pet of the week|Meet Biscuit|paw|f
Live tonight|Live tonight|Join us at 8 pm|note|d
New listing|Just listed|Three bedrooms and a garden|house|ce
Holiday|We’re on holiday|Back on Monday|peaks|cf
Autumn|Hello, autumn|Slow mornings and warm drinks|leaf|e
Winter|Winter is here|Wrap up warm|flake|ce
Spring|Spring has sprung|Time to plant something|flower|fe
Event reminder|Don’t forget|See you on Saturday|bell|fc
Poll|This or that?|Tell us in the comments|smile|f`);
const MENUS = [
  ['Café menu', 'Café menu', 'Fresh every day', 'cup', 'ce', 'Coffee=2.80,Tea=2.20,Soup of the day=5.50,Toasted sandwich=4.90,Salad bowl=6.40,Slice of cake=3.40,Scone and jam=2.90'], ['Pizza menu', 'Pizza', 'From the wood oven', 'pizza', 'f', 'Margherita=9,Pepperoni=11,Four cheese=11,Garden=10,Hot honey=12,Garlic bread=5,Tiramisu=6'], ['Cocktail menu', 'Cocktails', 'Shaken to order', 'glass', 'd', 'Garden gin=9,Sunrise=8,Old oak=10,Spiced pear=9,Harbour mule=9,No-hangover=6,Virgin mary=5'],
  ['Dessert menu', 'Desserts', 'Save some room', 'cake', 'fe', 'Chocolate tart=7,Apple crumble=6,Lemon posset=6,Cheesecake=7,Ice cream=5,Cheese board=9,Coffee and mints=4'], ['Breakfast menu', 'Breakfast', 'Served until noon', 'sun', 'fc', 'Full breakfast=9,Eggs on toast=6,Pancakes=7,Porridge=4,Fruit and yoghurt=5,Bacon roll=5,Fresh juice=3'], ['Wine list', 'Wine list', 'By the glass or bottle', 'glass', 'e', 'House white=5,House red=5,Dry riesling=7,Pinot noir=8,Rosé=6,Sparkling=8,Dessert wine=6'],
  ['Wedding menu', 'Wedding breakfast', 'Clara and James', 'rings', 'e', 'Smoked salmon=Starter,Tomato tart=Starter,Roast lamb=Main,Wild mushroom pie=Main,Summer pudding=Dessert,Wedding cake=Dessert,Coffee=To finish'], ['Kids menu', 'Kids’ menu', 'For under 12s', 'smile', 'f', 'Fish fingers=5,Mini burger=5,Pasta and cheese=4,Small pizza=5,Carrot sticks=2,Ice cream=2,Milkshake=3'], ['Hair salon prices', 'Price list', 'Cut, colour and care', 'star', 'e', 'Cut and finish=35,Dry cut=25,Full colour=60,Highlights=75,Blow dry=20,Child’s cut=15,Treatment=18'],
  ['Garage prices', 'Price list', 'Honest repairs', 'car', 'cd', 'Oil change=45,Full service=140,Brake check=20,New tyre=65,Battery=80,Air con=55,Car wash=12'], ['Christmas menu', 'Christmas menu', 'Three courses for 28', 'tree', 'ed', 'Winter soup=Starter,Potted prawns=Starter,Roast turkey=Main,Nut roast=Main,Christmas pudding=Dessert,Sherry trifle=Dessert,Mince pie=To finish'], ['Dog groomer prices', 'Price list', 'Wash, trim and fuss', 'paw', 'f', 'Small dog wash=20,Large dog wash=30,Full groom=45,Puppy trim=25,Nail clip=8,Ear clean=8,Bow or bandana=4'],
].map(([n, h, s, i, m, rows]) => ({ n, h, s, i, m, rows: rows.split(',') }));
const PAPERS = read(`
School newsletter|School news|Summer term, issue 3|book|fc
Company newsletter|The team update|Quarter two|chart|c
Church newsletter|Parish news|June and July|candle|e
Club newsletter|Club news|Spring edition|ball|fc
Neighbourhood newsletter|Around our street|Issue 12|house|cf
Garden club newsletter|The potting shed|What to plant now|flower|ef
Travel newsletter|Postcards|Stories from the road|peaks|ce
Charity newsletter|Making a difference|What you helped us do|heart|cf`);
const TICKETS = read(`
Raffle|Raffle|Win a hamper. Draw on 1 December|gift|f
Concert|Live tonight|Doors 7 pm, Town Hall|note|d
Cinema|Film night|Screen 1, 7.30 pm|ticket|d
Football|Match day|Kick-off 3 pm, East Stand|ball|fc
Funfair|Funfair|Good for one ride|star|f
Tombola|Tombola|One go, every number wins a smile|balloon|f
Theatre|On stage|Row C, seat 12|crown|e
Gift voucher|Gift voucher|Worth 25 in our shop|gift|e
Drink token|One free drink|Hand this in at the bar|glass|df
Coffee card|Free coffee|After nine stamps|cup|ce
Lunch voucher|Lunch voucher|One meal deal|pizza|fc
Museum|Museum pass|Valid all day|flag|ce
Boat trip|Boat trip|Leaves the harbour at 2 pm|sun|cf
Santa visit|Meet Santa|Grotto opens 10 am|tree|e`);
const LABELS = read(`
Jam|Strawberry jam|Made in June|heart|fe
Honey|Pure honey|From our own hives|flower|e
Candle|Hand-poured candle|Burns for 30 hours|candle|e
Cookies|Fresh cookies|Best shared|smile|f
Thank you sticker|Thank you|for your order|star|ce
Gift tag|To you, from me|Do not open early|gift|f
Christmas tag|Merry Christmas|To ____ from ____|tree|e
Handmade|Made by hand|with care|leaf|ce`);
const YEARS = read(`
Classic calendar|||star|e
Garden calendar|||flower|ef
Pets calendar|||paw|f
Travel calendar|||peaks|cf
Kids calendar|||balloon|f
Sports calendar|||ball|fc
Kitchen calendar|||cup|ce
Music calendar|||note|d
Night sky calendar|||moon|d
Office calendar|||chart|c
Winter calendar|||flake|ce
Love calendar|||heart|e
School calendar|||book|fc
Sunny calendar|||sun|f`).map((c, i) => ({ ...c, pics: [['star', 'heart', 'moon'], ['flower', 'daisy', 'leaf', 'sun'], ['paw', 'heart', 'house'], ['peaks', 'sun', 'car', 'flag'], ['balloon', 'smile', 'gift', 'star'], ['ball', 'bike', 'weight', 'flag'], ['cup', 'cake', 'pizza', 'glass'], ['note', 'bell', 'star'], ['moon', 'star', 'bolt'], ['chart', 'screen', 'book', 'cup'], ['flake', 'snowman', 'tree', 'candle'], ['heart', 'rings', 'flower', 'gift'], ['book', 'palette', 'cap', 'bell'], ['sun', 'peaks', 'flower', 'smile']][i] }));

// ---- seasons, holidays and life events -----------------------------------------------------------
// name | greeting | card line | event | event line | pictures | themes | search words
const SPECIAL = {
  Seasons: `
Winter|Warm winter wishes|Stay cosy|Winter fair|Hot chocolate, crafts and carols|flake,snowman,moon|Frost,Winter night,Berry frost|snow cold january
Spring|Hello, spring|Fresh starts and longer days|Spring fair|Plants, picnics and music|flower,daisy,leaf|Spring meadow,Blush,Peach fizz|april flowers
Summer|Happy summer|Sun, sea and ice cream|Summer party|Games, grill and good music|sun,icecream,umbrella|Beach,Watermelon,Sunshine,Deep pool|july beach holiday
Fall|Happy fall|Crisp air and golden leaves|Fall festival|Pumpkins, cider and hay rides|maple,acorn,pumpkin|Fall leaves,Harvest night,Maple,Plum orchard|autumn harvest october`,
  Holidays: `
Christmas|Merry Christmas|and a happy new year|Christmas party|Food, carols and good company|tree,bell,candle,gift|Christmas red,Pine,Candy cane|xmas december festive
Christmas snow|Let it snow|Wishing you a cosy Christmas|Christmas market|Gifts, lights and mulled wine|snowman,flake,tree|Frost,Winter night,Candy cane|xmas december festive
Hanukkah|Happy Hanukkah|Eight nights of light|Hanukkah party|Latkes, music and candle lighting|menorah,dreidel,david|Hanukkah blue,Hanukkah night,Silver lights|chanukah hannukah festival of lights jewish
Hanukkah lights|Chag Sameach|Wishing you light and joy|Light the menorah|Join us as we light the candles|dreidel,menorah,candle|Hanukkah night,Hanukkah blue,Silver lights|chanukah hannukah jewish
Eid|Eid Mubarak|Peace, joy and blessings to you|Eid celebration|Good food, family and friends|crescent,lantern,mosque|Eid night,Emerald,Pearl,Rose courtyard|eid al-fitr eid al-adha muslim
Ramadan|Ramadan Kareem|Wishing you a blessed month|Community iftar|Break the fast with us at sunset|lantern,crescent,mosque|Emerald,Eid night,Pearl|ramadan mubarak iftar muslim
Holi|Happy Holi|May your life be full of colour|Holi festival|Colours, music and sweets|powder,flower,drop|Holi powder,Holi splash,Holi sky|festival of colours colors hindu spring
Diwali|Happy Diwali|Light, love and good fortune|Diwali night|Lamps, sweets and fireworks|diya,firework,flower|Festival of lights,Marigold garland,Royal|deepavali hindu festival of lights
Navratri|Happy Navratri|Nine nights of dance and devotion|Garba night|Dance until late in your brightest clothes|daisy,diya,note|Marigold garland,Festival of lights,Holi splash|dandiya garba hindu
Vaisakhi|Happy Vaisakhi|Wishing you a joyful new year|Vaisakhi mela|Food, music and community|sun,flower,flag|Marigold garland,Marigold,Sunshine|sikh harvest
Lunar New Year|Happy New Year|Luck, health and happiness|Lunar New Year feast|Dumplings, lanterns and a lion dance|lantern,firework,flower|Lucky red,Royal,Cherry cola|chinese new year spring festival tet
New Year|Happy New Year|Here’s to a good one|New Year’s Eve party|Count down to midnight with us|firework,bell,star|Midnight gold,Royal,Winter night|nye january
Valentine’s Day|Be mine|You have my heart|Valentine’s dinner|A table for two|heart,flower,star|Blush,Ruby night,Dusty rose|love february romance
St Patrick’s Day|Happy St Patrick’s Day|May luck find you|St Patrick’s party|Music, stew and dancing|clover,note,star|Clover,Pine,Spring meadow|irish shamrock march
Easter|Happy Easter|Wishing you a bright spring|Easter egg hunt|Follow the clues and fill your basket|egg,daisy,leaf|Spring meadow,Pastel party,Lemonade|april eggs
Passover|Happy Passover|Chag Pesach Sameach|Passover seder|A place is set for you|david,leaf,glass|Hanukkah blue,Pearl,Lavender|pesach jewish seder
Rosh Hashanah|Shanah Tovah|A sweet new year to you|New year dinner|Apples, honey and good wishes|david,leaf,bell|Pearl,Hanukkah night,Marigold garland|jewish new year
Mother’s Day|Happy Mother’s Day|Thank you for everything|Mother’s Day lunch|Treat someone special|flower,heart,cup|Blush,Lavender,Dusty rose|mum mom mothers
Father’s Day|Happy Father’s Day|Best one there is|Father’s Day breakfast|Big plates and strong coffee|tools,star,cup|Denim,Graphite,Vintage|dad fathers
Halloween|Happy Halloween|Stay spooky|Halloween party|Costumes, sweets and scares|pumpkin,ghost,moon|Spooky,Harvest night,Electric|october trick or treat
Day of the Dead|Día de los Muertos|Remembering with love|Day of the Dead|Marigolds, music and memories|flower,candle,heart|Marigold garland,Festival of lights,Spooky|dia de muertos mexico november
Thanksgiving|Happy Thanksgiving|Grateful for you|Thanksgiving dinner|Good food and full hearts|maple,pumpkin,acorn|Fall leaves,Harvest night,Plum orchard|november turkey thankful
Bonfire Night|Remember, remember|Sparkle safely|Bonfire and fireworks|Toffee apples and a big fire|firework,bolt,moon|Spooky,Midnight gold,Sunset|guy fawkes november
Fourth of July|Happy Fourth of July|Stars, stripes and sparklers|Fourth of July cookout|Burgers, games and fireworks|firework,star,flag|Poster red,Cobalt,Carnival|independence day usa american
Kwanzaa|Happy Kwanzaa|Unity, family and community|Kwanzaa gathering|Light the candles with us|candle,star,heart|Pine,Harvest night,Christmas red|december african american
Nowruz|Nowruz Mubarak|A new day and a new year|Nowruz celebration|Spring, sweets and good company|flower,sun,leaf|Spring meadow,Rose courtyard,Aqua|persian new year norooz
Pride|Happy Pride|Love is love|Pride party|Come as you are|heart,star,flag|Pride,Electric,Pastel party|lgbt rainbow june
Earth Day|Happy Earth Day|Look after our only home|Earth Day clean-up|Gloves and bags provided|leaf,tree,drop|Clover,Aqua,Spring meadow|april planet environment`,
  'Life events': `
Kids’ birthday|Happy birthday!|Have the best day ever|Birthday party|Games, cake and party bags|cake,balloon,gift|Candy shop,Carnival,Pastel party,Lemonade|child children
First birthday|One today!|Happy first birthday|First birthday party|Cake, cuddles and photos|cake,star,balloon|Pastel party,Peach fizz,Aqua|1st baby
Birthday|Happy birthday|Wishing you a brilliant year|Birthday drinks|Raise a glass with us|cake,star,gift|Tangerine,Berry crush,Cobalt,Midnight gold|adult
Teen birthday|Level up|Another year cooler|Birthday bash|Music, pizza and games|bolt,note,pizza|Electric,Graphite,Holi splash|16th 13th sixteen
Milestone birthday|Cheers to you|Here’s to many more|A big birthday|Dinner, dancing and stories|star,crown,cake|Midnight gold,Royal,Copperplate|18th 21st 30th 40th 50th 60th 70th
Wedding|Congratulations|To the happy couple|Clara and James|invite you to their wedding|rings,heart,flower|Ivory lace,Dusty rose,Midnight gold,Nordic|marriage bride groom
Rustic wedding|To you both|Love, laughter and ever after|Hannah and Will|are getting married|leaf,rings,daisy|Mocha,Terracotta,Vintage|marriage barn country
Save the date|Can’t wait|So happy for you both|Save the date|Nina and Tom are getting married|heart,rings,bell|Dusty rose,Ivory lace,Lavender|wedding
Engagement|You said yes!|Congratulations on your engagement|Engagement party|Celebrate with Ana and Luke|rings,heart,star|Blush,Plum wine,Ivory lace|proposal
Bridal shower|To the bride|Love and best wishes|Bridal shower|Tea, treats and advice|flower,rings,gift|Blush,Dusty rose,Orchid|hen bachelorette
Anniversary|Happy anniversary|Still the best team|Anniversary party|Celebrate the years with us|rings,heart,star|Royal,Ivory lace,Ruby night|silver golden
Baby shower|A little one is coming|So much love to all of you|Baby shower|Games, gifts and tiny socks|pram,balloon,star|Peach fizz,Aqua,Pastel party|expecting
New baby|Hello, little one|Welcome to the world|Meet the baby|Drop in for tea and cuddles|pram,moon,heart|Arctic,Blush,Lavender|birth announcement
Gender reveal|He or she?|We can’t wait to meet you|Gender reveal|Guess, then pop the balloon|balloon,pram,heart|Pastel party,Flamingo,Candy shop|boy girl
Christening|God bless|On your special day|Christening|Join us at the font and for lunch|dove,candle,flower|Arctic,Ivory lace,Quiet grey|baptism
First communion|With blessings|On your first communion|First communion|A celebration for Sofia|dove,candle,book|Ivory lace,Arctic,Lavender|church
Bar mitzvah|Mazel tov|On your bar mitzvah|Bar mitzvah|Celebrate with Noah|david,book,star|Hanukkah blue,Hanukkah night,Slate|jewish
Bat mitzvah|Mazel tov!|On your bat mitzvah|Bat mitzvah|Celebrate with Leah|david,flower,star|Lavender,Hanukkah blue,Orchid|jewish
Quinceañera|Feliz quince|Fifteen and shining|Mis quince años|A night for Valentina|crown,flower,star|Orchid,Royal,Dusty rose|15th latina
Graduation|Well done, graduate|The world is yours|Graduation party|Hats off to Priya|cap,star,book|Midnight gold,Cobalt,Denim|class of degree
New home|Happy new home|May it be full of laughter|Housewarming|Come and see the place|house,leaf,cup|Nordic,Terracotta,Tangerine|moving
Retirement|Happy retirement|Every day is Saturday now|Retirement party|Thirty years deserve a toast|sun,peaks,cup|Beach,Vintage,Denim|leaving work
Farewell|We’ll miss you|Go and do great things|Farewell drinks|One last round with the team|flag,peaks,heart|Aqua,Slate,Sunset|leaving goodbye
Reunion|Good to see you|It has been too long|Family reunion|Old stories and new faces|tree,house,heart|Vintage,Clover,Denim|class school
Get well|Get well soon|Thinking of you|Coffee and company|A friendly face and a hot drink|daisy,cup,sun|Lemonade,Peach fizz,Aqua|recovery
In memory|With sympathy|Holding you in our thoughts|A celebration of life|Please join us to remember Rose|dove,leaf,candle|Quiet grey,Lavender,Arctic|funeral memorial condolence`,
};
const KINDS = [ // kind, size, looks, layouts, how many
  ['flyer', A5, SHEET, ['Banner', 'Waves', 'Glow', 'Slope', 'Corners', 'Side stripe'], 1], ['poster', POST, SHEET, ['Poster', 'Big letters', 'Burst', 'Ribbon', 'Spotlight'], 1], ['invitation', INV, SHEET, ['Framed', 'Window', 'Sprinkle', 'Ribbon', 'Spotlight', 'Waves', 'Big letters'], 2],
  ['card', INV, GREET, Object.keys(GREET), 3], ['post', SQ, POSTS, Object.keys(POSTS), 2], ['gift tag', LABEL, TAG, Object.keys(TAG), 1],
];
function special(out) {
  let n = 0;
  for (const [group, text] of Object.entries(SPECIAL)) for (const line of text.trim().split('\n')) {
    const [name, greet, wish, event, about, pics, looks, words] = line.split('|'), ps = pics.split(','), ts = looks.split(',').map((x) => THEMES.find((t) => t.name === x)); let j = 0; n++;
    for (const [kind, size, set, lay, count] of KINDS) for (let v = 0; v < count; v++) {
      const look = lay[(n * 2 + v * 3) % lay.length], t = ts[(j + n) % ts.length], i = ps[j % ps.length], party = set === SHEET || (kind === 'post' && v === 1), sad = name === 'In memory', c = dated({ n: name, h: party ? event : greet, s: party ? about : wish, i, x: sad ? 'Family flowers only' : kind === 'invitation' ? 'RSVP to 000 0000 0000' : 'Everyone welcome' }, n + j); j++;
      const kindName = sad && kind === 'gift tag' ? 'label' : kind; out.push({ group, name: `${name} ${kindName}, ${look.toLowerCase()}`, size, pages: 1, make: (k) => set[look](k, c, t), words: `${c.h} ${c.s} ${ps.join(' ')} ${t.name} ${t.words} ${words} ${t.dark ? 'dark' : 'light'}`.toLowerCase() });
    }
  }
}

// ---- putting them together ---------------------------------------------------------------------
/** `count` layouts per occasion, each with its own theme that suits the occasion's mood. */
function collect(out, group, size, set, list, count, seed, prep = (c) => c) {
  const names = Object.keys(set);
  list.forEach((c, i) => {
    const fit = THEMES.filter((t) => [...c.m].some((m) => t.mood.includes(m))), used = new Set();
    for (let v = 0; v < count; v++) {
      const look = names[(i + v * (names.length % 2 && names.length % 3 ? 2 : 1) + seed) % names.length]; let j = (i * 5 + v * 7 + seed * 3) % fit.length; while (used.has(j)) j = (j + 1) % fit.length; used.add(j); const t = fit[j], d = prep(c, i);
      const s = set[look], [sz, pages, make] = Array.isArray(s) ? s : [size, 1, s]; out.push({ group, name: `${c.n}, ${look.toLowerCase()}`, size: sz, pages, make: (k, p) => make(k, d, t, p), words: `${c.h} ${c.s} ${c.i} ${t.name} ${t.words} ${t.dark ? 'dark' : 'light'}`.toLowerCase() });
    }
  });
}
const only = (set, ...names) => Object.fromEntries(names.map((n) => [n, set[n]])), SERVICE = /^(gym opening|dog walking|piano|maths tutor|garden care|plumber|handyman|holiday club|computer help|hair salon offer|café opening|bakery|moving|swim|pet adoption|recycling|summer sale|language)/i, NOTICE = /^(read more|wash|quiet|save energy|recycle|be kind|dream|keep going|coffee poster|travel poster|seaside|health week)/i, SHOW = /exhibition$/i,
  fixed = (n) => (SERVICE.test(n) ? 'Call 000 0000 0000\nname@example.com' : NOTICE.test(n) ? 'Your organisation\nexample.com' : SHOW.test(n) ? 'Open daily, 10 am to 5 pm\nCity Museum' : null),
  dated = (c, i) => ({ ...c, ...(SERVICE.test(c.n) && /000|@/.test(c.x) && { x: 'example.com' }), d: fixed(c.n) ?? `${SEASON.find(([r]) => r.test(`${c.n} ${c.h}`))?.[1] ?? WHEN[(i * 3) % WHEN.length]}\n${WHERE[(i * 5 + 2) % WHERE.length]}` });
/** Sample dates that suit the time of year. Festivals that move each year only say "Date and time". */
const SEASON = [[/hanukkah|menorah|\beid\b|ramadan|iftar|holi\b|diwali|navratri|garba|lunar|easter|passover|rosh|mother|father|thanksgiving|carnival/i, 'Date and time here'], [/new year.s eve|see in the new|new year(,|$| party)/i, '31 December, 9 pm'], [/christmas|carol|winter market|santa/i, 'Saturday 13 December, 3 pm'], [/winter ball|snow|winter/i, 'Saturday 17 January, 2 pm'], [/black friday/i, 'Friday 28 November, from 8 am'], [/bonfire/i, '5 November, 6 pm'], [/halloween|trick or treat|ghost/i, '31 October, 7 pm'], [/day of the dead/i, '2 November, 5 pm'], [/fall|autumn|harvest/i, 'Saturday 11 October, 11 am'],
  [/valentine/i, '14 February, 7 pm'], [/patrick/i, '17 March, 7 pm'], [/nowruz/i, '20 March, 6 pm'], [/spring/i, 'Saturday 5 April, 10 am'], [/vaisakhi/i, '14 April, noon'], [/earth day/i, '22 April, 10 am'], [/fourth of july/i, '4 July, 2 pm'], [/kwanzaa/i, '26 December, 5 pm'], [/pride/i, 'Saturday 28 June, noon'], [/summer|pool|sun\b|sea\b|barbecue|grill/i, 'Saturday 12 July, 2 pm']];
export function collections() {
  const out = []; special(out);
  collect(out, 'Flyers', A5, only(SHEET, 'Banner', 'Side stripe', 'Spotlight', 'Corners', 'Big letters', 'Halves', 'Photo', 'Blocks', 'Slope', 'Waves', 'Burst', 'Glow', 'Quiet'), FLYERS, 5, 0, dated);
  collect(out, 'Posters', POST, only(SHEET, 'Poster', 'Quiet', 'Burst', 'Blocks', 'Glow', 'Halves', 'Big letters', 'Slope', 'Spotlight', 'Ribbon', 'Corners'), POSTERS, 5, 2, dated);
  collect(out, 'Invitations', INV, only(SHEET, 'Framed', 'Window', 'Sprinkle', 'Waves', 'Big letters', 'Ribbon', 'Banner', 'Photo', 'Glow', 'Spotlight', 'Side stripe'), INVITES, 5, 4, dated);
  collect(out, 'Business cards', CARD, BIZ, TRADES, 5, 1, (c) => ({ ...c, n: c.person }));
  collect(out, 'Greeting cards', INV, GREET, CARDS, 5, 3);
  collect(out, 'Certificates', A4L, CERT, AWARDS, 4, 2);
  collect(out, 'Social and screen', SQ, POSTS, SOCIAL, 4, 5);
  collect(out, 'Menus', A5, MENU, MENUS, 4, 1);
  collect(out, 'Newsletters', A4, NEWS, PAPERS, 4, 2);
  collect(out, 'Tickets and labels', TICKET, TICK, TICKETS, 3, 1); collect(out, 'Tickets and labels', LABEL, TAG, LABELS, 3, 4);
  collect(out, 'Calendars', A4, CALS, YEARS, 4, 6);
  return out;
}
