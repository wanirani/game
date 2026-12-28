// src/ui/career_view.js — 도전 모드 화면들이 함께 쓰는 읽기 함수 (커리어 문서 → 보일 것). 담당 ui.
//# allFunctionsCalledOnLoad
// 규칙은 src/career/** 에 있다. 여기는 그 값을 화면의 말로 옮길 뿐이고 문서를 바꾸지 않는다.

import { bookOf } from '../career/book.js';
import { t } from './text.js';
import { getClub, leagueTag } from '../data/career/leagues.js';
export { clubName } from '../data/career/leagues.js';
import { CB } from '../data/career/career_balance.js';
import { ATTRS, ovrOf } from '../career/attrs.js';
import { need, levelCap } from '../career/growth.js';
import { myLeague, standings, roundCount } from '../career/season.js';
import { scoutReport } from '../career/transfer.js';
import { gearDef } from '../career/gear.js';
import { fill } from '../career/news.js';

/** 1234 → '1,234' */
export const num = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
export const roundCountOf = (tier) => (CB.tiers[tier] || CB.tiers[0]).n;
export const myClub = (st) => getClub(st.club.id);
/** 지금 입은 산 유니폼의 id | '' (유니폼 그림에 그 무늬를 넣는다) */
export const wornKit = (st) => (gearDef(st) || {}).kt || '';
export const attrName = (id) => t('career.attr.' + id);

/** 내 선수 카드에 넣을 값 */
export function cardOf(st, full = true) {
  const m = st.me;
  return { look: m.look, club: myClub(st), ovr: Math.round(ovrOf(m.attr, m.role)), role: m.role, foot: m.foot, name: m.name, nameEn: m.nameEn, no: m.no, nation: m.nation, h: m.h, w: m.w, attr: full ? m.attr : null };
}

/** 경험치 막대: { v, max, capped } */
export function xpOf(st) {
  const capped = st.me.lv >= levelCap(st);
  return { v: capped ? 1 : st.me.xp, max: capped ? 1 : need(st.me.lv), capped };
}

/** 경기 앞에 적는 순위: 아직 한 경기도 안 한 시즌이면 '지난 시즌 n위' */
export const rankText = (st, n) => t(st.season.round ? 'career.post.rank' : 'career.offer.rank', { n });

/** 위에서 제안이 오려면 무엇이 모자라는가 → 글 | null(위 무대가 없거나 이미 넉넉하다). rep = 시즌 끝의 평판 */
export function needText(st, rep) {
  const s = scoutReport(st);
  if (!s.open) return null;
  if (rep < s.repNeed) return t('career.end.need.rep', { n: s.repNeed, v: Math.floor(rep) });
  return st.me.pop < s.popNeed ? t('career.end.need.pop', { n: s.popNeed, v: popText(st.me.pop) }) : null;
}

/** 올 사람의 수. 떡케이크 리그부터는 구경꾼이 아니라 관중이다 */
/** 상대와의 지난 기록 한 줄 (POLISH_SPEC 6.2). 옛 저장은 지난 시즌의 상대를 모른다: 그때는 '처음 만나는 상대' 라고 말하지 않는다 → '' */
export function vsText(st, foe, rival = false) {
  const b = bookOf(st), v = b && b.vs(foe);
  if (!v) return b && b.whole && !rival ? t('career.vs.first') : '';      // 맞수에게 '처음 만나는 상대' 라고 하지 않는다
  return fill(t(v.last.res === 'L' ? 'career.vs.lost' : 'career.vs.all'), { a: v.last.gf, b: v.last.ga, w: v.w, d: v.d, l: v.l });
}
export const crowdText = (st, pre) => (pre.crowd ? t(st.club.tier < 2 ? 'career.pre.crowd' : 'career.pre.crowd2', { n: num(pre.crowd) }) : t('career.pre.crowd0'));

/** 인기도의 글: 소수 한 자리까지, 늘 내림 (문턱에 닿기 전에 닿은 것처럼 보이지 않게). 어느 화면에서나 이것으로 적는다 */
export const popText = (v) => (Math.floor(v * 10 + 1e-6) / 10).toFixed(1);
/** 위 리그의 제안까지 남은 것 한 줄: 평판이 먼저, 그다음 인기도, 둘 다 찼으면 이대로 마치면 된다 (제안은 시즌이 끝나야 온다) */
export const scoutLine = (sc) => (sc.call ? t('career.scout.soon') : !sc.ready || sc.rep < sc.repNeed ? t('career.scout.goal', { n: sc.repNeed }) : sc.pop < sc.popNeed ? t('career.scout.fans', { n: sc.popNeed }) : t('career.scout.soon'));

/** 맨 위 리그에서의 목표 둘: 우승(지난 시즌까지 잇달아 우승했으면 'n년 연속 우승'), 그리고 내 포지션의 상 */
export function goalText(st) {
  let n = 0;
  for (let i = st.history.length - 1; i >= 0 && st.history[i].rank === 1 && st.history[i].tier === st.club.tier; i--) n++;
  return [n ? t('career.goal.again', { n: n + 1 }) : t('career.goal.title', { league: leagueTag(myLeague(st)) }), t(st.me.role === 'FW' || st.me.role === 'MF' ? 'career.goal.scorer' : 'career.goal.mvp')];
}

/** 순위표에서 내 둘레 n 줄 (내 줄이 늘 보이게) */
export function around(st, n = 5) {
  const all = standings(st);
  const at = all.findIndex((x) => x.club === st.club.id);
  const from = Math.max(0, Math.min(all.length - n, at - Math.floor(n / 2)));
  return all.slice(from, from + n);
}

export const signed = (v) => (v > 0 ? '+' + v : String(v));
export const rounds = (st) => roundCount(st);
export { ATTRS };
