/* PressForge desktop program. SPDX-License-Identifier: AGPL-3.0-only */
const { app, BrowserWindow, Menu, ipcMain, session, shell, dialog, nativeTheme } = require('electron'), path = require('path'), fs = require('fs');
const { serve } = require('./serve.cjs'), files = require('./files.cjs');
const ROOT = path.join(__dirname, '..'), HOME = 'pressforge://app/app/index.html';
app.setName('PressForge'); app.setAppUserModelId('org.pressforge.PressForge');
const docArg = (argv) => argv.slice(1).find((a) => !a.startsWith('-') && files.isDoc(a) && fs.existsSync(a));
let win = null, dirty = false, closing = false, first = docArg(process.argv);
const trusted = (e) => win && e.sender === win.webContents && e.senderFrame === win.webContents.mainFrame && e.senderFrame.url.startsWith('pressforge://app/app/');
const bar = (dark) => ({ color: '#00000000', symbolColor: dark ? '#e6f3f8' : '#17324a', height: 46 });
const placeFile = () => path.join(app.getPath('userData'), 'window.json');

function create() {
  let b = { width: 1360, height: 860 }; try { b = { ...b, ...JSON.parse(fs.readFileSync(placeFile(), 'utf8')) }; } catch { /* first run */ }
  win = new BrowserWindow({ width: b.width, height: b.height, minWidth: 720, minHeight: 520, show: false, title: 'PressForge', backgroundColor: nativeTheme.shouldUseDarkColors ? '#132231' : '#eaf4f8', titleBarStyle: 'hidden', titleBarOverlay: bar(nativeTheme.shouldUseDarkColors), webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: true } });
  if (b.max) win.maximize(); win.once('ready-to-show', () => win.show());
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e) => e.preventDefault()); win.webContents.on('will-attach-webview', (e) => e.preventDefault());
  win.webContents.on('render-process-gone', async (_e, d) => { if (d.reason === 'clean-exit') return; const r = await dialog.showMessageBox(win, { type: 'error', message: 'PressForge ran into a problem.', detail: 'Your recovery copy is on the start screen after a restart.', buttons: ['Restart', 'Quit'] }); if (r.response === 0) win.loadURL(HOME); else { closing = true; app.quit(); } });
  win.webContents.on('context-menu', (_e, p) => { if (!p.misspelledWord) return; Menu.buildFromTemplate([...p.dictionarySuggestions.map((s) => ({ label: s, click: () => win.webContents.replaceMisspelling(s) })), { type: 'separator' }, { label: 'Add to dictionary', click: () => win.webContents.session.addWordToSpellCheckerDictionary(p.misspelledWord) }]).popup(); });
  win.on('close', (e) => { try { const q = win.getNormalBounds(); fs.writeFileSync(placeFile(), JSON.stringify({ width: q.width, height: q.height, max: win.isMaximized() })); } catch { /* not important */ } if (dirty && !closing) { e.preventDefault(); win.webContents.send('close-request'); } });
  win.on('closed', () => { win = null; }); win.loadURL(HOME);
}
const openFile = async (f) => { if (!win) return; if (win.isMinimized()) win.restore(); win.focus(); if (f) try { win.webContents.send('open-file', await files.read(f)); } catch (e) { dialog.showErrorBox('PressForge', 'That file could not be opened: ' + e.message); } };

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', (_e, argv) => openFile(docArg(argv)));
  app.whenReady().then(() => {
    Menu.setApplicationMenu(null); serve(ROOT, files.pages); files.register(trusted);
    session.defaultSession.setPermissionRequestHandler((_w, p, ok) => ok(['local-fonts', 'clipboard-sanitized-write'].includes(p))); session.defaultSession.setPermissionCheckHandler((_w, p) => ['local-fonts', 'clipboard-sanitized-write'].includes(p));
    ipcMain.handle('initial', async (e) => { if (!trusted(e) || !first) return null; const f = first; first = null; try { return await files.read(f); } catch (x) { return { error: 'That file could not be opened: ' + x.message }; } });
    ipcMain.on('dirty', (e, d) => { if (trusted(e)) dirty = d; }); ipcMain.on('theme', (e, d) => { if (trusted(e)) try { win.setTitleBarOverlay(bar(d)); } catch { /* not on this system */ } }); ipcMain.on('close-now', (e) => { if (trusted(e)) { closing = true; win.close(); } });
    create();
  });
  app.on('window-all-closed', () => app.quit());
}
