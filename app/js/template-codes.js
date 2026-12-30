/* Designs built around QR codes and charts. Both stay editable: double-click one to change its address or numbers.
 * Every idea comes in two layouts with different colours. SPDX-License-Identifier: AGPL-3.0-only */
import { solid } from './template-kit.js';
import { qrObject } from './qr.js';
import { chartObject, CLEAR } from './charts.js';

const mm = 72 / 25.4, A4 = [210 * mm, 297 * mm], A5 = [148 * mm, 210 * mm], CARD = [252, 144], CARDV = [144, 252], INV = [360, 504], POST = [1296, 1728], SQ = [810, 810], TALL = [810, 1012.5], STORY = [810, 1440], TICKET = [504, 180], LABEL = [288, 288];
/** bg page, ink words, sub quieter words, ac accent, on words on the accent, soft tiles, at the first of the clear chart colours. */
const L = (bg, ink, sub, ac, soft, at, find) => ({ bg, ink, sub, ac, on: '#ffffff', soft, at, find, dark: false, code: ink }), D = (bg, ink, sub, ac, on, soft, at, find) => ({ bg, ink, sub, ac, on, soft, at, find, dark: true, code: bg });
const PALS = [
  L('#ffffff', '#13233f', '#55627a', '#1c62c4', '#e8f1fd', 0, 'blue white'), D('#17151c', '#f7f4ef', '#c1bab3', '#ffb15c', '#17151c', '#2b2633', 1, 'black orange dark'), L('#f7fcfb', '#10302f', '#4f6b69', '#0b7a6b', '#dcf1ec', 2, 'teal'),
  L('#fff8fa', '#3a1527', '#7a5a68', '#b8336a', '#fbe3ec', 4, 'pink rose'), D('#111a2e', '#f4f7fc', '#b4c0d6', '#6fb1ff', '#0b1424', '#1f2c49', 0, 'navy dark blue'), L('#fffaf5', '#2f1a10', '#755d50', '#c04a12', '#fdeadc', 1, 'orange warm'),
  L('#fbfaff', '#221a44', '#645d80', '#5a3fd0', '#ebe7fc', 6, 'purple violet'), D('#07434b', '#effbfa', '#b5dadb', '#7fe5d3', '#07333a', '#0f5963', 2, 'teal dark'), L('#fffdf6', '#2c2410', '#6d6247', '#946200', '#fdf0cf', 3, 'yellow gold'),
  L('#f6f7f9', '#1a212b', '#5b6571', '#34495e', '#e3e7ec', 0, 'grey plain'), D('#3a1230', '#fff3f7', '#e3c3d3', '#ff9fc0', '#3a1230', '#54204a', 4, 'plum dark pink'), L('#fffafa', '#301414', '#755858', '#c22f30', '#fce4e3', 7, 'red'),
];
const FACES = ['Segoe UI Black', 'Georgia', 'Bahnschrift', 'Segoe UI Semibold', 'Palatino Linotype', 'Trebuchet MS'];

// ---- parts ---------------------------------------------------------------------------------------
/** The words of a code: a web address, wifi:name,password, tel:number, mail:address or card:name,phone,email. */
function codeOf(t) {
  const i = t.indexOf(':'), kind = t.slice(0, i), v = t.slice(i + 1).split(',').map((x) => x.trim());
  if (kind === 'wifi') return { kind, f: { ssid: v[0], pass: v[1] } }; if (kind === 'tel') return { kind: 'phone', f: { tel: v[0] } }; if (kind === 'mail') return { kind, f: { mail: v[0], subject: v[1] ?? '' } }; if (kind === 'card') return { kind: 'contact', f: { name: v[0], tel: v[1], mail: v[2] } };
  return { kind: 'link', f: { url: t } };
}
const X = (k, z) => (z * k.m) / k.w, Y = (k, z) => (z * k.m) / k.h, P = (k, name) => { k.out.at(-1).name = name; };
/** A code on a white tile. z is its size as a fraction of the shorter side, cx and cy the middle. */
function code(k, p, t, cx, cy, z, o = {}) {
  const q = { ...codeOf(t), ec: 'M', color: p.code, back: '#ffffff', ...(o.dots && { dots: true }) }, s = z * k.m, pad = s * 0.045, x = cx * k.w - s / 2, y = cy * k.h - s / 2, B = s + pad * 2;
  if (!o.bare) { k.s(2, '#ffffff', (x - pad) / k.w, (y - pad) / k.h, B / k.w, B / k.h, { adj: [1500], line: { color: o.edge ?? (p.dark ? '#ffffff' : p.ac), w: Math.max(0.6, 0.45 * k.u) } }); P(k, 'Code tile'); }
  k.out.push(qrObject(q, { x, y, w: s, h: s }));
}
/** kind | names | series: numbers / series: numbers | before | after */
export function chartOf(t) { const [kind, cats, rows, pre = '', post = ''] = t.split('|').map((x, i) => (i === 4 ? x.trimEnd() : x.trim())); return { kind, cats: cats.split(',').map((x) => x.trim()), series: rows.split('/').map((r) => { const i = r.indexOf(':'); return { name: r.slice(0, i).trim(), v: r.slice(i + 1).split(',').map(Number) }; }), pre, post, values: true }; }
/** A chart in the colours of a design. Several colours on a dark page stand on a white tile, where they were checked. */
export function chart(k, p, t, x, y, w, h, o = {}) {
  const c = chartOf(t), many = c.series.length > 1 || c.kind === 'pie' || c.kind === 'ring', card = p.dark && many, at = p.at ?? 0, turn = [...CLEAR.slice(at), ...CLEAR.slice(0, at)], light = p.dark && !card;
  const q = { ...c, title: o.title ?? '', percent: c.post === '%' ? false : o.percent, colors: many ? turn : [o.color ?? p.ac, ...turn], font: o.font ?? 'Segoe UI', text: Math.max(4, (o.z ?? 3) * k.u), ink: light ? '#ffffff' : '#191919', soft: light ? '#dfe5ec' : '#5c5c5c', rule: light ? '#66717f' : '#d9dde2', back: o.back ?? (light ? p.bg : '#ffffff'), ...(card && { card: '#ffffff' }) };
  const g = chartObject(k.doc, q, { x: x * k.w, y: y * k.h, w: w * k.w, h: h * k.h }); k.out.push(g); return g;
}
const list = (t) => t.split(';').map((x) => x.trim()), two = (t) => { const i = t.indexOf(': '); return i < 0 ? [t, ''] : [t.slice(0, i), t.slice(i + 2)]; }, mid = { align: 'center' }, vm = { valign: 'middle' };
const head = (k, p, f, t, z, x, y, w, h, o = {}) => k.t(t, z, x, y, w, h, { font: f, color: p.ink, sp: f === 'Georgia' || f === 'Palatino Linotype' ? 0.96 : 0.92, ...o }), say = (k, p, t, z, x, y, w, h, o = {}) => k.t(t, z, x, y, w, h, { color: p.sub, sp: 1.08, ...o }), bold = (k, p, t, z, x, y, w, h, o = {}) => k.t(t, z, x, y, w, h, { font: 'Segoe UI Semibold', color: p.ac, ...o });
const pill = (k, p, t, x, y, w, h, z = 3.2, o = {}) => { k.s(2, o.fill ?? p.ac, x, y, w, h, { adj: [10800] }); k.t(t, z, x + 0.015, y, w - 0.03, h, { font: 'Segoe UI Semibold', color: o.color ?? p.on, align: 'center', valign: 'middle' }); };

// ---- business cards: n name | job | firm | code | lines | caption ----------------------------------------
const CARDS = [
  (k, c, p, f) => { k.r(p.soft, 0.57, 0, 0.43, 1); code(k, p, c.code, 0.785, 0.44, 0.58); bold(k, p, c.cap, 5.6, 0.59, 0.81, 0.39, 0.1, { ...mid, color: p.ink }); head(k, p, f, c.n, 13, 0.07, 0.115, 0.48, 0.2); bold(k, p, c.job, 6.8, 0.07, 0.325, 0.48, 0.11); k.hl(p.ac, 0.07, 0.5, 0.09, 1.2); say(k, p, c.lines, 6.2, 0.07, 0.6, 0.48, 0.28, { color: p.ink, valign: 'bottom' }); },
  (k, c, p, f) => { code(k, p, c.code, 0.26, 0.5, 0.64); head(k, p, f, c.firm, 11.5, 0.51, 0.14, 0.44, 0.18, { color: p.ac }); head(k, p, 'Segoe UI Semibold', c.n, 9, 0.51, 0.37, 0.44, 0.14); say(k, p, c.job, 6.4, 0.51, 0.5, 0.44, 0.1); say(k, p, c.lines, 6, 0.51, 0.62, 0.44, 0.24, { color: p.ink, valign: 'bottom' }); },
  (k, c, p, f) => { k.r(p.ac, 0, 0, 1, 0.27); head(k, p, f, c.firm, 11.5, 0.07, 0.035, 0.86, 0.2, { color: p.on, ...vm }); head(k, p, 'Segoe UI Semibold', c.n, 10, 0.07, 0.35, 0.5, 0.16); bold(k, p, c.job, 6.4, 0.07, 0.51, 0.5, 0.1); say(k, p, c.lines, 6, 0.07, 0.66, 0.5, 0.26, { color: p.ink, valign: 'bottom' }); code(k, p, c.code, 0.768, 0.635, 0.52); },
  (k, c, p, f) => { k.frame(p.ac, 0.06, 0.8); head(k, p, f, c.n, 12, 0.1, 0.14, 0.47, 0.2); say(k, p, `${c.job}\n${c.firm}`, 6.4, 0.1, 0.36, 0.47, 0.22); say(k, p, c.lines, 6, 0.1, 0.62, 0.47, 0.24, { color: p.ink, valign: 'bottom' }); code(k, p, c.code, 0.745, 0.435, 0.52, { edge: p.dark ? '#ffffff' : p.soft }); bold(k, p, c.cap, 5.6, 0.57, 0.765, 0.35, 0.1, mid); },
  (k, c, p, f) => { k.r(p.ac, 0, 0, 1, 0.035); head(k, p, f, c.firm, 11.5, 0.08, 0.065, 0.84, 0.12, { ...mid, ...vm }); code(k, p, c.code, 0.5, 0.4, 0.62); bold(k, p, c.cap, 6.6, 0.08, 0.615, 0.84, 0.06, mid); head(k, p, 'Segoe UI Semibold', c.n, 10, 0.06, 0.725, 0.88, 0.085, mid); say(k, p, c.job, 6.6, 0.06, 0.8, 0.88, 0.055, mid); say(k, p, c.lines.split('\n')[0], 6.4, 0.06, 0.88, 0.88, 0.06, { ...mid, color: p.ink }); },
  (k, c, p, f) => { k.r(p.soft, 0, 0, 1, 0.35); head(k, p, f, c.n, 13, 0.09, 0.045, 0.82, 0.13, vm); bold(k, p, c.job, 7, 0.09, 0.195, 0.82, 0.06); say(k, p, c.firm, 6.6, 0.09, 0.255, 0.82, 0.06); code(k, p, c.code, 0.5, 0.597, 0.62, { dots: true }); bold(k, p, c.cap, 6.6, 0.08, 0.812, 0.84, 0.06, mid); say(k, p, c.lines.split('\n')[0], 6.4, 0.06, 0.88, 0.88, 0.06, { ...mid, color: p.ink }); },
];
const CARD_SIZE = [CARD, CARD, CARD, CARD, CARDV, CARDV];

// ---- pages with a code: t headline, s line, l list, c code, cap caption, x small print --------------------
const chunks = (k, p, l, x, y, w, h, z) => { const s = h / l.length, d = X(k, z * 0.013); l.forEach((t, i) => { const [a, b] = two(t); if (!b) { const e = z * 0.0042; k.q(3, p.ac, x + X(k, e) / 2, y + s * (i + 0.5), e); k.t(a, z * 1.05, x + d * 0.8, y + s * i, w - d * 0.8, s, { font: 'Segoe UI Semibold', color: p.ink, valign: 'middle' }); return; } k.q(3, p.ac, x + d / 2, y + s * (i + 0.5), z * 0.013); k.t(String(i + 1), z * 0.72, x, y + s * i, d, s, { font: 'Segoe UI Semibold', color: p.on, align: 'center', valign: 'middle' }); k.t(a, z, x + d * 1.35, y + s * i, w - d * 1.35, s * 0.5, { font: 'Segoe UI Semibold', color: p.ink, valign: 'bottom' }); say(k, p, b, z * 0.82, x + d * 1.35, y + s * 0.51 + s * i, w - d * 1.35, s * 0.44); }); };
/** Where a headline ends, so that the next line can follow it; one part of the small print to a line; about how wide a figure is. */
const under = (k, o) => { const q = k.doc.stories[o.story].paras; return (o.y + q.length * q[0].runs[0].size * 1.24) / k.h; }, parts = (t) => t.split(', ').join('\n'), wide = (t, z, f) => [...t].reduce((n, c) => n + (c === '%' ? 0.86 : /[ ,.]/.test(c) ? 0.27 : 0.58), 0) * z * 0.0105 * (f === 'Segoe UI Black' ? 1.16 : 1);
/** One large figure with its words beside it. */
const single = (k, p, f, t, z, x, y, w, h, z2) => { const [a, b] = two(t), o = k.t(a, z, x, y, Math.min(w * 0.58, wide(a, z, f)), h, { font: f, color: p.ac, valign: 'middle' }), q = wide(a, k.doc.stories[o.story].paras[0].runs[0].size / k.u, f) * 0.96; o.w = q * k.w; k.t(b, z2, x + q + 0.035, y, w - q - 0.035, h, { color: p.ink, valign: 'middle' }); };
const PAGES = {
  band(k, c, p, f) { k.r(p.ac, 0, 0, 1, 0.42); k.q(3, { type: 'solid', color: p.on, alpha: 0.1 }, 0.95, 0.05, 0.8); bold(k, p, c.k.toUpperCase(), 3.2, 0.08, 0.055, 0.84, 0.035, { color: p.on }); head(k, p, f, c.t, 14.5, 0.08, 0.095, 0.84, 0.212, { color: p.on, valign: 'bottom' }); say(k, p, c.s, 3.9, 0.08, 0.331, 0.84, 0.075, { color: p.on }); chunks(k, p, list(c.l), 0.08, 0.455, 0.42, 0.37, 4.3); code(k, p, c.c, 0.724, 0.605, 0.36); bold(k, p, c.cap, 4.1, 0.51, 0.765, 0.428, 0.07, mid); k.hl(p.dark ? p.sub : p.ac, 0.08, 0.862, 0.84, 0.2); say(k, p, c.x, 3.7, 0.08, 0.882, 0.84, 0.05, { color: p.ink }); },
  centre(k, c, p, f) { k.frame(p.ac, 0.045, 0.35); bold(k, p, c.k.toUpperCase(), 3.2, 0.12, 0.068, 0.76, 0.035, mid); head(k, p, f, c.t, 13, 0.1, 0.105, 0.8, 0.185, { ...mid, ...vm }); say(k, p, c.s, 3.9, 0.12, 0.297, 0.76, 0.08, mid); code(k, p, c.c, 0.5, 0.547, 0.37); pill(k, p, c.cap, 0.2, 0.718, 0.6, 0.05, 3.9); const l = list(c.l).map(two), w = 0.8 / l.length; if (l[0][1]) l.forEach(([a, b], i) => { k.t(a, 3.6, 0.1 + w * i, 0.788, w, 0.036, { font: 'Segoe UI Semibold', color: p.ink, align: 'center' }); say(k, p, b, 2.9, 0.108 + w * i, 0.824, w - 0.016, 0.062, mid); }); else k.t(l.map((t) => t[0]).join('  ·  '), 3.6, 0.09, 0.793, 0.82, 0.05, { font: 'Segoe UI Semibold', color: p.ink, align: 'center', valign: 'middle' }); say(k, p, c.x, 3.4, 0.09, l[0][1] ? 0.894 : 0.868, 0.82, 0.042, { ...mid, ...vm, color: p.ink }); },
  side(k, c, p, f) { k.r(p.ac, 0, 0, 0.41, 1); k.q(3, { type: 'solid', color: p.on, alpha: 0.1 }, 0.08, 0.98, 0.62).name = 'Circle'; k.t(c.cap, 7, 0.035, 0.09, 0.34, 0.245, { font: 'Segoe UI Semibold', color: p.on, align: 'center', valign: 'bottom', sp: 0.95 }); code(k, p, c.c, 0.205, 0.49, 0.31); k.t(parts(c.x), 3.6, 0.03, 0.645, 0.35, 0.16, { color: p.on, align: 'center', sp: 1.12 }); bold(k, p, c.k.toUpperCase(), 3, 0.48, 0.065, 0.46, 0.035); const y = under(k, head(k, p, f, c.t, 12, 0.48, 0.108, 0.46, 0.3)) + 0.018; say(k, p, c.s, 4, 0.48, y, 0.46, 0.125); chunks(k, p, list(c.l), 0.48, 0.58, 0.46, 0.35, 4.2); },
  bold(k, c, p, f) { bold(k, p, c.k.toUpperCase(), 3.2, 0.07, 0.05, 0.86, 0.035); head(k, p, f, c.t, 18, 0.07, 0.09, 0.86, 0.305, { valign: 'bottom' }); k.r(p.ac, 0.07, 0.422, 0.16, 0.008); say(k, p, c.s, 4.4, 0.07, 0.448, 0.86, 0.09, { color: p.ink }); k.r(p.ac, 0, 0.56, 1, 0.44); code(k, p, c.c, 0.27, 0.78, 0.37); k.t(c.cap, 6.6, 0.53, 0.6, 0.42, 0.125, { font: 'Segoe UI Semibold', color: p.on, valign: 'bottom', sp: 0.95 }); k.t(list(c.l).join('\n'), list(c.l)[0].includes(': ') ? 3.1 : 3.8, 0.53, 0.733, 0.44, 0.118, { color: p.on, sp: 1.05 }); k.t(parts(c.x), 3.4, 0.53, 0.852, 0.42, 0.1, { font: 'Segoe UI Semibold', color: p.on, valign: 'bottom' }); },
  steps(k, c, p, f) { bold(k, p, c.k.toUpperCase(), 3.2, 0.08, 0.05, 0.84, 0.035); const y0 = under(k, head(k, p, f, c.t, 12.5, 0.08, 0.09, 0.84, 0.185)) + 0.01; say(k, p, c.s, 4, 0.08, y0, 0.82, 0.08); const l = list(c.l), w = (0.84 - 0.03 * (l.length - 1)) / l.length; l.forEach((t, i) => { const [a, b] = two(t), x = 0.08 + i * (w + 0.03); k.s(2, p.soft, x, 0.385, w, 0.215, { adj: [1200] }); if (b) { k.t(String(i + 1), 8, x + 0.025, 0.395, w - 0.045, 0.075, { font: f, color: p.ac, valign: 'middle' }); k.t(a, 4, x + 0.025, 0.473, w - 0.045, 0.042, { font: 'Segoe UI Semibold', color: p.ink }); say(k, p, b, 3.1, x + 0.025, 0.517, w - 0.04, 0.072); } else { k.r(p.ac, x + 0.025, 0.42, 0.06, 0.007); k.t(a, 4.6, x + 0.025, 0.44, w - 0.04, 0.145, { font: 'Segoe UI Semibold', color: p.ink, valign: 'middle' }); } }); k.s(2, p.ac, 0.08, 0.635, 0.84, 0.305, { adj: [900] }); code(k, p, c.c, 0.275, 0.7875, 0.29, { edge: '#ffffff' }); k.t(c.cap, 6.6, 0.475, 0.66, 0.42, 0.125, { font: 'Segoe UI Semibold', color: p.on, valign: 'bottom', sp: 0.95 }); k.t(parts(c.x), 3.6, 0.475, 0.8, 0.42, 0.115, { color: p.on, sp: 1.08 }); },
};
const PAGE = Object.keys(PAGES);

// ---- pages with a chart: t headline, s line, g chart, gt its title, n figures, c code, cap, x ------------------
const figures = (k, p, f, l, x, y, w, h, z) => { const s = (w - 0.025 * (l.length - 1)) / l.length; if (l.length === 1) { k.s(2, p.soft, x, y, w, h, { adj: [1100] }); single(k, p, f, l[0], z * 1.5, x + 0.035, y + h * 0.08, w - 0.06, h * 0.84, z * 0.58); return; } l.forEach((t, i) => { const [a, b] = two(t), q = x + i * (s + 0.025); k.s(2, p.soft, q, y, s, h, { adj: [1100] }); k.t(a, z, q + 0.02, y + h * 0.09, s - 0.04, h * 0.44, { font: f, color: p.ac, valign: 'middle' }); say(k, p, b, z * 0.42, q + 0.02, y + h * 0.54, s - 0.03, h * 0.42); }); };
const DATA = {
  sheet(k, c, p, f) { k.r(p.ac, 0, 0, 0.022, 1); bold(k, p, c.k.toUpperCase(), 3, 0.08, 0.045, 0.84, 0.033); const y = under(k, head(k, p, f, c.t, 11.5, 0.08, 0.083, 0.84, 0.165)) + 0.008; say(k, p, c.s, 3.7, 0.08, y, 0.82, 0.075); const yc = Math.min(0.345, y + 0.09); chart(k, p, c.g, 0.08, yc, 0.84, 0.665 - yc, { title: c.gt, back: p.bg, z: 3.2 }); figures(k, p, f, list(c.n), 0.08, 0.685, 0.84, 0.13, 7.4); code(k, p, c.c, 0.176, 0.9, 0.165); k.t(c.cap, 4.6, 0.31, 0.846, 0.61, 0.053, { font: 'Segoe UI Semibold', color: p.ink, valign: 'bottom' }); say(k, p, c.x, 3.1, 0.31, 0.903, 0.61, 0.065); },
  poster(k, c, p, f) { k.r(p.ac, 0, 0, 1, 0.285); bold(k, p, c.k.toUpperCase(), 3, 0.07, 0.04, 0.86, 0.033, { color: p.on }); head(k, p, f, c.t, 13, 0.07, 0.075, 0.86, 0.195, { color: p.on, ...vm }); single(k, p, f, list(c.n)[0], 17, 0.07, 0.302, 0.86, 0.125, 4.8); chart(k, p, c.g, 0.07, 0.44, 0.86, 0.3, { title: c.gt, back: p.bg, z: 3.2 }); k.hl(p.dark ? p.sub : p.ac, 0.07, 0.762, 0.86, 0.2); k.t(c.cap, 5, 0.07, 0.778, 0.6, 0.05, { font: 'Segoe UI Semibold', color: p.ac, valign: 'middle' }); say(k, p, c.s, 3.5, 0.07, 0.832, 0.6, 0.076, { color: p.ink }); say(k, p, c.x, 2.9, 0.07, 0.915, 0.6, 0.045); code(k, p, c.c, 0.823, 0.865, 0.196); },
  duo(k, c, p, f) { k.s(2, p.soft, 0.05, 0.035, 0.9, 0.255, { adj: [900] }); bold(k, p, c.k.toUpperCase(), 3, 0.09, 0.056, 0.6, 0.033); head(k, p, f, c.t, 11, 0.09, 0.092, 0.6, 0.18, vm); code(k, p, c.c, 0.824, 0.133, 0.18); k.t(c.cap, 3, 0.72, 0.212, 0.208, 0.068, { font: 'Segoe UI Semibold', color: p.ink, align: 'center' }); say(k, p, c.s, 3.7, 0.09, 0.305, 0.82, 0.075, { color: p.ink }); const l = list(c.n), one = l.length === 1; chart(k, p, c.g, 0.09, 0.392, 0.82, one ? 0.36 : 0.32, { title: c.gt, back: p.bg, z: 3.2 }); const line = p.dark ? p.sub : p.ac; if (one) { k.hl(line, 0.09, 0.777, 0.82, 0.15); single(k, p, f, l[0], 14, 0.09, 0.79, 0.82, 0.11, 4.6); } else l.forEach((t, i) => { const [a, b] = two(t), y = 0.73 + i * 0.06; k.hl(line, 0.09, y, 0.82, 0.1); k.t(a, 5.4, 0.09, y, 0.27, 0.06, { font: f, color: p.ac, valign: 'middle' }); k.t(b, 3.8, 0.38, y, 0.53, 0.06, { color: p.ink, valign: 'middle' }); }); say(k, p, c.x, 3, 0.09, 0.923, 0.82, 0.038); },
};
const DATAS = Object.keys(DATA);

// ---- menus and table signs: t name, s line, m dishes, c code, cap ------------------------------------------
const dishes = (k, p, c, x, y, w, h, z) => { const l = list(c.m), s = h / l.length; l.forEach((t, i) => { const [a, b] = two(t); k.t(a, z, x, y + s * i, w * 0.76, s, { color: p.ink, valign: 'middle' }); k.t(b, z, x + w * 0.76, y + s * i, w * 0.24, s, { font: 'Segoe UI Semibold', color: p.ac, align: 'right', valign: 'middle' }); if (i) k.hl(p.soft, x, y + s * i, w, 0.18); }); };
const MENUS = [
  (k, c, p, f) => { k.r(p.ac, 0, 0, 1, 0.24); head(k, p, f, c.t, 13, 0.08, 0.035, 0.84, 0.12, { ...mid, ...vm, color: p.on }); say(k, p, c.s, 4.2, 0.1, 0.155, 0.8, 0.05, { ...mid, color: p.on }); dishes(k, p, c, 0.1, 0.27, 0.8, 0.39, 4.7); code(k, p, c.c, 0.27, 0.81, 0.31); k.t(c.cap, 6.4, 0.485, 0.7, 0.43, 0.12, { font: f, color: p.ink, valign: 'bottom' }); say(k, p, 'Open your phone’s camera and point it at the code.', 3.6, 0.485, 0.835, 0.43, 0.09); },
  (k, c, p, f) => { k.frame(p.ac, 0.04, 0.3); k.frame(p.ac, 0.055, 0.12); head(k, p, f, c.t, 12, 0.1, 0.07, 0.8, 0.12, { ...mid, ...vm }); say(k, p, c.s, 4, 0.13, 0.19, 0.74, 0.05, mid); code(k, p, c.c, 0.5, 0.435, 0.46, { dots: true }); head(k, p, f, c.cap, 6.4, 0.1, 0.635, 0.8, 0.07, { ...mid, ...vm, color: p.ac }); dishes(k, p, { m: list(c.m).slice(0, 3).join(';') }, 0.17, 0.73, 0.66, 0.18, 4.2); },
  (k, c, p, f) => { const stay = c.c.startsWith('wifi'); k.r(p.soft, 0, 0, 0.36, 1); const o = head(k, p, f, c.t, 13, 0.03, 0.06, 0.3, 0.52, { ...mid, ...vm, color: p.ac }); o.name = 'Name'; code(k, p, c.c, 0.18, 0.73, 0.26); k.t(c.cap, 4.3, 0.03, 0.845, 0.3, 0.1, { font: 'Segoe UI Semibold', color: p.ink, align: 'center' }); head(k, p, f, stay ? 'Good to know' : 'Menu', 8.5, 0.42, 0.055, 0.52, 0.08, vm); say(k, p, c.s, 3.8, 0.42, 0.135, 0.52, 0.04); k.hl(p.ac, 0.42, 0.19, 0.52, 0.5); dishes(k, p, c, 0.42, 0.2, 0.52, 0.64, 4.5); say(k, p, stay ? 'Anything missing? Ask us at the front desk.' : 'Please tell us about any allergies before you order.', 3.2, 0.42, 0.87, 0.52, 0.07); },
];

// ---- invitations and signs: t names, s line, d day, w place, c code, cap ------------------------------------
const flourish = (k, p, y) => { k.hl(p.ac, 0.3, y, 0.16, 0.25); k.hl(p.ac, 0.54, y, 0.16, 0.25); const o = k.q(1, p.ac, 0.5, y + 0.001, 0.022); o.rot = 45; };
/** A long headline in two even lines, never leaving one short word alone. */
const even = (t) => { if (t.length < 16) return t; let at = -1; for (let i = t.indexOf(' '); i > 0; i = t.indexOf(' ', i + 1)) if (!/(^| )(a|an|half|your)$/i.test(t.slice(0, i)) && (at < 0 || Math.abs(i - t.length / 2) <= Math.abs(at - t.length / 2))) at = i; return at < 0 ? t : `${t.slice(0, at)}\n${t.slice(at + 1)}`; };
const PARTY = [
  (k, c, p, f) => { k.frame(p.ac, 0.05, 0.3); say(k, p, c.s, 4.4, 0.1, 0.075, 0.8, 0.065, { ...mid, ...vm }); head(k, p, f, even(c.t), 15, 0.08, 0.145, 0.84, 0.2, { ...mid, ...vm }); flourish(k, p, 0.375); bold(k, p, c.d, 5.4, 0.08, 0.405, 0.84, 0.055, { ...mid, ...vm }); say(k, p, c.w, 4.2, 0.08, 0.462, 0.84, 0.05, { ...mid, ...vm, color: p.ink }); code(k, p, c.c, 0.5, 0.697, 0.4); k.t(c.cap, 4.6, 0.1, 0.875, 0.8, 0.055, { font: 'Segoe UI Semibold', color: p.ink, align: 'center', valign: 'middle' }); },
  (k, c, p, f) => { k.r(p.ac, 0, 0, 1, 0.5); k.q(3, { type: 'solid', color: p.on, alpha: 0.12 }, 0.02, 0.01, 0.42); k.q(3, { type: 'solid', color: p.on, alpha: 0.12 }, 1, 0.5, 0.4); k.r(p.bg, 0, 0.5, 1, 0.5); k.t(c.s, 4.4, 0.08, 0.05, 0.84, 0.08, { color: p.on, align: 'center', valign: 'middle' }); head(k, p, f, even(c.t), 16, 0.07, 0.14, 0.86, 0.225, { ...mid, ...vm, color: p.on }); k.t(c.d, 5.4, 0.08, 0.39, 0.84, 0.065, { font: 'Segoe UI Semibold', color: p.on, align: 'center', valign: 'middle' }); code(k, p, c.c, 0.3, 0.75, 0.42); k.t(c.cap, 5.6, 0.57, 0.565, 0.37, 0.165, { font: f, color: p.ink, valign: 'bottom' }); k.hl(p.ac, 0.57, 0.752, 0.12, 0.7); say(k, p, c.w, 4.1, 0.57, 0.775, 0.37, 0.15, { color: p.ink }); },
  (k, c, p, f) => { k.r(p.soft, 0.06, 0.043, 0.88, 0.914); head(k, p, f, even(c.t), 14, 0.11, 0.075, 0.78, 0.205, { valign: 'middle' }); say(k, p, c.s, 4.3, 0.11, 0.3, 0.78, 0.07, { color: p.ink }); k.hl(p.ac, 0.11, 0.39, 0.78, 0.3); bold(k, p, c.d, 5.2, 0.11, 0.402, 0.78, 0.06, vm); say(k, p, c.w, 4.1, 0.11, 0.464, 0.78, 0.05, { ...vm, color: p.ink }); k.hl(p.ac, 0.11, 0.533, 0.78, 0.3); code(k, p, c.c, 0.339, 0.745, 0.42, { dots: true }); k.t(c.cap, 5.6, 0.6, 0.59, 0.3, 0.31, { font: 'Segoe UI Semibold', color: p.ink, valign: 'middle' }); },
];

// ---- tickets: t event, d day, w place, no number, c code; labels: t name, s line, x small print, c code ----------
const TICKETS = [
  (k, c, p, f) => { k.r(p.ac, 0, 0, 0.035, 1); bold(k, p, c.k.toUpperCase(), 7, 0.075, 0.1, 0.55, 0.12); head(k, p, f, c.t, 21, 0.075, 0.23, 0.57, 0.36, vm); k.t(c.d, 8.6, 0.075, 0.63, 0.57, 0.14, { font: 'Segoe UI Semibold', color: p.ink }); say(k, p, c.w, 7.4, 0.075, 0.77, 0.57, 0.13); k.r(p.soft, 0.68, 0, 0.32, 1); for (let i = 0; i < 13; i++) k.q(3, p.dark ? p.sub : p.ac, 0.68, 0.04 + i * 0.077, 0.016); code(k, p, c.c, 0.84, 0.44, 0.62); k.t(c.no, 7.4, 0.69, 0.82, 0.3, 0.12, { font: 'Bahnschrift', color: p.ink, align: 'center', valign: 'middle' }); },
  (k, c, p, f) => { k.r(p.ac, 0.31, 0, 0.69, 1); code(k, p, c.c, 0.155, 0.43, 0.66, { edge: p.dark ? '#ffffff' : p.soft }); k.t(c.no, 7.4, 0.01, 0.83, 0.29, 0.12, { font: 'Bahnschrift', color: p.ink, align: 'center', valign: 'middle' }); k.t(c.k.toUpperCase(), 7, 0.36, 0.1, 0.58, 0.12, { font: 'Segoe UI Semibold', color: p.on }); head(k, p, f, c.t, 22, 0.36, 0.23, 0.58, 0.36, { ...vm, color: p.on }); k.hl(p.on, 0.36, 0.625, 0.58, 0.8); k.t(c.d, 8.4, 0.36, 0.67, 0.58, 0.13, { font: 'Segoe UI Semibold', color: p.on }); k.t(c.w, 7.2, 0.36, 0.8, 0.58, 0.12, { color: p.on }); },
];
const LABELS = [
  (k, c, p, f) => { k.r(p.ac, 0, 0, 1, 0.3); head(k, p, f, c.t, 12.5, 0.07, 0.05, 0.86, 0.2, { ...mid, ...vm, color: p.on }); code(k, p, c.c, 0.305, 0.65, 0.43); k.t(c.s, 8.2, 0.59, 0.395, 0.36, 0.26, { font: 'Segoe UI Semibold', color: p.ink, valign: 'bottom' }); say(k, p, c.x, 5, 0.59, 0.68, 0.36, 0.22); },
  (k, c, p, f) => { k.frame(p.ac, 0.04, 0.6); head(k, p, f, c.t, 11.5, 0.09, 0.07, 0.82, 0.17, { ...mid, ...vm }); code(k, p, c.c, 0.5, 0.485, 0.43, { edge: p.dark ? '#ffffff' : p.soft, dots: true }); k.t(c.s, 6.6, 0.08, 0.735, 0.84, 0.1, { font: 'Segoe UI Semibold', color: p.ac, align: 'center', valign: 'middle' }); say(k, p, c.x, 4.8, 0.08, 0.83, 0.84, 0.08, { ...mid, color: p.ink }); },
];

// ---- social posts ---------------------------------------------------------------------------------------
const SOCIAL = {
  graph: [
    (k, c, p, f) => { const b = Y(k, 0.07); bold(k, p, c.k.toUpperCase(), 3.6, 0.07, b, 0.86, 0.045); head(k, p, f, even(c.t), 10, 0.07, b + 0.05, 0.86, 0.21, vm); chart(k, p, c.g, 0.07, b + 0.29, 0.86, 0.87 - b * 2 - 0.27, { z: 4.2, back: p.bg }); k.hl(p.ac, 0.07, 0.915 - b / 2, 0.86, 0.25); say(k, p, c.x, 3.5, 0.07, 0.925 - b / 2, 0.86, 0.045, { color: p.ink }); },
    (k, c, p, f) => { const [a, b] = two(c.n), tall = k.h > k.w * 1.15, hh = tall ? 0.34 : 0.37; k.r(p.ac, 0, 0, 1, hh); k.q(3, { type: 'solid', color: p.on, alpha: 0.12 }, 0.96, 0.02, 0.7); k.t(a, 24, 0.07, 0.03, 0.8, hh * 0.6, { font: f, color: p.on, valign: 'middle' }); k.t(b, 5.2, 0.07, 0.035 + hh * 0.6, 0.86, hh * 0.24, { color: p.on, valign: 'middle' }); chart(k, p, c.g, 0.07, hh + 0.04, 0.86, 0.85 - hh, { z: 4, title: c.gt, back: p.bg }); say(k, p, c.x, 3.5, 0.07, 0.915, 0.86, 0.05, vm); },
  ],
  scan: [
    (k, c, p, f) => { const tall = k.h > k.w * 1.5; if (tall) { bold(k, p, c.k.toUpperCase(), 4.4, 0.08, 0.075, 0.84, 0.035, mid); head(k, p, f, even(c.t), 15, 0.08, 0.12, 0.84, 0.21, { ...mid, ...vm }); say(k, p, c.s, 5.2, 0.1, 0.345, 0.8, 0.085, { ...mid, color: p.ink }); code(k, p, c.c, 0.5, 0.638, 0.58); pill(k, p, c.cap, 0.18, 0.845, 0.64, 0.065, 5.6); return; } bold(k, p, c.k.toUpperCase(), 3.8, 0.07, 0.07, 0.6, 0.05); head(k, p, f, even(c.t), 14, 0.07, 0.13, 0.86, 0.31, vm); k.r(p.soft, 0, 0.48, 1, 0.52); code(k, p, c.c, 0.282, 0.74, 0.39); k.t(c.s, 5.8, 0.55, 0.53, 0.38, 0.27, { color: p.ink }); pill(k, p, c.cap, 0.55, 0.848, 0.38, 0.1, 5); },
    (k, c, p, f) => { const tall = k.h > k.w * 1.5; k.s(2, p.ac, X(k, 0.05), Y(k, 0.05), 1 - 2 * X(k, 0.05), 1 - 2 * Y(k, 0.05), { adj: [900] }); if (!tall) { head(k, p, f, even(c.t), 14, 0.1, 0.095, 0.8, 0.29, { ...vm, color: p.on }); code(k, p, c.c, 0.318, 0.67, 0.4, { edge: '#ffffff' }); k.t(c.cap, 7, 0.58, 0.45, 0.32, 0.17, { font: 'Segoe UI Semibold', color: p.on, valign: 'bottom' }); k.hl(p.on, 0.58, 0.64, 0.1, 0.7); k.t(c.s, 5.2, 0.58, 0.665, 0.32, 0.225, { color: p.on }); return; } head(k, p, f, even(c.t), 14, 0.1, 0.095, 0.8, 0.22, { ...mid, ...vm, color: p.on }); code(k, p, c.c, 0.5, 0.54, 0.6, { edge: '#ffffff' }); k.t(c.cap, 6.4, 0.12, 0.745, 0.76, 0.065, { font: 'Segoe UI Semibold', color: p.on, align: 'center', valign: 'middle' }); k.t(c.s, 4.9, 0.12, 0.82, 0.76, 0.1, { color: p.on, align: 'center' }); },
  ],
};

// ---- newsletters and reports: one page each ------------------------------------------------------------------
const story = (k, p, t, x, y, w, h, z = 2.5) => { const [a, b] = two(t); k.t(a, z * 1.6, x, y, w, 0.034, { font: 'Segoe UI Semibold', color: p.ink, valign: 'middle' }); say(k, p, b, z, x, y + 0.038, w, h - 0.038, { color: p.sub, sp: 1.15 }); };
/** A chart on a page, on a round-cornered tile when it needs one (o.tile, or several colours on a dark page). */
const plot = (k, p, t, x, y, w, h, o = {}) => { const c = chartOf(t), white = p.dark && (c.series.length > 1 || c.kind === 'pie' || c.kind === 'ring'); if (!white && !o.tile) return chart(k, p, t, x, y, w, h, { back: p.bg, ...o }); const fill = white || !p.dark ? '#ffffff' : p.soft, a = 0.03, b = (a * k.w) / k.h; k.s(2, fill, x, y, w, h, { adj: [500], ...(!p.dark && { line: { color: p.ac, w: 0.6 } }) }); P(k, 'Chart tile'); return chart(k, white ? { ...p, dark: false } : p, t, x + a, y + b, w - a * 2, h - b * 2, { ...o, back: fill }); };
const NEWS = [
  (k, c, p, f) => { k.r(p.ac, 0, 0, 1, 0.13); head(k, p, f, c.t, 9, 0.07, 0.02, 0.62, 0.09, { ...vm, color: p.on }); k.t(c.k, 2.7, 0.7, 0.02, 0.23, 0.09, { color: p.on, align: 'right', valign: 'middle' }); head(k, p, f, c.s, 5.8, 0.07, 0.155, 0.86, 0.075, vm); const l = list(c.l); story(k, p, l[0], 0.07, 0.24, 0.405, 0.225, 2.7); story(k, p, l[1], 0.525, 0.24, 0.405, 0.225, 2.7); plot(k, p, c.g, 0.07, 0.475, 0.86, 0.305, { title: c.gt, z: 2.3, tile: 1 }); story(k, p, l[2], 0.07, 0.808, 0.47, 0.145); code(k, p, c.c, 0.843, 0.876, 0.16); k.t(c.cap, 2.8, 0.565, 0.82, 0.17, 0.112, { font: 'Segoe UI Semibold', color: p.ink, align: 'right', valign: 'middle' }); },
  (k, c, p, f) => { k.r(p.soft, 0.66, 0, 0.34, 1); bold(k, p, c.k, 2.5, 0.07, 0.035, 0.54, 0.028); head(k, p, f, c.t, 10, 0.07, 0.065, 0.55, 0.115, vm); k.hl(p.ac, 0.07, 0.19, 0.55, 0.6); head(k, p, f, c.s, 5.8, 0.07, 0.203, 0.55, 0.108, vm); const l = list(c.l); story(k, p, l[0], 0.07, 0.325, 0.55, 0.165, 2.4); plot(k, p, c.g, 0.07, 0.508, 0.55, 0.26, { title: c.gt, z: 2.2 }); story(k, p, l[1], 0.07, 0.787, 0.55, 0.165, 2.4); code(k, p, c.c, 0.83, 0.13, 0.22); k.t(c.cap, 2.9, 0.69, 0.228, 0.28, 0.05, { font: 'Segoe UI Semibold', color: p.ink, align: 'center' }); k.hl(p.ac, 0.7, 0.295, 0.26, 0.3); story(k, p, l[2], 0.7, 0.31, 0.26, 0.25, 2.6); k.hl(p.ac, 0.7, 0.575, 0.26, 0.3); k.t('Dates to keep', 3.84, 0.7, 0.59, 0.26, 0.034, { font: 'Segoe UI Semibold', color: p.ink, valign: 'middle' }); list(c.d).forEach((t, i) => { const [a, b] = two(t), y = 0.638 + i * 0.066; bold(k, p, a, 2.5, 0.7, y, 0.26, 0.027); say(k, p, b, 2.4, 0.7, y + 0.026, 0.26, 0.03); }); k.hl(p.ac, 0.7, 0.86, 0.26, 0.3); k.t(c.x, 2.4, 0.7, 0.875, 0.26, 0.075, { color: p.ink }); },
];
const REPORTS = [
  (k, c, p, f) => { bold(k, p, c.k.toUpperCase(), 2.3, 0.07, 0.04, 0.66, 0.025); head(k, p, f, c.t, 7.6, 0.07, 0.067, 0.67, 0.085, vm); code(k, p, c.c, 0.848, 0.097, 0.15); say(k, p, c.s, 2.8, 0.07, 0.172, 0.86, 0.035); figures(k, p, f, list(c.n), 0.07, 0.228, 0.86, 0.1, 6.2); plot(k, p, c.g, 0.07, 0.355, 0.86, 0.26, { title: c.gt, z: 2.3 }); plot(k, p, c.g2, 0.07, 0.645, 0.43, 0.24, { title: c.gt2, z: 2.1 }); const l = list(c.l); l.forEach((t, i) => story(k, p, t, 0.55, 0.645 + i * 0.125, 0.38, 0.122, 2.35)); k.hl(p.ac, 0.07, 0.912, 0.86, 0.25); say(k, p, c.x, 2.2, 0.07, 0.925, 0.86, 0.03); },
  (k, c, p, f) => { k.r(p.ac, 0, 0, 0.31, 1); k.t(c.k.toUpperCase(), 2.3, 0.045, 0.045, 0.23, 0.05, { font: 'Segoe UI Semibold', color: p.on }); head(k, p, f, c.t, 6.6, 0.045, 0.095, 0.235, 0.175, { color: p.on }); list(c.n).forEach((t, i) => { const [a, b] = two(t), y = 0.3 + i * 0.125; k.hl(p.on, 0.045, y, 0.22, 0.15); k.t(a, 6.2, 0.045, y + 0.012, 0.23, 0.055, { font: f, color: p.on, valign: 'middle' }); k.t(b, 2.5, 0.045, y + 0.068, 0.23, 0.045, { color: p.on }); }); code(k, p, c.c, 0.155, 0.835, 0.2, { edge: '#ffffff' }); k.t(c.cap, 2.4, 0.02, 0.924, 0.27, 0.04, { font: 'Segoe UI Semibold', color: p.on, align: 'center' }); say(k, p, c.s, 3, 0.37, 0.045, 0.57, 0.08, { color: p.ink }); plot(k, p, c.g, 0.37, 0.14, 0.57, 0.27, { title: c.gt, z: 2.2 }); plot(k, p, c.g2, 0.37, 0.44, 0.57, 0.21, { title: c.gt2, z: 2.2 }); list(c.l).forEach((t, i) => story(k, p, t, 0.37, 0.685 + i * 0.122, 0.57, 0.115)); say(k, p, c.x, 2.1, 0.37, 0.94, 0.57, 0.028); },
  (k, c, p, f) => { k.s(2, p.ac, 0.07, 0.035, 0.86, 0.18, { adj: [800] }); k.t(c.k.toUpperCase(), 2.3, 0.105, 0.053, 0.56, 0.027, { font: 'Segoe UI Semibold', color: p.on }); head(k, p, f, c.t, 6.6, 0.105, 0.082, 0.58, 0.118, { ...vm, color: p.on }); code(k, p, c.c, 0.809, 0.125, 0.165, { edge: '#ffffff' }); plot(k, p, c.g2, 0.07, 0.245, 0.42, 0.245, { title: c.gt2, z: 2.1 }); say(k, p, c.s, 2.9, 0.54, 0.245, 0.39, 0.085, { color: p.ink }); list(c.n).forEach((t, i) => { const [a, b] = two(t), y = 0.338 + i * 0.052; k.hl(p.ac, 0.54, y, 0.39, 0.12); k.t(a, 4.6, 0.54, y + 0.003, 0.165, 0.048, { font: f, color: p.ac, valign: 'middle' }); k.t(b, 2.5, 0.72, y + 0.003, 0.21, 0.048, { color: p.ink, valign: 'middle' }); }); plot(k, p, c.g, 0.07, 0.52, 0.86, 0.265, { title: c.gt, z: 2.3 }); list(c.l).forEach((t, i) => story(k, p, t, 0.07 + i * 0.45, 0.808, 0.41, 0.12, 2.35)); say(k, p, c.x, 2.1, 0.07, 0.943, 0.86, 0.028); },
];

// ---- words. One idea a line; fields as named in each head ---------------------------------------------------
const TEXT = String.raw`
# card | n job firm code lines cap
Maya Lind / Architect / Lind Studio / card:Maya Lind,01632 960101,maya@example.com / 01632 960101\nmaya@example.com / Save my details
Tom Okafor / Plumber / Okafor Plumbing / tel:01632 960102 / 01632 960102\nexample.com/plumbing / Scan to call
Isla Grant / Photographer / Grant Pictures / example.com/portfolio / 01632 960103\nexample.com/portfolio / See my work
Ravi Shah / Accountant / Shah and Co / card:Ravi Shah,01632 960104,ravi@example.com / 01632 960104\nravi@example.com / Save my details
Ella Moore / Baker / Moore Bakes / example.com/order / Cakes to order\nexample.com/order / Order a cake
Jonas Weber / Personal trainer / Weber Fitness / example.com/book / First session free\nexample.com/book / Book a session
Priya Nair / Estate agent / Nair Homes / example.com/homes / 01632 960107\nexample.com/homes / See homes for sale
Sam Reed / Web developer / Reed Digital / example.com/work / sam@example.com\nexample.com/work / See my projects
Lucy Hart / Florist / Hart and Stem / example.com/flowers / 14 High Street\n01632 960109 / Order flowers
Omar Aziz / Taxi driver / Aziz Cars / tel:01632 960110 / Day and night\n01632 960110 / Scan to call
Nina Costa / Yoga teacher / Quiet Mat / example.com/classes / Classes every morning\nexample.com/classes / Find a class
Ben Carter / Electrician / Carter Electrical / card:Ben Carter,01632 960112,ben@example.com / 01632 960112\nben@example.com / Save my details
Grace Kim / Piano teacher / Kim Music / example.com/lessons / All ages welcome\n01632 960113 / Book a lesson
Leo Marsh / Barista / Marsh Coffee / example.com/menu / 3 Mill Lane\nOpen from 7 am / See the menu
Hana Sato / Interpreter / Sato Languages / mail:hana@example.com,Translation / hana@example.com\n01632 960115 / Send me an email
Will Turner / Gardener / Turner Gardens / example.com/quote / Free quotes\n01632 960116 / Get a quote
Zoe Adams / Hairdresser / Studio Zoe / example.com/hair / 22 Park Road\nexample.com/hair / Book a cut
Max Bauer / Musician / Max Bauer Trio / example.com/listen / Weddings and parties\nmax@example.com / Listen now
Amy Clarke / Dog walker / Happy Paws / example.com/walks / 01632 960119\nexample.com/walks / Meet the team
Dan Ross / Consultant / Ross Advisory / card:Dan Ross,01632 960120,dan@example.com / 01632 960120\ndan@example.com / Save my details
# flyer | k t s l c cap x
New in town / The Corner Bakery is open / Fresh bread, warm rolls and coffee from seven every morning. / Order: Pick what you like; Pay: On your phone; Collect: In ten minutes / example.com/order / Order ahead / 8 Market Square, open Monday to Saturday
Open day / Come and see our school / Meet the teachers, look round the classrooms and ask anything. / Tour: Starts every half hour; Talk: With the head at 11; Play: Games for children / example.com/openday / Book your place / Saturday 14 March, 10 am to 2 pm, Hill Road
Home cleaning / A clean home without the work / Regular or one-off, by people you get to know. / Choose: Pick a day; Relax: We bring everything; Rate: Tell us how it went / example.com/clean / Get a quick price / 01632 960131, weekdays 8 to 6
Fitness class / Move more in thirty minutes / Short classes for every level, with music that keeps you going. / Try: First class is free; Pick: Six times a day; Grow: See your progress / example.com/move / Claim a free class / Studio 5, Station Road
Farmers market / Food from down the road / Forty stalls with fruit, cheese, bread and honey. / Taste: Free samples; Meet: The people who grow it; Park: Free all morning / example.com/market / See who is coming / Every first Sunday, 9 am to 1 pm, Town Square
Charity run / Run five for the hospice / Walk it, jog it or race it. Every entry helps. / Join: Sign up online; Share: Raise what you can; Run: 7 June, 10 am / example.com/run / Sign up here / Start and finish at River Park
Lost and found pets / Help us find Biscuit / A small brown terrier with a white chest and a red collar. / Look: In sheds and gardens; Call: Day or night; Share: Send this to a friend / tel:01632 960136 / Call us now / Last seen near Mill Lane on Tuesday
Language class / Speak Spanish by summer / Small groups, friendly teachers, lots of talking. / Test: Find your level; Join: Eight people a group; Speak: From the first lesson / example.com/spanish / Find your level / Tuesdays, 7 pm, Town Library
Phone repair / Cracked screen? Fixed today / Most repairs take less than an hour. / Ask: Send us your model; Drop: No booking needed; Collect: Same day / example.com/repair / Check the price / 51 Bridge Street, open every day
Local jobs / We are hiring drivers / Good pay, new vans and weekends off. / Apply: Takes two minutes; Meet: A short chat; Start: Within a week / example.com/jobs / Apply on your phone / Questions? 01632 960140
Home open house / See 12 Orchard Lane / A light family house and garden near the station. / Look: Photos and plans; Visit: Saturday 10 to 12; Ask: We can help / example.com/orchard / See every room / Nair Homes, 01632 960141
Summer camp / A week outdoors for ages 8 to 12 / Climbing, canoes, campfires and new friends. / Read: What to bring; Book: Pay in two parts; Pack: Old shoes, big smile / example.com/camp / Book a week / From 20 July, Lakeside Centre
# facts | k t s g gt n c cap x
Energy at home / Cut your heating bill this winter / Small changes add up. These are the ones that save most in a typical home. / bars|Loft insulation,Lower by 1 °C,Seal draughts,Shorter showers|Saved:240,120,60,45|£ / Pounds saved a year / £465: saved in a year; 4: easy changes; 1 day: to do most / example.com/save / Work out your savings / Example figures. Replace them with your own.
Neighbourhood watch / Our streets are getting safer / Thank you to everyone who kept an eye out this year. / columns|2022,2023,2024,2025|Reports:86,71,52,34 / Reports a year / 60%: fewer than in 2022; 48: people help; 12: streets covered / example.com/watch / Join the group / Example figures. We meet on first Mondays.
Recycling / Where our waste goes / Most of what we throw away can be used again. Here is how we did. / ring|Recycled,Composted,Burned,Buried|Waste:46,24,21,9 / What happened to it / 70%: used again; 9%: buried; 3: bins to sort / example.com/bins / Check your bin day / Example figures from last year.
School survey / You said, we listened / More than four hundred families told us what matters most to them. / bars|Good teaching,Safe site,Clubs,Lunches|Families:92,88,61,47||% / Families who said it matters / 412: families answered; 92%: put teaching first; 3: new clubs / example.com/survey / Read all the answers / Example figures. Replace them with your own.
Charity appeal / Where your ten pounds goes / We keep running costs low, so that more reaches the people who need it. / pie|Meals,Shelter,Advice,Running costs|Share:52,27,13,8 / How we spend each pound / 92p: in each £1 helps; 1,900: people fed; 40: volunteers / example.com/give / Give today / Example figures. Add your charity number.
Travel to work / Leave the car at home / Bike trips have doubled since the lanes opened. / lines|2021,2022,2023,2024,2025|Trips:210,260,340,390,450 / Bike trips a day / 450: trips a day; 9 km: of new lanes; 2x: in four years / example.com/bike / Plan a route / Example figures from the town count.
Health week / Eight glasses a day / Most of us drink less water than we think. See how you compare. / columns|Under 20,20 to 39,40 to 59,60 and over|Glasses:4,5,5,3 / Glasses of water a day / 5: glasses at most; 1 in 3: often feel thirsty; 8: is the goal / example.com/water / Take the test / Example figures. Ask your doctor first.
Property prices / What homes sell for near you / Prices grew steadily. Family homes went fastest. / lines|2021,2022,2023,2024,2025|Flat:180,192,196,205,214/House:285,310,322,341,360|£|k / Average price in thousands / £360k: average house; 31 days: to sell; 26: sold this spring / example.com/value / Value your home / Example figures. Nair Homes, 01632 960158
# poster | k t s l c cap x
Live music / Friday night sessions / Three bands, one small stage, no cover charge. / Doors at 7; First band at 8; Late bar / example.com/tickets / Get your ticket / The Old Mill, 27 March
Art show / Shapes and shadows / New work by twelve painters from the valley. / Free entry; Talks on Sundays; Café in the hall / example.com/art / Hear the painters talk / City Gallery, 1 to 30 April
Film night / Films under the stars / Bring a blanket. We bring the screen and popcorn. / Family film at 6; Main film at 9; Food stalls / example.com/films / Pick the film / Castle Green, every Saturday in July
Give blood / One hour can save three lives / You are needed this month, whatever your type. / Tea and biscuits; Friendly staff; Takes an hour / example.com/blood / Find a time / Town Hall, 12 to 14 May
Book fair / Ten thousand books, one weekend / Old, new, rare and very well read. / From 50p; Story corner; Meet writers / example.com/books / See the programme / Corn Exchange, 3 and 4 October
Food festival / Eat your way round the world / Thirty kitchens, live cooking and long tables. / Taster tickets; Cook-offs; Music all day / example.com/eat / Plan your day / Riverside, 22 to 24 August
Free Wi-Fi / Get online in seconds / Point your camera at the code to connect. / No password to type; Fast and free; Every floor / wifi:Guest Wi-Fi,welcome123 / Join the Wi-Fi / Trouble? Ask at the desk.
Your view counts / How was your visit? / Two questions, under a minute. We read them all. / No name needed; Win a voucher; Any language / example.com/feedback / Tell us / Thank you for your time.
Theatre / The winter garden / A new play about two sisters and one long night. / Seven shows; Signed on Thursday; Age 12 and over / example.com/play / Watch the trailer / Playhouse, 5 to 11 November
Volunteers / Two hours a week can change a life / Sort food, drive the van or answer the phone. / Full training; Pick your hours; Meet people / example.com/help / Find your role / Community Centre, 01632 960170
# wall | k t s g gt n c cap x
Climate week / Our town used less energy again / Schools, shops and homes all helped. Next year we want to go further. / area|2020,2021,2022,2023,2024,2025|Energy:118,112,109,101,94,88||| / Energy used, gigawatt hours / 25%: less energy than in 2020 / example.com/climate / See the plan / Example figures. Replace them with your own.
Safety at work / 212 days without an accident / Thank you for looking out for each other. / columns|Jan,Feb,Mar,Apr,May,Jun|Near misses:9,8,6,5,3,2 / Near misses reported a month / 212: days since the last accident / example.com/report / Report a danger / Example figures. Tell your manager at once.
Reading challenge / We read 4,200 books / Every class joined in. Can we reach 5,000 by July? / bars|Oak class,Elm class,Ash class,Pine class|Books:1240,1110,980,870 / Books read by class / 4,200: books read since September / example.com/reading / Add your book / Example figures from the school library.
Fundraising / Nearly there: a new roof / Only a little to go. Every cake and coin has helped. / columns|March,April,May,June,July|Raised:4,9,15,22,31|£|k / Raised so far, in thousands / £31k: raised out of £40,000 / example.com/roof / Give a little / Example figures. Thank you from all of us.
Mental health / It is good to talk / Most people feel better once they tell someone. / ring|Much better,A bit better,The same|People:48,37,15 / How people felt after talking / 85%: felt better after one talk / example.com/talk / Talk to someone / Example figures. In an emergency, call the emergency number.
# menu | t s m c cap
Harbour Kitchen / Fresh fish, grilled over fire / Crab soup: 7.50; Grilled bream: 16.00; Mussels and chips: 14.50; Lemon tart: 6.50; House white: 5.50 / example.com/menu / See the full menu
Café Mimosa / Breakfast until three / Eggs on toast: 7.00; Granola bowl: 6.50; Mushroom rolls: 8.00; Flat white: 3.20; Orange juice: 3.50 / example.com/order / Order from your table
Bella Pasta / Made by hand every morning / Tomato and basil: 10.00; Wild mushroom: 12.50; Slow beef ragu: 13.50; Green salad: 5.00; Tiramisu: 6.00 / example.com/pasta / Order and pay here
Taco Libre / Four fillings, five sauces / Chicken: 3.50; Pulled pork: 3.80; Black bean: 3.20; Prawn: 4.20; Corn cobs: 4.00 / example.com/tacos / Skip the queue
The Tea Room / Cakes baked upstairs / Cream tea: 8.50; Carrot cake: 4.20; Cheese scone: 3.60; Earl Grey: 2.80; Hot chocolate: 3.70 / example.com/tea / See today's cakes
Sushi Corner / Rolled when you order / Salmon roll: 6.50; Avocado roll: 5.00; Miso soup: 3.50; Gyoza: 6.00; Green tea: 2.50 / example.com/sushi / See photos of every dish
Burger Yard / Local beef, soft buns / Classic: 9.50; Double cheese: 12.00; Halloumi: 10.00; Fries: 3.80; Milkshake: 5.00 / example.com/burgers / Build your own
Night Owl Bar / Cocktails until late / Old fashioned: 10.00; Garden gin: 9.50; Spiced rum: 9.00; No-alcohol fizz: 6.50; Olives: 4.00 / example.com/drinks / See all the drinks
Spice Route / Curries from five regions / Lentil dal: 8.50; Butter chicken: 12.50; Fish curry: 13.50; Garlic naan: 3.00; Mango lassi: 3.80 / example.com/curry / See what is in each dish
Pizza Forno / Wood fired in ninety seconds / Margherita: 9.00; Pepperoni: 11.00; Four cheese: 11.50; Garlic bread: 4.50; Gelato: 4.00 / example.com/pizza / Order to your table
Guest house / Make yourself at home / Breakfast: 8 am; Check out: by 11; Front desk: dial 0; Laundry: Friday; Quiet hours: 10 pm / wifi:Guest House,sleepwell24 / Join the Wi-Fi
Juice Bar / Pressed while you watch / Green apple: 4.50; Carrot ginger: 4.50; Berry blend: 5.00; Mint lime: 4.20; Protein shake: 5.50 / example.com/juice / Collect points
# party | t s d w c cap
Anna and James / Please join us for the wedding of / Saturday 20 June, 2 pm / St Mary's Church, then Hill Farm Barn / example.com/rsvp / Tell us if you can come
Mia is turning 30 / Come and help her forget it / Friday 8 May, from 7 pm / The Loft, 12 Canal Street / example.com/mia30 / Say yes or no here
Summer garden party / An afternoon outdoors, and you are invited / Sunday 12 July, 3 to 7 pm / 4 Rose Lane, side gate / example.com/garden / Tell us what you will bring
A new little one / Join us for a baby shower for Clara / Saturday 18 April, 11 am / Grandma's house, 9 Elm Close / example.com/clara / See the gift list
Forty years married / Help us celebrate Ruth and Peter / Saturday 5 September, 6 pm / Riverside Hotel / example.com/ruby / Reply and send a photo
Class of 2006 / Twenty years on, let us meet again / Friday 2 October, 7 pm / The school hall / example.com/reunion / See who is coming
Our new home / Boxes gone, kettle on. Come and look round / Sunday 22 March, from 2 pm / 27 Station Road / example.com/newhome / Get directions
Leo's first birthday / One candle, lots of cake / Saturday 16 May, 2 to 4 pm / Park Pavilion / example.com/leo / Let us know you are coming
Business launch / Be the first to see what we made / Thursday 10 September, 6 pm / 5 Dock Street, second floor / example.com/launch / Save your seat
Winter dinner / Good food, candles and old friends / Saturday 12 December, 7.30 pm / The Granary / example.com/dinner / Choose your meal
# sign | t s d w c cap
Share your photos / You see things we will miss today / Anna and James / Add your pictures to our shared album. / example.com/photos / Scan to add photos
Pick a song / Tell the band what gets you dancing / Until 10 pm / No song is too silly. Slow ones after midnight. / example.com/songs / Ask for a song
Leave us a message / A few words we can keep for ever / Our guest book / Write, or record your voice. / example.com/guestbook / Sign the guest book
Our story / How a missed train turned into all of this / Read it in two minutes / With photos we should not show. / example.com/ourstory / Read our story
Gift list / Being here is the best present / If you would like to give something / We are saving for a trip to Japan. / example.com/gifts / See the gift list
The plan for today / So nobody misses the cake / 2 pm to midnight / Church, dinner, speeches, dancing. / example.com/today / See the times
In loving memory / Margaret Rose Ellis, 1938 to 2026 / Share a memory of her / Photos and stories from family and friends. / example.com/margaret / Visit her page
Baby is here / Ivy May, 3.4 kg, 2 February / Meet our little girl / Thank you for all your kind words. / example.com/ivy / See the first photos
She said yes / Come and raise a glass with us / Saturday 6 June, 7 pm / At our place, 18 Mill Street / example.com/yes / Tell us you are coming
Class of 2026 / We did it / Graduation day / Every photo from the ceremony in one place. / example.com/class2026 / Download the photos
# ticket | k t d w no c
Concert / The Paper Lanterns / Friday 27 March, 8 pm / The Old Mill, standing / No. 000124 / example.com/t/000124
Theatre / The Winter Garden / Thursday 5 November, 7.30 pm / Row F, seat 12 / No. 000212 / example.com/t/000212
Match day / Rovers against United / Saturday 18 April, 3 pm / West stand, gate 4 / No. 004518 / example.com/t/004518
Museum / Adult day ticket / Valid on any day in 2027 / Open 10 am to 5 pm / No. 010077 / example.com/t/010077
Festival / Riverside weekend / 22 to 24 August / Camping included / No. 001903 / example.com/t/001903
Conference / Small Business Day / Tuesday 13 October, 9 am / Hall B, main entrance / No. 000356 / example.com/t/000356
Raffle / Win a weekend away / Drawn on Sunday 20 December / One pound a ticket / No. 000871 / example.com/raffle
# label | t s x c
Wildflower Honey / Meet our bees / 340 g, from Hill Farm / example.com/honey
House Blend / Brewing tips / Medium roast, 250 g / example.com/brew
Handmade soap / What is in it / Lavender and oat / example.com/soap
Assembly guide / Watch the video / Two people, twenty minutes / example.com/build
Strawberry jam / Get the recipe / Best before: see lid / example.com/jam
Property of / Found me? Scan me / Sam Reed, room 12 / example.com/found
Thank you / Leave a review / And get 10% off next time / example.com/review
# graph | k t g gt n x size
Did you know? / We sleep less than our parents did / lines|1990,2000,2010,2020|Hours:7.9,7.6,7.2,6.9 / Hours of sleep a night / 1 hour: less sleep than thirty years ago / Example figures. @yourname / sq
This year in numbers / You helped us plant 9,600 trees / columns|Spring,Summer,Autumn,Winter|Trees:2800,1100,3900,1800 / Trees planted by season / 9,600: trees in the ground, thanks to you / Example figures. @yourcharity / tall
Poll result / Tea wins again / ring|Tea,Coffee,Neither|Votes:54,39,7 / What do you drink first? / 54%: of you start the day with tea / 1,240 votes. @yourname / sq
Money tip / Where the money goes / pie|Rent,Food,Travel,Fun,Savings|Share:35,22,13,14,16 / A typical month / 35%: of a month's money goes on rent / Example figures. @yourname / tall
Growth / Four times the orders in a year / columns|Q1,Q2,Q3,Q4|Orders:320,610,880,1290 / Orders each quarter / 4x: as many orders as in the first quarter / Example figures. @yourbrand / sq
Fitness / Ten minutes a day is enough / lines|Week 1,Week 2,Week 3,Week 4,Week 5|Minutes:10,14,19,26,33 / Longest run in minutes / 33: minutes without stopping after five weeks / Example figures. @yourname / tall
Work life / What people want from a job / bars|Fair pay,Flexible hours,Good team,Training|Said:71,64,58,33||% / What matters most / 71%: put fair pay first / Example figures. @yourbrand / sq
Local business / Shops are filling up again / area|2021,2022,2023,2024,2025|Open:41,48,57,69,78 / Shops open on the High Street / 78: shops open, the most in years / Example figures. @yourtown / tall
Screen time / Phones down, please / columns|Mon,Tue,Wed,Thu,Fri,Sat,Sun|Hours:3.1,2.9,3.4,3.2,4,5.2,4.8 / Hours a day / 5 hours: on a phone every Saturday / Example figures. @yourname / sq
Before and after / New site, more visitors / columns|May,June,July|Old site:220,240,210/New site:480,560,690 / Visitors a day / 3x: as many visitors since we moved / Example figures. @yourbrand / tall
# scan | k t s c cap size
New menu / Autumn is on the table / Pumpkin, plum and a lot of butter. / example.com/menu / See the menu / sq
Giveaway / Win a year of coffee / Follow, tag a friend and fill in the form by Sunday. / example.com/win / Enter here / story
We are hiring / Could it be you? / Two designers and a developer. Work from anywhere. / example.com/jobs / See the jobs / sq
Podcast / Episode 40 is out / Forty minutes on starting again, with Hana Sato. / example.com/listen / Listen now / story
Event / Save your seat / A free evening about running a small shop. / example.com/seat / Book for free / sq
App / Now on your phone / Book, pay and change your mind, all in one place. / example.com/app / Get the app / story
Sale / Up to half price / Three days, every shelf, while it lasts. / example.com/sale / Shop the sale / sq
Reviews / Tell us how we did / It takes a minute and helps a small shop a lot. / example.com/review / Write a review / story
New course / Learn to draw in a week / Seven short lessons for people who say they cannot draw. / example.com/draw / Start lesson one / sq
# news | t k s l g gt c cap x d
The Village Voice / Spring 2027 / The hall roof is finished at last / A long wait: After two winters under a plastic sheet, the hall is dry. The builders left on Friday, the floor has been polished, and the first dance is on the 20th. Bring shoes that slide.; Thank you: Ninety people gave time or money, and one gave a crane for a day. Their names are on a board by the door, next to the tea urn. Please tell us if we missed yours.; Next up: The playground. Come to the meeting on Monday at seven and bring ideas, or bring a child who has some. / columns|March,April,May,June,July|Raised:4,9,15,22,31|£|k / Raised for the roof, in thousands / example.com/village / Read more online / Village Hall\nhall@example.com / 20 May: First dance; 3 June: Plant sale; 14 June: Open gardens
School News / Summer term / Our best summer for reading yet / Books everywhere: Every class beat its goal this term. Oak class read more than twelve hundred books between them, and Pine class finished the whole shelf on sharks. Twice.; Sports day: Thank you to the parents who ran the egg and spoon race. We will not mention the falls. The cup goes to Elm, who won the relay by the length of one shoe.; Reminders: Trip money is due on Friday. Please name every jumper, as the lost property box is full again. / bars|Oak,Elm,Ash,Pine|Books:1240,1110,980,870 / Books read by class / example.com/school / See the calendar / School office\n01632 960181 / 12 June: Class photos; 28 June: School closed; 9 July: Summer fair
Team Update / Third quarter / More orders, fewer mistakes / A strong quarter: Orders grew in every region, and the north had its best month ever. The new packing bench cut mistakes by a third, so fewer parcels come back to us.; New faces: Kim joins us in support and Robin takes over the warehouse. Both started in the busiest week of the year and came back on Monday. Say hello when you see them.; Coming up: The stock count takes one morning if everyone helps. Wear old clothes. Lunch is on us. / columns|Q1,Q2,Q3|Orders:610,740,910/Returns:52,47,31 / Orders and returns / example.com/team / Send us your news / Questions?\npeople@example.com / 30 Sept: Stock count; 8 Oct: Team lunch; 21 Oct: First aid course
Garden Club / May / A dry spring, and what to do about it / Water early: Rain has been scarce, so water before eight and mulch the beds. A good soak twice a week does more than a sprinkle every day. Your tomatoes will thank you.; Plant swap: Bring what you have too much of and take home something new. Last year forty plants found another garden, and only one of them was mint. We are still digging it out.; This month: Sow beans, thin the carrots, and leave the lawn a little longer. The bees like it that way. / columns|Jan,Feb,Mar,Apr,May|Rain:72,51,33,24,19|| mm / Rain this year / example.com/garden / Join the club / Meets on Tuesdays\nAllotment hut, 6 pm / 11 May: Plant swap; 18 May: Compost talk; 25 May: Garden visit
Charity Letter / Winter / What your gifts did this year / Warm meals: You helped us serve more meals than ever, and nobody was turned away at the door. On the coldest night we fed two hundred people and still had pudding left.; Robin's story: A year ago Robin slept in a car. Today they have a flat, a cat and a key to our kitchen, which they run every Thursday. The soup has never been better.; Help again: Coats, gloves and blankets are what we need most right now. Leave them at the door any morning. / lines|2022,2023,2024,2025,2026|Meals:820,1100,1450,1720,1900 / Meals served a month / example.com/give / Give today / Registered charity\nnumber here / 5 Dec: Coat drive; 14 Dec: Carol evening; 25 Dec: Open all day
Club Report / Season review / Third place, and a full stand / On the pitch: Nineteen wins, eight draws and one goal we will talk about for years. We scored in every home game and finished with our best points total since the club began.; Off the pitch: Membership is up by a quarter and the new changing rooms open in August. They have hot water, which the old ones promised for eleven years.; Next season: Tickets go on sale on the first of June. Members get a week's head start and a free scarf. / columns|Won,Drawn,Lost|This season:19,8,11/Last season:14,9,15 / Results / example.com/club / Become a member / Club house\n01632 960186 / 1 June: Tickets on sale; 6 July: Training starts; 9 Aug: First home game
Parish News / Easter / Services, soup and a new organ / Holy Week: Services are at seven each evening, with an early one on Sunday at six. Everyone is welcome, and there is breakfast in the hall for those who make it.; Lent lunches: Soup and bread every Friday raised enough for two water pumps. Thank you to the cooks, and to the person who washed up every single week without being asked.; The organ: Tuning starts after Easter and takes about two weeks. It may be loud. We are sorry, a little. / bars|Collections,Lunches,Concerts,Gifts|Raised:3200,1450,980,2100|£ / Raised for the organ / example.com/parish / See all services / Parish office\n01632 960187 / Thursday: Supper at seven; Friday: Walk at noon; Sunday: Breakfast at seven
Startup Letter / Issue 12 / We passed ten thousand users / Slow, then fast: It took fourteen months to find the first five thousand people, and four to find the next. Most of them came because a friend told them, so thank you for talking.; What we shipped: Dark mode, faster search, and an undo button that finally undoes. We also removed eleven settings. So far one person has noticed, and she was happy about it.; What is next: Sharing with your team. Answer this letter if you want to try it before everyone else does. / area|Jan,Mar,May,Jul,Sep,Nov|Users:900,1800,3200,5100,7900,10400 / Users / example.com/news / Try the new version / Written by the team\nhello@example.com / 4 Dec: Team sharing test; 11 Dec: Open questions; 15 Jan: Issue 13
# report | k t s n g gt g2 gt2 l c cap x
Monthly report / Sales in June / A good month. Online grew fastest, and the shop held steady. / £48k: total sales; 12%: up on May; 1,310: orders / columns|Jan,Feb,Mar,Apr,May,Jun|Shop:21,20,23,22,23,24/Online:9,11,14,16,20,24 / Sales by month, £k / ring|Bread,Cakes,Drinks,Gifts|Share:41,28,19,12 / What sold / What went well: The gift boxes sold out twice, and most buyers added a cake or a card.; What to do next: Order more boxes and hire for Saturdays before the summer rush starts. / example.com/sales / See the full figures / Example figures. Double-click a chart to type your own.
Annual review / Our year in numbers / More members, more events and a small surplus to carry over. / 2,140: members; 96: events; £6k: surplus / lines|2021,2022,2023,2024,2025|Members:1210,1390,1620,1880,2140 / Members / pie|Fees,Events,Grants,Gifts|Income:46,25,18,11 / Income / Proud of: The youth group, which doubled in size and now meets on two evenings a week.; Still to do: Repair the hall and find a treasurer who enjoys a tidy spreadsheet. / example.com/review / Read the review / Example figures. Double-click a chart to type your own.
Website report / Visitors in the third quarter / People stay longer and most now come on a phone. / 38k: visits; 2:41: time on site; 64%: on a phone / area|Jul,Aug,Sep|Visits:10.4,12.1,15.5||k / Visits by month / bars|Search,Social,Email,Direct|Visits:17,9,7,5||k / Where they came from / What worked: Short how-to pages brought in half of all searches, and people read to the end.; What next: Make the order page faster on phones, where one in three still gives up. / example.com/stats / Open the live figures / Example figures. Double-click a chart to type your own.
Project status / New office, week 14 / On budget, one week late. The lift is the only worry. / 72%: finished; £410k: spent; 5: weeks to go / bars|Walls,Power,Floors,Paint,Furniture|Done:100,90,75,60,20||% / How far along / pie|Building,Fittings,Fees,Reserve|Budget:58,24,11,7 / Budget / Risks: The lift arrives ten days late, so the furniture for the fourth floor has to wait.; Decisions: Choose carpet colours by Friday, or the fitters move to their next job. / example.com/project / See the site photos / Example figures. Double-click a chart to type your own.
Survey results / What our customers think / We asked 640 people in May. Most would send a friend our way. / 8.7: out of 10; 640: answers; 91%: would come back / columns|Food,Staff,Price,Speed,Place|2025:8.1,8.6,7.2,6.9,8/2026:8.6,9.1,7.4,8.2,8.3 / Marks out of ten / ring|Very happy,Happy,Not sure,Unhappy|People:52,34,9,5 / How they feel / Best news: Speed is up more than a point after the new till, and queues are half as long.; Listen to this: Prices are still the weakest mark. People ask for a smaller lunch deal. / example.com/survey / Read every answer / Example figures. Double-click a chart to type your own.
Energy report / Power used in our building / We used less every quarter, thanks to new lights and warmer coats. / 18%: less than last year; 64: solar panels; £9k: saved / columns|Q1,Q2,Q3,Q4|2025:88,61,54,82/2026:74,49,43,68||| / Megawatt hours by quarter / pie|Heating,Lights,Computers,Kitchen|Use:51,17,22,10 / What uses it / What helped: Lights that switch off when a room is empty, and heating that starts an hour later.; Next step: Better windows on the north side, where most of the warmth gets out. / example.com/energy / See today's use / Example figures. Double-click a chart to type your own.
Health check / A year at the clinic / We saw more people and they waited less. / 14,200: visits; 11 min: average wait; 97%: felt listened to / lines|Q1,Q2,Q3,Q4|Minutes waited:21,17,14,11 / Average wait in minutes / bars|Check-ups,Vaccines,Injuries,Advice|Visits:5200,4100,2700,2200 / Why people came / What changed: Phone advice every morning from eight, so fewer people wait for a short question.; What is next: A second nurse on Mondays, our busiest day, starting after the summer. / example.com/clinic / Book a visit / Example figures. Double-click a chart to type your own.
School report / How our pupils are doing / Results rose in every subject, and most of all in maths. / 412: pupils; 96%: attendance; 31: clubs / columns|Maths,Reading,Writing,Science|2025:68,74,66,70/2026:77,79,71,76||% / Pupils at the expected level / ring|Walk,Bike,Bus,Car|Pupils:44,18,21,17 / How they get to school / We are proud of: The new maths corner, and the older pupils who help run it every lunchtime.; Next year: Writing, writing and more writing, with a visiting author every term. / example.com/results / See every year group / Example figures. Double-click a chart to type your own.
Marketing report / Spring campaign / Email did most of the work, and the video did better than hoped. / 5,400: new contacts; £2.10: each; 3.8x: return / bars|Email,Video,Search,Print|Contacts:2300,1400,1100,600 / New contacts by channel / pie|Email,Video,Search,Print|Spend:18,37,29,16 / What we spent / What worked: Asking one question instead of making one offer. Replies more than doubled.; What did not: The print advert. It cost the most for each contact, so we would skip it. / example.com/campaign / Watch the video / Example figures. Double-click a chart to type your own.
Money plan / A budget for one household / One page that shows what comes in, what goes out and what is left. / £2,900: comes in; £2,470: goes out; £430: is left / columns|Jan,Feb,Mar,Apr,May,Jun|Saved:180,240,210,330,390,430|£ / Saved each month / ring|Home,Food,Travel,Bills,Fun|Spent:38,21,14,17,10 / Where it goes / Easy wins: Cancel what you do not use, plan a week of meals and shop with a list.; Goal: Three months of costs in the bank by next summer, saved a little every month. / example.com/budget / Get the worksheet / Example figures. Double-click a chart to type your own.
Volunteer report / Ten thousand hours of help / Thank you. Here is what your time turned into. / 184: volunteers; 10,060: hours; 7: towns / area|2022,2023,2024,2025,2026|Hours:4200,5900,7300,8800,10060 / Hours given each year / bars|Food bank,Driving,Phones,Garden|People:71,48,37,28 / Where people helped / A big thank you: To Jo, who drove 4,000 miles this year without getting a single parking ticket.; We need: Drivers for Wednesday mornings. Two hours is plenty, and we pay for fuel. / example.com/volunteer / Join us / Example figures. Double-click a chart to type your own.
Market overview / Who buys bikes, and why / City bikes lead, and electric is catching up fast. / 1 in 4: is electric; £640: average price; 38: average age / lines|2022,2023,2024,2025,2026|City:34,35,33,32,31/Electric:9,13,17,21,25||% / Share of sales / bars|Getting to work,Fitness,Family,Sport|Buyers:42,27,19,12||% / Main reason / What we see: Buyers ask about range first and price second. Few of them ask about speed.; What it means: Stock more electric bikes before spring and let people try them first. / example.com/bikes / Get the data / Example figures. Double-click a chart to type your own.
`;
/** head: category, layouts, sizes, label, search words. A label names the layout for people choosing between the two. */
const pageList = PAGE.map((n) => PAGES[n]), dataList = DATAS.map((n) => DATA[n]);
const SETS = {
  card: ['Business cards', CARDS, (l) => CARD_SIZE[l], ['side tile', 'code first', 'top band', 'framed', 'upright', 'dotted code'], 'business card contact details visit'],
  flyer: ['Flyers', pageList, (l, i) => (i % 3 === 2 ? A5 : A4), PAGE, 'flyer leaflet handout'], facts: ['Flyers', dataList, () => A4, DATAS, 'flyer facts infographic figures'],
  poster: ['Posters', pageList, () => POST, PAGE, 'poster notice'], wall: ['Posters', dataList, () => POST, DATAS, 'poster facts infographic figures'],
  menu: ['Menus', MENUS, (l) => (l === 2 ? A4 : A5), ['top band', 'table sign', 'side panel'], 'menu food drink restaurant cafe table sign prices'],
  party: ['Invitations', PARTY, () => INV, ['fine frame', 'colour block', 'soft tile'], 'invitation invite rsvp reply party'], sign: ['Life events', PARTY, () => A5, ['fine frame', 'colour block', 'soft tile'], 'sign table party wedding event'],
  ticket: ['Tickets and labels', TICKETS, () => TICKET, ['stub', 'code first'], 'ticket admit entry number'], label: ['Tickets and labels', LABELS, () => LABEL, ['band', 'framed'], 'label sticker tag packaging'],
  graph: ['Social and screen', SOCIAL.graph, (l, i, c) => (c.size === 'tall' ? TALL : SQ), ['clean', 'big number'], 'social media post instagram facebook linkedin infographic'], scan: ['Social and screen', SOCIAL.scan, (l, i, c) => (c.size === 'story' ? STORY : SQ), ['split', 'block'], 'social media post story screen'],
  news: ['Newsletters', NEWS, () => A4, ['banner', 'sidebar'], 'newsletter news update letter'], report: ['Reports', REPORTS, () => A4, ['overview', 'side panel', 'two halves'], 'report results figures summary dashboard one page'],
};
export function codeDesigns() {
  const out = []; let turn = 0;
  for (const part of TEXT.trim().split(/^# /m).slice(1)) {
    const [first, ...lines] = part.trim().split('\n'), [key, names] = first.split('|').map((x) => x.trim()), fields = names.split(' '), [group, layouts, size, labels, find] = SETS[key];
    lines.forEach((line, i) => { const v = line.split(' / '), c = Object.fromEntries(fields.map((f, j) => [f, (v[j] ?? '').trim().replace(/\\n/g, '\n')])), graph = !!c.g, scan = !!(c.c || c.code), title = key === 'card' ? `${c.job} with code` : key === 'ticket' ? `${c.k} ticket` : key === 'label' ? `${c.t} label` : c.t;
      for (const j of [0, 1]) { const l = (i * 2 + j) % layouts.length, p = PALS[(turn * 5 + j * 4 + i) % PALS.length], f = FACES[(turn + i + j * 3) % FACES.length]; turn++; out.push({ group, name: `${title}, ${labels[l]}`, size: size(l, i, c), pages: 1, make: (k) => { layouts[l](k, c, p, f); return solid(p.bg); }, words: `${find} ${c.k ?? ''} ${c.s ?? ''} ${p.find} ${graph ? 'chart graph diagram data numbers' : ''} ${scan ? 'qr code scan phone' : ''}`.toLowerCase() }); } });
  }
  return out;
}

/** Slideshows with real charts (h) and codes (r), read by template-slides.js. */
export const CODE_DECKS = String.raw`
# Sales update | Clean Blue, Midnight Ocean | chart graph qr code business figures quarter revenue
t Sales update | How the year is going, in five slides | Your Name
h Sales by month, £k | columns:Jan,Feb,Mar,Apr,May,Jun:Shop=21 20 23 22 23 24/Online=9 11 14 16 20 24:: | Online passed the shop for the first time in June.
h What sold | ring:Bread,Cakes,Drinks,Gifts:Share=41 28 19 12:: | Gifts are small but growing fastest.
c What we do next | Boxes: Order twice as many; People: Hire for Saturdays; Site: Make checkout faster
r All the figures | Scan to open the live report on your phone. | example.com/sales
# Survey results | Studio Sage, Pop Lemon | chart graph qr code answers feedback customers
t You told us | What 640 customers said in May | Research team
h How happy people are | pie:Very happy,Happy,Not sure,Unhappy:People=52 34 9 5:: | More than eight in ten are happy or very happy.
h Marks out of ten | bars:Staff,Food,Place,Speed,Price:Mark=9.1 8.6 8.3 8.2 7.4:: | Staff come first. Prices are the weakest mark.
v What we heard | Keep: Friendly staff, Fresh food, Late opening | Change: Prices, Queues at noon, Parking
r Your turn | Two questions, less than a minute. | example.com/survey
# Annual meeting | Ledger Oxford, Split Cobalt | chart graph qr code members club charity year review
t Annual meeting | Our year, our money and our plans | The committee
h Members | lines:2021,2022,2023,2024,2025:Members=1210 1390 1620 1880 2140:: | We have grown every year since the hall reopened.
h Where the money came from | ring:Fees,Events,Grants,Gifts:Income=46 25 18 11:: | Fees and events pay for almost three quarters of what we do.
p To vote on | The accounts for last year; Two new committee members; Repairs to the hall
r Vote now | Scan the code. Voting closes at nine tonight. | example.com/vote
# Science lesson | Chalk Green, Paper Sky | chart graph qr code school class experiment
t Do plants grow better with music? | Our experiment in room 12 | Class 5B
p What we did | Twelve bean plants on one shelf; Half heard music for two hours a day; We measured every Friday
h What we found | lines:Week 1,Week 2,Week 3,Week 4:Music=3 8 15 23/Quiet=3 7 15 22:: cm | The difference is one centimetre. That could be chance.
f So, does it work? | Maybe | We need more plants and more weeks to be sure.
r Try it yourself | Scan for the steps and the worksheet. | example.com/beans
# Quiz night | Comic Yellow, Confetti Party | chart graph qr code fun game pub team
t Quiz night | Six rounds and one winner | Your host
r Join in | Scan to give your team a name. | example.com/quiz
s Round one | Food and drink
h Scores so far | bars:Quizzy Rascals,The Guessers,Table Nine,Late Again:Points=42 38 35 21:: | Everything can still change. Late Again, we believe in you.
e Thank you | Same time next Thursday
# Investor update | Glass Lagoon, Mono Paper | chart graph qr code startup funding growth company
t Investor update | Ten thousand users and what comes next | Your Name, founder
h Users | area:Jan,Mar,May,Jul,Sep,Nov:Users=900 1800 3200 5100 7900 10400:: | It took fourteen months to find the first five thousand, and four to find the next.
h Money in and out, £k | columns:Q1,Q2,Q3,Q4:In=40 62 91 138/Out=85 88 94 101:: | We earned more than we spent for the first time.
c What we need | People: Two engineers; Time: Twelve months; Money: £600,000
r Read the details | The full plan, with every number. | example.com/plan
# Health talk | Wave Coast, Bubble Mint | chart graph qr code wellbeing sleep doctor
t Sleep better | Small habits that really help | Your Name, nurse
h How long we sleep | columns:Mon,Tue,Wed,Thu,Fri,Sat,Sun:Hours=6.4 6.6 6.5 6.3 6.9 8.1 7.8:: | We try to catch up at weekends. It only half works.
p Try tonight | No screens for the last hour; A cool, dark room; The same bedtime every day
h What helped people most | bars:Same bedtime,No phone in bed,Less coffee,Warm bath:People=61 48 35 22::% | A fixed bedtime helped more than anything else.
r Keep a sleep diary | Scan to print a page for the next two weeks. | example.com/sleep
# Budget talk | Press Cream, Grid Steel | chart graph qr code money finance plan costs
t Next year's budget | What we spend, what we save and why | Finance team
h Where it goes | pie:People,Tools,Rent,Travel,Other:Share=49 21 14 9 7:: | Half of everything we spend goes on people.
h This year and next, £k | columns:People,Tools,Rent,Travel:This year=40 16 14 11/Next year=43 19 14 8:: | Tools and people go up. Travel comes down.
v In short | We spend more on: Training, Better tools, Support | We spend less on: Flights, Printing, Unused software
r Ask a question | Send it now and we will answer at the end. | example.com/ask
# Town meeting | Frame Pearl, Paper Meadow | chart graph qr code council community street plan
t A new High Street | What you asked for and what we plan | Town council
h What you asked for | bars:More trees,Safer crossings,Benches,Bike racks:People=412 388 240 175:: | More than six hundred people answered.
i More room for people | Wider paths, forty new trees and places to sit in the shade.
h When work happens | columns:Spring,Summer,Autumn,Winter:Days of work=20 45 38 10:: | We stop for the summer fair and for December.
r Tell us what you think | Answers are open until the end of the month. | example.com/highstreet
# Workshop | Neon Lime, Split Tangerine | chart graph qr code training course team
t Better meetings | A two-hour workshop | Your Name
h Where our week goes | ring:Meetings,Email,Real work,Breaks:Hours=14 9 13 4:: h | We spend more time in meetings than on the work itself.
c Three rules | Say why: One goal for each meeting; Say who: Six people at most; Say when: End ten minutes early
r Rate your last meeting | Scan and answer honestly. Nobody sees your name. | example.com/rate
e Now try it | One meeting, all three rules
`;
/** A real chart on a slide: kind:names:series=numbers/series=numbers:before:after */
export function slideChart(k, p, t, x, y, w, h) {
  const [kind, cats, rows, pre = '', post = ''] = t.split(':'), white = p.dark && (rows.includes('/') || kind === 'pie' || kind === 'ring'), a = white ? 0.022 : 0, b = (a * k.w) / k.h;
  if (white) { const q = p.sq || p.s === 'Grid' || p.s === 'Mono' || p.s === 'Studio'; k.s(q ? 1 : 2, '#ffffff', x, y, w, h, q ? {} : { adj: [1400] }); P(k, 'Chart tile'); }
  return chart(k, { bg: white ? '#ffffff' : p.bg, ac: p.ac, dark: p.dark && !white, at: 0 }, `${kind}|${cats}|${rows.split('/').map((r) => r.replace('=', ':').replace(/(\d) (?=\d)/g, '$1,')).join('/')}|${pre}|${post}`, x + a, y + b, w - a * 2, h - b * 2, { z: 3.6, font: p.b === 'Segoe Print' ? 'Segoe UI' : p.b, back: white ? '#ffffff' : p.bg });
}
export function slideCode(k, p, t, cx, cy, z) { code(k, { code: p.dark ? '#111111' : p.ink, ac: p.ac, dark: p.dark }, t, cx, cy, z); return k.out.at(-1); }
