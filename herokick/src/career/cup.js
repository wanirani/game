// src/career/cup.js — 골이야컵: 어느 날인가, 대진, 날마다의 진행, 상 (docs/TOP_SPEC.md 3장). 담당 가(시즌과 컵의 규칙).
//# allFunctionsCalledOnLoad
// 숫자는 season_balance.js 의 SB.cup(규칙)과 foe_balance.js 의 FB.cup(상대의 세기)에 있다. 난수는 hashRng 만 쓴다: 저장의 난수 흐름은 한 번도 더 뽑지 않는다.
// 부르는 차례(16.2): season · quest · gen 은 이 파일을 부르지 않는다. 이 파일은 그 셋과 quicksim 을 부르고, transfer · match · state · news 가 이 파일을 부른다.
//
//   season.cup = null | { id: 'kr_cup', field: 구단 여덟(0번은 내 구단), due: [끝난 라운드 셋], at: 다음 단계 0 … 3, tries, res: 골 수 14개까지, win: 이긴 자리 7개까지, my: ['W2-1' | 'L0-1g' | 'W1-1j'], sp: 오늘의 스페셜 | '', end: null | 'win' | 'out' | 'rest', coin }
//     8강 넷의 자리 0–1 2–3 4–5 6–7, 4강 둘, 결승 하나. win 은 그 차례로 이긴 구단의 자리(0 … 7)다: win[0 … 3] 8강 · win[4 … 5] 4강 · win[6] 결승. 내 경기는 언제나 단계마다 첫 경기다

import { CB } from '../data/career/career_balance.js';
import { FB } from '../data/career/foe_balance.js';
import { SB, SX } from '../data/career/season_balance.js';
import { LEAGUES, OPEN_TIER, getClub, getLeague } from '../data/career/leagues.js';
import { venueName } from '../data/career/venues.js';
import { hashRng, rand, weighted } from './rng.js';
import { clamp, isObj } from './attrs.js';
import { roundCount, seasonOver } from './season.js';
import { clubOvr, leagueOf } from './gen.js';
import { quickResult, tieWinner } from './quicksim.js';
import { cupSpecial } from './quest.js';
import { clone } from './growth.js';

export const CUP_ID = 'kr_cup';
const C = SB.cup;

// ── 어느 날인가 ───────────────────────────────────────────────────────────────

/** 이번 단계에서 만나는 구단의 자리: 8강은 1번, 4강은 둘째 경기의 이긴 쪽, 결승은 다른 쪽 4강의 이긴 쪽 */
const foeSeat = (cup, stage) => (stage === 0 ? 1 : cup.win[stage === 1 ? 1 : 5]);

const tierOf = (state, id) => getLeague(leagueOf(state, id)).tier;

/** 이 짝에서 구단 a 의 홈인가 (3.4): 낮은 리그 구단의 홈, 같은 리그면 씨앗이 정한다. 결승은 중립이라 null. pair 0 은 언제나 내 경기의 짝이다 */
function atHome(state, stage, a, b, pair = 0) {
  if (stage === 2) return null;
  const x = tierOf(state, a), y = tierOf(state, b);
  return x !== y ? x < y : rand(hashRng('cuph', state.seed, state.season.n, stage, ...(pair ? [pair] : []))) < 0.5;
}

/**
 * 오늘은 무슨 날인가 → null 시즌이 끝났거나 없음 | { kind: 'cup', stage: 0 | 1 | 2, opp 구단 id, lid 그 구단의 리그 id, home: true | false | null } | { kind: 'league', round }
 * 어느 날인지는 이 함수 하나만 정한다. 화면과 흐름은 season.cup 을 바로 읽지 않는다 (S-1)
 */
export function dayOf(state) {
  if (!state || !state.club || !state.season || seasonOver(state)) return null;
  const S = state.season, c = S.cup;
  if (!c || c.end !== null || c.at >= 3 || S.round < c.due[c.at]) return { kind: 'league', round: S.round };
  const opp = c.field[foeSeat(c, c.at)], lid = leagueOf(state, opp);
  return { kind: 'cup', stage: c.at, opp, lid, home: atHome(state, c.at, state.club.id, opp) };
}

// ── 대진 (3.2) ────────────────────────────────────────────────────────────────

/** 그 단계의 짝들 → [[자리, 자리] …]. 앞 단계의 이긴 자리가 다 적혀 있어야 한다 */
const pairsOf = (c, stage) => (stage === 0 ? [[0, 1], [2, 3], [4, 5], [6, 7]] : stage === 1 ? [[c.win[0], c.win[1]], [c.win[2], c.win[3]]] : [[c.win[4], c.win[5]]]);

/** 그 단계가 열렸다: 오늘의 스페셜을 정해 적는다. 뒤의 판에서 표가 바뀌어도 킥오프한 경기의 약속은 그대로다 (12.3) */
function _openStage(s) {
  const c = s.season.cup;
  c.sp = cupSpecial(s, { stage: c.at, up: tierOf(s, c.field[foeSeat(c, c.at)]) > s.club.tier });
}

/** 대진을 뽑아 s.season.cup 에 넣는다 (제자리에서). due = 몇 라운드를 마친 뒤인가 셋. 단계가 SB.cup.from 보다 낮으면 null. 두 번 불러도 같다. 부르는 자리는 _openRound(s) 의 바로 앞이다: _startSeason 안에서는 s.club 이 아직 옛 구단이다 */
export function _drawCup(s, due) {
  const tier = s.club ? s.club.tier : 0, seats = C.seats[OPEN_TIER];
  s.season.cup = null;
  if (!due || !seats || tier < C.from || tier > C.to) return;
  const r = hashRng('cup', s.seed, s.season.n), got = [];
  for (const l of LEAGUES) {                                    // 단계의 차례로. 내 구단은 내 리그의 자리 하나를 차지한다
    if (!seats[l.tier] || !s.leagues[l.id]) continue;
    const rest = s.leagues[l.id].clubs.filter((id) => id !== s.club.id);
    for (let k = l.tier === tier ? 1 : 0; k < seats[l.tier]; k++) got.push({ id: rest.splice(weighted(r, rest.map((id) => C.draw + getClub(id).base)), 1)[0], tier: l.tier });
  }
  const tiers = Object.keys(seats).map(Number), from = tiers[weighted(r, tiers.map((t) => (got.some((x) => x.tier === t) ? C.foe[tier][t] : 0)))], mine = got.filter((x) => x.tier === from);
  const foe = mine[Math.floor(rand(r) * mine.length)].id, power = (x) => clubOvr(s, x.id);
  const a = got.filter((x) => x.id !== foe).sort((x, y) => power(y) - power(x) || (x.id < y.id ? -1 : 1)).map((x) => x.id);      // a[0] 이 가장 강하다: 결승에서야 만난다
  s.season.cup = { id: CUP_ID, field: [s.club.id, foe, a[1], a[4], a[0], a[5], a[2], a[3]], due: due.slice(), at: 0, tries: 0, res: [], win: [], my: [], sp: '', end: null, coin: 0 };
  _openStage(s);
}

/** 오늘의 컵 경기 → null | { stage, opp, lid, home, tier 구장의 리그 단계, venue 구장 이름, crowd, boost 상대에게 더할 세기, up 윗리그 구단인가, say '' | 'big' | 'small' | 'final', sp 스페셜 id } (match.js 의 preview 와 kickoff) */
export function cupFixture(state) {
  const d = dayOf(state);
  if (!d || d.kind !== 'cup') return null;
  const { stage, opp, lid, home } = d, me = state.club.id, foe = getLeague(lid).tier, tier = home === null ? Math.max(...LEAGUES.filter((l) => state.leagues[l.id]).map((l) => l.tier)) : home ? state.club.tier : foe;
  const ours = clubOvr(state, me), real = clubOvr(state, opp, lid), [lo, hi] = FB.cup.band[stage];        // 띠 (3.3): 우리와 견주어 너무 세지도 너무 약하지도 않게
  const [low, high] = CB.tiers[tier].crowd, base = (getClub(me).base + getClub(opp).base) / 2;
  const mix = home === null ? C.final : CB.crowd.pull * base + CB.crowd.wobble * rand(hashRng('cupcrowd', state.seed, state.season.n, stage)) + C.crowd[stage];
  return {
    stage, opp, lid, home, tier, venue: home === null ? SX.venue : venueName(tier, getClub(home ? me : opp)), crowd: Math.round(home === null ? high * mix : low + (high - low) * clamp(mix, 0, C.final - 0.03)),      // 결승을 넘지 않는다
    boost: Math.round((clamp(real, ours + lo, ours + hi) - real) * 100) / 100, up: foe > state.club.tier, say: stage === 2 ? 'final' : stage === 0 && real > ours + hi ? 'big' : stage === 1 && real < ours + lo ? 'small' : '', sp: state.season.cup.sp,
  };
}

// ── 진행 ──────────────────────────────────────────────────────────────────────

/** 내가 뛰지 않는 짝 하나를 정해 적는다. 비기면 골든골 하나를 더한다: 대진표에 점수가 같은 채로 이긴 구단이 생기지 않는다 */
function _play(s, c, stage, pair, [a, b]) {
  const A = c.field[a], B = c.field[b], home = atHome(s, stage, A, B, pair), first = home !== false, r = hashRng('cupr', s.seed, s.season.n, stage, pair);
  const x = clubOvr(s, first ? A : B), y = clubOvr(s, first ? B : A), g = quickResult(r, x, y, CB.tiers[s.club.tier].half, { ai: 'normal', goals: FB.cup.goals }, home === null);
  if (g[0] === g[1]) g[tieWinner(r, x, y)] += 1;
  const [p, q] = first ? g : [g[1], g[0]];
  c.res.push(p, q);
  c.win.push(p > q ? a : b);
}
const _settle = (s, c, stage, from) => pairsOf(c, stage).forEach((two, k) => { if (k >= from) _play(s, c, stage, k, two); });

/** 이 단계의 구단이 컵을 들면 받는 상금(W) */
export const cupWinOf = (tier) => SX.cupWin[tier] || C.pay.win;

/** 내 결과 { gf, ga, win, how } 를 적고 같은 단계의 나머지를 정한 뒤 다음 단계로 (제자리에서) → 상금(코인). 상금은 컵이 끝난 경기에서 하나만 준다 (3.6) */
export function _cupTurn(s, mine) {
  const c = s.season.cup, stage = c.at, foe = foeSeat(c, stage), W = CB.tiers[s.club.tier].W, P = C.pay;
  c.my.push(`${mine.win ? 'W' : 'L'}${mine.gf}-${mine.ga}${mine.how === 'golden' ? 'g' : mine.how ? 'j' : ''}`);
  c.res.push(mine.gf, mine.ga);
  c.win.push(mine.win ? 0 : foe);
  _settle(s, c, stage, 1);
  c.at = stage + 1; c.tries = 0;
  let coin = 0;
  if (!mine.win) { coin = Math.round([0, P.semi, P.second][stage] * W); _restCup(s, 'out'); }
  else if (stage === 2) { coin = Math.round(cupWinOf(s.club.tier) * W); c.end = 'win'; }
  else _openStage(s);
  c.coin += coin;
  return coin;
}

/** 남은 컵을 모두 정하고 닫는다 (제자리에서). how = 'out' 졌다 | 'rest' 쉰다 · 시즌을 일찍 마친다. 쉬면 그 단계의 상대가 뛰지 않고 올라간다 */
export function _restCup(s, how) {
  const c = s.season && s.season.cup;
  if (!c || c.end !== null) return;
  const from = c.at;
  if (how === 'rest' && from < 3) { const foe = foeSeat(c, from); c.res.push(...OFF); c.win.push(foe); _settle(s, c, from, 1); }
  for (let k = how === 'rest' ? from + 1 : from; k < 3; k++) _settle(s, c, k, 0);
  c.end = how; c.at = 3; c.tries = 0;
}
/** 뛰지 않은 경기의 점수: 저장의 모양을 지키는 값이고 대진표에는 보이지 않는다 */
const OFF = [0, 3];

/** 어떻게 끝났는가 → 0 뛰지 않음 | 1 8강 | 2 4강 | 3 준우승 | 4 우승 (책의 시즌 줄과 history 의 cup) */
export const cupMark = (c) => (!c ? 0 : c.end === 'win' ? 4 : c.my.length);
/** 이번 컵에서 이긴 경기 수 */
export const cupWins = (c) => (c ? c.my.filter((x) => x[0] === 'W').length : 0);

/** '이번 컵은 쉬기' → { ok, state }. 8강의 킥오프 전에만 ok (S-6) */
export function restCup(state) {
  const d = dayOf(state);
  if (!d || d.kind !== 'cup' || d.stage !== 0 || state.season.cup.tries > 0) return { ok: false, state };
  const s = clone(state);
  _restCup(s, 'rest');
  return { ok: true, state: s };
}

// ── 화면이 읽는 것 ─────────────────────────────────────────────────────────────

/** 그 단계의 결과를 보여도 되는가: 정해져 있고, 그 컵의 날이 왔다 (3.2 의 5) */
const openAt = (state, c, stage) => c.win.length >= [4, 6, 7][stage] && state.season.round >= c.due[stage];

/** 화면이 그릴 대진표 → null 컵이 없는 시즌 | { cols: [8강 넷, 4강 둘, 결승 하나], my 내 구단이 선 칸 [열, 줄], next 다음에 결과가 열리는 날(끝난 라운드 수) | null }. 칸 = { home, away 구단 id | null, score: [골, 골] | null, win 구단 id | null, open 결과를 보여도 되는가, how: null | 'golden' | 'on' 판정 } (S-4). 뛰지 않고 넘긴 내 칸은 score 가 null 이다 */
export function cupBoard(state) {
  const c = state.season && state.season.cup;
  if (!c) return null;
  const open = [0, 1, 2].map((k) => openAt(state, c, k));
  const cols = [4, 2, 1].map((n, stage) => Array.from({ length: n }, (_, k) => {
    if (stage && !open[stage - 1]) return { home: null, away: null, score: null, win: null, open: false, how: null };
    const [a, b] = pairsOf(c, stage)[k], A = c.field[a], B = c.field[b], first = atHome(state, stage, A, B, k) !== false, i = [0, 4, 6][stage] + k, two = [c.res[i * 2], c.res[i * 2 + 1]];
    const mine = a === 0, off = mine && c.end === 'rest' && stage >= c.my.length, last = mine && c.my[stage] ? c.my[stage].slice(-1) : '';
    return { home: first ? A : B, away: first ? B : A, score: open[stage] && !off ? (first ? two : [two[1], two[0]]) : null, win: open[stage] ? c.field[c.win[i]] : null, open: open[stage], how: open[stage] ? { g: 'golden', j: 'on' }[last] || null : null };
  }));
  const shut = open.indexOf(false);
  return { cols, my: [c.end === null ? c.at : Math.min(2, c.my.length - (c.end === 'rest' ? 0 : 1)), 0], next: shut < 0 ? null : c.due[shut] };
}

/** 시즌의 날을 차례대로 → [{ kind: 'league', round, skip 결과만 보았는가 } | { kind: 'cup', stage, res 내 결과 글자 | null, rest 뛰지 않고 닫힌 날인가 }] (S-5) */
export function calendarOf(state) {
  const S = state.season, c = S.cup, skips = S.skips || [], out = [];
  for (let round = 0; round < roundCount(state); round++) {
    const stage = c ? c.due.indexOf(round) : -1;
    if (stage >= 0) out.push({ kind: 'cup', stage, res: c.my[stage] || null, rest: c.end !== null && !c.my[stage] });
    out.push({ kind: 'league', round, skip: skips.includes(round) });
  }
  return out;
}

// ── 저장 고치기 ───────────────────────────────────────────────────────────────

const ints = (a, max, lo, hi) => Array.isArray(a) && a.length <= max && a.every((v) => Number.isInteger(v) && v >= lo && v <= hi);
const RES = /^[WDL]\d+-\d+[gj]?$/;

/** 읽은 문서의 컵이 상했으면 null 로 (제자리에서) → 고쳤는가. 칸이 없는 것(undefined)은 상한 것이 아니다: state.js 의 _cupNow 가 정한다 */
export function repairCup(d) {
  const s = d.season;
  if (!isObj(s) || s.cup === undefined || s.cup === null) return false;
  const c = s.cup;
  const ok = isObj(c) && c.id === CUP_ID && Array.isArray(c.field) && c.field.length === 8 && new Set(c.field).size === 8 && c.field.every((id) => typeof id === 'string' && getClub(id)) && isObj(d.club) && c.field[0] === d.club.id
    && ints(c.due, 3, 0, 99) && c.due.length === 3 && c.due[0] < c.due[1] && c.due[1] < c.due[2] && Number.isInteger(c.at) && c.at >= 0 && c.at <= 3 && Number.isInteger(c.tries) && c.tries >= 0
    && ints(c.win, 7, 0, 7) && ints(c.res, 14, 0, 99) && c.res.length === c.win.length * 2 && (c.end !== null || c.win.length >= [0, 4, 6, 7][c.at])
    && Array.isArray(c.my) && c.my.length <= 3 && c.my.every((x) => RES.test(x)) && typeof c.sp === 'string' && [null, 'win', 'out', 'rest'].includes(c.end) && Number.isInteger(c.coin) && c.coin >= 0;
  if (ok) return false;
  s.cup = null;
  return true;
}
