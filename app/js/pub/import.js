/* Publisher .pub -> PressForge document. Ported from libmspub (MSPUBParser, 2k and 97 variants, MSPUBCollector).
 * This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0.
 * If a copy of the MPL was not distributed with this file, You can obtain one at http://mozilla.org/MPL/2.0/. */
import { spacingOf } from './tracking.js';
import { leadingFromPub } from './lines.js';
import { readCfb, isCfb } from './cfb.js';
import { Bin, block, blocks, kids, record, CONTAINER } from './blocks.js';
import { readQuill } from './quill.js';
import { metafileToSvg } from './metafile.js';
import { setTableLines } from '../model.js';

export const EMU = 12700; // per point
const T = { SHAPE: 0x01, ALTSHAPE: 0x20, DOCUMENT: 0x44, PAGE: 0x43, PALETTE: 0x5c, BORDER_ART: 0x46, GROUP: 0x30, LOGO: 0x31, TABLE: 0x10, CELLS: 0x63 };
const DUMMY_PAGES = new Set([0x10d, 0x110, 0x113, 0x117]);
const hex = (r, g, b) => '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.trunc(v))).toString(16).padStart(2, '0')).join('');
const fixed = (v) => (v | 0) / 65536;

/** Escher/Quill colour reference -> [r,g,b]. */
export function resolveColor(ref, palette, base = ref) {
  const real = (c) => (((c >>> 24) & 0xff) === 0x08 ? palette[c & 0xffffff] ?? [0, 0, 0] : [c & 255, (c >> 8) & 255, (c >> 16) & 255]);
  if (((ref >>> 24) & 0xff) === 0x10) {
    const c = real(base), k = ((ref >> 16) & 255) / 255, mode = (ref >> 8) & 255;
    if (mode === 1) return c.map((v) => v * k);
    if (mode === 2) return c.map((v) => v + (255 - v) * (1 - k));
    return [0, 0, 0];
  }
  return real(ref);
}

export function detectVersion(streams) {
  const c = streams.get('Contents');
  if (!c || c[0] !== 0xe8 || c[1] !== 0xac || c[3] !== 0) return null;
  if (c[2] === 0x2c) return streams.has('Escher/EscherStm') && streams.has('Quill/QuillSub/CONTENTS') ? '2002' : null;
  if (c[2] === 0x22) return streams.get('Quill/QuillSub/CONTENTS')?.length ? '2000' : '97';
  return null;
}

/** Reads a .pub. Returns {doc, raw}: raw holds the offsets the exporter needs to patch the original. */
export async function importPub(bytes) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (!isCfb(u8)) throw new Error('This file is not a Microsoft Publisher document.');
  const cfb = readCfb(u8), version = detectVersion(cfb.streams);
  if (!version) throw new Error('This file is not a Publisher document, or it comes from a version older than Publisher 97.');
  const ctx = {
    cfb, version, palette: [], textColors: [], shapes: new Map(), pages: new Map(), pageOrder: [], masters: new Set(), masterOf: new Map(), bgShape: new Map(),
    images: [], tree: [], pageOf: new Map(), width: 0, height: 0, warnings: new Set(), offs: new Map(), borderArt: [],
  };
  ctx.shape = (seq) => { let s = ctx.shapes.get(seq); if (!s) ctx.shapes.set(seq, (s = { seq })); return s; };
  if (version === '2002') { readContents(ctx); await readDelay(ctx); readEscher(ctx); } else (await import('./import-old.js')).readOldContents(ctx);
  const quillBytes = cfb.streams.get('Quill/QuillSub/CONTENTS');
  if (quillBytes?.length) ctx.quill = readQuill(quillBytes);
  if (ctx.palette.length && ctx.palette.length < 8) ctx.palette.unshift([0, 0, 0]);
  const doc = await buildDoc(ctx);
  return { doc, raw: ctx };
}

// ---- Contents stream -------------------------------------------------------------------------

function readContents(ctx) {
  const bin = (ctx.contents = new Bin(ctx.cfb.streams.get('Contents')));
  const trailer = bin.u32(0x1a), chunks = [];
  let seq = -1, o = trailer + 4;
  for (let i = 0; i < 3; i++) {
    const part = block(bin, o);
    if (part.type === 0x90) {
      for (const b of blocks(bin, part.at + 4, part.end)) {
        seq++;
        if (b.type !== CONTAINER) continue;
        const f = {}; for (const k of kids(bin, b)) f[k.id] = k.value;
        if (f[2] === undefined || f[4] === undefined) continue;
        chunks.push({ type: f[2], at: f[4], parent: f[5] ?? 0, seq });
      }
    }
    o = part.end;
  }
  ctx.chunks = chunks;
  const of = (...types) => chunks.filter((c) => types.includes(c.type));
  for (const c of of(T.PALETTE)) for (const b of record(bin, c.at)) if (b.type === 0xa0) for (const e of kids(bin, b)) {
    if (e.type === CONTAINER) { const v = kids(bin, e).find((k) => k.id === 1); if (v) ctx.palette.push([v.value & 255, (v.value >> 8) & 255, (v.value >> 16) & 255]); }
    else if (e.type === 0x78) ctx.palette.push([0, 0, 0]);
  }
  for (const c of of(T.BORDER_ART)) for (const b of record(bin, c.at)) if (b.id === 2 && b.nested) for (const e of kids(bin, b)) {
    const art = { images: [], offsets: [] };
    for (const s of kids(bin, e)) {
      if (s.id === 0x0a) { for (const ic of kids(bin, s)) { const im = ic.nested && kids(bin, ic).find((k) => k.id === 1 && k.nested); if (im) art.images.push(bin.u8.slice(im.at + 4, im.end)); } }
      else if (s.id === 0x08) for (const x of kids(bin, s)) if (x.id === 0) art.offsets.push(x.value);
    }
    ctx.borderArt.push(art);
  }
  for (const c of of(T.SHAPE, T.ALTSHAPE, T.GROUP, T.TABLE, T.LOGO)) {
    const s = ctx.shape(c.seq), list = record(bin, c.at);
    s.chunk = c.type; s.stretchArt = true;
    const get = (id) => list.find((b) => b.id === id);
    s.sizeAt = [get(0xaa)?.at, get(0xab)?.at];
    // Field 4 says how text wraps, in its low byte: 0 not at all, 2 tight, 3 through; without it, square. Field 5 with 260 is top and bottom.
    // PressForge 0.16.0 to 0.16.2 wrote a plain 4 into field 5 for no wrapping.
    if (get(5) ? get(5).value === 4 : get(4) && (get(4).value & 255) === 0) s.noWrap = true;
    if (c.type === T.TABLE) { readTable(ctx, bin, s, get); if (get(0x27)) s.textId = get(0x27).value; continue; }
    for (const b of list) {
      if (b.id === 0x27 && c.type !== T.GROUP && c.type !== T.LOGO) s.textId = b.value;
      else if (b.id === 0x28) s.frame = b.value;
      else if (b.id === 0x36) s.prevFrame = b.value;
      else if (b.id === 0x37) s.nextFrame = b.value;
      else if (b.id === 0x35) s.valign = ['top', 'middle', 'bottom'][b.value] ?? 'top';
      else if (b.id === 0xb7 && b.value) s.crop = b.value;
      else if (b.id === 0x09) s.artId = b.value;
      else if (b.id === 0x07) s.stretchArt = false;
    }
    s.blocks = list;
  }
  const d = of(T.DOCUMENT)[0];
  if (!d) throw new Error('The document record is missing; the file may be damaged.');
  for (const b of record(bin, d.at)) {
    if (b.id === 0x12 && b.nested) for (const k of kids(bin, b)) { if (k.id === 1) { ctx.width = k.value; ctx.widthAt = k.at; } else if (k.id === 2) { ctx.height = k.value; ctx.heightAt = k.at; } }
    else if (b.id === 0x02 && b.nested) for (const k of kids(bin, b)) if (k.id === 0) ctx.pageOrder.push(k.value);
  }
  for (const c of of(T.PAGE)) {
    if (DUMMY_PAGES.has(c.seq)) continue;
    ctx.pages.set(c.seq, { seq: c.seq, items: [] });
    for (const b of record(bin, c.at)) {
      if (b.id === 0x0a) ctx.bgShape.set(c.seq, b.value);
      else if (b.id === 0x02 && b.nested) { for (const k of blocks(bin, b.at + 4, b.end)) if (k.type === 0x70) ctx.pageOf.set(k.value, c.seq); }
      else if (b.id === 0x0e && b.nested) { if (bin.u8.subarray(b.at + 4, b.end).some((x) => x)) ctx.masters.add(c.seq); }
      else if (b.id === 0x0d) ctx.masterOf.set(c.seq, b.value);
    }
  }
}

function readTable(ctx, bin, s, get) {
  const nr = get(0x66)?.value ?? 0, nc = get(0x67)?.value ?? 0, arr = get(0x6d), cellsSeq = get(0x6b)?.value;
  if (!nr || !nc || !arr || nr * nc > 100000) return;
  const sizes = [], sizeAt = [];
  for (const b of kids(bin, arr)) if (b.id === 0 && b.nested) { const k = kids(bin, b).find((x) => x.id === 2); if (k) { sizes.push(k.value); sizeAt.push(k.at); } }
  if (sizes.length < nr + nc) return;
  const table = { cols: sizes.slice(0, nc), rows: sizes.slice(nc, nc + nr), sizeAt, cells: [] };
  const cc = ctx.chunks.find((c) => c.type === T.CELLS && c.seq === cellsSeq);
  if (cc) for (const b of record(bin, cc.at)) if (b.id === 2 && b.nested) for (const e of kids(bin, b)) if (e.id === 0 && e.nested) {
    const f = {}; for (const k of kids(bin, e)) f[k.id] = k.value;
    table.cells.push({ r: f[1] ?? 0, r2: f[2] ?? f[1] ?? 0, c: f[3] ?? 0, c2: f[4] ?? f[3] ?? 0 });
  }
  s.table = table;
}

// ---- Escher streams --------------------------------------------------------------------------

const tail = (type) => (type === 0xf000 || type === 0xf002 ? 4 : 0);
export function* children(bin, from, to) {
  for (let o = from; o + 8 <= Math.min(to, bin.length);) {
    const r = { initial: bin.u16(o), type: bin.u16(o + 2), len: bin.u32(o + 4), at: o + 8 };
    r.end = r.at + r.len; yield r; o = r.end + tail(r.type);
  }
}
const MIME = { 0xf01e: 'image/png', 0xf01d: 'image/jpeg', 0xf02a: 'image/jpeg', 0xf01f: 'image/bmp', 0xf01a: 'image/emf', 0xf01b: 'image/wmf', 0xf01c: 'image/pict', 0xf029: 'image/tiff' };

export async function inflateRaw(data) {
  // The stored form is zlib (2-byte header); tolerate trailing bytes by reading until the stream ends.
  const ds = new DecompressionStream('deflate-raw'), w = ds.writable.getWriter(), out = [];
  w.write(data).catch(() => {}); w.close().catch(() => {});
  const r = ds.readable.getReader();
  try { for (;;) { const { done, value } = await r.read(); if (done) break; out.push(value); } } catch { /* trailing data */ }
  const all = new Uint8Array(out.reduce((n, p) => n + p.length, 0)); let o = 0;
  for (const p of out) { all.set(p, o); o += p.length; }
  return all;
}

async function readDelay(ctx) {
  const u8 = ctx.cfb.streams.get('Escher/EscherDelayStm'); if (!u8) return;
  const bin = new Bin(u8);
  for (const r of children(bin, 0, u8.length)) ctx.images.push(await blipOf(u8, r));
}
/** One stored picture: {mime, data}, or null for something else. */
export async function blipOf(u8, r) {
    const mime = MIME[r.type], inst = r.initial >> 4;
    if (!mime) return null;
    const one = { 0xf01b: [0x216], 0xf01a: [0x3d4], 0xf01e: [0x6e0], 0xf01d: [0x46a, 0x6e2], 0xf02a: [0x46b, 0x6e3], 0xf01f: [0x7a8], 0xf029: [0x6e4] }[r.type];
    const off = ({ 0xf01b: 0x34, 0xf01a: 0x34, 0xf02a: 17 }[r.type] ?? 0x11) + (!one || one.includes(inst) ? 0 : 16);
    let data = u8.slice(r.at + off - 0, r.end);
    if (r.type === 0xf01b || r.type === 0xf01a) {
      data = u8[r.at + off - 2] === 0xfe ? data : await inflateRaw(data);
    } else if (r.type === 0xf01f) data = addBmpHeader(data);
    return { mime, data };
}

export function addBmpHeader(dib) {
  if (dib.length < 40) return dib;
  const v = new DataView(dib.buffer, dib.byteOffset, dib.length), hdr = v.getUint32(0, true), bpp = v.getUint16(14, true);
  let colors = v.getUint32(32, true);
  if (!colors && bpp <= 8) colors = 1 << bpp;
  const masks = v.getUint32(16, true) === 3 && hdr === 40 ? 12 : 0;
  const out = new Uint8Array(dib.length + 14), o = new DataView(out.buffer);
  out[0] = 0x42; out[1] = 0x4d; o.setUint32(2, out.length, true); o.setUint32(10, 14 + hdr + masks + colors * 4, true);
  out.set(dib, 14);
  return out;
}

export function fopt(bin, r) {
  const scalar = new Map(), at = new Map(), complex = new Map(), ids = [], n = r.initial >> 4;
  let o = r.at;
  for (let i = 0; i < n && o + 6 <= r.end; i++, o += 6) { const id = bin.u16(o); scalar.set(id, bin.u32(o + 2)); at.set(id, o + 2); if (id & 0x8000) ids.push(id); }
  for (const id of ids) { const len = scalar.get(id); if (!len) continue; complex.set(id, bin.u8.slice(o, Math.min(o + len, r.end))); o += len; }
  return { get: (id) => scalar.get(id), has: (id) => scalar.has(id), int: (id, d) => (scalar.has(id) ? scalar.get(id) | 0 : d), at, complex };
}
const pairs = (bin, r) => { const m = new Map(), at = new Map(); for (let o = r.at + 4; o + 2 <= r.end;) { const id = bin.u16(o); if (!id) { o += 2; continue; } m.set(id, bin.u32(o + 2)); at.set(id, o + 2); o += 6; } return { get: (k) => m.get(k), at }; };

function readEscher(ctx) {
  const bin = (ctx.escher = new Bin(ctx.cfb.streams.get('Escher/EscherStm')));
  ctx.delay = []; ctx.looks = new Map();
  for (const r of children(bin, 0, bin.length)) {
    if (r.type === 0xf000) {
      for (const k of children(bin, r.at, r.end)) if (k.type === 0xf001) {
        let next = 1;
        for (let o = k.at; o + 44 <= k.end; o += 44) ctx.delay.push(bin.u8.subarray(o + 10, o + 26).some((x) => x) ? next++ : -1);
      }
    } else if (r.type === 0xf002) {
      for (const g of children(bin, r.at, r.end)) if (g.type === 0xf003) readGroup(ctx, bin, g, { xs: 0, ys: 0, xe: 0, ye: 0 }, { xs: 0, ys: 0, xe: 0, ye: 0 }, ctx.tree, null, 0);
    }
  }
}

/** libmspub flattens the outermost (patriarch) group: its members are the page's top-level shapes. */
function readGroup(ctx, bin, g, cs, abs, into, owner, depth) {
  if (depth > 100) return;
  let node = owner;
  for (const r of children(bin, g.at, g.end)) {
    if (r.type === 0xf003) {
      const child = { kids: [] }; into.push(child);
      readGroup(ctx, bin, r, { ...cs }, { ...abs }, child.kids, child, depth + 1);
    } else if (r.type === 0xf004) {
      const s = readShape(ctx, bin, r, cs, abs);
      if (!s) continue;
      if (s.leader) { if (node) node.seq = s.seq; } else into.push({ seq: s.seq });
    }
  }
}

/** Table lines and cell colours are hidden shapes that name their table instead of being objects themselves. */
function readLook(ctx, bin, rec) {
  const p = pairs(bin, rec[0xf010]), table = p.get(0x6802); if (table === undefined || !rec[0xf00b]) return;
  const f = fopt(bin, rec[0xf00b]), flags = f.get(0x1bf) ?? 0x10, color = f.get(0x181) ?? 0xffffff; if (flags & 0x100000 && !(flags & 0x10)) return;
  const look = ctx.looks.get(table) ?? { fills: new Map(), lines: [] }, way = p.get(0x2001), n = (id) => p.get(id) ?? 0; ctx.looks.set(table, look);
  if (!way) look.fills.set(n(0x2003), color); else look.lines.push({ v: way === 2, r: n(0x2004), c: n(0x2005), r2: n(0x2006), c2: n(0x2007), color, w: (f.get(0x1cb) ?? 9525) / EMU });
}

function readShape(ctx, bin, sp, cs, abs) {
  const rec = {}; for (const r of children(bin, sp.at, sp.end)) rec[r.type] ??= r;
  const parentCs = { ...cs };
  if (rec[0xf009]) {
    const o = rec[0xf009].at, x = [0, 4, 8, 12].map((k) => bin.i32(o + k));
    Object.assign(cs, { xs: Math.min(x[0], x[2]), ys: Math.min(x[1], x[3]), xe: Math.max(x[0], x[2]), ye: Math.max(x[1], x[3]) });
  }
  let type = 1, flags = 0;
  if (rec[0xf00a]) { type = rec[0xf00a].initial >> 4; flags = bin.u32(rec[0xf00a].at + 4); }
  const seq = rec[0xf011] && pairs(bin, rec[0xf011]).get(0x6801);
  if (seq === undefined) { if (rec[0xf010]) readLook(ctx, bin, rec); return null; }
  const s = ctx.shape(seq); s.leader = !!(flags & 1); s.type = type; s.flipV = !!(flags & 0x80); s.flipH = !!(flags & 0x40);
  const f = rec[0xf00b] ? fopt(bin, rec[0xf00b]) : fopt(bin, { initial: 0, at: 0, end: 0 });
  const t = rec[0xf122] ? fopt(bin, rec[0xf122]) : null;
  s.fopt = f; s.tert = t;
  let rot90 = false;
  if (rec[0xf00b]) {
    if (f.has(0x4)) { s.rot = ((fixed(f.get(0x4)) % 360) + 360) % 360; rot90 = (s.rot >= 45 && s.rot < 135) || (s.rot >= 225 && s.rot < 315); if (s.flipH !== s.flipV) s.rot = (360 - s.rot) % 360; } // Publisher turns a mirrored shape the other way round.
    readStyle(ctx, s, f, t);
  }
  const anchor = rec[0xf010] ?? rec[0xf00f];
  if (anchor) {
    let a, map;
    if (anchor.type === 0xf010) {
      const p = pairs(bin, anchor), ids = [0x2001, 0x2002, 0x2003, 0x2004];
      a = ids.map((k) => (p.get(k) ?? 0) | 0); map = { at: ids.map((k) => p.at.get(k)), sx: 1, sy: 1, dx: 0, dy: 0 };
    } else {
      const w = parentCs.xe - parentCs.xs || 1, h = parentCs.ye - parentCs.ys || 1, sx = (abs.xe - abs.xs) / w, sy = (abs.ye - abs.ys) / h;
      const at = [0, 4, 8, 12].map((k) => anchor.at + k);
      map = { at, sx, sy, dx: abs.xs - parentCs.xs * sx, dy: abs.ys - parentCs.ys * sy };
      a = at.map((k, i) => Math.trunc(bin.i32(k) * (i & 1 ? sy : sx) + (i & 1 ? map.dy : map.dx)));
    }
    let [xs, ys, xe, ye] = [Math.min(a[0], a[2]), Math.min(a[1], a[3]), Math.max(a[0], a[2]), Math.max(a[1], a[3])];
    map.rot90 = rot90; s.anchor = map;
    if (rot90) { const w = xe - xs, h = ye - ys, cx = xs + w / 2, cy = ys + h / 2; xs = cx - h / 2; ys = cy - w / 2; xe = xs + h; ye = ys + w; }
    s.box = { xs, ys, xe, ye };
    if (rec[0xf009]) Object.assign(abs, s.box);
  }
  return s;
}

export const DASHES = { 1: [3, 1], 2: [1, 1], 3: [3, 1, 1, 1], 4: [3, 1, 1, 1, 1, 1], 5: [1, 3], 6: [4, 3], 7: [8, 3], 8: [4, 3, 1, 3], 9: [8, 3, 1, 3], 10: [8, 3, 1, 3, 1, 3] };
export const ARROWS = ['', 'triangle', 'stealth', 'diamond', 'oval', 'open'];

function readStyle(ctx, s, f, t) {
  const color = (ref, base) => ({ ref, base });
  const lineOn = (flags, geom) => flags !== undefined && !((flags & (1 << 19)) && !(flags & 8)) && (geom === undefined || !(geom & (1 << 12)) || !!(geom & (1 << 28)));
  const px = f.get(0x4104);
  if (px > 0 && ctx.delay[px - 1] > 0) s.img = ctx.delay[px - 1];
  if (f.has(0x4104)) { s.bright = f.int(0x109, 0) / 32768; s.contrast = f.has(0x108) ? f.get(0x108) / 65536 : 1; s.cropBox = [0x100, 0x101, 0x102, 0x103].map((k) => fixed(f.get(k) ?? 0)); } // top, bottom, left, right
  if (t?.has(0x11a)) s.recolor = color(t.get(0x11a));
  if (lineOn(f.get(0x1ff), f.get(0x17f))) {
    if (f.has(0x1c0)) s.line = { color: color(f.get(0x1c0)), w: (f.get(0x1cb) ?? 9525) / EMU, ...(f.has(0x1c1) && f.get(0x1c1) < 0xffff && { alpha: Math.round(fixed(f.get(0x1c1)) * 1000) / 1000 }) };
    else if (t && lineOn(t.get(0x1ff))) {
      const side = (c, w, fl) => (t.has(c) && lineOn(t.get(fl)) ? { color: color(t.get(c)), w: (t.get(w) ?? 9525) / EMU } : null);
      s.sides = [side(0x580, 0x58b, 0x5bf), side(0x5c0, 0x5cb, 0x5ff), side(0x600, 0x60b, 0x63f), side(0x540, 0x54b, 0x57f)];
    }
  }
  if (s.line && f.has(0x1ce) && DASHES[f.get(0x1ce)]) s.line.dash = DASHES[f.get(0x1ce)];
  if (s.line) for (const [k, id, wi, le] of [['start', 0x1d0, 0x1d2, 0x1d3], ['end', 0x1d1, 0x1d4, 0x1d5]]) { const a = ARROWS[f.get(id) ?? 0]; if (a) s.line[k] = { type: a, w: f.get(wi) ?? 1, l: f.get(le) ?? 1 }; }
  s.fill = readFill(ctx, s, f, color); const alt = f.complex.get(0xc381); if (alt) s.alt = new TextDecoder('utf-16le').decode(alt).replace(/\0+$/, '').trim();
  s.adj = [0x147, 0x148, 0x149, 0x14a, 0x14b, 0x14c, 0x14d, 0x14e].map((k) => (f.has(k) ? f.int(k) : null));
  s.inset = [0x81, 0x82, 0x83, 0x84].map((k) => (f.has(k) ? f.int(k) : 36576) / EMU);
  if (t?.has(0x8c)) s.cols = t.get(0x8c);
  if (t?.has(0x8d)) s.gap = t.get(0x8d) / EMU;
  const sh = f.get(0x23f);
  if (sh !== undefined && (sh & (1 << 17)) && (sh & 2)) {
    s.shadow = { x: f.int(0x205, 0x6338) / EMU, y: f.int(0x206, 0x6338) / EMU, color: color(f.get(0x201) ?? 0x808080), alpha: fixed(f.get(0x204) ?? 0x10000) };
  }
  const verts = readVerts(f.complex.get(0xc145));
  if (verts) {
    const sg = f.complex.get(0xc146), segs = [];
    if (sg) { const b = new Bin(sg); for (let i = 0; i < b.u16(0) && 8 + i * 2 <= sg.length; i++) segs.push(b.u16(6 + i * 2)); }
    s.custom = { v: verts, s: segs.length ? segs : null, w: f.get(0x142) ?? 21600, h: f.get(0x143) ?? 21600 };
  }
  const wa = f.complex.get(0xc0c0) ?? [...f.complex].find(([k]) => (k & 0x3fff) === 0xc0)?.[1];
  if (wa && type136(s.type)) {
    const str = (u) => new TextDecoder('utf-16le').decode(u).replace(/\0+$/, '');
    const font = [...f.complex].find(([k]) => (k & 0x3fff) === 0xc5)?.[1];
    s.wordArt = { text: str(wa), font: font ? str(font) : 'Arial', bold: !!((f.get(0xff) ?? 0) & 0x20), italic: !!((f.get(0xff) ?? 0) & 0x10) };
    // What the file leaves out is white letters with a thin black outline, unless it says that there is no fill or no line.
    const fl = f.get(0x1bf) ?? 0, ln = f.get(0x1ff) ?? 0; if (!s.fill && !(f.get(0x180) > 0) && !(fl & 0x100000 && !(fl & 0x10))) s.fill = { type: 'solid', color: color(f.get(0x181) ?? 0xffffff), alpha: 1 };
    if (!s.line && !(ln & 0x80000 && !(ln & 8))) s.line = { color: color(f.get(0x1c0) ?? 0), w: (f.get(0x1cb) ?? 9525) / EMU };
  }
}
const type136 = (t) => t >= 136 && t <= 175;

export function readVerts(d) {
  if (!d || d.length < 6) return null;
  const b = new Bin(d), n = b.u16(0), out = []; let size = b.u16(4);
  if (size === 0xfff0) size = 4;
  for (let i = 0, o = 6; i < n && o + size <= d.length; i++, o += size) {
    if (size === 2) out.push([d[o], d[o + 1]]);
    else if (size === 4) out.push([b.u16(o), b.u16(o + 2)]);
    else if (size === 8) out.push([b.u32(o), b.u32(o + 4)].map((v) => (v > 0x8000007f ? v - 2 ** 32 : v))); // Points can lie left of or above the box; the first values past 2^31 name formulas.
    else return null;
  }
  return out;
}

export function readFill(ctx, s, f, color) {
  const type = f.get(0x180) ?? 0, alpha = f.has(0x182) ? Math.min(1, f.get(0x182) / 0xffff) : 1;
  if (type === 0) {
    const props = f.get(0x1bf), hidden = props !== undefined && (props & 0xf0) === 0;
    return f.has(0x181) && !hidden ? { type: 'solid', color: color(f.get(0x181)), alpha } : null;
  }
  if (type >= 4 && type <= 7) {
    // Checked against Publisher 2010: the first colour sits where the angle points (0 = bottom, 90 = right, 180 = top), the last one opposite.
    // The focus folds the run of colours: from 0 on, the last colour moves in from its end; below 0, the first one does. Angles below 0 turn that round.
    const fg = f.get(0x181) ?? 0xffffff, bg = f.get(0x183) ?? 0xffffff, alpha2 = f.has(0x184) ? Math.min(1, f.get(0x184) / 0xffff) : 1;
    let focus = f.has(0x18c) ? (f.get(0x18c) << 16) >> 16 : 0, turn = f.int(0x18b, 0) >> 16; if (turn < 0) { turn += 360; focus = focus > 0 ? focus - 100 : focus + 100; }
    let run = [{ color: color(fg, fg), alpha, p: 0 }, { color: color(bg, fg), alpha: alpha2, p: 1 }];
    const cx = f.complex.get(0xc197);
    if (cx?.length > 6) { const b = new Bin(cx), n = Math.min(b.u16(0), Math.floor((cx.length - 6) / 8)); run = []; for (let i = 0; i < n; i++) { const c = b.u32(6 + i * 8); run.push({ color: color(c, c), alpha, p: fixed(b.u32(10 + i * 8)) }); } }
    const g = Math.min(1, Math.abs(focus) / 100), ahead = (from, to) => run.map((x) => ({ ...x, p: Math.round((from + (to - from) * x.p) * 1e4) / 100 })), back = (from, to) => ahead(to, from).reverse();
    const stops = focus >= 0 ? [...(g < 1 ? ahead(0, 1 - g) : []), ...(g > 0 ? back(1 - g, 1) : [])] : [...back(0, g), ...(g < 1 ? ahead(g, 1) : [])];
    if (type === 5 || type === 6) return { type: 'gradient', kind: 'radial', cx: fixed(f.get(0x18d) ?? 0), cy: fixed(f.get(0x18e) ?? 0), stops: stops.map((x) => ({ ...x, p: 100 - x.p })).reverse() };
    return { type: 'gradient', kind: 'linear', angle: (turn + 180) % 360, stops };
  }
  if (type >= 1 && type <= 3) {
    const id = f.get(0x4186);
    if (!(id > 0) || !(ctx.delay[id - 1] > 0)) return null;
    if (type === 1) return { type: 'pattern', img: ctx.delay[id - 1], fg: color(f.get(0x181) ?? 0xffffff), bg: color(f.get(0x183) ?? 0xffffff) };
    return { type: 'image', img: ctx.delay[id - 1], tile: type === 2 };
  }
  return null;
}

// ---- Building the document -------------------------------------------------------------------

async function buildDoc(ctx) {
  const col = (c) => hex(...resolveColor(c.ref, ctx.palette, c.base ?? c.ref));
  const W = ctx.width / EMU, H = ctx.height / EMU;
  const doc = {
    app: 'pressforge', version: 1, title: '', page: { w: W, h: H }, margin: { l: 36, t: 36, r: 36, b: 36 },
    palette: ctx.palette.map((c) => hex(...c)), pages: [], masters: [], stories: {}, images: {}, guides: { h: [], v: [] },
    source: { format: 'pub', version: ctx.version },
  };
  const used = new Map();
  const image = async (n, variant, make) => {
    const key = 'pub' + n + (variant ?? '');
    if (used.has(key)) return used.get(key);
    let im = ctx.images[n - 1], id = null;
    if (im) {
      if (make) im = make(im);
      if (im.mime === 'image/wmf' || im.mime === 'image/emf') {
        const svg = metafileToSvg(im.data, im.mime);
        if (svg) im = { mime: 'image/svg+xml', data: new TextEncoder().encode(svg) }; else { ctx.warnings.add('A Windows metafile picture could not be drawn.'); im = null; }
      } else if (im.mime === 'image/tiff' || im.mime === 'image/pict') { ctx.warnings.add('A TIFF or PICT picture cannot be shown in this app.'); }
      if (im) { doc.images[key] = im; id = key; }
    }
    used.set(key, id); return id;
  };
  const fill = async (f) => {
    if (!f) return null;
    if (f.type === 'solid') return { type: 'solid', color: col(f.color), alpha: f.alpha };
    if (f.type === 'gradient') return { ...f, stops: f.stops.map((x) => ({ p: x.p, alpha: x.alpha, color: col(x.color) })) };
    if (f.type === 'image') { const img = await image(f.img); return img && { type: 'image', img, tile: f.tile }; }
    const fg = resolveColor(f.fg.ref, ctx.palette), bg = resolveColor(f.bg.ref, ctx.palette);
    const img = await image(f.img, '-' + hex(...fg) + hex(...bg), (im) => {
      if (im.mime !== 'image/bmp' || im.data.length < 0x3e) return im;
      const d = im.data.slice(); d.set([fg[2], fg[1], fg[0], 0, bg[2], bg[1], bg[0], 0], 0x36); return { mime: im.mime, data: d };
    });
    return img && { type: 'image', img, tile: true, pattern: true };
  };
  const line = (l) => l && { color: col(l.color), w: l.w, ...(l.alpha !== undefined && { alpha: l.alpha }), ...(l.dash && { dash: l.dash }), ...(l.start && { start: l.start }), ...(l.end && { end: l.end }) };

  const stories = buildStories(ctx, col);
  const usedStories = new Set();
  // Publisher 98 and 2000 tables do not name their story in a known place: match by cell count.
  const taken = new Set([...ctx.shapes.values()].map((s) => s.textId));
  for (const s of ctx.shapes.values()) if (s.table && s.textId === undefined) for (const [id, st] of stories) if (!taken.has(id) && st.cells?.length === s.table.cols.length * s.table.rows.length) { s.textId = id; taken.add(id); break; }

  const make = async (node, origin) => {
    const s = ctx.shapes.get(node.seq);
    if (node.kids) {
      const box = s?.box, kidsOut = [];
      const o = box ? { x: box.xs / EMU + W / 2, y: box.ys / EMU + H / 2 } : { x: 0, y: 0 };
      for (const k of node.kids) { const c = await make(k, o); if (c) kidsOut.push(c); }
      if (!kidsOut.length) return null;
      const g = { id: 'p' + node.seq, type: 'group', x: o.x - origin.x, y: o.y - origin.y, w: 0, h: 0, rot: s?.rot ?? 0, ...(s?.alt && { alt: s.alt }), children: kidsOut, pub: { seq: node.seq } };
      if (box) { g.w = (box.xe - box.xs) / EMU; g.h = (box.ye - box.ys) / EMU; } else { g.w = Math.max(...kidsOut.map((k) => k.x + k.w)); g.h = Math.max(...kidsOut.map((k) => k.y + k.h)); }
      if (s?.flipH) g.flipH = true; if (s?.flipV) g.flipV = true;
      return g;
    }
    if (!s?.box || (s.box.xs === s.box.xe && s.box.ys === s.box.ye)) return null;
    const b = s.box, obj = { id: 'p' + s.seq, type: 'shape', x: b.xs / EMU + W / 2 - origin.x, y: b.ys / EMU + H / 2 - origin.y, w: (b.xe - b.xs) / EMU, h: (b.ye - b.ys) / EMU, rot: s.rot ?? 0, shape: s.type ?? 1, pub: { seq: s.seq } };
    if (s.flipH) obj.flipH = true; if (s.flipV) obj.flipV = true;
    if (s.custom) obj.custom = s.custom;
    if (s.crop && s.crop !== 1) obj.shape = s.crop;
    if (s.adj?.some((x) => x !== null)) obj.adj = s.adj.slice(0, s.adj.findLastIndex((x) => x !== null) + 1);
    obj.fill = await fill(s.fill); obj.line = line(s.line) ?? null;
    if (s.sides?.some(Boolean)) obj.sides = s.sides.map((x) => line(x) ?? null);
    if (s.alt) obj.alt = s.alt;
    if (s.shadow) obj.shadow = { ...s.shadow, color: col(s.shadow.color) };
    if (s.artId !== undefined && ctx.borderArt[s.artId]?.images.length && (s.line || s.sides?.some(Boolean))) {
      const art = ctx.borderArt[s.artId], order = [...art.offsets].sort((a, z) => a - z), w = s.line?.w ?? s.sides.find(Boolean).w;
      const ids = [];
      for (let i = 0; i < art.images.length; i++) { const k = `art${s.artId}-${i}`; if (!doc.images[k]) { const svg = metafileToSvg(art.images[i], 'image/wmf'); if (svg) doc.images[k] = { mime: 'image/svg+xml', data: new TextEncoder().encode(svg) }; } ids.push(doc.images[k] ? k : null); }
      obj.art = { w, stretch: !!s.stretchArt, tiles: Array.from({ length: 8 }, (_, i) => ids[order.indexOf(art.offsets[Math.min(i, art.offsets.length - 1)])] ?? null) };
    }
    if (s.img) {
      const img = await image(s.img);
      if (img) { obj.type = 'image'; obj.img = img; if (s.cropBox?.some((x) => x)) obj.crop = s.cropBox; if (s.bright) obj.bright = s.bright; if (s.contrast !== 1 && s.contrast !== undefined) obj.contrast = s.contrast; if (s.recolor) obj.recolor = col(s.recolor); }
    }
    if (s.wordArt) { obj.type = 'wordart'; obj.wordArt = s.wordArt; }
    if ((obj.type === 'image' || obj.type === 'wordart' || s.textId !== undefined) && !s.noWrap) obj.wrap = 'square';
    const st = s.textId !== undefined && stories.get(s.textId);
    if (s.table) {
      obj.type = 'table';
      obj.cols = s.table.cols.map((v) => v / EMU); obj.rows = s.table.rows.map((v) => v / EMU);
      const cells = s.table.cells.length ? s.table.cells : obj.rows.flatMap((_, r) => obj.cols.map((_, c) => ({ r, r2: r, c, c2: c })));
      obj.cells = cells.map((c, i) => ({ r: c.r, c: c.c, rs: Math.max(1, c.r2 - c.r + 1), cs: Math.max(1, c.c2 - c.c + 1), paras: st?.cells?.[i] ?? [emptyPara()] }));
      const look = ctx.looks?.get(s.seq), shade = (ref) => col({ ref }); look?.fills.forEach((ref, i) => { if (obj.cells[i]) obj.cells[i].fill = shade(ref); });
      setTableLines(obj, (look?.lines ?? []).map((l) => ({ ...l, color: shade(l.color) })));
      obj.pub.text = s.textId;
    } else if (st && obj.type !== 'image') {
      if (obj.type !== 'wordart') obj.type = 'text';
      obj.story = 's' + s.textId; doc.stories[obj.story] = { paras: st.paras, pub: s.textId }; usedStories.add(s.textId);
      obj.inset = s.inset ?? [2.88, 2.88, 2.88, 2.88]; obj.valign = s.valign ?? 'top';
      if (s.frame !== undefined) obj.frame = s.frame;
      if (s.cols > 1) { obj.columns = s.cols; obj.gap = s.gap ?? 12; }
    }
    return obj;
  };

  const pageObj = new Map();
  for (const [seq] of ctx.pages) {
    const p = { id: 'pg' + seq, master: null, bg: null, objects: [], pub: { seq } };
    const bg = ctx.shapes.get(ctx.bgShape.get(seq)); if (bg?.fill) p.bg = await fill(bg.fill);
    pageObj.set(seq, p);
  }
  const bgs = new Set(ctx.bgShape.values());
  for (const node of ctx.tree) {
    const page = pageObj.get(ctx.pageOf.get(node.seq)); if (!page || (bgs.has(node.seq) && !node.kids)) continue;
    const o = await make(node, { x: 0, y: 0 }); if (o) page.objects.push(o);
  }
  const order = ctx.pageOrder.length ? [...ctx.pageOrder.filter((s) => pageObj.has(s))] : [...pageObj.keys()];
  for (const m of ctx.masters) if (pageObj.has(m)) { const p = pageObj.get(m); p.name = 'Master ' + String.fromCharCode(65 + doc.masters.length); doc.masters.push(p); }
  for (const s of order) {
    if (ctx.masters.has(s)) continue;
    const p = pageObj.get(s), m = ctx.masterOf.get(s);
    if (ctx.masters.has(m)) p.master = 'pg' + m;
    doc.pages.push(p);
  }
  // Publisher 2002 and later list a few never-used slots, with nothing on them. They come after the real pages, from slot 0x10d on, and a real page always names its master.
  if (ctx.version === '2002') { const end = ctx.pageOrder.indexOf(0x10d), ours = (s) => s === 0x10a || (ctx.masterOf.has(s) && (end < 0 ? s >= 0x11a : ctx.pageOrder.indexOf(s) < end)), real = doc.pages.filter((p) => p.objects.length || p.bg || ours(p.pub.seq)); if (real.length) doc.pages = real; }
  // Files keep unused template pages in the page table; when no page list exists drop the empty ones.
  if (!ctx.pageOrder.length) { const full = doc.pages.filter((p) => p.objects.length); if (full.length) doc.pages = full; }
  if (!doc.pages.length) doc.pages.push({ id: 'pg0', master: null, bg: null, objects: [] });
  doc.warnings = [...ctx.warnings];
  return doc;
}

export const emptyPara = () => ({ align: 'left', runs: [{ t: '', font: 'Times New Roman', size: 10, color: '#000000' }] });

function buildStories(ctx, col) {
  const out = new Map(), q = ctx.quill;
  if (ctx.oldText) { ctx.oldText.forEach((paras, i) => out.set(i, { paras })); return out; }
  if (!q?.text) return out;
  const colorAt = (i) => {
    if (ctx.version !== '2002') return i === undefined ? undefined : col({ ref: ctx.oldColor(i) });
    return q.colors[i] === undefined ? undefined : col({ ref: q.colors[i] });
  };
  const runStyle = (own, def) => {
    const m = { ...def, ...own }, r = { font: q.fonts[m.fontIndex] ?? q.fonts[0] ?? 'Times New Roman', size: Math.round((m.size ?? 10) * 100) / 100, color: colorAt(m.colorIndex) ?? '#000000' };
    for (const k of ['b', 'i', 'smallCaps', 'caps', 'outline', 'shadow']) if (m[k]) r[k] = true;
    if (m.u) r.u = m.u; if (m.sup) r.sup = m.sup; if (m.scale && m.scale !== 100) r.scale = m.scale; if (m.lang) r.lang = m.lang;
    if (m.track && m.track !== 1000) r.spacing = spacingOf(m.track, r);
    return r;
  };
  ctx.styleOf = (k, style) => runStyle(q.chars[k]?.props, q.charDefaults[style ?? 0] ?? {});
  let ci = 0, pi = 0;
  for (const st of q.stories) {
    const end = st.start + st.len, paras = [], bounds = [];
    let pos = st.start;
    while (pos < end) {
      while (pi < q.paras.length && q.paras[pi].end <= pos) pi++;
      const pe = Math.min(q.paras[pi]?.end ?? end, end), pp = q.paras[pi]?.props ?? {};
      const cdef = q.charDefaults[pp.style ?? 0] ?? {}, pdef = q.paraDefaults[pp.style ?? 0] ?? {}, m = { ...pdef, ...pp };
      const para = { align: m.align ?? 'left', k: pi, runs: [] };
      for (const k of ['leading', 'before', 'after', 'first', 'left', 'right', 'tabs', 'list', 'dropLines', 'dropLetters']) if (m[k]) para[k] = m[k];
      const pstart = pos;
      while (pos < pe) {
        while (ci < q.chars.length && q.chars[ci].end <= pos) ci++;
        const ce = Math.min(q.chars[ci]?.end ?? pe, pe), text = q.text.slice(pos, ce).replace(/[\r\n\x0c]+$/, (x) => (ce === pe ? '' : x));
        const style = { ...runStyle(q.chars[ci]?.props, cdef), k: ci };
        // Split the run wherever a hyperlink starts or ends.
        const inside = (st.links ?? []).filter((l) => l.url && l.len).map((l) => ({ from: l.start + st.start, to: l.start + l.len + st.start, url: l.url })).filter((l) => l.from < pos + text.length && l.to > pos);
        const cuts = [...new Set([pos, ...inside.flatMap((l) => [l.from, l.to]).filter((c) => c > pos && c < pos + text.length), pos + text.length])].sort((a, b) => a - b);
        for (let n = 0; n + 1 < cuts.length; n++) { const link = inside.find((l) => l.from <= cuts[n] && l.to > cuts[n]); para.runs.push({ t: q.text.slice(cuts[n], cuts[n + 1]), ...style, ...(link && { link: link.url }) }); }
        if (!para.runs.length) para.runs.push({ t: '', ...style });
        pos = ce;
      }
      { const l = leadingFromPub(para, para.leading); if (l) para.leading = l; else delete para.leading; }
      paras.push(para); bounds.push([pstart - st.start, pe - st.start]);
      if (pe <= pstart) break;
    }
    if (!paras.length) paras.push(emptyPara());
    // The story's own closing mark is not an extra empty paragraph.
    const rec = { paras, bounds, story: st };
    if (st.cellEnds) {
      rec.cells = []; let from = 0;
      for (const e of st.cellEnds) { const ps = paras.filter((_, i) => bounds[i][0] >= from && bounds[i][1] <= e + 1); rec.cells.push(ps.length ? ps : [emptyPara()]); from = e + 1; }
    }
    out.set(st.id, rec);
  }
  return out;
}
