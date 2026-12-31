/* Checks for barcodes, picture descriptions, text styles, comments and converting files. SPDX-License-Identifier: AGPL-3.0-only */
import * as M from '../app/js/model.js';
import { bars, barText, barObject, checkDigit, values128, BARS } from '../app/js/barcode.js';
import { altOf, ownWords } from '../app/js/alt.js';
import { stylesFrom, changeStyle, wear, readySet, usesOf } from '../app/js/styles.js';
import { app, openDoc, snapshot, shared, takeIn, commit, undo } from '../app/js/state.js';
import { pagePng, makePub, readFile, packDoc } from '../app/js/files.js';
import { importPub } from '../app/js/pub/import.js';
import { exportPptx } from '../app/js/pptx.js';
import { convert, picturePdf } from '../app/js/batch.js';
import { qrObject } from '../app/js/qr.js';

export default (T, { eq, ok }) => {
  const doc0 = (w = 400, h = 400) => { const d = M.newDoc({ w, h, title: 'Test' }); d.revisions = []; d.images ??= {}; return d; };
  /** Reads bars back from a drawn page: widths of dark and light along one row. */
  const scan = async (doc, y, scale = 6) => { const m = await createImageBitmap(new Blob([await pagePng(doc.pages[0], { doc, scale })])), c = new OffscreenCanvas(m.width, 1), g = c.getContext('2d'); g.drawImage(m, 0, -Math.round(y * scale)); const d = g.getImageData(0, 0, m.width, 1).data, runs = []; let on = false, n = 0; for (let x = 0; x < m.width; x++) { const k = d[x * 4] < 128; if (k === on) n++; else { runs.push([on, n]); on = k; n = 1; } } return runs.slice(1); };
  T('barcodes: check digits and typing mistakes', () => {
    eq(['590123412345', '400638133393', '03600029145', '9638507', '1540014128876'].map(checkDigit).join(''), '71243', 'digits'); eq(barText({ kind: 'ean13', text: '5901234123457' }).text, '5901234123457', 'whole'); ok(/should be 7/.test(barText({ kind: 'ean13', text: '5901234123450' }).error), 'mistake'); eq(barText({ kind: 'ean13', text: '590123412345' }), { text: '5901234123457', added: true }, 'added');
    eq(barText({ kind: 'isbn', text: '3-16-148410-X' }).text, '9783161484100', 'old ISBN'); ok(barText({ kind: 'isbn', text: '3-16-148410-1' }).error && barText({ kind: 'isbn', text: '5901234123457' }).error && barText({ kind: 'code128', text: 'Größe' }).error && barText({ kind: 'ean8', text: '12' }).error, 'errors'); for (const k in BARS) ok(!barText({ kind: k, text: BARS[k][2] }).error, k + ' example');
  });
  T('barcodes: known patterns', () => {
    eq(bars('ean13', '5901234123457').bits, '101' + '0001011' + '0100111' + '0110011' + '0010011' + '0111101' + '0011101' + '01010' + '1100110' + '1101100' + '1000010' + '1011100' + '1001110' + '1000100' + '101', 'EAN-13'); eq(values128('Wikipedia').slice(-2), [88, 106], 'Code 128 check'); eq(values128('123456'), [105, 12, 34, 56, 44, 106], 'pairs of digits');
    eq(values128('AB1234').slice(0, 5), [104, 33, 34, 99, 12], 'changes over'); eq(bars('itf14', '15400141288763').bits.length, 8 + 7 * (6 * 5 + 4 * 2 * 2 + 0) - 7 * (30 + 16) + 7 * (4 * 5 + 6 * 2) + 9, 'carton length');
  });
  T('barcodes: read back from the drawn page', async () => {
    for (const [kind, text] of [['ean13', '5901234123457'], ['upc', '036000291452'], ['ean8', '96385074'], ['code128', 'Ticket 0042'], ['isbn', '9783161484100']]) {
      const d = doc0(400, 200); d.pages[0].objects = [barObject(d, { kind, text, color: '#000000', back: '#ffffff', words: true }, { x: 20, y: 20, w: 360, h: 150 })]; const r = await scan(d, 80), total = r.reduce((n, x) => n + x[1], 0), b = bars(kind, text).bits, u = (360 * 6) / (b.length + BARS[kind][4] + BARS[kind][5]); if (!r.at(-1)[0]) r.pop();
      eq(r.map(([on, n]) => (on ? '1' : '0').repeat(Math.round(n / u))).join(''), b, `${kind} (${total})`);
    }
  });
  T('barcodes: become plain shapes in a .pub', async () => { const d = doc0(); d.pages[0].objects = [barObject(d, { kind: 'ean13', text: '5901234123457', color: '#000000', back: '#ffffff', words: true }, { x: 40, y: 40, w: 200, h: 130 })]; const r = await makePub(d, null), b = (await importPub(r.bytes)).doc.pages[0].objects[0]; eq([b.type, b.children.length, r.lost], ['group', 5, []], 'group'); ok(/^Barcode: 5901234123457/.test(b.alt), 'words ' + b.alt); });
  T('descriptions: codes and charts speak for themselves', () => {
    const q = qrObject({ kind: 'link', f: { url: 'example.com' }, color: '#000000', back: '#ffffff' }, { x: 0, y: 0, w: 90, h: 90 }); ok(/^QR code: .*example\.com/.test(ownWords(q)), ownWords(q)); eq(ownWords({ chart: { kind: 'pie', title: 'Sales', cats: ['May', 'June'], series: [{ name: 'A', v: [3, 4] }], post: '%' } }), 'Pie chart, Sales. May 3%, June 4%.', 'chart'); eq([altOf({ type: 'image' }), altOf({ type: 'image', deco: true }), altOf({ type: 'image', alt: ' Cat ' }), altOf({ type: 'shape' })], [null, '', 'Cat', ''], 'states');
  });
  T('descriptions: kept in .pub, .pptx and .pforge', async () => {
    const d = doc0(), a = M.newShape(3, { x: 20, y: 20, w: 80, h: 80 }, { fill: { type: 'solid', color: '#2563eb', alpha: 1 } }), b = M.newShape(1, { x: 150, y: 20, w: 80, h: 80 }, { fill: { type: 'solid', color: '#222222', alpha: 1 } }); a.alt = 'A "blue" circle & more – ü'; d.pages[0].objects = [a, b, { id: 'g1', type: 'group', rot: 0, x: 20, y: 200, w: 100, h: 60, alt: 'Two boxes', children: [M.newShape(1, { x: 0, y: 0, w: 40, h: 60 }), M.newShape(1, { x: 60, y: 0, w: 40, h: 60 })] }];
    const seen = (x) => x.pages[0].objects.map((o) => [o.alt ?? null, !!o.deco]), pub = await makePub(d, null); eq(seen((await importPub(pub.bytes)).doc), [[a.alt, false], [null, false], ['Two boxes', false]], '.pub'); const again = (await importPub(pub.bytes)).doc; again.pages[0].objects[0].alt = 'New words'; delete again.pages[0].objects[2].alt; eq(seen((await importPub((await makePub(again, pub.bytes)).bytes)).doc)[0], ['New words', false], '.pub changed');
    b.deco = true; const px = new Uint8Array(await new Response(await exportPptx(d, () => ({ x: 0, y: 0, w: 400, h: 400 }))).arrayBuffer()); eq(seen((await readFile(px, 'x.pptx')).doc), [[a.alt, false], [null, true], ['Two boxes', false]], '.pptx'); eq(seen((await readFile(await packDoc(d, null), 'x.pforge')).doc)[1], [null, true], '.pforge');
  });
  const letter = () => { const d = doc0(600, 800), t = (s, z, y, n = 1) => M.newText(d, Array.from({ length: n }, () => M.para(s, { size: z, b: z > 20 })), { x: 20, y, w: 560, h: 60 }); d.pages[0].objects = [t('Big title', 60, 10), t('A heading', 30, 100), t('Another heading', 30, 200), t('Some words that make up the body of this letter.', 12, 300, 4), t('tiny', 7, 700)]; return d; };
  T('text styles: found in a design, changed everywhere, own changes kept', () => {
    const d = letter(); eq(stylesFrom(d), 4, 'count'); eq(d.styles.map((s) => s.name), ['Title', 'Heading', 'Body text', 'Small text'], 'names'); eq(usesOf(d, d.styles[2].id), 4, 'uses'); eq(stylesFrom(d), 0, 'nothing new'); const paras = (i) => d.stories[d.pages[0].objects[i].story].paras;
    paras(1)[0].runs = [{ ...paras(1)[0].runs[0], t: 'A ' }, { ...paras(1)[0].runs[0], t: 'heading', color: '#ff0000' }]; const H = d.styles[1]; eq(changeStyle(d, H.id, { run: { ...H.run, color: '#123456', size: 40, i: true, b: undefined }, para: { align: 'center' } }), 2, 'changed');
    const [r1, r2] = paras(1)[0].runs; eq([r1.color, r1.size, r1.i, !!r1.b, r2.color, r2.size, paras(1)[0].align, paras(2)[0].runs[0].color, paras(3)[0].runs[0].size], ['#123456', 40, true, false, '#ff0000', 40, 'center', '#123456', 12], 'looks'); wear(paras(4)[0], H); eq([paras(4)[0].st, paras(4)[0].runs[0].size, paras(4)[0].runs[0].t], [H.id, 40, 'tiny'], 'worn');
    M.resizePage(d, 300, 400); eq([d.styles[1].run.size, paras(1)[0].runs[0].size], [20, 20], 'scales with the page'); const five = readySet(doc0(595, 842)).map((s) => s.run.size); eq(five, [...five].sort((a, b) => b - a), 'ready set');
  });
  T('wrapping: what is set comes back from a .pub', async () => {
    const d = doc0(), a = M.newText(d, [M.para('One')], { x: 10, y: 10, w: 90, h: 40 }), b = M.newText(d, [M.para('Two')], { x: 10, y: 90, w: 90, h: 40 }); b.wrap = 'square'; d.pages[0].objects = [a, b]; const f = (await makePub(d, null)).bytes, z = (await importPub(f)).doc, w = (x) => x.pages[0].objects.map((o) => o.wrap ?? null); eq(w(z), [null, 'square'], 'new'); z.pages[0].objects[0].wrap = 'square'; delete z.pages[0].objects[1].wrap; eq(w((await importPub((await makePub(z, f)).bytes)).doc), ['square', null], 'changed');
  });
  T('text styles: the .pub stays the same text', async () => { const d = letter(), a = (await makePub(d, null)).bytes.length; stylesFrom(d); const r = await makePub(d, null); eq([r.bytes.length === a, r.lost], [true, []], '.pub'); });
  T('comments: outside undo, merged with those of others', () => {
    const was = { ...app }, d = letter(); openDoc(d); const base = shared(), P = d.pages[0].id; app.doc.comments = [{ id: 'c1', page: P, x: 0.5, y: 0.5, by: 'Ann', time: 5, text: 'Bigger?' }]; app.doc.pages[0].objects[0].x = 33; commit(); ok(!snapshot().includes('Bigger?') && shared().includes('Bigger?'), 'where it is kept'); undo(); eq([app.doc.pages[0].objects[0].x, app.doc.comments.length], [20, 1], 'undo'); undo(1);
    const mid = shared(), theirs = JSON.parse(mid); theirs.comments[0].replies = [{ id: 'r1', by: 'Ben', time: 6, text: 'Yes' }]; theirs.comments.push({ id: 'c2', page: P, x: 0, y: 0, by: 'Ben', time: 7, text: 'Nice' }); app.doc.comments[0].done = true; app.doc.comments[0].replies = [{ id: 'r2', by: 'Ann', time: 8, text: 'Done' }];
    const r = takeIn(mid, theirs); eq(app.doc.comments.map((c) => [c.id, !!c.done, (c.replies ?? []).map((x) => x.id).sort().join()]), [['c1', true, 'r1,r2'], ['c2', false, '']], 'both sides'); eq(app.dirty, true, 'still to send'); ok(JSON.parse(r.base).comments.length === 2 && !snapshot().includes('Nice'), 'base'); const gone = JSON.parse(shared()); gone.comments.pop(); takeIn(shared(), gone); eq(app.doc.comments.length, 1, 'deleted by someone else'); ok(base.length > 0, ''); Object.assign(app, was);
  });
  T('convert: every format, from a .pub and a slideshow', async () => {
    const f = async (n) => new Uint8Array(await (await fetch('fixtures/' + n)).arrayBuffer()), got = await readFile(await f('Sample.pub'), 'Sample.pub'), n = got.doc.pages.length, out = {}; for (const k of ['pdf', 'pptx', 'pforge', 'pub', 'png', 'jpg']) out[k] = await convert(got, k); eq([out.pdf.length, out.pptx.length, out.png.length, out.jpg.length], [1, 1, n, n], 'files');
    const back = await readFile(out.pdf[0][1], 'x.pdf'); eq(back.doc.pages.length, n, 'pages of the PDF'); ok(Math.abs(back.doc.page.w - got.doc.page.w) < 1, 'size'); eq((await readFile(out.pptx[0][1], 'x.pptx')).doc.pages.length, n, '.pptx'); let e = null; try { await readFile(await f('slides-locked.ppt'), 'a.ppt'); } catch (x) { e = x; } eq(e?.code, 'password', 'locked'); ok(picturePdf([{ w: 1, h: 1, pw: 1, ph: 1, data: new Uint8Array(3) }], 'Ünï').length > 300, 'title');
  });
};
