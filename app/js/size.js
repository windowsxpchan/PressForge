/* Exact sizes and places, in the unit of your choice. SPDX-License-Identifier: AGPL-3.0-only */
import { app, selected, commit, emit, on } from './state.js';
import { h, icon } from './dom.js';
import { UNITS, isMade } from './model.js';
import { boxNow, setSize, setPlace, isLine } from './canvas.js';
import { lengthOf, inUnit, setUnit } from './lengths.js';

let choice = null, chosenFor = '';
const key = () => [...app.sel].join();
/** Width, height and place of what is selected. It redraws itself after every change. */
export function sizeFields() {
  const root = h('div', { class: 'sizebox' }), objs = () => selected().filter((o) => !o.locked);
  const draw = (focus) => {
    const list = objs(), b = boxNow(); if (!list.length || !b) return root.replaceChildren(h('p', { class: 'note' }, 'This is locked.')); if (chosenFor !== key()) { chosenFor = key(); choice = null; }
    const o = list[0], many = list.length > 1, line = !many && isLine(o), even = many || (choice ?? (!line && (['image', 'group', 'wordart'].includes(o.type) || isMade(o))));
    const field = (name, k, value, set, min) => {
      const go = () => { if (i.value === shown) return; const v = lengthOf(i.value); if (v === null || v < min || v > 72000) { i.value = shown; return; } set(v); commit(); emit('redraw'); emit('select'); draw(root.contains(document.activeElement) ? document.activeElement.dataset.z : null); };
      const shown = String(inUnit(value)), i = h('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', 'data-z': k, value: shown, 'aria-label': `${name} (${app.unit.n})`, onfocus: () => i.select(), onchange: go, onkeydown: (e) => {
        if (e.key === 'Enter') { e.preventDefault(); go(); } const d = { ArrowUp: 1, ArrowDown: -1 }[e.key]; if (!d) return; e.preventDefault(); const now = lengthOf(i.value) ?? value, step = (app.unit.n === 'cm' || app.unit.n === 'in' ? 0.1 : 1) * (e.shiftKey ? 10 : 1); i.value = String(inUnit(Math.max(min, now + d * step * app.unit.k))); go(); } });
      return h('label', { class: 'field' }, h('span', {}, name), i);
    };
    root.replaceChildren(
      h('div', { class: 'sizehead' }, h('h4', {}, 'Size and place'), h('select', { 'aria-label': 'Unit', 'data-z': 'unit', onchange: (e) => { setUnit(e.target.value); emit('redraw'); emit('view'); emit('prefs'); draw('unit'); } }, Object.keys(UNITS).map((u) => h('option', { value: u, selected: u === app.unit.n }, u)))),
      h('div', { class: 'grid2' }, field('Width', 'w', b.w, (v) => setSize({ w: v, even }), line ? 0 : 0.1), field('Height', 'h', b.h, (v) => setSize({ h: v, even }), line ? 0 : 0.1), field('From the left', 'x', b.x, (v) => setPlace({ x: v }), -72000), field('From the top', 'y', b.y, (v) => setPlace({ y: v }), -72000)),
      !many && !line && h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: even, 'data-z': 'even', onchange: (e) => { choice = e.target.checked; draw('even'); } }), 'Keep the shape: width and height change together'));
    if (focus) root.querySelector(`[data-z="${focus}"]`)?.focus();
  };
  draw(); return root;
}
/** The size at the bottom of the window is a button: it opens the fields, or the page size when nothing is selected. */
export const rulerButton = (toggle) => { const b = h('button', { type: 'button', class: 'tb', title: 'Rulers', 'aria-label': 'Rulers', id: 'bRulers', onclick: toggle }, icon('ruler')), show = () => b.setAttribute('aria-pressed', String(!!app.prefs.rulers)); show(); on('prefs', show); return b; };
