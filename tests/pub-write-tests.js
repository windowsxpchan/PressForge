/* Checks for writing new objects, pages and pictures into Publisher files. SPDX-License-Identifier: AGPL-3.0-only */
import { importPub } from '../app/js/pub/import.js';
import { exportPub } from '../app/js/pub/export.js';
import { readCfb } from '../app/js/pub/cfb.js';
import { readQuill } from '../app/js/pub/quill.js';
import { Contents, Drawing, kid, open, get, val, readProps, md4 } from '../app/js/pub/records.js';
import { Bin, blocks } from '../app/js/pub/blocks.js';
import * as M from '../app/js/model.js';

const uniq = (l) => new Set(l).size === l.length;
export default function (T, { load, eq, ok }, MODERN) {
  /** Rules every sample file obeys, checked without the reader or writer's own bookkeeping. */
  const sound = (bytes, strict) => {
    const s = readCfb(bytes).streams, u = s.get('Contents'), b = new Bin(u), C = new Contents(u), D = new Drawing(s.get('Escher/EscherStm'), s.get('Escher/EscherDelayStm')), q = readQuill(s.get('Quill/QuillSub/CONTENTS')), live = C.records.filter((r) => r.dir);
    ok(b.u32(8) === u.length && b.u32(0x1a) + b.u32(b.u32(0x1a)) === u.length, 'length or directory position'); const h = blocks(b, 0x2e, 0x2a + b.u32(0x2a)); eq([8, 10].map((i) => h.find((x) => x.id === i).value), [u.length, b.u32(0x1a)], 'repeated header values');
    const refs = (l, r) => { for (const x of l) if ([0x68, 0x70].includes(x.type) && val(x) !== 0xffffffff && val(x)) ok(C.has(val(x)), `record ${r.seq} (type ${r.type}) names the missing record ${val(x)}`); else if ([0x88, 0x90, 0xa0].includes(x.type)) refs(open(x), r); };
    for (const r of live) { ok(!r.parent || C.has(r.parent), `record ${r.seq} has no parent`); if ([1, 0x10, 0x20, 0x30, 0x43, 0x44, 0x61, 0x65, 0x63].includes(r.type)) refs(C.list(r.seq), r); }
    const ids = [], pics = []; const go = (g) => g.kids.forEach((n) => { if (n.type === 0xf003) return go(n); if (n.type !== 0xf004) return; ids.push(new DataView(kid(n, 0xf00a).data.slice().buffer).getUint32(0, true)); const p = readProps(kid(n, 0xf00b)); if (p.has(0x104)) pics.push(p.get(0x104).v); }); go(D.root); ok(uniq(ids), 'shape numbers repeat');
    const v = (n, t) => new DataView(kid(n, t).data.slice().buffer), fdg = v(D.dg, 0xf008), f = v(D.group, 0xf006); eq(fdg.getUint32(0, true), ids.length, 'shape total'); ok(f.getUint32(0, true) > Math.max(...ids), 'highest shape number'); const n = f.getUint32(4, true) - 1; eq(f.byteLength, 16 + n * 8, 'number table');
    for (const i of ids) { const c = (i >> 10) - 1; ok(f.getUint32(16 + c * 8, true) === 1 && (i & 1023) < f.getUint32(20 + c * 8, true), `shape number ${i} was never claimed`); }
    const store = D.store?.kids ?? [], delay = s.get('Escher/EscherDelayStm'); pics.forEach((i) => ok(i <= store.length, 'picture number')); store.forEach((k) => { const d = new DataView(k.data.slice().buffer), at = d.getUint32(28, true), l = d.getUint32(20, true); if (l && k.data[0] > 4) { eq(new Bin(delay).u32(at + 4), l - 8, 'picture length'); eq([...md4(delay.slice(at + 25, at + l))], [...k.data.slice(2, 18)], 'picture fingerprint'); } });
    for (const [q0, l] of live.map((r) => [r.seq, C.list(r.seq)])) if (C.records[q0].type < 0x31 && !D.map.has(q0) && C.records[q0].type !== 0x30) ok(!get(l, 0x27), `text box ${q0} has no drawing`);
    const text = q.stories.map((x) => x.id), used = [...D.map.keys()].map((x) => get(C.list(x), 0x27)).filter(Boolean).map(val); used.forEach((x) => ok(text.includes(x), `text ${x} is missing`)); ok(uniq(text), 'text numbers repeat'); if (strict) eq(text, [...text].sort((a, z) => a - z), 'Publisher refuses files whose texts are out of order'); eq(q.stories.reduce((a, x) => a + x.len, 0), q.text.length, 'text length');
    const reg = live.find((r) => r.type === 0x61), e = (get(C.list(reg.seq), 2) ? open(get(C.list(reg.seq), 2)) : []).map((x) => [1, 2, 3].map((i) => val(get(open(x), i)))); for (const [t, , at] of e) eq(val(get(C.list(at), 0x27)), t, 'text box register'); eq(e.length, live.filter((r) => r.type === 1 && get(C.list(r.seq), 0x27)).length, 'registered text boxes');
    for (const c of q.chunks.filter((c) => c.name === 'MCLD')) { const m = new Bin(q.u8.slice(c.at, c.at + c.len)); const kept = m.u32(4), nums = Array.from({ length: kept }, (_, i) => m.u32(8 + i * 4)); let o = 8 + 4 * kept; eq(kept, q.stories.length, 'layout notes'); eq(nums.every((n, i) => !i || n > nums[i - 1]) && nums.at(-1) === m.u32(0), true, 'layout numbers rise'); for (let i = 0; i < kept; i++) { o += m.u32(o); let k = m.u32(o); o += 4; while (k--) o += m.u32(o); } eq(o, c.len, 'layout note size'); }
    // Each rule below was found by opening files in Publisher 2010, which refuses (or never finishes opening) a file that breaks it.
    const numbers = live.find((r) => r.type === 0x65), listed = numbers && get(C.list(numbers.seq), 2) ? open(get(C.list(numbers.seq), 2)).map((x) => val(get(open(x), 7))) : null, notes = q.chunks.find((c) => c.name === 'MCLD');
    if (listed && notes) { const m = new Bin(q.u8.slice(notes.at, notes.at + notes.len)); eq(Array.from({ length: m.u32(4) }, (_, i) => m.u32(8 + i * 4)), [...listed].sort((a, z) => a - z), 'layout numbers in the text and in the records'); }
    for (const c of q.chunks.filter((c) => c.name === 'TOKN')) { const m = new Bin(q.u8.slice(c.at, c.at + c.len)), n = m.u32(0), st = q.stories[c.id], at = Array.from({ length: n + 1 }, (_, i) => m.u32(12 + i * 4)); eq(at[n], st.len, 'end of a link table'); ok(at.every((x, i) => !i || x > at[i - 1]), 'link positions rise'); st.links.forEach((l) => ok(l.len > 0 && l.start + l.len <= st.len, 'length of a link')); }
    for (const e of q.chars) for (const x of blocks(new Bin(e.blob), 4, e.blob.length)) if ([0x0f, 0x1e].includes(x.id)) eq(x.type, 0x12, 'kind of value for underline and superscript');
    q.dirs.forEach((d, i) => ok(!i || new Bin(q.u8).u16(d.at + 2) > 0, 'an empty page in the list of text parts'));
    eq(q.chunks.filter((c) => c.name === 'TCD ').length, live.filter((r) => r.type === 0x10).length, 'cell lists');
  };
  const round = async (b, doc) => { const r = await exportPub(b, doc); sound(r.bytes, r.saved.length > 0); return { ...r, back: (await importPub(r.bytes)).doc }; };
  const photo = async (color, w = 60, h = 40) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = color; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(8, 8, 20, 12); return new Uint8Array(await (await new Promise((k) => c.toBlob(k, 'image/png'))).arrayBuffer()); };
  const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg" width="80" height="50"><circle cx="40" cy="25" r="20" fill="#c25"/></svg>');
  const fill = async (d, p) => {
    d.images.photo = { mime: 'image/png', data: await photo('#246') }; d.images.drawn = { mime: 'image/svg+xml', data: svg };
    const text = M.newText(d, [M.para('A new heading ěš', { font: 'Brand New Font', size: 26, b: true, color: '#c02040' }, { align: 'center' }), M.para('Second', { font: 'Times New Roman', size: 12, i: true }, { list: { bullet: '•' }, left: 18, first: -18, leading: { sp: 1.5 } })], { x: 40, y: 50, w: 220, h: 90 }, { valign: 'middle', fill: { type: 'solid', color: '#ffeecc', alpha: 1 } });
    const tbl = M.newTable(3, 2, { x: 60, y: 400, w: 240, h: 90 }); tbl.cells.forEach((c, i) => { c.paras[0].runs[0].t = 'Cell ' + i; });
    const g = M.group([M.newShape(1, { x: 200, y: 300, w: 60, h: 40 }), M.newText(d, [M.para('In a group')], { x: 210, y: 310, w: 80, h: 20 }), M.group([M.newShape(3, { x: 300, y: 300, w: 20, h: 40 }, { rot: 90 }), M.newShape(12, { x: 330, y: 330, w: 40, h: 40 })])]);
    p.objects.push(text, M.newShape(3, { x: 300, y: 60, w: 80, h: 50 }, { rot: 30, line: { color: '#112233', w: 2.5, dash: [3, 1] }, fill: { type: 'gradient', kind: 'linear', angle: 90, stops: [{ p: 0, color: '#ff0000', alpha: 1 }, { p: 40, color: '#00ff00', alpha: 1 }, { p: 100, color: '#0000ff', alpha: 1 }] }, shadow: { x: 3, y: 4, color: '#808080', alpha: 0.5 } }),
      M.newShape(20, { x: 50, y: 200, w: 150, h: 30 }, { fill: null, line: { color: '#445566', w: 3, end: { type: 'triangle', w: 1, l: 1 } }, flipV: true }),
      { id: M.uid(), type: 'image', rot: 0, shape: 1, x: 80, y: 240, w: 120, h: 80, img: 'photo', crop: [0.1, 0, 0.2, 0], fill: null, line: null }, { id: M.uid(), type: 'image', rot: 90, shape: 1, x: 250, y: 240, w: 80, h: 50, img: 'drawn', fill: null, line: null }, g, tbl,
      { id: M.uid(), type: 'wordart', rot: 0, shape: 136, x: 60, y: 520, w: 200, h: 50, wordArt: { text: 'Hello', font: 'Impact', bold: true, italic: false }, fill: { type: 'solid', color: '#336699', alpha: 1 }, line: null });
  };
  const near = (a, b, m) => ok(Math.abs(a - b) < 0.02, `${m}: ${a} instead of ${b}`);

  T('The structure rules used below hold for every original file', async () => { for (const f of MODERN) { try { sound(await load(f)); } catch (e) { throw new Error(f + ': ' + e.message); } } });
  for (const f of MODERN) T(`${f}: new objects of every kind are written`, async () => {
    const b = await load(f), { doc } = await importPub(b), p = doc.pages[0], n = p.objects.length; await fill(doc, p); const { back, lost } = await round(b, doc), q = back.pages[0].objects.slice(n), [t, s, l, i1, i2, g, tb, wa] = q;
    eq(q.map((o) => o.type), ['text', 'shape', 'shape', 'image', 'image', 'group', 'table', 'wordart'], 'kinds'); eq(lost, [], 'lost');
    const [h, two] = back.stories[t.story].paras; eq([h.runs[0].t, h.runs[0].font, h.runs[0].size, h.runs[0].color, h.runs[0].b, h.align, t.valign, t.fill.color], ['A new heading ěš', 'Brand New Font', 26, '#c02040', true, 'center', 'middle', '#ffeecc'], 'text style'); eq([two.list.bullet, two.left, two.first, two.leading.sp, two.runs[0].font, two.runs[0].i], ['•', 18, -18, 1.5, 'Times New Roman', true], 'paragraph');
    eq([s.rot, s.line.dash, s.fill.kind, s.fill.angle, s.fill.stops.map((x) => [Math.round(x.p), x.color])], [30, [3, 1], 'linear', 90, [[0, '#ff0000'], [40, '#00ff00'], [100, '#0000ff']]], 'shape style'); near(s.line.w, 2.5, 'line'); near(s.shadow.y, 4, 'shadow'); eq([l.flipV, l.line.end.type, l.shape], [true, 'triangle', 20], 'line');
    eq([...back.images[i1.img].data], [...doc.images.photo.data], 'picture bytes'); near(i1.crop[2], 0.2, 'crop'); eq([i2.rot, back.images[i2.img].mime], [90, 'image/png'], 'drawing'); eq([g.children.map((c) => c.type), g.children[2].children[0].rot, tb.cells.map((c) => M.plain(c.paras)), wa.wordArt], [['shape', 'text', 'group'], 90, [0, 1, 2, 3, 4, 5].map((x) => 'Cell ' + x), { text: 'Hello', font: 'Impact', bold: true, italic: false }], 'group, table, WordArt');
  });
  for (const f of MODERN) T(`${f}: new, moved and deleted pages are written`, async () => {
    const b = await load(f), { doc } = await importPub(b), a = M.newPage(), z = M.newPage(doc.pages[0].master); a.bg = { type: 'solid', color: '#ddeeff', alpha: 1 }; await fill(doc, z); doc.pages.splice(0, 0, z); doc.pages.push(a, M.newPage()); let r = await round(b, doc);
    eq(r.back.pages.map((p) => p.objects.length), [8, ...doc.pages.slice(1, -2).map((p) => p.objects.length), 1, 0], 'pages'); eq([r.back.pages.at(-2).objects[0].fill.color, r.back.pages.at(-2).objects[0].w.toFixed(1)], ['#ddeeff', doc.page.w.toFixed(1)], 'background');
    // A second round: open the written file, turn the pages round and drop the first new one.
    const d2 = r.back; d2.pages.reverse(); const cut = d2.pages.pop(); ok(cut.objects.length === 8, 'which page'); const r2 = await round(r.bytes, d2); eq(r2.back.pages.map((p) => p.objects.length), d2.pages.map((p) => p.objects.length), 'after turning'); ok(r2.saved.includes('deleted pages') && r2.saved.includes('page order'), r2.saved.join());
  });
  for (const f of MODERN) T(`${f}: each object can be deleted by itself`, async () => {
    const b = await load(f), n = (await importPub(b)).doc.pages[0].objects.length;
    for (let i = 0; i < Math.min(n, 6); i++) { const { doc } = await importPub(b); doc.pages[0].objects.splice(i, 1); doc.pages[0].objects.push(M.newTable(2, 2, { x: 40, y: 40, w: 100, h: 30 })); eq((await round(b, doc)).back.pages[0].objects.length, n, 'object ' + i); }
  });
  T('Links stay on their words when the text around them changes', async () => {
    const b = await load('LinkAt10And20And30And40'), linked = (d) => Object.values(d.stories)[0].paras.flatMap((p) => p.runs).filter((r) => r.link).map((r) => [r.t, r.link]), open1 = async () => { const { doc } = await importPub(b); return { doc, runs: Object.values(doc.stories)[0].paras[0].runs }; };
    let { doc, runs } = await open1(); const was = linked(doc); eq(was.length, 4, 'links read'); runs.forEach((r) => { if (!r.link) r.t = 'more ' + r.t; }); eq(linked((await round(b, doc)).back), was, 'text added everywhere');
    ({ doc, runs } = await open1()); runs.filter((r) => r.link)[1].t = ''; eq(linked((await round(b, doc)).back), was.filter((_, i) => i !== 1), 'one link deleted');
    ({ doc, runs } = await open1()); runs.forEach((r) => { if (r.link) r.t = ''; }); eq(linked((await round(b, doc)).back), [], 'all links deleted');
    ({ doc, runs } = await open1()); runs.forEach((r) => { r.t = r.link ? 'go' : r.t; }); eq(linked((await round(b, doc)).back), was.map(([, u]) => ['go', u]), 'shorter words');
  });
  T('Every text setting is written the way Publisher stores it', async () => {
    const b = await load('Sample_2010'); for (const [key, value] of [['b', true], ['i', true], ['u', 1], ['sup', 1], ['sup', -1], ['smallCaps', true], ['caps', true], ['outline', true], ['shadow', true], ['size', 19], ['color', '#cc2200'], ['font', 'Impact']]) {
      const { doc } = await importPub(b), p = doc.pages[0]; p.objects.push(M.newText(doc, [M.para('Setting', { [key]: value })], { x: 50, y: 60, w: 200, h: 60 })); const { back } = await round(b, doc); eq(back.stories[back.pages[0].objects.at(-1).story].paras[0].runs[0][key], value, key);
    }
  });
  for (const f of MODERN) T(`${f}: everything deleted leaves a sound file`, async () => {
    const b = await load(f), { doc } = await importPub(b); doc.pages.forEach((p) => { p.objects = []; }); const r = await round(b, doc); eq(M.allPages(r.back).flatMap((p) => p.objects).length, doc.masters.flatMap((p) => p.objects).length, 'left over'); await fill(r.back, r.back.pages[0]); eq((await round(r.bytes, r.back)).back.pages[0].objects.length, 8, 'filled again');
  });
  for (const f of ['Sample', 'SampleBrochure', 'SampleNewsletter', '60685', '51318']) T(`${f}: grouping, ungrouping and stacking are written`, async () => {
    const b = await load(f), { doc } = await importPub(b); let n = 0;
    for (const p of doc.pages) { const g = p.objects.findIndex((o) => o.type === 'group'); if (g >= 0) { p.objects.splice(g, 1, ...M.ungroup(p.objects[g])); n++; } p.objects.reverse(); if (p.objects.length > 2) { const two = p.objects.splice(0, 2); p.objects.push(M.group(two)); n++; } }
    const r = await round(b, doc), look = (d) => d.pages.map((p) => [...M.walk(p.objects)].map((o) => [o.type, Math.round(o.x), Math.round(o.y), o.story ? M.plain(d.stories[o.story].paras) : ''])); const x = look(r.back), y = look(doc); x.forEach((p, i) => p.forEach((o, k) => { eq([o[0], o[3]], [y[i][k][0], y[i][k][3]], 'order'); ok(Math.abs(o[1] - y[i][k][1]) < 2, 'place'); })); return n + ' groups changed';
  });
  T('Linked text boxes keep their chain when one is added or removed', async () => {
    const b = await load('SampleNewsletter'), { doc } = await importPub(b), id = Object.keys(doc.stories).find((s) => M.framesOf(doc, s).length === 3), fr = M.framesOf(doc, id), page = doc.pages.find((p) => p.objects.includes(fr[1])); ok(page, 'no chain'); page.objects.splice(page.objects.indexOf(fr[1]), 1);
    const r = await round(b, doc), left = M.framesOf(r.back, id); eq(left.map((o) => o.pub.seq), [fr[0], fr[2]].map((o) => o.pub.seq), 'chain'); const last = left[1]; r.back.pages[0].objects.push({ ...M.clone(last), id: M.uid(), pub: undefined, frame: 2 }); eq(M.framesOf((await round(r.bytes, r.back)).back, id).length, 3, 'longer chain');
  });
  T('Styles changed on existing objects are written', async () => {
    const b = await load('SampleBrochure'), { doc } = await importPub(b), all = doc.pages.flatMap((p) => p.objects), pic = all.find((o) => o.type === 'image'), box = all.find((o) => o.type === 'text'), shape = all.find((o) => o.type === 'shape' && o.shape !== 20); doc.images.n = { mime: 'image/png', data: await photo('#a31') };
    Object.assign(pic, { img: 'n', crop: null }); Object.assign(box, { valign: 'bottom', fill: { type: 'solid', color: '#abcdef', alpha: 0.5 }, inset: [1, 2, 3, 4] }); if (shape) Object.assign(shape, { fill: null, line: { color: '#ff00ff', w: 4 } }); const r = await round(b, doc), find = (o) => r.back.pages.flatMap((p) => p.objects).find((x) => x.pub.seq === o.pub.seq);
    eq([...r.back.images[find(pic).img].data], [...doc.images.n.data], 'picture'); eq([find(box).valign, find(box).fill.color, find(box).inset.map(Math.round)], ['bottom', '#abcdef', [1, 2, 3, 4]], 'box'); if (shape) eq([find(shape).fill, find(shape).line.color], [null, '#ff00ff'], 'shape'); eq(r.lost, [], 'lost');
  });
  T('More than a thousand new objects get valid numbers', async () => { const b = await load('Simple'), { doc } = await importPub(b); for (let i = 0; i < 2100; i++) doc.pages[0].objects.push(M.newShape(1, { x: i % 500, y: i / 4, w: 5, h: 5 })); eq((await round(b, doc)).back.pages[0].objects.length, doc.pages[0].objects.length, 'objects'); });
  T('A table with new rows and a new page size are written', async () => { const b = await load('Sample'), { doc } = await importPub(b), t = doc.pages.flatMap((p) => p.objects).find((o) => o.type === 'table'); t.rows.push(20); t.h += 20; for (let c = 0; c < t.cols.length; c++) t.cells.push({ r: t.rows.length - 1, c, rs: 1, cs: 1, paras: [M.para('Extra ' + c)] }); M.resizePage(doc, 400, 500); const r = await round(b, doc), n = r.back.pages.flatMap((p) => p.objects).find((o) => o.type === 'table'); eq([n.rows.length, M.plain(n.cells.at(-1).paras), Math.round(r.back.page.w), Math.round(r.back.page.h)], [t.rows.length, 'Extra ' + (t.cols.length - 1), 400, 500], 'table and page'); });
  T('Table lines and cell colours are written and read back', async () => {
    const b = await load('Sample'), { doc } = await importPub(b), t = M.newTable(3, 3, { x: 40, y: 60, w: 300, h: 90 }); t.grid = { color: '#336699', w: 1.5 }; t.cells[0].fill = '#ffcc00'; t.cells[4].fill = '#112233';
    t.cells[8].lines = { t: { color: '#c02040', w: 3 }, l: { color: '#c02040', w: 3 }, b: null, r: null }; doc.pages[0].objects.push(t, M.newText(doc, [M.para('After the table')], { x: 40, y: 200, w: 200, h: 40 }));
    const r = await round(b, doc), n = r.back.pages[0].objects.at(-2); eq(r.lost, [], 'lost'); eq(M.tableLook(n), M.tableLook(t), 'look'); eq(n.cells.map((c) => c.fill ?? null), t.cells.map((c) => c.fill ?? null), 'cell colours');
    // Change it in the written file, then take every line and colour away.
    n.cells[0].fill = '#00aaff'; n.grid = { color: '#000000', w: 0.5 }; n.cells.forEach((c) => delete c.lines); const r2 = await round(r.bytes, r.back), n2 = r2.back.pages[0].objects.at(-2); eq([M.tableLook(n2), r2.lost], [M.tableLook(n), []], 'changed look');
    n2.grid = { color: '#000000', w: 0 }; n2.cells.forEach((c) => { delete c.fill; delete c.lines; }); const n3 = (await round(r2.bytes, r2.back)).back.pages[0].objects.at(-2); eq([n3.cells.filter((c) => c.fill).length, M.tableLines(n3).filter((l) => l.w > 0).length], [0, 0], 'cleared');
  });
  T('Text colours use the form Publisher reads', async () => {
    const b = await load('Sample_2010'), { doc } = await importPub(b); doc.pages[0].objects.push(M.newText(doc, [M.para('Pink', { color: '#e6188a' })], { x: 40, y: 60, w: 200, h: 40 })); const r = await round(b, doc), q = readQuill(readCfb(r.bytes).streams.get('Quill/QuillSub/CONTENTS')), at = q.text.lastIndexOf('Pink'); ok(at >= 0, 'text');
    const pl = q.chunks.find((c) => c.name === 'PL  '), raw = q.u8.slice(pl.at, pl.at + pl.len), hit = [...raw.keys()].filter((i) => raw[i] === 0x12 && raw[i + 4] === 1 && raw[i + 5] === 0x22 && raw[i + 6] === 0xe6 && raw[i + 7] === 0x18 && raw[i + 8] === 0x8a); ok(hit.length, 'full colour entry');
    ok(q.chars.some((c) => { const l = [...c.blob]; return l.some((v, i) => v === 0x44 && l[i + 1] === 0x8a && l[i + 2] === 10); }), 'colour by number');
  });
  T('Gradients run the way Publisher draws them', async () => {
    const b = await load('Sample'), { doc } = await importPub(b), angles = [0, 45, 90, 135, 180, 270], at = doc.pages[0].objects.length; for (const angle of angles) doc.pages[0].objects.push(M.newShape(1, { x: 40, y: 60, w: 80, h: 50 }, { fill: { type: 'gradient', kind: 'linear', angle, stops: [{ p: 0, color: '#ff0000', alpha: 1 }, { p: 100, color: '#0000ff', alpha: 1 }] } }));
    const r = await round(b, doc), s = readCfb(r.bytes).streams, D = new Drawing(s.get('Escher/EscherStm'), s.get('Escher/EscherDelayStm')), now = r.back.pages[0].objects.slice(at); eq(now.map((o) => [((o.fill.angle % 360) + 360) % 360, o.fill.stops.map((x) => x.color)]), angles.map((a) => [a, ['#ff0000', '#0000ff']]), 'read back');
    // In the file, 180 puts the first colour at the top and 270 puts it on the left.
    eq(now.map((o) => (readProps(kid(D.map.get(o.pub.seq), 0xf00b)).get(0x18b)?.v ?? 0) >>> 16), angles.map((a) => (a + 180) % 360), 'stored angle');
  });
}
