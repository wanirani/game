// src/data/career/leagues_later.js — 권역 리그 위의 리그 14개와 그 구단: 이름은 wordplay.js, 모양은 leagues.js 의 LEAGUES · CLUBS 와 같다. 담당 career. 순수 자료.
//# allFunctionsCalledOnLoad
// 자세한 말: docs/career/WHY.md 37

import { WP_LEAGUES, wpClubsOf } from './wordplay.js';

// 단계(CAREER_SPEC 5.1)와 나라. (WHY atdf)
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

/** 이 단계까지의 리그와 구단 → { leagues, clubs }. (WHY kwzn) */
export const openLeagues = (tier) => {
  const open = LATER_LEAGUES.filter((l) => l.tier <= tier), ids = new Set(open.map((l) => l.id));
  const leagues = open.map((l) => ({ ...l, up: ids.has(l.up) ? l.up : null }));
  return { leagues, clubs: LATER_CLUBS.filter((x) => ids.has(x.league)) };
};
