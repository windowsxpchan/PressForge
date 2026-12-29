/* Publisher "block" records: [id u8][type u8][data]. Knowledge of the format comes from libmspub.
 * This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0.
 * If a copy of the MPL was not distributed with this file, You can obtain one at http://mozilla.org/MPL/2.0/. */
const SIZE = { 0x07: 2, 0x10: 2, 0x12: 2, 0x18: 2, 0x1a: 2, 0x20: 4, 0x22: 4, 0x58: 4, 0x68: 4, 0x70: 4, 0xb8: 4, 0x28: 8, 0x38: 16, 0x48: 24 };
const VAR = new Set([0xc0, 0x80, 0x82, 0x88, 0x8a, 0x90, 0x98, 0xa0]);
export const CONTAINER = 0x88, STRING = 0xc0;

export class Bin {
  constructor(u8) { this.u8 = u8; this.dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength); this.length = u8.length; }
  u8At(o) { return o < this.length ? this.u8[o] : 0; }
  u16(o) { return o + 2 <= this.length ? this.dv.getUint16(o, true) : 0; }
  u32(o) { return o + 4 <= this.length ? this.dv.getUint32(o, true) : 0; }
  i32(o) { return o + 4 <= this.length ? this.dv.getInt32(o, true) : 0; }
}

/** One block at offset o: {id, type, at (data offset), len, end, value}. */
export function block(bin, o) {
  const id = bin.u8At(o), type = bin.u8At(o + 1), at = o + 2;
  if (VAR.has(type)) { const len = Math.max(4, bin.u32(at)); return { id, type, o, at, len, end: at + len, value: 0, nested: true }; }
  const len = SIZE[type] ?? 0;
  return { id, type, o, at, len, end: at + len, value: len === 2 ? bin.u16(at) : len === 4 ? bin.u32(at) : 0 };
}

/** All sibling blocks in [from, to). */
export function blocks(bin, from, to) {
  const out = [];
  for (let o = from; o + 2 <= to && o < bin.length;) { const b = block(bin, o); out.push(b); o = b.end; }
  return out;
}
/** Children of a container block (its data starts with a length word). */
export const kids = (bin, b) => (b.nested ? blocks(bin, b.at + 4, b.end) : []);
/** Blocks of a length-prefixed record at offset o. */
export const record = (bin, o) => blocks(bin, o + 4, o + bin.u32(o));
