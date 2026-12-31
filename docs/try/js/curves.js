/* Outlines as points and curves: reading, writing, simplifying, and finding them in a picture. No drawing here. SPDX-License-Identifier: AGPL-3.0-only
 * A path is a list of ['M',x,y] ['L',x,y] ['C',x1,y1,x2,y2,x,y] ['Z'].
 * A line is { closed, pts: [{ x, y, a, b, smooth }] }, where a and b are the handles before and after the point, or null. */

// ---- paths -------------------------------------------------------------------------------------------
/** The exact box around a path, bulges of curves included. */
export function boxOf(p) {
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity, x0 = 0, y0 = 0; const put = (x, y) => { if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > d) d = y; };
  for (const s of p) {
    if (s[0] === 'C') {
      const [, x1, y1, x2, y2, x3, y3] = s; put(x3, y3);
      for (const [q0, q1, q2, q3, ver] of [[x0, x1, x2, x3, 0], [y0, y1, y2, y3, 1]]) {
        const A = -q0 + 3 * q1 - 3 * q2 + q3, B = 2 * (q0 - 2 * q1 + q2), C = q1 - q0, D = B * B - 4 * A * C, t = Math.abs(A) < 1e-9 ? [-C / (B || 1e-9)] : D < 0 ? [] : [(-B + Math.sqrt(D)) / (2 * A), (-B - Math.sqrt(D)) / (2 * A)];
        for (const u of t) if (u > 0 && u < 1) { const v = (1 - u) ** 3 * q0 + 3 * (1 - u) ** 2 * u * q1 + 3 * (1 - u) * u * u * q2 + u ** 3 * q3; if (ver) put(x3, v); else put(v, y3); }
      }
    } else if (s[0] !== 'Z') put(s[1], s[2]);
    if (s[0] !== 'Z') { x0 = s.at(-2); y0 = s.at(-1); }
  }
  return { x: a, y: b, w: c - a, h: d - b };
}
/** Writes a path in the form Publisher and PressForge use for free shapes. */
export function custom(p, b) {
  const W = Math.max(1, Math.round(b.w * 100)), H = Math.max(1, Math.round(b.h * 100)), v = [], s = [], put = (x, y) => v.push([Math.round((x - b.x) * 100), Math.round((y - b.y) * 100)]); let last = null, n = 0; const end = () => { if (n) s.push((last === 'C' ? 0x2000 : 0) | n); n = 0; last = null; };
  for (const g of p) { if (g[0] === 'M') { end(); s.push(0x4000); put(g[1], g[2]); } else if (g[0] === 'Z') { end(); s.push(0x6001); } else { if (last !== g[0] || n === 255) end(); last = g[0]; n++; for (let i = 1; i < g.length; i += 2) put(g[i], g[i + 1]); } } end(); s.push(0x8000); return { v, s, w: W, h: H };
}
/** Reads SVG path data as shapePath writes it (M L H V C A Z, all absolute). Arcs become curves. */
export function parsePath(d) {
  const out = []; let x = 0, y = 0, sx = 0, sy = 0;
  for (const [, c, rest] of d.matchAll(/([MLHVCAZ])([^MLHVCAZ]*)/g)) {
    const n = (rest.match(/-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) ?? []).map(Number);
    if (c === 'Z') { out.push(['Z']); x = sx; y = sy; }
    else if (c === 'M') { [x, y] = n; sx = x; sy = y; out.push(['M', x, y]); for (let i = 2; i + 1 < n.length; i += 2) out.push(['L', (x = n[i]), (y = n[i + 1])]); }
    else if (c === 'L') for (let i = 0; i + 1 < n.length; i += 2) out.push(['L', (x = n[i]), (y = n[i + 1])]);
    else if (c === 'H') out.push(['L', (x = n.at(-1)), y]); else if (c === 'V') out.push(['L', x, (y = n.at(-1))]);
    else if (c === 'C') for (let i = 0; i + 5 < n.length; i += 6) { out.push(['C', ...n.slice(i, i + 6)]); x = n[i + 4]; y = n[i + 5]; }
    else for (let i = 0; i + 6 < n.length; i += 7) { out.push(...arc(x, y, ...n.slice(i, i + 7))); x = n[i + 5]; y = n[i + 6]; }
  }
  return out;
}
function arc(x1, y1, rx, ry, turn, large, sweep, x2, y2) {
  rx = Math.abs(rx); ry = Math.abs(ry); if (!rx || !ry || (x1 === x2 && y1 === y2)) return [['L', x2, y2]];
  const f = (turn * Math.PI) / 180, C = Math.cos(f), S = Math.sin(f), dx = (x1 - x2) / 2, dy = (y1 - y2) / 2, X = C * dx + S * dy, Y = -S * dx + C * dy, big = Math.sqrt((X / rx) ** 2 + (Y / ry) ** 2); if (big > 1) { rx *= big; ry *= big; }
  const q = rx * rx * Y * Y + ry * ry * X * X, k = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, (rx * rx * ry * ry - q) / q)), cX = (k * rx * Y) / ry, cY = (-k * ry * X) / rx, cx = C * cX - S * cY + (x1 + x2) / 2, cy = S * cX + C * cY + (y1 + y2) / 2;
  const a0 = Math.atan2((Y - cY) / ry, (X - cX) / rx); let da = Math.atan2((-Y - cY) / ry, (-X - cX) / rx) - a0; if (sweep && da < 0) da += 2 * Math.PI; if (!sweep && da > 0) da -= 2 * Math.PI;
  const n = Math.max(1, Math.ceil(Math.abs(da) / (Math.PI / 2) - 1e-6)), t = (4 / 3) * Math.tan(da / n / 4), at = (u, v) => [cx + C * rx * u - S * ry * v, cy + S * rx * u + C * ry * v], out = [];
  for (let i = 0; i < n; i++) { const a = a0 + (da * i) / n, b = a0 + (da * (i + 1)) / n, e = i === n - 1 ? [x2, y2] : at(Math.cos(b), Math.sin(b)); out.push(['C', ...at(Math.cos(a) - t * Math.sin(a), Math.sin(a) + t * Math.cos(a)), ...at(Math.cos(b) + t * Math.sin(b), Math.sin(b) - t * Math.cos(b)), ...e]); }
  return out;
}

// ---- points --------------------------------------------------------------------------------------------
const len = (x, y) => Math.hypot(x, y);
/** Whether both handles lie on one straight line through the point. */
const flat = (p) => { if (!p.a || !p.b) return false; const ax = p.x - p.a[0], ay = p.y - p.a[1], bx = p.b[0] - p.x, by = p.b[1] - p.y, m = len(ax, ay) * len(bx, by); return m > 0 && ax * bx + ay * by > 0 && Math.abs(ax * by - ay * bx) / m < 0.06; };
export function toLines(path) {
  const out = []; let now = null; const node = (x, y) => ({ x, y, a: null, b: null, smooth: false }), eps = (() => { const b = boxOf(path); return Math.max(0.02, (b.w + b.h) * 2e-5); })();
  const end = () => { if (now) { const f = now.pts[0], l = now.pts.at(-1); if (now.pts.length > 2 && now.closed && len(f.x - l.x, f.y - l.y) <= eps) { f.a = l.a; now.pts.pop(); } for (const p of now.pts) { for (const k of ['a', 'b']) if (p[k] && len(p[k][0] - p.x, p[k][1] - p.y) < eps / 4) p[k] = null; p.smooth = flat(p); } if (now.pts.length > 1) out.push(now); } now = null; };
  for (const s of path) {
    if (s[0] === 'M') { end(); now = { closed: false, pts: [node(s[1], s[2])] }; continue; }
    if (s[0] === 'Z') { if (now) { now.closed = true; const f = now.pts[0]; end(); now = { closed: false, pts: [node(f.x, f.y)] }; } continue; }
    now ??= { closed: false, pts: [node(0, 0)] }; const l = now.pts.at(-1); if (s[0] === 'L') { if (len(s[1] - l.x, s[2] - l.y) > eps / 4) now.pts.push(node(s[1], s[2])); } else { l.b = [s[1], s[2]]; now.pts.push({ ...node(s[5], s[6]), a: [s[3], s[4]] }); }
  }
  end(); return out;
}
export function toPath(lines) {
  const out = []; for (const { pts, closed } of lines) { if (pts.length < 2) continue; out.push(['M', pts[0].x, pts[0].y]); for (let i = 1; i < pts.length + (closed ? 1 : 0); i++) { const p = pts[i - 1], q = pts[i % pts.length]; if (p.b || q.a) out.push(['C', ...(p.b ?? [p.x, p.y]), ...(q.a ?? [q.x, q.y]), q.x, q.y]); else if (i < pts.length) out.push(['L', q.x, q.y]); } if (closed) out.push(['Z']); }
  return out;
}
const r2 = (v) => Math.round(v * 100) / 100;
export const pathData = (path) => path.map((s) => s[0] + s.slice(1).map(r2).join(' ')).join('');
export const countPoints = (lines) => lines.reduce((n, l) => n + l.pts.length, 0);
/** The four numbers of a piece between point i and the next, as [p0, c1, c2, p3]. */
export const pieceOf = (line, i) => { const p = line.pts[i], q = line.pts[(i + 1) % line.pts.length]; return [[p.x, p.y], p.b ?? [p.x, p.y], q.a ?? [q.x, q.y], [q.x, q.y]]; };
export const pieces = (line) => line.pts.length - (line.closed ? 0 : 1);
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
export const atT = ([a, b, c, d], t) => { const p = mix(a, b, t), q = mix(b, c, t), r = mix(c, d, t); return mix(mix(p, q, t), mix(q, r, t), t); };
/** The nearest place on the outline: { s, i, t, d }. */
export function nearest(lines, x, y) {
  let best = null; const gap = (P, t) => { const [u, v] = atT(P, t); return len(u - x, v - y); };
  lines.forEach((l, s) => { for (let i = 0; i < pieces(l); i++) { const P = pieceOf(l, i), straight = !l.pts[i].b && !l.pts[(i + 1) % l.pts.length].a; if (straight) { const dx = P[3][0] - P[0][0], dy = P[3][1] - P[0][1], t = Math.max(0, Math.min(1, ((x - P[0][0]) * dx + (y - P[0][1]) * dy) / (dx * dx + dy * dy || 1))), d = len(P[0][0] + dx * t - x, P[0][1] + dy * t - y); if (!best || d < best.d) best = { s, i, t, d }; continue; }
    const far = Math.min(...P.map((p) => p[0])) - x, far2 = x - Math.max(...P.map((p) => p[0])), far3 = Math.min(...P.map((p) => p[1])) - y, far4 = y - Math.max(...P.map((p) => p[1])); if (best && Math.max(far, far2, far3, far4) > best.d) continue; let t = 0, d = Infinity; for (let k = 0; k <= 16; k++) { const g = gap(P, k / 16); if (g < d) { d = g; t = k / 16; } } for (let w = 1 / 16; w > 1e-4; w /= 2) for (const q of [t - w, t + w]) if (q >= 0 && q <= 1) { const g = gap(P, q); if (g < d) { d = g; t = q; } } if (!best || d < best.d) best = { s, i, t, d }; } });
  return best;
}
/** Adds a point without changing the outline. Returns its place in the line. */
export function split(line, i, t) {
  const p = line.pts[i], q = line.pts[(i + 1) % line.pts.length], P = pieceOf(line, i), curved = p.b || q.a, a = mix(P[0], P[1], t), m = mix(P[1], P[2], t), c = mix(P[2], P[3], t), u = mix(a, m, t), v = mix(m, c, t), [x, y] = mix(u, v, t);
  if (curved) { p.b = a; q.a = c; } line.pts.splice(i + 1, 0, { x, y, a: curved ? u : null, b: curved ? v : null, smooth: !!curved }); return i + 1;
}
/** Gives a point handles that suit its neighbours. */
export function soften(line, i) {
  const n = line.pts.length, p = line.pts[i], l = line.closed || i ? line.pts[(i - 1 + n) % n] : null, r = line.closed || i < n - 1 ? line.pts[(i + 1) % n] : null, A = l ?? p, B = r ?? p, dx = B.x - A.x, dy = B.y - A.y, d = len(dx, dy) || 1;
  p.smooth = !!(l && r); if (l) { const k = len(p.x - l.x, p.y - l.y) / 3 / d; p.a = [p.x - dx * k, p.y - dy * k]; } if (r) { const k = len(p.x - r.x, p.y - r.y) / 3 / d; p.b = [p.x + dx * k, p.y + dy * k]; }
}

// ---- simplifying --------------------------------------------------------------------------------------
/** The line as many short steps. Its own points are kept in it. */
function trail(line, step) {
  const out = [[line.pts[0].x, line.pts[0].y]]; for (let i = 0; i < pieces(line); i++) { const P = pieceOf(line, i), curved = line.pts[i].b || line.pts[(i + 1) % line.pts.length].a, L = curved ? (len(P[1][0] - P[0][0], P[1][1] - P[0][1]) + len(P[2][0] - P[1][0], P[2][1] - P[1][1]) + len(P[3][0] - P[2][0], P[3][1] - P[2][1]) + len(P[3][0] - P[0][0], P[3][1] - P[0][1])) / 2 : len(P[3][0] - P[0][0], P[3][1] - P[0][1]), n = Math.max(1, Math.min(400, Math.ceil(L / step))); for (let k = 1; k <= n; k++) out.push(curved ? atT(P, k / n) : mix(P[0], P[3], k / n)); }
  if (line.closed) out.pop(); return out;
}
/** Where a trail turns sharply, seen over a stretch of `reach`. */
function corners(pts, closed, reach, sharp) {
  const n = pts.length, at = [0]; for (let i = 1; i <= n; i++) at.push(at[i - 1] + len(pts[i % n][0] - pts[i - 1][0], pts[i % n][1] - pts[i - 1][1])); const total = closed ? at[n] : at[n - 1], turn = new Float64Array(n); reach = Math.min(reach, total / 6); if (!(reach > 0)) return [];
  const go = (i, dir) => { let j = i, left = reach; for (let g = 0; g < n; g++) { const k = j + dir; if (!closed && (k < 0 || k >= n)) return left < reach * 0.5 ? pts[j] : null; const q = pts[(k + n) % n], p = pts[(j + n) % n], d = len(q[0] - p[0], q[1] - p[1]); if (d >= left) return mix(p, q, left / d); left -= d; j = (k + n) % n; } return pts[j]; };
  for (let i = 0; i < n; i++) { const a = go(i, -1), b = go(i, 1); if (!a || !b) continue; const ax = pts[i][0] - a[0], ay = pts[i][1] - a[1], bx = b[0] - pts[i][0], by = b[1] - pts[i][1]; turn[i] = Math.abs(Math.atan2(ax * by - ay * bx, ax * bx + ay * by)); }
  const out = [], taken = new Uint8Array(n), away = (i, j) => { const d = Math.abs(at[i] - at[j]); return closed ? Math.min(d, total - d) : d; };
  for (const i of [...turn.keys()].filter((k) => turn[k] > sharp).sort((a, b) => turn[b] - turn[a])) { if (taken[i]) continue; out.push(i); taken[i] = 1; for (const dir of [-1, 1]) for (let j = i + dir, g = 0; g < n; j += dir, g++) { if (!closed && (j < 0 || j >= n)) break; const k = (j + n) % n; if (k === i || away(i, k) > reach) break; taken[k] = 1; } }
  return out.sort((a, b) => a - b);
}
const dirAt = (pts, i, dir, reach) => { let x = 0, y = 0, n = 0, d = 0; for (let k = i + dir; k >= 0 && k < pts.length; k += dir) { d += len(pts[k][0] - pts[k - dir][0], pts[k][1] - pts[k - dir][1]); x += pts[k][0]; y += pts[k][1]; n++; if (d >= reach) break; } if (!n) return [0, 0]; x = x / n - pts[i][0]; y = y / n - pts[i][1]; const l = len(x, y) || 1; return [x / l, y / l]; };
/** Fits curves through a run of points, after Philip J. Schneider's "An Algorithm for Automatically Fitting Digitized Curves". */
function fit(pts, t1, t2, tol, reach, out, depth = 0) {
  const n = pts.length, A = pts[0], B = pts[n - 1], L = len(B[0] - A[0], B[1] - A[1]); if (n === 2) { out.push([A, null, null, B]); return; }
  let far = 0; for (const p of pts) { const d = L ? Math.abs((p[0] - A[0]) * (B[1] - A[1]) - (p[1] - A[1]) * (B[0] - A[0])) / L : len(p[0] - A[0], p[1] - A[1]), along = L ? ((p[0] - A[0]) * (B[0] - A[0]) + (p[1] - A[1]) * (B[1] - A[1])) / L : 0; far = Math.max(far, d, -along, along - L); } if (far < tol * 0.6 && L) { out.push([A, null, null, B]); return; }
  const u = [0]; for (let i = 1; i < n; i++) u.push(u[i - 1] + len(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); const T = u[n - 1] || 1; for (let i = 0; i < n; i++) u[i] /= T; let best = null, worst = 0, at = n >> 1;
  for (let round = 0; round < 6; round++) {
    let c00 = 0, c01 = 0, c11 = 0, x0 = 0, x1 = 0; for (let i = 0; i < n; i++) { const t = u[i], s = 1 - t, b1 = 3 * t * s * s, b2 = 3 * t * t * s, b0 = s * s * s, b3 = t * t * t, qx = pts[i][0] - A[0] * (b0 + b1) - B[0] * (b2 + b3), qy = pts[i][1] - A[1] * (b0 + b1) - B[1] * (b2 + b3), ax = t1[0] * b1, ay = t1[1] * b1, bx = t2[0] * b2, by = t2[1] * b2; c00 += ax * ax + ay * ay; c01 += ax * bx + ay * by; c11 += bx * bx + by * by; x0 += ax * qx + ay * qy; x1 += bx * qx + by * qy; }
    const det = c00 * c11 - c01 * c01; let k1 = det ? (x0 * c11 - x1 * c01) / det : 0, k2 = det ? (c00 * x1 - c01 * x0) / det : 0; const lim = Math.max(L, T) * 1.2; if (!(k1 > T * 1e-3) || !(k2 > T * 1e-3) || k1 > lim || k2 > lim) k1 = k2 = Math.max(L, T * 0.3) / 3;
    const P = [A, [A[0] + t1[0] * k1, A[1] + t1[1] * k1], [B[0] + t2[0] * k2, B[1] + t2[1] * k2], B]; worst = 0; for (let i = 1; i < n - 1; i++) { const [x, y] = atT(P, u[i]), d = len(x - pts[i][0], y - pts[i][1]); if (d > worst) { worst = d; at = i; } } if (!best || worst < best.worst) best = { P, worst, at }; if (worst <= tol) { out.push(P); return; } if (worst > tol * 6) break;
    for (let i = 1; i < n - 1; i++) { const t = u[i], [x, y] = atT(P, t), d1 = [0, 1].map((k) => 3 * ((1 - t) ** 2 * (P[1][k] - P[0][k]) + 2 * (1 - t) * t * (P[2][k] - P[1][k]) + t * t * (P[3][k] - P[2][k]))), d2 = [0, 1].map((k) => 6 * ((1 - t) * (P[2][k] - 2 * P[1][k] + P[0][k]) + t * (P[3][k] - 2 * P[2][k] + P[1][k]))), ex = x - pts[i][0], ey = y - pts[i][1], q = d1[0] ** 2 + d1[1] ** 2 + ex * d2[0] + ey * d2[1]; if (q) u[i] = Math.max(0, Math.min(1, t - (ex * d1[0] + ey * d1[1]) / q)); }
  }
  at = Math.max(1, Math.min(n - 2, best.at)); if (depth > 24) { out.push(best.P); return; }
  const l = dirAt(pts, at, -1, reach), r = dirAt(pts, at, 1, reach); let x = l[0] - r[0], y = l[1] - r[1]; const m = len(x, y); if (m < 1e-6) [x, y] = [-r[1], r[0]]; else { x /= m; y /= m; }
  fit(pts.slice(0, at + 1), t1, [x, y], tol, reach, out, depth + 1); fit(pts.slice(at), [-x, -y], t2, tol, reach, out, depth + 1);
}
/** Takes the jitter out of a run of even steps. Without `loop` the ends stay where they are. */
function calm(pts, k, loop) {
  const n = pts.length; if (k < 1 || n < 4) return pts; let now = pts;
  for (let round = 0; round < 2; round++) { const was = now, at = (i) => was[loop ? (i + n) % n : i]; now = was.map((p, i) => { const m = loop ? Math.min(k, (n - 1) >> 1) : Math.min(k, i, n - 1 - i); if (!m) return p; let x = 0, y = 0; for (let j = -m; j <= m; j++) { const q = at(i + j); x += q[0]; y += q[1]; } return [x / (2 * m + 1), y / (2 * m + 1)]; }); }
  return now;
}
/** A picture's soft edges round every corner a little. This puts the corners back where the two sides would meet. `cut` are places in `pts`. */
function crisp(pts, cut, closed, by) {
  const n = pts.length, gone = new Set(), side = (i, dir) => { const got = []; let d = 0; for (let j = i, g = 0; g < n; g++) { const k = j + dir; if (!closed && (k < 0 || k >= n)) break; const p = pts[(j + n) % n], q = pts[(k + n) % n]; d += len(q[0] - p[0], q[1] - p[1]); j = k; if (d < by) { got.push((k + n) % n); continue; } if (!got.from) got.from = q; got.to = q; if (d > by * 4) break; } return got; }, set = new Map();
  for (const i of cut) { const a = side(i, -1), b = side(i, 1); if (!a.from || !b.from || a.from === a.to || b.from === b.to) continue; const ux = a.from[0] - a.to[0], uy = a.from[1] - a.to[1], vx = b.from[0] - b.to[0], vy = b.from[1] - b.to[1], det = ux * vy - uy * vx; if (Math.abs(det) < 0.35 * len(ux, uy) * len(vx, vy)) continue; const s = ((b.to[0] - a.to[0]) * vy - (b.to[1] - a.to[1]) * vx) / det, p = [a.to[0] + ux * s, a.to[1] + uy * s]; if (len(p[0] - pts[i][0], p[1] - pts[i][1]) > by * 1.5) continue; set.set(i, p); for (const k of [...a, ...b]) gone.add(k); }
  const out = [], at = []; pts.forEach((p, i) => { const c = cut.includes(i); if (gone.has(i) && !c) return; if (c) at.push(out.length); out.push(set.get(i) ?? p); }); return [out, at];
}
/** One line with as few points as `tol` allows. Sharp corners stay sharp unless `round` is set. */
function fitLine(line, tol, { round = false, reach = tol * 3, still = 0, sharpen = 0 } = {}) {
  let size = 0; for (let i = 0; i < pieces(line); i++) { const P = pieceOf(line, i); size += len(P[3][0] - P[0][0], P[3][1] - P[0][1]); } const step = Math.max(tol * 0.7, size / 6000), k = Math.min(24, Math.round(still / step)); let pts = trail(line, step); if (pts.length < 4) return line; const near = Math.max(tol * 1.6, size / 3000);
  let cut = round ? [] : corners(k ? calm(pts, Math.max(1, k >> 1), line.closed) : pts, line.closed, reach, 0.72); if (sharpen && cut.length) [pts, cut] = crisp(pts, cut, line.closed, sharpen); const runs = [], loop = line.closed && !cut.length; if (loop) pts = calm(pts, k, true);
  if (line.closed) { const s = cut[0] ?? 0; pts = [...pts.slice(s), ...pts.slice(0, s)]; pts.push(pts[0]); cut = cut.map((c) => c - s); cut.push(pts.length - 1); if (cut[0] !== 0) cut.unshift(0); } else cut = [...new Set([0, ...cut, pts.length - 1])];
  for (let i = 0; i + 1 < cut.length; i++) if (cut[i + 1] > cut[i]) { let q = pts.slice(cut[i], cut[i + 1] + 1); if (!loop) q = calm(q, k, false); let a = dirAt(q, 0, 1, near), b = dirAt(q, q.length - 1, -1, near); if (loop) { const x = a[0] - b[0], y = a[1] - b[1], m = len(x, y) || 1; a = [x / m, y / m]; b = [-a[0], -a[1]]; } fit(q, a, b, tol, near, runs); }
  const nodes = runs.map(([A, , ,]) => ({ x: A[0], y: A[1], a: null, b: null, smooth: false })); if (!line.closed) { const e = runs.at(-1)[3]; nodes.push({ x: e[0], y: e[1], a: null, b: null, smooth: false }); } runs.forEach(([, c1, c2], i) => { if (c1) { nodes[i].b = c1; nodes[(i + 1) % nodes.length].a = c2; } });
  for (const p of nodes) p.smooth = flat(p); return nodes.length < 2 ? null : { closed: line.closed, pts: nodes };
}
const sizeOf = (l) => { const b = boxOf(toPath([l])); return Math.max(b.w, b.h); };
/** strength 0 to 100: how far the new outline may stray from the old one. Never ends with more points than it started with. */
export function simplify(lines, strength, { round = false } = {}) {
  if (!(strength > 0)) return structuredClone(lines); const b = boxOf(toPath(lines)), big = Math.max(b.w, b.h), tol = big * 0.0006 * 60 ** (strength / 100);
  const out = []; for (const l of lines) { if (lines.length > 1 && sizeOf(l) < tol * 2) continue; const f = fitLine(l, Math.min(tol, sizeOf(l) / 8), { round, still: tol * (round ? 4 : 2) }); out.push(f && (f.pts.length <= l.pts.length || round) ? f : structuredClone(l)); }
  return out.length ? out : structuredClone(lines);
}

// ---- tracing ------------------------------------------------------------------------------------------
/** Closed outlines around everything above zero, to a fraction of a pixel. `f` holds w x h numbers. Outsides turn one way, holes the other. */
export function contours(f, w, h) {
  const W = w + 2, H = h + 2, v = (x, y) => (x < 1 || y < 1 || x > w || y > h ? -1e-3 : f[(y - 1) * w + x - 1]), next = new Int32Array(W * H * 2).fill(-1), E = (x, y, up) => (y * W + x) * 2 + up, link = (a, b) => { next[a] = b; };
  for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
    const a = v(x, y), b = v(x + 1, y), c = v(x + 1, y + 1), d = v(x, y + 1), k = (a > 0 ? 8 : 0) | (b > 0 ? 4 : 0) | (c > 0 ? 2 : 0) | (d > 0 ? 1 : 0); if (!k || k === 15) continue;
    const t = E(x, y, 0), l = E(x, y, 1), r = E(x + 1, y, 1), m = E(x, y + 1, 0), mid = a + b + c + d > 0;
    switch (k) { // the inside is always on the right
      case 1: link(m, l); break; case 2: link(r, m); break; case 3: link(r, l); break; case 4: link(t, r); break; case 6: link(t, m); break; case 7: link(t, l); break; case 8: link(l, t); break; case 9: link(m, t); break; case 11: link(r, t); break; case 12: link(l, r); break; case 13: link(m, r); break; case 14: link(l, m); break;
      case 5: if (mid) { link(t, l); link(m, r); } else { link(t, r); link(m, l); } break;
      default: if (mid) { link(l, m); link(r, t); } else { link(l, t); link(r, m); }
    }
  }
  const at = (e) => { const up = e & 1, i = e >> 1, x = i % W, y = (i / W) | 0, p = v(x, y), q = up ? v(x, y + 1) : v(x + 1, y), t = Math.max(0.02, Math.min(0.98, p / (p - q))); return [Math.max(0, Math.min(w, x + (up ? 0 : t) - 0.5)), Math.max(0, Math.min(h, y + (up ? t : 0) - 0.5))]; };
  const out = []; for (let s = 0; s < next.length; s++) { if (next[s] < 0) continue; const pts = []; let e = s, area = 0; while (next[e] >= 0) { const n = next[e]; next[e] = -1; pts.push(at(e)); e = n; } if (pts.length < 4) continue; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) area += (pts[i][0] - pts[j][0]) * (pts[j][1] + pts[i][1]); out.push({ pts, area: area / 2 }); }
  return out;
}
const holds = (pts, [x, y]) => { let r = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [a, b] = pts[i], [c, d] = pts[j]; if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) r = !r; } return r; };
/** Finds outlines in a field of numbers and turns them into curves. Returns pieces: [{ lines, area }], each an outside with its holes. */
export function trace(f, w, h, { specks = 20, smooth = 1, outer = false, round = false } = {}) {
  let all = contours(f, w, h).filter((c) => Math.abs(c.area) >= specks).sort((a, b) => Math.abs(b.area) - Math.abs(a.area)).slice(0, 4000);
  for (const c of all) { let a = Infinity, b = Infinity, p = -Infinity, q = -Infinity; for (const [x, y] of c.pts) { if (x < a) a = x; if (x > p) p = x; if (y < b) b = y; if (y > q) q = y; } c.box = [a, b, p, q]; }
  const inside = (o, c) => o.box[0] <= c.box[0] && o.box[1] <= c.box[1] && o.box[2] >= c.box[2] && o.box[3] >= c.box[3] && holds(o.pts, c.pts[0]), outs = all.filter((c) => c.area > 0);
  const line = (c) => fitLine({ closed: true, pts: c.pts.map(([x, y]) => ({ x, y, a: null, b: null })) }, smooth, { round, reach: Math.max(3, smooth * 3), still: smooth > 1.2 || round ? smooth * 1.5 : 0, sharpen: Math.min(4, Math.max(2.2, smooth * 1.5)) }), out = [];
  if (outer) { const top = []; for (const c of outs) if (!top.some((o) => inside(o, c))) top.push(c); all = top; } const mine = new Map();
  for (const c of all) { if (c.area > 0) { mine.set(c, []); continue; } let own = null; for (const o of mine.keys()) if (inside(o, c)) own = o; if (own) mine.get(own).push(c); }
  for (const [o, holes] of mine) { const l = line(o); if (l) out.push({ area: o.area, lines: [l, ...holes.map(line).filter(Boolean)] }); }
  return out;
}

// ---- in and out of an object's box ----------------------------------------------------------------------
/** Where a box measured inside `o` lies once `o` is turned and flipped. */
export function place(o, b) {
  let dx = b.x + b.w / 2 - o.w / 2, dy = b.y + b.h / 2 - o.h / 2; if (o.flipH) dx = -dx; if (o.flipV) dy = -dy; const a = ((o.rot ?? 0) * Math.PI) / 180, w = Math.max(b.w, 0.01), h = Math.max(b.h, 0.01);
  return { x: o.x + o.w / 2 + dx * Math.cos(a) - dy * Math.sin(a) - w / 2, y: o.y + o.h / 2 + dx * Math.sin(a) + dy * Math.cos(a) - h / 2, w, h };
}
/** Gives `o` a new outline. `frame` is where o was when the outline was measured. */
export function wear(o, frame, lines) { const p = toPath(lines), b = boxOf(p); Object.assign(o, place(frame, b)); o.custom = custom(p, { ...b, w: Math.max(b.w, 0.01), h: Math.max(b.h, 0.01) }); if (o.type === 'shape') o.shape = 0; delete o.adj; return o; }

// ---- files for other programs ----------------------------------------------------------------------------
/** Plain vector files for cutting machines and drawing programs. items: [{ lines (page points), fill, stroke, width }] */
export function svgFile(items, b) { const e = (v) => v ?? 'none'; return `<svg xmlns="http://www.w3.org/2000/svg" width="${r2(b.w)}pt" height="${r2(b.h)}pt" viewBox="${[b.x, b.y, b.w, b.h].map(r2).join(' ')}">\n${items.map((i) => `<path d="${pathData(toPath(i.lines))}" fill="${e(i.fill)}" fill-rule="evenodd" stroke="${e(i.stroke)}"${i.stroke ? ` stroke-width="${r2(i.width)}"` : ''}/>`).join('\n')}\n</svg>\n`; }
export function dxfFile(items, b) {
  const mm = (v) => Math.round((v * 25.4 / 72) * 10000) / 10000, out = ['0', 'SECTION', '2', 'HEADER', '9', '$ACADVER', '1', 'AC1009', '9', '$INSUNITS', '70', '4', '0', 'ENDSEC', '0', 'SECTION', '2', 'ENTITIES'];
  for (const { lines } of items) for (const l of lines) { out.push('0', 'POLYLINE', '8', '0', '66', '1', '70', l.closed ? '1' : '0', '10', '0', '20', '0', '30', '0'); for (const [x, y] of steps(l)) out.push('0', 'VERTEX', '8', '0', '10', mm(x - b.x), '20', mm(b.y + b.h - y), '30', '0'); out.push('0', 'SEQEND', '8', '0'); }
  return [...out, '0', 'ENDSEC', '0', 'EOF', ''].join('\r\n');
}
/** Corners of a line whose curves are cut into steps too small to see (0.05 mm). */
function steps(l) { const out = [[l.pts[0].x, l.pts[0].y]]; for (let i = 0; i < pieces(l); i++) { const P = pieceOf(l, i), curved = l.pts[i].b || l.pts[(i + 1) % l.pts.length].a, bend = Math.max(len(P[0][0] - 2 * P[1][0] + P[2][0], P[0][1] - 2 * P[1][1] + P[2][1]), len(P[1][0] - 2 * P[2][0] + P[3][0], P[1][1] - 2 * P[2][1] + P[3][1])), n = curved ? Math.min(200, Math.max(1, Math.ceil(Math.sqrt((0.75 * bend) / 0.14)))) : 1; for (let k = 1; k <= n; k++) out.push(atT(P, k / n)); } if (l.closed) out.pop(); return out; }
