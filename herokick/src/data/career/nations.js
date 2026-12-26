// src/data/career/nations.js — 선수 만들기의 나라 51줄 (CAREER_SPEC 3.2 · 9장의 작은 표). 담당 career.
//# allFunctionsCalledOnLoad
// 국기 · 경기복 · 문장 · 조 편성은 CA6 의 nations48.js 가 가진다. 여기는 이름 · 대륙 · 이름 풀 id · 등급뿐이다.
// 등급(1 … 5)은 소집 문턱을 정하는 속 숫자다. 화면에 보이지 않는다(9.2).
// 나라는 능력치에 아무 영향이 없다(3.2).

const ROWS = [
  ['kor', '대한민국', 'AFC', 'ko', 3],
  ['ksa', '사우디아라비아', 'AFC', 'ar', 2],
  ['jor', '요르단', 'AFC', 'ar', 1],
  ['uzb', '우즈베키스탄', 'AFC', 'uz', 2],
  ['irq', '이라크', 'AFC', 'ar', 1],
  ['irn', '이란', 'AFC', 'fa', 2],
  ['jpn', '일본', 'AFC', 'ja', 3],
  ['chn', '중국', 'AFC', 'zh', 2],
  ['qat', '카타르', 'AFC', 'ar', 1],
  ['aus', '호주', 'AFC', 'en', 2],
  ['gre', '그리스', 'UEFA', 'el', 2],
  ['ned', '네덜란드', 'UEFA', 'nl', 4],
  ['nor', '노르웨이', 'UEFA', 'nordic_no', 3],
  ['ger', '독일', 'UEFA', 'de', 4],
  ['bel', '벨기에', 'UEFA', 'nl_fr', 4],
  ['bih', '보스니아 헤르체고비나', 'UEFA', 'sh', 2],
  ['swe', '스웨덴', 'UEFA', 'nordic_sv', 3],
  ['sui', '스위스', 'UEFA', 'de', 3],
  ['sco', '스코틀랜드', 'UEFA', 'en', 2],
  ['esp', '스페인', 'UEFA', 'es', 5],
  ['aut', '오스트리아', 'UEFA', 'de', 3],
  ['ita', '이탈리아', 'UEFA', 'it', 4],
  ['eng', '잉글랜드', 'UEFA', 'en', 5],
  ['cze', '체코', 'UEFA', 'cs', 2],
  ['cro', '크로아티아', 'UEFA', 'sh', 4],
  ['tur', '튀르키예', 'UEFA', 'tr', 3],
  ['por', '포르투갈', 'UEFA', 'pt', 4],
  ['fra', '프랑스', 'UEFA', 'fr', 5],
  ['gha', '가나', 'CAF', 'en_wa', 2],
  ['rsa', '남아프리카공화국', 'CAF', 'en_za', 2],
  ['mar', '모로코', 'CAF', 'ar_fr', 4],
  ['sen', '세네갈', 'CAF', 'fr_wa', 3],
  ['alg', '알제리', 'CAF', 'ar_fr', 2],
  ['egy', '이집트', 'CAF', 'ar', 3],
  ['cpv', '카보베르데', 'CAF', 'pt', 1],
  ['civ', '코트디부아르', 'CAF', 'fr_wa', 3],
  ['cod', '콩고민주공화국', 'CAF', 'fr_ca', 2],
  ['tun', '튀니지', 'CAF', 'ar_fr', 2],
  ['mex', '멕시코', 'CONCACAF', 'es', 3],
  ['usa', '미국', 'CONCACAF', 'en', 3],
  ['hai', '아이티', 'CONCACAF', 'fr', 1],
  ['can', '캐나다', 'CONCACAF', 'en', 2],
  ['cuw', '퀴라소', 'CONCACAF', 'nl_car', 1],
  ['pan', '파나마', 'CONCACAF', 'es', 1],
  ['bra', '브라질', 'CONMEBOL', 'pt', 5],
  ['arg', '아르헨티나', 'CONMEBOL', 'es', 5],
  ['ecu', '에콰도르', 'CONMEBOL', 'es', 3],
  ['uru', '우루과이', 'CONMEBOL', 'es', 4],
  ['col', '콜롬비아', 'CONMEBOL', 'es', 4],
  ['par', '파라과이', 'CONMEBOL', 'es', 2],
  ['nzl', '뉴질랜드', 'OFC', 'en', 1],
];

/** { id, ko, code, conf, pool, tier } */
export const NATIONS = ROWS.map(([id, ko, conf, pool, tier]) => ({ id, ko, code: id.toUpperCase(), conf, pool, tier }));

/** 나라 고르기의 대륙 탭 여섯 */
export const CONTINENTS = [
  { id: 'AFC', ko: '아시아' }, { id: 'UEFA', ko: '유럽' }, { id: 'CAF', ko: '아프리카' },
  { id: 'CONCACAF', ko: '북중미' }, { id: 'CONMEBOL', ko: '남미' }, { id: 'OFC', ko: '오세아니아' },
];

const BY = new Map(NATIONS.map((n) => [n.id, n]));
export const getNation = (id) => BY.get(id) || null;
export const nationsOf = (conf) => NATIONS.filter((n) => n.conf === conf);
