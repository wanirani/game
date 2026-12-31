// tools/pipeline/lib/weapon_attach.js — 무기·상징 소품을 붙이는 도구 쪽 입구 (FABLE_PLAN 5.1 의 12번).
// 자리 계산은 게임과 같은 파일(src/gfx/chars/weapon_fit.js)을 그대로 쓴다. 여기 남은 것은 검수 페이지용 붙이기 · 물들이기뿐이다.
// 게임은 src/gfx/chars/weapons.js 가 붙인다 (도형 하나로 합치고 재질을 나눠 쓴다).

import { socketOf, modelMatrix } from '../../../src/gfx/chars/weapon_fit.js';
export * from '../../../src/gfx/chars/weapon_fit.js';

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
