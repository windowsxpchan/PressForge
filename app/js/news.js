/* What's new: a row of cards at the top of the start screen. SPDX-License-Identifier: AGPL-3.0-only */
import { app } from './state.js';
import { h, icon } from './dom.js';
import { slider } from './lively.js';

/** Raise this with the cards, so people who hid them see the next ones. */
export const EDITION = '0.12';
const KEY = 'pf-news';
const CARDS = [
  ['open', 'Open PowerPoint slideshows', 'Your .pptx and .ppt files open with words, shapes, tables, notes and animations you can change.', 'Open a file', { open: true }],
  ['slides', 'Make a slideshow', 'Start from 172 ready decks, then present full screen with your notes beside you.', 'Browse the decks', { page: 'Slideshows' }],
  ['open', 'Open a PDF and change it', 'Words, shapes and pictures become things you can edit. Locked files ask for their password.', 'Open a file', { open: true }],
  ['trace', 'Turn a picture into outlines', 'Trace a logo or drawing, then move its points, fill it or cut the picture to shape.', 'Add a picture', { panel: 'media' }],
  ['shape-group', 'Easier grouping', 'Hold Ctrl and click the things you want, then choose Group.', 'See the layers', { panel: 'layers' }],
  ['people', 'Work together', 'Share a design on your Nextcloud and change it at the same time.', 'Connect it', { page: 'cloud' }, () => !!window.pressforgeDesktop?.cloud],
  ['template', '100 new social designs', 'Calm, polished posts, stories and banners, ready for your own photos.', 'Browse them', { panel: 'templates' }],
  ['type', 'Google Fonts', 'Pick from nearly 2,000 more fonts. The ones you use work offline.', 'See the text tools', { panel: 'text' }],
  ['select-all', 'Things that belong together', 'Move a box and its words, icon and picture follow. Rows make room for new items.', 'Try it on a template', { panel: 'templates' }],
  ['save', 'Saves by itself', 'Your design is saved every 5 minutes. You can change how often.', 'Change it', { settings: 'files' }],
  ['picture', 'A gallery for every design', 'Bring in your own pictures or a whole folder, and use them when you like.', 'Open the gallery', { panel: 'media' }],
  ['wordart', '48 new WordArt styles', 'Game, candy, holiday and sport looks. That makes 198 in all.', 'See the styles', { panel: 'text' }],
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
