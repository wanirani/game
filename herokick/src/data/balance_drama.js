// src/data/balance_drama.js — BALANCE 의 `drama`: 골문 앞과 막판의 규칙이 쓰는 숫자 전부 (POLISH_SPEC 2장 · 3장). 담당 sim (골문 묶음).
//# allFunctionsCalledOnLoad
//
// 경기를 바꾸는 규칙은 sim/drama.js 의 dramaOf(match, '토막') 으로만 읽는다. 꺼진 경기에서는 null 이고 난수를 하나도 더 뽑지 않는다.
//   on       보통 경기의 처음 값 (options.drama 를 정하지 않았을 때)
//   career   도전 모드(options.mySlot 이 있는 경기)의 처음 값: 참(모두) · 거짓 · 켤 토막의 목록. 네 리그를 다시 재고 시험판 9 부터 참이다. 그 앞에는 ['thud', 'bare'] 였다 (11.4 의 마디 3)
//   토막마다 on 이 있다: 거짓이면 그 토막만 어느 경기에서나 꺼진다. on 이 없는 셋(alive · hold · lineClear)은 읽기만 하는 규칙이라 스위치를 보지 않는다
// 멈춤과 느림의 틱도 느낌 표(balance_feel.js)가 아니라 여기에 둔다: 느낌 표를 만지는 사람이 경기의 틱을 바꾸지 않게.
// 시간은 틱(1/60초), 거리는 m, 확률은 0–1, 빠르기는 m/s, 각도는 rad. 재어서 맞추는 사람은 골문 묶음 하나다.

export const BALANCE_DRAMA = {
  on: true, career: true,
  bare: { on: true, perfect: 0.25, good: 0.06, ok: 0.03, miss: 0 }, // 2.2 맨손의 고리: 등급마다 줄어드는 골 확률
  miss: {
    on: true, over: 0.45, tap: 0.35, press: 0.45, far: { from: 11, perM: 0.08, max: 0.45 },
    late: 0.4, ok: 0.3, max: 0.65, wide: [-0.12, 0.6], high: [0.02, 0.5, 0.6], err: 0.25, near: [5, 8],
  }, // 2.3 아까운 슛: 까닭마다의 확률(더해서 max 까지) · 밀려나는 자리 · near 안에서는 0
  spill: { on: true, cut: { perfect: 7, hard: 6 }, low: 0.3, ang: [0.6, 1.35], speed: [5, 8], up: [1.2, 2.6] }, // 2.4 흘린 공: cut 은 GK.hardShot.catchCut 을 대신한다 (더하지 않는다)
  recross: { on: true }, // 3.3 같은 공격에서 크로스를 거듭 올리지 않는다
  long: { on: true, from: 15, to: 22, room: 3, open: 0.35, chance: { easy: 0.35, normal: 0.2, hard: 0.2, legend: 0.2 }, aiOnly: 0.15, value: 0.75 }, // 3.3 컴퓨터의 중거리 슛
  overhead: { on: true, dist: 11, chance: 0.7, aiOnly: 0.3 }, // 3.3 컴퓨터의 오버헤드킥
  beat: { on: true, near: 1.1, minSpeed: 5.5, closing: 2, gap: 480 }, // 3.4 '제쳤다' 는 진짜로 제친 것만 (beat.real)
  last: { on: true, third: 1 / 3, maxDiff: 2 }, // 3.1 마지막 공격. 길이는 match.buzzer.maxExtendTicks
  thud: { on: true, perfectTackle: 6, blockOnTarget: 4, line: 6, finest: { front: 1.05, side: 1.92, gap: 1200 } }, // 2.5 · 3.2 모두의 멈춤만 (finest: combat.js)
  lineSlow: { on: true, scale: 0.4, ticks: 12 }, // 2.5 골라인의 느림 (SLOW_TAG.line · feel.slowRamp.line)
  hero: { on: true, dist: 16, lane: 3, twice: 150 }, // 2.7 1대1을 막음 · 연속 선방
  perfect: { on: true, speed: 1 }, // 2.9 퍼펙트 슛의 빠르기에 곱한다. 1 이면 지금과 같다
  alive: { ticks: 90, dist: 14, gap: 300, rebound: 240 }, // 2.6 살아 있는 공 · 튀어나온 공을 다시 찬 것으로 보는 틱
  hold: { near: 1.6, stick: 0.5 }, // 2.8 등지고 받기 (trap.press): 동료의 패스 · 등 뒤에 붙은 상대
  lineClear: { depth: 1.5, side: 0.3, within: 120, gap: 600 }, // 2.5 골라인에서 걷어냄 (사건 lineClear)
};
