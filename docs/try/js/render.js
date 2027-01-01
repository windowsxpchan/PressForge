/* Draws pages as DOM with inline styles only, so screen, print, SVG and PNG share one renderer. SPDX-License-Identifier: AGPL-3.0-only */
import { shapePath } from './shapes.js';
import { warped, fitted, artLayers } from './wordart.js';
import { altOf } from './alt.js';
import { tableLines, framesOf, clone, allPages, bounds } from './model.js';

const NS = 'http://www.w3.org/2000/svg';
let ids = 0, see = null;
/** Draws with every colour changed by `by`, which gets and gives "#rrggbb". */
export function through(by, draw) { const was = see; see = by; try { return draw(); } finally { see = was; } }
const tint = (v) => (typeof v === 'string' ? v.replace(/(?<!url\(["']?)#([0-9a-f]{6})([0-9a-f]{2})?(?![0-9a-z_-])/gi, (_, c, a = '') => see('#' + c.toLowerCase()) + a) : v);
const S = (tag, attrs = {}, parent) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) if (v !== null && v !== undefined) e.setAttribute(k, see && /color|fill|stroke|style|filter/.test(k) ? tint(v) : v); parent?.append(e); return e; };
const css = (e, o) => { for (const [k, v] of Object.entries(o)) if (v !== null && v !== undefined && v !== '') e.style.setProperty(k, see && /color|background|stroke|shadow|filter|border/.test(k) ? tint(v) : v); return e; };
const rgba = (hex, a = 1) => (a >= 1 ? hex : hex + Math.round(Math.max(0, a) * 255).toString(16).padStart(2, '0'));

// ---- text ------------------------------------------------------------------------------------
const FALLBACK = ', "Segoe UI", Arial, sans-serif';
export function runStyle(r) {
  const deco = [r.u && 'underline', r.strike && 'line-through'].filter(Boolean).join(' ');
  return {
    'font-family': `"${String(r.font).replace(/["\\;]/g, '')}"${FALLBACK}`, 'font-size': (r.sup ? r.size * 0.62 : r.size) + 'px', color: r.color, 'font-weight': r.b ? '700' : '400', 'font-style': r.i ? 'italic' : 'normal',
    'text-decoration': deco || null, 'vertical-align': r.sup ? (r.sup > 0 ? 'super' : 'sub') : null, 'font-variant-caps': r.smallCaps ? 'small-caps' : null, 'text-transform': r.caps ? 'uppercase' : null,
    'text-shadow': r.shadow ? '0.06em 0.06em 0 rgba(0,0,0,.35)' : null, '-webkit-text-stroke': r.outline ? '0.03em ' + r.color : null, '-webkit-text-fill-color': r.outline ? 'transparent' : null,
    'background-color': r.highlight ?? null, 'letter-spacing': r.spacing ? r.spacing + 'px' : null,
  };
}
const roman = (n) => [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']].reduce((s, [v, r]) => { while (n >= v) { s += r; n -= v; } return s; }, '');
const WRAP = { ')': (s) => s + ')', '()': (s) => '(' + s + ')', '': (s) => s };
const marker = (list, i) => (list.bullet ? (/[\uf000-\uf0ff\u00b7]/.test(list.bullet) ? '•' : list.bullet) : (WRAP[list.wrap] ?? ((s) => s + '.'))({ 1: roman(i), 2: roman(i).toLowerCase(), 3: String.fromCharCode(64 + ((i - 1) % 26) + 1), 4: String.fromCharCode(96 + ((i - 1) % 26) + 1) }[list.num] ?? String(i)));

/** Paragraphs as block elements. data-r / data-p carry the model so edits can be read back. */
export function renderParas(paras, host, { edit = false } = {}) {
  let num = 0;
  for (const p of paras) {
    const d = document.createElement('div'), big = Math.max(...p.runs.map((r) => r.size)), left = (p.left ?? 0) + (p.list && !p.left ? big * 1.5 : 0);
    { const { 'text-decoration': _, 'vertical-align': _v, 'background-color': _b, ...strut } = runStyle({ ...p.runs[0], sup: 0 }); css(d, strut); }
    css(d, {
      'text-align': p.align, 'margin-top': (p.before ?? 0) + 'px', 'margin-bottom': (p.after ?? 0) + 'px', 'margin-left': left ? left + 'px' : null, 'margin-right': p.right ? p.right + 'px' : null, position: 'relative',
      'text-indent': p.first && !p.list ? p.first + 'px' : null, 'line-height': p.leading?.pt ? p.leading.pt + 'px' : p.leading?.sp && Math.abs(p.leading.sp - 1) > 0.02 ? String(Math.round(p.leading.sp * 120) / 100) : 'normal',
      'white-space': 'pre-wrap', 'overflow-wrap': 'break-word', 'tab-size': p.tabs?.length ? p.tabs[0] + 'px' : '36px',
    });
    if (edit) { const { runs, ...rest } = p; d.dataset.p = JSON.stringify(rest); }
    if (p.list) {
      num = p.list.bullet ? 0 : p.list.at ?? (num ? num + 1 : p.list.start || 1);
      const b = document.createElement('span'), { 'text-decoration': _, ...st } = runStyle(p.runs[0]);
      css(b, { ...st, position: 'absolute', left: -(p.list.gap ?? big * 1.5) + 'px', width: (p.list.gap ?? big * 1.5) * 0.87 + 'px', 'white-space': 'nowrap', 'text-align': 'left', 'text-indent': '0', ...(p.list.color && { color: p.list.color }), ...(p.list.size && { 'font-size': p.runs[0].size * p.list.size + 'px' }) });
      b.textContent = marker(p.list, num); b.contentEditable = 'false'; b.dataset.skip = '1'; d.append(b);
    } else num = 0;
    p.runs.forEach((r, i) => {
      if (!r.t && p.runs.length > 1) return;
      const s = document.createElement(r.link && !edit ? 'a' : 'span');
      if (r.link && !edit && /^(https?:|mailto:)/i.test(r.link)) s.setAttribute('href', r.link);
      css(s, runStyle(r)); if (r.scale) css(s, { 'letter-spacing': (r.scale / 100 - 1) * r.size * 0.5 + 'px' });
      if (edit) { const { t, ...rest } = r; s.dataset.r = JSON.stringify(rest); }
      if (p.dropLines > 1 && i === 0 && !edit && r.t) {
        const k = Math.max(1, p.dropLetters ?? 1), c = document.createElement('span');
        c.textContent = r.t.slice(0, k); css(c, { float: 'left', 'font-size': r.size * 1.18 * p.dropLines + 'px', 'line-height': '0.8', 'padding-right': r.size * 0.2 + 'px', 'padding-top': r.size * 0.12 + 'px' });
        s.append(c, r.t.slice(k));
      } else s.textContent = r.t;
      if (!r.t) s.append(document.createElement('br'));
      else if (i === p.runs.length - 1 && r.t.endsWith('\n')) s.append(document.createElement('br'));
      d.append(s);
    });
    host.append(d);
  }
}

// ---- linked frames ---------------------------------------------------------------------------
let bench;
const measureHost = (w) => { if (!bench) { bench = document.createElement('div'); bench.style.cssText = 'position:absolute;left:-99999px;top:0;visibility:hidden;contain:layout'; document.body.append(bench); } bench.textContent = ''; bench.style.width = w + 'px'; return bench; };
export function textHeight(paras, w) { const h = measureHost(w); renderParas(paras, h); return h.scrollHeight; }

/** Splits paragraphs where they no longer fit into w x h. The second half of a cut paragraph is marked `cont`. */
export function splitAt(paras, w, h, holes = []) {
  const host = measureHost(w); addHoles(host, holes, w, h); renderParas(paras, host);
  const top = host.getBoundingClientRect().top, divs = [...host.children].filter((d) => !d.dataset.skip);
  const at = divs.findIndex((d) => d.getBoundingClientRect().bottom - top > h + 0.5);
  if (at < 0) return [paras, []];
  const nodes = [], tw = document.createTreeWalker(divs[at], NodeFilter.SHOW_TEXT, (n) => (n.parentElement.closest('[data-skip]') ? 2 : 1)); while (tw.nextNode()) nodes.push(tw.currentNode);
  const total = nodes.reduce((n, x) => n + x.length, 0), range = document.createRange();
  const over = (i) => { for (const x of nodes) { if (i < x.length) { range.setStart(x, i); range.setEnd(x, i + 1); const r = range.getClientRects(); return r.length ? r[r.length - 1].bottom - top > h + 0.5 : false; } i -= x.length; } return true; };
  let lo = 0, hi = total; while (lo < hi) { const m = (lo + hi) >> 1; if (over(m)) hi = m; else lo = m + 1; }
  if (lo <= 0) return at ? [paras.slice(0, at), paras.slice(at)] : [[], paras];
  const [a, b] = cutPara(paras[at], lo);
  return [[...paras.slice(0, at), a], [{ ...b, cont: true, before: 0, first: 0, dropLines: 0 }, ...paras.slice(at + 1)]];
}
export function cutPara(p, at) {
  const a = [], b = [];
  for (const r of p.runs) { const l = r.t.length; if (at >= l) a.push(r); else if (at <= 0) b.push(r); else { a.push({ ...r, t: r.t.slice(0, at) }); b.push({ ...r, t: r.t.slice(at) }); } at -= l; }
  if (!a.length) a.push({ ...p.runs[0], t: '' }); if (!b.length) b.push({ ...p.runs.at(-1), t: '' });
  return [{ ...p, runs: a }, { ...p, runs: b }];
}
const inner = (o) => { const i = o.inset ?? [3, 3, 3, 3], c = o.columns ?? 1, g = o.gap ?? 12; return { w: Math.max(1, (o.w - i[0] - i[2] - g * (c - 1)) / c), h: Math.max(1, o.h - i[1] - i[3]) * c }; };
const flowCache = new Map();
/** Which part of its story an object shows. Unlinked text shows everything. */
export function partOf(doc, o) {
  const st = doc.stories[o.story]; if (!st) return [];
  if (o.frame === undefined) return st.paras;
  const frames = framesOf(doc, o.story); if (frames.length < 2) return st.paras;
  const key = JSON.stringify([st.paras, frames.map((f) => [f.id, inner(f), holesFor(doc, f)])]);
  let parts = flowCache.get(o.story);
  if (parts?.key !== key) {
    parts = { key, map: new Map() }; let rest = st.paras;
    frames.forEach((f, i) => { const { w, h } = inner(f); if (i === frames.length - 1 || !rest.length) { parts.map.set(f.id, rest); rest = []; return; } const [a, b] = splitAt(rest, w, h, holesFor(doc, f)); parts.map.set(f.id, a); rest = b; });
    flowCache.set(o.story, parts);
  }
  return parts.map.get(o.id) ?? [];
}

// ---- text wrapping ---------------------------------------------------------------------------
/** Areas of a text frame covered by later objects that text should flow around, in the frame's inner space. */
export function holesFor(doc, o) {
  if (o.rot || o.columns > 1 || (o.type !== 'text' && o.type !== 'shape')) return [];
  for (const p of allPages(doc)) {
    const at = p.objects.indexOf(o); if (at < 0) continue;
    const i = o.inset ?? [3, 3, 3, 3], w = o.w - i[0] - i[2], h = o.h - i[1] - i[3], m = 3, out = [];
    for (const x of p.objects.slice(at + 1)) {
      if (x.wrap !== 'square' || x.hidden) continue;
      const b = bounds(x), l = b.x - o.x - i[0] - m, t = b.y - o.y - i[1] - m, r = l + b.w + 2 * m, z = t + b.h + 2 * m;
      if (b.x + b.w <= o.x + 1 || b.x >= o.x + o.w - 1 || b.y + b.h <= o.y + 1 || b.y >= o.y + o.h - 1) continue; // side by side, not on top
      if (r > 1 && l < w - 1 && z > 1 && t < h - 1) out.push([Math.max(0, l), Math.max(0, t), Math.min(w, r), Math.min(h, z)].map((v) => Math.round(v * 10) / 10));
    }
    return out;
  }
  return [];
}
/** Two full-height floats whose shapes are the holes; each hole pushes text towards its wider side. */
export function addHoles(host, holes, w, h) {
  if (!holes.length) return;
  const sides = { left: [], right: [] }; let lw = 0, rw = 0;
  for (const [l, t, r, b] of holes) {
    if (Math.max(l, w - r) < 24) { sides.left.push([0, t, w, b]); lw = w; }
    else if (w - r >= l) { sides.left.push([0, t, r, b]); lw = Math.max(lw, r); } else { sides.right.push([w - l, t, 0, b, l]); rw = Math.max(rw, w - l); }
  }
  if (lw + rw > w) { if (lw >= rw) rw = Math.max(0, w - lw); else lw = Math.max(0, w - rw); }
  const add = (side, fw, list) => {
    if (!fw || !list.length) return;
    list.sort((a, b) => a[1] - b[1]);
    const near = side === 'left' ? 0 : fw, pts = [[near, 0]];
    for (const q of list) { const far = side === 'left' ? q[2] : fw - q[0]; pts.push([near, q[1]], [far, q[1]], [far, q[3]], [near, q[3]]); }
    pts.push([near, h]);
    const f = document.createElement('div'); f.dataset.skip = '1'; f.contentEditable = 'false';
    css(f, { float: side, width: fw + 'px', height: h + 'px', 'shape-outside': `polygon(${pts.map((p) => p[0] + 'px ' + p[1] + 'px').join(',')})`, 'pointer-events': 'none' }); host.prepend(f);
  };
  add('left', lw, sides.left); add('right', rw, sides.right);
}

// ---- shapes ----------------------------------------------------------------------------------
function paint(svg, fill, w, h, urls) {
  if (!fill) return 'none';
  if (fill.type === 'solid') return rgba(fill.color, fill.alpha ?? 1);
  const id = 'pf' + ++ids, defs = S('defs', {}, svg);
  if (fill.type === 'gradient') {
    let g;
    if (fill.kind === 'radial') g = S('radialGradient', { id, cx: fill.cx ?? 0.5, cy: fill.cy ?? 0.5, r: fill.r ?? 0.75 }, defs);
    else { const a = ((fill.angle ?? 0) * Math.PI) / 180, z = (fill.span ?? 1) / 2, x = Math.sin(a) * z, y = Math.cos(a) * z; g = S('linearGradient', { id, x1: 0.5 - x, y1: 0.5 - y, x2: 0.5 + x, y2: 0.5 + y }, defs); }
    for (const s of fill.stops) S('stop', { offset: s.p + '%', 'stop-color': s.color, 'stop-opacity': s.alpha ?? 1 }, g);
    return `url(#${id})`;
  }
  const url = urls(fill.img); if (!url) return 'none';
  const size = fill.pattern ? 6 : fill.tile ? 72 : 0, p = S('pattern', { id, patternUnits: 'userSpaceOnUse', width: fill.tw ?? (size || w || 1), height: fill.th ?? (size || h || 1) }, defs);
  const im = S('image', { href: url, width: fill.tw ?? (size || w), height: fill.th ?? (size || h), preserveAspectRatio: fill.tw ? 'none' : fill.tile ? 'xMidYMid' : 'none' }, p); if (fill.pattern) im.style.imageRendering = 'pixelated';
  return `url(#${id})`;
}
function arrow(svg, a, color, start) {
  const id = 'pf' + ++ids, k = 2 + (a.w ?? 1), l = 2 + (a.l ?? 1);
  const m = S('marker', { id, viewBox: '0 0 10 10', refX: a.type === 'oval' || a.type === 'diamond' ? 5 : 9, refY: 5, markerWidth: l, markerHeight: k, orient: start ? 'auto-start-reverse' : 'auto', preserveAspectRatio: 'none' }, S('defs', {}, svg));
  const d = { triangle: 'M0 0L10 5L0 10Z', stealth: 'M0 0L10 5L0 10L3 5Z', diamond: 'M0 5L5 0L10 5L5 10Z', open: 'M1 1L9 5L1 9' }[a.type];
  if (d) S('path', { d, fill: a.type === 'open' ? 'none' : color, stroke: a.type === 'open' ? color : 'none', 'stroke-width': 1.5 }, m); else S('circle', { cx: 5, cy: 5, r: 5, fill: color }, m);
  return `url(#${id})`;
}
const strokeOf = (svg, l) => (l ? { stroke: rgba(l.color, l.alpha ?? 1), 'stroke-width': Math.max(0.25, l.w), ...(l.cap && { 'stroke-linecap': l.cap }), ...(l.join && { 'stroke-linejoin': l.join }), 'stroke-dasharray': l.dash ? l.dash.map((d) => d * l.w).join(' ') : null, 'marker-start': l.start ? arrow(svg, l.start, l.color, true) : null, 'marker-end': l.end ? arrow(svg, l.end, l.color) : null } : { stroke: 'none' });

const shadowOf = (s) => `drop-shadow(${s.x}px ${s.y}px ${s.blur ?? 0}px ${rgba(s.color, s.alpha ?? 1)})`;
function drawShape(o, host, urls) {
  const geo = shapePath(o.type === 'image' || o.shape !== undefined ? o.shape ?? 1 : 1, o.adj, o.custom, o.w, o.h);
  if (!o.fill && !o.line && !o.sides && !o.art && o.type !== 'image') return geo;
  const svg = S('svg', { width: Math.max(o.w, 1), height: Math.max(o.h, 1) }); // a flat line in a picture without height would be left out of PDFs
  svg.style.cssText = 'position:absolute;left:0;top:0;overflow:visible' + (o.flipH || o.flipV ? `;transform-origin:${o.w / 2}px ${o.h / 2}px;transform:scale(${o.flipH ? -1 : 1},${o.flipV ? -1 : 1})` : '');
  const parts = geo.d.split('\n').filter(Boolean), fill = geo.open ? 'none' : paint(svg, o.fill, o.w, o.h, urls);
  if (fill !== 'none') parts.forEach((d) => S('path', { d, fill, 'fill-rule': o.solid ? 'nonzero' : 'evenodd' }, svg));
  if (o.type === 'image') {
    const url = urls(o.img), [t, b, l, r] = o.crop ?? [0, 0, 0, 0], fw = o.w / Math.max(0.01, 1 - l - r), fh = o.h / Math.max(0.01, 1 - t - b), id = 'pf' + ++ids;
    S('path', { d: parts.join(''), 'clip-rule': 'evenodd' }, S('clipPath', { id }, S('defs', {}, svg)));
    if (url) {
      const im = S('image', { href: url, x: -l * fw, y: -t * fh, width: fw, height: fh, preserveAspectRatio: o.fit === 'cover' ? 'xMidYMid slice' : 'none' }, S('g', { 'clip-path': `url(#${id})` }, svg));
      const f = [o.bright && `brightness(${Math.max(0, 1 + 2 * o.bright)})`, o.contrast !== undefined && `contrast(${o.contrast})`, o.gray && 'grayscale(1)', o.saturate !== undefined && `saturate(${o.saturate})`, o.blur && `blur(${o.blur}px)`].filter(Boolean).join(' ');
      if (o.recolor) {
        const fid = 'pf' + ++ids, c = [1, 3, 5].map((i) => parseInt(o.recolor.slice(i, i + 2), 16) / 255), flt = S('filter', { id: fid, 'color-interpolation-filters': 'sRGB' }, S('defs', {}, svg));
        S('feColorMatrix', { type: 'matrix', values: c.map((v) => [0.2126 * (1 - v), 0.7152 * (1 - v), 0.0722 * (1 - v), 0, v].join(' ')).join(' ') + ' 0 0 0 1 0' }, flt); im.setAttribute('filter', `url(#${fid})`);
      } else if (f) im.style.filter = f;
    } else { S('rect', { width: o.w, height: o.h, fill: '#8882' }, svg); const t2 = S('text', { x: o.w / 2, y: o.h / 2, 'text-anchor': 'middle', 'font-size': 9, fill: '#777' }, svg); t2.textContent = 'Picture'; }
  }
  if (o.art?.tiles.some(Boolean)) drawArt(o, svg, urls);
  else {
    if (o.line) parts.forEach((d) => S('path', { d, fill: 'none', 'stroke-linejoin': 'miter', ...strokeOf(svg, o.line) }, svg));
    o.sides?.forEach((l, i) => l && S('path', { d: [`M0 0H${o.w}`, `M${o.w} 0V${o.h}`, `M${o.w} ${o.h}H0`, `M0 ${o.h}V0`][i], fill: 'none', 'stroke-linecap': 'square', ...strokeOf(svg, l) }, svg));
  }
  if (o.soft) { const id = 'pf' + ++ids, f = S('filter', { id, x: '-10%', y: '-10%', width: '120%', height: '120%', 'color-interpolation-filters': 'sRGB' }, S('defs', {}, svg)), k = Math.min(o.soft, 50) / 2; S('feMorphology', { operator: 'erode', radius: Math.min(k, Math.max(0.1, Math.min(o.w || 1, o.h || 1) / 3)) }, f); S('feGaussianBlur', { stdDeviation: k / 1.6 }, f); const g = S('g', { filter: `url(#${id})` }); g.append(...[...svg.children].filter((x) => x.tagName !== 'defs')); svg.append(g); }
  if (o.shadow) svg.style.filter = shadowOf(o.shadow);
  host.append(svg); return geo;
}
/** Border art: eight pictures, clockwise from the top-left corner. */
function drawArt(o, svg, urls) {
  const s = Math.min(o.art.w, o.w / 2, o.h / 2), put = (i, x, y, w, h) => { const u = o.art.tiles[i] && urls(o.art.tiles[i]); if (u) S('image', { href: u, x, y, width: w, height: h, preserveAspectRatio: 'none' }, svg); };
  put(0, 0, 0, s, s); put(2, o.w - s, 0, s, s); put(4, o.w - s, o.h - s, s, s); put(6, 0, o.h - s, s, s);
  const side = (len, fn) => { const L = len - 2 * s, k = Math.max(0, Math.round(L / s)); if (!k) return; const step = L / k, z = o.art.stretch ? step : s; for (let i = 0; i < k; i++) fn(s + i * step + (step - z) / 2, z); };
  side(o.w, (p, z) => { put(1, p, 0, z, s); put(5, p, o.h - s, z, s); }); side(o.h, (p, z) => { put(3, o.w - s, p, s, z); put(7, 0, p, s, z); });
}
function drawWordArt(o, host, urls) {
  // A see-through outline and fill of one strength are one see-through picture, so the overlap is not drawn twice.
  if (o.veil === undefined && o.line?.alpha < 1 && Math.abs((o.fill?.alpha ?? 1) - o.line.alpha) < 0.01) o = { ...o, veil: o.line.alpha, fill: o.fill && { ...o.fill, alpha: 1 }, line: { ...o.line, alpha: 1 } };
  if (o.wordArt.layers?.length) for (const l of artLayers(o)) drawWordArt(l, host, urls);
  const bent = warped(o.fill?.type === 'image' ? { ...o, fill: o.line ? null : { type: 'solid', color: '#ffffff' } } : o, FALLBACK);
  if (bent) {
    const svg = S('svg', { width: o.w, height: o.h }), p = bent.pad; svg.style.cssText = `position:absolute;left:${o.dx ?? 0}px;top:${o.dy ?? 0}px;overflow:visible;opacity:${o.veil ?? o.line?.alpha ?? 1};transform:scale(${o.flipH ? -1 : 1},${o.flipV ? -1 : 1})`;
    const lay = (b, to) => S('image', { href: b.url, x: -b.pad, y: -b.pad, width: o.w + 2 * b.pad, height: o.h + 2 * b.pad, preserveAspectRatio: 'none' }, to);
    // A picture or pattern shows through the shape of the letters.
    if (o.fill?.type === 'image') { const id = 'pf' + ++ids, all = { x: -p, y: -p, width: o.w + 2 * p, height: o.h + 2 * p }; lay(warped({ ...o, line: null, fill: { type: 'solid', color: '#ffffff' } }, FALLBACK), S('mask', { id, maskUnits: 'userSpaceOnUse', ...all }, svg)); S('rect', { ...all, fill: paint(svg, o.fill, o.w, o.h, urls), mask: `url(#${id})` }, svg); }
    if (o.fill?.type !== 'image' || o.line) lay(bent, svg);
    if (o.shadow) svg.style.filter = shadowOf(o.shadow); host.append(svg); return;
  }
  const w = o.wordArt, svg = S('svg', { width: o.w, height: o.h, viewBox: '0 0 1000 1000', preserveAspectRatio: 'none' });
  svg.style.cssText = `position:absolute;left:${o.dx ?? 0}px;top:${o.dy ?? 0}px;overflow:visible;opacity:${o.veil ?? o.line?.alpha ?? 1};transform:scale(${o.flipH ? -1 : 1},${o.flipV ? -1 : 1})`;
  const fill = !o.fill && o.line ? 'none' : paint(svg, o.fill ?? { type: 'solid', color: '#000000' }, 1000, 1000, urls);
  for (const l of fitted(w, 200, FALLBACK)) { const e = S('text', { transform: `translate(${l.x} ${l.y}) scale(${l.sx} ${l.sy})`, 'font-size': 200, 'xml:space': 'preserve', 'font-family': `"${w.font}"${FALLBACK}`, 'font-weight': w.bold ? 700 : 400, 'font-style': w.italic ? 'italic' : 'normal', fill, stroke: o.line?.color ?? null, 'stroke-width': o.line ? o.line.w : null, 'stroke-linejoin': 'round', 'vector-effect': 'non-scaling-stroke' }, svg); e.textContent = l.t; }
  if (o.shadow) svg.style.filter = shadowOf(o.shadow);
  host.append(svg);
}

export function textBox(o, geo) {
  const box = document.createElement('div'), i = o.inset ?? [3, 3, 3, 3], t = geo?.text && o.type !== 'text' ? geo.text : null;
  css(box, { position: 'absolute', left: (t?.[0] ?? 0) + 'px', top: (t?.[1] ?? 0) + 'px', width: (t ? t[2] - t[0] : o.w) + 'px', height: (t ? t[3] - t[1] : o.h) + 'px', 'box-sizing': 'border-box', padding: `${i[1]}px ${i[2]}px ${i[3]}px ${i[0]}px`, display: 'flex', 'flex-direction': 'column', 'justify-content': { middle: 'center', bottom: 'flex-end' }[o.valign] ?? 'flex-start', overflow: o.auto ? 'visible' : 'hidden' });
  const body = document.createElement('div'); body.dataset.body = '1';
  css(body, { width: '100%', 'flex-shrink': '0', ...(o.columns > 1 && { 'column-count': String(o.columns), 'column-gap': (o.gap ?? 12) + 'px', 'column-fill': 'auto', height: o.h - i[1] - i[3] + 'px' }) });
  box.append(body); return { box, body };
}
export const trackAt = (sizes, i) => sizes.slice(0, i).reduce((a, b) => a + b, 0);
function drawTable(o, host) {
  const own = o.cells.some((c) => c.lines), g = own ? null : o.grid ?? (o.pub ? null : { color: '#8a8c98', w: 0.75 });
  for (const [i, c] of o.cells.entries()) {
    const d = document.createElement('div');
    css(d, { position: 'absolute', left: trackAt(o.cols, c.c) + 'px', top: trackAt(o.rows, c.r) + 'px', width: trackAt(o.cols, c.c + c.cs) - trackAt(o.cols, c.c) + 'px', height: trackAt(o.rows, c.r + c.rs) - trackAt(o.rows, c.r) + 'px', 'box-sizing': 'border-box', padding: c.pad ? `${c.pad[1]}px ${c.pad[2]}px ${c.pad[3]}px ${c.pad[0]}px` : '3px', ...(c.valign && c.valign !== 'top' && { display: 'flex', 'flex-direction': 'column', 'justify-content': c.valign === 'middle' ? 'center' : 'flex-end' }), overflow: 'hidden', background: c.fill ?? null, 'box-shadow': g?.w ? `0 0 0 ${g.w / 2}px ${g.color}, inset 0 0 0 ${g.w / 2}px ${g.color}` : null });
    d.dataset.cell = i; renderParas(c.paras, d); host.append(d);
  }
  if (own) for (const l of tableLines(o)) { const x = trackAt(o.cols, l.c), y = trackAt(o.rows, l.r), k = l.w / 2, e = document.createElement('div'); css(e, { position: 'absolute', left: x - k + 'px', top: y - k + 'px', width: (l.v ? 0 : trackAt(o.cols, l.c2) - x) + l.w + 'px', height: (l.v ? trackAt(o.rows, l.r2) - y : 0) + l.w + 'px', background: l.color, 'pointer-events': 'none' }); host.append(e); }
}

/** Draws an object and gives it its description. In a PDF only the drawing itself can carry one, not the box around it. */
export function renderObject(doc, o, ...rest) {
  const e = drawObject(doc, o, ...rest), alt = altOf(o); if (o.deco) e.setAttribute('aria-hidden', 'true'); if (alt) { const to = [...e.querySelectorAll('svg')].find((s) => !s.hasAttribute('role') && s.childNodes.length) ?? e; to.setAttribute('role', 'img'); to.setAttribute('aria-label', alt); } return e;
}
function drawObject(doc, o, urls, depth = 0) {
  const e = document.createElement('div'); e.dataset.id = o.id;
  css(e, { position: 'absolute', left: o.x + 'px', top: o.y + 'px', width: o.w + 'px', height: o.h + 'px', transform: o.rot ? `rotate(${o.rot}deg)` : null, opacity: o.opacity !== undefined && o.opacity < 1 ? String(o.opacity) : null, display: o.hidden ? 'none' : null });
  if (o.type === 'group') {
    const g = document.createElement('div'); css(g, { position: 'absolute', inset: '0', overflow: o.clip ? 'hidden' : null, transform: o.flipH || o.flipV ? `scale(${o.flipH ? -1 : 1},${o.flipV ? -1 : 1})` : null });
    if (depth < 50) o.children.forEach((c) => g.append(renderObject(doc, c, urls, depth + 1))); e.append(g); return e;
  }
  if (o.type === 'wordart') { drawWordArt(o, e, urls); return e; }
  const geo = drawShape(o, e, urls);
  if (o.type === 'table') drawTable(o, e);
  else if (o.story) { const { box, body } = textBox(o, geo); addHoles(body, holesFor(doc, o), inner(o).w, inner(o).h); const paras = partOf(doc, o); renderParas(paras, body);
    // Letters such as g reach below a tightly spaced line. Show their tails, but not the next line of text.
    if (!o.auto) { const tail = 0.2 * Math.max(0, ...(paras.at(-1)?.runs ?? []).map((r) => r.size ?? 0)); if (tail) css(box, { overflow: 'clip', 'overflow-clip-margin': tail.toFixed(1) + 'px' }); }
    e.append(box); }
  return e;
}

/** A whole page, master included. Infinite canvases have no box of their own. With `bleed`, that much shows beyond the edges too. */
export function renderPage(doc, page, urls, { skipMaster = false, bleed = 0 } = {}) {
  const e = document.createElement('div'), inf = doc.page.infinite;
  css(e, { position: 'relative', width: (inf ? 0 : doc.page.w) + 'px', height: (inf ? 0 : doc.page.h) + 'px', overflow: inf ? 'visible' : bleed ? 'clip' : 'hidden', 'overflow-clip-margin': bleed && !inf ? bleed + 'px' : null, 'text-align': 'left' });
  const master = !skipMaster && doc.masters.find((m) => m.id === page.master), bg = page.bg ?? master?.bg;
  if (!inf) { const b = document.createElement('div'); css(b, { position: 'absolute', inset: '0', background: '#ffffff' }); e.append(b); if (bg) { const c = bleed ? document.createElement('div') : b; if (bleed) { css(c, { position: 'absolute', inset: -bleed + 'px' }); b.append(c); } drawShape({ type: 'shape', shape: 1, fill: bg, w: doc.page.w + 2 * bleed, h: doc.page.h + 2 * bleed }, c, urls); } }
  if (master) { const m = document.createElement('div'); m.dataset.master = '1'; css(m, { position: 'absolute', inset: '0', 'pointer-events': 'none' }); master.objects.forEach((o) => m.append(renderObject(doc, o, urls))); e.append(m); }
  const layer = document.createElement('div'); layer.dataset.layer = '1'; css(layer, { position: 'absolute', left: '0', top: '0' }); page.objects.forEach((o) => layer.append(renderObject(doc, o, urls))); e.append(layer);
  return e;
}
export { clone };
