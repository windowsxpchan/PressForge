/* SPDX-License-Identifier: AGPL-3.0-only
 * Windows metafile (WMF and EMF) to SVG, covering the drawing records clip art uses. */
const rgb = (c) => '#' + [c & 255, (c >> 8) & 255, (c >> 16) & 255].map((v) => v.toString(16).padStart(2, '0')).join('');
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '');
const n = (v) => Math.round(v * 100) / 100;

class Surface {
  constructor() {
    this.out = []; this.stack = []; this.objects = []; this.box = null;
    this.s = { pen: { color: 0, w: 1, style: 0 }, brush: { color: 0xffffff, style: 0 }, font: { h: 12, face: 'Arial' }, text: 0, align: 0, rule: 'evenodd', wo: [0, 0], we: [1, 1], vo: [0, 0], ve: null, m: [1, 0, 0, 1, 0, 0], pos: [0, 0] };
  }
  save() { this.stack.push(structuredClone(this.s)); }
  restore(k = -1) { const i = k < 0 ? this.stack.length + k : k - 1; if (this.stack[i]) { this.s = this.stack[i]; this.stack.length = i; } }
  p(x, y) {
    const { m, wo, we, vo, ve } = this.s; let a = m[0] * x + m[2] * y + m[4], b = m[1] * x + m[3] * y + m[5];
    if (ve) { a = (a - wo[0]) * (ve[0] / (we[0] || 1)) + vo[0]; b = (b - wo[1]) * (ve[1] / (we[1] || 1)) + vo[1]; }
    const s = (this.seen ??= [a, b, a, b]); if (a < s[0]) s[0] = a; if (b < s[1]) s[1] = b; if (a > s[2]) s[2] = a; if (b > s[3]) s[3] = b; return [n(a), n(b)];
  }
  scale() { const { m, we, ve } = this.s; return Math.hypot(m[0], m[1]) * (ve ? Math.abs(ve[0] / (we[0] || 1)) : 1); }
  paint(fill = true) {
    const { pen, brush, rule } = this.s, w = Math.max(pen.w * this.scale(), 0.01);
    const f = fill && brush.style !== 1 ? `fill="${rgb(brush.color)}" fill-rule="${rule}"` : 'fill="none"';
    const st = pen.style === 5 ? '' : ` stroke="${rgb(pen.color)}" stroke-width="${n(w) || 1}" stroke-linejoin="round"${pen.style === 1 ? ` stroke-dasharray="${n(w * 4)}"` : pen.style === 2 ? ` stroke-dasharray="${n(w)}"` : ''}`;
    return f + st;
  }
  path(d, fill) { if (d) this.out.push(`<path d="${d}" ${this.paint(fill)}/>`); }
  poly(pts, close = true) { if (pts.length > 1) this.path(this.polyD(pts, close), close); }
  polyD(pts, close) { return 'M' + pts.map((q) => this.p(...q).join(' ')).join('L') + (close ? 'Z' : ''); }
  bezD(pts, move = true) { const q = pts.map((x) => this.p(...x)); let d = move ? 'M' + q.shift().join(' ') : ''; for (let i = 0; i + 2 < q.length; i += 3) d += 'C' + q.slice(i, i + 3).map((x) => x.join(' ')).join(' '); return d; }
  rect(l, t, r, b, rx = 0, ry = 0) {
    if (!rx) return this.poly([[l, t], [r, t], [r, b], [l, b]]);
    const [x1, y1] = this.p(l, t), [x2, y2] = this.p(r, b), k = this.scale();
    this.out.push(`<rect x="${Math.min(x1, x2)}" y="${Math.min(y1, y2)}" width="${n(Math.abs(x2 - x1))}" height="${n(Math.abs(y2 - y1))}" rx="${n(rx * k / 2)}" ry="${n(ry * k / 2)}" ${this.paint()}/>`);
  }
  ellipse(l, t, r, b) { const [x1, y1] = this.p(l, t), [x2, y2] = this.p(r, b); this.out.push(`<ellipse cx="${n((x1 + x2) / 2)}" cy="${n((y1 + y2) / 2)}" rx="${n(Math.abs(x2 - x1) / 2)}" ry="${n(Math.abs(y2 - y1) / 2)}" ${this.paint()}/>`); }
  arc(l, t, r, b, xs, ys, xe, ye, kind) {
    const cx = (l + r) / 2, cy = (t + b) / 2, rx = Math.abs(r - l) / 2, ry = Math.abs(b - t) / 2; if (!rx || !ry) return;
    const a1 = Math.atan2((ys - cy) / ry, (xs - cx) / rx); let a2 = Math.atan2((ye - cy) / ry, (xe - cx) / rx); if (a2 >= a1) a2 -= 2 * Math.PI;
    const pts = [], steps = Math.max(2, Math.ceil((a1 - a2) / 0.1)); for (let i = 0; i <= steps; i++) { const a = a1 + (a2 - a1) * i / steps; pts.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]); }
    if (kind === 'pie') pts.push([cx, cy]); this.poly(pts, kind !== 'arc');
  }
  text(x, y, str) {
    if (!str) return; const { font, text, align } = this.s, [px, py] = this.p(x, y), h = Math.abs(font.h) * Math.abs(this.s.ve ? this.s.ve[1] / (this.s.we[1] || 1) : 1) * Math.hypot(this.s.m[2], this.s.m[3]);
    const dy = (align & 24) === 24 ? 0 : (align & 8) ? -h * 0.2 : h * 0.8, anchor = (align & 6) === 6 ? 'middle' : (align & 2) ? 'end' : 'start';
    this.out.push(`<text x="${px}" y="${n(py + dy)}" font-family="${esc(font.face)}" font-size="${n(h)}" text-anchor="${anchor}"${font.bold ? ' font-weight="bold"' : ''}${font.italic ? ' font-style="italic"' : ''}${font.angle ? ` transform="rotate(${-font.angle / 10} ${px} ${py})"` : ''} fill="${rgb(text)}">${esc(str)}</text>`);
  }
  dib(x, y, w, h, bytes) {
    if (!bytes || bytes.length < 40) return; const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.length), hd = v.getUint32(0, true), bpp = v.getUint16(14, true); let c = v.getUint32(32, true); if (!c && bpp <= 8) c = 1 << bpp;
    if (hd < 40 || hd > 200) return;
    const f = new Uint8Array(14 + bytes.length), o = new DataView(f.buffer); f[0] = 66; f[1] = 77; o.setUint32(2, f.length, true); o.setUint32(10, 14 + hd + c * 4, true); f.set(bytes, 14);
    let s = ''; for (let i = 0; i < f.length; i += 0x8000) s += String.fromCharCode(...f.subarray(i, i + 0x8000));
    const [x1, y1] = this.p(x, y), [x2, y2] = this.p(x + w, y + h);
    this.out.push(`<image x="${Math.min(x1, x2)}" y="${Math.min(y1, y2)}" width="${n(Math.abs(x2 - x1))}" height="${n(Math.abs(y2 - y1))}" preserveAspectRatio="none" href="data:image/bmp;base64,${btoa(s)}"/>`);
  }
  add(o) { const i = this.objects.findIndex((x) => x === undefined || x === null); if (i < 0) this.objects.push(o); else this.objects[i] = o; }
  select(o) { if (o) Object.assign(this.s, o.pen ? { pen: o.pen } : o.brush ? { brush: o.brush } : o.font ? { font: o.font } : {}); }
  svg() { const [x, y, w, h] = this.box; if (!(w > 0 && h > 0) || !this.out.length) return null; return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${n(x)} ${n(y)} ${n(w)} ${n(h)}" width="${n(w)}" height="${n(h)}" preserveAspectRatio="none">${this.out.join('')}</svg>`; }
}

export function metafileToSvg(u8, mime) {
  try { return mime === 'image/emf' ? emf(u8) : wmf(u8); } catch (e) { console.warn('metafile', e); return null; }
}

function wmf(u8) {
  const v = new DataView(u8.buffer, u8.byteOffset, u8.length), g = new Surface(); let o = 0, placed = null;
  if (v.getUint32(0, true) === 0x9ac6cdd7) { placed = [6, 8, 10, 12].map((k) => v.getInt16(k, true)); o = 22; }
  o += v.getUint16(o + 2, true) * 2;
  const latin = new TextDecoder('windows-1252'); let org = null, ext = null;
  while (o + 6 <= u8.length) {
    const size = v.getUint32(o, true) * 2, fn = v.getUint16(o + 4, true), d = o + 6; if (size < 6 || !fn) break;
    const i = (k) => (d + k * 2 + 2 <= u8.length ? v.getInt16(d + k * 2, true) : 0), pts = (from, c) => Array.from({ length: Math.min(c, (size - 6) / 4) }, (_, k) => [i(from + k * 2), i(from + k * 2 + 1)]), s = g.s;
    switch (fn) {
      case 0x020b: s.wo = [i(1), i(0)]; org ??= s.wo; break;
      case 0x020c: s.we = [i(1), i(0)]; ext ??= s.we; break;
      case 0x001e: g.save(); break;
      case 0x0127: g.restore(i(0)); break;
      case 0x0106: s.rule = i(0) === 2 ? 'nonzero' : 'evenodd'; break;
      case 0x0209: s.text = v.getUint32(d, true); break;
      case 0x012e: s.align = i(0); break;
      case 0x02fa: g.add({ pen: { style: i(0) & 15, w: i(1), color: v.getUint32(d + 6, true) } }); break;
      case 0x02fc: g.add({ brush: { style: i(0), color: v.getUint32(d + 2, true) } }); break;
      case 0x02fb: { const raw = u8.subarray(d + 18, Math.min(d + 50, o + size)), z = raw.indexOf(0); g.add({ font: { h: i(0) || 12, angle: i(2), bold: i(4) >= 600, italic: !!u8[d + 10], face: latin.decode(z < 0 ? raw : raw.subarray(0, z)) } }); break; }
      case 0x0142: case 0x01f9: g.add({ brush: { style: 0, color: 0xc0c0c0 } }); break;
      case 0x00f7: case 0x06ff: g.add({ other: 1 }); break;
      case 0x012d: g.select(g.objects[i(0)]); break;
      case 0x01f0: g.objects[i(0)] = undefined; break;
      case 0x0214: s.pos = [i(1), i(0)]; break;
      case 0x0213: { const to = [i(1), i(0)]; g.poly([s.pos, to], false); s.pos = to; break; }
      case 0x0324: g.poly(pts(1, i(0))); break;
      case 0x0325: g.poly(pts(1, i(0)), false); break;
      case 0x0538: { const c = i(0); let p = 1 + c, dd = ''; for (let k = 0; k < c; k++) { const m = i(1 + k); if (m > 1) dd += g.polyD(pts(p, m), true); p += m * 2; } g.path(dd, true); break; }
      case 0x041b: g.rect(i(3), i(2), i(1), i(0)); break;
      case 0x061c: g.rect(i(5), i(4), i(3), i(2), i(1), i(0)); break;
      case 0x0418: g.ellipse(i(3), i(2), i(1), i(0)); break;
      case 0x0817: g.arc(i(7), i(6), i(5), i(4), i(3), i(2), i(1), i(0), 'arc'); break;
      case 0x081a: g.arc(i(7), i(6), i(5), i(4), i(3), i(2), i(1), i(0), 'pie'); break;
      case 0x0830: g.arc(i(7), i(6), i(5), i(4), i(3), i(2), i(1), i(0), 'chord'); break;
      case 0x0521: { const c = i(0), b = 1 + ((c + 1) >> 1); g.text(i(b + 1), i(b), latin.decode(u8.subarray(d + 2, d + 2 + c))); break; }
      case 0x0a32: { const c = i(2), clip = i(3) & 6 ? 8 : 0, a = d + 8 + clip; g.text(i(1), i(0), latin.decode(u8.subarray(a, a + c))); break; }
      case 0x0f43: g.dib(i(10), i(9), i(8), i(7), u8.subarray(d + 22, o + size)); break;
      case 0x0b41: g.dib(i(9), i(8), i(7), i(6), u8.subarray(d + 20, o + size)); break;
    }
    o += size;
  }
  // Some drawings never state their size, or only as 1 by 1. Then it is as large as what they draw.
  const all = g.seen; if (all && !placed && (!ext || Math.abs(ext[0]) <= 1 || Math.abs(ext[1]) <= 1)) { ext = [all[2] - all[0], all[3] - all[1]]; org = [all[0], all[1]]; }
  const b = ext ? [org?.[0] ?? 0, org?.[1] ?? 0, ext[0], ext[1]] : placed ? [placed[0], placed[1], placed[2] - placed[0], placed[3] - placed[1]] : null;
  if (!b) return null;
  const flip = b[2] < 0 || b[3] < 0;
  g.box = [Math.min(b[0], b[0] + b[2]), Math.min(b[1], b[1] + b[3]), Math.abs(b[2]), Math.abs(b[3])];
  if (flip) { const sx = b[2] < 0 ? -1 : 1, sy = b[3] < 0 ? -1 : 1; g.out = [`<g transform="translate(${sx < 0 ? 2 * g.box[0] + g.box[2] : 0} ${sy < 0 ? 2 * g.box[1] + g.box[3] : 0}) scale(${sx} ${sy})">`, ...g.out, '</g>']; }
  return g.svg();
}

function emf(u8) {
  const v = new DataView(u8.buffer, u8.byteOffset, u8.length), g = new Surface(); if (v.getUint32(0, true) !== 1) return null;
  const b = [8, 12, 16, 20].map((k) => v.getInt32(k, true)); g.box = [b[0], b[1], b[2] - b[0] + 1, b[3] - b[1] + 1];
  const objs = {}, stock = { 0: { brush: { color: 0xffffff, style: 0 } }, 1: { brush: { color: 0xc0c0c0, style: 0 } }, 2: { brush: { color: 0x808080, style: 0 } }, 3: { brush: { color: 0x404040, style: 0 } }, 4: { brush: { color: 0, style: 0 } }, 5: { brush: { color: 0, style: 1 } }, 6: { pen: { color: 0xffffff, w: 1, style: 0 } }, 7: { pen: { color: 0, w: 1, style: 0 } }, 8: { pen: { color: 0, w: 1, style: 5 } } };
  let path = null, d = '';
  for (let o = 0; o + 8 <= u8.length;) {
    const t = v.getUint32(o, true), size = v.getUint32(o + 4, true); if (size < 8 || t === 14) break;
    const i = (k) => (o + 12 + k * 4 <= u8.length ? v.getInt32(o + 8 + k * 4, true) : 0), u = (k) => i(k) >>> 0, s = g.s;
    const p32 = (at, c) => Array.from({ length: Math.min(c, size / 8) }, (_, k) => [v.getInt32(at + k * 8, true), v.getInt32(at + k * 8 + 4, true)]), p16 = (at, c) => Array.from({ length: Math.min(c, size / 4) }, (_, k) => [v.getInt16(at + k * 4, true), v.getInt16(at + k * 4 + 2, true)]);
    const emit = (dd, fill) => { if (path !== null) path += dd; else g.path(dd, fill); };
    const mul = (a, c) => [a[0] * c[0] + a[1] * c[2], a[0] * c[1] + a[1] * c[3], a[2] * c[0] + a[3] * c[2], a[2] * c[1] + a[3] * c[3], a[4] * c[0] + a[5] * c[2] + c[4], a[4] * c[1] + a[5] * c[3] + c[5]], xf = () => Array.from({ length: 6 }, (_, k) => v.getFloat32(o + 8 + k * 4, true));
    switch (t) {
      case 9: s.we = [i(0), i(1)]; s.ve ??= [1, 1]; break; case 10: s.wo = [i(0), i(1)]; s.ve ??= [1, 1]; break;
      case 11: s.ve = [i(0), i(1)]; break; case 12: s.vo = [i(0), i(1)]; s.ve ??= [1, 1]; break;
      case 33: g.save(); break; case 34: g.restore(i(0)); break;
      case 35: s.m = xf(); break; case 36: { const m = xf(), mode = v.getUint32(o + 32, true); s.m = mode === 1 ? [1, 0, 0, 1, 0, 0] : mode === 2 ? mul(m, s.m) : mode === 3 ? mul(s.m, m) : m; break; }
      case 19: s.rule = i(0) === 2 ? 'nonzero' : 'evenodd'; break; case 22: s.align = i(0); break; case 24: s.text = u(0); break;
      case 38: objs[u(0)] = { pen: { style: u(1) & 15, w: i(2), color: u(4) } }; break;
      case 95: objs[u(0)] = { pen: { style: u(5) & 15, w: u(6), color: u(8) } }; break;
      case 39: objs[u(0)] = { brush: { style: u(1), color: u(2) } }; break;
      case 82: { let f = ''; for (let k = 0; k < 32; k++) { const c = v.getUint16(o + 40 + k * 2, true); if (!c) break; f += String.fromCharCode(c); } objs[u(0)] = { font: { h: i(1) || 12, angle: i(3), bold: i(5) >= 600, italic: !!u8[o + 32], face: f || 'Arial' } }; break; }
      case 37: { const k = u(0); g.select(k & 0x80000000 ? stock[k & 0xff] : objs[k]); break; } case 40: delete objs[u(0)]; break;
      case 27: s.pos = [i(0), i(1)]; if (path !== null) path += 'M' + g.p(...s.pos).join(' '); break;
      case 54: { const to = [i(0), i(1)]; if (path !== null) path += 'L' + g.p(...to).join(' '); else g.poly([s.pos, to], false); s.pos = to; break; }
      case 59: path = ''; break; case 60: d = path ?? ''; path = null; break; case 61: if (path !== null) path += 'Z'; break; case 68: path = null; d = ''; break;
      case 62: { const pen = s.pen; s.pen = { ...pen, style: 5 }; g.path(d, true); s.pen = pen; break; } case 63: g.path(d, true); break; case 64: g.path(d, false); break;
      case 2: case 85: { const p = t === 2 ? p32(o + 28, i(4)) : p16(o + 28, i(4)); emit(g.bezD(p), false); break; }
      case 5: case 88: { const p = t === 5 ? p32(o + 28, i(4)) : p16(o + 28, i(4)); emit(path !== null ? g.bezD(p, false) : g.bezD([s.pos, ...p]), false); if (p.length) s.pos = p.at(-1); break; }
      case 3: case 86: emit(g.polyD(t === 3 ? p32(o + 28, i(4)) : p16(o + 28, i(4)), true), true); break;
      case 4: case 87: emit(g.polyD(t === 4 ? p32(o + 28, i(4)) : p16(o + 28, i(4)), false), false); break;
      case 6: case 89: { const p = t === 6 ? p32(o + 28, i(4)) : p16(o + 28, i(4)); if (path !== null) path += p.map((q) => 'L' + g.p(...q).join(' ')).join(''); else g.poly([s.pos, ...p], false); if (p.length) s.pos = p.at(-1); break; }
      case 7: case 8: case 90: case 91: { const c = i(4), close = t === 8 || t === 91; let at = o + 32 + c * 4, dd = ''; for (let k = 0; k < c; k++) { const m = v.getInt32(o + 32 + k * 4, true), p = t < 10 ? p32(at, m) : p16(at, m); if (p.length > 1) dd += g.polyD(p, close); at += m * (t < 10 ? 8 : 4); } emit(dd, close); break; }
      case 42: g.ellipse(i(0), i(1), i(2), i(3)); break; case 43: if (path !== null) path += g.polyD([[i(0), i(1)], [i(2), i(1)], [i(2), i(3)], [i(0), i(3)]], true); else g.rect(i(0), i(1), i(2), i(3)); break; case 44: g.rect(i(0), i(1), i(2), i(3), i(4), i(5)); break;
      case 45: case 46: case 47: g.arc(i(0), i(1), i(2), i(3), i(4), i(5), i(6), i(7), { 45: 'arc', 46: 'chord', 47: 'pie' }[t]); break;
      case 83: case 84: { const c = i(9), at = o + i(10); let str = ''; for (let k = 0; k < c && at + k * 2 + 2 <= u8.length; k++) str += t === 84 ? String.fromCharCode(v.getUint16(at + k * 2, true)) : String.fromCharCode(u8[at + k]); g.text(i(7), i(8), str); break; }
      case 81: if (i(11) && i(12)) { const bi = u8.subarray(o + i(10), o + i(10) + i(11)), bits = u8.subarray(o + i(12), o + i(12) + i(13)), all = new Uint8Array(bi.length + bits.length); all.set(bi); all.set(bits, bi.length); g.dib(i(4), i(5), i(16), i(17), all); } break;
    }
    o += size;
  }
  return g.svg();
}
