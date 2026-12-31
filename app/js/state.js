/* Shared editor state: current document, selection, undo history and revisions. SPDX-License-Identifier: AGPL-3.0-only */
import { walk, uid, clone, framesOf } from './model.js';
import { renumber } from './slides.js';
import { merge } from './merge.js';

export const app = { doc: null, pageIdx: 0, masterId: null, sel: new Set(), view: { x: 0, y: 0, z: 1 }, original: null, handle: null, editor: null, embed: false, cropping: null, savedAt: null, dirty: false, showGuides: true, entry: null };
const subs = {};
export const on = (n, f) => { (subs[n] ??= []).push(f); };
export const emit = (n, ...a) => subs[n]?.forEach((f) => f(...a));

export const page = () => (app.masterId && app.doc.masters.find((m) => m.id === app.masterId)) || app.doc.pages[app.pageIdx];
/** {o, list, path}: path holds the groups around the object, outermost first. */
export function find(id, list = page().objects, path = []) {
  for (const o of list) { if (o.id === id) return { o, list, path }; if (o.children) { const r = find(id, o.children, [...path, o]); if (r) return r; } }
  return null;
}
export const selected = () => [...app.sel].map((id) => find(id)?.o).filter(Boolean);
export function select(ids, add = false) { if (!add) app.sel.clear(); for (const i of [].concat(ids)) add && app.sel.has(i) ? app.sel.delete(i) : app.sel.add(i); app.cropping = null; emit('select'); }

// ---- images ----------------------------------------------------------------------------------
const urls = new Map();
export function urlOf(id) { const im = app.doc?.images[id]; if (!im) return null; let u = urls.get(im); if (!u) urls.set(im, (u = URL.createObjectURL(new Blob([im.data], { type: im.mime })))); return u; }
export function addImage(data, mime, extra = {}) { const id = uid('im'); app.doc.images[id] = { mime, data, ...extra }; return id; }

/** Notes a change that undo does not cover, such as a new picture in the gallery. */
export function touched() { app.dirty = true; emit('change'); }

// ---- undo ------------------------------------------------------------------------------------
let stack = [], at = -1;
/** Pictures, revisions, comments and the mail merge list live outside snapshots, so undo stays small and can never lose them. */
export const snapshot = () => JSON.stringify({ ...app.doc, images: undefined, revisions: undefined, merge: undefined, comments: undefined });
/** What people who share a design have in common: the same, with the comments. */
export const shared = () => JSON.stringify({ ...app.doc, images: undefined, revisions: undefined, merge: undefined });
export function restore(json) { become(JSON.parse(json)); settle(); }
/** The design stays the same object, because a save or a visit to Nextcloud that is under way holds on to it. */
function become(next) { const doc = app.doc; for (const k of Object.keys(doc)) if (!(k in next) && !['images', 'revisions', 'id', 'merge', 'comments'].includes(k)) delete doc[k]; const { images, revisions, id } = doc; Object.assign(doc, next, { images, revisions, id }); }
function settle() { app.pageIdx = Math.min(app.pageIdx, app.doc.pages.length - 1); if (app.masterId && !app.doc.masters.some((m) => m.id === app.masterId)) app.masterId = null; for (const id of app.sel) if (!find(id)) app.sel.delete(id); }
export function resetHistory() { stack = [snapshot()]; at = 0; }
export function commit() {
  if (app.doc.slides && !app.editor) renumber(app.doc);
  const s = snapshot(); if (s === stack[at]) return false;
  stack = stack.slice(0, at + 1); stack.push(s); if (stack.length > 150) stack.shift(); at = stack.length - 1;
  app.dirty = true; autoRevision(); emit('change'); return true;
}
/** Takes in a newer version made by someone else. `base` is the version both started from. Undo keeps working on one's own changes only. */
export function takeIn(base, theirs) {
  const { images = {}, revisions = [], merge: list, ...rest } = theirs, B = JSON.parse(base), mine = JSON.parse(shared()), clean = (d) => JSON.stringify({ ...d, images: undefined, revisions: undefined, merge: undefined }), T = JSON.parse(clean({ ...rest, id: mine.id })), both = merge(B, mine, T), { comments, ...next } = both, was = app.doc;
  const pics = { ...images, ...was.images }, seen = new Set(was.revisions.map((r) => r.id)), revs = [...was.revisions, ...revisions.filter((r) => !seen.has(r.id))].sort((a, b) => a.time - b.time), autos = revs.filter((r) => r.auto), drop = new Set(autos.slice(0, Math.max(0, autos.length - KEEP_AUTO)));
  const here = page().id; stack = [...stack.slice(0, at).slice(-40).map((s) => JSON.stringify({ ...merge(B, JSON.parse(s), T), comments: undefined })), JSON.stringify(next)]; at = stack.length - 1;
  if (list?.time > (was.merge?.time ?? 0)) was.merge = list; was.images = pics; was.revisions = revs.filter((r) => !drop.has(r)); become(JSON.parse(JSON.stringify(next))); if (comments) was.comments = JSON.parse(JSON.stringify(comments));
  const i = app.doc.pages.findIndex((p) => p.id === here); if (i >= 0) app.pageIdx = i; settle(); app.dirty = clean(both) !== clean(T); const old = new Map(mine.pages.flatMap((p) => p.objects).map((o) => [o.id, JSON.stringify([o, mine.stories[o.story]])]));
  return { base: JSON.stringify(T), ids: page().objects.filter((o) => old.get(o.id) !== JSON.stringify([o, app.doc.stories[o.story]])).map((o) => o.id) };
}
export const canUndo = () => at > 0, canRedo = () => at < stack.length - 1;
export function undo(d = -1) { app.editor?.stop(); const n = at + d; if (n < 0 || n >= stack.length) return; at = n; restore(stack[at]); app.dirty = true; emit('change'); emit('select'); }

// ---- revisions -------------------------------------------------------------------------------
const AUTO_EVERY = 5 * 60e3, KEEP_AUTO = 30;
export function addRevision(label, auto = false) {
  const list = app.doc.revisions, data = snapshot(), last = list.at(-1);
  if (last?.data === data) { if (!auto) { last.label = label || last.label; last.auto = false; emit('revisions'); } return last; }
  const r = { id: uid('r'), time: Date.now(), label: label || '', auto, data }; list.push(r);
  const autos = list.filter((x) => x.auto); for (const x of autos.slice(0, Math.max(0, autos.length - KEEP_AUTO))) list.splice(list.indexOf(x), 1);
  emit('revisions'); return r;
}
function autoRevision() { const last = app.doc.revisions.at(-1), every = app.prefs ? app.prefs.versions * 60e3 : AUTO_EVERY; if (every && (!last || Date.now() - last.time > every)) addRevision('', true); }
export function restoreRevision(r) { addRevision('Before going back', true); restore(r.data); commit(); emit('change'); emit('select'); }

export function openDoc(doc, { original = null, handle = null } = {}) {
  app.editor?.stop(); delete doc.by; doc.id ??= uid('d'); doc.revisions ??= []; doc.images ??= {}; doc.stories ??= {}; doc.masters ??= []; doc.guides ??= { h: [], v: [] };
  Object.assign(app, { doc, original, handle, pageIdx: 0, masterId: null, dirty: false, cropping: null, savedAt: null, entry: null }); app.sel.clear(); resetHistory(); emit('open'); emit('select');
}
/** Drops stories no object uses any more. Called when saving. */
export function tidyStories(doc) { const used = new Set([...doc.masters, ...doc.pages].flatMap((p) => [...walk(p.objects)]).map((o) => o.story)); return Object.fromEntries(Object.entries(doc.stories).filter(([k]) => used.has(k))); }
export { clone, framesOf };
