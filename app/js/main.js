/* Start-up, header, page strip, menus, shortcuts and embedding. SPDX-License-Identifier: AGPL-3.0-only */
import { mac } from './mac.js';
import { app, page, on, emit, find, selected, select, commit, undo, canUndo, canRedo, openDoc, addImage, clone, addRevision } from './state.js';
import { h, btn, icon, $, pop, menu, modal, toast, closePop, flip } from './dom.js';
import { prefs, setPref, applyPrefs, openSettings } from './settings.js';
import { makerOf, openMaker, fitMaker, iconOf } from './makers.js';
import { sizesDialog } from './sizes.js';
import { animatable, animPop, transPop, isMoving } from './animate.js';
import { initCanvas, typing, zoomTo, fit, glide, draw, redraw, insert, insertImage, edit, viewCentre, selectionArea } from './canvas.js';
import { idleMedia } from './media.js';
import { initToolbar, order, groupSel, ungroupSel, takeOut, belongings, remove, duplicate, align, linkFrame } from './toolbar.js';
import { traceDialog } from './trace.js';
import { recolourDialog } from './recolour.js';
import { hasOutline, editPoints, simplifyPanel, outlineFile, pointsKey } from './points.js';
import { initPanels, show, thumb, setUnit, addFiles, wordArtDialog, replaceSelected } from './panels.js';
import { sizeFields, rulerButton } from './size.js';
import { sizeText } from './lengths.js';
import { startScreen } from './start.js';
import { web, webButton, webAbout } from './web.js';
import './lively.js';
import { peopleBar, together } from './together.js';
import { comment, commentButton } from './comments.js';
import { describe, describeAll, describable } from './describe.js';
import { batchDialog } from './batch.js';
import { present, showing } from './show.js';
import { fontsIn, keptFonts, fontsReady } from './gfonts.js';
import { keeping } from './relate.js';
import { watchUpdates, updateRows } from './update.js';
import { loadBrand } from './brand.js';
loadBrand();
import { newDoc, newPage, copyObject, UNITS, walk } from './model.js';
import { formatRuns, currentStyle } from './text.js';
import { exportDialog } from './export.js';
import { openFind } from './find.js';
import { pictureBoxes } from './words.js';
import { eyedrop } from './eyedrop.js';
import { listOf } from './mailmerge.js';
import { cloudReady, loadCloud, saveToCloud } from './cloud.js';
import { openBytes, openDialog, save, makePub, saveBytes, autosave, watchAutosave, packDoc, pagePng, recents, openRecent } from './files.js';

export const VERSION = '0.17.0';
const params = new URLSearchParams(location.search), desk = window.pressforgeDesktop;
app.embed = params.has('embed') && window.parent !== window;
let unit = null; try { unit = localStorage.getItem('pf-unit'); } catch { /* private mode */ }
if (desk) document.body.classList.add('desktop', ...(mac ? ['mac'] : []));
// The menu bar of a Mac presses the same keys a person would.
desk?.onMenuKey?.((k) => { const a = document.activeElement; const field = /^(INPUT|TEXTAREA)$/.test(a?.tagName); if (field && k.key === 'z') return void document.execCommand(k.shiftKey ? 'redo' : 'undo'); if (k.key === 'a' && (field || a?.isContentEditable)) return void document.execCommand('selectAll'); (a ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { ...k, bubbles: true, cancelable: true, metaKey: !/^F\d/.test(k.key) })); });
if (web) $('#right').append(webButton());
setUnit(UNITS[unit] ? unit : 'mm'); applyPrefs(); loadCloud().catch(() => {});
const tryIt = (fn) => async (...a) => { try { return await fn(...a); } catch (e) { console.error(e); toast(e.message || 'Something went wrong.', 8000); return null; } };

// ---- header ------------------------------------------------------------------------------------
const bUndo = btn('undo', 'Undo (Ctrl+Z)', () => undo()), bRedo = btn('redo', 'Redo (Ctrl+Y)', () => undo(1)), titleBox = $('#title');
$('#quick').append(btn('save', 'Save (Ctrl+S)', () => doSave()), bUndo, bRedo);
$('#right').append(peopleBar(), commentButton(), btn('print', 'Print (Ctrl+P)', () => exportDialog('pdf', true)), btn('settings', 'Settings (Ctrl+,)', () => settings()), h('button', { type: 'button', id: 'bShow', class: 'showbtn', title: 'Present (F5)', hidden: true, onclick: () => present(0) }, icon('play', 18), h('span', {}, 'Present')), h('button', { type: 'button', class: 'share', onclick: () => exportDialog() }, h('span', { class: 'keep' }, 'Export')));
titleBox.addEventListener('change', () => { app.doc.title = titleBox.value.trim() || 'Untitled design'; titleBox.value = app.doc.title; commit(); }); titleBox.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') titleBox.blur(); });
$('#bMenu').addEventListener('click', (e) => pop(e.currentTarget, menu([
  { label: 'New…', icon: 'file-new', key: 'Ctrl+N', run: () => startScreen() }, { label: 'Open…', icon: 'open', key: 'Ctrl+O', run: doOpen }, '-',
  { label: 'Save', icon: 'save', key: 'Ctrl+S', run: () => doSave() }, { label: 'Save as…', icon: 'save-copy', key: 'Ctrl+Shift+S', run: () => doSave(true) }, cloudReady() && { label: 'Save to Nextcloud…', icon: 'cloud', run: () => saveToCloud() }, cloudReady() && { label: 'Work together…', icon: 'people', run: () => together() }, { label: 'Save as .pub…', icon: 'save-copy', disabled: !!app.doc?.page.infinite, run: savePub }, { label: 'Export…', icon: 'download', key: 'Ctrl+E', run: () => exportDialog() }, { label: 'Print…', icon: 'print', key: 'Ctrl+P', run: () => exportDialog('pdf', true) }, { label: 'Make other sizes…', icon: 'sizes', disabled: !!app.doc?.page.infinite, run: () => sizesDialog() }, { label: 'Convert many files…', icon: 'convert', run: () => batchDialog() }, '-', { label: 'Find and replace…', icon: 'search', key: 'Ctrl+F', run: () => openFind(true) }, { label: 'Picture descriptions…', icon: 'eye', run: () => describeAll() }, { label: 'Mail merge…', icon: 'people', disabled: !!app.doc?.page.infinite, run: () => show('merge') }, '-', { label: 'Present', icon: 'play', key: 'F5', disabled: !!app.doc?.page.infinite, run: () => present(0) }, { label: 'Present from here', key: 'Shift+F5', disabled: !!app.doc?.page.infinite, run: () => present(app.pageIdx) }, '-',
  { label: prefs.rulers ? 'Hide rulers' : 'Show rulers', run: () => setPref('rulers', !prefs.rulers) }, { label: 'Settings…', icon: 'settings', key: 'Ctrl+,', run: () => settings() }, { label: 'Keyboard shortcuts', icon: 'keyboard', run: () => settings('keys') }, { label: 'About PressForge', icon: 'info', run: () => settings('about') },
])));
function header() { $('#bShow').hidden = !app.doc.slides; if (document.activeElement !== titleBox) titleBox.value = app.doc.title; bUndo.disabled = !canUndo(); bRedo.disabled = !canRedo(); $('#state').textContent = app.dirty ? (app.handle ? 'Changes not saved yet' : 'Not saved to a file yet') : app.savedAt ? (app.savedBy === 'auto' ? `Saved automatically at ${new Date(app.savedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Saved') : ''; $('#state').classList.toggle('dirty', app.dirty); document.title = (app.dirty ? '• ' : '') + app.doc.title + ' - PressForge'; desk?.setDirty(app.dirty); }

const doOpen = tryIt(async () => { if (!(await mayLeave())) return; await openDialog(); });
const doSave = tryIt(async (as = false) => { const far = !as && !!app.handle?.cloud; if ((await save(as)) && !far) toast('Saved.', 1800); header(); });
function mayLeave() { if (!app.dirty || !app.doc) return true; return new Promise((ok) => { let r = false; const d = modal('Save your changes first?', h('p', {}, `"${app.doc.title}" has changes that are not saved to a file.${app.embed ? '' : ' A recovery copy stays in PressForge.'}`), [{ label: 'Save', primary: true, run: async () => { r = await save(); return !!r; } }, { label: 'Continue without saving', run: () => { r = true; } }, { label: 'Cancel' }]); d.addEventListener('close', () => ok(r)); }); }
const savePub = tryIt(async () => {
  app.editor?.stop(); const { bytes, saved, lost } = await makePub(), idle = idleMedia(), name = app.doc.title.replace(/[\\/:*?"<>|]+/g, ' ') + (app.original ? ' (edited).pub' : '.pub'), go = async () => { if (await saveBytes(bytes, name, 'application/x-mspublisher', 'pub')) toast(app.original ? 'Saved a .pub copy. Your original file was not changed.' : 'Saved as .pub.'); };
  if (idle) lost.push(`Media gallery: ${idle} picture${idle > 1 ? 's' : ''} not on any page`);
  if (listOf()) lost.push('Mail merge: the list. Fields stay in the text as you see them'); const said = app.doc.comments?.length; if (said) lost.push(`Comments: ${said === 1 ? 'the comment' : `all ${said}`}`); if (app.doc.styles?.length) lost.push('Text styles: their names. The text keeps its look'); if (app.doc.cmyk) lost.push('CMYK: the exact inks. Publisher gets the matching screen colours'); if (pictureBoxes(app.doc).length) lost.push('Mail merge: which column a picture box takes its picture from'); if (app.doc.bleed) lost.push('Bleed: its size. Things that reach over the page edge stay as they are');
  const carried = fontsIn(app.doc).filter((f) => keptFonts().includes(f)); if (carried.length) lost.push(`Fonts not installed in Windows: ${carried.join(', ')}. Publisher shows another font instead`);
  modal('Save as .pub', [h('p', {}, (app.original ? 'PressForge writes your changes into a copy of the original Publisher file.' : 'PressForge writes this design as a Publisher file.') + ' It has been read back and checked by PressForge, but not opened in Microsoft Publisher.'), saved.length ? h('p', {}, h('b', {}, 'Will be saved: '), saved.join(', ') + '.') : h('p', {}, 'Nothing has changed.'), lost.length > 0 && [h('p', {}, h('b', {}, `Will not be in the .pub (${lost.length}):`)), h('ul', {}, lost.slice(0, 40).map((l) => h('li', {}, l)), lost.length > 40 && h('li', {}, `and ${lost.length - 40} more`)), h('p', { class: 'note' }, 'Save as .pforge to keep everything.')]].flat(), [{ label: 'Save .pub', primary: true, run: go }, ...(lost.length ? [{ label: 'Save as .pforge', run: () => doSave(true) }] : []), { label: 'Cancel' }]);
});

const settings = (page) => openSettings({ page, setUnit, about });
function about() { return [...aboutText(), ...(web ? [webAbout()] : []), ...updateRows()]; }
function aboutText() { const a = (t, u) => h('a', { href: u, target: '_blank', rel: 'noopener' }, t); return [h('p', {}, h('b', {}, `PressForge ${VERSION}`), h('br'), 'An open source page layout program that opens and saves Microsoft Publisher files.'), h('p', {}, 'PressForge is free software under the GNU Affero General Public License, version 3, and comes with no warranty. You may share and change it under that licence. ', a('Read the licence', 'https://www.gnu.org/licenses/agpl-3.0.html')), h('p', {}, 'The .pub support is based on ', a('libmspub', 'https://github.com/LibreOffice/libmspub'), ' from the Document Liberation Project (MPL 2.0).'), h('p', { class: 'note' }, 'PressForge is not made, sponsored or endorsed by Microsoft.')]; }

// ---- pages --------------------------------------------------------------------------------------
const goPage = (i) => { app.editor?.stop(); app.masterId = null; app.pageIdx = Math.max(0, Math.min(app.doc.pages.length - 1, i)); app.sel.clear(); emit('page'); emit('select'); };
function copyPage(p) { const c = { ...newPage(p.master), bg: clone(p.bg), ...clone({ trans: p.trans, notes: p.notes, auto: p.auto, skip: p.skip }) }; c.objects = p.objects.map((o) => copyObject(o, app.doc, app.doc)); return c; }
function pageMenu(e, i) { e.stopPropagation(); const P = app.doc.pages; pop(e.currentTarget, menu([{ label: 'Duplicate page', icon: 'copy', run: () => { P.splice(i + 1, 0, copyPage(P[i])); commit(); goPage(i + 1); } }, { label: 'Move left', disabled: !i, run: () => { P.splice(i - 1, 0, P.splice(i, 1)[0]); commit(); goPage(i - 1); } }, { label: 'Move right', disabled: i === P.length - 1, run: () => { P.splice(i + 1, 0, P.splice(i, 1)[0]); commit(); goPage(i + 1); } }, '-', { label: 'Delete page', icon: 'trash', disabled: P.length < 2, run: () => { P.splice(i, 1); commit(); goPage(Math.min(i, P.length - 1)); } }])); }
const cache = new Map(); let stripT = 0;
function strip() { clearTimeout(stripT); stripT = setTimeout(() => {
  const s = $('#strip'); s.hidden = !!app.doc.page.infinite || !prefs.pages; if (s.hidden) return; const left = s.scrollLeft, w = Math.max(24, Math.min(110, (56 * app.doc.page.w) / app.doc.page.h)), live = new Set();
  flip(s, '.pg', (e) => e.dataset.id, () => s.replaceChildren(...app.doc.pages.map((p, i) => { const k = JSON.stringify([p, app.doc.page, app.doc.masters.find((m) => m.id === p.master), [...walk(p.objects)].map((o) => app.doc.stories[o.story]?.paras)]); live.add(p.id); let c = cache.get(p.id); if (c?.k !== k) cache.set(p.id, (c = { k, e: thumb(app.doc, p, w) })); return h('div', { 'data-id': p.id, class: 'pg' + (i === app.pageIdx && !app.masterId ? ' on' : '') + (p.skip ? ' skip' : ''), draggable: 'true', ondragstart: (e) => e.dataTransfer.setData('text/pf-page', String(i)), ondragover: (e) => { if (e.dataTransfer.types.includes('text/pf-page')) { e.preventDefault(); e.currentTarget.dataset.drop = '1'; } }, ondragleave: (e) => delete e.currentTarget.dataset.drop, ondrop: (e) => { e.preventDefault(); const f = +e.dataTransfer.getData('text/pf-page'); if (f === i) return strip(); const [m] = app.doc.pages.splice(f, 1); app.doc.pages.splice(i, 0, m); commit(); goPage(i); } }, h('button', { type: 'button', 'aria-label': `Page ${i + 1}`, onclick: () => goPage(i) }, c.e), h('span', {}, String(i + 1)), app.doc.slides && isMoving(p) && h('button', { type: 'button', class: 'mv', title: 'This slide has movement', 'aria-label': `Movement on slide ${i + 1}`, onclick: () => { goPage(i); show('slides'); } }, icon('animate', 13)), btn('more', `Page ${i + 1} options`, (e) => pageMenu(e, i))); }), h('button', { type: 'button', class: 'addpg', title: 'Add a page', 'aria-label': 'Add a page', onclick: () => { app.doc.pages.splice(app.pageIdx + 1, 0, newPage(page().master ?? null)); commit(); goPage(app.pageIdx + 1); } }, icon('plus'))));
  for (const k of cache.keys()) if (!live.has(k)) cache.delete(k); s.scrollLeft = left;
}, 60); }
function status() { if (!app.doc) return; const o = app.sel.size > 1 ? selectionArea() : selected()[0]; $('#pageno').textContent = app.masterId ? 'Master page' : app.doc.page.infinite ? 'Infinite canvas' : `${app.doc.slides ? 'Slide' : 'Page'} ${app.pageIdx + 1} of ${app.doc.pages.length}`; $('#info').textContent = o ? sizeText(o.w, o.h) : app.doc.page.infinite ? '' : sizeText(app.doc.page.w, app.doc.page.h); $('#info').title = o ? 'Set the exact size' : 'Change the page size'; zoomR.value = String(Math.round(Math.log2(app.view.z) * 100)); zoomO.textContent = Math.round(app.view.z * 100) + '%'; }
const zoomBy = (k) => glide(() => zoomTo(app.view.z * k), 200);
const zoomR = h('input', { type: 'range', min: '-400', max: '400', 'aria-label': 'Zoom', oninput: () => zoomTo(2 ** (+zoomR.value / 100)) }), zoomO = h('output', {}, '100%');
$('#info').onclick = (e) => (app.sel.size ? pop(e.currentTarget, sizeFields(), 'sizepop') : show('design'));
$('#zoom').append(rulerButton(() => setPref('rulers', !prefs.rulers)), btn('fit-page', 'Fit the page', () => glide(() => fit())), btn('fit-width', 'Fit the width', () => glide(() => fit('width'))), btn('minus', 'Zoom out', () => zoomBy(0.8)), zoomR, btn('plus', 'Zoom in', () => zoomBy(1.25)), zoomO);

// ---- clipboard and context menu ------------------------------------------------------------------
let clip = null;
function copy(cut) { const objs = selected(); if (!objs.length) return false; clip = { doc: { stories: clone(app.doc.stories) }, images: app.doc.images, objs: clone(objs), n: 0 }; if (cut) remove(); return true; }
function pasteObjs() { if (!clip) return false; clip.n++; const out = clip.objs.map((o) => { const c = copyObject(o, clip.doc, app.doc); c.x += 12 * clip.n; c.y += 12 * clip.n; for (const x of walk([c])) for (const id of [x.img, x.uncut, x.cutfx?.mask, x.recol?.from, x.fill?.img, ...(x.art?.tiles ?? [])]) if (id && !app.doc.images[id] && clip.images[id]) app.doc.images[id] = clip.images[id]; return c; }); insert(out); return true; }
addEventListener('copy', (e) => { if (typing() || !copy()) return; e.preventDefault(); e.clipboardData.setData('text/plain', 'PressForge objects'); }); addEventListener('cut', (e) => { if (typing() || !copy(true)) return; e.preventDefault(); e.clipboardData.setData('text/plain', 'PressForge objects'); });
addEventListener('paste', (e) => { if (typing() || !app.doc || $('dialog[open]')) return; const files = [...e.clipboardData.files].filter((f) => f.type.startsWith('image/')), t = e.clipboardData.getData('text/plain'); e.preventDefault(); if (files.length) addFiles(files); else if (t === 'PressForge objects') pasteObjs(); else if (t.trim()) emit('paste-text', t); });
on('paste-text', async (t) => { const { newText, para } = await import('./model.js'), { baseSize } = await import('./canvas.js'), { textHeight } = await import('./render.js'), B = baseSize(), w = B.w * 0.6, ps = t.replace(/\r\n?/g, '\n').trimEnd().split('\n').map((x) => para(x, { size: Math.max(6, Math.round(Math.min(B.w, B.h) * 0.024)) })), hh = textHeight(ps, w - 6) + 6, [x, y] = viewCentre(); insert(newText(app.doc, ps, { x: x - w / 2, y: y - hh / 2, w, h: hh })); });
on('settings', (page) => settings(page)); on('panel', (n) => show(n)); on('panel-toggle', (n) => show(!$('#side').hidden && $('#side').dataset.p === n ? null : n)); on('go-page', (i) => goPage(i));
/** Tracing, points and plain outlines for cutting machines. */
function vectorMenu(o, n, a) {
  const free = selected().every((q) => !q.locked), any = [...walk(selected())].some(hasOutline), panel = () => { const at = document.querySelector('#hud'), r = at.getBoundingClientRect(), s = h('span', { style: `position:fixed;left:${r.left}px;top:${r.bottom}px` }); document.body.append(s); pop(s, simplifyPanel(selected())); setTimeout(() => s.remove(), 0); };
  const save = (kind) => tryIt(async () => { const d = outlineFile(selected(), kind); if (d) await saveBytes(d, `${app.doc.title || 'Outline'}.${kind}`, kind === 'svg' ? 'image/svg+xml' : 'image/vnd.dxf', kind); })();
  return ['-', n === 1 && free && makerOf(o) && { label: makerOf(o) + '\u2026', icon: iconOf(o), run: () => openMaker(o) }, n === 1 && free && describable(o) && { label: 'Describe…', icon: 'eye', run: () => describe(o) }, n === 1 && free && o.type === 'image' && { label: 'Recolour…', icon: 'palette', run: () => recolourDialog(o) }, n === 1 && free && o.type === 'image' && { label: 'Trace…', icon: 'trace', run: () => traceDialog(o) }, n === 1 && free && hasOutline(o) && { label: 'Edit points', icon: 'points', run: () => editPoints(o) }, free && any && { label: 'Simplify…', run: panel }, any && { label: 'Save outline as SVG…', icon: 'download', run: () => save('svg') }, any && { label: 'Save outline as DXF…', run: () => save('dxf') }, '-'].filter((x, i, l) => x && !(x === '-' && (i === l.length - 1) && !any && o.type !== 'image' && !makerOf(o)));
}
on('maker-fit', fitMaker); on('maker', (o) => { if (!o.locked) openMaker(o); });
on('context', (x, y, anchor, at) => { const say = { label: 'Comment…', icon: 'comment', key: 'Ctrl+Alt+M', disabled: !!app.masterId, run: () => comment(...(at ?? [])) }, n = app.sel.size, o = selected()[0], a = anchor ?? h('span', { style: `position:fixed;left:${x}px;top:${y}px` }); if (!anchor) { document.body.append(a); setTimeout(() => a.remove(), 0); } pop(a, menu(n ? [{ label: 'Cut', icon: 'cut', key: 'Ctrl+X', run: () => copy(true) }, { label: 'Copy', icon: 'copy', key: 'Ctrl+C', run: () => copy() }, { label: 'Paste', icon: 'paste', key: 'Ctrl+V', disabled: !clip, run: pasteObjs }, { label: 'Duplicate', key: 'Ctrl+D', run: duplicate }, '-', { label: 'Replace with…', icon: 'picture', disabled: selected().every((q) => q.locked), run: () => emit('replace') }, say, animatable().length && !o.locked && { label: 'Animate…', icon: 'animate', run: () => animPop($('#ctx [title^="How this appears"]') ?? $('#ctx')) }, '-', { label: 'Bring to front', icon: 'arrange-front', run: () => order('front') }, { label: 'Bring forward', icon: 'arrange-forward', key: 'Ctrl+]', run: () => order('forward') }, { label: 'Send backward', icon: 'arrange-backward', key: 'Ctrl+[', run: () => order('backward') }, { label: 'Send to back', icon: 'arrange-back', run: () => order('back') }, '-', ...(n > 1 ? [{ label: `Group these ${n}`, icon: 'shape-group', key: 'Ctrl+G', run: groupSel }, selected().filter((q) => q.type === 'group').length === 1 && { label: 'Add to the group', run: () => groupSel(true) }] : o.type === 'group' ? [{ label: 'Ungroup', icon: 'shape-ungroup', key: 'Ctrl+Shift+G', run: ungroupSel }] : belongings(o).length ? [{ label: 'Group with what is on it', icon: 'shape-group', key: 'Ctrl+G', run: groupSel }] : []), ...(find(o.id)?.path.length ? [{ label: 'Take out of the group', run: () => takeOut() }] : []), ...vectorMenu(o, n, a), ...(o.story && n === 1 ? [{ label: 'Continue text in a new box', run: linkFrame }] : []), { label: o.locked ? 'Unlock' : 'Lock', icon: 'lock', run: () => { selected().forEach((q) => { if (o.locked) delete q.locked; else q.locked = true; }); commit(); emit('select'); } }, { label: 'Delete', icon: 'trash', key: 'Del', run: remove }] : [{ label: 'Paste', icon: 'paste', key: 'Ctrl+V', disabled: !clip, run: pasteObjs }, { label: 'Select all', icon: 'select-all', key: 'Ctrl+A', run: selectAll }, say, app.doc.slides && !app.masterId && { label: 'Slide change…', icon: 'slides', run: () => transPop($('#ctx [title^="How this slide"]') ?? $('#ctx')) }, { label: 'Page setup', icon: 'page-size', run: () => show('design') }, { label: 'Fit the page', icon: 'fit-page', run: () => glide(() => fit()) }])); });
const selectAll = () => select(page().objects.filter((o) => !o.locked && !o.hidden).map((o) => o.id));

addEventListener('keydown', (e) => {
  if (!app.doc || showing() || $('dialog[open]')) return; if (e.key === 'F5') { e.preventDefault(); return void present(e.shiftKey ? app.pageIdx : 0); } if (app.nodes && !typing() && pointsKey(e)) return; const c = e.ctrlKey || e.metaKey, k = e.key.toLowerCase(), t = typing(), stop = (fn) => { e.preventDefault(); fn(); };
  if (c && e.altKey && e.code === 'KeyM') return stop(() => comment());
  if (c && !e.altKey) {
    if (k === 's') return stop(() => doSave(e.shiftKey)); if (k === 'o') return stop(doOpen); if (k === 'n') return stop(() => startScreen()); if (k === 'p') return stop(() => exportDialog('pdf', true)); if (k === 'f' && !e.shiftKey) return stop(() => openFind()); if (k === 'h' && (!mac || e.shiftKey)) return stop(() => openFind(true)); if (k === 'e') return stop(() => exportDialog()); if (k === ',' && !e.shiftKey) return stop(() => settings()); if (k === '0') return stop(() => glide(() => fit())); if (k === '=' || k === '+') return stop(() => zoomBy(1.25)); if (k === '-') return stop(() => zoomBy(0.8));
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) return;
    if (k === 'z') return stop(() => undo(e.shiftKey ? 1 : -1)); if (k === 'y') return stop(() => undo(1));
    if (['b', 'i', 'u'].includes(k)) { const st = currentStyle(selected()); if (st) return stop(() => formatRuns(selected(), (r) => { if (st.run[k]) delete r[k]; else r[k] = k === 'u' ? 1 : true; })); }
    if (e.shiftKey && ['>', '<', '.', ','].includes(k)) return stop(() => formatRuns(selected(), (r) => { r.size = Math.max(1, r.size + (k === '>' || k === '.' ? 1 : -1)); }));
    if (t) return; if (k === 'a') return stop(selectAll); if (k === 'd') return stop(duplicate); if (k === 'g') return stop(e.shiftKey ? ungroupSel : groupSel); if (e.code === 'BracketRight') return stop(() => order(e.shiftKey ? 'front' : 'forward')); if (e.code === 'BracketLeft') return stop(() => order(e.shiftKey ? 'back' : 'backward')); return;
  }
  if (!t && k === 'i' && !c && !e.altKey && !e.repeat) return stop(eyedrop);
  if (t) return; const objs = selected().filter((o) => !o.locked), d = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k];
  if (d && objs.length) return stop(() => { const s = e.shiftKey ? 10 : 1; keeping(objs, () => objs.forEach((o) => { o.x += d[0] * s; o.y += d[1] * s; })); commit(); emit('select'); });
  if (k === 'delete' || k === 'backspace') return stop(remove); if (k === 'escape') return stop(() => { app.cropping = null; select([]); }); if (k === 'pagedown') return stop(() => goPage(app.pageIdx + 1)); if (k === 'pageup') return stop(() => goPage(app.pageIdx - 1));
  if (k === 'enter' && objs.length === 1 && (objs[0].story || objs[0].cells) && !document.activeElement?.closest('button,.layer')) return stop(() => edit(objs[0].id, objs[0].cells ? 0 : null, true));
});

// ---- wiring --------------------------------------------------------------------------------------
initCanvas(); initToolbar(); initPanels();
for (const n of ['change', 'open', 'saved', 'autosaved']) on(n, () => { header(); status(); }); for (const n of ['change', 'open', 'page', 'edited', 'prefs']) on(n, () => app.doc && strip()); for (const n of ['view', 'select', 'page']) on(n, status);
on('change', autosave); watchAutosave(); on('autosave-stuck', (m) => toast(`Your design could not be saved automatically: ${m} A recovery copy is kept in PressForge.`, 9000)); on('autosave-failed', () => toast('A recovery copy could not be kept on this computer. Save your work to a file.')); on('leave-master', () => { app.masterId = null; app.sel.clear(); emit('page'); emit('select'); }); on('wordart', wordArtDialog); on('export', () => exportDialog()); on('replace', () => { app.editor?.stop(); replaceSelected(); });
on('drop', tryIt(async (e, at) => { const own = e.dataTransfer.getData('text/pf-media'); if (own) { if (app.doc.images[own]) await insertImage(app.doc.images[own].data, app.doc.images[own].mime, { at }); return; } const f = [...e.dataTransfer.files]; const doc = f.find((x) => /\.(pub|pptx|potx|ppsx|pptm|ppt|pot|pps|pdf|ai|pforge)$/i.test(x.name)); if (doc) { if (await mayLeave()) await openBytes(new Uint8Array(await doc.arrayBuffer()), doc.name); } else if (f.length) await addFiles(f, at); }));
on('opened-pub', (w) => { const fonts = missingFonts(); if (w.length || fonts.length) toast([...w, fonts.length && `Not on this computer: ${fonts.slice(0, 4).join(', ')}${fonts.length > 4 ? ` and ${fonts.length - 4} more fonts` : ''}. Similar fonts are shown instead.`].filter(Boolean).join(' '), 9000); });
function missingFonts() { const c = document.createElement('canvas').getContext('2d'), w = (f) => { c.font = '40px ' + f; return c.measureText('mmwwiiQ09&').width; }, s = new Set(); for (const st of Object.values(app.doc.stories)) for (const p of st.paras) for (const r of p.runs) if (r.t.trim()) s.add(r.font); return [...s].filter((f) => ['monospace', 'serif'].every((b) => w(`"${f}",${b}`) === w(b))); }
addEventListener('beforeunload', (e) => { if (app.dirty && !app.embed && !desk) e.preventDefault(); });
addEventListener('dragover', (e) => e.preventDefault()); addEventListener('drop', (e) => e.preventDefault());

/** The website's pictures lead here: ?open=Flyers/Bake sale starts from that template. */
async function fromLink() { $('#webload')?.remove(); const [, g, n] = (params.get('open') ?? '').match(/^(.+?)\/(.+)$/) ?? []; if (!g) return; const [{ inGroup }, { templateDoc }, { forPrint }] = await Promise.all([import('./templates.js'), import('./panels.js'), import('./inks.js')]), t = inGroup(g).find((x) => x.name === n); if (t) openDoc(forPrint(templateDoc(t))); }

// ---- running inside another page (see api.js) ------------------------------------------------------
if (app.embed) {
  let host = null; const post = (event, data) => { if (host) window.parent.postMessage({ pressforge: true, event, data }, host); };
  addEventListener('message', tryIt(async (e) => {
    if (e.source !== window.parent || !e.data?.pressforge) return; host ??= e.origin === 'null' ? '*' : e.origin; if (host !== '*' && e.origin !== host) return; const { command, data = {} } = e.data;
    try {
      if (command === 'init') post('onAppReady'); if (command === 'new') { openDoc(newDoc(data)); post('onDocumentReady'); } if (command === 'openDocumentFromBinary') { await openBytes(new Uint8Array(data.buffer), data.title ?? ''); post('onDocumentReady'); }
      if (command === 'openDocument') { const r = await fetch(data.url); if (!r.ok) throw new Error('The document could not be downloaded.'); await openBytes(new Uint8Array(await r.arrayBuffer()), data.title ?? ''); post('onDocumentReady'); }
      if (command === 'downloadAs') { app.editor?.stop(); const f = data.format ?? 'pforge', out = f === 'pforge' ? await packDoc() : f === 'pub' ? await makePub() : f === 'png' ? await pagePng(page()) : null; if (!out) throw new Error('Unknown format: ' + f); post('onDownloadAs', f === 'pub' ? { fileType: f, buffer: out.bytes, lost: out.lost } : { fileType: f, buffer: out }); }
    } catch (err) { post('onError', { message: err.message }); throw err; }
  })); on('change', () => post('onDocumentStateChange', app.dirty)); on('embed-save', async (f) => { post('onRequestSaveAs', { fileType: f.ext, title: f.name, buffer: new Uint8Array(await f.data.arrayBuffer()) }); }); window.parent.postMessage({ pressforge: true, event: 'onLoaded' }, '*');
} else {
  desk?.onOpenFile(tryIt(async (f) => { if (await mayLeave()) { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); await openBytes(new Uint8Array(f.data), f.name, f.path); } })); desk?.onCloseRequest(async () => { app.editor?.stop(); if (await mayLeave()) desk.closeNow(); else desk.update.cancel(); }); if (!app.embed) watchUpdates();
  await fontsReady; const first = await desk?.initialFile(); if (first?.error) toast(first.error, 8000); if (first?.data) await tryIt(() => openBytes(new Uint8Array(first.data), first.name, first.path))(); if (web) await fromLink(); if (!app.doc && prefs.start === 'last') { const [r] = await recents().catch(() => []); if (r) await openRecent(r).catch(() => {}); } if (!app.doc) await startScreen(true, (web && params.get('see')) || 'home');
}
globalThis.pressforge = { app, version: VERSION };
export { draw, align, closePop, icon, addRevision, addImage };
