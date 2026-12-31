// tools/career/kit_check.mjs — 구단 쌍마다 두 팀의 윗옷과 두 골키퍼의 옷이 서로 갈리는지 본다 (docs/career/HOOKUP.md G3). 담당 tools.
//   node tools/career/kit_check.mjs [--root <폴더>]      토막을 넣은 나무에서 돈다. 넣지 않은 나무에서는 SKIP
//
// 같은 리그의 쌍을 홈 · 원정 두 차례로 모두 본다(승격으로 만날 수 있는 다른 리그의 쌍은 따로 센다). 거리는 게임이 쓰는 RGB 자와 눈에 가까운 OKLab 자 둘로 잰다.
// 영웅 팀이 낀 경기의 색이 제 규칙 그대로인지, 여덟 나라의 56쌍이 모두 갈리고 둘째 옷을 입는 쌍이 정한 그대로인지도 본다.

import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const at = process.argv.indexOf('--root');
const root = path.resolve(at < 0 ? HERE : process.argv[at + 1]);
const use = (f) => import(pathToFileURL(path.join(root, f)).href);
const D = await use('src/data/index.js');
const { CLUBS } = await use('src/data/career/leagues.js');
await use('src/data/playerdef.js').catch(() => null);     // 골키퍼의 색이 여기에 있다
if (!D.keeperColor) { console.log('SKIP  이 나무에는 G3 의 토막이 없다'); process.exit(0); }

const HERO_RGB = 0.173, SHIRT_RGB = 0.16, SHIRT_LAB = 0.12, KEEPER_RGB = 0.22, KEEPER_LAB = 0.12;
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
function lab(h) {
  const [r, g, b] = rgb(h).map(lin);
  const l = Math.cbrt(0.4122 * r + 0.5363 * g + 0.0515 * b), m = Math.cbrt(0.2119 * r + 0.6807 * g + 0.1074 * b), s = Math.cbrt(0.0883 * r + 0.2817 * g + 0.63 * b);
  return [0.2105 * l + 0.7936 * m - 0.0041 * s, 1.978 * l - 2.4286 * m + 0.4506 * s, 0.0259 * l + 0.7828 * m - 0.8087 * s];
}
const eye = (a, b) => { const p = lab(a), q = lab(b); return Math.hypot(...p.map((v, i) => v - q[i])); };

let bad = 0;
const ok = (good, text) => { if (!good) bad += 1; console.log((good ? 'PASS  ' : 'FAIL  ') + text); };
const side = (c) => ({ id: c.id, colors: { primary: c.colors[0], secondary: c.colors[1], accent: c.colors[1] }, slots: [0, 1, 2, 3, 4].map(() => ({ def: { kind: 'generic', club: c.id } })) });
const worst = { near: { rgb: 9, lab: 9 }, far: { rgb: 9, lab: 9 } }, keeper = { rgb: 9, lab: 9 };
const count = { near: 0, far: 0, swap: 0, trim: 0 }, used = new Map();
for (const a of CLUBS) for (const b of CLUBS) {
  if (a === b) continue;
  const [h, w] = D.resolveKits(side(a), side(b)), kind = a.league === b.league ? 'near' : 'far', who = `${a.nick}-${b.nick}`;
  count[kind] += 1;
  if (w.primary !== b.colors[0]) count.swap += 1;
  const pairs = [[h.primary, w.primary, worst[kind]], ...[h.primary, w.primary, h.keeper].map((c) => [w.keeper, c, keeper]), ...[h.primary, w.primary].map((c) => [h.keeper, c, keeper])];
  for (const [x, y, box] of pairs) for (const [k, d] of [['rgb', D.kitDistance(x, y)], ['lab', eye(x, y)]]) if (d < box[k]) { box[k] = d; box[k + 'Who'] = `${who} ${x}/${y}`; }
  for (const c of [h.keeper, w.keeper]) used.set(c, (used.get(c) || 0) + 1);
  if (D.kitDistance(h.keeper, h.secondary) < 0.16 || D.kitDistance(w.keeper, w.secondary) < 0.16) count.trim += 1;
}
const show = (w) => `RGB ${w.rgb.toFixed(3)} (${w.rgbWho}), OKLab ${w.lab.toFixed(3)} (${w.labWho})`;
ok(worst.near.rgb >= SHIRT_RGB && worst.near.lab >= SHIRT_LAB, `같은 리그 ${count.near}쌍의 윗옷: 가장 가까운 ${show(worst.near)}`);
ok(worst.far.rgb >= SHIRT_RGB && worst.far.lab >= SHIRT_LAB, `다른 리그 ${count.far}쌍의 윗옷: 가장 가까운 ${show(worst.far)}`);
ok(keeper.rgb >= KEEPER_RGB && keeper.lab >= KEEPER_LAB, `골키퍼의 옷과 두 윗옷 · 상대 골키퍼: 가장 가까운 ${show(keeper)}`);
ok(used.size >= 4, `골키퍼 색 ${used.size}가지: ${[...used].map(([c, n]) => `${c} ${n}`).join(', ')}. 원정이 둘째 옷을 입는 경기 ${count.swap}. 골키퍼의 옷이 제 팀의 둘째 색(줄무늬 · 바지)과 가까운 경기 ${count.trim}`);

// 영웅 팀이 낀 경기: 구단의 0.21 이 아니라 제 규칙(0.173. 2026-12-23 에 0.16 에서 올렸다: 일본과 이탈리아가 0.172), keeper 칸 없음
const old = (h, a) => {
  if (D.kitDistance(h.primary, a.primary) >= HERO_RGB) return [h, a];
  const s = { ...a, primary: a.secondary, secondary: a.primary };
  if (D.kitDistance(h.primary, s.primary) < HERO_RGB) s.primary = D.kitDistance(h.primary, '#F2F2F2') >= D.kitDistance(h.primary, '#20242C') ? '#F2F2F2' : '#20242C';
  return [h, s];
};
const nation = CLUBS.map((c, i) => ({ id: 'n' + i, colors: { primary: c.colors[0], secondary: c.colors[1], accent: c.colors[1] }, slots: [0, 1, 2, 3, 4].map(() => ({ heroId: 'x' })) }));
let same = 0, all = 0;
for (const h of nation) for (const a of nation) { if (h === a) continue; all += 1; if (JSON.stringify(D.resolveKits(h, a)) === JSON.stringify(old({ ...h.colors }, { ...a.colors }))) same += 1; }
ok(same === all, `영웅 팀끼리의 색은 제 규칙(${HERO_RGB}) 그대로: ${same}/${all}쌍, 골키퍼 칸 없음`);

// 여덟 나라의 56쌍 (홈 · 원정)
await D.loadData();
const land = D.listTeams().map((t) => D.resolveTeam(t.id)), near = { rgb: 9, lab: 9 }, second = [];
let pairs = 0;
for (const h of land) for (const a of land) {
  if (h === a) continue;
  pairs += 1;
  const [x, y] = D.resolveKits(h, a), who = `${h.id}-${a.id}`;
  if (y.primary !== a.colors.primary) second.push(who);
  for (const [k, d] of [['rgb', D.kitDistance(x.primary, y.primary)], ['lab', eye(x.primary, y.primary)]]) if (d < near[k]) { near[k] = d; near[k + 'Who'] = `${who} ${x.primary}/${y.primary}`; }
}
ok(near.rgb >= HERO_RGB && near.lab >= SHIRT_LAB, `나라 ${pairs}쌍의 윗옷: 가장 가까운 ${show(near)}`);
const SECOND = 'fra-jpn ita-jpn jpn-fra jpn-ita';
ok(second.sort().join(' ') === SECOND, `원정이 둘째 옷을 입는 나라 쌍: ${second.join(' ')} (정한 것 ${SECOND})`);

// 산 유니폼 여섯 (docs/SHOP_SPEC.md 3.3): 구단 × 유니폼 × 입을 수 있는 옷(첫째 · 둘째 · 골키퍼)마다 앞면의 평균색이 민무늬에서 KIT_LOOK.limit 넘게 움직이지 않는다.
// 여기는 셈으로 본다. 정말로 그린 천의 평균은 tools/career/gear_shots.mjs --only color 가 잰다.
const K = await use('src/gfx/chars/kitlook.js').catch(() => null), PT = await use('src/gfx/chars/generic_paint.js').catch(() => null), G = await use('src/data/career/gear.js').catch(() => null);
if (K && G && PT) {
  const kits = Object.keys(K.COVER), most = { v: 0, who: '' }, lite = [];
  let n = 0;
  for (const c of CLUBS) for (const id of kits) for (const [P, S, name] of [[c.colors[0], c.colors[1], ''], [c.colors[1], c.colors[0], ' 둘째 옷'], ...[...used.keys()].map((k) => [k, c.colors[1], ' 골키퍼'])]) {
    const kp = PT.kitPaint({ primary: name === ' 골키퍼' ? c.colors[0] : P, secondary: S, keeper: name === ' 골키퍼' ? P : undefined }, name === ' 골키퍼'), L = K.kitLook(id, kp.P, kp.trim); n += 1;      // 몸에 칠하는 그 색으로
    if (L.shift > most.v) { most.v = L.shift; most.who = `${c.nick} ${id}${name}`; }
    if (!name && (L.lite || K.kitLite(id, c.colors))) lite.push(`${c.nick} ${id}`);
  }
  ok(kits.length === 6 && kits.every((id) => G.gearOf(id) && G.gearOf(id).slot === 'kt'), `산 유니폼 ${kits.length}벌`);
  ok(most.v < G.KIT_LOOK.limit, `산 유니폼 ${n}짝의 평균색 이동: 가장 큰 ${most.v.toFixed(4)} (${most.who}), 넘지 않을 값 ${G.KIT_LOOK.limit}`);
  ok(!lite.length, `깃과 상표만 바뀌는 구단의 첫 옷: ${lite.length ? lite.join(', ') : '없음'}`);
}
console.log(bad ? `실패 ${bad}` : '실패 0');
process.exit(bad ? 1 : 0);
