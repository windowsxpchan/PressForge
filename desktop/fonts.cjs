/* Google Fonts: the list, and whole font files kept on this computer. Google is asked only for what the person looks at or picks. SPDX-License-Identifier: AGPL-3.0-only */
const fs = require('fs'), path = require('path'), CSS = 'https://fonts.googleapis.com/css2?', LIST = 'https://fonts.google.com/metadata/fonts', WEEK = 7 * 864e5, LIMIT = 40e6;
const say = (m) => new Error(m), slug = (f) => f.toLowerCase().replace(/[^a-z0-9]+/g, '-');
exports.fonts = ({ fetch, dir, list = LIST, css = CSS, from = 'https://fonts.gstatic.com/' }) => {
  let all = null; const running = new Map(), at = (f) => path.join(dir, slug(f)), index = path.join(dir, 'list.json');
  // Browsers get every font in slices, one for each script. Anything else gets whole files.
  const go = async (u, ms = 30000) => { let r; try { r = await fetch(u, { headers: { 'user-agent': 'PressForge' }, credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(ms) }); } catch { throw say('Google Fonts could not be reached. Check your connection.'); } if (!r.ok) { r.body?.cancel(); throw say(`Google Fonts answered with an error (${r.status}).`); } return r; };
  const sane = (l) => Array.isArray(l) && l.length > 0 && l.every((f) => typeof f.f === 'string' && Array.isArray(f.v)) ? l : null;
  const local = () => { try { return sane(JSON.parse(fs.readFileSync(index, 'utf8'))); } catch { return null; } }, fresh = () => { try { return Date.now() - fs.statSync(index).mtimeMs < WEEK; } catch { return false; } };
  /** Every family, the most used first: { f: name, c: kind, v: its cuts, s: its scripts }. */
  async function catalogue() {
    if (all && fresh()) return all; const old = local(); if (old && fresh()) return (all = old);
    try {
      const m = JSON.parse((await (await go(list)).text()).replace(/^\)\]\}'/, '')), l = m.familyMetadataList.filter((f) => /^[\w .&+'-]{1,80}$/.test(f.family)).sort((a, b) => a.popularity - b.popularity).map((f) => ({ f: f.family, c: String(f.category), v: Object.keys(f.fonts ?? {}).filter((k) => /^\d{3}i?$/.test(k)), s: (f.subsets ?? []).filter((s) => s !== 'menu') })); if (!sane(l)) throw say('The list of Google Fonts could not be read.');
      fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(index, JSON.stringify(l)); return (all = l);
    } catch (e) { if (old) return (all = old); throw e; }
  }
  const known = async (f) => { const x = (await catalogue()).find((y) => y.f === f); if (!x) throw say('That font is not in Google Fonts.'); return x; };
  /** Regular and bold, straight and slanted, as far as the family has them. */
  const cuts = (v) => { const up = v.filter((k) => !k.endsWith('i')).map(Number), it = v.filter((k) => k.endsWith('i')).map((k) => parseInt(k, 10)), near = (l, w) => l.reduce((a, b) => (Math.abs(b - w) < Math.abs(a - w) ? b : a)), out = new Map(); for (const [l, i] of [[up, 0], [it, 1]]) if (l.length) for (const w of [400, 700]) { const n = near(l, w); if (w === 400 || n >= 600) out.set(`${i},${n}`, { italic: !!i, weight: n, as: w }); } return [...out.values()].sort((a, b) => a.italic - b.italic || a.weight - b.weight); };
  const faces = (text) => /unicode-range/.test(text) ? [] : [...text.matchAll(/@font-face\s*{([^}]*)}/g)].map(([, b]) => ({ weight: +(/font-weight:\s*(\d+)/.exec(b)?.[1] ?? 400), italic: /font-style:\s*italic/.test(b), url: /url\(([^)]+)\)/.exec(b)?.[1].replace(/["']/g, '') })).filter((x, i, l) => x.url?.startsWith(from) && l.findIndex((y) => y.weight === x.weight && y.italic === x.italic) === i);
  const bytes = async (u, ms) => { const r = await go(u, ms); if (+r.headers.get('content-length') > LIMIT) { r.body?.cancel(); throw say('That font is too large.'); } return Buffer.from(await r.arrayBuffer()); };
  const read = (f) => { try { const d = at(f), i = JSON.parse(fs.readFileSync(path.join(d, 'font.json'), 'utf8')); return { family: i.family, files: i.files.map((x) => ({ weight: x.weight, italic: x.italic, data: fs.readFileSync(path.join(d, path.basename(x.name))) })) }; } catch { return null; } };
  async function fetchFont(f) {
    const x = await known(f), want = cuts(x.v), it = want.some((c) => c.italic), q = `family=${encodeURIComponent(f).replace(/%20/g, '+')}:${it ? 'ital,' : ''}wght@${want.map((c) => (it ? `${+c.italic},` : '') + c.weight).join(';')}`, l = faces(await (await go(css + q)).text()); if (!l.length) throw say('Google Fonts did not send that font.');
    const files = []; for (const c of want) { const y = l.find((z) => z.weight === c.weight && z.italic === c.italic); if (y) files.push({ name: `${c.as}${c.italic ? 'i' : ''}.ttf`, weight: c.as, italic: c.italic, data: await bytes(y.url, 120000) }); } if (!files.length) throw say('Google Fonts did not send that font.');
    const d = at(f); fs.mkdirSync(d, { recursive: true }); for (const y of files) fs.writeFileSync(path.join(d, y.name), y.data); fs.writeFileSync(path.join(d, 'font.json'), JSON.stringify({ family: f, files: files.map(({ data, ...r }) => r) })); return { family: f, files: files.map(({ name, ...r }) => r) };
  }
  return {
    catalogue,
    /** The fonts kept here, ready to use without a connection. */
    have() { try { return fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => { try { return read(JSON.parse(fs.readFileSync(path.join(dir, e.name, 'font.json'), 'utf8')).family); } catch { return null; } }).filter(Boolean); } catch { return []; } },
    async get(f) { f = String(f); const kept = read(f); if (kept) return kept; if (!running.has(f)) running.set(f, fetchFont(f).finally(() => running.delete(f))); return running.get(f); },
    /** Only the letters of the name, to show it in its own look. */
    async sample(f) { const x = await known(String(f)), w = cuts(x.v)[0], [y] = faces(await (await go(`${css}family=${encodeURIComponent(x.f).replace(/%20/g, '+')}:${w.italic ? 'ital,' : ''}wght@${w.italic ? '1,' : ''}${w.weight}&text=${encodeURIComponent(x.f)}`)).text()); if (!y) throw say('No sample.'); return bytes(y.url); },
  };
};
exports.register = (ipc, trusted, c) => ipc.handle('fonts', async (e, what, f) => { if (!trusted(e) || !['catalogue', 'have', 'get', 'sample'].includes(what)) throw new Error('Not allowed.'); try { return { ok: await c[what](f) }; } catch (x) { return { error: x.message }; } });
