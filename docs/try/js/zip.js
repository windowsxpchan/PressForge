/* Minimal ZIP reader and writer on the browser's own deflate. SPDX-License-Identifier: AGPL-3.0-only */
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = (u8) => { let c = ~0; for (const b of u8) c = TABLE[(c ^ b) & 255] ^ (c >>> 8); return ~c >>> 0; };
/** Pictures never change, so their check sums are worked out once. */
const sums = new WeakMap(), sum = (u8) => { let v = sums.get(u8); if (v === undefined) sums.set(u8, (v = crc(u8))); return v; };
const PACKED = /\.(png|jpe?g|webp|gif)$/;
const pipe = async (u8, T, how) => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new T(how))).arrayBuffer());
const enc = new TextEncoder(), dec = new TextDecoder();
export const isZip = (u8) => u8[0] === 0x50 && u8[1] === 0x4b && u8[2] === 3;

/** files: {path: string | Uint8Array}. The first entry is stored uncompressed when `storeFirst` is set. */
export async function zip(files, storeFirst = false) {
  const parts = [], dir = []; let at = 0;
  const list = await Promise.all(Object.entries(files).map(async ([name, v], i) => { const raw = typeof v === 'string' ? enc.encode(v) : v, z = (storeFirst && !i) || PACKED.test(name) ? raw : await pipe(raw, CompressionStream, 'deflate-raw'); return { name: enc.encode(name), raw, data: z.length < raw.length ? z : raw, m: z.length < raw.length ? 8 : 0 }; }));
  for (const f of list) {
    const h = new Uint8Array(30 + f.name.length), v = new DataView(h.buffer), c = new Uint8Array(46 + f.name.length), d = new DataView(c.buffer);
    const common = (view, o) => { view.setUint16(o, 20, true); view.setUint16(o + 2, 0x800, true); view.setUint16(o + 4, f.m, true); view.setUint32(o + 6, 0x00210000, true); view.setUint32(o + 10, sum(f.raw), true); view.setUint32(o + 14, f.data.length, true); view.setUint32(o + 18, f.raw.length, true); view.setUint16(o + 22, f.name.length, true); };
    v.setUint32(0, 0x04034b50, true); common(v, 4); h.set(f.name, 30);
    d.setUint32(0, 0x02014b50, true); d.setUint16(4, 20, true); common(d, 6); d.setUint32(42, at, true); c.set(f.name, 46);
    parts.push(h, f.data); dir.push(c); at += h.length + f.data.length;
  }
  const size = dir.reduce((s, c) => s + c.length, 0), e = new Uint8Array(22), v = new DataView(e.buffer);
  v.setUint32(0, 0x06054b50, true); v.setUint16(8, dir.length, true); v.setUint16(10, dir.length, true); v.setUint32(12, size, true); v.setUint32(16, at, true);
  return new Uint8Array(await new Blob([...parts, ...dir, e]).arrayBuffer());
}
/** Only the file names, without unpacking anything. */
export function names(u8) {
  const v = new DataView(u8.buffer, u8.byteOffset, u8.length), out = {}; let e = u8.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) return out;
  for (let i = 0, o = v.getUint32(e + 16, true), n = v.getUint16(e + 10, true); i < n && o + 46 <= u8.length; i++) { const nl = v.getUint16(o + 28, true); out[dec.decode(u8.subarray(o + 46, o + 46 + nl))] = true; o += 46 + nl + v.getUint16(o + 30, true) + v.getUint16(o + 32, true); } return out;
}
export async function unzip(u8) {
  const v = new DataView(u8.buffer, u8.byteOffset, u8.length), out = {}; let e = u8.length - 22;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('This file is damaged: its table of contents is missing.');
  for (let i = 0, o = v.getUint32(e + 16, true), n = v.getUint16(e + 10, true); i < n; i++) {
    const m = v.getUint16(o + 10, true), z = v.getUint32(o + 20, true), sum = v.getUint32(o + 16, true), nl = v.getUint16(o + 28, true), h = v.getUint32(o + 42, true), name = dec.decode(u8.subarray(o + 46, o + 46 + nl));
    const at = h + 30 + v.getUint16(h + 26, true) + v.getUint16(h + 28, true), data = u8.subarray(at, at + z);
    out[name] = m === 8 ? await pipe(data, DecompressionStream, 'deflate-raw') : data.slice();
    if (crc(out[name]) !== sum) throw new Error('This file is damaged: "' + name + '" does not match its checksum.');
    o += 46 + nl + v.getUint16(o + 30, true) + v.getUint16(o + 32, true);
  }
  return out;
}
