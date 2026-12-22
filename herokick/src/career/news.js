// src/career/news.js — 기사 (CAREER_SPEC 6.8). 담당 career.
// 기사는 값으로 저장한다: { fmt, kind, tpl, body, paper, side, s, slots }. 글자는 renderArticle 이 news_text.js 의 틀로 그때그때 만든다.
// slots 에는 구단 id 를 넣는다 — 편집으로 구단 이름이 바뀌면 옛 기사에도 새 이름이 보인다(의도한 것).

import { CB } from '../data/career/career_balance.js';
import { HEADLINES, BODIES, JOSA, PAPERS, SIDES, STATS, POS } from '../data/career/news_text.js';
import { getClub, getLeague } from '../data/career/leagues.js';
import { getNation } from '../data/career/nations.js';
import { draw, rand } from './rng.js';
import { lastRank, myLeague } from './season.js';

// ── 조사 ──────────────────────────────────────────────────────────────────────

/** 마지막 글자의 받침: 0 없음 · 1 있음 · 2 ㄹ. 로마자는 l · m · n 으로 끝나면 받침으로 읽는다 */
function tailOf(word) {
  const w = String(word).replace(/[\s"'.)\]]+$/, '');
  const ch = w[w.length - 1] || '';
  const code = ch.charCodeAt(0);
  if (code >= 0xAC00 && code <= 0xD7A3) { const t = (code - 0xAC00) % 28; return t === 0 ? 0 : t === 8 ? 2 : 1; }
  if (/[0-9]/.test(ch)) return '178'.includes(ch) ? 2 : '036'.includes(ch) ? 1 : 0;
  if (/l/i.test(ch)) return 2;
  return /[mn]/i.test(ch) ? 1 : 0;
}

/** josa('한결', '을') → '을' */
export function josa(word, kind) {
  const p = JOSA[kind];
  if (!p) return kind;
  const t = tailOf(word);
  return t === 1 || (t === 2 && !p[2]) ? p[0] : p[1];
}

/** '{name|을} …' 채우기 */
export function fill(text, vars) {
  return text.replace(/\{(\w+)(?:\|([^}]+))?\}/g, (_, k, j) => {
    const v = vars[k] === undefined || vars[k] === null ? '' : String(vars[k]);
    return j ? v + josa(v, j) : v;
  });
}

// ── 만들기 ────────────────────────────────────────────────────────────────────

/** 단계마다 쓰는 기사 틀. CA1 은 N0 · N1 (T1 부터는 N1) */
export const formatOf = (tier) => (tier <= 0 ? 'N0' : 'N1');

const usable = (list, { role, home, kind, from, stat, climb }) => list.map((x, i) => [x, i]).filter(([x]) => (x.kind || 'join') === kind
  && (!x.roles || x.roles.includes(role)) && (!x.kin || (x.kin === 'home') === home) && (!x.climb || climb)
  && (from || !x.t.includes('{from')) && (stat || !x.t.includes('{stat'))).map(([, i]) => i);

/**
 * 기사 하나를 뽑는다 (news 흐름). state.club 은 이미 새 구단이어야 한다.
 * @param {'join'|'up'|'stay'} kind @param {{ from: string|null, stat: [string, number, number] | null }} info stat = [통계 열쇠, 경기 수, 횟수], climb = 윗단계로 옮겼다
 */
export function _makeArticle(state, kind, { from = null, stat = null, climb = false } = {}) {
  const fmt = formatOf(state.club.tier);
  const home = state.me.nation === 'kor';
  const sel = { role: state.me.role, home, kind, from, stat, climb };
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
      fmt, kind, tpl, body, paper, side, s: state.season.n,
      slots: { club: state.club.id, league: myLeague(state).id, from, name: state.me.name, pos: state.me.role, age: state.me.age, nation: state.me.nation, no: state.me.no, stat, rank: lastRank(state, state.club.id), wage: state.club.wage },
    };
    state.news.push(article);
    while (state.news.length > CB.news.keep) state.news.splice(0, 1);
    return article;
  });
}

/** 시즌 기록 → 기사에 넣을 통계 [열쇠, 경기 수, 횟수] */
export function statOf(role, raw) {
  const n = { FW: raw.g, MF: raw.a, DF: raw.st + raw.kd, GK: raw.sv }[role] || 0;
  return [n > 0 ? role : 'none', raw.m, n];
}

export const statText = (stat) => (stat ? fill(STATS[stat[0]], { m: stat[1], n: stat[2] }) : '');

/** 기사 → 화면 글자 { fmt, paper, head, body, side: [둘], club: 구단 id, season } */
export function renderArticle(a) {
  const c = getClub(a.slots.club);
  const f = a.slots.from ? getClub(a.slots.from) : null;
  const vars = {
    name: a.slots.name, club: `${c.city} ${c.nick}`, city: c.city, nick: c.nick, dong: c.dong, pos: POS[a.slots.pos], age: a.slots.age,
    nation: (getNation(a.slots.nation) || { ko: '' }).ko, league: getLeague(a.slots.league).ko, from: f ? `${f.city} ${f.nick}` : '', stat: statText(a.slots.stat),
    no: a.slots.no, wage: a.slots.wage, rank: a.slots.rank,
  };
  const S = SIDES[a.fmt];
  return {
    fmt: a.fmt, paper: fill(PAPERS[a.fmt][a.paper], vars), head: fill(HEADLINES[a.fmt][a.tpl].t, vars), body: fill(BODIES[a.fmt][a.body].t, vars),
    side: [S[a.side], S[(a.side + 1) % S.length]], club: a.slots.club, season: a.s,
  };
}
