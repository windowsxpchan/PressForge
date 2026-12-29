/* A hundred quieter designs for social media: few colours, hairlines, wide margins and strong type. The pictures are drawn as one
 * group each, so Replace swaps them for a photo in one go. SPDX-License-Identifier: AGPL-3.0-only */
import { group } from './model.js';
import { blend, solid } from './template-kit.js';

const SIZES = { sq: [810, 810], pt: [810, 1012.5], st: [810, 1440], ls: [900, 471] };
/** bg page, ink words, ac accent, ph the tones of the picture from light to deep. */
const LOOKS = {
  Bone: ['#f4f0ea', '#1c1a17', '#9a4d30', '#e6dccf', '#c9b59f', '#8f755d'], Noir: ['#121315', '#f3f1ec', '#cfae70', '#55565c', '#2c2d32', '#1b1c20'], Sage: ['#e9ece4', '#21302a', '#48644e', '#cfd8c9', '#9fb09a', '#5f7866'], Cobalt: ['#f5f6f8', '#10182b', '#1f47d8', '#dbe2f3', '#97abdc', '#3c5cc4'],
  Clay: ['#efe3d9', '#3a1f17', '#96401f', '#e6c6b2', '#c78f6f', '#8f4e33'], Tide: ['#0f1b2d', '#eef2f7', '#8fb6e6', '#4a6488', '#2a405f', '#182a44'], Stone: ['#e6e4e0', '#1a1a1a', '#59554f', '#d2cec7', '#a7a29a', '#6d6861'], Olive: ['#2b2f23', '#f1eddf', '#d0bd74', '#717a5a', '#4b523b', '#363b2b'],
  Blush: ['#f6e9e6', '#3b2226', '#9b3b4a', '#ecccc7', '#d29f9c', '#99606a'], Plum: ['#2a1526', '#f6eaf0', '#e39dbf', '#7b4a70', '#53304b', '#3a1d35'], White: ['#ffffff', '#0d0d0d', '#c8321d', '#e3e3e3', '#b9b9b9', '#747474'], Pine: ['#0d3236', '#e9f3f1', '#8fd0c0', '#3f7a7d', '#225457', '#154144'],
};
const FACES = { serif: ['Georgia', 'Segoe UI'], book: ['Palatino Linotype', 'Segoe UI'], bold: ['Segoe UI Semibold', 'Segoe UI'], light: ['Segoe UI Light', 'Segoe UI'], tech: ['Bahnschrift', 'Bahnschrift'], soft: ['Constantia', 'Candara'] };

// ---- parts -------------------------------------------------------------------------------------
/** A still life in the tones of the design. It stands where a photo goes. */
export function photo(k, p, x, y, w, h, v = 0) {
  const from = k.out.length, W = w * k.w, H = h * k.h, m = Math.min(W, H), [a, b, c] = p.ph, R = (f, fx, fy, fw, fh) => k.r(f, x + w * fx, y + h * fy, w * fw, h * fh), ball = (f, cx, cy, z) => k.s(3, f, x + (cx * W - z * m / 2) / k.w, y + (cy * H - z * m / 2) / k.h, z * m / k.w, z * m / k.h), arch = (f, cx, top, wide, foot) => { const z = wide * m; k.s(3, f, x + (cx * W - z / 2) / k.w, y + (top * H) / k.h, z / k.w, z / k.h); k.r(f, x + (cx * W - z / 2) / k.w, y + (top * H + z / 2) / k.h, z / k.w, Math.max(0, foot * H - top * H - z / 2) / k.h); };
  if (v < 6) R(blend(v % 2 ? 60 : 120, a, b), 0, 0, 1, 1);
  if (v === 0) { R(blend(90, b, c), 0, 0.74, 1, 0.26); arch(c, 0.62, 0.16, 0.5, 0.74); arch(b, 0.62, 0.23, 0.37, 0.74); ball(blend(135, a, c), 0.34, 0.74 - (0.13 * m) / H, 0.32); }
  if (v === 1) { ball(blend(90, p.ac, a), 0.5, 0.46, 0.52); R(blend(90, c, b), 0, 0.6, 1, 0.4); for (let i = 0; i < 4; i++) R(a, 0.5 - 0.19 + i * 0.045, 0.66 + i * 0.065, 0.38 - i * 0.09, 0.008); }
  if (v === 2) { R(b, 0, 0.8, 1, 0.2); const box = (cx, bw, top, f) => k.r(f, x + (cx * W - (bw * m) / 2) / k.w, y + h * top, (bw * m) / k.w, h * (0.8 - top)); box(0.38, 0.34, 0.56, blend(0, c, b)); box(0.66, 0.26, 0.68, blend(0, b, c)); ball(blend(135, a, c), 0.38, 0.56 - (0.13 * m) / H, 0.26); ball(blend(135, p.ac, c), 0.66, 0.68 - (0.07 * m) / H, 0.14); }
  if (v === 3) { for (const [z, f] of [[0.86, b], [0.68, a], [0.5, b], [0.32, c], [0.15, p.ac]]) ball(f, 0.5, 0.5, z); }
  if (v === 4) { ball(blend(90, p.ac, a), 0.3, 0.34, 0.3); for (let i = 0; i < 5; i++) R(blend(90, i % 2 ? b : a, c), i * 0.2, 0.84 - i * 0.12, 0.2, 0.16 + i * 0.12); }
  if (v === 6) { const top = Math.min(0.5, (W / 2 / H)); k.s(3, a, x, y, w, w * k.w / k.h); k.r(a, x, y + h * top, w, h * (1 - top)); k.r(blend(90, b, c), x, y + h * 0.8, w, h * 0.2); ball(blend(120, p.ac, b), 0.62, 0.8 - (0.42 * m) / H, 0.4); ball(blend(135, b, c), 0.36, 0.8 - (0.16 * m) / H, 0.32); }
  if (v === 5) { R(c, 0, 0.7, 1, 0.3); ball(b, 0.7, 0.28, 0.24); for (const [cx, z, top, f] of [[0.3, 0.52, 0.34, c], [0.62, 0.4, 0.48, blend(90, b, c)]]) k.s(5, f, x + (cx * W - (z * m) / 2) / k.w, y + h * top, (z * m) / k.w, h * (0.701 - top)); }
  const g = group(k.out.splice(from)); g.name = 'Photo'; k.out.push(g); return g;
}
/** Wide banners are seen small, so their small print is larger. */
const big = (k) => (k.w > k.h * 1.3 ? 1.25 : 1);
const label = (k, p, t, x, y, w, o = {}) => k.t(t.toUpperCase(), 2.7 * big(k), x, y, w, 0.05, { font: p.b, color: p.ac, b: p.b === 'Segoe UI', spacing: 0.42 * k.u, ...o });
const head = (k, p, t, size, x, y, w, h, o = {}) => k.t(t, size, x, y, w, h, { font: p.f, color: p.ink, sp: p.f === 'Georgia' || p.f === 'Constantia' ? 0.95 : 0.9, ...o });
const body = (k, p, t, x, y, w, h, o = {}) => k.t(t, 4 * big(k), x, y, w, h, { font: p.b, color: p.ink, sp: 1.1, ...o });
const foot = (k, p, t, x, y, w, o = {}) => k.t(t, 3.2 * big(k), x, y, w, 0.055, { font: p.b, color: p.ink, ...o });
const rule = (k, p, x, y, w, c = p.ink) => k.hl(c, x, y, w, 0.13), up = (k, p, x, y, h, c = p.ink) => k.vl(c, x, y, h, 0.13), mid = { align: 'center' }, list = (c) => c.n.split(';').map((s) => s.trim());
/** Shorter sides as a fraction of the page, so that margins look even. */
const mx = (k, v) => (v * k.m) / k.w, my = (k, v) => (v * k.m) / k.h;

// ---- layouts: c.l label, c.h headline, c.s line, c.x foot, c.n figure or list ---------------------
const L = {
  gallery(k, c, p, i) { const a = mx(k, 0.07), b = my(k, 0.07); photo(k, p, a, b, 1 - 2 * a, 0.53, i); label(k, p, c.l, a, b + 0.555, 0.6); head(k, p, c.h, 8.5, a, b + 0.6, 0.55, 0.9 - 2 * b - 0.53); body(k, p, c.s, 0.7, b + 0.612, 0.3 - a, 0.2); rule(k, p, a, 0.915, 1 - 2 * a); foot(k, p, c.x, a, 0.925, 0.8); },
  split(k, c, p, i) { const a = mx(k, 0.07), b = my(k, 0.07); photo(k, p, 0.52, 0, 0.48, 1, i); label(k, p, c.l, a, b, 0.49 - a); head(k, p, c.h, 10, a, 0.24, 0.49 - a, 0.4, { valign: 'middle' }); rule(k, p, a, 0.67, 0.12, p.ac); body(k, p, c.s, a, 0.695, 0.45 - a, 0.17); foot(k, p, c.x, a, 0.95 - b, 0.48 - a); },
  masthead(k, c, p, i) { const a = mx(k, 0.06), b = my(k, 0.05); label(k, p, c.l, a, b, 0.5); label(k, p, c.x, 0.5, b, 0.5 - a, { align: 'right', color: p.ink }); rule(k, p, a, b + 0.055, 1 - 2 * a); head(k, p, c.h, 17, a, b + 0.065, 1 - 2 * a, 0.28, { valign: 'middle' }); rule(k, p, a, b + 0.355, 1 - 2 * a); body(k, p, c.s, a, b + 0.365, 0.7, 0.1); photo(k, p, 0, b + 0.47, 1, 0.53 - b, i); },
  statement(k, c, p) { const a = mx(k, 0.08), b = my(k, 0.08); label(k, p, c.l, a, b, 0.7); head(k, p, c.h, 15, a, 0.18, 1 - 2 * a, 0.52, { valign: 'middle' }); rule(k, p, a, 0.77, 1 - 2 * a); body(k, p, c.s, a, 0.79, 0.52, 0.13); foot(k, p, c.x, 0.62, 0.792, 0.38 - a, { align: 'right', color: p.ac }); },
  quote(k, c, p) { const a = mx(k, 0.1), b = my(k, 0.09); k.t('“', 22, a - mx(k, 0.02), b, 0.3, 0.2, { font: 'Georgia', color: p.ac }); head(k, p, c.h, 8.4, a, 0.28, 1 - 2 * a, 0.42, { valign: 'middle', sp: 1.02 }); rule(k, p, a, 0.77, 0.1, p.ac); k.t(c.s, 3.6, a, 0.79, 0.6, 0.06, { font: 'Segoe UI Semibold', color: p.ink }); foot(k, p, c.x, a, 0.845, 0.7); },
  figure(k, c, p) { const a = mx(k, 0.07), b = my(k, 0.07); label(k, p, c.l, a, b, 0.8); k.t(c.n, 44, a, 0.15, 1 - 2 * a, 0.42, { font: p.f, color: p.ac, valign: 'middle', sp: 0.85 }); rule(k, p, a, 0.615, 1 - 2 * a); head(k, p, c.h, 7, a, 0.64, 0.56, 0.22); body(k, p, c.s, 0.65, 0.648, 0.35 - a, 0.22); foot(k, p, c.x, a, 0.95 - b, 0.8); },
  arch(k, c, p) { const t = my(k, 0.13), w = Math.min(0.52, ((0.58 - t) * k.h) / k.w / 1.25); label(k, p, c.l, 0.1, my(k, 0.055), 0.8, mid); photo(k, p, 0.5 - w / 2, t, w, 0.58 - t, 6); head(k, p, c.h, 9.5, 0.08, 0.61, 0.84, 0.2, { ...mid, valign: 'middle' }); body(k, p, c.s, 0.18, 0.82, 0.64, 0.08, mid); foot(k, p, c.x, 0.1, 0.92, 0.8, { ...mid, color: p.ac }); },
  card(k, c, p, i) { photo(k, p, 0, 0, 1, 1, i); const a = mx(k, 0.07), b = my(k, 0.07), w = k.w > k.h * 1.3 ? 0.46 : 0.68, y = 0.5, q = a + mx(k, 0.055); k.r(p.bg, a, y, w, 1 - y - b); label(k, p, c.l, q, y + my(k, 0.05), w - 0.09); head(k, p, c.h, 7.6, q, y + my(k, 0.05) + 0.05, w - 2 * (q - a), 0.19); body(k, p, c.s, q, 0.75, w - 2 * (q - a), 0.095, { }); foot(k, p, c.x, q, 0.935 - b, w - 2 * (q - a), { color: p.ac }); },
  index(k, c, p) { const a = mx(k, 0.08), b = my(k, 0.08), l = list(c), y = 0.4, s = (0.9 - b - y) / l.length; label(k, p, c.l, a, b, 0.8); head(k, p, c.h, 9.4, a, b + 0.05, 1 - 2 * a, y - b - 0.09); l.forEach((t, i) => { rule(k, p, a, y + i * s, 1 - 2 * a); k.t(String(i + 1).padStart(2, '0'), 3, a, y + i * s, 0.12, s, { font: p.b, color: p.ac, valign: 'middle' }); k.t(t, 4.6, a + 0.13, y + i * s, 0.87 - 2 * a, s, { font: p.f, color: p.ink, valign: 'middle' }); }); rule(k, p, a, 0.9 - b, 1 - 2 * a); foot(k, p, c.x, a, 0.92 - b / 2, 0.8); },
  frame(k, c, p) { k.frame(p.ac, 0.05, 0.13); const z = 0.13; k.q(3, null, 0.5, 0.215, z, { line: { color: p.ac, w: 0.13 * k.u } }); k.t(c.n, 4, 0.4, 0.19, 0.2, 0.055, { font: p.f, color: p.ac, align: 'center', valign: 'middle' }); label(k, p, c.l, 0.12, 0.32, 0.76, mid); head(k, p, c.h, 11, 0.12, 0.38, 0.76, 0.28, { ...mid, valign: 'middle' }); rule(k, p, 0.45, 0.685, 0.1, p.ac); body(k, p, c.s, 0.17, 0.71, 0.66, 0.11, mid); foot(k, p, c.x, 0.12, 0.85, 0.76, { ...mid, color: p.ac }); },
  duo(k, c, p, i) { const a = mx(k, 0.06), b = my(k, 0.06); photo(k, p, a, b, 0.4, 0.5, i); photo(k, p, 0.54 - 0.04, 0.44, 0.5 - a, 0.56 - b, (i + 2) % 6); label(k, p, c.l, 0.5, b, 0.5 - a); head(k, p, c.h, 8.4, 0.5, b + 0.05, 0.5 - a, 0.35 - b); body(k, p, c.s, a, b + 0.53, 0.38, 0.2); foot(k, p, c.x, a, 0.95 - b, 0.42, { color: p.ac }); },
  band(k, c, p, i) { photo(k, p, 0, 0, 1, 0.62, i); const a = mx(k, 0.07); k.r(p.ac, 0, 0.62, 1, 0.012); label(k, p, c.l, a, 0.67, 0.5); head(k, p, c.h, 8.6, a, 0.715, 0.52, 0.22); up(k, p, 0.62, 0.68, 0.25); body(k, p, c.s, 0.65, 0.672, 0.35 - a, 0.18); foot(k, p, c.x, 0.65, 0.875, 0.35 - a, { color: p.ac }); },
  disc(k, c, p) { const a = mx(k, 0.08), b = my(k, 0.08); k.q(3, blend(120, p.ph[0], p.ph[2]), 0.7, 0.36, 0.94).name = 'Disc'; label(k, p, c.l, a, b, 0.5, { color: p.ink }); head(k, p, c.h, 14, a, 0.42, 0.84, 0.37, { valign: 'bottom', sp: 1 }); rule(k, p, a, 0.805, 1 - 2 * a); body(k, p, c.s, a, 0.82, 0.56, 0.1); foot(k, p, c.x, 0.66, 0.823, 0.34 - a, { align: 'right' }); },
  columns(k, c, p, i) { const a = mx(k, 0.06), b = my(k, 0.06), w = (1 - 2 * a) / 4; for (let j = 0; j < 4; j++) up(k, p, a + j * w, b, 1 - 2 * b, p.ph[1]); const q = mx(k, 0.018); label(k, p, c.l, a + q, b, w * 2 - q); foot(k, p, c.x, a + 2 * w + q, b, 2 * w - q); photo(k, p, a + w, 0.17, 3 * w, 0.36, i); head(k, p, c.h, 10.5, a + q, 0.56, 4 * w - q, 0.24); body(k, p, c.s, a + 2 * w + q, 0.82, 2 * w - q, 0.12); k.q(3, p.ac, a + q + mx(k, 0.03), 0.85, 0.05); },
  product(k, c, p) { const a = mx(k, 0.07), b = my(k, 0.07); label(k, p, c.l, a, b, 0.5); foot(k, p, c.x, 0.5, b, 0.5 - a, { align: 'right' }); photo(k, p, 0.2, b + 0.08, 0.6, 0.5, 2); head(k, p, c.h, 9, a, 0.69, 0.5, 0.26 - b / 2, { valign: 'middle', sp: 1 }); k.t(c.n, 8, 0.66, 0.69, 0.34 - a, 0.12, { font: p.f, color: p.ac, align: 'right', valign: 'bottom' }); body(k, p, c.s, 0.58, 0.82, 0.42 - a, 0.115, { align: 'right' }); },
  spine(k, c, p, i) { const w = mx(k, 0.13), a = mx(k, 0.07), z = 0.62 * k.h / k.w, hh = my(k, 0.06); k.r(p.ac, 0, 0, w, 1); const o = k.t(c.l.toUpperCase(), 2.7, w / 2 - z / 2, 0.5 - hh / 2, z, hh, { font: p.b, color: p.bg, b: true, spacing: 0.7 * k.u, align: 'center', valign: 'middle' }); o.rot = 270; photo(k, p, w, 0, 1 - w, 0.55, i); head(k, p, c.h, 9.6, w + a * 0.8, 0.59, 0.93 - w - a, 0.22); body(k, p, c.s, w + a * 0.8, 0.815, 0.6, 0.09); foot(k, p, c.x, w + a * 0.8, 0.92, 0.7, { color: p.ac }); },
  checks(k, c, p) { const a = mx(k, 0.08), b = my(k, 0.08), l = list(c), y = 0.43, s = (0.88 - b / 2 - y) / l.length; k.r(p.ph[0], 0, 0, 1, 0.38); const dark = p.dark ? p.bg : p.ink; label(k, p, c.l, a, b, 0.8, { color: p.dark ? '#ffffff' : dark }); head(k, p, c.h, 9, a, b + 0.05, 1 - 2 * a, 0.31 - b, { color: p.dark ? '#ffffff' : dark }); l.forEach((t, i) => { k.q(3, null, a + mx(k, 0.028), y + (i + 0.5) * s, 0.052, { line: { color: p.ac, w: 0.2 * k.u } }); k.q(3, p.ac, a + mx(k, 0.028), y + (i + 0.5) * s, 0.022); k.t(t, 4.4, a + mx(k, 0.09), y + i * s, 1 - 2 * a - mx(k, 0.09), s, { font: p.b, color: p.ink, valign: 'middle' }); }); foot(k, p, c.x, a, 0.94 - b / 2, 0.84, { color: p.ac }); },
  date(k, c, p) { const a = mx(k, 0.08), b = my(k, 0.08), [d, m] = list(c); label(k, p, c.l, a, b, 0.8); k.t(d, 38, a, 0.17, 0.39, 0.38, { font: p.f, color: p.ink, valign: 'middle', sp: 0.85 }); up(k, p, 0.5, 0.2, 0.32); k.t(m, 6.4, 0.54, 0.22, 0.46 - a, 0.28, { font: p.f, color: p.ac, valign: 'middle' }); rule(k, p, a, 0.6, 1 - 2 * a); head(k, p, c.h, 8.8, a, 0.625, 1 - 2 * a, 0.2); body(k, p, c.s, a, 0.835, 0.56, 0.1); foot(k, p, c.x, 0.64, 0.838, 0.36 - a, { align: 'right' }); },
  review(k, c, p, i) { const z = 0.17; for (let j = 0; j < 5; j++) k.q(12, p.ac, 0.5 + mx(k, (j - 2) * 0.055), 0.15, 0.036); head(k, p, c.h, 7.4, 0.12, 0.21, 0.76, 0.4, { ...mid, valign: 'middle', sp: 1.02 }); k.q(3, blend(135, p.ph[0], p.ph[2]), 0.5, 0.715, z).name = 'Photo'; k.t(c.s, 3.7, 0.15, 0.815, 0.7, 0.055, { font: 'Segoe UI Semibold', color: p.ink, align: 'center' }); foot(k, p, c.x, 0.15, 0.87, 0.7, { ...mid, color: p.ac }); },
  pair(k, c, p) { const a = mx(k, 0.07), b = my(k, 0.07), [l, r] = list(c), w = (1 - 2 * a - 0.02) / 2; label(k, p, c.l, a, b, 0.8); head(k, p, c.h, 8, a, b + 0.045, 1 - 2 * a, 0.16); photo(k, p, a, 0.3, w, 0.47, 0); photo(k, p, a + w + 0.02, 0.3, w, 0.47, 4); k.t(l, 3.4, a, 0.782, w, 0.05, { font: 'Segoe UI Semibold', color: p.ink }); k.t(r, 3.4, a + w + 0.02, 0.782, w, 0.05, { font: 'Segoe UI Semibold', color: p.ac }); rule(k, p, a, 0.845, 1 - 2 * a); body(k, p, c.s, a, 0.86, 0.55, 0.09); foot(k, p, c.x, 0.64, 0.863, 0.36 - a, { align: 'right' }); },
  steps(k, c, p) { const a = mx(k, 0.07), b = my(k, 0.07), l = list(c), w = (1 - 2 * a) / l.length; label(k, p, c.l, a, b, 0.8); head(k, p, c.h, 11, a, b + 0.055, 0.9 - a, 0.4 - b); l.forEach((t, i) => { const [x, y] = t.split(':'), q = a + i * w; rule(k, p, q, 0.5, w - 0.025); k.t(String(i + 1), 13, q, 0.51, w - 0.03, 0.15, { font: p.f, color: p.ac }); k.t(x, 3.9, q, 0.675, w - 0.03, 0.055, { font: 'Segoe UI Semibold', color: p.ink }); k.t(y, 3, q, 0.73, w - 0.035, 0.14, { font: p.b, color: p.ink, sp: 1.1 }); }); foot(k, p, c.x, a, 0.95 - b, 0.8, { color: p.ac }); },
  halves(k, c, p, i) { const a = mx(k, 0.08), b = my(k, 0.08); k.r(p.ink, 0, 0, 1, 0.5); label(k, p, c.l, a, b, 0.8, { color: p.bg }); head(k, p, c.h, 12, a, b + 0.05, 1 - 2 * a, 0.41 - b, { color: p.bg, valign: 'bottom', sp: 1 }); photo(k, p, 0.56, 0.5, 0.44, 0.5, i); body(k, p, c.s, a, 0.55, 0.46 - a, 0.2, { }); k.s(2, p.ac, a, 0.96 - b - my(k, 0.075), 0.34, my(k, 0.085)); k.t(c.x, 3.1, a, 0.96 - b - my(k, 0.075), 0.34, my(k, 0.085), { font: 'Segoe UI Semibold', color: p.bg, align: 'center', valign: 'middle' }); },
  cover(k, c, p, i) { const a = mx(k, 0.07), b = my(k, 0.07); photo(k, p, a, b, 1 - 2 * a, 0.4, i); label(k, p, c.l, a, b + 0.43, 0.7); head(k, p, c.h, 11.5, a, b + 0.475, 1 - 2 * a, 0.9 - 2 * b - 0.46); const y = 0.95 - b / 2; for (let j = 0; j < 5; j++) k.q(3, j ? p.ph[1] : p.ac, a + mx(k, 0.012 + j * 0.035), y, 0.018); foot(k, p, c.x, 0.5, y - 0.025, 0.415 - a, { align: 'right', valign: 'middle' }); k.s(13, p.ac, 0.93 - a, y - my(k, 0.016), mx(k, 0.055), my(k, 0.032)); },
  profile(k, c, p) { const a = mx(k, 0.08), b = my(k, 0.08), wide = k.w > k.h * 1.3; k.q(3, blend(120, p.ph[0], p.ph[2]), wide ? 0.78 : 0.68, wide ? 0.5 : 0.33, wide ? 0.72 : 0.5).name = 'Photo'; k.q(3, null, wide ? 0.78 : 0.68, wide ? 0.5 : 0.33, wide ? 0.8 : 0.56, { line: { color: p.ac, w: 0.13 * k.u } }); const y = wide ? 0.22 : 0.62, w = wide ? 0.48 : 1 - 2 * a; label(k, p, c.l, a, b, 0.45); head(k, p, c.h, 9.5, a, y, w, wide ? 0.36 : 0.16, { valign: 'middle' }); rule(k, p, a, y + (wide ? 0.4 : 0.18), 0.1, p.ac); body(k, p, c.s, a, y + (wide ? 0.43 : 0.2), wide ? 0.46 : 0.84, 0.1); foot(k, p, c.x, a, 0.955 - b, 0.5, { color: p.ac }); },
  bars(k, c, p) { const a = mx(k, 0.08), b = my(k, 0.08), l = list(c), y = 0.46, s = (0.9 - b / 2 - y) / l.length; label(k, p, c.l, a, b, 0.8); head(k, p, c.h, 9, a, b + 0.05, 1 - 2 * a, 0.36 - b); l.forEach((t, i) => { const [n, v] = t.split(':'), q = y + i * s, w = 1 - 2 * a; k.t(n, 3.5, a, q, w * 0.75, 0.05, { font: p.b, color: p.ink }); k.t(v + '%', 3.5, a + w * 0.75, q, w * 0.25, 0.05, { font: 'Segoe UI Semibold', color: p.ac, align: 'right' }); k.r(p.ph[p.dark ? 2 : 0], a, q + 0.055, w, my(k, 0.02)); k.r(i ? p.ph[p.dark ? 0 : 2] : p.ac, a, q + 0.055, (w * v) / 100, my(k, 0.02)); }); foot(k, p, c.x, a, 0.945 - b / 2, 0.8); },
};

// layout | size | look | type | name | label | headline | line | foot | figure or list
const TEXT = String.raw`
gallery|sq|Bone|serif|Interiors studio|Interiors|Rooms that breathe|Calm, considered spaces for everyday life.|studio.example.com
gallery|pt|Stone|bold|Architecture portfolio|Project 07|House on the hill|Concrete, larch and a lot of light.|Architects, 2025
gallery|sq|Pine|book|Spa retreat|Wellbeing|Slow down, on purpose|Two days of quiet, water and warm stone.|Book at example.com
gallery|pt|Clay|serif|Ceramics collection|New collection|Made by hand|Forty pieces, thrown and glazed in our studio.|Online from Friday
split|sq|Noir|light|Watch launch|Introducing|Time, refined|A slimmer case. A quieter tick.|Discover more
split|ls|Cobalt|bold|Software launch|New release|Work that flows|Plan, share and finish in one place.|example.com
split|pt|Blush|serif|Bridal boutique|By appointment|The dress edit|Private fittings, six days a week.|Call 000 0000 0000
split|ls|Olive|book|Vineyard tasting|Cellar door|Taste the valley|Guided tastings every weekend.|Reserve a table
masthead|pt|White|serif|Magazine cover|Issue 12|The new quiet|Why the best brands are saying less.|Autumn
masthead|sq|Bone|bold|Journal post|Journal|Less, but better|Notes on making things that last.|No. 04
masthead|st|Clay|serif|Travel story|Field notes|Three days in Lisbon|Tiles, trams and the best coffee in town.|Read
masthead|pt|Sage|soft|Garden journal|In season|The green issue|What to plant now for colour until October.|Spring
statement|sq|Cobalt|bold|Bold claim|Our promise|Good design is good business.|We help small teams look like the best version of themselves.|Studio name
statement|ls|Noir|light|Keynote line|Keynote|The future is already in the room.|Live on stage and online.|Join us
statement|pt|White|bold|Manifesto|What we believe|Make it simple. Make it matter.|Six ideas that guide everything we do.|Read all six
statement|st|Tide|light|Story statement|A thought|Progress is quieter than you think.|Keep going. It adds up.|@yourname
quote|sq|Bone|serif|Founder quote|Quote|We never set out to be bigger. Only better.|Maya Lindqvist|Founder, Studio name
quote|pt|Pine|book|Leadership quote|Quote|The best teams argue well and decide together.|Daniel Okafor|Chief executive
quote|ls|Stone|serif|Press quote|Quote|A small company with a very big idea.|The Weekly Review|March issue
quote|st|Plum|soft|Story quote|Quote|Be patient with yourself. Nothing in nature blooms all year.|Reader favourite|@yourname
figure|sq|White|bold|Big percentage|This year|of customers came back|Thank you for trusting us with the work that matters.|Annual review|94%
figure|pt|Noir|serif|Anniversary figure|Since 2000|years of craft|From one workbench to a team of forty.|Celebrate with us|25
figure|ls|Cobalt|tech|Growth figure|Quarter three|faster to launch|Measured across 200 projects.|Read the report|3×
figure|sq|Clay|serif|Impact figure|Our impact|trees in the ground|One for every order placed this year.|example.com|12k
arch|pt|Blush|book|Skincare launch|Skincare|Soft light, clear skin|A daily serum with four ingredients.|Shop the serum
arch|sq|Bone|serif|Perfume launch|Eau de parfum|After the rain|Cedar, fig and wet stone.|In store now
arch|st|Sage|soft|Yoga studio story|Morning practice|Begin again|Gentle classes at 7 am, every weekday.|Save your mat
arch|pt|Olive|serif|Hotel opening|Now open|The Garden Hotel|Twelve rooms around one old tree.|Book your stay
card|sq|Stone|bold|Property listing|For sale|Riverside loft|Two bedrooms, tall windows, west light.|Viewings by appointment
card|pt|Clay|serif|Restaurant menu launch|New menu|Fire and salt|Seven courses cooked over oak.|Tables from 6 pm
card|ls|Tide|light|Conference banner|Conference|Next in design|Two days, thirty speakers, one city.|Get your ticket
card|st|Noir|book|Gallery story|Exhibition|Shape of silence|Sculpture by nine artists.|Until 30 June
index|sq|Bone|serif|Services list|What we do|Four ways we can help|-|hello@example.com|Brand identity;Websites;Packaging;Photography
index|pt|Cobalt|bold|Tips list|Save this post|Five habits of clear writers|-|@yourname|Start with the point;Use short words;Cut the first line;Read it aloud;Stop when done
index|st|Pine|book|Agenda story|Today|The plan for the day|-|See you there|Welcome and coffee;Morning talks;Long lunch;Workshops;Drinks on the roof
index|pt|White|bold|Lessons list|Lessons learned|What ten years taught us|-|Share your own|Hire for kindness;Say no more often;Write it down;Rest is work
frame|sq|Noir|book|Black tie gala|You are invited|The winter gala|An evening of music and supper for a good cause.|12 December, 7 pm|G
frame|pt|Blush|serif|Wedding announcement|Save the date|Clara and James|Saturday 6 September. Invitation to follow.|The Old Orchard|C&J
frame|ls|Olive|serif|Members evening|Members only|Private view|Meet the makers over a glass of wine.|Thursday, 6.30 pm|M
frame|sq|Bone|book|Thank you post|With thanks|You made this possible|To every customer, partner and friend.|From all of us|T
duo|sq|Clay|serif|Lookbook|Lookbook|Warm days, cool linen|Loose cuts in natural cloth.|See the full edit
duo|pt|Stone|bold|Case study|Case study|A museum, renamed|New name, new signs, twice the visitors.|Read the story
duo|sq|Sage|soft|Florist studio|Studio flowers|Cut this morning|Seasonal stems, tied by hand.|Order by noon
duo|pt|Tide|light|Photography portfolio|Portfolio|Edges of the sea|A year on the north coast.|Prints available
band|sq|Cobalt|bold|Webinar|Free webinar|Brand basics in one hour|Live questions at the end.|Tuesday, noon
band|pt|Noir|serif|Album release|New album|Low tide|Nine songs recorded in one room.|Listen now
band|ls|Bone|serif|Furniture sale|Private sale|The oak edit|Selected pieces, this week only.|Up to 30% off
band|sq|Pine|book|Charity appeal|Appeal|Clean water for all|A small gift goes a very long way.|Give today
disc|sq|Clay|serif|Solstice event|Longest day|Stay for the sunset|Music on the terrace from six.|21 June
disc|pt|Cobalt|bold|Podcast episode|Episode 31|How ideas travel|With guest Amara Bello.|Listen now
disc|st|Blush|soft|Self care story|Sunday reset|Do a little less today|Phone away, kettle on.|@yourname
disc|sq|Noir|light|Eclipse talk|Evening talk|Looking up|An astronomer on wonder and patience.|Free entry
columns|pt|White|bold|Design week|Design week|Form follows people|Talks, tours and open studios across the city.|6 to 12 October
columns|sq|Bone|tech|Studio update|Studio update|We have moved|Same team, more light. Come and see the new place.|14 Mill Lane
columns|pt|Sage|bold|Sustainability report|Report 2025|Half the waste|How we got there, and what comes next.|Read online
columns|sq|Tide|tech|Tech meetup|Meetup 18|Code after dark|Short talks and long conversations.|Thursday, 7 pm
product|sq|Bone|serif|Lamp product|Lighting|The halo lamp|Brass and hand blown glass|In stock|£120
product|pt|Sage|soft|Candle product|Home scent|Fig and cedar|Burns for sixty hours|Refillable|£34
product|sq|Noir|light|Speaker product|Audio|Quiet power|Wireless, for every room|New|£249
product|pt|Blush|book|Jewellery product|Fine jewellery|The dawn ring|Recycled gold, made to order|Limited|£390
spine|sq|Clay|bold|Open house|Open house|Come and look around|Saturday, 11 am to 2 pm. No appointment needed.|22 Harbour Street
spine|pt|Tide|light|Short film night|Film club|A quiet place to land|New voices in short film, with the directors.|Friday, 8 pm
spine|sq|Pine|book|Book launch|Book launch|The slow river|A reading and signing with the author.|City Books, 6 pm
spine|st|White|bold|New arrivals story|New in|The autumn coat|Italian wool in three colours.|Tap to shop
checks|pt|Cobalt|bold|Event checklist|Checklist|Before you launch|-|Save for later|Test it on a phone;Ask three strangers;Check every link;Write the thank you note
checks|sq|Sage|soft|Wellness checklist|Daily reset|Small things that help|-|@yourname|Ten minutes outside;A real lunch break;Water before coffee;Lights out by eleven
checks|sq|Bone|serif|Home buyer checklist|Buyers’ guide|Five things to ask first|-|Talk to our team|How old is the roof?;Which way does it face?;What do bills cost?;Who are the neighbours?
checks|pt|Noir|light|Membership benefits|Membership|Everything included|-|Join from £20 a month|Unlimited classes;Guest passes;Sauna and pool;Personal plan
date|sq|White|bold|Event date|Save the date|Spring open studio|Drop in, look round and stay for a drink.|Free entry|14;May\nWednesday\n6 pm
date|pt|Olive|serif|Dinner date|Supper club|One long table|Five courses with wine from our neighbours.|£65 each|8;November\nSaturday\n7 pm
date|ls|Cobalt|bold|Webinar date|Live online|The year in search|What changed and what to do next.|Register free|21;January\nTuesday\n2 pm
date|sq|Plum|book|Concert date|In concert|Strings by candlelight|A string quartet plays two hours of favourites.|Book early|30;March\nSunday\n8 pm
review|sq|Bone|serif|Client review|-|They listened first, then made something we could never have imagined.|Hannah Price|Owner, Price and Daughters
review|pt|Tide|light|App review|-|The first planner I have kept using for more than a week.|Leo Marsh|App user since 2023
review|sq|Blush|soft|Salon review|-|I walked out feeling like myself again.|Aisha K.|Regular client
review|pt|Stone|bold|Builder review|-|On time, on budget and tidy every single evening.|The Wright family|Kitchen extension
pair|sq|Stone|bold|Before and after|Renovation|From dark to daylight|One wall down, two windows in.|Ten weeks|Before;After
pair|pt|Sage|soft|Garden makeover|Garden design|A yard becomes a room|Gravel, grasses and one good bench.|Get a quote|Before;After
pair|sq|Blush|book|Two shades|Colour story|Which one are you?|Both in soft matt, both new.|Tell us below|Rosewood;Terracotta
pair|pt|Noir|serif|Menu pairing|Pairing notes|Better together|Dark chocolate and an old tawny.|Tonight|The plate;The glass
steps|sq|Cobalt|bold|How it works|How it works|Three steps to a new site|-|Start at example.com|Talk:Tell us what you need.;Shape:We design, you decide.;Launch:Live within a month.
steps|ls|Bone|serif|Process banner|Our process|From sketch to shelf|-|example.com|Draw:Ideas on paper.;Make:Samples in clay.;Fire:Finished by hand.
steps|pt|Pine|book|Coaching steps|Coaching|A calmer way to lead|-|Book a first call|Pause:See what is really going on.;Choose:Pick one thing to change.;Practise:Repeat until it sticks.
steps|sq|White|bold|Recipe steps|Kitchen basics|Perfect coffee at home|-|Save this recipe|Grind:Medium, just before you brew.;Pour:Slowly, in circles.;Wait:Four minutes. No peeking.
halves|sq|Bone|serif|Workshop|Workshop|Learn to throw a pot|A slow Saturday at the wheel for beginners.|Book a place
halves|pt|Cobalt|bold|Hiring designer|We are hiring|Product designer|Join a team of twelve. Work from anywhere in Europe.|Apply now
halves|sq|Sage|soft|Newsletter sign-up|Newsletter|One good letter a month|Ideas, recipes and quiet places. No noise.|Sign up
halves|pt|Clay|serif|Pop-up shop|Pop-up shop|Four days only|Ceramics, linen and coffee under one roof.|Find us
cover|sq|White|bold|Carousel cover|Guide|How to price your work|-|Swipe
cover|pt|Bone|serif|Long read cover|Long read|What makes a house a home?|-|Swipe
cover|sq|Tide|tech|Data story cover|Explainer|AI at work, in five charts|-|Swipe
cover|pt|Olive|book|Recipe cover|Recipe|Sunday roast, slowly|-|Swipe
profile|sq|Cobalt|bold|Meet the team|Meet the team|Priya Nair|Head of design. Collects maps, dislikes meetings.|@yourcompany
profile|ls|Noir|serif|Speaker banner|Speaker|Tomás Rivera|On building slowly in a hurried world.|Main stage, 10 am
profile|pt|Blush|serif|New starter|Welcome|Ella joins the studio|Our new producer keeps every promise on time.|Say hello
profile|sq|Pine|book|Author profile|In conversation|Ruth Adeyemi|The novelist on memory, rivers and rewriting.|Thursday, 7 pm
bars|sq|White|bold|Survey results|We asked, you said|How people like to work|-|1,200 answers, 2025|A mix of both:58;Mostly at home:27;In the office:15
bars|pt|Tide|tech|Market report|Market report|Where the budget goes|-|Full report online|Content:46;Advertising:31;Events:14;Research:9
bars|sq|Clay|serif|Fundraising progress|Appeal update|We are nearly there|-|Give at example.com|New roof:82;Kitchen:64;Garden:35
bars|pt|Sage|bold|Energy report|Energy report|Greener every year|-|Our 2025 report|Solar:52;Wind:33;Grid:15`;

const LABELS = { sq: 'square post', pt: 'portrait post', st: 'story', ls: 'wide banner' };
export function socials() {
  const seen = {};
  return TEXT.trim().split('\n').map((line) => {
    const [lay, size, look, face, name, l, h, s, x, n = ''] = line.split('|'), [bg, ink, ac, ...ph] = LOOKS[look], [f, b] = FACES[face], v = (seen[lay] = (seen[lay] ?? -1) + 1), dark = parseInt(bg.slice(1, 3), 16) < 90, p = { bg, ink, ac, ph, f, b, dark }, c = { l, h, s: s === '-' ? '' : s, x, n: n.replace(/\\n/g, '\n') };
    return { group: 'Social and screen', name, size: SIZES[size], pages: 1, make: (k) => { L[lay](k, c, p, (v * 2 + lay.length) % 6); return solid(bg); }, words: `${LABELS[size]} ${l} ${h} ${s} ${look} ${dark ? 'dark' : 'light'} professional modern minimal elegant premium social media instagram facebook linkedin business`.toLowerCase() };
  });
}
