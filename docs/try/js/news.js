/* What's new: a row of cards at the top of the start screen. SPDX-License-Identifier: AGPL-3.0-only */
import { app } from './state.js';
import { web } from './web.js';
import { h, icon } from './dom.js';
import { slider } from './lively.js';
import { WORK } from './template-work.js';

/** Raise this with the cards, so people who hid them see the next ones. */
export const EDITION = '0.16';
const KEY = 'pf-news';
const CARDS = [
  ['convert', 'Convert many files at once', 'Choose a folder of Publisher files and turn them all into PDF, PowerPoint or pictures.', 'Choose a folder', { convert: true }],
  ['comment', 'Comments on a design', 'Pin a note to anything on the page. Share the design through Nextcloud and others can answer.', 'See the comments', { panel: 'comments' }],
  ['type', 'Text styles', 'Give your headings one style, then change every one of them in one go.', 'Set your styles', { panel: 'text' }],
  ['barcode', 'Barcodes', 'For products, books, cartons and tickets. The check digit is worked out for you.', 'Make a barcode', { panel: 'elements' }],
  ['eye', 'Describe your pictures', 'Add a few words for people who cannot see them. They go along into PDF and PowerPoint files.', 'Add a picture', { panel: 'media' }],
  ['ruler', 'Rulers and exact sizes', 'Switch rulers on at the bottom of the window. Click the size beside them to type one in mm or cm.', 'Rulers and units', { settings: 'canvas' }],
  ['qr', 'QR codes', 'For a website, your guest Wi-Fi, a contact or an email. Pick the colours, and scan it to check.', 'Make a QR code', { panel: 'elements' }],
  ['chart', 'Charts from your numbers', 'Type them, paste them or bring an Excel file, and pick columns, lines, a pie and more.', 'Make a chart', { panel: 'elements' }],
  ['animate', 'Animations in plain sight', 'Select anything on a slide and press Animate, or press Slide change when nothing is selected.', 'Start a slideshow', { page: 'Slideshows' }],
  ['template', '300 designs with codes and charts', 'Menus, cards, tickets, reports, posts and slideshows. Double-click a code or chart to make it yours.', 'See the reports', { page: 'Reports' }],
  ['sizes', 'One design, many sizes', 'Turn a poster into a square post, a story and a banner in one go.', 'Open the Design panel', { panel: 'design' }],
  ['camera', 'Free photos', 'Search open photo libraries without an account. The maker and licence stay with your design.', 'Find a photo', { panel: 'photos' }],
  ['print', 'Work in CMYK', 'Mix colours as inks, see them the way they print, and export a CMYK PDF for your printing company.', 'Set the colour mode', { panel: 'design' }],
  ['idcard', `Designs for ${WORK.length} professions`, '1,000 for each, from dentists and lawyers to cleaners and magicians, with fitting words in place.', 'Find yours', { page: 'work' }],
  ['envelope', 'Mail merge', 'Bring a list from Excel or a text file, and every person gets a copy with their own name.', 'Choose a list', { panel: 'merge' }],
  ['print', 'Booklets and labels', 'Print pages in the right order to fold, or fill a sheet with cards or Avery labels. Choose Print to start.', 'Pick a design', { panel: 'templates' }],
  ['crop', 'Bleed and crop marks', 'Let colour run past the page edge and add marks, the way printing companies ask for it.', 'Set the bleed', { panel: 'design' }],
  ['open', 'Open PowerPoint slideshows', 'Your .pptx and .ppt files open with words, shapes, tables, notes and animations you can change.', 'Open a file', { open: true }],
  ['slides', 'Make a slideshow', 'Start from 192 ready decks, then present full screen with your notes beside you.', 'Browse the decks', { page: 'Slideshows' }],
  ['open', 'Open a PDF and change it', 'Words, shapes and pictures become things you can edit. Locked files ask for their password.', 'Open a file', { open: true }],
  ['people', 'Work together', 'Share a design on your Nextcloud and change it at the same time.', 'Connect it', { page: 'cloud' }, () => !!window.pressforgeDesktop?.cloud],
  ['type', 'Google Fonts', 'Pick from nearly 2,000 more fonts. The ones you use work offline.', 'See the text tools', { panel: 'text' }],
];
const hidden = () => { try { return localStorage.getItem(KEY) === EDITION; } catch { return false; } };
/** The section, or null when it was hidden or the editor is built into another site. `act` gets what a card does. */
export function news(act) {
  if (app.embed || web || hidden()) return null;
  const cards = CARDS.filter((c) => !c[5] || c[5]()).map(([ic, t, s, b, does], i) => h('button', { type: 'button', class: 'newscard', 'data-c': String(i % 5), style: `--i:${i}`, onclick: () => act(does) }, h('span', { class: 'newsic' }, icon(ic, 26)), h('b', {}, t), h('span', { class: 'newstx' }, s), h('span', { class: 'newsgo' }, b, icon('chev-right', 16))));
  const row = slider(cards, 'What is new'), box = h('section', { class: 'news' }, h('div', { class: 'sechead' }, h('h2', {}, 'What\u2019s new'), h('button', { type: 'button', class: 'seeall', title: 'Hide this until the next version', onclick: () => { try { localStorage.setItem(KEY, EDITION); } catch { /* hidden for now only */ } clearInterval(timer); box.remove(); } }, 'Hide')), row);
  // It moves on by itself, but never while someone points at it, uses the keyboard in it or has turned motion down.
  let hold = false, last = performance.now(); const stay = () => { last = performance.now(); }; box.addEventListener('pointerenter', () => { hold = true; }); box.addEventListener('pointerleave', () => { hold = false; stay(); }); row.row.addEventListener('pointerdown', stay); row.row.addEventListener('wheel', stay, { passive: true });
  const timer = setInterval(() => {
    if (!box.isConnected) return; const r = row.row; if (hold || document.hidden || box.contains(document.activeElement) || document.body.classList.contains('still') || performance.now() - last < 4200) return; stay(); if (r.scrollWidth - r.clientWidth < 8) return;
    const next = cards.find((c) => c.offsetLeft - r.offsetLeft - 32 > r.scrollLeft + 8), end = r.scrollLeft + r.clientWidth > r.scrollWidth - 8; r.scrollTo({ left: end || !next ? 0 : next.offsetLeft - r.offsetLeft - 32, behavior: 'smooth' });
  }, 700); box.stop = () => clearInterval(timer); return box;
}
