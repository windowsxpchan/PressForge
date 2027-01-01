/* Checks for opening PowerPoint files. The decks in fixtures/slides* were made for this in PowerPoint 2010. SPDX-License-Identifier: AGPL-3.0-only */
import { importPptx, isPptx } from '../app/js/ppt/pptx.js';
import { importPpt, isPpt } from '../app/js/ppt/ppt.js';
import { unlockPptx } from '../app/js/ppt/lock.js';
import { exportPptx } from '../app/js/pptx.js';
import { preset, known } from '../app/js/ppt/geometry.js';
import { shapePath } from '../app/js/shapes.js';
import { readCfb } from '../app/js/pub/cfb.js';
import { names, unzip } from '../app/js/zip.js';
import * as M from '../app/js/model.js';

export default (T, { load, eq, ok }) => {
  const near = (a, b, m, e = 0.6) => ok(Math.abs(a - b) <= e, `${m}: ${a}, wanted ${b}`), code = async (f) => { try { await f(); } catch (e) { return e.code ?? e.message; } return 'opened'; };
  const look = (doc, kind) => {
    eq([doc.pages.length, !!doc.slides, doc.page.w, doc.page.h], [3, true, 720, 540], 'size'); const [a, b, c] = doc.pages, words = (o) => M.plain(doc.stories[o.story].paras).trim(), all = [...M.walk(a.objects)].filter((o) => o.story);
    ok(all.some((o) => words(o) === 'Garden club'), 'title'); const list = all.map((o) => doc.stories[o.story].paras).find((p) => p.length === 3); ok(list, 'list'); eq(list.map((p) => p.list && [p.list.num, p.list.wrap, p.list.at]).slice(0, 2), [[0, '()', 1], [0, '()', 2]], 'numbers'); ok(list[2].list.bullet && list[2].left > list[1].left, 'level'); eq([!!list[0].runs[0].b, list[1].runs[0].color], [true, '#ff0000'], 'letters');
    eq(a.notes, 'Remember the biscuits', 'notes'); near(a.auto, 4, 'timing', 0.01); ok(a.trans, 'slide change'); eq(a.objects.filter((o) => o.anim).length, 1, 'animations'); ok(c.skip, 'left out');
    const go = [...M.walk(b.objects)].find((o) => o.story && words(o) === 'Go'); eq([go.rot, !!go.flipH, go.fill.color], [330, true, '#00ff00'], 'arrow'); [go.x, go.y, go.w, go.h].forEach((v, i) => near(v, [72, 72, 144, 72][i], 'arrow place')); eq(b.objects.find((o) => o.type === 'group')?.children.length, 2, 'group');
    const t = b.objects.find((o) => o.type === 'table'); eq([t.cols.length, t.rows.length, t.cells.length], [2, 2, 3], 'table'); eq(t.cells.map((x) => M.plain(x.paras)).slice(0, 2), ['Plant', 'Rose'], 'cells'); eq([t.cells[2].cs, t.cells[2].fill], [2, '#0000ff'], 'merged cell'); return kind;
  };
  T('.pptx: words, lists, shapes, tables, notes, timing', async () => { const u = await load('slides', 'pptx'); ok(isPptx(names(u)), 'kind'); return look((await importPptx(u)).doc); });
  T('.ppt: words, lists, shapes, tables, notes, timing', async () => { const u = await load('slides', 'ppt'); ok(isPpt(readCfb(u).streams), 'kind'); return look((await importPpt(u)).doc); });
  T('.pptx with a password', async () => { const { streams } = readCfb(await load('slides-locked', 'pptx')); eq([await code(() => unlockPptx(streams)), await code(() => unlockPptx(streams, 'Secret'))], ['password', 'password'], 'wrong word'); look((await importPptx(await unlockPptx(streams, 'secret'))).doc); });
  T('.ppt with a password', async () => { const u = await load('slides-locked', 'ppt'); eq([await code(() => importPpt(u)), await code(() => importPpt(u, 'x', { password: 'Secret' }))], ['password', 'password'], 'wrong word'); look((await importPpt(u, 'x', { password: 'secret' })).doc); });
  T('Damaged PowerPoint files say so', async () => { const u = await load('slides', 'ppt'), said = []; for (const n of [3000, 20000, 60000]) said.push(await code(() => importPpt(u.slice(0, n)))); const p = await load('slides', 'pptx'); said.push(await code(() => importPptx(p.slice(0, 20000)))); ok(said.every((s) => typeof s === 'string'), said.join()); const v = u.slice(); for (let i = 5000; i < v.length; i += 997) v[i] ^= 0x5a; await code(() => importPpt(v)); return said[0].slice(0, 60); });
  T('PowerPoint export and back again', async () => {
    const d = M.newDoc({ w: 960, h: 540, slides: true }), pg = d.pages[0], box = (x, y, w, h) => ({ x, y, w, h }), run = (t) => ({ t, font: 'Arial', size: 20, color: '#123456' });
    pg.objects.push({ ...M.newShape(5, box(50, 40, 200, 100), { fill: { type: 'solid', color: '#ff8800', alpha: 0.5 }, line: { color: '#112233', w: 3 } }), rot: 25, soft: 4 }, M.newText(d, [{ align: 'center', runs: [run('Hello')], list: { num: 1, start: 3, at: 3, wrap: ')', gap: 24, color: '#aa0000', size: 0.8 }, left: 24 }], box(300, 60, 300, 80), {}), { id: 't', type: 'table', rot: 0, shape: 1, fill: null, line: null, ...box(80, 300, 200, 60), cols: [120, 80], rows: [30, 30], cells: [[0, 0], [0, 1], [1, 0], [1, 1]].map(([r, c]) => ({ r, c, rs: 1, cs: 1, paras: [{ align: 'left', runs: [run(r + '' + c)] }], fill: '#eeeeee', pad: [9, 2, 5, 1], valign: 'middle' })) });
    pg.notes = 'Note'; pg.trans = { type: 'push', ms: 700 }; const u = await exportPptx(d, () => ({ x: 0, y: 0, w: 960, h: 540 })), r = (await importPptx(u)).doc, [s, t, tb] = r.pages[0].objects; near(s.x, 50, 'x', 0.05); near(s.rot, 25, 'turn', 0.01); near(s.soft, 4, 'soft', 0.05); eq([s.fill.color, s.line.w], ['#ff8800', 3], 'look'); near(s.fill.alpha, 0.5, 'alpha', 0.01);
    const p = r.stories[t.story].paras[0]; eq([p.align, p.runs[0].t, p.runs[0].size, p.runs[0].color, p.list.num, p.list.wrap, p.list.start, p.list.color, p.list.gap], ['center', 'Hello', 20, '#123456', 1, ')', 3, '#aa0000', 24], 'words'); eq([tb.cols, tb.cells[0].pad, tb.cells[3].valign, tb.cells[3].fill], [[120, 80], [9, 2, 5, 1], 'middle', '#eeeeee'], 'table'); eq([r.pages[0].notes, r.pages[0].trans.type], ['Note', 'push'], 'show');
  });
  T('PowerPoint export writes whole numbers only', async () => {
    const d = M.newDoc({ w: 960, h: 540, slides: true }); for (let i = 0; i < 40; i++) d.pages[0].objects.push({ ...M.newShape(1, { x: i / 3, y: i / 7, w: 50 / 3, h: 20 / 3 }), rot: (i * 100) / 9, soft: i / 9, shadow: { color: '#000000', x: i / 9, y: i / 7, blur: i / 3, alpha: i / 41 }, line: { color: '#000000', w: i / 9 }, fill: { type: 'gradient', kind: i % 2 ? 'radial' : 'linear', angle: 57.3 + (i * 10) / 3, cx: i / 41, cy: 1 / 3, stops: [{ p: 0, color: '#ff0000' }, { p: 100 / 3, color: '#00ff00', alpha: 1 / 3 }, { p: 100, color: '#0000ff' }] } });
    const x = new TextDecoder().decode((await unzip(await exportPptx(d, () => ({ x: 0, y: 0, w: 960, h: 540 }))))['ppt/slides/slide1.xml']).replace(/^<\?.*?>/, ''), bad = x.match(/ (?!val="#)[a-zA-Z]+="-?\d*(\.\d+|e[+-]?\d+)"/g); ok(!bad, 'parts of numbers ' + bad?.slice(0, 5));
  });
  T('PowerPoint export: outlines that PowerPoint 2016 draws', async () => {
    const d = M.newDoc({ w: 960, h: 540, slides: true }); d.pages[0].objects = [3, 23, 96, 22, 16, 12].map((t, i) => M.newShape(t, { x: i * 90, y: 20, w: 80, h: 80 }));
    const x = new TextDecoder().decode((await unzip(await exportPptx(d, () => ({ x: 0, y: 0, w: 960, h: 540 }))))['ppt/slides/slide1.xml']).split('<a:custGeom>').slice(1).map((g) => g.split('<a:path ').slice(1).map((p) => p.slice(p.indexOf('>') + 1)));
    eq(x.length, 6, 'shapes'); ok(x.flat().every((p) => p.startsWith('<a:moveTo>') && !/<a:close\/>(<a:close\/>|<a:lnTo>|<a:cubicBezTo>)/.test(p)), 'closed twice, or goes on after closing'); eq([x[0].length, x[1].length], [1, 1], 'a circle and a ring are one part'); ok(x[2].length > 2 && x[3].length > 1 && x[4].length > 2, 'parts stay apart ' + x.map((p) => p.length));
  });
  T('Every PowerPoint shape has a drawing', () => { const bad = (n) => /NaN|Infinity|undefined/.test(JSON.stringify(n)); for (const k of known()) for (const [w, h] of [[120, 80], [40, 200], [3, 3]]) { const p = preset(k, w, h); ok(p.shape || (p.path.length && !bad(p.path) && p.path.every((s) => s.slice(1).every(Number.isFinite))), k); } return known().length + ' shapes'; });
  T('Arrows with a box, balloons with a line, outlines with many curves', () => {
    for (const t of [77, 78, 79, 80, 81, 82, 41, 45, 49, 50, 178, 181]) { const g = shapePath(t, null, null, 100, 60); ok(!/NaN/.test(g.d) && g.d !== 'M0 0H100V60H0Z', t); } const n = 700, v = [[0, 0]]; for (let i = 0; i < n * 3; i++) v.push([i, i % 50]); const d = shapePath(0, null, { v, s: [0x4000, 0x2000 | n, 0x6001, 0x8000], w: 2100, h: 50 }, 100, 60).d; eq((d.match(/C/g) ?? []).length, n, 'curves');
  });
};
