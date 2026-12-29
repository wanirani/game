// src/career/book.js — 기록장: 상대와의 전적 · 한 경기 최고 · 시즌마다 한 줄 (POLISH_SPEC 6.2 · 6.5). 담당 career.
//# allFunctionsCalledOnLoad
// 자세한 말: docs/career/WHY.md 2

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

/** 기억에 남는 장면 [칸, 셈의 이름(counter.js)]: 드물고 큰 것부터. (WHY 3) */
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

/** 지난 시즌 한 줄. (WHY zbqy) */
const seasonLine = (h) => ({ s: h.s, tier: h.tier, rank: h.rank, champ: h.rank === 1, mvp: false, scorer: false });

/** 저장에 남은 것으로 알 수 있는 한 경기 최고의 … (WHY gdhv) */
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

/** 그 경기의 장면을 센다 … (WHY mnna) */
function seen(x, mis) {
  if (!mis || !SCENES.some(([, of]) => mis[of] > 0)) return;
  const was = isObj(x.big) ? x.big : {};
  x.big = Object.fromEntries(SCENES.map(([k, of]) => [k, count(was[k]) + count(mis[of])]));
}

/** 오늘의 장면: 큰 것부터 하나. (WHY ezcz) */
const STORY = [['t.g.last', 'last'], ['line', 'line'], ['sv.lone', 'lone'], ['g.re', 're'], ['sv.twice', 'twice'], ['t.line', 'tline'], ['t.g.re', 'tre']];
export function storyOf(mis) {
  const x = mis && STORY.find(([k]) => mis[k] > 0), early = x && x[1] === 'last' && mis['t.g.last.h1'] >= mis['t.g.last'] ? '.h1' : '';      // 마지막 공격의 골이 전반에만 있었으면 전반이라고 말한다
  return x ? { key: 'career.story.' + x[1] + early, n: mis[x[0]] } : mis && mis.near > 1 ? { key: 'career.story.near', n: mis.near } : null;
}
/** 기사가 떠올릴 그 시즌의 것 → [news_text.js 의 SCENE … (WHY gkve) */
export function sceneOf(season) {
  const g = season && isObj(season.big) ? season.big : null, e = (season && season.end) || {}, x = g && SCENES.find(([k]) => count(g[k]) > 1);
  const top = e.cup === 'win' ? (e.champ ? 'both' : 'cup') : e.champ ? 'title' : '', award = (e.awards || [])[0];
  return top ? [top, 1] : award ? ['award', 1, award] : x ? [x[0], g[x[0]]] : null;
}

/** 옛 문서의 책에도 새 칸이 있게 한다 */
const bookIn = (doc) => { const b = isObj(doc.book) ? doc.book : (doc.book = freshBook()); for (const [k, v] of Object.entries(freshSides())) if (!b[k]) b[k] = v; return b; };
const plus = (o, k, n) => { if (n > 0) o[k] = (o[k] | 0) + n; };

/** 컵의 경기 하나 (제자리에서. (WHY ygux) */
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
