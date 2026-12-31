/* Publisher 97, 98 and 2000 "Contents" streams. Ported from libmspub (MSPUBParser2k, MSPUBParser97).
 * This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0.
 * If a copy of the MPL was not distributed with this file, You can obtain one at http://mozilla.org/MPL/2.0/. */
import { Bin } from './blocks.js';
import { resolveColor } from './import.js';

const EMU = 12700;
const NAMED = ('000000 ffffff ff0000 00ff00 0000ff ffff00 00ffff ff00ff 808080 c0c0c0 800000 008000 000080 808000 008080 800080 ff9933 330033 000099 009900 999900 cc6600 990000 cc99cc 6666ff 66ff66 ffff99 ffcc99 ff6666 ff9900 0066ff ffcc00 990033 663300 424242 ff9966 993300 ff6600 333300 99cc00 ffff99 003300 339966 ccffcc 003366 33cccc ccffff 3366ff 00ccff 99ccff 333399 666699 993366 cc99ff 333333 969696').split(' ').map((h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)));
const SHAPE = { 1: 6, 3: 68, 4: 12, 5: 74, 6: 5, 7: 7, 9: 70, 0xa: 59, 0xb: 64, 0xc: 4, 0xd: 8, 0xe: 55, 0xf: 91, 0x10: 92, 0x12: 56, 0x13: 15, 0x15: 101, 0x16: 71, 0x18: 9, 0x1c: 72, 0x1d: 95, 0x1e: 10, 0x1f: 11, 0x20: 16, 0x22: 73 };
const DUMMY = new Set([0x116, 0x108, 0x10b, 0x10d, 0x119]);

const byHex = (h) => { const k = h >>> 24; return k === 0x80 || k === 0 ? NAMED[h & 255] ?? [0, 0, 0] : k === 0x90 || k === 0x20 ? [h & 255, (h >> 8) & 255, (h >> 16) & 255] : [0, 0, 0]; };
const colorRef = (r) => { const k = r >>> 24; if (k === 0xc0 || k === 0xe0) return (r & 255) | 0x08000000; const c = byHex(r); return c[0] | (c[1] << 8) | (c[2] << 16); };
const quarterPoints = (w) => (w === 0x81 ? 0 : w > 0x81 ? Math.trunc((w - 0x81) / 3) * 4 + ((w - 0x81) % 3) + 1 : w * 4);

export function readOldContents(ctx) {
  const bin = (ctx.contents = new Bin(ctx.cfb.streams.get('Contents'))), old = ctx.version === '97';
  const L = old ? { textMark: 0, textId: 0x46, line1: 0x22, line2: 0x2d, fillType: 0x20, fillColor: 0x18 } : { textMark: 8, textId: 0x58, line1: 0x2c, line2: 0x35, fillType: 0x2a, fillColor: 0x22 };
  ctx.oldColor = colorRef;
  const o0 = bin.u32(0x16), n = bin.u16(o0), chunks = [];
  for (let i = 0, o = o0 + 2; i < n && o + 10 <= bin.length; i++, o += 10) { const c = { id: bin.u16(o + 2), parent: bin.u16(o + 4), at: bin.u32(o + 6) }; c.mark = bin.u16(c.at); chunks.push(c); }
  const d = chunks.find((c) => c.mark === 0x15);
  if (!d) throw new Error('The document record is missing; the file may be damaged.');
  let shift = 0;
  if (old) shift = (bin.u16(d.at + 0x12) === 7 ? 120 : 25) * 914400;
  ctx.width = bin.u32(d.at + 0x14); ctx.height = bin.u32(d.at + 0x18);
  ctx.recordAt = new Map(chunks.map((c) => [c.id, c.at]));
  for (const c of chunks) if (c.mark === 0x47) for (let j = 0; j < 8; j++) ctx.palette.push(byHex(bin.u32(c.at + 0xa0 + j * 4)));
  for (const c of chunks) if (c.mark === 0x21) { c.img = ctx.images.length + 1; ctx.images.push({ mime: 'image/wmf', data: bin.u8.slice(c.at + 8, c.at + 8 + bin.u32(c.at + 4)) }); }
  // The master page is the one that owns the 0x2c record.
  const MASTER = chunks.find((c) => c.mark === 0x2c)?.parent ?? 0x109;
  const pages = chunks.filter((c) => c.mark === 0x14 && !DUMMY.has(c.id));
  const isShape = (c) => [0, 2, 4, 5, 6, 7, 8, 0xa, 0xf].includes(c.mark);
  const seen = new Set();
  const read = (c, depth) => {
    if (seen.has(c.id) || depth > 100) return null;
    seen.add(c.id);
    const s = ctx.shape(c.id), at = c.at;
    s.box = Object.fromEntries(['xs', 'ys', 'xe', 'ye'].map((k, i) => [k, bin.i32(at + 6 + i * 4) - shift]));
    if (c.mark === 0xf) return { seq: c.id, kids: chunks.filter((k) => k.parent === c.id && isShape(k)).map((k) => read(k, depth + 1)).filter(Boolean) };
    s.inset = [2.88, 2.88, 2.88, 2.88];
    let rect = false, flags = 0; s.type = 1;
    if (c.mark === 0xa) { s.table = readOldTable(bin, at, Math.min(...chunks.map((k) => k.at).filter((x) => x > at), bin.length)); return s.table ? { seq: c.id } : null; }
    if (c.mark === 4) { s.type = 20; flags = 0x41; }
    else if (c.mark === 2) { rect = true; s.img = chunks.find((k) => k.mark === 0x21 && k.parent === c.id)?.img; }
    else if (c.mark === 6) { s.type = SHAPE[bin.u8At(at + 0x31)] ?? 1; flags = 0x33; }
    else if (c.mark === 7) s.type = 3;
    else { rect = true; if (c.mark === L.textMark) s.textId = bin.u16(at + L.textId); }
    if (c.mark !== 4) s.rot = (360 - bin.u16(at + 4) / 10) % 360;
    if (flags) { const f = bin.u8At(at + flags); s.flipV = !!(f & 1); s.flipH = !!(f & 0x12); }
    if (c.mark !== 2 && bin.u8At(at + L.fillType) === 2) s.fill = { type: 'solid', alpha: 1, color: { ref: colorRef(bin.u32(at + L.fillColor)) } };
    const ln = (o) => { const w = bin.u8At(o); return w ? { w: quarterPoints(w) / 4, color: { ref: colorRef(bin.u32(o + 1)) } } : null; };
    const left = ln(at + L.line1);
    if (rect) { const b = at + L.line2, sides = [ln(b), ln(b + 6), ln(b + 12), left]; if (sides.some(Boolean)) s.sides = sides; } else if (left) s.line = left;
    return { seq: c.id };
  };
  for (const p of pages) {
    ctx.pages.set(p.id, { seq: p.id }); if (p.id === MASTER) ctx.masters.add(p.id); else ctx.masterOf.set(p.id, MASTER);
    for (const c of chunks) if (c.parent === p.id && isShape(c)) { const t = read(c, 0); if (t) { ctx.tree.push(t); ctx.pageOf.set(c.id, p.id); } }
  }
  if (old) ctx.oldText = readText97(ctx, bin);
}

/** Table record: ends with {n, n, 8, 0, 0} and n pairs of (running position, size), columns first and then rows. */
function readOldTable(bin, at, end) {
  for (let o = at + 0x40; o + 18 <= end; o += 2) {
    const n = bin.u16(o);
    if (n < 2 || n > 512 || bin.u16(o + 2) !== n || bin.u16(o + 4) !== 8 || bin.u32(o + 6) !== 0 || o + 10 + n * 8 > end + 8) continue;
    const e = Array.from({ length: n }, (_, i) => ({ pos: bin.u32(o + 10 + i * 8), size: bin.u32(o + 14 + i * 8) }));
    const split = e.findIndex((x, i) => i && x.pos <= e[i - 1].pos);
    if (split < 1) continue;
    return { cols: e.slice(0, split).map((x) => x.size), rows: e.slice(split).map((x) => x.size), cells: [] };
  }
  return null;
}

/** Publisher 97 keeps text as 8-bit characters with Word-style property pages. */
function readText97(ctx, bin) {
  const h = bin.u32(0x12) + 14, from = bin.u32(h), to = Math.min(bin.u32(h + 4), bin.length), p1 = bin.u16(h + 8), p2 = bin.u16(h + 10);
  const spans = []; let base = 0;
  for (let i = p1; i < p2; i++) {
    const o = i * 512, n = bin.u8At(o + 511); if (i === p1) base = bin.u32(o);
    for (let j = 0; j < n; j++) {
      const k = bin.u8At(o + 4 + n * 4 + j), at = o + k * 2, len = k ? bin.u8At(at) : 0, s = {};
      if (len >= 1) { const f = bin.u8At(at + 1); if (f & 1) s.b = true; if (f & 2) s.i = true; }
      if (len >= 9 && bin.u8At(at + 9) & 1) s.u = 1;
      s.size = 10 + (len >= 6 ? (bin.u16(at + 5) << 16) >> 17 : len >= 5 ? ((bin.u8At(at + 5) << 24) >> 24) / 2 : 0);
      s.color = '#' + resolveColor(len >= 16 ? colorRef(bin.u32(at + 13)) : 0, ctx.palette).map((x) => Math.trunc(x).toString(16).padStart(2, '0')).join('');
      spans.push({ end: bin.u32(o + 4 + j * 4) - base, s });
    }
  }
  const raw = bin.u8.subarray(from, to);
  let label = 'windows-1252';
  const cyr = raw.filter((c) => c >= 0xc0).length; if (cyr > raw.length * 0.4) label = 'windows-1251';
  const dec = new TextDecoder(label), stories = []; let paras = [], runs = [], buf = [], si = 0;
  const st = () => spans[si]?.s ?? { size: 10, color: '#000000' };
  const flush = () => { if (buf.length) runs.push({ t: dec.decode(new Uint8Array(buf)), font: 'Times New Roman', ...st() }); buf = []; };
  const endPara = () => { flush(); paras.push({ align: 'left', runs: runs.length ? runs : [{ t: '', font: 'Times New Roman', ...st() }] }); runs = []; };
  for (let i = 0; i < raw.length; i++) {
    if (spans[si] && i >= spans[si].end) { flush(); while (spans[si] && i >= spans[si].end) si++; }
    const c = raw[i];
    if (c === 0x0d) { if (raw[i + 1] === 0x0a) { i++; endPara(); } } else if (c === 0x0c) { if (buf.length || runs.length || !paras.length) endPara(); stories.push(paras); paras = []; } else buf.push(c === 0x0b ? 0x0a : c);
  }
  if (buf.length || runs.length || paras.length) { if (buf.length || runs.length) endPara(); stories.push(paras); }
  return stories;
}
