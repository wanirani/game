// src/data/text_hud.js — 경기 HUD 의 단추 안내 · 패스 꼬리표 · 첫 경기 안내 글 (FOOTBALL2 부록 B.4, S5). ui/hudhelp.js 만 들여온다.
// 화면 글자는 보통 src/ui/text.js 에 두지만, 이 글자들은 타이틀에서 받지 않아도 되므로(17.4절 1.2 MB 예산) 쓰는 모듈이
// 들여올 때 text.js 의 addText 로 더한다. 열쇠 · 쓰임은 text.js 와 같다 (t · tk 로 읽는다).

export const HUD_TEXT = Object.freeze({
  'hint.lob': '로빙',
  'hint.cross': '크로스',
  'hint.through': '스루 패스',
  'hint.firm': '센 패스',
  'hint.slide': '슬라이딩',
  'hint.run': '달리기',
  'hint.switch': '전환',
  'hint.ultReady': '궁극기',
  'hint.special': '필살기',
  'tip.move': '{MOVE}로 움직입니다',
  'tip.pass': '패스 {A}, 로빙 {LOB}, 스루 패스 {THR}',
  'tip.pass.classic': '패스 {A} (길게 누르면 멀리), 로빙 {LOB}, 스루 패스 {THR}',
  'tip.shoot': '슛 {B}: 누르고 있다가 금색 칸에서 떼면 강슛',
  'tip.sprint': '달리기: {RUN} 달립니다. 체력이 줄어요',
  'tip.switch': '수비할 때 {SW}로 선수 바꾸기',
  'tip.switch.football': '수비할 때 {A} 또는 {SW}로 선수 바꾸기',
  'tip.move.touch': '왼쪽 화면을 밀어 움직입니다',
  'tip.pass.touch': 'A를 톡 치면 패스, 길게 누르면 로빙, 위로 밀면 스루 패스',
  'tip.shoot.touch': 'B를 누르고 있다가 금색 칸에서 떼면 강슛',
  'tip.sprint.touch': '달리기 단추를 누르거나 스틱을 끝까지 밀면 달립니다',
  'tip.switch.touch': '전환 단추로 선수 바꾸기',
});
