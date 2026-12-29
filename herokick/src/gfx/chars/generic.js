// src/gfx/chars/generic.js — 일반 선수의 몸 (docs/CAREER_SPEC.md 8.1 · 8.4, docs/career/HOOKUP.md G). 담당 gfx-chars.
//# allFunctionsCalledOnLoad
//   loadGeneric(assets) → Promise<boolean>            assets/chars/generic.glb 와 generic_uv.json 을 한 번만 받는다. 없으면 false
//   buildGeneric(look, kit, role, opts) → { scene, skinned, bones }    buildPlaceholder 와 같은 모양. 아직 못 받았거나 파일이 없으면 대역 인형
//   genericModel(def, opts) → buildModel 의 결과와 같은 모양 | null      actor.js 의 buildModel 이 부르는 자리
// 이 파일은 `ext` 를 가진 선수가 있을 때에만 import() 로 들어온다 — 영웅만 나오는 경기와 타이틀 길은 한 바이트도 더 받지 않는다.
// 몸 = 조각 열 개쯤을 CPU 에서 섞어(몸 너비 셰이프 키 + 얼굴형) 메시 하나로 합친 것. 그리기 호출 1(+ 외곽선 1), 질감 1장.
// 키는 여기서 만지지 않는다: Actor 가 선수 정의의 height / 1.8 로 몸 전체를 키운다. 뼈의 이름 · 차례 · 자리는 대역 인형과 같다.

import * as THREE from '../three.js';
import { breathe } from '../../core/slice.js';
import { peekGLB, canvasTexture } from '../gltf.js';
import { buildPlaceholder, loadLooks, PH_BONE } from './placeholder.js';
import { getClub } from '../../data/career/leagues.js';
import { paintGeneric, normLook, markOf, FACES, ACC, SHIRT_FONT } from './generic_paint.js';
import { loadGear, needsParts, fuseGear, paintGear, ARM_L, HAT_BONE, HAT_AT } from './gear.js';

export const GENERIC_GLB = 'chars/generic.glb';
export const GENERIC_UV = 'chars/generic_uv.json';
/** 한 선수의 삼각형 상한 (머리 · 수염 · 머리띠 포함) */
export const TRI_LIMIT = 3500;
/** 차림을 다 걸친 내 선수의 상한: 화면에 크게 나오는 한 사람뿐이다 (docs/SHOP_SPEC.md 3.7) */
export const TRI_MINE = 4000;
/** 몸 너비: 0.86–1.22. 옛 문자열도 받는다 (placeholder.js 의 BUILD 와 같은 뜻) */
const BUILD_WORD = Object.freeze({ slim: 0.88, normal: 1, big: 1.18 });
const BUILD_RANGE = Object.freeze([0.86, 1.22]);
const FONT_WAIT_MS = 1500;
const GLYPHS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ -\'.';

let promise = null;                 // loadGeneric 은 앱에 한 번 (받지 못했으면 다음에 다시)
let kitOfParts = null;              // { uv, parts: Map<이름, { n, pos, nor, morph: [{ pos, nor }], share: { uv, color, skinIndex, skinWeight }, index }>, joints: [[이름, 부모, Vector3]] }

export function buildOf(v) {
  const n = typeof v === 'string' ? BUILD_WORD[v] : Number(v);
  return Number.isFinite(n) ? Math.max(BUILD_RANGE[0], Math.min(BUILD_RANGE[1], n)) : 1;
}

/** 바지의 허리춤을 윗옷 안으로 들인다: 엉덩이를 깊이 굽힌 자세(골키퍼 준비)에서 허리춤이 윗옷의 등을 뚫고 나왔다 */
function tuck(pos) {
  for (let i = 0; i < pos.length; i += 3) {
    if (pos[i + 1] < 0.93) continue;
    const r = Math.hypot(pos[i], pos[i + 2]), k = Math.max(0, 1 - 0.02 / r);
    pos[i] *= k; pos[i + 2] *= k;
  }
}

/** 받은 도형을 합치기 좋은 배열로 푼다 (몸을 만들 때마다 접근자를 지나지 않게) */
function unpack(glb, uv) {
  const parts = new Map(), skins = new Map();
  glb.scene.traverse((o) => { if (o.isMesh) skins.set(o.name, o); });
  const flat = (attr) => { const out = new Float32Array(attr.count * 3); for (let i = 0; i < attr.count; i++) { out[i * 3] = attr.getX(i); out[i * 3 + 1] = attr.getY(i); out[i * 3 + 2] = attr.getZ(i); } return out; };
  const want = new Set([...uv.parts.field, ...uv.parts.keeper, ...uv.parts.hair, ...uv.parts.beard, uv.parts.headband].filter(Boolean));
  for (const name of want) {
    const mesh = skins.get(name);
    if (!mesh) throw new Error('part missing: ' + name);
    const a = mesh.geometry.attributes, m = mesh.geometry.morphAttributes;
    const share = {};
    for (const k of ['uv', 'color', 'skinIndex', 'skinWeight']) share[k] = a[k];
    const morph = [];
    for (let i = 0; m.position && i < m.position.length; i++) morph.push({ pos: flat(m.position[i]), nor: flat(m.normal[i]) });
    const pos = flat(a.position);
    if (name === 'shorts') tuck(pos);
    parts.set(name, { n: a.position.count, pos, nor: flat(a.normal), morph, share, index: mesh.geometry.index.array });
  }
  const joints = uv.skeleton.bones.map((name) => {
    const b = glb.scene.getObjectByName(name);
    if (!b) throw new Error('bone missing: ' + name);
    return [name, b.parent && b.parent.isBone ? b.parent.name : null, b.position.clone()];
  });
  return { uv, parts, joints };
}

/** 번호와 이름의 글꼴. 실패하거나 늦으면 시스템 글꼴로 그린다 */
async function shirtFont() {
  try {
    if (typeof document === 'undefined' || !document.fonts || !document.fonts.load) return;
    await Promise.race([document.fonts.load('400 48px ' + SHIRT_FONT.split(',')[0], GLYPHS), new Promise((r) => setTimeout(r, FONT_WAIT_MS))]);
  } catch { /* 시스템 글꼴 */ }
}

export function loadGeneric(assets) {
  if (!promise) {
    if (!assets) return Promise.resolve(false);
    promise = (async () => {
      const [glb, uv] = await Promise.all([peekGLB(GENERIC_GLB), assets.json(GENERIC_UV), shirtFont()]);
      if (!glb || !uv) return false;
      kitOfParts = unpack(glb, uv);
      return true;
    })().catch((e) => { console.warn('[hk:chars] generic body unusable - dolls instead (' + (e && e.message ? e.message : e) + ')'); return false; })
      .then((ok) => { if (!ok && assets.has(GENERIC_GLB) !== false) promise = null; return ok; });
  }
  return promise;
}
export const genericReady = () => !!kitOfParts;

const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const bell = (v, c, w) => Math.exp(-((v - c) * (v - c)) / (2 * w * w));
/** 얼굴형: 광대 · 턱의 너비, 턱의 길이, 코. 머리 · 머리카락 · 수염 · 머리띠에 똑같이 걸어 틈이 생기지 않는다. 목 아래와 정수리는 그대로 */
function faceShape(pos, from, n, F) {
  const [nw, nl, no] = F.nose;
  for (let i = from * 3, end = (from + n) * 3; i < end; i += 3) {
    const x = pos[i], y = pos[i + 1], z = pos[i + 2];
    const nose = smooth(0.027, 0.012, Math.abs(x)) * bell(y, 1.614, 0.013) * smooth(0.075, 0.095, z);
    pos[i] = x * (1 + F.cheek * bell(y, 1.632, 0.03) + F.jaw * bell(y, 1.578, 0.026)) * (1 + (nw - 1) * 0.8 * nose);
    pos[i + 1] = y - F.chin * smooth(1.622, 1.562, y) * smooth(1.468, 1.54, y) * smooth(-0.03, 0.045, z) - nl * nose;
    pos[i + 2] = z + no * nose;
  }
}

/**
 * 짧은 양말과 긴 양말(sock 2 · 1): 무릎 아래의 접은 단을 없앤다. 단의 점을 종아리에서 무릎으로 이어지는 대롱의 겉에 눕히고 맨 끝은 다리 속으로 넣는다.
 * 살(짧은 양말)이나 양말의 색(긴 양말)을 칠한 자리라 단이 남으면 테로 보인다. 값은 generic.glb 의 socks 와 legs 를 잰 것
 */
function cuffDown(pos, nor, from, n) {
  for (const side of [-1, 1]) {
    const lo = [9, 9, 9], hi = [-9, -9, -9], A = [0, 0, 0], u = [-0.131 * side, 0.95, 0.283], end = (from + n) * 3;
    const each = (y0, y1, f) => { for (let i = from * 3; i < end; i += 3) if (pos[i + 1] > y0 && pos[i + 1] < y1 && pos[i] * side > 0) f(i); };
    each(0.41, 0.455, (i) => { for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], pos[i + k]); hi[k] = Math.max(hi[k], pos[i + k]); } });      // 종아리의 고리
    for (let k = 0; k < 3; k++) A[k] = (lo[k] + hi[k]) / 2;
    const R = (hi[0] - lo[0] + hi[2] - lo[2]) / 4;
    each(0.455, 1, (i) => {
      const q = [pos[i] - A[0], pos[i + 1] - A[1], pos[i + 2] - A[2]], t = q[0] * u[0] + q[1] * u[1] + q[2] * u[2], w = q.map((v, k) => v - t * u[k]), r = Math.hypot(w[0], w[1], w[2]) || 1;
      const k = R * (1 - 0.15 * Math.min(1, t / 0.068) - 0.09 * smooth(0.078, 0.092, t));
      for (let c = 0; c < 3; c++) { pos[i + c] = A[c] + t * u[c] + w[c] / r * k; nor[i + c] = w[c] / r; }
    });
  }
}

/** 바가지 머리의 머리띠는 앞머리 위에 두른다: 띠의 점마다 그 높이의 머리카락(hair 부터 띠 앞까지)보다 3 mm 밖으로 민다 */
function bandOver(pos, from, n, hair) {
  for (let i = from * 3, end = i + n * 3; i < end; i += 3) {
    const x = pos[i], z = pos[i + 2], r = Math.hypot(x, z);
    let out = r;
    for (let j = hair * 3; j < from * 3; j += 3) if (Math.abs(pos[j + 1] - pos[i + 1]) < 0.03) out = Math.max(out, (pos[j] * x + pos[j + 2] * z) / r + 0.003);
    pos[i] *= out / r; pos[i + 2] *= out / r;
  }
}

/**
 * 외형 → 합친 도형. gear = { def, room } 이면 꾸밈의 조각이 함께 든다 (gear.js).
 * 삼각형의 차례 [맨머리 머리카락 | 몸 + 모자 | 눌린 머리카락]. 모자를 쓴 몸은 geometry.userData.hat 에 두 구간(worn · bare)이 있고 쓴 구간만 그린다
 */
function bodyGeometry(look, gk, build, def = null) {
  const { parts, uv } = kitOfParts, P = uv.parts, F = FACES[look.face];
  let names = [...(gk ? P.keeper : P.field)];
  if (!gk && look.acc === ACC.longSleeve) names = names.map((n) => (n === 'arms' ? 'gk_sleeves' : n));
  // 머리 조각은 꼭 하나다 (빡빡머리도 1번 조각): 정수리의 살은 어느 조각에나 가려지므로 몸에 없다
  names.push(P.hair[look.hair], P.beard[look.beard] || null, look.acc === ACC.headband ? P.headband : null);
  const hairName = P.hair[look.hair], tris = names.reduce((n, k) => n + (k ? parts.get(k).index.length / 3 : 0), 0);
  const fuse = def ? fuseGear(parts, def, look, { gk, long: gk || look.acc === ACC.longSleeve, hair: hairName, room: (def.kind === 'custom' ? TRI_MINE : TRI_LIMIT) - tris }) : null;
  if (fuse) { names = names.filter((n) => !(n === P.headband && fuse.drop.includes('headband'))); }
  // [이름, 조각, 머리에 붙는가, 구간]: 구간 0 벗었을 때만 · 1 늘 · 2 쓰고 있을 때만
  const list = names.filter(Boolean).map((n) => [n, parts.get(n), false, 1]);
  const onHead = new Set(['head', ...P.hair, ...P.beard, P.headband]);
  if (fuse) {
    const hair = list.find((x) => x[0] === hairName);
    if (fuse.off) { hair[3] = 0; list.push([hairName, fuse.hair, true, 2]); } else if (fuse.hair) hair[1] = fuse.hair;
    for (const [n, p, head] of fuse.parts) list.push([n, p, head, 1]);
  }
  const mix = [build < 1 ? (1 - build) / (1 - BUILD_RANGE[0]) : 0, build > 1 ? (build - 1) / (BUILD_RANGE[1] - 1) : 0];   // slim · big
  let nv = 0, ni = 0;
  for (const [, p] of list) { nv += p.n; ni += p.index.length; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), index = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  const first = list[0][1].share, share = {};
  for (const k of Object.keys(first)) share[k] = new first[k].array.constructor(nv * first[k].itemSize);
  let v0 = 0, hairAt = 0;
  const span = [0, 0, 0], at = [0, 0, 0];
  for (const [, p, , k] of list) span[k] += p.index.length;
  at[1] = span[0]; at[2] = span[0] + span[1];
  for (const [name, p, head, seg] of list) {
    pos.set(p.pos, v0 * 3); nor.set(p.nor, v0 * 3);
    p.morph.forEach((m, j) => {
      const k = mix[j];
      if (!k) return;
      for (let i = 0; i < p.n * 3; i++) { pos[v0 * 3 + i] += m.pos[i] * k; nor[v0 * 3 + i] += m.nor[i] * k; }
    });
    const turn = look.flip && name === hairName;                                     // 거울로 뒤집은 머리 모양: x 를 뒤집고 삼각형을 거꾸로 감는다
    if (turn) for (let i = v0 * 3, end = i + p.n * 3; i < end; i += 3) { pos[i] = -pos[i]; nor[i] = -nor[i]; }
    if (head || onHead.has(name)) faceShape(pos, v0, p.n, F);
    if (name === 'socks' && look.sock) cuffDown(pos, nor, v0, p.n);
    if (name === hairName) hairAt = v0;
    if (name === P.headband && look.hair === 5) bandOver(pos, v0, p.n, hairAt);
    for (const k of Object.keys(share)) {
      const a = p.share[k], w = a.itemSize;
      if (a.isInterleavedBufferAttribute || a.array.length !== p.n * w) for (let i = 0; i < p.n; i++) for (let c = 0; c < w; c++) share[k][(v0 + i) * w + c] = a.isInterleavedBufferAttribute ? a.data.array[i * a.data.stride + a.offset + c] : a.array[i * w + c];
      else share[k].set(a.array, v0 * w);
    }
    if (look.sock && (name === 'socks' || name === 'legs')) for (let i = v0, c = share.color, w = first.color.itemSize; i < v0 + p.n; i++) if (pos[i * 3 + 1] > 0.46 && pos[i * 3 + 1] < 0.54 && c[i * w] < 200) c.fill(250, i * w, i * w + 3);      // 접은 단이 없으니 그 그늘도 없다
    for (let i = 0; i < p.index.length; i++) index[at[seg] + (turn ? i - i % 3 + 2 - i % 3 : i)] = p.index[i] + v0;
    if (fuse) {
      fuse.tune(name, { uv: share.uv, color: share.color, position: pos }, v0, p.n);
      if (head && name !== hairName) for (let i = v0; i < v0 + p.n; i++) if (share.skinWeight[i * 4] > 0) share.skinIndex[i * 4] = kitOfParts.joints.length;      // 모자는 제 뼈에
    }
    v0 += p.n; at[seg] += p.index.length;
  }
  for (let i = 0; i < nor.length; i += 3) { const l = Math.hypot(nor[i], nor[i + 1], nor[i + 2]) || 1; nor[i] /= l; nor[i + 1] /= l; nor[i + 2] /= l; }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  for (const k of Object.keys(share)) geo.setAttribute(k, new THREE.BufferAttribute(share[k], first[k].itemSize, first[k].normalized));
  geo.setIndex(new THREE.BufferAttribute(index, 1));
  if (fuse) {
    if (fuse.hat) geo.userData.hat = { id: fuse.hat.id, top: fuse.hat.top, off: fuse.off, node: null, worn: [span[0], span[1] + span[2]], bare: [0, span[0] + span[1]] };
    if (fuse.off) geo.setDrawRange(span[0], span[1] + span[2]);
    geo.userData.fuse = fuse;
  }
  return geo;
}

/**
 * 무광 천의 셰이더 글: 테두리 빛은 천의 색이고, 밝은 천은 빛번짐의 문턱(1.0) 아래에서 부드럽게 멈춘다. 무적 깜박임처럼 테두리 빛이 셀 때는 둘 다 푼다.
 * frag = outline.js 의 FRAG_OUT. 영웅의 재질에는 쓰지 않는다
 */
export const matteFrag = (frag) => frag.replace('outgoingLight = mix(outgoingLight, uFlashColor', `float hkCalm = 1.0 - smoothstep(0.25, 0.6, uRim);
    outgoingLight -= uRimColor * 0.4 * (1.0 - diffuseColor.rgb) * hkRim * uRim * hkCalm;
    float hkLit = dot(outgoingLight, hkW);
    if (hkLit > 0.6) outgoingLight *= mix(1.0, (0.6 + 0.34 * (1.0 - exp((0.6 - hkLit) / 0.34))) / hkLit, hkCalm);
    outgoingLight = mix(outgoingLight, uFlashColor`);

/**
 * 일반 선수의 몸 한 벌 → { scene, skinned: SkinnedMesh, bones: Map<정규 이름, Bone> } (buildPlaceholder 와 같은 모양, 키 1.8 m).
 * look = 외형 값(8.1), kit = { primary, secondary, accent, keeper?, pattern 0–3, crest }, role = 'GK' | 'FIELD' (골키퍼는 긴 소매 · 장갑 · 제 색 keeper, 없으면 색 맞바꿈),
 * opts = { build 0.86–1.22 또는 'slim' | 'normal' | 'big', number, name(등의 로마자 이름), mark(얼굴의 작은 표시), def(선수 정의: gear 칸의 차림, 그리고 파일이 없을 때 대역 인형에 넘길 선수) }
 */
export function buildGeneric(look, kit, role, opts = {}) {
  if (!kitOfParts) return buildPlaceholder(opts.def || { build: opts.build, name: opts.name }, kit, role);
  const L = normLook(look), gk = role === 'GK';
  if (opts.def && opts.def.gear && opts.def.gear.sk) L.sock = 0;                       // 산 양말은 제 길이로 신는다
  const def = opts.def && opts.def.gear ? opts.def : null, geo = bodyGeometry(L, gk, buildOf(opts.build), def), fuse = geo.userData.fuse || null;
  delete geo.userData.fuse;
  const scene = new THREE.Group(), byName = new Map(), list = [];
  scene.name = 'generic';
  for (const [name, parent, p] of kitOfParts.joints) {
    const b = new THREE.Bone();
    b.name = name; b.position.copy(p);
    (parent ? byName.get(parent) : scene).add(b);
    byName.set(name, b); list.push(b);
  }
  // 모자의 뼈: 모두에게 있다 (뼈대가 같아야 구운 클립을 함께 쓴다). 자리는 붙박이고, 움직일 때는 CapFly 가 matrix 를 적는다
  const cap = new THREE.Bone(), head = byName.get('Head');
  cap.name = HAT_BONE; cap.hkLoose = true; cap.matrixAutoUpdate = false;
  scene.updateMatrixWorld(true);
  cap.position.set(...HAT_AT).sub(head.getWorldPosition(new THREE.Vector3())); cap.updateMatrix();
  head.add(cap); list.push(cap);
  if (geo.userData.hat) geo.userData.hat.node = cap;
  // 차림이 있는 내 선수는 두 배로 칠한다 (가까이 보는 한 사람)
  const [w, h] = fuse ? fuse.size : kitOfParts.uv.size, fine = fuse && fuse.fine ? 2 : 1;
  const draw = fuse ? (layer, x, K) => paintGear(x.g, kitOfParts.uv, def, K, layer, x) : null;
  const map = canvasTexture(w * fine, h * fine, (g) => {
    if (fine !== 1) g.scale(fine, fine);
    paintGeneric(g, kitOfParts.uv, { look: L, kit, gk, number: opts.number, name: opts.name, mark: opts.mark || 0, cupStar: !!(opts.def && opts.def.cupStar), armL: fuse && fuse.armL ? ARM_L : null, gear: draw && ((layer, x, K) => draw(layer, { ...x, g, fuse }, K)) });
  });
  const mat = new THREE.MeshStandardMaterial({ map, vertexColors: true, metalness: 0, roughness: 1 });
  mat.userData.matte = matteFrag;                  // outline.js 가 셰이더를 짤 때 부른다 (HOOKUP G4)
  const skinned = new THREE.SkinnedMesh(geo, mat);
  skinned.name = 'generic_body';
  skinned.frustumCulled = false;
  scene.add(skinned);
  scene.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(list);
  skinned.bind(skeleton);
  geo.addEventListener('dispose', () => skeleton.dispose());     // 뼈 질감은 도형과 함께 치운다 (disposeObject 는 도형 · 재질 · 질감만 안다)
  const bones = new Map();
  for (const [k, n] of Object.entries(PH_BONE)) bones.set(k, byName.get(n));
  scene.userData.headTop = 1.786;
  return { scene, skinned, bones };
}

/** 이 선수가 입을 옷: 색은 이 경기의 것(없으면 구단의 것), 무늬와 문장은 구단의 것 */
export function kitFor(def, colors) {
  const club = def && def.club ? getClub(def.club) : null;
  const c = colors || (club ? { primary: club.colors[0], secondary: club.colors[1], accent: club.colors[1] } : null);
  // 둘째 옷(원정에서 색이 겹칠 때)은 무늬가 없다: 뒤집힌 줄무늬가 겹치던 색을 도로 데려오지 않게
  const first = !!club && (!c || String(c.primary).toLowerCase() === club.colors[0].toLowerCase());
  return { primary: '#F2F2F2', secondary: '#8FA3C8', ...(c || {}), pattern: first ? club.pattern : 0, crest: club ? club.crest : null };
}

/** 같은 몸 · 같은 옷인지 가르는 열쇠 (배우 묶음과 초상이 함께 쓴다) */
export function genericKey(def, colors, role) {
  const l = normLook(def.look), k = kitFor(def, colors);
  return JSON.stringify([...(def.gear ? [def.gear, def.kind] : []), l.skin, l.hair, l.hairCol, l.face, l.beard, l.boots, l.acc, l.tint, l.brow, l.sock, l.flip, buildOf(def.build), role === 'GK' ? 1 : 0, k.primary, k.secondary, role === 'GK' ? k.keeper || 0 : 0, k.pattern, k.crest, def.no, def.nameEn, markOf(def), ...(def.cupStar ? ['cup'] : [])]);
}

/** 선수 정의 → buildModel 의 결과와 같은 모양. 파일이 없으면 null (부르는 쪽이 대역 인형으로 간다). opts = { assets, colors, slotRole, warn } */
export async function genericModel(def, opts = {}) {
  if (!(await loadGeneric(opts.assets))) return null;
  if (def.gear && needsParts(def.gear)) await loadGear();
  await loadLooks();
  await breathe();                                  // 몸 하나를 짓는 일은 길다: 앞의 일과 한 덩이가 되지 않게
  const b = buildGeneric(def.look, kitFor(def, opts.colors), opts.slotRole, { build: def.build, number: def.no, name: def.nameEn, mark: markOf(def), def });
  const G = b.skinned.geometry, tris = Math.min(G.index.count, G.drawRange.count) / 3;      // 실제로 그리는 구간
  if (tris > (def.gear && def.kind === 'custom' ? TRI_MINE : TRI_LIMIT) && opts.warn) opts.warn('generic body over budget: ' + tris);
  return { model: b.scene, skinned: b.skinned, placeholder: true, generic: true, bones: b.bones, tris, reason: null, colors: opts.colors };
}
