/* Descriptions of pictures, for people who listen to a design with a screen reader. SPDX-License-Identifier: AGPL-3.0-only */
import { payload } from './qr.js';
import { BARS, barText } from './barcode.js';

const CHART = { columns: 'Column chart', bars: 'Bar chart', lines: 'Line chart', area: 'Area chart', pie: 'Pie chart', ring: 'Ring chart', stack: 'Stacked column chart' };
/** Says what a QR code, chart, barcode or WordArt shows, from what it was made of. Empty for anything else. */
export function ownWords(o) {
  if (o.wordArt) return o.wordArt.text.replace(/\s+/g, ' ').trim();
  if (o.bar) return `Barcode: ${barText(o.bar).text ?? ''}, ${BARS[o.bar.kind][0]}`;
  if (o.qr) { const f = o.qr.f ?? {}; return `QR code: ${{ wifi: `joins the Wi-Fi network ${f.ssid ?? ''}`, contact: `contact details of ${f.name || f.org || ''}`, mail: `email to ${f.mail ?? ''}`, phone: `phone number ${f.tel ?? ''}` }[o.qr.kind] ?? payload(o.qr).slice(0, 200)}`; }
  if (o.chart) { const c = o.chart, S = ['pie', 'ring'].includes(c.kind) ? c.series.slice(0, 1) : c.series, say = (v) => `${c.pre ?? ''}${v}${c.post ?? ''}`; return `${CHART[c.kind] ?? 'Chart'}${c.title ? `, ${c.title}` : ''}. ${S.map((s) => `${S.length > 1 ? `${s.name}: ` : ''}${c.cats.map((t, i) => (s.v[i] === null || s.v[i] === undefined ? null : `${t} ${say(s.v[i])}`)).filter(Boolean).join(', ')}`).join('. ')}.`.slice(0, 1500); }
  return '';
}
/** Things a reader cannot make out without words. */
export const isPicture = (o) => o.type === 'image' || !!(o.qr || o.chart || o.bar || o.wordArt);
/** The description that goes into files. '' for decoration, null when something still needs one. */
export const altOf = (o) => (o.deco ? '' : o.alt?.trim() || ownWords(o) || (isPicture(o) ? null : ''));
