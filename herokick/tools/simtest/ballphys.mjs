// tools/simtest/ballphys.mjs — 공 굴림 · 드리블 터치 · 첫 터치 · 무회전 흔들림 검사 (FOOTBALL2_SPEC 3.8절 · 부록 B.1 · 5.2.3, P1 · P2).
// `node tools/simtest.mjs ballphys`
//
// 단위 검사 (FAIL 이 나면 P 관문이 막힌다). 모두 AI 가 아무것도 하지 않는 실험 장면에서 진짜 적분기(sim.step)로 잰다.
//   BP1  잔디 땅볼 15 m/s (앞구름 0.5·v/r): 미끄럼 25–35틱, 구르기 시작 빠르기, 구르는 동안 |ω·r − v| < 1e-3
//   BP2  회전 없는 잔디 땅볼 15 m/s: 구르기 시작 빠르기 = 0.6·v0 근처(공기저항만큼 아래)
//   BP3  얼음의 회전 없는 땅볼: 미끄럼 ≥ 120틱.  모래의 땅볼 패스 12 m/s: 미끄럼 ≤ 15틱
//   BP4  칩슛(백스핀 16 rad/s) 첫 바운스 뒤 수평 빠르기 ≤ 55%, 드라이브(앞구름 15 rad/s) ≥ 80%. 바운스가 에너지를 만들지 않는다
//   BP5  8개 경기장 × 땅볼 12 m/s 가 굴러간 길이 표와 순서
//   ROLL 굴림 일치 (B.1): 8개 경기장 × 땅볼 패스 6 · 11 · 16 m/s (ballKick 의 기본 회전) — 미끄럼이 0.35초(21틱) 안에 끝나고
//        그 뒤 겉면 빠르기 = 땅 빠르기(오차 10% 안). 8.8 m/s 위에서도 덜 돌지 않는다(회전 상한은 공중에만)
//   GPS  groundPassSpeed 다시 풀기: 8개 경기장 × 6 · 12 · 20 m 에서 도착 빠르기 오차
//   BP6  드리블은 터치: 달리기 7초 — 몸–공 거리가 터치마다 벌어졌다 좁혀진다, 터치 주기 = 표 ±1틱, 노출 없음.
//        스프린트 — 길게 친 터치만 노출(터치의 30–70%). 지그재그 · 뒤로 돌기 · 멈춤에서 공을 놓치지 않는다(8개 경기장)
//   BP7  받기: 9 m/s 패스 — 공은 발에 닿을 때(cushion.footReach)까지 굴러오고, 그 한 틱(첫 터치)을 빼면 빠르기의 틱 사이 변화 ≤ 3 m/s,
//        공 이동 ≤ v·dt + 0.05 m (순간이동 없음).
//        가슴 받기 — 그 높이에서 떨어져 18–26틱 뒤 땅, 틱당 이동 ≤ 0.2 m. 뺏은 공도 끌려오는 동안 틱당 ≤ 0.2 m + 선수 이동
//   WOB  무회전 흔들림: 흔들린 길 ≠ 곧은 길, predictPath = 실제 길, simulateLaunch({wobble:false}) = 곧은 길, 회전이 있거나 느리면 없음
//   DET  같은 장면 두 번 = 같은 결과
//   역대 공 (명세 6장 · 6.4, P4) — 공마다 같은 발길질을 진짜 적분기로 쏘아 classic 과 견준다:
//   BL1  13개 공의 phys 다섯 칸이 [1 − BALL_PHYS_RANGE, 1 + BALL_PHYS_RANGE] 안, SIM_READS_BALL_PHYS = true
//   BL2  잔디: (a) 강슛 28 m/s · 12° (b) 20 m 로빙(classic 의 lobPassSpeed, 38°) (c) 감아차기 24 m/s · 32° · 옆 회전 44 rad/s (20 m 를 떠서 지나는 각. 10° 로 차 굴러 들어가면 착지 뒤 굴림이 섞여 휨 차이가 0.5%p 더 크다) —
//        사거리(첫 착지까지 수평 거리) · 체공 시간이 classic 의 ±12% 안. (c) 는 20 m 지점의 옆 휨도 ±12% 안
//   BL3  빠르기: (a) 의 15 m 지점 빠르기 · 슛 / 땅볼 패스 / 로빙 상한(÷ √mass)이 ±12% 안.  반발: 3 m 에서 떨어뜨린 공의 첫 바운스 뒤 위 빠르기 ±12% 안
//   BL4  무회전: 같은 흔들림(amp = shot.knuckle.amp, 위상 12가지)의 18 m 지점 옆 벗어남 평균이 classic 의 ±12% 안
//   BL5  달(공기 0.001)에서 감아차기 휨 ≤ 잔디의 15%
//   BL6  classic 은 오늘과 같다: 경기 하나를 공 성격 없이(core.ballPhys = null → 옛 식) 돌린 해시 = classic 해시, 선수의 상한도 같다
//   BL7  결정론: 같은 시드 + 같은 공(classic · 목록 두 번째) 두 번 = 같은 해시, 두 공은 다른 경기 (공이 정말 sim 에 닿는다)
//        (simtest.mjs 의 determinism 묶음 본문은 0단계 뒤 고치지 않으므로 명세 6.4 의 '두 공 두 번씩' 은 여기서 잰다)
// 알림(INFO): 굴림 표(경기장 × 빠르기), 정지 거리 표, 드리블 거리 분포, 흔들림 크기.
//
// 명세와 다르게 잡은 범위 (이유는 보고서 · 명세 3.5 · 3.8 의 'P 조정' 주석):
//   BP1 구르기 시작 11.5–12.5 → 10.6–12.5 (명세 값은 공기저항 k·v² 을 뺀 이론값. 15 m/s 에서 저항이 2.7 m/s² 라 0.5초에 1 m/s 쯤 더 준다)
//   BP2 8.6–9.4 → 7.9–9.4 (같은 이유)
//   BP5 순서의 '궁전 > 달' → '달 > 궁전' (달은 공기가 거의 없어 구름 감속 2.0 뿐이고, 궁전은 1.9 + 공기저항)
//   BP6 거리 p10 ≤ 0.35 · p90 ≥ 0.75 → 달리기는 벌어짐(p90 − p10) ≥ 0.15 m · 스프린트 p90 ≥ 0.75 m, 주기는 dribble.touch 의 식
//       (명세의 12–20틱 주기로는 감속 6 m/s² 에서 공이 3 cm 밖에 못 앞선다 — 주기를 'T = √(8·swing/a)' 로 바꿨다)

import { BALANCE, listPitches, getPitch, statLerp } from '../../src/data/index.js';
import { makeSim } from '../../src/sim/core.js';
import { FallbackAI } from '../../src/sim/fallback.js';
import { ballFree, ballKick, setWobble, predictPath, simulateLaunch, kickRollFraction, wobbleNow } from '../../src/sim/physics.js';
import { groundPassSpeed, groundPassLaunch, lobPassSpeed } from '../../src/sim/actions.js';
import { listBalls, getBall, BALL_DEFAULT, BALL_PHYS_RANGE, SIM_READS_BALL_PHYS } from '../../src/data/balls.js';

const B = BALANCE.ball;
const DR = BALANCE.dribble;
const DT = DR.touch;
const TR = BALANCE.trap;
const F = BALANCE.field;
const L = F.halfLength;
const W = F.halfWidth;
const R = B.radius;
const ME = 2;
const TWO_PI = Math.PI * 2;

const NEUTRAL = Object.freeze({ mx: 0, mz: 0, a: false, b: false, c: false, s: false, ult: false, sprint: false, switch: false });
const stick = (mx, mz, sprint = false) => ({ ...NEUTRAL, mx, mz, sprint });
const fmt = (v, n = 2) => (Number.isFinite(v) ? Number(v.toFixed(n)).toString() : String(v));
const pctl = (arr, q) => { const a = [...arr].sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.floor(q * a.length))] : NaN; };

const IdleAI = Object.freeze({
  initAI: FallbackAI.initAI,
  thinkAI(match) {
    for (const p of match.players) {
      if (p.ctrl !== -1) continue;
      const c = p.cmd;
      c.mx = 0; c.mz = 0; c.a = false; c.b = false; c.c = false; c.s = false; c.ult = false; c.sprint = false; c.switch = false; c.gk = null;
    }
  },
  aiClashMash: FallbackAI.aiClashMash,
  aiGkSpecial: FallbackAI.aiGkSpecial,
});

/** 실험 장면: 사람 하나(팀 0 · 선수 2), 나머지는 두 구석에 세운다. 해저드 끔. */
function lab(sim, pitch, seed = 1, ball = undefined) {
  const m = sim.createMatch({ home: 'kor', away: 'fra', pitch, seed, headless: true, debug: true, humans: [{ team: 0, device: 'script' }], options: { hazards: false, autoSwitch: 'off' }, ...(ball ? { ball } : {}) });
  for (let i = 0; i < 800 && m.phase !== 'play'; i++) sim.step(m, [NEUTRAL]);
  for (const p of m.players) {
    const k = p.id % 5;
    sim.debugScenario(m, { type: 'place', player: p.id, x: p.team === 0 ? -L + 1 + 1.3 * k : L - 1 - 1.3 * k, z: p.team === 0 ? W - 1.2 : -(W - 1.2), yaw: 0 });
  }
  sim.debugScenario(m, { type: 'ball', x: 0, y: R, z: 0, vx: 0, vy: 0, vz: 0 });
  sim.step(m, [NEUTRAL]);
  return m;
}

function step(sim, m, input) {
  m.ball.noTouch = 0;
  sim.step(m, [input || NEUTRAL]);
}

/** 자유 공을 그 상태로 놓는다 (회전 칸을 주면 그 회전 그대로). */
function free(m, s) {
  ballFree(m, s, -1);
  m.ball.pass = null; m.ball.shot = null;
}

const slipOf = (b) => Math.hypot(b.vx + b.wz * R, b.vz - b.wx * R);
const surfSpeed = (b) => Math.hypot(b.wx, b.wz) * R;

/**
 * 대각선으로 땅볼을 굴리며 적는다. spin: 'none' | 'kick'(ballKick 의 기본 회전) | 수(앞구름 비율).
 * → { skid: 미끄럼이 끝난 틱(없으면 −1), vRoll: 그때 빠르기, worst: 구르는 동안 |ω·r − v| / v 의 최댓값, minRatio: 미끄러지는 동안 겉면/땅 빠르기의 최솟값,
 *     path: 굴러간 길이, wMax: 가장 큰 |ω| }
 */
function rollOut(sim, pitch, v0, spin, maxTicks = 1500) {
  const m = lab(sim, pitch);
  const ux = 41 / Math.hypot(41, 25); const uz = 25 / Math.hypot(41, 25);
  const x0 = -20.5; const z0 = -12.5;
  if (spin === 'kick') {
    const p = m.players[ME];
    m.ball.x = x0; m.ball.z = z0; m.ball.y = R;
    ballKick(m, p, { x: v0 * ux, y: 0, z: v0 * uz }, null, { kind: 'ground', foot: 'R', cls: null, mag: null });
    m.ball.pass = null;
  } else {
    const f = spin === 'none' ? 0 : spin;
    free(m, { x: x0, y: R, z: z0, vx: v0 * ux, vy: 0, vz: v0 * uz, wx: (f * v0 * uz) / R, wy: 0, wz: (-f * v0 * ux) / R });
  }
  const out = { skid: -1, vRoll: 0, worst: 0, minRatio: Infinity, path: 0, wMax: 0, f0: surfSpeed(m.ball) / v0, hitWall: false };
  if (slipOf(m.ball) <= B.slipEps) { out.skid = 0; out.vRoll = v0; }
  let px = m.ball.x; let pz = m.ball.z;
  for (let t = 1; t <= maxTicks; t++) {
    step(sim, m);
    const b = m.ball;
    for (const e of m.events) if (e.type === 'ballWall') out.hitWall = true;
    out.path += Math.hypot(b.x - px, b.z - pz); px = b.x; pz = b.z;
    const v = Math.hypot(b.vx, b.vz);
    out.wMax = Math.max(out.wMax, Math.hypot(b.wx, b.wz));
    if (out.skid < 0) {
      if (slipOf(b) <= B.slipEps) { out.skid = t; out.vRoll = v; }
      else if (v > 0.5) out.minRatio = Math.min(out.minRatio, surfSpeed(b) / v);
    } else if (v > 0.5 && !out.hitWall) out.worst = Math.max(out.worst, Math.abs(surfSpeed(b) - v) / v);
    if (b.mode !== 'free' || v < 1e-3) break;
  }
  return out;
}

// ── BP1–BP5 · ROLL · GPS ───────────────────────────────────────────────────────

function groundChecks(sim, ctx) {
  const a = rollOut(sim, 'grass', 15, 0.5);
  const ok1 = a.skid >= 25 && a.skid <= 35 && a.vRoll >= 10.6 && a.vRoll <= 12.5 && a.worst < 1e-3;
  ctx.check('BP1', ok1 ? 'PASS' : 'FAIL', a.skid, '25–35틱 · 10.6–12.5 m/s',
    `BP1 잔디 땅볼 15 m/s(앞구름 0.5): 미끄럼 ${a.skid}틱 · 구르기 시작 ${fmt(a.vRoll)} m/s · 구르는 동안 |ω·r − v|/v 최대 ${a.worst.toExponential(1)}`);

  const n = rollOut(sim, 'grass', 15, 'none');
  ctx.check('BP2', n.vRoll >= 7.9 && n.vRoll <= 9.4 ? 'PASS' : 'FAIL', n.vRoll, '7.9–9.4 m/s (이론 0.6·v0 = 9.0, 공기저항만큼 아래)',
    `BP2 회전 없는 잔디 땅볼 15 m/s: 미끄럼 ${n.skid}틱 · 구르기 시작 ${fmt(n.vRoll)} m/s`);

  const ice = rollOut(sim, 'ice', 15, 'none', 400);
  const sand = rollOut(sim, 'beach', 12, 'kick');
  const iceSkid = ice.skid < 0 ? 400 : ice.skid;
  ctx.check('BP3', iceSkid >= 120 && sand.skid >= 0 && sand.skid <= 15 ? 'PASS' : 'FAIL', iceSkid, '얼음 ≥ 120틱 · 모래 ≤ 15틱',
    `BP3 얼음의 회전 없는 땅볼 15 m/s 미끄럼 ${ice.skid < 0 ? '400틱 넘음' : ice.skid + '틱'} · 모래의 땅볼 패스 12 m/s 미끄럼 ${sand.skid}틱`);

  // BP4 바운스와 회전
  const bounceOf = (vel, top) => {
    const m = lab(sim, 'grass');
    // 앞구름(톱스핀) top > 0: wx = top·uz, wz = −top·ux — +x 로 차므로 wz = −top
    free(m, { x: -18, y: R, z: 0, vx: vel.x, vy: vel.y, vz: 0, wx: 0, wy: 0, wz: -top });
    let before = 0; let eBefore = 0;
    for (let t = 0; t < 400; t++) {
      const b = m.ball;
      before = Math.hypot(b.vx, b.vz);
      eBefore = 0.5 * (b.vx * b.vx + b.vy * b.vy + b.vz * b.vz) + 0.5 * B.inertia * R * R * (b.wx * b.wx + b.wy * b.wy + b.wz * b.wz);
      step(sim, m);
      for (const e of m.events) {
        if (e.type !== 'ballBounce') continue;
        const c = m.ball;
        const eAfter = 0.5 * (c.vx * c.vx + c.vy * c.vy + c.vz * c.vz) + 0.5 * B.inertia * R * R * (c.wx * c.wx + c.wy * c.wy + c.wz * c.wz);
        return { ratio: Math.hypot(c.vx, c.vz) / before, before, after: Math.hypot(c.vx, c.vz), gain: eAfter - eBefore };
      }
    }
    return { ratio: NaN, before, after: NaN, gain: NaN };
  };
  const chip = bounceOf({ x: 12 * Math.cos(0.7), y: 12 * Math.sin(0.7) }, -16);
  const drive = bounceOf({ x: 20 * Math.cos(0.21), y: 20 * Math.sin(0.21) }, 15);
  const ok4 = chip.ratio <= 0.55 && drive.ratio >= 0.8 && drive.ratio <= 1.0 + 1e-9 && chip.gain <= 1e-6 && drive.gain <= 1e-6;
  ctx.check('BP4', ok4 ? 'PASS' : 'FAIL', chip.ratio, '칩슛 ≤ 0.55 · 드라이브 0.8–1.0 · 에너지 늘지 않음',
    `BP4 첫 바운스 뒤 수평 빠르기: 칩슛(백스핀 16) ${fmt(chip.before)} → ${fmt(chip.after)} (${fmt(chip.ratio * 100, 0)}%) · 드라이브(앞구름 15) ${fmt(drive.before)} → ${fmt(drive.after)} (${fmt(drive.ratio * 100, 0)}%)`);

  // BP5 정지 거리 순서
  const order = ['ice', 'moon', 'palace', 'grass', 'volcano', 'dirt', 'desert', 'beach'];
  const dist = {};
  for (const id of order) dist[id] = rollOut(sim, id, 12, 'kick').path;
  let ok5 = true;
  for (let i = 1; i < order.length; i++) if (!(dist[order[i - 1]] > dist[order[i]])) ok5 = false;
  ctx.check('BP5', ok5 ? 'PASS' : 'FAIL', null, '얼음 > 달 > 궁전 > 잔디 > 화산 > 흙 > 사막 > 모래',
    `BP5 땅볼 12 m/s 가 굴러간 길이(m, 펜스에 되튄 길 포함): ${order.map((id) => `${id} ${fmt(dist[id], 1)}`).join(' · ')}`);
}

function rollMatch(sim, ctx, pitches) {
  const speeds = [6, 11, 16];
  let worstSkid = 0; let worstErr = 0; let where = ''; let fails = 0; let under = 0;
  const lines = [];
  for (const id of pitches) {
    const cells = [];
    for (const v0 of speeds) {
      const o = rollOut(sim, id, v0, 'kick', 600);
      const skid = o.skid < 0 ? 999 : o.skid;
      if (skid > worstSkid) { worstSkid = skid; where = `${id} ${v0} m/s`; }
      worstErr = Math.max(worstErr, o.worst);
      if (skid > 21 || o.worst > 0.1) fails++;
      if (v0 > 9 && o.wMax < (0.8 * o.vRoll) / R) under++;       // 구르기 시작한 공은 v / r 로 돈다 (spinMax 80 에 잘리지 않음)
      cells.push(`${v0}: f ${fmt(o.f0)} · ${skid}틱 · ${fmt(o.vRoll, 1)} m/s`);
    }
    lines.push(`${id} [${cells.join(' | ')}]`);
  }
  ctx.check('ROLL', fails === 0 && under === 0 ? 'PASS' : 'FAIL', worstSkid, '미끄럼 ≤ 21틱(0.35초) · 그 뒤 겉면 = 땅 빠르기 ±10%',
    `ROLL 굴림 일치 ${pitches.length}개 경기장 × 땅볼 패스 ${speeds.join(' · ')} m/s: 가장 긴 미끄럼 ${worstSkid}틱 (${where}) · 구르는 동안 오차 최대 ${fmt(worstErr * 100, 3)}% · 덜 도는 경우 ${under}`);
  ctx.check('ROLL 표', 'INFO', null, null, `굴림 표 (처음 구름 비율 f · 미끄럼 틱 · 구르기 시작 빠르기): ${lines.join(' ; ')}`);
}

function passSpeedChecks(sim, ctx, pitches) {
  // 패스 무게 (부록 B.2 — actions.groundArrive 와 같은 식): 겨냥 거리 arriveNearDist → arriveFarDist 에서 도착 빠르기 arriveSpeed → arriveFar
  const G = BALANCE.pass.ground;
  const arriveAt = (d) => G.arriveSpeed + (G.arriveFar - G.arriveSpeed) * Math.min(1, Math.max(0, (d - G.arriveNearDist) / (G.arriveFarDist - G.arriveNearDist)));
  const passMax = statLerp(BALANCE.pass.ground.speedMax, 5);
  let worst = 0; let where = ''; let n = 0; let dead = 0;
  const cells = [];
  for (const id of pitches) {
    for (const d of [6, 12, 20]) {
      const m = lab(sim, id);
      const arrive = arriveAt(d);
      const free0 = groundPassLaunch(m, d, arrive);
      const v0 = groundPassSpeed(m, d, arrive, passMax);
      if (Math.abs(v0 - free0) > 1e-9) { cells.push(`${id} ${d} m: 상한에 잘림(${fmt(free0, 1)} → ${fmt(v0, 1)})`); continue; }
      const p = m.players[ME];
      const x0 = -15;
      m.ball.x = x0; m.ball.z = 4; m.ball.y = R;
      ballKick(m, p, { x: v0, y: 0, z: 0 }, null, { kind: 'ground', foot: 'R', cls: null, mag: null });
      m.ball.pass = null;
      let prevX = m.ball.x; let prevV = v0; let got = NaN;
      for (let t = 0; t < 900; t++) {
        step(sim, m);
        const b = m.ball; const v = Math.hypot(b.vx, b.vz);
        if (b.x - x0 >= d) { const f = (x0 + d - prevX) / Math.max(1e-9, b.x - prevX); got = prevV + (v - prevV) * f; break; }
        if (v < 1e-3) break;
        prevX = b.x; prevV = v;
      }
      n++;
      if (!Number.isFinite(got)) { dead++; cells.push(`${id} ${d} m: 닿기 전에 섬`); continue; }
      const err = got - arrive;
      if (Math.abs(err) > Math.abs(worst)) { worst = err; where = `${id} ${d} m (초속 ${fmt(v0, 1)})`; }
    }
  }
  ctx.check('GPS', dead === 0 && Math.abs(worst) <= 1.0 ? 'PASS' : 'FAIL', worst, `도착 ${G.arriveSpeed}–${G.arriveFar} m/s ± 1.0`,
    `GPS groundPassSpeed: ${n}경우(상한에 잘리지 않은 것) 도착 빠르기 오차 최대 ${fmt(worst)} m/s — ${where || '-'}${cells.length ? ' · ' + cells.join(' · ') : ''}`);
}

// ── BP6 드리블 ─────────────────────────────────────────────────────────────────

/** 선수 2 가 공을 가지고 (x, z) 에서 yaw 를 보고 선 장면. */
function withBall(sim, pitch, x, z, yaw, seed = 1) {
  const m = lab(sim, pitch, seed);
  sim.debugScenario(m, { type: 'place', player: ME, x, z, yaw });
  sim.debugScenario(m, { type: 'give', player: ME });
  step(sim, m);
  for (let i = 0; i < 30; i++) step(sim, m);
  return m;
}

/** 입력 함수 input(k) 로 ticks 틱 드리블하며 적는다. */
function dribbleRun(sim, m, ticks, input) {
  const p = m.players[ME];
  const rec = { gaps: [], touches: [], exposedTouches: 0, lost: 0, maxGap: 0, exposedTicks: 0, stolen: false, maxJump: 0, rollErr: 0 };
  let lastTouchExposed = false; let open = false;
  for (let k = 0; k < ticks; k++) {
    const b = m.ball;
    const bx = b.x; const bz = b.z; const bv = Math.hypot(b.vx, b.vz);
    step(sim, m, input(k));
    for (const e of m.events) {
      if (e.type === 'touch') {
        if (open && lastTouchExposed) rec.exposedTouches++;
        rec.touches.push(k); open = true; lastTouchExposed = false;
      } else if (e.type === 'loose') rec.lost++;
    }
    if (m.ball.mode !== 'owned' || m.ball.owner !== ME) { rec.stolen = true; break; }
    const gap = Math.hypot(m.ball.x - p.x, m.ball.z - p.z);
    rec.gaps.push(gap); rec.maxGap = Math.max(rec.maxGap, gap);
    if (m.ball.exposed > 0) { rec.exposedTicks++; lastTouchExposed = true; }
    const v = Math.hypot(m.ball.vx, m.ball.vz);
    rec.maxJump = Math.max(rec.maxJump, Math.hypot(m.ball.x - bx, m.ball.z - bz) - Math.max(v, bv) / 60);
    if (v > 0.5) rec.rollErr = Math.max(rec.rollErr, Math.abs(surfSpeed(m.ball) - v) / v);
  }
  if (open && lastTouchExposed) rec.exposedTouches++;
  return rec;
}

const periodOf = (pitch, swing, max) => Math.max(DT.periodMin, Math.min(max, Math.round(60 * Math.sqrt((8 * swing) / (getPitch(pitch).physics.slideDecel * DT.decelScale)))));

function dribbleChecks(sim, ctx, pitches) {
  // 달리기 직선 7초 (잔디)
  {
    const m = withBall(sim, 'grass', -20, 0, Math.PI / 2);
    const rec = dribbleRun(sim, m, 420, () => stick(1, 0));
    const steady = rec.gaps.slice(60);
    const p10 = pctl(steady, 0.1); const p50 = pctl(steady, 0.5); const p90 = pctl(steady, 0.9);
    const iv = []; for (let i = 2; i < rec.touches.length; i++) iv.push(rec.touches[i] - rec.touches[i - 1]);
    const want = periodOf('grass', DT.swingRun, DT.periodMax);
    const ivOk = iv.length >= 5 && iv.every((d) => Math.abs(d - want) <= 1);
    const ok = !rec.stolen && rec.lost === 0 && p90 - p10 >= 0.15 && p10 <= 0.52 && p90 >= 0.62 && ivOk && rec.exposedTicks === 0 && rec.rollErr < 1e-6 && rec.maxJump <= 0.05;
    ctx.check('BP6 달리기', ok ? 'PASS' : 'FAIL', p90 - p10, `벌어짐 ≥ 0.15 m · p10 ≤ 0.52 · p90 ≥ 0.62 · 주기 ${want}±1틱 · 노출 0`,
      `BP6 달리기 직선 7초(잔디): 몸–공 거리 p10 ${fmt(p10)} · p50 ${fmt(p50)} · p90 ${fmt(p90)} m · 터치 ${rec.touches.length}번, 간격 ${iv.join(',')}틱 (표 ${want}) · 노출 ${rec.exposedTicks}틱 · 겉면/땅 빠르기 오차 ${rec.rollErr.toExponential(1)} · 틱당 덧이동 ${fmt(rec.maxJump, 3)} m`);
  }
  // 스프린트 직선 3.5초 (잔디)
  {
    const m = withBall(sim, 'grass', -21, 0, Math.PI / 2);
    const rec = dribbleRun(sim, m, 215, () => stick(1, 0, true));
    const steady = rec.gaps.slice(40);
    const p10 = pctl(steady, 0.1); const p90 = pctl(steady, 0.9);
    const n = rec.touches.length;
    const share = n > 0 ? rec.exposedTouches / n : 0;
    const ok = !rec.stolen && rec.lost === 0 && share >= 0.3 && share <= 0.7 && p90 >= 0.75 && rec.maxGap < DR.controlRadius;
    ctx.check('BP6 스프린트', ok ? 'PASS' : 'FAIL', share, '노출이 생긴 터치 30–70% · p90 ≥ 0.75 m · 최대 < 1.35 m',
      `BP6 스프린트 직선 3.5초(잔디): 터치 ${n}번 가운데 노출 ${rec.exposedTouches}번 (${fmt(share * 100, 0)}%) · 노출 ${rec.exposedTicks}틱/${rec.gaps.length}틱 · 몸–공 거리 p10 ${fmt(p10)} · p90 ${fmt(p90)} · 최대 ${fmt(rec.maxGap)} m`);
  }
  // 돌기 · 멈춤: 8개 경기장에서 지그재그(90°) · 뒤로 돌기(180°) · 스프린트 지그재그 · 멈춤
  {
    let lost = 0; let worstGap = 0; let where = ''; let restBad = 0; let restWorst = 0; let touches = 0;
    for (const id of pitches) {
      const zig = (k) => { const s = Math.floor(k / 40) % 4; return s === 0 ? stick(1, 0) : s === 1 ? stick(0, 1) : s === 2 ? stick(1, 0) : stick(0, -1); };
      const back = (k) => (Math.floor(k / 45) % 2 === 0 ? stick(1, 0) : stick(-1, 0));
      const zigSprint = (k) => { const s = Math.floor(k / 50) % 2; return s === 0 ? stick(0.7071, 0.7071, k < 150) : stick(0.7071, -0.7071, k < 150); };
      const runs = [['지그재그', zig, 480, -18, 0], ['뒤로 돌기', back, 450, -4, 3], ['스프린트 지그재그', zigSprint, 300, -18, -2]];
      for (const [name, fn, ticks, x, z] of runs) {
        const m = withBall(sim, id, x, z, Math.PI / 2);
        const rec = dribbleRun(sim, m, ticks, fn);
        lost += rec.lost + (rec.stolen ? 1 : 0); touches += rec.touches.length;
        if (rec.maxGap > worstGap) { worstGap = rec.maxGap; where = `${id} ${name}`; }
        // 멈춤: 스틱을 놓고 1.5초 — 공이 몸 0.6 m 안에 선다
        const stop = dribbleRun(sim, m, 90, () => NEUTRAL);
        lost += stop.lost + (stop.stolen ? 1 : 0);
        const p = m.players[ME]; const b = m.ball;
        const d = Math.hypot(b.x - p.x, b.z - p.z); const v = Math.hypot(b.vx, b.vz);
        restWorst = Math.max(restWorst, d);
        if (!(d <= 0.6) || v > 0.3) restBad++;
      }
    }
    const ok = lost === 0 && worstGap < DR.controlRadius && restBad === 0;
    ctx.check('BP6 돌기 · 멈춤', ok ? 'PASS' : 'FAIL', worstGap, `놓침 0 · 몸–공 거리 < ${DR.controlRadius} m · 멈추면 0.6 m 안에 섬`,
      `BP6 돌기 · 멈춤 ${pitches.length}개 경기장 × 3: 공을 놓침 ${lost} · 몸–공 거리 최대 ${fmt(worstGap)} m (${where}) · 멈춘 뒤 거리 최대 ${fmt(restWorst)} m (벗어남 ${restBad}) · 터치 ${touches}번`);
  }
  // 드리블 리듬 표
  ctx.check('BP6 주기 표', 'INFO', null, null,
    `터치 주기(틱) 달리기 · 스프린트 · 길게: ${pitches.map((id) => `${id} ${periodOf(id, DT.swingRun, DT.periodMax)}·${periodOf(id, DT.swingSprint, DT.periodMax)}·${periodOf(id, DT.swingLong, DT.periodLongMax)}`).join(' ; ')}`);
}

// ── BP7 받기 ───────────────────────────────────────────────────────────────────

function trapChecks(sim, ctx) {
  // 땅볼 9 m/s 를 서서 받는다 (몸은 공을 본다)
  {
    const m = lab(sim, 'grass');
    sim.debugScenario(m, { type: 'place', player: ME, x: 0, z: 0, yaw: -Math.PI / 2 });
    step(sim, m);
    const p = m.players[ME];
    m.ball.x = -9; m.ball.z = 0.25; m.ball.y = R;
    ballKick(m, m.players[1], { x: 13.2, y: 0, z: 0 }, null, { kind: 'ground', foot: 'R', cls: null, mag: null });
    m.ball.pass = { from: 1, to: ME, kind: 'ground', tick: m.simTick, oneTouch: false, kickX: -9, kickZ: 0.25, kickTick: m.simTick };
    let trapK = -1; let vIn = 0; let maxDv = 0; let maxMove = 0; let first = 0; let rest = NaN; let lost = 0; let exposed = 0;
    let hitK = -1; let hitDv = 0; let hitGap = NaN;
    for (let k = 0; k < 160; k++) {
      const b = m.ball;
      const bx = b.x; const bz = b.z; const by = b.y; const bv = Math.hypot(b.vx, b.vy, b.vz);
      step(sim, m);
      const v = Math.hypot(m.ball.vx, m.ball.vy, m.ball.vz);
      for (const e of m.events) { if (e.type === 'trap' && trapK < 0) { trapK = k; vIn = e.speed; first = v; } else if (e.type === 'loose') lost++; }
      const move = Math.hypot(m.ball.x - bx, m.ball.y - by, m.ball.z - bz) - Math.max(v, bv) / 60;
      maxMove = Math.max(maxMove, move);
      if (trapK >= 0 && k >= trapK) {
        // 첫 터치 = 받은 뒤 빠르기가 가장 크게 바뀐 한 틱 (발에 닿는 틱). 나머지 틱의 변화가 maxDv
        const dv = Math.abs(v - bv);
        if (dv > hitDv) { if (hitK >= 0) maxDv = Math.max(maxDv, hitDv); hitDv = dv; hitK = k; first = v; hitGap = Math.hypot(m.ball.x - p.x, m.ball.z - p.z); } else maxDv = Math.max(maxDv, dv);
        if (m.ball.exposed > 0) exposed++;
      }
    }
    rest = Math.hypot(m.ball.x - p.x, m.ball.z - p.z);
    const wait = hitK - trapK;
    const ok = trapK >= 0 && lost === 0 && maxDv <= 3 && maxMove <= 0.05 && rest <= 0.6 && exposed === 0 && m.ball.owner === ME && wait >= 0 && wait <= TR.cushion.recvTicks && hitGap <= TR.cushion.footReach + 1e-6;
    ctx.check('BP7 받기', ok ? 'PASS' : 'FAIL', maxDv, '첫 터치 밖의 변화 ≤ 3 m/s · 이동 ≤ v·dt + 0.05 m · 발에 닿아서 죽음 · 노출 0',
      `BP7 땅볼 받기: 들어온 공 ${fmt(vIn)} m/s → ${wait}틱 더 굴러와 몸–공 ${fmt(hitGap)} m 에서 첫 터치 ${fmt(first)} m/s, 그 밖의 틱 사이 빠르기 변화 최대 ${fmt(maxDv)} m/s · v·dt 를 넘는 이동 최대 ${fmt(maxMove, 3)} m · 1.5초 뒤 몸–공 ${fmt(rest)} m · 노출 ${exposed}틱`);
  }
  // 무거운 첫 터치: 받을 수 있는 가장 빠른 공 가까이
  {
    const m = lab(sim, 'grass');
    sim.debugScenario(m, { type: 'place', player: ME, x: 0, z: 0, yaw: -Math.PI / 2 });
    step(sim, m);
    const p = m.players[ME];
    const vIn = p.d.trapMax * 0.93;
    free(m, { x: -3, y: R, z: 0.2, vx: vIn, vy: 0, vz: 0 });
    let trapped = false; let exposed = 0; let lost = 0;
    for (let k = 0; k < 90; k++) {
      step(sim, m);
      for (const e of m.events) { if (e.type === 'trap') trapped = true; else if (e.type === 'loose') lost++; }
      if (trapped && m.ball.exposed > 0) exposed++;
    }
    ctx.check('BP7 무거운 터치', trapped && exposed >= DR.exposed.trapTicks - 1 && lost === 0 ? 'PASS' : 'FAIL', exposed, `노출 ≥ ${DR.exposed.trapTicks - 1}틱 · 놓치지 않음`,
      `BP7 무거운 첫 터치(${fmt(vIn, 1)} m/s = trapMax 의 93%): 받음 ${trapped} · 노출 ${exposed}틱 · 놓침 ${lost}`);
  }
  // 가슴 받기: 1.3 m 높이로 떨어지는 공
  {
    const m = lab(sim, 'grass');
    sim.debugScenario(m, { type: 'place', player: ME, x: 0, z: 0, yaw: -Math.PI / 2 });
    step(sim, m);
    free(m, { x: -6, y: 1.3, z: 0.1, vx: 8, vy: 7.5, vz: 0, wx: 0, wy: 0, wz: 0 });
    let trapK = -1; let kind = ''; let yTrap = 0; let landK = -1; let maxMove = 0; let settle0 = 0; let mono = true;
    for (let k = 0; k < 140; k++) {
      const b = m.ball; const bx = b.x; const by = b.y; const bz = b.z;
      step(sim, m);
      for (const e of m.events) if (e.type === 'trap' && trapK < 0) { trapK = k; kind = e.kind; yTrap = m.ball.y; settle0 = m.ball.settle; }
      if (trapK >= 0 && k > trapK) {
        maxMove = Math.max(maxMove, Math.hypot(m.ball.x - bx, m.ball.y - by, m.ball.z - bz));
        if (landK < 0 && m.ball.y > by + 1e-9) mono = false;
        if (landK < 0 && m.ball.y <= R + 1e-6) landK = k;
      }
    }
    const fall = landK - trapK;
    const ok = kind === 'chest' && fall >= 18 && fall <= 26 && maxMove <= 0.2 && mono && m.ball.owner === ME && Math.abs(settle0 - fall) <= 3;
    ctx.check('BP7 가슴 받기', ok ? 'PASS' : 'FAIL', fall, '착지까지 18–26틱 · 틱당 이동 ≤ 0.2 m',
      `BP7 가슴 받기: ${kind} 높이 ${fmt(yTrap)} m 에서 ${fall}틱 뒤 땅 (b.settle 예고 ${settle0}틱) · 받은 뒤 틱당 이동 최대 ${fmt(maxMove, 3)} m`);
  }
  // 뺏은 공 · 먼 공을 얻었을 때: 끌어오되 순간이동은 없다
  {
    const m = lab(sim, 'grass');
    sim.debugScenario(m, { type: 'place', player: ME, x: 0, z: 0, yaw: Math.PI / 2 });
    step(sim, m);
    const p = m.players[ME];
    m.ball.x = -1.9; m.ball.z = 0.6; m.ball.y = R; m.ball.vx = 0; m.ball.vz = 0;
    sim.debugScenario(m, { type: 'give', player: ME });   // give 는 공을 발 앞 0.5 m 로 옮긴다 → 대신 아래에서 직접 준다
    step(sim, m);
    // 진짜 경우: 2 m 떨어진 공의 주인이 된다 (슬라이딩으로 뺏음)
    m.ball.x = p.x - 1.9; m.ball.z = p.z + 0.6; m.ball.px = m.ball.x; m.ball.pz = m.ball.z; m.ball.vx = 0; m.ball.vz = 0;
    m.core.touch = 0; m.core.touchPush = 0; m.core.gather = DT.gatherTicks; m.core.lost = 0;
    let maxMove = 0; let lost = 0; let inK = -1;
    for (let k = 0; k < 60; k++) {
      const bx = m.ball.x; const bz = m.ball.z;
      step(sim, m);
      for (const e of m.events) if (e.type === 'loose') lost++;
      maxMove = Math.max(maxMove, Math.hypot(m.ball.x - bx, m.ball.z - bz));
      if (inK < 0 && Math.hypot(m.ball.x - p.x, m.ball.z - p.z) <= 0.6) inK = k;
    }
    const ok = lost === 0 && m.ball.owner === ME && maxMove <= 0.25 && inK >= 0;
    ctx.check('BP7 먼 공 모으기', ok ? 'PASS' : 'FAIL', maxMove, '틱당 이동 ≤ 0.25 m · 놓치지 않음',
      `BP7 2 m 떨어진 공의 주인이 됨: 틱당 이동 최대 ${fmt(maxMove, 3)} m · ${inK}틱 뒤 0.6 m 안 · 놓침 ${lost}`);
  }
}

// ── WOB 무회전 흔들림 ──────────────────────────────────────────────────────────

function wobbleChecks(sim, ctx) {
  const WB = B.wobble;
  const A0 = 6;
  const launch = (m, v, spinY) => {
    const th = 0.3;                                           // 20 m 를 0.8초쯤 날아 떨어지는 슛
    free(m, { x: -20, y: R, z: 0, vx: v * Math.cos(th), vy: v * Math.sin(th), vz: 0, wx: 0, wy: spinY || 0, wz: 0 });
  };
  const fly = (m, ticks) => { const out = []; for (let t = 0; t < ticks; t++) { step(sim, m); out.push({ x: m.ball.x, y: m.ball.y, z: m.ball.z, w: wobbleNow(m.ball) }); } return out; };
  // 곧은 길
  const m0 = lab(sim, 'grass'); launch(m0, 30); const straight = fly(m0, 50);
  const at25 = (path) => { for (const q of path) if (q.x >= -2) return q; return path[path.length - 1]; };   // 18 m 지점
  const s25 = at25(straight);
  let sideMax = 0; let upMax = 0; let predErr = 0; let simErr = 0; let offErr = 0; let sideSum = 0;
  const N = 12;
  for (let i = 0; i < N; i++) {
    const wob = { t0: 0, A0, p1: (TWO_PI * i) / N, p2: TWO_PI * ((i * 5) % N) / N, p3: TWO_PI * ((i * 7 + 3) % N) / N };
    const m = lab(sim, 'grass'); launch(m, 30); setWobble(m.ball, wob);
    const pred = []; const n = predictPath(m, 40, 10, pred);
    const one = { x: 0, y: 0, z: 0 }; const off = { x: 0, y: 0, z: 0 };
    const st = { x: m.ball.x, y: m.ball.y, z: m.ball.z, vx: m.ball.vx, vy: m.ball.vy, vz: m.ball.vz, wx: 0, wy: 0, wz: 0, wob };
    simulateLaunch(m, st, 30, one);
    simulateLaunch(m, st, 30, off, { wobble: false });
    const path = fly(m, 50);
    for (let k = 0; k < n; k++) { const q = path[pred[k].t - 1]; predErr = Math.max(predErr, Math.hypot(q.x - pred[k].x, q.y - pred[k].y, q.z - pred[k].z)); }
    simErr = Math.max(simErr, Math.hypot(path[29].x - one.x, path[29].y - one.y, path[29].z - one.z));
    offErr = Math.max(offErr, Math.hypot(straight[29].x - off.x, straight[29].y - off.y, straight[29].z - off.z));
    const w25 = at25(path);
    sideMax = Math.max(sideMax, Math.abs(w25.z - s25.z)); upMax = Math.max(upMax, Math.abs(w25.y - s25.y)); sideSum += Math.abs(w25.z - s25.z);
  }
  // 회전이 있으면 · 느리면 흔들리지 않는다
  const quiet = (v, spinY) => {
    const a = lab(sim, 'grass'); launch(a, v, spinY); const pa = fly(a, 30);
    const b = lab(sim, 'grass'); launch(b, v, spinY); setWobble(b.ball, { t0: 0, A0, p1: 1, p2: 2, p3: 3 }); const pb = fly(b, 30);
    let d = 0; for (let k = 0; k < 30; k++) d = Math.max(d, Math.hypot(pa[k].x - pb[k].x, pa[k].y - pb[k].y, pa[k].z - pb[k].z));
    return d;
  };
  const spun = quiet(30, WB.wMax + 4); const slow = quiet(WB.vMin - 1, 0);
  const ok = sideMax >= 0.15 && sideMax <= 1.5 && upMax >= 0.03 && upMax <= 0.8 && predErr < 1e-9 && simErr < 1e-9 && offErr < 1e-9 && spun < 1e-9 && slow < 1e-9;
  ctx.check('WOB', ok ? 'PASS' : 'FAIL', sideMax, '옆 0.15–1.5 m · 예측 = 실제 · 끈 길 = 곧은 길 · 회전/느린 공은 0',
    `WOB 무회전 흔들림(A0 ${A0} m/s², 30 m/s, 18 m 지점, 위상 ${N}가지): 옆 벗어남 평균 ${fmt(sideSum / N)} · 최대 ${fmt(sideMax)} m · 위아래 최대 ${fmt(upMax)} m · predictPath 오차 ${predErr.toExponential(1)} · simulateLaunch 오차 ${simErr.toExponential(1)} · 흔들림 끈 길 오차 ${offErr.toExponential(1)} · 회전 ${WB.wMax + 4} rad/s 의 차이 ${spun.toExponential(1)} · ${WB.vMin - 1} m/s 의 차이 ${slow.toExponential(1)}`);
}

// ── DET ────────────────────────────────────────────────────────────────────────

function detCheck(sim, ctx) {
  const run = () => {
    const m = withBall(sim, 'dirt', -15, 2, Math.PI / 2, 7);
    let h = 0;
    const mix = (v) => { h = (Math.imul(h ^ Math.round(v * 1e6), 0x01000193) + 0x9e3779b9) | 0; };
    for (let k = 0; k < 300; k++) {
      const s = Math.floor(k / 35) % 3;
      step(sim, m, k === 200 ? { ...NEUTRAL, mx: 1, a: true } : s === 0 ? stick(1, 0, k > 100) : s === 1 ? stick(0.6, 0.8) : stick(0.6, -0.8));
      const b = m.ball; mix(b.x); mix(b.y); mix(b.z); mix(b.vx); mix(b.vz); mix(b.wx); mix(b.wz);
    }
    return h >>> 0;
  };
  const a = run(); const b = run();
  ctx.check('DET', a === b ? 'PASS' : 'FAIL', a, null, `DET 같은 드리블 · 패스 장면 두 번: ${a.toString(16)} ${a === b ? '=' : '≠'} ${b.toString(16)}`);
}

// ── 역대 공 (명세 6장) ───────────────────────────────────────────────────────────

/** 공 하나를 놓고 첫 착지(ballBounce)까지 · 그리고 지나는 자리들을 잰다. → { range, time, zAt20, vAt15, vyBounce } */
function flight(sim, pitch, ball, s0, maxTicks = 400) {
  const m = lab(sim, pitch, 1, ball);
  free(m, s0);
  const out = { range: NaN, time: NaN, zAt20: NaN, vAt15: NaN, vyBounce: NaN };
  for (let t = 1; t <= maxTicks; t++) {
    const px = m.ball.x; const pz = m.ball.z;
    step(sim, m);
    const b = m.ball;
    if (Number.isNaN(out.vAt15) && px < s0.x + 15 && b.x >= s0.x + 15) out.vAt15 = Math.hypot(b.vx, b.vy, b.vz);
    if (Number.isNaN(out.zAt20) && px < s0.x + 20 && b.x >= s0.x + 20) out.zAt20 = pz + ((b.z - pz) * (s0.x + 20 - px)) / (b.x - px);
    if (Number.isNaN(out.range)) for (const e of m.events) if (e.type === 'ballBounce') { out.range = Math.hypot(e.x - s0.x, e.z - s0.z); out.time = t / 60; out.vyBounce = b.vy; break; }
    if (!Number.isNaN(out.range) && !Number.isNaN(out.zAt20)) break;
    if (b.mode !== 'free') break;
  }
  return out;
}

/** 같은 흔들림을 넣은 길과 넣지 않은 길의 18 m 지점 옆 차이 (위상 n 가지의 평균) */
function wobbleDev(sim, ball, amp, n) {
  const th = 0.3; const v = 30;
  const s0 = { x: -20, y: R, z: 0, vx: v * Math.cos(th), vy: v * Math.sin(th), vz: 0, wx: 0, wy: 0, wz: 0 };
  const zAt = (m) => { for (let t = 0; t < 60; t++) { const px = m.ball.x; const pz = m.ball.z; step(sim, m); if (px < -2 && m.ball.x >= -2) return pz + ((m.ball.z - pz) * (-2 - px)) / (m.ball.x - px); } return m.ball.z; };
  const m0 = lab(sim, 'grass', 1, ball); free(m0, s0); const z0 = zAt(m0);
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const m = lab(sim, 'grass', 1, ball); free(m, s0);
    setWobble(m.ball, { t0: 0, A0: amp, p1: (TWO_PI * i) / n, p2: (TWO_PI * ((i * 5) % n)) / n, p3: (TWO_PI * ((i * 7 + 3) % n)) / n });
    sum += Math.abs(zAt(m) - z0);
  }
  return sum / n;
}

/** 머리 없는 AI 대 AI 경기 하나의 해시. tweak(m) 은 만든 직후 부른다 */
function matchHash(sim, ball, seed, tweak) {
  const m = sim.createMatch({ home: 'kor', away: 'fra', pitch: 'grass', seed, halfSeconds: 30, headless: true, humans: [], ...(ball ? { ball } : {}) });
  if (tweak) tweak(m);
  for (let i = 0; i < 60 * 75 && m.phase !== 'ended'; i++) sim.step(m, []);
  return { hash: sim.hashMatch(m), score: m.score.join(':'), m };
}

function ballChecks(ctx, sims) {
  const balls = listBalls();
  const lo = 1 - BALL_PHYS_RANGE - 1e-9; const hi = 1 + BALL_PHYS_RANGE + 1e-9;
  const outOfRange = [];
  for (const b of balls) for (const k of ['mass', 'drag', 'magnus', 'knuckle', 'bounce']) if (!(b.phys[k] >= lo && b.phys[k] <= hi)) outOfRange.push(`${b.id}.${k}=${b.phys[k]}`);
  ctx.check('BL1', outOfRange.length === 0 && SIM_READS_BALL_PHYS === true && balls.length === 13 ? 'PASS' : 'FAIL', outOfRange.length, `0 · 공 13 · 플래그 true`,
    `BL1 공 ${balls.length}개의 phys 다섯 칸 [${fmt(1 - BALL_PHYS_RANGE)}, ${fmt(1 + BALL_PHYS_RANGE)}] 밖 ${outOfRange.length}${outOfRange.length ? ` (${outOfRange.join(', ')})` : ''} · SIM_READS_BALL_PHYS ${SIM_READS_BALL_PHYS}`);

  const sim = makeSim({ ai: IdleAI, specials: sims.specials });
  const shotV = 28; const shotTh = (12 * Math.PI) / 180;
  const curlV = 24; const curlTh = (32 * Math.PI) / 180; const curlW = 44;   // 20 m 를 떠서 지나는 감아차기 (명세는 각을 적지 않았다)
  const lobTh = BALANCE.pass.lob.angle;
  const lobV = lobPassSpeed(lab(sim, 'grass'), 20, lobTh);
  const kicks = {
    shot: { x: -20, y: R, z: 0, vx: shotV * Math.cos(shotTh), vy: shotV * Math.sin(shotTh), vz: 0, wx: 0, wy: 0, wz: 0 },
    lob: { x: -20, y: R, z: 0, vx: lobV * Math.cos(lobTh), vy: lobV * Math.sin(lobTh), vz: 0, wx: 0, wy: 0, wz: 0 },
    curl: { x: -20, y: R, z: 0, vx: curlV * Math.cos(curlTh), vy: curlV * Math.sin(curlTh), vz: 0, wx: 0, wy: curlW, wz: 0 },
    drop: { x: 0, y: 3, z: 0, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0 },
  };
  const base = {};
  for (const k of Object.keys(kicks)) base[k] = flight(sim, 'grass', BALL_DEFAULT, kicks[k]);
  const curl0 = Math.abs(base.curl.zAt20);
  const amp = BALANCE.shot.knuckle && Number.isFinite(BALANCE.shot.knuckle.amp) ? BALANCE.shot.knuckle.amp : 6;
  const wob0 = wobbleDev(sim, BALL_DEFAULT, amp, 12);
  const caps = (id) => { const ms = Math.sqrt(getBall(id).phys.mass); return { shot: 1 / ms, pass: 1 / ms, lob: 1 / ms }; };
  const rows = [];
  let worst2 = 0; let worst3 = 0; let worst4 = 0; let worst2Of = ''; let worst3Of = ''; let worst4Of = '';
  const rel = (a, b) => (b !== 0 ? a / b - 1 : (a === 0 ? 0 : Infinity));
  for (const ball of balls) {
    const f = {};
    for (const k of Object.keys(kicks)) f[k] = ball.id === BALL_DEFAULT ? base[k] : flight(sim, 'grass', ball.id, kicks[k]);
    const r2 = {
      shotRange: rel(f.shot.range, base.shot.range), shotTime: rel(f.shot.time, base.shot.time),
      lobRange: rel(f.lob.range, base.lob.range), lobTime: rel(f.lob.time, base.lob.time),
      curlRange: rel(f.curl.range, base.curl.range), curlTime: rel(f.curl.time, base.curl.time), curl20: rel(Math.abs(f.curl.zAt20), curl0),
    };
    const c = caps(ball.id);
    const r3 = { speed15: rel(f.shot.vAt15, base.shot.vAt15), capShot: c.shot - 1, capPass: c.pass - 1, capLob: c.lob - 1, bounce: rel(f.drop.vyBounce, base.drop.vyBounce) };
    const wob = ball.id === BALL_DEFAULT ? wob0 : wobbleDev(sim, ball.id, amp, 12);
    const r4 = rel(wob, wob0);
    for (const [k, v] of Object.entries(r2)) if (!(Math.abs(v) <= worst2)) { if (Number.isNaN(v)) { worst2 = Infinity; worst2Of = `${ball.id}.${k} NaN`; } else { worst2 = Math.abs(v); worst2Of = `${ball.id}.${k}`; } }
    for (const [k, v] of Object.entries(r3)) if (!(Math.abs(v) <= worst3)) { if (Number.isNaN(v)) { worst3 = Infinity; worst3Of = `${ball.id}.${k} NaN`; } else { worst3 = Math.abs(v); worst3Of = `${ball.id}.${k}`; } }
    if (!(Math.abs(r4) <= worst4)) { worst4 = Number.isNaN(r4) ? Infinity : Math.abs(r4); worst4Of = ball.id; }
    const pc = (v) => `${v >= 0 ? '+' : ''}${fmt(v * 100, 1)}%`;
    rows.push(`${ball.id.padEnd(15)} 강슛 ${pc(r2.shotRange)}/${pc(r2.shotTime)} · 로빙 ${pc(r2.lobRange)}/${pc(r2.lobTime)} · 감아 ${pc(r2.curlRange)}/${pc(r2.curlTime)} 휨 ${pc(r2.curl20)} · 15m 빠르기 ${pc(r3.speed15)} · 상한 ${pc(r3.capShot)} · 반발 ${pc(r3.bounce)} · 흔들림 ${pc(r4)}`);
  }
  const lim = BALL_PHYS_RANGE + 1e-9;
  ctx.check('BL2', worst2 <= lim ? 'PASS' : 'FAIL', Number(fmt(worst2 * 100, 1)), '±12%',
    `BL2 잔디 같은 발길질 (classic: 강슛 사거리 ${fmt(base.shot.range)} m · ${fmt(base.shot.time)} s, 로빙 ${fmt(lobV)} m/s → ${fmt(base.lob.range)} m · ${fmt(base.lob.time)} s, 감아차기 ${fmt(base.curl.range)} m · ${fmt(base.curl.time)} s · 20 m 휨 ${fmt(curl0)} m): 가장 큰 차이 ${fmt(worst2 * 100, 1)}% (${worst2Of})`);
  ctx.check('BL3', worst3 <= lim ? 'PASS' : 'FAIL', Number(fmt(worst3 * 100, 1)), '±12%',
    `BL3 빠르기 · 상한 · 반발 (classic: 15 m 지점 ${fmt(base.shot.vAt15)} m/s, 3 m 낙하 첫 바운스 위 빠르기 ${fmt(base.drop.vyBounce)} m/s): 가장 큰 차이 ${fmt(worst3 * 100, 1)}% (${worst3Of})`);
  ctx.check('BL4', worst4 <= lim ? 'PASS' : 'FAIL', Number(fmt(worst4 * 100, 1)), '±12%',
    `BL4 무회전 흔들림 (amp ${amp} m/s², 30 m/s, 18 m 지점, 위상 12가지 · classic 평균 ${fmt(wob0)} m): 가장 큰 차이 ${fmt(worst4 * 100, 1)}% (${worst4Of})`);
  for (const r of rows) ctx.note(`  공 ${r}`);

  const moon = flight(sim, 'moon', BALL_DEFAULT, kicks.curl);
  const moonRatio = Math.abs(moon.zAt20) / curl0;
  ctx.check('BL5', moonRatio <= 0.15 ? 'PASS' : 'FAIL', Number(fmt(moonRatio, 3)), '≤ 0.15',
    `BL5 달의 감아차기 20 m 휨 ${fmt(Math.abs(moon.zAt20), 3)} m = 잔디의 ${fmt(moonRatio * 100, 1)}% (≤ 15%)`);

  // BL6 classic = 오늘: 공 성격을 지운 경기(옛 식의 길) 와 해시가 같다
  const real = sims.sim;
  const seeds = [3, 11];
  let same = 0; const det6 = [];
  for (const sd of seeds) {
    const a = matchHash(real, BALL_DEFAULT, sd);
    const b = matchHash(real, undefined, sd, (m) => { m.core.ballPhys = null; });
    const capsSame = a.m.players.every((p, i) => p.d.passMax === b.m.players[i].d.passMax && p.d.shotMax === b.m.players[i].d.shotMax);
    if (a.hash === b.hash && capsSame) same++;
    det6.push(`시드 ${sd}: ${a.hash} ${a.hash === b.hash ? '=' : '≠'} ${b.hash} (${a.score})${capsSame ? '' : ' 상한 다름'}`);
  }
  ctx.check('BL6', same === seeds.length ? 'PASS' : 'FAIL', same, `${seeds.length}`, `BL6 classic = 공 성격 없는 옛 식: ${det6.join(' · ')}`);

  // BL7 결정론: 같은 시드 + 같은 공 두 번, 공이 다르면 다른 경기
  const second = balls[1].id;
  const det7 = []; let ok7 = true;
  for (const sd of seeds) {
    const c1 = matchHash(real, BALL_DEFAULT, sd).hash; const c2 = matchHash(real, BALL_DEFAULT, sd).hash;
    const s1 = matchHash(real, second, sd); const s2 = matchHash(real, second, sd).hash;
    if (c1 !== c2 || s1.hash !== s2 || c1 === s1.hash || s1.m.cfg.ball !== second || s1.m.core.ballPhys.mass !== getBall(second).phys.mass) ok7 = false;
    det7.push(`시드 ${sd}: classic ${c1}${c1 === c2 ? '' : '≠' + c2} · ${second} ${s1.hash}${s1.hash === s2 ? '' : '≠' + s2} (${s1.score})`);
  }
  const unk = real.createMatch({ home: 'kor', away: 'fra', seed: 1, headless: true, humans: [], ball: 'no_such_ball' });
  if (unk.cfg.ball !== BALL_DEFAULT) ok7 = false;
  ctx.check('BL7', ok7 ? 'PASS' : 'FAIL', ok7 ? 1 : 0, '같은 공 = 같은 해시 · 다른 공 = 다른 경기 · 모르는 id → classic',
    `BL7 결정론 ${det7.join(' · ')} · 모르는 공 id → cfg.ball '${unk.cfg.ball}'`);
}

export async function run(opts, ctx) {
  const sim = makeSim({ ai: IdleAI, specials: ctx.sims.specials });
  const pitches = listPitches().map((p) => p.id);
  groundChecks(sim, ctx);
  rollMatch(sim, ctx, pitches);
  passSpeedChecks(sim, ctx, pitches);
  dribbleChecks(sim, ctx, pitches);
  trapChecks(sim, ctx);
  wobbleChecks(sim, ctx);
  detCheck(sim, ctx);
  ballChecks(ctx, ctx.sims);
  // 떠 있는 공의 회전 상한은 그대로 (공중에서는 spinMax)
  {
    const m = lab(sim, 'grass');
    free(m, { x: 0, y: 2, z: 0, vx: 5, vy: 5, vz: 0, wx: 0, wy: 200, wz: 0 });
    step(sim, m);
    const w = Math.hypot(m.ball.wx, m.ball.wy, m.ball.wz);
    ctx.check('회전 상한', w <= B.spinMax + 1e-6 ? 'PASS' : 'FAIL', w, `공중 ≤ ${B.spinMax} rad/s`, `떠 있는 공의 회전 상한 ${fmt(w, 1)} rad/s (≤ ${B.spinMax})`);
  }
  // 첫 구름 비율 API
  {
    const m = lab(sim, 'grass');
    const f = kickRollFraction(m, 0, 0, 16);
    ctx.check('kickRollFraction', f > 0.6 && f < 0.85 ? 'PASS' : 'FAIL', f, '잔디 16 m/s 0.6–0.85', `kickRollFraction 잔디 16 m/s = ${fmt(f, 3)} (미끄럼 ${fmt((1 - f) * 16 / (2.5 * 6), 2)}초)`);
  }
  void TR;
}
