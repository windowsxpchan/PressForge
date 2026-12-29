/* Your Nextcloud inside PressForge: signing in, browsing, opening and saving. SPDX-License-Identifier: AGPL-3.0-only */
import { app, emit, on, snapshot } from './state.js';
import { h, icon, modal, toast, ago } from './dom.js';
import { openBytes, packDoc } from './files.js';

const desk = globalThis.pressforgeDesktop?.cloud, last = 'pf-cloud-folder'; let S = { on: false };
export const cloudReady = () => !!desk && !app.embed;
export const cloudState = () => S;
/** Calls the desktop part. Its answers are { ok } or { error, code }, so messages arrive as they were written. */
export const ask = async (what, ...a) => { const r = await desk.call(what, ...a); if (r.error) { if (r.code === 'signin') tell({ on: false, server: S.server }); throw Object.assign(new Error(r.error), { code: r.code }); } return r.ok; };
const tell = (s) => { if (JSON.stringify(s) !== JSON.stringify(S)) { S = s; emit('cloud'); } };
export const loadCloud = async () => { if (cloudReady()) tell(await ask('state')); };
const folderNow = () => { try { return localStorage.getItem(last) ?? ''; } catch { return ''; } }, keepFolder = (p) => { try { localStorage.setItem(last, p); } catch { /* not kept */ } };
const sizeOf = (n) => (n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`), join = (a, b) => (a ? a + '/' + b : b);
const safe = (s) => (s || 'design').replace(/[\\/:*?"<>|\s\x00-\x1f]+/g, ' ').trim().replace(/^\.+/, '').slice(0, 100) || 'design';

export async function signOut() { const r = await ask('signOut'); tell({ on: false }); toast(r.gone ? 'Signed out of Nextcloud.' : 'Signed out on this computer. Your Nextcloud could not be told, so also remove PressForge there, under Settings, Security.', r.gone ? 3000 : 9000); }

/** The sign-in form, with what it waits for. `done` runs once signed in. */
export function signIn(done = () => {}) {
  const box = h('div', { class: 'cloudin' }); let busy = 0;
  const form = (address = '', wrong = '') => {
    const i = h('input', { type: 'text', class: 'wide', placeholder: 'cloud.example.com', value: address, 'aria-label': 'Address of your Nextcloud', autocomplete: 'off', spellcheck: 'false' });
    const f = h('form', { onsubmit: async (e) => { e.preventDefault(); const at = i.value, mine = ++busy; waiting(at); try { const s = await ask('start', at); if (mine !== busy || !s) return; tell(s); toast(`Signed in as ${s.name}.`); done(); } catch (x) { if (mine === busy) { form(at, x.message); box.querySelector('input').focus(); } } } }, h('label', { class: 'field' }, h('span', {}, 'Address of your Nextcloud'), i), h('button', { type: 'submit', class: 'primary' }, 'Sign in'));
    box.replaceChildren(h('i', { class: 'cloudpic' }, icon('cloud', 46)), h('h3', {}, 'Your designs, on your own server'), h('p', {}, 'Open and save designs in your Nextcloud, and use the pictures you keep there.'), f, wrong && h('p', { class: 'wrong', role: 'alert' }, wrong), h('small', {}, 'You sign in on your server\u2019s own page in your browser. PressForge never sees your password.'));
  };
  const waiting = (at) => box.replaceChildren(h('i', { class: 'cloudpic wait' }, icon('cloud', 46)), h('h3', {}, 'Finish in your browser'), h('p', { role: 'status' }, 'Your Nextcloud opens there. Sign in and choose Grant access, then come back. This page carries on by itself.'), h('button', { type: 'button', class: 'plain', onclick: () => { busy++; ask('cancel'); form(at); } }, 'Cancel'));
  form(S.server ?? ''); box.stop = () => { if (box.querySelector('.wait')) ask('cancel'); busy++; }; return box;
}

/** Folders and files. `want` is 'design' or 'picture'; `pick` gets a file. */
export function browser({ want = 'design', pick, folders = false, moved = () => {} }) {
  const crumbs = h('nav', { class: 'crumbs', 'aria-label': 'Folder' }), list = h('div', { class: 'cloudlist' }), box = h('div', { class: 'cloudfiles' }, crumbs, list); let at = '', turn = 0;
  const go = async (p, first = false) => {
    const mine = ++turn; list.classList.add('busy'); let l; try { l = await ask('list', p); } catch (e) { if (mine !== turn) return; if (first && p && e.code === 404) return go(''); list.classList.remove('busy'); return list.replaceChildren(h('p', { class: 'wrong', role: 'alert' }, e.message), h('button', { type: 'button', class: 'plain', onclick: () => go(p) }, 'Try again')); } if (mine !== turn) return;
    at = p; keepFolder(p); moved(p, l); list.classList.remove('busy'); const parts = p.split('/').filter(Boolean); crumbs.replaceChildren(h('button', { type: 'button', onclick: () => go('') }, icon('cloud', 17), 'Nextcloud'), ...parts.flatMap((s, i) => [icon('chev-right', 14), h('button', { type: 'button', onclick: () => go(parts.slice(0, i + 1).join('/')) }, s)]));
    const show = l.filter((f) => f.kind === 'folder' || f.kind === want), rest = l.length - show.length;
    list.replaceChildren(...show.map((f, i) => h('button', { type: 'button', class: 'cfile ' + f.kind, style: `--i:${Math.min(i, 20)}`, 'data-path': f.path, disabled: folders && f.kind !== 'folder', onclick: () => (f.kind === 'folder' ? go(f.path) : pick(f)) }, h('i', {}, icon({ folder: 'folder', picture: 'picture' }[f.kind] ?? 'file', 24)), h('b', {}, f.name), h('small', {}, f.kind === 'folder' ? 'Folder' : [sizeOf(f.size), f.time && ago(f.time)].filter(Boolean).join(', ')))), !show.length && h('p', { class: 'note' }, want === 'picture' ? 'No pictures in this folder.' : 'No designs in this folder yet.'), rest > 0 && h('p', { class: 'note' }, `${rest} other file${rest > 1 ? 's' : ''} not shown.`));
    [...list.childNodes].forEach((n) => n.nodeType === 3 && n.remove());
  };
  box.go = go; box.where = () => at; go(folderNow(), true); return box;
}
/** The page on the start screen: sign in, or your files. */
export function cloudPage(opened) {
  const box = h('div', { class: 'cloudpage' }); let part = null;
  const draw = () => { part?.stop?.(); part = S.on ? browser({ pick: async (f) => { if (box.dataset.busy) return; box.dataset.busy = '1'; try { if (await openCloud(f)) opened(); } catch (e) { toast(e.message, 7000); } finally { delete box.dataset.busy; } } }) : signIn(draw); box.replaceChildren(...(S.on ? [h('div', { class: 'who' }, h('i', {}, (S.name || '?').slice(0, 1).toUpperCase()), h('div', {}, h('b', {}, S.name), h('small', {}, S.host)), h('button', { type: 'button', class: 'plain', onclick: async () => { await signOut(); draw(); } }, 'Sign out'))] : []), part); };
  draw(); box.stop = () => part?.stop?.(); return box;
}
export async function openCloud(f) { toast(`Opening ${f.name}\u2026`, 60000); try { const r = await ask('read', f.path), pf = /\.pforge$/i.test(r.name); await openBytes(new Uint8Array(r.data), r.name, pf ? { cloud: r.path, etag: r.etag } : null); return true; } finally { document.querySelectorAll('.toast').forEach((t) => t.remove()); } }

export const signedIn = (then) => { if (S.on) return then(); const form = signIn(() => { d.close(); then(); }), d = modal('Nextcloud', form, [], 'clouddlg'); d.addEventListener('close', () => form.stop()); };
/** Several pictures from Nextcloud, handed over as files. */
export function cloudPictures(use) {
  signedIn(() => { const chosen = new Map(), add = h('span', { class: 'note', role: 'status' }, 'Click the pictures you want.'), b = browser({ want: 'picture', pick: (f) => { chosen.has(f.path) ? chosen.delete(f.path) : chosen.set(f.path, f); mark(); }, moved: () => queueMicrotask(mark) }), mark = () => { b.querySelectorAll('.cfile.picture').forEach((e) => { const on = chosen.has(e.dataset.path); e.classList.toggle('on', on); e.setAttribute('aria-pressed', String(on)); }); add.textContent = chosen.size ? `${chosen.size} chosen` : 'Click the pictures you want.'; };
    modal('Pictures from Nextcloud', [b, add], [{ label: 'Import', primary: true, run: async () => { if (!chosen.size) { toast('Choose a picture first.'); return false; } const out = [], bad = []; toast('Fetching your pictures\u2026', 60000); for (const f of chosen.values()) try { const r = await ask('read', f.path); out.push(new File([r.data], r.name, { type: { png: 'image/png', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', bmp: 'image/bmp' }[r.name.split('.').pop().toLowerCase()] ?? 'image/jpeg' })); } catch (e) { bad.push(`${f.name}: ${e.message}`); } if (out.length) await use(out); if (bad.length) toast(bad.slice(0, 3).join(' '), 8000); } }, { label: 'Cancel' }], 'clouddlg wide'); });
}

// ---- saving ----
let since = false; on('change', () => { since = true; });
const settle = (doc, r) => { if (app.doc === doc) { app.handle = { cloud: r.path, etag: r.etag }; app.savedAt = Date.now(); app.savedBy = 'hand'; emit('saved'); } };
/** Sends the design. When the file there is not the one we know, the person decides. True once saved. */
async function send(p, etag) {
  const doc = app.doc; app.editor?.stop(); const snap = snapshot(), data = await packDoc(); let ok = false; since = false; // changes made while it travels still count as unsaved
  toast('Saving to Nextcloud\u2026', 6e5);
  try {
    let r = await ask('save', { path: p, data, etag }); if (r.clash) {
      document.querySelectorAll('.toast').forEach((t) => t.remove()); const name = p.split('/').pop(), what = await new Promise((done) => { let v = null; const d = modal(r.clash === 'exists' ? 'That name is taken' : 'Changed on Nextcloud', h('p', {}, r.clash === 'exists' ? `There is already a "${name}" in that folder.` : `"${name}" was changed or removed there since you opened it. Replacing it loses those changes.`), [{ label: 'Keep both', primary: true, run: () => { v = 'both'; } }, { label: 'Replace it', run: () => { v = 'over'; } }, { label: 'Cancel' }]); d.addEventListener('close', () => done(v)); });
      if (what === 'over') r = await ask('save', { path: p, data, force: true }); else if (what === 'both') { for (let n = 2; n < 60 && r.clash; n++) r = await ask('save', { path: p.replace(/\.pforge$/i, ` (${n}).pforge`), data }); if (r.clash) throw new Error('Choose another name.'); } else return false;
    } if (app.doc === doc && !since) app.dirty = false; settle(doc, r); app.synced?.(doc, r.path, snap); ok = true; toast(`Saved to Nextcloud as ${r.path.split('/').pop()}.`, 2600); return true;
  } finally { if (!ok) { document.querySelectorAll('.toast').forEach((t) => t.remove()); } }
}
/** For saving by itself: a file that changed there is left alone. */
app.saveRemoteQuietly = async (data, h) => { const r = await ask('save', { path: h.cloud, data, etag: h.etag }); if (r.clash) throw Object.assign(new Error('the file changed on Nextcloud since you opened it. Press Ctrl+S to choose what to keep.'), { clash: true }); return { cloud: r.path, etag: r.etag }; };
/** Ctrl+S on a design that came from Nextcloud. */
app.saveRemote = async () => { if (app.live?.on()) { app.editor?.stop(); if (await app.live.sync(true) && !app.dirty) { toast('Saved for everyone.', 1800); return true; } } return saveAlone(); };
const saveAlone = () => new Promise((done, no) => { if (S.on) return send(app.handle.cloud, app.handle.etag).then(done, no); let ok = false; const form = signIn(() => { ok = true; d.close(); send(app.handle.cloud, app.handle.etag).then(done, no); }), d = modal('Sign in to save', form, [], 'clouddlg'); d.addEventListener('close', () => { form.stop(); if (!ok) done(false); }); });
export function saveToCloud() {
  signedIn(() => { const name = h('input', { type: 'text', class: 'wide', value: safe(app.doc.title), 'aria-label': 'File name' }), b = browser({ folders: true, pick() {} });
    const make = () => { const n = h('input', { type: 'text', class: 'wide', value: 'Designs', 'aria-label': 'Folder name' }); modal('New folder', n, [{ label: 'Create', primary: true, run: async () => { try { const p = join(b.where(), safe(n.value)); await ask('folder', p); await b.go(p); } catch (e) { toast(e.message, 6000); return false; } } }, { label: 'Cancel' }]); n.select(); };
    modal('Save to Nextcloud', [h('div', { class: 'savename' }, h('label', { class: 'field' }, h('span', {}, 'File name'), name), h('button', { type: 'button', class: 'plain', onclick: make }, 'New folder')), b], [{ label: 'Save here', primary: true, run: async () => { try { return await send(join(b.where(), safe(name.value.replace(/\.pforge$/i, '')) + '.pforge')); } catch (e) { toast(e.message, 7000); return false; } } }, { label: 'Cancel' }], 'clouddlg wide'); });
}

