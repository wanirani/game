// src/data/abilities.js — 도전 모드의 기술 12개: 판정의 수, 이름, 단추의 이름표, 붓글씨 글자, 색 (docs/SHOP_SPEC.md 4장). 담당 career.
//# allFunctionsCalledOnLoad
//
// 기술은 도전 모드의 선수에게만 있다 (def.abil · def.abilHand). 영웅과 다른 모드는 이 파일의 어떤 값도 만나지 않는다.
// 규칙은 src/sim/ability.js, 사고 고르고 키우는 일은 src/career/ability.js, 화면과 소리는 사건 'ability' 를 듣는 쪽이 한다.
// 값이 배열 셋이면 [1단계, 2단계, 3단계], 하나뿐이면 단계와 상관없다: atLevel(값, 단계) 로 읽는다. 시간은 틱(60분의 1초), 길이는 m, 각은 도.
//
//   한 줄: { id, cat, name, tag, price, need, lesson, word, color, … 수 }
//   cat     갈래: 'drib' 드리블 | 'shot' 슛 | 'play' 플레이. 칸은 갈래마다 하나다
//   tag     회피 단추에 뜨는 짧은 이름. '' 이면 단추 글자가 바뀌지 않는다
//   need    살 수 있는 조건 ['lv' 레벨 | 'm' 뛴 경기, 수]. 수업으로 배우면 보지 않는다
//   lesson  값 없이 배우는 수업의 id (data/career/loop.js LESSONS). '' 이면 코인으로만 산다
//   word    성공했을 때의 붓글씨. 글꼴을 만드는 도구(tools/pipeline/brush_font.mjs)가 읽을 글자이기도 하다

const deepFreeze = (o) => { for (const v of Object.values(o)) if (v && typeof v === 'object') deepFreeze(v); return Object.freeze(o); };

const WIN = [10, 12, 14];                                    // 누른 뒤 상대가 덤비면 '완벽'이 되는 틱. 균형을 맞출 때도 줄이지 않는다 (10.4)

export const ABILITIES = deepFreeze([
  // ── 드리블: 공을 가지고 회피 단추. 누른 틱에 시작하고 등급은 그 뒤에 정한다 ──
  // len 길이 · fwd 앞으로 · side 옆으로 · inv 손댈 수 없는 틱 · cd 성공한 뒤의 쿨다운(abCd) · open 끝나고 공이 열리는 틱
  { id: 'ab_phantom', cat: 'drib', name: '팬텀 드리블', tag: '팬텀', price: 320, need: ['lv', 3], lesson: 'T01', word: '팬텀!', color: '#B9A7FF',
    len: 18, fwd: 2.1, side: 0.95, sideEarly: 0.75, inv: [2, 12], cd: [90, 80, 70], win: WIN, open: { perfect: 0, good: 4 }, ball: { from: 1, to: 5, side: 0.7 } },   // sideEarly: 앞 절반에서 가는 옆 걸음의 몫. ball: 이 틱 동안 공이 다른 발로 미끄러진다
  { id: 'ab_step', cat: 'drib', name: '번개 헛다리', tag: '헛다리', price: 260, need: ['lv', 4], lesson: '', word: '속았지!', color: '#FFE14D',
    len: 20, fwd: 1.9, side: 1.0, inv: [2, 12], cd: [110, 100, 90], win: WIN, open: { perfect: 2, good: 6 }, stagger: 16, still: 2.0 },                                  // still: 이 안에 서 있는 상대에게는 언제나 '좋음' 이상
  { id: 'ab_burst', cat: 'drib', name: '치고 달리기', tag: '치달', price: 280, need: ['lv', 5], lesson: 'T05', word: '간다!', color: '#7CF0C8',
    len: 8, inv: null, cd: [200, 180, 160], loose: [10, 8, 6], push: 3.2, run: [40, 48, 56], runMul: 1.25, clear: { near: 2.6, ahead: 6 } },                             // 등급이 없다. push 공이 굴러가는 거리, clear: near 안에 아무도 없고 ahead 가 비었으며 달리는 중일 때
  { id: 'ab_roulette', cat: 'drib', name: '룰렛 턴', tag: '룰렛', price: 760, need: ['lv', 9], lesson: 'T11', word: '빙글!', color: '#FF9A3C',
    len: 26, fwd: 2.8, side: 0, inv: [2, 15], cd: [70, 60, 50], win: WIN, open: { perfect: [4, 2, 0], good: [4, 2, 0] }, ring: 1.5 },                                    // ring: 지나는 길의 이 안에 있는 모두에게 등급을 매긴다

  // ── 슛: 늘 누르던 대로 슛. speed 빠르기에 곱함, from 골문에서 이만큼 멀 때 ──
  { id: 'ab_cannon', cat: 'shot', name: '무쇠 발등', tag: '', price: 300, need: ['lv', 3], lesson: 'T02', word: '쾅!', color: '#FF6A3D',
    speed: [1.04, 1.06, 1.08], thru: 3, keep: [0.80, 0.83, 0.85] },                                                                                                      // 가득 모으거나 금색에서 뗀 슛. thru · keep 은 금색에서 뗀 슛만: 뚫는 몸의 수와 남는 빠르기
  { id: 'ab_banana', cat: 'shot', name: '바나나 슛', tag: '', price: 640, need: ['lv', 7], lesson: 'T06', word: '휘익!', color: '#FFD62E',
    speed: [1.03, 1.04, 1.05], spin: [1.20, 1.25, 1.30] },                                                                                                               // 감아차기
  { id: 'ab_knuckle', cat: 'shot', name: '춤추는 무회전', tag: '', price: 1600, need: ['m', 18], lesson: 'T13', word: '흔들!', color: '#BFE9FF',
    from: 16, read: [2, 3, 4], near: { from: 19, to: 24, aim: 1.65 } },                                                                                                // 금색에서 뗀 먼 슛. read: 골키퍼가 늦게 움직이는 틱. near: shot.knuckle.near 대신 쓰는 겨냥의 폭 — from m 까지 옆으로 aim m, to m 에 이르며 보통의 폭으로 (12.1)
  { id: 'ab_long', cat: 'shot', name: '중거리 한 방', tag: '', price: 1800, need: ['m', 34], lesson: '', word: '멀리서!', color: '#FF4F8B',
    from: 18, speed: [1.05, 1.07, 1.09], error: [0.80, 0.75, 0.70], reach: [3, 4.5, 6], read: [1, 2, 3] },                                                                                                    // error: 흔들림에 곱함. reach: 멀수록 좁아지는 금색 칸이 이만큼(m) 더 먼 데서부터 좁아진다. read: 골키퍼가 늦게 움직이는 틱 (12.1, sim/range.js)

  // ── 플레이: 따로 누를 것이 없다 ──
  { id: 'ab_cut', cat: 'play', name: '길목 가로채기', tag: '', price: 280, need: ['lv', 6], lesson: 'T04', word: '딱 걸렸어!', color: '#5CE1E6',
    reach: [0.12, 0.16, 0.20], fast: [1.06, 1.08, 1.10], guard: 12 },                                                                                                    // 상대 패스를 받는 거리에 더함, 받을 수 있는 공의 빠르기에 곱함, 뒤에 공을 지키는 틱
  { id: 'ab_clean', cat: 'play', name: '깨끗한 태클', tag: '', price: 660, need: ['lv', 7], lesson: 'T12', word: '깔끔!', color: '#8BE36B',
    reach: [0.12, 0.16, 0.20], whiff: [20, 15, 10], up: 4, hold: 0.45 },                                                                                                 // 빗나간 뒤 묶이는 틱(보통 30), up 먼저 일어나는 틱, hold 뺏은 공이 멈추는 발 앞의 거리
  { id: 'ab_through', cat: 'play', name: '낚싯줄 패스', tag: '', price: 680, need: ['lv', 9], lesson: 'T09', word: '받아!', color: '#C9F25A',
    error: [0.80, 0.70, 0.60], speed: [1.04, 1.06, 1.08], trap: [0.90, 0.86, 0.82], lane: 0.6 },                                                                         // 스루 패스. trap: 길에서 lane 밖에 선 상대가 공을 잡는 힘에 곱함
  { id: 'ab_head', cat: 'play', name: '떡메 헤딩', tag: '', price: 720, need: ['lv', 12], lesson: 'T08', word: '쿵!', color: '#FFB35C',
    jump: [5.35, 5.45, 5.55], window: [5, 5, 6], duel: [1, 1.5, 2], speed: 1.05 },                                                                                       // 고리가 줄어들 때의 헤딩. window: 완벽의 틱(±)
]);

/** 드리블 기술이 함께 쓰는 수 (4.3 · 4.4). plain 은 보통 스핀과 똑같아야 한다: 산 기술이 보통 스핀보다 나빠지는 자리는 없다 */
export const AB_MOVE = deepFreeze({
  aim: { coneDeg: 60, range: 3.4 },                          // 팬텀 · 헛다리가 맞는 때: 앞을 보고 왼쪽 오른쪽 60° 안, 이 거리 안의 상대 (골키퍼와 누운 사람은 뺀다)
  lunge: { reach: 1.25, closing: 1 },                        // 덤볐다: 슬라이딩 · 타격 · 어깨치기, 또는 이 거리에서 이 빠르기(m/s) 이상으로 다가옴
  near: 2.0,                                                 // 이 안으로 가까워졌으면 '좋음'
  after: 6,                                                  // 효과는 아무리 빨라도 이 틱에 들어간다
  perfect: { stagger: 20, beaten: 36, run: 24, runMul: 1.25, guard: 16 },
  good: { beaten: 24, slowTicks: 30, slowMul: 0.8 },
  plain: { inv: [2, 12], open: 8, cd: 40, stamina: 14 },
  turnDeg: [20, 160], land: 1.8,                             // 스틱이 이 사이의 옆을 가리키면 그쪽, 아니면 내리는 자리의 이 안에 다른 수비가 없는 쪽. 같으면 오른쪽
  again: { ticks: 1200, win: 4 },                            // 같은 상대에게 이 안에 다시 쓰면 win 이 이만큼 줄고 완벽이 좋음이 된다
  slow: { scale: 0.45, ticks: 14, gap: 300 },                // 완벽일 때의 느린 장면. gap 에 한 번
  label: { range: 3.4, hold: 20 },                           // 단추의 이름표: 앞 range 안에 상대가 있을 때, 한번 바뀌면 hold 틱은 그대로
});

export const AB_LIMIT = deepFreeze({ read: 4, speed: 1.09 });                    // 골키퍼의 늦어짐(틱)과 슛의 빠르기(배)는 어떤 짝에서도 이것을 넘지 않는다

/** AI 가 쓰고 막는 때 (4.9). 난수는 rng.ai 만, 기술을 가진 선수가 공을 가졌을 때만 부른다 */
export const AB_AI = deepFreeze({ use: { mul: 0.96, max: 0.9, range: 2.6, tell: 6 }, keep: 2.6, fooled: { easy: 0.9, normal: 0.7, hard: 0.45, legend: 0.25 } });

export const AB_CATS = deepFreeze(['shot', 'drib', 'play']);
export const AB_HAND = deepFreeze({ cats: ['shot', 'drib'], level: 1 });        // 내가 움직이는 동료가 쓰는 갈래와 단계 (def.abilHand)
export const AB_SLOT = deepFreeze({ shot: 3, drib: 3, sp: 5, play: 6 });        // 칸이 열리는 레벨. sp 는 필살기
export const AB_GROW = deepFreeze({ at: [0, 5, 15], perMatch: 3 });             // 성공한 횟수 → 단계. 한 기술은 한 경기에 perMatch 번까지만 센다

const BY = new Map(ABILITIES.map((x) => [x.id, x]));
export const abilityOf = (id) => BY.get(id) || null;
export const abilitiesOf = (cat) => ABILITIES.filter((x) => x.cat === cat);
export const atLevel = (v, level) => (Array.isArray(v) ? v[Math.max(1, Math.min(3, level)) - 1] : v);

/** 회피 단추의 이름표 'hint.ab.<id>' (hint.c 가 'ab' 일 때 hint.ab 의 것) */
export const TEXT_ABIL = Object.freeze(Object.fromEntries(ABILITIES.filter((x) => x.tag).map((x) => ['hint.ab.' + x.id, x.tag])));
