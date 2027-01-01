/* Rewrites a PDF made by PressForge so that its colours are printing inks (CMYK) instead of light (RGB). SPDX-License-Identifier: AGPL-3.0-only */
import { Pdf, Lexer, Name, Ref, Op, END, fn } from './ai/pdf.js';
import { throughGrid, mixer } from './icc.js';

const enc = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0)), num = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(6).replace(/\.?0+$/, '').replace(/^-0$/, '0')), N = (n) => new Name(n), M = (o) => new Map(Object.entries(o)), isRgb = (v) => v instanceof Name && v.n === 'DeviceRGB';
function say(v) {
  if (v === null || v === undefined) return 'null'; if (typeof v === 'number') return num(v); if (typeof v === 'boolean') return String(v); if (v instanceof Ref) return `${v.r} 0 R`;
  if (v instanceof Name) return '/' + v.n.replace(/[^!-~]|[#()<>[\]{}/%]/g, (c) => '#' + c.charCodeAt(0).toString(16).padStart(2, '0')); if (v instanceof Uint8Array) return '<' + Array.from(v, (b) => b.toString(16).padStart(2, '0')).join('') + '>';
  if (Array.isArray(v)) return '[' + v.map(say).join(' ') + ']'; if (v instanceof Map) return '<<' + [...v].map(([k, x]) => say(N(k)) + ' ' + say(x)).join('\n') + '>>'; throw new Error('This PDF could not be written.');
}
const deflate = async (u) => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
function write(at, tail) {
  const parts = [enc('%PDF-1.7\n%\xe2\xe3\xcf\xd3\n')], place = new Map(), nums = [...at.keys()].sort((a, b) => a - b), size = nums.at(-1) + 1; let p = parts[0].length; const put = (u) => { parts.push(u); p += u.length; };
  for (const n of nums) { const v = at.get(n); place.set(n, p); if (v?.raw) { v.dict.set('Length', v.raw.length); put(enc(`${n} 0 obj\n${say(v.dict)}\nstream\n`)); put(v.raw); put(enc('\nendstream\nendobj\n')); } else put(enc(`${n} 0 obj\n${say(v)}\nendobj\n`)); }
  const x = p; let s = `xref\n0 ${size}\n0000000000 65535 f \n`; for (let i = 1; i < size; i++) s += place.has(i) ? `${String(place.get(i)).padStart(10, '0')} 00000 n \n` : '0000000000 00000 f \n'; put(enc(`${s}trailer\n${say(new Map([['Size', size], ...['Root', 'Info', 'ID'].filter((k) => tail.has(k)).map((k) => [k, tail.get(k)])]))}\nstartxref\n${x}\n%%EOF\n`));
  const o = new Uint8Array(p); let q = 0; for (const u of parts) { o.set(u, q); q += u.length; } return o;
}

/**
 * kit: conversions of a press, from makeInks. inks: exact mixes in percent, by the screen colour that stands for them.
 * dark: letters in a very dark colour are printed with black ink only, so they stay crisp.
 * spots: inks of their own, { name, tint } by screen colour. Each name becomes a plate of its own.
 * Gives back the new file and how many things could not be converted.
 */
export async function inkPdf(u8, { kit, inks = {}, dark = true, title = '', spots = null }) {
  const pdf = await Pdf.open(u8), at = pdf.at, tail = pdf.tail, mix = mixer(kit, inks, dark), kept = new Set(); let left = 0, next = Math.max(...at.keys()) + 1; if (!pdf.root) throw new Error('This PDF could not be read again.');
  const hex = (c) => '#' + c.map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0')).join('');
  const inkOf = (c, how) => mix(hex(c), how), ink = (c, how) => inkOf(c, how).map((v) => num(+v.toFixed(4))).join(' ');
  const plates = new Map(), need = new Set();
  /** The plate for a colour, and how strong it is there. Null for colours made of the four standard inks. */
  const plate = (c) => {
    const s = spots?.[hex(c)]; if (!s) return null; let p = plates.get(s.name);
    if (!p) { const full = Object.keys(spots).find((k) => spots[k].name === s.name && spots[k].tint === 100), mixed = (inks[full] ?? inks[hex(c)].map((v) => (v * 100) / s.tint)).map((v) => +Math.min(1, v / 100).toFixed(4)); p = { key: 'PFSpot' + plates.size, ref: new Ref(next++) }; at.set(p.ref.r, [N('Separation'), new Name(unescape(encodeURIComponent(s.name))), N('DeviceCMYK'), M({ FunctionType: 2, Domain: [0, 1], N: 1, C0: [0, 0, 0, 0], C1: mixed })]); plates.set(s.name, p); }
    need.add(p); return { key: p.key, t: num(s.tint / 100) };
  };
  const paints = (c, how, up) => { const p = plate(c); return p ? `/${p.key} ${up ? 'CS' : 'cs'} ${p.t} ${up ? 'SCN' : 'scn'}` : ink(c, how) + (up ? ' K' : ' k'); };

  // Masks work with brightness, not with ink. They get copies of their own that stay as they are.
  const all = (f) => { const seen = new Set(), go = (v) => { if (v?.dict) v = v.dict; if (v instanceof Map) { if (seen.has(v)) return; seen.add(v); f(v); for (const x of v.values()) go(x); } else if (Array.isArray(v)) v.forEach(go); }; for (const [n, v] of [...at]) if (!kept.has(n)) go(v); };
  const twins = new Map(), copy = (v) => { if (v instanceof Ref) { if (!twins.has(v.r)) { const n = next++, o = at.get(v.r); twins.set(v.r, n); kept.add(n); at.set(n, null); at.set(n, o?.raw ? { ...o, num: undefined, dict: copy(o.dict) } : copy(o)); } return new Ref(twins.get(v.r)); } if (Array.isArray(v)) return v.map(copy); if (v instanceof Map) return new Map([...v].map(([k, x]) => [k, copy(x)])); return v; };
  const masks = []; all((d) => { if (d.get('S')?.n === 'Luminosity' && d.has('G')) masks.push(d); }); for (const d of masks) d.set('G', copy(d.get('G')));

  /** The drawing commands of a page or a part of it. Everything but the colours is copied as it stands. */
  function recolour(u) {
    const lx = new Lexer(u, 0, true), out = []; let from = 0, st = 0, a = [], g = { f: null, fs: null, ss: null }, inText = false; const stack = [], swap = (s) => { out.push(u.subarray(from, st), enc(s)); from = lx.p; }, add = (s) => { out.push(u.subarray(from, lx.p), enc(s)); from = lx.p; }, three = () => a.length >= 3 && a.slice(-3).every((v) => typeof v === 'number') && a.slice(-3);
    for (;;) {
      lx.skip(); const p = lx.p, t = lx.next(); if (t === END) break; if (!(t instanceof Op)) { if (!a.length) st = p; a.push(t); continue; } if (!a.length) st = p;
      switch (t.o) {
        case 'q': stack.push({ ...g }); break; case 'Q': if (stack.length) g = stack.pop(); break; case 'rg': { const c = three(); if (c) { g.f = c; g.fs = null; swap(paints(c, inText ? 'text' : '', false)); } break; } case 'RG': { const c = three(); if (c) swap(paints(c, '', true)); break; } case 'g': g.f = null; break;
        case 'cs': case 'CS': { const k = t.o === 'cs' ? 'fs' : 'ss'; g[k] = a[0]?.n; if (k === 'fs') g.f = null; if (isRgb(a[0])) swap(`/DeviceCMYK ${t.o}`); break; } case 'sc': case 'scn': case 'SC': case 'SCN': { const c = three(); if (c && g[t.o[0] === 's' ? 'fs' : 'ss'] === 'DeviceRGB') { const up = t.o[0] === 'S', p = plate(c); swap(p ? paints(c, '', up) : spots ? `/DeviceCMYK ${up ? 'CS' : 'cs'} ${ink(c)} ${t.o}` : `${ink(c)} ${t.o}`); } break; }
        case 'BT': inText = true; if (g.f && ink(g.f, 'text') !== ink(g.f)) add(`\n${ink(g.f, 'text')} k`); break; case 'ET': inText = false; if (g.f && ink(g.f, 'text') !== ink(g.f)) add(`\n${ink(g.f)} k`); break;
        case 'BI': { for (;;) { const k = lx.next(); if (k === END || k instanceof Op) break; if (isRgb(k)) left++; } let e = lx.p; for (;;) { e = u.indexOf(69, e); if (e < 0) { e = u.length; break; } if (u[e + 1] === 73 && u[e - 1] <= 32 && !(u[e + 2] > 32)) break; e++; } lx.p = Math.min(u.length, e + 2); break; } default:
      } a = [];
    } out.push(u.subarray(from)); const o = new Uint8Array(out.reduce((n, x) => n + x.length, 0)); let q = 0; for (const x of out) { o.set(x, q); q += x.length; } return o;
  }
  const repack = async (s, u) => { s.raw = await deflate(u); s.done = null; s.image = null; s.dict.set('Filter', N('FlateDecode')); s.dict.delete('DecodeParms'); s.dict.delete('DP'); };
  const draws = new Set(), notes = [], holders = new Map(), holds = (s, d) => { if (!holders.has(s)) holders.set(s, new Set()); holders.get(s).add(d); };
  /** Names the plates in the resources of what draws with them. */
  const equip = (d) => { let o = d; while (o && !o.has('Resources') && o.has('Parent')) o = pdf.is(o.get('Parent')); if (!o?.has('Resources')) { o = d; o.set('Resources', new Map()); } const r = pdf.is(o.get('Resources')); let cs = pdf.is(r.get('ColorSpace')); if (!cs) r.set('ColorSpace', (cs = new Map())); for (const p of need) cs.set(p.key, p.ref); };
  all((d) => { const add = (v) => { for (const x of [pdf.is(v)].flat()) { const s = pdf.is(x); if (s?.raw) draws.add(s); } }; if (d.get('Type')?.n === 'Page') { add(d.get('Contents')); notes.push(d); for (const x of [pdf.is(d.get('Contents'))].flat()) holds(pdf.is(x), d); } if (d.get('CharProcs')) for (const v of pdf.is(d.get('CharProcs')).values()) add(v); });
  for (const [n, v] of at) if (!kept.has(n) && v?.raw && (v.dict.get('Subtype')?.n === 'Form' || v.dict.get('PatternType') === 1)) { draws.add(v); holds(v, v.dict); }
  for (const s of draws) { need.clear(); await repack(s, recolour(await pdf.data(s))); if (need.size) for (const d of holders.get(s) ?? []) equip(d); }

  async function picture(s) {
    const w = pdf.get(s, 'Width'), h = pdf.get(s, 'Height'), cs = pdf.is(s.dict.get('ColorSpace')), icc = Array.isArray(cs) && pdf.is(cs[0])?.n === 'ICCBased' && pdf.get(cs[1], 'N') === 3; if (!isRgb(cs) && !icc) { if (Array.isArray(cs) && cs.some((x) => isRgb(pdf.is(x)))) left++; return; }
    const u = await pdf.data(s); let px = u, a = 3; if (s.image) { try { const b = await createImageBitmap(new Blob([u], { type: 'image/jpeg' })), x = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true }); x.drawImage(b, 0, 0, w, h); b.close(); px = x.getImageData(0, 0, w, h).data; a = 4; } catch { left++; return; } } else if (pdf.get(s, 'BitsPerComponent') !== 8 || u.length < w * h * 3) { left++; return; }
    const n = w * h; let grey = true; for (let i = 0; i < n * a && grey; i += a) grey = px[i] === px[i + 1] && px[i] === px[i + 2]; s.dict.delete('Decode'); s.dict.delete('ColorTransform');
    if (grey) { const o = new Uint8Array(n); for (let i = 0; i < n; i++) o[i] = px[i * a]; s.dict.set('ColorSpace', N('DeviceGray')); return repack(s, o); }
    const o = new Uint8Array(n * 4), G = kit.inkGrid(); for (let i = 0; i < n; i += 1 << 19) { throughGrid(G, 4, px, a, o, 4, i, Math.min(n, i + (1 << 19))); await new Promise((r) => setTimeout(r)); }
    for (let y = 0; y < h; y++) for (let i = (y + 1) * w * 4 - 1, e = y * w * 4 + 4; i >= e; i--) o[i] -= o[i - 4]; await repack(s, o); s.dict.set('ColorSpace', N('DeviceCMYK')); s.dict.set('DecodeParms', M({ Predictor: 2, Colors: 4, BitsPerComponent: 8, Columns: w }));
  }
  for (const [n, v] of [...at]) if (!kept.has(n) && v?.raw && v.dict.get('Subtype')?.n === 'Image') await picture(v);

  /** Gradients are measured in small steps, because colours mix differently as inks. */
  async function shade(d) {
    const kind = pdf.get(d, 'ShadingType'), F = d.get('Function'), dom = pdf.nums(d.get('Domain')); if (!F || kind > 3) { left++; return; } const f = await fn(pdf, F), fix = (v) => v.map((x) => +x.toFixed(4)), mix = (...x) => fix(inkOf(f(...x).slice(0, 3), 'mix'));
    if (kind === 1) { const [a, b, c, e] = dom ?? [0, 1, 0, 1], n = 65, o = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) o.set(mix(a + ((b - a) * x) / (n - 1), c + ((e - c) * y) / (n - 1)).map((v) => Math.round(v * 255)), (y * n + x) * 4); const s = { dict: M({ FunctionType: 0, Domain: [a, b, c, e], Range: [0, 1, 0, 1, 0, 1, 0, 1], Size: [n, n], BitsPerSample: 8, Filter: N('FlateDecode') }), raw: await deflate(o) }; at.set(next, s); d.set('Function', new Ref(next++)); d.set('ColorSpace', N('DeviceCMYK')); return; }
    const [t0, t1] = dom ?? [0, 1], cuts = [t0, ...(pdf.get(F, 'FunctionType') === 3 ? pdf.nums(pdf.get(F, 'Bounds')) ?? [] : []), t1].filter((v, i, l) => !i || v > l[i - 1]), S = 8, bounds = [], list = []; for (let i = 1; i < cuts.length; i++) { const a = cuts[i - 1], b = cuts[i], e = (b - a) * 1e-6, w = (k) => a + ((b - a) * k) / S; for (let k = 0; k < S; k++) { if (list.length) bounds.push(w(k)); list.push(M({ FunctionType: 2, Domain: [0, 1], N: 1, C0: mix(w(k) + (k ? 0 : e)), C1: mix(w(k + 1) - (k === S - 1 ? e : 0)) })); } }
    d.set('Function', list.length > 1 ? M({ FunctionType: 3, Domain: [t0, t1], Bounds: bounds, Encode: list.flatMap(() => [0, 1]), Functions: list }) : list[0] ?? M({ FunctionType: 2, Domain: [t0, t1], N: 1, C0: mix(t0), C1: mix(t1) })); d.set('ColorSpace', N('DeviceCMYK'));
  }
  const shades = [], groups = []; all((d) => { if (d.has('ShadingType') && isRgb(pdf.is(d.get('ColorSpace')))) shades.push(d); if (d.get('S')?.n === 'Transparency' && isRgb(pdf.is(d.get('CS')))) groups.push(d); });
  for (const d of shades) await shade(d); for (const d of groups) d.set('CS', N('DeviceCMYK')); for (const p of notes) if (!p.has('Group')) p.set('Group', M({ Type: N('Group'), S: N('Transparency'), CS: N('DeviceCMYK') }));
  all((d) => { if (isRgb(pdf.is(d.get('ColorSpace')))) left++; });

  if (kit.profile) { const p = next++, i = M({ Type: N('OutputIntent'), S: N('GTS_PDFX'), OutputConditionIdentifier: enc(kit.id ?? 'Custom'), Info: enc((title || kit.name).replace(/[^ -~]/g, '')), RegistryName: enc('http://www.color.org'), DestOutputProfile: new Ref(p) }); at.set(p, { dict: M({ N: 4, Filter: N('FlateDecode') }), raw: await deflate(kit.profile) }); pdf.root.set('OutputIntents', [i]); }
  return { bytes: write(at, tail), left, plates: [...plates.keys()] };
}

