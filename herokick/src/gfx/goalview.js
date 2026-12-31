// src/gfx/goalview.js — 골 장면의 보기 전용 경기 (골 단계의 그물 · 넣은 선수 토막). gfx/replay.js 가 프레임마다 부른다.
//# allFunctionsCalledOnLoad
// sim 은 골 단계에 선수의 시계(stateTick)를 멈춰 둔다. 그대로 그리면 축하도 주저앉기도 첫 자세에서 움직이지 않는다.
// 그래서 chars · fx · camera 에는 선수마다 껍데기(shell.js)를 씌운 경기를 준다:
//   시계      축하 · 주저앉기가 처음부터 끝까지 흐른다. 넣은 선수는 공이 그물에 닿으면 팔을 들고, 카메라가 오는 박자에 제 축하를 시작한다
//   깜빡임    무적 표시를 끈다 (골 뒤에는 뜻이 없다)
//   비키기    상대는 축하 화면 밖으로 걸어 나가고 동료 둘은 달려와 선다 (자리는 goalplan.js 가 골의 순간에 한 번 정한다).
//             겹쳐 넘기는 골(plan.far)에서는 공이 든 그물 앞을 아무도 가로지르지 않는다: 공을 가린 사람만 비키고, 나머지는 그림이 넘어가는 순간에 자리를 옮긴다
//   고리      발밑의 고리 · 기력 칸을 걷는다 (goalScene — chars/markers.js). 조종하는 때가 아니다
// 위치는 phaseTick 의 순수 함수다 — 건너뛰기 · 일시정지 · 결정성은 sim 이 정한 그대로 따라온다. sim 의 값은 고치지 않는다.

import { BALANCE } from '../data/index.js';
import { goalPlan, NET, CELEB } from './goalplan.js';
import { Shell, ACTING, STAGED } from './shell.js';
import { HUG, FIVE, hugTurn, fiveTurn, starKind, sceneOf, setRun, suitRun, nearOf, hugOf, fiveOf, hugWear, apart, joinAt } from './chars/party.js';
import { LEG, joyOf, newWay, pickWay, turnWay, stayWay, onWay, slant } from './chars/joy.js';

const TICK = 1 / (BALANCE.tickRate || 60);
const MG = (BALANCE.match && BALANCE.match.goal) || {};
const GS = (BALANCE.feel && BALANCE.feel.goalSeq) || {};
const STOP = MG.netHitStop ?? 10, SLOW = MG.slowmoScale ?? 0.25, SLOW_END = STOP + (MG.slowmoTicks ?? 30);
const TURN = GS.turn || { from: -14, ticks: 28 };       // 넣은 선수가 카메라를 보며 돌아서는 때 (NET 기준 틱)
const RUN_IN_M = 2.4;                                   // 겹쳐 넘긴 화면에서 동료가 달려 들어오는 마지막 거리
const STRIDE_M = 2.3;                                   // 달리는 한 걸음 주기의 거리
const HUG_NEAR = 1.6, HUG_BY = 196;                      // 동료 둘이 안는 골: 자리의 사이 m 이하 · 둘 다 이 틱 전에 도착
const SKEW = 0.4;
const IN_VIEW = 0.76, ARC = 7 * Math.PI / 180;           // 걸어가도 넘지 않는 화면 너비의 절반의 몫 (한도는 .85: 그 끝에서는 카메라 가까이 온 몸이 화면 가에 걸려 조금 앞에서 선다) · 축하 카메라가 옆으로 도는 각
const ARMS_M = 1.98;                                    // 넣은 선수의 가운데에서 가까운 동료의 가운데까지 화면 옆으로 (팔을 다 벌려도 손끝이 얼굴에 걸리지 않게)
const APART = 0.6, LATER = 12;                          // 달려오는 두 사람의 몸 사이 m 의 최소 · 그래도 겹치면 둘째가 늦게 떠나는 틱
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
    this.real = null;         // 진짜 선수들: 자리는 이들에게서 센다 (넣은 선수의 껍데기는 세리머니로 걸어간다)
    this.proxies = [];
    this.shells = [];         // 경기와 선수의 껍데기 (그림마다 진짜 값을 다시 옮긴다)
    this.moves = [];
    this.hug = null;          // 안는 두 사람 { at 안기 시작하는 틱, ticks 안고 있는 틱 } | null (party.js 의 hugOf)
    this.way = newWay();      // 넣은 선수가 달려 들어와 서는 길 (chars/joy.js)
    this.lane = 1;            // 동료가 모이는 쪽 (카메라에서 본 왼쪽 −1 · 오른쪽 1)
    this.out = { match: null, alpha: 1 };
  }

  reset() { this.hug = null; this.way.clip = ''; this.goal = null; this.plan = null; this.view = null; this.proxies.length = 0; this.shells.length = 0; this.moves.length = 0; }

  /** 골 단계의 이번 프레임에 볼 경기 { match, alpha }. 자리를 정할 수 없으면 null */
  frame(match, frame) {
    if (this.goal !== match.goal || !this.view) this._cast(match);
    if (!this.plan) return null;
    for (let i = 0; i < this.shells.length; i++) this.shells[i].renew();
    const alpha = frame && typeof frame.alpha === 'number' ? frame.alpha : 1;
    const pt = match.phaseTick, P = this.plan, ps = match.players;
    this.real = ps;
    const clock = pt <= STOP ? pt * 0.1 : pt - STOP + 1;
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i], q = this.proxies[i];
      if (p.state === 'out') continue;
      q.inv = false; q.ts = pt <= STOP ? 0.1 : 1;
      const m = this.moves[i];
      if (m && m.run) { this._join(q, p, m, pt, clock); continue; }
      if (m) { this._walk(q, p, m, pt, clock); continue; }
      q.stateTick = p.id === P.star && pt >= NET ? pt : clock;      // 넣은 선수의 축하는 화면이 넘어간 틱에서 센다 (도전 모드의 구장과 같다)
      if (p.id === P.star) { q.yaw = this._starYaw(p, pt); q.pyaw = this._starYaw(p, pt - 1); q.cheer = P.own && pt >= NET ? 'star' : null; this._cele(q, p, pt); }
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
   * 넣은 선수의 축하: 겹쳐 넘기는 골은 넘어간 순간부터 몇 걸음을 달려 들어와 제자리에 서고(카메라가 보는 자리는 그대로다), 옮겨 가는 골은 선 자리에서 한다.
   * 옆으로 걷거나 미끄러지는 것만 자리를 떠나며, 화면 너비의 절반의 IN_VIEW 에 닿기 전에 선다
   */
  _cele(q, p, pt) {
    const P = this.plan, move = P.move, J = move && joyOf(move.clip), W = this.way;
    if (P.own || pt < NET || !J) return;
    const k = pt - NET;
    if (P.far) q.tp = !W.clip;                                 // 넘어간 그림의 첫 자세는 섞지 않는다
    if (W.clip !== move.clip) {
      const h = LEG[p.id], yaw = P.yaw + this.lane * slant(move.clip);
      if (!P.far) {
        const off = slant(move.clip) + ARC, side = IN_VIEW * P.half, best = P.yaw - this.lane * slant(move.clip);
        stayWay(W, move.clip, h, 0, 0, P.yaw, best, (side * P.dist * 0.97) / (Math.sin(off) + side * Math.cos(off)));      // 옆으로 간 거리 ≤ 그 깊이에서의 화면의 절반 × IN_VIEW
      } else if (W.clip) turnWay(W, move.clip, k, P.x, P.z, yaw);
      else pickWay(W, move.clip, h, P.x, P.z, P.yaw, this.lane, nearOf(this.moves.map((m) => m && m.run), NET, this.hug));
    }
    if (P.far) onWay(q, W, k, p.x - P.x, p.z - P.z);
    else { const y = q.yaw, y1 = q.pyaw; onWay(q, W, k, p.x, p.z); q.yaw += y - P.yaw; q.pyaw += y1 - P.yaw; }      // 돌아서던 몸에 이어서
  }

  /** 비키는 사람(상대 · 공을 가린 동료): from 틱부터 세계 시간으로 d 만큼 간 뒤 선다. 겹쳐 넘기는 골은 1부에서 공을 가린 사람만 비키고(cd), 그림이 넘어가는 순간 자리를 옮긴다 */
  _walk(q, p, m, pt, clock) {
    const far = this.plan.far, late = far && pt >= NET;
    if (late && !m.late) { m.late = true; m.end = -1; m.yaw = Math.atan2(m.dx, m.dz); }
    const D = far && !late ? m.cd : m.d;
    let a = D, b = D, ux = 0, uz = 0;
    if (D > 0) { ux = (far && !late ? m.cx : m.dx) / D; uz = (far && !late ? m.cz : m.dz) / D; }
    if (!late) { const w0 = worldOf(m.from); b = clamp((worldOf(pt) - w0) * TICK * m.speed, 0, D); a = clamp((worldOf(pt - 1) - w0) * TICK * m.speed, 0, D); }
    q.px = p.px + ux * a; q.pz = p.pz + uz * a; q.x = p.x + ux * b; q.z = p.z + uz * b;
    if (late || (!far && b > 0)) this._drift(q, p, m, late ? 1 : b / D);
    if (!late && b > 0 && b < D - 1e-3) {
      if (m.at < 0) m.at = clock;
      q.state = 'move'; q.sub = null; q.act = null; q.cheer = null;
      q.vx = ux * m.speed; q.vz = uz * m.speed; q.speed = m.speed; q.moveX = ux; q.moveZ = uz;
      q.sprinting = false; q.hasBall = false;
      q.stride = ((b + 10) / STRIDE_M) % 1;
      q.stateTick = Math.max(0.1, clock - m.at);
      q.yaw = p.yaw + wrap(Math.atan2(ux, uz) - p.yaw) * smooth((b * 1.6) / Math.max(1, m.speed * 0.5)); q.pyaw = q.yaw;
      m.end = clock; m.yaw = q.yaw;
      return;
    }
    this._stand(q, p);
    if (b <= 0 && !late) { q.stateTick = clock; q.yaw = p.yaw; q.pyaw = p.pyaw; return; }
    if (m.end < 0) m.end = clock;                          // 닿았다: 등을 돌린 채 고개를 떨군다
    q.stateTick = Math.max(0.1, clock - m.end);
    q.yaw = q.pyaw = Number.isFinite(m.yaw) ? m.yaw : p.yaw;
  }

  /** 넣은 선수도 이 사람도 골 뒤에 조금 더 미끄러진다: 카메라가 찍는 지금의 넣은 선수를 기준으로 선다 (k 는 그 몫) */
  _drift(q, p, m, k) {
    const s = this.real[this.plan.star], ex = (s.x - this.plan.x - (p.x - m.x0)) * k, ez = (s.z - this.plan.z - (p.z - m.z0)) * k;
    q.x += ex; q.z += ez; q.px += ex; q.pz += ez;
  }

  _stand(q, p) {
    q.state = p.state; q.sub = p.sub; q.act = p.act;
    q.vx = 0; q.vz = 0; q.speed = 0; q.moveX = 0; q.moveZ = 0; q.stride = p.stride;
    q.cheer = null; q.cheerK = undefined;
  }

  /** 달려와 서는 동료. 옮겨 가는 골은 제자리에서 세계 시간으로, 겹쳐 넘기는 골은 넘어간 뒤 몇 걸음 앞에서 달려온다 (길과 멈춤 · 포옹은 party.js) */
  _join(q, p, m, pt, clock) {
    const far = this.plan.far, t = far ? pt : worldOf(pt), dt = far ? 1 : t - worldOf(pt - 1), R = m.run;
    if (far ? pt < NET : t <= R.t0) {
      if (far && m.cd > 0) { this._walk(q, p, m, pt, clock); return; }
      this._stand(q, p); q.stateTick = clock; q.x = p.x; q.z = p.z; q.px = p.px; q.pz = p.pz; q.yaw = p.yaw; q.pyaw = p.pyaw;
      return;
    }
    joinAt(q, p, R, t, this.hug, dt);
    if (far) { q.tp = !m.in; m.in = true; }                    // 넘어간 그림의 첫 자세는 섞지 않는다
    q.cheerNo = this.star;
    const s = this.real[this.plan.star], k = far ? 1 : clamp(1 - Math.hypot(q.x - R.x, q.z - R.z) / R.D, 0, 1);
    const ex = (s.x - this.plan.x) * k + (far ? 0 : (p.x - m.x0) * (1 - k)), ez = (s.z - this.plan.z) * k + (far ? 0 : (p.z - m.z0) * (1 - k));
    q.x += ex; q.z += ez; q.px += ex; q.pz += ez;
  }

  /**
   * 달려오는 둘의 자리와 길. 안는 차례이고 자리가 가까우면 두 자리 사이에서 만나 안는다.
   * 두 길이 엇갈려 몸이 겹치면 자리를 바꾸고, 그래도 겹치면 둘째가 조금 늦게 떠난다
   */
  _pair(match) {
    const far = this.plan.far, C = this.plan.yaw, J = this.plan.join.map((w) => this.moves[w.id]).filter(Boolean), px = this.plan.x, pz = this.plan.z;
    this.star = match.cfg ? starKind(match, this.plan.star, this.plan.move) : -1;
    if (!J.length) return;
    const X = J.map((m) => [m.x0 + m.dx, m.z0 + m.dz]), gap = J.length > 1 ? Math.hypot(X[1][0] - X[0][0], X[1][1] - X[0][1]) : 9;
    const five = fiveTurn(match, this.plan.star, this.plan.move), near = J.length > 1 && (hugTurn(match, this.plan.move) || five) && gap <= HUG_NEAR && gap >= HUG.gap, scene = sceneOf(match, this.plan.star), wide = five ? FIVE.gap : HUG.gap;
    this.lane = Math.sin(Math.atan2(X[J.length - 1][0] - px, X[J.length - 1][1] - pz) - C) >= 0 ? 1 : -1;
    // 안는 두 사람이 마주 보는 축: 둘째가 달려온 쪽 그대로 품에 든다. 다만 화면에서 겹쳐 보이지 않게 옆에서 SKEW 까지만
    const axis = (from) => {
      const mx = (X[0][0] + X[1][0]) / 2, mz = (X[0][1] + X[1][1]) / 2, to = Math.atan2(mx - from[0], mz - from[1]), side = C + (wrap(to - C) > 0 ? Math.PI / 2 : -Math.PI / 2);
      return { mx, mz, a: side + clamp(wrap(to - side), -SKEW, SKEW) };
    };
    // 넣은 선수가 벌린 팔 밖으로: 화면에서 가까운 동료의 얼굴이 손끝 밖에 오게 옆으로 민다. 바깥 동료가 화면을 벗어나지 않는 만큼만
    const fx = Math.sin(C), fz = Math.cos(C), latOf = (x, z) => (x - px) * fz - (z - pz) * fx, edge = this.plan.half * (this.plan.dist + 1.5) * 0.92 - 0.3;
    const clear = (d, r) => { const l = latOf(d.x, d.z), way = l >= 0 ? 1 : -1, k = clamp(Math.min(ARMS_M + r - l * way, edge - l * way - r), 0, 1.1) * way * room; d.x += fz * k; d.z -= fx * k; };
    const at = { x: 0, z: 0 }; let room = 1;
    const plan = (swap, later, hug) => {
      const ax = hug ? axis(far ? [X[swap ? 0 : 1][0] - J[1].rx * RUN_IN_M, X[swap ? 0 : 1][1] - J[1].rz * RUN_IN_M] : [J[1].x0, J[1].z0]) : null;
      if (ax) { at.x = ax.mx; at.z = ax.mz; clear(at, Math.abs(Math.sin(ax.a - C)) * wide * 0.5); ax.mx = at.x; ax.mz = at.z; }
      const S = J.map((m, k) => {
        const i = swap ? 1 - k : k;
        at.x = X[i][0]; at.z = X[i][1]; if (!hug) clear(at, 0);
        let x = at.x, z = at.z, to = Math.atan2(px - x, pz - z), open = to + wrap(C - to) * 0.35;              // 등을 보이지 않게 카메라 쪽으로 조금 연다
        let yaw = open;
        if (hug) { const g = (k ? -0.5 : 0.5) * wide; x = ax.mx + Math.sin(ax.a) * g; z = ax.mz + Math.cos(ax.a) * g; yaw = k ? ax.a : ax.a + Math.PI; }
        const s = { x, z, yaw, open, k };
        return setRun(suitRun(match, s, m.id), far ? [x - m.rx * RUN_IN_M, z - m.rz * RUN_IN_M] : [m.x0, m.z0], (far ? NET : worldOf(m.from)) + (k ? later : 0), m.speed, !far);
      });
      const H = hug ? five ? fiveOf(S[0], S[1]) : hugOf(S[0], S[1], scene.ticks, far ? NET + CELEB : worldOf(NET + CELEB)) : null;
      return { S, H, d: S.length > 1 ? apart(S[0], S[1], H) : 9 };
    };
    let best = null;
    for (const [hug, k] of near ? [[true, 1], [true, 0.5], [true, 0], [false, 1]] : [[false, 1]]) {      // 멀리 돌아 늦으면 덜 밀고라도 안는다
      room = k;
      for (const [swap, later] of J.length > 1 ? [[0, 0], [1, 0], [0, LATER], [1, LATER]] : [[0, 0]]) {
        const c = plan(swap, later, hug);
        if (c.H && c.H.at > (far ? HUG_BY : worldOf(HUG_BY))) continue;
        if (!best || c.d > best.d + 0.05) best = c;
        if (best.d >= APART) break;
      }
      if (best && best.d >= APART) break;
    }
    J.forEach((m, k) => { m.run = best.S[k]; });
    this.hug = best.H;
    if (best.H) hugWear(match, best.S[0], this.plan.join[0].id, best.S[1], this.plan.join[1].id, C);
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
    for (const w of plan.walk.concat(plan.join)) if (w.d > 0.05 || w.join) this.moves[w.id] = { ...w, at: -1, end: -1, yaw: NaN, late: false, in: false };
    this._pair(match);
    const put = (src, more, own) => { const h = new Shell(src, more); this.shells.push(h); return h.wear(own); };
    this.proxies = match.players.map((p) => (p.state === 'out' ? p : put(p, ACTING, null)));
    this.view = put(match, STAGED, { goalScene: true, players: this.proxies });
  }
}
