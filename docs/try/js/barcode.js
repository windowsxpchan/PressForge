/* Barcodes for products, books, cartons and any text. Works offline. SPDX-License-Identifier: AGPL-3.0-only */
import { uid, newShape, newText, run } from './model.js';
import { custom } from './curves.js';

const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'], flip = (s) => s.replace(/./g, (c) => (c === '1' ? '0' : '1')), R = L.map(flip), G = R.map((s) => [...s].reverse().join(''));
const PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
const C128 = '212222,222122,222221,121223,121322,131222,122213,122312,132212,221213,221312,231212,112232,122132,122231,113222,123122,123221,223211,221132,221231,213212,223112,312131,311222,321122,321221,312212,322112,322211,212123,212321,232121,111323,131123,131321,112313,132113,132311,211313,231113,231311,112133,112331,132131,113123,113321,133121,313121,211331,231131,213113,213311,213131,311123,311321,331121,312113,312311,332111,314111,221411,431111,111224,111422,121124,121421,141122,141221,112214,112412,122114,122411,142112,142211,241211,221114,413111,241112,134111,111242,121142,121241,114212,124112,124211,411212,421112,421211,212141,214121,412121,111143,111341,131141,114113,114311,411113,411311,113141,114131,311141,411131,211412,211214,211232,2331112'.split(',');
const ITF = ['nnwwn', 'wnnnw', 'nwnnw', 'wwnnn', 'nnwnw', 'wnwnn', 'nwwnn', 'nnnww', 'wnnwn', 'nwnwn'];

/** Kinds: [name, hint, placeholder, digits with the check digit (0 = any text), quiet space left and right in bar widths]. */
export const BARS = {
  ean13: ['Product (EAN)', 'The 13-digit number on goods in most countries. Numbers for goods in shops come from GS1.', '5901234123457', 13, 11, 7],
  upc: ['Product, US (UPC)', 'The 12-digit number on goods in the USA and Canada. Numbers for goods in shops come from GS1.', '036000291452', 12, 9, 9],
  ean8: ['Small product', 'The short 8-digit number for small packs.', '96385074', 8, 7, 7],
  isbn: ['Book (ISBN)', 'The number on the back of a book, old or new, with or without dashes.', '978-3-16-148410-0', 13, 11, 7],
  itf14: ['Carton', 'The 14-digit number on boxes that hold several products.', '15400141288763', 14, 10, 10],
  code128: ['Any text', 'Letters and numbers for tickets, stock and member cards.', 'TICKET-0042', 0, 10, 10],
};
/** The last digit, which lets a scanner notice mistakes. */
export const checkDigit = (d) => String((10 - ([...d].reverse().reduce((n, c, i) => n + +c * (i % 2 ? 1 : 3), 0) % 10)) % 10);
/** What the bars will hold: {text} once it is right, otherwise {error}. */
export function barText({ kind = 'ean13', text = '' }) {
  const n = BARS[kind][3], raw = text.trim(); if (!raw) return { error: 'Type a number first.', empty: true };
  if (!n) return raw.length > 60 ? { error: 'Use 60 characters at most. A QR code holds more.' } : /^[ -~]+$/.test(raw) ? { text: raw } : { error: 'Use only plain letters, digits and signs. A QR code can hold any letter.' };
  let d = raw.replace(/[\s-]/g, '');
  if (kind === 'isbn') { if (/^\d{9}[\dX]$/i.test(d)) { const sum = [...d.toUpperCase()].reduce((s, c, i) => s + (c === 'X' ? 10 : +c) * (10 - i), 0); if (sum % 11) return { error: 'This ISBN has a typing mistake. Check the number.' }; d = '978' + d.slice(0, 9); } else if (!/^97[89]/.test(d)) return { error: 'An ISBN has 10 digits, or 13 that start with 978 or 979.' }; }
  if (!/^\d+$/.test(d)) return { error: 'Use digits only.' }; if (d.length === n - 1) return { text: d + checkDigit(d), added: true }; if (d.length !== n) return { error: `Type ${n} digits. You have ${d.length}.` };
  const c = checkDigit(d.slice(0, -1)); return c === d.at(-1) ? { text: d } : { error: `The last digit should be ${c}. Check the number for a typing mistake.` };
}
const spread = (widths) => { let s = '', on = true; for (const w of widths) { s += (on ? '1' : '0').repeat(w); on = !on; } return s; };
/** Values of a Code 128, switching to pairs of digits where that makes it shorter. */
export function values128(t) {
  const out = [], two = (i) => { let n = 0; while (/\d/.test(t[i + n] ?? '')) n++; return n; }; let i = 0, C = two(0) >= 4 || (t.length === 2 && two(0) === 2); out.push(C ? 105 : 104);
  while (i < t.length) { if (C) { if (two(i) >= 2) { out.push(+t.slice(i, i + 2)); i += 2; } else { out.push(100); C = false; } } else { const n = two(i); if ((n >= 6 || (n >= 4 && i + n === t.length)) && n % 2 === 0) { out.push(99); C = true; } else out.push(t.charCodeAt(i++) - 32); } }
  out.push(out.reduce((s, v, k) => s + v * (k || 1), 0) % 103, 106); return out;
}
/** The bars as ones and zeros (carton codes: widths), where the long ones are, and the words below as [text, from, to]. */
export function bars(kind, t) {
  if (kind === 'ean13' || kind === 'isbn' || kind === 'upc') { const s = kind === 'upc' ? '0' + t : t, p = PARITY[+s[0]], a = [...s.slice(1, 7)].map((c, i) => (p[i] === 'L' ? L : G)[+c]).join(''), b = [...s.slice(7)].map((c) => R[+c]).join(''), us = kind === 'upc'; return { bits: '101' + a + '01010' + b + '101', tall: us ? [[0, 10], [45, 50], [85, 95]] : [[0, 3], [45, 50], [92, 95]], words: us ? [[t[0], -8, -2], [t.slice(1, 6), 11, 45], [t.slice(6, 11), 50, 84], [t[11], 97, 103]] : [[s[0], -9, -2], [s.slice(1, 7), 3, 45], [s.slice(7), 50, 92]] }; }
  if (kind === 'ean8') return { bits: '101' + [...t.slice(0, 4)].map((c) => L[+c]).join('') + '01010' + [...t.slice(4)].map((c) => R[+c]).join('') + '101', tall: [[0, 3], [31, 36], [64, 67]], words: [[t.slice(0, 4), 3, 31], [t.slice(4), 36, 64]] };
  if (kind === 'itf14') { const w = [2, 2, 2, 2], z = (c) => (c === 'w' ? 5 : 2); for (let i = 0; i < 14; i += 2) for (let k = 0; k < 5; k++) w.push(z(ITF[+t[i]][k]), z(ITF[+t[i + 1]][k])); w.push(5, 2, 2); return { bits: spread(w), unit: 2, tall: [], words: [[`${t[0]} ${t.slice(1, 3)} ${t.slice(3, 8)} ${t.slice(8, 13)} ${t[13]}`]] }; }
  return { bits: values128(t).map((v) => spread([...C128[v]].map(Number))).join(''), tall: [], words: [[t]] };
}
const dashed = (t) => `ISBN ${t.slice(0, 3)}-${t.slice(3, 12)}-${t.slice(12)}`;
/** What is inside a barcode object of a size: the light background, the bars and the words. */
export function barKids(doc, q, w, h) {
  const got = barText(q); if (got.error) throw new Error(got.error); const { text } = got, b = bars(q.kind, text), z = b.unit ?? 1, [, , , , ql, qr] = BARS[q.kind], n = b.bits.length / z, u = w / (n + ql + qr), x0 = ql * u, fs = q.words === false ? 0 : Math.min(9 * u * (n > 100 && !b.tall.length ? 1.5 : 1), h * 0.22), book = q.kind === 'isbn' && fs, top = book ? fs * 1.35 : 0, low = fs ? h - fs * 1.12 : h, long = b.tall.length && fs ? Math.min(h, low + fs * 0.45) : low, P = [], box = (a, c, y, z2) => P.push(['M', a, y], ['L', c, y], ['L', c, z2], ['L', a, z2], ['Z']);
  for (let i = 0; i < b.bits.length;) { if (b.bits[i] === '0') { i++; continue; } let j = i; while (b.bits[j] === '1') j++; box((i / z) * u, (j / z) * u, q.kind === 'itf14' ? u * 2 : 0, (b.tall.some(([f, t]) => i >= f && j <= t) ? long : low) - top - (q.kind === 'itf14' ? u * 2 : 0)); i = j; }
  if (q.kind === 'itf14') { const t = u * 2; box(-x0, w - x0, -0, t); box(-x0, w - x0, low - top - t, low - top); }
  const cart = q.kind === 'itf14', xb = cart ? 0 : x0, wb = cart ? w : n * u, hb = long - top, solid = { type: 'solid', color: q.color, alpha: 1 }, moved = cart ? P.map(([c, ...p]) => (p.length ? [c, p[0] + x0, p[1]] : [c])) : P;
  const words = (t, a, c, y, s = fs, spacing = 0) => newText(doc, [{ align: 'center', runs: [run(t, { font: 'Arial', size: s, color: q.color, ...(spacing > 0.05 && { spacing }) })] }], { x: a, y, w: c - a, h: s * 1.2 }, { inset: [0, 0, 0, 0], valign: 'middle', auto: false });
  return [q.back && newShape(1, { x: 0, y: 0, w, h }, { fill: { type: 'solid', color: q.back, alpha: 1 }, name: 'Background' }), newShape(0, { x: xb, y: top, w: wb, h: hb }, { custom: custom(moved, { x: 0, y: 0, w: wb, h: hb }), solid: true, fill: solid, name: 'Bars' }), ...(book ? [words(dashed(text), 0, w, 0, fs * 0.92)] : []),
    ...(fs ? b.words.map(([t, a, c]) => (a === undefined ? words(t, 0, w, h - fs * 1.18, Math.min(fs, (w / t.length) * 1.55)) : words(t, x0 + a * u, x0 + c * u, h - fs * 1.18, fs, t.length > 1 ? Math.max(0, ((c - a) * u * 0.93) / t.length - fs * 0.556) : 0))) : [])].filter(Boolean);
}
export const barObject = (doc, q, box) => ({ id: uid(), type: 'group', rot: 0, ...box, name: 'Barcode', bar: q, children: barKids(doc, q, box.w, box.h) });
