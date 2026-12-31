/* What happens in each clip of the website. `set` prepares, `play` is filmed. SPDX-License-Identifier: AGPL-3.0-only */
const WORK = 'const W=await I("template-work"),wk=(g,n)=>W.workList(g).find(t=>t.name===n+", "+g);';
const LOGO = `const c=new OffscreenCanvas(900,900),g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,900,900);g.fillStyle='#17324a';g.beginPath();g.arc(450,430,300,0,7);g.moveTo(698,430);g.arc(450,430,248,Math.PI*2,0,true);g.fill();g.beginPath();g.moveTo(450,660);g.bezierCurveTo(445,560,440,520,450,430);g.lineTo(468,430);g.bezierCurveTo(460,520,466,560,478,660);g.fill();for(const [x,y,r] of [[450,300,0],[350,410,-1],[560,410,1],[380,540,-1.3],[540,540,1.3]]){g.save();g.translate(x,y);g.rotate(r);g.beginPath();g.moveTo(0,80);g.bezierCurveTo(-75,30,-55,-50,0,-95);g.bezierCurveTo(55,-50,75,30,0,80);g.fill();g.restore()}const data=new Uint8Array(await (await c.convertToBlob()).arrayBuffer());`;
const PLANT = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><path d="M50 100h100l-13 78q-1 8-9 8H72q-8 0-9-8z" fill="#c8553d"/><path d="M44 88h112v20H44z" fill="#8f3426"/><path d="M97 88V44h6v44z" fill="#3c7a4b"/><path d="M100 66Q66 66 62 32q36 0 38 34zM100 56q34-2 40-36-38 0-40 36z" fill="#58a868"/><circle cx="100" cy="140" r="16" fill="#f4d58d"/></svg>';
const put = (i) => `const b=Uint8Array.from(atob(q[${i}]),c=>c.charCodeAt(0)),id=M.uid();app.doc.images[id]={mime:'image/png',data:b,w:768,h:768,name:'Picture'};st.page().objects.push({id:M.uid(),type:'image',rot:0,shape:1,fill:null,line:null,img:id,x:0,y:0,w:595.28,h:595.28});st.commit();`;
const inDialog = (t) => `txt('dialog button',${JSON.stringify(t)})`, onBar = (t) => `txt('#ctx button',${JSON.stringify(t)})`, label = (t) => `$('[aria-label="${t}"]')`, bar = (box, t) => `$$('${box} label').find(l=>l.textContent.trim().startsWith('${t}')).querySelector('input')`;
const onDialog = (w, dy = 0) => async (a) => { const p = await a.point("$('dialog[open]')"); return [p[0], p[1] + dy, w]; };

exports.editor = { dpr: 1.15, size: [1440, 737], out: [1440, 737], cursor: 900, rate: 1.3e6, at: [980, 640],
  set: (a) => a.js("const d=M.newDoc({w:595.28,h:841.89,title:'Summer party'});d.pages=[mk('Event flyer',d,595.28,841.89),mk('Price list',d,595.28,841.89),mk('Invitation',d,595.28,841.89)];st.openDoc(d);P.show('layers');C.fit()"),
  async play(a) {
    const [x, y] = await a.point('el(1)'); await a.drag('el(1)', [x - 118, y + 22], 1100); await a.wait(250);
    await a.cam('el(1)', 1000, 1000, 40, 60); await a.click("$('#ctx .colorbtn')"); await a.wait(400); await a.click(`$$('.colorpop [aria-label="Colour #2563eb"]').at(-1)`); await a.wait(700); await a.key('Escape');
    a.cam(null, 1440, 1100); await a.click("$$('#strip .pg')[1]"); await a.wait(1000); await a.click("$$('#strip .pg')[2]"); await a.wait(1000); await a.click("$$('#strip .pg')[0]"); await a.wait(700);
  } };

exports.wordart = { dpr: 1.2, size: [1360, 900], out: [1480, 760], cam: () => [680, 400, 1360], at: [860, 640],
  set: (a) => a.js("const d=M.newDoc({w:842,h:480,title:'Opening day'});st.openDoc(d);P.show('text');C.fit();await new Promise(r=>setTimeout(r,300));$$('#side h3').filter(e=>/^WordArt/i.test(e.textContent))[1].scrollIntoView();await new Promise(r=>setTimeout(r,900))"),
  async play(a) {
    await a.click("$$('#side .combo.art').find(b=>/Gold$/.test(b.ariaLabel??b.title))"); a.cam("$('.wadlg')", 1230, 900, 0, -50); await a.wait(700); await a.js("$('.wadlg textarea').select()"); await a.type('Grand opening', 55); await a.wait(350);
    for (const n of ['Rainbow', 'Lava']) { await a.click(`$$('.wadlg .styles button').find(b=>/ ${n}$/.test(b.ariaLabel??b.title))`); await a.wait(700); }
    for (const n of [7, 1]) { await a.click(`$$('.wadlg .warps button')[${n}]`); await a.wait(650); }
    await a.click(inDialog('Apply')); await a.cam(null, 1360, 900); await a.wait(400); a.still(); await a.wait(800);
  } };

exports.effects = { dpr: 1.2, size: [1100, 840], out: [840, 816], cam: () => [700, 420, 860], at: [760, 700],
  set: (a) => a.js(`const d=M.newDoc({w:595.28,h:595.28,title:'Garden club'});st.openDoc(d);${put(1)}C.fit();st.select([st.page().objects[0].id])`),
  async play(a) {
    await a.click(onBar('Remove background')); await a.wait(900); await a.cut(async () => { await a.until("!!$('.cutstage')&&!$('.cutstage.busy')"); await a.cam("$('.cutdlg')", 800, 0, -80); }); await a.wait(700);
    await a.click(inDialog('Blur')); await a.wait(800); await a.click(inDialog('Colour')); await a.wait(700); a.still(); await a.wait(200); await a.click(inDialog('Darken')); await a.wait(1100);
  } };

exports.create = { size: [1100, 840], out: [840, 816], cam: () => [440, 420, 820], at: [560, 640],
  set: (a) => a.js("window.pressforgeDesktop={setTheme(){},create:{state:async()=>({fast:{ready:true,left:0,size:1.8e9},best:{ready:true,left:0,size:5.1e9}}),onProgress(){},stop(){},make:()=>new Promise(r=>{window.made=()=>r({data:Uint8Array.from(atob(q[0]),c=>c.charCodeAt(0))})})}};st.openDoc(M.newDoc({w:595.28,h:595.28,title:'Balloon day'}));P.show('create');C.fit();await new Promise(r=>setTimeout(r,300));txt('#side .chips button','Best quality').click()"),
  async play(a) {
    await a.click("$('#side textarea')"); await a.type('A hot air balloon over green hills at sunrise', 34); await a.wait(200); await a.click("txt('#side .chips button','Flat drawing')"); await a.wait(250); await a.click("$('.makebtn')"); await a.wait(1000);
    await a.cut(async () => { await a.js("window.made();await new Promise(r=>setTimeout(r,500));$('#side').scrollTop=9999"); }); await a.wait(400); a.cam(null, 860, 1200, 130, 0); await a.click("$('#side .made button')"); await a.wait(1100); a.still(); await a.wait(400);
  } };

exports.present = { size: [1280, 657], out: [1480, 760], at: [700, 560],
  set: (a) => a.js("Element.prototype.requestFullscreen=async()=>{};st.openDoc(P.templateDoc(by('Startup pitch, Aurora Sea')));app.pageIdx=0;const n=['Welcome everyone and thank them for coming.\\n\\nSay who you are in one sentence.','Tell the story of the farmer who throws away half a harvest.\\n\\nPause here, then show the number.','Keep this one short.\\n\\nAsk who has seen this at home.','Show how it works, step by step.'];app.doc.pages.forEach((p,i)=>{if(n[i])p.notes=n[i]});(await I('show')).present(0,{notes:true})"),
  async play(a) {
    for (let i = 0; i < 3; i++) { await a.click(label('Next (Space)')); await a.wait(i ? 1100 : 1400); }
    await a.click("$$('#show button').find(b=>b.textContent==='A+')"); await a.wait(300); await a.click(); await a.wait(700); await a.move([620, 600]);
  } };

exports.trace = { size: [1280, 730], out: [1200, 684], at: [900, 620],
  set: (a) => a.js(LOGO + "const d=M.newDoc({w:595.28,h:595.28,title:'Garden club logo'});st.openDoc(d);const id=M.uid();app.doc.images[id]={mime:'image/png',data,w:900,h:900,name:'Logo'};const o={id:M.uid(),type:'image',rot:0,shape:1,fill:null,line:null,img:id,x:60,y:60,w:475,h:475};st.page().objects.push(o);st.commit();P.show('media');C.fit();st.select([o.id])"),
  async play(a) {
    await a.click(onBar('Trace')); await a.wait(400); await a.cut(async () => { await a.until("!!$('.trpic path')&&!$('.trstage.working')"); await a.wait(300); }); await a.wait(500); await a.slide(bar('.trdlg', 'Smoothness'), 0.85, 700); await a.wait(500);
    await a.click("$('.trdlg footer .primary')"); await a.wait(700); await a.click(onBar('Edit points')); a.cam("$('#world')", 820, 900, 60, -60); await a.wait(900);
    const p = await a.js("const b=$('#stage').getBoundingClientRect();return $$('[data-n]').filter(e=>e.classList.contains('pt')).map(e=>e.getBoundingClientRect()).map(r=>[r.x+r.width/2,r.y+r.height/2]).filter(([x])=>x>b.x&&x<b.right).sort((a,b)=>a[1]-b[1])[0]");
    if (!p) throw Error('no points'); await a.drag(p, [p[0] + 26, p[1] - 34], 900); await a.wait(1000);
  } };

exports.recolour = { dpr: 1, size: [1330, 760], out: [1200, 684], cam: onDialog(1330), at: [820, 520],
  set: (a) => a.js(`const d=M.newDoc({w:500,h:500});st.openDoc(d);await C.insertImage(new TextEncoder().encode(${JSON.stringify(PLANT)}),'image/svg+xml',{name:'Plant'});C.fit();(await I('recolour')).recolourDialog(st.page().objects[0])`),
  async play(a) {
    await a.click(inDialog('Shuffle')); await a.wait(700); await a.click(inDialog('Design colours')); await a.wait(800); await a.click(inDialog('One colour')); await a.wait(700);
    const hue = bar('.rctools', 'Shift'); await a.slide(hue, 0.8, 1100); await a.slide(hue, 0.25, 1100); await a.wait(700); await a.click(inDialog('Reset')); await a.wait(600);
  } };

exports.booklet = { size: [1100, 900], out: [840, 612], desk: true, cam: onDialog(760), at: [700, 700],
  set: (a) => a.js(WORK + "const d=P.templateDoc(wk('Barbers','Flyer 2'));d.title='Barber programme';for(const n of ['Flyer 1','Flyer 4','Flyer 5'])d.pages.push(...T.buildPages(wk('Barbers',n),d,d.page.w,d.page.h));st.openDoc(d);C.fit();(await I('export')).exportDialog('pdf')"),
  async play(a) {
    const how = "$$('.expdlg select').find(x=>[...x.options].some(o=>o.value==='book'))"; await a.choose(how, 'book'); await a.wait(1300);
    await a.click("$$('.expdlg .marks label').find(l=>l.textContent.includes('Crop marks'))"); await a.wait(1300); await a.choose(how, 'many'); await a.wait(1500);
  } };

exports.merge = { size: [1100, 800], out: [840, 612], cam: () => [640, 400, 960], at: [760, 660],
  set: (a) => a.js("st.openDoc(M.newDoc({w:420,h:298,title:'Invitation'}));const X=await I('words');app.doc.merge=X.makeList('Guests.csv',X.parseCsv('First name,Last name,Town\\nAnna,Berg,Oslo\\nSam,Reed,Leeds\\nMaya,Stone,Bath\\nLeo,Park,York'));st.touched();C.insert(M.newText(app.doc,[M.para('Dear «First name»,',{size:34,b:true,color:'#14577a'}),M.para('you are invited to our summer open day in «Town».',{size:20})],{x:36,y:70,w:348,h:150},{auto:false}));st.select([]);P.show('merge');C.fit()"),
  async play(a) {
    await a.click("$('#side .check')"); await a.wait(400); for (let i = 0; i < 3; i++) { await a.click(label('Next entry')); await a.wait(600); if (!i) a.still(); await a.wait(350); }
  } };

exports.cmyk = { size: [1100, 800], out: [840, 612], cam: () => [520, 400, 960], at: [760, 700],
  set: (a) => a.js(WORK + "st.openDoc(P.templateDoc(W.workList('Florists').find(t=>t.name.startsWith('Flyer 2'))));const N=await I('inks');N.setInkMode(true);P.show(null);C.fit();await new Promise(r=>setTimeout(r,500));const c=st.page().objects.find(o=>o.type==='shape'&&o.fill?.type==='solid'&&!/^#f|^#e/i.test(o.fill.color)).fill.color;st.select(st.page().objects.filter(o=>o.type==='shape'&&o.fill?.color===c).map(o=>o.id));Object.assign(app.view,{z:0.93,x:125,y:120});C.place()"),
  async play(a) {
    await a.click("$('#ctx .colorbtn')"); await a.wait(300); await a.cam([485, 330], 790, 1000); const ink = (n) => label(n + ', slider');
    await a.slide(ink('Cyan'), 0.1, 800); await a.slide(ink('Magenta'), 0.75, 800); await a.slide(ink('Yellow'), 0.35, 700); await a.wait(900);
  } };

// Types over what a field holds.
const fill = async (a, t, s, ms = 45) => { await a.click(t); await a.js(`${t}.select()`); await a.type(s, ms); };

exports.qr = { dpr: 1.2, size: [1100, 840], out: [840, 816], cam: onDialog(760), at: [720, 740],
  set: (a) => a.js("st.openDoc(P.templateDoc(T.TEMPLATES.find(t=>t.group==='Posters')));P.show(null);C.fit();(await I('makers')).qrDialog()"),
  async play(a) {
    await fill(a, "$('.qrdlg [data-f=url]')", 'www.example.com/menu', 48); await a.wait(350); await a.click(inDialog('Dots')); await a.wait(700);
    for (const c of ['#1d4ed8', '#047857', '#9d174d']) { await a.choose("$('.qrdlg input[type=color]')", c); await a.wait(750); if (c === '#047857') a.still(); }
    await a.click(inDialog('Squares')); await a.wait(700); await a.click(inDialog('Dots')); await a.wait(700);
  } };

exports.chart = { dpr: 1.2, size: [1360, 800], out: [1480, 760], cam: onDialog(1130, -72), at: [900, 640],
  set: (a) => a.js("st.openDoc(M.newDoc({w:842,h:595,title:'Yearly report'}));P.show(null);C.fit();(await I('makers')).chartDialog();const c=$('.mkdlg [data-k=title]');c.value='Visitors by season';c.dispatchEvent(new Event('input'))"),
  async play(a) {
    for (const [k, v] of [['1,1', '95'], ['2,1', '180'], ['3,1', '240'], ['4,1', '130']]) { await fill(a, `$('.mkdlg [data-at="${k}"]')`, v, 70); await a.wait(260); }
    for (const n of ['lines', 'area', 'ring', 'columns']) { await a.click(`$('.mkdlg .chips [data-k=${n}]')`); await a.wait(850); if (n === 'area') a.still(); }
  } };

exports.sizes = { dpr: 1.2, size: [1280, 730], out: [1200, 684], cam: onDialog(1160), at: [900, 640],
  set: (a) => a.js("st.openDoc(P.templateDoc(by('Coffee shop')??T.TEMPLATES.find(t=>t.group==='Posters')));P.show(null);C.fit();const d=(await I('sizes')).sizesDialog();for(let i=0;i<100&&!d.dataset.ready;i++)await new Promise(r=>setTimeout(r,100))"),
  async play(a) {
    a.still(); await a.wait(500); await a.click("$('.szdlg [data-size=\"Pin\"]')??$$('.szcard')[4]"); await a.wait(450); await a.click("$('.szdlg [data-size=\"Web banner\"]')??$$('.szcard')[7]"); await a.wait(500);
    await a.scroll("[$('.szdlg'),...$$('.szdlg *')].find(e=>e.scrollHeight>e.clientHeight+40&&/auto|scroll/.test(getComputedStyle(e).overflowY))", 420, 1500); await a.wait(700); await a.click("$$('.szcard')[9]"); await a.wait(500);
    await a.scroll("[$('.szdlg'),...$$('.szdlg *')].find(e=>e.scrollHeight>e.clientHeight+40&&/auto|scroll/.test(getComputedStyle(e).overflowY))", 0, 1100); await a.wait(700);
  } };

// StockSnap pictures are all CC0, so they may be shown on the website.
exports.photos = { dpr: 1.2, size: [1100, 840], out: [840, 816], cam: () => [480, 420, 860], at: [640, 640],
  set: (a) => a.js("st.openDoc(M.newDoc({w:595.28,h:595.28,title:'Coffee morning'}));P.show('photos');C.fit();await new Promise(r=>setTimeout(r,300));$('#side [data-k=snap]').click()"),
  async play(a) {
    await a.click("$('#side input')"); await a.type('coffee', 90); await a.click("txt('#side button','Search')"); await a.wait(300); await a.cut(async () => { await a.until("$$('#side img').filter(i=>i.complete&&i.naturalWidth).length>5"); await a.wait(900); }); await a.wait(700);
    await a.move("$$('#side img')[1]"); await a.wait(300); await a.cut(async () => { await a.click(); await a.until("st.page().objects.length>0"); await a.js("const o=st.page().objects[0],k=Math.max(595.28/o.w,595.28/o.h);o.w*=k;o.h*=k;o.x=(595.28-o.w)/2;o.y=(595.28-o.h)/2;st.commit();st.emit('redraw')"); await a.wait(600); }); a.cam(null, 860, 1100, 120, 0); await a.wait(1200); a.still(); await a.wait(1100);
  } };

exports.animate = { size: [1280, 657], out: [1480, 760], at: [900, 560],
  set: (a) => a.js("Element.prototype.requestFullscreen=async()=>{};st.openDoc(P.templateDoc(by('Startup pitch, Aurora Sea')));for(const p of app.doc.pages){delete p.trans;for(const o of p.objects)delete o.anim}st.commit();P.show(null);C.fit();st.select([st.page().objects.filter(o=>o.story)[0].id])"),
  async play(a) {
    await a.click(onBar('Animate')); a.cam("$('.movepop')", 880, 900, 200, 10); await a.wait(900); for (const n of ['rise', 'fly']) { await a.move(`$('.movepop [data-move=${n}]')`); await a.wait(850); } await a.click("$('.movepop [data-move=zoom]')"); await a.wait(1100); a.still(); await a.wait(300);
    await a.key('Escape'); await a.js("(await I('dom')).closePop();st.select([])"); await a.wait(300); await a.click(onBar('Slide change')); a.cam("$('.movepop')", 880, 900, -160, -10); await a.wait(900); for (const n of ['push', 'split']) { await a.move(`$('.movepop [data-move=${n}]')`); await a.wait(850); } await a.click("$('.movepop [data-move=circle]')"); await a.wait(800); await a.cam(null, 1280, 900); await a.wait(300);
  } };

exports.barcode = { dpr: 1.2, size: [1100, 840], out: [840, 816], cam: onDialog(800), at: [720, 740],
  set: (a) => a.js("st.openDoc(P.templateDoc(T.TEMPLATES.find(t=>t.group==='Posters')));P.show(null);C.fit();(await I('makers')).barDialog();const c=$('dialog[open] [data-f=text]');c.value='';c.dispatchEvent(new Event('input'))"),
  async play(a) {
    await fill(a, "$('dialog[open] [data-f=text]')", '501234567890', 60); await a.wait(900); a.still(); await a.click("$('dialog[open] [data-k=isbn]')"); await a.wait(250); await fill(a, "$('dialog[open] [data-f=text]')", '978316148410', 50); await a.wait(800);
    await a.click("$('dialog[open] [data-k=code128]')"); await a.wait(250); await fill(a, "$('dialog[open] [data-f=text]')", 'TICKET-0042', 60); await a.wait(700); for (const c of ['#1d4ed8', '#0f3d2e']) { await a.choose("$$('dialog[open] input[type=color]')[0]", c); await a.wait(700); }
  } };

const NEWS = `const d=M.newDoc({w:842,h:595,title:'Village news'}),R=(x,y,w,h,c,k=1)=>M.newShape(k,{x,y,w,h},{fill:{type:'solid',color:c,alpha:1}}),t=(s,x,y,w,h,o,p={})=>M.newText(d,[M.para(s,o,p)],{x,y,w,h},{inset:[0,0,0,0]}),H={font:'Georgia',size:23,b:true,color:'#1f2d3d'},B={font:'Segoe UI',size:11.5,color:'#44515e'};
const body=['Come and plant bulbs with us behind the village hall. Bring gloves and a friend, and stay for soup afterwards.','Every loaf on the long table was made by a neighbour. Take a slice, leave a recipe, and vote for your favourite.','The choir meets on Thursdays at seven. No need to read music, only to turn up and enjoy singing with others.','Swap a book you have read for one you have not. The shelf by the door is open every day until six.'],hs=['Garden morning','Bread and butter','Sing along','Take a book'],cs=['#f2b84b','#d9694a','#4a8fb8','#6b8f5a'];
d.pages[0].objects=[R(0,0,842,120,'#1f4e5f'),t('Village news',44,30,520,64,{font:'Georgia',size:48,b:true,color:'#ffffff'}),t('Spring issue',620,56,180,26,{font:'Segoe UI',size:14,color:'#d6e8ec'},{align:'right'}),...hs.flatMap((h,i)=>{const x=44+(i%2)*390,y=150+(i>>1)*214;return [R(x,y,364,190,'#f6f3ec',2),R(x+20,y+24,54,54,cs[i],3),t(h,x+90,y+36,256,34,H),t(body[i],x+20,y+96,324,80,B)]})];`;
exports.styles = { dpr: 1.2, size: [1280, 730], out: [1200, 684], at: [700, 560],
  set: (a) => a.js(NEWS + "st.openDoc(d);const X=await I('styles');X.stylesFrom(d);P.show('text');await new Promise(r=>setTimeout(r,300));C.fit();$('.txtstyles').scrollIntoView({block:'center'})"),
  async play(a) {
    const edit = "$$('#side .styrow')[1].querySelectorAll('button')[1]", field = (t) => `$$('dialog[open] label').find(l=>l.textContent.startsWith('${t}')).querySelector('select,input')`;
    await a.click(edit); await a.wait(500); await a.choose(field('Font'), 'Arial Black'); await a.wait(450); await a.choose("$('dialog[open] input[type=color]')", '#c2410c'); await a.wait(500); await a.click(inDialog('Change everywhere')); await a.wait(1100); a.still(); await a.wait(400);
    await a.click(edit); await a.wait(450); await a.choose(field('Font'), 'Georgia'); await a.wait(300); await a.click(bar('dialog[open]', 'Italic')); await a.wait(300); await a.choose("$('dialog[open] input[type=color]')", '#1d4ed8'); await a.wait(400); await a.click(inDialog('Change everywhere')); await a.wait(1300);
  } };

exports.comments = { dpr: 1.2, size: [1100, 840], out: [840, 816], cam: () => [690, 420, 800], at: [560, 700],
  set: (a) => a.js("const d=P.templateDoc(by('Event flyer'));st.openDoc(d);localStorage.setItem('pf-name',JSON.stringify('Sam Reed'));P.show(null);C.fit();const o=st.page().objects.filter(x=>x.story)[0];d.comments=[{id:'c1',page:st.page().id,obj:o.id,x:.62,y:.38,by:'Maya Lind',time:Date.now()-36e5,text:'Could the title be in blue, like our logo?'}];st.emit('comments-in');st.emit('redraw')"),
  async play(a) {
    await a.click("$('.pin')"); await a.wait(700); await a.click("$('.cthread textarea')"); await a.type('Good idea, here it is.', 45); await a.wait(200); await a.click("$('.cthread .primary')"); await a.wait(600); a.still();
    await a.js("const o=st.page().objects.filter(x=>x.story)[0];for(const p of app.doc.stories[o.story].paras)for(const r of p.runs)r.color='#1d4ed8';st.commit();st.emit('redraw')"); await a.wait(1000); await a.click("txt('.cthread button','Resolve')"); await a.wait(1200);
  } };

exports.describe = { dpr: 1.2, size: [1100, 840], out: [840, 816], cam: onDialog(860), at: [700, 760],
  set: (a) => a.js(LOGO + `st.openDoc(M.newDoc({w:595.28,h:595.28,title:'Garden club'}));await C.insertImage(new TextEncoder().encode(${JSON.stringify(PLANT)}),'image/svg+xml',{name:'Plant'});const p=st.selected()[0];p.x=40;p.y=60;await C.insertImage(data,'image/png',{name:'Logo'});const o=st.selected()[0];o.w=o.h=200;o.x=330;o.y=330;st.commit();st.select([]);P.show(null);C.fit();(await I('describe')).describeAll()`),
  async play(a) {
    const areas = "$$('dialog[open] textarea')"; await a.click(areas + '[0]'); await a.type('A green plant in a red pot', 48); await a.wait(500); a.still(); await a.click(areas + '[1]'); await a.type('Our round logo with leaves', 48); await a.wait(800); await a.click(inDialog('Save')); await a.wait(1000);
  } };

// The files are samples from the tests under other names.
exports.convert = { dpr: 1.2, size: [1280, 730], out: [1200, 684], cam: onDialog(1120), at: [900, 640],
  desk: `const F=[['Summer fair.pub','Sample.pub'],['Club newsletter.pub','Sample2.pub'],['Price list 2009.pub','Sample.pub'],['Choir concert.pub','Sample2.pub']],out={id:'o',name:'Converted'},slow=(ms)=>new Promise(r=>setTimeout(r,ms));window.pressforgeDesktop=new Proxy({pdfBytes:async()=>{await slow(120);return new Uint8Array(20)},batch:{pick:async()=>({files:F.map(([name],i)=>({id:String(i),name,rel:''})),out,from:'Old designs'}),out:async()=>out,read:async(i)=>{await slow(200);return new Uint8Array(await (await fetch('pressforge://app/tests/fixtures/'+F[+i][1])).arrayBuffer())},write:async(o)=>{await slow(40);return o.name},show:async()=>{}}},{get:(t,k)=>k in t?t[k]:["cloud","create","fonts","update","inkProfiles","then"].includes(k)?undefined:async()=>null})`,
  set: (a) => a.js("P.show(null);(await I('batch')).batchDialog()"),
  async play(a) {
    await a.click(inDialog('Choose a folder')); await a.wait(800); await a.click("$('dialog[open] [data-k=pptx]')"); await a.wait(350); await a.click("$('dialog[open] [data-k=png]')"); await a.wait(500); a.still(); await a.click("$('dialog[open] [data-go]')"); await a.until("/made/.test($('.batchsay')?.textContent??'')"); await a.wait(1500);
  } };

// tools/pictures.cjs uses the same newsletter.
Object.defineProperty(exports, 'NEWS', { value: () => NEWS });
