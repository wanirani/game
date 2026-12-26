// src/gfx/fx/summonstage.js — 소환물마다의 연출: 어디서 어떻게 나타나고, 무엇을 하고, 어떻게 떠나는가. 담당 gfx-fx. ents.js 가 부른다.
//# allFunctionsCalledOnLoad
// 자리는 모두 '부른 영웅의 자리' 기준 m: x 왼쪽 · y 위 · z 앞. 궁극기의 개체는 영웅 3.5 m 뒤에 서므로(20.6절) ents.js 가 그만큼 앞으로 옮겨 준다.
// 시계 c 는 시간이 아니라 상태에서 온다 (히트스톱 · 슬로 · 다시보기에서 영웅과 함께 멈추고 함께 간다):
//   u 준비의 몫 0…1 · s 준비 초 · h 찬 뒤 초 (−1 = 아직) · q 쓸고 가는 개체가 달린 초 · d 그 거리 m · out 물러나는 몫 0…1 · time 초 · dt · speed m/s
// 놓기 o = { x, y, z, yaw, pitch, roll, s 배율, a 진하기, glow 빛, shade [좌우, 앞뒤] 바닥 그늘 반지름, tip 꼬리를 그릴 자리(긴 축 위 m), plough 땅을 스치는 자리(z) · side(x), ray 곧게 선 빛기둥 [아래 y, 위 y, 폭, 세기] }
// 바닥이 받는 힘은 cue(이름, x, y, z, 세기)로 한 번만 부른다 (emitCue 가 먼지 · 금 · 흔들림을 낸다).

import { puff, star, sparks, brush, scatter, rnd } from './elements.js';
import { groundRing } from './shock.js';
import { SHAPE } from './particles.js';
import { gallop } from './summonrig.js';

const D = Math.PI / 180, TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const span = (t, a, b) => clamp((t - a) / (b - a));
const mix = (a, b, k) => a + (b - a) * k;
const smooth = (x) => { const v = clamp(x); return v * v * (3 - 2 * v); };
const out3 = (x) => 1 - (1 - clamp(x)) ** 3;
const in2 = (x) => clamp(x) ** 2;
/** 떨어져 닿은 뒤의 작은 되튐: 0 에서 솟았다 0 으로 */
const bounce = (x, h) => (x <= 0 || x >= 1 ? 0 : h * 4 * x * (1 - x));

/** 긴 물건(모델의 +Y 가 긴 축): 축 위 along m (배율을 곱한 뒤) 되는 곳이 (x, y, z) 에 오게 놓는다. 돌림 차례는 YXZ */
function hang(o, x, y, z, along) {
  const cy = Math.cos(o.yaw), sy = Math.sin(o.yaw), cp = Math.cos(o.pitch), sp = Math.sin(o.pitch), cr = Math.cos(o.roll), sr = Math.sin(o.roll);
  const ax = -sr, ay = cr * cp, az = cr * sp;
  o.x = x - (ax * cy + az * sy) * along; o.y = y - ay * along; o.z = z - (-ax * sy + az * cy) * along;
}

/** 말 한 필의 걸음 (군마를 받지 못한 전차의 말). f = 걸음 위상 rad, p = 노드 이름 앞머리 */
function trot(n, p, f, k) {
  const L = [['bl', 0, 34], ['br', 0.12, 34], ['fl', 0.45, 38], ['fr', 0.57, 38]];
  for (const [id, ph, A] of L) n[p + '_' + id].rotation.x = k * A * Math.cos(f + TAU * ph) * D;
}

/** 전차: 바퀴 · 말 · 덜컹거림. roll = 바퀴가 돈 각 */
function drive(n, c, k = 1) {
  n.wheel_l.rotation.x = n.wheel_r.rotation.x = c.run / 0.57;
  const f = TAU * c.run / 4.6;
  n.pole.rotation.x = k * 0.7 * Math.sin(c.run * 5.1) * D;
  if (n.pair && n.pair.length) { n.pair.forEach((h, i) => gallop(h, (((f / TAU + i * 0.14) % 1) + 1) % 1, k)); return; }      // 그려진 군마 두 필: 말 탄 필살기와 같은 걸음
  trot(n, 'ha', f, k); trot(n, 'hb', f + 0.9, k);
  for (const [h, a] of [['horse_a', f], ['horse_b', f + 0.9]]) {
    n[h].position.y = n.rest[h].y + k * (0.05 + 0.07 * Math.cos(a - TAU * 0.1));
    n[h].rotation.x = k * 4 * Math.cos(a - TAU * 0.3) * D;
  }
}

/** 날틀의 날개: 어깨(wing) · 끝(wing2)이 반 박자 늦게 따라온다. lift + = 위로 */
function flap(n, f, amp, lift = 0) {
  const a = (lift + amp * Math.sin(f)) * D, b = (0.35 * lift + 0.85 * amp * Math.sin(f - 1.05)) * D;
  n.wing_l.rotation.z = a; n.wing_r.rotation.z = -a;
  n.wing_l2.rotation.z = b; n.wing_r2.rotation.z = -b;
  n.wing_l.rotation.x = n.wing_r.rotation.x = -0.16 * Math.cos(f);
}

/** 독수리 날개: 쉬는 자세는 치켜든 모양이라 −50° 가 수평 */
function beat(n, f, k, level = 1) {
  const a = (-50 * level + 38 * k * Math.sin(f)) * D;
  n.wing_l.rotation.z = a; n.wing_r.rotation.z = -a;
  n.wing_l.rotation.y = 0.2 * k * Math.cos(f); n.wing_r.rotation.y = -0.2 * k * Math.cos(f);
}

/** 깃발 천: 세 마디가 차례로 흔들린다 */
function sway(n, time, k) {
  n.banner1.rotation.x = k * 9 * Math.sin(time * 4.1) * D;
  n.banner2.rotation.x = k * 12 * Math.sin(time * 4.1 - 0.9) * D;
  n.banner3.rotation.x = k * 15 * Math.sin(time * 4.1 - 1.8) * D;
}

/** 목검이 땅을 때린 자리: 날 길이를 따라 땅이 갈라지고 흙이 튄다 */
function gashes(cue, x, z) { for (let i = 0; i < 4; i++) cue('gash' + i, x, 0, z + 1.6 + i * 1.7, 0.8 + 0.15 * i); cue('slam', x, 0, z + 6.4, 1.1); }

const HIDE = (node) => { if (node) node.scale.setScalar(1e-4); };
const SHOW = (node) => { if (node) node.scale.setScalar(1); };

export const STAGE = Object.freeze({
  /** 거대한 목검: 물결이 일듯 땅에서 비스듬히 솟아 하늘로 젖혀졌다가, 차는 순간 내리찍히고 땅을 가르며 나아간다 */
  oar_sword: {
    back: 3.5, spot: [2.7, 1.5], solid: [[-0.3, 0.2, -0.55, 0.3, 9, 0.55]],
    prop(n, c, o, cue) {
      const r = out3(span(c.u, 0.02, 0.36)), w = smooth(span(c.u, 0.46, 0.88)), k = in2(span(c.u, 0.9, 1));       // k = 내리찍기: 차는 순간 땅에 닿는다
      o.s = 0.8; o.roll = mix(mix(52, 7, w), 0, k) * D; o.pitch = mix(mix(-4, -30, w), 90, k) * D;
      hang(o, mix(mix(2.7, 1.5, w), 1.05, k), mix(mix(0.25, 1.05, w), 0.5, k), mix(1.5, 0.3, w), 7.4 * (1 - r) + 0.05);
      o.shade = [0.9, 0.5]; o.tip = 7.1;
      if (c.u > 0.03) cue('burst', 2.7, 0, 1.5, 1);
      if (c.u > 0.12) cue('burst', 2.0, 0, 1.5, 0.7);
      if (k >= 1) gashes(cue, 1.05, 0.3);
    },
    sweep(n, c, o, cue) {
      const z = Math.max(0.3, c.d - 7.1), x = mix(1.05, 0.6, smooth(span(c.q, 0.1, 0.5)));      // 공의 왼쪽 뒤를 따라간다 (공의 길을 덮지 않게)
      o.s = 0.8; o.pitch = 90 * D; o.roll = 0.04 * Math.sin(c.q * 40);
      hang(o, x, 0.5 + 0.05 * Math.sin(c.q * 34), z, 0);
      o.shade = [0.5, 3.4]; o.tip = 7.1; o.a = 1 - in2(c.out);
      gashes(cue, 1.05, 0.3);
      if (c.d > 0.5) o.plough = z + 6.6;
      o.side = x;
    },
  },

  /** 푸른 용 언월도: 용이 감기듯 돌며 땅에서 솟고, 영웅 뒤에서 크게 풍차를 돌다가, 공을 뒤쫓아 팽이처럼 돌며 날아간다 */
  dragon_blade: {
    back: 3.5, spot: [2.5, 3.6], solid: [[-0.2, 0, -0.35, 0.2, 5.4, 0.35], [-0.35, 5.2, -0.9, 0.35, 8, 0.9]],
    prop(n, c, o, cue) {
      const r = out3(span(c.u, 0.02, 0.3)), w = smooth(span(c.u, 0.32, 0.48)), t = span(c.u, 0.32, 1), L = 4.16;
      o.s = 0.52; n.body.rotation.y = (1 - r) * 7 + 1.35 * w;
      o.roll = -2 * TAU * (0.3 * t + 0.7 * t * t);                                                            // 차는 순간 꼭 두 바퀴: 곧게 선 채로 이어 달린다
      hang(o, mix(2.5, 1.2, w), mix(L * (0.5 - 1.06 * (1 - r)), 2.23, w), mix(3.6, 4.4, w), L * 0.5);
      o.shade = [0.6 + 0.9 * w, 0.6]; if (w > 0) o.tip = L * 0.95;
      if (c.u > 0.03) cue('burst', 2.5, 0, 3.6, 1.1);
      if (c.u > 0.34) cue('wind', 1.2, 0, 4.4, 1.2);
      if (c.u > 0.7) cue('wind2', 1.2, 0, 4.4, 1.4);
    },
    sweep(n, c, o) {
      const k = smooth(span(c.q, 0, 0.22)), far = c.d - 3.5, L = 4.16;
      o.s = 0.52; o.yaw = -c.q * 17; o.pitch = mix(8, 84, k) * D;
      hang(o, 1.2 * (1 - k), mix(2.23, 1.5, k), mix(4.4, Math.max(4.4, far + 1.6), k), L * 0.5);
      o.shade = [1.6, 1.6]; o.tip = L * 0.95; o.a = 1 - in2(c.out); o.plough = k >= 1 ? far + 1.6 : null;
    },
  },

  /** 바위에 꽂힌 검: 바위가 땅을 깨고 솟고, 틈에서 빛이 새다가 검이 빛과 함께 뽑혀 나와 공을 뒤쫓는다. 바위는 남았다가 가라앉는다 */
  sword_in_stone: {
    back: 3.5, spot: [2.6, 3.4], hold: 0.8, solid: [[-1.1, 0, -0.95, 1.1, 1.9, 0.95]], chase: [[-0.45, 0, -0.45, 0.45, 3.05, 0.45]],
    prop(n, c, o, cue) {
      const r = out3(span(c.u, 0.03, 0.24)), up = smooth(span(c.u, 0.5, 0.86)), gone = c.h >= 0;
      o.s = 0.72; o.x = 2.6; o.z = 3.4; o.yaw = -0.35;
      o.y = -2.4 * (1 - r) + bounce(span(c.u, 0.24, 0.36), 0.12) - 2.6 * in2(c.out); o.a = 1 - in2(span(c.out, 0.5, 1));
      const shake = c.u > 0.34 && c.u < 0.56 ? 0.03 * Math.sin(c.time * 61) : 0;
      n.rock.rotation.z = shake;
      if (gone) HIDE(n.sword); else SHOW(n.sword);
      n.sword.position.y = n.rest.sword.y + 1.05 * up; n.sword.rotation.y = TAU * up; n.sword.rotation.z = shake * 1.5;
      o.glow = gone ? 1.6 * Math.exp(-c.h * 4) : 0.5 + 1.6 * span(c.u, 0.3, 0.6) + (up > 0 ? 0.5 * Math.sin(c.time * 20) : 0);
      o.shade = [1.25, 1.1];
      if (c.u > 0.05) cue('slam', 2.6, 0, 3.4, 1);
      if (!gone && c.u > 0.4) o.ray = [1.3, 4.2, 0.55 + 0.25 * up, 0.8 * span(c.u, 0.4, 0.6)];      // 검 뒤의 빛기둥: 관중석 앞에서도 검의 모양이 읽힌다
      if (c.u > 0.5) cue('gleam', 2.6, 1.3, 2.7, 0.7);
      if (c.u > 0.86) cue('gleam2', 2.6, 3.1, 3.2, 0.7);
      if (c.out > 0.02) cue('sink', 2.6, 0, 3.4, 0.8);
    },
    sweep(n, c, o) {
      const k = smooth(span(c.q, 0, 0.24)), far = c.d - 3.5;
      HIDE(n.rock); HIDE(n.glow); SHOW(n.sword);
      n.sword.position.set(0, 0, 0); n.sword.rotation.set(0, c.q * 7, 0);       // 원점 = 검 끝
      o.s = mix(0.72, 1.6, k); o.pitch = mix(0, -90, k) * D; o.yaw = 0;
      o.x = mix(2.6, 0, k); o.y = mix(1.86, 1.25, k); o.z = mix(3.4, Math.max(3.4, far + 3.5), k);
      o.shade = [0.4, 2.0]; o.tip = 0.4; o.a = 1 - in2(c.out); o.plough = k >= 1 ? far + 2.5 : null;
    },
  },

  /** 독수리 깃대: 하늘에서 떨어져 쿵 박히고, 독수리가 날개를 펴 깃대를 박차고 날아간다 */
  legion_eagle: {
    back: 3.5, spot: [2.6, 4.2], hold: 0.7, solid: [[-0.5, 1.2, -0.12, 0.5, 2.5, 0.16]], chase: [[-0.85, -0.75, -0.55, 0.85, 0.5, 0.55]],
    prop(n, c, o, cue) {
      const f = in2(span(c.u, 0, 0.17)), hit = c.u >= 0.17, t = Math.max(0, c.s - 0.17 * c.W), q = Math.exp(-t * 7) * Math.sin(t * 38);
      o.s = 0.74; o.x = 2.6; o.z = 4.2; o.y = 8 * (1 - f) - 0.43 - 4 * in2(c.out); o.a = 1 - in2(span(c.out, 0.6, 1)); o.yaw = 2.5; o.roll = hit ? 5 * q * D : 0;
      sway(n, c.time, hit ? 1 : 0.4);
      const open = smooth(span(c.u, 0.36, 0.62)), go = c.h >= 0;
      if (go) HIDE(n.eagle); else SHOW(n.eagle);
      n.eagle.rotation.y = -1.6 * open; beat(n, c.s * 17, open * 0.75, 0.15 + 0.55 * open);
      n.eagle.position.y = n.rest.eagle.y + 0.04 * open * Math.sin(c.s * 17 + 1.6);
      o.shade = [0.45, 0.45];
      if (hit) cue('slam', 2.6, 0, 4.2, 0.9);
      if (!go && hit) o.ray = [0.1, 3.2, 0.8, 0.55 * span(c.u, 0.17, 0.4)];
      if (c.u > 0.6) cue('gleam', 2.6, 2.5, 4.0, 0.6);
      if (c.out > 0.02) cue('sink', 2.6, 0, 4.2, 0.4);
    },
    sweep(n, c, o) {
      const k = smooth(span(c.q, 0, 0.3)), far = c.d - 3.5;
      HIDE(n.standard); SHOW(n.eagle);
      n.eagle.position.set(0, 0, 0); n.eagle.rotation.y = 0;
      beat(n, c.q * 24, mix(0.9, 0.55, k), 0.85);
      o.s = mix(0.74, 2.3, k); o.x = mix(2.6, 0, k) + 0.5 * k * Math.sin(c.q * 11); o.roll = -0.3 * k * Math.cos(c.q * 11); o.y = mix(2.45, 2.1, k); o.z = mix(4.2, Math.max(4.2, far + 2.2), k); o.pitch = mix(-20, 12, k) * D;
      o.shade = [1.6, 0.7]; o.a = 1 - in2(c.out); o.lead = 1.4;
    },
  },

  /** 고르디우스의 매듭: 공이 갈 길에 쿵 떨어져 밧줄이 조여들고, 베이는 순간 둘로 갈라져 넘어진다 */
  gordian_knot: {
    back: 3.5, spot: [0, 6.2], hold: 0.95, blade: true, solid: [[-1.2, 0.1, -0.7, 1.2, 2.2, 0.7]],
    prop(n, c, o, cue) {
      const f = in2(span(c.u, 0, 0.18)), hit = c.u >= 0.18, t = Math.max(0, c.s - 0.18 * c.W);
      o.s = 1.15; o.x = 0; o.z = 6.2; o.y = 8 * (1 - f) + (hit ? bounce(span(t, 0.02, 0.24), 0.18) : 0); o.a = 1 - in2(c.out);
      const cut = Math.max(0, c.h - 0.05), split = c.h >= 0 ? out3(cut / 0.32) : 0, fall = in2(cut / 0.5);
      const pull = c.h < 0 && hit ? 0.03 * span(c.u, 0.3, 1) * Math.sin(c.time * 47) : 0;
      for (const [h, s] of [['half_a', -1], ['half_b', 1]]) {
        const p = n[h], R = n.rest[h];
        p.position.set(R.x + s * (1.15 * split + 0.35 * fall), R.y + 0.55 * split * (1 - fall) - 0.42 * fall, R.z);
        p.rotation.z = -s * (58 * fall + 14 * split) * D; p.rotation.y = s * 24 * split * D;
        p.scale.set(1 + pull, 1 - pull, 1 + pull);
      }
      o.glow = c.h >= 0 ? 0.22 + 1.2 * Math.exp(-c.h * 6) : 0.5 + 0.5 * span(c.u, 0.3, 1) * (1 + 0.4 * Math.sin(c.time * 30));
      o.shade = [1.35, 0.8];
      if (hit) cue('slam', 0, 0, 6.2, 1.1);
      if (cut > 0) cue('cut', 0, 1.3, 6.2, 1);
      if (fall >= 1) { cue('dropA', -1.6, 0, 6.2, 0.6); cue('dropB', 1.6, 0, 6.2, 0.6); }
    },
  },

  /** 람세스의 거상: 모래를 가르며 땅에서 솟아 눈을 뜨고, 눈에서 뻗은 햇살이 공의 뒤를 쓸고 간다 */
  ramesses_colossus: {
    back: 3.5, spot: [4.9, 9.5], hold: 1.0, beam: true, solid: [[-1.2, 0, -2.2, 1.2, 7.6, 2.2]],
    prop(n, c, o, cue) {
      const r = smooth(span(c.u, 0.02, 0.42));
      HIDE(n.foot); if (n.foot) n.foot.visible = false;
      o.s = 0.72; o.x = 4.9; o.z = 9.5; o.yaw = -2.25; o.y = -6.1 * (1 - r) - 6.2 * in2(c.out); o.a = 1 - in2(span(c.out, 0.7, 1));
      o.roll = r > 0 && r < 1 ? 0.35 * Math.sin(c.time * 43) * D : 0;
      o.glow = c.h >= 0 ? 1 + 1.6 * Math.exp(-c.h * 1.6) : 0.12 + 1.3 * smooth(span(c.u, 0.5, 0.72)) + 0.2 * Math.sin(c.time * 9);
      o.shade = [1.6, 2.2];
      if (c.u > 0.03) cue('slam', 4.9, 0, 9.5, 1.5);
      if (c.u > 0.2) cue('burst', 4.4, 0, 8.4, 1.4);
      if (c.u > 0.42) cue('burst2', 4.6, 0, 9.0, 1.5);
      if (c.u > 0.62) cue('gleam', 4.2, 5.2, 8.9, 1.3);
      if (c.out > 0.02) cue('sink', 4.9, 0, 9.5, 1.4);
    },
  },

  /** 만리장성: 골문 가운데에서 바깥으로 칸칸이 솟고, 망루가 서면 봉화가 오른다. 슛이 부딪히면 흔들린다 */
  great_wall: {
    back: 0,
    prop(n, c, o, cue) {
      const order = [2, 1, 3, 0, 4];
      o.x = o.y = o.z = 0; o.s = 1; o.a = 1 - in2(c.out);
      const thud = c.h >= 0 ? Math.exp(-c.h * 6) : 0;
      order.forEach((i, j) => {
        const t = span(c.u, 0.04 + j * 0.15, 0.32 + j * 0.15), p = n['seg_' + i], q = j >= 0 && t > 0;
        p.position.y = -5.4 * (1 - out3(t)) - 4 * in2(c.out) + 0.05 * thud * Math.sin(c.time * 60 + i);
        p.rotation.z = (1 - t) * (i - 2) * 1.4 * D;
        if (q) cue('seg' + i, n.rest['seg_' + i].x, 0, 0.6, 0.55);
      });
      n.earth.scale.y = Math.max(0.001, out3(span(c.u, 0.05, 0.5)) * (1 - c.out));
      n.flag.rotation.y = (18 * Math.sin(c.time * 6.5) - 12) * D;
      o.glow = smooth(span(c.u, 0.85, 1)) * (1.1 + 0.35 * Math.sin(c.time * 13)) + 0.05;
      if (c.u > 0.97) cue('gleam', 2.8, 3.5, 0.5, 0.8);
      if (c.out > 0.02) cue('sink', 0, 0, 0.5, 1.2);
    },
  },

  /** 영원의 피라미드: 네 면이 꽃잎이 닫히듯 서서 골문을 덮고, 금빛 꼭대기가 내려앉는다 */
  great_pyramid: {
    back: 0, spot: [0, 3], ghost: 0.62, hollow: [[3.1, 0, 0.9], [2.4, 0.9, 1.8], [1.6, 1.8, 2.7], [0.85, 2.7, 3.6]],
    prop(n, c, o, cue) {
      o.x = o.y = o.z = 0; o.s = 1; o.a = 1;
      const close = smooth(span(c.u, 0.05, 0.7)), away = in2(c.out), lean = (1 - close) * 96 + 92 * away;
      n.face_0.rotation.x = lean * D; n.face_2.rotation.x = -lean * D; n.face_1.rotation.z = -lean * D; n.face_3.rotation.z = lean * D;
      const cap = in2(span(c.u, 0.6, 0.92));
      n.cap.position.y = n.rest.cap.y + 3.2 * (1 - cap) + 2.2 * away; n.cap.rotation.y = 2.4 * (1 - cap);
      n.cap.scale.setScalar(Math.max(0.001, smooth(span(c.u, 0.45, 0.62)) * (1 - away)));
      n.sand.scale.setScalar(Math.max(0.001, out3(span(c.u, 0, 0.3))));
      o.a = 1 - span(c.out, 0.4, 1);
      o.glow = cap >= 1 ? 1 + 0.35 * Math.sin(c.time * 5) : 0.6;
      if (c.u > 0.02) cue('burst', 0, 0, 3.0, 1);
      if (close >= 1) cue('slam', 0, 0, 3.0, 0.9);
      if (cap >= 1) cue('gleam', 0, 4.1, 0, 1.1);
    },
  },

  /** 트로이 목마: 왼쪽에서 삐걱대며 굴러 들어와 옆모습으로 멈추고, 차는 순간 배의 문이 떨어져 열리며 빛이 쏟아진다 */
  trojan_horse: {
    back: 3.5, spot: [10.5, 5.0], solid: [[-0.85, 1.2, -1.6, 0.85, 3.0, 1.5], [-0.45, 2.6, 0.9, 0.45, 4.2, 2.3]],
    prop(n, c, o, cue) {
      const r = 1 - (1 - span(c.u, 0, 0.74)) ** 2.2, x = mix(10.5, 3.3, r), z = 5.0, go = c.h >= 0 ? c.h : -1;
      o.s = 0.95; o.x = x; o.z = z; o.yaw = -1.45; o.a = span(c.u, 0, 0.08) * (1 - in2(c.out)); o.y = -0.4 * in2(c.out);
      const v = 1 - span(c.u, 0.45, 0.74), stop = span(c.u, 0.74, 1);
      o.pitch = (stop > 0 && stop < 1 ? 2.6 * Math.sin(stop * Math.PI) * (1 - stop) : 0) * D; o.roll = v * 0.8 * Math.sin(x * 3.1) * D;
      for (const w of ['fl', 'fr', 'bl', 'br']) n['wheel_' + w].rotation.x = -x / 0.42;
      const open = go < 0 ? 0.04 * span(c.u, 0.8, 1) : in2(go / 0.16) + (go > 0.16 ? -0.16 * bounce(span(go, 0.16, 0.42), 1) : 0);
      n.hatch_l.rotation.z = -112 * open * D; n.hatch_r.rotation.z = 112 * open * D;
      o.glow = go < 0 ? 0.25 + 0.5 * span(c.u, 0.7, 1) : 1.1 + 1.5 * Math.exp(-go * 4);
      o.shade = [1.15, 2.2];
      if (c.u > 0.04) cue('burst', 9.6, 0, 5, 0.8);
      if (c.u > 0.74) cue('stop', x - 1.6, 0, z, 0.8);
      if (go > 0.14) { cue('gleam', x, 2.2, z - 1.0, 1.3); cue('doorL', x, 0, z - 1.5, 0.6); }
    },
  },

  /** 여왕의 전차 (들이받기) · 테베의 전차 (타기): 군마 두 필이 끌고 뒤에서 달려와 함께 달리고, 끝나면 앞으로 달려 나가며 사라진다 */
  war_chariot: {
    back: 0, spot: [0, -7.5], runs: true, solid: null,
    prop(n, c, o) {
      const r = span(c.u, 0, 1), z = -7.5 * (1 - r) ** 1.4;
      o.s = 1; o.x = 0.55; o.z = z - 0.4; o.a = span(c.u, 0, 0.18); drive(n, c); o.shade = [1.1, 1.9];
      o.pitch = -2 * smooth(span(c.u, 0.9, 1)) * D;
    },
    mount(n, c, o) {
      const r = span(c.u, 0, 0.86);
      o.s = 1; o.z = -8 * (1 - r) ** 1.25; o.a = span(c.u, 0, 0.18); drive(n, c); o.shade = [1.1, 1.9];
    },
    run(n, c, o) { o.s = 1; o.a = 1 - smooth(span(c.out, 0.3, 1)); drive(n, c); o.shade = [1.1, 1.9]; },
  },

  /** 날틀: 날갯짓하며 뒤에서 내려와 태우고, 내려 준 뒤에는 앞으로 솟구쳐 날아가 버린다 */
  ornithopter: {
    back: 0, spot: [0, -5], runs: true, solid: null,
    prop(n, c, o) { STAGE.ornithopter.mount(n, c, o); },
    mount(n, c, o) {
      const r = smooth(span(c.u, 0, 0.92)), f = c.time * 15;
      o.s = 1; o.z = -5.5 * (1 - r); o.y = 3.4 * (1 - r) ** 1.5 + 0.05 * Math.sin(f + 2.2) * (c.h >= 0 ? 1 : 0); o.pitch = 12 * (1 - r) * D; o.a = span(c.u, 0, 0.18);
      flap(n, f, mix(34, 26, r), 6); n.tail.rotation.x = 0.12 * Math.sin(f - 0.8); o.shade = [2.0, 0.9]; o.gust = true;
    },
    run(n, c, o) {
      const f = c.time * 21;
      o.s = 1; o.y = 4.6 * c.out ** 1.6; o.pitch = -26 * smooth(c.out * 1.6) * D; o.a = 1 - smooth(span(c.out, 0.45, 1));
      flap(n, f, 36, 4); n.tail.rotation.x = -0.25; o.shade = [2.0 * (1 - 0.6 * c.out), 0.9 * (1 - 0.6 * c.out)]; o.gust = true;
    },
  },
});

/** 뒤로 물러나며 달려 나가는 소환물의 시간 (초) */
export const RUN_OUT = 0.6;

/** 눈의 자리 (모델 기준 m): 거상의 햇살이 여기서 나온다 */
export const EYES = Object.freeze({ x: 0, y: 6.55, z: 0.35 });

/** 바닥과 공기가 받는 힘. (x, y, z) 는 세계 자리. kind 뒤의 숫자 · 글자는 같은 일을 여러 번 부르려는 이름표 */
export function emitCue(fx, kind, x, y, z, k, c1, c2) {
  const o = fx.opts(), base = kind.replace(/[0-9A-Z]+$/, '');
  o.color = c1; o.color2 = c2;
  switch (base) {
    case 'slam': case 'drop': case 'stop': case 'sink': {
      const big = base === 'slam';
      puff(fx, x, z, big ? 16 * k : 9 * k, fx.dustHex, 1.2, big ? 4.2 * k : 2.4, 0.4, 1.5 * k, 0.75, o);
      groundRing(fx, x, z, 0.4, (big ? 3.0 : 1.8) * k, 0.42, c1, big ? 1 : 0.5);
      if (big) {
        for (let i = 0; i < 5; i++) fx.decals.addCrack(x, z, (i / 5) * TAU + rnd(-0.3, 0.3), rnd(1.1, 2.1) * k, '#1A120C');
        clods(fx, x, z, 9 * k, k);
        fx.shake(6 * k, 0.16, x, y, z);
      }
      break;
    }
    case 'burst': case 'seg': puff(fx, x, z, 12 * k, fx.dustHex, 1.0, 3.2 * k, 0.4, 1.4 * k, 0.8, o); clods(fx, x, z, 6 * k, k); break;
    case 'gash':
      fx.decals.addCrack(x, z, Math.PI * 0.5 + rnd(-0.5, 0.5), 1.8 * k, '#1A120C'); fx.decals.addCrack(x, z, -Math.PI * 0.5 + rnd(-0.5, 0.5), 1.8 * k, '#1A120C');
      puff(fx, x, z, 7 * k, fx.dustHex, 1.4, 4, 0.4, 1.3, 0.6, o); clods(fx, x, z, 5 * k, 1); break;
    case 'wind': groundRing(fx, x, z, 0.6, 3.4, 0.45, c1, 0.7); puff(fx, x, z, 8, fx.dustHex, 2.0, 4.0, 0.3, 1.0, 0.5, o); break;
    case 'cut': case 'gleam':
      star(fx, x, y, z, 1.5 * k, c1, 0.16); sparks(fx, x, y, z, 14 * k, c1, 2, 6, o, 1, 0.5, 0.15, -3, SHAPE.star); break;
    default:
  }
}

/** 튀어 오르는 흙덩이 */
function clods(fx, x, z, n, k) {
  brush(fx.dust, fx.dustHex, 0.75, 0.7, 0.2 * k, 0.12, SHAPE.shard, 0.6, -14, false, true, 1);
  for (let i = 0, m = fx.n(n); i < m; i++) { const a = Math.random() * TAU; fx.dust.emit(x + Math.cos(a) * 0.5 * k, 0.1, z + Math.sin(a) * 0.5 * k, Math.cos(a) * rnd(0.8, 2.6), rnd(3, 6.5) * Math.sqrt(k), Math.sin(a) * rnd(0.8, 2.6)); }
}

/** 땅을 스치며 나아가는 동안의 흙먼지 (세계 시간 한 번에) */
export function emitPlough(fx, x, z, fxd, fzd, c1) {
  brush(fx.dust, fx.dustHex, 0.9, 0.55, 0.35, 1.3, SHAPE.dot, 2.2, 0.8, true, true, 0.5);
  for (let i = 0; i < 2; i++) { const s = i ? 1 : -1, v = rnd(1.6, 3.4); fx.dust.emit(x, 0.1, z, fzd * s * v, rnd(0.8, 2.2), -fxd * s * v); }
  brush(fx.glow, c1, 1.2, 0.3, 0.3, 0.05, SHAPE.dot, 2, 0, true, false); scatter(fx.glow, 1, x, 0.5, z, 0.3, 1.4, null, 1);
}
