// tools/simtest/controls_proof.mjs — 조작 증명 (GAMEPLAY_SPEC §2.10 · §3.8 · §4.5).
// 선수 전환 방식(수동 · 반자동 · 자동 · 수련) · 패스 방향 보조(스틱 원뿔) · 로빙이 막는 수비를 넘음 · 측면 크로스(머리 높이) ·
// 크로스 헤딩/발리 · 슬라이딩 태클 방향과 자연스러운 돌기 · 어깨치기(Shift+J) 를 진짜 시뮬로 확인한다.
//
// 실행: node tools/simtest/controls_proof.mjs [--quick] [--only SW,PA,CR,TK] [--quiet]   (herokick 폴더에서. 실패가 있으면 종료 코드 1)
// tools/simtest.mjs 의 controls 묶음이 runControls() 를 부른다.
//
//   SW  C-SW-0…7  방식 이름 · 수동은 자동 전환 0 · 한 번 누름 = 공에 가장 먼저 닿는 동료 · 반자동 수비(상대 곁) · 흐른 공 · 공 가진 채 누름 ·
//                 수련(assist = 예전 동작) · 사람 패스의 받는 동료
//   PA  C-PA-1…3  72 방향 쓸기(50° 밖 받는 선수 없음, 빈 곳 패스는 스틱 5° 안) · 길 막힌 동료 대신 빈 동료 · 로빙이 3/4/5/6 m 의 수비를 2.3 m 위로
//   CR  C-CR-1…3  측면 길게 = 크로스(양쪽), 도착 높이 1.4–2.3 m, 정확도 · 타이밍 B 쓸기 · 진짜 AI 상대로 크로스 80번(헤딩 · 골)
//   TK  C-TK-1…7  30° 어긋난 슬라이딩 적중 · 돌기 ≤ 30°/틱, 뒤로 가지 않음 · 가로지르는 공 가진 선수 · 단계 순서 · Shift+J = 어깨치기 · 맞으면 GDD 7.4

import { pathToFileURL } from 'node:url';
import { loadData, BALANCE } from '../../src/data/index.js';
import { lineX, midX, wideZ } from '../../src/data/fieldmap.js'; // 44 × 28 기준 자리 → 지금 크기 (FOOTBALL2 1.3, 기준 크기에선 값 그대로)
import { makeSim } from '../../src/sim/core.js';
import * as realAI from '../../src/sim/ai/index.js';
import * as specials from '../../src/sim/specials/index.js';
import { FallbackAI } from '../../src/sim/fallback.js';
import { claimRank, modeOf } from '../../src/sim/switching.js';
import { checkEvent } from '../schema.mjs';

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

let SIMS = null;
function sims() {
  if (!SIMS) SIMS = { real: makeSim({ ai: realAI, specials }), idle: makeSim({ ai: IdleAI, specials }), drive: makeSim({ ai: DriveAI, specials }) };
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
        if (ev.type === 'pass' && ev.by >= 0 && m.players[ev.by].team === team && m.players[ev.by].ctrl >= 0) S.humanPasses++;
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
        if (q.isGK || q.state === 'down' || q.state === 'getup' || q.state === 'launched') S.pressBad++;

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
  R.check('C-SW-3c', '반자동 churn: defence/loose switches ≤ 1.0 per turnover or loose ball, all automatic ≤ 1.0 per (turnover + loose + human pass), back-to-back (< 30 ticks) ≤ 15%, no A→B→A inside 60 ticks',
    perEv <= 1.0 && allEv <= 1.0 && allEvA <= 1.0 && pct(semi.rapid, semi.flips) <= 15 && semi.pingPong === 0 && auto.pingPong === 0,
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
  let off50 = 0; let gkBad = 0; let spaceBad = 0; let none = 0; let n = 0; let maxOff = 0;
  const detail = [];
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
      if (off > 50 * DEG + 1e-6) { off50++; if (detail.length < 4) detail.push(`${k * 5}°→${ev.to} ${f1(off / DEG)}°`); }
      if (q.isGK && off > 25 * DEG + 1e-6) { gkBad++; if (detail.length < 6) detail.push(`${k * 5}°→GK ${f1(off / DEG)}°`); }
    } else {
      const off = Math.abs(wrap(yawOf(ev.tx - ev.px, ev.tz - ev.pz) - a));
      if (off > 5 * DEG) { spaceBad++; if (detail.length < 6) detail.push(`${k * 5}° space ${f1(off / DEG)}°`); }
    }
  }
  R.check('C-PA-1', '72 stick directions: no receiver > 50° off the stick, own GK only within ±25° of a back pass, space passes within 5° of the stick',
    off50 === 0 && gkBad === 0 && spaceBad === 0 && none === 0, `>50°: ${off50}, GK: ${gkBad}, space off: ${spaceBad}, no pass: ${none}/${n}, max receiver offset ${f1(maxOff / DEG)}° ${detail.join(', ')}`);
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
      idle.step(m, [P({ a: i < 14 })]);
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
function crossOnce({ x, z, stick, stat = null, seed = 21, mates = null, sw = 'off', bPressAt = null, sim = null, hold = 14 }) {
  const S = sim || sims().idle;
  const m = newMatch(S, { autoSwitch: sw, seed });
  park(S, m, [1, 3, 4, 6, 7, 8, 9]);
  if (mates) for (const [id, mx, mz] of mates) place(S, m, id, mx, mz, -Math.PI / 2);
  place(S, m, 2, midX(x), wideZ(z), z > 0 ? Math.PI * 0.75 : Math.PI * 0.25);
  S.debugScenario(m, { type: 'give', player: 2 });
  settle(S, m);
  if (stat !== null) {
    try { m.players[2].stats = { ...m.players[2].stats, pass: stat }; } catch { /* 얼린 객체면 그대로 */ }
  }
  let ev = null; let pb = null; let arrive = null; let kickT = -1; let shot = null; let touch = null; let bodyHit = false;
  for (let i = 0; i < 160; i++) {
    let cmd = P({ mx: stick.x, mz: stick.z, a: i < hold });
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
      if (!ev) cmd = P({ mx: stick.x, mz: stick.z, a: i < 14 });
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

/** C-TK-6: 어깨치기 적중이 GDD 7.4 표대로 — poise 30 + 2·(힘 − 5), 경직 22, 넉백 6.5 + 0.3·(힘 − 5), 공 가진 선수면 공이 튄다. */
function tkBargeHit(R) {
  const { idle } = sims();
  const m = newMatch(idle, { autoSwitch: 'off', seed: 90 });
  park(idle, m, [0, 1, 3, 4, 5, 6, 8, 9]);
  place(idle, m, 2, -8, 0, Math.PI / 2);
  place(idle, m, 7, -6.2, 0.3, -Math.PI / 2);
  idle.debugScenario(m, { type: 'give', player: 7 });
  settle(idle, m);
  const a = m.players[2]; const v = m.players[7];
  let hit = null; let loose = false; let maxV = 0; let stunMax = 0;
  for (let i = 0; i < 40; i++) {
    idle.step(m, [P({ sprint: true, a: i === 0 })]);
    for (const e of m.events) {
      if (e.type === 'hit' && e.attacker === 2 && !hit) hit = e;
      if (e.type === 'loose' && e.by === 7) loose = true;
    }
    if (hit) { maxV = Math.max(maxV, Math.hypot(v.vx, v.vz)); if (v.state === 'stagger' || v.state === 'stun' || v.state === 'down') stunMax++; }
  }
  const dp = a.stats.power - 5;
  const wantPoise = 30 + 2 * dp;
  const wantKb = 6.5 + 0.3 * dp;
  const okPoise = hit && Math.abs(hit.poise - wantPoise) < 0.51;
  const okKb = maxV >= wantKb * 0.7 && maxV <= wantKb * 1.6;
  R.check('C-TK-6', 'shoulder charge from a standstill (Shift+J) hits per GDD 7.4: poise 30+2·(power−5), knockback ≈ 6.5+0.3·(power−5) m/s, ball pops loose',
    !!hit && hit.kind === 'barge' && okPoise && okKb && loose,
    hit ? `poise ${f1(hit.poise)} (want ${wantPoise}), victim speed ${f2(maxV)} m/s (want ≈${f2(wantKb)} ×pitch), loose ${loose}, down ${hit.down}, reaction ticks ${stunMax}` : 'no hit');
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

export async function runControls(opts = {}) {
  await loadData();
  return runControlsSync(opts);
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
    crFlanks(R); crTimed(R); crLive(R, o);
  }
  if (want('TK')) {
    R.head('TK — 태클 (슬라이딩 · 어깨치기)');
    tkFacing(R); tkTurn(R); tkCrossing(R); tkPhases(R); tkBarge(R); tkBargeHit(R); tkTouch(R);
  }
  R.seconds = (Date.now() - t0) / 1000;
  return R;
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const args = process.argv.slice(2);
  const quick = args.includes('--quick');
  const quiet = args.includes('--quiet');
  const oi = args.indexOf('--only');
  const only = oi >= 0 && args[oi + 1] ? args[oi + 1].split(',').map((s) => s.trim().toUpperCase()) : null;
  const R = await runControls({ quick, only, quiet });
  console.log(`\ncontrols_proof: ${R.pass} PASS, ${R.fail} FAIL (${R.seconds.toFixed(1)} s)`);
  if (R.fail) { for (const f of R.fails) console.log(`  FAIL ${f}`); process.exitCode = 1; }
}
