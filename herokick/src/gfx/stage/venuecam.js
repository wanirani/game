// src/gfx/stage/venuecam.js — 도전 모드 구장의 골 장면 (CAREER_SPEC 11장, 결정 GR-15). 담당 career-venue.
// 동네 구장은 사방이 관중석이 아니다. 그래서 공이 든 그물을 다 본 뒤 넣은 선수로 화면을 겹쳐 넘기는 순간에 카메라의 쪽과 사람들의 자리를 함께 정한다:
//   쪽    넣은 선수 뒤로 사람 · 관중석 · 학교 · 나무가 가장 많이 보이는 쪽. 카메라는 경기장 안에 선다
//   자리  넣은 선수는 그 자리에 서서 카메라를 비스듬히 본다. 가까운 동료 둘은 카메라 앞이 아니라 옆 뒤에서 달려와 선다.
//         안는 차례(party.js 의 hugTurn)이거나 넣은 선수가 옆으로 걷는 세리머니면 동료 둘이 화면 왼쪽에 모여 서로 마주 본다
//         카메라와 넣은 선수 사이에 있던 사람은 뒤로 물리고, 상대는 화면 밖으로 비킨다. 겹쳐 넘기는 틱에 옮기므로 옮기는 것은 보이지 않는다
// 보기 전용이다: 시뮬레이션의 자리는 그대로이고, 다시 보기나 킥오프로 넘어가면 진짜 자리로 돌아간다. 차례 · 샷의 식 · 길이는 영웅 경기와 같다(goalseq.js · goalplan.js): 골 → 한 번 겹쳐 넘기기 → 넣은 선수 → 다시 보기.
// 영웅 경기의 경기장에는 goalCam 이 없어서 이 파일을 받지도 부르지도 않는다. 결정적: 난수를 쓰지 않는다.

import * as THREE from '../three.js';
import { BALANCE } from '../../data/index.js';
import { HUG, parting, hugTurn, fistStar } from '../chars/party.js';

const F = BALANCE.field;
const TICK = 1 / (BALANCE.tickRate || 60);
const GS = (BALANCE.feel && BALANCE.feel.goalSeq) || {};
const MG = (BALANCE.match && BALANCE.match.goal) || {};
const NET = MG.netCamTicks ?? 104, CELEB = MG.celebrateTicks ?? 160;
const FAR = 6.2, NEAR = GS.celebDist ?? 4.6;              // 사람을 비울 거리 · 카메라가 서는 거리 m
const SPEED = (GS.join && GS.join.speed) || 4;
const STRIDE = 2.3;
const CELE_AT = NET + 24, TRAVEL_MAX = 1.6;                 // 세리머니가 시작하는 틱 (animmap 의 CELEBRATE_WAIT 와 같은 수) · 옆으로 걷는 세리머니가 가는 거리 m
const DEG = Math.PI / 180;
/** 축하하는 자리의 한계 m: 카메라가 울타리를 넘거나 골대 안에 서지 않게 */
const BOX = [18.5, 8.5];
const TURN = 0.32;                                           // 넣은 선수가 카메라에서 비껴 서는 각
const STEPS = 48;
const EDGE = 0.56;                                           // 축하 화면의 가로 반각의 tan (시야각 35° · 1000 × 609)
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

const smooth = (k) => { const t = k < 0 ? 0 : k > 1 ? 1 : k; return t * t * (3 - 2 * t); };
const turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * smooth(k);

/**
 * placeCast(match, scorerId, sights, move) → { x, z, yaw(카메라 쪽), seats: Map(id → { x, z, yaw, from, k }), hug }   순수 함수.
 * 카메라의 눈으로 잰다: u 카메라에서 앞으로, v 오른쪽으로. from 이 있으면 거기서 달려온다 (k 첫째 0 · 둘째 1).
 * move 는 넣은 선수의 산 세리머니 줄(chars/stylecele.js) | null. hug 는 두 동료가 안는 골인가 (그때 자리는 서로 HUG.gap)
 */
export function placeCast(match, scorerId, sights, move = null) {
  const sc = match.players[scorerId], own = !!(match.goal && match.goal.own && match.goal.scorer === scorerId);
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
  const hug = mates.length === 2 && hugTurn(match, move), left = mates.length === 2 && (hug || !!(move && move.travel));
  if (left) {                                                             // 둘 다 화면 왼쪽: 첫째가 안쪽, 둘째가 바깥에 서서 마주 본다. 넣은 선수의 오른쪽은 비운다
    const gap = hug ? HUG.gap : HUG.after, A = at(FAR + 0.75, -1.25), B = at(FAR + 0.75, -1.25 - gap), to = Math.atan2(B[0] - A[0], B[1] - A[1]);
    seats.set(mates[0].id, { x: A[0], z: A[1], yaw: to, open: a - 0.35, from: at(FAR + 3.4, -4.6), k: 0 });
    seats.set(mates[1].id, { x: B[0], z: B[1], yaw: to + Math.PI, open: a + 0.55, from: at(FAR + 4.6, -5.1), k: 1 });
  } else mates.forEach((p, i) => {
    const side = (i ? -1 : 1) * (mates.length > 1 && (mates[0].x - mates[1].x) * vx + (mates[0].z - mates[1].z) * vz < 0 ? -1 : 1);
    const [tx, tz] = at(FAR + 0.75 + i * 0.3, side * (1.25 + i * 0.1)), [fx, fz] = at(FAR + 3.4 + i * 1.2, side * (4.6 + i * 0.5));
    seats.set(p.id, { x: tx, z: tz, yaw: Math.atan2(x + (cx - x) * 0.45 - tx, z + (cz - z) * 0.45 - tz), from: [fx, fz], k: i });
  });
  // 나머지: 화면 안에서 넣은 선수보다 앞에 있거나 바로 곁이면 뒤로 물린다. 상대는 화면 밖으로 (멀리 작게 보이는 사람은 그대로 둔다)
  const inX = (q) => Math.max(-F.halfLength + 0.6, Math.min(F.halfLength - 0.6, q)), inZ = (q) => Math.max(-F.halfWidth + 0.6, Math.min(F.halfWidth - 0.6, q));
  const edge = (u) => Math.max(0, u - FAR + NEAR) * EDGE + 1.1;                      // 카메라의 앞 u 에서 화면의 가로 끝 + 몸의 폭
  const seen = (u, v) => u > FAR - NEAR - 0.5 && u < FAR + 12 && Math.abs(v) < edge(u);
  const away = (u, v) => {                                                // 화면 밖의 가장 가까운 자리. 울타리에 걸리면 반대쪽, 그쪽도 안 되면 null
    for (const s of v >= 0 ? [1, -1] : [-1, 1]) {
      const [ax, az] = at(u, s * (edge(u) + 0.2)), qx = inX(ax), qz = inZ(az);
      if (!seen((qx - cx) * ux + (qz - cz) * uz, (qx - cx) * vx + (qz - cz) * vz)) return [qx, qz];
    }
    return null;
  };
  let k = 0;
  for (const p of others) {
    if (seats.has(p.id)) continue;
    const dx = p.x - cx, dz = p.z - cz, u = dx * ux + dz * uz, v = dx * vx + dz * vz;
    const front = u > -1.2 && u < FAR + 1.6 && Math.abs(v) < 1.5 + Math.max(0, u) * 0.62;
    const close = Math.hypot(p.x - x, p.z - z) < 3;
    if (p.team !== sc.team && (close || seen(u, v) || (front && Math.abs(v) < edge(u)))) {
      const out = away(u, v) || away(FAR + 4, v) || away(FAR + 8, v);
      if (out) { seats.set(p.id, { x: out[0], z: out[1], yaw: Math.atan2(out[0] - x, out[1] - z) }); continue; }
    } else if (p.team !== sc.team || (!front && !close)) { seats.set(p.id, { x: p.x, z: p.z, yaw: p.yaw || 0 }); continue; }
    const side = k % 2 ? -1 : 1, n = k >> 1;
    const [tx, tz] = at(FAR + 5.2 + k * 1.1, side * (3.1 + n * 1.5));
    seats.set(p.id, { x: inX(tx), z: inZ(tz), yaw: Math.atan2(x - tx, z - tz) + side * 0.9 });
    k += 1;
  }
  return { x, z, yaw: a, seats, hug };
}

/** 구장의 골 장면. arena.js 가 goalCam 으로 내놓고 camera/goalseq.js(shoot) 와 gfx/replay.js(view) 가 부른다 */
export function createGoalStage(sights) {
  const shot = { C: new THREE.Vector3(), f: new THREE.Vector3(), l: new THREE.Vector3() };
  const out = { match: null, alpha: 1 };
  let goal = null, seats = null, view = null, last = -1, star = -1, hug = false, meet = 0, noFist = false;
  const face = { a: 0, b: 0, at: 0 };                      // 넣은 선수가 세리머니 때문에 더 돌아서는 각 (화면이 넘어간 뒤에 고르면 16틱에 걸쳐 돈다)

  function cast(match, id, move) {
    const c = placeCast(match, id, sights, move);
    hug = c.hug; meet = 0; noFist = !!match.cfg && fistStar(match, id, move);
    shot.C.set(c.x, 0, c.z);
    shot.f.set(Math.sin(c.yaw), 0, Math.cos(c.yaw));
    shot.l.set(shot.f.z, 0, -shot.f.x);
    seats = c.seats;
    for (const s of seats.values()) {
      if (!s.from) continue;
      s.D = Math.hypot(s.x - s.from[0], s.z - s.from[1]) || 1;
      s.run = Math.atan2(s.x - s.from[0], s.z - s.from[1]);
      s.come = NET + Math.ceil(s.D / (SPEED * TICK));      // 도착하는 틱
      meet = Math.max(meet, s.come);
    }
    face.a = face.b = ((move && move.yaw) || 0) * DEG; face.at = -99;
  }

  /** 곁에 온 동료 q: 달려오기(run) → 기다리기(wait) → 안기(hug) → 떨어져서 환호. 안지 않는 골은 도착하자마자 저마다 환호 */
  function mateAt(q, p, s, pt, move) {
    const lead = hug && s.k ? 0.22 : 0, ex = s.x - Math.sin(s.yaw) * lead, ez = s.z - Math.cos(s.yaw) * lead;      // 안으러 오는 둘째는 반걸음 앞에서 멈춰 서며 안긴다 (달려온 몸이 상대를 뚫지 않게)
    const go = (t) => Math.min(s.D, Math.max(0, t - NET) * TICK * SPEED) / s.D;
    const b = go(pt), a = go(pt - 1), run = b < 1 - 1e-4, vx = Math.sin(s.run), vz = Math.cos(s.run);
    q.x = s.from[0] + (ex - s.from[0]) * b; q.z = s.from[1] + (ez - s.from[1]) * b;
    q.px = s.from[0] + (ex - s.from[0]) * a; q.pz = s.from[1] + (ez - s.from[1]) * a;
    q.state = run ? 'move' : p.state; q.sub = run ? null : p.sub; q.act = run ? null : p.act;
    q.speed = run ? SPEED : 0; q.vx = run ? vx * SPEED : 0; q.vz = run ? vz * SPEED : 0;
    q.moveX = run ? vx : 0; q.moveZ = run ? vz : 0;
    q.stride = run ? ((b * s.D) / STRIDE) % 1 : p.stride;
    q.stateTick = run ? Math.max(1, pt - NET) : Math.max(1, pt - s.come);
    q.cheerK = s.k; q.cheerNo = noFist;
    const seat = (t) => turn(s.run, s.yaw, (t - s.come) / 14);
    if (run) { q.cheer = 'run'; q.cheerT = 0; q.yaw = q.pyaw = s.run; return; }
    if (move && move.mates) { q.cheer = 'baby'; q.cheerT = pt - s.come; q.yaw = seat(pt); q.pyaw = seat(pt - 1); return; }
    if (!hug) { q.cheer = ''; q.cheerT = pt - s.come; q.yaw = seat(pt); q.pyaw = seat(pt - 1); return; }
    const since = pt - meet;
    q.cheer = since < 0 ? 'wait' : since < HUG.ticks ? 'hug' : 'part';
    q.cheerT = since < 0 ? pt - s.come : since;
    // 안은 뒤: 폴짝 뛰어 떨어지며 (바깥쪽 사람이 더 멀리 — 넣은 선수 곁은 비워 둔다) 둘 다 카메라 쪽으로 몸을 연다
    const back = (t) => (HUG.after - HUG.gap) * (s.k ? 0.88 : 0.12) * smooth(parting(t - meet)) + lead * (1 - smooth((t - meet) / 14)), open = (t) => turn(seat(t), s.open, parting(t - meet));
    const ox = Math.sin(s.yaw), oz = Math.cos(s.yaw);
    q.x = s.x - ox * back(pt); q.z = s.z - oz * back(pt); q.px = s.x - ox * back(pt - 1); q.pz = s.z - oz * back(pt - 1);
    q.yaw = open(pt); q.pyaw = open(pt - 1);
  }

  /** 넣은 선수: 산 세리머니가 옆으로 돌아서거나(yaw) 걸어가면(travel) 그만큼 */
  function starAt(q, s, pt, move) {
    const want = ((move && move.yaw) || 0) * DEG, now = (t) => face.a + (face.b - face.a) * smooth((t - face.at) / 16);
    if (want !== face.b) { face.a = now(pt); face.b = want; face.at = pt; }
    q.yaw = s.yaw + now(pt); q.pyaw = s.yaw + now(pt - 1);
    const v = (move && move.travel) || 0, way = (t) => Math.min(TRAVEL_MAX, Math.max(0, t - CELE_AT) * TICK * v), d = way(pt), d0 = way(pt - 1), ux = Math.sin(q.yaw), uz = Math.cos(q.yaw);
    q.x = s.x + ux * d; q.z = s.z + uz * d; q.px = s.x + ux * d0; q.pz = s.z + uz * d0;
    q.speed = d > d0 ? v : 0; q.vx = ux * q.speed; q.vz = uz * q.speed;
    if (v) q.stride = (d / 1.4) % 1;
  }
  const here = (match, id) => (match.players[id] && match.players[id].state !== 'out' ? id : -1);

  return {
    shot,
    /** 골 사건에서: 공이 든 그물을 보는 카메라(goalWatch) 뒤에 축하할 선수의 샷 하나를 건다. 늘 겹쳐 넘긴다. plan = goalplan.js 의 자리 (주인공만 쓴다) */
    shoot(cam, match, fns, plan) {
      const id = match && plan ? here(match, plan.star) : -1;
      if (id < 0) return false;
      goal = null;                                           // 자리는 화면이 넘어가는 틱에 다시 정한다 (그동안 다들 움직인다)
      cast(match, id, plan.move);
      plan.far = true;
      cam._queueShot('goalCeleb', fns.goalCeleb, shot, CELEB * TICK, { blend: 0, fovKeep: true, endless: true });
      return true;
    },
    /** 축하하는 동안 chars · fx · camera 가 볼 경기 { match, alpha }. 축하할 선수가 없으면 null */
    view(match, frame, pt, plan) {
      const id = match.goal ? here(match, plan ? plan.star : match.goal.scorer) : -1;
      if (id < 0) return null;
      const move = (plan && plan.move) || null;
      if (goal !== match.goal || !view || star !== id) {
        goal = match.goal; star = id;
        cast(match, id, move);
        if (plan) plan.yaw = Math.atan2(shot.f.x, shot.f.z);      // 넣은 선수 뒤의 색종이(replay.js)가 읽는다
        view = Object.create(match);
        view.goalScene = true;                               // 발밑의 고리 · 이름표를 걷는다 (chars/markers.js)
        view.players = match.players.map((p) => {
          const s = seats.get(p.id);
          if (!s) return p;
          const q = Object.create(p), [x, z] = s.from || [s.x, s.z];
          return Object.assign(q, { x, z, px: x, pz: z, y: 0, py: 0, vx: 0, vz: 0, vy: 0, speed: 0, moveX: 0, moveZ: 0, yaw: s.yaw, pyaw: s.yaw, sprinting: false, hasBall: false, inv: false, ts: 1, tp: true });
        });
        last = pt;
      }
      for (const q of view.players) {
        const s = seats.get(q.id);
        if (!s) continue;
        if (pt > last) q.tp = false;
        if (s.from) { mateAt(q, match.players[q.id], s, pt, move); continue; }
        // 시뮬레이션은 경기 중(play)에만 stateTick 을 센다. 그대로 두면 축하와 주저앉기의 동작이 첫 자세에 멈춘다
        q.stateTick = pt;
        if (q.id === id) starAt(q, s, pt, move);
      }
      out.match = view;
      out.alpha = frame && typeof frame.alpha === 'number' ? frame.alpha : 1;
      return out;
    },
  };
}
