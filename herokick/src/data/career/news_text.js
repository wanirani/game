// src/data/career/news_text.js — 기사 틀 (CAREER_SPEC 6.8). 담당 career. N0 아파트 게시판 전단(동네), N1 지역 주간지(권역), N2 지방 일간지(떡케이크부터), N3 전국 신문의 1면(케이크 리그, 그리고 어느 리그든 컵 우승과 2관왕).
//# allFunctionsCalledOnLoad
// 자리: {name} {club} {city} {nick} {dong} {pos} {age} {nation} {league} {from} {stat} {no} {wage} {rank} {m}
//   {aka} 별칭: 이름이 한 덩이인 구단(leagues_later.js)에만. 그런 구단의 {nick} 은 짧은 이름, {dong} 은 도시
//   {team} 이름 뒤에 '구단' 을 붙인 것 (leagues.js 의 teamName)
//   {scene} 그 시즌의 장면 하나 (book.js 의 sceneOf). 장면이 있던 시즌에만 뽑힌다
//   kind special 에만: {who} 부탁한 사람 {title} 미션의 제목 {win} 그 사람의 한마디
//   컵과 시상식(TOP_SPEC 10장)에만: {cup} 골이야컵 {foe} 상대 구단 {foeLeague} 그 구단의 리그 {star} 그 구단의 별 {award} 상의 이름. {ground} 구장 {fans} 서포터스는 clubs_top.js 에 있는 구단에만
//   서포터스와 별의 이름에는 news.js 가 작은따옴표를 두른다
// 조사는 {name|을} 처럼 적는다: news.js 가 받침을 보고 고른다.
// 칸: t 글 · roles 이 포지션만 · kin 'home'(한국 선수만) 'abroad'(다른 나라 선수만) · kind 쓰는 때(없으면 join: 새 구단에 들어감)
//   climb: 아랫단계에서 올라온 이적에만 · award: 그 상에만 · vs: 상대의 별이 이 포지션일 때만
//   kind: join 가입 · 이적 / up 승격 · 재계약 / stay 잔류 / champ 더 오를 곳이 없는 리그의 우승 / special 스페셜 미션을 해냈다
//         cupwin 컵 우승 / double 리그와 컵 / award 시즌의 상 / upset 컵에서 윗리그 구단을 이김 / starcatch 상대의 별을 막고 이김 / cupfinal 컵 준우승
// 저장된 기사가 차례 번호로 가리킨다: HEADLINES · BODIES · SIDES · PAPERS 는 맨 뒤에 더하기만 한다. 고치는 것은 글자뿐이다.

import { WP_PAPERS } from './wordplay.js';

export const PAPERS = {
  N0: ['{dong} 주민 게시판', '{dong} 알림판'],
  N1: ['{city} 주간 소식', '우리 고장 신문'],
  N2: WP_PAPERS.N2,
  N3: WP_PAPERS.N3,
};

/** 같은 갈래의 줄들. 조건이 없는 줄은 글만 적는다 */
const of = (kind, ...list) => list.map((x) => (typeof x === 'string' ? { t: x, kind } : { ...x, kind }));

// ── 전국 신문의 1면 (N3) ──
const HEAD_N3 = [
  ...of('join',
    { t: '{name}, 마침내 {league|으로}! {club} 입단 확정', climb: true },
    '{club} 통 큰 영입… {name}에게 경기마다 {wage} 코인',
    '{name} "다음 목표는 국가대표"',
    '{city|이} 들썩! {name} 입단식 현장',
    "'{aka}' {club}, 새 별은 {name}",
    '{club} 등 번호 {no}번, 새 주인은 {name}',
    { t: '동네 운동장에서 여기까지… {name}의 도전은 계속된다', climb: true },
    { t: '{name}, {league} 입성 "별들을 만나러 왔습니다"', climb: true },
    { t: '득점 기계 {name}, {club}의 창이 된다', roles: ['FW'] },
    { t: '{club} 공격진에 {name}… 지난 시즌 {stat}', roles: ['FW'] },
    { t: '{name|이} 온다! {club} 중원 새로 짠다', roles: ['MF'] },
    { t: '{club}의 새 두뇌 {name}… 지난 시즌 {stat}', roles: ['MF'] },
    { t: '"아무도 못 지나갑니다" {name}, {club} 뒷문 맡는다', roles: ['DF'] },
    { t: '{club} 수비의 새 기둥 {name}… 지난 시즌 {stat}', roles: ['DF'] },
    { t: '"막는 일이 가장 재미있어요" {name}, {club} 입단', roles: ['GK'] },
    { t: '{club} 골문의 새 주인 {name}… 지난 시즌 {stat}', roles: ['GK'] }),
  ...of('up',
    '{club}, {league} 입성! {name} "꿈만 같아요"',
    '"우리도 {league} 팀이다" {city|은} 밤새 잔치',
    '{club|과} 함께 올라온 {name}, 재계약 서명'),
  ...of('stay',
    '{name} 남는다! {club} 팬들 환호',
    '{name} 재계약 "{city}에서 우승컵 들겠다"',
    '{club|과} {name}, 한 시즌 더 함께'),
  ...of('champ',
    '{club} 우승! {league} 정상에 서다',
    '별들의 리그, 마지막에 웃은 팀은 {club}',
    '우승컵 든 {name} "{city|으로} 가져갑니다"',
    '{pos} {name}, {stat|으로} 우승을 완성하다'),
  ...of('special',
    '{name}, {who} 부탁 들어줬다',
    '[오늘의 별] {who|과} 한 약속 지킨 {name}',
    '"{title}" 해낸 {name}, 온 나라가 웃었다',
    '{club} {name} "약속은 지켜야죠"'),
  ...of('cupwin',
    '{cup|은} {city|으로}! {club} 결승에서 웃었다',
    '{cup} 번쩍 든 {name} "끝까지 뛰었습니다"',
    '{club}, {cup} 우승… 한밤의 행진',
    '{club}, {cup} 우승! {city|이} 들썩',
    '{cup|은} {city|으로}… {name|이} 번쩍 들었다',
    '{cup} 결승의 밤, 웃은 팀은 {club}',
    '{foe|을} 넘어 {cup} 정상에… {club}의 날',
    '마지막 휘슬, 그리고 "골이야!" {club} {cup} 우승'),
  ...of('starcatch',
    '별들의 대결, {name|이} {star|을} 넘다',
    '{star} 앞에서 더 빛난 {name}',
    '{foe} {star} "다음에는 안 집니다"',
    '별 잡은 날! {name} "공만 봤습니다"',
    '{club}, {foe}의 별 {star|을} 넘다',
    '{foe} {star} "오늘은 졌습니다"',
    { t: '{name}, {foe}의 별 {star} 앞을 지키다', vs: ['FW', 'MF'] },
    '"이름보다 공을 봤다" {name}의 하루'),
  ...of('double',
    '컵이 둘이다, 손도 둘이다… {club} 2관왕',
    '{club}, 리그와 {cup} 모두 들었다',
    '두 손 가득 우승컵, {name}의 시즌',
    '{city|은} 또 한 번 잔치… {club} 2관왕'),
];
const BODY_N3 = [
  ...of('join',
    '{team|이} {from}에서 뛰던 {age}세 {pos} {name|을} 품었다. 지난 시즌 기록은 {stat}. 입단식에는 사진 기자들이 줄을 섰고 팬들은 이름을 외쳤다.',
    '지난 시즌 {rank}위 {team|은} 오래 기다린 이름을 불렀다. 감독은 "이 선수가 오기를 기다렸다"며 등 번호 {no}번 유니폼을 직접 건넸다.',
    '{no}번 유니폼은 입단식이 끝나기도 전에 다 팔렸다. {name|은} "받은 응원은 경기장에서 갚겠다"고 말했다.',
    { t: '새벽 운동장에서 공을 차던 {name|이} {league} 무대에 선다. 이름난 별들이 모인 리그다. {name|은} "한 명씩 만나 보겠다"며 웃었다.', climb: true }),
  ...of('up',
    '{team|이} {league|으로} 올라왔다. {name|은} {stat|으로} 힘을 보탰고, 승격이 정해진 날 밤에 재계약 서류에도 이름을 적었다.',
    '승격을 알리는 휘슬이 울리자 {city} 거리에 북소리가 번졌다. {name|은} "올라온 것으로 끝내지 않겠다"고 말했다.'),
  ...of('stay',
    '{name|이} {team}에 남는다. {age}세 {pos|은} 서명을 마친 뒤 "여기에서 우승컵을 들고 싶다"고 말했다.',
    '{team|이} {name|과} 한 시즌을 더 함께한다. 지난 시즌 순위는 {rank}위. 감독은 "이제 더 높은 곳을 볼 차례"라고 밝혔다.'),
  ...of('champ',
    '{team|이} {league} 우승을 차지했다. {name|은} {stat|으로} 앞장섰다. 꽃가루 아래에서 서포터스의 북소리는 한 시간 넘게 이어졌다.',
    '우승컵을 든 {name|은} "처음 공을 찬 운동장이 떠오른다"고 말했다. {city} 시내에서는 축하 행진이 열린다.',
    '{club} 선수들은 관중석을 한 바퀴 돌며 팬들과 손뼉을 마주쳤다. {age}세 {pos} {name|은} 맨 마지막까지 남아 인사했다.'),
  ...of('special',
    '{who}의 부탁에 {age}세 {pos} {name|이} 경기로 답했다. {who|은} "{win}"라고 말했다. 이 장면은 하루 종일 온 나라의 화제가 되었다.',
    '"{win}" {who}의 이 한마디에 관중석이 다시 들썩였다. {club} {name|은} 쑥스러운 듯 손을 흔들었다.'),
  ...of('cupwin',
    '{team|이} {cup} 결승에서 이겨 우승컵을 들었다. {name|은} 반짝이는 컵에 제 얼굴이 비친다며 한참을 들여다보았다.',
    '{cup} 결승이 끝나자 양쪽 응원석이 함께 박수를 쳤다. {name|은} "이 컵은 {city} 팬들의 것"이라고 말했다.',
    '{team|이} {cup} 결승에서 이겼다. {name|은} "우승컵이 생각보다 무거워서 더 좋았다"고 말했다.',
    '{cup|을} 든 {club} 선수들이 {city} 시장을 한 바퀴 돌았다. 상인들은 {name}의 손에 떡과 과일을 쥐여 주었다.',
    '{foe|과} 맞붙은 결승은 끝까지 알 수 없었다. 마지막에 웃은 {team|은} 상대 응원석을 향해 먼저 허리를 숙였다.',
    '{name|이} 우승컵을 번쩍 들자 뚜껑이 떨어졌다. 다섯 선수가 함께 받아 냈고, 관중석에서는 두 번째 함성이 터졌다.'),
  ...of('starcatch',
    '{foe}의 별 {star|과} 만난 경기에서 {team|이} 이겼다. {name|은} "가까이에서 보니 정말 잘하더라"며 상대를 먼저 칭찬했다.',
    '경기 전에는 모두가 {star}의 이름을 말했다. 끝난 뒤에 관중석이 외친 이름은 {name}, 바로 그 선수였다. 두 선수는 함께 사진을 찍었다.',
    '{foe}에는 {star|이} 있었지만 마지막에 웃은 것은 {club} 선수들이었다. {name|은} "가까이에서 배운 것이 많다"고 말했다.',
    '{name|이} {foe}의 별 {star} 앞에서 가장 좋은 경기를 했다. 두 선수는 끝난 뒤에 유니폼을 바꾸어 입었다.',
    { t: '{foe}의 별 {star|은} 이날 골을 넣지 못했다. {name|은} "동료들이 함께 막아 준 덕분"이라고 말했다.', vs: ['FW', 'MF'] }),
  ...of('double',
    '{team|이} {league|과} {cup|을} 모두 차지했다. {name|은} "한 손에 하나씩 들면 되니 걱정 없다"고 말했다.',
    '한 시즌에 우승컵 둘을 든 {club}의 장식장에는 빈칸이 모자랐다. 구단은 목수를 불러 한 칸을 더 만들기로 했다.',
    '{age}세 {pos} {name|은} 두 우승의 한가운데에 있었다. 감독은 "이 다섯 명과 함께한 시즌을 오래 기억하겠다"고 말했다.'),
];

// ── N2 의 뒤에 더하는 줄 ──
const HEAD_N2 = [
  ...of('join',
    '{ground} 새 얼굴, {club} {name} 입단',
    '{fans} "{name|을} 기다렸습니다"',
    { t: '{club} 새 별 {name}, {league} 도전 시작', climb: true }),
  ...of('upset',
    '이변! {club|이} {foeLeague} {foe|을} 잡았다',
    '{nick}, {foe|을} 돌려보냈다',
    '작은 구장이 크게 흔들렸다, {club} 승리',
    "'{aka}' {club}, {cup}에서 큰 산을 넘다",
    '{name} "상대 이름은 끝나고 봤어요"',
    '{foe} 감독 "{club|이} 더 잘했다"',
    '{city|이} 뒤집혔다… {foe} 꺾고 다음 라운드로',
    '{cup}의 재미, 이번에는 {club}'),
];
const BODY_N2 = [
  ...of('join',
    '{ground|으로} 가는 버스가 하루 종일 붐볐다. {team|이} {pos} {name|을} 소개하는 날이었기 때문이다. 서포터스 {fans|은} 가장 먼저 와서 자리를 잡았다.'),
  ...of('upset',
    '{team|이} {cup}에서 {foeLeague}의 {foe|을} 이겼다. {name|은} "공은 누구에게나 똑같이 둥글었다"고 말했다.',
    '경기 전에 {club}의 승리를 말한 사람은 많지 않았다. 끝난 뒤에는 모두가 그럴 줄 알았다고 말했다.',
    '{foe} 선수들은 버스에 오르기 전에 {city} 팬들에게 손을 흔들었다. 팬들은 큰 박수로 배웅했다.',
    '{age}세 {pos} {name|은} 마지막 1분까지 뛰었다. 시계가 멈추자 {club} 벤치에서는 물통이 하늘로 날아올랐다.',
    '{city}의 가게들은 텔레비전 소리를 끝까지 키워 두었다. {team|이} 이기는 순간 길 건너에서도 함성이 들렸다.'),
];

// ── N2 와 N3 이 함께 쓰는 줄: 시즌의 상, 컵 준우승 ──
const HEAD_AWARD = [
  ...of('award',
    '{award}의 주인은 {name}, 이번 시즌 {stat}',
    '{name}, {league} {award} 받았다',
    '{club}의 자랑 {name}, {award} 수상',
    '시상식에서 가장 크게 불린 이름, {name}',
    '{award} 든 {name} "팀이 준 상입니다"',
    '{city|이} 함께 받은 상, {name}의 {award}',
    { t: '{award} 든 {name} "골은 정성껏 그리는 것"', award: 'top_scorer' },
    { t: '득점 1위 {name}, {award} 받았다', award: 'top_scorer' },
    { t: '{award|은} {name}! 동료를 가장 많이 웃게 한 선수', award: 'best_assist' },
    { t: '아무도 못 지나갔다, {name} {award}', award: 'best_defender' },
    { t: '{award} 낀 {name} "설거지도 잘합니다"', award: 'best_keeper' },
    { t: '올해 최고의 선수는 {name}, {award} 수상', award: 'best_player' },
    { t: '첫 시즌에 {award}, {name}의 힘찬 출발', award: 'young_player' },
    { t: '골마다 모양이 달랐다, {name} {award}', award: 'best_goal' }),
];
const BODY_AWARD = [
  ...of('award',
    '{name|이} {league|이} 주는 {award|을} 받았다. 이번 시즌 기록은 {stat}. {team|은} 상패를 {city} 팬들에게 가장 먼저 보여 주기로 했다.',
    '{age}세 {pos} {name|은} 상을 받고도 한참 동안 동료들의 이름을 불렀다. 사회자가 시계를 두 번 보았다.',
    '"상보다 다음 경기가 더 기다려집니다." {award|을} 받은 {name}의 말에 시상식장에서 박수가 나왔다.',
    '{club} 선수들은 {name}의 상패를 돌려 가며 한 번씩 들어 보았다. 감독은 "내년에는 하나 더 놓을 자리를 만들자"고 말했다.',
    { t: '{name|이} {league} 득점 1위에게 주는 {award|을} 받았다. 이번 시즌 기록은 {stat}. 상을 붓처럼 휘둘러 시상식장을 웃겼다.', award: 'top_scorer' },
    { t: '"골은 동료들이 그려 준 밑그림 덕분입니다." {award|을} 받은 {age}세 {pos} {name}의 말이다. 팬들은 다음 시즌의 첫 붓질을 기다린다.', award: 'top_scorer' },
    { t: '{award|은} 도움 1위가 받는 상이다. {name|은} "저는 멀리 뛰려고 한 발 물러났을 뿐"이라고 말했다.', award: 'best_assist' },
    { t: '{award|은} 가장 단단한 수비수가 받는 상이다. {name|은} 상패를 등 뒤에 숨기며 "이것도 못 가져갑니다"라고 말했다.', award: 'best_defender' },
    { t: '{award|은} 가장 적게 골을 내준 팀의 골키퍼가 받는 상이다. {name|은} 그 자리에서 장갑을 끼고 손을 흔들었다.', award: 'best_keeper' },
    { t: '{name|이} 이번 시즌 최고의 선수로 뽑혀 {award|을} 받았다. {fans}의 북소리는 시상식장 밖에서도 들렸다.', award: 'best_player' },
    { t: '{league}에서 맞은 첫 시즌이었다. {award|을} 받은 {name|은} "아직 보여 드릴 것이 많다"고 말했다.', award: 'young_player' },
    { t: '감아 차고, 멀리서 차고, 뛰어올라 넣었다. {award|을} 받은 {name|은} 가장 마음에 드는 골로 다음 골을 꼽았다.', award: 'best_goal' }),
];
const HEAD_FINAL = [
  ...of('cupfinal',
    '한 걸음 모자랐지만 박수는 두 배, {club} 준우승',
    '{cup} 결승의 밤, 끝까지 달린 {club}',
    '{name} "내년에 다시 오겠습니다"',
    '{foe|을} 끝까지 따라붙은 {club}, 은빛 메달',
    '{city} 팬들 "잘 싸웠다" {club} 준우승'),
];
const BODY_FINAL = [
  ...of('cupfinal',
    '{team|은} {cup} 결승에서 {foe}에 졌다. 경기가 끝난 뒤에도 {city} 팬들은 자리를 떠나지 않고 박수를 보냈다.',
    '{name|은} 메달을 목에 걸고 상대 선수들과 차례로 손을 잡았다. 그리고 "이 자리에 다시 서겠다"고 말했다.',
    '감독은 라커룸 칠판에 "여기까지 온 다섯 명"이라고 적었다. {club} 선수들은 그 칠판 앞에서 사진을 찍었다.',
    '결승까지 온 길은 짧지 않았다. {age}세 {pos} {name|은} 그 모든 경기의 양말을 버리지 않고 모아 두었다고 한다.'),
];

export const HEADLINES = {
  N0: [
    { t: '{club} 새 회원 {name} 님을 환영합니다' },
    { t: '일요일 아침 6시, 새 얼굴 {name} 첫 경기!' },
    { t: '{nick}에 젊은 피! {pos} {name}({age})' },
    { t: '{name} 님 가입 기념, 경기 뒤 국밥 한 그릇 합시다' },
    { t: '신입 회원 환영 떡 돌립니다. {club} 총무' },
    { t: '우리 동네에 {nation}에서 온 유망주가!', kin: 'abroad' },
    { t: '우리 팀에도 드디어 골 넣을 사람이 왔습니다', roles: ['FW'] },
    { t: '패스 잘하는 청년 {name}, {nick} 합류', roles: ['MF'] },
    { t: '{nick}의 새 살림꾼, 등 번호 {no}번 {name}', roles: ['MF'] },
    { t: '뒷문 걱정 끝! 수비수 {name} 입단', roles: ['DF'] },
    { t: '{dong} 철벽 {name}, 이번 주부터 뜁니다', roles: ['DF'] },
    { t: '드디어 골키퍼 구했습니다! {name} 님 가입', roles: ['GK'] },
    { t: '{nick} 수문장은 이제 {name}입니다', roles: ['GK'] },
    { t: '{name} 님, 올해도 우리와 함께 뜁니다', kind: 'stay' },
    { t: '{nick|은} 그대로! {name} 재등록 완료', kind: 'stay' },
    { t: '{name} 님이 해냈습니다! {who} 싱글벙글', kind: 'special' },
    { t: '{title}, {name} 님이 해냈습니다!', kind: 'special' },
    { t: '오늘의 화제 "{title}", 주인공은 {name} 님', kind: 'special' },
    { t: '{who|과} 한 약속, {name} 님이 지켰습니다', kind: 'special' },
  ],
  N1: [
    { t: '{from}의 골잡이 {name}, {club} 유니폼 입는다', roles: ['FW'] },
    { t: '{city} {nick}, {pos} {name} 영입… 지난 시즌 {stat}' },
    { t: '[우리 동네 스포츠] {name} "{city}에서 한 단계 더"', climb: true },
    { t: '{club} 새 식구 맞이, {name} 등 번호 {no}번' },
    { t: '조기축구에서 권역 리그로, {name}의 도전', climb: true },
    { t: '{city} 축구 팬 주목! 신예 {name} 온다' },
    { t: '{from} 살림꾼 {name}, {city|으로} 무대 옮긴다', roles: ['MF'] },
    { t: '{club}, 중원의 열쇠로 {name} 낙점', roles: ['MF'] },
    { t: '{from} 철벽 {name}, {club|과} 손잡다', roles: ['DF'] },
    { t: '{nick} 수비에 {name} 합류, "쉽게 안 내준다"', roles: ['DF'] },
    { t: '{from} 수문장 {name}, {city} 골문 지킨다', roles: ['GK'] },
    { t: '{club} 새 골키퍼에 {name}… 지난 시즌 {stat}', roles: ['GK'] },
    { t: '{club}, 동네 리그 평정하고 권역 리그로', kind: 'up' },
    { t: '{name|과} 함께 올라간 {nick}, "다음 목표도 우승"', kind: 'up' },
    { t: '{city} 잔치 분위기… {club} 승격, {name} 재계약', kind: 'up' },
    { t: '{name}, {club|과} 한 시즌 더', kind: 'stay' },
    { t: '{nick} 잔류 택한 {name} "끝낼 일이 남았다"', kind: 'stay' },
    { t: '{club} 우승! {league} 정상에 서다', kind: 'champ' },
    { t: '우승컵은 {city|으로}… {nick|이} 해냈다', kind: 'champ' },
    { t: '{pos} {name}, {stat|으로} 우승을 이끌다', kind: 'champ' },
    { t: '{name}, {who} 부탁 들어줬다… {city|이} 들썩', kind: 'special' },
    { t: '[이 주의 사람] {who|과} 한 약속 지킨 {name}', kind: 'special' },
    { t: '"{title}" 주인공은 {nick} {name}', kind: 'special' },
    { t: '{city} 화제의 선수 {name} "약속은 지켜야죠"', kind: 'special' },
  ],
  // 떡케이크 리그부터 (지방 일간지의 스포츠면). {team} 으로 적거나 조사 없이 쓴다
  N2: [
    { t: '{club}, 우승의 꿈 안고 {name} 품었다' },
    { t: '{name} "{club} 팬들 앞에서 뛰고 싶었다"' },
    { t: "'{aka}' {club}, {pos} {name} 영입" },
    { t: '{club}의 선택은 {age}세 {pos} {name}' },
    { t: '{city} 축구 열기 후끈… {name} 입단식 열려' },
    { t: '{from} 돌풍의 주역 {name}, {club} 유니폼 입는다', climb: true },
    { t: '{name}, {league} 첫발… "겁나지 않아요"', climb: true },
    { t: '{from}의 골잡이 {name}, {league} 골문 두드린다', roles: ['FW'] },
    { t: '{club} 공격의 새 얼굴 {name}… 지난 시즌 {stat}', roles: ['FW'] },
    { t: '{club} 중원에 새바람, {from} 살림꾼 {name} 합류', roles: ['MF'] },
    { t: '{club}의 새 지휘자 {name}… 지난 시즌 {stat}', roles: ['MF'] },
    { t: '{from} 철벽 {name}, 이제 {city} 뒷문 지킨다', roles: ['DF'] },
    { t: '{club} 수비에 {name} 합류… 지난 시즌 {stat}', roles: ['DF'] },
    { t: '{from} 수문장 {name}, {club} 골문 지킨다', roles: ['GK'] },
    { t: '{club} 새 골키퍼 {name} "골문은 걱정 마세요"', roles: ['GK'] },
    { t: '{club} 승격! 다음 무대는 {league}', kind: 'up' },
    { t: '{club|과} 함께 올라간 {name} "이제 시작입니다"', kind: 'up' },
    { t: '{city} 잔치 분위기… {club} 승격, {name} 재계약', kind: 'up' },
    { t: '{name}, {club|과} 한 시즌 더', kind: 'stay' },
    { t: '{name} 재계약 "{city}에서 할 일이 남았다"', kind: 'stay' },
    { t: '{club} 팬들 활짝… {name} 남는다', kind: 'stay' },
    { t: '{club} 우승! {league} 정상에 서다', kind: 'champ' },
    { t: '우승컵은 {city|으로}… {club|이} 해냈다', kind: 'champ' },
    { t: '{pos} {name}, {stat|으로} 우승을 이끌다', kind: 'champ' },
    { t: '{name}, {who} 부탁 들어줬다', kind: 'special' },
    { t: '[오늘의 선수] {who|과} 한 약속 지킨 {name}', kind: 'special' },
    { t: '"{title}" 주인공은 {club} {name}', kind: 'special' },
    { t: '관중석 들썩인 {name} "약속은 지켜야죠"', kind: 'special' },
    ...HEAD_N2, ...HEAD_AWARD, ...HEAD_FINAL,
  ],
  N3: [...HEAD_N3, ...HEAD_AWARD, ...HEAD_FINAL],
};
// 큰 제목은 두세 줄로 꺾인다: 한 글자 낱말(골 · 새 · 더 …)이 줄 끝이나 끝줄에 홀로 남지 않게 떨어지지 않는 빈칸으로 잇는다
const tie = (s) => s.replace(/(^| )([골떡등새안첫한]) (?=[가-힣])/g, '$1$2\u00a0').replace(/ ([가-힣][!.?"]?)$/, '\u00a0$1');
for (const list of Object.values(HEADLINES)) for (const h of list) h.t = tie(h.t);

export const BODIES = {
  N0: [
    { t: '{age}살 {pos} {name} 님이 우리 팀에 들어왔습니다. 등 번호는 {no}번입니다. 운동장에서 보시면 인사 나눠 주세요.' },
    { t: '이번 일요일 아침에 첫 경기를 뜁니다. 응원 오시는 분께는 따뜻한 보리차를 드립니다.' },
    { t: '지난 시즌 {rank}위였던 {nick|이} 새 회원을 맞았습니다. 올해는 더 위를 보겠습니다. 구경은 언제나 공짜입니다.' },
    { t: '{nation}에서 축구를 배우러 온 {name} 님입니다. 동네 길이 아직 낯서니 만나면 반갑게 맞아 주세요.', kin: 'abroad' },
    { t: '{dong}에서 공 좀 찬다는 {name} 님, 소문 듣고 모셔 왔습니다. 이번 주부터 바로 뜁니다.', kin: 'home' },
    { t: '{name} 님이 한 시즌 더 함께합니다. 지난 시즌 기록은 {stat}. 올해도 잘 부탁드립니다.', kind: 'stay' },
    { t: '정든 얼굴 그대로 새 시즌을 시작합니다. 첫 경기는 이번 일요일 아침입니다.', kind: 'stay' },
    { t: '{who}의 부탁을 {name} 님이 경기에서 멋지게 들어줬습니다. {who}의 한마디, "{win}" 구경 오신 분들도 고맙습니다.', kind: 'special' },
    { t: '"{win}" {who}의 말입니다. 등 번호 {no}번 {name} 님을 만나면 칭찬 한마디 부탁드립니다.', kind: 'special' },
    { t: '이웃들은 지난 시즌의 {scene|을} 아직도 이야기합니다. {name} 님, 올해도 잘 부탁드립니다.', kind: 'stay' },
  ],
  N1: [
    { t: '{club|이} {from}에서 뛰던 {age}세 {pos} {name|을} 데려왔다. 지난 시즌 기록은 {stat}. 구단은 다음 경기부터 바로 내보낼 계획이다.' },
    { t: '지난 시즌 {rank}위 {club|이} 전력 보강에 나섰다. 새 얼굴 {name|은} {from}에서 {stat|을} 기록했다.' },
    { t: '{name|은} 등 번호 {no}번을 받았다. "{from}에서 배운 대로 뛰겠다"는 말로 각오를 대신했다.' },
    { t: '{from} 운동장에서 새벽마다 공을 차던 {name|이} {league|으로} 올라왔다. {nick} 팬들은 첫 경기를 손꼽아 기다린다.', climb: true },
    { t: '{club|이} 우승과 함께 한 단계 위 무대로 올라간다. {name|은} {stat|으로} 힘을 보탰고 재계약에도 서명했다.', kind: 'up' },
    { t: '승격이 정해진 날, {dong}에는 늦게까지 불이 켜져 있었다. {name|은} "이 팀으로 더 올라가고 싶다"고 했다.', kind: 'up' },
    { t: '{name|이} {club}에 남는다. 지난 시즌 {stat|을} 기록한 {age}세 {pos|은} "아직 할 일이 있다"고 말했다.', kind: 'stay' },
    { t: '{nick|이} {name|과} 재계약했다. 지난 시즌 순위는 {rank}위. 새 시즌의 목표는 우승이다.', kind: 'stay' },
    { t: '{club|이} {league} 우승을 차지했다. {name|은} {stat|으로} 힘을 보탰다. 구단은 다음 시즌에도 우승컵을 지키겠다고 밝혔다.', kind: 'champ' },
    { t: '우승이 정해지자 {dong} 운동장에 꽃가루가 날렸다. {name|은} "응원해 준 이웃들 덕분"이라며 고개를 숙였다.', kind: 'champ' },
    { t: '{nick} 선수들은 운동장을 한 바퀴 돌며 인사했다. {age}세 {pos} {name|은} "내년에도 이 자리에 서겠다"고 말했다.', kind: 'champ' },
    { t: '{who}의 부탁에 {age}세 {pos} {name|이} 경기로 답했다. {who|은} "{win}"라고 말했다. {nick} 팬들은 다음 이야기를 기다린다.', kind: 'special' },
    { t: '이번 주 {city} 운동장의 주인공은 {name}, 바로 그 선수였다. {who}의 부탁을 그대로 해냈기 때문이다. "{win}" 관중석에서는 박수가 이어졌다.', kind: 'special' },
    { t: '{from} 팬들은 {name|을} 보내며 지난 시즌의 {scene|을} 떠올렸다. {name|은} "{city}에서도 끝까지 뛰겠다"고 말했다.' },
    { t: '{nick} 팬들은 지난 시즌의 {scene|을} 가장 오래 이야기한다. {name|은} "위에서도 그렇게 뛰겠다"고 했다.', kind: 'up' },
    { t: '{name|이} {club}에 남는다. 지난 시즌의 {scene|을} 기억하는 팬들이 운동장까지 찾아와 박수를 보냈다.', kind: 'stay' },
    { t: '{club|이} {league} 우승을 차지했다. 팬들은 이번 시즌의 {scene|을} 첫손에 꼽았다. {name|은} "동료들 덕분"이라며 웃었다.', kind: 'champ' },
  ],
  N2: [
    { t: '{team|이} {from}에서 뛰던 {age}세 {pos} {name|을} 데려왔다. 지난 시즌 기록은 {stat}. 다음 경기부터 바로 나선다.' },
    { t: '지난 시즌 {rank}위 {team|은} 우승을 목표로 잡았다. {from}에서 {stat|을} 기록한 {name|이} 그 열쇠다.' },
    { t: '등 번호 {no}번을 받은 {name|은} "{city} 팬들의 함성을 빨리 듣고 싶다"고 말했다. 첫 홈경기 표는 벌써 많이 팔렸다.' },
    { t: '{from}에서 이름을 알린 {name|이} {league|으로} 올라왔다. 상대는 더 빠르고 관중은 더 많다. {name|은} "그래서 더 설렌다"며 웃었다.', climb: true },
    { t: '{team|이} 우승과 함께 {league|으로} 올라간다. {name|은} {stat|으로} 힘을 보탰고 재계약에도 서명했다.', kind: 'up' },
    { t: '승격이 정해진 날, {city} 거리에는 늦게까지 북소리가 울렸다. {name|은} "이 팀으로 더 올라가고 싶다"고 했다.', kind: 'up' },
    { t: '{name|이} {team}에 남는다. 지난 시즌 {stat|을} 기록한 {age}세 {pos|은} "아직 할 일이 있다"고 말했다.', kind: 'stay' },
    { t: '{team|이} {name|과} 재계약했다. 지난 시즌 순위는 {rank}위. 새 시즌의 목표는 우승이다.', kind: 'stay' },
    { t: '{team|이} {league} 우승을 차지했다. {name|은} {stat|으로} 힘을 보탰다. 구단은 다음 시즌에도 우승컵을 지키겠다고 밝혔다.', kind: 'champ' },
    { t: '우승이 정해지자 {city} 하늘에 꽃가루가 날렸다. {name|은} "끝까지 응원해 준 팬들 덕분"이라며 고개를 숙였다.', kind: 'champ' },
    { t: '{club} 선수들은 운동장을 한 바퀴 돌며 인사했다. {age}세 {pos} {name|은} "내년에도 이 자리에 서겠다"고 말했다.', kind: 'champ' },
    { t: '{who}의 부탁에 {age}세 {pos} {name|이} 경기로 답했다. {who|은} "{win}"라고 말했다. {club} 팬들은 다음 이야기를 기다린다.', kind: 'special' },
    { t: '오늘 {city} 운동장의 주인공은 {name}, 바로 그 선수였다. {who}의 부탁을 그대로 해냈기 때문이다. "{win}" 관중석에서는 박수가 이어졌다.', kind: 'special' },
    { t: '{from} 팬들은 {name|을} 보내며 지난 시즌의 {scene|을} 떠올렸다. {name|은} "{city}에서도 끝까지 뛰겠다"고 말했다.' },
    { t: '{club} 팬들은 지난 시즌의 {scene|을} 가장 오래 이야기한다. {name|은} "위에서도 그렇게 뛰겠다"고 했다.', kind: 'up' },
    { t: '{name|이} {team}에 남는다. 지난 시즌의 {scene|을} 기억하는 팬들이 운동장까지 찾아와 박수를 보냈다.', kind: 'stay' },
    { t: '{team|이} {league} 우승을 차지했다. 팬들은 이번 시즌의 {scene|을} 첫손에 꼽았다. {name|은} "동료들 덕분"이라며 웃었다.', kind: 'champ' },
    ...BODY_N2, ...BODY_AWARD, ...BODY_FINAL,
  ],
  N3: [...BODY_N3, ...BODY_AWARD, ...BODY_FINAL],
};

/** 둘째 문단 (T4 와 T5 의 구단: 구장과 서포터스가 있는 구단에만). 저장하지 않는다: 호수를 줄 수로 나눈 나머지가 고른다. 뒤에 더하면 옛 기사의 이 문단이 달라진다 */
export const MORE = {
  ace: ["{club} 팬들은 이제 {name|을} 구단의 별이라고 부른다."],                                  // 별이 없는 케이크 구단: 내가 별이다 (5.4)
  join: ['서포터스 {fans|은} 벌써 {name}의 이름을 적은 깃발을 만들고 있다.', '{ground}에서 열리는 첫 홈경기 표는 하루 만에 절반이 팔렸다.', '{club} 선수들은 훈련장 입구에 두 줄로 서서 새 동료를 박수로 맞았다.'],
  up: ['서포터스 {fans|은} 새 북을 장만하기로 했다.', '{ground}에서는 새 시즌을 앞두고 의자를 하나하나 닦고 있다.'],
  stay: ['서포터스 {fans|은} 구단 사무실 문에 고맙다는 쪽지를 가득 붙였다.', '새 시즌 첫 홈경기는 {ground}에서 열린다.'],
  champ: ['{ground}의 불은 그날 새벽까지 꺼지지 않았다.', '서포터스 {fans|은} 선수들의 이름을 한 명씩 불렀다.'],
  special: ['이 이야기는 {ground} 전광판에 한 번 더 나올 예정이다.', '서포터스 {fans|은} 다음 부탁도 들어줄 것이라고 믿는다.'],
  cupwin: ['우승컵은 {ground} 입구에 놓여 누구나 볼 수 있다.', '다음 날 아침 {city} 시장에는 가게마다 축하 떡이 놓였다.', '우승컵은 구단 사무실 창가에 놓여 누구나 볼 수 있다.', '서포터스 {fans|은} 돌아오는 버스에서도 북을 놓지 않았다.'],
  starcatch: ['두 팀의 다음 만남을 벌써 달력에 적은 팬들이 많다.', '서포터스 {fans|은} 상대 선수에게도 박수를 보냈다.'],
  upset: ['{ground}의 불은 관중이 모두 돌아간 뒤에도 한참 켜져 있었다.', '서포터스 {fans|은} 다음 상대가 누구든 반갑다고 말했다.'],
  cupfinal: ['서포터스 {fans|은} 돌아오는 길에도 선수들의 이름을 불렀다.', '구단은 다음 시즌 첫 홈경기를 {ground}에서 웃으며 시작하겠다고 밝혔다.'],
  double: ['우승컵 둘은 {ground} 입구에 나란히 놓인다.', '{city} 거리에는 우승을 축하하는 현수막 두 장이 나란히 걸렸다.', '서포터스 {fans|은} 북을 두 개로 늘리기로 했다.'],
  award: ['서포터스 {fans|은} 상패 모양의 깃발을 새로 만들었다.', '{ground} 매점에서는 축하 과자를 팔기 시작했다.'],
};

/** 기사 옆에 붙는 작은 글 (지어낸 동네 이야기. 실제 상호 없음). {id} 는 wordplay.js 의 리그 · 구단 · 별의 이름이다. 저장된 기사가 차례 번호로 가리키므로 뒤에 더하기만 한다 */
export const SIDES = {
  N0: ['배드민턴 함께 치실 분', '자전거 고쳐 드립니다', '분리수거는 목요일', '강아지 산책 모임 모집', '텃밭 상추 나눠 가요', '줄넘기 교실 새 학기',
    '{en_manchester} 함께 보실 분', '{snapshot} 사진 교환해요', '{es_barcelona} 셀카 대회 열려', '{en_liverpool} 목도리 뜨기 모임', '{skypoint} 따라 하기 대회', '{fr_paris} 단체 주문 받아요'],
  N1: ['이번 주 날씨: 맑고 바람 조금', '도서관 이야기 교실 열려', '새벽 시장 수박 풍년', '하천 산책길 새로 단장', '어린이 연날리기 대회', '골목 화분 가꾸기 모집',
    '{en_manchester} 짜릿한 역전승', '{snapshot}, 이번 주도 두 골', '{kr1_pohang|이} {kr_l1} 선두', '{armfold|은} 오늘도 바쁘다', '{es_madrid|과} {es_barcelona} 비겨', '{skypoint}, 하늘 보며 한 골'],
  N2: ['서포터스 북 치기 교실 열려', '홈경기 날 버스 늘린다', '운동장 앞 어묵 가게 줄 길어', '어린이 축구 교실 새 학기', '시민 운동장 잔디 손질 끝나', '유소년 선수 모집합니다',
    '{en_london}, 한 골 차로 웃다', '{snapshot}, 사진 찍다 지각', '{kr_l1} 개막 한 달 앞으로', '{armfold|이} 웃었다? 화제의 사진', '{es_barcelona} 새 유니폼 공개', '{skypoint}, 구름 보며 두 골'],
  N3: ['{kr_cup} 대진 발표, 새벽부터 줄', '{dashcannon} 슛에 골대가 휘청', '{kr1_daejeon} 매점 빵 매진', '{kr1_ulsan} 팬들, 또 울다가 웃다', '{smilesave}, 웃으며 막은 하루', '{kr1_seoul}, 이기고도 시무룩',
    '{stroll}, 오늘도 끝까지 뛰었다', '{best_player} 후보 곧 발표', '국가대표 명단, 다음 달 공개', '{ringkiss}, 서두르지 않고 한 골', '{kr1_jeju} 세리머니가 3분', '{en_manchester} 이틀 쉬고 또 승리'],
};
/** 아무 날에나 맞지 않는 소식 { 틀: { 번호: 'open' 시즌을 여는 기사에만 | 'run' 시즌이 가는 동안에만 } } */
export const SIDE_WHEN = { N1: { 8: 'run' }, N2: { 8: 'open' }, N3: { 0: 'open', 7: 'run' } };

/** 지난 시즌 기록 한 줄. {m} 경기 수 */
export const STATS = {
  FW: '{m}경기 {n}골', MF: '{m}경기 도움 {n}개', DF: '{m}경기 공 뺏기 {n}번', GK: '{m}경기 선방 {n}번', none: '{m}경기 출전',
};
/** 기억에 남는 장면 (career/book.js 의 SCENES) → 기사 속의 말 */
export const SCENE = { last: '마지막 공격 골 {n}개', line: '골라인 수비 {n}번', lone: '1대1 선방 {n}번', re: '리바운드 골 {n}개', both: '2관왕', cup: '골이야컵 우승', title: '리그 우승', award: '{award} 수상' };
/** 1면의 숫자 칸: 경기 수 뒤에 0 이 아닌 것 둘까지 */
export const TALLY = { m: '{n}경기', g: '{n}골', a: '도움 {n}개', st: '공 뺏기 {n}번', sv: '선방 {n}번', none: '출전' };
/** 컵의 날 아침의 한 줄 넷 (news.js 의 lineOf) */
export const EVE = ['오늘 골이야컵, {foe} 감독 \'우리는 도전자다\'', '{us}, 오늘은 컵의 날', '{us|과} {foe}, 단판으로 만난다', '골이야컵 표를 사려는 줄이 길어졌다'];

export const POS = { FW: '공격수', MF: '미드필더', DF: '수비수', GK: '골키퍼' };

// 조사 짝 [받침 있음, 없음, ㄹ 받침을 없는 것으로 읽는가]
export const JOSA = { 을: ['을', '를'], 이: ['이', '가'], 은: ['은', '는'], 과: ['과', '와'], 으로: ['으로', '로', true] };

/** 로마자 이름 뒤에 붙이는 말. 조사는 여기에 붙는다 (King 선수를) */
export const CALL = '선수';
