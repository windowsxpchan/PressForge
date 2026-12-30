/* Finds things that stop right at the page edge and lets them reach into the bleed. SPDX-License-Identifier: AGPL-3.0-only */
import { allPages } from './model.js';
const T = 1.5;
/** Which edges an object ends at without reaching the bleed: [left, top, right, bottom]. */
function short(doc, o, B) { const { w, h } = doc.page, a = [o.x, o.y, w - o.x - o.w, h - o.y - o.h]; return o.rot || o.hidden || o.type === 'text' || (o.type === 'shape' && !o.fill) ? [false, false, false, false] : a.map((v) => v <= T && v > -B + 0.2); }
const can = (o) => !o.locked && !o.line && (o.type === 'image' || (o.type === 'shape' && (o.shape ?? 1) === 1 && !o.custom)) && !(o.type === 'image' && ((o.shape ?? 1) !== 1 || o.custom || o.flipH || o.flipV));
export function edgeThings(doc) { const B = doc.bleed ?? 0, out = { can: [], not: [] }; if (!B || doc.page.infinite) return out; for (const p of allPages(doc)) for (const o of p.objects) if (short(doc, o, B).some(Boolean)) out[can(o) ? 'can' : 'not'].push(o); return out; }
/** Text inside keeps its place, and pictures grow evenly instead of being stretched. Returns how many things changed. */
export function intoBleed(doc) {
  const B = doc.bleed ?? 0, list = edgeThings(doc).can;
  for (const o of list) {
    const s = short(doc, o, B), { w, h } = doc.page, L = s[0] ? -B : o.x, U = s[1] ? -B : o.y, R = s[2] ? w + B : o.x + o.w, D = s[3] ? h + B : o.y + o.h;
    if (o.type === 'image') { const [t, b, l, r] = o.crop ?? [0, 0, 0, 0], W = o.w / (1 - l - r), H = o.h / (1 - t - b), cx = o.x + o.w / 2, cy = o.y + o.h / 2, x0 = o.x - l * W, y0 = o.y - t * H, k = Math.max(1, (cx - L) / (cx - x0), (R - cx) / (x0 + W - cx), (cy - U) / (cy - y0), (D - cy) / (y0 + H - cy)), X = cx - (cx - x0) * k, Y = cy - (cy - y0) * k, WW = W * k, HH = H * k, c = [(U - Y) / HH, (Y + HH - D) / HH, (L - X) / WW, (X + WW - R) / WW].map((v) => (v < 1e-6 ? 0 : v)); o.crop = c; }
    else if (o.story) { const i = o.inset ?? [3, 3, 3, 3]; o.inset = [i[0] + o.x - L, i[1] + o.y - U, i[2] + R - o.x - o.w, i[3] + D - o.y - o.h]; }
    Object.assign(o, { x: L, y: U, w: R - L, h: D - U });
  }
  return list.length;
}
