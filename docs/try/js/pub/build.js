/* Writes objects, pages, pictures, groups and tables into a Publisher 2002+ file as real Publisher records.
 * Works by comparing the design with the file it came from: whatever did not change keeps its original bytes.
 * This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0.
 * If a copy of the MPL was not distributed with this file, You can obtain one at http://mozilla.org/MPL/2.0/. */
import { altOf } from '../alt.js';
import { EMU } from './import.js';
import { hasShow } from '../slides.js';
import { Contents, Drawing, B, L, S, put, putList, get, val, open, parse, bytesOf, kid, node, pairs, readProps, propsNode, concat, u16, u32 } from './records.js';
import { framesOf, walk, tableLines, tableLook } from '../model.js';
import { shapePath } from '../shapes.js';
import { parsePath, toLines, toPath, simplify, custom as asCustom } from '../curves.js';

const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const near = (a, b) => Math.abs((a ?? 0) - (b ?? 0)) <= 0.02;
const rgb = (h) => parseInt(h.slice(1, 3), 16) | (parseInt(h.slice(3, 5), 16) << 8) | (parseInt(h.slice(5, 7), 16) << 16);
const emu = (v) => Math.round(v * EMU);
const fix = (v) => Math.round(v * 65536);
/** Publisher turns an object that is mirrored one way in the opposite direction. */
export const turnOf = (o) => ((((!!o.flipH !== !!o.flipV ? -1 : 1) * (o.rot ?? 0)) % 360) + 360) % 360;
const LINES = new Set([20, 32, 33, 34]);
const DASH = { 1: [3, 1], 2: [1, 1], 3: [3, 1, 1, 1], 4: [3, 1, 1, 1, 1, 1], 5: [1, 3], 6: [4, 3], 7: [8, 3], 8: [4, 3, 1, 3], 9: [8, 3, 1, 3], 10: [8, 3, 1, 3, 1, 3] };
const ARROW = ['', 'triangle', 'stealth', 'diamond', 'oval', 'open'];
const pagesOf = (d) => [...d.masters, ...d.pages];
const wide = (s) => { const b = new Uint8Array(s.length * 2 + 2); for (let i = 0; i < s.length; i++) { b[i * 2] = s.charCodeAt(i); b[i * 2 + 1] = s.charCodeAt(i) >> 8; } return b; };

/** Any picture as PNG or JPEG bytes, the two kinds every Publisher version reads. */
export async function printable(im, o) {
  const d = im.data; if (d[0] === 0x89 && d[1] === 0x50) return { png: true, data: d }; if (d[0] === 0xff && d[1] === 0xd8) return { png: false, data: d };
  if (typeof Image === 'undefined') return null;
  const url = URL.createObjectURL(new Blob([d], { type: im.mime })), e = new Image();
  try {
    e.src = url; await e.decode(); let w = e.naturalWidth || o.w, h = e.naturalHeight || o.h;
    if (im.mime === 'image/svg+xml') { const k = Math.min(3000, (Math.max(o.w, o.h) / 72) * 300) / Math.max(w, h); w *= k; h *= k; }
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); c.getContext('2d').drawImage(e, 0, 0, c.width, c.height);
    return { png: true, data: new Uint8Array(await (await new Promise((ok) => c.toBlob(ok, 'image/png'))).arrayBuffer()) };
  } catch { return null; } finally { URL.revokeObjectURL(url); }
}

/**
 * Changes the "Contents" and "Escher" streams of `cfb` so they describe `doc`.
 * Returns the text plan: {ids: story id -> text number, tables: [{id, object}], frames: text number -> frame count, gone: Set of text numbers}.
 */
export async function buildStructure({ cfb, raw, base, doc, saved, miss, labelOf }) {
  const C = new Contents(cfb.streams.get('Contents')), D = new Drawing(cfb.streams.get('Escher/EscherStm'), cfb.streams.get('Escher/EscherDelayStm'));
  const baseObj = new Map(), baseHome = new Map(), W = doc.page.w, H = doc.page.h;
  for (const p of pagesOf(base)) { const go = (list, home) => list.forEach((o) => { baseObj.set(o.pub.seq, o); baseHome.set(o.pub.seq, home); if (o.children) go(o.children, o.pub.seq); }); go(p.objects, p.pub?.seq); }
  const docRec = C.records.find((r) => r.type === 0x44).seq, frames61 = C.records.find((r) => r.type === 0x61), texts65 = C.records.find((r) => r.type === 0x65);
  const seqOf = new Map(), used = new Set(), objs = new Map(); let nextText = Math.max(0, ...(raw.quill?.stories ?? []).map((s) => s.id)) + 1;
  const plan = { ids: new Map(), tables: [], frames: new Map(), gone: new Set() }, freshFrames = new Set();
  const sizeChanged = !near(W, base.page.w) || !near(H, base.page.h);

  if (sizeChanged) { const box = open(get(C.list(docRec), 0x12)); put(box, B(1, 0x20, emu(W))); put(box, B(2, 0x20, emu(H))); saved.add('page size'); }

  // ---- pages
  const pageSeq = new Map(), basePages = new Map(pagesOf(base).filter((p) => p.pub).map((p) => [p.pub.seq, p]));
  const model = basePages.has(0x10a) ? 0x10a : [...basePages.keys()].find((s) => !base.masters.some((m) => m.pub?.seq === s)) ?? [...basePages.keys()][0];
  const copyOf = (list, id) => { const b = get(list, id); return b ? parse(concat([new Uint8Array(4), bytesOf(b)]))[0] : null; };
  const from = C.list(model), part = (id) => { const r = C.records[val(get(from, id))]; return r?.dir ? C.list(r.seq).map((b) => parse(concat([new Uint8Array(4), bytesOf(b)]))[0]) : null; };
  const kit = { five: copyOf(from, 5), eleven: copyOf(from, 0x11), a: part(9), b: part(0x0b) };
  const addPage = (p, isMaster, n) => {
    const seq = C.add(0x43, docRec, [], 2, true), a = C.add(0x60, seq, kit.a ?? [B(5, 0x20, 1)]), b = kit.b ? C.add(0x77, seq, kit.b.map((x) => ({ ...x }))) : null, letter = String.fromCharCode(65 + Math.min(25, n));
    C.records[seq].list = [kit.five, B(6, 0x28), B(9, 0x70, a), b && B(0x0b, 0x70, b), S(0x0e, isMaster ? letter : ''), S(0x0f, isMaster ? p.name || 'Master Page ' + letter : ''), B(0x10, 0x20, isMaster ? 3 : 5), kit.eleven].filter(Boolean);
    saved.add(isMaster ? 'new master pages' : 'new pages'); return seq;
  };
  doc.masters.forEach((p, i) => pageSeq.set(p.id, basePages.has(p.pub?.seq) ? p.pub.seq : addPage(p, true, i)));
  doc.pages.forEach((p, i) => pageSeq.set(p.id, basePages.has(p.pub?.seq) ? p.pub.seq : addPage(p, false, i)));
  const goneMasters = new Set(base.masters.map((m) => m.id).filter((id) => !doc.masters.some((m) => m.id === id)));
  for (const p of doc.pages) {
    const seq = pageSeq.get(p.id), b = basePages.get(seq); if (b && b.master === p.master && !goneMasters.has(p.master)) continue;
    // A master with nothing on it does no harm, and Publisher's own pages always name one.
    const plainMaster = base.masters.find((m) => m.pub && !m.objects.length && !m.bg && doc.masters.some((x) => x.id === m.id && !x.objects.length && !x.bg)), m = pageSeq.get(p.master) ?? plainMaster?.pub.seq;
    put(C.list(seq), m === undefined ? null : B(0x0d, 0x68, m), 0x0d); if (b) saved.add('master pages');
  }

  // ---- shape properties
  const picture = async (id, o) => {
    const m = /^pub(\d+)$/.exec(id), i = m && base.images[id] && doc.images[id]?.data.length === base.images[id].data.length ? raw.delay.indexOf(+m[1]) : -1; if (i >= 0) { D.use(i + 1); return i + 1; }
    const im = doc.images[id], ready = im && (im.pubReady ?? (await printable(im, o))); return ready ? D.addPicture(ready.data, ready.png) : 0;
  };
  const setFill = async (p, o, f, label) => {
    const drop = (...ids) => ids.forEach((i) => p.delete(i)), set = (id, v, cx) => p.set(id & 0x3fff, { id, v, cx }), bits = (p.get(0x1bf)?.v ?? 0) & ~0x100010;
    drop(0x180, 0x182, 0x184, 0x186, 0x18b, 0x18c, 0x18d, 0x18e, 0x18f, 0x190, 0x197); set(0x1bf, bits | (f ? 0x100010 : 0x100000)); if (!f) return;
    const alpha = (id, a) => { if ((a ?? 1) < 1) set(id, fix(a)); };
    if (f.type === 'solid') { set(0x181, rgb(f.color)); alpha(0x182, f.alpha); }
    else if (f.type === 'gradient') {
      const radial = f.kind === 'radial', st = radial ? f.stops.map((s) => ({ ...s, p: 100 - s.p })).reverse() : f.stops, a = st[0], z = st.at(-1);
      set(0x180, radial ? 6 : 7); set(0x181, rgb(a.color)); set(0x183, rgb(z.color)); alpha(0x182, a.alpha); alpha(0x184, z.alpha); set(0x18c, 0);
      if (radial) { set(0x18d, fix(f.cx ?? 0.5)); set(0x18f, fix(f.cx ?? 0.5)); set(0x18e, fix(f.cy ?? 0.5)); set(0x190, fix(f.cy ?? 0.5)); }
      else set(0x18b, ((((Math.round(f.angle ?? 0) + 180) % 360) + 360) % 360) << 16);
      if (st.length > 2 || st[0].p > 0 || z.p < 100) set(0xc197, 0, concat([u16(st.length), u16(st.length), u16(8), ...st.flatMap((s) => [u32(rgb(s.color)), u32(fix(s.p / 100))])]));
    } else { const n = await picture(f.img, o); if (n) { set(0x180, f.tile ? 2 : 3); set(0x4186, n); } else { set(0x1bf, bits | 0x100000); miss(label, 'its picture fill'); } }
  };
  const setLine = (p, t, o, type) => {
    const l = o.line, bits = (p.get(0x1ff)?.v ?? 0) & ~0x180018, set = (id, v) => p.set(id, { id, v }), tset = (id, v) => t.set(id, { id, v }); [0x1ce, 0x1d0, 0x1d1, 0x1d2, 0x1d3, 0x1d4, 0x1d5].forEach((i) => p.delete(i));
    if (l) {
      const heads = (l.start || l.end) && LINES.has(type); set(0x1c0, rgb(l.color)); set(0x1cb, emu(l.w)); p.delete(0x1c1); if ((l.alpha ?? 1) < 1) set(0x1c1, fix(l.alpha)); set(0x1ff, bits | 0x80008 | (heads ? 0x100010 : 0));
      if (l.dash) { const d = Object.keys(DASH).find((k) => same(DASH[k], l.dash)); set(0x1ce, +(d ?? (l.dash[0] > 2 ? 6 : 2))); }
      for (const [e, ids] of [[l.start, [0x1d0, 0x1d2, 0x1d3]], [l.end, [0x1d1, 0x1d4, 0x1d5]]]) if (e) { set(ids[0], Math.max(1, ARROW.indexOf(e.type))); set(ids[1], e.w ?? 1); set(ids[2], e.l ?? 1); }
    } else if (o.sides?.some(Boolean)) {
      p.delete(0x1c0); set(0x1ff, bits | 0x80008); tset(0x1ff, 0x480048);
      [[0x580, 0x58b, 0x5bf], [0x5c0, 0x5cb, 0x5ff], [0x600, 0x60b, 0x63f], [0x540, 0x54b, 0x57f]].forEach(([c, w, f], i) => { const s = o.sides[i]; if (s) { tset(c, rgb(s.color)); tset(w, emu(s.w)); tset(f, 0x80008); } else tset(f, 0x80000); });
    } else set(0x1ff, bits | 0x80000);
  };
  /** Writes the property groups named in `keys` ('*' = all) of object o into its two property tables. */
  const setProps = async (p, t, o, type, keys, label) => {
    const want = (...k) => keys === '*' || k.some((x) => keys.has(x)), set = (id, v, cx) => p.set(id & 0x3fff, { id, v, cx }), tset = (id, v) => t.set(id & 0x3fff, { id, v });
    if (want('rot', 'flipH', 'flipV')) { const r = turnOf(o); if (r) set(4, fix(r)); else p.delete(4); }
    if (want('alt')) { if (o.alt) set(0xc381, 0, wide(o.alt)); else p.delete(0x381); }
    if (want('fill')) await setFill(p, o, o.fill, label);
    if (want('line', 'sides')) setLine(p, t, o, type);
    if (want('shadow')) { const s = o.shadow, bits = (p.get(0x23f)?.v ?? 0) & ~0x20002; [0x204, 0x205, 0x206].forEach((i) => p.delete(i)); if (s) { set(0x201, rgb(s.color)); if ((s.alpha ?? 1) < 1) set(0x204, fix(s.alpha)); set(0x205, emu(s.x)); set(0x206, emu(s.y)); set(0x23f, bits | 0x20002); if (s.blur) miss(label, 'the soft edge of its shadow'); } else if (keys !== '*') set(0x23f, bits | 0x20000); }
    if (want('adj', 'shape')) for (let i = 0; i < 8; i++) { const v = o.adj?.[i]; if (v === null || v === undefined) p.delete(0x147 + i); else set(0x147 + i, Math.round(v)); }
    if (want('custom') && o.custom?.v) {
      let c = o.custom; const over = () => Math.max(c.v.length, c.s?.length ?? 0) > 0xffff; // The file counts points in 16 bits.
      if (over()) { const l = toLines(parsePath(shapePath(o.shape ?? 0, o.adj, c, o.w, o.h).d)); for (let k = 10; k <= 100 && over(); k += 15) c = asCustom(toPath(simplify(l, k)), { x: 0, y: 0, w: o.w, h: o.h }); if (over()) throw new Error('An outline has too many points for a .pub file. Simplify it first.'); miss(label, 'the finest detail of its outline'); }
      const n = c.v.length; set(0x142, c.w); set(0x143, c.h); set(0xc145, 0, concat([u16(n), u16(n), u16(8), ...c.v.flatMap(([x, y]) => [u32(x), u32(y)])])); if (c.s) set(0xc146, 0, concat([u16(c.s.length), u16(c.s.length), u16(2), ...c.s.map((s) => u16(s))])); }
    if (o.type === 'image') {
      if (want('img')) { const n = await picture(o.img, o); if (n) set(0x4104, n); else miss(label, 'its picture (this kind cannot be converted)'); p.delete(0x105); p.delete(0x106); }
      if (want('crop')) for (let i = 0; i < 4; i++) { const v = o.crop?.[i]; if (v) set(0x100 + i, fix(v)); else p.delete(0x100 + i); }
      if (want('bright')) { if (o.bright) set(0x109, Math.round(o.bright * 32768)); else p.delete(0x109); }
      if (want('contrast')) { if ((o.contrast ?? 1) !== 1) set(0x108, fix(o.contrast)); else p.delete(0x108); }
      if (want('recolor')) { if (o.recolor) tset(0x11a, rgb(o.recolor)); else t.delete(0x11a); }
    }
    if (o.type === 'wordart' && want('wordArt')) { const a = o.wordArt, txt = wide(a.text), f = wide(a.font || 'Arial'); set(0xc0c0, 0, txt); set(0xc0c5, 0, f); set(0xff, (((p.get(0xff)?.v ?? 0xffff5700) & ~0x30) | (a.bold ? 0x20 : 0) | (a.italic ? 0x10 : 0)) >>> 0); }
    if (want('inset') && (o.inset || o.type === 'table')) for (let i = 0; i < 4; i++) set(0x81 + i, o.type === 'table' ? 0 : emu(o.inset[i]));
    if (want('columns', 'gap')) { if (o.columns > 1) { tset(0x8c, o.columns); tset(0x8d, emu(o.gap ?? 12)); } else t.delete(0x8c); }
    for (const [k, what] of [['opacity', 'its transparency'], ['gray', 'its picture effect'], ['saturate', 'its picture effect'], ['blur', 'its picture effect'], ['hidden', 'being hidden (it will be visible)'], ['art', 'its decorative border']]) if (want(k) && (k === 'opacity' ? (o.opacity ?? 1) !== 1 : o[k])) miss(label, what);
  };
  const GROUPS = ['alt', 'rot', 'fill', 'line', 'sides', 'shadow', 'adj', 'shape', 'custom', 'img', 'crop', 'bright', 'contrast', 'recolor', 'wordArt', 'inset', 'columns', 'gap', 'opacity', 'gray', 'saturate', 'blur', 'hidden', 'art', 'flipH', 'flipV', 'valign', 'wrap'];

  // ---- objects
  const textIdOf = (story) => { if (!plan.ids.has(story)) { const n = base.stories[story]?.pub; plan.ids.set(story, n !== undefined && doc.stories[story].pub === n ? n : nextText++); } return plan.ids.get(story); };
  const typeOf = (o) => (o.type === 'table' ? 201 : o.type === 'wordart' ? (o.shape >= 136 && o.shape <= 175 ? o.shape : 136) : o.type === 'image' && (!o.shape || o.shape === 1) ? 1 : o.story && (o.shape ?? 1) === 1 ? 202 : o.shape ?? 1);
  const flags = (o, inGroup) => 0xa00 | (inGroup ? 2 : 0) | (o.flipH ? 0x40 : 0) | (o.flipV ? 0x80 : 0);
  /** Object box in the page-centred units the file uses, together with the form stored for shapes turned on their side. */
  const boxOf = (o, at) => { const x = emu(at.x - W / 2), y = emu(at.y - H / 2), w = emu(o.w), h = emu(o.h), r = turnOf(o), t = [x, y, x + w, y + h]; if (!((r >= 45 && r < 135) || (r >= 225 && r < 315))) return { real: t, kept: t }; const cx = x + w / 2, cy = y + h / 2, q = [cx - h / 2, cy - w / 2, cx + h / 2, cy + w / 2].map(Math.round); return { real: t, kept: q }; };
  const swap = (n, type, fresh) => { const i = n.kids.findIndex((k) => k.type === type); if (i >= 0) n.kids[i] = fresh; else { const at = n.kids.findIndex((k) => k.type === 0xf011); n.kids.splice(at < 0 ? n.kids.length : at, 0, fresh); } };
  const setAnchor = (n, o, at, inGroup) => {
    const { real, kept } = boxOf(o, at); n.kids = n.kids.filter((k) => k.type !== (inGroup ? 0xf010 : 0xf00f));
    if (inGroup) swap(n, 0xf00f, node(0, 0xf00f, concat(kept.map(u32)))); else swap(n, 0xf010, pairs(D.pair, 0xf010, kept.map((v, i) => [0x2001 + i, v])));
    const sys = kid(n, 0xf009); if (sys) sys.data = concat(real.map(u32));
    const a = kid(n, 0xf00a), v = new DataView(a.data.buffer, a.data.byteOffset); v.setUint32(4, (v.getUint32(4, true) & ~2) | (inGroup ? 2 : 0), true);
  };
  /** Publisher needs 9 pt inside each cell besides its margins, so the usual 2.88 pt margins shrink where a cell is tight. */
  const cellMargins = (o, c) => {
    const sum = (l, a, n) => l.slice(a, a + n).reduce((s, v) => s + v, 0), fit = (room, need) => Math.min(0x8ee0, Math.max(0, Math.floor(emu((room - Math.max(9, need)) / 2)))), tall = c.paras.reduce((s, p) => s + Math.max(0, ...p.runs.map((r) => r.size ?? 10)) * 1.2, 0);
    const x = fit(sum(o.cols, c.c, c.cs), 0), y = fit(sum(o.rows, c.r, c.rs), tall); return [x, y, x, y].map((v, i) => v && B(0x0a + i, 0x20, v));
  };
  const cellsRecord = (o) => o.cells.map((c) => L(0, 0x88, [c.r && B(1, 0x20, c.r), c.r + c.rs - 1 && B(2, 0x20, c.r + c.rs - 1), c.c && B(3, 0x20, c.c), c.c + c.cs - 1 && B(4, 0x20, c.c + c.cs - 1), !c.c && B(9, 0x20, emu(o.rows[c.r])), ...cellMargins(o, c), B(0x0e, 0x20, 0x1be7c)].filter(Boolean)));
  const setLook = (o, seq, label) => {
    const fills = o.cells.flatMap((c, cell) => (c.fill ? [{ cell, color: rgb(c.fill) }] : [])), lines = tableLines(o).map((l) => ({ ...l, color: rgb(l.color), w: Math.max(1, emu(l.w)) }));
    if (D.setLook(seq, fills, lines)) saved.add('table lines and cell colours'); else miss(label, 'its table lines and cell colours');
  };
  const tracks = (o) => [o.cols, o.rows].flatMap((l) => { let n = 0; return l.map((v) => L(0, 0x88, [B(1, 0x20, (n += emu(v))), B(2, 0x20, emu(v))])); });

  const create = async (o, home, at, inGroup, label) => {
    const type = typeOf(o), zero = [B(0x0c, 0x28), B(0x0d, 0x28)], area = [B(0xaa, 0x20, emu(o.w)), B(0xab, 0x20, emu(o.h))]; let seq;
    if (o.type === 'group') {
      seq = C.add(0x30, home, [B(1, 0x08), B(4, 0x10, 0x3000), ...zero]);
      const { real } = boxOf(o, at), p = new Map(), alt = altOf(o); if (turnOf(o)) p.set(4, { id: 4, v: fix(turnOf(o)) }); if (alt) p.set(0x381, { id: 0xc381, v: 0, cx: wide(alt) });
      const lead = node(0x0f, 0xf004, [node(1, 0xf009, concat(real.map(u32))), node(2, 0xf00a, concat([u32(D.spid()), u32((flags(o, inGroup) & ~0x800) | 1)])), ...(p.size ? [propsNode(0xf00b, p)] : []), pairs(D.pair, 0xf011, [[0x6801, seq]])]);
      setAnchor(lead, o, at, inGroup); (D.boxes ??= new Map()).set(seq, node(0x0f, 0xf003, [lead])); D.map.set(seq, lead); saved.add('groups'); return seq;
    }
    let text; if (o.story) text = textIdOf(o.story);
    if (o.type === 'table') {
      text = nextText++; plan.tables.push({ id: text, object: o });
      seq = C.add(0x10, home, [B(2, 0x08), B(3, 0x08), B(4, 0x10, 3), ...zero, B(0x27, 0x20, text), B(0x2a, 0x08), B(0x66, 0x20, o.rows.length), B(0x67, 0x20, o.cols.length), B(0x68, 0x20, o.cols.reduce((a, v) => a + emu(v), 0)), B(0x69, 0x20, o.rows.reduce((a, v) => a + emu(v), 0)), L(0x6d, 0x90, tracks(o)), B(0x70, 0x20, 0xfffffffe)]);
      const cells = C.add(0x63, seq, [B(1, 0x18, o.cells.length), L(2, 0xa0, cellsRecord(o))], 2, true); put(C.list(seq), B(0x6b, 0x70, cells)); saved.add('new tables');
      setLook(o, seq, label);
    } else if (LINES.has(type)) seq = C.add(0x20, home, [B(1, 0x08), B(4, 0x10, 0x3000), ...zero]);
    else if (o.type === 'wordart') seq = C.add(0x20, home, [B(2, 0x08), B(3, 0x08), B(4, 0x10, 0x3003), ...zero]);
    else if (text !== undefined) { seq = C.add(1, home, [B(2, 0x08), B(3, 0x08), B(4, 0x10, 3), ...zero, B(0x27, 0x20, text), B(0x2b, 0x08), B(0x2c, 0x08), ...area], 3); freshFrames.add(o.story); }
    else seq = C.add(1, home, [B(2, 0x08), B(3, 0x08), ...zero, B(0x34, 0x20, 0), ...area]);
    if (FLOWS(o)) setWrap(seq, o);
    if (['middle', 'bottom'].includes(o.valign) && text !== undefined && o.type !== 'table') put(C.list(seq), B(0x35, 0x20, o.valign === 'middle' ? 1 : 2));
    const p = new Map(), t = new Map(), set = (m, l) => l.forEach(([id, v]) => m.set(id, { id, v }));
    set(p, [...(text !== undefined ? [[0x80, text]] : []), ...[0x81, 0x82, 0x83, 0x84].map((i) => [i, 0x8ee0]), [0x181, 0x8000007], [0x183, 0x8000007], [0x1bf, 0x100000], [0x1c0, 0x8000000], [0x1c2, 0x8000007], [0x1ff, 0x80000], [0x201, 0x8000004], [0x384, 0x8ee0], [0x385, 0x8ee0], [0x386, 0x8ee0], [0x387, 0x8ee0]]);
    set(t, [...(o.story ? [[0x8d, 0x11940]] : []), [0x1ff, 0x400040], ...[0x540, 0x580, 0x5c0, 0x600, 0x640].flatMap((i) => [[i, 0x8000000], [i + 2, 0x8000007]]), [0x6ff, 0x20002]]);
    await setProps(p, t, o, type, '*', label);
    const n = node(0x0f, 0xf004, [node((type << 4) | 2, 0xf00a, concat([u32(D.spid()), u32(flags(o, inGroup))])), propsNode(0xf00b, p), propsNode(0xf122, t), pairs(D.pair, 0xf011, [[0x6801, seq]]), ...(text !== undefined ? [pairs(D.pair, 0xf00d, [[0x2001, text]])] : [])]);
    setAnchor(n, o, at, inGroup); D.map.set(seq, n);
    saved.add(o.story ? 'new text boxes' : { image: 'new pictures', wordart: 'WordArt', table: 'new tables' }[o.type] ?? (LINES.has(type) ? 'new lines' : 'new shapes')); return seq;
  };

  /** Whether other text makes room for this object: block 4 holds how, and block 5 with a 4 says that it does not. */
  const FLOWS = (o) => !!o.story || ['image', 'wordart', 'table'].includes(o.type), setWrap = (seq, o) => { const l = C.list(seq), on = o.wrap === 'square'; put(l, on ? B(4, 0x10, 0) : null, 4); put(l, on ? null : B(5, 0x10, 4), 5); };
  const update = async (o, b, at, inGroup, label) => {
    const seq = o.pub.seq, n = D.map.get(seq), keys = new Set(GROUPS.filter((k) => !same(o[k] || null, b[k] || null) && !(k === 'rot' && near(o.rot, b.rot))));
    if (keys.size) {
      const type = typeOf(o), pi = kid(n, 0xf00b), ti = kid(n, 0xf122), p = readProps(pi), t = readProps(ti), had = t.size; await setProps(p, t, o, type, keys, label);
      swapProps(n, 0xf00b, p); if (had || t.size) swapProps(n, 0xf122, t);
      const a = kid(n, 0xf00a), v = new DataView(a.data.buffer, a.data.byteOffset); v.setUint32(4, (v.getUint32(4, true) & ~0xc0) | (o.flipH ? 0x40 : 0) | (o.flipV ? 0x80 : 0), true);
      if (keys.has('shape')) a.ver = (type << 4) | 2;
      if (keys.has('wrap') && FLOWS(o)) setWrap(seq, o);
      if (keys.has('valign')) put(C.list(seq), o.valign === 'middle' || o.valign === 'bottom' ? B(0x35, 0x20, o.valign === 'middle' ? 1 : 2) : null, 0x35);
      if (keys.has('img')) { const l = C.list(seq), name = get(l, 0x3a); if (name) { const q = val(name); put(l, null, 0x3a); C.remove([q]); } }
      const words = { rot: 'rotation', fill: 'fills', line: 'outlines', sides: 'outlines', img: 'replaced pictures', wordArt: 'WordArt' }; keys.forEach((k) => saved.add(words[k] ?? 'styling'));
    }
    if (o.type === 'table') {
      if (tableLook(o) && tableLook(o) !== tableLook(b)) setLook(o, seq, label);
      if (![...o.cols, ...o.rows].every((v, i) => near(v, [...b.cols, ...b.rows][i]))) { const l = C.list(seq); l.find((x) => x.id === 0x6d).kids = tracks(o); put(l, B(0x68, 0x20, o.cols.reduce((s, v) => s + emu(v), 0))); put(l, B(0x69, 0x20, o.rows.reduce((s, v) => s + emu(v), 0))); saved.add('table sizes'); }
    }
    if (o.story && o.story !== b.story) { const id = textIdOf(o.story), l = C.list(seq), p = readProps(kid(n, 0xf00b)); put(l, B(0x27, 0x20, id)); p.set(0x80, { id: 0x80, v: id }); swapProps(n, 0xf00b, p); swap(n, 0xf00d, pairs(D.pair, 0xf00d, [[0x2001, id]])); freshFrames.add(o.story); }
    if (!near(o.w, b.w) || !near(o.h, b.h)) { const l = C.list(seq); for (const [id, d] of [[0xaa, o.w - b.w], [0xab, o.h - b.h]]) { const x = get(l, id); if (x) x.data = u32(Math.max(1, (val(x) | 0) + emu(d))); } }
  };
  const swapProps = (n, type, m) => { const i = n.kids.findIndex((k) => k.type === type), f = propsNode(type, m); if (i >= 0) n.kids[i] = f; else n.kids.splice(n.kids.findIndex((k) => k.type === (type === 0xf122 ? 0xf00b : 0xf00a)) + 1, 0, f); };
  const reusable = (o) => { const s = o.pub?.seq, b = baseObj.get(s); return b && !used.has(s) && D.map.has(s) && C.has(s) && b.type === o.type && !!b.story === !!o.story && (o.type !== 'table' || (o.cells.length === b.cells.length && o.cols.length === b.cols.length && o.rows.length === b.rows.length && same(o.cells.map((c) => [c.r, c.c, c.rs, c.cs]), b.cells.map((c) => [c.r, c.c, c.rs, c.cs])))) ? b : null; };
  const geometry = (o) => JSON.stringify([o.pub?.seq, o.x, o.y, o.w, o.h, o.rot ?? 0, !!o.flipH !== !!o.flipV].map((v) => (typeof v === 'number' ? Math.round(v * 100) : v)).concat((o.children ?? []).map(geometry)));

  const containers = []; // {seq, kids:[seq], group}
  if (hasShow(doc)) miss('Slideshow', 'slide changes, animations, timing and notes');
  const visit = async (list, home, origin, inGroup, forced) => {
    const seqs = [];
    for (const o of list) {
      const label = labelOf(o), at = { x: o.x + origin.x, y: o.y + origin.y }, b = reusable(o); let seq, moved = forced;
      if (b) { seq = o.pub.seq; used.add(seq); if (baseHome.get(seq) !== home) { C.setParent(seq, home); moved = true; } if (!inGroup && (sizeChanged || geometry(o) !== geometry(b))) moved = true; await update(o, b, at, inGroup, label); if (moved) { setAnchor(D.map.get(seq), o, at, inGroup); saved.add('positions and sizes'); } }
      else { seq = await create(o, home, at, inGroup, label); moved = true; used.add(seq); }
      objs.set(seq, o); seqOf.set(o, seq); seqs.push(seq);
      if (o.children) await visit(o.children, seq, at, true, moved);
    }
    containers.push({ seq: home, kids: seqs, group: inGroup });
  };
  for (const p of pagesOf(doc)) {
    const seq = pageSeq.get(p.id), b = basePages.get(seq); let list = p.objects;
    if (p.bg && !same(p.bg, b?.bg)) { list = [{ type: 'shape', shape: 1, x: 0, y: 0, w: W, h: H, rot: 0, fill: p.bg, line: null, name: 'Page background' }, ...list]; saved.add('page backgrounds (as a rectangle at the back)'); if (b?.bg) miss('Page background', 'the old background, which stays behind the new one'); }
    else if (!p.bg && b?.bg) miss('Page background', 'removing the old background');
    await visit(list, seq, { x: 0, y: 0 }, false, false);
  }

  // ---- order: what sits where, and in front of what
  const wanted = new Set(objs.keys()), goneObjs = [...baseObj.keys()].filter((s) => !wanted.has(s)), gonePages = [...basePages.keys()].filter((s) => ![...pageSeq.values()].includes(s));
  const outer = (seq) => D.boxes?.get(seq) ?? D.map.get(seq), holder = (n, g = D.root) => { if (g.kids.includes(n)) return g; for (const k of g.kids) if (k.type === 0xf003) { const h = holder(n, k); if (h) return h; } return null; };
  const detach = (n) => { const h = holder(n); if (h) h.kids.splice(h.kids.indexOf(n), 1); };
  const baseKids = new Map(pagesOf(base).filter((p) => p.pub).map((p) => [p.pub.seq, p.objects.map((o) => o.pub.seq)])); for (const [s, o] of baseObj) if (o.children) baseKids.set(s, o.children.map((c) => c.pub.seq));
  const changed = containers.filter((c) => !same(c.kids, baseKids.get(c.seq) ?? []));
  const spots = new Map(changed.filter((c) => !c.group).map((c) => { const at = c.kids.map((s) => D.root.kids.indexOf(outer(s))).filter((i) => i >= 0); return [c, at.length ? D.root.kids[Math.min(...at) - 1] : null]; }));
  const moving = new Set(changed.flatMap((c) => c.kids)); moving.forEach((s) => detach(outer(s)));
  // Outer containers were visited last, so groups are complete before they are placed.
  for (const c of changed) {
    const nodes = c.kids.map(outer), listId = c.group ? 0x15 : 2, l = C.list(c.seq), old = (get(l, listId) ? open(get(l, listId)) : []).map(val);
    if (c.group) outer(c.seq).kids.push(...nodes);
    else { const before = spots.get(c), i = before ? D.root.kids.indexOf(before) : -1; if (i >= 0) D.root.kids.splice(i + 1, 0, ...nodes); else D.root.kids.push(...nodes); }
    const quiet = old.filter((s) => !baseObj.has(s) && !c.kids.includes(s)); putList(l, listId, [...quiet, ...c.kids].map((s) => B(0, 0x70, s)));
    const b = baseKids.get(c.seq); if (b && c.kids.filter((s) => b.includes(s)).join() !== b.filter((s) => c.kids.includes(s)).join()) saved.add('stacking order');
  }

  // ---- removals
  const gone = C.remove([...goneObjs, ...gonePages]); if (goneObjs.some((s) => !gonePages.includes(raw.pageOf.get(s)))) saved.add('deleted objects'); if (gonePages.length) saved.add('deleted pages');
  gone.forEach((s) => { D.clearLook(s); const n = outer(s); if (n) detach(n); });

  // ---- page list and numbers
  const now = doc.pages.map((p) => pageSeq.get(p.id)), was = base.pages.map((p) => p.pub?.seq), masters = doc.masters.map((p) => pageSeq.get(p.id));
  if (!same(now, was) || !same(masters, base.masters.map((p) => p.pub?.seq))) {
    const l = C.list(docRec), all = open(get(l, 2)).map(val), mine = new Set([...now, ...masters]), first = all.filter((s) => raw.masters.has(s) && !mine.has(s)), rest = all.filter((s) => !mine.has(s) && !raw.masters.has(s));
    putList(l, 2, [...first, ...masters, ...now, ...rest].map((s) => B(0, 0x70, s)));
    now.forEach((s, i) => { const q = C.list(s), b = get(q, 6), own = b && was.includes(s) ? new DataView(b.data.buffer, b.data.byteOffset).getUint32(0, true) : 1; put(q, { id: 6, type: 0x28, data: concat([u32(own), u32(i)]) }); });
    if (!same(now.filter((s) => was.includes(s)), was.filter((s) => now.includes(s)))) saved.add('page order');
  }

  // ---- text registers
  const live = new Set(); for (const p of pagesOf(doc)) for (const o of walk(p.objects)) if (o.story) live.add(textIdOf(o.story)); plan.tables.forEach((t) => live.add(t.id));
  for (const [s, o] of objs) if (o.type === 'table' && baseObj.has(s)) live.add(baseObj.get(s).pub.text);
  const shown = new Set([...baseObj.values()].flatMap((o) => (o.story ? [base.stories[o.story].pub] : o.type === 'table' ? [o.pub.text] : [])));
  for (const id of shown) if (!live.has(id)) plan.gone.add(id);
  const list = frames61 && C.list(frames61.seq), entries = list && get(list, 2) ? open(get(list, 2)) : []; let touched = false;
  for (const [story, id] of plan.ids) {
    const fr = framesOf(doc, story).map((o) => seqOf.get(o)), before = pagesOf(base).flatMap((p) => [...walk(p.objects)]).filter((o) => o.story === story).sort((a, b) => (a.frame ?? 0) - (b.frame ?? 0)).map((o) => o.pub.seq);
    plan.frames.set(id, fr.length); if (same(fr, before)) continue; touched = true;
    for (let i = entries.length - 1; i >= 0; i--) if (val(get(open(entries[i]), 1)) === id) entries.splice(i, 1);
    fr.forEach((s, i) => { const l = C.list(s); put(l, i ? B(0x28, 0x20, i) : null, 0x28); put(l, i ? B(0x36, 0x68, fr[i - 1]) : null, 0x36); put(l, i < fr.length - 1 ? B(0x37, 0x68, fr[i + 1]) : null, 0x37); entries.push(L(0, 0x88, [B(1, 0x20, id), ...(i ? [B(2, 0x20, i)] : []), B(3, 0x68, s)])); });
  }
  if (touched) { if (!frames61) throw new Error('This file has no register of text boxes, so new text cannot be added to it.'); const num = (e, i) => val(get(open(e), i)); entries.sort((a, b) => num(a, 1) - num(b, 1) || num(a, 2) - num(b, 2)); putList(list, 2, entries); }
  const fresh = [...[...plan.ids.values()].filter((id) => !shown.has(id)).map((id) => [id, false]), ...plan.tables.map((t) => [t.id, true])].sort((a, b) => a[0] - b[0]);
  if (texts65 && (fresh.length || plan.gone.size)) {
    const l = C.list(texts65.seq), e = (get(l, 2) ? open(get(l, 2)) : []).filter((x) => !plan.gone.has(val(get(open(x), 1)))), hash = e.map((x) => get(open(x), 8)).find(Boolean), h = hash ? val(hash) : 0xcb18967c; let n = Math.max(0, ...e.map((x) => val(get(open(x), 7))));
    for (const [id, table] of fresh) e.push(L(0, 0x88, [B(1, 0x20, id), ...(table ? [B(3, 0x10, 0)] : []), B(7, 0x20, ++n), B(8, 0x58, h), B(9, 0x58, h)])); putList(l, 2, e);
  }

  plan.layout = new Map(texts65 && get(C.list(texts65.seq), 2) ? open(get(C.list(texts65.seq), 2)).map((x) => [val(get(open(x), 1)), val(get(open(x), 7))]) : []);
  plan.listed = new Set([...live, ...(texts65 ? (get(C.list(texts65.seq), 2) ? open(get(C.list(texts65.seq), 2)) : []).map((x) => val(get(open(x), 1))) : (raw.quill?.stories ?? []).map((s) => s.id))]);
  D.count(); cfb.streams.set('Contents', C.bytes()); cfb.streams.set('Escher/EscherStm', D.bytes()); cfb.streams.set('Escher/EscherDelayStm', D.delayBytes());
  return plan;
}
