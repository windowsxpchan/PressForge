/* A thousand designs for each profession, made from its own wording, the layouts in work/ and colour themes. Lists are put together
 * when they are asked for, so tens of thousands of designs cost nothing until then. SPDX-License-Identifier: AGPL-3.0-only */
import { THEMES, WORK_THEMES, icon } from './template-art.js';
import './work/art.js';
import { FORMS } from './work/forms.js';
import { ADS } from './work/ads.js';
import a from './work/people1.js';
import b from './work/people2.js';
import c from './work/people3.js';

const KINDS = [...ADS, ...FORMS], EACH = KINDS.reduce((n, k) => n + k[2], 0), CALM = THEMES.filter((t) => t.mood && !/Script|Print|Comic|Gabriola/.test(t.hf));
export const WORK = [...a, ...b, ...c].sort((x, y) => x.group.localeCompare(y.group)), WORK_TOTAL = WORK.length * EACH, WORK_EACH = EACH, WORK_KINDS = KINDS.map((k) => k[0]);
const byGroup = new Map(WORK.map((p) => [p.group, p])), made = new Map(), themes = new Map();
export const isWork = (g) => byGroup.has(g);
/** The colour themes that suit a profession (its own list, or those of its moods), starting at a different one for each. */
function themesOf(p) { let l = themes.get(p); if (!l && p.themes) themes.set(p, (l = p.themes.map((n) => [...THEMES, ...WORK_THEMES].find((t) => t.name === n)))); if (!l) { const fit = (t) => [...p.moods].some((m) => t.mood.includes(m)); l = [...WORK_THEMES.filter((t) => fit(t) || t.mood.includes('c')), ...CALM.filter(fit)]; while (l.length % 7 === 0 || l.length % 2 === 0) l.pop(); themes.set(p, l); } return l; }
/** A number that stays with a profession when others are added, so a favourite keeps its look. */
const seed = (p) => [...p.id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 997, 7);
class Design {
  constructor(p, k, i) { this.p = p; this.k = k; this.i = i; this.group = p.group; this.kind = k[0]; this.size = k[1]; this.pages = k[5] ?? 1; }
  get theme() { const l = themesOf(this.p), n = seed(this.p) * 5 + KINDS.indexOf(this.k) * 3; return l[(this.i * 7 + n + Math.floor(this.i / l.length)) % l.length]; }
  get look() { const l = Object.keys(this.k[3]); return l[(this.i + seed(this.p)) % l.length]; }
  get name() { return `${this.kind} ${this.i + 1}, ${this.p.group}`; }
  get words() { const t = this.theme; return `${this.p.group} ${this.p.words} ${this.kind} ${this.look} ${t.name} ${t.words} ${t.dark ? 'dark' : 'light'} work business trade profession`.toLowerCase(); }
  make = (k, page = 0) => this.k[3][this.look](k, this.k[4](this.p, this.i), this.theme, page);
}
/** All designs of one profession, kind by kind. */
export function workList(group) { let l = made.get(group); if (!l) { const p = byGroup.get(group); if (!p) return []; l = KINDS.flatMap((k) => Array.from({ length: k[2] }, (_, i) => new Design(p, k, i))); made.set(group, l); if (made.size > 6) made.delete(made.keys().next().value); } return l; }
/** Designs that match every word. The first ones of each kind come first, so a search shows variety. */
export function findWork(w, hit) {
  const out = [], common = KINDS.map((k) => `${k[0]} ${Object.keys(k[3]).join(' ')}`).join(' ') + [...WORK_THEMES, ...CALM].map((t) => ` ${t.name} ${t.words}`).join('') + ' dark light work business trade profession';
  for (const p of WORK) { const all = { words: `${p.group} ${p.words} ${common}`.toLowerCase() }; if (w.every((x) => hit(all, x))) for (const d of workList(p.group)) if (w.every((x) => hit(d, x))) out.push(d); }
  const own = (d) => w.some((x) => hit({ words: `${d.p.group} ${d.p.words}`.toLowerCase() }, x)); const mine = new Map(WORK.map((p) => [p, own({ p })])); return out.sort((x, y) => mine.get(y.p) - mine.get(x.p) || x.i - y.i);
}
/** The sign of a profession, drawn on a round ground. */
export const sign = (p, n = 0) => ({ size: [100, 100], pages: 1, make: (k) => { const t = WORK_THEMES[(n * 5 + 2) % WORK_THEMES.length]; k.r(t.a, 0, 0, 1, 1); icon(k, p.icon, 0.5, 0.5, 0.62, t.onA, t.b, t.s); return t.a; } });
