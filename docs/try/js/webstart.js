/* Starts the version on the website. SPDX-License-Identifier: AGPL-3.0-only
   Firefox learns some font names (Arial Black, Arial Narrow) about a second after a page first asks for them. Anything
   measured before that is drawn with another font than it was measured with, so the loading screen stays until they are known. */
if (CSS.supports('-moz-appearance', 'none') && /Win|Mac/.test(navigator.platform)) {
  const g = document.createElement('canvas').getContext('2d'), wide = (f) => { g.font = `60px ${f}`; return g.measureText('Sunrise').width; }, known = () => { const w = wide('"Arial Black",serif'); return w !== wide('serif') && w !== wide('Arial'); };
  for (let i = 0; i < 60 && !known(); i++) await new Promise((r) => setTimeout(r, 100));
}
await import('./main.js');
