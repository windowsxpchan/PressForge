/* What a slideshow adds to a design: how slides change, how things appear on them, notes and timing, and the same for PowerPoint.
 * Kept on the page as trans, notes, auto and skip, and on an object as anim. SPDX-License-Identifier: AGPL-3.0-only */
export const TRANS = { none: 'None', fade: 'Fade', push: 'Push', cover: 'Cover', wipe: 'Wipe', split: 'Split', zoom: 'Zoom', circle: 'Circle' };
export const ANIMS = { fade: 'Fade in', rise: 'Rise up', fly: 'Fly in from the left', zoom: 'Zoom in', wipe: 'Wipe in' };
export const transOf = (p) => ({ type: TRANS[p.trans?.type] ? p.trans.type : 'none', ms: Math.min(5000, Math.max(100, +p.trans?.ms || 600)) });
/** The things that appear one after another, in order. */
export const animated = (p) => p.objects.filter((o) => ANIMS[o.anim?.type] && !o.hidden).map((o, i) => [o, i]).sort((a, b) => (a[0].anim.n ?? 1e6) - (b[0].anim.n ?? 1e6) || a[1] - b[1]).map((x) => x[0]);
/** Steps of a slide. The first has what comes by itself; each further one waits for a click. A step is a list of things that follow each other. */
export function steps(p) { const out = [[]]; for (const o of animated(p)) { if (o.anim.on === 'click') out.push([o]); else out.at(-1).push(o); } return out; }
export const animMs = (o) => Math.min(5000, Math.max(100, +o.anim?.ms || 500));
/** Gives the things on a slide a fresh order. */
export const number = (list) => list.forEach((o, i) => { o.anim.n = i + 1; });
export const hasShow = (doc) => doc.pages.some((p) => p.notes || p.skip || p.auto || (p.trans && p.trans.type !== 'none') || p.objects.some((o) => o.anim));

// ---- PowerPoint ----------------------------------------------------------------------------------
const PPT = { fade: '<p:fade/>', push: '<p:push dir="l"/>', cover: '<p:cover dir="l"/>', wipe: '<p:wipe dir="l"/>', split: '<p:split orient="vert" dir="out"/>', zoom: '<p:zoom dir="in"/>', circle: '<p:circle/>' };
export function pptTrans(p) {
  const t = transOf(p), adv = p.auto > 0 ? ` advTm="${Math.round(p.auto * 1000)}"` : ''; if (t.type === 'none') return adv ? `<p:transition${adv}/>` : ''; const spd = t.ms <= 500 ? 'fast' : t.ms <= 1000 ? 'med' : 'slow', at = (x) => `<p:transition spd="${spd}"${x}${adv}>${PPT[t.type]}</p:transition>`;
  return `<mc:AlternateContent xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006"><mc:Choice xmlns:p14="http://schemas.microsoft.com/office/powerpoint/2010/main" Requires="p14">${at(` p14:dur="${t.ms}"`)}</mc:Choice><mc:Fallback>${at('')}</mc:Fallback></mc:AlternateContent>`;
}
/** idOf gives the shape number a thing has on the PowerPoint slide. */
export function pptTiming(p, idOf) {
  let id = 2; const all = steps(p); if (!all.some((s) => s.length)) return ''; const cond = (d) => `<p:stCondLst><p:cond delay="${d}"/></p:stCondLst>`, texts = [];
  const effect = (o, first) => {
    const spid = idOf(o), d = animMs(o), tgt = `<p:tgtEl><p:spTgt spid="${spid}"/></p:tgtEl>`, bh = (attr, dur = d, x = '') => `<p:cBhvr${x}><p:cTn id="${++id}" dur="${dur}"${dur === 1 ? ` fill="hold">${cond(0)}</p:cTn>` : '/>'}${tgt}${attr ? `<p:attrNameLst><p:attrName>${attr}</p:attrName></p:attrNameLst>` : ''}</p:cBhvr>`;
    const [preset, sub] = { fade: [10, 0], rise: [42, 0], fly: [2, 8], zoom: [23, 16], wipe: [22, 8] }[o.anim.type], own = ++id, show = `<p:set>${bh('style.visibility', 1)}<p:to><p:strVal val="visible"/></p:to></p:set>`, soft = (f) => `<p:animEffect transition="in" filter="${f}">${bh()}</p:animEffect>`;
    const run = (attr, a, b) => `<p:anim calcmode="lin" valueType="num">${bh(attr, d, ' additive="base"').replace('/>', ' fill="hold"/>')}<p:tavLst><p:tav tm="0"><p:val><p:strVal val="${a}"/></p:val></p:tav><p:tav tm="100000"><p:val><p:strVal val="${b}"/></p:val></p:tav></p:tavLst></p:anim>`;
    const act = { fade: () => soft('fade'), rise: () => soft('fade') + run('ppt_x', '#ppt_x', '#ppt_x') + run('ppt_y', '#ppt_y+.1', '#ppt_y'), fly: () => run('ppt_x', '0-#ppt_w/2', '#ppt_x') + run('ppt_y', '#ppt_y', '#ppt_y'), zoom: () => run('ppt_w', '0', '#ppt_w') + run('ppt_h', '0', '#ppt_h'), wipe: () => soft('wipe(left)') }[o.anim.type](), text = ['text', 'shape'].includes(o.type); if (text) texts.push([spid, o]);
    return `<p:par><p:cTn id="${own}" presetID="${preset}" presetClass="entr" presetSubtype="${sub}" fill="hold"${text ? ' grpId="0"' : ''} nodeType="${first ? 'clickEffect' : 'afterEffect'}">${cond(0)}<p:childTnLst>${show}${act}</p:childTnLst></p:cTn></p:par>`;
  };
  const groups = all.map((s, n) => { if (!s.length) return ''; const g = ++id; let at = 0; const parts = s.map((o, i) => { const q = ++id, x = `<p:par><p:cTn id="${q}" fill="hold">${cond(at)}<p:childTnLst>${effect(o, n && !i)}</p:childTnLst></p:cTn></p:par>`; at += animMs(o); return x; }).join(''); return `<p:par><p:cTn id="${g}" fill="hold"><p:stCondLst><p:cond delay="indefinite"/>${n ? '' : '<p:cond evt="onBegin" delay="0"><p:tn val="2"/></p:cond>'}</p:stCondLst><p:childTnLst>${parts}</p:childTnLst></p:cTn></p:par>`; }).join('');
  return `<p:timing><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst><p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst>${groups}</p:childTnLst></p:cTn><p:prevCondLst><p:cond evt="onPrev" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:prevCondLst><p:nextCondLst><p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:nextCondLst></p:seq></p:childTnLst></p:cTn></p:par></p:tnLst>${texts.length ? `<p:bldLst>${texts.map(([s, o]) => `<p:bldP spid="${s}" grpId="0"${o.fill || o.line ? ' animBg="1"' : ''}/>`).join('')}</p:bldLst>` : ''}</p:timing>`;
}
/** Keeps the printed slide numbers right when slides are added, moved or removed. Words typed in their place are left alone. */
export function renumber(doc) { doc.pages.forEach((p, i) => { for (const o of p.objects) if (o.name === 'Slide number' && o.story) { const s = doc.stories[o.story]?.paras, r = s?.length === 1 && s[0].runs.length === 1 && s[0].runs[0]; if (r && /^\d+$/.test(r.t) && r.t !== String(i + 1)) r.t = String(i + 1); } }); }
