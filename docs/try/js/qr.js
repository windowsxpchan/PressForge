/* QR codes: what to say, and the pattern for it (ISO/IEC 18004, byte mode, all 40 sizes). Works offline. SPDX-License-Identifier: AGPL-3.0-only */
import { uid, newShape } from './model.js';
import { custom } from './curves.js';

// ---- the pattern ----------------------------------------------------------------------------------
const N = (s) => s.split(',').map(Number);
/** Repair bytes in each block, and the number of blocks, for sizes 1 to 40. */
const REPAIR = {
  L: N('7,10,15,20,26,18,20,24,30,18,20,24,26,30,22,24,28,30,28,28,28,28,30,30,26,28,30,30,30,30,30,30,30,30,30,30,30,30,30,30'),
  M: N('10,16,26,18,24,16,18,22,22,26,30,22,22,24,24,28,28,26,26,26,26,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28'),
  Q: N('13,22,18,26,18,24,18,22,20,24,28,26,24,20,30,24,28,28,26,30,28,30,30,30,30,28,30,30,30,30,30,30,30,30,30,30,30,30,30,30'),
  H: N('17,28,22,16,22,28,26,26,24,28,24,28,22,24,24,30,28,28,26,28,30,24,30,30,30,30,30,30,30,30,30,30,30,30,30,30,30,30,30,30'),
};
const BLOCKS = {
  L: N('1,1,1,1,1,2,2,2,2,4,4,4,4,4,6,6,6,6,7,8,8,9,9,10,12,12,12,13,14,15,16,17,18,19,19,20,21,22,24,25'),
  M: N('1,1,1,2,2,4,4,4,5,5,5,8,9,9,10,10,11,13,14,16,17,17,18,20,21,23,25,26,28,29,31,33,35,37,38,40,43,45,47,49'),
  Q: N('1,1,2,2,4,4,6,6,8,8,8,10,12,16,12,17,16,18,21,20,23,23,25,27,29,34,34,35,38,40,43,45,48,51,53,56,59,62,65,68'),
  H: N('1,1,2,4,4,4,5,6,8,8,11,11,16,16,18,16,19,21,25,25,25,34,30,32,35,37,40,42,45,48,51,54,57,60,63,66,70,74,77,81'),
};
const LEVEL = { L: 1, M: 0, Q: 3, H: 2 };
/** All the bytes a size holds, words and repair together. */
export const room = (v) => { let r = (16 * v + 128) * v + 64; if (v > 1) { const n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v > 6) r -= 36; } return r >> 3; };
export const words = (v, ec) => room(v) - REPAIR[ec][v - 1] * BLOCKS[ec][v - 1];
export const shape = (v, ec) => ({ repair: REPAIR[ec][v - 1], blocks: BLOCKS[ec][v - 1] });
export const mul = (a, b) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((b >>> i) & 1) * a; } return z; };
function divisor(n) { const r = Array(n).fill(0); r[n - 1] = 1; let root = 1; for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) { r[j] = mul(r[j], root); if (j + 1 < n) r[j] ^= r[j + 1]; } root = mul(root, 2); } return r; }
function repair(data, div) { const r = Array(div.length).fill(0); for (const b of data) { const f = b ^ r.shift(); r.push(0); div.forEach((c, i) => { r[i] ^= mul(c, f); }); } return r; }
/** Where the small squares sit. */
export const spots = (v) => { if (v === 1) return []; const n = Math.floor(v / 7) + 2, step = Math.floor((v * 8 + n * 3 + 5) / (n * 4 - 4)) * 2, out = [6]; for (let p = v * 4 + 10; out.length < n; p -= step) out.splice(1, 0, p); return out; };
export const formatBits = (ec, mask) => { const d = (LEVEL[ec] << 3) | mask; let r = d; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537); return ((d << 10) | r) ^ 0x5412; };
export const versionBits = (v) => { let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25); return (v << 12) | r; };
export const MASKS = [(x, y) => (x + y) % 2, (x, y) => y % 2, (x) => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x, y) => ((x * y) % 2) + ((x * y) % 3), (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2].map((f) => (x, y) => f(x, y) === 0);

/** The fixed parts of a size: {n, m: dark?, fixed: not for words}. */
export function frame(v) {
  const n = v * 4 + 17, m = Array.from({ length: n }, () => Array(n).fill(false)), fixed = m.map((r) => r.slice()), put = (x, y, d) => { if (x >= 0 && y >= 0 && x < n && y < n) { m[y][x] = d; fixed[y][x] = true; } };
  for (let i = 0; i < n; i++) { put(6, i, i % 2 === 0); put(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const d = Math.max(Math.abs(x), Math.abs(y)); put(cx + x, cy + y, d !== 2 && d !== 4); }
  const s = spots(v), e = s.length - 1; s.forEach((cx, i) => s.forEach((cy, j) => { if ((i === 0 && j === 0) || (i === 0 && j === e) || (i === e && j === 0)) return; for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) put(cx + x, cy + y, Math.max(Math.abs(x), Math.abs(y)) !== 1); }));
  return { n, m, fixed, put };
}
function marks({ n, put }, v, ec, mask) {
  const b = formatBits(ec, mask), at = (i) => ((b >>> i) & 1) === 1;
  for (let i = 0; i <= 5; i++) put(8, i, at(i)); put(8, 7, at(6)); put(8, 8, at(7)); put(7, 8, at(8)); for (let i = 9; i < 15; i++) put(14 - i, 8, at(i));
  for (let i = 0; i < 8; i++) put(n - 1 - i, 8, at(i)); for (let i = 8; i < 15; i++) put(8, n - 15 + i, at(i)); put(8, n - 8, true);
  if (v > 6) { const w = versionBits(v); for (let i = 0; i < 18; i++) { const d = ((w >>> i) & 1) === 1, a = n - 11 + (i % 3), c = Math.floor(i / 3); put(a, c, d); put(c, a, d); } }
}
/** Goes through the places for words in reading order. */
export function* path({ n, fixed }) { for (let r = n - 1; r >= 1; r -= 2) { if (r === 6) r = 5; for (let k = 0; k < n; k++) for (let j = 0; j < 2; j++) { const x = r - j, y = ((r + 1) & 2) === 0 ? n - 1 - k : k; if (!fixed[y][x]) yield [x, y]; } } }
/** How hard a pattern is to read. Lower is better. */
function trouble(m) {
  const n = m.length, col = m.map((_, x) => m.map((r) => r[x])); let bad = 0, dark = 0;
  for (const l of [...m, ...col]) {
    let run = 1; for (let i = 1; i <= n; i++) { if (i < n && l[i] === l[i - 1]) run++; else { if (run >= 5) bad += run - 2; run = 1; } }
    const s = l.map((d) => (d ? 1 : 0)).join(''), t = '0000' + s + '0000'; for (const p of ['00001011101', '10111010000']) for (let i = t.indexOf(p); i >= 0; i = t.indexOf(p, i + 1)) bad += 40;
  }
  for (let y = 0; y < n - 1; y++) for (let x = 0; x < n - 1; x++) if (m[y][x] === m[y][x + 1] && m[y][x] === m[y + 1][x] && m[y][x] === m[y + 1][x + 1]) bad += 3;
  for (const r of m) for (const d of r) if (d) dark++; return bad + Math.max(0, Math.ceil(Math.abs(dark * 20 - n * n * 10) / (n * n)) - 1) * 10;
}
/** The pattern for a text: {v, n, m}. `ec` says how much of it may get lost: L 7%, M 15%, Q 25%, H 30%. */
export function encode(text, ec = 'M') {
  const data = [...new TextEncoder().encode(text)]; let v = 1; const need = (q) => Math.ceil((4 + (q < 10 ? 8 : 16) + data.length * 8) / 8); while (v <= 40 && need(v) > words(v, ec)) v++;
  if (v > 40) throw new Error('That is too much text for one QR code. Make it shorter.');
  const bits = [], push = (x, l) => { for (let i = l - 1; i >= 0; i--) bits.push((x >>> i) & 1); }; push(4, 4); push(data.length, v < 10 ? 8 : 16); for (const b of data) push(b, 8);
  const cap = words(v, ec); push(0, Math.min(4, cap * 8 - bits.length)); while (bits.length % 8) bits.push(0); const bytes = []; for (let i = 0; i < bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8).join(''), 2)); for (let p = 0xec; bytes.length < cap; p ^= 0xec ^ 0x11) bytes.push(p);
  const { repair: rn, blocks: bn } = shape(v, ec), all = room(v), short = bn - (all % bn), len = Math.floor(all / bn) - rn, div = divisor(rn), sets = []; let k = 0; for (let i = 0; i < bn; i++) { const d = bytes.slice(k, (k += len + (i < short ? 0 : 1))); sets.push([d, repair(d, div)]); }
  const out = []; for (let i = 0; i <= len; i++) for (const [d] of sets) if (i < d.length) out.push(d[i]); for (let i = 0; i < rn; i++) for (const [, r] of sets) out.push(r[i]);
  let best = null; for (let mask = 0; mask < 8; mask++) { const f = frame(v); marks(f, v, ec, mask); let i = 0; for (const [x, y] of path(f)) { const b = i < out.length * 8 && (out[i >> 3] >>> (7 - (i & 7))) & 1; i++; f.m[y][x] = !!b !== MASKS[mask](x, y); } const t = trouble(f.m); if (!best || t < best.t) best = { t, v, n: f.n, m: f.m, mask }; }
  return best;
}

// ---- the drawing ----------------------------------------------------------------------------------
/** The dark places as outlines, joined where they touch, so no hairlines show between them. */
export function outline(m) {
  const n = m.length, on = (x, y) => x >= 0 && y >= 0 && x < n && y < n && m[y][x], next = new Map(), K = 1000, key = (x, y) => y * K + x, add = (a, b, c, d) => { const k = key(a, b), l = next.get(k); if (l) l.push([c, d]); else next.set(k, [[c, d]]); }, out = [];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (on(x, y)) { if (!on(x, y - 1)) add(x, y, x + 1, y); if (!on(x + 1, y)) add(x + 1, y, x + 1, y + 1); if (!on(x, y + 1)) add(x + 1, y + 1, x, y + 1); if (!on(x - 1, y)) add(x, y + 1, x, y); }
  for (const [k0] of next) while (next.get(k0)?.length) {
    const start = [k0 % K, Math.floor(k0 / K)], pts = [start]; let at = start, dir = null;
    for (;;) { const l = next.get(key(...at)), i = l.length > 1 && dir ? l.findIndex(([c, d]) => (c - at[0]) * dir[1] - (d - at[1]) * dir[0] < 0) : 0, [to] = l.splice(Math.max(0, i), 1), go = [to[0] - at[0], to[1] - at[1]]; if (dir && go[0] === dir[0] && go[1] === dir[1]) pts[pts.length - 1] = to; else pts.push(to); at = to; dir = go; if (at[0] === start[0] && at[1] === start[1]) break; }
    pts.pop(); out.push(['M', ...pts[0]], ...pts.slice(1).map((p) => ['L', ...p]), ['Z']);
  }
  return out;
}
const ring = (cx, cy, r) => { const k = r * 0.5523; return [['M', cx + r, cy], ['C', cx + r, cy + k, cx + k, cy + r, cx, cy + r], ['C', cx - k, cy + r, cx - r, cy + k, cx - r, cy], ['C', cx - r, cy - k, cx - k, cy - r, cx, cy - r], ['C', cx + k, cy - r, cx + r, cy - k, cx + r, cy], ['Z']]; };
/** Round dots, but the three big corners stay square: phones look for those first. */
function dots(m) { const n = m.length, corner = (x, y) => (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7); return [...outline(m.map((r, y) => r.map((d, x) => d && corner(x, y)))), ...m.flatMap((r, y) => r.flatMap((d, x) => (d && !corner(x, y) ? ring(x + 0.5, y + 0.5, 0.46) : [])))]; }

export const QUIET = 4;
/** What is inside a QR code object of a size: the light square and the pattern. */
export function qrKids(q, w, h) {
  const { n, m, v } = encode(payload(q), q.ec ?? 'M'), size = Math.min(w, h), u = size / (n + QUIET * 2), x = (w - size) / 2 + u * QUIET, y = (h - size) / 2 + u * QUIET, p = q.dots && v < 16 ? dots(m) : outline(m);
  return [q.back && newShape(1, { x: 0, y: 0, w, h }, { fill: { type: 'solid', color: q.back, alpha: 1 }, name: 'Background' }), newShape(0, { x, y, w: u * n, h: u * n }, { custom: custom(p, { x: 0, y: 0, w: n, h: n }), fill: { type: 'solid', color: q.color, alpha: 1 }, name: 'Pattern' })].filter(Boolean);
}
export const qrObject = (q, box) => ({ id: uid(), type: 'group', rot: 0, ...box, name: 'QR code', qr: q, children: qrKids(q, box.w, box.h) });

// ---- what it says ---------------------------------------------------------------------------------
/** Kinds of QR code: [name, hint, [[field, label, placeholder, input kind]]]. */
export const KINDS = {
  link: ['Website', 'Opens a page when someone scans it.', [['url', 'Address', 'www.example.com', 'url']]],
  text: ['Text', 'Shows these words.', [['text', 'Words', 'Table 12', 'area']]],
  wifi: ['Wi-Fi', 'Lets guests join without typing the password.', [['ssid', 'Network name', 'Guest Wi-Fi'], ['pass', 'Password', 'Leave empty if there is none']]],
  contact: ['Contact', 'Adds you to someone\u2019s contacts.', [['name', 'Name', 'Sam Reed'], ['org', 'Company', ''], ['tel', 'Phone', '', 'tel'], ['mail', 'Email', '', 'email'], ['url', 'Website', '', 'url']]],
  mail: ['Email', 'Starts an email to you.', [['mail', 'Send to', 'hello@example.com', 'email'], ['subject', 'Subject', '']]],
  phone: ['Phone', 'Calls a number.', [['tel', 'Number', '+44 20 7946 0000', 'tel']]],
};
const web = (u) => (u && !/^[a-z][a-z0-9+.-]*:/i.test(u) ? 'https://' + u : u);
/** The exact text inside the code. Empty when something needed is missing. */
export function payload({ kind = 'link', f = {} }) {
  const g = (k) => (f[k] ?? '').trim(), wf = (s) => s.replace(/([\\;,":])/g, '\\$1'), vc = (s) => s.replace(/([\\;,])/g, '\\$1').replace(/\n/g, '\\n');
  if (kind === 'link') return web(g('url')); if (kind === 'text') return (f.text ?? '').trim(); if (kind === 'phone') return g('tel') && 'tel:' + g('tel').replace(/[^\d+*#]/g, '');
  if (kind === 'wifi') return g('ssid') && `WIFI:T:${f.pass ? 'WPA' : 'nopass'};S:${wf(g('ssid'))};${f.pass ? `P:${wf(f.pass)};` : ''};`;
  if (kind === 'mail') return g('mail') && 'mailto:' + g('mail') + (g('subject') ? '?subject=' + encodeURIComponent(g('subject')) : '');
  if (kind === 'contact') { const n = g('name') || g('org'); if (!n) return ''; const [last, ...first] = g('name').split(/\s+/).reverse(); return ['BEGIN:VCARD', 'VERSION:3.0', `N:${vc(last ?? '')};${vc(first.reverse().join(' '))};;;`, `FN:${vc(n)}`, g('org') && `ORG:${vc(g('org'))}`, g('tel') && `TEL:${g('tel')}`, g('mail') && `EMAIL:${g('mail')}`, g('url') && `URL:${web(g('url'))}`, 'END:VCARD'].filter(Boolean).join('\n'); }
  return '';
}
const light = (c) => { const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(c.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
/** A warning when phones may not see the pattern, or null. */
export function hardToRead({ color, back }) { const a = light(color), b = light(back ?? '#ffffff'); return a > b ? 'Many phones can only read dark patterns on a light background. Swap the two colours.' : (b + 0.05) / (a + 0.05) < 4 ? 'These colours are too close to each other. Pick a darker pattern or a lighter background.' : null; }
