/* Builds PressForge objects from what both PowerPoint readers find. SPDX-License-Identifier: AGPL-3.0-only */
import { uid, newText } from '../model.js';
import { custom } from '../curves.js';
import { textHeight } from '../render.js';
import { metafileToSvg } from '../pub/metafile.js';
import { inflateRaw } from '../pub/import.js';

const r2 = (v) => Math.round(v * 1000) / 1000, [, probe] = (() => { const c = document.createElement('canvas'); return [c, c.getContext('2d')]; })();
export const DASH = { dash: [4, 3], dot: [1, 3], dashDot: [4, 3, 1, 3], lgDash: [8, 3], lgDashDot: [8, 3, 1, 3], lgDashDotDot: [8, 3, 1, 3, 1, 3], sysDash: [3, 1], sysDot: [1, 1], sysDashDot: [3, 1, 1, 1], sysDashDotDot: [3, 1, 1, 1, 1, 1] };
/** Letters of the picture fonts that people use as bullets, as ordinary signs. */
const SIGNS = { wingdings: { 0xa7: '▪', 0xfc: '✓', 0xd8: '➢', 0x71: '❑', 0x76: '❖', 0x6e: '■', 0x6c: '●', 0x75: '◆', 0xa8: '◻', 0x9f: '•', 0x9e: '·', 0xe0: '→', 0xf0: '⇨', 0xfe: '☑', 0xfb: '✗', 0x6f: '□', 0x70: '❒', 0x72: '❑', 0xab: '★', 0xb2: '✧', 0x46: '☞', 0xa1: '○', 0x77: '⬥', 0xe8: '➔', 0x73: '⬧', 0xa4: '◉' }, 'wingdings 2': { 0x97: '•', 0x96: '•', 0x98: '●', 0xa1: '■', 0xa2: '■', 0xa3: '□', 0xa4: '□', 0x9a: '⬤', 0x50: '✓', 0x52: '☑', 0xaf: '✴', 0xf6: '✶', 0x84: '●', 0x81: '●', 0x9c: '◦', 0xbd: '⬥', 0xbf: '◆' }, 'wingdings 3': { 0x7d: '▶', 0x7e: '▶', 0x84: '◀', 0x70: '▲', 0x71: '▼', 0x75: '▶', 0x5f: '➤', 0x5a: '➤', 0xe2: '➤' }, symbol: { 0xb7: '•', 0xa8: '♦', 0xde: '⇒', 0xae: '→', 0xa7: '♣', 0x2d: '−' }, webdings: { 0x34: '▶', 0x3d: '■', 0x6e: '●', 0x61: '✓', 0x67: '■' } };
export function sign(ch, font) { ch = [...ch][0] ?? '•'; const l = SIGNS[(font ?? '').toLowerCase()], c = ch.codePointAt(0) & 0xff; if (l) return l[c] ?? '•'; return /[\uf000-\uf0ff]/.test(ch) ? SIGNS.wingdings[c] ?? '•' : ch; }

const EXT = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', jpe: 'image/jpeg', gif: 'image/gif', bmp: 'image/bmp', dib: 'image/bmp', svg: 'image/svg+xml', webp: 'image/webp', emf: 'image/emf', wmf: 'image/wmf', tif: 'image/tiff', tiff: 'image/tiff', wdp: 'image/vnd.ms-photo' };
export function kindOf(u8, name = '') {
  const a = (i, ...b) => b.every((v, k) => u8[i + k] === v);
  if (a(0, 0x89, 0x50, 0x4e, 0x47)) return 'image/png'; if (a(0, 0xff, 0xd8)) return 'image/jpeg'; if (a(0, 0x47, 0x49, 0x46)) return 'image/gif'; if (a(0, 0x42, 0x4d)) return 'image/bmp'; if (a(8, 0x57, 0x45, 0x42, 0x50)) return 'image/webp'; if (a(40, 0x20, 0x45, 0x4d, 0x46)) return 'image/emf'; if (a(0, 0xd7, 0xcd, 0xc6, 0x9a) || a(0, 1, 0, 9, 0)) return 'image/wmf'; if (a(0, 0x49, 0x49, 0x2a) || a(0, 0x4d, 0x4d, 0)) return 'image/tiff';
  return EXT[name.split('.').pop().toLowerCase()] ?? '';
}
const toBytes = async (c) => new Uint8Array(await (await new Promise((ok) => c.toBlob(ok, 'image/png'))).arrayBuffer());
const isRect = (d) => !d.path && (d.shape ?? 1) === 1;

export class Maker {
  constructor(doc) { this.doc = doc; this.warnings = new Set(); this.pics = new Map(); this.baked = new Map(); this.imgs = new Map(); }
  warn(t) { this.warnings.add(t); }

  // ---- pictures ----
  /** Adds a picture once. Returns its key, or null when no program part here can show it. */
  async picture(u8, name = '') {
    if (!u8?.length) return null; if (this.pics.has(u8)) return this.pics.get(u8);
    let mime = kindOf(u8, name), data = u8, key = null;
    if (data[0] === 0x1f && data[1] === 0x8b) { data = await inflateRaw(data.subarray(10)); mime = kindOf(data, name.replace(/z$/, 'f')); }
    if (mime === 'image/emf' || mime === 'image/wmf') { const s = metafileToSvg(data, mime); if (s) { data = new TextEncoder().encode(s); mime = 'image/svg+xml'; } else mime = ''; }
    if (/png|jpeg|gif|bmp|webp|svg/.test(mime)) { key = uid('im'); this.doc.images[key] = { mime, data }; } else this.warn('A picture in a format PressForge cannot show was left out.');
    this.pics.set(u8, key); return key;
  }
  async image(key) {
    if (this.imgs.has(key)) return this.imgs.get(key); const p = this.doc.images[key], u = URL.createObjectURL(new Blob([p.data], { type: p.mime })), i = new Image(); i.src = u;
    const out = await i.decode().then(() => i, () => null); this.imgs.set(key, out); return out;
  }
  /** Size in points, as the picture itself asks for. */
  async natural(key) {
    const i = await this.image(key), p = this.doc.images[key]; if (!i) return null; let dpi = 96; const d = p.data;
    if (p.mime === 'image/png') for (let o = 8, n = 0; o + 12 < d.length && n < 12; n++) { const v = new DataView(d.buffer, d.byteOffset + o), l = v.getUint32(0); if (d[o + 4] === 0x70 && d[o + 5] === 0x48 && d[o + 16] === 1) { dpi = v.getUint32(8) * 0.0254; break; } o += l + 12; }
    else if (p.mime === 'image/jpeg' && d[6] === 0x4a && d[13]) dpi = (d[14] * 256 + d[15]) * (d[13] === 2 ? 2.54 : 1);
    if (!(dpi > 10 && dpi < 5000)) dpi = 96; return { w: (i.naturalWidth * 72) / dpi, h: (i.naturalHeight * 72) / dpi };
  }
  /** A copy of a picture with colours changed, see-through, or cut and placed for a box. */
  async bake(key, { duo, alpha = 1, gray, lum, clear, part, w, h } = {}) {
    if (!key) return null; if (!duo && alpha >= 1 && !gray && !lum && !clear && !part) return key;
    const id = JSON.stringify([key, duo, alpha, gray, lum, clear, part, part && r2(w / h)]); if (this.baked.has(id)) return this.baked.get(id);
    const i = await this.image(key); if (!i) return key; const nw = i.naturalWidth || 600, nh = i.naturalHeight || 600; let W = nw, H = nh; const c = document.createElement('canvas'), g = c.getContext('2d');
    if (part) { const { src: [l, t, r, b], to: [L, T, R, B] } = part, sw = nw * (1 - l - r), sh = nh * (1 - t - b), k = Math.min(1920 / w, 1920 / h, Math.max(1.4, Math.min(sw / (w * Math.max(0.05, 1 - L - R)), sh / (h * Math.max(0.05, 1 - T - B))))); W = Math.max(1, Math.round(w * k)); H = Math.max(1, Math.round(h * k)); c.width = W; c.height = H; const dw = W * (1 - L - R), dh = H * (1 - T - B), fx = dw / (1 - l - r || 1), fy = dh / (1 - t - b || 1); g.beginPath(); g.rect(W * L, H * T, dw, dh); g.clip(); g.drawImage(i, W * L - fx * l, H * T - fy * t, fx, fy); }
    else { const k = Math.min(1, 2400 / Math.max(W, H)); W = Math.max(1, Math.round(W * k)); H = Math.max(1, Math.round(H * k)); c.width = W; c.height = H; g.drawImage(i, 0, 0, W, H); }
    if (duo || gray || lum || clear || alpha < 1) {
      const d = g.getImageData(0, 0, W, H), p = d.data, hex = (x) => [1, 3, 5].map((k) => parseInt(x.slice(k, k + 2), 16)), [A, B] = duo ? [hex(duo[0].color), hex(duo[1].color)] : [], aA = duo?.[0].alpha ?? 1, aB = duo?.[1].alpha ?? 1, cl = clear && hex(clear), br = lum?.[0] ?? 0, co = lum?.[1] ?? 0;
      for (let k = 0; k < p.length; k += 4) {
        if (cl && Math.abs(p[k] - cl[0]) + Math.abs(p[k + 1] - cl[1]) + Math.abs(p[k + 2] - cl[2]) < 6) { p[k + 3] = 0; continue; }
        if (duo) { const l = (0.2126 * p[k] + 0.7152 * p[k + 1] + 0.0722 * p[k + 2]) / 255; for (let q = 0; q < 3; q++) p[k + q] = A[q] + (B[q] - A[q]) * l; p[k + 3] *= aA + (aB - aA) * l; }
        else if (gray) { const l = 0.2126 * p[k] + 0.7152 * p[k + 1] + 0.0722 * p[k + 2]; p[k] = p[k + 1] = p[k + 2] = gray === true ? l : l / 255 < gray ? 0 : 255; }
        if (br || co) for (let q = 0; q < 3; q++) p[k + q] = (co > 0 ? (p[k + q] - 127.5) / Math.max(0.02, 1 - co) : (p[k + q] - 127.5) * (1 + co)) + 127.5 + br * 255;
        p[k + 3] *= alpha;
      }
      g.putImageData(d, 0, 0);
    }
    const out = uid('im'); this.doc.images[out] = { mime: 'image/png', data: await toBytes(c) }; this.baked.set(id, out); return out;
  }
  /** A small tile for a two-colour pattern. bits(x, y) says where the front colour goes. */
  async pattern(name, fg, bg) {
    const id = 'pat' + name + fg.color + bg.color; if (this.baked.has(id)) return this.baked.get(id);
    const B = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21], pct = +/^pct(\d+)/.exec(name)?.[1], thick = /^(dk|wd)/.test(name) ? 2 : 1, step = /^(wd|lg)|^(horz|vert|cross|diagCross)$/.test(name) ? 8 : 4;
    const on = (x, y) => (pct ? B[y * 8 + x] < (pct / 100) * 64 : /UpDiag|upDiag/.test(name) ? (x + y) % step < thick : /DnDiag|dnDiag/.test(name) ? (x - y + 8) % step < thick : /Grid|^cross/.test(name) ? x % step === 0 || y % step === 0 : /iagCross|trellis|iamond/i.test(name) ? (x + y) % step === 0 || (x - y + 8) % step === 0 : /orz|Brick|plaid|wave|zig/i.test(name) ? y % step < thick : /ert/.test(name) ? x % step < thick : /Check/.test(name) ? (Math.floor(x / (step / 2)) + Math.floor(y / (step / 2))) % 2 === 0 : (x * 3 + y * 5) % 8 < 3);
    const c = document.createElement('canvas'); c.width = c.height = 8; const g = c.getContext('2d'); g.fillStyle = bg.color; g.fillRect(0, 0, 8, 8); g.fillStyle = fg.color; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if (on(x, y)) g.fillRect(x, y, 1, 1);
    const key = uid('im'); this.doc.images[key] = { mime: 'image/png', data: await toBytes(c) }; this.baked.set(id, key); return key;
  }

  // ---- text ----
  /** The widest line when nothing is broken. */
  width(paras) { let m = 0; for (const p of paras) { let x = p.left ?? 0; for (const r of p.runs) { probe.font = `${r.i ? 'italic ' : ''}${r.b ? 700 : 400} ${r.size}px "${r.font}", "Segoe UI", Arial, sans-serif`; r.t.split('\n').forEach((t, i) => { if (i) x = p.left ?? 0; x += probe.measureText(r.caps ? t.toUpperCase() : t).width + t.length * (r.spacing ?? 0); m = Math.max(m, x); }); } } return m; }

  // ---- shapes ----
  /** One thing on a slide. See the top of pptx.js and ppt.js for what `d` can hold. Returns an object, or null when nothing would show. */
  shape(d) {
    const box = { x: r2(d.x), y: r2(d.y), w: r2(Math.max(d.w, 0.01)), h: r2(Math.max(d.h, 0.01)) }, turn = { rot: r2((((d.rot ?? 0) % 360) + 360) % 360), ...(d.flipH && { flipH: true }), ...(d.flipV && { flipV: true }) }, name = d.name ? { name: d.name } : {};
    let { path, open, extra } = d, bare = d.bare, text = d.body?.paras.some((p) => p.runs.some((r) => r.t.trim())) ? d.body : null;
    if (path && open && d.fill) { extra = [path, ...(extra ?? [])]; path = [...path, ['Z']]; open = false; bare = true; }
    const geo = d.custom ? { shape: 0, custom: d.custom } : path ? { shape: 0, custom: custom(path, { x: 0, y: 0, w: box.w, h: box.h }) } : { shape: d.shape ?? 1, ...(d.adj && { adj: d.adj }) }, look = { fill: d.fill ?? null, line: bare ? null : d.line ?? null, ...(d.solid && { solid: true }), ...(d.shadow && (d.fill || d.line || d.img) && { shadow: d.shadow }), ...(d.opacity < 1 && { opacity: d.opacity }), ...(d.soft > 0.2 && { soft: r2(d.soft) }) };
    const seen = d.img || d.fill || d.line; if (!seen && !text) return null;
    const plainText = !seen && text, parts = [];
    if (!plainText) {
      const o = { id: uid(), type: d.img ? 'image' : 'shape', ...turn, ...geo, ...look, ...box, ...name }; if (d.img) { o.img = d.img; if (d.crop) o.crop = d.crop; Object.assign(o, d.fx); } parts.push(o);
      if (extra?.length && d.line) for (const p of extra) if (p.length) parts.push({ id: uid(), type: 'shape', rot: 0, shape: 0, custom: custom(p, { x: 0, y: 0, w: box.w, h: box.h }), fill: null, line: d.line, ...box });
    }
    if (text) {
      const rc = d.text && !plainText ? d.text : [0, 0, box.w, box.h], i = text.inset, vert = text.vert ?? 0, upside = !!d.flipV; let w = Math.max(1, rc[2] - rc[0]), h = Math.max(1, rc[3] - rc[1]);
      const own = parts[0] && !d.img && parts.length === 1 && !vert && !upside && (d.path || !d.text), tw = vert ? h : w, th = vert ? w : h; let tb = { x: rc[0] + (w - tw) / 2, y: rc[1] + (h - th) / 2, w: tw, h: th }, grow = 0;
      const room = tw - i[0] - i[2]; if (text.wrap === false) { const need = this.width(text.paras) * 1.02 + 2; if (need > room) grow = need - room; }
      const inner = Math.max(1, (room + grow - (text.gap ?? 0) * ((text.columns ?? 1) - 1)) / (text.columns ?? 1)), tall = textHeight(text.paras, inner) / (text.columns > 1 ? text.columns * 0.95 : 1), over = tall > th - i[1] - i[3] + 1, extraText = { valign: text.valign ?? 'top', auto: (!!text.auto && !(text.columns > 1)) || over, ...(text.columns > 1 && { columns: text.columns, gap: text.gap }) };
      const id = uid('s'); this.doc.stories[id] = { paras: text.paras }; this.last = { story: id };
      if (own && !grow) { const o = parts[0], tr = d.path && d.text ? rc : [0, 0, box.w, box.h]; Object.assign(o, { story: id, inset: [i[0] + tr[0], i[1] + tr[1], i[2] + box.w - tr[2], i[3] + box.h - tr[3]].map((v) => r2(Math.max(0, v))), ...extraText }); }
      else {
        if (grow) { const a = text.paras[0].align; tb.w += grow; tb.x -= a === 'center' ? grow / 2 : a === 'right' ? grow : 0; }
        const t = { id: uid(), type: 'text', shape: 1, fill: null, line: null, story: id, inset: i.map(r2), ...extraText, x: r2(tb.x), y: r2(tb.y), w: r2(tb.w), h: r2(tb.h), rot: (vert + (upside ? 180 : 0)) % 360 };
        if (plainText) { const a = ((d.rot ?? 0) * Math.PI) / 180, dx = tb.x + tb.w / 2 - box.w / 2, dy = tb.y + tb.h / 2 - box.h / 2, cx = box.x + box.w / 2 + dx * Math.cos(a) - dy * Math.sin(a), cy = box.y + box.h / 2 + dx * Math.sin(a) + dy * Math.cos(a); return { ...t, ...name, x: r2(cx - tb.w / 2), y: r2(cy - tb.h / 2), rot: r2((t.rot + turn.rot) % 360), ...(d.opacity < 1 && { opacity: d.opacity }) }; }
        parts.push(t);
      }
    }
    if (parts.length === 1) return parts[0];
    // Several parts turn together, but words are never mirrored.
    const { rot, flipH, flipV } = turn; parts.forEach((o, n) => { if (n || !flipH) o.x = o.type === 'text' ? o.x : 0; o.x = o.type === 'text' ? o.x : 0; o.y = o.type === 'text' ? o.y : 0; o.rot = o.type === 'text' ? o.rot : 0; if (o.type !== 'text') { if (flipH) o.flipH = true; if (flipV) o.flipV = true; } }); delete parts[0].name;
    return { id: uid(), type: 'group', rot, ...box, children: parts, ...name };
  }
  /** Puts things into a group whose own space has another size: `inner` is that space, box the place on the slide. */
  group(kids, box, inner, { rot = 0, flipH, flipV, name } = {}) {
    if (!kids.length) return null; const sx = inner.w ? box.w / inner.w : 1, sy = inner.h ? box.h / inner.h : 1;
    const g = { id: uid(), type: 'group', rot: r2((((rot % 360) + 360) % 360)), x: r2(box.x), y: r2(box.y), w: r2(Math.max(box.w, 0.01)), h: r2(Math.max(box.h, 0.01)), children: kids, ...(name && { name }) };
    if (Math.abs(sx - 1) > 0.001 || Math.abs(sy - 1) > 0.001 || inner.x || inner.y) for (const o of kids) { o.x = r2((o.x - inner.x) * sx); o.y = r2((o.y - inner.y) * sy); }
    if (flipH || flipV) mirror(g, flipH, flipV); return g;
  }
}
/** Mirrors what is inside a group. Words stay readable, as in PowerPoint. */
export function mirror(g, h, v) {
  for (const o of g.children) {
    if (h) o.x = r2(g.w - o.x - o.w); if (v) o.y = r2(g.h - o.y - o.h); if (o.rot && h !== v) o.rot = r2((360 - o.rot) % 360);
    if (o.type === 'group') mirror(o, h, v); else if (o.type !== 'text' && o.type !== 'table') { if (h) { if (o.flipH) delete o.flipH; else o.flipH = true; } if (v) { if (o.flipV) delete o.flipV; else o.flipV = true; } }
  }
}
/** Table cells take the height their words need, as PowerPoint does. */
export function growRows(t) {
  for (const c of t.cells) if (c.rs === 1) { const p = c.pad ?? [3, 3, 3, 3], w = t.cols.slice(c.c, c.c + c.cs).reduce((a, b) => a + b, 0) - p[0] - p[2], need = textHeight(c.paras, Math.max(1, w)) + p[1] + p[3]; if (need > t.rows[c.r] + 0.5) t.rows[c.r] = r2(need); }
  t.h = r2(t.rows.reduce((a, b) => a + b, 0)); return t;
}
/** The shows of both formats, as PressForge knows them. */
export const CHANGE = { fade: 'fade', dissolve: 'fade', cut: 'none', push: 'push', comb: 'push', pull: 'cover', cover: 'cover', wipe: 'wipe', randomBar: 'wipe', blinds: 'wipe', checker: 'wipe', strips: 'wipe', split: 'split', zoom: 'zoom', newsflash: 'zoom', plus: 'circle', diamond: 'circle', circle: 'circle', wheel: 'circle', wedge: 'circle', pan: 'push', ferris: 'push', gallery: 'push', conveyor: 'push', reveal: 'fade', flash: 'fade', doors: 'split', window: 'split', warp: 'zoom', flythrough: 'zoom', prism: 'push', vortex: 'fade', ripple: 'circle', honeycomb: 'fade', glitter: 'fade', switch: 'cover', flip: 'cover', shred: 'zoom', wheelReverse: 'circle', random: 'fade' };
export const EFFECT = { 1: ['fade', 100], 2: ['fly'], 7: ['fly'], 10: ['fade'], 22: ['wipe'], 23: ['zoom'], 53: ['zoom'], 42: ['rise'], 47: ['rise'], 37: ['rise'], 31: ['zoom'], 45: ['zoom'], 49: ['zoom'], 55: ['zoom'], 17: ['zoom'], 12: ['rise'], 26: ['fly'], 30: ['fly'], 25: ['rise'], 3: ['wipe'], 4: ['zoom'], 5: ['wipe'], 6: ['zoom'], 8: ['zoom'], 13: ['zoom'], 14: ['wipe'], 16: ['wipe'], 18: ['wipe'], 21: ['wipe'], 20: ['wipe'] };
