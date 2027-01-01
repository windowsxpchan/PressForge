/* Browser-run checks over real Publisher files. Open /tests/ on the local server. SPDX-License-Identifier: AGPL-3.0-only */
import { importPub } from '../app/js/pub/import.js';
import { exportPub } from '../app/js/pub/export.js';
import { readCfb, writeCfb } from '../app/js/pub/cfb.js';
import { readQuill, writeQuill } from '../app/js/pub/quill.js';
import { zip, unzip } from '../app/js/zip.js';
import * as M from '../app/js/model.js';
import { shapePath, hasShape } from '../app/js/shapes.js';
import { SHAPE_TYPES } from '../app/js/pub/shapes-data.js';
import pubWrite from './pub-write-tests.js';
import pptTests from './ppt-tests.js';
import printTests from './print-tests.js';
import officeTests from './office-tests.js';
import cmykTests from './cmyk-tests.js';
import recolourTests from './recolour-tests.js';
import workTests from './work-tests.js';
import makeTests from './make-tests.js';
import { renderPage, splitAt } from '../app/js/render.js';
import { leadingFromPub, leadingToPub } from '../app/js/pub/lines.js';

const GOOD = ['51318', '60685', 'LinkAt0And10', 'LinkAt10', 'LinkAt10And20And30', 'LinkAt10And20And30And40', 'LinkAt10Longer', 'LinkAt20', 'Sample', 'Sample2', 'Sample2000', 'Sample2_2010', 'Sample3', 'Sample3_2010', 'Sample4', 'Sample4_2010', 'Sample98', 'SampleBrochure', 'SampleNewsletter', 'Sample_2010', 'Simple', 'fdo59355-1'];
const MODERN = GOOD.filter((f) => !['Sample2000', 'Sample98', 'fdo59355-1'].includes(f));
const FUZZ = ['4701121678278656', '4918886059278336', '6325615354773504'].map((n) => 'clusterfuzz-testcase-minimized-POIHPBFFuzzer-' + n);
const load = async (f, ext = 'pub') => new Uint8Array(await (await fetch(`fixtures/${f}.${ext}`)).arrayBuffer());
const eq = (a, b, m) => { const x = JSON.stringify(a), y = JSON.stringify(b); if (x !== y) throw new Error(`${m}: got ${x?.slice(0, 160)}, wanted ${y?.slice(0, 160)}`); };
const ok = (c, m) => { if (!c) throw new Error(m); };
const same8 = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
const objs = (d) => M.allPages(d).flatMap((p) => [...M.walk(p.objects)]);
const slim = (d) => objs(d).map((o) => [o.pub?.seq, o.type, ...[o.x, o.y, o.w, o.h, o.rot].map((v) => Math.round(v * 20) / 20)]);
const texts = (d) => Object.fromEntries(Object.entries(d.stories).map(([k, s]) => [k, M.plain(s.paras)]));
const cells = (d) => objs(d).filter((o) => o.cells).map((o) => o.cells.map((c) => M.plain(c.paras)));
// The .pub files hold a "#" and a page number ("12") that the reference text files leave out.
const squash = (s) => s.replace(/[\s\u00a0#]+/g, '').replace('page12', 'page');
const tests = [];
const T = (name, fn) => tests.push({ name, fn });

for (const f of GOOD) T(`${f}: container survives a rewrite`, async () => {
  const a = readCfb(await load(f)), b = readCfb(writeCfb(a)); eq([...b.streams.keys()].sort(), [...a.streams.keys()].sort(), 'streams');
  for (const [k, v] of a.streams) ok(same8(v, b.streams.get(k)), 'stream differs: ' + k);
});
for (const f of GOOD) T(`${f}: opens and draws every page`, async () => {
  const { doc } = await importPub(await load(f)); ok(doc.pages.length, 'no pages');
  for (const p of doc.pages) { const e = renderPage(doc, p, () => 'data:,'); ok(!/NaN|undefined/.test(e.outerHTML), 'bad numbers in the drawing'); }
});
for (const f of GOOD.filter((x) => x !== 'fdo59355-1')) T(`${f}: text stream rebuild keeps all meaning`, async () => {
  const q = readQuill(readCfb(await load(f)).streams.get('Quill/QuillSub/CONTENTS'));
  const out = readQuill(writeQuill(q, { text: q.text, stories: q.stories.map((s) => ({ len: s.len, cellEnds: s.cellEnds, links: s.links?.map((l) => ({ start: l.start, len: l.len })) })), chars: q.chars, paras: q.paras }));
  for (const k of ['text', 'stories', 'fonts', 'colors', 'charDefaults', 'paraDefaults']) eq(out[k], q[k], k);
  for (const k of ['chars', 'paras']) eq(out[k].map((e) => [e.end, [...e.blob]]), q[k].map((e) => [e.end, [...e.blob]]), k);
  // Every chunk that is not a page table must be byte-identical.
  const body = (z) => z.chunks.filter((c) => !/^(FDP|BTE)/.test(c.name)).map((c) => [c.name, c.id, [...z.u8.subarray(c.at, c.at + c.len)].join()]).sort(); eq(body(out), body(q), 'chunks');
});
for (const f of ['Sample', 'Sample2', 'Sample3', 'Sample4']) T(`${f}: text matches the reference extraction`, async () => {
  const { doc } = await importPub(await load(f)), want = squash(new TextDecoder().decode(await load(f, 'txt')));
  const got = [...Object.values(texts(doc)), ...cells(doc).flat()].map(squash).filter(Boolean); for (const g of got) for (const part of g.match(/.{1,60}/g)) ok(want.includes(part), 'not in the reference: ' + part);
  ok(got.join('').length > 0.9 * want.length, `only ${got.join('').length} of ${want.length} characters`);
});
for (const f of GOOD) T(`${f}: unchanged save is an identical design`, async () => {
  const b = await load(f), { doc } = await importPub(b), r = await exportPub(b, doc); eq(r.lost, [], 'lost'); eq(r.saved, [], 'saved');
  const x = readCfb(b), y = readCfb(r.bytes); for (const [k, v] of x.streams) ok(same8(v, y.streams.get(k)), 'stream changed: ' + k);
});
for (const f of GOOD.filter((x) => x !== 'fdo59355-1')) T(`${f}: moves and resizes are written`, async () => {
  const b = await load(f), { doc } = await importPub(b); let n = 0;
  for (const p of doc.pages) for (const o of p.objects) { if (o.type === 'group') { o.x += 9; M.scaleContent({ ...doc, stories: {} }, o, 1.25, 0.8); o.children[0].x += 4; } else { o.x += 10; o.y -= 5.5; if (o.type !== 'table') { o.w *= 1.1; o.h *= 0.9; } } n++; }
  const want = slim(doc), r = await exportPub(b, doc); if (n) ok(r.saved.includes('positions and sizes'), 'nothing written: ' + r.lost);
  const got = slim((await importPub(r.bytes)).doc); got.forEach((g, i) => g.forEach((v, k) => ok(typeof v !== 'number' || Math.abs(v - want[i][k]) < 0.11, `object ${g[0]} field ${k}: ${v} instead of ${want[i][k]}`)));
});
for (const f of GOOD.filter((x) => x !== 'fdo59355-1')) T(`${f}: text edits are written`, async () => {
  const b = await load(f), { doc } = await importPub(b); let i = 0;
  for (const s of Object.values(doc.stories)) { const p = s.paras[0]; p.runs[0].t = 'Žluťoučký kůň ' + i++ + ' ' + p.runs[0].t; s.paras.push(M.clone(p)); }
  for (const o of objs(doc)) if (o.cells) o.cells[1].paras[0].runs[0].t = 'New cell text';
  const t = texts(doc), c = cells(doc), r = await exportPub(b, doc), back = (await importPub(r.bytes)).doc; eq(texts(back), t, 'text'); eq(cells(back), c, 'cells'); ok(r.saved.includes('text'), 'not saved');
});
for (const f of MODERN) T(`${f}: text formatting is written`, async () => {
  const b = await load(f), { doc } = await importPub(b), st = Object.entries(doc.stories).find(([, s]) => M.plain(s.paras).length > 4); if (!st) return 'no text';
  const r0 = st[1].paras[0].runs[0], want = { b: !r0.b, i: !r0.i, size: 33, color: '#12ab9f', u: r0.u ? 0 : 1 }; Object.assign(r0, want); st[1].paras[0].align = 'center'; st[1].paras[0].before = 7;
  const res = await exportPub(b, doc), p = (await importPub(res.bytes)).doc.stories[st[0]].paras[0], g = p.runs[0]; eq([!!g.b, !!g.i, g.size, g.color, g.u ? 1 : 0, p.align, p.before], [want.b, want.i, 33, want.color, want.u, 'center', 7], 'style'); eq(res.lost, [], 'lost');
});
T('Long text grows past one property page and survives', async () => {
  const b = await load('SampleNewsletter'), { doc } = await importPub(b), s = Object.values(doc.stories)[0], base = s.paras[0];
  for (let i = 0; i < 400; i++) { const p = M.clone(base); p.runs = [0, 1, 2].map((k) => ({ ...base.runs[0], t: `word${i}-${k} `, size: 8 + ((i + k) % 40), b: k === 1 })); s.paras.push(p); }
  const t = texts(doc), r = await exportPub(b, doc), back = (await importPub(r.bytes)).doc; eq(texts(back), t, 'text'); const id = Object.keys(doc.stories)[0]; eq(back.stories[id].paras.at(-1).runs.map((x) => x.size), s.paras.at(-1).runs.map((x) => x.size), 'sizes');
});
T('Edits a .pub cannot hold are listed, never dropped silently', async () => {
  const b = await load('Sample'), { doc } = await importPub(b); doc.pages[0].objects[0].opacity = 0.5; doc.pages[0].objects[1].hidden = true; let r = await exportPub(b, doc); for (const w of ['transparency', 'hidden']) ok(r.lost.some((l) => l.includes(w)), `not reported: ${w} (${r.lost})`);
  const o = await load('Sample2000'), old = (await importPub(o)).doc; old.pages[0].objects.push(M.newShape(1, { x: 0, y: 0, w: 10, h: 10 })); old.pages[1].objects.shift(); old.pages.push(M.newPage()); r = await exportPub(o, old); for (const w of ['New object', 'deleted here', 'added page']) ok(r.lost.some((l) => l.includes(w)), `not reported: ${w} (${r.lost})`);
});
for (const f of FUZZ) T(`Damaged file ${f.slice(-8)} is handled`, async () => { try { const { doc } = await importPub(await load(f)); ok(doc.pages.length, 'no pages'); return 'opened'; } catch (e) { ok(/file|document/i.test(e.message), 'unclear message: ' + e.message); return e.message; } });
T('Cut-off and scrambled files never hang', async () => {
  const b = await load('SampleBrochure'); let opened = 0;
  for (let i = 0; i < 24; i++) { const c = i % 2 ? b.slice(0, Math.floor((b.length * i) / 25)) : b.slice(); if (!(i % 2)) for (let k = 0; k < 40; k++) c[(k * 7919 * (i + 1)) % c.length] ^= 0x5a; const t = performance.now(); try { await importPub(c); opened++; } catch { /* an error is fine */ } ok(performance.now() - t < 4000, 'took too long'); }
  return opened + ' of 24 still opened';
});
T('Scaling content scales type, strokes, insets and children', () => {
  const d = M.newDoc({ w: 200, h: 100 }), t = M.newText(d, [M.para('Hi', { size: 20 }, { before: 4 })], { x: 10, y: 10, w: 50, h: 30 }), s = M.newShape(1, { x: 60, y: 10, w: 40, h: 40 }, { line: { color: '#000000', w: 2 } }), g = M.group([t, s]);
  M.scaleContent(d, g, 2, 2); const c = g.children; eq([g.w, g.h, d.stories[t.story].paras[0].runs[0].size, d.stories[t.story].paras[0].before, c[0].inset[0], c[1].line.w, c[1].x, c[1].w], [180, 80, 40, 8, 6, 4, 100, 80], 'scaled');
});
T('Page resize scales everything to fit', () => {
  const d = M.newDoc({ w: 100, h: 200 }); d.pages[0].objects.push(M.newShape(1, { x: 0, y: 0, w: 100, h: 200 }), M.newText(d, [M.para('A', { size: 10 })], { x: 25, y: 50, w: 50, h: 20 }));
  M.resizePage(d, 400, 400); const [bg, t] = d.pages[0].objects; eq([bg.x, bg.w, bg.h, t.x, t.y, t.w, d.stories[t.story].paras[0].runs[0].size], [0, 400, 400, 150, 100, 100, 20], 'fit');
});
T('Ungrouping a rotated group leaves children where they were', () => {
  const g = { x: 0, y: 0, w: 100, h: 100, rot: 90, children: [{ id: 'a', x: 0, y: 0, w: 20, h: 20, rot: 0 }] }, [o] = M.ungroup(g); eq([o.x, o.y, o.rot].map(Math.round), [80, 0, 90], 'placed');
});
T('Every preset shape has a clean outline', () => { let n = 0; for (const [k, t] of Object.entries(SHAPE_TYPES)) if (hasShape(t)) { n++; ok(!/NaN|undefined|Infinity/.test(shapePath(t, null, null, 80, 50).d), k); } return n + ' shapes'; });
T('Linked text splits without losing a character', () => {
  const ps = Array.from({ length: 12 }, (_, i) => M.para(`Paragraph ${i} ` + 'lorem ipsum dolor '.repeat(6), { size: 11 })), [a, b] = splitAt(ps, 140, 200); ok(a.length && b.length, 'did not split');
  eq(M.plain(a) + (b[0].cont ? '' : '\n') + M.plain(b), M.plain(ps), 'text');
});
T('ZIP round trip', async () => { const f = { 'a.json': '{"x":1}', 'b/c.bin': Uint8Array.from({ length: 5000 }, (_, i) => i * i) }, u = await unzip(await zip(f, true)); eq(new TextDecoder().decode(u['a.json']), f['a.json'], 'text'); ok(same8(u['b/c.bin'], f['b/c.bin']), 'bytes'); });

pubWrite(T, { load, eq, ok }, MODERN);
T('Bringing two versions together', async () => {
  const { merge } = await import('../app/js/merge.js'), o = (id, x = 0, more = {}) => ({ id, x, y: 0, ...more }), D = (objs, stories = {}, more = {}) => ({ title: 't', pages: [{ id: 'p', objects: objs }], masters: [], stories, ...more }), ids = (d) => d.pages[0].objects.map((q) => q.id + q.x).join(), b = D([o('a'), o('b'), o('c')]), J = (v) => JSON.parse(JSON.stringify(v));
  eq(ids(merge(b, D([o('a', 5), o('b'), o('c')]), D([o('a'), o('b', 7), o('c')]))), 'a5,b7,c0', 'both'); eq(ids(merge(b, D([o('a'), o('m'), o('b'), o('c')]), D([o('a'), o('b'), o('t'), o('c')]))), 'a0,m0,b0,t0,c0', 'added'); eq(ids(merge(b, D([o('b'), o('c')]), D([o('a'), o('b')]))), 'b0', 'deleted'); eq(ids(merge(b, D([o('b'), o('c')]), D([o('a', 9), o('b'), o('c')]))), 'a9,b0,c0', 'changed beats deleted'); eq(ids(merge(b, D([o('c'), o('a'), o('b')]), D([o('a'), o('b', 3), o('c')]))), 'c0,a0,b3', 'order');
  const P = (...l) => ({ s: { paras: l } }), t = [o('a', 0, { story: 's' })], q = (m, h) => merge(D(t, P('1', '2', '3')), D(t, P(...m)), D(t, P(...h))).stories.s.paras.join(''); eq(q(['x', '2', '3'], ['1', '2', 'y']), 'x2y', 'ends'); eq(q(['1', '2', '3', '4'], ['0', '1', '2', '3']), '01234', 'added lines'); eq(q(['1', 'm', '3'], ['1', 't', '3']), '1m3', 'same line'); eq(q(['1', '3'], ['1', '2', 'z']), '1z', 'removed line');
  const r = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647); for (let n = 1; n < 300; n++) { const z = r(n * 77), base = D([...'abcde'].map((k) => o(k, 0, { story: 's' + k })), Object.fromEntries([...'abcde'].map((k) => ['s' + k, { paras: ['1', '2'] }]))), mess = (d, who) => { d = J(d); const l = d.pages[0].objects; for (let i = 0; i < 4; i++) { const k = Math.floor(z() * l.length), w = z(); if (w < 0.35 && l[k]) l[k].x = Math.floor(z() * 99); else if (w < 0.5) l.splice(k, 1); else if (w < 0.7) { const id = who + i; l.splice(k, 0, o(id, 1, { story: 's' + id })); d.stories['s' + id] = { paras: ['n'] }; } else if (w < 0.85 && l[k]) l.push(...l.splice(k, 1)); else if (l[k]) d.stories[l[k].story].paras[0] = who + i; } return d; };
    const A = mess(base, 'A'), B = mess(base, 'B'), one = merge(base, B, A), two = merge(A, A, one); eq(JSON.stringify(two), JSON.stringify(one), 'they end up different'); const l = one.pages[0].objects; eq(new Set(l.map((x) => x.id)).size, l.length, 'twice'); ok(l.every((x) => one.stories[x.story]), 'text lost'); for (const x of [...A.pages[0].objects, ...B.pages[0].objects]) if (/^[AB]/.test(x.id)) ok(l.some((y) => y.id === x.id), 'new thing lost'); }
});
T('Locked PDFs: every kind of lock, right, wrong and missing passwords', async () => {
  const L = await import('./lock-pdf.js'), I = await import('../app/js/ai/import.js'); for (const r of [2, 3, 4, 5, 6]) for (const u of ['', 's\u00e9cret']) { const b = await L.lockedPdf(r, u), go = async (p) => { try { const pdf = await I.readPdf(b, p), d = (await I.importAi(pdf, 'x', { flow: true })).doc, q = Object.values(d.stories)[0].paras[0].runs[0]; return [q.t, q.link, d.pages[0].objects.length, pdf.limited].join(); } catch (e) { return e.code ?? e.message; } }; const good = 'Locked words,https://example.org/,2,'; eq(await go(), u ? 'password' : good + 'true', r + ' none'); eq(await go('wrong'), 'password', r + ' wrong'); eq(await go(u), good + 'true', r + ' user'); eq(await go('owner!'), good + 'false', r + ' owner'); }
  eq((await I.importAi(await I.readPdf(await L.lockedPdf(6, '', 'o', { P: -4 })), 'x', { flow: true })).doc.warnings.length, 0, 'free to change');
});
T('Slideshows: every deck draws, and PowerPoint files are well formed', async () => {
  const { TEMPLATES } = await import('../app/js/templates.js'), { templateDoc } = await import('../app/js/panels.js'), { exportPptx } = await import('../app/js/pptx.js'), { unzip } = await import('../app/js/zip.js'), S = await import('../app/js/slides.js'), decks = TEMPLATES.filter((t) => t.slides); ok(decks.length === 192 && new Set(decks.map((t) => t.name)).size === 192, decks.length + ' decks');
  for (const t of decks) { const d = templateDoc(t); eq(d.pages.length, t.pages, t.name); ok(d.slides && d.pages.every((p) => p.notes && p.trans && p.objects.length), t.name); ok(!/undefined|NaN/.test(JSON.stringify(d)), t.name + ' has gaps'); const deep = (l) => { for (const o of l) { ok(!o.line || o.line.w > 0, t.name + ': a line without thickness'); if (o.children) deep(o.children); } }; for (const p of d.pages) deep(p.objects); { const z = await unzip(await exportPptx(d, () => ({ x: 0, y: 0, w: 960, h: 540 }))); for (const n of Object.keys(z)) if (/slide\d+\.xml$/.test(n)) ok(!/NaN|undefined|Infinity/.test(new TextDecoder().decode(z[n])), t.name + ': ' + n); } for (const s of Object.values(d.stories)) for (const p of s.paras) for (const r of p.runs) ok(r.size >= 13 || !isNaN(r.t), t.name + ': ' + r.size + ' pt ' + r.t); }
  const d = templateDoc(decks[0]), o = d.pages[1].objects.filter((x) => x.story); Object.keys(S.ANIMS).forEach((k, i) => { const q = d.pages[2 + (i % 3)].objects[i]; q.anim = { type: k, on: i % 2 ? 'auto' : 'click', ms: 400 }; }); Object.keys(S.TRANS).forEach((k, i) => { d.pages[i].trans = { type: k, ms: 700 }; }); d.pages[3].auto = 4; d.pages[4].skip = true; d.loop = true; o[0].anim = { type: 'fade', on: 'click' };
  const z = await unzip(await exportPptx(d, () => ({ x: 0, y: 0, w: 960, h: 540 }))), text = (n) => new TextDecoder().decode(z[n]), names = Object.keys(z); for (const n of names) if (/\.(xml|rels)$/.test(n)) ok(!new DOMParser().parseFromString(text(n), 'text/xml').querySelector('parsererror'), n);
  for (const n of names.filter((x) => x.endsWith('.rels'))) for (const m of text(n).matchAll(/Target="([^"]+)"(?! TargetMode)/g)) { const dir = n.replace(/_rels\/[^/]+$/, ''), at = new URL(m[1], 'http://y/' + dir).pathname.slice(1); ok(z[at], n + ' points to ' + at); } for (const m of text('[Content_Types].xml').matchAll(/PartName="\/([^"]+)"/g)) ok(z[m[1]], 'type without ' + m[1]);
  for (let i = 1; i <= d.pages.length; i++) { const x = text(`ppt/slides/slide${i}.xml`), ids = [...x.matchAll(/<p:cTn id="(\d+)"/g)].map((m) => m[1]); eq(new Set(ids).size, ids.length, 'timing ids'); for (const m of x.matchAll(/spid="(\d+)"/g)) ok(x.includes(`<p:cNvPr id="${m[1]}"`), 'nothing with id ' + m[1]); } ok(/show="0"/.test(text('ppt/slides/slide5.xml')) && /advTm="4000"/.test(text('ppt/slides/slide4.xml')) && names.filter((n) => /notesSlide\d+\.xml$/.test(n)).length === d.pages.length, 'skip, time or notes');
});
T('Slide numbers follow their slide', async () => { const { renumber } = await import('../app/js/slides.js'), { TEMPLATES } = await import('../app/js/templates.js'), { templateDoc } = await import('../app/js/panels.js'), d = templateDoc(TEMPLATES.find((t) => t.slides)), num = () => d.pages.map((p) => { const o = p.objects.find((x) => x.name === 'Slide number'); return o ? d.stories[o.story].paras[0].runs[0].t : ''; }); d.pages.unshift(d.pages.pop()); renumber(d); num().forEach((t, i) => ok(t === '' || t === String(i + 1), num().join())); const o = d.pages[3].objects.find((x) => x.name === 'Slide number'); d.stories[o.story].paras[0].runs[0].t = 'Extra'; renumber(d); ok(num().includes('Extra'), 'own words changed'); });
T('Fax pictures in scanned PDFs match the original dots', async () => {
  const { fax } = await import('../app/js/ai/fax.js'), j = await (await fetch(new URL('./fax.json', import.meta.url))).json(), un = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)), raw = un(j.raw); for (const [m, k] of [['CompressionCCITT4', -1], ['CompressionCCITT3', 0]]) { const o = fax(un(j[m].data), { k, columns: 203, rows: 90 }); eq(o.length, raw.length, m); let d = 0; o.forEach((v, i) => { if ((v ^ raw[i]) & (i % 26 === 25 ? 0xe0 : 255)) d++; }); eq(d, 0, m + ' dots'); ok(fax(un(j[m].data).slice(0, 60), { k, columns: 203, rows: 90 }).length === raw.length, 'cut short'); }
});
T('Page choices such as 1-3, 8', async () => { const { pagesOf } = await import('../app/js/pdf-ask.js'); eq(JSON.stringify([pagesOf('1-3, 8', 9), pagesOf('8,2 2', 9), pagesOf('0', 9), pagesOf('4-2', 9), pagesOf('10', 9), pagesOf('x', 9), pagesOf('', 9)]), '[[0,1,2,7],[1,7],null,null,null,null,null]'); });
T('Tracing: size, holes, corners and islands', async () => {
  const C = await import('../app/js/curves.js'), F = (w, h, f) => Float32Array.from({ length: w * h }, (_, i) => f((i % w) + 0.5, Math.floor(i / w) + 0.5)), box = (p) => Object.values(C.boxOf(C.toPath(p.lines))), near = (a, b, e, m) => a.forEach((v, i) => ok(Math.abs(v - b[i]) < e, m + ' ' + a)), n = (p) => C.countPoints(p.lines);
  for (const smooth of [0.5, 1, 3]) { const [c] = C.trace(F(200, 200, (x, y) => 80 - Math.hypot(x - 100, y - 100)), 200, 200, { smooth }); near(box(c), [20, 20, 160, 160], smooth * 2 + 0.3, 'circle'); ok(n(c) <= 8, 'circle points ' + n(c)); const s = C.trace(F(200, 200, (x, y) => Math.min(x - 40, 160 - x, y - 40, 160 - y)), 200, 200, { smooth }); near(box(s[0]), [40, 40, 120, 120], 0.05, 'square'); eq(n(s[0]), 4, 'square points'); }
  const rings = F(300, 300, (x, y) => { const r = Math.hypot(x - 150, y - 150); return r < 20 || (r > 50 && r < 90) || (r > 110 && r < 140) ? 1 : -1; }), all = C.trace(rings, 300, 300, {}); eq(all.map((p) => p.lines.length).join(), '2,2,1', 'nested'); eq(C.trace(rings, 300, 300, { outer: true }).map((p) => p.lines.length).join(), '1', 'outer'); eq(C.trace(F(50, 50, () => -1), 50, 50, {}).length, 0, 'nothing'); eq(C.trace(F(50, 50, () => 1), 50, 50, {}).length, 1, 'everything');
});
T('Outlines: every shape survives being turned into points', async () => {
  const C = await import('../app/js/curves.js'); let k = 0; for (const t of Object.values(SHAPE_TYPES)) { if (!hasShape(t)) continue; const p = C.parsePath(shapePath(t, null, null, 90, 60).d), l = C.toLines(p); if (!l.length) continue; const a = C.boxOf(p), o = { type: 'shape', x: 5, y: 7, w: 90, h: 60, rot: 40, flipV: true, shape: t }, f = { ...o }, q = C.boxOf(C.toPath(l)); for (const s of 'xywh') ok(Math.abs(a[s] - q[s]) < 0.05, t + ' ' + s); C.wear(o, f, l); const again = C.toLines(C.parsePath(shapePath(0, null, o.custom, o.w, o.h).d)); eq(C.countPoints(again), C.countPoints(l), 'points of ' + t); ok(!/NaN/.test(JSON.stringify(o)), t + ' NaN'); const few = C.simplify(l, 60); ok(C.countPoints(few) <= C.countPoints(l), 'more points ' + t); k++; } return k + ' shapes';
});
T('Into a group and out again changes nothing', () => {
  for (const g of [{ rot: 0 }, { rot: 33 }, { rot: 70, flipH: true }, { rot: 200, flipV: true }, { rot: 15, flipH: true, flipV: true }]) { Object.assign(g, { x: 20, y: 30, w: 200, h: 100 }); const o = { x: 51, y: 62, w: 30, h: 44, rot: 17 }, q = M.outOf(g, M.into(g, { ...o })); for (const k of ['x', 'y', 'rot']) ok(Math.abs(o[k] - q[k]) < 1e-9, k + JSON.stringify(q)); ok(!q.flipH && !q.flipV, 'flips'); }
});
pptTests(T, { load, eq, ok });
printTests(T, { eq, ok });
recolourTests(T, { eq, ok });
cmykTests(T, { eq, ok });
workTests(T, { eq, ok });
makeTests(T, { eq, ok });
officeTests(T, { eq, ok });
const extra = await import('./app-tests.js').then((m) => m.default, () => null); if (extra) extra(T, { load, eq, ok, texts, slim });
// These were made in Publisher 2016 for this purpose.
T('Publisher 2016: WordArt colours, balloons, alignment, blank pages', async () => {
  const at = async (f) => (await importPub(await load(f))).doc, w = (await at('WordArt2016')).pages[0].objects;
  eq([w[0].fill, w[0].line?.color, w[1].fill.color, w[5].fill.pattern], [{ type: 'solid', color: '#ffffff', alpha: 1 }, '#000000', '#000000', true], 'WordArt'); const d = await at('WordArt2016'), e = renderPage(d, d.pages[0], () => 'data:,x'); ok(e.querySelector('mask image') && e.querySelector('pattern image'), 'the pattern shows through the letters');
  eq((await at('Align2016')).stories[(await at('Align2016')).pages[0].objects[0].story].paras.map((p) => p.align), ['center', 'right', ...Array(7).fill('justify')], 'alignment');
  const b = (await at('Balloons2016')).pages[0].objects.map((o) => shapePath(o.shape, o.adj, null, o.w, o.h).d); eq(b.length, 16, 'balloons'); eq([0, 2].map((i) => b[i].split('L').length), [7, 4], 'a tail, and none when it points inside'); ok(b[12].split('\n').length === 4, 'three bubbles');
  eq((await at('Blank2016')).pages.map((p) => p.objects.length), [2, 5, 0], 'the blank page is kept and the spare slot is not');
});
T('.pub: lines stand as far apart as in Publisher', async () => {
  const p = (font, leading, size = 20) => ({ runs: [{ t: 'Hxg', font, size }], ...(leading && { leading }) }), drawn = (l) => (l?.sp ? Math.round(l.sp * 120) : 'own'), F = ['Arial', 'Georgia', 'Segoe UI', 'Trebuchet MS', 'Calibri', 'Century Gothic', 'Rockwell', 'Some Unknown Font'];
  eq([leadingToPub(p('Georgia', { sp: 0.88 })), leadingToPub(p('Segoe UI')), leadingToPub(p('Calibri')), leadingToPub(p('Arial', { pt: 14 }))], [{ sp: 0.9907 }, { sp: 1.243 }, null, { pt: 14 }].map((v) => v ?? undefined), 'to Publisher');
  eq([leadingFromPub(p('Calibri')), leadingFromPub(p('Arial')), leadingFromPub(p('Georgia'), { sp: 1 }).sp], [undefined, { sp: 0.91 }, 0.89], 'from Publisher');
  for (const f of F) for (const sp of [null, 0.7, 0.88, 0.95, 1.1, 1.2, 1.5, 2]) { const l = sp && { sp }, there = leadingToPub(p(f, l)), back = leadingFromPub(p(f), there); if (sp) { const a = drawn(l), b = back ? drawn(back) : a; ok(Math.abs(a - b) <= 1, f + ' ' + sp + ': ' + a + ' ' + b); } else eq(back, undefined, f); }
  ok(Math.abs(leadingToPub({ runs: [{ t: 'big', font: 'Calibri', size: 40 }, { t: 'small', font: 'Segoe UI', size: 10 }], leading: { sp: 0.9 } }).sp - 1.08 / 1.221) < 1e-3, 'the largest letters set the height');
  const { makePub, readFile } = await import('../app/js/files.js'), d = M.newDoc({ w: 400, h: 600 }); F.slice(0, 7).forEach((f, i) => d.pages[0].objects.push(M.newText(d, [{ ...M.para('One', { font: f, size: 18 }), ...(i % 2 && { leading: { sp: 0.9 } }) }], { x: 20, y: 20 + i * 70, w: 300, h: 50 }, { auto: false })));
  const first = await makePub(d, null), r = await readFile(first.bytes, 'x.pub'), get = (x) => x.pages[0].objects.map((o) => drawn(x.stories[o.story].paras[0].leading)); eq(get(r.doc), get(d), 'saved and opened');
  const { raw } = await importPub(first.bytes), at = raw.quill.paras.map((x) => [...x.blob]).filter((b) => b.includes(0x34)).map((b) => b[b.indexOf(0x34) + 2] & 7); ok(at.length && at.every((v) => v === 2), 'numbers Publisher accepts ' + at);
});
T('.pub: what wraps in Publisher', async () => {
  const wraps = async (f) => (await importPub(await load(f))).raw, r = await wraps('60685'), kinds = [...r.shapes.values()].filter((s) => s.blocks).map((s) => [s.blocks.find((b) => b.id === 4)?.value, !!s.noWrap]); ok(kinds.some(([v, n]) => v === 0 && n) && kinds.every(([v, n]) => n === (v === 0)), 'old file');
  const { makePub } = await import('../app/js/files.js'), d = M.newDoc({ w: 400, h: 300 }); d.pages[0].objects = [M.newText(d, [M.para('One')], { x: 10, y: 10, w: 200, h: 90 }), { ...M.newText(d, [M.para('Two')], { x: 90, y: 10, w: 90, h: 40 }), wrap: 'square' }, M.newShape(1, { x: 50, y: 50, w: 50, h: 50 })];
  const { raw } = await importPub((await makePub(d, null)).bytes), got = [...raw.shapes.values()].filter((s) => s.blocks).slice(-3).map((s) => [4, 5].map((i) => s.blocks.find((b) => b.id === i)?.value ?? null)); eq(got, [[256, null], [null, null], [256, null]], 'new file');
});
T('Pictures that do not state their size, and Symbol bullets', async () => {
  const { doc } = await importPub(await load('SampleNewsletter')), img = Object.values(doc.images).filter((i) => /svg/.test(i.mime)).map((i) => new TextDecoder().decode(i.data).match(/viewBox="([^"]*)"/)[1].split(' ').map(Number)); ok(img.every((v) => v[2] > 1 && v[3] > 1), 'sizes ' + JSON.stringify(img));
  const o = doc.pages[0].objects.find((o) => o.story && doc.stories[o.story].paras.some((p) => p.list?.bullet === '\u00b7')); ok(o && renderPage(doc, doc.pages[0], () => null).textContent.includes('\u2022'), 'bullet');
});
T('.pub: turned and mirrored shapes, points outside the box, very detailed outlines', async () => {
  const { makePub } = await import('../app/js/files.js'), { turnOf } = await import('../app/js/pub/build.js'), C = await import('../app/js/curves.js');
  eq([{ rot: 25 }, { rot: 25, flipH: true }, { rot: 25, flipV: true }, { rot: 25, flipH: true, flipV: true }, { flipH: true }].map(turnOf), [25, 335, 335, 25, 0], 'stored turn');
  const save = async (o, from = null) => { const d = M.newDoc({ w: 400, h: 400 }); d.pages[0].objects = [o]; const r = await makePub(d, from); return { ...r, o: (await importPub(r.bytes)).doc.pages[0].objects[0] }; }, slim = (o) => [o.x, o.y, o.w, o.h, o.rot ?? 0].map((v) => Math.round(v * 10) / 10).concat(!!o.flipH, !!o.flipV);
  let first; for (const rot of [0, 25, 45, 100, 180, 315]) for (const [flipH, flipV] of [[false, false], [true, false], [false, true], [true, true]]) { const o = { ...M.newShape(6, { x: 110, y: 130, w: 180, h: 120 }), rot, flipH, flipV }, r = await save(o); eq(slim(r.o), slim(o), rot + ' ' + flipH + flipV); if (rot === 45 && !flipH && !flipV) first = r.bytes; }
  const doc = (await importPub(first)).doc, o = doc.pages[0].objects[0]; o.flipH = true; const again = (await importPub((await exportPub(first, doc)).bytes)).doc.pages[0].objects[0]; eq(slim(again), slim(o), 'mirrored later');
  const wide = M.newShape(0, { x: 50, y: 50, w: 200, h: 100 }); wide.custom = { w: 1000, h: 500, v: [[0, 0], [-300, 200], [1300, 700], [1000, 500], [0, 500]], s: [0x4000, 0x2001, 1, 0x6000, 0x8000] }; eq((await save(wide)).o.custom.v, wide.custom.v, 'points outside the box');
  const wavy = [{ closed: true, pts: Array.from({ length: 70000 }, (_, i) => { const a = (i / 70000) * 2 * Math.PI, r = 120 + 30 * Math.sin(a * 9) + (((i * 7919) % 5) - 2) * 0.4; return { x: 150 + r * Math.cos(a), y: 150 + r * Math.sin(a), a: null, b: null }; }) }], big = M.newShape(0, { x: 50, y: 50, w: 300, h: 300 }); C.wear(big, { x: 50, y: 50, w: 300, h: 300 }, wavy); ok(big.custom.v.length > 65535, 'not detailed enough');
  const r = await save(big); ok(r.o.custom.v.length < 65536 && r.o.custom.v.length > 20, 'points ' + r.o.custom.v.length); ok(/finest detail/.test(JSON.stringify(r.lost)), 'no word about it'); return r.o.custom.v.length + ' points kept';
});
const t0 = performance.now(), res = await Promise.all(tests.map(async (t) => { try { return { ...t, note: await t.fn() }; } catch (e) { return { ...t, err: e.message }; } }));
const bad = res.filter((r) => r.err); globalThis.results = { total: res.length, failed: bad.map((r) => r.name + ' → ' + r.err), ms: Math.round(performance.now() - t0) };
document.getElementById('sum').textContent = `${res.length - bad.length} of ${res.length} passed in ${results.ms} ms`;
for (const r of [...bad, ...res.filter((x) => !x.err)]) { const li = document.createElement('li'); li.className = r.err ? 'bad' : 'ok'; li.textContent = r.name + (r.err ? ' → ' + r.err : r.note ? ` (${r.note})` : ''); document.getElementById('out').append(li); }
