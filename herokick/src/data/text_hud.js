// src/data/text_hud.js — 경기 HUD 의 단추 안내 · 패스 꼬리표 · 태클 · 필살기 안내 · 첫 경기 안내 글 (FOOTBALL2 부록 B.4, PLAY3 2.9). ui/hudhelp.js 만 들여온다.
//# allFunctionsCalledOnLoad
// 화면 글자는 보통 src/ui/text.js 에 두지만, 이 글자들은 타이틀에서 받지 않아도 되므로(17.4절 1.2 MB 예산) 쓰는 모듈이
// 들여올 때 text.js 의 addText 로 더한다. 열쇠 · 쓰임은 text.js 와 같다 (t · tk 로 읽는다).
// 첫 경기 안내의 차례는 ui/cuelook_hud.js 의 tips.order. 한 줄을 150틱(2.5초) 보이므로 짧게 쓴다.

export const HUD_TEXT = Object.freeze({
  'hint.lob': '로빙',
  'hint.cross': '크로스',
  'hint.through': '스루',
  'hint.firm': '강한 패스',
  'hint.slide': '슬라이딩',
  'hint.run': '달리기',
  'hint.switch': '전환',
  'hint.ultReady': '궁극기',
  'hint.special': '필살기',

  // 화면 밖의 받을 동료 · 필살 수비의 거리
  'cue.dist': '{n} m',
  // 슛 게이지 곁의 거리 표시 (12.1): 갈래는 sim/range.js shotRange, 필살 슛은 여기서 쏘면 남는 힘까지
  'cue.range.near': '가까워요',
  'cue.range.middle': '중거리',
  'cue.range.far': '멀어요',
  'cue.range.sp': '{zone} 힘 {n}%',
  'cue.far': '상대까지 {n} m, 더 가까이',
  // 필살기가 나가지 않은 까닭 (DENY_REASONS)
  'cue.deny.ki': '기력이 모자라요',
  'cue.deny.range': '상대가 멀어요. 더 가까이',
  'cue.deny.zone': '상대 진영에서 쓸 수 있어요',
  'cue.deny.state': '지금 자세로는 못 써요',
  'cue.deny.busy': '다른 필살기가 나가는 중',
  'cue.deny.calm': '조금 뒤에 쓸 수 있어요',
  'cue.deny.kickoff': '킥오프 직후에는 못 써요',
  'cue.deny.none': '쓸 필살기가 없어요',
  'cue.deny.captain': '궁극기는 주장이 공을 잡았을 때 써요',

  'tip.move': '움직이기: {MOVE}',
  'tip.pass': '패스 {A}, 로빙 {LOB}, 스루 {THR}. 파란 표시가 공을 받을 동료예요',
  'tip.pass.classic': '패스 {A} (길게 누르면 로빙이나 스루). 파란 표시가 공을 받을 동료예요',
  'tip.shoot': '슛 {B}: 누르고 있다가 금색 칸에서 떼면 퍼펙트 슛',
  'tip.cross': '골문 옆에서 {LOB}를 누르면 크로스가 올라가요',
  'tip.cross.classic': '골문 옆에서 {A}를 길게 누르면 크로스가 올라가요',
  'tip.header': '크로스가 올 때 고리가 금색이면 {B}로 헤딩하세요',
  'tip.tackle.football': '수비할 때 {LOB} 슬라이딩, {B} 타격. 붉은 반원이 진해지면 닿아요',
  'tip.tackle': '수비할 때 {B} 슬라이딩, {A} 타격. 붉은 반원이 진해지면 닿아요',
  'tip.special': '기력이 차면 {S}로 필살기. 슛은 골문 가까이, 수비는 상대 가까이에서',
  'tip.sprint': '{RUN} 달려요. 달리면 체력이 줄어요',
  'tip.view': '일시정지에서 카메라 거리를 바꿀 수 있어요',
  'tip.switch': '수비할 때 {SW}로 선수 바꾸기',
  'tip.switch.football': '수비할 때 {A} 또는 {SW}로 선수 바꾸기',
  'tip.move.touch': '왼쪽 화면을 밀면 움직여요',
  'tip.pass.touch': '패스를 톡 치면 파란 표시 동료에게, 길게 누르면 로빙',
  'tip.shoot.touch': '슛을 누르고 있다가 금색 칸에서 떼면 퍼펙트 슛',
  'tip.cross.touch': '골문 옆에서 패스를 길게 누르면 크로스가 올라가요',
  'tip.header.touch': '크로스가 올 때 고리가 금색이면 헤딩을 누르세요',
  'tip.tackle.touch': '붉은 반원이 진해지면 슬라이딩이나 타격을 누르세요',
  'tip.tackle.touch.classic': '붉은 반원이 진해지면 태클이나 타격을 누르세요',
  'tip.special.touch': '기력이 차면 필살기 단추가 켜져요. 슛은 골문에 가까울수록 세요',
  'tip.view.touch': '일시정지에서 카메라 거리를 바꿀 수 있어요',
  'tip.sprint.touch': '달리기 단추를 누르거나 스틱을 끝까지 밀면 달려요',
  'tip.switch.touch': '전환 단추로 선수 바꾸기',
  // 셋째 경기의 두 줄 (POLISH_SPEC 5.4). 옛 방식의 패드에는 스루 단추가 없어 {THR} 가 빈다: 옛 방식은 .classic 을 읽는다
  'tip.curl': '감아차기: {B}로 힘을 모으다가 {C}를 누르면 공이 휘어요',
  'tip.curl.touch': '슛을 누른 채 손가락을 옆으로 밀면 공이 휘어요',
  'tip.through': '{THR}는 동료 앞의 빈 곳으로 찔러 주는 스루예요',
  'tip.through.classic': '{A}를 길게 누르면 빈 곳으로 찔러 주는 스루가 나가요',
  'tip.through.touch': '패스를 누른 채 위로 밀면 빈 곳으로 찔러 주는 스루예요',
});
