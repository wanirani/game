// src/sim/physics.js — 공 물리 (GDD 5장 · 6.1절, ARCHITECTURE 20.1절, 7장 10단계).
//# allFunctionsCalledOnLoad
//
// 8.4절: ballGive ballKick ballFree ballSpecial predictBall ballLanding
// 안쪽: makeBall, placeBall, dropBallFrom, stepBall (10단계), goalOf, inGoalMouth, ballRadius, predictPath (한 번에 여러 틱의 예측)
// FOOTBALL2_SPEC 3장 · 5.2.3 (P1 · P2): 공은 속 빈 껍질(kI = 2/3)로 미끄러지다 구른다.
//   공 상태의 칸: b.wob (null | { t0, A0, p1, p2, p3 }) · b.wobT (찬 뒤 지난 공의 시간, 초) · b.settle (가슴 받기 뒤 땅에 닿기까지 남은 틱, 0).
//   copyBall 이 모두 복사하므로 predictBall · predictPath · ballLanding · simulateLaunch 가 흔들림까지 실제 길과 같다.
//   setWobble(b, wob)            무회전 흔들림을 켠다 (ballKick 뒤에 부른다 — ballKick · ballGive · ballFree 가 끈다)
//   kickRollFraction(match, x, z, v0)  땅볼의 앞구름 비율 f (ω = f · v0 / r). ballKick 에 spin 을 주지 않은 땅볼이 이 회전으로 나간다
//   ballCushion(match, p, rel, dx, dz, heavy, inX, inZ)  조절된 첫 터치 (actions.trapBall 이 ballGive 뒤에 부른다. (inX, inZ) = 받기 전 공의 상대 속도)
//   kick 사건의 칸 band (meta.band, 기본 null). steal 사건의 cls 는 how 로 고른다(stealCls). touch 사건 (드리블 터치마다).
//
// 공중:  a = −g ŷ − k|v|v + M (k/0.012) (ω × v) (+ 무회전 흔들림),  부분 스텝 0.15 m (최대 8)
// 바운스: vy′ = e|vy|,  e = ballBounce (1 − 0.15 min(1, |vy|/15)),  접점 미끄럼 u = v + ω × r 에 J = min(μb (1+e)|vy|, |u| kI/(1+kI))
// 땅:    |u| > slipEps 이면 미끄럼(감속 slideDecel, 회전이 붙는다 — u 는 2.5 a 로 준다), 아니면 구름(감속 μ + k v², ω = v/r),
//        옆 스핀 exp(−4 dt) · 구르는 길을 살짝 휨,  0.15 m/s 아래면 멈춤
// 가진 공: 서서 · 달리는 동안은 터치(dribble.touch) — 발로 친 속도로 구르다 다음 터치 때 발 앞에 닿는다. 그 밖은 붙임(dribble.carry)
// 경계:   20.1절 — 펜스 · 보이지 않는 벽 · 골대 · 크로스바 · 그물(안쪽 면만) · 안전 투영

import { BALANCE } from '../data/index.js';
import { clamp, wrapAngle, approachAngle, hyp2, hyp3 } from '../core/math.js';
import { rand } from '../core/rng.js';
import { emit } from './events.js';
import { applyFeel, requestHitStop } from './time.js';
import { surfaceAt, pitchOf, pitchHazard, hazardIndex } from './hazards.js';
import { movePath } from './ability.js';

const B = BALANCE.ball;
const F = BALANCE.field;
const G = F.goal;
const DR = BALANCE.dribble;
const DT = DR.touch;
const TR = BALANCE.trap;
const PA = BALANCE.player.accel;
const L = F.halfLength;
const W = F.halfWidth;
const K_I = B.inertia;                    // 속 빈 껍질: I = kI · m r²
const SLIP_RATE = 1 + 1 / K_I;            // 미끄럼 속도 |u| 는 a · (1 + 1/kI) 로 준다
const TWO_PI = Math.PI * 2;
const AIR_EPS = 1e-4;                     // 가진 공이 이보다 높이 떠 있으면 떨어지는 중

export function ballRadius(ball) { return B.radius * ball.scale; }

export function makeBall() {
  return {
    x: 0, y: B.radius, z: 0, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, px: 0, py: B.radius, pz: 0, tp: false,
    r: B.radius, scale: 1, hidden: false, mode: 'placed', owner: -1,
    lastTouch: -1, lastTouchTeam: -1, lastTouchTick: -1,
    pass: null, shot: null, sp: null, grounded: true, rolling: false, bounces: 0, exposed: 0,
    ts: 1, hitStop: 0, noTouch: 0, inGoal: -1,
    wob: null, wobT: 0, settle: 0,
  };
}

/**
 * 무회전 흔들림을 켠다 · 끈다 (FOOTBALL2_SPEC 5.2.3). wob = null | { t0, A0, p1, p2, p3 } — A0 = 세기(m/s², 명세 6), p1…p3 = 위상(rad,
 * 찰 때 rand(match.rng.sim) × 2π 세 번), t0 = 찬 틱(그림 · 기록용). 시계 b.wobT 는 0 에서 다시 센다(공의 시간 — 슬로에서도 같은 길).
 * ballKick 이 흔들림을 끄므로 그 뒤에 부른다. 주파수 · 문턱은 BALANCE.ball.wobble.
 */
export function setWobble(b, wob) {
  // 숫자가 아닌 값(빠진 BALANCE 칸 등)이 들어오면 켜지 않는다 — 그대로 두면 airStep 의 가속이 NaN 이 되어 공 자리가 깨진다
  const ok = !!wob && Number.isFinite(wob.A0) && Number.isFinite(wob.p1) && Number.isFinite(wob.p2) && Number.isFinite(wob.p3);
  b.wob = ok ? { t0: Number.isFinite(wob.t0) ? wob.t0 : 0, A0: wob.A0, p1: wob.p1, p2: wob.p2, p3: wob.p3 } : null;
  b.wobT = 0;
}

/**
 * 공 무게의 차는 힘 배율 √mass (FOOTBALL2 6.2 — 기본 공 1). 차는 힘의 상한(슛 · 땅볼 패스 · 로빙 · 걷어내기 · 펀트)과
 * 몸에 맞고 튀는 빠르기를 이 값으로 나눈다. 목표 자리에 맞춰 푸는 패스는 상한 안에서 그대로 맞춘다.
 */
export function massScale(match) {
  const bp = match && match.core ? match.core.ballPhys : null;
  return bp && bp.mass > 0 ? Math.sqrt(bp.mass) : 1;
}

/** 이 경기 공의 공기 저항 계수 k = pitch.airDrag × 공 성격 drag (envOf 와 같은 값 — 패스 · 크로스를 푸는 식도 이것을 쓴다) */
export function ballDrag(match) {
  const bp = match.core.ballPhys;
  return pitchOf(match).airDrag * (bp ? bp.drag : 1);
}

/** 지금 흔들림 세기 0…1 (속도 · 회전 문턱을 넣은 값 — 그림의 b.shot.wobble). 흔들림이 꺼졌거나 땅이면 0. */
export function wobbleNow(b) {
  if (!b.wob || b.grounded) return 0;
  const WB = B.wobble;
  if (hyp3(b.wx, b.wy, b.wz) >= WB.wMax) return 0;
  return clamp((hyp3(b.vx, b.vy, b.vz) - WB.vMin) / (WB.vFull - WB.vMin), 0, 1);
}

/**
 * 땅볼을 찰 때의 앞구름 비율 f (0…1, ω = f · v0 / r). 그 자리 바닥에서 미끄럼이 kickRoll.skidSec 초에 끝나도록 고른다 (B.1) —
 * 미끄럼 시간 = (1 − f) · v0 / ((1 + 1/kI) · slideDecel),  구르기 시작 빠르기 = v0 · (1 − (1 − f) / (1 + 1/kI)).
 */
export function kickRollFraction(match, x, z, v0) {
  const KR = B.kickRoll;
  if (!(v0 > 1e-6)) return KR.max;
  return clamp(1 - (KR.skidSec * SLIP_RATE * surfaceAt(match, x, z).slideDecel) / v0, KR.min, KR.max);
}

function syncRoll(s) {
  const r = s.r * s.scale;
  s.wx = s.vz / r; s.wz = -s.vx / r;
}

/** steal 사건의 cls (FEEL F-15): 가로채기 · 발 뻗기 steal_light, 슬라이딩이 공을 따냄 tackle_clean, 나머지 steal. 시간(히트스톱)도 그 등급으로 건다. */
function stealCls(how) {
  return how === 'intercept' || how === 'poke' ? 'steal_light' : how === 'slide' ? 'tackle_clean' : 'steal';
}

/** 킥오프의 공: (0, r, 0), placed (20.2절). */
export function placeBall(match) {
  const b = match.ball;
  releaseOwner(match);
  b.x = 0; b.y = ballRadius(b); b.z = 0; b.vx = 0; b.vy = 0; b.vz = 0; b.wx = 0; b.wy = 0; b.wz = 0;
  b.px = b.x; b.py = b.y; b.pz = b.z; b.tp = true;
  b.mode = 'placed'; b.owner = -1; b.pass = null; b.shot = null; b.sp = null;
  b.grounded = true; b.rolling = false; b.bounces = 0; b.exposed = 0; b.hitStop = 0; b.noTouch = 0; b.inGoal = -1; b.hidden = false;
  b.wob = null; b.wobT = 0; b.settle = 0;
  resetTouch(match.core);
}

/** 이 x 의 골문 주인 (그 골문을 지키는 팀). +X 쪽은 팀 1 의 골문. */
export function goalOf(x) { return x > 0 ? 1 : 0; }

/** 공이 골라인을 넘어 골문 안에 있는가 (16.6절 goal 검사의 조건). */
export function inGoalMouth(b) {
  return Math.abs(b.x) > L && Math.abs(b.z) <= G.halfWidth && b.y <= G.height;
}

function releaseOwner(match) {
  const b = match.ball;
  if (b.owner >= 0) match.players[b.owner].hasBall = false;
  match.teams[0].hasBall = false;
  match.teams[1].hasBall = false;
}

/** 드리블 터치 상태를 비운다: 다음 드리블 틱에 바로 첫 터치 (core.touch = 지난 틱, touchPush = 계획한 주기, touchN = 터치 수). */
function resetTouch(core) {
  core.touch = 0; core.touchPush = 0; core.touchN = 0; core.lost = 0; core.gather = 0; core.recv = 0; core.recvFt = 0;
}

function touch(match, p) {
  const b = match.ball;
  b.lastTouch = p ? p.id : -1;
  b.lastTouchTeam = p ? p.team : -1;
  b.lastTouchTick = match.simTick;
  b.noTouch = 0;
}

function setHadBall(match, team) {
  match.teams[team].lastHadBall = true;
  match.teams[1 - team].lastHadBall = false;
}

/**
 * 소유를 준다. possession 사건 (how 가 'steal' 이면 steal 사건 · 타격감 · 기록도).
 * how: 'trap'|'steal'|'intercept'|'loose'|'kickoff'|'gk'|'special'|'drop'.  stealHow: steal 사건의 how.
 * 공은 그 자리에 둔다(순간이동 없음): 속도만 선수 속도로 맞추고, 발 앞으로 가져오는 것은 드리블의 첫 터치가 한다 (3.5 · 3.6절).
 */
export function ballGive(match, p, how, stealHow, deliberate) {
  const b = match.ball;
  const core = match.core;
  const prevPlayer = core.lastOwner;
  const prevTeam = prevPlayer >= 0 ? match.players[prevPlayer].team : -1;
  const from = b.owner;
  releaseOwner(match);
  b.mode = how === 'gk' && p.isGK ? 'held' : 'owned';
  b.owner = p.id;
  b.pass = null; b.shot = null; b.sp = null; b.hidden = false;
  b.vx = p.vx; b.vy = 0; b.vz = p.vz; b.wx = 0; b.wy = 0; b.wz = 0;
  b.exposed = 0; b.wob = null; b.wobT = 0; b.settle = 0;
  p.hasBall = true;
  match.teams[p.team].hasBall = true;
  setHadBall(match, p.team);
  touch(match, p);
  core.lastOwner = p.id;
  resetTouch(core);
  core.gather = DT.gatherTicks;
  if (prevTeam >= 0 && prevTeam !== p.team) core.assist = { from: -1, team: -1, at: -1 };
  emit(match, 'possession', { team: p.team, player: p.id, prevTeam, prevPlayer, how });
  if (how === 'steal' || stealHow) {
    const victim = from >= 0 ? from : (prevTeam >= 0 && prevTeam !== p.team ? prevPlayer : -1);
    const sHow = stealHow || 'poke';
    const ev = { by: p.id, from: victim, how: sHow, x: b.x, y: b.y, z: b.z, cls: stealCls(sHow) };
    if (deliberate !== undefined) ev.deliberate = deliberate;          // 태클로 따낸 공: 사람이 단추를 눌렀는가 (PLAY3 4.2)
    emit(match, 'steal', ev);
    applyFeel(match, stealCls(sHow), { attacker: p.id, victim, ball: true });
    if (sHow === 'strike' && deliberate) requestHitStop(match, BALANCE.combat.deliberate.strikeStop, 'global');
    match.teams[p.team].stats.steals += 1;
    p.rec.steals += 1;
    if (sHow === 'special') match.core.spWins[p.id] += 1;
  }
}

/**
 * 가진 공을 찬다 (발 · 머리 · 손). kick 사건과 타격감. meta = { kind, foot, cls, mag, band?, feelCls? }.
 * band: 슛 단계 'tap'|'half'|'perfect'|'full'|'over' (슛이 아니면 null). feelCls: 히트스톱 · 슬로에 쓰는 등급 — 없으면 cls.
 * (0단계: 사건의 cls 는 새 이름(kick_clear · overhead · header_shot …)이어도 시간은 지금 등급으로 걸어 결과가 그대로다.)
 * spin = { x, y, z } rad/s (앞구름은 x = ω · ẑ방향, z = −ω · x̂방향: 구름 조건 wx = vz / r, wz = −vx / r). null 이면: 땅볼은 kickRollFraction 의
 * 앞구름(미끄럼이 0.3초 안에 끝남), 띄운 공은 회전 없음. 무회전 슛은 { 0, 0, 0 } 을 넘기고 뒤이어 setWobble 을 부른다.
 */
export function ballKick(match, p, vel, spin, meta) {
  const b = match.ball;
  match.core.kickBy = p.id; match.core.kickFoot = (meta && meta.foot) || null; match.core.kickOne = !!(p.act && p.act.oneTouch);
  releaseOwner(match);
  b.mode = 'free'; b.owner = -1; b.sp = null; b.hidden = false;
  b.vx = vel.x; b.vy = vel.y; b.vz = vel.z;
  b.wx = spin ? spin.x : 0; b.wy = spin ? spin.y : 0; b.wz = spin ? spin.z : 0;
  b.wob = null; b.wobT = 0; b.settle = 0;
  // 공중에서 아래로 찬 공(헤딩 · 발리의 내려찍기, el < 0)은 그 높이에서 아래로 날아가 튄다. 전에는 vy ≤ 0 이면 언제나 땅에
  // 붙였기 때문에 2.6 m 높이의 헤딩이 한 틱에 땅으로 순간이동했다 (검수에서 찾음).
  if (b.vy > 0.01) { b.grounded = false; b.rolling = false; if (b.y < ballRadius(b)) b.y = ballRadius(b); }
  else if (b.y > ballRadius(b) + 0.05) { b.grounded = false; b.rolling = false; }
  else { b.grounded = true; b.rolling = true; b.vy = 0; b.y = ballRadius(b); }
  capSpeed(b);
  if (!spin && b.grounded) {
    const f = kickRollFraction(match, b.x, b.z, hyp2(b.vx, b.vz));
    syncRoll(b); b.wx *= f; b.wz *= f;
  }
  b.bounces = 0; b.exposed = 0;
  touch(match, p);
  match.core.lastOwner = p.id;
  p.reacq = Math.max(p.reacq, DR.reacquire.kickerTicks);
  const speed = hyp3(b.vx, b.vy, b.vz);
  const cls = meta.cls === undefined ? null : meta.cls;
  emit(match, 'kick', {
    by: p.id, team: p.team, kind: meta.kind, foot: meta.foot || 'R', x: b.x, y: b.y, z: b.z,
    vx: b.vx, vy: b.vy, vz: b.vz, speed, cls, mag: meta.mag == null ? null : clamp(meta.mag, 0, 1), band: meta.band || null,
  });
  applyFeel(match, meta.feelCls === undefined ? cls : meta.feelCls, { attacker: p.id, ball: true, mag: meta.mag });
}

const FREE_KEYS = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'wx', 'wy', 'wz'];

/**
 * 공을 물리로 풀어 놓는다. state = { x,y,z,vx,vy,vz,wx,wy,wz }. loose 사건은 부른 쪽이 낸다.
 * 회전(wx)을 주지 않으면: 땅에 놓인 공은 그 속도로 구르는 회전(미끄럼 없음 — 발밑에서 흘러나온 공), 뜬 공은 회전 없음.
 */
export function ballFree(match, state, by) {
  const b = match.ball;
  releaseOwner(match);
  b.mode = 'free'; b.owner = -1; b.sp = null; b.hidden = false;
  for (const k of FREE_KEYS) if (Number.isFinite(state[k])) b[k] = state[k];
  const spun = Number.isFinite(state.wx);
  if (!spun) { b.wx = 0; b.wy = 0; b.wz = 0; }
  b.wob = null; b.wobT = 0; b.settle = 0;
  const r = ballRadius(b);
  if (b.y < r) b.y = r;
  b.grounded = b.y <= r + 1e-6 && b.vy <= 0.01;
  b.rolling = b.grounded;
  if (b.grounded) b.vy = 0;
  capSpeed(b);
  if (!spun && b.grounded) syncRoll(b);
  b.bounces = 0; b.exposed = 0;
  if (by != null && by >= 0) { touch(match, match.players[by]); match.core.lastOwner = by; }
  projectLegal(match, b, false);
}

/** ball.mode = 'special', ball.sp = sp (필살 슛 궤적 — 물리 꺼짐). */
export function ballSpecial(match, sp) {
  const b = match.ball;
  releaseOwner(match);
  b.mode = 'special'; b.owner = -1; b.sp = sp; b.pass = null; b.shot = null;
  b.grounded = false; b.rolling = false; b.exposed = 0;
  if (sp && sp.by >= 0) { touch(match, match.players[sp.by]); match.core.lastOwner = sp.by; }
}

/** 가진 선수가 공을 놓친다 (맞음 등). 발밑에서 그 선수 속도의 절반으로 풀고 loose 사건. */
export function dropBallFrom(match, p, cause) {
  const b = match.ball;
  if (b.owner !== p.id) return;
  ballFree(match, { x: b.x, y: Math.max(b.y, ballRadius(b)), z: b.z, vx: p.vx * 0.5, vy: 0, vz: p.vz * 0.5 }, -1);
  b.lastTouch = p.id; b.lastTouchTeam = p.team;
  p.reacq = Math.max(p.reacq, DR.reacquire.victimTicks);
  emit(match, 'loose', { by: p.id, cause, x: b.x, y: b.y, z: b.z });
}

/** 속도 상한. 회전 상한 spinMax 는 떠 있는 공에만 — 땅에 붙은 공은 v / r 그대로 돈다(8.8 m/s 위에서 덜 돌던 문제, B.1). */
function capSpeed(b) {
  const s = hyp3(b.vx, b.vy, b.vz);
  if (s > B.maxSpeed) { const k = B.maxSpeed / s; b.vx *= k; b.vy *= k; b.vz *= k; }
  if (b.grounded) return;
  const w = hyp3(b.wx, b.wy, b.wz);
  if (w > B.spinMax) { const k = B.spinMax / w; b.wx *= k; b.wy *= k; b.wz *= k; }
}

// ── 자유 공의 적분 ──────────────────────────────────────────────────────────────
// s 는 공 모양의 객체 (진짜 match.ball 또는 예측용 사본). ctx 가 null 이면 예측: 사건 · 난수 · 훅 없음.

// 틱마다 새 객체를 만들지 않는다: 진짜 적분(ENV_REAL)과 예측(ENV_PRED)이 따로 쓴다 — 예측은 받기 훅 안에서도 불릴 수 있다.
const ENV_REAL = { g: 0, k: 0, mk: 0, gust: null, tide: null, kn: 1, eb: 1, wob: true };
const ENV_PRED = { g: 0, k: 0, mk: 0, gust: null, tide: null, kn: 1, eb: 1, wob: true };

/**
 * 이 경기의 공 환경을 env 에 채운다 (FOOTBALL2 6.2 — 공 성격 core.ballPhys, 기본 공은 모두 1이라 오늘과 같다).
 * k = pitch.airDrag × drag (공기 저항에만), mk = magnus × P.magnus × (pitch.airDrag / airDragStd) (drag 는 넣지 않는다 — 가죽 공이 더 휘지 않게),
 * kn · eb = 흔들림 · 반발 배율, wob = 흔들림을 넣는가. 예측(predictPath · simulateLaunch · ballLanding)도 같은 env 를 쓴다.
 */
function envOf(match, env) {
  const pitch = pitchOf(match);
  const bp = match.core.ballPhys;
  env.g = pitch.gravity; env.k = ballDrag(match);
  env.mk = B.magnus * (bp ? bp.magnus : 1) * (pitch.airDrag / B.airDragStd);
  env.gust = match.core.gust; env.tide = match.core.tide;
  env.kn = bp ? bp.knuckle : 1; env.eb = bp ? bp.bounce : 1;
  env.wob = true;
  return env;
}

function airStep(s, h, env) {
  const sp = hyp3(s.vx, s.vy, s.vz);
  const { k, mk } = env;
  let ax = -k * sp * s.vx + mk * (s.wy * s.vz - s.wz * s.vy);
  let ay = -env.g - k * sp * s.vy + mk * (s.wz * s.vx - s.wx * s.vz);
  let az = -k * sp * s.vz + mk * (s.wx * s.vy - s.wy * s.vx);
  const gu = env.gust;
  if (gu && (gu.x !== 0 || gu.z !== 0)) { ax += gu.x * gu.air; az += gu.z * gu.air; }
  const wob = s.wob;
  if (wob && env.wob) {
    // 무회전 흔들림 (5.2.3): 거의 돌지 않고 빠른 공만. 옆 = 수평 속도에 수직(오른쪽), 위 = ŷ.
    const WB = B.wobble;
    if (sp > WB.vMin && hyp3(s.wx, s.wy, s.wz) < WB.wMax) {
      const A = wob.A0 * env.kn * Math.min(1, (sp - WB.vMin) / (WB.vFull - WB.vMin));
      const hz = hyp2(s.vx, s.vz);
      const t = s.wobT * TWO_PI;
      const lift = Math.sin(WB.f2 * t + wob.p3);
      if (hz > 1e-6) {
        const side = A * (Math.sin(WB.f1 * t + wob.p1) + WB.second * Math.sin(WB.f2 * t + wob.p2));
        ax += side * (s.vz / hz); az -= side * (s.vx / hz);
      }
      ay += WB.upScale * A * lift;
    }
  }
  s.vx += ax * h; s.vy += ay * h; s.vz += az * h;
  s.x += s.vx * h; s.y += s.vy * h; s.z += s.vz * h;
  const decay = Math.exp(-B.spinDecayAir * h);
  s.wx *= decay; s.wy *= decay; s.wz *= decay;
}

/**
 * 땅에 붙은 공 (3.2절). 접점 미끄럼 u = (vx + wz r, vz − wx r).
 *   |u| > slipEps  미끄럼: 속도는 −û 로 a = slideDecel 만큼 줄고 회전은 a / (kI r) 로 붙는다 → |u| 는 a (1 + 1/kI) 로 준다.
 *                  이 스텝 안에 0 이 되면 거기서 정확히 구름 조건으로 맞추고 남은 시간은 구른다.
 *   그 밖          구름: 감속 ballFriction + k v², 옆 스핀이 남아 있으면 길이 살짝 휜다, ω = v / r.
 */
function groundStep(s, h, env, surf) {
  const r = s.r * s.scale;
  const gu = env.gust;
  if (gu && (gu.x !== 0 || gu.z !== 0)) { s.vx += gu.x * gu.ground * h; s.vz += gu.z * gu.ground * h; }
  const td = env.tide;
  if (td && td.active && s.z >= td.zMin && s.z <= td.zMax) { s.vx += td.px * h; s.vz += td.pz * h; }
  let hr = h;                                   // 구르는 데 쓰는 시간
  const ux = s.vx + s.wz * r; const uz = s.vz - s.wx * r;
  const u = hyp2(ux, uz);
  if (u > B.slipEps) {
    const a = surf.slideDecel;
    const hs = Math.min(h, u / (a * SLIP_RATE));
    const nx = ux / u; const nz = uz / u;
    const dv = a * hs; const dw = dv / (K_I * r);
    s.vx -= nx * dv; s.vz -= nz * dv;
    s.wz -= nx * dw; s.wx += nz * dw;
    const sp = hyp2(s.vx, s.vz);
    if (sp > 0) { const keep = Math.max(0, 1 - env.k * sp * hs); s.vx *= keep; s.vz *= keep; }
    hr = h - hs;
    if (hr > 0) syncRoll(s);                    // 미끄럼이 끝났다
  }
  if (hr > 0) {
    const sp = hyp2(s.vx, s.vz);
    if (sp > 0) {
      let vx = s.vx; let vz = s.vz;
      if (s.wy !== 0) {                         // 옆 가속 groundCurl · (ωy ŷ × v): 방향만 돌린다
        const c = B.groundCurl * s.wy * hr;
        vx = s.vx + c * s.vz; vz = s.vz - c * s.vx;
        const m = hyp2(vx, vz);
        vx *= sp / m; vz *= sp / m;
      }
      const ns = sp - (surf.ballFriction + env.k * sp * sp) * hr;
      if (ns < B.roll.stopSpeed) { s.vx = 0; s.vz = 0; } else { s.vx = vx * (ns / sp); s.vz = vz * (ns / sp); }
    }
    syncRoll(s);
  }
  s.vy = 0;
  s.x += s.vx * h; s.z += s.vz * h;
  s.wy *= Math.exp(-B.spinDecayGround * h);
}

/**
 * 바운스 (3.3절). 수직: vy′ = e |vy|, e = ballBounce × 공 성격 × (1 − hardLoss · min(1, |vy| / hardVy)) (박힘 · 울퉁불퉁은 그대로).
 * 수평: 접점 미끄럼 u 를 줄이는 충격량 J = min(μb (1 + e) |vy|, |u| kI / (1 + kI)) — 속도와 회전이 함께 바뀐다
 * (앞구름이 많은 공은 튄 뒤 차고 나가고, 백스핀은 멈칫한다. 회전 없는 공은 전처럼 0.6 v 아래로는 느려지지 않는다).
 */
function bounce(match, s, env, ctx) {
  const r = s.r * s.scale;
  const surf = surfaceAt(match, s.x, s.z);
  const vyIn = Math.abs(s.vy);
  const BO = B.bounce;
  let e = surf.ballBounce * env.eb * (1 - BO.hardLoss * Math.min(1, vyIn / BO.hardVy));
  let plug = false;
  const sand = pitchHazard(match, 'softSand');
  if (sand && vyIn >= sand.plugVy) { e = sand.plugBounce; plug = true; }
  const bumpy = pitchHazard(match, 'bumpy');
  if (bumpy && ctx && ctx.rng && vyIn >= bumpy.minImpactVy) {
    const rng = match.rng.sim;
    const ang = (rand(rng) * 2 - 1) * bumpy.angleJitter;
    e = clamp(e + (rand(rng) * 2 - 1) * bumpy.bounceJitter, 0, 0.95);
    const c = Math.cos(ang); const sn = Math.sin(ang);
    const vx = s.vx * c - s.vz * sn; const vz = s.vx * sn + s.vz * c;
    s.vx = vx; s.vz = vz;
  }
  const ux = s.vx + s.wz * r; const uz = s.vz - s.wx * r;
  const u = hyp2(ux, uz);
  if (u > 1e-9) {
    const J = Math.min(surf.ballGrip * (1 + e) * vyIn, (u * K_I) / (1 + K_I));
    const jx = (-J * ux) / u; const jz = (-J * uz) / u;
    s.vx += jx; s.vz += jz;
    s.wx -= jz / (K_I * r); s.wz += jx / (K_I * r);
  }
  s.wy *= BO.spinKeepSide;
  s.y = r;
  s.vy = e * vyIn;
  s.bounces += 1;
  if (ctx) {
    emit(match, 'ballBounce', {
      x: s.x, y: s.y, z: s.z, speed: vyIn, surface: pitchOf(match).look.surfaceSound, n: s.bounces, plug, cls: 'bounce', mag: clamp(vyIn / 15, 0, 1),
    });
  }
  if (ctx && ctx.landed) ctx.landed(s);
  if (s.vy < B.bounce.minVy) { s.vy = 0; s.grounded = true; s.rolling = true; }
}

/** 벽 · 골대 · 그물 · 석등 · 안전 투영이 속도를 꺾었다 — 땅에 붙은 공은 그 부분 스텝 끝에 새 속도의 구름 회전으로 맞춘다(되튄 뒤 다시 미끄러지며 느려지지 않게). */
let HIT = false;

function reflect(s, nx, ny, nz, e, tangentKeep) {
  const vn = s.vx * nx + s.vy * ny + s.vz * nz;
  if (vn >= 0) return 0;
  HIT = true;
  let tx = s.vx - vn * nx; let ty = s.vy - vn * ny; let tz = s.vz - vn * nz;
  tx *= tangentKeep; ty *= tangentKeep; tz *= tangentKeep;
  const out = -vn < B.bounce.minVy ? 0 : -vn * e;
  s.vx = tx + out * nx; s.vy = ty + out * ny; s.vz = tz + out * nz;
  return -vn;
}

function wallEvent(match, s, nx, nz, speed, part, ctx) {
  if (!ctx || speed < B.bounce.minVy) return;
  emit(match, 'ballWall', { x: s.x, y: s.y, z: s.z, nx, nz, speed, part, cls: 'fence' });
  applyFeel(match, 'fence', { ball: true });
}

/** 그물에 닿기 직전의 공 속도 (netReflect 가 적는다) — net 사건은 그물을 미는 속도를 싣는다 (그물이 출렁이는 크기 · 방향) */
const NET_IN = { x: 0, y: 0, z: 0 };

function netEvent(match, s, goal, ctx) {
  if (!ctx) return;
  const speed = hyp3(NET_IN.x, NET_IN.y, NET_IN.z);
  if (speed < 0.5 && ctx.netQuiet) return;
  emit(match, 'net', { goal, x: s.x, y: s.y, z: s.z, vx: NET_IN.x, vy: NET_IN.y, vz: NET_IN.z, speed });
}

function netReflect(s, nx, ny, nz) {
  const vn = s.vx * nx + s.vy * ny + s.vz * nz;
  if (vn >= 0) return false;
  HIT = true;
  NET_IN.x = s.vx; NET_IN.y = s.vy; NET_IN.z = s.vz;
  const keep = B.net.damp;
  const tx = (s.vx - vn * nx) * keep; const ty = (s.vy - vn * ny) * keep; const tz = (s.vz - vn * nz) * keep;
  const out = -vn * B.net.restitution;
  s.vx = tx + out * nx; s.vy = ty + out * ny; s.vz = tz + out * nz;
  return true;
}

function posts(match, s, ctx) {
  const r = s.r * s.scale;
  const pr = G.postRadius;
  const rr = r + pr;
  for (let sx = 1; sx >= -1; sx -= 2) {
    const gx = sx * L;
    if (Math.abs(s.x - gx) > rr + 0.01) continue;
    // 기둥 둘 (세로)
    if (s.y <= G.height) {
      for (let sz = 1; sz >= -1; sz -= 2) {
        const dx = s.x - gx; const dz = s.z - sz * G.halfWidth;
        const d = hyp2(dx, dz);
        if (d < rr && d > 1e-9) {
          const nx = dx / d; const nz = dz / d;
          s.x = gx + nx * rr; s.z = sz * G.halfWidth + nz * rr;
          const sp = reflect(s, nx, 0, nz, BALANCE.ball.post.restitution, 1);
          if (ctx && sp > 0.5) postEvent(match, s, goalOf(gx), 'post', sp);
        }
      }
    }
    // 크로스바 (가로)
    if (Math.abs(s.z) <= G.halfWidth) {
      const dx = s.x - gx; const dy = s.y - G.height;
      const d = hyp2(dx, dy);
      if (d < rr && d > 1e-9) {
        const nx = dx / d; const ny = dy / d;
        s.x = gx + nx * rr; s.y = G.height + ny * rr;
        const sp = reflect(s, nx, ny, 0, BALANCE.ball.post.restitution, 1);
        if (ctx && sp > 0.5) postEvent(match, s, goalOf(gx), 'bar', sp);
      }
    }
  }
}

function postEvent(match, s, goal, part, speed) {
  const shot = match.ball.shot;
  if (shot) { shot.posted = true; shot.nm = true; }   // 같은 틱에 골키퍼가 잡아도 '골대에 맞고 나온 공'이다 (shoot.watchShot · keeper.strongShot)
  // 밀려난 까닭 why 와 사람이 찬 슛인가 mine 은 아는 때만 붙인다 (POLISH_SPEC 9.2)
  emit(match, 'ballPost', { x: s.x, y: s.y, z: s.z, goal, part, speed, cls: 'post', ...(shot && shot.why ? { why: shot.why } : null), ...(shot && shot.mine !== undefined ? { mine: shot.mine } : null) });
  applyFeel(match, 'post', { ball: true });
}

/** 20.1절의 면. prevAx = 부분 스텝 앞의 |x|. */
function walls(match, s, prevAx, ctx) {
  const r = s.r * s.scale;
  const W2 = BALANCE.ball.wall;
  const fence = F.fenceHeight;
  // 옆면 |z| = W
  if (Math.abs(s.z) > W - r) {
    const sz = Math.sign(s.z);
    s.z = sz * (W - r);
    const part = s.y <= fence ? 'fence' : 'upper';
    const sp = reflect(s, 0, 0, -sz, part === 'fence' ? W2.fenceRestitution : W2.upperRestitution, W2.tangentKeep);
    wallEvent(match, s, 0, -sz, sp, part, ctx);
  }
  const ax = Math.abs(s.x);
  if (ax <= L - r) return;
  const sx = Math.sign(s.x);
  const goal = goalOf(s.x);
  const inNet = prevAx > L;
  const mouthZ = Math.abs(s.z) <= G.halfWidth - r;
  const mouthY = s.y <= G.height - r;
  if (inNet) {
    // 그물 안: 뒤 · 옆 · 지붕은 안쪽 면만
    if (ax > L + G.depth - r) { s.x = sx * (L + G.depth - r); if (netReflect(s, -sx, 0, 0)) netEvent(match, s, goal, ctx); }
    if (!mouthZ) { const sz = Math.sign(s.z); s.z = sz * (G.halfWidth - r); if (netReflect(s, 0, 0, -sz)) netEvent(match, s, goal, ctx); }
    if (!mouthY) {
      s.y = G.height - r;
      if (netReflect(s, 0, -1, 0)) {
        netEvent(match, s, goal, ctx);
        if (ctx) emit(match, 'ballWall', { x: s.x, y: s.y, z: s.z, nx: 0, nz: 0, speed: Math.abs(s.vy) + 0.001, part: 'roof', cls: 'fence' });
      }
    }
    return;
  }
  if (mouthZ && mouthY) {
    // 골문 입구로 들어간다. 그물 뒤만 막는다.
    if (ax > L + G.depth - r) { s.x = sx * (L + G.depth - r); if (netReflect(s, -sx, 0, 0)) netEvent(match, s, goal, ctx); }
    return;
  }
  s.x = sx * (L - r);
  const part = s.y > G.height || s.y > fence ? 'upper' : 'fence';
  const sp = reflect(s, -sx, 0, 0, part === 'fence' ? W2.fenceRestitution : W2.upperRestitution, W2.tangentKeep);
  wallEvent(match, s, -sx, 0, sp, part, ctx);
}

function bumpers(match, s, ctx) {
  const h = pitchHazard(match, 'bumper');
  if (!h) return;
  const idx = hazardIndex(match, 'bumper');
  if (idx < 0 || match.hazards[idx].stage !== 'active') return;
  const r = s.r * s.scale;
  const R = h.radius + r;
  if (s.y > h.height + r) return;
  for (let i_ = 0, l_ = h.items; i_ < l_.length; i_++) { const it = l_[i_];
    const dx = s.x - it.x; const dz = s.z - it.z;
    const d = hyp2(dx, dz);
    if (d >= R || d < 1e-9) continue;
    const nx = dx / d; const nz = dz / d;
    s.x = it.x + nx * R; s.z = it.z + nz * R;
    const vn = s.vx * nx + s.vz * nz;
    if (vn >= 0) continue;
    const out = Math.max(h.minOutSpeed, -vn * h.restitution);
    s.vx += (-vn + out) * nx; s.vz += (-vn + out) * nz;
    HIT = true;
    if (ctx) {
      emit(match, 'hazard', { kind: 'bumper', idx, stage: 'hit', x: it.x, z: it.z, r: h.radius, dx: nx, dz: nz, ticks: 0, victims: [], ball: true, cls: 'hazard' });
      applyFeel(match, 'hazard', { ball: true });
    }
  }
}

/** 20.1절의 공 영역 밖이면 가장 가까운 면 안쪽으로 (속도 −0.4×). */
export function projectLegal(match, s, real) {
  const r = s.r * s.scale;
  HIT = false;
  let moved = false;
  let nxv = 0; let nzv = 0;
  if (s.y < r) { s.y = r; if (s.vy < 0) s.vy *= -0.4; }
  if (Math.abs(s.z) > W - r) { const sz = Math.sign(s.z); s.z = sz * (W - r); if (s.vz * sz > 0) { s.vz *= -0.4; HIT = true; } moved = true; nzv = -sz; }
  const ax = Math.abs(s.x);
  const sx = Math.sign(s.x);
  const inside = Math.abs(s.z) <= G.halfWidth - r && s.y <= G.height - r;
  if (ax > L - r && !inside) {
    s.x = sx * (L - r); if (s.vx * sx > 0) { s.vx *= -0.4; HIT = true; } moved = true; nxv = -sx;
  } else if (ax > L + G.depth - r) {
    s.x = sx * (L + G.depth - r); if (s.vx * sx > 0) { s.vx *= -0.4; HIT = true; } moved = true; nxv = -sx;
  }
  if (HIT) { HIT = false; if (s.grounded) syncRoll(s); }
  if (moved && real && hyp3(s.vx, s.vy, s.vz) > 1) {
    emit(match, 'ballWall', { x: s.x, y: s.y, z: s.z, nx: nxv, nz: nzv, speed: hyp3(s.vx, s.vy, s.vz), part: 'upper', cls: 'fence' });
  }
}

/** 자유 공 한 틱. ctx = { rng, hooks, netQuiet } 또는 null(예측). */
function freeTick(match, s, dtTotal, env, ctx) {
  const sp = hyp3(s.vx, s.vy, s.vz);
  const n = clamp(Math.ceil((sp * dtTotal) / B.substepDistance), 1, 8);
  const h = dtTotal / n;
  for (let i = 0; i < n; i++) {
    const prevAx = Math.abs(s.x);
    const r = s.r * s.scale;
    HIT = false;
    if (s.grounded && s.vy <= 0.01) {
      groundStep(s, h, env, surfaceAt(match, s.x, s.z));
    } else {
      s.grounded = false; s.rolling = false;
      airStep(s, h, env);
      if (s.y < r && s.vy < 0) bounce(match, s, env, ctx);
    }
    s.wobT += h;
    posts(match, s, ctx);
    walls(match, s, prevAx, ctx);
    bumpers(match, s, ctx);
    if (HIT) { HIT = false; if (s.grounded) syncRoll(s); }
    if (ctx && ctx.hooks) {
      if (ctx.hooks.capture(match)) return true;
      ctx.hooks.bodies(match);
      if (match.ball.mode !== 'free') return true;
    }
  }
  capSpeed(s);
  return false;
}

// ── 10단계 ─────────────────────────────────────────────────────────────────────

// 가진 공 (3.5 · 3.6절). 서서 · 달리는 동안(idle · move)은 '터치': 공은 발로 친 속도로 혼자 구르고(감속 a = 바닥 slideDecel ×
// decelScale, 회전 = 구름), 다음 터치 때 발 앞 gap m 에 닿도록 터치 틱에만 속도를 정한다. 그 밖의 상태와 떠 있는 공은 '붙임'(carry).
//   core.touch     마지막 터치 뒤 지난 틱 (공의 시간)      core.touchPush  이번 터치가 계획한 주기(틱). 0 = 바로 첫 터치
//   core.touchN    공을 얻은 뒤의 터치 수 (길게 치는 차례)  core.gather     공을 얻은 뒤 남은 '모으는' 틱 (거리 노출 · 놓침을 세지 않음)

const PLAN = { x: 0, z: 0, yaw: 0 };

/**
 * 선수가 ticks 틱 뒤에 있을 자리와 몸 방향 → PLAN. 7단계(players.js locomote)를 그대로 앞으로 돌린다: 몸은 turn rad/s 로 스틱 쪽으로 돌고,
 * 공을 가진 선수는 몸 방향으로 달리며(alongYaw), 속도는 가속 한계 안에서 목표 속도(core.pl.tvx/tvz)를 따라간다. 입력이 그대로라고 본다.
 * (드리블하는 한 선수에 틱마다 한두 번, 길어야 60걸음.)
 */
function planOwner(match, p, ticks, traction) {
  const pl = match.core.pl[p.id];
  const tsp = hyp2(pl.tvx, pl.tvz);
  const dt = 1 / 60;
  let x = p.x; let z = p.z; let vx = p.vx; let vz = p.vz; let yaw = p.yaw;
  const n = Math.max(0, Math.round(ticks));
  for (let i = 0; i < n; i++) {
    if (pl.turn > 0) yaw = approachAngle(yaw, pl.tyaw, pl.turn * dt);
    let tvx = pl.tvx; let tvz = pl.tvz;
    if (pl.alongYaw) { tvx = Math.sin(yaw) * tsp; tvz = Math.cos(yaw) * tsp; }
    const sp = hyp2(vx, vz);
    let acc;
    if (tsp < 1e-3) acc = PA.decel;
    else if (vx * tvx + vz * tvz < 0) acc = PA.brake;
    else if (p.sprinting && sp > p.d.runSpeed) acc = PA.sprint;
    else acc = PA.ground;
    const maxDv = acc * traction * dt;
    const dvx = tvx - vx; const dvz = tvz - vz;
    const dv = hyp2(dvx, dvz);
    if (dv <= maxDv || dv < 1e-9) { vx = tvx; vz = tvz; } else { vx += (dvx / dv) * maxDv; vz += (dvz / dv) * maxDv; }
    x += vx * dt; z += vz * dt;
  }
  PLAN.x = x; PLAN.z = z; PLAN.yaw = yaw;
}

/** 터치 주기(틱): 터치 사이에 공이 swing m 더 앞서도록 T = √(8 swing / a). */
function touchPeriod(a, swing, max) {
  return clamp(Math.round(60 * Math.sqrt((8 * swing) / a)), DT.periodMin, max);
}

/**
 * 주기를 줄여 터치 사이의 몸–공 거리가 lead 를 넘지 않게 한다. 지금 거리 g0 에서 다음 터치의 g1 로 가는 동안 거리는
 * g(s) = g0 + (g1 − g0) s + (a T² / 2) s (1 − s) (s = 지난 비율) — 공이 이미 멀리 앞서 있으면 짧게 쳐서 당겨 온다.
 */
function fitPeriod(ticks, g0, g1, a, lead) {
  let n = ticks;
  for (let i = 0; i < 6 && n > DT.turnPeriod; i++) {
    const T = n / 60;
    const h = 0.5 * a * T * T;
    const s = clamp(0.5 + (g1 - g0) / (2 * h), 0, 1);
    if (g0 + (g1 - g0) * s + h * s * (1 - s) <= lead) break;
    n = Math.max(DT.turnPeriod, Math.round(n * 0.75));
  }
  return n;
}

/** PLAN 의 발 앞 gap m 자리와 (bx, bz) 의 거리. */
function planMiss(gap, bx, bz, r) {
  const tx = clamp(PLAN.x + Math.sin(PLAN.yaw) * gap, -(L - 2 * r), L - 2 * r);
  const tz = clamp(PLAN.z + Math.cos(PLAN.yaw) * gap, -(W - 2 * r), W - 2 * r);
  return hyp2(tx - bx, tz - bz);
}

/**
 * 공을 친다: ticks 틱 뒤 선수의 발 앞 gap m 에 닿는 속도 (감속 a). 그 전에 설 만큼 가까우면 — 또는 선수가 서 있으면(rest) —
 * 그 자리에서 서는 속도(멈추는 터치: 공이 굴러와 발 앞에서 죽는다).
 */
function touchBall(match, p, b, ticks, gap, a, traction, rest) {
  const core = match.core;
  const r = ballRadius(b);
  planOwner(match, p, ticks, traction);
  const dx = clamp(PLAN.x + Math.sin(PLAN.yaw) * gap, -(L - 2 * r), L - 2 * r) - b.x;
  const dz = clamp(PLAN.z + Math.cos(PLAN.yaw) * gap, -(W - 2 * r), W - 2 * r) - b.z;
  const d = hyp2(dx, dz);
  let v = 0;
  if (d > 1e-4) {
    const dt = 1 / 60;
    v = (d + (a * dt * dt * ticks * (ticks + 1)) / 2) / (ticks * dt);
    if (rest || v < a * ticks * dt) v = Math.sqrt(2 * a * d) + a * dt * 0.5;
    v = Math.min(v, DT.maxSpeed);
    b.vx = (dx / d) * v; b.vz = (dz / d) * v;
  } else { b.vx = 0; b.vz = 0; }
  core.touch = 0; core.touchPush = ticks; core.touchN += 1;
}

/** 붙임: 공 속도 = 선수 속도 + (몸 앞 off m − 공) · gain. cap 이면 끌림을 carry.pullMax 로 자른다(틱당 0.15 m). */
function carry(p, b, dt, off, cap) {
  const r = ballRadius(b);
  const tx = clamp(p.x + Math.sin(p.yaw) * off, -(L - 2 * r), L - 2 * r);
  const tz = clamp(p.z + Math.cos(p.yaw) * off, -(W - 2 * r), W - 2 * r);
  let px = (tx - b.x) * DR.carry.gain; let pz = (tz - b.z) * DR.carry.gain;
  if (cap) {
    const m = hyp2(px, pz);
    if (m > DR.carry.pullMax) { px *= DR.carry.pullMax / m; pz *= DR.carry.pullMax / m; }
  }
  b.vx = p.vx + px; b.vz = p.vz + pz;
  b.x += b.vx * dt; b.z += b.vz * dt;
}

/** 서서 · 달리는 드리블의 한 틱: 터치할 때인지 보고(주기 · 계획이 어긋남), 공을 굴린다. */
function touchStep(match, p, b, dt, surf) {
  const core = match.core;
  const pl = core.pl[p.id];
  const r = ballRadius(b);
  const a = surf.slideDecel * DT.decelScale;
  const traction = surfaceAt(match, p.x, p.z).traction;
  const moving = hyp2(pl.tvx, pl.tvz) > 1e-3;
  const sprint = p.sprinting && p.speed > p.d.runSpeed * 0.9;
  const gap = !moving ? DT.gapIdle : sprint ? DT.gapSprint : DT.gapRun;
  core.touch += b.ts;
  let due = core.touch >= core.touchPush;
  if (!due && core.touch >= DT.fixMinTicks) {
    // 계획한 터치 때 공이 있을 자리와 발 앞 자리가 어긋나는가 (방향을 바꿈 · 멈춤 · 출발)
    const rem = core.touchPush - core.touch;
    const sp = hyp2(b.vx, b.vz);
    const t = Math.min(rem / 60, sp / a);
    const go = sp > 1e-6 ? (sp * t - 0.5 * a * t * t) / sp : 0;
    planOwner(match, p, rem, traction);
    if (planMiss(gap, b.x + b.vx * go, b.z + b.vz * go, r) > DT.fixMiss) due = true;
  }
  if (due && !moving && p.speed < 0.5) {
    // 서 있는 선수: 공이 발 앞에 서 있으면(또는 거기서 설 것이면) 건드리지 않는다
    const sp = hyp2(b.vx, b.vz);
    const go = sp > 1e-6 ? sp / (2 * a) : 0;
    planOwner(match, p, 0, traction);
    if (planMiss(gap, b.x + b.vx * go, b.z + b.vz * go, r) <= DT.restMiss) { due = false; core.touch = 0; core.touchPush = DT.turnPeriod; }
  }
  if (due) {
    const turning = moving && pl.alongYaw && Math.abs(wrapAngle(pl.tyaw - p.yaw)) > DT.turnAngle;
    let ticks;
    if (core.touchPush <= 0 || turning || !moving) ticks = DT.turnPeriod;
    else {
      const g0 = hyp2(b.x - p.x, b.z - p.z);
      if (!sprint) ticks = fitPeriod(touchPeriod(a, DT.swingRun, DT.periodMax), g0, gap, a, DT.leadRun);
      else if (core.touchN % DT.longEvery === DT.longEvery - 1) ticks = fitPeriod(touchPeriod(a, DT.swingLong, DT.periodLongMax), g0, gap, a, DT.leadLong);
      else ticks = fitPeriod(touchPeriod(a, DT.swingSprint, DT.periodMax), g0, gap, a, DT.leadSprint);
    }
    touchBall(match, p, b, ticks, gap, a, traction, !moving && p.speed < 0.5);
    emit(match, 'touch', { by: p.id, x: b.x, z: b.z, sprint });
  }
  const sp = hyp2(b.vx, b.vz);
  if (sp > 0) {
    const ns = sp - a * dt;
    if (ns <= 0) { b.vx = 0; b.vz = 0; } else { b.vx *= ns / sp; b.vz *= ns / sp; }
  }
  b.x += b.vx * dt; b.z += b.vz * dt;
}

function dribble(match) {
  const b = match.ball;
  const p = match.players[b.owner];
  const core = match.core;
  const dt = b.ts / 60;
  if (dt <= 0) return;
  const r = ballRadius(b);
  const free = p.state === 'idle' || p.state === 'move';
  const windup = p.state === 'charge' || p.state === 'kick';
  if (core.gather > 0) core.gather = Math.max(0, core.gather - b.ts);
  if (b.exposed > 0) b.exposed = Math.max(0, b.exposed - b.ts);
  if (b.y > r + AIR_EPS || b.vy > 0) {
    // 떠 있는 가진 공 (가슴 · 허벅지로 받음): 몸 앞에 붙어 중력으로 떨어진다. 땅에 닿으면 첫 터치.
    b.vy -= pitchOf(match).gravity * dt;
    b.y += b.vy * dt;
    carry(p, b, dt, DT.airOffset, true);
    if (b.y <= r) { b.y = r; b.vy = 0; b.settle = 0; core.touch = 0; core.touchPush = 0; }
    else b.settle = Math.max(1, b.settle - b.ts);
  } else {
    b.y = r; b.vy = 0; b.settle = 0;
    if (!free && p.act && p.act.ab && movePath(p, b, dt)) { core.touch = 0; core.touchPush = 0; core.recv = 0; }        // 도전 모드의 드리블 기술: 공의 길이 정해져 있다
    else if (!free) {
      carry(p, b, dt, windup ? DR.offsetCharge : DR.offsetRun, windup);
      core.touch = 0; core.touchPush = 0; core.recv = 0;
    } else if (core.recv > 0) receiveStep(match, p, b, dt, surfaceAt(match, b.x, b.z));
    else if (hyp2(b.x - p.x, b.z - p.z) > DT.reach) {
      carry(p, b, dt, DT.gapRun, true);                      // 발이 닿지 않는 공(뺏은 직후): 끌어온다
      core.touch = 0; core.touchPush = 0;
    } else touchStep(match, p, b, dt, surfaceAt(match, b.x, b.z));
  }
  b.grounded = b.y <= r + AIR_EPS && b.vy <= 0;
  b.rolling = b.grounded; b.bounces = 0;
  if (b.grounded) syncRoll(b); else { b.wx = 0; b.wz = 0; }
  b.wy = 0;
  projectLegal(match, b, false);
  const d = hyp2(b.x - p.x, b.z - p.z);
  // 스스로 길게 친 공은 노출이고, 받기 보호도 거기서 끝난다 (FOOTBALL2 2.3)
  if (free && b.grounded && d > DT.exposeLead && core.gather <= 0) { b.exposed = Math.max(b.exposed, DT.exposeHold); p.protect = 0; }
  if (d > DR.controlRadius && core.gather <= 0) {
    core.lost += b.ts;
    if (core.lost >= DR.lostTicks) { core.lost = 0; dropBallFrom(match, p, 'lost'); }
  } else core.lost = 0;
}

/**
 * 조절된 첫 터치 (3.6절) — 받은 틱에 ballGive 뒤에 부른다. 공은 그 자리에서 선수 속도 + (dx, dz) · s 로 나간다 ((dx, dz) = 단위 벡터)
 * (s = clamp(cushion.k · rel, min, max), heavy 면 × heavyScale + 노출). cushion.ticks 틱 뒤부터 드리블 터치가 발 앞으로 가져온다.
 * 떠 있는 공(가슴 · 허벅지)은 그 높이에서 vy = 0 으로 시작해 몸 앞에 붙어 떨어진다 — b.settle = 땅에 닿기까지의 틱.
 * (inX, inZ) = 받기 직전 선수에 대한 공의 속도. 땅볼이 아직 cushion.footReach 밖에서 다가오는 중이면 그 속도로 계속 굴러오고(받는 중),
 * 발에 닿는 틱에 첫 터치가 들어간다 — 주지 않으면 바로 죽인다.
 * ft > 0 이면 방향 퍼스트터치 (2.11절): (dx, dz) 쪽으로 ft m 를 굴러가 서는 속도로 내보낸다 (무거운 터치의 노출은 firstTouch.exposed 틱).
 */
export function ballCushion(match, p, rel, dx, dz, heavy, inX = 0, inZ = 0, ft = 0) {
  const b = match.ball;
  if (b.mode !== 'owned' || b.owner !== p.id) return;
  const core = match.core;
  const C = TR.cushion;
  const r = ballRadius(b);
  core.recvFt = ft > 0 ? ft : 0;
  if (b.y > r + AIR_EPS) {
    b.vy = 0;
    b.settle = Math.max(1, Math.ceil(60 * Math.sqrt((2 * (b.y - r)) / pitchOf(match).gravity)));
    if (heavy) b.exposed = Math.max(b.exposed, ft > 0 ? TR.firstTouch.exposed : DR.exposed.trapTicks);
    return;
  }
  const ox = b.x - p.x; const oz = b.z - p.z;
  if (hyp2(ox, oz) > C.footReach && ox * inX + oz * inZ < 0) {
    // 아직 발이 닿지 않는 거리에서 다가오는 공: 굴러오게 둔다 (dribble 의 receiveStep 이 발에 닿는 틱에 힘을 죽인다)
    b.vx = p.vx + inX; b.vz = p.vz + inZ;
    core.recv = C.recvTicks; core.recvHeavy = !!heavy; core.recvDx = dx; core.recvDz = dz;
    core.touch = 0; core.touchPush = C.ticks;
    return;
  }
  cushionNow(match, p, b, rel, dx, dz, heavy);
}

/** 첫 터치의 속도를 준다. 오던 쪽(몸 쪽)으로 죽이는 공은 몸 중심 under m 앞에서 서도록 s 를 자른다 — 몸을 지나 뒤로 흐르지 않게. */
function cushionNow(match, p, b, rel, dx, dz, heavy) {
  const core = match.core;
  const C = TR.cushion;
  let s = clamp(C.k * rel, C.min, C.max) * (heavy ? (p.d.own ? p.d.own.heavy : C.heavyScale) : 1);
  const ft = core.recvFt || 0;
  const ox = p.x - b.x; const oz = p.z - b.z;
  const d = hyp2(ox, oz);
  if (ft > 0 && !heavy) {
    // 방향 퍼스트터치: 스틱 쪽으로 ft m 굴러가 선다 (v = √(2 a ft))
    s = Math.sqrt(2 * surfaceAt(match, b.x, b.z).slideDecel * DT.decelScale * ft);
  } else if (!heavy && d > 1e-6 && (ox * dx + oz * dz) / d > C.stickMin) {
    const a = surfaceAt(match, b.x, b.z).slideDecel * DT.decelScale;
    s = Math.min(s, Math.sqrt(2 * a * Math.max(0, d - C.under)));
  }
  b.vx = p.vx + dx * s; b.vz = p.vz + dz * s;
  core.touch = 0; core.touchPush = C.ticks; core.recv = 0; core.recvFt = 0;
  if (heavy) b.exposed = Math.max(b.exposed, ft > 0 ? TR.firstTouch.exposed : DR.exposed.trapTicks);
}

/** 받는 중의 한 틱: 공은 굴러오던 그대로(구름 감속) 오고, 발에 닿으면 — 또는 더 가까워지지 않거나 recvTicks 가 다 되면 — 첫 터치. */
function receiveStep(match, p, b, dt, surf) {
  const core = match.core;
  const sp = hyp2(b.vx, b.vz);
  if (sp > 0) {
    const ns = sp - surf.ballFriction * dt;
    if (ns <= 0) { b.vx = 0; b.vz = 0; } else { b.vx *= ns / sp; b.vz *= ns / sp; }
  }
  b.x += b.vx * dt; b.z += b.vz * dt;
  core.recv -= b.ts;
  core.touch = 0;
  const ox = b.x - p.x; const oz = b.z - p.z;
  const rx = b.vx - p.vx; const rz = b.vz - p.vz;
  if (core.recv <= 0 || hyp2(ox, oz) <= TR.cushion.footReach || ox * rx + oz * rz >= 0) cushionNow(match, p, b, hyp2(rx, rz), core.recvDx, core.recvDz, core.recvHeavy);
}

function held(match) {
  const b = match.ball;
  const p = match.players[b.owner];
  b.x = p.x + Math.sin(p.yaw) * 0.35; b.z = p.z + Math.cos(p.yaw) * 0.35; b.y = 1.0;
  b.vx = p.vx; b.vy = 0; b.vz = p.vz; b.wx = 0; b.wy = 0; b.wz = 0;
  b.grounded = false; b.rolling = false;
  projectLegal(match, b, false);
}

/**
 * 7장 10단계. hooks = { capture(match) → bool, bodies(match) } — 받기 · 가로채기 · 골키퍼 잡기와 몸 (play 에서만).
 * play 가 아닌 단계에서는 그물 안 공 같은 연출 물리만 돈다 (난수 · 훅 없음).
 */
const CTX_PLAY = { rng: true, hooks: null, netQuiet: true };
const CTX_IDLE = { rng: false, hooks: null, netQuiet: true };

/**
 * 골 장면의 공 (phase 'goal', 화면이 있는 경기만): 골문 안에서 경기장 쪽으로 되튀는 공은 그물 앞에서 멎는다. 들어가는 공은 건드리지 않는다.
 * 화면 없는 경기의 골 단계는 1 틱이고 킥오프가 공을 다시 놓으므로(placeBall) 경기의 결과는 달라지지 않는다.
 */
function restInNet(b, dt) {
  if (Math.abs(b.x) <= L || Math.abs(b.z) > G.halfWidth) return;
  const sx = Math.sign(b.x);
  const out = -sx * b.vx;
  if (out < 0) return;
  const R = BALANCE.match.goal.rest;
  const k = Math.exp(-R.drag * dt);
  b.vx = -sx * Math.min(out, R.out) * k;
  b.vz *= k;
  if (b.grounded) syncRoll(b);
}

export function stepBall(match, hooks) {
  const b = match.ball;
  const play = match.phase === 'play';
  if (b.mode === 'owned') { if (play) dribble(match); }
  else if (b.mode === 'held') held(match);
  else if (b.mode === 'free') {
    const dt = b.ts / 60;
    if (dt > 0) {
      CTX_PLAY.hooks = hooks;
      freeTick(match, b, dt, envOf(match, ENV_REAL), play ? CTX_PLAY : CTX_IDLE);
      CTX_PLAY.hooks = null;
      if (match.phase === 'goal' && !match.cfg.headless) restInNet(b, dt);
    }
    if (b.mode === 'free') {
      const sp = hyp3(b.vx, b.vy, b.vz);
      if (b.shot && b.grounded && sp < 2) b.shot = null;
      if (b.pass && sp < 0.5) b.pass = null;
      if (b.shot && b.shot.after > 0) b.shot.after = Math.max(0, b.shot.after - b.ts);
      if (b.shot && b.wob) b.shot.wobble = wobbleNow(b);       // 그림의 흔들림 꼬리 (0…1)
    }
  }
  if (b.mode === 'free' || b.mode === 'special') projectLegal(match, b, play);
  b.inGoal = Math.abs(b.x) > L && Math.abs(b.z) <= G.halfWidth && b.y <= G.height ? goalOf(b.x) : -1;
}

// ── 예측 ───────────────────────────────────────────────────────────────────────

/** 예측용 사본. wob 는 읽기만 하므로(시계는 wobT) 같은 객체를 가리켜도 된다. */
function copyBall(b) {
  return {
    x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz, wx: b.wx, wy: b.wy, wz: b.wz, r: b.r, scale: b.scale,
    grounded: b.grounded, rolling: b.rolling, bounces: b.bounces, wob: b.wob || null, wobT: b.wobT || 0, settle: b.settle || 0,
  };
}

/** ticks 뒤의 공 위치를 out{x,y,z} 에. 상태를 고치지 않는다. 자유 공이 아니면 지금 자리. */
export function predictBall(match, ticks, out) {
  const b = match.ball;
  out.x = b.x; out.y = b.y; out.z = b.z;
  if (b.mode !== 'free' || ticks <= 0) return out;
  const s = copyBall(b);
  const env = envOf(match, ENV_PRED);
  const n = Math.min(Math.round(ticks), 1200);
  for (let i = 0; i < n; i++) freeTick(match, s, 1 / 60, env, null);
  out.x = s.x; out.y = s.y; out.z = s.z;
  return out;
}

/**
 * 한 번의 예측으로 1…ticks 틱 뒤 자리를 every 틱마다 out 에 채운다 (out[k] = {t, x, y, z}).
 * 돌려준 값은 채운 칸 수. 자유 공이 아니면 0. 상태를 고치지 않는다 (공중 동작의 판단 · simview 의 궤적).
 */
export function predictPath(match, ticks, every, out) {
  const b = match.ball;
  if (b.mode !== 'free' || ticks <= 0) return 0;
  const s = copyBall(b);
  const env = envOf(match, ENV_PRED);
  const n = Math.min(Math.round(ticks), 1200);
  const k = Math.max(1, Math.round(every));
  let c = 0;
  for (let i = 1; i <= n; i++) {
    freeTick(match, s, 1 / 60, env, null);
    if (i % k !== 0) continue;
    if (!out[c]) out[c] = { t: 0, x: 0, y: 0, z: 0 };
    const o = out[c++];
    o.t = i; o.x = s.x; o.y = s.y; o.z = s.z;
  }
  return c;
}

/**
 * 가상의 자유 공을 state = { x, y, z, vx, vy, vz, wx, wy, wz } 에서 ticks 틱 적분한 자리를 out{x,y,z} 에 (예측과 같은 적분기 ·
 * 바람 · 조수, 사건 · 난수 없음). 공의 상태를 고치지 않는다 — 크로스의 발사 속도를 푸는 데 쓴다 (actions.releaseCross).
 * state.wob = { A0, p1, p2, p3 } 을 주면 무회전 흔들림을 넣은 길(찬 순간부터), opts = { wobble: false } 면 흔들림을 끈 길
 * (슛 각도를 풀 때 — 슈터도 흔들림을 모른다, 5.2.3절).
 */
export function simulateLaunch(match, state, ticks, out, opts) {
  const b = match.ball;
  const s = {
    x: state.x, y: state.y, z: state.z, vx: state.vx, vy: state.vy, vz: state.vz,
    wx: state.wx || 0, wy: state.wy || 0, wz: state.wz || 0, r: b.r, scale: b.scale, grounded: false, rolling: false, bounces: 0,
    wob: state.wob || null, wobT: 0, settle: 0,
  };
  const env = envOf(match, ENV_PRED);
  if (opts && opts.wobble === false) env.wob = false;
  const n = Math.min(Math.max(0, Math.round(ticks)), 1200);
  for (let i = 0; i < n; i++) freeTick(match, s, 1 / 60, env, null);
  out.x = s.x; out.y = s.y; out.z = s.z;
  return out;
}

/** 다음에 땅에 닿는 자리와 남은 틱 out{x,z,t}. 굴러가는 중(또는 자유 공이 아님)이면 false. */
export function ballLanding(match, out) {
  const b = match.ball;
  if (b.mode !== 'free' || b.grounded) return false;
  const s = copyBall(b);
  const env = envOf(match, ENV_PRED);
  for (let t = 1; t <= 900; t++) {
    const before = s.bounces;
    const wasAir = !s.grounded;
    freeTick(match, s, 1 / 60, env, null);
    if (s.bounces > before || (wasAir && s.grounded)) { out.x = s.x; out.z = s.z; out.t = t; return true; }
  }
  return false;
}
