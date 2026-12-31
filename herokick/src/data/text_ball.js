// src/data/text_ball.js — 경기 공 고르기 줄의 글자 (FOOTBALL2 6.3, P4). ui/screens/ballpick.js 만 들여온다.
//# allFunctionsCalledOnLoad
// 화면 글자는 보통 src/ui/text.js 에 두지만, 이 줄은 경기 설정 · 수련 화면에서 import() 로 받으므로(17.4절 1.2 MB 예산)
// 쓰는 모듈이 들여올 때 text.js 의 addText 로 더한다. 열쇠 · 쓰임은 text.js 와 같다 (opt.ball · opt.desc.ball 은 text.js 에 있다).

export const BALL_TEXT = Object.freeze({
  'opt.ball.next': '고른 공은 다음 경기부터 쓰입니다.',
});
