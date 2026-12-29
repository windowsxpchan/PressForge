/* Opens PowerPoint files that are locked with a password. SPDX-License-Identifier: AGPL-3.0-only */
import { rc4 } from '../ai/lock.js';
import { Bin } from '../pub/blocks.js';

const S = globalThis.crypto.subtle, cat = (...l) => { const o = new Uint8Array(l.reduce((n, x) => n + x.length, 0)); let p = 0; for (const x of l) { o.set(x, p); p += x.length; } return o; }, same = (a, b, n) => { for (let i = 0; i < n; i++) if (a[i] !== b[i]) return false; return true; };
const hash = async (n, u) => new Uint8Array(await S.digest(n, u)), le = (n) => new Uint8Array([n, n >> 8, n >> 16, n >>> 24]), wide = (s) => { const o = new Uint8Array(s.length * 2); for (let i = 0; i < s.length; i++) { o[i * 2] = s.charCodeAt(i); o[i * 2 + 1] = s.charCodeAt(i) >> 8; } return o; }, b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const wrong = () => Object.assign(new Error('The password is not right.'), { code: 'password' }), unknown = () => new Error('This PowerPoint file is locked in a way PressForge does not know.');
/** AES-CBC without filling at the end: a matching last block is made up, so the browser accepts it. */
async function aes(key, iv, u) { const k = await S.importKey('raw', key, 'AES-CBC', false, ['encrypt', 'decrypt']), end = new Uint8Array(await S.encrypt({ name: 'AES-CBC', iv: u.slice(-16) }, k, new Uint8Array(0))); return new Uint8Array(await S.decrypt({ name: 'AES-CBC', iv }, k, cat(u, end))); }
/** Many rounds, each: number, then the last result. */
async function spin(name, first, rounds) { let h = first; const b = new Uint8Array(4 + h.length), v = new DataView(b.buffer); for (let i = 0; i < rounds; i++) { v.setUint32(0, i, true); b.set(h, 4); h = new Uint8Array(await S.digest(name, b)); } return h; }
const fit = (u, n, fill) => { const o = new Uint8Array(n).fill(fill); o.set(u.subarray(0, n)); return o; };

/** A locked .pptx: returns the real file inside. Throws an error with the code 'password' while the password is wrong. */
export async function unlockPptx(streams, word) {
  const info = streams.get('EncryptionInfo'), pack = streams.get('EncryptedPackage'); if (!info || !pack) throw unknown(); if (word === undefined) throw wrong();
  const b = new Bin(info), major = b.u16(0), minor = b.u16(2), size = Number(new DataView(pack.buffer, pack.byteOffset).getBigUint64(0, true)), body = pack.subarray(8);
  if (major === 4 && minor === 4) {
    const x = new DOMParser().parseFromString(new TextDecoder().decode(info.subarray(8)), 'application/xml'), g = (n) => [...x.getElementsByTagName('*')].find((e) => e.localName === n), d = g('keyData'), k = g('encryptedKey'); if (!d || !k || !/AES/.test(k.getAttribute('cipherAlgorithm')) || !/CBC/.test(k.getAttribute('cipherChaining'))) throw unknown();
    const alg = (e) => { const n = e.getAttribute('hashAlgorithm').replace(/^SHA-?(1|256|384|512)$/, 'SHA-$1'); if (!/^SHA-/.test(n)) throw unknown(); return n; }, v = (n) => b64(k.getAttribute(n)), A = alg(k), salt = v('saltValue'), n = k.getAttribute('keyBits') / 8, h = await spin(A, await hash(A, cat(salt, wide(word))), +k.getAttribute('spinCount')), iv = fit(salt, 16, 0x36), open = async (block, data) => aes(fit(await hash(A, cat(h, Uint8Array.from(block))), n, 0x36), iv, data);
    const input = await open([0xfe, 0xa7, 0xd2, 0x76, 0x3b, 0x4b, 0x9e, 0x79], v('encryptedVerifierHashInput')), value = await open([0xd7, 0xaa, 0x0f, 0x6d, 0x30, 0x61, 0x34, 0x4e], v('encryptedVerifierHashValue')), len = +k.getAttribute('hashSize'); if (!same(await hash(A, input.slice(0, +k.getAttribute('saltSize'))), value, len)) throw wrong();
    const key = (await open([0x14, 0x6e, 0x0b, 0xe7, 0xab, 0xac, 0xd0, 0xd6], v('encryptedKeyValue'))).slice(0, d.getAttribute('keyBits') / 8), D = alg(d), ds = b64(d.getAttribute('saltValue')), out = new Uint8Array(Math.ceil(body.length / 16) * 16);
    for (let o = 0, i = 0; o < body.length; o += 4096, i++) { const part = body.slice(o, o + 4096); if (part.length % 16) break; out.set(await aes(key, fit(await hash(D, cat(ds, le(i))), 16, 0x36), part), o); } return out.slice(0, size);
  }
  if ((major === 2 || major === 3 || major === 4) && minor === 2) {
    const e = head(b); if (![0x660e, 0x660f, 0x6610].includes(e.alg)) throw unknown(); const h = await hash('SHA-1', cat(await spin('SHA-1', await hash('SHA-1', cat(e.salt, wide(word))), 50000), le(0))), pad = (f) => { const o = new Uint8Array(64).fill(f); h.forEach((v, i) => { o[i] ^= v; }); return hash('SHA-1', o); }, key = cat(await pad(0x36), await pad(0x5c)).slice(0, e.bits / 8);
    // Each block stands alone here, so the link that CBC adds is taken off again.
    const plain = async (u) => { const c = u.slice(0, u.length & ~15), o = await aes(key, new Uint8Array(16), c); for (let i = 16; i < o.length; i++) o[i] ^= c[i - 16]; return o; }; if (!same(await hash('SHA-1', await plain(e.verifier)), await plain(e.check), 20)) throw wrong(); return (await plain(body)).slice(0, size);
  }
  throw unknown();
}
function head(b, at = 0) { const n = b.u32(at + 8), h = at + 12, v = h + n, s = b.u32(v), a = v + 4 + s; return { alg: b.u32(h + 8), bits: b.u32(h + 16) || 40, salt: b.u8.slice(v + 4, a), verifier: b.u8.slice(a, a + 16), check: b.u8.slice(a + 20) }; }

/** A locked .ppt: returns open copies of the two streams that are locked. `where` tells each part's number and place. */
export async function unlockPpt(main, pictures, info, where, word) {
  if (word === undefined) throw wrong(); const e = head(new Bin(info)); if (e.alg && e.alg !== 0x6801) throw unknown(); const base = await hash('SHA-1', cat(e.salt, wide(word))), n = e.bits / 8, keyOf = async (i) => { const k = (await hash('SHA-1', cat(base, le(i)))).slice(0, n); return n === 5 ? fit(k, 16, 0) : k; };
  const k0 = await keyOf(0), both = rc4(k0, cat(e.verifier, e.check.subarray(0, 20))); if (!same(await hash('SHA-1', both.slice(0, 16)), both.subarray(16), 20)) throw wrong();
  const out = main.slice(), b = new Bin(main); for (const [id, o] of where) { const k = await keyOf(id), t = new Bin(rc4(k, main.subarray(o, o + 8))), len = t.u32(4); if (o + 8 + len > b.length) continue; out.set(rc4(k, main.subarray(o, o + 8 + len)), o); }
  let pics = pictures; if (pictures) { pics = pictures.slice(); const open = (o, l) => { pics.set(rc4(k0, pictures.subarray(o, o + l)), o); return o + l; }; for (let o = 0; o + 8 <= pics.length;) { open(o, 8); const t = new Bin(pics), inst = t.u16(o) >> 4, type = t.u16(o + 2), end = Math.min(pics.length, o + 8 + t.u32(o + 4)); let p = open(o + 8, 16); if (type < 0xf01a || type > 0xf029) break; const meta = type <= 0xf01c, two = ({ 0xf01a: 0x3d5, 0xf01b: 0x217, 0xf01c: 0x543, 0xf01d: 0x46b, 0xf01e: 0x6e1, 0xf01f: 0x7a9, 0xf029: 0x6e5 })[type] === inst || (type === 0xf01d && inst === 0x6e3); if (two) p = open(p, 16); p = open(p, meta ? 34 : 1); open(p, end - p); o = end; } }
  return { main: out, pictures: pics };
}
