/* Hands the program's own files to its window through a private address (no web server, no open port). SPDX-License-Identifier: AGPL-3.0-only */
const { protocol, net } = require('electron'), path = require('path'), { pathToFileURL } = require('url'), fs = require('fs');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json', '.txt': 'text/plain; charset=utf-8' };
protocol.registerSchemesAsPrivileged([{ scheme: 'pressforge', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }]);
/** Serves files under root. `pages` holds short-lived print documents by id. */
exports.serve = (root, pages = new Map()) => protocol.handle('pressforge', async (req) => {
  const u = new URL(req.url); if (u.hostname !== 'app') return new Response('', { status: 404 });
  const rel = decodeURIComponent(u.pathname).replace(/^\/+/, '');
  if (rel.startsWith('print/')) { const p = pages.get(rel.slice(6)); return p ? new Response(p, { headers: { 'content-type': TYPES['.html'], 'content-security-policy': "default-src 'none'; img-src data: blob:; style-src 'unsafe-inline'" } }) : new Response('', { status: 404 }); }
  const file = path.resolve(root, rel); if (!file.startsWith(path.resolve(root) + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return new Response('', { status: 404 });
  const r = await net.fetch(pathToFileURL(file).href); return new Response(r.body, { headers: { 'content-type': TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream', 'cache-control': 'no-cache' } });
});
