// src/gfx/chars/generic.js — 일반 선수의 몸 (docs/CAREER_SPEC.md 8.1 · 8.4, docs/career/HOOKUP.md G). 담당 gfx-chars.
//# allFunctionsCalledOnLoad
//   loadGeneric(assets) → Promise<boolean>            assets/chars/generic.glb 와 generic_uv.json 을 한 번만 받는다. 없으면 false
//   buildGeneric(look, kit, role, opts) → { scene, skinned, bones }    buildPlaceholder 와 같은 모양. 아직 못 받았거나 파일이 없으면 대역 인형
//   genericModel(def, opts) → buildModel 의 결과와 같은 모양 | null      actor.js 의 buildModel 이 부르는 자리
// 이 파일은 `ext` 를 가진 선수가 있을 때에만 import() 로 들어온다 — 영웅만 나오는 경기와 타이틀 길은 한 바이트도 더 받지 않는다.
// 몸 = 조각 열 개쯤을 CPU 에서 섞어(몸 너비 셰이프 키) 메시 하나로 합친 것. 그리기 호출 1(+ 외곽선 1), 질감 1장.
// 머리와 머리카락은 men.js 의 두상이다 (누구의 것인지는 casting.js). men.bin 이 없으면 glb 에 든 옛 머리로 돌아간다.
// 키는 여기서 만지지 않는다: Actor 가 선수 정의의 height / 1.8 에 tall(casting.js tallOf)을 곱해 몸 전체를 키운다. 뼈의 이름 · 차례 · 자리는 대역 인형과 같다.

import * as THREE from '../three.js';
import { breathe } from '../../core/slice.js';
import { peekGLB, canvasTexture } from '../gltf.js';
import { buildPlaceholder, loadLooks, PH_BONE } from './placeholder.js';
import { getClub } from '../../data/career/leagues.js';
import { paintGeneric, tones, normLook, markOf, FACES, ACC, SHIRT_FONT } from './generic_paint.js';
import { tieHalf } from './shoulder.js';
import { loadGear, needsParts, fuseGear, paintGear, wearBand, ARM_L, HAT_BONE, HAT_AT } from './gear.js';
import { loadMen, doneMen, menReady, lowOf, manParts, warmMan, paintMan, browOf, frontAt, SHEET } from './men.js';
import { castOf, oldLook, bulkOf, tallOf } from './casting.js';

export const GENERIC_GLB = 'chars/generic.glb';
export const GENERIC_UV = 'chars/generic_uv.json';
/** 한 선수의 삼각형 상한 (머리 · 수염 · 머리띠 포함) */
export const TRI_LIMIT = 7000;
/** 차림을 다 걸친 내 선수의 상한: 화면에 크게 나오는 한 사람뿐이다 (docs/SHOP_SPEC.md 3.7) */
export const TRI_MINE = 8000;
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
const CHEST_Y = 1.373;                               // 가슴으로 받는 높이 (contact.js 의 REF.chest 와 같은 자리)
const headBones = (joints) => ['Spine', 'neck', 'Head'].map((n) => joints.findIndex((j) => j[0] === n));
function bodyGeometry(look, gk, build, def, man, sheet) {
  const { parts, uv, joints } = kitOfParts, P = uv.parts, F = FACES[look.face];
  let names = [...(gk ? P.keeper : P.field)];
  if (!gk && look.acc === ACC.longSleeve) names = names.map((n) => (n === 'arms' ? 'gk_sleeves' : n));
  // 머리 조각은 꼭 하나다 (빡빡머리도 1번 조각): 정수리의 살은 어느 조각에나 가려지므로 몸에 없다
  const own = man ? new Map(manParts(man, headBones(joints), sheet)) : null, part = (n) => (own && own.get(n)) || parts.get(n), hairName = own ? 'man_hair' : P.hair[look.hair];
  if (own) names = names.filter((n) => n !== 'head').concat('man', own.has(hairName) ? hairName : []); else names.push(hairName, P.beard[look.beard] || null);
  if (look.acc === ACC.headband) names.push(P.headband);
  const tris = names.reduce((n, k) => n + (k ? part(k).index.length / 3 : 0), 0);
  const fuse = def ? fuseGear(def, look, { gk, long: gk || look.acc === ACC.longSleeve, head: part(own ? 'man' : 'head'), hair: own && !own.has(hairName) ? null : part(hairName), man: !!own, shirt: parts.get('shirt'), size: sheet.size, room: (def.kind === 'custom' ? TRI_MINE : TRI_LIMIT) - tris }) : null;
  if (fuse) { names = names.filter((n) => !(n === P.headband && fuse.drop.includes('headband'))); }
  // [이름, 조각, 머리에 붙는가, 구간]: 구간 0 벗었을 때만 · 1 늘 · 2 쓰고 있을 때만
  const list = names.filter(Boolean).map((n) => [n, part(n), false, 1]);
  const onHead = new Set(own ? [] : ['head', ...P.hair, ...P.beard, P.headband]);
  const band = list.find((x) => x[0] === P.headband);
  if (band && own) { const hair = list.find((x) => x[0] === hairName), [b, h] = wearBand(band[1], hair && hair[1], own.get('man')); band[1] = b; if (hair) hair[1] = h; }
  if (fuse) {
    const hair = list.find((x) => x[0] === hairName);
    if (hair && fuse.off) { hair[3] = 0; list.push([hairName, fuse.hair, true, 2]); } else if (hair && fuse.hair) hair[1] = fuse.hair;
    for (const [n, p, head] of fuse.parts) list.push([n, p, head, 1]);
  }
  const mix = [build < 1 ? (1 - build) / (1 - BUILD_RANGE[0]) : 0, build > 1 ? (build - 1) / (BUILD_RANGE[1] - 1) : 0];   // slim · big
  let nv = 0, ni = 0;
  for (const [, p] of list) { nv += p.n; ni += p.index.length; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), index = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  const first = list[0][1].share, share = {};
  for (const k of Object.keys(first)) share[k] = new first[k].array.constructor(nv * first[k].itemSize);
  let v0 = 0, hairAt = 0;
  const span = [0, 0, 0], at = [0, 0, 0], heads = [], low = []; let chest = -9;
  for (const [, p, , k] of list) span[k] += p.index.length;
  at[1] = span[0]; at[2] = span[0] + span[1];
  for (const [name, p, head, seg] of list) {
    pos.set(p.pos, v0 * 3); nor.set(p.nor, v0 * 3);
    p.morph.forEach((m, j) => {
      const k = mix[j];
      if (!k) return;
      for (let i = 0; i < p.n * 3; i++) { pos[v0 * 3 + i] += m.pos[i] * k; nor[v0 * 3 + i] += m.nor[i] * k; }
    });
    const turn = !own && look.flip && name === hairName;                                     // 거울로 뒤집은 머리 모양: x 를 뒤집고 삼각형을 거꾸로 감는다
    if (turn) for (let i = v0 * 3, end = i + p.n * 3; i < end; i += 3) { pos[i] = -pos[i]; nor[i] = -nor[i]; }
    if (!own && (head || onHead.has(name))) faceShape(pos, v0, p.n, F);
    if (name === 'socks' && look.sock) cuffDown(pos, nor, v0, p.n);
    if (name === hairName) hairAt = v0;
    if (!own && name === P.headband && look.hair === 5) bandOver(pos, v0, p.n, hairAt);
    for (const k of Object.keys(share)) {
      const a = p.share[k], w = a.itemSize;
      if (!a.isInterleavedBufferAttribute && a.array.length !== p.n * w) { const to = share[k], from = a.array, e = p.n * w; for (let i = 0, j = v0 * w; i < e; i++) to[j + i] = from[i]; }
      else if (a.isInterleavedBufferAttribute) for (let i = 0; i < p.n; i++) for (let c = 0; c < w; c++) share[k][(v0 + i) * w + c] = a.data.array[i * a.data.stride + a.offset + c];
      else share[k].set(a.array, v0 * w);
    }
    if (look.sock && (name === 'socks' || name === 'legs')) for (let i = v0, c = share.color, w = first.color.itemSize; i < v0 + p.n; i++) if (pos[i * 3 + 1] > 0.46 && pos[i * 3 + 1] < 0.54 && c[i * w] < 200) c.fill(250, i * w, i * w + 3);      // 접은 단이 없으니 그 그늘도 없다
    const ix = p.index, o = at[seg], m = ix.length;
    if (turn) for (let i = 0; i < m; i++) index[o + i - i % 3 + 2 - i % 3] = ix[i] + v0; else for (let i = 0; i < m; i++) index[o + i] = ix[i] + v0;
    if (name !== 'man' && name !== 'man_hair' && !fuse) for (let i = v0 * 2 + 1, end = (v0 + p.n) * 2; i < end; i += 2) share.uv[i] = share.uv[i] >> 1;      // 옷과 몸은 큰 질감의 위 반쪽 (꾸민 몸은 gear.js 의 tune 이 옮긴다)
    if (fuse) {
      if (name !== 'man' && name !== 'man_hair') fuse.tune(name, { uv: share.uv, color: share.color, position: pos }, v0, p.n);
      if (head && name !== hairName) for (let i = v0; i < v0 + p.n; i++) if (share.skinWeight[i * 4] > 0) share.skinIndex[i * 4] = kitOfParts.joints.length;      // 모자는 제 뼈에
    }
    if (own && seg && (head || name === 'man' || name === hairName)) heads.push([name === 'man' ? 'man' : name === hairName ? 'hair' : 'hat', ix, v0]);
    if (own) low.push([seg, v0, ix, ...((name.startsWith('man') ? p.low : lowOf(name)) || [])]);
    if (name === 'shirt') chest = frontAt(pos, ix, v0, CHEST_Y, 0.05);
    v0 += p.n; at[seg] += p.index.length;
  }
  for (let i = 0; i < nor.length; i += 3) { const l = Math.sqrt(nor[i] * nor[i] + nor[i + 1] * nor[i + 1] + nor[i + 2] * nor[i + 2]) || 1; nor[i] /= l; nor[i + 1] /= l; nor[i + 2] /= l; }
  const geo = new THREE.BufferGeometry();
  let top = 0; for (let i = 1; i < pos.length; i += 3) if (pos[i] > top) top = pos[i];
  if (own) geo.userData.brow = browOf(heads, pos);                                             // 헤딩에서 공이 닿는 자리와 가슴의 앞면 (contact.js skinOf). 몸 너비마다 가슴이 5 cm 까지 다르다
  if (chest > 0) geo.userData.chest = [CHEST_Y, chest];
  if (own) geo.userData.low = low;                                                             // 조각마다 [구간, 첫 점, 색인, 성긴 색인 둘]: 경기의 묶음이 멀리서 쓴다 (batch.js)
  geo.userData.top = top;                                                                      // 머리카락의 꼭대기: 초상의 카메라가 본다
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

/** 몸 한 벌의 앞 토막: 도형만 (칠하기와 다른 토막이 되게 genericModel 이 먼저 부른다) */
function shapeOf(look, role, opts) {
  const L = normLook(look);
  if (opts.def && opts.def.gear && opts.def.gear.sk) L.sock = 0;                       // 산 양말은 제 길이로 신는다
  const man = menReady() ? castOf(opts.def, L) : null, O = oldLook(L), sheet = opts.def && opts.def.kind === 'custom' ? SHEET.own : SHEET.lite;      // O = 옷과 옛 머리가 아는 번호
  const def = opts.def && opts.def.gear ? opts.def : null;
  return { L, man, O, sheet, def, geo: bodyGeometry(O, role === 'GK', buildOf(bulkOf(opts.def, opts.build)), def, man, sheet) };
}

/** 모든 일반 선수의 뼈대 → { scene 뿌리, byName, list, cap 모자의 뼈 } */
function bonesOf() {
  const scene = new THREE.Group(), byName = new Map(), list = [];
  scene.name = 'generic';
  for (const [name, parent, p] of kitOfParts.joints) {
    const b = new THREE.Bone();
    b.name = name; b.position.copy(p);
    (parent ? byName.get(parent) : scene).add(b);
    byName.set(name, b); list.push(b);
  }
  for (const s of ['Left', 'Right']) { const h = byName.get(s + 'ArmHalf'); if (h) tieHalf(h, byName.get(s + 'Arm'), byName.get(s + 'ForeArm')); }
  // 모자의 뼈: 모두에게 있다 (뼈대가 같아야 구운 클립을 함께 쓴다). 자리는 붙박이고, 움직일 때는 CapFly 가 matrix 를 적는다
  const cap = new THREE.Bone(), head = byName.get('Head');
  cap.name = HAT_BONE; cap.hkLoose = true; cap.matrixAutoUpdate = false;
  scene.updateMatrixWorld(true);
  cap.position.set(...HAT_AT).sub(head.getWorldPosition(new THREE.Vector3())); cap.updateMatrix();
  head.add(cap); list.push(cap);
  return { scene, byName, list, cap };
}
/** 살도 옷도 없는 일반 선수: 메뉴에서 쉬는 동안 클립을 미리 굽는 본 (chars/idle.js). 그리지 않는다 */
export function bareMan() {
  const { scene, list } = bonesOf(), skin = new THREE.SkinnedMesh(new THREE.BufferGeometry());
  scene.add(skin); scene.updateMatrixWorld(true); skin.bind(new THREE.Skeleton(list));
  scene.userData.headTop = 1.786;
  return scene;
}
/** 두상이 매달리는 뼈의 번호들 (men.js 의 joints) */
export const headJoints = () => headBones(kitOfParts.joints);

/**
 * 일반 선수의 몸 한 벌 → { scene, skinned: SkinnedMesh, bones: Map<정규 이름, Bone> } (buildPlaceholder 와 같은 모양, 키 1.8 m).
 * look = 외형 값(8.1), kit = { primary, secondary, accent, keeper?, pattern 0–3, crest }, role = 'GK' | 'FIELD' (골키퍼는 긴 소매 · 장갑 · 제 색 keeper, 없으면 색 맞바꿈),
 * opts = { build 0.86–1.22 또는 'slim' | 'normal' | 'big', number, name(등의 로마자 이름), mark(얼굴의 작은 표시), def(선수 정의: gear 칸의 차림, 그리고 파일이 없을 때 대역 인형에 넘길 선수) }
 */
export function buildGeneric(look, kit, role, opts = {}) {
  if (!kitOfParts) return buildPlaceholder(opts.def || { build: opts.build, name: opts.name }, kit, role);
  const { L, man, O, sheet, def, geo } = opts.shape || shapeOf(look, role, opts), gk = role === 'GK', fuse = geo.userData.fuse || null;
  delete geo.userData.fuse;
  const { scene, byName, list, cap } = bonesOf();
  if (geo.userData.hat) geo.userData.hat.node = cap;
  // 내 선수는 두 배로 칠한다 (가까이 보는 한 사람)
  const [w, h] = sheet.size, fine = sheet.scale;
  const draw = fuse ? (layer, x, K) => paintGear(x.g, kitOfParts.uv, def, K, layer, x) : null;
  const map = canvasTexture(w * fine, h * fine, (g) => {
    if (fine !== 1) g.scale(fine, fine);
    paintGeneric(g, kitOfParts.uv, { scale: fine, look: O, kit, gk, man: !!man, number: opts.number, name: opts.name, mark: opts.mark || 0, cupStar: !!(opts.def && opts.def.cupStar), armL: fuse && fuse.armL ? ARM_L : null, gear: draw && ((layer, x, K) => draw(layer, { ...x, g, fuse }, K)) });
    if (man) paintMan(g, man, tones(L, man), sheet);
    if (draw) draw('over', { g, fuse, skin: tones(L).skin, man: !!man, sheet }, null);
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
  return JSON.stringify([castOf(def, l), ...(def.kind === 'custom' ? ['own'] : []), ...(def.gear ? [def.gear, def.kind] : []), l.skin, l.hair, l.hairCol, l.face, l.beard, l.boots, l.acc, l.tint, l.brow, l.sock, l.flip, buildOf(bulkOf(def, def.build)), role === 'GK' ? 1 : 0, k.primary, k.secondary, role === 'GK' ? k.keeper || 0 : 0, k.pattern, k.crest, def.no, def.nameEn, markOf(def), ...(def.cupStar ? ['cup'] : [])]);
}

/** 선수 정의 → buildModel 의 결과와 같은 모양. 파일이 없으면 null (부르는 쪽이 대역 인형으로 간다). opts = { assets, colors, slotRole, warn } */
export async function genericModel(def, opts = {}) {
  if (!opts.assets && !kitOfParts) return null;
  // 두상의 파일과 그림도 몸의 파일과 나란히 받는다: 처음 여는 경기에서 줄을 서지 않게
  const pick = castOf(def, normLook(def.look)), sheet = def.kind === 'custom' ? SHEET.own : SHEET.lite, men = opts.assets ? loadMen(opts.assets, [pick], sheet) : null;
  let b;
  try {
    if (!(await loadGeneric(opts.assets))) return null;
    if (def.gear && needsParts(def.gear)) await loadGear();
    await loadLooks(); await men;
    await breathe(); warmMan(pick, headBones(kitOfParts.joints), sheet);
    await breathe();                                // 몸 하나를 짓는 일은 길다: 앞의 일과 한 덩이가 되지 않게
    const o = { build: def.build, number: def.no, name: def.nameEn, mark: markOf(def), def }; o.shape = shapeOf(def.look, opts.slotRole, o);
    await breathe();
    b = buildGeneric(def.look, kitFor(def, opts.colors), opts.slotRole, o);
  } finally { if (men) men.then(doneMen); }
  const G = b.skinned.geometry, tris = Math.min(G.index.count, G.drawRange.count) / 3;      // 실제로 그리는 구간
  if (tris > (def.kind === 'custom' ? TRI_MINE : TRI_LIMIT) && opts.warn) opts.warn('generic body over budget: ' + tris);
  return { model: b.scene, skinned: b.skinned, placeholder: true, generic: true, bones: b.bones, tris, reason: null, colors: opts.colors, tall: tallOf(def) };
}
