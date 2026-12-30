/* One switch for everything on the page that moves by itself. SPDX-License-Identifier: AGPL-3.0-only */
const calm = matchMedia('(prefers-reduced-motion: reduce)'), KEY = 'pf-motion', asks = new Set();
const saved = () => { try { return localStorage.getItem(KEY); } catch { return null; } };

export const motion = {
  /** What the visitor chose, or else what their device asks for. */
  on: saved() ? saved() === 'on' : !calm.matches,
  set(on, keep = true) {
    this.on = on; document.documentElement.classList.toggle('live', on);
    if (keep) try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* private windows may refuse */ }
    asks.forEach((f) => f(on));
  },
  watch(f) { asks.add(f); f(this.on); },
};
document.documentElement.classList.toggle('live', motion.on);
calm.addEventListener('change', () => { if (!saved()) motion.set(!calm.matches, false); });

/** Calls `beat` every `ms` while the element is on screen, motion is on and `ok` agrees. Returns a way to end it. */
export function pulse(el, ms, beat, ok = () => true) {
  let seen = false, timer = 0;
  const go = () => { clearInterval(timer); timer = 0; if (seen && motion.on) timer = setInterval(() => { if (!document.hidden && ok()) beat(); }, ms); };
  const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; go(); }, { threshold: 0.2 }); io.observe(el); asks.add(go);
  return () => { clearInterval(timer); io.disconnect(); asks.delete(go); };
}

/** Calls `step(seconds)` on every frame while the element is on screen and motion is on. */
export function loop(el, step) {
  let seen = false, id = 0, last = 0;
  const tick = (t) => { id = requestAnimationFrame(tick); step(Math.min(0.05, (t - last) / 1000), t / 1000); last = t; };
  const go = () => { cancelAnimationFrame(id); if (seen && motion.on) { last = performance.now(); id = requestAnimationFrame(tick); } };
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; go(); }).observe(el); asks.add(go);
}
