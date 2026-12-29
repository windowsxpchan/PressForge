/* First screen: categories on the left; sizes, templates, recent designs and your Nextcloud on the right. SPDX-License-Identifier: AGPL-3.0-only */
import { app, openDoc, emit } from './state.js';
import { h, modal, toast, ago, num, icon } from './dom.js';
import { SIZES, UNITS, newDoc } from './model.js';
import { openDialog, openRecent, recents, forget } from './files.js';
import { setUnit, gallery, templateDoc, thumb, show as showPanel } from './panels.js';
import { TEMPLATES, GROUPS } from './templates.js';
import { slider, burst } from './lively.js';
import { news } from './news.js';
import { wordmark } from './wordmark.js';
import { cloudReady, cloudPage } from './cloud.js';

const still = () => document.body.classList.contains('still'), kids = (l) => l.flat().filter(Boolean);
/** Icon, colour and a line for each kind of template. */
const KINDS = {
  Slideshows: ['slides', 1, 'Whole decks to talk over, for work, school and family'],
  'Life events': ['cake', 5, 'Birthdays, weddings, new babies and every other big day'], Holidays: ['gift', 7, 'Christmas, Hanukkah, Eid, Diwali, Holi and more'], Seasons: ['leaf', 2, 'Winter, spring, summer and autumn'], Flyers: ['megaphone', 0, 'Get the word out about an event, a sale or a service'], Posters: ['poster', 3, 'Big words and bold pictures for the wall'], Invitations: ['envelope', 6, 'Ask people along in style'], 'Business cards': ['idcard', 4, 'A good first impression, ready to print'], Calendars: ['calendar', 1, 'The right dates are filled in for you'], 'Greeting cards': ['heart', 5, 'Say thank you, well done or happy birthday'], Menus: ['cutlery', 7, 'Menus and price lists people want to read'], Certificates: ['medal', 3, 'For stars, winners and graduates'], Newsletters: ['news', 0, 'Columns, headlines and pictures already in place'], 'Tickets and labels': ['ticket', 6, 'Tickets, vouchers, tags and labels'], 'Social and screen': ['screen', 1, 'Posts, stories, slides and banners'],
};
const FEATURED = ['Birthday party', 'Art exhibition', 'Elegant wedding', 'Event flyer', 'Concert poster', 'Monthly calendar'];
const WORDS = ['a slideshow', 'a birthday invite', 'a concert poster', 'a wedding card', 'a photo calendar', 'a shop flyer', 'a menu'];
const picture = (t, big) => { const [w, hh] = t.size, d = templateDoc(t); return thumb(d, d.pages[0], w > hh ? big : big * 0.7); };
/** Little drawings that drift about and shy away from the pointer. */
const bits = (names) => h('div', { class: 'bits', 'aria-hidden': 'true' }, [[4, 62, 30], [15, 8, 22], [31, 80, 26], [44, 10, 34], [53, 70, 20], [63, 14, 24], [78, 84, 30], [90, 8, 26], [95, 58, 20]].map(([x, y, s], i) => h('i', { style: `left:${x}%;top:${y}%;--i:${i};--far:${(i % 3) + 1}` }, icon(names[i % names.length], s))));
const follow = (box) => { box.addEventListener('pointermove', (e) => { if (still() || e.pointerType === 'touch') return; const r = box.getBoundingClientRect(); box.style.setProperty('--px', ((e.clientX - r.left) / r.width - 0.5).toFixed(3)); box.style.setProperty('--py', ((e.clientY - r.top) / r.height - 0.5).toFixed(3)); }, { passive: true }); return box; };
/** Real templates as a hand of cards that keeps dealing itself. */
function fan(pick) {
  const cards = FEATURED.map((n) => TEMPLATES.find((t) => t.name === n)).filter(Boolean).map((t) => h('button', { type: 'button', class: 'card', title: `Start from ${t.name}`, 'aria-label': `Start from ${t.name}`, onclick: (e) => pick(t, e) }, picture(t, 210)));
  let at = 0; const deal = () => cards.forEach((c, i) => { const p = (i - at + cards.length) % cards.length; c.dataset.p = p === cards.length - 1 ? 'out' : p > 3 ? 'far' : p; c.tabIndex = p ? -1 : 0; }); deal();
  const box = h('div', { class: 'fan' }, h('div', { class: 'cards' }, cards)); let hold = false; box.addEventListener('pointerenter', () => { hold = true; }); box.addEventListener('pointerleave', () => { hold = false; });
  const timer = setInterval(() => { if (!box.isConnected && at) return clearInterval(timer); if (hold || document.hidden || still() || !box.offsetParent) return; at = (at + 1) % cards.length; deal(); }, 2800); box.stop = () => clearInterval(timer); return box;
}
const paper = (w, hh, inf, big = 74) => { const k = big / Math.max(w, hh); return h('i', { class: 'paper' + (inf ? ' inf' : ''), style: `width:${Math.max(14, w * k)}px;height:${Math.max(14, hh * k)}px` }); };

/** `at` opens a page of it: 'home', 'sizes', 'cloud', or the name of a kind of template. */
export async function startScreen(first = false, at = 'home') {
  let d, n = 0; const stops = [], go = (o, e) => { burst(e); openDoc(newDoc(o)); d.close(); }, use = (t, e) => { burst(e); openDoc(templateDoc(t)); d.close(); };
  const card = (t, w, hh, sub, o = {}) => h('button', { type: 'button', class: 'size', style: `--i:${n % 12}`, 'data-c': String(n++ % 5), onclick: (e) => go({ w, h: hh, title: t === 'Infinite canvas' ? 'Untitled canvas' : 'Untitled design', ...o }, e) }, h('span', { class: 'pbox' }, paper(w, hh, o.infinite)), h('b', {}, t), h('small', {}, sub)), endless = () => card('Infinite canvas', 595, 420, 'No edges, any direction', { infinite: true });
  const pickFile = async () => { try { if (await openDialog()) d.close(); } catch (e) { toast(e.message, 7000); } };

  const home = () => {
    // Every size in one row; the names above it jump to their part.
    const groups = SIZES.map(([g, l]) => [g, l.map((s) => card(...s))]), sizes = slider([endless(), ...groups.flatMap((g) => g[1])], 'Page sizes');
    const jump = h('div', { class: 'chips' }, groups.map(([g, l]) => h('button', { type: 'button', onclick: () => sizes.row.scrollTo({ left: l[0].offsetLeft - sizes.row.offsetLeft - 14, behavior: still() ? 'auto' : 'smooth' }) }, g)));
    const recent = h('section', { hidden: true }), cards = fan(use); stops.push(cards.stop);
    // A card opens its panel on the design at hand, or on a new page when there is none.
    const fresh = news(async (does) => { if (does.open) return pickFile(); if (does.page) return turn(does.page); if (!app.doc) go({ w: 210 * UNITS.mm, h: 297 * UNITS.mm }); else d.close(); if (does.panel) showPanel(does.panel); if (does.settings) emit('settings', does.settings); }); if (fresh) stops.push(fresh.stop);
    const spin = h('span', { class: 'spin', 'aria-hidden': 'true' }, h('span', {}, WORDS[0])); let w = 0; const roll = setInterval(() => { if (document.hidden || still() || !spin.offsetParent) return; const old = spin.lastElementChild; old.className = 'off'; setTimeout(() => old.remove(), 600); spin.append(h('span', { class: 'in' }, WORDS[(w = (w + 1) % WORDS.length)])); }, 2800); stops.push(() => clearInterval(roll));
    const hero = follow(h('div', { class: 'hero' }, h('i', { class: 'orb a' }), h('i', { class: 'orb b' }), h('i', { class: 'orb c' }), bits(['star', 'heart', 'cake', 'sparkle', 'leaf', 'gift']), h('div', { class: 'herotext' }, h('h1', {}, 'What are you making?'), spin, h('p', {}, 'Pick a size to start. You can change it later and your content scales with it.'), h('div', { class: 'herobtns' }, h('button', { type: 'button', class: 'plain big', onclick: () => d.querySelector('.tph').scrollIntoView({ behavior: still() ? 'auto' : 'smooth' }) }, icon('template'), 'Browse templates'), h('button', { type: 'button', class: 'plain big', onclick: pickFile }, icon('open'), 'Open a file'))), cards));
    // Typing in the big box swaps the rest of the page for what it finds.
    const hits = h('div', { class: 'hits', hidden: true }); let list = null, wait = 0; const look = () => { const q = seek.value.trim(), on = !!q; all.classList.toggle('seeking', on); hits.hidden = !on; if (!on) return; if (!list) hits.append((list = gallery(use, 160, (t) => t.size, false, true))); list.search(q); };
    const seek = h('input', { type: 'search', class: 'seek', placeholder: `Search ${TEMPLATES.length.toLocaleString()} templates`, 'aria-label': 'Search all templates', autocomplete: 'off', oninput: () => { clearTimeout(wait); wait = setTimeout(look, 140); }, onkeydown: (e) => { if (e.key === 'Escape' && seek.value) { e.preventDefault(); e.stopPropagation(); seek.value = ''; look(); } } }), say = (t) => h('button', { type: 'button', onclick: () => { seek.value = t; look(); seek.focus(); } }, t);
    hero.querySelector('.herotext p').replaceWith(h('label', { class: 'seekbox' }, icon('search', 22), seek), h('div', { class: 'seekfor' }, h('span', {}, 'Try'), ['Birthday', 'Wedding', 'Eid', 'Menu', 'Business card'].map(say)));
    const make = h('div', { class: 'kinds' }, GROUPS.map((g, i) => h('button', { type: 'button', class: 'kind', 'data-c': String(KINDS[g]?.[1] ?? 0), style: `--i:${i}`, onclick: () => turn(g) }, icon(KINDS[g]?.[0] ?? 'template', 30), h('span', {}, g))));
    if (!app.embed) recents().then((l) => { if (!l.length) return; recent.hidden = false; recent.append(h('div', { class: 'sechead' }, h('h2', {}, 'Carry on with')), slider(l.slice(0, 16).map((r) => { const c = h('div', { class: 'recent' }, h('button', { type: 'button', onclick: async () => { try { await openRecent(r); d.close(); } catch (e) { toast(e.message); } } }, r.thumb ? h('img', { alt: '', src: URL.createObjectURL(new Blob([r.thumb], { type: 'image/png' })) }) : h('span', { class: 'noimg' }), h('b', {}, r.title), h('small', {}, ago(r.time))), h('button', { type: 'button', class: 'del', title: 'Remove from this list', 'aria-label': `Remove ${r.title}`, onclick: () => modal('Remove this design?', h('p', {}, `The copy of "${r.title}" kept in PressForge will be deleted. Files you saved yourself are not touched.`), [{ label: 'Delete', primary: true, run: async () => { await forget(r.id); c.remove(); } }, { label: 'Keep' }]) }, icon('close', 16))); return c; }), 'Recent designs')); }).catch(() => {});
    const all = h('div', { class: 'start' }, fresh, hero, hits, h('section', { class: 'kindsec' }, make), recent, h('section', {}, h('div', { class: 'sechead' }, h('h2', {}, 'Pick a size'), jump), sizes), own(), h('section', {}, h('h2', { class: 'tph' }, 'Or start from a template'), gallery(use, 150, (t) => t.size, true, true, turn))); return all;
  };
  // Your own size, by sliding or typing.
  const own = () => {
    let U = app.unit.n; const r2 = (v) => Math.round(v * 100) / 100, S = { w: r2((210 * UNITS.mm) / UNITS[U]), h: r2((297 * UNITS.mm) / UNITS[U]) }, custom = h('div', { class: 'custom' }), show = h('div', { class: 'ownshow' }), see = () => show.replaceChildren(paper(S.w, S.h, false, 118), h('small', {}, `${S.w} × ${S.h} ${U}`));
    const draw = () => {
      const max = Math.max(1, Math.round((600 * UNITS.mm) / UNITS[U])), step = U === 'in' || U === 'cm' ? 0.1 : 1;
      const line = (t, k) => { const box = num(t, S[k], (v) => { S[k] = v; bar.value = String(v); see(); }, { min: 0.1, step }), bar = h('input', { type: 'range', min: String(step === 1 ? 10 : 0.5), max: String(max), step: String(step), value: String(S[k]), 'aria-label': `${t}, slider`, oninput: () => { S[k] = +bar.value; box.querySelector('input').value = bar.value; see(); } }); return h('div', { class: 'ownline' }, box, bar); };
      custom.replaceChildren(line('Width', 'w'), line('Height', 'h'), h('div', { class: 'rowbtns' }, h('label', { class: 'field' }, h('span', {}, 'Units'), h('select', { onchange: (e) => { const k = UNITS[U] / UNITS[e.target.value]; U = e.target.value; S.w = r2(S.w * k); S.h = r2(S.h * k); setUnit(U); draw(); } }, Object.keys(UNITS).map((k) => h('option', { value: k, selected: k === U }, k)))), h('button', { type: 'button', class: 'plain', title: 'Swap width and height', onclick: () => { [S.w, S.h] = [S.h, S.w]; draw(); } }, 'Turn'), h('button', { type: 'button', class: 'primary', onclick: (e) => { document.activeElement?.blur(); const a = S.w * UNITS[U], b = S.h * UNITS[U]; if (!(a >= 5 && b >= 5 && a <= 20000 && b <= 20000)) return toast('That size is too small or too large.'); go({ w: a, h: b }, e); } }, 'Create'))); see();
    }; draw(); return h('section', { class: 'own' }, h('div', {}, h('h2', {}, 'Your own size'), custom), show);
  };
  /** The coloured top of a page, with a few of its templates floating in it. */
  const top = (title, line, c, art, some = []) => follow(h('div', { class: 'ktop', 'data-c': String(c) }, h('i', { class: 'orb a' }), h('i', { class: 'orb b' }), bits(art), h('div', { class: 'ktext' }, h('h1', { tabindex: '-1' }, title), h('p', {}, line)), h('div', { class: 'kfloat' }, some.map((t, i) => h('button', { type: 'button', class: 'kcard', style: `--i:${i}`, title: `Start from ${t.name}`, 'aria-label': `Start from ${t.name}`, onclick: (e) => use(t, e) }, picture(t, 150))))));
  const kind = (g) => { const all = TEMPLATES.filter((t) => t.group === g), [ic, c, line] = KINDS[g] ?? ['template', 0, ''], some = [0, 0.37, 0.71].map((k) => all[Math.floor(k * all.length)]), list = gallery(use, 160, (t) => t.size, false, true); list.go(g); return h('div', { class: 'start kpage' }, top(g, line, c, [ic, 'star', 'sparkle'], some), list); };
  const sizesPage = () => h('div', { class: 'start kpage' }, top('Page sizes', 'Pick one to start. You can change it later and your content scales with it.', 0, ['page-size', 'star', 'sparkle']), h('section', {}, h('div', { class: 'sizegrid' }, endless())), ...SIZES.map(([g, l]) => h('section', {}, h('h3', {}, g), h('div', { class: 'sizegrid' }, l.map((s) => card(...s))))), own());
  const cloud = () => { const p = cloudPage(() => d.close()); stops.push(p.stop); return h('div', { class: 'start kpage' }, top('Nextcloud', 'Your designs on your own server, on every computer you use', 1, ['cloud', 'star', 'sparkle']), p); };

  const logo = h('div', { class: 'stlogo' }, h('img', { src: 'icons/pressforge.svg', alt: '', width: '32', height: '32' })); logo.insertAdjacentHTML('beforeend', wordmark());
  const main = h('div', { class: 'stmain' }), pages = {}, pill = h('i', { class: 'stpill' }), item = (id, ic, t, c, count) => h('button', { type: 'button', 'data-go': id, 'data-c': c === undefined ? null : String(c), title: t, onclick: () => turn(id) }, h('i', {}, icon(ic, 18)), h('span', {}, t), count && h('small', {}, String(count)));
  const nav = h('nav', { class: 'stnav', 'aria-label': 'Categories' }, logo, h('div', { class: 'stlist' }, kids([pill, item('home', 'home', 'Home'), item('sizes', 'page-size', 'Page sizes'), cloudReady() && item('cloud', 'cloud', 'Nextcloud'), h('h4', {}, 'Templates'), GROUPS.map((g) => item(g, KINDS[g]?.[0] ?? 'template', g, KINDS[g]?.[1] ?? 0, TEMPLATES.filter((t) => t.group === g).length))])), h('button', { type: 'button', class: 'primary stopen', title: 'Open a Publisher, PowerPoint, PDF, Illustrator or PressForge file', onclick: pickFile }, icon('open', 18), h('span', {}, 'Open a file')));
  const move = () => { const b = nav.querySelector('[aria-current]'); if (b) pill.style.cssText = `translate:0 ${b.offsetTop}px;height:${b.offsetHeight}px`; };
  function turn(id) {
    const now = nav.querySelector(`[data-go="${CSS.escape(id)}"]`) ? id : 'home', was = main.firstElementChild; for (const b of nav.querySelectorAll('[data-go]')) b.toggleAttribute('aria-current', b.dataset.go === now); move(); nav.querySelector('[aria-current]').scrollIntoView({ block: 'nearest' }); if (was) was.at = main.scrollTop;
    const p = (pages[now] ??= now === 'home' ? home() : now === 'sizes' ? sizesPage() : now === 'cloud' ? cloud() : kind(now)); if (p === was) return main.scrollTo({ top: 0, behavior: still() ? 'auto' : 'smooth' });
    main.replaceChildren(p); main.scrollTop = p.at ?? 0; if (was && !still()) p.animate({ opacity: [0, 1], translate: ['0 26px', '0 0'] }, { duration: 380, easing: 'cubic-bezier(.2,.85,.25,1)' });
  }
  turn(at); d = modal(null, h('div', { class: 'stwrap' }, nav, main), [], 'startdlg'); d.setAttribute('aria-label', 'New design'); if (app.doc) d.append(h('button', { type: 'button', class: 'x', title: 'Close', 'aria-label': 'Close', onclick: () => d.close() }, icon('close'))); move(); d.turn = turn;
  d.addEventListener('close', () => stops.forEach((f) => f?.())); d.addEventListener('cancel', (e) => { if (!app.doc) e.preventDefault(); }); return d;
}
