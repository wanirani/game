// src/gfx/fx/ship.js — 거북선 (궁극기 '거북선 돌격'의 소환물). 담당 gfx-fx. ents.js 가 읽는다 (경기 장면에서만).
//# allFunctionsCalledOnLoad
// props/turtle_ship.glb 가 들어오면 그 모델이 대신한다 (summons.js). 그때까지의 단순한 모습이라 첫 프레임부터 배로 읽히는 것만 남겼다:
// 앞이 뾰족한 나무 배, 쇠못이 줄지어 박힌 둥근 철갑 지붕, 이물에 솟은 용머리, 노와 포문, 뒤의 깃발, 배를 감싸는 물살.
// 앞 = +z. 길이 7 m. 규칙은 시전자를 소환물 가운데의 2.5 m 앞에 세우므로 배를 SHIP_BACK 만큼 물려, 용머리가 시전자의 머리 위로 나오고
// 그의 앞에 뜬 공이 보이게 한다. 조각의 뜻은 walls.js 의 bake.

import * as THREE from '../three.js';
import { bake, bakedOf, Prop } from './walls.js';
import { SHIP_BACK } from '../camera/shots.js';

const PI = Math.PI;
const ROOF = { y: 1.12, r: 1.12, len: 4.3, z: -0.45 };       // 지붕: 배에 반쯤 묻힌 누운 통

function parts() {
  const L = [];
  // 배: 위에서 본 윤곽을 높이로 뽑는다. 아래는 어둡고 위 난간은 밝다
  L.push(['shp', ['ship', 2.36, 6.6, 0.95], [0, 0.55, -0.2], [PI / 2, 0, 0], '#7A4A22']);
  L.push(['shp', ['ship', 2.66, 6.9, 0.16], [0, 1.06, -0.2], [PI / 2, 0, 0], '#C98A44']);
  L.push(['shp', ['ship', 3.5, 7.9, 0.05], [0, 0.05, -0.2], [PI / 2, 0, 0], '!#8FD8FF']);                         // 배가 가르는 물살
  // 지붕: 통 + 둥근 앞뒤 + 철판 이음매
  L.push(['cyl', [ROOF.r, ROOF.r, ROOF.len, 14], [0, ROOF.y, ROOF.z], [PI / 2, 0, 0], '#4A5868']);
  for (const s of [-1, 1]) L.push(['cone', [ROOF.r, 0.85, 14], [0, ROOF.y, ROOF.z + s * (ROOF.len / 2 + 0.42)], [s * PI / 2, 0, 0], '#5C6C7E']);
  for (let i = 0; i < 5; i++) L.push(['tor', [ROOF.r + 0.015, 0.045, PI, 5, 14], [0, ROOF.y, ROOF.z - ROOF.len / 2 + (i + 0.5) * (ROOF.len / 5)], null, '#26303C']);
  // 쇠못: 지붕 결을 따라 다섯 줄
  for (let r = 0; r < 5; r++) {
    const a = (r - 2) * 0.56;
    for (let i = 0; i < 6; i++) {
      const z = ROOF.z - ROOF.len / 2 + 0.36 + i * ((ROOF.len - 0.72) / 5) + (r % 2 ? 0.18 : 0), d = ROOF.r + 0.17;
      L.push(['cone', [0.085, 0.44, 5], [Math.sin(a) * d, ROOF.y + Math.cos(a) * d, z], [0, 0, -a], '#E9EEF4']);
    }
  }
  // 옆: 포문과 노
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
    const z = -2.1 + i * 0.92;
    L.push(['box', [0.1, 0.24, 0.34], [s * 1.17, 0.74, z], null, '#1C1620']);
    L.push(['box', [1.5, 0.07, 0.12], [s * 1.8, 0.42, z + 0.42], [0, 0, -s * 0.42], '#C9482F']);
  }
  // 용머리: 목 · 갈기 · 머리 · 벌린 입 · 뿔 · 눈
  L.push(['rib', [0.27, [[0, 0.95, 2.55], [0, 1.5, 2.95], [0, 2.05, 3.0], [0, 2.4, 3.3]], 10], null, null, '#B8822A']);
  for (let i = 0; i < 4; i++) L.push(['cone', [0.12, 0.42, 4], [0, 1.42 + i * 0.33, 2.62 - (i === 3 ? 0.02 : 0) + i * 0.02], [-1.2, 0, 0], '#C93A2E']);
  L.push(['box', [0.62, 0.46, 0.78], [0, 2.5, 3.42], [0.08, 0, 0], '#F0BE3C']);
  L.push(['box', [0.5, 0.24, 0.62], [0, 2.52, 3.98], [0.06, 0, 0], '#F0BE3C']);
  L.push(['box', [0.44, 0.12, 0.6], [0, 2.18, 3.86], [0.34, 0, 0], '#C93A2E']);
  L.push(['sph', [0.15, 8, 6], [0, 2.32, 3.86], null, '!#FFB43A']);
  for (const s of [-1, 1]) {
    L.push(['cone', [0.09, 0.62, 5], [s * 0.22, 2.96, 3.16], [-0.75, 0, -s * 0.28], '#F4EFE3']);
    L.push(['sph', [0.085, 6, 5], [s * 0.3, 2.66, 3.7], null, '!#FFF3B0']);
    L.push(['box', [0.05, 0.05, 0.5], [s * 0.34, 2.42, 4.2], [0, s * 0.5, 0], '#C93A2E']);
  }
  // 고물의 깃발
  L.push(['cyl', [0.05, 0.05, 2.3, 6], [0, 2.1, -3.2], null, '#5A3A1E']);
  L.push(['shp', ['banner', 0.95, 0.85, 0.05], [0, 2.8, -3.2], [0, PI / 2, 0], '#D8332A']);
  return L;
}

/** 개체의 자리에서 본 배의 상자 (카메라와 공 사이를 가리는지 재는 데 쓴다) */
export const SHIP_BOX = new THREE.Box3(new THREE.Vector3(-1.35, 0, -3.5 - SHIP_BACK), new THREE.Vector3(1.35, 2.7, 4.3 - SHIP_BACK));

/** 모델(props/turtle_ship.glb)의 배: 둥근 지붕이라 상자 하나로 재면 옆 · 앞의 빈 곳까지 배로 쳐서, 공이 보이는데도 배가 비쳤다 → 선체 · 지붕 · 용머리 */
export const SHIP_BOXES = Object.freeze([[-1.25, 0, -3.3, 1.25, 1.25, 2.6], [-0.75, 1.25, -2.4, 0.75, 2.3, 2.2], [-0.42, 0.45, 2.1, 0.42, 1.8, 3.45]]
  .map((b) => new THREE.Box3(new THREE.Vector3(b[0], b[1], b[2] - SHIP_BACK), new THREE.Vector3(b[3], b[4], b[5] - SHIP_BACK))));

/** 거북선 하나 → Prop (모습 · 진하기는 ents.js 가 다룬다). 솟기는 소환물의 등장 곡선이 맡으므로 처음부터 온전한 모양이다 */
export function buildShip() {
  const p = new Prop(bakedOf('summon:turtle_ship', () => bake(parts(), '#FFFFFF', '#FFFFFF', 0.03)));
  p.grow = 1;
  p.obj.position.z = -SHIP_BACK;
  return p;
}
