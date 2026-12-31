// src/ui/text_shop.js — 상점의 화면에서 새로 쓰는 짧은 글 (docs/SHOP_SPEC.md 7.8 에 없던 것만). 담당 ui.
//# allFunctionsCalledOnLoad
// 물건과 기술의 글은 data/career/{gear,loop}.js 와 data/abilities.js 에 있다. ui/career.js 가 모두 addText 로 더한다.

export const TEXT_SHOP = Object.freeze({
  // 꾸미기
  'career.gear.get': '해내면 받음', 'career.gear.gone': '선물로 받는 물건', 'career.gear.wanted': '목표로 삼은 물건', 'career.gear.at.none': '비어 있음',

  'career.gear.short.lv': '레벨 {n}부터', 'career.gear.short.pop': '인기도 {n}부터', 'career.gear.short.m': '{n}경기부터',
  'career.gear.have': '모은 물건',
  'career.gear.toRoom': '방으로',
  'career.gear.want.set': '목표로 삼았습니다. 얼마나 남았는지 운동장에서 볼 수 있습니다.',
  // 후원
  'career.spon.on': '후원받는 중', 'career.spon.done': '{brand} 후원을 받습니다.',
  // 기술
  'career.abil.how': '이렇게 쓰세요', 'career.abil.set': '목표로 삼았습니다. 수업을 들으면 값이 내려갑니다.', 'career.abil.set.coin': '목표로 삼았습니다. 얼마나 남았는지 운동장에서 볼 수 있습니다.',
  'career.abil.need.lv': '레벨 {n}부터 살 수 있습니다.', 'career.abil.need.m': '{n}경기를 뛰면 살 수 있습니다. 지금 {v}경기입니다.',
  'career.abil.foe.next': '다음 상대 에이스 {name} 선수는 {ability} 기술을 씁니다.',
  'career.abil.wanted': '목표로 삼은 기술', 'career.abil.no': '이 포지션은 배울 수 있는 수업이 없습니다.',
  'career.sp.pick': '이 필살기로', 'career.sp.now': '쓰는 중', 'career.sp.keep': '이번 시즌에는 이미 바꾸었습니다. 다음 시즌에 다시 고를 수 있습니다.',
  'career.teach.take': '이 수업 듣기', 'career.teach.on': '듣는 중', 'career.teach.back': '기술 보기', 'career.teach.soon': '레벨 {n}부터 새 수업을 들을 수 있습니다.',
  'career.teach.count.row': '수업 {a} / {b}',
  'career.teach.gift': '다 하면 {name} 기술을 무료로 배웁니다.',
  // 하는 일 한 줄 (docs/SHOP_SPEC.md 4.5 의 규칙을 말로)
  'career.abil.do.ab_phantom': '성공하면 상대가 휘청이고 나는 잠깐 빨라집니다.', 'career.abil.do.ab_step': '가만히 서 있는 상대에게 특히 잘 통합니다.',
  'career.abil.do.ab_burst': '잠깐 아주 빨라집니다. 공이 앞에 있으니 길목의 상대를 조심하세요.', 'career.abil.do.ab_roulette': '도는 길에 있는 상대를 한꺼번에 제칩니다.',
  'career.abil.do.ab_cannon': '힘껏 모은 슛도 조금 더 빨라집니다.', 'career.abil.do.ab_banana': '보통 감아차기보다 더 많이 휘고 조금 더 빠릅니다.',
  'career.abil.do.ab_knuckle': '골키퍼가 한발 늦게 움직이고, 멀어도 옆을 노립니다.', 'career.abil.do.ab_long': '멀어도 금색 칸이 넓게 남고, 골키퍼가 늦게 움직입니다.',
  'career.abil.do.ab_cut': '발이 조금 더 멀리 닿고, 뺏은 공을 잠깐 지켜 줍니다.', 'career.abil.do.ab_clean': '발이 조금 더 멀리 닿고, 빗나가도 빨리 일어납니다.',
  'career.abil.do.ab_through': '패스가 더 곧고 빨라서 중간에 잘 끊기지 않습니다.', 'career.abil.do.ab_head': '딱 맞는 순간도 조금 더 길어집니다.',
  // 첫 필살기: 셋 가운데 한 칸이면 쓴다. 쓰는 법은 갈래마다 다르다 (sim/specials/request.js canUseSpecial)
  'career.sp.how.shot.h': '기력이 한 칸 차면 골문 가까이에서 필살기 단추를 누르세요.', 'career.sp.how.shot.k': '기력이 한 칸 차면 골문 가까이에서 {S} 단추를 누르세요.',
  'career.sp.how.dribble.h': '기력이 한 칸 차면 공을 몰다가 필살기 단추를 누르세요.', 'career.sp.how.dribble.k': '기력이 한 칸 차면 공을 몰다가 {S} 단추를 누르세요.',
  'career.sp.how.defense.h': '기력이 한 칸 차면 공 가진 상대 가까이에서 필살기 단추를 누르세요.', 'career.sp.how.defense.k': '기력이 한 칸 차면 공 가진 상대 가까이에서 {S} 단추를 누르세요.',
  'career.sp.how.save.h': '기력이 한 칸 차면 상대 슛이 올 때 필살기 단추를 누르세요.', 'career.sp.how.save.k': '기력이 한 칸 차면 상대 슛이 올 때 {S} 단추를 누르세요.',
  'career.sp.do.c_shot_blast': '공이 앞을 막는 상대까지 밀어내며 곧장 날아갑니다.', 'career.sp.do.c_shot_curve': '공이 초승달처럼 크게 휘어 골문 구석으로 갑니다.', 'career.sp.do.c_shot_zigzag': '공이 좌우로 빠르게 꺾이며 골문으로 파고듭니다.',
  'career.sp.do.c_dribble_whirl': '공을 몰고 빙글 돌며 다가온 상대를 띄워 올립니다.', 'career.sp.do.c_dribble_ride': '기운을 타고 미끄러지듯 앞으로 내달립니다.', 'career.sp.do.c_dribble_dash': '몸을 낮추고 곧장 뚫고 나갑니다. 태클이 닿지 않습니다.',
  'career.sp.do.c_defense_wall': '앞에 벽이 솟아 공과 상대를 튕겨 냅니다.', 'career.sp.do.c_defense_freeze': '둘레의 상대를 잠깐 멈춰 세우고 공을 가져옵니다.', 'career.sp.do.c_defense_rush': '공 가진 상대에게 단숨에 달려들어 공을 빼앗습니다.',
  'career.sp.do.c_save_punch': '손바닥으로 공을 힘껏 밀어내 멀리 돌려보냅니다.', 'career.sp.do.c_save_wall': '골문 앞에 두꺼운 벽이 솟아 공을 막아냅니다.', 'career.sp.do.c_save_catch': '날아든 공을 두 손으로 꽉 붙잡습니다.',
  // 운동장 · 경기 앞 · 경기 뒤
  'career.hub.spon': '후원 제안이 왔습니다', 'career.hub.spon.go': '마음에 드는 곳을 골라 보세요', 'career.hub.slot': '새 칸이 열렸습니다: {name}', 'career.hub.slot.go': '쓸 기술을 골라 보세요',
  'career.hub.sp': '필살기를 배울 때가 되었습니다', 'career.hub.sp.go': '셋 가운데 하나를 골라 보세요',
  'career.pre.ace': '상대 에이스는 {name} 선수입니다.', 'career.shop.sub': '꾸미기, 기술, 스타일', 'career.shop.turn': '옆으로 밀면 돌아봅니다',
  'career.abil.why.near': '골문에 너무 가까웠습니다. 더 멀리서 슛하세요.', 'career.abil.why.gold': '막대가 금색일 때 단추를 놓으세요.', 'career.abil.why.late': '너무 오래 모았습니다. 막대가 금색일 때 놓으세요.', 'career.abil.why.full': '막대를 더 채우고 슛하세요.',
  'career.abil.why.curl': '이번 슛은 휘지 않았습니다. 감아차기로 슛하세요.', 'career.abil.why.wait': '상대가 조금 더 다가왔을 때 누르세요.',
  'career.abil.why.wide': '기술은 나왔지만 공이 골문을 벗어났습니다.', 'career.abil.why.pass': '패스가 동료에게 이어지지 않았습니다.', 'career.abil.why.open': '앞이 더 넓게 비었을 때 누르세요.',
  'career.gear.on.hd': '쓰는 중', 'career.gear.on.ar': '끼는 중', 'career.gear.on.sk': '신는 중', 'career.gear.on.bt': '신는 중',
  'career.gear.do.hd': '쓰기', 'career.gear.do.ar': '끼기', 'career.gear.do.sk': '신기', 'career.gear.do.bt': '신기',
  'career.abil.slot.lent': '필살기 (빌림)', 'career.pay.sponsor.by': '{brand} 후원금', 'career.spon.by': '{brand} 후원:', 'career.shop.free': '모자 선물이 있습니다', 'career.post.learned': '새 기술을 배웠습니다', 'career.post.learned.on': '{slot} 칸에 벌써 넣어 두었습니다. 다음 경기부터 바로 쓸 수 있습니다.', 'career.post.learned.off': '상점에서 {slot} 칸에 넣을 수 있습니다.', 'career.post.big.gift': '새 물건을 받았습니다. 상점에서 입어 보세요.', 'career.post.big.sp': '필살기 칸이 열렸습니다. 상점에서 하나를 골라 보세요.',
  // 써 보기
  'practice.drill.abil': '써 보기', 'practice.goal.abil.use': '성공', 'practice.count.plain': '{n}번', 'practice.trialDone': '써 보기 끝',
});
