/* The PressForge name: plain, even letters in the colour of the text, with one coloured o. SPDX-License-Identifier: AGPL-3.0-only */
const ring = (x) => `M${x} 53a17 17 0 1 0 34 0a17 17 0 1 0-34 0z`, e = (x) => `M${x} 53H${x + 34}a17 17 0 1 0-5.400 12.400`, r = (x) => `M${x} 75.500V30.500M${x} 53a17 17 0 0 1 17-17h1.500`;
const s = (x) => `M${x + 25} 42c-2.500-3.800-6.500-6-11.500-6-6.500 0-11 3-11 8 0 11 23.500 6 23.500 17.500 0 5.500-5.500 8.500-12.500 8.500-5.500 0-10-2.200-12.500-6.200`;
const REST = [`M5.500 88V30.500${ring(5.5)}`, r(59.5), e(88), s(138), s(181), 'M226 75.500V30a12 12 0 0 1 12-12h4M217 36h24', r(305.5), `${ring(333.5)}M367.500 30.500V71a17 17 0 0 1-31.100 9.400`, e(386.5)].join('');
let n = 0;
/** SVG text. `light` is for a coloured background. */
export function wordmark({ light = false } = {}) {
  const id = 'wm' + n++, [a, b] = light ? ['#a5f3fc', '#a7f3d0'] : ['#2563eb', '#10b981'];
  return `<svg class="wordmark" xmlns="http://www.w3.org/2000/svg" viewBox="0 11 426 84" role="img" aria-label="PressForge" fill="none" stroke-width="11" stroke-linejoin="round"><defs><linearGradient id="${id}" x1="251" y1="36" x2="286" y2="70" gradientUnits="userSpaceOnUse"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><path stroke="${light ? '#fff' : 'currentColor'}" d="${REST}"/><path class="wo" pathLength="1" stroke="url(#${id})" d="${ring(251.5)}"/></svg>`;
}
