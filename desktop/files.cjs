/* Everything the window may ask the computer to do. It can only write to places the user picked. SPDX-License-Identifier: AGPL-3.0-only */
const { ipcMain, dialog, BrowserWindow, app, shell } = require('electron'), fs = require('fs/promises'), path = require('path'), crypto = require('crypto'), { addBoxes } = require('./pdfbox.cjs');
const pages = new Map(), allowed = new Set(); let lastDir;
exports.pages = pages;
const NAMES = { pforge: 'PressForge design', pub: 'Publisher file', pdf: 'PDF', png: 'PNG picture', jpg: 'JPG picture', svg: 'SVG picture', pptx: 'PowerPoint presentation', zip: 'ZIP archive' };
exports.isDoc = (f) => /\.(pub|pptx|potx|ppsx|pptm|ppt|pot|pps|pdf|ai|pforge)$/i.test(f);
exports.read = async (file) => { const data = await fs.readFile(file); lastDir = path.dirname(file); app.addRecentDocument(file); const pf = /\.pforge$/i.test(file); if (pf) allowed.add(path.resolve(file)); return { name: path.basename(file), path: pf ? path.resolve(file) : null, data }; };
/** Writes beside the target first, so a crash or full disk never leaves half a file. */
const write = async (file, data) => { const tmp = `${file}.${crypto.randomBytes(4).toString('hex')}.tmp`; try { await fs.writeFile(tmp, data); await fs.rename(tmp, file); } catch (e) { await fs.rm(tmp, { force: true }); throw new Error(`The file could not be saved: ${e.code === 'EPERM' || e.code === 'EACCES' || e.code === 'EBUSY' ? 'it is open in another program, or you may not write there.' : e.message}`); } };
const ask = async (win, name, ext) => { if (!NAMES[ext]) throw new Error('Unknown file type.'); const r = await dialog.showSaveDialog(win, { defaultPath: path.join(lastDir ?? app.getPath('documents'), path.basename(name)), filters: [{ name: NAMES[ext], extensions: [ext] }] }); if (r.canceled) return null; const f = path.extname(r.filePath).toLowerCase() === '.' + ext ? r.filePath : r.filePath + '.' + ext; lastDir = path.dirname(f); return path.resolve(f); };

/** Lays the pages out in a hidden window with scripting off, then runs `job` on it. */
async function withPages({ html, pictures = {} }, job) { const id = crypto.randomUUID(), mine = [`${id}/index`, ...Object.keys(pictures).map((k) => `${id}/${k}`)], w = new BrowserWindow({ show: false, webPreferences: { javascript: false, sandbox: true } }); pages.set(mine[0], html); for (const [k, p] of Object.entries(pictures)) pages.set(`${id}/${k}`, p); try { await w.loadURL(`pressforge://app/print/${id}/index`); await new Promise((ok) => setTimeout(ok, html.includes('@font-face') ? 700 : 0)); return await job(w.webContents); } finally { for (const k of mine) pages.delete(k); w.destroy(); } }
exports.pdf = async (job) => { if (typeof job === 'string') job = { html: job }; const b = await withPages(job, (c) => c.printToPDF({ preferCSSPageSize: true, printBackground: true, margins: { top: 0, bottom: 0, left: 0, right: 0 } })); return job.boxes ? addBoxes(b, job.boxes) : b; };
/** The CMYK profiles that Windows and Adobe programs keep on this computer, all or one by its file name. */
exports.inkProfiles = async (name) => {
  const env = process.env, dirs = [path.join(env.SystemRoot ?? 'C:\\Windows', 'System32/spool/drivers/color'), ...[env['CommonProgramFiles(x86)'], env.CommonProgramFiles].filter(Boolean).flatMap((d) => ['Recommended', ''].map((s) => path.join(d, 'Adobe/Color/Profiles', s)))], out = new Map();
  for (const dir of dirs) for (const file of await fs.readdir(dir).catch(() => [])) { if (!/\.ic[cm]$/i.test(file) || out.has(file) || out.size >= 40 || (typeof name === 'string' && file.toLowerCase() !== name.toLowerCase())) continue; try { const f = path.join(dir, file); if ((await fs.stat(f)).size > 8e6) continue; const data = await fs.readFile(f); if (data.toString('latin1', 16, 20) === 'CMYK') out.set(file, { file, data }); } catch { /* cannot be read */ } }
  return [...out.values()];
};
/** What a printer is told. Sheets with several pages on them bring their own paper size and which edge to turn them on. */
exports.printing = ({ paper, duplex }) => ({ printBackground: true, margins: { marginType: 'none' }, ...(paper && { pageSize: { width: Math.round((Math.min(paper.w, paper.h) * 25400) / 72), height: Math.round((Math.max(paper.w, paper.h) * 25400) / 72) }, landscape: paper.w > paper.h }), ...(['shortEdge', 'longEdge'].includes(duplex) && { duplexMode: duplex }) });
exports.register = (trusted) => {
  const on = (n, f) => ipcMain.handle(n, (e, ...a) => { if (!trusted(e)) throw new Error('Not allowed.'); return f(BrowserWindow.fromWebContents(e.sender), ...a); });
  on('open', async (w) => { const r = await dialog.showOpenDialog(w, { defaultPath: lastDir, properties: ['openFile'], filters: [{ name: 'Publications', extensions: ['pub', 'pptx', 'ppt', 'potx', 'ppsx', 'pptm', 'pot', 'pps', 'pdf', 'ai', 'pforge'] }] }); return r.canceled ? null : exports.read(r.filePaths[0]); });
  on('save', async (w, { name, ext, data, path: p, quiet }) => { const mine = p && allowed.has(path.resolve(p)); if (quiet && !mine) throw new Error('the place of the file is not known.'); const f = mine ? path.resolve(p) : await ask(w, name, ext); if (!f) return null; await write(f, Buffer.from(data)); if (ext === 'pforge') { allowed.add(f); if (!quiet) app.addRecentDocument(f); } return f; });
  on('pdf', async (w, { name, ...job }) => { const f = await ask(w, name, 'pdf'); if (!f) return null; await write(f, await exports.pdf(job)); return f; });
  on('ink-profiles', (w, name) => exports.inkProfiles(name));
  on('pdf-bytes', (w, job) => exports.pdf(job));
  on('print', (w, job) => withPages(job, (c) => new Promise((ok, no) => c.print(exports.printing(job), (done, why) => (done || /cancel/i.test(why) ? ok(done) : no(new Error('Printing did not work: ' + why)))))));
  on('show', (w, p) => { if (allowed.has(path.resolve(p))) shell.showItemInFolder(p); });
};
