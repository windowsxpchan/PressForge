/* Brings two versions of a design together, given the version both started from. Where both changed the very same thing, `mine` wins;
 * the other side then receives it, so everyone ends up with the same design. SPDX-License-Identifier: AGPL-3.0-only */
const same = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);
const plain = (v) => v && typeof v === 'object' && !Array.isArray(v), named = (l) => Array.isArray(l) && l.every((x) => plain(x) && typeof x.id === 'string');
/** Belongs together, so it is taken from one side as a whole. */
const WHOLE = new Set(['fill', 'line', 'shadow', 'bg', 'crop', 'grid', 'wordArt', 'custom', 'pub', 'sides', 'glow']);
function value(b, m, t, key) {
  if (same(m, b)) return t; if (same(t, b) || same(m, t)) return m;
  if (named(m) && named(t)) return things(named(b) ? b : [], m, t);
  if (key === 'paras' && Array.isArray(b) && Array.isArray(m) && Array.isArray(t)) return stretch(b, m, t);
  if (plain(m) && plain(t) && plain(b) && !WHOLE.has(key)) return keys(b, m, t); return m;
}
function keys(b, m, t) { const out = {}; for (const k of new Set([...Object.keys(m), ...Object.keys(t)])) { const v = value(b[k], m[k], t[k], k); if (v !== undefined) out[k] = v; } return out; }
/** Lists of things with an id: pages, objects, masters. */
function things(b, m, t) {
  const B = new Map(b.map((x) => [x.id, x])), M = new Map(m.map((x) => [x.id, x])), T = new Map(t.map((x) => [x.id, x])), keep = new Map();
  // Something deleted on one side stays only if the other side changed it meanwhile.
  for (const id of new Set([...M.keys(), ...T.keys()])) { const x = B.get(id), a = M.get(id), c = T.get(id); if (a && c) keep.set(id, x ? value(x, a, c) : a); else if (!x || !same(a ?? c, x)) keep.set(id, a ?? c); }
  const order = (l) => l.map((x) => x.id).filter((id) => B.has(id) && M.has(id) && T.has(id)).join(), [first, other] = order(m) === order(b) ? [t, m] : [m, t], ids = first.map((x) => x.id).filter((id) => keep.has(id));
  // What only the other side has goes behind the neighbour it has there.
  other.forEach((x, i) => { if (!keep.has(x.id) || ids.includes(x.id)) return; let at = -1; for (let j = i - 1; j >= 0 && at < 0; j--) at = ids.indexOf(other[j].id); ids.splice(at + 1, 0, x.id); });
  return ids.map((id) => keep.get(id));
}
/** Paragraphs: changes in different places are both kept. */
function stretch(b, m, t) {
  const J = (l) => l.map((x) => JSON.stringify(x)), sb = J(b), span = (s) => { let i = 0, e = 0; while (i < s.length && i < sb.length && s[i] === sb[i]) i++; while (e < s.length - i && e < sb.length - i && s[s.length - 1 - e] === sb[sb.length - 1 - e]) e++; return [i, sb.length - e]; };
  const [mi, me] = span(J(m)), [ti, te] = span(J(t)), part = (l, i, e) => l.slice(i, l.length - (b.length - e));
  if (me <= ti && !(mi === ti && me === te)) return [...b.slice(0, mi), ...part(m, mi, me), ...b.slice(me, ti), ...part(t, ti, te), ...b.slice(te)]; if (te <= mi && !(mi === ti && me === te)) return [...b.slice(0, ti), ...part(t, ti, te), ...b.slice(te, mi), ...part(m, mi, me), ...b.slice(me)]; return m;
}
export function merge(base, mine, theirs) {
  const { stories: sb = {}, ...b } = base, { stories: sm = {}, ...m } = mine, { stories: st = {}, ...t } = theirs, out = keys(b, m, t); if (!out.pages?.length) out.pages = m.pages;
  // A text is there exactly as long as something on a page shows it.
  out.stories = {}; const see = (l) => { for (const o of l) { const s = o.story; if (s && !out.stories[s]) out.stories[s] = sm[s] && st[s] ? (sb[s] ? value(sb[s], sm[s], st[s]) : sm[s]) : sm[s] ?? st[s] ?? sb[s]; if (o.children) see(o.children); } }; for (const p of [...out.pages, ...(out.masters ?? [])]) see(p.objects); return out;
}
