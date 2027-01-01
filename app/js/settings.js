/* Preferences and the Settings window. SPDX-License-Identifier: AGPL-3.0-only */
import { keys } from './mac.js';
import { app, emit } from './state.js';
import { h, icon, modal } from './dom.js';
import { UNITS } from './model.js';
import { pressPicker } from './inks.js';
import { cloudReady, cloudState, signIn, signOut } from './cloud.js';

const DEFAULTS = { theme: 'system', accent: 'ocean', kit: '', updates: true, motion: 'system', cursor: true, rulers: false, guides: true, snap: true, relate: true, autosave: 5, wheel: 'scroll', pages: true, spell: true, versions: 5, start: 'home', cmyk: false, press: '', proof: true };
const ACCENTS = { ocean: 'Ocean', mint: 'Mint', sky: 'Sky', violet: 'Violet', rose: 'Rose', sunset: 'Sunset', slate: 'Slate' };
const read = (k) => { try { return localStorage.getItem(k); } catch { return null; /* private mode */ } };
export const prefs = app.prefs = { ...DEFAULTS };
try { const old = read('pf-theme'), kept = JSON.parse(read('pf-settings') ?? 'null'); Object.assign(prefs, kept ?? (['light', 'dark'].includes(old) ? { theme: old } : {})); } catch { /* start with the defaults */ }
for (const k in prefs) if (!(k in DEFAULTS) || typeof prefs[k] !== typeof DEFAULTS[k]) { if (k in DEFAULTS) prefs[k] = DEFAULTS[k]; else delete prefs[k]; }

if (!ACCENTS[prefs.accent]) prefs.accent = DEFAULTS.accent;

const dark = matchMedia('(prefers-color-scheme:dark)'), calm = matchMedia('(prefers-reduced-motion:reduce)');
export const moves = () => (prefs.motion === 'system' ? !calm.matches : prefs.motion === 'full');
/** Puts every preference into effect. */
export function applyPrefs() {
  const b = document.body, isDark = prefs.theme === 'system' ? dark.matches : prefs.theme === 'dark';
  b.classList.toggle('dark', isDark); b.classList.toggle('still', !moves()); b.classList.toggle('curs', prefs.cursor); b.classList.toggle('no-rulers', !prefs.rulers); b.dataset.accent = prefs.accent; app.showGuides = prefs.guides;
  window.pressforgeDesktop?.setTheme(isDark); emit('prefs'); if (app.doc) emit('redraw');
}
dark.addEventListener('change', applyPrefs); calm.addEventListener('change', applyPrefs);
export function setPref(k, v, from) {
  prefs[k] = v; try { localStorage.setItem('pf-settings', JSON.stringify(prefs)); } catch { /* private mode */ }
  if (!['theme', 'accent'].includes(k) || !moves() || !document.startViewTransition || document.hidden) return applyPrefs();
  // New colours spread out from the button that was pressed.
  const r = from?.getBoundingClientRect(), x = r ? r.left + r.width / 2 : innerWidth / 2, y = r ? r.top + r.height / 2 : innerHeight / 2, far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)), t = document.startViewTransition(applyPrefs);
  t.ready.then(() => document.documentElement.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] }, { duration: 460, easing: 'cubic-bezier(.3,.7,.2,1)', pseudoElement: '::view-transition-new(root)' })).catch(() => {});
}

const KEYS = [['Undo, redo', 'Ctrl+Z, Ctrl+Y'], ['Copy, cut, paste', 'Ctrl+C, X, V'], ['Duplicate', 'Ctrl+D'], ['Pick a colour', 'I'], ['Group, ungroup', 'Ctrl+G, Ctrl+Shift+G'], ['Bold, italic, underline', 'Ctrl+B, I, U'], ['Text size', 'Ctrl+Shift+> and <'], ['Select all', 'Ctrl+A'], ['Forward, backward', 'Ctrl+] and Ctrl+['], ['Move', 'Arrow keys, Shift for more'], ['Stretch without scaling', 'Shift while dragging a corner'], ['Copy while dragging', 'Alt'], ['No snapping', 'Ctrl while dragging'], ['Move the view', 'Space and drag, or wheel'], ['Zoom', 'Ctrl+wheel, Ctrl+0 to fit'], ['Next, previous page', 'Page Down, Page Up'], ['Edit text', 'Enter or double-click'], ['Find, replace', 'Ctrl+F, Ctrl+H'], ['Settings', 'Ctrl+,']];
export const row = (name, note, control) => h('div', { class: 'setrow' }, h('div', {}, h('b', {}, name), note && h('small', {}, keys(note))), control);
export const toggle = (k, name, note, run) => { const c = h('input', { type: 'checkbox', role: 'switch', checked: !!prefs[k], 'aria-label': name, 'data-s': k, onchange: () => { setPref(k, c.checked); run?.(); } }); return row(name, note, c); };
const choose = (k, name, note, list, number) => row(name, note, h('select', { 'aria-label': name, 'data-s': k, onchange: (e) => setPref(k, number ? +e.target.value : e.target.value) }, list.map(([v, t]) => h('option', { value: String(v), selected: prefs[k] === v }, t))));
const segment = (k, name, note, list) => { const g = h('div', { class: 'tabs', role: 'radiogroup', 'aria-label': name, 'data-s': k }, list.map(([v, t, ic]) => h('button', { type: 'button', role: 'radio', 'data-v': v, class: prefs[k] === v ? 'on' : '', 'aria-checked': String(prefs[k] === v), onclick: (e) => { for (const b of g.children) { const on = b === e.currentTarget; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); } setPref(k, v, e.currentTarget); } }, ic && icon(ic, 17), t))); return row(name, note, g); };

/** Opens Settings, on a given page if one is named. */
export function openSettings({ page = 'look', setUnit, about } = {}) {
  if (document.querySelector('.setdlg[open]')) return null;
  const accents = () => { const g = h('div', { class: 'accents', role: 'radiogroup', 'aria-label': 'Accent colour' }, Object.entries(ACCENTS).map(([v, t]) => h('button', { type: 'button', role: 'radio', 'data-accent': v, title: t, 'aria-label': t, 'aria-checked': String(prefs.accent === v), onclick: (e) => { for (const b of g.children) b.setAttribute('aria-checked', String(b === e.currentTarget)); setPref('accent', v, e.currentTarget); } }))); return g; };
  const PAGES = {
    look: ['Appearance', 'palette', () => [segment('theme', 'Theme', '', [['system', 'Auto', 'auto'], ['light', 'Light', 'sun'], ['dark', 'Dark', 'moon']]), row('Accent colour', 'Used for buttons and selections. Your designs do not change.', accents()), segment('motion', 'Motion', 'Auto follows the animation setting of your computer.', [['system', 'Auto'], ['full', 'Full'], ['less', 'Reduced']]), toggle('cursor', 'PressForge cursor', 'Switch it off to use the usual one of your computer.')]],
    canvas: ['Canvas', 'canvas', () => [row('Units', 'For sizes, positions and rulers.', h('select', { 'aria-label': 'Units', 'data-s': 'unit', onchange: (e) => { setUnit(e.target.value); emit('redraw'); emit('view'); emit('prefs'); } }, Object.keys(UNITS).map((u) => h('option', { value: u, selected: u === app.unit.n }, u)))), choose('wheel', 'Mouse wheel', 'Hold Ctrl for the other one.', [['scroll', 'Moves the view'], ['zoom', 'Zooms in and out']]), toggle('snap', 'Snap to edges and middles', 'Hold Ctrl while dragging to switch it off for a moment.'), toggle('relate', 'Keep related things together', 'Captions stay with their picture, contents with their shape, and rows keep even gaps.'), toggle('guides', 'Margins and guides', 'They never show up in exports.'), toggle('rulers', 'Rulers', 'Along the top and the left, in the unit above. The ruler button at the bottom does the same.'), toggle('pages', 'Page previews', 'The row of small pages at the bottom.'), toggle('cmyk', 'Start new designs in CMYK', 'For work that goes to a printing company. You can switch each design under Design, Colour mode.'), row('Press profile', 'For new CMYK designs. Your printing company can tell you which one they use.', pressPicker(prefs.press, (k) => setPref('press', k)))]],
    files: ['Files and text', 'file', () => [choose('start', 'When PressForge opens', '', [['home', 'Show the start screen'], ['last', 'Carry on with my last design']]), choose('autosave', 'Save automatically', 'Into the design\u2019s own .pforge file, here or on Nextcloud. Until a design has a file, a recovery copy is kept in PressForge.', [[1, 'Every minute'], [2, 'Every 2 minutes'], [5, 'Every 5 minutes'], [10, 'Every 10 minutes'], [30, 'Every 30 minutes'], [0, 'Never']], true), choose('versions', 'Keep a version automatically', 'Kept in the History panel and in your .pforge file.', [[2, 'Every 2 minutes'], [5, 'Every 5 minutes'], [15, 'Every 15 minutes'], [0, 'Never']], true), toggle('spell', 'Check spelling while typing', '')]],
    ...(cloudReady() && { cloud: ['Nextcloud', 'cloud', () => { const p = h('div'), draw = () => { const s = cloudState(); p.replaceChildren(...(s.on ? [row(s.name, s.host, h('button', { type: 'button', class: 'plain', onclick: async () => { await signOut(); draw(); } }, 'Sign out')), h('p', { class: 'note' }, s.kept ? 'PressForge keeps an app password for this server, locked with your Windows account. Signing out removes it here and on your Nextcloud.' : 'This computer cannot lock passwords away, so you will sign in again next time.')] : [signIn(draw)])); }; draw(); return [p]; }] }),
    keys: ['Shortcuts', 'keyboard', () => [h('div', { class: 'keys' }, KEYS.flatMap(([a, b]) => [h('span', {}, a), h('kbd', {}, keys(b))]))]],
    about: ['About', 'info', about],
  };
  const body = h('div', { class: 'setpage', role: 'tabpanel', tabindex: '0' }), nav = h('nav', { class: 'setnav', role: 'tablist', 'aria-label': 'Settings' }, Object.entries(PAGES).map(([k, [t, ic]]) => h('button', { type: 'button', role: 'tab', 'data-k': k, onclick: () => go(k) }, icon(ic, 19), t)));
  const go = (k) => { for (const b of nav.children) b.setAttribute('aria-selected', String(b.dataset.k === k)); body.replaceChildren(h('h3', {}, PAGES[k][0]), ...PAGES[k][2]()); body.scrollTop = 0; if (moves()) body.animate({ opacity: [0, 1], translate: ['0 8px', '0 0'] }, { duration: 220, easing: 'ease-out' }); };
  go(PAGES[page] ? page : 'look'); return modal('Settings', h('div', { class: 'sets' }, nav, body), [], 'setdlg');
}
