/* Small touches that make the interface feel alive: ripples, tiles that lean towards the pointer, sliders. SPDX-License-Identifier: AGPL-3.0-only */
import { h, icon } from './dom.js';
const still = () => document.body.classList.contains('still');
let leaning = null; const level = () => { if (leaning) { leaning.style.removeProperty('--rx'); leaning.style.removeProperty('--ry'); leaning = null; } };
addEventListener('pointermove', (e) => { const t = e.pointerType !== 'touch' && !e.buttons && !still() ? e.target.closest?.('.size,.cat,.tile,.combo,.fan,.kind,.newscard') : null; if (t !== leaning) level(); if (!t) return; leaning = t; const r = t.getBoundingClientRect(); t.style.setProperty('--mx', `${Math.round(e.clientX - r.left)}px`); t.style.setProperty('--my', `${Math.round(e.clientY - r.top)}px`); t.style.setProperty('--ry', `${(((e.clientX - r.left) / r.width - 0.5) * 16).toFixed(1)}deg`); t.style.setProperty('--rx', `${((0.5 - (e.clientY - r.top) / r.height) * 16).toFixed(1)}deg`); }, { passive: true });
addEventListener('pointerdown', (e) => { const b = e.target.closest?.('.primary,.share,.cat,.size,.kind,.addtext,.chips button,#rail button'); if (!b || still()) return; const r = b.getBoundingClientRect(), d = Math.hypot(r.width, r.height) * 2, w = h('i', { class: 'ripple', style: `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px` }); b.append(w); setTimeout(() => w.remove(), 620); }, { passive: true });

/** A little confetti from where something was chosen. */
export function burst(e) {
  if (still() || !e?.clientX) return; const box = h('div', { class: 'burst', 'aria-hidden': 'true', style: `left:${e.clientX}px;top:${e.clientY}px` }); document.body.append(box); setTimeout(() => box.remove(), 1100);
  for (let i = 0; i < 26; i++) { const a = Math.random() * 6.28, r = 70 + Math.random() * 190, x = Math.cos(a) * r, y = Math.sin(a) * r * 0.8, p = h('i', { 'data-c': String(i % 9), class: i % 3 ? '' : 'dot' }); box.append(p); p.animate({ transform: ['translate(0,0) scale(.3)', `translate(${x}px,${y - 40}px) rotate(${Math.random() * 500 - 250}deg)`, `translate(${x * 1.15}px,${y + 110}px) rotate(${Math.random() * 900 - 450}deg) scale(.7)`], opacity: [1, 1, 0] }, { duration: 750 + Math.random() * 300, easing: 'cubic-bezier(.15,.7,.4,1)', fill: 'both' }); }
}

/** A row that slides: arrows, wheel over the arrows, or drag it and let go. */
export function slider(items, label) {
  const row = h('div', { class: 'slrow', role: 'group', 'aria-label': label }, items), go = (d) => row.scrollBy({ left: d * row.clientWidth * 0.8, behavior: still() ? 'auto' : 'smooth' });
  const back = h('button', { type: 'button', class: 'slgo back', title: 'Back', 'aria-label': `${label}: back`, onclick: () => go(-1) }, icon('chev-left', 20)), on = h('button', { type: 'button', class: 'slgo on', title: 'More', 'aria-label': `${label}: more`, onclick: () => go(1) }, icon('chev-right', 20)), box = h('div', { class: 'slider' }, back, row, on);
  const edges = () => { back.hidden = row.scrollLeft < 4; on.hidden = row.scrollLeft + row.clientWidth > row.scrollWidth - 4; }; row.addEventListener('scroll', edges, { passive: true }); new ResizeObserver(edges).observe(row);
  let x0 = 0, s0 = 0, v = 0, was = 0, t = 0, dragging = false, held = false, raf = 0;
  row.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse' || e.button) return; held = true; dragging = false; x0 = was = e.clientX; s0 = row.scrollLeft; v = 0; t = e.timeStamp; cancelAnimationFrame(raf); });
  const move = (e) => { if (!held) return; if (!row.isConnected) return up(); if (!dragging && Math.abs(e.clientX - x0) > 6) { dragging = true; row.classList.add('dragging'); } if (!dragging) return; row.scrollLeft = s0 - (e.clientX - x0); const dt = Math.max(1, e.timeStamp - t); v = v * 0.6 + ((was - e.clientX) / dt) * 0.4; was = e.clientX; t = e.timeStamp; };
  const up = (e) => { if (!held) return; held = false; if (!dragging) return; if (!e || e.timeStamp - t > 80 || still()) v = 0; let l = performance.now(); const roll = (n) => { const dt = n - l; l = n; row.scrollLeft += v * dt; v *= 0.995 ** dt; if (Math.abs(v) > 0.03) raf = requestAnimationFrame(roll); else row.classList.remove('dragging'); }; raf = requestAnimationFrame(roll); };
  row.addEventListener('pointermove', move); row.addEventListener('pointerleave', up); row.addEventListener('pointerup', up);
  row.addEventListener('click', (e) => { if (dragging) { e.preventDefault(); e.stopPropagation(); dragging = false; } }, true); row.addEventListener('dragstart', (e) => e.preventDefault());
  box.row = row; return box;
}
