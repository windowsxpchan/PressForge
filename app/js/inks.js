/* CMYK mode: designs whose colours are printing inks. Every colour keeps a screen colour that stands for it, so the rest of
 * the program works as always; `doc.inks` holds the exact mix behind it in percent. SPDX-License-Identifier: AGPL-3.0-only */
import { app, on, emit, commit, urlOf } from './state.js';
import { h, icon, toast } from './dom.js';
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
export function useInk(ink) { app.doc.inks ??= {}; mix = null; return keepInk(app.doc.inks, shown(ink), ink); }

const seen = (hex) => { const k = cache.size > 4000 ? (cache.clear(), hex) : hex, i = app.doc.inks?.[hex], id = i ? hex + i : k; let c = cache.get(id); if (!c) cache.set(id, (c = hexOf(kit.toRgb(...now()(hex))))); return c; };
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
export function setInkMode(on) { app.editor?.stop(); if (on) app.doc.cmyk = { ...(app.prefs?.press && { press: app.prefs.press }) }; else { delete app.doc.cmyk; delete app.doc.inks; } commit(); emit('redraw'); }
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
