/* Fonts that are not installed in Windows: from Google Fonts, or brought along by a design. SPDX-License-Identifier: AGPL-3.0-only */
import { app, emit } from './state.js';
const desk = globalThis.pressforgeDesktop?.fonts, kept = new Map(), css = new Map();
export const googleReady = () => !!desk && !app.embed;
const ask = async (what, f) => { const r = await desk.call(what, f); if (r.error) throw new Error(r.error); return r.ok; };
/** Names of the fonts ready to use here. */
export const keptFonts = () => [...kept.keys()];
/** Makes a font known to this window. The first one of a name wins. */
export async function useFont({ family, files }) {
  if (kept.has(family) || !files?.length) return; const good = []; kept.set(family, good);
  for (const x of files) try { const f = new FontFace(family, x.data, { weight: String(x.weight), style: x.italic ? 'italic' : 'normal' }); await f.load(); document.fonts.add(f); good.push({ weight: x.weight, italic: !!x.italic, data: x.data instanceof Uint8Array ? x.data : new Uint8Array(x.data) }); } catch { /* a damaged file is left out */ }
  if (!good.length) kept.delete(family);
}
/** Settles once the fonts kept on this computer can be used. */
export const fontsReady = (async () => { if (googleReady()) for (const f of await ask('have')) await useFont(f); })().catch((e) => console.warn('Kept fonts could not be read', e));
export const catalogue = () => ask('catalogue');
export async function getFont(f) { await fontsReady; if (!kept.has(f)) await useFont(await ask('get', f)); if (!kept.has(f)) throw new Error('That font could not be used.'); emit('fonts'); }
const samples = new Map();
/** Shows a name in its own look, from a few letters only. */
export async function sampleOf(f) { if (kept.has(f)) return `"${f}"`; if (!samples.has(f)) samples.set(f, (async () => { const n = `pf ${f}`, face = new FontFace(n, new Uint8Array(await ask('sample', f))); await face.load(); document.fonts.add(face); return `"${n}"`; })()); return samples.get(f); }

/** Every font name a design uses. */
export function fontsIn(doc) { const s = new Set(); JSON.stringify([doc.pages, doc.masters, doc.stories, doc.styles], (k, v) => { if (k === 'font' && typeof v === 'string') s.add(v); return v; }); return [...s]; }
export const filesOf = (f) => kept.get(f) ?? [];
const b64 = (u8) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.replace(/^data:[^,]*/, 'data:font/ttf;base64')); r.onerror = no; r.readAsDataURL(new Blob([u8])); });
/** Style rules that carry the fonts inside an exported page. */
export async function fontCss(doc) { let out = ''; for (const f of fontsIn(doc)) if (kept.has(f)) { if (!css.has(f)) css.set(f, (await Promise.all(kept.get(f).map(async (x) => `@font-face{font-family:"${f.replace(/["\\<]/g, '')}";font-weight:${x.weight};font-style:${x.italic ? 'italic' : 'normal'};src:url(${await b64(x.data)})}`))).join('')); out += css.get(f); } return out; }
