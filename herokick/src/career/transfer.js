// src/career/transfer.js — 평판, 스카우트 보고서, 시즌 끝과 제안, 이적 · 잔류 (CAREER_SPEC 6.2 · 6.3 · 6.4). 담당 career.
//# allFunctionsCalledOnLoad

import { CB } from '../data/career/career_balance.js';
import { getClub, getLeague, leagueOfTier } from '../data/career/leagues.js';
import { draw, rand, hashRng } from './rng.js';
import { clamp } from './attrs.js';
import { clone, _releaseBank } from './growth.js';
import {
  standings, myLeague, avgRate, isSeasonMvp, seasonOver, swaps, _rollOver, _startSeason, rankOf, callOf, roundCount, _planSeason, fixtureAt, awardsOf,
} from './season.js';
import { contribOf } from './rating.js';
import { _makeArticle, statOf, tallyOf } from './news.js';
import { noteSeason } from './style.js';
import { bookSeason, sceneOf } from './book.js';
import { _openRound } from './quest.js';
import { SB, SX, WISHES } from '../data/career/season_balance.js';
import { _drawCup, cupMark, cupWins } from './cup.js';

const R = CB.rep;
/** 추천(recommend)이 보는 낮은 순위: 이 단계부터 끝에서 몇 자리까지인가. 경기를 정하지 않는 값이라 CB 가 아니라 여기 있다 (CB 가 바뀌면 진짜 경기를 다시 재야 한다) */
const LOW = { tier: 2, last: 2 };

/** 순위 점수: 1위 12 · 2위 8 · 3위 5 · 위쪽 절반 2 */
export function rankScore(rank, size) { return rank >= 1 && rank <= R.rank.length ? R.rank[rank - 1] : rank <= size / 2 ? R.rankHalf : 0; }

/** 평판 0 … 100 (6.2). 시즌 도중에도 '지금까지의 평판' 으로 쓴다. 라운드가 많은 리그에서도 미션의 몫은 7라운드와 같고, 컵의 우승과 준우승이 더해진다 (TOP_SPEC 3.6, 5.4) */
export function repOf(state) {
  const my = state.season.my;
  if (!my.m) return 0;
  const mean = {};
  for (const k of ['g', 'a', 'p', 'st', 'kd', 'sv', 'cl', 'conc']) mean[k] = my[k] / my.m;
  const lid = myLeague(state).id;
  const v = (avgRate(state) - R.rateFrom) * R.rateMul + contribOf(state.me.role, mean, state.club.tier)
    + rankScore(rankOf(state, state.club.id, lid), state.leagues[lid].clubs.length) + Math.min(R.missionMax, my.done * R.missionMul * (7 / roundCount(state)))
    + [0, 0, 0, SB.cup.rep.second, SB.cup.rep.win][cupMark(state.season.cup)];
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
    ready: my.m >= R.showFrom, open, call: !!callOf(state), rep: repOf(state), repNeed: repNeed(state), pop: state.me.pop, popNeed: up ? up.pneed : null,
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

/** 제안을 뽑는다 (offer 흐름. own = 저장의 난수를 쓰지 않을 때의 난수 상태) */
function _drawOffers(state, rep, mvp, own = null) {
  const roll = (fn) => (own ? fn(own) : draw(state, 'offer', fn));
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
      roll((r) => {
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
  // 두 단계 위의 제안만 온 시즌에도 바로 위의 리그(초대장이 있으면 그 리그)의 제안이 하나 있다: 새 리그를 모르고 건너뛰는 일이 없다
  const call = callOf(state), next = call ? call.tier : out.length ? tier + 1 : 0;
  if (next && !promoted && !out.some((o) => o.tier === next)) out.splice(2, 1, ...calledOffer(state, next, goingUp, goingDown));

  if (!promoted && rep >= R.same) {              // 같은 리그의 더 좋은 구단 한 곳
    const better = table.filter((x) => x.rank < my.rank && !goingUp.has(x.club));
    const c = roll((r) => pick(r, better));
    if (c) out.push(offerRow(state, 'same', c.club, tier, c.rank, 0, feeOf(tier)));
  }
  const loyal = Math.min(CB.pay.loyalMax, state.club.loyal + 1) * CB.pay.loyal;
  if (promoted) out.push(offerRow(state, 'promo', state.club.id, tier + 1, my.rank, loyal, 0));
  else if (goingDown.has(state.club.id)) {       // 내 구단만 내려간다. 같은 단계의 다른 구단이 반드시 손을 내민다
    if (!out.some((o) => o.tier === tier)) {
      const c = roll((r) => pick(r, table.filter((x) => x.club !== state.club.id && !goingUp.has(x.club))));
      out.push(offerRow(state, 'safe', c.club, tier, c.rank, 0, 0));
    }
  } else out.push(offerRow(state, 'stay', state.club.id, tier, my.rank, loyal, 0));
  return out;
}

/** 초대한 리그(또는 건너뛸 뻔한 바로 위의 리그)의 제안 하나: 아래쪽 절반의 구단 가운데 하나. 난수 흐름은 쓰지 않는다 → [제안] */
function calledOffer(state, tier, goingUp, goingDown) {
  const l = leagueOfTier(tier).find((x) => state.leagues[x.id]);
  const rows = standings(state, l.id), half = rows.length / 2;
  const free = rows.filter((x) => x.rank > half && !goingUp.has(x.club) && !goingDown.has(x.club));
  const c = free[Math.floor(rand(hashRng('call', state.seed)) * free.length)];
  return [offerRow(state, 'up', c.club, tier, c.rank, 0, feeOf(tier))];
}

/**
 * 추천 줄 (6.3): 바로 위의 리그(초대장이 있으면 초대한 리그)의 제안 가운데 수당이 가장 큰 것. 그런 제안이 없고 우리 팀이 올라가면 그 팀과 함께, 그것도 없으면 이 리그의 줄.
 *   두 단계 위의 제안은 저절로 골라지지 않는다: 새 리그를 모르고 건너뛰지 않게, 스스로 고르는 용감한 길로 둔다
 *   떡케이크(LOW.tier)부터는 끝에서 둘째(LOW.last) 안으로 마쳤으면 위의 제안이 있어도 이 리그의 줄이다: 위에서는 더 크게 진다. 초대장은 그보다 먼저다
 */
function recommend(state, offers, rank) {
  const tier = state.club.tier, call = callOf(state), to = call ? call.tier : tier + 1;
  const here = offers.find((o) => o.kind === 'stay' || o.kind === 'safe') || offers.find((o) => o.tier === tier);
  const low = !call && tier >= LOW.tier && rank > state.leagues[myLeague(state).id].clubs.length - LOW.last;
  const up = offers.filter((o) => o.tier === to && o.kind !== 'promo').reduce((a, b) => (a && a.wage >= b.wage ? a : b), null) || offers.find((o) => o.kind === 'promo');
  return Math.max(0, offers.indexOf((low && here) || up || here));
}

/** 마지막 경기 뒤: 순위 · 상금 · 약속 · 시즌 상 · 인기도 · 제안을 모두 정해 season.end 에 적는다. 결과는 여기서 저장되므로 다시 열어도 같다. report 를 주면 만든 기사의 갈래를 report.news 에 적는다 */
export function _closeSeason(state, report = {}) {
  const table = standings(state);
  const rank = table.find((x) => x.club === state.club.id).rank;
  const champ = rank === 1;
  const tier = state.club.tier;
  const mvp = isSeasonMvp(state);
  const rep = repOf(state);
  const prize = Math.round(((SB.prize[table.length] || CB.pay.rank)[rank - 1] || 0) * CB.tiers[tier].W);
  const S = state.season, cup = S.cup, w = wishOf(state), lv = w && w.state === 'ok' ? WISHES.find((x) => x.id === w.id).lv : -1, coin = lv < 0 ? 0 : Math.round(SB.wish.pay[lv] * CB.tiers[tier].W);
  const awards = awardsOf(state).filter((x) => x.me).map((x) => x.id);
  if (w) S.wish.done = lv >= 0;
  state.wallet.coin += prize + coin;
  const popFrom = state.me.pop, more = awards.filter((id) => id !== 'best_player').length * SB.award.pop + (lv === 2 ? SB.wish.popHard : 0);      // 제안의 문턱이 인기도를 읽는다: _drawOffers 보다 앞이다 (5.3)
  state.me.pop = Math.min(CB.pop.max, Math.round((state.me.pop + (champ ? CB.pop.title : 0) + (mvp ? CB.pop.seasonMvp : 0) + more) * 100) / 100);
  state.me.freeReset = true;
  const raw = S.my.raw, mark = cupMark(cup), k = (S.skips || []).length;
  noteSeason(state, champ, raw);
  state.history.push({ s: S.n, club: state.club.id, tier, rank, m: raw.m, g: raw.g, a: raw.a, rate: Math.round(avgRate(state) * 100) / 100, ...(k ? { k } : null), ...(mark ? { cup: mark } : null) });
  // 한 날에 기사 하나 (10.4): 2관왕, 더 올라갈 곳이 없는 우승(승격은 재계약 기사가 있다), 시즌 상
  const stat = statOf(state.me.role, raw), award = awards.includes('best_player') ? 'best_player' : awards[0];
  for (const [kind, on] of [['double', champ && mark === 4], ['champ', champ && myLeague(state).up === null], ['award', award]]) if (on && !report.news && _makeArticle(state, kind, kind === 'award' ? { stat, award } : { stat, scene: sceneOf(S) })) report.news = kind;
  const offers = _drawOffers(state, rep, mvp);
  state.season.end = {
    rank, champ, mvp, rep, rate: Math.round(avgRate(state) * 100) / 100, prize, pop: [popFrom, state.me.pop], moves: swaps(state), offers, pick: recommend(state, offers, rank),
    ...(tier >= SB.award.from ? { cup: cup ? cup.end : null, awards, wish: w ? { id: w.id, ok: lv >= 0, coin } : null } : null),
  };
  bookSeason(state);
  return state.season.end;
}

// ── 새 리그가 열린 날의 옛 저장 (state.js 의 repair 가 리그를 막 넣었을 때 한 번 부른다) ─────

/** 옛 저장의 한 시즌이 지금의 문턱을 넘었을 만한가. 적어 둔 것은 순위와 평점뿐이라 기여와 미션은 CB.rep.past 로 어림한다 */
const wasReady = (h, size) => h.rank === 1 || (h.rate - R.rateFrom) * R.rateMul + rankScore(h.rank, size) + R.past >= R.up;

/**
 * 이미 조건을 보여 준 저장은 한 시즌을 더 기다리지 않는다 (제자리에서) → 초대장이나 제안을 주었는가. opened = 이번에 새로 열린 리그들: 바로 위의 리그가 새로 열렸을 때만이다
 *   보여 준 것: 인기도가 넉넉하고, 이 리그에서 우승했거나 문턱을 넘을 만한 시즌을 보냈거나, 이번 시즌의 평판이 지금 이미 문턱을 넘었다
 *   시즌 도중이면 초대장(state.call)을 준다. 시즌이 끝난 화면이면 제안만 다시 뽑는다: 상금 · 인기도 · 기록은 이미 들어 있으므로 건드리지 않는다
 */
export function _inviteNow(d, opened) {
  const to = d.club ? d.club.tier + 1 : 0, l = to ? leagueOfTier(to).find((x) => opened.includes(x.id)) : null;
  if (!l || !d.season) return false;
  const size = d.leagues[myLeague(d).id].clubs.length, end = d.season.end;
  const shown = d.history.some((h) => h && h.tier === d.club.tier && wasReady(h, size)) || (d.season.my.m >= R.showFrom && repOf(d) >= repNeed(d));
  const ready = shown && d.me.pop >= CB.tiers[to].pneed;
  d.call = ready ? { tier: to, from: d.season.n } : null;
  if (!end) return ready;
  const own = hashRng('offer2', d.seed, d.season.n);
  end.moves = swaps(d);
  end.offers = _drawOffers(d, end.rep, end.mvp, own);
  end.pick = recommend(d, end.offers, end.rank);
  return end.offers.some((o) => o.tier >= to);
}

// ── 서명 ──────────────────────────────────────────────────────────────────────

/** 등 번호 바꾸기 → { ok, state }. 동료가 달고 있던 번호면 동료가 비켜 준다 (gen.js 의 mySquad) */
export function setNumber(state, no) {
  if (!Number.isInteger(no) || no < 1 || no > 99) return { ok: false, state };
  const s = clone(state);
  s.me.no = no;
  return { ok: true, state: s };
}

/** 새 시즌의 날을 정한다 (제자리에서): 구단이 정해진 뒤, 첫 라운드를 열기 바로 앞 */
function _setDays(s) { _planSeason(s); _drawCup(s, SB.cup.days[roundCount(s)] || null); }

// ── 계약 카드와 이번 시즌의 약속 (TOP_SPEC 5.1 · 5.2) ─────────────────────────

/** 이 제안에 서명할 때 고를 수 있는 계약 카드 → ['pay', 'grow', 'fame'] | [] (S-10) */
export const cardsOf = (offer) => (offer && offer.tier >= SB.card.from ? ['pay', 'grow', 'fame'] : []);

/** 이 제안의 구단이 내미는 약속 셋 → [쉬움, 보통, 도전] 의 id | [] 약속이 없는 리그. 씨앗이 정하므로 다시 열어도 같다 (S-10) */
export function wishesOf(state, offer) {
  if (!offer || !state.season || offer.tier < SB.wish.from) return [];
  const l = leagueOfTier(offer.tier).find((x) => state.leagues[x.id]);
  if (!l) return [];
  const clubs = state.leagues[l.id].clubs.slice();                        // 승격과 강등을 마친 뒤의 그 리그
  for (const m of swaps(state)) { if (m.to === l.id) clubs[clubs.indexOf(m.down)] = m.up; if (m.from === l.id) clubs[clubs.indexOf(m.up)] = m.down; }
  const can = { cup: offer.tier >= SB.cup.from, rival: clubs.includes(getClub(offer.club).rival), last: standings(state, l.id).filter((x) => x.club !== offer.club && clubs.includes(x.club)).length >= 3 };
  const r = hashRng('wish', state.seed, state.season.n + 1, offer.club), had = state.season.wish ? state.season.wish.show : [];
  const show = [], kin = (id) => SX.kin.some((k) => k.includes(id) && show.some((y) => k.includes(y)));
  for (const lv of [0, 1, 2]) {
    const all = WISHES.filter((x) => x.lv === lv && (!x.when || can[x.when])), fresh = all.filter((x) => !had.includes(x.id)), some = fresh.length ? fresh : all, apart = some.filter((x) => !kin(x.id)), list = apart.length ? apart : some;
    show.push(list[Math.floor(rand(r) * list.length)].id);
  }
  return show;
}

/** V12 의 세 구단: 지난 시즌에 순위가 높았고 지금 이 리그에 있는 셋 (나는 빼고) */
export const threeOf = (state) => { const L = state.leagues[myLeague(state).id]; return L.last.filter((c) => c !== state.club.id && L.clubs.includes(c)).slice(0, 3); };

/** 포지션마다 견주는 상 (V13) */
const OWN = { FW: 'top_scorer', MF: 'best_assist', DF: 'best_defender', GK: 'best_keeper' };

/** 이번 시즌의 약속의 형편 → { id, need, now, left, state: 'on' | 'ok' | 'lost' } | null (S-9). 읽을 때마다 센다. now · left 는 순위의 약속이면 순위와 남은 계단이다 */
export function wishOf(state) {
  const S = state.season, x = S && S.wish ? WISHES.find((y) => y.id === S.wish.pick) : null;
  if (!x || !state.club) return null;
  const { id } = x, { role } = state.me, { tier } = state.club, need = (x.by ? x.by[role] : x.n)[tier], n = roundCount(state), over = seasonOver(state), me = state.club.id, raw = S.my.raw;
  if (!need) return null;
  const all = S.results.map((res, k) => ({ k, res, w: res[0] === 'W', ga: Number(res.split('-')[1]), skip: (S.skips || []).includes(k) })), mine = all.filter((g) => !g.skip);
  const say = (now, how, left = Math.max(0, need - now)) => ({ id, need, now, left, state: how });
  const count = (now, rest) => say(now, now >= need ? 'ok' : over || now + rest < need ? 'lost' : 'on');      // 세는 약속: 다 채우면 바로 이룬 것이고, 남은 경기로 모자라면 못 지킨다
  if (id === 'V01' || id === 'V05' || id === 'V10') {
    const T = standings(state), now = S.round ? T.find((y) => y.club === me).rank : 0, left = Math.max(0, now - need), others = T.filter((y) => y.club !== me);
    const out = others[need - 1].pts > T.find((y) => y.club === me).pts + CB.table.win * (n - S.round);        // 그 자리의 구단을 이제 따라잡을 수 없다
    return say(now, over ? (left ? 'lost' : 'ok') : out ? 'lost' : 'on', left);
  }
  if (id === 'V02') return count(mine.filter((g) => g.w && fixtureAt(state, g.k).home).length, Array.from({ length: n - S.round }, (_, i) => fixtureAt(state, S.round + i)).filter((f) => f.home).length);
  if (id === 'V03' || id === 'V08') return role === 'GK' ? count(mine.filter((g) => g.ga <= (id === 'V03' ? 1 : 0)).length, n - S.round) : count(role === 'FW' ? raw.g : role === 'MF' ? raw.g + raw.a : raw.st, Infinity);
  if (id === 'V04' || id === 'V09' || id === 'V11') { const c = S.cup, now = cupWins(c); return count(now, !c || c.end !== null ? 0 : 3 - c.at); }
  if (id === 'V07') { let run = 0, top = 0; for (const g of mine) { run = g.res[0] === 'L' ? 0 : run + 1; top = Math.max(top, run); } return count(top >= need ? top : run, n - S.round); }
  const met = (club) => all.find((g) => fixtureAt(state, g.k).opp === club), lost = (club) => { const g = met(club); return g ? !g.w : over; };
  if (id === 'V06') {
    const foe = getClub(me).rival, beat = met(foe), now = beat && beat.w ? 1 : 0;
    return say(now, lost(foe) || (over && rankOf(state, foe) < rankOf(state, me)) ? 'lost' : over ? 'ok' : 'on');
  }
  if (id === 'V12') { const three = threeOf(state); return count(three.filter((c) => { const g = met(c); return g && g.w; }).length, three.filter((c) => !met(c)).length); }
  const got = awardsOf(state).find((a) => a.id === OWN[role]), now = got && got.me ? 1 : 0;                  // V13
  return say(now, over ? (now ? 'ok' : 'lost') : 'on');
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
  _setDays(s);
  _openRound(s);
  const article = _makeArticle(s, 'join', {});
  return { state: s, sign: signInfo('book', s, 0), article };
}

/** 시즌 끝의 제안을 받아들인다. index = season.end.offers 의 칸, card 고른 계약 카드 · pick 고른 약속(없으면 지금까지와 똑같다. 16.3) → joinClub 과 같은 모양 */
export function acceptOffer(state, index, { card = null, pick = null } = {}) {
  const end = state.season && state.season.end;
  const o = end && end.offers[index];
  if (!o || !seasonOver(state)) throw new Error('career: no such offer');
  const s = clone(state);
  const from = s.club.id, cards = cardsOf(o), wishes = pick ? wishesOf(state, o) : [];
  const stat = statOf(s.me.role, s.season.my.raw), scene = sceneOf(s.season), tally = tallyOf(s.season);
  const same = o.club === from;
  const climb = o.tier > s.club.tier;
  _rollOver(s);
  s.club = {
    id: o.club, tier: o.tier, since: same ? s.club.since : s.season.n, years: o.tier === s.club.tier ? s.club.years + 1 : 1, card: cards.length ? (cards.includes(card) ? card : s.club.card) : null,
    wage: o.wage, loyal: same ? Math.min(CB.pay.loyalMax, s.club.loyal + 1) : 0,
  };
  s.call = null;                                  // 초대장은 받은 시즌의 끝까지다: 서명을 했으면 답을 한 것이다
  if (wishes.includes(pick)) s.season.wish = { show: wishes, pick, done: null };
  _setDays(s);
  _openRound(s);
  s.wallet.coin += o.fee;
  const bank = climb ? _releaseBank(s) : null;
  const kind = o.kind === 'promo' ? 'up' : same ? 'stay' : 'join';
  const article = _makeArticle(s, kind, { from: same ? null : from, stat, climb, scene, tally });
  return { state: s, sign: { ...signInfo(kind === 'up' ? 'up' : same ? 'renew' : 'join', s, o.fee), three: threeOf(s) }, article, bank };
}
