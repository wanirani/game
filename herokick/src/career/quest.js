// src/career/quest.js — 라운드의 미션을 여닫는 일과 스페셜 미션 (CAREER_SPEC 6.5). 담당 career.
//# allFunctionsCalledOnLoad
//
//   state.quest = { past, off, next, on, seen, coupons, tally }      시즌과 이적을 넘어 이어진다. 시험판 6 까지의 저장에는 없다: state.js 의 repair 가 채운다
//     past     지난 라운드들의 미션 셋 [[쉬움, 보통, 도전] …] 뒤가 가장 가까운 것, 넷까지        off  바꿔서 버린 [id, 라운드]
//     next     다음 스페셜이 나올 라운드 (커리어를 통틀어 센 번호: clockOf)
//     on       지금 걸린 스페셜 { id, from 시작한 라운드, step 지나온 경기 수, sum 모은 수 } | null
//     seen     나온 스페셜의 id (뒤가 최근)        coupons  스타일 상점 이용권 [{ off: 50 | 100, max 이 값까지의 물건 }]        tally  [나온 수, 해낸 수]
//   season.missions = { match, pick, swap, season }     swap = 이번 라운드에 바꾼 칸 | null
//
//   freshQuest() · repairQuest(doc) → 고쳤는가 · renewOffer(doc) 시험판 6 까지의 저장에 새 셋을 바로
//   _openRound(s)          이번 라운드의 셋과 스페셜을 정한다 (제자리에서). 정한 것은 저장되므로 껐다 켜도 같다
//   _dropDaySpecial(s)     남은 라운드를 뛰지 않고 시즌을 마칠 때, 그날의 스페셜을 거둔다
//   _turnRound(s, special)  방금 끝난 라운드의 셋을 past 에 적고 다음 라운드를 연다
//   swapMission(st, i)     → { ok, code, state }     한 라운드에 한 번
//   specialInfo(st, half) · specialLine(on, role, half) · specialStatus(on, view)        화면에 보일 것
//   _judgeSpecial(s, mis, k, half) → report.special | null     상을 준다 (경기를 넣을 때 · 포기할 때 한 번)
//
// 난수 흐름(state.rng)은 쓰지 않는다: 씨앗 + 라운드 번호의 hash 로만 정한다. 상은 경기 결과와 함께 한 번에 들어가고, 못 해도 잃는 것은 없다.

import { CB } from '../data/career/career_balance.js';
import { SPECIALS, SPECIAL_SKIP } from '../data/career/specials.js';
import { MISSION_WEAK } from '../data/career/missions.js';
import { hashRng, rand, weighted } from './rng.js';
import { fixtureAt, roundCount, seasonOver } from './season.js';
import { isWide, offerMissions, okMissions, swapFor, goalOf, statusOf, showOf, runOf, knownMission, oldMission, asksOf, missionAsks } from './missions.js';
import { clone } from './growth.js';
import { owned, _giveGear } from './gear.js';
import { getLeague } from '../data/career/leagues.js';
import { styleOfClub } from '../data/career/club_style.js';
import { leagueOf, starOf } from './gen.js';
import { isObj } from './attrs.js';

const Q = CB.quest;
const BY = new Map(SPECIALS.map((x) => [x.id, x]));
const PAST = 4;

export const specialOf = (id) => BY.get(id) || null;
export const freshQuest = () => ({ past: [], off: [], next: -1, on: null, seen: [], coupons: [], tally: [0, 0] });

/** 커리어를 통틀어 몇 번째 라운드인가 (0부터). 닫힌 시즌은 history 에 들어 있다 */
export function clockOf(st) {
  const past = (st.history || []).reduce((a, h) => a + ((h && h.m) | 0), 0), S = st.season;
  return past + (S && !S.end ? S.round - (Array.isArray(S.skips) ? S.skips.length : 0) : 0);      // 결과만 본 라운드는 history.m 에도 없다: 시즌이 닫혀도 시계가 뒤로 가지 않는다 (TOP_SPEC 4.4)
}

/** 이 포지션의 줄. 없으면 null */
const rowOf = (m, role) => (!m ? null : m.by ? (m.by[role] ? { ...m, ...m.by[role], by: null } : null) : m);
const lenOf = (m) => m.len || 1;
/** 그날에만 뜻이 있는 스페셜인가: 맞수전 · 마지막 경기 · 상대의 색깔 */
const dated = (m) => Boolean(m.when || m.foe);
/** 이 리그의 이 포지션에게는 새로 내지 않는 스페셜인가 */
export const skippedSpecial = (id, role, tier) => Boolean(((SPECIAL_SKIP[tier] || {})[role] || []).includes(id));

// ── 라운드 열기 ────────────────────────────────────────────────────────────────

/** 이번 상대의 빈 곳에 맞는 미션들 (12.1): 컵케이크 리그부터. 그 아래는 null 이라 셋이 앞 판과 같다 */
const weakOf = (s) => (s.club && s.club.tier >= 4 && !seasonOver(s) ? MISSION_WEAK[styleOfClub(fixtureAt(s, s.season.round).opp)] || null : null);
const where = (s) => ({ weak: weakOf(s), seed: s.seed, season: s.season.n, round: s.season.round, role: s.me.role, tier: s.club ? s.club.tier : 0, past: s.quest.past, off: s.quest.off.map(([id, k]) => [id, clockOf(s) - k]), on: s.quest.on ? rowOf(BY.get(s.quest.on.id), s.me.role) : null });

/** 스페셜 하나를 고른다. 요즘 나온 것과 이번 라운드의 미션이 이미 시키는 것은 빼고, 맞수전 · 마지막 라운드에만 나오는 것은 그날 더 잘 뽑힌다 */
function drawSpecial(s, k) {
  const f = fixtureAt(s, s.season.round);
  const last = s.season.round === roundCount(s) - 1, star = starOf(s, f.opp), day = { rival: f.rival, last, home: f.home, away: !f.home, star: Boolean(star && star.slot) };      // 골키퍼인 별은 세는 칸(o.star)이 보지 않는다. 'cup' 은 여기에 없다
  const fit = SPECIALS.filter((m) => s.club.tier >= m.tier[0] && s.club.tier <= m.tier[1] && (!m.by || m.by[s.me.role]) && !skippedSpecial(m.id, s.me.role, s.club.tier)
    && (!m.when || day[m.when]) && (!m.foe || styleOfClub(f.opp) === m.foe));
  const taken = new Set(s.season.missions.match.flatMap(missionAsks));
  for (const back of [Q.fresh, Math.floor(Q.fresh / 2), 1]) {
    const seen = new Set(s.quest.seen.slice(-back));
    const list = fit.filter((m) => !seen.has(m.id) && !asksOf(rowOf(m, s.me.role)).some((a) => taken.has(a)));
    if (list.length) return list[weighted(hashRng('special', s.seed, k), list.map((m) => (dated(m) ? Q.day : 1)))];
  }
  return null;
}

/** 다음 스페셜까지 쉬는 라운드 수. 맞수전이나 마지막 라운드가 닿는 자리에 있으면 그날을 더 좋아한다 */
function gapFrom(s, k) {
  const r0 = s.season.end ? -1 : s.season.round;
  const w = Q.gap.map((g) => {
    if (r0 < 0) return 1;
    const f = r0 + g < roundCount(s) ? fixtureAt(s, r0 + g) : null;
    return f && (f.rival || r0 + g === roundCount(s) - 1) ? Q.day : 1;
  });
  return Q.gap[weighted(hashRng('special-gap', s.seed, k), w)];
}

export function _openRound(s) {
  if (!s.quest) s.quest = freshQuest();
  if (seasonOver(s)) return;                                            // 시즌이 끝났으면 다음 시즌이 시작될 때 연다 (구단이 바뀔 수 있다)
  s.season.missions = { match: offerMissions(where(s)), pick: 0, swap: null, season: s.season.missions ? s.season.missions.season || [] : [] };
  const q = s.quest, k = clockOf(s);
  if (q.next < 0) q.next = Q.first[Math.floor(rand(hashRng('special-first', s.seed)) * Q.first.length)];
  if (q.on || k < q.next) return;
  const m = drawSpecial(s, k);
  if (!m) { q.next = k + 1; return; }
  q.on = { id: m.id, from: k, step: 0, sum: 0 };
  q.seen = [...q.seen, m.id].slice(-Q.keep);
  q.tally[0] += 1;
}

/** 셋 가운데 하나를 같은 수준의 다른 미션으로. 라운드마다 한 번이고, 무엇이 나올지는 씨앗이 정한다 → { ok, code: null | 'done' | 'none', state } */
export function swapMission(state, i) {
  const m = state.season && !seasonOver(state) ? state.season.missions : null;
  if (!m || !Number.isInteger(i) || i < 0 || i > 2) return { ok: false, code: 'none', state };
  if (Number.isInteger(m.swap)) return { ok: false, code: 'done', state };
  const id = swapFor(m.match, i, where(state));
  if (!id) return { ok: false, code: 'none', state };
  const s = clone(state);
  s.quest.off.push([m.match[i], clockOf(s)]);
  s.season.missions.match[i] = id;
  s.season.missions.swap = i;
  s.season.missions.pick = i;
  return { ok: true, code: null, state: s };
}
/** 이번 라운드에 바꿀 수 있는가 (시험판 6 의 미션 셋은 그대로 둔다) */
export const canSwap = (state) => { const m = state.season.missions; return !Number.isInteger(m.swap) && [0, 1, 2].some((i) => swapFor(m.match, i, where(state))); };

// ── 스페셜 ─────────────────────────────────────────────────────────────────────

const wage = (st) => CB.tiers[st.club.tier].W;

/** 상을 실제 수로 → { coin, pop, train, coupon: { off, max 코인 } | null, boots: 색 번호 | null, gear: 물건 id (물건을 주는 상일 때만) }. 이미 가진 축구화나 물건이면 그만큼 코인을 더 준다 */
function prizeOf(st, m) {
  const p = m.prize;
  const got = [p.boots, p.gear].filter((x) => x !== undefined).map((x) => owned(st, x)), again = got.filter(Boolean).length;
  return {
    coin: Math.round(((p.coin || 0) + again * Q.again) * wage(st)), pop: p.pop || 0, train: p.train || 0,
    coupon: p.coupon ? { off: p.coupon.off, max: p.coupon.max * wage(st) } : null, boots: p.boots !== undefined && !owned(st, p.boots) ? p.boots : null, ...(p.gear && !owned(st, p.gear) ? { gear: p.gear } : null),
  };
}

/**
 * 스페셜 한 줄의 글자 열쇠와 수 → { id, key 글자 열쇠의 앞, goal · short 할 일의 열쇠, n, show, goals 내준 골을 세는가, len, step, last 이번에 해내면 끝인가, want 모을 수(0 이면 모으는 것이 아니다) } | null
 * on = { id, sum, step } : 저장의 quest.on, 또는 경기의 intent 에 적힌 것 (경기 화면은 저장을 보지 않는다)
 */
export function specialLine(on, role, half) {
  const m = on && rowOf(BY.get(on.id), role);
  if (!m) return null;
  const end = isWide(m, half) ? '.l' : m.txt ? `.${m.txt}` : '';
  const key = `career.special.${m.id}`;
  const g = m.sum ? null : goalOf(m, role, half);
  const len = lenOf(m), step = on.step | 0;
  return { id: m.id, key, goal: `${key}.g${end}`, short: `${key}.s${end}`, n: m.sum ? m.sum[1] : g.n, show: m.sum ? 'count' : showOf(g), run: m.sum ? null : runOf(g), goals: Boolean(g && g.most && g.most[0] === 'o.g'), len, step, last: Boolean(m.sum) || step + 1 >= len, want: m.sum ? m.sum[1] : 0 };
}

/**
 * 이번 라운드에 걸린 스페셜 → { …specialLine, turn 몇 번째 경기인가(1부터), sum 모은 수, prize, stepCoin } | null. 컵의 날에는 on 에 그날의 것 { id, sum: 0, step: 0 } 을 준다
 */
export function specialInfo(st, half, on = st.quest && st.quest.on) {
  const x = on && st.club && specialLine(on, st.me.role, half);
  if (!x) return null;
  const m = rowOf(BY.get(on.id), st.me.role);
  return { ...x, turn: Number.isInteger(on.from) ? Math.max(1, clockOf(st) - on.from + 1) : 1, sum: on.sum, prize: prizeOf(st, m), stepCoin: x.len > 1 && !m.sum ? Math.round(Q.step * wage(st)) : 0 };
}

/** 경기 중의 형편 (missions.js 의 statusOf 와 같은 모양). on = { id, sum } 은 경기의 intent 에 적힌 것. 모으는 스페셜은 앞 경기에서 모은 수에 더한다 */
export function specialStatus(on, { role, half, mis, period = 1, over = false }) {
  const m = on && rowOf(BY.get(on.id), role);
  if (!m) return null;
  if (!m.sum) return statusOf(goalOf(m, role, half), { mis, period, over });
  const have = (on.sum | 0) + (mis[m.sum[0]] || 0), full = have >= m.sum[1];
  return { have, need: m.sum[1], hold: false, state: full ? 'done' : over ? 'fail' : 'run' };
}

/**
 * 경기가 끝났다: 걸린 스페셜을 판정하고 상을 준다 (제자리에서, 경기마다 한 번). mis = null 이면 포기한 경기다: 실패로 끝난다. k = 그 경기의 라운드 번호(clockOf)
 * → { id, state: 'done' 다 해냈다 | 'step' 다음 경기로 이어진다 | 'fail', have, need, step, len, want, coin, prize | null } | null. 코인(coin)과 훈련(prize.train)은 match.js 가 수당 · 훈련 기회와 함께 넣는다
 */
export function _judgeSpecial(s, mis, k, half) {
  const q = s.quest, on = q.on;
  if (!on) return null;
  const m = rowOf(BY.get(on.id), s.me.role);
  if (!m) { q.on = null; return null; }                                 // 모르는 스페셜: 없던 것으로 한다
  const st = mis ? specialStatus(on, { role: s.me.role, half, mis, period: 2, over: true }) : { have: m.sum ? on.sum : 0, need: m.sum ? m.sum[1] : 0, state: 'fail' };
  const len = lenOf(m), turn = k - on.from + 1;
  const out = { id: m.id, state: 'fail', have: st.have, need: st.need, step: on.step, len, want: m.sum ? m.sum[1] : 0, coin: 0, prize: null };
  if (m.sum) {
    on.sum = st.have;
    on.step = Math.min(len - 1, turn);
    out.state = st.state === 'done' ? 'done' : mis && turn < len ? 'step' : 'fail';
  } else if (st.state === 'done') {
    out.step = on.step + 1;
    out.state = out.step >= len ? 'done' : 'step';
    on.step = Math.min(len - 1, out.step);
  }
  if (out.state === 'step') {
    if (!m.sum) out.coin = Math.round(Q.step * wage(s));
    return out;
  }
  if (out.state === 'done') { _prize(s, m, out); q.tally[1] += 1; }
  q.on = null;
  return out;
}

/** 해낸 스페셜의 상을 준다 (제자리에서). 코인과 훈련은 match.js 가 수당 · 훈련 기회와 함께 넣는다 */
function _prize(s, m, out) {
  const P = prizeOf(s, m), q = s.quest;
  out.prize = P;
  out.coin = P.coin;
  if (P.coupon) q.coupons = [...q.coupons, P.coupon].slice(-Q.coupons);
  if (P.boots !== null) { s.me.ownBoots.push(P.boots); s.me.look.boots = P.boots; }      // 받자마자 신는다. 선수 화면에서 언제든 바꿔 신는다
  if (P.gear) _giveGear(s, P.gear, { wear: 'empty' });                                   // 머리가 비어 있으면 바로 쓴다. 쓰고 있던 모자는 벗기지 않는다
  s.me.pop = Math.min(CB.pop.max, Math.round((s.me.pop + P.pop) * 100) / 100);           // 인기도 상은 적힌 만큼 그대로 (단계의 배수를 거치지 않는다)
}

/** 스페셜이 끝난 라운드 뒤에, 라운드와 시즌이 넘어간 다음 부른다: 다음 스페셜의 때를 정한다 */
function restSpecial(s) { const k = clockOf(s); s.quest.next = k + gapFrom(s, k); }

/** 내가 뛰지 않고 라운드를 넘길 때 (match.js 의 finishEarly · skipRound): 그날에만 뜻이 있는 스페셜은 없던 것으로 한다. 나머지는 다음 경기로 이어진다 */
export function _dropDaySpecial(s) {
  const q = s.quest, m = q && q.on && BY.get(q.on.id);
  if (!m || !dated(m)) return;
  q.on = null;
  q.tally[0] -= 1;
  restSpecial(s);
}

/**
 * 경기를 넣은 뒤 한 번 (match.js 의 finish, 시즌이 닫힌 뒤): 끝난 라운드의 셋을 past 에 적고 다음 라운드를 연다. special = _judgeSpecial 의 값
 * soon = 새것이 없던 경기였다: 다음 경기에 스페셜을 앞당긴다 (문 K5, 컵케이크 리그부터)
 */
export function _turnRound(s, special, soon = false) {
  const q = s.quest, k = clockOf(s);
  q.past = [...q.past, s.season.missions.match.slice()].slice(-PAST);
  q.off = q.off.filter((x) => k - x[1] <= PAST);
  if (special && !q.on) restSpecial(s);
  if (soon && q.next > k) q.next = k;
  _openRound(s);
}

// ── 저장 고치기 ────────────────────────────────────────────────────────────────

const intIn = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
const okOn = (x, role) => isObj(x) && BY.has(x.id) && (!BY.get(x.id).by || Boolean(BY.get(x.id).by[role])) && intIn(x.from, 0, 1e6) && intIn(x.step, 0, lenOf(BY.get(x.id)) - 1) && intIn(x.sum, 0, 999);
const okCoupon = (x) => isObj(x) && [50, 100].includes(x.off) && intIn(x.max, 1, 99999);

/** 읽은 문서의 quest 칸을 쓸 수 있게 만든다 (제자리에서) → 상한 것을 고쳤으면 true. 칸이 없는 것(시험판 6 까지)은 상한 것이 아니다: 다음 라운드에 첫 스페셜이 나온다 */
export function repairQuest(d) {
  if (!isObj(d.me) || !Array.isArray(d.history)) return false;
  if (d.quest === undefined) {
    d.quest = freshQuest();
    if (isObj(d.season)) d.quest.next = clockOf(d) + (d.season.end ? 0 : 1);
    return false;
  }
  const o = isObj(d.quest) ? d.quest : {};
  const past = Array.isArray(o.past) ? o.past.filter((x) => Array.isArray(x) && x.length === 3 && x.every(knownMission)).slice(-PAST) : [];
  const off = Array.isArray(o.off) ? o.off.filter((x) => Array.isArray(x) && knownMission(x[0]) && intIn(x[1], 0, 1e6)).slice(-PAST) : [];
  const tally = Array.isArray(o.tally) && o.tally.length === 2 && o.tally.every((v) => intIn(v, 0, 1e6)) ? o.tally : [0, 0];
  const next = {
    past, off, next: intIn(o.next, -1, 1e6) ? Math.min(o.next, isObj(d.season) ? clockOf(d) + Q.gap[Q.gap.length - 1] + 1 : 1e6) : isObj(d.season) ? clockOf(d) + 1 : -1, on: okOn(o.on, d.me.role) ? { ...o.on } : null,
    seen: Array.isArray(o.seen) ? o.seen.filter((x) => BY.has(x)).slice(-Q.keep) : [], coupons: Array.isArray(o.coupons) ? o.coupons.filter(okCoupon).slice(-Q.coupons).map((x) => ({ off: x.off, max: x.max })) : [], tally,
  };
  const bad = JSON.stringify(Object.keys(next).map((k) => o[k])) !== JSON.stringify(Object.keys(next).map((k) => next[k]));
  d.quest = { ...o, ...next };                                         // 이 판이 모르는 칸은 남긴다 (TOP_SPEC 15.2)
  return bad;
}
/**
 * 시험판 6 까지의 저장을 처음 열 때 한 번 (quest 칸이 막 생겼을 때만): 이번 라운드를 아직 한 번도 뛰지 않았으면 옛 셋을 바로 새 셋으로 바꾼다.
 * 킥오프한 적이 있으면(tries > 0) 고른 미션을 끝까지 둔다. 씨앗이 정하므로 몇 번을 열어도 같은 셋이고, 저장의 다른 칸은 건드리지 않는다. 첫 스페셜은 다음 라운드다.
 */
export function renewOffer(d) {
  const s = d.season;
  if (!isObj(s) || s.end || s.tries !== 0 || !isObj(s.missions) || !isObj(d.club) || !okMissions(s.missions.match, d.me.role) || !s.missions.match.every(oldMission)) return false;
  s.missions = { ...s.missions, match: offerMissions(where(d)), pick: 0, swap: null };
  return true;
}
/** 이번 라운드의 셋이 망가졌을 때 다시 뽑는다 */
export function repairOffer(d) {
  const role = d.me.role;
  const m = d.season.missions;
  if (isObj(m) && okMissions(m.match, role) && intIn(m.pick, 0, 2)) { if (!(m.swap === null || intIn(m.swap, 0, 2))) m.swap = null; return false; }
  const round = intIn(d.season.round, 0, 1e4) ? d.season.round : 0;
  d.season.missions = { ...(isObj(m) ? m : {}), match: offerMissions({ seed: d.seed, season: d.season.n, round, role, tier: isObj(d.club) ? d.club.tier : 0, past: d.quest.past }), pick: 0, swap: null };
  return true;
}

// ── 컵의 스페셜 (TOP_SPEC 12.3) ────────────────────────────────────────────────

/** 오늘 컵 경기의 스페셜 id | '' 없음. stage 0 … 2, up = 윗리그 구단을 만나는가. 해시로 정하므로 다시 열어도 같다. 이번 시즌의 앞 단계에 나온 것은 빼고, 저장의 quest 는 읽지도 고치지도 않는다 (S-17) */
export function cupSpecial(state, { stage, up }) {
  const c = state.season.cup, tier = state.club.tier, had = new Set();
  let id = '';
  for (let k = 0; k <= stage; k++) {                                    // 앞 단계의 것은 적혀 있지 않다: 같은 해시로 다시 셈한다
    const high = k === stage ? up : Boolean(c) && getLeague(leagueOf(state, c.field[k === 0 ? 1 : c.win[1]])).tier > tier;
    const list = SPECIALS.filter((m) => m.when === 'cup' && tier >= m.tier[0] && tier <= m.tier[1] && (!m.by || m.by[state.me.role]) && !had.has(m.id) && (!m.cup || ((!m.cup.up || high) && k >= (m.cup.from || 0))));
    id = list.length ? list[weighted(hashRng('cup-sp', state.seed, state.season.n, k), list.map((m) => m.weight || 1))].id : '';
    had.add(id);
  }
  return id;
}

/** 컵의 스페셜을 해냈는가 → { ok, got 세어진 수, need, reward 표의 상 | null }. counts = null 이면 기권. result = 'W' | 'L': 점수가 같은 판정승도 이긴 것이다. 저장은 고치지 않는다 (S-17) */
export function judgeCup(id, role, half, counts, result) {
  const mis = counts && result === 'W' && !(counts['t.g'] > counts['o.g']) ? { ...counts, 't.g': counts['o.g'] + 1 } : counts;
  const st = mis && specialStatus({ id, sum: 0 }, { role, half, mis, period: 3, over: true }), ok = Boolean(st && st.state === 'done');
  return { ok, got: st ? st.have : 0, need: st ? st.need : 0, reward: ok ? BY.get(id).prize : null };
}

/** 컵의 날의 스페셜을 판정하고 상을 준다 (제자리에서) → _judgeSpecial 과 같은 모양 | null */
export function _judgeCupDay(s, id, mis, half, result) {
  const m = rowOf(BY.get(id), s.me.role);
  if (!m) return null;
  const j = judgeCup(id, s.me.role, half, mis, result), out = { id, state: j.ok ? 'done' : 'fail', have: j.got, need: j.need, step: j.ok ? 1 : 0, len: 1, want: 0, coin: 0, prize: null };
  if (j.ok) _prize(s, m, out);
  return out;
}
