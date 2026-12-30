/* Makes the pictures and lists of the website in docs/ from real PressForge designs. The moving clips come from clips.cjs.
 * Usage: electron tools/site.cjs <empty profile folder>. Run it again when templates change. SPDX-License-Identifier: AGPL-3.0-only */
const { app, BrowserWindow } = require('electron'), path = require('path'), fs = require('fs'), { serve } = require('../desktop/serve.cjs'), ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'docs/site');
const NEW = ["flyers-the-corner-bakery-is-open-band","reports-sales-in-june-overview","menus-harbour-kitchen-top-band","posters-friday-night-sessions-centre","invitations-anna-and-james-colour-block","flyers-cut-your-heating-bill-this-winter-poster","life-events-share-your-photos-colour-block","posters-shapes-and-shadows-side","reports-sales-in-june-side-panel","social-and-screen-autumn-is-on-the-table-block"];
app.setPath('userData', path.resolve(process.argv.at(-1)));
app.whenReady().then(async () => {
  serve(ROOT);
  // PF_ONLY=new draws only the designs with codes and charts on the "300 new designs" card.
  if (process.env.PF_ONLY === 'new') {
    const w = new BrowserWindow({ show: false, webPreferences: { sandbox: true, backgroundThrottling: false } }); await w.loadURL('pressforge://app/app/index.html'); await new Promise((r) => setTimeout(r, 900)); fs.mkdirSync(path.join(OUT, 'n'), { recursive: true });
    const got = await w.webContents.executeJavaScript(`(async()=>{const I=n=>import('pressforge://app/app/js/'+n+'.js'),[T,C,M,F]=await Promise.all(['templates','template-codes','model','files'].map(I)),key=t=>(t.group+' '+t.name).toLowerCase().replace(/[^a-z0-9]+/g,'-'),out=[];
      for(const id of ${JSON.stringify(NEW)}){const t=T.TEMPLATES.find(t=>key(t)===id);if(!t){out.push([id,null,T.TEMPLATES.map(key).filter(k=>k.startsWith(id.split('-').slice(0,3).join('-'))).slice(0,4)]);continue}const d=M.newDoc({w:t.size[0],h:t.size[1]}),pg=T.buildTemplate(t,d,...t.size,0);d.pages=[pg];const p=await F.pagePng(pg,{doc:d,scale:880/t.size[1]}),b=await createImageBitmap(p instanceof Blob?p:new Blob([p])),c=new OffscreenCanvas(Math.round(b.width/2),Math.round(b.height/2)),g=c.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(b,0,0,c.width,c.height);const a=new Uint8Array(await(await c.convertToBlob({type:'image/webp',quality:.84})).arrayBuffer());let s='';for(const x of a)s+=String.fromCharCode(x);out.push([id,btoa(s),c.width+'x'+c.height])}return out})()`);
    got.forEach(([id, b, size], i) => { if (b) fs.writeFileSync(path.join(OUT, 'n', i + 1 + '.webp'), Buffer.from(b, 'base64')); console.log(i + 1, id, size); }); return app.exit(0);
  }
  for (const d of ['t', 'w']) { fs.rmSync(path.join(OUT, d), { recursive: true, force: true }); fs.mkdirSync(path.join(OUT, d), { recursive: true }); }
  // Four windows share the drawing.
  const wins = await Promise.all([1, 2, 3, 4].map(async () => { const w = new BrowserWindow({ show: false, webPreferences: { sandbox: true, backgroundThrottling: false } }); await w.loadURL('pressforge://app/app/index.html'); await new Promise((r) => setTimeout(r, 900)); return w; }));
  const run = (w, code) => w.webContents.executeJavaScript(`(async()=>{${code}})()`), js = (code) => run(wins[0], code), all = async (list, f) => { let i = 0; await Promise.all(wins.map(async (w) => { while (i < list.length) await f(list[i++], (c) => run(w, c)); })); }, save = (n, b) => fs.writeFileSync(path.join(OUT, n + '.webp'), Buffer.from(b, 'base64'));
  for (const w of wins) await run(w, `const I=n=>import('pressforge://app/app/js/'+n+'.js'),[T,W,M,F]=await Promise.all(['templates','template-work','model','files'].map(I));
    const webp=async(bmp,k,q)=>{const c=new OffscreenCanvas(Math.round(bmp.width*k),Math.round(bmp.height*k)),g=c.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(bmp,0,0,c.width,c.height);const b=new Uint8Array(await(await c.convertToBlob({type:'image/webp',quality:q})).arrayBuffer());let s='';for(const x of b)s+=String.fromCharCode(x);return [btoa(s),c.width,c.height]};
    window.K={T,W,draw:async(t,max)=>{const d=M.newDoc({w:t.size[0],h:t.size[1]}),pg=T.buildTemplate(t,d,...t.size,0);d.pages=[pg];const k=max/Math.max(...t.size),p=await F.pagePng(pg,{doc:d,scale:k*2});return webp(await createImageBitmap(p instanceof Blob?p:new Blob([p])),.5,.84)}}`);
  const cats = [['Flyers', 'Flyers'], ['Posters', 'Posters'], ['Invitations', 'Invitations'], ['Business cards', 'Business cards'], ['Social posts', 'Social and screen'], ['Slideshows', 'Slideshows'], ['Calendars', 'Calendars'], ['Holidays', 'Holidays'], ['Greeting cards', 'Greeting cards'], ['Menus', 'Menus']], data = { cats: [], work: [] };
  const groups = await js("return [...new Set(K.T.TEMPLATES.map(t=>t.group))]"); if (process.env.PF_LIST) { console.log(groups.join(' | ')); return app.exit(0); }
  for (const [name, group] of cats) {
    const n = await js(`return K.T.inGroup(${JSON.stringify(group)}).length`), items = [], N = 10; if (!n) { console.log('nothing in', group); continue; }
    await all([...Array(N).keys()], async (i, js) => { const at = Math.floor((i * n) / N), id = `${group.toLowerCase().replace(/\W+/g, '-')}-${i + 1}`, [b, x, y, label] = await js(`const t=K.T.inGroup(${JSON.stringify(group)})[${at}];return [...await K.draw(t,440),t.name]`); save('t/' + id, b); items[i] = [id, x, y, label]; });
    data.cats.push({ name, count: n, items });
  }
  const jobs = await js("return K.W.WORK.map(p=>[p.id,p.group,p.about])"), KINDS = ['Flyer', 'Square post', 'Business card', 'Price list'];
  await all(jobs, async ([id, group, about], js) => { const items = []; for (const [i, kind] of KINDS.entries()) { const [b, x, y] = await js(`const l=K.W.workList(${JSON.stringify(group)}).filter(t=>t.kind===${JSON.stringify(kind)});return K.draw(l[${[0, 4, 2, 1][i]}],${i === 0 ? 420 : 340})`); save(`w/${id}-${i + 1}`, b); items.push([x, y]); } data.work.push([id, group, about, items]); }); data.work.sort((x, y) => x[1].localeCompare(y[1]));
  data.total = await js('return K.T.TOTAL'); fs.writeFileSync(path.join(OUT, 'data.js'), `/* Made by tools/site.cjs. Do not edit. */\nexport default ${JSON.stringify(data)};\n`); console.log('done', data.cats.map((c) => c.name + ' ' + c.count).join(', '), data.work.length); app.exit(0);
}).catch((e) => { console.log('ERR', e.message); app.exit(1); });
