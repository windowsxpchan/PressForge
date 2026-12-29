/* Editable models of the two structural streams of a .pub (Publisher 2002 and later):
 * "Contents" (numbered records plus a directory) and "EscherStm" (Office drawing records, see [MS-ODRAW]).
 * Writing them is original work for PressForge, based on libmspub's reading knowledge and on comparing sample files.
 * This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0.
 * If a copy of the MPL was not distributed with this file, You can obtain one at http://mozilla.org/MPL/2.0/. */
import { Bin, block, blocks } from './blocks.js';

export const concat = (parts) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out; };
export const u16 = (v) => new Uint8Array([v, v >> 8]);
export const u32 = (v) => new Uint8Array([v, v >> 8, v >> 16, v >> 24]);
const dv = (u8) => new DataView(u8.buffer, u8.byteOffset, u8.byteLength);

// ---- blocks ----------------------------------------------------------------------------------
/** Block values: B(id, type, number) for scalars, L(id, type, [blocks]) for containers. */
const WIDTH = { 0x08: 0, 0x18: 2, 0x10: 2, 0x12: 2, 0x1a: 2, 0x20: 4, 0x22: 4, 0x58: 4, 0x68: 4, 0x70: 4, 0xb8: 4, 0x28: 8 };
export const B = (id, type, v = 0) => ({ id, type, data: WIDTH[type] === 2 ? u16(v) : WIDTH[type] === 4 ? u32(v) : new Uint8Array(WIDTH[type]) });
export const S = (id, text) => { const s = text + '\0', b = new Uint8Array(4 + s.length * 2), v = dv(b); v.setUint32(0, b.length, true); for (let i = 0; i < s.length; i++) v.setUint16(4 + i * 2, s.charCodeAt(i), true); return { id, type: 0xc0, data: b }; };
export const L = (id, type, kids) => ({ id, type, kids });
export const parse = (u8, from = 4, to = u8.length) => blocks(new Bin(u8), from, to).map((b) => ({ id: b.id, type: b.type, data: u8.slice(b.at, b.end) }));
export const open = (b) => (b.kids ??= parse(b.data));
export const val = (b) => (b && b.data.length >= 4 ? dv(b.data).getUint32(0, true) : b?.data.length === 2 ? dv(b.data).getUint16(0, true) : 0);
export const bytesOf = (b) => { if (!b.kids) return concat([new Uint8Array([b.id, b.type]), b.data]); const k = concat(b.kids.map(bytesOf)); return concat([new Uint8Array([b.id, b.type]), u32(k.length + 4), k]); };
export const recordBytes = (list) => { const k = concat(list.map(bytesOf)); return concat([u32(k.length + 4), k]); };
export const get = (list, id) => list.find((b) => b.id === id);
/** Sets, replaces or (with null) removes a block; ids stay in ascending order. */
export function put(list, b, id = b.id) { const i = list.findIndex((x) => x.id === id); if (!b) { if (i >= 0) list.splice(i, 1); return; } if (i >= 0) { list[i] = b; return; } const at = list.findIndex((x) => x.id > id); list.splice(at < 0 ? list.length : at, 0, b); }
/** A counted list: block `id` holds the entries and the block before it holds their number. */
export function putList(list, id, entries, type = 0xa0) { if (!entries.length) { put(list, null, id); put(list, null, id - 1); return; } put(list, B(id - 1, 0x20, entries.length)); put(list, L(id, type, entries)); }

// ---- Contents --------------------------------------------------------------------------------
export class Contents {
  constructor(u8) {
    const bin = new Bin(u8), at = bin.u32(0x1a); this.records = []; let o = at + 4;
    for (let i = 0; i < 3; i++) { const p = block(bin, o); if (p.type === 0x90) for (const e of parse(u8, p.at + 4, p.end)) { const r = { seq: this.records.length, dir: null, list: null }; if (e.type === 0x88) { r.dir = open(e); const a = val(get(r.dir, 4)); r.type = val(get(r.dir, 2)); r.parent = get(r.dir, 5) && val(get(r.dir, 5)); r.at = a; r.bytes = u8.slice(a, a + Math.max(4, bin.u32(a))); } this.records.push(r); } else if (i > 1) throw new Error('The record directory has an unknown layout.'); o = p.end; }
    const used = this.records.filter((r) => r.dir), first = Math.min(...used.map((r) => r.at)); let pos = first;
    for (const r of used) { if (r.at !== pos) throw new Error('The records are stored in an unknown order.'); pos += r.bytes.length; }
    if (pos !== at || o !== u8.length) throw new Error('The file has parts of an unknown kind.');
    this.head = u8.slice(0, first);
  }
  list(seq) { const r = this.records[seq]; return (r.list ??= parse(r.bytes)); }
  has(seq) { return !!this.records[seq]?.dir; }
  add(type, parent, list, flag = 2, own = false) { const seq = this.records.length; this.records.push({ seq, type, parent, list, flag, dir: [B(2, 0x18, type), B(4, 0xb8, 0), B(5, 0x68, parent), B(6, 0x10, flag), ...(own ? [B(8, 0x08)] : []), B(0x0b, 0x18, 1)] }); return seq; }
  setParent(seq, parent) { const r = this.records[seq]; if (r.parent === parent) return; r.parent = parent; put(r.dir, B(5, 0x68, parent)); }
  /** Removes records with everything that belongs to them, then every mention of them. Returns the removed numbers. */
  remove(seqs) {
    const gone = new Set(seqs); for (let n = -1; n !== gone.size;) { n = gone.size; for (const r of this.records) if (r.dir && gone.has(r.parent)) gone.add(r.seq); }
    if (!gone.size) return gone;
    for (const s of gone) this.records[s] = { seq: s, dir: null };
    const clean = (list) => { // true when something changed
      let hit = false;
      for (let i = list.length - 1; i >= 0; i--) {
        const b = list[i]; if ((b.type === 0x70 || b.type === 0x68) && gone.has(val(b))) { list.splice(i, 1); hit = true; continue; }
        if (b.type !== 0xa0 && b.type !== 0x90) continue; const kids = open(b), before = kids.length, keep = kids.filter((k) => !((k.type === 0x70 || k.type === 0x68) && gone.has(val(k))) && !(k.type === 0x88 && open(k).some((x) => (x.type === 0x70 || x.type === 0x68) && gone.has(val(x)))));
        if (keep.length !== before) { hit = true; b.kids = keep; const c = get(list, b.id - 1); if (c && c.type === 0x20) c.data = u32(keep.length); if (!keep.length) { put(list, null, b.id); put(list, null, b.id - 1); i = Math.min(i, list.length); } }
      }
      return hit;
    };
    for (const r of this.records) if (r.dir) { const list = r.list ?? parse(r.bytes); if (clean(list)) r.list = list; }
    return gone;
  }
  bytes() {
    let pos = this.head.length; const body = [], dir = [];
    for (const r of this.records) {
      if (!r.dir) { dir.push(new Uint8Array([0, 0x78])); continue; }
      const b = r.list ? recordBytes(r.list) : r.bytes; body.push(b);
      get(r.dir, 4).data = u32(pos); const f = get(r.dir, 6); if (f) f.data = u16((val(f) & 0xff) | (pos & 0xff00));
      dir.push(bytesOf(L(0, 0x88, r.dir))); pos += b.length;
    }
    const d = concat(dir), n = this.records.length, trailer = concat([new Uint8Array([1, 0x20]), u32(n), new Uint8Array([2, 0x20]), u32(n - 1), new Uint8Array([3, 0x90]), u32(d.length + 4), d]);
    const total = pos + 4 + trailer.length, head = this.head.slice(), v = dv(head);
    v.setUint32(8, total, true); v.setUint32(0x1a, pos, true);
    // The header record repeats the file length (block 8) and the directory position (block 0x0a).
    const at = 0x2a; for (const b of blocks(new Bin(head), at + 4, at + v.getUint32(at, true))) { if (b.id === 8 && b.type === 0x20) v.setUint32(b.at, total, true); if (b.id === 0x0a && b.type === 0xb8) v.setUint32(b.at, pos, true); }
    return concat([head, ...body, u32(trailer.length + 4), trailer]);
  }
}

// ---- Office drawing records --------------------------------------------------------------------
const isBox = (r) => (r.ver & 15) === 15;
function readList(u8, from, to, top) {
  const v = dv(u8), out = []; let mark = null;
  for (let o = from; o + 8 <= to;) {
    const r = { ver: v.getUint16(o, true), type: v.getUint16(o + 2, true) }, end = o + 8 + v.getUint32(o + 4, true); if (end > to) throw new Error('The drawing is cut off.');
    if (isBox(r)) r.kids = readList(u8, o + 8, end); else r.data = u8.slice(o + 8, end);
    o = end; if (top) { r.mark = mark; r.tail = u8.slice(o, Math.min(o + 4, to)); mark = r.tail.length === 4 ? dv(r.tail).getUint32(0, true) : null; o += 4; } out.push(r);
  }
  return out;
}
const boxBytes = (r) => { const d = r.kids ? concat(r.kids.map(boxBytes)) : r.data; return concat([u16(r.ver), u16(r.type), u32(d.length), d, r.tail ?? new Uint8Array(0)]); };
export const node = (ver, type, data) => (Array.isArray(data) ? { ver, type, kids: data } : { ver, type, data });
export const kid = (r, type) => r.kids?.find((k) => k.type === type);

/** Property tables (0xf00b and 0xf122): id -> {v, cx}. Bits 14 and 15 of an id mark picture references and trailing data. */
export function readProps(r) { const m = new Map(); if (!r) return m; const v = dv(r.data), n = r.ver >> 4; let o = n * 6; for (let i = 0; i < n; i++) { const id = v.getUint16(i * 6, true), x = v.getUint32(i * 6 + 2, true), p = { id, v: x }; if (id & 0x8000) { p.cx = r.data.slice(o, o + x); o += x; } m.set(id & 0x3fff, p); } return m; }
export function propsNode(type, m) { const l = [...m.values()].sort((a, b) => (a.id & 0x3fff) - (b.id & 0x3fff)); return node((l.length << 4) | 3, type, concat([...l.map((p) => concat([u16(p.id), u32(p.cx ? p.cx.length : p.v)])), ...l.filter((p) => p.cx).map((p) => p.cx)])); }
export const pairs = (ver, type, list) => node(ver, type, concat([u32(4 + list.length * 6), ...list.map(([id, v]) => concat([u16(id), u32(v)]))]));
export const pairOf = (r, id) => { if (!r) return undefined; const v = dv(r.data); for (let o = 4; o + 6 <= r.data.length; o += 6) if (v.getUint16(o, true) === id) return v.getUint32(o + 2, true); return undefined; };

export class Drawing {
  constructor(stm, delay) {
    this.top = readList(stm, 0, stm.length, true); this.delay = [delay ?? new Uint8Array(0)]; this.delayLen = this.delay[0].length;
    this.group = this.top.find((r) => r.type === 0xf000); 
    // A number before each drawing says what it is for: 0 the pages, 1 their backgrounds, 2 the lines and colours of tables.
    // The drawings' own numbers differ from file to file.
    const use = (n) => this.top.find((r) => r.type === 0xf002 && r.mark === n); this.dg = use(0); if (!this.group || !this.dg) throw new Error('The drawing has an unknown layout.');
    this.looks = use(2); this.root = kid(this.dg, 0xf003); this.map = new Map(); this.scan(this.root);
    this.pair = kid([...this.map.values()][0] ?? { kids: [] }, 0xf011)?.ver ?? 0x15a; this.store = kid(this.group, 0xf001);
  }
  seqOf(r) { return pairOf(kid(r.type === 0xf003 ? kid(r, 0xf004) ?? {} : r, 0xf011), 0x6801); }
  scan(g) { for (const r of g.kids) if (r.type === 0xf003 || r.type === 0xf004) { const s = this.seqOf(r); if (s !== undefined) this.map.set(s, r.type === 0xf003 ? kid(r, 0xf004) : r); if (r.type === 0xf003) { if (s !== undefined) (this.boxes ??= new Map()).set(s, r); this.scan(r); } } }
  /** A fresh shape number, claimed in the file-wide table of number blocks. */
  spid(dg = this.dg) {
    const fdgg = kid(this.group, 0xf006), fdg = kid(dg, 0xf008), own = fdg.ver >> 4; let v = dv(fdgg.data); const n = v.getUint32(4, true) - 1; let c = -1;
    for (let i = 0; i < n; i++) if (v.getUint32(16 + i * 8, true) === own && v.getUint32(20 + i * 8, true) < 1024) c = i;
    if (c < 0) { fdgg.data = concat([fdgg.data, u32(own), u32(0)]); v = dv(fdgg.data); v.setUint32(4, n + 2, true); c = n; }
    const cur = v.getUint32(20 + c * 8, true), id = (c + 1) * 1024 + cur; v.setUint32(20 + c * 8, cur + 1, true);
    v.setUint32(0, Math.max(v.getUint32(0, true), id + 1), true); dv(fdg.data).setUint32(4, id, true); return id;
  }
  /** Shape totals, counted from what is really there. */
  count() {
    const n = (r) => (r.type === 0xf004 ? 1 : (r.kids ?? []).reduce((a, k) => a + n(k), 0)), f = dv(kid(this.group, 0xf006).data);
    for (const dg of [this.dg, this.looks]) if (dg) {
      const fdg = dv(kid(dg, 0xf008).data), was = fdg.getUint32(0, true), now = n(kid(dg, 0xf003)) + dg.kids.filter((k) => k.type === 0xf004).length;
      if (dg === this.looks && !this.lookChanged) continue;
      fdg.setUint32(0, now, true); f.setUint32(8, f.getUint32(8, true) + now - was, true);
    }
  }
  /**
   * Table lines and cell colours live in a drawing of their own, one hidden shape for each:
   * a coloured cell names the table and the cell's place in the cell list; a line names the table, its direction and the grid points it joins.
   */
  setLook(seq, fills, lines) {
    this.clearLook(seq); if (!fills.length && !lines.length) return true; if (!this.looks) return false;
    const root = kid(this.looks, 0xf003), props = (type, l) => propsNode(type, new Map(l.map(([id, v]) => [id, { id, v }]))), margins = [[0x81, 0x8ee0], [0x82, 0x8ee0], [0x83, 0x8ee0], [0x84, 0x8ee0]], place = (l) => pairs(this.pair, 0xf010, l.filter(([id, v]) => v || id === 0x6802));
    const add = (p, t, at) => root.kids.push(node(0x0f, 0xf004, [node(0x12, 0xf00a, concat([u32(this.spid(this.looks)), u32(0xa00)])), props(0xf00b, p), props(0xf122, t), place(at)]));
    for (const f of fills) add([[0x181, f.color], [0x183, 0], [0x1bf, 0x1f001c], [0x1ff, 0x80000]], [[0x1bf, 0x600000], [0x1ff, 0x400040]], [[0x6802, seq], [0x2003, f.cell]]);
    for (const l of lines) add([...margins, [0x181, l.color], [0x183, 0xffffffff], [0x1bf, 0x1f001c], [0x1cb, l.w], [0x1d6, 2], [0x1ff, 0x1f0006], [0x201, 0x8000004], [0x384, 0x8ee0], [0x385, 0x8ee0], [0x386, 0x8ee0], [0x387, 0x8ee0]],
      [[0x1bf, 0x600000], [0x1ff, 0x3e00020], ...[0x540, 0x580, 0x5c0, 0x600].flatMap((i) => [[i, 0x8000000], [i + 2, 0x8000007], [i + 0x3f, 0x80000]]), [0x640, 0x8000000], [0x642, 0x8000007]],
      [[0x2001, l.v ? 2 : 1], [0x6802, seq], [0x2004, l.r], [0x2005, l.c], [0x2006, l.r2], [0x2007, l.c2]]);
    this.lookChanged = true; return true;
  }
  clearLook(seq) { if (!this.looks) return 0; const root = kid(this.looks, 0xf003), n = root.kids.length; root.kids = root.kids.filter((k) => !(k.type === 0xf004 && pairOf(kid(k, 0xf010), 0x6802) === seq)); if (root.kids.length !== n) this.lookChanged = true; return n - root.kids.length; }
  /** Adds a PNG or JPEG and returns its 1-based number. The same picture is stored once. */
  addPicture(data, png) {
    const uid = md4(data);
    if (!this.store) { this.store = node(0x0f, 0xf001, []); this.group.kids.splice(this.group.kids.findIndex((k) => k.type === 0xf006) + 1, 0, this.store); }
    const same = this.store.kids.findIndex((k) => k.type === 0xf007 && uid.every((b, i) => k.data[2 + i] === b)); if (same >= 0) { this.use(same + 1); return same + 1; }
    const blip = boxBytes(node(png ? 0x6e00 : 0x46a0, png ? 0xf01e : 0xf01d, concat([uid, new Uint8Array([0xff]), data]))), t = png ? 6 : 5;
    this.store.kids.push(node((t << 4) | 2, 0xf007, concat([new Uint8Array([t, t]), uid, u16(0xff), u32(blip.length), u32(1), u32(this.delayLen), u32(0)])));
    this.store.ver = (this.store.kids.length << 4) | 15; this.delay.push(blip); this.delayLen += blip.length; return this.store.kids.length;
  }
  use(n) { const v = dv(this.store.kids[n - 1].data); v.setUint32(24, v.getUint32(24, true) + 1, true); }
  bytes() { return concat(this.top.map(boxBytes)); }
  delayBytes() { return concat(this.delay); }
}

/** MD4, which the format uses to recognise equal pictures. */
export function md4(data) {
  const n = data.length, len = ((n + 8) >> 6) * 64 + 64, m = new Uint8Array(len), v = dv(m); m.set(data); m[n] = 0x80; v.setUint32(len - 8, n * 8, true); v.setUint32(len - 4, Math.floor(n / 0x20000000), true);
  let a = 0x67452301, b = 0xefcdab89 | 0, c = 0x98badcfe | 0, d = 0x10325476; const rol = (x, s) => (x << s) | (x >>> (32 - s)), x = new Int32Array(16);
  const F = [(p, q, r) => (p & q) | (~p & r), (p, q, r) => (p & q) | (p & r) | (q & r), (p, q, r) => p ^ q ^ r], K = [0, 0x5a827999, 0x6ed9eba1], R = [[3, 7, 11, 19], [3, 5, 9, 13], [3, 9, 11, 15]];
  const O = [[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], [0, 4, 8, 12, 1, 5, 9, 13, 2, 6, 10, 14, 3, 7, 11, 15], [0, 8, 4, 12, 2, 10, 6, 14, 1, 9, 5, 13, 3, 11, 7, 15]];
  for (let o = 0; o < len; o += 64) { for (let i = 0; i < 16; i++) x[i] = v.getInt32(o + i * 4, true); const s = [a, b, c, d]; for (let r = 0; r < 3; r++) for (let i = 0; i < 16; i++) { const t = rol((a + F[r](b, c, d) + x[O[r][i]] + K[r]) | 0, R[r][i & 3]); a = d; d = c; c = b; b = t; } a = (a + s[0]) | 0; b = (b + s[1]) | 0; c = (c + s[2]) | 0; d = (d + s[3]) | 0; }
  const out = new Uint8Array(16), w = dv(out); [a, b, c, d].forEach((q, i) => w.setInt32(i * 4, q, true)); return out;
}
