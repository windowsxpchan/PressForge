/* Choosing how things appear and how slides change, with small moving previews. Used by the toolbar, the menus and the Slides panel. SPDX-License-Identifier: AGPL-3.0-only */
import { app, page, commit, selected, emit } from './state.js';
import { h, icon, pop, closePop, toast } from './dom.js';
import { TRANS, ANIMS, transOf, animated, animMs, number } from './slides.js';
import { present } from './show.js';
import { elOf } from './canvas.js';
import { moves } from './settings.js';

export const field = (t, e) => h('label', { class: 'field' }, h('span', {}, t), e);
export const pick = (list, now, run) => h('select', { onchange: (e) => { const v = e.target.value; e.target.blur(); run(v); } }, Object.entries(list).map(([v, t]) => h('option', { value: v, selected: v === now }, t)));
export const SPEED = { 300: 'Quick', 600: 'Normal', 1200: 'Slow', 2000: 'Very slow' };
export const near = (ms) => Object.keys(SPEED).reduce((a, b) => (Math.abs(b - ms) < Math.abs(a - ms) ? b : a));
const EASE = 'cubic-bezier(.3,.05,.2,1)', WIPE = [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }];
const framesIn = (type, far, up) => ({ fade: [{ opacity: 0 }, { opacity: 1 }], rise: [{ opacity: 0, translate: `0 ${up}px` }, { translate: '0 0' }], fly: [{ translate: `${-far}px 0` }, { translate: '0 0' }], zoom: [{ opacity: 0, scale: 0.01 }, { scale: 1 }], wipe: WIPE }[type]);
const framesOver = { fade: [{ opacity: 0 }, { opacity: 1 }], push: [{ translate: '100% 0' }, { translate: '0 0' }], cover: [{ translate: '100% 0' }, { translate: '0 0' }], wipe: WIPE, split: [{ clipPath: 'inset(0 50%)' }, { clipPath: 'inset(0 0)' }], zoom: [{ opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1 }], circle: [{ clipPath: 'circle(0%)' }, { clipPath: 'circle(75%)' }] };

/** Slide items that can be animated: not the ones inside a group. */
export const animatable = () => (app.doc?.slides && !app.masterId ? selected().filter((o) => page().objects.includes(o)) : []);
export const isMoving = (p) => (p.trans && p.trans.type !== 'none') || p.objects.some((o) => ANIMS[o.anim?.type]);

/** Shows an animation once on the page. */
const taste = (o) => { const e = elOf(o.id); if (e && moves()) e.animate(framesIn(o.anim.type, o.x + o.w, 60), { duration: animMs(o), easing: EASE }); };
export function setAnim(v) {
  const top = selected().filter((o) => page().objects.includes(o)), n = animated(page()).length + 1; if (!top.length) return;
  for (const o of top) { if (v.type === 'none') delete o.anim; else o.anim = { type: 'fade', on: 'click', ms: 500, n, ...o.anim, ...v }; }
  number(animated(page())); commit(); if (v.type && v.type !== 'none') for (const o of top) taste(o);
}
export const setTrans = (v) => { const p = page(), t = transOf(p); p.trans = { type: t.type, ms: t.ms, ...v }; commit(); };
export const transForAll = () => { const p = page(), t = transOf(p); for (const q of app.doc.pages) { q.trans = { type: t.type, ms: t.ms }; if (p.auto) q.auto = p.auto; else delete q.auto; } commit(); toast('Every slide now changes like this one.', 2500); };

/** A row of choices. Each one plays when pointed at, focused or chosen. */
function tiles(list, now, label, stage, run) {
  return h('div', { class: 'moves', role: 'radiogroup', 'aria-label': label }, Object.entries(list).map(([k, name]) => {
    const [see, play] = stage(k), go = () => { if (moves() && k !== 'none') play(); };
    return h('button', { type: 'button', class: 'move' + (k === now ? ' on' : ''), role: 'radio', 'aria-checked': String(k === now), 'data-move': k, title: name, onpointerenter: go, onfocus: go, onclick: () => run(k) }, see, h('span', {}, name));
  }));
}
const SHORT = { none: 'None', fade: 'Fade in', rise: 'Rise up', fly: 'Fly in', zoom: 'Zoom in', wipe: 'Wipe in' }, OPT = { duration: 750, easing: EASE };
export const animTiles = (now, run = (type) => setAnim({ type })) => tiles(SHORT, now, 'Animation', (k) => { const b = h('i', { class: 'thing' }); return [h('div', { class: 'stage a-' + k }, b), () => b.animate(framesIn(k, 60, 26), OPT)]; }, run);
export const transTiles = (now, run = (type) => setTrans({ type })) => tiles(TRANS, now, 'Slide change', (k) => { const a = h('i', { class: 'from' }), b = h('i', { class: 'to' }); return [h('div', { class: 'stage t-' + k }, a, b), () => { b.animate(framesOver[k], OPT); if (k === 'push') a.animate([{ translate: '0 0' }, { translate: '-100% 0' }], OPT); }]; }, run);

export const animTiming = () => { const o = selected()[0]; return o?.anim && h('div', { class: 'grid2' }, field('Appears', pick({ click: 'On a click', auto: 'By itself' }, o.anim.on ?? 'click', (v) => setAnim({ on: v }))), field('Speed', pick(SPEED, near(animMs(o)), (v) => setAnim({ ms: +v })))); };

/** A small window that stays open and up to date while choices are made. */
function openPop(anchor, draw) {
  const box = h('div', { class: 'movebox' }), fill = () => { const f = document.activeElement?.dataset?.move; box.replaceChildren(...draw(again).flat().filter(Boolean)); if (f) box.querySelector(`[data-move=${f}]`)?.focus({ preventScroll: true }); }, again = (fn) => (v) => { fn(v); fill(); };
  fill(); box.addEventListener('change', () => setTimeout(fill)); return pop(anchor, box, 'movepop');
}
const foot = () => h('div', { class: 'rowbtns' }, h('button', { type: 'button', class: 'plain', onclick: () => { closePop(); present(app.pageIdx); } }, icon('play', 16), h('span', {}, 'Play this slide')), h('button', { type: 'button', class: 'plain', onclick: () => { closePop(); emit('panel', 'slides'); } }, 'Order and timing'));
export const animPop = (anchor) => openPop(anchor, (again) => { const top = animatable(); return [h('h4', {}, top.length > 1 ? `How these ${top.length} items appear` : 'How this appears'), animTiles(top[0]?.anim?.type ?? 'none', again((type) => setAnim({ type }))), animTiming(), foot()]; });
export const transPop = (anchor) => openPop(anchor, (again) => { const t = transOf(page()); return [h('h4', {}, `How slide ${app.pageIdx + 1} arrives`), transTiles(t.type, again((type) => setTrans({ type }))), t.type !== 'none' && field('Speed', pick(SPEED, near(t.ms), (v) => setTrans({ ms: +v }))), app.doc.pages.length > 1 && h('button', { type: 'button', class: 'plain wide', onclick: transForAll }, 'Use this for every slide'), foot()]; });
