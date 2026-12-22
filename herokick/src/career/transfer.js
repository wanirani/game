// src/career/transfer.js — 평판, 스카우트 보고서, 시즌 끝과 제안, 이적 · 잔류 (CAREER_SPEC 6.2 · 6.3 · 6.4). 담당 career.

import { CB } from '../data/career/career_balance.js';
import { getLeague, leagueOfTier } from '../data/career/leagues.js';
import { draw, rand } from './rng.js';
import { clamp } from './attrs.js';
import { clone, _releaseBank } from './growth.js';
import { MY_SLOT, squadOf } from './gen.js';
import {
  standings, myLeague, avgRate, isSeasonMvp, seasonOver, swaps, _rollOver, _startSeason, rankOf,
} from './season.js';
import { contribOf } from './rating.js';
import { _makeArticle, statOf } from './news.js';

const R = CB.rep;

/** 순위 점수: 1위 12 · 2위 8 · 3위 5 · 위쪽 절반 2 */
export function rankScore(rank, size) { return rank >= 1 && rank <= R.rank.length ? R.rank[rank - 1] : rank <= size / 2 ? R.rankHalf : 0; }

/** 평판 0 … 100 (6.2). 시즌 도중에도 '지금까지의 평판' 으로 쓴다 */
export function repOf(state) {
  const my = state.season.my;
  if (!my.m) return 0;
  const mean = {};
  for (const k of ['g', 'a', 'p', 'st', 'kd', 'sv', 'cl', 'conc']) mean[k] = my[k] / my.m;
  const lid = myLeague(state).id;
  const v = (avgRate(state) - R.rateFrom) * R.rateMul + contribOf(state.me.role, mean, state.club.tier)
    + rankScore(rankOf(state, state.club.id, lid), state.leagues[lid].clubs.length) + Math.min(R.missionMax, my.done * R.missionMul);
  return Math.round(clamp(v, 0, 100) * 10) / 10;
}

/** 같은 단계에서 보낸 시즌이 쌓일수록 낮아지는 문턱 (지금 시즌 포함 몇 번째인가) */
export function repNeed(state) {
  const years = state.club ? state.club.years - 1 : 0;
  return Math.max(R.floor, R.up - R.relief * years);
}

/** 리그 탭의 스카우트 보고서 (6.3): 조건과 지금 값 */
export function scoutReport(state) {
  const tier = state.club.tier;
  const my = state.season.my;
  const up = CB.tiers[tier + 1];
  const open = up ? leagueOfTier(tier + 1).length > 0 : false;
  return {
    ready: my.m >= R.showFrom, open, rep: repOf(state), repNeed: repNeed(state), pop: state.me.pop, popNeed: up ? up.pneed : null,
    skipRep: R.skip, skipOpen: leagueOfTier(tier + 2).length > 0, early: R.showFrom,
  };
}

// ── 시즌 끝 ───────────────────────────────────────────────────────────────────

const wageOf = (tier, bonus = 0) => Math.round(CB.tiers[tier].W * (1 + bonus));
const feeOf = (tier) => CB.tiers[tier].W * CB.pay.sign;

function offerRow(state, kind, clubId, tier, rank, bonus, fee) {
  return {
    id: `${kind}.${clubId}`, kind, club: clubId, tier, wage: wageOf(tier, bonus), games: CB.tiers[tier].n,
    fee, rank, lvCap: CB.tiers[tier].lvCap,
  };
}

/** 제안을 뽑는다 (offer 흐름) */
function _drawOffers(state, rep, mvp) {
  const tier = state.club.tier;
  const table = standings(state);
  const my = table.find((x) => x.club === state.club.id);
  const move = swaps(state);
  const goingUp = new Set(move.map((m) => m.up));
  const goingDown = new Set(move.map((m) => m.down));
  const promoted = goingUp.has(state.club.id);
  const out = [];
  const pick = (r, list) => (list.length ? list[Math.floor(rand(r) * list.length)] : null);
  const fromLeague = (kind, t) => {
    for (const l of leagueOfTier(t)) {
      if (!state.leagues[l.id]) continue;
      const rows = standings(state, l.id).filter((x) => !goingDown.has(x.club) && !goingUp.has(x.club));
      const half = state.leagues[l.id].clubs.length / 2;
      draw(state, 'offer', (r) => {
        const low = pick(r, rows.filter((x) => x.rank > half));
        const high = pick(r, rows.filter((x) => x.rank <= half));
        if (low) out.push(offerRow(state, kind, low.club, t, low.rank, 0, feeOf(t)));
        if (high) out.push(offerRow(state, kind, high.club, t, high.rank, CB.pay.topHalf, feeOf(t)));
        const champ = rows.find((x) => x.rank === 1);
        if (champ && state.me.pop >= CB.tiers[t].pneed + CB.pop.eliteOver && (!high || high.club !== champ.club)) {
          out.push(offerRow(state, kind, champ.club, t, 1, CB.pay.topHalf, feeOf(t)));
        }
      });
    }
  };
  const P = state.me.pop;
  const skip = CB.tiers[tier + 2] && !R.noSkipAbroad.includes(tier) && rep >= R.skip && P >= CB.tiers[tier + 2].pneed && (mvp || my.rank === 1);
  if (skip) fromLeague('skip', tier + 2);
  if (!out.length && CB.tiers[tier + 1] && rep >= repNeed(state) && P >= CB.tiers[tier + 1].pneed) fromLeague('up', tier + 1);
  out.splice(3);

  if (!promoted && rep >= R.same) {              // 같은 리그의 더 좋은 구단 한 곳
    const better = table.filter((x) => x.rank < my.rank && !goingUp.has(x.club));
    const c = draw(state, 'offer', (r) => pick(r, better));
    if (c) out.push(offerRow(state, 'same', c.club, tier, c.rank, 0, feeOf(tier)));
  }
  const loyal = Math.min(CB.pay.loyalMax, state.club.loyal + 1) * CB.pay.loyal;
  if (promoted) out.push(offerRow(state, 'promo', state.club.id, tier + 1, my.rank, loyal, 0));
  else if (goingDown.has(state.club.id)) {       // 내 구단만 내려간다. 같은 단계의 다른 구단이 반드시 손을 내민다
    if (!out.some((o) => o.tier === tier)) {
      const c = draw(state, 'offer', (r) => pick(r, table.filter((x) => x.club !== state.club.id && !goingUp.has(x.club))));
      out.push(offerRow(state, 'safe', c.club, tier, c.rank, 0, 0));
    }
  } else out.push(offerRow(state, 'stay', state.club.id, tier, my.rank, loyal, 0));
  return out;
}

/** 추천 줄 (6.3): 가장 높은 단계의 제안 가운데 수당이 가장 큰 것. 제안이 없으면 내 팀에 남는 줄(승격 · 잔류 · 같은 리그의 손길) */
function recommend(offers, tier) {
  const up = offers.filter((o) => o.tier > tier && o.kind !== 'promo');
  if (!up.length) return Math.max(0, offers.findIndex((o) => o.kind === 'promo' || o.kind === 'stay' || o.kind === 'safe'));
  const best = up.reduce((a, b) => (b.tier > a.tier || (b.tier === a.tier && b.wage > a.wage) ? b : a));
  return offers.indexOf(best);
}

/** 마지막 경기 뒤: 순위 · 상금 · 인기도 · 제안을 모두 정해 season.end 에 적는다. 결과는 여기서 저장되므로 다시 열어도 같다 */
export function _closeSeason(state) {
  const table = standings(state);
  const rank = table.find((x) => x.club === state.club.id).rank;
  const champ = rank === 1;
  const tier = state.club.tier;
  const mvp = isSeasonMvp(state);
  const rep = repOf(state);
  const prize = Math.round((CB.pay.rank[rank - 1] || 0) * CB.tiers[tier].W);
  state.wallet.coin += prize;
  const popFrom = state.me.pop;
  state.me.pop = Math.min(CB.pop.max, Math.round((state.me.pop + (champ ? CB.pop.title : 0) + (mvp ? CB.pop.seasonMvp : 0)) * 100) / 100);
  state.me.freeReset = true;
  const raw = state.season.my.raw;
  state.history.push({ s: state.season.n, club: state.club.id, tier, rank, m: raw.m, g: raw.g, a: raw.a, rate: Math.round(avgRate(state) * 100) / 100 });
  const offers = _drawOffers(state, rep, mvp);
  state.season.end = {
    rank, champ, mvp, rep, rate: Math.round(avgRate(state) * 100) / 100, prize, pop: [popFrom, state.me.pop], moves: swaps(state), offers, pick: recommend(offers, tier),
  };
  return state.season.end;
}

// ── 서명 ──────────────────────────────────────────────────────────────────────

/** 그 구단에서 쓸 번호: 비어 있으면 그대로, 아니면 가장 가까운 빈 번호 */
export function freeNumber(state, clubId, want) {
  const mySlot = MY_SLOT[state.me.role];
  const used = new Set(squadOf(state, clubId).filter((_, i) => i !== mySlot).map((d) => d.no));
  for (let k = 0; k < 99; k++) for (const n of [want + k, want - k]) if (n >= 1 && n <= 99 && !used.has(n)) return n;
  return want;
}

/** 등 번호 바꾸기 → { ok, state } */
export function setNumber(state, no) {
  if (!Number.isInteger(no) || no < 1 || no > 99 || (state.club && freeNumber(state, state.club.id, no) !== no)) return { ok: false, state };
  const s = clone(state);
  s.me.no = no;
  return { ok: true, state: s };
}

/** 우리 팀에서 이미 쓰는 등 번호들 (나는 뺀다) */
export function takenNumbers(state) {
  return state.club ? squadOf(state, state.club.id).filter((_, i) => i !== MY_SLOT[state.me.role]).map((d) => d.no) : [];
}

const signInfo = (kind, state, fee) => ({ kind, club: state.club.id, tier: state.club.tier, wage: state.club.wage, games: CB.tiers[state.club.tier].n, no: state.me.no, fee });

/**
 * 첫 구단에 들어간다 (선수 만들기 끝). 새 state 는 도장이 찍힐 때 저장한다.
 * → { state, sign: { kind, club, tier, wage, games, no, fee }, article }
 */
export function joinClub(state, clubId) {
  const lid = Object.keys(state.leagues).find((l) => state.leagues[l].clubs.includes(clubId));
  if (state.club || !lid || getLeague(lid).tier !== 0) throw new Error(`career: cannot join ${clubId}`);
  const s = clone(state);
  s.club = { id: clubId, tier: 0, since: 1, years: 1, card: null, wage: wageOf(0), loyal: 0 };
  _startSeason(s, 1);
  s.me.no = freeNumber(s, clubId, s.me.no);
  const article = _makeArticle(s, 'join', {});
  return { state: s, sign: signInfo('book', s, 0), article };
}

/** 시즌 끝의 제안을 받아들인다. index = season.end.offers 의 칸 → joinClub 과 같은 모양 */
export function acceptOffer(state, index) {
  const end = state.season && state.season.end;
  const o = end && end.offers[index];
  if (!o || !seasonOver(state)) throw new Error('career: no such offer');
  const s = clone(state);
  const from = s.club.id;
  const stat = statOf(s.me.role, s.season.my.raw);
  const same = o.club === from;
  const climb = o.tier > s.club.tier;
  _rollOver(s);
  s.club = {
    id: o.club, tier: o.tier, since: same ? s.club.since : s.season.n, years: o.tier === s.club.tier ? s.club.years + 1 : 1, card: s.club.card,
    wage: o.wage, loyal: same ? Math.min(CB.pay.loyalMax, s.club.loyal + 1) : 0,
  };
  s.wallet.coin += o.fee;
  s.me.no = freeNumber(s, o.club, s.me.no);
  const bank = climb ? _releaseBank(s) : null;
  const kind = o.kind === 'promo' ? 'up' : same ? 'stay' : 'join';
  const article = _makeArticle(s, kind, { from: same ? null : from, stat, climb });
  return { state: s, sign: signInfo(kind === 'up' ? 'up' : same ? 'renew' : 'join', s, o.fee), article, bank };
}
