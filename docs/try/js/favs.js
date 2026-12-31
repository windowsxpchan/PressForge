/* Favourite templates, kept on this computer. SPDX-License-Identifier: AGPL-3.0-only */
import { h } from './dom.js';
import { TEMPLATES, inGroup } from './templates.js';
import { isWork } from './template-work.js';

const KEY = 'pf-favs', heard = new Set(), id = (t) => `${t.group}|${t.name}`;
let list = (() => { try { const l = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(l) ? l.filter((x) => typeof x === 'string') : []; } catch { return []; } })();
export const isFav = (t) => list.includes(id(t));
/** The favourites, newest first. One that a newer version no longer has is left out. */
export const favs = () => list.map((k) => { const i = k.indexOf('|'), g = k.slice(0, i), n = k.slice(i + 1); return (isWork(g) ? inGroup(g) : TEMPLATES).find((t) => t.group === g && t.name === n); }).filter(Boolean);
/** Calls back with the button that was pressed. Gives a function that stops it. */
export const onFavs = (f) => { heard.add(f); return () => heard.delete(f); };
const mark = (b, on, t) => { b.setAttribute('aria-pressed', String(on)); b.title = on ? 'Remove from favourites' : 'Add to favourites'; b.setAttribute('aria-label', `${b.title}: ${t.name}`); };
/** The heart on a template. */
export function heart(t) {
  const b = h('button', { type: 'button', class: 'fav', 'data-fav': id(t), onclick: (e) => {
    e.stopPropagation(); const on = !isFav(t); list = on ? [id(t), ...list] : list.filter((k) => k !== id(t)); try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* lasts until the program closes */ }
    for (const x of document.querySelectorAll('.fav')) if (x.dataset.fav === id(t)) mark(x, on, t); if (on && !document.body.classList.contains('still')) b.animate({ scale: [1, 1.45, 1] }, { duration: 320, easing: 'ease-out' }); for (const f of heard) f(b);
  } });
  b.innerHTML = '<svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 20C6 15.800 3.500 12.600 3.500 9.300 3.500 5 9 3.200 12 7.200c3-4 8.500-2.200 8.500 2.100 0 3.300-2.500 6.500-8.500 10.700z"/></svg>'; mark(b, isFav(t), t); return b;
}
