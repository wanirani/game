// src/gfx/fx/summonrig.js 로 옮길 파일 — GLB 소환물(거북선 · 대포 · 군마)의 색과 움직임.
// 노드 이름은 tools/pipeline/ready/stage2b/summons_src/build_*.py 가 정한다. 돌림은 라디안, 축은 게임 축(x 왼쪽 · y 위 · z 앞).
// 쓰는 법: const rig = rigSummon(id, tpl.clone(true), { glow, team, coat });  → rig.mats 를 v.mats 에, 매 프레임 rig.tick(dt, stage, st, speed)

import * as THREE from '../three.js';

const D = Math.PI / 180, TAU = Math.PI * 2;
const GLOW_K = 2.2;

/** 말 털색: 흰 회색 바탕(coat)에 곱한다. 기술 id → 색 */
export const HORSE_COAT = Object.freeze({ gaemamusa_sally: '#6A5648', thousand_li_ride: '#A8402A', alps_crossing: '#FFFFFF', bucephalus: '#3A3532' });
/** 걸음: [위상(바퀴), 허벅지 흔들기 °, 접기 °] */
const LEGS = Object.freeze({ bl: [0, 36, 48], br: [0.12, 36, 48], fl: [0.45, 38, 72], fr: [0.57, 38, 72] });
const STRIDE = 5.4;                                 // 한 걸음 바퀴에 나아가는 거리 (m). 12 m/s 면 초당 2.2 바퀴

/** summonPose('act') 의 값을 소환물마다 바꾼다: 말은 탄 사람 밑에서 튀어 나가면 안 되고, 대포는 뒤로 밀려야 한다 (기본 lunge 1.4 m · pulse 0.15) */
export const SUMMON_ACT = Object.freeze({
  war_horse: { lunge: 0, pulse: 0, ahead: 0.15 },   // ahead = 늘 이만큼 앞에 (서서 타는 발이 안장 가운데에 온다)
  grand_cannon: { lunge: 0, pulse: 0.04, hold: 0.85 },   // hold = 쏜 뒤 퇴장을 미루는 초 (반동이 끝날 때까지)
  turtle_ship: { lunge: 1.4, pulse: 0.08 },
});
const WHEEL_MAX = 11;                               // 1초 라디안. 바퀴살 12개라 60 Hz 에서 이보다 빠르면 멈춘 듯 보이거나 거꾸로 돈다

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const span = (t, a, b) => clamp((t - a) / (b - a));
const out3 = (x) => 1 - (1 - x) ** 3;
const smooth = (x) => x * x * (3 - 2 * x);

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
  n.root.rotation.x = k * 3.5 * Math.cos(f - TAU * 0.30) * D;
  n.root.position.y = k * (0.045 + 0.04 * (1 + Math.cos(f - TAU * 0.97)));          // u≈0 에서 네 발이 다 뜬다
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

/** clone 하나를 이 소환물만의 재질로 바꾸고 움직일 노드를 찾는다. { root, mats, nodes, tick, glow(k) } */
export function rigSummon(id, clone, { glow = '#FF6A1F', team = '#C8102E', coat = '#FFFFFF' } = {}) {
  const own = new Map(), nodes = { rest: {} };
  clone.traverse((o) => {
    if (o.name && !nodes[o.name]) { nodes[o.name] = o; nodes.rest[o.name] = o.position.clone(); }
    if (!o.isMesh) return;
    let m = own.get(o.material);
    if (!m) {
      const nm = o.material.name;
      if (nm === 'glow') m = new THREE.MeshBasicMaterial({ name: nm, color: new THREE.Color(glow).multiplyScalar(GLOW_K), toneMapped: false });
      else if (nm === 'foam') m = new THREE.MeshBasicMaterial({ name: nm, color: '#BFE6F5', transparent: true, opacity: 0.45, depthWrite: false, vertexColors: true });   // 꼭짓점 투명도: 선체 쪽 1 → 바깥 0 (잔디로 스며든다)
      else {
        m = o.material.clone();
        if (nm === 'team') m.color.set(team);
        if (nm === 'coat') m.color.set(coat);
      }
      own.set(o.material, m);
    }
    o.material = m;
  });
  const lit = [...own.values()].find((m) => m.name === 'glow') || null, base = lit ? lit.color.clone() : null;
  let u = 0, time = 0, wheel = 0;
  const rig = {
    root: clone, mats: [...own.values()], nodes,
    glow(k) { if (lit) lit.color.copy(base).multiplyScalar(k); },
    /** stage 'appear'|'act'|'fire'|'leave', st = 단계 안의 초, speed = 개체가 바닥을 가는 빠르기 m/s */
    tick(dt, stage, st, speed = 0) {
      time += dt;
      if (id === 'war_horse') { u += dt * clamp(speed / STRIDE, 0.9, 2.6); gallop(nodes, u % 1, clamp(speed / 9, 0.25, 1)); }
      else if (id === 'turtle_ship') {
        u += dt * (stage === 'act' ? 2.4 : 1.2); row(nodes, u % 2, time); roar(nodes, stage === 'act' ? st : -1, u);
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
