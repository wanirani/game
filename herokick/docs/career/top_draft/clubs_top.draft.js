// src/data/career/clubs_top.js: 컵케이크 · 케이크 리그의 구단 스물넷: 구장, 하늘, 서포터스, 응원의 버릇, 구단의 이야기, 별 (WORLD.md 1장). 담당 career.
//# allFunctionsCalledOnLoad
// 순수한 자료와 작은 함수뿐이다. 이름은 tools/career/wordplay_check.mjs 가 함께 본다(shown 에 더한다). 저장에는 구단의 id 만 있으므로 여기의 글은 언제 고쳐도 된다.
//   ground 구장의 이름 · sky 홈 경기의 하늘 day 낮, dusk 노을, lit 조명을 켠 저녁 · fans [서포터스의 이름, 그 사람들의 한 줄]
//   beat 북의 장단(BEATS) · call 가장 먼저 부르는 구호(1 … 6) · horn 골과 킥오프에 나팔이 나는 몫 0 … 1
//   lore 구단의 이야기 셋: 제안 카드 · 서명 · 첫 만남에서 하나씩 · style 색깔 (club_style.js 에 옮긴다)
//   star: 케이크에서는 '별', 컵케이크에서는 '간판 선수'. null 이면 별이 없는 구단(내가 가면 내가 별이다). tip 은 막는 법의 갈래(없으면 자리가 정한다)
//   star { name, call, back, role, no, h, body, abil: [기술 둘], sp 필살기, line 경기 앞의 한 줄 }. id 가 있으면 wordplay.js 의 별이고 이름 · 키 · 덩치 · 번호는 그 표의 것이다

const row = (id, style, ground, sky, fans, beat, call, horn, lore, star) => ({ id, style, ground, sky, fans, beat, call, horn, lore, star });

export const TOP_CLUBS = [
  // ── 케이크 리그 (kr_l1) ──
  row('kr1_seoul', 'counter', '달래마당 경기장', 'lit', ['토라진 의자들', '골이 나기 전까지는 팔짱을 끼고 있습니다'], 'wait', 1, 0.2,
    ['창단식에 온 손님이 적어서 이름이 서운해가 되었습니다', '우승한 해에도 축하 전화가 늦었다며 사흘 동안 토라졌습니다', '그래도 화해의 악수는 언제나 먼저 청합니다'],
    { name: '나만빼고', call: '나만빼고', back: 'NABBAEGO', role: 'FW', no: 17, h: 181, body: 'slim', abil: ['ab_step', 'ab_banana'], sp: 'c_shot_zigzag@water', tip: 'fast', line: '혼자 떨어져 있다가 어느새 골문 앞에 서 있습니다' }),
  row('kr1_ulsan', 'long', '웃음꽃 경기장', 'dusk', ['울보 반 웃음 반', '지면 손수건을 꺼내고 이기면 배꼽을 잡습니다'], 'talk', 5, 0.6,
    ['첫 경기를 3대 0에서 4대 3으로 뒤집어 모두 울다가 웃었습니다', '그날부터 입장권에 손수건 한 장을 끼워 줍니다', '상대 팬도 함께 웃으면 어묵 국물이 공짜입니다'],
    { name: '표정부자', call: '표정부자', back: 'PYOJEONG', role: 'MF', no: 24, h: 176, body: 'normal', abil: ['ab_phantom', 'ab_through'], sp: 'c_dribble_ride@water', line: '눈은 왼쪽을 보고 공은 오른쪽으로 보냅니다' }),
  row('kr1_pohang', 'press', '품안 경기장', 'lit', ['두 팔 벌려', '골이 나면 옆 사람에게 먼저 물어보고 얼싸안습니다'], 'run', 2, 0.6,
    ['공을 훔친 뒤에는 꼭 안아 주며 미안하다고 말합니다', '골 하나에 포옹 열 번이라 경기가 늘 늦게 끝납니다', '구단 창고에는 트로피보다 담요가 더 많습니다'],
    { id: 'ringkiss', role: 'FW', abil: ['ab_step', 'ab_long'], sp: 'c_shot_curve@spirit', line: '골문 앞에서 한 번도 서두른 적이 없습니다' }),
  row('kr1_jeonju', 'short', '총출동 경기장', 'lit', ['전원 집합', '북과 깃발과 주먹밥을 든 사람까지 다 나옵니다'], 'run', 2, 1,
    ['출석을 부르다가 전반전이 끝난 날이 있습니다', '한 명이라도 빠지면 단체 사진을 다시 찍습니다', '우승 뒤풀이에 온 동네가 와서 그릇이 모자랐습니다'],
    { id: 'dashcannon', role: 'FW', abil: ['ab_burst', 'ab_cannon'], sp: 'c_shot_blast@steel', line: '공 뒤에 서기만 해도 골대가 먼저 떨립니다' }),
  row('kr1_daejeon', 'body', '갓구운 경기장', 'dusk', ['빵모자 부대', '하얀 빵모자를 쓰고 반죽을 치듯 북을 칩니다'], 'knock', 4, 0.4,
    ['빵집 앞에 줄을 서다가 만난 다섯 사람이 세운 구단입니다', '득점왕에게는 사람만 한 식빵을 상으로 줍니다', '쉬는 시간에 나는 빵 냄새 때문에 상대도 웃습니다'],
    { name: '한입만', call: '한입만', back: 'HANIPMAN', role: 'FW', no: 18, h: 184, body: 'big', abil: ['ab_burst', 'ab_cannon'], sp: 'c_shot_blast@fire', line: '한 번만 차겠다고 하고 두 골을 넣습니다' }),
  row('kr1_suwon', 'short', '식은 죽 경기장', 'lit', ['반쪽 윙크 모임', '어려운 경기에도 수월한 척 손을 흔듭니다'], 'walk', 2, 0.4,
    ["창단 서류에 적은 목표는 '쉽게 쉽게' 였습니다", '벌칙은 언제나 윙크 백 번이라 눈이 먼저 지칩니다', '진 날에도 다음에는 수월하겠다며 웃고 돌아갑니다'],
null),
  row('kr1_gwangju', 'body', '악수 경기장', 'lit', ['악력계 모임', '경기 전에는 옆 사람과 손을 꽉 잡습니다'], 'knock', 3, 0.4,
    ['구단주가 잼 뚜껑을 못 열던 날에 창단을 결심했습니다', '입단 시험의 마지막 문제는 그 잼 뚜껑 열기입니다', '우승컵 손잡이의 자국은 이 팀이 들었던 흔적입니다'],
    { id: 'smilesave', role: 'GK', abil: [], sp: 'c_save_catch@steel', line: '웃는 얼굴로 공을 꽉 쥐고 놓지 않습니다' }),
  row('kr1_daegu', 'trick', '내리막 경기장', 'day', ['데굴데굴단', '관중석 끝에서 끝까지 커다란 공을 굴립니다'], 'base', 2, 0.6,
    ['언덕 위에서 굴러온 공을 주운 사람들이 세웠습니다', '구장의 땅을 평평하게 고르는 데 삼 년이 걸렸습니다', '이긴 날에는 선수들이 잔디를 굴러서 인사합니다'],
    { name: '팽그르르', call: '팽그르르', back: 'PAENGGEURU', role: 'MF', no: 28, h: 172, body: 'slim', abil: ['ab_roulette', 'ab_through'], sp: 'c_dribble_whirl@wind', line: '돌기 시작하면 말리는 사람이 먼저 어지럽습니다' }),
  row('kr1_incheon', 'counter', '덤 주는 경기장', 'dusk', ['이웃사촌', '상대 팬에게도 떡을 나누느라 늘 조금 늦게 앉습니다'], 'talk', 1, 0.2,
    ['첫 입장권에 얹어 준 떡 한 접시가 지금까지 이어집니다', '골을 넣고도 상대 골키퍼의 장갑을 털어 줍니다', '길을 묻는 원정 팬을 구장 문 앞까지 데려다줍니다'],
    { name: '양보해', call: '양보해', back: 'YANGBOHAE', role: 'DF', no: 15, h: 183, body: 'solid', abil: ['ab_burst', 'ab_clean'], sp: 'c_defense_freeze@ice', line: '말은 양보인데 공은 한 번도 양보하지 않습니다' }),
  row('kr1_jeju', 'trick', '공중제비 경기장', 'day', ['박수 곡예단', '깃발을 던졌다가 등 뒤로 받습니다'], 'talk', 5, 1,
    ['곡예 연습장 옆에 구장을 지어서 몸이 먼저 배웠습니다', '주장은 귤 다섯 개를 던지고 받아야 될 수 있습니다', '골보다 세리머니가 길어서 시계가 기다린 적이 있습니다'],
    { id: 'sidefeint', role: 'DF', abil: ['ab_step', 'ab_cut'], sp: 'c_defense_wall@earth', line: '옆으로 한 발, 그다음에는 이미 공이 그의 발에 있습니다' }),
  row('kr1_gangneung', 'press', '메아리 경기장', 'lit', ['첫차 응원단', '산까지 외치고 돌아온 소리에 한 번 더 답합니다'], 'run', 6, 1,
    ['선수보다 응원단이 먼저 생긴 구단입니다', '선수가 모자라던 날에는 북 치던 사람이 골을 넣었습니다', '구단 매점에서 가장 잘 팔리는 것은 꿀물입니다'],
    { id: 'stroll', role: 'MF', abil: ['ab_burst', 'ab_cut'], sp: 'c_dribble_dash@spirit', line: '마지막 1분에도 첫 1분처럼 달립니다' }),
  row('kr1_changwon', 'long', '과녁 경기장', 'lit', ['열 중 열', '종이비행기를 접어 휴지통에 정확히 넣습니다'], 'wait', 4, 0.2,
    ['양궁장과 축구장을 헷갈려 지은 구장에서 시작했습니다', '훈련은 골대에 매단 냄비 맞히기로 끝납니다', '냄비가 다 찌그러져서 라면은 컵으로 먹습니다'],
    { name: '명중률', call: '명중률', back: 'MYUNGJUNG', role: 'FW', no: 21, h: 179, body: 'normal', abil: ['ab_phantom', 'ab_long'], sp: 'c_shot_curve@light', line: '멀리서 한 눈을 감으면 이미 겨냥이 끝났습니다' }),

  // ── 컵케이크 리그 (kr_l2) ──
  row('kr2_busan', 'long', '처마 밑 구장', 'lit', ['우산 부대', '골이 나면 색색의 우산을 한꺼번에 폅니다'], 'run', 2, 0.6,
    ['비를 피하러 처마 밑에 모인 사람들이 만든 팀입니다', '맑은 날에도 우산을 들고 와서 하늘이 헷갈려 합니다', '잃어버린 우산 천 개를 모두 구단이 맡아 두었습니다'],
    { name: '장화신고', call: '장화신고', back: 'JANGHWA', role: 'FW', no: 19, h: 180, body: 'normal', abil: ['ab_burst', 'ab_long'], sp: 'c_shot_zigzag@water', line: '젖은 잔디를 가장 좋아하는 공격수입니다' }),
  row('kr2_seongnam', 'press', '숨 고르기 구장', 'lit', ['콧김 응원단', '씩씩거리다가도 이기면 꽃다발을 흔듭니다'], 'knock', 4, 0.6,
    ['창단 회의에서 이름을 두고 다투다가 이 이름이 되었습니다', '화가 나면 운동장을 열 바퀴 뛰어서 체력이 좋아졌습니다', '성난 얼굴은 사진에만 있고 평소에는 잘 웃습니다'],
    { name: '노발대발', call: '노발대발', back: 'NOBAL', role: 'FW', no: 27, h: 183, body: 'solid', abil: ['ab_burst', 'ab_cannon'], sp: 'c_shot_blast@fire', line: '화가 날수록 공이 빨라집니다' }),
  row('kr2_bucheon', 'trick', '노릇노릇 구장', 'dusk', ['뒤집개 부대', '프라이팬을 두드려 북소리에 장단을 맞춥니다'], 'knock', 5, 0.4,
    ['비 오는 날에 창단해서 첫 회식이 부추전이었습니다', "작전 이름이 모두 '한 번 더 뒤집기' 입니다", '전반에 지고 후반에 뒤집은 날이 가장 많습니다'],
    { name: '전뒤집어', call: '뒤집어', back: 'JEONDWI', role: 'MF', no: 16, h: 175, body: 'normal', abil: ['ab_roulette', 'ab_through'], sp: 'c_dribble_whirl@fire', line: '몸을 한 번 뒤집으면 경기도 뒤집힙니다' }),
  row('kr2_anyang', 'short', '어서 와 구장', 'dusk', ['안녕하세요단', '상대 팬에게 먼저 인사하고 갈 때도 배웅합니다'], 'talk', 2, 0.4,
    ['인사만 하다가 킥오프를 놓친 것이 첫 경기의 기록입니다', "감독의 작전판 맨 위에는 '먼저 인사하기' 가 있습니다", '이 구장에서는 심판도 박수를 받으며 들어옵니다'],
    { name: '반가워', call: '반가워', back: 'BANGAWO', role: 'FW', no: 25, h: 178, body: 'slim', abil: ['ab_step', 'ab_banana'], sp: 'c_shot_curve@light', line: '골문 앞에서 골키퍼에게 먼저 손을 흔듭니다' }),
  row('kr2_gimpo', 'short', '아랫목 구장', 'lit', ['호호 응원단', '뜨거운 어묵 국물을 호호 불며 응원합니다'], 'walk', 1, 0.2,
    ['겨울 훈련에서 머리에 김이 난 모습이 문장이 되었습니다', '구장이 너무 따뜻해서 상대가 먼저 땀을 흘립니다', '안개가 낀 날에 패스가 가장 잘 이어집니다'],
    { name: '김서려', call: '김서려', back: 'KIMSEORYEO', role: 'MF', no: 23, h: 173, body: 'slim', abil: ['ab_phantom', 'ab_cut'], sp: 'c_dribble_ride@wind', line: '눈앞에 있다가 김처럼 사라집니다' }),
  row('kr2_cheonan', 'counter', '안락의자 구장', 'dusk', ['쿠션 응원단', '등을 기대고 앉아 있다가 골이 나면 쿠션을 흔듭니다'], 'wait', 3, 0.2,
    ['의자를 모두 푹신하게 만들고 나니 서서 보는 사람이 없어졌습니다', '가장 긴 훈련은 아침마다 하는 기지개입니다', '이겨도 뛰지 않고 천천히 일어나 박수를 칩니다'],
    { name: '편하게', call: '편하게', back: 'PYEONHAGE', role: 'DF', no: 13, h: 184, body: 'big', abil: ['ab_step', 'ab_cut'], sp: 'c_defense_freeze@dark', line: '누워 있는 줄 알았는데 공을 가져갑니다' }),
  row('kr2_cheongju', 'press', '첫사랑 구장', 'day', ['만년 새내기', '나이를 물으면 모두 스무 살이라고 대답합니다'], 'run', 6, 1,
    ['창단 선수 다섯 명의 나이를 더하면 이백 살이 넘었습니다', "구단의 표어는 '지금이 가장 빠르다' 입니다", '은퇴식을 세 번 한 선수가 아직도 뛰고 있습니다'],
    { name: '한창때', call: '한창때', back: 'HANCHANG', role: 'MF', no: 20, h: 177, body: 'normal', abil: ['ab_burst', 'ab_long'], sp: 'c_dribble_dash@spirit', line: '언제 물어도 지금이 한창때라고 합니다' }),
  row('kr2_asan', 'trick', '텃밭 구장', 'day', ['밭두렁 응원단', '오이를 베어 무는 소리로 박자를 맞춥니다'], 'base', 5, 0.4,
    ['텃밭을 갈다가 공이 나와서 축구를 시작했습니다', '선수의 간식은 언제나 그날 아침에 딴 오이입니다', '상대가 가장 무서워하는 소리는 아삭 하는 소리입니다'],
    { name: '오이지', call: '오이지', back: 'OIJI', role: 'MF', no: 12, h: 171, body: 'thin', abil: ['ab_step', 'ab_through'], sp: 'c_dribble_dash@ice', line: '물러 보여도 끝까지 아삭하게 버팁니다' }),
  row('kr2_ansan', 'body', '아껴 쓰는 구장', 'day', ['돼지 저금통 모임', '집에 있던 손전등을 가져와서 흔듭니다'], 'walk', 3, 0.2,
    ['선수를 사지 않고 동네에서 키워 여기까지 올라왔습니다', '분홍색 유니폼은 돼지 저금통에서 따왔습니다', '전기를 아끼려고 낮 경기를 가장 좋아합니다'],
    { name: '금고지기', call: '금고지기', back: 'GEUMGOJIGI', role: 'GK', no: 31, h: 186, body: 'solid', abil: [], sp: 'c_save_wall@steel', line: '한번 들어간 공은 영수증 없이 내주지 않습니다' }),
  row('kr2_gwangyang', 'counter', '낮잠 구장', 'lit', ['이불 응원단', '전반에는 조용하다가 후반에 벌떡 일어납니다'], 'wait', 6, 0.6,
    ['전날 밤에 푹 자는 것이 구단의 하나뿐인 규칙입니다', '첫 홈경기는 모두 늦잠을 자서 저녁에 열렸습니다', '원정 버스에서 가장 소중한 짐은 베개입니다'],
    { name: '한숨자', call: '한숨자', back: 'HANSUMJA', role: 'FW', no: 26, h: 182, body: 'normal', abil: ['ab_phantom', 'ab_knuckle'], sp: 'c_shot_curve@dark', line: '조는 듯이 걷다가 한 번에 깨어납니다' }),
  row('kr2_gimhae', 'body', '파이팅 구장', 'dusk', ['등 토닥이', '넘어진 선수가 있으면 어느 팀이든 힘내라고 외칩니다'], 'talk', 1, 0.6,
    ['열 번 내리 지던 해에 관중이 가장 많았습니다', '지는 팀에게도 박수를 쳐서 상대가 자주 놀러 옵니다', "라커룸 거울에는 '잘하고 있어' 가 적혀 있습니다"],
    { name: '기운내', call: '기운내', back: 'KIUNNAE', role: 'MF', no: 11, h: 178, body: 'solid', abil: ['ab_burst', 'ab_cannon'], sp: 'c_dribble_ride@spirit', line: '밀려도 한 번 더 밀고 들어옵니다' }),
  row('kr2_yongin', 'long', '연장통 구장', 'lit', ['뚝딱 응원단', '고장 난 의자는 경기 전에 직접 고쳐 앉습니다'], 'knock', 4, 0.4,
    ['골대가 부러진 날에 관중이 고쳐서 경기를 마쳤습니다', '벤치 아래에는 물통보다 공구함이 먼저 놓입니다', '원정을 가면 문손잡이까지 고쳐 주고 돌아옵니다'],
    { name: '조여라', call: '조여라', back: 'JOYEORA', role: 'DF', no: 22, h: 182, body: 'solid', abil: ['ab_burst', 'ab_clean'], sp: 'c_defense_rush@steel', line: '느슨해진 곳을 보면 바로 달려와서 조입니다' }),
];

/** 북의 장단: 한 마디(2초)에 여는 자리(초). lo · hi 는 녹음 drum_lo · drum_hi, 줄이 둘이면 마디마다 번갈아 간다 */
export const BEATS = {
  wait: [['lo', 0]], walk: [['hi', 0, 1]], base: [['lo', 0, 1.5]], knock: [['hi', 0, 0.75, 1]], run: [['hi', 0, 0.75, 1, 1.5]], talk: [['hi', 0, 0.75, 1, 1.5], ['lo', 0]],
};

const BY_ID = new Map(TOP_CLUBS.map((c) => [c.id, c]));
export const topClub = (id) => BY_ID.get(id) || null;
