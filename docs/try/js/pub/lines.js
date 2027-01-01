/* How far apart Publisher and PressForge set lines of text. SPDX-License-Identifier: AGPL-3.0-only
 * PressForge draws single spacing at the font's own line height, and any other spacing as that many times 1.2 letter sizes.
 * Publisher multiplies a line height of its own, which for about 50 common fonts (Arial, Georgia, Segoe UI...) is smaller than the font's.
 * So the number is converted when a .pub file is opened and when it is saved, and the lines stand equally far apart in both programs. */

// Line height for letters of size 1, measured in Publisher 2016. After a slash: what PressForge uses for single spacing, where that differs.
const TABLE = new Map(`Agency FB 1.184|Algerian 1.32|Arial 1.088/1.15|Arial Black 1.07/1.41|Arial Narrow 1.147|Arial Rounded MT Bold 1.157|Arial Unicode MS 1.743/1.34|Bahnschrift 1.2|
Bahnschrift Condensed 1.2|Bahnschrift Light 1.2|Bahnschrift Light Condensed 1.2|Bahnschrift Light SemiCondensed 1.2|Bahnschrift SemiBold 1.2|
Bahnschrift SemiBold Condensed 1.2|Bahnschrift SemiBold SemiConden 1.2|Bahnschrift SemiCondensed 1.2|Bahnschrift SemiLight 1.2|Bahnschrift SemiLight Condensed 1.2|
Bahnschrift SemiLight SemiConde 1.2|Baskerville Old Face 1.141|Bauhaus 93 1.46|Bell MT 1.111|Berlin Sans FB 1.099|Berlin Sans FB Demi 1.129|Bernard MT Condensed 1.187|
Blackadder ITC 1.283|Bodoni MT 1.199|Bodoni MT Black 1.168|Bodoni MT Condensed 1.177|Bodoni MT Poster Compressed 1.147|Book Antiqua 1.243|Bookman Old Style 1.174|
Bradley Hand ITC 1.247|Britannic Bold 1.108|Broadway 1.133|Brush Script MT 1.227|Calibri 1.221|Calibri Light 1.221|Californian FB 1.136|Calisto MT 1.154|Cambria 1.172|
Cambria Math 1.172|Candara 1.221|Candara Light 1.221|Cascadia Code 1.162|Cascadia Code ExtraLight 1.162|Cascadia Code Light 1.162|Cascadia Code SemiBold 1.162|
Cascadia Code SemiLight 1.162|Cascadia Mono 1.162|Cascadia Mono ExtraLight 1.162|Cascadia Mono Light 1.162|Cascadia Mono SemiBold 1.162|Cascadia Mono SemiLight 1.162|
Castellar 1.206|Centaur 1.14|Century 1.202|Century Gothic 1.226|Century Schoolbook 1.202|Chiller 1.154|Colonna MT 1.057|Comic Sans MS 1.075/1.394|Consolas 1.171|
Constantia 1.221|Cooper Black 1.147|Copperplate Gothic Bold 1.113|Copperplate Gothic Light 1.099|Corbel 1.208/1.221|Corbel Light 1.208/1.221|Courier New 1.133|
Curlz MT 1.327|Dubai 1.688|Dubai Light 1.688|Dubai Medium 1.688|Ebrima 1.358|Edwardian Script ITC 1.177|Elephant 1.29|Engravers MT 1.165|Eras Bold ITC 1.158|
Eras Demi ITC 1.149|Eras Light ITC 1.134|Eras Medium ITC 1.141|Felix Titling 1.169|Footlight MT Light 1.056|Forte 1.358|Franklin Gothic Book 1.134|
Franklin Gothic Demi 1.134|Franklin Gothic Demi Cond 1.134|Franklin Gothic Heavy 1.134|Franklin Gothic Medium 1.134|Franklin Gothic Medium Cond 1.134|
Freestyle Script 1.178|French Script MT 1.139|Gabriola 1.7|Gadugi 1.33|Garamond 1.125|Georgia 1.07/1.136|Gigi 1.382|Gill Sans MT 1.159|Gill Sans MT Condensed 1.204|
Gill Sans MT Ext Condensed Bold 1.197|Gill Sans Ultra Bold 1.246|Gill Sans Ultra Bold Condensed 1.245|Gloucester MT Extra Condensed 1.163|Goudy Old Style 1.201|
Goudy Stout 1.368|Haettenschweiler 1.067|Harlow Solid Italic 1.263|Harrington 1.176|High Tower Text 1.164|Impact 1.07/1.22|Imprint MT Shadow 1.178|Informal Roman 1.2|
Ink Free 1.238|Jokerman 1.512|Juice ITC 1.189|Kristen ITC 1.36|Kunstler Script 1.094|Leelawadee 1.195|Leelawadee UI 1.33|Leelawadee UI Semilight 1.33|Lucida Bright 1.178|
Lucida Calligraphy 1.361|Lucida Console 1|Lucida Fax 1.178|Lucida Handwriting 1.379|Lucida Sans 1.178|Lucida Sans Typewriter 1.174|Lucida Sans Unicode 1.537|
MS Gothic 1.3/1|MS PGothic 1.3/1|MS Reference Sans Serif 1.215|MS UI Gothic 1.3/1|MV Boli 1.611|Magneto 1.211|Maiandra GD 1.199|Malgun Gothic 1.729/1.33|
Malgun Gothic Semilight 1.729|Matura MT Script Capitals 1.33|Microsoft Himalaya 1|Microsoft JhengHei 1.729/1.33|Microsoft JhengHei Light 1.729/1.33|
Microsoft JhengHei UI 1.652/1.27|Microsoft JhengHei UI Light 1.652/1.27|Microsoft New Tai Lue 1.308|Microsoft PhagsPa 1.279|Microsoft Sans Serif 1.07/1.131|
Microsoft Tai Le 1.272|Microsoft Uighur 1.081|Microsoft YaHei 1.715/1.32|Microsoft YaHei Light 1.729/1.33|Microsoft YaHei UI 1.652/1.27|
Microsoft YaHei UI Light 1.708/1.313|Microsoft Yi Baiti 1.027|MingLiU-ExtB 1.561/1.199|MingLiU_HKSCS-ExtB 1.561/1.199|MingLiU_MSCS-ExtB 1.561/1.199|Mistral 1.218|
Modern No. 20 1.07|Mongolian Baiti 1.153|Monotype Corsiva 1.122|Myanmar Text 1.861|NSimSun 1.484/1.141|Niagara Engraved 1.071|Niagara Solid 1.071|Nirmala Text 1.862|
Nirmala Text Semilight 1.862|Nirmala UI 1.07/1.33|Nirmala UI Semilight 1.07|OCR A Extended 1.035|Old English Text MT 1.219|Onyx 1.147|PMingLiU-ExtB 1.561/1.199|
Palace Script MT 0.926|Palatino Linotype 1.349|Papyrus 1.574|Parchment 1.068|Perpetua 1.146|Perpetua Titling MT 1.183|Playbill 1.011|Poor Richard 1.126|Pristina 1.311|
Rage Italic 1.256|Ravie 1.332|Rockwell 1.174|Rockwell Condensed 1.176|Rockwell Extra Bold 1.174|Script MT Bold 1.204|Segoe Print 1.765|Segoe Script 1.07/1.584|
Segoe UI 1.07/1.33|Segoe UI Black 1.33|Segoe UI Emoji 1.33|Segoe UI Historic 1.33|Segoe UI Light 1.07/1.33|Segoe UI Semibold 1.07/1.33|Segoe UI Semilight 1.07|
Segoe UI Symbol 1.33|Segoe UI Variable Display 1.068/1.33|Segoe UI Variable Display Light 1.068/1.33|Segoe UI Variable Display Semib 1.068|
Segoe UI Variable Display Semil 1.068|Segoe UI Variable Small 1.068/1.33|Segoe UI Variable Small Light 1.068/1.33|Segoe UI Variable Small Semibol 1.068|
Segoe UI Variable Small Semilig 1.068|Segoe UI Variable Text 1.068/1.33|Segoe UI Variable Text Light 1.068/1.33|Segoe UI Variable Text Semibold 1.068/1.33|
Segoe UI Variable Text Semiligh 1.068|Showcard Gothic 1.238|SimSun 1.484/1.141|SimSun-ExtB 1.3/1|SimSun-ExtG 1.3/1|Sitka Banner 1.25|Sitka Banner Semibold 1.25|
Sitka Display 1.25|Sitka Display Semibold 1.25|Sitka Heading 1.25|Sitka Heading Semibold 1.25|Sitka Small 1.25|Sitka Small Semibold 1.25|Sitka Subheading 1.25|
Sitka Subheading Semibold 1.25|Sitka Text 1.25|Sitka Text Semibold 1.25|Snap ITC 1.285|Stencil 1.185|Sylfaen 1.318|Tahoma 1/1.207|Tempus Sans ITC 1.305|
Times New Roman 1.059/1.15|Trebuchet MS 0.942/1.162|Tw Cen MT 1.089|Tw Cen MT Condensed 1.068|Tw Cen MT Condensed Extra Bold 1.083|Verdana 1.07/1.215|Viner Hand ITC 1.614|
Vivaldi 1.22|Vladimir Script 1.212|Wide Latin 1.231|Yu Gothic UI 1.391/1.33|Yu Gothic UI Light 1.391/1.33|Yu Gothic UI Semibold 1.391/1.33|Yu Gothic UI Semilight 1.391`.replace(/\n/g, '').split('|').map((x) => { const [, name, v, c] = /^(.*) ([\d.]+)(?:\/([\d.]+))?$/.exec(x); return [name.toLowerCase(), [+v, +(c ?? v)]]; }));

const seen = new Map();
/** Other fonts: Publisher uses their own line height, as the browser does. */
function own(font) {
  if (seen.has(font)) return seen.get(font); let h = 1.2;
  if (typeof document !== 'undefined' && document.body) { const d = document.createElement('div'); d.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap'; d.style.font = `1000px/normal "${font.replace(/["\\;]/g, '')}"`; d.textContent = 'Hx'; document.body.append(d); h = d.offsetHeight / 1000 || 1.2; d.remove(); }
  seen.set(font, [h, h]); return seen.get(font);
}
const of = (font) => TABLE.get(font.toLowerCase()) ?? own(font);

/** The line heights of a paragraph for letters of its largest size: [Publisher, PressForge]. */
function heights(p) {
  const some = p.runs.filter((r) => r.t && !r.sup), runs = some.length ? some : p.runs.slice(0, 1), big = Math.max(...runs.map((r) => r.size)) || 1, h = [0, 0];
  for (const r of runs) of(r.font).forEach((v, i) => { h[i] = Math.max(h[i], (v * r.size) / big); }); return h;
}

/** PressForge's spacing for a paragraph that has `leading` in the file. Undefined is single spacing. */
export function leadingFromPub(p, leading) {
  if (leading?.pt || !p.runs.length) return leading; const [pub, own] = heights(p), want = (leading?.sp ?? 1) * pub; if (Math.abs(want / own - 1) < 0.0004) return undefined;
  const hundredths = Math.round(want * 100); let sp = Math.round((hundredths / 120) * 100) / 100; if (Math.round(sp * 120) !== hundredths) sp = Math.round((hundredths / 120) * 1e4) / 1e4;
  return { sp: Math.abs(sp - 1) > 0.02 ? sp : want < own ? 0.975 : 1.025 }; // Close to 1 means the font's own height, which is not wanted here.
}

/** What the file must say so that Publisher sets a paragraph's lines as PressForge does. */
export function leadingToPub(p) {
  const l = p.leading; if (l?.pt || !p.runs?.length) return l; const [pub, own] = heights(p), want = l?.sp && Math.abs(l.sp - 1) > 0.02 ? Math.round(l.sp * 120) / 100 : own;
  return Math.abs(want / pub - 1) < 0.0002 ? undefined : { sp: Math.round((want / pub) * 1e4) / 1e4 };
}
