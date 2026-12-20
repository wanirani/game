// src/data/text_notices.js — 경기 중 칭찬 팝업 · 연습 힌트 (FEEL F-17 · F-30) 와 결과 화면 아케이드 기록 (F-38) 글자. 담당 feel-build 소리 · HUD.
// 타이틀에서 받지 않아도 되므로(17.4절 1.2 MB 예산) 쓰는 모듈(ui/notices.js · ui/resultfx.js)이 들여올 때 text.js 의 addText 로 더한다.

export const NOTICE_TEXT = Object.freeze({
  'banner.perfect': '퍼펙트!',
  'banner.volley': '발리!',
  'banner.header': '헤딩!',
  'banner.save': '선방!',
  'banner.superSave': '슈퍼 세이브!',
  'banner.smother': '덮쳤다!',
  'banner.post': '골대!',
  'banner.nearMiss': '아깝다!',
  'banner.niceTackle': '깔끔한 태클!',
  'banner.perfectTackle': '완벽한 태클!',
  'banner.oneTouch': '원터치!',
  'banner.breakaway': '역습!',
  'banner.chain': '패스 ×{n}',
  'banner.chainGoal': '{n}연속 패스 골!',
  'banner.hatTrick': '해트트릭!',
  'banner.speed': '{v} km/h',
  'banner.best': '최고 기록!',
  'banner.golden': '골든골',
  'banner.oneOnOne': '1대1!',
  'practice.early': '빨랐다!',
  'practice.late': '늦었다!',
  'practice.earlySub': '조금 더 모아서',
  'practice.lateSub': '조금 일찍 떼기',
  'practice.perfect': '퍼펙트 {n}/10',
  'practice.tip': '막대가 금빛일 때 떼면 강슛',
});

export const RESULT_TEXT = Object.freeze({
  'result.best': '신기록!',
  'result.arcade.speed': '최고 슛 속도',
  'result.arcade.perfect': '퍼펙트 슛',
  'result.arcade.saves': '슈퍼 세이브',
  'result.arcade.chain': '최장 연속 패스',
  'result.arcade.kmh': '{v} km/h',
});
