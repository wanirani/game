// src/career/stake.js — 지금 걸린 것 한 줄과 다른 구장의 소식 (docs/TOP_SPEC.md 2.4 · 2.5). 담당 가(시즌과 컵의 규칙).
//# allFunctionsCalledOnLoad
// 둘 다 읽기만 하고 저장하지 않는다. 이 파일은 season · cup · transfer 를 부르고, match.js 와 화면이 이 파일을 부른다 (16.2).
// 다른 구장의 결과는 씨앗이 이미 정해 두었지만 stakeOf 는 그것을 쓰지 않는다: 미리 아는 것처럼 말하면 긴장이 없어진다. 확정이라는 말은 다른 경기가 어떻게 끝나도 그럴 때만 한다.

import { CB } from '../data/career/career_balance.js';
import { SB } from '../data/career/season_balance.js';
import { TEXT_CUP } from '../data/career/text_cup.js';
import { getClub, clubShort, leagueOfTier } from '../data/career/leagues.js';
import { hashRng, rand } from './rng.js';
import { clone } from './growth.js';
import { standings, myLeague, scheduleOf, roundCount, seasonOver, currentFixture, leaders, _playRound } from './season.js';
import { dayOf } from './cup.js';
import { wishOf } from './transfer.js';

const NEAR = CB.table.win;                                     // 승점 3 = 한 경기
const word = (key, n) => (TEXT_CUP[key] || '').replace('{n}', n);
/** 약속마다 남은 것을 말하는 낱말 (career.wish.what.*). 한 마디로 줄일 수 없는 약속은 여기에 없다 */
const WHAT = { V01: 'place', V02: 'win', V04: 'win', V05: 'place', V07: 'match', V10: 'place', V03: { FW: 'goal', MF: 'point', DF: 'steal', GK: 'match' }, V08: { FW: 'goal', MF: 'point', DF: 'steal', GK: 'clean' } };

/** 내가 이번 라운드를 이기거나(3) 비기거나(1) 졌을 때(0), 다른 경기들의 모든 결말을 늘어놓는다 → 결말마다 { up: 나보다 승점이 많은 구단 수, tie: 같은 구단 수 } 를 fn 에 준다 */
function endings(state, table, got, fn) {
  const clubs = state.leagues[myLeague(state).id].clubs, me = clubs.indexOf(state.club.id), pts = clubs.map((c) => table.find((x) => x.club === c).pts), games = [];
  for (const [h, a] of scheduleOf(state, myLeague(state).id)[state.season.round]) if (h !== me && a !== me) games.push([h, a]); else pts[h === me ? a : h] += got === 3 ? 0 : got === 1 ? CB.table.draw : CB.table.win;
  const mine = pts[me] + (got === 3 ? CB.table.win : got === 1 ? CB.table.draw : 0);
  const walk = (i) => {
    if (i === games.length) { let up = 0, tie = 0; pts.forEach((p, k) => { if (k !== me) { if (p > mine) up += 1; else if (p === mine) tie += 1; } }); fn(up, tie); return; }
    const [h, a] = games[i];
    for (const [x, y] of [[CB.table.win, 0], [CB.table.draw, CB.table.draw], [0, CB.table.win]]) { pts[h] += x; pts[a] += y; walk(i + 1); pts[h] -= x; pts[a] -= y; }
  };
  walk(0);
}
/** 어떤 결말에서도 이 순위 안인가. 승점이 같아 골 수로 갈리는 결말이 하나라도 있으면 아니다 */
const sure = (state, table, got, place) => { let worst = 0; endings(state, table, got, (up, tie) => { worst = Math.max(worst, up + tie); }); return worst < place; };

/** 시즌이 갈리는 말(우승 · 승격 · 잔류)인가 */
export const heavy = (x) => !!x && /^(title|up|safe)\b/.test(x.id);

/** 컵을 한 번도 뛰지 않은 선수에게 첫 컵이 오고 있는가 */
export const cupNew = (s) => { const c = s.season && s.season.cup, b = s.book && s.book.cup; return !!c && c.end === null && !c.my.length && !(b && b.raw && b.raw.m); };

/** 지금 걸린 것 → { id, vars } 글은 career.stake.<id> | null 걸린 것이 없다: 화면은 지금의 이적 문턱 문장(career_view.js 의 goalText)을 그대로 쓴다 (S-8). 위에서부터 처음 맞는 하나다 */
export function stakeOf(state) {
  const day = dayOf(state);
  if (!day) return null;
  if (day.kind === 'cup') return day.stage === 2 ? { id: 'cup.final', vars: {} } : { id: 'cup', vars: { round: word(`career.cup.r.${day.stage}`), next: word(`career.cup.r.${day.stage + 1}`) } };
  const S = state.season, me = state.club.id, { tier } = state.club, n = roundCount(state), left = n - S.round, T = standings(state), i = T.findIndex((x) => x.club === me), pts = T[i].pts, rest = T.filter((x) => x.club !== me);
  const f = currentFixture(state), league = myLeague(state), name = (id) => clubShort(getClub(id));
  if (left === 1) {
    if (sure(state, T, 1, 1)) return { id: 'title.draw', vars: {} };
    if (sure(state, T, 3, 1)) return { id: 'title.win', vars: {} };
    const over = rest.filter((x) => x.club !== f.opp && x.pts + CB.table.win >= pts + CB.table.win), one = over[0];
    if (over.length === 1 && one.pts + CB.table.draw < pts + CB.table.win && rest.every((x) => x === one || x.pts < pts + CB.table.win)) return { id: 'title.need', vars: { club: name(one.club) } };
    const places = SB.moves[tier] || 1;
    if (places > 1 && state.leagues[league.up] && sure(state, T, 3, places)) return { id: 'up.win', vars: {} };
  }
  if (tier < SB.cup.from) return null;                         // 동네와 권역에서는 이적 문턱의 문장을 가리지 않는다
  const down = leagueOfTier(tier - 1).some((l) => state.leagues[l.id]) ? SB.moves[tier - 1] || 1 : 0, line = T.length - down;      // line = 남는 자리의 수
  if (S.round && down && left <= 3) {
    if (i >= line) { let low = T.length; endings(state, T, 3, (up, tie) => { low = Math.min(low, T.length - 1 - up - tie); }); if (low >= down) return { id: 'safe', vars: {} }; }
    else if (pts === T[line].pts) return { id: 'safe.tie', vars: {} };
    else if (pts - T[line].pts <= NEAR) return { id: 'safe.near', vars: { n: pts - T[line].pts } };
  }
  if (S.round && i > 0 && T[i - 1].pts - pts <= NEAR) { let top = i; endings(state, T, 3, (up) => { top = Math.min(top, up); }); if (top < i) return { id: 'rise', vars: { n: top + 1 } }; }
  if (f.rival) return { id: 'rival', vars: { club: name(f.opp) } };
  const w = wishOf(state), what = w && WHAT[w.id], kind = what && (what[state.me.role] || what);
  if (kind && w.state === 'on' && w.left > 0 && w.left <= 2) return { id: 'wish', vars: { what: word(`career.wish.what.${kind}`, w.left) || word('career.wish.what.goal', w.left) } };
  if (S.round && ['FW', 'MF'].includes(state.me.role)) {
    const L = leaders(state, 'g', 1), top = L[0], own = L.find((x) => x.me);
    if (top && own && own.rank === 1) return { id: 'scorer.top', vars: {} };
    if (top && top.n - (own ? own.n : 0) <= 2) return { id: 'scorer', vars: { n: top.n - (own ? own.n : 0) } };
  }
  return S.round && !i ? { id: sure(state, T, 3, 1) ? 'lead' : 'lead.tie', vars: {} } : null;      // 다른 걸린 것이 없는 선두
}

/** 마지막 라운드에 우승이나 승격을 다투는 다른 구단의 전반까지의 점수 → { club, gf, ga } | null (2.5). kickoff 가 context.career.other 에 적는다 */
export function otherOf(state) {
  if (!state.club || !state.season || seasonOver(state) || state.club.tier < SB.cup.from || state.season.round !== roundCount(state) - 1) return null;
  const S = state.season, league = myLeague(state), T = standings(state), pts = T.find((x) => x.club === state.club.id).pts, { opp } = currentFixture(state), rest = T.filter((x) => x.club !== state.club.id);
  const near = (x) => Math.abs(x.pts - pts) <= NEAR, places = SB.moves[state.club.tier] || 1;
  let foe = null;
  for (const at of places > 1 && state.leagues[league.up] ? [1, places] : [1]) {                // 이 자리를 아직 얻거나 잃을 수 있는가. 그 자리의 구단이 오늘의 상대면 승점이 가장 가까운 다른 구단을 본다
    if (foe || !near(rest[at - 1])) continue;
    const list = rest.filter((x) => x.club !== opp && near(x)), gap = (x) => Math.abs(x.pts - pts);
    foe = (at > 1 && list.find((x) => x === rest[at - 1])) || list.sort((a, b) => gap(a) - gap(b) || a.rank - b.rank)[0] || null;
  }
  if (!foe) return null;
  const games = _playRound(clone(state), [0, 0]), k = games.findIndex((g) => g.home === foe.club || g.away === foe.club), g = games[k];      // 최종 점수는 씨앗이 이미 정해 두었다. 골이 든 때만 여기서 나눈다
  const r = hashRng('lgt', state.seed, S.n, S.round, k), half = g.score.map((goals) => Array.from({ length: goals }, () => rand(r) < 0.5).filter(Boolean).length);
  return { club: foe.club, gf: half[g.home === foe.club ? 0 : 1], ga: half[g.home === foe.club ? 1 : 0] };
}
