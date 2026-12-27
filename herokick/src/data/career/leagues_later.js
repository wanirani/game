// src/data/career/leagues_later.js — 권역 리그 위의 리그 14개와 그 구단: 이름은 wordplay.js, 모양은 leagues.js 의 LEAGUES · CLUBS 와 같다. 담당 career. 순수 자료.
//# allFunctionsCalledOnLoad
// leagues.js 가 openLeagues(OPEN_TIER) 로 열린 단계까지만 들인다(지금은 떡케이크 T2 · 핫케이크 T3). 나머지는 아직 열지 않은 리그다.
// 저장 검사(state.js)는 LEAGUES 의 리그를 모두 요구한다: 새로 연 리그가 없는 옛 저장에는 season.js 의 repairLeagues 가 검사 앞에서 채워 넣는다.
//   구단의 온 이름은 name 한 덩이다 (leagues.js 의 두 리그는 동네 + 별명). 화면과 기사는 언제나 leagues.js 의 clubName · clubLines · clubShort 로 읽는다.

import { WP_LEAGUES, wpClubsOf } from './wordplay.js';

// 단계(CAREER_SPEC 5.1)와 나라. 해외 리그(6 – 8)는 승강이 아니라 제안으로 오간다: up · down 이 없다
const TIER = {
  kr_l4: [2, 'kor'], kr_l3: [3, 'kor'], kr_l2: [4, 'kor'], kr_l1: [5, 'kor'],
  jp_l1: [6, 'jpn'], us_l1: [6, 'usa'], sa_l1: [6, 'ksa'], nl_l1: [7, 'ned'], pt_l1: [7, 'por'], fr_l1: [7, 'fra'],
  it_l1: [8, 'ita'], de_l1: [8, 'ger'], es_l1: [8, 'esp'], en_l1: [8, 'eng'],
};
const LADDER = ['kr_l6', 'kr_l5', 'kr_l4', 'kr_l3', 'kr_l2', 'kr_l1'];

export const LATER_LEAGUES = WP_LEAGUES.map((l) => {
  const [tier, country] = TIER[l.id], i = LADDER.indexOf(l.id);
  return { id: l.id, ko: l.name, short: l.short, country, tier, up: i >= 0 ? LADDER[i + 1] || null : null, down: i > 0 ? LADDER[i - 1] : null, place: l.place };
});

export const LATER_CLUBS = LATER_LEAGUES.flatMap((l) => wpClubsOf(l.id).map((x) => ({
  id: x.id, league: l.id, city: x.town, nick: x.nick, short: x.code, colors: x.colors, pattern: x.pattern, crest: x.crest, base: x.base, rival: x.rival, dong: '', name: x.name, label: x.short,
})));

/** 이 단계까지의 리그와 구단 → { leagues, clubs }. 아직 열지 않은 리그로 올라가는 길(up)은 null 이다: 화면과 규칙은 up 이 없는 리그를 맨 위로 본다 */
export const openLeagues = (tier) => {
  const open = LATER_LEAGUES.filter((l) => l.tier <= tier), ids = new Set(open.map((l) => l.id));
  const leagues = open.map((l) => ({ ...l, up: ids.has(l.up) ? l.up : null }));
  return { leagues, clubs: LATER_CLUBS.filter((x) => ids.has(x.league)) };
};
