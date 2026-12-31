/* Comments on a design. They stay out of undo and older versions, so going back never loses what people said. SPDX-License-Identifier: AGPL-3.0-only */
import { app, on, emit, page, find, selected, touched } from './state.js';
import { h, icon, btn, pop, closePop, toast, ago, $ } from './dom.js';
import { uid } from './model.js';
import { cloudState } from './cloud.js';
import { live, canEdit, tint, initials } from './together.js';
import { worldBox, viewCentre } from './canvas.js';

const all = () => app.doc?.comments ?? [], read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };
export const myName = () => (cloudState().on && cloudState().name) || read('pf-name', '');
const parts = (c) => [c, ...(c.replies ?? [])], theirs = (m) => m.by !== myName();
let seenAt = 0, known = new Set(), openId = null, showDone = false; const drafts = new Map(), seen = new Set();
const isNew = (m) => theirs(m) && m.time > seenAt && !seen.has(m.id), fresh = () => all().filter((c) => !c.done && parts(c).some(isNew)).length;
/** Where a comment points, in page units: the corner of its object, or the spot it was put on. */
function spot(c) { const inf = app.doc.page.infinite, W = inf ? 1 : app.doc.page.w, H = inf ? 1 : app.doc.page.h; if (c.obj && find(c.obj)) { const b = worldBox(c.obj); if (b) { const a = ((b.rot ?? 0) * Math.PI) / 180, x = b.w / 2, y = -b.h / 2; return [b.cx + x * Math.cos(a) - y * Math.sin(a), b.cy + x * Math.sin(a) + y * Math.cos(a)]; } } return [c.x * W, c.y * H]; }

// ---- pins on the page ----
let layer = null;
function pins() {
  if (!app.doc) return; layer ??= (() => { const e = h('div', { id: 'pins' }); $('#stage').append(e); e.addEventListener('pointerdown', (x) => x.stopPropagation()); return e; })(); const v = app.view, here = page().id, l = all().filter((c) => c.page === here && (!c.done || c.id === openId)); layer.hidden = document.body.classList.contains('nopins');
  layer.replaceChildren(...l.map((c) => { const [x, y] = spot(c), n = (c.replies ?? []).length; return h('button', { type: 'button', class: 'pin' + (c.done ? ' done' : '') + (parts(c).some(isNew) ? ' new' : '') + (c.id === openId ? ' on' : ''), 'data-c': c.id, style: `--c:${tint(c.by)};left:${x * v.z + v.x}px;top:${y * v.z + v.y}px`, title: `${c.by}: ${c.text.slice(0, 120)}`, 'aria-label': `Comment by ${c.by}${n ? `, ${n} ${n === 1 ? 'reply' : 'replies'}` : ''}`, onclick: (e) => thread(c.id, e.currentTarget) }, h('span', {}, initials(c.by) || '?')); }));
}
const pinOf = (id) => layer?.querySelector(`[data-c="${CSS.escape(id)}"]`);

// ---- one comment and its answers ----
const line = (m) => h('div', { class: 'cmsg' }, h('i', { class: 'person', style: `--c:${tint(m.by)}` }, initials(m.by) || '?'), h('div', {}, h('b', {}, m.by), h('time', {}, ago(m.time)), h('p', {}, m.text)));
/** A box to write in. Ctrl+Enter sends; the first time it asks for a name. */
function writer(label, key, send) {
  const text = h('textarea', { rows: '2', maxlength: '4000', placeholder: label, 'aria-label': label, oninput: () => drafts.set(key, text.value), onkeydown: (e) => { if (e.key !== 'Escape') e.stopPropagation(); if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); go(); } } }), name = myName() ? null : h('input', { type: 'text', class: 'wide', maxlength: '60', placeholder: 'Your name', 'aria-label': 'Your name', onkeydown: (e) => { if (e.key !== 'Escape') e.stopPropagation(); } }); text.value = drafts.get(key) ?? '';
  const go = () => { const t = text.value.trim(); if (!t) return text.focus(); if (name) { if (!name.value.trim()) { toast('Write your name, so others know who said it.'); return name.focus(); } keep('pf-name', name.value.trim()); } drafts.delete(key); if (!canEdit()) toast('You can only view this design, so others will not see your comment.', 7000); send({ id: uid('c'), by: myName(), time: Date.now(), text: t }); };
  return h('div', { class: 'cwrite' }, name, text, h('button', { type: 'button', class: 'primary', onclick: go }, label === 'Reply' ? 'Reply' : 'Comment'));
}
const changed = () => { for (const c of all()) for (const m of parts(c)) known.add(m.id); touched(); refresh(); };
export function thread(id, anchor = pinOf(id)) {
  const c = all().find((x) => x.id === id); if (!c || !anchor) return; for (const m of parts(c)) seen.add(m.id); openId = id; let sure = false;
  const del = h('button', { type: 'button', class: 'plain', onclick: () => { if (!sure) { sure = true; del.textContent = 'Delete for everyone?'; return; } app.doc.comments = all().filter((x) => x.id !== id); openId = null; closePop(); changed(); } }, 'Delete');
  const box = h('div', { class: 'cthread', 'data-c': id }, h('div', { class: 'cmsgs' }, parts(c).map(line)), !c.done && writer('Reply', id, (m) => { (c.replies ??= []).push(m); changed(); thread(id, pinOf(id) ?? anchor); }), h('div', { class: 'rowbtns' }, h('button', { type: 'button', class: 'plain', onclick: () => { if (c.done) delete c.done; else c.done = true; openId = null; closePop(); changed(); } }, icon(c.done ? 'undo' : 'check', 16), c.done ? 'Open again' : 'Resolve'), del));
  closePop(); pop(anchor, box, 'cpop'); const m = box.querySelector('.cmsgs'); m.scrollTop = m.scrollHeight; pins(); badge();
}
/** Starts a comment on the selected object, or on a spot of the page. `at` is where the window opens. */
export function comment(x, y, at = null) {
  if (app.masterId) return toast('Comments go on pages, not on master pages.'); app.editor?.stop(); const o = selected().length === 1 ? selected()[0] : null, inf = app.doc.page.infinite, [cx, cy] = x === undefined ? viewCentre() : [x, y], c = { page: page().id, ...(o && { obj: o.id }), x: inf ? cx : cx / app.doc.page.w, y: inf ? cy : cy / app.doc.page.h }, [px, py] = spot(c), s = $('#stage').getBoundingClientRect(), v = app.view;
  if (o) { c.x = inf ? px : px / app.doc.page.w; c.y = inf ? py : py / app.doc.page.h; } const a = at ?? h('span', { style: `position:fixed;left:${Math.max(120, Math.min(innerWidth - 40, s.left + px * v.z + v.x))}px;top:${Math.max(90, Math.min(innerHeight - 90, s.top + py * v.z + v.y))}px` }); if (!at) { document.body.append(a); setTimeout(() => a.remove(), 0); }
  closePop(); const w = writer('Write a comment', 'new', (m) => { closePop(); (app.doc.comments ??= []).push({ ...m, ...c }); changed(); }); pop(a, h('div', { class: 'cthread' }, o && h('p', { class: 'note' }, 'About the selected object'), w), 'cpop'); (w.querySelector('input') ?? w.querySelector('textarea')).focus();
}

// ---- the panel and its button ----
export function commentsPanel({ title }) {
  const l = all(), pages = app.doc.pages.map((p) => p.id), at = (c) => pages.indexOf(c.page), n = l.filter((c) => c.done).length, list = l.filter((c) => showDone || !c.done).sort((a, b) => at(a) - at(b) || a.time - b.time), was = seenAt; keepSeen();
  return [title('Comments'), h('button', { type: 'button', class: 'primary wide', onclick: () => comment() }, 'Add a comment'), h('p', { class: 'note' }, live() ? 'Everyone who shares this design sees comments within a few seconds.' : 'Comments are saved in the .pforge file. Share the design through Nextcloud to talk about it with others.'),
    list.length ? h('div', { class: 'clist' }, list.map((c) => { const i = at(c), r = c.replies ?? []; return h('button', { type: 'button', class: 'ccard' + (c.done ? ' done' : '') + (parts(c).some((m) => theirs(m) && m.time > was) ? ' new' : ''), onclick: () => go(c) }, line(c), h('small', {}, [i < 0 ? 'Its page was deleted' : app.doc.page.infinite ? null : `${app.doc.slides ? 'Slide' : 'Page'} ${i + 1}`, r.length && `${r.length} ${r.length === 1 ? 'reply' : 'replies'}`, c.done && 'Resolved'].filter(Boolean).join(', '))); })) : h('p', { class: 'note cnone' }, n ? 'Every comment is resolved.' : 'No comments yet. Right-click anything on the page and choose Comment.'),
    n > 0 && h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: showDone, onchange: (e) => { showDone = e.target.checked; e.target.blur(); emit('panel', 'comments'); } }), `Show resolved (${n})`)];
}
function go(c) { const i = app.doc.pages.findIndex((p) => p.id === c.page); openId = c.id; if (i >= 0 && (i !== app.pageIdx || app.masterId)) emit('go-page', i); pins(); const e = pinOf(c.id), s = $('#stage').getBoundingClientRect(), b = e?.getBoundingClientRect(), ok = b && b.left > s.left && b.right < s.right && b.top > s.top && b.bottom < s.bottom; thread(c.id, ok ? e : $('#side')); }
function keepSeen() { if (!app.doc) return; for (const c of all()) for (const m of parts(c)) seen.add(m.id); const l = read('pf-seen', {}); delete l[app.doc.id]; const time = Math.max(seenAt, ...all().flatMap(parts).map((m) => m.time), 0); if (time) l[app.doc.id] = time; seenAt = time; keep('pf-seen', Object.fromEntries(Object.entries(l).slice(-100))); queueMicrotask(() => { pins(); badge(); }); }
let button = null; const badge = () => { if (!button || !app.doc) return; const n = all().filter((c) => !c.done).length, f = fresh(); button.dataset.n = n || ''; button.classList.toggle('new', f > 0); const t = f ? `Comments (${f} new)` : n ? `Comments (${n})` : 'Comments'; button.title = t; button.setAttribute('aria-label', t); };
export const commentButton = () => { button = btn('comment', 'Comments', () => emit('panel-toggle', 'comments'), { class: 'cbtn' }); return button; };
const refresh = () => { pins(); badge(); if (!$('#side').hidden && $('#side').dataset.p === 'comments' && !$('#side').contains(document.activeElement?.closest?.('input,textarea') ?? null)) emit('panel', 'comments'); };
on('open', () => { seenAt = read('pf-seen', {})[app.doc.id] ?? 0; known = new Set(all().flatMap(parts).map((m) => m.id)); seen.clear(); drafts.clear(); openId = null; pins(); badge(); });
/** After others' changes arrived: say who wrote something, and bring an open thread up to date. */
on('comments-in', () => { const got = all().flatMap(parts).filter((m) => !known.has(m.id)), news = got.filter(theirs); got.forEach((m) => known.add(m.id)); if (news.length) { const m = news.at(-1); toast(news.length === 1 ? `${m.by} commented: ${m.text.length > 90 ? m.text.slice(0, 88) + '\u2026' : m.text}` : `${news.length} new comments, the last by ${m.by}.`, 7000); const o = document.querySelector('.cthread[data-c]'), id = o?.dataset.c, c = all().find((x) => x.id === id); if (o && c && parts(c).some((x) => news.includes(x))) { const typing = o.contains(document.activeElement); thread(id); if (typing) document.querySelector('.cthread textarea')?.focus(); } } refresh(); });
for (const n of ['view', 'redraw', 'page', 'select', 'edited', 'change']) on(n, pins); on('change', badge); on('cloud', badge);
addEventListener('pointerdown', (e) => { if (openId && !e.target.closest?.('.cpop,.pin')) { openId = null; queueMicrotask(pins); } }, true);
