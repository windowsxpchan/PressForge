/* Turns many files into PDF, PowerPoint, pictures and more in one go. SPDX-License-Identifier: AGPL-3.0-only */
import { h, icon, modal, toast } from './dom.js';
import { readFile, makePub, packDoc, printJob, pagePicture, exportArea, saveBytes, safeName } from './files.js';
import { exportPptx } from './pptx.js';
import { zip } from './zip.js';
import { web } from './web.js';

const desk = globalThis.pressforgeDesktop, far = desk?.batch, OPENS = /\.(pub|pptx|potx|ppsx|pptm|ppt|pot|pps|pdf|ai|pforge)$/i, enc = new TextEncoder();
const KINDS = [['pdf', 'PDF', desk ? 'Text and shapes stay sharp' : 'Each page as a picture'], ['pptx', 'PowerPoint', 'A .pptx slideshow'], ['pforge', 'PressForge', 'To go on editing'], ['pub', 'Publisher', 'A .pub file'], ['png', 'PNG', 'A picture of each page'], ['jpg', 'JPG', 'Smaller pictures']];
/** A plain PDF with one JPEG on every page. pages: [{w, h, data, pw, ph}], sizes in points and pixels. */
export function picturePdf(pages, title = '') {
  const parts = [], at = []; let p = 0; const put = (u) => { const b = typeof u === 'string' ? enc.encode(u) : u; parts.push(b); p += b.length; }, obj = (n, s, data) => { at[n] = p; put(`${n} 0 obj\n${s}\n`); if (data) { put('stream\n'); put(data); put('\nendstream\n'); } put('endobj\n'); }, n = (v) => +v.toFixed(2), hex = '<FEFF' + [...title].flatMap((c) => c.split('')).map((c) => c.charCodeAt(0).toString(16).padStart(4, '0')).join('') + '>';
  put('%PDF-1.4\n'); obj(1, '<</Type/Catalog/Pages 2 0 R>>'); obj(2, `<</Type/Pages/Count ${pages.length}/Kids[${pages.map((_, i) => `${4 + i * 3} 0 R`).join(' ')}]>>`); obj(3, `<</Title ${hex}/Producer(PressForge)>>`);
  pages.forEach((g, i) => { const k = 4 + i * 3, draw = enc.encode(`q ${n(g.w)} 0 0 ${n(g.h)} 0 0 cm /P Do Q`); obj(k, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${n(g.w)} ${n(g.h)}]/Resources<</XObject<</P ${k + 2} 0 R>>>>/Contents ${k + 1} 0 R>>`); obj(k + 1, `<</Length ${draw.length}>>`, draw); obj(k + 2, `<</Type/XObject/Subtype/Image/Width ${g.pw}/Height ${g.ph}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${g.data.length}>>`, g.data); });
  const x = p; put(`xref\n0 ${at.length}\n0000000000 65535 f \n${at.slice(1).map((v) => `${String(v).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<</Size ${at.length}/Root 1 0 R/Info 3 0 R>>\nstartxref\n${x}\n%%EOF\n`); const out = new Uint8Array(p); let q = 0; for (const b of parts) { out.set(b, q); q += b.length; } return out;
}
/** One design in one format: [[ending of the name, data], …]. */
export async function convert({ doc, original = null }, kind, stop = () => false) {
  const area = (p) => exportArea(p, doc); if (kind === 'pforge') return [['.pforge', await packDoc(doc, original)]]; if (kind === 'pptx') return [['.pptx', new Uint8Array(await (await new Blob([await exportPptx(doc, area)])).arrayBuffer())]];
  if (kind === 'pub') { if (doc.page.infinite) throw new Error('An infinite canvas has no pages, so it cannot become a .pub file.'); const r = await makePub(doc, original); return [['.pub', r.bytes, r.lost.length]]; }
  if (kind === 'pdf' && desk) return [['.pdf', new Uint8Array(await desk.pdfBytes(await printJob(doc.pages, { doc, title: doc.title })))]];
  const out = [], many = doc.pages.length > 1; for (const [i, p] of doc.pages.entries()) { if (stop()) return []; const a = area(p), scale = Math.min(200 / 72, 5000 / Math.max(a.w, a.h)), data = await pagePicture(p, { doc, area: a, scale }, kind === 'png' ? 'image/png' : 'image/jpeg', 0.88); out.push(kind === 'pdf' ? { w: a.w, h: a.h, pw: Math.max(1, Math.round(a.w * scale)), ph: Math.max(1, Math.round(a.h * scale)), data } : [`${many ? ` page ${String(i + 1).padStart(String(doc.pages.length).length, '0')}` : ''}.${kind}`, data]); }
  return kind === 'pdf' ? [['.pdf', picturePdf(out, doc.title)]] : out;
}
const last = { kinds: ['pdf'], deep: true };
export function batchDialog() {
  let files = [], target = null, from = null, running = false, stop = false, results = null; const kinds = new Set(last.kinds), box = h('div', { class: 'stack batch' });
  const sameKind = (f, k) => f.name.toLowerCase().endsWith('.' + k), jobs = () => files.reduce((n, f) => n + [...kinds].filter((k) => !sameKind(f, k)).length, 0), base = (f) => f.name.replace(/\.[^.]+$/, '');
  const take = (r) => { if (!r) return; files = r.files; from = r.from ?? null; target = r.out ?? target; results = null; draw(); if (!files.length) toast(r.from ? 'There are no files in that folder that PressForge can open.' : 'Choose files that PressForge can open.', 6000); else if (r.more) toast(`Only the first ${files.length.toLocaleString()} files are taken.`, 6000); };
  const own = (folder) => new Promise((ok) => { const i = h('input', { type: 'file', accept: '.pub,.pptx,.potx,.ppsx,.pptm,.ppt,.pot,.pps,.pdf,.ai,.pforge', onchange: () => ok({ files: [...i.files].filter((f) => OPENS.test(f.name)).map((f) => ({ name: f.name, rel: folder ? (f.webkitRelativePath || '').split('/').slice(1, -1).join('/') : '', file: f })) }), oncancel: () => ok(null) }); i.multiple = true; if (folder) i.webkitdirectory = true; i.click(); });
  const pick = async (folder) => { try { take(far ? await far.pick({ folder, deep: last.deep }) : await own(folder)); } catch (e) { toast(e.message, 7000); } };
  const tell = (f, state, text) => { f.state = state; f.text = text; const e = f.row; if (e) { e.dataset.s = state; e.querySelector('small').textContent = text; if (state === 'busy') e.scrollIntoView({ block: 'nearest' }); } };
  const run = async () => {
    last.kinds = [...kinds]; running = true; stop = false; results = { done: 0, bad: 0, made: 0 }; const pack = {}; for (const f of files) { f.state = ''; f.text = f.rel; } draw(); const bar = box.querySelector('progress'), say = box.querySelector('.batchsay');
    for (const [i, f] of files.entries()) {
      if (stop) break; say.textContent = `File ${i + 1} of ${files.length}`; tell(f, 'busy', 'Working on it\u2026'); const want = [...kinds].filter((k) => !sameKind(f, k)), notes = []; let made = 0;
      if (!want.length) { tell(f, 'skip', 'Already in this format'); bar.value = i + 1; continue; }
      try {
        const got = await readFile(new Uint8Array(far ? await far.read(f.id) : await f.file.arrayBuffer()), f.name);
        for (const k of want) { if (stop) break; try { for (const [end, data, lost] of await convert(got, k, () => stop)) { const name = safeName(base(f)) + end; if (far) await far.write({ out: target.id, rel: f.rel, name, data }); else { const dir = f.rel ? f.rel + '/' : ''; let n = dir + name, z = 2; while (pack[n]) n = dir + name.replace(/(\.[^.]+)$/, ` (${z++})$1`); pack[n] = data; } made++; if (lost) notes.push(`${lost} ${lost === 1 ? 'thing' : 'things'} a .pub cannot hold`); } } catch (e) { console.warn(f.name, k, e); notes.push(`${KINDS.find((x) => x[0] === k)[1]} did not work: ${clean(e)}`); f.failed = true; } }
      } catch (e) { console.warn(f.name, e); notes.push(e.code === 'password' ? 'It is locked with a password. Open it by itself first.' : clean(e)); f.failed = true; }
      results.made += made; if (f.failed) results.bad++; else if (made) results.done++; delete f.failed; tell(f, notes.length ? (made ? 'warn' : 'bad') : stop && !made ? '' : 'ok', notes.join('. ') || (made ? `${made} ${made === 1 ? 'file' : 'files'} made` : 'Stopped')); bar.value = i + 1; await new Promise((r) => setTimeout(r));
    }
    running = false; results.stopped = stop; if (!far && results.made) { const l = Object.entries(pack); try { if (l.length === 1) { const [n, d] = l[0], ext = n.split('.').pop(); await saveBytes(d, n.split('/').pop(), 'application/octet-stream', ext); } else await saveBytes(await zip(pack), 'Converted files.zip', 'application/zip', 'zip'); } catch (e) { toast(e.message, 7000); } } draw();
  };
  const clean = (e) => String(e.message || e).replace(/^Error invoking remote method '[\w-]+': (Error: )?/, '').slice(0, 200);
  const draw = () => {
    const n = files.length, R = results; box.replaceChildren(...[
      !running && h('div', { class: 'batchpick' }, h('button', { type: 'button', class: n ? 'plain' : 'primary', onclick: () => pick(true) }, icon('folder', 18), n ? 'Another folder' : 'Choose a folder'), h('button', { type: 'button', class: 'plain', onclick: () => pick(false) }, icon('open', 18), 'Choose files')),
      !running && far && h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: last.deep, onchange: (e) => { last.deep = e.target.checked; } }), 'Also look in the folders inside it'),
      !n && h('p', { class: 'note' }, 'PressForge opens Publisher, PowerPoint, PDF, Illustrator and PressForge files, one after the other, and saves a copy of each. Your own files are never changed.'),
      n > 0 && h('h3', {}, 'Turn them into'), n > 0 && h('div', { class: 'batchkinds', role: 'group', 'aria-label': 'Turn them into' }, KINDS.map(([k, t, s]) => h('button', { type: 'button', class: 'batchkind' + (kinds.has(k) ? ' on' : ''), 'data-k': k, 'aria-pressed': String(kinds.has(k)), disabled: running, onclick: () => { if (kinds.has(k)) { if (kinds.size > 1) kinds.delete(k); } else kinds.add(k); results = null; draw(); } }, h('b', {}, t), h('small', {}, s)))),
      n > 0 && far && h('div', { class: 'batchout' }, icon('folder', 18), h('span', {}, h('small', {}, 'Save in'), h('b', {}, target?.name ?? 'Choose a folder')), !running && h('button', { type: 'button', class: 'plain', onclick: async () => { const t = await far.out(); if (t) { target = t; draw(); } } }, 'Change')), n > 0 && !far && !running && !R && h('p', { class: 'note' }, web && kinds.has('pdf') ? 'You get one ZIP file. PDF pages are pictures here; the free Windows program keeps text and shapes sharp.' : 'You get one ZIP file with everything in it.'),
      (running || R) && h('div', { class: 'batchgo' }, h('progress', { max: String(n || 1), value: String(running ? 0 : n) }), h('span', { class: 'batchsay', role: 'status' }, running ? '' : `${R.made.toLocaleString()} ${R.made === 1 ? 'file' : 'files'} made${R.bad ? `, ${R.bad} had a problem` : ''}${R.stopped ? ', then stopped' : ''}.`)),
      n > 0 && h('div', { class: 'batchlist' }, files.slice(0, 1000).map((f) => (f.row = h('div', { class: 'batchrow', 'data-s': f.state ?? '' }, h('i'), h('span', {}, h('b', {}, f.name), h('small', {}, f.text ?? f.rel ?? '')))))), n > 1000 && h('p', { class: 'note' }, `and ${(n - 1000).toLocaleString()} more`),
      h('div', { class: 'batchfoot' }, running ? h('button', { type: 'button', class: 'plain', onclick: (e) => { stop = true; e.target.disabled = true; e.target.textContent = 'Stopping\u2026'; } }, 'Stop') : [R && far && R.made > 0 && h('button', { type: 'button', class: 'plain', onclick: () => far.show(target.id) }, 'Open the folder'), h('button', { type: 'button', class: R ? 'primary' : 'plain', onclick: () => d.close() }, 'Close'), !R && h('button', { type: 'button', class: 'primary', disabled: !jobs() || (far && !target), 'data-go': '', onclick: run }, n ? `Convert ${n} ${n === 1 ? 'file' : 'files'}` : 'Convert')])].flat().filter(Boolean));
  };
  draw(); const d = modal('Convert many files', box, [], 'batchdlg'); d.addEventListener('close', () => { stop = true; }); d.addEventListener('cancel', (e) => { if (running) e.preventDefault(); }); d.take = take; return d;
}
