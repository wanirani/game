// src/career/news.js — 기사 (CAREER_SPEC 6.8). 담당 career.
//# allFunctionsCalledOnLoad
// 기사는 값으로 저장한다: { fmt, kind, tpl, body, paper, side, s, issue(없어도 되는 칸), slots }. 글자는 renderArticle 이 news_text.js 의 틀로 그때그때 만든다.
// slots 에는 구단 id 를 넣는다 — 편집으로 구단 이름이 바뀌면 옛 기사에도 새 이름이 보인다(의도한 것).

import { CB } from '../data/career/career_balance.js';
import { HEADLINES, BODIES, JOSA, PAPERS, SIDES, STATS, SCENE, POS, CALL } from '../data/career/news_text.js';
import { getClub, getLeague, leagueOfTier, clubName, clubShort, teamName } from '../data/career/leagues.js';
import { WP_LEAGUES, WP_CLUBS, WP_STARS } from '../data/career/wordplay.js';
import { getNation } from '../data/career/nations.js';
import { TEXT_MISSIONS } from '../data/career/text_missions.js';
import { TEXT_LOOP } from '../data/career/loop.js';
import { draw, rand } from './rng.js';
import { lastRank, myLeague } from './season.js';

// ── 조사 ──────────────────────────────────────────────────────────────────────

/** 마지막 글자의 받침: 0 없음 · 1 있음 · 2 ㄹ. 로마자는 소리로 어림한다: l · m · n · ng, 그리고 홀소리 뒤의 k · p · b · t · c (Jack 잭, Bob 밥. Mark 마크는 받침이 없다) */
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

// ── 만들기 ────────────────────────────────────────────────────────────────────

/** 신문의 호수: 첫 시즌이 시작할 때 19호, 라운드가 하나 지날 때마다 한 호 (E-1). 옛 기사에는 적혀 있지 않다: renderArticle 이 그때의 셈(시즌 × 7 + 12)으로 보인다. 일곱 라운드짜리 시즌에서는 두 셈이 같다 */
export function issueNow(state) {
  let n = 19 + state.season.round;
  for (const h of state.history) if (h.s < state.season.n) { const l = leagueOfTier(h.tier)[0]; if (l && state.leagues[l.id]) n += state.leagues[l.id].clubs.length - 1; }
  return n;
}

/** 단계마다 쓰는 기사 틀: 동네 N0 · 권역 N1 · 떡케이크부터 N2 */
export const formatOf = (tier) => (tier <= 0 ? 'N0' : tier === 1 ? 'N1' : 'N2');

/** 이 때에 쓸 수 있는 줄의 번호들 */
export const usable = (list, { role, home, kind, from, stat, climb, aka, scene }) => list.map((x, i) => [x, i]).filter(([x]) => (x.kind || 'join') === kind
  && (!x.roles || x.roles.includes(role)) && (!x.kin || (x.kin === 'home') === home) && (!x.climb || climb)
  && (from || !x.t.includes('{from')) && (aka || !x.t.includes('{aka')) && (stat || !x.t.includes('{stat')) && (scene || !x.t.includes('{scene')) && (!stat || stat[0] !== 'none' || !x.t.includes('{stat|'))).map(([, i]) => i);

/**
 * 기사 하나를 뽑는다 (news 흐름). state.club 은 이미 새 구단이어야 한다.
 * @param {'join'|'up'|'stay'|'champ'|'special'} kind @param {{ from: string|null, stat: [string, number, number] | null }} info stat = [통계 열쇠, 경기 수, 횟수], climb = 윗단계로 옮겼다, sp = 해낸 스페셜 미션의 id, scene = 그 시즌의 장면 [이름, 수] (book.js 의 sceneOf)
 */
export function _makeArticle(state, kind, { from = null, stat = null, climb = false, sp = null, scene = null } = {}) {
  const fmt = formatOf(state.club.tier);
  const home = state.me.nation === 'kor';
  const sel = { role: state.me.role, home, kind, from, stat, climb, scene, aka: !!getClub(state.club.id).name };
  const heads = usable(HEADLINES[fmt], sel);
  const bodies = usable(BODIES[fmt], sel);
  const recent = state.news.filter((x) => x.fmt === fmt).slice(-CB.news.avoid).map((x) => x.tpl);
  const fresh = heads.filter((i) => !recent.includes(i));
  const pick = (r, list) => list[Math.floor(rand(r) * list.length)];
  return draw(state, 'news', (r) => {
    const tpl = pick(r, fresh.length ? fresh : heads);
    const body = pick(r, bodies);
    const paper = Math.floor(rand(r) * PAPERS[fmt].length);
    const side = Math.floor(rand(r) * SIDES[fmt].length);
    const article = {
      fmt, kind, tpl, body, paper, side, s: state.season.n, issue: issueNow(state),
      slots: { club: state.club.id, league: myLeague(state).id, from, name: state.me.name, pos: state.me.role, age: state.me.age, nation: state.me.nation, no: state.me.no, stat, rank: lastRank(state, state.club.id), wage: state.club.wage, ...(sp ? { sp } : {}), ...(scene ? { scene } : {}) },
    };
    state.news.push(article);
    while (state.news.length > CB.news.keep) state.news.splice(0, 1);
    return article;
  });
}

/** 시즌 기록 → 기사에 넣을 통계 [열쇠, 경기 수, 횟수] */
export function statOf(role, raw) {
  const n = { FW: raw.g, MF: raw.a, DF: raw.st, GK: raw.sv }[role] || 0;
  return [n > 0 ? role : 'none', raw.m, n];
}

/** 스페셜 미션의 글자 { who, title, win } | null (모르는 id). 모자 사냥(S21)의 글은 loop.js 의 표에 있다 */
const tellOf = (id) => { const T = (k) => TEXT_MISSIONS[`career.special.${id}.${k}`] || TEXT_LOOP[`career.special.${id}.${k}`]; return typeof id === 'string' && T('t') ? { who: T('who'), title: T('t'), win: T('win') } : null; };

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
const FAR = Object.fromEntries([...WP_LEAGUES, ...WP_CLUBS, ...WP_STARS].map((x) => [x.id, x.name]));

export const statText = (stat) => (stat ? fill(STATS[stat[0]], { m: stat[1], n: stat[2] }) : '');

/** 기사 → 화면 글자 { fmt, paper, head, body, side: [둘], club: 구단 id, season, issue 호수 } */
export function renderArticle(a) {
  const c = getClub(a.slots.club);
  const f = a.slots.from ? getClub(a.slots.from) : null;
  const vars = {
    name: a.slots.name, club: clubName(c), team: teamName(c), city: c.city, nick: c.name ? clubShort(c) : c.nick, aka: c.name ? c.nick : '', dong: c.dong || c.city, pos: POS[a.slots.pos], age: a.slots.age,
    nation: (getNation(a.slots.nation) || { ko: '' }).ko, league: getLeague(a.slots.league).ko, from: clubName(f), stat: statText(a.slots.stat), scene: a.slots.scene ? fill(SCENE[a.slots.scene[0]], { n: a.slots.scene[1] }) : '',
    no: a.slots.no, wage: a.slots.wage, rank: a.slots.rank, ...(a.slots.sp ? tellOf(a.slots.sp) : {}),
  };
  const S = SIDES[a.fmt];
  return {
    fmt: a.fmt, paper: fill(PAPERS[a.fmt][a.paper], vars), head: fill(HEADLINES[a.fmt][a.tpl].t, vars), body: fill(BODIES[a.fmt][a.body].t, vars),
    side: [S[a.side], S[(a.side + 1) % S.length]].map((x) => fill(x, FAR)), club: a.slots.club, season: a.s, issue: Number.isInteger(a.issue) ? a.issue : a.s * 7 + 12,
  };
}
