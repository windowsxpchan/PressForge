/* What's new: a row of cards at the top of the start screen. SPDX-License-Identifier: AGPL-3.0-only */
import { app } from './state.js';
import { h, icon } from './dom.js';
import { slider } from './lively.js';

/** Raise this with the cards, so people who hid them see the next ones. */
export const EDITION = '0.9';
const KEY = 'pf-news', desk = () => !!window.pressforgeDesktop?.create;
const CARDS = [
  ['cloud', 'Works with Nextcloud', 'Sign in to your own server, then open and save designs there.', 'Connect it', { page: 'cloud' }, () => !!window.pressforgeDesktop?.cloud],
  ['picture', 'A gallery for every design', 'Bring in your own pictures or a whole folder, and use them when you like.', 'Open the gallery', { panel: 'media' }],
  ['select-all', 'Swap anything', 'Right-click an item and choose Replace with. It keeps its place.', 'Browse templates', { panel: 'templates' }],
  ['wand', 'Describe it, get a picture', 'Type what you want and PressForge draws it on this computer.', 'Create a picture', { panel: 'create' }, desk],
  ['open', 'Open Illustrator files', 'Shapes, words and pictures from .ai files stay editable.', 'Open a file', { open: true }],
  ['cutout', 'Background effects', 'Blur, recolour or remove a background, or add a sticker outline.', 'Add a picture', { panel: 'media' }],
  ['brand', 'Brand kits', 'Keep your logos, colours and fonts together and use them in one click.', 'Set up your brand', { panel: 'brand' }],
  ['wordart', 'New WordArt styles', 'Neon, bubble, glitch and bold captions, 150 styles in all.', 'See the styles', { panel: 'text' }],
  ['download', 'Updates by themselves', 'PressForge looks for new versions and asks before it installs one.', 'Update settings', { settings: 'about' }, desk],
];
const hidden = () => { try { return localStorage.getItem(KEY) === EDITION; } catch { return false; } };
/** The section, or null when it was hidden or the editor is built into another site. `act` gets what a card does. */
export function news(act) {
  if (app.embed || hidden()) return null;
  const cards = CARDS.filter((c) => !c[5] || c[5]()).map(([ic, t, s, b, does], i) => h('button', { type: 'button', class: 'newscard', 'data-c': String(i % 5), style: `--i:${i}`, onclick: () => act(does) }, h('span', { class: 'newsic' }, icon(ic, 26)), h('b', {}, t), h('span', { class: 'newstx' }, s), h('span', { class: 'newsgo' }, b, icon('chev-right', 16))));
  const row = slider(cards, 'What is new'), box = h('section', { class: 'news' }, h('div', { class: 'sechead' }, h('h2', {}, 'What\u2019s new'), h('button', { type: 'button', class: 'seeall', title: 'Hide this until the next version', onclick: () => { try { localStorage.setItem(KEY, EDITION); } catch { /* hidden for now only */ } clearInterval(timer); box.remove(); } }, 'Hide')), row);
  // It moves on by itself, but never while someone points at it, uses the keyboard in it or has turned motion down.
  let hold = false, last = performance.now(); const stay = () => { last = performance.now(); }; box.addEventListener('pointerenter', () => { hold = true; }); box.addEventListener('pointerleave', () => { hold = false; stay(); }); row.row.addEventListener('pointerdown', stay); row.row.addEventListener('wheel', stay, { passive: true });
  const timer = setInterval(() => {
    if (!box.isConnected) return; const r = row.row; if (hold || document.hidden || box.contains(document.activeElement) || document.body.classList.contains('still') || performance.now() - last < 4200) return; stay(); if (r.scrollWidth - r.clientWidth < 8) return;
    const next = cards.find((c) => c.offsetLeft - r.offsetLeft - 32 > r.scrollLeft + 8), end = r.scrollLeft + r.clientWidth > r.scrollWidth - 8; r.scrollTo({ left: end || !next ? 0 : next.offsetLeft - r.offsetLeft - 32, behavior: 'smooth' });
  }, 700); box.stop = () => clearInterval(timer); return box;
}
