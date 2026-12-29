/* PowerPoint export, so a design can continue in Euro Office, ONLYOFFICE, LibreOffice or PowerPoint. SPDX-License-Identifier: AGPL-3.0-only */
import { lineOf } from './model.js';
import { zip } from './zip.js';
import { PPT_WARP } from './wordart.js';
import { shapePath } from './shapes.js';
import { partOf, trackAt } from './render.js';

let KS = 1; // shrink factor for pages above the 56-inch slide limit
const E = (v) => Math.round(v * 12700), X = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '');
const NS = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/';
const clr = (hex, a = 1) => `<a:srgbClr val="${hex.slice(1, 7)}">${a < 1 ? `<a:alpha val="${Math.round(a * 100000)}"/>` : ''}</a:srgbClr>`;

/** SVG path data (M L H V C A Z, absolute) -> DrawingML custom geometry. */
function geometry(d, w, h) {
  const t = d.match(/[MLHVCAZ]|-?[\d.]+(?:e-?\d+)?/gi) ?? [], paths = []; let i = 0, c = '', x = 0, y = 0, sx = 0, sy = 0, out = '';
  const pt = (a, b) => `<a:pt x="${E(a)}" y="${E(b)}"/>`, n = () => parseFloat(t[i++]);
  while (i < t.length) {
    if (/[a-z]/i.test(t[i])) c = t[i++];
    if (c === 'M') { x = sx = n(); y = sy = n(); out += `<a:moveTo>${pt(x, y)}</a:moveTo>`; c = 'L'; } else if (c === 'L') { x = n(); y = n(); out += `<a:lnTo>${pt(x, y)}</a:lnTo>`; } else if (c === 'H') { x = n(); out += `<a:lnTo>${pt(x, y)}</a:lnTo>`; } else if (c === 'V') { y = n(); out += `<a:lnTo>${pt(x, y)}</a:lnTo>`; }
    else if (c === 'C') { const q = [n(), n(), n(), n(), n(), n()]; out += `<a:cubicBezTo>${pt(q[0], q[1])}${pt(q[2], q[3])}${pt(q[4], q[5])}</a:cubicBezTo>`; x = q[4]; y = q[5]; }
    else if (c === 'A') { const rx = n(), ry = n(); n(); const big = n(), sweep = n(), ex = n(), ey = n(); for (const q of arc(x, y, rx, ry, big, sweep, ex, ey)) out += `<a:cubicBezTo>${pt(q[0], q[1])}${pt(q[2], q[3])}${pt(q[4], q[5])}</a:cubicBezTo>`; x = ex; y = ey; }
    else if (c === 'Z') { out += '<a:close/>'; x = sx; y = sy; c = 'M'; } else i++;
  }
  paths.push(`<a:path w="${Math.max(1, E(w))}" h="${Math.max(1, E(h))}">${out}</a:path>`);
  return `<a:custGeom><a:avLst/><a:gdLst/><a:ahLst/><a:cxnLst/><a:rect l="0" t="0" r="r" b="b"/><a:pathLst>${paths.join('')}</a:pathLst></a:custGeom>`;
}
export function arc(x1, y1, rx, ry, big, sweep, x2, y2) {
  if (!rx || !ry || (x1 === x2 && y1 === y2)) return [[x1, y1, x2, y2, x2, y2]];
  const dx = (x1 - x2) / 2 / rx, dy = (y1 - y2) / 2 / ry, d = Math.hypot(dx, dy); if (d > 1) { rx *= d; ry *= d; }
  const ux = (x1 - x2) / 2 / rx, uy = (y1 - y2) / 2 / ry, q = Math.max(0, 1 / (ux * ux + uy * uy) - 1), k = (big === sweep ? -1 : 1) * Math.sqrt(q), cx = k * uy * rx + (x1 + x2) / 2, cy = -k * ux * ry + (y1 + y2) / 2;
  const a = Math.atan2((y1 - cy) / ry, (x1 - cx) / rx); let t = Math.atan2((y2 - cy) / ry, (x2 - cx) / rx) - a; if (sweep && t < 0) t += 2 * Math.PI; if (!sweep && t > 0) t -= 2 * Math.PI;
  const n = Math.max(1, Math.ceil(Math.abs(t) / (Math.PI / 2) - 1e-6)), s = t / n, f = (4 / 3) * Math.tan(s / 4), out = [];
  for (let i = 0; i < n; i++) { const p = a + i * s, z = p + s; out.push([cx + rx * (Math.cos(p) - f * Math.sin(p)), cy + ry * (Math.sin(p) + f * Math.cos(p)), cx + rx * (Math.cos(z) + f * Math.sin(z)), cy + ry * (Math.sin(z) - f * Math.cos(z)), cx + rx * Math.cos(z), cy + ry * Math.sin(z)]); }
  return out;
}
const line = (l) => (l ? `<a:ln w="${E(l.w)}"><a:solidFill>${clr(l.color, l.alpha ?? 1)}</a:solidFill>${l.dash ? `<a:prstDash val="${l.dash[0] > 2 ? 'dash' : 'sysDot'}"/>` : ''}${l.start ? '<a:headEnd type="triangle"/>' : ''}${l.end ? '<a:tailEnd type="triangle"/>' : ''}</a:ln>` : '<a:ln><a:noFill/></a:ln>');

function paras(list, rel) {
  return (list.length ? list : [{ align: 'left', runs: [{ t: '', font: 'Arial', size: 12, color: '#000000' }] }]).map((p) => {
    const sp = p.leading?.pt ? `<a:lnSpc><a:spcPts val="${Math.round(p.leading.pt * 100)}"/></a:lnSpc>` : p.leading?.sp ? `<a:lnSpc><a:spcPct val="${Math.round(p.leading.sp * 100000)}"/></a:lnSpc>` : '', gap = (k, v) => (v ? `<a:${k}><a:spcPts val="${Math.round(v * 100)}"/></a:${k}>` : '');
    const ind = p.list ? { l: p.left || p.runs[0].size * 1.5, f: -p.runs[0].size * 1.5 } : { l: p.left ?? 0, f: p.first ?? 0 }, bu = p.list ? (p.list.bullet ? `<a:buChar char="${X(/[\uf000-\uf0ff]/.test(p.list.bullet) ? '•' : p.list.bullet)}"/>` : '<a:buAutoNum type="arabicPeriod"/>') : '<a:buNone/>';
    const pr = `<a:pPr algn="${{ left: 'l', right: 'r', center: 'ctr', justify: 'just' }[p.align] ?? 'l'}" marL="${E(Math.max(0, ind.l))}" indent="${E(ind.f)}">${sp}${gap('spcBef', p.before)}${gap('spcAft', p.after)}${bu}</a:pPr>`;
    const rp = (r, tag = 'rPr') => `<a:${tag} lang="en-US" sz="${Math.max(100, Math.round(r.size * KS * 100))}"${r.b ? ' b="1"' : ''}${r.i ? ' i="1"' : ''}${r.u ? ' u="sng"' : ''}${r.strike ? ' strike="sngStrike"' : ''}${r.sup ? ` baseline="${r.sup > 0 ? 30000 : -25000}"` : ''}${r.caps ? ' cap="all"' : r.smallCaps ? ' cap="small"' : ''}${r.spacing ? ` spc="${Math.round(r.spacing * 100)}"` : ''}><a:solidFill>${clr(r.color)}</a:solidFill>${r.highlight ? `<a:highlight>${clr(r.highlight)}</a:highlight>` : ''}<a:latin typeface="${X(r.font)}"/>${r.link && /^(https?|mailto):/i.test(r.link) ? `<a:hlinkClick r:id="${rel('hyperlink', r.link, true)}"/>` : ''}</a:${tag}>`;
    return `<a:p>${pr}${p.runs.map((r) => r.t.split('\n').map((t) => (t ? `<a:r>${rp(r)}<a:t>${X(t)}</a:t></a:r>` : '')).join(`<a:br>${rp(r)}</a:br>`)).join('')}${rp(p.runs.at(-1), 'endParaRPr').replace(/<a:highlight>.*?<\/a:highlight>|<a:hlinkClick[^>]*>/g, '')}</a:p>`;
  }).join('');
}

/** areaOf(page) gives the exported area; all slides share the first page's size. */
export async function exportPptx(doc, areaOf) {
  const files = { '[Content_Types].xml': '' }, slides = [], a0 = areaOf(doc.pages[0], doc), k0 = Math.min(1, 4032 / Math.max(a0.w, a0.h)), media = {}; let id = 1; KS = k0;
  const picture = async (key) => {
    if (media[key]) return media[key]; let { mime, data } = doc.images[key] ?? {}; if (!data) return null;
    if (!['image/png', 'image/jpeg', 'image/gif'].includes(mime)) { const im = new Image(), u = URL.createObjectURL(new Blob([data], { type: mime })); im.src = u; try { await im.decode(); } catch { return null; } finally { setTimeout(() => URL.revokeObjectURL(u), 1000); } const c = document.createElement('canvas'), z = Math.max(1, 1200 / Math.max(im.naturalWidth || 300, im.naturalHeight || 300)); c.width = (im.naturalWidth || 300) * z; c.height = (im.naturalHeight || 300) * z; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); data = new Uint8Array(await (await new Promise((ok) => c.toBlob(ok))).arrayBuffer()); mime = 'image/png'; }
    const path = `media/image${Object.keys(media).length + 1}.${{ 'image/png': 'png', 'image/jpeg': 'jpeg', 'image/gif': 'gif' }[mime]}`; files['ppt/' + path] = data; return (media[key] = '../' + path);
  };
  for (const pg of doc.pages) {
    const rels = [`<Relationship Id="rId1" Type="${REL}slideLayout" Target="../slideLayouts/slideLayout1.xml"/>`], rel = (type, target, ext) => { const r = 'rId' + (rels.length + 1); rels.push(`<Relationship Id="${r}" Type="${REL}${type}" Target="${X(target)}"${ext ? ' TargetMode="External"' : ''}/>`); return r; };
    const blip = async (key) => { const p = await picture(key); return p && rel('image', p); };
    const fill = async (f) => { if (!f) return '<a:noFill/>'; if (f.type === 'solid') return `<a:solidFill>${clr(f.color, f.alpha ?? 1)}</a:solidFill>`; if (f.type === 'gradient') return `<a:gradFill rotWithShape="1"><a:gsLst>${[...f.stops].sort((a, b) => a.p - b.p).map((s) => `<a:gs pos="${Math.round(s.p * 1000)}">${clr(s.color, s.alpha ?? 1)}</a:gs>`).join('')}</a:gsLst>${f.kind === 'radial' ? '<a:path path="circle"><a:fillToRect l="50000" t="50000" r="50000" b="50000"/></a:path>' : `<a:lin ang="${((((90 - (f.angle ?? 0)) % 360) + 360) % 360) * 60000}" scaled="0"/>`}</a:gradFill>`; const r = await blip(f.img); return r ? `<a:blipFill><a:blip r:embed="${r}"/>${f.tile ? '<a:tile/>' : '<a:stretch><a:fillRect/></a:stretch>'}</a:blipFill>` : '<a:noFill/>'; };
    const area = areaOf(pg, doc), draw = async (o, ox, oy) => {
      if (o.hidden) return ''; const n = ++id, nm = X(o.name ?? o.type), xf = (t = 'a:xfrm', extra = '') => `<${t} rot="${Math.round((o.rot ?? 0) * 60000)}"${o.flipH && !o.story ? ' flipH="1"' : ''}${o.flipV && !o.story ? ' flipV="1"' : ''}><a:off x="${E((o.x - ox) * k0)}" y="${E((o.y - oy) * k0)}"/><a:ext cx="${Math.max(0, E(o.w * k0))}" cy="${Math.max(0, E(o.h * k0))}"/>${extra}</${t}>`;
      if (o.type === 'group') { let kids = ''; for (const c of o.children) kids += await draw(c, 0, 0); return `<p:grpSp><p:nvGrpSpPr><p:cNvPr id="${n}" name="${nm}"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr>${xf('a:xfrm', `<a:chOff x="0" y="0"/><a:chExt cx="${E(o.w * k0)}" cy="${E(o.h * k0)}"/>`)}</p:grpSpPr>${kids}</p:grpSp>`; }
      if (o.type === 'table') {
        const b = (x) => ['L', 'R', 'T', 'B'].map((s) => { const g = x && lineOf(o, x, s.toLowerCase()); return g ? `<a:ln${s} w="${E(g.w)}"><a:solidFill>${clr(g.color)}</a:solidFill></a:ln${s}>` : `<a:ln${s}><a:noFill/></a:ln${s}>`; }).join(''); let rows = '';
        for (let r = 0; r < o.rows.length; r++) { rows += `<a:tr h="${E(o.rows[r] * k0)}">`; for (let c = 0; c < o.cols.length; c++) { const x = o.cells.find((q) => r >= q.r && r < q.r + q.rs && c >= q.c && c < q.c + q.cs), lead = x && x.r === r && x.c === c; rows += `<a:tc${lead && x.cs > 1 ? ` gridSpan="${x.cs}"` : ''}${lead && x.rs > 1 ? ` rowSpan="${x.rs}"` : ''}${x && !lead && x.c < c ? ' hMerge="1"' : ''}${x && !lead && x.r < r ? ' vMerge="1"' : ''}><a:txBody><a:bodyPr/><a:lstStyle/>${paras(lead ? x.paras : [], rel)}</a:txBody><a:tcPr marL="38100" marR="38100" marT="38100" marB="38100">${b(x)}${lead && x.fill ? `<a:solidFill>${clr(x.fill)}</a:solidFill>` : '<a:noFill/>'}</a:tcPr></a:tc>`; } rows += '</a:tr>'; }
        return `<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="${n}" name="${nm}"/><p:cNvGraphicFramePr/><p:nvPr/></p:nvGraphicFramePr>${xf('p:xfrm')}<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table"><a:tbl><a:tblPr/><a:tblGrid>${o.cols.map((v) => `<a:gridCol w="${E(v * k0)}"/>`).join('')}</a:tblGrid>${rows}</a:tbl></a:graphicData></a:graphic></p:graphicFrame>`;
      }
      const geo = shapePath(o.shape ?? 1, o.adj, o.custom, o.w, o.h), gx = o.shape === 1 || o.shape === 202 || o.type === 'wordart' ? '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>' : o.shape === 20 ? '<a:prstGeom prst="line"><a:avLst/></a:prstGeom>' : geometry(geo.d, o.w, o.h);
      const sh = o.shadow ? `<a:effectLst><a:outerShdw blurRad="${E(o.shadow.blur ?? 0)}" dist="${E(Math.hypot(o.shadow.x, o.shadow.y))}" dir="${Math.round((((Math.atan2(o.shadow.y, o.shadow.x) * 180) / Math.PI + 360) % 360) * 60000)}" rotWithShape="0">${clr(o.shadow.color, o.shadow.alpha ?? 1)}</a:outerShdw></a:effectLst>` : '';
      if (o.type === 'image') { const r = await blip(o.img); if (r) { const c = o.crop ?? [0, 0, 0, 0]; return `<p:pic><p:nvPicPr><p:cNvPr id="${n}" name="${nm}"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="${r}">${o.opacity < 1 ? `<a:alphaModFix amt="${Math.round(o.opacity * 100000)}"/>` : ''}</a:blip><a:srcRect l="${Math.round(c[2] * 1e5)}" t="${Math.round(c[0] * 1e5)}" r="${Math.round(c[3] * 1e5)}" b="${Math.round(c[1] * 1e5)}"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr>${xf()}${gx}${line(o.line)}${sh}</p:spPr></p:pic>`; } }
      const i = o.inset ?? [3, 3, 3, 3], wa = o.type === 'wordart' && [{ align: 'center', runs: [{ t: o.wordArt.text, font: o.wordArt.font, b: o.wordArt.bold, i: o.wordArt.italic, size: (o.h * 0.75) / o.wordArt.text.split('\n').length, color: o.fill?.color ?? o.fill?.stops?.[0].color ?? '#000000' }] }];
      const body = o.story || wa ? `<p:txBody><a:bodyPr wrap="${wa ? 'none' : 'square'}" lIns="${E(i[0])}" tIns="${E(i[1])}" rIns="${E(i[2])}" bIns="${E(i[3])}" anchor="${{ middle: 'ctr', bottom: 'b' }[wa ? 'middle' : o.valign] ?? 't'}"${o.columns > 1 ? ` numCol="${o.columns}" spcCol="${E(o.gap ?? 12)}"` : ''}>${wa && PPT_WARP[o.shape] ? `<a:prstTxWarp prst="text${PPT_WARP[o.shape]}"><a:avLst/></a:prstTxWarp>` : ''}<a:normAutofit/></a:bodyPr><a:lstStyle/>${paras(wa || partOf(doc, o), rel)}</p:txBody>` : '<p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:endParaRPr lang="en-US"/></a:p></p:txBody>';
      return `<p:sp><p:nvSpPr><p:cNvPr id="${n}" name="${nm}"/><p:cNvSpPr${o.type === 'text' ? ' txBox="1"' : ''}/><p:nvPr/></p:nvSpPr><p:spPr>${xf()}${gx}${wa || geo.open ? '<a:noFill/>' : await fill(o.fill)}${wa ? '' : line(o.line ?? o.sides?.find(Boolean))}${sh}</p:spPr>${body}</p:sp>`;
    };
    const master = doc.masters.find((m) => m.id === pg.master); let body = ''; for (const o of [...(master?.objects ?? []), ...pg.objects]) body += await draw(o, area.x, area.y);
    const bg = pg.bg ?? master?.bg, bgx = bg ? `<p:bg><p:bgPr>${await fill(bg)}<a:effectLst/></p:bgPr></p:bg>` : '', i = slides.push(1);
    files[`ppt/slides/slide${i}.xml`] = `${HEAD}<p:sld ${NS}><p:cSld>${bgx}${tree(body)}</p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`; files[`ppt/slides/_rels/slide${i}.xml.rels`] = relsXml(rels);
  }
  const W = E(a0.w * k0), H = E(a0.h * k0), ct = 'application/vnd.openxmlformats-officedocument.presentationml.';
  files['[Content_Types].xml'] = `${HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpeg" ContentType="image/jpeg"/><Default Extension="gif" ContentType="image/gif"/><Override PartName="/ppt/presentation.xml" ContentType="${ct}presentation.main+xml"/><Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="${ct}slideMaster+xml"/><Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="${ct}slideLayout+xml"/><Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>${slides.map((_, i) => `<Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="${ct}slide+xml"/>`).join('')}</Types>`;
  files['_rels/.rels'] = relsXml([`<Relationship Id="rId1" Type="${REL}officeDocument" Target="ppt/presentation.xml"/>`]);
  files['ppt/presentation.xml'] = `${HEAD}<p:presentation ${NS}><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>${slides.map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 2}"/>`).join('')}</p:sldIdLst><p:sldSz cx="${Math.max(914400, W)}" cy="${Math.max(914400, H)}"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`;
  files['ppt/_rels/presentation.xml.rels'] = relsXml([`<Relationship Id="rId1" Type="${REL}slideMaster" Target="slideMasters/slideMaster1.xml"/>`, ...slides.map((_, i) => `<Relationship Id="rId${i + 2}" Type="${REL}slide" Target="slides/slide${i + 1}.xml"/>`), `<Relationship Id="rId${slides.length + 2}" Type="${REL}theme" Target="theme/theme1.xml"/>`]);
  files['ppt/slideMasters/slideMaster1.xml'] = `${HEAD}<p:sldMaster ${NS}><p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:effectLst/></p:bgPr></p:bg>${tree('')}</p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst></p:sldMaster>`;
  files['ppt/slideMasters/_rels/slideMaster1.xml.rels'] = relsXml([`<Relationship Id="rId1" Type="${REL}slideLayout" Target="../slideLayouts/slideLayout1.xml"/>`, `<Relationship Id="rId2" Type="${REL}theme" Target="../theme/theme1.xml"/>`]);
  files['ppt/slideLayouts/slideLayout1.xml'] = `${HEAD}<p:sldLayout ${NS} type="blank"><p:cSld name="Blank">${tree('')}</p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`;
  files['ppt/slideLayouts/_rels/slideLayout1.xml.rels'] = relsXml([`<Relationship Id="rId1" Type="${REL}slideMaster" Target="../slideMasters/slideMaster1.xml"/>`]);
  const pal = [...doc.palette, '#17181f', '#ffffff', '#5f616d', '#fff1e6', '#cf3816', '#ffc53d', '#2f5fd0', '#8ecae6', '#5f616d', '#17181f'].slice(0, 12), names = ['accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6'], rep = (x) => x.repeat(3);
  files['ppt/theme/theme1.xml'] = `${HEAD}<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="PressForge"><a:themeElements><a:clrScheme name="PressForge"><a:dk1><a:srgbClr val="000000"/></a:dk1><a:lt1><a:srgbClr val="FFFFFF"/></a:lt1><a:dk2><a:srgbClr val="1F1A24"/></a:dk2><a:lt2><a:srgbClr val="F3E9F0"/></a:lt2>${names.map((x, i) => `<a:${x}>${clr(pal[i])}</a:${x}>`).join('')}<a:hlink><a:srgbClr val="3B5B92"/></a:hlink><a:folHlink><a:srgbClr val="6B6470"/></a:folHlink></a:clrScheme><a:fontScheme name="PressForge"><a:majorFont><a:latin typeface="Segoe UI"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont><a:minorFont><a:latin typeface="Segoe UI"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont></a:fontScheme><a:fmtScheme name="PressForge"><a:fillStyleLst>${rep('<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>')}</a:fillStyleLst><a:lnStyleLst>${rep('<a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln>')}</a:lnStyleLst><a:effectStyleLst>${rep('<a:effectStyle><a:effectLst/></a:effectStyle>')}</a:effectStyleLst><a:bgFillStyleLst>${rep('<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>')}</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>`;
  return zip(files);
}
const tree = (body) => `<p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>${body}</p:spTree>`;
const relsXml = (list) => `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${list.join('')}</Relationships>`;
export { trackAt };
