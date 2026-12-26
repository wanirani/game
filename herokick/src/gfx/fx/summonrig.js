// src/gfx/fx/summonrig.js — GLB 소환물(거북선 · 대포 · 군마)의 색과 움직임. 담당 gfx-fx. summons.js · ents.js 가 읽는다.
//# allFunctionsCalledOnLoad
// 노드 이름은 tools/pipeline/ready/stage2b/summons_src/build_*.py 가 정한다. 돌림은 라디안, 축은 게임 축(x 왼쪽 · y 위 · z 앞).
// 쓰는 법: const rig = rigSummon(id, tpl.clone(true), { glow, team, coat });  → rig.mats 를 v.mats 에, 매 프레임 rig.tick(dt, stage, st, speed).
// 사람이 탄 말은 시간이 아니라 탄 선수의 상태 시계로 걷는다: rig.gait(u) (ride.js 의 rideGait — 탄 몸과 어긋나지 않게).

import * as THREE from '../three.js';
import { RIDE, rideBody, ridePump } from '../ride.js';
import { whiteMap } from './walls.js';

const D = Math.PI / 180, TAU = Math.PI * 2;
const GLOW_K = 2.2;

/** 말 털색: 흰 회색 바탕(coat)에 곱한다. 기술 id → 색 */
export const HORSE_COAT = Object.freeze({ gaemamusa_sally: '#6A5648', thousand_li_ride: '#A8402A', alps_crossing: '#FFFFFF', bucephalus: '#3A3532', queens_chariot: '#B4713C', victory_in_thebes: '#EADFC9' });
/** 걸음: [위상(바퀴), 허벅지 흔들기 °, 접기 °] */
const LEGS = Object.freeze({ bl: [0, 36, 48], br: [0.12, 36, 48], fl: [0.45, 38, 72], fr: [0.57, 38, 72] });
const STRIDE = RIDE.stride;                         // 한 걸음 바퀴에 나아가는 거리 (m). 12 m/s 면 초당 2.2 바퀴

/** summonPose('act') 의 값을 소환물마다 바꾼다: 말은 탄 사람 밑에서 튀어 나가면 안 되고, 대포는 뒤로 밀려야 한다 (기본 lunge 1.4 m · pulse 0.15) */
export const SUMMON_ACT = Object.freeze({
  war_horse: { lunge: 0, pulse: 0, ahead: RIDE.ahead },   // ahead = 늘 이만큼 앞에 (안장이 탄 선수의 자리에 온다)
  grand_cannon: { lunge: 0, pulse: 0.04, hold: 0.85 },   // hold = 쏜 뒤 퇴장을 미루는 초 (반동이 끝날 때까지)
  // 배는 튀어 나가지 않는다: sim 은 배(길이 4 m)의 앞머리와 공이 함께 간다고 보는데 그림의 배는 7 m 라, 앞으로 밀면 용머리가 자기가
  // 나르는 공을 앞질렀다. 배는 ents.js 가 SHIP_BACK 만큼 물려 놓고(공이 늘 용의 입 앞에), 돌격의 힘은 이물을 드는 몸짓(surge)이 낸다
  turtle_ship: { lunge: 0, pulse: 0.08 },
});
const WHEEL_MAX = 11;                               // 1초 라디안. 바퀴살 12개라 60 Hz 에서 이보다 빠르면 멈춘 듯 보이거나 거꾸로 돈다

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const span = (t, a, b) => clamp((t - a) / (b - a));
const out3 = (x) => 1 - (1 - x) ** 3;
const smooth = (x) => x * x * (3 - 2 * x);

const _body = { y: 0, p: 0 };

/** 전력 질주. u = 걸음 바퀴, k = 세기 0..1 (0 = 서 있기) */
export function gallop(n, u, k = 1) {
  const f = TAU * u;
  for (const id in LEGS) {
    const [ph, A, K] = LEGS[id], t = f + TAU * ph;
    n['leg_' + id].rotation.x = k * (A * Math.cos(t) - 3) * D;                      // + = 발굽이 뒤로
    n['shin_' + id].rotation.x = k * (K * Math.max(0, Math.sin(t)) + 4) * D;
  }
  n.head.rotation.x = k * (4 + 8 * Math.cos(f - TAU * 0.42)) * D;
  n.tail.rotation.x = k * (34 + 10 * Math.sin(f)) * D;
  n.tail.rotation.y = k * 6 * Math.sin(f) * D;
  rideBody(u, k, _body);                                                            // u≈0 에서 네 발이 다 뜬다. 탄 사람도 같은 값을 쓴다
  n.root.rotation.x = _body.p;
  n.root.position.y = _body.y;
}

/** 전차의 두 필 [전차 안의 자리 이름, 노드 앞머리]. 크기 = 끌채와 바퀴에 맞춘 배율, z = 끌채 끝에서 앞으로 */
const PAIR = Object.freeze([['horse_a', 'ha_'], ['horse_b', 'hb_']]), PAIR_SIZE = 0.84, PAIR_Z = 0.1;
/** 전차 원본(car)의 말 자리에 군마 원본(horse)을 두 필 매어 둔다: 엮기(skinTemplate) 전에 한 번. 재질과 그림은 군마의 것을 나눠 쓴다 */
export function harness(car, horse) {
  for (const [at, pre] of PAIR) {
    const slot = car.getObjectByName(at);
    if (!slot) continue;
    const h = horse.clone(true);
    h.traverse((o) => { if (o.name) o.name = pre + o.name; });
    h.scale.setScalar(PAIR_SIZE); h.position.z = PAIR_Z;
    slot.clear(); slot.position.y = 0; slot.add(h);
  }
}
/** 매인 말 한 필의 노드들 (gallop 이 읽는 이름으로). 없으면 null: 군마를 받지 못한 전차 */
function pairNodes(nodes, pre) {
  if (!nodes[pre + 'root']) return null;
  const n = {};
  for (const k of ['root', 'head', 'tail', ...Object.keys(LEGS).flatMap((id) => ['leg_' + id, 'shin_' + id])]) n[k] = nodes[pre + k];
  return n;
}

let reinGeo = null;
/** 고삐: 재갈에서 손까지 가는 줄 둘. 부르면 이번 걸음의 자리에 놓는다 (null = 감춘다). 말에 탄 사람이 있을 때만 보인다 */
function makeReins(n, own, oneHand) {
  const mat = new THREE.MeshLambertMaterial({ name: 'rein', map: whiteMap(), color: '#4A2C18', transparent: true });      // 흰 점 = 공의 줄무늬 껍질과 같은 셰이더
  own.set(mat, mat);
  const geo = reinGeo || (reinGeo = new THREE.CylinderGeometry(0.016, 0.016, 1, 5).translate(0, 0.5, 0).rotateX(Math.PI / 2));     // z 로 1 m. 말마다 새로 짓지 않는다: 막 뒤에서 한 번 올린 것을 나눠 쓴다
  const B = RIDE.bit, H = n.rest.head, R = RIDE.rein;
  const lines = [1, -1].map((s) => { const m = new THREE.Mesh(geo, mat); m.visible = false; m.userData.s = s; n.root.add(m); return m; });
  return (u) => {
    for (const m of lines) {
      m.visible = u != null;
      if (u == null) continue;
      const s = m.userData.s, a = n.head.rotation.x, c = Math.cos(a), q = Math.sin(a), dy = B.y - H.y, dz = B.z - H.z;
      m.position.set((oneHand ? 1 : s) * R.x, R.y, R.z + ridePump(u));
      _v.set(s * B.x, H.y + dy * c - dz * q, H.z + dy * q + dz * c).sub(m.position);
      const L = _v.length();
      m.scale.set(1, 1, L);
      m.quaternion.setFromUnitVectors(_z, _v.multiplyScalar(1 / L));
    }
  };
}
const _v = new THREE.Vector3(), _z = new THREE.Vector3(0, 0, 1), _white = new THREE.Color('#FFFFFF');
let blank = null;
/** 흰 그림 하나: 그림이 없는 재질도 몸과 같은 셰이더를 쓰게 한다 (프로그램 수를 늘리지 않는다) */
function plain() {
  if (!blank) { blank = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); blank.colorSpace = THREE.SRGBColorSpace; blank.needsUpdate = true; }
  return blank;
}

/** 노 젓기. u = 젓기 바퀴, time = 초(깃발) */
export function row(n, u, time, k = 1) {
  const f = TAU * u;
  for (const [s, sg] of [['l', 1], ['r', -1]]) {
    n['oars_' + s].rotation.z = sg * (8 - 9 * Math.cos(f)) * k * D;                 // 물 밖으로 들기 · 담그기
    for (let i = 1; i <= 5; i++) n[`oar_${s}${i}`].rotation.y = sg * 24 * Math.sin(f - 0.12 * (i - 3)) * k * D;   // 앞뒤로 젓기
  }
  n.rock.rotation.x = 2.2 * Math.sin(f) * D;
  n.rock.rotation.z = 1.6 * Math.sin(f * 0.5) * D;
  n.flag.rotation.y = 14 * Math.sin(time * 14) * D;
  const w = 1 + 0.05 * Math.sin(time * 11);
  n.wake.scale.set(w, 1, w);
}

/** 돌격하는 배: 이물이 번쩍 들렸다가(0.12 초) 물결을 치며 내려온다. t = act 뒤 초 */
export function surge(n, t) {
  if (t < 0) return;
  n.rock.rotation.x -= 7.5 * out3(span(t, 0, 0.12)) * (1 - smooth(span(t, 0.3, 0.9))) * D;    // − = 이물이 위로
}

/** 용머리: 돌격하는 순간 뒤로 젖혔다가 앞으로 내지른다. t = act 뒤 초 */
export function roar(n, t, u) {
  const a = t < 0 ? 0 : -18 * out3(span(t, 0, 0.10)) * (1 - span(t, 0.10, 0.18)) + 12 * out3(span(t, 0.10, 0.20)) * (1 - smooth(span(t, 0.30, 0.55)));
  n.head.rotation.x = (a - 5 * Math.sin(TAU * u) * (t >= 0 && t < 0.55 ? 0 : 1)) * D;   // + = 고개가 앞 아래로
}

/** 대포 반동. t = 쏜 뒤 초 (0.85 초에 제자리) */
export function recoil(n, t) {
  const b = t < 0 ? 0 : out3(span(t, 0, 0.06)) * (1 - smooth(span(t, 0.10, 0.42)));  // 포신이 먼저 밀린다
  const c = t < 0 ? 0 : out3(span(t, 0.02, 0.16)) * (1 - smooth(span(t, 0.30, 0.85)));// 포가가 뒤로 밀렸다 돌아온다
  const hop = t < 0 ? 0 : Math.sin(Math.PI * span(t, 0.02, 0.26)), p = 7 * hop * D, back = 0.55 * c;
  n.barrel.position.set(n.rest.barrel.x, n.rest.barrel.y - 0.06 * b, n.rest.barrel.z - 0.42 * b);
  n.root.rotation.x = -p;                                                            // 다리 끝(z = -1.75)을 딛고 앞이 들린다
  n.root.position.set(0, 1.75 * Math.sin(p) + 0.03 * hop, -back + 1.75 * (Math.cos(p) - 1));
  n.wheel_l.rotation.x = n.wheel_r.rotation.x = -back / 0.75;
}

/** 대포가 굴러갈 때. a = 바퀴가 돈 각, k = 덜컹거림 0..1 */
export function roll(n, a, time, k = 1) {
  n.barrel.position.copy(n.rest.barrel);
  n.wheel_l.rotation.x = n.wheel_r.rotation.x = a;
  n.root.rotation.x = 0.9 * k * Math.sin(time * 23) * D;
  n.root.position.set(0, 0.035 * k * Math.abs(Math.sin(time * 17)), 0);
}

/** 해를 등지고 서면 새까맣게 보이므로 제 그림의 색으로 조금 밝힌다 (세기). 연출표를 따르는 열한 가지가 같은 셰이더를 쓴다 */
const FILL = Object.freeze({ oar_sword: 0.18, dragon_blade: 1.15, sword_in_stone: 0.4, legion_eagle: 0.42, gordian_knot: 0.12, ramesses_colossus: 0.12, great_wall: 0.38, great_pyramid: 0.2, trojan_horse: 0.2, war_chariot: 0.22, ornithopter: 0.2 });

/** clone 하나를 이 소환물만의 재질로 바꾸고 움직일 노드를 찾는다. { root, mats, nodes, tick, glow(k) } */
export function rigSummon(id, clone, { glow = '#FF6A1F', team = '#C8102E', coat = '#FFFFFF', oneHand = false } = {}) {
  const own = new Map(), nodes = { rest: {} };
  clone.traverse((o) => {
    if (o.name && !nodes[o.name]) { nodes[o.name] = o; nodes.rest[o.name] = o.position.clone(); }
    if (!o.isMesh) return;
    let m = own.get(o.material);
    if (!m) {
      const nm = o.material.name;
      if (nm === 'glow') m = new THREE.MeshBasicMaterial({ name: nm, color: new THREE.Color(glow).multiplyScalar(GLOW_K), toneMapped: false, vertexColors: !!o.geometry.attributes.color });      // 꼭짓점 색은 희다(summonskin.js): 물보라와 셰이더 하나를 나눠 쓴다
      else if (nm === 'foam') m = new THREE.MeshBasicMaterial({ name: nm, color: '#BFE6F5', transparent: true, opacity: 0.45, depthWrite: false, vertexColors: true, toneMapped: false });   // 꼭짓점 투명도: 선체 쪽 1 → 바깥 0 (잔디로 스며든다)
      else if (nm === 'spirit') {                    // 빛으로 된 말: 명암이 읽히게 빛을 받고, 스스로도 빛난다
        const c = new THREE.Color(glow);
        m = new THREE.MeshStandardMaterial({ name: nm, color: c.clone().lerp(_white, 0.35), emissive: c, emissiveIntensity: 0.55, roughness: 0.6, metalness: 0, map: plain(), emissiveMap: plain(), vertexColors: !!o.geometry.attributes.color, transparent: true, opacity: 0.86 });
      } else {
        m = o.material.clone();
        if (nm === 'team') m.color.set(team);
        if (nm === 'coat') m.color.set(coat);
        if (m.map && m.emissive) {                   // 밝히지 않는 것도 같은 칸을 채운다(검은 빛 = 그대로): 밝히는 것과 셰이더 하나를 나눠 쓴다
          m.emissiveMap = m.map;
          if (FILL[id]) { m.emissive.set('#FFF1D8'); m.emissiveIntensity = FILL[id]; }
        }
        m.vertexColors = !!o.geometry.attributes.color;      // 엮은 조각은 모두 꼭짓점 색을 가졌다 (없던 것은 흰색)
        if (o.geometry.userData.both) m.side = THREE.FrontSide;
      }
      // 처음부터 '비치는 재질' 줄에 둔다 (그대로 불투명하게 그려진다): 비칠 때 · 사라질 때 바꾸면 경기 도중에 셰이더를 새로 짠다
      if (!m.transparent) { m.transparent = true; m.depthWrite = true; }
      own.set(o.material, m);
    }
    o.material = m;
  });
  if (id === 'war_chariot') nodes.pair = PAIR.map(([, pre]) => pairNodes(nodes, pre)).filter(Boolean);
  const reins = id === 'war_horse' ? makeReins(nodes, own, oneHand) : null;
  const lit = [...own.values()].find((m) => m.name === 'glow') || null, base = lit ? lit.color.clone() : null;
  let u = 0, time = 0, wheel = 0, ridden = false;
  const rig = {
    root: clone, mats: [...own.values()], nodes,
    glow(k) { if (lit) lit.color.copy(base).multiplyScalar(k); },
    /** 탄 말의 걸음: u = 걸음 바퀴 (ride.js). 한 번이라도 부르면 tick 은 걸음을 건드리지 않는다 */
    gait(v, held = false) { ridden = true; u = v; gallop(nodes, ((v % 1) + 1) % 1, 1); if (reins) reins(held ? v : null); },   // held = 탄 사람이 고삐를 쥐었다
    /** stage 'appear'|'act'|'fire'|'leave', st = 단계 안의 초, speed = 개체가 바닥을 가는 빠르기 m/s */
    tick(dt, stage, st, speed = 0) {
      time += dt;
      if (id === 'war_horse') { if (ridden) return; u += dt * clamp(speed / STRIDE, 0.9, 2.6); gallop(nodes, u % 1, clamp(speed / 9, 0.25, 1)); }
      else if (id === 'turtle_ship') {
        u += dt * (stage === 'act' ? 2.4 : 1.2); row(nodes, u % 2, time); surge(nodes, stage === 'act' ? st : -1); roar(nodes, stage === 'act' ? st : -1, u);
        rig.glow(stage === 'act' ? 1 + 0.8 * Math.exp(-st * 6) + 0.15 * Math.sin(time * 40) : 0.75 + 0.15 * Math.sin(time * 9));
      } else if (id === 'grand_cannon') {
        const shot = stage === 'fire' || stage === 'act';
        if (speed > 1) { wheel = (wheel + dt * Math.min(speed / 0.75, WHEEL_MAX)) % TAU; roll(nodes, wheel, time); }
        else recoil(nodes, shot ? st : -1);
        rig.glow(stage === 'appear' ? 0.25 + 0.75 * clamp(st / 0.45) : shot ? 0.35 + 2.2 * Math.exp(-st * 9) : 0.35);
      }
    },
  };
  return rig;
}
