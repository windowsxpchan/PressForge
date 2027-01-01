/* CMYK mode: designs whose colours are printing inks. Every colour keeps a screen colour that stands for it, so the rest of
 * the program works as always; `doc.inks` holds the exact mix behind it in percent. SPDX-License-Identifier: AGPL-3.0-only */
import { app, on, emit, commit, urlOf } from './state.js';
import { h, icon, toast, modal, slider, closePop } from './dom.js';
import { readProfile, makeInks, mixer, keepInk, throughGrid } from './icc.js';
import { through } from './render.js';

const desk = window.pressforgeDesktop, STANDARD = /^Mac/.test(navigator.platform) ? 'Generic CMYK Profile.icc' : 'RSWOP.icm', kits = new Map(), PLAIN = makeInks(null);
const open = () => new Promise((ok, no) => { const r = indexedDB.open('pressforge-inks', 1); r.onupgradeneeded = () => r.result.createObjectStore('own', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const own = async (mode, fn) => { const d = await open(); try { return await new Promise((ok, no) => { const q = fn(d.transaction('own', mode).objectStore('own')); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }); } finally { d.close(); } };

/** The profiles that can be chosen: those Windows and other programs brought along, and those the user loaded. */
export async function presses() {
  const list = []; if (desk?.inkProfiles) for (const { file, data } of await desk.inkProfiles().catch(() => [])) try { list.push({ key: 'pc:' + file, name: readProfile(new Uint8Array(data)).name }); } catch { /* not one PressForge can use */ }
  for (const o of await own('readonly', (s) => s.getAll()).catch(() => [])) list.push({ key: 'own:' + o.id, name: o.name }); return list;
}
export async function addPress(u8) {
  const p = readProfile(u8), id = [...new Uint8Array(await crypto.subtle.digest('SHA-256', u8))].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join(''); await own('readwrite', (s) => s.put({ id, name: p.name, data: u8 })); return { key: 'own:' + id, name: p.name };
}
/** The conversions a design asks for. `missing` says that its own profile is not on this computer. */
export function kitFor(doc) {
  const key = doc?.cmyk?.press ?? ''; if (kits.has(key)) return kits.get(key);
  const p = (async () => {
    try { let u = null; if (key.startsWith('own:')) u = (await own('readonly', (s) => s.get(key.slice(4))))?.data; else if (desk?.inkProfiles) u = (await desk.inkProfiles(key.startsWith('pc:') ? key.slice(3) : STANDARD))[0]?.data; if (u) return makeInks(readProfile(new Uint8Array(u))); } catch { /* the standard one has to do */ }
    kits.delete(key); if (!key) return PLAIN; return { ...(await kitFor({})), missing: true };
  })(); kits.set(key, p); return p;
}

// ---- the open design ----
let kit = PLAIN, ready = false, at = null, mix = null, cache = new Map();
const settle = async () => { const d = app.doc, key = d?.cmyk ? (d.cmyk.press ?? '') : null; if (key === at) return; at = key; ready = false; if (key === null) { emit('redraw'); return; } const k = await kitFor(d); if (at !== key) return; kit = k; ready = true; mix = null; cache = new Map(); emit('redraw'); emit('inks'); };
on('open', () => { mix = null; at = null; settle(); }); on('change', () => { mix = null; settle(); });
export const inkMode = () => !!app.doc?.cmyk, kitNow = () => kit, settled = settle;
const now = () => (mix ??= mixer(kit, app.doc.inks, app.doc.cmyk?.dark !== false));
/** The inks behind a colour, in percent. */
export const inksOf = (hex) => now()(hex).map((v) => Math.round(v * 1000) / 10);
const hexOf = (c) => '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const shown = (ink) => (ink[0] || ink[1] || ink[2] ? hexOf(kit.toRgb(...ink.map((v) => v / 100))) : hexOf(Array(3).fill(255 * (1 - ink[3] / 100))));
/** Remembers a mix and gives the screen colour that stands for it from now on. */
export function useInk(ink) { app.doc.inks ??= {}; mix = null; return keepInk(app.doc.inks, shown(ink), ink, app.doc.spots); }

// ---- spot colours ----
/* A spot colour is an ink of its own, known by its name. doc.spots files it under the screen colour that stands for it, as { name, tint }, and
 * doc.inks holds the mix that replaces it where it cannot be printed. Lighter tints of an ink are entries of their own with the same name. */
const light = (hex, t) => hexOf([1, 3, 5].map((i) => 255 - ((255 - parseInt(hex.slice(i, i + 2), 16)) * t) / 100));
/** Every spot colour at full strength: [{hex, name, ink}]. */
export const spotList = (doc = app.doc) => Object.entries(doc?.spots ?? {}).filter(([, s]) => s.tint === 100).map(([hex, s]) => ({ hex, name: s.name, ink: doc.inks?.[hex] ?? [0, 0, 0, 100] }));
export const spotOf = (hex, doc = app.doc) => doc?.spots?.[hex?.toLowerCase()] ?? null;
/** The names of the spot colours that are used somewhere in a design. */
export function spotsUsed(doc = app.doc) { const s = doc?.spots && JSON.stringify([doc.pages, doc.masters, doc.stories]).toLowerCase(); return s ? [...new Set(Object.entries(doc.spots).filter(([k]) => s.includes(k)).map(([, v]) => v.name))] : []; }
function fileSpot(name, look, ink, tint) {
  const d = app.doc, n = parseInt(look.slice(1), 16), used = JSON.stringify([d.pages, d.masters, d.stories]).toLowerCase(); d.spots ??= {}; d.inks ??= {}; mix = null;
  for (let k = 0; k < 256; k++) for (const s of k ? [k, -k] : [0]) { const b = (n & 255) + s; if (b < 0 || b > 255) continue; const h1 = '#' + ((n & 0xffff00) | b).toString(16).padStart(6, '0'); if (d.spots[h1] || d.inks[h1] || used.includes(h1)) continue; d.spots[h1] = { name, tint }; d.inks[h1] = ink.map((v) => Math.round(v * tint) / 100); return h1; } return look;
}
/** The screen colour for a tint of a spot colour, from 1 to 100 percent. */
export function tintOf(name, tint) { const had = Object.entries(app.doc.spots).find(([, s]) => s.name === name && s.tint === tint); if (had) return had[0]; const full = spotList().find((s) => s.name === name); return fileSpot(name, light(full.hex, tint), full.ink, tint); }
const swapColor = (from, to) => { const go = (v) => { for (const k of Object.keys(v)) if (typeof v[k] === 'string') { if (v[k].toLowerCase() === from) v[k] = to; } else if (v[k] && typeof v[k] === 'object' && !ArrayBuffer.isView(v[k])) go(v[k]); }; const d = app.doc; go(d.pages); go(d.masters); go(d.stories); if (d.styles) go(d.styles); if (d.palette) go(d.palette); };
export function dropSpot(name) { for (const [k, s] of Object.entries(app.doc.spots)) if (s.name === name) delete app.doc.spots[k]; if (!Object.keys(app.doc.spots).length) delete app.doc.spots; commit(); emit('redraw'); }
/** Adds a spot colour, or changes the one called `old`. Everything that has it follows. */
export function keepSpot(name, look, ink, old = null) {
  const was = old ? Object.entries(app.doc.spots).filter(([, s]) => s.name === old) : []; for (const [k] of was) { delete app.doc.spots[k]; delete app.doc.inks[k]; }
  let first = null; for (const [k, s] of was.length ? was.sort((a, b) => b[1].tint - a[1].tint) : [[null, { tint: 100 }]]) { const c = s.tint === 100 ? look.toLowerCase() : light(look, s.tint), at = k === c ? ((app.doc.spots[k] = { name, tint: s.tint }), (app.doc.inks[k] = ink.map((v) => Math.round(v * s.tint) / 100)), k) : fileSpot(name, c, ink, s.tint); if (k && k !== at) swapColor(k, at); first ??= at; }
  mix = null; cache.clear(); commit(); emit('redraw'); return first;
}
export function spotDialog(old, done) {
  const o = old && spotList().find((s) => s.name === old); let look = o?.hex ?? '#e4572e', ink = o ? [...o.ink] : kit.toInk(...[1, 3, 5].map((i) => parseInt(look.slice(i, i + 2), 16))).map((v) => Math.round(v * 100)), own = !!o;
  const name = h('input', { type: 'text', value: o?.name ?? '', maxlength: '60', placeholder: 'PANTONE 185 C', 'aria-label': 'Name of the ink', 'data-s': 'name', spellcheck: false }), cells = NAMES.map(([n], i) => h('input', { type: 'number', min: '0', max: '100', value: String(ink[i]), 'aria-label': `${n} in percent`, onchange: (e) => { own = true; ink[i] = Math.max(0, Math.min(100, Math.round(+e.target.value) || 0)); e.target.value = String(ink[i]); } }));
  const face = h('input', { type: 'color', value: look, 'aria-label': 'How it looks on screen', oninput: () => { look = face.value; if (own) return; ink = kit.toInk(...[1, 3, 5].map((i) => parseInt(look.slice(i, i + 2), 16))).map((v) => Math.round(v * 100)); cells.forEach((c, i) => { c.value = String(ink[i]); }); } });
  const d = modal(old ? 'Change this spot colour' : 'Add a spot colour', [h('p', { class: 'note' }, 'A spot colour is one premixed ink, such as a Pantone colour or gold. The printing company goes by its name, so write it exactly as in your colour guide.'), h('label', { class: 'field' }, h('span', {}, 'Name'), name), h('label', { class: 'field' }, h('span', {}, 'How it looks on screen'), face), h('div', { class: 'field' }, h('span', {}, 'In CMYK, where it cannot be printed on its own'), h('div', { class: 'spotinks' }, cells.map((c, i) => h('label', {}, 'CMYK'[i], c)))), h('p', { class: 'note' }, 'Colour guides list both. PressForge has no Pantone library, because Pantone sells it.')],
    [{ label: old ? 'Change it' : 'Add it', primary: true, run: () => { const n = name.value.replace(/\s+/g, ' ').trim(); if (!n) { toast('Give the ink its name.'); return false; } if (/^(cyan|magenta|yellow|black|all|none)$/i.test(n)) { toast(`"${n}" is the name of a standard ink. Choose another.`); return false; } if (spotList().some((s) => s.name.toLowerCase() === n.toLowerCase() && s.name !== old)) { toast('There is already a spot colour with that name.'); return false; } const hex = keepSpot(n, look, ink, old); done?.(hex); } }, { label: 'Cancel' }], 'spotdlg'); name.focus(); return d;
}
/** The spot colours in the colour window, with a slider for a lighter tint of the chosen one. */
export function spotPicker(hex, pick, live) {
  const now1 = spotOf(hex), l = spotList(), full = now1 && l.find((s) => s.name === now1.name);
  return h('div', { class: 'spots' }, h('h4', {}, 'Spot colours'), h('div', { class: 'sws' }, l.map((s) => h('button', { type: 'button', class: 'sw spot' + (now1?.name === s.name ? ' on' : ''), style: `background:${s.hex}`, title: s.name, 'aria-label': 'Spot colour ' + s.name, onmousedown: (e) => { e.preventDefault(); pick(s.hex); } })), h('button', { type: 'button', class: 'sw addspot', title: 'Add a spot colour', 'aria-label': 'Add a spot colour', onclick: () => { closePop(); spotDialog(null, pick); } }, icon('add', 16))),
    full && slider(`Tint of ${now1.name}`, now1.tint, 5, 100, 5, (v) => { live?.(light(full.hex, v)); tint = v; }, () => pick(tintOf(now1.name, tint))));
}
let tint = 100;

/** The colour of the design that is shown as `hex` while printed colours are on. */
export function fromSeen(hex) { if (!proofing() || spotOf(hex)) return hex; const all = new Set(JSON.stringify([app.doc.pages, app.doc.masters, app.doc.stories, app.doc.palette]).toLowerCase().match(/#[0-9a-f]{6}(?=")/g)); if (all.has(hex) && seen(hex) === hex) return hex; for (const c of all) if (seen(c) === hex) return c; return hex; }
const seen = (hex) => { if (app.doc.spots?.[hex]) return hex; const k = cache.size > 4000 ? (cache.clear(), hex) : hex, i = app.doc.inks?.[hex], id = i ? hex + i : k; let c = cache.get(id); if (!c) cache.set(id, (c = hexOf(kit.toRgb(...now()(hex))))); return c; };
const pics = new WeakMap();
/** A picture as the press would print it. It is made once, in the background; until then the original is shown. */
function picture(id) {
  const im = app.doc.images[id]; if (!im) return null; const had = pics.get(im); if (had?.kit === kit) return had.url ?? urlOf(id); const me = { kit, url: null }; pics.set(im, me);
  if (!/^image\/(png|jpe?g|webp|bmp)$/.test(im.mime)) return urlOf(id);
  (async () => { try { let b = await createImageBitmap(new Blob([im.data], { type: im.mime })); const s = Math.min(1, 1800 / Math.max(b.width, b.height)), w = Math.max(1, Math.round(b.width * s)), hh = Math.max(1, Math.round(b.height * s)), c = new OffscreenCanvas(w, hh), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(b, 0, 0, w, hh); b.close(); const d = x.getImageData(0, 0, w, hh), G = me.kit.seenGrid(); for (let i = 0; i < w * hh; i += 1 << 18) { throughGrid(G, 3, d.data, 4, d.data, 4, i, Math.min(w * hh, i + (1 << 18))); await new Promise((r) => setTimeout(r)); } x.putImageData(d, 0, 0); const u = URL.createObjectURL(await c.convertToBlob({ type: 'image/png' })); if (had?.url) setTimeout(() => URL.revokeObjectURL(had.url), 5000); me.url = u; if (app.doc.images[id] === im) emit('redraw'); } catch { /* the original stays */ } })();
  return had?.url ?? urlOf(id);
}
const proofing = () => inkMode() && ready && app.prefs?.proof !== false;
/** Draws something of the open design the way it will look in print. */
export const proof = (draw) => (proofing() ? through(seen, () => draw(picture)) : draw(urlOf));

// ---- switching ----
/** Turns CMYK on for a design that has just been made, where the user works that way. */
export const forPrint = (doc) => { if (app.prefs?.cmyk && !doc.slides) doc.cmyk = { ...(app.prefs.press && { press: app.prefs.press }) }; return doc; };
export function setInkMode(on) { app.editor?.stop(); if (on) app.doc.cmyk = { ...(app.prefs?.press && { press: app.prefs.press }) }; else { delete app.doc.cmyk; delete app.doc.inks; delete app.doc.spots; } commit(); emit('redraw'); }
/** A list of press profiles, with a way to load one more. `set` gets the key, or '' for the standard one. */
export function pressPicker(value, set) {
  const file = h('input', { type: 'file', accept: '.icc,.icm', hidden: true, onchange: async () => { const f = file.files[0]; file.value = ''; if (!f) return; try { const p = await addPress(new Uint8Array(await f.arrayBuffer())); set(p.key, p.name); value = p.key; toast(`Colours now follow "${p.name}".`); fill(); } catch (e) { toast(e.message, 6000); } } });
  const sel = h('select', { 'aria-label': 'Press profile', 'data-s': 'press', onchange: () => { value = sel.value; set(sel.value, sel.selectedOptions[0].textContent); } }, h('option', { value: '' }, 'Standard')), fill = async () => { const l = (await presses()).filter((p) => p.key !== 'pc:' + STANDARD); sel.replaceChildren(h('option', { value: '' }, 'Standard'), ...l.map((p) => h('option', { value: p.key }, p.name)), ...(value && !l.some((p) => p.key === value) ? [h('option', { value }, 'Not on this computer')] : [])); sel.value = value ?? ''; }; fill();
  return h('div', { class: 'press' }, sel, h('button', { type: 'button', class: 'plain', onclick: () => file.click() }, 'Load a profile\u2026'), file);
}

// ---- mixing ----
const NAMES = [['Cyan', 'c'], ['Magenta', 'm'], ['Yellow', 'y'], ['Black', 'k']];
/** Four sliders. `pick` gets the finished colour, `live` one to show while sliding. */
export function inkSliders(hex, pick, live) {
  const v = inksOf(hex ?? '#000000').map(Math.round), sum = h('p', { class: 'note inksum', role: 'status' }), dot = h('i', { class: 'inkdot' }), show = () => { const t = v.reduce((a, b) => a + b), c = shown(v); dot.style.background = c; sum.textContent = t > 300 ? `${t}% ink in total. Many presses take 300% at most, so ask your printing company.` : `${t}% ink in total`; sum.classList.toggle('warn', t > 300); return c; };
  const line = ([name, k], i) => { const set = (x, done) => { v[i] = Math.max(0, Math.min(100, Math.round(x) || 0)); bar.value = box.value = String(v[i]); bar.style.setProperty('--at', v[i] + '%'); const c = show(); if (done) pick(useInk([...v])); else live?.(c); }, bar = h('input', { type: 'range', min: '0', max: '100', step: '1', value: String(v[i]), 'aria-label': `${name}, slider`, oninput: () => set(+bar.value), onchange: () => set(+bar.value, true) }), box = h('input', { type: 'number', min: '0', max: '100', step: '1', value: String(v[i]), 'aria-label': `${name} in percent`, onchange: () => set(+box.value, true) }); bar.style.setProperty('--at', v[i] + '%'); return h('div', { class: 'ink ' + k }, h('b', { title: name }, k.toUpperCase()), bar, box); };
  const lines = NAMES.map(line); show(); return h('div', { class: 'inks' }, h('div', { class: 'inkhead' }, dot, h('h4', {}, 'Inks')), lines, sum);
}
/** A field for one colour, such as an end of a gradient: the usual colour box, or inks in CMYK mode. `room` is where the sliders appear. */
export function colorField(label, value, pick, room) {
  if (!inkMode()) return h('label', { class: 'field' }, h('span', {}, label), h('input', { type: 'color', value, onchange: (e) => pick(e.target.value) }));
  const b = h('button', { type: 'button', class: 'inkbtn', style: `background:${value}`, 'aria-label': `${label}: inks`, onclick: () => room.replaceChildren(inkSliders(value, (c) => { value = c; b.style.background = c; pick(c); }, (c) => { b.style.background = c; })) }, icon('palette', 16)); return h('div', { class: 'field' }, h('span', {}, label), b);
}
