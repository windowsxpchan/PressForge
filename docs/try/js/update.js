/* Tells you about new versions and installs them when you say so. SPDX-License-Identifier: AGPL-3.0-only */
import { h, icon, toast } from './dom.js';
import { prefs, toggle, row } from './settings.js';
const KEY = 'pf-update', DAY = 864e5, desk = globalThis.pressforgeDesktop?.update ? globalThis.pressforgeDesktop : null;
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; } }, keep = (o) => { try { localStorage.setItem(KEY, JSON.stringify({ ...load(), ...o })); } catch { /* private mode */ } };
const lines = (t) => t.split('\n').filter((l) => /^\s*[-*] /.test(l)).slice(0, 5).map((l) => l.replace(/^\s*[-*] /, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[*`_]{1,2}/g, '').trim());

/** The card in the corner. */
export function offer(info, d = desk) {
  document.querySelector('.updcard')?.remove(); const close = () => { card.classList.add('bye'); setTimeout(() => card.remove(), 220); }, body = h('div', {}), news = lines(info.notes);
  const link = h('a', { href: info.page, target: '_blank', rel: 'noopener' }, 'All the changes'), later = h('button', { type: 'button', class: 'plain', onclick: close }, 'Later');
  const card = h('section', { class: 'updcard', role: 'region', 'aria-label': 'Update' }, h('header', {}, h('i', {}, icon('download', 20)), h('div', {}, h('b', {}, `PressForge ${info.version} is ready`), h('small', {}, 'You choose when to update.'))), body);
  const ask = () => body.replaceChildren(...[news.length > 0 && h('ul', {}, news.map((n) => h('li', {}, n))), link, h('div', { class: 'rowbtns' }, info.canInstall ? h('button', { type: 'button', class: 'primary', onclick: get }, 'Update now') : h('a', { class: 'primary btnlink', href: info.page, target: '_blank', rel: 'noopener', onclick: close }, 'Get it from GitHub'), later, h('button', { type: 'button', class: 'skip', onclick: () => { keep({ skip: info.version }); close(); } }, 'Skip this version'))].filter(Boolean));
  const get = async () => {
    const bar = h('progress', { max: '100', value: '0', 'aria-label': 'Download' }), note = h('small', { role: 'status' }, `Downloading ${Math.max(1, Math.round(info.size / 1e6))} MB. You can keep working.`); body.replaceChildren(bar, note); d.update.onProgress((p) => { bar.value = p; });
    try { await d.update.get(); body.replaceChildren(h('small', { role: 'status' }, 'PressForge will close, update and open again. You are asked about unsaved changes first.'), h('div', { class: 'rowbtns' }, h('button', { type: 'button', class: 'primary', onclick: async () => { try { if (!(await d.update.apply())) throw new Error('The update could not be started. Download it again.'); } catch (e) { toast(clean(e), 7000); ask(); } } }, 'Restart and update'), later)); } catch (e) { toast(clean(e), 7000); ask(); }
  };
  ask(); document.body.append(card); return card;
}
const clean = (e) => e.message.replace(/^Error invoking remote method '[^']*': (Error: )?/, '');
export async function checkNow(quiet = false) {
  if (!desk) return null; const info = await desk.update.check(); keep({ time: Date.now() }); if (info.current) return info; if (!(quiet && load().skip === info.version)) offer(info); return info;
}
/** Looks once a day while the program is open. */
export function watchUpdates() { if (!desk) return; const look = () => { if (prefs.updates && !(Date.now() - (load().time ?? 0) < DAY) && !document.querySelector('.updcard')) checkNow(true).catch(() => {}); }; setTimeout(look, 6000); setInterval(look, 36e5); }
export const updateRows = () => { if (!desk) return []; const say = h('small', { role: 'status' }, 'PressForge asks GitHub for the latest version number. Nothing about you or your designs is sent.'), b = h('button', { type: 'button', class: 'plain', onclick: async () => { b.disabled = true; say.textContent = 'Checking…'; try { const i = await checkNow(); say.textContent = i.current ? 'You have the latest version.' : `PressForge ${i.version} is available.`; if (!i.current) document.querySelector('.setdlg')?.close(); } catch (e) { say.textContent = navigator.onLine ? clean(e) : 'You are offline.'; } b.disabled = false; } }, 'Check now'); const r = row('Updates', '', b); r.firstChild.append(say); return [r, toggle('updates', 'Look for updates once a day', 'You are always asked before anything is downloaded.')]; };
