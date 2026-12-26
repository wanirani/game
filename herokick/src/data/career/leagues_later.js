// src/data/career/leagues_later.js — 아직 열지 않은 리그 14개와 그 구단: 이름은 wordplay.js, 모양은 leagues.js 의 LEAGUES · CLUBS 와 같다. 담당 career. 순수 자료.
//# allFunctionsCalledOnLoad
// 단계를 여는 사람은 openLeagues(단계) 가 준 줄을 leagues.js 의 LEAGUES · CLUBS 뒤에 붙이고 앞 리그의 up 을 잇는다. 그러면 일정 · 순위표 · 간이 결과가 그대로 돈다.
// 지금의 게임은 이 파일을 들이지 않는다: 저장 검사(state.js)가 LEAGUES 의 리그를 모두 요구하므로, 미리 붙이면 옛 저장이 열리지 않는다.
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

/** 이 단계까지의 리그와 구단 → { leagues, clubs } */
export const openLeagues = (tier) => {
  const leagues = LATER_LEAGUES.filter((l) => l.tier <= tier), ids = new Set(leagues.map((l) => l.id));
  return { leagues, clubs: LATER_CLUBS.filter((x) => ids.has(x.league)) };
};
