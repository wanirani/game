// tools/simtest/pitchfit.mjs — 경기장 크기 맞춤 검사 (FOOTBALL2_SPEC 1.5절 · 10.1절, P6). `node tools/simtest.mjs pitchfit`
//
// 같은 프로세스에서 경기장 크기를 44 × 28, 48 × 30, 52 × 32 로 바꾸어 세 번 돈다. BALANCE 는 얼어 있고 좌표 값이 모듈을 읽을 때
// fieldsize.js 의 FL · FW 로 정해지므로, 크기마다 src/ 모듈 그래프를 따로 읽는다: 모듈 로더 훅이 `?fit=LxW` 꼬리표를 단 import 를
// 그 아래 모든 src/ import 에 물려 주고, 그 그래프의 src/data/fieldsize.js 만 FL · FW 를 바꾼 글로 준다(파일은 하나도 쓰지 않는다).
// 크기마다:
//   1. 출발 자리 · 킥오프 자리 · 크로스 목표 · AI 대형 칸(공격 · 수비 모든 칸의 min/max) · boxGuard · lastX · 연습 모드 자리 전부가
//      |x| ≤ L − 0.5, |z| ≤ W − 0.5.
//   2. 위험 요소 중심 ± 반지름이 |x| ≤ L − 0.3, |z| ≤ W − 0.3 (밀물만 터치라인에 붙어도 된다).
//   3. 카메라: 시점마다 clampX + 6 ≤ L + 2, clampZ + 6 ≤ W + 1.5. camera.target.clamp 도.
//   4. 박스 기준 값(L − boxGuardX, L − cross.targets.*.x …)이 44 × 28 과 같다(±0.01).
//   5. 2분 경기 1판(AI 대 AI, 경기장 8곳): 경계 0 (공 |x| > L + 골 깊이 + 0.5 · |z| > W + 0.5, simtest matches 와 같은 선),
//      out 이 아닌 선수가 |x| > L + 1.5 또는 |z| > W + 1.5 인 틱 0.

import { register } from 'node:module';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';

const SIZES = [[22, 14], [24, 15], [26, 16]];
const MATCH_HALF = 60; // 2분 경기 (전후반 60초)
const IN = 0.5, HZ = 0.3, CAM = 6, CAM_X = 2, CAM_Z = 1.5, OUT = 1.5, EPS = 1e-6, SAME = 0.01;

// 로더 훅 (별도 스레드): ?fit= 꼬리표 물려 주기 + fieldsize.js 바꿔 주기
const HOOKS = `
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
let SRC = '';
export async function initialize(d) { SRC = d.src; }
export async function resolve(spec, ctx, next) {
  const r = await next(spec, ctx);
  const p = ctx.parentURL || '';
  const q = p.indexOf('?fit=');
  if (q >= 0 && r.url.startsWith(SRC) && r.url.indexOf('?') < 0) return { ...r, url: r.url + p.slice(q) };
  return r;
}
export async function load(url, ctx, next) {
  const m = /\\/data\\/fieldsize\\.js\\?fit=([0-9.]+)x([0-9.]+)$/.exec(url);
  if (m && url.startsWith(SRC)) {
    let s = readFileSync(fileURLToPath(url.slice(0, url.indexOf('?'))), 'utf8');
    s = s.replace(/export const FL = [0-9.]+;/, 'export const FL = ' + m[1] + ';').replace(/export const FW = [0-9.]+;/, 'export const FW = ' + m[2] + ';');
    return { format: 'module', source: s, shortCircuit: true };
  }
  return next(url, ctx);
}`;
let registered = false;

async function loadSize(root, L, W) {
  const tag = `?fit=${L}x${W}`;
  const u = (rel) => pathToFileURL(join(root, rel)).href + tag;
  const data = await import(u('src/data/index.js'));
  await data.loadData();
  const sim = await import(u('src/sim/index.js'));
  const players = await import(u('src/sim/players.js'));
  const practice = await import(u('src/ui/practice.js'));
  const size = await import(u('src/data/fieldsize.js'));
  return { data, sim, players, practice, size };
}

/** 1번 항목의 자리 목록 → [이름, x | null, z | null][] */
function spots(G) {
  const B = G.data.BALANCE;
  const out = [];
  const add = (n, x, z) => out.push([n, x, z]);
  for (const [k, s] of Object.entries(B.field.spawn)) add(`spawn.${k}`, s.x, s.z);
  const C = B.pass.cross;
  for (const [k, t] of Object.entries(C.targets)) add(`cross.targets.${k}`, t.x, t.z);
  add('cross.boxCentre', C.boxCentre.x, C.boxCentre.z);
  add('cross.clamp', C.clamp.minX, C.clamp.maxAbsZ); add('cross.clamp.maxX', C.clamp.maxX, null);
  add('cross.boxReceiver', C.boxReceiver.minX, C.boxReceiver.maxAbsZ);
  add('cross.zone', C.zone.minX, C.zone.minAbsZ);
  const FM = B.ai.formation;
  for (const ph of ['attack', 'defend']) {
    for (const [role, r] of Object.entries(FM[ph])) {
      if (typeof r !== 'object' || r === null) continue;
      add(`formation.${ph}.${role}.xMin`, r.xMin, null); add(`formation.${ph}.${role}.xMax`, r.xMax, null);
      for (const k of ['zMax', 'zWide', 'zTuck', 'zBase', 'switchAbsZ']) if (r[k] !== undefined) add(`formation.${ph}.${role}.${k}`, null, r[k]);
    }
  }
  add('formation.attack.tuck', FM.attack.tuckFromX, FM.attack.tuckBallZ);
  const D = B.ai.defend;
  add('defend.boxGuard', D.boxGuardX, D.boxGuardZ);
  D.lastX.forEach((x, i) => add(`defend.lastX[${i}]`, x, null));
  add('defend.lastBox', D.lastBoxX, D.lastBoxZ); add('defend.lastMaxX', D.lastMaxX, null); add('defend.lastTriggerX', D.lastTriggerX, null);
  add('defend.dfMaxX', D.dfMaxX, D.dfWideZ); add('defend.markFarX', D.markFarX, null);
  const BX = B.ai.box;
  for (const k of ['near', 'far', 'edge']) add(`ai.box.${k}`, BX[k].x, BX[k].z);
  add('ai.box.trigger', BX.anyX, BX.triggerAbsZ); add('ai.box.goX', BX.goX, null); add('ai.box.keepX', BX.keepX, null);
  add('ai.run.maxX', B.ai.run.maxX, null);
  const U = B.ai.utility;
  add('utility.dribble.corner', U.dribble.cornerX, U.dribble.cornerAbsZ);
  add('utility.cross', U.cross.deepX, U.cross.minAbsZ); add('utility.cross.wait', U.cross.waitBoxX, U.cross.waitAbsZ);
  add('utility.clear.ownZoneX', U.clear.ownZoneX, null);
  add('special.ultimateMinX', B.special.ultimateMinX, null);
  // 킥오프 자리 (두 팀, 킥오프 팀 바꿔 가며)
  for (const kt of [0, 1]) {
    const m = G.sim.createMatch({ home: 'kor', away: 'fra', pitch: 'grass', seed: 1, headless: true, humans: [], halfSeconds: MATCH_HALF });
    m.kickoffTeam = kt;
    for (const p of m.players) { const s = G.players.kickoffSpot(m, p); add(`kickoff(k${kt}).p${p.id}`, s.x, s.z); }
  }
  // 연습 모드: 과제마다 시범으로 돌며 놓는 자리(비켜 세우기 · 골키퍼 · 공 · 과제 선수) 전부
  const P = G.practice;
  for (const d of P.DRILLS) {
    const cfg = P.drillConfig(d.id, { home: 'kor', device: 'script', seed: 1 });
    const m = G.sim.createMatch(cfg);
    const run = P.createDrillRun(d.id, { home: 'kor' });
    const demo = P.createDemo(d.id);
    const spy = { ...G.sim, debugScenario(mm, sc) { if (sc && Number.isFinite(sc.x) && Number.isFinite(sc.z)) add(`practice.${d.id}.${sc.type}`, sc.x, sc.z); return G.sim.debugScenario(mm, sc); } };
    for (let t = 0; t < 2400 && run.status === 'running'; t++) { G.sim.step(m, [demo(m, run)]); P.drillTick(run, m, spy); }
  }
  return out;
}

function hazardBoxes(G) {
  const out = [];
  for (const pi of G.data.listPitches()) {
    const p = G.data.getPitch(pi.id);
    for (const h of p.hazards) {
      if (h.type === 'tide') out.push({ n: `${p.id}.tide`, tide: true, zMin: h.zone.zMin, zMax: h.zone.zMax });
      else if (h.type === 'meteor') out.push({ n: `${p.id}.meteor`, x: h.area.xMax + h.radius, z: h.area.zMax + h.radius });
      else if (h.type === 'vent') h.vents.forEach((v, i) => out.push({ n: `${p.id}.vent${i}`, x: Math.abs(v.x) + h.radius, z: Math.abs(v.z) + h.radius }));
      else if (h.type === 'bumper') h.items.forEach((v, i) => out.push({ n: `${p.id}.bumper${i}`, x: Math.abs(v.x) + h.radius, z: Math.abs(v.z) + h.radius }));
    }
  }
  return out;
}

/** 4번 항목: 골라인에서 잰 값 (L − v). */
function lineRefs(G) {
  const B = G.data.BALANCE, L = B.field.halfLength, C = B.pass.cross;
  const r = {
    'spawn.GK.x': L + B.field.spawn.GK.x,
    'defend.boxGuardX': L - B.ai.defend.boxGuardX,
    'cross.boxCentre.x': L - C.boxCentre.x, 'cross.boxReceiver.minX': L - C.boxReceiver.minX,
    'cross.clamp.minX': L - C.clamp.minX, 'cross.clamp.maxX': L - C.clamp.maxX,
    'ai.run.maxX': L - B.ai.run.maxX, 'special.ultimateMinX': L + B.special.ultimateMinX,
  };
  for (const [k, t] of Object.entries(C.targets)) r[`cross.targets.${k}.x`] = L - t.x;
  for (const k of ['near', 'far', 'edge']) r[`ai.box.${k}.x`] = L - B.ai.box[k].x;
  return r;
}

function playMatches(G) {
  const B = G.data.BALANCE, F = B.field, L = F.halfLength, W = F.halfWidth;
  const BALL_X = L + F.goal.depth + 0.5, BALL_Z = W + 0.5;
  const res = { bounds: 0, outTicks: 0, worst: '', matches: 0, goals: 0, errors: [] };
  const pitches = G.data.listPitches().map((p) => p.id);
  const teams = G.data.listTeams().map((t) => t.id);
  pitches.forEach((pitch, i) => {
    try {
      const m = G.sim.createMatch({ home: teams[i % teams.length], away: teams[(i + 3) % teams.length], pitch, seed: 101 + i, headless: true, humans: [], halfSeconds: MATCH_HALF });
      for (let t = 0; t < 40000 && m.phase !== 'ended'; t++) {
        G.sim.step(m, []);
        const b = m.ball;
        if (Math.abs(b.x) > BALL_X || Math.abs(b.z) > BALL_Z) { res.bounds++; if (!res.worst) res.worst = `${pitch} 공 (${b.x.toFixed(2)}, ${b.z.toFixed(2)})`; }
        for (const p of m.players) {
          if (p.state === 'out') continue;
          if (Math.abs(p.x) > L + OUT || Math.abs(p.z) > W + OUT) { res.outTicks++; if (!res.worst) res.worst = `${pitch} p${p.id} (${p.x.toFixed(2)}, ${p.z.toFixed(2)})`; }
        }
      }
      res.matches++;
      res.goals += m.score[0] + m.score[1];
    } catch (e) { res.errors.push(`${pitch}: ${e && e.message}`); }
  });
  return res;
}

export async function run(opts, ctx) {
  if (!registered) { register('data:text/javascript,' + encodeURIComponent(HOOKS), { data: { src: pathToFileURL(join(ctx.root, 'src')).href + '/' } }); registered = true; }
  let base = null;
  for (const [L0, W0] of SIZES) {
    const G = await loadSize(ctx.root, L0, W0);
    const F = G.data.BALANCE.field, L = F.halfLength, W = F.halfWidth;
    const tag = `${2 * L}×${2 * W}`;
    if (L !== L0 || W !== W0) { ctx.check(`${tag} size`, 'FAIL', `${L}/${W}`, `${L0}/${W0}`, `${tag} — BALANCE.field 가 ${L}/${W} (fieldsize 바꾸기 실패)`); continue; }

    // 1. 자리
    const bad = [];
    const list = spots(G);
    for (const [n, x, z] of list) {
      if (x !== null && x !== undefined && Math.abs(x) > L - IN + EPS) bad.push(`${n} x ${x.toFixed(2)}`);
      if (z !== null && z !== undefined && Math.abs(z) > W - IN + EPS) bad.push(`${n} z ${z.toFixed(2)}`);
    }
    ctx.check(`${tag} spots`, bad.length ? 'FAIL' : 'PASS', bad.length, 0, `${tag} 자리 ${list.length}개 (출발 · 킥오프 · 크로스 · 대형 · 수비 · 연습) 가 |x| ≤ ${L - IN}, |z| ≤ ${W - IN} — 밖 ${bad.length}${bad.length ? ': ' + bad.slice(0, 6).join(', ') : ''}`);

    // 2. 위험 요소
    const hb = [];
    const hz = hazardBoxes(G);
    for (const h of hz) {
      if (h.tide) { if (h.zMin < -W - EPS || h.zMax > W + EPS || h.zMax <= h.zMin) hb.push(`${h.n} z ${h.zMin}..${h.zMax}`); continue; }
      if (h.x > L - HZ + EPS || h.z > W - HZ + EPS) hb.push(`${h.n} (${h.x.toFixed(2)}, ${h.z.toFixed(2)})`);
    }
    ctx.check(`${tag} hazards`, hb.length ? 'FAIL' : 'PASS', hb.length, 0, `${tag} 위험 요소 ${hz.length}개 중심 ± 반지름이 |x| ≤ ${L - HZ}, |z| ≤ ${W - HZ} (밀물은 터치라인까지) — 밖 ${hb.length}${hb.length ? ': ' + hb.join(', ') : ''}`);

    // 3. 카메라
    const cb = [];
    const CMR = G.data.BALANCE.camera;
    const camX = (n, v) => { if (v + CAM > L + CAM_X + EPS) cb.push(`${n}.clampX ${v}`); };
    const camZ = (n, v) => { if (v + CAM > W + CAM_Z + EPS) cb.push(`${n}.clampZ ${v}`); };
    for (const [k, v] of Object.entries(CMR.views)) { camX(`${k}.own`, v.clampX.own); camX(`${k}.attack`, v.clampX.attack); camZ(`${k}.near`, v.clampZ.near); camZ(`${k}.far`, v.clampZ.far); }
    camX('target', CMR.target.clampX); camZ('target', CMR.target.clampZ);
    ctx.check(`${tag} camera`, cb.length ? 'FAIL' : 'PASS', cb.length, 0, `${tag} 카메라 clampX + ${CAM} ≤ ${L + CAM_X}, clampZ + ${CAM} ≤ ${W + CAM_Z} — 넘침 ${cb.length}${cb.length ? ': ' + cb.join(', ') : ''}`);

    // 4. 박스 기준 값
    const refs = lineRefs(G);
    if (L0 === 22) base = refs;
    else if (!base) ctx.check(`${tag} lineRefs`, 'FAIL', null, null, `${tag} 44 × 28 기준값이 없음`);
    if (base) {
      const db = [];
      for (const [k, v] of Object.entries(refs)) if (Math.abs(v - base[k]) > SAME) db.push(`${k} ${v.toFixed(2)} (44 × 28: ${base[k].toFixed(2)})`);
      ctx.check(`${tag} lineRefs`, db.length ? 'FAIL' : 'PASS', db.length, 0, `${tag} 골라인에서 잰 박스 기준 값 ${Object.keys(refs).length}개가 44 × 28 과 같음(±${SAME}) — 다름 ${db.length}${db.length ? ': ' + db.slice(0, 4).join(', ') : ''}`);
    }

    // 5. 경기
    const r = playMatches(G);
    const ok = r.bounds === 0 && r.outTicks === 0 && r.errors.length === 0;
    ctx.check(`${tag} matches`, ok ? 'PASS' : 'FAIL', r.bounds + r.outTicks + r.errors.length, 0,
      `${tag} 2분 경기 ${r.matches}판 (경기장 8곳, AI 대 AI, 골 ${r.goals}) — 경계 ${r.bounds} · 선수 밖(|x| > ${L + OUT} 또는 |z| > ${W + OUT}) ${r.outTicks}틱${r.worst ? ' — 처음: ' + r.worst : ''}${r.errors.length ? ' · 오류 ' + r.errors.join('; ') : ''}`);
  }
}
