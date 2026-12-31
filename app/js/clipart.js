/* Online clipart from free libraries that need no account, always added as PNG. SPDX-License-Identifier: AGPL-3.0-only */
import { web } from './web.js';
const text = (html) => new DOMParser().parseFromString(html ?? '', 'text/html').body.textContent.trim().replace(/\s+/g, ' ').slice(0, 120);
const ask = async (u, signal) => { const r = await fetch(u, { signal, credentials: 'omit', referrerPolicy: 'no-referrer' }); if (r.status === 429) throw new Error('This library is busy or its free searches for today are used up. Try another one.'); if (!r.ok) throw new Error('This library did not answer. Try again, or try another one.'); return r; };
const get = async (u, signal) => (await ask(u, signal)).json();
const nice = (s) => (s = s.replace(/[-_]+/g, ' ').trim()).charAt(0).toUpperCase() + s.slice(1);

// Colour picture sets on Iconify, the more drawn ones first.
const SETS = 'fluent-emoji-flat,noto,openmoji,twemoji,streamline-emojis,streamline-stickies-color,streamline-kameleon-color,streamline-freehand-color,streamline-ultimate-color,streamline-plump-color,withicons-sticker,withicons-kawaii,withicons-pastel,withicons-christmas,withicons-rangoli,iconito,meteocons,flat-color-icons,xero-emoji,fxemoji,emojione,fmicon-color,marketeq,icon-park';
/** Words people add that only make libraries find less. */
const plain = (q) => q.toLowerCase().replace(/\b(clip ?arts?|png|svg|pictures?|images?|drawings?|free)\b/g, ' ').replace(/\s+/g, ' ').trim() || q.trim();
const one = (q) => q.replace(/(..)ies$/, '$1y').replace(/(ch|sh|ss|x)es$/, '$1').replace(/([^s])s$/, '$1');
const many = (q) => q.replace(/([^aeiou])y$/, '$1ie').replace(/(ch|sh|ss|x)$/, '$1e') + 's';
let last = { q: null }; const STEP = 24;

async function openclipart(q, page, signal) {
  // The program window fetches these pages itself; see desktop/serve.cjs.
  let r; try { r = await ask('../clip/search?' + new URLSearchParams({ q, p: String(page) }), signal); } catch (e) { if (e.name === 'AbortError') throw e; throw new Error('Openclipart did not answer. Try again, or try another library.'); }
  const d = new DOMParser().parseFromString(await r.text(), 'text/html'), seen = new Set(), list = [];
  for (const c of d.querySelectorAll('[data-ocal-clip-id]')) { const id = c.dataset.ocalClipId; if (!/^\d+$/.test(id) || seen.has(id)) continue; seen.add(id); let box = c; while (box.parentElement && box.parentElement.querySelectorAll('.artwork-still').length === 1) box = box.parentElement; const by = box.querySelector('a[href^="/artist/"]')?.getAttribute('href').slice(8); list.push({ title: c.querySelector('img')?.alt || 'Drawing', thumb: `../clip/thumb/${id}`, files: [`../clip/svg/${id}`, `../clip/png/${id}`], creator: by ? decodeURIComponent(by) : 'Openclipart', license: 'CC0', licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/', source: `https://openclipart.org/detail/${id}` }); }
  const of = +(d.body.textContent.match(/Page \d+ of (\d+)/)?.[1] ?? 1); return { list, more: list.length > 0 && page < of };
}

export const SOURCES = {
  all: { name: 'All libraries', async search(q, page, signal) {
    const [a, b] = await Promise.allSettled([SOURCES.openclipart.search(q, page, signal), SOURCES.iconify.search(q, page, signal)]); if (signal?.aborted) throw new DOMException('Stopped', 'AbortError');
    if (a.status === 'rejected' && b.status === 'rejected') throw a.reason;
    const x = [...(a.value?.list ?? [])], y = [...(b.value?.list ?? [])], list = []; while (x.length || y.length) list.push(...x.splice(0, 4), ...y.splice(0, 3)); return { list, more: !!(a.value?.more || b.value?.more) };
  } },
  openclipart: { name: 'Openclipart: drawings', async search(q, page, signal) {
    // Its own search often finds one form of a word and misses the other, so both are asked for.
    const w = plain(q), s = one(w), a = await openclipart(w, page, signal); if (a.list.length >= 24) return a;
    const b = await openclipart(s === w ? many(w) : s, page, signal).catch((e) => { if (e.name === 'AbortError') throw e; return { list: [], more: false }; }), seen = new Set(a.list.map((x) => x.source)); return { list: [...a.list, ...b.list.filter((x) => !seen.has(x.source))], more: a.more || b.more };
  } },
  iconify: { name: 'Iconify: stickers and emoji', async search(q, page, signal) {
    q = one(plain(q)); if (last.q !== q) { const j = await get('https://api.iconify.design/search?' + new URLSearchParams({ query: q, limit: '999', prefixes: SETS }), signal); last = { q, c: j.collections, l: j.icons.filter((n) => !/(light|medium|dark)-skin-tone|skin-tone-/.test(n)) }; }
    const { l, c } = last; return { more: l.length > page * STEP, list: l.slice((page - 1) * STEP, page * STEP).map((n) => { const [set, name] = n.split(':'), i = c[set] ?? {}, url = `https://api.iconify.design/${set}/${name}.svg`; return { title: nice(name), thumb: url + '?height=120', files: [url], creator: i.author?.name ?? i.name ?? set, license: i.license?.title ?? 'See source', licenseUrl: i.license?.url, source: `https://icon-sets.iconify.design/${set}/${name}/` }; }) };
  } },
  commons: { name: 'Wikimedia Commons: encyclopedia', async search(q, page, signal) {
    const n = 40, p = new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', origin: '*', generator: 'search', gsrnamespace: '6', gsrlimit: String(n), gsroffset: String((page - 1) * n), gsrsearch: `${plain(q)} filetype:drawing`, prop: 'imageinfo', iiprop: 'url|mime|size|extmetadata', iiurlwidth: '320', iiextmetadatafilter: 'LicenseShortName|LicenseUrl|Artist' });
    let j; for (let i = 0; i < 3; i++) { j = await get('https://commons.wikimedia.org/w/api.php?' + p, signal); if (!j.error) break; await new Promise((ok) => setTimeout(ok, 700 * (i + 1))); } if (j.error) throw new Error('Wikimedia says its search is too busy right now. Try another library.');
    const list = (j.query?.pages ?? []).sort((a, b) => a.index - b.index).map((x) => { const i = x.imageinfo?.[0]; if (!i?.thumburl) return null; const m = i.extmetadata ?? {}; return { title: x.title.replace(/^File:|\.\w+$/g, ''), thumb: i.thumburl, files: [i.thumburl.replace(/\/\d+px-/, '/960px-'), i.thumburl], creator: text(m.Artist?.value) || 'Unknown', license: m.LicenseShortName?.value ?? 'See source', licenseUrl: m.LicenseUrl?.value, source: i.descriptionurl }; }).filter(Boolean);
    return { list, more: !!j.continue };
  } },
  openverse: { name: 'Openverse: 10 searches a day', async search(q, page, signal) {
    const j = await get('https://api.openverse.org/v1/images/?' + new URLSearchParams({ q: plain(q), category: 'illustration', page_size: '20', page: String(page) }), signal);
    return { list: j.results.map((r) => ({ title: r.title || 'Untitled', thumb: r.thumbnail, files: [r.url, r.thumbnail + '?full_size=true', r.thumbnail], creator: r.creator || 'Unknown', license: (r.license === 'cc0' ? 'CC0' : r.license === 'pdm' ? 'Public domain' : 'CC ' + r.license.toUpperCase()) + (r.license_version && r.license !== 'pdm' ? ' ' + r.license_version : ''), licenseUrl: r.license_url, source: r.foreign_landing_url })), more: page < j.page_count };
  } },
};
const PNG = [0x89, 0x50, 0x4e, 0x47], BIG = 1400;
const toPng = async (src, w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, c.width, c.height); return new Uint8Array(await (await new Promise((ok) => c.toBlob(ok, 'image/png'))).arrayBuffer()); };
/** Draws an SVG large, so it stays sharp in print. As an image it can run no scripts and load nothing. */
async function drawSvg(data) {
  const s = new DOMParser().parseFromString(new TextDecoder().decode(data), 'image/svg+xml').documentElement; if (s.localName !== 'svg') throw new Error('Not a drawing');
  const box = (s.getAttribute('viewBox') ?? '').split(/[\s,]+/).map(Number), len = (k) => { const m = /^([\d.]+)(px|pt|mm|cm|in|pc)?$/.exec(s.getAttribute(k) ?? ''); return m ? +m[1] * ({ pt: 4 / 3, mm: 3.78, cm: 37.8, in: 96, pc: 16 }[m[2]] ?? 1) : 0; }; const has = box.length === 4 && box[2] > 0 && box[3] > 0; let w = has ? box[2] : len('width'), h = has ? box[3] : len('height'); if (!(w > 0 && h > 0)) throw new Error('No size');
  if (!has) s.setAttribute('viewBox', `0 0 ${w} ${h}`); const k = BIG / Math.max(w, h); w *= k; h *= k; s.setAttribute('width', w); s.setAttribute('height', h);
  const u = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(s)], { type: 'image/svg+xml' })), im = new Image(); try { im.src = u; await Promise.race([im.decode(), new Promise((_, no) => setTimeout(() => no(new Error('Too slow')), 8000))]); return await toPng(im, w, h); } finally { URL.revokeObjectURL(u); }
}
/** Downloads the best copy there is, as real PNG bytes. */
export async function fetchPng(item) {
  for (const u of item.files) try {
    if (!/^https:|^\.\.\/clip\//.test(u)) continue; const r = await fetch(u, { credentials: 'omit', referrerPolicy: 'no-referrer' }); if (!r.ok) continue; const b = await r.blob(); if (b.size > 25e6) continue; const data = new Uint8Array(await b.arrayBuffer()); if (PNG.every((v, i) => data[i] === v)) return data;
    if (/svg/.test(b.type) || /\.svg$|\/svg\//.test(u)) return await drawSvg(data); const m = await createImageBitmap(new Blob([data], { type: b.type })); return await toPng(m, m.width, m.height);
  } catch { /* try the next copy */ }
  throw new Error('This picture could not be downloaded. Try another one.');
}
// Openclipart does not let web pages read its answers.
if (web) { delete SOURCES.all; delete SOURCES.openclipart; }
