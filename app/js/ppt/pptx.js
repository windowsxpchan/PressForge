/* Opens .pptx, .potx and .ppsx files as slideshows that can be edited. SPDX-License-Identifier: AGPL-3.0-only */
import { newDoc, newPage, setTableLines, uid, group } from '../model.js';
import { unzip } from '../zip.js';
import { preset, freeform } from './geometry.js';
import { Maker, DASH, CHANGE, EFFECT, sign, growRows } from './make.js';
import { drawChart } from './chart.js';
import { PPT_WARP } from '../wordart.js';

const E = 12700, WARP = Object.fromEntries(Object.entries(PPT_WARP).map(([k, v]) => [v, +k]));
const kids = (e, n) => (e ? [...e.children].filter((c) => !n || c.localName === n) : []), kid = (e, n) => { for (const c of e?.children ?? []) if (c.localName === n) return c; return null; }, deep = (e, ...n) => n.reduce((x, k) => kid(x, k), e);
const at = (e, n) => e?.getAttribute(n) ?? null, num = (e, n, d) => { const v = at(e, n); return v === null || v === '' || !Number.isFinite(parseFloat(v)) ? d : /%$/.test(v) ? parseFloat(v) * 1000 : parseFloat(v); }, yes = (v) => v === '1' || v === 'true' || v === 'on';
const rid = (e, n) => { for (const a of e?.attributes ?? []) if (a.localName === n && /relationships/.test(a.namespaceURI ?? '')) return a.value; return null; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), hex2 = (v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0'), toHex = (c) => '#' + c.map(hex2).join(''), fromHex = (h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) || 0);
const NAMED = { black: '000000', white: 'ffffff', red: 'ff0000', green: '008000', blue: '0000ff', yellow: 'ffff00', gray: '808080', grey: '808080', ltGray: 'd3d3d3', dkGray: 'a9a9a9', orange: 'ffa500', purple: '800080', navy: '000080', teal: '008080', maroon: '800000', silver: 'c0c0c0', lime: '00ff00', cyan: '00ffff', aqua: '00ffff', magenta: 'ff00ff', brown: 'a52a2a', pink: 'ffc0cb', gold: 'ffd700', tan: 'd2b48c', olive: '808000' };
const SYS = { window: 'ffffff', windowText: '000000', btnFace: 'f0f0f0', highlight: '0078d7', highlightText: 'ffffff', grayText: '6d6d6d' };
const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }, gam = (v) => 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
function toHsl([r, g, b]) { r /= 255; g /= 255; b /= 255; const M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m, l = (M + m) / 2; if (!d) return [0, 0, l]; return [(M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60, d / (1 - Math.abs(2 * l - 1)), l]; }
function fromHsl([h, s, l]) { s = clamp(s, 0, 1); l = clamp(l, 0, 1); const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((((h / 60) % 2) + 2) % 2 - 1)), m = l - c / 2, k = Math.floor((((h % 360) + 360) % 360) / 60); return [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]][k].map((v) => (v + m) * 255); }
const HOLD = { ctrTitle: 'title', subTitle: 'body' };
const AUTO = [[/^alphaUc/, 3], [/^alphaLc/, 4], [/^romanUc/, 1], [/^romanLc/, 2]];

/** One opened file: its parts, read once. */
class Pack {
  constructor(files) { this.files = files; this.names = new Map(Object.keys(files).map((n) => [n.toLowerCase(), n])); this.docs = new Map(); this.links = new Map(); }
  bytes(p) { return this.files[this.names.get(p?.toLowerCase())] ?? null; }
  xml(p) { if (!p) return null; if (!this.docs.has(p)) { const b = this.bytes(p); let r = null; if (b) { const utf = b[0] === 0xff && b[1] === 0xfe ? 'utf-16le' : 'utf-8', d = new DOMParser().parseFromString(new TextDecoder(utf).decode(b), 'application/xml'); r = d.querySelector('parsererror') ? null : d.documentElement; } this.docs.set(p, r); } return this.docs.get(p); }
  rels(p) {
    if (p === undefined || p === null) return new Map(); if (this.links.has(p)) return this.links.get(p); const i = p.lastIndexOf('/'), dir = p.slice(0, i + 1), m = new Map();
    for (const r of kids(this.xml(`${dir}_rels/${p.slice(i + 1)}.rels`))) { const t = at(r, 'Target') ?? '', out = at(r, 'TargetMode') === 'External', path = out ? t : t[0] === '/' ? t.slice(1) : (dir + t).split('/').reduce((a, s) => { if (s === '..') a.pop(); else if (s !== '.') a.push(s); return a; }, []).join('/'); m.set(at(r, 'Id'), { type: (at(r, 'Type') ?? '').split('/').pop(), path, out }); }
    this.links.set(p, m); return m;
  }
  find(p, type) { for (const r of this.rels(p).values()) if (r.type === type && !r.out) return r.path; return null; }
}

/** What is needed to understand one slide, layout or master: its colours, fonts and links. */
class Scope {
  constructor(o) { Object.assign(this, o); this.memo = new Map(); }
  scheme(n) { const m = this.map[n] ?? n; return this.theme.colors[m] ?? this.theme.colors[{ bg1: 'lt1', tx1: 'dk1', bg2: 'lt2', tx2: 'dk2' }[m]] ?? '000000'; }
  /** Colour of the first colour element inside e. ph is the colour that "phClr" stands for. */
  color(e, ph) { for (const c of e?.children ?? []) if (/Clr$/.test(c.localName)) return this.one(c, ph); return null; }
  one(c, ph) {
    let rgb, alpha = 1; const v = at(c, 'val');
    switch (c.localName) {
      case 'srgbClr': rgb = fromHex(v ?? '000000'); break;
      case 'schemeClr': if (v === 'phClr') { rgb = fromHex((ph?.color ?? '#000000').slice(1)); alpha = ph?.alpha ?? 1; } else rgb = fromHex(this.scheme(v)); break;
      case 'sysClr': rgb = fromHex(at(c, 'lastClr') ?? SYS[v] ?? '000000'); break;
      case 'prstClr': { const n = NAMED[v] ?? NAMED[v?.replace(/^(dk|lt|med)/, '').toLowerCase()] ?? '000000'; rgb = fromHex(n); break; }
      case 'scrgbClr': rgb = ['r', 'g', 'b'].map((k) => gam(num(c, k, 0) / 1e5)); break;
      case 'hslClr': rgb = fromHsl([num(c, 'hue', 0) / 6e4, num(c, 'sat', 0) / 1e5, num(c, 'lum', 0) / 1e5]); break;
      default: return null;
    }
    const hsl = (f) => { const h = toHsl(rgb); f(h); rgb = fromHsl(h); };
    for (const m of c.children) {
      const x = num(m, 'val', 0) / 1e5;
      switch (m.localName) {
        case 'alpha': alpha = x; break; case 'alphaMod': alpha *= x; break; case 'alphaOff': alpha += x; break;
        case 'tint': rgb = rgb.map((q) => gam(lin(q) * x + 1 - x)); break; case 'shade': rgb = rgb.map((q) => gam(lin(q) * x)); break;
        case 'lumMod': hsl((h) => { h[2] *= x; }); break; case 'lumOff': hsl((h) => { h[2] += x; }); break; case 'lum': hsl((h) => { h[2] = x; }); break;
        case 'satMod': hsl((h) => { h[1] = Math.min(1, h[1] * x); }); break; case 'satOff': hsl((h) => { h[1] += x; }); break; case 'sat': hsl((h) => { h[1] = x; }); break;
        case 'hueMod': hsl((h) => { h[0] *= x; }); break; case 'hueOff': hsl((h) => { h[0] += num(m, 'val', 0) / 6e4; }); break; case 'hue': hsl((h) => { h[0] = num(m, 'val', 0) / 6e4; }); break;
        case 'comp': hsl((h) => { h[0] += 180; }); break; case 'inv': rgb = rgb.map((q) => 255 - q); break; case 'gray': { const l = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]; rgb = [l, l, l]; break; }
      }
    }
    return { color: toHex(rgb), alpha: clamp(alpha, 0, 1) };
  }
  font(n) { if (!n) return null; const m = /^\+(mj|mn)-(lt|ea|cs)$/.exec(n); return m ? this.theme.fonts[m[1]][m[2]] || (m[2] === 'lt' ? 'Calibri' : null) : n; }

  /** The fill inside e: undefined when it says nothing, null for none. */
  async fill(e, ph, w, h, group) {
    for (const f of e?.children ?? []) switch (f.localName) {
      case 'noFill': return null;
      case 'grpFill': return group ?? null;
      case 'solidFill': { const c = this.color(f, ph); return c ? { type: 'solid', ...c } : null; }
      case 'gradFill': {
        const stops = kids(kid(f, 'gsLst'), 'gs').map((g) => ({ p: num(g, 'pos', 0) / 1000, ...(this.color(g, ph) ?? { color: '#000000', alpha: 1 }) })).sort((a, b) => a.p - b.p); if (!stops.length) return null; if (stops.length === 1) return { type: 'solid', color: stops[0].color, alpha: stops[0].alpha };
        const path = kid(f, 'path'); if (path) { const r = kid(path, 'fillToRect'), l = num(r, 'l', 0) / 1e5, t = num(r, 't', 0) / 1e5, R = num(r, 'r', 0) / 1e5, b = num(r, 'b', 0) / 1e5, cx = clamp(l + R >= 1 ? l : (l + 1 - R) / 2, 0, 1), cy = clamp(t + b >= 1 ? t : (t + 1 - b) / 2, 0, 1); return { type: 'gradient', kind: 'radial', cx, cy, r: Math.round(Math.hypot(Math.max(cx, 1 - cx), Math.max(cy, 1 - cy)) * 1000) / 1000, stops }; }
        const l = kid(f, 'lin'); let a = num(l, 'ang', 0) / 6e4; if (yes(at(l, 'scaled')) && w && h) a = (Math.atan2(Math.sin((a * Math.PI) / 180) * w, Math.cos((a * Math.PI) / 180) * h) * 180) / Math.PI; return linear(a, stops, w, h);
      }
      case 'blipFill': { const p = await this.blip(f, ph, w, h); return p && { type: 'image', img: p.img, ...(p.tile && { tile: true, tw: p.tile.w, th: p.tile.h }) }; }
      case 'pattFill': { const fg = this.color(kid(f, 'fgClr'), ph) ?? { color: '#000000' }, bg = this.color(kid(f, 'bgClr'), ph) ?? { color: '#ffffff' }; return { type: 'image', img: await this.make.pattern(at(f, 'prst') ?? 'pct50', fg, bg), tile: true, pattern: true }; }
    }
    return undefined;
  }
  /** A picture with the colour changes its element asks for. */
  async blip(f, ph, w, h, asPicture) {
    const b = kid(f, 'blip'), id = rid(b, 'embed'), r = id && this.pack.rels(this.part).get(id); if (!r || r.out) { if (rid(b, 'link')) this.make.warn('A picture that is only linked from the file could not be loaded.'); return null; }
    let key = await this.make.picture(this.pack.bytes(r.path), r.path); if (!key) return null; const o = {};
    for (const m of b.children) switch (m.localName) {
      case 'duotone': o.duo = kids(m).map((c) => this.one(c, ph)); if (o.duo.length !== 2 || o.duo.includes(null)) delete o.duo; break;
      case 'grayscl': o.gray = true; break; case 'biLevel': o.gray = num(m, 'thresh', 5e4) / 1e5; break; case 'alphaModFix': o.alpha = num(m, 'amt', 1e5) / 1e5; break;
      case 'lum': o.lum = [num(m, 'bright', 0) / 1e5, num(m, 'contrast', 0) / 1e5]; break; case 'clrChange': o.clear = this.color(kid(m, 'clrFrom'), ph)?.color; break;
    }
    const s = kid(f, 'srcRect'), src = ['l', 't', 'r', 'b'].map((k) => num(s, k, 0) / 1e5), tl = kid(f, 'tile'); if (asPicture) return { img: await this.make.bake(key, o), crop: src.some(Boolean) ? [src[1], src[3], src[0], src[2]] : null };
    if (tl) { key = await this.make.bake(key, o); const n = await this.make.natural(key); return { img: key, tile: n && { w: (n.w * num(tl, 'sx', 1e5)) / 1e5, h: (n.h * num(tl, 'sy', 1e5)) / 1e5 } }; }
    const fr = deep(f, 'stretch', 'fillRect'), to = ['l', 't', 'r', 'b'].map((k) => num(fr, k, 0) / 1e5); if ((src.some(Boolean) || to.some(Boolean)) && w && h) o.part = { src, to }; return { img: await this.make.bake(key, { ...o, w, h }) };
  }
  /** The outline: `was` is what it inherits. undefined when nothing is said anywhere. */
  async line(e, ph, was) {
    if (!e) return was; const o = { ...(was ?? {}) }, w = num(e, 'w'); if (w !== undefined) o.w = w / E; const f = await this.fill(e, ph); if (f === null) return null;
    if (f) { const c = f.type === 'solid' ? f : f.stops?.[Math.floor(f.stops.length / 2)]; if (c) { o.color = c.color; o.alpha = c.alpha; } }
    const d = at(kid(e, 'prstDash'), 'val'); if (d) { if (DASH[d]) o.dash = DASH[d]; else delete o.dash; }
    for (const [n, k] of [['headEnd', 'start'], ['tailEnd', 'end']]) { const a = kid(e, n), t = at(a, 'type'); if (t === 'none') delete o[k]; else if (t) { const s = { sm: 0, med: 1, lg: 2 }; o[k] = { type: t === 'arrow' ? 'open' : t, w: s[at(a, 'w')] ?? 1, l: s[at(a, 'len')] ?? 1 }; } }
    if (kid(e, 'miter')) o.join = 'miter'; else if (kid(e, 'round')) o.join = 'round'; if (at(e, 'cap') === 'rnd') o.cap = 'round'; else if (at(e, 'cap') === 'sq') o.cap = 'square'; return o;
  }
  shadow(e, ph) {
    const s = kid(e, 'outerShdw'); if (s) { const c = this.color(s, ph) ?? { color: '#000000', alpha: 0.4 }, d = num(s, 'dist', 0) / E, a = (num(s, 'dir', 0) / 6e4) * (Math.PI / 180); return { x: Math.round(d * Math.cos(a) * 100) / 100, y: Math.round(d * Math.sin(a) * 100) / 100, blur: Math.round((num(s, 'blurRad', 0) / E) * 50) / 100, color: c.color, alpha: c.alpha }; }
    const g = kid(e, 'glow'); if (g) { const c = this.color(g, ph); if (c) return { x: 0, y: 0, blur: Math.round((num(g, 'rad', 0) / E) * 60) / 100, ...c }; }
    const p = kid(e, 'prstShdw'); if (p) { const c = this.color(p, ph), d = num(p, 'dist', 0) / E, a = (num(p, 'dir', 0) / 6e4) * (Math.PI / 180); return c && { x: d * Math.cos(a), y: d * Math.sin(a), blur: 0, ...c }; } return e ? null : undefined;
  }

  // ---- words ----
  /** What a list style or paragraph says about paragraphs, and what a run says about letters. Only what is said. */
  paraOf(e) {
    if (!e) return null; if (this.memo.has(e)) return this.memo.get(e); const o = {}, put = (k, v) => { if (v !== undefined && v !== null) o[k] = v; }, space = (n) => { const s = kid(e, n); if (!s) return undefined; const p = kid(s, 'spcPct'), q = kid(s, 'spcPts'); return p ? { sp: num(p, 'val', 1e5) / 1e5 } : q ? { pt: num(q, 'val', 0) / 100 } : undefined; };
    put('align', { l: 'left', ctr: 'center', r: 'right', just: 'justify', dist: 'justify', justLow: 'justify', thaiDist: 'justify' }[at(e, 'algn')]); for (const [k, n] of [['marL', 'marL'], ['marR', 'marR'], ['indent', 'indent']]) put(k, num(e, n) !== undefined ? num(e, n) / E : undefined);
    put('lead', space('lnSpc')); put('before', space('spcBef')); put('after', space('spcAft'));
    for (const b of e.children) switch (b.localName) { case 'buNone': o.bu = null; break; case 'buChar': o.bu = { ch: at(b, 'char') ?? '•' }; break; case 'buAutoNum': o.bu = { num: AUTO.find(([r]) => r.test(at(b, 'type')))?.[1] ?? 0, wrap: /Both$/.test(at(b, 'type')) ? '()' : /ParenR$/.test(at(b, 'type')) ? ')' : /Plain$/.test(at(b, 'type')) ? '' : undefined, start: num(b, 'startAt', 1) }; break; case 'buBlip': o.bu = { ch: '•' }; break; case 'buFont': o.buFont = at(b, 'typeface'); break; case 'buFontTx': o.buFont = null; break; case 'buClr': o.buColor = this.color(b)?.color; break; case 'buClrTx': o.buColor = null; break; case 'buSzPct': o.buSize = num(b, 'val', 1e5) / 1e5; break; case 'buSzPts': o.buPt = num(b, 'val', 1200) / 100; break; case 'buSzTx': o.buSize = 1; break; }
    const t = kids(kid(e, 'tabLst'), 'tab').map((x) => num(x, 'pos', 0) / E); if (t.length) o.tabs = t; const d = kid(e, 'defRPr'); if (d) o.run = this.runOf(d); this.memo.set(e, o); return o;
  }
  runOf(e, ph) {
    const o = {}, put = (k, v) => { if (v !== undefined && v !== null) o[k] = v; }; if (!e) return o;
    if (num(e, 'sz')) o.size = num(e, 'sz') / 100; for (const k of ['b', 'i']) if (at(e, k) !== null) o[k] = yes(at(e, k)); if (at(e, 'u')) o.u = at(e, 'u') !== 'none'; if (at(e, 'strike')) o.strike = at(e, 'strike') !== 'noStrike';
    if (at(e, 'cap')) { o.caps = at(e, 'cap') === 'all'; o.smallCaps = at(e, 'cap') === 'small'; } if (num(e, 'baseline') !== undefined) o.sup = Math.sign(num(e, 'baseline')); if (num(e, 'spc') !== undefined) o.spacing = num(e, 'spc') / 100;
    for (const c of e.children) switch (c.localName) {
      case 'solidFill': { const x = this.color(c, ph); if (x) { o.color = x.color; o.alpha = x.alpha; delete o.hollow; } break; }
      case 'gradFill': { const l = kids(kid(c, 'gsLst'), 'gs').map((g) => this.color(g, ph)).filter(Boolean); if (l.length) { o.color = l[Math.floor(l.length / 2)].color; o.grad = c; } break; }
      case 'noFill': o.hollow = true; break; case 'latin': put('font', this.font(at(c, 'typeface'))); break; case 'ea': put('east', this.font(at(c, 'typeface'))); break; case 'sym': put('sym', at(c, 'typeface')); break;
      case 'highlight': put('highlight', this.color(c)?.color); break; case 'ln': o.stroke = c; if (kid(c, 'noFill')) o.stroke = null; break; case 'hlinkClick': { const r = this.pack.rels(this.part).get(rid(c, 'id')); o.isLink = true; if (r?.out && /^(https?|mailto):/i.test(r.path)) o.link = r.path; break; }
    }
    return o;
  }
  /** Turns a text body into paragraphs. `styles` are list styles from the most general to the nearest; `base` is what the shape's own style says. */
  body(tx, styles, { base = {}, scale = 1, less = 0, slide = 0 } = {}) {
    const lists = [...styles, kid(tx, 'lstStyle')].filter(Boolean), out = [], counts = {};
    kids(tx, 'p').forEach((p, i) => {
      const pp = kid(p, 'pPr'), lvl = clamp(num(pp, 'lvl', 0), 0, 8), P = { align: 'left' }, R = { size: 18, color: '#000000', font: this.theme.fonts.mn.lt || 'Calibri' }; let n = 0;
      const add = (o) => { if (!o) return; const { run, ...q } = o; Object.assign(P, q); Object.assign(R, run); };
      for (const l of lists) { if (l === base.after) Object.assign(R, base.run); add(this.paraOf(kid(l, 'defPPr'))); add(this.paraOf(kid(l, `lvl${lvl + 1}pPr`))); n++; if (n === base.at) Object.assign(R, base.run); } if (base.at === 0) { const r = { ...R }; Object.assign(R, base.run, r.size !== 18 ? { size: r.size } : {}); }
      add(this.paraOf(pp)); const runs = [];
      const push = (t, rp) => { const r = { ...R, ...this.runOf(rp) }; if (r.isLink) { if (!kid(rp, 'solidFill')) r.color = '#' + this.scheme('hlink'); r.u = true; } const east = r.east && /[\u3000-\u9fff\uac00-\ud7af\uff00-\uffef]/.test(t); const o = { t, font: east ? r.east : r.sym && /^[\uf000-\uf0ff\s]+$/.test(t) ? r.sym : r.font, size: Math.round((r.size * scale) * 100) / 100, color: r.color };
        for (const k of ['b', 'i', 'u', 'strike', 'caps', 'smallCaps', 'link', 'highlight']) if (r[k]) o[k] = r[k]; if (r.sup) o.sup = r.sup; if (r.spacing) o.spacing = r.spacing; if (r.hollow) { o.outline = true; const c = r.stroke && this.color(kid(r.stroke, 'solidFill')); if (c) o.color = c.color; } if (r.grad) o.grad = r.grad; if (r.stroke) o.stroke = r.stroke; const last = runs.at(-1); if (last && sameLook(last, o)) last.t += t; else runs.push(o); };
      for (const r of p.children) { if (r.localName === 'r' || r.localName === 'fld') { let t = kid(r, 't')?.textContent ?? ''; if (r.localName === 'fld' && at(r, 'type') === 'slidenum' && slide) t = String(slide); if (t) push(t.replace(/\v/g, '\n'), kid(r, 'rPr')); } else if (r.localName === 'br') push('\n', kid(r, 'rPr')); else if (r.localName === 'AlternateContent' || r.localName === 'm') { const t = [...r.querySelectorAll('*')].filter((x) => x.localName === 't' && !kids(x).length).map((x) => x.textContent).join(''); if (t) push(t, null); } }
      if (!runs.length) push('', kid(p, 'endParaRPr')); const big = Math.max(...runs.map((r) => r.size)), sp = (v) => (v ? v.pt ?? Math.round(v.sp * big * 120) / 100 : 0), q = { align: P.align, runs }, words = runs.some((r) => r.t.trim());
      if (i && sp(P.before)) q.before = sp(P.before) * (P.before.pt ? scale : 1); if (sp(P.after)) q.after = sp(P.after) * (P.after.pt ? scale : 1); if (P.lead?.pt) q.leading = { pt: P.lead.pt * scale }; else if (P.lead?.sp && Math.abs(P.lead.sp - less - 1) > 0.02) q.leading = { sp: Math.round((P.lead.sp - less) * 1000) / 1000 }; else if (less && !P.lead) q.leading = { sp: 1 - less };
      if (P.marL) q.left = P.marL; if (P.marR) q.right = P.marR; if (P.tabs) q.tabs = P.tabs;
      if (P.bu && words) { const gap = Math.max(-(P.indent ?? 0), big * 0.6); q.list = P.bu.ch !== undefined ? { bullet: sign(P.bu.ch, P.buFont) } : { num: P.bu.num, start: P.bu.start, ...(P.bu.wrap !== undefined && { wrap: P.bu.wrap }) }; q.list.gap = Math.round(gap * 100) / 100; if (P.buColor) q.list.color = P.buColor; if (P.buPt || (P.buSize && P.buSize !== 1)) q.list.size = P.buPt ? P.buPt / big : P.buSize; if (P.bu.num !== undefined) { const k = lvl + ':' + P.bu.num; counts[k] = counts[k] ? counts[k] + 1 : P.bu.start; for (const x in counts) if (+x[0] > lvl) delete counts[x]; q.list.at = counts[k]; } if (!q.left) q.left = gap; else if (P.indent > 0) q.left += P.indent; }
      else { if (words) for (const x in counts) if (+x[0] >= lvl) delete counts[x]; if (P.indent) q.first = q.left && q.left + P.indent < 0 ? -q.left : P.indent; } out.push(q);
    });
    return out;
  }
}
const LOOK = ['font', 'size', 'color', 'b', 'i', 'u', 'strike', 'caps', 'smallCaps', 'link', 'highlight', 'sup', 'spacing', 'outline', 'grad', 'stroke'], sameLook = (a, b) => LOOK.every((k) => a[k] === b[k]);
/** a runs clockwise from "left to right"; PressForge counts from "top to bottom" the other way round. */
export const linear = (a, stops, w = 1, h = 1) => { const q = (a * Math.PI) / 180, span = Math.abs(Math.cos(q)) + Math.abs(Math.sin(q)); return { type: 'gradient', kind: 'linear', angle: Math.round((((90 - a) % 360) + 360) % 360 * 10) / 10, ...(span > 1.01 && { span: Math.round(span * 1000) / 1000 }), stops }; };

function readTheme(x) {
  const c = {}, sch = deep(x, 'themeElements', 'clrScheme'), f = deep(x, 'themeElements', 'fontScheme'), m = deep(x, 'themeElements', 'fmtScheme'); for (const e of kids(sch)) { const q = e.children[0]; c[e.localName] = (at(q, 'lastClr') ?? (q?.localName === 'sysClr' ? SYS[at(q, 'val')] : at(q, 'val')) ?? '000000').toLowerCase(); }
  const font = (e) => ({ lt: at(kid(e, 'latin'), 'typeface') ?? '', ea: at(kid(e, 'ea'), 'typeface') ?? '', cs: at(kid(e, 'cs'), 'typeface') ?? '' });
  return { colors: { dk1: '000000', lt1: 'ffffff', dk2: '1f497d', lt2: 'eeece1', accent1: '4f81bd', accent2: 'c0504d', accent3: '9bbb59', accent4: '8064a2', accent5: '4bacc6', accent6: 'f79646', hlink: '0000ff', folHlink: '800080', ...c }, fonts: { mj: font(kid(f, 'majorFont')), mn: font(kid(f, 'minorFont')) }, fills: kids(kid(m, 'fillStyleLst')), lines: kids(kid(m, 'lnStyleLst')), effects: kids(kid(m, 'effectStyleLst')), bgs: kids(kid(m, 'bgFillStyleLst')) };
}
const mapOf = (e) => Object.fromEntries([...(e?.attributes ?? [])].map((a) => [a.localName, a.value]));
const PH = (sp) => { const p = deep(sp.children[0], 'nvPr', 'ph'); return p && { type: at(p, 'type') ?? 'obj', idx: num(p, 'idx', 0) }; };
/** Swaps mc:AlternateContent for the branch that can be drawn here. */
function* real(list) { for (const e of list) { if (e.localName !== 'AlternateContent') { yield e; continue; } const fb = kid(e, 'Fallback'), ch = kid(e, 'Choice'), odd = /contentPart|cx:|cx1|cx2|am3d/.test(at(ch, 'Requires') ?? '') || kid(ch, 'contentPart'); yield* real(kids(odd && kids(fb).length ? fb : ch ?? fb)); } }

class Reader {
  constructor(pack, make) { Object.assign(this, { pack, make, themes: new Map(), sheets: new Map() }); }
  theme(p) { if (!this.themes.has(p)) this.themes.set(p, readTheme(this.pack.xml(p))); return this.themes.get(p); }
  /** A master or layout: its XML, scope and placeholders. */
  sheet(part, up) {
    if (this.sheets.has(part)) return this.sheets.get(part); const xml = this.pack.xml(part); if (!xml) return null; const over = deep(xml, 'clrMapOvr', 'overrideClrMapping'), own = this.pack.find(part, 'themeOverride');
    const theme = up ? up.scope.theme : this.theme(this.pack.find(part, 'theme')), map = over ? mapOf(over) : up ? up.scope.map : mapOf(kid(xml, 'clrMap')), th = own ? { ...theme, colors: { ...theme.colors, ...readTheme2(this.pack.xml(own)) } } : theme;
    const s = { part, xml, up, scope: new Scope({ pack: this.pack, make: this.make, part, theme: th, map }), holds: [...real(kids(deep(xml, 'cSld', 'spTree')))].filter((e) => PH(e)).map((e) => ({ e, ...PH(e) })) }; this.sheets.set(part, s); return s;
  }
  /** The placeholders on the layout and master that a shape follows, nearest first. */
  chain(ph, sheet) {
    const out = [], t = (x) => HOLD[x] ?? x, like = (l, q, by) => l.find((h) => by && h.idx === q.idx && q.idx && (t(h.type) === t(q.type) || h.type === 'obj' || q.type === 'obj' || t(q.type) === 'body' || t(h.type) === 'body')) ?? l.find((h) => t(h.type) === t(q.type) && (!q.idx || !by)) ?? (by ? l.find((h) => t(h.type) === t(q.type) && h.idx === q.idx) : null);
    let q = ph; for (let s = sheet; s; s = s.up) { const top = !s.up; let h = like(s.holds, q, !top); if (!h && top) h = s.holds.find((x) => t(x.type) === (['title', 'dt', 'ftr', 'sldNum'].includes(t(q.type)) ? t(q.type) : 'body')); if (h) { out.push({ e: h.e, scope: s.scope, sheet: s }); if (h.type !== 'obj') q = { ...h, idx: h.idx || q.idx }; } } out.kind = t(q.type); return out;
  }
  async background(sheet, w, h) {
    const bg = deep(sheet.xml, 'cSld', 'bg'); if (!bg) return undefined; const pr = kid(bg, 'bgPr'); if (pr) return (await sheet.scope.fill(pr, null, w, h)) ?? null; const ref = kid(bg, 'bgRef'), i = num(ref, 'idx', 0), ph = sheet.scope.color(ref); if (!i) return null;
    const th = sheet.scope.theme, e = i > 1000 ? th.bgs[i - 1001] : th.fills[i - 1]; if (!e) return ph && { type: 'solid', ...ph }; const s = this.inTheme(sheet.scope); return (await s.fill({ children: [e] }, ph, w, h)) ?? null;
  }
  /** Pictures in a theme are linked from the theme, not from the slide. */
  inTheme(scope) { const p = [...this.themes].find(([, t]) => t === scope.theme || t.fills === scope.theme.fills)?.[0]; return new Scope({ ...scope, part: p }); }

  async children(tree, ctx) { const out = []; for (const e of real(kids(tree))) { const o = await this.one(e, ctx).catch((x) => { console.warn('pptx', x); this.make.warn('An object could not be read and was left out.'); return null; }); if (o) out.push(o); } return out; }
  async one(e, ctx) {
    const n = e.localName; if (!['sp', 'pic', 'cxnSp', 'grpSp', 'graphicFrame'].includes(n)) return null; const info = kid(e.children[0], 'cNvPr'); if (yes(at(info, 'hidden'))) return null; const ph = PH(e); if (ph && ctx.background) return null;
    const o = n === 'grpSp' ? await this.groupOf(e, ctx) : n === 'graphicFrame' ? await this.frame(e, ctx, ph) : await this.sp(e, ctx, ph); if (o) { const id = at(info, 'id'); if (id && ctx.ids) ctx.ids.set(id, o); const nm = at(info, 'name'); if (nm) o.name = ph?.type === 'sldNum' ? 'Slide number' : nm; const alt = at(info, 'descr')?.trim(); if (alt) o.alt = alt; if (yes(at(deep(info, 'extLst', 'ext', 'decorative') ?? kids(kid(info, 'extLst')).map((x) => kid(x, 'decorative')).find(Boolean), 'val'))) o.deco = true; } return o;
  }
  async groupOf(e, ctx) {
    const pr = kid(e, 'grpSpPr'), x = kid(pr, 'xfrm'), b = place(x) ?? { x: 0, y: 0, w: 1, h: 1 }, off = kid(x, 'chOff'), ext = kid(x, 'chExt'), inner = { x: num(off, 'x', b.x * E) / E, y: num(off, 'y', b.y * E) / E, w: num(ext, 'cx', b.w * E) / E, h: num(ext, 'cy', b.h * E) / E }, sx = inner.w ? b.w / inner.w : 1, sy = inner.h ? b.h / inner.h : 1;
    const fill = await ctx.scope.fill(pr, null, b.w, b.h, ctx.groupFill), list = await this.children(e, { ...ctx, groupFill: fill ?? ctx.groupFill, zoom: [(ctx.zoom?.[0] ?? 1) * sx, (ctx.zoom?.[1] ?? 1) * sy] });
    // The children were already made in their final size, so only their places need moving.
    for (const o of list) { o.x -= inner.x * (ctx.zoom?.[0] ?? 1) * sx; o.y -= inner.y * (ctx.zoom?.[1] ?? 1) * sy; } const z = ctx.zoom ?? [1, 1], box = { x: b.x * z[0], y: b.y * z[1], w: b.w * z[0], h: b.h * z[1] }; return this.make.group(list, box, { x: 0, y: 0, w: box.w, h: box.h }, b);
  }
  async sp(e, ctx, ph) {
    const { scope } = ctx, pr = kid(e, 'spPr'), line = e.localName === 'cxnSp', pic = e.localName === 'pic', up = ph ? this.chain(ph, ctx.sheet) : [], first = (f) => { for (const c of [{ e, scope }, ...up]) { const v = f(kid(c.e, 'spPr'), c.scope); if (v) return v; } return null; };
    let b = first((p) => place(kid(p, 'xfrm'))); if (!b) return null; const z = ctx.zoom; if (z) { const side = Math.abs(((b.rot % 180) + 180) % 180 - 90) < 45, [kx, ky] = side ? [z[1], z[0]] : z, cx = (b.x + b.w / 2) * z[0], cy = (b.y + b.h / 2) * z[1]; b = { ...b, w: b.w * kx, h: b.h * ky }; b.x = cx - b.w / 2; b.y = cy - b.h / 2; }
    const from = [{ e, scope }, ...up].find((c) => kid(c.e, 'style')), st = kid(from?.e, 'style'), th = scope.theme, ref = (n) => { const r = kid(st, n); return r && [num(r, 'idx', 0), from.scope.color(r)]; }, fr = ref('fillRef'), lr = ref('lnRef'), er = ref('effectRef'), d = { ...b };
    // Shape
    const cust = first((p) => kid(p, 'custGeom')), pg = first((p) => kid(p, 'prstGeom')); let g;
    if (cust && !kid(pr, 'prstGeom')) g = freeform(cust, Math.max(b.w, 0.01), Math.max(b.h, 0.01), { kids, kid }) ?? { shape: 1 };
    else { const adj = {}; for (const q of kids(kid(pg, 'avLst'), 'gd')) adj[at(q, 'name')] = parseFloat((at(q, 'fmla') ?? '').replace('val', '')) || 0; g = preset(at(pg, 'prst') ?? (line ? 'line' : 'rect'), b.w, b.h, adj); } Object.assign(d, g);
    // Colours
    let fill = await scope.fill(pr, null, b.w, b.h, ctx.groupFill); if (fill === undefined) for (const c of up) { fill = await c.scope.fill(kid(c.e, 'spPr'), null, b.w, b.h); if (fill !== undefined) break; } if (fill === undefined && fr) fill = fr[0] ? await this.inTheme(scope).fill({ children: [th.fills[fr[0] - 1]].filter(Boolean) }, fr[1], b.w, b.h) : null; if (yes(at(e, 'useBgFill')) && !fill) fill = ctx.bg ?? null;
    let ln; if (lr?.[0]) ln = await scope.line(th.lines[lr[0] - 1], lr[1]); for (const c of [...up].reverse()) ln = await c.scope.line(kid(kid(c.e, 'spPr'), 'ln'), null, ln); ln = await scope.line(kid(pr, 'ln'), lr?.[1], ln); if (ln?.color) { ln.w ??= 0.75; if (ln.alpha >= 0.995) delete ln.alpha; if (ln.w <= 0) ln.w = 0.25; } else ln = null;
    let sh = first((p, s) => (kid(p, 'effectLst') ? { v: s.shadow(kid(p, 'effectLst')) } : null)); sh = sh ? sh.v : er?.[0] ? scope.shadow(kid(th.effects[er[0] - 1], 'effectLst'), er[1]) : null; d.line = ln; if (sh) d.shadow = sh; const soft = first((p) => deep(p, 'effectLst', 'softEdge')); if (soft) d.soft = num(soft, 'rad', 0) / E;
    if (pic) {
      const bf = kid(e, 'blipFill'), p = await scope.blip(bf, null, b.w, b.h, true); if (!p) { if (!fill && !ln) return null; d.fill = fill ?? { type: 'solid', color: '#d9dde3', alpha: 1 }; return this.make.shape(d); } if (deep(e.children[0], 'nvPr', 'videoFile') || deep(e.children[0], 'nvPr', 'audioFile') || deep(e.children[0], 'nvPr', 'wavAudioFile')) this.make.warn('Videos and sounds are not opened; their pictures are.');
      d.img = p.img; if (p.crop) d.crop = p.crop; if (d.open) { d.path = null; d.shape = 1; } if (fill) { d.fill = fill; } return this.make.shape(d);
    }
    d.fill = line ? null : fill ?? null; if (d.open && !d.closed && ['arc', 'bracketPair', 'bracePair', 'leftBracket', 'rightBracket', 'leftBrace', 'rightBrace'].includes(at(pg, 'prst')) && !d.fill) d.fill = null;
    // A see-through solid fill keeps its own strength; a picture fill was baked.
    const tx = kid(e, 'txBody'); if (tx) { const w = await this.words(tx, ctx, up, ph, st); if (w) { d.body = w.body; if (ph?.type === 'sldNum') d.name = 'Slide number'; if (w.warp) return this.warped(d, w); const own = place(kid(e, 'txXfrm')); if (own) { const k = z ?? [1, 1], t = { x: own.x * k[0], y: own.y * k[1], w: own.w * k[0], h: own.h * k[1], rot: own.rot + (b.rot ?? 0) }; if (!b.rot && !own.rot && !b.flipH && !b.flipV) { d.text = [Math.max(0, t.x - b.x), Math.max(0, t.y - b.y), Math.min(b.w, t.x - b.x + t.w), Math.min(b.h, t.y - b.y + t.h)]; if (!d.path && (d.shape ?? 1) === 1) { w.body.inset = [w.body.inset[0] + d.text[0], w.body.inset[1] + d.text[1], w.body.inset[2] + b.w - d.text[2], w.body.inset[3] + b.h - d.text[3]].map((v) => Math.max(0, v)); d.text = null; } } else { const s = this.make.shape({ ...d, body: null }), tx1 = this.make.shape({ ...t, body: w.body }); return s && tx1 ? group([s, tx1]) : s ?? tx1; } } } } return this.make.shape(d);
  }
  /** The words of a shape with everything they inherit. */
  async words(tx, ctx, up, ph, st) {
    if (![...tx.querySelectorAll('*')].some((x) => x.localName === 't' && x.textContent.trim())) return null;
    const { scope } = ctx, bodies = [kid(tx, 'bodyPr'), ...up.map((c) => deep(c.e, 'txBody', 'bodyPr'))].filter(Boolean), get = (n) => { for (const b of bodies) if (at(b, n) !== null) return at(b, n); return null; }, gn = (n, d) => { const v = parseFloat(get(n)); return Number.isFinite(v) ? v / E : d; };
    const fits = ['noAutofit', 'normAutofit', 'spAutoFit'], fit = bodies.map((b) => kids(b).find((k) => fits.includes(k.localName))).find(Boolean), scale = num(fit, 'fontScale', 1e5) / 1e5, less = num(fit, 'lnSpcReduction', 0) / 1e5;
    const ms = ctx.master?.xml, tys = kid(ms, 'txStyles'), kind = up.kind ?? HOLD[ph?.type] ?? ph?.type, styles = [this.defaults]; if (ph) styles.push(kid(tys, kind === 'title' ? 'titleStyle' : ['dt', 'ftr', 'sldNum'].includes(kind) ? 'otherStyle' : 'bodyStyle')); const n0 = styles.filter(Boolean).length; for (const c of [...up].reverse()) styles.push(deep(c.e, 'txBody', 'lstStyle'));
    const fr = kid(st, 'fontRef'), base = {}; if (fr) { const c = scope.color(fr), f = at(fr, 'idx') === 'major' ? '+mj-lt' : at(fr, 'idx') === 'minor' ? '+mn-lt' : null; base.run = { ...(c && { color: c.color }), ...(f && { font: scope.font(f) }) }; base.at = n0; }
    const paras = scope.body(tx, styles.filter(Boolean), { base, scale, less, slide: ctx.slide }), cols = parseInt(get('numCol') ?? '1', 10), v = get('vert'), warp = kids(bodies[0]).find((k) => k.localName === 'prstTxWarp'), wn = (at(warp, 'prst') ?? '').replace(/^text/, '');
    const body = { paras, inset: [gn('lIns', 7.2), gn('tIns', 3.6), gn('rIns', 7.2), gn('bIns', 3.6)], valign: { ctr: 'middle', b: 'bottom' }[get('anchor')] ?? 'top', wrap: get('wrap') !== 'none', auto: fit?.localName === 'spAutoFit', columns: cols > 1 ? cols : 1, gap: gn('spcCol', 0), vert: { vert: 90, eaVert: 90, wordArtVert: 90, vert270: 270, mongolianVert: 90 }[v] ?? 0 };
    if (yes(get('anchorCtr')) && body.wrap === false) for (const p of paras) if (p.align === 'left') p.align = 'center'; const hit = wn && wn !== 'NoShape' && wn !== 'Plain' ? WARP[wn] : wn === 'Plain' ? 136 : null; const r = { body, warp: hit, first: null }; if (hit) { const q = paras.flatMap((p) => p.runs).find((x) => x.t.trim()); r.first = { ...q }; r.fill = q.grad ? await scope.fill({ children: [q.grad] }) : { type: 'solid', color: q.color.slice(0, 7), alpha: 1 }; r.line = q.stroke ? await scope.line(q.stroke) : null; }
    for (const p of paras) for (const q of p.runs) { delete q.grad; delete q.stroke; } return r;
  }
  warped(d, w) {
    const q = w.first, i = w.body.inset, t = w.body.paras.map((p) => p.runs.map((r) => (r.caps ? r.t.toUpperCase() : r.t)).join('')).join('\n').trim(), under = d.fill || d.line ? this.make.shape({ ...d, body: null }) : null;
    const o = { id: uid(), type: 'wordart', rot: d.rot ?? 0, shape: w.warp, x: d.x + i[0], y: d.y + i[1], w: Math.max(4, d.w - i[0] - i[2]), h: Math.max(4, d.h - i[1] - i[3]), fill: w.fill ?? { type: 'solid', color: q.color, alpha: 1 }, line: w.line?.color ? { color: w.line.color, w: w.line.w ?? 0.75 } : null, wordArt: { text: t, font: q.font, bold: !!q.b, italic: !!q.i } };
    if (!under) return o; o.rot = 0; under.rot = 0; const g = { x: d.x, y: d.y, w: d.w, h: d.h }; for (const c of [under, o]) { c.x -= d.x; c.y -= d.y; } return { id: uid(), type: 'group', rot: d.rot ?? 0, ...g, children: [under, o] };
  }

  // ---- tables, charts, diagrams ----
  async frame(e, ctx, ph) {
    let b = place(kid(e, 'xfrm')); if (!b || (!b.w && !b.h)) for (const c of ph ? this.chain(ph, ctx.sheet) : []) { const q = place(deep(c.e, 'spPr', 'xfrm')); if (q) { b = q; break; } } if (!b) return null; if (ctx.zoom) { const [x, y] = ctx.zoom; b = { ...b, x: b.x * x, y: b.y * y, w: b.w * x, h: b.h * y }; }
    const data = deep(e, 'graphic', 'graphicData'); for (const g of real(kids(data))) {
      if (g.localName === 'tbl') return this.table(g, b, ctx);
      if (g.localName === 'chart') { const r = this.pack.rels(ctx.scope.part).get(rid(g, 'id')), x = r && this.pack.xml(r.path); if (!x) { this.make.warn('A chart could not be read.'); return null; } const ov = this.pack.find(r.path, 'themeOverride'), sc = new Scope({ ...ctx.scope, part: r.path, ...(ov && { theme: { ...ctx.scope.theme, colors: { ...ctx.scope.theme.colors, ...readTheme2(this.pack.xml(ov)) } } }) }); return drawChart(x, b, sc, this.make, { kids, kid, deep, at, num, yes, defaults: this.defaults }); }
      if (g.localName === 'relIds') return this.diagram(g, b, ctx);
      if (g.localName === 'oleObj') { const p = kid(g, 'pic'); if (p) { const o = await this.sp(p, { ...ctx, zoom: null }, null); if (o) { Object.assign(o, { x: b.x, y: b.y, w: b.w, h: b.h }); return o; } } const key = await this.oldPicture(at(g, 'spid'), ctx.scope.part); return key ? this.make.shape({ ...b, img: key }) : null; }
    }
    this.make.warn('Newer chart types and other embedded items are not opened.'); return null;
  }
  /** Older files keep the picture of an embedded thing in a separate drawing. */
  async oldPicture(spid, part) { const v = this.pack.find(part, 'vmlDrawing'), t = v && this.pack.bytes(v); if (!t || !spid) return null; const s = new TextDecoder().decode(t), i = s.indexOf(`"${spid}"`), m = i >= 0 && /<v:imagedata[^>]*o:relid="([^"]+)"/.exec(s.slice(i)), r = m && this.pack.rels(v).get(m[1]); return r ? this.make.picture(this.pack.bytes(r.path), r.path) : null; }
  async diagram(g, b, ctx) {
    const rels = this.pack.rels(ctx.scope.part), dm = rels.get(rid(g, 'dm')), x = dm && this.pack.xml(dm.path), ext = x && [...x.querySelectorAll('*')].find((q) => q.localName === 'dataModelExt'), r = rels.get(at(ext, 'relId')) ?? [...rels.values()].find((q) => q.type === 'diagramDrawing'), dr = r && this.pack.xml(r.path);
    if (!dr) return x ? this.plainDiagram(x, at(this.pack.xml(rels.get(rid(g, 'lo'))?.path), 'uniqueId') ?? '', b, ctx) : null;
    const scope = new Scope({ ...ctx.scope, part: r.path }), list = await this.children(kid(dr, 'spTree'), { ...ctx, scope, zoom: null, ids: null, groupFill: null }); return this.make.group(list, b, { x: 0, y: 0, w: b.w, h: b.h }, b);
  }
  /** A diagram whose file only says what it means, not how it looks: its words in boxes, arranged by kind. */
  plainDiagram(x, kind, b, ctx) {
    this.make.warn('A SmartArt drawing had no saved picture, so its boxes were arranged again.'); const { scope } = ctx, pts = new Map(kids(kid(x, 'ptLst'), 'pt').map((p) => [at(p, 'modelId'), p])), up = new Map(), real1 = (p) => !at(p, 'type') || ['node', 'asst', 'doc'].includes(at(p, 'type'));
    for (const c of kids(kid(x, 'cxnLst'), 'cxn')) if (!at(c, 'type') || at(c, 'type') === 'parOf') { const l = up.get(at(c, 'srcId')) ?? []; up.set(at(c, 'srcId'), l); l.push([num(c, 'srcOrd', 0), at(c, 'destId')]); } const tree = (id, seen = new Set()) => (seen.has(id) ? [] : (up.get(id) ?? []).sort((a, q) => a[0] - q[0]).map(([, d]) => ({ p: pts.get(d), kids: tree(d, new Set([...seen, id])) })).filter((n) => n.p && real1(n.p))), root = [...pts.values()].find((p) => at(p, 'type') === 'doc'), top = root ? tree(at(root, 'modelId')) : []; if (!top.length) return null;
    const out = [], W = b.w, H = b.h, words = (n) => kids(kid(n.p, 't'), 'p').map((p) => kids(p, 'r').map((r) => kid(r, 't')?.textContent ?? '').join('')).join('\n'), box = (n, q, depth, i, shape = 1, more = []) => { const lines = [words(n), ...more], long = Math.max(4, ...lines.join(' ').split(/\s/).map((w) => w.length)), size = Math.max(7, Math.min(32, (q.w / long) * 1.5, (q.h / Math.max(1, lines.length)) * 0.45)), o = this.make.shape({ ...q, shape, fill: { type: 'solid', color: '#' + scope.scheme('accent' + ((depth ? depth + i * 0 : 0) % 6 + 1)), alpha: 1 }, line: { color: '#ffffff', w: 1.5 }, body: { paras: lines.map((t, k) => ({ align: 'center', runs: [{ t, font: scope.theme.fonts.mn.lt || 'Calibri', size: Math.round(k ? size * 0.75 : size), color: '#ffffff' }] })), inset: [3, 3, 3, 3], valign: 'middle' } }); if (o) out.push(o); };
    const under = (n, d = 1) => n.kids.flatMap((k) => ['\u2022 ' + words(k), ...under(k, d + 1)]), N = top.length;
    if (/cycle|radial/i.test(kind)) { const all = N === 1 && top[0].kids.length ? top[0].kids : top, r = Math.min(W, H) / 2, s = Math.min(r * 0.8, (2 * Math.PI * r * 0.65) / all.length * 0.8); if (all !== top) box(top[0], { x: W / 2 - s / 2, y: H / 2 - s / 2, w: s, h: s }, 1, 0, 3); all.forEach((n, i) => { const a = ((i / all.length) * 2 - 0.5) * Math.PI; box(n, { x: W / 2 + (r - s / 2) * Math.cos(a) - s / 2, y: H / 2 + (r - s / 2) * Math.sin(a) - s / 2, w: s, h: s }, 0, i, 3, all === top ? under(n) : []); }); }
    else if (/hierarchy|orgchart/i.test(kind)) { const deepOf = (n) => 1 + Math.max(0, ...n.kids.map(deepOf)), wide = (n) => (n.kids.length ? n.kids.reduce((a, k) => a + wide(k), 0) : 1), D = Math.max(...top.map(deepOf)), total = top.reduce((a, n) => a + wide(n), 0), row = H / D, g = Math.min(6, W / total / 8); const lay = (l, x0, d) => { for (const n of l) { const w = (wide(n) / total) * W; box(n, { x: x0 + g / 2, y: d * row + g / 2, w: w - g, h: row - g }, d, 0); lay(n.kids, x0, d + 1); x0 += w; } }; lay(top, 0, 0); }
    else if (/vList|vertical|pyramid|funnel/i.test(kind) || H > W * 1.4) top.forEach((n, i) => box(n, { x: 0, y: (i * H) / N + 3, w: W, h: H / N - 6 }, 0, i, 1, under(n))); else { const h = Math.min(H, (W / N) * 1.1); top.forEach((n, i) => box(n, { x: (i * W) / N + 4, y: (H - h) / 2, w: W / N - 8, h }, 0, i, 1, under(n))); }
    return this.make.group(out, b, { x: 0, y: 0, w: W, h: H }, b);
  }
  async table(t, b, ctx) {
    const { scope } = ctx, pr = kid(t, 'tblPr'), cols = kids(kid(t, 'tblGrid'), 'gridCol').map((c) => num(c, 'w', 0) / E), rowsE = kids(t, 'tr'), rows = rowsE.map((r) => num(r, 'h', 0) / E), k = b.w && ctx.zoom ? ctx.zoom[0] : 1, id = kid(pr, 'tableStyleId')?.textContent.trim(), style = this.tableStyle(id), on = (n) => yes(at(pr, n)), R = rows.length, C = cols.length; if (!R || !C) return null;
    const parts = (r, c) => { const l = ['wholeTbl'], hr = on('firstRow') && !r, lr = on('lastRow') && r === R - 1, rr = r - (on('firstRow') ? 1 : 0), cc = c - (on('firstCol') ? 1 : 0); if (on('bandRow') && !hr && !lr) l.push(rr % 2 ? 'band2H' : 'band1H'); if (on('bandCol')) l.push(cc % 2 ? 'band2V' : 'band1V'); if (on('lastCol') && c === C - 1) l.push('lastCol'); if (on('firstCol') && !c) l.push('firstCol'); if (lr) l.push('lastRow'); if (hr) l.push('firstRow'); return l.map((n) => kid(style, n)).filter(Boolean); };
    const o = { id: uid(), type: 'table', rot: 0, shape: 1, fill: null, line: null, cols: cols.map((v) => v * k), rows: rows.map((v) => v * k), cells: [], x: b.x, y: b.y, w: b.w, h: b.h }, lines = [], bg = deep(style, 'tblBg'); if (bg) { const f = (await scope.fill(kid(bg, 'fill'), null, b.w, b.h)) ?? null; if (f?.type === 'solid') o.fill = f; }
    for (let r = 0; r < R; r++) { const tcs = kids(rowsE[r], 'tc'); for (let c = 0; c < tcs.length && c < C; c++) {
      const x = tcs[c]; if (yes(at(x, 'hMerge')) || yes(at(x, 'vMerge'))) continue; const rs = clamp(num(x, 'rowSpan', 1), 1, R - r), cs = clamp(num(x, 'gridSpan', 1), 1, C - c), tp = kid(x, 'tcPr'), ps = parts(r, c), run = {}; let fill = await scope.fill(tp, null, cols[c], rows[r]);
      for (const p of ps) { const q = kid(p, 'tcTxStyle'); if (!q) continue; const cl = scope.color(q); if (cl) run.color = cl.color; if (at(q, 'b') === 'on') run.b = true; if (at(q, 'i') === 'on') run.i = true; const fr = kid(q, 'fontRef'); if (fr) { run.font = scope.font(at(fr, 'idx') === 'major' ? '+mj-lt' : '+mn-lt'); const c2 = scope.color(fr); if (c2 && !cl) run.color = c2.color; } }
      if (fill === undefined) for (const p of ps) { const q = deep(p, 'tcStyle', 'fill'), rf = deep(p, 'tcStyle', 'fillRef'), v = q ? await scope.fill(q, null) : rf ? await this.inTheme(scope).fill({ children: [scope.theme.fills[num(rf, 'idx', 1) - 1]].filter(Boolean) }, scope.color(rf)) : undefined; if (v !== undefined) fill = v; }
      const side = async (own, names, edge) => { const a = kid(tp, own); let l; for (const p of ps) { const w = p.localName === 'wholeTbl', bd = deep(p, 'tcStyle', 'tcBdr'), q = kid(bd, w ? names[edge ? 0 : 1] : /^band/.test(p.localName) ? names[0] : /Row$/.test(p.localName) && (names[0] === 'left' || names[0] === 'right') ? names[edge ? 0 : 1] : /Col$/.test(p.localName) && (names[0] === 'top' || names[0] === 'bottom') ? names[edge ? 0 : 1] : names[0]); if (q) { const lr = kid(q, 'lnRef'); l = lr ? (num(lr, 'idx', 0) ? await scope.line(scope.theme.lines[num(lr, 'idx', 1) - 1], scope.color(lr), l) : null) : await scope.line(kid(q, 'ln'), null, l ?? undefined); } } if (a) l = await scope.line(a, null, l ?? undefined); return l?.color && l.alpha !== 0 ? { color: l.color, w: Math.max(0.25, l.w ?? 1) } : null; };
      const put = (v, r1, c1, r3, c3, l) => l && lines.push({ v, r: r1, c: c1, r2: r3, c2: c3, ...l });
      put(false, r, c, r, c + cs, await side('lnT', ['top', 'insideH'], !r)); put(false, r + rs, c, r + rs, c + cs, await side('lnB', ['bottom', 'insideH'], r + rs === R)); put(true, r, c, r + rs, c, await side('lnL', ['left', 'insideV'], !c)); put(true, r, c + cs, r + rs, c + cs, await side('lnR', ['right', 'insideV'], c + cs === C));
      const paras = scope.body(kid(x, 'txBody'), [this.defaults].filter(Boolean), { base: { run, at: 1 }, slide: ctx.slide }); for (const p of paras) for (const q of p.runs) { delete q.grad; delete q.stroke; } if (!paras.length) paras.push({ align: 'left', runs: [{ t: '', font: scope.theme.fonts.mn.lt || 'Calibri', size: 18, color: '#000000' }] });
      const pad = [num(tp, 'marL', 91440) / E, num(tp, 'marT', 45720) / E, num(tp, 'marR', 91440) / E, num(tp, 'marB', 45720) / E], va = { ctr: 'middle', b: 'bottom' }[at(tp, 'anchor')], cf = fill?.type === 'solid' ? fill : fill?.stops?.[fill.stops.length >> 1]; o.cells.push({ r, c, rs, cs, paras, ...(cf && cf.alpha > 0.02 && { fill: cf.alpha < 0.995 ? toHex(fromHex(cf.color.slice(1)).map((q) => q * cf.alpha + 255 * (1 - cf.alpha))) : cf.color }), pad, ...(va && { valign: va }) });
    } }
    growRows(o); o.w = o.cols.reduce((a, q) => a + q, 0); setTableLines(o, thick(lines)); return o;
  }
  tableStyle(id) {
    if (!id) return null; const list = kids(this.pack.xml('ppt/tableStyles.xml'), 'tblStyle'), hit = list.find((s) => at(s, 'styleId') === id); if (hit) return hit;
    // PowerPoint knows its own styles without the file spelling them out. The usual one is made here; the others get a plain grid.
    const n = { '{5C22544A-7EE6-4342-B048-85BDC9FD1C3A}': 'accent1', '{21E4AEA4-8DFA-4A89-87EB-49C32662AFE0}': 'accent2', '{F5AB1C69-6EDB-4FF4-983F-18BD219EF322}': 'accent3', '{00A15C55-8517-42AA-B614-E9B94910E393}': 'accent4', '{7DF18680-E054-41AD-8BC1-D1AEF772440D}': 'accent5', '{93296810-A885-4BE3-A3E7-6D5BEEA58F35}': 'accent6', '{073A0DAA-6AF3-43AB-8588-CEC1D06C72B9}': 'dk1' }[id], ln = (c, w) => `<a:ln w="${w}"><a:solidFill><a:schemeClr val="${c}"/></a:solidFill></a:ln>`, bd = (c, w = 12700) => ['left', 'right', 'top', 'bottom', 'insideH', 'insideV'].map((s) => `<a:${s}>${ln(c, w)}</a:${s}>`).join(''), fl = (c, t) => `<a:fill><a:solidFill><a:schemeClr val="${c}">${t ? `<a:tint val="${t}"/>` : ''}</a:schemeClr></a:solidFill></a:fill>`;
    const strong = (tag, edge) => `<a:${tag}><a:tcTxStyle b="on"><a:schemeClr val="lt1"/></a:tcTxStyle><a:tcStyle><a:tcBdr>${edge ? `<a:${edge}>${ln('lt1', 38100)}</a:${edge}>` : ''}</a:tcBdr>${fl(n)}</a:tcStyle></a:${tag}>`;
    const xml = n ? `<a:wholeTbl><a:tcTxStyle><a:schemeClr val="dk1"/></a:tcTxStyle><a:tcStyle><a:tcBdr>${bd('lt1')}</a:tcBdr>${fl(n, 20000)}</a:tcStyle></a:wholeTbl><a:band1H><a:tcStyle><a:tcBdr/>${fl(n, 40000)}</a:tcStyle></a:band1H><a:band1V><a:tcStyle><a:tcBdr/>${fl(n, 40000)}</a:tcStyle></a:band1V>${strong('lastCol')}${strong('firstCol')}${strong('lastRow', 'top')}${strong('firstRow', 'bottom')}` : id === '{2D5ABB26-0587-4C30-8999-92F81FD0307C}' ? '' : `<a:wholeTbl><a:tcStyle><a:tcBdr>${bd('tx1')}</a:tcBdr></a:tcStyle></a:wholeTbl>`;
    return new DOMParser().parseFromString(`<a:tblStyle xmlns:a="x">${xml}</a:tblStyle>`, 'application/xml').documentElement;
  }

  // ---- the show ----
  change(x, page) {
    let t = null; for (const e of real(kids(x))) if (e.localName === 'transition') t = e; if (!t) return; const k = kids(t).find((c) => !['sndAc', 'extLst'].includes(c.localName)), dur = [...t.attributes].find((a) => a.localName === 'dur')?.value, tm = num(t, 'advTm'); let n = k?.localName; if (n === 'prstTrans') n = at(k, 'prst'); const type = n ? CHANGE[n] ?? 'fade' : 'none';
    if (type !== 'none') page.trans = { type, ms: clamp(dur ? parseInt(dur, 10) : { fast: 500, med: 750, slow: 1000 }[at(t, 'spd') ?? 'fast'], 100, 5000) }; if (tm !== undefined) page.auto = Math.round(tm / 100) / 10 || 0.1;
  }
  motion(x, ids, page) {
    const all = [...(kid(x, 'timing')?.querySelectorAll('*') ?? [])].filter((e) => e.localName === 'cTn' && at(e, 'presetClass')); let n = 0; const top = new Set(page.objects);
    for (const e of all) {
      if (at(e, 'presetClass') !== 'entr') { if (at(e, 'presetClass') !== 'mediacall') this.make.warn('Exit, emphasis and path animations are left out; entrances are kept.'); continue; } const all2 = [...e.querySelectorAll('*')], tg = all2.find((q) => q.localName === 'spTgt'), o = tg && ids.get(at(tg, 'spid')); if (!o || !top.has(o) || o.anim) continue;
      const id = num(e, 'presetID', 10), [type, fixed] = EFFECT[id] ?? ['fade'], ms = fixed ?? Math.max(0, ...all2.filter((q) => q.localName === 'cTn').map((q) => num(q, 'dur', 0)).filter((q) => q > 1)); o.anim = { type, on: at(e, 'nodeType') === 'clickEffect' ? 'click' : 'after', ms: clamp(ms || 500, 100, 5000), n: ++n };
    }
  }
}
const readTheme2 = (x) => { const c = {}, s = kid(x, 'clrScheme') ?? x?.querySelector('clrScheme'); for (const e of kids(s)) c[e.localName] = (at(e.children[0], 'lastClr') ?? at(e.children[0], 'val') ?? '000000').toLowerCase(); return c; };
/** Where two cells give the same edge different lines, the one said later by a heavier line wins. */
const thick = (l) => { const m = new Map(); for (const x of l) for (let i = x.v ? x.r : x.c, e = x.v ? x.r2 : x.c2; i < e; i++) { const k = `${x.v}|${x.v ? x.c : x.r}|${i}`, was = m.get(k); if (!was || x.w >= was.w) m.set(k, x.v ? { ...x, r: i, r2: i + 1 } : { ...x, c: i, c2: i + 1 }); } return [...m.values()]; };
export function place(x) { const o = kid(x, 'off'), e = kid(x, 'ext'); if (!o || !e) return null; return { x: num(o, 'x', 0) / E, y: num(o, 'y', 0) / E, w: Math.abs(num(e, 'cx', 0)) / E, h: Math.abs(num(e, 'cy', 0)) / E, rot: num(x, 'rot', 0) / 6e4, flipH: yes(at(x, 'flipH')), flipV: yes(at(x, 'flipV')) }; }
const notesText = (x) => { for (const sp of kids(deep(x, 'cSld', 'spTree'), 'sp')) if (PH(sp)?.type === 'body') return kids(kid(sp, 'txBody'), 'p').map((p) => kids(p).map((r) => (r.localName === 'br' ? '\n' : kid(r, 't')?.textContent ?? '')).join('')).join('\n').trim(); return ''; };

export const isPptx = (files) => Object.keys(files).some((n) => /^ppt\/presentation\.xml$/i.test(n)) || Object.keys(files).some((n) => /^ppt\/slides\//i.test(n));
export async function importPptx(u8, title = 'PowerPoint slideshow', { files = null, progress } = {}) {
  const pack = new Pack(files ?? (await unzip(u8))), main = pack.find('', 'officeDocument') ?? [...pack.rels('').values()].find((r) => r.type === 'officeDocument')?.path ?? 'ppt/presentation.xml', pres = pack.xml(main); if (!pres) throw new Error('This PowerPoint file is damaged: its slides are missing.');
  const sz = kid(pres, 'sldSz'), w = num(sz, 'cx', 9144000) / E, h = num(sz, 'cy', 6858000) / E, doc = newDoc({ w, h, slides: true, title }), make = new Maker(doc), rd = new Reader(pack, make); doc.pages = []; rd.defaults = kid(pres, 'defaultTextStyle');
  const links = pack.rels(main), parts = kids(kid(pres, 'sldIdLst'), 'sldId').map((s) => links.get(rid(s, 'id'))?.path).filter(Boolean), masters = new Map(); let n = 0; const first = num(pres, 'firstSlideNum', 1);
  for (const part of parts) {
    progress?.(n, parts.length); const xml = pack.xml(part); if (!xml) { n++; continue; } const lp = pack.find(part, 'slideLayout'), mp = lp && pack.find(lp, 'slideMaster'), master = mp && rd.sheet(mp, null), layout = lp && rd.sheet(lp, master), sheet = rd.sheet(part, layout ?? { scope: new Scope({ pack, make, part, theme: readTheme(null), map: {} }), holds: [] });
    const own = await rd.background(sheet, w, h), page = newPage(), show = at(xml, 'showMasterSp') !== '0' && at(xml, 'showMasterSp') !== 'false', key = lp + (show ? '' : ' bare');
    if (layout && !masters.has(key)) {
      const bg = (await rd.background(layout, w, h)) ?? (master && (await rd.background(master, w, h))) ?? null, ctx = (s) => ({ scope: s.scope, sheet: s.up, master, background: true, bg, ids: null }), ms = at(layout.xml, 'showMasterSp') !== '0' && at(layout.xml, 'showMasterSp') !== 'false', tree = (s) => deep(s.xml, 'cSld', 'spTree');
      const m = { ...newPage(), bg, objects: show ? [...(master && ms ? await rd.children(tree(master), ctx(master)) : []), ...(await rd.children(tree(layout), ctx(layout)))] : [], name: (at(kid(layout.xml, 'cSld'), 'name') ?? 'Layout') + (show ? '' : ' (empty)') }; masters.set(key, m); if (m.bg || m.objects.length) doc.masters.push(m);
    }
    const m = masters.get(key); if (m && doc.masters.includes(m)) page.master = m.id; if (own !== undefined) page.bg = own ?? { type: 'solid', color: '#ffffff', alpha: 1 }; const ids = new Map(); page.objects = await rd.children(deep(xml, 'cSld', 'spTree'), { scope: sheet.scope, sheet: layout, master, ids, bg: page.bg ?? m?.bg, slide: first + n });
    if (at(xml, 'show') === '0' || at(xml, 'show') === 'false') page.skip = true; const np = pack.find(part, 'notesSlide'), nt = np && notesText(pack.xml(np)); if (nt) page.notes = nt; rd.change(xml, page); rd.motion(xml, ids, page); doc.pages.push(page); n++;
  }
  if (!doc.pages.length) doc.pages.push(newPage()); const pp = pack.xml(pack.find(main, 'presProps')); if (yes(at(kid(pp, 'showPr'), 'loop'))) doc.loop = true;
  const m0 = links && [...links.values()].find((r) => r.type === 'slideMaster'), th = m0 && rd.sheet(m0.path, null)?.scope.theme; if (th) doc.palette = [...new Set(['dk1', 'lt1', 'dk2', 'lt2', 'accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6'].map((k) => '#' + th.colors[k]))]; if ([...pack.names.keys()].some((x) => /vbaproject/.test(x))) make.warn('Macros are not opened.');
  tidy(doc); doc.warnings = [...make.warnings]; return { doc };
}
/** Drops pictures and stories that nothing uses in the end. */
export function tidy(doc) {
  const used = new Set(), st = new Set(), see = (l) => { for (const o of l) { if (o.img) used.add(o.img); if (o.fill?.img) used.add(o.fill.img); if (o.story) st.add(o.story); if (o.children) see(o.children); } }; for (const p of [...doc.masters, ...doc.pages]) { if (p.bg?.img) used.add(p.bg.img); see(p.objects); }
  for (const k of Object.keys(doc.images)) if (!used.has(k)) delete doc.images[k]; for (const k of Object.keys(doc.stories)) if (!st.has(k)) delete doc.stories[k];
}
