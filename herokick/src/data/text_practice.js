// src/data/text_practice.js — 수련 과제의 글 (이름 · 설명 · 목표 · 경기 중 한 줄 안내). ui/screens/practice.js 만 들여온다.
//# allFunctionsCalledOnLoad
// 타이틀에서 받지 않아도 되는 글자라(17.4절 1.2 MB 예산) 쓰는 모듈이 들여올 때 text.js 의 addText 로 더한다 (text_help.js 와 같은 방식).
//
//   practice.drill.<과제>          이름          practice.drill.<과제>.desc   목록의 설명 (두 문장까지)
//   practice.goal.<과제>.<목표>     목표 이름      practice.how.<과제>.<목표>    경기 위의 판에 뜨는 한 줄 — 그 목표가 남아 있는 동안 (한글 40자 안, 두 줄)
// 조작 방식이나 장치마다 다르면 열쇠 뒤에 .<장치>.<방식> → .<장치> → .<방식> 을 붙인 글을 먼저 쓴다 (장치 kb · pad · touch, 방식 football · classic).
// {이름} 은 지금 배치의 단추 칩이 된다 (screens/help_body.js 의 capTable): A 패스 · B 슛 · C 회피 · S 필살기 · LOB 로빙 · THR 스루 ·
//   HIT 타격 · SLIDE 슬라이딩 · RUN1 달리기 · MOVE 이동 · CMOD 슛과 함께 누르는 감아차기 (축구게임식 키보드만) · PAUSE 일시정지.
// 칩 바로 뒤의 조사(를 · 는 · 나 · 로)는 화면이 그 단추 이름에 맞게 고친다 (L을, 왼쪽 스틱으로).

export const PRACTICE_TEXT = Object.freeze({
  'practice.drill.move': '이동과 스프린트',
  'practice.drill.move.desc': '{MOVE}로 움직이고, {RUN1}를 누른 채 달리면 빨라집니다. 공을 몰고 달리다가 반대쪽으로 확 꺾으면 급회전입니다.',
  'practice.drill.move.desc.touch': '{MOVE}로 움직이고, 끝까지 밀면 빨라집니다. 공을 몰고 달리다가 반대쪽으로 확 꺾으면 급회전입니다.',
  'practice.goal.move.run': '달린 거리',
  'practice.goal.move.sprint': '스프린트 거리',
  'practice.goal.move.cutback': '급회전',
  'practice.how.move.run': '{MOVE}로 움직이세요',
  'practice.how.move.sprint': '{RUN1}를 누른 채 달리세요',
  'practice.how.move.sprint.touch': '스틱을 끝까지 밀고 달리세요',
  'practice.how.move.cutback': '{RUN1}를 누르고 달리다가 반대쪽으로 확 꺾으세요',
  'practice.how.move.cutback.touch': '끝까지 밀고 달리다가 반대쪽으로 확 꺾으세요',

  'practice.drill.pass': '패스',
  'practice.drill.pass.desc': '받을 동료 쪽을 보고 찹니다. {A}를 짧게 누르면 땅볼 패스, {LOB}는 띄우는 로빙, {THR}는 찔러 주는 스루입니다. 차고 나면 받는 동료를 움직이게 됩니다.',
  'practice.drill.pass.desc.pad.classic': '받을 동료 쪽을 보고 찹니다. {A}를 짧게 누르면 땅볼 패스, 길게 누르면 로빙이나 스루입니다. 차고 나면 받는 동료를 움직이게 됩니다.',
  'practice.drill.pass.desc.touch': '받을 동료 쪽을 보고 찹니다. {A}를 톡 누르면 땅볼 패스, 길게 누르면 로빙, 위로 밀면 스루입니다. 차고 나면 받는 동료를 움직이게 됩니다.',
  'practice.goal.pass.short': '땅볼 패스 성공',
  'practice.goal.pass.long': '로빙이나 스루 성공',
  'practice.how.pass.short': '가까운 동료 쪽을 보고 {A}를 짧게 누르세요',
  'practice.how.pass.long': '먼 동료 쪽을 보고 {LOB}나 {THR}를 누르세요',
  'practice.how.pass.long.pad.classic': '먼 동료 쪽을 보고 {A}를 길게 누르세요',
  'practice.how.pass.long.touch': '먼 동료 쪽을 보고 {A}를 길게 누르거나 위로 미세요',

  'practice.drill.shot': '슛 게이지와 퍼펙트 슛',
  'practice.drill.shot.desc': '{B}를 누르고 있으면 힘이 모입니다. 금색 칸에서 떼면 퍼펙트 슛이 되어 앞을 막은 수비수도 뚫습니다. 골문에서 멀수록 금색 칸이 좁아집니다.',
  'practice.goal.shot.charged': '힘을 모은 슛',
  'practice.goal.shot.perfect': '퍼펙트 슛',
  'practice.goal.shot.goal': '골',
  'practice.how.shot.charged': '{B}를 누르고 있다가 막대가 반 넘게 차면 떼세요',
  'practice.how.shot.perfect': '막대가 금색 칸에 들어오면 {B}를 떼세요',
  'practice.how.shot.goal': '금색 칸에서 떼어 골을 넣으세요',

  'practice.drill.curve': '감아차기',
  'practice.drill.curve.desc': '{B}로 힘을 모으다가 {C}를 누르면 공이 휘어 들어갑니다. 금색 칸에서 누르면 골키퍼도 막기 어렵습니다.',
  'practice.drill.curve.desc.kb.football': '{B}로 힘을 모으다가 {C}를 누르면 공이 휘어 들어갑니다. {CMOD}를 누른 채 슛을 해도 됩니다. 금색 칸에서 차면 골키퍼도 막기 어렵습니다.',
  'practice.drill.curve.desc.touch': '{B}로 힘을 모으다가 손가락을 옆으로 밀면 공이 휘어 들어갑니다. 금색 칸에서 밀면 골키퍼도 막기 어렵습니다.',
  'practice.goal.curve.curve': '감아차기',
  'practice.goal.curve.curveGoal': '감아차기 골',
  'practice.how.curve.curve': '{B}를 누른 채 막대가 반쯤 차면 {C}를 누르세요',
  'practice.how.curve.curve.touch': '{B}를 누른 채 막대가 반쯤 차면 옆으로 미세요',
  'practice.how.curve.curveGoal': '{B}를 누른 채 막대가 금색 칸에 오면 {C}를 누르세요',
  'practice.how.curve.curveGoal.touch': '{B}를 누른 채 막대가 금색 칸에 오면 옆으로 미세요',

  'practice.drill.aerial': '헤딩과 발리',
  'practice.drill.aerial.desc': '높은 공은 머리 위 고리가 금색일 때, 낮은 공은 몸에 닿기 직전에 {B}를 누르세요. 경기에서도 동료의 크로스에 같은 고리가 뜹니다.',
  'practice.goal.aerial.header': '헤딩슛',
  'practice.goal.aerial.volley': '발리슛',
  'practice.how.aerial.volley': '낮게 오는 공이 코앞에 오면 {B}를 누르세요',
  'practice.how.aerial.header': '머리 위 고리가 금색일 때 {B}를 누르세요',

  'practice.drill.combo': '3연타',
  'practice.drill.combo.desc': '상대 앞에 붙어서 {HIT}를 박자에 맞춰 세 번 누르면 잽, 훅, 돌려차기로 이어집니다.',
  'practice.goal.combo.combo': '3연타',
  'practice.how.combo.combo': '상대에게 붙어서 {HIT}를 세 번 이어 누르세요',

  'practice.drill.tackle': '태클과 어깨치기',
  'practice.drill.tackle.desc': '공 가진 상대 쪽으로 {SLIDE}를 누르면 슬라이딩 태클입니다. {RUN1}를 누르고 달려가며 {HIT}를 누르면 어깨치기입니다.',
  'practice.drill.tackle.desc.touch': '공 가진 상대 쪽으로 {SLIDE}를 누르면 슬라이딩 태클입니다. 스틱을 끝까지 밀고 달려가며 {HIT}를 누르면 어깨치기입니다.',
  'practice.drill.tackle.desc.touch.football': '공 가진 상대 쪽으로 {SLIDE}를 누르면 슬라이딩 태클입니다. 스틱을 끝까지 밀고 달려가며 {HIT}를 누르면 어깨치기입니다.',
  'practice.goal.tackle.tackle': '태클로 빼앗기',
  'practice.goal.tackle.barge': '어깨치기',
  'practice.how.tackle.tackle': '상대 발밑의 붉은 반원이 진해지면 {SLIDE}를 누르세요',
  'practice.how.tackle.tackle.touch.football': '상대 발밑의 붉은 반원이 진해지면 {SLIDE}를 누르세요',
  'practice.how.tackle.barge': '{RUN1}를 누르고 달려가 부딪치기 직전에 {HIT}를 누르세요',
  'practice.how.tackle.barge.touch': '끝까지 밀고 달려가 부딪치기 직전에 {HIT}를 누르세요',

  'practice.drill.dodge': '회피, 절묘한 회피, 반격',
  'practice.drill.dodge.desc': '공을 가지고 있으면 상대가 달려듭니다. 부딪치기 직전에 {C}로 피하면 절묘한 회피가 되고, 곧바로 {HIT}로 때리면 반격입니다.',
  'practice.goal.dodge.dodge': '회피',
  'practice.goal.dodge.perfect': '절묘한 회피',
  'practice.goal.dodge.counter': '반격',
  'practice.how.dodge.dodge': '상대가 달려들면 {C}로 피하세요',
  'practice.how.dodge.perfect': '상대가 부딪치기 직전에 {C}를 누르세요',
  'practice.how.dodge.counter': '절묘하게 피한 다음 곧바로 상대를 {HIT}로 때리세요',

  'practice.drill.special': '필살 슛, 돌파, 수비',
  'practice.drill.special.desc': '{S}를 누르면 기력을 써서 필살기가 나갑니다. 상대 진영에서는 필살 슛(가까울수록 셉니다), 우리 진영에서는 필살 돌파, 공 가진 상대 가까이에서는 필살 수비입니다.',
  'practice.goal.special.spShot': '필살 슛',
  'practice.goal.special.spDribble': '필살 돌파',
  'practice.goal.special.spDefense': '필살 수비',
  'practice.how.special.spShot': '상대 골문 쪽을 보고 {S}를 누르세요',
  'practice.how.special.spDribble': '상대 쪽으로 공을 몰며 {S}를 누르세요',
  'practice.how.special.spDefense': '공 가진 상대 앞에서 {S}를 누르세요',

  'practice.drill.clash': '격돌과 필살 세이브 타이밍',
  'practice.drill.clash.desc': '상대가 필살 슛을 쏘면 고리가 줄어듭니다. 고리가 맞을 때 {S}를 누르고, 격돌이 되면 {S}를 연타하세요.',
  'practice.goal.clash.save': '필살 세이브',
  'practice.goal.clash.perfect': '완벽한 타이밍',
  'practice.how.clash.save': '줄어드는 고리가 맞을 때 {S}, 격돌이 되면 연타하세요',
  'practice.how.clash.perfect': '두 고리가 딱 겹칠 때 {S}를 누르세요',

  // 새 과제 둘 (POLISH_SPEC 7.5)
  'practice.drill.cross': '크로스와 헤딩',
  'practice.drill.cross.desc': '크로스 2번을 올리고 1번을 머리로 넣어 보세요.',
  'practice.goal.cross.cross': '크로스',
  'practice.goal.cross.header': '헤딩 골',
  'practice.how.cross.cross': '골문 옆에서 {LOB}를 누르세요',
  'practice.how.cross.cross.pad.classic': '골문 옆에서 {A}를 길게 누르세요',
  'practice.how.cross.cross.touch': '골문 옆에서 {A}를 길게 누르세요',
  'practice.how.cross.header': '머리 위 고리가 금색일 때 {B}를 누르세요',

  'practice.drill.guard': '공 뺏기',
  'practice.drill.guard.desc': '달려오는 상대에게서 공을 2번 빼앗아 보세요.',
  'practice.goal.guard.steal': '공 빼앗기',
  'practice.how.guard.steal': '상대 발밑의 붉은 반원이 진해지면 {SLIDE}를 누르세요',

  'practice.hudQuit': '그만하려면 {PAUSE}를 누르세요',
  'practice.hudQuit.touch': '그만하려면 오른쪽 위 단추를 누르세요',
});
