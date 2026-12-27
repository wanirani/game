// src/gfx/chars/styleform.js — 스타일 상점의 슛 폼 · 드리블 스타일 (그림 전용). 담당 gfx-chars.
//# allFunctionsCalledOnLoad
// 바탕 클립 위에 얹는 자세의 표다. 재생은 motion.js 의 _style, 묻는 곳은 stylemove.js (STYLE_SPEC 1.3 · 1.4 · 부록 B · C).
//
// 각은 도, 오른발(슛) · 왼쪽으로 속이기(드리블) 기준이다. 반대쪽은 motion.js 가 L ↔ R 을 바꾸고 y · z 를 뒤집어 만든다.
//   chest 는 허리 · 가슴 세 뼈에 나눠 얹고, dy 는 엉덩이 높이에 대한 비율이다 (motion.js 가 발을 제자리에 두고 골반만 옮긴다).
//   hit(발이 공에 닿는 순간)에는 골반과 다리를 넣지 않는다: 찬 발이 공에 닿는 자리가 어긋난다. 물건을 더할 때도 지킨다.

/** 자세가 쓰는 뼈의 차례. 셋째 뒤로는 왼쪽 · 오른쪽이 짝이다 */
export const POSE_BONES = Object.freeze(['hips', 'chest', 'head', 'armL', 'armR', 'forearmL', 'forearmR', 'uplegL', 'uplegR', 'legL', 'legR']);

// 슛 폼: wind 모으는 자세 · wide 달리면서도 벌리는 다리 · hit · tail 찬 다리가 나가는 동안(다음 14틱) · hop 두 발이 뜨는 높이 · rest 그 뒤에 잠깐 남는 자세(없으면 tail 의 윗몸).
// 흰 번쩍임이 맞는 순간을 가리므로 폼은 그 앞(wind)과 뒤(tail → rest)의 윤곽으로 읽힌다: 아홉이 서로 다른 팔 모양을 갖는다
const SHOT = {
  // 짧은 다리로 콕: 팔꿈치를 옆구리에 붙이고 웅크린 채, 발만 짧게 내밀고 멈춘다
  sh_toe: { cad: 1.1, wind: { chest: [30, 0, 0], head: [-16, 0, 0], armL: [58, 0, 10], armR: [26, 0, -12], forearmL: [-80, 0, 0], forearmR: [-70, 0, 0], dy: -0.12, uplegL: [-14, 0, 0], legL: [26, 0, 0], uplegR: [-14, 0, 0], legR: [26, 0, 0] },
    hit: { chest: [2, 0, 0] },
    tail: { uplegR: [54, 0, 0], legR: [34, 0, 0], chest: [30, 0, 0], head: [-18, 0, 0], armL: [74, 0, 4], armR: [20, 0, 8], forearmL: [-70, 0, 0], forearmR: [-80, 0, 0], dy: -0.09 },
    rest: { dy: -0.15, chest: [32, 0, 0], head: [-20, 0, 0], uplegL: [-20, 0, 0], legL: [34, 0, 0], armL: [70, 0, 6], armR: [24, 0, -6], forearmL: [-76, 0, 0], forearmR: [-80, 0, 0] } },
  // 온몸으로: 오른팔을 뒤로 높이 뺀다
  sh_blast: { cad: 0.92, wind: { chest: [34, 0, 0], head: [-14, 0, 0], armL: [-40, 0, 26], armR: [78, 0, -30], forearmR: [20, 0, 0] },
    hit: { chest: [18, 0, 0], armL: [-30, 0, 30] },
    tail: { chest: [28, 8, 0], uplegR: [-28, 0, 0], armL: [-40, 0, 30], armR: [40, 0, -16], dy: 0.05 },
    rest: { chest: [26, 10, 0], head: [-14, 0, 0], armL: [-24, 0, 26], armR: [40, 0, -30] } },
  sh_zone: { cad: 1, wind: { chest: [-6, -36, 14], armL: [-74, 0, 20], armR: [34, 0, -36], forearmL: [18, 0, 0] },
    hit: { chest: [-6, -14, 10] },
    tail: { hips: [0, 24, 0], chest: [-12, -10, 18], uplegR: [6, 0, 28], armL: [0, 0, 40], armR: [0, 0, -44], head: [-8, 0, 0] },
    rest: { chest: [-14, -14, 20], armL: [14, 0, 30], armR: [24, 0, -54], head: [-6, 0, 0] } },
  // 힘을 뺀 채로: 두 손을 늘어뜨리고 윗몸을 세워 걷듯이, 차고 나서도 그대로 걸어간다
  sh_calm: { cad: 0.84, wind: { chest: [-32, 0, 0], head: [12, 0, 0], armL: [64, 0, -2], armR: [18, 0, 2], forearmL: [44, 0, 0], forearmR: [40, 0, 0] },
    hit: { chest: [-12, 0, 0], armL: [40, 0, -30], armR: [10, 0, 26] },
    tail: { chest: [22, 0, 0], uplegR: [56, 0, 0], legR: [-4, 0, 0], armL: [50, 0, -34], armR: [18, 0, 36], forearmL: [40, 0, 0], forearmR: [36, 0, 0], head: [-14, 0, 0] },
    rest: { chest: [-20, 0, 0], head: [8, 0, 0], armL: [66, 0, -10], armR: [14, 0, 14], forearmL: [50, 0, 0], forearmR: [40, 0, 0], uplegR: [20, 0, 0], legR: [-10, 0, 0] } },
  // 두 팔을 날개처럼
  sh_volley: { cad: 1, wind: { chest: [-10, 0, 20], armL: [16, 0, 84], armR: [10, 0, -84], forearmL: [24, 0, 0], forearmR: [20, 0, 0] },
    hit: { chest: [-10, 0, 12], armL: [-20, 0, 60], armR: [10, 0, -50] },
    tail: { hips: [0, 26, 20], chest: [-2, 8, 16], uplegR: [-10, 0, -18], armL: [-10, 0, 64], armR: [20, 0, -60] },
    rest: { chest: [-8, 10, 12], armL: [56, 0, 70], armR: [30, 0, -76], forearmL: [30, 0, 0], forearmR: [20, 0, 0] } },
  // 휘어 차기: 왼팔만 옆으로 높이 들고 공 쪽으로 기운다
  sh_bend: { cad: 1, wind: { chest: [4, -24, -24], armL: [-24, 0, 104], armR: [40, 0, -4], forearmL: [22, 0, 0] },
    hit: { chest: [2, -22, -24], armL: [-50, 0, 84], armR: [36, 0, -24] },
    tail: { hips: [0, 26, -8], chest: [6, 10, -22], uplegR: [-4, 0, 24], armL: [-20, 0, 70], armR: [44, 0, -30] },
    rest: { chest: [6, 16, -24], armL: [40, 0, 84], armR: [40, 0, -10], forearmL: [30, 0, 0] } },
  // 대포: 두 팔을 뒤로 빼고 깊이 웅크렸다가 두 발이 다 뜬다
  sh_cannon: { cad: 1.25, wind: { chest: [36, 0, 0], head: [-20, 0, 0], dy: -0.19, uplegL: [-24, 0, 0], legL: [40, 0, 0], armL: [86, 0, 16], armR: [58, 0, -16], forearmL: [30, 0, 0], forearmR: [10, 0, 0] },
    hit: { chest: [-12, -10, 0], armL: [-30, 0, 60], armR: [40, 0, -40] },
    tail: { chest: [-14, 14, 0], uplegR: [-34, 0, 0], legR: [-12, 0, 0], uplegL: [18, 0, 0], legL: [58, 0, 0], armL: [30, 0, 60], armR: [30, 0, -60] }, hop: 0.26,
    rest: { dy: -0.12, chest: [24, 0, 0], head: [-16, 0, 0], armL: [80, 0, 40], armR: [44, 0, -40] } },
  // 다리를 넓게 벌리고 가슴을 편 채 걸어와 짧게 찌르고, 그 자리에 못 박힌 듯 선다
  sh_stance: { cad: 0.92, wind: { chest: [-22, 0, 0], head: [8, 0, 0], dy: -0.05, armL: [52, 0, 40], armR: [6, 0, -40], forearmL: [40, 0, 0], forearmR: [34, 0, 0] }, wide: { uplegL: [0, 0, 15], uplegR: [0, 0, -15] },
    hit: { chest: [4, 0, 0] },
    tail: { chest: [22, 0, 0], head: [-10, 0, 0], uplegR: [52, 0, -8], legR: [-10, 0, 0], armL: [40, 0, 26], armR: [20, 0, -26], forearmL: [30, 0, 0], forearmR: [30, 0, 0] },
    rest: { dy: -0.13, chest: [-24, 0, 0], head: [8, 0, 0], uplegL: [0, 0, 27], uplegR: [0, 0, -27], armL: [50, 0, 72], armR: [14, 0, -72], forearmL: [30, 0, 0], forearmR: [26, 0, 0] } },
};

// 드리블. act = 속임 동작에서 발이 공에 하는 일: 'over' 공 위로 다리를 안에서 밖으로 돌린다(두 발이 한 번씩) · 'sole' 발바닥으로 끌어당긴다
//   guard = 가까운 상대 쪽 팔을 옆으로 뻗어 막는다 (그쪽이 바뀌면 자세가 뒤집힌다) · tap = 서서 공을 지킬 때 잔걸음의 높이 m
const DRIB = {
  dr_bull: { cad: 0.86, run: { chest: [46, 0, 0], head: [-34, 0, 0], armL: [54, 0, 38], armR: [54, 0, -38], forearmL: [-30, 0, 0], forearmR: [-30, 0, 0], dy: -0.12 },
    sway: { chest: [0, 8, 0] },
    idle: { chest: [32, 0, 0], head: [-20, 0, 0], armL: [44, 0, 22], armR: [44, 0, -22], forearmL: [-34, 0, 0], forearmR: [-34, 0, 0], dy: -0.05 },
    feint: { chest: [24, 34, -20], hips: [0, 10, 0], armR: [-30, 0, -30], dy: -0.06 } },
  dr_scissor: { cad: 1.05, act: 'over', run: { chest: [-18, 0, 0], head: [4, 0, 0], armL: [38, 0, 44], armR: [38, 0, -44], forearmL: [24, 0, 0], forearmR: [24, 0, 0] },
    sway: { chest: [0, 10, 6] },
    idle: { chest: [-6, 0, 0], dy: -0.07, uplegL: [-20, 0, 22], legL: [36, 0, 0], uplegR: [-20, 0, -22], legR: [36, 0, 0], armL: [0, 0, 50], armR: [0, 0, -50] },
    feint: { chest: [10, -22, -20], hips: [0, -14, -9], head: [0, 10, 6], armL: [0, 0, 34], armR: [0, 0, -30], dy: -0.06 } },
  dr_shield: { cad: 0.95, guard: true, run: { chest: [-8, -56, -16], head: [0, 48, 8], armL: [24, 0, 70], forearmL: [6, 0, 0], armR: [-6, 0, 4], forearmR: [-44, 0, 0], dy: -0.04 },
    sway: { chest: [0, 0, -28], head: [0, 0, 10] },
    idle: { chest: [14, -36, -8], hips: [0, -14, 0], head: [0, 40, 4], armL: [0, 0, 40], uplegR: [-16, 0, -10], legR: [26, 0, 0], dy: -0.09 },
    feint: { chest: [10, 34, -10], hips: [0, 34, 0], head: [0, -10, 0], armR: [0, 0, -16], dy: -0.04 } },
  dr_twotouch: { cad: 1.12, run: { chest: [-6, 0, 0], head: [6, 0, 0], armL: [30, 0, 56], armR: [6, 0, -62], forearmL: [34, 0, 0], forearmR: [14, 0, 0] },
    sway: { hips: [0, 6, 7], chest: [0, 0, -38], head: [0, 0, 14], armL: [0, 0, 28], armR: [0, 0, 28] },
    idle: { chest: [0, 0, 14], hips: [0, 0, -7], uplegL: [6, 0, 18], uplegR: [-22, 0, 2], legR: [38, 0, 0], armL: [4, 0, 46], armR: [4, 0, -14] },
    feint: { hips: [0, 8, 22], chest: [4, -8, -38], head: [0, 0, 14], uplegR: [0, 0, -26], uplegL: [-10, 0, -16], armR: [24, 0, -34], armL: [24, 0, 14], forearmL: [26, 0, 0], forearmR: [26, 0, 0], dy: -0.05 } },
  dr_drag: { cad: 0.95, act: 'sole', run: { chest: [-26, -22, 0], head: [8, 14, 0], armL: [-22, 0, 4], forearmL: [-20, 0, 0], armR: [34, 0, -66], forearmR: [10, 0, 0], dy: -0.1 },
    sway: { chest: [0, 6, 0] },
    idle: { ball: true, chest: [4, 0, 4], uplegR: [-46, 0, 0], legR: [52, 0, 0], armL: [0, 0, 26], armR: [0, 0, -26], head: [8, 0, 0] },
    feint: { chest: [-12, 24, -8], hips: [0, 28, 0], head: [6, -12, 0], armR: [0, 0, -34], armL: [0, 0, 26], dy: -0.05 } },
  dr_upright: { cad: 0.9, run: { chest: [-38, 0, 0], head: [-2, 0, 0], armL: [8, 0, 22], armR: [8, 0, -22], forearmL: [24, 0, 0], forearmR: [24, 0, 0] },
    sway: { chest: [0, 5, 0] },
    idle: { chest: [-22, 0, 0], head: [6, 0, 0], armL: [34, 0, 22], armR: [34, 0, -22], forearmL: [20, 0, 0], forearmR: [20, 0, 0], uplegR: [-26, 0, -4], legR: [28, 0, 0] },
    feint: { chest: [-10, 50, 0], hips: [0, 50, 0], armL: [0, 0, 60], armR: [0, 0, -60] } },
  dr_samba: { cad: 1.14, tap: 0.05, run: { chest: [-2, 0, 0], armL: [26, 0, 34], armR: [5, 0, -40], forearmL: [-4, 0, 0], forearmR: [-33, 0, 0] },
    sway: { chest: [0, -40, -42], hips: [0, 20, 10], head: [0, 14, 16], armL: [0, 0, 32], armR: [0, 0, 32] },
    idle: { hips: [0, 0, 8], chest: [0, -8, -14], armL: [-10, 0, 34], armR: [-10, 0, -34], forearmL: [-40, 0, 0], forearmR: [-40, 0, 0], uplegR: [-34, 0, 0], legR: [40, 0, 0] },
    feint: { hips: [0, 24, 22], chest: [4, -44, -38], uplegR: [-40, 0, -24], legR: [30, 0, 0], armL: [26, 0, 40], armR: [26, 0, -34], forearmL: [26, 0, 0], forearmR: [26, 0, 0], head: [0, 20, 14], dy: -0.03 } },
  dr_close: { cad: 1.5, tap: 0.055, run: { chest: [18, 0, 0], head: [-6, 0, 0], armL: [8, 0, 30], armR: [8, 0, -30], forearmL: [-46, 0, 0], forearmR: [-46, 0, 0], dy: -0.25 },
    sway: { chest: [0, 0, 6] },
    idle: { chest: [24, 0, 0], dy: -0.13, uplegL: [-28, 0, 18], uplegR: [-26, 0, -8], legL: [52, 0, 0], legR: [48, 0, 0], armL: [-10, 0, 28], armR: [-10, 0, -28], forearmL: [-50, 0, 0], forearmR: [-50, 0, 0] },
    feint: { chest: [18, -16, -26], hips: [0, 0, -8], armL: [0, 0, 44], dy: -0.08 } },
};

// ── 묻기 쉬운 줄로 (파일을 읽을 때 한 번만 만들어 얼린다) ─────────────────────────────

const D2R = Math.PI / 180;

/** 자세 한 줄(도) → { dy, ball: 오른발로 공을 밟는가, k: 뼈 번호들, v: 뼈마다 x · y · z rad } */
function pack(pose) {
  const k = [], v = [];
  for (const [name, r] of Object.entries(pose || {})) {
    if (name === 'dy' || name === 'ball') continue;
    k.push(POSE_BONES.indexOf(name));
    v.push(r[0] * D2R, r[1] * D2R, r[2] * D2R);
  }
  return Object.freeze({ dy: (pose && pose.dy) || 0, ball: !!(pose && pose.ball), k: Object.freeze(k), v: Object.freeze(v) });
}

/** 제 전공인 슛에서 폼을 더 크게 */
const SPECIALTY = { sh_bend: 'shot.curl', sh_stance: 'shot.knuckle', sh_volley: 'shot.first' };
/** 찬 뒤의 자세를 붙드는 틱: 번쩍임이 걷힌 뒤에 폼이 보이게 산 폼은 모두 더 오래 */
const KEEP = 10;
const upper = (f) => Object.fromEntries(Object.entries(f).filter(([k]) => /chest|head|arm/.test(k)));

function shotRow(id, f) {
  const hit = pack(f.hit), tail = pack(f.tail), rest = pack(f.rest || upper(f.tail)), row = { 'shot.charge': Object.freeze({ wind: pack(f.wind), wide: f.wide ? pack(f.wide) : null, cad: f.cad }) };
  for (const part of ['shot.firm', 'shot.curl', 'shot.knuckle', 'shot.first']) row[part] = Object.freeze({ hit, tail, rest, hop: f.hop || 0, k: SPECIALTY[id] === part ? 1.2 : 1, keep: KEEP });
  return Object.freeze(row);
}

function dribRow(f) {
  return Object.freeze({ 'drib.run': Object.freeze({ run: pack(f.run), sway: pack(f.sway), cad: f.cad, act: f.act || '', guard: !!f.guard, tap: f.tap || 0 }), 'drib.idle': pack(f.idle), 'drib.feint': pack(f.feint) });
}

/**
 * 도전 모드의 드리블 기술 (docs/SHOP_SPEC.md 4.4): 걸음 위에 얹는 두 자세. 왼쪽으로 빠지는 것 기준이고 반대쪽은 거울상이다.
 *   fake 반대쪽으로 보내는 몸 · go 빠지는 몸 · at [보내는 몸이 다 되는 몫, 빠지는 몸으로 넘어가는 몫 둘, 걸음으로 돌아가기 시작하는 몫] · over 다리를 공 위로 돌린다(헛다리)
 * 룰렛은 도는 클립(spin_move)이 그대로 맡는다. 상태는 sim 의 'spin' 하나이고 act.ab 이 기술 id 다
 */
export const TRICKS = Object.freeze(Object.fromEntries(Object.entries({
  ab_phantom: { at: [0.10, 0.16, 0.42, 0.80], over: false,
    fake: { chest: [6, 26, 24], hips: [0, 10, 8], head: [0, -12, -8], armL: [0, 0, 50], armR: [0, 0, -34], dy: -0.05 },
    go: { chest: [20, -30, -36], hips: [0, -16, -16], head: [-6, 14, 14], armL: [30, 0, 26], armR: [-34, 0, -60], forearmL: [-30, 0, 0], forearmR: [-20, 0, 0], uplegR: [16, 0, -30], uplegL: [-30, 0, 8], legL: [30, 0, 0], dy: -0.13 } },
  ab_step: { at: [0.22, 0.34, 0.60, 0.84], over: true,
    fake: { chest: [14, 34, 34], hips: [0, 14, 14], head: [0, -14, -12], armL: [0, 0, 76], armR: [0, 0, -40], dy: -0.09 },
    go: { chest: [22, -26, -30], hips: [0, -12, -12], head: [-8, 12, 10], armL: [28, 0, 24], armR: [-30, 0, -70], forearmR: [-20, 0, 0], uplegR: [10, 0, -22], dy: -0.09 } },
  ab_burst: { at: [0.02, 0.04, 0.30, 0.75], over: false,
    fake: {}, go: { chest: [40, 0, 0], head: [-30, 0, 0], armL: [60, 0, 30], armR: [-50, 0, -24], forearmR: [-40, 0, 0], dy: -0.07 } },
}).map(([id, f]) => [id, Object.freeze({ at: Object.freeze(f.at), over: f.over, fake: pack(f.fake), go: pack(f.go) })])));

/** id → { 부분: 줄 }. 기본 둘은 줄이 없다 (부른 쪽이 지금의 동작을 쓴다) */
export const FORMS = Object.freeze({
  sh_basic: Object.freeze({}), dr_basic: Object.freeze({}),
  ...Object.fromEntries(Object.entries(SHOT).map(([id, f]) => [id, shotRow(id, f)])),
  ...Object.fromEntries(Object.entries(DRIB).map(([id, f]) => [id, dribRow(f)])),
});
