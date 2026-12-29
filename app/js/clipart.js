/* Online PNG clipart: Openverse and Wikimedia Commons, both free to use without an account. SPDX-License-Identifier: AGPL-3.0-only */
const text = (html) => new DOMParser().parseFromString(html ?? '', 'text/html').body.textContent.trim().replace(/\s+/g, ' ').slice(0, 120);
const get = async (u, signal) => { const r = await fetch(u, { signal, credentials: 'omit', referrerPolicy: 'no-referrer' }); if (r.status === 429) throw new Error('This library is busy. Wait a minute, or try the other one.'); if (!r.ok) throw new Error('The library did not answer. Try again, or try the other one.'); return r.json(); };

export const SOURCES = {
  commons: { name: 'Wikimedia Commons', async search(q, page, signal) {
    const n = 24, p = new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', origin: '*', generator: 'search', gsrnamespace: '6', gsrlimit: String(n), gsroffset: String((page - 1) * n), gsrsearch: q, prop: 'imageinfo', iiprop: 'url|mime|size|extmetadata', iiurlwidth: '320', iiextmetadatafilter: 'LicenseShortName|LicenseUrl|Artist' });
    p.set('gsrsearch', `${q} filemime:${page % 2 ? "svg" : "png"}`); if (page > 1) p.set('gsroffset', String((Math.ceil(page / 2) - 1) * n));
    const j = await get('https://commons.wikimedia.org/w/api.php?' + p, signal), list = (j.query?.pages ?? []).sort((a, b) => a.index - b.index).map((x) => { const i = x.imageinfo?.[0]; if (!i?.thumburl) return null; const m = i.extmetadata ?? {}, big = i.mime === 'image/svg+xml' ? 960 : Math.min(1280, i.width); return { title: x.title.replace(/^File:|\.\w+$/g, ''), thumb: i.thumburl, files: [i.mime === 'image/png' && i.width <= 1600 ? i.url : i.responsiveUrls?.['2'] ?? i.thumburl.replace(/\/\d+px-/, `/${big}px-`), i.thumburl], creator: text(m.Artist?.value) || 'Unknown', license: m.LicenseShortName?.value ?? 'See source', licenseUrl: m.LicenseUrl?.value, source: i.descriptionurl }; }).filter(Boolean);
    return { list, more: !!j.continue || page % 2 === 1 };
  } },
  openverse: { name: 'Openverse', async search(q, page, signal) {
    const j = await get('https://api.openverse.org/v1/images/?' + new URLSearchParams({ q, extension: 'png', page_size: '20', page: String(page) }), signal);
    return { list: j.results.map((r) => ({ title: r.title || 'Untitled', thumb: r.thumbnail, files: [r.url, r.thumbnail + '?full_size=true', r.thumbnail], creator: r.creator || 'Unknown', license: (r.license === 'cc0' ? 'CC0' : r.license === 'pdm' ? 'Public domain' : 'CC ' + r.license.toUpperCase()) + (r.license_version && r.license !== 'pdm' ? ' ' + r.license_version : ''), licenseUrl: r.license_url, source: r.foreign_landing_url })), more: page < j.page_count };
  } },
};
const PNG = [0x89, 0x50, 0x4e, 0x47];
/** Downloads the best copy that the browser may read, as real PNG bytes. */
export async function fetchPng(item) {
  for (const u of item.files) try {
    if (!/^https:/.test(u)) continue; const r = await fetch(u, { credentials: 'omit', referrerPolicy: 'no-referrer' }); if (!r.ok) continue; const b = await r.blob(); if (b.size > 25e6) continue; const data = new Uint8Array(await b.arrayBuffer()); if (PNG.every((v, i) => data[i] === v)) return data;
    const bmp = await createImageBitmap(new Blob([data], { type: b.type })), c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height; c.getContext('2d').drawImage(bmp, 0, 0); return new Uint8Array(await (await new Promise((ok) => c.toBlob(ok, 'image/png'))).arrayBuffer());
  } catch { /* try the next copy */ }
  throw new Error('This picture could not be downloaded. Try another one.');
}
