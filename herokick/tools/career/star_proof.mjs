#!/usr/bin/env node
// tools/career/star_proof.mjs — 케이크 리그의 별과 컵케이크 리그의 간판 선수의 증명 (docs/TOP_SPEC.md 6.4 · 6.5 · 문 K8). 담당 tools.
//   node tools/career/star_proof.mjs [--seeds 60] [--base <앞 판의 나무>]
// 열린 리그만 본다: 컵케이크만 열렸으면 간판 선수, 케이크까지 열렸으면 별까지. 둘 다 닫혀 있으면 --base 의 견줌만 남는다. --base 를 주면 동네 … 핫케이크의 선수단 1,000 씨앗이 그 나무와 글자까지 같은지 본다 (문 K13).
// 별을 켜고 끈 승률과 별의 유효 슛(진짜 경기)은 measured.json 의 star 칸을 읽는다: real_sim.mjs --star-table … --save 가 적는다. 케이크 리그가 닫혀 있으면 보지 않는다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.join(HERE, '../..');
const arg = (name, def) => { const i = process.argv.indexOf('--' + name); return i < 0 ? def : process.argv[i + 1]; };
const from = (root) => (p) => import(pathToFileURL(path.join(root, p)).href);
const load = from(ROOT);
const [S, T, G, AB, W, L, D] = await Promise.all(['src/career/state.js', 'src/career/transfer.js', 'src/career/gen.js', 'src/career/ability.js', 'src/data/career/wordplay.js', 'src/data/career/leagues.js', 'src/data/index.js'].map(load));
const { TOP_CLUBS, topClub } = await load('src/data/career/clubs_top.js'), { FB } = await load('src/data/career/foe_balance.js'), { OPEN_TIER } = L;
await D.loadData();
const N = Number(arg('seeds', 60)), ROLES = ['FW', 'MF', 'DF', 'GK'], PRESET = { FW: 'striker', MF: 'passer', DF: 'stopper', GK: 'keeper' };
let pass = 0;
const bad = [];
const ok = (c, what) => { if (c) pass += 1; else bad.push(what); };
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;

/** 두 리그가 열린 저장. swap = [T5 로 올라온 구단, T4 로 내려간 구단] */
function open(role, k, { club, n = 1, swap = null }) {
  const d = S.presetDraft(PRESET[role]);
  d.name = '가온'; d.nameEn = 'GAON';
  const s = T.joinClub(S.createCareer(d, `star.${role}.${k}`), L.clubsOf('kr_l6')[k % 8]).state;
  for (const lid of ['kr_l2', 'kr_l1'].filter((x) => L.getLeague(x))) { const list = W.wpClubsOf(lid).map((c) => c.id); s.leagues[lid] = { clubs: list, drift: list.map((_, i) => ((i * 7 + k) % 5) * 0.4 - 0.8), last: [] }; }
  if (swap) { const [up, down] = swap; for (const [lid, a, b] of [['kr_l2', up, down], ['kr_l1', down, up]]) { const c = s.leagues[lid].clubs; c[c.indexOf(a)] = b; } }
  s.club = { ...s.club, id: club, tier: L.getLeague(G.leagueOf(s, club)).tier };
  s.season.n = n;
  return s;
}
const T5 = OPEN_TIER >= 5 ? W.wpClubsOf('kr_l1').map((c) => c.id) : [], T4 = OPEN_TIER >= 4 ? W.wpClubsOf('kr_l2').map((c) => c.id) : [], ALL = [...T5, ...T4], other = (id, i = 0) => ALL.filter((x) => x !== id && topClub(x).star)[i];      // 내가 있을 다른 구단
const starry = T5.filter((id) => topClub(id).star), bare = T5.filter((id) => !topClub(id).star);

// 1. 사람: 시즌과 씨앗이 바뀌어도 같은 구단에 같은 사람. 간판 선수는 별이 아니다
if (T5.length) ok(starry.length === 11 && bare.length === 1, `케이크 리그의 별 ${starry.length}명, 별이 없는 구단 ${bare.length}`);
for (const id of ALL) {
  const seen = new Set(), heads = new Set();
  for (let k = 0; k < N; k++) for (let n = 1; n <= 5; n++) {
    const s = open('FW', k, { club: other(id), n }), x = G.starOf(s, id), h = G.headOf(s, id), sq = G.squadOf(s, id);
    seen.add(x ? `${x.slot}${x.name}${x.no}${x.abil}${x.sp}${x.tip}` : ''); heads.add(h ? h.name : '');
    if (h) ok(sq[h.slot].name === h.name && sq[h.slot].nameEn === h.back && sq[h.slot].no === h.no && Math.abs(sq[h.slot].height - h.h / 100) < 1e-9, `${id}: 정해진 사람이 제 칸에 서지 않는다`);
    ok(new Set(sq.map((d) => d.name)).size === 5 && new Set(sq.map((d) => d.no)).size === 5 && !sq.some((d) => d.name === s.me.name), `${id}.${k}.${n}: 같은 이름이나 번호가 둘`);
  }
  ok(seen.size === 1 && heads.size === 1, `${id}: 시즌이나 씨앗에 따라 사람이 바뀐다`);
  ok(Boolean([...seen][0]) === starry.includes(id), `${id}: 별인지 아닌지가 표와 다르다`);
}
// 한 경기의 열 명: 이름이 두 번 서지 않는다
if (ALL.length) {
  let twice = 0, games = 0;
  for (const role of ROLES) for (let k = 0; k < Math.min(N, 24); k++) for (const list of [T5, T4].filter((x) => x.length)) { const s = open(role, k, { club: list[k % 12] }), mine = G.mySquad(s); for (const id of list) if (id !== s.club.id) { games += 1; const all = [...mine, ...G.squadOf(s, id)].map((d) => d.name), named = [G.headOf(s, id), G.headOf(s, s.club.id)].filter(Boolean).map((h) => h.name); if (named.some((n) => all.filter((q) => q === n).length > 1)) twice += 1; } }
  ok(twice === 0, `정해진 선수의 이름이 한 경기에 두 번 선다: ${twice} / ${games}`);
}

// 2. 세기: 별은 제 구단의 가운데보다 뚜렷이 세고, 구단의 평균은 그대로다. 간판 선수는 아무것도 바꾸지 않는다
const gaps = [], shift = [];
for (const id of starry) for (let k = 0; k < N; k++) { const s = open('FW', k, { club: other(id) }), sq = G.squadOf(s, id), h = G.starOf(s, id); gaps.push(sq[h.slot].ovr - mean(sq.filter((_, i) => i !== h.slot).map((d) => d.ovr))); shift.push(G.teamOvr(sq) - G.clubOvr(s, id)); }
if (T5.length) ok(mean(gaps) > FB.star.up - FB.star.rest - 1.5 && Math.min(...gaps) > 0, `별과 나머지 넷의 차 평균 ${mean(gaps).toFixed(2)}, 가장 작은 것 ${Math.min(...gaps)}`);
if (T5.length) ok(Math.abs(mean(shift)) < 0.35, `별이 서도 구단의 평균은 그대로다: ${mean(shift).toFixed(3)}`);
const lean = [];
for (const id of [...T4, ...bare]) for (let k = 0; k < N; k++) { const s = open('FW', k, { club: other(id) }); lean.push(G.teamOvr(G.squadOf(s, id)) - G.clubOvr(s, id)); }
if (lean.length) ok(Math.abs(mean(lean)) < 0.35, `몸의 모양이 구단의 평균을 바꾸지 않는다: ${mean(lean).toFixed(3)}`);
for (const [style, row] of Object.entries(FB.shape)) ok(row.reduce((a, b) => a + b, 0) === 0, `${style} 모양의 합이 0 이 아니다`);
ok(Math.abs(FB.star.up + 4 * FB.star.rest) < 1e-9, '별의 덤의 합이 0 이 아니다');

// 3. 오르내림: 올라온 구단의 간판 선수는 별이 되고, 내려간 구단의 별은 이름을 그대로 가진 간판 선수가 된다
if (T5.length) for (const up of T4) for (const down of starry.slice(0, 3)) {
  const s = open('FW', 3, { club: T5.find((x) => x !== down), swap: [up, down] }), a = G.starOf(s, up), b = G.starOf(s, down), h = G.headOf(s, down);
  ok(a && a.name === topClub(up).star.name && !b && h && G.squadOf(s, down)[h.slot].name === h.name, `${up} 이 올라오고 ${down} 이 내려간 시즌`);
}

// 4. 내 구단: 별은 내 칸을 비켜 선다. 골키퍼끼리 겹치면 서지 않는다
for (const id of ALL) for (const role of ROLES) {
  const s = open(role, 5, { club: id }), h = G.headOf(s, id), x = topClub(id).star, sq = G.mySquad(s), my = G.MY_SLOT[role];
  if (!x) continue;
  if (role === 'GK' && x.role === 'GK') { ok(h === null && sq[0].id === 'me', `${id}: 골키퍼끼리 겹치는데 서 있다`); continue; }
  ok(h && h.slot !== my && sq[my].id === 'me' && sq[h.slot].name === h.name, `${id} ${role}: 별이 내 자리에 선다`);
  ok(new Set(sq.map((d) => d.no)).size === 5, `${id} ${role}: 같은 번호가 둘`);
}

// 5. 기술과 필살기는 표의 것이다. 내가 기술을 하나도 고르지 않은 경기에는 상대도 없다
for (const id of [...starry, ...T4]) {
  const s = open('FW', 7, { club: other(id) }), h = G.headOf(s, id);
  ok(AB.foeAbil(s, id).every((a) => a === null) && AB.foeSp(s, id) === null, `${id}: 기술이 없는 내 앞에서 기술을 쓴다`);
  s.me.lv = 40; s.me.abil.own.ab_phantom = [1, 0]; s.me.abil.wear = { ...s.me.abil.wear, drib: 'ab_phantom' };
  if (!AB.abilDef(s).abil) { ok(false, `${id}: 시험의 준비가 잘못되었다`); continue; }
  const list = AB.foeAbil(s, id), sp = AB.foeSp(s, id);
  ok(JSON.stringify((list[h.slot] || []).map((q) => q[0])) === JSON.stringify(h.abil), `${id}: 정해진 선수의 기술이 표와 다르다 ${JSON.stringify(list[h.slot])}`);
  ok(sp && Object.values(sp.specials).filter(Boolean).join() === h.sp && AB.spSeat(s, id, 1) === h.slot, `${id}: 정해진 선수의 필살기가 표와 다르다`);
}

// 6. 앞 판과 같은 선수단 (T0 … T3)
if (arg('base', '')) {
  const B = from(path.resolve(arg('base'))), [S0, T0, G0] = await Promise.all(['src/career/state.js', 'src/career/transfer.js', 'src/career/gen.js'].map(B));
  await (await B('src/data/index.js')).loadData();
  let off = 0, seen = 0;
  for (let k = 0; k < 1000; k++) {
    const make = (A, J) => { const d = A.presetDraft(PRESET[ROLES[k % 4]]); d.name = '가온'; d.nameEn = 'GAON'; return J.joinClub(A.createCareer(d, `same.${k}`), L.clubsOf('kr_l6')[k % 8]).state; };
    const a = make(S, T), b = make(S0, T0), n = 1 + (k % 7);
    a.season.n = n; b.season.n = n;
    for (const lid of ['kr_l6', 'kr_l5', 'kr_l4', 'kr_l3']) { const id = a.leagues[lid].clubs[(k + n) % 8], boost = [0, 4, -4, 2.5][k % 4]; seen += 1; if (JSON.stringify(G.squadOf(a, id, boost)) !== JSON.stringify(G0.squadOf(b, id, boost))) off += 1; }
    if (JSON.stringify(G.mySquad(a)) !== JSON.stringify(G0.mySquad(b))) off += 1;
  }
  ok(off === 0, `앞 판과 다른 선수단 ${off} / ${seen}`);
  console.log(`앞 판과 견준 선수단 ${seen}개, 다른 것 ${off}`);
}

// 7. 진짜 경기로 잰 것 (케이크 리그가 열렸을 때)
if (OPEN_TIER >= FB.star.tier) {
  const x = (JSON.parse(fs.readFileSync(path.join(HERE, 'measured.json'), 'utf8')) || {}).star;
  ok(!!x, '별을 켜고 끄고 잰 값이 없다: real_sim.mjs --star-table … --save');
  if (x) { ok(Math.min(x.on[0], x.off[0]) >= 600, `별을 켜고 ${x.on[0]}판, 끄고 ${x.off[0]}판 (저마다 600판 이상)`); ok(Math.abs(x.on[1] - x.off[1]) <= 3, `별이 있을 때와 없을 때의 승률 ${x.on[1]}% 와 ${x.off[1]}% (차 3 이하)`); ok(x.shots >= 1.5, `별의 유효 슛이 같은 팀 필드 선수의 ${x.shots}배 (1.5 이상)`); }
}

for (const b of bad.slice(0, 40)) console.log('FAIL ' + b);
console.log(`star_proof: ${pass} passed, ${bad.length} failed`);
process.exit(bad.length ? 1 : 0);
