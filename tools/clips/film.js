/* The camera of tools/clips.cjs: takes the picture of the program's window, follows a moving view, draws the cursor and records an MP4. SPDX-License-Identifier: AGPL-3.0-only */
const { ipcRenderer: ipc } = require('electron'), v = document.createElement('video'), cv = document.querySelector('#c'), g = cv.getContext('2d', { alpha: false });
let S, cam, to, cur = null, seen = null, down = 0, rings = [], first = null, fade = 0, last = 0, on = false, drawn = 0, late = 0, chunks = [], rec, pic = null;
const ARROW = new Path2D('M0 0V19.500L4.700 15.200L7.900 22.500L11.400 21L8.200 13.900H14.600Z'), ease = (t) => t * t * (3 - 2 * t);
const spring = (a, b, dt, k) => a + (b - a) * (1 - Math.exp(-dt * k));
function clampView(c) { const h = (c[2] * cv.height) / cv.width, w = Math.min(c[2], S.w), H = Math.min(h, S.h); return [Math.min(S.w - w / 2, Math.max(w / 2, c[0])), Math.min(S.h - H / 2, Math.max(H / 2, c[1])), c[2]]; }
let mix = null, mixAt = 0, still = false, from = null, t0 = 0, dur = 1;
function frame(now) {
  if (!on) return; requestAnimationFrame(frame); const dt = Math.min(0.05, (now - last) / 1000 || 0); if (dt > 0.03) late++; last = now; drawn++;
  if (from) { const t = Math.min(1, (now - t0) / dur), e = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2; cam = from.map((a, i) => (i === 2 ? a * (to[2] / a) ** e : a + (to[i] - a) * e)); if (t === 1) from = null; }
  const [cx, cy, w] = clampView(cam), k = cv.width / w, h = cv.height / k, r = v.videoWidth / S.w; g.imageSmoothingQuality = 'high'; g.drawImage(v, (cx - w / 2) * r, (cy - h / 2) * r, w * r, h * r, 0, 0, cv.width, cv.height);
  if (cur) { seen = seen ? [spring(seen[0], cur[0], dt, 26), spring(seen[1], cur[1], dt, 26)] : cur; const X = (seen[0] - cx + w / 2) * k, Y = (seen[1] - cy + h / 2) * k, u = cv.width / S.cursor;
    rings = rings.filter((q) => now - q[2] < 520); for (const [x, y, at] of rings) { const p = (now - at) / 520; g.beginPath(); g.arc((x - cx + w / 2) * k, (y - cy + h / 2) * k, (6 + 24 * ease(p)) * u, 0, 7); g.fillStyle = `rgba(37,99,235,${0.34 * (1 - p)})`; g.fill(); }
    g.save(); g.translate(X, Y); g.scale(u * 1.25, u * 1.25); if (down) g.scale(0.86, 0.86); g.shadowColor = 'rgba(8,30,60,.4)'; g.shadowBlur = 7 * u; g.shadowOffsetY = 3 * u; g.fillStyle = '#10233a'; g.fill(ARROW); g.shadowColor = 'transparent'; g.lineJoin = 'round'; g.lineWidth = 1.7; g.strokeStyle = '#fff'; g.stroke(ARROW); g.restore(); }
  if (mix) { const p = (now - mixAt) / 380; if (still || p < 1) { g.globalAlpha = still ? 1 : 1 - ease(Math.max(0, p)); g.drawImage(mix, 0, 0); g.globalAlpha = 1; } else mix = null; }
  if (fade && first) { g.globalAlpha = ease(Math.min(1, (now - fade) / 600)); g.drawImage(first, 0, 0); g.globalAlpha = 1; }
}
ipc.on('m', (_e, x, y, d) => { cur = [x, y]; if (d && !down) rings.push([x, y, performance.now()]); down = d; });
ipc.on('cam', (_e, c, ms) => { to = clampView(c); if (ms) { from = [...clampView(cam)]; t0 = performance.now(); dur = ms; } else { cam = to; from = null; } });
ipc.on('start', async (_e, o) => { try {
  S = o; cv.width = o.out[0]; cv.height = o.out[1]; cam = to = o.cam; cur = o.at; seen = null; const px = { minWidth: o.w * o.dpr, maxWidth: o.w * o.dpr, minHeight: o.h * o.dpr, maxHeight: o.h * o.dpr, maxFrameRate: 60 };
  v.srcObject?.getTracks().forEach((t) => t.stop()); { v.srcObject = await navigator.mediaDevices.getUserMedia({ audio: false, video: { mandatory: { chromeMediaSource: 'tab', chromeMediaSourceId: o.id, ...px } } }); v.muted = true; await v.play(); await new Promise((r) => setTimeout(r, 500)); }
  on = true; fade = drawn = late = 0; pic = null; rings = []; chunks = []; last = performance.now(); requestAnimationFrame(frame); await new Promise((r) => setTimeout(r, 120)); first = await createImageBitmap(cv);
  rec = new MediaRecorder(cv.captureStream(60), { mimeType: 'video/mp4;codecs=avc1.640028', videoBitsPerSecond: o.rate }); rec.ondataavailable = (e) => chunks.push(e.data); rec.start(); ipc.send('ready', v.videoWidth + 'x' + v.videoHeight);
} catch (e) { ipc.send('ready', 'ERR ' + e.message); } });
ipc.on('stop', async () => { fade = performance.now(); await new Promise((r) => setTimeout(r, 640)); await new Promise((r) => { rec.onstop = r; rec.stop(); }); on = false; const b = new Uint8Array(await new Blob(chunks).arrayBuffer()), c = new OffscreenCanvas(cv.width, cv.height); c.getContext('2d').drawImage(pic ?? first, 0, 0); ipc.send('done', b, new Uint8Array(await (await c.convertToBlob({ type: 'image/webp', quality: 0.84 })).arrayBuffer()), { drawn, late }); });
ipc.on('pause', async () => { rec.pause(); mix = await createImageBitmap(cv); still = true; });
ipc.on('resume', () => { still = false; mixAt = performance.now(); rec.resume(); });
ipc.on('still', async () => { pic = await createImageBitmap(cv); });
