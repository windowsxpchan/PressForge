/* Turns a preset or custom shape into SVG path data. The command set and formulas follow libmspub.
 * This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0.
 * If a copy of the MPL was not distributed with this file, You can obtain one at http://mozilla.org/MPL/2.0/. */
import { SHAPES, SHAPE_TYPES } from './pub/shapes-data.js';

const byType = new Map();
for (const [name, n] of Object.entries(SHAPE_TYPES)) if (SHAPES[name]) byType.set(n, SHAPES[name]);
export const hasShape = (n) => byType.has(n);
export const LINE_TYPES = new Set([20, 32, 33, 34]);
const D = Math.PI / 180;

function calculator(def, adj, w, h) {
  const defaults = def.a ?? [], values = Array.from({ length: Math.max(defaults.length, adj?.length ?? 0) }, (_, i) => adj?.[i] ?? defaults[i] ?? 0), seen = new Set();
  const special = (a) => {
    if (a >= 327 && a <= 336) { const v = values[a - 327] ?? 0; return (def.shift >> (a - 327)) & 1 ? v >> 16 : v; }
    if (a === 0x600) return h ? w / h : 0;
    if (a & 0x400) return calc(a & 255);
    return a === 322 ? def.w : a === 323 ? def.h : 0;
  };
  const calc = (i) => {
    const c = def.c?.[i]; if (!c || seen.has(i)) return 0;
    seen.add(i);
    const [f, a, b, d] = c, x = f & 0x2000 ? special(a) : a, y = f & 0x4000 ? special(b) : b, z = f & 0x8000 ? special(d) : d;
    seen.delete(i);
    switch (f & 255) {
      case 0: case 14: return x + y - z;
      case 1: return (x * y) / (z || 1);
      case 2: return (x + y) / 2;
      case 3: return Math.abs(x);
      case 4: return Math.min(x, y);
      case 5: return Math.max(x, y);
      case 6: return x ? y : z;
      case 7: return Math.sqrt(x * y * z);
      case 8: return Math.atan2(y, x) / D;
      case 9: return x * Math.sin(y * D);
      case 10: return x * Math.cos(y * D);
      case 11: return x * Math.cos(Math.atan2(z, y));
      case 12: return x * Math.sin(Math.atan2(z, y));
      case 13: return Math.sqrt(x);
      case 15: return z * Math.sqrt(1 - (x / y) ** 2);
      case 16: return x * Math.tan(y);
      case 0x80: return Math.sqrt(z * z - x * x);
      case 0x81: return Math.cos(z * D) * (x - 10800) + Math.sin(z * D) * (y - 10800) + 10800;
      case 0x82: return -(Math.sin(z * D) * (x - 10800) - Math.cos(z * D) * (y - 10800)) + 10800;
      default: return 0;
    }
  };
  return (v) => { const r = v > 0x7fffffff ? calc(v - 0x80000000) : v; return Number.isFinite(r) ? r : 0; };
}

const COUNT = { 0xa2: 3, 0xa3: 4, 0xa4: 4, 0xa5: 4, 0xa6: 4 };
/** Returns {d (one line per separately painted part), open, text:[l,t,r,b]|null} for an object of size w x h (points). */
export function shapePath(type, adj, custom, w, h) {
  const n = (v) => Math.round(v * 1000) / 1000;
  if (LINE_TYPES.has(type) && !custom) return { d: `M0 0L${n(w)} ${n(h)}`, open: true, text: null };
  const def = custom ? { ...custom, shift: 0 } : byType.get(type);
  if (!def || type === 1 || type === 75 || type === 202) if (!custom) return { d: `M0 0H${n(w)}V${n(h)}H0Z`, open: false, text: null };
  const val = calculator(def, adj, w, h), sx = w / (def.w || 21600), sy = h / (def.h || 21600), V = def.v ?? [];
  const pt = (i) => [n(val(V[i][0]) * sx), n(val(V[i][1]) * sy)];
  const text = def.t?.[0] ? [val(def.t[0][0]?.[0] ?? 0) * sx, val(def.t[0][0]?.[1] ?? 0) * sy, val(def.t[0][1]?.[0] ?? def.w) * sx, val(def.t[0][1]?.[1] ?? def.h) * sy] : null;
  if (!def.s) return { d: V.map((_, i) => (i ? 'L' : 'M') + pt(i).join(' ')).join('') + (V.length > 2 ? 'Z' : ''), open: V.length <= 2, text };
  let d = '', i = 0, last = null, begun = false, closed = false;
  const ray = (px, py, rx, ry, cx, cy) => { const a = Math.atan2((py - cy) * rx, (px - cx) * ry); return [n(cx + rx * Math.cos(a)), n(cy + ry * Math.sin(a))]; };
  const arc = (from, to, rx, ry, cx, cy, cw) => {
    const m = (x) => ((x % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI), a = Math.atan2(cy - from[1], from[0] - cx), b = Math.atan2(cy - to[1], to[0] - cx);
    return `A${n(rx)} ${n(ry)} 0 ${(cw ? m(a - b) : m(b - a)) >= Math.PI ? 1 : 0} ${cw ? 1 : 0} ${to.join(' ')}`;
  };
  for (const seg of def.s) {
    const c = seg >> 8, k = seg & 255;
    if (c === 0x40) { for (let j = 0; j < (k || 1) && i < V.length; j++, i++) { last = pt(i); d += 'M' + last.join(' '); begun = true; } }
    else if (c === 0 || c === 0xac || c === 0xae) { for (let j = 0; j < k && i < V.length; j++, i++) { last = pt(i); d += (begun ? 'L' : 'M') + last.join(' '); begun = true; } }
    else if (c === 0x20 || c === 0xad || c === 0xaf || c === 0xb3) { if (!begun) { d += 'M0 0'; begun = true; } for (let j = 0; j < k && i + 2 < V.length; j++, i += 3) { last = pt(i + 2); d += `C${pt(i).join(' ')} ${pt(i + 1).join(' ')} ${last.join(' ')}`; } }
    else if (c === 0x60) { if (begun) { d += 'Z'; closed = true; } }
    else if (c === 0x80) { begun = false; d += "\n"; }
    else if (c === 0xa2) {
      for (let j = 0; j < Math.floor(k / 3) && i + 2 < V.length; j++, i += 3) {
        const [cx, cy] = pt(i), [rx, ry] = pt(i + 1), a = val(V[i + 2][0]), b = val(V[i + 2][1]);
        const at = (t) => [n(cx + rx * Math.cos(t * D)), n(cy + ry * Math.sin(t * D))], full = Math.abs(b - a) >= 360;
        d += 'M' + at(a).join(' ') + `A${rx} ${ry} 0 0 1 ${at((a + b) / 2).join(' ')}A${rx} ${ry} 0 0 1 ${at(b).join(' ')}` + (full ? 'Z' : ''); if (full) closed = true; last = at(b); begun = true;
      }
    } else if (COUNT[c]) {
      for (let j = 0; j < Math.floor(k / 4) && i + 3 < V.length; j++, i += 4) {
        const [x1, y1] = pt(i), [x2, y2] = pt(i + 1), rx = Math.abs(x1 - x2) / 2, ry = Math.abs(y1 - y2) / 2, cx = (x1 + x2) / 2, cy = (y1 + y2) / 2;
        const s = ray(...pt(i + 2), rx, ry, cx, cy), e = ray(...pt(i + 3), rx, ry, cx, cy);
        d += (begun && (c === 0xa3 || c === 0xa5) ? 'L' : 'M') + s.join(' ') + arc(s, e, rx, ry, cx, cy, c >= 0xa5); last = e; begun = true;
      }
    } else if (c === 0xa7 || c === 0xa8) {
      let first = true;
      for (let j = 0; j < k && i < V.length; j++, i++) {
        const p = pt(i); if (!last) { last = p; d += 'M' + p.join(' '); begun = true; continue; }
        const dx = p[0] - last[0], dy = p[1] - last[1], opp = (dx < 0 && dy >= 0) || (dx >= 0 && dy < 0); let horiz = c === 0xa7;
        if (j === 0) first = opp; else if (opp ? !first : first) horiz = !horiz;
        const q = horiz ? [p[0], last[1]] : [last[0], p[1]], K = 0.5523;
        d += `C${n(last[0] + (q[0] - last[0]) * K)} ${n(last[1] + (q[1] - last[1]) * K)} ${n(p[0] + (q[0] - p[0]) * K)} ${n(p[1] + (q[1] - p[1]) * K)} ${p.join(' ')}`; last = p;
      }
    }
  }
  return { d: d.trim(), open: !closed && !d.includes('Z'), text };
}
