// src/sim/specials/ultimate.js — 주장 궁극기의 덧붙임과 소환물 휩쓸기 (GDD 9.10, ARCHITECTURE 14.5 · 20.6절).
//# allFunctionsCalledOnLoad
//
// 궁극기 = 슛 원형 하나 + 아래:
//   준비 동작 × windupScale (choreo.launchSetup), 위력 + powerBonus (shot.shotPower), 판정 반경 × hitRadiusScale (shot.bodyHits),
//   수비 선수 · 방벽에 깎이는 양 × 0.5 (ultLoss), 골키퍼의 읽기 × 0.5 (shot.readRoll), 세이브 없이는 캐치 → 쳐냄 (clash.js).
//   소환물: 준비 동작이 시작되는 틱에 summonProp + summon{appear}, release 틱에 그 개체를 entEnd{done} 하고 sweeper 로 갈아 내며
//   summon{act}. sweeper 는 공 경로를 공 속도 × 0.8 로 쓸고(경로 좌우 summonSweepHalfWidth 의 상대: 균형 100 · 9 m/s),
//   판정면을 지나거나 90틱이 되면(또는 그 필살기가 끝나면) 사라지며 summon{leave}.

import { clamp, hyp2 } from '../../core/math.js';
import { emit } from '../events.js';
import {
  SP, L, W, G, dirOf, spawnEnt, entById, setSummonEnt, summonEvent, specialHit, isOpponent, endSummon,
} from './common.js';
import { launchPose } from './choreo.js';

const U = SP.ultimate;
const SWEEPER_TICKS = 90;
const SWEEPER_SPEED_SCALE = 0.8;
const SUMMON_LENGTH = 4.0;          // 계약과 다름: 소환물 데이터에 길이 칸이 없어 포구 앞 자리를 4 m 길이로 잰다 (20.6절)
const POSE = { px: 0, pz: 0, bx: 0, by: 0, bz: 0, cx: 0, cy: 0, cz: 0, v: 0 };

/** 수비 선수(blocker) · 방벽(wall)에 깎이는 양의 배율. */
export function ultLoss(R, kind) {
  if (!R.ult) return 1;
  return kind === 'wall' ? U.wallLossScale : U.blockerLossScale;
}

/** 준비 동작이 시작되는 틱: summonProp + summon{appear}. */
export function ultSummonAppear(match, R, p, fx, fz) {
  if (!R.summon) return;
  const st = R.data.st;
  let x; let z;
  if (R.launch === 'summon') {
    launchPose(st, 1, POSE);
    const back = SUMMON_LENGTH / 2 + 0.5;
    x = POSE.cx - fx * back; z = POSE.cz - fz * back;
  } else {
    x = st.x0 - fx * 3.5; z = st.z0 - fz * 3.5;
  }
  const e = spawnEnt(match, R, 'summonProp', {
    x: clamp(x, -(L + G.depth), L + G.depth), y: 0, z: clamp(z, -W, W), yaw: Math.atan2(fx, fz),
    sx: 1, sy: 1, sz: 1, life: 0, data: { pose: 'summon' }, summon: R.summon,
  });
  setSummonEnt(R, e);
  summonEvent(match, R, 'appear', e);
}

/** release 틱: 서 있던 소환물을 끝내고(done, 퇴장 연출 없이) 같은 소환물의 sweeper 를 낸다 + summon{act}. */
export function ultRelease(match, R, sp) {
  if (!R.summon) return;
  const prop = entById(match, R.summonEnt);
  const x0 = prop ? prop.x : match.players[R.by].x;
  const z0 = prop ? prop.z : match.players[R.by].z;
  if (prop) {
    const i = match.ents.indexOf(prop);
    match.ents.splice(i, 1);
    emit(match, 'entEnd', { ent: prop.id, entType: prop.type, reason: 'done', x: prop.x, y: prop.y, z: prop.z });
  }
  const a = sp.aux;
  const v = (a.v || 30) * SWEEPER_SPEED_SCALE;
  const e = spawnEnt(match, R, 'sweeper', {
    x: x0, y: 0, z: z0, yaw: Math.atan2(a.ux, a.uz), sx: U.summonSweepHalfWidth * 2, sy: 2, sz: 3,
    life: SWEEPER_TICKS, data: { vx: a.ux * v, vz: a.uz * v }, summon: R.summon,
  });
  setSummonEnt(R, e);
  R.data.swept = [];
  summonEvent(match, R, 'act', e);
}

/** 날아가는 동안 매 틱: sweeper 가 경로를 쓸고 간다. */
export function tickSweeper(match, R, sp) {
  const e = entById(match, R.summonEnt);
  if (!e || e.type !== 'sweeper') return;
  const ts = match.ball.ts;
  const dt = ts / 60;
  e.px = e.x; e.py = e.y; e.pz = e.z;
  e.x += e.data.vx * dt; e.z += e.data.vz * dt;
  e.x = clamp(e.x, -(L + G.depth), L + G.depth);
  e.z = clamp(e.z, -W, W);
  R.data.sumPos = [e.x, e.y, e.z, e.yaw];
  const sp0 = hyp2(e.data.vx, e.data.vz) || 1;
  const ux = e.data.vx / sp0; const uz = e.data.vz / sp0;
  const half = U.summonSweepHalfWidth;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const q = l_[i_];
    if (!isOpponent(R, q) || q.isGK || R.data.swept.includes(q.id)) continue;
    const rx = q.x - e.x; const rz = q.z - e.z;
    const along = rx * ux + rz * uz;
    const lat = rx * -uz + rz * ux;
    if (Math.abs(along) > 1.6 || Math.abs(lat) > half) continue;
    R.data.swept.push(q.id);
    const side = lat >= 0 ? 1 : -1;
    const k = U.summonKnockback;
    specialHit(match, R, q.id, {
      poise: U.summonPoise, launch: { x: (-uz * side * 0.8 + ux * 0.6) * k, y: 4, z: (ux * side * 0.8 + uz * 0.6) * k },
      point: { x: q.x, y: 1, z: q.z }, dir: { x: ux, z: uz },
    });
  }
  // 판정면을 지나거나 수명이 다하면 퇴장 (summon{leave} 는 endEnt 가 낸다)
  if (e.x * dirOf(R.team) >= L - SP.clash.judgeDist || e.t >= SWEEPER_TICKS) endSummon(match, R, 'done');
  void sp;
}
