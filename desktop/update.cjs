/* Looks for new releases on GitHub and, when asked, downloads and starts the setup program. SPDX-License-Identifier: AGPL-3.0-only */
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { once } = require('events'), REPO = 'windowsxpchan/PressForge';
const newer = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
const hashOf = (f) => new Promise((ok, no) => { const h = crypto.createHash('sha256'); fs.createReadStream(f).on('data', (d) => h.update(d)).on('end', () => ok(h.digest('hex'))).on('error', no); });
exports.newer = newer;
/** `installed` is false for the unpacked ZIP, which is sent to the download page instead. */
exports.updater = ({ fetch, version, dir, installed, mac = null }) => {
  let found = null, file = null, busy = null;
  return {
    async check() {
      const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { accept: 'application/vnd.github+json', 'user-agent': 'PressForge' }, credentials: 'omit', signal: AbortSignal.timeout(20000) });
      if (!r.ok) throw new Error(r.status === 403 || r.status === 429 ? 'GitHub is busy. Try again in an hour.' : 'GitHub did not answer. Try again later.');
      const j = await r.json(), v = /^v?(\d+\.\d+\.\d+)$/.exec(j.tag_name ?? '')?.[1]; if (!v || j.draft || j.prerelease || !newer(v, version)) return { current: true };
      // A Mac hears only of releases with a file for it, and gets that from the download page.
      const name = mac ? `PressForge-${v}-mac-${mac}.dmg` : `PressForge-Setup-${v}.exe`, a = (j.assets ?? []).find((x) => x.name === name); if (mac && !a) return { current: true };
      const sha = /^sha256:([0-9a-f]{64})$/i.exec(a?.digest ?? '')?.[1]?.toLowerCase();
      // Only the expected file from this project's own release, with a checksum, is ever run.
      const good = a && sha && a.size > 0 && a.size < 1e9 && a.browser_download_url === `https://github.com/${REPO}/releases/download/${j.tag_name}/${name}`; if (found?.v !== v) file = null; found = { v, name, sha, size: a?.size, url: good ? a.browser_download_url : null };
      return { version: v, notes: String(j.body ?? '').slice(0, 6000), page: `https://github.com/${REPO}/releases/tag/${j.tag_name}`, size: a?.size ?? 0, canInstall: !!(installed && good) };
    },
    get(progress = () => {}) { return (busy ??= (async () => {
      if (!installed || !found?.url) throw new Error('There is nothing to download.'); if (file && fs.existsSync(file)) return true;
      fs.mkdirSync(dir, { recursive: true }); for (const f of fs.readdirSync(dir)) if (/^PressForge-Setup-.*\.exe(\.part)?$/.test(f)) fs.rmSync(path.join(dir, f), { force: true });
      const want = found, to = path.join(dir, want.name), part = to + '.part', r = await fetch(want.url, { credentials: 'omit' }); if (!r.ok || !r.body) throw new Error('The update could not be downloaded.');
      const out = fs.createWriteStream(part), h = crypto.createHash('sha256'); let n = 0, bad = null, last = -1; out.on('error', (e) => { bad = e; });
      try { for await (const c of r.body) { if (bad) throw bad; n += c.length; if (n > want.size) break; h.update(c); if (!out.write(c)) await once(out, 'drain'); const p = Math.floor((n / want.size) * 100); if (p !== last) progress((last = p)); } } finally { if (!bad) { out.end(); await once(out, 'close').catch(() => {}); } }
      if (bad || n !== want.size || h.digest('hex') !== want.sha) { fs.rmSync(part, { force: true }); throw new Error('The download was damaged, so it was thrown away. Try again.'); }
      fs.renameSync(part, to); file = to; return true;
    })().finally(() => { busy = null; })); },
    /** The setup file, checked once more, or null. */
    async ready() { return file && fs.existsSync(file) && (await hashOf(file)) === found.sha ? file : null; },
  };
};
