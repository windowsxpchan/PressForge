/* Looks through every text of a design and changes parts of it without losing their style. SPDX-License-Identifier: AGPL-3.0-only */
import { walk, stripPub } from './model.js';
import { cutPara } from './render.js';
const key = ({ t, ...s }) => JSON.stringify(s), esc = (s) => s.replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&');
export const textOf = (p) => p.runs.map((r) => r.t).join('');
/** Puts `text` in place of characters a to b of a paragraph. It takes the style of the first character it replaces. */
export function swap(p, a, b, text) {
  const [head, rest] = cutPara(p, a), [mid, tail] = cutPara(rest, b - a), { t, ...st } = mid.runs.find((r) => r.t) ?? mid.runs[0], runs = [];
  for (const r of [...head.runs, { ...st, t: text }, ...tail.runs]) { const l = runs.at(-1); if (l && key(l) === key(r)) l.t += r.t; else if (r.t) runs.push({ ...r }); } p.runs = runs.length ? runs : [{ ...st, t: '' }]; return p;
}
/** With `wild`, ? stands for one character and * for any number of them: inside a search up to the next part, at its end for the rest of the word. \\ before one finds the sign itself. */
export const expand = (text, caps) => (caps ? text.replace(/\\([1-9\\])/g, (m, d) => (d === '\\' ? '\\' : caps[d - 1] ?? '')) : text);
/** Straight quotes also find curly ones, and a space also finds one that does not break. */
export function finder(q, { exact = false, word = false, wild = false } = {}) {
  if (!q) return null; const say = (s) => esc(s).replace(/ /g, '[ \\u00a0]').replace(/['\u2018\u2019]/g, "['\\u2018\\u2019]").replace(/["\u201c\u201d]/g, '["\\u201c\\u201d]'); let body;
  if (wild) { const l = q.match(/\\[\\*?]|\*+|\?|[^\\*?]+|\\/g), joker = (s) => s[0] === '*' || s === '?'; if (l.every(joker)) return null; body = l.map((s, i) => (s === '?' ? '([^\\n])' : s[0] === '*' ? (i && i < l.length - 1 ? '([^\\n]*?)' : "([\\p{L}\\p{N}_'\u2019-]*)") : say(s.replace(/^\\(?=[\\*?])/, '')))).join(''); } else body = say(q);
  return new RegExp(word ? `(?<![\\p{L}\\p{N}_])${body}(?![\\p{L}\\p{N}_])` : body, exact ? 'gu' : 'giu');
}
/** Things that can be seen, with a note of what is locked, on its own or through its group. */
function* seenIn(objects, locked = false) { for (const o of objects) if (!o.hidden) { const l = locked || !!o.locked; yield [o, l]; if (o.children) yield* seenIn(o.children, l); } }
/** Every piece of text, page by page and then master by master. A text that runs through several boxes comes once. */
export function* texts(doc) {
  const seen = new Set();
  for (const [kind, list] of [['page', doc.pages], ['master', doc.masters]]) for (const [n, pg] of list.entries()) {
    const at0 = { kind, n, pg };
    for (const [o, locked] of seenIn(pg.objects)) {
      const at = { ...at0, locked }; if (o.story && doc.stories[o.story] && !seen.has(o.story)) { seen.add(o.story); yield { ...at, o, paras: doc.stories[o.story].paras }; }
      if (o.cells) for (const [cell, c] of o.cells.entries()) yield { ...at, o, cell, paras: c.paras }; if (o.type === 'wordart' && o.wordArt?.text) yield { ...at, o, art: true, whole: o.wordArt.text };
    }
    if (pg.notes) yield { ...at0, notes: true, whole: pg.notes };
  }
}
export function findAll(doc, q, opts) {
  const re = finder(q, opts), out = []; if (!re) return out;
  for (const t of texts(doc)) (t.paras ? t.paras.map(textOf) : [t.whole]).forEach((s, p) => { for (const m of s.matchAll(re)) if (m[0]) out.push({ ...t, p, a: m.index, b: m.index + m[0].length, ...(opts?.wild && { caps: m.slice(1) }) }); }); return out;
}
/** Replaces the given finds, last one first so the places before stay right. Finds in locked things are left alone. */
export function replaceAll(finds, text) {
  const done = finds.filter((f) => !f.locked); for (const f of [...done].reverse()) if (f.paras) swap(f.paras[f.p], f.a, f.b, expand(text, f.caps)); else { const s = f.art ? f.o.wordArt.text : f.pg.notes, v = s.slice(0, f.a) + expand(text, f.caps) + s.slice(f.b); if (f.art) { if (v.trim()) f.o.wordArt.text = v; } else f.pg.notes = v; } return done;
}

// ---- lists for mail merge ----------------------------------------------------------------------
export const FIELD = /\u00ab([^\u00ab\u00bb\n]{1,80})\u00bb|\{\{([^{}\n]{1,80})\}\}/g;
export const MAX_ROWS = 5000;
const norm = (s) => String(s).trim().replace(/\s+/g, ' ').toLowerCase();
/** Picture boxes that get their picture from a column of the list. */
export function pictureBoxes(doc) { const out = []; for (const pg of [...doc.pages, ...doc.masters]) for (const [o] of seenIn(pg.objects)) if (o.type === 'image' && o.field) out.push(o); return out; }
const fileOf = (v) => norm(String(v).split(/[\\/]/).pop().replace(/[?#].*$/, '')), stem = (s) => s.replace(/\.(png|jpe?g|jfif|gif|webp|bmp|svg|avif|ico|tiff?|heic)$/, '');
/** Looks up pictures of the design by file name, with or without the folder and the ending: name => id. */
export function pictureFinder(images) { const full = new Map(), short = new Map(); for (const [id, im] of Object.entries(images ?? {})) if (im.name && !im.hidden && !im.gone) { const n = fileOf(im.name); if (!full.has(n)) full.set(n, id); if (!short.has(stem(n))) short.set(stem(n), id); } return (v) => { const n = fileOf(v); return n ? full.get(n) ?? short.get(n) ?? short.get(stem(n)) ?? null : null; }; }
/** Pictures the list names that the design does not have: [{n, name}]. */
export function missingPictures(doc, list) { const get = pictureFinder(doc.images), cols = [...new Set(pictureBoxes(doc).map((o) => list.fields.findIndex((f) => norm(f) === norm(o.field))))].filter((c) => c >= 0), out = []; for (const n of entries(list)) for (const c of cols) { const v = list.rows[n][c]; if (v && !get(v)) out.push({ n, name: v }); } return out; }
/** Trims the sides that stick out, so a picture fills a box without being stretched: [top, bottom, left, right]. */
export function trim(im, b) { const a = im.w / im.h, c = b.w / b.h, over = a > c ? (1 - c / a) / 2 : (1 - a / c) / 2; return !(over >= 0.002) ? null : a > c ? [0, 0, over, over] : [over, over, 0, 0]; }
/** Every place outside the notes that names a field: [{name}]. */
export function fieldsUsed(doc) { const s = new Set(); for (const t of texts(doc)) if (!t.notes) for (const l of t.paras ? t.paras.map(textOf) : [t.whole]) for (const m of l.matchAll(FIELD)) s.add((m[1] ?? m[2]).trim()); for (const o of pictureBoxes(doc)) s.add(o.field); return [...s]; }
export const hasField = (list, name) => list.fields.some((f) => norm(f) === norm(name));
export function decode(u8) {
  if (u8[0] === 0xff && u8[1] === 0xfe) return new TextDecoder('utf-16le').decode(u8); if (u8[0] === 0xfe && u8[1] === 0xff) return new TextDecoder('utf-16be').decode(u8);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(u8); } catch { return new TextDecoder('windows-1252').decode(u8); }
}
/** Text with commas, semicolons, tabs or bars between the columns, and quotes where needed. */
export function parseCsv(text) {
  text = text.replace(/^\ufeff/, ''); let sep = null; const said = text.match(/^sep=(.)\r?\n/i); if (said) { sep = said[1]; text = text.slice(said[0].length); }
  if (!sep) { const n = { ',': 0, ';': 0, '\t': 0, '|': 0 }; let q = false; for (const c of text) { if (c === '"') q = !q; else if (!q && c === '\n' && Object.values(n).some(Boolean)) break; else if (!q && c in n) n[c]++; } sep = Object.entries(n).sort((a, b) => b[1] - a[1])[0][0]; }
  const rows = [[]]; let v = '', q = false, was = false; const end = () => { rows.at(-1).push(v); v = ''; was = false; };
  for (let i = 0; i < text.length; i++) { const c = text[i]; if (q) { if (c !== '"') v += c; else if (text[i + 1] === '"') { v += '"'; i++; } else q = false; } else if (c === '"' && !v && !was) q = was = true; else if (c === sep) end(); else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; end(); rows.push([]); } else v += c; }
  end(); return rows;
}
/** First row: the names of the columns. Empty rows and columns go away. */
export function makeList(name, rows) {
  rows = rows.map((r) => r.map((v) => String(v ?? '').replace(/\r\n?/g, '\n').trim())).filter((r) => r.some(Boolean)); if (!rows.length) throw new Error('That list is empty.');
  const width = Math.max(...rows.map((r) => r.length)), keep = [...Array(width).keys()].filter((c) => rows.some((r) => r[c])).slice(0, 100), seen = new Set(), [top, ...rest] = rows.map((r) => keep.map((c) => r[c] ?? ''));
  const fields = top.map((f, i) => { f = f.replace(/[\u00ab\u00bb{}\n]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) || `Column ${i + 1}`; let n = 1, v = f; while (seen.has(norm(v))) v = `${f} ${++n}`; seen.add(norm(v)); return v; });
  if (!rest.length) throw new Error('That list has only one row. The first row must name the columns, with one entry in each row below it.'); if (rest.length > MAX_ROWS) throw new Error(`That list has ${rest.length.toLocaleString()} entries. PressForge takes up to ${MAX_ROWS.toLocaleString()} at once.`);
  return { name, time: Date.now(), fields, rows: rest, off: [] };
}
export const entries = (list) => list.rows.map((_, i) => i).filter((i) => !list.off.includes(i));

/** The design once for each given row, with the fields filled in. Row numbers count from 0. With `keep`, ids stay the same (one row only). */
export function fillIn(doc, list, rows, { keep = false } = {}) {
  const { images, revisions, merge, ...rest } = doc, col = new Map(list.fields.map((f, i) => [norm(f), i])), out = { ...rest, images, revisions: [], pages: [], masters: [], stories: {} }, touched = [], pic = pictureFinder(images), J = JSON.stringify, twin = (x) => JSON.parse(J(x));
  const inMaster = doc.masters.filter((m) => [...fieldsUsed({ ...doc, pages: [m], masters: [] })].length).map((m) => m.id); if (!keep) for (const m of doc.masters) if (!inMaster.includes(m.id)) out.masters.push(twin(m)); if (!keep) for (const m of out.masters) for (const o of walk(m.objects)) if (o.story) out.stories[o.story] = twin(doc.stories[o.story] ?? { paras: [] });
  rows.forEach((n) => {
    const row = list.rows[n], tag = keep ? '' : '.' + n, val = (whole, a, b) => { const i = col.get(norm(a ?? b)); return i === undefined ? whole : row[i] ?? ''; };
    const fill = (paras) => { let hit = false; for (let i = paras.length - 1; i >= 0; i--) { const p = paras[i], found = [...textOf(p).matchAll(FIELD)].filter((m) => col.has(norm(m[1] ?? m[2]))); if (!found.length) continue; hit = true; for (const m of found.reverse()) swap(p, m.index, m.index + m[0].length, val(m[0], m[1], m[2])); if (!textOf(p).trim() && paras.length > 1) paras.splice(i, 1); } return hit; };
    const copy = (pg) => { const c = twin(pg); c.id += tag; if (inMaster.includes(c.master)) c.master += tag; if (!keep) delete c.pub; for (const o of walk(c.objects)) { o.id += tag; if (!keep) delete o.pub; if (o.type === 'image' && o.field && col.has(norm(o.field))) { const id = pic(row[col.get(norm(o.field))] ?? ''), im = images?.[id], c2 = im?.w && trim(im, o); for (const k of ['crop', 'fit', 'uncut', 'cutfx', 'recol', 'alt']) delete o[k]; if (im) { o.img = id; if (c2) o.crop = c2; } else if (keep) o.img = ''; else o.hidden = true; if (!keep) delete o.field; } const old = o.story; if (old) { o.story = old + tag; if (!out.stories[o.story]) { const s = twin(doc.stories[old] ?? { paras: [] }); if (!keep) { delete s.pub; stripPub(s.paras); } out.stories[o.story] = s; if (fill(s.paras)) touched.push({ o, n }); } } o.cells?.forEach((x) => { if (!keep) stripPub(x.paras); fill(x.paras); }); if (o.type === 'wordart' && o.wordArt?.text) o.wordArt.text = o.wordArt.text.replace(FIELD, val) || ' '; } return c; };
    for (const m of doc.masters) if (keep || inMaster.includes(m.id)) out.masters.push(copy(m)); for (const p of doc.pages) out.pages.push(copy(p));
  });
  return { doc: out, touched };
}
