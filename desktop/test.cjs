/* Runs the test page and drives the real program window. Usage: electron desktop/test.cjs <engine|ui|cloud|fonts|together|show> <output folder>. The two parts are independent and can run at the same time. SPDX-License-Identifier: AGPL-3.0-only */
const { app, BrowserWindow, Menu } = require('electron'), path = require('path'), fs = require('fs');
const { serve } = require('./serve.cjs'), files = require('./files.cjs'), part = process.argv.at(-2), out = path.resolve(process.argv.at(-1)), ROOT = path.join(__dirname, '..');
app.setPath('userData', path.join(out, 'profile'));
app.on('window-all-closed', () => {});
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
app.whenReady().then(async () => {
  Menu.setApplicationMenu(null); serve(ROOT, files.pages); const report = { log: [] };
  const mk = async (url, w = 1360, h = 860) => { const b = new BrowserWindow({ width: w, height: h, useContentSize: true, show: true, x: 0, y: 0, webPreferences: { sandbox: true, backgroundThrottling: false } }); b.webContents.on('console-message', (e) => { if (e.level === 'error' || e.level === 'warning') report.log.push(`${path.basename(url)}: ${e.message}`); }); await b.loadURL('pressforge://app/' + url); return b; };
  try {
    if (part === 'show') { report.show = await require('./show-test.cjs')(out); if (report.show.some((x) => x[1] === 'FAIL')) throw new Error('Second screen checks failed'); }
    else if (part === 'cloud') { const r = await require('./cloud-test.cjs')(out); report.cloud = r; if (r.some((x) => x[1] === 'FAIL')) throw new Error('Nextcloud checks failed'); }
    else if (part === 'together') { report.together = await require('./together-test.cjs')(out); if (report.together.some((x) => x[1] === 'FAIL')) throw new Error('Shared editing checks failed'); }
    else if (part === 'fonts') { report.fonts = await require('./fonts-test.cjs')(out); if (report.fonts.some((x) => x[1] === 'FAIL')) throw new Error('Font checks failed'); }
    else if (part === "engine") { const t = await mk('tests/index.html', 900, 600); report.tests = await t.webContents.executeJavaScript('new Promise(async r=>{for(let i=0;i<120&&!window.results;i++)await new Promise(q=>setTimeout(q,250));r(window.results??{failed:["The tests did not finish"]})})'); const u = await require('./update-test.cjs')(out); report.tests.failed.push(...u); report.updateChecks = u.length ? 'failed' : 'ok'; t.destroy(); } else {
    const ui = await mk('app/index.html'); const js = (c) => ui.webContents.executeJavaScript(c, true), shot = async (n) => { await wait(350); fs.writeFileSync(path.join(out, n + '.png'), (await ui.webContents.capturePage()).toPNG()); };
    report.ui = await require('./ui-test.cjs')({ ui, js, shot, wait, files, out, fs, path }); }
  } catch (e) { report.error = e.stack; }
  fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 1)); app.exit(report.error || report.tests?.failed.length || report.ui?.some((r) => r[1] === 'FAIL') ? 1 : 0);
});
