/* The window that shows the slides on a second screen. SPDX-License-Identifier: AGPL-3.0-only */
const { screen, shell } = require('electron'), SHOW = 'pressforge://app/app/show.html';
/** A screen other than the one this window is on. */
const other = (win) => { if (!win || win.isDestroyed()) return null; const here = screen.getDisplayMatching(win.getBounds()).id; return screen.getAllDisplays().find((d) => d.id !== here) ?? null; };
/** Lets a window open the slides there and nothing else. Links go to the browser. */
function audience(win) {
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//.test(url)) shell.openExternal(url); const o = url === SHOW && other(win); if (!o) return { action: 'deny' };
    return { action: 'allow', overrideBrowserWindowOptions: { ...o.bounds, frame: false, fullscreen: process.platform !== 'darwin', backgroundColor: '#000000', title: 'PressForge slideshow', skipTaskbar: true, webPreferences: { preload: undefined, contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false } } };
  });
  // On a Mac the usual full screen is a space of its own, which would move away from the notes.
  win.webContents.on('did-create-window', (w) => { if (process.platform === 'darwin') w.setSimpleFullScreen(true); w.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); w.webContents.on('will-navigate', (e, url) => { if ((e.url ?? url) !== SHOW) e.preventDefault(); }); const gone = () => { if (!w.isDestroyed()) w.destroy(); }; win.once('closed', gone); w.once('closed', () => win.off('closed', gone)); setTimeout(() => { if (!win.isDestroyed()) win.focus(); }, 300); });
}
module.exports = { audience, other };
