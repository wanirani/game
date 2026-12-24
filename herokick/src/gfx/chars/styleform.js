// src/gfx/chars/styleform.js — 스타일 상점의 슛 폼 · 드리블 스타일 (그림 전용). 담당 gfx-chars.
// 바탕 클립 위에 얹는 자세의 표다. 재생은 motion.js 의 _style, 묻는 곳은 stylemove.js (STYLE_SPEC 1.3 · 1.4 · 부록 B · C).
//
// 각은 도, 오른발(슛) · 왼쪽으로 속이기(드리블) 기준이다. 반대쪽은 motion.js 가 L ↔ R 을 바꾸고 y · z 를 뒤집어 만든다.
//   chest 는 허리 · 가슴 세 뼈에 나눠 얹고, dy 는 엉덩이 높이에 대한 비율이다 (motion.js 가 발을 제자리에 두고 골반만 옮긴다).
//   hit(발이 공에 닿는 순간)에는 골반과 다리를 넣지 않는다: 찬 발이 공에 닿는 자리가 어긋난다. 물건을 더할 때도 지킨다.

/** 자세가 쓰는 뼈의 차례. 셋째 뒤로는 왼쪽 · 오른쪽이 짝이다 */
export const POSE_BONES = Object.freeze(['hips', 'chest', 'head', 'armL', 'armR', 'forearmL', 'forearmR', 'uplegL', 'uplegR', 'legL', 'legR']);

const SHOT = {
  sh_toe: { cad: 1.1, wind: { chest: [14, 0, 0], head: [-6, 0, 0], armL: [-16, 0, 6], armR: [-16, 0, -6], forearmL: [-78, 0, 0], forearmR: [-78, 0, 0], dy: -0.06, uplegL: [-14, 0, 0], legL: [26, 0, 0], uplegR: [-14, 0, 0], legR: [26, 0, 0] },
    hit: { chest: [8, 0, 0] },
    tail: { uplegR: [38, 0, 0], legR: [16, 0, 0], chest: [8, 0, 0], armL: [-10, 0, -14], armR: [-10, 0, 14], forearmL: [-66, 0, 0], forearmR: [-66, 0, 0] } },
  sh_blast: { cad: 0.92, wind: { chest: [32, 0, 0], head: [-12, 0, 0], armL: [-46, 0, 30], armR: [56, 0, -24] },
    hit: { chest: [18, 0, 0], armL: [-30, 0, 30] },
    tail: { chest: [28, 8, 0], uplegR: [-28, 0, 0], armL: [-40, 0, 30], armR: [40, 0, -16], dy: 0.05 } },
  sh_zone: { cad: 1, wind: { chest: [-6, -30, 10], armL: [-52, 0, 22], armR: [26, 0, -26], forearmL: [18, 0, 0] },
    hit: { chest: [-6, -14, 10] },
    tail: { hips: [0, 24, 0], chest: [-12, -10, 18], uplegR: [6, 0, 28], armL: [0, 0, 40], armR: [0, 0, -44], head: [-8, 0, 0] } },
  sh_calm: { cad: 0.9, wind: { chest: [-28, 0, 0], head: [10, 0, 0], armL: [32, 0, 4], armR: [32, 0, -4], forearmL: [22, 0, 0], forearmR: [22, 0, 0] },
    hit: { chest: [-10, 0, 0], armL: [20, 0, -20], armR: [10, 0, 16] },
    tail: { chest: [-22, 0, 0], uplegR: [42, 0, 0], legR: [-8, 0, 0], armL: [22, 0, -14], armR: [18, 0, 12], forearmL: [12, 0, 0], forearmR: [12, 0, 0], head: [-4, 0, 0] } },
  sh_volley: { cad: 1, wind: { chest: [-8, 0, 16], armL: [-10, 0, 46], armR: [10, 0, -56] },
    hit: { chest: [-10, 0, 12], armL: [-20, 0, 60], armR: [10, 0, -50] },
    tail: { hips: [0, 26, 20], chest: [-12, 8, 10], uplegR: [-10, 0, -18], armL: [-10, 0, 64], armR: [20, 0, -60] } },
  sh_bend: { cad: 1, wind: { chest: [4, -18, -14], armL: [-30, 0, 70], armR: [24, 0, -20] },
    hit: { chest: [2, -22, -24], armL: [-50, 0, 84], armR: [36, 0, -24] },
    tail: { hips: [0, 26, -8], chest: [6, 10, -22], uplegR: [-4, 0, 24], armL: [-20, 0, 70], armR: [44, 0, -30] } },
  sh_cannon: { cad: 1.25, wind: { chest: [28, 0, 0], dy: -0.11, uplegL: [-24, 0, 0], legL: [40, 0, 0], armL: [-14, 0, 6], armR: [40, 0, -6], forearmL: [-60, 0, 0], forearmR: [-46, 0, 0] },
    hit: { chest: [-12, -10, 0], armL: [-30, 0, 60], armR: [40, 0, -40] },
    tail: { dy: 0.13, chest: [-10, 14, 0], uplegR: [-34, 0, 0], legR: [-12, 0, 0], uplegL: [14, 0, 0], legL: [40, 0, 0], armL: [30, 0, 50], armR: [30, 0, -50] } },
  sh_stance: { cad: 1, wind: { chest: [-10, 0, 0], head: [6, 0, 0], dy: -0.05, uplegL: [0, 0, 16], uplegR: [0, 0, -16], armL: [14, 0, 38], armR: [14, 0, -38], forearmL: [18, 0, 0], forearmR: [18, 0, 0] },
    hit: { chest: [6, 0, 0] },
    tail: { chest: [49, 0, 0], head: [-18, 0, 0], uplegR: [40, 0, 0], legR: [-14, 0, 0], armL: [52, 0, 2], armR: [46, 0, -2] } },
};

const DRIB = {
  dr_bull: { cad: 0.94, run: { chest: [28, 0, 0], head: [-18, 0, 0], armL: [16, 0, 54], armR: [16, 0, -54], forearmL: [-34, 0, 0], forearmR: [-34, 0, 0], dy: -0.05 },
    sway: { chest: [0, 8, 0] },
    idle: { chest: [32, 0, 0], head: [-20, 0, 0], armL: [44, 0, 22], armR: [44, 0, -22], forearmL: [-34, 0, 0], forearmR: [-34, 0, 0], dy: -0.05 },
    feint: { chest: [24, 34, -20], hips: [0, 10, 0], armR: [-30, 0, -30], dy: -0.06 } },
  dr_scissor: { cad: 1.05, run: { chest: [-18, 0, 0], head: [4, 0, 0], armL: [38, 0, 44], armR: [38, 0, -44], forearmL: [24, 0, 0], forearmR: [24, 0, 0] },
    sway: { chest: [0, 10, 6] },
    idle: { chest: [-6, 0, 0], dy: -0.07, uplegL: [-20, 0, 22], legL: [36, 0, 0], uplegR: [-20, 0, -22], legR: [36, 0, 0], armL: [0, 0, 50], armR: [0, 0, -50] },
    feint: { chest: [8, -14, -18], hips: [0, 0, -6], uplegR: [-34, 0, -30], legR: [24, 0, 0], armL: [0, 0, 50], armR: [0, 0, -40], dy: -0.04 } },
  dr_shield: { cad: 0.95, run: { chest: [20, -28, -14], head: [-6, 22, 8], armL: [-14, 0, 80], forearmL: [-30, 0, 0], armR: [10, 0, 10] },
    sway: {},
    idle: { chest: [8, -30, -8], head: [0, 24, 4], armL: [-10, 0, 58], forearmL: [-34, 0, 0], dy: -0.05 },
    feint: { chest: [10, 40, -10], hips: [0, 40, 0], armL: [0, 0, 50], armR: [0, 0, -30] } },
  dr_twotouch: { cad: 1.12, run: { chest: [-6, 0, 0], head: [6, 0, 0], armL: [0, 0, 58], armR: [0, 0, -58], forearmL: [10, 0, 0], forearmR: [10, 0, 0] },
    sway: { chest: [0, 0, -22] },
    idle: { chest: [0, 0, 14], hips: [0, 0, -7], uplegL: [6, 0, 18], uplegR: [-22, 0, 2], legR: [38, 0, 0], armL: [4, 0, 46], armR: [4, 0, -14] },
    feint: { hips: [0, 0, 12], chest: [4, 0, -24], uplegR: [0, 0, -26], uplegL: [-10, 0, -16], armR: [0, 0, -50], armL: [0, 0, 20], dy: -0.03 } },
  dr_drag: { cad: 0.95, run: { chest: [4, -10, 0], head: [4, 0, 0], armL: [14, 0, -6], forearmL: [-30, 0, 0], armR: [-10, 0, -66], forearmR: [-14, 0, 0] },
    sway: { chest: [0, 6, 0] },
    idle: { ball: true, chest: [4, 0, 4], uplegR: [-46, 0, 0], legR: [52, 0, 0], armL: [0, 0, 26], armR: [0, 0, -26], head: [8, 0, 0] },
    feint: { chest: [-8, 20, -6], uplegL: [-30, 0, 0], legL: [70, 0, 0], hips: [0, 20, 0], armR: [0, 0, -40], armL: [0, 0, 30] } },
  dr_upright: { cad: 0.9, run: { chest: [-38, 0, 0], head: [-2, 0, 0], armL: [8, 0, 22], armR: [8, 0, -22], forearmL: [24, 0, 0], forearmR: [24, 0, 0] },
    sway: { chest: [0, 5, 0] },
    idle: { chest: [-22, 0, 0], head: [6, 0, 0], armL: [34, 0, 22], armR: [34, 0, -22], forearmL: [20, 0, 0], forearmR: [20, 0, 0], uplegR: [-26, 0, -4], legR: [28, 0, 0] },
    feint: { chest: [-10, 50, 0], hips: [0, 50, 0], armL: [0, 0, 60], armR: [0, 0, -60] } },
  dr_samba: { cad: 1.14, run: { chest: [-2, 0, 0], armL: [-14, 0, 40], armR: [-14, 0, -40], forearmL: [-46, 0, 0], forearmR: [-46, 0, 0] },
    sway: { chest: [0, -24, -20], hips: [0, 14, 10], head: [0, 8, 8] },
    idle: { hips: [0, 0, 8], chest: [0, -8, -14], armL: [-10, 0, 34], armR: [-10, 0, -34], forearmL: [-40, 0, 0], forearmR: [-40, 0, 0], uplegR: [-34, 0, 0], legR: [40, 0, 0] },
    feint: { hips: [0, 16, 12], chest: [4, -34, -28], uplegR: [-40, 0, -24], legR: [30, 0, 0], armL: [0, 0, 60], armR: [0, 0, -50], head: [0, 14, 10] } },
  dr_close: { cad: 1.25, run: { chest: [8, 0, 0], head: [2, 0, 0], armL: [-30, 0, 8], armR: [-30, 0, -8], forearmL: [-54, 0, 0], forearmR: [-54, 0, 0], dy: -0.15 },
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
/** 찬 뒤의 자세를 더 붙드는 틱 */
const KEEP = { sh_zone: 10 };

function shotRow(id, f) {
  const wind = pack(f.wind), hit = pack(f.hit), tail = pack(f.tail), row = { 'shot.charge': Object.freeze({ wind, cad: f.cad }) };
  for (const part of ['shot.firm', 'shot.curl', 'shot.knuckle', 'shot.first']) row[part] = Object.freeze({ hit, tail, k: SPECIALTY[id] === part ? 1.2 : 1, keep: KEEP[id] || 0 });
  return Object.freeze(row);
}

function dribRow(f) {
  return Object.freeze({ 'drib.run': Object.freeze({ run: pack(f.run), sway: pack(f.sway), cad: f.cad }), 'drib.idle': pack(f.idle), 'drib.feint': pack(f.feint) });
}

/** id → { 부분: 줄 }. 기본 둘은 줄이 없다 (부른 쪽이 지금의 동작을 쓴다) */
export const FORMS = Object.freeze({
  sh_basic: Object.freeze({}), dr_basic: Object.freeze({}),
  ...Object.fromEntries(Object.entries(SHOT).map(([id, f]) => [id, shotRow(id, f)])),
  ...Object.fromEntries(Object.entries(DRIB).map(([id, f]) => [id, dribRow(f)])),
});
