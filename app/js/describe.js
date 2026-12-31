/* The windows for describing pictures. SPDX-License-Identifier: AGPL-3.0-only */
import { app, urlOf, commit, emit } from './state.js';
import { h, icon, modal, toast } from './dom.js';
import { isMade, nameOf, allPages } from './model.js';
import { altOf, isPicture, ownWords } from './alt.js';
import { iconOf } from './makers.js';

const picOf = (o) => { const u = o.img && urlOf(o.img); return u ? h('img', { src: u, alt: '' }) : icon(isMade(o) ? iconOf(o) : o.wordArt ? 'wordart' : 'picture', 26); };
const put = (o, text, deco) => { const t = text.trim(); if (t) o.alt = t; else delete o.alt; if (deco) o.deco = true; else delete o.deco; };
/** Can have a description: pictures, codes, charts, WordArt, drawings and groups. Text already speaks for itself. */
export const describable = (o) => isPicture(o) || o.type === 'group' || (o.type === 'shape' && !o.story);
/** Pictures of a design in reading order. */
export function pictures(doc) { const out = [], go = (l, p, i) => { for (const o of l) { if (o.hidden) continue; if (isPicture(o) || o.alt || o.deco) out.push({ o, page: p, i }); else if (o.children) go(o.children, p, i); } }; doc.pages.forEach((p, i) => go(p.objects, p, i)); return out; }
export const missing = (doc) => pictures(doc).filter((x) => altOf(x.o) === null).length;
function fields(o, after) {
  const own = ownWords(o), text = h('textarea', { rows: '3', maxlength: '2000', placeholder: own || 'For example: Two children planting sunflowers in a garden', 'aria-label': 'Description', oninput: () => after?.() }), deco = h('input', { type: 'checkbox', checked: !!o.deco, onchange: () => { text.disabled = deco.checked; after?.(); } }); text.value = o.alt ?? ''; text.disabled = !!o.deco;
  return { text, box: h('div', { class: 'altbox' }, text, h('label', { class: 'check' }, deco, 'Only decoration, skip it')), save: () => put(o, text.value, deco.checked) };
}
export function describe(o) {
  const f = fields(o); app.editor?.stop(); const d = modal('Describe this picture', h('div', { class: 'stack' }, h('div', { class: 'altone' }, h('span', { class: 'altpic' }, picOf(o)), f.box), h('p', { class: 'note' }, ownWords(o) ? 'Screen readers say what is in the box above. PressForge wrote it from what the picture holds, and you can put your own words instead.' : 'Say in a sentence what matters in the picture. Screen readers read it aloud, also in the PDF and PowerPoint files you export.')), [{ label: 'Save', primary: true, run: () => { f.save(); commit(); emit('select'); emit('redraw'); } }, { label: 'Cancel' }], 'altdlg'); f.text.focus(); return d;
}
/** All pictures in one list. */
export function describeAll() {
  app.editor?.stop(); const l = pictures(app.doc), P = new Map(); if (!l.length) return modal('Picture descriptions', h('p', {}, 'There are no pictures in this design yet.'), [{ label: 'OK', primary: true }]);
  const state = h('p', { class: 'note', role: 'status' }), rows = l.map(({ o, i }) => { const f = fields(o, () => { row.classList.toggle('todo', need()); count(); }), need = () => !row.querySelector('input').checked && !f.text.value.trim() && !ownWords(o), row = h('div', { class: 'altrow' }, h('span', { class: 'altpic' }, picOf(o)), h('div', {}, h('b', {}, nameOf(app.doc, o)), h('small', {}, app.doc.page.infinite ? '' : `${app.doc.slides ? 'Slide' : 'Page'} ${i + 1}`), f.box)); P.set(row, { f, need }); return row; }), count = () => { const n = [...P.values()].filter((x) => x.need()).length; state.textContent = n ? `${n} of ${l.length} still ${n === 1 ? 'needs' : 'need'} a description.` : `All ${l.length === 1 ? 'pictures are' : `${l.length} pictures are`} described.`; };
  for (const [row, x] of P) row.classList.toggle('todo', x.need()); count();
  return modal('Picture descriptions', [h('p', { class: 'note' }, 'People who cannot see your pictures hear these words instead, also in PDF and PowerPoint files.'), state, h('div', { class: 'altlist' }, rows)], [{ label: 'Save', primary: true, run: () => { for (const { f } of P.values()) f.save(); commit(); emit('select'); emit('redraw'); toast('The descriptions are saved with the design.'); } }, { label: 'Cancel' }], 'altdlg wide');
}
