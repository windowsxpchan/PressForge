/* PressForge desktop program. SPDX-License-Identifier: AGPL-3.0-only */
const { app, BrowserWindow, Menu, ipcMain, net, session, shell, dialog, nativeTheme, safeStorage } = require('electron'), path = require('path'), fs = require('fs');
const { serve } = require('./serve.cjs'), files = require('./files.cjs'), { updater } = require('./update.cjs'), { creator } = require('./create.cjs'), nextcloud = require('./cloud.cjs'), google = require('./fonts.cjs'), { audience, other } = require('./show.cjs'), { spawn } = require('child_process');
const MAC = process.platform === 'darwin';
const ROOT = path.join(__dirname, '..'), HOME = 'pressforge://app/app/index.html';
app.setName('PressForge'); app.setAppUserModelId('org.pressforge.PressForge');
const docArg = (argv) => argv.slice(1).find((a) => !a.startsWith('-') && files.isDoc(a) && fs.existsSync(a));
let setup = null, win = null, dirty = false, closing = false, first = docArg(process.argv);
const trusted = (e) => win && e.sender === win.webContents && e.senderFrame === win.webContents.mainFrame && e.senderFrame.url.startsWith('pressforge://app/app/');
const bar = (dark) => ({ color: '#00000000', symbolColor: dark ? '#e6f3f8' : '#17324a', height: 46 });
const placeFile = () => path.join(app.getPath('userData'), 'window.json');

function create() {
  let b = { width: 1360, height: 860 }; try { b = { ...b, ...JSON.parse(fs.readFileSync(placeFile(), 'utf8')) }; } catch { /* first run */ }
  win = new BrowserWindow({ width: b.width, height: b.height, minWidth: 720, minHeight: 520, show: false, title: 'PressForge', backgroundColor: nativeTheme.shouldUseDarkColors ? '#132231' : '#eaf4f8', ...(MAC ? { titleBarStyle: 'hidden', trafficLightPosition: { x: 22, y: 29 } } : { titleBarStyle: 'hidden', titleBarOverlay: bar(nativeTheme.shouldUseDarkColors) }), webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: true } });
  if (b.max) win.maximize(); win.once('ready-to-show', () => win.show());
  audience(win);
  win.webContents.on('will-navigate', (e) => e.preventDefault()); win.webContents.on('will-attach-webview', (e) => e.preventDefault());
  win.webContents.on('render-process-gone', async (_e, d) => { if (d.reason === 'clean-exit') return; const r = await dialog.showMessageBox(win, { type: 'error', message: 'PressForge ran into a problem.', detail: 'Your recovery copy is on the start screen after a restart.', buttons: ['Restart', 'Quit'] }); if (r.response === 0) win.loadURL(HOME); else { closing = true; app.quit(); } });
  win.webContents.on('context-menu', (_e, p) => { if (!p.misspelledWord) return; Menu.buildFromTemplate([...p.dictionarySuggestions.map((s) => ({ label: s, click: () => win.webContents.replaceMisspelling(s) })), { type: 'separator' }, { label: 'Add to dictionary', click: () => win.webContents.session.addWordToSpellCheckerDictionary(p.misspelledWord) }]).popup(); });
  win.on('close', (e) => { try { const q = win.getNormalBounds(); fs.writeFileSync(placeFile(), JSON.stringify({ width: q.width, height: q.height, max: win.isMaximized() })); } catch { /* not important */ } if (dirty && !closing) { e.preventDefault(); win.webContents.send('close-request'); } });
  win.on('closed', () => { win = null; }); win.loadURL(HOME);
}
const openFile = async (f) => { if (!win) return; if (win.isMinimized()) win.restore(); win.focus(); if (f) try { win.webContents.send('open-file', await files.read(f)); } catch (e) { dialog.showErrorBox('PressForge', 'That file could not be opened: ' + e.message); } };

/** The menu bar of a Mac. Most entries press a key in the window, which knows what to do. */
function macMenu() {
  const key = (label, k, mods = {}) => ({ label, accelerator: [...(mods.shiftKey ? ['Shift'] : []), 'Cmd', k === ',' ? ',' : k.toUpperCase()].join('+'), click: () => win?.webContents.send('menu-key', { key: k, ...mods }) }), line = { type: 'separator' };
  return Menu.buildFromTemplate([
    { label: 'PressForge', submenu: [{ role: 'about' }, line, key('Settings…', ','), line, { role: 'services' }, line, { role: 'hide' }, { role: 'hideOthers' }, { role: 'unhide' }, line, { role: 'quit' }] },
    { label: 'File', submenu: [key('New…', 'n'), key('Open…', 'o'), line, key('Save', 's'), key('Save As…', 's', { shiftKey: true }), key('Export…', 'e'), key('Print…', 'p'), line, { role: 'close' }] },
    { label: 'Edit', submenu: [key('Undo', 'z'), key('Redo', 'z', { shiftKey: true }), line, { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, key('Select All', 'a'), line, key('Find…', 'f'), key('Find and Replace…', 'h', { shiftKey: true })] },
    { label: 'View', submenu: [key('Zoom In', '='), key('Zoom Out', '-'), key('Fit in Window', '0'), line, { role: 'togglefullscreen' }] },
    { role: 'windowMenu' },
  ]);
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  // Finder hands files over this way, also before the window is there.
  app.on('open-file', (e, f) => { e.preventDefault(); if (!files.isDoc(f)) return; if (win && !win.webContents.isLoading()) openFile(f); else first = f; });
  app.on('second-instance', (_e, argv) => openFile(docArg(argv)));
  app.whenReady().then(() => {
    Menu.setApplicationMenu(MAC ? macMenu() : null); serve(ROOT, files.pages); files.register(trusted);
    session.defaultSession.setPermissionRequestHandler((_w, p, ok) => ok(['local-fonts', 'clipboard-sanitized-write', 'fullscreen', 'keyboardLock'].includes(p))); session.defaultSession.setPermissionCheckHandler((_w, p) => ['local-fonts', 'clipboard-sanitized-write', 'fullscreen', 'keyboardLock'].includes(p));
    ipcMain.handle('initial', async (e) => { if (!trusted(e) || !first) return null; const f = first; first = null; try { return await files.read(f); } catch (x) { return { error: 'That file could not be opened: ' + x.message }; } });
    ipcMain.handle('screens', (e) => (trusted(e) && other(win) ? 2 : 1));
    ipcMain.on('dirty', (e, d) => { if (trusted(e)) dirty = d; }); ipcMain.on('theme', (e, d) => { if (trusted(e) && !MAC) try { win.setTitleBarOverlay(bar(d)); } catch { /* not on this system */ } }); ipcMain.on('close-now', (e) => { if (trusted(e)) { closing = true; win.close(); } });
    // An installed copy has its uninstaller beside it. The unpacked ZIP does not, and is never changed.
    const up = updater({ fetch: (u, o) => net.fetch(u, o), version: app.getVersion(), dir: path.join(app.getPath('userData'), 'updates'), mac: MAC ? (process.arch === 'arm64' ? 'apple' : 'intel') : null, installed: !MAC && fs.existsSync(path.join(path.dirname(process.execPath), 'unins000.exe')) }), mine = (e) => { if (!trusted(e)) throw new Error('Not allowed'); };
    ipcMain.handle('update-check', (e) => { mine(e); return up.check(); }); ipcMain.handle('update-get', (e) => { mine(e); return up.get((p) => win?.webContents.send('update-progress', p)); });
    ipcMain.handle('update-apply', async (e) => { mine(e); setup = await up.ready(); if (!setup) return false; setImmediate(() => win?.close()); return true; }); ipcMain.on('update-cancel', (e) => { if (trusted(e)) setup = null; });
    // Models are big, so they go in the local folder, which Windows does not copy between computers.
    const art = creator({ fetch: (u, o) => net.fetch(u, o), dir: path.join(process.env.LOCALAPPDATA ?? app.getPath('userData'), 'PressForge', 'ai') }), tell = (p) => win?.webContents.send('create-progress', p); app.on('will-quit', () => art.stop());
    ipcMain.handle('create-state', (e) => { mine(e); return art.state(); }); ipcMain.handle('create-install', (e, m) => { mine(e); return art.install(m, tell); }); ipcMain.handle('create-make', (e, o) => { mine(e); return art.make(o ?? {}, tell); }); ipcMain.handle('create-remove', (e, m) => { mine(e); return art.remove(m); }); ipcMain.on('create-stop', (e) => { if (trusted(e)) art.stop(); });
    google.register(ipcMain, trusted, google.fonts({ fetch: (u, o) => net.fetch(u, o), dir: path.join(app.getPath('userData'), 'fonts') }));
    const locked = safeStorage.isEncryptionAvailable(), keyFile = path.join(app.getPath('userData'), 'photos.key'); let photoKey = null;
    // A person's own key for a photo library, kept encrypted by Windows. Without that it is only remembered until PressForge closes.
    ipcMain.handle('photo-key', (e, k) => { mine(e); if (typeof k === 'string' && k.length < 200) { photoKey = k; if (!k) fs.rmSync(keyFile, { force: true }); else if (locked) fs.writeFileSync(keyFile, safeStorage.encryptString(k)); } else if (photoKey === null) try { photoKey = safeStorage.decryptString(fs.readFileSync(keyFile)); } catch { photoKey = ''; } return photoKey; });
    nextcloud.register(ipcMain, trusted, nextcloud.cloud({ fetch: (u, o) => net.fetch(u, o), dir: app.getPath('userData'), seal: locked ? (s) => safeStorage.encryptString(s) : null, unseal: (b) => safeStorage.decryptString(b), show: (u) => shell.openExternal(u) }));
    create();
  });
  app.on('window-all-closed', () => app.quit());
  // The setup program waits until this one has gone, then opens the new version.
  app.on('will-quit', () => { if (setup) spawn(setup, ['/SILENT', '/SUPPRESSMSGBOXES', '/NORESTART', '/UPDATE=1'], { detached: true, stdio: 'ignore' }).unref(); });
}
