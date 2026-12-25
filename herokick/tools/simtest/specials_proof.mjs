// 필살기 증명 (sim-specials 인수 검사): 몇 가지 필살기의 공 길 · 차는 틱 · 임팩트 사건 · 격돌 결과가
// GDD 9.2 · 9.3 · 9.7 · 9.8, BRIEF 5.1, ARCHITECTURE 10.2 · 14.5 의 식과 맞는지 진짜 시뮬(진짜 AI + 진짜 필살기)로 확인한다.
// 실행: node tools/simtest/specials_proof.mjs  (herokick 폴더에서. 실패가 있으면 종료 코드 1)
//
//   A  스파르타쿠스 「베수비오 분화탄」 (shot · blast · fire · overhead · flash) — 컷인 정지, 띄우기 궤적, 차는 틱 = L, 차는 점 Pc,
//      임팩트 히트스톱, 위력 S, 직선 비행과 속도, 몸에 맞을 때의 손실, 판정면의 격돌, G · Δ · 결과
//   B  「대파도」 great_wave (shot · curve · water) — S자 옆 흔들림 · 높이의 식, 진폭 A, 경로를 따른 속도
//   C  「트로이 목마의 선물」 trojan_horse_gift (shot · vanish · dark · 소환물) — 보이는 구간 → 사라짐 10 → 숨음 24 → 나타나는 점, 속도, 소환물의 세 박자
//   D  「영원한 피라미드」 eternal_pyramid (save · time) — 연타 격돌 → Δ ≤ 0 이면 시간 정지 45틱 캐치, Δ > 0 이면 골 또는 쳐냄
//   E  격돌 감사 — 필살 슛 넷(blast · curve · vanish · drop)과 필살 세이브 여덟(punch · wall · catch · time 각 둘) × 상대 7팀 × 8번,
//      경기마다 다른 시드: 모든 격돌의 G 를 9.7 · 9.8 의 식으로 다시 계산하고(위치 · 역동작은 공 · 골키퍼 · 가짜 자리의 z 에서),
//      결과가 확률의 받침 안에 있는지(9.8 의 바꿔 쓰기 포함), 골 수가 Σ 골 확률과 통계적으로 맞는지
//   F  필살 수비 규칙 (PLAY3 2.8) — 사람의 기력 비용 0.7 과 컴퓨터의 1, 범위 밖 거부(기력을 쓰지 않는다), 안내 칸 dOk · dCost · dWhy · dDist,
//      방벽의 자리 · 탈취 · 결과, 끌어당김의 힘 비교 없음, 필살 슛 앞의 방벽(weaken)
//
// 식의 값은 문서의 숫자를 그대로 적었다(BALANCE 와 다르면 그 자체가 실패로 나온다). PLAY3 가 바꾼 값(세이브 보너스 · 골 확률의 goalFrom ·
// 컷인 길이 · 빠르기 상한 · 숨는 틱 · 결과의 멈춤)은 그 스펙 3.3 대로 BALANCE 에서 읽는다.

import { loadData, listTeams, resolveTeam, heroSpecials, getSpecial, BALANCE } from '../../src/data/index.js';
import { makeSim } from '../../src/sim/core.js';
import * as ai from '../../src/sim/ai/index.js';
import * as specials from '../../src/sim/specials/index.js';
import { checkEvent, checkMatch } from '../schema.mjs';
import { tugLuck, tugStart, tugNow, tugEnd, tugWear, tugWorn } from '../../src/sim/specials/tug.js';

await loadData();
const sim = makeSim({ ai, specials });

const L = BALANCE.field.halfLength;          // 22
const PLANE = L - 1.2;                       // GDD 9.2: 골라인 1.2 m 앞의 판정면
const BR = BALANCE.ball.radius;
const TAU = Math.PI * 2;

let pass = 0; let fail = 0;
function check(name, ok, detail) {
  if (ok) pass++; else fail++;
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
}
const near = (a, b, eps = 1e-6) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= eps;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
const f3 = (v) => (Number.isFinite(v) ? v.toFixed(3) : String(v));

function teamOf(id) {
  for (const t of listTeams()) {
    const T = resolveTeam(t.id);
    if (T.ultimate === id) return t.id;
    for (const sl of T.slots) { const h = heroSpecials(sl.heroId); for (const k in h) if (h[k] && h[k].id === id) return t.id; }
  }
  return null;
}
const TEAMS = listTeams().map((t) => t.id);

/**
 * 필살기 시나리오(16장 debugScenario)를 돌리며 틱마다 상태를 적는다.
 * rows[i] = 그 틱이 끝난 뒤: tick, simTick, ball, cine, 사건, 선수 자리. rows[-1] 대신 pre = 첫 틱 앞.
 */
function trace(id, { seed = 1, full = false, away = null, maxTicks = 1500, tail = 40 } = {}) {
  const home = teamOf(id);
  const aw = away || TEAMS[(TEAMS.indexOf(home) + 1) % TEAMS.length];
  const m = sim.createMatch({ home, away: aw, seed, headless: !full, debug: true, humans: [], options: full ? { cutin: 'full', intro: false } : {} });
  sim.debugScenario(m, { type: 'special', id });
  const snap = () => ({
    tick: m.tick, simTick: m.simTick,
    ball: { x: m.ball.x, y: m.ball.y, z: m.ball.z, ts: m.ball.ts, hidden: !!m.ball.hidden, mode: m.ball.mode, owner: m.ball.owner, stage: m.ball.sp ? m.ball.sp.stage : null },
    cine: m.cine ? { kind: m.cine.kind, len: m.cine.len, t: m.cine.t } : null,
    pl: m.players.map((p) => ({ x: p.x, z: p.z, state: p.state })),
    evs: [],
  });
  const rows = [];
  const recs = new Map();
  const pre = snap();
  let schemaErrs = 0; let endTick = -1;
  for (let k = 0; k < maxTicks && m.phase !== 'ended'; k++) {
    sim.step(m, []);
    const r = snap();
    for (const ev of m.events) {
      r.evs.push(ev);
      const errs = checkEvent(ev, m);
      if (errs.length) { schemaErrs++; if (schemaErrs <= 3) console.log('    schema:', ev.type, errs.slice(0, 2).join('; ')); }
      if (ev.type === 'special' && ev.phase === 'end' && ev.id === id && endTick < 0) endTick = rows.length;
    }
    for (const R of m.spx.live) recs.set(R.rid, R);
    rows.push(r);
    if (endTick >= 0 && rows.length > endTick + tail) break;
  }
  const evs = rows.flatMap((r, i) => r.evs.map((ev) => ({ ...ev, _row: i })));
  const find = (pred) => evs.find(pred) || null;
  const rec = (pred) => { for (const R of recs.values()) if (pred(R)) return R; return null; };
  return { m, rows, pre, evs, find, rec, schemaErrs, home, away: aw };
}

/** GDD 9.7 의 위치 항: 공이 지나는 z 와 골키퍼 z 의 차. */
function posBonus(dz) { return dz <= 0.9 ? 6 : dz <= 2.2 ? 0 : -10; }
const TIMING = BALANCE.special.gkPrompt.bonus;                     // PLAY3 2.8 (GDD 9.7 의 표를 바꿨다)
const GOAL0 = BALANCE.special.clash.goalFrom;                      // PLAY3 2.10-4: −8 → −3
const FLT = BALANCE.special.flight;                                // PLAY3 2.7: 빠르기 상한 · 숨는 틱 · 결과의 멈춤
const CUTIN = BALANCE.special.cutin;
const CLB = BALANCE.special.clash;
const STRUGGLE = CLB.struggleTicks + CLB.settleTicks;                // 두드리는 틱 + 막대가 서 있는 틱 (2026-12-25)
const NOISE_MAX = CLB.tug.luck + CLB.tug.wornCut * CLB.tug.wornMax;  // 힘겨루기의 운 + 지친 골키퍼
const MATCHUP = {                                                  // GDD 9.8 표
  wall: { blast: 8, giant: 8, ground: 8, drop: -8, vanish: -8, curve: -8 },
  catch: { giant: -6 },
  punch: {}, time: {},
};

/** 9.2 의 위력 S 에서 난수를 뺀 값. */
function powerBase(power, d, shotStat, arch, ult, charge) {
  const f = clamp(1.10 - 0.012 * (d - 10), 0.80, 1.10);
  const bonus = (arch === 'drop' ? 6 : 0) + (arch === 'giant' ? 12 : 0) + (ult ? (BALANCE.special.ultimate.powerBonus || 0) : 0);
  return power * f + 1.5 * (shotStat - 5) + bonus + 5 * clamp(charge / 30, 0, 1);
}

/** 판정면에서의 결과가 9.7 · 9.8 의 분포에서 나올 수 있는가. 돌려주는 값: { ok, pGoal, pCatch } */
function resultAllowed(result, delta, saveArch, shotArch, ult) {
  // 두 필살기의 만남은 막대가 정한다 (specials/tug.js): 쏜 쪽이 더 많으면 골, 아니면 막는다. 시간 정지는 언제나 캐치
  if (saveArch && delta > 0) return { ok: result === 'goal', pGoal: 1, pCatch: 0 };
  if (saveArch === 'time') return { ok: result === 'catch', pGoal: 0, pCatch: 1 };
  const pGoal = saveArch ? 0 : clamp((delta - GOAL0) / 28, 0, 1);
  const pCatch = clamp((-delta - 2) / 18, 0, 1);
  const pParry = 1 - pGoal - pCatch;
  // 원래 결과 r 이 나올 수 있는가 → 고쳐 쓰는 규칙(9.7 · 9.8)을 거쳐 result 가 되는가
  const can = [];
  if (pGoal > 0) can.push('goal');
  if (pCatch > 0) can.push('catch');
  if (pParry > 1e-12) can.push('parry');
  const mapped = new Set();
  for (let r of can) {
    const alts = [r];
    if (r === 'parry' && saveArch === 'catch') alts.push('catch');       // 쳐냄의 50% 가 캐치
    for (let a of alts) {
      if (a === 'catch' && ((ult && !saveArch) || (shotArch === 'giant' && saveArch !== 'catch'))) a = 'parry';
      if (saveArch === 'wall' && a === 'catch') a = 'deadDrop';
      if (saveArch === 'punch' && a !== 'goal') { mapped.add('reflect'); mapped.add('perfectReflect'); continue; }
      mapped.add(a);
    }
  }
  let ok = mapped.has(result);
  if (saveArch === 'punch' && result !== 'goal') ok = ok && ((result === 'perfectReflect') === (delta <= -20));
  return { ok, pGoal, pCatch };
}

// ═════════════════════════════════════════════════════════════════════════════
console.log('A  스파르타쿠스 「베수비오 분화탄」 vesuvius_bomb — 컷인 ' + BALANCE.special.cutin.shot.first + ' · overhead · flash · blast (cutin full, seed 1)');
{
  const sp = getSpecial('vesuvius_bomb');
  check('데이터: shot · blast · fire · overhead · flash · power 66 · 기력 1',
    sp.kind === 'shot' && sp.archetype === 'blast' && sp.element === 'fire' && sp.choreo.launch === 'overhead' && sp.choreo.impact === 'flash' && sp.power === 66 && sp.cost === 1);
  // 14.5 의 표 (문서의 숫자)
  const OH = { lead: 42, at: [0.32, 2.02, -0.28], advance: 0, pre: 0, pop: 'lob' };
  const ch = BALANCE.special.choreo.launch.overhead;
  check('CHOREO.launch.overhead = 14.5 의 표 { lead 42, at [0.32, 2.02, −0.28], advance 0, pop lob }',
    ch.lead === OH.lead && ch.at.every((v, i) => v === OH.at[i]) && ch.advance === 0 && ch.pop === 'lob');

  const T = trace('vesuvius_bomb', { full: true });
  const { rows, find } = T;
  const cut = find((e) => e.type === 'special' && e.id === 'vesuvius_bomb' && e.phase === 'cutin');
  const wind = find((e) => e.type === 'special' && e.id === 'vesuvius_bomb' && e.phase === 'windup');
  const rel = find((e) => e.type === 'special' && e.id === 'vesuvius_bomb' && e.phase === 'release');
  const impGk = find((e) => e.type === 'special' && e.id === 'vesuvius_bomb' && e.phase === 'impact' && e.what === 'gk');
  const cs = find((e) => e.type === 'clash' && e.stage === 'start' && e.shotId === 'vesuvius_bomb');
  const cr = find((e) => e.type === 'clash' && e.stage === 'result' && e.shotId === 'vesuvius_bomb');
  const end = find((e) => e.type === 'special' && e.id === 'vesuvius_bomb' && e.phase === 'end');
  check('네 박자의 사건이 모두 나온다 (cutin → windup → release → impact(gk) → clash → end)', !!(cut && wind && rel && impGk && cs && cr && end));
  if (cut && wind && rel && impGk && cs && cr && end) {
    // 1 컷인
    check(`컷인: len = special.cutin.shot.first (${BALANCE.special.cutin.shot.first}), first, 원소 · 임팩트 · 발동 · 카메라가 사건에 실린다`,
      cut.len === BALANCE.special.cutin.shot.first && cut.first === true && cut.element === 'fire' && cut.impact === 'flash' && cut.launch === 'overhead' && cut.camera === 'orbit',
      `len ${cut.len}`);
    const frozen = rows.slice(cut._row + 1, wind._row).filter((r) => r.cine && r.cine.kind === 'cutin').length;
    check('컷인 동안 세계가 멈춘다: windup.tick − cutin.tick = len + 1, simTick 그대로, 정지 틱 = len',
      wind.tick - cut.tick === cut.len + 1 && wind.simTick === cut.simTick && frozen === cut.len,
      `Δtick ${wind.tick - cut.tick}, simTick ${cut.simTick}→${wind.simTick}, 정지 ${frozen}`);
    // 2 발동 동작
    const W = 20; const Lr = OH.lead;
    check('준비 동작: ticks = W = blast.windup 20, slow = W / L = 20/42 (10.2 launch)', wind.ticks === W && near(wind.slow, W / Lr, 1e-12), `ticks ${wind.ticks}, slow ${wind.slow}`);
    const by = rel.by;
    const C = rows[wind._row - 1].pl[by];                 // 준비 동작이 시작될 때 시전자의 자리 (정지 동안 그대로)
    const P0 = rows[wind._row - 1].ball;                  // 준비 동작이 시작될 때의 공
    let fx = wind.tx - C.x; let fz = wind.tz - C.z; const fn = Math.hypot(fx, fz); fx /= fn; fz /= fn;
    const lx = fz; const lz = -fx;
    const Pc = { x: C.x + lx * OH.at[0] + fx * OH.at[2], y: OH.at[1], z: C.z + lz * OH.at[0] + fz * OH.at[2] };
    const h = Math.max(0.3, 0.25 * OH.at[1]);
    let maxErr = 0;
    for (let k = 1; k < Lr; k++) {
      const r = rows[wind._row + k - 1];
      const v = k / Lr;
      const w = smooth(0.15, 1, v);
      const ex = lerp(P0.x, Pc.x, w); const ez = lerp(P0.z, Pc.z, w);
      const ey = Math.max(BR, lerp(P0.y, Pc.y, w) + h * 4 * w * (1 - w));
      maxErr = Math.max(maxErr, Math.hypot(r.ball.x - ex, r.ball.y - ey, r.ball.z - ez));
    }
    check(`띄우기 'lob' 궤적: 41 틱 모두 P = lerp(P0, Pc, w) + ŷ·h·4w(1−w), v = k/L (14.5)`, maxErr < 1e-6, `최대 오차 ${maxErr.toExponential(2)} m`);
    check('차는 틱: 준비 동작의 L 번째 실제 틱 (release.tick − windup.tick = L − 1 = 41, 세계 틱 42)',
      rel.tick - wind.tick === Lr - 1 && rel.simTick - wind.simTick === Lr, `Δtick ${rel.tick - wind.tick}, ΔsimTick ${rel.simTick - wind.simTick}`);
    const errPc = Math.hypot(rel.x - Pc.x, rel.y - Pc.y, rel.z - Pc.z);
    check('차는 점: release 의 x,y,z = Pc = 자리(1) + l·0.32 + ŷ·2.02 + f·(−0.28)', errPc < 1e-9,
      `Pc (${f3(Pc.x)}, ${f3(Pc.y)}, ${f3(Pc.z)}), 오차 ${errPc.toExponential(2)}`);
    // 3 임팩트
    const hs = BALANCE.feel.classes.special_release.hitStop;
    let still = 0; for (let i = rel._row + 1; i < rows.length && rows[i].simTick === rel.simTick; i++) still++;
    check(`임팩트: release 의 cls = special_release → 전체 히트스톱 ${hs} 틱 (세계가 정확히 ${hs} 실제 틱 멈춘다)`, rel.cls === 'special_release' && still === hs, `멈춘 틱 ${still}`);
    // 위력 S
    const shooter = T.m.players[by];
    const R = T.rec((q) => q.id === 'vesuvius_bomb');
    const Tg = { x: wind.tx, y: wind.ty, z: wind.tz };
    const d = Math.hypot(Tg.x - Pc.x, Tg.z - Pc.z);
    const base = powerBase(66, d, shooter.stats.shot, 'blast', false, R ? R.charge : 0);
    check('위력 S = 66·f(d) + 1.5·(슛 − 5) + 기 모으기 ± 6 (GDD 9.2)', Math.abs(rel.power - base) <= 6 + 1e-9, `d ${f3(d)} m, 식 ${f3(base)}, S ${f3(rel.power)}`);
    check('목표점: 골라인 위, 높이 aimY 1.2, 골키퍼 반대쪽 |z| = 1.8 (GDD 9.2 중립 조준)', near(Math.abs(Tg.x), L) && near(Tg.y, 1.2) && near(Math.abs(Tg.z), 1.8));
    // 4 비행: 직선 P(s) = p0 + (T − p0)s, 속도 34 + 0.1·66 = 40.6 → 상한 34 m/s (세계 시간)
    const v = Math.min(34 + 0.10 * 66, FLT.cap);
    const len3 = Math.hypot(Tg.x - Pc.x, Tg.y - Pc.y, Tg.z - Pc.z);
    let t = 0; let maxPath = 0; let maxLine = 0; let n = 0;
    const dir = Math.sign(Tg.x);
    for (let i = rel._row + 1; i <= cs._row; i++) {
      const r = rows[i];
      t += r.ball.ts;
      const s = Math.min(1, (t * v / 60) / len3);
      // 직선에서의 거리
      const ax = r.ball.x - Pc.x; const ay = r.ball.y - Pc.y; const az = r.ball.z - Pc.z;
      const ux = (Tg.x - Pc.x) / len3; const uy = (Tg.y - Pc.y) / len3; const uz = (Tg.z - Pc.z) / len3;
      const along = ax * ux + ay * uy + az * uz;
      maxLine = Math.max(maxLine, Math.hypot(ax - along * ux, ay - along * uy, az - along * uz));
      if (i < cs._row) { maxPath = Math.max(maxPath, Math.abs(along - s * len3)); n++; }
    }
    check('비행: 공은 언제나 Pc → T 직선 위 (blast, GDD 9.3)', maxLine < 1e-6, `직선에서 최대 ${maxLine.toExponential(2)} m`);
    check(`비행 속도: 개체 시간으로 ${v} m/s (34 + 0.10·power 를 상한 ${FLT.cap} 으로), 히트스톱 동안 멈춤`, maxPath < 1e-6, `${n} 틱, 최대 오차 ${maxPath.toExponential(2)} m`);
    const hitsP = T.evs.filter((e) => e.type === 'special' && e.id === 'vesuvius_bomb' && e.phase === 'impact' && e.what === 'player');
    let prev = rel.power; let lossOk = true;
    for (const e of hitsP) { if (!near(prev - e.powerLeft, 5, 1e-9)) lossOk = false; prev = e.powerLeft; }
    check(`경로 위의 상대: 한 명에 S −5 (blast 손실), impact{what:'player'} ${hitsP.length} 번`, lossOk && near(impGk.powerLeft, prev, 1e-9),
      hitsP.map((e) => f3(e.powerLeft)).join(' → '));
    const xPrev = rows[cs._row - 1].ball.x * dir; const xNow = rows[cs._row].ball.x * dir;
    check('판정면: 공이 x′ = L − 1.2 = 20.8 을 처음 넘는 틱에 impact{what:gk} 와 clash{start} 가 함께 나온다',
      impGk.tick === cs.tick && xPrev < PLANE && xNow >= PLANE - 1e-9 && near(impGk.x, rows[cs._row].ball.x),
      `x′ ${f3(xPrev)} → ${f3(xNow)}`);
    // 5 격돌
    const expLen = cs.struggle ? STRUGGLE : CLB.quickTicks;
    check(`격돌 정지: len = ${cs.struggle ? `연타 · 멈춘 막대 ${expLen}` : `짧은 정지 quickTicks ${expLen}`}, 정지 동안 세계 틱 그대로`,
      cs.len === expLen && cr.tick - cs.tick === cs.len + 1 && cr.simTick === cs.simTick, `saveId ${cs.saveId}, len ${cs.len}`);
    const gkp = rows[cs._row].pl[cs.gk];
    const gk = T.m.players[cs.gk];
    const P = R && R.data.clash ? R.data.clash.parts : null;
    if (P) {
      const pos = posBonus(Math.abs(gkp.z - rows[cs._row].ball.z));
      let G;
      if (!cs.saveId) G = 38 + 4 * gk.stats.defense + pos - P.readFail + P.noise;
      else {
        const S = T.rec((q) => q.id === cs.saveId && q.kind === 'save');
        const arch = getSpecial(cs.saveId).archetype;
        G = getSpecial(cs.saveId).power + 2 * (gk.stats.defense - 5) + TIMING[S.grade] + ((MATCHUP[arch] || {}).blast || 0) + P.noise
          + (arch !== 'catch' && arch !== 'time' ? pos : 0) + (arch === 'punch' ? 5 : 0);
      }
      const Sc = impGk.powerLeft;
      check(`G 를 9.7 의 식으로 다시 계산 (${cs.saveId ? '필살 세이브' : '필살기 없음: 38 + 4·수비 + 위치 − 역동작 ± 6'})`,
        near(R.data.clash.G, G, 1e-9) && P.readFail === 0 && P.pos === pos && Math.abs(P.noise) <= 6,
        `수비 ${gk.stats.defense}, 위치 ${pos}, 난수 ${f3(P.noise)} → G ${f3(G)}`);
      const delta = cs.saveId ? tugEnd(tugNow(tugStart(Sc - G, false), ...cr.mash)) * CLB.tug.toDelta : Sc - G;
      const al = resultAllowed(cr.result, delta, cs.saveId ? getSpecial(cs.saveId).archetype : null, 'blast', false);
      check('Δ = S − G 이고 결과가 확률의 받침 안 (골 clamp((Δ − goalFrom)/28) · 캐치 clamp((−Δ−2)/18))',
        near(cr.delta, delta, 1e-9) && al.ok, `S ${f3(Sc)} − G ${f3(G)} = Δ ${f3(delta)} → 골 ${(al.pGoal * 100).toFixed(0)}% · 캐치 ${(al.pCatch * 100).toFixed(0)}% → ${cr.result}`);
      const want = { catch: 'catch', goal: 'goal', parry: 'parry', deadDrop: 'catch', reflect: 'parry', perfectReflect: 'parry' }[cr.result];
      const follow = cr.result === 'goal' ? T.find((e) => e.type === 'goal' && e.special === 'vesuvius_bomb')
        : cr.result === 'catch' ? T.find((e) => e.type === 'catch' && e.gk === cs.gk && e.from === 'special')
          : T.find((e) => e.type === 'parry' || e.type === 'save');
      check(`결과가 세계에 그대로: special{end} reason · ${cr.result} 사건`, !!follow && (end.reason === cr.result || end.reason === want), `end.reason ${end.reason}`);
    } else check('격돌 기록 (R.data.clash)', false);
  }
  check('이 경기의 모든 사건이 9장 스키마에 맞다', T.schemaErrs === 0, `오류 ${T.schemaErrs}`);
}

// ═════════════════════════════════════════════════════════════════════════════
console.log('\nB  「대파도」 great_wave — curve (headless, seed 1)');
{
  const sp = getSpecial('great_wave');
  check('데이터: shot · curve · water · volley · power 72', sp.kind === 'shot' && sp.archetype === 'curve' && sp.element === 'water' && sp.choreo.launch === 'volley' && sp.power === 72);
  const T = trace('great_wave');
  const wind = T.find((e) => e.type === 'special' && e.id === 'great_wave' && e.phase === 'windup');
  const rel = T.find((e) => e.type === 'special' && e.id === 'great_wave' && e.phase === 'release');
  const cs = T.find((e) => e.type === 'clash' && e.stage === 'start' && e.shotId === 'great_wave');
  const cr = T.find((e) => e.type === 'clash' && e.stage === 'result' && e.shotId === 'great_wave');
  check('windup → release → clash 가 나온다', !!(wind && rel && cs && cr));
  if (wind && rel && cs && cr) {
    check('준비 동작: curve.windup 22, slow = 22 / volley.lead 42', wind.ticks === 22 && near(wind.slow, 22 / 42, 1e-12));
    check('차는 틱: release.simTick − windup.simTick = L = 42', rel.simTick - wind.simTick === 42);
    const p0 = { x: rel.x, y: rel.y, z: rel.z };
    const Tg = { x: wind.tx, y: wind.ty, z: wind.tz };
    const d = Math.hypot(Tg.x - p0.x, Tg.z - p0.z);
    const ux = (Tg.x - p0.x) / d; const uz = (Tg.z - p0.z) / d; const nx = -uz; const nz = ux;
    const A = clamp(0.22 * d, 2.5, 6.0);
    let sig = 0; let maxLat = 0; let maxY = 0; let n = 0; let t = 0;
    const ss = [];
    for (let i = rel._row + 1; i < cs._row; i++) {
      const r = T.rows[i];
      t += r.ball.ts;
      const ax = r.ball.x - p0.x; const az = r.ball.z - p0.z;
      const s = (ax * ux + az * uz) / d;          // 진행률 = 골 쪽으로 간 몫 (옆 흔들림은 n̂ 방향이라 섞이지 않는다)
      const lat = ax * nx + az * nz;
      if (!sig && Math.abs(lat) > 1e-3) sig = Math.sign(lat) * Math.sign(Math.sin(TAU * s));
      const latExp = sig * A * Math.sin(TAU * s) * (1 - 0.35 * s);
      const yExp = p0.y + (Tg.y - p0.y) * s + 1.6 * Math.sin(Math.PI * s);
      maxLat = Math.max(maxLat, Math.abs(lat - latExp));
      maxY = Math.max(maxY, Math.abs(r.ball.y - yExp));
      ss.push({ t, s }); n++;
    }
    check(`옆 흔들림 = σ·A·sin(2πs)·(1 − 0.35s), A = clamp(0.22·d, 2.5, 6) = ${f3(A)} m, σ = ${sig > 0 ? '+1' : '−1'} (GDD 9.3)`, sig !== 0 && maxLat < 1e-6, `${n} 틱, 최대 오차 ${maxLat.toExponential(2)} m`);
    check('높이 = y0 + (aimY − y0)·s + 1.6·sin(πs) (y0 = Pc 의 높이 — 14.5: 비행은 Pc 에서 시작)', maxY < 1e-6, `최대 오차 ${maxY.toExponential(2)} m`);
    // 경로를 따른 속도 27 + 0.08·72 = 32.76 m/s: 판정면까지의 경로 길이 / 걸린 세계 시간
    const sEnd = ss.length ? ss[ss.length - 1].s : 0; const tEnd = ss.length ? ss[ss.length - 1].t : 1;
    let arc = 0; const N = 4000;
    let px = p0.x; let py = p0.y; let pz = p0.z;
    for (let k = 1; k <= N; k++) {
      const s = (sEnd * k) / N;
      const lat = sig * A * Math.sin(TAU * s) * (1 - 0.35 * s);
      const x = p0.x + ux * d * s + nx * lat; const z = p0.z + uz * d * s + nz * lat;
      const y = p0.y + (Tg.y - p0.y) * s + 1.6 * Math.sin(Math.PI * s);
      arc += Math.hypot(x - px, y - py, z - pz); px = x; py = y; pz = z;
    }
    const vAvg = arc / (tEnd / 60); const vWant = 27 + 0.08 * 72;
    check('경로를 따른 속도 27 + 0.08·power = 32.76 m/s (±1%)', Math.abs(vAvg / vWant - 1) < 0.01, `경로 ${f3(arc)} m / ${f3(tEnd)} 틱 → ${f3(vAvg)} m/s`);
    const R = T.rec((q) => q.id === 'great_wave');
    const P = R && R.data.clash ? R.data.clash.parts : null;
    if (P) {
      const read = R.data.read !== false;
      const decoy = Tg.z + nz * sig * A * Math.sin(TAU * 0.75) * (1 - 0.35 * 0.75);   // 못 읽으면 aimZ + L(0.75)
      const zUsed = read ? T.rows[cs._row].pl[cs.gk].z : decoy;
      const pos = posBonus(Math.abs(zUsed - T.rows[cs._row].ball.z));
      check(`속임 슛: 역동작 ${read ? '0 (읽음)' : '−8 (못 읽음, 위치는 두 번째 굽이 바깥 aimZ + L(0.75) 로)'} · 위치 ${pos}`,
        P.readFail === (read ? 0 : 8) && P.pos === pos, `골키퍼 z ${f3(zUsed)}, 공 z ${f3(T.rows[cs._row].ball.z)}`);
    }
  }
  check('이 경기의 모든 사건이 9장 스키마에 맞다', T.schemaErrs === 0, `오류 ${T.schemaErrs}`);
}

// ═════════════════════════════════════════════════════════════════════════════
console.log('\nC  「트로이 목마의 선물」 trojan_horse_gift — vanish + 소환물 (headless, seed 1)');
{
  const sp = getSpecial('trojan_horse_gift');
  check('데이터: shot · vanish · dark · heel · freeze · 소환물 trojan_horse', sp.kind === 'shot' && sp.archetype === 'vanish' && sp.element === 'dark' && sp.choreo.launch === 'heel' && sp.choreo.impact === 'freeze' && !!sp.summon);
  const T = trace('trojan_horse_gift');
  const id = 'trojan_horse_gift';
  const wind = T.find((e) => e.type === 'special' && e.id === id && e.phase === 'windup');
  const rel = T.find((e) => e.type === 'special' && e.id === id && e.phase === 'release');
  const cs = T.find((e) => e.type === 'clash' && e.stage === 'start' && e.shotId === id);
  const impGk = T.find((e) => e.type === 'special' && e.id === id && e.phase === 'impact' && e.what === 'gk');
  check('windup → release → impact(gk) → clash 가 나온다', !!(wind && rel && cs && impGk));
  if (wind && rel && cs && impGk) {
    const p0 = { x: rel.x, y: rel.y, z: rel.z };
    const Tg = { x: wind.tx, y: wind.ty, z: wind.tz };
    const dir = Math.sign(Tg.x);
    check('조준: 언제나 구석 |aimZ| ≥ 1.2', Math.abs(Tg.z) >= 1.2 - 1e-9, `aimZ ${f3(Tg.z)}`);
    const fake = -Math.sign(Tg.z) * 2.0;
    const d = Math.hypot(Tg.x - p0.x, Tg.z - p0.z);
    const fd = Math.hypot(Tg.x - p0.x, fake - p0.z);
    const visLen = Math.min(0.9 * fd, Math.max(0.3 * d, 4.0));
    const vEnd = { x: p0.x + ((Tg.x - p0.x) / fd) * visLen, z: p0.z + ((fake - p0.z) / fd) * visLen };
    const tVis = (visLen / 30) * 60;
    const Rp = { x: dir * (L - 5.5), z: fake * 0.5 };
    const vB = Math.min(38 + 0.10 * 72, FLT.cap);
    const HID = 10 + FLT.hidden;                          // 흐려짐 10 + 숨음
    let t = 0; let maxVis = 0; let hidOk = true; let maxFin = 0; let nVis = 0; let nHid = 0; let wHid = 0; let nFin = 0; let firstFin = null;
    for (let i = rel._row + 1; i < cs._row; i++) {
      const r = T.rows[i];
      t += r.ball.ts;
      const hidExp = t >= tVis + 10 && t < tVis + HID;
      if (r.ball.hidden !== hidExp) hidOk = false;
      if (hidExp) { nHid++; wHid += r.ball.ts; }
      if (t < tVis) {
        const k = t / tVis;
        maxVis = Math.max(maxVis, Math.hypot(r.ball.x - lerp(p0.x, vEnd.x, k), r.ball.z - lerp(p0.z, vEnd.z, k)));
        nVis++;
      } else if (t >= tVis + HID) {
        const dist = (vB * (t - tVis - HID)) / 60;
        const L3 = Math.hypot(Tg.x - Rp.x, Tg.y - 1, Tg.z - Rp.z);
        const k = dist / L3;
        const ex = lerp(Rp.x, Tg.x, k); const ey = lerp(1, Tg.y, k); const ez = lerp(Rp.z, Tg.z, k);
        maxFin = Math.max(maxFin, Math.hypot(r.ball.x - ex, r.ball.y - ey, r.ball.z - ez));
        if (!firstFin) firstFin = { t, x: r.ball.x, z: r.ball.z };
        nFin++;
      }
    }
    check(`보이는 구간: 가짜 목표 z = ${fake} 쪽으로 max(0.3·d, 4 m) = ${f3(visLen)} m, 속도 30 m/s`, nVis > 0 && maxVis < 1e-6, `${nVis} 틱, 최대 오차 ${maxVis.toExponential(2)} m`);
    check(`사라짐 10 틱 → 숨음 ${FLT.hidden} 틱: ball.hidden 이 정확히 비행 시간 [tVis + 10, tVis + ${HID}) 에만 켜진다`, hidOk && Math.abs(wHid - FLT.hidden) <= 1, `숨은 세계 시간 ${f3(wHid)}틱 (실제 ${nHid}틱)`);      // PLAY3 2.7: 숨은 동안에도 세계가 느려서 실제 틱으로 세면 더 길다
    check(`나타나는 점: 골라인 5.5 m 앞 (x′ ${L - 5.5}), z = 가짜 z × 0.5 = ${fake * 0.5} 에서 T 까지 직선, 속도 38 + 0.1·72 를 상한으로 = ${f3(vB)} m/s`,
      nFin > 0 && maxFin < 1e-6, firstFin ? `처음 보인 틱 (${f3(firstFin.x)}, ${f3(firstFin.z)}), ${nFin} 틱, 최대 오차 ${maxFin.toExponential(2)} m` : '마지막 구간 없음');
    check(`임팩트 사건의 impact = 'freeze' (choreo.impact), 판정면에서 what = gk`, rel.impact === 'freeze' && impGk.impact === 'freeze' && impGk.tick === cs.tick);
    // 소환물: 준비 동작에 appear (C − f × 3.5), release 에 act, 끝에 leave (20.6)
    const app = T.find((e) => e.type === 'summon' && e.specialId === id && e.stage === 'appear');
    const act = T.find((e) => e.type === 'summon' && e.specialId === id && e.stage === 'act');
    const lv = T.find((e) => e.type === 'summon' && e.specialId === id && e.stage === 'leave');
    const spawn = T.find((e) => e.type === 'entSpawn' && e.specialId === id && e.entType === 'summonProp');
    const C = T.rows[wind._row - 1].pl[rel.by];
    let fx = Tg.x - C.x; let fz = Tg.z - C.z; const fn = Math.hypot(fx, fz); fx /= fn; fz /= fn;
    check('소환물: appear 는 windup 과 같은 틱 · 자리 C − f × 3.5 · entSpawn(summonProp)',
      !!app && !!spawn && app.tick === wind.tick && near(app.x, C.x - fx * 3.5, 1e-9) && near(app.z, clamp(C.z - fz * 3.5, -BALANCE.field.halfWidth, BALANCE.field.halfWidth), 1e-9) && spawn.ent === app.ent,
      app ? `(${f3(app.x)}, ${f3(app.z)})` : '');
    check('소환물: act 는 release 틱, leave 와 entEnd 가 뒤따른다', !!act && !!lv && act.tick === rel.tick && lv.tick > act.tick
      && !!T.find((e) => e.type === 'entEnd' && e.ent === (app && app.ent)));
    const R = T.rec((q) => q.id === id);
    const P = R && R.data.clash ? R.data.clash.parts : null;
    if (P) {
      const read = R.data.read !== false;
      const zUsed = read ? T.rows[cs._row].pl[cs.gk].z : fake;
      const pos = posBonus(Math.abs(zUsed - T.rows[cs._row].ball.z));
      check(`속임 슛: ${read ? '읽음 → 역동작 0' : '못 읽음 → 역동작 −8, 골키퍼는 가짜 목표 쪽 (위치 감점이 겹친다)'} · 위치 ${pos}`, P.readFail === (read ? 0 : 8) && P.pos === pos);
    }
  }
  check('이 경기의 모든 사건이 9장 스키마에 맞다', T.schemaErrs === 0, `오류 ${T.schemaErrs}`);
}

// ═════════════════════════════════════════════════════════════════════════════
console.log('\nD  「영원한 피라미드」 eternal_pyramid — save:time (cutin full)');
{
  const sp = getSpecial('eternal_pyramid');
  check('데이터: save · time · light · 소환물 great_pyramid', sp.kind === 'save' && sp.archetype === 'time' && !!sp.summon);
  // 상대를 돌려 가며 Δ ≤ 0 (캐치) 와 Δ > 0 인 경우를 하나씩 찾는다
  const seen = { catch: false, over: false };
  for (const seed of [1, 2, 3, 4]) for (const away of TEAMS) {
    if (away === teamOf('eternal_pyramid') || (seen.catch && seen.over)) continue;
    const T = trace('eternal_pyramid', { seed, full: true, away, tail: 80 });
    const cutS = T.find((e) => e.type === 'special' && e.id === 'eternal_pyramid' && e.phase === 'cutin');
    const cs = T.find((e) => e.type === 'clash' && e.stage === 'start' && e.saveId === 'eternal_pyramid');
    const cr = T.find((e) => e.type === 'clash' && e.stage === 'result' && e.saveId === 'eternal_pyramid');
    if (!cs || !cr) continue;
    const R = T.rec((q) => q.id === cs.shotId);
    const S = T.rec((q) => q.id === 'eternal_pyramid');
    const P = R && R.data.clash ? R.data.clash.parts : null;
    if (!P || !S) continue;
    const kind = cr.delta <= 0 ? 'catch' : 'over';
    if (seen[kind]) continue;
    seen[kind] = true;
    console.log(`  · 상대 ${away}: ${cs.shotId} 대 eternal_pyramid`);
    const shotCut = T.find((e) => e.type === 'special' && e.id === cs.shotId && e.phase === 'cutin');
    // PLAY3 2.7: 세이브는 비행을 끊지 않고 띠로만 알리고, 두 영웅의 그림은 만나는 순간에 선다 (전에는 비행 중에 세이브 컷인 24)
    check(`비행을 끊지 않는다: 슛 컷인 ${CUTIN.shot.first} → 준비 · 비행(세이브는 띠) → 반반 그림 ${FLT.split.normal} + 연타 격돌 ${CLB.struggleTicks} + 멈춘 막대 ${CLB.settleTicks} (10.3 · PLAY3 2.7)`,
      !!shotCut && !!cutS && shotCut.len === CUTIN.shot.first && shotCut.tick < cutS.tick && cutS.tick < cs.tick && cutS.len === 0 && cutS.band >= CUTIN.bandMin && cs.struggle === true && cs.split === FLT.split.normal && cs.len === FLT.split.normal + STRUGGLE,
      `컷인 ${shotCut && shotCut.tick} / 띠 ${cutS && cutS.tick} (${cutS && cutS.band}틱), 격돌 ${cs.tick} len ${cs.len}`);
    const gk = T.m.players[cs.gk];
    const G = 72 + 2 * (gk.stats.defense - 5) + TIMING[S.grade] + P.noise;   // 위치 · 역동작 · 읽기 무시, 상성 없음 (9.8)
    const Sc = R.data.clash.S;
    check(`G = 72 + 2·(수비 − 5) + 타이밍(${S.grade}) ± 운 — 위치 · 역동작은 더하지 않는다`, near(R.data.clash.G, G, 1e-9) && Math.abs(P.noise) <= NOISE_MAX,
      `G ${f3(G)}, S ${f3(Sc)} (연타 ${cr.mash[0]}:${cr.mash[1]}), Δ ${f3(cr.delta)}`);
    const al = resultAllowed(cr.result, cr.delta, 'time', getSpecial(cs.shotId).archetype, false);
    check(`막대 ${cr.delta <= 0 ? '막는 쪽 → 언제나 캐치' : '쏜 쪽 → 언제나 골'}: ${cr.result}`, near(cr.delta, tugEnd(tugNow(tugStart(Sc - G, R.ult), ...cr.mash)) * CLB.tug.toDelta, 1e-9) && al.ok);
    if (cr.result === 'catch') {
      const r0 = T.rows[cr._row];
      const stops = T.rows.slice(cr._row).filter((r) => r.cine && r.cine.kind === 'timestop');
      const endRow = cr._row + stops.length;              // 결과의 틱이 정지의 첫 틱 (t = 1)
      const endEvs = T.rows[endRow] ? T.rows[endRow].evs : [];
      const shotEnd = endEvs.find((e) => e.type === 'special' && e.id === cs.shotId && e.phase === 'end');
      const saveEnd = endEvs.find((e) => e.type === 'special' && e.id === 'eternal_pyramid' && e.phase === 'end');
      check('시간 정지: 격돌 결과의 틱에 곧바로 timestop 정지 45 틱이 이어지고 그동안 세계 틱 그대로',
        !!r0.cine && r0.cine.kind === 'timestop' && r0.cine.len === 45 && stops.length === 45 && stops.every((r) => r.simTick === r0.simTick),
        `정지 ${stops.length} 틱`);
      const er = T.rows[endRow];
      // PLAY3 2.7: '막아냈다' 는 판정이 난 틱에 말한다 (전에는 45틱의 시간 정지가 끝난 뒤라 결과 글자가 늦었다)
      check('판정이 난 틱: save{kind:special} 과 두 필살기의 specialResult 가 바로 나온다',
        r0.evs.some((e) => e.type === 'save' && e.gk === cs.gk && e.kind === 'special') && r0.evs.filter((e) => e.type === 'specialResult').length === 2 && !endEvs.some((e) => e.type === 'save' || e.type === 'specialResult'));
      check('정지가 끝나는 틱: catch{from:special}, 슛 end = catch, 세이브 end = done, 골키퍼가 공을 든다 (gkHold)',
        !!endEvs.find((e) => e.type === 'catch' && e.gk === cs.gk)
        && shotEnd && shotEnd.reason === 'catch' && saveEnd && saveEnd.reason === 'done' && er.ball.owner === cs.gk && er.pl[cs.gk].state === 'gkHold');
      check('골키퍼는 정지 속을 걸어 공 앞까지 간다 (공과 0.6 m 안)', Math.hypot(er.pl[cs.gk].x - cs.x, er.pl[cs.gk].z - cs.z) < 0.6,
        `골키퍼 (${f3(er.pl[cs.gk].x)}, ${f3(er.pl[cs.gk].z)}), 공 (${f3(cs.x)}, ${f3(cs.z)})`);
      check(`결과를 멈춰 보여 주는 ${FLT.resultStop}틱은 시간 정지가 끝난 뒤에 건다 (화면 있는 실행 = 없는 실행)`,
        T.rows.slice(endRow + 1, endRow + 1 + FLT.resultStop).every((r) => r.simTick === er.simTick) && T.rows[endRow + 1 + FLT.resultStop].simTick > er.simTick);
    } else {
      check('시간 정지는 캐치에만: 이 격돌 뒤에는 timestop 이 없다', !T.rows.slice(cr._row, cr._row + 50).some((r) => r.cine && r.cine.kind === 'timestop'));
    }
    const app = T.find((e) => e.type === 'summon' && e.specialId === 'eternal_pyramid' && e.stage === 'appear');
    const act = T.find((e) => e.type === 'summon' && e.specialId === 'eternal_pyramid' && e.stage === 'act');
    const lv = T.find((e) => e.type === 'summon' && e.specialId === 'eternal_pyramid' && e.stage === 'leave');
    check('소환물(피라미드): appear(세이브 준비) → act(격돌 시작) → leave', !!app && !!act && !!lv && app.tick <= act.tick && act.tick === cs.tick && lv.tick >= cr.tick);
    check('이 경기의 모든 사건이 9장 스키마에 맞다', T.schemaErrs === 0, `오류 ${T.schemaErrs}`);
  }
  check('Δ ≤ 0 인 경우와 Δ > 0 인 경우를 모두 보았다', seen.catch && seen.over);
}

// ═════════════════════════════════════════════════════════════════════════════
console.log('\nE  격돌 감사 — 필살기 12 × 상대 7팀 × 8번 (경기마다 다른 시드, headless)');
{
  // 필살 슛 넷 (blast · curve · vanish · drop) + 필살 세이브 여덟 (punch 2 · wall 2 · catch 2 · time 2 — 상대 공격수의 필살 슛과 맞선다)
  const IDS = ['vesuvius_bomb', 'great_wave', 'trojan_horse_gift', 'cheomseongdae_meteor',
    'gwiju_whirlwind', 'bear_sumo_palm', 'great_wall_save', 'twelve_paladins', 'nelson_touch', 'molon_labe', 'eternal_pyramid', 'meditations_stillness'];
  let n = 0; let gBad = 0; let rBad = 0; let posBad = 0; let goals = 0; let expGoals = 0; let varGoals = 0; let nonTime = 0;
  const bySave = {}; const results = {};
  const bad = [];
  let runNo = 0;
  for (const id of IDS) {
    const home = teamOf(id);
    for (let k = 1; k <= 8; k++) {
      for (const away of TEAMS) {
        if (away === home) continue;
        // 경기마다 다른 시드 — 같은 시드면 난수 열이 같아 격돌의 r 이 겹친다 (통계 검사가 독립이어야 한다)
        const seed = 1000 + (++runNo) * 7919;
        const T = trace(id, { seed, away, tail: 5, maxTicks: 1200 });
        const cs = T.find((e) => e.type === 'clash' && e.stage === 'start');
        const cr = T.find((e) => e.type === 'clash' && e.stage === 'result');
        if (!cs || !cr) continue;
        const R = T.rec((q) => q.id === cs.shotId && (q.kind === 'shot' || q.kind === 'ultimate'));
        if (!R || !R.data.clash) continue;
        const P = R.data.clash.parts;
        const gk = T.m.players[cs.gk];
        const shotSp = getSpecial(cs.shotId);
        const arch = shotSp.archetype;
        const S = cs.saveId ? T.rec((q) => q.id === cs.saveId && q.kind === 'save') : null;
        const saveArch = cs.saveId ? getSpecial(cs.saveId).archetype : null;
        n++;
        bySave[saveArch || '없음'] = (bySave[saveArch || '없음'] || 0) + 1;
        results[cr.result] = (results[cr.result] || 0) + 1;
        // 위치: 읽었으면 골키퍼 z, 못 읽었으면 가짜 자리 (curve 는 aimZ + L(0.75), vanish 는 가짜 목표 z) — split 은 고른 공
        const read = R.data.read !== false;
        let zUsed = T.rows[cs._row].pl[cs.gk].z;
        if (!read && arch === 'vanish') zUsed = -Math.sign(R.data.tz) * 2.0;
        if (!read && arch === 'curve') {
          const rel = T.find((e) => e.type === 'special' && e.id === cs.shotId && e.phase === 'release');
          const d = Math.hypot(R.data.tx - rel.x, R.data.tz - rel.z);
          const A = clamp(0.22 * d, 2.5, 6); const nz = (R.data.tx - rel.x) / d;
          // σ 는 처음 흔들린 쪽에서
          let sig = 0;
          for (let i = rel._row + 1; i < cs._row && !sig; i++) {
            const r = T.rows[i]; const ux = (R.data.tx - rel.x) / d; const uz = (R.data.tz - rel.z) / d;
            const ax = r.ball.x - rel.x; const az = r.ball.z - rel.z; const lat = ax * -uz + az * ux; const s = (ax * ux + az * uz) / d;
            if (Math.abs(lat) > 1e-3) sig = Math.sign(lat) * Math.sign(Math.sin(TAU * s));
          }
          zUsed = R.data.tz + nz * sig * A * Math.sin(TAU * 0.75) * (1 - 0.35 * 0.75);
        }
        if (!read && arch === 'zigzag') {
          // 못 읽으면 마지막 꺾이는 점 w₃ = p0 + û·d·¾ + n̂·(−1)³·σ·B 쪽 (GDD 9.3), B = clamp(0.16·d, 2, 4.5), σ 는 첫 구간이 휜 쪽의 반대
          const rel = T.find((e) => e.type === 'special' && e.id === cs.shotId && e.phase === 'release');
          const d = Math.hypot(R.data.tx - rel.x, R.data.tz - rel.z);
          const ux = (R.data.tx - rel.x) / d; const uz = (R.data.tz - rel.z) / d;
          const B = clamp(0.16 * d, 2.0, 4.5);
          let sig = 0;
          for (let i = rel._row + 1; i < cs._row && !sig; i++) {
            const r = T.rows[i]; const lat = (r.ball.x - rel.x) * -uz + (r.ball.z - rel.z) * ux;
            if (Math.abs(lat) > 1e-3) sig = -Math.sign(lat);
          }
          zUsed = rel.z + uz * d * 0.75 + ux * -sig * B;
        }
        const pos = posBonus(Math.abs(zUsed - T.rows[cs._row].ball.z));
        if ((arch !== 'split' && P.pos !== pos) || P.readFail !== (read ? 0 : 8)) {
          posBad++;
          if (bad.length < 8) bad.push(`${id} seed ${seed} ${away}: ${cs.shotId} ${arch} read ${read} pos ${P.pos} ≠ ${pos} (z ${f3(zUsed)} / 공 ${f3(T.rows[cs._row].ball.z)})`);
        }
        let G;
        if (!S) G = 38 + 4 * gk.stats.defense + P.pos - P.readFail + P.noise;
        else {
          G = getSpecial(cs.saveId).power + 2 * (gk.stats.defense - 5) + TIMING[S.grade] + ((MATCHUP[saveArch] || {})[arch] || 0) + P.noise;
          if (saveArch !== 'catch' && saveArch !== 'time') G += P.pos;
          if (saveArch !== 'time') G -= P.readFail;
          if (saveArch === 'punch') G += 5;
        }
        const impGk = T.find((e) => e.type === 'special' && e.id === cs.shotId && e.phase === 'impact' && e.what === 'gk');
        const Sc = (impGk ? impGk.powerLeft : R.data.clash.S);
        const wantD = S ? tugEnd(tugNow(tugStart(Sc - G, R.ult), ...cr.mash)) * CLB.tug.toDelta : Sc - G;
        const okG = near(R.data.clash.G, G, 1e-9) && Math.abs(P.noise) <= (S ? NOISE_MAX : 6) && near(Sc, R.data.clash.S, 1e-9) && near(cr.delta, wantD, 1e-9)
          && (!S || (TIMING[S.grade] != null && cr.mash.every((v) => v >= 0 && v <= CLB.mashMax))) && (cs.struggle === !!S);
        if (!okG) { gBad++; if (bad.length < 5) bad.push(`${id} seed ${seed} ${away}: G ${f3(R.data.clash.G)} ≠ ${f3(G)}`); }
        const al = resultAllowed(cr.result, cr.delta, saveArch, arch, R.ult);
        if (!al.ok) { rBad++; if (bad.length < 5) bad.push(`${id} seed ${seed} ${away}: Δ ${f3(cr.delta)} → ${cr.result}`); }
        if (!S) {      // 필살 세이브와의 만남은 막대가 정한다 (I 절). 여기서는 맨손의 굴림만 센다
          nonTime++;
          // 고쳐 쓰는 규칙에 골은 없다 — 골 확률은 그대로 pGoal
          expGoals += al.pGoal; varGoals += al.pGoal * (1 - al.pGoal);
          if (cr.result === 'goal') goals++;
        }
      }
    }
  }
  for (const b of bad) console.log('    ', b);
  console.log(`    격돌 ${n} 번 — 세이브: ${Object.entries(bySave).map(([k, v]) => `${k} ${v}`).join(', ')} / 결과: ${Object.entries(results).map(([k, v]) => `${k} ${v}`).join(', ')}`);
  check('격돌이 충분히 나왔다 (≥ 500) · 세이브 원형 넷이 모두 나왔다', n >= 500 && ['punch', 'wall', 'catch', 'time'].every((k) => bySave[k] > 0), `${n}`);
  check('모든 격돌의 G 가 9.7 · 9.8 의 식 (세이브 power + 2·(수비 − 5) + 타이밍 + 위치 + 상성 − 역동작 ± 운 / 38 + 4·수비 …) 과 같다', gBad === 0, `틀림 ${gBad}`);
  check('위치 항 (0.9 m +6 / 2.2 m 0 / −10) 과 역동작 −8 이 공 · 골키퍼(또는 가짜 자리)의 z 와 맞다', posBad === 0, `틀림 ${posBad}`);
  check('모든 결과가 확률의 받침 안 (필살 세이브: 막대가 쏜 쪽이면 골, 아니면 막음. 맨손: 골 · 캐치 · 쳐냄. 9.8 의 바꿔 쓰기)', rBad === 0, `틀림 ${rBad}`);
  const sd = Math.sqrt(Math.max(varGoals, 1e-9));
  check(`골 수가 Σ clamp((Δ − ${GOAL0})/28) 와 통계적으로 맞다 (±3.5σ)`, Math.abs(goals - expGoals) <= 3.5 * sd,
    `맨손의 격돌 ${nonTime} 번: 기대 ${expGoals.toFixed(1)} ± ${sd.toFixed(1)}, 실제 ${goals}`);
}

// ═════════════════════════════════════════════════════════════════════════════
console.log('\nF  필살 수비 규칙 (PLAY3 2.8)');
{
  const DF = BALANCE.special.defense;
  const COST = BALANCE.ki.cost.defenseSpecial;
  /** 사람(human) 이 조종하는 시전자가 공 가진 상대에게서 dist m 떨어진 장면. s 를 press 번째 틱에 누른다. ki = 시전자의 기력 */
  const scene = (id, { human = true, dist = 5, ki = 0.75, ticks = 200, stick = null, seed = 3, before = null } = {}) => {
    const home = teamOf(id);
    const away = TEAMS[(TEAMS.indexOf(home) + 1) % TEAMS.length];
    const m = sim.createMatch({ home, away, pitch: 'grass', seed, headless: true, debug: true, humans: human ? [{ team: 0, device: 'script' }] : [{ team: 1, device: 'script' }], options: { autoSwitch: 'off' } });
    const N = sim.neutralInput();
    for (let i = 0; i < 400 && m.phase !== 'play'; i++) sim.step(m, [N]);
    const p = m.players.find((q) => q.team === 0 && q.d.sp && q.d.sp.defense === id);
    const c = m.players[8];
    const spots = { 1: [-16, -8], 2: [-16, 8], 3: [-18, 4], 4: [-18, -4], 6: [12, -8], 7: [12, 8], 9: [14, 0] };
    for (const k in spots) if (+k !== p.id) sim.debugScenario(m, { type: 'place', player: +k, x: spots[k][0], z: spots[k][1], yaw: 0 });
    sim.debugScenario(m, { type: 'place', player: c.id, x: 2, z: 0, yaw: -Math.PI / 2 });
    sim.debugScenario(m, { type: 'place', player: p.id, x: 2 - dist, z: 0, yaw: Math.PI / 2 });
    sim.debugScenario(m, { type: 'give', player: c.id });
    const T = m.teams[human ? 0 : 1];
    for (const q of m.players) q.ctrl = -1;
    const me = human ? p : c;
    me.ctrl = T.human; T.ctrl = me.id;
    sim.step(m, [N]);
    for (const q of m.players) q.ki = 0;
    p.ki = ki; m.protect = null;
    if (before) before(m, p, c);
    const out = { m, p, c, denied: [], res: [], evs: [], ki0: p.ki, hint: null };
    for (let i = 0; i < ticks; i++) {
      const cmd = sim.neutralInput();
      if (human && i >= 1 && i < 4) cmd.s = true;
      if (stick) { cmd.mx = stick[0]; cmd.mz = stick[1]; }
      sim.step(m, [cmd]);
      if (i === 0) out.hint = m.teams[0].hint ? { ...m.teams[0].hint } : null;
      if (i === 4) out.ki1 = p.ki;
      for (const e of m.events) {
        out.evs.push({ ...e, at: i });
        if (e.type === 'specialDenied' && e.by === p.id) out.denied.push(e.reason);
        if (e.type === 'specialResult' && e.id === id) out.res.push({ ...e, at: i });
      }
    }
    return out;
  };
  const ids = {};
  for (const t of listTeams()) for (const sl of resolveTeam(t.id).slots) { const d = heroSpecials(sl.heroId).defense; if (d) (ids[d.archetype] ||= []).push(d.id); }
  for (const arch of Object.keys(ids)) {
    const id = ids[arch][0];
    const a = scene(id);
    check(`${arch} ${id}: 기력 0.75 의 사람이 5 m 앞의 상대에게 쓸 수 있다 (안내 dOk · dCost ${COST})`,
      a.denied.length === 0 && a.res.length === 1 && a.hint && a.hint.s === 'spDefense' && a.hint.dOk === true && a.hint.dCost === COST && a.hint.dWhy === null && near(a.hint.dDist, 5, 0.6),
      `거부 ${a.denied.join() || '없음'}, 결과 ${a.res.map((e) => e.result).join()}, 안내 ${a.hint && `${a.hint.s} ${a.hint.dOk} ${a.hint.dCost} ${a.hint.dWhy} ${f3(a.hint.dDist)}`}`);
    check(`${arch}: 비용 ${COST} 만 쓴다`, near(a.ki0 - a.ki1, COST, 0.02), `${f3(a.ki0)} → ${f3(a.ki1)}`);
    const low = COST - 0.05; const poor = scene(id, { ki: low, ticks: 20 });      // 값보다 0.05 모자란 기력 (값이 .7 이던 때의 .65 와 같은 사이)
    check(`${arch}: 기력 ${low.toFixed(2)} 이면 거부 'ki'`, poor.denied.includes('ki') && poor.hint.dOk === false && poor.hint.dWhy === 'ki', `${poor.denied} / ${poor.hint && poor.hint.dWhy}`);
    const far = scene(id, { dist: DF[arch].range + 3, ki: 1.5, ticks: 20 });
    check(`${arch}: ${DF[arch].range + 3} m 밖이면 거부 'range', 기력은 그대로`, far.denied.includes('range') && far.ki1 >= far.ki0 - 1e-9 && far.hint.dWhy === 'range' && far.hint.dDist > DF[arch].range,
      `${far.denied} ki ${f3(far.ki0)} → ${f3(far.ki1)}, dDist ${far.hint && f3(far.hint.dDist)}`);
  }
  // 컴퓨터는 1 칸 그대로
  const aiM = scene(ids.freeze[0], { human: false, ki: 0.9, ticks: 1 });
  const can = specials.canUseSpecial(aiM.m, aiM.p, 'defense');
  check('컴퓨터가 조종하는 선수의 비용은 1 (기력 0.9 면 못 쓴다)', can.ok === false && can.reason === 'ki' && can.cost === 1, `${can.reason} ${can.cost}`);
  // 끌어당김: 힘 10 의 상대, 수비 1 의 시전자
  const pull = scene(ids.pull[0], { before: (m, p, c) => { c.stats.power = 10; p.stats.defense = 1; } });
  check('pull: 힘 비교가 없다 (힘 10 대 수비 1 에서도 공을 뺏는다)', pull.res.length === 1 && pull.res[0].result === 'steal' && pull.res[0].victim === pull.c.id, pull.res.map((e) => e.result).join());
  // 스틱을 반대쪽으로 밀고 써도 60° 안이면 상대를 겨냥한다
  const slant = scene(ids.shock[0], { stick: [0.5, 0.86] });
  check('스틱이 상대에게서 60° 벗어나도 상대를 겨냥한다', slant.res.length === 1 && slant.res[0].ok && slant.res[0].victim === slant.c.id, slant.res.map((e) => e.result).join());
  // 방벽: 상대의 앞길에 서고, 닿은 상대는 넘어지고 공은 우리에게
  const wall = scene(ids.wall[0]);
  const w = wall.evs.find((e) => e.type === 'entSpawn' && e.entType === 'wall');
  const r = wall.res[0];
  const kd = wall.evs.find((e) => e.type === 'knockdown' && e.victim === wall.c.id);
  check('wall: 상대와 시전자 사이에 서고, 닿은 상대가 넘어지고, 결과는 steal (victim = 그 상대) 하나', !!w && !!kd && wall.res.length === 1 && r.result === 'steal' && r.victim === wall.c.id,
    `벽 ${w ? f3(w.x) : '-'} · 결과 ${wall.res.map((e) => `${e.result}@${e.at}`).join()}`);
}

// ═════════════════════════════════════════════════════════════════════════════
console.log('\nG  슈퍼세이브 뒤의 다시 보기 창 (options.saveReplay, specials/saveview.js)');
{
  const V = BALANCE.special.saveReplay;
  const run = (options, pressAt, key = 'a', scheme = undefined, side = 5, hold = 1) => {
    const m = sim.createMatch({ home: 'kor', away: 'fra', seed: 5, debug: true, humans: [{ team: 0, device: 'script' }], options, ...(scheme ? { controlScheme: scheme } : {}) });
    const N = sim.neutralInput();
    for (let i = 0; i < 900 && m.phase !== 'play'; i++) sim.step(m, [{ ...N, a: i % 30 === 0 }]);
    for (let i = 0; i < 5; i++) sim.step(m, [N]);
    const gk = m.players[side]; const inward = side === 5 ? m.teams[1].dir : m.teams[0].dir;
    // 골키퍼 앞에 천천히 구르는 공 → 스스로 잡는다
    for (const p of m.players) if (p !== gk) sim.debugScenario(m, { type: 'place', player: p.id, x: (p.team === 0 ? -1 : 1) * (4 + p.id), z: p.id % 2 ? 9 : -9, yaw: 0 });
    sim.debugScenario(m, { type: 'ball', x: gk.x + 3 * inward, y: 0.11, z: gk.z, vx: -4 * inward, vy: 0, vz: 0 });
    for (let i = 0; i < 200 && gk.state !== 'gkHold'; i++) sim.step(m, [N]);
    const held = gk.state;
    m.core.superSave = { gk: gk.id, tick: m.tick, simTick: m.simTick };
    let from = -1; let n = 0; let st0 = 0; let st1 = 0; const t0 = m.simTick; let req = null; let left = 0;
    for (let i = 0; i < 400; i++) {
      const open = !!m.cine && m.cine.kind === 'replay';
      if (open && m.cine.t + 1 === pressAt) left = hold;
      sim.step(m, [{ ...N, [key]: left > 0 }]); if (left > 0) left--;
      if (open || (m.cine && m.cine.kind === 'replay')) req = req || m.core.gkReq[0];
      if (m.cine && m.cine.kind === 'replay' && m.cine.t > 0) { if (from < 0) { from = m.simTick - t0; st0 = m.simTick; } n++; st1 = m.simTick; }
    }
    return { held, from, n, still: st0 === st1, req };
  };
  const on = run({ saveReplay: true }, -1);
  check(`켬: 골키퍼가 공을 잡고 있으면 ${V.waitTicks}틱 뒤 ${V.ticks}틱의 창, 그동안 세계는 멈춘다`, on.held === 'gkHold' && on.from >= V.waitTicks && on.from <= V.waitTicks + 1 && on.n === V.ticks && on.still, JSON.stringify({ ...on, req: undefined }));
  const sk = run({ saveReplay: true }, V.skipAfter + 5);
  check(`${V.skipAfter}틱 뒤에 버튼을 누르면 끝난다`, sk.n === V.skipAfter + 5, `${sk.n} 틱`);
  // 날것의 누름으로 센다: 축구게임식은 A · B 를 선수 바꾸기 · 타격 · 골키퍼의 던지기로 풀어 써서 선수의 hold 에 남지 않는다. 그 누름이 우리 골키퍼의 던지기 · 차기로 새지도 않는다
  for (const scheme of ['football', 'classic']) for (const side of [5, 0]) for (const key of ['a', 'b', 'c', 's']) {
    const at = V.skipAfter + 5; const r = run({ saveReplay: true }, at, key, scheme, side); const early = run({ saveReplay: true }, V.skipAfter - 10, key, scheme, side, 40);
    check(`${scheme} · ${side ? '상대' : '우리'} 골키퍼 · ${key.toUpperCase()}: 누르면 끝나고, 일찍 눌러 쥐고 있으면 끝나지 않는다`, r.held === 'gkHold' && r.n === at && !r.req && early.n === V.ticks && !early.req, `${r.n} · ${early.n} 틱${r.req || early.req ? ' · 골키퍼 ' + (r.req || early.req) : ''}`);
  }
  const off = run({}, -1);
  check('기본(끔): 창이 없다', off.n === 0);
}

// ═════════════════════════════════════════════════════════════════════════════
console.log('\nH  0:00 뒤의 연장 (rules.tickClock)');
{
  // 한 틱이라도 달라지면 필살기가 없는 도전 모드의 경기까지 달라진다 (2026-12-25 에 한 틱 짧아진 것을 여기서 막는다)
  const X = BALANCE.match.buzzer.maxExtendTicks;
  const m = sim.createMatch({ home: 'kor', away: 'fra', seed: 5, debug: true, humans: [{ team: 0, device: 'script' }], options: {} });
  const N = sim.neutralInput();
  for (let i = 0; i < 900 && m.phase !== 'play'; i++) sim.step(m, [{ ...N, a: i % 30 === 0 }]);
  sim.debugScenario(m, { type: 'ball', x: 0, y: 6, z: 0, vx: 0, vy: 0, vz: 0 }); sim.step(m, [N]);
  m.clock.ticks = m.clock.limit - 1; let from = -1;
  for (let i = 0; i < 1200 && m.phase === 'play'; i++) {
    Object.assign(m.ball, { x: 0, y: 6, z: 0, vx: 0, vy: 0, vz: 0 });       // 떠 있는 슛: 아무도 닿지 않는다
    m.ball.shot = { by: 2, team: 0, kind: 'normal', charge: 0, perfect: false, over: false, speed: 10, onTarget: false, tick: m.simTick, after: 0, curved: false, style: null, knuckle: false, wobble: 0 };
    sim.step(m, [N]);
    if (from < 0 && m.events.some((e) => e.type === 'clock' && e.kind === 'buzzer')) from = m.tick;
  }
  const plain = m.tick - from;
  check(`날아가는 공이 있으면 ${X}틱까지 잇는다`, plain === X, `${plain} 틱`);
}

// ═════════════════════════════════════════════════════════════════════════════
console.log('\nI  막대가 곧 결과 (specials/tug.js)');
{
  // 사람이 쏘는 쪽 · 골키퍼 쪽에서 1초에 hz 번 두드린다. 40명의 필살 슛(또는 궁극기) × 거리 둘 × 난이도 — 화면이 있는 경기
  const N0 = sim.neutralInput(); const taps = (k, hz) => k % (60 / hz) < Math.min(3, 30 / hz);
  const run = (kind, side, hz, diff, dists, full = true, again = 1) => {
    const out = { n: 0, win: 0, lie: 0, moved: 0, thin: 0 }; let no = 0;      // 만남마다 다른 시드: 운도 저마다다
    for (let g = 0; g < again; g++) for (const [ti, team] of TEAMS.entries()) for (const sl of resolveTeam(team).slots) for (const d of dists) {
      const sp = heroSpecials(sl.heroId)[kind]; if (!sp) continue;
      const m = sim.createMatch({ home: team, away: TEAMS[(ti + 3) % TEAMS.length], seed: 300 + d * 7 + ++no * 7919, difficulty: diff, headless: !full, humans: [{ team: side, device: 'script' }], options: { cutin: 'full', intro: false, replay: 'off', autoSwitch: 'off' } });
      for (let i = 0; i < 1500 && m.phase !== 'play'; i++) sim.step(m, [N0]);
      const by = m.players.find((p) => p.team === 0 && p.heroId === sl.heroId); const gk = m.players.find((p) => p.team === 1 && p.isGK);
      for (const p of m.players) p.ki = 0;
      sim.debugScenario(m, { type: 'special', id: sp.id }); sim.debugScenario(m, { type: 'place', player: by.id, x: (L - d) * m.teams[0].dir, z: d > 13 ? -3 : 4, yaw: Math.PI / 2 * m.teams[0].dir });
      const bars = []; let done = null; let quick = false;
      for (let t = 0; t < 1400 && !done && !quick; t++) {
        gk.ki = 3; let inp = N0; const pr = m.prompt; const c = m.clash;
        if (side === 1 && pr && pr.kind === 'special' && pr.pressed < 0 && m.simTick - pr.ideal >= -1) inp = { ...N0, s: true };
        if (c && c.stage === 'struggle' && c.t >= c.split && hz > 0 && taps(c.t - c.split, hz)) inp = side ? { ...N0, s: true } : { ...N0, a: true };
        if (c) bars.push(c.bar);
        sim.step(m, [inp]);
        for (const e of m.events) if (e.type === 'clash') { if (e.stage === 'start') quick = !e.struggle; else done = { r: e.result, bar: m.clash ? m.clash.bar : bars[bars.length - 1], len: e.len }; }
      }
      if (!done) continue;
      out.n++; if ((done.r === 'goal') === (side === 0)) out.win++;
      if ((done.r === 'goal') !== (done.bar > 0)) out.lie++;
      if (Math.abs(done.bar) < CLB.tug.endMin - 1e-9) out.thin++;
      if (full && bars.slice(-CLB.settleTicks).some((v) => v !== done.bar)) out.moved++;
    }
    out.p = out.win / Math.max(1, out.n); return out;
  };
  const pc = (r) => `${(100 * r.p).toFixed(0)}%`;
  let lie = 0; let moved = 0; let thin = 0; let n = 0; const sum = (r) => { lie += r.lie; moved += r.moved; thin += r.thin; n += r.n; return r; };
  const T0 = {};
  for (const kind of ['shot', 'ultimate']) for (const side of [0, 1]) for (const hz of [0, 4, 6, 8]) T0[`${kind}${side}${hz}`] = sum(run(kind, side, hz, 'normal', kind === 'shot' ? [10, 15] : [10, 12, 15, 17], true, kind === 'shot' ? 2 : 4));
  for (const d of ['easy', 'hard', 'legend']) for (const side of [0, 1]) sum(run('shot', side, 6, d, [12]));
  const dry = sum(run('shot', 0, 0, 'normal', [10, 15], false));
  {
    // 지친 골키퍼는 공이 살아 있는 동안에만 쉰다: 골 장면은 화면이 있는 경기가 더 길어, 그동안에도 쉬면 두 경기가 갈라진다
    let ok = true; let goals = 0; let text = '';
    for (let seed = 1; seed <= 12; seed++) {
    const m = sim.createMatch({ home: 'kor', away: 'fra', seed, headless: true, humans: [], halfSeconds: 120, options: { cutin: 'off' } });
    for (let i = 0; i < 1500 && m.phase !== 'play'; i++) sim.step(m, [N0]);
    for (const p of m.players) p.d = { ...p.d, sp: {} };                                      // 새 힘겨루기가 끼어들지 않게
    tugWear(m, 1); tugWear(m, 1); const full = m.spx.worn[1][1]; let play = 0; let off = 0; const g0 = m.score[0] + m.score[1];
    for (let i = 0; i < 20000 && tugWorn(m, 1) === 2; i++) { const p0 = m.phase; const s0 = m.simTick; const w0 = m.spx.worn[1][1]; sim.step(m, [N0]); if (m.simTick > s0) { if (m.spx.worn[1][1] !== w0) play++; else if (p0 === 'play' && m.phase === 'play') off++; } if (m.phase === 'ended') break; }
    if (!(full === CLB.tug.wornTicks && tugWorn(m, 1) === 1 && play === CLB.tug.wornTicks && off === 0)) { ok = false; text = ` 시드 ${seed}: ${play}틱`; }
    if (m.score[0] + m.score[1] > g0) goals++;
    }
    check('지친 골키퍼는 공이 살아 있는 틱에만 쉰다', ok && goals >= 2, `12판, 그동안 골이 난 판 ${goals}${text}`);
  }
  check('더 많이 차지한 쪽이 언제나 이긴다: 막대와 결과가 어긋난 만남 0', lie === 0 && n >= 2000, `${lie} / ${n}`);
  check(`결과 앞 ${CLB.settleTicks}틱 동안 막대가 서 있고, 이긴 쪽이 적어도 ${CLB.tug.endMin} 만큼 앞선다`, moved === 0 && thin === 0, `움직임 ${moved} · 얇음 ${thin}`);
  const a = T0.shot06; const b = T0.shot16; const u = T0.ultimate06; const v = T0.ultimate16;
  check('필살 슛 대 필살 세이브, 같은 빠르기(1초에 6번): 사람이 쏠 때는 반반에 가깝다 (40 – 62%)', a.p >= 0.4 && a.p <= 0.62, pc(a));
  // 전에는 막을 때도 40 – 62% 였다. 다섯 자리의 평균이라, 실제로 필살 슛을 쏘는 공격수(힘이 8점쯤 세다) 앞에서는 딱 맞춰 눌러도 10번에 6 – 7번 먹혔다
  // (humanplay G-K1 75 · 64 · 77%, 한도 45%). 누른 보람이 있게 사람의 세이브에 덤(gkPrompt.press)을 주었고, 그 몫만큼 딱 맞춘 쪽이 앞선다. 그래도 5번에 1번 가까이는 먹힌다
  check('같은 빠르기로 두드리면 딱 맞춰 누른 사람의 세이브가 앞선다 (60 – 85%)', b.p >= 0.6 && b.p <= 0.85, `막을 때 ${pc(b)}`);
  // 사람이 쏠 때 컴퓨터 골키퍼의 누름은 perfect 30 · good 50 · ok 20%, 사람이 막을 때는 언제나 perfect 로 누른다 (그 몫만큼 덜 밀린다)
  check('궁극기, 같은 빠르기: 쏜 쪽이 70 – 80%, 골키퍼가 딱 맞춰 눌렀으면 60 – 75%', u.p >= 0.7 && u.p <= 0.82 && 1 - v.p >= 0.6 && 1 - v.p <= 0.75, `쏠 때 ${pc(u)} · 딱 맞춰 막을 때 상대가 ${pc({ p: 1 - v.p })}`);
  for (const [k, w] of [['shot0', '쏠 때'], ['shot1', '막을 때'], ['ultimate0', '궁극기를 쏠 때'], ['ultimate1', '궁극기를 막을 때']]) {
    const q = [0, 4, 6, 8].map((hz) => T0[k + hz]);
    check(`${w}: 빨리 두드릴수록 더 이긴다 (1초에 0 · 4 · 6 · 8번)`, q[0].p < q[1].p && q[1].p < q[2].p && q[2].p < q[3].p && q[3].p - q[1].p >= 0.25, q.map(pc).join(' → '));
  }
  check('두드릴 틈이 없는 실행(화면 없음)도 공평하다: 상대만큼 두드린 것으로 친다', dry.p >= 0.38 && dry.p <= 0.62, pc(dry));
}

// ═════════════════════════════════════════════════════════════════════════════
console.log('\nJ  내 선수 · 일찍 누른 세이브 · 결과의 이름 (2026-12-25 판정 J2 · J4 · J7)');
{
  const { resultLook, verdictLook } = await import('../../src/ui/cuelook.js');
  const { claimRank } = await import('../../src/sim/switching.js');
  const N0 = sim.neutralInput(); const R0 = BALANCE.special.flight;
  // 사람이 찬 필살 슛: 날아가는 동안 찬 선수를 쥐고, 카메라가 돌아올 때 공에 가장 가까운 동료를 쥔다
  let shots = 0; let kept = 0; let near = 0; const far = [];
  for (const [ti, team] of TEAMS.entries()) for (const sl of resolveTeam(team).slots) {
    const sp = heroSpecials(sl.heroId).shot; if (!sp) continue;
    const m = sim.createMatch({ home: team, away: TEAMS[(ti + 3) % TEAMS.length], seed: 41 + shots * 7919, humans: [{ team: 0, device: 'script' }], options: { cutin: 'full', intro: false, replay: 'off', autoSwitch: 'always' } });
    for (let i = 0; i < 1500 && m.phase !== 'play'; i++) sim.step(m, [N0]);
    const by = m.players.find((p) => p.team === 0 && p.heroId === sl.heroId); const gk = m.players.find((p) => p.team === 1 && p.isGK);
    for (const p of m.players) p.ki = 0;
    sim.debugScenario(m, { type: 'special', id: sp.id });
    let mine = -1; let flew = false; let same = true; let end = -1; let goal = false;
    for (let t = 0; t < 1400 && end < 0; t++) {
      gk.ki = 3; sim.step(m, [N0]);
      if (m.ball.mode === 'special' && m.ball.sp && m.ball.sp.by === by.id) { flew = true; mine = mine < 0 ? m.teams[0].ctrl : mine; if (m.teams[0].ctrl !== mine) same = false; }
      if (m.events.some((e) => e.type === 'goal')) { goal = true; break; }
      const S = m.spx.show;
      if (flew && S && Math.round(S.until - m.simTick) === R0.resultBack - 3) end = t;
    }
    if (!flew) continue;
    shots++; if (same) kept++;
    if (goal || end < 0 || m.ball.owner >= 0 && m.players[m.ball.owner].team === 0) continue;
    const K = []; const k = claimRank(m, 0, K); const me = K.slice(0, k).find((r) => r.id === m.teams[0].ctrl); near++;
    if (!me || me.t > K[0].t + 30) far.push(`${sp.id} ${me ? me.t.toFixed(0) : '-'} / ${K[0].t.toFixed(0)}`);
  }
  check('내 필살 슛이 나는 동안 내 선수가 바뀌지 않는다', shots >= 30 && kept === shots, `${kept} / ${shots}`);
  check('결과가 난 뒤 카메라가 돌아올 때 내 선수는 공에 가장 먼저 닿는 동료다 (0.5초 안의 차이)', near >= 8 && far.length <= near * 0.1, `${near - far.length} / ${near} ${far.slice(0, 3).join(', ')}`);

  // 상대가 차기도 전에 S 를 눌렀다: 누름은 살아 있고, 세이브는 공이 떠난 뒤에 건다
  let early = 0; let ok = 0; let soon = 0;
  for (const [ti, team] of TEAMS.entries()) for (const sl of resolveTeam(team).slots.slice(0, 3)) {
    const sp = heroSpecials(sl.heroId).shot; if (!sp) continue;
    const m = sim.createMatch({ home: team, away: TEAMS[(ti + 3) % TEAMS.length], seed: 91 + ti * 7919, humans: [{ team: 1, device: 'script' }], options: { cutin: 'full', intro: false, replay: 'off' } });
    for (let i = 0; i < 1500 && m.phase !== 'play'; i++) sim.step(m, [N0]);
    const gk = m.players.find((p) => p.team === 1 && p.isGK); for (const p of m.players) p.ki = 0;
    sim.debugScenario(m, { type: 'special', id: sp.id });
    let pressed = -1; let save = -1; let rel = -1; let cine = false;
    for (let t = 0; t < 1400 && save < 0; t++) {
      gk.ki = 3; const pr = m.prompt; const wind = m.spx.live.find((r) => r.team === 0 && r.phase === 'windup');
      const go = pressed < 0 && !m.cine && wind && pr && pr.kind === 'special' && pr.pressed < 0;
      sim.step(m, [go ? { ...N0, s: true } : N0]); if (go) pressed = t;
      for (const e of m.events) {
        if (e.type === 'flight' && e.phase === 'start') rel = t;
        if (e.type === 'special' && e.phase === 'cutin' && e.by === gk.id) { save = t; cine = rel < 0; }
      }
      if (m.phase !== 'play' && rel >= 0) break;
    }
    if (pressed < 0) continue;
    early++; if (save >= 0) ok++; if (cine) soon++;
  }
  check('일찍 누른 세이브: 누름은 버려지지 않고, 골키퍼의 그림은 공이 떠난 뒤에 뜬다', early >= 10 && ok === early && soon === 0, `누름 ${early} · 세이브 ${ok} · 공보다 먼저 ${soon}`);

  // 힘겨루기를 이겨 잡은 공: 연타의 끝이 공을 내던지지 않고, 숨을 고른 뒤의 누름은 그대로 듣는다
  let held = 0; let lost = 0; let threw = 0; let duels = 0; const shape = new Set();
  for (const [ti, team] of TEAMS.entries()) for (const sl of resolveTeam(team).slots.slice(0, 4)) {
    const sp = heroSpecials(sl.heroId).shot; if (!sp) continue;
    const m = sim.createMatch({ home: team, away: TEAMS[(ti + 3) % TEAMS.length], seed: 17 + ti * 7919, humans: [{ team: 1, device: 'script' }], options: { cutin: 'full', intro: false, replay: 'off' } });
    for (let i = 0; i < 1500 && m.phase !== 'play'; i++) sim.step(m, [N0]);
    const gk = m.players.find((p) => p.team === 1 && p.isGK); for (const p of m.players) p.ki = 0;
    sim.debugScenario(m, { type: 'special', id: sp.id });
    let pr0 = -1; let c0 = -1; let bad = false; let out = false; let hold = 0; let duel = -1;
    for (let t = 0; t < 1800; t++) {
      if (c0 < 0) gk.ki = 3;
      const pr = m.prompt; let b = false; let s = false;
      if (pr && pr.kind === 'special' && pr.pressed < 0 && pr0 < 0) { s = true; pr0 = t; }
      if (m.clash) { b = t % 4 < 2; duel = t; }                                      // 막는 손은 S 로 버틴다: 연타
      if (c0 >= 0) b = gk.stateTick < 24 ? t % 4 < 2 : gk.stateTick > 40;            // 이긴 뒤에도 잠깐 더 두드리다가, 숨을 고르고 한 번
      sim.step(m, [{ ...N0, s: s || (b && c0 < 0), a: b && (c0 >= 0 || !!m.clash) }]);
      if (m.clash && t % 5 === 0) { duels++; for (const x of checkMatch(m)) shape.add(x); }
      if (m.phase !== 'play' || (c0 < 0 && duel >= 0 && t - duel > 90)) break;                 // 한참 뒤의 여느 공은 여느 때처럼 바로 던진다: 여기서 보지 않는다
      if (c0 < 0 && gk.state === 'gkHold') { c0 = t; held++; }
      else if (c0 >= 0 && gk.state !== 'gkHold') { if (gk.sub !== 'gkThrow') bad = true; else out = true; break; }
      if (c0 >= 0 && gk.state === 'gkHold') hold = gk.stateTick;
    }
    if (c0 >= 0) { if (bad || !(hold >= 40)) lost++; if (out && hold >= 40) threw++; }
  }
  check('잡아낸 필살 슛: 연타의 끝이 공을 내던지지 않는다', held >= 8 && lost === 0, `잡음 ${held} · 놓침 ${lost}`);
  check('숨을 고른 뒤의 던지기 단추는 그대로 듣는다', threw === held, `${threw} / ${held}`);
  check('힘겨루기와 그 결과의 틱마다 경기 상태가 규격대로다 (되살려도 같은 경기)', shape.size === 0 && duels > 0, `${duels}틱 ${[...shape].slice(0, 3).join(' · ')}`);

  // 결과에는 언제나 이름이 있다: 돌파 · 수비 · 세이브
  const miss = [];
  for (const kind of ['dribble', 'defense', 'save']) for (const [ok1, result] of [[true, 'down'], [true, 'steal'], [false, 'miss'], [false, 'block']]) for (const mine of [true, false]) {
    const L1 = resultLook({ kind, ok: ok1, result, team: mine ? 0 : 1, y: 1 }, 0); if (!L1 || !L1.key) miss.push(`${kind}/${result}`);
  }
  check('돌파 · 수비 · 세이브의 끝에는 언제나 글자가 있다', miss.length === 0, miss.join(', '));
  for (const mine of [true, false]) check(`벽에 맞고 앞에 떨어진 공은 '잡았다' 가 아니다 (${mine ? '내' : '상대'} 골키퍼)`, verdictLook({ result: 'deadDrop' }, mine ? 0 : 1, 0).key !== verdictLook({ result: 'catch' }, mine ? 0 : 1, 0).key);
}

console.log(`\n${fail === 0 ? 'PASS' : 'FAIL'}  ${pass} 통과 / ${fail} 실패`);
process.exit(fail === 0 ? 0 : 1);
