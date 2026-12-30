/* Notes the finished size and the bleed inside a PDF, where printing companies look for them. SPDX-License-Identifier: AGPL-3.0-only */
/**
 * trim: [x, y, w, h] from the top left of every page, bleed: points around it. The original bytes stay as they are; new page entries are added
 * behind them, which is how PDF files are meant to be updated. Anything unexpected gives back the file untouched.
 */
exports.addBoxes = (pdf, { trim, bleed = 0 }) => {
  const s = pdf.toString('latin1'), from = s.lastIndexOf('startxref'), prev = +s.slice(from + 9).match(/\d+/)?.[0], tail = s.lastIndexOf('trailer'); if (from < 0 || tail < 0 || !Number.isFinite(prev) || !s.startsWith('xref', prev)) return pdf;
  const dict = s.slice(tail, from), size = +dict.match(/\/Size\s+(\d+)/)?.[1], keep = ['Root', 'Info'].map((k) => dict.match(new RegExp(`/${k}\\s+\\d+\\s+\\d+\\s+R`))?.[0]).filter(Boolean), id = dict.match(/\/ID\s*\[[^\]]*\]/)?.[0]; if (!size || !keep.length) return pdf;
  const n = (v) => String(Math.round(v * 1000) / 1000), parts = [], refs = []; let at = pdf.length + 1; // a line break goes first
  for (const m of s.matchAll(/(?:^|[\r\n])(\d+) (\d+) obj\s*(<<[\s\S]*?)endobj/g)) {
    if (!/\/Type\s*\/Page(?![\w])/.test(m[3])) continue; const box = m[3].match(/\/MediaBox\s*\[\s*([\d.-]+)\s+([\d.-]+)\s+([\d.-]+)\s+([\d.-]+)\s*\]/); if (!box || /\/TrimBox/.test(m[3])) return pdf;
    const [, x0, , , y1] = box.map(Number), rect = (e) => `[${[x0 + trim[0] - e, y1 - trim[1] - trim[3] - e, x0 + trim[0] + trim[2] + e, y1 - trim[1] + e].map(n).join(' ')}]`, end = box.index + box[0].length, body = `${m[1]} ${m[2]} obj\n${m[3].slice(0, end)}\n/TrimBox ${rect(0)}\n/BleedBox ${rect(bleed)}${m[3].slice(end)}endobj\n`;
    refs.push([+m[1], +m[2], at]); parts.push(body); at += body.length;
  }
  if (!refs.length) return pdf; refs.sort((a, b) => a[0] - b[0]);
  const xref = 'xref\n' + refs.map(([o, g, p]) => `${o} 1\n${String(p).padStart(10, '0')} ${String(g).padStart(5, '0')} n \n`).join(''), end = `${xref}trailer\n<</Size ${size}\n${keep.join('\n')}${id ? '\n' + id : ''}\n/Prev ${prev}>>\nstartxref\n${at}\n%%EOF\n`;
  return Buffer.concat([pdf, Buffer.from('\n' + parts.join('') + end, 'latin1')]);
};
