/* Checks for the profession templates. SPDX-License-Identifier: AGPL-3.0-only */
import { WORK, WORK_EACH, WORK_KINDS, workList, isWork, sign } from '../app/js/template-work.js';
import { TOTAL, TEMPLATES, search, inGroup, buildPages, buildTemplate } from '../app/js/templates.js';
import { ICONS } from '../app/js/template-art.js';
import { newDoc } from '../app/js/model.js';

const LIMIT = { firms: [24], roles: [24], services: [20, 40], heads: [34, 62, 22], offers: [26, 46], prices: [24, 10], steps: [14, 40], points: [26], tips: [24, 56], faqs: [38, 78], quotes: [72, 22], notices: [24, 36], jobs: [22, 40], events: [26, 42], awards: [24, 48], form: [22] };
const LEAST = { firms: 6, roles: 8, services: 12, heads: 24, offers: 8, prices: 10, steps: 4, points: 10, tips: 10, faqs: 6, quotes: 8, notices: 8, jobs: 6, events: 6, awards: 4, form: 10 };
export default (T, { eq, ok }) => {
  T('professions: a thousand designs each', () => {
    ok(WORK.length >= 50, `${WORK.length} professions`); eq(WORK_EACH, 1000); eq(TOTAL, TEMPLATES.length + WORK.length * 1000); eq(new Set(WORK.map((p) => p.id)).size, WORK.length); eq(new Set(WORK.map((p) => p.group)).size, WORK.length); eq(new Set(WORK_KINDS).size, WORK_KINDS.length);
    for (const p of WORK) { const l = workList(p.group); eq(l.length, 1000, p.id); eq(new Set(l.map((t) => t.name)).size, 1000, p.id); }
  });
  T('professions: no two designs are the same', () => { for (const p of WORK) { const l = workList(p.group), seen = new Set(l.map((t) => `${t.kind}|${t.look}|${t.theme.name}|${JSON.stringify(t.k[4](p, t.i))}`)); eq(seen.size, 1000, p.id); } });
  T('professions: wording is complete and short enough', () => {
    const bad = []; for (const p of WORK) { if (p.group.length > 24 || p.about.length > 60 || p.words.split(' ').length < 12) bad.push(`${p.id} name`); for (const n of new Set([p.icon, ...p.icons])) if (!ICONS[n]) bad.push(`${p.id} picture ${n}`); if (p.themes && (p.themes.length % 7 === 0 || p.themes.length % 2 === 0 || workList(p.group).some((t) => !t.theme))) bad.push(`${p.id} themes`); for (const [k, m] of Object.entries(LIMIT)) { if ((p[k]?.length ?? 0) < LEAST[k]) bad.push(`${p.id} ${k} ${p[k]?.length}`); if (new Set(p[k]).size !== p[k]?.length) bad.push(`${p.id} ${k} repeats`); for (const s of p[k] ?? []) { const q = s.split('|'); if (q.length !== m.length || q.some((x, i) => !x || x.length > m[i]) || /[\u2014"]|!!|guarantee/i.test(s)) bad.push(`${p.id} ${k}: ${s}`); } } } eq(bad.slice(0, 12).join('\n'), '');
  });
  T('professions: every kind of design builds', () => { for (const [n, p] of WORK.entries()) { const l = workList(p.group); for (const kind of WORK_KINDS.filter((_, i) => i % 7 === n % 7)) { const own = l.filter((t) => t.kind === kind), t = own[(n * 5 + 1) % own.length], d = newDoc({ w: t.size[0], h: t.size[1] }), pages = buildPages(t, d, ...t.size); eq(pages.length, t.pages, t.name); ok(pages.every((g) => g.objects.length > 1), t.name); } ok(buildTemplate(sign(p, n), newDoc({ w: 100, h: 100 }), 100, 100).objects.length > 0); } });
  T('professions: the README gives the right counts', async () => {
    const r = await fetch(new URL('../README.md', import.meta.url)).then((x) => x.text()), n = (v) => v.toLocaleString('en-US');
    for (const s of [`each of ${WORK.length} professions.**`, `That makes ${n(WORK.length * 1000)}, for`, `**${n(TOTAL)} templates`, `${n(WORK.length * 1000)} are made for professions`, `and ${n(TEMPLATES.length)} are for everything else`, `for each of ${WORK.length} professions]`, `${n(WORK.length * 1000)} profession designs`]) ok(r.includes(s), `README without: ${s}`);
  });
  T('website: the page and its lists give the right counts', async () => {
    const at = (p) => new URL('../docs/' + p, import.meta.url), n = (v) => v.toLocaleString('en-US'), page = await fetch(at('index.html')).then((x) => x.text()), data = (await import(at('site/data.js').href)).default;
    for (const s of [`from ${n(TOTAL)} templates`, `each of ${WORK.length} professions`, `${inGroup('Slideshows').length} slideshow templates`]) ok(page.includes(s), `website without: ${s}`);
    const clips = [...page.matchAll(/data-clip="(\w+)"/g)].map((m) => m[1]); ok(clips.length >= 10, 'clips'); await Promise.all(clips.flatMap((c) => ['mp4', 'webp'].map(async (e) => { let b = null; try { b = await fetch(at(`site/v/${c}.${e}`)).then((x) => x.arrayBuffer()); } catch { /* reported below */ } ok(b?.byteLength > 5000, `no clip ${c}.${e}`); })));
    eq(data.total, TOTAL); eq(data.work.map((w) => w[1]).join(), WORK.map((w) => w.group).sort((a, b) => a.localeCompare(b)).join());
  });
  T('professions: search finds them quickly', () => {
    const t = performance.now(); ok(search('plumber invoice').length >= 10); ok(search('barber price list').length >= 10); ok(search('hairdresser').some((x) => x.group === 'Hairdressers')); ok(search('beautician voucher').length >= 10); ok(search('witchcraft').length >= 1000); ok(search('tarot').some((x) => x.group === 'Witchcraft')); eq(search('zzqx').length, 0); eq(search(' ').length, 0); ok(performance.now() - t < 1500, `${Math.round(performance.now() - t)} ms`);
    ok(isWork(WORK[0].group)); eq(inGroup(WORK[0].group).length, 1000); ok(inGroup('Flyers').length > 100);
  });
};
