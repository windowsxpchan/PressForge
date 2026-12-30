/* PressForge homepage: the headline word, designs to throw about, files that turn into designs, and what happens on scrolling. SPDX-License-Identifier: AGPL-3.0-only */
import data from './data.js';
import { motion, pulse, loop } from './motion.js';

const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const file = (p) => new URL(p, import.meta.url).href, SPRING = 'cubic-bezier(.3,1.5,.5,1)', OUT = 'cubic-bezier(.2,.85,.25,1)';
const make = (tag, cls, ...kids) => { const n = document.createElement(tag); if (cls) n.className = cls; n.append(...kids); return n; };
const img = (src, w, h) => Object.assign(new Image(w, h), { src: file(src), alt: '', decoding: 'async', draggable: false });

/* ---------- The switch in the bar ---------- */
{
  const b = $('#motion'); b.hidden = false; b.addEventListener('click', () => motion.set(!motion.on));
  motion.watch((on) => { b.setAttribute('aria-pressed', on); b.title = on ? 'Stop the movement' : 'Start the movement'; });
}

/* ---------- The word in the headline: real WordArt, in the program's selection frame ---------- */
{
  const WORDS = [['poster', 673, 222], ['flyer', 534, 234], ['menu', 540, 244], ['slideshow', 881, 234], ['booklet', 711, 231], ['calendar', 812, 242], ['newsletter', 985, 236]];
  const box = $('#word'), first = $('img', box); let at = 0, now = first, ready = null;
  const load = (i) => { const [n, w, h] = WORDS[i]; ready = img(`a/${n}.webp`, w, h); };
  addEventListener('load', () => load(1), { once: true });
  pulse(box, 2300, () => {
    if (!ready?.complete) return; at = (at + 1) % WORDS.length; const old = now, next = ready, [, w, h] = WORDS[at];
    box.style.setProperty('--ar', w / h); box.append(next); now = next;
    old.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(-34%) scale(.72) rotate(-5deg)' }], { duration: 260, easing: 'ease-in', fill: 'forwards' }).finished.then(() => { if (old === first) old.hidden = true; else old.remove(); });
    next.animate([{ opacity: 0, transform: 'translateY(46%) scale(.6) rotate(7deg)' }, { opacity: 1, transform: 'none' }], { duration: 560, delay: 130, easing: SPRING, fill: 'backwards' });
    load((at + 1) % WORDS.length);
  });
}

/* ---------- Designs that float, lean away from the pointer and can be thrown ---------- */
{
  const desk = $('.desk'), hero = $('.hero'), px = { x: 0, y: 0 }, items = $$('.fly', desk).map((el, i) => ({ el, i, x: 0, y: 0, vx: 0, vy: 0, held: null, rest: 0, grow: 0, turn: 0 }));
  hero.addEventListener('pointermove', (e) => { px.x = e.clientX / innerWidth - 0.5; px.y = e.clientY / innerHeight - 0.5; });
  for (const it of items) {
    it.el.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch' || e.button || !motion.on) return; e.preventDefault(); it.el.setPointerCapture(e.pointerId);
      it.held = { x: e.clientX - it.x, y: e.clientY - it.y, lx: e.clientX, ly: e.clientY, t: e.timeStamp }; it.vx = it.vy = 0; it.el.classList.add('held');
    });
    it.el.addEventListener('pointermove', (e) => {
      const h = it.held; if (!h) return; const dt = Math.max(1, e.timeStamp - h.t) / 1000; it.x = e.clientX - h.x; it.y = e.clientY - h.y;
      it.vx = it.vx * 0.5 + ((e.clientX - h.lx) / dt) * 0.5; it.vy = it.vy * 0.5 + ((e.clientY - h.ly) / dt) * 0.5; h.lx = e.clientX; h.ly = e.clientY; h.t = e.timeStamp;
    });
    const drop = (e) => { if (!it.held) return; if (e.timeStamp - it.held.t > 90) it.vx = it.vy = 0; it.held = null; it.rest = 2.6; it.el.classList.remove('held'); };
    it.el.addEventListener('pointerup', drop); it.el.addEventListener('pointercancel', drop);
  }
  loop(hero, (dt, t) => {
    for (const it of items) {
      it.grow = Math.min(1, it.grow + dt / 2);
      if (!it.held) {
        const slow = Math.exp(-dt * 1.9); it.vx *= slow; it.vy *= slow; it.rest -= dt;
        // After a while it finds its own way back.
        if (it.rest < 0) { it.vx += -it.x * 9 * dt; it.vy += -it.y * 9 * dt; }
        it.x += it.vx * dt; it.y += it.vy * dt;
        if (it.rest > 0) { const r = it.el.getBoundingClientRect(); if ((r.left < 0 && it.vx < 0) || (r.right > innerWidth && it.vx > 0)) it.vx *= -0.7; if ((r.top < 70 && it.vy < 0) || (r.bottom > innerHeight && it.vy > 0)) it.vy *= -0.7; }
      }
      const k = 1 + it.i * 0.35, a = it.held ? 0 : it.grow, bob = Math.sin(t * (0.9 + it.i * 0.13) + it.i * 2) * 11 * a, lean = Math.max(-16, Math.min(16, it.vx / 90)); it.turn += (lean - it.turn) * Math.min(1, dt * 9);
      it.el.style.transform = `translate3d(${it.x - px.x * 26 * k * it.grow}px,${it.y + bob - px.y * 18 * k * it.grow}px,0) rotate(${it.turn + Math.sin(t * 0.7 + it.i) * 1.6 * a}deg)`;
    }
  });
  motion.watch((on) => { if (!on) for (const it of items) { it.el.style.transform = ''; it.x = it.y = it.vx = it.vy = 0; } });
}

/* ---------- Old files turn into designs ---------- */
{
  const KINDS = [['.pub', '#0f8a83', 't/flyers-1.webp'], ['.pptx', '#e2541b', 't/slideshows-3.webp'], ['.pdf', '#d92d4a', 't/menus-2.webp'], ['.ai', '#c27803', 't/posters-5.webp'], ['.png', '#7c4ddb', 't/social-and-screen-4.webp']];
  const box = $('#opener'), pages = make('div', 'pages'), row = make('div', 'tiles'); let at = 0, busy = false;
  const tiles = KINDS.map(([n, c], i) => { const t = make('span', 'tile', n); t.style.setProperty('--c', c); t.style.setProperty('--n', i); t.addEventListener('click', () => open(i)); row.append(t); return t; });
  const pics = KINDS.map(([, , p], i) => { const m = img(p); m.loading = 'lazy'; if (!i) m.className = 'on'; pages.append(m); return m; }); tiles[0].classList.add('on'); box.append(row, pages);
  async function open(i) {
    if (busy || i === at) return; busy = true; const t = tiles[i], a = t.getBoundingClientRect(), b = pages.getBoundingClientRect(), dx = b.left + b.width / 2 - a.left - a.width / 2, dy = b.top + b.height / 2 - a.top - a.height / 2;
    if (motion.on) await t.animate([{ transform: 'none' }, { transform: 'translateY(-16px) scale(1.12)', offset: 0.3 }, { transform: `translate(${dx}px,${dy}px) scale(1.5) rotate(10deg)`, opacity: 1, offset: 0.92 }, { transform: `translate(${dx}px,${dy}px) scale(2.2) rotate(12deg)`, opacity: 0 }], { duration: 720, easing: 'cubic-bezier(.6,0,.3,1)' }).finished;
    pics[at].classList.remove('on'); tiles[at].classList.remove('on'); at = i; pics[i].classList.add('on'); t.classList.add('on');
    if (motion.on) { pics[i].animate([{ transform: 'translate(-50%,-50%) scale(.3) rotate(-8deg)' }, { transform: 'translate(-50%,-50%)' }], { duration: 620, easing: SPRING }); t.animate([{ transform: 'scale(0)' }, { transform: 'none' }], { duration: 420, delay: 180, easing: SPRING, fill: 'backwards' }); }
    busy = false;
  }
  pulse(box, 2700, () => open((at + 1) % KINDS.length));
}

/* ---------- A wall of moving designs behind the last call, and the names of all professions ---------- */
{
  const wall = $('#wall'), pool = data.cats.filter((c) => !['Business cards', 'Slideshows', 'Calendars'].includes(c.name)).flatMap((c) => c.items.slice(2, 6)), cols = 4;
  new IntersectionObserver(([e], io) => {
    if (!e.isIntersecting) return; io.disconnect();
    for (let c = 0; c < cols; c++) { const set = pool.filter((_, i) => i % cols === c).slice(0, 6), run = make('div', 'run'); for (const [id, w, h] of [...set, ...set]) run.append(img(`t/${id}.webp`, w, h)); wall.append(make('div', 'col', run)); }
  }, { rootMargin: '600px' }).observe(wall);
  const names = data.work.map((w) => w[1]), half = Math.ceil(names.length / 2);
  for (const part of [names.slice(0, half), names.slice(half)]) { const run = make('div', 'run'); for (const n of [...part, ...part]) run.append(make('span', '', n)); $('#names').append(make('div', 'row', run)); }
}

/* ---------- Things arrive as you reach them, and the page changes colour on the way ---------- */
{
  const arrive = new IntersectionObserver((list) => {
    let n = 0; for (const e of list) if (e.isIntersecting) {
      const el = e.target; arrive.unobserve(el); el.classList.remove('wait'); if (!motion.on) continue;
      const card = el.matches('.card'), tilt = card ? (n % 2 ? 2.5 : -2.5) : 0;
      el.animate([{ opacity: 0, transform: `translateY(${card ? 90 : 34}px) rotate(${tilt}deg) scale(${card ? 0.93 : 1})` }, { opacity: 1, transform: 'none' }], { duration: card ? 850 : 620, delay: n++ * 80, easing: card ? 'cubic-bezier(.2,1.25,.4,1)' : OUT, fill: 'backwards' });
    }
  }, { rootMargin: '0px 0px -8% 0px' });
  const thin = matchMedia('(max-width: 600px)').matches;
  // On a phone, cards sit in rows to swipe: those off to the side are simply there.
  if (motion.on) for (const el of $$(thin ? '.head, .bento, .more, .files, .own li, .panel, .last' : '.head, .card, .more > div, .files, .own li, .faq details, .panel, .last, .pub .in > div:first-child > *')) if (el.getBoundingClientRect().top > innerHeight) { el.classList.add('wait'); arrive.observe(el); }
  motion.watch((on) => { if (!on) $$('.wait').forEach((el) => el.classList.remove('wait')); });

  const tint = new IntersectionObserver((list) => { for (const e of list) if (e.isIntersecting) document.body.style.setProperty('--tint', `var(--t${e.target.dataset.tint})`); }, { rootMargin: '-50% 0px -50% 0px' });
  $$('[data-tint]').forEach((s) => tint.observe(s));
}

/* ---------- Cards light up under the pointer, icons fidget, buttons throw paper ---------- */
for (const c of $$('.card, .panel')) c.addEventListener('pointermove', (e) => { const r = c.getBoundingClientRect(); c.style.setProperty('--x', `${e.clientX - r.left}px`); c.style.setProperty('--y', `${e.clientY - r.top}px`); });
{
  const more = $('.more'), icons = $$('.more .ic'); let i = 0;
  const hop = (el) => { if (motion.on) el.animate([{ transform: 'none' }, { transform: 'translateY(-9px) rotate(-9deg) scale(1.08)', offset: 0.35 }, { transform: 'translateY(0) rotate(7deg)', offset: 0.65 }, { transform: 'none' }], { duration: 720, easing: 'ease-in-out' }); };
  pulse(more, 1100, () => { hop(icons[i]); i = (i + 4) % icons.length; }); icons.forEach((el) => el.parentElement.addEventListener('pointerenter', () => hop(el)));
}
const COLOURS = ['#2563eb', '#10b981', '#ffc53d', '#ff5c8a', '#22c3dd', '#8b5cf6'];
for (const b of $$('a[href$=".exe"]')) b.addEventListener('click', () => {
  if (!motion.on) return; const r = b.getBoundingClientRect(), layer = make('div', 'paper'); layer.setAttribute('aria-hidden', 'true'); document.body.append(layer);
  const all = Array.from({ length: 34 }, (_, i) => {
    const p = make('i'), a = -Math.PI * (0.12 + 0.76 * Math.random()), v = 130 + Math.random() * 240, x = Math.cos(a) * v, y = Math.sin(a) * v, s = 7 + Math.random() * 9;
    Object.assign(p.style, { left: `${r.left + r.width * Math.random()}px`, top: `${r.top + r.height / 2}px`, width: `${s}px`, height: `${s * 1.35}px`, background: COLOURS[i % 6] }); layer.append(p);
    return p.animate([{ transform: 'none' }, { transform: `translate(${x}px,${y}px) rotate(${x * 2}deg)`, offset: 0.35, easing: 'ease-in' }, { transform: `translate(${x * 1.35}px,${y + 520}px) rotate(${x * 5}deg)`, opacity: 0 }], { duration: 1500 + Math.random() * 700, easing: 'cubic-bezier(.1,.8,.4,1)', fill: 'forwards' }).finished;
  });
  Promise.all(all).then(() => layer.remove());
});

/* The ring in the name turns with the page. */
{ const ring = $('.bar .wo'); addEventListener('scroll', () => { if (motion.on) ring.style.rotate = `${(scrollY / 5) % 360}deg`; }, { passive: true }); }
