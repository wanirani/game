#!/usr/bin/env node
// tools/career/measure_matches.mjs — 도전 모드 팀끼리의 진짜 시뮬레이션을 재는 도구 (CAREER_SPEC 15.5 · G7 의 바탕).
//   node tools/career/measure_matches.mjs [--tier 0] [--ai normal,easy] [--n 32] [--from 0] [--role FW] [--heroes] [--soft 0|1] [--json]
// --ai 는 [내 팀, 상대] 의 AI 이름. 'normal,easy' 는 "보통 실력인 사람" 의 대신이다(사람을 재지는 못한다).
// 선수 정의를 경기 설정에 싣는 S-1 이 아직 없어도 돈다: 선수들을 이 과정 안에서만 로스터에 끼워 넣는다(파일은 고치지 않는다).
// 능력치는 접은 6개(foldStats)만 경기에 들어간다 — CA1 의 게임과 같다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const load = (p) => import(pathToFileURL(path.join(ROOT, p)).href);
const arg = (name, def) => { const i = process.argv.indexOf('--' + name); return i < 0 ? def : process.argv[i + 1]; };
const has = (name) => process.argv.includes('--' + name);
const tier = Number(arg('tier', 0));
const N = Number(arg('n', 32));
const from = Number(arg('from', 0));
const ai = arg('ai', 'normal,easy').split(',');
const role = arg('role', 'FW');
const PRESET = { FW: 'striker', MF: 'passer', DF: 'stopper', GK: 'keeper' };

const S = await load('src/career/state.js');
const T = await load('src/career/transfer.js');
const G = await load('src/career/gen.js');
const M = await load('src/career/match.js');
const SE = await load('src/career/season.js');
const L = await load('src/data/career/leagues.js');

const { CB } = await load('src/data/career/career_balance.js');
if (arg('soft', null) !== null) CB.scale.soft = arg('soft') === '1';   // S-15 의 눌러 쓰는 눈금을 켜고 끈 값을 견준다

const roster = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/roster.json'), 'utf8').replace(/^\uFEFF/, ''));
const proto = roster.heroes[0];
const games = [];
const put = (list, tag) => list.map((d, i) => {
  const id = `${tag}_${i}`;
  roster.heroes.push({ ...proto, id, name: d.name, team: proto.team, role: d.role, stats: d.stats, atkStyle: d.atkStyle, specials: {} });
  return id;
});
for (let k = from; games.length < N; k++) {
  const d = S.presetDraft(PRESET[role]);
  d.name = '가온'; d.nameEn = 'GAON';
  let st = S.createCareer(d, 'measure' + k);
  st = T.joinClub(st, L.clubsOf('kr_l6')[k % 8]).state;
  if (tier === 1) {                                        // 권역 리그의 평균 구단으로 옮긴 첫 시즌: 레벨 7, 포인트는 추천대로
    const up = JSON.parse(JSON.stringify(st));
    const club = L.clubsOf('kr_l5')[k % 8];
    up.club = { ...up.club, id: club, tier: 1 };
    const gr = await load('src/career/growth.js');
    gr._addXp(up, 600);
    st = gr.spendAp(up, gr.recommendAp(up)).state;
  }
  for (let r = 0; r < 7 && games.length < N; r++) {
    const f = SE.fixtureAt(st, r);
    const mine = G.mySquad(st);
    const opp = M.oppSquad(st, f.opp);                         // 상대만 받는 값(tiers[].opp)까지 게임과 같은 식으로
    games.push({ ovr: [G.teamOvr(mine), G.teamOvr(opp)], a: put(mine, `m${k}_${r}`), b: put(opp, `o${k}_${r}`), seed: 7000 + k * 10 + r });
  }
}
const data = await load('src/data/index.js');
await data.loadData({ roster });
const sim = await load('src/sim/index.js');
const side = (id, name, lineup, c) => ({ id, name, colors: { primary: c, secondary: '#FFFFFF', accent: '#FFFFFF' }, lineup, captain: null });
const half = M.halfOf({ club: { tier }, opts: { lengthMul: 1 } });
const heroTeams = data.listTeams().map((t) => t.id);
const out = { n: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, gd: 0, margin: 0, shots: 0, onTarget: 0, ovr: 0, rec: {}, teamGoals: [] };
const my = G.MY_SLOT[role];
const add = (o, rec) => { for (const k of Object.keys(rec)) o[k] = (o[k] || 0) + rec[k]; };
const mate = {};
games.forEach((g, i) => {
  const cfg = {
    home: has('heroes') ? heroTeams[i % 8] : side('mine', 'a', g.a, '#1E88E5'), away: has('heroes') ? heroTeams[(i + 3) % 8] : side('opp', 'b', g.b, '#E53935'),
    pitch: 'dirt', halfSeconds: half, difficulty: ai, seed: g.seed, humans: [], mode: 'quick', options: { hazards: false, golden: false, intro: false }, headless: true,
  };
  const m = sim.createMatch(cfg);
  let guard = 0;
  while (m.phase !== 'ended' && guard++ < 200000) sim.step(m, []);
  const s = sim.summarize(m);
  out.n += 1; out.gf += s.score[0]; out.ga += s.score[1]; out.margin += Math.abs(s.score[0] - s.score[1]); out.gd += s.score[0] - s.score[1];
  if (s.score[0] > s.score[1]) out.w += 1; else if (s.score[0] === s.score[1]) out.d += 1; else out.l += 1;
  out.shots += s.teams[0].shots + s.teams[1].shots; out.onTarget += s.teams[0].onTarget + s.teams[1].onTarget;
  out.ovr += g.ovr[0] - g.ovr[1];
  add(out.rec, s.players[my].rec);
  for (const p of s.players) if (p.id !== my) { const r = G.SLOT_ROLES[p.id % 5]; mate[r] = mate[r] || { n: 0 }; mate[r].n += 1; add(mate[r], p.rec); }
});
const f2 = (x) => Math.round(x * 100) / 100;
const pct = (x) => Math.round((100 * x) / out.n);
const res = {
  tier, ai: ai.join(' v '), half, role, n: out.n, ovrGap: f2(out.ovr / out.n), win: pct(out.w), draw: pct(out.d), loss: pct(out.l), goals: [f2(out.gf / out.n), f2(out.ga / out.n)], avgDiff: f2(out.gd / out.n), absDiff: f2(out.margin / out.n),
  shotsPerMatch: f2(out.shots / out.n), onTargetPct: Math.round((100 * out.onTarget) / Math.max(1, out.shots)),
  me: Object.fromEntries(Object.entries(out.rec).map(([k, v]) => [k, f2(v / out.n)])),
  others: Object.fromEntries(Object.entries(mate).map(([r, o]) => [r, Object.fromEntries(Object.entries(o).filter(([k]) => k !== 'n').map(([k, v]) => [k, f2(v / o.n)]))])),
};
if (has('json')) console.log(JSON.stringify(res));
else { const { others, me, ...rest } = res; console.log(rest); console.log('my player', JSON.stringify(me)); for (const r of Object.keys(others)) console.log(r, JSON.stringify(others[r])); }
