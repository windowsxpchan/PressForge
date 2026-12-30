/* Hands the program's own files to its window through a private address (no web server, no open port). SPDX-License-Identifier: AGPL-3.0-only */
const { app, protocol, net } = require('electron'), path = require('path'), { pathToFileURL } = require('url'), fs = require('fs');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.wasm': 'application/wasm', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json', '.txt': 'text/plain; charset=utf-8' };
protocol.registerSchemesAsPrivileged([{ scheme: 'pressforge', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }]);
/** Openclipart does not let other pages read its answers, so the program asks for them. Only these four addresses can be reached. */
async function clip(what, q) {
  const [kind, id] = what.split('/'), C = 'https://openclipart.org', to = kind === 'search' ? `${C}/search/?${new URLSearchParams({ p: String(Math.max(1, Math.min(500, parseInt(q.get('p'), 10) || 1))), query: (q.get('q') ?? '').slice(0, 100) })}` : /^\d{1,9}$/.test(id ?? '') ? { thumb: `${C}/image/200px/${id}`, png: `${C}/image/800px/${id}`, svg: `${C}/download/${id}` }[kind] : null;
  if (!to) return new Response('', { status: 404 }); try { const r = await net.fetch(to, { credentials: 'omit', signal: AbortSignal.timeout(20000) }); return new Response(r.ok ? r.body : '', { status: r.ok ? 200 : 502, headers: { 'content-type': { search: 'text/plain; charset=utf-8', thumb: 'image/png', png: 'image/png' }[kind] ?? 'application/octet-stream', 'content-security-policy': "default-src 'none'", 'x-content-type-options': 'nosniff', 'cache-control': 'max-age=3600' } }); } catch { return new Response('', { status: 502 }); }
}
/** NASA's pictures, for the same reason. Only JPEG and PNG files of its picture library can be reached. */
async function nasa(rel) {
  if (!/^[\w.,()&' ~+-]{1,200}\/[\w.,()&' ~+-]{1,220}\.(jpe?g|png)$/i.test(rel) || rel.includes('..')) return new Response('', { status: 404 });
  try { const r = await net.fetch('https://images-assets.nasa.gov/image/' + rel.split('/').map(encodeURIComponent).join('/'), { credentials: 'omit', signal: AbortSignal.timeout(30000) }); return new Response(r.ok ? r.body : '', { status: r.ok ? 200 : 502, headers: { 'content-type': /png$/i.test(rel) ? 'image/png' : 'image/jpeg', 'content-security-policy': "default-src 'none'", 'x-content-type-options': 'nosniff' } }); } catch { return new Response('', { status: 502 }); }
}
/** Serves files under root. `pages` holds short-lived print documents by id. */
app.commandLine.appendSwitch('enable-features', 'SharedArrayBuffer'); // lets the background remover use several processor cores
exports.serve = (root, pages = new Map()) => protocol.handle('pressforge', async (req) => {
  const u = new URL(req.url); if (u.hostname !== 'app') return new Response('', { status: 404 });
  const rel = decodeURIComponent(u.pathname).replace(/^\/+/, '');
  if (rel.startsWith('print/')) { const p = pages.get(rel.slice(6)); // the document itself, or one of its pictures
    if (p && typeof p !== 'string') return new Response(p.data, { headers: { 'content-type': p.mime, 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; img-src data:" } }); return p ? new Response(p, { headers: { 'content-type': TYPES['.html'], 'content-security-policy': "default-src 'none'; img-src data: blob: pressforge://app/print/; font-src data:; style-src 'unsafe-inline'" } }) : new Response('', { status: 404 }); }
  if (rel.startsWith('clip/')) return clip(rel.slice(5), u.searchParams);
  if (rel.startsWith('nasa/')) return nasa(rel.slice(5));
  const file = path.resolve(root, rel); if (!file.startsWith(path.resolve(root) + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return new Response('', { status: 404 });
  const r = await net.fetch(pathToFileURL(file).href); return new Response(r.body, { headers: { 'content-type': TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream', 'cache-control': 'no-cache', ...(/cutout-worker\.js$|ort-wasm.*\.mjs$/.test(file) && { 'content-security-policy': "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'" }) } });
});
