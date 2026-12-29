// src/data/text_drills.js — 훈련장의 글 (docs/GROW_SPEC.md 8.1). 담당 ui.
//# allFunctionsCalledOnLoad
// 훈련장을 누를 때 addText 로 더한다. drill.yard · drill.yard.say 만 src/ui/text_body.js 에 있다.

// .n 이름, .say 한 줄, .tip 안내, .tip.h 터치의 안내. {A} 는 지금 단추의 이름이 된다.

export const TEXT_DRILLS = Object.freeze({
  'drill.yard.left': '이번 경기 전까지 더 받을 수 있는 훈련량 {n}',
  'drill.yard.full': '이번 보상은 모두 받았습니다. 다음 경기가 끝나면 다시 받을 수 있습니다.',
  'drill.yard.auto': '자동 훈련은 경기마다 그대로 진행됩니다.',
  'drill.card.up': '{a}, {b}',
  'drill.card.best': '최고 {n}점',
  'drill.card.none': '기록 없음',
  'drill.go': '준비',
  'drill.go2': '시작!',
  'drill.streak': '연속 {n}',
  'drill.double': '점수 두 배!',
  'drill.end': '끝!',
  'drill.res.score': '{n}점',
  'drill.res.new': '새 기록!',
  'drill.res.to.1': '동메달까지 {n}점',
  'drill.res.to.2': '은메달까지 {n}점',
  'drill.res.to.3': '금메달까지 {n}점',
  'drill.res.1': '동메달',
  'drill.res.2': '은메달',
  'drill.res.3': '금메달',
  'drill.res.coin': '첫 메달 {n} 코인',
  'drill.res.up': '{attr} +1',
  'drill.res.bar': '훈련량 +{n}',
  'drill.again': '한 번 더',
  'drill.back': '훈련장으로',
  'drill.quit': '그만두기',
  'drill.quit.say': '이번 판만 없던 일이 됩니다.',

  'drill.d_aim.n': '과녁 슛', 'drill.d_aim.say': '빛나는 칸에 차 넣으세요', 'drill.d_aim.tip': '짧게 모으면 아래 칸, 길게 모으면 위 칸입니다',
  'drill.d_slalom.n': '콘 사이 드리블', 'drill.d_slalom.say': '공을 몰고 빛나는 문을 지나세요', 'drill.d_slalom.tip': '앞을 막는 동료를 {C}로 제치면 점수를 더 받습니다',
  'drill.d_volley.n': '크로스에 쾅', 'drill.d_volley.say': '날아오는 공을 바로 골로 만드세요', 'drill.d_volley.tip': '고리가 금색일 때 {B}를 누르세요',
  'drill.d_wall.n': '벽 치기', 'drill.d_wall.say': '빛나는 판을 맞혀 공을 계속 이어 가세요', 'drill.d_wall.tip': '공이 발에 닿을 때 {A}를 톡 누르면 바로 차기입니다',
  'drill.d_steal.n': '뺏고 달리기', 'drill.d_steal.say': '공을 뺏어 금색 선까지 달리세요', 'drill.d_steal.tip': '가까이 오면 {SLIDE}를 누르세요',
  'drill.d_duel.n': '골키퍼와 1대1', 'drill.d_duel.say': '골키퍼 한 명만 넘으면 됩니다', 'drill.d_duel.tip': '{C}로 제치거나 {B}로 차세요',
  'drill.d_ring.n': '고리 통과 패스', 'drill.d_ring.say': '고리 높이에 맞춰 패스하세요', 'drill.d_ring.tip': '높은 고리는 {LOB}, 낮은 고리는 {A}입니다', 'drill.d_ring.tip.h': '높은 고리는 {A}를 길게, 낮은 고리는 짧게 누르세요', 'drill.ring.0': '짧게', 'drill.ring.1': '길게',
  'drill.d_save.n': '골키퍼 반사 신경', 'drill.d_save.say': '골문에 서서 슛을 막아 내세요', 'drill.d_save.tip': '고리가 닫힐 때 {B}를 누르세요',

  // 경기 위의 짧은 말
  'drill.pop.center': '한가운데!', 'drill.pop.fit': '딱 맞췄다!', 'drill.pop.first': '바로 차기!', 'drill.pop.over': '머리 위로!', 'drill.pop.past': '제쳤다!', 'drill.pop.hold': '꽉 잡았다!',
});
