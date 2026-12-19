// tools/pipeline/lib/weapon_attach.js — 무기·상징 소품을 영웅 뼈에 붙이는 순수 계산 (FABLE_PLAN 5.1 의 12번).
// three 를 인자로 받는다(브라우저 · node 어디서나, 들여오기 경로에 묶이지 않게). DOM · 전역 상태 없음.
// 나중에 src/gfx/chars/ 로 옮겨 actor.js 가 부르게 한다 — 옮길 때 이 파일을 그대로 복사하고 THREE 만 '../three.js' 에서 넘긴다.
//
// 데이터: weapons.json 의 heroes[id] = { kind, slot, bone, offset, snap, gap, pivot, rotation, scale, tint }
//   모든 수는 "모델 공간" — 영웅 GLB · 대역 인형 공통의 쉬는 자세(A 자세), 키 1.8 m, +Y 위, +Z 앞, +X 영웅의 왼쪽, 미터.
//   socket   = (쉬는 자세에서 bone 의 모델 공간 위치) + offset
//   snap     = 'back'  → socket.z = (socket 둘레 몸 표면의 가장 뒤 z) − gap     (등 표면에 딱 붙인다)
//              'hipL'  → socket.x = (socket 둘레 몸 표면의 가장 왼쪽 x) + gap   (왼 허리 바깥)
//              'hipR'  → socket.x = (… 가장 오른쪽 x) − gap
//              null    → offset 그대로
//   놓기     M_model = T(socket) · R(rotation, 도, 오일러 'XYZ' = three 기본) · S(scale) · T(−pivot)
//   뼈에     M_local = inverse(bone 의 쉬는 자세 모델 공간 행렬) · M_model   → 무기를 bone 의 자식으로 넣는다
// 그래서 뼈의 쉬는 회전 · Armature 크기(0.01) 가 영웅마다 달라도(Meshy 리그 / 대역 인형 단위 회전) 같은 자리에 붙는다.

export const SLOTS = Object.freeze(['back', 'hip', 'hand-idle']);
export const SNAPS = Object.freeze(['back', 'hipL', 'hipR']);
export const TINTS = Object.freeze(['team', 'team2', 'gold', 'metal', 'none']);

/** 'tint' 값 → '#RRGGBB' 또는 null(물들이지 않음). team = { primary, secondary } */
export function tintColor(tint, team) {
  switch (tint) {
    case 'team': return (team && team.primary) || null;
    case 'team2': return (team && team.secondary) || null;
    case 'gold': return '#E8C36A';
    case 'metal': return '#C9CED6';
    default: return null;
  }
}

/**
 * 몸 표면 재기 — 축에 나란한 광선을 몸 삼각형에 쏜다(꼭짓점만 보면 상자 몸의 모서리를 놓친다).
 * body = BufferGeometry 또는 { position, index } (모델 공간, 쉬는 자세 — 영웅 GLB 의 스킨 메시는 position 이 곧 쉬는 자세의 모델 공간이다).
 * 'back' : socket 둘레 광선 6개를 뒤(−Z)에서 앞으로 쏘아, 몸통 뒤쪽(z < 0.1) 첫 표면 중 가장 뒤의 z
 * 'hipL' : 왼쪽(+X) 밖에서 안으로 쏘아, |x| < maxSide (팔 · 손 제외) 인 표면 중 가장 바깥 x.  'hipR' 은 거울
 * → 수 하나, 맞은 데가 없으면 null.
 */
export function sampleSurface(body, snap, socket, box = {}) {
  const attr = body && (body.attributes ? body.attributes.position : body.position);
  const P = attr && (attr.array || attr);
  if (!P || !P.length) return null;
  const idxAttr = body.index !== undefined ? body.index : null;
  const I = idxAttr ? (idxAttr.array || idxAttr) : null;
  const triCount = I ? Math.floor(I.length / 3) : Math.floor(P.length / 9);
  const maxSide = box.maxSide ?? 0.34;
  const offs = box.offsets ?? [[-0.045, -0.03], [0, -0.03], [0.045, -0.03], [-0.045, 0.03], [0, 0.03], [0.045, 0.03]];
  const back = snap === 'back';
  const sideSign = snap === 'hipR' ? -1 : 1;
  // 광선마다: 'back' 은 XY 평면의 점 (u,v) = (x,y), 깊이 = z.  'hip' 은 (u,v) = (z,y), 깊이 = x
  let best = null;
  for (const [du, dv] of offs) {
    const u = back ? socket[0] + du : socket[2] + du;
    const v = socket[1] + dv;
    let rayBest = null;
    for (let t = 0; t < triCount; t++) {
      const a = I ? I[3 * t] : 3 * t, b = I ? I[3 * t + 1] : 3 * t + 1, c = I ? I[3 * t + 2] : 3 * t + 2;
      const ax = P[3 * a], ay = P[3 * a + 1], az = P[3 * a + 2];
      const bx = P[3 * b], by = P[3 * b + 1], bz = P[3 * b + 2];
      const cx = P[3 * c], cy = P[3 * c + 1], cz = P[3 * c + 2];
      const au = back ? ax : az, bu = back ? bx : bz, cu = back ? cx : cz;
      // 빠른 거르기: v(=y) 범위
      if ((ay < v && by < v && cy < v) || (ay > v && by > v && cy > v)) continue;
      if ((au < u && bu < u && cu < u) || (au > u && bu > u && cu > u)) continue;
      const d = (bu - au) * (cy - ay) - (cu - au) * (by - ay);
      if (Math.abs(d) < 1e-12) continue;
      const w1 = ((u - au) * (cy - ay) - (cu - au) * (v - ay)) / d;
      const w2 = ((bu - au) * (v - ay) - (u - au) * (by - ay)) / d;
      if (w1 < 0 || w2 < 0 || w1 + w2 > 1) continue;
      const w0 = 1 - w1 - w2;
      const depth = back ? w0 * az + w1 * bz + w2 * cz : w0 * ax + w1 * bx + w2 * cx;
      if (back) {
        if (depth > 0.1) continue;
        if (rayBest === null || depth < rayBest) rayBest = depth;
      } else {
        const sx = depth * sideSign;
        if (sx < 0 || sx > maxSide) continue;
        if (rayBest === null || sx > rayBest) rayBest = sx;
      }
    }
    if (rayBest === null) continue;
    if (best === null || (back ? rayBest < best : rayBest > best)) best = rayBest;
  }
  return best === null ? null : (back ? best : best * sideSign);
}

/** spec 과 쉬는 자세 정보 → 모델 공간 socket [x,y,z] (snap 적용). bonePos = 쉬는 자세 뼈의 모델 공간 위치 [x,y,z], body = sampleSurface 의 body */
export function socketOf(spec, bonePos, body) {
  const o = spec.offset || [0, 0, 0];
  const s = [bonePos[0] + o[0], bonePos[1] + o[1], bonePos[2] + o[2]];
  const gap = spec.gap ?? 0.012;
  if (spec.snap && body) {
    const v = sampleSurface(body, spec.snap, s);
    if (v !== null) {
      if (spec.snap === 'back') s[2] = v - gap;
      else if (spec.snap === 'hipL') s[0] = v + gap;
      else if (spec.snap === 'hipR') s[0] = v - gap;
    }
  }
  return s;
}

/** M_model (THREE.Matrix4) = T(socket) · R · S · T(−pivot) */
export function modelMatrix(THREE, spec, socket) {
  const d = Math.PI / 180;
  const r = spec.rotation || [0, 0, 0];
  const sc = spec.scale ?? 1;
  const svec = Array.isArray(sc) ? new THREE.Vector3(sc[0], sc[1], sc[2]) : new THREE.Vector3(sc, sc, sc);
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0] * d, r[1] * d, r[2] * d, 'XYZ'));
  const m = new THREE.Matrix4().compose(new THREE.Vector3(socket[0], socket[1], socket[2]), q, svec);
  const p = spec.pivot || [0, 0, 0];
  if (p[0] || p[1] || p[2]) m.multiply(new THREE.Matrix4().makeTranslation(-p[0], -p[1], -p[2]));
  return m;
}

/**
 * 무기 하나를 붙인다. 모델이 쉬는 자세일 때(애니메이터가 돌기 전, actor 를 만드는 자리) 부른다.
 *   model    : 영웅 GLB 의 scene 또는 buildPlaceholder().scene (root.scale 을 걸기 전의 모델 공간)
 *   bone     : THREE.Bone (spec.bone 이름으로 찾은 것)
 *   body     : 몸 메시의 geometry (skinned.geometry, 쉬는 자세 모델 공간) — snap 에 쓴다. 없으면 snap 없이 offset 그대로
 *   weapon   : 무기 GLB 의 scene (loadGLB 의 복제)
 * → { holder, socket }   holder 는 bone 의 자식으로 이미 들어가 있다. holder.visible 로 끄고 켠다.
 */
export function attachWeapon(THREE, { model, bone, body, weapon, spec }) {
  model.updateMatrixWorld(true);
  const invModel = new THREE.Matrix4().copy(model.matrixWorld).invert();
  const boneModel = new THREE.Matrix4().multiplyMatrices(invModel, bone.matrixWorld);
  const bp = new THREE.Vector3().setFromMatrixPosition(boneModel);
  const socket = socketOf(spec, [bp.x, bp.y, bp.z], body);
  const local = new THREE.Matrix4().copy(boneModel).invert().multiply(modelMatrix(THREE, spec, socket));
  const holder = new THREE.Group();
  holder.name = 'weapon:' + spec.kind;
  local.decompose(holder.position, holder.quaternion, holder.scale);
  holder.add(weapon);
  bone.add(holder);
  return { holder, socket };
}

/** 무기 GLB 의 wpn_tint 재질에 색을 곱한다 (재질은 복제해서). color = '#RRGGBB' | null */
export function tintWeapon(THREE, weapon, color) {
  if (!color) return 0;
  let n = 0;
  weapon.traverse((o) => {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const out = mats.map((m) => {
      if (!m || m.name !== 'wpn_tint') return m;
      n++;
      const c = m.clone();
      c.color = new THREE.Color(color);
      return c;
    });
    o.material = Array.isArray(o.material) ? out : out[0];
  });
  return n;
}
