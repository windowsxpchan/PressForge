/* Several people in one design on Nextcloud: fetches the others' changes every few seconds, sends one's own, and shows who is there.
 * SPDX-License-Identifier: AGPL-3.0-only */
import { app, on, emit, shared, takeIn, page } from './state.js';
import { h, icon, btn, modal, toast } from './dom.js';
import { ask, cloudReady, cloudState, saveToCloud, signedIn } from './cloud.js';
import { packDoc, unpackDoc, inTurn } from './files.js';

const NEAR = 4000, FAR = 15000, ALONE = 60000;
let L = null, timer = 0, soon = 0;
const busy = () => !!(app.editor || app.hold), others = () => [...new Map([...(L?.people ?? []), ...(L?.said && !L.beside && Date.now() - L.said.at < 120e3 ? [{ name: L.said.name, id: 'said' }] : [])].map((p) => [p.name, p])).values()];
/** True while changes travel by themselves. */
export const live = () => !!L?.on && app.doc === L.doc && cloudState().on;
/** False for people who may only look. */
export const canEdit = () => !live() || L.edit !== false;
app.live = { on: live, sync: () => round(true).finally(() => again()), now: () => inTurn(() => round(true)).finally(() => again()) }; // Back to the usual pace at once after a time without a connection.

const start = () => { clearTimeout(timer); clearTimeout(soon); soon = 0; const path = app.handle?.cloud; if (L?.path && L.path !== path) leave(L); if (!path || !cloudReady() || !cloudState().on) { L = null; emit('people'); return; } if (L?.path === path && L.doc === app.doc) return again(); L = { path, doc: app.doc, on: false, people: [], base: shared(), slow: 0, checked: 0 }; emit('people'); again(0); };
const leave = (l) => { if (l.beside && l.on) ask('here', { path: l.path, gone: true }).catch(() => {}); };
const again = (ms = !L?.on ? ALONE : L.off ? FAR : document.hidden ? FAR : NEAR) => { clearTimeout(timer); const l = L; if (l) timer = setTimeout(() => inTurn(() => (l === L ? round() : 0)).finally(() => { if (l === L) again(); }), ms); };
on('open', () => { L && leave(L); L = null; start(); }); on('cloud', start); on('saved', () => { if (app.handle?.cloud && (!L || L.path !== app.handle.cloud || L.doc !== app.doc)) start(); });
for (const n of ['focus', 'online']) addEventListener(n, () => { if (L) again(300); }); addEventListener('pagehide', () => L && leave(L));
on('change', () => { if (!live() || soon || L.taking) return; soon = setTimeout(() => { soon = 0; if (live()) { again(0); } }, Math.max(1200, L.slow * 2)); });
/** A version that is on the server now, as a starting point for bringing versions together. */
app.synced = (doc, path, snap) => { if (L && L.doc === doc && L.path === path) L.base = snap; };

/** One look at the server: take in what is new there, then send what is new here. */
async function round(send = false) {
  const l = L; if (!l || app.doc !== l.doc || !app.handle?.cloud) return false; const gone = () => l !== L || app.doc !== l.doc;
  try {
    if (!l.on || Date.now() - l.checked > ALONE) { const w = await ask('ways', l.path); if (gone()) return false; l.checked = Date.now(); const was = l.on; Object.assign(l, { on: w.shared, beside: w.beside, edit: w.edit }); if (was !== l.on) emit('people'); if (!l.on && !send) return false; }
    const p = await ask('peek', { path: l.path, beside: l.beside, page: 0 }); if (gone()) return false; l.off = false;
    const names = JSON.stringify(p.people); if (names !== JSON.stringify(l.people)) { l.people = p.people; emit('people'); }
    for (let n = 0; n < 5; n++) {
      if (n || p.etag !== app.handle.etag) { if (busy()) return false; if (!(await take(l, gone))) return false; }
      if (!app.dirty || !l.edit || busy() || !(send || !l.beside || others().length)) return true;
      const snap = shared(), t = Date.now(), data = await packDoc(app.doc, app.original, { by: { name: cloudState().name, time: t } }), r = await ask('save', { path: l.path, data, etag: app.handle.etag }); if (gone()) return false; l.slow = Date.now() - t;
      if (!r.clash) { l.base = snap; app.handle = { cloud: r.path, etag: r.etag }; if (shared() === snap) app.dirty = false; app.savedAt = Date.now(); app.savedBy = 'auto'; emit('saved'); return true; }
    } return false;
  } catch (e) { if (gone()) return false; if (!l.off && l.on) { l.off = true; emit('people'); } if (e.code === 404) { l.on = false; emit('people'); toast('This design is no longer at its place on Nextcloud. Save it again to keep your changes.', 9000); L = null; } if (send) throw e; return false; }
}
async function take(l, gone) {
  const r = await ask('read', l.path); if (gone()) return false; const { doc: theirs } = await unpackDoc(new Uint8Array(r.data)); if (gone() || busy()) return false; const { by } = theirs; delete theirs.by;
  l.taking = true; try { const { ids, base } = takeIn(l.base, theirs); l.base = base; app.handle = { cloud: r.path, etag: r.etag }; if (by?.name && by.name !== cloudState().name) l.said = { name: String(by.name).slice(0, 80), at: Date.now() }; emit('change'); emit('select'); emit('people'); emit('comments-in'); if (ids.length) emit('theirs', ids, l.said?.name ?? 'Someone'); } finally { l.taking = false; } return true;
}

// ---- who is here ---------------------------------------------------------------------------------
export const tint = (s) => { let n = 0; for (const c of s) n = (n * 31 + c.codePointAt(0)) % 360; return `hsl(${n} 62% 42%)`; }, initials = (s) => s.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => [...w][0]).join('').toUpperCase();
export function peopleBar() {
  const box = h('div', { id: 'people' }), draw = () => { if (!cloudReady()) return; const o = live() ? others() : []; box.replaceChildren(...o.slice(0, 4).map((p) => h('i', { class: 'person', style: `--c:${tint(p.name)}`, title: `${p.name} is in this design` }, initials(p.name))), ...(o.length > 4 ? [h('i', { class: 'person more', title: o.slice(4).map((p) => p.name).join(', ') }, `+${o.length - 4}`)] : []), btn('people', L?.off ? 'Work together (no connection, your changes are kept)' : 'Work together', together, { on: live() })); };
  on('people', draw); on('cloud', draw); draw(); return box;
}
/** Shows for a moment what someone else changed. */
on('theirs', (ids, name) => { const world = document.querySelector('#over'); if (!world) return; const show = ids.map((id) => document.querySelector(`#world [data-id="${CSS.escape(id)}"]`)).filter(Boolean).slice(0, 12); show.forEach((e, i) => { const b = e.getBoundingClientRect(), s = document.querySelector('#stage').getBoundingClientRect(), m = h('div', { class: 'theirs', style: `--c:${tint(name)};left:${b.left - s.left}px;top:${b.top - s.top}px;width:${b.width}px;height:${b.height}px` }, !i && h('span', {}, name)); document.querySelector('#stage').append(m); setTimeout(() => m.remove(), 2200); }); });

/** The window for inviting people. */
export function together() {
  if (!app.handle?.cloud) return modal('Work together', [h('p', {}, 'Share a design with other people on your Nextcloud, and change it at the same time. Everyone needs PressForge and an account there.'), h('p', {}, 'First, save this design to your Nextcloud.')], [{ label: 'Save to Nextcloud', primary: true, run: () => { saveToCloud(); } }, { label: 'Cancel' }]);
  signedIn(() => {
    const path = app.handle.cloud, list = h('div', { class: 'sharers' }), hits = h('div', { class: 'sharehits' }), said = h('p', { class: 'note', role: 'status' }), fail = (e) => { said.textContent = e.message; said.classList.add('wrong'); }, fine = (t) => { said.textContent = t; said.classList.remove('wrong'); };
    const fill = async () => { try { const l = await ask('shares', path); list.replaceChildren(...(l.length ? l.map((s) => h('div', { class: 'who' }, h('i', { style: `background:${tint(s.name)}` }, initials(s.name)), h('div', {}, h('b', {}, s.name), h('small', {}, s.edit ? 'Can edit' : 'Can view')), h('button', { type: 'button', class: 'plain', onclick: async () => { try { await ask('unshare', s.id); L && (L.checked = 0); fine(`${s.name} no longer has this design.`); fill(); } catch (e) { fail(e); } } }, 'Remove'))) : [h('p', { class: 'note' }, 'Not shared with anyone by name yet. People you share its folder with can also open it.')])); } catch (e) { list.replaceChildren(h('p', { class: 'note' }, e.code === 403 || e.code === 404 ? 'Only the owner can see and change who has this design.' : e.message)); } };
    let wait = 0, turn = 0; const find = h('input', { type: 'search', class: 'wide', placeholder: 'Name of a person or group', 'aria-label': 'Name of a person or group', autocomplete: 'off', oninput: () => { clearTimeout(wait); wait = setTimeout(async () => { const q = find.value.trim(), mine = ++turn; if (q.length < 2) return hits.replaceChildren(); try { const l = await ask('sharees', q); if (mine !== turn) return; fine(l.length ? '' : 'Nobody found with that name.'); hits.replaceChildren(...l.map((p) => h('button', { type: 'button', 'data-who': p.id, onclick: async () => { try { await ask('share', { path, who: p.id, group: p.group }); hits.replaceChildren(); find.value = ''; if (L) L.checked = 0; again(100); fine(`Shared with ${p.name}. They will find it in their Nextcloud.`); fill(); } catch (e) { fail(e); } } }, h('i', { style: `background:${tint(p.name)}` }, initials(p.name)), h('span', {}, p.name), h('small', {}, p.group ? 'Group' : p.id)))); } catch (e) { if (mine === turn) fail(e); } }, 300); } });
    modal('Work together', [h('p', {}, 'People you add can open this design in PressForge from their own Nextcloud. Everyone\u2019s changes arrive within a few seconds.'), find, hits, said, h('h3', {}, 'Who has it'), list, live() && h('p', { class: 'note' }, others().length ? `Here now: ${others().map((p) => p.name).join(', ')}.` : L.beside ? 'Nobody else has it open right now.' : 'You will see others here once they change something. Share the whole folder to see who has it open.')], [{ label: 'Done', primary: true }], 'sharedlg'); fill(); find.focus();
  });
}
