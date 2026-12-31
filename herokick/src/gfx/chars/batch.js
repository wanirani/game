// src/gfx/chars/batch.js — 경기의 배우 열 명을 한 번에 그린다 (ARCHITECTURE 17.7절). 담당 gfx-chars. 경기에서만 늦게 읽는다 (chars.js 의 ready).
//# allFunctionsCalledOnLoad
// 따로 그리면 배우 하나가 몸 · 외곽선 · 무기 · 그림자로 드로 콜 넷이고, 그때마다 뼈 질감을 올리고 재질의 값을 모두 다시 보낸다 (열 명이면 37번).
// 여기서는 같은 갈래(영웅 · 일반 선수)의 몸을 도형 하나로 잇고, 뼈 행렬과 배우마다의 값(번쩍임 · 색조 · 테두리 빛 …)을 한 장 · 한 묶음으로 보낸다:
//   몸 1 · 외곽선 1 · 무기 1 · 그림자 1. 셰이더의 글은 outline.js · weapons.js 의 것 그대로이고, 유니폼 이름만 배우 번호로 찾는 매크로가 된다.
// 그림은 배우마다 제 질감 그대로다 (삼각형마다 배우가 하나라 갈래가 한 칸 안에서 갈리지 않는다).
// 비치는 배우(chars.js 의 _veil)는 묶음에서 빠져 제 두 장(몸 · 외곽선)으로 그린다. 그 재질도 막 뒤에서 미리 짠다.
// 화면 밖의 배우는 그리지 않는다: 뼈마다 그 뼈가 끄는 가장 먼 꼭짓점까지를 외워 두고(reach) 배우의 상자를 지어, 보이는 배우의 색인 구간만 보낸다 (Runs).
// 구간이 여럿이면 첫 구간은 three 가, 나머지는 바로 뒤에서 같은 상태로 이어 그린다. 그림자는 해의 상자로 따로 고른다: 그림은 한 점도 달라지지 않는다.
// 묶인 배우의 model 은 숨긴다 (three 가 뼈를 하나하나 돌지 않는다). 손에 든 찻잔 · 사진기나 늦게 온 무기가 보일 때만 켠다: 묶인 메시는 layers 로 빠져 있다.
// 메뉴 · 초상 · 외형 방 · 대역 인형은 여기 들어오지 않고 예전처럼 저마다 그린다.
// 모자를 쓴 배우의 도형은 [맨머리 머리카락 | 몸 + 모자 | 눌린 머리카락] 이다 (gear.js · capfly.js). 맨머리의 머리카락은 모두의 몸 뒤, 색인의 맨 끝에 모은다: 쓰고 있는 동안에는 이웃과 한 구간으로 이어진다.
//   벗겨지면 그 토막만 더 그린다 (눌린 머리카락은 그 안에 묻히므로 그대로 둔다). 모자를 쓴 배우는 묶음의 뒤쪽에, 내 선수는 맨 끝에 선다: 내 모자가 날아가도 제 몸과 이어져서 호출이 늘지 않는다.
// 성긴 색인: 같은 꼭짓점을 더 적은 세모로 잇는 목록 둘을 도형의 색인 뒤에 함께 담는다 (men.js 의 lowOf). 겉이 4.5 mm(가장 어긋난 점에서 5 mm) 안에서만 다르므로 화면의 한 점보다 작을 때만 쓴다.
//   갈래 하나가 한꺼번에 고른다: 보이는 배우 가운데 가장 큰 배우가 1 m 에 NEAR 화소를 넘으면 모두 온전한 색인으로. 구간이 끊기지 않으니 호출 수가 그대로다. 몸과 외곽선은 늘 같은 것을 쓴다.
//   그림자는 해의 판에서 12 mm 가 칸의 0.3 배도 안 될 때 가장 성긴 것(멀리서 볼 때만), 아니면 4.5 mm 의 것. 비치는 배우는 온전한 색인 그대로, 팬텀은 그 갈래의 몸이 지금 쓰는 것으로 그린다.
// 팬텀의 옅은 모습(phantom): 묶음의 꼭짓점을 나눠 쓰는 한 장. 뼈 행렬 한 줄만 베껴 두므로 새로 만드는 도형 · 셰이더가 없다 (막 뒤에서 미리 짜고 한 번 그려 둔다).

import * as THREE from '../three.js';
import { FastRig } from './rigfast.js';
import { makeCharMaterial, restSphere, OUTLINE_BACK } from './outline.js';
import { weaponFragment } from './weapons.js';
import { skinDepth } from '../skindepth.js';

const MEN = 10;                      // 한 묶음의 배우 (경기는 늘 5 대 5)
const BONES = 26, ROW = BONES * 3;   // 배우 한 줄: 뼈마다 3×4 행렬의 세 줄, 마지막 뼈 자리는 무기
const VALS = 7;                      // 배우마다의 값: vec4 일곱
const ROW_W = (BONES - 1) * 3;
const NEAR = [100, 90];              // 온전한 색인으로 바꾸는 크기 · 성긴 것으로 돌아가는 크기 (그림판의 화소/m): 5 mm × 100 = 0.5 화소. 그림판의 화소 하나가 기기의 점 둘보다 크면 그만큼 낮춘다: 어긋남이 늘 기기의 한 점 안이다
const SUN = 25;                      // 그림자 판이 이보다 성기면(칸/m) 가장 성긴 색인
const STRETCH = 1.15;                // 가장 긴 축의 길이에 얹는 여유 (마디마다 다르게 늘어나는 동작)

const NAMES = { uRim: '0].x', uFill: '0].y', uFlash: '0].z', uGhost: '0].w', uRimColor: '1].rgb', uTintAmount: '1].w', uFillColor: '2].rgb', uAlbedoGain: '2].w', uFlashColor: '3].rgb', uSat: '3].w', uTint: '4].rgb', uTeamAmount: '4].w', uTeam: '5].rgb' };
const PARS = `uniform vec4 hkU[${MEN * VALS}];\nflat varying int hkI;\n` + Object.entries(NAMES).map(([k, at]) => `#define ${k} hkU[hkI + ${at}`).join('\n') + '\n';
const MAPS = `uniform sampler2D hkMaps[${MEN - 1}];\nvec4 hkMapOf(vec2 uv) {\n  int s = hkI / ${VALS};\n` + (function tree(a, b, pad) {
  if (b - a === 1) return `${pad}return texture2D(${a ? `hkMaps[${a - 1}]` : 'map'}, uv);\n`;
  const m = (a + b) >> 1; return `${pad}if (s < ${m}) {\n${tree(a, m, pad + '  ')}${pad}} else {\n${tree(m, b, pad + '  ')}${pad}}\n`;
})(0, MEN, '  ') + '}\n';
const MAP_FRAGMENT = 'diffuseColor *= hkMapOf( vMapUv );';

const VERT = `attribute vec4 hkA;
uniform highp sampler2D hkBones;
uniform vec4 hkU[${MEN * VALS}];
uniform float hkSolo;
flat varying int hkI;
vec4 hkR0, hkR1, hkR2;
void hkRow(float bone, float w) {
  ivec2 at = ivec2(int(bone + 0.5) * 3, int(hkA.x + 0.5));
  hkR0 += w * texelFetch(hkBones, at, 0); hkR1 += w * texelFetch(hkBones, at + ivec2(1, 0), 0); hkR2 += w * texelFetch(hkBones, at + ivec2(2, 0), 0);
}
`;
const SKIN = `
#ifndef USE_SKINNING
attribute vec4 skinIndex;
attribute vec4 skinWeight;
#endif
void hkSkinBase() {
  hkI = int(hkA.x + 0.5) * ${VALS};
  hkR0 = vec4(0.0); hkR1 = vec4(0.0); hkR2 = vec4(0.0);
  hkRow(skinIndex.x, skinWeight.x);
  if (skinWeight.y > 0.0) hkRow(skinIndex.y, skinWeight.y);
  if (skinWeight.z > 0.0) hkRow(skinIndex.z, skinWeight.z);
  if (skinWeight.w > 0.0) hkRow(skinIndex.w, skinWeight.w);
}
`;
const RIGID = `
void hkSkinBase() { hkI = int(hkA.x + 0.5) * ${VALS}; hkR0 = vec4(0.0); hkR1 = vec4(0.0); hkR2 = vec4(0.0); hkRow(${BONES - 1}.0, 1.0); }
`;
const BASE = 'hkSkinBase();\n';
const NORMAL = 'objectNormal = vec3( dot( hkR0.xyz, objectNormal ), dot( hkR1.xyz, objectNormal ), dot( hkR2.xyz, objectNormal ) );\n';
const PLACE = '{ vec4 hkP = vec4( transformed, 1.0 ); transformed = vec3( dot( hkR0, hkP ), dot( hkR1, hkP ), dot( hkR2, hkP ) ); }\n';
// 비치는 배우는 비치는 재질에서만, 나머지는 보통 재질에서만 (그 배우의 꼭짓점을 화면 밖 한 점으로)
const PICK = `if ( ( hkU[hkI].w < 0.999 ) != ( hkSolo > 0.5 ) ) gl_Position = vec4( 0.0, 0.0, 2.0, 1.0 );\n`;
const vertex = (src, base) => VERT + base + src
  .replace('#include <skinbase_vertex>', BASE).replace('#include <skinnormal_vertex>', NORMAL)
  .replace('#include <skinning_vertex>', PLACE)
  .replace('#include <project_vertex>', '#include <project_vertex>\n' + PICK);

/** 이 몸들을 하나로 이을 수 있는가: 같은 꼴의 꼭짓점, 흰 바탕색, 비틀지 않은 뼈대 */
const SAME = ['position', 'normal', 'uv', 'skinIndex', 'skinWeight'];
function fits(a) {
  if (!a || a.placeholder && !a.generic || !a.skinned || a.batch) return false;
  const s = a.skinned, g = s.geometry, m = s.material, meshes = [];
  a.model.traverse((o) => { if (o.isMesh && !o.name.endsWith('_outline') && o.parent && !o.parent.isBone) meshes.push(o); });
  if (meshes.length !== 1 || meshes[0] !== s || Array.isArray(m) || !m.map || m.color.getHex() !== 0xffffff || m.vertexColors !== !!a.generic) return false;
  if (!g.index || s.skeleton.bones.length >= BONES || SAME.some((k) => !g.attributes[k])) return false;
  if (a.generic && !(g.attributes.color && g.attributes.color.itemSize === 4)) return false;
  m.map.updateMatrix();
  return m.map.channel === 0;
}
const plain = (map) => map.matrix.elements.every((v, i) => v === (i % 4 === 0 ? 1 : 0));

/** 꼭짓점 값들을 한 배열로. 꼴이 모두 같으면 그 꼴 그대로, 아니면 실수로 */
function joinAttr(geos, name, total, size) {
  const first = geos[0].attributes[name], T = first.array.constructor;
  const alike = geos.every((g) => { const a = g.attributes[name]; return a.array.constructor === T && a.normalized === first.normalized; });
  // 세 바이트 · 여섯 바이트짜리는 네 자리로 채운다 (칩은 네 바이트에 맞춘 것을 빨리 읽는다)
  const pad = alike && T !== Float32Array && size === 3 ? 4 : size, out = new (alike ? T : Float32Array)(total * pad);
  let at = 0;
  for (const g of geos) {
    const a = g.attributes[name], n = a.count, w = a.itemSize;
    if (alike) {
      const src = a.isInterleavedBufferAttribute ? a.data.array : a.array, st = a.isInterleavedBufferAttribute ? a.data.stride : w, off = a.isInterleavedBufferAttribute ? a.offset : 0;
      if (st === pad && w === pad && !off && src.length === n * pad) out.set(src, at * pad);
      else for (let i = 0, o = at * pad; i < n; i++, o += pad) for (let c = 0; c < size; c++) out[o + c] = src[i * st + off + c];
    } else for (let i = 0; i < n; i++) for (let c = 0; c < size; c++) out[(at + i) * size + c] = a.getComponent(i, c);
    at += n;
  }
  return new THREE.BufferAttribute(out, pad, alike && first.normalized);
}

/** 모자를 벗었을 때만 그리는 색인의 수 (도형의 맨 앞에 있다) */
const bareOf = (g) => { const h = g.userData && g.userData.hat; return h && h.off ? h.worn[0] : 0; };
/** 도형 하나의 색인 토막 [배열, 처음, 끝, 첫 점]. bare = 맨머리의 머리카락인가. level 0 온전한 것 · 1 · 2 성긴 것 */
function bits(g, level, bare) {
  const L = level ? g.userData && g.userData.low : null, n = bareOf(g);
  if (L) return L.filter((r) => !r[0] === bare).map((r) => { const ix = r[2 + level] || r[2]; return [ix, 0, ix.length, r[1]]; });
  return [bare ? [g.index.array, 0, n, 0] : [g.index.array, n, g.index.count, 0]];
}
/** 도형들 → 이은 도형. 배우마다 색인의 구간과, 맨 끝에 모은 맨머리 머리카락의 구간(없으면 길이 0)을 준다. levels = 그 짝 셋 (성긴 색인이 없으면 하나) */
function join(geos, names) {
  let nv = 0, ni = 0;
  const depth = geos.some((g) => g.userData && g.userData.low) ? 3 : 1, levels = [];
  for (const g of geos) { nv += g.attributes.position.count; for (let l = 0; l < depth; l++) for (const b of [false, true]) for (const [, a, z] of bits(g, l, b)) ni += z - a; }
  const out = new THREE.BufferGeometry(), index = new (nv > 65535 ? Uint32Array : Uint16Array)(ni), who = new Uint8Array(nv * 4), first = [];
  for (const [name, size] of names) out.setAttribute(name, joinAttr(geos, name, nv, size));
  let v = 0, k = 0;
  geos.forEach((g, m) => {
    const c = g.attributes.position.count;
    for (let i = v; i < v + c; i++) who[i * 4] = g.hkRow ?? m;
    first.push(v); v += c;
  });
  const put = (m, level, bare) => { const at = k; for (const [src, a, z, from] of bits(geos[m], level, bare)) for (let i = a, o = from + first[m]; i < z; i++) index[k++] = src[i] + o; return [at, k - at]; };
  for (let l = 0; l < depth; l++) { const spans = geos.map((_, m) => put(m, l, false)), tails = []; for (let m = geos.length - 1; m >= 0; m--) tails[m] = put(m, l, true); levels.push({ spans, tails }); }
  out.setAttribute('hkA', new THREE.BufferAttribute(who, 4));
  out.setIndex(new THREE.BufferAttribute(index, 1));
  out.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);      // 고르지도 재지도 않는다
  return { geo: out, ...levels[0], levels };
}

const still = (mesh, name, order = 0) => {
  mesh.name = name; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = order; mesh.receiveShadow = false;
  return mesh;
};

/** 한 갈래(영웅 또는 일반 선수)의 재질과 값. 경기가 바뀌어도 그대로 쓴다: 셰이더를 다시 짜지 않는다 */
class Kind {
  constructor(generic) {
    this.generic = generic;
    this.tex = new THREE.DataTexture(new Float32Array(ROW * MEN * 4), ROW, MEN, THREE.RGBAFormat, THREE.FloatType);
    this.tex.needsUpdate = true;
    this.vals = new Float32Array(MEN * VALS * 4);
    this.maps = []; this.arms = [];
    const U = { hkBones: { value: this.tex }, hkU: { value: this.vals } }, on = { value: 0 }, off = { value: 1 };
    const wear = (mat, key, solo, maps, base, frag) => {
      mat.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, U, { hkSolo: solo });
        if (maps) sh.uniforms.hkMaps = maps;
        sh.vertexShader = vertex(sh.vertexShader, base);
        frag(sh);
      };
      mat.customProgramCacheKey = () => 'hk-batch-v1-' + key + (generic ? '-g' : '');
      return mat;
    };
    this.bodyMaps = { value: [] }; this.armMaps = { value: [] };
    const body = (solo) => {
      // 셰이더의 글은 배우 재질의 것: 유니폼 선언만 매크로로 바꾼다
      const m = makeCharMaterial({ map: null, color: new THREE.Color(1, 1, 1), vertexColors: generic, userData: { matte: this.matte } }, {});
      const own = m.onBeforeCompile;
      return wear(m, 'body', solo, this.bodyMaps, SKIN, (sh) => {
        own(sh);
        sh.fragmentShader = PARS + sh.fragmentShader.replace(/^(uniform [^;]+;\n)+/, '').replace('#include <map_pars_fragment>', '#include <map_pars_fragment>\n' + MAPS).replace('#include <map_fragment>', MAP_FRAGMENT);
      });
    };
    const line = (solo) => wear(new THREE.MeshBasicMaterial({ side: THREE.BackSide }), 'line', solo, null, SKIN, (sh) => {
      sh.vertexShader = (generic ? 'attribute vec4 color;\n' : '') + 'flat varying vec3 hkLine;\n' + sh.vertexShader
        .replace('#include <begin_vertex>', BASE + 'hkLine = hkU[hkI + 6].rgb;\nvec3 transformed = vec3( position ) + normalize( normal ) * hkU[hkI + 5].w' + (generic ? ' * color.a;' : ';'))
        .replace(PICK, '  { vec4 hkP = projectionMatrix * ( mvPosition - vec4( 0.0, 0.0, ' + OUTLINE_BACK.toFixed(3) + ', 0.0 ) ); gl_Position.z = hkP.z / hkP.w * gl_Position.w; }\n' + PICK);
      sh.fragmentShader = PARS + 'flat varying vec3 hkLine;\n' + sh.fragmentShader.replace('vec4( diffuse, opacity )', 'vec4( hkLine, opacity )').replace('#include <opaque_fragment>', 'diffuseColor.a *= uGhost;\n#include <opaque_fragment>');
    });
    this.on = on; this.off = off; this._body = body; this._line = line; this._wear = wear;
    this.depth = skinDepth(U.hkBones);
  }

  /** 재질은 처음 쓸 때 (무광 셰이더의 글은 몸이 들고 온다) */
  materials(sample) {
    if (this.body) return;
    this.matte = sample.skinned.material.userData.matte;
    this.body = this._body(this.on); this.line = this._line(this.on);
    this.veil = this._body(this.off); this.veil.transparent = true;
    this.veilLine = this._line(this.off); this.veilLine.transparent = true; this.veilLine.depthWrite = false;
    if (this.generic) return;
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0 });
    m.name = 'weapon';
    this.arm = this._wear(m, 'arm', this.on, this.armMaps, RIGID, (sh) => {
      sh.fragmentShader = PARS + weaponFragment(sh.fragmentShader).replace('#include <map_pars_fragment>', '#include <map_pars_fragment>\n' + MAPS).replace('#include <map_fragment>', MAP_FRAGMENT);
    });
  }
  /** 배우 번호마다의 질감. 빈 자리는 있는 것으로 채운다 (같은 셰이더를 쓴다) */
  wearMaps(mats, box, maps) {
    const any = maps.find(Boolean), all = Array.from({ length: MEN }, (_, i) => maps[i] || any);
    box.value = all.slice(1);
    for (const m of mats) { if (!m.map !== !all[0]) m.needsUpdate = true; m.map = all[0]; m.userData.maps = all; }
  }
  dispose() { this.tex.dispose(); for (const m of [this.body, this.line, this.veil, this.veilLine, this.arm, this.depth]) if (m) m.dispose(); }
}

/** 뼈마다: 그 뼈의 자리(도형의 좌표)와 그 뼈가 끄는 꼭짓점 가운데 가장 먼 것까지의 거리 → [x y z r …] */
function reach(g, skeleton, bind) {
  const n = skeleton.bones.length, out = new Float64Array(n * 4), M = new THREE.Matrix4();
  for (let b = 0; b < n; b++) { const e = M.multiplyMatrices(skeleton.boneInverses[b], bind).invert().elements; out[b * 4] = e[12]; out[b * 4 + 1] = e[13]; out[b * 4 + 2] = e[14]; }
  const p = g.attributes.position, I = g.attributes.skinIndex, W = g.attributes.skinWeight;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    for (let c = 0; c < 4; c++) {
      if (!(W.getComponent(i, c) > 0)) continue;
      const o = I.getComponent(i, c) * 4, dx = x - out[o], dy = y - out[o + 1], dz = z - out[o + 2], d = dx * dx + dy * dy + dz * dz;
      if (d > out[o + 3]) out[o + 3] = d;
    }
  }
  for (let b = 0; b < n; b++) out[b * 4 + 3] = Math.sqrt(out[b * 4 + 3]);
  return out;
}

const frustum = new THREE.Frustum(), clip = new THREE.Matrix4();

/** 메시 하나가 이번에 그릴 색인의 구간들: 이어진 배우는 한 구간으로 잇는다 */
class Runs {
  constructor(mesh, levels, who, slots, box, group = null) {
    const n = levels[0].spans.length;
    this.levels = levels; this.group = group; this.who = who; this.slots = slots; this.arm = box === 'armBox'; this.tail = !this.arm && levels[0].tails.some((t) => t[1]);
    this.at = new Int32Array(n * 2); this.len = new Int32Array(n * 2); this.on = new Uint8Array(n); this.n = 0;
    const g = mesh.geometry, bytes = g.index.array.BYTES_PER_ELEMENT, type = bytes === 4 ? 5125 : 5123;      // UNSIGNED_INT · UNSIGNED_SHORT
    const rest = (r) => { const gl = r.getContext(); for (let i = 1; i < this.n; i++) { gl.drawElements(4, this.len[i], type, this.at[i] * bytes); r.info.update(this.len[i], 4, 1); } };
    mesh.onBeforeRender = (r, s, cam) => { this.pick(cam, true, r); g.setDrawRange(this.at[0], this.n ? this.len[0] : 0); };
    mesh.onAfterRender = rest;
    mesh.onBeforeShadow = (r, o, cam, sun) => { this.pick(sun, false, r); g.setDrawRange(this.at[0], this.n ? this.len[0] : 0); };
    mesh.onAfterShadow = rest;
  }
  /** seen: 본 그림이면 비치는 배우를 뺀다 (제 두 장이 따로 그린다) */
  pick(cam, seen, r) {
    const P = frustum.setFromProjectionMatrix(clip.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)).planes, on = this.on, many = this.levels.length > 1;
    let n = 0, end = -1, w = 1e9;
    for (let k = 0; k < on.length; k++) {
      const s = this.slots[this.who[k]];
      on[k] = s.blank || (seen && s.veiled) || (this.arm ? !s.armOn || out(P, s.armBox) : out(P, s.box)) ? 0 : 1;
      if (many && on[k]) w = Math.min(w, closest(clip.elements, s.box));
    }
    const { spans, tails } = this.levels[many ? this._level(cam, w, seen, r) : 0];
    for (let k = 0; k < on.length; k++) {
      if (!on[k]) continue;
      const a = spans[k][0], c = spans[k][1];
      if (a === end) this.len[n - 1] += c; else { this.at[n] = a; this.len[n] = c; n += 1; }
      end = a + c;
    }
    // 벗겨진 머리카락. 그림자는 눌린 머리카락의 것으로 넉넉하다
    if (this.tail && seen) for (let k = tails.length - 1; k >= 0; k--) {
      const s = this.slots[k], T = tails[k];
      if (!s.off || !on[k]) continue;
      if (T[0] === end) this.len[n - 1] += T[1]; else { this.at[n] = T[0]; this.len[n] = T[1]; n += 1; }
      end = T[0] + T[1];
    }
    this.n = n;
  }
  /** 어느 색인으로 그릴까. w = 보이는 배우의 상자 가운데 가장 가까운 깊이 (해의 판에서는 늘 1) */
  _level(cam, w, seen, r) {
    const g = this.group, to = r.getRenderTarget(), size = cam.projectionMatrix.elements[5] * (to ? to.height : r.domElement.height) / 2 / Math.max(w, 1e-3);
    if (seen) { g.near = size > NEAR[g.near ? 1 : 0] * Math.min(1, 2 * r.getPixelRatio() / (globalThis.devicePixelRatio || 1)); return g.near ? 0 : 1; }
    return !g.near && size < SUN ? 2 : 1;
  }
}
/** 상자에서 가장 가까운 깊이 (나누는 값 w) */
const closest = (e, b) => (e[3] > 0 ? b[0] : b[3]) * e[3] + (e[7] > 0 ? b[1] : b[4]) * e[7] + (e[11] > 0 ? b[2] : b[5]) * e[11] + e[15];
/** 상자(x0 y0 z0 x1 y1 z1)가 어느 한 면의 바깥에 다 있는가 */
function out(P, b) {
  for (let i = 0; i < 6; i++) {
    const p = P[i], n = p.normal;
    if (n.x * (n.x > 0 ? b[3] : b[0]) + n.y * (n.y > 0 ? b[4] : b[1]) + n.z * (n.z > 0 ? b[5] : b[2]) + p.constant < 0) return true;
  }
  return false;
}

/** 팬텀이 남기는 옅은 모습: 색 · 처음 진하기 · 남는 틱 · 함께 남는 수 (docs/SHOP_SPEC.md 4.7) */
const PHANTOM = Object.freeze({ color: '#B9A7FF', a: 0.72, ticks: 18, most: 2 });
const PHANTOM_VERT = `attribute vec4 skinIndex;
attribute vec4 skinWeight;
uniform highp sampler2D hkPose;
varying float vRim;
vec4 r0, r1, r2;
void row(float b, float w) { int x = int(b + 0.5) * 3; r0 += w * texelFetch(hkPose, ivec2(x, 0), 0); r1 += w * texelFetch(hkPose, ivec2(x + 1, 0), 0); r2 += w * texelFetch(hkPose, ivec2(x + 2, 0), 0); }
void main() {
  r0 = r1 = r2 = vec4(0.0);
  row(skinIndex.x, skinWeight.x);
  if (skinWeight.y > 0.0) row(skinIndex.y, skinWeight.y);
  if (skinWeight.z > 0.0) row(skinIndex.z, skinWeight.z);
  if (skinWeight.w > 0.0) row(skinIndex.w, skinWeight.w);
  vec4 p = vec4(position, 1.0), v = viewMatrix * vec4(dot(r0, p), dot(r1, p), dot(r2, p), 1.0);
  vec3 n = normalize(mat3(viewMatrix) * vec3(dot(r0.xyz, normal), dot(r1.xyz, normal), dot(r2.xyz, normal)));
  vRim = 1.0 - abs(dot(n, normalize(v.xyz)));
  gl_Position = projectionMatrix * v;
}`;
const PHANTOM_FRAG = `uniform vec3 uColor;
uniform float uA;
varying float vRim;
void main() {
  gl_FragColor = vec4(uColor * (0.85 + 0.75 * vRim), min(1.0, uA * (0.75 + 1.1 * vRim * vRim)));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** 한 경기의 한 갈래 */
class Group {
  constructor(kind, men, root, shadows) {
    this.kind = kind; this.men = men;
    kind.materials(men[0]);
    const names = [['position', 3], ['normal', 3], ['uv', 2], ['skinIndex', 4], ['skinWeight', 4]];
    if (kind.generic) names.push(['color', 4]);
    const { geo, spans, tails, levels } = join(men.map((a) => a.skinned.geometry), names);
    this.geo = geo;
    kind.wearMaps([kind.body, kind.veil], kind.bodyMaps, men.map((a) => a.skinned.material.map));
    this.body = still(new THREE.Mesh(geo, kind.body), 'batch_body');
    this.body.castShadow = shadows; this.body.customDepthMaterial = kind.depth;
    // 뼈대가 있는 몸이라고 알린다: 그림자의 셰이더를 소환물과 나눠 쓴다 (skindepth.js). 뼈는 위의 한 장에 있다
    this.body.isSkinnedMesh = true; this.body.bindMatrix = this.body.bindMatrixInverse = new THREE.Matrix4(); this.body.skeleton = { boneTexture: kind.tex, update() {} };
    this.line = still(new THREE.Mesh(geo, kind.line), 'batch_outline', -1);
    root.add(this.line, this.body);
    // 비치는 배우의 두 장: 꼭짓점은 나눠 쓰고 색인의 구간만 다르다
    this.veils = men.map((a, i) => {
      const g = new THREE.BufferGeometry();
      for (const [k, v] of Object.entries(geo.attributes)) g.setAttribute(k, v);
      g.setIndex(geo.index); g.setDrawRange(spans[i][0], spans[i][1]); g.boundingSphere = geo.boundingSphere;
      const b = still(new THREE.Mesh(g, kind.veil), 'batch_veil'), l = still(new THREE.Mesh(g, kind.veilLine), 'batch_veil_outline', -1);
      b.boundingSphere = l.boundingSphere = new THREE.Sphere(); b.visible = l.visible = false;
      root.add(l, b);
      return { b, l, g, rest: restSphere(a.skinned.geometry).center };
    });
    const armed = men.filter((a) => a.weapon && a.weapon.geometry && a.weapon.material.map);
    if (armed.length && kind.arm) {
      const geos = armed.map((a) => { const g = a.weapon.geometry; return { attributes: g.attributes, index: g.index, hkRow: men.indexOf(a) }; });
      const J = join(geos, [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]);
      this.armGeo = J.geo; this.armLevels = J.levels;
      kind.wearMaps([kind.arm], kind.armMaps, men.map((a) => (armed.includes(a) ? a.weapon.material.map : null)));
      this.arm = still(new THREE.Mesh(this.armGeo, kind.arm), 'batch_weapon');
      root.add(this.arm);
    }
    this.slots = men.map((a, i) => {
      const sk = a.skinned.skeleton, inv = new Float64Array(sk.bones.length * 12), bind = a.skinned.bindMatrix, M = new THREE.Matrix4();
      sk.boneInverses.forEach((m, b) => { const e = M.multiplyMatrices(m, bind).elements; for (let c = 0; c < 4; c++) for (let r = 0; r < 3; r++) inv[b * 12 + c * 3 + r] = e[c * 4 + r]; });
      const rig = new FastRig(a.root, a.rig && a.rig.hips ? a.rig.hips.bone : null), arm = armed.includes(a) ? a.weapon : null;
      for (const o of [a.skinned, a.outline, arm]) if (o) o.layers.mask = 0;
      a.batch = this;
      if (arm && !arm.geometry.boundingSphere) arm.geometry.computeBoundingSphere();
      return { a, i, rig, arm, inv, far: reach(a.skinned.geometry, sk, bind), ball: arm && arm.geometry.boundingSphere, box: new Float64Array(6), armBox: new Float64Array(6), wor: sk.bones.map((b) => b.matrixWorld.elements), armW: arm && arm.matrixWorld.elements, seen: -1, blank: false, veiled: false, armOn: undefined, off: false, kin: null, extra: [a.weapon, a.rig && a.rig.cup, a.rig && a.rig.cam] };
    });
    this.spans = spans; this.tails = tails; this.levels = levels; this.near = false;
    for (const m of [this.body, this.line]) new Runs(m, levels, men.map((_, i) => i), this.slots, 'box', this);
    if (this.arm) new Runs(this.arm, this.armLevels, armed.map((a) => men.indexOf(a)), this.slots, 'armBox');
    this.fresh = true;
  }

  _armBox(w, s) {
    const c = s.ball.center, B = s.armBox;
    const r = s.ball.radius * Math.sqrt(Math.max(w[0] * w[0] + w[1] * w[1] + w[2] * w[2], w[4] * w[4] + w[5] * w[5] + w[6] * w[6], w[8] * w[8] + w[9] * w[9] + w[10] * w[10])) * STRETCH;
    for (let k = 0; k < 3; k++) { const v = w[k] * c.x + w[4 + k] * c.y + w[8 + k] * c.z + w[12 + k]; B[k] = v - r; B[3 + k] = v + r; }
  }

  /** 배우의 지금 모습을 옮겨 적는다 (그리기 직전) */
  flush() {
    const { tex, vals } = this.kind, D = tex.image.data;
    let moved = this.fresh, lines = false, arms = false;
    this.fresh = false;
    for (let k = 0, S = this.slots; k < S.length; k++) {
      const s = S[k], a = s.a, root = a.root, E = s.extra, R = a.rig;
      if (E[0] !== a.weapon || (R && (E[1] !== R.cup || E[2] !== R.cam))) { E[0] = a.weapon; if (R) { E[1] = R.cup; E[2] = R.cam; } s.rig.rebind(); }
      root.updateMatrixWorld();                                                                // 옮겨진 것만 다시 셈한다
      a.model.visible = (!!E[0] && E[0] !== s.arm && E[0].visible) || (!!E[1] && E[1].visible) || (!!E[2] && E[2].visible);
      const show = root.visible && root.parent !== null, base = s.i * ROW * 4, V = this.veils[s.i], veiled = show && a.ghost < 0.999;
      if (!show) {
        if (!s.blank) { D.fill(0, base, base + ROW * 4); s.blank = true; s.seen = -1; moved = true; }
      } else {
        this._bare(s, V.g);
        if (s.seen !== s.rig.count) { this._bones(D, base, s); s.seen = s.rig.count; s.blank = false; moved = true; }
        if (s.arm) {
          if (s.arm.visible) { rows(D, base + ROW_W * 4, s.armW); this._armBox(s.armW, s); s.armOn = true; moved = true; arms = true; }
          else if (s.armOn !== false) { D.fill(0, base + ROW_W * 4, base + ROW * 4); s.armOn = false; moved = true; }
        }
        this._vals(vals, s.i * VALS * 4, a);
        if (a.outline && a.outline.visible) lines = true;
      }
      s.veiled = veiled;
      if (V.b.visible !== veiled) V.b.visible = veiled;
      V.l.visible = veiled && !!a.outline && a.outline.visible;
      if (veiled) V.b.boundingSphere.center.copy(V.rest).applyMatrix4(a.skinned.matrixWorld);
    }
    if (moved) tex.needsUpdate = true;
    this.line.visible = lines;
    if (this.arm) this.arm.visible = arms;
  }

  /** 모자가 벗겨졌는가 · 다시 썼는가. 색인의 버퍼는 그대로다 */
  _bare(s, veil) {
    const T = this.tails[s.i];
    if (!T[1]) return;
    const off = s.a.skinned.geometry.drawRange.start === 0;
    if (s.off !== off) { s.off = off; this._one(s, veil); }
  }
  /** 이 배우 하나만 그리는 구간. 맨 끝에 선 배우(내 선수)는 벗겨진 머리카락까지 한 구간이고, 다른 배우는 눌린 머리카락으로 그린다 */
  _one(s, g, L = this, off = s.off) { const S = L.spans[s.i], T = L.tails[s.i]; g.setDrawRange(S[0], off && T[0] === S[0] + S[1] ? S[1] + T[1] : S[1]); }

  /** 옅은 모습 둘을 마련한다 (팬텀을 쓰는 선수가 있는 경기에서만, 막 뒤에서) */
  makePhantoms(root) {
    if (this.phantoms) return this.phantoms;
    return (this.phantoms = Array.from({ length: PHANTOM.most }, () => {
      const tex = new THREE.DataTexture(new Float32Array(ROW * 4), ROW, 1, THREE.RGBAFormat, THREE.FloatType), g = new THREE.BufferGeometry();
      for (const [k, v] of Object.entries(this.geo.attributes)) g.setAttribute(k, v);
      g.setIndex(this.geo.index); g.setDrawRange(this.spans[0][0], this.spans[0][1]); g.boundingSphere = this.geo.boundingSphere;
      const m = new THREE.ShaderMaterial({ uniforms: { hkPose: { value: tex }, uColor: { value: new THREE.Color(PHANTOM.color) }, uA: { value: 0 } }, vertexShader: PHANTOM_VERT, fragmentShader: PHANTOM_FRAG, transparent: true });
      tex.needsUpdate = true;
      const mesh = still(new THREE.Mesh(g, m), 'batch_phantom', -2);
      mesh.visible = false; root.add(mesh);
      const f = { mesh, g, m, tex, left: 0, s: null, off: false };
      mesh.onBeforeRender = () => { if (f.s) this._one(f.s, g, this.levels[this.near ? 0 : this.levels.length > 1 ? 1 : 0], f.off); };      // 몸과 같은 색인으로: 겹쳐 선 동안 몸이 비집고 나오지 않는다
      return f;
    }));
  }
  /** 배우의 지금 자세(마지막 그림)를 그 자리에 남긴다 */
  phantom(s) {
    const L = this.phantoms;
    if (!L || s.blank) return false;
    const f = L.reduce((a, b) => (b.left < a.left ? b : a)), at = s.i * ROW * 4, to = f.tex.image.data, from = this.kind.tex.image.data;
    for (let i = 0; i < ROW * 4; i++) to[i] = from[at + i];
    f.tex.needsUpdate = true; f.left = PHANTOM.ticks; f.m.uniforms.uA.value = PHANTOM.a; f.mesh.visible = true;
    f.s = s; f.off = s.off;
    return true;
  }
  fade(ticks) {
    if (this.phantoms) for (const f of this.phantoms) if (f.mesh.visible) { f.left -= ticks; f.m.uniforms.uA.value = PHANTOM.a * Math.max(0, f.left / PHANTOM.ticks); if (f.left <= 0) { f.left = 0; f.mesh.visible = false; } }
  }

  /** 뼈를 텍스처의 한 줄에. 그 길에 배우의 상자(box): 뼈마다의 공(자리 · 끄는 거리 × 늘어난 만큼)을 모두 담는다. 섞인 꼭짓점도 그 공들 사이에 있다 */
  _bones(D, o, s) {
    const inv = s.inv, wor = s.wor, F = s.far, B = s.box, more = 0.06;      // more: 외곽선의 두께
    let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
    for (let b = 0, k = 0, f = 0, n = wor.length; b < n; b++, o += 12, k += 12, f += 4) {
      const w = wor[b];
      const i0 = inv[k], i1 = inv[k + 1], i2 = inv[k + 2], i3 = inv[k + 3], i4 = inv[k + 4], i5 = inv[k + 5], i6 = inv[k + 6], i7 = inv[k + 7], i8 = inv[k + 8], i9 = inv[k + 9], i10 = inv[k + 10], i11 = inv[k + 11];
      let x = w[0], y = w[4], z = w[8];
      const a0 = x * i0 + y * i1 + z * i2, a1 = x * i3 + y * i4 + z * i5, a2 = x * i6 + y * i7 + z * i8, a3 = x * i9 + y * i10 + z * i11 + w[12];
      x = w[1]; y = w[5]; z = w[9];
      const b0 = x * i0 + y * i1 + z * i2, b1 = x * i3 + y * i4 + z * i5, b2 = x * i6 + y * i7 + z * i8, b3 = x * i9 + y * i10 + z * i11 + w[13];
      x = w[2]; y = w[6]; z = w[10];
      const c0 = x * i0 + y * i1 + z * i2, c1 = x * i3 + y * i4 + z * i5, c2 = x * i6 + y * i7 + z * i8, c3 = x * i9 + y * i10 + z * i11 + w[14];
      D[o] = a0; D[o + 1] = a1; D[o + 2] = a2; D[o + 3] = a3; D[o + 4] = b0; D[o + 5] = b1; D[o + 6] = b2; D[o + 7] = b3; D[o + 8] = c0; D[o + 9] = c1; D[o + 10] = c2; D[o + 11] = c3;
      x = F[f]; y = F[f + 1]; z = F[f + 2];
      const n0 = a0 * a0 + b0 * b0 + c0 * c0, n1 = a1 * a1 + b1 * b1 + c1 * c1, n2 = a2 * a2 + b2 * b2 + c2 * c2, r = F[f + 3] * Math.sqrt(n0 > n1 ? (n0 > n2 ? n0 : n2) : n1 > n2 ? n1 : n2) * STRETCH + more;
      const px = a0 * x + a1 * y + a2 * z + a3, py = b0 * x + b1 * y + b2 * z + b3, pz = c0 * x + c1 * y + c2 * z + c3;
      if (px - r < x0) x0 = px - r; if (px + r > x1) x1 = px + r;
      if (py - r < y0) y0 = py - r; if (py + r > y1) y1 = py + r;
      if (pz - r < z0) z0 = pz - r; if (pz + r > z1) z1 = pz + r;
    }
    B[0] = x0; B[1] = y0; B[2] = z0; B[3] = x1; B[4] = y1; B[5] = z1;
  }

  _vals(v, o, a) {
    const u = a.uniforms, L = a.outline && a.outline.material;
    let c;
    v[o] = u.uRim.value; v[o + 1] = u.uFill.value; v[o + 2] = u.uFlash.value; v[o + 3] = u.uGhost.value;
    c = u.uRimColor.value; v[o + 4] = c.r; v[o + 5] = c.g; v[o + 6] = c.b; v[o + 7] = u.uTintAmount.value;
    c = u.uFillColor.value; v[o + 8] = c.r; v[o + 9] = c.g; v[o + 10] = c.b; v[o + 11] = u.uAlbedoGain.value;
    c = u.uFlashColor.value; v[o + 12] = c.r; v[o + 13] = c.g; v[o + 14] = c.b; v[o + 15] = u.uSat.value;
    c = u.uTint.value; v[o + 16] = c.r; v[o + 17] = c.g; v[o + 18] = c.b; v[o + 19] = u.uTeamAmount.value;
    c = u.uTeam.value; v[o + 20] = c.r; v[o + 21] = c.g; v[o + 22] = c.b;
    if (L) { c = L.color; v[o + 23] = L.userData.uThick.value; v[o + 24] = c.r; v[o + 25] = c.g; v[o + 26] = c.b; }
  }

  free() {
    for (const s of this.slots) {
      s.rig.detach();
      for (const o of [s.a.skinned, s.a.outline, s.arm]) if (o) o.layers.mask = 1;
      s.a.model.visible = true; s.a.batch = null;
    }
    this.geo.dispose(); if (this.armGeo) this.armGeo.dispose();
    for (const v of this.veils) v.g.dispose();
    if (this.phantoms) for (const f of this.phantoms) { f.g.dispose(); f.m.dispose(); f.tex.dispose(); }
  }
}

function rows(D, o, w) {
  for (let r = 0; r < 3; r++, o += 4) { D[o] = w[r]; D[o + 1] = w[4 + r]; D[o + 2] = w[8 + r]; D[o + 3] = w[12 + r]; }
}

/** 경기의 배우 묶음. 장면에 넣어 두면 그리기 직전(three 의 행렬 순회)에 스스로 맞춘다 */
export class CharBatch extends THREE.Group {
  constructor() {
    super();
    this.name = 'char_batch';
    this.matrixAutoUpdate = false;
    this.kinds = {};
    this.groups = [];
  }
  /** 이을 수 있는 배우를 이어 놓는다. 나머지는 예전처럼 저마다 그린다. pause = 사이사이 숨 쉬는 함수 */
  async build(actors, shadows, pause = null) {
    this.release();
    for (const generic of [false, true]) {
      const men = actors.filter((a) => a && !!a.generic === generic && fits(a) && plain(a.skinned.material.map)).slice(0, MEN);
      if (men.some((a) => bareOf(a.skinned.geometry))) { const at = new Map(men.map((a) => [a, bareOf(a.skinned.geometry) ? (a.hero && a.hero.kind === 'custom' ? 2 : 1) : 0])); men.sort((a, b) => at.get(a) - at.get(b)); }
      if (men.length < 2) continue;
      if (pause) await pause();
      const kind = this.kinds[generic] || (this.kinds[generic] = new Kind(generic));
      this.groups.push(new Group(kind, men, this, shadows));
    }
    this.flush();
    return this;
  }
  flush() { for (const g of this.groups) g.flush(); }
  setShadows(on) { for (const g of this.groups) g.body.castShadow = on; }
  /** three 의 순회가 그리기 직전에 부른다. 배우의 뿌리는 이 앞에서 다 놓였다 */
  updateMatrixWorld() { this.flush(); }
  /** 비치는 몸의 재질을 미리 짠다 (chars.js 의 _warmVeil) */
  warmVeil(stage) { for (const g of this.groups) { const v = g.veils[0]; for (const m of [v.b, v.l]) { const was = m.visible; m.visible = true; stage.precompile(m); m.visible = was; } } }
  /** 팬텀의 옅은 모습: 미리 짜고 막 뒤의 첫 그림에서 투명하게 한 번 그려 둔다 (정점 묶음과 뼈 질감이 그때 올라간다) */
  warmPhantom(stage, actors) { for (const g of this.groups) if (actors.some((a) => a.batch === g)) for (const f of g.makePhantoms(this)) { f.mesh.visible = true; f.left = 0.5; f.m.uniforms.uA.value = 0; if (stage && stage.precompile) stage.precompile(f.mesh); } }
  phantom(actor) { const g = actor && actor.batch; return !!g && g.phantom(g.slots[g.men.indexOf(actor)]); }
  /** 옅은 모습이 사라져 간다 (세계의 틱) */
  fade(ticks) { for (const g of this.groups) g.fade(ticks); }
  release() { for (const g of this.groups) g.free(); this.groups = []; this.clear(); }
  dispose() { this.release(); for (const k of Object.values(this.kinds)) k.dispose(); this.kinds = {}; this.removeFromParent(); }
}
