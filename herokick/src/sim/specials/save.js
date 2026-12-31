// src/sim/specials/save.js — 필살 세이브의 준비 동작 (GDD 9.8 · 9.9, ARCHITECTURE 14.5 (라) · 20.6 · 20.7절).
//# allFunctionsCalledOnLoad
//
//   startSaveWindup(match, R)    onCineEnd: 골키퍼 special(windup) — 길이 = 필살 슛이 판정면에 닿을 때까지의 세계 틱
//                                (방어 동작의 이벤트가 공이 닿는 순간에 온다). 성벽 · 피라미드의 소환물 등장.
//   tickSave(match, R)           준비 동안 골키퍼가 읽은 자리(못 읽었으면 가짜 자리)로 옮겨 간다.
//                                일반 슛 "!" 의 세이브는 공이 손에 닿거나 판정면에 오면 무조건 잡는다.
// 격돌과 결과는 clash.js 가 맡는다. 세이브 기록의 shotRid 가 맞설 필살 슛의 기록이다 (−1 이면 일반 슛).

import { BALANCE } from '../../data/index.js';
import { clamp, hyp2, hyp3 } from '../../core/math.js';
import { rand } from '../../core/rng.js';
import { emit } from '../events.js';
import { setState, refreshInv } from '../players.js';
import { gkCatch } from '../keeper.js';
import { dramaOf, savedAgain } from '../drama.js';
import { markSuperSave } from './saveview.js';
import {
  SP, L, G, dirOf, emitSpecial, finish, recById, spawnEnt, setSummonEnt, summonEvent, clampPlayer,
} from './common.js';
import { planeEta, pathAt, decoyZ, ballOf } from './shot.js';

const SV = SP.save;
const CL = SP.clash;
const PLANE = L - CL.judgeDist;
const GK_WALL_OFFSET = 0.6;
const TMP = { x: 0, y: 0, z: 0 };
const HIT_STATES = ['stagger', 'launched', 'down', 'getup', 'stun', 'out', 'gkHold', 'emote'];

/** 세이브를 걸 수 없는 골키퍼 상태 (요청부터 준비 동작이 시작될 때까지). */
export function gkBlocked(p) { return HIT_STATES.includes(p.state); }

export function startSaveWindup(match, R) {
  const gk = match.players[R.by];
  if (gkBlocked(gk)) { finish(match, R, 'interrupted', gk.x, 1, gk.z, { refund: true }); return; }
  if (R.shotRid < 0) { startNormalSave(match, R, gk); return; }
  const SR = recById(match, R.shotRid);
  if (!SR || R.data.expire || (SR.phase !== 'windup' && SR.phase !== 'fly')) {
    finish(match, R, 'expired', gk.x, 1, gk.z, { refund: true });
    return;
  }
  const eta = planeEta(match, SR);
  const W = Math.max(1, Math.ceil(eta - 1e-6));
  if (gk.state === 'gkDive') setState(match, gk, 'idle');
  const tz = targetZ(match, R, SR, gk);
  R.phase = 'windup';
  R.data.W = W; R.data.tz = tz; R.data.x0 = gk.x;
  gk.vx = 0; gk.vz = 0;
  setState(match, gk, 'special', {
    sub: 'save',
    act: {
      id: R.id, archetype: R.arch, element: R.element, stage: 'windup', windup: W, active: 0, recovery: 0, inv: true,
      launch: null, guard: R.guard, slow: 1, pre: 0, ultPre: 0, data: { rid: R.rid, solo: false },
    },
  });
  gk.yaw = Math.atan2(dirOf(gk.team), 0);
  emitSpecial(match, R, 'windup', { ticks: W, slow: 1, tx: gk.x, ty: 1, tz });
  const d = dirOf(gk.team);
  if (R.arch === 'wall') {
    // 성벽: 골문 전체를 덮는다. great_wall_save 는 이 개체에 소환물을 채운다 (20.6절)
    const gx = -L * d + d * (BALANCE.player.radius + GK_WALL_OFFSET);
    const e = spawnEnt(match, R, 'saveWall', {
      x: gx, y: 0, z: 0, yaw: Math.atan2(d, 0), sx: 2 * G.halfWidth + 0.7, sy: G.height + 0.6, sz: 0.6, life: 0,
      data: { rid: R.rid }, summon: R.summon,
    });
    if (R.summon) { setSummonEnt(R, e); summonEvent(match, R, 'appear', e); }
  } else if (R.summon) {
    // 피라미드: 자기 골문 가운데 뒤 1 m
    const e = spawnEnt(match, R, 'summonProp', {
      x: -(L + 1) * d, y: 0, z: 0, yaw: Math.atan2(d, 0), sx: 1, sy: 1, sz: 1, life: 0, data: { pose: 'stand' }, summon: R.summon,
    });
    setSummonEnt(R, e);
    summonEvent(match, R, 'appear', e);
  }
}

/** 골키퍼가 서려는 z: 읽었으면 공이 판정면을 지나는 z, 못 읽었으면 가짜 자리 (split 은 고른 공). */
function targetZ(match, R, SR, gk) {
  const sp = ballOf(match, SR);
  if (!sp || SR.phase !== 'fly') return clamp(SR.data.tz == null ? gk.z : SR.data.tz, -G.halfWidth, G.halfWidth);
  if (R.arch === 'time') { pathAt(sp, sp.aux.tp, TMP); return TMP.z; }
  if (sp.archetype === 'split') {
    const a = sp.aux;
    const n = a.n;
    // 사람의 등급(GDD 9.9): 완벽 100% · 좋음 60% · 그 밖 1/N. AI 는 발사 때 굴린 값을 쓴다.
    if (match.teams[gk.team].human >= 0) {
      const P = SP.gkPrompt.splitRead;
      const pr = R.grade === 'perfect' ? P.perfect : R.grade === 'good' ? P.good : 1 / n;
      if (rand(match.rng.sim) < pr) SR.data.pick = a.real;
      else SR.data.pick = (a.real + 1 + Math.floor(rand(match.rng.sim) * (n - 1))) % n;
    }
    const pick = SR.data.pick == null ? a.real : SR.data.pick;
    return a.zs[pick];
  }
  if (SR.data.read === false) return decoyZ(sp);
  pathAt(sp, sp.aux.tp, TMP);
  return TMP.z;
}

export function tickSave(match, R) {
  const gk = match.players[R.by];
  if (R.phase !== 'windup') return;
  if (gk.state !== 'special' || !gk.act || gk.act.data.rid !== R.rid) {
    // 준비 동작이 끊겼다 (20.3절 interrupted ② — 골키퍼는 무적이라 상태 이탈만 남는다)
    finish(match, R, 'interrupted', gk.x, 1, gk.z);
    return;
  }
  if (R.data.normal) { tickNormalSave(match, R, gk); return; }
  // 읽은 자리로 미끄러진다 (다이빙 속도). x 는 골라인 앞 그대로.
  const ts = gk.ts;
  if (ts <= 0) return;
  const lim = G.halfWidth - 0.2;
  const want = clamp(R.data.tz, -lim, lim);
  const step = (gk.d.diveSpeed * ts) / 60;
  const dz = want - gk.z;
  const mv = Math.abs(dz) <= step ? dz : Math.sign(dz) * step;
  gk.z += mv;
  gk.vz = (mv * 60) / Math.max(1e-6, ts);
  gk.vx = 0;
  clampPlayer(gk);
}

// ── 일반 슛 "!" (GDD 9.9 끝) ──────────────────────────────────────────────────

function startNormalSave(match, R, gk) {
  const b = match.ball;
  if (b.mode !== 'free' || !b.shot || b.shot.team === gk.team) {
    finish(match, R, 'expired', gk.x, 1, gk.z, { refund: true });
    return;
  }
  if (gk.state === 'gkDive') setState(match, gk, 'idle');
  const W = Math.max(1, Math.ceil(R.data.eta || 1));
  R.phase = 'windup';
  R.data.normal = true;
  R.data.W = W;
  R.data.tz = clamp(R.data.z == null ? b.z : R.data.z, -G.halfWidth, G.halfWidth);
  setState(match, gk, 'special', {
    sub: 'save',
    act: {
      id: R.id, archetype: R.arch, element: R.element, stage: 'windup', windup: W, active: 0, recovery: 0, inv: true,
      launch: null, guard: R.guard, slow: 1, pre: 0, ultPre: 0, data: { rid: R.rid, solo: false },
    },
  });
  emitSpecial(match, R, 'windup', { ticks: W, slow: 1, tx: gk.x, ty: 1, tz: R.data.tz });
}

function tickNormalSave(match, R, gk) {
  const b = match.ball;
  if (b.mode !== 'free' || !b.shot || b.shot.team === gk.team) {
    // 공이 이미 다른 데로 (몸에 맞음 · 골대) — 맞설 슛이 사라졌다 (20.3절 expired ②)
    setState(match, gk, 'idle');
    finish(match, R, 'expired', gk.x, 1, gk.z, { refund: true });
    return;
  }
  const d = dirOf(gk.team);
  const near = hyp2(b.x - gk.x, b.z - gk.z) <= 1.8;
  const atPlane = b.x * -d >= PLANE;
  const lim = G.halfWidth - 0.2;
  const want = clamp(b.z, -lim, lim);
  const step = (gk.d.diveSpeed * gk.ts) / 60;
  const dz = want - gk.z;
  gk.z += Math.abs(dz) <= step ? dz : Math.sign(dz) * step;
  clampPlayer(gk);
  if (!near && !atPlane && gk.stateTick < R.data.W + 30) return;
  // 무조건 잡는다
  R.phase = 'active';
  gk.act.stage = 'active';
  refreshInv(gk);
  emitSpecial(match, R, 'release', { x: gk.x, y: 1, z: gk.z, dx: d, dz: 0, power: R.power, cls: 'special_release' });
  const shot = b.shot;
  R.data.shooter = shot.by;
  const speed = hyp3(b.vx, b.vy, b.vz);
  const twice = !shot.posted && savedAgain(match, gk);             // 연속 선방 (POLISH_SPEC 2.7)
  const sup = twice && !!dramaOf(match, 'hero');
  b.shot = null;
  gkCatch(match, gk, 'special');
  emit(match, 'save', { gk: gk.id, kind: 'special', by: shot.by, special: null, x: b.x, y: b.y, z: b.z, speed, super: sup, ...(twice ? { twice } : null) });
  if (sup) markSuperSave(match, gk);
  match.teams[gk.team].stats.saves += 1;
  gk.rec.saves += 1;
  match.core.spWins[gk.id] += 1;
  if (!shot.onTarget) { shot.onTarget = true; match.teams[shot.team].stats.onTarget += 1; }
  finish(match, R, 'done', gk.x, 1, gk.z);
}
