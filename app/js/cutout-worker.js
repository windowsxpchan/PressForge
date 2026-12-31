/* Runs the ISNet model away from the window, so the program stays responsive. SPDX-License-Identifier: AGPL-3.0-only */
import * as ort from '../vendor/ort.wasm.min.mjs';
const N = 1024; ort.env.wasm.wasmPaths = new URL('../vendor/', import.meta.url).href; ort.env.logLevel = 'error';
ort.env.wasm.numThreads = typeof SharedArrayBuffer === 'undefined' ? 1 : Math.max(1, Math.min(8, Math.ceil((navigator.hardwareConcurrency || 2) / 2)));
let ready = null; const start = async () => { const r = await fetch(new URL('../vendor/isnet.onnx', import.meta.url)); if (!r.ok) throw new Error('missing'); return ort.InferenceSession.create(new Uint8Array(await r.arrayBuffer()), { executionProviders: ['wasm'], graphOptimizationLevel: 'all' }); };
/** Joined-up areas of the mask that pass a test, each as a list of places. */
function areas(m, test) {
  const seen = new Uint8Array(N * N), q = new Int32Array(N * N), out = []; for (let s = 0; s < N * N; s++) { if (seen[s] || !test(m[s])) continue; let a = 0, b = 0; q[b++] = s; seen[s] = 1; while (a < b) { const p = q[a++], x = p % N; for (const n of [x ? p - 1 : -1, x < N - 1 ? p + 1 : -1, p - N, p + N]) if (n >= 0 && n < N * N && !seen[n] && test(m[n])) { seen[n] = 1; q[b++] = n; } } out.push(q.slice(0, b)); } return out;
}
/** Drops faint patches and stray specks around the subject and fills pinholes in it. A haze too thin to see goes too, because an outline is many copies of the mask and would show it. */
function tidy(m) { const l = areas(m, (v) => v > 12), top = l.reduce((n, a) => Math.max(n, a.length), 0); for (const a of l) if ((a.length < top * 0.015 && a.length < N * N * 0.003) || (a.length < top * 0.1 && a.reduce((n, p) => n + m[p], 0) < a.length * 128)) for (const p of a) m[p] = 0; for (const a of areas(m, (v) => v < 200)) if (a.length < N * N * 0.0006) for (const p of a) m[p] = 255; for (let i = 0; i < m.length; i++) if (m[i] <= 12) m[i] = 0; else if (m[i] >= 200) m[i] = Math.min(255, 200 + (m[i] - 200) * 2.2); }

onmessage = async ({ data }) => {
  try {
    const s = await (ready ??= start()), px = new Uint8ClampedArray(data), x = new Float32Array(3 * N * N); for (let i = 0; i < N * N; i++) for (let c = 0; c < 3; c++) x[c * N * N + i] = (px[i * 4 + c] - 128) / 256;
    const out = (await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', x, [1, 3, N, N]) }))[s.outputNames[0]].data; let lo = Infinity, hi = -Infinity; for (let i = 0; i < N * N; i++) { if (out[i] < lo) lo = out[i]; if (out[i] > hi) hi = out[i]; }
    const m = new Uint8ClampedArray(N * N), k = 1 / Math.max(1e-6, hi - lo); for (let i = 0; i < N * N; i++) m[i] = 255 * Math.min(1, Math.max(0, ((out[i] - lo) * k - 0.06) / 0.88)); // A real subject is mostly solid. Scenery comes out as scattered or half-seen bits.
    let solid = 0, any = 0; for (const v of m) { if (v > 200) solid++; if (v > 40) any++; } tidy(m); postMessage({ mask: m.buffer, clear: hi > 0.35 && solid > N * N * 0.012 && solid > any * 0.5, seen: [hi, solid / N / N, solid / Math.max(1, any)] }, [m.buffer]);
  } catch (e) { ready = null; postMessage({ error: e.message }); }
};
