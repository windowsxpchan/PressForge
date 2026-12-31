/* The media gallery that belongs to each design, and swapping an object for something else. SPDX-License-Identifier: AGPL-3.0-only */
import { cloudReady, cloudPictures } from './cloud.js';
import { app, page, find, selected, select, commit, emit, urlOf, addImage, touched, clone } from './state.js';
import { h, btn, icon, toast, modal, pop, menu } from './dom.js';
import { insert, baseSize, viewCentre, measure } from './canvas.js';
import { allPages, walk, uid, copyObject, framesOf, newShape, newText, para, plain, stripPub } from './model.js';
import { textHeight } from './render.js';
import { styled, styleBox } from './wordart.js';

const TYPES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', jfif: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp', svg: 'image/svg+xml', avif: 'image/avif', ico: 'image/x-icon' };
const typeOf = (f) => (f.type.startsWith('image/') ? f.type : TYPES[/\.(\w+)$/.exec(f.name)?.[1].toLowerCase()] ?? null);
export const isPicture = (f) => !!typeOf(f);
/** Everything has to fit in one file and in memory, so a gallery stops growing here. */
const LIMIT = 1e9;
const sizeText = (n) => (n < 1e6 ? `${Math.max(1, Math.round(n / 1e3))} KB` : n < 1e8 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.round(n / 1e6)} MB`);

/** Asks for pictures, or for a whole folder. */
export const pickPictures = (folder = false) => new Promise((done) => { const i = h('input', { type: 'file', multiple: true }); if (folder) i.webkitdirectory = true; else i.accept = 'image/*'; i.onchange = () => done([...i.files]); i.oncancel = () => done([]); i.click(); });

const alike = (a, b) => { if (a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; };
/** Puts a picture in the gallery. One that is already there is used again instead of being stored twice. */
export async function addMedia(data, mime, { name, credit } = {}) {
  for (const [id, im] of Object.entries(app.doc.images)) if (!im.hidden && im.data && alike(im.data, data)) { im.media = true; delete im.gone; im.name ??= name; if (credit) im.credit ??= credit; if (!im.w) Object.assign(im, await measure(data, mime)); return id; }
  const doc = app.doc, size = await measure(data, mime); if (doc !== app.doc) throw new Error('The design was closed before the picture was ready.');
  return addImage(data, mime, { name, ...size, media: true, ...(credit && { credit }) });
}
/** Adds files to the gallery without putting them on a page. Returns the ids. */
export async function importMedia(files) {
  const pics = files.filter(isPicture), ids = [], doc = app.doc; let bad = files.length - pics.length, full = 0, held = Object.values(doc.images).reduce((n, i) => n + (i.data?.length ?? 0), 0);
  for (const [n, f] of pics.entries()) {
    if (app.doc !== doc) return ids; if (held + f.size > LIMIT) { full = pics.length - n; break; }
    if (pics.length > 9 && n % 5 === 0) toast(`Adding picture ${n + 1} of ${pics.length}…`, 60000);
    try { ids.push(await addMedia(new Uint8Array(await f.arrayBuffer()), typeOf(f), { name: f.name })); held += f.size; } catch { bad++; }
  }
  if (ids.length) touched(); const got = new Set(ids).size, say = [got && `${got} picture${got > 1 ? 's' : ''} added to the gallery.`, bad && `${bad} file${bad > 1 ? 's' : ''} could not be read as ${bad > 1 ? 'pictures' : 'a picture'}.`, full && `${full} did not fit: a gallery holds up to 1 GB.`].filter(Boolean);
  toast(say.join(' ') || 'No pictures were found there.', bad || full ? 7000 : 2600); return ids;
}
export function placeMedia(id, at = null) {
  const im = app.doc.images[id], B = baseSize(), k = Math.min((B.w * 0.5) / im.w, (B.h * 0.5) / im.h), [cx, cy] = at ?? viewCentre(), w = im.w * k, hh = im.h * k;
  insert({ id: uid(), type: 'image', rot: 0, shape: 1, fill: null, line: null, img: id, x: cx - w / 2, y: cy - hh / 2, w, h: hh, ...(im.name && { name: im.name }) }); return id;
}
const sized = async (id) => { const im = app.doc.images[id]; if (!im.w) Object.assign(im, await measure(im.data, im.mime)); return im; };

// ---- what is in the gallery ----------------------------------------------------------------------
const holds = (o, id) => o.img === id || o.fill?.img === id;
/** How often each picture is on a page. */
function counts() { const n = new Map(), add = (id) => id && n.set(id, (n.get(id) ?? 0) + 1); for (const p of allPages(app.doc)) { add(p.bg?.img); for (const o of walk(p.objects)) { add(o.img); add(o.fill?.img); } } return n; }
/** A removed picture that undo put back on a page counts as part of the gallery again. */
export function mediaList() { const n = counts(); for (const id of n.keys()) delete app.doc.images[id]?.gone; return Object.entries(app.doc.images).filter(([id, i]) => !i.hidden && (i.w || i.mime === 'image/png' || i.mime === 'image/jpeg') && ((i.media && !i.gone) || n.has(id))).map(([id, im]) => ({ id, im, used: n.get(id) ?? 0 })); }
/** Pictures only the gallery holds. A .pub file has no place for them. */
export const idleMedia = () => mediaList().filter((m) => !m.used).length;

function removeMedia(id) {
  const im = app.doc.images[id]; let n = 0; const cut = (list) => { for (let i = list.length - 1; i >= 0; i--) { const o = list[i]; if (o.img === id) { list.splice(i, 1); n++; } else { if (o.fill?.img === id) { o.fill = null; n++; } if (o.children) cut(o.children); } } };
  app.editor?.stop(); for (const p of allPages(app.doc)) { if (p.bg?.img === id) { p.bg = null; n++; } cut(p.objects); }
  im.gone = true; if (n) { for (const s of app.sel) if (!find(s)) app.sel.delete(s); commit(); emit('select'); } else touched();
  toast(n ? `Removed, also from ${n} place${n > 1 ? 's' : ''} in the design. Undo puts ${n > 1 ? 'those' : 'that'} back.` : 'Removed from the gallery.', 4500);
}
function showOnPage(id) { const i = app.doc.pages.findIndex((p) => [...walk(p.objects)].some((o) => holds(o, id))); if (i < 0) return toast('It is on a master page or used as a background.'); app.masterId = null; app.pageIdx = i; app.sel.clear(); emit('page'); select(app.doc.pages[i].objects.filter((o) => [...walk([o])].some((x) => holds(x, id))).map((o) => o.id)); }
function renameMedia(id, done) { const im = app.doc.images[id], i = h('input', { type: 'text', class: 'wide', value: im.name ?? '', 'aria-label': 'Name' }), save = () => { const v = i.value.trim(); if (v && v !== im.name) { im.name = v; touched(); done(); } }, d = modal('Rename picture', i, [{ label: 'Rename', primary: true, run: save }, { label: 'Cancel' }]); i.addEventListener('keydown', (e) => { if (e.key === 'Enter') { save(); d.close(); } }); i.select(); }

/** Small copies for the tiles, made one at a time, so a folder of photos stays quick to scroll. */
const small = new WeakMap(); let line = Promise.resolve();
function paint(img, id, im) {
  if (small.has(im)) { img.src = small.get(im); return; } if (im.mime === 'image/svg+xml' || im.data.length < 2e5) { img.src = urlOf(id); return; }
  line = line.then(async () => { if (small.has(im)) { img.src = small.get(im); return; } if (!img.isConnected) { img.seen?.(); return; }
    try { const k = Math.min(1, 320 / Math.max(im.w || 1e9, im.h || 1e9)), b = await createImageBitmap(new Blob([im.data], { type: im.mime }), im.w ? { resizeWidth: Math.max(1, Math.round(im.w * k)), resizeHeight: Math.max(1, Math.round(im.h * k)), resizeQuality: 'medium' } : {}), c = h('canvas', { width: b.width, height: b.height }); c.getContext('2d').drawImage(b, 0, 0); b.close(); const o = await new Promise((ok) => c.toBlob(ok, 'image/webp', 0.85)); small.set(im, URL.createObjectURL(o)); img.src = small.get(im); } catch { img.src = urlOf(id); } });
}

/** The grid with its search and filter. `pick` gets the id of the picture that was chosen. */
function grid(pick, { manage = false, empty }) {
  let show = 'all', key = ''; const box = h('div', { class: 'media' }), sum = h('p', { class: 'note', role: 'status' });
  const see = new IntersectionObserver((l) => { for (const e of l) if (e.isIntersecting) { see.unobserve(e.target); e.target.paint(); } }, { rootMargin: '300px' });
  const more = (m, anchor) => pop(anchor, menu([{ label: 'Add to the page', icon: 'add', run: () => pick(m.id) }, { label: 'Replace what is selected', icon: 'picture', disabled: !selected().some((o) => !o.locked), run: () => swapPicture([...app.sel], m.id) }, { label: 'Show on the page', icon: 'eye', disabled: !m.used, run: () => showOnPage(m.id) }, '-', { label: 'Rename…', icon: 'edit', run: () => renameMedia(m.id, () => refresh(true)) }, { label: m.used ? 'Remove from the design' : 'Remove from the gallery', icon: 'trash', run: () => removeMedia(m.id) }]));
  const tile = (m) => {
    const name = m.im.name ?? 'Picture', img = h('img', { alt: '', draggable: 'false' }), b = h('button', { type: 'button', class: 'mpic', 'data-m': m.id, draggable: manage ? 'true' : null, 'aria-label': `${manage ? 'Add' : 'Use'} ${name}`, title: name + (m.im.w ? `\n${m.im.w} × ${m.im.h} px, ${sizeText(m.im.data.length)}` : '') + (m.im.credit ? `\nby ${m.im.credit.creator}, ${m.im.credit.license}` : ''), onclick: () => pick(m.id), ondragstart: (e) => { e.dataTransfer.setData('text/pf-media', m.id); e.dataTransfer.effectAllowed = 'copy'; e.dataTransfer.setDragImage(img, img.width / 2, img.height / 2); } }, img);
    const t = h('div', { class: 'mtile' }, b, m.used > 0 && h('span', { class: 'mused', title: `On your pages ${m.used} time${m.used > 1 ? 's' : ''}` }, icon('check', 11), m.used > 1 && String(m.used)), h('span', { class: 'mname' }, name), manage && btn('more', `Options for ${name}`, (e) => more(m, e.currentTarget)));
    if (manage) t.addEventListener('contextmenu', (e) => { e.preventDefault(); more(m, t.querySelector('.tb')); }); img.seen = () => see.observe(t); t.paint = () => paint(img, m.id, m.im); see.observe(t); return t;
  };
  const search = h('input', { type: 'search', class: 'wide', placeholder: 'Search by name', 'aria-label': 'Search your pictures', oninput: () => refresh() });
  const chips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Show' }, [['all', 'All'], ['no', 'Not used yet'], ['yes', 'On your pages']].map(([k, t]) => h('button', { type: 'button', 'data-k': k, 'aria-pressed': String(k === show), onclick: () => { show = k; for (const b of chips.children) b.setAttribute('aria-pressed', String(b.dataset.k === k)); refresh(); } }, t)));
  function refresh(force) {
    const all = mediaList(), q = search.value.trim().toLowerCase(), list = all.filter((m) => (show === 'all' || (show === 'yes') === m.used > 0) && (!q || (m.im.name ?? 'picture').toLowerCase().includes(q))).reverse(), k = JSON.stringify([app.doc.id, show, q, list.map((m) => [m.id, m.used])]);
    if (k === key && !force) return; key = k; search.hidden = chips.hidden = !all.length; box.replaceChildren(...list.map(tile)); box.classList.toggle('none', !all.length);
    if (!all.length) box.append(empty()); sum.hidden = !all.length; sum.textContent = list.length === all.length ? `${all.length} picture${all.length > 1 ? 's' : ''}, ${sizeText(all.reduce((n, m) => n + m.im.data.length, 0))}` : list.length ? `${list.length} of ${all.length} pictures` : 'None of your pictures match.';
  }
  refresh(); return { parts: [search, chips, sum, box], refresh };
}

/** The Media panel. */
export function mediaPanel(credits) {
  const add = async (folder) => { await importMedia(await pickPictures(folder)); };
  const put = async (id) => { try { await sized(id); placeMedia(id); } catch (e) { toast(e.message); } };
  const g = grid(put, { manage: true, empty: () => h('button', { type: 'button', class: 'dropzone', onclick: () => add() }, icon('picture', 34), h('b', {}, 'Drop your pictures here'), h('span', {}, 'or click to choose them')) });
  const cred = h('button', { type: 'button', class: 'plain wide', onclick: credits }, 'Picture credits'), refresh = () => { g.refresh(); cred.hidden = !mediaList().some((m) => m.im.credit); }; refresh();
  return { refresh, parts: [h('div', { class: 'ptitle' }, h('h2', {}, 'Media')), h('p', { class: 'note' }, 'Your pictures for this design. They are kept in its .pforge file, even before you use them.'), h('button', { type: 'button', class: 'primary wide', onclick: () => add() }, 'Import pictures'), h('button', { type: 'button', class: 'plain wide mfolder', onclick: () => add(true) }, 'Import a folder'), cloudReady() && h('button', { type: 'button', class: 'plain wide mfolder', onclick: () => cloudPictures(importMedia) }, 'Import from Nextcloud'), ...g.parts, cred].filter(Boolean) };
}

// ---- swapping ------------------------------------------------------------------------------------
const isLine = (o) => o.type === 'shape' && [20, 32].includes(o.shape) && !o.custom;
/** The room an object takes. A line has almost none, so it gets a square around its middle. */
function boxOf(o) { const { x, y, w, h: hh } = o; if (!isLine(o) && Math.min(w, hh) > 4) return { x, y, w, h: hh, rot: o.rot ?? 0 }; const s = Math.max(24, Math.max(w, hh) * 0.5); return { x: x + (w - s) / 2, y: y + (hh - s) / 2, w: s, h: s, rot: 0 }; }
const inside = (b, w, hh) => { const k = Math.min(b.w / w, b.h / hh); return { ...b, x: b.x + (b.w - w * k) / 2, y: b.y + (b.h - hh * k) / 2, w: w * k, h: hh * k }; };
/** The words an object holds, for one that can hold words. */
function parasOf(o) { if (o.story) return stripPub(clone(app.doc.stories[o.story]?.paras ?? [])); if (o.wordArt?.text) return o.wordArt.text.split('\n').map((t) => para(t, { font: o.wordArt.font, size: Math.max(8, Math.round((o.h * 0.55) / o.wordArt.text.split('\n').length)), ...(o.wordArt.bold && { b: true }), ...(o.wordArt.italic && { i: true }) }, { align: 'center' })); return []; }
const wordsOf = (o) => plain(parasOf(o)).trim();
/** Puts what `make` returns where each object was: same place, angle and layer. One undo step. */
function swap(ids, make) {
  app.editor?.stop(); const out = []; for (const id of ids) { const f = find(id); if (!f || f.o.locked) continue; const n = make(f.o); f.list[f.list.indexOf(f.o)] = n; out.push(n.id); }
  if (!out.length) return toast('Unlock it first, then replace it.'); commit(); select(out);
}
/** Trims the sides that stick out, so a picture fills a box without being stretched: [top, bottom, left, right]. */
function trim(im, b) { const a = im.w / im.h, c = b.w / b.h, over = a > c ? (1 - c / a) / 2 : (1 - a / c) / 2; return over < 0.002 ? null : a > c ? [0, 0, over, over] : [over, over, 0, 0]; }
export async function swapPicture(ids, id, whole = null) {
  const im = await sized(id); swap(ids, (o) => {
    const frame = o.type === 'image' || (o.type === 'shape' && !isLine(o)), all = whole ?? !frame, was = app.doc.images[o.img]?.name, box = boxOf(o), b = all ? inside(box, im.w, im.h) : box, crop = all ? null : trim(im, b);
    const keep = frame ? clone(o) : { shape: 1, fill: null, line: null, ...(o.hidden && { hidden: true }) }; if (o.type !== 'image') { for (const k of ['story', 'inset', 'valign', 'auto', 'columns', 'gap', 'frame', 'pub', 'name']) delete keep[k]; keep.id = uid(); keep.fill = null; }
    for (const k of ['crop', 'fit', 'uncut', 'cutfx', 'recol']) delete keep[k]; if (!keep.name || keep.name === was) { delete keep.name; if (im.name) keep.name = im.name; } return { ...keep, type: 'image', img: id, ...b, ...(crop && { crop }) };
  });
}
export function swapShape(ids, k) {
  swap(ids, (o) => { const box = boxOf(o), words = o.type !== 'image' && parasOf(o), n = newShape(k, box, { rot: box.rot }); if (o.hidden) n.hidden = true; if (o.type === 'shape' && !isLine(o)) { n.fill = clone(o.fill); n.line = clone(o.line); if (o.shadow) n.shadow = clone(o.shadow); if (o.opacity !== undefined) n.opacity = o.opacity; } else if (o.type === 'text') { n.fill = clone(o.fill) ?? { type: 'solid', color: '#e8f6f8', alpha: 1 }; n.line = clone(o.line); } else if (o.type === 'wordart') n.fill = { type: 'solid', color: '#e8f6f8', alpha: 1 };
    if (!n.fill && !n.line) n.fill = { type: 'solid', color: '#2563eb', alpha: 1 }; if (words && plain(words).trim() && !(o.story && framesOf(app.doc, o.story).length > 1)) { const c = o.story ? copyObject(o, app.doc, app.doc) : newText(app.doc, words, {}); n.story = c.story; n.inset = c.inset ?? [3, 3, 3, 3]; n.valign = o.type === 'shape' ? o.valign : 'middle'; } return n; });
}
export function swapText(ids, style = null) {
  swap(ids, (o) => { const b = boxOf(o), words = wordsOf(o), had = parasOf(o), hid = o.hidden && { hidden: true };
    if (style) { const c = ['wordart', 'text', 'shape'].includes(o.type) && !isLine(o) ? b : inside(b, ...Object.values(styleBox(style.shape, 100))); return { id: uid(), ...hid, ...styled(style, words || 'Your text', c.h), ...c }; }
    const ps = words ? had : [para('Your text', { size: Math.max(6, Math.round(Math.min(b.w, b.h) / 5)) }, { align: 'center' })], t = newText(app.doc, ps, b, { ...hid, valign: 'middle' }); t.h = Math.max(b.h, textHeight(ps, b.w - 6) + 6); return t; });
}
/** Asks what should take the place of the selected objects. `more` brings the parts the side panels own. */
export function replaceDialog({ shapes, styles, clipart, photos }) {
  const objs = selected(); if (!objs.length) return; if (objs.every((o) => o.locked)) return toast('Unlock it first, then replace it.');
  const ids = objs.map((o) => o.id), body = h('div', { class: 'reppage' }), frame = objs.some((o) => o.type === 'image' || (o.type === 'shape' && !isLine(o))); let whole = !frame, d;
  const done = (fn) => { d.close(); fn(); }, picture = async (id, all = whole) => { d.close(); try { await swapPicture(ids, id, all); } catch (e) { toast(e.message); } };
  const PAGES = {
    media: () => { const g = grid((id) => picture(id), { empty: () => h('p', { class: 'empty' }, 'Your gallery is empty. Choose a picture from this computer.') }), pick = async () => { const l = await importMedia(await pickPictures()); if (l.length === 1) picture(l[0]); else g.refresh(); };
      return [h('div', { class: 'reptop' }, h('button', { type: 'button', class: 'primary', onclick: pick }, 'Choose from this computer'), h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: whole, onchange: (e) => { whole = e.target.checked; } }), 'Show the whole picture')), ...g.parts]; },
    photos: () => photos(async (data, mime, info) => { const id = await addMedia(data, mime, info); await picture(id); }),
    clipart: () => clipart(async (data, mime, info) => { const id = await addMedia(data, mime, info); await picture(id, true); }),
    shapes: () => shapes((k) => done(() => swapShape(ids, k))),
    text: () => [h('button', { type: 'button', class: 'addtext', onclick: () => done(() => swapText(ids)) }, 'Plain text box'), ...styles((s) => done(() => swapText(ids, s)))],
  };
  const tabs = h('div', { class: 'tabs', role: 'group', 'aria-label': 'Replace with' }, [['media', 'Your media'], ['photos', 'Photos'], ['clipart', 'Clipart'], ['shapes', 'Shapes'], ['text', 'Text and WordArt']].map(([k, t]) => h('button', { type: 'button', 'data-k': k, onclick: () => go(k) }, t)));
  const go = (k) => { for (const b of tabs.children) { b.classList.toggle('on', b.dataset.k === k); b.setAttribute('aria-pressed', String(b.dataset.k === k)); } body.replaceChildren(...PAGES[k]().flat(3).filter(Boolean)); body.scrollTop = 0; };
  d = modal(objs.length > 1 ? `Replace ${objs.length} items` : 'Replace with', [h('p', { class: 'note' }, 'The new one takes the same place, angle and layer. Words are kept where they fit.'), tabs, body], [], 'repdlg'); go('media');
}
