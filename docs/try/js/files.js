/* Opening, saving, recovery copies and exports. SPDX-License-Identifier: AGPL-3.0-only */
import { flattenArt } from './wordart.js';
import { app, emit, on, openDoc, shared, addRevision, tidyStories, urlOf } from './state.js';
import { zip, unzip, isZip, names } from './zip.js';
import { importPub } from './pub/import.js';
import { importAi, readPdf, isAi, isOldAi } from './ai/import.js';
import { toast } from './dom.js';
import { askPassword, askPages } from './pdf-ask.js';
import { exportPub } from './pub/export.js';
import { isCfb, readCfb } from './pub/cfb.js';
import { importPptx, isPptx } from './ppt/pptx.js';
import { importPpt, isPpt } from './ppt/ppt.js';
import { unlockPptx } from './ppt/lock.js';
import { renderPage } from './render.js';
import { allPages, bounds, stripPub, union, walk } from './model.js';
import { fontCss, fontsIn, filesOf, useFont, fontsReady, keptFonts } from './gfonts.js';
import { exportPptx } from './pptx.js';

const desk = globalThis.pressforgeDesktop; // present in the desktop program only
const EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/svg+xml': 'svg', 'image/gif': 'gif', 'image/webp': 'webp', 'image/bmp': 'bmp' };
const MEDIA = 'application/vnd.pressforge';
export const safeName = (s) => (s || 'design').replace(/[\\/:*?"<>|\x00-\x1f]+/g, ' ').trim().slice(0, 100) || 'design';

// ---- .pforge: a ZIP with JSON, pictures, revisions and (if any) the original .pub --------------
/** Only the mixes that something in the design still uses. */
const usedInks = (doc) => { const s = JSON.stringify([doc.pages, doc.masters, doc.stories, doc.palette]).toLowerCase(); return Object.fromEntries(Object.entries(doc.inks).filter(([k]) => s.includes(k) || doc.spots?.[k])); };
export async function packDoc(doc = app.doc, original = app.original, extra = {}) {
  const files = { mimetype: MEDIA }, images = {}, used = JSON.stringify([doc, doc.revisions.map((r) => r.data)], (k, v) => (k === 'images' ? undefined : v));
  for (const [id, im] of Object.entries(doc.images)) { if (!(im.media && !im.gone) && !used.includes('"' + id + '"') && !used.includes('\\"' + id + '\\"')) continue; const { data, ...meta } = im, path = `media/${id}.${EXT[im.mime] ?? 'bin'}`; images[id] = { ...meta, path }; files[path] = data; }
  const fonts = fontsIn(doc).flatMap((f, i) => filesOf(f).map((x) => { const path = `fonts/${i}-${x.weight}${x.italic ? 'i' : ''}.ttf`; files[path] = x.data; return { family: f, weight: x.weight, italic: x.italic, path }; }));
  files['document.json'] = JSON.stringify({ ...doc, ...extra, ...(fonts.length && { fonts }), images, revisions: doc.revisions.map(({ data, ...r }) => r), stories: tidyStories(doc), ...(doc.inks && { inks: usedInks(doc) }) }, null, 1);
  for (const r of doc.revisions) files[`revisions/${r.id}.json`] = r.data;
  if (original) files['original.pub'] = original;
  return zip(files, true);
}
export async function unpackDoc(u8) {
  const f = await unzip(u8), dec = new TextDecoder(); if (!f['document.json']) throw new Error('This is not a PressForge file.');
  const doc = JSON.parse(dec.decode(f['document.json'])); if (doc.app !== 'pressforge' || !Array.isArray(doc.pages) || !doc.pages.length) throw new Error('This is not a PressForge file.');
  if (doc.version > 1) throw new Error('This file was made with a newer version of PressForge.');
  for (const im of Object.values(doc.images)) { im.data = f[im.path] ?? new Uint8Array(0); delete im.path; }
  // Fonts travel inside the file. Those installed in Windows come first.
  await fontsReady; for (const name of new Set((Array.isArray(doc.fonts) ? doc.fonts : []).map((x) => x.family))) if (typeof name === 'string' && !inWindows(name)) await useFont({ family: name, files: doc.fonts.filter((x) => x.family === name && f[x.path]).map((x) => ({ weight: +x.weight || 400, italic: !!x.italic, data: f[x.path] })) }); delete doc.fonts;
  doc.revisions = (doc.revisions ?? []).map((r) => ({ ...r, data: dec.decode(f[`revisions/${r.id}.json`] ?? new Uint8Array(0)) })).filter((r) => r.data);
  return { doc, original: f['original.pub'] ?? null };
}

const inWindows = (f) => { const c = document.createElement('canvas').getContext('2d'), w = (q) => { c.font = '40px ' + q; return c.measureText('mmwwiiQ09&').width; }; return !keptFonts().includes(f) && ['monospace', 'serif'].some((b) => w(`"${f}",${b}`) !== w(b)); };
/** Without a person to ask, a locked file is an error with the code 'password'. */
const wordFor = async (e, ask, name, again) => { if (e.code !== 'password' || !ask) throw e; return askPassword(name, again); };
/** Reads .pptx and .ppt slideshows. Gives undefined for any other file, null when the person cancels. */
async function readPowerPoint(u8, title, name, ask) {
  const zip = isZip(u8), cfb = !zip && isCfb(u8) ? readCfb(u8) : null, locked = cfb?.streams.has('EncryptedPackage'), old = cfb && isPpt(cfb.streams); if (zip) { if (!isPptx(names(u8))) return undefined; } else if (!locked && !old) return undefined;
  await fontsReady; const slow = u8.length > 4e6, progress = (i, n) => { if (ask && (n > 20 || slow)) toast(`Opening slide ${i + 1} of ${n}\u2026`, 60000); }; let word, got = null; for (let again = false; !got; again = true) try { got = old ? await importPpt(u8, title || 'PowerPoint slideshow', { cfb, password: word, progress }) : await importPptx(locked ? await unlockPptx(cfb.streams, word) : u8, title || 'PowerPoint slideshow', { progress }); } catch (e) { word = await wordFor(e, ask, name, again); if (word === null) return null; }
  const { doc } = got; if (ask && (doc.pages.length > 20 || slow)) toast(`${doc.pages.length} slides opened.`); return { doc, label: old ? 'Opened from .ppt' : 'Opened from .pptx' };
}
/** Reads any file PressForge knows as {doc, original, label}, without showing it. `ask` lets it ask for passwords and pages. */
export async function readFile(u8, name = '', ask = false) {
  const title = name.replace(/\.[^.]+$/, ''), ready = (r) => { const { doc } = r; doc.revisions ??= []; doc.images ??= {}; doc.stories ??= {}; doc.masters ??= []; return r; };
  const ppt = await readPowerPoint(u8, title, name, ask); if (ppt !== undefined) return ppt && ready(ppt);
  if (isZip(u8)) return ready(await unpackDoc(u8));
  await fontsReady; if (isCfb(u8)) { const { doc } = await importPub(u8); doc.title = title || 'Publisher document'; return ready({ doc, original: u8, label: 'Opened from .pub' }); }
  if (isAi(u8) || isOldAi(u8)) {
    const flow = !/\.(ai|ait)$/i.test(name) && !isOldAi(u8); let pdf, word; for (let again = false; !pdf; again = true) try { pdf = await readPdf(u8, word); } catch (e) { word = await wordFor(e, ask, name, again); if (word === null) return null; }
    const only = ask && flow && pdf.list.length > 40 ? await askPages(pdf.list.length) : null; if (only === false) return null; const busy = ask && flow && (only ?? pdf.list).length > 5 ? (i, n) => i % 5 === 0 && toast(`Opening page ${i + 1} of ${n}\u2026`, 60000) : null, { doc } = await importAi(pdf, title || (flow ? 'PDF' : 'Illustrator design'), { flow, only, progress: busy }); if (busy) toast(`${doc.pages.length} pages opened.`);
    return ready({ doc, label: flow ? 'Opened from .pdf' : 'Opened from .ai' });
  }
  throw new Error('PressForge opens .pub, .pptx, .ppt, .pdf, .ai and .pforge files.');
}
export async function openBytes(u8, name = '', handle = null) {
  const r = await readFile(u8, name, true); if (!r) return null; const { doc, original = null, label } = r; openDoc(doc, { original, handle: label ? null : handle }); if (label) { addRevision(label); emit('opened-pub', doc.warnings ?? []); } return doc;
}
export async function pickFile(accept) {
  return new Promise((done) => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.onchange = () => done(i.files[0] ?? null); i.oncancel = () => done(null); i.click(); });
}
export async function openDialog() {
  if (desk) { const f = await desk.open(); return f && openBytes(new Uint8Array(f.data), f.name, f.path); }
  if (window.showOpenFilePicker && !app.embed) { let h; try { [h] = await showOpenFilePicker({ types: [{ description: 'Publications', accept: { 'application/x-mspublisher': ['.pub'], 'application/vnd.openxmlformats-officedocument.presentationml.presentation': ['.pptx', '.potx', '.ppsx', '.pptm'], 'application/vnd.ms-powerpoint': ['.ppt', '.pot', '.pps'], 'application/pdf': ['.pdf'], 'application/illustrator': ['.ai'], [MEDIA]: ['.pforge'] } }] }); } catch (e) { if (e.name === 'AbortError') return null; } if (h) { const f = await h.getFile(); return openBytes(new Uint8Array(await f.arrayBuffer()), f.name, /\.pforge$/i.test(f.name) ? h : null); } }
  const f = await pickFile('.pub,.pptx,.potx,.ppsx,.pptm,.ppt,.pot,.pps,.pdf,.ai,.pforge'); return f && openBytes(new Uint8Array(await f.arrayBuffer()), f.name);
}

/** Offers a save dialog where the browser has one, otherwise a normal download. Returns the file handle, true, or null if cancelled. */
export async function saveBytes(data, name, type, ext, handle = null) {
  const blob = new Blob([data], { type });
  if (desk) return desk.save({ name, ext, data: new Uint8Array(await blob.arrayBuffer()), path: handle });
  if (app.embed) { emit('embed-save', { name, ext, type, data: blob }); return true; }
  try { if (!handle && window.showSaveFilePicker) handle = await showSaveFilePicker({ suggestedName: name, types: [{ description: ext.toUpperCase() + ' file', accept: { [type]: ['.' + ext] } }] }); } catch (e) { if (e.name === 'AbortError') return null; handle = null; }
  if (handle) { const w = await handle.createWritable(); await w.write(blob); await w.close(); return handle; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return true;
}
// Saves wait for each other, so two never write the same file at once.
let turn = Promise.resolve(), edits = 0; on('change', () => { edits++; });
export const inTurn = (fn) => { const p = turn.then(fn, fn); turn = p.catch(() => {}); return p; };
export const save = (as = false) => inTurn(async () => {
  if (!as && app.handle?.cloud) { const r = await app.saveRemote(); if (r) app.savedBy = 'hand'; return r; }
  app.editor?.stop(); addRevision('Saved'); const doc = app.doc, n = edits, r = await saveBytes(await packDoc(), safeName(doc.title) + '.pforge', MEDIA, 'pforge', as ? null : app.handle);
  if (!r) return false; if (app.doc !== doc) return true; if (r !== true) app.handle = r; if (n === edits) app.dirty = false; app.savedAt = Date.now(); app.savedBy = 'hand'; emit('saved'); return true;
});

// ---- saving by itself ----
let due = null, stuck = null, told = false;
/** Starts the clock at the first unsaved change, and again after each automatic save. */
export function watchAutosave() {
  const plan = () => { const every = app.prefs?.autosave; if (due || !every || !app.dirty || app.embed) return; const doc = app.doc; due = setTimeout(async () => { due = null; if (app.doc === doc) await saveQuietly(); plan(); }, every * 60e3); }, again = () => { clearTimeout(due); due = null; plan(); };
  let had = app.prefs?.autosave; on('change', plan); for (const n of ['open', 'saved']) on(n, () => { stuck = null; told = false; again(); }); on('prefs', () => { if (had !== app.prefs.autosave) { had = app.prefs.autosave; again(); } });
}
/** Writes to the file the design already has, without asking anything. One without a file has its recovery copy. */
export const saveQuietly = () => inTurn(async () => {
  const doc = app.doc, to = app.handle, n = edits; if (!app.dirty || !to || stuck) return false;
  if (to.cloud && app.live?.on()) return app.live.sync(true);
  try {
    const snap = shared(), data = await packDoc(); let h = to; if (to.cloud) { h = await app.saveRemoteQuietly(data, to); app.synced?.(doc, h.cloud, snap); } else if (desk) await desk.save({ name: safeName(doc.title) + '.pforge', ext: 'pforge', data, path: to, quiet: true }); else { const w = await to.createWritable(); await w.write(data); await w.close(); }
    if (app.doc !== doc) return true; app.handle = h; if (n === edits) app.dirty = false; app.savedAt = Date.now(); app.savedBy = 'auto'; emit('saved'); return true;
  } catch (e) { if (app.doc === doc) { if (e.clash || e.code === 'signin') stuck = e; if (!told || stuck) emit('autosave-stuck', String(e.message).replace(/^Error invoking remote method '\w+': (Error: )?/, '')); told = true; } return false; }
});
/** The design as .pub bytes. One that did not start as a .pub is written into a blank publication. */
export async function makePub(doc = app.doc, original = app.original) {
  if (original) return exportPub(original, flattenArt(doc));
  const blank = new Uint8Array(await (await fetch(new URL('../blank.pub', import.meta.url))).arrayBuffer()), { doc: base } = await importPub(blank);
  const { images, revisions, ...rest } = doc, copy = { ...JSON.parse(JSON.stringify(rest)), images }; for (const s of Object.values(copy.stories)) { delete s.pub; stripPub(s.paras); }
  for (const p of allPages(copy)) { delete p.pub; for (const o of walk(p.objects)) { delete o.pub; o.cells?.forEach((c) => stripPub(c.paras)); } }
  if (!copy.masters.length) copy.masters = base.masters; else copy.masters[0].pub = base.masters[0]?.pub; copy.pages[0].pub = base.pages[0].pub; return exportPub(blank, flattenArt(copy));
}

// ---- pictures of pages -------------------------------------------------------------------------
const dataUrls = new WeakMap();
const toData = async (im) => { let u = dataUrls.get(im); if (!u) { u = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(new Blob([im.data], { type: im.mime })); }); dataUrls.set(im, u); } return u; };
/** The area an export covers: the page, or on an infinite canvas its content. */
export function exportArea(pg, doc = app.doc) { if (!doc.page.infinite) return { x: 0, y: 0, w: doc.page.w, h: doc.page.h }; const b = union(pg.objects.filter((o) => !o.hidden).map(bounds)); return b ? { x: b.x - 24, y: b.y - 24, w: b.w + 48, h: b.h + 48 } : { x: 0, y: 0, w: 400, h: 300 }; }
/** One page of a design, for finding out which fonts it needs. */
const some = (doc, pg) => { const ps = [pg, ...doc.masters], ids = new Set(ps.flatMap((p) => [...walk(p.objects)]).map((o) => o.story)); return { pages: ps, stories: Object.fromEntries(Object.entries(doc.stories).filter(([k]) => ids.has(k))) }; };
export async function pageSvg(pg, { area = exportArea(pg), scale = 1, transparent = false, doc = app.doc, bleed = 0 } = {}) {
  const ids = new Set(); renderPage(doc, pg, (id) => { ids.add(id); return ''; }); const map = {}; for (const id of ids) if (doc.images[id]) map[id] = await toData(doc.images[id]);
  const e = renderPage(doc, pg, (id) => map[id] ?? null, { bleed }); if (transparent && !doc.page.infinite) e.firstChild.style.background = 'none';
  const hold = document.createElement('div'); hold.setAttribute('xmlns', 'http://www.w3.org/1999/xhtml'); hold.style.cssText = `position:absolute;left:0;top:0;width:${area.w}px;height:${area.h}px;overflow:hidden;${(doc.page.infinite || bleed) && !transparent ? 'background:#fff' : ''}`;
  const shift = document.createElement('div'); shift.style.cssText = `position:absolute;left:${-area.x}px;top:${-area.y}px`; shift.append(e); hold.append(shift);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${area.w * scale}" height="${area.h * scale}" viewBox="0 0 ${area.w} ${area.h}"><style>${await fontCss(some(doc, pg))}</style><foreignObject x="0" y="0" width="${area.w}" height="${area.h}">${new XMLSerializer().serializeToString(hold)}</foreignObject></svg>`;
}
export const pagePng = (pg, opts) => pagePicture(pg, opts);
/** A page as PNG, or as JPEG with a quality from 0 to 1. */
export async function pagePicture(pg, opts = {}, mime = 'image/png', quality) {
  const area = opts.area ?? exportArea(pg, opts.doc), max = 12000, scale = Math.min(opts.scale ?? 2, max / area.w, max / area.h), im = new Image();
  im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(await pageSvg(pg, { ...opts, area, scale })); await im.decode();
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(area.w * scale)); c.height = Math.max(1, Math.round(area.h * scale)); const g = c.getContext('2d'); if (mime === 'image/jpeg') { g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); } g.drawImage(im, 0, 0, c.width, c.height);
  const b = await new Promise((ok) => c.toBlob(ok, mime, quality)); if (!b) throw new Error('That picture is too large to make. Choose a lower sharpness.'); return new Uint8Array(await b.arrayBuffer());
}
/** All pages as one print document. Without a layout every page gets a sheet of its own size. Text and shapes stay vectors.
 * `url` gives the address of a picture by its id; without it, pictures are written into the document. */
export async function printHtml(pages, { title = app.doc.title, area = null, doc = app.doc, layout = null, url = null } = {}) {
  const map = {}, K = 96 / 72, esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]), n = (v) => +v.toFixed(3); if (!url) { const ids = new Set(); pages.forEach((p) => renderPage(doc, p, (id) => { ids.add(id); return ''; })); for (const id of ids) if (doc.images[id]) map[id] = await toData(doc.images[id]); }
  const urls = (id) => (doc.images[id] ? (url ? url(id) : map[id]) : null) ?? null, sheets = layout?.sheets ?? pages.map((p) => { const a = area ?? exportArea(p, doc); return { w: a.w, h: a.h, items: [{ i: pages.indexOf(p), x: -a.x, y: -a.y, k: 1 }], marks: [] }; }), sizes = new Map(), drawn = new Map();
  const draw = (i, b) => { const key = i + ':' + b; let s = drawn.get(key); if (s === undefined) { s = renderPage(doc, pages[i], urls, { bleed: b }).outerHTML; if (sheets.length < 40 || sheets[0].items.length > 1) drawn.set(key, s); } return s; }, at = (css) => `<div style="position:absolute;${css}">`;
  const lines = (s) => { if (!s.marks.length) return ''; const up = s.marks.filter((m) => m[0] === m[2]), x = Math.min(...up.map((m) => m[0])), y = Math.max(...up.map((m) => m[3])); return `<svg style="position:absolute;left:0;top:0" width="${s.w * K}" height="${s.h * K}" viewBox="0 0 ${s.w} ${s.h}"><path d="${s.marks.filter((m) => !m[4]).map((m) => `M${n(m[0])} ${n(m[1])}L${n(m[2])} ${n(m[3])}`).join('')}" stroke="#000" stroke-width=".3" fill="none"/><path d="${s.marks.filter((m) => m[4]).map((m) => `M${n(m[0])} ${n(m[1])}L${n(m[2])} ${n(m[3])}`).join('')}" stroke="#000" stroke-width=".3" stroke-dasharray="2 2" fill="none"/><text x="${n(x + 6)}" y="${n(y - 2.5)}" font-family="Segoe UI,Arial,sans-serif" font-size="6">${esc(`${title.slice(0, 60)}, ${s.name.toLowerCase()}`)}</text></svg>`; };
  const body = sheets.map((s) => {
    const size = `${n(s.w)}pt ${n(s.h)}pt`; if (!sizes.has(size)) sizes.set(size, sizes.size);
    const items = s.items.map((t) => { const k = t.k * K, b = t.b, page = draw(t.i, b ? Math.max(...b) : 0); return b ? `${at(`overflow:hidden;left:${n((t.x - b[0] * t.k) * K)}px;top:${n((t.y - b[1] * t.k) * K)}px;width:${n((doc.page.w + b[0] + b[2]) * k)}px;height:${n((doc.page.h + b[1] + b[3]) * k)}px`)}${at(`left:0;top:0;transform-origin:0 0;transform:scale(${k}) translate(${n(b[0])}px,${n(b[1])}px)`)}${page}</div></div>` : `${at(`left:0;top:0;transform-origin:0 0;transform:scale(${k}) translate(${t.x}px,${t.y}px)`)}${page}</div>`; }).join('');
    return `<div class="sheet p${sizes.get(size)}" style="width:${s.w * K}px;height:${s.h * K - 0.5}px">${items}${lines(s)}</div>`;
  }).join('');
  const css = [...sizes].map(([z, i]) => `@page p${i}{size:${z};margin:0}.p${i}{page:p${i}}`).join('') + 'html,body{margin:0;padding:0}.sheet{position:relative;overflow:hidden;break-after:page;break-inside:avoid}.sheet:last-child{break-after:auto}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}';
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(safeName(title))}</title><style>${css}${await fontCss({ pages, masters: doc.masters, stories: doc.stories })}</style></head><body>${body}</body></html>`;
}
/** The print document with its pictures beside it, so a picture used on every page is sent only once. */
export async function printJob(pages, opts = {}) {
  const pictures = {}, doc = opts.doc ?? app.doc, html = await printHtml(pages, { ...opts, url: (id) => { const im = doc.images[id]; pictures[id] ??= { mime: im.mime, data: im.data }; return encodeURIComponent(id); } }), L = opts.layout, s = L?.sheets[0];
  return { html, pictures, ...(L?.trim && { boxes: { trim: L.trim, bleed: L.bleed } }), ...(L && { paper: { w: s.w, h: s.h }, duplex: L.duplex ?? null }) };
}
export async function printPages(pages, opts) {
  const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden'; f.srcdoc = await printHtml(pages, opts); const ready = new Promise((ok) => { f.onload = ok; }); document.body.append(f); await ready;
  f.contentWindow.onafterprint = () => setTimeout(() => f.remove(), 500); f.contentWindow.focus(); f.contentWindow.print(); return f;
}
/** names: what to call the picture of each page. each: write a separate PDF for every so many pages. */
export async function exportAs(kind, { doc = app.doc, pages = [doc.pages[app.pageIdx]], scale = 2, transparent = false, area = null, layout = null, bleed = 0, names = null, each = 0, cmyk = null, quality = 0.88 } = {}) {
  app.editor?.stop(); const name = safeName(app.doc.title), many = pages.length > 1, opts = { doc, area, layout }, zipped = async (files) => saveBytes(await zip(files), name + '.zip', 'application/zip', 'zip');
  /** A finished PDF, its colours turned into inks where that is asked for. */
  const inked = async (job) => { const b = await desk.pdfBytes(job); if (!cmyk) return b; const [{ inkPdf }, { kitFor }] = await Promise.all([import('./inkpdf.js'), import('./inks.js')]), r = await inkPdf(new Uint8Array(b), { kit: await kitFor(doc), inks: doc.inks, dark: cmyk.dark !== false, spots: cmyk.spots !== false ? doc.spots : null }); if (r.left) toast(`${r.left === 1 ? 'One picture or fill' : `${r.left} pictures or fills`} could not be turned into inks and kept screen colours.`, 9000); return r.bytes; };
  if (kind === 'pdf' && each && desk) { const files = {}, n = pages.length / each; for (let i = 0; i < n; i++) { if (n > 5 && i % 5 === 0) toast(`Making PDF ${i + 1} of ${n}\u2026`, 60000); files[safeName(names?.[i * each]?.replace(/ page 1$/, '') ?? `${name}-${i + 1}`) + '.pdf'] = new Uint8Array(await inked(await printJob(pages.slice(i * each, (i + 1) * each), opts))); } return zipped(files); }
  if (kind === 'pdf' && cmyk && desk) { toast('Turning the colours into inks\u2026', 60000); const b = await inked(await printJob(pages, opts)); document.querySelectorAll('.toast').forEach((t) => t.remove()); return saveBytes(b, name + '.pdf', 'application/pdf', 'pdf'); }
  if (kind === 'pdf' || kind === 'print') return !desk ? printPages(pages, opts) : desk[kind]({ name: name + ".pdf", ...(await printJob(pages, opts)) });
  if (kind === 'pptx') return saveBytes(await exportPptx(doc === app.doc ? doc : { ...doc, pages }, (p) => area ?? exportArea(p, doc)), name + '.pptx', 'application/vnd.openxmlformats-officedocument.presentationml.presentation', 'pptx');
  const span = (p) => { const a = area ?? exportArea(p, doc); return bleed ? { x: a.x - bleed, y: a.y - bleed, w: a.w + 2 * bleed, h: a.h + 2 * bleed } : a; }, make = async (p) => (kind === 'jpg' ? pagePicture(p, { doc, scale, area: span(p), bleed }, 'image/jpeg', quality) : kind === 'png' ? pagePng(p, { doc, scale, transparent, area: span(p), bleed }) : new TextEncoder().encode(await pageSvg(p, { doc, transparent, area: span(p), bleed }))), type = kind === 'jpg' ? 'image/jpeg' : kind === 'png' ? 'image/png' : 'image/svg+xml';
  if (!many) return saveBytes(await make(pages[0]), `${name}.${kind}`, type, kind);
  const files = {}; for (const [i, p] of pages.entries()) files[`${safeName(names?.[i] ?? `${name}-${i + 1}`)}.${kind}`] = await make(p); return zipped(files);
}

/** Saves copies of a design in several sizes: one file, or a ZIP of them. list: [{name, doc, px}]. */
export async function exportSizes(list, kind) {
  const files = {}, base = app.doc.title, put = (n, d) => { let k = safeName(n), i = 2; while (files[`${k}.${kind}`]) k = `${safeName(n)} ${i++}`; files[`${k}.${kind}`] = d; }, type = { png: 'image/png', jpg: 'image/jpeg', pdf: 'application/pdf' }[kind];
  for (const [n, { name, doc, px }] of list.entries()) {
    toast(`Making size ${n + 1} of ${list.length}\u2026`, 60000); if (kind === 'pdf') { put(`${base}, ${name}`, new Uint8Array(await desk.pdfBytes(await printJob(doc.pages, { doc })))); continue; }
    const scale = px ? 4 / 3 : Math.min(300 / 72, 6000 / Math.max(doc.page.w, doc.page.h)); for (const [i, p] of doc.pages.entries()) put(`${base}, ${name}${doc.pages.length > 1 ? ` ${i + 1}` : ''}`, await pagePicture(p, { doc, scale }, type, 0.9));
  }
  document.querySelectorAll('.toast').forEach((t) => t.remove()); const l = Object.entries(files); return l.length === 1 ? saveBytes(l[0][1], l[0][0], type, kind) : saveBytes(await zip(files), safeName(base) + ' sizes.zip', 'application/zip', 'zip');
}

// ---- recovery copies in this browser ------------------------------------------------------------
const db = () => new Promise((ok, no) => { const r = indexedDB.open('pressforge', 1); r.onupgradeneeded = () => r.result.createObjectStore('docs', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const tx = async (mode, fn) => { const d = await db(); try { return await new Promise((ok, no) => { const q = fn(d.transaction('docs', mode).objectStore('docs')); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }); } finally { d.close(); } };
export const recents = async () => (await tx('readonly', (s) => s.getAll())).sort((a, b) => b.time - a.time);
/** Puts another design among the recent ones on the start screen, without opening it. */
export async function keepAs(doc) { delete doc.comments; const file = await packDoc(doc, null), a = exportArea(doc.pages[0], doc), thumb = await pagePng(doc.pages[0], { scale: Math.min(1, 240 / a.w), doc }).catch(() => null); await tx('readwrite', (s) => s.put({ id: doc.id, title: doc.title, time: Date.now(), file, thumb })); }
export const forget = (id) => tx('readwrite', (s) => s.delete(id));
let timer = null, last = '';
export function autosave() {
  if (app.embed) return; clearTimeout(timer);
  timer = setTimeout(async () => {
    const snap = shared() + Object.entries(app.doc.images).map(([id, i]) => (i.media && !i.gone ? id + i.name : '')).join() + (app.doc.merge?.time ?? ''); if (snap === last) return;
    try { const doc = app.doc, file = await packDoc(), thumb = await pagePng(doc.pages[0], { scale: Math.min(1, 240 / exportArea(doc.pages[0]).w), doc }).catch(() => null); await tx('readwrite', (s) => s.put({ id: doc.id, title: doc.title, time: Date.now(), file, thumb })); last = snap; emit('autosaved'); } catch (e) { console.warn('Recovery copy failed', e); emit('autosave-failed'); }
  }, 1500);
}
export async function openRecent(r) { const { doc, original } = await unpackDoc(r.file); openDoc(doc, { original }); }
