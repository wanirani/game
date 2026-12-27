// src/data/career/wordplay.js — 말장난 이름의 표: 리그 · 구단 · 별 같은 선수 · 대회 · 상 · 신문 · 상표. 담당 career. 순수 자료 (아무것도 들이지 않는다).
//# allFunctionsCalledOnLoad
// 이름을 바꾸려면 이 파일만 고친다. 고친 뒤에는 tools/career/wordplay_check.mjs 를 돌린다 (진짜 이름과 겹침 · 길이 · 글꼴 · 색 · 맞수).
// 무엇을 떠올리게 하는 이름인지는 여기에 적지 않는다 (진짜 이름의 평문은 저장소에 넣지 않는다. build_avoid.mjs 와 같은 규칙).
// 동네 조기축구(kr_l6)와 생활축구 권역 리그(kr_l5)는 leagues.js 의 이름 그대로다.
//
//   trick  말장난의 갈래. 화면에는 쓰지 않고 검사가 한 갈래로 쏠리지 않았는지 본다
//          food 먹을거리 · talk 입말 한마디 · word 다른 낱말로 바꿔치기 · dial 사투리 · mime 흉내말 · ball 축구말 · ab 로마자나 외국말로 읽기 · mix 두 낱말 겹치기

const by = (list) => new Map(list.map((x) => [x.id, x]));

// ── 리그 14 ───────────────────────────────────────────────────────────────────
//   place  무대를 알려 주는 평이한 말. 이름만으로 어느 단계인지 모르는 화면에서 곁에 적는다

const l = (id, name, short, place, trick) => ({ id, name, short, place, trick });

export const WP_LEAGUES = [
  l('kr_l4', '떡케이크 리그', '떡케이크', '한국 실업 리그', 'food'),
  l('kr_l3', '핫케이크 리그', '핫케이크', '한국 3부', 'food'),
  l('kr_l2', '컵케이크 리그', '컵케이크', '한국 2부', 'food'),
  l('kr_l1', '케이크 리그', '케이크', '한국 1부', 'food'),
  l('jp_l1', '제비 리그', '제비 리그', '일본 1부', 'word'),
  l('us_l1', '매일차 리그', '매일차', '북미 1부', 'ball'),
  l('sa_l1', '사우나 프로리그', '사우나 리그', '사우디 1부', 'word'),
  l('nl_l1', '에헤라디야 리그', '에헤라디야', '네덜란드 1부', 'mime'),
  l('pt_l1', '뽀르르갈 리가', '뽀르르갈', '포르투갈 1부', 'mime'),
  l('fr_l1', '리그빵', '리그빵', '프랑스 1부', 'food'),
  l('it_l1', '쎄리래이', '쎄리래이', '이탈리아 1부', 'dial'),
  l('de_l1', '번데기리가', '번데기리가', '독일 1부', 'food'),
  l('es_l1', '난리가', '난리가', '스페인 1부', 'word'),
  l('en_l1', '빨리미어 리그', '빨리미어', '잉글랜드 1부', 'ball'),
];

// ── 구단 120 ──────────────────────────────────────────────────────────────────
//   name   점수판의 이름. 띄어쓰기까지 10자 이하     short  순위표 · 좁은 칸, 6자 이하     code  세 글자
//   nick   기사에서 달리 부르는 말                  town   기사의 {city} 자리. 땅 이름일 뿐 구단의 이름이 아니다
//   colors [윗옷, 둘째 색]    pattern 0 민무늬 · 1 세로 줄 · 2 가로 줄 · 3 어깨띠    crest  look_paint.js 의 모양 0 … 5 와 무늬. 무늬는 한 리그 안에서 겹치지 않는다
//   base   리그 안의 기본 세기 0 … 1               rival  맞수 (서로 가리킨다)
// colors · pattern · crest · base · rival 은 leagues.js 의 구단과 뜻이 같다. dong 은 없다 (아래 두 리그의 전단에만 쓴다).

const c = (id, name, short, code, nick, town, c1, c2, pattern, shape, icon, base, rival, trick) => ({
  id, league: id.split('_')[0].replace(/^kr(\d)$/, 'kr_l$1').replace(/^([a-z]{2})$/, '$1_l1'),
  name, short, code, nick, town, colors: [c1, c2], pattern, crest: { shape, icon }, base, rival, trick,
});

export const WP_CLUBS = [
  // 잉글랜드
  c('en_manchester', '맹체스터 유나이팅', '맹유', 'MYT', '맹공 군단', '맹체스터', '#C4281C', '#F3E3C3', 3, 2, 'bolt', 0.8, 'en_liverpool', 'mix'),
  c('en_bristol', '맹체스터 시루떡', '맹시루', 'TTK', '하늘빛 떡집', '맹체스터', '#7FB8DC', '#4A2F27', 2, 3, 'steam', 1, 'en_newcastle', 'food'),
  c('en_liverpool', '비버네 풀장', '비버네', 'BVP', '비버 목수들', '머지 강변', '#B3262E', '#BFE6DC', 0, 4, 'wave', 0.96, 'en_manchester', 'word'),
  c('en_london', '아슬아슬날', '아슬아슬', 'ASL', '외줄 타기 명수', '북런던', '#E0403A', '#1F2A52', 3, 5, 'bridge', 0.98, 'en_birmingham', 'mime'),
  c('en_brighton', '얼씨구 첼씨구', '첼씨구', 'CSG', '어깨춤 군단', '서런던', '#2B4FC0', '#FFC94A', 2, 3, 'camellia', 0.86, 'en_leeds', 'talk'),
  c('en_birmingham', '토끼넘 핫스팟', '토끼넘', 'TKN', '깡충깡충단', '북런던', '#F2F4F8', '#3A3F8F', 2, 0, 'hill', 0.7, 'en_london', 'word'),
  c('en_newcastle', '뉴칼슘', '뉴칼슘', 'CAL', '통뼈 장사들', '타인 강변', '#2B2F36', '#F4F1E6', 2, 1, 'shield', 0.66, 'en_bristol', 'word'),
  c('en_leeds', '치즈시절', '치즈시절', 'CHZ', '쭉쭉 늘어나는 팀', '요크셔', '#F6D24A', '#2F4E9E', 0, 2, 'sun', 0.42, 'en_brighton', 'food'),

  // 스페인
  c('es_madrid', '진짜루 마들렌', '마들렌', 'MDL', '하얀 제과점', '마드리드 북쪽', '#FBF6E9', '#A87524', 0, 5, 'sun', 1, 'es_barcelona', 'food'),
  c('es_barcelona', '바로셀카나', '바로셀카', 'SLK', '셀카 명당', '카탈루냐', '#7A1F4B', '#5B8DEB', 3, 2, 'wave', 0.98, 'es_madrid', 'mix'),
  c('es_malaga', '아들래미코 마들렌', '아들래미', 'ADL', '든든한 아들들', '마드리드 동쪽', '#D6403A', '#FFE9D6', 2, 1, 'shield', 0.84, 'es_valencia', 'word'),
  c('es_bilbao', '불러바오', '불러바오', 'BLB', '떼창 부대', '바스크', '#C2352F', '#23262D', 0, 3, 'wind', 0.68, 'es_donostia', 'talk'),
  c('es_donostia', '레알 소시지다', '소시지다', 'POP', '뽀드득 군단', '바스크 해변', '#2F6DB5', '#F6D9C4', 2, 0, 'pan', 0.6, 'es_bilbao', 'food'),
  c('es_sevilla', '세뱃돈이야', '세뱃돈이야', 'SBY', '세배 올리는 팀', '안달루시아', '#FFFFFF', '#C0392B', 3, 2, 'sunrise', 0.54, 'es_vigo', 'word'),
  c('es_valencia', '빨래했시야', '빨래했시야', 'BRS', '뽀송뽀송단', '오렌지 해안', '#F7F7F2', '#D9641E', 0, 4, 'drop', 0.5, 'es_malaga', 'word'),
  c('es_vigo', '설탕 빼고', '설탕빼고', 'NSG', '담백한 팀', '갈리시아', '#9CD0EE', '#5B3A29', 0, 3, 'steam', 0.4, 'es_sevilla', 'talk'),

  // 독일
  c('de_munchen', '봐요 얼른 뭔데', '봐요얼른', 'BWE', '궁금증 대장', '이자르 강변', '#BF2A3A', '#CFE3F5', 0, 3, 'hill', 1, 'de_dortmund', 'mix'),
  c('de_dortmund', '도토리묵트', '도토리묵', 'DTR', '노란 도토리들', '루르', '#FFD43B', '#5A3A1E', 0, 5, 'tree', 0.84, 'de_munchen', 'food'),
  c('de_koln', '레벨업쿠젠', '레벨업', 'LVU', '경험치 사냥꾼', '라인 강변', '#2A2D34', '#F0483E', 3, 2, 'bolt', 0.82, 'de_frankfurt', 'word'),
  c('de_leipzig', '라이프취침', '취침', 'ZZZ', '잠꾸러기들', '작센', '#E6ECF7', '#3A3F8A', 0, 2, 'wind', 0.72, 'de_berlin', 'word'),
  c('de_stuttgart', '슛도가르쳐', '슛도가르쳐', 'SHU', '슛 과외 선생', '네카 강변', '#FFFFFF', '#B23A48', 3, 4, 'sunrise', 0.68, 'de_hamburg', 'ball'),
  c('de_frankfurt', '프랑크푸드트럭', '푸드트럭', 'FTR', '달리는 맛집', '마인 강변', '#33373F', '#E9B44C', 0, 5, 'steam', 0.64, 'de_koln', 'food'),
  c('de_berlin', '어니언 베이글', '베이글', 'ONB', '양파 군단', '동베를린', '#E7D3A8', '#A8324A', 0, 1, 'pan', 0.46, 'de_leipzig', 'food'),
  c('de_hamburg', '함부르지마', '함부르지마', 'HBJ', '콧대 높은 항구', '엘베 항구', '#F4F7FA', '#1F5FA8', 0, 0, 'boat', 0.44, 'de_stuttgart', 'talk'),

  // 이탈리아
  c('it_milano', '에어컨 밀림', '에어컨', 'AIR', '시원한 바람', '밀라노 서쪽', '#C8352B', '#2C2F36', 3, 4, 'wind', 0.88, 'it_genova', 'ab'),
  c('it_genova', '인터넷 밀림', '인터넷', 'NET', '초고속 군단', '롬바르디아', '#2554C7', '#101820', 2, 2, 'bolt', 1, 'it_milano', 'ab'),
  c('it_torino', '주번투스', '주번투스', 'JBT', '칠판 당번들', '피에몬테', '#F5F5F0', '#22382E', 2, 0, 'sunrise', 0.86, 'it_firenze', 'word'),
  c('it_napoli', '나폴짝', '나폴짝', 'NPJ', '폴짝 부대', '베수비오', '#3FA7DC', '#FFF3B0', 0, 2, 'wave', 0.92, 'it_roma', 'mime'),
  c('it_roma', '설마로마', '설마로마', 'SMR', '설마 군단', '테베레 강변', '#8E2A2A', '#F0A830', 3, 3, 'crown', 0.78, 'it_napoli', 'talk'),
  c('it_verona', '아탈났다', '아탈났다', 'OOP', '말썽꾸러기들', '베르가모', '#3C4C8C', '#9BD1F5', 0, 4, 'steam', 0.7, 'it_bologna', 'talk'),
  c('it_bologna', '뭘로보냐', '뭘로보냐', 'MRB', '자존심 대장', '에밀리아', '#27406E', '#EE6A3C', 0, 0, 'rooster', 0.6, 'it_verona', 'talk'),
  c('it_firenze', '비오면티나', '비오면티나', 'RNY', '우산 없는 팀', '피렌체', '#6B3FA0', '#BEE3F2', 0, 5, 'drop', 0.48, 'it_torino', 'talk'),

  // 프랑스
  c('fr_paris', '파리 생크림빵', '생크림빵', 'CRM', '달콤한 크림단', '파리', '#26345F', '#FFE7C9', 0, 5, 'steam', 1, 'fr_marseille', 'food'),
  c('fr_marseille', '마시세유', '마시세유', 'MSY', '인심 좋은 항구', '프로방스', '#EAF6FB', '#2B8FC4', 0, 3, 'drop', 0.84, 'fr_paris', 'dial'),
  c('fr_lyon', '올냥피크 야옹', '야옹', 'MEW', '살금살금단', '론 강변', '#F7F3EE', '#3F4FA8', 0, 2, 'hill', 0.72, 'fr_strasbourg', 'mime'),
  c('fr_strasbourg', '스트레스 풀어', '풀어풀어', 'AHH', '속 시원한 팀', '알자스', '#79D2BE', '#1F4B57', 0, 5, 'tree', 0.7, 'fr_lyon', 'talk'),
  c('fr_lille', '릴리리야', '릴리리야', 'LRY', '피리 부는 팀', '플랑드르', '#D24141', '#1E2A4A', 3, 0, 'wind', 0.68, 'fr_bordeaux', 'mime'),
  c('fr_bordeaux', '뭐라꼬', '뭐라꼬', 'WHT', '큰소리 대장', '몬테카를로', '#FFFFFF', '#D0342C', 2, 5, 'bolt', 0.78, 'fr_lille', 'dial'),
  c('fr_nice', '어찌나 나이스', '나이스', 'EJN', '엄지 척 부대', '코트다쥐르', '#2A2D34', '#E0574F', 2, 1, 'sun', 0.52, 'fr_nantes', 'ab'),
  c('fr_nantes', '낭만트', '낭만트', 'RMC', '강변의 시인들', '루아르 강변', '#F3D35C', '#355E73', 0, 3, 'boat', 0.4, 'fr_nice', 'mix'),

  // 포르투갈
  c('pt_lisboa', '배고피카', '배고피카', 'HGR', '배고픈 군단', '리스본 서쪽', '#CF2E2E', '#FFF0D0', 0, 1, 'pan', 0.96, 'pt_coimbra', 'talk'),
  c('pt_coimbra', '숲으로팅', '숲으로팅', 'SUP', '숲속 친구들', '리스본 북쪽', '#1F8A5B', '#F5F0C8', 0, 4, 'tree', 0.98, 'pt_lisboa', 'mix'),
  c('pt_porto', '포도르투', '포도르투', 'PDR', '포도밭 일꾼들', '도루 강변', '#4B3FA0', '#DCE9FA', 2, 3, 'drop', 1, 'pt_faro', 'food'),
  c('pt_braga', '부릉가', '부릉가', 'VRM', '부릉부릉단', '미뉴', '#D9482B', '#2F3A46', 0, 2, 'wind', 0.74, 'pt_guimaraes', 'mime'),
  c('pt_guimaraes', '기마전이스', '기마전이스', 'GMJ', '운동회의 별', '옛 성벽 마을', '#F4F4F2', '#3B3E46', 3, 0, 'shield', 0.6, 'pt_braga', 'word'),
  c('pt_faro', '패스돌릴', '패스돌릴', 'PDL', '패스 돌림판', '대서양 해변', '#FFD95A', '#2B5AA5', 2, 5, 'sun', 0.42, 'pt_porto', 'ball'),
  c('pt_funchal', '다시온날', '다시온날', 'DSO', '돌아온 섬 소년들', '마데이라', '#2F3037', '#E9DFC8', 3, 3, 'boat', 0.34, 'pt_aveiro', 'talk'),
  c('pt_aveiro', '알록달록카', '알록달록카', 'RBW', '무지개 차고', '아베이루', '#17A398', '#FFE45C', 2, 2, 'sunrise', 0.4, 'pt_funchal', 'mime'),

  // 네덜란드
  c('nl_amsterdam', '아약속', '아약속', 'YSK', '약속 지키는 팀', '암스테르담', '#FFFFFF', '#D23B55', 2, 1, 'bridge', 0.92, 'nl_rotterdam', 'talk'),
  c('nl_rotterdam', '페인트노르트', '페인트', 'PNT', '속임수 화가들', '로테르담', '#C9302C', '#F2D6C9', 0, 5, 'drop', 0.88, 'nl_amsterdam', 'ball'),
  c('nl_eindhoven', '에잇또한번', '에잇또한번', 'AGN', '오뚝이 군단', '브라반트', '#F06A4D', '#24304F', 3, 2, 'sunrise', 1, 'nl_enschede', 'talk'),
  c('nl_thehague', '회오리베인', '회오리베인', 'HRC', '회오리 부대', '프리슬란트', '#2F62B5', '#E9F0FA', 2, 4, 'wind', 0.62, 'nl_groningen', 'word'),
  c('nl_alkmaar', '알까지마', '알까지마', 'LEG', '빈틈없는 다리', '치즈 시장', '#7C1F2B', '#F4D9B0', 0, 3, 'bolt', 0.7, 'nl_utrecht', 'ball'),
  c('nl_enschede', '툭친대', '툭친대', 'TCD', '톡톡 패스꾼들', '동쪽 국경', '#E43A3A', '#2A2A2E', 0, 4, 'wave', 0.66, 'nl_eindhoven', 'ball'),
  c('nl_utrecht', '웨이트레이닝', '웨이트', 'WTR', '근육 교실', '돔 탑 아래', '#F5F5F5', '#B02A37', 0, 0, 'shield', 0.56, 'nl_alkmaar', 'word'),
  c('nl_groningen', '흐린모닝', '흐린모닝', 'FOG', '아침 안개', '북쪽 들판', '#3E8E5A', '#E3E7EA', 2, 3, 'sun', 0.46, 'nl_thehague', 'word'),

  // 사우디아라비아
  c('sa_riyadh_a', '알힐링', '알힐링', 'HEA', '느긋한 온천', '리야드 서쪽', '#3A7BD5', '#F3F8FF', 0, 3, 'steam', 1, 'sa_riyadh_b', 'word'),
  c('sa_riyadh_b', '알낳으러', '알낳으러', 'EGG', '부지런한 둥지', '리야드 동쪽', '#FFCF40', '#3F3A8C', 0, 1, 'sun', 0.96, 'sa_riyadh_a', 'talk'),
  c('sa_jeddah', '알이튼튼하드', '알튼튼', 'HRD', '단단한 껍데기', '홍해 항구', '#26282E', '#F5C542', 3, 2, 'shield', 0.88, 'sa_taif', 'mix'),
  c('sa_taif', '알아맞히리', '알아맞히리', 'QIZ', '퀴즈 왕들', '홍해 언덕', '#0F6B4F', '#D9F2C4', 0, 0, 'bolt', 0.9, 'sa_jeddah', 'talk'),
  c('sa_abha', '알쌈밥', '알쌈밥', 'SBP', '한 쌈 부대', '리야드 북쪽', '#F6F8F1', '#4B7A3A', 0, 3, 'pan', 0.48, 'sa_buraidah', 'food'),
  c('sa_dammam', '알에티켓', '알에티켓', 'ETQ', '예의 바른 팀', '담맘', '#2E9E6B', '#FFF4E8', 0, 5, 'camellia', 0.5, 'sa_hail', 'word'),
  c('sa_hail', '알 까드릴게요', '까드릴게요', 'PEL', '삶은 달걀단', '걸프 해변', '#D94B34', '#FFE3A3', 0, 4, 'drop', 0.74, 'sa_dammam', 'dial'),
  c('sa_buraidah', '알뜰타운', '알뜰타운', 'THR', '알뜰한 살림꾼', '대추야자 마을', '#38507A', '#FFD98A', 0, 1, 'hill', 0.4, 'sa_abha', 'word'),

  // 북미
  c('us_losangeles', '에헤이 FC', '에헤이', 'EHY', '에헤이 삼촌들', '로스앤젤레스 도심', '#1F2126', '#D9B66B', 2, 4, 'sunrise', 0.96, 'us_dallas', 'talk'),
  c('us_dallas', '엘에이 갈비', '엘에이갈비', 'GLB', '숯불 부대', '로스앤젤레스 남쪽', '#F7F4EA', '#7A3B1E', 0, 5, 'steam', 0.7, 'us_losangeles', 'food'),
  c('us_miami', '인터뷰 마이크', '마이크', 'MIC', '마이크 앞의 별', '플로리다 해변', '#F7A8C4', '#3B2C4A', 0, 3, 'camellia', 1, 'us_newyork', 'word'),
  c('us_seattle', '쉿애들 재운더스', '재운더스', 'LUL', '자장가 합창단', '서북부 해안', '#4C9F38', '#1F3A5F', 3, 0, 'wind', 0.76, 'us_atlanta', 'mix'),
  c('us_newyork', '목욕시티', '목욕시티', 'BTH', '뽀득뽀득단', '허드슨 강변', '#7CC4E8', '#23365E', 0, 5, 'drop', 0.74, 'us_miami', 'word'),
  c('us_atlanta', '애태운다', '애태운다', 'ATW', '밀고 당기기 고수', '복숭아 마을', '#8A1538', '#F0C36D', 2, 2, 'sun', 0.6, 'us_seattle', 'talk'),
  c('us_chicago', '시키고파요', '시키고파요', 'ODR', '번개 배달부', '호숫가', '#D8343A', '#F6E7B4', 0, 1, 'bolt', 0.52, 'us_toronto', 'talk'),
  c('us_toronto', '토론또해', '토론또해', 'TTH', '토론 대장들', '단풍 호수', '#B3202C', '#D5DAE0', 0, 0, 'wave', 0.44, 'us_chicago', 'talk'),

  // 일본
  c('jp_sapporo', '우르르와', '우르르와', 'URW', '우르르 응원단', '사이타마', '#D22D2D', '#2B2B30', 0, 3, 'shield', 0.86, 'jp_sendai', 'mime'),
  c('jp_sendai', '가지마 안들려', '가지마', 'GJM', '딴청 피우는 팀', '이바라키', '#8F1D35', '#C7D3E8', 0, 0, 'hill', 1, 'jp_sapporo', 'talk'),
  c('jp_fukuoka', '과자사기', '과자사기', 'YUM', '과자 상자', '가나가와', '#5FB9E6', '#1E1F24', 2, 2, 'steam', 0.8, 'jp_tokyo', 'food'),
  c('jp_kobe', '비싼 고백', '비싼고백', 'LVE', '꽃다발 부대', '항구 언덕', '#9B1B3B', '#F5D7DE', 0, 3, 'crown', 0.94, 'jp_osaka', 'word'),
  c('jp_yokohama', '요하마 몇마리노', '요하마', 'HPO', '하마 떼', '항구 다리', '#1F5FBF', '#F7E9D2', 0, 4, 'boat', 0.7, 'jp_nagoya', 'dial'),
  c('jp_osaka', '감바스 살까', '감바스', 'GBS', '새우 장수들', '나니와', '#1D3C8C', '#FF9B6A', 3, 5, 'pan', 0.72, 'jp_kobe', 'dial'),
  c('jp_tokyo', 'FC 됐고', '됐고', 'NVM', '쿨한 도시 팀', '스미다 강변', '#2D4FA8', '#F78A6E', 2, 2, 'bolt', 0.6, 'jp_fukuoka', 'talk'),
  c('jp_nagoya', '나고양이', '나고양이', 'NYA', '말랑 발바닥', '기소 강변', '#F08A24', '#5A2A1B', 0, 1, 'camellia', 0.46, 'jp_yokohama', 'talk'),

  // 한국 1부
  c('kr1_seoul', 'FC 서운해', '서운해', 'SUH', '토라진 한강', '서울', '#C0242F', '#22242A', 3, 1, 'drop', 0.84, 'kr1_suwon', 'word'),
  c('kr1_ulsan', '울다웃산', '울다웃산', 'UDU', '웃음보 군단', '울산', '#2F5FC4', '#F7E38B', 0, 3, 'sunrise', 0.92, 'kr1_pohang', 'mix'),
  c('kr1_pohang', '포옹 훔치러', '포옹', 'HUG', '따뜻한 두 팔', '포항', '#E0452F', '#30333A', 1, 0, 'camellia', 0.8, 'kr1_ulsan', 'word'),
  c('kr1_jeonju', '전부 모였스', '전부모였스', 'ALL', '총출동 군단', '전주', '#2F8F4E', '#E6F08A', 2, 2, 'sun', 1, 'kr1_daejeon', 'talk'),
  c('kr1_daejeon', '대빵 시식단', '대빵', 'DPG', '빵 굽는 대장', '대전', '#6E2F8F', '#F3D9A4', 0, 2, 'crown', 0.9, 'kr1_jeonju', 'mix'),
  c('kr1_suwon', '수월한 윙크', '수월', 'WNK', '푸른 윙크', '수원', '#3358D4', '#FFB8B0', 2, 3, 'wave', 0.72, 'kr1_seoul', 'word'),
  c('kr1_gwangju', '꽉줘 FC', '꽉줘', 'GRP', '악력 대장', '광주', '#F5C52B', '#7A2E1D', 0, 1, 'shield', 0.6, 'kr1_daegu', 'talk'),
  c('kr1_daegu', '대굴대굴 FC', '대굴대굴', 'DGG', '구르는 공', '대구', '#6DB7E8', '#2B3A55', 0, 4, 'wind', 0.54, 'kr1_gwangju', 'mime'),
  c('kr1_incheon', '인정이 넘쳐유', '인정', 'IJU', '인정 많은 이웃', '인천', '#2A4C9B', '#9FD0F0', 0, 5, 'boat', 0.62, 'kr1_jeju', 'talk'),
  c('kr1_jeju', '재주부려', '재주부려', 'JJB', '재주꾼들', '제주', '#F2772B', '#2C3E50', 0, 0, 'hill', 0.58, 'kr1_incheon', 'word'),
  c('kr1_gangneung', '응원 FC', '응원', 'CHR', '목청 부대', '강릉', '#2F7A63', '#FFB27A', 0, 4, 'tree', 0.66, 'kr1_changwon', 'ball'),
  c('kr1_changwon', '겨냥 FC', '겨냥', 'AIM', '명사수들', '창원', '#A62639', '#F2D35E', 0, 5, 'bolt', 0.4, 'kr1_gangneung', 'ball'),

  // 한국 2부
  c('kr2_busan', '우산 파크', '우산파크', 'UMB', '알록달록 우산', '부산', '#D43A3A', '#DCEBF7', 0, 4, 'drop', 0.9, 'kr2_gimhae', 'word'),
  c('kr2_seongnam', '성났남 FC', '성났남', 'ANG', '씩씩거리는 팀', '성남', '#2A2B30', '#FF7A5C', 0, 3, 'bolt', 0.74, 'kr2_anyang', 'dial'),
  c('kr2_bucheon', '부추전 FC', '부추전', 'BCJ', '지글지글단', '부천', '#8E2B2B', '#BFE08A', 0, 1, 'pan', 0.86, 'kr2_gimpo', 'food'),
  c('kr2_anyang', 'FC 안녕', '안녕', 'HEY', '인사성 대장', '안양', '#5E3AA1', '#F7D774', 0, 0, 'sunrise', 1, 'kr2_seongnam', 'talk'),
  c('kr2_gimpo', '김폴폴 FC', '김폴폴', 'GPP', '모락모락단', '김포', '#2E7D5B', '#F4EFD9', 0, 5, 'steam', 0.66, 'kr2_bucheon', 'mime'),
  c('kr2_cheonan', '편안 시티', '편안', 'CZY', '소파 부대', '천안', '#8CCBEA', '#34507A', 0, 2, 'wave', 0.44, 'kr2_asan', 'word'),
  c('kr2_cheongju', '충분청춘', '충분청춘', 'YNG', '영원한 청춘', '청주', '#2B3C6B', '#FF9FA0', 0, 1, 'tree', 0.5, 'kr2_gwangyang', 'talk'),
  c('kr2_asan', '아삭 FC', '아삭', 'CRP', '아삭아삭단', '아산', '#F4E04D', '#2C6E49', 0, 3, 'camellia', 0.56, 'kr2_cheonan', 'mime'),
  c('kr2_ansan', '안사요 FC', '안사요', 'NTX', '지갑 지킴이', '안산', '#3F9B57', '#23302A', 0, 4, 'shield', 0.32, 'kr2_yongin', 'talk'),
  c('kr2_gwangyang', '전날 드르렁즈', '드르렁즈', 'SNR', '꿀잠 챔피언', '광양', '#FFCF3A', '#2C3566', 2, 2, 'wind', 0.78, 'kr2_cheongju', 'mime'),
  c('kr2_gimhae', '힘내 FC', '힘내', 'GOO', '토닥토닥단', '김해', '#E4604E', '#FFF3DC', 0, 0, 'sun', 0.4, 'kr2_busan', 'talk'),
  c('kr2_yongin', '요긴 FC', '요긴', 'YGN', '만능 공구함', '용인', '#3E4A89', '#C9F0E0', 0, 5, 'bridge', 0.48, 'kr2_ansan', 'word'),

  // 한국 3부
  c('kr3_yangpyeong', '양푼 비빔단', '양푼', 'BBM', '숟가락 부대', '양평', '#E8B93C', '#8A2418', 0, 1, 'pan', 0.6, 'kr3_siheung', 'food'),
  c('kr3_gyeongju', '계주 선수단', '계주', 'RLY', '마지막 주자들', '경주', '#2C7FB8', '#FFFFFF', 0, 0, 'wind', 0.86, 'kr3_pyeongtaek', 'word'),
  c('kr3_mokpo', '목표 FC', '목표', 'MPY', '한 우물 파는 팀', '목포', '#1F3B73', '#FF8A5C', 0, 1, 'sun', 0.78, 'kr3_yeosu', 'ball'),
  c('kr3_pocheon', '포춘쿠키', '포춘쿠키', 'CKY', '행운 배달부', '포천', '#2E7D4F', '#FFE0A3', 0, 5, 'camellia', 0.7, 'kr3_chuncheon', 'food'),
  c('kr3_siheung', '신흥강호', '신흥강호', 'NEO', '떠오르는 팀', '시흥', '#B9302F', '#F7E6C8', 0, 2, 'sunrise', 1, 'kr3_yangpyeong', 'ball'),
  c('kr3_pyeongtaek', '평생혜택', '평생혜택', 'VIP', '쿠폰 수집가', '평택', '#3A9BD9', '#17324D', 0, 3, 'crown', 0.44, 'kr3_gyeongju', 'mix'),
  c('kr3_chuncheon', '강력추천', '강력추천', 'TOP', '입소문 난 팀', '춘천', '#6A3FA8', '#D8F06A', 0, 4, 'bolt', 0.52, 'kr3_pocheon', 'word'),
  c('kr3_yeosu', '여우야 뭐하니', '여우야', 'FOX', '꾀돌이 여우', '여수', '#E9742B', '#2B2A3A', 0, 0, 'hill', 0.36, 'kr3_mokpo', 'talk'),

  // 한국 실업
  c('kr4_geoje', '거저먹기', '거저먹기', 'EZY', '여유 만만한 팀', '거제', '#F6A623', '#3B2A5A', 0, 3, 'pan', 0.62, 'kr4_jinju', 'talk'),
  c('kr4_jinju', '질주본능', '질주본능', 'RUN', '달리기 선수들', '진주', '#D63A2F', '#F5F5F5', 0, 0, 'bolt', 0.88, 'kr4_geoje', 'ball'),
  c('kr4_seogwipo', '서귤포', '서귤포', 'ORG', '귤 따는 사람들', '서귀포', '#FF9A2E', '#2E6B3C', 0, 1, 'sun', 0.54, 'kr4_jeongeup', 'food'),
  c('kr4_yeoju', '여쭤봐요', '여쭤봐요', 'ASK', '공손한 팀', '여주', '#8E6B52', '#FBF1DE', 0, 5, 'steam', 0.74, 'kr4_goyang', 'talk'),
  c('kr4_sejong', '새총 FC', '새총', 'SCG', '새총 사수들', '세종', '#2FA58E', '#1F2D3D', 0, 2, 'tree', 0.46, 'kr4_dangjin', 'word'),
  c('kr4_dangjin', '당근이지', '당근이지', 'CRT', '당근밭 주인들', '당진', '#F26B21', '#DDF2C0', 0, 4, 'sunrise', 1, 'kr4_sejong', 'talk'),
  c('kr4_jeongeup', '정답입니다', '정답입니다', 'ANS', '딩동댕 부대', '정읍', '#B32B45', '#FFD7A8', 0, 3, 'crown', 0.38, 'kr4_seogwipo', 'talk'),
  c('kr4_goyang', '고향 앞으로', '고향앞으로', 'HOM', '고향 가는 버스', '고양', '#5B7FC7', '#FFF6D8', 0, 0, 'hill', 0.3, 'kr4_yeoju', 'talk'),
];

// ── 별 같은 선수 36 ────────────────────────────────────────────────────────────
//   id     대표 동작의 이름 (상점의 물건과 짝을 지을 때 쓴다). 이름을 바꿔도 id 는 그대로 둔다
//   name   온 이름, 띄어쓰기까지 9자 이하     call  짧게 부르는 이름, 5자 이하     back  등 이름, 로마자 대문자 10자 이하
//   h      키 cm (160 … 200)    body  thin · slim · normal · solid · big (career.body.*)    no  등 번호. 널리 알려진 번호는 일부러 피했다
//   women  여자 선수           moves [갈래, 글] 갈래 = cele 세리머니 · shot 슛 · drib 드리블 · defend 수비 · save 선방. 첫 줄이 대표 동작
// 살빛 · 머리 · 얼굴은 적지 않는다. 생성기가 나라와 id 의 씨앗으로 고르는 평범한 얼굴을 쓴다 (누구의 얼굴도 흉내 내지 않는다).

const s = (id, name, call, back, nation, role, h, body, no, trick, ...moves) => ({ id, name, call, back, nation, role, h, body, no, women: false, trick, moves });
const w = (...a) => ({ ...s(...a), women: true });

export const WP_STARS = [
  // 세리머니로 기억되는 선수
  s('jumpturn', '크리스피 호두날', '호두날', 'CRISPYNUT', 'por', 'FW', 186, 'solid', 27, 'food', ['cele', '뛰어올라 반 바퀴 돌고 두 팔을 아래로 활짝 뻗습니다'], ['shot', '다리를 벌리고 섰다가 흔들리며 날아가는 슛을 찹니다']),
  s('skypoint', '오늘의 메시지', '메시지', 'MESSAGE', 'arg', 'FW', 170, 'slim', 28, 'word', ['drib', '공을 발에 붙이고 잔걸음으로 빠져나갑니다'], ['cele', '하늘을 올려다보며 두 손가락으로 가리킵니다']),
  s('snapshot', '손뼉 흥부자', '흥부자', 'FUNSON', 'kor', 'FW', 183, 'normal', 37, 'word', ['cele', '두 손으로 사진기를 만들어 찰칵 찍습니다'], ['shot', '어느 발로든 먼 구석에 감아 찹니다']),
  s('armfold', '음바빠요', '음바빠요', 'MMBUSY', 'fra', 'FW', 178, 'normal', 19, 'talk', ['cele', '팔짱을 끼고 턱을 든 채 섭니다'], ['drib', '공을 길게 밀어 놓고 달려가 따돌립니다']),
  s('zenseat', '허얼 놀랐네', '놀랐네', 'WHOALAND', 'nor', 'FW', 194, 'solid', 39, 'mix', ['cele', '잔디에 앉아 눈을 감고 숨을 고릅니다'], ['shot', '몸을 던지며 왼발로 세게 때립니다']),
  s('shiver', '쿨한 파마', '쿨파마', 'COOLPERM', 'eng', 'MF', 186, 'slim', 64, 'word', ['cele', '추운 듯 두 팔을 문지릅니다'], ['shot', '서두르지 않고 빈 구석에 굴려 넣습니다']),
  s('openarms', '쭈욱 벨눌러', '벨눌러', 'BELLRINGER', 'eng', 'MF', 186, 'solid', 16, 'talk', ['cele', '두 팔을 활짝 벌리고 가만히 섭니다'], ['drib', '몸으로 공을 가리며 밀고 들어갑니다']),
  w('backflip', '쌤 키커', '쌤키커', 'SAMKICKS', 'aus', 'FW', 168, 'normal', 26, 'ball', ['cele', '달려가다 뒤로 공중제비를 넘습니다'], ['shot', '높이 떠서 머리로 내리찍습니다']),
  s('cradle', '베이비또', '베이비또', 'BABYTO', 'bra', 'FW', 177, 'slim', 18, 'mix', ['cele', '아기를 안은 듯 두 팔을 좌우로 흔듭니다'], ['shot', '떨어지는 공을 바로 가볍게 찹니다']),
  s('ringkiss', '안정감', '안정감', 'STEADYAHN', 'kor', 'FW', 177, 'slim', 29, 'word', ['cele', '손가락의 반지에 입을 맞추며 달립니다'], ['shot', '뛰어올라 머리로 방향만 살짝 돌려 넣습니다']),
  s('flute', '제발 린스까지', '린스까지', 'RINSEGUARD', 'eng', 'MF', 175, 'slim', 44, 'talk', ['cele', '두 손을 모아 피리 부는 흉내를 냅니다'], ['drib', '한 발을 축으로 빙 돌아 수비를 등집니다']),
  s('kneeslide', '뒤에 들어가봐', '들어가봐', 'BEHINDYOU', 'civ', 'FW', 189, 'big', 35, 'ball', ['cele', '무릎으로 잔디 위를 길게 미끄러집니다'], ['shot', '가슴으로 받아 돌아서며 세게 찹니다']),
  s('airpunch', '펄펄레', '펄펄레', 'PEPPYLE', 'bra', 'FW', 173, 'solid', 14, 'mime', ['cele', '뛰어올라 하늘로 주먹을 휘두릅니다'], ['shot', '골문을 등지고 떠올라 머리 위로 넘겨 찹니다']),
  s('stroll', '박안지쳐', '안지쳐', 'NOTIREPARK', 'kor', 'MF', 176, 'slim', 62, 'ball', ['cele', '관중석을 바라보며 산책하듯 천천히 뜁니다'], ['drib', '쉬지 않고 방향을 바꾸며 달립니다']),
  w('teacup', '홀짝스 모금', '모금', 'MORGULP', 'usa', 'FW', 170, 'slim', 31, 'mime', ['cele', '새끼손가락을 들고 차를 한 모금 마시는 흉내를 냅니다'], ['shot', '달리던 걸음 그대로 왼발로 때립니다']),

  // 슛으로 기억되는 선수
  s('bender', '데뷔드 배꼽', '배꼽', 'BELLYHAM', 'eng', 'MF', 183, 'normal', 38, 'word', ['shot', '비스듬히 달려와 팔을 크게 벌리고 휘어 찹니다'], ['cele', '두 팔을 들고 천천히 돌아섭니다']),
  s('cannon', '로켓또 칼로리슛', '칼로리슛', 'ROCKETOS', 'bra', 'DF', 168, 'solid', 34, 'mix', ['shot', '멀리서 잔걸음으로 달려와 바깥발로 크게 휘어 때립니다'], ['drib', '옆줄을 따라 길게 치고 달립니다']),
  s('farcorner', '티안내리', '티안내리', 'THIERRIFIC', 'fra', 'FW', 188, 'normal', 25, 'talk', ['shot', '몸을 열고 발 안쪽으로 먼 구석에 감아 찹니다'], ['cele', '별일 아니라는 듯 무표정하게 섭니다']),
  s('highkick', '질러탄 이불킥', '이불킥', 'ZBLANKET', 'swe', 'FW', 194, 'big', 36, 'ball', ['shot', '높이 뜬 공을 몸을 눕히며 발차기하듯 찹니다'], ['cele', '가슴을 펴고 두 팔을 벌려 섭니다']),
  s('dashcannon', '차뻥뻥', '차뻥뻥', 'CHABANG', 'kor', 'FW', 178, 'solid', 22, 'mime', ['shot', '달려온 힘을 그대로 실어 대포처럼 때립니다'], ['drib', '공을 앞으로 길게 밀고 힘차게 달립니다']),
  w('longdrive', '지금쏘연', '지금쏘연', 'SHOOTNOW', 'kor', 'MF', 162, 'slim', 15, 'ball', ['shot', '먼 거리에서 발등으로 곧게 때립니다'], ['drib', '몸을 돌려 두 사람 사이로 빠져나옵니다']),

  // 드리블로 기억되는 선수
  s('slalom', '어디예요 마라탕', '마라탕', 'MARATANG', 'arg', 'MF', 165, 'solid', 32, 'food', ['drib', '공을 발끝에 붙이고 수비 여럿을 갈지자로 제칩니다'], ['shot', '골키퍼가 넘어질 때까지 기다렸다 왼발로 톡 넣습니다']),
  s('stepover', '혼자넣두', '혼자넣두', 'SOLONALDO', 'bra', 'FW', 183, 'solid', 23, 'ball', ['drib', '달리며 헛다리를 여러 번 짚고 골키퍼까지 제칩니다'], ['cele', '한 손가락을 흔들며 웃습니다']),
  s('elastic', '호호웃지유', '호호웃지유', 'HAHADINHO', 'bra', 'FW', 181, 'normal', 20, 'dial', ['drib', '바깥으로 밀었다가 안으로 당기는 고무줄 발재간을 씁니다'], ['cele', '엄지와 새끼손가락을 펴고 손을 흔듭니다']),
  s('roulette', '빙글딘 계단', '계단', 'SPINDANE', 'fra', 'MF', 185, 'solid', 13, 'mime', ['drib', '공을 밟고 한 바퀴 돌아 빠져나갑니다'], ['shot', '높이 떨어지는 공을 왼발로 돌려 찹니다']),
  s('rainbow', '내이마를 탁', '이마탁', 'WOWMAR', 'bra', 'FW', 175, 'thin', 40, 'talk', ['drib', '뒤꿈치로 공을 띄워 수비 머리 위로 넘깁니다'], ['shot', '멈칫멈칫 잔걸음으로 다가가 구석에 찹니다']),
  s('heelturn', '묘하네 크레페', '크레페', 'CREPUFF', 'ned', 'MF', 178, 'slim', 21, 'food', ['drib', '차는 척하다 공을 뒤로 끌며 돌아섭니다']),
  s('twotouch', '이리저리스타', '이리저리', 'INANDOUTA', 'esp', 'MF', 171, 'slim', 17, 'mime', ['drib', '두 발 사이로 공을 톡톡 옮겨 좁은 틈을 빠져나갑니다']),
  s('sidefeint', '이영차', '이영차', 'LEETSGO', 'kor', 'DF', 177, 'slim', 25, 'mime', ['drib', '옆줄에서 헛다리를 짚고 안쪽으로 파고듭니다']),
  s('pivot', '이런 강심장', '강심장', 'BRAVELEE', 'kor', 'MF', 173, 'slim', 41, 'mix', ['drib', '등지고 버티다 왼발로 돌아 빠져나옵니다'], ['shot', '왼발로 골문 앞에 뚝 떨어지는 공을 올립니다']),
  s('cutinside', '또쏠라', '또쏠라', 'SOLARSHOT', 'egy', 'FW', 175, 'solid', 43, 'ball', ['drib', '오른쪽에서 안으로 접고 들어옵니다'], ['shot', '왼발로 먼 구석에 감아 찹니다']),
  w('rider', '말을타', '말을타', 'HORSEMART', 'bra', 'FW', 163, 'slim', 30, 'word', ['drib', '발재간으로 두 사람 사이를 뚫고 달립니다'], ['shot', '왼발로 빠르게 반대 구석을 찌릅니다']),

  // 지키는 선수
  s('sweeper', '마이볼 내꺼여', '마이볼', 'NOTYOURS', 'ger', 'GK', 193, 'big', 42, 'ball', ['save', '골문을 박차고 나와 발로 걷어 냅니다'], ['save', '팔과 다리를 활짝 펴고 막아섭니다']),
  s('smilesave', '이문지기', '문지기', 'KEEPERLEE', 'kor', 'GK', 182, 'solid', 31, 'ball', ['save', '차는 순간까지 기다렸다 몸을 날립니다'], ['cele', '막은 뒤 두 손을 모으고 빙긋 웃습니다']),
  s('frontfoot', '김맛있재', '김맛있재', 'KIMTASTIC', 'kor', 'DF', 190, 'big', 26, 'dial', ['defend', '먼저 뛰어나가 공을 끊고 그대로 몰고 올라갑니다']),
  s('wall', '버틸 반다막크', '다막크', 'VANBLOCK', 'ned', 'DF', 194, 'big', 45, 'ball', ['defend', '서두르지 않고 길을 막아 세웁니다'], ['shot', '코너킥 때 높이 떠서 머리로 꽂습니다']),
];

// ── 벤치 12: 상점에 물건이 늘거나 상대 팀에 별을 더 세울 때 쓴다. 모양은 WP_STARS 와 같다 ──────────────

export const WP_BENCH = [
  s('outside', '모두제쳐', '모두제쳐', 'ALLPASSED', 'cro', 'MF', 172, 'slim', 46, 'ball', ['drib', '바깥발로 휘어 주는 패스를 찔러 넣습니다']),
  s('lowdrive', '캐리 어게인', '캐리', 'CARRYAGAIN', 'eng', 'FW', 188, 'solid', 47, 'ab', ['shot', '골문 멀리서 낮고 빠르게 깔아 찹니다']),
  s('cleantackle', '파울이 말이 되니', '말이되니', 'NOTAFOUL', 'ita', 'DF', 186, 'normal', 48, 'talk', ['defend', '미끄러지며 공만 깨끗이 걷어 냅니다']),
  s('whipcross', '덜부러우냐', '덜부러우냐', 'DEBRAVO', 'bel', 'MF', 181, 'normal', 49, 'talk', ['shot', '낮고 빠르게 휘어 골문 앞을 가릅니다']),
  s('phonedance', '그립지만', '그립지만', 'MISSYOUMAN', 'fra', 'FW', 176, 'slim', 50, 'word', ['cele', '전화를 받는 흉내를 내며 춤춥니다']),
  s('wingcurl', '라면 냠냠', '냠냠', 'YUMYUM', 'esp', 'FW', 180, 'thin', 51, 'food', ['shot', '오른쪽에서 접고 들어와 왼발로 감아 찹니다']),
  s('stopgo', '비니씌웠스', '비니씌웠스', 'BEANIEUS', 'bra', 'FW', 176, 'slim', 52, 'talk', ['drib', '뚝 멈췄다가 튀어 나가며 따돌립니다']),
  s('bulldash', '황휘찬란', '휘황찬란', 'BLINGSTAR', 'kor', 'FW', 177, 'solid', 53, 'mix', ['drib', '어깨를 넣고 힘으로 밀고 들어갑니다']),
  s('longpass', '기성복', '기성복', 'KIREADY', 'kor', 'MF', 187, 'normal', 54, 'word', ['shot', '먼 곳까지 곧게 갈라 주는 공을 찹니다']),
  s('flagboxing', '원투 케이오', '케이오', 'ONETWOKO', 'aus', 'MF', 178, 'solid', 55, 'ab', ['cele', '코너 깃발에 주먹을 날리는 권투 흉내를 냅니다'], ['shot', '먼저 떠올라 골대 구석에 머리로 넣습니다']),
  w('loudsave', '메롱 어퍼컷', '어퍼컷', 'UPPERCUT', 'eng', 'GK', 173, 'normal', 56, 'word', ['save', '한쪽으로 몸을 던져 막고 크게 외칩니다']),
  w('bothfeet', '햄이 미안해', '미안해', 'SORRYHAM', 'usa', 'FW', 166, 'slim', 57, 'food', ['drib', '두 발을 고루 쓰며 빠르게 파고듭니다']),
];

// ── 대회 · 상 · 신문 · 축구화 ─────────────────────────────────────────────────────
//   세계 대회(world)는 말장난을 하지 않는다. 나라의 이름도 그대로다.

const n = (id, name, short, what, trick) => ({ id, name, short, what, trick });

export const WP_COMPS = [
  n('world', '세계 축구 대회', '세계 대회', '나라끼리 겨루는 가장 큰 대회', null),
  n('kr_cup', '골이야컵', '골이야컵', '한국의 모든 단계가 만나는 컵 (T2–T5)', 'ball'),
  n('league_cup', '머그컵', '머그컵', '해외 리그 안의 컵 (T6–T8)', 'word'),
  n('euro_cup', '꿀잼피언스 리그', '꿀잼피언스', '유럽 구단의 대륙 대회', 'mix'),
  n('euro_cup2', '해물파전 리그', '해물파전', '유럽 구단의 둘째 대륙 대회', 'food'),
  n('asia_cup', '아참 리그', '아참 리그', '아시아 구단의 대륙 대회', 'talk'),
  n('club_world', '클럽샌드위치컵', '샌드위치컵', '대륙 우승 구단이 모이는 대회', 'food'),
];

export const WP_AWARDS = [
  n('best_player', '발놀림도르', '발놀림도르', '한 해 최고의 선수', 'ball'),
  n('top_scorer', '골든붓', '골든붓', '득점 1위', 'word'),
  n('best_keeper', '골든 고무장갑', '고무장갑', '가장 잘 막은 골키퍼', 'word'),
  n('best_goal', '푸하하스상', '푸하하스상', '가장 멋진 골', 'mime'),
  n('young_player', '영차플레이어상', '영차상', '가장 빛난 어린 선수', 'mime'),
];

/** 신문 이름. 칸은 news_text.js 의 PAPERS 와 같고 N0 · N1 은 거기에 있다. {city} 에는 구단의 town 을 넣는다 */
export const WP_PAPERS = {
  N2: ['{city} 매일매일', '새벽 일보'],
  N3: ['일간 스포일러', '스포츠 종아리'],
  N4: ['마를까말까', '스카이 스포이트', '빌드업 신문'],
};

/** 옷과 신발의 상표 (꾸미기 상점 · 후원). 농담 · 구호 · 색 · 로고는 gear.js 의 BRANDS 에 있다. id 는 저장에 남으므로 바꾸지 않고, 새 상표는 뒤에 더한다 */
export const WP_BOOTS = [
  n('boot_a', '어디다쏴', '어디다쏴', '기술 상표', 'talk'),
  n('boot_b', '나이슛', '나이슛', '가장 큰 상표', 'ball'),
  n('boot_c', '늘발랄스', '늘발랄스', '귀여운 상표', 'word'),
  n('boot_d', '푸하마', '푸하마', '거리 상표', 'mime'),
  n('boot_e', '리어카복', '리어카복', '동네 상표', 'word'),
  n('boot_f', '빨래날아가', '빨래날아가', '값비싼 상표', 'talk'),
  n('boot_g', '큰버스', '큰버스', '옛 멋 상표', 'word'),
];

// ── 찾기 ──────────────────────────────────────────────────────────────────────

const LEAGUE_BY = by(WP_LEAGUES), CLUB_BY = by(WP_CLUBS), STAR_BY = by([...WP_STARS, ...WP_BENCH]), COMP_BY = by([...WP_COMPS, ...WP_AWARDS, ...WP_BOOTS]);

export const wpLeague = (id) => LEAGUE_BY.get(id) || null;
export const wpClub = (id) => CLUB_BY.get(id) || null;
export const wpClubsOf = (leagueId) => WP_CLUBS.filter((x) => x.league === leagueId);
/** 별 같은 선수 (벤치까지) */
export const wpStar = (id) => STAR_BY.get(id) || null;
/** 대회 · 상 · 상표 */
export const wpThing = (id) => COMP_BY.get(id) || null;
