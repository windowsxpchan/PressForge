/* In-place text editing. The browser types; the model decides structure and style. SPDX-License-Identifier: AGPL-3.0-only */
import { keeping } from './relate.js';
import { app, emit, commit, page, find, framesOf } from './state.js';
import { renderParas, partOf, cutPara, textHeight, holesFor, addHoles } from './render.js';
import { clone } from './model.js';
import { proof } from './inks.js';

const lenOf = (p) => p.runs.reduce((n, r) => n + r.t.length, 0);
const styleKey = ({ t, ...s }) => JSON.stringify(s);
export function tidyRuns(p) { const out = []; for (const r of p.runs) { const l = out.at(-1); if (l && styleKey(l) === styleKey(r)) l.t += r.t; else if (r.t || p.runs.length === 1) out.push(r); } p.runs = out.length ? out : [{ ...p.runs[0], t: '' }]; return p; }
const join = (a, b) => tidyRuns({ ...a, runs: [...a.runs.filter((r) => r.t), ...b.runs].map((r) => ({ ...r })) });

/** Height an auto-growing text box needs for its text. */
export function growText(doc, o) { if (!o.auto || o.frame !== undefined || o.columns > 1 || !doc.stories[o.story]) return; const i = o.inset; o.h = Math.max(8, Math.ceil((textHeight(doc.stories[o.story].paras, Math.max(4, o.w - i[0] - i[2])) + i[1] + i[3]) * 10) / 10); }

export class TextEditor {
  constructor(id, cell, el) {
    this.id = id; this.cell = cell; this.o = find(id).o;
    this.host = cell !== null ? el.querySelector(`[data-cell="${cell}"]`) : el.querySelector('[data-body]');
    if (cell === null) this.host.parentElement.style.overflow = 'visible';
    if (cell !== null) this.paras = this.o.cells[cell].paras;
    else {
      const frames = framesOf(app.doc, this.o.story), parts = frames.map((f) => partOf(app.doc, f)), i = frames.findIndex((f) => f.id === id);
      this.linked = this.o.frame !== undefined && frames.length > 1; this.paras = this.linked ? clone(parts[i]) : app.doc.stories[this.o.story].paras;
      if (this.linked) { this.parts = parts.map((p) => clone(p)); this.index = i; this.cont = this.paras[0]?.cont; }
    }
    if (!this.paras.length) this.paras = [{ align: 'left', runs: [{ ...(app.doc.stories[this.o.story]?.paras.at(-1)?.runs.at(-1) ?? { font: 'Segoe UI', size: 12, color: '#000000' }), t: '' }] }];
    const e = this.host; e.contentEditable = 'true'; e.spellcheck = app.prefs?.spell !== false; e.style.outline = 'none'; e.style.cursor = 'text'; e.style.minHeight = '1em'; e.style.userSelect = 'text';
    this.ac = new AbortController(); const at = (n, f) => e.addEventListener(n, f.bind(this), { signal: this.ac.signal });
    at('input', () => { if (!this.composing) this.read(); }); at('compositionstart', () => { this.composing = true; }); at('compositionend', () => { this.composing = false; this.read(); });
    at('beforeinput', this.before); at('paste', this.paste); at('keydown', this.key); at('drop', (ev) => ev.preventDefault());
    document.addEventListener('selectionchange', () => { if (this.host.contains(getSelection().anchorNode)) { this.last = this.range(); emit('caret'); } }, { signal: this.ac.signal });
    this.draw(); e.focus();
  }
  draw(sel) {
    this.host.textContent = ''; if (this.cell === null) { const i = this.o.inset; addHoles(this.host, holesFor(app.doc, this.o), this.o.w - i[0] - i[2], this.o.h - i[1] - i[3]); }
    proof(() => renderParas(this.paras, this.host, { edit: true })); if (sel) this.setRange(sel);
  }
  divs() { return [...this.host.children].filter((d) => !d.dataset.skip); }
  pos(node, off) {
    if (node === this.host) { const d = this.host.childNodes[Math.min(off, this.host.childNodes.length - 1)], ds = this.divs(), i = Math.max(0, ds.indexOf(d)); return off >= this.host.childNodes.length ? { p: ds.length - 1, c: lenOf(this.paras[ds.length - 1] ?? { runs: [] }) } : { p: i, c: 0 }; }
    const divs = this.divs(), i = divs.findIndex((d) => d.contains(node)); if (i < 0) return { p: 0, c: 0 };
    const r = document.createRange(); r.setStart(divs[i], 0); r.setEnd(node, off); let c = r.toString().length;
    divs[i].querySelectorAll('[data-skip]').forEach((s) => { if (r.comparePoint(s, 0) <= 0) c -= s.textContent.length; }); return { p: i, c: Math.max(0, c) };
  }
  range() { const s = getSelection(); if (!s.rangeCount || !this.host.contains(s.anchorNode)) return this.last ?? { a: { p: 0, c: 0 }, b: { p: 0, c: 0 } }; const r = s.getRangeAt(0); return { a: this.pos(r.startContainer, r.startOffset), b: this.pos(r.endContainer, r.endOffset) }; }
  setRange({ a, b }) {
    const at = ({ p, c }) => { const d = this.divs()[Math.min(p, this.divs().length - 1)], w = document.createTreeWalker(d, NodeFilter.SHOW_TEXT, (n) => (n.parentElement.closest('[data-skip]') ? 2 : 1)); let last = null; while (w.nextNode()) { last = w.currentNode; if (c <= last.length) return [last, c]; c -= last.length; } if (last) return [last, last.length]; return [d.querySelector('[data-r]') ?? d, 0]; };
    const s = getSelection(), r = document.createRange(); r.setStart(...at(a)); r.setEnd(...at(b)); s.removeAllRanges(); s.addRange(r); this.last = { a, b };
  }
  selectAll() { this.host.focus(); this.setRange({ a: { p: 0, c: 0 }, b: { p: this.paras.length - 1, c: lenOf(this.paras.at(-1)) } }); }
  /** Rebuilds the model from what the browser left behind. */
  read() {
    const out = []; let lastP = this.paras[0], lastR = this.paras[0].runs[0], odd = false;
    const kids = [...this.host.childNodes].filter((n) => !(n.dataset?.skip));
    for (const d of kids.length ? kids : [null]) {
      const p = d?.dataset?.p ? JSON.parse(d.dataset.p) : (odd = true, (({ runs, ...x }) => x)(lastP)), runs = [];
      if (d) { const w = document.createTreeWalker(d, NodeFilter.SHOW_TEXT, (n) => (n.parentElement.closest('[data-skip]') ? 2 : 1)); if (d.nodeType === 3) runs.push({ ...lastR, t: d.data }); else while (w.nextNode()) { const s = w.currentNode.parentElement.closest('[data-r]'); if (!s) odd = true; const st = s ? JSON.parse(s.dataset.r) : (({ t, ...x }) => x)(lastR); runs.push({ ...st, t: w.currentNode.data }); lastR = st; } }
      if (!runs.length) { const s = d?.querySelector?.('[data-r]'); runs.push({ ...(s ? JSON.parse(s.dataset.r) : (({ t, ...x }) => x)(lastR)), t: '' }); if (!s) odd = true; }
      out.push(tidyRuns({ ...p, runs })); lastP = p;
    }
    const sel = odd ? this.range() : null; this.paras.splice(0, this.paras.length, ...out); this.store(); if (odd) this.draw(sel);
  }
  store() {
    if (this.cell === null) {
      if (this.linked) { this.parts[this.index] = this.paras; const all = []; this.parts.forEach((part, k) => part.forEach((p, i) => { const { cont, ...q } = p; if (k && !i && this.wasCont(k) && all.length) all.push(join(all.pop(), q)); else all.push(tidyRuns({ ...clone(q) })); })); app.doc.stories[this.o.story].paras = all; } else { app.doc.stories[this.o.story].paras = this.paras; growText(app.doc, this.o); }
    }
    emit('typing', this);
  }
  wasCont(k) { return k === this.index ? this.cont : this.parts[k][0]?.cont; }
  replace(a, b, ins) {
    const [head] = cutPara(this.paras[a.p], a.c), [, tail] = cutPara(this.paras[b.p], b.c); let mid;
    if (ins.length === 1) mid = [tidyRuns({ ...head, runs: [...head.runs, ...ins[0].runs, ...tail.runs] })];
    else mid = [tidyRuns({ ...head, runs: [...head.runs, ...ins[0].runs] }), ...ins.slice(1, -1).map(tidyRuns), tidyRuns({ ...ins.at(-1), runs: [...ins.at(-1).runs, ...tail.runs] })];
    this.paras.splice(a.p, b.p - a.p + 1, ...mid); const l = ins.length - 1, c = (l ? 0 : a.c) + lenOf(ins[l]); this.store(); this.draw({ a: { p: a.p + l, c }, b: { p: a.p + l, c } });
  }
  insert(text) { const { a, b } = this.range(), p = this.paras[a.p], { t, ...st } = this.styleAt(a), { runs, dropLines, ...pp } = p; this.replace(a, b, text.replace(/\r\n?/g, '\n').split('\n').map((x) => ({ ...clone(pp), runs: [{ ...st, t: x }] }))); }
  styleAt({ p, c }) { let n = c; for (const r of this.paras[p]?.runs ?? []) { if (n <= r.t.length) return r; n -= r.t.length; } return this.paras[p]?.runs.at(-1) ?? this.paras[0].runs[0]; }
  before(e) {
    if (e.inputType === 'insertParagraph') { e.preventDefault(); const { a, b } = this.range(), p = this.paras[a.p]; if (p.list && !lenOf(p)) { delete p.list; delete p.left; delete p.first; this.store(); this.draw({ a, b: a }); } else this.insert('\n'); }
    else if (e.inputType === 'insertLineBreak') { e.preventDefault(); const { a, b } = this.range(), { t, ...st } = this.styleAt(a); this.replace(a, b, [{ runs: [{ ...st, t: '\n' }] }]); }
    else if (e.inputType === 'deleteContentBackward') { const { a, b } = this.range(); if (a.p === b.p && !a.c && !b.c && this.paras[a.p].list) { e.preventDefault(); delete this.paras[a.p].list; this.store(); this.draw({ a, b }); } }
    else if (/^(format|history)/.test(e.inputType)) e.preventDefault();
  }
  paste(e) { e.preventDefault(); const t = e.clipboardData.getData('text/plain'); if (t) this.insert(t.replace(/\r\n?/g, '\n').replace(/\n$/, '')); }
  key(e) { if (e.key === 'Escape') { e.stopPropagation(); this.stop(); } else if (e.key === 'Tab') { e.preventDefault(); this.insert('\t'); } else if (!(e.ctrlKey || e.metaKey)) e.stopPropagation(); }
  /** fn(run) changes the selected characters; with only a caret, the word around it. */
  runs(fn) {
    let { a, b } = this.range(); const keep = { a, b };
    if (a.p === b.p && a.c === b.c) { const t = this.paras[a.p].runs.map((r) => r.t).join(''); let l = a.c, r = a.c; while (l > 0 && /\S/.test(t[l - 1])) l--; while (r < t.length && /\S/.test(t[r])) r++; if (l === r) { l = 0; r = t.length; } a = { p: a.p, c: l }; b = { p: b.p, c: r }; }
    for (let i = a.p; i <= b.p; i++) { const p = this.paras[i], from = i === a.p ? a.c : 0, to = i === b.p ? b.c : lenOf(p), [x, rest] = cutPara(p, from), [m, y] = cutPara(rest, to - from); m.runs = m.runs.map((r) => { const c = { ...r }; fn(c); return c; }); p.runs = tidyRuns({ runs: [...(from ? x.runs : []), ...m.runs, ...(to < lenOf(p) ? y.runs : [])] }).runs; }
    this.store(); this.draw(keep);
  }
  eachPara(fn) { const { a, b } = this.range(); for (let i = a.p; i <= b.p; i++) fn(this.paras[i]); this.store(); this.draw({ a, b }); }
  stop() { if (this.dead) return; this.dead = true; this.ac.abort(); app.editor = null; this.host.blur?.(); getSelection().removeAllRanges(); commit(); emit('edited'); }
}

// ---- formatting for whole objects or the text being edited ------------------------------------
function* targets(objs) { for (const o of objs) { if (o.children) yield* targets(o.children); else if (o.story && app.doc.stories[o.story]) yield { o, paras: app.doc.stories[o.story].paras }; else if (o.cells) for (const c of o.cells) yield { o, paras: c.paras }; } }
export function formatRuns(objs, fn) { if (app.editor) return app.editor.runs(fn); keeping(objs, () => { for (const { o, paras } of targets(objs)) { paras.forEach((p) => p.runs.forEach(fn)); if (o.story) growText(app.doc, o); } }); commit(); emit('redraw'); }
export function formatParas(objs, fn) { if (app.editor) return app.editor.eachPara(fn); keeping(objs, () => { for (const { o, paras } of targets(objs)) { paras.forEach(fn); if (o.story) growText(app.doc, o); } }); commit(); emit('redraw'); }
/** Style at the caret, or of the first text in the selection. */
export function currentStyle(objs) { if (app.editor) { const { a, b } = app.editor.range(), c = a.p === b.p && a.c === b.c ? a : { p: a.p, c: a.c + 1 }; return { run: app.editor.styleAt(c), para: app.editor.paras[a.p] ?? app.editor.paras[0] }; } const t = targets(objs).next().value; return t ? { run: t.paras[0].runs[0], para: t.paras[0] } : null; }
export { page };
