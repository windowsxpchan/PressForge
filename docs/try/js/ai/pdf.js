/* Reads the building blocks of a PDF: objects, streams, functions and colours. Modern .ai files are PDFs inside. SPDX-License-Identifier: AGPL-3.0-only */
import { unlock } from './lock.js';
import { fax } from './fax.js';
export class Name { constructor(n) { this.n = n; } }
export class Ref { constructor(n) { this.r = n; } }
export class Op { constructor(o) { this.o = o; } }
const WS = new Uint8Array(256), DL = new Uint8Array(256); for (const c of [0, 9, 10, 12, 13, 32]) WS[c] = 1; for (const c of '()<>[]{}/%') DL[c.charCodeAt(0)] = 1;
const END = Symbol('end'), hex = (c) => (c >= 48 && c <= 57 ? c - 48 : c >= 65 && c <= 70 ? c - 55 : c >= 97 && c <= 102 ? c - 87 : -1);
export const text = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return s; };

export class Lexer {
  constructor(b, p = 0, ops = false) { this.b = b; this.p = p; this.ops = ops; }
  skip() { const b = this.b; for (;;) { while (this.p < b.length && WS[b[this.p]]) this.p++; if (b[this.p] !== 37) return; while (this.p < b.length && b[this.p] !== 10 && b[this.p] !== 13) this.p++; } }
  word() { const s = this.p, b = this.b; while (this.p < b.length && !WS[b[this.p]] && !DL[b[this.p]]) this.p++; return text(b.subarray(s, this.p)); }
  next(depth = 0) {
    this.skip(); const b = this.b, c = b[this.p]; if (this.p >= b.length) return END; if (depth > 100) throw new Error('nested too deeply');
    if (c === 47) { this.p++; const w = this.word(); return new Name(w.includes('#') ? w.replace(/#([0-9a-f]{2})/gi, (_, x) => String.fromCharCode(parseInt(x, 16))) : w); }
    if (c === 40) return this.str(); if (c === 60 && b[this.p + 1] !== 60) return this.hexstr();
    if (c === 60) { this.p += 2; const d = new Map(); for (;;) { this.skip(); if (this.p >= b.length) return d; if (b[this.p] === 62) { this.p += 2; return d; } const k = this.next(depth + 1); if (!(k instanceof Name)) { if (k === END) return d; continue; } this.skip(); if (b[this.p] === 62) { this.p += 2; return d; } d.set(k.n, this.next(depth + 1)); } }
    if (c === 91 || c === 123) { this.p++; const a = [], e = c === 91 ? 93 : 125; for (;;) { this.skip(); if (this.p >= b.length) return a; if (b[this.p] === e) { this.p++; return a; } const v = this.next(depth + 1); if (v === END) return a; a.push(v); } }
    if (DL[c]) { this.p++; return this.next(depth + 1); }
    const w = this.word(); if ((c >= 48 && c <= 57) || c === 43 || c === 45 || c === 46) { const n = parseFloat(w); if (!this.ops && c >= 48 && c <= 57 && /^\d+$/.test(w)) { const at = this.p, m = /^\s+(\d+)\s+R(?![\w])/.exec(text(b.subarray(at, at + 24))); if (m) { this.p = at + m[0].length; return new Ref(n); } } return Number.isFinite(n) ? n : 0; }
    return w === 'true' ? true : w === 'false' ? false : w === 'null' ? null : new Op(w);
  }
  str() {
    const b = this.b, o = []; let d = 1; this.p++; while (this.p < b.length) {
      let c = b[this.p++]; if (c === 40) d++; else if (c === 41) { if (!--d) break; } else if (c === 92) {
        c = b[this.p++]; if (c >= 48 && c <= 55) { let v = c - 48; for (let i = 0; i < 2 && b[this.p] >= 48 && b[this.p] <= 55; i++) v = v * 8 + b[this.p++] - 48; o.push(v & 255); continue; }
        if (c === 13) { if (b[this.p] === 10) this.p++; continue; } if (c === 10) continue; c = { 110: 10, 114: 13, 116: 9, 98: 8, 102: 12 }[c] ?? c;
      } o.push(c); } return new Uint8Array(o);
  }
  hexstr() { const o = [], b = this.b; let h = -1; this.p++; while (this.p < b.length && b[this.p] !== 62) { const v = hex(b[this.p++]); if (v < 0) continue; if (h < 0) h = v; else { o.push(h * 16 + v); h = -1; } } this.p++; if (h >= 0) o.push(h * 16); return new Uint8Array(o); }
}
export { END };

const find = (b, s, from, to = b.length) => { const n = s.length, c0 = s.charCodeAt(0); for (let i = b.indexOf(c0, from); i >= 0 && i + n <= to; i = b.indexOf(c0, i + 1)) { let k = 1; while (k < n && b[i + k] === s.charCodeAt(k)) k++; if (k === n) return i; } return -1; };
/** Unpacks zlib data and keeps what it has if the end is damaged. */
async function inflate(data) {
  const ds = new DecompressionStream('deflate'), w = ds.writable.getWriter(), r = ds.readable.getReader(), out = []; let n = 0; w.write(data).catch(() => {}); w.close().catch(() => {});
  try { for (;;) { const { done, value } = await r.read(); if (done) break; out.push(value); n += value.length; if (n > 6e8) throw new Error('too big'); } } catch (e) { if (!out.length) throw e; }
  const u = new Uint8Array(n); let p = 0; for (const c of out) { u.set(c, p); p += c.length; } return u;
}
function predict(u, parms) {
  const kind = parms.get('Predictor') ?? 1; if (kind < 2) return u; const colors = parms.get('Colors') ?? 1, bits = parms.get('BitsPerComponent') ?? 8, cols = parms.get('Columns') ?? 1, bpp = Math.max(1, (colors * bits) >> 3), row = (colors * bits * cols + 7) >> 3;
  if (kind === 2) { if (bits === 8) for (let y = 0; y < u.length; y += row) for (let i = bpp; i < row && y + i < u.length; i++) u[y + i] += u[y + i - bpp]; return u; }
  const h = Math.ceil(u.length / (row + 1)), o = new Uint8Array(h * row); for (let y = 0; y < h; y++) { const t = u[y * (row + 1)], s = y * (row + 1) + 1, d = y * row; for (let i = 0; i < row; i++) { const x = u[s + i] ?? 0, a = i >= bpp ? o[d + i - bpp] : 0, b = y ? o[d + i - row] : 0, c = y && i >= bpp ? o[d + i - row - bpp] : 0; let v = 0; if (t === 1) v = a; else if (t === 2) v = b; else if (t === 3) v = (a + b) >> 1; else if (t === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; } o[d + i] = x + v; } } return o;
}
function lzw(u, early) {
  const out = []; let bits = 0, n = 0, w = 9, tab = [], prev = null; const reset = () => { tab = []; for (let i = 0; i < 256; i++) tab.push([i]); tab.push(null, null); w = 9; prev = null; }; reset();
  for (const c of u) { bits = (bits << 8) | c; n += 8; while (n >= w) { const k = (bits >>> (n - w)) & ((1 << w) - 1); n -= w; bits &= (1 << n) - 1; if (k === 256) { reset(); continue; } if (k === 257) return new Uint8Array(out); const e = tab[k] ?? (prev && [...prev, prev[0]]); if (!e) return new Uint8Array(out); for (const x of e) out.push(x); if (prev && tab.length < 4096) tab.push([...prev, e[0]]); prev = e; const m = tab.length + early; w = m >= 2048 ? 12 : m >= 1024 ? 11 : m >= 512 ? 10 : 9; } } return new Uint8Array(out);
}
const a85 = (u) => { const o = []; let t = [], i = 0; if (u[0] === 60 && u[1] === 126) i = 2; for (; i < u.length; i++) { const c = u[i]; if (WS[c]) continue; if (c === 126) break; if (c === 122 && !t.length) { o.push(0, 0, 0, 0); continue; } t.push(c - 33); if (t.length === 5) { const v = t.reduce((a, b) => a * 85 + b, 0); o.push((v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255); t = []; } } if (t.length > 1) { const k = t.length - 1; while (t.length < 5) t.push(84); const v = t.reduce((a, b) => a * 85 + b, 0); o.push(...[(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255].slice(0, k)); } return new Uint8Array(o); };
const runs = (u) => { const o = []; for (let i = 0; i < u.length;) { const n = u[i++]; if (n === 128) break; if (n < 128) { for (let k = 0; k <= n; k++) o.push(u[i++]); } else { const c = u[i++]; for (let k = 0; k < 257 - n; k++) o.push(c); } } return new Uint8Array(o); };

export class Pdf {
  /** `password` is only needed for a locked file. A wrong or missing one throws an error whose `code` is 'password'. */
  static async open(b, password) {
    const f = new Pdf(), tails = [], place = new Map(); f.b = b; f.at = new Map(); const packed = []; let p = 0;
    // The whole file is read through once, so a damaged index does not matter. Later copies of an object win.
    for (;;) {
      const i = find(b, ' obj', p); if (i < 0) break; let s = i; while (s > 0 && b[s - 1] >= 48 && b[s - 1] <= 57) s--; let e = s; while (e > 0 && WS[b[e - 1]]) e--; let q = e; while (q > 0 && b[q - 1] >= 48 && b[q - 1] <= 57) q--;
      p = i + 4; if (q === e || s === i || e === s) continue; const num = parseInt(text(b.subarray(q, e)), 10), lx = new Lexer(b, p); let v; try { v = lx.next(); } catch { continue; } p = Math.max(p, lx.p); lx.skip(); const gen = parseInt(text(b.subarray(s, i)), 10) || 0;
      if (v instanceof Map && text(b.subarray(lx.p, lx.p + 6)) === 'stream') { let d = lx.p + 6; if (b[d] === 13) d++; if (b[d] === 10) d++; const L = v.get('Length'), n = L instanceof Ref ? f.at.get(L.r) : L; let end = typeof n === 'number' && /^\s*endstream/.test(text(b.subarray(d + n, d + n + 14))) ? d + n : -1; if (end < 0) { end = find(b, 'endstream', d); if (end < 0) end = b.length; } v = { dict: v, raw: b.subarray(d, end), num, gen }; p = end; if (v.dict.get('Type')?.n === 'ObjStm') packed.push(v); if (v.dict.get('Type')?.n === 'XRef') { v.open = true; tails.push([q, v.dict]); } }
      f.at.set(num, v); place.set(num, [q, gen]);
    }
    for (const v of f.at.values()) { const L = v?.dict?.get('Length'), n = L instanceof Ref ? f.at.get(L.r) : null; if (typeof n === 'number' && n < v.raw.length && v.raw.length - n < 4) v.raw = v.raw.subarray(0, n); }
    for (let i = find(b, 'trailer', 0); i >= 0; i = find(b, 'trailer', i + 7)) try { const d = new Lexer(b, i + 7).next(); if (d instanceof Map) tails.push([i, d]); } catch { /* not a real one */ }
    const tail = new Map(tails.sort((a, z) => a[0] - z[0]).flatMap(([, d]) => [...d])); f.tail = tail; if (tail.has('Encrypt')) await f.unlock(tail, place, password);
    for (const s of packed) { try { const u = await f.data(s), n = f.get(s.dict, 'N'), first = f.get(s.dict, 'First'), lx = new Lexer(u); const l = []; for (let i = 0; i < n; i++) l.push([lx.next(), lx.next()]); for (const [num, off] of l) if ((place.get(num)?.[0] ?? -1) < place.get(s.num)[0]) { f.at.set(num, new Lexer(u, first + off).next()); place.set(num, [place.get(s.num)[0], 0]); } } catch { /* the rest may still be fine */ } }
    const root = f.is(tail.get('Root')); f.root = root instanceof Map && root.has('Pages') ? root : [...f.at.values()].filter((v) => v instanceof Map && v.get('Type')?.n === 'Catalog').at(-1); return f;
  }
  async unlock(tail, place, password) {
    const ref = tail.get('Encrypt'), e = this.is(ref), g = (k) => this.get(e, k), bytes = (k) => g(k) ?? new Uint8Array(0); if (!(e instanceof Map)) return; if (g('Filter')?.n !== 'Standard') throw new Error('This PDF is locked with a certificate or a rights service, so PressForge cannot open it.');
    const V = g('V') ?? 0, way = (k) => { if (V < 4) return 'V2'; const n = g(k)?.n ?? 'Identity', c = this.get(this.get(g('CF'), n), 'CFM')?.n; return n === 'Identity' || !c ? 'None' : c; }, L = g('Length') ?? 40, d = { V, R: g('R'), O: bytes('O'), U: bytes('U'), OE: bytes('OE'), UE: bytes('UE'), P: g('P') | 0, bits: V === 4 ? 128 : V === 1 ? 40 : L < 40 ? L * 8 : L, meta: g('EncryptMetadata') !== false, stm: way('StmF'), str: way('StrF') }, id = this.is(tail.get('ID')), first = Array.isArray(id) ? this.is(id[0]) : null, G = await unlock(d, first instanceof Uint8Array ? first : new Uint8Array(0), password ?? ''); if (!G) throw Object.assign(new Error('This PDF is protected with a password.'), { code: 'password' });
    this.guard = G; this.limited = !G.mayChange; const own = ref instanceof Ref ? ref.r : -1;
    const walk = async (v, num, gen) => { if (v instanceof Uint8Array) return G.text(num, gen, v); if (Array.isArray(v)) { for (let i = 0; i < v.length; i++) if (v[i] instanceof Uint8Array || Array.isArray(v[i]) || v[i] instanceof Map) v[i] = await walk(v[i], num, gen); } else if (v instanceof Map) for (const [k, x] of v) if (x instanceof Uint8Array || Array.isArray(x) || x instanceof Map) v.set(k, await walk(x, num, gen)); return v; };
    for (const [num, v] of this.at) if (num !== own && !v?.open) { const gen = place.get(num)[1]; if (v?.dict) await walk(v.dict, num, gen); else this.at.set(num, await walk(v, num, gen)); }
  }
  is(v) { for (let i = 0; v instanceof Ref && i < 20; i++) v = this.at.get(v.r) ?? null; return v ?? null; }
  /** A value from a dictionary (or a stream's dictionary), with references followed. */
  get(d, ...keys) { d = this.is(d); if (d?.dict) d = d.dict; if (!(d instanceof Map)) return null; for (const k of keys) if (d.has(k)) return this.is(d.get(k)); return null; }
  nums(v) { v = this.is(v); return Array.isArray(v) ? v.map((x) => +this.is(x) || 0) : null; }
  /** Stream contents. Stops at a picture format, which is reported in `s.image`. */
  async data(s) {
    if (s.done) return s.done; let u = s.raw, F = this.get(s, 'Filter', 'F'), P = this.get(s, 'DecodeParms', 'DP'); F = F ? (Array.isArray(F) ? F : [F]).map((x) => this.is(x)?.n) : []; P = Array.isArray(P) ? P.map((x) => this.is(x)) : [P]; if (this.guard && s.num !== undefined && !s.open && !F.includes('Crypt') && !(this.get(s, 'Type')?.n === 'Metadata' && !this.get(s, 'Filter'))) u = await this.guard.stream(s.num, s.gen, u);
    for (const [i, n] of F.entries()) { const q = new Map([...(P[i] ?? [])].map(([k, v]) => [k, this.is(v)])); if (n === 'FlateDecode' || n === 'Fl') u = predict(await inflate(u), q); else if (n === 'LZWDecode' || n === 'LZW') u = predict(lzw(u, q.get('EarlyChange') ?? 1), q); else if (n === 'ASCII85Decode' || n === 'A85') u = a85(u); else if (n === 'ASCIIHexDecode' || n === 'AHx') { const lx = new Lexer(u, -1); lx.p = -1; u = lx.hexstr(); } else if (n === 'RunLengthDecode' || n === 'RL') u = runs(u); else if (n === 'CCITTFaxDecode' || n === 'CCF') u = fax(u, { k: q.get('K') ?? 0, columns: q.get('Columns') ?? 1728, rows: q.get('Rows') || this.get(s, 'Height', 'H') || 0, blackIs1: q.get('BlackIs1') === true, align: q.get('EncodedByteAlign') === true }); else if (n === 'Crypt') continue; else { s.image = n; break; } }
    return (s.done = u);
  }
  pages() { const out = [], seen = new Set(), go = (n, up) => { const d = this.is(n); if (!(d instanceof Map) || seen.has(d) || out.length > 5000) return; seen.add(d); const own = { ...up }; for (const k of ['Resources', 'MediaBox', 'CropBox', 'Rotate']) if (d.has(k)) own[k] = this.is(d.get(k)); const kids = this.get(d, 'Kids'); if (Array.isArray(kids)) kids.forEach((k) => go(k, own)); else out.push({ d, ...own }); }; go(this.get(this.root, 'Pages'), {}); return out; }
}

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
/** A PDF function as a plain one: numbers in, numbers out. */
export async function fn(pdf, f) {
  f = pdf.is(f); if (Array.isArray(f)) { const l = await Promise.all(f.map((x) => fn(pdf, x))); return (...x) => l.flatMap((g) => g(...x)); } const dom = pdf.nums(pdf.get(f, 'Domain')) ?? [0, 1], ran = pdf.nums(pdf.get(f, 'Range')), type = pdf.get(f, 'FunctionType'), fit = (o) => (ran ? o.map((v, i) => clamp(v, ran[2 * i] ?? 0, ran[2 * i + 1] ?? 1)) : o), inp = (x) => x.map((v, i) => clamp(v, dom[2 * i] ?? 0, dom[2 * i + 1] ?? 1));
  if (type === 2) { const a = pdf.nums(pdf.get(f, 'C0')) ?? [0], b = pdf.nums(pdf.get(f, 'C1')) ?? [1], n = pdf.get(f, 'N') ?? 1; return (...x) => { const t = inp(x)[0] ** n; return fit(a.map((v, i) => v + t * (b[i] - v))); }; }
  if (type === 3) { const l = await Promise.all(pdf.get(f, 'Functions').map((x) => fn(pdf, x))), B = pdf.nums(pdf.get(f, 'Bounds')) ?? [], E = pdf.nums(pdf.get(f, 'Encode')); return (...x) => { const t = inp(x)[0]; let i = 0; while (i < B.length && t >= B[i]) i++; const a = i ? B[i - 1] : dom[0], b = i < B.length ? B[i] : dom[1], e0 = E[2 * i], e1 = E[2 * i + 1]; return fit(l[i](b === a ? e0 : e0 + ((t - a) / (b - a)) * (e1 - e0))); }; }
  if (type === 0) {
    const u = await pdf.data(pdf.is(f)), S = pdf.nums(pdf.get(f, 'Size')), bits = pdf.get(f, 'BitsPerSample'), n = ran.length / 2, m = S.length, E = pdf.nums(pdf.get(f, 'Encode')) ?? S.flatMap((s) => [0, s - 1]), D = pdf.nums(pdf.get(f, 'Decode')) ?? ran, top = 2 ** bits - 1, at = (i) => { let v = 0, p = i * bits; for (let k = 0; k < bits; k += 8) { if (bits >= 8) v = v * 256 + (u[(p + k) >> 3] ?? 0); else v = ((u[p >> 3] ?? 0) >> (8 - bits - (p & 7))) & top; } return v; };
    return (...x) => { const e = inp(x).map((v, i) => clamp(E[2 * i] + ((v - dom[2 * i]) / (dom[2 * i + 1] - dom[2 * i] || 1)) * (E[2 * i + 1] - E[2 * i]), 0, S[i] - 1)), o = Array(n).fill(0); for (let c = 0; c < 1 << m; c++) { let w = 1, i = 0, k = 1; for (let d = 0; d < m; d++) { const lo = Math.floor(e[d]), t = e[d] - lo, up = (c >> d) & 1; w *= up ? t : 1 - t; i += Math.min(lo + up, S[d] - 1) * k; k *= S[d]; } if (w) for (let j = 0; j < n; j++) o[j] += w * at(i * n + j); } return fit(o.map((v, j) => D[2 * j] + (v / top) * (D[2 * j + 1] - D[2 * j]))); };
  }
  if (type === 4) { const prog = new Lexer(await pdf.data(pdf.is(f)), 0, true).next(); return (...x) => { const s = inp(x); calc(prog, s); return fit(ran ? s.slice(-ran.length / 2) : s); }; }
  throw new Error('Unknown function');
}
function calc(prog, s) {
  const two = (g) => { const b = s.pop(), a = s.pop(); s.push(g(a, b)); }, one = (g) => s.push(g(s.pop())), R = Math.PI / 180;
  for (let i = 0; i < prog.length; i++) { const t = prog[i]; if (typeof t === 'number' || typeof t === 'boolean' || Array.isArray(t)) { s.push(t); continue; }
    switch (t.o) { case 'add': two((a, b) => a + b); break; case 'sub': two((a, b) => a - b); break; case 'mul': two((a, b) => a * b); break; case 'div': two((a, b) => a / (b || 1e-9)); break; case 'idiv': two((a, b) => Math.trunc(a / (b || 1))); break; case 'mod': two((a, b) => a % (b || 1)); break; case 'neg': one((a) => -a); break; case 'abs': one(Math.abs); break; case 'sqrt': one(Math.sqrt); break; case 'sin': one((a) => Math.sin(a * R)); break; case 'cos': one((a) => Math.cos(a * R)); break; case 'atan': two((a, b) => (Math.atan2(a, b) / R + 360) % 360); break; case 'exp': two((a, b) => a ** b); break; case 'ln': one(Math.log); break; case 'log': one(Math.log10); break; case 'cvi': case 'truncate': one(Math.trunc); break; case 'cvr': break; case 'floor': one(Math.floor); break; case 'ceiling': one(Math.ceil); break; case 'round': one(Math.round); break;
      case 'eq': two((a, b) => a === b); break; case 'ne': two((a, b) => a !== b); break; case 'gt': two((a, b) => a > b); break; case 'ge': two((a, b) => a >= b); break; case 'lt': two((a, b) => a < b); break; case 'le': two((a, b) => a <= b); break; case 'and': two((a, b) => (typeof a === 'boolean' ? a && b : a & b)); break; case 'or': two((a, b) => (typeof a === 'boolean' ? a || b : a | b)); break; case 'xor': two((a, b) => (typeof a === 'boolean' ? a !== b : a ^ b)); break; case 'not': one((a) => (typeof a === 'boolean' ? !a : ~a)); break; case 'bitshift': two((a, b) => (b > 0 ? a << b : a >> -b)); break;
      case 'pop': s.pop(); break; case 'dup': s.push(s.at(-1)); break; case 'exch': { const b = s.pop(), a = s.pop(); s.push(b, a); break; } case 'copy': { const n = s.pop(); if (n > 0) s.push(...s.slice(-n)); break; } case 'index': s.push(s.at(-1 - s.pop())); break; case 'roll': { let j = s.pop(); const n = s.pop(); if (n > 0) { const a = s.splice(-n); j = ((j % n) + n) % n; s.push(...a.slice(n - j), ...a.slice(0, n - j)); } break; } case 'if': { const p = s.pop(); if (s.pop()) calc(p, s); break; } case 'ifelse': { const b = s.pop(), a = s.pop(); calc(s.pop() ? a : b, s); break; } default: } }
}

// Printing inks on paper, mixed the way they overlap: white, C, M, CM, Y, CY, MY, CMY, then the same with black.
const INK = [[255, 255, 255], [0, 174, 239], [236, 0, 140], [46, 49, 146], [255, 242, 0], [0, 166, 81], [237, 28, 36], [54, 54, 57], [35, 31, 32], [0, 18, 25], [30, 0, 8], [8, 4, 16], [28, 26, 0], [0, 18, 6], [28, 4, 2], [0, 0, 0]];
const cmyk = (c, m, y, k) => { const o = [0, 0, 0], a = [c, m, y, k]; for (let i = 0; i < 16; i++) { let w = 1; for (let b = 0; b < 4; b++) w *= (i >> b) & 1 ? a[b] : 1 - a[b]; if (w) for (let n = 0; n < 3; n++) o[n] += w * INK[i][n]; } return o; };
const gam = (v) => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.max(0, v) ** (1 / 2.4) - 0.055), inv = (t) => (t > 6 / 29 ? t ** 3 : (108 / 841) * (t - 4 / 29));
const lab = (L, a, b) => { const m = (L + 16) / 116, X = 0.9642 * inv(m + a / 500), Y = inv(m), Z = 0.8249 * inv(m - b / 200); return [3.1339 * X - 1.6169 * Y - 0.4906 * Z, -0.9785 * X + 1.9160 * Y + 0.0333 * Z, 0.0720 * X - 0.2290 * Y + 1.4057 * Z].map(gam); };
/** A colour space: how many numbers it takes and how they become red, green and blue (0 to 255). */
export async function space(pdf, v, res, depth = 0) {
  v = pdf.is(v); const G = { n: 1, first: [0], rgb: (g) => [g * 255, g * 255, g * 255] }, RGB = { n: 3, first: [0, 0, 0], rgb: (r, g, b) => [r * 255, g * 255, b * 255] }, K = { n: 4, first: [0, 0, 0, 1], rgb: (...v) => Object.assign(cmyk(...v), { ink: v }) }, by = { 1: G, 3: RGB, 4: K }; if (depth > 6) return G;
  const n = v instanceof Name ? v.n : pdf.is(v?.[0])?.n;
  if (v instanceof Name) { if (/^(DeviceGray|G|CalGray)$/.test(n)) return G; if (/^(DeviceRGB|RGB|CalRGB)$/.test(n)) return RGB; if (/^(DeviceCMYK|CMYK)$/.test(n)) return K; if (n === 'Pattern') return { pattern: true, n: 0, first: [], rgb: () => [128, 128, 128] }; const own = pdf.get(pdf.get(res, 'ColorSpace'), n); return own ? space(pdf, own, res, depth + 1) : G; }
  if (n === 'ICCBased') return by[pdf.get(v[1], 'N')] ?? RGB; if (n === 'CalRGB') return RGB; if (n === 'CalGray') return G; if (n === 'Pattern') return { pattern: true, base: v[1] && (await space(pdf, v[1], res, depth + 1)), n: 0, first: [], rgb: () => [128, 128, 128] };
  if (n === 'Lab') { const r = pdf.nums(pdf.get(v[1], 'Range')) ?? [-100, 100, -100, 100]; return { n: 3, first: [0, 0, 0], range: [0, 100, ...r], rgb: lab }; }
  if (n === 'Indexed' || n === 'I') { const base = await space(pdf, v[1], res, depth + 1), t = pdf.is(v[3]), u = t?.raw ? await pdf.data(t) : t ?? new Uint8Array(0), hi = pdf.is(v[2]); return { n: 1, first: [0], indexed: true, rgb: (i) => { i = clamp(Math.round(i), 0, hi); return base.rgb(...Array.from({ length: base.n }, (_, k) => { const x = (u[i * base.n + k] ?? 0) / 255; return base.range ? base.range[2 * k] + x * (base.range[2 * k + 1] - base.range[2 * k]) : x; })); } }; }
  if (n === 'Separation' || n === 'DeviceN') { const names = n === 'DeviceN' ? pdf.is(v[1]) : [v[1]], base = await space(pdf, v[2], res, depth + 1), f = await fn(pdf, v[3]); return { n: names.length, first: names.map(() => 1), none: names.every((x) => pdf.is(x)?.n === 'None'), rgb: (...x) => base.rgb(...f(...x)) }; }
  return G;
}
export const css = (c) => '#' + c.map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
