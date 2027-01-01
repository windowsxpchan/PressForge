/* Reads the ICC profile of a printing press and turns screen colours into inks and back. SPDX-License-Identifier: AGPL-3.0-only */
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), WHITE = [0.9642, 1, 0.8249];
const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), gam = (v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055), up = (t) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116), down = (t) => (t > 6 / 29 ? t ** 3 : (108 / 841) * (t - 4 / 29));
const labOf = ([x, y, z]) => { const a = up(x / WHITE[0]), b = up(y), c = up(z / WHITE[2]); return [116 * b - 16, 500 * (a - b), 200 * (b - c)]; }, xyzOf = ([L, a, b]) => { const y = (L + 16) / 116; return [WHITE[0] * down(y + a / 500), down(y), WHITE[2] * down(y - b / 200)]; };
const xyzOfRgb = (r, g, b) => { r = lin(r / 255); g = lin(g / 255); b = lin(b / 255); return [0.4360747 * r + 0.3850649 * g + 0.1430804 * b, 0.2225045 * r + 0.7168786 * g + 0.0606169 * b, 0.0139322 * r + 0.0971045 * g + 0.7141733 * b]; };
const rgbOfXyz = ([x, y, z]) => [3.1338561 * x - 1.6168667 * y - 0.4906146 * z, -0.9787684 * x + 1.9161415 * y + 0.0334540 * z, 0.0719453 * x - 0.2289914 * y + 1.4052427 * z].map((v) => 255 * clamp(gam(clamp(v))));

const along = (t, v) => { const p = clamp(v) * (t.length - 1), i = Math.min(t.length - 2, p | 0); return t.length < 2 ? t[0] : t[i] + (p - i) * (t[i + 1] - t[i]); };
/** Looks a colour up in a table with any number of inputs, mixing the corners around it. */
function lookUp(clut, grid, outs) {
  const n = grid.length, step = Array(n); for (let i = n - 1, s = outs; i >= 0; i--) { step[i] = s; s *= grid[i]; }
  return (v) => { const at = Array(n), f = Array(n), o = Array(outs).fill(0); let base = 0; for (let i = 0; i < n; i++) { const p = clamp(v[i]) * (grid[i] - 1), k = Math.min(Math.max(0, grid[i] - 2), p | 0); at[i] = grid[i] > 1 ? step[i] : 0; f[i] = p - k; base += k * step[i]; } for (let c = 0; c < 1 << n; c++) { let w = 1, p = base; for (let i = 0; i < n; i++) { if ((c >> i) & 1) { w *= f[i]; p += at[i]; } else w *= 1 - f[i]; } if (w) for (let k = 0; k < outs; k++) o[k] += w * clut[p + k]; } return o; };
}
/** One conversion table as a function between numbers from 0 to 1, together with the way it writes Lab colours. */
function table(u, at) {
  const d = new DataView(u.buffer, u.byteOffset, u.byteLength), sig = (p) => String.fromCharCode(...u.subarray(p, p + 4)), type = sig(at), I = u[at + 8], O = u[at + 9];
  if (type === 'mft1' || type === 'mft2') {
    const wide = type === 'mft2', g = u[at + 10], ni = wide ? d.getUint16(at + 48) : 256, no = wide ? d.getUint16(at + 50) : 256; let p = at + (wide ? 52 : 48); const take = (n) => { const o = new Float32Array(n); for (let i = 0; i < n; i++, p += wide ? 2 : 1) o[i] = wide ? d.getUint16(p) / 65535 : u[p] / 255; return o; }, set = (k, n) => Array.from({ length: k }, () => take(n));
    const a = set(I, ni), clut = take(g ** I * O), b = set(O, no), mid = lookUp(clut, Array(I).fill(g), O); return { old: wide, run: (v) => mid(v.map((x, i) => along(a[i], x))).map((x, i) => along(b[i], x)) };
  }
  if (type !== 'mAB ' && type !== 'mBA ') throw new Error('This colour profile is written in a way PressForge cannot read.');
  const off = [12, 16, 20, 24, 28].map((k) => d.getUint32(at + k)), s15 = (p) => d.getInt32(p) / 65536;
  const curves = (o, n) => { if (!o) return null; let p = at + o; return Array.from({ length: n }, () => { const t = sig(p); let f, len; if (t === 'curv') { const c = d.getUint32(p + 8), q = p + 12; len = 12 + 2 * c; if (!c) f = (x) => x; else if (c === 1) { const e = d.getUint16(q) / 256; f = (x) => clamp(x) ** e; } else { const l = Float32Array.from({ length: c }, (_, i) => d.getUint16(q + 2 * i) / 65535); f = (x) => along(l, x); } } else { const k = d.getUint16(p + 8), c = [1, 3, 4, 5, 7][k], [e, a = 1, b = 0, m = 0, t0 = 0, e1 = 0, f1 = 0] = Array.from({ length: c }, (_, i) => s15(p + 12 + 4 * i)); len = 12 + 4 * c; f = (x) => (k === 0 ? x ** e : k === 1 ? (x >= -b / a ? (a * x + b) ** e : 0) : k === 2 ? (x >= -b / a ? (a * x + b) ** e + m : m) : x >= t0 ? (a * x + b) ** e + e1 : m * x + f1); } p += (len + 3) & ~3; return f; }); };
  const B2A = type === 'mBA ', b = curves(off[0], B2A ? I : O), m = curves(off[2], B2A ? I : O), a = curves(off[4], B2A ? O : I), M = off[1] ? Array.from({ length: 12 }, (_, i) => s15(at + off[1] + 4 * i)) : null, mat = (v) => (M ? [0, 1, 2].map((i) => M[3 * i] * v[0] + M[3 * i + 1] * v[1] + M[3 * i + 2] * v[2] + M[9 + i]) : v), use = (c, v) => (c ? v.map((x, i) => c[i](x)) : v); let mid = (v) => v;
  if (off[3]) { const q = at + off[3], grid = [...u.subarray(q, q + I)], two = u[q + 16] === 2, n = grid.reduce((x, y) => x * y, O), c = new Float32Array(n); for (let i = 0; i < n; i++) c[i] = two ? d.getUint16(q + 20 + 2 * i) / 65535 : u[q + 20 + i] / 255; mid = lookUp(c, grid, O); }
  return { old: false, run: B2A ? (v) => use(a, mid(use(m, mat(use(b, v))))) : (v) => use(b, mat(use(m, mid(use(a, v))))) };
}

/** Reads a press profile. Throws a readable message for anything else. */
export function readProfile(u) {
  const say = (p, n = 4) => String.fromCharCode(...u.subarray(p, p + n)); if (u.length < 200 || say(36) !== 'acsp') throw new Error('This is not a colour profile.'); if (say(16) !== 'CMYK') throw new Error('This profile is not for CMYK printing. Ask your printing company for the profile of their press.'); if (say(20) !== 'Lab ') throw new Error('This colour profile is written in a way PressForge cannot read.');
  const d = new DataView(u.buffer, u.byteOffset, u.byteLength), tags = new Map(); for (let i = 0; i < d.getUint32(128); i++) tags.set(say(132 + 12 * i), d.getUint32(136 + 12 * i));
  const pick = (...n) => { const t = n.find((x) => tags.has(x)); if (!t) throw new Error('This colour profile is missing its tables.'); return table(u, tags.get(t)); }, A = pick('A2B1', 'A2B0'), B = pick('B2A1', 'B2A0'), at = tags.get('desc'); let name = '';
  if (at) { if (say(at) === 'desc') name = say(at + 12, Math.max(0, d.getUint32(at + 8) - 1)); else if (say(at) === 'mluc') { const n = d.getUint32(at + 20), o = at + d.getUint32(at + 24); for (let i = 0; i < n; i += 2) name += String.fromCharCode(d.getUint16(o + i)); } }
  const enc = (t, [L, a, b]) => (t.old ? [L * 652.8 / 65535, (a + 128) * 256 / 65535, (b + 128) * 256 / 65535] : [L / 100, (a + 128) / 255, (b + 128) / 255]), dec = (t, v) => (t.old ? [v[0] * 65535 / 652.8, v[1] * 65535 / 256 - 128, v[2] * 65535 / 256 - 128] : [v[0] * 100, v[1] * 255 - 128, v[2] * 255 - 128]);
  return { name: name.replace(/[^\x20-\uffff]/g, '').trim() || 'Colour profile', bytes: u, toLab: (ink) => dec(A, A.run(ink)), toInk: (l) => B.run(enc(B, l)).map((v) => clamp(v)) };
}

const N = 33;
/** Conversions for one press. Without a profile a plain formula has to do. The darkest black of the screen becomes the darkest black of the paper. */
export function makeInks(p) {
  let toInk, toRgb;
  if (p) {
    // White is bare paper: some profiles give it a trace of ink, which would print as a faint tint.
    const paper = xyzOf(p.toLab([0, 0, 0, 0])), seen = (ink) => xyzOf(p.toLab(ink)).map((v, i) => (v * WHITE[i]) / paper[i]), bare = p.toInk([100, 0, 0]), k = seen(p.toInk([0, 0, 0]))[1];
    toInk = (r, g, b) => p.toInk(labOf(xyzOfRgb(r, g, b).map((v, i) => v * (1 - k) + k * WHITE[i]))).map((v, i) => { v = (v - bare[i]) / (1 - bare[i]); return v < 0.006 ? 0 : v > 0.996 ? 1 : v; }); toRgb = (...ink) => rgbOfXyz(seen(ink).map((v, i) => (v - k * WHITE[i]) / (1 - k)));
  }
  else { toInk = (r, g, b) => { const k = 1 - Math.max(r, g, b) / 255, f = (v) => (k >= 1 ? 0 : clamp((1 - v / 255 - k) / (1 - k))); return [f(r), f(g), f(b), k]; }; toRgb = (c, m, y, k) => [c, m, y].map((v) => 255 * (1 - v) * (1 - k)); }
  const grid = (f, n) => { const g = new Float32Array(N ** 3 * n), s = 255 / (N - 1); let p = 0; for (let r = 0; r < N; r++) for (let b = 0; b < N; b++) for (let c = 0; c < N; c++) { const v = f(r * s, b * s, c * s); for (let k = 0; k < n; k++) g[p++] = v[k]; } return g; }; let G, S;
  return { name: p?.name ?? '', profile: p?.bytes ?? null, toInk, toRgb, inkGrid: () => (G ??= grid((...c) => toInk(...c).map((v) => v * 255), 4)), seenGrid: () => (S ??= grid((...c) => toRgb(...toInk(...c)), 3)) };
}
/** Runs many pixels through a grid. `from` has `a` numbers for each pixel, `to` gets `b` of them. */
export function throughGrid(g, n, from, a, to, b, start, end) {
  const s = (N - 1) / 255, R = N * N * n, C = N * n; let lr = -1, lg, lb, q = 0;
  for (let i = start; i < end; i++) {
    const x = i * a, y = i * b, r = from[x], c = from[x + 1], u = from[x + 2]; if (r === lr && c === lg && u === lb) { for (let k = 0; k < n; k++) to[y + k] = to[q + k]; q = y; continue; }
    const fr = r * s, fg = c * s, fb = u * s, ir = Math.min(N - 2, fr | 0), ig = Math.min(N - 2, fg | 0), ib = Math.min(N - 2, fb | 0), tr = fr - ir, tg = fg - ig, tb = fb - ib, p = ir * R + ig * C + ib * n;
    for (let k = 0; k < n; k++) { const z = p + k, m = (o) => g[o] + tb * (g[o + n] - g[o]), e = m(z), f = m(z + C), h = m(z + R), j = m(z + R + C), v = e + tg * (f - e); to[y + k] = v + tr * (h + tg * (j - h) - v) + 0.5; }
    lr = r; lg = c; lb = u; q = y;
  }
}
/** The inks for a colour, from 0 to 1. Mixes the user chose come first. Greys use black ink alone.
 * `how`: 'text' for letters, 'mix' for a colour inside a gradient, where neighbours have to match. */
export function mixer(kit, inks = {}, dark = true) {
  const memo = new Map(); return (hex, how = '') => {
    const id = hex + how, had = memo.get(id); if (had) return had; const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)), top = Math.max(r, g, b), low = Math.min(r, g, b); let o;
    if (inks[hex]) o = inks[hex].map((v) => v / 100); else if (how !== 'mix' && top === low) o = [0, 0, 0, 1 - r / 255]; else if (how === 'text' && dark && top <= 80 && top - low <= 32) o = [0, 0, 0, top <= 48 ? 1 : 1 - (r + g + b) / 765]; else o = kit.toInk(r, g, b); memo.set(id, o); return o;
  };
}
/** Files a mix under a screen colour. When another mix already looks the same, the colour moves by the smallest step. */
export function keepInk(inks, hex, ink, taken = {}) {
  const v = ink.map((x) => Math.round(x * 10) / 10), same = (o) => o.every((x, i) => x === v[i]), n = parseInt(hex.slice(1), 16); for (let d = 0; d < 128; d++) for (const s of d ? [d, -d] : [0]) { const b = (n & 255) + s; if (b < 0 || b > 255) continue; const h = '#' + ((n & 0xffff00) | b).toString(16).padStart(6, '0'); if (!taken[h] && (!inks[h] || same(inks[h]))) { inks[h] = v; return h; } } inks[hex] = v; return hex;
}
