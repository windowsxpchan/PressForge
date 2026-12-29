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
  const pour = type >= 148 && type <= 151, up = pour ? Math.min(w / 2, h) * 0.5 : thin(Math.min(w / 2, h) * 0.6, PI * Math.sqrt((w * w) / 8 + (h * h) / 2)), ring = pour ? Math.min(w, h) * 0.25 : thin(Math.min(w, h) * 0.3, PI * Math.sqrt((w * w + h * h) / 2));
  if ([144, 148, 147, 151].includes(type)) return arc(PI, 2 * PI, w / 2, h, w / 2, h, up, true);
  if ([145, 149].includes(type)) return arc(PI, 0, w / 2, h, w / 2, 0, up, false);
  if ([146, 150, 142, 143].includes(type)) return arc(PI, 3 * PI, w / 2, h / 2, w / 2, h / 2, ring, true);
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
  const m = lines.map((t) => probe.measureText(t || ' ')), top = Math.max(...m.map((x) => x.actualBoundingBoxAscent)), low = Math.max(...m.map((x) => x.actualBoundingBoxDescent)), wide = Math.max(...m.map((x) => x.width)), rowH = (top + low) * 1.08 || LH, SW = Math.min(4000, Math.max(300, wide)), SH = rowH * lines.length, edge = LH * 0.12;
  const src = (stroke) => { const c = make(SW, SH), g = c.getContext('2d'); g.font = font; g.lineJoin = 'round'; lines.forEach((t, i) => { const l = m[i], a = -l.actualBoundingBoxLeft, full = l.actualBoundingBoxRight - a || 1, sx = (SW - edge) / full; g.setTransform(sx, 0, 0, 1, edge / 2 - a * sx, 0); const y = rowH * i + top + (rowH - top - low) / 2; if (stroke) { g.lineWidth = (stroke / k) * (SH / h); g.strokeText(t, 0, y); } else g.fillText(t, 0, y); }); return c; };
  const at = edges(type, W, H, (max, len) => Math.min(max, (len * rowH) / wide)), bent = (img) => {
    const c = make(W + 2 * pad, H + 2 * pad), g = c.getContext('2d'), n = Math.min(SW, Math.ceil(W * ([146, 150].includes(type) ? 3 : 1.6))), step = SW / n; g.imageSmoothingQuality = 'high';
    for (let i = 0; i < n; i++) { const p = at(i / n), q = at((i + 1) / n), ux = (q[0] + q[2] - p[0] - p[2]) / 2 / step, uy = (q[1] + q[3] - p[1] - p[3]) / 2 / step; g.setTransform(ux, uy, (p[2] - p[0]) / SH, (p[3] - p[1]) / SH, p[0] + pad, p[1] + pad); const s = i * step, over = Math.min(step * 1.7, SW - s); g.drawImage(img, s, 0, over, SH, 0, 0, over, SH); }
    return c;
  };
  const tint = (c, paint) => { const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = paint(g); g.fillRect(0, 0, c.width, c.height); return c; };
  const color = (f) => (g) => {
    if (f.type !== 'gradient') return (f.color ?? '#000000') + alpha(f.alpha); let r; if (f.kind === 'radial') r = g.createRadialGradient(pad + (f.cx ?? 0.5) * W, pad + (f.cy ?? 0.5) * H, 0, pad + (f.cx ?? 0.5) * W, pad + (f.cy ?? 0.5) * H, Math.max(W, H) * 0.75);
    else { const a = ((f.angle ?? 0) * PI) / 180, x = (sin(a) * W) / 2, y = (cos(a) * H) / 2; r = g.createLinearGradient(pad + W / 2 - x, pad + H / 2 - y, pad + W / 2 + x, pad + H / 2 + y); }
    for (const s of f.stops) r.addColorStop(Math.min(1, Math.max(0, s.p / 100)), s.color + alpha(s.alpha)); return r;
  };
  const out = make(W + 2 * pad, H + 2 * pad), g = out.getContext('2d'), f = o.fill ?? (o.line ? null : { type: 'solid', color: '#000000' });
  if (f) g.drawImage(tint(bent(src(0)), color(f)), 0, 0); if (o.line) g.drawImage(tint(bent(src(lw)), () => o.line.color), 0, 0);
  const url = out.toDataURL(); if (cache.size > 160) cache.delete(cache.keys().next().value); cache.set(key, { url, pad }); return { url, pad: pad / k };
}
const alpha = (a = 1) => (a >= 1 ? '' : Math.round(Math.max(0, a) * 255).toString(16).padStart(2, '0'));

/** A tiny outline of a WordArt shape, for the shape picker. */
export function warpIcon(type) { const at = type === 136 ? (t) => [t * 36, 5, t * 36, 15] : edges(type, 36, type === 146 || type === 150 ? 36 : 20, () => 7), a = [], b = []; for (let i = 0; i <= 40; i++) { const p = at(i / 40); a.push(`${p[0].toFixed(1)} ${p[1].toFixed(1)}`); b.unshift(`${p[2].toFixed(1)} ${p[3].toFixed(1)}`); } return `<svg width="38" height="38" viewBox="-2 ${type === 146 || type === 150 ? -2 : -10} 40 40"><path d="M${[...a, ...b].join('L')}Z" fill="var(--shape)" stroke="var(--text2)" stroke-width=".8"/></svg>`; }

// ---- styles ------------------------------------------------------------------------------------
const grad = (angle, ...c) => ({ type: 'gradient', kind: 'linear', angle, stops: c.map((x, i) => { const [col, p] = x.split('@'); return { p: p ? +p : Math.round((i * 100) / (c.length - 1)), color: col, alpha: 1 }; }) });
const flat = (color) => ({ type: 'solid', color, alpha: 1 });
/** name, font, fill, options: l = outline [colour, width], s = shadow [x, y, colour, alpha], w = shape, b, i. Widths suit a box 60 pt high. */
const st = (name, font, fill, o = {}) => ({ name, font, fill: typeof fill === 'string' ? flat(fill) : fill, line: o.l ? { color: o.l[0], w: o.l[1] } : null, shadow: o.s ? { x: o.s[0], y: o.s[1], color: o.s[2], alpha: o.s[3] ?? 1 } : null, shape: o.w ?? 136, bold: !!o.b, italic: !!o.i });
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
  ['Hand and script', [
    st('Signature', 'Segoe Script', '#17181f'), st('Love note', 'Segoe Script', '#d3114f', { b: 1, w: 157 }), st('Chalk', 'Segoe Print', '#6c7280', { b: 1 }), st('Marker', 'Ink Free', '#2f5fd0', { b: 1 }), st('Elegant', 'Gabriola', '#8a5a0a'), st('Party', 'MV Boli', grad(90, '#ff5fa2', '#ff9f1c', '#43aa5b', '#2f80ed'), { b: 1, w: 156 }),
    st('Scrapbook', 'Segoe Print', '#ffffff', { b: 1, l: ['#1a9e8f', 1.4], s: [2, 2, '#b8f5dd'] }), st('Fairy tale', 'Gabriola', grad(0, '#b05cff', '#4a1f8a'), { b: 1, w: 144 }),
  ]],
];
/** A WordArt object part (no position) in a style, with line and shadow sized for a box `h` points high. */
export function styled(s, text, h) { const k = h / 60, c = (v) => JSON.parse(JSON.stringify(v)); return { type: 'wordart', shape: s.shape, fill: c(s.fill), line: s.line && { color: s.line.color, w: Math.max(0.4, s.line.w * 1.5 * k) }, shadow: s.shadow ? { ...s.shadow, x: s.shadow.x * k, y: s.shadow.y * k } : undefined, wordArt: { text, font: s.font, bold: s.bold, italic: s.italic } }; }
export const styleBy = (name) => STYLES.flatMap(([, l]) => l).find((s) => s.name === name);
/** Round shapes need a taller box than straight ones. */
export const styleBox = (shape, w) => ({ w, h: w * ([146, 150].includes(shape) ? 1 : [144, 145, 148, 149].includes(shape) ? 0.5 : 0.24) });
