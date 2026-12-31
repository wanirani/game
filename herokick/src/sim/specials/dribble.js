// src/sim/specials/dribble.js — 필살 돌파 다섯 가지 (GDD 9.4, ARCHITECTURE 14.5 (마) · 20.3 · 20.6절).
//# allFunctionsCalledOnLoad
//
//   dash  무적 돌진      16 m/s · 8 m, 조향 1.2 rad/s. 경로 1 m 의 상대 균형 45 · 옆 6 + 위 3. 방벽에 막히면 30틱 휘청 · 공 흘림
//   whirl 회오리         6 m/s 조종. 2.6 m 안 상대를 3 m/s 로 끌고 1.6 m 안이면 위 8 · 바깥 3 (균형 60, 한 명당 한 번)
//   blink 순간이동       스틱 쪽 7.5 m (다른 선수와 0.8 m 떨어진 가장 가까운 자리). 도착 뒤 10틱 무적. 출발점에 30틱 잔상(decoy)
//   ride  탈것 돌진      12 m/s · 회전 1.6 rad/s, 반경 1.3 m 균형 70 · 7 + 위 4. B = 내리며 슛(×1.15) · A = 패스. 골라인 6 m 앞 자동 내림
//   clone 분신 교란      분신 둘(±35°, 90틱). 본체는 move 로 돌아가 속도 ×1.15. 분신을 때린 상대는 회복 +20틱
//
// 진행: 시전자 special(sub 'dribble') — act.stage windup → active → recovery 를 stateTick 으로 센다 (5.2절 "넘었는가").
// 준비 동작과 발동 중 무적(act.inv) — clone 은 발동이 곧 move 라 본체가 무적이 아니다.

import { BALANCE } from '../../data/index.js';
import { clamp, wrapAngle, hyp2 } from '../../core/math.js';
import { emit } from '../events.js';
import { applyFeel } from '../time.js';
import { setState, refreshInv } from '../players.js';
import { forceShot } from '../actions.js';
import {
  SP, L, W, PR, dirOf, emitSpecial, finish, spawnEnt, endEnt, entById, specialHit, isOpponent, segDist, setSummonEnt,
  summonEvent, endSummon, clampPlayer, impact,
} from './common.js';
import { startDuel, dueled, DUEL_DEFENSE } from './duel.js';

const DR = SP.dribble;
const DEF = SP.defense;
const HIT_STATES = ['stagger', 'launched', 'down', 'getup', 'stun', 'out'];

function timing(arch) {
  const a = DR[arch];
  switch (arch) {
    case 'blink': return { W: a.windup, A: a.travelTicks, Rc: a.recovery };
    case 'clone': return { W: a.windup, A: a.ticks, Rc: a.recovery };
    default: return { W: a.windup, A: a.active, Rc: a.recovery };
  }
}

/** 돌파의 방향: 사람은 컷인 끝의 스틱, 아니면 상대 골문 가운데 쪽. */
function headingFor(match, R, p) {
  const m = hyp2(R.aimX, R.aimZ);
  if (p.ctrl >= 0 && m > 0.2) return { x: R.aimX / m, z: R.aimZ / m };
  const d = dirOf(p.team);
  const gx = L * d - p.x; const gz = -p.z * 0.6;
  const n = hyp2(gx, gz) || 1;
  return { x: gx / n, z: gz / n };
}

export function startDribble(match, R) {
  const p = match.players[R.by];
  if (!p.hasBall) { finish(match, R, 'interrupted', p.x, 1, p.z, { refund: true }); return; }
  const T = timing(R.arch);
  const f = headingFor(match, R, p);
  R.phase = 'windup';
  R.data.W = T.W; R.data.A = T.A; R.data.Rc = T.Rc;
  R.data.fx = f.x; R.data.fz = f.z;
  R.data.hits = [];
  p.vx = 0; p.vz = 0;
  p.yaw = Math.atan2(f.x, f.z);
  setState(match, p, 'special', {
    sub: 'dribble',
    act: {
      id: R.id, archetype: R.arch, element: R.element, stage: 'windup', windup: T.W, active: T.A, recovery: T.Rc,
      inv: true, launch: null, guard: null, slow: 1, pre: 0, ultPre: 0, data: { rid: R.rid, solo: false },
    },
  });
  let tx = p.x; let tz = p.z;
  switch (R.arch) {
    case 'dash': tx += f.x * DR.dash.speed * T.A / 60; tz += f.z * DR.dash.speed * T.A / 60; break;
    case 'ride': tx += f.x * DR.ride.speed * T.A / 60; tz += f.z * DR.ride.speed * T.A / 60; break;
    case 'blink': { const d = blinkTarget(match, p, f); tx = d.x; tz = d.z; R.data.bx = tx; R.data.bz = tz; break; }
    case 'clone': tx += f.x * 5; tz += f.z * 5; break;
    default: break;
  }
  tx = clamp(tx, -(L - PR), L - PR); tz = clamp(tz, -(W - PR), W - PR);
  emitSpecial(match, R, 'windup', { ticks: T.W, slow: 1, tx, ty: 0, tz });
  if (R.arch === 'ride') {
    // 20.6절: 준비 동작 첫 틱에 mount 개체(data.rider) + summon{appear}
    const e = spawnEnt(match, R, 'mount', { x: p.x, y: 0, z: p.z, yaw: p.yaw, sx: 1, sy: 1, sz: 2.4, life: 0, data: { rider: p.id }, summon: R.summon });
    if (R.summon) { setSummonEnt(R, e); summonEvent(match, R, 'appear', e); }
    R.data.mount = e.id;
  }
}

/** 순간이동의 도착점: 스틱 쪽 7.5 m, 경기장 안, 다른 선수와 landClear 이상 떨어진 가장 가까운 자리. */
function blinkTarget(match, p, f) {
  const B = DR.blink;
  const want = { x: p.x + f.x * B.distance, z: p.z + f.z * B.distance };
  const lx = L - PR - 0.2; const lz = W - PR - 0.2;
  let best = null; let bd = 1e9;
  for (let ring = 0; ring <= 6; ring++) {
    const r = ring * 0.5;
    const n = ring === 0 ? 1 : 8 + ring * 4;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      const x = clamp(want.x + Math.cos(a) * r, -lx, lx);
      const z = clamp(want.z + Math.sin(a) * r, -lz, lz);
      let ok = true;
      for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const q = l_[i_];
        if (q.id === p.id || q.state === 'out') continue;
        if (hyp2(q.x - x, q.z - z) < B.landClear + PR) { ok = false; break; }
      }
      if (!ok) continue;
      const d = hyp2(x - want.x, z - want.z);
      if (d < bd) { bd = d; best = { x, z }; }
    }
    if (best) break;
  }
  return best || { x: clamp(want.x, -lx, lx), z: clamp(want.z, -lz, lz) };
}

function steer(p, R, rate, ts) {
  const cmd = p.cmd;
  const m = hyp2(cmd.mx || 0, cmd.mz || 0);
  if (m < BALANCE.input.stickDeadzone) return;
  const cur = Math.atan2(R.data.fx, R.data.fz);
  const want = Math.atan2(cmd.mx, cmd.mz);
  const dA = wrapAngle(want - cur);
  const maxA = (rate * ts) / 60;
  const a = cur + clamp(dA, -maxA, maxA);
  R.data.fx = Math.sin(a); R.data.fz = Math.cos(a);
}

function release(match, R, p) {
  R.phase = 'active';
  p.act.stage = 'active';
  p.act.inv = R.arch !== 'clone';
  refreshInv(p);
  emitSpecial(match, R, 'release', { x: p.x, y: 1, z: p.z, dx: R.data.fx, dz: R.data.fz, power: R.power, cls: 'special_release' });
  applyFeel(match, 'special_release', { attacker: p.id, kind: 'dribble' });
  switch (R.arch) {
    case 'ride': {
      const e = entById(match, R.data.mount);
      if (e && R.summon) summonEvent(match, R, 'act', e);
      break;
    }
    case 'blink': {
      // 출발점에 잔상 — 속은 AI 는 decoyFoolTicks 동안 이것을 쫓는다 (sim-ai 가 읽는다)
      spawnEnt(match, R, 'decoy', { x: p.x, y: 0, z: p.z, yaw: p.yaw, sx: 1, sy: 1, sz: 1, life: DR.blink.decoyTicks, data: { heroId: p.heroId, foolTicks: DR.blink.decoyFoolTicks, of: p.id } });
      break;
    }
    case 'clone': {
      const C = DR.clone;
      const base = Math.atan2(R.data.fx, R.data.fz);
      const v = p.d.runSpeed * C.speedScale;
      R.data.clones = [];
      for (let i = 0; i < C.count; i++) {
        const side = i % 2 === 0 ? 1 : -1;
        const a = base + side * C.spread * (1 + Math.floor(i / 2) * 0.5);
        const e = spawnEnt(match, R, 'clone', {
          x: p.x, y: 0, z: p.z, yaw: a, sx: 1, sy: 1, sz: 1, life: C.ticks,
          data: { heroId: p.heroId, vx: Math.sin(a) * v, vz: Math.cos(a) * v, of: p.id },
        });
        R.data.clones.push(e.id);
      }
      // 본체는 곧 move 로 (14.5절 (마)) — 기록은 분신이 사는 동안 남는다
      setState(match, p, 'move');
      R.data.t0 = 0;
      break;
    }
    default: break;
  }
}

export function tickDribble(match, R) {
  const p = match.players[R.by];
  if (R.arch === 'clone' && R.phase === 'active') { tickClone(match, R, p); return; }
  if (p.state !== 'special' || !p.act || !p.act.data || p.act.data.rid !== R.rid) {
    finish(match, R, 'interrupted', p.x, 1, p.z);
    return;
  }
  const t = p.stateTick;
  const ts = p.ts;
  const D = R.data;
  if (R.phase === 'windup') {
    p.vx = 0; p.vz = 0;
    if (t >= D.W - 1e-9) release(match, R, p);
    else return;
    if (R.arch === 'clone') return;
  }
  if (R.phase === 'active') {
    const end = D.W + D.A - (D.cut || 0);
    activeTick(match, R, p, ts);
    if (R.phase !== 'active') return;
    if (p.stateTick >= end - 1e-9 || D.dismount) toRecovery(match, R, p);
    return;
  }
  if (R.phase === 'recovery') {
    p.vx *= 0.8; p.vz *= 0.8;
    if (p.stateTick >= D.recEnd - 1e-9) {
      finish(match, R, 'done', p.x, 1, p.z);
      setState(match, p, 'idle');
    }
  }
}

function toRecovery(match, R, p) {
  R.phase = 'recovery';
  p.act.stage = 'recovery';
  p.act.inv = false;
  refreshInv(p);
  R.data.recEnd = p.stateTick + R.data.Rc;
  if (R.arch === 'ride') {
    // 내림: mount 끝 + summon{leave}
    if (R.summonEnt >= 0) endSummon(match, R, 'done');
    else if (R.data.mount >= 0) endEnt(match, R.data.mount, 'done');
  }
  if (R.arch === 'blink') {
    p.invuln = Math.max(p.invuln, DR.blink.invulnAfter);
    refreshInv(p);
  }
}

function activeTick(match, R, p, ts) {
  const D = R.data;
  const dt = ts / 60;
  switch (R.arch) {
    case 'dash': {
      steer(p, R, DR.dash.steer, ts);
      p.vx = D.fx * DR.dash.speed; p.vz = D.fz * DR.dash.speed;
      p.yaw = Math.atan2(D.fx, D.fz);
      pathHits(match, R, p, DR.dash.hitRadius, (q, sx, sz) => ({ poise: DR.dash.poise, launch: { x: sx * DR.dash.knockback, y: DR.dash.knockUp, z: sz * DR.dash.knockback } }));
      break;
    }
    case 'whirl': {
      const C = DR.whirl;
      steer(p, R, 6, ts);
      const m = hyp2(p.cmd.mx || 0, p.cmd.mz || 0);
      const sp = m >= BALANCE.input.stickDeadzone || p.ctrl < 0 ? C.moveSpeed : C.moveSpeed * 0.5;
      p.vx = D.fx * sp; p.vz = D.fz * sp;
      p.yaw = wrapAngle(p.yaw + 0.5 * ts);
      for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const q = l_[i_];
        if (!isOpponent(R, q) || q.isGK || q.inv || HIT_STATES.includes(q.state) || q.state === 'special') continue;
        const dx = p.x - q.x; const dz = p.z - q.z; const d = hyp2(dx, dz);
        if (d > C.pullRadius || d < 1e-6) continue;
        if (d <= C.launchRadius) {
          if (D.hits.includes(q.id)) continue;
          D.hits.push(q.id);
          const res = specialHit(match, R, q.id, { poise: C.poise, launch: { x: (-dx / d) * C.launchOut, y: C.launchUp, z: (-dz / d) * C.launchOut }, point: { x: q.x, y: 1, z: q.z }, dir: { x: -dx / d, z: -dz / d } });
          if (res.hit) impact(match, R, 'player', [q.id], q.x, 1, q.z, R.power);
        } else {
          const k = Math.min(C.pullSpeed * dt, d - C.launchRadius * 0.9);
          q.x += (dx / d) * k; q.z += (dz / d) * k;
          clampPlayer(q);
        }
      }
      break;
    }
    case 'blink': {
      p.vx = 0; p.vz = 0;
      if (!D.moved && p.stateTick >= D.W + D.A - 1e-9) blinkLand(match, R, p);
      break;
    }
    case 'ride': {
      const C = DR.ride;
      steer(p, R, C.turn, ts);
      p.vx = D.fx * C.speed; p.vz = D.fz * C.speed;
      p.yaw = Math.atan2(D.fx, D.fz);
      const e = entById(match, D.mount);
      if (e) { e.x = p.x; e.z = p.z; e.yaw = p.yaw; R.data.sumPos = [e.x, e.y, e.z, e.yaw]; }
      pathHits(match, R, p, C.hitRadius, (q, sx, sz) => ({ poise: C.poise, launch: { x: sx * C.knockback, y: C.knockUp, z: sz * C.knockback } }));
      if (R.phase !== 'active') return;
      // 내리며 슛 (B) · 패스 (A) · 골라인 6 m 앞 자동 내림
      if (p.hasBall && p.buf.b > 0) { p.buf.b = 0; dismount(match, R, p, 'shot'); return; }
      if (p.hasBall && p.buf.a > 0) { p.buf.a = 0; dismount(match, R, p, 'pass'); return; }
      if (p.hasBall && match.core.pl[p.id].fbK) { dismount(match, R, p, 'button'); return; }        // 전용 패스 단추(축구게임식의 패스 · 로빙 · 스루): 다음 틱에 shoot.buttonPass 가 찬다
      if (p.x * dirOf(p.team) >= L - C.autoDismountDist) D.dismount = true;
      break;
    }
    default: break;
  }
  if (R.phase === 'active' && (R.arch === 'dash' || R.arch === 'whirl' || R.arch === 'ride')) wallsAndDuels(match, R, p);
}

/** 이번 틱의 길(선분)에 닿은 상대 — 한 명당 한 번. */
function pathHits(match, R, p, radius, mk) {
  const D = R.data;
  const ox = p.px; const oz = p.pz;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const q = l_[i_];
    if (!isOpponent(R, q) || D.hits.includes(q.id)) continue;
    if (q.state === 'down' || q.state === 'getup') continue;
    if (segDist(q.x, q.z, ox, oz, p.x, p.z) > radius + PR) continue;
    if (q.y > 1.2) continue;
    D.hits.push(q.id);
    const side = (q.x - p.x) * -D.fz + (q.z - p.z) * D.fx >= 0 ? 1 : -1;
    const sx = -D.fz * side; const sz = D.fx * side;
    if (q.isGK) continue;
    const res = specialHit(match, R, q.id, Object.assign(mk(q, sx, sz), { point: { x: q.x, y: 1, z: q.z }, dir: { x: D.fx, z: D.fz } }));
    if (res.hit) impact(match, R, 'player', [q.id], q.x, 1, q.z, R.power);
  }
}

function blinkLand(match, R, p) {
  const D = R.data;
  const f = { x: D.fx, z: D.fz };
  // 지금 다시 찾은 빈자리 (준비 동작 동안 다른 선수가 그 자리에 섰을 수 있다)
  const dst = blinkTarget(match, p, f);
  p.x = dst.x; p.z = dst.z; p.px = p.x; p.pz = p.z; p.tp = true;
  clampPlayer(p);
  const b = match.ball;
  if (p.hasBall) { b.x = p.x + Math.sin(p.yaw) * 0.5; b.z = p.z + Math.cos(p.yaw) * 0.5; b.px = b.x; b.pz = b.z; b.tp = true; }
  D.moved = true;
  toRecovery(match, R, p);
}

function dismount(match, R, p, how) {
  const D = R.data;
  if (R.summonEnt >= 0) endSummon(match, R, 'done');
  else if (D.mount >= 0) endEnt(match, D.mount, 'done');
  finish(match, R, 'done', p.x, 1, p.z);
  setState(match, p, 'idle');
  if (how === 'shot') {
    // 내리며 슛: 일반 슛의 흐름(kick)으로 차고, 공이 떠나는 틱에 속도 × shotSpeedScale (updateSpecials 의 boostKick)
    if (forceShot(match, p, 0.6)) match.spx.boost = { by: p.id, scale: DR.ride.shotSpeedScale, until: match.simTick + 30 };
  } else if (how === 'pass') {
    // 패스: 다음 틱의 행동 고르기가 A 를 뗀 것으로 받아 패스를 찬다
    match.core.pl[p.id].relA = Math.max(1, p.hold.a || 1);
  }
}

/** 방벽 · 범위 수비와 닿으면 힘겨루기 (GDD 9.6). 한 틱에 하나만: 승부는 연출 정지가 끝날 때 난다. */
function wallsAndDuels(match, R, p) {
  for (let i_ = 0, l_ = match.ents; i_ < l_.length; i_++) { const e = l_[i_];
    if (e.type !== 'wall' || e.team === R.team || dueled(R, `e${e.id}`)) continue;
    const fx = Math.sin(e.yaw); const fz = Math.cos(e.yaw);
    const dn = (p.x - e.x) * fx + (p.z - e.z) * fz;
    const dw = (p.x - e.x) * fz - (p.z - e.z) * fx;
    if (Math.abs(dn) > e.sz / 2 + PR + 0.1 || Math.abs(dw) > e.sx / 2 + PR) continue;
    // 방벽은 개체로 겨룬다 (기록이 끝난 뒤에도 서 있다 — 이기면 방벽만 부서지고 시전자는 맞지 않는다)
    startDuel(match, R, null, e);
    return;
  }
  for (let i_ = 0, l_ = match.spx.live.slice(); i_ < l_.length; i_++) { const D = l_[i_];
    if (D.kind !== 'defense' || D.team === R.team || D.phase !== 'active' || !DUEL_DEFENSE.includes(D.arch) || D.arch === 'wall') continue;
    if (dueled(R, `r${D.rid}`)) continue;
    if (!defenseTouches(match, D, p)) continue;
    startDuel(match, R, D, null);
    return;
  }
}

/** 수비 기록의 판정이 이 돌파 시전자에게 닿는가. */
function defenseTouches(match, D, p) {
  const c = match.players[D.by];
  const dx = p.x - c.x; const dz = p.z - c.z; const d = hyp2(dx, dz);
  switch (D.arch) {
    case 'shock': return d <= (D.data.radius || 0) + PR;
    case 'rush': return d <= DEF.rush.hitRadius + PR;
    case 'pull': {
      if (d > DEF.pull.range || d < 1e-6) return false;
      const cos = (dx * D.data.fx + dz * D.data.fz) / d;
      return cos >= Math.cos(DEF.pull.halfAngle);
    }
    default: return false;
  }
}

// ── 분신 ─────────────────────────────────────────────────────────────────────

function tickClone(match, R, p) {
  const D = R.data;
  if (HIT_STATES.includes(p.state)) { finish(match, R, 'interrupted', p.x, 1, p.z); return; }
  D.t0 += match.time.scale;
  // 본체 속도 ×1.15: 이번 틱에 움직인 만큼의 15% 를 더한다 (드리블 · 이동 상태일 때만)
  if ((p.state === 'move' || p.state === 'idle') && p.ts > 0) {
    const k = DR.clone.speedScale - 1;
    p.x += (p.x - p.px) * k; p.z += (p.z - p.pz) * k;
    clampPlayer(p);
  }
  if (D.t0 >= DR.clone.ticks - 1e-9) finish(match, R, 'done', p.x, 1, p.z);
}

/** 분신 개체 한 틱 (ents 의 진행에서 부른다): 달리고, 때린 상대에게 헛손질 벌칙. */
export function tickCloneEnt(match, e) {
  const dt = match.time.scale / 60;
  e.x += e.data.vx * dt; e.z += e.data.vz * dt;
  if (Math.abs(e.x) > L - PR || Math.abs(e.z) > W - PR) {
    e.x = clamp(e.x, -(L - PR), L - PR); e.z = clamp(e.z, -(W - PR), W - PR);
    e.data.vx *= -0.3; e.data.vz *= -1;
  }
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const q = l_[i_];
    if (q.team === e.team || q.state === 'out') continue;
    const swinging = (q.state === 'strike' || q.state === 'barge' || q.state === 'slide') && q.act;
    if (!swinging) continue;
    if (hyp2(q.x - e.x, q.z - e.z) > 1.3) continue;
    // 헛손질: 그 동작의 길이가 20틱 늘어난다
    if (q.stateLen > 0) q.stateLen += DR.clone.whiffPenaltyTicks;
    if (q.act && Number.isFinite(q.act.recovery)) q.act.recovery += DR.clone.whiffPenaltyTicks;
    emit(match, 'whiff', { by: q.id, kind: q.state === 'strike' ? q.sub : q.state, x: e.x, y: 1, z: e.z });
    endEnt(match, e.id, 'broken');
    return true;
  }
  return false;
}
