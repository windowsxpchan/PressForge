/* Makes docs/try/, the light version of PressForge on the website, from the program's own files.
 * Usage: ELECTRON_RUN_AS_NODE=1 electron tools/web.cjs. Run it again with each release. SPDX-License-Identifier: AGPL-3.0-only */
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..'), APP = path.join(ROOT, 'app'), OUT = path.join(ROOT, 'docs/try');
// Left out: the background remover (59 MB), the program's Windows icon and the way to build PressForge into other sites.
const SKIP = new Set(['vendor', 'icons/pressforge.ico', 'js/cutout-worker.js', 'api.js']), all = (d = '') => fs.readdirSync(path.join(APP, d), { withFileTypes: true }).flatMap((e) => { const p = d ? `${d}/${e.name}` : e.name; return SKIP.has(p) ? [] : e.isDirectory() ? all(p) : [p]; });
fs.rmSync(OUT, { recursive: true, force: true }); const files = all();
for (const f of files) { const to = path.join(OUT, f), text = /\.(js|css|html|svg)$/.test(f); fs.mkdirSync(path.dirname(to), { recursive: true }); const b = fs.readFileSync(path.join(APP, f)); fs.writeFileSync(to, text ? b.toString().replace(/\r\n/g, '\n') : b); }
// Every module that is needed at once, so the browser fetches them side by side.
const seen = new Set(), walk = (f) => { if (seen.has(f)) return; seen.add(f); for (const m of fs.readFileSync(path.join(OUT, f), 'utf8').matchAll(/^\s*(?:import|export)\s[^;]*?from\s+'(\.[^']+)'|^import\s+'(\.[^']+)'/gm)) walk(path.posix.join(path.posix.dirname(f), m[1] ?? m[2])); }; walk('js/main.js');
const version = fs.readFileSync(path.join(APP, 'js/main.js'), 'utf8').match(/VERSION = '([\d.]+)'/)[1], page = path.join(OUT, 'index.html'); let t = fs.readFileSync(page, 'utf8'); const put = (a, b) => { if (t.split(a).length !== 2) throw new Error('index.html has changed: ' + a); t = t.replace(a, () => b); };
put('<html lang="en">', `<html lang="en" data-web="https://github.com/windowsxpchan/PressForge/releases/download/v${version}/PressForge-Setup-${version}.exe">`);
put('<title>PressForge</title>', '<title>Try PressForge in your browser</title><meta name="description" content="Try the PressForge page designer in your browser. No account and nothing to install. Start from a template or open a Publisher file."><link rel="canonical" href="https://windowsxpchan.github.io/PressForge/try/">');
put('</head>', `<link rel="stylesheet" href="css/web.css">${[...seen].map((f) => `<link rel="modulepreload" href="${f}">`).join('')}</head>`);
put('<script src="js/boot.js"></script>', '<script src="js/boot.js"></script>\n<div id="webload" role="status"><img src="icons/pressforge.svg" alt="" width="64" height="64">Opening PressForge\u2026<noscript>PressForge needs JavaScript.</noscript></div>');
put('src="js/main.js"', 'src="js/webstart.js"'); fs.writeFileSync(page, t); console.log(`docs/try: ${files.length} files, ${seen.size} modules at once, version ${version}`);
