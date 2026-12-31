#!/usr/bin/env node
// tools/animprobe.mjs — 동작 전환 측정기 (motion-audit). 그림만 읽는다: src/ 의 파일 · sim 상태를 고치지 않는다
// (각본 장면의 준비만 sim.debugScenario 와 조종 선수 바꾸기를 쓴다 — 실험실 장면과 같은 길).
//
//   node tools/animprobe.mjs [--seeds 1,2,3] [--pitches grass,moon,ice] [--secs 60] [--home kor] [--away fra] [--ph 0|1|both]
//                            [--sub 1] [--out .work/animprobe] [--json <파일>] [--quiet]
//   node tools/animprobe.mjs --scenes all|<이름,…> [--rigs glb,doll] [--sub 4] [--no-sheets]      (각본 장면 + 연속 사진 판)
//   node tools/animprobe.mjs --list                                                              (장면 이름)
//
// 무엇을 재는가 (배우마다 · 전환 쌍마다, 60 Hz 프레임 기준 단위):
//   ω  = 뼈 하나의 프레임당 회전 변화(도/프레임) — 부모 기준 지역 회전 q_n · q_{n−1}⁻¹ 의 각
//   α  = ω 벡터의 프레임 간 변화 |ω_n − ω_{n−1}| (도/프레임²) — 튐(pop)은 α 의 뾰족한 값이다. 히트스톱이 걸리고 풀리는 프레임은 뺀다
//   전환 = 애니메이터의 바탕 층 action 이 바뀐 프레임. 창 = 그 프레임부터 섞는 시간 + 2 프레임 (최소 3)
//   튐 = 창 안의 최대 α 가 POP_ALPHA 를 넘은 전환. 단절(hard cut) = 섞는 시간 0 으로 바꾼 전환
//   끊긴 섞임 = 섞는 중에 다시 바뀌어 직전 층(무게 > 0.05)을 한 프레임에 버린 전환
//   방향 튐 = 뿌리(root) · 골반의 세계 yaw 가 한 프레임에 YAW_SNAP 도 넘게 바뀜 (sim 의 회전 한도: 서서 19°/틱, 달리며 12°/틱)
//   발 미끄럼 = 땅에 딛은 발(높이 < 0.12 m × 키/1.8, 두 프레임 연속)의 수평 속도 m/s, 몸 속도 대비 비
//   걸음 배속 비 = 땅 속도 ÷ (클립 시각의 진행 속도 × 클립의 mps). 1 이 맞다. >1 이면 발이 뒤로 미끄러진다
//   기본 자세(bind) = 모든 action 무게의 합 < 0.98 (믹서가 나머지를 묶음 자세로 채운다) 또는 팔다리가 묶음 자세 4° 안
//   멈춤 = 몸이 0.5 m/s 넘게 움직이는데(히트스톱 · 연출 정지 밖) 어느 뼈도 0.02° 넘게 돌지 않은 프레임
//   다시 틂 = 같은 클립이 칸을 바꿔 처음부터 (같은 이름 → 같은 이름), 핑퐁 = A → B → A 가 15 프레임 안
//
// --sub N : 틱마다 N 프레임(alpha = k/N, dt = 1/(60N)) — slow-motion(?speed=1/N) 과 같은 보간 길.
// 끝 코드: 0 잼 · 2 준비 실패.

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const LAUNCH_ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'];

/** 판정 문턱 (바꾸면 기준선과 견줄 수 없다 — 바꾸려면 기준선을 다시 잰다) */
export const LIMITS = Object.freeze({
  POP_ALPHA: 30,        // 도/프레임² @60 Hz — 전환 창 안의 뼈 α 가 이를 넘으면 튐
  BIG_POP_ALPHA: 60,    // 크게 튐
  YAW_SNAP: 30,         // 도/프레임 @60 Hz — 1800°/s
  PLANT_H: 0.12,        // m × 키/1.8
  FROZEN_OMEGA: 0.02,   // 도/프레임
  FROZEN_SPEED: 0.5,    // m/s
  PINGPONG_FRAMES: 15,  // @60 Hz
  RATE_OK: [0.85, 1.18],
});

const HELP = `쓰는 법:
  node tools/animprobe.mjs [--seeds 1,2,3] [--pitches grass,moon,ice] [--secs 60] [--home kor] [--away fra] [--ph 0|1|both] [--sub 1]
  node tools/animprobe.mjs --scenes all|<이름,…> [--rigs glb,doll] [--sub 4] [--no-sheets]
  node tools/animprobe.mjs --list
공통: [--out .work/animprobe] [--json <파일>] [--quality mid] [--quiet] [--port 0]
경기: [--motion on|off] (off = motion.js 층 없이 예전 Animator) [--mquality low|mid]`;

// ───────────────────────── 인자 ─────────────────────────

function parseArgs(argv) {
  const o = {
    seeds: [1, 2, 3], pitches: ['grass', 'moon', 'ice'], secs: 60, home: 'kor', away: 'fra', ph: '0', sub: null,
    out: '.work/animprobe', json: null, quiet: false, port: 0, scenes: null, rigs: ['glb', 'doll'], sheets: true,
    quality: 'mid', list: false, help: false, extraPh1: true, motion: 'on', mquality: 'low',
  };
  const need = (i) => { if (i + 1 >= argv.length) throw new Error(argv[i] + ' 에 값이 없음'); return argv[i + 1]; };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    switch (a) {
      case '--seeds': o.seeds = need(i).split(',').map(Number).filter(Number.isFinite); i++; break;
      case '--pitches': o.pitches = need(i).split(',').filter(Boolean); i++; break;
      case '--secs': o.secs = Number(need(i)); i++; break;
      case '--home': o.home = need(i); i++; break;
      case '--away': o.away = need(i); i++; break;
      case '--ph': o.ph = need(i); o.extraPh1 = false; i++; break;
      case '--sub': o.sub = Math.max(1, Math.round(Number(need(i)))); i++; break;
      case '--out': o.out = need(i); i++; break;
      case '--json': o.json = need(i); i++; break;
      case '--quality': o.quality = need(i); i++; break;
      case '--port': o.port = Number(need(i)); i++; break;
      case '--scenes': o.scenes = need(i); i++; break;
      case '--rigs': o.rigs = need(i).split(',').filter(Boolean); i++; break;
      case '--no-sheets': o.sheets = false; break;
      case '--motion': o.motion = need(i); i++; break;        // off = motion.js 층을 떼고 예전 Animator 로 (같은 날 같은 sim 의 전후 비교)
      case '--mquality': o.mquality = need(i); i++; break;    // 경기 측정의 그림 품질 (low 기본 · mid 면 발 IK 켜짐)
      case '--quiet': o.quiet = true; break;
      case '--list': o.list = true; break;
      case '-h': case '--help': o.help = true; break;
      default: throw new Error('모르는 인자: ' + a);
    }
  }
  return o;
}

// ───────────────────────── 페이지 쪽 (그대로 직렬화해 심는다 — 바깥 변수를 쓰지 않는다) ─────────────────────────

function pageProbe() {
  const DEG = 180 / Math.PI;
  const KEYS = ['hips', 'spine', 'spine2', 'neck', 'head', 'armL', 'forearmL', 'armR', 'forearmR', 'uplegL', 'legL', 'footL', 'uplegR', 'legR', 'footR'];
  const GROUP = { hips: 'hips', spine: 'torso', spine2: 'torso', neck: 'torso', head: 'torso', armL: 'arms', forearmL: 'arms', armR: 'arms', forearmR: 'arms', uplegL: 'legs', legL: 'legs', footL: 'legs', uplegR: 'legs', legR: 'legs', footR: 'legs' };
  const BIND_KEYS = ['spine', 'armL', 'forearmL', 'armR', 'forearmR', 'uplegL', 'legL', 'uplegR', 'legR'];
  const K = KEYS.length;
  const HB = 360;         // 0.5° 칸 히스토그램 (0–180)
  const AP = { L: null };
  window.__AP = AP;

  const wrap = (a) => a - 2 * Math.PI * Math.floor((a + Math.PI) / (2 * Math.PI));
  const hist = (n) => new Float64Array(n);
  const hadd = (h, v, binW) => { const i = Math.min(h.length - 1, Math.max(0, Math.floor(v / binW))); h[i] += 1; };
  // a · b⁻¹ (배열 [x, y, z, w])
  function qdiv(a, b, o) {
    const x1 = a[0], y1 = a[1], z1 = a[2], w1 = a[3], x2 = -b[0], y2 = -b[1], z2 = -b[2], w2 = b[3];
    o[0] = w1 * x2 + x1 * w2 + y1 * z2 - z1 * y2;
    o[1] = w1 * y2 - x1 * z2 + y1 * w2 + z1 * x2;
    o[2] = w1 * z2 + x1 * y2 - y1 * x2 + z1 * w2;
    o[3] = w1 * w2 - x1 * x2 - y1 * y2 - z1 * z2;
    if (o[3] < 0) { o[0] = -o[0]; o[1] = -o[1]; o[2] = -o[2]; o[3] = -o[3]; }
    return o;
  }
  /** 회전 벡터(도) → out, 각을 돌려준다 */
  function rotvec(q, out, oi) {
    const s = Math.hypot(q[0], q[1], q[2]);
    const ang = 2 * Math.atan2(s, q[3]) * DEG;
    if (s < 1e-12) { out[oi] = 0; out[oi + 1] = 0; out[oi + 2] = 0; return 0; }
    const k = ang / s;
    out[oi] = q[0] * k; out[oi + 1] = q[1] * k; out[oi + 2] = q[2] * k;
    return ang;
  }
  const twistY = (q) => wrap(2 * Math.atan2(q[1], q[3])) * DEG;

  // ── 설정 ──
  AP.setup = async function setup(opts) {
    const hk = window.__hk;
    const ctx = hk.ctx;
    if (ctx.loop) ctx.loop.stop();
    const sim = await import('/src/sim/index.js');
    let input = null;
    try { input = await import('/src/sim/input.js'); } catch { input = null; }
    AP.hk = hk; AP.ctx = ctx; if (ctx.chars) ctx.chars.all = true; AP.sim = sim; AP.inputMod = input;
    AP.frameOrder = [ctx.stage, ctx.chars, ctx.fx, ctx.camera, ctx.ui && ctx.ui.hud, ctx.audio].filter(Boolean);
    AP.eventOrder = [ctx.camera, ctx.stage, ctx.chars, ctx.fx, ctx.ui && ctx.ui.hud, ctx.audio].filter(Boolean);
    AP.sub = Math.max(1, opts.sub || 1);
    AP.L = opts.limits;
    AP.f = { now: 0, rawDt: 0, dt: 0, worldDt: 0, alpha: 1, steps: 1, paused: false };
    AP.neutral = sim.neutralInput();
    AP.cmd = { ...AP.neutral };
    AP.frame = 0;
    AP.tq = null; AP.tq2 = null; AP.tv = null;
    const T = window.__hkThree || null;
    AP.three = T;
    AP.resetStats();
    AP.capture = null;
    return { tick: hk.match.tick, phase: hk.match.phase, actors: ctx.chars.actors.map((a) => ({ id: a.id, hero: a.heroId, rig: a.placeholder ? 'doll' : 'glb', h: a.height })) };
  };

  AP.resetStats = function resetStats() {
    AP.S = [];               // 배우마다의 상태
    AP.events = [];          // 전환
    AP.snaps = [];           // 방향 튐
    AP.agg = {
      frames: 0, ticks: 0,
      steady: {},            // clip → { n, om: hist, al: hist, alG: {group: hist} }
      steadyAll: { om: hist(HB), al: hist(HB) },
      allAl: hist(HB),       // 모든 프레임(전환 창 + 안정 구간)의 최대 α
      yawRoot: hist(HB), yawPelvis: hist(HB), yawSim: hist(HB), yawJerk: hist(HB),
      foot: {},              // clip → { n, slide, body, h: hist(200) }   (0.05 m/s 칸)
      rate: {},              // clip → { n, sumLog, h: hist(80), mps, spd }  (log2 칸 0.05, −2…2)
      bind: { mix: 0, minW: 1, pose: 0, byClip: {} },
      frozen: { n: 0, byClip: {}, runs: 0 },
      proc: {},
      pingpong: {},
      clipFrames: {},
      perActor: {},
      seam: {},              // clip → { n, max, sum, bone }  순환 클립이 감기는 프레임의 α
      spikes: [],            // 안정 구간(섞지 않는 중)에서 α > POP_ALPHA 인 프레임
      stateFrames: {},       // 상태별 프레임 (배우 수만큼)
    };
  };

  function actorState(a) {
    let S = AP.S[a.id];
    if (S && S.actor === a) return S;
    S = AP.S[a.id] = {
      actor: a, id: a.id, hero: a.heroId, rig: a.placeholder ? 'doll' : 'glb', has: false,
      q: new Float64Array(4 * K), om: new Float64Array(3 * K), omOk: false, cur: new Float64Array(4), dq: new Float64Array(4), v: new Float64Array(3 * K),
      hipsW: new Float64Array(4), rootYaw: 0, simYaw: 0, dRoot: 0, foot: [[0, 0, 0], [0, 0, 0]], planted: [false, false], root: [0, 0],
      action: null, name: null, w: 1, state: null, sub: null, tau: 0, ts: 1, win: null, lastSw: null, frozenRun: 0,
      bones: KEYS.map((k) => (a.rig && a.rig.bones[k]) || (k === 'spine2' && a.rig && a.rig.bones.spine1) || null),
    };
    AP.agg.perActor[a.id] = AP.agg.perActor[a.id] || { hero: a.heroId, rig: S.rig, frames: 0, switches: 0, pops: 0, bigPops: 0, hard: 0, dropped: 0, snaps: 0, maxAlpha: 0, maxAlphaAt: '' };
    return S;
  }

  function steadyOf(clip) {
    let s = AP.agg.steady[clip];
    if (!s) s = AP.agg.steady[clip] = { n: 0, om: hist(HB), al: hist(HB), alG: { hips: hist(HB), torso: hist(HB), arms: hist(HB), legs: hist(HB) } };
    return s;
  }

  // ── 한 틱 · 한 프레임 ──
  AP.tickOnce = function tickOnce() {
    const m = AP.hk.match;
    const humans = (m.cfg && m.cfg.humans) || [];
    const cmd = AP.cmd;
    AP.sim.step(m, humans.map(() => cmd));
    const evs = m.events;
    for (let i = 0; i < evs.length; i++) for (const mod of AP.eventOrder) { try { mod.onEvent(evs[i], m); } catch (e) { /* 그림 모듈의 오류는 측정과 무관 */ } }
    AP.agg.ticks += 1;
    return evs;
  };

  AP.frameOnce = function frameOnce(alpha, dt, render) {
    const m = AP.hk.match;
    const f = AP.f;
    f.now = performance.now(); f.rawDt = dt; f.dt = dt; f.worldDt = dt * ((m.time && m.time.vis) ?? 1); f.alpha = alpha; f.steps = 1; f.paused = false;
    for (const mod of AP.frameOrder) mod.sync(m, alpha, f);
    for (const mod of AP.frameOrder) mod.update(dt, f);
    if (render) { AP.camFix(dt); AP.hk.stage.render(f); }
  };

  // ── 재기 ──
  AP.measure = function measure(dt, focusId) {
    const hk = AP.hk, m = hk.match, chars = AP.ctx.chars, L = AP.L;
    const sub = AP.sub, s60 = sub, s60sq = sub * sub;   // 프레임당 값을 60 Hz 단위로
    const fr = ++AP.frame;
    AP.agg.frames += 1;
    const tmpV = AP._tv || (AP._tv = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } });
    for (const a of chars.actors) {
      if (!a || !a.rig) continue;
      if (focusId != null && focusId >= 0 && a.id !== focusId && !AP.allActors) continue;
      const S = actorState(a);
      const p = m.players[a.id];
      const anim = a.animator, cur = anim.cur;
      const PA = AP.agg.perActor[a.id];
      PA.frames += 1;
      const ts = p.ts ?? 1;
      const tsEdge = (S.ts === 0) !== (ts === 0);
      const curName = cur.name || '-';
      // 새 동작 층(motion.js)은 바탕 층의 섞임 진행을 layerW 로 알린다 (1 = 관성 섞기 끝). 옛 애니메이터는 action 무게
      const w = anim.layerW != null ? anim.layerW : cur.action ? cur.action.getEffectiveWeight() : 0;
      AP.agg.clipFrames[curName] = (AP.agg.clipFrames[curName] || 0) + 1;
      AP.agg.stateFrames[p.state] = (AP.agg.stateFrames[p.state] || 0) + 1;
      if (curName.startsWith('proc:')) AP.agg.proc[curName] = (AP.agg.proc[curName] || 0) + 1;

      // 뼈
      let maxOm = 0, maxAl = 0, maxAlBone = -1, alValid = S.has && S.omOk && !tsEdge && !p.tp;
      const gAl = { hips: 0, torso: 0, arms: 0, legs: 0 };
      for (let k = 0; k < K; k++) {
        const b = S.bones[k];
        if (!b) continue;
        const q = b.bone.quaternion;
        const c = S.cur; c[0] = q.x; c[1] = q.y; c[2] = q.z; c[3] = q.w;
        if (S.has) {
          const pq = S.q.subarray(4 * k, 4 * k + 4);
          qdiv(c, pq, S.dq);
          const om = rotvec(S.dq, S.v, 3 * k) * s60;
          if (om > maxOm) maxOm = om;
          if (alValid) {
            const ax = S.v[3 * k] * s60 - S.om[3 * k], ay = S.v[3 * k + 1] * s60 - S.om[3 * k + 1], az = S.v[3 * k + 2] * s60 - S.om[3 * k + 2];
            const al = Math.hypot(ax, ay, az) * s60;   // (도/프레임@60)/프레임@60 → × sub 한 번 더
            if (al > maxAl) { maxAl = al; maxAlBone = k; }
            const g = GROUP[KEYS[k]];
            if (al > gAl[g]) gAl[g] = al;
          }
          S.om[3 * k] = S.v[3 * k] * s60; S.om[3 * k + 1] = S.v[3 * k + 1] * s60; S.om[3 * k + 2] = S.v[3 * k + 2] * s60;
        }
        S.q[4 * k] = c[0]; S.q[4 * k + 1] = c[1]; S.q[4 * k + 2] = c[2]; S.q[4 * k + 3] = c[3];
      }
      const hadPrevFrame = S.has;
      S.omOk = S.has;
      if (alValid) hadd(AP.agg.allAl, maxAl, 0.5);   // 모든 프레임의 α (전환을 어떻게 세든 같은 잣대)

      // 뿌리 · 골반 yaw
      const e = a.root.matrixWorld.elements;
      const rootYaw = Math.atan2(e[8], e[10]);
      const hb = a.rig.bones.hips.bone;
      const hw = AP._hq || (AP._hq = hb.quaternion.clone());
      hb.getWorldQuaternion(hw);
      const hwc = S.cur; hwc[0] = hw.x; hwc[1] = hw.y; hwc[2] = hw.z; hwc[3] = hw.w;
      let dRoot = 0, dPel = 0, dSim = 0;
      if (hadPrevFrame && !p.tp) {
        dRoot = wrap(rootYaw - S.rootYaw) * DEG * s60;
        qdiv(hwc, S.hipsW, S.dq);
        dPel = twistY(S.dq) * s60;
        dSim = wrap(p.yaw - S.simYaw) * DEG * s60;
        hadd(AP.agg.yawRoot, Math.abs(dRoot), 0.5);
        hadd(AP.agg.yawPelvis, Math.abs(dPel), 0.5);
        hadd(AP.agg.yawSim, Math.abs(dSim), 0.5);
        hadd(AP.agg.yawJerk, Math.abs(dRoot - S.dRoot) * s60, 0.5);
        const big = Math.max(Math.abs(dRoot), Math.abs(dPel));
        if (big > L.YAW_SNAP) {
          PA.snaps += 1;
          if (AP.snaps.length < 4000) AP.snaps.push({ a: a.id, rig: S.rig, f: fr, tick: m.tick, root: +dRoot.toFixed(1), pelvis: +dPel.toFixed(1), sim: +dSim.toFixed(1), state: p.state, sub: p.sub, clip: curName, prevClip: S.name, prevState: S.state, w: +w.toFixed(2) });
        }
      }
      S.dRoot = dRoot;
      S.rootYaw = rootYaw; S.simYaw = p.yaw;
      S.hipsW[0] = hwc[0]; S.hipsW[1] = hwc[1]; S.hipsW[2] = hwc[2]; S.hipsW[3] = hwc[3];

      // 몸 속도
      const rx = a.root.position.x, rz = a.root.position.z;
      const bodySpd = hadPrevFrame && dt > 0 ? Math.hypot(rx - S.root[0], rz - S.root[1]) / dt : 0;
      S.root[0] = rx; S.root[1] = rz;

      // 전환
      const switched = hadPrevFrame && cur.action !== S.action && S.action;
      if (switched) {
        if (S.win) closeWin(S);
        PA.switches += 1;
        const fade = anim.fadeLen;
        const ev = {
          a: a.id, rig: S.rig, hero: S.hero, f: fr, tick: m.tick,
          from: S.name, to: curName, fs: S.state, fsub: S.sub, tsn: p.state, tsub: p.sub,
          fade: +fade.toFixed(3), mode: cur.spec.mode, cat: cur.spec.cat, tauIn: +(cur.tau || 0).toFixed(3),
          restart: S.name === curName, dropped: S.w < 0.95 ? +(1 - S.w).toFixed(2) : 0, hard: fade <= 0,
          maxAl: 0, maxOm: 0, bone: '', g: { hips: 0, torso: 0, arms: 0, legs: 0 }, yawRoot: 0, yawPel: 0, n: 0, chained: false, hs: ts === 0,
          spd: +(p.speed || 0).toFixed(2), pspd: +(S.spd || 0).toFixed(2), spr: !!p.sprinting, pspr: !!S.spr, ball: !!p.hasBall, gk: !!p.isGK, cut: p.cutback || 0,
        };
        S.win = { ev, left: Math.max(3, Math.ceil(fade * 60 * sub) + 2) };
        AP.events.push(ev);
        if (ev.hard) PA.hard += 1;
        if (ev.dropped > 0.05) PA.dropped += 1;
        const ls = S.lastSw;
        if (ls && ls.from === curName && ls.to === S.name && fr - ls.f <= L.PINGPONG_FRAMES * sub) {
          const key = S.name + '⇄' + curName;
          AP.agg.pingpong[key] = (AP.agg.pingpong[key] || 0) + 1;
          ev.pingpong = true;
        }
        S.lastSw = { f: fr, from: S.name, to: curName };
      }
      if (S.win) {
        const ev = S.win.ev;
        ev.n += 1;
        if (maxOm > ev.maxOm) ev.maxOm = +maxOm.toFixed(1);
        if (maxAl > ev.maxAl) { ev.maxAl = +maxAl.toFixed(1); ev.bone = maxAlBone >= 0 ? KEYS[maxAlBone] : ''; }
        for (const g in gAl) if (gAl[g] > ev.g[g]) ev.g[g] = +gAl[g].toFixed(1);
        if (Math.abs(dRoot) > Math.abs(ev.yawRoot)) ev.yawRoot = +dRoot.toFixed(1);
        if (Math.abs(dPel) > Math.abs(ev.yawPel)) ev.yawPel = +dPel.toFixed(1);
        if (--S.win.left <= 0) closeWin(S);
      } else if (hadPrevFrame && !anim.prev.action && w >= 0.999 && alValid && ts > 0) {
        const st = steadyOf(curName);
        st.n += 1;
        hadd(st.om, maxOm, 0.5); hadd(st.al, maxAl, 0.5);
        for (const g in gAl) hadd(st.alG[g], gAl[g], 0.5);
        hadd(AP.agg.steadyAll.om, maxOm, 0.5); hadd(AP.agg.steadyAll.al, maxAl, 0.5);
        // 순환 클립의 이음매 (τ 가 끝에서 처음으로 감김) · 클립 안의 뾰족한 값
        const meta = cur.action === S.action ? anim.src.meta(curName) : null;
        const wrapped = meta && meta.loop && (cur.tau || 0) < S.tau - (meta.dur || 1) / 2;
        if (wrapped) {
          const se = AP.agg.seam[curName] || (AP.agg.seam[curName] = { n: 0, max: 0, sum: 0, bone: '' });
          se.n += 1; se.sum += maxAl; if (maxAl > se.max) { se.max = +maxAl.toFixed(1); se.bone = KEYS[maxAlBone] || ''; }
        }
        if (maxAl > L.POP_ALPHA && AP.agg.spikes.length < 400) AP.agg.spikes.push({ a: a.id, rig: S.rig, tick: m.tick, clip: curName, mode: cur.spec.mode, tau: +(cur.tau || 0).toFixed(3), prevTau: +S.tau.toFixed(3), al: +maxAl.toFixed(1), bone: KEYS[maxAlBone] || '', state: p.state, sub: p.sub, wrapped: !!wrapped });
      }
      if (maxAl > PA.maxAlpha && alValid) { PA.maxAlpha = +maxAl.toFixed(1); PA.maxAlphaAt = (S.win ? 'tr ' : 'st ') + curName + ' @' + m.tick; }

      // 발 미끄럼 (보통 속도에서만)
      const plantH = L.PLANT_H * a.height / 1.8;
      const FV = AP._fv2 || (AP._fv2 = [a.root.position.clone(), a.root.position.clone()]);
      chars.getAnchor(a.id, 'footL', FV[0]); chars.getAnchor(a.id, 'footR', FV[1]);
      for (let fi = 0; fi < 2; fi++) {
        const v = FV[fi];
        const F = S.foot[fi];
        const planted = v.y < plantH && p.y < 0.03 && p.grounded !== false;
        if (hadPrevFrame && planted && S.planted[fi] && dt > 0 && ts >= 0.99 && !p.tp) {
          const vy = Math.abs(v.y - F[1]) / dt;
          if (vy < 0.6) {
            const slide = Math.hypot(v.x - F[0], v.z - F[2]) / dt;
            const key = w >= 0.999 && !anim.prev.action ? curName : '(섞는 중)';
            let fo = AP.agg.foot[key];
            if (!fo) fo = AP.agg.foot[key] = { n: 0, slide: 0, body: 0, h: hist(200) };
            fo.n += 1; fo.slide += slide; fo.body += bodySpd; hadd(fo.h, slide, 0.05);
            // 상태 기준 (섞임 포함 — 섞는 방식이 달라도 같은 잣대): 걸음(move) · 서기(idle)
            const sk = p.state === 'move' ? '@move' : p.state === 'idle' ? '@idle' : null;
            if (sk) {
              let so = AP.agg.foot[sk];
              if (!so) so = AP.agg.foot[sk] = { n: 0, slide: 0, body: 0, h: hist(200) };
              so.n += 1; so.slide += slide; so.body += bodySpd; hadd(so.h, slide, 0.05);
              // 디딤발만 (두 발 중 낮은 발): 낮게 지나가는 흔드는 발을 빼고 본 미끄럼
              if (v.y <= FV[1 - fi].y + 0.005) {
                const sk2 = sk + '·디딤';
                let s2 = AP.agg.foot[sk2];
                if (!s2) s2 = AP.agg.foot[sk2] = { n: 0, slide: 0, body: 0, h: hist(200) };
                s2.n += 1; s2.slide += slide; s2.body += bodySpd; hadd(s2.h, slide, 0.05);
              }
            }
          }
        }
        F[0] = v.x; F[1] = v.y; F[2] = v.z; S.planted[fi] = planted;
      }

      // 걸음 배속
      // 걸음 섞임(motion.js)은 으뜸 클립의 무게가 0.9 이상인 프레임만 (섞인 프레임의 클립 배속은 섞인 보폭을 따른다 — 발 미끄럼이 직접 잣대)
      const domOk = anim.locoDomW == null || anim.locoDomW >= 0.9;
      if (domOk && hadPrevFrame && cur.action === S.action && w >= 0.999 && !anim.prev.action && ts >= 0.99 && dt > 0 && (cur.spec.mode === 'stride' || cur.spec.mode === 'loop')) {
        const meta = anim.src.meta(curName);
        if (meta && meta.mps > 0.2 && meta.loop) {
          const D = meta.dur || 1;
          let d = (cur.tau || 0) - S.tau;
          if (d < -D / 2) d += D; else if (d > D / 2) d -= D;
          const clipRate = d / dt;
          const implied = clipRate * meta.mps;
          if (implied > 0.3 && bodySpd > 0.3) {
            const r = bodySpd / implied;
            let ra = AP.agg.rate[curName];
            if (!ra) ra = AP.agg.rate[curName] = { n: 0, sumLog: 0, h: hist(80), mps: meta.mps, spd: 0, cyc: meta.mps * D };
            ra.n += 1; ra.sumLog += Math.log2(r); ra.spd += bodySpd;
            hadd(ra.h, Math.log2(r) + 2, 0.05);
          }
        }
      }

      // 기본 자세 · 멈춤
      let sumW = 0;
      for (const act of anim.mixer._actions) sumW += act.getEffectiveWeight();
      if (sumW < 0.98) {
        AP.agg.bind.mix += 1; if (sumW < AP.agg.bind.minW) AP.agg.bind.minW = +sumW.toFixed(3);
        AP.agg.bind.byClip[curName] = (AP.agg.bind.byClip[curName] || 0) + 1;
      }
      let nearBind = true;
      for (const k of BIND_KEYS) {
        const b = a.rig.bones[k];
        if (!b || !b.Lrest) { nearBind = false; break; }
        const q = b.bone.quaternion, r = b.Lrest;
        const dot = Math.abs(q.x * r.x + q.y * r.y + q.z * r.z + q.w * r.w);
        if (2 * Math.acos(Math.min(1, dot)) * DEG > 4) { nearBind = false; break; }
      }
      if (nearBind) AP.agg.bind.pose += 1;
      if (hadPrevFrame && maxOm < L.FROZEN_OMEGA && bodySpd > L.FROZEN_SPEED && ts > 0 && !m.cine) {
        AP.agg.frozen.n += 1;
        const key = p.state + '/' + curName;
        AP.agg.frozen.byClip[key] = (AP.agg.frozen.byClip[key] || 0) + 1;
        S.frozenRun += 1;
        if (S.frozenRun === 6) AP.agg.frozen.runs += 1;
      } else S.frozenRun = 0;

      S.action = cur.action; S.name = curName; S.w = w; S.state = p.state; S.sub = p.sub; S.tau = cur.tau || 0; S.ts = ts; S.spd = p.speed || 0; S.spr = !!p.sprinting;
      S.has = true;
    }
  };

  function closeWin(S) {
    const ev = S.win.ev;
    const L = AP.L;
    const PA = AP.agg.perActor[S.id];
    if (ev.maxAl > L.POP_ALPHA) PA.pops += 1;
    if (ev.maxAl > L.BIG_POP_ALPHA) PA.bigPops += 1;
    if (S.win.left > 0) ev.chained = true;
    S.win = null;
  }

  // ── AI 경기 한 토막 ──
  AP.run = function run(nTicks) {
    const sub = AP.sub, dt = 1 / (60 * sub);
    const m = AP.hk.match;
    for (let i = 0; i < nTicks; i++) {
      if (m.phase === 'ended') return { ended: true, tick: m.tick };
      AP.tickOnce();
      for (let k = 1; k <= sub; k++) { AP.frameOnce(k / sub, dt, false); AP.measure(dt, null); }
    }
    return { ended: false, tick: m.tick };
  };

  AP.result = function result() {
    // 열린 창을 닫는다
    for (const S of AP.S) if (S && S.win) closeWin(S);
    const a = AP.agg;
    const out = { ...a, events: AP.events, snaps: AP.snaps };
    const H = (h) => Array.from(h);
    out.steadyAll = { om: H(a.steadyAll.om), al: H(a.steadyAll.al) };
    out.allAl = H(a.allAl);
    out.yawRoot = H(a.yawRoot); out.yawPelvis = H(a.yawPelvis); out.yawSim = H(a.yawSim); out.yawJerk = H(a.yawJerk);
    out.steady = {};
    for (const [k, s] of Object.entries(a.steady)) out.steady[k] = { n: s.n, om: H(s.om), al: H(s.al), alG: Object.fromEntries(Object.entries(s.alG).map(([g, h]) => [g, H(h)])) };
    out.foot = {};
    for (const [k, s] of Object.entries(a.foot)) out.foot[k] = { n: s.n, slide: s.slide, body: s.body, h: H(s.h) };
    out.rate = {};
    for (const [k, s] of Object.entries(a.rate)) out.rate[k] = { n: s.n, sumLog: s.sumLog, h: H(s.h), mps: s.mps, spd: s.spd, cyc: s.cyc };
    return out;
  };

  // ───────── 각본 장면 ─────────

  AP.place = function place(id, x, z, yaw) { AP.sim.debugScenario(AP.hk.match, { type: 'place', player: id, x, z, yaw }); };
  AP.scn = function scn(sc) { return AP.sim.debugScenario(AP.hk.match, sc); };
  AP.ctrl = function ctrl(id) {
    const m = AP.hk.match;
    const p = m.players[id];
    if (!AP.inputMod || !AP.inputMod.switchControl) return false;
    return AP.inputMod.switchControl(m, p.team, id, false, 'probe');
  };
  AP.resyncAll = function resyncAll() { for (const mod of AP.frameOrder) mod.resync(AP.hk.match); };
  AP.setCmd = function setCmd(c) { const o = AP.cmd; Object.assign(o, AP.neutral); if (c) Object.assign(o, c); };

  /** 카메라: 배우 옆에서 (세계에 고정한 방위 az, 거리 d, 높이 h) */
  AP.camFix = function camFix(dt) {
    const c = AP.capture;
    if (!c) return;
    const cam = AP.hk.stage.camera;
    const a = AP.ctx.chars.actors[c.target];
    if (!a) return;
    const rp = a.root.position;
    if (!c.focus) c.focus = { x: rp.x, z: rp.z };
    const k = c.follow >= 1 ? 1 : 1 - Math.exp(-(dt || 0) / Math.max(1e-3, c.follow));
    c.focus.x += (rp.x - c.focus.x) * k; c.focus.z += (rp.z - c.focus.z) * k;
    const fx = c.focus.x, fz = c.focus.z;
    cam.position.set(fx + Math.sin(c.az) * c.d, c.h, fz + Math.cos(c.az) * c.d);
    cam.up.set(0, 1, 0);
    cam.lookAt(fx, c.look, fz);
    if (cam.fov !== c.fov) { cam.fov = c.fov; }
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld(true);
  };

  AP.grab = function grab(label) {
    const c = AP.capture;
    const src = document.getElementById('hk-canvas') || AP.hk.stage.renderer.domElement;
    const T = c.thumb;
    const cv = AP._thumbCv || (AP._thumbCv = document.createElement('canvas'));
    cv.width = T; cv.height = T;
    const g = cv.getContext('2d');
    const s = Math.min(src.width, src.height);
    g.drawImage(src, (src.width - s) / 2, (src.height - s) / 2, s, s, 0, 0, T, T);
    c.frames.push({ url: cv.toDataURL('image/jpeg', 0.82), ...label });
  };

  const SCENES = {};
  AP.SCENES = SCENES;
  const dir0 = (m) => (m.teams[0].dir || 1);
  const yawTo = (dx, dz) => Math.atan2(dx, dz);
  const far = (m, me, list) => {
    // 상대 · 같은 편을 멀리 둔다 (각본 선수 둘레를 비운다)
    const P = m.players;
    for (const q of P) {
      if (q.id === me || (list && list.includes(q.id)) || q.isGK) continue;
      const sx = q.team === m.players[me].team ? -1 : 1;
      AP.place(q.id, sx * dir0(m) * 18, (q.id % 5 - 2) * 5.5);
    }
  };

  // 장면 = { team, target, ticks, cam: {az, d, h, fov}, setup(m, T), input(k, m, T) → cmd | null }
  SCENES.run_stop = {
    desc: '서기 → 달리기 → 서기 → 전력 질주 → 서기 (공 없음)', ticks: 300, cam: { az: 0, d: 6, h: 1.8 },
    setup(m, T) { AP.scn({ type: 'give', player: m.players.find((q) => q.team === 1 && q.isGK).id }); far(m, T); AP.place(T, -10 * dir0(m), 6, Math.PI / 2); },
    input(k) { if (k < 20) return null; if (k < 100) return { mx: 1 }; if (k < 160) return null; if (k < 220) return { mx: 1, sprint: true }; return null; },
  };
  SCENES.turns = {
    desc: '달리다 90° · 180° 꺾기, 서서 반대로 (공 없음)', ticks: 260, cam: { az: Math.PI / 4, d: 7, h: 3.2 },
    setup(m, T) { AP.scn({ type: 'give', player: m.players.find((q) => q.team === 1 && q.isGK).id }); far(m, T); AP.place(T, -8 * dir0(m), 4, Math.PI / 2); },
    input(k) { if (k < 10) return null; if (k < 70) return { mx: 1 }; if (k < 120) return { mz: -1 }; if (k < 175) return { mz: 1 }; if (k < 205) return null; if (k < 225) return { mx: -1 }; return null; },
  };
  SCENES.turns_ball = {
    desc: '드리블하며 90° · 180° 꺾기, 스프린트 급정지 턴', ticks: 300, cam: { az: Math.PI / 4, d: 7, h: 3.2 },
    setup(m, T) { far(m, T); AP.place(T, -8 * dir0(m), 4, Math.PI / 2); AP.scn({ type: 'give', player: T }); },
    input(k) { if (k < 10) return null; if (k < 70) return { mx: 1 }; if (k < 120) return { mz: -1 }; if (k < 175) return { mz: 1 }; if (k < 215) return { mx: 1, sprint: true }; if (k < 250) return { mx: -1, sprint: true }; return null; },
  };
  SCENES.dribble_shot = {
    desc: '드리블 → 슛 (12틱 충전)', ticks: 170, cam: { az: 0, d: 6, h: 1.8 },
    setup(m, T) { far(m, T); AP.place(T, 6 * dir0(m), 3, dir0(m) > 0 ? Math.PI / 2 : -Math.PI / 2); AP.scn({ type: 'give', player: T }); },
    input(k, m) { const d = dir0(m); if (k < 50) return { mx: d }; if (k < 62) return { mx: d, b: true }; return k < 100 ? { mx: d * 0.0001 } : null; },
  };
  SCENES.pass = {
    desc: '드리블 → 땅볼 패스 → 다시 달리기', ticks: 150, cam: { az: 0, d: 6, h: 1.8 },
    setup(m, T) { far(m, T, [3]); AP.place(3, 4 * dir0(m), -6); AP.place(T, -6 * dir0(m), 3, dir0(m) > 0 ? Math.PI / 2 : -Math.PI / 2); AP.scn({ type: 'give', player: T }); },
    input(k, m) { const d = dir0(m); if (k < 40) return { mx: d }; if (k < 44) return { mx: d, mz: -0.8, a: true }; if (k < 60) return null; if (k < 110) return { mx: d }; return null; },
  };
  SCENES.trap = {
    desc: '굴러오는 공 받기 · 뜬 공 가슴 받기 → 달려 나가기', ticks: 200, cam: { az: 0.5, d: 6, h: 2 },
    setup(m, T) {
      far(m, T); AP.place(T, -6, 4, Math.PI / 2);
      AP.scn({ type: 'ball', x: 4, y: 0.11, z: 4, vx: -11, vy: 0, vz: 0 });
    },
    input(k, m) {
      if (k === 100) { AP.scn({ type: 'ball', x: 3, y: 1.6, z: 4.3, vx: -12, vy: 6.2, vz: 0 }); AP.place(AP.capture.target, -6, 4, Math.PI / 2); }
      if (k > 150 && k < 190) return { mx: 1 };
      return null;
    },
  };
  SCENES.slide = {
    desc: '슬라이딩 태클 → 일어나기 (상대 공 가진 선수에게)', ticks: 150, cam: { az: 0.9, d: 7, h: 2.6 },
    setup(m, T) {
      const O = m.players.find((q) => q.team === 1 && !q.isGK && q.role !== 'GK' && q.id !== 5).id;
      far(m, T, [O]); AP.place(O, 0, 0, -Math.PI / 2); AP.scn({ type: 'give', player: O }); AP.place(T, -3.5, 3, Math.PI);
      AP.capture.other = O;
    },
    input(k, m, T) {
      const me = m.players[T], o = m.players[AP.capture.other];
      const dx = o.x - me.x, dz = o.z - me.z, L = Math.hypot(dx, dz) || 1;
      if (k < 6) return { mx: dx / L, mz: dz / L };
      if (k < 10) return { mx: dx / L, mz: dz / L, b: true };
      return null;
    },
  };
  SCENES.combo = {
    desc: '3연타 (A ×3) — 맞는 상대 앞', ticks: 120, cam: { az: 1.2, d: 5.5, h: 1.9 },
    setup(m, T) {
      const O = m.players.find((q) => q.team === 1 && !q.isGK && q.id !== 5).id;
      far(m, T, [O]); AP.scn({ type: 'give', player: m.players.find((q) => q.team === 1 && q.isGK).id });
      AP.place(T, -2, 3, Math.PI / 2); AP.place(O, -0.9, 3, -Math.PI / 2); AP.capture.other = O;
    },
    input(k) { if (k >= 6 && k < 8) return { a: true }; if (k >= 18 && k < 20) return { a: true }; if (k >= 31 && k < 33) return { a: true }; return null; },
  };
  SCENES.knock = {
    desc: '돌려차기에 맞아 뜸 → 쓰러짐 → 일어남 → 서기', ticks: 260, cam: { az: 1.0, d: 6.5, h: 2.2 },
    setup(m, T) {
      const O = m.players.find((q) => q.team === 1 && !q.isGK && q.id !== 5).id;
      far(m, T, [O]); AP.scn({ type: 'give', player: m.players.find((q) => q.team === 1 && q.isGK).id });
      AP.place(T, -2, 3, Math.PI / 2); AP.place(O, -0.9, 3, -Math.PI / 2);
      AP.scn({ type: 'hit', attacker: O, victim: T, kind: 'roundhouse' });
      AP.capture.other = O;
    },
    input() { return null; },
  };
  // 공중 공: 선수 앞(뒤)에서 떨어지는 공 — 높이가 문턱 아래로 오는 틱에 B 를 3틱
  const aerialScene = (desc, back, ballDx, y0, vx, yPress) => ({
    desc, ticks: 120, cam: { az: 0.35, d: 6, h: 2 },
    setup(m, T) {
      far(m, T); const d = dir0(m);
      const x = back ? 10 * d : -4 * d;
      AP.place(T, x, 3, (back ? -d : d) > 0 ? Math.PI / 2 : -Math.PI / 2);
      AP.scn({ type: 'ball', x: x + ballDx * d, y: y0, z: 3, vx: vx * d, vy: 0, vz: 0 });
      AP.capture.pressed = -1;
    },
    input(k, m) {
      const b = m.ball;
      if (AP.capture.pressed < 0 && k > 2 && b.y < yPress && b.vy < 0) AP.capture.pressed = k;
      if (AP.capture.pressed >= 0 && k < AP.capture.pressed + 3) return { b: true, mx: back ? 0 : dir0(m) };
      return null;
    },
  });
  // 만나는 높이(aerialMeet): 헤딩 > 1.2 m · 발리 0.4–1.2 m · 오버헤드 0.9–2.0 m 이고 골을 등짐 — 공을 낮고 빠르게 몸 쪽으로 보낸다
  SCENES.header = aerialScene('앞에서 오는 머리 높이 공 헤딩 슛', false, 2.4, 2.35, -8, 2.4);
  SCENES.volley = aerialScene('허리 높이로 오는 공 발리', false, 2.4, 1.3, -8, 1.4);
  SCENES.overhead = aerialScene('골을 등지고 머리 위 공 오버헤드킥', true, -2.4, 2.1, 8, 2.2);
  SCENES.gk_dive = {
    desc: '골키퍼 다이빙 → 눕기 → 일어나기', ticks: 200, cam: { az: 0.0, d: 7, h: 2.4 }, targetGK: 1,
    setup(m, T) {
      const d = dir0(m);
      const S = m.players.find((q) => q.team === 0 && !q.isGK && q.id !== 1).id;
      far(m, S, [T]); AP.place(S, 13 * d, 4.5, d > 0 ? Math.PI / 2 + 0.3 : -Math.PI / 2 - 0.3);
      AP.scn({ type: 'give', player: S }); AP.capture.shooter = S; AP.capture.shot = false;
    },
    input(k, m) { if (k === 6 && !AP.capture.shot) { AP.capture.shot = true; AP.scn({ type: 'shot', player: AP.capture.shooter, charge: 0.85 }); } return null; },
  };
  SCENES.special = {
    desc: '필살 슛 발동 동작 (컷인 → 준비 → 발동 → 회복 → 서기)', ticks: 420, cam: { az: 0.6, d: 7, h: 2.4 }, special: 1,
    setup(m, T) { AP.capture.spOk = AP.scn({ type: 'special', id: AP.capture.special }); },
    input() { return null; },
  };

  AP.listScenes = () => Object.fromEntries(Object.entries(SCENES).map(([k, v]) => [k, v.desc]));

  /** 각본 장면 하나: 준비 → ticks 틱 동안 (틱마다 sub 프레임) 재고, 그리고(render) 엄지 그림을 모은다 */
  AP.scene = async function scene(name, o) {
    const sc = SCENES[name];
    if (!sc) throw new Error('모르는 장면 ' + name);
    const m = AP.hk.match;
    // play 단계까지
    let guard = 0;
    AP.setCmd(null);
    while (m.phase !== 'play' && guard++ < 900) { AP.tickOnce(); AP.frameOnce(1, 1 / 60, false); }
    let target = o.target;
    if (sc.targetGK) target = m.players.find((q) => q.team === 1 && q.isGK).id;
    const cam = { ...sc.cam, ...(o.cam || {}) };
    AP.capture = { target, az: cam.az, d: cam.d, h: cam.h, look: 0.95, fov: cam.fov || 40, follow: 0.25, thumb: o.thumb || 256, frames: [], focus: null, special: o.special || null };
    if (target !== undefined && m.players[target] && !m.players[target].isGK) AP.ctrl(target);
    sc.setup(m, target);
    AP.resyncAll();
    AP.resetStats();
    AP.allActors = true;
    const sub = AP.sub, dt = 1 / (60 * sub);
    const info = { scene: name, target, hero: m.players[target] ? m.players[target].heroId : null, ticks: 0, spOk: AP.capture.spOk, states: [] };
    let lastState = '';
    for (let k = 0; k < sc.ticks; k++) {
      if (m.phase !== 'play' && m.phase !== 'kickoff' && k > 10) break;
      if (target !== undefined && m.players[target] && !m.players[target].isGK) AP.ctrl(target);
      AP.setCmd(sc.input(k, m, target));
      AP.tickOnce();
      for (let j = 1; j <= sub; j++) {
        const render = o.render && (j === sub || o.allSub);
        AP.frameOnce(j / sub, dt, render);
        AP.measure(dt, target);
        if (render) {
          const p = m.players[target], an = AP.ctx.chars.actors[target].animator;
          AP.grab({ k, j, tick: m.tick, st: p.state + (p.sub ? ':' + p.sub : ''), clip: an.cur.name, w: +(an.cur.action ? an.cur.action.getEffectiveWeight() : 0).toFixed(2), mode: an.cur.spec.mode, fade: +an.fadeLen.toFixed(2) });
        }
      }
      const p = m.players[target];
      const st = p.state + (p.sub ? ':' + p.sub : '');
      if (st !== lastState) { info.states.push(k + ' ' + st); lastState = st; }
      info.ticks = k + 1;
      if (sc.special && k > 60 && p.state !== 'special' && !m.cine && AP.capture.seenSpecial) { if (!AP.capture.tail) AP.capture.tail = k; if (k - AP.capture.tail > 50) break; }
      if (p.state === 'special') AP.capture.seenSpecial = true;
    }
    return info;
  };

  /** 모은 엄지 그림 → 판(PNG data URL). sel = 고를 틀의 번호들, cols, tile */
  AP.sheet = async function sheet(sel, cols, tile, title) {
    const fr = AP.capture.frames;
    const list = sel.map((i) => fr[i]).filter(Boolean);
    const rows = Math.ceil(list.length / cols);
    const head = 22;
    const cv = document.createElement('canvas');
    cv.width = cols * tile; cv.height = rows * tile + head;
    const g = cv.getContext('2d');
    g.fillStyle = '#111'; g.fillRect(0, 0, cv.width, cv.height);
    g.fillStyle = '#fff'; g.font = '14px sans-serif'; g.fillText(title, 6, 16);
    for (let i = 0; i < list.length; i++) {
      const f = list[i];
      const img = new Image();
      img.src = f.url;
      await img.decode();
      const x = (i % cols) * tile, y = head + Math.floor(i / cols) * tile;
      g.drawImage(img, x, y, tile, tile);
      g.fillStyle = 'rgba(0,0,0,0.62)'; g.fillRect(x, y, tile, 30);
      g.fillStyle = f.w < 0.999 ? '#ffd23f' : '#fff';
      g.font = '11px monospace';
      g.fillText(`t${f.k}.${f.j} ${f.st}`.slice(0, 40), x + 3, y + 12);
      g.fillText(`${f.clip} ${f.mode} w${f.w} f${f.fade}`.slice(0, 40), x + 3, y + 25);
      g.strokeStyle = '#333'; g.strokeRect(x + 0.5, y + 0.5, tile - 1, tile - 1);
    }
    return cv.toDataURL('image/png');
  };
}

// ───────────────────────── 집계 (Node) ─────────────────────────

const pct = (h, binW, q) => {
  let n = 0;
  for (const v of h) n += v;
  if (!n) return 0;
  let acc = 0;
  const want = q * n;
  for (let i = 0; i < h.length; i++) { acc += h[i]; if (acc >= want) return (i + 0.5) * binW; }
  return h.length * binW;
};
const histN = (h) => h.reduce((s, v) => s + v, 0);
const histAbove = (h, binW, x) => { let n = 0; for (let i = Math.floor(x / binW); i < h.length; i++) n += h[i]; return n; };
const addHist = (a, b) => { if (!a) return b.slice(); for (let i = 0; i < b.length; i++) a[i] += b[i]; return a; };
const fx = (v, d = 1) => (Number.isFinite(v) ? v.toFixed(d) : '-');

function mergeResults(list) {
  const M = {
    frames: 0, ticks: 0, steady: {}, steadyAll: { om: null, al: null }, allAl: null, yawRoot: null, yawPelvis: null, yawSim: null, yawJerk: null,
    foot: {}, rate: {}, bind: { mix: 0, minW: 1, pose: 0, byClip: {} }, frozen: { n: 0, byClip: {}, runs: 0 }, proc: {}, pingpong: {},
    clipFrames: {}, perActor: [], events: [], snaps: [], runs: [], seam: {}, spikes: [], stateFrames: {},
  };
  for (const r of list) {
    M.frames += r.frames; M.ticks += r.ticks;
    for (const [k, s] of Object.entries(r.steady)) {
      const d = M.steady[k] || (M.steady[k] = { n: 0, om: null, al: null, alG: {} });
      d.n += s.n; d.om = addHist(d.om, s.om); d.al = addHist(d.al, s.al);
      for (const [g, h] of Object.entries(s.alG)) d.alG[g] = addHist(d.alG[g], h);
    }
    M.steadyAll.om = addHist(M.steadyAll.om, r.steadyAll.om); M.steadyAll.al = addHist(M.steadyAll.al, r.steadyAll.al);
    if (r.allAl) M.allAl = addHist(M.allAl, r.allAl);
    for (const k of ['yawRoot', 'yawPelvis', 'yawSim', 'yawJerk']) M[k] = addHist(M[k], r[k]);
    for (const [k, s] of Object.entries(r.foot)) {
      const d = M.foot[k] || (M.foot[k] = { n: 0, slide: 0, body: 0, h: null });
      d.n += s.n; d.slide += s.slide; d.body += s.body; d.h = addHist(d.h, s.h);
    }
    for (const [k, s] of Object.entries(r.rate)) {
      const d = M.rate[k] || (M.rate[k] = { n: 0, sumLog: 0, h: null, mps: s.mps, spd: 0, cyc: s.cyc });
      d.n += s.n; d.sumLog += s.sumLog; d.spd += s.spd; d.h = addHist(d.h, s.h);
    }
    M.bind.mix += r.bind.mix; M.bind.pose += r.bind.pose; M.bind.minW = Math.min(M.bind.minW, r.bind.minW);
    for (const [k, v] of Object.entries(r.bind.byClip)) M.bind.byClip[k] = (M.bind.byClip[k] || 0) + v;
    M.frozen.n += r.frozen.n; M.frozen.runs += r.frozen.runs;
    for (const [k, v] of Object.entries(r.frozen.byClip)) M.frozen.byClip[k] = (M.frozen.byClip[k] || 0) + v;
    for (const [k, v] of Object.entries(r.proc)) M.proc[k] = (M.proc[k] || 0) + v;
    for (const [k, v] of Object.entries(r.pingpong)) M.pingpong[k] = (M.pingpong[k] || 0) + v;
    for (const [k, v] of Object.entries(r.clipFrames)) M.clipFrames[k] = (M.clipFrames[k] || 0) + v;
    for (const [k, v] of Object.entries(r.stateFrames || {})) M.stateFrames[k] = (M.stateFrames[k] || 0) + v;
    for (const [k, v] of Object.entries(r.seam || {})) { const d = M.seam[k] || (M.seam[k] = { n: 0, max: 0, sum: 0, bone: '' }); d.n += v.n; d.sum += v.sum; if (v.max > d.max) { d.max = v.max; d.bone = v.bone; } }
    for (const x of r.spikes || []) M.spikes.push({ ...x, run: r.label });
    for (const pa of Object.values(r.perActor)) M.perActor.push({ ...pa, run: r.label });
    for (const e of r.events) M.events.push({ ...e, run: r.label });
    for (const s of r.snaps) M.snaps.push({ ...s, run: r.label });
    M.runs.push({ label: r.label, ticks: r.ticks, frames: r.frames });
  }
  return M;
}

/** 기준선 숫자 (빌더가 넘어야 할 것) */
function baseline(M, sub) {
  const L = LIMITS;
  const ev = M.events;
  const n = ev.length || 1;
  const pops = ev.filter((e) => e.maxAl > L.POP_ALPHA).length;
  const big = ev.filter((e) => e.maxAl > L.BIG_POP_ALPHA).length;
  const hard = ev.filter((e) => e.hard).length;
  const hardVis = ev.filter((e) => e.hard && e.maxAl > L.POP_ALPHA).length;
  const dropped = ev.filter((e) => e.dropped > 0.05).length;
  const restarts = ev.filter((e) => e.restart).length;
  const pp = Object.values(M.pingpong).reduce((s, v) => s + v, 0);
  const actorMin = M.frames / 60 / 60;    // 배우 · 분 (프레임은 배우마다 센 수의 합이 아니라 장면 프레임 — 아래에서 배우 수로 곱한다)
  const actorFrames = M.perActor.reduce((s, a) => s + a.frames, 0);
  const aMin = actorFrames / (60 * sub) / 60;
  const yawSnapRoot = histAbove(M.yawRoot, 0.5, L.YAW_SNAP);
  const yawSnapPel = histAbove(M.yawPelvis, 0.5, L.YAW_SNAP);
  const loco = ['run', 'sprint', 'dribble', 'walk', 'backpedal', 'strafe_l', 'strafe_r', 'carry', 'mv_run', 'mv_sprint', 'mv_jog', 'mv_drib', 'mv_walk', 'mv_back', 'mv_back_l', 'mv_back_r', 'mv_side_l', 'mv_side_r'];
  let fN = 0, fS = 0, fB = 0;
  for (const k of loco) { const f = M.foot[k]; if (f) { fN += f.n; fS += f.slide; fB += f.body; } }
  const idleK = ['idle', 'ready', 'gk_ready', 'idle_combat', 'mv_ready_a', 'mv_ready_b', 'mv_ready_c', 'gk_set'];
  let iN = 0, iS = 0;
  for (const k of idleK) { const f = M.foot[k]; if (f) { iN += f.n; iS += f.slide; } }
  const fMv = M.foot['@move'], fId = M.foot['@idle'], fMs = M.foot['@move·디딤'], fIs = M.foot['@idle·디딤'];
  let rN = 0, rLog = 0, rOut = 0;
  for (const k of loco) {
    const r = M.rate[k]; if (!r) continue;
    rN += r.n; rLog += r.sumLog;
    const lo = Math.log2(L.RATE_OK[0]) + 2, hi = Math.log2(L.RATE_OK[1]) + 2;
    for (let i = 0; i < r.h.length; i++) { const x = (i + 0.5) * 0.05; if (x < lo || x > hi) rOut += r.h[i]; }
  }
  const fades = ev.map((e) => e.fade).sort((a, b) => a - b);
  const med = fades.length ? fades[Math.floor(fades.length / 2)] : 0;
  return {
    transitions: ev.length,
    transitionsPerActorMin: ev.length / Math.max(1e-6, aMin),
    popPct: (100 * pops) / n, bigPopPct: (100 * big) / n, popsPerActorMin: pops / Math.max(1e-6, aMin),
    hardCutPct: (100 * hard) / n, hardCutVisiblePct: (100 * hardVis) / n, droppedBlendPct: (100 * dropped) / n,
    restartPct: (100 * restarts) / n, pingpongPerActorMin: pp / Math.max(1e-6, aMin),
    fadeMedian: med, fadeShortPct: (100 * fades.filter((f) => f > 0 && f <= 0.05).length) / n,
    steadyAlphaP99: pct(M.steadyAll.al, 0.5, 0.99), steadyAlphaP999: pct(M.steadyAll.al, 0.5, 0.999),
    allAlphaP99: M.allAl ? pct(M.allAl, 0.5, 0.99) : 0, allAlphaP999: M.allAl ? pct(M.allAl, 0.5, 0.999) : 0,
    alpha30PerActorMin: M.allAl ? histAbove(M.allAl, 0.5, L.POP_ALPHA) / Math.max(1e-6, aMin) : 0,
    alpha60PerActorMin: M.allAl ? histAbove(M.allAl, 0.5, L.BIG_POP_ALPHA) / Math.max(1e-6, aMin) : 0,
    transAlphaP50: pctArr(ev.map((e) => e.maxAl), 0.5), transAlphaP90: pctArr(ev.map((e) => e.maxAl), 0.9), transAlphaMax: Math.max(0, ...ev.map((e) => e.maxAl)),
    yawSnapRootPerActorMin: yawSnapRoot / Math.max(1e-6, aMin), yawSnapPelvisPerActorMin: yawSnapPel / Math.max(1e-6, aMin),
    yawRootP99: pct(M.yawRoot, 0.5, 0.99), yawPelvisP99: pct(M.yawPelvis, 0.5, 0.99), yawJerkP99: pct(M.yawJerk, 0.5, 0.99),
    locoFootSlide: fN ? fS / fN : 0, locoFootSlideRatio: fB ? fS / fB : 0, idleFootSlide: iN ? iS / iN : 0,
    moveStateFootSlide: fMv ? fMv.slide / fMv.n : 0, moveStateFootRatio: fMv && fMv.body ? fMv.slide / fMv.body : 0, moveStateFootP90: fMv ? pct(fMv.h, 0.05, 0.9) : 0,
    idleStateFootSlide: fId ? fId.slide / fId.n : 0, idleStateFootP90: fId ? pct(fId.h, 0.05, 0.9) : 0,
    moveStanceFootSlide: fMs ? fMs.slide / fMs.n : 0, moveStanceFootRatio: fMs && fMs.body ? fMs.slide / fMs.body : 0, moveStanceFootP90: fMs ? pct(fMs.h, 0.05, 0.9) : 0,
    idleStanceFootSlide: fIs ? fIs.slide / fIs.n : 0,
    locoRateGeoMean: rN ? Math.pow(2, rLog / rN) : 0, locoRateOutPct: rN ? (100 * rOut) / rN : 0,
    bindMixFrames: M.bind.mix, bindPoseFrames: M.bind.pose, frozenFrames: M.frozen.n, frozenRuns: M.frozen.runs,
    procFrames: Object.values(M.proc).reduce((s, v) => s + v, 0),
    actorMinutes: aMin, actorMinApprox: actorMin,
  };
}
function pctArr(a, q) { if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; }

function pairTable(M) {
  const by = new Map();
  for (const e of M.events) {
    const key = e.from + ' → ' + e.to;
    let r = by.get(key);
    if (!r) by.set(key, (r = { key, n: 0, pops: 0, hard: 0, dropped: 0, restart: 0, fades: new Map(), maxAl: 0, sumAl: 0, bone: '', yaw: 0, rigs: new Set(), states: new Map(), worst: null }));
    r.n += 1; r.sumAl += e.maxAl;
    if (e.maxAl > LIMITS.POP_ALPHA) r.pops += 1;
    if (e.hard) r.hard += 1;
    if (e.dropped > 0.05) r.dropped += 1;
    if (e.restart) r.restart += 1;
    r.fades.set(e.fade, (r.fades.get(e.fade) || 0) + 1);
    if (e.maxAl > r.maxAl) { r.maxAl = e.maxAl; r.bone = e.bone; r.worst = e; }
    r.yaw = Math.max(r.yaw, Math.abs(e.yawPel), Math.abs(e.yawRoot));
    r.rigs.add(e.rig);
    const sk = e.fs + '→' + e.tsn;
    r.states.set(sk, (r.states.get(sk) || 0) + 1);
  }
  return [...by.values()];
}

function statePairTable(M) {
  const by = new Map();
  for (const e of M.events) {
    const key = e.fs + (e.fsub ? ':' + e.fsub : '') + ' → ' + e.tsn + (e.tsub ? ':' + e.tsub : '');
    let r = by.get(key);
    if (!r) by.set(key, (r = { key, n: 0, pops: 0, hard: 0, maxAl: 0, sumAl: 0, fades: new Map() }));
    r.n += 1; r.sumAl += e.maxAl;
    if (e.maxAl > LIMITS.POP_ALPHA) r.pops += 1;
    if (e.hard) r.hard += 1;
    r.maxAl = Math.max(r.maxAl, e.maxAl);
    r.fades.set(e.fade, (r.fades.get(e.fade) || 0) + 1);
  }
  return [...by.values()];
}

const fadeStr = (m) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([f, c]) => f + '×' + c).join(' ');

function report(M, sub, title) {
  const B = baseline(M, sub);
  const lines = [];
  const P = (s) => lines.push(s);
  P(`\n## ${title}`);
  P(`틱 ${M.ticks} · 프레임 ${M.frames} (틱당 ${sub}) · 배우·분 ${fx(B.actorMinutes, 2)} · 전환 ${B.transitions} (${fx(B.transitionsPerActorMin)} /배우·분)`);
  P(`\n### 기준선`);
  P('| 지표 | 값 | 뜻 |');
  P('|---|---|---|');
  const row = (k, v, d) => P(`| ${k} | ${v} | ${d} |`);
  row('튐 비율', fx(B.popPct) + '%', `전환 창의 최대 α > ${LIMITS.POP_ALPHA}°/f²`);
  row('크게 튐 비율', fx(B.bigPopPct) + '%', `> ${LIMITS.BIG_POP_ALPHA}°/f²`);
  row('튐 /배우·분', fx(B.popsPerActorMin, 2), '');
  row('전환 α p50 · p90 · 최대', `${fx(B.transAlphaP50)} · ${fx(B.transAlphaP90)} · ${fx(B.transAlphaMax)}`, '°/f² (안정 구간 p99 ' + fx(B.steadyAlphaP99) + ' · p99.9 ' + fx(B.steadyAlphaP999) + ')');
  row('모든 프레임 α p99 · p99.9', `${fx(B.allAlphaP99)} · ${fx(B.allAlphaP999)}`, '°/f² — 전환을 어떻게 세든 같은 잣대 (전환 창 + 안정 구간)');
  row(`α > ${LIMITS.POP_ALPHA} · > ${LIMITS.BIG_POP_ALPHA} 프레임 /배우·분`, `${fx(B.alpha30PerActorMin, 1)} · ${fx(B.alpha60PerActorMin, 1)}`, '뼈 하나라도 튄 프레임 수');
  row('단절(섞음 0) 비율', fx(B.hardCutPct) + '%', `그중 눈에 띄는 것(α>${LIMITS.POP_ALPHA}) ${fx(B.hardCutVisiblePct)}%`);
  row('끊긴 섞임 비율', fx(B.droppedBlendPct) + '%', '섞는 중 다시 바뀌어 직전 층을 한 프레임에 버림');
  row('섞는 시간 중앙값', fx(B.fadeMedian, 3) + ' s', `0.05 s 이하 ${fx(B.fadeShortPct)}%`);
  row('같은 클립 다시 틂', fx(B.restartPct) + '%', '');
  row('핑퐁 /배우·분', fx(B.pingpongPerActorMin, 2), `A→B→A 가 ${LIMITS.PINGPONG_FRAMES} 프레임 안`);
  row('뿌리 방향 튐 /배우·분', fx(B.yawSnapRootPerActorMin, 2), `|Δyaw| > ${LIMITS.YAW_SNAP}°/f (p99 ${fx(B.yawRootP99)}°/f, 저크 p99 ${fx(B.yawJerkP99)})`);
  row('골반 방향 튐 /배우·분', fx(B.yawSnapPelvisPerActorMin, 2), `p99 ${fx(B.yawPelvisP99)}°/f`);
  row('걸음 발 미끄럼', fx(B.locoFootSlide, 2) + ' m/s', `몸 속도 대비 ${fx(100 * B.locoFootSlideRatio)}%`);
  row('서기 발 미끄럼', fx(B.idleFootSlide, 2) + ' m/s', 'idle · ready · gk_ready (제자리 돌기)');
  row('걸음 상태 발 미끄럼 (섞임 포함)', fx(B.moveStateFootSlide, 2) + ' m/s', `move 상태의 모든 딛은 발 · p90 ${fx(B.moveStateFootP90, 2)} · 몸 속도 대비 ${fx(100 * B.moveStateFootRatio)}%`);
  row('서기 상태 발 미끄럼 (섞임 포함)', fx(B.idleStateFootSlide, 2) + ' m/s', `idle 상태의 모든 딛은 발 · p90 ${fx(B.idleStateFootP90, 2)}`);
  row('걸음 상태 디딤발 미끄럼', fx(B.moveStanceFootSlide, 2) + ' m/s', `두 발 중 낮은 발만 · p90 ${fx(B.moveStanceFootP90, 2)} · 몸 속도 대비 ${fx(100 * B.moveStanceFootRatio)}% · 서기 ${fx(B.idleStanceFootSlide, 2)}`);
  row('걸음 배속 비 (기하 평균)', fx(B.locoRateGeoMean, 2), `[${LIMITS.RATE_OK.join(', ')}] 밖 ${fx(B.locoRateOutPct)}% 프레임`);
  row('묶음 자세 섞임 프레임', String(B.bindMixFrames), `무게 합 < 0.98 (최소 ${fx(M.bind.minW, 3)}) · 묶음 자세 그대로 ${B.bindPoseFrames}`);
  row('멈춤 프레임 (움직이는데)', String(B.frozenFrames), `6 프레임 넘게 이어진 것 ${B.frozenRuns}번`);
  row('절차 자세 프레임', String(B.procFrames), Object.entries(M.proc).map(([k, v]) => k + ' ' + v).join(', '));

  const pairs = pairTable(M);
  P(`\n### 전환 쌍 — 튐이 큰 순 (최대 α)`);
  P('| 전환 | n | 튐 | 단절 | 끊긴 섞임 | 다시 틂 | 섞는 시간(초×번) | α 평균 · 최대 | 뼈 | yaw 최대 | 상태 |');
  P('|---|---|---|---|---|---|---|---|---|---|---|');
  for (const r of pairs.sort((a, b) => b.maxAl - a.maxAl).slice(0, 40)) {
    P(`| ${r.key} | ${r.n} | ${r.pops} | ${r.hard} | ${r.dropped} | ${r.restart} | ${fadeStr(r.fades)} | ${fx(r.sumAl / r.n)} · ${fx(r.maxAl)} | ${r.bone} | ${fx(r.yaw)} | ${[...r.states.entries()].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k, c]) => k + '×' + c).join(' ')} |`);
  }
  P(`\n### 전환 쌍 — 많은 순`);
  P('| 전환 | n | 튐 % | α 평균 | 섞는 시간 |');
  P('|---|---|---|---|---|');
  for (const r of pairs.sort((a, b) => b.n - a.n).slice(0, 25)) P(`| ${r.key} | ${r.n} | ${fx((100 * r.pops) / r.n)} | ${fx(r.sumAl / r.n)} | ${fadeStr(r.fades)} |`);

  const sp = statePairTable(M);
  P(`\n### 상태 전이 — 튐 수 순`);
  P('| 상태 전이 | n | 튐 | 단절 | α 평균 · 최대 | 섞는 시간 |');
  P('|---|---|---|---|---|---|');
  for (const r of sp.sort((a, b) => b.pops - a.pops || b.maxAl - a.maxAl).slice(0, 30)) P(`| ${r.key} | ${r.n} | ${r.pops} | ${r.hard} | ${fx(r.sumAl / r.n)} · ${fx(r.maxAl)} | ${fadeStr(r.fades)} |`);

  P(`\n### 안정 구간의 클립별 α (튐 판정의 바닥)`);
  P('| 클립 | 프레임 | ω p99 | α p99 | α p99.9 | α 최대 |');
  P('|---|---|---|---|---|---|');
  for (const [k, s] of Object.entries(M.steady).sort((a, b) => b[1].n - a[1].n).slice(0, 30)) {
    P(`| ${k} | ${s.n} | ${fx(pct(s.om, 0.5, 0.99))} | ${fx(pct(s.al, 0.5, 0.99))} | ${fx(pct(s.al, 0.5, 0.999))} | ${fx(pct(s.al, 0.5, 1))} |`);
  }

  P(`\n### 발 미끄럼 (딛은 발의 수평 속도)`);
  P('| 클립 | 딛은 프레임 | 평균 m/s | p90 m/s | 몸 속도 평균 | 비 |');
  P('|---|---|---|---|---|---|');
  for (const [k, f] of Object.entries(M.foot).sort((a, b) => b[1].n - a[1].n).slice(0, 20)) {
    P(`| ${k} | ${f.n} | ${fx(f.slide / f.n, 2)} | ${fx(pct(f.h, 0.05, 0.9), 2)} | ${fx(f.body / f.n, 2)} | ${f.body > 0 ? fx((100 * f.slide) / f.body) + '%' : '-'} |`);
  }
  P(`\n### 걸음 배속 비 (땅 속도 ÷ 클립이 그리는 속도)`);
  P('| 클립 | 프레임 | 기하 평균 | p10 | p90 | 평균 속도 m/s | 클립 mps · 한 주기 m |');
  P('|---|---|---|---|---|---|---|');
  for (const [k, r] of Object.entries(M.rate).sort((a, b) => b[1].n - a[1].n)) {
    const q = (x) => Math.pow(2, pct(r.h, 0.05, x) - 2);
    P(`| ${k} | ${r.n} | ${fx(Math.pow(2, r.sumLog / r.n), 2)} | ${fx(q(0.1), 2)} | ${fx(q(0.9), 2)} | ${fx(r.spd / r.n, 2)} | ${fx(r.mps, 2)} · ${fx(r.cyc, 2)} |`);
  }
  P(`\n### 방향 튐 — 상태 · 클립별`);
  const sk = new Map();
  for (const s of M.snaps) { const k = s.state + (s.sub ? ':' + s.sub : '') + ' / ' + s.clip + (s.prevClip !== s.clip ? ' (← ' + s.prevClip + ')' : ''); const r = sk.get(k) || { n: 0, max: 0 }; r.n += 1; r.max = Math.max(r.max, Math.abs(s.root), Math.abs(s.pelvis)); sk.set(k, r); }
  P('| 상태 / 클립 | 번 | 최대 °/f |');
  P('|---|---|---|');
  for (const [k, r] of [...sk.entries()].sort((a, b) => b[1].n - a[1].n).slice(0, 20)) P(`| ${k} | ${r.n} | ${fx(r.max)} |`);

  P(`\n### 배우별`);
  P('| 판 | 배우 | 몸 | 전환 | 튐 | 크게 | 단절 | 끊긴 섞임 | 방향 튐 | 최대 α (어디) |');
  P('|---|---|---|---|---|---|---|---|---|---|');
  const pa = M.perActor.slice().sort((a, b) => b.pops - a.pops).slice(0, 30);
  for (const a of pa) P(`| ${a.run} | ${a.hero} | ${a.rig} | ${a.switches} | ${a.pops} | ${a.bigPops} | ${a.hard} | ${a.dropped} | ${a.snaps} | ${fx(a.maxAlpha)} (${a.maxAlphaAt}) |`);
  const rigAgg = {};
  for (const a of M.perActor) { const r = rigAgg[a.rig] || (rigAgg[a.rig] = { frames: 0, sw: 0, pops: 0, big: 0, hard: 0, snaps: 0 }); r.frames += a.frames; r.sw += a.switches; r.pops += a.pops; r.big += a.bigPops; r.hard += a.hard; r.snaps += a.snaps; }
  P(`\n| 몸 | 배우·분 | 전환 | 튐 % | 크게 % | 단절 % | 방향 튐 /배우·분 |`);
  P('|---|---|---|---|---|---|---|');
  for (const [k, r] of Object.entries(rigAgg)) { const am = r.frames / (60 * sub) / 60; P(`| ${k} | ${fx(am, 2)} | ${r.sw} | ${fx((100 * r.pops) / Math.max(1, r.sw))} | ${fx((100 * r.big) / Math.max(1, r.sw))} | ${fx((100 * r.hard) / Math.max(1, r.sw))} | ${fx(r.snaps / Math.max(1e-6, am), 2)} |`); }

  P(`\n### 최악의 전환 15`);
  P('| 판 | 틱 | 배우 | 몸 | 전환 | 상태 | 섞음 | 끊긴 섞임 | α · 뼈 | 무리별 α (골반·몸통·팔·다리) | yaw 뿌리 · 골반 |');
  P('|---|---|---|---|---|---|---|---|---|---|---|');
  for (const e of M.events.slice().sort((a, b) => b.maxAl - a.maxAl).slice(0, 15)) {
    P(`| ${e.run} | ${e.tick} | ${e.hero} | ${e.rig} | ${e.from} → ${e.to} (${e.mode}, τ${e.tauIn}) | ${e.fs}${e.fsub ? ':' + e.fsub : ''} → ${e.tsn}${e.tsub ? ':' + e.tsub : ''} | ${e.fade} | ${e.dropped} | ${e.maxAl} ${e.bone} | ${e.g.hips} · ${e.g.torso} · ${e.g.arms} · ${e.g.legs} | ${e.yawRoot} · ${e.yawPel} |`);
  }
  // 걸음 클립 떨림의 까닭
  const loco = M.events.filter((e) => e.fs === 'move' || e.tsn === 'move' || e.fs === 'idle' || e.tsn === 'idle').filter((e) => (e.fs === 'move' || e.fs === 'idle') && (e.tsn === 'move' || e.tsn === 'idle'));
  if (loco.length) {
    const near = (v, t, d) => Math.abs(v - t) <= d;
    const c = { n: loco.length, sprFlip: 0, s03: 0, s22: 0, s45: 0, pp: 0, short: 0 };
    for (const e of loco) {
      if (e.spr !== e.pspr) c.sprFlip += 1;
      if (near(e.spd, 0.3, 0.25) || near(e.pspd, 0.3, 0.25)) c.s03 += 1;
      if (near(e.spd, 2.2, 0.35) || near(e.pspd, 2.2, 0.35)) c.s22 += 1;
      if (near(e.spd, 4.5, 0.35) || near(e.pspd, 4.5, 0.35)) c.s45 += 1;
      if (e.pingpong) c.pp += 1;
      if (e.chained) c.short += 1;
    }
    P(`\n### 걸음 · 서기 전환의 까닭 (${c.n}번)`);
    P(`스프린트 깃발이 바뀐 틱 ${c.sprFlip} · 속도가 0.3 m/s 문턱 근처 ${c.s03} · 2.2 문턱(걷기) 근처 ${c.s22} · 4.5 문턱(옆 · 뒷걸음) 근처 ${c.s45} · 핑퐁 ${c.pp} · 섞음이 끝나기 전 다시 바뀜 ${c.short}`);
    const gk = loco.filter((e) => e.gk).length, ball = loco.filter((e) => e.ball).length;
    P(`골키퍼 ${gk} · 공 가진 선수 ${ball} · 그 밖 ${c.n - gk - ball}`);
  }
  if (Object.keys(M.seam).length) {
    P(`\n### 순환 클립의 이음매 (감기는 프레임의 α)`);
    P('| 클립 | 감김 | α 평균 | α 최대 | 뼈 |');
    P('|---|---|---|---|---|');
    for (const [k, s] of Object.entries(M.seam).sort((a, b) => b[1].max - a[1].max).slice(0, 15)) P(`| ${k} | ${s.n} | ${fx(s.sum / s.n)} | ${fx(s.max)} | ${s.bone} |`);
  }
  if (M.spikes.length) {
    P(`\n### 섞지 않는 중의 튐 (클립 안 · 시각 계산) — ${M.spikes.length}번`);
    const sk2 = new Map();
    for (const x of M.spikes) { const k = x.clip + ' (' + x.mode + ')'; const r = sk2.get(k) || { n: 0, max: 0, taus: [], wrapped: 0, bone: '' }; r.n += 1; if (x.al > r.max) { r.max = x.al; r.bone = x.bone; } if (r.taus.length < 4) r.taus.push(x.prevTau + '→' + x.tau); if (x.wrapped) r.wrapped += 1; sk2.set(k, r); }
    P('| 클립 (방법) | 번 | 감김 | α 최대 · 뼈 | τ 예 |');
    P('|---|---|---|---|---|');
    for (const [k, r] of [...sk2.entries()].sort((a, b) => b[1].n - a[1].n).slice(0, 15)) P(`| ${k} | ${r.n} | ${r.wrapped} | ${fx(r.max)} ${r.bone} | ${r.taus.join(', ')} |`);
  }
  if (Object.keys(M.pingpong).length) {
    P(`\n### 핑퐁 (A ⇄ B, ${LIMITS.PINGPONG_FRAMES} 프레임 안)`);
    P(Object.entries(M.pingpong).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, v]) => `${k} ×${v}`).join(' · '));
  }
  if (Object.keys(M.frozen.byClip).length) {
    P(`\n### 멈춤 (움직이는데 뼈가 그대로) — 상태/클립`);
    P(Object.entries(M.frozen.byClip).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, v]) => `${k} ×${v}`).join(' · '));
  }
  if (Object.keys(M.bind.byClip).length) {
    P(`\n### 묶음 자세가 섞인 프레임 — 클립`);
    P(Object.entries(M.bind.byClip).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, v]) => `${k} ×${v}`).join(' · '));
  }
  return { text: lines.join('\n'), baseline: B };
}

// ───────────────────────── 브라우저 ─────────────────────────

async function openMatch(browser, base, q, opts) {
  const page = await browser.newPage({ viewport: { width: opts.size || 512, height: opts.size || 512 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e && e.message ? e.message : e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  await page.goto(base + '?' + q, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__hk && (window.__hk.readyState === 'ready' || window.__hk.readyState === 'error') && window.__hk.match, null, { timeout: 90000 });
  await page.evaluate(pageProbe);
  return { page, errors };
}

async function runMatchJob(browser, base, job, o) {
  const q = `auto=match&human=none&home=${o.home}&away=${o.away}&pitch=${job.pitch}&seed=${job.seed}&mute=1&hud=0&quality=${o.mquality || 'low'}&cutin=short${job.ph === '1' ? '&ph=1' : ''}`;
  const { page, errors } = await openMatch(browser, base, q, { size: 320 });
  try {
    if (o.motion === 'off') {
      await page.evaluate(() => {
        const ch = window.__hk.ctx.chars;
        ch.Motion = null;
        for (const a of ch.actors || []) if (a && a.animator && a.animator.mo) { const an = a.animator; an.mo = null; an.reset(); delete an.layerW; delete an.locoDomW; }
      });
    }
    const info = await page.evaluate((x) => window.__AP.setup(x), { sub: job.sub, limits: LIMITS });
    const total = Math.round(o.secs * 60);
    let done = 0;
    const t0 = Date.now();
    while (done < total) {
      const n = Math.min(600, total - done);
      const r = await page.evaluate((k) => window.__AP.run(k), n);
      done += n;
      if (!o.quiet) process.stderr.write(`\r  ${job.label}: ${done}/${total} 틱 (${((Date.now() - t0) / 1000).toFixed(0)} s)   `);
      if (r.ended) break;
    }
    if (!o.quiet) process.stderr.write('\n');
    const res = await page.evaluate(() => window.__AP.result());
    res.label = job.label;
    res.actors = info.actors;
    res.errors = errors.slice(0, 10);
    return res;
  } finally {
    await page.close();
  }
}

const SCENE_PLAN = [
  // 이름, 팀(홈), 대상 선수 id, 몸
  { scene: 'run_stop', home: 'kor', target: 1 },
  { scene: 'turns', home: 'kor', target: 1 },
  { scene: 'turns_ball', home: 'kor', target: 1 },
  { scene: 'dribble_shot', home: 'kor', target: 1 },
  { scene: 'pass', home: 'kor', target: 1 },
  { scene: 'trap', home: 'kor', target: 1 },
  { scene: 'slide', home: 'kor', target: 1 },
  { scene: 'combo', home: 'kor', target: 1 },
  { scene: 'combo', home: 'gre', target: 1, tag: 'fist', dollOnly: true },
  { scene: 'knock', home: 'kor', target: 1 },
  { scene: 'header', home: 'kor', target: 1 },
  { scene: 'volley', home: 'kor', target: 1 },
  { scene: 'overhead', home: 'kor', target: 1 },
  { scene: 'gk_dive', home: 'kor', target: 1, dollOnly: true },
  { scene: 'special', home: 'kor', target: 1, special: 'uldolmok_whirlpool' },
  { scene: 'special', home: 'kor', target: 4, special: 'cheomseongdae_meteor', tag: 'overhead', dollOnly: true },
];

async function runScene(browser, base, plan, rig, o, outDir) {
  const ph = rig === 'doll';
  const q = `auto=match&human=0&autoswitch=off&home=${plan.home}&away=fra&pitch=grass&seed=7&mute=1&hud=0&quality=${o.quality}&cutin=short&ffwd=4${ph ? '&ph=1' : ''}`;
  const { page, errors } = await openMatch(browser, base, q, { size: 512 });
  const name = plan.scene + (plan.tag ? '_' + plan.tag : '') + '_' + rig;
  try {
    await page.evaluate((x) => window.__AP.setup(x), { sub: o.sub, limits: LIMITS });
    const t0 = Date.now();
    const info = await page.evaluate((x) => window.__AP.scene(x.scene, x), { scene: plan.scene, target: plan.target, render: o.sheets, allSub: true, special: plan.special, thumb: 256 });
    const res = await page.evaluate(() => window.__AP.result());
    res.label = name;
    const sheets = [];
    if (o.sheets) {
      const nFrames = await page.evaluate(() => window.__AP.capture.frames.length);
      const sub = o.sub;
      // 1) 개관: alpha = 1 프레임만, 48 장 안으로 고르게
      const ticks = Math.floor(nFrames / sub);
      const step = Math.max(1, Math.ceil(ticks / 48));
      const sel = [];
      for (let k = 0; k < ticks; k += step) sel.push(k * sub + sub - 1);
      const png = await page.evaluate((x) => window.__AP.sheet(x.sel, 8, 192, x.title), { sel, title: `${name} — 개관 (${step}틱마다, alpha 1) · ${info.hero}` });
      const f1 = path.join(outDir, name + '_overview.png');
      fs.writeFileSync(f1, Buffer.from(png.split(',')[1], 'base64'));
      sheets.push(f1);
      // 2) 가까이: 대상 배우의 최악의 전환 3개 — 전환 프레임 4 프레임 앞부터 연속 24 프레임 (slow-motion 1/sub)
      const evs = res.events.filter((e) => e.a === info.target).sort((a, b) => b.maxAl - a.maxAl).slice(0, 3);
      for (const e of evs) {
        const start = Math.max(0, e.f - 1 - 4);
        const sel2 = [];
        for (let i = start; i < Math.min(nFrames, start + 24); i++) sel2.push(i);
        const png2 = await page.evaluate((x) => window.__AP.sheet(x.sel, 6, 256, x.title), { sel: sel2, title: `${name} — 전환 ${e.from} → ${e.to} (${e.fs}→${e.tsn}) 섞음 ${e.fade}s · α ${e.maxAl} ${e.bone} · 1/${sub} 배속 연속` });
        const f2 = path.join(outDir, `${name}_close_t${e.tick}_${String(e.to).replace(/[^\w]/g, '')}.png`);
        fs.writeFileSync(f2, Buffer.from(png2.split(',')[1], 'base64'));
        sheets.push(f2);
      }
    }
    if (!o.quiet) process.stderr.write(`  ${name}: ${info.ticks} 틱 · ${((Date.now() - t0) / 1000).toFixed(0)} s · 상태 ${info.states.slice(0, 14).join(' | ')}\n`);
    return { res, info, sheets, errors: errors.slice(0, 10) };
  } finally {
    await page.close();
  }
}

// ───────────────────────── 들머리 ─────────────────────────

async function main() {
  let o;
  try { o = parseArgs(process.argv.slice(2)); } catch (e) { process.stderr.write(String(e.message) + '\n' + HELP + '\n'); process.exit(2); }
  if (o.help) { process.stdout.write(HELP + '\n'); return; }
  let playwright;
  try { playwright = createRequire(import.meta.url)('playwright'); } catch { process.stderr.write('animprobe: playwright 를 찾을 수 없음\n'); process.exit(2); }
  const outDir = path.resolve(ROOT, o.out);
  fs.mkdirSync(outDir, { recursive: true });
  const { startServer } = await import('./serve.mjs');
  const server = await startServer({ port: o.port, quiet: true });
  const browser = await playwright.chromium.launch({ headless: true, args: LAUNCH_ARGS });
  const all = { limits: LIMITS, when: new Date().toISOString(), runs: [] };
  try {
    if (o.list) {
      const { page } = await openMatch(browser, server.url, 'auto=match&human=none&mute=1&hud=0&quality=low', { size: 256 });
      process.stdout.write(JSON.stringify(await page.evaluate(() => window.__AP.listScenes()), null, 1) + '\n');
      await page.close();
      return;
    }
    if (o.scenes) {
      if (o.sub == null) o.sub = 4;
      const want = o.scenes === 'all' ? null : new Set(o.scenes.split(','));
      const results = [];
      for (const plan of SCENE_PLAN) {
        const key = plan.scene + (plan.tag ? '_' + plan.tag : '');
        if (want && !want.has(plan.scene) && !want.has(key)) continue;
        for (const rig of o.rigs) {
          if (plan.dollOnly && rig === 'glb') continue;
          try { results.push(await runScene(browser, server.url, plan, rig, o, outDir)); } catch (e) { process.stderr.write(`  ${key}_${rig}: 실패 ${e && e.message ? e.message : e}\n`); }
        }
      }
      const M = mergeResults(results.map((r) => r.res));
      const rep = report(M, o.sub, `각본 장면 (틱당 ${o.sub} 프레임 = ${(1 / o.sub).toFixed(2)} 배속 보간)`);
      process.stdout.write(rep.text + '\n');
      process.stdout.write('\n### 장면별 (대상 배우)\n| 장면 | 대상 | 틱 | 상태 흐름 | 전환 | 튐 | 최대 α | 판 |\n|---|---|---|---|---|---|---|---|\n');
      for (const r of results) {
        const ev = r.res.events.filter((e) => e.a === r.info.target);
        process.stdout.write(`| ${r.res.label} | ${r.info.hero} | ${r.info.ticks} | ${r.info.states.slice(0, 10).join(' › ')} | ${ev.length} | ${ev.filter((e) => e.maxAl > LIMITS.POP_ALPHA).length} | ${fx(Math.max(0, ...ev.map((e) => e.maxAl)))} | ${r.sheets.map((s) => path.relative(ROOT, s)).join('<br>')} |\n`);
      }
      all.runs = results.map((r) => ({ label: r.res.label, info: r.info, sheets: r.sheets, errors: r.errors, events: r.res.events.filter((e) => e.a === r.info.target) }));
      all.baseline = rep.baseline;
    } else {
      if (o.sub == null) o.sub = 1;
      const jobs = [];
      const phs = o.ph === 'both' ? ['0', '1'] : [o.ph];
      for (const ph of phs) for (const seed of o.seeds) for (const pitch of o.pitches) jobs.push({ seed, pitch, ph, sub: o.sub, label: `s${seed}-${pitch}${ph === '1' ? '-ph' : ''}` });
      if (o.extraPh1 && o.ph === '0') jobs.push({ seed: o.seeds[0], pitch: o.pitches[0], ph: '1', sub: o.sub, label: `s${o.seeds[0]}-${o.pitches[0]}-ph` });
      const results = [];
      for (const job of jobs) {
        try { results.push(await runMatchJob(browser, server.url, job, o)); } catch (e) { process.stderr.write(`  ${job.label}: 실패 ${e && e.message ? e.message : e}\n`); }
      }
      const M = mergeResults(results);
      const rep = report(M, o.sub, `AI 경기 ${results.length}판 (${o.home} 대 ${o.away}, ${o.secs}초씩, 틱당 ${o.sub} 프레임)`);
      process.stdout.write(rep.text + '\n');
      all.baseline = rep.baseline;
      all.runs = results.map((r) => ({ label: r.label, ticks: r.ticks, actors: r.actors, errors: r.errors }));
      all.worst = M.events.slice().sort((a, b) => b.maxAl - a.maxAl).slice(0, 60);
      all.spikes = M.spikes.slice(0, 300);
      all.snaps = M.snaps.slice().sort((a, b) => Math.max(Math.abs(b.root), Math.abs(b.pelvis)) - Math.max(Math.abs(a.root), Math.abs(a.pelvis))).slice(0, 120);
      all.seam = M.seam; all.stateFrames = M.stateFrames; all.frozen = M.frozen; all.bind = M.bind; all.pingpong = M.pingpong;
      all.foot = Object.fromEntries(Object.entries(M.foot).map(([k, f]) => [k, { n: f.n, slide: f.slide / f.n, body: f.body / f.n, p90: pct(f.h, 0.05, 0.9) }]));
      all.rate = Object.fromEntries(Object.entries(M.rate).map(([k, r]) => [k, { n: r.n, geo: Math.pow(2, r.sumLog / r.n), spd: r.spd / r.n, mps: r.mps, cyc: r.cyc }]));
      all.pairs = pairTable(M).map((r) => ({ key: r.key, n: r.n, pops: r.pops, hard: r.hard, dropped: r.dropped, restart: r.restart, maxAl: r.maxAl, meanAl: r.sumAl / r.n, fades: Object.fromEntries(r.fades) }));
    }
    const jf = o.json ? path.resolve(ROOT, o.json) : path.join(outDir, o.scenes ? 'scenes.json' : 'matches.json');
    fs.writeFileSync(jf, JSON.stringify(all, null, 1));
    process.stderr.write(`\nJSON: ${path.relative(ROOT, jf)}\n`);
  } finally {
    await browser.close();
    await server.close();
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) main().catch((e) => { process.stderr.write('animprobe: ' + (e && e.stack ? e.stack : e) + '\n'); process.exit(2); });
