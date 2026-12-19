// tools/pipeline/proof/brush_proof.js — 붓글씨 글꼴로 필살기 이름 20개 · 외침 · 의성어 · 대사를 그려 보는 검수 페이지.
//   /tools/pipeline/proof/brush.html                 assets/fonts/brush.woff2
//   ?font=<주소>&label=<이름>                         다른 후보 (proof_shot.mjs --map 으로 프로젝트 밖 파일을 내줄 수 있다)
// 끝나면 window.__proofReady = true, window.__proofInfo = { font, loaded, bytes, missing: [이 글꼴에 없는 글자] }.

const Q = new URLSearchParams(location.search);
const FONT_URL = Q.get('font') || '../../../assets/fonts/brush.woff2';
const info = { font: FONT_URL, loaded: false, bytes: 0, missing: [] };
window.__proofInfo = info;

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

/** 필살기 20개: 팀마다 궁극기 하나 + 가장 긴 이름 하나, 그리고 가운뎃점이 든 이름 · 긴 이름으로 채운다 */
function pickSpecials(roster) {
  const heroTeam = new Map(roster.heroes.map((h) => [h.id, h.team]));
  const out = [];
  const used = new Set();
  const take = (s) => { if (s && !used.has(s.id) && out.length < 20) { used.add(s.id); out.push(s); } };
  for (const t of roster.teams) {
    const mine = roster.specials.filter((s) => heroTeam.get(s.hero) === t.id);
    take(mine.find((s) => s.kind === 'ultimate'));
    take(mine.filter((s) => s.kind !== 'ultimate').sort((a, b) => b.name.length - a.name.length)[0]);
  }
  roster.specials.filter((s) => s.name.includes('\u00B7')).forEach(take);
  [...roster.specials].sort((a, b) => b.name.length - a.name.length).forEach(take);
  return out;
}

/** 글자 하나가 이 글꼴에 있는지: 대체 글꼴을 serif / monospace 로 바꿔도 폭이 같으면 이 글꼴이 그린 것 */
function missingChars(text, family) {
  const c = document.createElement('canvas').getContext('2d');
  const miss = new Set();
  for (const ch of new Set(text)) {
    if (ch === ' ') continue;
    c.font = `40px '${family}', serif`; const a = c.measureText(ch).width;
    c.font = `40px '${family}', monospace`; const b = c.measureText(ch).width;
    if (Math.abs(a - b) > 0.01) miss.add(ch);
  }
  return [...miss];
}

async function main() {
  const [roster, textMod] = await Promise.all([
    fetch('../../../src/data/roster.json').then((r) => r.json()),
    import('../../../src/ui/text.js').catch(() => null),
  ]);
  const T = (k, d) => (textMod && textMod.TEXT && textMod.TEXT[k]) || d;
  const buf = await fetch(FONT_URL).then((r) => { if (!r.ok) throw new Error('글꼴 없음: ' + FONT_URL); return r.arrayBuffer(); });
  info.bytes = buf.byteLength;
  const face = new FontFace('HK Brush', buf);
  await face.load();
  document.fonts.add(face);
  info.loaded = face.status === 'loaded';

  const teams = new Map(roster.teams.map((t) => [t.id, t]));
  const heroes = new Map(roster.heroes.map((h) => [h.id, h]));
  const sheet = document.getElementById('sheet');
  const KIND = { shot: '필살 슛', dribble: '필살 돌파', defense: '필살 수비', save: '필살 선방', ultimate: '궁극기' };
  let all = '';
  for (const s of pickSpecials(roster)) {
    const h = heroes.get(s.hero), t = teams.get(h.team);
    const row = el('div', 'sp');
    row.style.setProperty('--c1', (s.fx && s.fx.color) ? mix(t.colors.primary, s.fx.color) : t.colors.primary);
    row.style.setProperty('--c2', t.colors.secondary);
    row.append(el('span', 'nm', s.name), el('span', 'who', h.name), el('span', 'tag', T('cutin.kind.' + s.kind, KIND[s.kind])));
    sheet.append(row);
    all += s.name;
  }
  const shouts = [T('ono.heavy', '쾅!'), T('ono.special_hit', '콰앙!'), T('banner.goal', '골!!'), String(T('banner.combo', '{n} 연타!')).replace('{n}', '12'), T('banner.clash', '격돌!'), T('banner.perfectReflect', '완벽 반사!')];
  const small = [T('banner.kickoff', '킥오프!'), T('banner.steal', '탈취!'), T('banner.perfectDodge', '절묘한 회피!'), T('cutin.ultimate', '궁극기'), T('ono.counter', '반격!'), T('ono.clash', '쿠구궁!'), T('ono.post', '깡!'), 'KO', '3 : 2'];
  const big = el('div', 'big');
  for (const s of shouts) big.append(el('span', '', s));
  for (const s of small) big.append(el('span', 's', s));
  sheet.append(big);
  const ult = roster.specials.find((s) => s.kind === 'ultimate' && s.hero === 'yi_sunsin') || roster.specials[0];
  const q = el('div', 'quote', `“${ult.quote}” — ${heroes.get(ult.hero).name}`);
  sheet.append(q);
  sheet.append(el('div', 'latin', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz 0123456789 !?.,:;-~()'));
  all += shouts.join('') + small.join('') + q.textContent;
  info.missing = missingChars(all, 'HK Brush');
  const label = Q.get('label') || FONT_URL.split('/').pop();
  document.getElementById('cap').textContent = `붓글씨 글꼴 검수 — ${label} · ${(info.bytes / 1024).toFixed(1)} KB · 필살기 이름 20개 (컷인 띠 모양) · 외침 · 대사 · 라틴${info.missing.length ? ' · 이 글꼴에 없는 글자: ' + info.missing.join(' ') : ''}`;
  await document.fonts.ready;
  window.__proofReady = true;
}

/** 팀 색과 필살기 색을 반씩 (띠 색) */
function mix(a, b) {
  const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const x = p(a), y = p(b);
  return '#' + x.map((v, i) => Math.round(v * 0.6 + y[i] * 0.4).toString(16).padStart(2, '0')).join('');
}

main().catch((e) => { document.getElementById('cap').textContent = '오류: ' + e.message; console.error(e); window.__proofReady = true; });
