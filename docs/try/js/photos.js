/* Free photos from open libraries, added as JPEG with their maker and licence. SPDX-License-Identifier: AGPL-3.0-only */
import { web } from './web.js';
import { h, toast } from './dom.js';

const text = (html) => new DOMParser().parseFromString(html ?? '', 'text/html').body.textContent.trim().replace(/\s+/g, ' ').slice(0, 120), cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const fail = (m, code) => Object.assign(new Error(m), { code });
async function get(u, signal, headers) { const r = await fetch(u, { signal, headers, credentials: 'omit', referrerPolicy: 'no-referrer' }); if (r.status === 429) throw fail('This library\u2019s free searches are used up for now. Try another one, or come back later.', 'spent'); if (r.status === 401 || r.status === 403) throw fail('This library refused the request.', 'refused'); if (!r.ok) throw new Error('This library did not answer. Try again, or try another one.'); return r.json(); }
const plain = (q) => q.toLowerCase().replace(/\b(photos?|photographs?|jpe?g|pictures?|images?|free|stock)\b/g, ' ').replace(/\s+/g, ' ').trim() || q.trim().toLowerCase();
const one = (q) => q.replace(/(..)ies$/, '$1y').replace(/(ch|sh|ss|x)es$/, '$1').replace(/([^s])s$/, '$1'), many = (q) => (/s$/.test(q) ? q : q.replace(/([^aeiou])y$/, '$1ie').replace(/(ch|sh|ss|x)$/, '$1e') + 's');

// ---- Openverse: about ten searches a day for each connection, so answers are kept for a day ------------
const KEEP = 'pf-photo-finds', kept = () => { try { return JSON.parse(localStorage.getItem(KEEP)) ?? []; } catch { return []; } };
async function openverse(q, page, signal, more) {
  const id = JSON.stringify([q, page, more]), old = kept().filter((x) => Date.now() - x.t < 864e5), hit = old.find((x) => x.id === id); if (hit) return hit.r;
  const j = await get('https://api.openverse.org/v1/images/?' + new URLSearchParams({ q, page_size: '20', page: String(page), ...more }), signal);
  const r = { more: page < j.page_count, list: j.results.map((p) => { const big = p.thumbnail + '?full_size=true', snap = p.source === 'stocksnap'; return { title: p.title || 'Photo', thumb: p.thumbnail, files: snap ? [big, p.thumbnail] : [p.url, big, p.thumbnail], creator: p.creator || 'Unknown', license: (p.license === 'cc0' ? 'CC0' : p.license === 'pdm' ? 'Public domain' : 'CC ' + p.license.toUpperCase()) + (p.license_version && p.license !== 'pdm' ? ' ' + p.license_version : ''), licenseUrl: p.license_url, source: p.foreign_landing_url }; }) };
  try { localStorage.setItem(KEEP, JSON.stringify([{ id, t: Date.now(), r }, ...old].slice(0, 30))); } catch { /* not kept */ } return r;
}

// ---- Wikimedia Commons, by topic -----------------------------------------------------------------------
const WIKI = 'https://commons.wikimedia.org/w/api.php?', wiki = (p) => new URLSearchParams({ format: 'json', formatversion: '2', origin: '*', action: 'query', ...p });
let topic = { q: null };
/** The topics that hold photos for some words, those picked by photographers first. */
async function topicsFor(q, signal) {
  const w = plain(q), forms = [...new Set([many(w), w, one(w)])], names = (l) => [...l.flatMap((f) => [`Featured pictures of ${f}`, `Quality images of ${f}`]), ...l.map(cap)];
  const real = async (l) => { const j = await get(WIKI + wiki({ titles: l.slice(0, 50).map((n) => 'Category:' + n).join('|'), prop: 'categoryinfo' }), signal), files = new Map((j.query?.pages ?? []).map((p) => [p.title.slice(9), p.categoryinfo?.files ?? 0])); return l.filter((n) => files.get(n) > 0).map((n) => ({ n, size: files.get(n) })); };
  let l = await real(names(forms)); if (l.reduce((n, x) => n + x.size, 0) < 30) try { const j = await get('https://en.wikipedia.org/w/api.php?' + wiki({ list: 'search', srsearch: w, srlimit: '6' }), signal), t = (j.query?.search ?? []).map((x) => x.title.replace(/ \(.*/, '')); l = [...l, ...(await real(names([...new Set(t.flatMap((x) => [many(x.toLowerCase()), x.toLowerCase()]))]).filter((n) => !l.some((x) => x.n === n))))]; } catch (e) { if (e.name === 'AbortError') throw e; }
  // "Old bridge" has no topic of its own, but bridges do.
  if (!l.length && w.includes(' ')) return topicsFor(w.split(' ').at(-1), signal); return l.map((x) => x.n);
}
async function commons(q, page, signal) {
  if (topic.q !== q || page === 1) topic = { q, left: (await topicsFor(q, signal)).map((n) => ({ n })), seen: new Set() }; const list = [], mine = topic;
  while (mine.left.length && list.length < 18) {
    const c = mine.left[0], j = await get(WIKI + wiki({ generator: 'categorymembers', gcmtitle: 'Category:' + c.n, gcmtype: 'file', gcmlimit: '40', gcmsort: 'timestamp', gcmdir: 'desc', ...(c.at && { gcmcontinue: c.at }), prop: 'imageinfo', iiprop: 'url|mime|size|extmetadata', iiurlwidth: '330', iiextmetadatafilter: 'LicenseShortName|LicenseUrl|Artist' }), signal);
    for (const x of j.query?.pages ?? []) { const i = x.imageinfo?.[0]; if (!i?.thumburl || !/jpeg|webp/.test(i.mime) || Math.max(i.width, i.height) < 1000 || mine.seen.has(x.title)) continue; mine.seen.add(x.title); const m = i.extmetadata ?? {}, at = (w) => i.thumburl.replace(/\/\d+px-/, `/${w}px-`), tall = i.height > i.width; list.push({ title: x.title.replace(/^File:|\.\w+$/g, ''), thumb: i.thumburl, files: [...(i.width > 1920 && !tall ? [at(1920)] : []), ...(i.width > 1280 ? [at(1280)] : []), at(960), i.thumburl], creator: text(m.Artist?.value) || 'Unknown', license: m.LicenseShortName?.value ?? 'See source', licenseUrl: m.LicenseUrl?.value, source: i.descriptionurl }); }
    c.at = j.continue?.gcmcontinue; if (!c.at) mine.left.shift();
  }
  return { list, more: mine.left.length > 0 };
}

// ---- Pexels, with the person's own free key --------------------------------------------------------------
const desk = window.pressforgeDesktop; let key = null;
const savedKey = async () => (key ??= (await desk?.photoKey?.().catch(() => '')) || '');
async function keepKey(k) { key = k; await desk?.photoKey?.(k); }
function askKey(again) {
  const i = h('input', { type: 'password', placeholder: 'Your Pexels key', 'aria-label': 'Your Pexels key', autocomplete: 'off', spellcheck: 'false', onkeydown: (e) => { if (e.key === 'Enter') use(); } }), use = async () => { const k = i.value.trim(); if (!/^[\w-]{20,100}$/.test(k)) return toast('That does not look like a Pexels key.'); await keepKey(k); again(); };
  return h('div', { class: 'stack phkey' }, h('p', { class: 'note' }, 'Pexels has millions of photos. It gives everyone a free key of their own: make an account there, copy the key and paste it here. It stays on this computer.'), h('a', { class: 'plain wide', href: 'https://www.pexels.com/api/', target: '_blank', rel: 'noopener' }, 'Get a free key'), h('div', { class: 'linkrow' }, i, h('button', { type: 'button', class: 'primary', onclick: use }, 'Use')));
}

const link = (href, t) => h('a', { href, target: '_blank', rel: 'noopener' }, t);
export const PHOTOS = {
  best: { name: 'Best match', by: () => ['Photos from Wikimedia Commons, and found with ', link('https://openverse.org', 'Openverse'), '.'], async search(q, page, signal) {
    const quiet = (e) => { if (e.name === 'AbortError') throw e; return { list: [], more: false, e }; }, [a, b] = await Promise.all([page === 1 ? openverse(plain(q), 1, signal, { source: 'stocksnap' }).catch(quiet) : { list: [], more: false }, commons(q, page, signal).catch(quiet)]);
    if (a.e && b.e) throw b.e; const x = [...a.list], y = [...b.list], list = []; while (x.length || y.length) list.push(...x.splice(0, 2), ...y.splice(0, 2)); return { list, more: b.more };
  } },
  snap: { name: 'StockSnap: 10 searches a day', by: () => ['StockSnap photos, found with ', link('https://openverse.org', 'Openverse'), '. Free to use without naming anyone.'], search: (q, page, signal) => openverse(plain(q), page, signal, { source: 'stocksnap' }) },
  openverse: { name: 'Openverse: 10 searches a day', by: () => ['Found with ', link('https://openverse.org', 'Openverse'), '.'], search: (q, page, signal) => openverse(plain(q), page, signal, { category: 'photograph', license_type: 'commercial,modification' }) },
  commons: { name: 'Wikimedia Commons', by: () => ['Photos by topic from ', link('https://commons.wikimedia.org', 'Wikimedia Commons'), '.'], search: commons },
  nature: { name: 'Nature: animals and plants', by: () => ['Animals and plants seen by people on ', link('https://www.inaturalist.org', 'iNaturalist'), '.'], async search(q, page, signal) {
    const n = 30, j = await get('https://api.inaturalist.org/v1/observations?' + new URLSearchParams({ taxon_name: one(plain(q)), photo_license: 'cc0,cc-by', quality_grade: 'research', order_by: 'votes', per_page: String(n), page: String(page) }), signal);
    return { more: page * n < Math.min(j.total_results, 3000), list: j.results.filter((o) => o.photos?.[0]?.url && /^cc(0|-by)$/.test(o.photos[0].license_code)).map((o) => { const p = o.photos[0], at = (s) => p.url.replace(/\/square\./, `/${s}.`), cc0 = p.license_code === 'cc0'; return { title: cap(o.taxon?.preferred_common_name ?? o.taxon?.name ?? 'Nature'), thumb: at('medium'), files: [at('original'), at('large'), at('medium')], creator: o.user?.name || o.user?.login || 'Unknown', license: cc0 ? 'CC0' : 'CC BY', licenseUrl: cc0 ? 'https://creativecommons.org/publicdomain/zero/1.0/' : 'https://creativecommons.org/licenses/by/4.0/', source: `https://www.inaturalist.org/observations/${o.id}` }; }) };
  } },
  space: { name: 'Space: NASA', by: () => ['Photos from ', link('https://images.nasa.gov', 'NASA'), '. Do not use them to suggest that NASA backs your work.'], async search(q, page, signal) {
    const j = await get('https://images-api.nasa.gov/search?' + new URLSearchParams({ q: plain(q), media_type: 'image', page_size: '30', page: String(page) }), signal), c = j.collection;
    return { more: page * 30 < Math.min(c.metadata?.total_hits ?? 0, 9000), list: c.items.filter((i) => i.links?.length).map((i) => { const d = i.data[0], end = (s) => i.links.find((l) => l.href.includes(`~${s}.`) && /\.(jpe?g|png)$/i.test(l.href))?.href.replace(/^http:/, 'https:').replace(/ /g, '%20'), small = end('small') ?? end('thumb') ?? end('medium'); return small && { title: d.title.slice(0, 120), thumb: end('thumb') ?? small, files: [end('large'), end('medium'), end('orig'), small].filter(Boolean).map((l) => l.replace('https://images-assets.nasa.gov/image/', '../nasa/')), creator: text(d.photographer || d.secondary_creator) || 'NASA', license: 'NASA media', licenseUrl: 'https://www.nasa.gov/nasa-brand-center/images-and-media/', source: `https://images.nasa.gov/details/${encodeURIComponent(d.nasa_id)}` }; }).filter(Boolean) };
  } },
  pexels: { name: 'Pexels: needs your own free key', setup: async (again) => ((await savedKey()) ? null : askKey(again)), by: () => [link('https://www.pexels.com', 'Photos provided by Pexels'), '. ', h('button', { type: 'button', class: 'link', onclick: async (e) => { await keepKey(''); e.target.replaceWith('Your key is removed.'); } }, 'Remove my key')], async search(q, page, signal) {
    let j; try { j = await get('https://api.pexels.com/v1/search?' + new URLSearchParams({ query: plain(q), per_page: '30', page: String(page) }), signal, { Authorization: await savedKey() }); } catch (e) { if (e.code === 'refused') { await keepKey(''); throw fail('Pexels did not accept that key. Press Search to enter it again.'); } throw e; }
    return { more: !!j.next_page, list: j.photos.map((p) => ({ title: p.alt || 'Photo', thumb: p.src.medium, files: [p.src.large2x, p.src.large], creator: p.photographer, license: 'Pexels licence', licenseUrl: 'https://www.pexels.com/license/', source: p.url })) };
  } },
};
export const TOPICS = ['Food', 'Flowers', 'Coffee', 'Nature', 'Beaches', 'Mountains', 'Dogs', 'Cats', 'Offices', 'Weddings', 'Cities', 'Forests'];

const MAX = 3600;
/** The best copy there is. JPEGs keep their bytes; those turned by a camera note, very large or of another kind are drawn anew. */
export async function fetchPhoto(item) {
  for (const u of item.files) try {
    if (!/^(https:|\.\.\/nasa\/)/.test(u)) continue; const r = await fetch(u, { credentials: 'omit', referrerPolicy: 'no-referrer' }); if (!r.ok) continue; const b = await r.blob(); if (b.size > 40e6 || b.size < 800) continue; const data = new Uint8Array(await b.arrayBuffer()), jpg = data[0] === 0xff && data[1] === 0xd8, m = await createImageBitmap(new Blob([data], { type: b.type }), { imageOrientation: 'from-image' }), k = Math.min(1, MAX / Math.max(m.width, m.height));
    if (jpg && k === 1 && !new TextDecoder('latin1').decode(data.subarray(0, 4096)).includes('Exif')) return { data, mime: 'image/jpeg' };
    const c = document.createElement('canvas'); c.width = Math.round(m.width * k); c.height = Math.round(m.height * k); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(m, 0, 0, c.width, c.height);
    return { data: new Uint8Array(await (await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.92))).arrayBuffer()), mime: 'image/jpeg' };
  } catch { /* try the next copy */ }
  throw new Error('This photo could not be downloaded. Try another one.');
}
// NASA's pictures cannot be read by a web page, and a web page has no safe place for a key.
if (web) { delete PHOTOS.space; delete PHOTOS.pexels; }
