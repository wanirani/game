// src/gfx/fx/flipbook.js — 플립북 아틀라스 (FABLE_PLAN 3.3 · 5.1 의 5번, ARCHITECTURE 13.1 "이펙트 플립북"). 담당 gfx-fx.
//# allFunctionsCalledOnLoad
// tex/fx/flipbooks.json 과 아틀라스를 에셋 받기(ctx.assets · gltf.loadTexture)로 그때그때 받아 두 가지로 쓴다.
//   그림판: 이름 하나 = 아틀라스 하나 = 재질 하나 = 그리기 하나. 인스턴스마다 자리 · 크기 · 돌림 · 칸. impacts.js 가 flipImpact 로
//          원소 폭발(<원소>_burst → burst)과 imp_<임팩트> 를 지금의 입자 위에 덧얹는다.
//   입자 칸: hit_spark · dust · smoke · splash · debris 가 있으면 빛 풀의 별, 먼지 풀의 점(땅 먼지 · 오르는 연기 · 떨어지는 물보라)과
//          조각이 그 칸을 그린다(particles.js setFlip — 같은 그리기 안에서 점마다 수명으로 칸을 고른다).
// 파일이 없으면 아무것도 바뀌지 않는다. 검은 바탕(additive) 그림은 더하기 섞기, 먼지 풀에서는 밝기 = 알파라 검정이 안 보인다.

import * as THREE from '../three.js';
import { breathe } from '../../core/slice.js';
import { loadTexture, disposeObject } from '../gltf.js';
import { BALANCE, getSpecial } from '../../data/index.js';

export const FLIPBOOK_INDEX = 'tex/fx/flipbooks.json';
const OVER_PLAYERS = BALANCE.fx.readability.fxAlphaOverPlayers;
const CAP = 16;                 // 그림판 하나에 동시에 도는 수 (넘치면 가장 많이 산 것을 덮는다)
const MAX_SHEETS = 13;          // 한꺼번에 들고 있는 그림판 (asset_specs: 한 경기 9~12장)
const DOT = 0, STAR = 1, SHARD = 3;   // particles.js 의 SHAPE 값 (서로 들여오지 않으려고 숫자로)

/** 이름마다의 기본: size = 크기 1 의 지름(m), ground = 땅에 눕힘, tint = 효과 색을 곱함. 항목의 size · orient · tint 가 이긴다 */
const DEFAULTS = {
  burst: { size: 4.5, tint: true },
  imp_flash: { size: 3.4, tint: true }, imp_shock: { size: 14, ground: true, tint: true }, imp_crack: { size: 8, ground: true, tint: true },
  imp_burst: { size: 6, tint: true }, imp_freeze: { size: 9, ground: true, tint: true },
  hit_spark: { size: 1.4, tint: true, psize: 1.3 }, dust: { size: 2.5, tint: true, psize: 1.7 }, smoke: { size: 3.5, tint: true, psize: 1.7 },
  splash: { size: 3, tint: true, psize: 1.5 }, debris: { size: 3, tint: true, psize: 1.3 },
};
// psize = 입자 칸의 점 크기 배율. 플립북 칸은 그림이 칸의 가운데 일부만 채우지만(덩이가 칸 안에서 자람) 지금의 점은 점 전체를 채우므로 키운다
const BURST_NAMES = Object.fromEntries(Object.keys(BALANCE.fx.elements).map((el) => [el, [el + '_burst', 'burst_' + el, ...(el === 'dark' ? ['wind_burst'] : []), 'burst']]));   // 어둠은 제 그림이 없다: 거의 흰 회오리를 보라로 물들인다 (혼불은 제 푸른빛이 남는다)
const DARK_CORE = 0.1;
const GENERIC_BURST = ['burst'];
/** 임팩트마다 원소 폭발의 크기 배율 */
const IMPACT_FLIP = { flash: 1, shock: 0.85, crack: 0.75, burst: 1.25, freeze: 1 };
/** 입자 칸: 종류마다 찾는 이름 차례. 빛 풀 = 별, 먼지 풀 = 땅 먼지 · 오르는 연기 · 떨어지는 물보라 · 조각 */
const GLOW_KINDS = [['hit_spark']];
const DUST_KINDS = [['dust', 'smoke'], ['smoke', 'dust'], ['splash'], ['debris'], ['hit_spark']];   // 물보라 · 파편은 제 그림이 있을 때만. 끝 = 불꽃의 테두리
const glowKind = (b) => (b.shape === STAR ? 0 : -1);
const dustKind = (b) => (b.shape === SHARD ? 3 : b.shape === STAR ? 4 : b.shape !== DOT ? -1 : b.grav > 0.75 ? 1 : b.grav < -1 ? 2 : 0);

const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : d);

/** 항목 하나를 고른 값으로. 목록 형식은 img_finish.py 의 것(이름 → 항목)과 [{ name, … }] 둘 다 받는다 */
function normEntry(name, e) {
  if (!name || !e || typeof e !== 'object') return null;
  const cols = Math.max(1, Math.floor(num(e.cols, 1))), rows = Math.max(1, Math.floor(num(e.rows, 1)));
  const frames = Math.min(cols * rows, Math.floor(num(e.frames, cols * rows)));
  const blend = String(e.blend || '').toLowerCase();
  const additive = blend === 'normal' ? false : blend === 'add' || blend === 'additive' || e.additive !== false;
  const d = DEFAULTS[name] || { size: /_burst$|^burst_/.test(name) ? 4.5 : 3, tint: false };
  const fps = num(e.fps, 16), loop = !!e.loop;
  return {
    name, file: typeof e.file === 'string' && e.file ? e.file : 'tex/fx/' + name + '_sheet.webp',
    cols, rows, frames, fps, additive, loop,
    size: num(e.size, d.size), ground: e.orient ? e.orient === 'ground' : !!d.ground,
    tint: typeof e.tint === 'boolean' ? e.tint : !!d.tint,
    alpha: typeof e.alpha === 'number' && e.alpha >= 0 ? e.alpha : null,
    life: num(e.life, loop ? 1 : frames / fps), grow: typeof e.grow === 'number' ? e.grow : 0.12, psize: num(e.psize, d.psize || 1),
    occlude: typeof e.occlude === 'number' ? Math.min(1, Math.max(0, e.occlude)) : 0.65,
  };
}

/** flipbooks.json → Map(이름 → 항목) */
export function parseFlipbooks(json) {
  const out = new Map();
  const list = json && json.flipbooks;
  const pairs = Array.isArray(list) ? list.map((e) => [e && e.name, e]) : Object.entries(list || {});
  for (const [name, e] of pairs) { const n = normEntry(name, e); if (n) out.set(name, n); }
  return out;
}

/** 캐시(gltf.loadTexture)가 나눠 준 질감을 돌려준다. disposeObject 는 ShaderMaterial 의 uniforms 를 보지 않으므로 map 자리에 얹어 넘긴다 */
function releaseTex(t) {
  if (!t) return;
  const holder = { material: { map: t, dispose() {} } };
  disposeObject({ traverse: (fn) => fn(holder) });
}

const _cols = new Map();
function rgbOf(c) {
  if (c && c.isColor) return c;
  const k = typeof c === 'string' || typeof c === 'number' ? c : 0xffffff;
  let v = _cols.get(k);
  if (!v) { v = new THREE.Color(k); _cols.set(k, v); }
  return v;
}

// 그림판: 네모 하나를 인스턴스로. 카메라를 보거나(ground 0) 땅에 눕는다. 칸 둘을 섞어 fps 가 낮아도 부드럽다.
//   카메라를 보는 판: 화면의 자리 · 크기는 제자리 깊이로, 깊이만 지름 0.9 배(거리의 0.6 까지) 카메라 쪽으로 당긴 한 값 —
//   땅이나 가까운 몸이 판의 아래쪽을 반듯하게 자르지 않고, 그보다 더 앞에 선 것만 가린다.
//   검은 바탕: 미리 곱한 더하기 (One, 1 − a), a = 밝기 × occlude — 검정은 0 이라 안 보이고, 밝은 곳은 뒤를 조금 가려 잔디 위에서도 색이 남는다
const VERT = `
attribute vec4 iPos;
attribute vec4 iAnim;
attribute vec3 iTint;
uniform vec4 uGrid;
uniform vec3 uMode;
varying vec2 vUv0;
varying vec2 vUv1;
varying float vMix;
varying float vAlpha;
varying float vCore;
varying vec3 vClip;
varying vec3 vTint;
vec2 cell(float f, vec2 q) {
  return vec2((mod(f, uGrid.x) + q.x) / uGrid.x, 1.0 - (floor(f / uGrid.x) + 1.0 - q.y) / uGrid.y);
}
void main() {
  float c = cos(iAnim.x), s = sin(iAnim.x);
  vec2 o = vec2(c * position.x - s * position.y, s * position.x + c * position.y) * iPos.w;
  if (uMode.z > 0.5) gl_Position = projectionMatrix * modelViewMatrix * vec4(iPos.x + o.x, iPos.y, iPos.z - o.y, 1.0);
  else {
    vec4 c = modelViewMatrix * vec4(iPos.xyz, 1.0);
    gl_Position = projectionMatrix * vec4(c.xy + o, c.z, 1.0);
    float d = max(0.5, -c.z), pull = min(iPos.w * 0.9, d * 0.6);
    vec4 cz = projectionMatrix * vec4(c.xy, c.z + pull, 1.0);
    gl_Position.z = cz.z / cz.w * gl_Position.w;
  }
  float f0 = floor(iAnim.z);
  float f1 = uGrid.w > 0.5 ? mod(f0 + 1.0, uGrid.z) : min(f0 + 1.0, uGrid.z - 1.0);
  vec2 q = position.xy + 0.5;
  vUv0 = cell(f0, q);
  vUv1 = cell(f1, q);
  vMix = iAnim.z - f0;
  vAlpha = iAnim.y;
  vCore = iAnim.w;
  vTint = iTint;
  vClip = gl_Position.xyw;
}`;

// lin(): 검은 바탕 그림은 RGB565 다 (메모리 절반). 값은 감마 그대로 들어 있어 셰이더에서 편다. 5비트의 계단은 한 칸 안의 잡음으로 흩는다 — 검정에는 잡음이 없다
const FRAG = `
uniform sampler2D uMap;
uniform vec3 uMode;
uniform float uOcc;
uniform float uEdge;
uniform vec4 uBall;
uniform vec2 uWide;
varying vec2 vUv0;
varying vec2 vUv1;
varying float vMix;
varying float vAlpha;
varying float vCore;
varying vec3 vClip;
varying vec3 vTint;
vec3 lin(vec3 c, float n) {
  c = max(vec3(0.0), c + n * smoothstep(0.02, 0.14, max(c.r, max(c.g, c.b))));
  return pow(c, vec3(2.2));
}
void main() {
  vec4 a0 = texture2D(uMap, vUv0), a1 = texture2D(uMap, vUv1);
  if (uMode.x > 0.5) {
    float n = (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 31.0;
    a0.rgb = lin(a0.rgb, n); a1.rgb = lin(a1.rgb, n);
  }
  vec4 t = mix(a0, a1, vMix);
  float open = 1.0 - uWide.y * (1.0 - smoothstep(0.55, 1.5, length((vClip.xy / vClip.z - uBall.xy) * vec2(uWide.x, 1.0)) / uBall.z));
  t *= open;
  float lum = max(t.r, max(t.g, t.b));
  vec3 c = t.rgb;
  c *= mix(vTint, vec3(1.0), smoothstep(0.6, 1.0, lum) * vCore);
  if (uMode.x > 0.5) {
    if (lum * vAlpha < 0.003) discard;
    float cov = mix(lum * uOcc, min(1.0, 1.6 * sqrt(lum)), uEdge);
    gl_FragColor = vec4(c * vAlpha, cov * vAlpha);
  } else {
    float a = t.a * vAlpha;
    if (a < 0.003) discard;
    gl_FragColor = vec4(c, a);
  }
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/**
 * 밝은 바닥(모래 · 얼음 · 박석)에서 0…1: 더하기 그림은 밝은 바닥 위에서 하얗게 녹는다. 밝은 만큼 뒤를 더 가리되 옅은 가장자리일수록
 * 더 가려(어두운 색 테가 남아) 모양이 서게 한다. 모든 판이 이 값 하나를 함께 본다. 어두운 바닥은 0 = 예전 그대로
 */
const EDGE = { value: 0 };
function edgeOf(m) {
  const g = m && m.pitch && m.pitch.look && m.pitch.look.ground, c = g && g.colors && g.colors[0];
  const n = typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) ? parseInt(c.slice(1), 16) : 0;
  const luma = (0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255)) / 255;
  return Math.min(1, Math.max(0, (luma - 0.55) / 0.25));
}

/**
 * 공의 자리만 비운다: 폭발의 흰 속이 공을 덮지 않게, 히트스톱이 풀리면 공 둘레 HOLE_M 미터의 그림이 옅어진다 (모든 판이 함께 본다).
 * BALL = 화면 자리(-1…1) x · y, 반지름, 안 씀. WIDE = 가로 세로 비, 비운 정도 0…HOLE_K. 히트스톱 동안은 0 — 맞는 순간은 온 그림이 터진다
 */
const BALL = { value: new THREE.Vector4(0, 0, 1, 0) }, WIDE = { value: new THREE.Vector2(1, 0) };
const HOLE_M = 0.42, HOLE_K = 0.85, HOLE_SEC = 0.07;
const _b = new THREE.Vector3();
function openBall(m, cam, wdt) {
  const b = m && m.ball, w = WIDE.value;
  if (!b || !cam) { w.y = 0; return; }
  if (m.time && m.time.hitStop > 0) w.y = 0; else w.y = Math.min(HOLE_K, w.y + (HOLE_K / HOLE_SEC) * wdt);
  _b.set(b.x, b.y, b.z).applyMatrix4(cam.matrixWorldInverse);
  const d = Math.max(0.3, -_b.z);
  _b.applyMatrix4(cam.projectionMatrix);
  BALL.value.set(_b.x, _b.y, (HOLE_M * cam.projectionMatrix.elements[5]) / d, 0);
  w.x = cam.aspect || 1.6;
}

/**
 * 그림판의 긴 변 px 상한 (질감 메모리: 한 경기에 13장). 높은 화질은 원래 크기(한 칸 256), 보통은 768(한 칸 192 — 화면도 1.25배까지만 그린다),
 * 낮음은 textureMaxSize 512. 먼지 칸은 화면에서 작아 한 단계 더 작게
 */
function sheetMax(q, small) {
  const t = (q && q.textureMaxSize) || 2048;
  return t >= 2048 ? (small ? 512 : 1024) : t >= 1024 ? (small ? 512 : 768) : small ? 256 : 512;
}

class Sheet {
  constructor(e, tex) {
    this.e = e;
    this.tex = tex;
    this.n = 0;
    this.used = 0;
    this.p = new Float32Array(CAP * 4);      // x y z 지름
    this.an = new Float32Array(CAP * 4);     // 돌림 알파 칸 흰심(밝은 곳에 남기는 제 색의 몫)
    this.tn = new Float32Array(CAP * 3);
    this.age = new Float32Array(CAP);
    this.life = new Float32Array(CAP);
    this.a0 = new Float32Array(CAP);
    this.s0 = new Float32Array(CAP);
    this.spin = new Float32Array(CAP);
    this.world = new Uint8Array(CAP);
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const ia = (arr, k) => new THREE.InstancedBufferAttribute(arr, k).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iPos', ia(this.p, 4));
    g.setAttribute('iAnim', ia(this.an, 4));
    g.setAttribute('iTint', ia(this.tn, 3));
    g.instanceCount = 0;
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: tex },
        uGrid: { value: new THREE.Vector4(e.cols, e.rows, e.frames, e.loop ? 1 : 0) },
        uMode: { value: new THREE.Vector3(e.additive ? 1 : 0, 0, e.ground ? 1 : 0) },
        uOcc: { value: e.occlude }, uEdge: EDGE, uBall: BALL, uWide: WIDE,
      },
      vertexShader: VERT, fragmentShader: FRAG,
      transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    });
    if (e.additive) {
      // 미리 곱한 더하기: occlude 0 이면 순수 더하기(One, One)와 같다
      this.mat.blending = THREE.CustomBlending;
      this.mat.blendEquation = THREE.AddEquation;
      this.mat.blendSrc = THREE.OneFactor;
      this.mat.blendDst = THREE.OneMinusSrcAlphaFactor;
    } else this.mat.blending = THREE.NormalBlending;
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.name = 'flipbook:' + e.name;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = e.ground ? 11 : e.additive ? 12 : 10;
    this.mesh.visible = false;
  }

  spawn(x, y, z, size, rot, spin, alpha, c, life, world, core = 0.75) {
    let i = this.n;
    if (i >= CAP) { i = 0; for (let k = 1; k < CAP; k++) if (this.age[k] / this.life[k] > this.age[i] / this.life[i]) i = k; }
    else this.n++;
    const i4 = i * 4, i3 = i * 3;
    this.p[i4] = x; this.p[i4 + 1] = y; this.p[i4 + 2] = z; this.p[i4 + 3] = size;
    this.an[i4] = rot; this.an[i4 + 1] = alpha; this.an[i4 + 2] = 0; this.an[i4 + 3] = core;
    this.tn[i3] = c.r; this.tn[i3 + 1] = c.g; this.tn[i3 + 2] = c.b;
    this.age[i] = 0; this.life[i] = life; this.a0[i] = alpha; this.s0[i] = size; this.spin[i] = spin; this.world[i] = world ? 1 : 0;
  }

  _move(from, to) {
    const f4 = from * 4, t4 = to * 4;
    for (let k = 0; k < 4; k++) { this.p[t4 + k] = this.p[f4 + k]; this.an[t4 + k] = this.an[f4 + k]; }
    for (let k = 0; k < 3; k++) this.tn[to * 3 + k] = this.tn[from * 3 + k];
    this.age[to] = this.age[from]; this.life[to] = this.life[from]; this.a0[to] = this.a0[from];
    this.s0[to] = this.s0[from]; this.spin[to] = this.spin[from]; this.world[to] = this.world[from];
  }

  /** rdt: 연출 시간(히트스톱에도 흐름), wdt: 세계 시간. 죽은 것은 뒤의 것으로 메워 앞쪽 n 개만 그린다 */
  update(rdt, wdt) {
    const g = this.mesh.geometry;
    if (this.n === 0) { if (this.mesh.visible) { this.mesh.visible = false; g.instanceCount = 0; } return; }
    const e = this.e;
    for (let i = 0; i < this.n;) {
      const dt = this.world[i] ? wdt : rdt;
      const t = this.age[i] + dt, L = this.life[i];
      if (t >= L) { this._move(this.n - 1, i); this.n--; continue; }
      this.age[i] = t;
      const u = t / L, i4 = i * 4;
      const fade = e.loop ? Math.min(1, t / 0.1, (L - t) / 0.25) : u > 0.8 ? (1 - u) / 0.2 : 1;
      this.an[i4] += this.spin[i] * dt;
      this.an[i4 + 1] = this.a0[i] * fade;
      this.an[i4 + 2] = e.loop ? (t * e.fps) % e.frames : Math.min(t * e.fps, e.frames - 1);
      this.p[i4 + 3] = this.s0[i] * (1 + e.grow * u);
      i++;
    }
    g.instanceCount = this.n;
    this.mesh.visible = this.n > 0;
    g.attributes.iPos.needsUpdate = true;
    g.attributes.iAnim.needsUpdate = true;
    g.attributes.iTint.needsUpdate = true;
  }

  clear() { this.n = 0; this.mesh.geometry.instanceCount = 0; this.mesh.visible = false; }
  dispose() { if (this.mesh.parent) this.mesh.parent.remove(this.mesh); disposeObject(this.mesh); releaseTex(this.tex); }
}

export class FlipbookPlayer {
  constructor(fx) {
    this.fx = fx;
    this.assets = fx.ctx ? fx.ctx.assets : null;
    this.entries = null;              // Map 이름 → 항목 (목록을 받은 뒤)
    this.sheets = new Map();          // 이름 → Sheet | 'loading' | 'failed'
    this.list = [];                   // 다 받은 Sheet
    this.need = new Set();            // 지금 경기가 쓸 이름 (치우지 않는다)
    this.lanes = [];                  // 입자 칸 이름 (확인용)
    this.laneTex = [];
    this.match = null;
    this.clock = 0;
    this.warmed = [false];
    this.disposed = false;
    this._o = { scale: 1, rot: NaN, tint: null, alpha: -1, world: false, life: 0, spin: 0, core: -1 };
    this.group = new THREE.Group();
    this.group.name = 'flipbooks';
    if (fx.root) fx.root.add(this.group);
    if (fx.glow) fx.glow.flipbooks = this;    // 빛 풀의 update · clear · dispose 를 같이 탄다
    this.coming = new Set();          // 받아 올리는 중인 그림판의 약속
    this.loading = this._loadIndex();
  }

  /** 목록에 있는 이름인가 */
  has(name) { return !!(this.entries && this.entries.has(name)); }

  /** 목록에 있는 첫 이름 | null */
  pick(names) {
    if (!this.entries || !names) return null;
    for (let i = 0; i < names.length; i++) if (this.entries.has(names[i])) return names[i];
    return null;
  }

  /** 그림판 하나를 띄운다. pos {x,y,z} | [x,y,z], opts { scale, rot, tint, alpha, world, life, spin }. 아직 못 받았으면 받기를 걸고 false */
  play(name, pos, opts) {
    if (!pos) return false;
    const arr = Array.isArray(pos);
    return this._play(name, arr ? pos[0] : pos.x || 0, arr ? pos[1] : pos.y || 0, arr ? pos[2] : pos.z || 0, opts);
  }

  _play(name, x, y, z, o) {
    const s = name ? this._sheet(name) : null;
    if (!s) return false;
    const e = s.e;
    const scale = o && o.scale > 0 ? o.scale : 1;
    const size = e.size * scale;
    const cap = e.alpha !== null ? e.alpha : !e.ground && size >= 2 ? OVER_PLAYERS : 1;
    const alpha = (o && o.alpha >= 0 ? o.alpha : 1) * cap;
    const rot = o && Number.isFinite(o.rot) ? o.rot : Math.random() * Math.PI * 2;
    const life = e.loop && o && o.life > 0 ? o.life : e.life;
    s.used = this.clock;
    s.spawn(x, e.ground ? 0.06 : y, z, size, rot, (o && o.spin) || 0, alpha, rgbOf(e.tint || (o && o.core >= 0) ? o && o.tint : null), life, !!(o && o.world), o && o.core >= 0 ? o.core : 0.75);
    return true;
  }

  /** 임팩트 하나에 원소 폭발 + imp_<impact> (impacts.js). → 띄운 수 */
  impact(impact, x, y, z, o) {
    if (!this.entries) return 0;
    const so = this._o;
    const base = o && o.scale > 0 ? o.scale : 1;
    so.tint = (o && o.color) || null;
    so.rot = NaN;
    so.scale = base * (IMPACT_FLIP[impact] || 1);
    let n = 0;
    so.core = o && o.element === 'dark' ? DARK_CORE : -1;          // 빌려 쓰는 그림은 밝은 곳까지 제 색으로
    if (this._play(this.pick(o && BURST_NAMES[o.element] || GENERIC_BURST), x, y, z, so)) n++;
    so.scale = base; so.core = -1;
    if (this._play('imp_' + impact, x, y, z, so)) n++;
    return n;
  }

  update(rdt, wdt) {
    this.clock += rdt;
    const m = this.fx.match;
    if (m !== this.match) { this.match = m; if (m && this.entries) this._prefetch(m); }
    openBall(m, this.fx.ctx && this.fx.ctx.stage && this.fx.ctx.stage.camera, wdt);
    for (let i = 0; i < this.list.length; i++) this.list[i].update(rdt, wdt);
  }

  clear() { for (let i = 0; i < this.list.length; i++) this.list[i].clear(); }

  dispose() {
    this.disposed = true;
    for (const s of this.list) s.dispose();
    this.list.length = 0;
    this.sheets.clear();
    for (const t of this.laneTex) releaseTex(t);
    this.laneTex.length = 0;
    if (this.group.parent) this.group.parent.remove(this.group);
    if (this.fx.glow && this.fx.glow.flipbooks === this) this.fx.glow.flipbooks = null;
  }

  /** 확인용 (__hk.ctx.fx.glow.flipbooks.stats()) */
  stats() {
    let live = 0;
    for (const s of this.list) live += s.n;
    return { entries: this.entries ? [...this.entries.keys()] : [], sheets: this.list.map((s) => s.e.name), live, lanes: this.lanes.slice() };
  }

  // ── 안쪽 ──

  async _loadIndex() {
    const a = this.assets;
    if (!a || typeof a.json !== 'function' || (typeof a.has === 'function' && a.has(FLIPBOOK_INDEX) === false)) return false;
    let json = null;
    try { json = await a.json(FLIPBOOK_INDEX); } catch { json = null; }
    if (!json || this.disposed) return false;
    const entries = parseFlipbooks(json);
    if (!entries.size) return false;
    this.entries = entries;
    await Promise.all([this._bindLanes(this.fx.glow, GLOW_KINDS, glowKind), this._bindLanes(this.fx.dust, DUST_KINDS, dustKind)]);
    if (this.fx.match) { this.match = this.fx.match; this._prefetch(this.match); }
    return true;
  }

  /** lane = 입자 칸. 입자 칸은 밝기를 알파로 쓰므로 그림의 값(감마 그대로)을 읽는다 — 선형으로 풀면 중간 회색이 0.2 로 꺼져 먼지가 안 보인다 */
  _tex(e, lane = false) {
    const max = sheetMax(this.fx.ctx && this.fx.ctx.quality, lane && e.name !== 'hit_spark');
    return loadTexture(e.file, { srgb: !e.additive && !lane, flipY: true, mips: lane, aniso: 1, max }).then(async (t) => {
      await breathe();                     // 여러 장이 한꺼번에 들어와도 한 토막에 한 장씩 올린다
      if (t && e.additive) { t.internalFormat = 'RGB565'; t.format = THREE.RGBFormat; }      // 검은 바탕 그림은 알파가 없다
      const r = this.fx.ctx && this.fx.ctx.stage && this.fx.ctx.stage.renderer;
      if (t && r && typeof r.initTexture === 'function') { try { r.initTexture(t); } catch { /* 처음 그릴 때 올린다 */ } }
      return t;
    }, () => null);
  }

  /** 풀의 입자 칸: 종류 → 이름(있는 것) → 칸 번호(아틀라스 넷까지) */
  async _bindLanes(pool, kinds, kindOf) {
    if (!pool || typeof pool.setFlip !== 'function') return;
    const names = [];
    const kindLane = new Int8Array(kinds.length).fill(-1);
    kinds.forEach((chain, k) => {
      const name = this.pick(chain);
      if (!name) return;
      let lane = names.indexOf(name);
      if (lane < 0 && names.length < 4) { lane = names.length; names.push(name); }
      kindLane[k] = lane;
    });
    if (!names.length) return;
    const texs = await Promise.all(names.map((n) => this._tex(this.entries.get(n), true)));
    if (this.disposed) return;
    names.forEach((n, lane) => {
      const e = this.entries.get(n), t = texs[lane];
      if (!t) { for (let k = 0; k < kindLane.length; k++) if (kindLane[k] === lane) kindLane[k] = -1; return; }
      this.laneTex.push(t);
      this.lanes.push(n);
      pool.setFlip(lane, t, e.cols, e.rows, e.frames, e.additive ? 1 : 2, e.tint, e.psize);
    });
    pool.starFlip = kindLane[kindOf({ shape: STAR })] >= 0;
    if (pool.material.uniforms.uStarLane) pool.material.uniforms.uStarLane.value = kindLane[kindOf({ shape: STAR })];
    pool.setFlipLanes((b) => {
      const k = kindOf(b);
      const lane = k < 0 ? -1 : kindLane[k];
      return lane < 0 ? -1 : lane + Math.random() * 0.9;
    });
  }

  /** 그림판: 다 받았으면 Sheet, 아니면 받기를 걸고 null */
  _sheet(name) {
    const s = this.sheets.get(name);
    if (s !== undefined) return typeof s === 'object' ? s : null;
    const e = this.entries && this.entries.get(name);
    if (!e) return null;
    this.sheets.set(name, 'loading');
    const p = this._tex(e).then((tex) => {
      if (this.disposed) return;
      if (!tex) { this.sheets.set(name, 'failed'); return; }
      const sh = new Sheet(e, tex);
      sh.used = this.clock;
      this.sheets.set(name, sh);
      this.list.push(sh);
      this.group.add(sh.mesh);
      this._warm(sh);
      this._trim();
    }).finally(() => this.coming.delete(p));
    this.coming.add(p);
    return null;
  }

  /** 셰이더를 처음 쓰기 전에 만든다 (17.3절: 처음 쓰는 필살기에서 끊기지 않게). 모든 판이 한 프로그램을 쓴다 */
  _warm(sh) {
    const st = this.fx.ctx && this.fx.ctx.stage;
    sh.mesh.userData.prewarm = true;            // 화질 단계가 바뀐 뒤의 경기에서도 막 뒤에서 다시 짠다 (gfx/warmup.js)
    if (this.warmed[0] || !st || typeof st.precompile !== 'function') return;
    this.warmed[0] = true;
    st.precompile(sh.mesh);
  }

  /** 그림판이 MAX_SHEETS 를 넘으면 지금 경기가 안 쓰고 오래 안 쓴 것부터 치운다 */
  _trim() {
    while (this.list.length > MAX_SHEETS) {
      let k = -1;
      for (let i = 0; i < this.list.length; i++) {
        const s = this.list[i];
        if (s.n > 0 || this.need.has(s.e.name)) continue;
        if (k < 0 || s.used < this.list[k].used) k = i;
      }
      if (k < 0) return;
      const [s] = this.list.splice(k, 1);
      this.sheets.delete(s.e.name);
      s.dispose();
    }
  }

  /** 새 경기: 그 경기 필살기들의 원소 폭발과 임팩트 그림을 미리 받는다.
   *  계약과 다름: 17.4절은 경기 load 에서 받게 하지만 Fx.load(index.js)를 고치지 않으므로 begin 뒤 첫 프레임(경기 소개 동안)에 받는다 */
  _prefetch(m) {
    EDGE.value = edgeOf(m);
    this._want(m);
  }

  /** 경기의 막 뒤에서 (Fx.prepare): 목록과 그 경기의 그림판을 받아 올린다. 늦는 것은 기다리지 않는다 — 나중에 와도 한 토막에 한 장씩 올라간다 */
  async prepare(m, ms) {
    await Promise.race([(async () => {
      if (!await this.loading) return;
      this._want(m);
      while (this.coming.size) await Promise.all([...this.coming]);
    })(), new Promise((go) => { setTimeout(go, ms); })]);
  }

  _want(m) {
    this.need.clear();
    for (const p of m.players || []) {
      for (const id of Object.values((p && p.d && p.d.sp) || {})) {
        let sp = null;
        try { sp = id ? getSpecial(id) : null; } catch { sp = null; }
        if (!sp) continue;
        const b = this.pick(BURST_NAMES[sp.element] || GENERIC_BURST);
        if (b) this.need.add(b);
        const imp = sp.choreo && sp.choreo.impact ? 'imp_' + sp.choreo.impact : null;
        if (imp && this.entries.has(imp)) this.need.add(imp);
      }
    }
    for (const name of this.need) this._sheet(name);
  }
}

const PLAYERS = new WeakMap();

/** Fx 하나의 플레이어 (처음 부를 때 만든다) */
export function flipbooksOf(fx) {
  if (!fx || !fx.glow) return null;
  let p = PLAYERS.get(fx);
  if (!p) { p = new FlipbookPlayer(fx); PLAYERS.set(fx, p); }
  return p;
}

/** impacts.js: 임팩트에 플립북을 덧얹는다. 목록 · 그림이 없으면 0 */
export function flipImpact(fx, impact, x, y, z, o) {
  const p = flipbooksOf(fx);
  return p ? p.impact(impact, x, y, z, o) : 0;
}

/** 그 원소의 폭발만 한 장 (필살기에 맞은 자리 — index.js hit_special) */
export function flipBurst(fx, element, x, y, z, o) {
  const p = flipbooksOf(fx);
  if (!p || !p.entries) return false;
  if (element === 'dark') o.core = DARK_CORE;
  return p._play(p.pick(BURST_NAMES[element] || GENERIC_BURST), x, y, z, o);
}

/** particles.js: 풀이 생길 때. 그 풀을 가진 Fx 를 찾아 플레이어를 붙인다.
 *  계약과 다름: Fx(index.js)가 flipbooksOf(this) 를 부르면 이 다리는 필요 없다. 이번에는 index.js 를 고치지 않으므로
 *  앱의 ctx(__hk.ctx, 16.3절)의 ctx.fx 가 이 풀의 주인인지 본다. 없으면(node 검사 · 빈 구현) 아무것도 하지 않는다 */
export function adoptPool(pool) {
  if (typeof window === 'undefined' || typeof queueMicrotask !== 'function') return;
  queueMicrotask(() => {
    const ctx = window.__hk && window.__hk.ctx;
    const fx = ctx && ctx.fx;
    if (fx && (fx.glow === pool || fx.dust === pool)) flipbooksOf(fx);
  });
}
