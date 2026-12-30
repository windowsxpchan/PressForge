/* One design in many sizes: rearranges a page for another shape instead of only shrinking it. SPDX-License-Identifier: AGPL-3.0-only */
import { app, emit, urlOf, framesOf } from './state.js';
import { fitText } from './templates.js';
import { h, modal, toast, icon } from './dom.js';
import { allPages, walk, bounds, scaleContent, uid, stripPub, SIZES } from './model.js';
import { renderPage } from './render.js';

const px = (a, b) => [a * 0.75, b * 0.75];
export const SOCIAL = [['Square post', ...px(1080, 1080), '1080 \u00d7 1080 px'], ['Portrait post', ...px(1080, 1350), '1080 \u00d7 1350 px'], ['Story or reel', ...px(1080, 1920), '1080 \u00d7 1920 px'], ['Wide post', ...px(1600, 900), '1600 \u00d7 900 px'], ['Pin', ...px(1000, 1500), '1000 \u00d7 1500 px'], ['Video thumbnail', ...px(1280, 720), '1280 \u00d7 720 px'], ['Page cover', ...px(1640, 624), '1640 \u00d7 624 px'], ['Web banner', ...px(1200, 400), '1200 \u00d7 400 px']];
const PRINT = ['A3', 'A4', 'A5', 'Letter', 'Postcard', 'Invitation', 'Poster', 'Banner'];
export const TARGETS = [['For social media and websites', SOCIAL], ['For print', SIZES.flatMap(([, l]) => l).filter((s) => PRINT.includes(s[0]))], ['For screens', SIZES[0][1]]];

const sum = (l) => l.reduce((a, b) => a + b, 0);
/** Stretches of an axis that hold something, joined when they (nearly) touch: [[from, to]]. */
function stretches(list, near) { const out = []; for (const [a, b] of list.slice().sort((p, q) => p[0] - q[0])) { const l = out.at(-1); if (l && a <= l[1] + near) l[1] = Math.max(l[1], b); else out.push([a, b]); } return out; }
/** Places on the old axis to places on the new one: what holds things grows by k, the gaps take up the rest. */
function axis(parts, L, l, k) {
  const held = sum(parts.map(([a, b]) => b - a)), free = L - held, r = free > 1e-6 ? (l - held * k) / free : k, stops = [[0, 0]]; let o = 0, n = 0; for (const [a, b] of parts) { n += (a - o) * r; stops.push([a, n]); n += (b - a) * k; stops.push([b, n]); o = b; } stops.push([L, l]);
  return (v) => { if (v <= 0) return v * k; if (v >= L) return l + (v - L) * k; let i = 1; while (i < stops.length - 1 && stops[i][0] < v) i++; const [a, x] = stops[i - 1], [b, y] = stops[i]; return b - a < 1e-6 ? y : x + ((v - a) / (b - a)) * (y - x); };
}
/** Trims a picture so it fills a box of another shape without being stretched. */
function cover(o, w, hh) { if (o.type !== 'image' || !(o.w > 0 && o.h > 0)) return; const [t, b, l, r] = o.crop ?? [0, 0, 0, 0], was = o.w / o.h, now = w / hh, V = 1 - t - b, U = 1 - l - r; if (now > was) { const c = (V * (1 - was / now)) / 2; o.crop = [t + c, b + c, l, r]; } else if (now < was) { const c = (U * (1 - now / was)) / 2; o.crop = [t, b, l + c, r + c]; } }

function arrange(doc, objects, w, hh, seen) {
  const W = doc.page.w, H = doc.page.h, k0 = Math.min(w / W, hh / H), eps = Math.max(1, Math.min(W, H) * 0.012), bleed = doc.bleed ?? 0, all = objects.map((o) => { const b = bounds(o), l = b.x <= eps, t = b.y <= eps, r = b.x + b.w >= W - eps, d = b.y + b.h >= H - eps, flat = (o.type === 'shape' || o.type === 'image') && !o.story && !o.rot, square = o.type === 'image' || o.shape === 1 || o.shape === 2; let part = 'thing'; if (flat && l && t && r && d) part = 'back'; else if (flat && o.shape !== 3 && ((l && r) || (t && d) || (square && b.w > W * 0.72 && b.h > H * 0.6))) part = 'band'; else if (flat && (l || t || r || d)) part = 'deco'; return { o, b, l, t, r, d, part }; });
  const things = all.filter((x) => x.part === 'thing'), bands = all.filter((x) => x.part === 'band'), clip = (a, b, L) => [Math.max(0, a), Math.min(L, b)], near = Math.min(W, H) * 0.03, X = stretches(things.map(({ b }) => clip(b.x, b.x + b.w, W)), near), Y = stretches(things.map(({ b }) => clip(b.y, b.y + b.h, H)), near);
  const put = (o, k, cx, cy) => { scaleContent(doc, o, k, k, { seen }); o.x = cx - o.w / 2; o.y = cy - o.h / 2; }, box = (o, x, y, ww, h2) => { cover(o, ww, h2); if (o.line) o.line.w *= k0; if (o.shadow) { o.shadow.x *= k0; o.shadow.y *= k0; } Object.assign(o, { x, y, w: ww, h: h2 }); };
  const out = (v, on) => (on ? Math.min(bleed, Math.max(0, v)) : 0); // How far something ran past the edge before.
  const back = () => { for (const x of all) if (x.part === 'back') { const { b } = x, l = out(-b.x, true), t = out(-b.y, true), r = out(b.x + b.w - W, true), d = out(b.y + b.h - H, true); box(x.o, -l, -t, w + l + r, hh + t + d); } };
  const deco = (at) => { const k = Math.sqrt((w / W) * (hh / H)); for (const x of all) if (x.part === 'deco') { const { b } = x, cx = x.l ? (b.x + b.w / 2) * k : x.r ? w - (W - b.x - b.w / 2) * k : at.x(b.x + b.w / 2), cy = x.t ? (b.y + b.h / 2) * k : x.d ? hh - (H - b.y - b.h / 2) * k : at.y(b.y + b.h / 2); put(x.o, k, cx, cy); } };

  // A much wider page: what was one below the other goes side by side. A much taller one: the other way around.
  const turn = w / W / (hh / H), wide = turn > 1.9, tall = turn < 1 / 1.9, S = wide ? Y : X;
  if ((wide || tall) && S.length > 1 && (wide ? X : Y).length <= 2) {
    const total = sum(S.map(([a, b]) => b - a)), lo = (b) => (wide ? b.y : b.x), hi = (b) => (wide ? b.y + b.h : b.x + b.w), cuts = []; let run = 0; for (let i = 1; i < S.length; i++) { run += S[i - 1][1] - S[i - 1][0]; cuts.push({ cut: [S[i - 1][1], S[i][0]], off: Math.abs(run - total / 2) }); }
    // The most even split where every coloured band stays with its own half.
    const sidesAt = (cut) => bands.map((x) => { const { b } = x, across = wide ? x.l && x.r : x.t && x.d; if (b.w > W * 0.72 && b.h > H * 0.6 && !(x.l && x.r) && !(x.t && x.d)) return 'frame'; if (!across) return null; if ((wide ? x.t : x.l) && hi(b) >= cut[0] - eps && hi(b) <= cut[1] + eps) return 'first'; if ((wide ? x.d : x.r) && lo(b) >= cut[0] - eps && lo(b) <= cut[1] + eps) return 'second'; return null; }); let cut = null, sides = [null]; for (const c of cuts.sort((p, q) => p.off - q.off)) { const s = sidesAt(c.cut); if (!s.includes(null) && c.off < total * 0.42) { cut = c.cut; sides = s; break; } }
    if (!sides.includes(null)) {
      const half = [things.filter((x) => hi(x.b) <= cut[0] + eps), things.filter((x) => lo(x.b) >= cut[1] - eps)];
      if (half[0].length + half[1].length === things.length) {
        const room = wide ? [w / 2, hh] : [w, hh / 2], U = half.map((l) => { const x = Math.min(...l.map((t) => t.b.x)), y = Math.min(...l.map((t) => t.b.y)); return { x, y, w: Math.max(...l.map((t) => t.b.x + t.b.w)) - x, h: Math.max(...l.map((t) => t.b.y + t.b.h)) - y }; }), k = Math.min(...U.map((u) => Math.min((room[0] * 0.84) / u.w, (room[1] * 0.8) / u.h)), k0 * 3);
        back(); bands.forEach((x, i) => { if (sides[i] === 'frame') { const m = Math.min(x.b.x, x.b.y) * Math.sqrt((w / W) * (hh / H)); return box(x.o, m, m, w - 2 * m, hh - 2 * m); } const s = sides[i] === 'second' ? 1 : 0; box(x.o, wide ? s * (w / 2) : 0, wide ? 0 : s * (hh / 2), ...room); }); deco({ x: (v) => (v / W) * w, y: (v) => (v / H) * hh });
        half.forEach((l, i) => { const u = U[i], mx = (wide ? i * room[0] : 0) + room[0] / 2, my = (wide ? 0 : i * room[1]) + room[1] / 2; for (const t of l) put(t.o, k, mx + (t.b.x + t.b.w / 2 - u.x - u.w / 2) * k, my + (t.b.y + t.b.h / 2 - u.y - u.h / 2) * k); }); return;
      }
    }
  }
  // A taller page has room to spare, so words that stand on their own grow into it.
  const held = sum(Y.map(([a, b]) => b - a)), g = Math.max(1, Math.min(1.7, Math.sqrt(hh / H / k0), (hh * 0.86) / Math.max(1, held * k0))), inner = (a, b) => b.x < a.x + a.w - eps && b.x + b.w > a.x + eps && b.y < a.y + a.h - eps && b.y + b.h > a.y + eps, bare = (x) => g > 1.08 && x.o.type === 'text' && !x.o.rot && !x.o.fill && !x.o.link && !things.some((y) => y !== x && y.o.type !== 'text' && inner(y.b, x.b));
  const x = axis(X, W, w, k0), y = axis(Y, H, hh, k0 * g); back(); deco({ x, y });
  for (const { o, b } of bands) { const l = x(b.x), t = y(b.y); box(o, l, t, x(b.x + b.w) - l, y(b.y + b.h) - t); }
  for (const t of things) { const { o, b } = t, grow = bare(t); put(o, k0, x(b.x + b.w / 2), y(b.y + b.h / 2)); if (!grow) continue; const s = doc.stories[o.story]; if (!s || framesOf(doc, o.story).length > 1) continue; for (const p of s.paras) for (const r of p.runs) r.size *= g; o.y -= (o.h * (g - 1)) / 2; o.h *= g; fitText(s.paras, o); }
}
/** Gives a design another page size and rearranges every page for it. */
export function smartSize(doc, w, hh) { const seen = new Set(), k = Math.min(w / doc.page.w, hh / doc.page.h); for (const p of allPages(doc)) arrange(doc, p.objects, w, hh, seen); for (const s of ['l', 't', 'r', 'b']) doc.margin[s] *= k; doc.guides = { h: [], v: [] }; doc.page.w = w; doc.page.h = hh; return doc; }
/** A copy of a design in another size. Pictures are shared, everything else is its own. `pages` keeps only some. */
export function inSize(doc, [name, w, hh, , more], pages = null) {
  const { images, revisions, merge, ...rest } = doc, copy = { ...JSON.parse(JSON.stringify(rest)), images, revisions: [], id: uid('d'), title: `${doc.title}, ${name}` }; if (pages) copy.pages = pages.map((i) => copy.pages[i]); for (const s of Object.values(copy.stories)) { delete s.pub; stripPub(s.paras); } for (const p of allPages(copy)) { delete p.pub; for (const o of walk(p.objects)) { delete o.pub; o.cells?.forEach((c) => stripPub(c.paras)); } }
  if (more?.slides) copy.slides = true; else delete copy.slides; if (merge) copy.merge = merge; return smartSize(copy, w, hh);
}

const last = { on: new Set(['Square post', 'Story or reel', 'Wide post']), kind: 'png' };
export function sizesDialog() {
  app.editor?.stop(); const doc = app.doc; if (doc.page.infinite) return toast('An infinite canvas has no page size. Start a design with a page to use this.'); const pg = Math.min(app.pageIdx, doc.pages.length - 1), all = TARGETS.flatMap((t) => t[1]), same = (s) => Math.abs(s[1] - doc.page.w) < 1 && Math.abs(s[2] - doc.page.h) < 1, cards = [], on = new Set(all.filter((s) => last.on.has(s[0]) && !same(s)));
  const go = h('b', {}), tell = () => { go.textContent = on.size ? `${on.size} ${on.size === 1 ? 'size' : 'sizes'} picked` : 'Pick one or more sizes'; };
  const card = (s) => { const [name, w, hh, note] = s, k = Math.min(150 / w, 130 / hh), view = h('div', { class: 'thumb', style: `width:${w * k}px;height:${hh * k}px` }), b = h('button', { type: 'button', class: 'szcard', role: 'checkbox', 'data-size': name, 'aria-checked': String(on.has(s)), onclick: () => { if (on.has(s)) on.delete(s); else on.add(s); b.setAttribute('aria-checked', String(on.has(s))); tell(); } }, h('span', { class: 'szview' }, view), h('span', { class: 'sztick' }, icon('check', 14)), h('b', {}, name), h('small', {}, note)); cards.push(() => { const d = inSize(doc, s, [pg]), e = renderPage(d, d.pages[0], urlOf); e.style.transformOrigin = '0 0'; e.style.transform = `scale(${k})`; view.replaceChildren(e); }); return b; };
  const kind = h('select', { 'aria-label': 'Kind of picture', onchange: (e) => { last.kind = e.target.value; } }, [['png', 'PNG'], ['jpg', 'JPG'], ...(window.pressforgeDesktop ? [['pdf', 'PDF']] : [])].map(([v, t]) => h('option', { value: v, selected: v === last.kind }, t))), body = h('div', { class: 'szlist' }, TARGETS.flatMap(([t, l]) => { const L = l.filter((s) => !same(s)); return L.length === 0 ? [] : [h('h3', {}, t), h('div', { class: 'szgrid' }, L.map(card))]; }));
  const picked = () => { last.on = new Set([...on].map((s) => s[0])); if (!on.size) toast('Pick at least one size first.'); return [...on]; };
  const keep = async () => { const l = picked(); if (!l.length) return false; const { keepAs } = await import('./files.js'); toast(`Making ${l.length} ${l.length === 1 ? 'design' : 'designs'}\u2026`, 60000); try { for (const s of l) await keepAs(inSize(doc, s)); toast(`${l.length === 1 ? 'The new design is' : `${l.length} new designs are`} on the start screen, under "Carry on with".`, 7000); emit('kept'); } catch (e) { console.error(e); toast('The designs could not be made: ' + e.message, 8000); return false; } };
  const files = async () => { const l = picked(); if (!l.length) return false; const { exportSizes } = await import('./files.js'); try { if (await exportSizes(l.map((s) => ({ name: s[0], doc: inSize(doc, s), px: SOCIAL.includes(s) || s[4]?.slides })), last.kind)) toast('Exported.'); else return false; } catch (e) { console.error(e); toast(e.message, 8000); return false; } };
  tell(); const d = modal('Make other sizes', [h('p', { class: 'note' }, 'Your words and pictures are arranged again for every shape. This design stays as it is.'), h('div', { class: 'szfoot' }, go, h('label', { class: 'check' }, 'Save files as', kind)), body], [{ label: 'Make designs', primary: true, run: keep }, { label: 'Save as files', run: files }, { label: 'Cancel' }], 'szdlg');
  (async () => { for (const c of cards) { if (!d.isConnected) return; try { c(); } catch (e) { console.warn(e); } await new Promise((ok) => setTimeout(ok)); } d.dataset.ready = '1'; })(); return d;
}
