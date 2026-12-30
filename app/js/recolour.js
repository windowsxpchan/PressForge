/* Recolour: finds the main colours of a picture and swaps them, keeping shading and soft edges. SPDX-License-Identifier: AGPL-3.0-only */
import { app, addImage, commit, find, emit } from './state.js';
import { h, modal, toast, slider, icon } from './dom.js';
import { brand } from './brand.js';
import { load, cut, compose, backdrop, NOFX } from './cutout.js';

const SMALL = 800, MOST = 8, G = 33, HEX = /^#[0-9a-f]{6}$/i;
const canvas = (w, hh) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(hh)); const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; return [c, g]; };
const pixels = (c) => c.getContext('2d').getImageData(0, 0, c.width, c.height), scaled = (c, k) => { if (k >= 1) return c; const [s, g] = canvas(c.width * k, c.height * k); g.drawImage(c, 0, 0, s.width, s.height); return s; };

// ---- colour maths (OKLab) -----------------------------------------------------------------------
const LIN = Float64Array.from({ length: 256 }, (_, i) => { const v = i / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }), GAM = Uint8Array.from({ length: 16385 }, (_, i) => { const v = i / 16384; return Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)); });
function lab(r8, g8, b8) { const r = LIN[r8], g = LIN[g8], b = LIN[b8], l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b); return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]; }
const linear = (L, A, B) => { const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3, m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3, s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3; return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]; };
const fits = (v) => v[0] > -0.0015 && v[1] > -0.0015 && v[2] > -0.0015 && v[0] < 1.0015 && v[1] < 1.0015 && v[2] < 1.0015;
/** OKLab to 0xRRGGBB. Colours a screen cannot show lose strength, not their hue. */
function rgb([L, A, B]) { L = Math.max(0, Math.min(1, L)); let v = linear(L, A, B); if (!fits(v)) { let lo = 0, hi = 1; for (let i = 0; i < 7; i++) { const k = (lo + hi) / 2; if (fits(linear(L, A * k, B * k))) lo = k; else hi = k; } v = linear(L, A * lo, B * lo); } const q = (x) => GAM[Math.round(Math.max(0, Math.min(1, x)) * 16384)]; return (q(v[0]) << 16) | (q(v[1]) << 8) | q(v[2]); }
const hexOf = (n) => '#' + n.toString(16).padStart(6, '0'), numOf = (x) => parseInt(x.slice(1), 16), labOf = (x) => { const n = numOf(x); return lab(n >> 16, (n >> 8) & 255, n & 255); };
const far = (a, b) => Math.hypot(a[0] - b[0], 1.5 * (a[1] - b[1]), 1.5 * (a[2] - b[2])), chroma = (v) => Math.hypot(v[1], v[2]), hueOf = (v) => (Math.atan2(v[2], v[1]) * 180) / Math.PI, apart = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
const paper = (v) => chroma(v) < 0.04 && (v[0] < 0.32 || v[0] > 0.93);
/** How far a colour is from the line between two others, and from the nearer end. */
const between = (p, a, b) => { const k = [1, 1.5, 1.5], d = k.map((q, i) => q * (b[i] - a[i])), n = d[0] ** 2 + d[1] ** 2 + d[2] ** 2; if (n < 0.0036) return false; const t = k.reduce((s, q, i) => s + q * (p[i] - a[i]) * d[i], 0) / n; if (t < 0.06 || t > 0.94) return false; return Math.hypot(...k.map((q, i) => q * (p[i] - a[i]) - t * d[i])) < 0.055 && Math.min(far(p, a), far(p, b)) > 0.025; };

/** The main colours, biggest first, as hex. Clear pixels and the blends along soft edges do not count. */
export function mainColours(px, w, hh, most = MOST) {
  const n = w * hh, known = new Map(), at = (i) => { const c = (px[i * 4] << 16) | (px[i * 4 + 1] << 8) | px[i * 4 + 2]; let v = known.get(c); if (!v) known.set(c, (v = lab(c >> 16, (c >> 8) & 255, c & 255))); return v; }, solid = (i) => px[i * 4 + 3] >= 200;
  const edge = (i, x, y) => { const p = at(i); for (const s of [1, 2, 3]) for (const [dx, dy] of [[s, 0], [0, s], [s, s], [s, -s]]) { if (x < s || y < s || x >= w - s || y >= hh - s) continue; const a = i - dy * w - dx, b = i + dy * w + dx; if (solid(a) && solid(b) && between(p, at(a), at(b))) return true; } return false; };
  const count = (all) => { const m = new Map(); let sum = 0; for (let y = 0, i = 0; y < hh; y++) for (let x = 0; x < w; x++, i++) { if (px[i * 4 + 3] < (all ? 40 : 200) || (!all && edge(i, x, y))) continue; const c = (px[i * 4] << 16) | (px[i * 4 + 1] << 8) | px[i * 4 + 2]; m.set(c, (m.get(c) ?? 0) + 1); sum++; } return [m, sum]; };
  let seen = 0; for (let i = 0; i < n; i++) if (px[i * 4 + 3] >= 40) seen++; if (!seen) return []; let [m, sum] = count(false); if (sum < seen * 0.12) [m, sum] = count(true);
  const bins = new Map(); for (const [c, k] of m) { const key = ((c >> 19) << 10) | (((c >> 11) & 31) << 5) | ((c >> 3) & 31), v = at2(c), b = bins.get(key); if (b) { b.n += k; for (let i = 0; i < 3; i++) b.v[i] += v[i] * k; if (k > b.top) { b.top = k; b.c = c; } } else bins.set(key, { n: k, v: v.map((x) => x * k), top: k, c }); }
  function at2(c) { let v = known.get(c); if (!v) known.set(c, (v = lab(c >> 16, (c >> 8) & 255, c & 255))); return v; }
  const list = [...bins.values()].map((b) => ({ ...b, v: b.v.map((x) => x / b.n) })).sort((a, b) => b.n - a.n), seeds = []; for (const b of list) { if (seeds.length >= most * 2) break; if (b.n > sum * 0.0006 && seeds.every((s) => far(s, b.v) > 0.12)) seeds.push([...b.v]); } if (!seeds.length) seeds.push([...list[0].v]);
  let groups = []; const near = (v, l) => { let best = 0, d = 9; l.forEach((s, i) => { const q = far(s, v); if (q < d) { d = q; best = i; } }); return best; };
  let mids = seeds; for (let turn = 0; turn < 5; turn++) { groups = mids.map(() => ({ n: 0, v: [0, 0, 0], top: 0, c: 0 })); for (const b of list) { const g = groups[near(b.v, mids)]; g.n += b.n; for (let i = 0; i < 3; i++) g.v[i] += b.v[i] * b.n; if (b.top > g.top) { g.top = b.top; g.c = b.c; } } groups = groups.filter((g) => g.n); for (const g of groups) g.v = g.v.map((x) => x / g.n); mids = groups.map((g) => g.v); }
  groups.sort((a, b) => b.n - a.n); const out = []; for (const g of groups) { if (g.top > g.n * 0.3) g.v = at2(g.c); if (out.length && (g.n < sum * 0.002 || out.some((o) => far(o.v, g.v) < 0.075))) continue; if (g.n < sum * 0.03 && g.top < g.n * 0.6 && out.some((a, i) => out.some((b, j) => j > i && between(g.v, a.v, b.v)))) continue; out.push(g); }
  return [...new Set(out.slice(0, most).map((g) => hexOf(rgb(g.v))))];
}

// ---- the change itself --------------------------------------------------------------------------
/** One colour for everything: light stays light and dark stays dark. */
const tinted = (v, one) => { const t = labOf(one), k = v[0] < t[0] ? Math.sqrt(Math.max(0, v[0] / Math.max(t[0], 0.01))) : Math.sqrt(Math.max(0, (1 - v[0]) / Math.max(1 - t[0], 0.01))); return [v[0], t[1] * k, t[2] * k]; };
/** The sliders, which work on every pixel. */
const dials = ({ hue = 0, sat = 100, light = 0 }) => { const c = Math.cos((hue * Math.PI) / 180), s = Math.sin((hue * Math.PI) / 180), t = Math.min(0.9, Math.abs(light) / 100), k = (sat / 100) * (1 - t), up = light > 0 ? t : 0, f = 1 - t; return { on: (v) => [v[0] * f + up, (v[1] * c - v[2] * s) * k, (v[1] * s + v[2] * c) * k], off: (v) => { const a = v[1] / k, b = v[2] / k; return [(v[0] - up) / f, a * c + b * s, b * c - a * s]; } }; };
const start = (r, i) => { const v = labOf(r.was[i]); return r.one ? tinted(v, r.one) : v; };
export const isPlain = (r) => !r.one && !r.hue && r.sat === 100 && !r.light && r.lab.every((v, i) => far(v, labOf(r.was[i])) < 0.002);
/** The colours a recipe { was: [hex], lab: [[L,a,b]], one, hue, sat, light } ends up with. */
export const shownColours = (r) => { const d = dials(r); return r.lab.map((v) => hexOf(rgb(d.on(v)))); };
/** Recolours the pixels in place. Each moves by a mix of the changes, the nearest colours counting most. */
export function recolourPixels(px, r) {
  const from = r.was.map(labOf), move = from.map((_, i) => { const s = start(r, i); return r.lab[i].map((x, k) => x - s[k]); }), still = move.every((m) => Math.hypot(...m) < 1e-4), table = new Float32Array(G * G * G * 3);
  if (!still) for (let R = 0, j = 0; R < G; R++) for (let g = 0; g < G; g++) for (let b = 0; b < G; b++, j += 3) { const p = lab(Math.min(255, R * 8), Math.min(255, g * 8), Math.min(255, b * 8)); let sum = 0; for (let i = 0; i < from.length; i++) { const q = 1 / ((far(p, from[i]) ** 2 + 1e-5) ** 1.2); sum += q; for (let k = 0; k < 3; k++) table[j + k] += move[i][k] * q; } for (let k = 0; k < 3; k++) table[j + k] /= sum; }
  const keys = new Int32Array(65536).fill(-1), vals = new Int32Array(65536), S0 = G * G * 3, S1 = G * 3;
  const t = r.one && labOf(r.one), H = (r.hue * Math.PI) / 180, cut = 1 - Math.min(0.9, Math.abs(r.light) / 100), up = r.light > 0 ? 1 - cut : 0, hc = (Math.cos(H) * r.sat * cut) / 100, hs = (Math.sin(H) * r.sat * cut) / 100, gam = (x) => GAM[x <= 0 ? 0 : x >= 1 ? 16384 : (x * 16384 + 0.5) | 0];
  // The same sums as lab, tinted, dials and rgb above, without making arrays: this runs for every colour of a photo.
  const turn = (c) => {
    const R = c >> 16, g = (c >> 8) & 255, b = c & 255, lr = LIN[R], lg = LIN[g], lb = LIN[b], l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb), m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb), s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
    let L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
    if (t) { const k = Math.sqrt(Math.max(0, L < t[0] ? L / Math.max(t[0], 0.01) : (1 - L) / Math.max(1 - t[0], 0.01))); A = t[1] * k; B = t[2] * k; }
    if (!still) { const base = (R >> 3) * S0 + (g >> 3) * S1 + (b >> 3) * 3, x = (R & 7) / 8, y = (g & 7) / 8, z = (b & 7) / 8; for (let n = 0; n < 8; n++) { const q = (n & 4 ? x : 1 - x) * (n & 2 ? y : 1 - y) * (n & 1 ? z : 1 - z); if (!q) continue; const j = base + (n & 4 ? S0 : 0) + (n & 2 ? S1 : 0) + (n & 1 ? 3 : 0); L += table[j] * q; A += table[j + 1] * q; B += table[j + 2] * q; } }
    L = L * cut + up; L = L < 0 ? 0 : L > 1 ? 1 : L; const a = A * hc - B * hs, e = A * hs + B * hc; let k = 1, lo = 0, hi = 1, x = 0, y = 0, z = 0;
    for (let i = 0; i < 9; i++) { const p = (L + (0.3963377774 * a + 0.2158037573 * e) * k) ** 3, q = (L - (0.1055613458 * a + 0.0638541728 * e) * k) ** 3, w = (L - (0.0894841775 * a + 1.291485548 * e) * k) ** 3; x = 4.0767416621 * p - 3.3077115913 * q + 0.2309699292 * w; y = -1.2684380046 * p + 2.6097574011 * q - 0.3413193965 * w; z = -0.0041960863 * p - 0.7034186147 * q + 1.707614701 * w; if (i === 8) break; if (x > -0.0015 && y > -0.0015 && z > -0.0015 && x < 1.0015 && y < 1.0015 && z < 1.0015) { if (!i) break; lo = k; } else hi = k; k = i === 7 ? lo : (lo + hi) / 2; }
    return (gam(x) << 16) | (gam(y) << 8) | gam(z);
  };
  for (let i = 0; i < px.length; i += 4) { if (!px[i + 3]) continue; const c = (px[i] << 16) | (px[i + 1] << 8) | px[i + 2], k = ((c * 40503) >>> 8) & 65535; let v; if (keys[k] === c) v = vals[k]; else { keys[k] = c; v = vals[k] = turn(c); } px[i] = v >> 16; px[i + 1] = (v >> 8) & 255; px[i + 2] = v & 255; }
  return px;
}
export const newRecipe = (was) => ({ was, lab: was.map(labOf), one: null, hue: 0, sat: 100, light: 0 });
export const pick = (r, i, hex) => { r.lab[i] = dials(r).off(labOf(hex)); };
/** Puts a set of colours on the picture. The biggest colour of each family gets the real thing, its shades follow. */
export function dress(r, colors, turn = 0) {
  const v = r.was.map(labOf), pool = colors.filter((c) => HEX.test(c)).map((c) => c.toLowerCase()), bold = pool.filter((c) => chroma(labOf(c)) > 0.04), use = [...new Set(bold.length ? bold : pool)]; if (!use.length) return; const grey = v.every((x) => chroma(x) < 0.04), fam = [];
  v.forEach((x, i) => { if (paper(x) && !(grey && v.every(paper) && x[0] < 0.5)) return; const f = !grey && fam.find((q) => chroma(x) >= 0.04 && chroma(v[q[0]]) >= 0.04 && apart(hueOf(v[q[0]]), hueOf(x)) < 28); if (f) f.push(i); else if (grey || chroma(x) >= 0.04) fam.push([i]); });
  Object.assign(r, { one: null, hue: 0, sat: 100, light: 0, lab: v.map((x) => [...x]) }); let left = []; fam.forEach((f, n) => {
    if (!left.length) left = use.slice(); const a = v[f[0]]; left.sort((p, q) => Math.abs(labOf(p)[0] - a[0]) - Math.abs(labOf(q)[0] - a[0])); const c = left.splice(n < use.length ? turn % left.length : 0, 1)[0], t = labOf(c);
    for (const i of f) { const m = Math.min(1.6, (chroma(v[i]) / Math.max(chroma(a), 0.04)) || 1); r.lab[i] = i === f[0] ? t : [Math.max(0.05, Math.min(0.98, t[0] + (v[i][0] - a[0]) * 0.8)), t[1] * m, t[2] * m]; }
  });
}
/** Lets the colours of the picture trade places. */
export function shuffle(r, rnd = Math.random) {
  const on = r.was.map((_, i) => i).filter((i) => !paper(labOf(r.was[i]))), was = on.map((i) => r.lab[i]); if (!on.length) return; if (on.length < 3) { const by = 60 + rnd() * 240, c = Math.cos((by * Math.PI) / 180), s = Math.sin((by * Math.PI) / 180); for (const i of on) { const [L, a, b] = r.lab[i], k = Math.hypot(a, b) < 0.04 ? [0.12, 0] : [a, b]; r.lab[i] = [L, k[0] * c - k[1] * s, k[0] * s + k[1] * c]; } return; }
  const l = on.map((_, i) => i); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rnd() * i); [l[i], l[j]] = [l[j], l[i]]; } on.forEach((i, n) => { r.lab[i] = was[l[n]]; });
}

// ---- cut-outs: the picture with its background is what gets recoloured, then it is cut out again ---
const alphaOf = (o) => (o.uncut && app.doc.images[o.uncut] ? load(app.doc.images[o.cutfx?.mask] ? o.cutfx.mask : o.img) : null);
function recut(src, mask, fx) {
  if (!mask) return src; const w = src.width, hh = src.height, front = cut(src, mask), full = { ...NOFX, ...fx }; delete full.mask; if (fx) return compose(front, mask, full, full.bg === 'none' ? null : backdrop(src, mask, full, w, hh));
  const [m, mg] = canvas(w, hh); mg.drawImage(mask, 0, 0, w, hh); const a = pixels(m).data, d = pixels(front); for (let i = 3; i < a.length; i += 4) d.data[i] = a[i]; const [c, g] = canvas(w, hh); g.putImageData(d, 0, 0); return c;
}
const painted = (src, r) => { const [c, g] = canvas(src.width, src.height), d = pixels(src); recolourPixels(d.data, r); g.putImageData(d, 0, 0); return c; };
const keep = async (c, id, extra) => { const b = await new Promise((ok) => c.toBlob(ok, 'image/png')); if (!b) throw new Error('The picture could not be made. There may not be enough free memory.'); const im = app.doc.images[id]; return addImage(new Uint8Array(await b.arrayBuffer()), 'image/png', { name: `${(im.name ?? 'Picture').replace(/\.\w+$/, '')}${extra}`, w: c.width, h: c.height, ...(im.credit && { credit: im.credit }) }); };
const baseOf = (o) => (app.doc.images[o.recol?.from] ? o.recol.from : app.doc.images[o.uncut] ? o.uncut : o.img);
const done = () => { commit(); emit('select'); };

/** Brings the original colours back. A cut-out stays cut out. */
export async function oldColours(o) {
  const now = find(o.id)?.o, id = now?.recol?.from; if (!id || !app.doc.images[id]) return; const was = now.img;
  try { if (now.uncut) { const mask = await alphaOf(now), img = mask ? await keep(recut(await load(id), mask, now.cutfx), id, ' cut-out') : id; if (now.img !== was) return; now.img = img; if (mask) now.uncut = id; else { delete now.uncut; delete now.cutfx; } } else now.img = id; delete now.recol; done(); } catch (e) { toast(e.message, 6000); }
}

export async function recolourDialog(o) {
  const id = baseOf(o), shownId = o.img, old = o.recol, view = h('canvas', { 'aria-label': 'Picture with its new colours', title: 'Click a colour to change it' }), busy = h('div', { class: 'cutbusy', role: 'status' }, h('i'), h('b', {}, 'Finding the colours…')), stage = h('div', { class: 'cutstage rcstage busy' }, view, busy), row = h('div', { class: 'rcsw', role: 'group', 'aria-label': 'Colours in the picture' }), one = h('input', { type: 'color', value: '#2563eb', title: 'The colour for “One colour”', 'aria-label': 'The colour for One colour' });
  let src, mask, small, plainPx, r = null, gone = false, peek = false, wait = 0, turns = {}; const vg = view.getContext('2d', { willReadFrequently: true });
  const paint = () => {
    if (gone || !r) return; const [w, hh] = [view.width, view.height]; if (peek || isPlain(r)) { vg.putImageData(plainPx, 0, 0); return; } if (o.cutfx && mask) { vg.clearRect(0, 0, w, hh); vg.drawImage(recut(painted(small, r), mask, o.cutfx), 0, 0, w, hh); return; } const d = new ImageData(new Uint8ClampedArray(plainPx.data), w, hh); recolourPixels(d.data, r); vg.putImageData(d, 0, 0);
  }, fresh = () => { cancelAnimationFrame(wait); wait = requestAnimationFrame(paint); };
  const show = () => { const now = shownColours(r); [...row.children].forEach((e, i) => { const c = now[i], q = e.querySelector('input'); q.value = c; q.title = `Change ${r.was[i]}`; e.querySelector('button').disabled = far(r.lab[i], start(r, i)) < 0.002; }); reset.disabled = isPlain(r); chipOne.setAttribute('aria-pressed', String(!!r.one)); for (const [k, e] of Object.entries(dial)) { const q = e.querySelector('input'); if (+q.value !== r[k]) q.value = r[k]; e.querySelector('output').textContent = r[k]; } fresh(); };
  const swatches = () => row.replaceChildren(...r.was.map((c, i) => h('div', { class: 'rcs' }, h('input', { type: 'color', value: c, 'aria-label': `Colour ${i + 1} of ${r.was.length}, was ${c}`, oninput: (e) => { if (r.sat < 5) { Object.assign(r, { lab: shownColours(r).map(labOf), one: null, hue: 0, sat: 100, light: 0 }); } pick(r, i, e.target.value); show(); } }), h('i', { style: `background:${c}`, title: `Was ${c}` }), h('button', { type: 'button', title: 'Put this colour back', 'aria-label': `Put colour ${i + 1} back`, onclick: () => { r.lab[i] = start(r, i); show(); row.children[i].querySelector('input').focus(); } }, icon('undo', 15)))));
  const setOne = (c) => { r.one = c; r.lab = r.was.map((_, i) => start(r, i)); show(); }, chip = (t, title, run, dots) => h('button', { type: 'button', title, onclick: run }, dots && h('span', { class: 'rcdots', 'aria-hidden': 'true' }, dots.slice(0, 5).map((c) => h('i', { style: `background:${c}` }))), t);
  const design = (app.doc.palette ?? []).filter((c) => HEX.test(c)), kit = (brand()?.colors ?? []).filter((c) => HEX.test(c)), bold = (l) => { const b = l.filter((c) => chroma(labOf(c)) > 0.04); return b.length ? b : l; }, wear = (k, l) => () => { dress(r, l, turns[k] ?? 0); turns[k] = (turns[k] ?? 0) + 1; show(); };
  const chipOne = h('button', { type: 'button', title: 'Shades of a single colour', 'aria-pressed': 'false', onclick: () => { if (r.one) { r.one = null; r.lab = r.was.map(labOf); show(); } else setOne(one.value); } }, 'One colour'); one.addEventListener('input', () => setOne(one.value));
  const reset = h('button', { type: 'button', class: 'plain', disabled: true, onclick: () => { r = newRecipe(r.was); turns = {}; show(); } }, 'Reset'), orig = h('button', { type: 'button', class: 'plain', 'aria-pressed': 'false', onclick: () => { peek = !peek; orig.setAttribute('aria-pressed', String(peek)); fresh(); } }, 'Show original');
  const dial = Object.fromEntries([['hue', 'Shift all colours', -180, 180], ['sat', 'Strength', 0, 200], ['light', 'Lightness', -80, 80]].map(([k, t, a, b]) => [k, slider(t, k === 'sat' ? 100 : 0, a, b, 1, (v) => { r[k] = v; show(); })]));
  const tools = h('div', { class: 'rctools', inert: true }, row, h('div', { class: 'cuttools' }, h('div', { class: 'chips', role: 'group', 'aria-label': 'Ready-made colours' }, design.length > 0 && chip('Design colours', 'Use the colours of this design. Click again for another mix.', wear('design', design), bold(design)), kit.length > 0 && chip('Brand colours', 'Use your brand colours. Click again for another mix.', wear('kit', kit), bold(kit)), chip('Shuffle', 'Let the colours trade places', () => { if (r.one) { r.one = null; r.lab = r.was.map(labOf); } shuffle(r); show(); }), chipOne), one, h('span', { class: 'rcend' }, orig, reset)), h('div', { class: 'cuttools' }, dial.hue, dial.sat, dial.light));
  const d = modal('Recolour', [stage, tools], [{ label: 'Use these colours', primary: true, run: async () => {
    const now = find(o.id)?.o; if (!r || !now) return; if (now.img !== shownId) { toast('This picture was changed in the meantime.'); return; } if (isPlain(r)) { if (now.recol) await oldColours(now); return; }
    use.disabled = true; stage.classList.add('busy'); try { const base = painted(src, r), whole = await keep(base, id, ' recoloured'), img = mask ? await keep(recut(base, mask, now.cutfx), id, ' recoloured cut-out') : whole; if (find(o.id)?.o !== now || now.img !== shownId) return;
      now.img = img; if (mask) now.uncut = whole; else { delete now.uncut; delete now.cutfx; } now.recol = { from: id, was: r.was, to: shownColours(r), lab: r.lab.map((v) => v.map((x) => Math.round(x * 1e4) / 1e4)), hue: r.hue, sat: r.sat, light: r.light, ...(r.one && { one: r.one }) }; done(); } catch (e) { toast(e.message, 6000); use.disabled = false; stage.classList.remove('busy'); return false; }
  } }, { label: 'Cancel' }], 'cutdlg rcdlg'); d.addEventListener('close', () => { gone = true; cancelAnimationFrame(wait); });
  const use = d.querySelector('footer .primary'); use.disabled = true;
  view.addEventListener('click', (e) => { if (!r) return; const b = view.getBoundingClientRect(), i = (Math.min(view.height - 1, Math.floor(((e.clientY - b.top) / b.height) * view.height)) * view.width + Math.min(view.width - 1, Math.floor(((e.clientX - b.left) / b.width) * view.width))) * 4, p = plainPx.data; if (p[i + 3] < 40) return; const v = lab(p[i], p[i + 1], p[i + 2]), l = r.was.map((c) => far(labOf(c), v)), q = row.children[l.indexOf(Math.min(...l))].querySelector('input'); q.focus(); q.showPicker?.(); });
  try {
    [src, mask] = await Promise.all([load(id), alphaOf(o)]); if (gone) return; small = scaled(src, SMALL / Math.max(src.width, src.height)); const first = recut(small, mask, o.cutfx); view.width = small.width; view.height = small.height; vg.drawImage(first, 0, 0); plainPx = pixels(view);
    if (old?.was?.length && old.lab?.length === old.was.length) { r = { was: [...old.was], lab: old.lab.map((v) => [...v]), one: old.one ?? null, hue: old.hue ?? 0, sat: old.sat ?? 100, light: old.light ?? 0 }; if (r.one) one.value = r.one; }
    else { const from = mask && ['none', 'color'].includes(o.cutfx?.bg ?? 'none') ? recut(src, mask, null) : src, k = Math.min(1, 480 / Math.max(from.width, from.height)), [c, g] = canvas(from.width * k, from.height * k); g.imageSmoothingEnabled = false; g.drawImage(from, 0, 0, c.width, c.height); const was = mainColours(pixels(c).data, c.width, c.height); if (!was.length) throw new Error('This picture is empty, so there is nothing to recolour.'); r = newRecipe(was); }
    swatches(); busy.remove(); stage.classList.remove('busy'); tools.inert = false; use.disabled = false; show(); row.querySelector('input')?.focus();
  } catch (e) { if (!gone) { d.close(); toast(e.message, 7000); } }
}
