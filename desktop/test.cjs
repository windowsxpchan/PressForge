/* Runs the test page and drives the real program window. Usage: electron desktop/test.cjs <engine|ui|cloud|fonts|together|show> <output folder>. The two parts are independent and can run at the same time. SPDX-License-Identifier: AGPL-3.0-only */
const { app, BrowserWindow, Menu } = require('electron'), path = require('path'), fs = require('fs');
const { serve } = require('./serve.cjs'), files = require('./files.cjs'), part = process.argv.at(-2), out = path.resolve(process.argv.at(-1)), ROOT = path.join(__dirname, '..');
app.setPath('userData', path.join(out, 'profile'));
app.commandLine.appendSwitch('force-prefers-no-reduced-motion'); // The checks watch things move, whatever this computer is set to.
app.on('window-all-closed', () => {});
// The checks press Ctrl. On a Mac that becomes Command, with the few text keys its menu bar would handle.
if (process.platform === 'darwin') app.on('web-contents-created', (_e, c) => {
  const send = c.sendInputEvent.bind(c); c.sendInputEvent = (e) => {
    if (!e.modifiers?.includes('control')) return send(e); const o = { ...e, modifiers: [...e.modifiers.map((m) => (m === 'control' ? 'meta' : m)), ...(e.keyCode === 'h' ? ['shift'] : [])] }; // Command+H hides a program.
    if (e.keyCode === 'End') { if (e.type === 'keyDown') c.executeJavaScript("getSelection().modify('move','forward','documentboundary')", true); return; }
    send(o); if (e.type === 'keyDown' && e.keyCode === 'a') c.executeJavaScript("(()=>{const a=document.activeElement;if(/^(INPUT|TEXTAREA)$/.test(a?.tagName)||a?.isContentEditable)document.execCommand('selectAll')})()", true);
  };
});
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
app.whenReady().then(async () => {
  Menu.setApplicationMenu(null); serve(ROOT, files.pages); const report = { log: [] };
  const mk = async (url, w = 1360, h = 860) => { const b = new BrowserWindow({ width: w, height: h, useContentSize: true, show: true, x: 0, y: 0, webPreferences: { sandbox: true, backgroundThrottling: false } }); b.webContents.on('console-message', (e) => { if (e.level === 'error' || e.level === 'warning') report.log.push(`${path.basename(url)}: ${e.message}`); }); await b.loadURL('pressforge://app/' + url); return b; };
  try {
    if (part === 'show') { report.show = await require('./show-test.cjs')(out); if (report.show.some((x) => x[1] === 'FAIL')) throw new Error('Second screen checks failed'); }
    else if (part === 'cloud') { const r = await require('./cloud-test.cjs')(out); report.cloud = r; if (r.some((x) => x[1] === 'FAIL')) throw new Error('Nextcloud checks failed'); }
    else if (part === 'together') { report.together = await require('./together-test.cjs')(out); if (report.together.some((x) => x[1] === 'FAIL')) throw new Error('Shared editing checks failed'); }
    else if (part === 'fonts') { report.fonts = await require('./fonts-test.cjs')(out); if (report.fonts.some((x) => x[1] === 'FAIL')) throw new Error('Font checks failed'); }
    else if (part === "engine") { const t = await mk('tests/index.html', 900, 600); report.tests = await t.webContents.executeJavaScript('new Promise(async r=>{for(let i=0;i<480&&!window.results;i++)await new Promise(q=>setTimeout(q,250));r(window.results??{failed:["The tests did not finish"]})})'); const u = await require('./update-test.cjs')(out); report.tests.failed.push(...u); report.updateChecks = u.length ? 'failed' : 'ok'; t.destroy(); } else {
    // PF_SIZE=1024x653 is the window a small screen leaves.
    const ui = await mk('app/index.html', ...(process.env.PF_SIZE?.split('x').map(Number) ?? [])); const js = (c) => ui.webContents.executeJavaScript(c, true), shot = async (n) => { await wait(350); fs.writeFileSync(path.join(out, n + '.png'), (await ui.webContents.capturePage()).toPNG()); };
    report.ui = await require('./ui-test.cjs')({ ui, js, shot, wait, files, out, fs, path }); }
  } catch (e) { report.error = e.stack; }
  fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 1)); app.exit(report.error || report.tests?.failed.length || report.ui?.some((r) => r[1] === 'FAIL') ? 1 : 0);
});
