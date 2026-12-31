// tools/simtest/shots.mjs — 슛 게이지 · 슛 종류 · 슛 연출 계약 검사 (FOOTBALL2_SPEC 4.8 · 5.2 · 5.3 · 5.6 · 5.8, S1 · S2 · S3 · S6).
// `node tools/simtest.mjs shots --matches 24`
//
// 단위 검사(FAIL 이 나면 관문이 막힌다):
//   A 게이지      스윗스팟 창 표(슛 1·5·10 × 압박 × 지침), 0–66 틱의 단계가 빈칸 · 겹침 없음, 사람 입력으로 경계 틱의 등급,
//                 shotCharged 단계 사건의 틱, 선입력 탭이 자동 발사가 되지 않음
//   B 등급 효과   골문 18 m · 정면 20° 에서 다섯 단계(탭 · 반 · 퍼펙트 · 늦은 풀 · 오버)를 각 50번(골키퍼 없음): 퍼펙트 빠르기 = 같은 틱 풀의 1.10–1.14배,
//                 퍼펙트 유효 ≥ 80%, 오버 크로스바 위 ≥ 50%, onTarget 예측 = 실제, 발사각 풀이 오차
//   C 골키퍼      퍼펙트(16–20 m, 구석 조준, 수비 5)가 막히는 비율 25–60%(PLAY3 3.3), 퍼펙트 잡기 0%, 강슛 쳐내기 규칙(gk.hardShot)
//   D 조준        정면 스틱 = 골키퍼 반대쪽, φ straightDeg · 36° · 60° 의 겨냥 z, AI 는 옛 방식
//   E 애프터터치  일반 슛 옆 0, 위아래 ±topMax, 오버차지는 없음
//   F 사건 · 정지 kick.cls · band, shot 의 칸, 단계별 정지(BALANCE.feel.classes.kick_shot.bands), 걷어내기 kick_clear
//   G 연출 계약   nearMiss(옆 · 위 · 거리), edge(골 · 골대 · 빗나감에 같은 조건, 가운데 · 느린 슛 · 골키퍼가 닿는 슛은 없음, cooldown),
//                 결정 순간 슬로('save'), save.super · strong, 골키퍼 몸막기 save{kind:'block'}, 오버헤드 예고 슬로('aerial')
//   H 결정론      같은 씨앗 · 같은 입력 → 같은 사건 · 같은 해시
//   I 슛 종류     (S2 · S3) 감아차기 20 m 옆 휨 2.5–4.0 m · 빠르기 ×0.92 · curve 사건 · 밖으로 출발해 겨냥한 구석으로, 칩슛이 골라인 앞 0.5–2 m 에
//                 떨어지는 비율(퍼펙트) ≥ 70% · 정점 · ≤ 18 m/s · 오버는 넘어감 · 달려 나온 골키퍼의 머리 위(강슛보다 잘 들어감),
//                 무회전 25 m 옆 흔들림 ±0.4–0.8 m(흔들림만 끈 쌍둥이와 비교) · 16 m 밖만, 공중 슛의 갈림(오버헤드 · 다이빙 헤딩 · 가위차기 ·
//                 헤딩 · 발리)과 사건 · 예고 슬로 · 다이빙 뒤 엎드림 길이, 축구게임식의 당겨서 깔아차기, 결정론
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

// 단계를 대표하는 누름 길이(틱) — 게이지의 틱은 모두 BALANCE 에서 읽는다 (PLAY3 3.3). GC = 스윗스팟의 가운데, 창은 PF–PT(슛 5)
const GC = SH.sweet.centre;
const W5 = sweetWidth(5, false, false); const PF = sweetFrom(W5); const PT = PF + W5 - 1;
const T_TAP = SH.bands.tapTo - 2; const T_HALF = SH.bands.halfTo - 3;
const T_FULL = sweetFrom(sweetWidth(10, false, false)) - 1;       // 슛 10 의 창 바로 앞(누구에게나 풀)
const T_LATE = SH.overchargeTicks - 4; const T_OVER = SH.overchargeTicks + 4;

// 표본으로 재는 검사(B 등급 · C 골키퍼 · I4 칩슛 · I7 깔아차기)는 씨앗 셋을 모아 판정한다 — 한 씨앗으로는 같은 규칙이 우연에 갈렸다 (PLAY3 N7).
// 첫 씨앗은 --seed 그대로, 나머지는 POOL 만큼 떨어진 곳. 기준은 그대로다
const POOL = [0, 20011, 40013];
const poolSeed = (seed, i, n) => seed + POOL[Math.floor(i / n)] + (i % n);          // i = 0 … POOL.length·n − 1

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
  const rec = { ev: [], shot: null, kick: null, goal: false, save: null, parry: null, catch: null, post: null, cross: null, edge: null, near: null, dive: null, body: null, slows: {}, charged: [], hs: 0, kTick: -1, shotObj: null, freeze: 0, frozenEnd: false, reach: -1, own: 0 };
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
      else if (e.type === 'kick' && !rec.kick && (e.kind === 'shot' || e.kind === 'clear' || e.kind === 'volley' || e.kind === 'header' || e.kind === 'overhead' || e.kind === 'diving' || e.kind === 'scissor')) rec.kick = e;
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
    if (rec.kTick > 0 && k > rec.kTick && m.simTick !== st0) rec.own += m.ball.ts;                      // 공이 난 시간 (공의 틱 — 정지와 느린 화면을 뺀 값)
    if (rec.reach < 0 && rec.kTick > 0 && (rec.cross || rec.post || (pre.free && m.ball.x >= L - R - 0.35))) rec.reach = rec.own;   // 골라인(또는 골대)에 닿기까지 — 골대에 맞은 슛도 센다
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

// PLAY3_SPEC 2.4 의 표 (슛 스탯, 압박, 지침) → [pf, pt]. 폭 = 7 + round(4·(슛 − 1)/9), 압박 −2, 지침 −1 (최소 4), 가운데 = sweet.centre
const WINDOWS = [
  [1, 0, 0, GC - 3, GC + 3], [1, 1, 0, GC - 2, GC + 2], [1, 0, 1, GC - 2, GC + 3], [1, 1, 1, GC - 1, GC + 2],
  [5, 0, 0, GC - 4, GC + 4], [5, 1, 0, GC - 3, GC + 3], [5, 0, 1, GC - 3, GC + 4], [5, 1, 1, GC - 2, GC + 3],
  [10, 0, 0, GC - 5, GC + 5], [10, 1, 0, GC - 4, GC + 4], [10, 0, 1, GC - 4, GC + 5], [10, 1, 1, GC - 3, GC + 4],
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

  // A2 단계: 0–autoReleaseTicks 모든 틱이 정확히 한 단계, 순서 tap → half → full → perfect → full → over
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
  const { tapTo, halfTo } = SH.bands; const oc = SH.overchargeTicks;
  const edges = [[tapTo, 'tap'], [tapTo + 1, 'half'], [halfTo, 'half'], [halfTo + 1, 'full'], [PF - 1, 'full'], [PF, 'perfect'], [PT, 'perfect'], [PT + 1, 'full'], [oc - 1, 'full'], [oc, 'over'], [SH.autoReleaseTicks, 'over'], [0, 'tap']];
  for (const [t, want] of edges) if (shotBandAt(t, PF, PT) !== want) bad2.push(`경계 t=${t}: ${shotBandAt(t, PF, PT)} (기대 ${want})`);
  ctx.check('gauge.bands', bad2.length ? 'FAIL' : 'PASS', bad2.length, 0, `A2 단계 0–${SH.autoReleaseTicks}틱 빈칸 · 겹침 없음 (창 ${WINDOWS.length}가지, 경계 tap ≤${SH.bands.tapTo} · half ≤${SH.bands.halfTo} · full ≤${SH.overchargeTicks - 1} · over ≥${SH.overchargeTicks})${bad2.length ? ` — ${bad2.slice(0, 3).join(' / ')}` : ''}`);

  // A3 사람 입력: 누른 틱 수 = 막대 값 = shot.t, 등급이 단계와 맞음 (슛 5: 창 PF–PT)
  const bad3 = [];
  const holds = [1, 6, tapTo, tapTo + 1, halfTo, halfTo + 1, PF - 1, PF, GC, PT, PT + 1, oc - 1, oc, oc + 6];
  for (const t of holds) {
    const m = scene(sim, seed + t, { at: { d: 18, deg: 0 }, shot: 5, keeper: false });
    const r = play(sim, m, hold(t), { max: t + 12 });
    const band = shotBandAt(t, PF, PT);
    const s = r.shot; const k = r.kick;
    if (!s || !k) { bad3.push(`t=${t}: 슛 없음`); continue; }
    if (s.band !== band || k.band !== band || s.grade !== shotGrade(band) || s.t !== Math.max(t, SH.tapTicks) || s.pf !== PF || s.pt !== PT || s.perfect !== (band === 'perfect') || s.over !== (band === 'over')) {
      bad3.push(`t=${t}: band ${s.band}/${k.band} grade ${s.grade} t ${s.t} (기대 ${band}/${shotGrade(band)}/${Math.max(t, SH.tapTicks)})`);
    }
  }
  {
    const m = scene(sim, seed + 99, { at: { d: 18, deg: 0 }, shot: 5, keeper: false });
    const r = play(sim, m, hold(SH.autoReleaseTicks + 20), { max: SH.autoReleaseTicks + 20 });
    const auto = r.charged.find((c) => c.stage === 'auto');
    if (!r.shot || r.shot.band !== 'over' || !auto || Math.abs(auto.k - SH.autoReleaseTicks) > 1) bad3.push(`자동 발사: band ${r.shot ? r.shot.band : '없음'} · auto @${auto ? auto.k : '없음'} (기대 over · @${SH.autoReleaseTicks})`);
  }
  ctx.check('gauge.input', bad3.length ? 'FAIL' : 'PASS', holds.length + 1 - bad3.length, holds.length + 1, `A3 사람 입력의 등급 ${holds.length + 1 - bad3.length}/${holds.length + 1} (누른 틱 = shot.t, 창 한 틱 앞 ${PF - 1} = good · ${PF}–${PT} = perfect · ${PT + 1} = good · ${oc} = over · 자동 발사 = over)${bad3.length ? ` — ${bad3.slice(0, 3).join(' / ')}` : ''}`);

  // A4 단계 사건의 틱: start = 누른 틱, perfect = 막대가 pf 가 된 틱(다음 틱부터 떼면 퍼펙트), over = overchargeTicks, auto = autoReleaseTicks
  {
    const m = scene(sim, seed + 7, { at: { d: 18, deg: 0 }, shot: 5, keeper: false });
    const r = play(sim, m, hold(SH.autoReleaseTicks + 5), { max: SH.autoReleaseTicks + 5 });
    const at = (st) => { const c = r.charged.find((x) => x.stage === st); return c ? c.k : -1; };
    const got = [at('start'), at('perfect'), at('over'), at('auto')];
    const want = [1, PF, SH.overchargeTicks, SH.autoReleaseTicks];
    const ok = got.every((v, i) => v === want[i]);
    ctx.check('gauge.stages', ok ? 'PASS' : 'FAIL', got.join(','), want.join(','), `A4 shotCharged 단계의 틱 start/perfect/over/auto = ${got.join('/')} (기대 ${want.join('/')})`);
  }

  // A5 선입력 탭: 스핀 끝 무렵 B 를 눌렀다 뗌 → 스핀 뒤 곧바로 탭 슛 (막대 끝의 자동 발사 아님)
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
  const tP = GC + 1;                                                 // 퍼펙트: 가운데 한 틱 뒤
  const T = [T_TAP, T_HALF, tP, T_LATE, T_OVER];
  const rows = {};
  let mismatch = 0; let total = 0;
  const solveErr = [];
  for (const t of T) {
    const row = { n: 0, speed: [], on: 0, in: 0, over: 0, bar: 0, y: [], ticks: [], reach: [], band: '' };
    for (let i = 0; i < N * POOL.length; i++) {
      const m = scene(sim, poolSeed(seed + 1000 * t, i, N), { at: { d: 18, deg: 20 }, shot: 5, keeper: false, settle: 6 });
      const r = play(sim, m, hold(t), { max: t + 160 });
      if (!r.shot) continue;
      row.n++; row.band = r.shot.band;
      row.speed.push(r.shot.speed);
      if (r.shot.onTarget) row.on++;
      if (r.in) row.in++;
      if (r.over) row.over++;
      if (r.post) row.bar++;
      if (r.cross) { row.y.push(r.cross.y); row.ticks.push(r.cross.k - r.kTick); }
      if (r.reach > 0) row.reach.push(r.reach);
      total++;
      const really = r.in || (r.goal && !r.cross);
      if (r.shot.onTarget !== really && !r.post) mismatch++;
      if (r.cross && Number.isFinite(r.shot.ty)) solveErr.push({ t, d: r.cross.y - r.shot.ty });
    }
    rows[t] = row;
  }
  const me5 = statLerp(SH.speedMax, 5);
  const vFullP = gradeOf('full', tP, tP / SH.chargeMaxTicks, me5).v;
  const vPerf = mean(rows[tP].speed);
  const ratio = vPerf / vFullP;
  ctx.check('grade.perfectSpeed', ratio >= 1.10 && ratio <= 1.14 ? 'PASS' : 'FAIL', Number(ratio.toFixed(4)), '1.10–1.14', `B1 퍼펙트(t ${tP}) 평균 빠르기 ${fmt(vPerf)} m/s = 같은 틱 풀 ${fmt(vFullP)} 의 ${fmt(ratio, 3)}배 (기대 1.10–1.14) · 풀 최대(${fmt(me5)})보다 ${fmt(100 * (vPerf / me5 - 1), 1)}% 빠름`);
  const pOn = pct(rows[tP].in, rows[tP].n);
  ctx.check('grade.perfectOnTarget', pOn >= 80 ? 'PASS' : 'FAIL', Number(pOn.toFixed(1)), '≥ 80', `B2 퍼펙트 유효 슛(골문 안으로 골라인을 지남) ${fmt(pOn, 1)}% (${rows[tP].in}/${rows[tP].n}, 기대 ≥ 80%)`);
  const oOver = pct(rows[T_OVER].over + rows[T_OVER].bar, rows[T_OVER].n);
  ctx.check('grade.overBar', oOver >= 50 ? 'PASS' : 'FAIL', Number(oOver.toFixed(1)), '≥ 50', `B3 오버차지(t ${T_OVER}) 크로스바 위 · 크로스바 ${fmt(oOver, 1)}% (${rows[T_OVER].over}+${rows[T_OVER].bar}/${rows[T_OVER].n}, 기대 ≥ 50%) · 유효 ${fmt(pct(rows[T_OVER].in, rows[T_OVER].n), 1)}%`);
  ctx.check('grade.onTargetPredict', mismatch <= Math.ceil(total * 0.02) ? 'PASS' : 'FAIL', mismatch, `≤ ${Math.ceil(total * 0.02)}`, `B4 onTarget 예측 = 실제 골라인 통과 — 어긋남 ${mismatch}/${total}`);
  // 오차가 없는 발사각 풀이: 목표 높이와 실제 통과 높이 (오차 표준편차를 빼려고 평균으로)
  const byT = T.map((t) => { const a = solveErr.filter((x) => x.t === t).map((x) => x.d); return `${t}:${fmt(mean(a), 2)}`; }).join(' ');
  ctx.check('grade.table', 'INFO', null, null, `B5 단계별 (18 m · 20° · 슛 5 · ${N * POOL.length}번 · 씨앗 ${POOL.length}개 모음) — ${T.map((t) => { const r = rows[t]; return `t${t} ${r.band}: ${fmt(mean(r.speed), 1)} m/s · 유효 ${fmt(pct(r.in, r.n), 0)}% · 위 ${fmt(pct(r.over, r.n), 0)}% · 골대 ${r.bar} · 높이 ${fmt(mean(r.y), 2)} m · ${fmt(mean(r.ticks), 0)}틱`; }).join(' | ')}`);
  ctx.check('grade.solveBias', 'INFO', null, null, `B5 통과 높이 − 목표 높이의 평균(m, 오차 포함 평균): ${byT}`);
  // B6 강슛은 분명히 세고 오버는 분명히 벌을 받는다
  const full = rows[T_LATE]; const perf = rows[tP]; const over = rows[T_OVER];
  const faster = mean(full.reach) - mean(perf.reach);               // 골대에 맞은 슛까지 모든 슛 (N7: 골라인을 지난 슛만 세면 표본이 갈린다).
  // 공이 난 시간으로 잰다: 퍼펙트에는 PLAY3 2.6 의 정지 5틱(풀 3틱)과 느린 화면 0.5 × 16틱이 붙어, 화면 틱으로는 더 빠른 공이 거의 같은 때에 닿는다
  const okStrong = mean(perf.speed) > mean(full.speed) * 1.05 && pct(perf.in, perf.n) >= pct(full.in, full.n) && faster >= 1;
  ctx.check('grade.powerShot', okStrong ? 'PASS' : 'FAIL', null, null, `B6 강슛 vs 풀(t ${T_LATE}): 빠르기 ${fmt(mean(perf.speed), 1)} vs ${fmt(mean(full.speed), 1)} m/s (+${fmt(100 * (mean(perf.speed) / mean(full.speed) - 1), 1)}%) · 골라인까지 공이 난 시간 ${fmt(mean(perf.reach), 1)} vs ${fmt(mean(full.reach), 1)}틱 (화면 틱 ${fmt(mean(perf.ticks), 1)} vs ${fmt(mean(full.ticks), 1)}, 닿은 슛 ${perf.reach.length}/${perf.n} · ${full.reach.length}/${full.n}) · 유효 ${fmt(pct(perf.in, perf.n), 0)}% vs ${fmt(pct(full.in, full.n), 0)}%`);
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
  for (let j = 0; j < n * (o.pool ? POOL.length : 1); j++) {
    const i = j % n;
    const d = D[i % D.length];
    const deg = [-20, 0, 20][Math.floor(i / D.length) % 3];
    const m = scene(sim, poolSeed(seed, j, n), { at: { d, deg }, shot: o.shot === undefined ? 5 : o.shot, def: o.def === undefined ? 5 : o.def, settle: 30 });
    const me = m.players[ME];
    const side = i % 2 ? 1 : -1;
    const stick = o.neutral ? null : stickAt(me, 60 * side);
    const r = play(sim, m, hold(t, stick), { max: t + 170, tail: 20 });
    if (!r.shot) continue;
    out.n++; out.band = r.shot.band;
    const kOf = (e) => { const j = r.ev.findIndex((x) => x.e === e); return j < 0 ? 1e9 : j; };   // 일어난 차례 (골대와 잡기가 같은 틱일 수 있다)
    const postFirst = r.post && (!r.save || kOf(r.post) < kOf(r.save));
    if (postFirst) out[r.goal ? 'goal' : 'post']++;      // 골대에 먼저 맞음 (튀어나온 공을 잡아도 골대, 그 공이 골키퍼 손을 스치고 들어가면 골)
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
  const perf = keeperRun(simK, seed + 5000, GC, N, { pool: true });
  const rate = pct(perf.saved, perf.n);
  ctx.check('keeper.perfectSaved', rate >= 25 && rate <= 60 ? 'PASS' : 'FAIL', Number(rate.toFixed(1)), '25–60', `C1 퍼펙트(16–20 m, 구석 조준, 슛 5 vs 수비 5)가 막힌 비율 ${fmt(rate, 1)}% (${perf.saved}/${perf.n}: 쳐내기 ${perf.parry} · 손끝 ${perf.fingertip} · 잡기 ${perf.catch} · 몸 ${perf.block}) · 골 ${perf.goal} · 골대 ${perf.post} · 빗나감 ${perf.miss} (기대 25–60%)`);
  ctx.check('keeper.perfectCaught', perf.catch === 0 ? 'PASS' : 'FAIL', perf.catch, 0, `C2 퍼펙트 잡기 ${perf.catch}번 (기대 0 — 쳐내기로만, gk.hardShot)`);
  const sup = perf.saved ? perf.sup === perf.saved && perf.strong >= perf.parry + perf.catch + perf.fingertip : true;
  ctx.check('keeper.super', sup ? 'PASS' : 'FAIL', perf.sup, perf.saved, `C3 퍼펙트를 막은 선방은 모두 슈퍼세이브: save.super ${perf.sup}/${perf.saved} · catch/parry.strong ${perf.strong}`);
  const rows = [[`반 t${T_HALF}`, keeperRun(simK, seed + 6000, T_HALF, N, { pool: true })], [`풀 t${T_FULL}`, keeperRun(simK, seed + 7000, T_FULL, N, { pool: true })], [`퍼펙트 t${GC}`, perf], [`풀 t${T_LATE}`, keeperRun(simK, seed + 8000, T_LATE, N, { pool: true })], [`오버 t${T_OVER}`, keeperRun(simK, seed + 9000, T_OVER, N, { pool: true })]];
  ctx.check('keeper.table', 'INFO', null, null, `C4 구석 조준 16–20 m (${N * POOL.length}번씩 · 씨앗 ${POOL.length}개 모음, 슛 5 vs 수비 5) 골 / 막힘 / 골대 / 빗나감 — ${rows.map(([k, r]) => `${k}: ${fmt(pct(r.goal, r.n), 0)}% / ${fmt(pct(r.saved, r.n), 0)}% / ${fmt(pct(r.post, r.n), 0)}% / ${fmt(pct(r.miss, r.n), 0)}%`).join(' | ')}`);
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
  const s0 = A.straightDeg; const s1 = s0 + 0.1;
  const cases = [0, 5, s0 - 0.1, 0.1 - s0, s1, 36, 45, 60, 90, 150, -s1, -36, -60, -90];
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
  ctx.check('aim.rule', bad.length ? 'FAIL' : 'PASS', cases.length + 2 - bad.length, cases.length + 2, `D1 조준 식 ${cases.length + 2 - bad.length}/${cases.length + 2}: 중립 · 정면 스틱(|φ| < ${A.straightDeg}°) = 골키퍼 반대쪽 ${A.autoSide} · φ ${s1}° → ${ex(s1)} · 36° → ${ex(36)} · 60°–150° → ${ex(60)} (${got.slice(0, 9).join(' ')})${bad.length ? ` — ${bad.slice(0, 3).join(' / ')}` : ''}`);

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
    const seq = hold(T_FULL, st);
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
  const base = flyWith(sim, seed + 30, T_LATE, null);
  const side = flyWith(sim, seed + 30, T_LATE, { mx: 0, mz: 1 });
  const side2 = flyWith(sim, seed + 30, T_LATE, { mx: 0, mz: -1 });
  const dz = Math.max(Math.abs(side.r.cross.z - base.r.cross.z), Math.abs(side2.r.cross.z - base.r.cross.z));
  const okSide = dz <= 0.01 && side.st.maxWy === 0 && side2.st.maxWy === 0 && !side.r.ev.some((x) => x.e.type === 'curve');
  ctx.check('after.side', okSide ? 'PASS' : 'FAIL', Number(dz.toFixed(4)), '≤ 0.01', `E1 일반 슛의 옆 애프터터치 0: 22 m 에서 스틱을 옆으로 끝까지 밀어도 통과 z 차이 ${fmt(dz, 4)} m · 옆 회전 ${fmt(Math.max(side.st.maxWy, side2.st.maxWy), 2)} rad/s (sideMax ${JSON.stringify(AT.sideMax)})`);
  const fwd = flyWith(sim, seed + 30, T_LATE, { mx: 1, mz: 0 });
  const back = flyWith(sim, seed + 30, T_LATE, { mx: -1, mz: 0 });
  const y0 = base.r.cross.y; const yf = fwd.r.cross.y; const yb = back.r.cross.y;
  const okTop = yf < y0 - 0.1 && yb > y0 + 0.1 && Math.abs(fwd.st.maxTop - AT.topMax) < 1e-6 && Math.abs(back.st.maxTop - AT.topMax) < 1e-6 && fwd.st.top > 0 && back.st.top < 0;
  ctx.check('after.top', okTop ? 'PASS' : 'FAIL', `${fmt(yf)}/${fmt(y0)}/${fmt(yb)}`, null, `E2 위아래 애프터터치: 통과 높이 앞으로 밂 ${fmt(yf)} < 중립 ${fmt(y0)} < 뒤로 밂 ${fmt(yb)} m · 더한 회전 ${fmt(fwd.st.top, 1)} / ${fmt(back.st.top, 1)} rad/s (한계 ±${AT.topMax})`);
  const o0 = flyWith(sim, seed + 31, T_OVER, null);
  const o1 = flyWith(sim, seed + 31, T_OVER, { mx: 1, mz: 0 });
  const same = o0.r.cross && o1.r.cross && Math.abs(o0.r.cross.y - o1.r.cross.y) < 1e-9 && Math.abs(o0.r.cross.z - o1.r.cross.z) < 1e-9 && o1.st.maxTop === 0;
  ctx.check('after.over', same && o1.r.shot.band === 'over' ? 'PASS' : 'FAIL', o1.st.maxTop, 0, `E3 오버차지는 애프터터치 없음(overScale ${AT.overScale}): 스틱을 밀어도 통과 자리 같음 (${o0.r.cross ? `${fmt(o0.r.cross.z)}, ${fmt(o0.r.cross.y)}` : '-'} = ${o1.r.cross ? `${fmt(o1.r.cross.z)}, ${fmt(o1.r.cross.y)}` : '-'})`);
}

// ── F. 사건 · 정지 ─────────────────────────────────────────────────────────────

function suiteEvents(ctx, sim, seed) {
  const bands = FEEL.classes.kick_shot.bands;
  const bad = [];
  const rows = [];
  const me5 = statLerp(SH.speedMax, 5);
  for (const [t, band, style, grade] of [[T_TAP, 'tap', 'drive', 'weak'], [T_HALF, 'half', 'low', 'good'], [T_FULL, 'full', 'drive', 'good'], [GC, 'perfect', 'knuckle', 'perfect'], [T_OVER, 'over', 'drive', 'over']]) {
    const m = scene(sim, seed + 40 + t, { at: { d: 18, deg: 0 }, shot: 5, keeper: false, settle: 4 });
    const r = play(sim, m, hold(t), { max: t + 40 });
    const s = r.shot; const k = r.kick;
    if (!s || !k) { bad.push(`t${t}: 슛 없음`); continue; }
    const cls = band === 'perfect' ? 'kick_perfect' : 'kick_shot';
    const want = band === 'perfect' ? { hitStop: FEEL.classes.kick_perfect.hitStop, scope: FEEL.classes.kick_perfect.scope } : bands[band];
    const stopOk = want.scope === 'global' ? r.freeze === want.hitStop : (r.freeze === 0 && r.hs.me === want.hitStop && r.hs.global === 0);
    const evOk = k.cls === cls && k.band === band && k.kind === 'shot' && s.style === style && s.grade === grade && s.band === band && s.t === t && s.pf === PF && s.pt === PT
      && Math.abs(s.power - s.speed / me5) < 1e-9 && r.shotObj && r.shotObj.knuckle === (style === 'knuckle') && r.shotObj.band === band;
    rows.push(`${band} ${want.scope === 'global' ? 'G' : 'L'}${want.hitStop}`);
    if (!stopOk) bad.push(`t${t} ${band}: 정지 전체 ${r.freeze} · 선수 ${r.hs.me} (기대 ${want.scope} ${want.hitStop})`);
    if (!evOk) bad.push(`t${t}: kick ${k.cls}/${k.band} shot ${s.style}/${s.grade}/${s.band}/t${s.t}/${s.pf}–${s.pt}/power ${fmt(s.power, 3)}`);
  }
  // 16 m 안의 퍼펙트는 무회전이 아니다
  {
    const m = scene(sim, seed + 49, { at: { d: 12, deg: 0 }, shot: 5, keeper: false, settle: 4 });
    const r = play(sim, m, hold(GC), { max: 90 });
    if (!r.shot || r.shot.style !== 'drive' || r.shot.grade !== 'perfect' || (r.shotObj && r.shotObj.knuckle)) bad.push(`12 m 퍼펙트: style ${r.shot ? r.shot.style : '없음'} (기대 drive)`);
  }
  ctx.check('event.shot', bad.length ? 'FAIL' : 'PASS', bad.length, 0, `F1 단계별 사건 · 정지: ${rows.join(' · ')} (kick.cls kick_shot | kick_perfect · kick.band · shot{style, grade, band, t, pf, pt, power} · 18 m 퍼펙트 = style 'knuckle', 12 m = 'drive')${bad.length ? ` — ${bad.slice(0, 3).join(' / ')}` : ''}`);

  // F2 걷어내기: 자기 진영에서 골문을 겨눌 수 없으면 kind 'clear' · cls 'kick_clear' (정지 L2), shot 사건 없음
  {
    const m = scene(sim, seed + 50, { at: { d: L + 10, deg: 0 }, shot: 5, keeper: false, settle: 4 });
    const seq = hold(T_HALF);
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
      const r = play(sim, m, hold(T_HALF), { max: 140, tail: 6, watch: reaim(cz, cy, 30) });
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
      const r = play(sim, m, hold(T_HALF), { max: 160, tail: 40, watch: reaim(HW, 1.0, 30) });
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
      return play(sim, m, hold(T_HALF), { max: 170, tail: 30, watch: reaim(cz, cy, V, o.roll) });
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
      const r = play(simK, m, hold(T_FULL, st), { max: 220, tail: 20 });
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
    const r = play(sim, m, hold(T_HALF), { max: 140, tail: 14, watch: (mm, k, rec) => {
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
    const r = play(simK, m, hold(GC, stickAt(m.players[ME], 60)), { max: 260, tail: 60 });
    const evs = r.ev.map((x) => `${x.k}:${JSON.stringify(x.e)}`).join('\n');
    return { h: worldHash(m), evs, n: r.ev.length, fx: JSON.stringify(m.core.shotFx) };
  };
  const a = once(); const b = once();
  const ok = a.h === b.h && a.evs === b.evs && a.fx === b.fx;
  ctx.check('determinism', ok ? 'PASS' : 'FAIL', a.h, b.h, `H1 같은 씨앗 · 같은 입력(퍼펙트 슛 vs 골키퍼) 두 번: 사건 ${a.n}개 ${a.evs === b.evs ? '같음' : '다름'} · 해시 ${a.h === b.h ? '같음' : '다름'} · 슛 기록 ${a.fx === b.fx ? '같음' : '다름'}`);
}

// ── I. 슛 종류 (S2 · S3 — FOOTBALL2 5.2 · 5.3 · 5.6 · 5.8) ─────────────────────

const CU = SH.curl; const CH = SH.chip; const KN = SH.knuckle; const AE = BALANCE.aerial;

/** 감아차기 하나: t 틱 모은 뒤 L(C). 돌려주는 값: 찬 틱의 공(k0), 처음 방향의 직선이 골라인에 닿는 z(zt), 휜 양(bend = |통과 z − zt|). */
function curlRun(sim, seed, t, o = {}) {
  const m = scene(sim, seed, { at: { d: o.d || 20, deg: 0 }, shot: o.shot === undefined ? 5 : o.shot, keeper: false, settle: 6 });
  if (o.tech !== undefined) m.players[ME].stats.tech = o.tech;
  const side = o.side || 1;
  const st = stickAt(m.players[ME], 60 * side);
  const seq = hold(t, st); seq.push(press({ b: true, c: true, ...st }));
  let k0 = null; let curves = 0;
  const r = play(sim, m, seq, { max: 300, watch: (mm, k, rec) => {
    if (rec.kTick === k) { const b = mm.ball; k0 = { x: b.x, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz, wy: b.wy }; }
    for (const e of mm.events) if (e.type === 'curve') curves++;
  } });
  const out = { r, k0, curves, side, bend: NaN, zt: NaN };
  if (k0 && r.cross) {
    out.zt = k0.z + (k0.vz / k0.vx) * (L - R - k0.x);
    out.bend = Math.abs(r.cross.z - out.zt);
  }
  return out;
}

/** 칩슛 하나: t 틱 모은 뒤 J(A). 돌려주는 값: 정점 · 첫 바운스 자리(골라인 앞 m, 공중으로 골이면 null) · 골키퍼 자리를 지날 때의 높이. */
function chipRun(sim, seed, d, t, o = {}) {
  const m = scene(sim, seed, { at: { d, deg: o.deg || 0 }, shot: 5, def: 5, keeper: o.keeper === true, settle: o.keeper === true ? 30 : 6 });
  const seq = hold(t); if (o.drive !== true) seq.push(press({ b: true, a: true }));
  const out = { r: null, apex: 0, land: null, sub: '', v0: 0, gkOut: NaN, gkY: NaN, spin: 0 };
  let gx = NaN;
  out.r = play(sim, m, seq, { max: 320, tail: 4, watch: (mm, k, rec) => {
    const b = mm.ball; const me = mm.players[ME];
    if (me.state === 'kick' && !out.sub) out.sub = me.sub;
    if (rec.kTick === k) { out.v0 = Math.hypot(b.vx, b.vy, b.vz); gx = mm.players[OGK].x; out.gkOut = L - gx; const h = Math.hypot(b.vx, b.vz) || 1; out.spin = (b.wx * b.vz - b.wz * b.vx) / h; }
    if (rec.kTick > 0 && out.land === null && !rec.goal) {
      out.apex = Math.max(out.apex, b.y);
      if (Number.isNaN(out.gkY) && b.x >= gx) out.gkY = b.y;
      for (const e of mm.events) if (e.type === 'ballBounce' && out.land === null) out.land = L - (e.x !== undefined ? e.x : b.x);
    }
  } });
  return out;
}

/** 무회전 하나와 그 쌍둥이(같은 씨앗, 찬 틱에 흔들림만 끔)의 길 차이: 옆 · 위아래의 가장 큰 벗어남(m). */
function knuckleRun(sim, seed, d, shot) {
  const fly = (off) => {
    const m = scene(sim, seed, { at: { d, deg: 0 }, shot, keeper: false, settle: 6 });
    const path = new Map(); let w0 = NaN; let wob = null; let flag = false;
    const r = play(sim, m, hold(SH.sweet.centre), { max: 300, watch: (mm, k, rec) => {
      const b = mm.ball;
      if (rec.kTick === k) { w0 = Math.hypot(b.wx, b.wy, b.wz); wob = b.wob ? { ...b.wob } : null; flag = !!(b.shot && b.shot.knuckle); if (off) b.wob = null; }
      if (rec.kTick > 0 && b.mode === 'free' && b.x < L - R && !rec.goal) path.set(mm.simTick, { y: b.y, z: b.z });
    } });
    return { r, path, w0, wob, flag };
  };
  const A = fly(false); const B = fly(true);
  let side = 0; let up = 0;
  for (const [t, p] of A.path) { const q = B.path.get(t); if (!q) continue; side = Math.max(side, Math.abs(p.z - q.z)); up = Math.max(up, Math.abs(p.y - q.y)); }
  return { r: A.r, side, up, w0: A.w0, wob: A.wob, flag: A.flag };
}

/**
 * 공중볼 장면: 선수를 골문 10 m 앞에 back° 돌려 세우고(run 틱 동안 stick 으로 달린 뒤) ball(선수) 자리에 공을 띄운다. pressAt 틱에 btn 을 2틱 누른다.
 * 돌려주는 값: sub · 접촉 틱 · 상태 길이 · 끝난 틱 · kick · shot · 슬로(태그 aerial) · 접촉 높이 · 만나는 거리 · 누를 때 빠르기 · 넉다운 여부.
 */
function airRun(sim, seed, o) {
  const m = scene(sim, seed, { keeper: !!o.keeper, settle: 0, shot: o.shot, def: o.def });
  const x = L - 10;
  sim.debugScenario(m, { type: 'place', player: ME, x, z: 0, yaw: Math.atan2(L - x, 0) + (o.back || 0) * DEG });
  sim.debugScenario(m, { type: 'ball', x: -L + 3, y: R, z: 10, vx: 0, vy: 0, vz: 0 });
  sim.step(m, [o.stick ? press(o.stick) : NEUTRAL]);
  for (let i = 0; i < (o.run || 0); i++) sim.step(m, [press(o.stick || {})]);
  const me = m.players[ME];
  const out = { sub: '', started: -1, contact: -1, len: 0, end: -1, kick: null, shot: null, pass: false, slow: null, y: NaN, dist: NaN, sp0: me.speed, down: false, hs: 0, goal: false, save: false, kickAt: -1 };
  sim.debugScenario(m, { type: 'ball', ...o.ball(me) });
  for (let i = 0; i < 160; i++) {
    let inp = o.stick && o.run ? press(o.stick) : NEUTRAL;
    if (i >= o.pressAt && i < o.pressAt + 2) inp = press({ [o.btn || 'b']: true, ...(o.pull !== undefined ? stickAt(m.players[ME], o.pull) : o.stick && o.run ? o.stick : {}) });
    const by = m.ball.y;
    sim.step(m, [inp]);
    const p = m.players[ME];
    if (out.started < 0 && p.state === 'aerial') { out.started = i + 1; out.sub = p.sub; out.contact = p.act.contact; out.len = p.stateLen; out.dist = Math.hypot(p.act.mx - p.x, p.act.mz - p.z); }
    if (out.started >= 0 && out.end < 0 && p.state !== 'aerial') out.end = i + 1;
    if (p.state === 'down') out.down = true;
    for (const s of m.time.slows) if (s.tag === SLOW_TAG.aerial && !out.slow) out.slow = { k: i + 1, scale: s.scale, ticks: s.ticks };
    for (const e of m.events) {
      if (e.type === 'kick' && e.by === ME && !out.kick) { out.kick = e; out.y = by; out.hs = m.time.hitStop; out.kickAt = i; if (o.stopBall) { m.ball.vx = 0; m.ball.vz = 0; } }
      if (e.type === 'shot' && !out.shot) out.shot = e;
      if (e.type === 'goal') out.goal = true;
      if (e.type === 'save') out.save = true;
      if (e.type === 'pass') out.pass = true;
    }
    if (out.end >= 0 && out.kick && (!o.follow || out.goal || out.save || i >= out.kickAt + o.follow)) break;
  }
  return out;
}
/** 옆(−z)에서 vz 로 날아와 T 틱 뒤 선수 앞 dx m 를 높이 y 로 지나는 공. */
const fromSide = (dx, y, T = 25, vz = 12) => (p) => ({ x: p.x + dx, y: y - (T / 60) * 3.45 + 10 * (T / 60) ** 2, z: p.z - vz * (T / 60), vx: 0, vy: 3.45, vz });
/** 뒤(자기 진영 쪽)에서 넘어와 24틱쯤 뒤 선수 머리 위를 높이 y 로 지나는 공. */
const fromBehind = (y) => (p) => ({ x: p.x - 2.4, y: y - 0.4 * 3.0 + 10 * 0.16, z: p.z, vx: 6, vy: 3.0, vz: 0 });
/** 달리는 선수 앞 dx m 를 낮게 가로지르는 공. */
const lowAcross = (dx, y = 0.9) => (p) => ({ x: p.x + dx, y, z: p.z - 2.4, vx: 0, vy: 1.0, vz: 12 });

function suiteTypes(ctx, idle, keeper, seed) {
  const oc = SH.overchargeTicks;
  // I1 감아차기의 휘는 양 (20 m, 풀 단계)
  {
    const cell = (tech, t, n = 6) => {
      const b = []; let v = 0; let wy = 0; let band = '';
      for (let s = 0; s < n; s++) { const c = curlRun(idle, seed + 7000 + s, t, { tech, side: s % 2 ? 1 : -1 }); if (Number.isFinite(c.bend) && !c.r.post) { b.push(c.bend); v += c.r.shot.speed; wy += Math.abs(c.k0.wy); band = c.r.shot.band; } }
      return { mean: mean(b), min: Math.min(...b), max: Math.max(...b), n: b.length, v: v / (b.length || 1), wy: wy / (b.length || 1), band };
    };
    const t1 = cell(1, T_FULL); const t5 = cell(5, T_FULL); const t10 = cell(10, T_FULL);
    const ok = t1.n >= 4 && t5.n >= 4 && t1.mean >= 2.5 && t1.mean <= 4.0 && t5.mean >= 2.5 && t5.mean <= 4.0;
    ctx.check('type.curlBend', ok ? 'PASS' : 'FAIL', Number(t5.mean.toFixed(2)), '2.5–4.0', `I1 감아차기 20 m 의 옆 휨(처음 방향의 직선에서 골라인까지 벗어난 양, 풀 단계 t ${T_FULL}, 슛 5): 기술 1 ${fmt(t1.mean)} m [${fmt(t1.min)}–${fmt(t1.max)}] · 기술 5 ${fmt(t5.mean)} m [${fmt(t5.min)}–${fmt(t5.max)}] (목표 2.5–4.0) · 옆 회전 ${fmt(t1.wy, 0)} · ${fmt(t5.wy, 0)} rad/s · ${fmt(t5.v, 1)} m/s`);
    const tap = cell(5, T_TAP); const half = cell(5, T_HALF); const perf = cell(5, GC); const over = cell(5, oc + 6);
    ctx.check('type.curlTable', 'INFO', null, null, `I1 휨 표(슛 5 · 기술 5): 탭 ${fmt(tap.mean)} · 반 ${fmt(half.mean)} · 풀 ${fmt(t5.mean)} · 퍼펙트 ${fmt(perf.mean)} (회전 ×${CU.perfectSpin}) · 오버 ${fmt(over.mean)} (×${CU.overSpin}) m — 기술 10 풀 ${fmt(t10.mean)} m (회전 ${fmt(t10.wy, 0)} rad/s). 명세의 "포스트 바깥 0.6–1.2 m 출발" 과 "20 m 에서 2.5–4.0 m 휨" 은 함께 설 수 없어 휨을 따른다(startOutside 는 풀이의 첫 어림)`);
    ctx.check('type.curlOver', over.mean < t5.mean && perf.mean > t5.mean ? 'PASS' : 'FAIL', `${fmt(over.mean)}/${fmt(t5.mean)}/${fmt(perf.mean)}`, null, `I1 등급의 회전: 오버 ${fmt(over.mean)} < 풀 ${fmt(t5.mean)} < 퍼펙트 ${fmt(perf.mean)} m`);
  }
  // I2 감아차기: 빠르기 ×0.92 · style · curve 사건 · 밖으로 출발해 겨냥한 구석으로 들어옴
  {
    const bad = []; let n = 0; let inGoal = 0; let near = 0; const outs = []; const ends = [];
    let ratio = NaN;
    for (let s = 0; s < 8; s++) {
      const side = s % 2 ? 1 : -1;
      const c = curlRun(idle, seed + 7100 + s, T_FULL, { shot: 10, tech: 10, side });
      if (!c.r.shot || !c.k0) { bad.push(`#${s} 슛 없음`); continue; }
      n++;
      if (c.r.shot.style !== 'curl') bad.push(`#${s} style ${c.r.shot.style}`);
      if (c.curves !== 1) bad.push(`#${s} curve 사건 ${c.curves}번`);
      if (Math.sign(c.r.shot.tz) !== side) bad.push(`#${s} 겨냥 z ${fmt(c.r.shot.tz)} 가 스틱 쪽(${side})이 아님`);
      if (Math.sign(c.k0.wy) !== -side && Math.sign(c.k0.wy) !== side) bad.push(`#${s} 옆 회전 0`);
      if (c.r.in) inGoal++;
      if (c.r.cross) { ends.push(c.r.cross.z * side); if (Math.abs(c.r.cross.z - c.r.shot.tz) <= 0.6) near++; outs.push(Math.abs(c.zt) - HW); }
      if (s === 0) {
        const m = scene(idle, seed + 7100, { at: { d: 20, deg: 0 }, shot: 10, keeper: false, settle: 6 });
        const dr = play(idle, m, hold(c.r.shot.t, stickAt(m.players[ME], 60 * side)), { max: 300 });
        if (dr.shot && dr.shot.t === c.r.shot.t) ratio = c.r.shot.speed / dr.shot.speed; else bad.push(`같은 틱의 강슛을 만들지 못함 (t ${dr.shot ? dr.shot.t : '-'} ≠ ${c.r.shot.t})`);
      }
    }
    if (!(Math.abs(ratio - CU.speedScale) <= 0.005)) bad.push(`빠르기 비 ${fmt(ratio, 3)} ≠ ${CU.speedScale}`);
    if (outs.some((x) => x <= 0)) bad.push(`처음 방향이 골문 안 (${outs.map((x) => fmt(x, 1)).join(' ')})`);
    if (near < Math.ceil(n * 0.75)) bad.push(`겨냥 자리 0.6 m 안 ${near}/${n}`);
    ctx.check('type.curl', bad.length ? 'FAIL' : 'PASS', bad.length, 0, `I2 감아차기(슛 10 · 기술 10, 20 m, ${n}번): style 'curl' · curve 사건 한 번 · 빠르기 = 같은 틱 강슛의 ${fmt(ratio, 3)}배 (${CU.speedScale}) · 처음 방향은 포스트 바깥 ${fmt(Math.min(...outs), 1)}–${fmt(Math.max(...outs), 1)} m → 통과 z(스틱 쪽 +) ${ends.map((x) => fmt(x, 1)).join(' ')} (겨냥 ${SH.aim.cornerMax !== undefined ? SH.aim.cornerMax : '구석'} 의 0.6 m 안 ${near}/${n}) · 골문 안 ${inGoal}/${n}${bad.length ? ` — ${bad.slice(0, 4).join(' / ')}` : ''}`);
  }
  // I3 칩슛의 호 (골키퍼 없음)
  {
    const D = [8, 10, 12, 14, 16];
    const row = (t) => {
      const o = { n: 0, inBand: 0, lands: [], apex: [], v: [], goal: 0, overBar: 0, grade: '', bad: [] };
      for (const d of D) for (let s = 0; s < 4; s++) {
        const c = chipRun(idle, seed + 7200 + d * 10 + s, d, t);
        if (!c.r.shot) { o.bad.push(`${d} m #${s} 슛 없음`); continue; }
        o.n++; o.grade = c.r.shot.grade;
        if (c.r.shot.style !== 'chip' || c.sub !== 'chip') o.bad.push(`${d} m style ${c.r.shot.style} · sub ${c.sub}`);
        if (c.v0 > CH.maxSpeed + 1e-6 && c.r.shot.grade !== 'over') o.bad.push(`${d} m ${fmt(c.v0, 1)} m/s > ${CH.maxSpeed}`);
        if (c.spin >= 0) o.bad.push(`${d} m 백스핀 아님`);
        o.apex.push(c.apex); o.v.push(c.v0);
        if (c.land !== null) { o.lands.push(c.land); if (c.land >= CH.landBefore[0] && c.land <= CH.landBefore[1]) o.inBand++; }
        if (c.r.goal) o.goal++;
        if (c.r.cross && c.r.cross.y > GH - R) o.overBar++;
      }
      return o;
    };
    const perf = row(GC); const good = row(T_HALF); const weak = row(T_TAP); const over = row(oc + 6);
    const need = Math.max(CH.apexMin, GK.reachY + CH.apexOverGK);
    const rate = pct(perf.inBand, perf.n);
    ctx.check('type.chipLand', rate >= 70 && !perf.bad.length ? 'PASS' : 'FAIL', Number(rate.toFixed(1)), '≥ 70', `I3 퍼펙트 칩슛이 골라인 앞 ${CH.landBefore[0]}–${CH.landBefore[1]} m 에 떨어진 비율 ${fmt(rate, 0)}% (${perf.inBand}/${perf.n}, ${D.join('·')} m, 골키퍼 없음; 떨어진 자리 ${fmt(Math.min(...perf.lands), 1)}–${fmt(Math.max(...perf.lands), 1)} m) · 골 ${perf.goal}/${perf.n}${perf.bad.length ? ` — ${perf.bad.slice(0, 3).join(' / ')}` : ''}`);
    const apexMin = Math.min(...perf.apex);
    ctx.check('type.chipArc', apexMin >= CH.apexMin - 0.05 && Math.max(...perf.v) <= CH.maxSpeed + 1e-6 ? 'PASS' : 'FAIL', Number(apexMin.toFixed(2)), `≥ ${CH.apexMin}`, `I3 칩슛의 호: 정점 ${fmt(apexMin)}–${fmt(Math.max(...perf.apex))} m (≥ ${CH.apexMin}; 골키퍼가 길에 있으면 손끝 ${fmt(GK.reachY, 1)} + ${CH.apexOverGK} = ${fmt(need, 1)} m 까지 올린다) · 빠르기 ${fmt(Math.min(...perf.v), 1)}–${fmt(Math.max(...perf.v), 1)} m/s (≤ ${CH.maxSpeed}) · 백스핀`);
    const gRate = pct(good.inBand, good.n); const wRate = pct(weak.inBand, weak.n);
    ctx.check('type.chipGrades', over.goal === 0 && over.overBar >= Math.ceil(over.n * 0.8) && rate >= gRate && gRate >= wRate ? 'PASS' : 'FAIL', `${fmt(rate, 0)}/${fmt(gRate, 0)}/${fmt(wRate, 0)}`, null, `I3 칩슛의 등급은 정확도만: 골라인 앞 ${CH.landBefore[0]}–${CH.landBefore[1]} m 비율 퍼펙트 ${fmt(rate, 0)}% ≥ 좋음 ${fmt(gRate, 0)}% ≥ 약 ${fmt(wRate, 0)}% (오차 ±${CH.landErr.perfect} · ±${CH.landErr.good} · ±${CH.landErr.weak} m) · 오버차지는 길게 넘어감: 크로스바 위 ${over.overBar}/${over.n} · 골 ${over.goal}`);
  }
  // I4 칩슛 vs 골키퍼 (진짜 골키퍼 AI): 달려 나온 골키퍼의 머리 위로 — 같은 자리의 강슛보다 잘 들어간다. 골라인에 선 골키퍼에게는 통하지 않는다.
  {
    const cell = (d, t, drive, n = 12) => {                          // 씨앗마다 n 번, 씨앗 셋을 모은다 (N7)
      const o = { n: 0, goal: 0, save: 0, out: 0, gkY: [] };
      for (let j = 0; j < n * POOL.length; j++) {
        const s = j % n;
        const c = chipRun(keeper, poolSeed(seed + 7400, j, n), d, t, { keeper: true, deg: [-15, 0, 15][s % 3], drive });
        if (!c.r.shot) continue;
        o.n++; o.out += c.gkOut; if (c.r.goal) o.goal++; if (c.r.save) o.save++; if (Number.isFinite(c.gkY)) o.gkY.push(c.gkY);
      }
      o.out /= o.n || 1;
      return o;
    };
    const tq = SH.bands.tapTo + 2;                                    // 빠른 칩: 반 단계의 처음
    const n4 = 45;                                                    // 골키퍼가 덜 나오게 된 뒤(PLAY3 2.4) 두 비율이 가까워져 적은 표본으로는 우연에 갈린다
    const c8 = cell(8, tq, false, n4); const d8 = cell(8, tq, true, n4); const c9 = cell(9, tq, false, n4); const d9 = cell(9, tq, true, n4);
    const far = cell(16, GC, false);
    const ok = c8.n >= 10 && pct(c8.goal, c8.n) >= 70 && c8.goal > d8.goal && pct(c9.goal, c9.n) >= 60 && c9.goal >= d9.goal;
    ctx.check('type.chipKeeper', ok ? 'PASS' : 'FAIL', Number(pct(c8.goal, c8.n).toFixed(0)), '≥ 70', `I4 달려 나온 골키퍼(슛 5 vs 수비 5, 빠른 칩 t ${tq}): 8 m 칩 ${c8.goal}/${c8.n} 골 vs 강슛 ${d8.goal}/${d8.n} (골키퍼 ${fmt(c8.out, 1)} m 나옴, 그 위를 ${fmt(mean(c8.gkY), 1)} m 로 넘음 — 손끝 ${fmt(GK.reachY, 1)} m) · 9 m 칩 ${c9.goal}/${c9.n} vs 강슛 ${d9.goal}/${d9.n}`);
    ctx.check('type.chipKeeperLine', far.goal <= Math.floor(far.n * 0.25) ? 'PASS' : 'FAIL', far.goal, `≤ ${Math.floor(far.n * 0.25)}`, `I4 제자리의 골키퍼에게 칩슛은 통하지 않는다: 16 m 퍼펙트 칩 ${far.goal}/${far.n} 골 · 선방 ${far.save} (골키퍼 ${fmt(far.out, 1)} m 나옴)`);
  }
  // I5 무회전의 흔들림 (25 m)
  {
    const stats = [5, 8, 10]; const rows = []; const all = []; const ups = []; const bad = []; let onT = 0; let n = 0;
    for (const st of stats) {
      const a = [];
      for (let s = 0; s < 12; s++) {
        const k = knuckleRun(idle, seed + 7600 + s, 25, st);
        if (!k.r.shot) continue;
        n++;
        if (k.r.shot.style !== 'knuckle' || !k.flag) bad.push(`슛 ${st} #${s} style ${k.r.shot.style} · knuckle ${k.flag}`);
        if (!k.wob || k.wob.A0 !== KN.amp) bad.push(`슛 ${st} #${s} 흔들림 꺼짐`);
        if (!(k.w0 <= KN.spinMax + 1e-6)) bad.push(`슛 ${st} #${s} 회전 ${fmt(k.w0, 1)} > ${KN.spinMax}`);
        a.push(k.side); all.push(k.side); ups.push(k.up); if (k.r.in) onT++;
      }
      rows.push(`슛 ${st}: ${fmt(mean(a))} m [${fmt(Math.min(...a))}–${fmt(Math.max(...a))}]`);
    }
    const m = mean(all);
    ctx.check('type.knuckleWobble', m >= 0.4 && m <= 0.8 && !bad.length ? 'PASS' : 'FAIL', Number(m.toFixed(2)), '0.4–0.8', `I5 무회전 25 m 의 옆 흔들림(흔들림만 끈 쌍둥이 슛과의 가장 큰 차이, ${n}번 평균) ${fmt(m)} m (목표 ±0.4–0.8) — ${rows.join(' · ')} · 위아래 ${fmt(mean(ups))} m · 회전 ≤ ${KN.spinMax} rad/s · 유효 ${onT}/${n} (amp ${KN.amp} m/s² — 명세 6 은 25 m 에서 ±0.2 m 라 올림)${bad.length ? ` — ${bad.slice(0, 3).join(' / ')}` : ''}`);
    const near = knuckleRun(idle, seed + 7700, 14, 5);
    const edge = knuckleRun(idle, seed + 7701, 18, 5);
    ctx.check('type.knuckleDist', near.r.shot && near.r.shot.style === 'drive' && !near.wob && near.side === 0 && edge.r.shot && edge.r.shot.style === 'knuckle' ? 'PASS' : 'FAIL', near.r.shot ? near.r.shot.style : null, 'drive', `I5 무회전은 ${KN.minDist} m 밖의 퍼펙트만: 14 m ${near.r.shot ? `${near.r.shot.style} (${fmt(near.r.shot.dist, 1)} m, 흔들림 ${near.wob ? '켜짐' : '없음'})` : '슛 없음'} · 18 m ${edge.r.shot ? `${edge.r.shot.style} (${fmt(edge.r.shot.dist, 1)} m)` : '슛 없음'}`);
  }
  // I6 공중 슛의 창 (5.3 의 표, 위에서부터 처음 맞는 것)
  {
    const OV = AE.overhead; const DV = AE.diving; const SC = AE.scissor;
    const T = [
      { name: `등짐 120° · 공 1.5 m`, o: { back: 120, ball: fromBehind(1.5), pressAt: 4 }, want: 'overhead' },
      { name: `등짐 80° + 스틱 당김 130°`, o: { back: 80, ball: fromBehind(1.5), pressAt: 4, pull: 130 }, want: 'overhead' },
      { name: `등짐 80° · 스틱 없음`, o: { back: 80, ball: fromBehind(1.5), pressAt: 4 }, not: 'overhead' },
      { name: `등짐 50° + 스틱 당김 130° (minAway ${fmt(OV.minAway / DEG, 0)}° 아래)`, o: { back: 50, ball: fromBehind(1.5), pressAt: 4, pull: 130 }, not: 'overhead' },
      { name: `등짐 120° · 공 2.6 m (yMax ${OV.yMax} 위)`, o: { back: 120, ball: fromBehind(2.6), pressAt: 4 }, not: 'overhead' },
      { name: `달리며 낮은 공 2.0 m 앞`, o: { run: 40, stick: { mx: 1, mz: 0 }, ball: lowAcross(2.0), pressAt: 0 }, want: 'diving' },
      { name: `서서 낮은 공 2.0 m 앞 (minSpeed ${DV.minSpeed} 아래)`, o: { ball: lowAcross(2.0), pressAt: 0 }, not: 'diving' },
      { name: `달리며 낮은 공 — A(패스)`, o: { run: 40, stick: { mx: 1, mz: 0 }, ball: lowAcross(2.0), pressAt: 0, btn: 'a' }, not: 'diving' },
      { name: `옆에서 오는 1.0 m 공`, o: { ball: fromSide(0.6, 1.0), pressAt: 13 }, want: 'scissor' },
      { name: `옆에서 오는 0.5 m 공 (yMin ${SC.yMin} 아래)`, o: { ball: fromSide(0.6, 0.5), pressAt: 13 }, want: 'volley' },
      { name: `옆에서 오는 1.9 m 공`, o: { ball: fromSide(0.3, 1.9), pressAt: 13 }, want: 'header' },
      { name: `앞에서 오는 낮은 공`, o: { ball: (p) => ({ x: p.x + 4.0, y: 1.0, z: p.z, vx: -12, vy: 2.0, vz: 0 }), pressAt: 6 }, want: 'volley' },
    ];
    const bad = []; const seen = {}; const got = [];
    for (const t of T) {
      const a = airRun(idle, seed + 7800, t.o);
      got.push(`${t.name} → ${a.sub || '없음'}`);
      if (t.want && a.sub !== t.want) bad.push(`${t.name}: ${a.sub || '없음'} (기대 ${t.want})`);
      if (t.not && a.sub === t.not) bad.push(`${t.name}: ${a.sub} 가 되면 안 됨`);
      if (t.want && a.sub === t.want && !seen[t.want]) seen[t.want] = a;
    }
    ctx.check('type.aerialWindows', bad.length ? 'FAIL' : 'PASS', T.length - bad.length, T.length, `I6 공중 슛의 갈림 ${T.length - bad.length}/${T.length}: ${got.join(' | ')}${bad.length ? ` — ${bad.join(' / ')}` : ''}`);
    // 사건 · 슬로 · 길이
    const bad2 = []; const rows = [];
    const want = {
      overhead: { cls: ['overhead'], slow: AE.slow.overhead, y: [OV.yMin, OV.yMax] },
      diving: { cls: ['header_shot'], slow: AE.slow.diving, y: [DV.yMin, DV.yMax] },
      scissor: { cls: ['kick_shot', 'kick_perfect'], slow: AE.slow.scissor, y: [SC.yMin, SC.yMax] },
      header: { cls: ['header_shot'], slow: null, y: [AE.header.yMin, AE.header.yMax] },
      volley: { cls: ['volley', 'kick_perfect'], slow: null, y: [AE.volley.yMin, AE.volley.yMax] },
    };
    for (const kind of Object.keys(want)) {
      const a = seen[kind]; const w = want[kind];
      if (!a) { bad2.push(`${kind} 장면 없음`); continue; }
      if (!a.shot || a.shot.kind !== kind) bad2.push(`${kind}: shot.kind ${a.shot ? a.shot.kind : '없음'}`);
      if (!a.kick || a.kick.kind !== kind || !w.cls.includes(a.kick.cls)) bad2.push(`${kind}: kick ${a.kick ? `${a.kick.kind}/${a.kick.cls}` : '없음'}`);
      if (w.slow && (!a.slow || a.slow.scale !== w.slow.scale || a.slow.ticks !== w.slow.ticks)) bad2.push(`${kind}: 슬로 ${a.slow ? `${a.slow.scale}×${a.slow.ticks}` : '없음'} (기대 ${w.slow.scale}×${w.slow.ticks})`);
      if (!w.slow && a.slow) bad2.push(`${kind}: 슬로가 걸림`);
      if (!(a.y >= w.y[0] - 0.15 && a.y <= w.y[1] + 0.15)) bad2.push(`${kind}: 접촉 높이 ${fmt(a.y)} (창 ${w.y[0]}–${w.y[1]})`);
      if (a.shot && !['perfect', 'good', 'sloppy'].includes(a.shot.grade)) bad2.push(`${kind}: grade ${a.shot.grade}`);
      rows.push(`${kind}: ${a.kick ? a.kick.cls : '-'} · ${fmt(a.y)} m · ${a.shot ? `${fmt(a.shot.speed, 1)} m/s ${a.shot.grade}` : '-'}${a.slow ? ` · 슬로 ${a.slow.scale}×${a.slow.ticks}` : ''}`);
    }
    // 엎드림 길이는 골이 나지 않게(골이면 킥오프로 돌아가 상태가 끊긴다) 찬 공을 세워 놓고 잰다
    const dv = airRun(idle, seed + 7800, { run: 40, stick: { mx: 1, mz: 0 }, ball: lowAcross(2.0), pressAt: 0, stopBall: true });
    if (dv.sub !== 'diving') bad2.push(`diving 길이 장면: ${dv.sub || '없음'}`);
    else {
      if (dv.len !== dv.contact + DV.downTicks + DV.getupTicks) bad2.push(`diving 길이 ${dv.len} ≠ 접촉 ${dv.contact} + ${DV.downTicks} + ${DV.getupTicks}`);
      // 걸음 수 = 상태 길이 + 예고 슬로 · 접촉 정지로 늘어난 걸음
      const steps = dv.end - dv.started; const extra = AE.slow.diving.ticks + 12;
      if (dv.end < 0 || steps < dv.len || steps > dv.len + extra) bad2.push(`diving 이 ${steps}걸음에 끝남 (길이 ${dv.len}틱 + 슬로 · 정지 ≤ ${extra})`);
      if (dv.down) bad2.push('diving 뒤 넉다운 상태가 됨');
      if (!(dv.dist >= DV.reachMin - 0.05 && dv.dist <= DV.reachMax + 0.05)) bad2.push(`diving 만나는 거리 ${fmt(dv.dist)} (창 ${DV.reachMin}–${DV.reachMax})`);
      if (!(dv.sp0 >= DV.minSpeed)) bad2.push(`diving 빠르기 ${fmt(dv.sp0, 1)}`);
    }
    ctx.check('type.aerialEvents', bad2.length ? 'FAIL' : 'PASS', bad2.length, 0, `I6 공중 슛의 사건(kick.cls · shot.kind · 접촉 높이 · 예고 슬로 태그 'aerial'): ${rows.join(' | ')} · 다이빙 헤딩은 ${DV.downTicks} + ${DV.getupTicks}틱 엎드렸다 일어남(넉다운 아님, 상태 길이 ${dv.len}틱 = 접촉 ${dv.contact} + ${DV.downTicks} + ${DV.getupTicks} · 슬로 · 정지를 넣어 ${dv.end - dv.started}걸음, 만나는 거리 ${fmt(dv.dist)} m)${bad2.length ? ` — ${bad2.join(' / ')}` : ''}`);
  }
  // I7 깔아차기(축구게임식: 뗄 때 스틱을 골문 반대로) — 풀 단계의 힘 그대로 낮게
  {
    const run = (scheme, pull, sd) => {
      const m = scene(idle, sd, { at: { d: 16, deg: 0 }, shot: 5, keeper: false, settle: 6 });
      if (scheme) m.cfg.controlScheme = scheme;
      const back = stickAt(m.players[ME], 180);
      const seq = hold(T_FULL); if (pull) { seq[T_FULL - 2] = press({ b: true, ...back }); seq[T_FULL - 1] = press({ b: true, ...back }); seq.push(press(back)); seq.push(press(back)); }
      let top = 0;
      const r = play(idle, m, seq, { max: 300, watch: (mm, k, rec) => { if (rec.kTick > 0 && !rec.cross && mm.ball.mode === 'free') top = Math.max(top, mm.ball.y); } });
      return { r, top };
    };
    // 종류 · 단계 · 빠르기는 슛마다 맞아야 하고, 높이는 차는 오차가 섞이므로 씨앗 셋 × 5번의 평균으로 본다 (N7)
    const n7 = 5; const A = []; const B = []; const C = [];
    for (let j = 0; j < n7 * POOL.length; j++) { const sd = poolSeed(seed + 7900, j, n7); A.push(run('football', true, sd)); B.push(run('football', false, sd)); C.push(run('classic', true, sd)); }
    const kinds = A.every((x) => x.r.shot && x.r.shot.style === 'low' && x.r.shot.band === 'full') && B.every((x) => x.r.shot && x.r.shot.style === 'drive') && C.every((x) => x.r.shot && x.r.shot.style === 'drive')
      && A.every((x, j) => Math.abs(x.r.shot.speed - B[j].r.shot.speed) < 0.6);
    const yA = A.filter((x) => x.r.cross).map((x) => x.r.cross.y); const topA = mean(A.map((x) => x.top)); const topB = mean(B.map((x) => x.top));
    const ok = kinds && yA.length >= Math.ceil(A.length * 0.8) && mean(yA) <= SH.lowHeight[1] + 0.3 && topA <= 1.2 && topA <= topB * 0.6;
    const a = A[0]; const b = B[0]; const c = C[0];
    ctx.check('type.lowPull', ok ? 'PASS' : 'FAIL', a.r.shot ? a.r.shot.style : null, 'low', `I7 축구게임식에서 뗄 때 스틱을 골문 반대로(≥ ${SH.low.pullDeg}°, ${A.length}번 · 씨앗 ${POOL.length}개 모음): ${a.r.shot ? `${a.r.shot.style}/${a.r.shot.band} ${fmt(a.r.shot.speed, 1)} m/s` : '슛 없음'} · 종류 · 빠르기가 맞음 ${kinds ? '모두' : '아님'} · 가장 높이 평균 ${fmt(topA)} m · 골라인에서 평균 ${fmt(mean(yA))} m (${yA.length}/${A.length}, 목표 ${SH.lowHeight[0]}–${SH.lowHeight[1]}) · 스틱 없음 ${b.r.shot ? `${b.r.shot.style} ${fmt(b.r.shot.speed, 1)} m/s · ${fmt(topB)} m` : '-'} · WASD 이동식에서 같은 입력 ${c.r.shot ? c.r.shot.style : '-'}`);
  }
  // I9 오버헤드의 정확도와 읽기: 등진 자세는 '돌아서 차는' 오차를 받지 않고, 타이밍이 정확할수록 골키퍼가 늦게 읽는다 (gk.readAir.overhead)
  {
    const N = 30; const o0 = { back: 120, ball: fromBehind(1.5), shot: 5 };
    let at = { perfect: -1, sloppy: -1 };
    for (let k = 0; k <= 22 && (at.perfect < 0 || at.sloppy < 0); k++) {
      const a = airRun(idle, seed + 8000, { ...o0, pressAt: k });
      if (a.sub === 'overhead' && a.shot && at[a.shot.grade] < 0) at[a.shot.grade] = k;
    }
    const tally = (sim, grade, keeperOn) => {
      const r = { n: 0, on: 0, goal: 0, save: 0, v: 0 };
      if (at[grade] < 0) return r;
      for (let i = 0; i < N; i++) {
        const a = airRun(sim, seed + 8001 + i, { ...o0, pressAt: at[grade], keeper: keeperOn, def: keeperOn ? 5 : undefined, follow: keeperOn ? 150 : 0 });
        if (a.sub !== 'overhead' || !a.shot || a.shot.grade !== grade) continue;
        r.n++; r.v += a.shot.speed; if (a.shot.onTarget) r.on++; if (a.goal) r.goal++; if (a.save) r.save++;
      }
      return r;
    };
    const fp = tally(idle, 'perfect', false); const fs = tally(idle, 'sloppy', false);
    const kp = tally(keeper, 'perfect', true); const ks = tally(keeper, 'sloppy', true);
    const rate = fp.n ? fp.on / fp.n : 0;
    ctx.check('type.overheadAim', fp.n >= N * 0.8 && rate >= 0.75 && fp.on >= fs.on ? 'PASS' : 'FAIL', Math.round(rate * 100), 75,
      `I9 오버헤드(슛 5, 10 m, 골키퍼 없음, ${N}번): 정확한 타이밍 유효 ${fp.on}/${fp.n} (${Math.round(rate * 100)}%, 목표 ≥ 75%) · ${fmt(fp.n ? fp.v / fp.n : 0, 1)} m/s · 늦은 타이밍 유효 ${fs.on}/${fs.n} — 등을 돌린 자세에 error.offBalance 가 붙지 않는다 · 겨냥 z ±${AE.overhead.aimZ} m`);
    const RA = GK.readAir.overhead;
    ctx.check('type.overheadKeeper', kp.n && kp.goal > ks.goal && kp.goal >= N * 0.1 ? 'PASS' : 'WARN', kp.goal, Math.ceil(N * 0.1),
      `I9 오버헤드 vs 골키퍼(슛 5 vs 수비 5, 10 m): 정확한 타이밍 골 ${kp.goal}/${kp.n} · 선방 ${kp.save} | 늦은 타이밍 골 ${ks.goal}/${ks.n} · 선방 ${ks.save} (읽기 늦춤 gk.readAir.overhead 정확 ${RA.perfect} · 보통 ${RA.ok} · 늦음 ${RA.sloppy}; 골키퍼 AI 는 A 단계 몫이라 어긋나면 경고)`);
  }
  // I8 결정론: 감아차기 · 칩슛 · 무회전을 같은 씨앗으로 두 번
  {
    const once = () => {
      const a = curlRun(idle, seed + 7950, GC, { side: 1 }); const b = chipRun(idle, seed + 7951, 12, GC); const c = knuckleRun(idle, seed + 7952, 22, 5);
      return JSON.stringify([a.r.cross, a.k0, b.land, b.apex, b.v0, c.side, c.up, c.r.cross]);
    };
    const x = once(); const y = once();
    ctx.check('type.determinism', x === y ? 'PASS' : 'FAIL', x === y ? 0 : 1, 0, `I8 같은 씨앗 · 같은 입력 두 번(감아차기 · 칩슛 · 무회전): 길 ${x === y ? '같음' : '다름'}`);
  }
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
  const ws = [4, 7, 9, 11];
  ctx.check('fair.hitRate', 'INFO', null, null, `공정함 2 — 사람의 기대 적중률(창 가운데를 노린 떼기의 시간 오차가 정규분포 σ 라고 보면 2Φ(w·8.33/σ) − 1): ${sds.map((sd) => `σ ${sd} ms → ${ws.map((w) => `${w}프레임 ${fmt(100 * hit(w, sd), 0)}%`).join(' · ')}`).join(' | ')}. 보통 사람(σ 40–60 ms)이 슛 5 로 자유롭게 찰 때 ${fmt(100 * hit(9, 60), 0)}–${fmt(100 * hit(9, 40), 0)}%, 압박 속(7프레임) ${fmt(100 * hit(7, 60), 0)}–${fmt(100 * hit(7, 40), 0)}%.`);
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
  suiteTypes(ctx, idle, keeper, seed);
  infoFair(ctx);
  suiteMatches(ctx, opts);
}
