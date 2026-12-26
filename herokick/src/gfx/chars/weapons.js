// src/gfx/chars/weapons.js — 영웅의 무기 · 상징을 등이나 허리에 멘다. 담당 gfx-chars. 늦게 읽는다 (actor.js, 가장 낮은 화질에서는 받지 않는다).
//# allFunctionsCalledOnLoad
// 축구를 하는 동안 손은 늘 비어 있다. 자리는 weapon_data.js(tools/pipeline/weapons.json 에서 뽑음), 계산은 weapon_fit.js.
// 무기 하나 = 드로 콜 하나: 그린 몸(wpn_base)과 팀 색 술(wpn_tint)을 한 도형 · 한 그림으로 합치고, 외곽선 껍데기도 같은 도형에 넣는다.
// 파일은 영웅마다 하나(props/weapon_<heroId>.glb, tools/pipeline/props/build_w.py)이고 앞쪽 반만 들어 있다: 뒤쪽은 여기서 거울로 만들고 법선도 여기서 셈한다.
// 도형은 (영웅, 물들인 색)마다 하나를 나눠 쓴다. 재질은 배우마다 하나지만 셰이더 프로그램은 하나다:
// 배우의 유니폼(uFlash · uTint · uFill)을 나눠 써서 맞은 순간의 흰 번쩍임 · 얼음 색 · 채움빛이 몸과 무기에 같은 프레임에 묻는다.
// 감추기: 몸통이 눕거나 주저앉거나(슬라이드 · 넘어짐 · 다이빙 · 오버헤드) 무기 끝이 땅에 닿으면 감추고, 다시 일어서면 보인다.
// 클립 이름이 아니라 자세를 보므로 새 동작이 생겨도 그대로 맞는다.

import * as THREE from '../three.js';
import { peekGLB } from '../gltf.js';
import { HERO_WEAPONS, weaponFile } from './weapon_data.js';
import { socketOf, modelMatrix, tintColor } from './weapon_fit.js';

const LINE = 0.011;                                   // 외곽선 두께 (m, 모델 공간)
// 감추고 다시 보이는 문턱. up 몸통이 선 정도(1 = 곧게), sit 메는 뼈의 높이 ÷ 섰을 때의 높이, low 무기 끝의 높이(m).
// 전력 질주는 up 0.52 까지 숙이지만 sit 은 높고, 슬라이드는 sit 이 낮다. 일어선 채 hold 프레임이 지나야 다시 보인다 (깜박임 방지).
const HIDE = Object.freeze({ up: 0.45, sit: 0.62, low: 0.03 });
const SHOW = Object.freeze({ up: 0.5, sit: 0.72, low: 0.1, hold: 8 });
const INK = new THREE.Color('#101018');

/** 뒤쪽(몸에 닿는 쪽)의 두께 ÷ 앞쪽의 두께. build_w.py 의 BACK 과 같은 수 */
const BACK = 0.5;
/** 그림의 밝기 배율: 몸보다 어두워 보이지 않게 (등은 해를 등지는 때가 많다) */
const BRIGHT = 1.28;
const PROGRAM_KEY = 'hk-weapon-v3';

const parts = new Map();     // 영웅 → Promise<합친 도형 조각 | null>
const geos = new Map();      // 영웅|색 → BufferGeometry

/** 무기의 셰이더 글: 채움빛 · 색조 · 번쩍임을 몸처럼 받는다 (경기의 묶음 batch.js 도 쓴다) */
export const weaponFragment = (src) => src
  .replace('#include <opaque_fragment>', `{
    const vec3 hkW = vec3(0.2126, 0.7152, 0.0722);
    float hkBody = step(0.012, max(vColor.r, max(vColor.g, vColor.b)));
    float hkA = dot(diffuseColor.rgb, hkW), hkL = dot(outgoingLight, hkW) / max(hkA, 1e-3);
    outgoingLight += diffuseColor.rgb * uFillColor * (uFill * uFill / max(uFill + hkL, 1e-3));
    outgoingLight = mix(outgoingLight, uTint * (0.35 + 0.9 * hkA), uTintAmount * hkBody);
    outgoingLight = mix(outgoingLight, uFlashColor, clamp(uFlash, 0.0, 1.0) * hkBody);
  }
  #include <opaque_fragment>`);

/** 배우의 유니폼을 나눠 쓰는 재질. 외곽선 껍데기의 꼭짓점(먹색)은 번쩍이지 않는다 */
function makeMaterial(u, map) {
  const m = new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.62, metalness: 0 });
  m.name = 'weapon';
  m.onBeforeCompile = (sh) => {
    for (const k of ['uFlash', 'uFlashColor', 'uTint', 'uTintAmount', 'uFill', 'uFillColor']) sh.uniforms[k] = u[k];
    sh.fragmentShader = 'uniform float uFlash;\nuniform vec3 uFlashColor;\nuniform vec3 uTint;\nuniform float uTintAmount;\nuniform float uFill;\nuniform vec3 uFillColor;\n' + weaponFragment(sh.fragmentShader);
  };
  m.customProgramCacheKey = () => PROGRAM_KEY;
  return m;
}

const weld = (p, i) => Math.round(p[3 * i] * 2000) + ',' + Math.round(p[3 * i + 1] * 2000) + ',' + Math.round(p[3 * i + 2] * 2000);

/** 같은 자리의 꼭짓점끼리 모은 법선 (넓이로 무게를 준다) → 꼭짓점마다의 단위 벡터 */
function smooth(pos, vec, from, to) {
  const sum = new Map(), out = new Float32Array(3 * (to - from));
  for (let i = from; i < to; i++) {
    const k = weld(pos, i), s = sum.get(k) || [0, 0, 0];
    for (let a = 0; a < 3; a++) s[a] += vec[3 * i + a];
    sum.set(k, s);
  }
  for (let i = from; i < to; i++) { const s = sum.get(weld(pos, i)), l = Math.hypot(s[0], s[1], s[2]) || 1; for (let a = 0; a < 3; a++) out[3 * (i - from) + a] = s[a] / l; }
  return out;
}

/** GLB 의 조각들을 한 도형으로: 앞쪽은 무기, 뒤쪽은 뒤집어 부풀린 외곽선 껍데기 */
function merge(scene) {
  const pos = [], uv = [], tint = [], idx = [], sides = [];
  const v = new THREE.Vector3();
  let map = null, white = 1;
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry, P = g.attributes.position, U = g.attributes.uv, base = pos.length / 3, dye = o.material.name === 'wpn_tint' ? 1 : 0;
    map = map || o.material.map;
    let rim = Infinity;
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld);
      pos.push(v.x, v.y, v.z); uv.push(U.getX(i), U.getY(i)); tint.push(dye);
      rim = Math.min(rim, v.z);
      if (dye) white = U.getY(i);                                  // 그림 아래의 흰 띠: 술 · 외곽선이 가리킨다
    }
    for (let i = 0; i < g.index.count; i++) idx.push(base + g.index.getX(i));
    sides.push([base, pos.length / 3]);
    if (o.name !== 'half') return;
    const n = P.count, m = idx.length;
    for (let i = base; i < base + n; i++) { pos.push(pos[3 * i], pos[3 * i + 1], rim - BACK * (pos[3 * i + 2] - rim)); uv.push(uv[2 * i], uv[2 * i + 1]); tint.push(dye); }
    for (let i = m - g.index.count; i < m; i += 3) idx.push(idx[i] + n, idx[i + 2] + n, idx[i + 1] + n);
    sides.push([base + n, base + 2 * n]);
  });
  const count = pos.length / 3, tris = idx.length, face = new Float32Array(3 * count);
  for (let t = 0; t < tris; t += 3) {
    const [a, b, c] = [3 * idx[t], 3 * idx[t + 1], 3 * idx[t + 2]];
    const x1 = pos[b] - pos[a], y1 = pos[b + 1] - pos[a + 1], z1 = pos[b + 2] - pos[a + 2], x2 = pos[c] - pos[a], y2 = pos[c + 1] - pos[a + 1], z2 = pos[c + 2] - pos[a + 2];
    const nx = y1 * z2 - z1 * y2, ny = z1 * x2 - x1 * z2, nz = x1 * y2 - y1 * x2;
    for (const i of [a, b, c]) { face[i] += nx; face[i + 1] += ny; face[i + 2] += nz; }
  }
  const nor = [];
  for (const [a, b] of sides) nor.push(...smooth(pos, face, a, b));   // 앞과 뒤는 모서리에서 갈라진다 (날이 선다)
  // 껍데기: 같은 자리의 꼭짓점끼리 법선을 모아야 모서리가 벌어지지 않는다
  const out = smooth(pos, nor, 0, count);
  for (let i = 0; i < count; i++) {
    for (let a = 0; a < 3; a++) { pos.push(pos[3 * i + a] + out[3 * i + a] * LINE); nor.push(nor[3 * i + a]); }
    uv.push(0.5, white);
  }
  for (let t = 0; t < tris; t += 3) idx.push(count + idx[t], count + idx[t + 2], count + idx[t + 1]);
  return {
    position: new THREE.Float32BufferAttribute(pos, 3), normal: new THREE.Float32BufferAttribute(nor, 3), uv: new THREE.Float32BufferAttribute(uv, 2),
    index: new THREE.Uint16BufferAttribute(idx, 1), tint, count, map,
  };
}

function loadParts(id) {
  if (!parts.has(id)) parts.set(id, peekGLB(weaponFile(id)).then((g) => { if (g) return merge(g.scene); parts.delete(id); return null; }));
  return parts.get(id);
}

/** 자리 · 법선 · 그림 자리는 영웅마다 하나, 술의 색만 물들인 색마다 따로 */
function geometryOf(id, part, hex) {
  const key = id + '|' + (hex || '');
  let g = geos.get(key);
  if (!g) {
    g = new THREE.BufferGeometry();
    for (const a of ['position', 'normal', 'uv']) g.setAttribute(a, part[a]);
    g.setIndex(part.index);
    const c = new THREE.Color(hex || '#ffffff'), out = new Float32Array(6 * part.count);
    for (let i = 0; i < 2 * part.count; i++) {
      const k = i >= part.count ? INK : part.tint[i] ? c : null;
      out[3 * i] = k ? k.r : BRIGHT; out[3 * i + 1] = k ? k.g : BRIGHT; out[3 * i + 2] = k ? k.b : BRIGHT;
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
  constructor(id, spec, part, colors, up, rest, uniforms) {
    super(undefined, makeMaterial(uniforms, part.map));
    // '_outline' 으로 끝나는 메시는 그림자 · 삼각형 셈 · 잔상 복제에서 빠진다 (actor.js)
    this.name = 'weapon_outline';
    this.heroId = id;
    this.spec = spec;
    this.part = part;
    this.up3 = up;             // 뼈 공간에서 본 '몸통의 위쪽' (쉬는 자세의 +Y)
    this.rest = rest;          // 섰을 때 메는 뼈의 높이 (m)
    this.wait = 0;
    this.matrixAutoUpdate = false;
    this.tint(colors);
  }

  tint(colors) { this.geometry = geometryOf(this.heroId, this.part, tintColor(this.spec.tint, colors)); }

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
      // 골 장면에서는 한 번 감춘 것을 끝까지 감춘다: 무릎을 꿇었다 일어설 때마다 등에서 사라졌다 튀어나오지 않게
      if (!actor.cheering && up > SHOW.up && sit > SHOW.sit && low > SHOW.low) this.wait -= 1;
      this.visible = this.wait === 0;
    }
  }
}

/** 배우에게 무기를 멘다. 쉬는 자세는 뼈대의 boneInverses 에서 얻으므로 언제 불러도 된다. → Weapon | null */
export async function arm(actor) {
  const id = actor.heroId, spec = HERO_WEAPONS[id];
  if (!spec || !actor.skinned) return null;
  const part = await loadParts(id);
  if (!part || actor.dead || actor.weapon) return null;
  const sk = actor.skinned.skeleton, i = sk.bones.findIndex((b) => b.name === spec.bone);
  if (i < 0) return null;
  const inv = sk.boneInverses[i];
  const at = new THREE.Vector3().setFromMatrixPosition(inv.clone().invert());
  const socket = socketOf(spec, [at.x, at.y, at.z], actor.skinned.geometry);
  const w = new Weapon(id, spec, part, actor.colors, new THREE.Vector3(0, 1, 0).transformDirection(inv), at.y * actor.root.scale.y, actor.uniforms);
  w.matrix.multiplyMatrices(inv, modelMatrix(THREE, spec, socket));
  sk.bones[i].add(w);
  w.updateMatrixWorld(true);
  actor.weapon = w;
  return w;
}
