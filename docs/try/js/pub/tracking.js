/* Publisher widens text by a percentage of the font's average letter width; PressForge by points. Measured in Publisher 2010 for PressForge. SPDX-License-Identifier: AGPL-3.0-only */
/** Fonts whose own average differs from the usual sum below, in thousandths of the size: regular, bold. */
const OWN = Object.fromEntries('Segoe UI 539 590|Segoe UI Black 614 614|Segoe UI Light 527 528|Segoe UI Semibold 565 565|Segoe UI Semilight 566 567|Segoe Print 642 641|Segoe Script 681 679|Calibri 521 536|Calibri Light 520 521|Cambria 615 600|Candara 521 528|Constantia 542 574|Corbel 529 552|Bahnschrift 571 571|Bahnschrift Condensed 571 571|Bahnschrift Light 571 572|Impact 597 598|Ink Free 557 558|Gabriola 492 493|Arial Rounded MT Bold 483 484|Berlin Sans FB Demi 445 445|Britannic Bold 446 447|Copperplate Gothic Bold 579 580|Eras Bold ITC 507 508|Eras Demi ITC 474 475|Eras Light ITC 416 417|Eras Medium ITC 444 445|Franklin Gothic Demi 438 439|Franklin Gothic Demi Cond 375 376|Franklin Gothic Medium Cond 361 362|Gill Sans Ultra Bold 630 631|Harlow Solid Italic 381 382|MV Boli 562 563|Rockwell Extra Bold 602 602|Script MT Bold 393 393|Sitka Text 601 601|Sitka Display 601 601|Yu Gothic 963 964|Yu Gothic UI 539 590'.split('|').map((s) => { const [, n, a, b] = /^(.*) (\d+) (\d+)$/.exec(s); return [n, [a / 1000, b / 1000]]; }));
/** How often each letter counts, as fonts define their average. */
const WEIGHTS = [...'a64b14c27d35e100f20g14h42i63j3k6l35m20n56o56p17q4r49s56t71u31v10w18x3y18z2'.matchAll(/(\D)(\d+)/g)].map((m) => [m[1], +m[2]]).concat([[' ', 166]]);
const seen = new Map(); let pen = null;
export function averageWidth(font, bold) {
  if (OWN[font]) return OWN[font][bold ? 1 : 0]; const key = (bold ? 'b' : 'r') + font; if (seen.has(key)) return seen.get(key); if (typeof document === 'undefined') return 0.44;
  pen ??= document.createElement('canvas').getContext('2d'); pen.font = `${bold ? 700 : 400} 1000px "${font.replace(/["\\]/g, '')}"`; const w = WEIGHTS.reduce((s, [c, n]) => s + pen.measureText(c).width * n, 0) / WEIGHTS.reduce((s, [, n]) => s + n, 0) / 1000; seen.set(key, w); return w;
}
/** Points between letters for Publisher's value, where 1000 is normal. */
export const spacingOf = (value, r) => Math.round((value / 1000 - 1) * averageWidth(r.font, r.b) * r.size * 100) / 100;
export const trackingOf = (r) => Math.min(6000, Math.max(1, Math.round((1 + (r.spacing || 0) / (averageWidth(r.font, r.b) * r.size)) * 1000)));
