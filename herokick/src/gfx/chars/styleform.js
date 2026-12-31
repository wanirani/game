// src/gfx/chars/styleform.js — 스타일 상점의 슛 폼 · 드리블 스타일 (그림 전용). 담당 gfx-chars.
//# allFunctionsCalledOnLoad
// 바탕 클립 위에 얹는 자세의 표다. 재생은 motion.js 의 _style, 묻는 곳은 stylemove.js (STYLE_SPEC 1.3 · 1.4 · 부록 B · C).
//
// 각은 도, 오른발(슛) · 왼쪽으로 속이기(드리블) 기준이다. 반대쪽은 motion.js 가 L ↔ R 을 바꾸고 y · z 를 뒤집어 만든다.
//   chest 는 허리 · 가슴 세 뼈에 나눠 얹고, dy 는 엉덩이 높이에 대한 비율이다 (motion.js 가 발을 제자리에 두고 골반만 옮긴다).
//   arms { L, R } 는 그 자세에서 팔이 있을 자리다 (가슴 기준, 도): [옆으로 든 각 낮은 끝, 높은 끝, 앞(+) · 뒤(−) 낮은 끝, 높은 끝, 팔꿈치 덜 굽은 끝, 더 굽은 끝].
//     각은 바탕 클립의 팔 흔들기에 더해지므로 달리기가 바뀌면 팔이 지나친다 (12.0 의 달리기는 11.1 보다 팔을 높이 · 크게 흔든다): 넘는 몫을 fitArms 가 부드럽게 눌러 윤곽을 지킨다. 안 적으면 ARM
//   hit(발이 공에 닿는 순간)에는 골반과 다리를 넣지 않는다: 찬 발이 공에 닿는 자리가 어긋난다. 물건을 더할 때도 지킨다.

/** 자세가 쓰는 뼈의 차례. 셋째 뒤로는 왼쪽 · 오른쪽이 짝이다 */
export const POSE_BONES = Object.freeze(['hips', 'chest', 'head', 'armL', 'armR', 'forearmL', 'forearmR', 'uplegL', 'uplegR', 'legL', 'legR']);

// 슛 폼: wind 모으는 자세 · wide 달리면서도 벌리는 다리 · hit · tail 찬 다리가 나가는 동안(다음 14틱) · hop 두 발이 뜨는 높이 · rest 그 뒤에 잠깐 남는 자세(없으면 tail 의 윗몸).
// 흰 번쩍임이 맞는 순간을 가리므로 폼은 그 앞(wind)과 뒤(tail → rest)의 윤곽으로 읽힌다: 아홉이 서로 다른 팔 모양을 갖는다
const SHOT = {
  // 짧은 다리로 콕: 팔꿈치를 옆구리에 붙이고 웅크린 채, 발만 짧게 내밀고 멈춘다
  sh_toe: { cad: 1.1, wind: { chest: [30, 0, 0], head: [-16, 0, 0], armL: [34, 0, 4], armR: [26, 0, -4], forearmL: [-80, 0, 0], forearmR: [-70, 0, 0], dy: -0.12, uplegL: [-14, 0, 0], legL: [26, 0, 0], uplegR: [-14, 0, 0], legR: [26, 0, 0], arms: { L: [2, 34, -44, 30, 66, 122], R: [2, 34, -44, 30, 66, 122] } },
    hit: { chest: [2, 0, 0] },
    tail: { uplegR: [54, 0, 0], legR: [34, 0, 0], chest: [30, 0, 0], head: [-18, 0, 0], armL: [74, 0, 4], armR: [20, 0, 8], forearmL: [-70, 0, 0], forearmR: [-44, 0, 0], dy: -0.09, arms: { L: [2, 34, -44, 30, 66, 122], R: [2, 34, -32, 30, 40, 100] } },
    rest: { dy: -0.15, chest: [32, 0, 0], head: [-20, 0, 0], uplegL: [-20, 0, 0], legL: [34, 0, 0], armL: [70, 0, 6], armR: [24, 0, -6], forearmL: [-76, 0, 0], forearmR: [-80, 0, 0], arms: { L: [2, 34, -44, 30, 66, 122], R: [2, 34, -32, 30, 66, 122] } } },
  // 온몸으로: 오른팔을 뒤로 높이 뺀다
  sh_blast: { cad: 0.92, wind: { chest: [34, 0, 0], head: [-14, 0, 0], armL: [-40, 0, 26], armR: [78, 0, -30], forearmR: [20, 0, 0], arms: { L: [4, 80, -34, 70, 6, 96], R: [4, 78, -46, 60, 6, 96] } },
    hit: { chest: [18, 0, 0], armL: [-30, 0, 30] },
    tail: { chest: [28, 8, 0], uplegR: [-28, 0, 0], armL: [-40, 0, 30], armR: [40, 0, -16], dy: 0.05, arms: { L: [4, 80, -34, 70, 6, 96], R: [4, 78, -46, 60, 6, 96] } },
    rest: { chest: [26, 10, 0], head: [-14, 0, 0], armL: [-24, 0, 26], armR: [40, 0, -30], arms: { L: [4, 80, -34, 70, 6, 96], R: [4, 78, -46, 60, 6, 96] } } },
  sh_zone: { cad: 1, wind: { chest: [-6, -36, 14], armL: [-74, 0, 20], armR: [34, 0, -36], forearmL: [18, 0, 0] },
    hit: { chest: [-6, -14, 10] },
    tail: { hips: [0, 24, 0], chest: [-12, -10, 18], uplegR: [6, 0, 28], armL: [0, 0, 40], armR: [0, 0, -44], head: [-8, 0, 0] },
    rest: { chest: [-14, -14, 20], armL: [14, 0, 30], armR: [24, 0, -54], head: [-6, 0, 0] } },
  // 힘을 뺀 채로: 두 손을 늘어뜨리고 윗몸을 세워 걷듯이, 차고 나서도 그대로 걸어간다. 차고 난 뒤(tail)의 팔은 등 뒤로 덜 가고 윗몸도 덜 숙인다: 숙인 채 두 팔이 뒤에 있으면 어깨가 한 줄로 네모나다
  sh_calm: { cad: 0.84, wind: { chest: [-32, 0, 0], head: [12, 0, 0], armL: [64, 0, -2], armR: [18, 0, 2], forearmL: [44, 0, 0], forearmR: [40, 0, 0], arms: { L: [2, 34, -32, 40, 6, 52], R: [2, 34, -32, 40, 6, 52] } },
    hit: { chest: [-12, 0, 0], armL: [40, 0, -30], armR: [10, 0, 26] },
    tail: { chest: [14, 0, 0], uplegR: [56, 0, 0], legR: [-4, 0, 0], armL: [50, 0, -34], armR: [18, 0, 36], forearmL: [40, 0, 0], forearmR: [36, 0, 0], head: [-14, 0, 0], arms: { L: [6, 34, -18, 40, 14, 56], R: [6, 34, -12, 40, 24, 66] } },
    rest: { chest: [-20, 0, 0], head: [8, 0, 0], armL: [66, 0, -10], armR: [14, 0, 14], forearmL: [50, 0, 0], forearmR: [40, 0, 0], uplegR: [20, 0, 0], legR: [-10, 0, 0], arms: { L: [2, 34, -32, 40, 6, 52], R: [2, 34, -32, 40, 6, 52] } } },
  // 두 팔을 날개처럼
  sh_volley: { cad: 1, wind: { chest: [-10, 0, 20], armL: [16, 0, 84], armR: [10, 0, -84], forearmL: [24, 0, 0], forearmR: [20, 0, 0], arms: { L: [4, 66, -40, 8, 6, 38], R: [4, 70, -34, 24, 6, 44] } },
    hit: { chest: [-10, 0, 12], armL: [-20, 0, 60], armR: [10, 0, -50] },
    tail: { hips: [0, 26, 20], chest: [-2, 8, 16], uplegR: [-10, 0, -18], armL: [-10, 0, 64], armR: [20, 0, -60] },
    rest: { chest: [-8, 10, 12], armL: [56, 0, 70], armR: [30, 0, -76], forearmL: [30, 0, 0], forearmR: [20, 0, 0], arms: { L: [4, 66, -40, 8, 6, 38], R: [4, 70, -34, 24, 6, 44] } } },
  // 휘어 차기: 왼팔만 옆으로 높이 들고 공 쪽으로 기운다
  sh_bend: { cad: 1, wind: { chest: [4, -24, -24], armL: [-24, 0, 104], armR: [40, 0, -4], forearmL: [22, 0, 0], arms: { L: [4, 90, -24, 40, 6, 46], R: [4, 62, -34, 40, 6, 62] } },
    hit: { chest: [2, -22, -24], armL: [-50, 0, 84], armR: [36, 0, -24] },
    tail: { hips: [0, 26, -8], chest: [6, 10, -22], uplegR: [-4, 0, 24], armL: [-20, 0, 70], armR: [44, 0, -30] },
    rest: { chest: [6, 16, -24], armL: [40, 0, 84], armR: [40, 0, -10], forearmL: [30, 0, 0], arms: { L: [4, 90, -24, 40, 6, 46], R: [4, 62, -34, 40, 6, 62] } } },
  // 대포: 두 팔을 뒤로 빼고 깊이 웅크렸다가 두 발이 다 뜬다
  sh_cannon: { cad: 1.25, wind: { chest: [36, 0, 0], head: [-20, 0, 0], dy: -0.19, uplegL: [-24, 0, 0], legL: [40, 0, 0], armL: [86, 0, 16], armR: [58, 0, -16], forearmL: [30, 0, 0], forearmR: [10, 0, 0], arms: { L: [6, 64, -46, 60, 6, 84], R: [6, 64, -46, 60, 6, 84] } },
    hit: { chest: [-12, -10, 0], armL: [-30, 0, 60], armR: [40, 0, -40] },
    tail: { chest: [-14, 14, 0], uplegR: [-34, 0, 0], legR: [-12, 0, 0], uplegL: [18, 0, 0], legL: [58, 0, 0], armL: [30, 0, 60], armR: [30, 0, -60], arms: { L: [10, 84, -40, 60, 6, 80], R: [10, 84, -40, 60, 6, 80] } }, hop: 0.26,
    rest: { dy: -0.12, chest: [24, 0, 0], head: [-16, 0, 0], armL: [80, 0, 40], armR: [44, 0, -40], arms: { L: [6, 64, -46, 60, 6, 84], R: [6, 64, -46, 60, 6, 84] } } },
  // 다리를 넓게 벌리고 가슴을 편 채 걸어와 짧게 찌르고, 그 자리에 못 박힌 듯 선다
  sh_stance: { cad: 0.92, wind: { chest: [-22, 0, 0], head: [8, 0, 0], dy: -0.05, armL: [52, 0, 40], armR: [6, 0, -40], forearmL: [40, 0, 0], forearmR: [34, 0, 0] }, wide: { uplegL: [0, 0, 15], uplegR: [0, 0, -15] },
    hit: { chest: [4, 0, 0] },
    tail: { chest: [22, 0, 0], head: [-10, 0, 0], uplegR: [52, 0, -8], legR: [-10, 0, 0], armL: [40, 0, 26], armR: [20, 0, -26], forearmL: [30, 0, 0], forearmR: [30, 0, 0] },
    rest: { dy: -0.13, chest: [-24, 0, 0], head: [8, 0, 0], uplegL: [0, 0, 27], uplegR: [0, 0, -27], armL: [50, 0, 72], armR: [14, 0, -72], forearmL: [30, 0, 0], forearmR: [26, 0, 0] } },
};

// 드리블. act = 속임 동작에서 발이 공에 하는 일: 'over' 공 위로 다리를 안에서 밖으로 돌린다(두 발이 한 번씩) · 'sole' 발바닥으로 끌어당긴다
//   guard = 가까운 상대 쪽 팔을 옆으로 뻗어 막는다 (그쪽이 바뀌면 자세가 뒤집힌다) · tap = 서서 공을 지킬 때 잔걸음의 높이 m
const DRIB = {
  dr_bull: { cad: 0.86, run: { chest: [46, 0, 0], head: [-34, 0, 0], armL: [54, 0, 38], armR: [54, 0, -38], forearmL: [-30, 0, 0], forearmR: [-30, 0, 0], dy: -0.12, arms: { L: [10, 66, -38, 40, 20, 112], R: [10, 66, -38, 40, 20, 112] } },
    sway: { chest: [0, 8, 0] },
    idle: { chest: [32, 0, 0], head: [-20, 0, 0], armL: [44, 0, 22], armR: [44, 0, -22], forearmL: [-34, 0, 0], forearmR: [-34, 0, 0], dy: -0.05, arms: { L: [10, 66, -38, 40, 20, 112], R: [10, 66, -38, 40, 20, 112] } },
    feint: { chest: [24, 34, -20], hips: [0, 10, 0], armR: [-30, 0, -30], dy: -0.06, arms: { L: [10, 66, -38, 40, 20, 112], R: [10, 66, -38, 40, 20, 112] } } },
  dr_scissor: { cad: 1.05, act: 'over', run: { chest: [-18, 0, 0], head: [4, 0, 0], armL: [38, 0, 44], armR: [38, 0, -44], forearmL: [24, 0, 0], forearmR: [24, 0, 0], arms: { L: [10, 82, -34, 60, 6, 80], R: [10, 82, -34, 60, 6, 80] } },
    sway: { chest: [0, 10, 6] },
    idle: { chest: [-6, 0, 0], dy: -0.07, uplegL: [-20, 0, 22], legL: [36, 0, 0], uplegR: [-20, 0, -22], legR: [36, 0, 0], armL: [0, 0, 50], armR: [0, 0, -50], arms: { L: [10, 82, -34, 60, 6, 80], R: [10, 82, -34, 60, 6, 80] } },
    feint: { chest: [10, -22, -20], hips: [0, -14, -9], head: [0, 10, 6], armL: [0, 0, 34], armR: [0, 0, -30], dy: -0.06, arms: { L: [10, 82, -34, 60, 6, 80], R: [10, 82, -34, 60, 6, 80] } } },
  // 등지고 지키기: 가까운 팔은 옆으로 · 조금 앞으로 뻗어 막고, 먼 팔은 낮게 두어 균형만 잡는다
  dr_shield: { cad: 0.95, guard: true, run: { chest: [-4, -26, -8], head: [0, 24, 4], armL: [-34, 0, 62], forearmL: [40, 0, 0], armR: [-6, 0, -10], forearmR: [10, 0, 0], arms: { L: [66, 84, -14, 16, 14, 42], R: [4, 26, -16, 34, 24, 84] }, dy: -0.06 },
    sway: { chest: [0, 0, -16], head: [0, 0, 6] },
    idle: { chest: [14, -20, -8], hips: [0, -14, 0], head: [0, 26, 4], armL: [-30, 0, 60], armR: [0, 0, -14], uplegR: [-16, 0, -10], legR: [26, 0, 0], arms: { L: [66, 84, -14, 16, 14, 42], R: [4, 26, -16, 34, 24, 84] }, dy: -0.09 },
    feint: { chest: [10, 34, -10], hips: [0, 34, 0], head: [0, -10, 0], armR: [0, 0, -16], arms: { L: [56, 84, -14, 26, 14, 50], R: [4, 34, -16, 34, 24, 84] }, dy: -0.04 } },
  dr_twotouch: { cad: 1.12, run: { chest: [-6, 0, 0], head: [6, 0, 0], armL: [30, 0, 56], armR: [6, 0, -62], forearmL: [34, 0, 0], forearmR: [14, 0, 0], arms: { L: [10, 82, -30, 60, 6, 74], R: [10, 82, -30, 60, 6, 74] } },
    sway: { hips: [0, 6, 7], chest: [0, 0, -38], head: [0, 0, 14], armL: [0, 0, 28], armR: [0, 0, 28] },
    idle: { chest: [0, 0, 14], hips: [0, 0, -7], uplegL: [6, 0, 18], uplegR: [-22, 0, 2], legR: [38, 0, 0], armL: [4, 0, 46], armR: [4, 0, -14], arms: { L: [10, 82, -30, 60, 6, 74], R: [10, 82, -30, 60, 6, 74] } },
    feint: { hips: [0, 8, 22], chest: [4, -8, -38], head: [0, 0, 14], uplegR: [0, 0, -26], uplegL: [-10, 0, -16], armR: [24, 0, -34], armL: [24, 0, 14], forearmL: [26, 0, 0], forearmR: [26, 0, 0], dy: -0.05, arms: { L: [10, 82, -30, 60, 6, 74], R: [10, 82, -30, 60, 6, 74] } } },
  dr_drag: { cad: 0.95, act: 'sole', run: { chest: [-26, -22, 0], head: [8, 14, 0], armL: [6, 0, 4], forearmL: [-4, 0, 0], armR: [34, 0, -66], forearmR: [10, 0, 0], dy: -0.1, arms: { L: [6, 50, -34, 44, 20, 104], R: [20, 82, -28, 56, 6, 76] } },
    sway: { chest: [0, 6, 0] },
    idle: { ball: true, chest: [4, 0, 4], uplegR: [-46, 0, 0], legR: [52, 0, 0], armL: [0, 0, 26], armR: [0, 0, -26], head: [8, 0, 0], arms: { L: [6, 50, -34, 44, 20, 104], R: [20, 82, -28, 56, 6, 76] } },
    feint: { chest: [-12, 24, -8], hips: [0, 28, 0], head: [6, -12, 0], armR: [0, 0, -34], armL: [0, 0, 26], dy: -0.05, arms: { L: [6, 50, -34, 44, 20, 104], R: [20, 82, -28, 56, 6, 76] } } },
  dr_upright: { cad: 0.9, run: { chest: [-38, 0, 0], head: [-2, 0, 0], armL: [8, 0, 22], armR: [8, 0, -22], forearmL: [24, 0, 0], forearmR: [24, 0, 0], arms: { L: [6, 78, -36, 60, 6, 80], R: [6, 78, -36, 60, 6, 80] } },
    sway: { chest: [0, 5, 0] },
    idle: { chest: [-22, 0, 0], head: [6, 0, 0], armL: [34, 0, 22], armR: [34, 0, -22], forearmL: [20, 0, 0], forearmR: [20, 0, 0], uplegR: [-26, 0, -4], legR: [28, 0, 0], arms: { L: [6, 78, -36, 60, 6, 80], R: [6, 78, -36, 60, 6, 80] } },
    feint: { chest: [-10, 50, 0], hips: [0, 50, 0], armL: [0, 0, 60], armR: [0, 0, -60], arms: { L: [6, 78, -36, 60, 6, 80], R: [6, 78, -36, 60, 6, 80] } } },
  dr_samba: { cad: 1.14, tap: 0.05, run: { chest: [-2, 0, 0], armL: [26, 0, 34], armR: [5, 0, -40], forearmL: [-4, 0, 0], forearmR: [-33, 0, 0], arms: { L: [6, 78, -34, 60, 10, 104], R: [6, 78, -34, 60, 10, 104] } },
    sway: { chest: [0, -40, -42], hips: [0, 20, 10], head: [0, 14, 16], armL: [0, 0, 32], armR: [0, 0, 32] },
    idle: { hips: [0, 0, 8], chest: [0, -8, -14], armL: [-10, 0, 34], armR: [-10, 0, -34], forearmL: [-40, 0, 0], forearmR: [-40, 0, 0], uplegR: [-34, 0, 0], legR: [40, 0, 0], arms: { L: [6, 78, -34, 60, 10, 104], R: [6, 78, -34, 60, 10, 104] } },
    feint: { hips: [0, 24, 22], chest: [4, -44, -38], uplegR: [-40, 0, -24], legR: [30, 0, 0], armL: [26, 0, 40], armR: [26, 0, -34], forearmL: [26, 0, 0], forearmR: [26, 0, 0], head: [0, 20, 14], dy: -0.03, arms: { L: [6, 78, -34, 60, 10, 104], R: [6, 78, -34, 60, 10, 104] } } },
  dr_close: { cad: 1.5, tap: 0.055, run: { chest: [18, 0, 0], head: [-6, 0, 0], armL: [8, 0, 30], armR: [8, 0, -30], forearmL: [-46, 0, 0], forearmR: [-46, 0, 0], dy: -0.25, arms: { L: [10, 74, -36, 60, 30, 122], R: [10, 74, -36, 60, 30, 122] } },
    sway: { chest: [0, 0, 6] },
    idle: { chest: [24, 0, 0], dy: -0.13, uplegL: [-28, 0, 18], uplegR: [-26, 0, -8], legL: [52, 0, 0], legR: [48, 0, 0], armL: [-10, 0, 28], armR: [-10, 0, -28], forearmL: [-50, 0, 0], forearmR: [-50, 0, 0], arms: { L: [10, 74, -36, 60, 30, 122], R: [10, 74, -36, 60, 30, 122] } },
    feint: { chest: [18, -16, -26], hips: [0, 0, -8], armL: [0, 0, 44], dy: -0.08, arms: { L: [10, 74, -36, 60, 30, 122], R: [10, 74, -36, 60, 30, 122] } } },
};

// ── 묻기 쉬운 줄로 (파일을 읽을 때 한 번만 만들어 얼린다) ─────────────────────────────

const D2R = Math.PI / 180;

/** 팔이 있을 자리를 안 적은 자세의 것: 팔꿈치는 어깨선까지, 뒤로는 사람 어깨만큼 */
const ARM = [-4, 88, -46, 78, 6, 132];
/** 자세 한 줄(도) → { dy, ball: 오른발로 공을 밟는가, k: 뼈 번호들, v: 뼈마다 x · y · z rad, lim: 두 팔의 자리 (L 여섯 · R 여섯, rad) | null } */
function pack(pose, arms) {
  const k = [], v = [], a = pose && pose.arms, lim = a || arms ? [...((a && a.L) || arms), ...((a && a.R) || arms)].map((x) => x * D2R) : null;
  for (const [name, r] of Object.entries(pose || {})) {
    if (name === 'dy' || name === 'ball' || name === 'arms') continue;
    k.push(POSE_BONES.indexOf(name));
    v.push(r[0] * D2R, r[1] * D2R, r[2] * D2R);
  }
  return Object.freeze({ dy: (pose && pose.dy) || 0, ball: !!(pose && pose.ball), k: Object.freeze(k), v: Object.freeze(v), lim: lim && Object.freeze(lim) });
}

/** 제 전공인 슛에서 폼을 더 크게 */
const SPECIALTY = { sh_bend: 'shot.curl', sh_stance: 'shot.knuckle', sh_volley: 'shot.first' };
/** 찬 뒤의 자세를 붙드는 틱: 번쩍임이 걷힌 뒤에 폼이 보이게 산 폼은 모두 더 오래 */
const KEEP = 10;
const upper = (f) => Object.fromEntries(Object.entries(f).filter(([k]) => /chest|head|arm/.test(k)));

function shotRow(id, f) {
  const hit = pack(f.hit, ARM), tail = pack(f.tail, ARM), rest = pack(f.rest || upper(f.tail), ARM), row = { 'shot.charge': Object.freeze({ wind: pack(f.wind, ARM), wide: f.wide ? pack(f.wide) : null, cad: f.cad }) };
  for (const part of ['shot.firm', 'shot.curl', 'shot.knuckle', 'shot.first']) row[part] = Object.freeze({ hit, tail, rest, hop: f.hop || 0, k: SPECIALTY[id] === part ? 1.2 : 1, keep: KEEP });
  return Object.freeze(row);
}

function dribRow(f) {
  return Object.freeze({ 'drib.run': Object.freeze({ run: pack(f.run, ARM), sway: pack(f.sway), cad: f.cad, act: f.act || '', guard: !!f.guard, tap: f.tap || 0 }), 'drib.idle': pack(f.idle, ARM), 'drib.feint': pack(f.feint, ARM) });
}

/**
 * 도전 모드의 드리블 기술 (docs/SHOP_SPEC.md 4.4): 걸음 위에 얹는 두 자세. 왼쪽으로 빠지는 것 기준이고 반대쪽은 거울상이다.
 *   fake 반대쪽으로 보내는 몸 · go 빠지는 몸 · at [보내는 몸이 다 되는 몫, 빠지는 몸으로 넘어가는 몫 둘, 걸음으로 돌아가기 시작하는 몫] · over 다리를 공 위로 돌린다(헛다리)
 * 룰렛은 도는 클립(spin_move)이 그대로 맡는다. 상태는 sim 의 'spin' 하나이고 act.ab 이 기술 id 다
 */
export const TRICKS = Object.freeze(Object.fromEntries(Object.entries({
  ab_phantom: { at: [0.10, 0.16, 0.42, 0.80], over: false,
    fake: { chest: [6, 26, 24], hips: [0, 10, 8], head: [0, -12, -8], armL: [0, 0, 50], armR: [0, 0, -34], dy: -0.05 },
    go: { chest: [20, -30, -36], hips: [0, -16, -16], head: [-6, 14, 14], armL: [30, 0, 26], armR: [-34, 0, -60], forearmL: [-30, 0, 0], forearmR: [-20, 0, 0], uplegR: [16, 0, -30], uplegL: [-30, 0, 8], legL: [30, 0, 0], dy: -0.13, arms: { L: [4, 80, -46, 60, 10, 120], R: [4, 56, -46, 60, 10, 120] } } },
  ab_step: { at: [0.22, 0.34, 0.60, 0.84], over: true,
    fake: { chest: [14, 34, 34], hips: [0, 14, 14], head: [0, -14, -12], armL: [0, 0, 76], armR: [0, 0, -40], dy: -0.09 },
    go: { chest: [22, -26, -30], hips: [0, -12, -12], head: [-8, 12, 10], armL: [28, 0, 24], armR: [-30, 0, -70], forearmR: [-20, 0, 0], uplegR: [10, 0, -22], dy: -0.09, arms: { L: [4, 80, -46, 60, 10, 120], R: [4, 60, -46, 60, 10, 120] } } },
  ab_burst: { at: [0.02, 0.04, 0.30, 0.75], over: false,
    fake: {}, go: { chest: [40, 0, 0], head: [-30, 0, 0], armL: [60, 0, 30], armR: [-50, 0, -24], forearmR: [-40, 0, 0], dy: -0.07 } },
}).map(([id, f]) => [id, Object.freeze({ at: Object.freeze(f.at), over: f.over, fake: pack(f.fake, ARM), go: pack(f.go, ARM) })])));

/** id → { 부분: 줄 }. 기본 둘은 줄이 없다 (부른 쪽이 지금의 동작을 쓴다) */
export const FORMS = Object.freeze({
  sh_basic: Object.freeze({}), dr_basic: Object.freeze({}),
  ...Object.fromEntries(Object.entries(SHOT).map(([id, f]) => [id, shotRow(id, f)])),
  ...Object.fromEntries(Object.entries(DRIB).map(([id, f]) => [id, dribRow(f)])),
});

// ── 팔을 제자리에 (motion.js 의 _style 이 자세를 다 얹은 뒤 한 번 부른다) ─────────────

const SOFT = 14 * D2R, T3 = new Float64Array(3), U3 = new Float64Array(3), F3 = new Float64Array(3), Q4 = new Float64Array(4), S4 = new Float64Array(4), A4 = new Float64Array(4), B4 = new Float64Array(4);
/** 끝에 가까워질수록 천천히 가서 끝을 넘지 않는다: 흔들기가 멎지 않고 눌린다 */
const squash = (x, lo, hi) => { const m = Math.min(SOFT, (hi - lo) / 2); return x > hi - m ? hi - m * Math.exp((hi - m - x) / m) : x < lo + m ? lo + m * Math.exp((x - lo - m) / m) : x; };
/** o = a · b (사원수) */
function mul(o, a, b) { const x = a[0], y = a[1], z = a[2], w = a[3], p = b[0], q = b[1], r = b[2], s = b[3]; o[0] = w * p + x * s + y * r - z * q; o[1] = w * q - x * r + y * s + z * p; o[2] = w * r + x * q - y * p + z * s; o[3] = w * s - x * p - y * q - z * r; return o; }
/** v 를 q 만큼(back 이면 거꾸로) 돌린다 */
function spin(v, q, back) { const x = back ? -q[0] : q[0], y = back ? -q[1] : q[1], z = back ? -q[2] : q[2], w = q[3], a = v[0], b = v[1], c = v[2], p = 2 * (y * c - z * b), r = 2 * (z * a - x * c), s = 2 * (x * b - y * a); v[0] = a + w * p + y * s - z * r; v[1] = b + w * r + z * p - x * s; v[2] = c + w * s + x * r - y * p; return v; }
/** 뼈가 쉬는 자세에서 돈 양 (정규 좌표): P · q · W⁻¹ */
function turned(o, B) { const P = B.P, W = B.W, q = B.bone.quaternion; A4[0] = P.x; A4[1] = P.y; A4[2] = P.z; A4[3] = P.w; B4[0] = q.x; B4[1] = q.y; B4[2] = q.z; B4[3] = q.w; mul(o, A4, B4); A4[0] = o[0]; A4[1] = o[1]; A4[2] = o[2]; A4[3] = o[3]; B4[0] = -W.x; B4[1] = -W.y; B4[2] = -W.z; B4[3] = W.w; return mul(o, A4, B4); }
/** 뼈를 축 v(부모의 정규 좌표, 길이 = sin) · cos 만큼 돌린다. 축을 부모 좌표로 옮겨(ax) 앞에 곱한다 */
function roll(B, v, c) {
  const l = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]); if (l < 1e-6) return;
  const h = Math.atan2(l, c) / 2, s = Math.sin(h) / l, K = B.ax, q = B.bone.quaternion, x = v[0] * s, y = v[1] * s, z = v[2] * s;
  A4[0] = x * K[0] + y * K[3] + z * K[6]; A4[1] = x * K[1] + y * K[4] + z * K[7]; A4[2] = x * K[2] + y * K[5] + z * K[8]; A4[3] = Math.cos(h); B4[0] = q.x; B4[1] = q.y; B4[2] = q.z; B4[3] = q.w; mul(S4, A4, B4); q.set(S4[0], S4[1], S4[2], S4[3]);
}

/** 두 팔을 L(자세들의 자리를 무게로 모은 것: 왼팔 여섯 · 오른팔 여섯) ÷ W 의 자리로 누른다. 무게가 1 보다 작으면 그만큼만 */
export function fitArms(rig, L, W) {
  const w = W < 1 ? W : 1, G = rig.bones;
  for (let j = 0; j < 2; j++) {
    const g = j ? -1 : 1, S = j ? G.shoulderR : G.shoulderL, A = j ? G.armR : G.armL, E = j ? G.forearmR : G.forearmL, H = j ? G.handR : G.handL, o = 6 * j; if (!S || !A || !E || !H) continue;
    turned(Q4, S); const q0 = Q4[0], q1 = Q4[1], q2 = Q4[2], q3 = Q4[3]; turned(S4, A); A4[0] = q0; A4[1] = q1; A4[2] = q2; A4[3] = q3; mul(Q4, A4, S4);      // Q4 = 가슴에서 본 위팔
    let x = E.pos.x - A.pos.x, y = E.pos.y - A.pos.y, z = E.pos.z - A.pos.z, l = Math.sqrt(x * x + y * y + z * z); U3[0] = x / l; U3[1] = y / l; U3[2] = z / l;
    turned(S4, E); x = H.pos.x - E.pos.x; y = H.pos.y - E.pos.y; z = H.pos.z - E.pos.z; l = Math.sqrt(x * x + y * y + z * z); const l1 = l; F3[0] = x / l; F3[1] = y / l; F3[2] = z / l; spin(F3, S4, false);
    // 팔꿈치: 위팔의 좌표에서 굽은 각을 누른다
    const c = U3[0] * F3[0] + U3[1] * F3[1] + U3[2] * F3[2], b0 = Math.acos(c > 1 ? 1 : c < -1 ? -1 : c), db = (squash(b0, L[o + 4] / W, L[o + 5] / W) - b0) * w;
    if (Math.abs(db) > 0.004 && b0 > 0.05) { T3[0] = U3[1] * F3[2] - U3[2] * F3[1]; T3[1] = U3[2] * F3[0] - U3[0] * F3[2]; T3[2] = U3[0] * F3[1] - U3[1] * F3[0]; l = Math.sin(db) / Math.sin(b0); T3[0] *= l; T3[1] *= l; T3[2] *= l; roll(E, T3, Math.cos(db)); }
    // 위팔: 옆으로 든 각과 앞뒤 각을 누르고, 두 쪽을 잇는 가장 짧은 돌림을 어깨뼈의 좌표에서 얹는다
    spin(U3, Q4, false); const fz = U3[2] > 1 ? 1 : U3[2] < -1 ? -1 : U3[2], f0 = Math.asin(fz); let a0 = Math.atan2(g * U3[0], -U3[1]); if (a0 < -Math.PI / 2) a0 += 2 * Math.PI;
    const f = f0 + (squash(f0, L[o + 2] / W, L[o + 3] / W) - f0) * w, a = a0 + (squash(a0, L[o] / W, L[o + 1] / W) - a0) * w;
    if (Math.abs(f - f0) >= 0.004 || Math.abs(a - a0) >= 0.004) {
      const cf = Math.cos(f), nx = g * Math.sin(a) * cf, ny = -Math.cos(a) * cf, nz = Math.sin(f);
      T3[0] = U3[1] * nz - U3[2] * ny; T3[1] = U3[2] * nx - U3[0] * nz; T3[2] = U3[0] * ny - U3[1] * nx; A4[0] = q0; A4[1] = q1; A4[2] = q2; A4[3] = q3; spin(T3, A4, true); roll(A, T3, U3[0] * nx + U3[1] * ny + U3[2] * nz);
      U3[0] = nx; U3[1] = ny; U3[2] = nz;
    }
    // 비틀림: 굽힌 아래팔이 등 위로 접혀 올라가지 않게 위팔을 제 축으로 되돌린다 (쭉 편 팔의 비틀림은 보이지 않다가, 폼이 팔꿈치를 굽히는 순간 날개처럼 드러난다).
    // 재는 법은 tools/animlib/arms.mjs 의 twist 와 같다: 내린 팔을 가장 짧게 들었을 때 아래팔이 굽는 쪽(z)에서 바깥(x)으로 돈 각
    const lift = Math.acos(U3[1] < -1 ? 1 : U3[1] > 1 ? -1 : -U3[1]), k = Math.min(1, Math.max(0, (Math.acos(c > 1 ? 1 : c < -1 ? -1 : c) + db) / D2R / 24 - 0.7)) * Math.min(1, Math.max(0, (128 - lift / D2R) / 16)) * w; if (k <= 0) continue;
    turned(S4, A); A4[0] = q0; A4[1] = q1; A4[2] = q2; A4[3] = q3; mul(Q4, A4, S4); turned(S4, E); F3[0] = x / l1; F3[1] = y / l1; F3[2] = z / l1; spin(F3, S4, false); spin(F3, Q4, false);
    const h = 1 / (1 - U3[1]), sx = U3[0] * h, sz = U3[2] * h, dn = F3[0] * U3[0] + F3[1] * (U3[1] - 1) + F3[2] * U3[2], t0 = Math.atan2(g * (F3[0] - sx * dn), F3[2] - sz * dn), up = lift > 40 * D2R ? Math.min(1, (lift / D2R - 40) / 40) * 26 : 0;
    const dt = -g * (squash(t0, -100 * D2R, (80 + up) * D2R) - t0) * k; if (Math.abs(dt) < 0.004) continue;
    const sn = Math.sin(dt); T3[0] = U3[0] * sn; T3[1] = U3[1] * sn; T3[2] = U3[2] * sn; A4[0] = q0; A4[1] = q1; A4[2] = q2; A4[3] = q3; spin(T3, A4, true); roll(A, T3, Math.cos(dt));
  }
}
