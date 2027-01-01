/* Saves a design as .pub, starting from a copy of the original. Publisher 2002+ files are rebuilt record by record (see build.js);
 * for older files a change is either mapped onto bytes that already exist or reported as not saved.
 * This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0.
 * If a copy of the MPL was not distributed with this file, You can obtain one at http://mozilla.org/MPL/2.0/. */
import { trackingOf } from './tracking.js';
import { leadingToPub } from './lines.js';
import { importPub, EMU } from './import.js';
import { writeCfb, readCfb } from './cfb.js';
import { buildStructure, turnOf } from './build.js';
import { framesOf, tableLook } from '../model.js';
import { writeQuill, patchBlob, u32le } from './quill.js';

const near = (a, b, t = 0.02) => Math.abs((a ?? 0) - (b ?? 0)) <= t;
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
function* walk(list) { for (const o of list) { yield o; if (o.children) yield* walk(o.children); } }
const pagesOf = (d) => [...d.masters, ...d.pages];
const rgbOf = (hex) => parseInt(hex.slice(1, 3), 16) | (parseInt(hex.slice(3, 5), 16) << 8) | (parseInt(hex.slice(5, 7), 16) << 16);
const textOf = (paras) => paras.map((p) => p.runs.map((r) => r.t).join('')).join('\n');

/** Returns {bytes, saved:[...], lost:[...]}. `lost` lists, in plain words, every edit the .pub cannot carry. */
export async function exportPub(original, doc) {
  const { doc: base, raw } = await importPub(original), cfb = readCfb(original), saved = new Set(), lost = [];
  const miss = (name, what) => lost.push(`${name}: ${what}`);
  if (doc.page.infinite) throw new Error('An infinite canvas cannot be stored in a .pub file.');
  const contents = cfb.streams.get('Contents').slice(), cv = new DataView(contents.buffer);
  const es0 = cfb.streams.get('Escher/EscherStm'), escher = es0?.slice(), ev = escher && new DataView(escher.buffer);
  const modern = raw.version === '2002';

  if (modern) return exportModern();

  // Page set-up
  if (!near(doc.page.w, base.page.w) || !near(doc.page.h, base.page.h)) {
    miss('Page setup', 'the new page size');
  }
  const have = new Map(pagesOf(doc).filter((p) => p.pub).map((p) => [p.pub.seq, p]));
  pagesOf(doc).forEach((p) => { if (!p.pub) miss('Pages', `an added page with ${p.objects.length} object(s)`); });
  const order = doc.pages.filter((p) => p.pub).map((p) => p.pub.seq), was = base.pages.map((p) => p.pub?.seq).filter((s) => have.has(s));
  if (!same(order, was)) miss('Pages', 'the new page order');

  // Objects
  for (const bp of pagesOf(base)) {
    if (!bp.pub) continue;
    const p = have.get(bp.pub.seq); if (!p) { miss('Pages', 'a deleted page is still in the file'); continue; }
    if (!same(p.bg, bp.bg)) miss('Page background', 'the new background');
    if (p.master !== bp.master) miss('Pages', 'a changed master page');
    const now = new Map([...walk(p.objects)].filter((o) => o.pub).map((o) => [o.pub.seq, o]));
    for (const o of walk(p.objects)) if (!o.pub) miss('New object', `"${o.name ?? (o.story ? textOf(doc.stories[o.story].paras).slice(0, 30) : o.type)}"`);
    if (!same(p.objects.filter((o) => o.pub).map((o) => o.pub.seq), bp.objects.map((o) => o.pub.seq).filter((s) => now.has(s)))) miss('Layers', 'the new stacking order or grouping');
    const visit = (list, off, offNow, g) => {
      for (const b of list) {
        const o = now.get(b.pub.seq), label = b.story ? `"${textOf(base.stories[b.story].paras).replace(/\s+/g, ' ').slice(0, 30)}"` : `${b.type} ${b.pub.seq}`;
        if (!o) { miss(label, 'was deleted here but stays in the .pub'); continue; }
        const s = raw.shapes.get(b.pub.seq), abs = { x: o.x + offNow.x, y: o.y + offNow.y }, absB = { x: b.x + off.x, y: b.y + off.y };
        // Members of a group follow the group's own box, so only their movement inside it counts.
        const kx = g ? g.o.w / (g.b.w || 1) : 1, ky = g ? g.o.h / (g.b.h || 1) : 1, cx = g ? 0 : base.page.w / 2, cy = g ? 0 : base.page.h / 2;
        const moved = g ? !near(o.x, b.x * kx) || !near(o.y, b.y * ky) : !near(abs.x - doc.page.w / 2, absB.x - cx) || !near(abs.y - doc.page.h / 2, absB.y - cy);
        const boxless = b.type === 'group' && !s?.anchor;
        if (!boxless && (moved || !near(o.w, b.w * kx) || !near(o.h, b.h * ky))) place(s, o, abs, g && { kx, ky, off, offNow }) ? saved.add('positions and sizes') : miss(label, 'its new position or size');
        if (!near(o.rot, b.rot)) patchFopt(s, 0x4, Math.round(turnOf({ ...b, rot: o.rot }) * 65536)) ? saved.add('rotation') : miss(label, 'its rotation');
        if (!same(o.fill, b.fill)) {
          if (o.fill?.type === 'solid' && b.fill?.type === 'solid' && modern && near(o.fill.alpha ?? 1, b.fill.alpha ?? 1) && patchFopt(s, 0x181, rgbOf(o.fill.color))) saved.add('fill colours'); else miss(label, 'its fill');
        }
        if (!same(o.line, b.line)) {
          const only = o.line && b.line && same({ ...o.line, color: 0, w: 0 }, { ...b.line, color: 0, w: 0 });
          const c = only && (o.line.color === b.line.color || patchFopt(s, 0x1c0, rgbOf(o.line.color))), w = only && (near(o.line.w, b.line.w, 1e-6) || patchFopt(s, 0x1cb, Math.round(o.line.w * EMU)));
          c && w ? saved.add('outlines') : miss(label, 'its outline');
        }
        for (const [k, t] of [['alt', 'its description'], ['img', 'the replaced picture'], ['crop', 'its crop'], ['flipH', 'its flip'], ['flipV', 'its flip'], ['shape', 'its shape'], ['adj', 'its shape handles'], ['sides', 'its borders'], ['shadow', 'its shadow'], ['bright', 'its brightness'], ['contrast', 'its contrast'], ['recolor', 'its recolouring'], ['opacity', 'its transparency'], ['valign', 'its text alignment'], ['inset', 'its text margins'], ['columns', 'its columns'], ['hidden', 'being hidden'], ['wordArt', 'its WordArt text'], ['gray', 'its picture effect'], ['saturate', 'its picture effect'], ['blur', 'its picture effect'], ['story', 'its text link']]) if (!same(o[k] || null, b[k] || null)) miss(label, t);
        if (b.type === 'table') { if (o.cells.length !== b.cells.length || o.cols.length !== b.cols.length) { miss(label, 'added or removed rows, columns or merged cells'); o.pub.skip = true; } else { delete o.pub.skip; tracks(s, o, b, label); if (tableLook(o) && tableLook(o) !== tableLook(b)) miss(label, 'its table lines and cell colours'); } }
        if (b.children) visit(b.children, absB, abs, s?.anchor ? { o, b } : null);
      }
    };
    visit(bp.objects, { x: 0, y: 0 }, { x: 0, y: 0 });
  }

  function place(s, o, abs, g) {
    if (!s) return false;
    let x = (abs.x - doc.page.w / 2) * EMU, y = (abs.y - doc.page.h / 2) * EMU, w = o.w * EMU, h = o.h * EMU;
    if (!modern) {
      if (raw.version === '97') return false;
      const c = raw.recordAt?.get(s.seq); if (c === undefined) return false;
      [x, y, x + w, y + h].forEach((v, i) => cv.setInt32(c + 6 + i * 4, Math.round(v), true)); return true;
    }
    let a = s.anchor; if (!a || a.at.some((k) => k === undefined)) return false;
    if (g) { const nx = (g.offNow.x - doc.page.w / 2) * EMU, ny = (g.offNow.y - doc.page.h / 2) * EMU, ox = (g.off.x - base.page.w / 2) * EMU, oy = (g.off.y - base.page.h / 2) * EMU; a = { ...a, sx: a.sx * g.kx, sy: a.sy * g.ky, dx: nx + (a.dx - ox) * g.kx, dy: ny + (a.dy - oy) * g.ky }; }
    if (a.rot90) { const cx = x + w / 2, cy = y + h / 2;[w, h] = [h, w]; x = cx - w / 2; y = cy - h / 2; }
    [x, y, x + w, y + h].forEach((v, i) => ev.setInt32(a.at[i], Math.round(i & 1 ? (v - a.dy) / (a.sy || 1) : (v - a.dx) / (a.sx || 1)), true));
    return true; // The Contents record repeats the text area size; Publisher recomputes it, so it is left alone.
  }
  function patchFopt(s, id, value) { const at = s?.fopt?.at.get(id); if (at === undefined) return false; ev.setUint32(at, value >>> 0, true); return true; }
  function tracks(s, o, b, label) {
    const a = [...o.cols, ...o.rows], z = [...b.cols, ...b.rows]; if (a.every((v, i) => near(v, z[i]))) return;
    if (!s.table?.sizeAt) return miss(label, 'its row and column sizes');
    a.forEach((v, i) => cv.setUint32(s.table.sizeAt[i], Math.round(v * EMU), true)); saved.add('table sizes');
  }

  // Text
  let quill = null;
  const wanted = new Map(), tables = new Map();
  for (const [id, st] of Object.entries(base.stories)) { const now = doc.stories[id]; if (now && [...pagesOf(doc)].some((p) => [...walk(p.objects)].some((o) => o.story === id)) && !sameText(now.paras, st.paras)) wanted.set(st.pub, now.paras); }
  for (const bp of pagesOf(base)) for (const b of walk(bp.objects)) if (b.type === 'table' && b.pub.text !== undefined) {
    const o = pagesOf(doc).flatMap((p) => [...walk(p.objects)]).find((x) => x.pub?.seq === b.pub.seq);
    if (o && !o.pub.skip && o.cells.some((c, i) => !sameText(c.paras, b.cells[i].paras))) tables.set(b.pub.text, o.cells.map((c) => c.paras));
  }
  if (wanted.size || tables.size) { if (!raw.quill?.text) miss('Text', 'text edits (Publisher 97 files)'); else { quill = rebuildText(raw.quill.stories.map((st) => { const cells = tables.get(st.id); return { st, id: st.id, cells, list: cells ? cells.flat() : wanted.get(st.id) }; })); saved.add('text'); } }

  /** jobs: the stories the file will have, each {id, st? (the stored story), list? (new paragraphs), cells?, frames?}. */
  function rebuildText(jobs, reshape = false) {
    const q = raw.quill, chars = [], paras = [], stories = [], extra = [], newFonts = [], none = new Uint8Array([4, 0, 0, 0]); let text = '';
    const colour = (hex) => { let i = extra.indexOf(rgbOf(hex)); if (i < 0) i = extra.push(rgbOf(hex)) - 1; return q.colors.length + i; };
    const basePs = new Map(); for (const st of Object.values(base.stories)) st.paras.forEach((p) => basePs.set(p.k, p)); for (const bp of pagesOf(base)) for (const o of walk(bp.objects)) o.cells?.forEach((c) => c.paras.forEach((p) => basePs.set(p.k, p)));
    const say = new Set();
    const runBlob = (r, fallback, style) => {
      const k = q.chars[r.k] ? r.k : fallback, b = raw.styleOf(k, style), set = {}, blob = q.chars[k]?.blob ?? none;
      if (k < 0) { set[0x12] = [0x12, 0x22, ...u32le(r.lang ?? langOf)]; for (const [id, key] of [[0x04, 'outline'], [0x05, 'shadow'], [0x13, 'smallCaps'], [0x14, 'caps']]) if (r[key]) set[id] = [id, 0x0a]; }
      const on = (id, id2, v) => { const d = v ? [id, 0x0a] : [id, 0x02]; set[id] = d; if (id2) set[id2] = [id2, d[1]]; };
      if (!!r.b !== !!b.b) on(0x02, 0x37, r.b); if (!!r.i !== !!b.i) on(0x03, 0x38, r.i);
      if (!near(r.size, b.size)) { const v = Math.round(r.size * EMU); set[0x0c] = [0x0c, 0x22, ...u32le(v)]; set[0x39] = [0x39, 0x22, ...u32le(v)]; }
      if (!!r.u !== !!b.u) set[0x1e] = [0x1e, 0x12, ...(r.u ? [1, 8] : [0, 0])];
      if ((r.sup || 0) !== (b.sup || 0)) set[0x0f] = [0x0f, 0x12, ...(r.sup ? [r.sup > 0 ? 1 : 2, 1] : [0, 0])];
      if (r.color !== b.color) { if (modern) { const n = u32le(colour(r.color)); set[0x2e] = [0x2e, 0x22, ...n]; set[0x44] = [0x44, 0x8a, ...u32le(10), 0, 0x22, ...n]; } else say.add('a text colour'); }
      if (r.font !== b.font) { const f = modern ? fontRef(r.font) : fontBlock(r.font); if (f) set[0x24] = f; else say.add(`the font "${r.font}" (only fonts already used in the file can be kept)`); }
      for (const [key, t] of [['highlight', 'text highlighting'], ['strike', 'strikethrough']]) if (r[key]) say.add(t);
      const wide = r.spacing ? trackingOf(r) : 1000; if (Math.abs(wide - (b.spacing ? trackingOf(b) : 1000)) > 1) { if (modern) set[0x1f] = [0x1f, 0x1a, wide & 255, wide >> 8]; else say.add('letter spacing'); }
      return Object.keys(set).length ? patchBlob(blob, set) : blob;
    };
    const langOf = q.chars.find((c) => c.props.lang)?.props.lang ?? 0x409;
    // A font is named once per writing system, always by its place in the font list.
    const fontRef = (name) => {
      let n = q.fonts.indexOf(name); if (n < 0) { if (newFonts.indexOf(name) < 0) newFonts.push(name); n = q.fonts.length + newFonts.indexOf(name); }
      const one = (id) => [id, 0x88, 8, 0, 0, 0, 0, 0x18, n & 255, n >> 8], body = [0, 1, 2, 3, 4, 0x2c].flatMap(one); return [0x24, 0x8a, ...u32le(body.length + 4), ...body];
    };
    // Reuse a font reference exactly as another run in this file stores it.
    const fontBlock = (name) => { const n = q.fonts.indexOf(name), e = n >= 0 && q.chars.find((c) => c.props.fontIndex === n); if (!e) return null; const v = new DataView(e.blob.buffer, e.blob.byteOffset, e.blob.length); for (let o = 4; o + 2 < e.blob.length;) { const id = e.blob[o], t = e.blob[o + 1], nested = [0xc0, 0x80, 0x82, 0x88, 0x8a, 0x90, 0x98, 0xa0].includes(t), len = nested ? v.getUint32(o + 2, true) : { 0x07: 2, 0x10: 2, 0x12: 2, 0x18: 2, 0x1a: 2, 0x20: 4, 0x22: 4, 0x58: 4, 0x68: 4, 0x70: 4, 0xb8: 4, 0x28: 8, 0x38: 16, 0x48: 24 }[t] ?? 0; if (id === 0x24) return [...e.blob.slice(o, o + 2 + len)]; o += 2 + len; } return null; };
    const paraBlob = (p, fallback) => {
      const k = q.paras[p.k] ? p.k : fallback, b = basePs.get(k) ?? (k < 0 ? q.paraDefaults[0] : null) ?? {}, blob = q.paras[k]?.blob ?? none, set = {}, len = (id, key) => { if (!near(p[key], b[key])) set[id] = [id, 0x22, ...u32le(Math.round((p[key] ?? 0) * EMU))]; };
      if (p.align !== (b.align ?? 'left')) set[0x04] = [0x04, 0x12, { left: 0, right: 1, center: 2, justify: 6 }[p.align] ?? 0, 0];
      len(0x12, 'before'); len(0x13, 'after'); len(0x0c, 'first'); len(0x0d, 'left'); len(0x0e, 'right');
      const lead = leadingToPub(p), was = leadingToPub(b); // An opened paragraph that was not changed gives the same number twice.
      if (!near(lead?.pt, was?.pt, 1e-6) || !near(lead?.sp ?? 1, was?.sp ?? 1, 0.0002)) set[0x34] = [0x34, 0x22, ...u32le(lead?.pt ? Math.round(lead.pt * EMU) * 8 + 1 : Math.round((lead?.sp ?? 1) * 152400) * 8 + 2)]; // Publisher ignores a spacing whose third bit is set.
      if (!same(p.list, b.list)) {
        const l = p.list, kind = l ? (l.bullet ? 0x17 : l.num ?? 0) : 0xff, body = [[0, kind], [1, l?.bullet?.codePointAt(0) ?? 0], [2, 0]].flatMap(([id, v]) => [id, 0x22, ...u32le(v)]); set[0x57] = [0x57, 0x8a, ...u32le(body.length + 4), ...body];
        if (l && !l.bullet && (l.start !== undefined || l.delim !== undefined)) say.add('the start number or brackets of a numbered list');
      }
      if (k < 0 && (p.tabs?.length || p.dropLines)) say.add('tab stops or drop capitals in new text');
      return Object.keys(set).length ? patchBlob(blob, set) : blob;
    };
    jobs.forEach(({ st, id, layout, list, cells, frames }) => {
      const start = text.length, own = { id, layout, frames, src: st?.index };
      if (!list) {
        text += q.text.slice(st.start, st.start + st.len);
        for (const [src, dst] of [[q.chars, chars], [q.paras, paras]]) { let prev = 0; for (const e of src) { if (e.end > st.start && prev < st.start + st.len) dst.push({ end: Math.min(e.end, st.start + st.len) - st.start + start, blob: e.blob }); prev = e.end; } }
        stories.push({ ...own, len: st.len, cellEnds: st.cellEnds }); return;
      }
      const fc = st ? Math.max(0, q.chars.findIndex((e) => e.end > st.start)) : -1, fp = st ? Math.max(0, q.paras.findIndex((e) => e.end > st.start)) : -1, tail = !st || /[\r\n\x0c]$/.test(q.text.slice(st.start, st.start + st.len)), links = [];
      const cellAt = cells && new Set(); if (cells) { let n = 0; for (const c of cells) cellAt.add((n += c.length) - 1); }
      const cellEnds = [];
      list.forEach((p, i) => {
        const pb = paraBlob(p, fp), last = i === list.length - 1; let lastBlob = null;
        for (const r of p.runs) { lastBlob = runBlob(r, fc, (q.paras[p.k] ?? q.paras[fp])?.props.style); const t = r.t.replace(/[\r\f]/g, ''); if (!t) continue; const at = text.length - start; if (r.link) { const l = links.at(-1); if (l?.url === r.link && at - l.end <= 1) l.end = at + t.length; else links.push({ url: r.link, start: at, end: at + t.length }); } text += t; push(chars, text.length, lastBlob); }
        if (!last || tail) { text += '\r'; push(chars, text.length, lastBlob); }
        if (cellAt?.has(i)) cellEnds.push(last ? text.length - start : text.length - start - 1);
        if (text.length > (paras.at(-1)?.end ?? 0)) paras.push({ end: text.length, blob: pb });
      });
      if (!st) { if (links.length) say.add('hyperlinks in new text (the words are kept)'); stories.push({ ...own, len: text.length - start, cellEnds: cells ? cellEnds : undefined }); return; }
      // Link and field marks sit at character positions: keep those before the edit, shift those after it.
      const oldT = q.text.slice(st.start, st.start + st.len), newT = text.slice(start); let pre = 0, suf = 0;
      while (pre < oldT.length && oldT[pre] === newT[pre]) pre++;
      while (suf < oldT.length - pre && suf < newT.length - pre && oldT.at(-1 - suf) === newT.at(-1 - suf)) suf++;
      const endOld = oldT.length - suf, shift = newT.length - oldT.length;
      const spare = [...links];
      // A link goes where its words are now, or away with them. Other fields (page numbers and the like) keep their place in the text.
      const moved = st.links?.map((l) => {
        if (l.len === undefined) throw new Error('A link table in this file has an unknown layout.');
        if (l.url) { const k = spare.findIndex((s) => s.url === l.url); if (k < 0) return null; const [s] = spare.splice(k, 1); return { start: s.start, len: s.end - s.start }; }
        if (!l.start && l.len === oldT.length - 1) return { start: 0, len: Math.max(1, newT.length - 1) };
        const to = l.start + l.len; if (to <= pre) return { start: l.start, len: l.len }; if (l.start >= endOld) return { start: l.start + shift, len: l.len };
        if (l.start <= pre && to >= endOld && l.len + shift > 0) return { start: l.start, len: l.len + shift };
        const words = oldT.slice(l.start, to), at = newT.indexOf(words); if (words.trim() && at >= 0 && newT.indexOf(words, at + 1) < 0) return { start: at, len: l.len };
        say.add('a field whose words were changed (the words are kept)'); return null;
      });
      if (spare.length) say.add('new or changed hyperlinks');
      stories.push({ ...own, len: text.length - start, cellEnds: cells ? cellEnds : st.cellEnds, links: moved });
    });
    // Whatever follows the last story is copied as it was.
    const doneAt = q.stories.reduce((n, s) => Math.max(n, s.start + s.len), 0), shift = text.length - doneAt; text += q.text.slice(doneAt);
    for (const [src, dst] of [[q.chars, chars], [q.paras, paras]]) src.forEach((e) => { if (e.end > doneAt) dst.push({ end: e.end + shift, blob: e.blob }); });
    for (const t of say) miss('Text', t);
    return writeQuill(q, { text, stories, chars, paras, extraColors: extra, extraFonts: newFonts, reshape });
  }

  async function exportModern() {
    const labelOf = (o) => (o.story ? `"${textOf(doc.stories[o.story].paras).replace(/\s+/g, ' ').slice(0, 30)}"` : o.name ? `"${o.name}"` : { image: 'Picture', group: 'Group', table: 'Table', wordart: 'WordArt' }[o.type] ?? (o.pub ? `Shape ${o.pub.seq}` : 'Shape'));
    const plan = await buildStructure({ cfb, raw, base, doc, saved, miss, labelOf }), q = raw.quill; if (!q?.text) throw new Error('This file has no text section, so it cannot be rebuilt as .pub.');
    const byId = new Map(q.stories.map((s) => [s.id, s])), jobs = [], was = new Map(Object.values(base.stories).map((s) => [s.pub, s.paras])), all = pagesOf(doc).flatMap((p) => [...walk(p.objects)]); let reshape = false, edited = false;
    const now = new Map([...plan.ids].map(([story, id]) => [id, doc.stories[story].paras])), grids = new Map(all.filter((o) => o.type === 'table' && !plan.tables.some((t) => t.object === o)).map((o) => [o.pub.text, o])), old = new Map(pagesOf(base).flatMap((p) => [...walk(p.objects)]).filter((o) => o.type === 'table').map((o) => [o.pub.text, o]));
    for (const st of q.stories) {
      if (plan.gone.has(st.id)) { reshape = true; continue; }
      const job = { st, id: st.id }, frames = now.has(st.id) ? plan.frames.get(st.id) : undefined, before = framesOf(base, 's' + st.id).length; if (frames !== undefined && frames !== before) { job.frames = frames; reshape = true; }
      if (now.has(st.id) && !sameText(now.get(st.id), was.get(st.id))) job.list = now.get(st.id);
      const g = grids.get(st.id), b = old.get(st.id); if (g && b && g.cells.some((c, i) => !sameText(c.paras, b.cells[i].paras))) { job.cells = g.cells.map((c) => c.paras); job.list = job.cells.flat(); }
      if (job.list) edited = true; jobs.push(job);
    }
    for (const [id, list] of now) if (!byId.has(id)) { jobs.push({ id, list, frames: plan.frames.get(id) }); reshape = true; }
    for (const { id, object } of plan.tables) { const cells = object.cells.map((c) => c.paras); jobs.push({ id, cells, list: cells.flat(), frames: cells.length }); reshape = true; }
    // A stored story nothing refers to is dropped by Publisher on opening, which would shift the cell lists of later tables.
    if (jobs.length > 1) { const kept = jobs.filter((j) => !(j.st && j.st.len <= 1 && !j.list && !plan.listed.has(j.id))); if (kept.length && kept.length < jobs.length) { jobs.splice(0, jobs.length, ...kept); reshape = true; } }
    // The text section always holds at least one story; an emptied file keeps one blank, unused one.
    if (!jobs.length) jobs.push({ st: q.stories[0], id: q.stories[0].id, list: [{ align: 'left', runs: [{ ...raw.styleOf(0, 0), t: '' }] }] });
    // Publisher refuses files whose story numbers are not in ascending order.
    if (reshape) jobs.sort((a, b) => a.id - b.id); jobs.forEach((j) => { j.layout = plan.layout.get(j.id); });
    if (edited) saved.add('text'); if (edited || reshape) cfb.streams.set('Quill/QuillSub/CONTENTS', rebuildText(jobs, reshape));
    const bytes = writeCfb(cfb); await verifyModern(bytes, doc, lost); return { bytes, saved: [...saved], lost: [...new Set(lost)] };
  }

  cfb.streams.set('Contents', contents); if (escher) cfb.streams.set('Escher/EscherStm', escher); if (quill) cfb.streams.set('Quill/QuillSub/CONTENTS', quill);
  const bytes = writeCfb(cfb);
  await verify(bytes, doc, base, wanted, tables);
  return { bytes, saved: [...saved], lost: [...new Set(lost)] };
}
const push = (list, end, blob) => { const l = list.at(-1); if (l && l.blob === blob) l.end = end; else list.push({ end, blob }); };
const strip = (paras) => JSON.stringify(paras.map(({ k, runs, cont, st, ...p }) => { const out = []; for (const { k: _, ...r } of runs) { const l = out.at(-1); if (l && same({ ...l, t: 0 }, { ...r, t: 0 })) l.t += r.t; else out.push({ ...r }); } return { ...p, runs: out }; }));
const sameText = (a, b) => strip(a) === strip(b);

/** Opens the finished file again and compares it with what was meant to be written. */
async function verify(bytes, doc, base, wanted, tables) {
  const { doc: back } = await importPub(bytes), fail = (m) => { throw new Error(`The .pub copy failed its self-check (${m}), so it was not saved. Your design is unchanged.`); };
  const all = (d) => new Map(pagesOf(d).flatMap((p) => [...walk(p.objects)]).filter((o) => o.pub).map((o) => [o.pub.seq, o])), A = all(back), B = all(base);
  if (A.size !== B.size) fail('object count');
  for (const [id, st] of Object.entries(base.stories)) { const want = wanted.get(st.pub) ?? st.paras, got = back.stories[id]; if (!got || textOf(got.paras) !== textOf(want)) fail('text of story ' + st.pub); }
  for (const [text, cells] of tables) { const t = [...A.values()].find((o) => o.pub.text === text); if (!t || t.cells.some((c, i) => textOf(c.paras) !== textOf(cells[i]))) fail('table text'); }
}

/** Opens the rebuilt file again and checks every page, object, position and word against the design. */
async function verifyModern(bytes, doc, lost = []) {
  const { doc: back } = await importPub(bytes), fail = (m) => { throw new Error(`The .pub copy failed its self-check (${m}), so it was not saved. Your design is unchanged.`); };
  if (back.pages.length !== doc.pages.length) fail(`${back.pages.length} pages instead of ${doc.pages.length}`);
  const flat = (d, list, ox = 0, oy = 0, out = []) => { for (const o of list) { if (!o.children && !o.w && !o.h) continue; out.push({ o, d, x: o.x + ox, y: o.y + oy }); if (o.children) flat(d, o.children, o.x + ox, o.y + oy, out); } return out; };
  // A .pub has one kind of object for boxes and shapes: any of them can hold words. The words themselves are compared below.
  const kind = (o) => (o.type === 'shape' ? 'text' : o.type), words = ({ o, d }) => (o.story ? textOf(d.stories[o.story].paras) : o.type === 'table' ? o.cells.map((c) => textOf(c.paras)).join('\t') : '').replace(/[\r\f]/g, '');
  [...doc.masters, ...doc.pages].forEach((p, i) => {
    const q = [...back.masters, ...back.pages][i], a = flat(doc, p.objects), b = q ? flat(back, q.objects) : [], extra = b.length - a.length; if (!q || extra < 0 || extra > (p.bg ? 1 : 0)) fail(`page ${i + 1} has ${b.length} objects instead of ${a.length}`);
    a.forEach((m, k) => { const n = b[k + extra], name = m.o.name ?? m.o.type; if (kind(m.o) !== kind(n.o) && m.o.type !== 'image') fail(`"${name}" came back as ${n.o.type}`); if ([m.x - n.x, m.y - n.y, m.o.w - n.o.w, m.o.h - n.o.h].some((v) => Math.abs(v) > 0.6)) fail(`the position of "${name}"`); if (words(m) !== words(n)) fail(`the text of "${name}"`); if (m.o.type === 'table' && tableLook(m.o) && tableLook(m.o) !== tableLook(n.o)) lost.push(`${name}: some of its table lines or cell colours`); });
  });
}
