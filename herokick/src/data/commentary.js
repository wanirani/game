// src/data/commentary.js — 해설 자막 40열쇠 (FEEL_SPEC F-18). 담당 ui-hud. 경기 길에서만 불러온다(ui/notices.js 의 동적 import).
//# allFunctionsCalledOnLoad
//
// 해설자: 이 게임만의 인물. 경기를 읽는 눈이 밝고 목소리가 뜨겁다 — 짧은 분석 한마디에 감탄을 붙인다.
// 실제 중계진의 말버릇 · 유행어는 쓰지 않는다. 한 줄은 화면 아래 자막 띠 한 줄(약 18자) 안에.
// 열쇠마다 두 줄: 경기마다 번갈아 고른다. {hero} = 영웅 이름. style = 나중에 녹음할 목소리의 결(voice.js 로 넘긴다).

export const COMMENTARY = Object.freeze({
  kickoff: { style: 'call', lines: ['자, 휘슬! 시작합니다!', '공이 굴러갑니다, 출발!'] },
  goal: { style: 'scream', lines: ['들어갔습니다! 골!', '골망이 출렁! 해냈어요!'] },
  ownGoal: { style: 'groan', lines: ['아아, 자기 골문에...', '이건 너무 아픈 실수!'] },
  golden: { style: 'call', lines: ['골든골! 한 골이면 끝!', '이제 먼저 넣는 쪽이 이깁니다!'] },
  judge: { style: 'call', lines: ['판정입니다! 기록이 말해요', '골은 없었습니다. 기록으로 갑니다'] },
  clash: { style: 'scream', lines: ['필살기끼리 정면충돌!', '기와 기가 맞붙었어요!'] },
  catch: { style: 'shout', lines: ['품에 안았습니다!', '두 손으로 꽉 잡아냈어요!'] },
  parry: { style: 'shout', lines: ['쳐냈어요, 손끝으로!', '주먹으로 밀어냅니다!'] },
  reflect: { style: 'scream', lines: ['되받아칩니다! 반사!', '그 힘을 그대로 돌려줘요!'] },
  perfectReflect: { style: 'scream', lines: ['완벽한 반사! 이게 됩니까!', '타이밍 딱! 그대로 돌려보냅니다!'] },
  buzzer: { style: 'scream', lines: ['종료 직전! 버저비터!', '마지막 1초에 터졌어요!'] },
  duel: { style: 'call', lines: ['공중볼 맞대결!', '누가 먼저 머리를 대느냐!'] },
  half: { style: 'call', lines: ['전반 끝! 숨 고르세요', '여기까지 전반전입니다'] },
  full: { style: 'call', lines: ['경기 끝! 휘슬이 울립니다', '끝났습니다! 대단한 승부!'] },
  win: { style: 'scream', lines: ['이겼습니다! 축하해요!', '승리! 오늘의 주인공!'] },
  lose: { style: 'calm', lines: ['아쉽네요, 다음엔 꼭!', '졌지만 잘 싸웠습니다'] },
  chance: { style: 'rise', lines: ['기회가 옵니다!', '골문이 보여요!'] },
  oneOnOne: { style: 'rise', lines: ['1대1! 골키퍼만 남았어요!', '앞에 아무도 없다!'] },
  perfectShot: { style: 'scream', lines: ['딱 맞췄어요! 퍼펙트 슛!', '게이지 정확히! 대포알!'] },
  powerShot: { style: 'shout', lines: ['힘이 실린 강슛!', '발등에 제대로 걸렸어요!'] },
  volley: { style: 'shout', lines: ['떨어지기 전에 발리!', '공중에서 그대로 때립니다!'] },
  overhead: { style: 'scream', lines: ['몸을 뒤집어 오버헤드!', '몸을 날려 거꾸로 찼어요!'] },
  header: { style: 'shout', lines: ['머리로 꽂습니다!', '이마에 정확히 맞혔어요!'] },
  superSave: { style: 'scream', lines: ['막았어요! 슈퍼세이브!', '저걸 막다니, 벽입니다!'] },
  post: { style: 'shout', lines: ['깡! 골대를 때립니다!', '골대가 살렸어요!'] },
  nearMiss: { style: 'groan', lines: ['아까워요! 한 뼘 차이!', '살짝 비껴갑니다, 아!'] },
  wide: { style: 'calm', lines: ['벗어납니다', '각이 조금 좁았어요'] },
  oneTwo: { style: 'call', lines: ['주고받고, 원투!', '벽 패스로 뚫어냅니다!'] },
  beat: { style: 'call', lines: ['한 명 제쳤어요!', '몸을 흔들어 따돌립니다!'] },
  chain5: { style: 'call', lines: ['패스가 술술 이어집니다', '다섯 번째 패스, 흐름 좋아요'] },
  cleanTackle: { style: 'call', lines: ['깔끔하게 빼앗습니다!', '공만 정확히 걷어냈어요'] },
  breakaway: { style: 'rise', lines: ['역습! 순식간에 넘어갑니다!', '빈 공간으로 내달려요!'] },
  equalizer: { style: 'scream', lines: ['동점골! 원점입니다!', '다시 균형을 맞췄어요!'] },
  comeback: { style: 'scream', lines: ['역전! 경기가 뒤집혔어요!', '드디어 앞서갑니다! 역전골!'] },
  last60: { style: 'rise', lines: ['1분 남았습니다!', '이제 마지막 1분!'] },
  last30: { style: 'rise', lines: ['30초! 시간이 없어요!', '남은 건 30초!'] },
  lastChance: { style: 'rise', lines: ['골문이 비었어요, 지금입니다!', '마지막 기회가 왔어요!'] },
  chip: { style: 'shout', lines: ['살짝 띄워 넘깁니다!', '골키퍼 머리 위로, 칩슛!'] },
  firstSpecial: { style: 'shout', lines: ['{hero}, 드디어 꺼내 듭니다!', '나왔습니다, {hero}의 필살기!'] },
  hatTrick: { style: 'scream', lines: ['해트트릭! 혼자 세 골!', '세 번째 골! 오늘 날았어요!'] },
});

export const COMMENTARY_KEYS = Object.freeze(Object.keys(COMMENTARY));
