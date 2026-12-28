// src/career/season.js — 시즌: 시작, 라운드 진행, 순위, 득점 · 도움 순위, 승격과 강등 (CAREER_SPEC 5.1 – 5.4). 담당 career.
//# allFunctionsCalledOnLoad
// 이름이 _ 로 시작하는 함수는 주어진 state 를 고친다(career 안에서만 쓴다). 나머지는 읽기만 한다.
//
//   season.round   마친 라운드 수 (0 … n)          season.tables[리그] = [[승, 무, 패, 득, 실] …]  leagues[리그].clubs 의 차례
//   season.scores[리그] = [홈 골, 원정 골, …]      일정(fixtures.js)의 차례로 이어 붙인 결과. 맞대결과 결과 목록에 쓴다
//   state.call = { tier, from } | null          윗리그의 초대장 (callOf). from = 받은 시즌. 새 리그가 열리기 전에 이미 조건을 채운 저장이 받는다 (transfer.js 의 _inviteNow)

import { CB } from '../data/career/career_balance.js';
import { LEAGUES, getLeague, getClub, clubsOf } from '../data/career/leagues.js';
import { hashRng, hash, rand, weighted, draw, gauss } from './rng.js';
import { roundRobin } from './fixtures.js';
import { rankTable, addResult, emptyRow } from './table.js';
import { quickResult } from './quicksim.js';
import { clubOvr, squadOf, mySquad, MY_SLOT } from './gen.js';
import { SB, SX, AWARDS } from '../data/career/season_balance.js';
import { isObj } from './attrs.js';

/** 이 단계부터의 리그는 결과를 저장의 난수 흐름이 아니라 씨앗의 hash 로 셈한다: 리그를 열고 더해도 아래 리그의 결과가 달라지지 않는다 */
const HASHED = 2;

const emptyMy = () => ({ m: 0, g: 0, a: 0, p: 0, st: 0, kd: 0, sv: 0, cl: 0, conc: 0, mvp: 0, rateSum: 0, done: 0, raw: { m: 0, g: 0, a: 0, p: 0, st: 0, kd: 0, sv: 0 } });

/** 새 커리어의 리그 묶음. 첫 시즌의 '지난 순위' 는 기본 세기의 차례다 */
export function initLeagues(seed) {
  const out = {};
  for (const l of LEAGUES) out[l.id] = freshLeague(seed, l.id, 1);
  return out;
}

function freshLeague(seed, lid, season) {
  const clubs = clubsOf(lid);
  const last = clubs.slice().sort((a, b) => getClub(b).base - getClub(a).base);
  return { clubs, drift: driftOf(seed, clubs, season), last };
}

/**
 * 이 판에서 새로 열린 리그가 없는 저장에 그 리그를 넣는다 (제자리에서, state.js 의 repair 가 맨 먼저 부른다) → 넣은 리그 id 들.
 * 구단 · 흔들림 · 지난 순위는 initLeagues 와 같은 셈이고, 시즌 도중이면 내 리그를 따라 치른 라운드까지 순위표를 채운다.
 * 단계 2 부터의 결과는 저장의 난수(state.rng)를 쓰지 않으므로(_playLeagueRound) 동네 · 권역 리그의 앞으로의 결과는 달라지지 않는다. 두 번 불러도 같다.
 */
export function repairLeagues(d) {
  if (!isObj(d) || !isObj(d.leagues) || !Number.isInteger(d.seed)) return [];
  const s = isObj(d.season) && isObj(d.club) && isObj(d.season.tables) && isObj(d.season.scores) && Number.isInteger(d.season.n) && Number.isInteger(d.season.round) ? d.season : null;
  const mine = s ? Object.keys(d.leagues).find((l) => isObj(d.leagues[l]) && Array.isArray(d.leagues[l].clubs) && d.leagues[l].clubs.includes(d.club.id)) : null;
  const added = [];
  for (const { id: lid, tier } of LEAGUES) {
    if (tier < HASHED || d.leagues[lid] !== undefined) continue;      // 동네 · 권역 리그가 없는 문서는 상한 것이다: 지어 내지 않고 검사가 물리치게 둔다
    d.leagues[lid] = freshLeague(d.seed, lid, s ? s.n : 1);
    added.push(lid);
    if (!s || !mine) continue;
    const clubs = d.leagues[lid].clubs;
    s.tables[lid] = clubs.map(emptyRow);
    s.scores[lid] = [];
    const n = d.leagues[mine].clubs.length - 1, upto = Math.floor((Math.min(s.round, n) * (clubs.length - 1)) / n);
    for (let k = 0; k < upto; k++) _playLeagueRound(d, lid, k, null);
  }
  return added;
}

function driftOf(seed, clubs, season) {
  const d = CB.quick.drift;
  return clubs.map((c) => Math.round((rand(hashRng('drift', seed, c, season)) * 2 - 1) * d * 10) / 10);
}

/** 시즌을 새로 연다 (n 번째). 첫 라운드의 미션은 구단이 정해진 뒤 quest.js 의 _openRound 가 넣는다 */
export function _startSeason(state, n) {
  const tables = {};
  const scores = {};
  for (const lid of leagueIds(state)) {
    const lg = state.leagues[lid];
    lg.drift = driftOf(state.seed, lg.clubs, n);
    tables[lid] = lg.clubs.map(emptyRow);
    scores[lid] = [];
  }
  state.season = {
    n, round: 0, tries: 0, cupRound: 0, my: emptyMy(), results: [], tables, scores, mates: [0, 1, 2, 3, 4].map(() => [0, 0]), log: [],
    missions: { match: [], pick: 0, swap: null, season: [] }, advised: false, end: null, cup: null, skips: [], wish: null, fine: 0, plan: null,
  };
}

/**
 * 열두 구단 리그의 라운드 차례를 정해 season.plan 에 적는다 (제자리에서, TOP_SPEC 2.1). 두 번 불러도 같다. 부르는 자리는 _openRound(s) 의 바로 앞: 내 구단이 정해진 뒤다. null = 본래의 차례
 * 맞수전을 7라운드에, 가장 강한 구단을 마지막 라운드에 둔다. 라운드를 통째로 바꾸므로 모두가 라운드마다 한 경기씩 한다. 같은 쪽이 네 번 이어지는 라운드는 홈과 원정을 뒤집는다(~번호)
 */
export function _planSeason(s) {
  s.season.plan = null;
  const lid = myLeague(s).id, clubs = s.leagues[lid].clubs, P = SX.plan[clubs.length];
  if (!P) return;
  const me = clubs.indexOf(s.club.id), rounds = scheduleOf(s, lid).map((round) => round.find((f) => f[0] === me || f[1] === me)), list = rounds.map((f, k) => k);
  const put = (club, to) => { const i = list.findIndex((k) => clubs[rounds[k][0] === me ? rounds[k][1] : rounds[k][0]] === club); [list[i], list[to]] = [list[to], list[i]]; };
  const strong = clubs.filter((c) => c !== s.club.id).sort((a, b) => clubOvr(s, b, lid) - clubOvr(s, a, lid) || (a < b ? -1 : 1)), rival = getClub(s.club.id).rival;
  if (strong[0] === rival) { put(rival, P.top); put(strong[1], P.derby); } else { if (strong.includes(rival)) put(rival, P.derby); put(strong[0], P.top); }
  let side = null, run = 0;
  s.season.plan = list.map((k) => {
    let home = rounds[k][0] === me;
    const flip = home === side && run >= P.same;
    if (flip) home = !home;
    run = home === side ? run + 1 : 1;
    side = home;
    return flip ? ~k : k;
  });
}

/** 저장 문서의 열쇠 차례에 기대지 않는다 (난수를 쓰는 차례가 리그 차례다) */
function leagueIds(state) { return LEAGUES.map((l) => l.id).filter((id) => state.leagues[id]); }

export const myLeague = (state) => getLeague(leagueIds(state).find((l) => state.leagues[l].clubs.includes(state.club.id)));

/** 리그의 일정 (라운드마다 [홈 칸, 원정 칸]). 내 리그는 season.plan 의 차례다 */
export function scheduleOf(state, lid) {
  const base = roundRobin(state.leagues[lid].clubs.length, state.seed, lid, state.season.n), P = state.season.plan;
  return P && P.length === base.length && state.leagues[lid].clubs.includes(state.club.id) ? P.map((p) => (p < 0 ? base[~p].map(([h, a]) => [a, h]) : base[p])) : base;
}

/** 내 리그의 라운드 수 */
export function roundCount(state) { return state.leagues[myLeague(state).id].clubs.length - 1; }

export const seasonOver = (state) => !!state.season && state.season.round >= roundCount(state);

/** 라운드 k(0부터)의 내 경기 → { round, home: 내가 홈인가, opp: 구단 id, rival } | null */
export function fixtureAt(state, k) {
  const lid = myLeague(state).id;
  const clubs = state.leagues[lid].clubs;
  const me = clubs.indexOf(state.club.id);
  const row = (scheduleOf(state, lid)[k] || []).find((f) => f[0] === me || f[1] === me);
  if (!row) return null;
  const opp = clubs[row[0] === me ? row[1] : row[0]];
  return { round: k, home: row[0] === me, opp, rival: getClub(state.club.id).rival === opp };
}

export const currentFixture = (state) => (seasonOver(state) ? null : fixtureAt(state, state.season.round));

/** 이미 치른 경기들 → [[홈 칸, 원정 칸, 홈 골, 원정 골] …] */
export function gamesOf(state, lid) {
  const flat = state.season.scores[lid];
  const out = [];
  let k = 0;
  for (const round of scheduleOf(state, lid)) for (const f of round) {
    if (k >= flat.length) return out;
    out.push([f[0], f[1], flat[k], flat[k + 1]]);
    k += 2;
  }
  return out;
}

/** 순위표 (리그를 안 적으면 내 리그) */
export function standings(state, lid = myLeague(state).id) {
  return rankTable(state.leagues[lid].clubs, state.season.tables[lid], gamesOf(state, lid), state.seed, lid, state.season.n);
}

export const rankOf = (state, clubId, lid) => (standings(state, lid).find((x) => x.club === clubId) || { rank: 0 }).rank;

/** 지난 시즌의 순위 (첫 시즌은 기본 세기의 차례) */
export function lastRank(state, clubId) {
  for (const lid of leagueIds(state)) {
    const i = state.leagues[lid].last.indexOf(clubId);
    if (i >= 0) return i + 1;
  }
  return 0;
}

/** 일정과 결과 목록 → 라운드마다 [{ home, away, score: [홈, 원정] | null, mine }] */
export function calendar(state, lid = myLeague(state).id) {
  const clubs = state.leagues[lid].clubs;
  const flat = state.season.scores[lid];
  let k = 0;
  return scheduleOf(state, lid).map((round) => round.map((f) => {
    const score = k < flat.length ? [flat[k], flat[k + 1]] : null;
    k += 2;
    return { home: clubs[f[0]], away: clubs[f[1]], score, mine: clubs[f[0]] === state.club.id || clubs[f[1]] === state.club.id };
  }));
}

function _playLeagueRound(state, lid, k, mine) {
  const lg = state.leagues[lid];
  const tier = getLeague(lid).tier;
  const T = CB.tiers[tier];
  const own = tier >= HASHED ? hashRng('lg', state.seed, state.season.n, lid, k) : null;
  const roll = (fn) => (own ? fn(own) : draw(state, 'sim', fn));
  const rows = state.season.tables[lid];
  const flat = state.season.scores[lid];
  const me = lg.clubs.indexOf(state.club.id);
  const out = [];
  for (const [h, a] of scheduleOf(state, lid)[k]) {
    const isMine = mine && (h === me || a === me);
    const s = isMine ? (h === me ? [mine[0], mine[1]] : [mine[1], mine[0]])
      : roll((r) => quickResult(r, clubOvr(state, lg.clubs[h], lid), clubOvr(state, lg.clubs[a], lid), T.half, T));
    addResult(rows, h, a, s[0], s[1]);
    flat.push(s[0], s[1]);
    if (!isMine) out.push({ home: lg.clubs[h], away: lg.clubs[a], score: s });
  }
  return out;
}

/**
 * 한 라운드를 마친다: 내 경기의 점수 [내 골, 상대 골]을 넣고 같은 라운드의 다른 경기를 계산한다.
 * 다른 리그는 floor(r × m / n) 라운드까지 따라간다 (5.2). → 내 리그의 다른 경기들
 */
export function _playRound(state, mine) {
  const lid = myLeague(state).id;
  const n = roundCount(state);
  const others = _playLeagueRound(state, lid, state.season.round, mine);
  state.season.round += 1;
  state.season.tries = 0;
  for (const other of leagueIds(state)) {
    if (other === lid) continue;
    const size = state.leagues[other].clubs.length;
    const m = size - 1;
    const target = Math.floor((state.season.round * m) / n);
    let done = state.season.scores[other].length / size;      // 라운드마다 size/2 경기 × 숫자 2
    while (done < target) { _playLeagueRound(state, other, done, null); done += 1; }
  }
  return others;
}

/** 시즌이 끝난 리그들의 자리바꿈 → [{ up, down, from, to }] (state 는 그대로). 아랫리그 1위 ↔ 윗리그 꼴찌, 두 구단을 바꾸는 사이(SB.moves)는 1위 ↔ 끝에서 둘째, 2위 ↔ 꼴찌 */
export function swaps(state) {
  const out = [];
  for (const l of LEAGUES) {
    if (!l.up || !state.leagues[l.up]) continue;
    const low = standings(state, l.id);
    const high = standings(state, l.up);
    const n = SB.moves[l.tier] || 1;
    for (let i = 0; i < n; i++) out.push({ up: low[i].club, down: high[high.length - n + i].club, from: l.id, to: l.up });
  }
  return out;
}

/** 새 시즌으로 넘긴다: 지난 순위를 적고 승강 구단을 맞바꾼 뒤 다음 시즌을 연다 */
export function _rollOver(state) {
  const move = swaps(state);
  for (const lid of leagueIds(state)) state.leagues[lid].last = standings(state, lid).map((x) => x.club);
  for (const { up, down, from, to } of move) {
    const lo = state.leagues[from].clubs;
    const hi = state.leagues[to].clubs;
    lo[lo.indexOf(up)] = down;
    hi[hi.indexOf(down)] = up;
  }
  const n = state.season.n + 1;
  state.me.age += 1;
  _startSeason(state, n);
}

// ── 윗리그의 초대장 ───────────────────────────────────────────────────────────

/** 지금 받아 둔 초대장 → { tier, from } | null. 받은 시즌에만, 그 리그가 아직 내 위에 있을 때만 있다 (서명을 하면 transfer.js 가 지운다) */
export function callOf(state) {
  const c = state.call;
  if (!c || !state.club || !state.season || c.from !== state.season.n || c.tier <= state.club.tier) return null;
  return LEAGUES.some((l) => l.tier === c.tier && state.leagues[l.id]) ? { tier: c.tier, from: c.from } : null;
}

/** 내가 뛰지 않고 넘기는 라운드 k 의 어림 결과 [내 골, 상대 골] 과 우리 골을 나눈 칸들 (match.js 의 finishEarly · skipRound). cut = 우리 구단의 세기를 낮추는 값. 난수 흐름은 쓰지 않는다 */
export function earlyResult(state, k, cut = 0) {
  const f = fixtureAt(state, k), lid = myLeague(state).id, T = CB.tiers[state.club.tier], W = CB.leaders;
  const r = hashRng('early', state.seed, state.season.n, k), me = MY_SLOT[state.me.role];
  const [a, b] = f.home ? [state.club.id, f.opp] : [f.opp, state.club.id];
  const s = quickResult(r, clubOvr(state, a, lid) - (f.home ? cut : 0), clubOvr(state, b, lid) - (f.home ? 0 : cut), T.half, T);
  const mine = f.home ? s : [s[1], s[0]], mates = [0, 1, 2, 3, 4].map(() => [0, 0]);
  const not = (...out) => (w, i) => (out.includes(i) ? 0 : w);
  for (let g = 0; g < mine[0]; g++) {                                   // 골과 도움은 동료 넷의 것이다
    const by = weighted(r, W.goal.map(not(me)));
    mates[by][0] += 1;
    if (rand(r) < W.assisted) mates[weighted(r, W.assist.map(not(me, by)))][1] += 1;
  }
  return { score: mine, mates };
}

// ── 개인 순위 (5.4) ───────────────────────────────────────────────────────────

/** 다른 구단의 골과 도움을 칸마다 나눈다. 득점이 늘어도 앞의 골 임자는 바뀌지 않는다 */
function shareGoals(state, clubId, goals) {
  const W = CB.leaders;
  const list = [0, 1, 2, 3, 4].map(() => [0, 0]);
  for (let k = 0; k < goals; k++) {
    const r = hashRng('goal', state.seed, state.season.n, clubId, k);
    const s = weighted(r, W.goal);
    list[s][0] += 1;
    if (rand(r) < W.assisted) list[weighted(r, W.assist.map((w, i) => (i === s ? 0 : w)))][1] += 1;
  }
  return list;
}

/** 득점(kind 'g') 또는 도움('a') 순위 → [{ rank, name, club, role, n, me }] */
export function leaders(state, kind = 'g', limit = CB.leaders.show) {
  const lid = myLeague(state).id;
  const col = kind === 'a' ? 1 : 0;
  const all = [];
  state.leagues[lid].clubs.forEach((club, i) => {
    const mine = club === state.club.id;
    const squad = mine ? mySquad(state) : squadOf(state, club);
    const share = mine ? state.season.mates : shareGoals(state, club, state.season.tables[lid][i][3]);
    squad.forEach((d, slot) => {
      const me = mine && slot === MY_SLOT[state.me.role];
      const n = me ? state.season.my.raw[kind === 'a' ? 'a' : 'g'] : share[slot][col];
      if (n > 0) all.push({ rank: 0, name: d.name, club, role: d.role, n, me, lot: me ? 0 : hash('lead', state.seed, state.season.n, d.id) });
    });
  });
  all.sort((a, b) => b.n - a.n || a.lot - b.lot);
  all.forEach((x, k) => { x.rank = k > 0 && all[k - 1].n === x.n ? all[k - 1].rank : k + 1; delete x.lot; });
  const top = all.slice(0, limit);
  const own = all.find((x) => x.me);
  if (own && !top.includes(own)) top.push(own);
  return top;
}

/** 구단마다 간판 선수(key 'mvp')나 수비수('df')의 평균 평점: 세기와 승률과 흔들림 */
function raceOf(state, key) {
  const M = CB.mvpRace;
  const lid = myLeague(state).id;
  const clubs = state.leagues[lid].clubs;
  const mean = clubs.reduce((s, c) => s + clubOvr(state, c, lid), 0) / clubs.length;
  return clubs.map((c, i) => {
    const [w, d, l] = state.season.tables[lid][i];
    const win = (w + d * 0.5) / Math.max(1, w + d + l) - 0.5;
    const r = hashRng(key, state.seed, state.season.n, c);
    return M.base + (key === 'df' ? SX.df : 0) + (clubOvr(state, c, lid) - mean) * M.perOvr + win * M.win + gauss(r) * M.spread;
  });
}

/** 내가 시즌 최우수 선수인가: 구단마다 간판 선수의 평균 평점과 견준다 */
export function isSeasonMvp(state) {
  const mine = avgRate(state), clubs = state.leagues[myLeague(state).id].clubs;
  return Boolean(state.season.my.m) && raceOf(state, 'mvp').every((v, i) => clubs[i] === state.club.id || v < mine);
}

export const avgRate = (state) => (state.season.my.m ? state.season.my.rateSum / state.season.my.m : 0);

/** 예상 구경꾼 (라운드 k 의 내 경기): 두 팀의 순위가 높을수록, 맞수전일수록, 마지막 라운드일수록 많다 */
export function crowdAt(state, k) {
  const f = fixtureAt(state, k);
  if (!f) return 0;
  const lid = myLeague(state).id;
  const [lo, hi] = CB.tiers[getLeague(lid).tier].crowd;
  const size = state.leagues[lid].clubs.length;
  const rank = state.season.round ? (c) => rankOf(state, c, lid) : (c) => lastRank(state, c);      // 첫 라운드에는 순위표가 비어 있다: 지난 시즌의 순위로
  const ranks = (rank(state.club.id) + rank(f.opp)) / 2;
  const pull = 1 - (ranks - 1.5) / (size - 1.5);
  const mix = CB.crowd.pull * pull + CB.crowd.wobble * rand(hashRng('crowd', state.seed, state.season.n, k)) + (f.rival ? CB.crowd.rival : 0) + (k === roundCount(state) - 1 ? CB.crowd.last : 0);
  return Math.round(lo + (hi - lo) * Math.min(1, Math.max(0, mix)));
}

/**
 * 시즌 상 일곱을 저마다 누가 받는가, AWARDS(season_balance.js)의 차례로 → [{ id, me 내가 받는가, name 받는 선수, club 구단 id, n 견준 수(골 · 도움 · 실점) | null }] | [] 상이 없는 리그 (S-24, TOP_SPEC 5.3)
 * 시즌을 닫을 때 me 인 것의 id 가 season.end.awards 에 적힌다. 시상식은 받지 못한 상의 주인을 여기서 읽는다. 저장하지 않는다. 시즌 도중에는 지금까지의 순위이고, 첫 라운드 앞에는 []
 * 뛴 라운드가 지나온 라운드의 3분의 2(SB.award.play)에 못 미치면 받지 못한다. 발놀림도르(best_player)만은 지금의 isSeasonMvp 그대로다
 */
export function awardsOf(state) {
  const S = state.season, A = SB.award;
  if (!state.club || !S || !S.round || state.club.tier < A.from) return [];
  const lid = myLeague(state).id, clubs = state.leagues[lid].clubs, my = state.club.id, { role } = state.me, played = S.my.m > 0 && S.my.m >= S.round * A.play, mine = avgRate(state);
  const done = S.end && Array.isArray(S.end.awards) ? S.end.awards : null;            // 이미 받은 것은 적힌 대로: 뒤의 판에서 숫자가 바뀌어도 상패는 그대로다
  const man = (club, i) => (club === my ? mySquad(state) : squadOf(state, club))[i], face = (club) => { const list = squadOf(state, club); return list.reduce((a, d, i) => (i && d.ovr > a.ovr ? d : a), list[1]); };
  const best = (v, skip) => clubs.map((club, i) => ({ club, v: v[i] })).filter((x) => !skip || x.club !== my).sort((a, b) => b.v - a.v)[0];
  const lead = (kind) => { const L = leaders(state, kind, 9), own = L.find((x) => x.me && x.rank === 1); return { me: played && Boolean(own), who: L.find((x) => !x.me), own }; };
  const other = (key, list) => list[Math.floor(rand(hashRng(key, state.seed, S.n)) * list.length)];
  const df = raceOf(state, 'df'), gk = standings(state).filter((x) => played || role !== 'GK' || x.club !== my).sort((a, b) => a.ga - b.ga || a.rank - b.rank)[0], goals = lead('g'), pass = lead('a');
  const top = best(df, role === 'DF'), star = best(raceOf(state, 'mvp'), true).club, rest = clubs.filter((c) => c !== my), kid = other('young', rest);
  const rows = {
    top_scorer: goals, best_assist: pass,
    best_defender: { me: role === 'DF' && played && top.v < mine, who: { name: man(top.club, MY_SLOT.DF).name, club: top.club, n: null } },
    best_keeper: { me: role === 'GK' && gk.club === my, who: { name: man(gk.club, MY_SLOT.GK).name, club: gk.club, n: gk.ga }, own: { n: gk.ga } },
    best_player: { me: isSeasonMvp(state), who: { name: face(star).name, club: star, n: null } },
    young_player: { me: played && mine >= A.young && !((state.book || {}).seasons || []).some((x) => x.tier === state.club.tier && x.s !== S.n), who: { name: man(kid, 1 + Math.floor(rand(hashRng('kid', state.seed, S.n)) * 4)).name, club: kid, n: null } },
    best_goal: { me: played && [1, 2, 4, 8].filter((b) => S.fine & b).length >= A.fine, who: { ...(other('fine', leaders(state, 'g', 8).filter((x) => !x.me)) || {}), n: null } },
  };
  return AWARDS.map((id) => {
    const { me, who, own } = rows[id], got = done ? done.includes(id) : me, x = got ? { name: state.me.name, club: my, n: own ? own.n : null } : who || {};
    return { id, me: got, name: x.name || '', club: x.club || '', n: Number.isInteger(x.n) ? x.n : null };
  });
}
