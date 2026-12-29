/* WordArt: text bent into Publisher's own WordArt shapes, and a gallery of ready styles. Every style uses only fill, outline,
 * shadow, font and shape, so it can be saved to .pub. SPDX-License-Identifier: AGPL-3.0-only */

const PI = Math.PI, sin = Math.sin, cos = Math.cos, lerp = (a, b, t) => a + (b - a) * t, bow = (t) => 4 * t * (1 - t);
/** Envelopes: top and bottom edge (0 = top of the box, 1 = bottom) at t from left to right. */
const E = {
  137: [(t) => bend(t, 0.25), (t) => 1 - bend(t, 0.25)], 138: [(t) => Math.abs(2 * t - 1) * 0.5, () => 1], 139: [() => 0, (t) => 1 - Math.abs(2 * t - 1) * 0.5],
  140: [(t) => Math.abs(2 * t - 1) * 0.25, (t) => 0.75 + Math.abs(2 * t - 1) * 0.25], 141: [(t) => 0.25 - Math.abs(2 * t - 1) * 0.25, (t) => 1 - Math.abs(2 * t - 1) * 0.25],
  152: [(t) => 0.45 * (1 - sin((t * PI) / 2)), (t) => 1 - 0.32 * sin(t * PI * 0.75)], 153: [(t) => 0.45 * (1 - cos((t * PI) / 2)), (t) => 1 - 0.32 * sin((1 - t) * PI * 0.75)],
  154: [(t) => 0.55 * (1 - t), (t) => 1 - 0.1 * t], 155: [(t) => 0.55 * t, (t) => 0.9 + 0.1 * t],
  156: [(t) => 0.13 - 0.13 * sin(t * 2 * PI), (t) => 0.87 - 0.13 * sin(t * 2 * PI)], 157: [(t) => 0.13 + 0.13 * sin(t * 2 * PI), (t) => 0.87 + 0.13 * sin(t * 2 * PI)],
  158: [(t) => 0.07 - 0.07 * sin(t * 4 * PI), (t) => 0.93 - 0.07 * sin(t * 4 * PI)], 159: [(t) => 0.07 + 0.07 * sin(t * 4 * PI), (t) => 0.93 + 0.07 * sin(t * 4 * PI)],
  160: [(t) => 0.2 * (1 - bow(t)), (t) => 1 - 0.2 * (1 - bow(t))], 161: [(t) => 0.24 * bow(t), (t) => 1 - 0.24 * bow(t)],
  162: [() => 0, (t) => 0.7 + 0.3 * bow(t)], 163: [() => 0, (t) => 1 - 0.45 * bow(t)], 164: [(t) => 0.3 * (1 - bow(t)), () => 1], 165: [(t) => 0.45 * bow(t), () => 1],
  168: [(t) => 0.33 * t, (t) => 1 - 0.33 * t], 169: [(t) => 0.33 * (1 - t), (t) => 1 - 0.33 * (1 - t)],
  172: [(t) => 0.45 * (1 - t), (t) => 1 - 0.45 * t], 173: [(t) => 0.45 * t, (t) => 0.55 + 0.45 * t],
  174: [(t) => 0.25 * (1 - bow(t)), (t) => 1 - 0.25 * bow(t)], 175: [(t) => 0.25 * bow(t), (t) => 0.75 + 0.25 * bow(t)],
};
const bend = (t, d) => (t < 0.2 ? d * (1 - t / 0.2) : t > 0.8 ? (d * (t - 0.8)) / 0.2 : 0);
export const WARPS = [[136, 'Straight'], [144, 'Arch'], [145, 'Arch below'], [146, 'Circle'], [148, 'Fan'], [149, 'Fan below'], [150, 'Full circle'], [156, 'Wave'], [157, 'Wave down'], [158, 'Ripple'], [159, 'Ripple down'], [160, 'Bulge'], [161, 'Pinch'], [162, 'Bulge below'], [163, 'Pinch below'], [164, 'Bulge above'], [165, 'Pinch above'], [174, 'Smile up'], [175, 'Smile'], [152, 'Curve up'], [153, 'Curve down'], [172, 'Slant up'], [173, 'Slant down'], [154, 'Grow left'], [155, 'Grow right'], [168, 'Fade right'], [169, 'Fade left'], [170, 'Fade up'], [171, 'Fade down'], [138, 'Triangle'], [139, 'Triangle down'], [140, 'Chevron'], [141, 'Chevron down'], [137, 'Stop']];
export const PPT_WARP = { 137: 'Stop', 138: 'Triangle', 139: 'TriangleInverted', 140: 'Chevron', 141: 'ChevronInverted', 142: 'RingInside', 143: 'RingOutside', 144: 'ArchUp', 145: 'ArchDown', 146: 'Circle', 147: 'Button', 148: 'ArchUpPour', 149: 'ArchDownPour', 150: 'CirclePour', 151: 'ButtonPour', 152: 'CurveUp', 153: 'CurveDown', 154: 'CascadeUp', 155: 'CascadeDown', 156: 'Wave1', 157: 'Wave2', 158: 'DoubleWave1', 159: 'Wave4', 160: 'Inflate', 161: 'Deflate', 162: 'InflateBottom', 163: 'DeflateBottom', 164: 'InflateTop', 165: 'DeflateTop', 166: 'DeflateInflate', 167: 'DeflateInflateDeflate', 168: 'FadeRight', 169: 'FadeLeft', 170: 'FadeUp', 171: 'FadeDown', 172: 'SlantUp', 173: 'SlantDown', 174: 'CanUp', 175: 'CanDown' };

/** The bent text's edges: a function t -> [top x, top y, bottom x, bottom y] in box units. `thin` is the height of round text. */
function edges(type, w, h, thin) {
  const arc = (from, to, rx, ry, cx, cy, d, inward) => (t) => { const a = lerp(from, to, t), c = cos(a), s = sin(a), o = [cx + rx * c, cy + ry * s], i = [cx + Math.max(0, rx - d) * c, cy + Math.max(0, ry - d) * s]; return inward ? [...o, ...i] : [...i, ...o]; };
  const ring = thin(Math.min(w, h) * 0.3, PI * Math.sqrt((w * w + h * h) / 2));
  // Publisher fills the upper or lower half of the box's oval, with the inner edge half as far out as the outer one.
  const fan = (from, to, inward) => (t) => { const a = lerp(from, to, t), c = (cos(a) * w) / 2, s = (sin(a) * h) / 2, o = [w / 2 + c, h / 2 + s], i = [w / 2 + c / 2, h / 2 + s / 2]; return inward ? [...o, ...i] : [...i, ...o]; };
  if ([144, 148, 147, 151].includes(type)) return fan(PI, 2 * PI, true);
  if ([145, 149].includes(type)) return fan(PI, 0, false);
  if (type === 150) return fan(PI, 3 * PI, true);
  if ([146, 142, 143].includes(type)) return arc(PI, 3 * PI, w / 2, h / 2, w / 2, h / 2, ring, true);
  if (type === 170) return (t) => [lerp(0.28, 0.72, t) * w, 0, t * w, h]; if (type === 171) return (t) => [t * w, 0, lerp(0.28, 0.72, t) * w, h];
  const e = E[type] ?? (type === 166 ? E[161] : type === 167 ? E[158] : null); return e && ((t) => [t * w, e[0](t) * h, t * w, e[1](t) * h]);
}

const cache = new Map();
/** Bent WordArt as a PNG data address, or null for straight text (which is drawn as real text). */
export function warped(o, fallback) {
  const type = o.shape ?? 136, w = Math.max(1, o.w), h = Math.max(1, o.h); if (type === 136 || !edges(type, 1, 1, () => 0)) return null;
  // Sharp enough for print, in steps so that moving and scaling reuse one drawing.
  const want = (Math.max(w, h) * 300) / 72, px = [400, 800, 1600, 2400].find((v) => v >= want) ?? 2400, k = px / Math.max(w, h), lw = o.line ? Math.max(1, o.line.w * k) : 0, pad = Math.ceil(lw), key = JSON.stringify([o.wordArt, type, o.fill?.img ? null : o.fill, o.line && [o.line.color, Math.round(lw)], px, Math.round((w / h) * 200)]);
  const hit = cache.get(key); if (hit) return { url: hit.url, pad: hit.pad / k };
  const W = Math.round(w * k), H = Math.round(h * k), make = (a, b) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(a)); c.height = Math.max(1, Math.round(b)); return c; };
  const wa = o.wordArt, lines = (wa.text || ' ').split(/\r\n?|\n/), LH = Math.min(500, Math.round(900 / lines.length)), probe = make(1, 1).getContext('2d'), font = `${wa.italic ? 'italic ' : ''}${wa.bold ? 'bold ' : ''}${LH}px "${wa.font.replace(/["\\;]/g, '')}"${fallback}`; probe.font = font;
  const m = lines.map((t) => probe.measureText(t || ' ')), top = m[0].actualBoundingBoxAscent, low = m.at(-1).actualBoundingBoxDescent, wide = Math.max(...m.map((x) => x.width)), inkW = Math.max(...m.map((x) => x.actualBoundingBoxRight + x.actualBoundingBoxLeft)) || 1, ink = top + low || LH, rowH = lines.length > 1 ? m[0].fontBoundingBoxAscent + m[0].fontBoundingBoxDescent : ink * 1.08, SW = Math.min(4000, Math.max(300, wide)), SH = rowH * (lines.length - 1) + ink, edge = Math.ceil(LH * 0.12);
  // As in Publisher, the letters themselves fill the box; the edge around them only gives outlines room.
  if (ROUND[type]) return keep(key, round(o, W, H, k, lw, font, LH, make), k);
  // (straight-sided shapes from here on)
  const src = (stroke) => { const c = make(SW + 2 * edge, SH + 2 * edge), g = c.getContext('2d'); g.font = font; g.lineJoin = 'round'; lines.forEach((t, i) => { const l = m[i], a = -l.actualBoundingBoxLeft, full = l.actualBoundingBoxRight - a, sx = SW / inkW; g.setTransform(sx, 0, 0, 1, edge + ((inkW - full) / 2 - a) * sx, edge); const y = rowH * i + top; if (stroke) { g.lineWidth = (stroke / k) * (SH / h); g.strokeText(t, 0, y); } else g.fillText(t, 0, y); }); return c; };
  const at = edges(type, W, H, (max, len) => Math.min(max, (len * rowH) / wide)), bent = (img) => {
    const c = make(W + 2 * pad, H + 2 * pad), g = c.getContext('2d'), n = Math.min(SW, Math.ceil(W * ([146, 150].includes(type) ? 3 : 1.6))), all = SW + 2 * edge, tall = SH + 2 * edge, step = all / n; g.imageSmoothingQuality = 'high';
    for (let i = 0; i < n; i++) { const s = i * step, p = at((s - edge) / SW), q = at((s + step - edge) / SW), ux = (q[0] + q[2] - p[0] - p[2]) / 2 / step, uy = (q[1] + q[3] - p[1] - p[3]) / 2 / step; g.setTransform(ux, uy, (p[2] - p[0]) / SH, (p[3] - p[1]) / SH, p[0] + pad, p[1] + pad); const over = Math.min(step * 1.7, all - s); g.drawImage(img, s, 0, over, tall, 0, -edge, over, tall); }
    return c;
  };
  const tint = (c, paint) => { const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = paint(g); g.fillRect(0, 0, c.width, c.height); return c; };
  const color = colourOf(W, H, pad);
  const out = make(W + 2 * pad, H + 2 * pad), g = out.getContext('2d'), f = o.fill ?? (o.line ? null : { type: 'solid', color: '#000000' });
  if (f) g.drawImage(tint(bent(src(0)), color(f)), 0, 0); if (o.line) g.drawImage(tint(bent(src(lw)), () => o.line.color), 0, 0);
  return keep(key, { out, pad }, k);
}
function keep(key, { out, pad }, k) { const url = out.toDataURL(); if (cache.size > 160) cache.delete(cache.keys().next().value); cache.set(key, { url, pad }); return { url, pad: pad / k }; }
const colourOf = (W, H, pad) => (f) => (g) => {
    if (f.type !== 'gradient') return (f.color ?? '#000000') + alpha(f.alpha); let r; if (f.kind === 'radial') r = g.createRadialGradient(pad + (f.cx ?? 0.5) * W, pad + (f.cy ?? 0.5) * H, 0, pad + (f.cx ?? 0.5) * W, pad + (f.cy ?? 0.5) * H, Math.max(W, H) * 0.75);
    else { const a = ((f.angle ?? 0) * PI) / 180, x = (sin(a) * W) / 2, y = (cos(a) * H) / 2; r = g.createLinearGradient(pad + W / 2 - x, pad + H / 2 - y, pad + W / 2 + x, pad + H / 2 + y); }
    for (const s of f.stops) r.addColorStop(Math.min(1, Math.max(0, s.p / 100)), s.color + alpha(s.alpha)); return r;
};

/** Arch, arch below and circle: whole letters, turned but not bent, on the box's oval. They reach outside the box, as in Publisher. */
const ROUND = { 144: [PI, 2 * PI], 145: [PI, 0], 146: [PI, 3 * PI] };
function round(o, W, H, k, lw, font, size, make) {
  const [from, to] = ROUND[o.shape], N = 720, pts = [[W / 2 + (cos(from) * W) / 2, H / 2 + (sin(from) * H) / 2, 0]];
  for (let i = 1; i <= N; i++) { const a = lerp(from, to, i / N), x = W / 2 + (cos(a) * W) / 2, y = H / 2 + (sin(a) * H) / 2, p = pts[i - 1]; pts.push([x, y, p[2] + Math.hypot(x - p[0], y - p[1])]); }
  const text = [...(o.wordArt.text || ' ').replace(/\s*[\r\n]+\s*/g, ' ')], g0 = make(1, 1).getContext('2d'); g0.font = font;
  const widths = text.map((c) => g0.measureText(c).width), total = widths.reduce((a, b) => a + b, 0) || 1, z = pts[N][2] / total, em = size * z, pad = Math.ceil(em * 1.25 + lw);
  const out = make(W + 2 * pad, H + 2 * pad), g = out.getContext('2d'), letters = (stroke) => {
    const c = make(out.width, out.height), q = c.getContext('2d'); q.font = font; q.lineJoin = 'round'; let at = 0, j = 1;
    text.forEach((ch, i) => { const mid = (at + widths[i] / 2) * z; at += widths[i]; while (j < N && pts[j][2] < mid) j++; const a = pts[j - 1], b = pts[j], f = (mid - a[2]) / (b[2] - a[2] || 1), t = Math.atan2(b[1] - a[1], b[0] - a[0]);
      q.setTransform(cos(t) * z, sin(t) * z, -sin(t) * z, cos(t) * z, pad + lerp(a[0], b[0], f), pad + lerp(a[1], b[1], f)); if (stroke) { q.lineWidth = stroke / z; q.strokeText(ch, -widths[i] / 2, size * 0.24); } else q.fillText(ch, -widths[i] / 2, size * 0.24); });
    return c;
  };
  const tint = (c, paint) => { const q = c.getContext('2d'); q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = paint(q); q.fillRect(0, 0, c.width, c.height); return c; };
  const f = o.fill ?? (o.line ? null : { type: 'solid', color: '#000000' });
  if (f) g.drawImage(tint(letters(0), colourOf(W, H, pad)(f)), 0, 0); if (o.line) g.drawImage(tint(letters(lw), () => o.line.color), 0, 0);
  return { out, pad };
}
/** The copies drawn behind layered WordArt, back to front. Layer sizes are fractions of the box height, so they grow with it. */
export const artLayers = (o) => (o.wordArt.layers ?? []).map((l) => ({ ...o, wordArt: { ...o.wordArt, layers: undefined }, shadow: undefined, fill: { type: 'solid', color: l.color, alpha: 1 }, line: l.w ? { color: l.color, w: l.w * o.h } : null, veil: l.alpha ?? 1, dx: (l.x ?? 0) * o.h, dy: (l.y ?? 0) * o.h }));
/** Layered WordArt as groups of plain WordArt, for file formats that know only one outline. */
export function flattenArt(doc) {
  if (!JSON.stringify([doc.pages, doc.masters]).includes('"layers":[{')) return doc;
  const one = (o) => {
    if (o.children) return { ...o, children: o.children.map(one) }; if (o.type !== 'wordart' || !o.wordArt.layers?.length) return o;
    const { id, name, rot, pub, x, y, wrap, hidden, locked, ...rest } = o, { layers, ...plain } = o.wordArt, piece = (p, i) => { const { veil, dx = 0, dy = 0, ...q } = p, a = veil ?? 1; return { ...q, id: `${id}-${i}`, rot: 0, x: dx, y: dy, wordArt: plain, ...(q.fill && { fill: { ...q.fill, ...(veil !== undefined && { alpha: a }) } }), ...(q.line && a < 1 && { line: { ...q.line, alpha: a } }) }; };
    return { id, type: 'group', name: name ?? plain.text, rot, x, y, w: o.w, h: o.h, ...(wrap && { wrap }), ...(hidden && { hidden }), ...(locked && { locked }), children: [...artLayers({ ...rest, wordArt: o.wordArt }), { ...rest }].map(piece) };
  };
  const pages = (l) => l.map((p) => ({ ...p, objects: p.objects.map(one) })); return { ...doc, pages: pages(doc.pages), masters: pages(doc.masters) };
}

/** Where each line of straight WordArt goes in a 1000 x 1000 box that its letters fill: [{t, x, y, sx, sy}] for text of the given size. */
export function fitted(wa, size, fallback) {
  const g = document.createElement('canvas').getContext('2d'); g.font = `${wa.italic ? 'italic ' : ''}${wa.bold ? 'bold ' : ''}${size}px '${wa.font.replace(/["'\\;]/g, '')}'${fallback}`;
  const lines = (wa.text || ' ').split(/\r\n?|\n/), m = lines.map((t) => g.measureText(t || ' ')), top = m[0].actualBoundingBoxAscent, row = m[0].fontBoundingBoxAscent + m[0].fontBoundingBoxDescent, wideOf = (l) => l.actualBoundingBoxRight + l.actualBoundingBoxLeft || 1, wide = Math.max(...m.map(wideOf)), sx = 1000 / wide, sy = 1000 / (row * (lines.length - 1) + top + m.at(-1).actualBoundingBoxDescent || size);
  // As in Publisher, the longest line fills the width and the others keep their size, centred, with the font's own line spacing.
  return lines.map((t, i) => ({ t, x: (m[i].actualBoundingBoxLeft + (wide - wideOf(m[i])) / 2) * sx, y: (row * i + top) * sy, sx, sy }));
}
const alpha = (a = 1) => (a >= 1 ? '' : Math.round(Math.max(0, a) * 255).toString(16).padStart(2, '0'));

/** A tiny outline of a WordArt shape, for the shape picker. */
export function warpIcon(type) { const at = type === 136 ? (t) => [t * 36, 5, t * 36, 15] : edges(type, 36, type >= 144 && type <= 151 ? 36 : 20, () => 7), a = [], b = []; for (let i = 0; i <= 40; i++) { const p = at(i / 40); a.push(`${p[0].toFixed(1)} ${p[1].toFixed(1)}`); b.unshift(`${p[2].toFixed(1)} ${p[3].toFixed(1)}`); } return `<svg width="38" height="38" viewBox="-2 ${type === 146 || type === 150 ? -2 : [144, 148].includes(type) ? -10 : [145, 149].includes(type) ? 8 : -10} 40 40"><path d="M${[...a, ...b].join('L')}Z" fill="var(--shape)" stroke="var(--text2)" stroke-width=".8"/></svg>`; }

// ---- styles ------------------------------------------------------------------------------------
const grad = (angle, ...c) => ({ type: 'gradient', kind: 'linear', angle, stops: c.map((x, i) => { const [col, p] = x.split('@'); return { p: p ? +p : Math.round((i * 100) / (c.length - 1)), color: col, alpha: 1 }; }) });
/** The first font of "A|B" that this computer has, or the last. */
const had = new Map(); let ruler = null;
function firstOf(fonts) { if (!fonts.includes('|')) return fonts; if (had.has(fonts)) return had.get(fonts); ruler ??= document.createElement('canvas').getContext('2d'); const wide = (f) => { ruler.font = `60px ${f}`; return ruler.measureText('Wamgif&Q29').width; }, l = fonts.split('|'), f = l.find((x) => ['serif', 'monospace'].every((b) => wide(`"${x}",${b}`) !== wide(b))) ?? l.at(-1); had.set(fonts, f); return f; }
const flat = (color) => ({ type: 'solid', color, alpha: 1 });
/** name, font, fill, options: l = outline [colour, width], s = shadow [x, y, colour, alpha], w = shape, b, i. Widths suit a box 60 pt high. */
const st = (name, fonts, fill, o = {}) => ({ name, get font() { return firstOf(fonts); }, fill: typeof fill === 'string' ? flat(fill) : fill, line: o.l ? { color: o.l[0], w: o.l[1] } : null, shadow: o.s ? { x: o.s[0], y: o.s[1], color: o.s[2], alpha: o.s[3] ?? 1 } : null, shape: o.w ?? 136, bold: !!o.b, italic: !!o.i, layers: o.y, dark: o.dark });
/** Layered looks. Layers are [colour, outline width, x, y, alpha], back to front, for a box 60 pt high. */
const neon = (name, font, core, glow, o = {}) => st(name, font, core, { l: [glow, 0.7], dark: 1, ...o, y: [[glow, 15, 0, 0, 0.09], [glow, 10, 0, 0, 0.14], [glow, 6, 0, 0, 0.24], [glow, 2.6, 0, 0, 0.6]] });
const twice = (name, font, fill, c1, w1, c2, w2, o = {}) => st(name, font, fill, { ...o, y: [[c2, w2, ...(o.d ?? [0, 0])], ...(o.d ? [[c2, w2]] : []), [c1, w1]] });
const deep = (name, font, fill, c, dx, dy, n = 6, o = {}) => st(name, font, fill, { ...o, y: [...(o.e ? [[o.e[0], o.e[1], dx, dy], [o.e[0], o.e[1]]] : []), ...Array.from({ length: n }, (_, i) => [c, 0.5, (dx * (n - i)) / n, (dy * (n - i)) / n])] });
const shift = (name, font, fill, a, b, d = 2, o = {}) => st(name, font, fill, { ...o, y: [[a, 0, -d, o.v ?? 0], [b, 0, d, -(o.v ?? 0)]] });
export const STYLES = [
  ['Colour blends', [
    st('Sunrise', 'Arial Black', grad(0, '#ffd23f', '#ff7a3c', '#e2401f')), st('Ocean', 'Impact', grad(0, '#7fd4ff', '#2f6fe4', '#142a6b')), st('Berry', 'Arial Black', grad(90, '#ff5fa2', '#8f3bd6')), st('Rainbow', 'Impact', grad(90, '#e63946', '#ff9f1c', '#ffd23f', '#43aa5b', '#2f80ed', '#8f3bd6')),
    st('Peach', 'Segoe UI Black', grad(45, '#ffd8b8', '#ff7f6b')), st('Dusk', 'Georgia', grad(0, '#ffb36b', '#c4487a', '#3c2a78'), { b: 1 }), st('Mint', 'Trebuchet MS', grad(0, '#b8f5dd', '#1a9e8f'), { b: 1 }), st('Candy', 'Comic Sans MS', grad(90, '#ff8ac6', '#ffd23f', '#6fd3ff'), { b: 1 }),
    st('Lava', 'Impact', grad(0, '#fff27a', '#ff9f1c@35', '#d7261e@70', '#5b0b0b')), st('Aurora', 'Segoe UI Black', grad(45, '#37e0b0', '#4c8dff', '#b05cff')), st('Two tone', 'Arial Black', grad(0, '#17181f', '#17181f@49', '#e2401f@51', '#e2401f')), st('Horizon', 'Arial Black', grad(0, '#1f6fe0', '#cfeaff@48', '#8a4b1f@52', '#ffc27a')),
  ]],
  ['Metal and glass', [
    st('Gold', 'Georgia', grad(0, '#fff3b0', '#e0a526@45', '#8a5a0a@55', '#ffe48a'), { b: 1, l: ['#7a4f08', 0.8] }), st('Silver', 'Georgia', grad(0, '#ffffff', '#aeb4bf@45', '#6c7280@55', '#eef0f4'), { b: 1, l: ['#5a5f6b', 0.8] }), st('Copper', 'Palatino Linotype', grad(0, '#ffd9c0', '#c46a3a@45', '#7a3514@55', '#f0a77e'), { b: 1 }), st('Chrome', 'Arial Black', grad(0, '#e9f6ff', '#5b8fc7@47', '#17243a@53', '#cfe3f5'), { l: ['#22324a', 1] }),
    st('Gold bar', 'Impact', grad(90, '#a86f10', '#ffe48a@30', '#d9a021@55', '#fff3b0@75', '#a86f10'), { s: [2, 2, '#5b3b05', 0.6] }), st('Steel', 'Impact', grad(90, '#5c6370', '#e8ebf0@35', '#868d99@60', '#f5f6f8@80', '#5c6370'), { s: [2, 2, '#22252c', 0.5] }), st('Rose gold', 'Gabriola', grad(0, '#ffe3dc', '#d98d80@50', '#9c5247'), { b: 1 }), st('Ruby', 'Times New Roman', grad(0, '#ff9aa2', '#d3112f@45', '#5e0214@60', '#f0566b'), { b: 1, l: ['#4a0110', 0.8] }),
    st('Sapphire', 'Times New Roman', grad(0, '#b9d8ff', '#1f55d1@45', '#081c5e@60', '#5b95ff'), { b: 1, l: ['#07174a', 0.8] }), st('Ice', 'Segoe UI Black', grad(0, '#ffffff', '#bfe9ff', '#7cc4ea'), { l: ['#3d8fbd', 1] }),
  ]],
  ['Outlined', [
    st('Hollow', 'Arial Black', null, { l: ['#17181f', 1.4] }), st('Hollow red', 'Impact', null, { l: ['#e2401f', 1.6] }), st('Comic', 'Comic Sans MS', '#ffd23f', { b: 1, l: ['#17181f', 2] }), st('Sticker', 'Arial Black', '#e2401f', { l: ['#17181f', 1.8] }),
    st('Blue line', 'Segoe UI Black', '#dcebff', { l: ['#2f5fd0', 1.6] }), st('Pink line', 'Segoe UI Black', '#ffffff', { l: ['#ff4f9a', 1.8] }), st('Varsity', 'Constantia', '#b3202a', { b: 1, l: ['#f0c75e', 2] }), st('Fine line', 'Georgia', null, { i: 1, l: ['#8a5a0a', 0.8] }),
    st('Grape', 'Segoe UI Black', '#d9b8ff', { l: ['#5a2ca0', 1.8] }), st('Neon pink', 'Trebuchet MS', '#fff0fa', { b: 1, l: ['#ff2fb3', 1.2], s: [0, 0.1, '#ff2fb3', 0.5] }), st('Sunburst', 'Impact', grad(0, '#fff27a', '#ff9f1c'), { l: ['#b3261e', 2] }), st('Tangerine', 'Arial Black', grad(0, '#ffb14a', '#ff6a1f'), { l: ['#ffffff', 1.4], s: [2, 2, '#8a2f05', 0.7] }),
  ]],
  ['Shadow and depth', [
    st('Pop', 'Impact', '#e2401f', { s: [3, 3, '#17181f'] }), st('Pop blue', 'Impact', '#4c8dff', { s: [3, 3, '#0f2358'] }), st('Offset', 'Arial Black', '#17181f', { s: [3, 3, '#ffc53d'] }), st('Offset pink', 'Arial Black', '#ffffff', { l: ['#17181f', 1.4], s: [3, 3, '#ff4f9a'] }),
    st('Soft', 'Georgia', '#3b3d47', { b: 1, s: [2, 2, '#9a9dab', 0.7] }), st('Retro', 'Segoe UI Black', '#ffe8b0', { l: ['#c8432b', 1.4], s: [3.5, 3.5, '#1f6f78'] }), st('Arcade', 'Consolas', '#7df9ff', { b: 1, l: ['#122a5c', 1.2], s: [3, 3, '#ff2fb3'] }), st('Cinema', 'Impact', grad(0, '#ffe48a', '#e0a526'), { l: ['#5b0b0b', 1.4], s: [3, 4, '#5b0b0b'] }),
    st('Letterpress', 'Constantia', '#d9d4cb', { b: 1, s: [-0.8, -0.8, '#8d877b'] }), st('Long drop', 'Bahnschrift', '#2f5fd0', { b: 1, s: [5, 5, '#aac2f5'] }), st('Double', 'Segoe UI Black', '#8f3bd6', { s: [2.5, 2.5, '#ffd23f'] }), st('Lifted', 'Trebuchet MS', '#e2401f', { b: 1, s: [0, 5, '#c9ccd6'] }),
  ]],
  ['Curved', [
    st('Arch', 'Arial Black', '#e2401f', { w: 144 }), st('Arch gold', 'Georgia', grad(0, '#ffe48a', '#a86f10'), { b: 1, w: 144, l: ['#7a4f08', 0.8] }), st('Smile', 'Comic Sans MS', '#ff7a3c', { b: 1, w: 145 }), st('Badge', 'Impact', '#2f5fd0', { w: 146 }),
    st('Fan', 'Impact', grad(0, '#ff5fa2', '#8f3bd6'), { w: 148 }), st('Fan below', 'Impact', grad(0, '#4c8dff', '#142a6b'), { w: 149 }), st('Wave', 'Arial Black', grad(0, '#7fd4ff', '#2f6fe4'), { w: 156 }), st('Surf', 'Segoe UI Black', grad(90, '#37e0b0', '#2f80ed'), { w: 157, s: [2, 3, '#0f3f6b', 0.6] }),
    st('Ripple', 'Trebuchet MS', '#8f3bd6', { b: 1, w: 158 }), st('Flag', 'Impact', grad(90, '#d7261e', '#ffffff', '#2f5fd0'), { w: 159, l: ['#17181f', 1] }), st('Can', 'Arial Black', grad(90, '#17181f', '#9a9dab', '#17181f'), { w: 175 }), st('Rise', 'Georgia', '#1a9e8f', { b: 1, w: 152 }),
  ]],
  ['Shaped', [
    st('Bulge', 'Impact', grad(0, '#ffd23f', '#e2401f'), { w: 160, l: ['#5b0b0b', 1.2] }), st('Pinch', 'Impact', '#2f5fd0', { w: 161 }), st('Hero', 'Arial Black', '#ffd23f', { w: 164, l: ['#b3261e', 1.8], s: [3, 3, '#17181f'] }), st('Belly', 'Arial Black', '#ff7a3c', { w: 162 }),
    st('Slant up', 'Impact', '#e2401f', { w: 172, s: [3, 3, '#17181f'] }), st('Slant down', 'Impact', grad(0, '#4c8dff', '#142a6b'), { w: 173 }), st('Fade right', 'Arial Black', grad(90, '#17181f', '#e2401f'), { w: 168 }), st('Fade left', 'Arial Black', grad(90, '#8f3bd6', '#ff5fa2'), { w: 169 }),
    st('Opening crawl', 'Franklin Gothic Medium', '#e8b820', { b: 1, w: 170, l: ['#8a6400', 0.6] }), st('Pyramid', 'Impact', grad(0, '#ffe48a', '#c4783a'), { w: 138 }), st('Chevron', 'Impact', '#1f6f78', { w: 140 }), st('Megaphone', 'Arial Black', '#e2401f', { w: 155 }),
  ]],
  ['Neon', [
    neon('Neon rose', 'Segoe UI Semibold', '#fff0f8', '#ff3fa4'), neon('Neon blue', 'Segoe UI Semibold', '#eefaff', '#1fa8ff'), neon('Neon lemon', 'Bahnschrift', '#fffde0', '#ffd21f'), neon('Neon violet', 'Trebuchet MS', '#f8efff', '#a24bff', { b: 1 }),
    neon('Open late', 'Segoe Script', '#fff4ee', '#ff5a2a', { b: 1 }), neon('Lounge sign', 'Gabriola', '#f0fbff', '#22c7e8', { b: 1 }), neon('Bar arch', 'Segoe UI Semibold', '#fff0f5', '#ff2f6b', { w: 144 }), neon('Night wave', 'Segoe Print', '#f3f0ff', '#6a5bff', { b: 1, w: 156 }),
    neon('Hot tube', 'Impact', null, '#ff4f2f', { l: ['#ffd9cc', 1.6] }), neon('Ice tube', 'Arial Black', null, '#29b8ff', { l: ['#e6f8ff', 1.5] }), neon('Laser', 'Consolas', '#ffffff', '#ff1f4f', { b: 1 }), neon('Amber sign', 'Franklin Gothic Medium', '#fff6dd', '#ff9f1c'),
  ]],
  ['Captions', [
    twice('Caption white', 'Segoe UI Black', '#ffffff', '#17181f', 6, '#17181f', 7), twice('Caption yellow', 'Segoe UI Black', '#ffe11f', '#17181f', 6, '#17181f', 7), twice('Hook', 'Impact', '#ffffff', '#e2231a', 6, '#17181f', 11), twice('Shout', 'Impact', '#ffe11f', '#17181f', 5, '#e2231a', 10),
    twice('Vlog', 'Trebuchet MS', '#ffffff', '#ff6f91', 6, '#ffffff', 11, { b: 1, dark: 1 }), twice('Daily', 'Segoe Print', '#17181f', '#ffffff', 6, '#ffc53d', 11, { b: 1 }), twice('Punchline', 'Arial Black', '#ff4f2f', '#ffffff', 5, '#17181f', 10), twice('Breaking', 'Franklin Gothic Medium', '#ffffff', '#1f3fae', 6, '#0b1645', 10, { b: 1 }),
    twice('Reaction', 'Comic Sans MS', '#29b8ff', '#ffffff', 5, '#17181f', 10, { b: 1 }), twice('Drop caption', 'Segoe UI Black', '#ffffff', '#17181f', 5, '#17181f', 6, { d: [3, 4] }), twice('Slanted hook', 'Impact', '#ffe11f', '#17181f', 5, '#17181f', 7, { w: 172, d: [3, 3] }), twice('Soft caption', 'Segoe UI Semibold', '#ffffff', '#3b3d47', 4, '#3b3d47', 5),
  ]],
  ['Bubble and sweet', [
    twice('Bubblegum', 'Segoe UI Black', grad(0, '#ffb3dc', '#ff5fb4@48', '#ff3a9e@52', '#ff8fcb'), '#ffffff', 5, '#ff3a9e', 10), twice('Blueberry', 'Segoe UI Black', grad(0, '#a9dcff', '#4aa3ff@48', '#2478f0@52', '#7cc4ff'), '#ffffff', 5, '#1f5fd0', 10), twice('Grape soda', 'Arial Black', grad(0, '#e2c4ff', '#a566ff@48', '#8338ec@52', '#c79bff'), '#ffffff', 5, '#5a1fb0', 10), twice('Orange pop', 'Arial Black', grad(0, '#ffd9a0', '#ff9a2f@48', '#ff7a0f@52', '#ffbe6b'), '#ffffff', 5, '#d9480f', 10),
    twice('Balloon', 'Comic Sans MS', grad(0, '#ffb0a8', '#ff4f4f@50', '#e2231a'), '#ffffff', 5, '#a8101a', 9, { b: 1, w: 160 }), twice('Marshmallow', 'Segoe UI Black', '#ffffff', '#ffb3d1', 6, '#ff7fae', 11), twice('Jelly', 'Trebuchet MS', grad(0, '#fff3a0', '#ffd21f@50', '#ffae00'), '#ff7a3c', 4, '#ffffff', 9, { b: 1, w: 158, dark: 1 }), twice('Sprinkles', 'Comic Sans MS', grad(90, '#ff5fa2', '#ffc53d', '#29b8ff', '#a24bff'), '#ffffff', 5, '#4a1f6b', 9, { b: 1 }),
    twice('Peachy', 'Segoe Print', '#ff8f6b', '#fff3ea', 6, '#ffbfa3', 11, { b: 1 }), twice('Cupcake', 'MV Boli', '#ff6fae', '#fff6d9', 5, '#8a4b3a', 9, { b: 1 }), twice('Cloud nine', 'Segoe UI Black', '#6fc3ff', '#ffffff', 7, '#bfe3ff', 13, { w: 157 }), twice('Lollipop', 'Arial Black', grad(45, '#ff3f6b', '#ffffff@50', '#ff3f6b'), '#ffffff', 4, '#c4163f', 9),
  ]],
  ['Glitch and shift', [
    shift('Glitch', 'Arial Black', '#17181f', '#19e3ff', '#ff2f5f'), shift('Glitch light', 'Arial Black', '#ffffff', '#19e3ff', '#ff2f5f', 2, { dark: 1 }), shift('Bad signal', 'Consolas', '#ffffff', '#7a2fff', '#ffe11f', 2.4, { b: 1, dark: 1, v: 1.2 }), shift('3D glasses', 'Impact', '#3b1030', '#ff4f4f', '#2fd0ff', 3),
    shift('Riso print', 'Segoe UI Black', '#2b3a9e', '#ff8f7a', '#ffd23f', 2.2, { v: -1.6 }), shift('Misprint', 'Franklin Gothic Medium', '#17181f', '#ffd23f', '#ff5fa2', 2.4, { v: 1.6 }), shift('Echo', 'Bahnschrift', '#e2401f', '#ffc9ba', '#ff9a80', 3.4, { b: 1 }), shift('Hologram', 'Trebuchet MS', grad(90, '#a9f1ff', '#f3c4ff', '#fff3b0'), '#ff7ad9', '#5ad1ff', 1.8, { b: 1, dark: 1 }),
    st('Motion', 'Impact', '#e2401f', { i: 1, y: [['#ffd9cc', 0, -12], ['#ffb8a3', 0, -8], ['#ff8a6b', 0, -4]] }), st('Trail', 'Segoe UI Black', '#ffffff', { l: ['#2f3fd0', 1], y: [['#c4e3ff', 1, 9, 9], ['#8fc0ff', 1, 6, 6], ['#5a8fff', 1, 3, 3]] }), st('Rainbow trail', 'Arial Black', '#ffffff', { l: ['#17181f', 0.8], y: [['#a24bff', 0, 10, 10], ['#29b8ff', 0, 7.5, 7.5], ['#ffd21f', 0, 5, 5], ['#ff4f4f', 0, 2.5, 2.5]] }), st('Seventies', 'Georgia', '#fff1d6', { b: 1, l: ['#7a2f10', 0.8], y: [['#7a2f10', 1, 0, 9], ['#d9622b', 1, 0, 6], ['#f2a541', 1, 0, 3]] }),
  ]],
  ['3D letters', [
    deep('Block red', 'Impact', '#ff5a3c', '#8a1a0a', 5, 5), deep('Block blue', 'Arial Black', '#5aa9ff', '#123a8a', 5, 5), deep('Block gold', 'Impact', grad(0, '#fff3b0', '#ffc53d', '#e08a00'), '#7a4300', 4, 6, 7), deep('Block violet', 'Segoe UI Black', '#c08bff', '#46157f', -5, 5),
    deep('Toy blocks', 'Comic Sans MS', '#ffd23f', '#d9480f', 4, 4, 5, { b: 1, e: ['#ffffff', 5] }), deep('Game title', 'Arial Black', grad(0, '#fff27a', '#ff9f1c'), '#a8201a', 0, 7, 7, { e: ['#17181f', 5] }), deep('Superhero', 'Impact', '#ffe11f', '#c4163f', 5, 4, 6, { w: 172, e: ['#17181f', 4] }), deep('Film title', 'Franklin Gothic Medium', grad(0, '#ffffff', '#b8bdc9'), '#4a4f5e', 3, 6, 6, { b: 1, w: 164 }),
    deep('Ice block', 'Arial Black', grad(0, '#ffffff', '#bfe9ff'), '#4a9ccc', 4, 5, 6), deep('Brick', 'Segoe UI Black', '#d9622b', '#5e2410', 6, 3, 6), deep('Pop box', 'Segoe UI Black', '#ff5fa2', '#17181f', 5, 5, 6, { l: ['#17181f', 1] }), deep('Paper cut', 'Georgia', '#fff6e8', '#c9a98a', 2.5, 3, 4, { b: 1 }),
  ]],
  ['Retro and film', [
    twice('Diner', 'Segoe Script', '#fff6e8', '#e2231a', 5, '#1f6f78', 10, { b: 1 }), twice('Drive in', 'Impact', '#ffd23f', '#1f6f78', 5, '#fff1d6', 9, { w: 172, dark: 1 }), st('Synthwave', 'Arial Black', grad(0, '#19e3ff', '#7a5cff@48', '#ff2fb3@54', '#ffb14a'), { dark: 1, y: [['#ff2fb3', 6, 0, 0, 0.25], ['#ffffff', 2.4]] }), twice('Arcade cabinet', 'Consolas', grad(0, '#ffe11f', '#ff7a0f'), '#a8101a', 4, '#2b1055', 9, { b: 1 }),
    twice('Comic cover', 'Impact', grad(0, '#ffe11f', '#ff5a1f'), '#ffffff', 4, '#17181f', 9, { w: 164, d: [4, 4] }), st('Disco', 'Segoe UI Black', grad(90, '#ff5fa2', '#ffc53d', '#29b8ff', '#a24bff', '#ff5fa2'), { dark: 1, y: [['#ffc53d', 8, 0, 0, 0.2], ['#ffffff', 4]] }), twice('Varsity club', 'Constantia', '#ffffff', '#1f3a8a', 5, '#ffc53d', 9, { b: 1 }), twice('Postcard', 'Impact', grad(0, '#8fd6ff', '#ffe8b0@55', '#e08a3c'), '#ffffff', 4, '#c4163f', 8, { w: 156 }),
    st('Typewriter', 'Courier New', '#2b2d3a', { b: 1, y: [['#c9ccd6', 0, 0.9, 0.7]] }), twice('Label maker', 'Consolas', '#ffffff', '#c4163f', 9, '#c4163f', 13, { b: 1 }), twice('Stamp', 'Constantia', '#c4163f', '#fff6e8', 4, '#c4163f', 7, { b: 1 }), st('Royal', 'Palatino Linotype', grad(0, '#fff3b0', '#e0a526@45', '#8a5a0a@55', '#ffe48a'), { b: 1, y: [['#3c1a6b', 9], ['#ffe48a', 6], ['#3c1a6b', 4]] }),
  ]],
  // Bolder faces come first; a font every Windows has stands in where they are missing.
  ['Game and action', [
    twice('High roller', 'Showcard Gothic|Impact', grad(0, '#ff8a5c', '#d9280f@49', '#a30f05@51', '#e8461f'), '#ffd23f', 3, '#7a2a00', 7, { dark: 1 }), twice('Street deck', 'Snap ITC|Segoe UI Black', grad(0, '#a8d4ff', '#4d8fe0@50', '#2a62b8'), '#10203f', 4, '#ffa62b', 9, { dark: 1 }), twice('Rebellion', 'Bauhaus 93|Impact', grad(0, '#ff6a3d', '#c4140a@50', '#5e0500'), '#2a0502', 2.5, '#ff3a1f', 5, { dark: 1 }), st('Clan tag', 'Wide Latin|Arial Black', grad(0, '#ffffff', '#c9ced8@46', '#5c1a14@52', '#e0573f'), { dark: 1, l: ['#eef0f4', 0.7], y: [['#ff5a3c', 7, 0, 0, 0.22]] }),
    st('Toxic', 'Bauhaus 93|Arial Black', '#07210f', { dark: 1, l: ['#4dff7a', 0.9], y: [['#1fff5a', 13, 0, 0, 0.14], ['#1fff5a', 7, 0, 0, 0.24], ['#0b5c25', 3]] }), st('Space crew', 'Bahnschrift', grad(0, '#e6ffd9', '#5fe07f'), { b: 1, dark: 1, w: 159, y: [['#3a1f8a', 8, 0, 0, 0.7], ['#5fe07f', 3.4, 0, 0, 0.5]] }), deep('Boss fight', 'Showcard Gothic|Impact', grad(0, '#ffe11f', '#ff7a1f@55', '#d7261e'), '#3b0a45', 3, 6, 7, { e: ['#17181f', 5], w: 164 }), deep('Pixel hall', 'Stencil|Impact', '#ffe11f', '#c4163f', 4, 4, 5, { e: ['#1f3fd0', 5] }),
    twice('Fire blade', 'Matura MT Script Capitals|Segoe Script', grad(0, '#fff27a', '#ff7a1f@55', '#c4140a'), '#17181f', 4, '#ff5a1f', 7), twice('Emerald beast', 'Algerian|Constantia', grad(0, '#c8ff8a', '#3fae3a@52', '#0f5c22'), '#0a2b12', 4, '#a8e05a', 6.5, { d: [2, 3] }), twice('Crimson beast', 'Algerian|Constantia', grad(0, '#ff9a5c', '#d7261e@52', '#6b0a0a'), '#1a0505', 4, '#ff8a3c', 6.5, { dark: 1 }), st('Iron warrior', 'Castellar|Palatino Linotype', grad(0, '#ffffff', '#8d95a3@50', '#3c424d@54', '#c9ced8'), { b: 1, dark: 1, l: ['#dfe3ea', 0.6], s: [2, 2, '#000000', 0.6] }),
  ]],
  ['Sweet shop', [
    twice('Candy floss', 'Snap ITC|Segoe UI Black', grad(0, '#ffc9f0', '#ff6fd8@55', '#e23fb8'), '#5a189a', 6, '#c9a0f0', 9, { d: [2, 3] }), twice('Sour apple', 'Segoe UI Black', grad(0, '#e3ffb0', '#8fdc3a@48', '#5fb81f@52', '#b8f07a'), '#ffffff', 4, '#4a9a14', 7), twice('Cherry pop', 'Cooper Black|Segoe UI Black', grad(0, '#ff9aa8', '#e2183f@48', '#b00a2c@52', '#f0506f'), '#ffffff', 4, '#a30a2a', 7), twice('Cookie jar', 'Cooper Black|Segoe UI Black', grad(0, '#ffe0a8', '#d9943a'), '#6b3a14', 5, '#f7e3c0', 9, { d: [1, 3] }),
    twice('Honey pops', 'Jokerman|Comic Sans MS', '#3a1f0a', '#ffb52b', 7, '#ff8a00', 10), st('Orange fizz', 'Cooper Black|Segoe UI Black', grad(0, '#ffc266', '#ff8a14@48', '#f06a00@52', '#ff9f3a'), { l: ['#ffffff', 0.8], s: [1.5, 2.5, '#b34a00', 0.45] }), twice('Berry burst', 'Bernard MT Condensed|Impact', grad(0, '#ff7fb0', '#7a1f8a@55', '#1f2f8a'), '#14143a', 3.5, '#b8c9ff', 7), twice('Chocolate box', 'Brush Script MT|Segoe Script', '#c98a4b', '#4a2410', 5, '#f3dcc0', 8, { d: [1, 2] }),
    twice('Sugar rush', 'Showcard Gothic|Impact', '#ffffff', '#ff4fa3', 6, '#ffb8dc', 12), twice('Baby shower', 'Kristen ITC|Comic Sans MS', grad(0, '#d4ecff', '#8fc4f2'), '#ffffff', 4, '#5a93c9', 6.5, { b: 1 }), twice('Fluffy cloud', 'Forte|Segoe Print', '#ffffff', '#8fd0ff', 6, '#dff1ff', 13), twice('Gummy bear', 'Ravie|Arial Black', grad(45, '#ff5f7a', '#ffc53d@35', '#5fdc8a@65', '#4aa3ff'), '#ffffff', 5, '#6a3fd0', 9),
  ]],
  ['Big day', [
    twice('Merry and bright', 'Cooper Black|Constantia', grad(0, '#ff6a5c', '#d7141f@55', '#9a0a16'), '#ffffff', 4.5, '#0f6b3a', 9, { b: 1 }), st('Snowfall', 'Segoe Script', '#ffffff', { dark: 1, l: ['#bfe3ff', 0.7], y: [['#6fb8ff', 9, 0, 0, 0.2], ['#a8d8ff', 4, 0, 0, 0.4]] }), twice('Frosted', 'Castellar|Palatino Linotype', grad(0, '#ffffff', '#cfefff@50', '#8accf0'), '#2f7fb8', 3, '#d9f3ff', 7, { b: 1 }), st('Ramadan night', 'Gabriola', grad(0, '#fff6d0', '#e8c25a@50', '#b8862a'), { b: 1, dark: 1, y: [['#ffd76a', 6, 0, 0, 0.16], ['#5c3f0a', 1.6]] }),
    twice('Happy Easter', 'Curlz MT|Segoe Print', '#ffe65c', '#5fa83a', 5, '#ffffff', 9, { b: 1 }), twice('Haunted', 'Chiller|Ink Free', grad(0, '#ffb14a', '#e2510a'), '#17081f', 5, '#7a2fc0', 9, { b: 1, dark: 1 }), st('Vampire', 'Old English Text MT|Palatino Linotype', grad(0, '#ff8a7a', '#f0202c@55', '#a30a14'), { dark: 1, y: [['#ff1f2f', 10, 0, 0, 0.16], ['#ff1f2f', 5, 0, 0, 0.3]] }), twice('Harvest', 'Constantia', grad(0, '#ffcf6a', '#d9701f@60', '#9a3a0f'), '#4a1c08', 3.5, '#ffe9b8', 7, { b: 1 }),
    deep('Birthday bash', 'Showcard Gothic|Comic Sans MS', grad(0, '#fff27a', '#ffc21f'), '#d7261e', 3, 5, 6, { e: ['#ffffff', 5], w: 164 }), twice('Mardi Gras', 'Broadway|Constantia', grad(90, '#7a2fb8', '#1f9a4f@50', '#e0a526'), '#ffffff', 3, '#5a1f8a', 6), twice('For Mum', 'Vladimir Script|Segoe Script', '#e2407f', '#ffffff', 4, '#ffb8d1', 9, { b: 1 }), st('New year gold', 'Broadway|Georgia', grad(0, '#fffbe0', '#e8b83a@46', '#9a6a0f@54', '#ffe48a'), { b: 1, dark: 1, l: ['#5c3f0a', 0.6], y: [['#ffd23f', 8, 0, 0, 0.18]] }),
  ]],
  ['Sport and shop', [
    twice('Champion', 'Arial Black', grad(0, '#fff3b0', '#e8b820@48', '#a86f10@52', '#ffe07a'), '#17181f', 4, '#e8b820', 7), twice('Home team', 'Stencil|Impact', '#ffffff', '#1f3a8a', 5, '#d7261e', 9), twice('Super fit', 'Arial Black', grad(0, '#4a5560', '#9fb0a4@50', '#2b3a33'), '#ffffff', 4, '#7fae8f', 7), st('Speedway', 'Magneto|Impact', grad(0, '#ff7a5c', '#d7141f@50', '#8a0a14'), { b: 1, l: ['#ffffff', 0.8], y: [['#17181f', 6, 2, 2], ['#17181f', 6]] }),
    st('Express', 'Magneto|Trebuchet MS', '#e2231a', { b: 1, y: [['#ffd0c4', 0, -12], ['#ff9a86', 0, -8], ['#f0614a', 0, -4]] }), twice('Vintage racing', 'Magneto|Segoe Script', '#1f2f5c', '#ffffff', 4, '#b8a06a', 7, { b: 1 }), deep('Super deal', 'Arial Black', '#ff3a2f', '#7a0a05', -3, 4, 5, { e: ['#ffffff', 5], w: 172 }), deep('Jackpot', 'Showcard Gothic|Impact', grad(0, '#fff27a', '#ff8a1f'), '#b3141f', 0, 6, 6, { e: ['#ffffff', 6] }),
    twice('Price drop', 'Haettenschweiler|Impact', '#ffffff', '#e2231a', 7, '#ffe11f', 12, { w: 172 }), st('Fresh market', 'Cooper Black|Segoe UI Black', grad(0, '#8fdc3a', '#2f9a2f'), { l: ['#ffffff', 0.7], s: [1.5, 2, '#17421a', 0.45] }), twice('Workshop', 'Playbill|Rockwell|Constantia', '#f3e6cc', '#5c3a1c', 5, '#c99a5c', 8, { b: 1 }), twice('Groovy', 'Bauhaus 93|Segoe UI Black', grad(0, '#ffb14a', '#e2518a@50', '#6a3fd0'), '#fff1d6', 5, '#1f8a86', 10, { w: 157 }),
  ]],
  ['Hand and script', [
    st('Signature', 'Segoe Script', '#17181f'), st('Love note', 'Segoe Script', '#d3114f', { b: 1, w: 157 }), st('Chalk', 'Segoe Print', '#6c7280', { b: 1 }), st('Marker', 'Ink Free', '#2f5fd0', { b: 1 }), st('Elegant', 'Gabriola', '#8a5a0a'), st('Party', 'MV Boli', grad(90, '#ff5fa2', '#ff9f1c', '#43aa5b', '#2f80ed'), { b: 1, w: 156 }),
    st('Scrapbook', 'Segoe Print', '#ffffff', { b: 1, l: ['#1a9e8f', 1.4], s: [2, 2, '#b8f5dd'] }), st('Fairy tale', 'Gabriola', grad(0, '#b05cff', '#4a1f8a'), { b: 1, w: 144 }),
  ]],
];
/** A WordArt object part (no position) in a style, with line and shadow sized for a box `h` points high. */
export function styled(s, text, h) { const k = h / 60, c = (v) => JSON.parse(JSON.stringify(v)); return { type: 'wordart', shape: s.shape, fill: c(s.fill), line: s.line && { color: s.line.color, w: Math.max(0.4, s.line.w * 1.5 * k) }, shadow: s.shadow ? { ...s.shadow, x: s.shadow.x * k, y: s.shadow.y * k } : undefined, wordArt: { text, font: s.font, bold: s.bold, italic: s.italic, ...(s.layers && { layers: s.layers.map(([color, w = 0, x = 0, y = 0, alpha = 1]) => ({ color, w: w / 60, x: x / 60, y: y / 60, alpha })) }) } }; }
export const styleBy = (name) => STYLES.flatMap(([, l]) => l).find((s) => s.name === name);
/** Round shapes need a taller box than straight ones. */
export const styleBox = (shape, w) => ({ w, h: w * ([146, 150].includes(shape) ? 1 : [144, 145, 148, 149].includes(shape) ? 0.8 : 0.24) });
