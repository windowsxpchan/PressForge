/* The Quill text stream: stories, character/paragraph properties, fonts, links.
 * Reading follows libmspub; the page-table rebuild is original work for PressForge.
 * This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0.
 * If a copy of the MPL was not distributed with this file, You can obtain one at http://mozilla.org/MPL/2.0/. */
import { Bin, block, blocks, kids, record } from './blocks.js';

const PT = 12700; // EMU per point
const tag = (bin, o) => String.fromCharCode(bin.u8At(o), bin.u8At(o + 1), bin.u8At(o + 2), bin.u8At(o + 3));
const utf16 = (u8) => { let s = ''; for (let i = 0; i + 1 < u8.length; i += 2) s += String.fromCharCode(u8[i] | (u8[i + 1] << 8)); return s; };
const utf16Bytes = (s) => { const b = new Uint8Array(s.length * 2); for (let i = 0; i < s.length; i++) { b[i * 2] = s.charCodeAt(i) & 255; b[i * 2 + 1] = s.charCodeAt(i) >> 8; } return b; };

/** A flag block is "on" for types 0x0a/0x08/0x78 and explicitly "off" for 0x02. */
const flag = (b) => (b.type === 0x02 || b.type === 0x00 ? false : true);

export function charProps(bin, list) {
  const s = {};
  for (const b of list) {
    switch (b.id) {
      case 0x02: s.b = flag(b); break;
      case 0x03: s.i = flag(b); break;
      case 0x04: s.outline = flag(b); break;
      case 0x05: s.shadow = flag(b); break;
      case 0x0c: s.size = b.value / PT; break;
      case 0x0f: s.sup = [0, 1, -1][b.value & 0xff] ?? 0; break;
      case 0x12: s.lang = b.value; break;
      case 0x13: s.smallCaps = flag(b); break;
      case 0x14: s.caps = flag(b); break;
      case 0x1e: s.u = b.value & 0xff; break;
      case 0x1f: s.track = b.value & 0xffff; break;
      case 0x20: s.scale = b.value / 10; break;
      case 0x2e: s.colorIndex = b.value; break;
      case 0x44: { const c = kids(bin, b).find((k) => k.id === 0); if (c) s.colorIndex = c.value; break; }
      case 0x24: { const g = kids(bin, b).find((k) => k.nested); const f = g && kids(bin, g)[0]; if (f) s.fontIndex = f.value; break; }
    }
  }
  return s;
}

const ALIGN = { 0: 'left', 1: 'right', 2: 'center', ...Object.fromEntries([3, 4, 5, 6, 7, 8, 9].map((v) => [v, 'justify'])) }; // 3 to 9 are kinds of justified text.
export function paraProps(bin, list) {
  const s = {};
  let bullet = 0, isList = false, numType = 0, restart, delim;
  for (const b of list) {
    switch (b.id) {
      case 0x04: s.align = ALIGN[b.value & 0xff] ?? 'left'; break;
      case 0x19: s.style = b.value; break;
      case 0x34:
        if (b.value & 1) s.leading = { pt: (b.value - 1) / 8 / PT };
        else if (b.value & 2) s.leading = { sp: (b.value - 2) / 914400 * 72 / 96 };
        break;
      case 0x12: s.before = b.value / PT; break;
      case 0x13: s.after = b.value / PT; break;
      case 0x0c: s.first = (b.value | 0) / PT; break;
      case 0x0d: s.left = (b.value | 0) / PT; break;
      case 0x0e: s.right = (b.value | 0) / PT; break;
      case 0x08: s.dropLines = b.value; break;
      case 0x2d: s.dropLetters = b.value; break;
      case 0x15: restart = b.value; break;
      case 0x58: delim = b.value; break;
      case 0x32: {
        const arr = kids(bin, b).find((k) => k.id === 0x28 && k.nested);
        if (arr) s.tabs = kids(bin, arr).filter((k) => k.nested).map((k) => kids(bin, k).find((t) => t.id === 0)).filter(Boolean).map((t) => t.value / PT);
        break;
      }
      case 0x57:
        isList = true;
        for (const k of kids(bin, b)) { if (k.id === 0) numType = k.value; else if (k.id === 1) bullet = k.value; }
        break;
    }
  }
  if (isList) s.list = bullet ? { bullet: String.fromCodePoint(bullet > 0x10ffff ? 0x2022 : bullet) } : { num: numType, start: restart, delim };
  return s;
}

export function readQuill(u8) {
  const bin = new Bin(u8);
  if (tag(bin, 0) !== 'CHNK') throw new Error('The text stream has an unknown layout.');
  const dirs = [], chunks = [], seen = new Set();
  for (let o = 0x18; o !== 0xffffffff && o + 8 <= u8.length && !seen.has(o);) {
    seen.add(o);
    const cap = bin.u16(o), n = bin.u16(o + 2), next = bin.u32(o + 4);
    dirs.push({ at: o, cap, n, next });
    for (let i = 0, p = o + 8; i < n && p + 24 <= u8.length; i++, p += 24) {
      chunks.push({ entry: p, raw: u8.slice(p, p + 24), name: tag(bin, p + 2), id: bin.u16(p + 6), at: bin.u32(p + 16), len: bin.u32(p + 20) });
    }
    o = next;
  }
  const find = (n) => chunks.filter((c) => c.name === n);
  const textChunk = find('TEXT')[0], strs = find('STRS')[0], syid = find('SYID')[0];
  const q = { u8, bin, dirs, chunks, fonts: [], colors: [], charDefaults: [], paraDefaults: [], stories: [], chars: [], paras: [], textAt: textChunk?.at ?? 0 };
  if (!textChunk || !strs || !syid) return q;
  q.text = utf16(u8.subarray(textChunk.at, textChunk.at + textChunk.len));

  const nStr = bin.u32(strs.at), nId = bin.u32(syid.at + 4);
  q.strsAt = strs.at + 4 + bin.u32(strs.at + 4);
  for (let i = 0, start = 0; i < Math.min(nStr, nId, 65536); i++) {
    const len = bin.u32(q.strsAt + i * 4);
    q.stories.push({ id: bin.u32(syid.at + 8 + i * 4), index: i, start, len });
    start += len;
  }
  for (const c of find('TCD ')) {
    const n = Math.min(bin.u32(c.at) + 1, c.len / 4), s = q.stories[c.id];
    if (s) s.cellEnds = Array.from({ length: n }, (_, i) => bin.u32(c.at + 12 + i * 4));
  }
  for (const c of find('TOKN')) { const s = q.stories[c.id]; if (s) s.links = readTokens(bin, c); }
  for (const c of find('FONT')) {
    const n = Math.min(bin.u32(c.at + 4), 65536);
    for (let i = 0, p = c.at + 20 + 4 * n; i < n && p < c.at + c.len; i++) {
      const l = bin.u16(p); q.fonts.push(utf16(u8.subarray(p + 2, p + 2 + l * 2)).replace(/\0.*$/, '')); p += 6 + l * 2;
    }
  }
  for (const c of find('PL  ')) {
    const n = Math.min(bin.u32(c.at), 65536);
    for (let i = 0, p = c.at + 12; i < n && p < c.at + c.len; i++) {
      const b = record(bin, p).find((k) => k.id === 1); if (b) q.colors.push(b.value); p += Math.max(4, bin.u32(p));
    }
  }
  const styles = find('STSH')[1];
  if (styles) {
    const n = Math.min(bin.u32(styles.at + 4), 65536);
    for (let i = 0; i < n; i++) {
      const o = styles.at + 20 + bin.u32(styles.at + 20 + i * 4) + 2, list = record(bin, o);
      if (i % 2 === 0) q.charDefaults.push(charProps(bin, list)); else q.paraDefaults.push(paraProps(bin, list));
    }
  }
  const pages = (name, out) => {
    for (const c of find(name).sort((a, b) => a.at - b.at)) {
      const n = bin.u16(c.at);
      if (8 + n * 6 > 512) continue;
      for (let i = 0; i < n; i++) {
        const o = c.at + bin.u16(c.at + 8 + n * 4 + i * 2), len = Math.max(4, bin.u32(o));
        out.push({ end: (bin.u32(c.at + 8 + i * 4) - textChunk.at) / 2, blob: u8.slice(o, o + len) });
      }
    }
  };
  pages('FDPC', q.chars); pages('FDPP', q.paras);
  const parse = (fn) => (e) => { const b = new Bin(e.blob); e.props = fn(b, blocks(b, 4, e.blob.length)); };
  q.chars.forEach(parse(charProps)); q.paras.forEach(parse(paraProps));
  return q;
}

/**
 * A link or field table: count, a constant, a mark, the start of each token and the end of the story, then a span and an
 * address number for each token. Spans leave out whatever repeats the span before them.
 */
function tokenTable(bin, at) {
  const n = bin.u32(at), starts = Array.from({ length: n }, (_, i) => bin.u32(at + 12 + i * 4)); let o = at + 16 + n * 4;
  const read = () => {
    const was = {};
    return starts.map(() => { const l = bin.u32(o); if (l < 4 || o + l > bin.length) throw new Error('A link table in this file has an unknown layout.'); for (let p = o + 4; p + 6 <= o + l; p += 6) was[bin.u16(p)] = bin.u32(p + 2); o += l; return { ...was }; });
  };
  const spans = read(), refs = read();
  return { starts, spans, refs, end: o };
}
const TYPE = 0x2200, LEN = 0x2201;

/** Writes a link table again for edited text. moved: a {start, len} for each token, or null where its words are gone. */
function retoken(bin, bytes, at, moved, storyLen) {
  const t = tokenTable(bin, at), keep = moved.flatMap((m, i) => (m ? [i] : [])).sort((a, b) => moved[a].start - moved[b].start).filter((i, n, all) => !n || moved[i].start >= moved[all[n - 1]].start + moved[all[n - 1]].len); if (!keep.length) return null;
  const write = (list) => { let was = {}; return list.map((e) => { const set = Object.keys(e).filter((k) => e[k] !== was[k]).map(Number).sort((a, b) => a - b); was = e; return concat([u32le(4 + set.length * 6), ...set.map((k) => concat([new Uint8Array([k & 255, k >> 8]), u32le(e[k])]))]); }); };
  return concat([u32le(keep.length), bytes.slice(4, 12), ...keep.map((i) => u32le(moved[i].start)), u32le(storyLen), ...write(keep.map((i) => ({ ...t.spans[i], [LEN]: moved[i].len }))), ...write(keep.map((i) => t.refs[i])), bytes.slice(t.end - at)]);
}

/** Hyperlink tokens: positions in the story plus the target strings. */
function readTokens(bin, c) {
  const n = bin.u32(c.at);
  if (!n || n > 4096 || c.at + 12 + n * 4 > bin.length) return [];
  const starts = Array.from({ length: n }, (_, i) => bin.u32(c.at + 12 + i * 4));
  // The addresses follow the spans: a header of 20 bytes, a table of offsets, then length-prefixed UTF-16 strings.
  let t; try { t = tokenTable(bin, c.at); } catch { return starts.map((start) => ({ start })); }
  const base = t.end + 20, count = bin.u32(t.end + 4);
  const address = (k) => {
    if (k === undefined || k >= count || base + k * 4 + 4 > bin.length) return undefined;
    const o = base + bin.u32(base + k * 4); if (o + 2 > bin.length) return undefined;
    const l = bin.u16(o); if (l < 4 || l > 2048 || o + 2 + l * 2 > bin.length) return undefined;
    const s = utf16(bin.u8.subarray(o + 2, o + 2 + l * 2)); return /^(https?:|mailto:|ftp:|file:|\\\\|[A-Za-z]:\\)[\x20-\uffff]*$/.test(s) ? s : undefined;
  };
  return starts.map((start, i) => ({ start, len: t.spans[i][LEN], kind: t.spans[i][TYPE], url: address(t.refs[i][TYPE]) }));
}

// ---- writing ---------------------------------------------------------------------------------

const concat = (parts) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out; };
const u32le = (v) => new Uint8Array([v, v >> 8, v >> 16, v >> 24]);

/** Splits entries into 512-byte property pages. `firstByte` is the absolute offset of the text. */
function buildPages(entries, textAt) {
  const pages = [];
  let start = 0, i = 0;
  while (i < entries.length) {
    const page = [], offs = [], used = new Map();
    let low = 512;
    while (i < entries.length) {
      const key = entries[i].blob.join();
      let off = used.get(key), nextLow = low;
      if (off === undefined) { nextLow = (low - entries[i].blob.length) & ~1; off = nextLow; }
      if (8 + (page.length + 1) * 6 > nextLow) break;
      used.set(key, off); low = nextLow; page.push(entries[i]); offs.push(off); i++;
    }
    if (!page.length) throw new Error('A text style is too large to store.');
    const b = new Uint8Array(512), v = new DataView(b.buffer), n = page.length;
    v.setUint16(0, n, true); v.setUint16(2, 1, true); v.setUint32(4, start, true);
    page.forEach((e, k) => { v.setUint32(8 + k * 4, textAt + e.end * 2, true); v.setUint16(8 + n * 4 + k * 2, offs[k], true); b.set(e.blob, offs[k]); });
    const end = textAt + page[n - 1].end * 2;
    pages.push({ bytes: b, start, end }); start = end;
  }
  return pages;
}

/** The directory entry of a cell list, modelled on the entry of the story list. */
const tcdEntry = (strs) => { const e = strs.slice(); e.set([0x54, 0x43, 0x44, 0x20], 2); return e; };

/** Story lengths, story numbers and per-frame layout notes, rebuilt for a new set of stories. */
function reshape(q, c, stories) {
  const { bin, u8 } = q, n = stories.length, old = q.stories.length;
  if (c.name === 'SYID') return concat([u32le(Math.max(bin.u32(c.at), ...stories.map((s) => s.id))), u32le(n), ...stories.map((s) => u32le(s.id))]);
  if (c.name === 'STRS') {
    const end = c.at + c.len, notes = []; let o = q.strsAt + old * 4; const gap = u8.slice(o, o + 4); o += 4;
    while (o + 4 <= end && notes.length < old) { const l = Math.max(4, bin.u32(o)); notes.push(u8.slice(o, o + l)); o += l; }
    return concat([u32le(n), u8.slice(c.at + 4, q.strsAt), ...stories.map((s) => u32le(s.len)), gap, ...stories.map((s, i) => (i ? (s.src ? notes[s.src] : null) ?? u32le(4) : notes[0] ?? u32le(4))), u8.slice(o, end)]);
  }
  // MCLD: the highest layout number, the number of stories, their layout numbers (the page records name the same ones), a header per story, then one note per text frame.
  const count = bin.u32(c.at + 4), list = []; let o = c.at + 8 + count * 4;
  for (let i = 0; i < count; i++) { const hl = bin.u32(o), head = u8.slice(o, o + hl); o += hl; const k = bin.u32(o), notes = []; o += 4; for (let j = 0; j < k; j++) { const l = Math.max(4, bin.u32(o)); notes.push(u8.slice(o, o + l)); o += l; } list.push({ head, notes }); }
  const model = list.find((x) => x.notes.length) ?? list[0]; if (!model) throw new Error('The text stream has no story to model new text on.');
  const was = Array.from({ length: count }, (_, i) => bin.u32(c.at + 8 + i * 4)); let top = Math.max(bin.u32(c.at), ...stories.map((s) => s.layout ?? 0));
  // Publisher looks numbers up in rising order, which need not be the order of the stories.
  const rows = stories.map((s) => { const num = s.layout ?? was[s.src] ?? ++top; return { s, num, m: list[was.indexOf(num)] }; }).sort((a, b) => a.num - b.num);
  return concat([u32le(rows.at(-1).num), u32le(n), ...rows.map((r) => u32le(r.num)), ...rows.map(({ s, m }) => {
    m ??= { head: model.head, notes: model.notes.slice(0, 1) }; const want = s.frames ?? m.notes.length, notes = Array.from({ length: want }, (_, i) => m.notes[i] ?? m.notes.at(-1) ?? model.notes[0]);
    return concat([m.head, u32le(notes.length), ...notes]);
  }), u8.slice(o, c.at + c.len)]);
}

/** Appends font names: a table of offsets, then {length, name, number} for each font. */
function addFonts(bytes, names) {
  const v = new DataView(bytes.buffer, bytes.byteOffset), n = v.getUint32(4, true), k = names.length, offs = Array.from({ length: n }, (_, i) => v.getUint32(20 + i * 4, true) + k * 4), entries = []; let at = bytes.length - 20 + k * 4, id = 0;
  for (let p = 20 + 4 * n; p + 6 <= bytes.length;) { const l = v.getUint16(p, true); id = Math.max(id, v.getUint16(p + 2 + l * 2, true)); p += 6 + l * 2; }
  for (const name of names) { const e = concat([new Uint8Array([name.length, name.length >> 8]), utf16Bytes(name), u32le(++id)]); offs.push(at); at += e.length; entries.push(e); }
  return concat([u32le(at), u32le(n + k), bytes.slice(8, 20), ...offs.map(u32le), bytes.slice(20 + 4 * n), ...entries]);
}

/**
 * Rebuilds the stream.
 * edits: { text, reshape?, stories:[{len, id, layout?, src?, frames?, cellEnds?, links?:[{start,len}|null]}], extraFonts:[name], chars:[{end, blob}], paras:[{end, blob}], extraColors:[rgb] }
 * Every chunk we do not understand is copied unchanged.
 */
export function writeQuill(q, edits) {
  const { bin, u8 } = q;
  const cpages = buildPages(edits.chars, q.textAt), ppages = buildPages(edits.paras, q.textAt);
  const bte = (old, pages, offs) => {
    const n = pages.length, b = new Uint8Array(16 + n * 8), v = new DataView(b.buffer);
    b.set(u8.subarray(old.at, old.at + 12)); v.setUint32(0, n, true);
    pages.forEach((p, i) => { v.setUint32(12 + i * 4, i ? p.start : 0, true); v.setUint32(16 + n * 4 + i * 4, offs[i], true); });
    v.setUint32(12 + n * 4, pages[n - 1].end, true);
    return b;
  };
  // Regions keep their original order; anything between chunks travels with the chunk before it.
  const order = [...q.chunks].sort((a, b) => a.at - b.at), dirAts = q.dirs.slice(1).map((d) => d.at);
  const items = [];
  let doneC = false, doneP = false, streamPos = 512;
  order.forEach((c, i) => {
    if (c.name === 'FDPC' || c.name === 'FDPP') {
      const isC = c.name === 'FDPC';
      if (isC ? doneC : doneP) return;
      if (isC) doneC = true; else doneP = true;
      (isC ? cpages : ppages).forEach((p, k) => items.push({ name: c.name, id: k, raw: c.raw, bytes: p.bytes, page: true }));
      return;
    }
    let bytes = u8.slice(c.at, c.at + c.len), id = c.id;
    const v = new DataView(bytes.buffer);
    if (c.name === 'TEXT') bytes = utf16Bytes(edits.text);
    if (c.name === 'STRS' && !edits.reshape) edits.stories.forEach((s, k) => v.setUint32(q.strsAt - c.at + k * 4, s.len, true));
    if (edits.reshape && ['STRS', 'SYID', 'MCLD'].includes(c.name)) bytes = reshape(q, c, edits.stories);
    if (edits.reshape && (c.name === 'TCD ' || c.name === 'TOKN')) { const to = edits.stories.findIndex((s) => s.src === c.id); if (to < 0) return; id = to; }
    if (c.name === 'FONT' && edits.extraFonts?.length) bytes = addFonts(bytes, edits.extraFonts);
    if (c.name === 'TCD ') edits.stories[id]?.cellEnds?.forEach((e, k) => v.setUint32(12 + k * 4, e, true));
    if (c.name === 'TOKN' && edits.stories[id]?.links) { bytes = retoken(bin, bytes, c.at, edits.stories[id].links, edits.stories[id].len); if (!bytes) return; }
    if (c.name === 'PL  ' && edits.extraColors?.length) {
      v.setUint32(0, v.getUint32(0, true) + edits.extraColors.length, true);
      bytes = concat([bytes, ...edits.extraColors.map((rgb) => concat([u32le(18), new Uint8Array([1, 0x22]), u32le(rgb), new Uint8Array([6, 0x82]), u32le(6), new Uint8Array(2)]))]);
    }
    // Trailing bytes up to the next chunk (for example the 20-byte tail of link tables).
    const next = order[i + 1]?.at ?? Infinity, stop = Math.min(next, ...dirAts.filter((d) => d >= c.at + c.len), u8.length);
    const nextIsPage = /^FDP/.test(order[i + 1]?.name ?? '');
    const tail = !nextIsPage && stop === next && next - (c.at + c.len) < 512 ? u8.slice(c.at + c.len, next) : new Uint8Array(0);
    items.push({ name: c.name, id, raw: c.raw, bytes, tail, chunk: c });
    // New tables need their own list of cell ends.
    if (c.name === 'STRS' && edits.reshape) edits.stories.forEach((s, k) => { if (s.src === undefined && s.cellEnds) items.push({ name: 'TCD ', id: k, raw: tcdEntry(c.raw), bytes: concat([u32le(s.cellEnds.length - 1), u32le(0), u32le(0xff00), ...s.cellEnds.map(u32le)]) }); });
  });
  for (const it of items) {
    if (it.page) streamPos = Math.ceil(streamPos / 512) * 512;
    it.at = streamPos; streamPos += it.bytes.length + (it.tail?.length ?? 0);
  }
  const atOf = (name) => items.filter((x) => x.name === name).map((x) => x.at);
  for (const it of items) {
    if (it.name === 'BTEC') it.fresh = bte(it.chunk, cpages, atOf('FDPC'));
    if (it.name === 'BTEP') it.fresh = bte(it.chunk, ppages, atOf('FDPP'));
  }
  // BTE tables may have changed size: lay out once more with the final sizes.
  streamPos = 512;
  for (const it of items) {
    if (it.fresh) it.bytes = it.fresh;
    if (it.page) streamPos = Math.ceil(streamPos / 512) * 512;
    it.at = streamPos; streamPos += it.bytes.length + (it.tail?.length ?? 0);
  }
  for (const it of items) if (it.fresh) it.bytes = bte(it.chunk, it.name === 'BTEC' ? cpages : ppages, atOf(it.name === 'BTEC' ? 'FDPC' : 'FDPP'));

  // Chunk directory, in the original listing order.
  const rank = new Map(); q.chunks.forEach((c, i) => { if (!rank.has(c.name)) rank.set(c.name, i); });
  const strsRank = rank.get('STRS') ?? 0, rankOf = (x) => rank.get(x.name) ?? strsRank - 0.5, listed = [...items].sort((a, b) => rankOf(a) - rankOf(b) || a.id - b.id);
  const caps = q.dirs.map((d) => d.n);
  // Publisher keeps 19 entries in the first directory page and 20 in the others; a 20th in the first makes it refuse the file.
  let spare = listed.length - caps.reduce((a, b) => a + b, 0);
  for (let i = 0; i < caps.length && spare > 0; i++) { const add = Math.min(spare, (i ? 20 : 19) - caps[i]); if (add > 0) { caps[i] += add; spare -= add; } }
  while (spare > 0) { caps.push(Math.min(20, spare)); spare -= 20; }
  // Nor does it open a file with an empty directory page, which deleting could leave at the end.
  let left = listed.length; for (let i = 0; i < caps.length; i++) { caps[i] = Math.min(caps[i], left); left -= caps[i]; } while (caps.length > 1 && !caps.at(-1)) caps.pop();
  streamPos = Math.ceil(streamPos / 512) * 512;
  const total = streamPos + (caps.length - 1) * 512;
  const out = new Uint8Array(total), v = new DataView(out.buffer);
  out.set(u8.subarray(0, 0x18));
  v.setUint16(0x0c, listed.length, true); v.setUint32(0x10, caps.length * 512, true); v.setUint32(0x14, total, true);
  for (const it of items) { out.set(it.bytes, it.at); if (it.tail) out.set(it.tail, it.at + it.bytes.length); }
  let k = 0;
  caps.forEach((n, i) => {
    const o = i ? streamPos + (i - 1) * 512 : 0x18;
    const take = Math.min(n, listed.length - k);
    v.setUint16(o, 0x1f8, true); v.setUint16(o + 2, take, true); v.setUint32(o + 4, i + 1 < caps.length ? streamPos + i * 512 : 0xffffffff, true);
    for (let j = 0; j < take; j++, k++) {
      const p = o + 8 + j * 24, it = listed[k];
      out.set(it.raw, p); v.setUint16(p + 6, it.id, true); v.setUint32(p + 16, it.at, true); v.setUint32(p + 20, it.bytes.length, true);
    }
  });
  return out;
}

/** Rewrites a property blob: `set` maps block id -> bytes (id, type, data) or null to remove. Ids stay in ascending order. */
export function patchBlob(blob, set) {
  const bin = new Bin(blob), have = blocks(bin, 4, blob.length).map((b) => ({ id: b.id, bytes: blob.slice(b.o, b.end) }));
  const list = have.filter((b) => !(b.id in set));
  for (const [id, bytes] of Object.entries(set)) if (bytes) list.push({ id: +id, bytes: new Uint8Array(bytes) });
  list.sort((a, b) => a.id - b.id);
  const body = concat(list.map((b) => b.bytes));
  return concat([u32le(body.length + 4), body]);
}
export { block, u32le };
