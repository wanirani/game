// src/gfx/stage/venuecam.js — 도전 모드 구장의 골 장면 (CAREER_SPEC 11장, 결정 GR-15). 담당 career-venue.
// 동네 구장은 사방이 관중석이 아니다. 그래서 골망 카메라가 끝나고 넣은 선수로 끊는 순간에 카메라의 쪽과 사람들의 자리를 함께 정한다:
//   쪽    넣은 선수 뒤로 사람 · 관중석 · 학교 · 나무가 가장 많이 보이는 쪽. 카메라는 경기장 안에 선다
//   자리  넣은 선수는 그 자리에 서서 카메라를 비스듬히 본다. 가까운 동료 둘은 카메라 앞이 아니라 옆 뒤에서 달려와 선다.
//         카메라와 넣은 선수 사이에 있던 사람은 뒤로 물린다. 장면이 끊기는 틱에 옮기므로 옮기는 것은 보이지 않는다
// 보기 전용이다: 시뮬레이션의 자리는 그대로이고, 다시 보기나 킥오프로 넘어가면 진짜 자리로 돌아간다. 샷의 식과 길이는 영웅 경기와 같다(goalseq.js).
// 영웅 경기의 경기장에는 goalCam 이 없어서 이 파일을 받지도 부르지도 않는다. 결정적: 난수를 쓰지 않는다.

import * as THREE from '../three.js';
import { BALANCE } from '../../data/index.js';

const F = BALANCE.field;
const TICK = 1 / (BALANCE.tickRate || 60);
const GS = (BALANCE.feel && BALANCE.feel.goalSeq) || {};
const MG = (BALANCE.match && BALANCE.match.goal) || {};
const NET = MG.netCamTicks ?? 40, CELEB = MG.celebrateTicks ?? 120, FOLLOW = GS.followTicks ?? 20;
const FAR = GS.followDist ?? 6.2, NEAR = GS.celebDist ?? 3.5;
const SPEED = (GS.join && GS.join.speed) || 4;
const STRIDE = 2.3;
/** 축하하는 자리의 한계 m: 카메라가 울타리를 넘거나 골대 안에 서지 않게 */
const BOX = [18.5, 8.5];
const TURN = 0.32;                                           // 넣은 선수가 카메라에서 비껴 서는 각
const STEPS = 48;
const HALF_VIEW = 0.5;                                       // 화면 가로의 반각 (라디안)

/** 뒤에 있으면 좋은 것 [이름의 앞, 무게] */
const SIGHT = [['venue_stand', 8], ['venue_school', 12], ['venue_platform', 3], ['venue_poles', 5], ['venue_postboard', 3], ['venue_shopboard', 2], ['venue_tent', 3],
  ['venue_town', 4], ['grass_tree', 1.4], ['venue_bench', 0.6], ['venue_hedge', 0.5]];

/** 구장에서 보이는 것의 자리와 무게 [x, z, w]. 폭이 넓은 것은 폭을 따라 나눈다 */
export function sightsOf(entries, catalog, people = []) {
  const out = [];
  for (const e of entries) {
    const row = SIGHT.find(([p]) => e.prop.startsWith(p));
    if (!row) continue;
    const box = (catalog.get(e.prop) || {}).bbox, s = e.scale || 1, a = e.rotationY || 0;
    const x0 = box ? box.min[0] * s : 0, x1 = box ? box.max[0] * s : 0, n = Math.max(1, Math.round((x1 - x0) / 5));
    for (let i = 0; i < n; i++) {
      const u = x0 + ((i + 0.5) / n) * (x1 - x0);
      out.push([e.position[0] + Math.cos(a) * u, e.position[2] - Math.sin(a) * u, row[1] / n]);
    }
  }
  for (const q of people) out.push([q.x, q.z, 0.3]);
  return out;
}

/** (x, z) 에서 yaw 쪽을 볼 때 화면에 드는 것의 양 */
export function viewScore(sights, x, z, yaw) {
  const ux = Math.sin(yaw), uz = Math.cos(yaw);
  let sum = 0;
  for (const [sx, sz, w] of sights) {
    const dx = sx - x, dz = sz - z, d = Math.hypot(dx, dz) || 1;
    const off = Math.acos(Math.max(-1, Math.min(1, (dx * ux + dz * uz) / d))) / HALF_VIEW;
    if (off < 1) sum += (w * (1 - off * off)) / (1 + d / 25);
  }
  return sum;
}

/** 축하 카메라가 설 쪽(넣은 선수에서 카메라로 가는 yaw). 순수 함수 */
export function pickSide(sights, x, z, yaw) {
  const score = [], cost = [];
  let top = 1e-6;
  for (let i = 0; i < STEPS; i++) {
    const a = (i / STEPS) * Math.PI * 2, cx = x + Math.sin(a) * NEAR, cz = z + Math.cos(a) * NEAR;
    score[i] = viewScore(sights, cx, cz, a + Math.PI);
    top = Math.max(top, score[i]);
    const fx = Math.abs(x + Math.sin(a) * FAR), fz = Math.abs(z + Math.cos(a) * FAR);
    cost[i] = (fx > F.halfLength - 0.7 ? 1 + fx - F.halfLength : 0) + (fz > F.halfWidth - 0.1 ? 1 + fz - F.halfWidth : 0);
    // 서 있던 쪽에서 너무 돌려세우지 않는다 (등을 보이던 선수도 괜찮다: 끊는 틱에 돌아선다)
    cost[i] += 0.12 * (1 - Math.cos(a - yaw));
  }
  let best = 0, low = Infinity;
  for (let i = 0; i < STEPS; i++) { const c = cost[i] + 1.6 * (1 - score[i] / top); if (c < low) { low = c; best = i; } }
  return (best / STEPS) * Math.PI * 2;
}

/**
 * placeCast(match, scorerId, sights) → { x, z, yaw(카메라 쪽), seats: Map(id → { x, z, yaw, from }) }   순수 함수.
 * 카메라의 눈으로 잰다: u 카메라에서 앞으로, v 오른쪽으로. from 이 있으면 거기서 달려온다.
 */
export function placeCast(match, scorerId, sights) {
  const sc = match.players[scorerId], own = !!(match.goal && match.goal.own);
  const x = Math.max(-BOX[0], Math.min(BOX[0], sc.x)), z = Math.max(-BOX[1], Math.min(BOX[1], sc.z));
  const a = pickSide(sights, x, z, sc.yaw || 0);
  const ux = -Math.sin(a), uz = -Math.cos(a), vx = -uz, vz = ux;          // 앞 · 오른쪽
  const cx = x - ux * FAR, cz = z - uz * FAR;
  const at = (u, v) => [cx + ux * u + vx * v, cz + uz * u + vz * v];
  const seats = new Map();
  seats.set(scorerId, { x, z, yaw: a + TURN });
  const others = match.players.filter((p) => p.id !== scorerId && p.state !== 'out');
  // 가까운 동료 둘: 옆 뒤에서 달려와 넣은 선수의 두 옆에 선다
  const mates = own ? [] : others.filter((p) => p.team === sc.team && !p.isGK && p.state === 'emote')
    .sort((p, q) => Math.hypot(p.x - x, p.z - z) - Math.hypot(q.x - x, q.z - z) || p.id - q.id).slice(0, 2);
  mates.forEach((p, i) => {
    const side = (i ? -1 : 1) * (mates.length > 1 && (mates[0].x - mates[1].x) * vx + (mates[0].z - mates[1].z) * vz < 0 ? -1 : 1);
    const [tx, tz] = at(FAR + 0.75 + i * 0.3, side * (1.25 + i * 0.1)), [fx, fz] = at(FAR + 3.4 + i * 1.2, side * (4.6 + i * 0.5));
    seats.set(p.id, { x: tx, z: tz, yaw: Math.atan2(x + (cx - x) * 0.45 - tx, z + (cz - z) * 0.45 - tz), from: [fx, fz] });
  });
  // 나머지: 화면 안에서 넣은 선수보다 앞에 있거나 바로 곁이면 뒤로 물린다
  let k = 0;
  for (const p of others) {
    if (seats.has(p.id)) continue;
    const dx = p.x - cx, dz = p.z - cz, u = dx * ux + dz * uz, v = dx * vx + dz * vz;
    const front = u > -1.2 && u < FAR + 1.6 && Math.abs(v) < 1.5 + Math.max(0, u) * 0.62;
    const close = Math.hypot(p.x - x, p.z - z) < 3;
    if (!front && !close) { seats.set(p.id, { x: p.x, z: p.z, yaw: p.yaw || 0 }); continue; }
    const side = k % 2 ? -1 : 1, n = k >> 1;
    const [tx, tz] = at(FAR + 5.2 + k * 1.1, side * (3.1 + n * 1.5));
    seats.set(p.id, { x: Math.max(-F.halfLength + 0.6, Math.min(F.halfLength - 0.6, tx)), z: Math.max(-F.halfWidth + 0.6, Math.min(F.halfWidth - 0.6, tz)), yaw: Math.atan2(x - tx, z - tz) + side * 0.9 });
    k += 1;
  }
  return { x, z, yaw: a, seats };
}

/** 구장의 골 장면. arena.js 가 goalCam 으로 내놓고 camera/goalseq.js(shoot) 와 gfx/replay.js(view) 가 부른다 */
export function createGoalStage(sights) {
  const shot = { C: new THREE.Vector3(), f: new THREE.Vector3(), l: new THREE.Vector3() };
  const out = { match: null, alpha: 1 };
  let goal = null, seats = null, view = null, last = -1;

  function cast(match, id) {
    const c = placeCast(match, id, sights);
    shot.C.set(c.x, 0, c.z);
    shot.f.set(Math.sin(c.yaw), 0, Math.cos(c.yaw));
    shot.l.set(shot.f.z, 0, -shot.f.x);
    seats = c.seats;
  }
  const scorerOf = (match) => { const g = match.goal; return g && match.players[g.scorer] && match.players[g.scorer].state !== 'out' ? g.scorer : -1; };

  return {
    shot,
    /** 골 사건에서: 골망 카메라 뒤에 넣은 선수의 두 샷을 건다. 넣은 선수가 없으면 false (지금의 궤도로) */
    shoot(cam, match, fns) {
      const id = match ? scorerOf(match) : -1;
      if (id < 0) return false;
      goal = null;                                           // 자리는 골망 카메라가 끝나는 틱에 다시 정한다 (그동안 다들 움직인다)
      cast(match, id);
      cam._queueShot('goalFollow', fns.goalFollow, shot, FOLLOW * TICK, { blend: 0, until: (m) => !m || m.phase !== 'goal' || m.phaseTick >= NET + FOLLOW });
      cam._queueShot('goalCeleb', fns.goalCeleb, shot, Math.max(20, CELEB - FOLLOW) * TICK, { blend: 0.2, endless: true });
      return true;
    },
    /** 축하하는 동안 chars · fx · camera 가 볼 경기 { match, alpha }. 넣은 선수가 없으면 null */
    view(match, frame, pt) {
      const id = scorerOf(match);
      if (id < 0) return null;
      if (goal !== match.goal || !view) {
        goal = match.goal;
        cast(match, id);
        view = Object.create(match);
        view.players = match.players.map((p) => {
          const s = seats.get(p.id);
          if (!s) return p;
          const q = Object.create(p), [x, z] = s.from || [s.x, s.z];
          return Object.assign(q, { x, z, px: x, pz: z, y: 0, py: 0, vx: 0, vz: 0, vy: 0, speed: 0, moveX: 0, moveZ: 0, yaw: s.yaw, pyaw: s.yaw, sprinting: false, hasBall: false, tp: true });
        });
        last = pt;
      }
      // 달려오는 동료: 다 오기 전에는 달리기, 온 뒤에는 시뮬레이션이 준 축하 그대로
      const t = Math.max(0, pt - NET) * TICK * SPEED, t0 = Math.max(0, pt - 1 - NET) * TICK * SPEED;
      for (const q of view.players) {
        const s = seats.get(q.id);
        if (!s) continue;
        if (pt > last) q.tp = false;
        // 시뮬레이션은 경기 중(play)에만 stateTick 을 센다. 그대로 두면 축하와 주저앉기의 동작이 첫 자세에 멈춘다
        if (!s.from) { q.stateTick = pt; continue; }
        const dx = s.x - s.from[0], dz = s.z - s.from[1], D = Math.hypot(dx, dz) || 1, b = Math.min(D, t), a = Math.min(D, t0), p = match.players[q.id];
        q.px = s.from[0] + (dx / D) * a; q.pz = s.from[1] + (dz / D) * a;
        q.x = s.from[0] + (dx / D) * b; q.z = s.from[1] + (dz / D) * b;
        const run = b < D - 1e-3;
        q.state = run ? 'move' : p.state; q.sub = run ? null : p.sub; q.act = run ? null : p.act;
        q.speed = run ? SPEED : 0; q.vx = run ? (dx / D) * SPEED : 0; q.vz = run ? (dz / D) * SPEED : 0;
        q.moveX = run ? dx / D : 0; q.moveZ = run ? dz / D : 0;
        q.stride = run ? (b / STRIDE) % 1 : p.stride;
        q.stateTick = run ? Math.max(1, pt - NET) : Math.max(1, pt - NET - Math.ceil(D / (SPEED * TICK)));
        q.yaw = q.pyaw = run ? Math.atan2(dx, dz) : s.yaw;
      }
      out.match = view;
      out.alpha = frame && typeof frame.alpha === 'number' ? frame.alpha : 1;
      return out;
    },
  };
}
