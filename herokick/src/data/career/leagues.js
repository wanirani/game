// src/data/career/leagues.js — 리그와 구단 (CAREER_SPEC 10장). 담당 career. 지금 열린 것은 넷이다: 동네 · 권역(여기 적힌 16구단), 떡케이크 · 핫케이크(leagues_later.js 의 16구단).
//# allFunctionsCalledOnLoad
// 리그를 하나 더 열 때: OPEN_TIER 를 올리고 career_balance.js 의 tiers[단계] 에 opp 를 맞춘다. 옛 저장에는 season.js 의 repairLeagues 가 빠진 리그를 채워 넣는다.
// 구단 = 연고 도시(또는 동네) + 지어낸 별명. 실제 구단의 이름 · 별명 · 문장 · 모기업과 겹치지 않는다(10.2).
// 숫자(수당 · 반 길이 · 상대 AI · OVR 범위)는 career_balance.js 의 tiers[tier] 가 정본이다.
//   base  리그 안의 기본 세기 0 … 1    pattern 0 민무늬 · 1 세로 줄 · 2 가로 줄 · 3 어깨띠    crest.shape 0 … 5
//   dong  전단에 쓰는 동네 이름         rival   맞수 구단 id

import { openLeagues } from './leagues_later.js';

/** 지금 갈 수 있는 가장 높은 단계 */
export const OPEN_TIER = 3;
const LATER = openLeagues(OPEN_TIER);

export const LEAGUES = [
  { id: 'kr_l6', ko: '동네 조기축구', short: '조기축구', country: 'kor', tier: 0, up: 'kr_l5', down: null },
  { id: 'kr_l5', ko: '생활축구 권역 리그', short: '권역 리그', country: 'kor', tier: 1, up: 'kr_l4', down: 'kr_l6' },
  ...LATER.leagues,
];

const c = (id, league, city, nick, short, colors, pattern, shape, icon, base, rival, dong) => ({
  id, league, city, nick, short, colors, pattern, crest: { shape, icon }, base, rival, dong,
});

export const CLUBS = [
  c('kr6_mangwon', 'kr_l6', '망원동', '새벽회', 'MWD', ['#FFFFFF', '#1E88E5'], 0, 0, 'sunrise', 0.57, 'kr6_sillim', '망원동'),
  c('kr6_sillim', 'kr_l6', '신림동', '새벽이슬', 'SLD', ['#81C784', '#FFFFFF'], 0, 3, 'drop', 0.29, 'kr6_mangwon', '신림동'),
  c('kr6_sanggye', 'kr_l6', '상계동', '주말전사', 'SGW', ['#FF7043', '#212121'], 1, 1, 'shield', 0.86, 'kr6_yeonsan', '상계동'),
  c('kr6_yeonsan', 'kr_l6', '연산동', '골목대장', 'YSB', ['#FDD835', '#5D4037'], 3, 2, 'crown', 1, 'kr6_sanggye', '연산동'),
  c('kr6_dunsan', 'kr_l6', '둔산동', '해맞이', 'DSS', ['#FFA726', '#1A237E'], 2, 4, 'sun', 0.43, 'kr6_chipyeong', '둔산동'),
  c('kr6_guwol', 'kr_l6', '구월동', '번개', 'GWL', ['#FFEB3B', '#101418'], 3, 5, 'bolt', 0.71, 'kr6_beomeo', '구월동'),
  c('kr6_beomeo', 'kr_l6', '범어동', '느티나무', 'BMZ', ['#558B2F', '#EFEBE9'], 1, 0, 'tree', 0.14, 'kr6_guwol', '범어동'),
  c('kr6_chipyeong', 'kr_l6', '치평동', '통닭', 'CPC', ['#D84315', '#3E2723'], 0, 2, 'rooster', 0, 'kr6_dunsan', '치평동'),

  c('kr5_mapo', 'kr_l5', '마포', '망원나루', 'MPF', ['#1E88E5', '#FFEB3B'], 2, 1, 'boat', 0.57, 'kr5_nowon', '합정동'),
  c('kr5_nowon', 'kr_l5', '노원', '불암산', 'NWH', ['#43A047', '#212121'], 0, 3, 'hill', 0.71, 'kr5_mapo', '중계동'),
  c('kr5_haeundae', 'kr_l5', '해운대', '동백', 'HUC', ['#E53935', '#26C6DA'], 1, 4, 'camellia', 1, 'kr5_dongnae', '우동'),
  c('kr5_suseong', 'kr_l5', '수성', '못둑', 'SSP', ['#3949AB', '#FFFFFF'], 2, 0, 'wave', 0.29, 'kr5_yuseong', '두산동'),
  c('kr5_ilsan', 'kr_l5', '일산', '호수바람', 'ISL', ['#00ACC1', '#FF7043'], 0, 5, 'wind', 0.43, 'kr5_bundang', '장항동'),
  c('kr5_bundang', 'kr_l5', '분당', '탄천', 'BDT', ['#5E35B1', '#FFD54F'], 3, 2, 'bridge', 0.86, 'kr5_ilsan', '정자동'),
  c('kr5_yuseong', 'kr_l5', '유성', '온천수', 'YSW', ['#F4511E', '#ECEFF1'], 1, 1, 'steam', 0.14, 'kr5_suseong', '봉명동'),
  c('kr5_dongnae', 'kr_l5', '동래', '파전', 'DNP', ['#7CB342', '#FFF59D'], 2, 4, 'pan', 0, 'kr5_haeundae', '명륜동'),

  ...LATER.clubs,
];

const LEAGUE_BY = new Map(LEAGUES.map((l) => [l.id, l]));
const CLUB_BY = new Map(CLUBS.map((x) => [x.id, x]));

export const getLeague = (id) => LEAGUE_BY.get(id) || null;
export const getClub = (id) => CLUB_BY.get(id) || null;
export const leagueOfTier = (tier) => LEAGUES.filter((l) => l.tier === tier);
/** 온 이름. 뒤의 리그(leagues_later.js)의 구단은 이름이 한 덩이라 name 이 있다 */
export const clubName = (c) => (c ? c.name || `${c.city} ${c.nick}` : '');
/** 기사의 {team}: 여쭤봐요 구단 · 계주 선수단 · 새총 FC. 이미 팀이라는 말로 끝나는 이름에는 덧붙이지 않는다 */
export const teamName = (c) => (/(선수단|비빔단|구단|FC)$/.test(clubName(c)) ? clubName(c) : `${clubName(c)} 구단`);
/** 두 줄로 크게 쓸 때 [윗줄, 아랫줄]. 한 낱말이면 아랫줄은 빈 글 */
export const clubLines = (c) => { if (!c.name) return [c.city, c.nick]; const i = c.name.indexOf(' '); return i < 0 ? [c.name, ''] : [c.name.slice(0, i), c.name.slice(i + 1)]; };
/** 좁은 칸의 이름 */
export const clubShort = (c) => c.label || c.nick;
/** 화면의 눈썹글 · 표 머리 · 제안 칸에 쓰는 리그 이름: '권역 리그' · '떡케이크 리그'. 뒤의 리그(place 가 있다)의 short 에는 '리그' 가 빠져 있어 온 이름을 쓴다 */
export const leagueTag = (l) => (!l ? '' : l.place ? l.ko : l.short);
/** 처음 데이터의 구단 id 목록 (시즌이 지나면 저장의 leagues[id].clubs 가 정본) */
export const clubsOf = (leagueId) => CLUBS.filter((x) => x.league === leagueId).map((x) => x.id);
