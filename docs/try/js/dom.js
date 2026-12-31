/* Small DOM helpers and shared controls. SPDX-License-Identifier: AGPL-3.0-only */
import { keys } from './mac.js';
export function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs ?? {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'class') e.className = v; else if (k === 'style') e.style.cssText = v; else if (k in e && typeof v !== 'string') e[k] = v; else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat().filter((x) => x !== null && x !== undefined && x !== false)); return e;
}
export const icon = (id, size = 20) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); s.setAttribute('width', size); s.setAttribute('height', size); s.setAttribute('aria-hidden', 'true'); s.classList.add('ic'); u.setAttribute('href', 'icons/sprite.svg#' + id); s.append(u); return s; };
export const btn = (ic, title, onclick, opts = {}) => h('button', { type: 'button', class: 'tb' + (opts.on ? ' on' : '') + (opts.class ? ' ' + opts.class : ''), title: keys(title), 'aria-label': keys(title), 'aria-pressed': opts.on === undefined ? null : String(!!opts.on), disabled: !!opts.disabled, onclick, onmousedown: (e) => e.preventDefault() }, ic && icon(ic), opts.text);
export const $ = (s, r = document) => r.querySelector(s);

let open = null;
const calm = () => document.body.classList.contains('still');
export function closePop() { const p = open; open = null; if (!p) return; if (calm()) return p.remove(); p.classList.add('bye'); setTimeout(() => p.remove(), 140); }
/** Redraws a list and lets what stayed in it glide to its new place. */
export function flip(box, sel, key, draw) {
  if (calm()) return draw(); const at = new Map([...box.querySelectorAll(sel)].map((e) => [key(e), e.getBoundingClientRect()])); draw(); if (!at.size) return;
  for (const e of box.querySelectorAll(sel)) { const a = at.get(key(e)), b = e.getBoundingClientRect(); if (!a) e.animate({ opacity: [0, 1], scale: [0.85, 1] }, { duration: 260, easing: 'cubic-bezier(.34,1.45,.5,1)' }); else if (Math.abs(a.left - b.left) + Math.abs(a.top - b.top) > 2) e.animate({ translate: [`${a.left - b.left}px ${a.top - b.top}px`, '0 0'] }, { duration: 280, easing: 'cubic-bezier(.2,.85,.25,1)' }); }
}
/** A popover under (or above) an anchor. Clicking elsewhere or Escape closes it. */
export function pop(anchor, content, cls = '') {
  const again = open?.anchor === anchor; closePop(); if (again) return null;
  const p = h('div', { class: 'pop ' + cls, role: 'dialog' }, content); p.anchor = anchor; document.body.append(p); open = p;
  const a = anchor.getBoundingClientRect(), b = { width: p.offsetWidth, height: p.offsetHeight }; p.style.left = Math.max(8, Math.min(innerWidth - b.width - 8, a.left)) + 'px'; p.style.top = (a.bottom + 6 + b.height > innerHeight && a.top > b.height ? a.top - b.height - 6 : Math.max(8, Math.min(a.bottom + 6, innerHeight - b.height - 8))) + 'px';
  p.style.setProperty('--ox', a.left + a.width / 2 - parseFloat(p.style.left) + 'px'); p.style.setProperty('--oy', parseFloat(p.style.top) < a.top ? '100%' : '0'); return p;
}
addEventListener('pointerdown', (e) => { if (open && !open.contains(e.target) && !open.anchor.contains(e.target)) closePop(); }, true);
addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) { closePop(); e.stopPropagation(); } }, true);
export const menu = (items) => h('div', { class: 'menu', role: 'menu' }, items.filter(Boolean).map((i) => (i === '-' ? h('hr') : h('button', { type: 'button', role: 'menuitem', disabled: !!i.disabled, onclick: () => { closePop(); i.run(); } }, i.icon ? icon(i.icon) : h('span', { class: 'gap' }), h('span', {}, i.label), i.key && h('kbd', {}, keys(i.key))))));

export function modal(title, body, actions = [], cls = '') {
  const d = h('dialog', { class: 'modal ' + cls }, title && h('header', {}, h('h2', {}, title), h('button', { type: 'button', class: 'x', title: 'Close', 'aria-label': 'Close', onclick: () => d.close() }, icon('close'))), h('div', { class: 'body' }, body), actions.length > 0 && h('footer', {}, actions.map((a) => h('button', { type: 'button', class: a.primary ? 'primary' : 'plain', onclick: async () => { if ((await a.run?.()) !== false) d.close(); } }, a.label))));
  d.addEventListener('close', () => (calm() ? d.remove() : setTimeout(() => d.remove(), 300))); document.body.append(d); d.showModal(); return d;
}
export function toast(text, ms = 4000) { document.querySelectorAll('.toast').forEach((t) => t.remove()); const t = h('div', { class: 'toast', role: 'status' }, keys(text)); document.body.append(t); setTimeout(() => { if (calm()) return t.remove(); t.classList.add('bye'); setTimeout(() => t.remove(), 240); }, ms); }
export function num(label, value, oninput, o = {}) {
  const i = h('input', { type: 'number', value: String(Math.round(value * 100) / 100), step: String(o.step ?? 1), min: o.min === undefined ? null : String(o.min), max: o.max === undefined ? null : String(o.max), 'aria-label': label, onchange: () => { let v = parseFloat(i.value); if (!Number.isFinite(v)) v = value; v = Math.min(o.max ?? 1e6, Math.max(o.min ?? -1e6, v)); i.value = String(v); oninput(v); } });
  return h('label', { class: 'field' }, h('span', {}, label), i);
}
export function slider(label, value, min, max, step, oninput, ondone) { const out = h('output', {}, String(value)); return h('label', { class: 'field slide' }, h('span', {}, label), h('input', { type: 'range', min: String(min), max: String(max), step: String(step), value: String(value), oninput: (e) => { out.textContent = e.target.value; oninput(+e.target.value); }, onchange: () => ondone?.() }), out); }
export const ago = (t) => { const s = (Date.now() - t) / 1000; return s < 60 ? 'Just now' : s < 3600 ? `${Math.floor(s / 60)} min ago` : new Date(t).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }); };
