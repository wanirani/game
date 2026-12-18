// src/gfx/chars/placeholder.js — 대역 인형 (ARCHITECTURE 13.3절). 담당 gfx-chars.
// 영웅 GLB 가 없을 때의 몸. 진짜 영웅과 같은 뼈 이름(Meshy) · 같은 A 자세 · 같은 키(1.8 m)라서
// 애니메이터 · 이펙트 · 카메라가 둘을 구별하지 않는다. 쉬는 회전이 모두 단위라 정규 클립이 L = D 로 그대로 맞는다.
// 몸은 뼈마다 도형 하나 → 스킨 메시 하나(드로 콜 1). 이름 첫 글자 판까지 한 장의 작은 캔버스 질감에 담는다.

import * as THREE from '../three.js';
import { BufferGeometryUtils } from '../three.js';
import { canvasTexture } from '../gltf.js';
import { kitDistance } from '../../data/index.js';

/** 내장 관절 표 (13.3절). [이름, 부모, x, y, z] — 왼쪽(+x). 오른쪽은 x 의 부호만 바꿔 만든다 */
const JOINTS = [
  ['Hips', null, 0, 1.050, 0],
  ['Spine02', 'Hips', 0, 1.167, 0],
  ['Spine01', 'Spine02', 0, 1.283, 0],
  ['Spine', 'Spine01', 0, 1.403, 0],
  ['neck', 'Spine', 0, 1.483, 0],
  ['Head', 'neck', 0, 1.555, 0],
  ['LeftShoulder', 'Spine', 0.040, 1.447, 0],
  ['LeftArm', 'LeftShoulder', 0.196, 1.447, -0.043],
  ['LeftForeArm', 'LeftArm', 0.336, 1.271, -0.047],
  ['LeftHand', 'LeftForeArm', 0.520, 1.113, 0.044],
  ['LeftUpLeg', 'Hips', 0.118, 0.959, 0],
  ['LeftLeg', 'LeftUpLeg', 0.177, 0.595, 0.062],
  ['LeftFoot', 'LeftLeg', 0.235, 0.168, -0.023],
  ['LeftToeBase', 'LeftFoot', 0.275, 0.042, 0.079],
];
const HEAD_TOP = 1.786;
const FINGER_TIP = [0.60, 1.03, 0.06];
const TOE_TIP = [0.29, 0.02, 0.17];

/** 정규 이름 → Meshy 이름 */
export const PH_BONE = Object.freeze({
  hips: 'Hips', spine: 'Spine02', spine1: 'Spine01', spine2: 'Spine', neck: 'neck', head: 'Head',
  shoulderL: 'LeftShoulder', armL: 'LeftArm', forearmL: 'LeftForeArm', handL: 'LeftHand',
  uplegL: 'LeftUpLeg', legL: 'LeftLeg', footL: 'LeftFoot', toeL: 'LeftToeBase',
  shoulderR: 'RightShoulder', armR: 'RightArm', forearmR: 'RightForeArm', handR: 'RightHand',
  uplegR: 'RightUpLeg', legR: 'RightLeg', footR: 'RightFoot', toeR: 'RightToeBase',
});

const SKIN = '#E8B98F';
const SHOE = '#22222A';
const BANDAGE = '#F1E9D2';
const SHEATH = '#4A2E1C';
const BUILD = Object.freeze({ slim: { w: 0.88, sh: 1 }, normal: { w: 1, sh: 1 }, big: { w: 1.18, sh: 1.08 } });

// 질감 한 장: 왼쪽 절반은 흰 칸(몸 — 꼭짓점 색만 보인다), 오른쪽 절반은 이름 첫 글자 판
const TEX_W = 128, TEX_H = 64;
const UV_WHITE = [0.2, 0.5];
const PLATE_U0 = 0.5, PLATE_U1 = 1;

/** 표 → { 이름: {parent, p: Vector3} } (오른쪽 포함) */
function jointTable() {
  const out = new Map();
  for (const [n, parent, x, y, z] of JOINTS) {
    out.set(n, { parent, p: new THREE.Vector3(x, y, z) });
    if (n.startsWith('Left')) {
      const rn = 'Right' + n.slice(4);
      const rp = parent && parent.startsWith('Left') ? 'Right' + parent.slice(4) : parent;
      out.set(rn, { parent: rp, p: new THREE.Vector3(-x, y, z) });
    }
  }
  return out;
}
const TABLE = jointTable();

/** 뼈대: 표 차례대로 Bone 을 만들어 부모에 붙인다. → { root(Hips), list, byName } */
function buildBones() {
  const byName = new Map(), list = [];
  for (const [name, j] of TABLE) {
    const b = new THREE.Bone();
    b.name = name;
    const pp = j.parent ? TABLE.get(j.parent).p : new THREE.Vector3();
    b.position.copy(j.p).sub(pp);
    if (j.parent) byName.get(j.parent).add(b);
    byName.set(name, b);
    list.push(b);
  }
  return { root: byName.get('Hips'), list, byName };
}

// ── 도형 도우미: 모든 도형은 모델 공간의 쉬는 자리에 놓고 색 · 뼈 번호 · uv 를 칠한다 ──

const _up = new THREE.Vector3(0, 1, 0);

/** a → b 를 잇는 둥근 기둥 */
function capsule(a, b, r, seg = 6) {
  const d = new THREE.Vector3().subVectors(b, a), len = Math.max(0.001, d.length() - 2 * r * 0.6);
  const g = new THREE.CapsuleGeometry(r, len, 2, seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(_up, d.normalize()));
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return g;
}

/** 가운데 c, 크기 (w, h, dz) 인 상자. top 은 위 면 폭 배율(몸통의 넓은 어깨) */
function box(c, w, h, dz, top = 1) {
  const g = new THREE.BoxGeometry(w, h, dz);
  if (top !== 1) {
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) if (pos.getY(i) > 0) pos.setX(i, pos.getX(i) * top);
    g.computeVertexNormals();
  }
  g.translate(c.x, c.y, c.z);
  return g;
}

/** a → b 방향으로 길게 놓인 상자 (손 · 발) */
function boxAlong(a, b, w, h, pad = 0) {
  const d = new THREE.Vector3().subVectors(b, a), len = d.length() + pad;
  const g = new THREE.BoxGeometry(w, h, len);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.normalize());
  g.applyQuaternion(q);
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return g;
}

function sphere(c, r, ws = 8, hs = 6, phiLen = Math.PI) {
  const g = new THREE.SphereGeometry(r, ws, hs, 0, Math.PI * 2, 0, phiLen);
  g.translate(c.x, c.y, c.z);
  return g;
}

/** 도형에 꼭짓점 색 · 뼈 번호(가중치 1) · uv 를 칠한다. 합치기 위해 칸을 맞춘다 */
function paint(geo, color, boneIndex, uv = null) {
  const n = geo.attributes.position.count;
  const col = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), uvs = new Float32Array(n * 2);
  const c = new THREE.Color(color);
  const src = geo.attributes.uv;
  for (let i = 0; i < n; i++) {
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    si[i * 4] = boneIndex; sw[i * 4] = 1;
    if (uv && src) { uvs[i * 2] = uv[0] + src.getX(i) * (uv[2] - uv[0]); uvs[i * 2 + 1] = src.getY(i); }
    else { uvs[i * 2] = UV_WHITE[0]; uvs[i * 2 + 1] = UV_WHITE[1]; }
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'color', 'skinIndex', 'skinWeight', 'uv'].includes(k)) geo.deleteAttribute(k);
  return geo;
}

/** 이름의 첫 글자 (한글 한 음절이면 그것) */
export function plateLetter(hero) {
  const name = String((hero && (hero.name || hero.nameEn || hero.id)) || '?').trim();
  return Array.from(name)[0] || '?';
}

/** 판을 그릴 글꼴을 미리 받아 둔다 (캔버스는 받지 않은 웹 글꼴로 그리지 못한다). 실패해도 조용히 끝난다 */
export async function preloadPlateFont(letters = '') {
  try {
    if (typeof document === 'undefined' || !document.fonts || !document.fonts.load) return;
    await Promise.race([
      document.fonts.load('400 48px "HK Title"', letters || String.fromCharCode(0xAC00)),
      new Promise((r) => setTimeout(r, 1500)),
    ]);
  } catch { /* 글꼴이 없으면 시스템 글꼴로 그린다 */ }
}

function drawSheet(letter, colors) {
  return (g, w, h) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, w / 2, h);
    const x0 = w / 2, s = h;
    g.fillStyle = colors.primary;
    g.fillRect(x0, 0, s, s);
    g.fillStyle = colors.accent && colors.accent.toLowerCase() !== colors.primary.toLowerCase() ? colors.accent : '#ffffff';
    g.beginPath();
    g.arc(x0 + s / 2, s / 2, s * 0.44, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = colors.primary;
    g.beginPath();
    g.arc(x0 + s / 2, s / 2, s * 0.37, 0, Math.PI * 2);
    g.fill();
    g.font = `400 ${Math.round(s * 0.52)}px "HK Title", "Noto Sans KR", sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = s * 0.06;
    g.strokeStyle = 'rgba(10,10,20,0.85)';
    g.strokeText(letter, x0 + s / 2, s / 2 + s * 0.03);
    g.fillStyle = '#ffffff';
    g.fillText(letter, x0 + s / 2, s / 2 + s * 0.03);
  };
}

/**
 * 두 팀이 한눈에 갈리게 하는 바지(보조색) 고르기 — resolveKits 다음에 그림 쪽에서만 쓴다 (match.teams 의 색은 그대로).
 * 원정이 주색을 바꿔 입으면(예: 프랑스 파랑 · 흰 바지 vs 일본 흰 윗옷 · 보라 바지) 서로의 윗옷 · 바지가 엇갈려 닮는다.
 * 원정의 바지(보조색)가 홈의 윗옷(주색)이나 자기 윗옷과 KIT_CLEAR.minDist 보다 가까우면, 홈의 두 색 · 자기 주색 모두와
 * 넉넉히 먼 색을 자기 강조색 → 후보 차례로 처음 찾아 쓴다 (없으면 가장 먼 색). 바지끼리 같은 흰색인 것은 그대로 둔다.
 */
export const KIT_CLEAR = Object.freeze({ minDist: 0.22, candidates: Object.freeze(['#20242C', '#F2F2F2', '#D8452E', '#E8C43A', '#18A878']) });
export function clarifyKits(kits) {
  if (!kits || kits.length < 2 || !kits[0] || !kits[1]) return kits;
  const h = kits[0], a = kits[1];
  if (!h.primary || !a.primary || !a.secondary) return kits;
  const others = [h.primary, h.secondary || h.primary, a.primary];
  const score = (c) => Math.min(...others.map((o) => kitDistance(c, o)));
  const clash = kitDistance(a.secondary, h.primary) < KIT_CLEAR.minDist || kitDistance(a.secondary, a.primary) < KIT_CLEAR.minDist;
  if (!clash) return kits;
  let best = a.secondary, bestScore = score(a.secondary);
  for (const c of [a.accent, ...KIT_CLEAR.candidates]) {
    if (!c) continue;
    const sc = score(c);
    if (sc >= KIT_CLEAR.minDist) { best = c; break; }
    if (sc > bestScore + 1e-6) { best = c; bestScore = sc; }
  }
  return [h, { ...a, secondary: best }];
}

/** 칸 색: 골키퍼는 윗옷과 바지를 맞바꾼다 */
export function kitColors(colors, slotRole) {
  const c = { primary: '#3A6FD8', secondary: '#F2F2F2', accent: '#FFD23F', ...(colors || {}) };
  return slotRole === 'GK' ? { primary: c.secondary, secondary: c.primary, accent: c.accent } : c;
}

/**
 * 대역 인형 한 벌. → { scene, skinned: SkinnedMesh, bones: Map<정규 이름, Bone> }.  scene 의 로컬 공간 = 모델 공간 (키 1.8 m)
 * hero = getHero() 의 영웅 (build · atkStyle · name), colors = { primary, secondary, accent }, slotRole = 'GK'|… (골키퍼 색 맞바꿈)
 */
export function buildPlaceholder(hero, colors, slotRole) {
  const kit = kitColors(colors, slotRole);
  const build = BUILD[hero && hero.build] || BUILD.normal;
  const W = build.w;
  const { root, list, byName } = buildBones();
  const bi = new Map(list.map((b, i) => [b.name, i]));
  const P = (n) => TABLE.get(n).p;
  const parts = [];
  const add = (g, color, bone, uv) => parts.push(paint(g, color, bi.get(bone), uv));

  // 몸통: 척추 세 마디에 하나씩, 위로 갈수록 넓게
  const chestW = 0.34 * W * build.sh, waistW = 0.27 * W, depth = 0.19 * W;
  add(box(new THREE.Vector3(0, 1.10, 0.005), 0.30 * W, 0.17, 0.20 * W), kit.secondary, 'Hips');
  add(box(new THREE.Vector3(0, 1.225, 0.01), waistW, 0.13, depth * 0.95, 1.08), kit.primary, 'Spine02');
  add(box(new THREE.Vector3(0, 1.335, 0.015), waistW * 1.08, 0.12, depth, chestW / (waistW * 1.08)), kit.primary, 'Spine01');
  add(box(new THREE.Vector3(0, 1.425, 0.005), chestW, 0.075, depth * 0.92, 0.92), kit.primary, 'Spine');
  // 목 · 머리 · 투구 · 눈
  add(capsule(P('neck'), P('Head'), 0.045), SKIN, 'neck');
  const hc = new THREE.Vector3(0, P('Head').y + 0.115, 0.01);
  add(sphere(hc, 0.115), SKIN, 'Head');
  add(sphere(new THREE.Vector3(hc.x, hc.y + 0.012, hc.z - 0.005), 0.124, 8, 3, Math.PI / 2), kit.secondary, 'Head');
  for (const s of [1, -1]) add(box(new THREE.Vector3(0.042 * s, hc.y + 0.005, hc.z + 0.104), 0.032, 0.022, 0.02), '#15151c', 'Head');
  // 팔: 어깨 · 위팔 · 소매 끝 · 아래팔 · 손
  for (const S of ['Left', 'Right']) {
    const sh = P(S + 'Shoulder'), arm = P(S + 'Arm'), fa = P(S + 'ForeArm'), hand = P(S + 'Hand');
    const tip = new THREE.Vector3(FINGER_TIP[0] * (S === 'Left' ? 1 : -1), FINGER_TIP[1], FINGER_TIP[2]);
    add(capsule(sh.clone().lerp(arm, 0.3), arm, 0.06 * W * build.sh), kit.primary, S + 'Shoulder');
    add(capsule(arm, fa, 0.05 * W), kit.primary, S + 'Arm');
    add(capsule(arm.clone().lerp(fa, 0.72), fa, 0.054 * W, 6), kit.secondary, S + 'Arm');
    add(capsule(fa, hand, 0.042 * W), SKIN, S + 'ForeArm');
    const fist = hero && hero.atkStyle === 'fist';
    add(boxAlong(hand, tip, fist ? 0.085 : 0.065, fist ? 0.075 : 0.05, fist ? 0.01 : -0.02), fist ? BANDAGE : SKIN, S + 'Hand');
  }
  // 다리: 허벅지 · 정강이 · 발 · 발끝
  for (const S of ['Left', 'Right']) {
    const up = P(S + 'UpLeg'), leg = P(S + 'Leg'), foot = P(S + 'Foot'), toe = P(S + 'ToeBase');
    const tip = new THREE.Vector3(TOE_TIP[0] * (S === 'Left' ? 1 : -1), TOE_TIP[1] + 0.02, TOE_TIP[2]);
    add(capsule(up.clone().add(new THREE.Vector3(0, 0.05, 0)), leg, 0.075 * W), kit.secondary, S + 'UpLeg');
    add(capsule(leg, foot, 0.055 * W), kit.secondary, S + 'Leg');
    const heel = new THREE.Vector3(foot.x, 0.065, foot.z - 0.07);
    add(boxAlong(heel, new THREE.Vector3(toe.x, 0.065, toe.z), 0.095, 0.13, 0.02), SHOE, S + 'Foot');
    add(boxAlong(new THREE.Vector3(toe.x, 0.035, toe.z - 0.01), tip, 0.09, 0.07, 0.0), SHOE, S + 'ToeBase');
  }
  // 공격 방식 표시 (실루엣으로 구별된다)
  const style = hero && hero.atkStyle;
  if (style === 'sword') {
    const g = boxAlong(new THREE.Vector3(0.16, 1.48, -0.13), new THREE.Vector3(-0.17, 1.02, -0.15), 0.05, 0.06);
    add(g, SHEATH, 'Spine01');
  } else if (style === 'heavy') {
    for (const S of ['Left', 'Right']) add(sphere(P(S + 'Arm').clone().add(new THREE.Vector3(0, 0.03, 0)), 0.085 * W, 8, 4, Math.PI / 2), '#8A8F9A', S + 'Shoulder');
  } else if (style === 'magic') {
    const g = new THREE.ConeGeometry(0.12, 0.26, 8, 1);
    g.translate(hc.x, hc.y + 0.2, hc.z - 0.01);
    add(g, kit.secondary, 'Head');
  } else if (style === 'kick') {
    const g = new THREE.CylinderGeometry(0.121, 0.121, 0.035, 10, 1, true);
    g.translate(hc.x, hc.y + 0.035, hc.z);
    add(g, '#D7262E', 'Head');
  }
  // 이름 첫 글자 판: 가슴 앞과 등
  const plateUv = [PLATE_U0, 0, PLATE_U1];
  const front = new THREE.PlaneGeometry(0.2, 0.2);
  front.translate(0, 1.33, 0.015 + depth / 2 + 0.004);
  add(front, '#ffffff', 'Spine01', plateUv);
  const back = new THREE.PlaneGeometry(0.22, 0.22);
  back.rotateY(Math.PI);
  back.translate(0, 1.34, 0.015 - depth / 2 - 0.004);
  add(back, '#ffffff', 'Spine01', plateUv);

  const merged = BufferGeometryUtils.mergeGeometries(parts, false);
  for (const g of parts) g.dispose();
  merged.computeBoundingSphere();

  // 밉맵을 만들지 않는다: 작은 밉은 흰 칸과 글자 판이 섞여, 비스듬히 보이는 면(발등 · 팔)이 누렇게 물든다
  const tex = canvasTexture(TEX_W, TEX_H, drawSheet(plateLetter(hero), kit), { flipY: true, mips: false });
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, map: tex, metalness: 0, roughness: 0.85 });
  const skinned = new THREE.SkinnedMesh(merged, mat);
  skinned.name = 'placeholder_body';
  skinned.frustumCulled = false;

  const scene = new THREE.Group();
  scene.name = 'placeholder';
  scene.add(root);
  scene.add(skinned);
  scene.updateMatrixWorld(true);
  skinned.bind(new THREE.Skeleton(list));

  const bones = new Map();
  for (const [k, n] of Object.entries(PH_BONE)) bones.set(k, byName.get(n));
  scene.userData.headTop = HEAD_TOP;
  return { scene, skinned, bones };
}
