// src/gfx/goalplan.js — 골 장면의 자리 잡기 (순수 함수). 카메라(camera/goalseq.js)와 보기 전용 경기(goalview.js)가 같은 답을 쓴다.
//# allFunctionsCalledOnLoad
//   주인공  넣은 선수. 자책골이면 득점한 팀에서 골문에 가장 가까운 필드 선수 (자기 골문에 넣은 선수가 환호하지 않게)
//   방향    축하 카메라는 플레이어가 보던 쪽에서 celebTurnMax 안에서만 돌아선다. 그 안에서 길을 막는 사람 · 광고판 · 골대가 가장 적은 각
//   비키기  상대는 축하 화면 밖으로 걸어 나가고, 공을 가리는 사람은 옆으로 비킨다. 동료 둘은 달려와 곁에 선다
// 보기 전용이다: 시뮬레이션의 자리 · 상태는 하나도 고치지 않는다. 난수를 쓰지 않는다.

import { BALANCE, getHero, whoOf } from '../data/index.js';

const F = BALANCE.field;
const GS = (BALANCE.feel && BALANCE.feel.goalSeq) || {};
const MG = (BALANCE.match && BALANCE.match.goal) || {};
const DEG = Math.PI / 180;
export const NET = MG.netCamTicks ?? 104;
export const CELEB = MG.celebrateTicks ?? 160;
const W = GS.walk || { from: 8, speed: 5.2, margin: 1.5, depth: 11, max: 10 };
const JOIN = GS.join || { count: 2, from: 22, speed: 5, hurry: 6.6, stop: 1.9, within: 34, sideDeg: 120, behindDeg: 150 };
const NET_WORLD = (MG.slowmoTicks ?? 30) * (MG.slowmoScale ?? 0.25) + NET - (MG.netHitStop ?? 10) - (MG.slowmoTicks ?? 30);      // 1부가 끝날 때까지 세계가 흐른 틱
const HALF_VIEW = 0.6;                    // 축하 화면의 가로 반각의 tan (화면 비율을 모를 때 — 시야각 35° · 16:9)

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** 축하할 선수의 번호 (없으면 −1) */
export function starOf(match, ev) {
  const ps = match.players;
  if (!ev.own && ps[ev.scorer] && ps[ev.scorer].state !== 'out') return ev.scorer;
  let best = -1, bd = Infinity;
  for (const p of ps) {
    if (p.team !== ev.team || p.isGK || p.state === 'out') continue;
    const d = Math.hypot(p.x - ev.x, p.z - ev.z);
    if (d < bd) { bd = d; best = p.id; }
  }
  return best;
}

/** 축하 카메라가 yaw(주인공 → 카메라)에 설 때, 선수 q 가 화면 안에 있는가: { fwd 카메라에서의 거리, lat 옆으로 벗어난 거리 } */
function frameOf(sx, sz, yaw, dist, x, z, out) {
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  const dx = x - sx, dz = z - sz;
  out.fwd = dist - (dx * fx + dz * fz);
  out.lat = dx * fz - dz * fx;
  return out;
}

/**
 * 골 하나의 자리. view = 지금 보는 수평 방향 {x, z} (단위 벡터). cam = 1부 카메라의 마지막 자리 {x, y, z} | null (공을 가리는 사람을 찾는다)
 * opts = { half 축하 화면의 가로 반각의 tan, isFar(plan) → 화면을 겹쳐 넘기는가 (없으면 겹쳐 넘긴다) }
 * → { star, own, x, z, yaw (주인공 → 카메라), dist, far, walk: [{ id, dx, dz, d, from, speed, cx, cz, cd, x0, z0 }], join: [같은 모양 + rx, rz 달려 들어오는 방향] } | null
 *   (dx, dz) 는 축하 화면의 자리까지, (cx, cz) 는 1부에서 공을 가리지 않게 비키는 몫
 */
export function goalPlan(match, ev, view, cam, opts = {}) {
  const star = starOf(match, ev);
  if (star < 0) return null;
  const s = match.players[star];
  const dist = GS.celebDist ?? 4.6;
  const base = Math.atan2(-view.x, -view.z);
  const max = (GS.celebTurnMaxDeg ?? 50) * DEG;
  const fr = { fwd: 0, lat: 0 }, half = opts.half > 0 ? opts.half : HALF_VIEW;
  let yaw = base, bestCost = Infinity;
  for (let i = -4; i <= 4; i++) {
    const a = base + (max * i) / 4;
    const cx = s.x + Math.sin(a) * dist, cz = s.z + Math.cos(a) * dist;
    let cost = Math.abs(i) * 0.35;
    if (Math.abs(cx) > F.halfLength - 0.6) cost += 4 + (Math.abs(cx) - F.halfLength + 0.6);
    if (Math.abs(cz) > F.halfWidth + 1.2) cost += 4 + (Math.abs(cz) - F.halfWidth - 1.2);
    for (const q of match.players) {
      if (q.id === star || q.state === 'out') continue;
      frameOf(s.x, s.z, a, dist, q.x, q.z, fr);
      if (fr.fwd < -0.5) continue;
      const need = fr.fwd * half + (W.margin ?? 0.9) - Math.abs(fr.lat);
      if (need <= 0) continue;
      const front = fr.fwd < dist + 0.8;
      if (q.team === s.team && !front) continue;               // 뒤에서 환호하는 동료는 좋은 배경이다
      cost += fr.fwd > dist + (W.depth ?? 9) ? 0.15 : (front ? 0.5 : 0.3) + need * 0.12;
    }
    if (cost < bestCost - 1e-6) { bestCost = cost; yaw = a; }
  }
  const plan = { star, own: !!ev.own, team: s.team, x: s.x, z: s.z, yaw, dist, half, far: true, walk: [], join: [] };
  if (opts.isFar) plan.far = !!opts.isFar(plan);
  pickJoiners(match, plan);
  pickWalkers(match, plan, ev, cam, fr);
  return plan;
}

/** 영웅의 몸은 넓고 팔이 굵다: 넣은 선수가 벌린 팔이 곁의 동료 얼굴을 가리지 않게 그만큼 더 떨어져 선다 (m) */
const ROOM = Object.freeze({ slim: 0.1, normal: 0.2, big: 0.44 });
const roomOf = (match, p) => { const h = getHero(whoOf(match, p)); return (h && h.team && ROOM[h.build]) || 0; };

/** 가까운 동료 둘이 달려와 선다: 카메라에서 본 주인공의 옆과 등 뒤. 자기가 오던 쪽으로 서므로 카메라와 그 사이를 가로지르지 않는다 */
function pickJoiners(match, plan) {
  const s = match.players[plan.star], fr = { fwd: 0, lat: 0 };
  const near = [];
  for (const p of match.players) {
    if (p.id === s.id || p.team !== s.team || p.isGK || p.state === 'out') continue;
    const d = Math.hypot(p.x - s.x, p.z - s.z);
    if (d <= (JOIN.within || 34)) near.push([d, p.id]);
  }
  near.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  let taken = 0;
  for (let i = 0; i < near.length && plan.join.length < (JOIN.count ?? 2); i++) {
    const p = match.players[near[i][1]];
    const side = Math.sin(Math.atan2(p.x - s.x, p.z - s.z) - plan.yaw) >= 0 ? 1 : -1;
    const far = side === taken;
    const a = plan.yaw + side * (far ? JOIN.behindDeg : JOIN.sideDeg) * DEG;
    const stop = (JOIN.stop ?? 1.9) + (far ? 0.4 : 0) + roomOf(match, s) + roomOf(match, p);
    if (!taken) taken = side;
    const tx = clamp(s.x + Math.sin(a) * stop, -F.halfLength + 0.3, F.halfLength - 0.3), tz = clamp(s.z + Math.cos(a) * stop, -F.halfWidth - 0.6, F.halfWidth + 0.6);
    const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
    // 카메라 쪽에서 오는 동료는 렌즈 앞을 지난다: 화면이 넘어가기 전에 닿을 수 있으면 서둘러 오고, 아니면 오지 않는다
    // (겹쳐 넘기는 골에서는 넘어간 뒤 곁에서 몇 걸음만 달려온다 — goalview.js)
    frameOf(s.x, s.z, plan.yaw, plan.dist, p.x, p.z, fr);
    let from = JOIN.from ?? 22, speed = JOIN.speed ?? 5;
    if (!plan.far && fr.fwd < plan.dist + 0.4 && d > 0.6) {
      from = 6; speed = Math.max(speed, (d / NET_WORLD) * (BALANCE.tickRate || 60));
      if (speed > (JOIN.hurry ?? 6.6)) { if (taken === side && !far) taken = 0; continue; }
    }
    // 겹쳐 넘긴 화면으로 달려 들어오는 방향. 카메라 쪽에서 오던 동료는 화면 옆 뒤에서 들어온다 (렌즈 앞을 크게 지나지 않게)
    const fx = Math.sin(plan.yaw), fz = Math.cos(plan.yaw);
    let rx = d > 0.01 ? dx / d : 0, rz = d > 0.01 ? dz / d : 0;
    if (rx * fx + rz * fz < 0.1) { rx = -side * fz * 0.94 + fx * 0.34; rz = side * fx * 0.94 + fz * 0.34; }
    plan.join.push({ id: p.id, dx, dz, d, from, speed, rx, rz, cx: 0, cz: 0, cd: 0, x0: p.x, z0: p.z, join: true });
  }
}

/** 비키는 사람: 축하 화면 안(앞 · 곁 · 가까운 뒤)의 상대와, 카메라 앞을 막는 동료. 1부에서 공과 카메라 사이에 선 사람도 */
function pickWalkers(match, plan, ev, cam, fr) {
  const s = match.players[plan.star];
  const joined = new Set(plan.join.map((j) => j.id));
  const fx = Math.sin(plan.yaw), fz = Math.cos(plan.yaw);
  const side = ev.x >= 0 ? 1 : -1;
  const bx = side * (F.halfLength + 1.2), bz = clamp(ev.z, -F.goal.halfWidth, F.goal.halfWidth);
  for (const q of match.players) {
    if (q.id === plan.star || q.state === 'out') continue;
    let ox = 0, oz = 0, from = W.from ?? 14, speed = W.speed ?? 4.4;
    // 1부: 카메라와 그물 속 공 사이를 막는가 (눈높이까지 — 멀리 앞에 선 사람은 카메라가 넘어다본다)
    if (cam && q.id !== plan.star) {
      const lx = bx - cam.x, lz = bz - cam.z, L2 = lx * lx + lz * lz || 1, L = Math.sqrt(L2);
      const t = ((q.x - cam.x) * lx + (q.z - cam.z) * lz) / L2;
      const off = ((q.x - cam.x) * lz - (q.z - cam.z) * lx) / L;
      const eye = cam.y + (0.4 - cam.y) * t;                   // 그 자리에서 공을 보는 선의 높이
      if (t > 0.15 && t < 1.02 && Math.abs(off) < 0.75 && eye < 2.0) {
        const dir = off >= 0 ? 1 : -1, step = 1.35 - Math.abs(off);
        ox += (lz / L) * dir * step; oz += (-lx / L) * dir * step;
        from = 6; speed = Math.max(speed, 4.8);
      }
    }
    const cx = ox, cz = oz;
    if (!joined.has(q.id)) {
      frameOf(s.x, s.z, plan.yaw, plan.dist, q.x + ox, q.z + oz, fr);
      const front = fr.fwd < plan.dist + 0.8;
      const mate = q.team === s.team, edge = Math.max(0, fr.fwd) * plan.half;
      // 골을 내준 골키퍼는 1부 내내 골문 앞에 주저앉아 있다 (골의 그림). 넣은 선수에게 넘어갈 때 그도 비킨다: 겹쳐 넘기면 그 순간에, 옮겨 가면 그 조금 앞부터 걸어서
      if (q.isGK && !plan.far && fr.fwd > plan.dist + 2.5 && !(cx || cz)) from = NET - (W.keeperLead ?? 14);
      const cut = mate && !front && fr.fwd < plan.dist + 5 && Math.abs(Math.abs(fr.lat) - edge) < 0.8;      // 화면 끝에 몸이 반만 걸린 동료
      if (fr.fwd > -1 && fr.fwd < plan.dist + (W.depth ?? 9) && (!mate || front || cut)) {
        const want = edge + (W.margin ?? 0.9);
        const need = want - Math.abs(fr.lat);
        if (need > 0) {
          let dir = fr.lat >= 0 ? 1 : -1;
          let step = Math.min(need, W.max ?? 9);
          const at = (d, st) => [q.x + ox + fz * d * st, q.z + oz - fx * d * st];
          const outside = ([x, z]) => Math.abs(x) > F.halfLength - 0.4 || Math.abs(z) > F.halfWidth + 1;
          if (outside(at(dir, step))) {                        // 울타리 쪽이면 반대로, 그쪽도 멀면 갈 수 있는 데까지
            const other = Math.min(want + Math.abs(fr.lat), W.max ?? 9);
            if (!outside(at(-dir, other)) && other < 7) { dir = -dir; step = other; }
          }
          // 옮겨 가는 동안의 화면은 다 와서보다 넓다: 정한 쪽에 자리가 있으면 몇 걸음 더
          if (!plan.far && !outside(at(dir, step + (W.moving ?? 1.8)))) step += W.moving ?? 1.8;
          ox += fz * dir * step; oz += -fx * dir * step;
        }
      }
    } else if (ox || oz) {                                     // 달려오는 동료가 공을 가리고 있으면 일찍 떠난다
      for (const j of plan.join) if (j.id === q.id) { j.from = 6; j.cx = ox; j.cz = oz; j.cd = Math.hypot(ox, oz); }
      continue;
    }
    let tx = q.x + ox, tz = q.z + oz;
    tx = clamp(tx, -F.halfLength + 0.4, F.halfLength - 0.4); tz = clamp(tz, -F.halfWidth - 1, F.halfWidth + 1);
    const dx = tx - q.x, dz = tz - q.z, d = Math.hypot(dx, dz);
    if (d > 0.25) plan.walk.push({ id: q.id, dx, dz, d, from, speed, cx, cz, cd: Math.hypot(cx, cz), x0: q.x, z0: q.z, join: false });
  }
}
