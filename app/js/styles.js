/* Text styles: change every heading at once. A paragraph names its style in `st`. SPDX-License-Identifier: AGPL-3.0-only */
import { app, page, selected, commit, emit, on, select } from './state.js';
import { h, icon, btn, pop, closePop, menu, modal, num, toast } from './dom.js';
import { allPages, uid, isMade, run } from './model.js';
import { formatParas, currentStyle, growText } from './text.js';
import { fontList } from './toolbar.js';
import { colorField } from './inks.js';

const RUN = ['font', 'size', 'color', 'b', 'i', 'u', 'spacing'], PARA = ['align', 'before', 'after', 'leading'], same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null), copy = (v) => JSON.parse(JSON.stringify(v));
const only = (keys, o) => Object.fromEntries(keys.filter((k) => o[k] !== undefined && o[k] !== false && o[k] !== 0).map((k) => [k, copy(o[k])]));
/** Every text of a design as {o, paras, page}. Words inside charts and codes belong to those. */
export function* texts(doc) { const go = function* (l, p) { for (const o of l) { if (isMade(o)) continue; if (o.children) yield* go(o.children, p); if (o.cells) for (const c of o.cells) yield { o, paras: c.paras, page: p }; else if (o.story && !o.frame && doc.stories[o.story]) yield { o, paras: doc.stories[o.story].paras, page: p }; } }; for (const p of allPages(doc)) yield* go(p.objects, p); }
export const styleOf = (p, doc = app.doc) => (p?.st && doc.styles?.find((s) => s.id === p.st)) || null;
const set = (o, k, v) => { if (v === undefined) delete o[k]; else o[k] = copy(v); };
/** Gives a paragraph the whole look of a style. */
export function wear(p, s) { p.st = s.id; for (const r of p.runs) for (const k of RUN) set(r, k, s.run[k]); for (const k of PARA) if (s.para[k] !== undefined) set(p, k, s.para[k]); }
/** Changes a style and every paragraph that has it. Words that were changed by hand keep their change. */
export function changeStyle(doc, id, next) {
  const s = doc.styles.find((x) => x.id === id), was = copy(s); Object.assign(s, copy(next)); let n = 0;
  for (const { o, paras } of texts(doc)) { let hit = false; for (const p of paras) { if (p.st !== id) continue; hit = true; n++; for (const r of p.runs) for (const k of RUN) if (same(r[k] || null, was.run[k] || null)) set(r, k, s.run[k]); for (const k of PARA) if (!same(was.para[k], s.para[k]) && (was.para[k] === undefined || same(p[k] || null, was.para[k] || null))) set(p, k, s.para[k]); } if (hit && o.story) growText(doc, o); }
  return n;
}
export const usesOf = (doc, id) => { let n = 0; for (const { paras } of texts(doc)) for (const p of paras) if (p.st === id) n++; return n; };
const lookOf = (r) => JSON.stringify([r.font, Math.round((r.size ?? 14) * 2) / 2, r.color, !!r.b, !!r.i]);
/** Finds the looks a design already uses and turns them into linked styles, biggest first. */
export function stylesFrom(doc, most = 8) {
  const looks = new Map(); for (const { paras } of texts(doc)) for (const p of paras) { if (styleOf(p, doc)) continue; const by = new Map(); for (const r of p.runs) if (r.t.trim()) { const k = lookOf(r); by.set(k, [(by.get(k)?.[0] ?? 0) + r.t.length, r]); } const top = [...by].sort((a, b) => b[1][0] - a[1][0])[0]; if (!top) continue; const g = looks.get(top[0]) ?? { n: 0, r: top[1][1], paras: [] }; g.n += top[1][0]; g.paras.push(p); looks.set(top[0], g); }
  const l = [...looks.values()].sort((a, b) => b.n - a.n).slice(0, most).sort((a, b) => b.r.size - a.r.size || b.n - a.n); if (!l.length) return 0;
  const body = l.reduce((a, b) => (b.n > a.n * 1.1 || (b.n > a.n * 0.9 && b.r.size < a.r.size) ? b : a)), at = l.indexOf(body), taken = new Set((doc.styles ?? []).map((s) => s.name)), name = (t) => { let n = t, i = 2; while (taken.has(n)) n = `${t} ${i++}`; taken.add(n); return n; }, big = ['Title', 'Heading', 'Subheading'];
  doc.styles ??= []; l.forEach((g, i) => { const s = { id: uid('t'), name: name(g === body ? 'Body text' : i < at ? big[i] ?? 'Subheading' : 'Small text'), run: only(RUN, g.r), para: {} }; doc.styles.push(s); for (const p of g.paras) p.st = s.id; }); return l.length;
}
/** A ready set that fits the page, in the fonts the design already uses. */
export function readySet(doc) {
  const size = doc.page.infinite ? 595 : Math.min(doc.page.w, doc.page.h), z = (k, least) => Math.max(least, Math.round(size * k)), n = new Map(); for (const { paras } of texts(doc)) for (const p of paras) for (const r of p.runs) n.set(r.font, (n.get(r.font) ?? 0) + r.t.length); const base = run(''), body = [...n].sort((a, b) => b[1] - a[1])[0]?.[0] ?? base.font, color = base.color;
  return [['Title', 0.08, 14, { b: true }], ['Heading', 0.045, 11, { b: true }], ['Subheading', 0.03, 9, { b: true }], ['Body text', 0.02, 8, {}], ['Small text', 0.015, 6, {}]].map(([name, k, least, x]) => ({ id: uid('t'), name, run: { font: body, size: z(k, least), color, ...x }, para: {} }));
}
const done = () => { commit(); emit('select'); emit('redraw'); };
export const dress = (s) => { const objs = selected(); if (!objs.length) return toast('Select some text first, then choose a style.'); formatParas(objs, (p) => wear(p, s)); emit('select'); };
const free = (t) => { const l = app.doc.styles ?? []; let n = t, i = 2; while (l.some((s) => s.name === n)) n = `${t} ${i++}`; return n; };
/** Keeps the look of the selected text as a new style. */
export function fromSelection() { const st = currentStyle(selected()); if (!st) return toast('Select the text whose look you want to keep.'); const s = { id: uid('t'), name: free('My style'), run: only(RUN, st.run), para: only(PARA, st.para) }; (app.doc.styles ??= []).push(s); formatParas(selected(), (p) => { p.st = s.id; }); commit(); emit('select'); editStyle(s, true); }
export function matchSelection(s) { const st = currentStyle(selected()); if (!st) return; const n = changeStyle(app.doc, s.id, { run: only(RUN, st.run), para: { ...s.para, ...only(PARA, st.para) } }); app.editor?.stop(); done(); toast(`"${s.name}" now looks like this, in ${n} ${n === 1 ? 'place' : 'places'}.`); }
const css = (r, max = 24) => `font-family:"${String(r.font).replace(/["\\;]/g, '')}";font-size:${Math.max(12, Math.min(max, r.size * 0.75))}px;color:${r.color};${r.b ? 'font-weight:700;' : ''}${r.i ? 'font-style:italic;' : ''}${r.u ? 'text-decoration:underline;' : ''}`;
const pale = (c) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(String(c).slice(i, i + 2), 16) || 0); return r * 0.3 + g * 0.59 + b * 0.11 > 175; };
const sample = (s, max) => h('span', { class: 'stysample' + (pale(s.run.color) ? ' dk' : ''), style: css(s.run, max) }, s.name);

export function editStyle(s, fresh = false) {
  app.editor?.stop(); const d0 = copy(s), S = copy(s), view = h('div', { class: 'styview' }), room = h('div'), name = h('input', { type: 'text', value: S.name, maxlength: '40', oninput: () => { S.name = name.value; draw(); } }), n = usesOf(app.doc, s.id), draw = () => { view.classList.toggle('dk', pale(S.run.color)); view.replaceChildren(h('span', { style: css(S.run, 54) + `line-height:1.2;text-align:${S.para.align ?? 'left'}` }, S.name.trim() || 'Style')); };
  const tick = (label, k) => h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: !!S.run[k], onchange: (e) => { if (e.target.checked) S.run[k] = k === 'u' ? 1 : true; else delete S.run[k]; draw(); } }), label), pick = (label, v, list, f) => h('label', { class: 'field' }, h('span', {}, label), h('select', { onchange: (e) => { f(e.target.value); draw(); } }, list.map(([k, t]) => h('option', { value: k, selected: k === v }, t)))); draw();
  const lead = S.para.leading; const d = modal(fresh ? 'New text style' : 'Change text style', h('div', { class: 'stack' }, view, h('label', { class: 'field' }, h('span', {}, 'Name'), name), h('div', { class: 'grid2' }, pick('Font', S.run.font, fontList().map((f) => [f, f]), (v) => { S.run.font = v; }), num('Size', S.run.size, (v) => { S.run.size = v; draw(); }, { min: 1, max: 2000 })), h('div', { class: 'styticks' }, tick('Bold', 'b'), tick('Italic', 'i'), tick('Underline', 'u')), h('div', { class: 'grid2' }, colorField('Colour', S.run.color, (c) => { S.run.color = c; draw(); }, room), pick('Alignment', S.para.align ?? '', [['', 'Leave as it is'], ['left', 'Left'], ['center', 'Centred'], ['right', 'Right'], ['justify', 'Justified']], (v) => { if (v) S.para.align = v; else delete S.para.align; })), room, lead?.pt ? '' : num('Line spacing, 0 to leave as it is', typeof lead === 'number' ? lead : 0, (v) => { if (v) S.para.leading = v; else delete S.para.leading; }, { min: 0, max: 5, step: 0.1 }), h('p', { class: 'note' }, n ? `Used in ${n} ${n === 1 ? 'place' : 'places'}. All of them change together. Words you changed by hand keep their change.` : 'Not used yet.')),
    [{ label: fresh ? 'Keep style' : 'Change everywhere', primary: true, run: () => { S.name = S.name.trim() || d0.name; changeStyle(app.doc, s.id, S); done(); } }, { label: 'Cancel' }], 'stydlg'); if (fresh) name.select(); return d;
}
function drop(s) { app.doc.styles = app.doc.styles.filter((x) => x !== s); for (const { paras } of texts(app.doc)) for (const p of paras) if (p.st === s.id) delete p.st; done(); toast(`"${s.name}" was removed. The text keeps its look.`); }
const more = (s) => (e) => { e.stopPropagation(); pop(e.currentTarget, menu([{ label: 'Change…', icon: 'edit', run: () => editStyle(s) }, { label: 'Make it look like the selected text', disabled: !currentStyle(selected()), run: () => matchSelection(s) }, { label: 'Select its text on this page', disabled: app.doc.page === null, run: () => { app.editor?.stop(); const ids = [...texts(app.doc)].filter((t) => t.page === page() && t.paras.some((p) => p.st === s.id)).map((t) => t.o.id); ids.length ? select(ids) : toast('It is not used on this page.'); } }, '-', { label: 'Remove', icon: 'trash', run: () => drop(s) }])); };
/** The part of the Text panel about styles. */
export function styleSection() {
  const l = app.doc.styles ?? [], any = [...texts(app.doc)].some((t) => t.paras.some((p) => !p.st && p.runs.some((r) => r.t.trim())));
  const make = h('button', { type: 'button', class: 'plain wide', 'data-sty': 'make', onclick: () => { const n = stylesFrom(app.doc); if (!n) return toast('There is no text without a style.'); done(); emit('panel', 'text'); toast(`${n} ${n === 1 ? 'style was' : 'styles were'} made from this design. Change one and all its text follows.`, 6000); } }, 'Make styles from this design');
  return h('section', { class: 'txtstyles' }, h('h3', {}, 'Styles'), l.length ? h('div', { class: 'stylist' }, l.map((s) => h('div', { class: 'styrow' }, h('button', { type: 'button', class: 'stymain', title: currentStyle(selected()) ? `Use ${s.name} for the selected text` : `Change ${s.name}`, onmousedown: (e) => e.preventDefault(), onclick: () => (currentStyle(selected()) ? dress(s) : editStyle(s)) }, sample(s, 22), h('small', {}, `${s.run.font}, ${Math.round(s.run.size * 10) / 10} pt`)), btn('edit', `Change ${s.name}`, () => editStyle(s)), btn('more', `${s.name}: more`, more(s))))) : h('p', { class: 'note' }, 'Give your headings one style, and change all of them at once.'), (any || !l.length) && make, !l.length && h('button', { type: 'button', class: 'plain wide', 'data-sty': 'set', onclick: () => { app.doc.styles = readySet(app.doc); done(); emit('panel', 'text'); } }, 'Start with a ready set'), l.length > 0 && h('button', { type: 'button', class: 'plain wide', 'data-sty': 'new', onmousedown: (e) => e.preventDefault(), onclick: fromSelection }, 'New style from the selected text'));
}
/** The list behind the Style button in the text toolbar. */
export function stylePop(anchor) {
  const cur = styleOf(currentStyle(selected())?.para), l = app.doc.styles ?? []; if (!l.length) return pop(anchor, h('div', { class: 'stypop' }, h('p', { class: 'note' }, 'Styles change all your headings or body text at once.'), h('button', { type: 'button', class: 'primary wide', onclick: () => { closePop(); app.editor?.stop(); const n = stylesFrom(app.doc); done(); toast(`${n} styles were made from this design. Change one and all its text follows.`, 6000); } }, 'Make styles from this design')));
  return pop(anchor, h('div', { class: 'stypop' }, l.map((s) => h('button', { type: 'button', class: 'stymain' + (s === cur ? ' on' : ''), 'aria-pressed': String(s === cur), onmousedown: (e) => e.preventDefault(), onclick: () => { closePop(); dress(s); } }, sample(s, 24))), h('hr'), menu([cur && { label: `Change "${cur.name}" everywhere…`, icon: 'edit', run: () => editStyle(cur) }, cur && { label: `Make "${cur.name}" look like this`, run: () => matchSelection(cur) }, { label: 'New style from this', icon: 'plus', run: fromSelection }, cur && { label: 'No style', run: () => { formatParas(selected(), (p) => { delete p.st; }); emit('select'); } }])));
}
// The list in the Text panel keeps up with changes made elsewhere, undo included.
for (const n of ['change', 'select']) on(n, () => { const old = app.doc && document.querySelector('#side .txtstyles'); if (old) old.replaceWith(styleSection()); });
