/* Plays the slides full screen. With a second screen the audience sees the slides there and this window shows the notes.
 * SPDX-License-Identifier: AGPL-3.0-only */
import { mac } from './mac.js';
import { app, urlOf, emit } from './state.js';
import { h, icon, toast } from './dom.js';
import { renderPage } from './render.js';
import { transOf, steps, animMs } from './slides.js';
import { moves } from './settings.js';
import { fontCss } from './gfonts.js';

const desk = window.pressforgeDesktop, EASE = 'cubic-bezier(.3,.05,.2,1)';
const draw = (doc, p) => { const e = renderPage(doc, p, urlOf); e.className = 'one'; return e; };
/** A slide shown as large as its box allows. */
function small(doc, p, box) { const e = draw(doc, p), { w, h: hh } = doc.page, k = Math.min(box.w / w, box.h / hh); e.style.cssText += `;position:absolute;transform-origin:0 0;transform:scale(${k});left:${(box.w - w * k) / 2}px;top:${(box.h - hh * k) / 2}px`; return e; }

/** One place where slides play. There are two when a second screen is used. */
class Stage {
  constructor(doc, box) { this.doc = doc; this.box = box; const D = box.ownerDocument, el = (c) => { const e = D.createElement('div'); e.className = c; box.append(e); return e; }; this.frame = el('slidebox'); this.cloth = el('cloth'); this.dot = el('dot'); this.runs = []; this.fit(); (this.see = new D.defaultView.ResizeObserver(() => this.fit())).observe(box); }
  fit() { const { w, h: hh } = this.doc.page, W = this.box.clientWidth, H = this.box.clientHeight, k = Math.min(W / w, H / hh) || 1; Object.assign(this.frame.style, { width: w + 'px', height: hh + 'px', left: (W - w * k) / 2 + 'px', top: (H - hh * k) / 2 + 'px', transform: `scale(${k})` }); }
  /** Finishes whatever still moves. */
  settle() { for (const a of this.runs) try { a.finish(); } catch { a.cancel(); } this.runs = []; while (this.frame.children.length > 1) this.frame.firstChild.remove(); }
  play(e, frames, ms, delay = 0) { const a = e.animate(frames, { duration: moves() ? ms : 1, delay: moves() ? delay : 0, easing: EASE, fill: 'both' }); this.runs.push(a); return a; }
  /** Shows a slide with its first `done` steps in place. Going forward it plays the change and what comes by itself. */
  show(p, done, forward) {
    this.settle(); const old = this.frame.lastChild, e = this.box.ownerDocument.adoptNode(draw(this.doc, p)), S = steps(p), { w, h: hh } = this.doc.page; this.page = p; this.now = e; this.steps = S; this.frame.append(e);
    S.forEach((l, i) => l.forEach((o) => { if (i > done || (i === 0 && forward)) this.el(o)?.style.setProperty('visibility', 'hidden'); }));
    const t = transOf(p), away = () => { if (old?.isConnected && old !== this.frame.lastChild) old.remove(); }; let ms = 0;
    if (old && forward && t.type !== 'none') { ms = t.ms; const F = { fade: [{ opacity: 0 }, { opacity: 1 }], push: [{ transform: `translateX(${w}px)` }, { transform: 'none' }], cover: [{ transform: `translateX(${w}px)` }, { transform: 'none' }], wipe: [{ clipPath: 'inset(0 0 0 100%)' }, { clipPath: 'inset(0 0 0 0)' }], split: [{ clipPath: 'inset(0 50% 0 50%)' }, { clipPath: 'inset(0 0 0 0)' }], zoom: [{ transform: 'scale(.2)', opacity: 0 }, { transform: 'none', opacity: 1 }], circle: [{ clipPath: 'circle(0 at 50% 50%)' }, { clipPath: `circle(${Math.hypot(w, hh) / 2}px at 50% 50%)` }] }[t.type]; this.play(e, F, ms).finished.then(away, away); if (t.type === 'push') this.play(old, [{ transform: 'none' }, { transform: `translateX(${-w}px)` }], ms); } else old?.remove();
    if (forward) ms += this.bring(S[0], moves() ? ms : 0); return ms;
  }
  el(o) { return this.now.querySelector(`[data-layer] > [data-id="${CSS.escape(o.id)}"]`); }
  /** Brings things in one after another. Returns how long that takes. */
  bring(list, delay = 0) {
    for (const o of list ?? []) {
      const e = this.el(o), ms = animMs(o); if (!e) continue; e.style.removeProperty('visibility'); const base = e.style.transform && e.style.transform !== 'none' ? e.style.transform : '', mv = (x) => ({ transform: `${x} ${base}`.trim() }), end = { transform: base || 'none' }, op = getComputedStyle(e).opacity;
      this.play(e, { fade: [{ opacity: 0 }, { opacity: op }], rise: [{ opacity: 0, ...mv(`translateY(${this.doc.page.h * 0.1}px)`) }, { opacity: op, ...end }], fly: [mv(`translateX(${-o.x - o.w}px)`), end], zoom: [{ opacity: 0, transform: `${base} scale(.01)`.trim() }, { opacity: op, transform: `${base} scale(1)`.trim() }], wipe: [{ clipPath: 'inset(-5% 100% -5% -5%)' }, { clipPath: 'inset(-5% -5% -5% -5%)' }] }[o.anim.type], ms, delay); delay += ms;
    }
    return delay;
  }
  step(n) { for (const a of this.runs) try { a.finish(); } catch { /* endless */ } this.runs = []; return this.bring(this.steps[n]); }
  cover(kind, text = '') { this.cloth.className = 'cloth' + (kind ? ' on ' + kind : ''); this.cloth.textContent = text; }
  point(p) { this.dot.style.display = p ? 'block' : 'none'; if (p) { const r = this.frame.getBoundingClientRect(), b = this.box.getBoundingClientRect(); this.dot.style.left = r.left - b.left + p.x * r.width + 'px'; this.dot.style.top = r.top - b.top + p.y * r.height + 'px'; } }
  end() { this.see.disconnect(); }
}

let live = null;
export const showing = () => live;
/** Starts at a slide. notes: true shows the notes beside the slide even with one screen. */
export async function present(from = 0, { notes = false } = {}) {
  if (live || app.doc.page.infinite) return live; app.editor?.stop(); const doc = app.doc, back = document.activeElement;
  const list = doc.pages.filter((p, i) => !p.skip || i === from); if (!list.length) return toast('Every slide is left out of the show.'); let at = Math.max(0, list.indexOf(doc.pages[from])), step = 0, over = false, laser = false, typed = '', idleT = 0, autoT = 0, began = Date.now(), far = null, closed = false;
  const box = h('div', { id: 'show', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Slideshow', tabindex: '-1' }), main = h('div', { class: 'stagebox' }), at2 = h('span', { class: 'at', 'aria-live': 'polite' }), line = h('i', { class: 'line' }), next = h('div', { class: 'next' }), words = h('div', { class: 'words', tabindex: '0' }), clock = h('b', {}, '0:00'), hour = h('span');
  const b = (ic, t, run) => h('button', { type: 'button', title: t, 'aria-label': t, onclick: (e) => { e.stopPropagation(); run(); } }, typeof ic === 'string' ? icon(ic, 20) : ic), bLaser = b('star', 'Laser pointer (L)', () => ray()), bNote = b('news', 'Notes (S)', () => side()), bar = h('div', { class: 'bar' }, b('chev-left', 'Back (Left arrow)', () => go(-1)), at2, b('chev-right', 'Next (Space)', () => go(1)), b('rows-and-columns', 'All slides (G)', () => grid()), bLaser, bNote, b('close', 'End the show (Esc)', () => end()));
  let size = 20; const big = (d) => { size = Math.max(12, Math.min(44, size + d)); words.style.fontSize = size + 'px'; }; big(0);
  box.append(main, line, h('div', { class: 'top' }, clock, h('button', { type: 'button', onclick: () => { began = Date.now(); tick(); } }, 'Start the clock again'), hour, h('span', { style: 'flex:1' }), h('button', { type: 'button', onclick: () => big(-2), title: 'Smaller notes' }, 'A−'), h('button', { type: 'button', onclick: () => big(2), title: 'Larger notes' }, 'A+')), h('div', { class: 'note' }, h('h3', {}, 'Next'), next, h('h3', {}, 'Notes'), words), bar); const rest = [...document.body.children].filter((e) => !e.inert); for (const e of rest) e.inert = true; document.body.append(box); box.focus();
  const stages = [new Stage(doc, main)], tick = () => { const s = Math.floor((Date.now() - began) / 1000); clock.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; hour.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); }, ticker = setInterval(tick, 500);
  const wake = () => { box.classList.remove('idle'); clearTimeout(idleT); if (!box.classList.contains('desk') && !box.querySelector('.grid')) idleT = setTimeout(() => box.classList.add('idle'), 2200); };
  const side = (on = !box.classList.contains('desk')) => { box.classList.toggle('desk', on); bNote.classList.toggle('on', on); wake(); beside(); };
  /** What the notes view shows beside the slide. */
  const beside = () => { if (!box.classList.contains('desk')) return; const p = list[at + 1] ?? (doc.loop ? list[0] : null), { width, height } = next.getBoundingClientRect(); next.replaceChildren(p ? small(doc, p, { w: width, h: height }) : h('div', { style: 'display:grid;place-items:center;height:100%;color:#7f98a8' }, 'This is the last slide')); words.textContent = list[at].notes ?? ''; words.scrollTop = 0; };
  const info = () => { const n = steps(list[at]).length - 1; at2.textContent = `${at + 1} / ${list.length}${n ? ` · ${step}/${n}` : ''}`; line.style.width = ((at + 1) / list.length) * 100 + '%'; };
  const later = (ms) => { clearTimeout(autoT); const p = list[at]; if (p.auto > 0 && !over) autoT = setTimeout(() => go(1), Math.max(p.auto * 1000, ms)); };
  const turn = (i, done, forward) => { at = i; step = done; over = false; let ms = 0; for (const s of stages) { s.cover(''); ms = s.show(list[i], done, forward); } info(); beside(); later(ms); };
  function go(d) {
    if (box.querySelector('.grid')) return; if (stages[0].cloth.classList.contains('on') && !over) return shade(''); const last = steps(list[at]).length - 1;
    if (d > 0) { if (over) return end(); if (step < last) { step++; let ms = 0; for (const s of stages) ms = s.step(step); info(); return later(ms); } if (at + 1 < list.length) return turn(at + 1, 0, true); if (doc.loop) return turn(0, 0, true); over = true; clearTimeout(autoT); for (const s of stages) s.cover('black', 'End of the show. Click to close.'); return; }
    if (over) return turn(at, last, false); if (step > 0) return turn(at, step - 1, false); if (at > 0) turn(at - 1, steps(list[at - 1]).length - 1, false);
  }
  const shade = (k) => { const same = stages[0].cloth.classList.contains(k || 'none') && !over; for (const s of stages) s.cover(same ? '' : k); };
  const ray = () => { laser = !laser; bLaser.classList.toggle('on', laser); main.style.cursor = laser ? 'none' : ''; if (!laser) for (const s of stages) s.point(null); };
  const grid = () => { const g = box.querySelector('.grid'); if (g) { g.remove(); return wake(); } const W = 260, k = doc.page.h / doc.page.w, m = h('div', { class: 'grid' }, list.map((p, i) => h('button', { type: 'button', class: i === at ? 'on' : '', onclick: (e) => { e.stopPropagation(); m.remove(); wake(); turn(i, 0, true); } }, h('div', { class: 'pic', style: `width:${W}px;height:${W * k}px` }, small(doc, p, { w: W, h: W * k })), h('small', {}, `${i + 1}`)))); box.append(m); m.children[at]?.focus(); wake(); };
  function end() { if (closed) return; closed = true; live = null; clearInterval(ticker); clearTimeout(idleT); clearTimeout(autoT); for (const s of stages) s.end(); removeEventListener('keydown', keys, true); document.removeEventListener('fullscreenchange', left); if (far && !far.closed) far.close(); navigator.keyboard?.unlock?.(); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); box.remove(); for (const e of rest) e.inert = false; const i = doc.pages.indexOf(list[at]); if (app.doc === doc && i >= 0 && !app.masterId) { app.pageIdx = i; app.sel.clear(); emit('page'); emit('select'); } back?.focus?.(); }
  const keys = (e) => {
    if (document.querySelector('dialog[open]')) return;     e.stopPropagation(); const k = e.key; if (k === 'Tab' || ((k === 'Enter' || k === ' ') && e.target.closest?.('button'))) return; if (e.ctrlKey || e.altKey || e.metaKey) return; e.preventDefault(); wake();
    if (/^\d$/.test(k)) { typed = (typed + k).slice(-4); return; } if (k === 'Enter' && typed) { const n = +typed; typed = ''; const p = doc.pages[n - 1], i = list.indexOf(p); return i >= 0 ? turn(i, 0, true) : undefined; } typed = '';
    if (k === 'Escape') return box.querySelector('.grid') ? grid() : end(); if ([' ', 'ArrowRight', 'ArrowDown', 'PageDown', 'Enter', 'n', 'N'].includes(k)) return go(1); if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace', 'p', 'P'].includes(k)) return go(-1); if (k === 'Home') return turn(0, 0, false); if (k === 'End') return turn(list.length - 1, 0, false);
    if (/^[b.]$/i.test(k)) return shade('black'); if (/^[w,]$/i.test(k)) return shade('white'); if (/^g$/i.test(k)) return grid(); if (/^s$/i.test(k)) return side(); if (/^l$/i.test(k)) return ray();
  };
  let since = Infinity; // A Mac takes a moment to leave full screen. A show started meanwhile is put out of it once, and asks again.
  const left = () => { if (document.fullscreenElement || far) return; if (mac && performance.now() - since < 1500) { since = -Infinity; setTimeout(() => { if (!closed) box.requestFullscreen().catch(() => {}); }, 700); return; } if (box.querySelector('.grid')) grid(); else end(); };
  addEventListener('keydown', keys, true); box.addEventListener('pointermove', (e) => { wake(); if (laser) { const r = stages[0].frame.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height, on = x >= 0 && x <= 1 && y >= 0 && y <= 1; for (const s of stages) s.point(on ? { x, y } : null); } });
  main.addEventListener('click', (e) => { if (e.target.closest('a[href]')) return; go(1); }); main.addEventListener('contextmenu', (e) => { e.preventDefault(); go(-1); }); let wheel = 0; main.addEventListener('wheel', (e) => { if (Date.now() - wheel < 260 || Math.abs(e.deltaY) < 8) return; wheel = Date.now(); go(e.deltaY > 0 ? 1 : -1); }, { passive: true });
  live = { go, end, turn, side, grid, state: () => ({ at, step, over, screens: stages.length, notes: box.classList.contains('desk') }) };
  const two = !notes && desk?.screens && (await desk.screens().catch(() => 1)) > 1;
  if (closed) return null; if (two) { far = window.open(new URL('../show.html', import.meta.url).href, 'pf-show', 'popup'); if (far) { await new Promise((ok) => { const t = setInterval(() => { if (far.closed || (far.document.readyState === 'complete' && far.document.body?.classList.contains('screen'))) { clearInterval(t); ok(); } }, 30); setTimeout(() => { clearInterval(t); ok(); }, 4000); }); if (!far.closed && !closed && far.document.body?.classList.contains('screen')) { const st = far.document.createElement('style'); st.textContent = await fontCss(doc).catch(() => ''); far.document.head.append(st); const o = far.document.createElement('div'); o.className = 'stagebox'; far.document.body.replaceChildren(o); stages.push(new Stage(doc, o)); far.addEventListener('keydown', keys, true); far.addEventListener('click', () => go(1)); far.addEventListener('pagehide', () => { if (!closed) end(); }); } else { far.close(); far = null; } } }
  if (closed) return null; if (far || notes) side(true); if (!far && !notes) { await box.requestFullscreen?.().then(() => { since = performance.now(); document.addEventListener('fullscreenchange', left); return navigator.keyboard?.lock?.(['Escape']); }).catch(() => {}); }
  wake(); turn(at, 0, true); return live;
}
