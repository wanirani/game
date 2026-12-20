// src/data/text_help.js — 조작법 화면의 두 조작 방식 글 (FOOTBALL2 8.2 · 부록 B.5, S5). ui/screens/help_body.js 만 들여온다.
// 화면 글자는 보통 src/ui/text.js 에 두지만, 이 글자들은 타이틀에서 받지 않아도 되므로(17.4절 1.2 MB 예산) 쓰는 모듈이
// 들여올 때 text.js 의 addText 로 더한다. 열쇠 · 쓰임은 text.js 와 같다 (t · tk 로 읽는다).

export const HELP_TEXT = Object.freeze({
  'help.scheme': '조작 방식: {name}',
  'help.lob': '로빙, 크로스 (오래 누를수록 멀리)',
  'help.through': '스루 패스 (달려 나가는 동료 앞으로)',
  'help.view': '시점 바꾸기',
  'help.def': '수비할 때: {A} 선수 바꾸기, {B} 태클, {LOB} 슬라이딩',
  'help.key.touch.lob': 'A 길게',
  'help.key.touch.through': 'A 위로 밀기',
  'help.key.touch.run': '달리기 단추',
  'help.key.arrows': '방향키',
  'help.skills': '기술',
  'help.f.a': '패스 (길게 누르면 센 패스, 슛을 모으는 중이면 칩슛)',
  'help.f.b': '슛 (금색 칸에서 떼면 강슛) / 수비 때 태클, 타격',
  'help.f.lob': '로빙, 크로스 (오래 누를수록 멀리) / 수비 때 슬라이딩',
  'help.f.switch': '선수 바꾸기 (수비할 때)',
  'help.barge.football': '어깨치기: 공 없이 달리면서 {B} (상대 옆에서 부딪히면 잘 넘어뜨립니다)',
  'help.slide.football': '슬라이딩 태클: 공 없이 {LOB} (스틱 쪽으로, 상대 정면이나 옆에서)',
  'help.sprintTip': '달리기: {RUN} 빨리 달립니다. 체력 막대가 줄어들면 잠깐 쉬세요',
  'help.switchTip': '선수 바꾸기: {SW} (설정에서 수동, 반자동, 자동을 고릅니다)',
  'help.tip.football': '타격 {B}를 세 번 이으면 잽, 훅, 돌려차기. 선수 전환은 설정에서 수동, 반자동, 자동을 고릅니다. 상대 필살 슛에는 고리가 맞을 때 {S}를 눌러 골키퍼 필살 세이브, 격돌에서는 연타(쏜 쪽 {A}, 골키퍼 쪽 {S}). 궁극기는 {S}와 {A}를 함께 눌러도 나갑니다.',
});
