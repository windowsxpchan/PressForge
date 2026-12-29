/* First screen: choose a size, an infinite canvas, a template, or open a file. SPDX-License-Identifier: AGPL-3.0-only */
import { app, openDoc, emit } from './state.js';
import { h, modal, toast, ago, num, icon } from './dom.js';
import { SIZES, UNITS, newDoc } from './model.js';
import { openDialog, openRecent, recents, forget } from './files.js';
import { setUnit, gallery, templateDoc, thumb, show as showPanel } from './panels.js';
import { TEMPLATES } from './templates.js';
import { slider } from './lively.js';
import { news } from './news.js';

const FEATURED = ['Birthday party', 'Art exhibition', 'Elegant wedding', 'Event flyer', 'Concert poster', 'Monthly calendar'];
/** Real templates as a hand of cards that keeps dealing itself. */
function fan(pick) {
  const cards = FEATURED.map((n) => TEMPLATES.find((t) => t.name === n)).filter(Boolean).map((t) => { const [w, hh] = t.size, d = newDoc({ w, h: hh }); return h('button', { type: 'button', class: 'card', title: `Start from ${t.name}`, 'aria-label': `Start from ${t.name}`, onclick: () => pick(t) }, thumb(d, templateDoc(t).pages[0], w > hh ? 210 : 146)); });
  let at = 0; const deal = () => cards.forEach((c, i) => { const p = (i - at + cards.length) % cards.length; c.dataset.p = p === cards.length - 1 ? 'out' : p > 3 ? 'far' : p; c.tabIndex = p ? -1 : 0; }); deal();
  const box = h('div', { class: 'fan' }, h('div', { class: 'cards' }, cards)); let hold = false; box.addEventListener('pointerenter', () => { hold = true; }); box.addEventListener('pointerleave', () => { hold = false; });
  const timer = setInterval(() => { if (!box.isConnected && at) return clearInterval(timer); if (hold || document.hidden || document.body.classList.contains('still')) return; at = (at + 1) % cards.length; deal(); }, 2800); box.stop = () => clearInterval(timer); return box;
}
const paper = (w, hh, inf, big = 74) => { const k = big / Math.max(w, hh); return h('i', { class: 'paper' + (inf ? ' inf' : ''), style: `width:${Math.max(14, w * k)}px;height:${Math.max(14, hh * k)}px` }); };

export async function startScreen(first = false) {
  let d, n = 0; const go = (o) => { openDoc(newDoc(o)); d.close(); }, card = (t, w, hh, sub, o = {}) => h('button', { type: 'button', class: 'size', style: `--i:${n}`, 'data-c': String(n++ % 5), onclick: () => go({ w, h: hh, title: t === 'Infinite canvas' ? 'Untitled canvas' : 'Untitled design', ...o }) }, h('span', { class: 'pbox' }, paper(w, hh, o.infinite)), h('b', {}, t), h('small', {}, sub));
  // Every size in one row; the names above it jump to their part.
  const groups = SIZES.map(([g, l]) => [g, l.map((s) => card(...s))]), endless = card('Infinite canvas', 595, 420, 'No edges, any direction', { infinite: true }), sizes = slider([endless, ...groups.flatMap((g) => g[1])], 'Page sizes');
  const jump = h('div', { class: 'chips' }, groups.map(([g, l]) => h('button', { type: 'button', onclick: () => sizes.row.scrollTo({ left: l[0].offsetLeft - sizes.row.offsetLeft - 14, behavior: document.body.classList.contains('still') ? 'auto' : 'smooth' }) }, g)));
  // Your own size, by sliding or typing.
  let U = app.unit.n; const r2 = (v) => Math.round(v * 100) / 100, S = { w: r2((210 * UNITS.mm) / UNITS[U]), h: r2((297 * UNITS.mm) / UNITS[U]) }, custom = h('div', { class: 'custom' }), show = h('div', { class: 'ownshow' }), see = () => show.replaceChildren(paper(S.w, S.h, false, 118), h('small', {}, `${S.w} × ${S.h} ${U}`));
  const draw = () => {
    const max = Math.max(1, Math.round((600 * UNITS.mm) / UNITS[U])), step = U === 'in' || U === 'cm' ? 0.1 : 1;
    const line = (t, k) => { const box = num(t, S[k], (v) => { S[k] = v; bar.value = String(v); see(); }, { min: 0.1, step }), bar = h('input', { type: 'range', min: String(step === 1 ? 10 : 0.5), max: String(max), step: String(step), value: String(S[k]), 'aria-label': `${t}, slider`, oninput: () => { S[k] = +bar.value; box.querySelector('input').value = bar.value; see(); } }); return h('div', { class: 'ownline' }, box, bar); };
    custom.replaceChildren(line('Width', 'w'), line('Height', 'h'), h('div', { class: 'rowbtns' }, h('label', { class: 'field' }, h('span', {}, 'Units'), h('select', { onchange: (e) => { const k = UNITS[U] / UNITS[e.target.value]; U = e.target.value; S.w = r2(S.w * k); S.h = r2(S.h * k); setUnit(U); draw(); } }, Object.keys(UNITS).map((k) => h('option', { value: k, selected: k === U }, k)))), h('button', { type: 'button', class: 'plain', title: 'Swap width and height', onclick: () => { [S.w, S.h] = [S.h, S.w]; draw(); } }, 'Turn'), h('button', { type: 'button', class: 'primary', onclick: () => { document.activeElement?.blur(); const a = S.w * UNITS[U], b = S.h * UNITS[U]; if (!(a >= 5 && b >= 5 && a <= 20000 && b <= 20000)) return toast('That size is too small or too large.'); go({ w: a, h: b }); } }, 'Create'))); see();
  };
  draw(); const recent = h('section', { hidden: true }), use = (t) => { openDoc(templateDoc(t)); d.close(); }, cards = fan(use);
  const pickFile = async () => { try { if (await openDialog()) d.close(); } catch (e) { toast(e.message, 7000); } };
  // A card opens its panel on the design at hand, or on a new page when there is none.
  const fresh = news(async (does) => { if (does.open) return pickFile(); if (!app.doc) go({ w: 210 * UNITS.mm, h: 297 * UNITS.mm }); else d.close(); if (does.panel) showPanel(does.panel); if (does.settings) emit('settings', does.settings); });
  const hero = h('div', { class: 'hero' }, h('i', { class: 'orb a' }), h('i', { class: 'orb b' }), h('i', { class: 'orb c' }), h('div', { class: 'herotext' }, h('h1', {}, 'What are you making?'), h('p', {}, 'Pick a size to start. You can change it later and your content scales with it.'), h('div', { class: 'herobtns' }, h('button', { type: 'button', class: 'plain big', onclick: () => d.querySelector('.tph').scrollIntoView({ behavior: document.body.classList.contains('still') ? 'auto' : 'smooth' }) }, icon('template'), 'Browse templates'), h('button', { type: 'button', class: 'plain big', onclick: pickFile }, icon('open'), 'Open a .pub, .ai or .pforge file'))), cards);
  const body = h('div', { class: 'start' }, fresh, hero, recent, h('section', {}, h('div', { class: 'sechead' }, h('h2', {}, 'Pick a size'), jump), sizes), h('section', { class: 'own' }, h('div', {}, h('h2', {}, 'Your own size'), custom), show), h('section', {}, h('h2', { class: 'tph' }, 'Or start from a template'), gallery(use, 150, (t) => t.size, true)));
  d = modal(first && !app.doc ? null : 'New design', body, [], 'startdlg'); d.addEventListener('close', () => { cards.stop(); fresh?.stop(); }); if (!app.doc) d.addEventListener('cancel', (e) => e.preventDefault());
  if (!app.embed) recents().then((l) => { if (!l.length) return; recent.hidden = false; recent.append(h('div', { class: 'sechead' }, h('h2', {}, 'Carry on with')), slider(l.slice(0, 16).map((r) => { const c = h('div', { class: 'recent' }, h('button', { type: 'button', onclick: async () => { try { await openRecent(r); d.close(); } catch (e) { toast(e.message); } } }, r.thumb ? h('img', { alt: '', src: URL.createObjectURL(new Blob([r.thumb], { type: 'image/png' })) }) : h('span', { class: 'noimg' }), h('b', {}, r.title), h('small', {}, ago(r.time))), h('button', { type: 'button', class: 'del', title: 'Remove from this list', 'aria-label': `Remove ${r.title}`, onclick: () => modal('Remove this design?', h('p', {}, `The copy of "${r.title}" kept in PressForge will be deleted. Files you saved yourself are not touched.`), [{ label: 'Delete', primary: true, run: async () => { await forget(r.id); c.remove(); } }, { label: 'Keep' }]) }, icon('close', 16))); return c; }), 'Recent designs')); }).catch(() => {});
  return d;
}
