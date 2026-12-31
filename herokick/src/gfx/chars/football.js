// src/gfx/chars/football.js — 축구 몸짓을 고르는 곳 (그림 전용). 담당 gfx-chars.
//# allFunctionsCalledOnLoad
// sim 은 읽기만 한다: 어디를 보며 뛰는지(공을 보며 물러나기 · 옆걸음), 어깨를 맞대는지, 몸을 속이는지, 넘어진 선수를 넘는지,
// 급하게 꺾는지, 공을 달라고 손을 드는지를 sim 의 자리 · 속도로 정한다. 섞기 · 덧입히기는 motion.js 와 animmap.js 가 한다.
// 난수를 쓰지 않는다: 같은 경기는 언제나 같은 몸짓이다 (선수 번호와 경기 틱으로만 고른다).

import { BALANCE as B } from '../../data/index.js';

const PI = Math.PI;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smoothstep = (a, b, x) => { const u = clamp((x - a) / (b - a || 1), 0, 1); return u * u * (3 - 2 * u); };
const wrap = (a) => a - 2 * PI * Math.floor((a + PI) / (2 * PI));
const hyp2 = (x, y) => Math.sqrt(x * x + y * y);
const FREE = (p) => p.state === 'idle' || p.state === 'move';

export const FOOT = Object.freeze({
  /**
   * 공을 보며 움직이기: 사람이 조종하지 않는 선수가 천천히 움직일 때 몸은 가는 쪽이 아니라 공을 본다 (골키퍼 · 물러나는 수비 · 자리를 고치는 동료).
   * [빠르기 m/s] 이보다 빠르면 가는 쪽을 보고 뛴다 (hyst 만큼 더 빨라져야 푼다). near = 수비가 물러나며 막는 거리 m
   * omega · vmax = 돌아보는 용수철, backOmega · backMax = 가는 쪽으로 되돌아갈 때 (rad/s)
   */
  face: Object.freeze({ gk: 4.2, foe: 4.2, near: 9, far: 2.6, loose: 9, hyst: 0.9, minBall: 0.6, omega: 11, vmax: 9, backOmega: 16, backMax: 14,
    // 공이 이 각(rad)보다 옆으로 가면 돌기 시작해 done 까지 돈다: 서서 · 걸으며. 그 사이는 머리만 공을 따라간다 (몸이 늘 조금씩 돌면 디딘 발이 쓸린다)
    slack: Object.freeze([0.9, 0.62]), done: 0.05 }),
  /** 어깨 몸싸움: 두 상대가 r m 안에서 나란히 v m/s 보다 빨리 가면 서로 어깨를 민다 (공에서 ball m 안) */
  jostle: Object.freeze({ r: Object.freeze([1.25, 0.85]), v: 1.4, ball: 3.0, tau: 0.09 }),
  /** 몸 속임: 공을 몰고 가는데 상대가 앞(거리 near m, 각 arc)을 막으면 어깨를 한쪽으로 떨궜다가 반대로 — len 틱, 다음은 gap 틱 뒤 */
  feint: Object.freeze({ near: Object.freeze([1.5, 3.4]), arc: 0.75, v: Object.freeze([2.4, 7.5]), len: 30, gap: 110, cut: 18 }),
  /** 넘기: 앞에 미끄러지거나 누운 몸이 t 초 안에 · 옆으로 side m 안이면 뛰어넘는다 (len 틱에 클립 [0, end]) */
  hop: Object.freeze({ v: 3.4, t: Object.freeze([0.08, 0.3]), side: 0.6, len: 34, end: 0.62 }),
  /**
   * 급하게 꺾기: 속도 v 이상에서 가려는 쪽이 지금 가는 쪽과 angle 보다 벌어진 채 sure 틱을 가면 진짜로 꺾는 것이다 (스틱이 한 틱 튄 것 · AI 의 망설임은 아니다).
   * 걸음 섞임 **위에 얹는 층**이다 (motion.js 의 _cut): 클립의 clip 초를 play 틱에 — 버티는 순간이 몸이 멎는 틱에 온다.
   * 적어도 min 틱은 하고, 새 쪽으로 off 를 넘으면 달리기로 녹아 나온다. rest = 다시 꺾기까지. into · out = 층이 들고 나는 초 (급정지 턴은 몸이 이미 한 틱에 19° 를 도니 turn 초에 걸쳐), phase = 밀어낸 바깥발에서 이어지는 걸음 위상
   */
  cut: Object.freeze({ v: 3.4, angle: 1.95, sure: 0, min: 8, play: 15, off: 1.6, rest: 12, into: 0.08, turn: 0.2, out: 0.17, phase: 0.68, clip: Object.freeze([0, 0.3]) }),
  /** 달리다 멈추기: 스틱을 놓았는데 아직 v m/s 보다 빠르면 앞에 나오는 발로 버티고 주저앉았다 선다 — 걸음 위의 층 (cut 과 같은 칸). play 틱에 클립 [0, end], into = 드는 초 */
  brake: Object.freeze({ v: 3.4, play: 33, end: 0.55, into: 0.09, out: 0.24, again: 1.2 }),
  /** 공 달라고 손들기: 팀마다 gap 틱에 한 명, 공 가진 동료에게서 dist m 사이 · 둘레 open m 안에 상대가 없을 때 */
  call: Object.freeze({ gap: 210, len: 72, dist: Object.freeze([5, 22]), open: 2.6 }),
  /** 지친 몸: 서 있은 지 이만큼(틱) 지나면 무릎에 손을 짚는다 */
  tired: 24,
});

const down = (q) => q.state === 'slide' || ((q.state === 'down' || q.state === 'launched') && q.y < 0.25);

/** 공을 보며 움직일 방향(rad). 아니면 NaN. on = 지난 프레임에 그러고 있었나 */
export function faceYaw(p, match, on) {
  if (!match || match.phase !== 'play' || p.ctrl >= 0 || p.hasBall || p.scripted || p.grounded === false || !FREE(p) || p.cutback > 0) return NaN;
  const F = FOOT.face, b = match.ball, dx = b.x - p.x, dz = b.z - p.z, d = hyp2(dx, dz);
  if (d < F.minBall) return NaN;
  const own = b.owner >= 0 ? match.players[b.owner] : null, foe = !!own && own.team !== p.team;
  if (!p.isGK && !own && (b.lastTouchTeam === p.team || d < F.loose)) return NaN;   // 우리 편이 보낸 공 · 가까운 빈 공을 받으러 가는 중: sim 의 방향 그대로 (한 번에 차기가 돌아서며 시작하지 않게)
  const lim = p.isGK ? F.gk : foe && d < F.near ? F.foe : F.far;
  const pl = match.core && match.core.pl ? match.core.pl[p.id] : null, top = on ? lim + F.hyst : lim;
  if (hyp2(p.vx || 0, p.vz || 0) > top || (pl && hyp2(pl.tvx || 0, pl.tvz || 0) > top)) return NaN;   // 뛰기 시작하면 첫 틱부터 가는 쪽을 본다 (옆걸음으로 속도를 올리지 않는다)
  return Math.atan2(dx, dz);
}

/** 우리 골문으로 오는 필살 슛 앞의 골키퍼: 자리를 옮기는 동안에도 등을 돌리지 않는다. 가까워지면 찬 사람 쪽을 본 채로 맞는다 (코앞의 공을 따라 휙 돌지 않게) */
function shotYaw(p, match, b, up) {
  const S = b.sp, by = S && S.by >= 0 ? match.players[S.by] : null;
  if (!by || by.team === p.team) return NaN;
  const d = hyp2(b.x - p.x, b.z - p.z), w = clamp((d - 1.5) / 3, 0, 1), side = (q) => clamp(wrap(Math.atan2(q.x - p.x, q.z - p.z) - up), -1.1, 1.1), far = side(by);
  return up + far + (d > 0.6 ? side(b) - far : 0) * w;
}

/**
 * 골키퍼의 보이는 방향 (NaN = sim 그대로). sim 의 몸 날리기 L · R 은 골문을 등진 방향 기준인데 p.yaw 는 걷던 쪽 그대로라,
 * 옆으로 걷다가 날리면 엉뚱한 쪽으로 누웠다 — 날리는 동안은 경기장 쪽을, 안고 있을 때 · 던질 때는 줄 동료를 본다
 */
export function keeperYaw(p, match) {
  if (!p.isGK || !match) return NaN;
  const up = match.teams[p.team].dir > 0 ? PI / 2 : -PI / 2, b = match.ball;
  if (b.mode === 'special' && (p.state === 'idle' || p.state === 'move')) return shotYaw(p, match, b, up);
  if (p.state === 'gkDive') return p.sub === 'C' && hyp2(b.x - p.x, b.z - p.z) > 0.8 && b.owner !== p.id ? Math.atan2(b.x - p.x, b.z - p.z) : up;
  if (p.state === 'gkHold') { const q = throwMate(match, p); return q ? up + clamp(wrap(Math.atan2(q.x - p.x, q.z - p.z) - up), -1, 1) : up; }      // 안고 있을 때는 경기장 쪽에서 57° 안: 길게 찰 때 등 뒤에서 휙 돌지 않는다
  if (p.state === 'kick' && (p.sub === 'gkThrow' || p.sub === 'gkPunt') && p.act && p.act.tx !== undefined) return Math.atan2(p.act.tx - p.x, p.act.tz - p.z);
  return NaN;
}

/** 넘어진 · 미끄러지는 몸을 넘을 때인가 (달리는 선수 앞 t 초 안) */
export function hopNow(p, match) {
  const H = FOOT.hop, vx = p.vx || 0, vz = p.vz || 0, v = hyp2(vx, vz);
  if (v < H.v || !match) return false;
  const ux = vx / v, uz = vz / v;
  for (let qI = 0, qS = match.players; qI < qS.length; qI++) { const q = qS[qI];
    if (q === p || !down(q)) continue;
    const dx = q.x - p.x, dz = q.z - p.z, al = dx * ux + dz * uz;
    if (al < 0.1 || al > 3.2) continue;
    const rv = v - ((q.vx || 0) * ux + (q.vz || 0) * uz);          // 다가가는 빠르기 (미끄러져 오는 몸은 더 빨리 만난다)
    const t = al / Math.max(1, rv);
    if (t < H.t[0] || t > H.t[1]) continue;
    const sx = dx + (q.vx || 0) * t - vx * t, sz = dz + (q.vz || 0) * t - vz * t;   // 만나는 순간의 옆 거리
    if (Math.abs(sx * uz - sz * ux) < H.side) return true;
  }
  return false;
}

/** 힘껏 달리다 멈추려는가 (스틱을 놓았다) */
export function stopNow(p) {
  const mx = p.moveX || 0, mz = p.moveZ || 0;
  return mx * mx + mz * mz < 0.01 && hyp2(p.vx || 0, p.vz || 0) > FOOT.brake.v && !p.hasBall && p.grounded !== false;
}

/** 달리다 급히 꺾는가 → +1 왼쪽 · −1 오른쪽 · 0 아님 (가려는 쪽 = 스틱). slow = 이미 꺾으려던 참: 버티느라 느려졌어도 가려는 쪽이 그대로인지만 본다 */
export function cutSide(p, slow = false) {
  const C = FOOT.cut, vx = p.vx || 0, vz = p.vz || 0, mx = p.moveX || 0, mz = p.moveZ || 0;
  if (hyp2(vx, vz) < (slow ? 1 : C.v) || mx * mx + mz * mz < 0.25 || (p.hasBall && !(p.cutback > 0))) return 0;   // 공을 몰 때는 둥글게 돈다 (급정지 턴만)
  const d = wrap(Math.atan2(mx, mz) - Math.atan2(vx, vz));
  return Math.abs(d) < C.angle ? 0 : d > 0 ? 1 : -1;
}

/** 공을 달라고 손을 드는 차례이면 손짓의 시각(초), 아니면 −1 */
export function callTime(p, match) {
  const C = FOOT.call, b = match.ball;
  if (match.phase !== 'play' || p.isGK || p.hasBall || p.ctrl >= 0 || !FREE(p) || b.owner < 0) return -1;
  const own = match.players[b.owner];
  if (!own || own.team !== p.team) return -1;
  const tick = match.tick + p.team * 97, k = Math.floor(tick / C.gap), t = tick - k * C.gap;
  if (t >= C.len) return -1;
  // 그 창의 차례: 번호를 틱 창으로 돌린다 (팀마다 다섯 자리)
  const slot = p.id % 5;
  if (((k * 3 + p.team) % 4) + 1 !== slot) return -1;
  const d = hyp2(own.x - p.x, own.z - p.z);
  if (d < C.dist[0] || d > C.dist[1]) return -1;
  for (let i = 0, L = match.players; i < L.length; i++) { const q = L[i]; if (q.team !== p.team && hyp2(q.x - p.x, q.z - p.z) < C.open) return -1; }
  return t / 60;
}

/** 골키퍼가 던져 줄 동료 (sim 의 openMate 와 같은 잣대: 둘레가 빈 가장 가까운 동료). 없으면 null */
export function throwMate(match, gk) {
  let best = null, bd = B.gk.throwBall.maxDist;
  for (let qI = 0, qS = match.players; qI < qS.length; qI++) { const q = qS[qI];
    if (q.team !== gk.team || q === gk || q.state === 'out') continue;
    const d = hyp2(q.x - gk.x, q.z - gk.z);
    if (d > bd) continue;
    let open = true;
    for (let i = 0, L = match.players; i < L.length; i++) { const o = L[i]; if (o.team !== gk.team && hyp2(o.x - q.x, o.z - q.z) < B.gk.openRadius) { open = false; break; } }
    if (open) { best = q; bd = d; }
  }
  return best;
}

/** 배우 하나의 이어지는 몸짓 (어깨 몸싸움 · 몸 속임)의 세기 */
export class Football {
  constructor() { this.reset(); }

  reset() { this.near = 1; this.ct = -1e9; this.cu = 1; this.cw = 0; this.cs = 1; this.cb = false; this.jw = 0; this.js = 1; this.ft = -1e9; this.fs = 1; this.fw = 0; this.fu = 0; }

  /** sim 자리로 세기를 고친다. yaw = 보이는 몸 방향, dt = sim 시간(초) */
  update(p, match, yaw, dt) {
    const J = FOOT.jostle, c = Math.cos(yaw), s = Math.sin(yaw), v = hyp2(p.vx || 0, p.vz || 0), b = match.ball;
    let want = 0;
    const can = match.phase === 'play' && p.grounded !== false && (FREE(p) || p.state === 'charge');
    if (can && v > J.v && hyp2(b.x - p.x, b.z - p.z) < J.ball) {
      let bd = J.r[0];
      for (let qI = 0, qS = match.players; qI < qS.length; qI++) { const q = qS[qI];
        if (q.team === p.team || q.grounded === false || !(FREE(q) || q.state === 'charge')) continue;
        const dx = q.x - p.x, dz = q.z - p.z, d = hyp2(dx, dz);
        if (d >= bd || hyp2(q.vx || 0, q.vz || 0) < 0.6) continue;
        const lx = dx * c - dz * s, lz = dx * s + dz * c;
        if (Math.abs(lx) < Math.abs(lz) * 0.7) continue;                        // 옆에 나란히 있을 때만
        bd = d; this.js = lx > 0 ? 1 : -1;
        want = smoothstep(J.r[0], J.r[1], d);
      }
    }
    this.jw += (want - this.jw) * (dt > 0 ? 1 - Math.exp(-dt / J.tau) : 0);
    if (p.hasBall) {                                                              // 가장 가까운 상대가 선 쪽 (+1 왼쪽). 막아서는 드리블이 그쪽 팔을 뻗는다
      let nd = 5;
      for (let qI = 0, qS = match.players; qI < qS.length; qI++) { const q = qS[qI];
        const dx = q.x - p.x, dz = q.z - p.z, d = hyp2(dx, dz);
        if (q.team !== p.team && d < nd) { const lx = dx * c - dz * s; nd = d; if (Math.abs(lx) > 0.25) this.near = lx > 0 ? 1 : -1; }
      }
    }
    // 몸 속임
    const F = FOOT.feint, tick = match.tick;
    if (tick < this.ft) this.ft = -1e9;                                           // 새 경기 · 되감기
    if (tick < this.ct) this.ct = -1e9;
    // 공을 몰다 급정지 턴: 발바닥으로 끌며 도는 드리블(dr_drag)이 이 시계를 본다 (motion.js 의 _ballFoot)
    const cb = p.cutback > 0 && !!p.hasBall;
    if (cb && !this.cb) { this.ct = tick; this.cs = wrap(Math.atan2(p.moveX || 0, p.moveZ || 0) - yaw) >= 0 ? -1 : 1; }      // 도는 쪽의 바깥 발로 끈다
    this.cb = cb; this.cu = Math.min(1, (tick - this.ct) / F.cut);
    this.cw += ((can && p.hasBall && this.cu < 1 ? 1 : 0) - this.cw) * (dt > 0 ? 1 - Math.exp(-dt / 0.035) : 0);
    let u = (tick - this.ft) / F.len;
    if (can && p.hasBall && p.state !== 'charge' && u > F.gap / F.len && v > F.v[0] && v < F.v[1] && !(p.cutback > 0) && this.jw < 0.2) {
      for (let qI = 0, qS = match.players; qI < qS.length; qI++) { const q = qS[qI];
        if (q.team === p.team || q.isGK || !(FREE(q))) continue;
        const dx = q.x - p.x, dz = q.z - p.z, d = hyp2(dx, dz);
        if (d < F.near[0] || d > F.near[1]) continue;
        const a = wrap(Math.atan2(dx, dz) - yaw);
        if (Math.abs(a) > F.arc) continue;
        this.ft = tick; this.fs = a >= 0 ? 1 : -1; u = 0;                       // 상대가 선 쪽으로 속이고 반대로 빠진다
        break;
      }
    }
    const on = can && p.hasBall && u >= 0 && u < 1 ? 1 : 0;
    this.fw += (on - this.fw) * (dt > 0 ? 1 - Math.exp(-dt / 0.05) : 0);
    if (on) this.fu = u;
  }
}

/** 급정지 턴의 틱 (sim 의 cutback) */
export const CUTBACK_TICKS = B.player.turn.cutbackTicks || 10;
