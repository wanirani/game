// src/gfx/goalview.js — 골 장면의 보기 전용 경기 (골 단계의 그물 · 넣은 선수 토막). gfx/replay.js 가 프레임마다 부른다.
// sim 은 골 단계에 선수의 시계(stateTick)를 멈춰 둔다. 그대로 그리면 축하도 주저앉기도 첫 자세에서 움직이지 않는다.
// 그래서 chars · fx · camera 에는 선수마다 껍데기(Object.create)를 씌운 경기를 준다:
//   시계      축하 · 주저앉기가 처음부터 끝까지 흐른다. 넣은 선수는 공이 그물에 닿으면 팔을 들고, 카메라가 오는 박자에 제 축하를 시작한다
//   깜빡임    무적 표시를 끈다 (골 뒤에는 뜻이 없다)
//   비키기    상대는 축하 화면 밖으로 걸어 나가고 동료 둘은 달려와 선다 (자리는 goalplan.js 가 골의 순간에 한 번 정한다).
//             겹쳐 넘기는 골(plan.far)에서는 공이 든 그물 앞을 아무도 가로지르지 않는다: 공을 가린 사람만 비키고, 나머지는 그림이 넘어가는 순간에 자리를 옮긴다
//   고리      발밑의 고리 · 기력 칸을 걷는다 (goalScene — chars/markers.js). 조종하는 때가 아니다
// 위치는 phaseTick 의 순수 함수다 — 건너뛰기 · 일시정지 · 결정성은 sim 이 정한 그대로 따라온다. sim 의 값은 고치지 않는다.

import { BALANCE } from '../data/index.js';
import { goalPlan, NET } from './goalplan.js';

const TICK = 1 / (BALANCE.tickRate || 60);
const MG = (BALANCE.match && BALANCE.match.goal) || {};
const GS = (BALANCE.feel && BALANCE.feel.goalSeq) || {};
const STOP = MG.netHitStop ?? 10, SLOW = MG.slowmoScale ?? 0.25, SLOW_END = STOP + (MG.slowmoTicks ?? 30);
const TURN = GS.turn || { from: -14, ticks: 28 };       // 넣은 선수가 카메라를 보며 돌아서는 때 (NET 기준 틱)
const RUN_IN_M = 2.4;                                   // 겹쳐 넘긴 화면에서 동료가 달려 들어오는 마지막 거리
const STRIDE_M = 2.3;                                   // 달리는 한 걸음 주기의 거리
const DEFAULT_VIEW = Object.freeze({ x: 0.44, z: -0.9 });

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (k) => { const t = clamp(k, 0, 1); return t * t * (3 - 2 * t); };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** 골 단계의 틱 → 그때까지 세계가 흐른 틱 (정지 → 느린 화면 → 제 속도) */
export function worldOf(pt) {
  if (pt <= STOP) return 0;
  if (pt <= SLOW_END) return (pt - STOP) * SLOW;
  return (SLOW_END - STOP) * SLOW + (pt - SLOW_END);
}

export class GoalView {
  constructor(ctx) {
    this.ctx = ctx;
    this.goal = null;
    this.plan = null;
    this.view = null;
    this.proxies = [];
    this.moves = [];
    this.out = { match: null, alpha: 1 };
  }

  reset() { this.goal = null; this.plan = null; this.view = null; this.proxies.length = 0; this.moves.length = 0; }

  /** 골 단계의 이번 프레임에 볼 경기 { match, alpha }. 자리를 정할 수 없으면 null */
  frame(match, frame) {
    if (this.goal !== match.goal || !this.view) this._cast(match);
    if (!this.plan) return null;
    const alpha = frame && typeof frame.alpha === 'number' ? frame.alpha : 1;
    const pt = match.phaseTick, P = this.plan, ps = match.players;
    const clock = pt <= STOP ? pt * 0.1 : pt - STOP + 1;
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i], q = this.proxies[i];
      if (p.state === 'out') continue;
      q.inv = false; q.ts = pt <= STOP ? 0.1 : 1;
      const m = this.moves[i];
      if (m) { this._walk(q, p, m, pt, clock); continue; }
      q.stateTick = clock;
      if (p.id === P.star) q.yaw = this._starYaw(p, pt), q.pyaw = this._starYaw(p, pt - 1);
    }
    this.out.match = this.view;
    this.out.alpha = alpha;
    return this.out;
  }

  /** 넣은 선수: 공을 보다가 카메라가 떠나는 박자에 그쪽으로 돌아선다 */
  _starYaw(p, pt) {
    const k = smooth((pt - NET - TURN.from) / TURN.ticks);
    return p.yaw + wrap(this.plan.yaw - p.yaw) * k;
  }

  /**
   * 걷거나 달리는 사람. 옮겨 가는 골: from 틱부터 세계 시간으로 d 만큼 간 뒤 선다.
   * 겹쳐 넘기는 골: 1부에서는 공을 가린 사람만 비키고(cd), 그림이 넘어가는 순간 자리를 옮긴다 — 상대는 이미 비켰고, 동료는 몇 걸음 앞에서 달려온다
   */
  _walk(q, p, m, pt, clock) {
    const far = this.plan.far, late = far && pt >= NET;
    if (late && !m.late) { m.late = true; m.at = m.end = -1; m.yaw = m.join ? NaN : Math.atan2(m.dx, m.dz); }
    const D = far && !late ? m.cd : m.d;
    let a, b, ux = 0, uz = 0;
    if (D > 0) { ux = (far && !late ? m.cx : m.dx) / D; uz = (far && !late ? m.cz : m.dz) / D; }
    if (late) {
      const run = m.join ? RUN_IN_M : 0, left = (t) => run - clamp((t - NET) * TICK * m.speed, 0, run), b1 = left(pt), a1 = left(Math.max(NET, pt - 1));
      b = D - b1; a = D - a1;
      q.x = p.x + m.dx - (m.join ? m.rx * b1 : 0); q.z = p.z + m.dz - (m.join ? m.rz * b1 : 0);
      q.px = p.px + m.dx - (m.join ? m.rx * a1 : 0); q.pz = p.pz + m.dz - (m.join ? m.rz * a1 : 0);
      if (m.join) { ux = m.rx; uz = m.rz; }
    } else {
      const w0 = worldOf(m.from);
      b = clamp((worldOf(pt) - w0) * TICK * m.speed, 0, D); a = clamp((worldOf(pt - 1) - w0) * TICK * m.speed, 0, D);
      q.px = p.px + ux * a; q.pz = p.pz + uz * a;
      q.x = p.x + ux * b; q.z = p.z + uz * b;
    }
    if (late || (!far && b > 0)) {                        // 넣은 선수도 이 사람도 골 뒤에 조금 더 미끄러진다: 카메라가 찍는 지금의 그를 기준으로 선다
      const s = this.view.players[this.plan.star], k = late ? 1 : b / D;
      const ex = (s.x - this.plan.x - (p.x - m.x0)) * k, ez = (s.z - this.plan.z - (p.z - m.z0)) * k;
      q.x += ex; q.z += ez; q.px += ex; q.pz += ez;
    }
    const run = (late || b > 0) && b < D - 1e-3;
    if (run) {
      if (m.at < 0) m.at = clock;
      q.state = 'move'; q.sub = null; q.act = null;
      q.vx = ux * m.speed; q.vz = uz * m.speed; q.speed = m.speed; q.moveX = ux; q.moveZ = uz;
      q.sprinting = false; q.hasBall = false;
      q.stride = ((b + 10) / STRIDE_M) % 1;
      q.stateTick = Math.max(0.1, clock - m.at);
      const yaw = Math.atan2(ux, uz), k = late ? 1 : smooth((b * 1.6) / Math.max(1, m.speed * 0.5));
      q.yaw = p.yaw + wrap(yaw - p.yaw) * k; q.pyaw = q.yaw;
      m.end = clock; m.yaw = q.yaw;
      return;
    }
    q.state = p.state; q.sub = p.sub; q.act = p.act;
    q.vx = 0; q.vz = 0; q.speed = 0; q.moveX = 0; q.moveZ = 0; q.stride = p.stride;
    if (b <= 0 && !late) { q.stateTick = clock; q.yaw = p.yaw; q.pyaw = p.pyaw; return; }
    // 닿았다: 동료는 넣은 선수를 보며 환호하고, 상대는 등을 돌린 채 고개를 떨군다
    if (m.end < 0) m.end = clock;
    q.stateTick = Math.max(0.1, clock - m.end);
    if (m.join) {
      const s = this.view.players[this.plan.star], to = Math.atan2(s.x - q.x, s.z - q.z);
      const toCam = this.plan.yaw, y = to + wrap(toCam - to) * 0.35;                 // 등을 보이지 않게 카메라 쪽으로 조금 연다
      const k0 = smooth((clock - 1 - m.end) / 14), k1 = smooth((clock - m.end) / 14), from = Number.isFinite(m.yaw) ? m.yaw : p.yaw;
      q.pyaw = from + wrap(y - from) * k0; q.yaw = from + wrap(y - from) * k1;
    } else { q.yaw = q.pyaw = Number.isFinite(m.yaw) ? m.yaw : p.yaw; }
  }

  _cast(match) {
    this.reset();
    this.goal = match.goal;
    const cam = this.ctx.camera;
    // 카메라가 골 사건에서 정한 자리를 그대로 쓴다. 골 카메라가 없는 자리(시험 시점 · 카메라 없음)에서는 스스로 정한다
    let plan = cam && cam.goalPlan && cam.goalPlan.tick === match.goal.tick ? cam.goalPlan : null;
    if (!plan) { try { plan = goalPlan(match, match.goal, DEFAULT_VIEW, null, { isFar: () => false }); } catch { plan = null; } }
    if (!plan) return;
    this.plan = plan;
    this.moves = match.players.map(() => null);
    for (const w of plan.walk.concat(plan.join)) if (w.d > 0.05) this.moves[w.id] = { ...w, at: -1, end: -1, yaw: NaN, late: false };
    this.view = Object.create(match);
    this.view.goalScene = true;
    this.proxies = match.players.map((p) => (p.state === 'out' ? p : Object.create(p)));
    this.view.players = this.proxies;
  }
}
