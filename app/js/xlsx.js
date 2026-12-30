/* Reads the words and numbers of an Excel workbook, as they look in Excel as far as possible. SPDX-License-Identifier: AGPL-3.0-only */
import { unzip } from './zip.js';
const kids = (e, n) => [...(e?.getElementsByTagNameNS('*', n) ?? [])], dec = new TextDecoder();
const DATE = new Set([14, 15, 16, 17, 22, 27, 30, 36, 50, 57]), TIME = new Set([18, 19, 20, 21, 45, 46, 47]);
/** Signs written around a number, such as a currency or " kg". */
function signs(code) { const m = code.split(';')[0].replace(/\[\$([^\]-]*)[^\]]*\]/g, '$1').replace(/\[[^\]]*\]|[_*]./g, '').match(/^([^#0?]*)[#0?](?:.*[#0?])?([^#0?]*)$/), say = (s) => s.replace(/"([^"]*)"|\\(.)/g, '$1$2'); return m ? [say(m[1]), say(m[2])] : ['', '']; }
function look(v, fmt, y1904) {
  const { id, code = '' } = fmt ?? {}, bare = code.replace(/"[^"]*"|\\.|\[[^\]]*\]/g, ''), day = DATE.has(id) || /[dy]/i.test(bare), time = TIME.has(id) || id === 22 || /[hs]/i.test(bare);
  if ((day || time) && v >= 0 && v < 2958466) { const d = new Date(Math.round(((y1904 ? v + 1462 : v) - 25569) * 86400) * 1000), z = { timeZone: 'UTC' }; return [day && d.toLocaleDateString([], z), time && d.toLocaleTimeString([], { ...z, hour: '2-digit', minute: '2-digit' })].filter(Boolean).join(' '); }
  if (/^0{2,}$/.test(bare)) return String(Math.round(v)).padStart(bare.length, '0'); const n = parseFloat(v.toPrecision(15)), places = bare.match(/\.(0+)/)?.[1].length ?? (id === 2 || id === 4 || id === 10 ? 2 : id === 1 || id === 3 || id === 9 ? 0 : null), pct = id === 9 || id === 10 || /%/.test(bare);
  if (pct) return (n * 100).toFixed(places ?? 0) + '%'; const [before, after] = signs(code), sign = before && n < 0 ? '-' : '', size = sign ? -n : n; if (places === null && !/#,##0/.test(bare)) return sign + before + size + after; return sign + before + size.toLocaleString([], { minimumFractionDigits: places ?? 0, maximumFractionDigits: places ?? 0, useGrouping: id === 3 || id === 4 || /#,##0/.test(bare) }) + after;
}
/** [{name, rows}] for every sheet that holds something. */
export async function readXlsx(u8) {
  const f = await unzip(u8), xml = (p) => (f[p] ? new DOMParser().parseFromString(dec.decode(f[p]), 'application/xml') : null), book = xml('xl/workbook.xml'); if (!book) throw new Error('This is not an Excel workbook.');
  const rels = new Map(kids(xml('xl/_rels/workbook.xml.rels'), 'Relationship').map((r) => [r.getAttribute('Id'), r.getAttribute('Target').replace(/^\/?(xl\/)?/, 'xl/')])), text = (e) => kids(e, 't').filter((t) => t.parentNode.localName !== 'rPh').map((t) => t.textContent).join('');
  const strings = kids(xml('xl/sharedStrings.xml'), 'si').map(text), st = xml('xl/styles.xml'), codes = new Map(kids(st, 'numFmt').map((n) => [+n.getAttribute('numFmtId'), n.getAttribute('formatCode')])), formats = kids(kids(st, 'cellXfs')[0], 'xf').map((x) => { const id = +x.getAttribute('numFmtId'); return { id, code: codes.get(id) }; }), y1904 = /^(1|true)$/.test(kids(book, 'workbookPr')[0]?.getAttribute('date1904') ?? ''), out = [];
  for (const s of kids(book, 'sheet')) {
    if (s.getAttribute('state')?.includes('idden')) continue; const id = [...s.attributes].find((a) => a.localName === 'id' && a.name.includes(':'))?.value, sheet = xml(rels.get(id)); if (!sheet) continue; const rows = []; let r = -1;
    for (const row of kids(sheet, 'row')) {
      r = row.hasAttribute('r') ? +row.getAttribute('r') - 1 : r + 1; if (r > 20000) break; const line = []; let c = -1;
      for (const cell of kids(row, 'c')) { const ref = cell.getAttribute('r')?.match(/^[A-Z]+/)?.[0]; c = ref ? [...ref].reduce((n, x) => n * 26 + x.charCodeAt(0) - 64, 0) - 1 : c + 1; if (c > 500) break; const t = cell.getAttribute('t'), v = kids(cell, 'v')[0]?.textContent ?? ''; line[c] = t === 's' ? strings[+v] ?? '' : t === 'inlineStr' ? text(cell) : t === 'b' ? (v === '1' ? 'TRUE' : 'FALSE') : t === 'str' || t === 'e' || t === 'd' || v === '' || !Number.isFinite(+v) ? v : look(+v, formats[+cell.getAttribute('s')], y1904); }
      rows[r] = Array.from(line, (x) => x ?? '');
    }
    const full = Array.from(rows, (x) => x ?? []); if (full.some((x) => x.some((v) => v.trim()))) out.push({ name: s.getAttribute('name'), rows: full });
  }
  if (!out.length) throw new Error('That workbook is empty.'); return out;
}
