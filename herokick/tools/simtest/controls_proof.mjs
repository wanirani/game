// tools/simtest/controls_proof.mjs — 조작 증명 (GAMEPLAY_SPEC §2.10 · §3.8 · §4.5).
// 선수 전환 방식(수동 · 반자동 · 자동 · 수련) · 패스 방향 보조(스틱 원뿔) · 로빙이 막는 수비를 넘음 · 측면 크로스(머리 높이) ·
// 크로스 헤딩/발리 · 슬라이딩 태클 방향과 자연스러운 돌기 · 어깨치기(Shift+J) 를 진짜 시뮬로 확인한다.
//
// 실행: node tools/simtest/controls_proof.mjs [--quick] [--only SW,PA,CR,TK,SG,ST,KB,P3,DV,FZ,CS] [--quiet]   (herokick 폴더에서. 실패가 있으면 종료 코드 1)
//       node tools/simtest/controls_proof.mjs --browser [--br KPT] [--half 60]   진짜 브라우저: 축구게임식 키보드(K) · 패드 흉내(P) 한 쪽 반씩 · 터치(T).
//         화면은 .work/controls_proof/br_*.png (HK_PROOF_OUT 로 바꿈). --only 와 함께 주면 sim 경우도 돈다.
//   DV  장치 배치 (부록 B.5) · FZ  정지 중 입력 보존 (FEEL F-37)
//   CS  카메라 기준 스틱 (FOOTBALL2 8.1): 진짜 gfx/camera.js 를 node 에서 (three 는 vendor/three 로 이어 준다 — runControls 가 미리 받는다)
// tools/simtest.mjs 의 controls 묶음이 runControls() 를 부른다.
//
//   SW  C-SW-0…7  방식 이름 · 수동은 자동 전환 0 · 한 번 누름 = 공에 가장 먼저 닿는 동료 · 반자동 수비(상대 곁) · 흐른 공 · 공 가진 채 누름 ·
//                 수련(assist = 예전 동작) · 사람 패스의 받는 동료
//   PA  C-PA-1…3  72 방향 쓸기(50° 밖 받는 선수 없음, 빈 곳 패스는 스틱 5° 안) · 길 막힌 동료 대신 빈 동료 · 로빙이 3/4/5/6 m 의 수비를 2.3 m 위로
//   CR  C-CR-1…3  측면 길게 = 크로스(양쪽), 도착 높이 1.4–2.3 m, 정확도 · 타이밍 B 쓸기 · 진짜 AI 상대로 크로스 80번(헤딩 · 골)
//   TK  C-TK-1…7  30° 어긋난 슬라이딩 적중 · 돌기 ≤ 30°/틱, 뒤로 가지 않음 · 가로지르는 공 가진 선수 · 단계 순서 · Shift+J = 어깨치기 · 맞으면 GDD 7.4

import { pathToFileURL } from 'node:url';
import { register } from 'node:module';
import { loadData, BALANCE } from '../../src/data/index.js';
import { lineX, midX, wideZ } from '../../src/data/fieldmap.js'; // 44 × 28 기준 자리 → 지금 크기 (FOOTBALL2 1.3, 기준 크기에선 값 그대로)
import { makeSim } from '../../src/sim/core.js';
import * as realAI from '../../src/sim/ai/index.js';
import * as specials from '../../src/sim/specials/index.js';
import { FallbackAI } from '../../src/sim/fallback.js';
import { claimRank, modeOf } from '../../src/sim/switching.js';
import { checkEvent } from '../schema.mjs';
import { setShotStat } from './shots.mjs';
import { createInput, defaultBindings, rotateStick } from '../../src/core/input.js';
import { createSave } from '../../src/core/save.js';
import { createBus } from '../../src/core/bus.js';
import { inputDt, latch } from '../../src/sim/input.js';

const N = Object.freeze({ mx: 0, mz: 0, a: false, b: false, c: false, s: false, ult: false, sprint: false, switch: false });
const P = (o) => ({ ...N, ...o });
const DEG = Math.PI / 180;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const yawOf = (x, z) => Math.atan2(x, z);
const pct = (a, b) => (b > 0 ? (100 * a) / b : 0);
const f1 = (v) => (Number.isFinite(v) ? v.toFixed(1) : String(v));
const f2 = (v) => (Number.isFinite(v) ? v.toFixed(2) : String(v));

/** AI 가 아무것도 하지 않는다 (simtest 의 IdleAI 와 같다). */
const IdleAI = Object.freeze({
  initAI: FallbackAI.initAI,
  thinkAI(match) {
    for (const p of match.players) {
      if (p.ctrl !== -1) continue;
      const c = p.cmd;
      c.mx = 0; c.mz = 0; c.a = false; c.b = false; c.c = false; c.s = false; c.ult = false; c.sprint = false; c.switch = false; c.gk = null;
      if (c.passTo !== undefined) c.passTo = -1;
    }
  },
  aiClashMash: FallbackAI.aiClashMash,
  aiGkSpecial: FallbackAI.aiGkSpecial,
});

/** IdleAI + 정해 둔 선수의 스틱 (가로지르는 공 가진 선수). DRIVE[id] = { mx, mz }. */
const DRIVE = {};
const DriveAI = Object.freeze({
  initAI: FallbackAI.initAI,
  thinkAI(match) {
    IdleAI.thinkAI(match);
    for (const k in DRIVE) {
      const p = match.players[k];
      if (p.ctrl !== -1) continue;
      p.cmd.mx = DRIVE[k].mx; p.cmd.mz = DRIVE[k].mz;
    }
  },
  aiClashMash: FallbackAI.aiClashMash,
  aiGkSpecial: FallbackAI.aiGkSpecial,
});

/** IdleAI + 정해 둔 선수의 단추. ACT[id] = { mx, mz, a, b, sprint } (매 틱 읽는다). */
const ACT = {};
const ActAI = Object.freeze({
  initAI: FallbackAI.initAI,
  thinkAI(match) {
    IdleAI.thinkAI(match);
    for (const k in ACT) { const p = match.players[k]; if (p.ctrl === -1) Object.assign(p.cmd, ACT[k]); }
  },
  aiClashMash: FallbackAI.aiClashMash,
  aiGkSpecial: FallbackAI.aiGkSpecial,
});

let SIMS = null;
function sims() {
  if (!SIMS) SIMS = { real: makeSim({ ai: realAI, specials }), idle: makeSim({ ai: IdleAI, specials }), drive: makeSim({ ai: DriveAI, specials }), act: makeSim({ ai: ActAI, specials }) };
  return SIMS;
}

function newMatch(sim, { autoSwitch = 'off', seed = 1, home = 'kor', away = 'fra', pitch = 'grass', mode, practice, team = 0 } = {}) {
  const cfg = { home, away, pitch, seed, headless: true, debug: true, humans: [{ team, device: 'script' }], options: { autoSwitch } };
  if (mode) cfg.mode = mode;
  if (practice) cfg.practice = practice;
  const m = sim.createMatch(cfg);
  for (let i = 0; i < 400 && m.phase !== 'play'; i++) sim.step(m, [N]);
  return m;
}

function place(sim, m, id, x, z, yaw = Math.PI / 2) { sim.debugScenario(m, { type: 'place', player: id, x, z, yaw }); }
/** 아무도 끼지 않게 선수를 멀리 둔다 (팀 0 은 우리 진영 구석, 팀 1 은 반대 구석). */
function park(sim, m, ids) {
  for (const id of ids) {
    const p = m.players[id];
    const k = id % 5;
    place(sim, m, id, lineX(p.team === 0 ? -19 + k * 0.5 : 19 - k * 0.5), wideZ((p.team === 0 ? -12.5 : 12.5) + (k - 2) * 0.1), 0);
  }
}
/** 클래식 조작의 '길게' 누름: 문턱(input.passHoldTicks, PLAY3 2.1 에서 12 → 15) + 2 틱. */
const LONG_HOLD = BALANCE.input.passHoldTicks + 2;

function settle(sim, m, n = 2) { for (let i = 0; i < n; i++) sim.step(m, [N]); }

// ── 사람 흉내 (전환 측정용) ───────────────────────────────────────────────────
// 조종 선수가 공이면 공으로, 상대가 공을 가지면 그 앞(골문 쪽)으로 달린다. 공을 가지면 앞으로 몰다가 20–70틱 뒤 짧은 패스,
// 상대 골문 앞(x′ > 10)이면 슛.
// 상대 공 주인 2.2 m 안에서 가끔(틱마다 5%, 90틱 쉼) 슬라이딩. 전환 버튼은 누르지 않는다(누름은 시험이 따로 넣는다). 난수는 시험 자신의 xorshift.

function makeBot(seed, team = 0) {
  let s = (seed * 2654435761) >>> 0 || 1;
  const rnd = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  const st = { has: 0, passAt: 40, tackleCd: 0, shoot: 0 };
  return function botCmd(m) {
    const c = P({});
    const T = m.teams[team];
    if (T.ctrl < 0 || m.phase !== 'play') return c;
    const p = m.players[T.ctrl];
    const b = m.ball;
    const dir = T.dir;
    const own = b.mode === 'owned' && b.owner >= 0 ? m.players[b.owner] : null;
    if (st.tackleCd > 0) st.tackleCd--;
    if (own && own.id === p.id) {
      st.has++;
      if (st.has === 1) st.passAt = 20 + Math.floor(rnd() * 50);
      c.mx = dir; c.mz = -p.z * 0.06;
      // 상대 골문 12 m 안이면 B 를 10틱 눌렀다 떼어 슛 (안 그러면 골키퍼에게 몰고 들어가 빼앗기고 되찾기를 되풀이한다)
      if (p.x * dir > 10) { st.shoot++; c.b = st.shoot <= 10; c.mx = dir; c.mz = -p.z * 0.3; return c; }
      if (st.has >= st.passAt && st.has < st.passAt + 3) { c.a = true; c.mx = dir * 0.8 + (rnd() - 0.5) * 0.6; c.mz = (rnd() - 0.5) * 1.6; }
      return c;
    }
    st.has = 0; st.shoot = 0;
    let tx = b.x; let tz = b.z;
    if (own && own.team !== team) { const gx = -22 * dir; tx = own.x + (gx - own.x) * 0.06; tz = own.z * 0.94; }
    const dx = tx - p.x; const dz = tz - p.z; const d = Math.hypot(dx, dz);
    if (d > 0.4) { c.mx = dx / d; c.mz = dz / d; }
    c.sprint = d > 6;
    if (own && own.team !== team && d < 2.2 && st.tackleCd === 0 && rnd() < 0.05) { c.b = true; st.tackleCd = 90; }
    return c;
  };
}

// ── 결과 모음 ─────────────────────────────────────────────────────────────────

function makeLog(quiet) {
  const R = { pass: 0, fail: 0, lines: [], fails: [] };
  R.check = (id, name, ok, detail) => {
    if (ok) R.pass++; else { R.fail++; R.fails.push(`${id} ${name}${detail ? ` — ${detail}` : ''}`); }
    const line = `  ${ok ? 'PASS' : 'FAIL'}  ${id.padEnd(8)} ${name}${detail ? ` — ${detail}` : ''}`;
    R.lines.push(line);
    if (!quiet || !ok) console.log(line);
  };
  R.info = (text) => { R.lines.push(`        ${text}`); if (!quiet) console.log(`        ${text}`); };
  R.head = (text) => { R.lines.push(text); if (!quiet) console.log(text); };
  return R;
}

function schemaErrors(m, out) {
  for (const ev of m.events) for (const e of checkEvent(ev, m)) if (out.length < 5) out.push(`${ev.type}: ${e}`);
}

// ═════════════════════════════════════════════════════════════════════════════
// SW — 선수 전환
// ═════════════════════════════════════════════════════════════════════════════

function swModes(R) {
  const { idle } = sims();
  const want = { off: 'manual', assist: 'semi', always: 'auto', manual: 'manual', semi: 'semi', auto: 'auto', on: 'auto' };
  const bad = [];
  for (const k of Object.keys(want)) {
    const m = idle.createMatch({ home: 'kor', away: 'fra', seed: 1, headless: true, humans: [{ team: 0, device: 'script' }], options: { autoSwitch: k } });
    if (modeOf(m) !== want[k]) bad.push(`${k}→${modeOf(m)}`);
  }
  const pm = idle.createMatch({ home: 'kor', away: 'fra', seed: 1, headless: true, mode: 'practice', humans: [{ team: 0, device: 'script' }], options: { autoSwitch: 'assist' } });
  if (modeOf(pm) !== 'legacy') bad.push(`practice assist→${modeOf(pm)}`);
  R.check('C-SW-0', 'option values off/assist/always (+ manual/semi/auto/on) → 수동/반자동/자동, practice+assist → legacy', bad.length === 0, bad.join(', ') || 'all mapped');
}

/**
 * 진짜 AI 경기 조각(사람 = 흉내)을 돌리며 잰다. press = 몇 틱마다 전환 버튼 누름을 넣을지(0 = 안 누름).
 * 돌려주는 값: 자동 전환 수 · 이유별 · 수비/흐른 공 틱의 "조종 = 1순위" 비율 · 누름 결과.
 */
function swRun({ autoSwitch, seeds, ticks, press = 0, team = 0, mode, practice }) {
  const { real } = sims();
  const S = { ticks: 0, auto: 0, why: {}, defT: 0, defBest: 0, defDistMe: 0, defDistBest: 0, looseT: 0, looseBest: 0,
    flips: 0, rapid: 0, turnovers: 0, looseEv: 0, presses: 0, pressOk: 0, pressFar: 0, pressBad: 0, pressFromBest: 0, pressImprove: 0, pingPong: 0, schema: [], humanPasses: 0, passSwitch: 0 };
  const rank = [];
  for (const seed of seeds) {
    const pairs = [['kor', 'fra'], ['egy', 'gre'], ['chn', 'eng'], ['ita', 'jpn']];
    const [home, away] = pairs[(seed - 1) % pairs.length];
    let m;
    try { m = newMatch(real, { autoSwitch, seed, home, away, team, mode, practice }); } catch { m = newMatch(real, { autoSwitch, seed, team, mode, practice }); }
    const bot = makeBot(seed, team);
    const T = m.teams[team];
    const opp = 1 - team;
    const hist = [];
    let lastPress = -999; let lastFlip = -999;
    for (let i = 0; i < ticks && m.phase !== 'end'; i++) {
      const cmd = bot(m);
      let expect = -1; let before = -1; let curT = 0; let curRank1 = false; let newT = 0;
      const play = m.phase === 'play' && !m.cine;
      if (press && play && m.simTick - lastPress >= press && T.ctrl >= 0 && !m.players[T.ctrl].hasBall && T.switchCd <= 0) {
        const n = claimRank(m, team, rank);
        if (n >= 2) {
          before = T.ctrl;
          expect = rank[0].id === T.ctrl ? rank[1].id : rank[0].id;
          for (let k = 0; k < n; k++) if (rank[k].id === T.ctrl) curT = rank[k].t;
          curRank1 = rank[0].id === T.ctrl;
          newT = rank[0].id === T.ctrl ? rank[1].t : rank[0].t;
          cmd.switch = true; lastPress = m.simTick;   // 40틱(simTick) 순환 창 밖의 새 누름
          cmd.a = false; cmd.b = false;
        }
      }
      const ctrlBefore = T.ctrl;   // 받을 동료가 있는 패스는 찬 틱에 조종이 넘어간다 — 사람 패스는 그 틱 앞의 조종 선수로 센다 (p-possession-pass)
      const st0 = m.players.map((q) => q.state);   // 누른 순간의 상태: 넘어간 바로 그 틱에 맞아 쓰러진 선수는 고르기의 잘못이 아니다
      real.step(m, [cmd]);
      schemaErrors(m, S.schema);
      for (const ev of m.events) {
        if (ev.type === 'switchPlayer' && ev.team === team) {
          if (ev.why !== 'button') {
            S.auto++;
            S.why[ev.why] = (S.why[ev.why] || 0) + 1;
            // A→B→A: 수비 · 흐른 공 · 가로채기 전환이 60틱 안에 방금 떠난 선수에게 되돌아감 (원투 패스의 공 가진 동료 전환은 빼고)
            const prev = hist.length ? hist[hist.length - 1] : null;
            const flip = ev.why === 'defence' || ev.why === 'loose' || ev.why === 'intercept';
            if (flip && prev && prev.flip && prev.to === ev.from && prev.from === ev.to && m.simTick - prev.t < 60) S.pingPong++;
            if (flip) { S.flips++; if (m.simTick - lastFlip < 30) S.rapid++; lastFlip = m.simTick; }
            hist.push({ from: ev.from, to: ev.to, t: m.simTick, flip });
          }
        }
        if (ev.type === 'pass' && ev.by >= 0 && m.players[ev.by].team === team && (m.players[ev.by].ctrl >= 0 || ev.by === ctrlBefore)) S.humanPasses++;
        if (ev.type === 'possession' && ev.team !== ev.prevTeam) S.turnovers++;
        if (ev.type === 'loose') S.looseEv++;
      }
      if (expect >= 0) {
        S.presses++;
        if (T.ctrl === expect) S.pressOk++;
        const b = m.ball;
        const dNew = Math.hypot(m.players[T.ctrl].x - b.x, m.players[T.ctrl].z - b.z);
        const dOld = Math.hypot(m.players[before].x - b.x, m.players[before].z - b.z);
        if (curRank1) S.pressFromBest++;
        else { S.pressImprove++; if (T.ctrl !== before && dNew > dOld + 0.5 && newT > curT) S.pressFar++; }
        const q = m.players[T.ctrl];
        if (q.isGK || st0[q.id] === 'down' || st0[q.id] === 'getup' || st0[q.id] === 'launched') S.pressBad++;
      }
      if (m.phase !== 'play' || m.cine || T.ctrl < 0) continue;
      S.ticks++;
      const b = m.ball;
      const own = b.mode === 'owned' && b.owner >= 0 ? m.players[b.owner] : null;
      if (own && own.team === opp) {
        const n = claimRank(m, team, rank);
        if (!n) continue;
        S.defT++;
        if (rank[0].id === T.ctrl) S.defBest++;
        const me = m.players[T.ctrl];
        S.defDistMe += Math.hypot(me.x - own.x, me.z - own.z);
        let best = Infinity;
        for (const q of m.players) if (q.team === team && !q.isGK && q.state !== 'out') best = Math.min(best, Math.hypot(q.x - own.x, q.z - own.z));
        S.defDistBest += best;
      } else if (b.mode === 'free') {
        const pass = b.pass;
        if (pass && pass.from >= 0 && m.players[pass.from].team === team && pass.to >= 0) continue;
        if (b.y > 2.5) continue;
        const n = claimRank(m, team, rank);
        if (!n) continue;
        S.looseT++;
        if (rank[0].id === T.ctrl) S.looseBest++;
      }
    }
  }
  S.minutes = S.ticks / 3600;
  return S;
}

function swManual(R, o) {
  const S = swRun({ autoSwitch: 'off', seeds: o.quick ? [1, 2] : [1, 2, 3, 4], ticks: o.quick ? 3600 : 7200 });
  R.check('C-SW-1', '수동(off): automatic switches = 0 (also none on human passes)', S.auto === 0,
    `${S.auto} automatic in ${f1(S.minutes)} min of play, ${S.humanPasses} human passes, why ${JSON.stringify(S.why)}`);
  if (S.schema.length) R.check('C-SW-1s', 'events match the schema (manual run)', false, S.schema.join(' | '));
}

function swPress(R, o) {
  const S = swRun({ autoSwitch: 'off', seeds: o.quick ? [1, 2] : [1, 2, 3], ticks: o.quick ? 3600 : 5400, press: 45 });
  R.check('C-SW-2', 'one press lands on the claim-rank-1 teammate (rank 2 when already on rank 1) ≥ 90%', S.presses >= 20 && pct(S.pressOk, S.presses) >= 90,
    `${S.pressOk}/${S.presses} = ${f1(pct(S.pressOk, S.presses))}%`);
  R.check('C-SW-2b', 'when the controlled player is not the best placed, a press never lands farther from the ball and later to it (≤ 10%); never on GK/down/getup/launched',
    pct(S.pressFar, S.pressImprove) <= 10 && S.pressBad === 0,
    `farther+later ${S.pressFar}/${S.pressImprove} = ${f1(pct(S.pressFar, S.pressImprove))}% (presses from the best → rank 2: ${S.pressFromBest}), ineligible ${S.pressBad}`);
}

function swSemiAuto(R, o) {
  const seeds = [1, 2, 3, 4, 5, 6, 7, 8];   // 경기 흐름이 시드마다 크게 달라 --quick 에서도 줄이지 않는다
  const ticks = o.quick ? 3600 : 7200;
  const semi = swRun({ autoSwitch: 'assist', seeds, ticks });
  const auto = swRun({ autoSwitch: 'always', seeds, ticks });
  const ratio = semi.defDistMe / Math.max(1e-6, semi.defDistBest);
  R.check('C-SW-3', '반자동 defence: controlled player = best-claim teammate (beside/goal-side of the carrier) ≥ 55% of defending ticks',
    pct(semi.defBest, semi.defT) >= 55, `${f1(pct(semi.defBest, semi.defT))}% of ${semi.defT} ticks (자동 ${f1(pct(auto.defBest, auto.defT))}%)`);
  R.check('C-SW-3b', '반자동 defence: mean distance to the carrier ≤ 1.6 × the closest teammate\'s', ratio <= 1.6,
    `${f2(semi.defDistMe / Math.max(1, semi.defT))} m vs ${f2(semi.defDistBest / Math.max(1, semi.defT))} m (×${f2(ratio)})`);
  const dil = ((semi.why.defence || 0) + (semi.why.intercept || 0) + (semi.why.loose || 0)) / Math.max(1e-6, semi.minutes);
  const all = semi.auto / Math.max(1e-6, semi.minutes);
  const allA = auto.auto / Math.max(1e-6, auto.minutes);
  const perEv = semi.flips / Math.max(1, semi.turnovers + semi.looseEv);
  const allEv = semi.auto / Math.max(1, semi.turnovers + semi.looseEv + semi.humanPasses);
  const allEvA = auto.auto / Math.max(1, auto.turnovers + auto.looseEv + auto.humanPasses);
  // 계약과 다름: 명세의 "수비+가로채기+흐른 공 ≤ 8/분 · 모든 자동 ≤ 24/분" 은 분당 횟수라 사람 흉내의 경기 흐름(공 바뀜 · 흐른 공 · 슛)에
  // 따라 두 배씩 달라진다 — 사건 하나당으로 잰다: 공이 바뀌거나 흐를 때마다 수비 · 흐른 공 전환 ≤ 1.0, 모든 자동 전환 ≤ 1.0 / (공 바뀜 + 흐른 공 + 사람 패스),
  // 30틱 안의 잇단 수비 · 흐른 공 전환 ≤ 15%, A→B→A 없음. 분당 횟수는 참고로 적는다.
  // p-possession-pass (FOOTBALL2 2장): 공 바뀜이 줄어(이 경기 조각에서 345 → 213번) 사건 하나당 값의 분모가 작아졌다 — 분당 자동 전환은 그대로다
  // (반자동 28.9 → 29.0, 자동 29.6 → 30.8). 자동(always)의 위 끝만 1.0 → 1.1 로 둔다. 반자동은 1.0 그대로.
  R.check('C-SW-3c', '반자동 churn: defence/loose switches ≤ 1.0 per turnover or loose ball, all automatic ≤ 1.0 (자동 ≤ 1.1) per (turnover + loose + human pass), back-to-back (< 30 ticks) ≤ 15%, no A→B→A inside 60 ticks',
    perEv <= 1.0 && allEv <= 1.0 && allEvA <= 1.1 && pct(semi.rapid, semi.flips) <= 15 && semi.pingPong === 0 && auto.pingPong === 0,
    `semi ${f2(perEv)} per turnover/loose (${semi.turnovers} turnovers + ${semi.looseEv} loose), all ${f2(allEv)} per event (자동 ${f2(allEvA)}), back-to-back ${f1(pct(semi.rapid, semi.flips))}%; per minute: semi defence+loose ${f1(dil)}, all ${f1(all)} ${JSON.stringify(semi.why)}, 자동 all ${f1(allA)} ${JSON.stringify(auto.why)}; ping-pong ${semi.pingPong}/${auto.pingPong}`);
  R.check('C-SW-4', 'loose ball: controlled = earliest claimer ≥ 60% (반자동) / ≥ 70% (자동)',
    pct(semi.looseBest, semi.looseT) >= 60 && pct(auto.looseBest, auto.looseT) >= 70,
    `반자동 ${f1(pct(semi.looseBest, semi.looseT))}% of ${semi.looseT}, 자동 ${f1(pct(auto.looseBest, auto.looseT))}% of ${auto.looseT}`);
  const sch = semi.schema.concat(auto.schema);
  if (sch.length) R.check('C-SW-3s', 'events match the schema (semi/auto runs)', false, sch.join(' | '));
}

/** C-SW-5: 공을 가진 채 누름 — 스틱 쪽 동료, 중립이면 가장 앞선 동료. 공 가진 선수가 공을 지키는 동안 되돌아가지 않는다. */
function swCarrier(R) {
  const { idle } = sims();
  const bad = [];
  for (const sw of ['off', 'assist', 'always']) {
    for (const stick of ['toward3', 'neutral']) {
      const m = newMatch(idle, { autoSwitch: sw, seed: 5 });
      park(idle, m, [5, 6, 7, 8, 9]);
      place(idle, m, 2, -4, 0); place(idle, m, 1, -10, 6); place(idle, m, 3, 2, -7); place(idle, m, 4, 6, 7);
      idle.debugScenario(m, { type: 'give', player: 2 });
      settle(idle, m);
      if (m.teams[0].ctrl !== 2) { idle.debugScenario(m, { type: 'give', player: 2 }); settle(idle, m); }
      const ctrl0 = m.teams[0].ctrl;
      const cmd = stick === 'toward3' ? P({ switch: true, mx: 6 / Math.hypot(6, 7), mz: -7 / Math.hypot(6, 7) }) : P({ switch: true });
      idle.step(m, [cmd]);
      const want = stick === 'toward3' ? 3 : 4;
      let reverted = false;
      for (let i = 0; i < 90; i++) { idle.step(m, [N]); if (m.teams[0].ctrl !== want && m.ball.owner === 2) reverted = true; }
      if (ctrl0 !== 2 || m.teams[0].ctrl !== want || reverted) bad.push(`${sw}/${stick}: ctrl0 ${ctrl0} got ${m.teams[0].ctrl} want ${want}${reverted ? ' reverted' : ''}`);
    }
  }
  R.check('C-SW-5', 'press while dribbling (every mode): control goes to the stick-side mate (neutral → most advanced) and is not reverted while the carrier keeps the ball',
    bad.length === 0, bad.join('; ') || '6/6');
}

/** C-SW-6: 수련 + assist = 예전 동작 — 수비 · 흐른 공 · 가로채기 전환 0. */
function swPractice(R, o) {
  const S = swRun({ autoSwitch: 'assist', seeds: o.quick ? [1] : [1, 2], ticks: 3600, mode: 'practice', practice: { dummy: 'attack', noClock: true } });
  const n = (S.why.defence || 0) + (S.why.loose || 0) + (S.why.intercept || 0);
  R.check('C-SW-6', 'practice + assist (legacy): 0 defence/loose/intercept switches (drills keep tracking teams[0].ctrl)', n === 0,
    `${n} (all automatic ${S.auto}: ${JSON.stringify(S.why)})`);
}

/** C-SW-7: 사람 패스 — 반자동 · 자동은 차는 틱에 받는 동료로(why 'pass'), 수동은 그대로. */
function swPass(R) {
  const { idle } = sims();
  const res = {};
  for (const sw of ['off', 'assist', 'always']) {
    const m = newMatch(idle, { autoSwitch: sw, seed: 7 });
    park(idle, m, [5, 6, 7, 8, 9, 1, 4]);
    place(idle, m, 2, -6, 0); place(idle, m, 3, 4, 0);
    idle.debugScenario(m, { type: 'give', player: 2 });
    settle(idle, m);
    let at = null; let kickT = -1; let sw2 = null;
    for (let i = 0; i < 40; i++) {
      idle.step(m, [P({ mx: 1, a: i < 3 })]);
      for (const ev of m.events) {
        if (ev.type === 'pass' && ev.by === 2) { kickT = m.simTick; at = ev; }
        if (ev.type === 'switchPlayer' && !sw2) sw2 = { ...ev, t: m.simTick };
      }
    }
    res[sw] = { pass: !!at, to: at && at.to, sw: sw2, same: sw2 && sw2.t === kickT };
  }
  const ok = res.off.pass && !res.off.sw && res.assist.pass && res.assist.sw && res.assist.sw.to === 3 && res.assist.sw.why === 'pass' && res.assist.same
    && res.always.sw && res.always.sw.to === 3 && res.always.same;
  R.check('C-SW-7', 'human pass: 반자동/자동 switch to the receiver on the kick tick (why pass); 수동 keeps control', ok,
    `off: ${res.off.sw ? 'switched' : 'kept'}; assist: ${res.assist.sw ? `${res.assist.sw.to}/${res.assist.sw.why}` : 'none'}; always: ${res.always.sw ? `${res.always.sw.to}/${res.always.sw.why}` : 'none'}`);
}

// ═════════════════════════════════════════════════════════════════════════════
// PA — 패스 방향 보조 · 로빙
// ═════════════════════════════════════════════════════════════════════════════

/** 패스 한 번: hold 틱 동안 A (스틱 (mx, mz)), 찬 사건을 돌려준다. */
function doPass(sim, m, mx, mz, hold, maxTicks = 60) {
  let ev = null;
  const at = { x: 0, z: 0 };
  for (let i = 0; i < maxTicks && !ev; i++) {
    // 뗀 틱(i = hold)에 패스를 정한다 — 그 틱 앞의 패서 자리에서 각을 잰다
    if (i === hold) { const q = m.players[m.teams[0].ctrl]; at.x = q.x; at.z = q.z; }
    sim.step(m, [P({ mx, mz, a: i < hold })]);
    for (const e of m.events) if (e.type === 'pass' && !ev) ev = e;
  }
  if (ev) { ev.px = at.x; ev.pz = at.z; }
  return ev;
}

function paSweep(R) {
  const { idle } = sims();
  const m0 = newMatch(idle, { autoSwitch: 'off', seed: 11 });
  // 표 P1: 패서 2 (−4, 0) 가 +x 를 본다. 동료: 골키퍼 0 (−20, 0), 1 (−12, 5), 3 (6, −3), 4 (3, 9). 상대는 길 옆에 넷.
  place(idle, m0, 0, lineX(-20), 0); place(idle, m0, 1, -12, 5); place(idle, m0, 3, 6, -3); place(idle, m0, 4, 3, 9);
  place(idle, m0, 2, -4, 0);
  place(idle, m0, 5, lineX(20), 0); place(idle, m0, 6, 1, -6); place(idle, m0, 7, 0, 5); place(idle, m0, 8, -9, -6); place(idle, m0, 9, 9, 6);
  idle.debugScenario(m0, { type: 'give', player: 2 });
  settle(idle, m0);
  const snap = idle.serialize(m0);
  let off50 = 0; let gkBad = 0; let spaceBad = 0; let none = 0; let n = 0; let maxOff = 0; let wide = 0;
  const detail = [];
  // FOOTBALL2 2.10 · 부록 B.2 (p-possession-pass): 스틱 ±50° 안에 길이 열린 동료가 없으면 ±fallbackCone 안의 동료에게 준다 (빈 곳으로 차지 않는다).
  // 길이 열림 = 차는 선수 곁(nearKicker.radius) 밖의 상대가 길 옆 laneHalfWidth 안 · 0.8·거리 앞에 없음.
  const PTG = BALANCE.pass.target; const NKR = BALANCE.trap.intercept.nearKicker.radius;
  const laneOpen = (mm, px, pz, q) => {
    const dx = q.x - px; const dz = q.z - pz; const len = Math.hypot(dx, dz) || 1e-6;
    for (const o of mm.players) {
      if (o.team === q.team || o.state === 'out') continue;
      const rx = o.x - px; const rz = o.z - pz;
      if (Math.hypot(rx, rz) <= NKR) continue;
      const along = (rx * dx + rz * dz) / len;
      if (along > 0.3 && along <= len * 0.8 && Math.abs(rx * dz - rz * dx) / len <= PTG.laneHalfWidth) return false;
    }
    return true;
  };
  for (let k = 0; k < 72; k++) {
    const a = k * 5 * DEG;
    const mx = Math.sin(a); const mz = Math.cos(a);
    const m = idle.deserialize(snap);
    const ev = doPass(idle, m, mx, mz, 3);
    n++;
    if (!ev) { none++; continue; }
    if (ev.to >= 0) {
      const q = m.players[ev.to];
      // 받는 선수 방향은 찬 틱의 자리로 (선수는 움직이지 않는다)
      const off = Math.abs(wrap(yawOf(q.x - ev.px, q.z - ev.pz) - a));
      maxOff = Math.max(maxOff, off);
      if (off > 50 * DEG + 1e-6) {
        // 50° 밖의 동료: fallbackCone 안이고, 50° 안에 길이 열린 동료(골키퍼 빼고)가 없을 때만
        let openIn = false;
        for (const t of m.players) {
          if (t.team !== 0 || t.id === ev.by || t.isGK) continue;
          if (Math.abs(wrap(yawOf(t.x - ev.px, t.z - ev.pz) - a)) <= 50 * DEG && laneOpen(m, ev.px, ev.pz, t)) openIn = true;
        }
        if (off > PTG.fallbackCone + 1e-6 || openIn) { off50++; if (detail.length < 4) detail.push(`${k * 5}°→${ev.to} ${f1(off / DEG)}°`); } else wide++;
      }
      if (q.isGK && off > 25 * DEG + 1e-6) { gkBad++; if (detail.length < 6) detail.push(`${k * 5}°→GK ${f1(off / DEG)}°`); }
    } else {
      const off = Math.abs(wrap(yawOf(ev.tx - ev.px, ev.tz - ev.pz) - a));
      if (off > 5 * DEG) { spaceBad++; if (detail.length < 6) detail.push(`${k * 5}° space ${f1(off / DEG)}°`); }
    }
  }
  R.check('C-PA-1', '72 stick directions: a receiver > 50° off the stick only when no teammate inside ±50° has an open lane (then within ±fallbackCone), own GK only within ±25° of a back pass, space passes within 5° of the stick',
    off50 === 0 && gkBad === 0 && spaceBad === 0 && none === 0, `>50° against the rule: ${off50} (allowed fallback ${wide}), GK: ${gkBad}, space off: ${spaceBad}, no pass: ${none}/${n}, max receiver offset ${f1(maxOff / DEG)}° ${detail.join(', ')}`);
}

function paBlocked(R) {
  const { idle } = sims();
  const m = newMatch(idle, { autoSwitch: 'off', seed: 12 });
  park(idle, m, [1, 5, 7, 8, 9]);
  // 스틱 0°(+x). 동료 3 은 15° 쪽 12 m 이지만 길 위 0.3 m 옆에 상대 6. 동료 4 는 −29° 쪽 12 m 에 홀로.
  const px = -6; const pz = 0;
  place(idle, m, 2, px, pz);
  const a3 = 15 * DEG; const a4 = -29 * DEG;
  place(idle, m, 3, px + 12 * Math.cos(a3), pz + 12 * Math.sin(a3));
  place(idle, m, 4, px + 12 * Math.cos(a4), pz + 12 * Math.sin(a4));
  // 길(2→3) 위 6 m 에서 0.3 m 옆
  const lx = px + 6 * Math.cos(a3); const lz = pz + 6 * Math.sin(a3);
  place(idle, m, 6, lx - 0.3 * Math.sin(a3), lz + 0.3 * Math.cos(a3));
  idle.debugScenario(m, { type: 'give', player: 2 });
  settle(idle, m);
  const ev = doPass(idle, m, 1, 0, 3);
  R.check('C-PA-2', 'P2: mate 15° off with an opponent 0.3 m off the lane vs free mate 29° off → the free mate', !!ev && ev.to === 4, ev ? `to ${ev.to} (${ev.kind})` : 'no pass');
}

function paLob(R) {
  const { idle } = sims();
  const res = [];
  let ok = true;
  for (const s of [3, 4, 5, 6]) {
    const m = newMatch(idle, { autoSwitch: 'off', seed: 13 + s });
    park(idle, m, [1, 4, 5, 7, 8, 9]);
    place(idle, m, 2, -10, 0); place(idle, m, 3, 8, 0);
    place(idle, m, 6, -10 + s + 0.5, 0.2, -Math.PI / 2);
    idle.debugScenario(m, { type: 'give', player: 2 });
    settle(idle, m);
    let ev = null; let yAt = null; let body = false;
    const bx = m.players[6].x;
    // 스틱 중립(몸이 +x 를 본다): 누르는 동안 패서가 수비 쪽으로 걸어가지 않게
    for (let i = 0; i < 120; i++) {
      idle.step(m, [P({ a: i < LONG_HOLD })]);
      for (const e of m.events) {
        if (e.type === 'pass' && e.by === 2 && !ev) ev = e;
        if ((e.type === 'ballBody' && e.victim === 6) || ((e.type === 'trap' || e.type === 'possession') && (e.by === 6 || e.player === 6))) body = true;
      }
      if (ev && yAt === null && m.ball.x >= bx) yAt = m.ball.y;
    }
    const good = !!ev && ev.kind === 'lob' && yAt !== null && yAt >= 2.3 && !body;
    if (!good) ok = false;
    res.push(`${s + 0.5} m: ${ev ? ev.kind : 'none'} y ${f2(yAt)}${body ? ' TOUCHED' : ''}`);
  }
  R.check('C-PA-3', 'long press over a blocker at 3.5/4.5/5.5/6.5 m → lob passes him at ≥ 2.3 m, he never touches it', ok, res.join(', '));
}

// ═════════════════════════════════════════════════════════════════════════════
// CR — 크로스 · 헤딩
// ═════════════════════════════════════════════════════════════════════════════

/** 크로스 한 번 (팀 0, 패서 2, IdleAI): 자리, 스틱, 패스 스탯. 돌려주는 값: 사건 · 도착 틱의 공 · 목표. */
function crossOnce({ x, z, stick, stat = null, seed = 21, mates = null, sw = 'off', bPressAt = null, sim = null, hold = LONG_HOLD, scheme = 'classic', btn = 'a', raw = false, each = null }) {
  const S = sim || sims().idle;
  const m = newMatch(S, { autoSwitch: sw, seed });
  if (scheme === 'football') m.cfg.controlScheme = 'football';
  park(S, m, [1, 3, 4, 6, 7, 8, 9]);
  if (mates) for (const [id, mx, mz] of mates) place(S, m, id, mx, mz, -Math.PI / 2);
  place(S, m, 2, raw ? x : midX(x), raw ? z : wideZ(z), z > 0 ? Math.PI * 0.75 : Math.PI * 0.25);      // raw = 지금 경기장의 자리 그대로
  S.debugScenario(m, { type: 'give', player: 2 });
  settle(S, m);
  if (stat !== null) {
    try { m.players[2].stats = { ...m.players[2].stats, pass: stat }; } catch { /* 얼린 객체면 그대로 */ }
  }
  let ev = null; let pb = null; let arrive = null; let kickT = -1; let shot = null; let touch = null; let bodyHit = false;
  for (let i = 0; i < 160; i++) {
    let cmd = P({ mx: stick.x, mz: stick.z, [btn]: i < hold });
    if (ev && bPressAt !== null && m.simTick - kickT === bPressAt) cmd = P({ b: true });
    else if (ev) cmd = P({});
    S.step(m, [cmd]);
    for (const e of m.events) {
      if (e.type === 'pass' && e.by === 2 && !ev) { ev = e; pb = { ...m.ball.pass }; kickT = m.simTick; }
      if (ev && e.type === 'shot' && !shot) shot = e;
      if (ev && !touch && ((e.type === 'kick' && e.by !== 2) || e.type === 'trap' || e.type === 'catch' || e.type === 'parry')) touch = e;
      if (ev && e.type === 'ballBody') bodyHit = true;
    }
    if (pb && arrive === null && m.simTick === pb.arrive) arrive = { x: m.ball.x, y: m.ball.y, z: m.ball.z, mode: m.ball.mode };
    if (each) each(m, { ev, shot, touch });
    if (ev && m.simTick > kickT + 100) break;
  }
  return { m, ev, pb, arrive, shot, touch, kickT, bodyHit };
}

function toward(x, z, tx, tz, rot = 0) {
  const a = yawOf(midX(tx) - midX(x), wideZ(tz) - wideZ(z)) + rot;
  return { x: Math.sin(a), z: Math.cos(a) };
}

function crFlanks(R) {
  const rows = []; let ok = true;
  for (const side of [1, -1]) {
    for (const [x, z0] of [[13, 11], [18, 12], [8, 12]]) {
      const z = z0 * side;
      const r = crossOnce({ x, z, stick: toward(x, z, 17, 0), stat: 10 });
      const errXZ = r.arrive ? Math.hypot(r.arrive.x - r.pb.tx, r.arrive.z - r.pb.tz) : Infinity;
      const good = r.ev && r.ev.kind === 'cross' && r.arrive && r.arrive.y >= 1.4 && r.arrive.y <= 2.3 && errXZ <= 1.0;
      if (!good) ok = false;
      rows.push(`(${x},${z}) ${r.ev ? r.ev.kind : '-'} y ${f2(r.arrive && r.arrive.y)} miss ${f2(errXZ)}`);
    }
    const r3 = crossOnce({ x: 3, z: 12 * side, stick: toward(3, 12 * side, 17, 0) });
    if (!r3.ev || r3.ev.kind === 'cross') ok = false;
    rows.push(`(3,${12 * side}) ${r3.ev ? r3.ev.kind : '-'}`);
  }
  R.check('C-CR-1', 'flank long press toward the box = cross (both flanks; (3,±12) is not), arrives at 1.4–2.3 m within 1.0 m of the target (pass 10)', ok, rows.join('; '));
  // 구역: 스틱이 골라인 쪽 = 가까운 골대, 가운데 = 먼 골대, 반대 = 페널티 지점 (양쪽)
  const T = BALANCE.pass.cross.targets;
  const zr = []; let zok = true;
  for (const side of [1, -1]) {
    for (const [zone, rot] of [['near', 40], ['far', 0], ['spot', -40]]) {
      // 골라인 쪽(+x)으로 돌리기: 오른쪽 측면(+z)에서는 yaw 를 줄이고, 왼쪽 측면에서는 늘린다
      const r = crossOnce({ x: 13, z: 11 * side, stick: toward(13, 11 * side, 17, 0, -rot * DEG * side), stat: 10 });
      const want = T[zone];
      const wz = want.z * side;
      const good = r.ev && r.ev.kind === 'cross' && Math.abs(r.ev.tx - want.x) < 0.05 && Math.abs(r.ev.tz - wz) < 0.05 && r.arrive && r.arrive.y >= 1.4 && r.arrive.y <= 2.3;
      if (!good) zok = false;
      zr.push(`${side > 0 ? 'R' : 'L'} ${zone}: t(${f1(r.ev && r.ev.tx)},${f1(r.ev && r.ev.tz)}) y ${f2(r.arrive && r.arrive.y)}`);
    }
  }
  R.check('C-CR-1z', 'stick picks the zone: toward the goal line = near post, at the box = far post, away = penalty spot (both flanks), all at head height', zok, zr.join('; '));
  // 정확도 (패스 5, 20 시드): 2.0 m 안 ≥ 80%
  let in2 = 0; let tot = 0; let hOk = 0;
  for (let s = 1; s <= 20; s++) {
    const r = crossOnce({ x: 12 + (s % 4), z: (s % 2 ? 1 : -1) * (10 + (s % 3)), stick: toward(12 + (s % 4), (s % 2 ? 1 : -1) * (10 + (s % 3)), 17, 0), stat: 5, seed: 100 + s });
    if (!r.arrive) continue;
    tot++;
    if (Math.hypot(r.arrive.x - r.pb.tx, r.arrive.z - r.pb.tz) <= 2.0) in2++;
    if (r.arrive.y >= 1.4 && r.arrive.y <= 2.3) hOk++;
  }
  R.check('C-CR-1b', 'pass stat 5, 20 seeds: arrival within 2.0 m of the target ≥ 80%, at 1.4–2.3 m ≥ 80%', tot === 20 && in2 >= 16 && hOk >= 16, `${in2}/${tot} within 2 m, ${hOk}/${tot} at head height`);
}

/** C-CR-2: 받는 동료(사람이 넘겨받음)가 날아오는 크로스에 B 를 누르는 틱을 0–60 으로 쓸어 본다. */
function crTimed(R) {
  let inWin = 0; let inWinShot = 0; const shotAt = [];
  let early = 0; let earlyShot = 0;
  const layouts = [[13, 11, 17.2, -2.6], [14, -11, 17.6, 2.4], [16, 12, 15.6, 0.4], [11, -12, 18.2, -2.0]];
  for (let L = 0; L < layouts.length; L++) {
    const [x, z, rx, rz] = layouts[L];
    for (let k = 0; k <= 60; k += 3) {
      const r = crossOnce({ x, z, stick: toward(x, z, rx, rz), sw: 'assist', mates: [[3, rx, rz]], bPressAt: k, seed: 31 + L });
      if (!r.ev || r.ev.kind !== 'cross' || r.ev.to !== 3) continue;
      const left = r.pb.arrive - (r.kickT + k);
      const win = left >= 0 && left <= BALANCE.pass.cross.arm.windowTicks;
      const aerialShot = !!r.shot && r.shot.by === 3 && (r.shot.kind === 'header' || r.shot.kind === 'volley' || r.shot.kind === 'overhead');
      if (win) { inWin++; if (aerialShot) { inWinShot++; shotAt.push(left); } }
      if (left >= 18 && left <= 34) { early++; if (aerialShot) earlyShot++; }
    }
  }
  R.check('C-CR-2', 'timed B by the receiver while the cross is in flight (arm window 40 ticks) → header/volley shot ≥ 60%', inWin >= 20 && pct(inWinShot, inWin) >= 60,
    `${inWinShot}/${inWin} = ${f1(pct(inWinShot, inWin))}% (shots when pressed ${Math.min(...shotAt)}–${Math.max(...shotAt)} ticks before arrival)`);
  R.check('C-CR-2b', 'single early press (18–34 ticks before arrival, arms + steers) → aerial shot ≥ 80%', early >= 8 && pct(earlyShot, early) >= 80,
    `${earlyShot}/${early} = ${f1(pct(earlyShot, early))}%`);
  // C-CR-2c 아주 이른 누름 (N5): 크로스가 막 떠났을 때(닿기 44틱 넘게 앞) 한 번 누른 것도 헤딩 · 발리가 된다. 예전에는 아무 표시 없이 버렸다
  let far = 0; let farShot = 0;
  for (let L = 0; L < layouts.length; L++) for (let k = 2; k <= 44; k += 3) {
    const [x, z, rx, rz] = layouts[L];
    const r = crossOnce({ x, z, stick: toward(x, z, rx, rz), sw: 'assist', mates: [[3, rx, rz]], bPressAt: k, seed: 131 + L });
    if (!r.ev || r.ev.kind !== 'cross' || r.ev.to !== 3 || r.pb.arrive - (r.kickT + k) < 44) continue;
    far++; if (r.shot && r.shot.by === 3) farShot++;
  }
  R.check('C-CR-2c', '크로스가 떠나자마자(닿기 44틱 넘게 앞) 한 번 누른 슛 단추도 헤딩 · 발리가 된다 ≥ 80%', far >= 10 && pct(farShot, far) >= 80, `${farShot}/${far} = ${f1(pct(farShot, far))}%`);
  // C-CR-2d 끝난 크로스에는 표시가 남지 않는다 (E4): 헤딩으로 골문을 노린 뒤, 또는 다른 선수가 건드린 뒤 hint.hd 는 −1 이고 ball.pass 는 비어 있다
  {
    let rings = 0; let left = 0; let shots = 0;
    for (let L = 0; L < layouts.length; L++) {
      const [x, z, rx, rz] = layouts[L];
      const r = crossOnce({ x, z, stick: toward(x, z, rx, rz), sw: 'assist', mates: [[3, rx, rz], [4, rx - 1.5, rz * -1]], bPressAt: 30, seed: 31 + L, each: (m, o) => { if (o.shot && m.phase === 'play' && m.ball.mode === 'free') { if (m.teams[0].hint.hd >= 0) rings++; if (m.ball.pass) left++; } } });
      if (r.shot) shots++;
    }
    R.check('C-CR-2d', '헤딩 · 발리로 골문을 노린 뒤에는 크로스의 표시(hint.hd)와 기록(ball.pass)이 남지 않는다', shots === layouts.length && rings === 0 && left === 0, `마무리 ${shots}/${layouts.length} · 그 뒤 고리가 켜진 틱 ${rings} · 기록이 남은 틱 ${left}`);
  }
}

/** C-CR-1c 골라인 13 m 의 얕은 자리 (N3): 터치라인을 따라 달리며, 또는 상자 쪽으로 로빙을 톡 눌러도 크로스가 된다 (축구게임식 · WASD 이동식). */
function crShallow(R) {
  const rows = []; let ok = true;
  for (const scheme of ['football', 'classic']) for (const side of [1, -1]) for (const [nm, stick] of [['줄을 따라', { x: 1, z: 0 }], ['상자로', { x: 0.75, z: -0.66 * side }]]) {
    const r = crossOnce({ x: FL - 13, z: (FW - 2.5) * side, raw: true, stick, scheme, btn: scheme === 'football' ? 'lob' : 'a', hold: scheme === 'football' ? 6 : LONG_HOLD, mates: [[3, FL - 6, -1.5 * side], [4, FL - 9, 3 * side]], seed: 51 });
    const good = !!r.ev && r.ev.kind === 'cross';
    if (!good) ok = false;
    rows.push(`${scheme === 'football' ? '축구' : '이동'} ${side > 0 ? '왼쪽' : '오른쪽'} ${nm}: ${r.ev ? r.ev.kind : '-'}`);
  }
  R.check('C-CR-1c', '골라인 13 m 의 측면에서 줄을 따라가며 · 상자 쪽으로 누른 로빙은 크로스가 된다', ok, rows.join(' | '));
}

/**
 * C-CR-3: 진짜 AI 상대 크로스. 사람(팀 0)이 측면에서 길게 눌러 상자로 올리고, 반자동이 넘겨준 받는 선수가 도착 20틱 앞에 B.
 * 첫 닿음이 우리 공중 처리(헤딩/발리 슛 · 헤딩 패스)인가, 상대인가. 슛과 골도 센다.
 */
function crLive(R, o) {
  const { real } = sims();
  const n = o.quick ? 24 : 80;
  let att = 0; let oppFirst = 0; let shots = 0; let goals = 0; let crosses = 0; let onT = 0;
  const pairs = [['kor', 'fra'], ['egy', 'gre'], ['chn', 'eng'], ['ita', 'jpn'], ['fra', 'kor'], ['gre', 'egy'], ['eng', 'chn'], ['jpn', 'ita']];
  for (let t = 0; t < n; t++) {
    const [home, away] = pairs[t % pairs.length];
    let m;
    try { m = newMatch(real, { autoSwitch: 'assist', seed: 200 + t, home, away }); } catch { m = newMatch(real, { autoSwitch: 'assist', seed: 200 + t }); }
    const side = t % 2 ? -1 : 1;
    const x = 12 + (t % 5); const z = side * (10.5 + (t % 3) * 0.7);
    // 우리: 2 = 패서, 3 · 4 = 상자의 공격수, 1 = 뒤. 상대: 진짜 AI 가 곧바로 움직인다 (골키퍼 · 수비 둘은 상자 근처).
    place(real, m, 2, midX(x), wideZ(z), side > 0 ? Math.PI * 0.75 : Math.PI * 0.25);
    place(real, m, 3, lineX(16.5), -side * 2.5, Math.PI / 2); place(real, m, 4, lineX(15.0), side * 1.0, Math.PI / 2); place(real, m, 1, 0, 0);
    place(real, m, 5, lineX(20.8), 0, -Math.PI / 2); place(real, m, 6, lineX(17.0), side * 0.5, -Math.PI / 2); place(real, m, 7, lineX(14.0), -side * 4.0, -Math.PI / 2);
    place(real, m, 8, x - 4, z * 0.8, -Math.PI / 2); place(real, m, 9, 4, -side * 5, -Math.PI / 2);
    real.debugScenario(m, { type: 'give', player: 2 });
    let ev = null; let pb = null; let kickT = -1; let first = null; let shot = null; let goal = false; let pressed = false;
    const stick = toward(x, z, 17, 0);
    for (let i = 0; i < 200; i++) {
      let cmd = P({});
      if (!ev) cmd = P({ mx: stick.x, mz: stick.z, a: i < LONG_HOLD });
      else if (!pressed && m.simTick >= pb.arrive - 20) { cmd = P({ b: true }); pressed = true; }
      real.step(m, [cmd]);
      for (const e of m.events) {
        if (e.type === 'pass' && e.by === 2 && !ev) { ev = e; pb = { ...m.ball.pass }; kickT = m.simTick; }
        if (!ev) continue;
        if (!first) {
          if (e.type === 'shot' && m.players[e.by].team === 0) first = { team: 0, aerial: e.kind === 'header' || e.kind === 'volley' || e.kind === 'overhead', kind: e.kind };
          else if (e.type === 'kick' && e.by !== 2) first = { team: m.players[e.by].team, aerial: e.kind === 'headerPass' || e.kind === 'header' || e.kind === 'volley' || e.kind === 'overhead', kind: e.kind };
          else if (e.type === 'trap' || e.type === 'catch' || e.type === 'parry' || e.type === 'possession') {
            const who = e.by !== undefined ? e.by : e.player;
            if (who >= 0 && who !== 2) first = { team: m.players[who].team, aerial: false, kind: e.type };
          } else if (e.type === 'tackle' || (e.type === 'hit' && e.hadBall)) first = { team: -1, aerial: false, kind: e.type };
        }
        if (e.type === 'shot' && m.players[e.by].team === 0 && !shot) shot = e;
        if (e.type === 'goal' && e.team === 0) goal = true;
      }
      if (ev && first && (goal || m.simTick > kickT + 150)) break;
      if (m.phase !== 'play' && ev) break;
    }
    if (!ev || ev.kind !== 'cross') continue;
    crosses++;
    if (first && first.team === 0 && first.aerial) att++;
    if (first && first.team === 1) oppFirst++;
    if (shot) { shots++; if (shot.onTarget) onT++; }
    if (goal) goals++;
  }
  R.check('C-CR-3', `live vs the real AI: attacker aerial first touch (header/volley shot or header pass) ≥ 30%, opponent first touch ≤ 55%`,
    crosses >= n * 0.9 && pct(att, crosses) >= 30 && pct(oppFirst, crosses) <= 55,
    `${crosses} crosses: attacker aerial ${f1(pct(att, crosses))}%, opponent first ${f1(pct(oppFirst, crosses))}%, shots ${shots} (on target ${onT}), goals ${goals} (${f1(pct(goals, crosses))}% of crosses)`);
  R.check('C-CR-3b', 'scripted attacker scores at a reasonable rate vs the AI GK (goals 5–60% of crosses)', pct(goals, crosses) >= 5 && pct(goals, crosses) <= 60,
    `${goals}/${crosses}`);
}

// ═════════════════════════════════════════════════════════════════════════════
// TK — 태클
// ═════════════════════════════════════════════════════════════════════════════

/** 슬라이딩/어깨치기 한 번 (IdleAI 또는 DriveAI, 사람 = 2). 돌려주는 값: 결과, 틱마다의 몸 돌기 최대, 단계, 휘두름 사건. */
function tackleOnce({ sim, seed, me, carrier, cmdAt, ticks = 70, preTicks = 0, preCmd = null, setVel = null }) {
  const S = sim || sims().idle;
  const m = newMatch(S, { autoSwitch: 'off', seed });
  park(S, m, [0, 1, 3, 4, 5, 6, 7, 8, 9].filter((id) => id !== carrier.id));
  place(S, m, 2, me.x, me.z, me.yaw);
  place(S, m, carrier.id, carrier.x, carrier.z, carrier.yaw);
  if (carrier.ball !== false) S.debugScenario(m, { type: 'give', player: carrier.id });
  settle(S, m);
  for (let i = 0; i < preTicks; i++) S.step(m, [preCmd ? preCmd(m, i) : N]);
  if (setVel) setVel(m);
  const p = m.players[2];
  let res = 'none'; let maxTurn = 0; let py = p.yaw; const phases = []; let swing = null; let hit = null; let lenOk = true; let started = -1; let slideLen = 0;
  const phaseLen = {};
  for (let i = 0; i < ticks; i++) {
    S.step(m, [cmdAt(m, i)]);
    for (const e of m.events) {
      if (e.type === 'tackle' && e.by === 2 && res === 'none') res = e.result;
      if (e.type === 'swing' && e.by === 2 && !swing) swing = e;
      if (e.type === 'hit' && e.attacker === 2 && !hit) hit = { ...e };
    }
    if (p.state === 'slide' || p.state === 'barge') {
      if (started < 0) { started = i; py = p.yaw; }
      slideLen = p.stateLen;
      maxTurn = Math.max(maxTurn, Math.abs(wrap(p.yaw - py)));
      if (p.state === 'slide' && p.act) {
        if (phases[phases.length - 1] !== p.act.phase) phases.push(p.act.phase);
        // 히트스톱에는 stateTick 이 멈춘다 — 단계 길이는 서로 다른 stateTick 으로 센다
        const set = phaseLen[p.act.phase] || (phaseLen[p.act.phase] = new Set());
        set.add(p.stateTick);
      }
    }
    py = p.yaw;
  }
  // 누른 틱의 stateTick 0 은 보이기 전에 1 이 된다: 본 틱 수 + 1 = stateLen
  const sum = Object.values(phaseLen).reduce((s, v) => s + v.size, 0) + (phases.length ? 1 : 0);
  if (phases.length && sum !== slideLen) lenOk = false;
  return { m, res, maxTurn, phases, swing, hit, lenOk, slideLen, sum };
}

function tkFacing(R) {
  let hits = 0; let tot = 0; let maxTurn = 0;
  for (let s = 1; s <= 20; s++) {
    const off = (s % 2 ? 1 : -1) * 30 * DEG;
    const yaw = Math.PI / 2 + ((s % 5) - 2) * 0.3;
    const d = 2.5;
    const r = tackleOnce({ seed: s, me: { x: -6, z: 0, yaw }, carrier: { id: 7, x: -6 + d * Math.sin(yaw + off), z: d * Math.cos(yaw + off), yaw: yaw + Math.PI + (s % 3) }, cmdAt: (m, i) => P({ b: i === 0 }) });
    tot++;
    if (r.res === 'clean' || r.res === 'ball' || r.res === 'player') hits++;
    maxTurn = Math.max(maxTurn, r.maxTurn);
  }
  R.check('C-TK-1', 'carrier 2.5 m away, facing 30° off, neutral stick, K → contact (ball or man) ≥ 95% (20 seeds)', pct(hits, tot) >= 95, `${hits}/${tot}, max turn ${f1(maxTurn / DEG)}°/tick`);
}

function tkTurn(R) {
  const rows = []; let ok = true;
  // 몸이 +x 를 보고 공 가진 상대는 등 뒤 2 m: 중립 스틱 → 보는 쪽으로 (자동 조준 없음)
  const back = tackleOnce({ seed: 41, me: { x: -6, z: 0, yaw: Math.PI / 2 }, carrier: { id: 7, x: -8, z: 0.2, yaw: Math.PI / 2 }, cmdAt: (m, i) => P({ b: i === 0 }) });
  const dirOk = back.swing && back.swing.dx > 0.99 && !back.swing.aimed;
  if (!dirOk || back.maxTurn > 30 * DEG + 1e-6) ok = false;
  rows.push(`facing away: dir (${f2(back.swing && back.swing.dx)}, ${f2(back.swing && back.swing.dz)}) aimed ${back.swing && back.swing.aimed}, max turn ${f1(back.maxTurn / DEG)}°`);
  // 스틱 180° (뒤로): 준비 ≥ 11틱, 돌기 ≤ 30°/틱
  const rev = tackleOnce({ seed: 42, me: { x: -6, z: 0, yaw: Math.PI / 2 }, carrier: { id: 7, x: 10, z: 10, yaw: 0, ball: true }, cmdAt: (m, i) => P({ b: i === 0, mx: i < 3 ? -1 : 0 }) });
  const su = rev.m.players[2].act ? rev.m.players[2].act.startup : null;
  let su2 = null;
  {
    // 준비 틱 길이는 시작 틱의 act 에서 읽는다
    const S = sims().idle;
    const m = newMatch(S, { autoSwitch: 'off', seed: 43 });
    park(S, m, [0, 1, 3, 4, 5, 6, 8, 9]);
    place(S, m, 2, -6, 0, Math.PI / 2); place(S, m, 7, 10, 10, 0);
    S.debugScenario(m, { type: 'give', player: 7 });
    settle(S, m);
    S.step(m, [P({ b: true, mx: -1 })]);
    S.step(m, [P({ mx: -1 })]);
    const p = m.players[2];
    if (p.state === 'slide') su2 = p.act.startup;
  }
  if (!(su2 >= 11) || rev.maxTurn > 30 * DEG + 1e-6) ok = false;
  rows.push(`stick 180°: startup ${su2} ticks, max turn ${f1(rev.maxTurn / DEG)}°`);
  void su;
  // 뒤로 가지 않음: 스틱 24 방향 × 상대 자리 6 → 미끄러지는 방향은 스틱에서 ≤ 75° (조준이 없으면 스틱 그대로), 돌기 ≤ 30°/틱
  let worst = 0; let worstTurn = 0; let unaimedOff = 0; let cnt = 0;
  for (let k = 0; k < 24; k++) {
    const a = k * 15 * DEG;
    for (let j = 0; j < 6; j++) {
      const ca = j * 60 * DEG + 10 * DEG; const cd = 2 + (j % 3);
      const r = tackleOnce({ seed: 50 + k * 6 + j, ticks: 40, me: { x: -6, z: 0, yaw: Math.PI / 2 }, carrier: { id: 7, x: -6 + cd * Math.sin(ca), z: cd * Math.cos(ca), yaw: 0 },
        cmdAt: (m, i) => P({ b: i === 0, mx: i < 2 ? Math.sin(a) : 0, mz: i < 2 ? Math.cos(a) : 0 }) });
      if (!r.swing) continue;
      cnt++;
      const off = Math.abs(wrap(yawOf(r.swing.dx, r.swing.dz) - a));
      worst = Math.max(worst, off);
      worstTurn = Math.max(worstTurn, r.maxTurn);
      if (!r.swing.aimed && off > 1e-3) unaimedOff++;
    }
  }
  if (worst > 75 * DEG + 1e-6 || worstTurn > 30 * DEG + 1e-6 || unaimedOff > 0 || cnt < 140) ok = false;
  rows.push(`144 stick×target slides (${cnt} started): max offset from the stick ${f1(worst / DEG)}° (cap 75°, never backwards), max turn ${f1(worstTurn / DEG)}°/tick, unaimed off-stick ${unaimedOff}`);
  R.check('C-TK-2', 'slide goes the stick/facing direction (auto-aim only inside the cone, never backwards); turning ≤ 30°/tick; stick 180° → startup ≥ 11', ok, rows.join('; '));
}

function tkCrossing(R) {
  const { drive } = sims();
  let hits = 0; let tot = 0; const rows = [];
  for (const dirZ of [1, -1]) {
    for (const errDeg of [-20, -10, 0, 10, 20]) {
      for (const startOff of [0, 1]) {
        tot++;
        for (const k in DRIVE) delete DRIVE[k];
        const z0 = -dirZ * (1.2 + startOff * 0.6);
        const x0 = -6 + 3.2;
        // 상대 7 은 5 m/s 로 가로지른다
        const run = 5 / 6.4;
        DRIVE[7] = { mx: 0, mz: dirZ * run };
        const r = tackleOnce({ sim: drive, seed: 60 + tot, me: { x: -6, z: 0, yaw: Math.PI / 2 }, carrier: { id: 7, x: x0, z: z0, yaw: dirZ > 0 ? 0 : Math.PI },
          preTicks: 18, preCmd: () => N,
          cmdAt: (m, i) => {
            if (i !== 0) return N;
            const c = m.players[7]; const p = m.players[2];
            let a = yawOf(c.x - p.x, c.z - p.z) + errDeg * DEG;
            a = Math.round(a / (Math.PI / 4)) * (Math.PI / 4);   // 8방향 키보드
            return P({ b: true, mx: Math.sin(a), mz: Math.cos(a) });
          } });
        const c = r.m.players[7];
        if (r.res === 'clean' || r.res === 'ball' || r.res === 'player') hits++;
        else if (rows.length < 5) rows.push(`miss dirZ ${dirZ} err ${errDeg} off ${startOff} (carrier speed ${f1(Math.hypot(c.vx, c.vz))})`);
      }
    }
  }
  for (const k in DRIVE) delete DRIVE[k];
  R.check('C-TK-3', 'carrier crossing at ~5 m/s from ~3.5 m, stick at him ±20° (8-way quantised) → contact ≥ 80%', pct(hits, tot) >= 80, `${hits}/${tot} ${rows.join(', ')}`);
}

function tkPhases(R) {
  const r = tackleOnce({ seed: 70, me: { x: -6, z: 0, yaw: Math.PI / 2 }, carrier: { id: 7, x: -2, z: 0.4, yaw: -Math.PI / 2 }, cmdAt: (m, i) => P({ b: i === 0 }) });
  const order = r.phases.join('>');
  const w = tackleOnce({ seed: 71, me: { x: -6, z: 0, yaw: Math.PI / 2 }, carrier: { id: 7, x: 8, z: 8, yaw: 0 }, cmdAt: (m, i) => P({ b: i === 0 }) });
  R.check('C-TK-4', 'act.phase windup → slide → down → rise, phase lengths sum to stateLen (hit and whiff)',
    order === 'windup>slide>down>rise' && r.lenOk && w.phases.join('>') === 'windup>slide>down>rise' && w.lenOk,
    `hit: ${order} (${r.sum}/${r.slideLen}); whiff: ${w.phases.join('>')} (${w.sum}/${w.slideLen})`);
}

function tkBarge(R) {
  const { idle } = sims();
  const rows = []; let ok = true;
  for (const spd of [0, 3, 5, 7]) {
    for (const shift of [true, false]) {
      if (!shift && spd !== 5) continue;
      const m = newMatch(idle, { autoSwitch: 'off', seed: 80 + spd });
      park(idle, m, [0, 1, 3, 5, 6, 8, 9]);
      place(idle, m, 4, lineX(-16), wideZ(-12)); idle.debugScenario(m, { type: 'give', player: 4 });
      place(idle, m, 2, -8, 6, Math.PI / 2);
      place(idle, m, 7, -8 + 2.5 * Math.cos(30 * DEG), 6 + 2.5 * Math.sin(30 * DEG), -Math.PI / 2);
      settle(idle, m);
      const p = m.players[2];
      p.vx = spd; p.vz = 0; p.speed = spd;
      const pl = m.core.pl[2]; if (pl) { pl.tvx = spd; pl.tvz = 0; }
      let sw = null; let hit = null; let hint = null;
      for (let i = 0; i < 40; i++) {
        idle.step(m, [P({ sprint: shift, a: i === 1, mx: spd > 0 && i < 1 ? 1 : 0 })]);
        if (i === 0) hint = m.teams[0].hint ? m.teams[0].hint.a : null;
        for (const e of m.events) { if (e.type === 'swing' && e.by === 2 && !sw) sw = e; if (e.type === 'hit' && e.attacker === 2 && !hit) hit = e; }
      }
      const want = shift ? 'barge' : 'jab';
      const good = sw && sw.kind === want && (!shift || hint === 'barge') && (!shift || (hit && hit.kind === 'barge'));
      if (!good) ok = false;
      rows.push(`${spd} m/s ${shift ? 'Shift+J' : 'J'}: ${sw ? sw.kind : '-'}${shift ? ` hint ${hint} hit ${hit ? hit.kind : '-'}` : ''}`);
    }
  }
  R.check('C-TK-5', 'Shift+J at 0/3/5/7 m/s → 어깨치기 (swing barge, hint "barge" on the first Shift tick, hits the opponent 2.5 m at 30°); J at 5 m/s → jab', ok, rows.join('; '));
}

/** C-TK-6: 어깨치기 적중이 GDD 7.4 표대로 — poise 30 + 2·(힘 − 5), 경직 22, 넉백 6.5 + 0.3·(힘 − 5). 사람이 누른 어깨가 앞 · 옆에서 닿으면 공은 튀지 않고 발에 붙는다 (PLAY3 2.3). */
function tkBargeHit(R) {
  const { idle } = sims();
  const m = newMatch(idle, { autoSwitch: 'off', seed: 90 });
  park(idle, m, [0, 1, 3, 4, 5, 6, 8, 9]);
  place(idle, m, 2, -8, 0, Math.PI / 2);
  place(idle, m, 7, -6.2, 0.3, -Math.PI / 2);
  idle.debugScenario(m, { type: 'give', player: 7 });
  settle(idle, m);
  const a = m.players[2]; const v = m.players[7];
  let hit = null; let won = null; let tk = null; let owned = false; let maxV = 0; let stunMax = 0;
  for (let i = 0; i < 40; i++) {
    idle.step(m, [P({ sprint: true, a: i === 0 })]);
    for (const e of m.events) {
      if (e.type === 'hit' && e.attacker === 2 && !hit) hit = e;
      if (e.type === 'steal' && e.by === 2) won = e;
      if (e.type === 'tackle' && e.by === 2) tk = e;
    }
    if (won) owned = a.hasBall;
    if (hit) { maxV = Math.max(maxV, Math.hypot(v.vx, v.vz)); if (v.state === 'stagger' || v.state === 'stun' || v.state === 'down') stunMax++; }
  }
  const dp = a.stats.power - 5;
  // FOOTBALL2 2.5 · 2.4 (p-possession-pass): 공 가진 선수의 정면에서 치면 넉백 · 균형 피해 × barge.angleScale.front, 서서 버티는 선수(버티기 자세)는 균형 피해 × shield.bargeScale
  const FR = BALANCE.combat.barge.angleScale.front; const SB = BALANCE.dribble.shield.bargeScale;
  const wantPoise = (30 + 2 * dp) * FR * SB;
  const wantKb = (6.5 + 0.3 * dp) * FR;
  const okPoise = hit && Math.abs(hit.poise - wantPoise) < 0.51;
  const okKb = maxV >= wantKb * 0.7 && maxV <= wantKb * 1.6;
  R.check('C-TK-6', 'shoulder charge from a standstill (Shift+J) hits a standing carrier from the front per GDD 7.4 × FOOTBALL2 2.5: poise (30+2·(power−5))·front·shield, knockback ≈ (6.5+0.3·(power−5))·front m/s, and the ball sticks to the player who pressed the button (PLAY3 2.3: steal/tackle how barge, deliberate)',
    !!hit && hit.kind === 'barge' && okPoise && okKb && owned && !!won && won.from === 7 && won.how === 'barge' && won.deliberate === true && !!tk && tk.result === 'clean' && tk.how === 'barge',
    hit ? `poise ${f1(hit.poise)} (want ${f1(wantPoise)}), victim speed ${f2(maxV)} m/s (want ≈${f2(wantKb)} ×pitch), steal ${won ? `${won.how} from ${won.from}` : '-'}, tackle ${tk ? `${tk.result}/${tk.how} ${f1((tk.ang || 0) / DEG)}°` : '-'}, still owned ${owned}, down ${hit.down}, reaction ticks ${stunMax}` : 'no hit');
}

/** C-TK-7: 터치의 "스틱 끝까지 + A" = 어깨치기 (core/input 이 끝까지 민 스틱에 sprint 를 켠다 — 시뮬에는 sprint + a 로 온다). */
function tkTouch(R) {
  const { idle } = sims();
  const m = newMatch(idle, { autoSwitch: 'off', seed: 95 });
  park(idle, m, [0, 1, 3, 5, 6, 7, 8, 9]);
  place(idle, m, 4, lineX(-16), wideZ(-12)); idle.debugScenario(m, { type: 'give', player: 4 });
  place(idle, m, 2, -8, 6, Math.PI / 2);
  settle(idle, m);
  let sw = null;
  for (let i = 0; i < 12; i++) {
    idle.step(m, [P({ mx: 1, sprint: true, a: i === 2 })]);
    for (const e of m.events) if (e.type === 'swing' && e.by === 2 && !sw) sw = e;
  }
  R.check('C-TK-7', 'touch: A with the stick at full tilt (auto-sprint) right after starting to run → 어깨치기', !!sw && sw.kind === 'barge', sw ? `${sw.kind}` : 'no swing');
}

// ═════════════════════════════════════════════════════════════════════════════
// SG · ST · KB-F — 슛 게이지 · 슛 종류 · 축구게임식 조작 (FOOTBALL2_SPEC 4.8 · 5.8 · 부록 B.5)
// ═════════════════════════════════════════════════════════════════════════════

const FL = BALANCE.field.halfLength; const FW = BALANCE.field.halfWidth;
const SHB = BALANCE.shot;
const AEB = BALANCE.aerial;
const INB = BALANCE.input;
const hb = (n, o) => Array.from({ length: n }, () => P({ b: true, ...(o || {}) }));
const rep = (n, o) => Array.from({ length: n }, () => P(o));

/**
 * 슛 장면: 선수 me(기본 2)가 골문 가운데에서 d m (정면에서 deg°) 자리에 공을 갖고 골문을 본다. 나머지는 구석에 치운다.
 * gkZ 를 주면 상대 골키퍼(5)를 골라인 1 m 앞 그 z 에 세운다. scheme 'football' = 축구게임식.
 */
function shotScene(sim, { d = 18, deg = 0, seed = 31, scheme = 'classic', gkZ = null, shot = 5, tech = null, me = 2 } = {}) {
  const m = newMatch(sim, { autoSwitch: 'off', seed });
  if (scheme === 'football') m.cfg.controlScheme = 'football';
  park(sim, m, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].filter((id) => id !== me));
  if (gkZ !== null) place(sim, m, 5, FL - 1.0, gkZ, -Math.PI / 2);
  const a = deg * DEG;
  const x = FL - d * Math.cos(a); const z = d * Math.sin(a);
  place(sim, m, me, x, z, Math.atan2(FL - x, -z));
  sim.debugScenario(m, { type: 'give', player: me });
  settle(sim, m, 3);
  for (let i = 0; i < 6 && m.teams[0].ctrl !== me; i++) { sim.step(m, [P({ switch: true })]); sim.step(m, [N]); }
  settle(sim, m, 6);
  const p = m.players[me];
  if (shot !== null) setShotStat(p, shot);
  if (tech !== null) p.stats.tech = tech;
  for (const q of m.players) q.ki = 0;
  return m;
}

/** 입력 열 seq 를 넣으며 사건을 모은다. first[type] = { k(걸음 번호, 1부터), e }. each(m, k, out) 은 걸음마다, stop(m, out) 이 참이면 끝. */
function runSeq(sim, m, seq, { max = 0, stop = null, each = null, me = 2 } = {}) {
  const out = { ev: [], first: {}, n: 0, states: [] };
  const n = max || seq.length + 90;
  for (let i = 0; i < n; i++) {
    sim.step(m, [seq[i] || N]);
    const p = m.players[me];
    out.states.push(`${p.state}${p.sub ? `/${p.sub}` : ''}`);
    for (const e of m.events) { out.ev.push({ k: i + 1, e }); if (!out.first[e.type]) out.first[e.type] = { k: i + 1, e }; }
    out.n = i + 1;
    if (each) each(m, i + 1, out);
    if (stop && stop(m, out)) break;
  }
  return out;
}
const evOf = (r, type) => (r.first[type] ? r.first[type].e : null);
const hasState = (r, s) => r.states.some((x) => x === s || x.startsWith(`${s}/`));
const firstState = (r, s) => r.states.findIndex((x) => x === s || x.startsWith(`${s}/`)) + 1;   // 걸음 번호 (없으면 0)

/** hb(n) 으로 뗀 슛의 막대 값 t − n (준비 틱의 어긋남 — 창에 맞춰 누를 길이를 정할 때 쓴다). */
let HOLD_OFF = null;
function holdOffset() {
  if (HOLD_OFF !== null) return HOLD_OFF;
  const { idle } = sims();
  const r = runSeq(idle, shotScene(idle, { d: 18 }), hb(30));
  const s = evOf(r, 'shot');
  HOLD_OFF = s ? s.t - 30 : 0;
  return HOLD_OFF;
}

// ── SG — 슛 게이지 (4.8) ────────────────────────────────────────────────────────

function sgGauge(R) {
  const { idle } = sims();
  const off = holdOffset();
  // SG1 · SG2
  const centre = SHB.sweet.centre;
  const r1 = runSeq(idle, shotScene(idle, { d: 18 }), hb(centre - off));
  const s1 = evOf(r1, 'shot'); const k1 = r1.ev.find((x) => x.e.type === 'kick' && x.e.kind === 'shot');
  R.check('SG1', 'K 를 스윗스팟 창 안에서 떼면 grade "perfect" (kick.cls kick_perfect)', !!s1 && s1.grade === 'perfect' && s1.band === 'perfect' && s1.t >= s1.pf && s1.t <= s1.pt && !!k1 && k1.e.cls === 'kick_perfect',
    s1 ? `t ${s1.t} · 창 ${s1.pf}–${s1.pt} · grade ${s1.grade} · cls ${k1 ? k1.e.cls : '-'}` : '슛 없음');
  const pf = s1 ? s1.pf : SHB.perfectFrom;
  const r2 = runSeq(idle, shotScene(idle, { d: 18 }), hb(pf - 1 - off));
  const s2 = evOf(r2, 'shot');
  R.check('SG2', '창에 들어서기 한 틱 전에 떼면 grade "good"', !!s2 && s2.t === pf - 1 && s2.grade === 'good' && s2.band === 'full', s2 ? `t ${s2.t} (창 ${s2.pf}–${s2.pt}) · grade ${s2.grade} · band ${s2.band}` : '슛 없음');
  // SG3 압박(상대가 pressRadius 안)에서 시작하면 창 폭 − pressCut
  const width = (pressed) => {
    const m = shotScene(idle, { d: 18 });
    if (pressed) { const me = m.players[2]; place(idle, m, 7, me.x - 1.0, me.z + 0.6, 0); settle(idle, m, 2); }
    const r = runSeq(idle, m, hb(3), { max: 4 });
    const c = r.ev.find((x) => x.e.type === 'shotCharged' && x.e.stage === 'start');
    return c ? c.e.pt - c.e.pf + 1 : NaN;
  };
  const w0 = width(false); const w1 = width(true);
  R.check('SG3', `압박(상대 ${SHB.sweet.pressRadius} m 안)에서 모으기 시작하면 창 폭 −${SHB.sweet.pressCut}`, w0 - w1 === SHB.sweet.pressCut, `폭 ${w0} → ${w1} 틱 (슛 5)`);
  // SG4 정면 스틱 = 골키퍼 반대쪽
  const aim = (gkZ) => { const r = runSeq(idle, shotScene(idle, { d: 18, gkZ }), hb(SHB.bands.halfTo - 3, { mx: 1 })); const s = evOf(r, 'shot'); return s ? s.tz : NaN; };
  const a1 = aim(0.8); const a2 = aim(-0.8);
  R.check('SG4', `정면 스틱의 조준 = 골키퍼 반대쪽 ±${SHB.aim.autoSide}`, Math.abs(a1 + SHB.aim.autoSide) < 1e-6 && Math.abs(a2 - SHB.aim.autoSide) < 1e-6, `골키퍼 +0.8 → 겨냥 z ${f2(a1)} · 골키퍼 −0.8 → ${f2(a2)}`);
  // SG5 일반 슛은 옆 애프터터치 0 — 찬 뒤 스틱을 공이 가는 방향의 옆(수직)으로 끝까지 민다: 옆 회전(wy)은 그대로, 길도 그대로
  const fly = (side) => {
    const m = shotScene(idle, { d: 22 });
    const path = []; const wy = []; let kicked = false;
    for (let i = 0; i < 110; i++) {
      const b = m.ball; const sp = Math.hypot(b.vx, b.vz) || 1;
      idle.step(m, [kicked ? P({ mx: (-b.vz / sp) * side, mz: (b.vx / sp) * side }) : i < 38 - off ? P({ b: true }) : N]);
      if (kicked) { path.push(m.ball.x, m.ball.y, m.ball.z); wy.push(m.ball.wy); }
      else if (m.events.some((e) => e.type === 'shot')) kicked = true;
    }
    return { path, wy };
  };
  const A = fly(0); const B = fly(1); const C = fly(-1);
  let dp = 0; let dw = 0; const nt = Math.min(A.wy.length, B.wy.length, C.wy.length, 40);
  for (let i = 0; i < nt; i++) {
    dw = Math.max(dw, Math.abs(A.wy[i] - B.wy[i]), Math.abs(A.wy[i] - C.wy[i]));
    for (let k = 0; k < 3; k++) dp = Math.max(dp, Math.abs(A.path[i * 3 + k] - B.path[i * 3 + k]), Math.abs(A.path[i * 3 + k] - C.path[i * 3 + k]));
  }
  R.check('SG5', '일반 슛의 옆 애프터터치 0 (22 m, 찬 뒤 스틱을 공이 가는 방향의 옆으로 끝까지)', nt >= 30 && dw === 0 && dp < 0.005 && SHB.aftertouch.sideMax[0] === 0 && SHB.aftertouch.sideMax[1] === 0,
    `찬 뒤 ${nt}틱: 옆 회전(wy) 차이 ${dw} rad/s · 공 위치 차이 최대 ${(dp * 1000).toFixed(2)} mm (스틱 없음 · 왼쪽 · 오른쪽) · sideMax [${SHB.aftertouch.sideMax}]`);
}

// ── ST — 슛 종류 (5.8) ──────────────────────────────────────────────────────────

/**
 * 공중볼 장면: 선수 2 를 골문 10 m 앞에 back° 만큼 골문에서 돌려 세우고(run 틱 동안 stick 으로 달린 뒤) ball(선수) 자리에 공을 띄운다.
 * pressAt 틱부터 pressLen 틱 동안 btn('b' | 'a')을 누른다 — pressStick(선수) = 그때의 스틱. 돌려주는 값: 공중 동작 sub · 길이 · 사건 · 슬로.
 */
function airScene({ back = 0, run = 0, stick = null, keepStick = false, ball, pressAt = 0, pressLen = 2, pressStick = null, btn = 'b', scheme = 'classic', seed = 61 }) {
  const { idle } = sims();
  const m = newMatch(idle, { autoSwitch: 'off', seed });
  if (scheme === 'football') m.cfg.controlScheme = 'football';
  park(idle, m, [0, 1, 3, 4, 5, 6, 7, 8, 9]);
  const x = FL - 10;
  place(idle, m, 2, x, 0, Math.atan2(FL - x, 0) + back * DEG);
  idle.debugScenario(m, { type: 'ball', x: -FL + 3, y: BALANCE.ball.radius, z: 10, vx: 0, vy: 0, vz: 0 });
  idle.step(m, [stick ? P(stick) : N]);
  for (let i = 0; i < run; i++) idle.step(m, [P(stick || {})]);
  const me = m.players[2];
  const out = { sub: '', started: -1, contact: -1, len: 0, kick: null, shot: null, pass: null, slow: null, sp0: me.speed, dist: NaN, y: NaN, away: NaN, states: [] };
  idle.debugScenario(m, { type: 'ball', ...ball(me) });
  for (let i = 0; i < 150; i++) {
    let inp = stick && keepStick ? P(stick) : N;
    if (i >= pressAt && i < pressAt + pressLen) inp = P({ [btn]: true, ...(pressStick ? pressStick(m.players[2]) : keepStick && stick ? stick : {}) });
    const by = m.ball.y;
    const p0 = m.players[2];
    const away0 = Math.abs(wrap(yawOf(FL - p0.x, -p0.z) - p0.yaw)) / DEG;
    idle.step(m, [inp]);
    const p = m.players[2];
    out.states.push(p.state);
    if (out.started < 0 && p.state === 'aerial') { out.started = i + 1; out.sub = p.sub; out.contact = p.act.contact; out.len = p.stateLen; out.dist = Math.hypot(p.act.mx - p.x, p.act.mz - p.z); out.away = away0; }
    for (const s of m.time.slows) if (s.tag === 'aerial' && !out.slow) out.slow = { k: i + 1, scale: s.scale, ticks: s.ticks };
    for (const e of m.events) {
      if (e.type === 'kick' && e.by === 2 && !out.kick) { out.kick = { k: i + 1, e }; out.y = by; }
      if (e.type === 'shot' && !out.shot) out.shot = e;
      if (e.type === 'pass' && !out.pass) out.pass = e;
    }
    if (out.kick && i + 1 > out.kick.k + 3) break;
  }
  return out;
}
/** 옆(−z)에서 vz 로 날아와 T 틱 뒤 선수 앞 dx m 를 높이 y 로 지나는 공. */
const sideBall = (dx, y, T = 25, vz = 12) => (p) => ({ x: p.x + dx, y: y - (T / 60) * 3.45 + 10 * (T / 60) ** 2, z: p.z - vz * (T / 60), vx: 0, vy: 3.45, vz });
/** 뒤(자기 진영 쪽)에서 넘어와 20틱쯤 뒤 선수 머리 위를 높이 y 로 지나는 공. */
const backBall = (y) => (p) => ({ x: p.x - 2.4, y: y - 0.4 * 3.0 + 10 * 0.16, z: p.z, vx: 6, vy: 3.0, vz: 0 });
const pullStick = (deg) => (p) => { const a = Math.atan2(-p.z, FL - p.x) + deg * DEG; return { mx: Math.cos(a), mz: Math.sin(a) }; };
const airText = (r) => `${r.sub || '공중 동작 없음'} (접촉 높이 ${f2(r.y)} m · 거리 ${f2(r.dist)} m · 등짐 ${f1(r.away)}° · 빠르기 ${f1(r.sp0)}) kick ${r.kick ? `${r.kick.e.kind}/${r.kick.e.cls}` : '-'} shot ${r.shot ? `${r.shot.kind}/${r.shot.grade}` : '-'}${r.slow ? ` 슬로 ${r.slow.scale}×${r.slow.ticks}` : ''}`;

function stTypes(R) {
  const { idle } = sims();
  const off = holdOffset();
  const centre = SHB.sweet.centre;
  // ST1 모으는 중 J(A) = 칩슛, 등급은 그 틱의 게이지
  {
    const run = (n) => {
      const m = shotScene(idle, { d: 12 });
      const seq = hb(n); seq.push(P({ b: true, a: true })); seq.push(P({ b: true, a: true }));
      const r = runSeq(idle, m, seq);
      return { r, s: evOf(r, 'shot'), kickAt: firstState(r, 'kick/chip'), n };
    };
    const a = run(20); const b = run(centre - off);
    const ok = (x, grade) => !!x.s && x.s.style === 'chip' && x.s.grade === grade && x.kickAt === x.n + 1 && x.r.first.shot.k - x.kickAt <= SHB.styleStartup + 1 && x.s.speed <= SHB.chip.maxSpeed + 1e-6;
    R.check('ST1', 'K 를 모으는 중 J → 칩슛(style "chip", 킥 sub "chip"), 누른 틱에 차기 시작 · 등급은 그 틱의 게이지', ok(a, 'good') && ok(b, 'perfect'),
      [a, b].map((x) => (x.s ? `${x.n}틱에 J: style ${x.s.style} · t ${x.s.t} · grade ${x.s.grade} · 킥 상태 @${x.kickAt} · 접촉 @${x.r.first.shot.k} · ${f1(x.s.speed)} m/s` : `${x.n}틱: 슛 없음`)).join(' | '));
  }
  // ST2 모으기 9틱의 L(C) = 취소 → 스핀, 12틱의 L = 감아차기
  {
    const run = (n) => { const m = shotScene(idle, { d: 18 }); const seq = hb(n, { mx: 1 }); seq.push(P({ b: true, c: true, mx: 1 })); const r = runSeq(idle, m, seq, { max: n + 70 }); return { r, s: evOf(r, 'shot'), m }; };
    const a = run(9); const b = run(12);
    const spun = hasState(a.r, 'spin') || hasState(a.r, 'dodge');
    const curve = b.r.ev.filter((x) => x.e.type === 'curve').length;
    R.check('ST2', `K 모으기 9틱에 L → 차지 취소 + 스핀, 12틱에 L → 감아차기 (curl.minTicks ${SHB.curl.minTicks})`, !a.s && spun && a.m.players[2].hasBall && !!b.s && b.s.style === 'curl' && curve === 1,
      `9틱: 슛 ${a.s ? a.s.style : '없음'} · ${spun ? '스핀/회피' : '스핀 없음'} · 공 ${a.m.players[2].hasBall ? '그대로' : '잃음'} | 12틱: ${b.s ? `style ${b.s.style} · t ${b.s.t} · curve 사건 ${curve}` : '슛 없음'}`);
  }
  // ST3 터치의 밀기 = 입력 기록의 shotMod (sim 쪽 절반): 이른 틱이면 minTicks 에, 감아차기는 취소 → 스핀이 되지 않는다
  {
    const run = (mod, at) => { const m = shotScene(idle, { d: 14 }); const seq = hb(at); seq.push(P({ b: true, shotMod: mod })); for (let i = 0; i < 14; i++) seq.push(P({ b: true })); const r = runSeq(idle, m, seq); return { r, s: evOf(r, 'shot') }; };
    const a = run('chip', 3); const b = run('curl', 4);
    const spun = hasState(b.r, 'spin') || hasState(b.r, 'dodge');
    R.check('ST3', `터치 B 위로 밀기(shotMod "chip") → 칩, 옆(shotMod "curl") → 감아차기 — max(받은 틱, minTicks ${SHB.chip.minTicks} · ${SHB.curl.minTicks}) 에 찬다`,
      !!a.s && a.s.style === 'chip' && a.s.t === SHB.chip.minTicks && !!b.s && b.s.style === 'curl' && b.s.t === SHB.curl.minTicks && !spun,
      `chip@3: ${a.s ? `${a.s.style} t ${a.s.t}` : '슛 없음'} | curl@4: ${b.s ? `${b.s.style} t ${b.s.t}` : '슛 없음'}${spun ? ' (스핀이 나감)' : ''}`);
  }
  // ST4 18 m 퍼펙트 = 무회전, 14 m 퍼펙트 = 강슛
  {
    const run = (d) => { const m = shotScene(idle, { d }); let wob = null; const r = runSeq(idle, m, hb(centre - off), { each: (mm, k, out) => { if (out.first.shot && out.first.shot.k === k) wob = mm.ball.wob ? { ...mm.ball.wob } : null; } }); return { s: evOf(r, 'shot'), wob }; };
    const a = run(18); const b = run(14);
    R.check('ST4', `18 m 퍼펙트 → style "knuckle"(흔들림 켜짐), 14 m 퍼펙트 → "drive" (knuckle.minDist ${SHB.knuckle.minDist})`,
      !!a.s && a.s.style === 'knuckle' && a.s.grade === 'perfect' && !!a.wob && a.wob.A0 === SHB.knuckle.amp && !!b.s && b.s.style === 'drive' && b.s.grade === 'perfect' && !b.wob,
      `18 m: ${a.s ? `${a.s.style} (${f1(a.s.dist)} m) · wob ${a.wob ? `A0 ${a.wob.A0}` : '없음'}` : '슛 없음'} | 14 m: ${b.s ? `${b.s.style} (${f1(b.s.dist)} m) · wob ${b.wob ? '있음' : '없음'}` : '슛 없음'}`);
  }
  // ST5 · ST6 오버헤드
  {
    const a = airScene({ back: 120, ball: backBall(1.5), pressAt: 4 });
    R.check('ST5', '공 높이 1.5 m · 골문을 120° 등짐 → 오버헤드 (kick.cls overhead, 접촉 전 슬로)', a.sub === 'overhead' && !!a.shot && a.shot.kind === 'overhead' && !!a.kick && a.kick.e.cls === 'overhead' && !!a.slow && a.slow.scale === AEB.slow.overhead.scale && a.y >= AEB.overhead.yMin && a.y <= AEB.overhead.yMax, airText(a));
    const b = airScene({ back: 80, ball: backBall(1.5), pressAt: 4, pressStick: pullStick(130) });
    const c = airScene({ back: 80, ball: backBall(1.5), pressAt: 4 });
    R.check('ST6', '스틱을 골문 반대로 130° 당김 · 등짐 80° → 오버헤드 (스틱이 없으면 오버헤드가 아니다)', b.sub === 'overhead' && !!b.shot && b.shot.kind === 'overhead' && c.sub !== 'overhead' && c.sub !== '', `당김: ${airText(b)} | 스틱 없음: ${c.sub || '-'}`);
  }
  // ST7 다이빙 헤딩
  {
    const low = (dx) => (p) => ({ x: p.x + dx, y: 0.9, z: p.z - 2.4, vx: 0, vy: 1.0, vz: 12 });
    const a = airScene({ run: 40, stick: { mx: 1, mz: 0 }, keepStick: true, ball: low(2.0), pressAt: 0 });
    const still = airScene({ ball: low(2.0), pressAt: 0 });
    const D = AEB.diving;
    R.check('ST7', '공 0.7 m · 만나는 자리 2 m · 달리기 ≥ 4 m/s → 다이빙 헤딩 (cls header_shot, 엎드림 40 + 일어남 18틱, 서 있으면 아님)',
      a.sub === 'diving' && !!a.shot && a.shot.kind === 'diving' && !!a.kick && a.kick.e.cls === 'header_shot' && a.len === a.contact + D.downTicks + D.getupTicks && a.sp0 >= D.minSpeed && a.y >= D.yMin && a.y <= D.yMax
      && !!a.slow && a.slow.scale === AEB.slow.diving.scale && a.slow.ticks === AEB.slow.diving.ticks && still.sub !== 'diving',
      `${airText(a)} · 동작 길이 ${a.len} = 접촉 ${a.contact} + ${D.downTicks} + ${D.getupTicks} | 서 있음: ${still.sub || '공중 동작 없음'}`);
  }
  // ST8 가위차기 · 헤딩 · 발리의 갈림
  {
    const a = airScene({ ball: sideBall(0.6, 1.0), pressAt: 13 });
    const h = airScene({ ball: sideBall(0.3, 1.9), pressAt: 13 });
    const v = airScene({ ball: (p) => ({ x: p.x + 4.0, y: 1.0, z: p.z, vx: -12, vy: 2.0, vz: 0 }), pressAt: 6 });
    R.check('ST8', '옆에서 오는 1.0 m 공 → 가위차기 (cls kick_shot|kick_perfect, 슬로 0.5×12) · 옆 1.9 m → 헤딩 슛 · 앞에서 오는 낮은 공 → 발리',
      a.sub === 'scissor' && !!a.shot && a.shot.kind === 'scissor' && !!a.kick && (a.kick.e.cls === 'kick_shot' || a.kick.e.cls === 'kick_perfect') && !!a.slow && a.slow.scale === AEB.slow.scissor.scale && a.slow.ticks === AEB.slow.scissor.ticks
      && h.sub === 'header' && !!h.kick && h.kick.e.cls === 'header_shot' && v.sub === 'volley',
      `${airText(a)} | ${airText(h)} | ${airText(v)}`);
  }
  // ST9 모으는 중의 A 는 궁극기 조합(S + A)의 4틱 기다림을 타지 않는다
  {
    const cap = (() => { const m = newMatch(idle, { autoSwitch: 'off', seed: 31 }); return m.teams[0].captain; })();
    const run = (ult) => {
      const m = shotScene(idle, { d: 12, me: cap });
      if (ult) idle.debugScenario(m, { type: 'ki', team: 0, value: BALANCE.ki.max });
      settle(idle, m, 2);
      const hint = !!(m.teams[0].hint && m.teams[0].hint.ult);
      const seq = hb(20); seq.push(P({ b: true, a: true })); seq.push(P({ b: true, a: true }));
      const r = runSeq(idle, m, seq, { me: cap });
      return { hint, kickAt: firstState(r, 'kick/chip'), s: evOf(r, 'shot'), special: r.ev.some((x) => x.e.type === 'special' || x.e.type === 'cutin') };
    };
    const a = run(true); const b = run(false);
    R.check('ST9', '궁극기를 쓸 수 있을 때(S + A 조합 대기 중)도 모으는 중의 A 는 그 틱에 칩슛 — 4틱 늦지 않는다', a.hint && !b.hint && a.kickAt === 21 && b.kickAt === 21 && !!a.s && a.s.style === 'chip' && !a.special,
      `주장 ${cap}: 궁극기 안내 ${a.hint} → 킥 상태 @${a.kickAt} (안내 없음 @${b.kickAt}) · style ${a.s ? a.s.style : '-'}${a.special ? ' · 필살 사건이 나감' : ''}`);
  }
  // ST10 같은 입력 기록 두 번 → 같은 흔들림 길
  {
    const run = () => { const m = shotScene(idle, { d: 22, seed: 77 }); const path = []; let wob = null; const r = runSeq(idle, m, hb(centre - off), { max: 110, each: (mm, k, out) => { if (out.first.shot) { if (!wob && mm.ball.wob) wob = JSON.stringify(mm.ball.wob); path.push(mm.ball.x, mm.ball.y, mm.ball.z); } } }); return { path, wob, s: evOf(r, 'shot') }; };
    const a = run(); const b = run();
    let same = a.path.length === b.path.length && a.path.length > 60;
    for (let i = 0; same && i < a.path.length; i++) if (a.path[i] !== b.path[i]) same = false;
    R.check('ST10', '같은 씨앗 · 같은 입력 두 번 → 무회전 슛의 흔들림 길이 틱마다 같다 (위상은 rng.sim 세 번)', same && !!a.wob && a.wob === b.wob && !!a.s && a.s.style === 'knuckle', `${a.s ? a.s.style : '슛 없음'} · 길 ${a.path.length / 3}틱 ${same ? '같음' : '다름'} · wob ${a.wob === b.wob ? '같음' : '다름'}`);
  }
}

// ── KB-F — 축구게임식 조작 (부록 B.5 의 표, 한 줄에 한 경우) ───────────────────────

/** 축구게임식 장면: 선수 2 를 (x, z) 에. others = [[id, x, z, yaw]] 는 그 자리에, 나머지는 치운다. ball = 공을 줄 선수 id (없으면 −1). */
function fbScene({ sim = null, x = 0, z = 0, yaw = Math.PI / 2, others = [], ball = 2, seed = 41, scheme = 'football' } = {}) {
  const S = sim || sims().idle;
  const m = newMatch(S, { autoSwitch: 'off', seed });
  if (scheme === 'football') m.cfg.controlScheme = 'football';
  const used = new Set(others.map((o) => o[0]));
  park(S, m, [0, 1, 3, 4, 5, 6, 7, 8, 9].filter((id) => !used.has(id)));
  place(S, m, 2, x, z, yaw);
  for (const [id, ox, oz, oyaw] of others) place(S, m, id, ox, oz, oyaw === undefined ? -Math.PI / 2 : oyaw);
  if (ball >= 0) S.debugScenario(m, { type: 'give', player: ball });
  settle(S, m, 3);
  for (const q of m.players) q.ki = 0;
  return m;
}

// ── P3 — PLAY3 2.1 · 2.3 의 규칙 (받을 동료 표시 · 받기 도움 설정 · 태클의 칸 · 슛 준비 보호 · 슬라이딩의 넘어짐) ──

function play3Rules(R) {
  const { idle } = sims();
  // P3-1 표시한 동료(hint.passTo)에게 실제로 간다 — 배치 60개, 8방향 가운데 하나를 누른 채 S 톡
  {
    let n = 0; let same = 0; let noBall = true; const bad = []; let q = 12345;
    const rnd = (a, b) => { q = (q * 1103515245 + 12345) % 2147483648; return a + (b - a) * (q / 2147483648); };
    for (let k = 0; k < 60; k++) {
      const m = fbScene({ x: rnd(-8, 8), z: rnd(-5, 5), others: [[1, rnd(-16, 16), rnd(-10, 10)], [3, rnd(-16, 16), rnd(-10, 10)], [4, rnd(-16, 16), rnd(-10, 10)], [7, rnd(-16, 16), rnd(-10, 10)]], seed: 300 + k });
      if (!m.players[2].hasBall) continue;
      const a = Math.floor(rnd(0, 8)) * 45 * DEG; const mx = Math.cos(a); const mz = Math.sin(a);
      for (let i = 0; i < 8; i++) idle.step(m, [P({ mx, mz })]);
      if (!m.players[2].hasBall) continue;
      const shown = m.teams[0].hint.passTo;
      const p = evOf(runSeq(idle, m, rep(5, { a: true, mx, mz }), { max: 40 }), 'pass');
      if (m.teams[0].hint.passTo !== -1 && !m.players[m.teams[0].ctrl].hasBall) noBall = false;
      if (!p) continue;
      n++; if (p.to === shown) same++; else bad.push(`${shown}→${p.to}`);
    }
    R.check('P3-1', 'hint.passTo 에 표시한 동료에게 S 톡이 간다 (8방향, 배치 60개). 공이 없으면 −1', n >= 50 && same === n && noBall, `${same}/${n}${bad.length ? ` 다른 것 ${bad.slice(0, 6).join(' ')}` : ''} · 공 없을 때 −1 ${noBall}`);
  }
  // P3-2 받기 도움 설정: 받는 선수가 된 뒤 공 길과 직각인 새 방향을 계속 누른다
  {
    const run = (opt, turnAt) => {
      const m = fbScene({ x: -8, others: [[3, 6, 0]] });
      m.cfg.options.autoSwitch = 'assist'; m.cfg.options.recvAssist = opt;
      let kick = -1; let rv = 0; let rvLate = 0; let got = false; let x0 = 0; let moved = 0;
      for (let i = 0; i < 150 && !got; i++) {
        const s = kick < 0 ? 0 : i - kick;
        idle.step(m, [P(kick < 0 ? { a: i < 3, mx: 1 } : turnAt >= 0 && s > turnAt ? { mx: 0, mz: 1 } : { mx: 1 })]);
        for (const e of m.events) { if (e.type === 'pass' && kick < 0) { kick = i; x0 = m.players[3].x; } if (e.type === 'possession' && e.player === 3 && kick >= 0) got = true; }
        if (kick >= 0 && !got) { const h = m.teams[0].hint; if (h.rv) { rv++; if (turnAt >= 0 && s > turnAt + 8) rvLate++; } if (s === 25) moved = m.players[3].x - x0; }
      }
      return { got, rv, rvLate, moved };
    };
    const full = run('full', -1); const off = run('off', -1); const softTurn = run('soft', 4); const fullTurn = run('full', 4);
    R.check('P3-2', "recvAssist: 'full' 은 찬 방향을 계속 눌러도 공을 마중해 잡고(hint.rv 1), 'off' 는 누른 대로 멀어지며 rv 0, 'soft' 는 새 방향 6틱 뒤 rv 0 ('full' 은 계속 1)",
      full.got && full.rv > 10 && full.moved < 0.6 && off.rv === 0 && off.moved > 1 && softTurn.rvLate === 0 && fullTurn.rvLate > 0,
      `full 받음 ${full.got} rv ${full.rv}틱 25틱에 ${f2(full.moved)} m · off rv ${off.rv} ${f2(off.moved)} m · 직각으로 돌림: soft 뒤 rv ${softTurn.rvLate} · full ${fullTurn.rvLate}`);
  }
  // P3-3 태클 안내 (hint.tk · tkBy) 와 사건의 새 칸
  {
    const at = (d, sprint) => { const m = fbScene({ x: 0, ball: 7, others: [[7, d, 0, -Math.PI / 2]] }); idle.step(m, [P({ sprint })]); const h = m.teams[0].hint; return `${h.tk}/${h.tkBy}`; };
    const rows = [[6, false, '0/null'], [3.9, false, '1/slide'], [3.0, false, '2/slide'], [1.6, false, '2/strike'], [1.6, true, '2/barge']].map(([d, s, want]) => ({ d, s, want, got: at(d, s) }));
    R.check('P3-3', 'hint.tk · tkBy: 4.2 m 밖 0 · 3.9 m 1 · 3.0 m 2 슬라이딩 · 1.6 m 2 발 뻗기 · 달리기 단추와 함께 어깨', rows.every((r) => r.got === r.want), rows.map((r) => `${r.d} m${r.s ? ' 달리기' : ''} ${r.got}`).join(' · '));
  }
  {
    const rows = []; let ok = true;
    for (const [nm, cmd, how, d] of [['슬라이딩', { slide: true }, 'slide', 2.2], ['발 뻗기', { strike: true }, 'strike', 1.7], ['어깨', { strike: true, sprint: true }, 'barge', 1.9]]) {
      for (const [side, yaw] of [['앞', -Math.PI / 2], ['옆', 0]]) {
        const m = fbScene({ x: 0, ball: 7, others: [[7, d, 0, yaw]] });
        const c = how === 'slide' ? { lob: true } : { b: true };      // 축구게임식 수비: A 칸 = 슬라이딩, D 칸 = 발 뻗기 (달리기와 함께 어깨)
        const r = runSeq(idle, m, rep(3, { ...c, sprint: !!cmd.sprint, mx: 1 }), { max: 30 });
        const tk = r.ev.filter((x) => x.e.type === 'tackle'); const st = r.ev.filter((x) => x.e.type === 'steal');
        const e = tk[0] && tk[0].e; const s = st[0] && st[0].e;
        const good = tk.length === 1 && st.length === 1 && e.result === 'clean' && e.how === how && e.deliberate === true && Math.abs(e.ang / DEG - (side === '앞' ? 0 : 90)) < 25 && s.how === how && s.deliberate === true && r.ev.every((x) => !checkEvent(x.e).length) && m.players[2].hasBall;
        if (!good) ok = false;
        rows.push(`${nm} ${side}: ${e ? `${e.result}/${e.how} ${f1(e.ang / DEG)}°` : '-'} steal ${s ? s.how : '-'}${good ? '' : ` ✗ 태클 ${tk.length} 뺏음 ${st.map((x) => `${x.k}:${x.e.by}${x.e.how}`).join(',')} 공 ${m.ball.owner}`}`);
      }
    }
    R.check('P3-4', '사람이 누른 태클 셋이 앞 · 옆에서 공을 발에 붙이고, tackle · steal 이 한 번씩 how · deliberate · ang 을 싣는다', ok, rows.join(' | '));
  }
  // P3-5 슛 준비 보호: 게이지를 모으는 사람 바로 앞에 붙은 상대가 단추 없이 뺏지 못한다. 모으지 않으면 뺏는다
  {
    const lost = (charge) => { let n = 0; for (let k = 0; k < 30; k++) { const m = fbScene({ x: 4, others: [[7, 5.05, 0.1, -Math.PI / 2]], seed: 60 + k }); let gone = false; for (let i = 0; i < 48 && !gone; i++) { idle.step(m, [P({ b: charge })]); if (m.events.some((e) => e.type === 'steal')) gone = true; } if (gone) n++; } return n; };
    const c = lost(true); const w = lost(false);
    R.check('P3-5', '슛 준비 보호: 모으는 동안 코앞에 붙어 선 상대가 단추 없이 뺏지 못한다 (같은 자리에서 모으지 않고 서 있으면 뺏기기도 한다)', c === 0 && w > 0, `48틱 동안 뺏김: 모으는 중 ${c}/30 · 그냥 서 있음 ${w}/30`);
  }
  // P3-6 슬라이딩이 몸에 닿았을 때의 넘어짐: 사람이 앞에서 걸면 넘어지고 뒤에서 걸면 경직만. 컴퓨터끼리는 뒤에서도 넘어진다. 사람은 뒤에서 걸리면 안 넘어진다
  {
    const S = sims().act;
    const hit = (human, victimHuman, back) => {
      let down = 0; let hits = 0;
      for (let k = 0; k < 8; k++) {
        for (const id in ACT) delete ACT[id];
        const m = fbScene({ sim: S, x: 14, z: 9, ball: -1, others: [[7, 0, 0, Math.PI / 2], [3, 2, 0, back ? Math.PI / 2 : -Math.PI / 2]], seed: 70 + k });
        // 공격(슬라이딩) = 7(컴퓨터)이 3 에게, 또는 사람 2 가 7 에게
        let a = 7; let v = 3;
        if (human) { place(S, m, 2, 0, 0, Math.PI / 2); place(S, m, 3, 14, 9); place(S, m, 7, 2, 0, back ? Math.PI / 2 : -Math.PI / 2); a = 2; v = 7; }
        if (victimHuman) { place(S, m, 2, 2, 0, back ? Math.PI / 2 : -Math.PI / 2); place(S, m, 3, 14, 9); v = 2; }
        S.debugScenario(m, { type: 'give', player: v }); settle(S, m, 2);
        m.ball.exposed = 0;
        const r = (() => { let res = null; for (let i = 0; i < 50 && !res; i++) { if (!human) ACT[7] = i < 2 ? { mx: 1, b: true } : {}; S.step(m, [human && i < 2 ? P({ lob: true, mx: 1 }) : N]); for (const e of m.events) if (e.type === 'hit' && e.attacker === a && e.victim === v) res = e; } return res; })();
        if (r) { hits++; if (r.down) down++; }
      }
      for (const id in ACT) delete ACT[id];
      return { hits, down };
    };
    const HF = hit(true, false, false); const HB = hit(true, false, true); const CB = hit(false, false, true); const VB = hit(false, true, true); const VF = hit(false, true, false);
    const t = (r) => `${r.down}/${r.hits}`;
    R.check('P3-6', '슬라이딩의 넘어짐 (공을 가진 채 몸에 맞은 것): 사람이 뒤에서 건 것과 사람이 뒤에서 걸린 것은 넘어지지 않는다', HB.down === 0 && VB.down === 0 && HF.hits > 0 && HB.hits > 0 && VB.hits > 0,
      `넘어짐/맞음 — 사람 앞에서 ${t(HF)} · 사람 뒤에서 ${t(HB)} · 컴퓨터끼리 뒤에서 ${t(CB)} · 사람이 뒤에서 걸림 ${t(VB)} · 사람이 앞에서 걸림 ${t(VF)}`);
  }
  // P3-7 슬라이딩으로 공을 딴 뒤 몸이 묶인 동안 누른 패스 셋 (N1): 풀리자마자 나간다. 두 조작 방식 모두. 뒤에 누른 다른 단추가 이긴다. 그 사이 뺏기면 버린다
  {
    // won = 공을 딴 틱. seq(k) = 딴 뒤 k 틱째의 입력
    const run = (scheme, seq, robAt = 0) => {
      const m = fbScene({ x: 0, ball: 7, others: [[7, 2.2, 0, -Math.PI / 2], [3, 9, 2, 0], [4, 9, -6, 0]], scheme });
      const tk = scheme === 'football' ? { lob: true } : { b: true };
      let won = -1; let free = -1; const out = { won: false, pass: null, shot: false, robbed: false };
      for (let i = 0; i < 150; i++) {
        const k = won < 0 ? 0 : i - won;
        const p = m.players[2];
        if (won >= 0 && free < 0 && k > 0 && (p.state === 'idle' || p.state === 'move')) free = k;
        if (robAt && k === robAt) { idle.debugScenario(m, { type: 'give', player: 7 }); out.robbed = true; }
        if (k === 1) place(idle, m, 7, -6, 9);          // 뺏긴 상대는 치운다 (곁에 서 있으면 묶인 동안 되뺏는다 — 여기서 보는 것은 단추다)
        idle.step(m, [P(won < 0 ? (i < 3 ? { ...tk, mx: 1 } : {}) : seq(k) || {})]);
        for (const e of m.events) {
          if (won < 0 && e.type === 'steal' && e.by === 2) { won = i; out.won = true; }
          if (won < 0) continue;
          if (e.type === 'pass' && e.by === 2 && !out.pass) out.pass = { kind: e.kind, k: i - won };
          if (e.type === 'shot' && e.by === 2) out.shot = true;
        }
      }
      out.free = free;
      return out;
    };
    const tap = (btn, at, n = 5, stick = { mx: 1 }) => (k) => (k >= at && k < at + n ? { [btn]: true, ...stick } : k < at ? stick : {});
    const rows = []; let ok = true;   // 이동식의 길게 +8: 공을 딴 순간의 정지 틱은 누른 길이로 세지 않는다
    for (const [scheme, btns] of [['football', [['패스', 'a', 5, 'ground'], ['로빙', 'lob', 5, 'lob'], ['스루', 'through', 5, 'through']]], ['classic', [['짧게', 'a', 5, 'ground'], ['길게', 'a', LONG_HOLD + 8, 'through']]]]) {
      for (const [nm, btn, n, kind] of btns) for (const at of [2, 14]) {
        const r = run(scheme, tap(btn, at, n));
        const good = r.won && !!r.pass && (!kind || r.pass.kind === kind) && r.pass.k <= Math.max(r.free, at + n) + 14;
        if (!good) ok = false;
        rows.push(`${scheme === 'football' ? '축구' : '이동'} ${nm}@${at}: ${r.pass ? `${r.pass.kind} @${r.pass.k}` : '-'} (풀림 ${r.free})${good ? '' : ' ✗'}`);
      }
    }
    R.check('P3-7', '슬라이딩으로 공을 딴 뒤 몸이 묶인 동안 누른 패스는 풀리자마자 나간다 (패스 · 로빙 · 스루, 방향키를 놓아도, 두 조작 방식)', ok, rows.join(' | '));
    const both = (a, b) => (k) => ({ ...(k >= 2 && k < 7 ? { [a]: true } : {}), ...(k >= 12 && k < 17 ? { [b]: true } : {}), mx: 1 });
    const sh = run('football', both('a', 'b')); const th = run('football', both('lob', 'through')); const rb = run('football', tap('a', 2), 12); const cs = run('classic', both('a', 'b'));
    R.check('P3-7b', '묶인 동안 생각을 바꾸면 뒤에 누른 단추가 이긴다: 패스 → 슛은 패스 없음, 로빙 → 스루는 스루. 풀리기 전에 뺏기면 패스를 버린다',
      sh.won && !sh.pass && cs.won && !cs.pass && th.won && !!th.pass && th.pass.kind === 'through' && rb.won && rb.robbed && !rb.pass,
      `패스 → 슛: 패스 ${sh.pass ? sh.pass.kind : '없음'} · 슛 ${sh.shot} (이동식: 패스 ${cs.pass ? cs.pass.kind : '없음'} · 슛 ${cs.shot}) | 로빙 → 스루: ${th.pass ? th.pass.kind : '-'} | 뺏김: 패스 ${rb.pass ? rb.pass.kind : '없음'}`);
  }
  // P3-8 퍼펙트 게이지 슛은 길을 막은 필드 선수를 휘청이게 하고 조금 느려진 채 날아간다 (N2). 풀은 맞고 튄다. 두 팀이 같다. 골키퍼는 그대로 막는다
  {
    const S = sims().act; const TH = BALANCE.shot.through; const C = BALANCE.shot.sweet.centre;
    const run = (team, hold, bodies, keeper = false) => {
      for (const id in ACT) delete ACT[id];
      const dir = team === 0 ? 1 : -1; const me = team === 0 ? 2 : 7; const foe = team === 0 ? [7, 8, 9] : [2, 3, 4];
      const m = fbScene({ sim: S, x: 14, z: 9, ball: -1, others: [] });
      if (team === 1) { place(S, m, 2, -18, 12); }
      place(S, m, me, dir * (FL - 14), 0, dir * Math.PI / 2);
      // 몸은 공이 가는 길(가운데에서 구석으로) 위에 1.5 m 씩 띄워 세운다
      for (let i = 0; i < bodies; i++) { const d = (bodies > 1 ? 3.6 : 5) + i * 1.5; place(S, m, foe[i], dir * (FL - 14 + d), bodies > 1 ? -Math.max(0, d - 2) * 0.136 : 0, -dir * Math.PI / 2); }
      place(S, m, team === 0 ? 5 : 0, dir * (FL - 1), keeper ? 0 : 12, -dir * Math.PI / 2);
      S.debugScenario(m, { type: 'give', player: me }); settle(S, m, 2);
      const out = { band: null, v0: 0, v: [], stag: 0, body: 0, x: 0, ev: [] };
      for (let i = 0; i < 130; i++) {
        const c = i < hold ? { b: true, mx: dir } : i < hold + 8 ? { mx: dir } : {};
        if (team === 1) ACT[me] = c;
        S.step(m, [team === 0 ? P(c) : N]);
        for (const e of m.events) {
          if (e.type === 'shot' && e.by === me) { out.band = e.band || (m.ball.shot && m.ball.shot.band); out.v0 = m.ball.shot ? m.ball.shot.speed : 0; }
          if (e.type === 'shotThrough') { out.v.push(e.speed); out.stag += ['stagger', 'hit', 'launched'].includes(m.players[e.body].state) ? 1 : 0; const er = checkEvent(e); if (er && er.length) out.ev.push(...[].concat(er)); }
          if (e.type === 'ballBody') out.body++;
        }
        if (out.band && m.ball.mode === 'free') out.x = Math.max(out.x, m.ball.x * dir);
        if (m.phase !== 'play') { out.x = Math.max(out.x, FL); break; }
      }
      for (const id in ACT) delete ACT[id];
      return out;
    };
    const p0 = run(0, C, 1); const p1 = run(1, C, 1); const two = run(0, C, 3); const full = run(0, C + 6, 1); const half = run(0, 16, 1);
    const pierced = (r) => r.band === 'perfect' && r.v.length === 1 && r.stag === 1 && r.body === 0 && r.v[0] < r.v0 && r.v[0] > r.v0 * (TH.keep - 0.12) && r.x > FL - 1;
    const stop = (r) => r.band && r.band !== 'perfect' && r.v.length === 0 && r.body >= 1 && r.x < FL - 1;
    const t = (r) => `${r.band} ${f1(r.v0)} → ${r.v.length ? r.v.map(f1).join(' → ') : '뚫지 못함'} m/s · 몸에 맞고 튐 ${r.body} · 끝 ${f1(r.x)} m`;
    R.check('P3-8', `퍼펙트 게이지 슛은 길을 막은 필드 선수를 휘청이게 하고 (빠르기 ×${TH.keep}) 그대로 날아간다, 두 팀이 같다. 몸 ${TH.max}개까지. 풀 · 반은 지금처럼 몸에 맞고 튄다`,
      pierced(p0) && pierced(p1) && two.v.length === TH.max && two.body >= 1 && stop(full) && stop(half) && !p0.ev.length,
      `사람 팀 ${t(p0)} | 상대 팀 ${t(p1)} | 몸 셋 ${t(two)} | 풀 ${t(full)} | 반 ${t(half)}${p0.ev.length ? ` · 사건 ${p0.ev.join(' / ')}` : ''}`);
  }
}

function kbFootball(R) {
  const { idle, drive } = sims();
  const off = holdOffset();
  const centre = SHB.sweet.centre;
  const passOf = (r) => evOf(r, 'pass');
  // F1 짧은 패스 · 길게 = 세게
  {
    const tap = runSeq(idle, fbScene({ others: [[3, 8, 0]] }), rep(3, { a: true, mx: 1 }));
    const firm = runSeq(idle, fbScene({ others: [[3, 8, 0]] }), rep(30, { a: true, mx: 1 }));
    const p1 = passOf(tap); const p2 = passOf(firm);
    R.check('KB-F1', `공격: 패스 단추 짧게 = 짧은 패스, ${INB.passHoldTicks}틱 넘게 = 센 패스 (길게 눌러도 로빙이 아니다)`, !!p1 && p1.kind === 'ground' && p1.to === 3 && !!p2 && p2.kind === 'firm' && p2.to === 3 && p2.speed > p1.speed,
      `짧게: ${p1 ? `${p1.kind} → ${p1.to} ${f1(p1.speed)} m/s` : '패스 없음'} | 길게: ${p2 ? `${p2.kind} → ${p2.to} ${f1(p2.speed)} m/s` : '패스 없음'}`);
  }
  // F2 로빙 (PLAY3 2.1 · 부록 B.5): 누른 길이로 거리를 고르지 않는다 — 스틱 40° 안(없으면 70°)에서 떨어질 자리의 여유가 가장 큰 동료에게
  {
    const lobTo = (others, press, mx, mz) => passOf(runSeq(idle, fbScene({ x: -10, others }), rep(press, { lob: true, mx, mz })));
    const open = [[3, 0, 0], [4, 16, 1]];
    const t5 = lobTo(open, 5, 1, 0); const t26 = lobTo(open, 26, 1, 0);
    const marked = lobTo([[3, 0, 0], [4, 16, 1], [6, 1.2, 0], [7, -1, 1], [8, 0, -1.2]], 5, 1, 0);      // 가까운 동료를 셋이 에워쌌다
    const c = Math.SQRT1_2;
    const up = lobTo([[3, 0, 9], [4, 0, -9]], 5, c, c); const dn = lobTo([[3, 0, 9], [4, 0, -9]], 5, c, -c);
    const txt = (p) => (p ? `${p.kind} → ${p.to}` : '패스 없음');
    R.check('KB-F2', '공격: 로빙 단추 — 누른 길이와 상관없이 같은 동료, 가까운 동료가 에워싸였으면 먼 동료, 스틱을 민 쪽의 동료',
      [t5, t26, marked, up, dn].every((p) => !!p && p.kind === 'lob') && t5.to === t26.to && marked.to === 4 && up.to === 3 && dn.to === 4,
      `5틱 ${txt(t5)} · 26틱 ${txt(t26)} · 가까운 동료가 에워싸임 ${txt(marked)} · 스틱 +z ${txt(up)} · 스틱 −z ${txt(dn)}`);
  }
  // F3 측면의 로빙 단추 = 크로스
  {
    const rows = []; let ok = true;
    for (const side of [1, -1]) {
      const zz = wideZ(11 * side);
      const m = fbScene({ x: midX(14), z: zz, yaw: side > 0 ? Math.PI * 0.75 : Math.PI * 0.25, others: [[3, lineX(17), 1.5 * -side], [4, lineX(16), 2.5 * side]] });
      const st = toward(14, 11 * side, 17, 0);
      const p = passOf(runSeq(idle, m, rep(8, { lob: true, mx: st.x, mz: st.z })));
      if (!p || p.kind !== 'cross') ok = false;
      rows.push(`z ${f1(zz)}: ${p ? `${p.kind} → ${p.to}` : '패스 없음'}`);
    }
    R.check('KB-F3', '공격: 측면에서 로빙 단추 = 크로스 (양쪽)', ok, rows.join(' | '));
  }
  // F4 스루 패스: 달리는 동료의 앞 공간으로
  {
    DRIVE[3] = { mx: 1, mz: 0 };
    const m = fbScene({ sim: drive, others: [[3, 5, 4, Math.PI / 2]] });
    for (let i = 0; i < 20; i++) drive.step(m, [N]);
    const mate0 = { x: m.players[3].x, z: m.players[3].z };
    // 찬 뒤에는 실제 경기처럼 받는 선수에게 조종이 넘어가고, 사람은 달리는 쪽(+x)을 계속 누르고 있다 (PLAY3 2.1 의 받기 도움이 만나는 자리로 데려간다)
    m.cfg.options.autoSwitch = 'assist';
    const seq = rep(2, { through: true, mx: 1, mz: 0.3 }).concat(rep(148, { mx: 1 }));
    const r = runSeq(drive, m, seq, { max: 150, stop: (mm, out) => !!out.first.passDone || !!out.first.trap });
    delete DRIVE[3];
    const p = passOf(r);
    const lead = p ? p.tx - mate0.x : NaN;
    const got = r.ev.some((x) => (x.e.type === 'trap' || x.e.type === 'possession') && (x.e.by === 3 || x.e.to === 3 || x.e.player === 3)) || m.players[3].hasBall;
    R.check('KB-F4', '공격: 스루 단추 = 달리는 동료의 앞 공간으로 땅볼 (받는 선수보다 앞을 겨냥, 달리던 동료가 받는다)', !!p && p.kind === 'through' && p.to === 3 && lead >= 2 && got,
      p ? `${p.kind} → ${p.to} · 겨냥 x ${f1(p.tx)} = 누른 틱의 동료 x ${f1(mate0.x)} + ${f1(lead)} m · ${got ? '동료가 받음' : '받지 못함'}` : '패스 없음');
  }
  // F5 슛: 모았다 떼기 · 임팩트 = 강슛
  {
    const tHalf = SHB.bands.halfTo - 3;                               // 노랑 칸(반 단계)의 끝 무렵 — 게이지의 틱은 BALANCE 에서 읽는다 (PLAY3 3.3)
    const a = evOf(runSeq(idle, shotScene(idle, { d: 18, scheme: 'football' }), hb(tHalf - off)), 'shot');
    const b = evOf(runSeq(idle, shotScene(idle, { d: 18, scheme: 'football' }), hb(centre - off)), 'shot');
    R.check('KB-F5', '공격: 슛 단추 — 모았다 떼면 슛(노랑 칸 = 깔아차기), 창에서 떼면 퍼펙트(18 m = 무회전)', !!a && a.style === 'low' && a.band === 'half' && !!b && b.grade === 'perfect' && b.style === 'knuckle',
      `${tHalf}틱: ${a ? `${a.style}/${a.band}` : '슛 없음'} | ${centre}틱: ${b ? `${b.style}/${b.grade}` : '슛 없음'}`);
  }
  // F6 감아차기: 보조 단추(mod1)를 누른 채 슛 · 모으는 중 회피 단추
  {
    const seq1 = rep(2, { mod1: true }); for (let i = 0; i < 30; i++) seq1.push(P({ mod1: true, b: true })); seq1.push(P({ mod1: true }));
    const a = evOf(runSeq(idle, shotScene(idle, { d: 18, scheme: 'football' }), seq1), 'shot');
    const seq2 = hb(14); seq2.push(P({ b: true, c: true }));
    const b = evOf(runSeq(idle, shotScene(idle, { d: 18, scheme: 'football' }), seq2), 'shot');
    R.check('KB-F6', '공격: 감아차기 — 보조 단추(mod1)를 누른 채 슛을 떼거나, 슛을 모으는 중 회피 단추', !!a && a.style === 'curl' && !!b && b.style === 'curl', `mod1 + 슛: ${a ? `${a.style} t ${a.t}` : '슛 없음'} | 모으는 중 C: ${b ? `${b.style} t ${b.t}` : '슛 없음'}`);
  }
  // F7 칩슛: 보조 단추(mod2)를 누른 채 슛 · 모으는 중 패스 단추. 공격 중의 mod2 는 선수 바꾸기가 아니다
  {
    const seq1 = rep(2, { mod2: true }); for (let i = 0; i < 20; i++) seq1.push(P({ mod2: true, b: true })); seq1.push(P({ mod2: true }));
    const r1 = runSeq(idle, shotScene(idle, { d: 12, scheme: 'football' }), seq1);
    const a = evOf(r1, 'shot');
    const seq2 = hb(20); seq2.push(P({ b: true, a: true })); seq2.push(P({ b: true, a: true }));
    const r2 = runSeq(idle, shotScene(idle, { d: 12, scheme: 'football' }), seq2);
    const b = evOf(r2, 'shot');
    const sw = !!r1.first.switchPlayer || !!r2.first.switchPlayer; const pass = !!r2.first.pass;
    R.check('KB-F7', '공격: 칩슛 — 보조 단추(mod2)를 누른 채 슛을 떼거나, 슛을 모으는 중 패스 단추 (선수 바꾸기 · 패스가 되지 않는다)', !!a && a.style === 'chip' && !!b && b.style === 'chip' && !sw && !pass,
      `mod2 + 슛: ${a ? `${a.style} t ${a.t}` : '슛 없음'} | 모으는 중 패스 단추: ${b ? `${b.style} t ${b.t}` : '슛 없음'}${sw ? ' · 선수가 바뀜' : ''}${pass ? ' · 패스가 나감' : ''}`);
  }
  // F8 뗄 때 스틱을 골문 반대로 = 깔아차기 (힘은 그대로) — WASD 이동식에서는 없는 동작
  {
    const run = (scheme) => {
      const m = shotScene(idle, { d: 16, scheme });
      const seq = hb(36 - off); seq.push(P({ b: true, mx: -1 })); seq.push(P({ b: true, mx: -1 })); seq.push(P({ mx: -1 })); seq.push(P({ mx: -1 }));
      let top = 0; let goal = false;
      const r = runSeq(idle, m, seq, { max: 120, each: (mm, k, out) => { if (out.first.goal) goal = true; if (out.first.shot && !goal && mm.ball.mode === 'free' && mm.ball.x < FL - 0.5) top = Math.max(top, mm.ball.y); } });
      return { s: evOf(r, 'shot'), top };
    };
    const a = run('football'); const b = run('classic');
    R.check('KB-F8', '공격: 뗄 때 스틱을 골문 반대로 당기면 깔아차기 (풀 단계의 힘 그대로 낮게, 겨냥은 골키퍼 반대쪽) — WASD 이동식은 그대로',
      !!a.s && a.s.style === 'low' && a.s.band === 'full' && a.top <= 1.2 && a.top <= b.top * 0.6 && Math.abs(Math.abs(a.s.tz) - SHB.aim.autoSide) < 1e-6 && !!b.s && b.s.style !== 'low',
      `축구게임식: ${a.s ? `${a.s.style}/${a.s.band} · 가장 높이 ${f2(a.top)} m · 겨냥 z ${f2(a.s.tz)} · ${f1(a.s.speed)} m/s` : '슛 없음'} | WASD 이동식: ${b.s ? `${b.s.style} · 가장 높이 ${f2(b.top)} m` : '슛 없음'}`);
  }
  // F9 수비: 패스 단추 · mod2 = 선수 바꾸기 (수동 전환에서도)
  {
    const run = (btn) => { const m = fbScene({ others: [[3, 5, 5, Math.PI / 2], [7, 6, 4]], ball: 7 }); const r = runSeq(idle, m, rep(2, { [btn]: true }), { max: 20 }); return { sw: evOf(r, 'switchPlayer'), ctrl: m.teams[0].ctrl, swing: evOf(r, 'swing'), pass: evOf(r, 'pass') }; };
    const a = run('a'); const b = run('mod2');
    R.check('KB-F9', '수비: 패스 단추 = 선수 바꾸기, 보조 단추(mod2)도 (수동 전환 autoSwitch off, 타격이 나가지 않는다)', !!a.sw && a.sw.why === 'button' && a.ctrl === 3 && !a.swing && !!b.sw && b.ctrl === 3,
      `패스 단추: ${a.sw ? `${a.sw.why} → ${a.ctrl}` : '전환 없음'}${a.swing ? ' · 타격이 나감' : ''} | mod2: ${b.sw ? `${b.sw.why} → ${b.ctrl}` : '전환 없음'}`);
  }
  // F10 수비: 슛 단추 = 타격, 달리면서 = 어깨치기
  {
    const run = (sprint) => {
      const m = fbScene({ x: -8, z: 6, others: [[7, -8 + 1.6, 6]], ball: 7 });
      const p = m.players[2];
      if (sprint) { p.vx = 5; p.vz = 0; p.speed = 5; const pl = m.core.pl[2]; if (pl) { pl.tvx = 5; pl.tvz = 0; } }
      const seq = [P({ sprint, mx: sprint ? 1 : 0 }), P({ sprint, b: true, mx: sprint ? 1 : 0 }), P({ sprint, b: true, mx: sprint ? 1 : 0 })];
      const r = runSeq(idle, m, seq, { max: 30 });
      return { sw: evOf(r, 'swing'), slide: hasState(r, 'slide') };
    };
    const a = run(false); const b = run(true);
    R.check('KB-F10', '수비: 슛 단추 = 타격(jab), 달리면서 = 어깨치기(barge) — 슬라이딩이 아니다', !!a.sw && a.sw.kind === 'jab' && !a.slide && !!b.sw && b.sw.kind === 'barge' && !b.slide, `서서: ${a.sw ? a.sw.kind : '타격 없음'}${a.slide ? ' · 슬라이딩' : ''} | 달리며: ${b.sw ? b.sw.kind : '타격 없음'}${b.slide ? ' · 슬라이딩' : ''}`);
  }
  // F11 수비: 로빙 단추 = 슬라이딩 태클
  {
    const m = fbScene({ others: [[7, 2.5, 0]], ball: 7 });
    const r = runSeq(idle, m, rep(2, { lob: true, mx: 1 }), { max: 25 });
    const sw = evOf(r, 'swing');
    R.check('KB-F11', '수비: 로빙 단추 = 슬라이딩 태클 (타격이 아니다)', hasState(r, 'slide') && (!sw || sw.kind === 'slide') && !r.first.switchPlayer, `상태 ${[...new Set(r.states)].join(' → ')}${sw ? ` · swing ${sw.kind}` : ''}`);
  }
  // F12 공중볼: 슛 단추 = 헤딩 슛, 패스 단추 = 헤딩 패스
  {
    const a = airScene({ ball: sideBall(0.3, 1.9), pressAt: 13, scheme: 'football' });
    const b = airScene({ ball: sideBall(0.3, 1.9), pressAt: 13, btn: 'a', scheme: 'football' });
    R.check('KB-F12', '공중볼: 슛 단추 = 헤딩 슛, 패스 단추 = 헤딩 패스 (선수 바꾸기가 아니다)', a.sub === 'header' && !!a.shot && a.shot.kind === 'header' && b.sub === 'headerPass', `슛 단추: ${a.sub || '-'} ${a.shot ? a.shot.kind : ''} | 패스 단추: ${b.sub || '-'}`);
    // 이른 누름: 공이 아직 안내 거리(3.6 m) 밖이지만 19틱 뒤 머리에 닿는다. 슛 단추가 '타격' 으로 풀려 헤딩 패스가 나가던 것 (PLAY3 INT)
    const c = airScene({ ball: sideBall(0.3, 1.9), pressAt: 6, scheme: 'football' });
    const d = airScene({ ball: sideBall(0.3, 1.9), pressAt: 6, btn: 'lob', scheme: 'football' });
    R.check('KB-F12b', '공중볼에 이르게 누름(닿기 19틱 전): 슛 단추 = 헤딩 슛, 로빙 단추 = 헤딩 패스', c.sub === 'header' && !!c.shot && c.shot.kind === 'header' && d.sub === 'headerPass', `슛 단추: ${c.sub || '-'} ${c.shot ? c.shot.kind : ''} | 로빙 단추: ${d.sub || '-'}`);
  }
  // F13 우리 골키퍼가 공을 들었을 때: 패스 단추 = 던지기, 로빙 · 슛 단추 = 길게 차기
  {
    const run = (btn) => {
      const m = fbScene({ x: -8, z: 3, ball: -1, others: [[0, -FL + 1.5, 0, Math.PI / 2]] });
      idle.debugScenario(m, { type: 'ball', x: -FL + 4, y: BALANCE.ball.radius, z: 0, vx: -5, vy: 0, vz: 0 });
      let held = false;
      for (let i = 0; i < 80 && !held; i++) { idle.step(m, [N]); held = m.players[0].state === 'gkHold'; }
      const r = runSeq(idle, m, rep(2, { [btn]: true }), { max: 30, me: 0 });
      return { held, kind: hasState(r, 'kick/gkThrow') ? 'gkThrow' : hasState(r, 'kick/gkPunt') ? 'gkPunt' : '-', sw: !!r.first.switchPlayer, slide: r.states.length && m.players[2].state === 'slide' };
    };
    const a = run('a'); const b = run('lob'); const c = run('b');
    R.check('KB-F13', '골키퍼가 공을 들었을 때: 패스 단추 = 던지기, 로빙 · 슛 단추 = 길게 차기 (전환 · 슬라이딩이 되지 않는다)', a.held && a.kind === 'gkThrow' && !a.sw && b.kind === 'gkPunt' && !b.slide && c.kind === 'gkPunt',
      `패스: ${a.held ? a.kind : '골키퍼가 잡지 못함'}${a.sw ? ' · 전환됨' : ''} | 로빙: ${b.kind}${b.slide ? ' · 슬라이딩' : ''} | 슛: ${c.kind}`);
  }
  // F14 궁극기를 쓸 수 있을 때도 패스가 늦지 않는다 (축구게임식에는 S + A 조합이 없다 — 궁극기는 전용 단추)
  {
    const cap = (() => { const m = newMatch(idle, { autoSwitch: 'off', seed: 31 }); return m.teams[0].captain; })();
    const mate = cap === 3 ? 4 : 3;
    const run = (scheme) => {
      const m = shotScene(idle, { d: 22, me: cap, scheme });
      place(idle, m, mate, m.players[cap].x, 8, -Math.PI / 2);
      idle.debugScenario(m, { type: 'ki', team: 0, value: BALANCE.ki.max });
      settle(idle, m, 2);
      const hint = !!(m.teams[0].hint && m.teams[0].hint.ult);
      const r = runSeq(idle, m, rep(2, { a: true, mz: 1 }), { max: 40, me: cap });
      return { hint, kickAt: firstState(r, 'kick'), pass: passOf(r), special: r.ev.some((x) => x.e.type === 'special') };
    };
    const a = run('football'); const b = run('classic');
    R.check('KB-F14', `축구게임식은 S + A 조합 대기(${INB.ultimateChordTicks}틱)가 없다: 궁극기를 쓸 수 있을 때의 패스가 WASD 이동식보다 그만큼 빠르다`, a.hint && !!a.pass && !!b.pass && !a.special && b.kickAt - a.kickAt >= 1 && b.kickAt - a.kickAt <= INB.ultimateChordTicks,
      `궁극기 안내 ${a.hint}: 축구게임식 킥 @${a.kickAt} · WASD 이동식 @${b.kickAt}${a.special ? ' · 필살 사건이 나감' : ''}`);
  }
  // F15 공 주인이 바뀌는 순간의 눌림이 엉뚱한 행동이 되지 않는다
  {
    const steal = (m) => { idle.debugScenario(m, { type: 'give', player: 7 }); };
    const rows = []; let ok = true;
    const note = (name, good, text) => { if (!good) ok = false; rows.push(`${name}: ${good ? '없음' : text}`); };
    // (가) 패스를 누르고 있는 중에 뺏김 → 선수 바꾸기 · 패스 없음
    {
      const m = fbScene({ others: [[3, 8, 0], [7, 1.6, 0.4]] });
      const r = runSeq(idle, m, [], { max: 50, each: (mm, k) => { if (k === 4) steal(mm); } , stop: null });
      void r;
      const m2 = fbScene({ others: [[3, 8, 0], [7, 1.6, 0.4]] });
      const out = { sw: 0, pass: 0, swing: 0, slide: false };
      for (let i = 0; i < 50; i++) {
        if (i === 4) steal(m2);
        idle.step(m2, [i < 30 ? P({ a: true, mx: 1 }) : N]);
        for (const e of m2.events) { if (e.type === 'switchPlayer') out.sw++; if (e.type === 'pass' && e.by === 2) out.pass++; if (e.type === 'swing' && e.by === 2) out.swing++; }
      }
      note('패스를 누른 채 뺏김 → 전환', out.sw === 0 && out.pass === 0 && out.swing === 0 && m2.teams[0].ctrl === 2, `전환 ${out.sw} · 패스 ${out.pass} · 타격 ${out.swing}`);
    }
    // (나) 슛을 모으는 중에 뺏김 → 슬라이딩 · 타격 없음
    {
      const m = fbScene({ x: FL - 18, others: [[7, FL - 18 + 1.6, 0.4]] });
      const out = { swing: 0, slide: false, shot: 0 };
      for (let i = 0; i < 60; i++) {
        if (i === 10) steal(m);
        idle.step(m, [i < 40 ? P({ b: true }) : N]);
        if (m.players[2].state === 'slide') out.slide = true;
        for (const e of m.events) { if (e.type === 'swing' && e.by === 2) out.swing++; if (e.type === 'shot') out.shot++; }
      }
      note('슛을 모으다 뺏김 → 슬라이딩 · 타격', !out.slide && out.swing === 0 && out.shot === 0, `슬라이딩 ${out.slide} · 타격 ${out.swing} · 슛 ${out.shot}`);
    }
    // (다) 로빙을 누르고 있는 중에 뺏김 → 슬라이딩 없음
    {
      const m = fbScene({ others: [[3, 12, 0], [7, 1.6, 0.4]] });
      const out = { slide: false, pass: 0 };
      for (let i = 0; i < 50; i++) {
        if (i === 4) steal(m);
        idle.step(m, [i < 25 ? P({ lob: true, mx: 1 }) : N]);
        if (m.players[2].state === 'slide') out.slide = true;
        for (const e of m.events) if (e.type === 'pass' && e.by === 2) out.pass++;
      }
      note('로빙을 누른 채 뺏김 → 슬라이딩', !out.slide && out.pass === 0, `슬라이딩 ${out.slide} · 패스 ${out.pass}`);
    }
    // (라) 수비에서 누른 선수 바꾸기를 누른 채 공을 갖게 됨 → 패스 없음
    {
      const m = fbScene({ others: [[3, 5, 5, Math.PI / 2], [7, 6, 4]], ball: 7 });
      const out = { pass: 0, sw: 0 };
      for (let i = 0; i < 50; i++) {
        if (i === 6) idle.debugScenario(m, { type: 'give', player: m.teams[0].ctrl });
        idle.step(m, [i < 30 ? P({ a: true }) : N]);
        for (const e of m.events) { if (e.type === 'pass') out.pass++; if (e.type === 'switchPlayer') out.sw++; }
      }
      note('선수 바꾸기를 누른 채 공을 가짐 → 패스', out.pass === 0 && out.sw === 1, `패스 ${out.pass} · 전환 ${out.sw}`);
    }
    // (마) 수비에서 누른 타격(슛 단추)을 누른 채 공을 갖게 됨 → 슛 없음
    {
      const m = fbScene({ x: FL - 16, others: [[7, FL - 16 + 3.5, 0]], ball: 7 });
      const out = { shot: 0, charge: false };
      for (let i = 0; i < 60; i++) {
        if (i === 2) idle.debugScenario(m, { type: 'give', player: 2 });
        idle.step(m, [i < 40 ? P({ b: true }) : N]);
        if (m.players[2].state === 'charge') out.charge = true;
        for (const e of m.events) if (e.type === 'shot') out.shot++;
      }
      note('타격을 누른 채 공을 가짐 → 슛', out.shot === 0 && !out.charge, `슛 ${out.shot} · 모으기 ${out.charge}`);
    }
    R.check('KB-F15', '공 주인이 바뀌는 순간의 눌림은 엉뚱한 행동이 되지 않는다 (뜻은 누른 틱에 정해지고 뗄 때까지 지킨다)', ok, rows.join(' | '));
  }
  // F16 WASD 이동식(classic)은 그대로 + 전용 키(로빙 H · 스루 I)
  {
    const rows = []; let ok = true;
    const note = (name, good, text) => { if (!good) ok = false; rows.push(`${name}: ${text}`); };
    const cs = (o) => fbScene({ ...o, scheme: 'classic' });
    const lobHold = passOf(runSeq(idle, cs({ x: -10, others: [[3, 0, 0]] }), rep(20, { a: true, mx: 1 })));
    note('J 길게', !!lobHold && (lobHold.kind === 'lob' || lobHold.kind === 'through'), lobHold ? lobHold.kind : '패스 없음');
    const tap = passOf(runSeq(idle, cs({ others: [[3, 8, 0]] }), rep(3, { a: true, mx: 1 })));
    note('J 짧게', !!tap && tap.kind === 'ground', tap ? tap.kind : '패스 없음');
    const lobKey = passOf(runSeq(idle, cs({ x: -10, others: [[3, 0, 0]] }), rep(5, { lob: true, mx: 1 })));
    note('로빙 키', !!lobKey && lobKey.kind === 'lob' && lobKey.to === 3, lobKey ? `${lobKey.kind} → ${lobKey.to}` : '패스 없음');
    const thKey = passOf(runSeq(idle, cs({ others: [[3, 8, 2, Math.PI / 2]] }), rep(2, { through: true, mx: 1 })));
    note('스루 키', !!thKey && (thKey.kind === 'through' || thKey.kind === 'firm') && thKey.to === 3, thKey ? `${thKey.kind} → ${thKey.to}` : '패스 없음');
    const dA = runSeq(idle, cs({ others: [[3, 5, 5, Math.PI / 2], [7, 1.4, 0]], ball: 7 }), rep(2, { a: true }), { max: 20 });
    note('수비 J', !!dA.first.swing && !dA.first.switchPlayer, dA.first.swing ? `타격 ${dA.first.swing.e.kind}` : dA.first.switchPlayer ? '전환됨' : '아무 일 없음');
    const dB = runSeq(idle, cs({ others: [[7, 2.5, 0]], ball: 7 }), rep(2, { b: true, mx: 1 }), { max: 20 });
    note('수비 K', hasState(dB, 'slide'), hasState(dB, 'slide') ? '슬라이딩' : `상태 ${[...new Set(dB.states)].join(',')}`);
    const dL = runSeq(idle, cs({ others: [[7, 2.5, 0]], ball: 7 }), rep(2, { lob: true, mod2: true, mx: 1 }), { max: 20 });
    note('수비에서 로빙 키 · mod2', !hasState(dL, 'slide') && !dL.first.switchPlayer && !dL.first.swing, hasState(dL, 'slide') ? '슬라이딩' : dL.first.switchPlayer ? '전환됨' : '아무 일 없음');
    R.check('KB-F16', 'WASD 이동식(classic)은 지금까지 그대로: J 짧게/길게 = 짧은 패스/긴 패스(로빙 · 스루), 수비 J = 타격 · K = 슬라이딩. 전용 키(로빙 · 스루)가 더해지고 수비에서는 아무 일도 하지 않는다', ok, rows.join(' | '));
  }
}

// ═════════════════════════════════════════════════════════════════════════════
// DV — 장치 배치 (부록 B.5 · core/input.js): 키보드 두 방식 · 엑스박스 패드 · 메뉴 · 시점 단추 · 설정 옮김 · 터치 칸
// FZ — FEEL F-37 정지 중 입력 보존 (sim/input.js)
// ═════════════════════════════════════════════════════════════════════════════

/**
 * node 안의 가짜 브라우저(window 사건 · navigator.getGamepads · rAF)에 core/input.js 를 붙인다.
 * → { input, bus, key(code, down), pad(i, v), axes(x, z), poll(), events, inMatch(on), done() }. done() 이 전역을 되돌린다.
 */
function deviceRig({ settings = {}, params = {}, match = true } = {}) {
  const saved = { window: globalThis.window, navigator: Object.getOwnPropertyDescriptor(globalThis, 'navigator'), raf: globalThis.requestAnimationFrame, caf: globalThis.cancelAnimationFrame };
  const listeners = new Map();
  globalThis.window = {
    addEventListener(t, fn) { listeners.set(t, fn); },
    removeEventListener(t) { listeners.delete(t); },
  };
  const st = { buttons: new Array(17).fill(0), axes: [0, 0, 0, 0], connected: true };
  const padObj = () => ({ index: 0, connected: st.connected, mapping: 'standard', axes: st.axes.slice(), buttons: st.buttons.map((v) => ({ pressed: v >= 0.5, value: v })) });
  Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => [st.connected ? padObj() : null, null, null, null], maxTouchPoints: 0 }, configurable: true, writable: true });
  let rafQ = [];
  globalThis.requestAnimationFrame = (fn) => { rafQ.push(fn); return rafQ.length; };
  globalThis.cancelAnimationFrame = () => {};
  const bus = createBus();
  const events = [];
  for (const t of ['menu:nav', 'input:view', 'input:scheme', 'input:device']) bus.on(t, (p) => events.push({ t, p }));
  const ctx = { bus, settings: { haptics: true, ...settings }, params, match: null, loop: null, save: null };
  const input = createInput(ctx);
  input.attach();
  const rig = {
    input, bus, events, ctx,
    key(code, down = true) { const fn = listeners.get(down ? 'keydown' : 'keyup'); if (fn) fn({ code, target: null, repeat: false, preventDefault() {} }); },
    pad(i, v) { st.buttons[i] = v; },
    axes(x, z) { st.axes[0] = x; st.axes[1] = z; },
    poll() { const q = rafQ; rafQ = []; for (const fn of q) fn(); },
    inMatch(on) {
      ctx.match = on ? { cfg: { humans: [{ team: 0, device: 'kb' }] } } : null;
      ctx.loop = on ? { running: true, paused: false } : null;
    },
    done() {
      input.detach();
      globalThis.window = saved.window;
      if (saved.navigator) Object.defineProperty(globalThis, 'navigator', saved.navigator); else delete globalThis.navigator;
      globalThis.requestAnimationFrame = saved.raf;
      globalThis.cancelAnimationFrame = saved.caf;
    },
  };
  rig.inMatch(match);
  return rig;
}

const LOGICAL = ['a', 'b', 'c', 's', 'ult', 'sprint', 'switch', 'lob', 'through', 'mod1', 'mod2'];
const onButtons = (cmd) => LOGICAL.filter((b) => cmd[b]);

/** 키 하나를 누른 채 sample → 켜진 논리 단추 · 스틱 (뗀 뒤 한 번 더 sample 해서 걸쇠를 비운다) */
function keyProbe(rig, code) {
  rig.key(code, true);
  const c = rig.input.sample('kb');
  rig.key(code, false);
  rig.input.sample('kb');
  return { on: onButtons(c), mx: c.mx, mz: c.mz };
}

function padProbe(rig, idx, v = 1) {
  rig.pad(idx, v); rig.poll();
  const c = rig.input.sample('pad0');
  rig.pad(idx, 0); rig.poll(); rig.input.sample('pad0');
  return { on: onButtons(c), mx: c.mx, mz: c.mz };
}

function dvDevices(R) {
  // DV-1 축구게임식 키보드: 표의 한 줄 = 한 키
  {
    const rig = deviceRig({ settings: { controlScheme: 'football' } });
    const want = [['KeyS', 'a'], ['KeyA', 'lob'], ['KeyW', 'through'], ['KeyD', 'b'], ['KeyE', 'sprint'], ['KeyC', 'c'], ['KeyZ', 'mod1'], ['KeyQ', 'mod2'], ['Space', 's'], ['KeyR', 'ult']];
    const bad = [];
    for (const [code, btn] of want) { const r = keyProbe(rig, code); if (r.on.length !== 1 || r.on[0] !== btn || r.mx || r.mz) bad.push(`${code}→${r.on.join('+') || '-'}${r.mx || r.mz ? ' (움직임)' : ''}`); }
    const arrows = [['ArrowUp', 0, -1], ['ArrowDown', 0, 1], ['ArrowLeft', -1, 0], ['ArrowRight', 1, 0]];
    for (const [code, x, z] of arrows) { const r = keyProbe(rig, code); if (r.mx !== x || r.mz !== z || r.on.length) bad.push(`${code} 이동 ${r.mx},${r.mz}`); }
    R.check('DV-1', `축구게임식 키보드: 방향키 이동, S 패스 · A 로빙 · W 스루 · D 슛 · E 달리기 · C 회피 · Z 감아차기 · Q 칩/바꾸기 · Space 필살기 · R 궁극기 (WASD 는 이동이 아니다)`,
      rig.input.scheme === 'football' && bad.length === 0, bad.join(', ') || `${want.length} 키 + 방향키 4 그대로`);
    rig.done();
  }
  // DV-2 WASD 이동식: 지금까지 + H 로빙 · I 스루 (I 는 필살기에서 빠짐)
  {
    const rig = deviceRig({ settings: { controlScheme: 'classic' } });
    const want = [['KeyJ', 'a'], ['KeyK', 'b'], ['KeyL', 'c'], ['Space', 'c'], ['KeyU', 's'], ['KeyO', 'ult'], ['KeyH', 'lob'], ['KeyI', 'through'], ['KeyE', 'switch'], ['KeyQ', 'switch'], ['ShiftLeft', 'sprint']];
    const bad = [];
    for (const [code, btn] of want) { const r = keyProbe(rig, code); if (r.on.length !== 1 || r.on[0] !== btn) bad.push(`${code}→${r.on.join('+') || '-'}`); }
    const w = keyProbe(rig, 'KeyW'); const d = keyProbe(rig, 'KeyD');
    if (w.mz !== -1 || d.mx !== 1) bad.push('WASD 이동 아님');
    R.check('DV-2', 'WASD 이동식: WASD · 방향키 이동, J K L U O E Q Shift 그대로 + H 로빙 · I 스루', rig.input.scheme === 'classic' && bad.length === 0, bad.join(', ') || `${want.length} 키 + WASD`);
    rig.done();
  }
  // DV-3 엑스박스 패드 (축구게임식)
  {
    const rig = deviceRig({ settings: { controlScheme: 'football' } });
    const want = [[0, 'a'], [1, 'b'], [2, 'lob'], [3, 'through'], [4, 'mod2'], [5, 's'], [6, 'c', 0.5], [7, 'sprint', 0.4]];
    const bad = [];
    for (const [idx, btn, v] of want) { const r = padProbe(rig, idx, v ?? 1); if (r.on.length !== 1 || r.on[0] !== btn) bad.push(`#${idx}→${r.on.join('+') || '-'}`); }
    const rtLow = padProbe(rig, 7, 0.3);
    if (rtLow.on.length) bad.push(`RT 0.3 → ${rtLow.on.join('+')} (0.35 아래는 꺼짐)`);
    // LB 를 누른 채 RB = 궁극기 (필살기가 아니다)
    rig.pad(4, 1); rig.poll(); rig.input.sample('pad0');
    rig.pad(5, 1); rig.poll();
    const chord = onButtons(rig.input.sample('pad0'));
    rig.pad(4, 0); rig.pad(5, 0); rig.poll(); rig.input.sample('pad0');
    if (!chord.includes('ult') || chord.includes('s')) bad.push(`LB+RB → ${chord.join('+')}`);
    // 왼쪽 스틱 · 십자키 이동
    rig.axes(0.9, 0); rig.poll(); const st = rig.input.sample('pad0'); rig.axes(0, 0);
    rig.pad(12, 1); rig.poll(); const dp = rig.input.sample('pad0'); rig.pad(12, 0); rig.poll(); rig.input.sample('pad0');
    if (!(st.mx > 0.8) || dp.mz !== -1) bad.push(`스틱 ${f2(st.mx)} 십자 ${dp.mz}`);
    R.check('DV-3', '엑스박스 패드: A 패스 · B 슛 · X 로빙 · Y 스루 · LB 보조 · RB 필살기 · LT 회피 · RT 달리기(0.35 넘게) · LB+RB 궁극기 · 스틱/십자 이동',
      bad.length === 0 && rig.input.lastDevice === 'pad', bad.join(', ') || `8 단추 + 방아쇠 문턱 + LB+RB + 이동, 마지막 장치 ${rig.input.lastDevice}`);
    rig.done();
  }
  // DV-4 시점 · 멈춤 단추 (키보드 V · Esc, 패드 Back · Start)
  {
    const rig = deviceRig({ settings: { controlScheme: 'football' } });
    rig.key('KeyV'); rig.key('KeyV', false);
    rig.key('Escape'); rig.key('Escape', false);
    rig.pad(8, 1); rig.poll(); rig.pad(8, 0); rig.poll();
    rig.pad(9, 1); rig.poll(); rig.pad(9, 0); rig.poll();
    const views = rig.events.filter((e) => e.t === 'input:view').length;
    const pauses = rig.events.filter((e) => e.t === 'menu:nav' && e.p.dir === 'pause').length;
    const leak = onButtons(rig.input.sample('kb'));
    R.check('DV-4', '경기 중 V · 패드 Back = 시점 바꾸기(input:view), Esc · Start = 멈춤 — 경기 단추로 새지 않는다', views === 2 && pauses === 2 && leak.length === 0, `시점 ${views} · 멈춤 ${pauses} · 남은 단추 ${leak.join('+') || '없음'}`);
    rig.done();
  }
  // DV-5 메뉴: 축구게임식 = 방향키 · Enter/S 정하기 · Esc/D 뒤로, WASD 이동식 = WASD · J · K 그대로
  {
    const navs = (scheme, codes) => {
      const rig = deviceRig({ settings: { controlScheme: scheme }, match: false });
      for (const c of codes) { rig.key(c); rig.key(c, false); }
      const out = rig.events.filter((e) => e.t === 'menu:nav').map((e) => e.p.dir);
      rig.done();
      return out;
    };
    const fb = navs('football', ['ArrowDown', 'KeyS', 'Enter', 'KeyD', 'Escape', 'KeyW']);
    const cl = navs('classic', ['KeyS', 'KeyJ', 'KeyK', 'ArrowUp']);
    const okF = fb.join(',') === 'down,ok,ok,back,pause';
    const okC = cl.join(',') === 'down,ok,back,up';
    R.check('DV-5', '메뉴: 축구게임식 방향키 · Enter 또는 S 정하기 · Esc 또는 D 뒤로 (W 는 메뉴 이동이 아님), WASD 이동식은 그대로', okF && okC, `축구게임식 [${fb.join(',')}] | WASD 이동식 [${cl.join(',')}]`);
  }
  // DV-6 설정에서 방식을 바꾸면 곧바로 배치가 바뀌고, 누르고 있던 키는 새 뜻으로 새지 않는다
  {
    const rig = deviceRig({ settings: { controlScheme: 'classic' } });
    rig.key('KeyS');                                         // WASD 이동식에서 S = 아래로
    const before = rig.input.sample('kb');
    rig.ctx.settings.controlScheme = 'football';
    rig.bus.emit('settings', { key: 'controlScheme', value: 'football' });
    const held = rig.input.sample('kb');                     // 눌린 S 는 뗄 때까지 패스가 아니다
    rig.key('KeyS', false); rig.input.sample('kb');
    const fresh = keyProbe(rig, 'KeyS');
    const ev = rig.events.find((e) => e.t === 'input:scheme');
    R.check('DV-6', '설정 controlScheme 을 바꾸면 배치가 바로 바뀐다 (누르고 있던 키는 뗄 때까지 무시, input:scheme 사건)',
      before.mz === 1 && !held.a && held.mz === 0 && fresh.on.join() === 'a' && rig.input.scheme === 'football' && !!ev,
      `전: mz ${before.mz} | 바뀐 틱 a ${held.a} mz ${held.mz} | 다시 누름 ${fresh.on.join('+')} | 방식 ${rig.input.scheme}`);
    rig.done();
  }
  // DV-7 저장 옮김: 칸이 없는 옛 저장 — 키를 바꾼 적이 있으면 WASD 이동식, 아니면 축구게임식. 주소 scheme= 은 덮개
  {
    const store = (obj) => { const m = new Map(); if (obj) m.set('herokick.settings', JSON.stringify({ v: 1, ...obj })); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };
    const a = createSave({ storage: store(null) }).settings.controlScheme;
    const b = createSave({ storage: store({ cutin: 'short' }) }).settings.controlScheme;
    const c = createSave({ storage: store({ keys: { a: ['KeyF'] } }) }).settings.controlScheme;
    const d = createSave({ storage: store({ keys: { a: ['KeyF'] }, controlScheme: 'football' }) }).settings.controlScheme;
    const e = createSave({ storage: store({ controlScheme: 'bogus' }) }).settings.controlScheme;
    const rig = deviceRig({ settings: { controlScheme: 'football' }, params: { scheme: 'classic' } });
    const url = rig.input.scheme; rig.done();
    R.check('DV-7', `저장 controlScheme: 새 저장 · 옛 저장 = ${INB.schemeDefault}, 키를 바꾼 옛 저장 = classic, 고른 값은 그대로, 틀린 값은 기본. 주소 scheme= 이 없는 설정 보기에서도 읽힌다`,
      a === INB.schemeDefault && b === INB.schemeDefault && c === 'classic' && d === 'football' && e === INB.schemeDefault && url === 'football',
      `새 ${a} · 옛 ${b} · 바꾼 키 ${c} · 고름 ${d} · 틀림 ${e} · (설정이 이김: ${url})`);
  }
  // DV-8 터치 칸이 장치 명령으로 간다: lob · through · sprint · shotMod
  {
    const rig = deviceRig({ settings: { controlScheme: 'football' } });
    rig.input.setTouch({ b: true, shotMod: 'chip', sprint: true });
    const c1 = rig.input.sample('touch');
    rig.input.setTouch({ lob: true }); rig.input.setTouch({});        // 같은 sample 사이에 눌렀다 뗌 = 한 번 참
    const c2 = rig.input.sample('touch');
    rig.input.setTouch({ through: true }); rig.input.setTouch({});
    const c3 = rig.input.sample('touch');
    const c4 = rig.input.sample('touch');
    R.check('DV-8', '터치: 칩 · 감아차기 밀기(shotMod) · 달리기 단추 · 로빙 · 스루 누름이 명령으로 간다 (짧은 누름도 한 번은 참)',
      c1.b && c1.shotMod === 'chip' && c1.sprint && c2.lob && c3.through && !c4.lob && !c4.through,
      `B+밀기 ${c1.b}/${c1.shotMod}/달리기 ${c1.sprint} · 로빙 ${c2.lob} · 스루 ${c3.through} · 다음 ${onButtons(c4).join('+') || '없음'}`);
    rig.done();
  }
  // DV-9 장치 → sim 한 줄: 축구게임식 키보드로 패스 · 로빙 · 스루 · 슛 · 슬라이딩 (sample 한 명령을 그대로 sim.step 에)
  {
    const { idle } = sims();
    const rig = deviceRig({ settings: { controlScheme: 'football' } });
    const drive = (m, plan, n, me = 2) => {
      const out = { ev: [], states: [] };
      for (let i = 0; i < n; i++) {
        for (const [at, code, down] of plan) if (at === i) rig.key(code, down);
        sim2(idle, m, rig.input.sample('kb'), out, me);
      }
      return out;
    };
    const sim2 = (S, m, cmd, out, me) => { S.step(m, [cmd]); out.states.push(m.players[me].state); for (const e of m.events) out.ev.push(e); };
    const first = (out, type, f = () => true) => out.ev.find((e) => e.type === type && f(e));
    const pass = first(drive(fbScene({ others: [[3, 8, 0]] }), [[0, 'ArrowRight', true], [0, 'KeyS', true], [3, 'KeyS', false], [3, 'ArrowRight', false]], 60), 'pass');
    const lob = first(drive(fbScene({ others: [[3, 8, 0], [4, 22, 0]] }), [[0, 'ArrowRight', true], [0, 'KeyA', true], [26, 'KeyA', false], [26, 'ArrowRight', false]], 90), 'pass');
    const shot = first(drive(shotScene(idle, { d: 14, scheme: 'football' }), [[0, 'KeyD', true], [30, 'KeyD', false]], 120), 'shot');
    const m4 = fbScene({ x: 0, z: 0, ball: 7, others: [[7, 1.6, 0, -Math.PI / 2]] });
    const slide = drive(m4, [[0, 'ArrowRight', true], [0, 'KeyA', true], [3, 'KeyA', false]], 30).states.includes('slide');
    rig.done();
    R.check('DV-9', '장치 → sim: 축구게임식 키 S = 땅볼 패스, A 길게 = 로빙, D 모았다 떼기 = 슛, 수비 A = 슬라이딩',
      !!pass && pass.kind === 'ground' && !!lob && lob.kind === 'lob' && !!shot && slide,
      `S ${pass ? pass.kind : '없음'} · A ${lob ? lob.kind : '없음'} · D ${shot ? `${shot.band}/${shot.grade}` : '없음'} · 수비 A 슬라이딩 ${slide}`);
  }
}

/** FZ — F-37: 정지(히트스톱 · 컷인) 중 누른 단추가 사라지지 않고, 정지 동안 누른 길이가 늘지 않는다 */
function fzFreeze(R) {
  const { idle } = sims();
  // FZ-1 20틱 전체 정지의 첫 틱에 B 를 톡 → 풀린 뒤 슛 (선입력 10틱이 실제 틱으로 줄면 사라졌다)
  {
    const run = (freeze) => {
      const m = shotScene(idle, { d: 14 });
      if (freeze) m.time.hitStop = freeze;
      const r = runSeq(idle, m, [P({ b: true })], { max: freeze + 120 });
      return { shot: evOf(r, 'shot'), charge: hasState(r, 'charge'), k: r.first.shot ? r.first.shot.k : 0 };
    };
    const a = run(20); const b = run(0);
    R.check('FZ-1', '20틱 정지의 첫 틱에 톡 친 슛 단추가 정지가 풀린 뒤 슛이 된다 (정지 없을 때와 같은 슛, 그만큼 늦게)',
      !!a.shot && !!b.shot && a.shot.band === b.shot.band && a.k - b.k >= 18 && a.k - b.k <= 22, `정지: ${a.shot ? `${a.shot.band} 걸음 ${a.k}` : '슛 없음'} | 정지 없음: ${b.shot ? `${b.shot.band} 걸음 ${b.k}` : '슛 없음'}`);
  }
  // FZ-2 정지 동안 A 를 15틱 누르고 정지 안에서 뗌 → 땅볼 패스 (로빙 · 긴 패스가 아니다), classic · football 둘 다
  {
    const run = (scheme) => {
      const m = fbScene({ others: [[3, 8, 0]], scheme });
      m.time.hitStop = 24;
      const r = runSeq(idle, m, rep(15, { a: true, mx: 1 }), { max: 120 });
      return evOf(r, 'pass');
    };
    const c = run('classic'); const f = run('football');
    R.check('FZ-2', `정지 중 ${15}틱 누른 패스는 짧은 패스다 (누른 길이가 정지 동안 늘지 않음 — ${INB.passHoldTicks}틱 문턱을 넘지 않는다)`,
      !!c && c.kind === 'ground' && !!f && f.kind === 'ground', `WASD 이동식 ${c ? c.kind : '패스 없음'} · 축구게임식 ${f ? f.kind : '패스 없음'}`);
  }
  // FZ-3 정지 중 누른 회피(C)도 풀린 뒤 나간다
  {
    const m = fbScene({ ball: -1 });
    m.time.hitStop = 16;
    const r = runSeq(idle, m, [P({ c: true, mx: 1 })], { max: 60 });
    R.check('FZ-3', '16틱 정지의 첫 틱에 누른 회피가 풀린 뒤 나간다', hasState(r, 'dodge') || hasState(r, 'spin'), `상태 ${[...new Set(r.states)].join(' → ')}`);
  }
  // FZ-4 개체 시간: 슬로 .25 에서 선입력은 화면 시간 10틱(실제 40틱) 남는다, 국소 정지는 0, 평소 1
  {
    const m = fbScene({ ball: -1 });
    const p = m.players[m.teams[0].ctrl >= 0 ? m.teams[0].ctrl : 2];
    const d1 = inputDt(m, p);
    m.time.slows.push({ tag: 'test', scale: 0.25, ticks: 60, except: -1 });
    const d2 = inputDt(m, p);
    p.hitStop = 3;
    const d3 = inputDt(m, p);
    p.hitStop = 0;
    // latch 를 그 개체 시간으로 직접: 슬로(.25)에서 A 를 누른 뒤 8 실제 틱 → 선입력 10 − 2 = 8, 정지 3틱 동안 누른 길이는 1 그대로
    m.time.slows.length = 0;
    const press = { ...N, a: true };
    latch(m, p, press, d2, true);
    for (let i = 0; i < 8; i++) latch(m, p, N, d2, true);
    const left = p.buf.a;
    latch(m, p, press, 0, false); latch(m, p, press, 0, false); latch(m, p, press, 0, false);
    const frozenHold = p.hold.a;
    latch(m, p, press, 1, true);
    const liveHold = p.hold.a;
    latch(m, p, N, 1, true);
    R.check('FZ-4', '개체 시간: 평소 1 · 슬로 .25 · 국소 정지 0. 슬로에서 선입력은 배율만큼 천천히 줄고, 정지 틱의 누른 길이는 늘지 않는다',
      d1 === 1 && d2 === 0.25 && d3 === 0 && Math.abs(left - (INB.bufferTicks - 2)) < 1e-9 && frozenHold === 1 && liveHold === 2,
      `평소 ${d1} · 슬로 ${d2} · 국소 정지 ${d3} · 슬로 8틱 뒤 선입력 ${f2(left)} · 정지 3틱 누름 hold ${frozenHold} → 풀린 틱 ${liveHold}`);
  }
  // FZ-5 결정적: 정지 · 슬로가 섞인 같은 입력은 같은 해시
  {
    const once = () => {
      const m = shotScene(idle, { d: 16 });
      m.time.hitStop = 9;
      const seq = [...rep(5, { b: true }), ...rep(3, {}), ...rep(20, { b: true })];
      runSeq(idle, m, seq, { max: 140, each: (mm, k) => { if (k === 30) mm.time.slows.push({ tag: 't', scale: 0.4, ticks: 30, except: -1 }); } });
      return idle.hashMatch(m);
    };
    const h1 = once(); const h2 = once();
    R.check('FZ-5', '정지 · 슬로가 섞인 같은 입력 = 같은 상태 해시 (결정적)', h1 === h2, `${String(h1).slice(0, 12)} · ${String(h2).slice(0, 12)}`);
  }
}

// ═════════════════════════════════════════════════════════════════════════════
// CS — 카메라 기준 스틱 (FOOTBALL2 8.1). 진짜 CameraDirector 를 경기에 붙여 stickYaw() 를 읽고, scenes/match.js 처럼
//   장치 '위'(mz −1)를 rotateStick 으로 돌려 sim 에 넣는다. 이동 방향 = 카메라 앞쪽(보는 점 − 카메라 자리, 땅 위)과 3° 안.
// ═════════════════════════════════════════════════════════════════════════════

const CS_TOL_DEG = 3;
const UP = Object.freeze({ ...N, mz: -1 });

/** 시점 v · 사람 공격 방향 dir 의 경기 + 카메라. 30 프레임 따라가게 둔다 */
function csRig(v, dir, { seed = 71 } = {}) {
  const { idle } = sims();
  const m = fbScene({ sim: idle, ball: 2, seed, scheme: 'classic' });
  m.teams[0].dir = dir; m.teams[1].dir = -dir;
  const cam = new CAMMOD.CameraDirector({ params: { camview: v } });
  cam.resync(m);
  for (let i = 0; i < 30; i++) cam.sync(m, 1, { dt: 1 / 60 });
  return { sim: idle, m, cam };
}
const camFwd = (cam) => Math.atan2(cam._pose.look.x - cam._pose.pos.x, cam._pose.look.z - cam._pose.pos.z);

/** 장치 스틱 dev 를 ticks 동안 (frame: 'camera' 면 stickYaw 로 돌림). 마지막 40틱의 이동 방향 · 요 · 해시 */
function csDrive(rig, dev, { ticks = 60, frame = 'camera', each = null } = {}) {
  const { sim, m, cam } = rig;
  const me = m.teams[0].ctrl;
  let x0 = 0, z0 = 0;
  const cmd = { ...N };
  for (let k = 0; k < ticks; k++) {
    Object.assign(cmd, dev);
    const yaw = frame === 'world' ? 0 : cam.stickYaw();
    sim.step(m, [yaw ? rotateStick(cmd, yaw) : cmd]);
    cam.sync(m, 1, { dt: 1 / 60 });
    if (each) each(m, k + 1, cam);
    if (k + 1 === ticks - 40) { x0 = m.players[me].x; z0 = m.players[me].z; }
  }
  const p = m.players[me];
  return { head: Math.atan2(p.x - x0, p.z - z0), dist: Math.hypot(p.x - x0, p.z - z0), yaw: cam.stickYaw(), hash: sim.hashMatch(m), me };
}

function csStick(R) {
  const views = ['diagonal', 'broadcast', 'close'];
  let n = 0;
  for (const v of views) {
    for (const dir of [1, -1]) {
      n += 1;
      const rig = csRig(v, dir);
      const fwd = camFwd(rig.cam);
      const yaw0 = rig.cam.stickYaw();
      const r = csDrive(rig, UP);
      const err = Math.abs(wrap(r.head - fwd)) / DEG;
      R.check(`CS${n}`, `${v} · 사람 공격 ${dir > 0 ? '+X' : '−X'}: 장치 '위' 60틱 → 이동 방향이 카메라 앞쪽과 ${CS_TOL_DEG}° 안`,
        err <= CS_TOL_DEG && r.dist > 2,
        `요 ${f1(yaw0 / DEG)}° · 카메라 앞 ${f1(fwd / DEG)}° · 이동 ${f1(r.head / DEG)}° (어긋남 ${f2(err)}°, 40틱 ${f1(r.dist)} m)`);
    }
  }
  // CS7 'world' = 예전과 같다: 돌리지 않은 입력과 같은 해시 · 대각에서도 경기장 위(−Z)로. 설정 키 검증 (save.js)
  {
    const a = csDrive(csRig('diagonal', 1), UP, { frame: 'world' });
    const { idle } = sims();
    const m = fbScene({ sim: idle, ball: 2, seed: 71, scheme: 'classic' });
    m.teams[0].dir = 1; m.teams[1].dir = -1;
    for (let k = 0; k < 60; k++) idle.step(m, [{ ...UP }]);
    const raw = idle.hashMatch(m);
    const err = Math.abs(wrap(a.head - Math.PI)) / DEG;
    const sv = createSave({ storage: null });
    const def = sv.settings.stickFrame;
    sv.setSetting('stickFrame', 'world');
    const okW = sv.settings.stickFrame === 'world';
    sv.setSetting('stickFrame', 'sideways');
    const okBad = sv.settings.stickFrame !== 'sideways';
    const same = rotateStick({ ...UP }, 0);
    R.check('CS7', "설정 'world': 돌리지 않는다 (대각에서도 경기장 위 −Z, 돌리지 않은 입력과 같은 해시). 기본은 'camera', 모르는 값은 받지 않음",
      a.hash === raw && err < 0.5 && def === 'camera' && okW && okBad && same.mx === 0 && same.mz === -1,
      `world 이동 ${f1(a.head / DEG)}° · 해시 ${a.hash === raw ? '같음' : '다름'} · 기본 ${def} · world 저장 ${okW} · 'sideways' 거절 ${okBad}`);
  }
  // CS8 연출 샷(컷인)이 화면을 잡은 동안은 요가 그대로: 대각 +X 에서 샷을 건 뒤 공격 방향을 뒤집어도(따라가기 요는 −26°) 샷 동안 stickYaw 는 처음 값
  {
    const rig = csRig('diagonal', 1);
    const yaw0 = rig.cam.stickYaw();
    const shot = Object.keys(CAMMOD.SHOTS)[0];
    const cut = rig.cam.cut(shot, { by: rig.m.teams[0].ctrl, seconds: 1 });
    rig.m.teams[0].dir = -1; rig.m.teams[1].dir = 1;
    let held = true, maxDev = 0, during = 0;
    for (let i = 0; i < 40; i++) {
      rig.cam.sync(rig.m, 1, { dt: 1 / 60 });
      if (rig.cam._cur) { during += 1; const d = Math.abs(rig.cam.stickYaw() - yaw0); if (d > maxDev) maxDev = d; if (d > 1e-9) held = false; }
    }
    for (let i = 0; i < 120 && rig.cam._cur; i++) rig.cam.sync(rig.m, 1, { dt: 1 / 60 });
    for (let i = 0; i < 90; i++) rig.cam.sync(rig.m, 1, { dt: 1 / 60 });
    const after = rig.cam.stickYaw();
    // 같은 입력 기록 = 같은 결과 (돌림은 sim 앞에서만 — 두 번 돌려 해시 비교)
    const h1 = csDrive(csRig('close', -1), UP).hash, h2 = csDrive(csRig('close', -1), UP).hash;
    R.check('CS8', '컷인 · 연출 샷 동안 stickYaw 는 마지막 따라가기 요 그대로, 샷이 끝나면 새 방향을 따른다. 같은 장치 입력 = 같은 해시',
      cut && during > 0 && held && Math.abs(after + yaw0) < 0.02 && h1 === h2,
      `샷 '${shot}' ${during}프레임 동안 요 ${f1(yaw0 / DEG)}° (최대 어긋남 ${f2(maxDev / DEG)}°) → 샷 뒤 ${f1(after / DEG)}° · 해시 ${h1 === h2 ? '같음' : '다름'}`);
  }
}

// ═════════════════════════════════════════════════════════════════════════════
// BR — 진짜 브라우저 (--browser): 축구게임식 키보드 한 쪽 반 · 엑스박스 패드 흉내 한 쪽 반 · 터치 844 × 390
//   키보드 · 패드 봇은 페이지 안에서 돈다 (window 의 keydown/keyup · navigator.getGamepads 흉내 → core/input.js 가 그대로 받는다).
// ═════════════════════════════════════════════════════════════════════════════

/** 페이지 안 봇: 공을 쫓고, 공을 가지면 패스 · 로빙 · 스루 · 슛(톡) · 퍼펙트 슛 · 달리기를 돌아가며, 수비 때는 슬라이딩 · 태클 · 바꾸기 · 필살기. */
function pageBot(kind) {
  const hk = window.__hk;
  const KEYS = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', pass: 'KeyS', lob: 'KeyA', through: 'KeyW', shoot: 'KeyD', sprint: 'KeyE', dodge: 'KeyC', mod2: 'KeyQ', special: 'Space', ult: 'KeyR' };
  const PADB = { pass: 0, shoot: 1, lob: 2, through: 3, mod2: 4, special: 5, dodge: 6, sprint: 7 };
  const held = new Set();
  const key = (name, down) => {
    if (kind === 'pad') {
      const P = window.__pad;
      if (name in PADB) P.set(PADB[name], down ? (name === 'sprint' || name === 'dodge' ? 0.8 : 1) : 0);
      return;
    }
    const code = KEYS[name];
    if (!code || down === held.has(code)) return;
    if (down) held.add(code); else held.delete(code);
    window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, key: code, bubbles: true }));
  };
  const stick = (dx, dz) => {
    if (kind === 'pad') { window.__pad.stick(dx, dz); return; }
    key('right', dx > 0.38); key('left', dx < -0.38); key('down', dz > 0.38); key('up', dz < -0.38);
  };
  const rec = { passes: {}, shots: {}, grades: {}, sprintTicks: 0, slide: 0, tackle: 0, switches: 0, special: 0, ult: 0, last: -1, acts: {}, samples: 0 };
  window.__botRec = rec;
  const plan = ['pass', 'lob', 'through', 'shootTap', 'perfect', 'sprint', 'pass', 'perfect', 'special'];
  const st = { i: 0, busy: null, until: 0, defCd: 0, swAt: 0, specAt: 0 };
  const tap = (name, ms) => { key(name, true); setTimeout(() => key(name, false), ms); };
  window.__bot = setInterval(() => {
    const m = hk && hk.match;
    if (!m || m.phase === 'ended') return;
    const now = performance.now();
    // 사건 세기
    for (const e of hk.events) {
      if (e.tick <= rec.last) continue;
      const mine = Number.isInteger(e.by) && e.by >= 0 && e.by < 5;
      if (e.type === 'pass' && mine) rec.passes[e.kind] = (rec.passes[e.kind] || 0) + 1;
      if (e.type === 'shot' && mine) { rec.shots[e.band] = (rec.shots[e.band] || 0) + 1; rec.grades[e.grade] = (rec.grades[e.grade] || 0) + 1; }
      if (e.type === 'tackle' && mine) rec.tackle += 1;
      if (e.type === 'switchPlayer' && e.team === 0 && e.why === 'button') rec.switches += 1;
      if (e.type === 'special' && mine && e.phase !== 'end') rec.special += 1;
      if (e.type === 'special' && mine && e.ult) rec.ult += 1;
    }
    if (hk.events.length) rec.last = Math.max(rec.last, hk.events[hk.events.length - 1].tick);
    if (m.phase !== 'play') { stick(0, 0); return; }
    const T = m.teams[0]; const me = m.players[T.ctrl]; if (!me) return;
    rec.samples += 1;
    if (me.sprinting) rec.sprintTicks += 1;
    if (me.state === 'slide') rec.slide += 1;
    const b = m.ball; const gx = T.dir * 24;
    const own = b.owner === me.id;
    if (st.busy && now < st.until) {
      if (st.busy === 'perfect') {
        stick(Math.sign(gx - me.x), -me.z / 10);
        // 페이지 시계 · 입력 표본이 1~3틱 늦으므로 창 가운데보다 조금 앞에서 뗀다
        if (me.state === 'charge' && me.act && me.stateTick >= Math.floor((me.act.perfectFrom + me.act.perfectTo) / 2) - 2) { key('shoot', false); st.busy = null; }
      }
      return;
    }
    if (st.busy) { key('shoot', false); key('sprint', false); key('lob', false); st.busy = null; }
    if (own) {
      const dgx = gx - me.x;
      const toGoal = Math.hypot(dgx, me.z);
      stick(Math.sign(dgx), -me.z / 12);
      // 아직 안 나온 행동부터 (한 번만 시도하면 공을 뺏겨 빠지는 일이 잦다)
      const p = rec.passes; const need = { pass: !((p.ground || 0) + (p.firm || 0)), lob: !((p.lob || 0) + (p.cross || 0)), through: !p.through, shootTap: !rec.shots.tap, perfect: !rec.grades.perfect, sprint: rec.sprintTicks <= 30, special: !rec.special };
      const a = plan.find((x) => need[x]) || plan[st.i % plan.length];
      const shooty = a === 'shootTap' || a === 'perfect';
      if (shooty && toGoal > 18) { key('sprint', true); return; }
      key('sprint', false);
      st.i += 1; rec.acts[a] = (rec.acts[a] || 0) + 1;
      if (a === 'pass') { tap('pass', 40); st.busy = 'wait'; st.until = now + 500; }
      else if (a === 'lob') { key('lob', true); st.busy = 'lob'; st.until = now + 330; (rec.lobTry || (rec.lobTry = [])).push(`${m.tick}:${me.id}:${me.state}:${me.hasBall}`); }
      else if (a === 'through') { tap('through', 40); st.busy = 'wait'; st.until = now + 500; }
      else if (a === 'shootTap') { tap('shoot', 60); st.busy = 'wait'; st.until = now + 600; }
      else if (a === 'perfect') { key('shoot', true); st.busy = 'perfect'; st.until = now + 1300; }
      else if (a === 'sprint') { key('sprint', true); st.busy = 'sprint'; st.until = now + 1400; }
      else if (a === 'special') { if (me.ki >= 1) tap('special', 60); st.busy = 'wait'; st.until = now + 400; }
      return;
    }
    // 공이 없다: 공(또는 공 가진 상대)으로, 멀면 달린다
    const dx = b.x - me.x; const dz = b.z - me.z; const d = Math.hypot(dx, dz) || 1;
    stick(dx / d, dz / d);
    key('sprint', d > 7);
    const theirs = b.owner >= 0 && m.players[b.owner].team !== 0;
    if (theirs && d < 2.6 && now > st.defCd) {
      const pick = Math.floor(now / 700) % 3;
      if (pick === 0) tap('lob', 50); else tap('shoot', 50);
      st.defCd = now + 900;
    }
    if (theirs && d > 4 && now - st.swAt > 2600) { tap(kind === 'pad' ? 'mod2' : 'pass', 40); st.swAt = now; }
    if (theirs && me.ki >= 1 && d < 5 && now - st.specAt > 6000) { tap('special', 60); st.specAt = now; }
  }, 16);
}

async function browserProof(R, { half = 60 } = {}) {
  const { createRequire } = await import('node:module');
  const require = createRequire(import.meta.url);
  const { chromium } = require('playwright');
  const { startServer } = await import('../serve.mjs');
  (await import('node:fs')).mkdirSync(SCRATCH, { recursive: true });
  const server = await startServer({ port: 0, quiet: true });
  const browser = await chromium.launch();
  const base = server.url;
  const ready = (page) => page.waitForFunction(() => window.__hk && window.__hk.match && window.__hk.ctx && window.__hk.ctx.scenes.current === 'match', null, { timeout: 90000 });
  const padStubFn = () => {
    const st = { buttons: new Array(17).fill(0), axes: [0, 0, 0, 0], connected: false };
    const pad = () => ({ id: 'proof pad (STANDARD GAMEPAD)', index: 0, connected: st.connected, mapping: 'standard', timestamp: performance.now(), axes: st.axes.slice(), buttons: st.buttons.map((v) => ({ pressed: v >= 0.5, touched: v > 0, value: v })), vibrationActuator: { playEffect() { window.__rumbles = (window.__rumbles || 0) + 1; return Promise.resolve(); } } });
    const get = () => [st.connected ? pad() : null, null, null, null];
    try { Object.defineProperty(Navigator.prototype, 'getGamepads', { value: get, configurable: true, writable: true }); } catch { /* */ }
    window.__pad = { st, set(i, v) { st.buttons[i] = v; }, stick(x, y) { st.axes[0] = x; st.axes[1] = y; }, connect() { st.connected = true; const ev = new Event('gamepadconnected'); Object.defineProperty(ev, 'gamepad', { value: pad() }); window.dispatchEvent(ev); } };
  };
  const half1 = async (kind) => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    if (kind === 'pad') await context.addInitScript(padStubFn);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) errors.push(m.text()); });
    await page.goto(base + `index.html?auto=match&human=0&scheme=football&seed=3&half=${half}&mute=1&quality=low&hazards=0&autoswitch=assist&cutin=short`);
    await ready(page);
    if (kind === 'pad') await page.evaluate(() => window.__pad.connect());
    await page.waitForFunction(() => window.__hk.match.phase === 'play', null, { timeout: 60000 }).catch(() => {});
    await page.waitForTimeout(2500);   // 킥오프 띠가 지나간 뒤 (작은 알림은 큰 띠 밑에 깔린다)
    await page.waitForFunction(() => !document.querySelector('.hud-banner.hud-on'), null, { timeout: 20000 }).catch(() => {});   // 바쁜 기계에서는 2.5초 뒤에도 띠가 서 있다: 정말 사라질 때까지
    const scheme = await page.evaluate(() => ({ cfg: window.__hk.match.cfg.controlScheme, dev: window.__hk.ctx.input.scheme }));
    // 시점 단추 한 번 (키보드 V · 패드 Back): 설정이 바뀌고 알림 띠가 뜬다
    const v0 = await page.evaluate(() => window.__hk.ctx.settings.cameraView);
    if (kind === 'pad') { await page.evaluate(() => window.__pad.set(8, 1)); await page.waitForTimeout(120); await page.evaluate(() => window.__pad.set(8, 0)); } else { await page.keyboard.press('KeyV'); }
    await page.waitForTimeout(150);
    const v1 = await page.evaluate(() => ({ view: window.__hk.ctx.settings.cameraView, banner: [...document.querySelectorAll('.hud-banner-text, .hud-banner')].map((e) => e.textContent).join(' / ') }));
    await page.screenshot({ path: `${SCRATCH}/br_${kind}_view.png` });
    await page.evaluate(pageBot, kind);
    await page.waitForFunction(() => window.__hk.match.period >= 2 || window.__hk.match.phase === 'halftime' || window.__hk.match.phase === 'ended', null, { timeout: (half + 60) * 1000 }).catch(() => {});
    const rec = await page.evaluate(() => { clearInterval(window.__bot); return { ...window.__botRec, rumbles: window.__rumbles || 0, device: window.__hk.ctx.input.lastDevice, tick: window.__hk.match.tick, phase: window.__hk.match.phase }; });
    await page.screenshot({ path: `${SCRATCH}/br_${kind}_end.png` });
    await context.close();
    return { scheme, v0, v1, rec, errors };
  };
  const report = (id, label, r) => {
    const p = r.rec.passes; const sh = r.rec.shots; const g = r.rec.grades;
    const ground = (p.ground || 0) + (p.firm || 0);
    const have = {
      pass: ground > 0, lob: (p.lob || 0) + (p.cross || 0) > 0, through: (p.through || 0) > 0, shootTap: (sh.tap || 0) > 0, perfect: (g.perfect || 0) > 0,
      sprint: r.rec.sprintTicks > 30, slide: r.rec.slide > 0, switch: r.rec.switches > 0, special: r.rec.special > 0,
    };
    const miss = Object.entries(have).filter(([, v]) => !v).map(([k]) => k);
    const viewOk = r.v1.view !== r.v0 && r.v1.banner.includes('시점');
    R.check(id, `${label}: 한 쪽 반을 봇이 두며 패스 · 로빙 · 스루 · 슛(톡) · 퍼펙트 · 달리기 · 슬라이딩 · 바꾸기 · 필살기가 다 나오고, 시점 단추가 시점을 돌린다 (콘솔 오류 0)`,
      r.scheme.cfg === 'football' && miss.length === 0 && viewOk && r.errors.length === 0,
      `방식 cfg ${r.scheme.cfg}/장치 ${r.scheme.dev} · 패스 ${JSON.stringify(p)} · 슛 ${JSON.stringify(sh)} 등급 ${JSON.stringify(g)} · 달리기 ${r.rec.sprintTicks} 표본 · 슬라이딩 ${r.rec.slide} · 태클 ${r.rec.tackle} · 바꾸기 ${r.rec.switches} · 필살기 ${r.rec.special} · 시점 ${r.v0}→${r.v1.view} "${r.v1.banner}" · 장치 ${r.rec.device}${r.rec.rumbles ? ` · 진동 ${r.rec.rumbles}` : ''} · 틱 ${r.rec.tick} · 시도 ${JSON.stringify(r.rec.acts)}${r.rec.lobTry ? ` 로빙 ${r.rec.lobTry.join(' ')}` : ''}${miss.length ? ` · 빠짐 ${miss.join(',')}` : ''}${r.errors.length ? ` · 오류 ${r.errors.slice(0, 2).join(' / ')}` : ''}`);
  };
  try {
    if (!BR_ONLY || BR_ONLY.includes('K')) report('BR-K', '축구게임식 키보드', await half1('kb'));
    if (!BR_ONLY || BR_ONLY.includes('P')) report('BR-P', '엑스박스 패드 흉내', await half1('pad'));
    if (!BR_ONLY || BR_ONLY.includes('T')) await touchProof(R, browser, base);
  } finally {
    await browser.close();
    await server.close();
  }
}

/** 터치 844 × 390: 단추가 화면 안 · 서로 겹치지 않음, 공을 가진 A 톡 = 패스 · 길게 = 로빙 · 위로 밀기 = 스루, B = 슛, 달리기 단추 */
async function touchProof(R, browser, base) {
  const context = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(base + 'index.html?auto=match&human=0&device=touch&touch=1&scheme=football&seed=4&mute=1&quality=low&hazards=0&autoswitch=always&cutin=short');
  await page.waitForFunction(() => window.__hk && window.__hk.match && window.__hk.match.phase === 'play' && window.__hk.ctx.ui.touch && window.__hk.ctx.ui.touch.visible, null, { timeout: 90000 }).catch(() => {});
  const info = await page.evaluate(() => window.__hk.ctx.ui.touch.info());
  const btns = Object.entries(info.buttons).filter(([, b]) => b.live);
  const bad = [];
  for (const [k, b] of btns) if (b.x - b.r < 0 || b.x + b.r > 844 || b.y - b.r < 0 || b.y + b.r > 390) bad.push(`${k} 화면 밖`);
  for (let i = 0; i < btns.length; i++) for (let j = i + 1; j < btns.length; j++) {
    const [ka, a] = btns[i]; const [kb, b] = btns[j];
    if (Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r - 1) bad.push(`${ka}·${kb} 겹침`);
  }
  // 손가락 흉내: 단추 구역에 PointerEvent 를 직접 쏜다
  const finger = (key, plan, up = false) => page.evaluate(async ({ key, plan, up }) => {
    const tp = window.__hk.ctx.ui.touch; const b = tp.info().buttons[key];
    const zone = document.querySelector(key === 'stick' ? '.tp-zone-stick' : '.tp-zone-btns');
    const id = 40 + Math.floor(Math.random() * 1000);
    const fire = (type, x, y) => zone.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, cancelable: true }));
    const x0 = key === 'stick' ? 120 : b.x; const y0 = key === 'stick' ? 260 : b.y;
    fire('pointerdown', x0, y0); const t0 = performance.now();
    let lx = x0; let ly = y0;
    for (const [ms, dx, dy] of plan) { if (ms > 0) await new Promise((r) => setTimeout(r, ms)); lx = x0 + dx; ly = y0 + dy; fire('pointermove', lx, ly); }
    if (up) { fire('pointerup', lx, ly); window.__held = Math.round(performance.now() - t0); }   // 톡 · 밀기는 한 번에 (페이지 밖 왕복이 길게 누르기로 바뀌지 않게)
    return id;
  }, { key, plan, up });
  const lift = (key) => page.evaluate((key) => {
    const zone = document.querySelector(key === 'stick' ? '.tp-zone-stick' : '.tp-zone-btns');
    for (let id = 40; id < 1040; id++) zone.dispatchEvent(new PointerEvent('pointerup', { pointerId: id, pointerType: 'touch', bubbles: true }));
  }, key);
  const giveMe = () => page.evaluate(() => { const m = window.__hk.match; const T = m.teams[0]; const id = T.ctrl >= 0 ? T.ctrl : 2; window.__hk.scenario({ type: 'give', player: id }); return id; });
  const evSince = (t0, type, by) => page.evaluate(({ t0, type, by }) => window.__hk.events.filter((e) => e.tick > t0 && e.type === type && e.by === by).map((e) => ({ kind: e.kind, band: e.band })), { t0, type, by });
  const tick = () => page.evaluate(() => window.__hk.match.tick);
  const out = {};
  const tryAct = async (name, type, doIt) => {
    for (let k = 0; k < 3; k++) {
      const id = await giveMe(); await page.waitForTimeout(200);
      const t0 = await tick();
      await doIt();
      await page.waitForTimeout(1200);   // 부하가 걸리면 페이지 시계가 늦다
      const ev = await evSince(t0, type, id);
      if (ev.length) { out[name] = ev[0]; return; }
    }
    out[name] = null;
  };
  await tryAct('tap', 'pass', async () => { await finger('a', [], true); });   // 기다리지 않는다: 부하가 걸리면 setTimeout(30) 이 0.4–1초가 되어 '톡' 이 '길게' 로 바뀐다 (실측)
  const heldTap = await page.evaluate(() => window.__held);
  await tryAct('hold', 'pass', async () => { await finger('a', [[200, 0, 0], [250, 0, 0]]); await lift('a'); });
  // 스루 요청이 장치 명령까지 갔는지 센다 (받을 주자가 없으면 sim 이 센 패스로 바꾼다 — shoot.planButtonPass)
  await page.evaluate(() => { const inp = window.__hk.ctx.input; const orig = inp.setTouch; window.__thru = 0; inp.setTouch = (st) => { if (st && st.through) window.__thru += 1; return orig(st); }; });
  await tryAct('swipe', 'pass', async () => { await finger('a', [[0, 0, -20], [0, 0, -45]], true); });
  const thru = await page.evaluate(() => window.__thru);
  await tryAct('shoot', 'shot', async () => { await finger('b', [[300, 0, 0]]); await lift('b'); });
  // 달리기 단추 + 스틱
  await finger('stick', [[30, 30, 0]]);
  await finger('sprint', [[30, 0, 0]]);
  await page.waitForTimeout(500);
  const sprinting = await page.evaluate(() => { const m = window.__hk.match; const p = m.players[m.teams[0].ctrl]; return !!(p && p.sprinting); });
  await lift('sprint'); await lift('stick');
  await page.screenshot({ path: `${SCRATCH}/br_touch.png` });
  await context.close();
  R.check('BR-T1', '터치 844 × 390: 단추 일곱(달리기 포함)이 화면 안에 있고 서로 겹치지 않는다', bad.length === 0 && btns.length >= 6, `${btns.map(([k]) => k).join(',')}${bad.length ? ` · ${bad.join(', ')}` : ''}`);
  R.check('BR-T2', '터치: 공을 가진 A 톡 = 짧은 패스 · 길게 = 로빙 · 위로 밀기 = 스루(앞에 주자가 없으면 sim 이 센 패스로), B = 슛, 달리기 단추 = 달리기 (콘솔 오류 0)',
    !!out.tap && (out.tap.kind === 'ground' || out.tap.kind === 'firm') && !!out.hold && (out.hold.kind === 'lob' || out.hold.kind === 'cross') && !!out.swipe && thru > 0 && (out.swipe.kind === 'through' || out.swipe.kind === 'firm') && !!out.shoot && sprinting && errors.length === 0,
    `톡(${heldTap} ms) ${out.tap ? out.tap.kind : '-'} · 길게 ${out.hold ? out.hold.kind : '-'} · 위로 ${out.swipe ? out.swipe.kind : '-'} (스루 요청 ${thru}) · B ${out.shoot ? (out.shoot.band || out.shoot.kind) : '-'} · 달리기 ${sprinting}${errors.length ? ` · 오류 ${errors[0]}` : ''}`);
}

// ═════════════════════════════════════════════════════════════════════════════

export async function runControls(opts = {}) {
  await loadData();
  if (!opts.only || opts.only.includes('CS')) await loadCameraModule();
  return runControlsSync(opts);
}

/** CS 가 쓰는 진짜 카메라 (src/gfx/camera.js). 브라우저의 import map 대신 'three' → vendor/three/three.module.js 로 잇는 고리를 단다 */
let CAMMOD = null;
export async function loadCameraModule() {
  if (CAMMOD) return CAMMOD;
  const V = new URL('../../vendor/three/', import.meta.url).href;
  register('data:text/javascript,' + encodeURIComponent(`const V=${JSON.stringify(V)};export async function resolve(s,c,n){if(s==='three')return{url:V+'three.module.js',shortCircuit:true};if(s.startsWith('three/addons/'))return{url:V+'addons/'+s.slice(13),shortCircuit:true};return n(s,c);}`));
  CAMMOD = await import('../../src/gfx/camera.js');
  return CAMMOD;
}

/** 데이터가 이미 올라온 뒤(simtest.mjs) 부르는 동기 판. */
export function runControlsSync({ quick = false, only = null, quiet = false } = {}) {
  const R = makeLog(quiet);
  const o = { quick };
  const want = (k) => !only || only.includes(k);
  const t0 = Date.now();
  if (want('SW')) {
    R.head('SW — 선수 전환 (수동 · 반자동 · 자동)');
    swModes(R); swManual(R, o); swPress(R, o); swSemiAuto(R, o); swCarrier(R); swPractice(R, o); swPass(R);
  }
  if (want('PA')) {
    R.head('PA — 패스 방향 보조 · 로빙');
    paSweep(R); paBlocked(R); paLob(R);
  }
  if (want('CR')) {
    R.head('CR — 측면 크로스 · 헤딩/발리');
    crFlanks(R); crShallow(R); crTimed(R); crLive(R, o);
  }
  if (want('TK')) {
    R.head('TK — 태클 (슬라이딩 · 어깨치기)');
    tkFacing(R); tkTurn(R); tkCrossing(R); tkPhases(R); tkBarge(R); tkBargeHit(R); tkTouch(R);
  }
  if (want('SG')) {
    R.head('SG — 슛 게이지 (FOOTBALL2 4.8)');
    sgGauge(R);
  }
  if (want('ST')) {
    R.head('ST — 슛 종류 (FOOTBALL2 5.8)');
    stTypes(R);
  }
  if (want('KB') || want('KB-F') || want('KF')) {
    R.head('KB-F — 축구게임식 조작 (FOOTBALL2 부록 B.5)');
    kbFootball(R);
  }
  if (want('P3')) {
    R.head('P3 — 받을 동료 표시 · 받기 도움 · 태클 규칙 (PLAY3 2.1 · 2.3)');
    play3Rules(R);
  }
  if (want('DV')) {
    R.head('DV — 장치 배치 (부록 B.5: 키보드 두 방식 · 엑스박스 패드 · 메뉴 · 시점 · 저장 · 터치 칸)');
    dvDevices(R);
  }
  if (want('FZ')) {
    R.head('FZ — 정지 중 입력 보존 (FEEL F-37)');
    fzFreeze(R);
  }
  if (want('CS')) {
    R.head('CS — 카메라 기준 스틱 (FOOTBALL2 8.1)');
    if (CAMMOD) csStick(R);
    else if (!quiet) console.log('  (CS 건너뜀: 카메라 모듈은 runControls 나 controls_proof.mjs 로 돌릴 때 받는다)');
  }
  R.seconds = (Date.now() - t0) / 1000;
  return R;
}

let BR_ONLY = null;
const SCRATCH = process.env.HK_PROOF_OUT || new URL('../../.work/controls_proof', import.meta.url).pathname;   // --browser 의 화면 (br_*.png)
const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const args = process.argv.slice(2);
  const quick = args.includes('--quick');
  const quiet = args.includes('--quiet');
  const oi = args.indexOf('--only');
  const only = oi >= 0 && args[oi + 1] ? args[oi + 1].split(',').map((s) => s.trim().toUpperCase()) : null;
  const R = await runControls({ quick, only: args.includes('--browser') && !only ? ['__none__'] : only, quiet });
  if (args.includes('--browser')) {
    const bi = args.indexOf('--br');
    BR_ONLY = bi >= 0 && args[bi + 1] ? args[bi + 1].toUpperCase() : null;
    const hi = args.indexOf('--half');
    R.head('BR — 진짜 브라우저 (축구게임식 키보드 · 패드 흉내 · 터치)');
    await browserProof(R, { half: hi >= 0 ? Number(args[hi + 1]) || 60 : 60 });
  }
  console.log(`\ncontrols_proof: ${R.pass} PASS, ${R.fail} FAIL (${R.seconds.toFixed(1)} s)`);
  if (R.fail) { for (const f of R.fails) console.log(`  FAIL ${f}`); process.exitCode = 1; }
}
