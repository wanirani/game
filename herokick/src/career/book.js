// src/career/book.js — 기록장: 상대와의 전적 · 한 경기 최고 · 시즌마다 한 줄 (POLISH_SPEC 6.2 · 6.5). 담당 career.
//# allFunctionsCalledOnLoad
//
//   state.book = { best: { g, a, st, sv, rt }, big?: { last, line, lone, re }, vs: { 구단: [이김, 비김, 짐, 넣은 골, 내준 골, 마지막 경기('L1-2')] }, seasons: [{ s, tier, rank, champ, mvp, scorer, cup? 1 8강 · 2 4강 · 3 준우승 · 4 우승 }],
//     cup: { w 우승, f 준우승, s 4강의 수, last 마지막 우승 시즌, raw: { m, g, a, st, sv } 컵에서 뛴 기록의 합 }, stars: [이긴 별의 구단], awards: { 상: [받은 시즌] }, top: { unbeaten, double, season: [골, 도움, 선방] } }   (TOP_SPEC 15.2. 0 인 칸은 적지 않는다)
//   없어도 되는 칸이다. 뒤의 넷은 저장 버전 3 에서 생겼고, 이 판이 모르는 칸은 남긴다.
//   late: true = 이미 경기를 뛴 저장에 나중에 만들어 준 책. 적혀 있지 않은 것(뺏기와 선방, 지난 시즌의 한 경기 최고)은 0 이 아니라 null(모름)이고,
//   모르는 칸이 있으면 다음 한 경기가 조용히 채운다. 그 뒤로도 이 책으로는 '신기록' 을 말하지 않는다 (옛 경기가 더 나았을 수 있다): 골 · 도움 · 평점은 이번 시즌의 경기가 모두 적혀 있으니 '시즌 최고' 라 하고, 뺏기와 선방은 말하지 않는다. 채울 때 옛 기록이 말해 주는 가장 낮은 값(7경기 19골이면 한 경기 3골)보다 낮추지 않는다
//
//   freshBook() · repairBook(doc) → 고쳤는가   새 저장 · 읽은 저장 (제자리에서. state.js 의 repair 가 다른 칸들과 함께 부른다). 칸이 없으면 저장에 이미 적혀 있는 것(지난 시즌의 순위, 이번 시즌에 뛴 경기)만 채우고, 나머지는 0 에서 시작한다
//   bookMatch(doc, summary, foe, cup) → 이번에 넘은 최고 ['g', 'rt', …] (late 인 책에서는 이번 시즌의 최고)      뛴 경기마다 한 번 (제자리에서. match.js 의 finish, season.log 에 그 경기를 적은 뒤). foe = 상대 구단의 id. summary 가 없으면 기권: 0 대 3 으로 진 경기로 센다. 뛰지 않고 어림으로 마친 라운드는 부르지 않는다. cup = { res: 'W2-1g', rate } 는 컵 경기: 결과와 평점을 season.results · log 대신 여기서 읽는다
//   bookSeason(doc)                    시즌을 닫을 때 한 번 (제자리에서. transfer.js 의 _closeSeason, season.end 를 적은 뒤)
//   bookOf(doc) → 읽는 모습 | null      { best, seasons, games 센 경기 수, whole 뛴 경기를 모두 아는가 (옛 저장은 지난 시즌의 상대를 모른다), vs(구단) → { w, d, l, gf, ga, last: { res, gf, ga } } | null, late 옛 경기를 다 알지는 못하는 책인가, won · lost: 가장 많이 이긴 · 진 상대 { club, n } | null, awards: { champ, mvp, scorer } }

import { CB } from '../data/career/career_balance.js';
import { MY_SLOT } from './gen.js';
import { SX, WISHES } from '../data/career/season_balance.js';
import { leaders } from './season.js';
import { isObj } from './attrs.js';

export const BESTS = ['g', 'a', 'st', 'sv', 'rt'];      // 골 · 도움 · 공 뺏기(뺏은 것만: 넘어뜨린 것은 세지 않는다) · 선방 · 평점
const LOGGED = ['g', 'a', 'rt'];                         // season.log 에 경기마다 적혀 있는 것
const count = (x) => (Number.isInteger(x) && x >= 0 ? x : 0);
const same = (a, b) => (isObj(a) && isObj(b) ? Object.keys(a).length === Object.keys(b).length && Object.keys(a).every((k) => same(a[k], b[k])) : Array.isArray(a) && Array.isArray(b) ? a.length === b.length && a.every((v, i) => same(v, b[i])) : a === b);      // 칸의 차례는 보지 않는다
const RES = /^([WDL])(\d+)-(\d+)$/;

/**
 * 기억에 남는 장면 [칸, 셈의 이름(counter.js)]: 드물고 큰 것부터. 우리 팀이 마지막 공격에서 넣은 골 last · 내가 골라인에서 걷어낸 공 line · 내가 막은 1대1 lone · 내가 다시 차 넣은 튀어나온 공 re.
 * book.big 은 처음 해낸 날에 생긴다. 이번 시즌의 것은 season.big 에 같은 모양으로 적는다 (시즌이 끝날 때의 기사가 읽는다).
 *   bigOf(doc) → { last, line, lone, re } | null      storyOf(mis) → { key, n } | null 오늘의 장면 하나: 경기 기록의 아래 한 줄      sceneOf(season) → ['last' | 'line' | 'lone' | 're', 수] | null 기사로 쓸 장면 하나
 */
export const SCENES = [['last', 't.g.last'], ['line', 'line'], ['lone', 'sv.lone'], ['re', 'g.re']];
export const bigOf = (doc) => (doc && isObj(doc.book) && isObj(doc.book.big) ? doc.book.big : null);

/** 저장 버전 3 의 칸 넷 */
const freshSides = () => ({ cup: {}, stars: [], awards: {}, top: {} });
export const freshBook = () => ({ best: { g: 0, a: 0, st: 0, sv: 0, rt: 0 }, vs: {}, seasons: [], ...freshSides() });

/** 상한 값만 뺀 객체: 모르는 칸은 남긴다 */
const keep = (o, ok) => Object.fromEntries(Object.entries(isObj(o) ? o : {}).filter(([k, v]) => ok(k, v)));
const uint = (v) => Number.isInteger(v) && v >= 0, uints = (v) => Array.isArray(v) && v.every(uint);
function mendSides(o) {
  const cup = keep(o.cup, (k, v) => (k === 'raw' ? isObj(v) : ['w', 'f', 's', 'last'].includes(k) ? uint(v) : true));
  if (cup.raw) cup.raw = keep(cup.raw, (k, v) => (['m', 'g', 'a', 'st', 'sv'].includes(k) ? uint(v) : true));
  return {
    cup, stars: Array.isArray(o.stars) ? o.stars.filter((id, i, a) => typeof id === 'string' && a.indexOf(id) === i) : [], awards: keep(o.awards, (k, v) => uints(v)),
    top: keep(o.top, (k, v) => (k === 'season' ? uints(v) && v.length === 3 : k === 'unbeaten' || k === 'double' ? uint(v) : true)),
  };
}
const okCup = (n) => Number.isInteger(n) && n >= 0 && n <= 4;

/** 한 경기를 그 상대의 줄에 더한다. result = season.results 의 한 칸 ('W2-1') */
function add(b, foe, result) {
  const m = RES.exec(result);
  if (!m || typeof foe !== 'string') return;
  const v = b.vs[foe] || (b.vs[foe] = [0, 0, 0, 0, 0, '']);
  v['WDL'.indexOf(m[1])] += 1;
  v[3] += Number(m[2]); v[4] += Number(m[3]); v[5] = result;
}

/** 지난 시즌 한 줄. 옛 저장은 우승만 안다 (최우수 선수와 득점왕은 적혀 있지 않다) */
const seasonLine = (h) => ({ s: h.s, tier: h.tier, rank: h.rank, champ: h.rank === 1, mvp: false, scorer: false });

/** 저장에 남은 것으로 알 수 있는 한 경기 최고의 가장 낮은 값: 이번 시즌의 경기마다 적힌 골 · 도움 · 평점, 그리고 시즌의 합을 경기 수로 나눈 것 */
function lowest(doc) {
  const low = { g: 0, a: 0, st: 0, sv: 0, rt: 0 }, S = isObj(doc.season) ? doc.season : {}, raw = isObj(S.my) && isObj(S.my.raw) ? S.my.raw : null;
  const up = (k, v) => { if (Number.isFinite(v) && v > low[k]) low[k] = v; }, share = (k, sum, m) => { if (m > 0) up(k, Math.ceil(sum / m)); };
  for (const x of Array.isArray(S.log) ? S.log : []) if (isObj(x)) { up('g', count(x.g)); up('a', count(x.a)); up('rt', x.rate); }
  for (const h of doc.history) if (isObj(h)) { share('g', count(h.g), count(h.m)); share('a', count(h.a), count(h.m)); up('rt', h.rate); }
  if (raw) { share('st', count(raw.st), count(raw.m)); share('sv', count(raw.sv), count(raw.m)); }
  low.rt = Math.min(low.rt, CB.rate.max);
  return low;
}

export function repairBook(doc) {
  if (!isObj(doc) || !Array.isArray(doc.history)) return false;
  const past = doc.history.filter((h) => isObj(h) && Number.isInteger(h.s) && Number.isInteger(h.tier) && Number.isInteger(h.rank));
  if (!isObj(doc.book)) {
    const had = doc.book !== undefined, b = doc.book = freshBook(), S = doc.season;
    b.seasons = past.map(seasonLine);
    if (isObj(S) && Array.isArray(S.log) && Array.isArray(S.results)) {      // 이번 시즌에 뛴 경기: 상대와 점수, 내 골 · 도움 · 평점은 이미 적혀 있다
      for (const x of S.log) if (isObj(x)) add(b, x.opp, S.results[x.r]);
    }
    const old = doc.history.length > 0;
    if (old || Object.keys(b.vs).length) {
      const low = lowest(doc);
      b.best = { g: old ? null : low.g, a: old ? null : low.a, st: null, sv: null, rt: old ? null : low.rt };
      b.late = true;
    }
    return had;
  }
  if (isObj(doc.book.big)) {                                  // 장면의 수는 따로 떼어 고치고 도로 붙인다
    const { big, ...rest } = doc.book, ok = Object.fromEntries(SCENES.map(([k]) => [k, count(big[k])]));
    doc.book = rest;
    const fixed = repairBook(doc);
    doc.book.big = ok;
    return fixed || !same(ok, big);
  }

  // 옛 책에 새 칸을 넣는 것은 고친 것이 아니다. 상한 칸은 읽을 수 있는 것만 남긴다
  const was = doc.book;
  for (const [k, v] of Object.entries(freshSides())) if (was[k] === undefined) was[k] = v;
  const b = { ...was, ...mendSides(was) }, best = isObj(was.best) ? was.best : {}, vs = isObj(was.vs) ? was.vs : {}, lines = Array.isArray(was.seasons) ? was.seasons : [];
  b.best = Object.fromEntries(BESTS.map((k) => [k, was.late === true && best[k] === null ? null : k === 'rt' ? (Number.isFinite(best.rt) && best.rt >= 0 ? Math.min(best.rt, CB.rate.max) : 0) : count(best[k])]));
  b.vs = Object.fromEntries(Object.entries(vs).filter(([, v]) => Array.isArray(v) && v.length === 6 && v.slice(0, 5).every((n) => Number.isInteger(n) && n >= 0) && RES.test(v[5])));
  b.seasons = past.map((h) => { const x = lines.find((y) => isObj(y) && y.s === h.s); if (!x) return seasonLine(h); const y = { ...x, ...seasonLine(h), mvp: x.mvp === true, scorer: x.scorer === true }; if (y.cup !== undefined && !okCup(y.cup)) delete y.cup; return y; });      // 줄의 수와 순위는 history 가 정한다
  if (was.late === true) b.late = true;
  if (same(b, was)) return false;
  doc.book = b;
  return true;
}

export function bookMatch(doc, summary, foe, cup = null) {
  const b = bookIn(doc), S = doc.season, blank = BESTS.filter((k) => b.best[k] === null), first = blank.length > 0 || !Object.keys(b.vs).length;
  add(b, foe, cup ? cup.res.replace(/[gj]$/, '') : S.results[S.results.length - 1]);
  if (!summary) return [];
  const me = summary.players.find((p) => p.id === MY_SLOT[doc.me.role]), r = (me && me.rec) || {}, log = S.log[S.log.length - 1];
  const now = { g: r.goals | 0, a: r.assists | 0, st: r.steals | 0, sv: r.saves | 0, rt: cup ? cup.rate : log ? log.rate : 0 };
  if (blank.length) { const low = lowest(doc); for (const k of blank) b.best[k] = low[k]; }
  const over = BESTS.filter((k) => now[k] > b.best[k]);
  for (const k of over) b.best[k] = now[k];
  for (const x of [b, S]) seen(x, summary.mis);
  return first ? [] : b.late ? over.filter((k) => LOGGED.includes(k)) : over;      // 처음 적는 경기는 견줄 것이 없다
}

/** 그 경기의 장면을 센다 (book.big · season.big. 해낸 것이 없으면 만들지 않는다) */
function seen(x, mis) {
  if (!mis || !SCENES.some(([, of]) => mis[of] > 0)) return;
  const was = isObj(x.big) ? x.big : {};
  x.big = Object.fromEntries(SCENES.map(([k, of]) => [k, count(was[k]) + count(mis[of])]));
}

/** 오늘의 장면: 큰 것부터 하나. 내가 한 것이 먼저, 그다음이 동료의 것이다. 코치가 할 말(아깝게 빗나간 까닭)은 ui/coach.js 가 진 날에 한다 */
const STORY = [['t.g.last', 'last'], ['line', 'line'], ['sv.lone', 'lone'], ['g.re', 're'], ['sv.twice', 'twice'], ['t.line', 'tline'], ['t.g.re', 'tre']];
export function storyOf(mis) {
  const x = mis && STORY.find(([k]) => mis[k] > 0), early = x && x[1] === 'last' && mis['t.g.last.h1'] >= mis['t.g.last'] ? '.h1' : '';      // 마지막 공격의 골이 전반에만 있었으면 전반이라고 말한다
  return x ? { key: 'career.story.' + x[1] + early, n: mis[x[0]] } : mis && mis.near > 1 ? { key: 'career.story.near', n: mis.near } : null;
}
/** 기사가 떠올릴 그 시즌의 것 → [news_text.js 의 SCENE 의 열쇠, 수, 상의 id] | null. 마친 시즌은 우승과 상이 먼저다. 세는 장면은 두 번부터 */
export function sceneOf(season) {
  const g = season && isObj(season.big) ? season.big : null, e = (season && season.end) || {}, x = g && SCENES.find(([k]) => count(g[k]) > 1);
  const top = e.cup === 'win' ? (e.champ ? 'both' : 'cup') : e.champ ? 'title' : '', award = (e.awards || [])[0];
  return top ? [top, 1] : award ? ['award', 1, award] : x ? [x[0], g[x[0]]] : null;
}

/** 옛 문서의 책에도 새 칸이 있게 한다 */
const bookIn = (doc) => { const b = isObj(doc.book) ? doc.book : (doc.book = freshBook()); for (const [k, v] of Object.entries(freshSides())) if (!b[k]) b[k] = v; return b; };
const plus = (o, k, n) => { if (n > 0) o[k] = (o[k] | 0) + n; };

/** 컵의 경기 하나 (제자리에서. match.js, 진행을 적은 뒤): 내 기록 raw 를 더한다. 컵이 끝난 경기면 mark = 1 8강 · 2 4강 · 3 준우승 · 4 우승, 아니면 0 */
export function bookCup(doc, raw, mark) {
  const c = bookIn(doc).cup, S = doc.season.cup;
  for (const r of [c.raw || (c.raw = {}), isObj(S.raw) ? S.raw : (S.raw = {})]) { plus(r, 'm', 1); for (const k of ['g', 'a', 'st', 'sv']) plus(r, k, raw[k]); }      // S.raw 이번 시즌의 컵
  plus(c, ['', '', 's', 'f', 'w'][mark], mark > 1 ? 1 : 0);
  if (mark === 4) c.last = doc.season.n;
}

export function bookSeason(doc) {
  const b = bookIn(doc), h = doc.history[doc.history.length - 1], e = doc.season.end, raw = doc.season.my.raw;
  const top = raw.g > 0 ? leaders(doc, 'g', 1)[0] : null;
  b.seasons.push({ s: h.s, tier: h.tier, rank: h.rank, champ: e.champ === true, mvp: e.mvp === true, scorer: Boolean(top && top.me), ...(h.cup ? { cup: h.cup } : null), ...(e.wish && e.wish.ok && (WISHES.find((x) => x.id === e.wish.id) || {}).lv === 2 ? { wish: 1 } : null) });      // wish 지킨 도전 약속의 별
  if (e.cup === 'rest' && h.cup === 2) plus(b.cup, 's', 1);                         // 4강까지 뛰고 이긴 뒤 시즌을 일찍 마쳤다: 결승은 뛰지 않았으므로 4강이다
  for (const id of e.awards || []) (b.awards[id] || (b.awards[id] = [])).push(h.s);
  if (h.tier < SX.star.tier) return;
  const T = b.top, was = T.season || [0, 0, 0], now = [raw.g, raw.a, raw.sv];        // 정상의 목표판 (5.5): 케이크의 시즌만
  if (e.champ && raw.m >= SX.top.played && !doc.season.results.some((x) => x[0] === 'L')) plus(T, 'unbeaten', 1);
  if (e.champ && e.cup === 'win') plus(T, 'double', 1);
  T.season = was.map((v, i) => Math.max(v, now[i]));
}

export function bookOf(doc) {
  const b = doc && doc.book;
  if (!isObj(b)) return null;
  const vs = (id) => { const v = b.vs[id], m = v && RES.exec(v[5]); return m ? { w: v[0], d: v[1], l: v[2], gf: v[3], ga: v[4], last: { res: m[1], gf: Number(m[2]), ga: Number(m[3]) } } : null; };
  const most = (k, sign) => Object.keys(b.vs).filter((id) => b.vs[id][k] > 0).sort((x, y) => b.vs[y][k] - b.vs[x][k] || sign * ((b.vs[y][3] - b.vs[y][4]) - (b.vs[x][3] - b.vs[x][4])) || (x < y ? -1 : 1)).map((club) => ({ club, n: b.vs[club][k] }))[0] || null;
  const sum = (k) => b.seasons.filter((x) => x[k]).length;
  const games = Object.values(b.vs).reduce((n, v) => n + v[0] + v[1] + v[2], 0), S = doc.season, played = (doc.history || []).reduce((n, h) => n + (h.m | 0), 0) + (S && S.my && !S.end ? S.my.m : 0) + (b.cup && b.cup.raw ? b.cup.raw.m | 0 : 0);
  return { best: b.best, seasons: b.seasons, games, whole: games >= played, late: b.late === true, vs, won: most(0, 1), lost: most(2, -1), awards: { champ: sum('champ'), mvp: sum('mvp'), scorer: sum('scorer') } };
}
