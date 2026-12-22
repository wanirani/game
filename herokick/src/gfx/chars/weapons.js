// src/gfx/chars/weapons.js — 영웅의 무기 · 상징을 등이나 허리에 멘다. 담당 gfx-chars. 늦게 읽는다 (actor.js, 가장 낮은 화질에서는 받지 않는다).
// 축구를 하는 동안 손은 늘 비어 있다. 자리는 weapon_data.js(tools/pipeline/weapons.json 에서 뽑음), 계산은 weapon_fit.js.
// 무기 하나 = 드로 콜 하나: 재질 세 조각(wpn_base · wpn_metal · wpn_tint)을 꼭짓점 색으로 합치고, 외곽선 껍데기도 같은 도형에 넣는다.
// 도형은 (종류, 물들인 색)마다 하나를 선수끼리 나눠 쓴다. 재질은 배우마다 하나지만 셰이더 프로그램은 하나다:
// 배우의 유니폼(uFlash · uTint · uFill)을 나눠 써서 맞은 순간의 흰 번쩍임 · 얼음 색 · 채움빛이 몸과 무기에 같은 프레임에 묻는다.
// 감추기: 몸통이 눕거나 주저앉거나(슬라이드 · 넘어짐 · 다이빙 · 오버헤드) 무기 끝이 땅에 닿으면 감추고, 다시 일어서면 보인다.
// 클립 이름이 아니라 자세를 보므로 새 동작이 생겨도 그대로 맞는다.

import * as THREE from '../three.js';
import { peekGLB } from '../gltf.js';
import { WEAPON_FILES, HERO_WEAPONS } from './weapon_data.js';
import { socketOf, modelMatrix, tintColor } from './weapon_fit.js';

const LINE = 0.011;                                   // 외곽선 두께 (m, 모델 공간)
// 감추고 다시 보이는 문턱. up 몸통이 선 정도(1 = 곧게), sit 메는 뼈의 높이 ÷ 섰을 때의 높이, low 무기 끝의 높이(m).
// 전력 질주는 up 0.52 까지 숙이지만 sit 은 높고, 슬라이드는 sit 이 낮다. 일어선 채 hold 프레임이 지나야 다시 보인다 (깜박임 방지).
const HIDE = Object.freeze({ up: 0.45, sit: 0.62, low: 0.03 });
const SHOW = Object.freeze({ up: 0.5, sit: 0.72, low: 0.1, hold: 8 });
const INK = new THREE.Color('#101018');

/** 종류마다의 크기 배율 (weapon_data.js 의 scale 에 곱한다). 도끼 · 붓 · 지팡이는 사람보다 커서 경기 거리에서 몸을 가렸다 */
const SIZE = Object.freeze({ axe: 0.78, brush: 0.78, staff: 0.82, spear: 0.9 });
/** 방패의 면: 상아색 쐐기를 없애고 어두운 한 색으로 칠한다 (팀 색 × 이 값). 둥글고 흰 무늬가 있으면 골키퍼가 공을 안은 것처럼 보였다 */
const SHIELD_FACE = 0.34;
const PROGRAM_KEY = 'hk-weapon-v2';

const parts = new Map();     // 종류 → Promise<합친 도형 조각 | null>
const geos = new Map();      // 종류|색 → BufferGeometry

/** 배우의 유니폼을 나눠 쓰는 재질. 외곽선 껍데기의 꼭짓점(먹색)은 번쩍이지 않는다 */
function makeMaterial(u) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0 });
  m.name = 'weapon';
  m.onBeforeCompile = (sh) => {
    for (const k of ['uFlash', 'uFlashColor', 'uTint', 'uTintAmount', 'uFill', 'uFillColor']) sh.uniforms[k] = u[k];
    sh.fragmentShader = 'uniform float uFlash;\nuniform vec3 uFlashColor;\nuniform vec3 uTint;\nuniform float uTintAmount;\nuniform float uFill;\nuniform vec3 uFillColor;\n' + sh.fragmentShader
      .replace('#include <opaque_fragment>', `{
    const vec3 hkW = vec3(0.2126, 0.7152, 0.0722);
    float hkBody = step(0.012, max(vColor.r, max(vColor.g, vColor.b)));
    float hkA = dot(diffuseColor.rgb, hkW), hkL = dot(outgoingLight, hkW) / max(hkA, 1e-3);
    outgoingLight += diffuseColor.rgb * uFillColor * (uFill * uFill / max(uFill + hkL, 1e-3));
    outgoingLight = mix(outgoingLight, uTint * (0.35 + 0.9 * hkA), uTintAmount * hkBody);
    outgoingLight = mix(outgoingLight, uFlashColor, clamp(uFlash, 0.0, 1.0) * hkBody);
  }
  #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => PROGRAM_KEY;
  return m;
}

/** GLB 의 조각들을 한 도형으로: 앞쪽은 무기, 뒤쪽은 뒤집어 부풀린 외곽선 껍데기 */
function merge(scene) {
  const pos = [], nor = [], col = [], tint = [], idx = [];
  const v = new THREE.Vector3(), n = new THREE.Vector3(), nm = new THREE.Matrix3();
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry, P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, base = pos.length / 3;
    nm.getNormalMatrix(o.matrixWorld);
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld);
      n.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
      pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z);
      const k = o.material.color;
      col.push((C ? C.getX(i) : 1) * k.r, (C ? C.getY(i) : 1) * k.g, (C ? C.getZ(i) : 1) * k.b);
      tint.push(o.material.name === 'wpn_tint' ? 1 : 0);
    }
    const count = g.index ? g.index.count : P.count;
    for (let i = 0; i < count; i++) idx.push(base + (g.index ? g.index.getX(i) : i));
  });
  const count = pos.length / 3, tris = idx.length;
  // 껍데기: 같은 자리의 꼭짓점끼리 법선을 모아야 모서리가 벌어지지 않는다
  const sum = new Map(), key = (i) => Math.round(pos[3 * i] * 2000) + ',' + Math.round(pos[3 * i + 1] * 2000) + ',' + Math.round(pos[3 * i + 2] * 2000);
  for (let i = 0; i < count; i++) {
    const k = key(i), s = sum.get(k) || [0, 0, 0];
    s[0] += nor[3 * i]; s[1] += nor[3 * i + 1]; s[2] += nor[3 * i + 2];
    sum.set(k, s);
  }
  for (let i = 0; i < count; i++) {
    const s = sum.get(key(i)), l = Math.hypot(s[0], s[1], s[2]) || 1;
    for (let a = 0; a < 3; a++) { pos.push(pos[3 * i + a] + (s[a] / l) * LINE); nor.push(nor[3 * i + a]); }
    col.push(INK.r, INK.g, INK.b); tint.push(0);
  }
  for (let t = 0; t < tris; t += 3) idx.push(count + idx[t], count + idx[t + 2], count + idx[t + 1]);
  return {
    position: new THREE.Float32BufferAttribute(pos, 3), normal: new THREE.Float32BufferAttribute(nor, 3),
    index: new THREE.Uint16BufferAttribute(idx, 1), col, tint,
  };
}

function loadParts(kind) {
  if (!parts.has(kind)) parts.set(kind, peekGLB(WEAPON_FILES[kind]).then((g) => (g ? merge(g.scene) : null)));
  return parts.get(kind);
}

/** 자리 · 법선은 종류마다 하나, 색만 물들인 색마다 따로 */
function geometryOf(kind, part, hex) {
  const key = kind + '|' + (hex || '');
  let g = geos.get(key);
  if (!g) {
    g = new THREE.BufferGeometry();
    g.setAttribute('position', part.position);
    g.setAttribute('normal', part.normal);
    g.setIndex(part.index);
    const c = new THREE.Color(hex || '#ffffff'), k = [c.r, c.g, c.b], out = new Float32Array(part.col.length);
    for (let i = 0; i < out.length; i++) out[i] = part.col[i] * (part.tint[(i / 3) | 0] ? k[i % 3] : 1);
    if (kind === 'shield') for (let i = 0; i < out.length; i += 3) {
      const face = part.tint[(i / 3) | 0] || (part.col[i + 1] > 0.6 && part.col[i + 2] > 0.35);      // 물들이는 면 + 상아색 쐐기 (금속 테는 파랑이 낮다)
      if (face) for (let a = 0; a < 3; a++) out[i + a] = k[a] * SHIELD_FACE;
    }
    g.setAttribute('color', new THREE.BufferAttribute(out, 3));
    g.computeBoundingBox();
    g.computeBoundingSphere();
    geos.set(key, g);
  }
  return g;
}

/** 배우 하나의 무기. 뼈의 자식으로 들어간다 */
class Weapon extends THREE.Mesh {
  constructor(spec, part, colors, up, rest, uniforms) {
    super(undefined, makeMaterial(uniforms));
    // '_outline' 으로 끝나는 메시는 그림자 · 삼각형 셈 · 잔상 복제에서 빠진다 (actor.js)
    this.name = 'weapon_outline';
    this.spec = spec;
    this.part = part;
    this.up3 = up;             // 뼈 공간에서 본 '몸통의 위쪽' (쉬는 자세의 +Y)
    this.rest = rest;          // 섰을 때 메는 뼈의 높이 (m)
    this.wait = 0;
    this.matrixAutoUpdate = false;
    this.tint(colors);
  }

  tint(colors) { this.geometry = geometryOf(this.spec.kind, this.part, tintColor(this.spec.tint, colors)); }

  /** 렌더 프레임마다. 바로 앞 프레임의 뼈 자리로 판단한다 (할당 없음) */
  tick(actor) {
    const b = this.parent.matrixWorld.elements, u = this.up3;
    const x = b[0] * u.x + b[4] * u.y + b[8] * u.z, y = b[1] * u.x + b[5] * u.y + b[9] * u.z, z = b[2] * u.x + b[6] * u.y + b[10] * u.z;
    const up = y / (Math.sqrt(x * x + y * y + z * z) || 1);
    const sit = b[13] / this.rest;
    const m = this.matrixWorld.elements, lo = this.geometry.boundingBox.min, hi = this.geometry.boundingBox.max;
    // 상자의 여덟 모서리 가운데 가장 낮은 높이
    const low = m[13] + Math.min(m[1] * lo.x, m[1] * hi.x) + Math.min(m[5] * lo.y, m[5] * hi.y) + Math.min(m[9] * lo.z, m[9] * hi.z);
    if (actor.weaponOff || actor.ghost < 0.99 || up < HIDE.up || sit < HIDE.sit || low < HIDE.low) { this.wait = SHOW.hold; this.visible = false; return; }
    if (this.wait > 0) {
      if (up > SHOW.up && sit > SHOW.sit && low > SHOW.low) this.wait -= 1;
      this.visible = this.wait === 0;
    }
  }
}

/** 배우에게 무기를 멘다. 쉬는 자세는 뼈대의 boneInverses 에서 얻으므로 언제 불러도 된다. → Weapon | null */
export async function arm(actor) {
  const raw = HERO_WEAPONS[actor.heroId];
  if (!raw || !actor.skinned) return null;
  const k = SIZE[raw.kind] || 1;
  const spec = k === 1 ? raw : { ...raw, scale: Array.isArray(raw.scale) ? raw.scale.map((v) => v * k) : (raw.scale ?? 1) * k };
  const part = await loadParts(spec.kind);
  if (!part || actor.dead || actor.weapon) return null;
  const sk = actor.skinned.skeleton, i = sk.bones.findIndex((b) => b.name === spec.bone);
  if (i < 0) return null;
  const inv = sk.boneInverses[i];
  const at = new THREE.Vector3().setFromMatrixPosition(inv.clone().invert());
  const socket = socketOf(spec, [at.x, at.y, at.z], actor.skinned.geometry);
  const w = new Weapon(spec, part, actor.colors, new THREE.Vector3(0, 1, 0).transformDirection(inv), at.y * actor.root.scale.y, actor.uniforms);
  w.matrix.multiplyMatrices(inv, modelMatrix(THREE, spec, socket));
  sk.bones[i].add(w);
  w.updateMatrixWorld(true);
  actor.weapon = w;
  return w;
}
