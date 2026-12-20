// tools/simtest/shots.mjs — 슛 게이지 · 슛 연출 계약 검사 (FOOTBALL2_SPEC 4.8 · 5.6 · 5.8 가운데 게이지 몫, S1 · S6).
// `node tools/simtest.mjs shots --matches 24`
//
// 단위 검사(FAIL 이 나면 관문이 막힌다):
//   A 게이지      스윗스팟 창 표(슛 1·5·10 × 압박 × 지침), 0–66 틱의 단계가 빈칸 · 겹침 없음, 사람 입력으로 경계 틱의 등급,
//                 shotCharged 단계 사건의 틱, 선입력 탭이 자동 발사가 되지 않음
//   B 등급 효과   골문 18 m · 정면 20° 에서 t = 12 · 30 · 44 · 50 · 58 을 각 50번(골키퍼 없음): 퍼펙트 빠르기 = 같은 틱 풀의 1.10–1.14배,
//                 퍼펙트 유효 ≥ 80%, 오버 크로스바 위 ≥ 50%, onTarget 예측 = 실제, 발사각 풀이 오차
//   C 골키퍼      퍼펙트(16–20 m, 구석 조준, 수비 5)가 막히는 비율 35–55%, 퍼펙트 잡기 0%, 강슛 쳐내기 규칙(gk.hardShot)
//   D 조준        정면 스틱 = 골키퍼 반대쪽, φ 12° · 36° · 60° 의 겨냥 z, AI 는 옛 방식
//   E 애프터터치  일반 슛 옆 0, 위아래 ±topMax, 오버차지는 없음
//   F 사건 · 정지 kick.cls · band, shot 의 칸, 단계별 정지(BALANCE.feel.classes.kick_shot.bands), 걷어내기 kick_clear
//   G 연출 계약   nearMiss(옆 · 위 · 거리), edge(골 · 골대 · 빗나감에 같은 조건, 가운데 · 느린 슛 · 골키퍼가 닿는 슛은 없음, cooldown),
//                 결정 순간 슬로('save'), save.super · strong, 골키퍼 몸막기 save{kind:'block'}, 오버헤드 예고 슬로('aerial')
//   H 결정론      같은 씨앗 · 같은 입력 → 같은 사건 · 같은 해시
// 알림(INFO): 스윗스팟 창의 프레임 · ms 와 사람의 기대 적중률, 단계별 빠르기 · 유효 · 골 표.
// 경기 지표(AI 대 AI, WARN 만 — A 단계가 목표를 켠다): 퍼펙트 일반 슛 1.5–3/경기, 유효 55–70%, 16 m 밖 슛 1–2.5, edge 슬로 뒤 골 20–60%.

import { BALANCE, statLerp } from '../../src/data/index.js';
import { makeSim } from '../../src/sim/core.js';
import { FallbackAI } from '../../src/sim/fallback.js';
import { sweetWidth, sweetFrom, shotBandAt, shotGrade, gradeOf, shotAim, solveShot } from '../../src/sim/shoot.js';
import { SLOW_TAG } from '../../src/sim/time.js';
import { worldHash } from '../../src/sim/debug.js';

const SH = BALANCE.shot;
const GK = BALANCE.gk;
const F = BALANCE.field;
const L = F.halfLength;
const W = F.halfWidth;
const R = BALANCE.ball.radius;
const HW = F.goal.halfWidth;
const GH = F.goal.height;
const FEEL = BALANCE.feel;
const ME = 2;
const OGK = 5;
const DEG = Math.PI / 180;

const NEUTRAL = Object.freeze({ mx: 0, mz: 0, a: false, b: false, c: false, s: false, ult: false, sprint: false, switch: false });
const press = (over) => ({ ...NEUTRAL, ...over });
const fmt = (v, n = 2) => (Number.isFinite(v) ? Number(v.toFixed(n)).toString() : String(v));
const pct = (a, b) => (b > 0 ? (100 * a) / b : 0);
const mean = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : NaN);

function idleCmd(c) {
  c.mx = 0; c.mz = 0; c.a = false; c.b = false; c.c = false; c.s = false; c.ult = false; c.sprint = false; c.switch = false; c.gk = null;
}

/** AI 가 아무것도 하지 않는다 (골키퍼도 서 있다). */
export const IdleAI = Object.freeze({
  initAI: FallbackAI.initAI,
  thinkAI(match) { for (const p of match.players) if (p.ctrl === -1) idleCmd(p.cmd); },
  aiClashMash: FallbackAI.aiClashMash,
  aiGkSpecial: FallbackAI.aiGkSpecial,
});

/** 진짜 AI 가운데 막는 쪽 골키퍼(선수 5)의 판단만 남긴다 — 필살 선방은 끈다. */
export function keeperOnlyAI(real) {
  return Object.freeze({
    initAI: real.initAI,
    thinkAI(match) {
      real.thinkAI(match);
      for (const p of match.players) {
        if (p.ctrl !== -1) continue;
        if (p.id === OGK) { p.cmd.s = false; p.cmd.ult = false; continue; }
        idleCmd(p.cmd);
      }
    },
    aiClashMash: real.aiClashMash,
    aiGkSpecial() { return { use: false, grade: 'ok' }; },
  });
}

export function setShotStat(p, v) { p.stats.shot = v; p.d.shotMax = statLerp(SH.speedMax, v); }
export function setDefStat(p, v) { p.stats.defense = v; p.d.catchSpeed = statLerp(GK.catchSpeed, v); p.d.diveSpeed = statLerp(GK.diveSpeed, v); }

/**
 * 장면: 사람 하나(팀 0, 선수 2). 나머지 필드 선수는 먼 구석에 세운다. o.keeper = false 면 상대 골키퍼도 치운다.
 * o.at = { d, deg } 골문 가운데에서 d m · 정면에서 deg° 자리에 공을 가진 슈터(골문을 본다). o.shot · o.def = 스탯.
 */
export function scene(sim, seed, o = {}) {
  const m = sim.createMatch({ home: 'kor', away: 'fra', pitch: o.pitch || 'grass', seed, headless: true, debug: true, humans: [{ team: 0, device: 'script' }], options: { hazards: false, autoSwitch: 'off' } });
  for (let i = 0; i < 800 && m.phase !== 'play'; i++) sim.step(m, [NEUTRAL]);
  for (const p of m.players) {
    if (p.id === ME) continue;
    if (p.id === OGK && o.keeper !== false) continue;
    sim.debugScenario(m, { type: 'place', player: p.id, x: -L + 2 + 1.3 * (p.id % 5), z: (p.team === 0 ? -1 : 1) * (W - 1.5), yaw: 0 });
  }
  const me = m.players[ME];
  if (o.shot !== undefined) setShotStat(me, o.shot);
  if (o.def !== undefined) setDefStat(m.players[OGK], o.def);
  for (const p of m.players) p.ki = 0;
  if (o.at) {
    const a = (o.at.deg || 0) * DEG;
    const x = L - o.at.d * Math.cos(a); const z = o.at.d * Math.sin(a);
    sim.debugScenario(m, { type: 'place', player: ME, x, z, yaw: Math.atan2(L - x, -z) });
    sim.debugScenario(m, { type: 'give', player: ME });
  }
  sim.step(m, [NEUTRAL]);
  if (o.settle !== 0) for (let i = 0; i < (o.settle || 20); i++) { m.ball.noTouch = 0; sim.step(m, [NEUTRAL]); }
  return m;
}

/**
 * 입력 열을 넣으며 슛 하나의 일을 적는다. seq[i] = i 번째 틱의 입력 (없으면 중립). 끝: 골 · 선방 · 골라인 평면을 지남 뒤 tail 틱, 또는 max 틱.
 * 돌려주는 값: { ev: [{k, e}], shot, kick, goal, save, post, cross: {y, z, k} | null, in, over, wide, slows: {tag: 첫 틱}, charged: [{k, stage}],
 *               freeze: 찬 뒤 전체 정지 걸음 수, hs: 찬 틱의 정지 값 }. o.watch(m, k, rec) = 걸음마다 부르는 손잡이(공을 고쳐 쏘기 · 기록).
 */
export function play(sim, m, seq, o = {}) {
  const rec = { ev: [], shot: null, kick: null, goal: false, save: null, parry: null, catch: null, post: null, cross: null, edge: null, near: null, dive: null, body: null, slows: {}, charged: [], hs: 0, kTick: -1, shotObj: null, freeze: 0, frozenEnd: false };
  const max = o.max || seq.length + 200;
  const g = 20;
  let end = -1;
  for (let i = 0; i < max; i++) {
    const b = m.ball;
    const pre = { x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz, free: b.mode === 'free', shot: !!b.shot };
    m.ball.noTouch = 0;
    const st0 = m.simTick;
    sim.step(m, [seq[i] || NEUTRAL]);
    const k = i + 1;
    // 찬 틱 바로 뒤의 전체 정지 길이 (simTick 이 멈춘 걸음 수)
    if (rec.kTick > 0 && !rec.frozenEnd) { if (m.simTick === st0) rec.freeze++; else rec.frozenEnd = true; }
    for (const e of m.events) {
      rec.ev.push({ k, e });
      if (e.type === 'shot' && !rec.shot) { rec.shot = e; rec.kTick = k; rec.shotObj = m.ball.shot ? { ...m.ball.shot } : null; }
      else if (e.type === 'kick' && !rec.kick && (e.kind === 'shot' || e.kind === 'clear' || e.kind === 'volley' || e.kind === 'header' || e.kind === 'overhead')) rec.kick = e;
      else if (e.type === 'goal') { rec.goal = true; if (end < 0) end = k + (o.tail || 2); }
      else if (e.type === 'save' && !rec.save) { rec.save = e; if (end < 0) end = k + (o.tail || 14); }
      else if (e.type === 'parry' && !rec.parry) rec.parry = e;
      else if (e.type === 'catch' && !rec.catch) rec.catch = e;
      else if (e.type === 'ballPost' && !rec.post) rec.post = e;
      else if (e.type === 'edge' && !rec.edge) rec.edge = { k, e };
      else if (e.type === 'nearMiss' && !rec.near) rec.near = { k, e };
      else if (e.type === 'gkDive' && !rec.dive) rec.dive = { k, e };
      else if (e.type === 'ballBody' && !rec.body) rec.body = e;
      else if (e.type === 'shotCharged') rec.charged.push({ k, stage: e.stage, pf: e.pf, pt: e.pt });
    }
    for (const s of m.time.slows) if (rec.slows[s.tag] === undefined) rec.slows[s.tag] = { k, scale: s.scale, ticks: s.ticks };
    if (o.watch) o.watch(m, k, rec);
    if (rec.kick && rec.kTick === k) rec.hs = { global: m.time.hitStop, me: m.players[ME].hitStop, ball: m.ball.hitStop };
    // 골라인 평면(공 중심 x = L − r)을 지난 자리 — 지난 틱의 자리 · 빠르기로 (sim 의 nearMiss 와 따로 잰다)
    if (rec.shot && !rec.cross && pre.free && pre.shot && pre.vx > 1e-6 && pre.x < L - R - 1e-6 && !m.events.some((e) => e.type === 'ballPost')
      && (m.ball.x >= L - R - 1e-6 || pre.x + (pre.vx * m.ball.ts) / 60 >= L - R - 0.005)) {
      const f = (L - R - pre.x) / pre.vx;
      rec.cross = { k, y: pre.y + pre.vy * f - 0.5 * g * f * f, z: pre.z + pre.vz * f, speed: Math.hypot(pre.vx, pre.vy, pre.vz) };
      if (end < 0) end = k + (o.tail || 2);
    }
    if (end >= 0 && k >= end) break;
    if (rec.shot && k - rec.kTick > 30 && m.ball.mode === 'free' && Math.hypot(m.ball.vx, m.ball.vz) < 1 && end < 0) break;
  }
  const c = rec.cross;
  rec.in = !!c && Math.abs(c.z) <= HW - R && c.y <= GH - R;
  rec.over = !!c && c.y > GH - R && Math.abs(c.z) <= HW + SH.nearMiss.wide;
  rec.wide = !!c && !rec.in && !rec.over;
  return rec;
}

export const hold = (n, stick) => { const a = []; for (let i = 0; i < n; i++) a.push(press({ b: true, ...(stick || {}) })); return a; };

/** 표준 정규 누적 분포 (Abramowitz–Stegun 7.1.26). */
function phi(x) {
  const t = 1 / (1 + 0.3275911 * Math.abs(x) / Math.SQRT2);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-(x * x) / 2);
  return x >= 0 ? 0.5 * (1 + y) : 0.5 * (1 - y);
}

// ── A. 게이지 ──────────────────────────────────────────────────────────────────

// FOOTBALL2_SPEC 4.2 의 표 (슛 스탯, 압박, 지침) → [pf, pt]
const WINDOWS = [
  [1, 0, 0, 41, 45], [1, 1, 0, 42, 45], [1, 0, 1, 42, 45], [1, 1, 1, 42, 45],
  [5, 0, 0, 40, 46], [5, 1, 0, 41, 45], [5, 0, 1, 41, 46], [5, 1, 1, 42, 45],
  [10, 0, 0, 39, 47], [10, 1, 0, 40, 46], [10, 0, 1, 40, 47], [10, 1, 1, 41, 46],
];

function suiteGauge(ctx, sim, seed) {
  // A1 창 표: 순수 식 + 실제 차지 시작
  const bad = [];
  for (const [st, pr, ti, pf, pt] of WINDOWS) {
    const w = sweetWidth(st, !!pr, !!ti);
    const f = sweetFrom(w);
    if (f !== pf || f + w - 1 !== pt) bad.push(`식 슛${st}/압박${pr}/지침${ti}: ${f}–${f + w - 1} (기대 ${pf}–${pt})`);
    const m = scene(sim, seed, { at: { d: 18, deg: 0 }, shot: st, keeper: false });
    const me = m.players[ME];
    if (pr) sim.debugScenario(m, { type: 'place', player: 7, x: me.x - 1.0, z: me.z + 0.6, yaw: 0 });
    if (ti) me.stamina = SH.sweet.tiredStamina - 5;
    sim.step(m, [NEUTRAL]);
    if (ti) me.stamina = SH.sweet.tiredStamina - 5;
    const r = play(sim, m, hold(3), { max: 3 });
    const st0 = r.charged.find((c) => c.stage === 'start');
    const a = me.act || {};
    if (!st0 || st0.pf !== pf || st0.pt !== pt || me.pf !== pf || me.pt !== pt || a.perfectFrom !== pf || a.perfectTo !== pt || a.max !== SH.autoReleaseTicks) {
      bad.push(`차지 슛${st}/압박${pr}/지침${ti}: 사건 ${st0 ? `${st0.pf}–${st0.pt}` : '없음'} · p ${me.pf}–${me.pt} · act ${a.perfectFrom}–${a.perfectTo}/${a.max} (기대 ${pf}–${pt}/${SH.autoReleaseTicks})`);
    }
  }
  ctx.check('gauge.window', bad.length ? 'FAIL' : 'PASS', WINDOWS.length - bad.length, WINDOWS.length, `A1 스윗스팟 창 표 ${WINDOWS.length - bad.length}/${WINDOWS.length} (슛 1·5·10 × 압박 × 지침, 식 · 차지 시작 사건 · p.pf/pt · 막대)${bad.length ? ` — ${bad.slice(0, 3).join(' / ')}` : ''}`);

  // A2 단계: 0–66 모든 틱이 정확히 한 단계, 순서 tap → half → full → perfect → full → over
  const bad2 = [];
  const ORDER = ['tap', 'half', 'full', 'perfect', 'full', 'over'];
  for (const [st, pr, ti, pf, pt] of WINDOWS) {
    let at = 0;
    for (let t = 0; t <= SH.autoReleaseTicks; t++) {
      const b = shotBandAt(t, pf, pt);
      while (at < ORDER.length && ORDER[at] !== b) at++;
      if (at >= ORDER.length) { bad2.push(`슛${st}/${pr}/${ti} t=${t}: '${b}' 가 순서에 없음`); break; }
      const want = t >= pf && t <= pt ? 'perfect' : t >= SH.overchargeTicks ? 'over' : t <= SH.bands.tapTo ? 'tap' : t <= SH.bands.halfTo ? 'half' : 'full';
      if (b !== want) { bad2.push(`슛${st}/${pr}/${ti} t=${t}: ${b} (기대 ${want})`); break; }
    }
  }
  const edges = [[15, 'tap'], [16, 'half'], [35, 'half'], [36, 'full'], [39, 'full'], [40, 'perfect'], [46, 'perfect'], [47, 'full'], [53, 'full'], [54, 'over'], [66, 'over'], [0, 'tap']];
  for (const [t, want] of edges) if (shotBandAt(t, 40, 46) !== want) bad2.push(`경계 t=${t}: ${shotBandAt(t, 40, 46)} (기대 ${want})`);
  ctx.check('gauge.bands', bad2.length ? 'FAIL' : 'PASS', bad2.length, 0, `A2 단계 0–${SH.autoReleaseTicks}틱 빈칸 · 겹침 없음 (창 ${WINDOWS.length}가지, 경계 tap ≤${SH.bands.tapTo} · half ≤${SH.bands.halfTo} · full ≤${SH.overchargeTicks - 1} · over ≥${SH.overchargeTicks})${bad2.length ? ` — ${bad2.slice(0, 3).join(' / ')}` : ''}`);

  // A3 사람 입력: 누른 틱 수 = 막대 값 = shot.t, 등급이 단계와 맞음 (슛 5: 창 40–46)
  const bad3 = [];
  const holds = [1, 6, 15, 16, 35, 36, 39, 40, 43, 46, 47, 53, 54, 60];
  for (const t of holds) {
    const m = scene(sim, seed + t, { at: { d: 18, deg: 0 }, shot: 5, keeper: false });
    const r = play(sim, m, hold(t), { max: t + 12 });
    const band = shotBandAt(t, 40, 46);
    const s = r.shot; const k = r.kick;
    if (!s || !k) { bad3.push(`t=${t}: 슛 없음`); continue; }
    if (s.band !== band || k.band !== band || s.grade !== shotGrade(band) || s.t !== Math.max(t, SH.tapTicks) || s.pf !== 40 || s.pt !== 46 || s.perfect !== (band === 'perfect') || s.over !== (band === 'over')) {
      bad3.push(`t=${t}: band ${s.band}/${k.band} grade ${s.grade} t ${s.t} (기대 ${band}/${shotGrade(band)}/${Math.max(t, SH.tapTicks)})`);
    }
  }
  {
    const m = scene(sim, seed + 99, { at: { d: 18, deg: 0 }, shot: 5, keeper: false });
    const r = play(sim, m, hold(SH.autoReleaseTicks + 20), { max: SH.autoReleaseTicks + 20 });
    const auto = r.charged.find((c) => c.stage === 'auto');
    if (!r.shot || r.shot.band !== 'over' || !auto || Math.abs(auto.k - SH.autoReleaseTicks) > 1) bad3.push(`자동 발사: band ${r.shot ? r.shot.band : '없음'} · auto @${auto ? auto.k : '없음'} (기대 over · @${SH.autoReleaseTicks})`);
  }
  ctx.check('gauge.input', bad3.length ? 'FAIL' : 'PASS', holds.length + 1 - bad3.length, holds.length + 1, `A3 사람 입력의 등급 ${holds.length + 1 - bad3.length}/${holds.length + 1} (누른 틱 = shot.t, 창 한 틱 앞 39 = good · 40–46 = perfect · 47 = good · 54 = over · 자동 발사 = over)${bad3.length ? ` — ${bad3.slice(0, 3).join(' / ')}` : ''}`);

  // A4 단계 사건의 틱: start = 누른 틱, perfect = 막대가 pf 가 된 틱(다음 틱부터 떼면 퍼펙트), over = 54, auto = 66
  {
    const m = scene(sim, seed + 7, { at: { d: 18, deg: 0 }, shot: 5, keeper: false });
    const r = play(sim, m, hold(SH.autoReleaseTicks + 5), { max: SH.autoReleaseTicks + 5 });
    const at = (st) => { const c = r.charged.find((x) => x.stage === st); return c ? c.k : -1; };
    const got = [at('start'), at('perfect'), at('over'), at('auto')];
    const want = [1, 40, SH.overchargeTicks, SH.autoReleaseTicks];
    const ok = got.every((v, i) => v === want[i]);
    ctx.check('gauge.stages', ok ? 'PASS' : 'FAIL', got.join(','), want.join(','), `A4 shotCharged 단계의 틱 start/perfect/over/auto = ${got.join('/')} (기대 ${want.join('/')})`);
  }

  // A5 선입력 탭: 스핀 끝 무렵 B 를 눌렀다 뗌 → 스핀 뒤 곧바로 탭 슛 (66틱 자동 발사 아님)
  {
    const m = scene(sim, seed + 11, { at: { d: 16, deg: 0 }, shot: 5, keeper: false });
    const me = m.players[ME];
    const seq = [press({ c: true })];
    let fired = 0; let rec = null;
    const evs = [];
    for (let i = 0; i < 140; i++) {
      let inp = seq[i] || NEUTRAL;
      if (me.state === 'spin' && fired < 2 && me.stateLen - me.stateTick <= 4) { inp = press({ b: true }); fired++; }
      sim.step(m, [inp]);
      for (const e of m.events) { evs.push({ k: i + 1, e }); if (e.type === 'shot' && !rec) rec = { k: i + 1, e }; }
    }
    const auto = evs.find((x) => x.e.type === 'shotCharged' && x.e.stage === 'auto');
    const spun = evs.some((x) => x.e.type === 'spin' || x.e.type === 'dodge') || fired > 0;
    const ok = spun && rec && rec.e.band === 'tap' && !auto;
    ctx.check('gauge.bufferedTap', ok ? 'PASS' : 'FAIL', rec ? rec.e.band : null, 'tap', `A5 선입력 탭(스핀 끝에 B 를 눌렀다 뗌) → ${rec ? `${rec.e.band} 슛 @${rec.k}` : '슛 없음'}${auto ? ' · 자동 발사(막대 끝까지 감)' : ''}${spun ? '' : ' · 스핀이 나오지 않음'}`);
  }
}

// ── B. 등급의 효과 (골키퍼 없음) ───────────────────────────────────────────────

function suiteGrades(ctx, sim, seed, N) {
  const T = [12, 30, 44, 50, 58];
  const rows = {};
  let mismatch = 0; let total = 0;
  const solveErr = [];
  for (const t of T) {
    const row = { n: 0, speed: [], on: 0, in: 0, over: 0, bar: 0, y: [], ticks: [], band: '' };
    for (let i = 0; i < N; i++) {
      const m = scene(sim, seed + 1000 * t + i, { at: { d: 18, deg: 20 }, shot: 5, keeper: false, settle: 6 });
      const r = play(sim, m, hold(t), { max: t + 160 });
      if (!r.shot) continue;
      row.n++; row.band = r.shot.band;
      row.speed.push(r.shot.speed);
      if (r.shot.onTarget) row.on++;
      if (r.in) row.in++;
      if (r.over) row.over++;
      if (r.post) row.bar++;
      if (r.cross) { row.y.push(r.cross.y); row.ticks.push(r.cross.k - r.kTick); }
      total++;
      const really = r.in || (r.goal && !r.cross);
      if (r.shot.onTarget !== really && !r.post) mismatch++;
      if (r.cross && Number.isFinite(r.shot.ty)) solveErr.push({ t, d: r.cross.y - r.shot.ty });
    }
    rows[t] = row;
  }
  const me5 = statLerp(SH.speedMax, 5);
  const vFull44 = gradeOf('full', 44, 44 / SH.chargeMaxTicks, me5).v;
  const vPerf = mean(rows[44].speed);
  const ratio = vPerf / vFull44;
  ctx.check('grade.perfectSpeed', ratio >= 1.10 && ratio <= 1.14 ? 'PASS' : 'FAIL', Number(ratio.toFixed(4)), '1.10–1.14', `B1 퍼펙트(t 44) 평균 빠르기 ${fmt(vPerf)} m/s = 같은 틱 풀 ${fmt(vFull44)} 의 ${fmt(ratio, 3)}배 (기대 1.10–1.14) · 풀 최대(${fmt(me5)})보다 ${fmt(100 * (vPerf / me5 - 1), 1)}% 빠름`);
  const pOn = pct(rows[44].in, rows[44].n);
  ctx.check('grade.perfectOnTarget', pOn >= 80 ? 'PASS' : 'FAIL', Number(pOn.toFixed(1)), '≥ 80', `B2 퍼펙트 유효 슛(골문 안으로 골라인을 지남) ${fmt(pOn, 1)}% (${rows[44].in}/${rows[44].n}, 기대 ≥ 80%)`);
  const oOver = pct(rows[58].over + rows[58].bar, rows[58].n);
  ctx.check('grade.overBar', oOver >= 50 ? 'PASS' : 'FAIL', Number(oOver.toFixed(1)), '≥ 50', `B3 오버차지(t 58) 크로스바 위 · 크로스바 ${fmt(oOver, 1)}% (${rows[58].over}+${rows[58].bar}/${rows[58].n}, 기대 ≥ 50%) · 유효 ${fmt(pct(rows[58].in, rows[58].n), 1)}%`);
  ctx.check('grade.onTargetPredict', mismatch <= Math.ceil(total * 0.02) ? 'PASS' : 'FAIL', mismatch, `≤ ${Math.ceil(total * 0.02)}`, `B4 onTarget 예측 = 실제 골라인 통과 — 어긋남 ${mismatch}/${total}`);
  // 오차가 없는 발사각 풀이: 목표 높이와 실제 통과 높이 (오차 표준편차를 빼려고 평균으로)
  const byT = T.map((t) => { const a = solveErr.filter((x) => x.t === t).map((x) => x.d); return `${t}:${fmt(mean(a), 2)}`; }).join(' ');
  ctx.check('grade.table', 'INFO', null, null, `B5 단계별 (18 m · 20° · 슛 5 · ${N}번) — ${T.map((t) => { const r = rows[t]; return `t${t} ${r.band}: ${fmt(mean(r.speed), 1)} m/s · 유효 ${fmt(pct(r.in, r.n), 0)}% · 위 ${fmt(pct(r.over, r.n), 0)}% · 골대 ${r.bar} · 높이 ${fmt(mean(r.y), 2)} m · ${fmt(mean(r.ticks), 0)}틱`; }).join(' | ')}`);
  ctx.check('grade.solveBias', 'INFO', null, null, `B5 통과 높이 − 목표 높이의 평균(m, 오차 포함 평균): ${byT}`);
  // B6 강슛은 분명히 세고 오버는 분명히 벌을 받는다
  const full = rows[50]; const perf = rows[44]; const over = rows[58];
  const faster = mean(full.ticks) - mean(perf.ticks);
  const okStrong = mean(perf.speed) > mean(full.speed) * 1.05 && pct(perf.in, perf.n) >= pct(full.in, full.n) && faster >= 1;
  ctx.check('grade.powerShot', okStrong ? 'PASS' : 'FAIL', null, null, `B6 강슛 vs 풀(t 50): 빠르기 ${fmt(mean(perf.speed), 1)} vs ${fmt(mean(full.speed), 1)} m/s (+${fmt(100 * (mean(perf.speed) / mean(full.speed) - 1), 1)}%) · 골라인까지 ${fmt(mean(perf.ticks), 1)} vs ${fmt(mean(full.ticks), 1)}틱 · 유효 ${fmt(pct(perf.in, perf.n), 0)}% vs ${fmt(pct(full.in, full.n), 0)}%`);
  const okOver = pct(over.in, over.n) <= 0.5 * pct(full.in, full.n);
  ctx.check('grade.overPunished', okOver ? 'PASS' : 'FAIL', Number(pct(over.in, over.n).toFixed(1)), `≤ 풀의 절반(${fmt(0.5 * pct(full.in, full.n), 0)}%)`, `B7 오버차지는 벌: 유효 ${fmt(pct(over.in, over.n), 0)}% (풀 ${fmt(pct(full.in, full.n), 0)}%) · 골라인까지 ${fmt(mean(over.ticks), 1)}틱 · 애프터터치 없음`);
  return rows;
}

// ── C. 골키퍼 (진짜 골키퍼 AI, 수비 5) ─────────────────────────────────────────

/** 골문 방향에서 deg° 돌린 스틱 (팀 0 은 +x 로 공격, + 는 +z 쪽 구석). */
export function stickAt(p, deg) {
  const gx = L - p.x; const gz = -p.z;
  const a = Math.atan2(gz, gx) + deg * DEG;
  return { mx: Math.cos(a), mz: Math.sin(a) };
}

function keeperRun(sim, seed, t, n, o = {}) {
  const out = { n: 0, goal: 0, saved: 0, catch: 0, parry: 0, fingertip: 0, block: 0, miss: 0, post: 0, sup: 0, strong: 0, saveSlow: 0, dive: 0, edge: 0, edgeSlow: 0, band: '', rebounds: 0 };
  const D = o.dists || [16, 18, 20];
  for (let i = 0; i < n; i++) {
    const d = D[i % D.length];
    const deg = [-20, 0, 20][Math.floor(i / D.length) % 3];
    const m = scene(sim, seed + i, { at: { d, deg }, shot: o.shot === undefined ? 5 : o.shot, def: o.def === undefined ? 5 : o.def, settle: 30 });
    const me = m.players[ME];
    const side = i % 2 ? 1 : -1;
    const stick = o.neutral ? null : stickAt(me, 60 * side);
    const r = play(sim, m, hold(t, stick), { max: t + 170, tail: 20 });
    if (!r.shot) continue;
    out.n++; out.band = r.shot.band;
    const kOf = (e) => { for (const x of r.ev) if (x.e === e) return x.k; return 1e9; };
    if (r.post && (!r.save || kOf(r.post) < kOf(r.save)) && !r.goal) out.post++;      // 골대에 먼저 맞음 (튀어나온 공을 잡아도 골대)
    else if (r.save) {
      out.saved++; out[r.save.kind] = (out[r.save.kind] || 0) + 1;
      if (r.save.super) out.sup++;
      if ((r.parry && r.parry.strong) || (r.catch && r.catch.strong)) out.strong++;
    } else if (r.goal) out.goal++;
    else out.miss++;
    if (r.dive) out.dive++;
    if (r.slows[SLOW_TAG.save]) out.saveSlow++;
    if (r.edge) { out.edge++; if (r.edge.e.slow) out.edgeSlow++; }
  }
  return out;
}

function suiteKeeper(ctx, simK, simIdle, seed, N) {
  const perf = keeperRun(simK, seed + 5000, 43, N);
  const rate = pct(perf.saved, perf.n);
  ctx.check('keeper.perfectSaved', rate >= 35 && rate <= 55 ? 'PASS' : 'FAIL', Number(rate.toFixed(1)), '35–55', `C1 퍼펙트(16–20 m, 구석 조준, 슛 5 vs 수비 5)가 막힌 비율 ${fmt(rate, 1)}% (${perf.saved}/${perf.n}: 쳐내기 ${perf.parry} · 손끝 ${perf.fingertip} · 잡기 ${perf.catch} · 몸 ${perf.block}) · 골 ${perf.goal} · 골대 ${perf.post} · 빗나감 ${perf.miss} (기대 35–55%)`);
  ctx.check('keeper.perfectCaught', perf.catch === 0 ? 'PASS' : 'FAIL', perf.catch, 0, `C2 퍼펙트 잡기 ${perf.catch}번 (기대 0 — 쳐내기로만, gk.hardShot)`);
  const sup = perf.saved ? perf.sup === perf.saved && perf.strong >= perf.parry + perf.catch + perf.fingertip : true;
  ctx.check('keeper.super', sup ? 'PASS' : 'FAIL', perf.sup, perf.saved, `C3 퍼펙트를 막은 선방은 모두 슈퍼세이브: save.super ${perf.sup}/${perf.saved} · catch/parry.strong ${perf.strong}`);
  const rows = [['반 t30', keeperRun(simK, seed + 6000, 30, N)], ['풀 t38', keeperRun(simK, seed + 7000, 38, N)], ['퍼펙트 t43', perf], ['풀 t50', keeperRun(simK, seed + 8000, 50, N)], ['오버 t58', keeperRun(simK, seed + 9000, 58, N)]];
  ctx.check('keeper.table', 'INFO', null, null, `C4 구석 조준 16–20 m (${N}번씩, 슛 5 vs 수비 5) 골 / 막힘 / 골대 / 빗나감 — ${rows.map(([k, r]) => `${k}: ${fmt(pct(r.goal, r.n), 0)}% / ${fmt(pct(r.saved, r.n), 0)}% / ${fmt(pct(r.post, r.n), 0)}% / ${fmt(pct(r.miss, r.n), 0)}%`).join(' | ')}`);
  const half = rows[0][1];
  ctx.check('keeper.superOnlyStrong', half.sup <= half.fingertip ? 'PASS' : 'FAIL', half.sup, `≤ ${half.fingertip}`, `C5 반 단계 슛을 막은 선방은 슈퍼세이브가 아니다(손끝 세이브만): super ${half.sup} · 손끝 ${half.fingertip} / 선방 ${half.saved}`);
  const pg = pct(perf.goal, perf.n); const fg = pct(rows[1][1].goal, rows[1][1].n); const f50 = pct(rows[3][1].goal, rows[3][1].n); const og = pct(rows[4][1].goal, rows[4][1].n);
  ctx.check('keeper.powerScores', pg > Math.max(fg, f50) && og < Math.max(fg, f50, 1) ? 'PASS' : 'FAIL', Number(pg.toFixed(1)), null, `C6 골 비율: 퍼펙트 ${fmt(pg, 0)}% > 풀 ${fmt(fg, 0)}% · ${fmt(f50, 0)}% > 오버 ${fmt(og, 0)}%`);
  return { perf, rows };
}

// ── D. 조준 (FOOTBALL2 4.3 조준 결함 고치기) ───────────────────────────────────

function aimWant(deg) {
  const A = SH.aim;
  const off = Math.abs(deg) - A.straightDeg;
  if (off < 0) return null;                                        // 자동(골키퍼 반대쪽)
  return Math.sign(deg) * (A.innerFrac + (1 - A.innerFrac) * Math.min(1, off / A.spanDeg)) * A.goalHalf;
}

function suiteAim(ctx, sim, seed) {
  const A = SH.aim;
  const bad = [];
  // D1 식: 골키퍼를 +z 0.8 에 세우고(자동 조준 = −autoSide) 스틱 각 φ 별 겨냥 z
  const m = scene(sim, seed + 20, { at: { d: 18, deg: 0 }, shot: 10, settle: 4 });
  const me = m.players[ME]; const gk = m.players[OGK];
  sim.debugScenario(m, { type: 'place', player: OGK, x: gk.x, z: 0.8, yaw: gk.yaw });
  sim.debugScenario(m, { type: 'place', player: 3, x: L - 16, z: 0, yaw: Math.PI / 2 });
  sim.step(m, [NEUTRAL]);                                           // 자리 옮기기는 다음 걸음에 적용된다
  me.cmd.mx = 0; me.cmd.mz = 0;
  m.core.pl[ME].aimT = -1e9;                                        // 잡아 둔 스틱 없음
  const neutral = shotAim(m, me);
  if (!neutral.goal || Math.abs(neutral.tz + A.autoSide) > 1e-9) bad.push(`중립: ${fmt(neutral.tz, 3)} (기대 ${-A.autoSide})`);
  const cases = [0, 5, 11.9, -11.9, 12.1, 24, 36, 60, 90, 150, -12.1, -36, -60, -90];
  const got = [];
  for (const deg of cases) {
    const st = stickAt(me, deg);
    me.cmd.mx = st.mx; me.cmd.mz = st.mz;
    const a = shotAim(m, me);
    const w = aimWant(deg);
    const want = w === null ? -A.autoSide : w;
    got.push(`${deg}°→${fmt(a.tz, 3)}`);
    if (!a.goal || Math.abs(a.tz - want) > 1e-6) bad.push(`φ ${deg}°: ${fmt(a.tz, 4)} (기대 ${fmt(want, 4)})`);
  }
  // 골키퍼가 −z 에 있으면 자동 조준은 +autoSide
  sim.debugScenario(m, { type: 'place', player: OGK, x: gk.x, z: -0.8, yaw: gk.yaw });
  sim.step(m, [NEUTRAL]);
  m.core.pl[ME].aimT = -1e9;
  { const st = stickAt(me, 0); me.cmd.mx = st.mx; me.cmd.mz = st.mz; const a = shotAim(m, me); if (Math.abs(a.tz - A.autoSide) > 1e-9) bad.push(`정면 스틱 · 골키퍼 −z: ${fmt(a.tz, 3)} (기대 ${A.autoSide})`); }
  const ex = (d) => fmt(aimWant(d), 4);
  ctx.check('aim.rule', bad.length ? 'FAIL' : 'PASS', cases.length + 2 - bad.length, cases.length + 2, `D1 조준 식 ${cases.length + 2 - bad.length}/${cases.length + 2}: 중립 · 정면 스틱(|φ| < ${A.straightDeg}°) = 골키퍼 반대쪽 ${A.autoSide} · φ 12.1° → ${ex(12.1)} · 36° → ${ex(36)} · 60°–150° → ${ex(60)} (${got.slice(0, 9).join(' ')})${bad.length ? ` — ${bad.slice(0, 3).join(' / ')}` : ''}`);

  // D2 AI 는 옛 방식(스틱 z = 겨냥 z) 그대로
  {
    const mate = m.players[3];
    const bad2 = [];
    for (const [mx, mz, want] of [[0.866, 0.5, 0.5 * A.goalHalf], [1, 0, 0], [0, -1, -A.goalHalf]]) {
      mate.cmd.mx = mx; mate.cmd.mz = mz;
      const a = shotAim(m, mate);
      if (!a.goal || Math.abs(a.tz - want) > 1e-6) bad2.push(`(${mx}, ${mz}): ${fmt(a.tz, 3)} (기대 ${fmt(want, 3)})`);
    }
    mate.cmd.mx = 0; mate.cmd.mz = 0;
    ctx.check('aim.ai', bad2.length ? 'FAIL' : 'PASS', 3 - bad2.length, 3, `D2 AI(p.ctrl < 0)의 겨냥은 옛 방식(스틱 z × goalHalf) — A 단계가 새 식으로 옮긴다${bad2.length ? ` — ${bad2.join(' / ')}` : ''}`);
  }

  // D3 실제 슛(슛 10 = 오차 0): 스틱을 차는 틱까지 민 경우 · B 와 함께 놓은 경우(잡아 둔 스틱) · 정면 스틱(골키퍼 반대쪽)
  const bad3 = [];
  const runs = [
    ['구석 −60° (계속 밂)', -60, 'keep', -A.goalHalf],
    ['구석 −60° (B 와 함께 놓음)', -60, 'drop', -A.goalHalf],
    ['36° (B 와 함께 놓음)', -36, 'drop', aimWant(-36)],
    ['정면 스틱', 0, 'keep', -A.autoSide],
    ['스틱 없음', null, 'drop', -A.autoSide],
  ];
  const seen = [];
  for (const [name, deg, mode, want0] of runs) {
    const mm = scene(sim, seed + 21, { at: { d: 18, deg: 0 }, shot: 10, settle: 4 });
    const g2 = mm.players[OGK];
    sim.debugScenario(mm, { type: 'place', player: OGK, x: g2.x, z: 0.8, yaw: g2.yaw });
    const st = deg === null ? null : stickAt(mm.players[ME], deg);
    const seq = hold(38, st);
    if (mode === 'keep' && st) for (let k = 0; k < SH.startupTicks + 2; k++) seq.push(press(st));
    const at = { x: 0, z: 0 };
    const r = play(sim, mm, seq, { max: 160, watch: (m2, k, rec) => { if (k === rec.kTick) { at.x = m2.players[ME].x; at.z = m2.players[ME].z; } } });
    const cz = r.cross ? r.cross.z : NaN;
    // 모으는 동안 스틱 쪽으로 조금 걷는다 — φ 는 찬 자리에서 본 골문 방향과 스틱의 각
    let want = want0;
    if (deg !== null && st) {
      const rel = (Math.atan2(st.mz, st.mx) - Math.atan2(-at.z, L - at.x)) / DEG;
      const w = aimWant(rel);
      want = w === null ? -A.autoSide : w;
    }
    const dGoal = L - (r.shot ? r.shot.x : L - 18);
    const z0 = r.shot ? r.shot.z : 0;
    const wantCross = z0 + (want - z0) * (dGoal - R) / dGoal;
    seen.push(`${name}: 겨냥 ${r.shot ? fmt(r.shot.tz, 3) : '-'} · 통과 z ${fmt(cz, 2)}`);
    if (!r.shot || Math.abs(r.shot.tz - want) > 0.02 || !(Math.abs(cz - wantCross) <= 0.08)) bad3.push(`${name}: tz ${r.shot ? fmt(r.shot.tz, 3) : '없음'} · 통과 ${fmt(cz, 3)} (기대 ${fmt(want, 3)} · ${fmt(wantCross, 3)})`);
  }
  ctx.check('aim.shots', bad3.length ? 'FAIL' : 'PASS', runs.length - bad3.length, runs.length, `D3 실제 슛의 겨냥 ${runs.length - bad3.length}/${runs.length} (골키퍼 +z 0.8, 18 m 정면, 슛 10) — ${seen.join(' | ')}${bad3.length ? ` — ${bad3.slice(0, 2).join(' / ')}` : ''}`);
}

// ── E. 애프터터치 ──────────────────────────────────────────────────────────────

/** t 틱 모아 찬 뒤(스틱 중립) 공이 떠난 다음 틱부터 stick 을 민다. 돌려주는 값: play 의 기록 + maxWy · topAdj 의 끝 값 · 가장 큰 |topAdj|. */
function flyWith(sim, seed, t, stick) {
  const mk = () => scene(sim, seed, { at: { d: 22, deg: 0 }, shot: 10, keeper: false, settle: 4 });
  const first = play(sim, mk(), hold(t), { max: t + 12 });
  const seq = hold(t);
  while (seq.length < first.kTick) seq.push(NEUTRAL);
  if (stick) for (let k = 0; k < 60; k++) seq.push(press(stick));
  const st = { maxWy: 0, top: 0, maxTop: 0 };
  const r = play(sim, mk(), seq, { max: t + 170, watch: (m) => {
    const b = m.ball;
    if (b.shot && b.mode === 'free') { st.maxWy = Math.max(st.maxWy, Math.abs(b.wy)); st.top = b.shot.topAdj || 0; st.maxTop = Math.max(st.maxTop, Math.abs(st.top)); }
  } });
  return { r, st };
}

function suiteAftertouch(ctx, sim, seed) {
  const AT = SH.aftertouch;
  const base = flyWith(sim, seed + 30, 38, null);
  const side = flyWith(sim, seed + 30, 38, { mx: 0, mz: 1 });
  const side2 = flyWith(sim, seed + 30, 38, { mx: 0, mz: -1 });
  const dz = Math.max(Math.abs(side.r.cross.z - base.r.cross.z), Math.abs(side2.r.cross.z - base.r.cross.z));
  const okSide = dz <= 0.01 && side.st.maxWy === 0 && side2.st.maxWy === 0 && !side.r.ev.some((x) => x.e.type === 'curve');
  ctx.check('after.side', okSide ? 'PASS' : 'FAIL', Number(dz.toFixed(4)), '≤ 0.01', `E1 일반 슛의 옆 애프터터치 0: 22 m 에서 스틱을 옆으로 끝까지 밀어도 통과 z 차이 ${fmt(dz, 4)} m · 옆 회전 ${fmt(Math.max(side.st.maxWy, side2.st.maxWy), 2)} rad/s (sideMax ${JSON.stringify(AT.sideMax)})`);
  const fwd = flyWith(sim, seed + 30, 38, { mx: 1, mz: 0 });
  const back = flyWith(sim, seed + 30, 38, { mx: -1, mz: 0 });
  const y0 = base.r.cross.y; const yf = fwd.r.cross.y; const yb = back.r.cross.y;
  const okTop = yf < y0 - 0.1 && yb > y0 + 0.1 && Math.abs(fwd.st.maxTop - AT.topMax) < 1e-6 && Math.abs(back.st.maxTop - AT.topMax) < 1e-6 && fwd.st.top > 0 && back.st.top < 0;
  ctx.check('after.top', okTop ? 'PASS' : 'FAIL', `${fmt(yf)}/${fmt(y0)}/${fmt(yb)}`, null, `E2 위아래 애프터터치: 통과 높이 앞으로 밂 ${fmt(yf)} < 중립 ${fmt(y0)} < 뒤로 밂 ${fmt(yb)} m · 더한 회전 ${fmt(fwd.st.top, 1)} / ${fmt(back.st.top, 1)} rad/s (한계 ±${AT.topMax})`);
  const o0 = flyWith(sim, seed + 31, 58, null);
  const o1 = flyWith(sim, seed + 31, 58, { mx: 1, mz: 0 });
  const same = o0.r.cross && o1.r.cross && Math.abs(o0.r.cross.y - o1.r.cross.y) < 1e-9 && Math.abs(o0.r.cross.z - o1.r.cross.z) < 1e-9 && o1.st.maxTop === 0;
  ctx.check('after.over', same && o1.r.shot.band === 'over' ? 'PASS' : 'FAIL', o1.st.maxTop, 0, `E3 오버차지는 애프터터치 없음(overScale ${AT.overScale}): 스틱을 밀어도 통과 자리 같음 (${o0.r.cross ? `${fmt(o0.r.cross.z)}, ${fmt(o0.r.cross.y)}` : '-'} = ${o1.r.cross ? `${fmt(o1.r.cross.z)}, ${fmt(o1.r.cross.y)}` : '-'})`);
}

// ── F. 사건 · 정지 ─────────────────────────────────────────────────────────────

function suiteEvents(ctx, sim, seed) {
  const bands = FEEL.classes.kick_shot.bands;
  const bad = [];
  const rows = [];
  const me5 = statLerp(SH.speedMax, 5);
  for (const [t, band, style, grade] of [[10, 'tap', 'drive', 'weak'], [30, 'half', 'low', 'good'], [38, 'full', 'drive', 'good'], [43, 'perfect', 'knuckle', 'perfect'], [58, 'over', 'drive', 'over']]) {
    const m = scene(sim, seed + 40 + t, { at: { d: 18, deg: 0 }, shot: 5, keeper: false, settle: 4 });
    const r = play(sim, m, hold(t), { max: t + 40 });
    const s = r.shot; const k = r.kick;
    if (!s || !k) { bad.push(`t${t}: 슛 없음`); continue; }
    const cls = band === 'perfect' ? 'kick_perfect' : 'kick_shot';
    const want = band === 'perfect' ? { hitStop: FEEL.classes.kick_perfect.hitStop, scope: FEEL.classes.kick_perfect.scope } : bands[band];
    const stopOk = want.scope === 'global' ? r.freeze === want.hitStop : (r.freeze === 0 && r.hs.me === want.hitStop && r.hs.global === 0);
    const evOk = k.cls === cls && k.band === band && k.kind === 'shot' && s.style === style && s.grade === grade && s.band === band && s.t === t && s.pf === 40 && s.pt === 46
      && Math.abs(s.power - s.speed / me5) < 1e-9 && r.shotObj && r.shotObj.knuckle === (style === 'knuckle') && r.shotObj.band === band;
    rows.push(`${band} ${want.scope === 'global' ? 'G' : 'L'}${want.hitStop}`);
    if (!stopOk) bad.push(`t${t} ${band}: 정지 전체 ${r.freeze} · 선수 ${r.hs.me} (기대 ${want.scope} ${want.hitStop})`);
    if (!evOk) bad.push(`t${t}: kick ${k.cls}/${k.band} shot ${s.style}/${s.grade}/${s.band}/t${s.t}/${s.pf}–${s.pt}/power ${fmt(s.power, 3)}`);
  }
  // 16 m 안의 퍼펙트는 무회전이 아니다
  {
    const m = scene(sim, seed + 49, { at: { d: 12, deg: 0 }, shot: 5, keeper: false, settle: 4 });
    const r = play(sim, m, hold(43), { max: 90 });
    if (!r.shot || r.shot.style !== 'drive' || r.shot.grade !== 'perfect' || (r.shotObj && r.shotObj.knuckle)) bad.push(`12 m 퍼펙트: style ${r.shot ? r.shot.style : '없음'} (기대 drive)`);
  }
  ctx.check('event.shot', bad.length ? 'FAIL' : 'PASS', bad.length, 0, `F1 단계별 사건 · 정지: ${rows.join(' · ')} (kick.cls kick_shot | kick_perfect · kick.band · shot{style, grade, band, t, pf, pt, power} · 18 m 퍼펙트 = style 'knuckle', 12 m = 'drive')${bad.length ? ` — ${bad.slice(0, 3).join(' / ')}` : ''}`);

  // F2 걷어내기: 자기 진영에서 골문을 겨눌 수 없으면 kind 'clear' · cls 'kick_clear' (정지 L2), shot 사건 없음
  {
    const m = scene(sim, seed + 50, { at: { d: L + 10, deg: 0 }, shot: 5, keeper: false, settle: 4 });
    const seq = hold(30);
    let kick = null; let hs = null; let shot = false; let frozen = 0; let kt = -1;
    for (let i = 0; i < 60; i++) {
      const st0 = m.simTick;
      sim.step(m, [seq[i] || NEUTRAL]);
      if (kt >= 0 && m.simTick === st0) frozen++;
      for (const e of m.events) {
        if (e.type === 'kick' && !kick) { kick = e; kt = i; hs = { g: m.time.hitStop, me: m.players[ME].hitStop }; }
        if (e.type === 'shot') shot = true;
      }
    }
    const C = FEEL.classes.kick_clear;
    const ok = kick && kick.kind === 'clear' && kick.cls === 'kick_clear' && !shot && frozen === 0 && hs.me === C.hitStop && hs.g === 0;
    ctx.check('event.clear', ok ? 'PASS' : 'FAIL', kick ? kick.cls : null, 'kick_clear', `F2 걷어내기: ${kick ? `kind ${kick.kind} · cls ${kick.cls} · 정지 선수 ${hs.me} 전체 ${frozen}` : 'kick 없음'} (기대 clear · kick_clear · L${C.hitStop}) · shot 사건 ${shot ? '있음' : '없음'}`);
  }
}

// ── G. 연출 계약 (S6, FEEL F-08 · F-09 · F-13) ─────────────────────────────────

/** 슛을 찬 틱에 공을 (L − r, cy, cz) 쪽으로 빠르기 V 로 고쳐 쏜다 (회전 0). roll = 땅으로 굴림. */
function reaim(cz, cy, V, roll) {
  return (m, k, rec) => {
    if (k !== rec.kTick) return;
    const b = m.ball;
    const dx = L - R - b.x; const dz = cz - b.z;
    const d = Math.hypot(dx, dz);
    const T = d / V;
    b.vx = (dx / d) * V; b.vz = (dz / d) * V;
    b.vy = roll ? 0 : (cy - b.y) / T + 0.5 * 20 * T;
    b.wx = 0; b.wy = 0; b.wz = 0;
  };
}

function nearWant(c) {
  const NM = SH.nearMiss;
  const zOut = Math.abs(c.z) - HW; const yOut = c.y - GH;
  if (!((zOut > 0 || yOut > 0) && zOut <= NM.wide && yOut <= NM.over)) return null;
  const over = Math.max(0, yOut) * NM.wide >= Math.max(0, zOut) * NM.over;
  return { part: over ? 'over' : 'wide', dist: Math.round(Math.max(0, over ? yOut : zOut) * 100) / 100 };
}

function suitePresent(ctx, sim, simK, seed) {
  const NM = SH.nearMiss; const E = SH.edge;
  // G1 nearMiss: 골문 밖으로 지난 자리가 옆 wide · 위 over 안이면 한 번, part · dist 는 따로 잰 통과 자리와 같다
  {
    const T = [[HW + 0.35, 1.0], [HW + 1.0, 0.8], [-(HW + 0.8), 1.0], [HW + 1.35, 0.6], [HW + 1.9, 0.8], [0.5, GH + 0.6], [0, GH + 0.75], [-1.0, GH + 1.0], [0, GH + 1.4], [HW + 0.4, GH + 0.9], [HW + 1.2, GH + 0.3], [1.5, 1.0]];
    const bad = []; const cnt = { wide: 0, over: 0, none: 0 }; const seen = [];
    for (const [cz, cy] of T) {
      const m = scene(sim, seed + 60, { at: { d: 14, deg: 0 }, shot: 10, keeper: false, settle: 4 });
      const r = play(sim, m, hold(30), { max: 140, tail: 6, watch: reaim(cz, cy, 30) });
      if (!r.cross) { bad.push(`(${fmt(cz)}, ${fmt(cy)}): 골라인을 지나지 않음`); continue; }
      const want = nearWant(r.cross);
      const n = r.ev.filter((x) => x.e.type === 'nearMiss');
      cnt[want ? want.part : 'none']++;
      seen.push(`(${fmt(r.cross.z, 2)}, ${fmt(r.cross.y, 2)})→${n.length ? `${n[0].e.part} ${n[0].e.dist}` : '없음'}`);
      if (!want) { if (n.length) bad.push(`(${fmt(r.cross.z)}, ${fmt(r.cross.y)}): nearMiss 가 났음(${n[0].e.part} ${n[0].e.dist})`); continue; }
      const e = n.length ? n[0].e : null;
      if (n.length !== 1 || e.part !== want.part || Math.abs(e.dist - want.dist) > 0.02 || e.by !== ME || e.cls !== 'near_miss' || Math.abs(e.z - r.cross.z) > 0.02 || Math.abs(e.y - r.cross.y) > 0.02) {
        bad.push(`(${fmt(r.cross.z)}, ${fmt(r.cross.y)}): ${e ? `${e.part} ${e.dist} ×${n.length}` : '없음'} (기대 ${want.part} ${want.dist})`);
      }
    }
    // 골대에 맞은 슛은 ballPost 가 그 순간 — nearMiss 를 겹쳐 내지 않는다
    let postNote = '';
    {
      const m = scene(sim, seed + 61, { at: { d: 14, deg: 0 }, shot: 10, keeper: false, settle: 4 });
      const r = play(sim, m, hold(30), { max: 160, tail: 40, watch: reaim(HW, 1.0, 30) });
      const n = r.ev.filter((x) => x.e.type === 'nearMiss').length;
      postNote = ` · 골대 맞은 슛: ballPost ${r.post ? '있음' : '없음'} · nearMiss ${n}`;
      if (!r.post || n) bad.push(`골대: ballPost ${r.post ? '있음' : '없음'} · nearMiss ${n}`);
    }
    const enough = cnt.wide >= 3 && cnt.over >= 2 && cnt.none >= 3;
    ctx.check('present.nearMiss', !bad.length && enough ? 'PASS' : 'FAIL', T.length - bad.length, T.length, `G1 nearMiss(옆 ≤ ${NM.wide} m · 위 ≤ ${NM.over} m, part · dist): 옆 ${cnt.wide} · 위 ${cnt.over} · 없음 ${cnt.none} — ${seen.join(' ')}${postNote}${bad.length ? ` — ${bad.slice(0, 3).join(' / ')}` : ''}`);
  }

  // G2 edge: 골 · 골대 · 빗나감에 같은 조건(결과를 알려 주지 않는다), 가운데 · 느린 슛 · 골키퍼가 닿는 슛 · cooldown 은 없음/슬로 없음
  {
    const bad = []; const seen = [];
    const shoot = (cz, cy, V, o = {}) => {
      const m = scene(o.keeper ? sim : sim, seed + 62, { at: { d: 14, deg: 0 }, shot: 10, keeper: !!o.keeper, settle: 4 });
      if (o.keeper) sim.debugScenario(m, { type: 'place', player: OGK, x: L - 1.0, z: o.gkZ, yaw: -Math.PI / 2 });
      if (o.cool) m.core.shotFx.edgeT = m.simTick;
      return play(sim, m, hold(30), { max: 170, tail: 30, watch: reaim(cz, cy, V, o.roll) });
    };
    const yes = [['골(구석 안)', HW - 0.35, 1.0, (r) => r.goal], ['골대', HW, 1.0, (r) => !!r.post], ['빗나감(옆 1 m)', HW + 1.0, 1.0, (r) => !r.goal && !r.post && !!r.near], ['위로 0.5 m', 0.4, GH + 0.5, (r) => !r.goal && !!r.near]];
    const slowSeen = [];
    for (const [name, cz, cy, outcome] of yes) {
      const r = shoot(cz, cy, 28);
      const e = r.edge ? r.edge.e : null;
      const sl = r.slows[SLOW_TAG.edge];
      const lead = r.edge && r.cross ? r.cross.k - r.edge.k : r.edge && r.post ? r.ev.find((x) => x.e === r.post).k - r.edge.k : NaN;
      seen.push(`${name}: edge ${e ? `슬로 ${e.slow} · ${fmt(lead, 0)}걸음 앞` : '없음'}`);
      if (!e || e.slow !== true || !sl || sl.scale !== E.scale || sl.ticks !== E.slowTicks || sl.k !== r.edge.k || e.by !== ME || !(lead >= 4 && lead <= E.ticks + E.slowTicks) || !outcome(r)) {
        bad.push(`${name}: edge ${e ? JSON.stringify({ slow: e.slow, lead }) : '없음'} · 슬로 ${sl ? `${sl.scale}×${sl.ticks}@${sl.k}` : '없음'} · 결과 ${r.goal ? '골' : r.post ? '골대' : r.near ? '아까움' : '기타'}`);
      }
      if (sl) slowSeen.push(`${sl.scale}×${sl.ticks}`);
      if (e && r.cross && (Math.abs(e.z - r.cross.z) > 0.12 || Math.abs(e.y - r.cross.y) > 0.2)) bad.push(`${name}: 예고 자리 (${fmt(e.z)}, ${fmt(e.y)}) ≠ 통과 (${fmt(r.cross.z)}, ${fmt(r.cross.y)})`);
    }
    if (new Set(slowSeen).size > 1) bad.push(`결과마다 슬로가 다름: ${slowSeen.join(', ')}`);
    const no = [['가운데', 0.3, 0.9, 28, {}], ['느린 공(굴림)', HW - 0.35, R, 14, { roll: true }], ['골키퍼가 닿음', HW - 0.35, 1.0, 28, { keeper: true, gkZ: HW - 0.6 }], ['멀리 빗나감(옆 2.2 m)', HW + 2.2, 1.0, 28, {}]];
    for (const [name, cz, cy, V, o] of no) {
      const r = shoot(cz, cy, V, o);
      seen.push(`${name}: edge ${r.edge ? '있음' : '없음'}`);
      if (r.edge || r.slows[SLOW_TAG.edge]) bad.push(`${name}: edge 가 났음`);
    }
    {
      const r = shoot(HW - 0.35, 1.0, 28, { cool: true });
      const e = r.edge ? r.edge.e : null;
      seen.push(`cooldown 안: edge ${e ? `슬로 ${e.slow}` : '없음'}`);
      if (!e || e.slow !== false || r.slows[SLOW_TAG.edge]) bad.push(`cooldown 안: ${e ? `slow ${e.slow}` : 'edge 없음'} · 슬로 ${r.slows[SLOW_TAG.edge] ? '걸림' : '없음'} (기대 edge 있음 · slow false)`);
    }
    ctx.check('present.edge', bad.length ? 'FAIL' : 'PASS', bad.length, 0, `G2 edge(골라인 ${E.ticks}틱 앞, 틀 안 ${E.inside} m – 밖 ${E.outside} m · 위 ${E.over} m, ≥ ${E.minSpeed} m/s, 슬로 ${E.scale} × ${E.slowTicks}틱, cooldown ${E.cooldown}틱) — ${seen.join(' | ')}${bad.length ? ` — ${bad.slice(0, 3).join(' / ')}` : ''}`);
  }

  // G3 결정 순간 슬로: 슈퍼세이브감인 유효 슛에 골키퍼가 다이빙을 시작한 틱에 태그 'save' (접촉까지 minLead 틱 이상)
  {
    const S = GK.saveSlow;
    let n = 0; let dive = 0; let slow = 0; let badN = 0; let sup = 0; let saved = 0; const leads = [];
    for (let i = 0; i < 30; i++) {
      const d = [20, 22, 24][i % 3];
      const m = scene(simK, seed + 7100 + i, { at: { d, deg: [-15, 0, 15][Math.floor(i / 3) % 3] }, shot: 10, def: 10, settle: 30 });
      const st = stickAt(m.players[ME], 60 * (i % 2 ? 1 : -1));
      const r = play(simK, m, hold(38, st), { max: 220, tail: 20 });
      if (!r.shot) continue;
      n++;
      if (r.dive) dive++;
      const sl = r.slows[SLOW_TAG.save];
      if (r.save) { saved++; if (r.save.super) sup++; }
      if (sl && r.dive && sl.k === r.dive.k) {
        slow++;
        if (sl.scale !== S.scale || sl.ticks !== S.ticks || !r.shot.onTarget) badN++;
        if (r.save) leads.push(r.ev.find((x) => x.e === r.save).k - r.dive.k);
      }
    }
    const ok = slow >= 3 && badN === 0;
    ctx.check('present.saveSlow', ok ? 'PASS' : 'FAIL', slow, '≥ 3', `G3 결정 순간 슬로(태그 'save', ${S.scale} × ${S.ticks}틱, 접촉 ${S.minLead}틱 이상 앞): 슛 10 풀차지 20–24 m vs 수비 10 ${n}번 — 다이빙 ${dive} · 다이빙 틱의 슬로 ${slow} · 값 어긋남 ${badN} · 선방 ${saved}(슈퍼 ${sup}) · 다이빙→선방 ${leads.length ? `${Math.min(...leads)}–${Math.max(...leads)}걸음` : '-'}`);
  }

  // G4 골키퍼 몸막기: 손으로 잡을 수 없는 동안(reacq) 몸에 맞은 슛 → save{kind:'block', cls:'gk_block'} · 선방 기록 · gk_block 정지
  {
    const m = scene(sim, seed + 64, { at: { d: 12, deg: 0 }, shot: 10, settle: 10 });
    const saves0 = m.teams[1].stats.saves;
    const r = play(sim, m, hold(30), { max: 140, tail: 14, watch: (mm, k, rec) => {
      mm.players[OGK].reacq = 100;
      if (k === rec.kTick) { const b = mm.ball; const g = mm.players[OGK]; const dx = g.x - b.x; const dz = g.z - b.z; const d = Math.hypot(dx, dz); b.vx = (24 * dx) / d; b.vz = (24 * dz) / d; b.vy = 4; b.wx = 0; b.wy = 0; b.wz = 0; }
    } });
    const sv = r.save; const n = r.ev.filter((x) => x.e.type === 'save').length;
    const body = r.body;
    const ok = sv && n === 1 && sv.kind === 'block' && sv.cls === 'gk_block' && sv.gk === OGK && sv.by === ME && sv.super === false && body && body.block && body.victim === OGK
      && m.teams[1].stats.saves === saves0 + 1 && !r.catch && !r.parry;
    ctx.check('present.block', ok ? 'PASS' : 'FAIL', sv ? sv.kind : null, 'block', `G4 골키퍼 몸막기: ${sv ? `save{kind:'${sv.kind}', cls:'${sv.cls}', super:${sv.super}} ×${n}` : 'save 없음'} · ballBody ${body ? `${body.cls}${body.block ? ' block' : ''}` : '없음'} · 선방 기록 +${m.teams[1].stats.saves - saves0}`);
  }

  // G5 오버헤드 예고 슬로: 접촉 lead 틱 앞부터 태그 'aerial', 사건 kick.cls 'overhead' · shot.kind 'overhead'
  {
    const AO = BALANCE.aerial.slow.overhead;
    const want = FEEL.classes.overhead && FEEL.classes.overhead.slowmo ? FEEL.classes.overhead.slowmo : AO;
    const m = scene(sim, seed + 65, { keeper: false, settle: 0 });
    sim.debugScenario(m, { type: 'place', player: ME, x: L - 10, z: 0, yaw: -Math.PI / 2 });
    sim.debugScenario(m, { type: 'ball', x: L - 13, y: 2.2, z: 0, vx: 6, vy: 3, vz: 0 });
    let kick = null; let shot = null; let slow = null; let started = -1; let contact = -1; let sub = '';
    for (let i = 0; i < 80; i++) {
      sim.step(m, [i >= 6 && i < 8 ? press({ b: true }) : NEUTRAL]);
      const me = m.players[ME];
      if (started < 0 && me.state === 'aerial') { started = i + 1; contact = me.act.contact; sub = me.sub; }
      for (const s of m.time.slows) if (s.tag === SLOW_TAG.aerial && !slow) slow = { k: i + 1, scale: s.scale, ticks: s.ticks };
      for (const e of m.events) { if (e.type === 'kick' && !kick) kick = { k: i + 1, e }; if (e.type === 'shot' && !shot) shot = e; }
    }
    const lead = slow && started >= 0 ? started + contact - 1 - slow.k : NaN;      // 슬로가 걸린 틱에서 접촉까지 남은 선수 틱(슬로가 없었다면)
    const ok = sub === 'overhead' && slow && slow.scale === want.scale && slow.ticks === want.ticks && kick && kick.e.cls === 'overhead' && kick.e.kind === 'overhead' && shot && shot.kind === 'overhead' && kick.k > slow.k
      && Math.abs(lead - AO.lead) <= 1;
    ctx.check('present.aerialSlow', ok ? 'PASS' : 'FAIL', slow ? slow.k : null, null, `G5 오버헤드 예고 슬로: ${sub || '공중 동작 없음'} 시작 @${started} · 접촉 ${contact}틱 뒤 · 슬로 ${slow ? `'aerial' ${slow.scale} × ${slow.ticks}틱 @${slow.k} (접촉 ${fmt(lead, 0)}틱 앞, 기대 ${AO.lead})` : '없음'} · kick ${kick ? `${kick.e.kind}/${kick.e.cls} @${kick.k}` : '없음'} · shot ${shot ? shot.kind : '없음'}`);
  }
}

// ── H. 결정론 ──────────────────────────────────────────────────────────────────

function suiteDeterminism(ctx, simK, seed) {
  const once = () => {
    const m = scene(simK, seed + 80, { at: { d: 18, deg: 10 }, shot: 5, def: 5, settle: 30 });
    const r = play(simK, m, hold(43, stickAt(m.players[ME], 60)), { max: 260, tail: 60 });
    const evs = r.ev.map((x) => `${x.k}:${JSON.stringify(x.e)}`).join('\n');
    return { h: worldHash(m), evs, n: r.ev.length, fx: JSON.stringify(m.core.shotFx) };
  };
  const a = once(); const b = once();
  const ok = a.h === b.h && a.evs === b.evs && a.fx === b.fx;
  ctx.check('determinism', ok ? 'PASS' : 'FAIL', a.h, b.h, `H1 같은 씨앗 · 같은 입력(퍼펙트 슛 vs 골키퍼) 두 번: 사건 ${a.n}개 ${a.evs === b.evs ? '같음' : '다름'} · 해시 ${a.h === b.h ? '같음' : '다름'} · 슛 기록 ${a.fx === b.fx ? '같음' : '다름'}`);
}

// ── 공정함 알림 ────────────────────────────────────────────────────────────────

function infoFair(ctx) {
  const ms = 1000 / 60;
  const row = (st, pr, ti) => { const w = sweetWidth(st, pr, ti); const f = sweetFrom(w); return { w, f, t: f + w - 1 }; };
  const hit = (w, sd) => 2 * phi((w * ms) / 2 / sd) - 1;
  const tbl = [[1, '슛 1'], [5, '슛 5'], [10, '슛 10']].map(([st, name]) => {
    const a = row(st, false, false); const b = row(st, true, false); const c = row(st, false, true); const d = row(st, true, true);
    return `${name}: ${a.w}프레임(${fmt(a.w * ms, 0)} ms, 막대 ${a.f}–${a.t}) · 압박 ${b.w} · 지침 ${c.w} · 둘 다 ${d.w}`;
  });
  ctx.check('fair.window', 'INFO', null, null, `공정함 1 — 스윗스팟 창(60 Hz 프레임). 모으는 빠르기는 누구나 1틱에 1칸(막대 0–${SH.autoReleaseTicks} = ${fmt(SH.autoReleaseTicks * ms / 1000, 2)}초, 창 가운데 ${SH.sweet.centre}틱 = ${fmt(SH.sweet.centre * ms, 0)} ms), 슬로 배율 s 에서는 창이 1/s 배 길어진다. ${tbl.join(' | ')} | 최소 ${SH.sweet.min}프레임(${fmt(SH.sweet.min * ms, 0)} ms)`);
  const sds = [40, 50, 60];
  const ws = [4, 5, 7, 9];
  ctx.check('fair.hitRate', 'INFO', null, null, `공정함 2 — 사람의 기대 적중률(창 가운데를 노린 떼기의 시간 오차가 정규분포 σ 라고 보면 2Φ(w·8.33/σ) − 1): ${sds.map((sd) => `σ ${sd} ms → ${ws.map((w) => `${w}프레임 ${fmt(100 * hit(w, sd), 0)}%`).join(' · ')}`).join(' | ')}. 보통 사람(σ 40–60 ms)이 슛 5 로 자유롭게 찰 때 67–86%, 압박 속(5프레임) 51–70%.`);
}

// ── 경기 지표 (AI 대 AI — A 단계가 목표를 켠다. 지금은 WARN 만) ─────────────────

function suiteMatches(ctx, opts) {
  const n = Math.max(1, opts.matches | 0);
  const sim = ctx.sims.sim;
  const T = ctx.lists.teams; const P = ctx.lists.pitches;
  const a = { goals: 0, normal: 0, special: 0, own: 0, shots: 0, onT: 0, far: 0, perfGround: 0, ground: 0, air: 0, band: {}, goalBand: {}, saves: {}, sup: 0, post: 0, edge: 0, edgeSlow: 0, edgeGoal: 0, near: 0, play: 0, strong: 0 };
  for (let i = 0; i < n; i++) {
    const home = T[i % T.length];
    let away = T[(3 * i + 1) % T.length];
    if (away === home && T.length > 1) away = T[(3 * i + 2) % T.length];
    const diff = Array.isArray(ctx.lists.diff) ? ctx.lists.diff.slice() : ['normal', 'normal'];
    const m = sim.createMatch({ home, away, pitch: P[i % P.length], seed: (opts.seed || 1) + i, difficulty: diff, halfSeconds: opts.half || 120, headless: true, humans: [], options: { hazards: opts.hazards !== false } });
    let last = null; let edgeTick = -1e9; let guard = 0;
    while (m.phase !== 'ended' && guard++ < 400000) {
      sim.step(m, []);
      if (m.phase === 'play') a.play++;
      for (const e of m.events) {
        if (e.type === 'shot') {
          a.shots++; if (e.onTarget) a.onT++;
          if (e.dist >= 16) a.far++;
          const band = e.band || 'air';
          a.band[band] = (a.band[band] || 0) + 1;
          if (e.band) { a.ground++; if (e.band === 'perfect') a.perfGround++; } else a.air++;
          last = { by: e.by, band, tick: m.tick };
        } else if (e.type === 'goal') {
          a.goals++;
          if (e.own) a.own++;
          else if (e.special) a.special++;
          else { a.normal++; const k = last && last.by === e.scorer && m.tick - last.tick < 240 ? last.band : 'other'; a.goalBand[k] = (a.goalBand[k] || 0) + 1; }
          if (m.tick - edgeTick < 90) a.edgeGoal++;
          edgeTick = -1e9;
        } else if (e.type === 'save') { a.saves[e.kind] = (a.saves[e.kind] || 0) + 1; if (e.super) a.sup++; }
        else if (e.type === 'ballPost') a.post++;
        else if (e.type === 'edge') { a.edge++; if (e.slow) { a.edgeSlow++; edgeTick = m.tick; } }
        else if (e.type === 'nearMiss') a.near++;
        else if ((e.type === 'catch' || e.type === 'parry') && e.strong) a.strong++;
      }
    }
  }
  const per = (v) => v / n;
  const warn = (name, v, lo, hi, text) => ctx.check(name, v >= lo && v <= hi ? 'PASS' : 'WARN', Number(v.toFixed(2)), `${lo}–${hi}`, `${text} (목표 ${lo}–${hi}, A 단계 전에는 경고만)`);
  const sh = (o) => Object.entries(o).map(([k, v]) => `${k} ${fmt(per(v), 2)}`).join(' · ');
  ctx.check('match.table', 'INFO', null, null, `경기 ${n}판(AI 대 AI) — 골 ${fmt(per(a.goals), 2)}/경기 (일반 ${fmt(per(a.normal), 2)} · 필살 ${fmt(per(a.special), 2)} · 자책 ${fmt(per(a.own), 2)}) · 슛 ${fmt(per(a.shots), 2)}/경기 [${sh(a.band)}] · 일반 골의 슛 단계 ${JSON.stringify(a.goalBand)} · 선방/경기 [${sh(a.saves)}] 슈퍼 ${fmt(per(a.sup), 2)} · 골대 ${fmt(per(a.post), 2)} · edge ${fmt(per(a.edge), 2)}(슬로 ${fmt(per(a.edgeSlow), 2)}) · nearMiss ${fmt(per(a.near), 2)} · 플레이 ${fmt(a.play / 3600 / n, 2)}분/경기`);
  warn('match.perfectShots', per(a.perfGround), 1.5, 3, `퍼펙트 일반 슛 ${fmt(per(a.perfGround), 2)}/경기 (FEEL C6)`);
  warn('match.onTarget', pct(a.onT, a.shots), 55, 70, `유효 슛 ${fmt(pct(a.onT, a.shots), 1)}% (FEEL C2)`);
  warn('match.farShots', per(a.far), 1, 2.5, `16 m 밖 슛 ${fmt(per(a.far), 2)}/경기 (FEEL C4)`);
  warn('match.normalGoals', per(a.normal), 2.5, 99, `일반 골 ${fmt(per(a.normal), 2)}/경기 · 일반 골 비중 ${fmt(pct(a.normal, a.goals), 1)}%`);
  warn('match.specialShare', pct(a.special, a.goals), 35, 50, `필살 골 비중 ${fmt(pct(a.special, a.goals), 1)}%`);
  if (a.edgeSlow >= 5) warn('match.edgeGoal', pct(a.edgeGoal, a.edgeSlow), 20, 60, `edge 슬로 뒤 골 ${fmt(pct(a.edgeGoal, a.edgeSlow), 0)}% (${a.edgeGoal}/${a.edgeSlow}) — 슬로가 결과를 알려 주지 않는가`);
  else ctx.check('match.edgeGoal', 'INFO', a.edgeSlow, null, `edge 슬로 ${a.edgeSlow}번(5번 미만이라 골 비율은 재지 않음) · 뒤에 골 ${a.edgeGoal}`);
}

export async function run(opts, ctx) {
  const seed = opts.seed || 1;
  const idle = makeSim({ ai: IdleAI, specials: ctx.sims.specials });
  const keeper = makeSim({ ai: keeperOnlyAI(ctx.sims.ai), specials: ctx.sims.specials });
  suiteGauge(ctx, idle, seed);
  suiteGrades(ctx, idle, seed, 50);
  suiteKeeper(ctx, keeper, idle, seed, 60);
  suiteAim(ctx, idle, seed);
  suiteAftertouch(ctx, idle, seed);
  suiteEvents(ctx, idle, seed);
  suitePresent(ctx, idle, keeper, seed);
  suiteDeterminism(ctx, keeper, seed);
  infoFair(ctx);
  suiteMatches(ctx, opts);
}
