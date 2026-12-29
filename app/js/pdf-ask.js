/* What PressForge asks before it opens a locked file or a long PDF: a password, or which pages of a long one. SPDX-License-Identifier: AGPL-3.0-only */
import { h, modal, icon } from './dom.js';

/** Resolves with the password, or null if the person changed their mind. */
export const askPassword = (name, again) => new Promise((done) => {
  let out = null; const bad = h('p', { class: 'warnline', role: 'alert' }, again ? 'That password did not open it. Try again.' : ''), box = h('input', { type: 'password', 'aria-label': 'Password', autocomplete: 'off', spellcheck: 'false' });
  const eye = h('button', { type: 'button', class: 'tb', title: 'Show the password', 'aria-label': 'Show the password', 'aria-pressed': 'false', onclick: () => { const on = box.type === 'password'; box.type = on ? 'text' : 'password'; eye.setAttribute('aria-pressed', String(on)); box.focus(); } }, icon('eye'));
  const go = () => { if (!box.value) { box.focus(); return false; } out = box.value; }, d = modal(/\.p(ptx?|ptm|otx?|psx?|ps)$/i.test(name ?? '') ? 'This slideshow is locked' : 'This PDF is locked', h('form', { class: 'askpdf', onsubmit: (e) => { e.preventDefault(); if (go() !== false) d.close(); } }, h('p', {}, name ? `Type the password for ${name}.` : 'Type its password.'), h('div', { class: 'row' }, box, eye), bad, h('p', { class: 'note' }, 'The password is only used to open the file on this computer. The design you save afterwards has no password.')), [{ label: 'Cancel' }, { label: 'Open', primary: true, run: go }], 'askdlg'); d.addEventListener('close', () => done(out)); box.focus();
});

/** Turns "1-5, 8" into page places counted from 0. */
export function pagesOf(text, count) { const s = new Set(); for (const p of text.split(/[,;\s]+/).filter(Boolean)) { const m = /^(\d+)(?:[-\u2013](\d+))?$/.exec(p); if (!m) return null; const a = +m[1], b = +(m[2] ?? m[1]); if (a < 1 || b < a || b > count) return null; for (let i = a; i <= b; i++) s.add(i - 1); } return s.size ? [...s].sort((a, b) => a - b) : null; }
/** Resolves with page places, null for all of them, or false if the person changed their mind. */
export const askPages = (count) => new Promise((done) => {
  let out = false; const bad = h('p', { class: 'warnline', role: 'alert' }), box = h('input', { type: 'text', value: '1-20', 'aria-label': 'Pages', spellcheck: 'false' }), go = () => { const l = pagesOf(box.value.replace(/\s*-\s*/g, '-'), count); if (!l) { bad.textContent = `Type pages between 1 and ${count}, such as 1-5, 8.`; box.focus(); return false; } out = l; };
  const d = modal(`This PDF has ${count} pages`, h('form', { class: 'askpdf', onsubmit: (e) => { e.preventDefault(); if (go() !== false) d.close(); } }, h('p', {}, 'Which pages do you want to change? Fewer pages open faster.'), box, bad), [{ label: 'Cancel' }, { label: 'Open all', run: () => { out = null; } }, { label: 'Open these', primary: true, run: go }], 'askdlg'); d.addEventListener('close', () => done(out)); box.focus(); box.select();
});
