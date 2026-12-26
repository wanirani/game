// src/sim/specials/duel.js — 필살 돌파 대 필살 수비의 힘겨루기 (GDD 9.6, ARCHITECTURE 9.6 duel · 20.3 duel/blocked).
//# allFunctionsCalledOnLoad
//
// 돌진(dash) · 회오리(whirl) · 탈것(ride) 이 충격파(shock) · 돌진 태클(rush) · 방벽(wall) · 끌어당김(pull) 과 닿으면
// 두 기술의 power ± duel.random (rng.sim) 을 견준다. 동점은 수비 승. 한 쌍은 한 번만 겨룬다.
//   만남 (PLAY3 2.7): 닿은 틱에 바로 끝나면 누가 이겼는지 볼 수 없다. startDuel 이 연출 정지 'duel' 을 걸어 처음이면 두 영웅의 반반 그림(split),
//   그다음 맞붙은 두 선수를 hold 틱 보여 주고, 정지가 끝나는 틱(onDuelEnd)에 승부를 가른다. 난수는 그때 쓴다 — 격돌(clash.js)과 같은 약속이다.
//   수비 승: 돌파가 끊긴다(end 'duel', 방벽이면 'blocked'), 돌파 시전자 30틱 휘청(탈것 40틱), 공은 수비 원형의 규칙
//            (충격파 · 돌진 태클 → 수비 시전자, 끌어당김 → 시전자 쪽으로 끌려옴, 방벽 → 돌파 반대 방향으로 3 m/s 흘러나옴)
//   돌파 승: 수비 시전자가 그 돌파의 판정대로 튕겨 나간다(수비 end 'duel'). 방벽은 부서지고, 돌진은 남은 시간이 10틱 준다.

import { rand } from '../../core/rng.js';
import { emit } from '../events.js';
import { startCine, requestSlow, slowSoon, SLOW_TAG } from '../time.js';
import { stagger, setState, refreshInv } from '../players.js';
import { ballGive, ballFree } from '../physics.js';
import { SP, finish, specialHit, endEnt, impact, dutyOf, decide, recById, entById, splitTicks } from './common.js';
import { hyp2 } from '../../core/math.js';

const DU = SP.duel;
const DR = SP.dribble;
const HIT_STATES = ['stagger', 'launched', 'down', 'getup', 'stun', 'out'];
export const DUEL_DRIBBLE = ['dash', 'whirl', 'ride'];
export const DUEL_DEFENSE = ['shock', 'rush', 'wall', 'pull'];

/** 이 돌파와 이 수비가 닿으면 힘겨루기가 되는가 (기록 둘). */
export function canDuel(A, D) { return A.kind === 'dribble' && D.kind === 'defense' && DUEL_DRIBBLE.includes(A.arch) && DUEL_DEFENSE.includes(D.arch); }

/** 이 돌파 기록이 이 상대(기록 rid 또는 개체 id)와 이미 겨뤘는가. */
export function dueled(R, key) { return R.data.duels && R.data.duels.includes(key); }

/** 돌파의 판정 (진 수비 시전자를 튕긴다). */
export function dribbleHitOf(R, dx, dz) {
  const n = hyp2(dx, dz) || 1;
  const ux = dx / n; const uz = dz / n;
  switch (R.arch) {
    case 'whirl': return { poise: DR.whirl.poise, launch: { x: ux * DR.whirl.launchOut, y: DR.whirl.launchUp, z: uz * DR.whirl.launchOut } };
    case 'ride': return { poise: DR.ride.poise, launch: { x: ux * DR.ride.knockback, y: DR.ride.knockUp, z: uz * DR.ride.knockback } };
    default: return { poise: DR.dash.poise, launch: { x: ux * DR.dash.knockback, y: DR.dash.knockUp, z: uz * DR.dash.knockback } };
  }
}

/**
 * 맞붙는다. A = 돌파 기록, D = 수비 기록(없으면 null — 기록이 끝난 뒤에도 서 있는 방벽), wall = 방벽 개체(없으면 null).
 * 승부는 연출 정지가 끝날 때 난다.
 */
export function startDuel(match, A, D, wall) {
  if (!A.data.duels) A.data.duels = [];
  A.data.duels.push(D ? `r${D.rid}` : `e${wall.id}`);
  if (D) { if (!D.data.duels) D.data.duels = []; D.data.duels.push(`r${A.rid}`); }
  // 반반 그림은 아직 큰 그림으로 나온 적 없는 영웅이 있을 때만 (띠로만 알리고 달려와 부딪친 첫 필살기)
  const split = splitTicks(match, A.data.unseen || (D ? D.data.unseen : wall.data.unseen));
  startCine(match, {
    kind: 'duel', len: split + DU.holdTicks, by: A.by, team: A.team, specialId: A.id,
    data: { split, rid: A.rid, defRid: D ? D.rid : -1, wall: wall ? wall.id : -1, def: D ? D.by : wall.owner, defId: D ? D.id : wall.specialId },
  });
}

/** 두 사람 사이의 자리 (방벽이면 돌파하던 자리). */
function meetAt(match, c) {
  const a = match.players[c.by]; const d = match.players[c.data.def];
  return c.data.wall >= 0 ? { x: a.x, z: a.z } : { x: (a.x + d.x) / 2, z: (a.z + d.z) / 2 };
}

export function onDuelStart(match, c) {
  const D = c.data;
  emit(match, 'duel', { stage: 'start', atk: c.by, def: D.def, atkId: c.specialId, defId: D.defId, winner: null, len: c.len, split: D.split, ...meetAt(match, c) });
}

export function onDuelEnd(match, c) {
  const A = recById(match, c.data.rid);
  const D = c.data.defRid >= 0 ? recById(match, c.data.defRid) : null;
  const wall = c.data.wall >= 0 ? entById(match, c.data.wall) : null;
  if (match.phase !== 'play') return;                                 // 닿은 틱의 나머지 단계에서 경기가 끊겼다 (골 · 호각)
  if (A && (D || wall)) resolveDuel(match, A, D, wall, c);
  else sayWinner(match, c, A ? 'atk' : 'def');                        // 닿은 틱에 한쪽이 다른 일로 끝났다: 힘겨루기는 이미 보여 주었으니 남은 쪽이 이긴 것으로 알린다
  slowSoon(match, DU.slow, SLOW_TAG.result);
  requestSlow(match, DU.slow, DU.slowTicks, SLOW_TAG.result, -1);
}

function sayWinner(match, c, winner) {
  emit(match, 'duel', { stage: 'result', atk: c.by, def: c.data.def, atkId: c.specialId, defId: c.data.defId, winner, len: c.len, split: c.data.split, ...meetAt(match, c) });
}

/** 승부를 가르고 진 쪽을 끝낸다. 닿은 틱의 나머지 단계에서 다른 선수에게 맞아 이미 쓰러진 쪽은 진 것이다. */
function resolveDuel(match, A, D, wall, c) {
  const rng = match.rng.sim;
  const atk = match.players[A.by];
  const def = match.players[c.data.def];
  const defPower = D ? D.power : (wall.data.power || 60);
  const aP = A.power + (rand(rng) * 2 - 1) * DU.random;
  const dP = defPower + (rand(rng) * 2 - 1) * DU.random;
  const hurt = HIT_STATES.includes(atk.state);
  const winner = hurt ? 'def' : D && HIT_STATES.includes(def.state) ? 'atk' : aP > dP ? 'atk' : 'def';
  sayWinner(match, c, winner);
  const defArch = D ? D.arch : 'wall';
  if (winner === 'def') {
    const b = match.ball;
    const fx = A.data.fx || 0; const fz = A.data.fz || 0;
    if (atk.hasBall) {
      if (defArch === 'shock' || defArch === 'rush') ballGive(match, def, 'steal', 'special');
      else if (defArch === 'pull') {
        const dx = def.x - b.x; const dz = def.z - b.z; const n = hyp2(dx, dz) || 1;
        const v = SP.defense.pull.ballMaxSpeed;
        ballFree(match, { x: b.x, y: Math.max(b.y, 0.3), z: b.z, vx: (dx / n) * v, vy: 1, vz: (dz / n) * v }, -1);
        emit(match, 'loose', { by: atk.id, cause: 'special', x: b.x, y: b.y, z: b.z });
      } else {
        ballFree(match, { x: b.x, y: b.y, z: b.z, vx: -fx * 3, vy: 0, vz: -fz * 3 }, -1);
        emit(match, 'loose', { by: atk.id, cause: 'special', x: b.x, y: b.y, z: b.z });
      }
    }
    const ticks = A.arch === 'ride' ? DR.ride.dismountStagger : DU.loserStaggerTicks;
    finish(match, A, defArch === 'wall' ? 'blocked' : 'duel', atk.x, 1, atk.z);
    if (!hurt) stagger(match, atk, { ticks, kx: -fx * 2, kz: -fz * 2, by: def.id, sub: 'heavy', from: 'front' });
    if (D) impact(match, D, 'player', [atk.id], atk.x, 1, atk.z, D.power);
    const d = wall ? dutyOf(match, wall.id) : null;
    if (d) d.data.vic = atk.id;                          // 방벽이 돌파를 멈췄다: 우리 공이 되면 steal, 아니면 block
    return;
  }
  // 돌파 승
  if (wall) {
    const d = dutyOf(match, wall.id);
    if (d) decide(match, d, 'miss', false, -1, wall.x, 1, wall.z);
    endEnt(match, wall.id, 'broken');
  }
  if (A.arch === 'dash') A.data.cut = (A.data.cut || 0) + DU.dashCutTicks;
  impact(match, A, wall ? 'wall' : 'player', wall ? [] : [def.id], wall ? atk.x : def.x, 1, wall ? atk.z : def.z, A.power);
  if (D) {
    finish(match, D, 'duel', def.x, 1, def.z);
    // 진 수비 시전자는 발동 중의 무적을 잃고 돌파의 판정대로 튕겨 나간다
    if (def.state === 'special' && def.act) { def.act.inv = false; def.act.stage = 'recovery'; refreshInv(def); }
    const res = def.isGK ? null : specialHit(match, A, def.id, dribbleHitOf(A, def.x - atk.x, def.z - atk.z));
    if ((!res || !res.hit) && def.state === 'special') setState(match, def, 'idle');
  }
}
