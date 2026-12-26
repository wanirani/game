// src/gfx/camera/director.js — 필살기 · 격돌의 연출 감독 (ARCHITECTURE 12.5 · 20.10절, BRIEF 5.1). 담당 gfx-camera.
//# allFunctionsCalledOnLoad
// CameraDirector(camera.js)가 special · clash 사건을 여기로 넘긴다. 여기서는 "어느 샷을 언제 얼마 동안" 만 정하고,
// 샷의 자세는 shots.js 의 표(SHOTS · EXTRA_SHOTS), 섞기 · 멈춤 · 추적은 CameraDirector 의 _start · _queueShot · _hold · _return 이 한다.
//
//   필살 슛 · 궁극기 (PLAY3 2.7): 컷인 뒤에서 자리를 잡고 결과가 끝날 때까지 카메라 하나 (camera/way.js). 끊지 않고, 아무도 가져가지 못한다.
//                      소환물이 함께 차는 궁극기만 차는 동안 소환물의 샷(ship · summon · dolly)으로 찍고, 발사 때 way 로 옮겨 온다
//     special{release} → way.age   · clash{start} → way.meet   · clash{result} · 막힌 flight{end} → way.res
//   돌파 · 수비: 멈추는 컷인이면 approach (시전자에게 다가감), 준비 동작에는 당긴 중계 (12.5절). 띠로만 알리면 카메라는 그대로 둔다
//   way 가 없는 격돌(시작 상태를 바로 만든 시험 등): 세이브 샷 → gkClash, 결과가 나면 returnTicks 에 걸쳐 중계로
//   맞대결 duel{start}: 반반 그림 아래에서 두 사람에게 다가가 승부가 난 느린 화면까지 (onDuel)
// 장면 값 s = { C, f, l, Pc, advance, ball, G } — Pc 는 14.5절의 차는 점(BALANCE.special.choreo 의 at · advance)이다.

import * as THREE from '../three.js';
import { BALANCE } from '../../data/index.js';
import { SHOTS, EXTRA_SHOTS, SHIP_BACK } from './shots.js';
import { FLIGHT_CAM, flightPose, fitFlight } from '../flightlook.js';

const XYZ = [['x', 0], ['y', 1], ['z', 2]];

const CAM = BALANCE.camera;
const CHOREO = (BALANCE.special && BALANCE.special.choreo) || { ultPre: 48, launch: {} };
const TICK = 1 / 60;
const BLEND_IN = CAM.special.dollyTicks * TICK;
const APPROACH_HOLD = 0.3;              // 컷인이 끝나고 windup 사건이 올 때까지 (중계로 한 프레임 튀지 않게)
const QUICK_CLASH = (BALANCE.special && BALANCE.special.clash && BALANCE.special.clash.quickTicks) || 20;
const SAVE_SHARE = 0.4;                 // 격돌 정지에서 세이브 샷이 차지하는 앞 몫 (20.10절)
const RELEASE_HOLD = 6 * TICK;
const SUMMON_MIN = 32;                  // 궁극기: 소환물을 보여 주는 샷의 최소 틱
const DUTCH = (CAM.clash.dutchDeg * Math.PI) / 180;
const CLASH_RETURN = (CAM.special.returnTicks || 17) * TICK;   // 격돌 결과 → 중계 (GDD 12.2)
const SHIP_FLIGHT = { back: 5, up: 2.2, tail: 4.5 };   // 거북선 비행: 비행 카메라를 더 물리는 거리와 높이, 차는 점에서 배꼬리까지 (m)
/** 키 큰 수비 소환물의 높이 (m, fx/defensefx.js SIGS 의 모양에서 쟀다). 양수는 공을 가진 상대 뒤, 음수는 시전자 곁에 선다. 당긴 중계가 꼭대기까지 담는다 */
const TALL = Object.freeze({
  great_stele: 4.9, uproot_mountains: 4.2, colossus_step: 5.1, austerlitz_mist: 5, empty_fort: 4.1, pharos_beam: 4.4, tilbury_speech: 4.2, void_scroll: 4.1,
  oliphant_blast: -3.4, pendragon_flame: -4.9, nemean_grapple: -4.5, sealed_door: -4.8,
});
const PULLED_TAIL = 0.4;                // 돌파 · 수비의 당긴 중계를 준비 동작 뒤로 더 끄는 초

/** 맞대결의 카메라: 두 사람에게서 물러서는 거리(m)와 두 사람 사이 1 m 마다 더할 몫 · 가장 먼 거리 · 터치라인 밖으로 나가도 되는 거리, 옮겨 오는 틱, 승부가 난 느린 화면 뒤로 더 머무는 틱 */
const DUEL = Object.freeze({ back: 6.4, wide: 0.75, max: 10.5, out: 3.5, join: 16, after: 8, high: 0.36 });

const GOAL_LINE = BALANCE.field.halfLength;
const LINE_MARGIN = 0.3;                // 카메라가 골라인에서 경기장 쪽으로 이만큼은 떨어져 있게
const _probePos = new THREE.Vector3();
const _probeLook = new THREE.Vector3();
const _fp = { px: 0, py: 0, pz: 0, lx: 0, ly: 0, lz: 0 };
const _isBehindLine = (shot, s, k) => { shot(k, s, _probePos, _probeLook); return Math.abs(_probePos.x) > GOAL_LINE - LINE_MARGIN; };

/** 세이브 샷의 장면 값 sv 를 고쳐, 샷의 카메라가 골라인 뒤(그물 안 · 골문 뒤)로 가지 않게 한다.
 *  SHOTS 는 f 를 "시전자가 노리는 쪽"으로 읽는다 — 골키퍼에게는 공이 오는 쪽(골키퍼 → 공)이다. 격돌의 f(공 → 골키퍼)를 그대로 주면
 *  low 가 골키퍼 2.6 m 뒤, 그물 안 0.35 m 높이에 서서 골대 기둥과 골키퍼의 등을 찍었다(섞이는 동안 기둥을 뚫고 지나갔다).
 *  샷마다 표를 두지 않고 끝 자세(k = 1)와 첫 자세(k = 0)를 재어 본다: 원래 방향이 골라인 뒤면 뒤집고, 뒤집어도 뒤면 원래대로 둔다. */
function fieldSide(shot, sv) {
  if (!_isBehindLine(shot, sv, 1) && !_isBehindLine(shot, sv, 0)) return false;
  sv.f.negate();
  sv.l.negate();
  if (_isBehindLine(shot, sv, 1)) { sv.f.negate(); sv.l.negate(); return false; }
  return true;
}

const SUMMON_R = 1.7, UP = new THREE.Vector3(0, 1, 0);
/** 시전자와 카메라 사이를 다른 선수가 얼마나 막는지 (작을수록 좋다). 첫 자세 · 가운데 · 끝 자세를 잰다 */
function blocked(shot, s, match, by) {
  let n = 0;
  for (let k = 0; k <= 1; k += 0.5) {
    shot(k, s, _probePos, _probeLook);
    const cx = _probePos.x, cz = _probePos.z, dx = s.C.x - cx, dz = s.C.z - cz, L2 = dx * dx + dz * dz || 1;
    if (Math.abs(cz) > BALANCE.field.halfWidth + 3) n += 0.6;
    for (const p of match.players) {
      if (p.id === by) continue;
      const nx = p.x - cx, nz = p.z - cz, nd = Math.hypot(nx, nz), fr = (nx * dx + nz * dz) / (Math.sqrt(L2) * (nd || 1));
      if (nd < 2.4 && fr > 0.55) n += 0.5;                      // 카메라 코앞의 선수는 화면 가장자리에 큰 덩어리로 걸린다
      const t = (nx * dx + nz * dz) / L2;
      if (t < -0.05 || t > 0.85) continue;                     // 시전자 곁 · 뒤의 선수는 막지 않는다
      if (Math.hypot(nx - dx * t, nz - dz * t) < 0.5 + 0.9 * t + 0.35) n += 1.2 - t;   // 카메라에 가까울수록 크게 가린다
    }
    for (const e of match.ents || []) {                        // 소환물 속으로 들어가거나 뒤에 가려지지 않게
      if (!e.summon || e.summon === 'turtle_ship') continue;
      const t = ((e.x - cx) * dx + (e.z - cz) * dz) / L2;
      if (t > -0.3 && t < 0.85 && Math.hypot(e.x - cx - dx * t, e.z - cz - dz * t) < SUMMON_R) n += 1.4 - Math.max(0, t);
    }
  }
  return n;
}
/** 앞을 막는 선수가 있으면 샷을 반대 옆에서 찍는다 (자리의 l 만 뒤집는다. 차는 점 Pc 는 그대로).
 *  시전자 둘레를 도는 샷(orbit)은 등 뒤에 소환물이 있으면 옆에서 돌기 시작한다 */
function clearSide(shot, s, match, by) {
  const a = blocked(shot, s, match, by); if (a < 0.3) return s;
  let best = s, low = a - 0.2;
  const list = [{ ...s, l: s.l.clone().negate() }];
  if (shot === SHOTS.orbit) for (const w of [1, -1]) list.push({ ...s, f: s.f.clone().applyAxisAngle(UP, w * 1.2) });
  for (const o of list) { const b = blocked(shot, o, match, by); if (b < low) { low = b; best = o; } }
  return best;
}

/** 수평 방향 (ax,az)→(bx,bz) 의 단위 벡터. 같으면 +X */
export function dirXZ(ax, az, bx, bz, out) {
  const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz);
  return l > 1e-4 ? out.set(dx / l, 0, dz / l) : out.set(1, 0, 0);
}

/** 14.5절의 차는 점 Pc = C + f × advance + l × at[0] + ŷ × at[1] + f × at[2]. launch 가 없으면 가슴 앞 */
export function kickPoint(C, f, l, launch, out) {
  const L = launch && CHOREO.launch[launch];
  if (!L) return out.copy(C).addScaledVector(f, 0.6).setY((C.y || 0) + 0.35);
  out.copy(C).addScaledVector(f, (L.advance || 0) + L.at[2]).addScaledVector(l, L.at[0]);
  out.y = (C.y || 0) + L.at[1];
  return out;
}

/** 궁극기의 소환 준비 몫 (act.ultPre). 시뮬레이션의 값이 있으면 그것, 없으면 CHOREO 로 계산 */
export function ultPreShare(match, by, launch) {
  const p = match && match.players && match.players[by];
  const a = p && p.act && typeof p.act.ultPre === 'number' ? p.act.ultPre : null;
  if (a !== null) return a;
  const L = launch && CHOREO.launch[launch];
  const lead = L ? L.lead : 60;
  return CHOREO.ultPre / (lead + CHOREO.ultPre);
}

function duelShot(k, s, pos, look) {
  const f = s.t ? 0.1 : 1; s.t = 1;                       // 승부가 난 뒤 달려 나가는 쪽을 천천히 따라간다
  s.m.x += ((s.a.x + s.d.x) / 2 - s.m.x) * f; s.m.z += ((s.a.z + s.d.z) / 2 - s.m.z) * f;
  look.set(s.m.x, 0.95, s.m.z);
  pos.copy(s.m).addScaledVector(s.n, s.far); pos.y = 0.95 + s.far * DUEL.high;
  return CAM.fovDeg;
}

export class SpecialDirector {
  /** cam = CameraDirector */
  constructor(cam) {
    this.cam = cam;
    this.saveCam = new Map();             // gk id → 세이브의 camera
  }

  reset() { this.saveCam.clear(); this.flight = null; }

  _pos(match, id, out) {
    const p = match && match.players && match.players[id];
    if (p) return out.set(p.x, p.y || 0, p.z);
    const b = match && match.ball;
    return out.set(b ? b.x : 0, 0, b ? b.z : 0);
  }

  /** 20.10절의 장면 값. tx,tz = 목표(없으면 시전자 팀이 공격하는 골문 가운데) */
  scene(match, by, tx, tz, launch) {
    const C = this._pos(match, by, new THREE.Vector3());
    const p = match && match.players && match.players[by];
    let goalX = p && match.teams && match.teams[p.team] ? match.teams[p.team].dir * BALANCE.field.halfLength : BALANCE.field.halfLength;
    if (!Number.isFinite(goalX)) goalX = BALANCE.field.halfLength;
    const f = dirXZ(C.x, C.z, Number.isFinite(tx) ? tx : goalX, Number.isFinite(tz) ? tz : 0, new THREE.Vector3());
    const l = new THREE.Vector3(f.z, 0, -f.x);
    const Pc = kickPoint(C, f, l, launch, new THREE.Vector3());
    const L = launch && CHOREO.launch[launch];
    return { C, f, l, Pc, advance: L ? L.advance || 0 : 2, ball: new THREE.Vector3(), G: null };
  }

  /** 비행 카메라의 장면 값: 공이 떠난 점에서 한 번 정한다. 골문이 너무 가까우면(minDist) null — 있던 자세로 격돌까지 간다 */
  flightScene(match, by, x, z) {
    const p = match && match.players && match.players[by];
    const goalX = (p && match.teams && match.teams[p.team] ? match.teams[p.team].dir : 1) * GOAL_LINE;
    if (Math.abs(goalX - x) < FLIGHT_CAM.minDist) return null;
    const o = flightPose(x, z, goalX, _fp);
    let fx = x, fz = z;                                    // 화각을 맞추는 뒤쪽 끝: 시전자, 거북선은 배꼬리
    // 거북선이 공과 함께 달린다: 배 전체와 공이 가는 길이 보이게 더 뒤, 더 높이에서
    if ((match.ents || []).some((e) => e.owner === by && e.summon === 'turtle_ship')) {
      const dx = o.px - goalX, dz = o.pz, d = Math.hypot(dx, dz) || 1, lim = GOAL_LINE - FLIGHT_CAM.margin;
      const tx = x - goalX, tl = Math.hypot(tx, z) || 1; fx = x + (tx / tl) * SHIP_FLIGHT.tail; fz = z + (z / tl) * SHIP_FLIGHT.tail;
      o.px += (dx / d) * SHIP_FLIGHT.back; o.pz += (dz / d) * SHIP_FLIGHT.back; o.py += SHIP_FLIGHT.up;
      if (o.px * -Math.sign(goalX) > lim) o.px = -Math.sign(goalX) * lim;
    }
    const fov = fitFlight(o, fx, fz, goalX, this.cam._fopts.aspect);
    return { pos: new THREE.Vector3(o.px, o.py, o.pz), look: new THREE.Vector3(o.lx, o.ly, o.lz), lift: 0, gone: 0, goalX, fov, low: o.low };
  }

  /** 지금 걸린 필살 슛의 카메라 (없으면 null) */
  _way() { const c = this.cam._cur; return c && c.s && c.s.way ? c.s : null; }

  /** 필살 슛의 카메라를 건다. join = 옮겨 오는 틱의 이름(way.js 의 WAY: settle · join · joinFar). tx · tz = 노리는 곳(아직 모르면 골문 쪽) */
  _startWay(match, ev, join, advance, after = 0) {
    const cam = this.cam, by = ev.by, p = match.players[by], gx = match.teams[p.team].dir * GOAL_LINE;
    const W = cam._wayMod; if (!W) return null;                                            // 못 받았으면 경기 카메라가 그대로 본다
    const way = W.makeWay(match, by, Number.isFinite(ev.tx) ? ev.tx : gx, Number.isFinite(ev.tz) ? ev.tz : p.z * 0.3, { advance, big: ev.archetype === 'giant' });
    const opts = { by, blend: join ? W.WAY[join] * TICK : 0, endless: true };
    if (after) { cam._queueShot('flight', EXTRA_SHOTS.driven, way, 1, opts); return way; }      // 궁극기: 소환물을 보여 준 샷이 끝나면 이 카메라가 잇는다
    cam._pulled = null; cam._queue.length = 0;
    cam._start('flight', EXTRA_SHOTS.driven, way, 1, opts);
    return way;
  }

  /** 공이 만나지 않고 끝났다 (벽 · 몸에 막힘 · 빗나감): 그 자리를 결과로 보여 준다. 만났으면 clash{result} 가 정한다 */
  onFlight(ev, match) {
    const way = this._way();
    if (way && ev.phase === 'end' && way.age >= 0 && way.meet < 0 && !(match.clash && match.clash.stage !== 'result')) this.cam._wayMod.resultWay(way, null);
  }

  /** 필드의 맞대결 (필살 돌파 대 필살 수비): 반반 그림 아래에서 두 사람에게 다가가 맞물린 순간과 승부를 크게 보여 준다. 지금 카메라가 보는 쪽에서 다가가므로 왼쪽 · 오른쪽이 뒤바뀌지 않는다 */
  onDuel(ev, match) {
    const cam = this.cam, on = cam._cur;
    if (ev.stage !== 'start') { if (on && on.name === 'duel') on.dur = on.t + (BALANCE.special.duel.slowTicks + DUEL.after) * TICK; return; }
    if (this._way()) return;
    const a = match.players[ev.atk], d = match.players[ev.def], from = cam._pose.pos;
    if (!a || !d) return;
    const m = new THREE.Vector3((a.x + d.x) / 2, 0, (a.z + d.z) / 2), n = dirXZ(m.x, m.z, from.x, from.z, new THREE.Vector3());
    const wide = Math.hypot(a.x - d.x, a.z - d.z), far = Math.min(DUEL.max, DUEL.back + wide * DUEL.wide);
    const room = n.z ? (BALANCE.field.halfWidth + DUEL.out - m.z * Math.sign(n.z)) / Math.abs(n.z) : far;
    cam._pulled = null;
    cam._start('duel', duelShot, { a, d, m, n, far: Math.max(5, Math.min(far, room)), t: 0 }, (ev.len + BALANCE.special.duel.slowTicks + DUEL.after) * TICK, { blend: DUEL.join * TICK, by: ev.atk });
  }

  onSpecial(ev, match) {
    const cam = this.cam;
    if (cam._cur && cam._cur.name === 'duel') return;                                      // 맞물린 두 사람에게서 눈을 떼지 않는다
    const by = ev.by;
    const on = this._way();
    if (on && by !== on.by && (on.age < 0 || match.ball.sp || on.res >= 0)) return;        // 차는 모습부터 결과까지 누구의 필살기도 카메라를 가져가지 않는다 (막으러 온 벽은 같은 그림 안에 선다)
    if (ev.kind === 'save') {                                                              // 세이브의 그림은 만남(onClash)이다: 샷 이름만 기억해 둔다
      if (ev.phase === 'windup') this.saveCam.set(by, SHOTS[ev.camera] ? ev.camera : 'side');
      return;
    }
    const shot = ev.kind === 'shot' || ev.kind === 'ultimate';
    if (shot && ev.phase === 'cutin') { this._startWay(match, ev, 'settle', 0); return; }
    if (ev.phase === 'cutin') {
      if (!(ev.len > 0)) return;                                                           // 띠: 경기가 흐르고 카메라도 그대로
      const s = this.scene(match, by, undefined, undefined, ev.launch);
      const cine = match.cine;
      const len = cine && cine.len ? (cine.len - (cine.t || 0)) * TICK : (ev.len || 60) * TICK;
      cam._pulled = null;
      cam._start('approach', EXTRA_SHOTS.approach, s, len, { blend: BLEND_IN, by, hold: APPROACH_HOLD });
      return;
    }
    if (ev.phase === 'windup') {
      const realSec = ((ev.ticks || 30) / Math.max(0.05, ev.slow || 1)) * TICK;
      if (ev.kind === 'dribble' || ev.kind === 'defense') {
        cam._pulled = { caster: by, left: realSec + PULLED_TAIL, tall: TALL[ev.id] || 0 };
        if (cam._cur) cam._follow.snap(match, cam._followOpts());                            // 컷인의 샷 뒤에서 미리 시전자에게 다가가 있다가 섞여 나온다
        cam._return(BLEND_IN);
        return;
      }
      const pre = ev.ultimate ? ultPreShare(match, by, ev.launch) : 0;
      const L = CHOREO.launch[ev.launch];
      if (!(pre > 0 && pre < 1)) { this._startWay(match, ev, 'join', L ? L.advance || 0 : 2); return; }
      const s = this.scene(match, by, ev.tx, ev.tz, ev.launch);
      const ent = (match.ents || []).find((e) => e.owner === by && e.summon);
      const s0 = { ...s, C: ent ? new THREE.Vector3(ent.x, ent.y || 0, ent.z) : s.C.clone() };
      if (ent && ent.summon === 'turtle_ship') {
        // 카메라는 중계와 같은 쪽(+z)에 선다 — 그쪽이 관중석에 막히면 반대쪽
        const side = s.l.z >= 0 ? 1 : -1, room = s0.C.z + 9 < BALANCE.field.halfWidth + 5;
        cam._start('ship', EXTRA_SHOTS.ship, { ...s, D: s0.C.clone().addScaledVector(s.f, -SHIP_BACK), n: s.l.clone().multiplyScalar(room ? side : -side), pre }, realSec, { by, hold: 1 });
        return;
      }
      const se = { ...s, E: s0.C, l: s.l.clone().multiplyScalar(s.l.z >= 0 ? 1 : -1) };
      if (ent && ev.launch !== 'summon') { this._startWay(match, ev, 'join', L ? L.advance || 0 : 2); return; }      // 검 · 독수리 · 거상 · 매듭 · 용은 차는 사람과 골문 사이에 선다: 처음부터 결과까지 한 카메라로 다 보인다
      if (ent) {                                            // 대포: 시전자가 포구 앞으로 걸어 나온다. 돌지 않고 그 앞에서 끝까지 둘을 함께 본다
        se.C = s.C.clone().addScaledVector(s.f, s.advance); se.low = true;
        if (!_isBehindLine(EXTRA_SHOTS.summon, se, 0)) { cam._start('summon', EXTRA_SHOTS.summon, clearSide(EXTRA_SHOTS.summon, se, match, by), realSec, { by, hold: 1 }); return; }
      }
      // 무엇이 나타났는지 먼저, 그다음은 차는 모습부터 결과까지 한 카메라로. 앞의 샷은 적어도 SUMMON_MIN 틱 (짧으면 읽지 못한다)
      const front = ent && !_isBehindLine(EXTRA_SHOTS.summon, se, 0), first = Math.min(realSec * 0.6, Math.max(SUMMON_MIN * TICK, realSec * pre));
      if (front) cam._start('summon', EXTRA_SHOTS.summon, clearSide(EXTRA_SHOTS.summon, se, match, by), first, { by });
      else cam._start('dolly', SHOTS.dolly, clearSide(SHOTS.dolly, s0, match, by), first, { by });
      this._startWay(match, ev, front ? null : 'join', L ? L.advance || 0 : 2, 1);           // 앞에서 등 뒤로는 끊는다 (섞으면 시전자를 스쳐 지나간다)
      return;
    }
    if (ev.phase === 'release') {
      if (cam._cur && cam._cur.by !== by) return;
      const sp = match.ball && match.ball.sp;
      if (!sp || sp.by !== by) {                              // 돌파 · 수비: 그 자세로 잠깐 멈췄다가 중계로
        if (cam._cur) { cam._hold(RELEASE_HOLD); cam._queue.length = 0; }
        return;
      }
      const way = this._way() || this._startWay(match, { by, tx: sp.target ? sp.target.x : NaN, tz: sp.target ? sp.target.z : NaN, archetype: ev.archetype }, 'joinFar', 0);
      if (!way) return;
      way.age = 0;
      const line = sp.aux && sp.aux.line;                     // 공이 갈 길의 점들 (sim/specials/shot.js 가 발사 때 적는다)
      if (line && line.length > 3) cam._wayMod.rePick(way, match, (u, o) => { const n = line.length / 3 - 1, k = Math.min(n - 1, Math.floor(u * n)), f = u * n - k, i = k * 3; for (const [a, j] of XYZ) o[a] = line[i + j] + (line[i + 3 + j] - line[i + j]) * f; return o; });
      return;
    }
    if (ev.phase === 'end') {
      if (cam._pulled && cam._pulled.caster === by) cam._pulled = null;
      const cur = cam._cur;
      if (cur && cur.by === by && cur.s && cur.s.way && cur.s.age < 0) { cam._return(); return; }      // 차기 전에 끊겼다
      if (cur && cur.by === by && !(cur.s && cur.s.way) && cur.name !== 'goalNet' && cur.name !== 'goalOrbit' && cur.name !== 'gkClash' && cur.name !== 'flight') cam._return();   // way 는 camera.js 가 결과까지 보여 주고 돌아온다
    }
  }

  /** 격돌의 장면 값: C = 격돌 점, G = 골키퍼, f = 공이 가는 쪽(공 → 골키퍼) */
  clashScene(match, ev) {
    const G = this._pos(match, ev.gk, new THREE.Vector3());
    const b = match && match.ball;
    const at = new THREE.Vector3(Number.isFinite(ev.x) ? ev.x : b ? b.x : 0, 0, Number.isFinite(ev.z) ? ev.z : b ? b.z : 0);
    // f = 공이 온 쪽 → 골키퍼. 격돌 점은 골키퍼 코앞이라 둘의 차이로는 방향이 서지 않는다 — 슛이 떠난 점(ball.sp.p0) · 쏜 선수 순으로 본다
    const sp = b && b.sp;
    const from = sp && sp.p0 && Number.isFinite(sp.p0.x) ? sp.p0 : match && match.players ? match.players[ev.shooter] : null;
    const f = new THREE.Vector3();
    if (from && Math.hypot(G.x - from.x, G.z - from.z) > 2) dirXZ(from.x, from.z, G.x, G.z, f);
    else {
      const p = match && match.players && match.players[ev.gk];
      const own = p && match.teams && match.teams[p.team] ? -match.teams[p.team].dir : 1;   // 골키퍼가 지키는 골문 쪽 (팀은 dir 쪽을 공격한다)
      f.set(own || 1, 0, 0);
    }
    const l = new THREE.Vector3(f.z, 0, -f.x);
    const by = b && b.y > 0 ? b.y : 1.1;
    const big = Math.max(0, BALANCE.ball.radius * ((b && b.scale) || 1) - 0.4);          // 거대한 공 (반지름이 0.4 m 를 넘는 몫)
    return { C: at, f, l, Pc: at.clone().setY(by), advance: 0, ball: new THREE.Vector3(at.x, by, at.z), G, big };
  }

  onClash(ev, match) {
    const cam = this.cam;
    const way = this._way();
    if (way) {
      if (ev.stage === 'start') way.meet = 0;
      else this.cam._wayMod.resultWay(way, match.players[ev.gk] || null);
      return;
    }
    if (ev.stage === 'start') {
      const len = (ev.len || 60) * TICK;
      const side = this.clashScene(match, ev);
      const saveCam = this.saveCam.get(ev.gk);
      const quick = !ev.struggle && (ev.len || 0) <= QUICK_CLASH;
      const fly = cam.shot === 'flight', blend = fly ? FLIGHT_CAM.blendOut * TICK : BLEND_IN;
      if (saveCam && SHOTS[saveCam] && !quick) {
        const sv = { C: side.G.clone(), f: side.f.clone(), l: side.l.clone(), Pc: side.Pc.clone(), advance: 0, ball: side.ball.clone(), G: side.G };
        const shot = saveCam === 'low' ? EXTRA_SHOTS.saveLow : saveCam === 'top' ? EXTRA_SHOTS.saveTop : SHOTS[saveCam];   // low 는 골키퍼용 자세로 (하늘이 아니라 골키퍼와 공)
        fieldSide(shot, sv);
        // 비행에서 바로 왔으면 세이브 샷도 격돌 샷의 화각으로 (50 → 46 → 42 로 두 번 끊지 않고 한 번에 밀고 들어간다)
        const fn = fly ? (k, o, p, l) => { shot(k, o, p, l); return FLIGHT_CAM.clashFov; } : shot;
        cam._start(saveCam, fn, sv, len * SAVE_SHARE, { by: ev.gk, blend });
        cam._queueShot('gkClash', EXTRA_SHOTS.gkClash, side, len * (1 - SAVE_SHARE), { by: ev.gk, roll: DUTCH, blend: 0.15, hold: 0.25 });
      } else {
        cam._start('gkClash', EXTRA_SHOTS.gkClash, side, len, { by: ev.gk, roll: DUTCH, blend, hold: 0.25 });
      }
      if (fly) cam._fb.dur = FLIGHT_CAM.clashFovIn * TICK;
      this.saveCam.delete(ev.gk);
      return;
    }
    if (ev.stage === 'result') {
      // GDD 12.2: 결과가 나면 returnTicks(17틱)에 걸쳐 중계 시점으로. 보는 점이 먼저 와서 튕겨 나가는 공을 화면에 둔다
      const cur = cam._cur;
      if (cur && (cur.name === 'gkClash' || cur.name === 'clash' || SHOTS[cur.name])) cam._return(CLASH_RETURN);
      else if (cam._queue.length && cam._queue[0].name === 'gkClash') cam._queue.length = 0;
    }
  }
}
