/* Draws app/icons/pressforge.svg into pressforge.ico. Usage: electron tools/icon.cjs. SPDX-License-Identifier: AGPL-3.0-only */
const { app, BrowserWindow } = require('electron'), fs = require('fs'), path = require('path'), dir = path.join(__dirname, '../app/icons');
app.whenReady().then(async () => {
  const svg = fs.readFileSync(path.join(dir, 'pressforge.svg'), 'utf8'), w = new BrowserWindow({ show: false }); await w.loadURL('about:blank'); const sizes = [16, 24, 32, 48, 64, 128, 256];
  const png = (await w.webContents.executeJavaScript(`Promise.all(${JSON.stringify(sizes)}.map(async s=>{const i=new Image();i.src='data:image/svg+xml,'+encodeURIComponent(${JSON.stringify(svg)}.replace('<svg ','<svg width="'+s+'" height="'+s+'" '));await i.decode();const c=document.createElement('canvas');c.width=c.height=s;c.getContext('2d').drawImage(i,0,0,s,s);return c.toDataURL('image/png').split(',')[1]}))`)).map((b) => Buffer.from(b, 'base64'));
  const head = Buffer.alloc(6 + 16 * sizes.length); head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4); let at = head.length; sizes.forEach((s, i) => { const o = 6 + 16 * i; head[o] = head[o + 1] = s & 255; head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6); head.writeUInt32LE(png[i].length, o + 8); head.writeUInt32LE(at, o + 12); at += png[i].length; });
  fs.writeFileSync(path.join(dir, 'pressforge.ico'), Buffer.concat([head, ...png])); app.exit(0);
}).catch((e) => { console.error(e); app.exit(1); });
