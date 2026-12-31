/* Makes pictures from words with a model that runs on this computer. The engine and the models are fetched only when someone asks for them. SPDX-License-Identifier: AGPL-3.0-only */
const fs = require('fs'), fsp = require('fs/promises'), path = require('path'), crypto = require('crypto'), os = require('os'), { spawn } = require('child_process'), { once } = require('events');
const hf = (repo, rev, file, size, sha, name) => ({ url: `https://huggingface.co/${repo}/resolve/${rev}/${file}`, size, sha, name });
const MAC = process.platform === 'darwin', ENGINE = MAC
  ? { url: 'https://github.com/leejet/stable-diffusion.cpp/releases/download/master-1352-400a530/sd-master-400a530-bin-Darwin-macOS-26.7.3-arm64.zip', size: 49982121, sha: '102e391f5a3cebfba1c31aa78d00bf3f26a6f5fcb013e5100797234af396a904', name: 'engine-400a530.zip' } // It holds both kinds of Mac chip, whatever its name says.
  : { url: 'https://github.com/leejet/stable-diffusion.cpp/releases/download/master-1352-400a530/sd-master-400a530-bin-win-vulkan-x64.zip', size: 23999917, sha: '8deed846e8ca3d3aff009f64bbde37b23719b9484e8fd091382640bfecce694a', name: 'engine-400a530.zip' }, PROGRAM = MAC ? 'sd-cli' : 'sd-cli.exe';
const MODELS = {
  fast: { files: [hf('haven-ai-companion/dreamshaper8-lcm-gguf', '56ac67e016b599c1eaf5be04e68980ff6bbdfa32', 'DreamShaper8_LCM_q8_0.gguf', 1802206336, 'dd06826d1eca711efa38190395a5ee949d0427fc6422c39433358a815e5b066c', 'fast.gguf')], sizes: { square: [512, 512], tall: [512, 768], wide: [768, 512] }, args: (d) => ['-m', d('fast.gguf'), '--steps', '6', '--cfg-scale', '1.0', '--sampling-method', 'lcm', '--scheduler', 'sgm_uniform'] },
  best: { files: [hf('leejet/FLUX.2-klein-4B-GGUF', '3b1f5a9dc3abb32238b053aeb3d823c30afdacbd', 'flux-2-klein-4b-Q4_0.gguf', 2460378560, 'd1023499ef3f2f82ff7c50e6778495195c1b6cc34835741778868428111f9ff4', 'best.gguf'), hf('unsloth/Qwen3-4B-GGUF', '22c9fc8a8c7700b76a1789366280a6a5a1ad1120', 'Qwen3-4B-Q4_K_M.gguf', 2497281312, 'f6f851777709861056efcdad3af01da38b31223a3ba26e61a4f8bf3a2195813a', 'best-words.gguf'), hf('black-forest-labs/FLUX.2-klein-4B', 'e7b7dc27f91deacad38e78976d1f2b499d76a294', 'vae/diffusion_pytorch_model.safetensors', 168120878, 'ca70d2202afe6415bdbcb8793ba8cd99fd159cfe6192381504d6c4d3036e0f04', 'best-decoder.safetensors')], sizes: { square: [768, 768], tall: [640, 896], wide: [896, 640] }, args: (d) => ['--diffusion-model', d('best.gguf'), '--llm', d('best-words.gguf'), '--vae', d('best-decoder.safetensors'), '--steps', '4', '--cfg-scale', '1.0', '--sampling-method', 'euler'] },
};
exports.MODELS = MODELS;
const NO = /\b(nud(e|es|ity)|naked|nsfw|topless|porn\w*|sex(y|ual\w*)?|erotic\w*|hentai|genital\w*|lingerie|fetish\w*)\b/i;
/** Turns the engine's progress lines into a step count. */
exports.PROGRAM = PROGRAM;
exports.steps = (t) => { const m = [...t.matchAll(/\|\s*(\d+)\/(\d+)\s*-\s*[\d.]+\s*(?:s\/it|it\/s)/g)].at(-1); return m ? [+m[1], +m[2]] : null; };
exports.creator = ({ fetch, dir, free = async (d) => { const s = await fsp.statfs(d); return s.bavail * s.bsize; } }) => {
  const at = (n) => path.join(dir, n), engine = at('engine'), exe = path.join(engine, PROGRAM); let job = null, run = null; const ways = new Map(); // what worked before for a model and shape, until PressForge closes
  const has = (f) => { try { return fs.statSync(at(f.name)).size === f.size; } catch { return false; } }, need = (m) => [...(fs.existsSync(exe) ? [] : [ENGINE]), ...MODELS[m].files.filter((f) => !has(f))];
  const known = (m) => { if (!Object.hasOwn(MODELS, m)) throw new Error('Unknown model.'); return MODELS[m]; };
  const hash = async (f, stop) => { const h = crypto.createHash('sha256'); for await (const c of fs.createReadStream(f, { highWaterMark: 1 << 20 })) { if (stop.aborted) throw new Error('stopped'); h.update(c); } return h.digest('hex'); };
  async function pull(f, stop, tell) {
    const part = at(f.name + '.part'); let n = 0; try { n = (await fsp.stat(part)).size; } catch { /* a new download */ } if (n > f.size) { await fsp.rm(part); n = 0; } tell(n);
    if (n < f.size) {
      const r = await fetch(f.url, { credentials: 'omit', signal: stop, ...(n && { headers: { range: `bytes=${n}-` } }) }); if (!r.ok || !r.body) throw new Error('The download did not start. Try again later.'); if (n && r.status !== 206) n = 0;
      const out = fs.createWriteStream(part, { flags: n ? 'a' : 'w' }); let bad = null; out.on('error', (e) => { bad = e; });
      try { for await (const c of r.body) { if (bad) throw bad; n += c.length; if (n > f.size) throw new Error('The download was damaged.'); if (!out.write(c)) await once(out, 'drain'); tell(n); } } finally { if (!bad) { out.end(); await once(out, 'close').catch(() => {}); } }
    }
    if (n !== f.size) throw new Error('The download was cut off. Start it again to carry on from here.'); if ((await hash(part, stop)) !== f.sha) { await fsp.rm(part, { force: true }); throw new Error('The download was damaged, so it was thrown away. Try again.'); } await fsp.rename(part, at(f.name));
  }
  async function unpack() { const tmp = at('engine.new'); await fsp.rm(tmp, { recursive: true, force: true }); await fsp.mkdir(tmp, { recursive: true }); const p = spawn(MAC ? '/usr/bin/tar' : path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe'), ['-xf', at(ENGINE.name), '-C', tmp], { windowsHide: true, stdio: 'ignore' }), [code] = await once(p, 'exit'); const home = code === 0 && (await fsp.readdir(tmp, { recursive: true, withFileTypes: true })).find((x) => x.isFile() && x.name === PROGRAM)?.parentPath; if (!home) throw new Error('The picture engine could not be unpacked.'); await fsp.rm(engine, { recursive: true, force: true }); await fsp.rename(home, engine); await fsp.rm(tmp, { recursive: true, force: true }); await fsp.rm(at(ENGINE.name), { force: true }); }
  return {
    state() { return Object.fromEntries(Object.entries(MODELS).map(([k, m]) => { const left = need(k).reduce((n, f) => { let got = 0; try { got = fs.statSync(at(f.name + '.part')).size; } catch { /* none yet */ } return n + Math.max(0, f.size - got); }, 0); return [k, { ready: !left && !need(k).length, left, size: m.files.reduce((n, f) => n + f.size, 0), busy: job?.model === k }]; })); },
    async install(model, tell = () => {}) {
      known(model); if (job) throw new Error('Another download is still running.'); const ctl = new AbortController(); job = { model, ctl };
      try {
        await fsp.mkdir(dir, { recursive: true }); const list = need(model), all = list.reduce((n, f) => n + f.size, 0), sums = list.map(() => 0); let last = -1; if ((await free(dir)) < this.state()[model].left + 1.5e9) throw new Error('There is not enough free space on this drive.');
        for (let i = 0; i < list.length; i++) { await pull(list[i], ctl.signal, (n) => { sums[i] = n; const p = Math.floor((sums.reduce((a, b) => a + b, 0) / all) * 1000) / 10; if (p !== last) tell((last = p)); }); if (list[i] === ENGINE) await unpack(); }
        return true;
      } catch (e) { if (ctl.signal.aborted) return false; throw e instanceof TypeError || /net::/.test(e.message) ? new Error('The connection was lost. Start it again to carry on from here.') : e; } finally { job = null; }
    },
    stop() { job?.ctl.abort(); if (run) { run.stopped = true; run.p.kill(); } },
    async remove(model) { known(model); if (job || run) throw new Error('Wait until the current job has finished.'); for (const f of MODELS[model].files) for (const x of ['', '.part']) await fsp.rm(at(f.name + x), { force: true }); if (!Object.values(MODELS).some((m) => m.files.some(has))) await fsp.rm(engine, { recursive: true, force: true }); },
    async make({ model, words, shape, seed }, tell = () => {}) {
      const m = known(model), size = m.sizes[Object.hasOwn(m.sizes, shape) ? shape : 'square'], say = String(words ?? '').replace(/[<>\0-\x1f]/g, ' ').trim().slice(0, 600); if (!say) throw new Error('Describe the picture first.'); if (NO.test(say)) throw new Error('PressForge does not make sexual pictures. Try other words.'); if (run) throw new Error('A picture is already being made.'); if (need(model).length) throw new Error('Download this model first.');
      const out = path.join(await fsp.mkdtemp(path.join(os.tmpdir(), 'pressforge-')), 'picture.png'), go = async (extra) => {
        // Left to itself, the engine sometimes picks an attention method whose memory does not fit a graphics chip for tall and wide pictures. The work then goes to the processor and takes six times as long.
        const p = spawn(exe, [...m.args(at), '--attn-type', 'flash', '-W', String(size[0]), '-H', String(size[1]), '-s', String(Math.abs(Math.trunc(+seed || 0)) % 2147483647), '-o', out, ...extra, '-p', say], { windowsHide: true, cwd: engine, stdio: ['ignore', 'pipe', 'pipe'] }), mine = (run = { p, stopped: false }); let log = '';
        const hear = (c) => { log = (log + c).slice(-6000); const s = exports.steps(log); tell(s && s[0] === s[1] ? { stage: 'finish' } : s && /sampl|generat/i.test(log) ? { stage: 'draw', step: s[0], of: s[1] } : { stage: 'load' }); }; p.stdout.on('data', hear); p.stderr.on('data', hear);
        const code = await new Promise((ok) => { p.on('error', () => ok(-1)); p.on('close', ok); }); run = null; return { code, stopped: mine.stopped, log };
      };
      try { const kind = `${model} ${size}`, ONLY_LAST = ['--backend', 'vae=cpu'], ALL = ['--backend', 'cpu']; let way = ways.get(kind) ?? [], r = await go(way); if (r.stopped) return null; const missed = () => r.code !== 0 || !fs.existsSync(out);
        // Some graphics chips manage everything but the last stage, so only that goes to the processor. If that fails too, or there is no usable graphics chip, all of it does.
        if (missed() && !way.length && /vae (decode )?compute failed/.test(r.log)) { r = await go((way = ONLY_LAST)); if (r.stopped) return null; } if (missed() && way[1] !== 'cpu') { r = await go((way = ALL)); if (r.stopped) return null; } if (missed()) ways.delete(kind); else ways.set(kind, way);
        if (!fs.existsSync(out)) throw new Error(/dyld|Symbol not found/.test(r.log) ? 'The picture engine needs a newer version of macOS.' : 'The picture could not be made. There may not be enough free memory.'); return { data: await fsp.readFile(out), w: size[0], h: size[1] }; } finally { run = null; await fsp.rm(path.dirname(out), { recursive: true, force: true }).catch(() => {}); }
    },
  };
};
