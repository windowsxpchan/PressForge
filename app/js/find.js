/* Find and replace: a small bar over the canvas that looks through every page. SPDX-License-Identifier: AGPL-3.0-only */
import { app, on, emit, select, commit, page, find, framesOf } from './state.js';
import { h, btn, toast, icon } from './dom.js';
import { elOf, glide, place, clear } from './canvas.js';
import { findAll, finder, replaceAll, expand } from './words.js';
import { partOf } from './render.js';
import { walk } from './model.js';
import { growText } from './text.js';
import { keeping } from './relate.js';

let bar = null, finds = [], at = -1, due = 0, ask = { q: '', to: '', exact: false, word: false, wild: false, replace: false };
const opts = () => ({ exact: ask.exact, word: ask.word, wild: ask.wild });
const pageOf = (o) => { for (const [kind, l] of [['page', app.doc.pages], ['master', app.doc.masters]]) for (const [n, pg] of l.entries()) for (const x of walk(pg.objects)) if (x === o) return { kind, n, pg }; return null; };
/** The box that shows a find, and its place among the paragraphs in that box. Text can run through several boxes. */
function spot(f) {
  if (!f.paras) return { ...f, o: f.o ?? null }; if (f.cell !== undefined || f.o.frame === undefined) return f;
  let P = -1, base = 0, len = 0; for (const o of framesOf(app.doc, f.o.story)) for (const [i, p] of partOf(app.doc, o).entries()) { if (!i && p.cont) base += len; else { P++; base = 0; } len = p.runs.reduce((n, r) => n + r.t.length, 0); if (P === f.p && f.a < base + len) return { ...f, ...pageOf(o), o, p: i, a: f.a - base, b: Math.min(f.b - base, len) }; } return f;
}
function rangeOf(s) {
  const e = s.o && elOf(s.o.id), host = e && (s.cell !== undefined ? e.querySelector(`[data-cell="${s.cell}"]`) : e.querySelector('[data-body]')), d = host && [...host.children].filter((x) => !x.dataset.skip)[s.p]; if (!d) return null;
  const w = document.createTreeWalker(d, NodeFilter.SHOW_TEXT, (n) => (n.parentElement.closest('[data-skip]') ? 2 : 1)), r = document.createRange(); let n = 0, open = false;
  while (w.nextNode()) { const t = w.currentNode; if (!open && s.a < n + t.length) { r.setStart(t, s.a - n); open = true; } if (open && s.b <= n + t.length) { r.setEnd(t, s.b - n); return r; } n += t.length; } return null;
}
function paint() {
  if (!globalThis.CSS?.highlights) return; CSS.highlights.delete('pf-found'); CSS.highlights.delete('pf-find'); if (!bar || !app.doc) return; const all = [], pg = page(); let cur = null;
  finds.forEach((f, i) => { if (!f.paras) return; const s = spot(f); if (s.pg !== pg && !(s.kind === 'master' && !app.masterId && s.pg.id === pg.master)) return; const r = rangeOf(s); if (r) i === at ? (cur = r) : all.push(r); });
  if (all.length) CSS.highlights.set('pf-found', new Highlight(...all)); if (cur) { const l = new Highlight(cur); l.priority = 1; CSS.highlights.set('pf-find', l); } return cur;
}
function tell() {
  if (!bar) return; const f = finds[at], s = f && spot(f), word = app.doc.slides ? 'slide' : 'page', where = s && (s.kind === 'master' ? 'master page' : `${s.notes ? 'notes of ' : ''}${word} ${s.n + 1}`);
  bar.said.textContent = !ask.q ? '' : !finds.length ? (ask.wild && !finder(ask.q, opts()) ? 'Add some letters to search for' : 'Nothing found') : `${at + 1} of ${finds.length}, ${where}${f.locked ? ', locked' : ''}`; bar.classList.toggle('none', !!ask.q && !finds.length); for (const b of bar.querySelectorAll('[data-needs]')) b.disabled = !finds.length;
}
/** Shows a find: its page, its box and the words themselves, moving the view only when they are out of sight. */
function go(i) {
  if (!finds.length) { at = -1; tell(); paint(); return; } at = (i + finds.length) % finds.length; const s = spot(finds[at]), master = s.kind === 'master' ? s.pg.id : null;
  if (app.masterId !== master || (!master && app.pageIdx !== s.n)) { app.masterId = master; if (!master) app.pageIdx = s.n; app.sel.clear(); emit('page'); }
  if (s.o) select(s.o.id); else select([]); tell(); const cur = paint(), box = cur?.getBoundingClientRect() ?? (s.o && elOf(s.o.id)?.getBoundingClientRect()); if (!box) return;
  const v = document.querySelector('#stage').getBoundingClientRect(), c = clear(), cx = box.left + box.width / 2 - v.left, cy = box.top + box.height / 2 - v.top, b = bar.getBoundingClientRect(), under = box.right > b.left - 8 && box.top < b.bottom + 8 && box.left < b.right && box.bottom > b.top; if (under || cx < c.l || cy < c.t + 40 || cx > c.l + c.w || cy > c.t + c.h) glide(() => { app.view.x += c.l + c.w / 2 - cx; app.view.y += c.t + c.h / 2 - cy; place(); });
}
function look(jump = true) { finds = app.doc ? findAll(app.doc, ask.q, opts()) : []; if (!jump) { at = Math.min(at, finds.length - 1); if (at < 0 && finds.length) at = 0; tell(); return void paint(); } const here = finds.findIndex((f) => (app.masterId ? f.kind === 'master' : f.kind === 'page' && f.n >= app.pageIdx)); go(Math.max(0, here)); }
const later = () => { if (!bar || due) return; due = requestAnimationFrame(() => { due = 0; if (bar && !app.editor) look(false); }); };
function grow(list) { const objs = [...new Set(list.filter((f) => f.o?.story).map((f) => f.o))].filter((o) => o.auto), here = objs.filter((o) => find(o.id)?.path.length === 0); keeping(here, () => here.forEach((o) => growText(app.doc, o))); objs.filter((o) => !here.includes(o)).forEach((o) => growText(app.doc, o)); }
const many = (n) => (n ? [...(finder(ask.q, opts()) ? n.matchAll(finder(ask.q, opts())) : [])].length : 0);
function one() { const f = finds[at]; if (!f) return; if (f.locked) return toast('That text is locked. Unlock it to change it.'); const done = replaceAll([f], ask.to); grow(done); const next = at + many(expand(ask.to, f.caps)); commit(); emit('redraw'); finds = findAll(app.doc, ask.q, opts()); go(next < finds.length ? next : 0); }
function every() { const n = finds.length, done = replaceAll(finds, ask.to); if (done.length) { grow(done); commit(); emit('redraw'); } look(false); toast(`${done.length === 1 ? '1 place' : `${done.length} places`} changed.${n > done.length ? ` ${n - done.length} in locked items stayed as they were.` : ''}`); }
export function closeFind() { if (!bar) return; const b = bar; bar = null; paint(); b.remove(); }
/** Opens the bar, or brings it back into use. Marked words become the search. */
export function openFind(replace = false) {
  if (!app.doc) return; const marked = app.editor ? String(getSelection()).trim() : ''; app.editor?.stop(); if (marked && marked.length <= 80 && !marked.includes('\n')) ask.q = marked; ask.replace = replace || (!!bar && ask.replace); if (app.entry !== null) { app.entry = null; emit('redraw'); emit('entry'); }
  bar?.remove(); const field = (k, label, run) => h('input', { type: 'text', value: ask[k], placeholder: label, 'aria-label': label, spellcheck: false, 'data-f': k, oninput: (e) => { ask[k] = e.target.value; if (k === 'q') look(); }, onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); run(e.shiftKey); } } });
  const flag = (k, text, name) => h('button', { type: 'button', class: 'flag', title: name, 'aria-label': name, 'aria-pressed': String(ask[k]), onclick: (e) => { ask[k] = !ask[k]; e.currentTarget.setAttribute('aria-pressed', String(ask[k])); look(); hint.hidden = !ask.wild; } }, text), hint = h('p', { class: 'note', hidden: !ask.wild }, '? is any one character, * is any number of them. ', ask.replace ? 'Write \\1 to put back what the first one found, \\2 for the second.' : 'Write \\? to find a question mark.'), q = field('q', 'Find', (back) => go(at + (back ? -1 : 1))), said = h('span', { class: 'said', role: 'status' });
  bar = h('div', { id: 'find', role: 'search', 'aria-label': 'Find and replace', onkeydown: (e) => { if (e.key === 'Escape') { e.stopPropagation(); closeFind(); } } }, h('div', { class: 'frow' }, icon('search', 18), q, flag('exact', 'Aa', 'Match capital letters'), flag('word', '\u201cab\u201d', 'Whole words only'), flag('wild', '*?', 'Wildcards: ? and *'), btn('chev-left', 'Previous (Shift+Enter)', () => go(at - 1)), btn('chev-right', 'Next (Enter)', () => go(at + 1)), btn('close', 'Close (Esc)', closeFind)),
    ask.replace && h('div', { class: 'frow' }, icon('edit', 18), field('to', 'Replace with', () => one()), h('button', { type: 'button', class: 'plain', 'data-needs': '', onclick: one }, 'Replace'), h('button', { type: 'button', class: 'primary', 'data-needs': '', onclick: every }, 'Replace all')), hint, h('div', { class: 'frow foot' }, said, !ask.replace && h('button', { type: 'button', class: 'link', onclick: () => openFind(true) }, 'Replace\u2026')));
  bar.said = said; document.body.append(bar); q.focus(); q.select(); if (ask.q) look(); else { finds = []; at = -1; tell(); paint(); }
}
for (const n of ['change', 'page', 'redraw', 'edited', 'entry']) on(n, later); on('open', closeFind);
