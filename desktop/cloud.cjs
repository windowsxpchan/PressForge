/* Signs in to a Nextcloud server and reads and writes files there. The window never sees the password. SPDX-License-Identifier: AGPL-3.0-only */
const crypto = require('crypto'), fs = require('fs'), path = require('path'), net = require('net'), os = require('os'), KINDS = { pforge: 'design', pub: 'design', ai: 'design', pdf: 'design', pptx: 'design', ppt: 'design', png: 'picture', jpg: 'picture', jpeg: 'picture', gif: 'picture', webp: 'picture', svg: 'picture', bmp: 'picture' };
const LIMIT = 1e9, LONG = 15 * 60e3, say = (m, code) => Object.assign(new Error(m), { code });
/** True for this computer and for addresses that only exist inside a home or office network. */
const local = (h) => { h = h.replace(/^\[|\]$/g, ''); return h === 'localhost' || h === '::1' || /\.(local|lan|home\.arpa|internal|localhost)$/.test(h) || (net.isIPv4(h) && /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h)); };
/** Turns whatever was typed or pasted into the server's own address. */
function address(text) {
  let t = String(text ?? '').trim(); if (!t) throw say('Type the address of your Nextcloud first.'); if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(t)) t = 'https://' + t; let u; try { u = new URL(t); } catch { throw say('That does not look like a web address.'); }
  if (!['http:', 'https:'].includes(u.protocol) || u.username || u.password) throw say('Type only the address, such as cloud.example.com.');
  if (u.protocol === 'http:' && !local(u.hostname)) throw say('That address is not encrypted (http). Use the https address, so your sign-in stays private.');
  return u.origin + u.pathname.replace(/\/(index\.php|apps|login|settings|remote\.php|s|f)(\/.*)?$/, '').replace(/\/+$/, '');
}
const clean = (p) => { const parts = String(p ?? '').split('/').filter(Boolean); if (parts.some((s) => s === '.' || s === '..' || s.length > 250 || /[\x00-\x1f\\]/.test(s))) throw say('That is not a valid place.'); return parts; };
const text = (s) => s.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (m, x, d, n) => (x ? String.fromCodePoint(parseInt(x, 16)) : d ? String.fromCodePoint(+d) : { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[n] ?? m));
/** The files and folders in a WebDAV answer. */
function listing(xml, root) {
  const out = []; for (const [, r] of xml.matchAll(/<(?:[\w-]+:)?response(?:\s[^>]*)?>([\s\S]*?)<\/(?:[\w-]+:)?response>/g)) {
    const get = (n) => { const m = new RegExp(`<(?:[\\w-]+:)?${n}(?:\\s[^>]*)?>([\\s\\S]*?)</(?:[\\w-]+:)?${n}>`).exec(r); return m ? text(m[1].trim()) : ''; };
    let p; try { p = decodeURIComponent(new URL(get('href'), 'http://x').pathname); } catch { continue; } if (!p.startsWith(root)) continue; p = p.slice(root.length).replace(/^\/|\/$/g, '');
    const name = p.split('/').pop(), folder = /<(?:[\w-]+:)?collection\b/.test(r); out.push({ path: p, name, kind: folder ? 'folder' : KINDS[name.split('.').pop().toLowerCase()] ?? 'other', size: +get('getcontentlength') || 0, time: Date.parse(get('getlastmodified')) || 0, etag: get('getetag'), perm: get('permissions'), given: /<(?:[\w-]+:)?share-type>/.test(r) });
  } return out;
}
exports.address = address; exports.listing = listing;

/** Answers the window. Messages meant for people go across as { error }. */
exports.register = (ipc, trusted, c) => ipc.handle('cloud', async (e, what, ...a) => { if (!trusted(e)) throw new Error('Not allowed.'); if (!['state', 'start', 'cancel', 'signOut', 'list', 'read', 'save', 'folder', 'ways', 'peek', 'here', 'sharees', 'shares', 'share', 'unshare'].includes(what)) throw new Error('Not allowed.'); try { return { ok: await c[what](...a) }; } catch (x) { return { error: x.message, code: x.code }; } });

/** `seal` and `unseal` lock the password with the Windows account, or are null when that is not possible. */
exports.cloud = ({ fetch, dir, seal, unseal, show, wait = 2000 }) => {
  const file = path.join(dir, 'nextcloud.json'); let me = null, turn = 0;
  try { const k = JSON.parse(fs.readFileSync(file, 'utf8')); me = { server: address(k.server), id: k.id, user: k.user, name: k.name, pass: unseal(Buffer.from(k.pass, 'base64')) }; if (!me.id || !me.pass) me = null; } catch { /* not signed in */ }
  const state = () => (me ? { on: true, server: me.server, host: me.server.replace(/^https?:\/\//, ''), name: me.name, kept: !!seal } : { on: false });
  const forget = () => { me = null; fs.rmSync(file, { force: true }); };
  // Redirects are refused: the password must never follow one to another address.
  const go = async (url, o = {}, ms = 25000) => { try { return await fetch(url, { redirect: 'error', credentials: 'omit', cache: 'no-store', ...o, headers: { 'user-agent': 'PressForge', 'ocs-apirequest': 'true', ...o.headers }, signal: AbortSignal.timeout(ms) }); } catch (e) { throw say(e.name === 'TimeoutError' ? 'Your Nextcloud took too long to answer.' : /CERT|SSL/i.test(e.message) ? 'The security certificate of that server is not valid, so PressForge did not connect.' : /redirect/i.test(e.message) ? 'That address passes visitors on to another one. Copy the address from your browser while your Nextcloud is open.' : 'Your Nextcloud could not be reached. Check the address and your connection.', 'offline'); } };
  const call = async (url, o = {}, ms) => {
    if (!me) throw say('Sign in to your Nextcloud first.', 'signin'); const who = me, r = await go(url, { ...o, headers: { ...o.headers, authorization: 'Basic ' + Buffer.from(`${who.user}:${who.pass}`).toString('base64') } }, ms);
    if (r.status === 401) { r.body?.cancel(); if (me === who) forget(); throw say('Your Nextcloud no longer accepts this sign-in. Please sign in again.', 'signin'); } return r;
  };
  const why = (r) => say({ 403: 'Your Nextcloud does not let you do that here.', 404: 'That file or folder is no longer there.', 409: 'The folder for this file is no longer there.', 413: 'That file is larger than your Nextcloud accepts.', 423: 'That file is locked right now. Try again in a moment.', 429: 'Your Nextcloud is busy. Try again in a few minutes.', 503: 'Your Nextcloud is in maintenance or busy. Try again later.', 507: 'Your Nextcloud is full.' }[r.status] ?? `Your Nextcloud answered with an error (${r.status}).`, r.status);
  const root = () => `${me?.server}/remote.php/dav/files/${encodeURIComponent(me?.id)}`, at = (p) => root() + clean(p).map((s) => '/' + encodeURIComponent(s)).join('');
  const tag = (r) => r.headers.get('oc-etag') || r.headers.get('etag') || '';
  // ---- working together: a design's others are found through small empty files beside it, named after the design and the person ----
  const ASK = '<?xml version="1.0"?><d:propfind xmlns:d="DAV:" xmlns:oc="http://owncloud.org/ns"><d:prop><d:resourcetype/><d:getcontentlength/><d:getlastmodified/><d:getetag/><oc:permissions/><oc:share-types/></d:prop></d:propfind>', short = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 12), HERE = 45e3, touched = new Map();
  const look = async (p, depth) => { const r = await call(at(p) + (depth ? '/' : ''), { method: 'PROPFIND', headers: { depth: String(depth), 'content-type': 'application/xml' }, body: ASK }); if (r.status !== 207) { r.body?.cancel(); throw why(r); } return { now: Date.parse(r.headers.get('date')) || Date.now(), l: listing(await r.text(), decodeURIComponent(new URL(root()).pathname)) }; };
  const upOf = (p) => clean(p).slice(0, -1).join('/'), self = () => short(`${me.server} ${me.id} ${os.hostname()}`), mark = (p) => `.pf-${short(clean(p).pop())}-`, spot = (p) => [upOf(p), mark(p) + self() + '-' + Buffer.from([...me.name].slice(0, 30).join('')).toString('base64url')].filter(Boolean).join('/');
  const touch = async (p, gone) => { const r = await call(at(spot(p)), { method: 'PUT', headers: { 'content-type': 'application/octet-stream', ...(gone && { 'x-oc-mtime': '946684800' }) }, body: '' }, 8000); r.body?.cancel(); return r.ok; };
  const ocs = async (where, o = {}) => { const r = await call(`${me?.server}/ocs/v2.php/apps/files_sharing/api/v1/${where}${where.includes('?') ? '&' : '?'}format=json`, o); const j = await r.json().catch(() => null); if (!r.ok) throw say(j?.ocs?.meta?.message || why(r).message, r.status); return j?.ocs?.data; };
  return {
    state,
    /** Whether others can reach this design, and whether they could also see files beside it. */
    async ways(p) { const [f] = (await look(p, 0)).l, one = (x) => !!x && (x.given || /[SM]/.test(x.perm)); if (!f) throw say('That file or folder is no longer there.', 404); let beside = false; for (let u = clean(p).slice(0, -1); u.length && !beside; u = u.slice(0, -1)) beside = one((await look(u.join('/'), 0)).l[0]); return { shared: beside || one(f), beside, edit: !f.perm || /W/.test(f.perm) }; },
    /** The state of the file and who else has it open. Also says that this person is here. */
    async peek({ path: p, beside }) {
      const name = clean(p).pop(); if (beside && Date.now() - (touched.get(p) ?? 0) > 15e3) { touched.set(p, Date.now()); await touch(p).catch(() => {}); } const { l, now } = await look(beside ? upOf(p) : p, beside ? 1 : 0), f = l.find((x) => x.name === name && x.kind !== 'folder'); if (!f) throw say('That file is no longer there.', 404);
      const people = l.filter((x) => x.name.startsWith(mark(p)) && now - x.time < HERE).map((x) => { const [, , id, ...n] = x.name.split('-'); return { id, name: Buffer.from(n.join('-'), 'base64url').toString() }; }).filter((x) => x.id !== self() && x.name).sort((a, b) => a.id.localeCompare(b.id)); return { etag: f.etag, people };
    },
    async here({ path: p, gone }) { touched.delete(p); return touch(p, gone); },
    async sharees(q) { const d = await ocs(`sharees?itemType=file&perPage=8&lookup=false&search=${encodeURIComponent(String(q).slice(0, 80))}`), out = new Map(); for (const [k, group] of [['users', false], ['groups', true]]) for (const x of [...(d?.exact?.[k] ?? []), ...(d?.[k] ?? [])]) if (x.value?.shareWith && x.value.shareWith !== me.id) out.set(k + x.value.shareWith, { id: String(x.value.shareWith), name: String(x.label ?? x.value.shareWith), group }); return [...out.values()].slice(0, 8); },
    async shares(p) { return (await ocs(`shares?path=${encodeURIComponent('/' + clean(p).join('/'))}`) ?? []).filter((s) => [0, 1].includes(+s.share_type)).map((s) => ({ id: String(s.id), name: String(s.share_with_displayname || s.share_with), edit: !!(+s.permissions & 2) })); },
    /** Lets a person or group read and change this one file, and not pass it on. */
    async share({ path: p, who, group }) { await ocs('shares', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ path: '/' + clean(p).join('/'), shareType: group ? '1' : '0', shareWith: String(who), permissions: '3' }).toString() }); return true; },
    async unshare(id) { if (!/^\d+$/.test(id)) throw say('Unknown share.'); await ocs('shares/' + id, { method: 'DELETE' }); return true; },
    /** Opens the server's own sign-in page in the browser and waits until it is done there. */
    async start(where) {
      const mine = ++turn, server = address(where); let r = await go(`${server}/index.php/login/v2`, { method: 'POST' }); const j = r.ok ? await r.json().catch(() => null) : (r.body?.cancel(), null), flow = /\/login\/v2\/flow\/([\w-]{20,300})$/.exec(j?.login ?? '')?.[1], token = j?.poll?.token;
      if (!flow || typeof token !== 'string') throw say(r.status === 429 ? 'Your Nextcloud is busy. Try again in a few minutes.' : 'No Nextcloud was found at that address.'); if (mine !== turn) return null;
      const page = `${server}/index.php/login/v2/flow/${flow}`; await show(page); const end = Date.now() + 19 * 60e3;
      while (Date.now() < end) {
        await new Promise((ok) => setTimeout(ok, wait)); if (mine !== turn) return null; try { r = await go(`${server}/index.php/login/v2/poll`, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ token }).toString() }); } catch (e) { if (e.code === 'offline') continue; throw e; }
        if (!r.ok) { r.body?.cancel(); if (r.status === 404 || r.status >= 429) continue; throw why(r); }
        const k = await r.json(); if (!k.loginName || !k.appPassword) throw say('Your Nextcloud did not finish the sign-in. Try again.');
        me = { server, user: k.loginName, id: k.loginName, name: k.loginName, pass: k.appPassword }; if (mine !== turn) { await this.signOut(); return null; }
        // Files live under the account's id, which is not always the name used to sign in.
        try { const u = await call(`${server}/ocs/v2.php/cloud/user?format=json`), d = u.ok ? (await u.json()).ocs?.data : null; if (d?.id) { me.id = String(d.id); me.name = String(d['display-name'] ?? d.displayname ?? d.id); } } catch (e) { if (!me) throw e; }
        if (seal) { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(file, JSON.stringify({ server, user: me.user, id: me.id, name: me.name, pass: seal(me.pass).toString('base64') })); } return state();
      } throw say('The sign-in took too long. Try again.');
    },
    cancel() { turn++; },
    /** Also tells the server to throw the password away. */
    async signOut() { turn++; if (!me) return { ...state(), gone: true }; let gone = false; try { const r = await call(`${me.server}/ocs/v2.php/core/apppassword`, { method: 'DELETE' }, 8000); gone = r.ok; r.body?.cancel(); } catch (e) { gone = e.code === 'signin'; } forget(); return { ...state(), gone }; },
    async list(p) {
      const r = await call(at(p) + '/', { method: 'PROPFIND', headers: { depth: '1', 'content-type': 'application/xml' }, body: '<?xml version="1.0"?><d:propfind xmlns:d="DAV:"><d:prop><d:resourcetype/><d:getcontentlength/><d:getlastmodified/><d:getetag/></d:prop></d:propfind>' }); if (r.status !== 207) { r.body?.cancel(); throw why(r); }
      const here = clean(p).join('/'); return listing(await r.text(), decodeURIComponent(new URL(root()).pathname)).filter((f) => f.path !== here && f.name && !f.name.startsWith('.')).sort((a, b) => (b.kind === 'folder') - (a.kind === 'folder') || a.name.localeCompare(b.name, undefined, { numeric: true }));
    },
    async read(p) { const r = await call(at(p), {}, LONG); if (!r.ok) { r.body?.cancel(); throw why(r); } if (+r.headers.get('content-length') > LIMIT) { r.body?.cancel(); throw say('That file is too large to open.'); } return { name: clean(p).pop(), path: clean(p).join('/'), etag: tag(r), data: Buffer.from(await r.arrayBuffer()) }; },
    /** Never writes over something it has not seen: without `etag` the file must be new, with it unchanged. `force` skips that. */
    async save({ path: p, data, etag, force }) {
      const to = clean(p); if (!/\.(pforge|pub|pdf|png)$/i.test(to.at(-1) ?? '')) throw say('Unknown file type.');
      const r = await call(at(p), { method: 'PUT', headers: { 'content-type': 'application/octet-stream', ...(force ? {} : etag ? { 'if-match': etag } : { 'if-none-match': '*' }) }, body: Buffer.from(data) }, LONG); r.body?.cancel(); if (r.status === 412) return { clash: etag ? 'changed' : 'exists' }; if (!r.ok) throw why(r); return { path: to.join('/'), etag: tag(r) };
    },
    async folder(p) { const r = await call(at(p), { method: 'MKCOL' }); r.body?.cancel(); if (r.status === 405) throw say('There is already something with that name.'); if (!r.ok) throw why(r); return true; },
  };
};
