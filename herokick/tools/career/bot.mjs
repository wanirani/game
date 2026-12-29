// tools/career/bot.mjs — 증명 도구가 함께 쓰는 '결과 모델' 봇. 진짜 시뮬레이션 대신 경기 요약을 만든다 (summarize(match) 의 모양 그대로).
// 가정(사람을 재지 못했다): 실력 = 팀 OVR 에 더하는 값(edge)과 내 선수 기록의 배수(mul). 보통 실력은 60초 normal 경기에서 팀이 비슷할 때 승 45% · 무 20% 쯤(16.6).
// easy 의 +6 은 이 식에서 평균 골 차 +0.44 다. measure_matches.mjs 로 잰 'normal 대 easy' 와 'normal 대 normal' 의 차이는 +0.3 … +0.7 이다.
// 잰 단계에서는 그 값으로 골과 기록을 뽑는다. 값은 얼린 파일 climb_base.json 에서 읽는다 (docs/TOP_SPEC.md 17.3): measured.json 을 새로 써도 위 단계까지 올라간 선수가 달라지지 않는다. 시험판마다 한 번만 바꾼다(real_sim.mjs --merge … --climb).
// 잰 값이 없는 단계만 위의 식을 쓴다(한 판 2.4골). 떡케이크와 핫케이크의 값은 컵케이크 위로 올라가는 길(goal 4 이상)에서만 쓴다: 그 두 리그를 잴 때의 선수와 econ_sim 의 A 표는 식으로 올라간 선수다.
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
const FILE = path.join(ROOT, 'tools/career/climb_base.json');
export const CLIMB = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : null;
/** 그 단계에서 잰 값 { goals, roles } 또는 null. goal = 올라가려는 단계: 값에 goal 이 적힌 단계는 그 위로 올라갈 때만 쓴다 */
const seenAt = (tier, goal = 0) => { const T = CLIMB && CLIMB.tiers[tier]; return T && Object.keys(T.roles).length === 4 && goal >= (T.goal || 0) ? T : null; };
/** 그 단계의 포지션별 기록. 재지 않은 단계는 영웅 경기의 기록 */
export function baseAt(tier, goal = 0) {
  const T = seenAt(tier, goal);
  if (!T) return BASE;
  return Object.fromEntries(Object.entries(T.roles).map(([r, x]) => [r, { g: x.me.goals, a: x.me.assists, sh: x.me.shots, p: x.me.passes, st: x.me.steals, kd: x.me.knockdowns, sv: x.me.saves, cl: x.me.clashWins }]));
}
const GOAL_MUL = { weak: 0.8, normal: 1, good: 1.6 };      // 잰 단계에서 우리 골에 곱하고 상대 골은 이 값으로 나눈다. normal = 재 때의 AI 그대로

/** 실력 → 재어 둔 달성률(mission_rates.json: AI 와 '사람 대신')에 곱하는 수. 사람을 재지 못한 가정이다 (econ_sim.mjs 도 같은 값을 쓴다) */
export const MISSION_MUL = { weak: 0.5, normal: 0.8, good: 1.4 };
/** 잰 값이 없을 때(처음 재기 전, 프로 스페셜)의 달성률: 범위의 가운데 */
export const MISSION_MID = [0.7, 0.475, 0.3, 0.375];
const RATES = path.join(ROOT, 'tools/career/mission_rates.json');
const RATE = fs.existsSync(RATES) ? JSON.parse(fs.readFileSync(RATES, 'utf8')).rows : {};

const Q = await load('src/career/quicksim.js');
const R = await load('src/career/rng.js');
const MI = await load('src/career/missions.js');
const QU = await load('src/career/quest.js');
const CN = await load('src/career/counter.js');
const { MATCH_MISSIONS } = await load('src/data/career/missions.js');

const blank = () => ({ goals: 0, assists: 0, shots: 0, passes: 0, steals: 0, hits: 0, knockdowns: 0, saves: 0, perfectDodges: 0, clashWins: 0 });

/** 세는 값에서 이 할 일이 되거나(want) 안 되게 만든다 */
export function force(mis, g, want) {
  const put = (k, v) => { const [a, ...rest] = k.split('+'); mis[a] = v; for (const x of rest) mis[x] = 0; };
  if (want) {
    for (const [k, v] of g.need) if (k.split('+').reduce((a, x) => a + (mis[x] || 0), 0) < v) put(k, v);
    if (g.most && mis[g.most[0]] > g.most[1]) put(g.most[0], g.most[1]);
    if (g.win || g.gap || g.even) { if (mis['t.g'] - mis['o.g'] < Math.max(g.win ? 1 : 0, g.gap)) mis['t.g'] = mis['o.g'] + Math.max(1, g.gap); }
  } else if (g.need.length) { put(g.need[0][0], Math.min(g.need[0][1] - 1, mis[g.need[0][0]] || 0)); if (g.free) put(g.free, 1); }
  else if (g.win || g.gap || g.even) { mis['t.g'] = 0; mis['o.g'] = 1; }
  else if (g.most) put(g.most[0], g.most[1] + 1);
}
/** 고른 미션과 스페셜이 재어 둔 달성률만큼 되는 셈 (summary.mis). 골과 기록은 요약 그대로 */
function misOf(out, career, role, half, tier, skill, r) {
  const mis = CN.countsFrom(out, career.mySlot);
  const luck = (key, mid) => R.rand(r) < Math.min(0.95, (RATE[key] ? RATE[key].rate[Math.min(1, tier)] / 100 : mid) * MISSION_MUL[skill]);
  const row = MATCH_MISSIONS.find((m) => m.id === career.mission);
  if (row) force(mis, MI.goalOf(row, role, half), luck(`${row.id}.${role}`, MISSION_MID[MI.levelOf(row.id, role) - 1]));
  const on = career.special, sp = on && QU.specialOf(on.id);
  if (sp && (!sp.by || sp.by[role])) {
    const m = { ...sp, ...(sp.by ? sp.by[role] : {}), by: null };
    const each = Math.pow(MISSION_MID[3], 1 / (sp.len || 1));                          // 이어지는 스페셜: 다 이어서 해낼 확률이 달성률이 되게
    if (m.sum) mis[m.sum[0]] = Math.floor((m.sum[1] / m.len) * 2 * R.rand(r));
    else force(mis, MI.goalOf(m, role, half), sp.len > 1 ? R.rand(r) < Math.min(0.95, each * (skill === 'good' ? 1.1 : skill === 'weak' ? 0.8 : 0.95)) : luck(`${sp.id}.${role}`, MISSION_MID[3]));
  }
  return mis;
}

/** 의도(intent) + 경기 전 값(preview) → 요약. s14 = goals[] 와 rec.spWins 칸을 넣는다, goal = 올라가려는 단계(seenAt) */
export function playBot(intent, pre, skill, r, { s14 = false, goal = 0 } = {}) {
  const K = SKILL[skill];
  const me = pre.mySlot;
  const role = ROLES[me];
  const len = pre.half / 60;
  const ovr = (list) => list.reduce((a, d) => a + d.ovr, 0) / 5;
  const tier = intent.context.venue.tier;
  const T = seenAt(tier, goal);
  const base = baseAt(tier, goal);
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
  out.mis = misOf(out, intent.context.career, role, pre.half, tier, skill, r);
  return out;
}

/** 한 시즌(또는 남은 라운드)을 봇이 뛴다. each(report, state) 는 경기마다. spend = false 쓰지 않는다 | true 추천대로 | 함수(state → state). 컵은 쉰다: 리그의 경기만 뛴다 (컵을 뛰는 봇은 docs/TOP_SPEC.md 17.2 의 몫) */
export async function playSeason(state, skill, r, { each = null, spend = true, stop = 99, s14 = false, goal = 0 } = {}) {
  const M = await load('src/career/match.js');
  const GR = await load('src/career/growth.js');
  const SE = await load('src/career/season.js');
  const C = await load('src/career/cup.js');
  let s = state;
  while (!SE.seasonOver(s) && s.season.round < stop) {
    s = C.restCup(s).state;                                    // 컵의 날이 아니면 그대로다
    const pre = M.preview(s);
    const k = M.kickoff(s);
    const sum = playBot(k.intent, pre, skill, r, { s14, goal });
    const res = M.applySummary(k.state, sum, k.intent.context.career);
    if (!res.ok) throw new Error('summary refused');
    s = res.state;
    if (spend && s.me.ap > 0) s = typeof spend === 'function' ? spend(s) : GR.spendAp(s, GR.recommendAp(s)).state;
    if (each) each(res.report, s);
  }
  return s;
}

// ── 골이야컵의 날 (docs/TOP_SPEC.md 3장): 이기는 비율을 재는 두 도구(real_sim.mjs --cup, human_setup.mjs --cup)가 함께 쓴다 ─────────

/** 3.2 의 대진 → 여덟 구단 [나, 상대, a2, a5, a1, a6, a3, a4]. 게임의 cup.js 가 대진을 내지 않는 나무에서만 쓴다 */
async function cupField(s) {
  const [G, L, { SB }] = await Promise.all(['src/career/gen.js', 'src/data/career/leagues.js', 'src/data/career/season_balance.js'].map(load));
  const r = R.hashRng('cup', s.seed, s.season.n), me = s.club.id, tier = s.club.tier, by = {};
  for (const l of L.LEAGUES) {
    const seats = SB.cup.seats[L.OPEN_TIER][l.tier] || 0, got = l.tier === tier ? [me] : [];
    while (got.length < seats) { const left = s.leagues[l.id].clubs.filter((id) => !got.includes(id)); got.push(left[R.weighted(r, left.map((id) => SB.cup.draw + L.getClub(id).base))]); }
    by[l.tier] = got.filter((id) => id !== me);
  }
  const tiers = Object.keys(by).filter((t) => by[t].length), from = by[tiers[R.weighted(r, tiers.map((t) => SB.cup.foe[tier][t] || 0))]], foe = from[Math.floor(R.rand(r) * from.length)];
  const [a1, a2, a3, a4, a5, a6] = Object.values(by).flat().filter((id) => id !== foe).map((id) => [G.clubOvr(s, id), id]).sort((a, b) => b[0] - a[0] || (a[1] < b[1] ? -1 : 1)).map((x) => x[1]);
  return [me, foe, a2, a5, a1, a6, a3, a4];
}

/** 그 단계의 컵 경기의 의도. 게임의 kickoff 가 컵의 날에 하는 일을 같은 함수들로 한다: 상대의 세기를 띠에 맞추고(3.3), 골든골을 켜고, 섞는 몫을 더하고, 색깔의 세기는 넣지 않는다 */
async function cupIntent(s, stage, opp, opts) {
  const [M, G, L, GE, AB, { FB }, { CB }] = await Promise.all(['src/career/match.js', 'src/career/gen.js', 'src/data/career/leagues.js', 'src/career/gear.js', 'src/career/ability.js', 'src/data/career/foe_balance.js', 'src/data/career/career_balance.js'].map(load));
  const ours = G.clubOvr(s, s.club.id), was = G.clubOvr(s, opp), F = G.cupForce(s.club.tier, stage), [lo, hi] = F.band, boost = Math.min(Math.max(was, ours + lo), ours + hi) - was;
  const st = structuredClone(s), lg = st.leagues[G.leagueOf(st, opp)];
  lg.drift[lg.clubs.indexOf(opp)] += boost;                                    // squadOf 의 boost 와 같은 덧셈이다
  const T = CB.tiers[s.club.tier], cut = T.opp;
  if (!F.cut) T.opp = null;                                                      // 컵의 상대는 리그의 깎는 값(tiers[].opp)을 받지 않는다(FB.cup.own 의 cut 이 말하는 단계만 받는다). match.js 의 oppSquad(state, id, band) 와 같다
  const squad = M.oppSquad(st, opp), star = G.starOf(s, opp);
  T.opp = cut;
  const { intent } = M.kickoff(s, { ...opts, plain: true });
  const ace = star && star.slot ? star.slot : squad.reduce((b, d, i) => (i && (!b || d.ovr > squad[b].ovr) ? i : b), 0);
  const gear = GE.foeGear(st, opp, ace), abil = AB.foeAbil(st, opp, ace), sp = AB.foeSp(st, opp, ace), at = AB.spSeat(st, opp, ace), mix = G.mixOf(s, opp, { kind: 'cup', stage });
  const lineup = squad.map((d, i) => ({ ...d, ...(gear[i] && Object.keys(gear[i]).length ? { gear: gear[i] } : null), ...(abil[i] ? { abil: abil[i] } : null), ...(sp && i === at ? { specials: { ...d.specials, ...sp.specials }, spPow: { ...d.spPow, ...sp.spPow } } : null) }));
  const { foeStyle, ...options } = intent.config.options, style = (await load('src/data/career/club_style.js')).styleOfClub(opp);
  const config = { ...intent.config, away: { ...intent.config.away, id: opp, lineup }, seed: R.hash(s.seed, s.season.n, 'cup', stage, 1), options: { ...options, golden: true, ...(style ? { foeStyle: style } : null), ...(mix ? { aiMix: mix } : null) } };
  return { boost, ours, foe: was + boost, up: L.getLeague(G.leagueOf(s, opp)).tier > s.club.tier, state: st, intent: { ...intent, config, context: { ...intent.context, career: { ...intent.context.career, opp, ace: 5 + ace, special: null, mission: null, cup: { id: 'kr_cup', stage, final: stage === 2 } } } } };
}

/**
 * 한 시즌의 컵의 날 셋 → [{ stage, opp, lid, boost, ours 우리의 세기, foe 상대의 세기, up 윗리그의 구단인가, state, intent }]. 리그의 경기는 결과 모델 봇이 뛰고, 컵은 진 뒤에도 이긴 것으로 치고 다음 단계의 경기를 만든다:
 * 단계마다의 이기는 비율을 같은 수로 재려는 것이다. 게임의 cup.js 가 대진을 내면(dayOf 가 컵의 날이라고 하면) 게임의 kickoff 를 그대로 쓴다
 */
export async function cupDays(state, skill, r, { goal = 0, opts = {} } = {}) {
  const [M, GR, SE, C, G, { SB }, { FB }] = await Promise.all(['src/career/match.js', 'src/career/growth.js', 'src/career/season.js', 'src/career/cup.js', 'src/career/gen.js', 'src/data/career/season_balance.js', 'src/data/career/foe_balance.js'].map(load));
  const out = [], days = SB.cup.days[SE.roundCount(state)], own = !state.season.cup;
  let s = state, field = null;
  const beat = (sum) => (sum.score[0] > sum.score[1] ? sum : { ...sum, score: [sum.score[1] + 1, sum.score[1]], winner: 0 });
  const won = (stage, pair, a, b) => {                       // 내가 뛰지 않는 두 자리의 경기에서 이긴 자리 (3.2 의 4)
    const x = G.clubOvr(state, field[a]), y = G.clubOvr(state, field[b]), q = R.hashRng('cupr', state.seed, state.season.n, stage, pair), [g, h] = Q.quickResult(q, x, y, M.halfOf(state), { ai: 'normal', goals: FB.cup.goals }, true);
    return (g === h ? Q.tieWinner(q, x, y) === 0 : g > h) ? a : b;
  };
  while (out.length < 3) {
    const day = C.dayOf(s);
    if (day && day.kind === 'cup') {
      const pre = M.preview(s), k = M.kickoff(s, opts), f = C.cupFixture(s);
      out.push({ stage: day.stage, opp: day.opp, lid: day.lid, boost: f.boost, ours: G.clubOvr(s, s.club.id), foe: G.clubOvr(s, day.opp) + f.boost, up: f.up, state: k.state, intent: k.intent });
      s = M.applySummary(k.state, beat(playBot(k.intent, pre, skill, r, { goal })), k.intent.context.career).state;
      continue;
    }
    if (own && s.season.round === days[out.length]) {
      field = field || await cupField(s);
      const stage = out.length, opp = field[stage === 0 ? 1 : stage === 1 ? won(0, 1, 2, 3) : won(1, 1, won(0, 2, 4, 5), won(0, 3, 6, 7))];
      out.push({ stage, opp, lid: G.leagueOf(s, opp), ...(await cupIntent(s, stage, opp, opts)) });
      continue;
    }
    const pre = M.preview(s), k = M.kickoff(s);
    s = M.applySummary(k.state, playBot(k.intent, pre, skill, r, { goal }), k.intent.context.career).state;
    if (s.me.ap > 0) s = GR.spendAp(s, GR.recommendAp(s)).state;
  }
  return out;
}
