/* PressForge homepage: category row, design strip and profession picker. SPDX-License-Identifier: AGPL-3.0-only */
import data from './data.js';
import { motion, pulse, loop } from './motion.js';

const pic = (dir, name) => new URL(`./${dir}/${name}.webp`, import.meta.url).href;
const glide = () => (motion.on ? 'smooth' : 'instant');

function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') n.className = v;
    else if (k === 'html') n.innerHTML = v;
    else if (k.startsWith('--')) n.style.setProperty(k, v);
    else n.setAttribute(k, v);
  }
  n.append(...kids);
  return n;
}

const image = (src, w, h, alt) =>
  el('img', { loading: 'lazy', decoding: 'async', width: w, height: h, alt, draggable: 'false', src });

const svg = inner =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${inner}</svg>`;

/* Fetch pictures ahead of a likely click. */
const fetched = new Set();
function warm(srcs) {
  return Promise.all(srcs.map(src => {
    if (fetched.has(src)) return null;
    const i = new Image();
    i.src = src;
    return i.decode().then(() => fetched.add(src), () => {});
  }));
}

/* Drag a sideways row with the mouse. Touch uses the browser's own scrolling. */
function dragRow(row, settle) {
  let from = null, moved = false, speed = 0, lastX = 0, lastT = 0;
  row.addEventListener('pointerdown', e => {
    moved = false;
    if (e.pointerType !== 'mouse' || e.button !== 0 || row.scrollWidth <= row.clientWidth + 1) return;
    from = { x: e.clientX, left: row.scrollLeft };
    lastX = e.clientX; lastT = e.timeStamp; speed = 0;
  });
  addEventListener('pointermove', e => {
    if (!from) return;
    const dx = e.clientX - from.x;
    if (!moved && Math.abs(dx) > 5) { moved = true; row.classList.add('is-dragging'); }
    if (!moved) return;
    row.scrollLeft = from.left - dx;
    const dt = e.timeStamp - lastT;
    if (dt > 0) { speed = speed * .4 + ((lastX - e.clientX) / dt) * .6; lastX = e.clientX; lastT = e.timeStamp; }
  });
  const end = e => {
    if (!from) return;
    from = null;
    if (!moved) return;
    if (e.timeStamp - lastT > 80) speed = 0;
    const goal = settle ? settle(row.scrollLeft + speed * 220) : row.scrollLeft + speed * 220;
    const done = () => { clearTimeout(timer); row.removeEventListener('scrollend', done); if (!from) row.classList.remove('is-dragging'); };
    const timer = setTimeout(done, 700);
    row.addEventListener('scrollend', done);
    row.scrollTo({ left: goal, behavior: glide() });
  };
  addEventListener('pointerup', end);
  addEventListener('pointercancel', end);
  row.addEventListener('click', e => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
}

/* ---------- Categories and strip ---------- */

const LOOKS = {
  'Flyers': ['#ea580c', '<path d="M6 3h8l5 5v13H6z"/><path d="M14 3v5h5M9.5 13h6M9.5 17h4"/>'],
  'Posters': ['#7c3aed', '<rect x="5" y="6" width="14" height="15" rx="1.5"/><path d="M9 6l3-3 3 3M8 17l3-4 2 2.5 1.5-1.500L16 17"/>'],
  'Invitations': ['#db2777', '<path d="M3 10v10h18V10l-9-6z"/><path d="M3 10l9 6 9-6"/>'],
  'Business cards': ['#2563eb', '<rect x="2.5" y="5" width="19" height="14" rx="2"/><circle cx="8" cy="10.5" r="1.8"/><path d="M5.5 15.500c.6-1.7 4.4-1.7 5 0M14.5 10h4M14.5 14h4"/>'],
  'Social posts': ['#0891b2', '<path d="M4 4h16v12h-8l-4 4v-4H4z"/><path d="M12 12.800c-2-1.3-3-2.3-3-3.5 0-1.7 2.2-2 3-.5.8-1.5 3-1.2 3 .5 0 1.2-1 2.2-3 3.500z"/>'],
  'Slideshows': ['#e11d48', '<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M12 16v4M8 20h8M10.5 7.500v5l4-2.500z"/>'],
  'Calendars': ['#059669', '<rect x="3.5" y="5" width="17" height="16" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4M8 14h2M14 14h2M8 17.500h2"/>'],
  'Holidays': ['#c27803', '<path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.100L12 16.800l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z"/>'],
  'Greeting cards': ['#c026d3', '<path d="M12 5v16l-8-2V3zM12 5h8v16h-8"/><path d="M16 10v6M14 13h4"/>'],
  'Menus': ['#0f766e', '<path d="M7 3v18M4 3v4a3 3 0 0 0 6 0V3M17 21v-7M17 14c-2.5 0-3-3-3-5.500S15.5 3 17 3z"/>'],
};
/* The web version opens the template of that name. */
const GROUP = { 'Social posts': 'Social and screen' };
const tryIt = (c, i) => `try/?open=${encodeURIComponent(`${GROUP[c.name] ?? c.name}/${c.items[i][3]}`)}`;
const counted = c => `${c.count} ${c.name === 'Holidays' ? 'holiday designs' : c.name.toLowerCase()} in PressForge`;

function browse(row, panel) {
  let now = -1;
  const show = panel && strip(panel);
  const tabs = row && data.cats.map((c, i) => {
    const [colour, icon] = LOOKS[c.name] || ['#2563eb', '<rect x="4" y="4" width="16" height="16" rx="2"/>'];
    const b = el('button', { type: 'button', role: 'tab', id: `pf-cat-${i}`, class: 'pf-cat', '--c': colour, ...(panel && { 'aria-controls': panel.id }) },
      el('span', { class: 'pf-cat-tile', html: svg(icon) }), el('span', { class: 'pf-cat-name' }, c.name));
    b.addEventListener('click', () => pick(i));
    b.addEventListener('pointerenter', () => warm(c.items.slice(0, 6).map(it => pic('t', it[0]))));
    return b;
  });

  function pick(i, focus) {
    if (tabs) {
      tabs.forEach((t, n) => { t.setAttribute('aria-selected', n === i); t.tabIndex = n === i ? 0 : -1; });
      const t = tabs[i];
      if (focus) t.focus({ preventScroll: true });
      const mid = t.getBoundingClientRect().left - row.getBoundingClientRect().left + row.scrollLeft + t.offsetWidth / 2;
      if (now >= 0) row.scrollTo({ left: mid - row.clientWidth / 2, behavior: glide() });
      panel?.setAttribute('aria-labelledby', t.id);
    }
    if (i === now) return;
    show?.(data.cats[i], now < 0);
    now = i;
  }

  if (row) {
    row.classList.add('pf-cats');
    row.setAttribute('role', 'tablist');
    if (!row.hasAttribute('aria-label')) row.setAttribute('aria-label', 'Kinds of design');
    row.replaceChildren(...tabs);
    row.addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const last = tabs.length - 1;
      const to = { ArrowRight: now === last ? 0 : now + 1, ArrowLeft: now ? now - 1 : last, Home: 0, End: last }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      pick(to, true);
    });
    const edges = () => {
      row.classList.toggle('more-left', row.scrollLeft > 4);
      row.classList.toggle('more-right', row.scrollLeft + row.clientWidth < row.scrollWidth - 4);
    };
    row.addEventListener('scroll', edges, { passive: true });
    new ResizeObserver(edges).observe(row);
    dragRow(row);
  }
  pick(0);
  if (!panel) return;
  const view = panel.querySelector('.pf-view'), hands = new AbortController(); let x = 0, wait = 1.5;
  const over = () => panel.matches(':hover') || panel.contains(document.activeElement) || row?.contains(document.activeElement);
  const stop = () => { hands.abort(); view.classList.remove('is-gliding'); };
  for (const el of [panel, row]) for (const t of ['pointerdown', 'keydown', 'wheel', 'touchstart']) el?.addEventListener(t, e => { if (t !== 'wheel' || Math.abs(e.deltaX) > Math.abs(e.deltaY)) stop(); }, { signal: hands.signal, passive: true });
  loop(panel, dt => {
    if (hands.signal.aborted || over()) { x = view.scrollLeft; return; }
    view.classList.add('is-gliding');
    if (wait > 0) { wait -= dt; return; }
    const end = view.scrollWidth - view.clientWidth;
    if (x < end - 1) { x = Math.min(end, x + 62 * dt); view.scrollLeft = x; if (x >= end - 1) wait = 1.2; return; }
    pick((now + 1) % data.cats.length); x = 0; wait = 1.6;
  });
}

function strip(panel) {
  panel.classList.add('pf-strip');
  panel.setAttribute('role', 'tabpanel');
  const list = el('ul', { class: 'pf-designs', role: 'list' });
  const view = el('div', { class: 'pf-view', tabindex: '0', role: 'group' }, list);
  const arrow = (cls, label, d) => el('button', { type: 'button', class: `pf-arrow ${cls}`, 'aria-label': label, html: svg(d) });
  const prev = arrow('pf-prev', 'Previous designs', '<path d="M15 5l-7 7 7 7"/>');
  const next = arrow('pf-next', 'Next designs', '<path d="M9 5l7 7-7 7"/>');
  const note = el('p', { class: 'pf-count' });
  panel.replaceChildren(el('div', { class: 'pf-stage' }, view, prev, next), note);

  /* Scroll position that puts each design at the start edge. */
  const stops = () => {
    const pad = parseFloat(getComputedStyle(view).scrollPaddingLeft) || 0;
    const base = view.getBoundingClientRect().left - view.scrollLeft + pad;
    return [...list.children].map(li => li.getBoundingClientRect().left - base);
  };
  const max = () => view.scrollWidth - view.clientWidth;
  const near = x => {
    if (x >= max()) return max();
    return Math.min(max(), stops().reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a)));
  };
  const toggle = (b, on) => {
    if (!on && document.activeElement === b) view.focus({ preventScroll: true });
    b.classList.toggle('is-off', !on);
  };
  const ends = () => {
    const back = view.scrollLeft > 6, on = view.scrollLeft < max() - 6;
    toggle(prev, back); toggle(next, on);
    view.classList.toggle('more-left', back);
    view.classList.toggle('more-right', on);
  };

  next.addEventListener('click', () => {
    const at = stops(), edge = view.scrollLeft + view.clientWidth;
    const cut = at.findIndex((x, i) => x > view.scrollLeft + 8 && x + list.children[i].offsetWidth > edge - 8);
    view.scrollTo({ left: cut < 0 ? max() : Math.min(at[cut], max()), behavior: glide() });
  });
  prev.addEventListener('click', () => {
    const goal = view.scrollLeft - view.clientWidth + 2 * (parseFloat(getComputedStyle(view).scrollPaddingLeft) || 0) - 24;
    view.scrollTo({ left: Math.max(0, stops().find(x => x >= goal) ?? 0), behavior: glide() });
  });
  view.addEventListener('scroll', ends, { passive: true });
  new ResizeObserver(ends).observe(view);
  dragRow(view, near);

  return (cat, first) => {
    list.replaceChildren(...cat.items.map(([id, w, h, label], i) =>
      el('li', { class: 'pf-design', '--r': (w / h).toFixed(4), '--i': Math.min(i, 6) },
        el('a', { class: 'pf-open', draggable: 'false', title: `Try ${label} in your browser`, href: tryIt(cat, i) },
          el('span', { class: 'pf-sheet' }, image(pic('t', id), w, h, label), el('span', { class: 'pf-try', 'aria-hidden': 'true' }, 'Try it')),
          el('span', { class: 'pf-label', 'aria-hidden': 'true' }, label)))));
    list.classList.toggle('is-new', !first);
    list.classList.toggle('is-wide', cat.items.every(it => it[1] / it[2] > 1.4));
    view.scrollTo({ left: 0, behavior: 'instant' });
    view.setAttribute('aria-label', `${cat.name}, scroll sideways for more`);
    note.textContent = counted(cat);
    ends();
  };
}

/* ---------- Professions ---------- */

const FIRST = ['baker', 'hair', 'law', 'cleaning', 'restaurant', 'builder', 'witch', 'medical', 'photo', 'electrician', 'fitness', 'teacher', 'florist', 'property'];
const KINDS = ['Flyer', 'Square post', 'Business card', 'Price list'];
/* Other words people may type. */
const ALSO = {
  medical: 'gp nurse surgery health', dental: 'teeth', optician: 'glasses eyes', pharmacy: 'chemist', vet: 'animals', physio: 'massage osteopath',
  counselling: 'therapist therapy', care: 'nurse nursing', law: 'legal attorney', accounting: 'bookkeeper tax', property: 'realtor real estate letting',
  recruitment: 'jobs human resources', it: 'computer repair technician', developer: 'programmer web coder apps', photo: 'photography', science: 'scientist',
  retail: 'store boutique retail', cleaning: 'cleaning housekeeper', builder: 'construction carpenter joiner roofer handyman', garden: 'landscaper',
  florist: 'flowers', mechanic: 'car mot', driver: 'cab chauffeur instructor', courier: 'delivery', restaurant: 'cafe coffee pub bar takeaway food',
  baker: 'cakes bakery', hair: 'salon stylist', beauty: 'salon spa makeup', nails: 'manicure salon', fitness: 'personal trainer yoga coach',
  music: 'band singer', events: 'wedding party', teacher: 'school lessons', childcare: 'nursery nanny childminder', farm: 'agriculture',
  charity: 'nonprofit volunteer', witch: 'wicca psychic fortune astrology', design: 'designer artist', marketing: 'advertising social media',
};
const words = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter(Boolean);

function jobs(box) {
  const all = data.work.map(([id, group, about, sizes]) => ({ id, group, about, sizes, name: words(group), extra: words(`${id} ${about} ${ALSO[id] || ''}`) }));
  const byId = new Map(all.map(j => [j.id, j]));
  const first = FIRST.map(id => byId.get(id)).filter(Boolean);
  let chosen = byId.get('baker') || all[0], turn = 0;

  const field = el('input', { type: 'search', id: 'pf-job-find', class: 'pf-find', autocomplete: 'off', spellcheck: 'false', placeholder: 'Try florist', 'aria-describedby': 'pf-job-note' });
  const chips = el('div', { class: 'pf-chips', role: 'group', 'aria-label': 'Lines of work' });
  const note = el('p', { class: 'pf-note', id: 'pf-job-note', role: 'status' });
  const name = el('h3', { class: 'pf-job-name' });
  const about = el('p', { class: 'pf-job-about' });
  const more = el('a', { class: 'pf-more' }, 'Try these designs in your browser');
  const pile = el('div', { class: 'pf-pile' });
  box.classList.add('pf-jobs');
  box.replaceChildren(
    el('div', { class: 'pf-pick' },
      el('label', { class: 'pf-find-label', for: 'pf-job-find' }, 'Find your line of work'),
      el('div', { class: 'pf-find-wrap', html: svg('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>') }, field),
      chips, note),
    el('div', { class: 'pf-result' }, el('div', { class: 'pf-job-text', 'aria-live': 'polite' }, name, about, more), pile));

  const srcs = j => KINDS.map((_, i) => pic('w', `${j.id}-${i + 1}`));

  function fill(j, fresh) {
    name.textContent = j.group;
    about.textContent = j.about;
    more.href = `try/?see=${encodeURIComponent(j.group)}`;
    pile.classList.toggle('is-new', fresh);
    pile.replaceChildren(...srcs(j).map((src, i) =>
      el('span', { class: `pf-piece pf-piece-${i + 1}`, '--i': i }, image(src, ...j.sizes[i], `${KINDS[i]} for ${j.group}`))));
  }

  async function choose(j) {
    if (j === chosen) return;
    chosen = j;
    for (const c of chips.children) c.setAttribute('aria-pressed', c.dataset.id === j.id);
    const mine = ++turn;
    /* Wait briefly so the new pictures arrive together. */
    await Promise.race([warm(srcs(j)), new Promise(r => setTimeout(r, 500))]);
    if (mine === turn) fill(j, true);
  }

  function find(text) {
    const q = words(text);
    if (!q.length) return first.includes(chosen) ? first : [chosen, ...first.slice(0, -1)];
    const has = (list, w) => list.some(x => x.startsWith(w));
    return all.map(j => ({ j, s: q.every(w => has(j.name, w)) ? 2 : q.every(w => has(j.name, w) || has(j.extra, w)) ? 1 : 0 }))
      .filter(x => x.s).sort((a, b) => b.s - a.s).map(x => x.j);
  }

  function list() {
    const found = find(field.value), typed = !!words(field.value).length;
    chips.replaceChildren(...found.map(j => {
      const b = el('button', { type: 'button', class: 'pf-chip', 'data-id': j.id, 'aria-pressed': j === chosen }, j.group);
      b.addEventListener('click', () => choose(j));
      b.addEventListener('pointerenter', () => warm(srcs(j)));
      return b;
    }));
    if (!found.length) chips.append(el('p', { class: 'pf-none' }, 'Nothing matches that. Try a simpler word, such as food or repairs.'));
    chips.scrollTop = 0;
    note.textContent = !typed ? `Showing ${found.length} of ${all.length}. Type to see the others.`
      : found.length ? `${found.length} of ${all.length} match` : 'No matches';
    if (!typed && !chips.style.height) hold();
  }

  /* Keep the space of the opening set, so filtering never moves the page. */
  let width = 0;
  function hold() {
    chips.style.height = '';
    const h = chips.offsetHeight;
    if (h) chips.style.height = `${h}px`;
  }
  new ResizeObserver(() => {
    if (box.clientWidth === width) return;
    width = box.clientWidth;
    if (!words(field.value).length) hold();
    else chips.style.height = '';
  }).observe(box);

  field.addEventListener('input', list);
  field.addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const top = words(field.value).length && find(field.value)[0];
    if (top) choose(top);
  });
  fill(chosen, false);
  list();

  /* Goes through the professions until the visitor chooses one. */
  const said = name.parentElement; said.setAttribute('aria-live', 'off');
  const end = pulse(box, 3400, () => choose(first[(first.indexOf(chosen) + 1) % first.length]), () => !box.matches(':hover') && !box.contains(document.activeElement));
  const mine = () => { end(); said.setAttribute('aria-live', 'polite'); };
  for (const t of ['pointerdown', 'keydown']) box.addEventListener(t, mine, { once: true });
}

const at = id => document.getElementById(id);
if (at('cats') || at('strip')) browse(at('cats'), at('strip'));
if (at('jobs')) jobs(at('jobs'));
