// tools/career/bot.mjs — 증명 도구가 함께 쓰는 '결과 모델' 봇. 진짜 시뮬레이션 대신 경기 요약을 만든다 (summarize(match) 의 모양 그대로).
// 가정(사람을 재지 못했다): 실력 = 팀 OVR 에 더하는 값(edge)과 내 선수 기록의 배수(mul). 보통 실력은 60초 normal 경기에서 팀이 비슷할 때 승 45% · 무 20% 쯤(16.6).
// easy 의 +6 은 이 식에서 평균 골 차 +0.44 다. measure_matches.mjs 로 잰 'normal 대 easy' 와 'normal 대 normal' 의 차이는 +0.3 … +0.7 이다.
// real_sim.mjs 가 잰 단계(measured.json 의 T0 · T1)에서는 그 값으로 골과 기록을 뽑는다. 잰 값이 없는 단계만 위의 식을 쓴다(한 판 2.4골).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const load = (p) => import(pathToFileURL(path.join(ROOT, p)).href);

export const SKILL = {
  weak: { edge: -5, mul: 0.85, share: 0.8 },
  normal: { edge: 3.5, mul: 1.15, share: 1.15 },
  good: { edge: 13, mul: 1.8, share: 1.6 },
};
const AI_EDGE = { easy: 6, normal: 0, hard: -4, legend: -6 };

// 포지션별 한 판 기록 (60초 환산, AI 대 AI 영웅 경기를 잰 값, CAREER_SPEC 6.2)
export const BASE = {
  FW: { g: 0.69, a: 0.10, sh: 1.77, p: 7.0, st: 0.77, kd: 0.89, sv: 0, cl: 0.5 },
  MF: { g: 0.12, a: 0.59, sh: 0.63, p: 9.8, st: 1.29, kd: 0.68, sv: 0, cl: 0.05 },
  DF: { g: 0.02, a: 0.21, sh: 0.03, p: 9.8, st: 0.49, kd: 0.93, sv: 0, cl: 0 },
  GK: { g: 0, a: 0, sh: 0, p: 0.75, st: 0.06, kd: 0, sv: 1.73, cl: 0.5 },
};
const ROLES = ['GK', 'DF', 'MF', 'FW', 'FW'];
const FILE = path.join(ROOT, 'tools/career/measured.json');
export const MEASURED = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : null;
/** 그 단계에서 잰 값 { goals, roles } 또는 null */
const seenAt = (tier) => (MEASURED && MEASURED.tiers[tier] && Object.keys(MEASURED.tiers[tier].roles).length === 4 ? MEASURED.tiers[tier] : null);
/** 그 단계의 포지션별 기록. 재지 않은 단계는 영웅 경기의 기록 */
export function baseAt(tier) {
  const T = seenAt(tier);
  if (!T) return BASE;
  return Object.fromEntries(Object.entries(T.roles).map(([r, x]) => [r, { g: x.me.goals, a: x.me.assists, sh: x.me.shots, p: x.me.passes, st: x.me.steals, kd: x.me.knockdowns, sv: x.me.saves, cl: x.me.clashWins }]));
}
const GOAL_MUL = { weak: 0.8, normal: 1, good: 1.6 };      // 잰 단계에서 우리 골에 곱하고 상대 골은 이 값으로 나눈다. normal = 재 때의 AI 그대로

const Q = await load('src/career/quicksim.js');
const R = await load('src/career/rng.js');

const blank = () => ({ goals: 0, assists: 0, shots: 0, passes: 0, steals: 0, hits: 0, knockdowns: 0, saves: 0, perfectDodges: 0, clashWins: 0 });

/** 의도(intent) + 경기 전 값(preview) → 요약. s14 = goals[] 와 rec.spWins 칸을 넣는다 */
export function playBot(intent, pre, skill, r, { s14 = false } = {}) {
  const K = SKILL[skill];
  const me = pre.mySlot;
  const role = ROLES[me];
  const len = pre.half / 60;
  const ovr = (list) => list.reduce((a, d) => a + d.ovr, 0) / 5;
  const tier = intent.context.venue.tier;
  const T = seenAt(tier);
  const base = baseAt(tier);
  const [gf, ga] = T ? [R.poisson(r, T.goals[0] * len * GOAL_MUL[skill]), R.poisson(r, (T.goals[1] * len) / GOAL_MUL[skill])] : Q.quickResult(r, ovr(pre.squads[0]) + K.edge + AI_EDGE[pre.ai], ovr(pre.squads[1]), pre.half, pre.ai, true);
  const players = Array.from({ length: 10 }, (_, id) => ({ id, heroId: null, team: id < 5 ? 0 : 1, rec: blank(), mvp: 0 }));
  const goals = [];
  [gf, ga].forEach((n, team) => {
    for (let k = 0; k < n; k++) {
      const w = ROLES.map((x, i) => (base[x].g + 0.01) * (team === 0 && i === me ? K.share * K.share : 1));
      const s = R.weighted(r, w);
      const as = R.weighted(r, ROLES.map((x, i) => (i === s ? 0 : (base[x].a + 0.01) * (team === 0 && i === me ? K.share * K.share : 1))));
      players[team * 5 + s].rec.goals += 1;
      players[team * 5 + s].rec.shots += 1;
      const helped = R.rand(r) < 0.7;
      if (helped) players[team * 5 + as].rec.assists += 1;
      goals.push({ tick: 600 + Math.floor(R.rand(r) * 6000), half: 1 + (k % 2), team, by: team * 5 + s, assist: helped ? team * 5 + as : -1, kind: 'normal', foot: 'R' });
    }
  });
  for (const p of players) {
    const rl = ROLES[p.id % 5];
    const B = base[rl];
    const mul = p.id === me && rl !== 'GK' ? K.mul : 1;
    const n = (v) => R.poisson(r, v * mul * len);
    p.rec.shots += n(Math.max(0, B.sh - B.g));
    p.rec.passes = n(B.p); p.rec.steals = n(B.st); p.rec.knockdowns = n(B.kd); p.rec.clashWins = n(B.cl); p.rec.hits = n(B.kd * 1.5);
    p.rec.saves = rl === 'GK' ? R.poisson(r, B.sv * len * (p.id === me ? { weak: 0.9, normal: 1.05, good: 1.25 }[skill] : 1)) : 0;
    if (s14) p.rec.spWins = 0;
  }
  const H = intent.config.home;
  const A = intent.config.away;
  const out = {
    home: { id: H.id, name: H.name, short: H.short }, away: { id: A.id, name: A.name, short: A.short }, pitch: intent.config.pitch, seed: intent.config.seed, ball: 'classic',
    score: [gf, ga], winner: gf > ga ? 0 : gf < ga ? 1 : -1, golden: false, judged: false, ticks: pre.half * 120, teams: [{}, {}], players, mvp: 0,
  };
  if (s14) out.goals = goals.sort((a, b) => a.tick - b.tick);
  return out;
}

/** 한 시즌(또는 남은 라운드)을 봇이 뛴다. each(report, state) 는 경기마다 */
export async function playSeason(state, skill, r, { each = null, spend = true, stop = 99, s14 = false } = {}) {
  const M = await load('src/career/match.js');
  const GR = await load('src/career/growth.js');
  const SE = await load('src/career/season.js');
  let s = state;
  while (!SE.seasonOver(s) && s.season.round < stop) {
    const pre = M.preview(s);
    const k = M.kickoff(s);
    const sum = playBot(k.intent, pre, skill, r, { s14 });
    const res = M.applySummary(k.state, sum, k.intent.context.career);
    if (!res.ok) throw new Error('summary refused');
    s = res.state;
    if (spend && s.me.ap > 0) s = GR.spendAp(s, GR.recommendAp(s)).state;
    if (each) each(res.report, s);
  }
  return s;
}
