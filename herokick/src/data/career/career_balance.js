// src/data/career/career_balance.js — 도전 모드의 모든 숫자 (docs/CAREER_SPEC.md 16.5). 담당 career.
//# allFunctionsCalledOnLoad
// 자세한 말: docs/career/WHY.md 21

/** 능력치 13개의 순서 (4.1 의 표 순서). (WHY nrgw) */
export const ATTRS = Object.freeze(['footR', 'footL', 'dribble', 'shotPower', 'shotAcc', 'heading', 'pass', 'speed', 'stamina', 'tackle', 'strength', 'keeper', 'touch']);

export const ROLES = Object.freeze(['FW', 'MF', 'DF', 'GK']);

const SOFT_UP = { ovr: -8, opp: { speed: -3, shot: -3, pass: -3, defense: -3, power: -1.5 } };
const SOFT_TOP = { ovr: -9, opp: { speed: -3.5, shot: -3.5, pass: -3.5, defense: -3.5, power: -1.5 } };
const SOFT = { ovr: -4, opp: { speed: -1.5, shot: -2, pass: -2, defense: -2, power: -1 } };      // '조금 쉽게' 의 권역부터 (opts.soft). SOFT_UP 은 컵케이크, SOFT_TOP 은 케이크

export const CB = {
  create: {                                     // 3.4 – 3.8
    base: 30, points: 60, perAttr: 15, cap: 60, keeperOther: 10,
    h: [160, 200], w: [-12, 18],                // 키(cm), 몸무게 − 기준(kg)
    wBase: { minus: 100, mul: 0.9 },            // 기준 몸무게 = (키 − 100) × 0.9
    build: { perKg: 0.012, min: 0.86, max: 1.22 },
    ageStart: 17,
    name: { ko: 8, en: 12, enMin: 2, back: 10 },   // 이름 글자 수 (3.2)
    no: { FW: 9, MF: 8, DF: 4, GK: 1 },         // 프리셋의 등 번호
    random: { h: [164, 194], hGK: [182, 198], w: [-8, 12], no: [1, 30], foot: ['R', 'R', 'R', 'L', 'B'] },   // 무작위 선수
    foot: { R: [56, 24], L: [24, 56], B: [43, 43] },   // [오른발, 왼발]
    role: {                                     // 3.5 기본 보정 (합 0)
      FW: { shotPower: 6, shotAcc: 6, dribble: 3, heading: 2, speed: 2, pass: -3, stamina: -2, strength: -2, touch: -4, tackle: -8 },
      MF: { pass: 7, touch: 5, stamina: 4, dribble: 3, shotAcc: 1, speed: -1, shotPower: -2, tackle: -4, heading: -5, strength: -8 },
      DF: { tackle: 8, strength: 6, heading: 5, stamina: 2, speed: -1, shotPower: -2, dribble: -5, touch: -6, shotAcc: -7 },
      GK: { keeper: 10, pass: 2, strength: 2, heading: 2, stamina: -2, speed: -4, tackle: -4, dribble: -6, shotAcc: -6 },
    },
    height: [                                   // 3.6: 이 키(cm)까지. f = 필드 선수, g = 골키퍼
      { to: 167, f: { dribble: 5, speed: 3, touch: 2, heading: -7, strength: -3 }, g: { speed: 3, pass: 2, touch: 2, keeper: -4, heading: -3 } },
      { to: 175, f: { dribble: 3, speed: 1, touch: 1, heading: -4, strength: -1 }, g: { speed: 1, pass: 1, touch: 1, keeper: -2, heading: -1 } },
      { to: 183, f: {}, g: {} },
      { to: 191, f: { heading: 4, strength: 1, dribble: -3, speed: -2 }, g: { keeper: 2, heading: 2, strength: 1, dribble: -3, speed: -2 } },
      { to: 200, f: { heading: 7, strength: 3, dribble: -5, speed: -4, touch: -1 }, g: { keeper: 4, heading: 3, strength: 3, dribble: -5, speed: -4, touch: -1 } },
    ],
    weight: [                                   // 3.6: 몸무게 − 기준이 이 값(kg)까지. id 는 체격 이름의 글자 열쇠
      { to: -6, id: 'thin', m: { stamina: 5, speed: 2, strength: -5, shotPower: -2 } },
      { to: -2, id: 'slim', m: { stamina: 3, speed: 1, strength: -3, shotPower: -1 } },
      { to: 3, id: 'normal', m: {} },
      { to: 9, id: 'solid', m: { strength: 3, shotPower: 2, tackle: 1, stamina: -4, speed: -2 } },
      { to: 18, id: 'big', m: { strength: 6, shotPower: 3, tackle: 2, stamina: -7, speed: -4 } },
    ],
    // 1.5배 체격표 (GROW_SPEC 2.6, SHIP.body) … (WHY ruht)
    height2: [
      { to: 167, f: { dribble: 8, speed: 5, touch: 3, heading: -11, strength: -5 }, g: { speed: 5, pass: 3, touch: 3, keeper: -6, heading: -5 } },
      { to: 175, f: { dribble: 4, speed: 2, touch: 2, heading: -6, strength: -2 }, g: { speed: 1, pass: 2, touch: 2, keeper: -3, heading: -2 } },
      { to: 183, f: {}, g: {} },
      { to: 191, f: { heading: 6, strength: 2, dribble: -5, speed: -3 }, g: { keeper: 3, heading: 3, strength: 2, dribble: -5, speed: -3 } },
      { to: 200, f: { heading: 11, strength: 5, dribble: -8, speed: -6, touch: -2 }, g: { keeper: 6, heading: 5, strength: 5, dribble: -8, speed: -6, touch: -2 } },
    ],
    weight2: [
      { to: -6, id: 'thin', m: { stamina: 8, speed: 3, strength: -8, shotPower: -3 } },
      { to: -2, id: 'slim', m: { stamina: 5, speed: 2, strength: -5, shotPower: -2 } },
      { to: 3, id: 'normal', m: {} },
      { to: 9, id: 'solid', m: { strength: 5, shotPower: 3, tackle: 1, stamina: -6, speed: -3 } },
      { to: 18, id: 'big', m: { strength: 9, shotPower: 5, tackle: 3, stamina: -11, speed: -6 } },
    ],
    presets: [                                  // 3.8 빠른 시작. 포인트는 지금 경기에 다 들어가는 능력치에만 준다 (soon 의 넷은 뺐다)
      { id: 'striker', role: 'FW', foot: 'R', h: 182, w: 76, pts: { shotPower: 15, shotAcc: 15, speed: 10, dribble: 10, strength: 10 }, look: { skin: 2, hair: 2, hairCol: 0 } },
      { id: 'winger', role: 'FW', foot: 'L', h: 168, w: 56, pts: { speed: 15, dribble: 15, shotAcc: 10, touch: 10, shotPower: 10 }, look: { skin: 2, hair: 4, hairCol: 2 } },
      { id: 'passer', role: 'MF', foot: 'R', h: 176, w: 70, pts: { pass: 15, touch: 15, dribble: 10, shotAcc: 10, speed: 10 }, look: { skin: 1, hair: 5, hairCol: 1 } },
      { id: 'allround', role: 'MF', foot: 'B', h: 178, w: 73, pts: { pass: 10, dribble: 10, tackle: 10, touch: 10, shotPower: 10, speed: 10 }, look: { skin: 3, hair: 0, hairCol: 0 } },
      { id: 'stopper', role: 'DF', foot: 'R', h: 188, w: 88, pts: { tackle: 15, strength: 15, speed: 10, pass: 10, touch: 10 }, look: { skin: 3, hair: 1, hairCol: 0 } },
      { id: 'keeper', role: 'GK', foot: 'R', h: 192, w: 88, pts: { keeper: 15, pass: 15, strength: 10, speed: 10, touch: 10 }, look: { skin: 2, hair: 3, hairCol: 1 } },
    ],
    closed: ['GK'],                             // 만들 때 고를 수 없는 포지션: 골키퍼는 조종을 붙들어 두는 S-11(CA2)이 들어오면 비운다. 전에 만든 골키퍼는 그대로 뛴다
    look: { skin: [1, 5], hair: 12, hairCol: 8, face: 10, beard: 4, boots: 6, acc: 4, brow: 3, sock: 3, tint: 4 },   // 고를 수 있는 만큼 (8.1 의 표 순서. skin 만 1부터). face 7~10 · beard 3 과 뒤의 넷은 SHIP.names 의 외형 방이 연다 (GROW_SPEC 6.10)
  },

  // 3.5 의 종합 능력 가중치 (합 1)
  ovr: {
    FW: { shotAcc: 0.20, shotPower: 0.18, dribble: 0.14, speed: 0.14, heading: 0.10, touch: 0.10, pass: 0.08, strength: 0.06 },
    MF: { pass: 0.22, touch: 0.16, dribble: 0.14, stamina: 0.12, speed: 0.10, shotAcc: 0.10, tackle: 0.08, shotPower: 0.08 },
    DF: { tackle: 0.24, strength: 0.18, heading: 0.14, speed: 0.12, pass: 0.12, stamina: 0.10, touch: 0.10 },
    GK: { keeper: 0.55, pass: 0.15, strength: 0.10, heading: 0.10, speed: 0.10 },
  },
  // 4.2 의 A: 능력치 13개를 지금의 6 능력치로 접는 무게. defense 는 필드 선수와 골키퍼가 다르다
  fold: {
    speed: { speed: 0.85, stamina: 0.15 }, power: { strength: 0.7, heading: 0.3 }, shot: { shotPower: 0.6, shotAcc: 0.4 },
    pass: { pass: 1 }, tech: { dribble: 0.5, touch: 0.5 }, defense: { tackle: 1 }, keeper: { keeper: 1 },
  },
  // 15.4 S-15 '눌러 쓰는 눈금' s = 2 + 0.08a. by = 따로 쓰는 눈금 [바탕, 기울기] … (WHY 22)
  scale: { soft: true, softBase: 2, softMul: 0.08, by: { shot: [4.2, 0.058], pass: [4.2, 0.058] } },
  // 내 선수만 받는 덤 (M3 '크면 이긴다'): 접은 능력치가 from 이면 0, full 에서 가장 크고(by 의 값) … (WHY 23)
  meScale: { from: 30, full: 60, top: 99, by: { speed: 1.8, power: 1.8, shot: 1.4, pass: 1.4, tech: 1.8, defense: 1.8 } },
  // 에이스 효과 (M3): 내 종합 능력이 그 리그의 가운데보다 높은 만큼(from 에서 0, full 에서 by 의 값) 동료 넷도 잘 뛴다
  // (보통 사람 대신, 권역 168판씩: 포인트를 쓴 선수 90%, 하나도 안 쓴 선수 89%)
  ace: { from: 0, full: 16, by: { speed: 2.2, shot: 1, pass: 1, tech: 1, defense: 1, power: 1 } },
  soon: [],                                     // 다 들어가지 않는 능력치 (4.2). 화면에서는 맨 뒤에 놓는다. 11.1 부터 열셋이 모두 들어간다
  locked: [],                                   // 포인트를 줄 수 없고 추천에서도 빠지는 능력치. SHIP.body 와 함께 비웠다 (11.1)

  xp: {                                         // 4.3
    maxLv: 60, need: [45, 7.5, 0.02],
    base: 30, rate: 10, rateFrom: 5, rateMax: 5, contrib: 0.8, win: 6, draw: 2, mission: 12,
    ap: 4, apFive: 3,
  },
  caps: { attrBase: 60, attrPerLv: 0.7, attrMax: 99, bank: 1 },   // 4.5. bank = 상한에 막혔을 때 쌓아 두는 레벨 몫
  train: {                                      // 4.4
    grade: { S: 60, A: 45, B: 30, C: 15 }, sub: 0.5,
    need: [[60, 100], [80, 150], [100, 220]],   // 능력치가 이 값보다 작으면 이만큼
    stack: 5, paid: 1.5,                        // 특별 훈련 = 그 단계 수당 W 의 1.5배
    drills: [                                   // CA1: 자동 훈련 4종
      { id: 'tr_run', main: 'speed', sub: 'dribble' },       // 지구력이 풀려도 sub 는 드리블로 둔다: 돌리면 하던 사람의 드리블이 그날부터 덜 자란다. 지구력은 포인트와 훈련장(d_save)으로 자란다 (GROW_SPEC 4.10)
      { id: 'tr_pass', main: 'pass', sub: 'touch' },
      { id: 'tr_shot', main: 'shotPower', sub: 'shotAcc' },
      { id: 'tr_tackle', main: 'tackle', sub: 'strength' },
    ],
    first: { FW: 'tr_shot', MF: 'tr_pass', DF: 'tr_tackle', GK: 'tr_pass' },   // 처음 골라 둔 종목
  },
  // 훈련장의 상 (GROW_SPEC 4.3 · 4.14). (WHY dvph)
  hand: {
    gain: [10, 20, 30], sub: 0.5, cap: 30, coin: 10, max: 9999,
    drills: {
      d_aim: { up: ['shotAcc', 'weak'], medal: [680, 1140, 1340], from: 4 }, d_slalom: { up: ['speed', 'dribble'], medal: [560, 670, 840], from: 4 },
      d_volley: { up: ['heading', 'shotPower'], medal: [620, 980, 1150], from: 5 }, d_wall: { up: ['touch', 'pass'], medal: [860, 1020, 1240], from: 4 },
      d_steal: { up: ['tackle', 'strength'], medal: [600, 960, 1060], from: 4 }, d_duel: { up: ['dribble', 'shotAcc'], medal: [360, 550, 740], from: 4 },
      d_ring: { up: ['pass', 'touch'], medal: [850, 1540, 1920], from: 4 }, d_save: { up: ['stamina', 'strength'], gk: ['keeper', 'strength'], medal: [190, 640, 850], from: 5 },
    },
  },
  shop: { boots: 60, resetPerLv: 20 },          // 코인 쓸 곳: 축구화 색 하나, 포인트 초기화 = 레벨 × 20

  // opp = 상대 다섯의 sim 능력치에 더하는 값 … (WHY qhaq)
  tiers: [
    { n: 7, cup: 0, half: 60, ai: 'easy', ovr: [24, 32], opp: { speed: -0.7, shot: -1, defense: -1 }, W: 30, crowd: [0, 30], xf: 1.0, g: 0.7, pcap: 12, lvCap: 8, pneed: 0 },
    { n: 7, cup: 0, half: 60, ai: 'normal', ovr: [29, 37], opp: { speed: -1.5, shot: -0.75, defense: -0.75 }, W: 45, crowd: [80, 300], xf: 1.2, g: 0.9, pcap: 20, lvCap: 14, pneed: 4 },
    { n: 7, cup: 2, half: 60, ai: 'normal', ovr: [34, 42], opp: { speed: -1.75, shot: -1, defense: -1 }, W: 70, crowd: [300, 900], pitch: 'grass', xf: 1.45, g: 1.0, pcap: 28, lvCap: 20, pneed: 10 },
    { n: 7, cup: 2, half: 90, ai: 'normal', ovr: [39, 48], opp: { speed: -1.25, shot: -0.75, defense: -0.75 }, W: 100, crowd: [800, 2500], pitch: 'grass', xf: 1.75, g: 1.0, pcap: 36, lvCap: 26, pneed: 18 },
    { n: 11, cup: 2, half: 90, ai: 'normal', mix: 0.15, ovr: [45, 55], opp: { speed: -1.75, shot: -1, defense: -1 }, W: 150, crowd: [1000, 8000], pitch: 'grass', goals: 1.85, xf: 2.1, g: 0.9, pcap: 46, lvCap: 33, pneed: 26 },
    { n: 11, cup: 2, half: 90, ai: 'normal', mix: 0.2, ovr: [53, 64], opp: { speed: -1.4, shot: -0.8, defense: -0.8 }, W: 240, crowd: [5000, 30000], pitch: 'grass', goals: 1.85, xf: 2.5, g: 0.9, pcap: 58, lvCap: 40, pneed: 36 },
    { n: 7, cup: 2, half: 120, ai: 'hard', ovr: [60, 70], W: 380, crowd: [8000, 40000], xf: 2.9, g: 1.0, pcap: 68, lvCap: 46, pneed: 44 },
    { n: 7, cup: 2, half: 120, ai: 'hard', ovr: [67, 79], W: 520, crowd: [8000, 60000], xf: 3.3, g: 1.0, pcap: 80, lvCap: 52, pneed: 56 },
    { n: 7, cup: 2, half: 120, ai: 'legend', ovr: [76, 90], W: 800, crowd: [25000, 80000], xf: 3.8, g: 1.0, pcap: 100, lvCap: 60, pneed: 70 },
  ],
  opts: { diffOvr: 4, easyOpp: { speed: -1.5, shot: -2, pass: -2, defense: -2, power: -1 }, soft: [{ ovr: -2, opp: { speed: -0.75, shot: -1, pass: -1, defense: -1, power: -0.5 } }, SOFT, SOFT, SOFT, SOFT_UP, SOFT_TOP], lengths: [0.75, 1, 1.5], lengthStep: 10, minHalf: 30, lossAdvice: 2, lossBig: 3, winAdvice: { run: 3, by: 2 } },   // 5.1 선택지, 16.3 의 조언. easyOpp · soft = '쉬움' · '조금 쉽게' 가 상대에게 더 거는 값(tiers[].opp 와 같은 모양, soft 는 단계마다). 판단과 보상은 '보통' 그대로다. 절반만 내리면 서툰 봇의 승률이 '보통' 과 거의 같았다. 동네는 상대의 판단이 이미 가장 낮아 절반이다
  styleFrom: 2,                                 // 이 단계부터 상대 구단에 색깔이 있다 (club_style.js · POLISH_SPEC 6.3)
  forfeit: { goals: 3, rate: 4 },               // 13.4 의 9: 경기 포기는 0 대 3. 경험치 · 수당 · 인기도는 없다

  rate: {                                       // 6.2. 횟수는 모두 60초 반으로 바꾼 값
    min: 4, max: 10, clash: 0.3, dodge: 0.2, line: 0.3, lone: 0.2, win: 0.3, loss: -0.3,      // line 골라인에서 걷어냄 · lone 1대1을 막음 (내 선수)
    FW: { base: 5.5, g: 1.0, a: 0.6, st: 0.25, kd: 0.15, sv: 0, p: 0.02, miss: -0.15, conc: 0 },
    MF: { base: 5.5, g: 1.0, a: 0.7, st: 0.30, kd: 0.15, sv: 0, p: 0.03, miss: -0.10, conc: -0.05 },
    DF: { base: 5.85, g: 1.2, a: 0.8, st: 0.60, kd: 0.45, sv: 0, p: 0.03, miss: -0.10, conc: -0.30 },
    GK: { base: 7.5, g: 1.5, a: 1.0, st: 0.30, kd: 0, sv: 0.45, p: 0.02, miss: 0, conc: -1.2 },
    contribMax: 20, concFrom: 2,                // 기여의 실점 항 = max(0, 2 − 팀 실점)
    contrib: {
      FW: { ga: 11, p: 1 / 3, st: 1, cl: 2 }, MF: { ga: 11, p: 1 / 3, st: 1.5 },
      DF: { st: 9, kd: 5, ga: 10, conc: 3 }, GK: { sv: 4.5, conc: 6, cl: 3 },
    },
    // 단계마다의 보정: tune[단계][포지션] = [평점 바탕에 더하기, 기여에 곱하기]. 값은 real_sim.mjs --fit. 없는 단계는 [0, 1]
    tune: [
      { FW: [0.02, 0.9], MF: [0.29, 1.4], DF: [0.22, 1.04], GK: [-0.55, 1] },
      { FW: [0.27, 1.11], MF: [0.3, 1.3], DF: [0.6, 1.6], GK: [-0.36, 1.02] },
      { FW: [0.39, 1.09], MF: [0.36, 1.3], DF: [0.58, 1.42], GK: [-0.36, 1.04] },
      { FW: [0.18, 0.93], MF: [0.31, 1.22], DF: [0.52, 1.47], GK: [-0.24, 1.01] },
      { FW: [0.32, 1.05], MF: [0.27, 1.15], DF: [0.54, 1.55], GK: [-0.29, 0.99] },
      { FW: [0.32, 1.03], MF: [0.29, 1.15], DF: [0.56, 1.58], GK: [-0.21, 0.99] },
    ],
  },
  pop: {                                        // 6.1
    contrib: 0.06, mvp: 1.0, win: 0.3, special: 0.3, mission: 0.5, over: 0.25, max: 100,
    title: 3, seasonMvp: 3, eliteOver: 8, koreaTitleCut: 6,
  },
  rep: {                                        // 6.2 · 6.3
    rateFrom: 5.5, rateMul: 14, rank: [12, 8, 5], rankHalf: 2, missionMul: 2, missionMax: 10,
    up: 38, skip: 66, same: 30, relief: 5, floor: 23, showFrom: 3, noSkipAbroad: [4, 5], past: 8,      // past = 지난 시즌의 줄(순위 · 평점)만으로 평판을 어림할 때 기여와 미션의 몫
  },
  pay: {                                        // 6.4
    win: 0.5, draw: 0.2, contrib: 0.005, contribMax: 0.10, mvp: 0.25, mission: [0.25, 0.4, 0.7],       // 미션의 코인: 쉬움 · 보통 · 도전 (수당의 배수)
    sign: 4, rank: [8, 4, 2], loyal: 0.10, loyalMax: 2, topHalf: 0.10, feeMul: 40,
  },
  // 6.5 스페셜 미션 (career/quest.js). (WHY 26)
  quest: { first: [1, 2, 3], gap: [2, 3, 4], day: 2, fresh: 8, keep: 12, again: 3, step: 0.4, coupons: 3 },
  quick: {                                      // 5.3
    g: 1.5, halfRef: 60, k: 0.30, ovrDiv: 10, home: 1.5, tieK: 0.6, aiMul: { easy: 0.8, normal: 1.0, hard: 0.65, legend: 0.6 },
    drift: 2, maxGoals: 15,
  },
  table: { win: 3, draw: 1 },
  mvpRace: { base: 6.7, perOvr: 0.04, spread: 0.42, win: 0.6 },      // 시즌 최우수 선수를 겨룰 다른 구단 간판 선수의 평균 평점 (5.4): 기본 + OVR 차 + 승률 − 0.5 + 흔들림
  leaders: { goal: [0, 0.07, 0.2, 0.4, 0.33], assist: [0.02, 0.18, 0.42, 0.2, 0.18], assisted: 0.75, show: 10 },   // 다른 구단의 골 · 도움을 칸(GK DF MF FW FW)에 나눠 주는 무게

  gen: {                                        // 8.3
    spread: 8, shape: 0.6, slot: 2,             // spread 능력치 흩기 ± · shape 포지션 모양의 세기 · slot 팀 안에서 선수마다의 OVR 차이 ±
    floor: { speed: 30, pass: 30 }, keeperFloor: 35, keeperOther: 10, min: 5, max: 95,
    foot: { base: 40, perOvr: 0.5, min: 45, max: 90, weak: 25, both: 0.12, bothCut: 8, left: 0.25 },
    height: { mean: { GK: 186, DF: 182, MF: 176, FW: 178 }, sd: 6 },
    build: { mean: { GK: 1.03, DF: 1.05, MF: 0.99, FW: 1.0 }, sd: 0.06 },
    redraw: 8,
    senior: [0.65, 0.35],                       // 단계마다 '어른 이름' 묶음에서 뽑는 비율 (동네 0.65, 권역 0.35, 그 위 0)
    look: {                                     // 한국 선수의 무작위 외형 무게. 어느 칸도 0 이 아니다 (피부 톤 4% · 머리 2% 이상)
      skin: [24, 48, 18, 6, 4], hair: [16, 8, 12, 6, 8, 8, 7, 6, 8, 8, 6, 7], hairCol: [58, 20, 9, 4, 2, 3, 2, 2], face: [20, 18, 18, 16, 15, 13],
      beard: [78, 14, 8], boots: [30, 22, 16, 12, 10, 10],
    },
    numbers: { GK: [1, 21, 31], DF: [4, 3, 5, 2, 15], MF: [8, 6, 7, 14, 16], FW: [9, 10, 11, 17, 18, 19] },
    styles: ['fist', 'kick'],
  },
  news: { keep: 60, avoid: 2 },                 // avoid = 바로 앞 몇 장과 같은 제목 틀은 피한다
  clock: { play: 1.45, extra: 75 },             // 한 판에 걸리는 시간 어림 = 반 길이 × 2 × play + extra 초 (5.2)
  // 예상 관중: 두 팀의 순위(pull), 그날의 우연(wobble) … (WHY knaq)
  crowd: { pull: 0.6, wobble: 0.15, rival: 0.15, last: 0.15 },
  venue: { pitch: 'dirt' },                     // CA1 은 늘 지금의 흙 구장 (경기장 등급은 CA4)

  // 15.4 의 문과 미션 달성률의 범위(쉬움 · 보통 · 도전, 스페셜 special). slack = 잴 때의 흔들림. human = AI 와 사람 대신이 벌어져도 되는 %p. longEasy = 긴 경기에서 범위보다 쉬워도 되는 %p. winBy = 단계마다의 승률. real_sim.mjs --gate 가 잰 값(measured.json)을 여기에 댄다. 골은 60초 반 한 판의 두 팀의 합, 나머지는 %
  // abil = 기술과 필살기를 든 선수의 문 (docs/SHOP_SPEC.md 10.4): up 은 기술 없이보다 오른 승률(%p), top 은 묶음마다의 천장(%)
  gates: { abil: { up: 8, top: { gift: 80, light: 78, play: 80, full: 80 } }, min: 112, goals: [2, 5], draw: 35, onTarget: 70, win: [55, 75], winBy: { 4: [58, 66], 5: [52, 62] }, diff: 2, spread: 0.15, mission: [[55, 85], [35, 60], [20, 40]], special: [25, 50], slack: 3, human: 25, longEasy: 20 },
};

export default CB;
