// src/career/news.js — 기사 (CAREER_SPEC 6.8). 담당 career.
//# allFunctionsCalledOnLoad
// 기사는 값으로 저장한다: { fmt, kind, tpl, body, paper, side, s, issue(없어도 되는 칸), slots }. 글자는 renderArticle 이 news_text.js 의 틀로 그때그때 만든다.
// slots 에는 구단 id 를 넣는다 — 편집으로 구단 이름이 바뀌면 옛 기사에도 새 이름이 보인다(의도한 것).
// 큰 무대의 칸 넷은 없어도 된다 (TOP_SPEC 10.4): foe 상대 구단 · foeL 그날의 상대 단계 · award 상의 id · say 회견장의 대답 0 … 2. 모르는 값이면 기사를 버리지 않고 그 칸만 쓰지 않는다.
// 맨 아래의 lineOf 는 구단 화면의 오늘의 한 줄이다: 저장하지 않고, 순위표와 기록에서 그때그때 다시 만든다.

import { CB } from '../data/career/career_balance.js';
import { HEADLINES, BODIES, MORE, JOSA, PAPERS, SIDES, SIDE_WHEN, STATS, SCENE, TALLY, EVE, POS, CALL } from '../data/career/news_text.js';
import { getClub, getLeague, leagueOfTier, clubName, clubShort, teamName } from '../data/career/leagues.js';
import { topClub } from '../data/career/clubs_top.js';
import { WP_LEAGUES, WP_CLUBS, WP_STARS, WP_COMPS, WP_AWARDS, wpStar } from '../data/career/wordplay.js';
import { getNation } from '../data/career/nations.js';
import { TEXT_MISSIONS } from '../data/career/text_missions.js';
import { TEXT_LOOP } from '../data/career/loop.js';
import { TEXT_CUP } from '../data/career/text_cup.js';
import { TEXT_TOP } from '../data/career/text_top.js';
import { draw, rand, hashRng, shuffled } from './rng.js';
import { rankTable, addResult, emptyRow } from './table.js';
import { lastRank, myLeague, calendar, fixtureAt, leaders, seasonOver } from './season.js';
import { dayOf, CUP_ID } from './cup.js';

// ── 조사 ──

/** 마지막 글자의 받침: 0 없음 · 1 있음 · 2 ㄹ. 로마자는 소리로 어림한다: l · m · n · ng, 그리고 홀소리 뒤의 k · p · b · t · c */
function tailOf(word) {
  const w = String(word).replace(/[\s"'.)\]]+$/, '');
  const ch = w[w.length - 1] || '';
  const code = ch.charCodeAt(0);
  if (code >= 0xAC00 && code <= 0xD7A3) { const t = (code - 0xAC00) % 28; return t === 0 ? 0 : t === 8 ? 2 : 1; }
  if (/[0-9]/.test(ch)) return '178'.includes(ch) ? 2 : '036'.includes(ch) ? 1 : 0;
  if (/l/i.test(ch)) return 2;
  return /([mn]|ng|[aeiou](ck|tt|[kpbtc]))$/i.test(w) ? 1 : 0;
}

/** josa('한결', '을') → '을' */
export function josa(word, kind) {
  const p = JOSA[kind];
  if (!p) return kind;
  const t = tailOf(word);
  return t === 1 || (t === 2 && !p[2]) ? p[0] : p[1];
}

/** '{name|을} …' 채우기. 이름이 '선수단' 으로 끝나는 구단 뒤에는 '구단' 을 겹쳐 쓰지 않는다 */
export function fill(text, vars) {
  return text.replace(/\{(\w+)(?:\|([^}]+))?\}/g, (_, k, j) => {
    const v = vars[k] === undefined || vars[k] === null ? '' : String(vars[k]);
    if (j && k === 'name' && /[A-Za-z0-9]$/.test(v)) return `${v} ${CALL}${josa(CALL, j)}`;     // 로마자 이름은 받침을 장담할 수 없다: 조사를 뒤에 붙인 말에 단다
    return j ? v + josa(v, j) : v;
  }).replace(/선수단 구단/g, (x) => x.slice(0, 3));
}

// ── 만들기 ──

/** 신문의 호수: 첫 시즌이 시작할 때 19호, 라운드가 하나 지날 때마다 한 호 (E-1). 옛 기사에는 적혀 있지 않다: renderArticle 이 그때의 셈(시즌 × 7 + 12)으로 보인다. 일곱 라운드짜리 시즌에서는 두 셈이 같다 */
export function issueNow(state) {
  let n = 19 + state.season.round;
  for (const h of state.history) if (h.s < state.season.n) { const l = leagueOfTier(h.tier)[0]; if (l && state.leagues[l.id]) n += state.leagues[l.id].clubs.length - 1; }
  return n;
}

/** 쓰는 기사 틀: 동네 N0 · 권역 N1 · 떡케이크부터 컵케이크까지 N2 · 케이크 N3. 컵 우승과 2관왕은 어느 리그에서나 전국 신문(N3)의 1면이다 */
export const formatOf = (tier, kind = '') => (kind === 'cupwin' || kind === 'double' || tier >= 5 ? 'N3' : tier <= 0 ? 'N0' : tier === 1 ? 'N1' : 'N2');

const AWARD = Object.fromEntries(WP_AWARDS.map((x) => [x.id, x.name]));
const CUP_NAME = (WP_COMPS.find((x) => x.id === CUP_ID) || { name: '' }).name;
/** 상마다 기사에 적는 수: 득점 1위의 기사에 도움의 수가 나오지 않게 한다. 없는 상은 내 포지션의 수다 */
const AWARD_STAT = { top_scorer: 'FW', best_goal: 'FW', best_assist: 'MF', best_defender: 'DF', best_keeper: 'GK' };

/** 낱말로 된 이름('두 팔 벌려' · '나만빼고')은 따옴표를 둘러야 이름으로 읽힌다 */
const named = (x) => (x ? `'${x}'` : '');
const starOfClub = (id) => { const T = topClub(id), k = T && T.star; return k ? { name: k.name || (wpStar(k.id) || { name: '' }).name, role: k.role } : null; };
/** 큰 무대의 자리 { ground, fans, cup, award, foe, foeLeague, star, vs 상대 별의 포지션 }. 쓸 수 없는 값은 빈 글이다 */
function bigVars(o) {
  const T = topClub(o.club), f = typeof o.foe === 'string' ? getClub(o.foe) : null, l = f && Number.isInteger(o.foeL) ? leagueOfTier(o.foeL)[0] : null, k = f ? starOfClub(f.id) : null;
  return { ground: T ? T.ground : '', fans: T ? named(T.fans[0]) : '', cup: CUP_NAME, award: Object.hasOwn(AWARD, o.award) ? AWARD[o.award] : '', foe: clubName(f), foeLeague: l ? l.ko : '', star: k ? named(k.name) : '', vs: k ? k.role : '', ace: !!T && !T.star };
}
/** 큰 무대의 자리가 모두 찼는가. 옛 자리({from} · {stat} …)는 만들 때 이미 걸렀으므로 묻지 않는다 */
const filled = (x, big) => (!x.vs || x.vs.includes(big.vs)) && [...x.t.matchAll(/\{(ground|fans|cup|award|foe|foeLeague|star)\b/g)].every((m) => big[m[1]]);

/** 이 때에 쓸 수 있는 줄의 번호들. big = bigVars 의 값(없으면 큰 무대의 자리가 든 줄은 쓰지 않는다) */
export const usable = (list, { role, home, kind, from, stat, climb, aka, award = null, scene = null, big = {} }) => list.map((x, i) => [x, i]).filter(([x]) => (x.kind || 'join') === kind
  && (!x.roles || x.roles.includes(role)) && (!x.kin || (x.kin === 'home') === home) && (!x.climb || climb) && (!x.award || x.award === award) && filled(x, big)
  && (from || !x.t.includes('{from')) && (aka || !x.t.includes('{aka')) && (stat || !x.t.includes('{stat')) && (scene || !x.t.includes('{scene')) && (!stat || stat[0] !== 'none' || !x.t.includes('{stat|'))).map(([, i]) => i);

/**
 * 기사 하나를 뽑는다 (news 흐름). state.club 은 이미 새 구단이어야 한다.
 * @param {'join'|'up'|'stay'|'champ'|'special'|'cupwin'|'double'|'award'|'upset'|'starcatch'|'cupfinal'} kind @param {{ from: string|null, stat: [string, number, number] | null }} info stat = [통계 열쇠, 경기 수, 횟수], climb = 윗단계로 옮겼다, sp = 해낸 스페셜 미션의 id, scene = 그 시즌의 장면 [이름, 수, 상의 id] (book.js 의 sceneOf), tally = 지난 시즌의 기록 (서명의 기사에만)
 *   foe 상대 구단 · foeL 그 구단의 단계 0 … 5 · award 받은 상의 id(wordplay.js): 컵과 시상식의 기사(TOP_SPEC 10장)에만. slots 에 그대로 적는다 (S-18)
 *   cup 컵의 날의 스페셜 기사다: 저장된 흐름을 뽑지 않는다
 *   시즌 상의 기사는 stat 을 주지 않아도 이번 시즌의 기록에서 그 상에 맞는 수를 고른다: 새 시즌을 열기 전에 불러야 한다
 * @returns 만든 기사 | null 이 신문에 그 갈래의 틀이 없다: 흐름도 뽑지 않고 아무것도 적지 않는다
 */
export function _makeArticle(state, kind, { from = null, stat = null, climb = false, sp = null, foe = null, foeL = null, award = null, scene = null, tally = null, cup = false } = {}) {
  const fmt = formatOf(state.club.tier, kind);
  const home = state.me.nation === 'kor', raw = state.season && state.season.my ? state.season.my.raw : null;
  if (kind === 'award' && raw && raw.m > 0) stat = statOf(AWARD_STAT[award] || state.me.role, raw);
  else if (!stat && fmt === 'N3' && raw && raw.m > 0) stat = statOf(state.me.role, raw);
  if (fmt !== 'N3') tally = null; else if (!SAYS.includes(kind)) tally = tallyOf(state.season);                    // 1면의 숫자 칸
  const sel = { role: state.me.role, home, kind, from, stat, climb, scene, aka: !!getClub(state.club.id).name, award, big: bigVars({ club: state.club.id, foe, foeL, award }) };
  const heads = usable(HEADLINES[fmt], sel);
  const bodies = usable(BODIES[fmt], sel);
  if (!heads.length || !bodies.length) return null;
  const mine = state.news.filter((x) => x.fmt === fmt);
  const recent = mine.slice(-CB.news.avoid).map((x) => x.tpl), used = mine.filter((x) => x.s === state.season.n).map((x) => x.tpl);
  const fresh = heads.filter((i) => !recent.includes(i)), first = heads.filter((i) => !used.includes(i));
  const pick = (r, list) => list[Math.floor(rand(r) * list.length)];
  // 저장된 흐름은 시험판 9 가 뽑던 자리에서만 뽑는다(더 올라갈 곳이 없는 리그의 2관왕은 그때의 우승 기사 자리다). 시험판 10 의 새 기사는 씨앗에서 만든다: 옛 저장의 뒤의 기사가 달라지지 않는다
  const old = !cup && (FIRST.includes(kind) || (kind === 'double' && myLeague(state).up === null));
  return (old ? (fn) => draw(state, 'news', fn) : (fn) => fn(hashRng('paper', state.seed, state.season.n, issueNow(state), kind, foe || award)))((r) => {
    let tpl = pick(r, fresh.length ? fresh : heads);
    if (first.length && used.includes(tpl)) tpl = first[tpl % first.length];                    // 한 시즌에 같은 제목이 두 번 나오지 않는다. 흐름은 한 번만 뽑는다
    const body = pick(r, bodies);
    const paper = Math.floor(rand(r) * PAPERS[fmt].length);
    const side = sideOf(fmt, kind, Math.floor(rand(r) * SIDES[fmt].length), mine.filter((x) => x.s === state.season.n));
    const article = {
      fmt, kind, tpl, body, paper, side, s: state.season.n, issue: issueNow(state),
      slots: { club: state.club.id, league: myLeague(state).id, from, name: state.me.name, pos: state.me.role, age: state.me.age, nation: state.me.nation, no: state.me.no, stat, rank: lastRank(state, state.club.id), wage: state.club.wage, ...(sp ? { sp } : {}), ...(scene ? { scene } : {}), ...(foe ? { foe, foeL } : {}), ...(award ? { award } : {}), ...(tally ? { tally } : {}) },
    };
    state.news.push(article);
    while (state.news.length > CB.news.keep) state.news.splice(0, 1);
    return article;
  });
}

const FIRST = ['join', 'up', 'stay', 'champ', 'special'];

/** 옆 칸의 두 소식(이 번호와 다음 번호): 뽑은 자리부터, 오늘에 맞고 이번 시즌에 가장 덜 쓴 둘 */
function sideOf(fmt, kind, from, old) {
  const N = SIDES[fmt].length, day = SAYS.includes(kind) ? 'open' : ['double', 'champ', 'award'].includes(kind) ? 'end' : 'run', when = SIDE_WHEN[fmt] || {};
  const bad = (i) => (when[i] && when[i] !== day ? 9 : 0) + old.filter((x) => x.side === i || (x.side + 1) % N === i).length;
  return Array.from({ length: N }, (_, k) => (from + k) % N).reduce((p, q) => (bad(q) + bad((q + 1) % N) < bad(p) + bad((p + 1) % N) ? q : p));
}

/** 1면의 숫자 칸: 그 시즌의 { l 리그 [경기, 골, 도움, 뺏기, 선방], c 컵 } | null */
export function tallyOf(season) {
  const of = (x) => ['m', 'g', 'a', 'st', 'sv'].map((k) => x[k] | 0), raw = season && season.my && season.my.raw, c = season && season.cup && season.cup.raw;
  return raw && raw.m > 0 ? { l: of(raw), ...(c && c.m > 0 ? { c: of(c) } : {}) } : null;
}
const SHOWS = { FW: ['g', 'a'], MF: ['g', 'a'], DF: ['g', 'st'], GK: ['sv', 'a'] };
function tallyText(role, x) {
  if (!Array.isArray(x) || x.length !== 5 || !x.every((n) => Number.isInteger(n) && n >= 0)) return '';
  const v = { m: x[0], g: x[1], a: x[2], st: x[3], sv: x[4] }, list = SHOWS[role].filter((k) => v[k]);
  return ['m', ...list].map((k) => fill(TALLY[k], { n: v[k] })).join(' ') + (list.length ? '' : ' ' + TALLY.none);
}

/** 시즌 기록 → 기사에 넣을 통계 [열쇠, 경기 수, 횟수] */
export function statOf(role, raw) {
  const n = { FW: raw.g, MF: raw.a, DF: raw.st, GK: raw.sv }[role] || 0;
  return [n > 0 ? role : 'none', raw.m, n];
}

/** 스페셜 미션의 글자 { who, title, win } | null (모르는 id). 모자 사냥(S21)의 글은 loop.js 의 표에 있다 */
const tellOf = (id) => { const T = (k) => TEXT_MISSIONS[`career.special.${id}.${k}`] || TEXT_LOOP[`career.special.${id}.${k}`]; return typeof id === 'string' && T('t') ? { who: T('who'), title: T('t'), win: T('win') } : null; };

const whole = (x) => Number.isInteger(x) && x >= 0;
/** 시즌이나 호수가 상한 기사는 버리지 않고 그 칸만 고친다(n = 지금의 시즌) → 고쳤는가 (state.js 의 고치기가 쓴다) */
export function mendArticle(a, n) {
  const s = whole(a.s), issue = a.issue === undefined || whole(a.issue);
  if (!s) a.s = n;
  if (!issue) delete a.issue;
  return !s || !issue;
}

/** 저장된 기사를 지금의 틀로 그릴 수 있는가 (state.js 의 고치기가 쓴다) */
export function okArticle(a) {
  const at = (list, i) => Array.isArray(list) && Number.isInteger(i) && i >= 0 && i < list.length;
  if (!a || typeof a !== 'object' || !a.slots || typeof a.slots !== 'object') return false;
  const { club, league, from, pos, stat, name, sp, scene } = a.slots;
  if (scene !== undefined && !(Array.isArray(scene) && SCENE[scene[0]] && Number.isInteger(scene[1]))) return false;
  if ((a.kind === 'special' || sp !== undefined) && !tellOf(sp)) return false;
  return at(HEADLINES[a.fmt], a.tpl) && at(BODIES[a.fmt], a.body) && at(PAPERS[a.fmt], a.paper) && at(SIDES[a.fmt], a.side)
    && !!getClub(club) && !!getLeague(league) && (from == null || !!getClub(from)) && typeof name === 'string' && !!POS[pos] && (stat == null || (Array.isArray(stat) && !!STATS[stat[0]]));
}

/** 옆 칸 소식에 나오는 먼 리그 · 구단 · 별의 이름 (wordplay.js): {id} 자리에 들어간다 */
const FAR = Object.fromEntries([...WP_LEAGUES, ...WP_CLUBS, ...WP_STARS, ...WP_COMPS, ...WP_AWARDS].map((x) => [x.id, x.name]));

export const statText = (stat) => (stat ? fill(STATS[stat[0]], { m: stat[1], n: stat[2] }) : '');

/** 저장된 번호의 줄. 큰 무대의 칸이 상해서 빈자리가 남을 줄이면, 같은 갈래에서 빈자리가 없는 줄로 바꾼다. 옛 기사는 언제나 제 줄이다 */
function rowOf(list, i, kind, big, spare = []) {
  if (filled(list[i], big)) return list[i].t;
  return (list.find((x) => x.kind === kind && !x.award && !x.roles && filled(x, big)) || spare.map((t) => ({ t })).find((x) => filled(x, big)) || list[i]).t;
}
const SAYS = ['join', 'up', 'stay'];

/**
 * 기사 → 화면 글자 { fmt, kind, paper, head, body, side: [둘], club: 구단 id, season, issue 호수,
 *   more 둘째 문단 | '' (구장과 서포터스가 든 줄은 그것이 있는 구단에만), sub 회견장의 대답으로 만든 작은 제목 | '', stat 기록 한 줄 | '', ground 구장 | '', tally · cup 1면의 숫자 칸 | '' }
 */
export function renderArticle(a) {
  const c = getClub(a.slots.club);
  const f = a.slots.from ? getClub(a.slots.from) : null;
  const big = bigVars(a.slots), kind = a.kind || 'join', season = whole(a.s) ? a.s : 1, issue = whole(a.issue) ? a.issue : season * 7 + 12;
  const vars = {
    name: a.slots.name, club: clubName(c), team: teamName(c), city: c.city, nick: c.name ? clubShort(c) : c.nick, aka: c.name ? c.nick : '', dong: c.dong || c.city, pos: POS[a.slots.pos], age: a.slots.age,
    nation: (getNation(a.slots.nation) || { ko: '' }).ko, league: getLeague(a.slots.league).ko, from: clubName(f), stat: statText(a.slots.stat), scene: a.slots.scene ? fill(SCENE[a.slots.scene[0]], { n: a.slots.scene[1], award: AWARD[a.slots.scene[2]] || '' }).trim() : '',
    no: a.slots.no, wage: a.slots.wage, rank: a.slots.rank, ...(a.slots.sp ? tellOf(a.slots.sp) : {}), ...big,
  };
  const S = SIDES[a.fmt], more = big.ace && kind === 'join' ? MORE.ace : [...(MORE[kind] || []), ...(big.ace ? MORE.ace : [])].filter((t) => filled({ t }, big)), say = SAYS.includes(kind) ? a.slots.say : -1;
  const sub = [0, 1, 2].includes(say) ? TEXT_TOP['career.press.sub.' + (say ? say : '0.' + a.slots.pos)] || '' : '';
  return {
    fmt: a.fmt, kind, paper: fill(PAPERS[a.fmt][a.paper], vars), head: fill(rowOf(HEADLINES[a.fmt], a.tpl, kind, big), vars), body: fill(rowOf(BODIES[a.fmt], a.body, kind, big, MORE[kind]), vars),
    side: [S[a.side], S[(a.side + 1) % S.length]].map((x) => fill(x, FAR)), club: a.slots.club, season, issue,
    more: more.length ? fill(more[issue % more.length], vars) : '', sub, stat: vars.stat, ground: big.ground,
    tally: tallyText(a.slots.pos, (a.slots.tally || {}).l), cup: tallyText(a.slots.pos, (a.slots.tally || {}).c),
  };
}

// ── 오늘의 한 줄 (TOP_SPEC 10.5) ──

/** 두 줄에 들어가는 글자 수 */
const LINE_MAX = 34;
/** 맞수의 소식: 승점 차이가 이만큼 안이고, 사흘에 한 번까지. 맞수는 거의 언제나 같은 리그에 있어서 이 문턱이 없으면 다른 소식이 나올 날이 없다 */
const RIVAL = { gap: 4, every: 3 };

/** 시즌에 지나온 날들 → [{ r 마친 라운드 수, cup 컵의 단계 | -1, res 내 컵 결과의 글자 }]. 뛰지 않은 컵의 날은 없다 */
function daysOf(S) {
  const c = S.cup, my = c && Array.isArray(c.my) ? c.my : [], out = [];
  let i = 0;
  for (let r = 1; r <= S.round; r++) { out.push({ r, cup: -1, res: '' }); for (; i < my.length && c.due[i] <= r; i++) out.push({ r, cup: i, res: my[i] }); }
  return out;
}

/**
 * 구단 화면의 오늘의 한 줄 → { id, text } | null 적을 것이 없다: 시즌의 첫 경기 전 · 컵 결승의 날 (S-19, TOP_SPEC 10.5). 글은 text_cup.js 의 career.daily.<id>.<0 … 3>. 저장하지 않는다.
 * 줄의 차례는 시즌과 갈래마다 씨앗이 정하고 날마다 한 칸씩 돈다. 첫날부터 다시 만들어 오므로 저장된 것이 없어도 앞의 세 날이 쓴 줄을 피한다
 */
export function lineOf(state) {
  const S = state && state.season;
  if (!S || !state.club || !(S.round > 0)) return null;
  const days = daysOf(S), last = days.length - 1;
  if (days[last].cup === 2) return null;
  const lid = myLeague(state).id, clubs = state.leagues[lid].clubs, me = state.club.id, rounds = calendar(state, lid), tier = getLeague(lid).tier;
  const short = (id) => { const c = getClub(id); return c ? clubShort(c) : ''; }, us = short(me), T = (k) => TEXT_CUP['career.' + k] || '';
  const tables = [];
  /** 라운드 r 까지의 순위표 */
  const at = (r) => {
    if (tables[r]) return tables[r];
    const rows = clubs.map(emptyRow), games = [];
    for (const round of rounds.slice(0, r)) for (const f of round) if (f.score) { const h = clubs.indexOf(f.home), a = clubs.indexOf(f.away); addResult(rows, h, a, ...f.score); games.push([h, a, ...f.score]); }
    return (tables[r] = rankTable(clubs, rows, games, state.seed, lid, S.n));
  };
  const rank = (r, id) => at(r).find((x) => x.club === id);
  /** 라운드 r 이 끝났을 때의 득점 순위 */
  const top = (r) => {
    const rows = clubs.map((id) => { const x = rank(r, id); return [x.w, x.d, x.l, x.gf, x.ga]; }), g = S.log.reduce((n, x) => n + (x.r < r ? x.g : 0), 0);
    return leaders({ ...state, season: { ...S, round: r, tables: { ...S.tables, [lid]: rows }, my: { ...S.my, raw: { ...S.my.raw, g } } } }, 'g', 6);
  };
  const cupFoe = (i) => { const c = S.cup, k = i === 0 ? 1 : c.win[i === 1 ? 1 : 5]; return c.field[k]; };
  /** 다음 날 → { cup, foe } | null */
  const next = (i) => {
    const d = days[i + 1];
    if (d) return d.cup >= 0 ? { cup: true, foe: cupFoe(d.cup) } : { cup: false, foe: fixtureAt(state, d.r - 1).opp };
    const x = dayOf(state);
    return !x ? null : x.kind === 'cup' ? { cup: true, foe: x.opp } : { cup: false, foe: fixtureAt(state, S.round).opp };
  };
  const mine = (r) => { const f = rounds[r - 1].find((x) => x.mine), h = f.home === me; return { foe: h ? f.away : f.home, a: f.score[h ? 0 : 1], b: f.score[h ? 1 : 0] }; };
  const word = (x, y) => T('daily.res.' + (x > y ? 'w' : x < y ? 'l' : 'd'));

  /** 그날의 갈래 → { id, vars, no: 사실과 다르게 되어 쓰지 않는 줄의 번호들 } */
  const seen = (i) => {
    const { r, cup, res } = days[i], ok = (id, vars, ...no) => ({ id, vars: { us, ...vars }, no: no.filter((x) => x >= 0) });
    if (cup >= 0) return ok(res[0] === 'W' ? 'cup.w' : 'cup.l', { foe: short(cupFoe(cup)), round: T('cup.r.' + cup), next: T('cup.r.' + (cup + 1)) });
    const g = mine(r), won = g.a > g.b, now = at(r), was = r > 1 ? at(r - 1) : null, lead = now[0].club, my = rank(r, me), then = next(i), over = !then;
    if (was && was[0].club !== lead) return ok('lead', { lead: short(lead) }, lead === me || over ? 3 : -1);
    if (g.a - g.b >= 3) return ok('rout', { foe: short(g.foe), a: g.a, b: g.b });
    const log = S.log.find((x) => x.r === r - 1), box = i === last && log && state.gear && state.gear.last && state.gear.last.length ? state.gear.last[state.gear.last.length - 1][1] : {};
    const played = !!log && !(S.skips || []).includes(r - 1);
    if (won && played && log.back) return ok('turn', { foe: short(g.foe) });
    if (g.a >= g.b && played && (log.g >= 2 || (Number.isInteger(log.sv) ? log.sv : box.sv | 0) >= 4)) return ok('me', { name: state.me.name });
    let n = 0;
    for (let k = i; k >= 0 && (days[k].cup >= 0 ? days[k].res[0] === 'W' : ((x) => x.a > x.b)(mine(days[k].r))); k--) n += 1;
    if (n >= 3) return ok('run', { n, foe: then ? short(then.foe) : '' }, ...(over ? [0, 3] : []));
    const riv = getClub(me).rival, rv = clubs.includes(riv) ? rank(r, riv) : null;
    if (rv && (i + S.n) % RIVAL.every === 0 && Math.abs(rv.pts - my.pts) <= RIVAL.gap) {
      const f = rounds[r - 1].find((x) => x.home === riv || x.away === riv), h = f.home === riv, d = Math.abs(rv.pts - my.pts);
      return ok('rival', { riv: short(riv), result: word(f.score[h ? 0 : 1], f.score[h ? 1 : 0]), n: d }, ...(d ? [] : [0, 2]));
    }
    let up = null;
    if (was) for (const f of rounds[r - 1]) {
      if (f.score[0] === f.score[1]) continue;
      const [w, l] = f.score[0] > f.score[1] ? [f.home, f.away] : [f.away, f.home], gap = rank(r - 1, w).rank - rank(r - 1, l).rank;
      if (gap >= 6 && l !== me && (!up || gap > up.gap)) up = { gap, w, l };                    // 우리가 졌을 때는 말하지 않는다
    }
    if (up) return ok('upset', { low: short(up.w), high: short(up.l) });
    if (was) {
      const [x, y] = top(r), key = (p) => p && p.club + p.name, mate = (p) => p.club === me && !p.me;
      if (x && x.n >= 2 && !mate(x) && (!y || y.n < x.n)) {
        const old = top(r - 1);                                                                 // 동료들의 골은 지금의 수만 남아 있다: 동료가 앞섰을지 모르면 말하지 않는다
        if (old.length && !old.some((p) => p.rank === 1 && (mate(p) || key(p) === key(x)))) return ok('top', { who: x.name, n: x.n });
      }
    }
    if (then && then.cup) { const l = getLeague(Object.keys(state.leagues).find((k) => state.leagues[k].clubs.includes(then.foe))); return ok('eve', { foe: short(then.foe) }, l && l.tier > tier ? 0 : -1); }
    const m = now[0].pts - my.pts, close = now.some((x) => x.club !== me && Math.abs(x.pts - my.pts) <= 1 && Math.abs(x.rank - my.rank) === 1);
    return ok('gap', { n: r, m, lead: short(lead), rank: my.rank }, lead === me || m === 0 ? 0 : -1, over ? 2 : -1, close ? -1 : 3);
  };
  const write = (d, k) => fill(d.id === 'eve' ? EVE[k] : T(`daily.${d.id}.${k}`), d.vars);
  let x = null;
  for (let i = 0, past = []; i <= last; i++) {                                                  // 첫날부터 다시 골라 온다: 앞의 세 날이 쓴 줄은 쓰지 않는다
    const d = seen(i), order = shuffled(hashRng('daily', state.seed, S.n, d.id), [0, 1, 2, 3]).map((_, k, o) => o[(i + k) % 4]).filter((k) => !d.no.includes(k));
    const can = order.filter((k) => write(d, k).length <= LINE_MAX), list = can.length ? can : order.sort((p, q) => write(d, p).length - write(d, q).length).slice(0, 1);
    const k = list.find((n) => !past.slice(-3).includes(d.id + n)) ?? list[0];
    past.push(d.id + k);
    x = { id: d.id, k, d };
  }
  return { id: x.id, text: write(x.d, x.k) };
}
