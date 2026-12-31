/* Slideshow templates: whole decks with their own words, in twenty styles. The same slide layouts can be added one at a time from the
 * Slides panel. SPDX-License-Identifier: AGPL-3.0-only */
import { blend } from './template-kit.js';
import { photo } from './template-social.js';
import { MORE } from './template-slides-more.js';
import { CODE_DECKS, slideChart, slideCode } from './template-codes.js';


export const WIDE = [960, 540];
/** bg page, ink words, sub quieter words, ac accent, on words on the accent, card tiles, ph picture tones. */
const STYLES = {
  Clean: { f: 'Segoe UI Semibold', b: 'Segoe UI', tr: 'fade', pal: { Blue: ['#ffffff', '#14213d', '#5a6680', '#2156d9', '#ffffff', '#eff3fb', '#dbe5fa', '#9fb8ee', '#3f66c9'], Teal: ['#ffffff', '#12302f', '#54706e', '#0b7a75', '#ffffff', '#ebf5f4', '#d3ebe8', '#8fc9c2', '#2f8a83'] } },
  Midnight: { f: 'Segoe UI Light', b: 'Segoe UI', tr: 'fade', dark: 1, pal: { Ocean: ['#0d1b2e', '#f2f7fb', '#a9bdd0', '#4fd1c5', '#0d1b2e', '#1a2d45', '#4a6d90', '#2a4866', '#1a3049'], Violet: ['#1a1433', '#f6f3ff', '#bdb3dc', '#b79bff', '#1a1433', '#2a2150', '#6d5aa8', '#463878', '#2c2255'] } },
  Studio: { f: 'Georgia', b: 'Segoe UI', tr: 'wipe', pal: { Sand: ['#f6f1e9', '#26201a', '#6c6157', '#a1481f', '#ffffff', '#ece3d6', '#e6d3bf', '#c79f7c', '#8d6241'], Sage: ['#eef1ea', '#1f2d26', '#5a6b60', '#3f6b50', '#ffffff', '#dfe6da', '#ccd9c8', '#98b094', '#567a61'] } },
  Pop: { f: 'Segoe UI Black', b: 'Segoe UI', tr: 'push', pal: { Coral: ['#fff4ee', '#2b1430', '#6f5470', '#d8344f', '#ffffff', '#ffffff', '#ffc9a8', '#ff8f78', '#c9335f'], Lemon: ['#fff9dc', '#1d2340', '#5c617b', '#3546d3', '#ffffff', '#ffffff', '#ffe27a', '#8f9bff', '#3546d3'] } },
  Grid: { f: 'Bahnschrift', b: 'Bahnschrift', tr: 'cover', pal: { Steel: ['#f3f5f7', '#111820', '#55616e', '#c2410c', '#ffffff', '#ffffff', '#d5dde5', '#99a9b8', '#4f6374'], Carbon: ['#14181d', '#eef2f5', '#a3afba', '#f2a33a', '#14181d', '#20272f', '#5b6875', '#38434f', '#252d36'] } },
  Aurora: { f: 'Segoe UI Semibold', b: 'Segoe UI', tr: 'zoom', dark: 1, pal: { Sea: ['#0b5f86', '#ffffff', '#d9eff4', '#ffe08a', '#123c4c', '#0a4c6c', '#8fe0d0', '#38a3b5', '#0b4f6e'], Dusk: ['#4a2a7b', '#ffffff', '#ecdff7', '#ffc2a1', '#3a1f5e', '#3a2064', '#f3a6c0', '#9a5bbd', '#40246b'] } },
  Paper: { f: 'Candara', b: 'Candara', tr: 'circle', pal: { Sky: ['#eaf5fb', '#173a4d', '#4d6b7a', '#1f7a9c', '#ffffff', '#ffffff', '#ffe0a3', '#9bd1e6', '#4c9fc0'], Meadow: ['#eef7e6', '#25402a', '#56705a', '#3c7a3f', '#ffffff', '#ffffff', '#ffe08f', '#a9d69a', '#5f9f5c'] } },
  Mono: { f: 'Segoe UI Black', b: 'Segoe UI', tr: 'split', pal: { Paper: ['#ffffff', '#0b0b0b', '#5c5c5c', '#0b0b0b', '#ffffff', '#f0f0f0', '#dcdcdc', '#a8a8a8', '#5e5e5e'], Ink: ['#0b0b0b', '#ffffff', '#b5b5b5', '#e8ff52', '#0b0b0b', '#1c1c1c', '#6a6a6a', '#3e3e3e', '#242424'] } },
  // Modern
  Split: { f: 'Franklin Gothic Heavy', b: 'Segoe UI', tr: 'push', sq: 1, pal: { Cobalt: ['#ffffff', '#10162f', '#535c7a', '#3b3bff', '#ffffff', '#f0f1ff', '#c9ccff', '#8a8cff', '#2a2ab8'], Tangerine: ['#fffaf5', '#2a1a12', '#71594c', '#c8470a', '#ffffff', '#ffeedf', '#ffd3ad', '#ff9c5a', '#a83a06'] } },
  Glass: { f: 'Century Gothic', b: 'Segoe UI', tr: 'zoom', dark: 1, glass: 1, pal: { Lagoon: ['#0f4c75', '#ffffff', '#dcecf5', '#9df3e2', '#0d3a4f', '#2a6d94', '#53d3c4', '#2f7fd0', '#123a66'], Berry: ['#6a1b5d', '#ffffff', '#f5dff0', '#ffd0e6', '#5a1450', '#843a78', '#ff8fb5', '#9b4ad0', '#3d1466'] } },
  Neon: { f: 'Bahnschrift', b: 'Bahnschrift', tr: 'cover', dark: 1, line: 1, pal: { Lime: ['#0c0f14', '#f3f7f5', '#a5b1ae', '#b6ff3c', '#0c0f14', '#161b22', '#5d8a35', '#3f6a2c', '#1d2b1c'], Magenta: ['#120a1a', '#fbf3ff', '#c0aacd', '#ff5ad1', '#1a0a18', '#1f1230', '#9a55d8', '#6a3b9a', '#2c1645'] } },
  Wave: { f: 'Trebuchet MS', b: 'Segoe UI', tr: 'wipe', pal: { Coast: ['#ffffff', '#0f2e46', '#4f6b80', '#0a6fb0', '#ffffff', '#eaf4fb', '#bfe3f5', '#6cbbe3', '#1b7fb8'], Peach: ['#fffdfb', '#3a2030', '#78606c', '#c23b5e', '#ffffff', '#fff0ec', '#ffd8c7', '#ffab9a', '#d8607a'] } },
  // Classic
  Frame: { f: 'Garamond', b: 'Palatino Linotype', tr: 'fade', mid: 1, box: 1, sq: 1, pal: { Ivory: ['#fbf8f1', '#2a2622', '#6b6259', '#7a2e2e', '#ffffff', '#f1ebdd', '#e5d9c3', '#c2a883', '#7f5f45'], Pearl: ['#f7f8fa', '#1f2a3a', '#5c6778', '#2f4a73', '#ffffff', '#e9edf3', '#d6deea', '#a3b3cb', '#506a92'] } },
  Ledger: { f: 'Palatino Linotype', b: 'Palatino Linotype', tr: 'wipe', band: 1, sq: 1, pal: { Oxford: ['#faf9f6', '#14233f', '#5a6478', '#9a6a12', '#ffffff', '#eeece4', '#d9dfe9', '#a9b5ca', '#3f5479'], Burgundy: ['#fcf8f5', '#4a1524', '#76585f', '#8a2d42', '#ffffff', '#f3e8e4', '#ead2cf', '#cf9c9c', '#8a3f50'] } },
  Heritage: { f: 'Baskerville Old Face', b: 'Palatino Linotype', tr: 'split', dark: 1, mid: 1, box: 1, sq: 1, pal: { Navy: ['#101d38', '#f7f1e1', '#c5bfae', '#d9b45b', '#101d38', '#1a2a4c', '#5a6b94', '#4a5d8a', '#1a2a4c'], Forest: ['#12302a', '#f5f1e3', '#bccabb', '#dcbf6a', '#12302a', '#1b4038', '#5c8a76', '#4a7a69', '#1b4038'] } },
  Press: { f: 'Bodoni MT', b: 'Georgia', tr: 'none', mid: 1, sq: 1, pal: { Cream: ['#f7f3e8', '#1c1a17', '#5d574c', '#a32020', '#ffffff', '#ebe4d2', '#dcd3bd', '#b3a88f', '#5f5747'], Grey: ['#f4f4f2', '#191919', '#595959', '#1f4e79', '#ffffff', '#e6e6e2', '#d5d8da', '#a4adb4', '#56646e'] } },
  // Fun
  Confetti: { f: 'Kristen ITC', b: 'Segoe UI', tr: 'circle', mid: 1, fun: 1, pal: { Party: ['#ffffff', '#2b1f4b', '#6a608a', '#7a35d0', '#ffffff', '#f6f0ff', '#ffd166', '#ff7aa2', '#3bb2e0'], Candy: ['#fff5fa', '#46163a', '#845a78', '#d0247a', '#ffffff', '#ffffff', '#ffc6df', '#8fd3ff', '#ff6fae'] } },
  Chalk: { f: 'Segoe Print', b: 'Segoe Print', tr: 'wipe', dark: 1, box: 1, line: 1, pal: { Green: ['#234a3c', '#f7f7ee', '#cfdccd', '#ffe17a', '#234a3c', '#2c5a4a', '#8fc7a8', '#5f9c80', '#39705a'], Slate: ['#2b3038', '#f5f5f2', '#c5cad1', '#8fe0ff', '#20252c', '#363d47', '#8a97a8', '#5f6c7d', '#454f5d'] } },
  Comic: { f: 'Cooper Black', b: 'Trebuchet MS', tr: 'zoom', fun: 1, pop: 1, pal: { Yellow: ['#ffe34d', '#151515', '#3d3a2a', '#d4202a', '#ffffff', '#ffffff', '#fff6c2', '#4db5f0', '#1f6fc4'], Blue: ['#5cc8f5', '#10182b', '#1d3c52', '#d11f5a', '#ffffff', '#ffffff', '#e2f6ff', '#ffe34d', '#ff7d3b'] } },
  Bubble: { f: 'Berlin Sans FB', b: 'Segoe UI', tr: 'circle', fun: 1, pal: { Mint: ['#e6f8f0', '#17403a', '#4a6f68', '#0f7d6b', '#ffffff', '#ffffff', '#ffd9a0', '#8fe0c8', '#3da78f'], Grape: ['#f2ecff', '#33205e', '#6a5a90', '#6a3fc9', '#ffffff', '#ffffff', '#ffcf8a', '#c2a8ff', '#8a63e0'] } },
};
export const LOOKS = Object.entries(STYLES).flatMap(([s, v]) => Object.keys(v.pal).map((p) => `${s} ${p}`));
const look = (name) => { const [s, p] = String(name).split(' '), S = STYLES[s] ?? STYLES.Clean, c = S.pal[p] ?? Object.values(S.pal)[0], ink = c[0] === '#ffffff' ? '#ffffff' : c[1]; return { ...S, h: S.f === 'Segoe UI Light' ? 'Segoe UI Semibold' : S.f, s: STYLES[s] ? s : 'Clean', bg: c[0], ink: c[1], sub: c[2], ac: c[3], on: c[4], card: S.glass ? { type: 'solid', color: '#ffffff', alpha: 0.16 } : c[5], ph: c.slice(6), light: ink }; };

// ---- parts ---------------------------------------------------------------------------------------
const L = 0.07, W = 0.86, cut = (t, by) => t.split(by).map((x) => x.trim()), pair = (t) => { const i = t.indexOf(': '); return i < 0 ? [t.trim(), ''] : [t.slice(0, i).trim(), t.slice(i + 2).trim()]; };
/** What the style puts behind every slide. */
function back(k, p, big, i, kind) {
  more(k, p, big, kind);
  const q = (n, c, x, y, z, o) => k.q(n, c, x, y, z, o), soft = (c, a) => ({ type: 'solid', color: c, alpha: a });
  if (p.s === 'Clean') { if (big) { k.r(p.ac, 0, 0, 0.018, 1); q(3, soft(p.ph[0], 0.6), 0.93, 0.1, 0.62); q(3, soft(p.ph[1], 0.35), 1, 0.45, 0.4); } else k.r(p.ac, L, 0.075, 0.045, 0.009); }
  if (p.s === 'Midnight') { q(3, soft(p.ph[1], 0.55), big ? 0.86 : 0.98, big ? 0.2 : 0, big ? 1.1 : 0.6); q(3, soft(p.ph[0], 0.28), big ? 0.72 : 0.9, big ? 0.95 : 1.02, big ? 0.6 : 0.3); }
  if (p.s === 'Studio') { k.hl(p.ink, L, 0.9, W, 0.12); if (big) k.hl(p.ink, L, 0.1, W, 0.12); }
  if (p.s === 'Pop') { if (big) { q(3, p.ac, 0.95, 0.08, 0.8); q(12, p.ph[0], 0.8, 0.82, 0.3).rot = 14; q(3, p.ph[1], 0.62, 1, 0.24); } else { q(3, p.ph[0], 0.985, 0.03, 0.3); q(3, p.ac, 0.93, 0, 0.13); } }
  if (p.s === 'Grid') { for (let j = 1; j < 6; j++) k.vl(p.ph[0], j / 6, 0, 1, 0.07); k.r(p.ac, 0, big ? 0.96 : 0.985, big ? 1 : 1 / 6, big ? 0.04 : 0.015); }
  if (p.s === 'Aurora') { q(3, soft(p.ph[1], 0.35), 0.05, 1, 0.9); q(3, soft(p.ph[0], 0.16), 0.96, 0, big ? 1.1 : 0.6); }
  if (p.s === 'Paper') { q(3, soft(p.ph[0], 0.8), big ? 0.88 : 0.97, big ? 0.16 : 0.03, big ? 0.42 : 0.24); k.s(3, soft(p.ph[1], 0.55), -0.15, big ? 0.8 : 0.93, 1.3, 0.5); }
  if (p.s === 'Mono' && big) k.r(p.ac, 0.62, 0, 0.38, 1);
  if (!big) k.t(String(i + 1), 2.6, p.box ? 0.85 : 0.87, p.box ? 0.88 : 0.925, 0.06, 0.05, { font: p.b, color: p.sub, align: 'right' }).name = 'Slide number';
}
/** The same for the later styles. */
function more(k, p, big, kind) {
  const q = (n, c, x, y, z, o) => k.q(n, c, x, y, z, o), soft = (c, a) => ({ type: 'solid', color: c, alpha: a }), [a, b, c] = p.ph;
  if (p.s === 'Split') { if (kind === 'e') k.r(p.ac, 0.72, 0, 0.28, 1); else if (!big && kind !== 'p' && kind !== 'i') { k.r(p.ac, 0.975, 0, 0.025, 0.5); k.r(b, 0.975, 0.5, 0.025, 0.5); } }
  if (p.s === 'Glass') { q(3, soft(a, 0.5), big ? 0.9 : 0.97, 0.05, big ? 0.9 : 0.55); q(3, soft(b, 0.6), 0.04, 0.95, big ? 0.9 : 0.6); if (big) q(3, soft(p.ac, 0.22), 0.66, 1, 0.5); if (kind === 't') k.s(2, p.card, L - 0.03, 0.16, 0.63, 0.74, { adj: [900], line: { color: '#ffffff', w: 1, alpha: 0.4 } }); }
  if (p.s === 'Neon') { const ring = (x, y, z, col, w) => q(3, null, x, y, z, { line: { color: col, w: w } }); if (big) { ring(0.86, 0.36, 0.8, p.ac, 5); ring(0.86, 0.36, 0.62, a, 3); ring(0.86, 0.36, 0.44, b, 2); } else { k.r(p.ac, 0, 0.12, 0.012, 0.13); ring(0.97, 0.05, 0.22, p.ac, 3); } }
  if (p.s === 'Wave') { const d = big ? 0 : 0.17; k.s(3, soft(a, 0.7), -0.25, 0.76 + d, 1, 0.6); k.s(3, soft(b, 0.6), 0.2, 0.8 + d, 1.15, 0.6); if (big) k.s(3, soft(p.ac, 0.85), -0.1, 0.92, 1.3, 0.4); }
  if (p.s === 'Frame') { k.frame(p.ac, 0.035, 0.3); k.frame(p.ac, 0.052, 0.1); }
  if (p.s === 'Ledger') { if (big) { k.r(p.ink, 0, 0, 1, 0.13); k.r(p.ac, 0, 0.13, 1, 0.012); k.r(p.ink, 0, 0.93, 1, 0.07); } else if (kind !== 'i') { k.r(p.ink, 0, 0.07, 1, 0.22); k.r(p.ac, 0, 0.29, 1, 0.01); } }
  if (p.s === 'Heritage') { k.frame(p.ac, 0.04, 0.22); for (const [x, y] of [[0.0225, 0.04], [0.9775, 0.04], [0.0225, 0.96], [0.9775, 0.96]]) { q(4, p.bg, x, y, 0.07); q(4, p.ac, x, y, 0.035); } }
  if (p.s === 'Press') { k.hl(p.ink, L, 0.05, W, 0.7); k.hl(p.ink, L, 0.068, W, 0.15); if (big) { k.hl(p.ink, L, 0.925, W, 0.15); k.hl(p.ink, L, 0.938, W, 0.7); } }
  if (p.s === 'Confetti') { const set = [1, 3, 5, 12], col = [a, b, c, p.ac], fall = (n, y, hh, z, o) => { for (let i = 0; i < n; i++) { const s = q(set[(i * 7 + o) % 4], col[(i * 5 + (i >> 2) + o) % 4], ((i + 0.5) * 0.618034 + o * 0.13) % 1, y + (((i * 0.4142 + o * 0.3) % 1) * hh), z * (0.55 + ((i * 3) % 5) / 6)); s.rot = (i * 47) % 360; } }; if (big) { fall(34, 0.02, 0.15, 0.045, 0); fall(34, 0.88, 0.11, 0.045, 1); } else fall(20, 0.012, 0.055, 0.028, 2); }
  if (p.s === 'Chalk') { k.frame('#a9764a', 0.016, 3.4); if (kind === 'e' || kind === 'q') { q(3, null, 0.88, 0.2, 0.16, { line: { color: p.ac, w: 3 } }); for (let i = 0; i < 8; i++) { const r = (i * Math.PI) / 4, o = k.r(p.ac, 0, 0, 0.022, 0.006); o.x = 0.88 * k.w + Math.cos(r) * 0.125 * k.m - o.w / 2; o.y = 0.2 * k.h + Math.sin(r) * 0.125 * k.m - o.h / 2; o.rot = i * 45; } } }
  if (p.s === 'Comic') { for (let y = 0; y < (big ? 7 : 3); y++) for (let x = 0; x < (big ? 9 : 6); x++) q(3, soft(p.ph[0], 0.75), 0.985 - x * 0.03 - (y % 2) * 0.015, 0.03 + y * 0.046, 0.034 - x * 0.003); if (kind === 't' || kind === 'e') { q(92, p.ink, 0.808, 0.565, 0.74); q(92, p.ph[1], 0.8, 0.55, 0.74); q(92, p.ac, 0.8, 0.55, 0.46); q(12, p.ph[0], 0.8, 0.55, 0.22).rot = 12; } }
  if (p.s === 'Bubble') { const z = big ? 1 : 0.55; q(3, soft(b, 0.55), big ? 0.9 : 0.97, 0.06, 0.55 * z); q(3, soft(a, 0.8), big ? 0.98 : 1, big ? 0.4 : 0.2, 0.3 * z); q(3, soft(b, 0.45), 0.02, 0.98, 0.5 * z); if (big) { q(3, soft(p.ac, 0.7), 0.5, 0.95, 0.07); q(3, soft(a, 0.9), 0.56, 0.88, 0.04); } }
}
const paper = (p) => (p.s === 'Midnight' ? blend(120, p.ph[2], p.bg) : p.s === 'Aurora' || p.s === 'Glass' ? blend(135, p.bg, p.ph[2]) : p.bg);
const title = (k, p, t, w = W, x = L) => { const o = k.t(t, 6.6, x, 0.1, w, 0.17, { font: p.f, color: p.band ? p.bg : p.ink, valign: 'middle', sp: 0.95, ...(p.mid && { align: 'center' }) }); o.name = 'Title'; if (p.s === 'Press' || p.s === 'Frame') k.hl(p.ac, x + w / 2 - 0.04, 0.275, 0.08, 0.25); return o; };
const words = (k, p, t, x, y, w, h, z = 3.7, o = {}) => k.t(t, z, x, y, w, h, { font: p.b, color: p.sub, sp: 1.1, ...o });
const SQUARE = (p) => p.sq || p.s === 'Grid' || p.s === 'Mono' || p.s === 'Studio';
const tile = (k, p, x, y, w, h, c = p.card) => { const n = SQUARE(p) ? 1 : 2, o = n === 1 ? {} : { adj: [p.fun ? 2600 : 1400] }; if (p.pop) k.s(n, p.ink, x + 0.007, y + 0.014, w, h, o).name = 'Shadow'; return k.s(n, c, x, y, w, h, { ...o, ...(p.pop && { line: { color: p.ink, w: 2.5 } }), ...(p.line && { line: { color: p.s === 'Neon' ? p.ph[1] : p.sub, w: 1.5 } }) }); };
const plate = (p) => ({ ...p, dark: p.dark });
/** A list with real bullets, so more points can be typed below. */
function points(k, p, list, x, y, w, h, z) { const o = k.t(list.join('\n'), z, x, y, w, h, { font: p.b, color: p.ink, after: 1.5, sp: 1.1 }), d = k.doc.stories[o.story]; for (const q of d.paras) q.list = { bullet: '•' }; return o; }
const come = (l, type, on = 'click') => l.forEach((o, i) => { if (o) o.anim = { type, on, ms: 450, n: i + 1 }; });

// ---- slides: each gets the words after its letter, divided by | --------------------------------------
/** Pictures stop short of a frame. */
const shot = (k, p, x, y, w, h, v) => (p.box ? photo(k, plate(p), Math.max(L, x), Math.max(0.14, y), Math.min(1 - L - Math.max(L, x), w - (x < L ? L - x : 0)), Math.min(0.72, h), v) : photo(k, plate(p), x, y, w, h, v));
const S = {
  t(k, p, [a, b, c]) {
    if (p.mid) { k.t(a, 13, 0.12, 0.2, 0.76, 0.36, { font: p.f, color: p.ink, valign: 'bottom', align: 'center', sp: 0.92 }).name = 'Title'; if (!p.fun) k.hl(p.ac, 0.44, 0.6, 0.12, 0.35); words(k, p, b, 0.16, 0.635, 0.68, 0.12, 4.4, { align: 'center' }); k.t(c, 3.6, 0.2, 0.775, 0.6, 0.07, { font: p.b, color: p.ac, b: true, align: 'center' }); return; }
    if (p.s === 'Split') photo(k, plate(p), 0.6, 0, 0.4, 1, 2); if (p.s === 'Bubble') photo(k, plate(p), 0.67, 0.18, 0.25, 0.68, 6);
    const m = p.s === "Mono" ? 0.5 : p.s === "Pop" ? 0.62 : 0.57; if (p.s === 'Split') { k.t(a, 12, L, 0.18, 0.48, 0.38, { font: p.f, color: p.ink, valign: 'bottom', sp: 0.92 }).name = 'Title'; words(k, p, b, L, 0.59, 0.46, 0.14, 4.4); k.t(c, 3.6, L, 0.79, 0.46, 0.06, { font: p.b, color: p.ac, b: true }); return; }
    if (!['Mono', 'Pop', 'Neon', 'Wave', 'Comic', 'Bubble', 'Glass'].includes(p.s)) { photo(k, plate(p), 0.66, 0.2, 0.27, 0.6, p.s.length % 6); } k.t(a, 12, L, 0.2, m, 0.36, { font: p.f, color: p.ink, valign: 'bottom', sp: 0.92 }).name = 'Title'; words(k, p, b, L, 0.59, Math.min(m, 0.54), 0.14, 4.4); k.t(c, 3.6, L, 0.79, 0.5, 0.06, { font: p.b, color: p.ac, b: true }); },
  s(k, p, [a, b]) { k.r(p.ac, 0, 0, 1, 1); if (p.box) k.frame(p.on, 0.04, 0.25); if (p.fun) { k.q(3, { type: 'solid', color: p.on, alpha: 0.14 }, 0.95, 0.05, 0.7); k.q(3, { type: 'solid', color: p.on, alpha: 0.1 }, 0.04, 1, 0.6); } if (p.mid) { k.t(a, 13, 0.1, 0.22, 0.8, 0.36, { font: p.f, color: p.on, valign: 'bottom', align: 'center', sp: 0.92 }).name = 'Title'; words(k, p, b, 0.15, 0.63, 0.7, 0.16, 4.2, { color: p.on, align: 'center' }); return; } k.t(a, 13, 0.1, 0.24, 0.8, 0.36, { font: p.f, color: p.on, valign: 'bottom', sp: 0.92 }).name = 'Title'; words(k, p, b, 0.1, 0.63, 0.62, 0.16, 4.2, { color: p.on }); },
  p(k, p, [a, b], n) { const l = cut(b, ';'), pic = l.length < 4 && p.s !== 'Mono', low = p.mid || p.band || p.pop; title(k, p, a, pic && !low ? 0.56 : W); if (pic) { if (low) photo(k, plate(p), 0.67, 0.35, 0.26, 0.47, (n + p.s.length) % 6); else shot(k, p, 0.67, 0, 0.33, 1, (n + p.s.length) % 6); } points(k, p, l, L, 0.34, pic ? 0.55 : 0.84, 0.52, 5.4); },
  f(k, p, [a, b, c]) { title(k, p, a); if (p.mid) { const z = k.t(b, 25, L, 0.29, W, 0.35, { font: p.f, color: p.ac, valign: 'middle', align: 'center', sp: 0.9 }); words(k, p, c, 0.2, 0.66, 0.6, 0.18, 4.6, { color: p.ink, align: 'center' }); come([z], 'zoom', 'auto'); return; } const n = k.t(b, 27, L, 0.3, 0.46, 0.42, { font: p.f, color: p.ac, valign: 'middle', sp: 0.9 }); words(k, p, c, 0.57, 0.32, 0.36, 0.42, 5, { color: p.ink, valign: 'middle' }); come([n], 'zoom', 'auto'); },
  c(k, p, [a, b]) { title(k, p, a); const l = cut(b, ';'), g = 0.022, w = (W - g * (l.length - 1)) / l.length; l.forEach((t, i) => { const [h, d] = pair(t), x = L + i * (w + g); tile(k, p, x, 0.34, w, 0.48); k.q(p.s === 'Split' ? 1 : p.s === 'Heritage' ? 4 : p.pop ? 9 : 3, p.ac, x + 0.05, 0.435, p.s === 'Heritage' ? 0.12 : 0.085); k.t(String(i + 1), 3.6, x + 0.025, 0.395, 0.05, 0.08, { font: p.f, color: p.on, align: 'center', valign: 'middle' }); k.t(h, 4.4, x + 0.022, 0.5, w - 0.04, 0.085, { font: p.h, color: p.ink }); words(k, p, d, x + 0.022, 0.59, w - 0.04, 0.215, 3.7); }); },
  b(k, p, [a, b, c]) { title(k, p, a); const l = cut(b, ';').map(pair), v = l.map((x) => parseFloat(x[1].replace(/[^\d.]/g, '')) || 0), m = Math.max(...v), w = 0.56 / l.length, bars = []; l.forEach(([n, t], i) => { const hh = 0.38 * (v[i] / m), x = L + i * w, q = k.r(i === l.length - 1 ? p.ac : p.ph[1], x, 0.76 - hh, w * 0.66, hh); q.name = n; bars.push(q); k.t(t, 3.7, x - w * 0.15, 0.76 - hh - 0.066, w * 0.96, 0.06, { font: p.f, color: p.ink, align: 'center', valign: 'bottom' }); k.t(n, 3.3, x - w * 0.15, 0.775, w * 0.96, 0.065, { font: p.b, color: p.sub, align: 'center' }); }); k.hl(p.sub, L, 0.76, 0.54, 0.12); tile(k, p, 0.68, 0.36, 0.25, 0.42); words(k, p, c, 0.695, 0.38, 0.22, 0.38, 3.8, { color: p.ink, valign: 'middle' }); come(bars, 'rise', 'auto'); },
  h(k, p, [a, b, c]) { title(k, p, a); const y = p.band ? 0.355 : 0.33, h = 0.85 - y, o = slideChart(k, dim(p), b, L, y, 0.57, h); tile(k, p, 0.68, y, 0.25, h); words(k, p, c, 0.702, y + 0.04, 0.206, h - 0.08, 4.6, { color: p.ink, valign: 'middle' }); come([o], 'fade', 'auto'); },
  r(k, p, [a, b, c]) { const z = p.band ? 0.45 : 0.56, m = p.mid && { align: 'center' }; title(k, p, a, p.band ? W : 0.46); words(k, p, b, L, p.band ? 0.38 : 0.34, 0.46, 0.29, 5.8, { color: p.ink, ...m }); k.t(c, 4.6, L, 0.68, 0.46, 0.08, { font: p.b, color: p.ac, b: true, ...m }); slideCode(k, dim(p), c, 0.93 - z * 0.3066, p.band ? 0.6 : 0.53, z); },
  l(k, p, [a, b]) { title(k, p, a); const l = cut(b, ';'), w = W / l.length; k.hl(p.ac, L, 0.5, W, 0.3); l.forEach((t, i) => { const [h, d] = pair(t), x = L + i * w; k.q(3, p.ac, x + 0.016, 0.503, 0.05); k.t(h, 4.2, x, 0.37, w - 0.015, 0.09, { font: p.h, color: p.ink, valign: 'bottom' }); words(k, p, d, x, 0.56, w - 0.02, 0.26, 3.8); }); },
  q(k, p, [a, b]) { if (p.mid) { k.t('“', 24, 0.4, p.fun ? 0.19 : 0.13, 0.2, 0.22, { font: 'Georgia', color: p.ac, align: 'center' }); k.t(a, 8.6, 0.14, 0.32, 0.72, 0.36, { font: p.f, color: p.ink, valign: 'middle', align: 'center', sp: 1 }); words(k, p, b, 0.2, 0.74, 0.6, 0.08, 4, { color: p.ac, b: true, align: 'center' }); return; } k.t('“', 26, L - 0.01, 0.08, 0.2, 0.26, { font: 'Georgia', color: p.ac }); k.t(a, 8.6, 0.13, 0.28, 0.72, 0.4, { font: p.f, color: p.ink, valign: 'middle', sp: 1 }); words(k, p, b, 0.13, 0.73, 0.6, 0.08, 4, { color: p.ac, b: true }); },
  v(k, p, [a, b, c]) { title(k, p, a); [b, c].forEach((t, i) => { const [h, d] = pair(t), x = L + i * 0.44; tile(k, p, x, 0.33, 0.42, 0.5, i ? p.ac : p.card); k.t(h, 4.8, x + 0.03, 0.36, 0.36, 0.095, { font: p.h, color: i ? p.on : p.ink }); const o = points(k, i ? { ...p, ink: p.on } : p, cut(d, ', '), x + 0.03, 0.47, 0.36, 0.34, 4.3); o.name = h; }); },
  i(k, p, [a, b], n) { const r = n % 2; shot(k, p, r ? 0.53 : 0, 0, 0.47, 1, n % 6); const x = r ? L : 0.54; k.t(a, 7, x, 0.2, 0.39, 0.26, { font: p.f, color: p.ink, valign: 'bottom', sp: 0.95 }).name = 'Title'; words(k, p, b, x, 0.5, 0.38, 0.34, 4.5); },
  g(k, p, [a, b]) { title(k, p, a); const l = cut(b, ';'), w = (W - 0.022 * (l.length - 1)) / l.length; l.forEach((t, i) => { const x = L + i * (w + 0.022); photo(k, plate(p), x, 0.32, w, 0.42, (i * 2 + 1) % 6); words(k, p, t, x, 0.76, w, 0.09, 3.8, { color: p.ink }); }); },
  o(k, p, [a, b]) { title(k, p, a); const l = cut(b, ';'), w = W / l.length; l.forEach((t, i) => { const [h, d] = pair(t), c = L + w * (i + 0.5); k.q(3, blend(130, p.ph[0], p.ph[2]), c, 0.46, 0.25).name = 'Photo'; k.t(h, 4.3, c - w / 2, 0.62, w, 0.085, { font: p.h, color: p.ink, align: 'center' }); words(k, p, d, c - w / 2, 0.71, w, 0.08, 3.5, { align: 'center' }); }); },
  e(k, p, [a, b]) { if (p.mid) { k.t(a, 14, 0.12, 0.2, 0.76, 0.38, { font: p.f, color: p.ink, valign: 'bottom', align: 'center', sp: 0.92 }).name = 'Title'; words(k, p, b, 0.18, 0.635, 0.64, 0.16, 4.6, { color: p.ac, align: 'center' }); return; } k.t(a, 13, L, 0.24, p.s === 'Mono' || p.pop ? 0.5 : p.s === 'Split' || p.s === 'Neon' ? 0.6 : 0.72, 0.34, { font: p.f, color: p.ink, valign: 'bottom', sp: 0.92 }).name = 'Title'; words(k, p, b, L, 0.62, 0.5, 0.18, 4.6, { color: p.ac }); },
};
/** Whether light words are needed on the page itself. */
const dim = (p) => ({ ...p, dark: parseInt(p.ink.slice(1, 3), 16) > 150 });
const BIG = new Set(['t', 'e', 'q']);
const TIP = { t: 'Say who you are and what people will know by the end.', s: 'Pause here. This is where a new part begins.', p: 'Say one short sentence for each point. The slide is only a reminder.', f: 'Let the number sink in before you explain it.', c: 'Go through these from left to right.', b: 'Say what the last bar means and why it matters.', h: 'Say what the chart shows before you explain it. Double-click it to change its numbers.', r: 'Give people time to scan the code before you go on.', l: 'Point out where you are today.', q: 'Read this out slowly, then wait a moment.', v: 'Start with the left side, then show what changes on the right.', i: 'Tell the story behind this picture.', g: 'Swap the pictures: right-click one and choose Replace with.', o: 'Say one thing about each person.', e: 'Thank people, then ask for questions.' };
/** Draws one slide of a deck and returns its background. */
function draw(k, name, line, i) { const p = look(name), [kind, ...rest] = [line[0], ...cut(line.slice(2), '|')]; back(k, p, BIG.has(kind), i, kind); S[kind](k, p, rest, i); return kind === 's' ? p.ac : paper(p); }
const dress = (page, name, line) => { page.trans = { type: look(name).tr, ms: 600 }; page.notes = TIP[line[0]]; return page; };

/** Slides that can be added to any slideshow. */
export const LAYOUTS = [['Title', 't Your title | One line that says what this is about | Your name'], ['New part', 's Next part | What this part is about'], ['Points', 'p A clear headline | First point; Second point; Third point'], ['Picture and words', 'i A headline | Say in a sentence or two what the picture shows.'], ['Three columns', 'c Three things | First: Say it in a few words; Second: Say it in a few words; Third: Say it in a few words'], ['Compare', 'v Before and after | Before: one, two, three | After: one, two, three'], ['Big number', 'f One number to remember | 75% | What the number means, in one sentence.'], ['Chart', 'h How it went | columns:2022,2023,2024,2025:Visitors=24 38 51 72:: | Say what the chart shows in one sentence.'], ['QR code', 'r Scan to join in | Say what people will find when they scan the code. | www.example.com'], ['Timeline', 'l The plan | Spring: First step; Summer: Second step; Autumn: Third step; Winter: Fourth step'], ['Three pictures', 'g In pictures | First; Second; Third'], ['People', 'o The team | Name: Role; Name: Role; Name: Role; Name: Role'], ['Quote', 'q Words worth remembering. | Who said it'], ['The end', 'e Thank you | Questions?']];
export function makeSlide(line, name, build, at = 0) { const p = build((k) => draw(k, name, line, at)); return dress(p, name, line); }

// ---- decks: name | looks | search words, then its slides ----------------------------------------------
const TEXT = String.raw`
# Startup pitch | Midnight Ocean, Clean Blue, Aurora Sea | business investor company funding
t Brightleaf | Fresh produce from nearby farms, at your door by six | Your Name, founder
p The problem | Good food goes to waste on farms; Shops pay growers less each year; Families want fresh food but have no time
f People are waiting | 68% | of people we asked would pay a little more for food grown nearby.
c How it works | Pick: Choose a box in the app before noon; Pack: Farms fill it the same day; Eat: It arrives in time for dinner
b We are growing | Jan: 120; Mar: 260; May: 410; Jul: 730 | Orders each week have grown six times since January.
v Why us | Other services: Food from far away, Three day delivery, Plastic packaging | Brightleaf: Farms within 50 km, Same day delivery, Boxes we take back
o The team | Alex: Farming; Sam: Technology; Robin: Delivery; Kim: Marketing
l What comes next | Now: One city; Spring: Three cities; Autumn: Shops can order too; Next year: The whole country
e Join us | name@example.com
# Business review | Clean Teal, Grid Steel, Mono Paper | quarterly report results company
t Quarterly review | What we did, what we learned and what is next | Your Name, third quarter
p In short | Sales are up on last year; Two new customers joined; Support answers faster; Costs stayed level
b Sales | Q4: 42; Q1: 47; Q2: 55; Q3: 63 | The best quarter so far, helped by the new online shop.
f Happy customers | 4.7 | out of 5 is our average score, up from 4.4 last quarter.
v What we learned | Went well: Online shop, Faster support, New partners | To improve: Delivery times, Stock levels, Training
l Next quarter | October: New price list; November: Holiday campaign; December: Stock check
e Questions? | Thank you for a strong quarter
# Marketing plan | Pop Coral, Studio Sand, Aurora Dusk | business campaign brand advertising
t Marketing plan | How more people will find us this year | Marketing team
p Our goals | Reach people who do not know us yet; Turn visitors into regulars; Spend less on every new customer
o Who we talk to | Young families: Short on time; Students: Watching money; Retirees: Value service
c Three ideas | Stories: Real customers in their own words; Events: Meet people where they already are; Friends: A reward for every invitation
b Where the money goes | Print: 12; Events: 28; Online: 60 | Most of the budget goes where we can measure it.
l The calendar | March: Launch; June: Summer events; September: Back to school; December: Holidays
e Let's get started | marketing@example.com
# Project proposal | Grid Carbon, Clean Blue, Studio Sage | business client plan offer
t Project proposal | A new home for the city library online | Prepared for the library board
p What you asked for | One place for every branch; Easy to use on a phone; Simple to keep up to date
c Our approach | Listen: Talk to readers and staff; Build: Show something new every two weeks; Teach: Leave you able to run it
l Timeline | Month 1: Research; Month 2: Design; Months 3 and 4: Build; Month 5: Launch
v What is included | Included: Design, Training, One year of support | Optional: Translation, Photography, Event calendar
f The price | 24,000 | for everything on the previous slide, paid in three parts.
e Shall we begin? | name@example.com
# Lesson | Paper Sky, Pop Lemon, Paper Meadow | school teacher class education students
t The water cycle | Where rain comes from and where it goes | Science, year 5
p Today we will learn | Why puddles disappear; How clouds are made; Where rivers begin
l Round and round | The sun: Warms the water; Vapour: Rises into the air; Clouds: Form when it cools; Rain: Falls and flows back
f Did you know? | 97% | of all water on Earth is salty. Only a little is fresh.
i Look outside | Can you find three places where water is hiding? Think about leaves, windows and the sky.
v Quick check | True or false: Clouds are smoke, Rain can be snow, Rivers flow uphill | Answers: False, True, False
e Well done! | Homework: draw the water cycle
# Quiz | Pop Lemon, Aurora Dusk, Mono Ink | game school party trivia pub
t Quiz night | Five questions, no phones | Teams ready?
s Round one | The world around us
p Question 1: which is the largest ocean? | A: Atlantic; B: Pacific; C: Indian; D: Arctic
f The answer | B | The Pacific covers about a third of the planet.
p Question 2: how many legs does a spider have? | A: Six; B: Eight; C: Ten; D: Twelve
f The answer | B | Eight legs. Insects have six.
s Final round | Double points from here
e And the winners are... | A round of applause for everyone
# Wedding slideshow | Studio Sand, Studio Sage, Paper Sky | love couple marriage photos
t Anna and James | Our story in pictures | 14 June
i How we met | A rainy Tuesday, one umbrella and a very long walk home.
g The early days | First trip; First flat; First cat
q You are my favourite place to be. | James, five years ago
i The question | On the same corner, in the same rain, with a much better umbrella.
g The people we love | Our families; Our friends; Our two left feet
e Thank you for being here | Now let us dance
# Birthday slideshow | Pop Coral, Aurora Dusk, Pop Lemon | party photos celebration
t Happy birthday, Maria! | Sixty wonderful years | With love from all of us
f So many memories | 60 | years of laughter, travel and very good cake.
g Through the years | The seventies; The nineties; Last summer
i The famous garden | Every flower has a name, and every visitor leaves with tomatoes.
c Things we love about you | Your laugh: You hear it three streets away; Your advice: Always short, always right; Your soup: It cures everything
q The best is still to come. | Your grandchildren
e Hip hip hooray! | Time for cake
# Memorial slideshow | Studio Sage, Midnight Ocean, Mono Paper | funeral remembrance life photos
t In loving memory | Eleanor Hughes | 1941 to 2025
i A life well lived | She taught, she travelled, and she always had time for one more cup of tea.
g The years we shared | Early years; Family; Friends
q What we love stays with us. | The family
i Her garden | She said that a garden is never finished, and that this is the best thing about it.
e Always with us | Thank you for being here today
# Photo album | Mono Ink, Studio Sand, Clean Teal | pictures family travel memories
t A year in pictures | The big days and the quiet ones | Our family
g Spring | March; April; May
i The first swim | Cold water, loud laughter and warm towels.
g Summer | June; July; August
i Golden days | We walked until the leaves ran out.
g Winter | December; January; February
e On to the next one | Which was your favourite?
# Travel story | Aurora Sea, Studio Sand, Pop Lemon | trip holiday vacation journey
t Ten days in Portugal | Trains, tiles and custard tarts | Spring trip
l The route | Lisbon: Three days; Sintra: One day; Coimbra: Two days; Porto: Four days
i Lisbon | Seven hills, yellow trams and light that makes every wall look painted.
f We walked | 142 km | in ten days, and climbed far too many stairs.
g Things we ate | Grilled fish; Custard tarts; Green soup
c Tips | Trains: Book a week before; Shoes: The streets are steep; Mornings: Go early and have it to yourself
e Obrigado! | Ask us anything
# Sales presentation | Clean Blue, Midnight Violet, Grid Steel | business customer product offer
t Less paperwork, more work | How Tidydesk saves your team a day a week | Your Name
p Sound familiar? | The same data typed three times; Files nobody can find; Reports that take all Friday
f What it costs you | 8 hours | per person, every week, on work a computer could do.
c What Tidydesk does | Collects: Takes in forms by itself; Sorts: Files everything in its place; Reports: Sends them while you sleep
q We got our Fridays back. | A customer with 40 staff
v Pick a plan | Starter: 5 people, Email support, Monthly reports | Team: 50 people, Phone support, Reports any time
e Try it for 30 days | sales@example.com
# Product launch | Mono Ink, Midnight Ocean, Aurora Sea | business new announcement keynote
t Meet Halo | The lamp that follows the sun | Launch event
s Light changes how we feel | So why does it stay the same all day?
i Morning, noon and night | Halo moves from cool to warm as the day goes by.
f Lasts and lasts | 12 years | with everyday use, and every part can be replaced.
c Made with care | Aluminium: Three quarters recycled; Light: Kind to your eyes; Box: Paper only
v Choose yours | Halo: Desk size, Two colours, 79 | Halo Large: Floor size, Four colours, 149
e Out on Friday | example.com/halo
# Research talk | Clean Teal, Studio Sage, Grid Steel | science university study conference thesis
t Do trees cool a city? | Three summers of street temperatures | Your Name, University
p The question | How much cooler are streets with trees?; Does the kind of tree matter?; How far does the effect reach?
c How we measured | Where: 48 streets in six districts; When: Every ten minutes, June to August; What: Air, ground and wind
b What we found | No trees: 34; Few: 32; Some: 30; Many: 28 | Streets with many trees were six degrees cooler at three o'clock.
p Limits | One city only; Three summers, one of them wet; Few streets with old trees
q Shade is the cheapest cooling there is. | From our interviews
e Thank you | name@example.com
# Workshop | Pop Lemon, Paper Meadow, Clean Blue | training course team activity
t Better meetings | A two hour workshop | Your Name
l Today | 10:00: Hello; 10:15: What goes wrong; 11:00: Try it out; 11:45: Your plan
p Rules for today | One person speaks at a time; Questions are welcome; Phones stay in your bag
s Exercise 1 | In pairs: describe the worst meeting you were ever in. Five minutes.
c Three fixes | Purpose: Write it in one sentence; People: Only those who are needed; Plan: Send it a day before
v Swap this for that | Instead of: An hour for everything, Ten people, No notes | Try: 25 minutes, Five people, Three lines of notes
e What will you change? | Write down one thing before you go
# Staff training | Grid Steel, Clean Teal, Paper Sky | business onboarding welcome new employee
t Welcome aboard | Your first week with us | People team
o People to know | Jo: Your manager; Lee: Computers; Pat: Pay and holidays; Max: Your buddy
l Your first week | Monday: Meet the team; Tuesday: Tools; Wednesday: Watch and ask; Friday: Your first task
p Good to know | Lunch is from twelve to one; The door code is in your welcome letter; Nobody expects you to know everything
c Stay safe | Exits: Find the two nearest; First aid: The green box by the kitchen; Tell us: Even about small things
e Any questions? | There are no silly ones
# Portfolio | Mono Paper, Studio Sand, Midnight Violet | design work creative artist photographer
t Your Name | Designer of quiet, useful things | Selected work
i Harbour Museum | Signs that lead you without shouting.
i Field Notes | A magazine about slow walks, printed on uncoated paper.
g More work | Posters; Packaging; Books
c How I work | Look: I spend time where it will be used; Draw: On paper first; Finish: Until nothing can be taken away
q Easy to work with, hard to forget. | A client
e Let's talk | name@example.com
# Case study | Studio Sage, Clean Blue, Grid Carbon | business client story result
t A bakery goes online | How Corner Bread doubled its orders | Case study
p Where they began | One shop, open till noon; Orders on paper; No time to answer the phone
c What we did | Listened: A week behind the counter; Built: A shop that takes two taps; Taught: The whole team in one morning
b Orders each day | Before: 60; Month 1: 82; Month 2: 104; Month 3: 131 | Orders doubled in three months, with the same number of staff.
q I sleep until four now. That is late for a baker. | The owner
e Want to know more? | hello@example.com
# Event programme | Aurora Dusk, Pop Coral, Midnight Violet | conference festival agenda schedule
t Open Air Weekend | Music, food and film by the river | 5 to 7 July
l Friday | 17:00: Gates open; 18:30: First band; 21:00: Film; 23:00: Quiet hours
l Saturday | 10:00: Yoga; 13:00: Food market; 16:00: Children's hour; 20:00: Main act
c Good to know | Water: Free taps by the stage; Buses: Every ten minutes; Dogs: Welcome on a lead
g Last year | The stage; The market; The crowd
e See you there | example.com
# Fundraiser | Pop Coral, Aurora Sea, Paper Meadow | charity donation community nonprofit
t A garden for everyone | Help us turn an empty lot green | Friends of Mill Street
i The lot today | Fenced off for eleven years. Children walk past it every morning.
c What it will be | Beds: Forty, for neighbours to share; Benches: In the shade; Paths: Smooth enough for wheels
f We need | 18,000 | and we have already raised more than half.
b What your gift does | Seeds: 10; Tools: 25; Bench: 80 | Every amount helps, whether large or small.
e Give what you can | example.com/garden
# Book report | Studio Sand, Paper Sky, Clean Teal | school reading literature student
t The Wind in the Willows | A book by Kenneth Grahame | Your Name, class 6B
p About the book | First published in 1908; Set along a river in England; It began as bedtime stories
o Who is in it | Mole: Curious and kind; Rat: Loves his boat; Badger: Gruff but wise; Toad: Trouble
l What happens | Beginning: Mole leaves home; Middle: Toad finds cars; Trouble: The hall is lost; End: Friends win it back
i My favourite part | The picnic by the river, because you can almost taste it.
e Five stars | Read it outside
# Team update | Mono Paper, Clean Teal, Pop Lemon | business weekly meeting status
t Team update | Where we are this week | Monday
v This week | Done: New sign-in page, Faster search, Two bugs fixed | Doing: Payments, Help pages, Phone version
f On track | 82% | of this month's plan is finished, with a week to go.
p Where we need help | Someone to test on older phones; A decision about prices; Photos for the help pages
e Have a good week | Next update: Monday at ten
# Health talk | Paper Meadow, Clean Teal, Aurora Sea | wellbeing sleep fitness medical
t Sleep better | Small changes that make a big difference | Your Name
p What gets in the way | Bright light late in the evening; Coffee after lunch; A different bedtime every day
c Try this | Dark: Close the curtains; Cool: Open a window; Quiet: Leave the phone in the kitchen
l One calm evening | 20:00: Dim the lights; 21:00: Put screens away; 21:30: Warm shower; 22:00: Read a little
q A good day starts the night before. | An old saying
e Sleep well | Talk to your doctor if poor sleep lasts for weeks
# Real estate | Studio Sage, Mono Paper, Midnight Ocean | house property home apartment estate agent
t 12 Orchard Lane | A light family house with a garden | Viewings on Saturday
i The heart of the house | A kitchen big enough for everyone, with doors to the terrace.
f Room to grow | 148 m² | on two floors, with four bedrooms and a study.
g Take a look | Living room; Bedroom; Garden
c Nearby | School: Five minutes on foot; Train: Ten minutes by bike; Park: Across the road
e Come and see it | homes@example.com
`;
/** Every deck in each of its looks. */
export function decks() {
  const out = []; for (const part of (TEXT.trim() + MORE.trimEnd() + CODE_DECKS.trimEnd()).split(/^# /m).slice(1)) { const [head, ...slides] = part.trim().split('\n'), [name, looks, find] = cut(head, '|'); for (const l of cut(looks, ',')) out.push({ group: 'Slideshows', name: `${name}, ${l}`, size: WIDE, pages: slides.length, slides: true, look: l, words: `${find} slideshow presentation slides deck powerpoint ${l}`, make: (k, i) => draw(k, l, slides[i], i), dress: (p, i) => dress(p, l, slides[i]) }); }
  return out;
}
