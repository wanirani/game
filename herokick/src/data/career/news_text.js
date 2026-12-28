// src/data/career/news_text.js — 기사 틀 (CAREER_SPEC 6.8). 담당 career. N0 아파트 게시판 전단(동네), N1 지역 주간지(권역), N2 지방 일간지(떡케이크부터).
//# allFunctionsCalledOnLoad
// 자리: {name} {club} {city} {nick} {dong} {pos} {age} {nation} {league} {from} {stat} {no} {wage} {rank} {m}
//   {aka} 구단의 별칭: 이름이 한 덩이인 구단(leagues_later.js)에만 있다. 그런 구단의 {nick} 은 짧은 이름이고 {dong} 은 도시다
//   {team} 구단의 이름 뒤에 '구단' 을 붙인 것. 이름이 이미 선수단 · 비빔단 · FC 로 끝나면 이름 그대로다 (leagues.js 의 teamName)
//   {scene} 그 시즌의 장면 하나 ('1대1 선방 3번'). 장면이 있던 시즌에만 뽑힌다
//   스페셜 미션(kind special)에만: {who} 부탁한 사람 {title} 그 미션의 제목 {win} 그 사람의 한마디
// 조사는 {name|을} 처럼 적는다. news.js 가 받침을 보고 을/를 · 이/가 · 은/는 · 과/와 · 으로/로 를 고른다.
// 칸: t 글 · roles 이 포지션만 · kin 'home'(한국 선수만) 'abroad'(다른 나라 선수만) · kind 쓰는 때(없으면 join: 새 구단에 들어감)
//   climb: 아랫단계에서 올라온 이적에만
//   kind: join 가입 · 이적 / up 승격 · 재계약 / stay 잔류 / champ 더 오를 곳이 없는 리그의 우승 / special 스페셜 미션을 해냈다

import { WP_PAPERS } from './wordplay.js';

export const PAPERS = {
  N0: ['{dong} 주민 게시판', '{dong} 알림판'],
  N1: ['{city} 주간 소식', '우리 고장 신문'],
  N2: WP_PAPERS.N2,
};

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
  // 떡케이크 리그부터 (지방 일간지의 스포츠면). 구단의 이름이 말장난이라 {team} 으로 적거나 조사 없이 쓴다. {aka} 는 구단의 별칭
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
  ],
};
// 큰 글씨의 제목은 두세 줄로 꺾인다. 뒷말을 꾸미는 한 글자 낱말(골 · 새 · 첫 · 한 …)이 줄 끝에, 한 글자 끝말(더)이 끝줄에 홀로 남지 않게 떨어지지 않는 빈칸으로 잇는다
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
  ],
};

/** 기사 옆에 붙는 작은 글 (지어낸 동네 이야기. 실제 상호 없음). {id} 는 wordplay.js 의 리그 · 구단 · 별의 이름이다. 저장된 기사가 차례 번호로 가리키므로 뒤에 더하기만 한다 */
export const SIDES = {
  N0: ['배드민턴 함께 치실 분', '자전거 고쳐 드립니다', '분리수거는 목요일', '강아지 산책 모임 모집', '텃밭 상추 나눠 가요', '줄넘기 교실 새 학기',
    '{en_manchester} 함께 보실 분', '{snapshot} 사진 교환해요', '{es_barcelona} 셀카 대회 열려', '{en_liverpool} 목도리 뜨기 모임', '{skypoint} 따라 하기 대회', '{fr_paris} 단체 주문 받아요'],
  N1: ['이번 주 날씨: 맑고 바람 조금', '도서관 이야기 교실 열려', '새벽 시장 수박 풍년', '하천 산책길 새로 단장', '어린이 연날리기 대회', '골목 화분 가꾸기 모집',
    '{en_manchester} 짜릿한 역전승', '{snapshot}, 이번 주도 두 골', '{kr1_pohang|이} {kr_l1} 선두', '{armfold|은} 오늘도 바쁘다', '{es_madrid|과} {es_barcelona} 비겨', '{skypoint}, 하늘 보며 한 골'],
  N2: ['서포터스 북 치기 교실 열려', '홈경기 날 버스 늘린다', '운동장 앞 어묵 가게 줄 길어', '어린이 축구 교실 새 학기', '시민 운동장 잔디 손질 끝나', '유소년 선수 모집합니다',
    '{en_london}, 한 골 차로 웃다', '{snapshot}, 사진 찍다 지각', '{kr_l1} 개막 한 달 앞으로', '{armfold|이} 웃었다? 화제의 사진', '{es_barcelona} 새 유니폼 공개', '{skypoint}, 구름 보며 두 골'],
};

/** 지난 시즌 기록 한 줄. {m} 경기 수 */
export const STATS = {
  FW: '{m}경기 {n}골', MF: '{m}경기 도움 {n}개', DF: '{m}경기 공 뺏기 {n}번', GK: '{m}경기 선방 {n}번', none: '{m}경기 출전',
};
/** 기억에 남는 장면 (career/book.js 의 SCENES) → 기사 속의 말 */
export const SCENE = { last: '마지막 공격 골 {n}개', line: '골라인 수비 {n}번', lone: '1대1 선방 {n}번', re: '리바운드 골 {n}개' };

export const POS = { FW: '공격수', MF: '미드필더', DF: '수비수', GK: '골키퍼' };

// 조사 짝 [받침 있음, 없음, ㄹ 받침을 없는 것으로 읽는가]
export const JOSA = { 을: ['을', '를'], 이: ['이', '가'], 은: ['은', '는'], 과: ['과', '와'], 으로: ['으로', '로', true] };

/** 로마자 이름 뒤에 붙이는 말. 조사는 여기에 붙는다 (King 선수를) */
export const CALL = '선수';
