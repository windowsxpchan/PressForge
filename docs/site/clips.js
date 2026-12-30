/* Plays the short clips of the page. The picture under each clip stays for people without scripts. SPDX-License-Identifier: AGPL-3.0-only */
const calm = matchMedia('(prefers-reduced-motion: reduce)'), slow = navigator.connection?.saveData;
const NS = 'http://www.w3.org/2000/svg', ICONS = { pause: 'M8 5v14M16 5v14', play: 'M8 5.500v13l10.500-6.500z' };
const clips = new Map();

function icon() {
  const s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.append(p); return s;
}

function make(box) {
  const img = box.querySelector('img'), video = document.createElement('video'), button = document.createElement('button');
  // `held` is what the visitor chose; without a choice, clips play by themselves unless motion or data should be saved.
  const c = { box, video, seen: false, held: calm.matches || !!slow };
  Object.assign(video, { muted: true, loop: true, playsInline: true, disablePictureInPicture: true, preload: 'none', width: img.width, height: img.height });
  video.setAttribute('aria-hidden', 'true'); video.tabIndex = -1;
  button.type = 'button'; button.className = 'hold'; button.append(icon());
  const label = () => {
    button.setAttribute('aria-label', `${c.held ? 'Play' : 'Pause'} the clip: ${box.dataset.name}`);
    button.querySelector('path').setAttribute('d', ICONS[c.held ? 'play' : 'pause']);
    button.classList.toggle('off', c.held);
  };
  c.run = () => {
    if (c.held || !c.seen) return video.pause();
    if (!video.src) video.src = `site/v/${box.dataset.clip}.mp4`;
    // Browsers may refuse to start by themselves, for instance to save power: then the button offers it.
    video.play().catch((e) => { if (e.name === 'NotAllowedError') { c.held = true; label(); } });
  };
  c.set = (held) => { c.held = held; label(); c.run(); };
  video.addEventListener('playing', () => box.classList.add('live'), { once: true });
  button.addEventListener('click', () => c.set(!c.held));
  box.append(video, button); label(); clips.set(box, c); watch.observe(box);
}

const watch = new IntersectionObserver((list) => {
  for (const e of list) { const c = clips.get(e.target); c.seen = e.isIntersecting; c.run(); }
}, { threshold: 0.25 });

const start = () => document.querySelectorAll('[data-clip]').forEach(make);
if (document.readyState === 'complete') start(); else addEventListener('load', start, { once: true });
calm.addEventListener('change', () => clips.forEach((c) => c.set(calm.matches)));
