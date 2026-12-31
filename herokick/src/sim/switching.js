// src/sim/switching.js — 조종 선수 바꾸기 (GDD 4 · 16.3, GAMEPLAY_SPEC §2). sim-core (AI 를 들여오지 않는다).
//# allFunctionsCalledOnLoad
//
//   modeOf(match)                    'manual' | 'semi' | 'auto' | 'legacy'  (설정 값 off | assist | always, 수련의 assist = legacy)
//   claimRank(match, team, out)      전환할 수 있는 동료를 "공에 닿는 시간(틱)" 순으로 out 에 [{ id, t }] (같으면 id)
//   pressSwitch(match, team, cmd)    전환 버튼 (모든 방식에서): 첫 누름 = 1순위(이미 1순위면 2순위), 40틱 안의 다음 누름 = 얼린 순서의 다음.
//                                    공을 가지고 누르면 스틱 쪽(없으면 가장 앞선) 동료에게 넘기고 그 선수가 공을 가진 동안 잠근다
//   onHumanPass(match, p, q, tx, tz) 사람이 찬 패스 · 크로스 · 헤딩 패스: 그 틱 끝(autoSwitch)에 받는 동료(없으면 도착점에 가장 먼저 닿는 동료)로
//                                    (수동 제외). 그 틱에 상대가 바로 빼앗았으면 넘기지 않는다. 넘긴 뒤에는 공이 날아가는 동안(swHoldUntil)
//                                    빈 곳 패스 · 구역 크로스여도 흐른 공 전환이 차는 선수에게 되돌리지 않는다
//   autoSwitch(match)                7장 11단계: 공 가진 동료 · 수비(상대 곁 · 골문 쪽) · 상대 패스 가로채기 · 흐른 공 (방식별 표 §2.8)
//
// 상태(직렬화): teams[t].swOrder · swAt · swNext · swCd · lockCarrier · swBest · swPrev · swPrevAt · swPass · swHoldUntil. 이 파일의 배열은 틱 안의 임시 값뿐.

import { BALANCE } from '../data/index.js';
import { predictPath } from './physics.js';
import { surfaceAt } from './hazards.js';
import { switchControl } from './input.js';
import { hyp2 } from '../core/math.js';

const IN = BALANCE.input;
const SW = IN.switch;
const L = BALANCE.field.halfLength;
const PING_PONG_TICKS = 60;          // 자동 전환은 방금 떠난 선수에게 이 틱 안에 돌아가지 않는다
const CARRIER_CONE = Math.PI / 3;    // 공을 가지고 누름: 스틱 ±60°
const AIR_MAX_Y = 2.5;               // 이보다 높은 예측 자리는 "닿는 자리"가 아니다

const PATH = [];
const RANK = [];

/** 설정 값 → 방식. 수련(practice) 의 assist 는 예전 동작(공 가진 동료 · 사람 패스의 받는 선수만)을 지킨다. */
export function modeOf(match) {
  const v = match.cfg.options.autoSwitch;
  if (v === 'off') return 'manual';
  if (v === 'always' || v === 'on') return 'auto';
  return match.cfg.mode === 'practice' ? 'legacy' : 'semi';
}

function teamState(T) {
  if (!Array.isArray(T.swOrder)) T.swOrder = [];
  if (!Number.isFinite(T.swAt)) T.swAt = -999;
  if (!Number.isFinite(T.swNext)) T.swNext = 0;
  if (!Number.isFinite(T.swCd)) T.swCd = 0;
  if (!Number.isInteger(T.lockCarrier)) T.lockCarrier = -1;
  if (!Number.isInteger(T.swBest)) T.swBest = -1;
  if (!Number.isInteger(T.swPrev)) T.swPrev = -1;
  if (!Number.isFinite(T.swPrevAt)) T.swPrevAt = -999;
  if (T.swPass === undefined) T.swPass = null;
  if (!Number.isFinite(T.swHoldUntil)) T.swHoldUntil = -999;
  return T;
}

/** 전환 대상이 될 수 있는가 (§2.4): 같은 팀, 골키퍼 아님, 넘어짐 · 일어남 · 떠오름 · 얼음 · 정렬 아님. */
export function switchable(q, team) {
  if (q.team !== team || q.isGK || q.scripted) return false;
  const s = q.state;
  if (s === 'out' || s === 'down' || s === 'getup' || s === 'launched') return false;
  if (s === 'stun' && q.sub === 'freeze') return false;
  return true;
}

const BUSY = { kick: 1, aerial: 1, strike: 1, barge: 1, slide: 1, dodge: 1, spin: 1, stagger: 1, special: 1 };

function busy(q) {
  return BUSY[q.state] ? Math.max(0, q.stateLen - q.stateTick) : 0;
}

function speedOf(match, q) {
  const s = q.stamina > 18 && !q.exhausted ? q.d.sprintSpeed : q.d.runSpeed;
  return Math.max(1, s * surfaceAt(match, q.x, q.z).moveScale);
}

/** 상대 공 주인 c 에 대한 압박 자리까지의 틱 (§2.5): c 에서 우리 골문 쪽 1 m + c 속도의 앞섬, 제친 선수(위쪽)는 벌점. */
function claimCarrier(match, q, c, spd) {
  const dq = match.teams[q.team].dir;
  const gx = -L * dq;
  let ux = gx - c.x; let uz = -c.z;
  const ul = hyp2(ux, uz) || 1;
  ux /= ul; uz /= ul;
  const lead = Math.min(SW.carrierLeadMax, hyp2(q.x - c.x, q.z - c.z) / 7);
  const px = c.x + ux * SW.goalSide + c.vx * lead;
  const pz = c.z + uz * SW.goalSide + c.vz * lead;
  let t = (hyp2(q.x - px, q.z - pz) / spd) * 60 + busy(q);
  if ((q.x - c.x) * dq > SW.beatenX) t += SW.beatenPenalty;
  return t;
}

/** 자유 공: 지금 자리 또는 예측 자리 가운데 먼저 함께 닿는 틱 (높이 2.5 m 위는 빼고). */
function claimFree(match, q, spd, n) {
  const b = match.ball;
  const bz = busy(q);
  let best = (hyp2(q.x - b.x, q.z - b.z) / spd) * 60 + bz;
  if (b.y > AIR_MAX_Y) best = Infinity;
  for (let k = 0; k < n; k++) {
    const P = PATH[k];
    if (P.y > AIR_MAX_Y) continue;
    const reach = (hyp2(q.x - P.x, q.z - P.z) / spd) * 60 + bz;
    const t = Math.max(reach, P.t);
    if (t < best) best = t;
  }
  if (best === Infinity && n > 0) {
    const P = PATH[n - 1];
    best = Math.max(P.t, (hyp2(q.x - P.x, q.z - P.z) / spd) * 60 + bz);
  }
  return best;
}

/**
 * 전환할 수 있는 동료를 공에 닿는 시간 순으로 (§2.5). out = [{ id, t }] 의 앞 칸을 다시 쓴다. 돌려준 값은 칸 수.
 * 우리 공: 주인 0, 나머지는 공까지 거리 · 빠르기. 상대 공: 압박 자리. 자유 공: 예측 경로 하나(48틱, 6틱마다)를 모두가 함께 쓴다.
 */
export function claimRank(match, team, out = RANK) {
  const b = match.ball;
  const owner = b.mode === 'owned' && b.owner >= 0 ? match.players[b.owner] : null;
  let n = 0;
  if (!owner && b.mode === 'free') n = predictPath(match, SW.predictTicks, SW.predictEvery, PATH);
  let c = 0;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const q = l_[i_];
    if (!switchable(q, team)) continue;
    const spd = speedOf(match, q);
    let t;
    if (owner && owner.team === team) t = owner.id === q.id ? 0 : (hyp2(q.x - b.x, q.z - b.z) / spd) * 60 + busy(q);
    else if (owner) t = claimCarrier(match, q, owner, spd);
    else t = claimFree(match, q, spd, n);
    if (!out[c]) out[c] = { id: 0, t: 0 };
    out[c].id = q.id; out[c].t = t;
    c++;
  }
  // 삽입 정렬 (칸 ≤ 4): 같은 시간이면 id
  for (let i = 1; i < c; i++) {
    const e = out[i]; const id = e.id; const t = e.t;
    let j = i - 1;
    while (j >= 0 && (out[j].t > t || (out[j].t === t && out[j].id > id))) { out[j + 1].id = out[j].id; out[j + 1].t = out[j].t; j--; }
    out[j + 1].id = id; out[j + 1].t = t;
  }
  return c;
}

function doSwitch(match, team, id, auto, why) {
  const T = match.teams[team];
  const from = T.ctrl;
  const ok = switchControl(match, team, id, auto, why);
  // 되돌아가기 막기(PING_PONG_TICKS)는 자동 수비 · 흐른 공 · 가로채기 전환에만 — 패스 · 공 가진 동료 · 버튼 전환 뒤에는 걸지 않는다
  if (ok && (why === 'defence' || why === 'loose' || why === 'intercept')) { T.swPrev = from; T.swPrevAt = match.simTick; }
  return ok;
}

/** 지금 조종 선수가 공을 다툴 수 없는 때(이미 닿은 슬라이딩 · 넘어진 · 일어나는 단계, 비틀거림, 어깨치기 · 타격의 회복): 자동 전환이 기다리지 않는다. */
function spent(q) {
  const s = q.state;
  if (s === 'stagger') return true;
  const a = q.act;
  if (s === 'slide') return !!a && (a.phase === 'down' || a.phase === 'rise' || (a.got !== undefined && a.got !== 'none'));
  if ((s === 'barge' || s === 'strike') && a && Number.isFinite(a.startup) && Number.isFinite(a.active)) return q.stateTick >= a.startup + a.active;
  return false;
}

/** 공 가진 상대 c 와 붙어 있는가: engagedDist 안이고 제쳐지지(위쪽으로 beatenX 넘게) 않았다. */
function engaged(match, q, c) {
  if (hyp2(q.x - c.x, q.z - c.z) > SW.engagedDist) return false;
  return (q.x - c.x) * match.teams[q.team].dir <= SW.beatenX;
}

/** 공을 가지고 누름: 스틱 ±60° 안에서 스틱에 가장 가까운 동료, 스틱이 중립이면 가장 앞선 동료. */
function carrierHandoff(match, team, cur, cmd) {
  const dir = match.teams[team].dir;
  const m = cmd ? hyp2(cmd.mx, cmd.mz) : 0;
  let best = null; let bestK = Infinity;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const q = l_[i_];
    if (q.id === cur.id || !switchable(q, team)) continue;
    const dx = q.x - cur.x; const dz = q.z - cur.z;
    const d = hyp2(dx, dz) || 1e-6;
    let k;
    if (m >= IN.aimNeutral) {
      const cos = (dx * cmd.mx + dz * cmd.mz) / (d * m);
      const ang = Math.acos(Math.max(-1, Math.min(1, cos)));
      if (ang > CARRIER_CONE) continue;
      k = ang + d * 0.005;
    } else k = -q.x * dir;
    if (k < bestK - 1e-9 || (Math.abs(k - bestK) <= 1e-9 && best && q.id < best.id)) { best = q; bestK = k; }
  }
  return best;
}

const HOME_TICKS = 18;
/** 전환 단추로 골키퍼를 고를 수 있는가: 골키퍼를 넘겨받는 경기에서만 (GROW_SPEC 5.2, human_gk.js) */
const canKeep = (match, q) => match.core.mineGK === true && q.isGK && q.state !== 'out' && !q.scripted;
/** 두 번 누르면 내 선수로 (도전 모드, CAREER_SPEC S-11 · SHOP_SPEC 4.1). 이미 내 선수이거나 넘겨받을 수 없으면 거짓이고 보통의 전환이 돈다 */
function toMine(match, team, T) {
  const id = team * 5 + (match.cfg.options.mySlot || 0);
  if (T.ctrl === id || !(switchable(match.players[id], team) || canKeep(match, match.players[id]))) return false;
  if (T.lockCarrier === id) T.lockCarrier = -1;
  if (!doSwitch(match, team, id, false, 'button')) return false;
  T.swCd = Math.max(T.swCd, modeOf(match) === 'auto' ? SW.defCooldown.auto : SW.defCooldown.semi);
  return true;
}

/** 전환 버튼 (§2.6). 모든 방식에서 쓴다. input.routeInputs 가 부른다 (switchCd · 연출 정지는 거기서 걸렀다). */
export function pressSwitch(match, team, cmd) {
  const T = teamState(match.teams[team]);
  if (T.human < 0) return false;
  const cur = T.ctrl >= 0 ? match.players[T.ctrl] : null;
  const now = match.simTick;
  if (T.swTap !== undefined) { const twice = now - T.swTap <= HOME_TICKS; T.swTap = now; if (twice && toMine(match, team, T)) return true; }
  let pick = -1;
  if (match.core.mineGK === true && modeOf(match) === 'manual' && cur && !cur.isGK && !cur.hasBall && match.core.gkh && match.core.gkh.risk) pick = team * 5;      // 자동 전환을 끈 사람: 골문이 위험할 때의 첫 누름은 골키퍼
  else if (cur && cur.hasBall && !cur.isGK) {
    const q = carrierHandoff(match, team, cur, cmd);
    if (!q) return false;
    T.lockCarrier = cur.id;
    pick = q.id;
  } else if (now - T.swAt > SW.cycleWindowTicks || !T.swOrder.length) {
    const n = claimRank(match, team, RANK);
    T.swOrder = [];
    for (let i = 0; i < n; i++) T.swOrder.push(RANK[i].id);
    if (n) pick = RANK[0].id === T.ctrl ? (n > 1 ? RANK[1].id : -1) : RANK[0].id;
  } else {
    const order = T.swOrder;
    const len = order.length;
    const at = order.indexOf(T.ctrl);
    for (let k = 1; k <= len; k++) {
      const id = order[(at + k + len) % len];
      if (id !== T.ctrl && switchable(match.players[id], team)) { pick = id; break; }
    }
  }
  T.swAt = now;
  if (pick < 0) return false;
  const ok = doSwitch(match, team, pick, false, 'button');
  // 사람이 고른 선수를 자동 전환이 곧바로 뺏지 않게
  if (ok) T.swCd = Math.max(T.swCd, modeOf(match) === 'auto' ? SW.defCooldown.auto : SW.defCooldown.semi);
  return ok;
}

/** 자유 공이 (tx, tz) 로 갈 때 그 자리에 가장 먼저 닿는 동료 (차는 선수 제외). */
function earliestAt(match, team, tx, tz, except) {
  let best = null; let bestT = Infinity;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const q = l_[i_];
    if (q.id === except || !switchable(q, team)) continue;
    const t = hyp2(q.x - tx, q.z - tz) / speedOf(match, q) + busy(q) / 60;
    if (t < bestT - 1e-9 || (Math.abs(t - bestT) <= 1e-9 && best && q.id < best.id)) { best = q; bestT = t; }
  }
  return best;
}

/**
 * 사람이 조종하는 p 가 패스를 찬 틱 (actions.releasePass · releaseAerial). q = 받는 동료(없으면 null), (tx, tz) = 겨냥점.
 * 수동: 없음. legacy: 받는 동료만. 반자동 · 자동: 받는 동료, 없으면 겨냥점에 먼저 닿는 동료.
 */
export function onHumanPass(match, p, q, tx, tz) {
  const T = teamState(match.teams[p.team]);
  if (T.human < 0 || T.ctrl !== p.id) return false;
  const mode = modeOf(match);
  if (mode === 'manual') return false;
  T.lockCarrier = -1;
  // 넘김은 이 틱의 끝(rulesPost → autoSwitch)에서: 같은 틱에 상대가 공을 막아 빼앗으면 넘기지 않는다 (넘겼다가 되돌아오는 깜빡임이 없다)
  T.swPass = { tick: match.simTick, from: p.id, to: q ? q.id : -1, tx, tz };
  return true;
}

/** 공이 (tx, tz) 에 닿을 때까지의 대략의 틱 (넘겨받은 선수를 지키는 시간). 크로스는 b.pass.arrive. */
function flightTicks(match, tx, tz) {
  const b = match.ball;
  if (b.pass && Number.isFinite(b.pass.arrive)) return Math.max(0, b.pass.arrive - match.simTick);
  const d = hyp2(tx - b.x, tz - b.z);
  const v = hyp2(b.vx, b.vz);
  return Math.min(SW.passHoldMax, (d / Math.max(4, v * 0.6)) * 60);
}

/** onHumanPass 가 적어 둔 넘김을 이 틱의 끝에 한다. 공이 아직 그 패스로 날아가는 중일 때만. */
function handPass(match, team, T, mode) {
  const sp = T.swPass;
  T.swPass = null;
  if (!sp || sp.tick !== match.simTick || T.ctrl !== sp.from) return;
  const b = match.ball;
  if (b.mode !== 'free' || !b.pass || b.pass.from !== sp.from || b.pass.tick !== sp.tick) return;
  let r = sp.to >= 0 ? match.players[sp.to] : null;
  if (r && (r.isGK || !switchable(r, team))) { if (mode === 'legacy') return; r = null; }
  else if (!r && mode === 'legacy') return;
  if (!r) r = earliestAt(match, team, sp.tx, sp.tz, sp.from);
  if (!r || !doSwitch(match, team, r.id, true, 'pass')) return;
  // 받는 선수(빈 곳 · 구역 크로스는 먼저 닿는 선수)를 공이 닿을 때까지 지킨다
  T.swHoldUntil = match.simTick + Math.round(flightTicks(match, sp.tx, sp.tz)) + SW.passHoldExtra;
}

function curClaim(rank, n, id) {
  for (let i = 0; i < n; i++) if (rank[i].id === id) return rank[i].t;
  return Infinity;
}

/** 7장 11단계 (play). §2.8 의 표. */
export function autoSwitch(match) {
  const b = match.ball;
  const mode = modeOf(match);
  for (let team = 0; team < 2; team++) {
    const T = match.teams[team];
    if (T.human < 0) continue;
    teamState(T);
    if (T.swCd > 0) T.swCd = Math.max(0, T.swCd - 1);
    if (T.swPass) handPass(match, team, T, mode);
    const owner = b.mode === 'owned' && b.owner >= 0 ? match.players[b.owner] : null;
    if (T.lockCarrier >= 0 && !(owner && owner.id === T.lockCarrier)) T.lockCarrier = -1;
    const ours = !!owner && owner.team === team;
    // HUD 미리 보기 (6틱마다, 모든 방식)
    const evalTick = match.simTick >= T.swNext;
    if (mode === 'manual') {
      if (evalTick) { T.swNext = match.simTick + SW.evalEvery.semi; const n = claimRank(match, team, RANK); T.swBest = n ? RANK[0].id : -1; }
      continue;
    }
    // 1. 공 가진 동료 (잠금이 아니면)
    if (ours && owner.id !== T.ctrl && !owner.isGK && T.lockCarrier !== owner.id) {
      doSwitch(match, team, owner.id, true, 'owner');
      T.swBest = owner.id;
      continue;
    }
    if (mode === 'legacy' || ours || T.ctrl < 0) continue;
    if (match.core.mineGK === true && match.players[T.ctrl].isGK) continue;          // 골키퍼를 쥔 동안에는 human_gk.keeperTurn 이 정한다
    // 우리 필살 슛이 날아가는 동안에는 찬 선수를 그대로 쥔다: 공이 지나친 동료에게 넘겼더니 결과가 난 뒤 내 선수가 화면 밖 멀리에 있었다.
    // 결과를 보여 주는 느린 동안(spx.show) 아래의 규칙이 공에 가까운 동료를 고른다
    if (b.mode === 'special' && b.sp && b.sp.by >= 0 && match.players[b.sp.by].team === team) continue;
    // 우리 패스가 알려진 동료에게 날아가는 중이거나, 사람이 찬 패스 · 크로스를 넘겨받은 선수가 공을 기다리는 중:
    // 받는 틱의 공 주인 규칙에 맡긴다 (빈 곳 패스 · 구역 크로스여도 차는 선수에게 되돌리지 않는다)
    const pass = b.mode === 'free' ? b.pass : null;
    const ourPass = !!pass && pass.from >= 0 && match.players[pass.from].team === team;
    if (ourPass && (pass.to >= 0 || match.simTick <= T.swHoldUntil)) continue;
    const oppStruck = !!pass && !ourPass && pass.from >= 0 && pass.tick === match.simTick;
    // 필살 슛의 결과가 막 났다 · 카메라가 막 돌아온다: 공에 가장 먼저 닿는 동료를 바로 쥔다 (제 속도로 돌아올 때 내 선수가 공 곁에 있게)
    const show = match.spx ? match.spx.show : null;
    const verdict = !!show && (match.simTick - show.from <= 2 || Math.abs(show.until - match.simTick - BALANCE.special.flight.resultBack) <= 1);
    if (!oppStruck && !verdict && !evalTick) continue;
    const S = mode === 'auto' ? 'auto' : 'semi';
    T.swNext = match.simTick + SW.evalEvery[S];
    const n = claimRank(match, team, RANK);
    if (!n) continue;
    T.swBest = RANK[0].id;
    const cur = match.players[T.ctrl];
    const curOut = !switchable(cur, team) || spent(cur);
    const curFree = cur.state === 'idle' || cur.state === 'move';
    if (!curFree && !curOut) continue;                  // 행동 중이면 끝날 때까지 기다린다
    if (!curOut && !verdict && (cur.cmd.a || cur.cmd.b || cur.cmd.s)) continue;   // 버튼을 누르고 있다 (결과가 난 틱의 누름은 연타의 남은 손가락이다)
    const best = match.players[RANK[0].id];
    if (best.id === cur.id) continue;
    if (!verdict && best.id === T.swPrev && match.simTick - T.swPrevAt < PING_PONG_TICKS) continue;
    const curT = curClaim(RANK, n, cur.id);
    const gainT = curT - RANK[0].t;
    let why; let gain; let cd;
    if (owner && !verdict) {
      if (!curOut && engaged(match, cur, owner)) continue;
      why = 'defence'; gain = SW.defGain[S]; cd = SW.defCooldown[S];
      if (T.swCd > 0) continue;
    } else if (verdict) {
      why = 'loose'; gain = 1; cd = SW.looseCooldown[S];
    } else if (oppStruck) {
      why = 'intercept'; gain = SW.interceptGain[S]; cd = SW.looseCooldown[S];
    } else {
      if (!curOut && hyp2(cur.x - b.x, cur.z - b.z) <= SW.engagedDist && b.y < AIR_MAX_Y) continue;
      why = 'loose'; gain = SW.looseGain[S]; cd = SW.looseCooldown[S];
      if (T.swCd > 0) continue;
    }
    if (!(gainT >= gain)) continue;
    if (!curOut && !verdict && why !== 'intercept' && curT <= SW.keepWithin[why][S]) continue;   // 지금 선수도 곧 닿는다
    if (doSwitch(match, team, best.id, true, why)) T.swCd = cd;
  }
}
