/* Mail merge: a list of people or things, fields in the text, and one filled-in design for each entry. SPDX-License-Identifier: AGPL-3.0-only */
import { app, on, emit, selected, commit, touched, openDoc, page } from './state.js';
import { h, btn, icon, modal, toast } from './dom.js';
import { decode, parseCsv, makeList, entries, fieldsUsed, hasField, fillIn, MAX_ROWS, pictureBoxes, pictureFinder, missingPictures } from './words.js';
import { readXlsx } from './xlsx.js';
import { isZip } from './zip.js';
import { isCfb } from './pub/cfb.js';
import { edit, insert, baseSize, viewCentre } from './canvas.js';
import { newText, para, plain, uid, walk, allPages } from './model.js';
import { textHeight } from './render.js';
import { growText } from './text.js';
import { pickFile } from './files.js';
import { pickPictures, importMedia, placeMedia } from './media.js';

export const listOf = (doc = app.doc) => (doc?.merge?.rows?.length ? doc.merge : null);
/** True when the design has a list and uses at least one of its fields. */
export const merging = (doc = app.doc) => { const l = listOf(doc); return !!l && fieldsUsed(doc).some((f) => hasField(l, f)); };
/** Fills in the rows. Boxes that grow with their text do so; `tight` holds the rows whose text does not fit its box. */
export function filled(doc, rows, opts) {
  const r = fillIn(doc, listOf(doc), rows, opts), tight = new Set();
  for (const { o, n } of r.touched) { if (o.auto) { growText(r.doc, o); continue; } if (o.frame !== undefined || o.columns > 1) continue; const i = o.inset ?? [3, 3, 3, 3]; if (textHeight(r.doc.stories[o.story].paras, Math.max(1, o.w - i[0] - i[2])) > o.h - i[1] - i[3] + 2) tight.add(n); }
  return { doc: r.doc, tight: [...tight] };
}
export const nameOfRow = (list, n) => (list.rows[n]?.slice(0, 3).filter(Boolean).slice(0, 2).join(' ') || `Entry ${n + 1}`).replace(/\s+/g, ' ').slice(0, 60);
/** What the canvas shows while entries are being looked at. */
app.preview = () => { const l = listOf(); if (!l || !l.rows[app.entry]) return null; const { doc } = filled(app.doc, [app.entry], { keep: true }), pg = app.masterId ? doc.masters.find((m) => m.id === app.masterId) : doc.pages[app.pageIdx]; return pg && { doc, page: pg }; };
const showEntry = (n) => { app.editor?.stop(); app.entry = n; emit('redraw'); emit('entry'); };

const setList = (l) => { app.doc.merge = l; app.entry = null; touched(); emit('redraw'); emit('entry'); };
async function chooseSheet(sheets) { if (sheets.length < 2) return sheets[0]; return new Promise((ok) => { let got = null; const d = modal('Which sheet has your list?', h('div', { class: 'stack' }, sheets.map((s) => h('button', { type: 'button', class: 'plain wide', onclick: () => { got = s; d.close(); } }, s.name))), [{ label: 'Cancel' }], 'askdlg'); d.addEventListener('close', () => ok(got)); }); }
export async function readList(u8, name) {
  if (isZip(u8)) { const s = await chooseSheet(await readXlsx(u8)); return s && makeList(name, s.rows); }
  if (isCfb(u8)) throw new Error('This workbook is locked or in the older .xls form. Open it in Excel and save it as .xlsx or .csv first.'); return makeList(name, parseCsv(decode(u8)));
}
const tryIt = (fn) => async (...a) => { try { return await fn(...a); } catch (e) { console.warn(e); toast(e.message, 9000); return null; } };
const fromFile = tryIt(async () => { const f = await pickFile('.csv,.tsv,.txt,.xlsx,.xlsm'); if (!f) return; const l = await readList(new Uint8Array(await f.arrayBuffer()), f.name); if (l) { setList(l); toast(`${l.rows.length} ${l.rows.length === 1 ? 'entry' : 'entries'} with ${l.fields.length} columns.`); } });
function typed() { const t = h('textarea', { rows: '9', class: 'pastelist', 'aria-label': 'List', placeholder: 'First name, Last name, Town\nAnna, Berg, Oslo\nSam, Reed, Leeds' }); modal('Type or paste a list', [h('p', { class: 'note' }, 'The first line names the columns. Rows copied from Excel or a web page work too.'), t], [{ label: 'Use this list', primary: true, run: () => { try { setList(makeList('Typed list', parseCsv(t.value))); } catch (e) { toast(e.message, 8000); return false; } } }, { label: 'Cancel' }], 'listdlg'); t.focus(); }
/** The list as a table: choose who takes part, correct a word, add or remove entries. */
function openList() {
  const l = JSON.parse(JSON.stringify(listOf())), off = new Set(l.off); let show = 100; const box = h('div', { class: 'listbox' }), said = h('p', { class: 'note', role: 'status' });
  const count = () => { said.textContent = `${l.rows.length - off.size} of ${l.rows.length} will be made.`; }, drop = (n) => { l.rows.splice(n, 1); const o = [...off]; off.clear(); for (const x of o) if (x !== n) off.add(x > n ? x - 1 : x); draw(); };
  const draw = () => { const top = box.scrollTop; box.replaceChildren(h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, h('input', { type: 'checkbox', checked: !off.size, 'aria-label': 'All entries', onchange: (e) => { off.clear(); if (!e.target.checked) l.rows.forEach((_, i) => off.add(i)); draw(); } })), l.fields.map((f) => h('th', {}, f)), h('th'))), h('tbody', {}, l.rows.slice(0, show).map((r, n) => h('tr', { class: off.has(n) ? 'off' : '' }, h('td', {}, h('input', { type: 'checkbox', checked: !off.has(n), 'aria-label': `Entry ${n + 1}`, onchange: (e) => { e.target.checked ? off.delete(n) : off.add(n); e.target.closest('tr').className = off.has(n) ? 'off' : ''; count(); } })), r.map((v, c) => h('td', {}, h('input', { type: 'text', value: v, 'aria-label': `${l.fields[c]}, entry ${n + 1}`, onchange: (e) => { r[c] = e.target.value; } }))), h('td', {}, btn('trash', 'Remove this entry', () => drop(n))))))), l.rows.length > show && h('button', { type: 'button', class: 'plain wide', onclick: () => { show += 300; draw(); } }, `Show more (${l.rows.length - show} left)`) || ''); box.scrollTop = top; count(); };
  draw(); modal(l.name, [box, h('div', { class: 'listfoot' }, said, h('button', { type: 'button', class: 'plain', onclick: () => { if (l.rows.length >= MAX_ROWS) return; l.rows.push(l.fields.map(() => '')); show = Math.max(show, l.rows.length); draw(); box.scrollTop = box.scrollHeight; } }, icon('add', 17), 'Add an entry'))], [{ label: 'Done', primary: true, run: () => { const keep = l.rows.map((r) => r.some((v) => v.trim())), rows = l.rows.filter((_, i) => keep[i]); if (!rows.length) { toast('A list needs at least one entry.'); return false; } const left = l.rows.map((_, i) => i).filter((i) => keep[i]); setList({ ...l, rows, off: left.map((o, i) => (off.has(o) ? i : -1)).filter((i) => i >= 0), time: Date.now() }); } }, { label: 'Cancel' }], 'wide listdlg');
}
/** Puts a field where the caret is, behind the text of the chosen box, or in a new box. */
export function putField(name) {
  const t = `\u00ab${name}\u00bb`; if (app.editor) return app.editor.insert(t); const o = selected().length === 1 ? selected()[0] : null; if (app.entry !== null) showEntry(null);
  if (o && !o.locked && o.story) { edit(o.id); const e = app.editor; if (!e) return; const p = e.paras.length - 1, s = plain([e.paras[p]]); e.setRange({ a: { p, c: s.length }, b: { p, c: s.length } }); return e.insert((s && !/\s$/.test(s) ? ' ' : '') + t); }
  if (o && !o.locked && o.type === 'wordart') { o.wordArt.text += ' ' + t; commit(); return emit('redraw'); }
  const B = baseSize(), size = Math.max(6, Math.round(Math.min(B.w, B.h) * 0.045)), w = B.w * 0.6, ps = [para(t, { size })], hh = textHeight(ps, w - 6) + 6, [x, y] = viewCentre(); insert(newText(app.doc, ps, { x: x - w / 2, y: y - hh / 2, w, h: hh }));
}
/** A new design with the pages of every entry behind each other. */
const spread = tryIt(async () => {
  const l = listOf(), rows = entries(l), n = rows.length * app.doc.pages.length; if (n > 500) throw new Error(`That would make ${n.toLocaleString()} pages. Up to 500 fit in one design. Print or export instead, which has more room.`);
  const go = () => { const { doc } = filled(app.doc, rows); openDoc({ ...doc, id: uid('d'), title: `${app.doc.title} (${rows.length} entries)`, merge: undefined }); app.dirty = true; emit('change'); toast(`${n} pages made. Your design with the fields is still in its own file or under Recent designs.`, 8000); };
  modal('Make a page for each entry?', h('p', {}, `This opens a new design with ${n} pages, so you can change single ones by hand.${app.dirty ? ' Your design has unsaved changes, so save it first if you want to keep them in a file.' : ''}`), [{ label: 'Make the pages', primary: true, run: go }, app.dirty && { label: 'Save first', run: async () => { const { save } = await import('./files.js'); if (await save()) go(); else return false; } }, { label: 'Cancel' }].filter(Boolean));
});

let tight = null, tightKey = '';
/** Looks for rows whose text does not fit, a few at a time so typing stays quick. */
function checkFit(redraw) {
  const l = listOf(), key = JSON.stringify([l.time, app.doc.stories, allPages(app.doc).flatMap((p) => [...walk(p.objects)].filter((o) => o.story).map((o) => [o.story, o.w, o.h, o.auto, o.inset, o.columns, o.frame]))]); if (key === tightKey) return tight; tightKey = key; tight = null; const rows = entries(l).slice(0, 1000), doc = app.doc, bad = [];
  const step = (i) => { if (tightKey !== key || app.doc !== doc) return; const t0 = performance.now(); while (i < rows.length && performance.now() - t0 < 12) bad.push(...filled(doc, [rows[i++]], { keep: true }).tight); if (i < rows.length) return void setTimeout(step, 30, i); tight = bad; if (bad.length) redraw(); }; setTimeout(step, 300, 0); return null;
}
/** The column that most likely names picture files. */
const likely = (l) => { const get = pictureFinder(app.doc.images), score = l.fields.map((f, c) => l.rows.slice(0, 50).reduce((n, r) => n + (/\.(png|jpe?g|webp|gif|bmp|svg|avif)$/i.test(r[c]) || get(r[c]) ? 1 : 0), 0) + (/photo|picture|image|logo|foto|bild/i.test(f) ? 0.5 : 0)), m = Math.max(...score); return m > 0 ? l.fields[score.indexOf(m)] : null; };
const addPictures = (folder) => async () => { const f = await pickPictures(folder); if (!f.length) return; await importMedia(f); app.entry === null ? emit('redraw') : showEntry(app.entry); emit('entry'); };
/** Ties a picture box to a column, or lets it go. */
function tie(o, field) { if (field) o.field = field; else delete o.field; commit(); emit('redraw'); emit('entry'); }
/** A new picture box on the page that takes its picture from a column. */
function addBox(l) { const field = likely(l); if (!field) return toast('None of the columns seems to hold the names of pictures. Name the files in one, such as anna.jpg.', 7000); const c = l.fields.indexOf(field), get = pictureFinder(app.doc.images), id = l.rows.map((r) => get(r[c])).find(Boolean); if (!id) return toast('Add the pictures first, so there is one to show.', 5000); if (app.entry !== null) showEntry(null); placeMedia(id); const o = selected()[0]; if (o) tie(o, field); }
function pictures(l) {
  const boxes = pictureBoxes(app.doc), o = selected().length === 1 && selected()[0].type === 'image' && !selected()[0].locked ? selected()[0] : null, gone = boxes.length ? missingPictures(app.doc, l) : [], names = [...new Set(gone.map((g) => g.name))];
  return [h('h3', {}, 'Pictures'), h('p', { class: 'note' }, 'One column of the list can hold the file name of a picture for each entry, such as anna.jpg.'),
    h('div', { class: 'rowbtns' }, h('button', { type: 'button', class: 'plain', onclick: addPictures(false) }, 'Add the pictures'), h('button', { type: 'button', class: 'plain', onclick: addPictures(true) }, 'Add a folder')),
    o ? h('label', { class: 'field' }, h('span', {}, 'The selected picture comes from'), h('select', { 'data-s': 'picfield', onchange: (e) => { e.target.blur(); tie(o, e.target.value); } }, h('option', { value: '' }, 'Always this picture'), l.fields.map((f) => h('option', { value: f, selected: o.field === f }, f)), o.field && !hasField(l, o.field) && h('option', { value: o.field, selected: true }, `${o.field} (not in this list)`))) : h('button', { type: 'button', class: 'plain wide', onclick: () => addBox(l) }, 'Put a picture box on the page'),
    !o && h('p', { class: 'note' }, 'Or select a picture on the page to take it from the list. Its box keeps its size and shape.'),
    names.length > 0 && h('p', { class: 'note warn' }, `${names.length === 1 ? 'One picture is' : `${names.length} pictures are`} missing: ${names.slice(0, 4).join(', ')}${names.length > 4 ? ' and more' : ''}. Those entries get no picture.`)];
}
export function mergePanel({ redraw, title }) {
  const l = listOf(), start = (t, cls) => [h('button', { type: 'button', class: cls + ' wide', onclick: fromFile }, t), h('button', { type: 'button', class: 'plain wide', onclick: typed }, 'Type or paste a list')];
  if (app.doc.page.infinite) return [title('Mail merge'), h('p', { class: 'note' }, 'Mail merge needs a design with pages. This one is an infinite canvas.')];
  if (!l) return [title('Mail merge'), h('p', { class: 'note' }, 'Make letters, labels, name badges or certificates from a list. Each entry gets its own copy with its own name on it.'), ...start('Choose a list', 'primary'), h('p', { class: 'note' }, 'Excel workbooks (.xlsx), CSV and text files work. The first row must name the columns. The list is kept inside your .pforge file.')];
  const on = app.entry !== null, live = entries(l), n = on ? app.entry : live[0], used = fieldsUsed(app.doc), strange = used.filter((f) => !hasField(l, f)), ready = merging(), bad = ready ? checkFit(redraw) : null, move = (d) => { const i = live.indexOf(n); showEntry(live[(i + d + live.length) % live.length]); };
  return [title('Mail merge'), h('div', { class: 'listcard' }, icon('people', 22), h('span', {}, h('b', {}, l.name), h('small', {}, `${live.length === l.rows.length ? '' : `${live.length} of `}${l.rows.length} ${l.rows.length === 1 ? 'entry' : 'entries'}, ${l.fields.length} columns`))), h('button', { type: 'button', class: 'plain wide', onclick: openList }, 'See and change the list'), h('div', { class: 'rowbtns' }, h('button', { type: 'button', class: 'plain', onclick: fromFile }, 'Another list'), h('button', { type: 'button', class: 'plain', onclick: () => modal('Remove the list?', h('p', {}, 'The fields in your text stay. This cannot be undone.'), [{ label: 'Remove', primary: true, run: () => setList({ time: Date.now(), fields: [], rows: [], off: [] }) }, { label: 'Cancel' }]) }, 'Remove')),
    h('h3', {}, 'Fields'), h('p', { class: 'note' }, 'Click one to put it in your text.'), h('div', { class: 'chips fieldchips' }, l.fields.map((f) => h('button', { type: 'button', 'data-field': f, onmousedown: (e) => e.preventDefault(), onclick: () => putField(f) }, f))),
    strange.length > 0 && h('p', { class: 'note warn' }, `Not in this list: ${strange.slice(0, 5).join(', ')}. ${strange.length > 1 ? 'They stay' : 'It stays'} as written.`),
    ...pictures(l),
    ready && live.length > 0 && [h('h3', {}, 'See the entries'), h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: on, onchange: (e) => { e.target.blur(); showEntry(e.target.checked ? n : null); } }), 'Show them on the page'), h('div', { class: 'entrynav' }, btn('chev-left', 'Previous entry', () => move(-1), { disabled: !on }), h('span', {}, on ? `${n + 1}. ${nameOfRow(l, n)}` : `Entry 1 of ${live.length}`), btn('chev-right', 'Next entry', () => move(1), { disabled: !on }))],
    bad?.length > 0 && h('p', { class: 'note warn' }, `The text does not fit its box for ${bad.length === 1 ? 'one entry' : `${bad.length} entries`}: ${bad.slice(0, 4).map((x) => nameOfRow(l, x)).join('; ')}${bad.length > 4 ? ' and more' : ''}. Make the box larger or the text smaller.`),
    h('h3', {}, 'Finish'), !ready && h('p', { class: 'note' }, 'Put at least one field in your text first, or take a picture from the list.'), h('button', { type: 'button', class: 'primary wide', disabled: !ready || !live.length, onclick: () => emit('export') }, 'Print or export\u2026'), h('button', { type: 'button', class: 'plain wide', disabled: !ready || !live.length, onclick: spread }, 'Make a page for each entry')].flat().filter(Boolean);
}
