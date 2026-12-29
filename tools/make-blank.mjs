/* Makes app/blank.pub, the empty publication that new designs are saved into, from a sample file (Apache POI, Apache-2.0).
 * Run with Electron as Node: ELECTRON_RUN_AS_NODE=1 electron tools/make-blank.mjs. SPDX-License-Identifier: AGPL-3.0-only */
import fs from 'fs'; import { fileURLToPath } from 'url';
import { importPub } from '../app/js/pub/import.js'; import { exportPub } from '../app/js/pub/export.js'; import { readCfb, writeCfb } from '../app/js/pub/cfb.js';
const at = (p) => fileURLToPath(new URL('../' + p, import.meta.url)), src = new Uint8Array(fs.readFileSync(at('tests/fixtures/Simple.pub'))), { doc } = await importPub(src);
doc.pages = doc.pages.slice(0, 1); doc.pages[0].objects = []; doc.masters.forEach((m) => { m.objects = []; });
const c = readCfb((await exportPub(src, doc)).bytes);
// The sample's author is not the author of new designs.
for (const [n, d] of c.streams) if (/Summary/.test(n)) { const s = Buffer.from(d); for (const name of ['Nick Burch']) for (let i; (i = s.indexOf(name)) >= 0;) s.write('PressForge', i, 'latin1'); c.streams.set(n, new Uint8Array(s)); }
{ const h = Buffer.from(c.streams.get('Contents')), who = Buffer.from('Nick', 'utf16le'); for (let i; (i = h.indexOf(who)) >= 0;) h.write('User', i, 'utf16le'); c.streams.set('Contents', new Uint8Array(h)); }
const out = writeCfb(c); fs.writeFileSync(at('app/blank.pub'), out); const b = (await importPub(out)).doc; console.log(out.length, 'bytes,', b.pages.length, 'page,', b.pages[0].objects.length, 'objects,', Buffer.from(out).toString('latin1').replace(/\0/g, '').match(/Nick|Burch/) ?? 'no old names');
