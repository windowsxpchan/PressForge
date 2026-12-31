/* SPDX-License-Identifier: AGPL-3.0-only
 * OLE compound file (MS-CFB) reader and writer. */
const FREE = 0xffffffff, END = 0xfffffffe, FATSECT = 0xfffffffd, DIFSECT = 0xfffffffc, NONE = 0xffffffff;
const MAGIC = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];

export const isCfb = (u8) => u8.length > 512 && MAGIC.every((b, i) => u8[i] === b);

export function readCfb(input) {
  const u8 = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (!isCfb(u8)) throw new Error('This is not an OLE compound file.');
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  const u32 = (o) => (o + 4 <= u8.length ? dv.getUint32(o, true) : FREE);
  const shift = dv.getUint16(30, true), miniShift = dv.getUint16(32, true);
  if (shift < 7 || shift > 16 || miniShift < 4 || miniShift >= shift) throw new Error('The file header is damaged.');
  const ss = 1 << shift, ms = 1 << miniShift, cutoff = u32(56);
  const at = (s) => (s + 1) * ss;
  const maxSectors = Math.ceil(u8.length / ss);

  const fatSectors = [];
  for (let i = 0; i < 109; i++) { const s = u32(76 + i * 4); if (s < DIFSECT) fatSectors.push(s); }
  for (let s = u32(68), n = 0; s < DIFSECT && n <= maxSectors; n++) {
    for (let i = 0; i < ss / 4 - 1; i++) { const f = u32(at(s) + i * 4); if (f < DIFSECT) fatSectors.push(f); }
    s = u32(at(s) + ss - 4);
  }
  const table = (sectors) => {
    const t = new Uint32Array(sectors.length * (ss / 4));
    sectors.forEach((s, i) => { for (let j = 0; j < ss / 4; j++) t[i * (ss / 4) + j] = u32(at(s) + j * 4); });
    return t;
  };
  const fat = table(fatSectors.slice(0, maxSectors));
  const chain = (start, t) => {
    const out = [], seen = new Set();
    for (let s = start; s < DIFSECT && s < t.length && !seen.has(s); s = t[s]) { seen.add(s); out.push(s); }
    return out;
  };
  const gather = (sectors, size, src, offsetOf, unit) => {
    const out = new Uint8Array(Math.min(size, sectors.length * unit));
    sectors.forEach((s, i) => {
      if (i * unit >= out.length) return;
      const o = offsetOf(s);
      out.set(src.subarray(o, Math.min(o + unit, o + out.length - i * unit)), i * unit);
    });
    return out;
  };
  const dirChain = chain(u32(48), fat);
  const dir = gather(dirChain, dirChain.length * ss, u8, at, ss);
  const ddv = new DataView(dir.buffer);
  const entries = [];
  for (let o = 0; o + 128 <= dir.length; o += 128) {
    const len = Math.min(ddv.getUint16(o + 64, true), 64);
    let name = '';
    for (let i = 0; i + 2 < len; i += 2) name += String.fromCharCode(ddv.getUint16(o + i, true));
    entries.push({
      name, type: dir[o + 66], left: ddv.getUint32(o + 68, true), right: ddv.getUint32(o + 72, true), child: ddv.getUint32(o + 76, true),
      clsid: dir.slice(o + 80, o + 96), state: ddv.getUint32(o + 96, true), times: dir.slice(o + 100, o + 116),
      start: ddv.getUint32(o + 116, true), size: ddv.getUint32(o + 120, true),
    });
  }
  const root = entries[0];
  if (!root) throw new Error('The file directory is damaged.');
  const miniFat = table(chain(u32(60), fat));
  const mini = gather(chain(root.start, fat), root.size, u8, at, ss);

  const streams = new Map(), storages = new Map([['', root]]), seen = new Set();
  const walk = (id, prefix) => {
    const stack = [id];
    while (stack.length) {
      const i = stack.pop();
      if (i === NONE || i >= entries.length || seen.has(i)) continue;
      seen.add(i);
      const e = entries[i], path = prefix + e.name;
      stack.push(e.left, e.right);
      if (e.type === 2) {
        const small = e.size < cutoff;
        streams.set(path, small
          ? gather(chain(e.start, miniFat), e.size, mini, (s) => s * ms, ms)
          : gather(chain(e.start, fat), e.size, u8, at, ss));
      } else if (e.type === 1) { storages.set(path, e); walk(e.child, path + '/'); }
    }
  };
  walk(root.child, '');
  return { streams, storages };
}

/** Builds a fresh version-3 compound file from a {streams, storages} pair. */
export function writeCfb({ streams, storages }) {
  const SS = 512, MS = 64, CUT = 4096;
  const node = (name, type, meta) => ({ name, type, meta, kids: [], left: NONE, right: NONE, child: NONE, start: type === 2 ? END : 0, size: 0 });
  const root = node('Root Entry', 5, storages.get(''));
  const dirs = new Map([['', root]]);
  const ensure = (path) => {
    if (dirs.has(path)) return dirs.get(path);
    const cut = path.lastIndexOf('/');
    const n = node(path.slice(cut + 1), 1, storages.get(path));
    dirs.set(path, n);
    ensure(cut < 0 ? '' : path.slice(0, cut)).kids.push(n);
    return n;
  };
  for (const p of storages.keys()) ensure(p);
  for (const [p, data] of streams) {
    const cut = p.lastIndexOf('/');
    const n = node(p.slice(cut + 1), 2);
    n.data = data; n.size = data.length;
    ensure(cut < 0 ? '' : p.slice(0, cut)).kids.push(n);
  }
  // Directory order: shorter names first, then upper-cased code units.
  const cmp = (a, b) => {
    if (a.name.length !== b.name.length) return a.name.length - b.name.length;
    const x = a.name.toUpperCase(), y = b.name.toUpperCase();
    return x < y ? -1 : x > y ? 1 : 0;
  };
  const list = [];
  const number = (n) => { n.id = list.length; list.push(n); n.kids.sort(cmp).forEach(number); };
  number(root);
  // A balanced tree whose deepest incomplete level is red satisfies the red-black rules.
  for (const n of list) {
    const depthMax = Math.floor(Math.log2(n.kids.length + 1));
    const build = (lo, hi, d) => {
      if (lo > hi) return NONE;
      const m = (lo + hi) >> 1, k = n.kids[m];
      k.red = d >= depthMax;
      k.left = build(lo, m - 1, d + 1); k.right = build(m + 1, hi, d + 1);
      return k.id;
    };
    n.child = build(0, n.kids.length - 1, 0);
  }
  const sectors = [], fat = [], miniFat = [], miniParts = [];
  const put = (data) => {
    if (!data.length) return END;
    const first = sectors.length, count = Math.ceil(data.length / SS);
    for (let i = 0; i < count; i++) {
      const s = new Uint8Array(SS); s.set(data.subarray(i * SS, (i + 1) * SS)); sectors.push(s);
      fat.push(i + 1 < count ? first + i + 1 : END);
    }
    return first;
  };
  for (const n of list) {
    if (n.type !== 2 || !n.size) continue;
    if (n.size >= CUT) { n.start = put(n.data); continue; }
    n.start = miniFat.length;
    const count = Math.ceil(n.size / MS);
    for (let i = 0; i < count; i++) {
      const s = new Uint8Array(MS); s.set(n.data.subarray(i * MS, (i + 1) * MS)); miniParts.push(s);
      miniFat.push(i + 1 < count ? n.start + i + 1 : END);
    }
  }
  const mini = new Uint8Array(miniParts.length * MS);
  miniParts.forEach((p, i) => mini.set(p, i * MS));
  root.start = put(mini); root.size = mini.length;
  const words = (arr) => {
    const padded = new Uint32Array(Math.ceil(arr.length / 128) * 128).fill(FREE); padded.set(arr);
    const b = new Uint8Array(padded.length * 4), v = new DataView(b.buffer);
    padded.forEach((x, i) => v.setUint32(i * 4, x, true));
    return b;
  };
  const miniFatBytes = words(miniFat), miniFatStart = put(miniFatBytes);
  const dirBytes = new Uint8Array(Math.ceil(list.length / 4) * SS), d = new DataView(dirBytes.buffer);
  for (let i = 0; i < dirBytes.length / 128; i++) {
    const o = i * 128, n = list[i];
    if (!n) { for (const k of [68, 72, 76]) d.setUint32(o + k, NONE, true); continue; }
    for (let j = 0; j < n.name.length; j++) d.setUint16(o + j * 2, n.name.charCodeAt(j), true);
    d.setUint16(o + 64, (n.name.length + 1) * 2, true);
    dirBytes[o + 66] = n.type; dirBytes[o + 67] = n.red ? 0 : 1;
    d.setUint32(o + 68, n.left, true); d.setUint32(o + 72, n.right, true); d.setUint32(o + 76, n.child, true);
    if (n.meta) { dirBytes.set(n.meta.clsid, o + 80); d.setUint32(o + 96, n.meta.state, true); dirBytes.set(n.meta.times, o + 100); }
    d.setUint32(o + 116, n.start, true); d.setUint32(o + 120, n.size, true);
  }
  const dirStart = put(dirBytes);
  let nFat = 0, nDif = 0;
  for (;;) {
    const f = Math.ceil((sectors.length + nFat + nDif) / 128), x = Math.max(0, Math.ceil((f - 109) / 127));
    if (f === nFat && x === nDif) break;
    nFat = f; nDif = x;
  }
  const fatStart = sectors.length, difStart = fatStart + nFat;
  for (let i = 0; i < nFat; i++) fat.push(FATSECT);
  for (let i = 0; i < nDif; i++) fat.push(DIFSECT);
  const fatBytes = words(fat);
  const out = new Uint8Array((1 + sectors.length + nFat + nDif) * SS), v = new DataView(out.buffer);
  out.set(MAGIC); v.setUint16(24, 0x3e, true); v.setUint16(26, 3, true); v.setUint16(28, 0xfffe, true);
  v.setUint16(30, 9, true); v.setUint16(32, 6, true); v.setUint32(44, nFat, true); v.setUint32(48, dirStart, true);
  v.setUint32(56, CUT, true); v.setUint32(60, miniFat.length ? miniFatStart : END, true); v.setUint32(64, miniFatBytes.length / SS, true);
  v.setUint32(68, nDif ? difStart : END, true); v.setUint32(72, nDif, true);
  for (let i = 0; i < 109; i++) v.setUint32(76 + i * 4, i < nFat ? fatStart + i : FREE, true);
  sectors.forEach((s, i) => out.set(s, (i + 1) * SS));
  out.set(fatBytes, (fatStart + 1) * SS);
  for (let i = 0; i < nDif; i++) {
    const o = (difStart + i + 1) * SS;
    for (let j = 0; j < 127; j++) { const k = 109 + i * 127 + j; v.setUint32(o + j * 4, k < nFat ? fatStart + k : FREE, true); }
    v.setUint32(o + 508, i + 1 < nDif ? difStart + i + 1 : END, true);
  }
  return out;
}
