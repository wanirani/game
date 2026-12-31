// src/sim/fallback.js — 주입 모듈의 대역 (ARCHITECTURE 18.2절의 표).
//# allFunctionsCalledOnLoad
//
// FallbackAI · FallbackSpecials 는 결정론적이고 난수를 쓰지 않는다. 이것만으로 축구와 격투가 끝까지 돈다(필살기만 없다).
// src/sim/ai/index.js · src/sim/specials/index.js 의 첫날 자리 표시와 simtest --stub 이 쓴다.

import { BALANCE } from '../data/index.js';
import { clamp, hyp2 } from '../core/math.js';
import { emit } from './events.js';

const F = BALANCE.field;
const SHOT_RANGE = 14;        // 골문까지 이 거리 안이면 슛 (거리 — 경기장 크기와 무관, FOOTBALL2 1.4)
const SHOT_HOLD = 20;         // b 를 누르고 있는 틱
const STRIKE_RANGE = 1.5;     // 상대 공 가진 선수가 이 안이면 타격
const GK_LINE_OFF = 1.5;      // 골키퍼가 서는 골문 앞 거리
const ARRIVE = 0.25;          // 이보다 가까우면 서 있는다

function neutralCmd(cmd) {
  cmd.mx = 0; cmd.mz = 0;
  cmd.a = false; cmd.b = false; cmd.c = false; cmd.s = false;
  cmd.ult = false; cmd.sprint = false; cmd.switch = false;
  cmd.gk = null;
  if ('passTo' in cmd) cmd.passTo = -1;
}

/** (tx, tz) 로 향하는 스틱. 가까우면 거리만큼 줄여 걷고, 아주 가까우면 선다. */
function steer(cmd, p, tx, tz) {
  const dx = tx - p.x;
  const dz = tz - p.z;
  const d = hyp2(dx, dz);
  if (d < ARRIVE) return;
  const m = Math.min(1, Math.max(d, 0.3));
  cmd.mx = (dx / d) * m;
  cmd.mz = (dz / d) * m;
}

function nearestFieldPlayer(match, team) {
  const b = match.ball;
  let best = -1; let bestD = Infinity;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const p = l_[i_];
    if (p.team !== team || p.isGK || p.state === 'out') continue;
    const d = hyp2(p.x - b.x, p.z - b.z);
    if (d < bestD - 1e-9) { best = p.id; bestD = d; }
  }
  return best;
}

function thinkGK(match, p) {
  const dir = match.teams[p.team].dir;
  steer(p.cmd, p, -(F.halfLength - GK_LINE_OFF) * dir, clamp(match.ball.z, -2, 2));
}

function thinkCarrier(match, p) {
  const dir = match.teams[p.team].dir;
  const gx = F.halfLength * dir;
  const cmd = p.cmd;
  const dx = gx - p.x;
  const dz = -p.z;
  const d = hyp2(dx, dz);
  cmd.mx = d > 1e-6 ? dx / d : dir;
  cmd.mz = d > 1e-6 ? dz / d : 0;
  if (d >= SHOT_RANGE) return;
  if (p.state === 'idle' || p.state === 'move') cmd.b = true;
  else if (p.state === 'charge' && p.sub === 'shot') cmd.b = p.hold.b < SHOT_HOLD;
}

function strikeIfClose(match, p) {
  const b = match.ball;
  if (b.mode !== 'owned') return;
  const o = match.players[b.owner];
  if (o.team === p.team) return;
  if (hyp2(o.x - p.x, o.z - p.z) > STRIKE_RANGE) return;
  p.cmd.a = !(p.prev & 1); // "누른다" 는 누름 가장자리여야 하므로 한 틱 걸러 눌렀다 뗀다
}

function thinkAI(match) {
  const b = match.ball;
  const chaser = [nearestFieldPlayer(match, 0), nearestFieldPlayer(match, 1)];
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const p = l_[i_];
    if (p.ctrl !== -1) continue;
    neutralCmd(p.cmd);
    if (p.state === 'out') continue;
    if (p.isGK) { thinkGK(match, p); continue; }
    if (b.owner === p.id && b.mode === 'owned') { thinkCarrier(match, p); continue; }
    if (chaser[p.team] === p.id) {
      steer(p.cmd, p, b.x, b.z);
      if (hyp2(b.x - p.x, b.z - p.z) >= ARRIVE) {
        const m = hyp2(p.cmd.mx, p.cmd.mz);
        if (m > 1e-9) { p.cmd.mx /= m; p.cmd.mz /= m; }
      }
    } else {
      const dir = match.teams[p.team].dir;
      const s = F.spawn[p.slot];
      steer(p.cmd, p, s.x * dir + b.x * 0.3, s.z * dir);
    }
    strikeIfClose(match, p);
  }
}

export const FallbackAI = Object.freeze({
  initAI(match) {
    for (let i_ = 0, l_ = match.teams; i_ < l_.length; i_++) { const T = l_[i_]; T.ai = {}; }
    for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const p = l_[i_]; p.ai = {}; }
  },
  thinkAI,
  aiClashMash() {
    return Math.floor(BALANCE.special.clash.mashMax / 2);
  },
  aiGkSpecial() {
    return { use: false, grade: 'ok' };
  },
});

export const FallbackSpecials = Object.freeze({
  initSpecials() {},
  specialKindFor() { return null; },
  canUseSpecial() { return { ok: false, id: null, reason: 'none' }; },
  requestSpecial(match, p, kind) {
    emit(match, 'specialDenied', { by: p.id, kind: kind || null, reason: 'none' });
    return false;
  },
  commitSpecialRequests() {},
  interruptSpecial() {},
  updateSpecials() {},
  onCineStart() {},
  onCineTick() {},
  onCineEnd() {},
  promptPress() {},
});
