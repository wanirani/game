// 필살기를 틱으로 재는 검사 (PLAY3_SPEC 3.2 의 E1–E4 · E13 · E14 와 F13). 그림 없이 진짜 시뮬(진짜 AI + 진짜 필살기)만 돌린다.
// 실행: node tools/simtest/flight_ticks.mjs [--seeds 3] [--only flight|setting|fair|skip|duel|chain|loop|result|once] [--id <필살기>] [--json 파일] [-v]
//
// 전의 F1–F4 · F16 은 모두 통과했는데도 사람 눈에는 휙휙 지나갔다. 가운데 값 45틱에, 비행 중간의 컷인과 만남 앞의 빠른 구간을 봐주었기 때문이다.
// 그래서 더 높고 더 엄한 문으로 바꾸었다: 가운데 값 대신 필살기마다의 최솟값, 비행 중의 큰 그림 0, 맞서는 슛은 따로, 결과를 보는 시간까지.
//   flight  필살 슛 32종 + 궁극기 8종 × 씨앗 × (처음 · 다시) × (혼자 · 상대 골키퍼도 필살). 문은 골라인까지 14 m 에서 잰다. 11 m 와 18 m 는 옆에 적는다 (--far 0 이면 뺀다).
//           E1 발사부터 만남까지 공이 보이는 실제 틱, E2 끊김 없이 보이는 가장 긴 토막, E3 그 사이에 끼어든 큰 그림, E4 30틱보다 짧은 그림,
//           E13 컷인부터 판정까지, E 결과 = 판정 뒤 아주 느린 틱. 공이 보이는지는 여기서 '숨지 않음' 까지만 안다 — 가려짐과 크기는 그림 쪽 도구의 일이다.
//   setting '필살 슛 보여 주기' 길게 · 보통 · 짧게와 '컷인' 전부 · 짧게 · 끔이 뜻대로 달라지는가
//   fair    사람이 골키퍼: 고리가 딱 맞을 때 누르면 perfect 인가, 고리가 가리킨 때가 흔들리지 않는가, 연타가 셈에 들어가는가
//   skip    아무 단추로 결과를 건너뛴다: 보인 지 30틱 앞에서는 안 되고, 비행과 만남은 절대 짧아지지 않는다
//   duel    필살 돌파 대 필살 수비: 큰 그림(처음만) > 맞붙은 채 멈춤 > 승자 한 번
//   chain   컴퓨터끼리의 온 경기: 앞 필살기의 결과를 다 보기 전에 새 필살기가 시작되지 않는다
//   loop    core/loop.js: 필살기 동안 한 그림에 2틱까지만
//   result  필살 수비 32종 · 세이브 8종 × 씨앗. F13 준비 동작이 시작된 뒤 90틱 안에 specialResult 가 정확히 한 번, victim 은 상대.
//           수비는 사람이 조종하는 선수가 공 가진 컴퓨터에게 쓴다 (씨앗마다 3 · 5 · 7 m). 빗나간 것도 실패로 센다.
//   once    필살기 104종 × 씨앗을 하나씩 쓰고, 컴퓨터끼리의 온 경기 8판도 돌린다. 필살기 하나(컷인 하나)에 specialResult 가 정확히 한 번.

import { writeFileSync } from 'node:fs';
import { loadData, listTeams, resolveTeam, heroSpecials, getSpecial, BALANCE } from '../../src/data/index.js';
import { makeSim } from '../../src/sim/core.js';
import * as ai from '../../src/sim/ai/index.js';
import * as specials from '../../src/sim/specials/index.js';
import { knockdown } from '../../src/sim/players.js';

await loadData();
const sim = makeSim({ ai, specials });
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf(`--${k}`); return i < 0 ? d : argv[i + 1]; };
const SEEDS = Math.max(1, +opt('seeds', 3) || 3);
const ONLY = opt('only', '');
const ID = opt('id', '');
const VERBOSE = argv.includes('-v');
const L = BALANCE.field.halfLength;
const TEAMS = listTeams().map((t) => t.id);
const NEUTRAL = sim.neutralInput();
const RESULT_WITHIN = 90;
const SPOTS = [[14, 0], [14, 4], [14, -5], [14, 2], [14, -2]];     // [골라인까지, z]
const FAR = opt('far', '1') === '0' ? [] : [[11, 4], [18, -5]];
const GAPS = [3, 5, 7, 4, 6];                                      // 수비: 공 가진 상대까지

const quant = (a, p) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : NaN; };
const sec = (t) => (t / 60).toFixed(2);

function catalogue() {
  const out = [];
  for (const team of TEAMS) {
    const T = resolveTeam(team);
    for (const sl of T.slots) { const h = heroSpecials(sl.heroId); for (const k in h) if (h[k] && k !== 'ultimate') out.push({ id: h[k].id, kind: h[k].kind, hero: sl.heroId, team }); }
    if (T.ultimate) out.push({ id: T.ultimate, kind: 'ultimate', team });
  }
  return out.filter((c, i) => out.findIndex((d) => d.id === c.id) === i && (!ID || c.id === ID));
}

function newMatch(c, seed, screen, human, scheme = null) {
  const away = TEAMS[(TEAMS.indexOf(c.team) + 1 + seed) % TEAMS.length];
  const m = sim.createMatch({
    home: c.team, away: away === c.team ? TEAMS[(TEAMS.indexOf(c.team) + 1) % TEAMS.length] : away, pitch: 'grass', seed: 4000 + seed * 977, headless: !screen, debug: true,
    humans: human ? [{ team: 0, device: 'script' }] : [], ...(scheme ? { controlScheme: scheme } : {}), options: screen ? { cutin: 'full', intro: false, replay: 'off', autoSwitch: 'off' } : { autoSwitch: 'off' },
  });
  for (let i = 0; i < 1500 && m.phase !== 'play'; i++) step(m);
  return m;
}
const step = (m) => sim.step(m, m.teams[0].human >= 0 ? [NEUTRAL] : []);

const fails = [];
const gates = [];
function gate(id, what, value, ok, need, n) { gates.push({ id, what, value, ok, need, n }); console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${id}  ${what}: ${value} (기준 ${need}, n ${n})`); if (!ok) fails.push(id); }

// ── 비행 ──────────────────────────────────────────────────────────────────────

const SHOW = BALANCE.special.flight;
const FACE = 30;                                                   // 그림 한 장이 서 있어야 하는 틱

/** 필살 슛 한 번: 컷인부터 결과의 느린 화면이 끝날 때까지. foe = 상대 골키퍼의 기력이 늘 차 있다. */
function flightOnce(m, c, spot, foe) {
  for (const p of m.players) p.ki = 0;
  const owner = m.players.find((p) => p.team === 0 && (c.kind === 'ultimate' ? p.isCaptain : p.heroId === c.hero));
  const gk = m.players.find((p) => p.team === 1 && p.isGK);
  sim.debugScenario(m, { type: 'special', id: c.id });
  sim.debugScenario(m, { type: 'place', player: owner.id, x: (L - spot[0]) * m.teams[0].dir, z: spot[1], yaw: (Math.PI / 2) * m.teams[0].dir });
  const R = { id: c.id, kind: c.kind, arch: getSpecial(c.id).archetype, dist: spot[0], foe, vis: 0, run: 0, vmax: 0, fly: 0, cuts: 0, faces: [], split: 0, mash: 0, band: 0, answered: false, slow: 0 };
  let cut = -1; let rel = -1; let end = -1; let res = -1; let run = 0; let px = 0; let py = 0; let pz = 0; let on = null;
  for (let t = 0; t < 1500; t++) {
    if (foe) gk.ki = 100;
    step(m);
    const b = m.ball;
    for (const e of m.events) {
      if (e.type === 'special' && e.id === c.id && e.phase === 'cutin' && cut < 0) { cut = t; R.cut = e.len; R.faces.push(e.len); on = m.cine; }
      if (e.type === 'special' && e.phase === 'cutin' && e.id !== c.id && rel >= 0 && end < 0) R.band = e.band || 0;
      if (e.type === 'flight' && e.id === c.id) { if (e.phase === 'start') { rel = t; R.told = e.ticks; } if (e.phase === 'end') end = t; }
      if (e.type === 'clash' && e.stage === 'start' && e.shotId === c.id) { on = m.cine; R.answered = e.struggle; R.split = e.split; R.mash = e.struggle ? e.len - e.split : 0; if (e.split) R.faces.push(e.split); }
      if (e.type === 'clash' && e.stage === 'result' && e.shotId === c.id) R.total = t - cut;      // 판정이 난 틱: 결과 글자가 뜬다
      if (e.type === 'specialResult' && e.id === c.id && e.by === owner.id && res < 0) { res = t; R.result = e.result; R.total = R.total || t - cut; }
    }
    if (m.cine && m.cine !== on && m.cine.len > 0) {
      on = m.cine;
      if (rel >= 0 && end < 0) R.cuts++;                             // 비행을 끊은 큰 그림
      if (m.cine.kind === 'cutin') R.faces.push(m.cine.len);
    }
    if (rel >= 0 && end < 0 && t > rel) {
      R.fly++;
      R.vmax = Math.max(R.vmax, (Math.hypot(b.x - px, b.y - py, b.z - pz) * 60) / Math.max(0.05, m.time.scale));
      if (!b.hidden) { R.vis++; run++; R.run = Math.max(R.run, run); } else run = 0;
    }
    px = b.x; py = b.y; pz = b.z;
    if (res >= 0 && !(m.cine && m.cine.kind === 'timestop')) {
      if (m.time.hitStop > 0 || m.time.scale <= SHOW.blockSlow + 1e-9) R.slow++;
      else if (t > res + 2) { return cut < 0 || rel < 0 ? null : R; }
      if (m.phase !== 'play') { R.goal = true; return cut < 0 || rel < 0 ? null : R; }     // 골 장면이 이어받는다
    }
    if (m.phase === 'ended') return null;
  }
  return null;
}

function flightPart(list) {
  console.log(`\n■ 비행 — 필살 슛 ${list.filter((c) => c.kind === 'shot').length}종 + 궁극기 ${list.filter((c) => c.kind === 'ultimate').length}종 × 씨앗 ${SEEDS} × (처음 · 다시) × (혼자 · 상대 골키퍼도 필살)`);
  const rows = []; const lost = [];
  const spots = [...Array.from({ length: SEEDS }, (_, s) => SPOTS[s % SPOTS.length]), ...FAR];
  for (const c of list) for (let s = 0; s < spots.length; s++) for (const foe of [false, true]) {
    const m = newMatch(c, s, true, false);
    for (const again of [false, true]) {
      const r = flightOnce(m, c, spots[s], foe);
      if (!r) { lost.push(`${c.id}/${s}${foe ? ' 맞섬' : ''}${again ? ' 다시' : ''}`); break; }
      r.again = again; rows.push(r);
      for (const p of m.players) p.ki = 0;
      for (let t = 0; t < 1500 && (m.phase !== 'play' || m.spx.live.length || m.cine); t++) step(m);
    }
  }
  const at = rows.filter((r) => r.dist === SPOTS[0][0]);
  if (VERBOSE) for (const r of at) console.log(`    ${r.id.padEnd(26)} ${r.arch.padEnd(8)} ${r.answered ? '맞섬' : '혼자'} ${r.again ? '다시' : '처음'} 보임 ${r.vis} 이어짐 ${r.run} 띠 ${r.band} 반반 ${r.split} 연타 ${r.mash} 판정까지 ${sec(r.total)}s 결과 ${r.slow} ${r.result}`);
  const span = (a) => `${Math.min(...a)} / ${quant(a, 0.5)} / ${Math.max(...a)}`;
  const arch = {};
  for (const r of rows) (arch[r.arch] ||= []).push(r);
  for (const k in arch) { const a = arch[k]; console.log(`    ${k.padEnd(8)} n ${String(a.length).padStart(3)} · 보이는 틱 ${span(a.map((r) => r.vis))} · 이어진 토막 ${span(a.map((r) => r.run))} · 가장 빠름 ${Math.max(...a.map((r) => r.vmax)).toFixed(1)} m/s`); }
  for (const [x] of FAR) { const a = rows.filter((r) => r.dist === x); if (a.length) console.log(`    참고 ${x} m: 보이는 틱 ${span(a.map((r) => r.vis))} · 컷인부터 판정까지 가장 긴 것 ${sec(Math.max(...a.map((r) => r.total)))}s (n ${a.length})`); }
  if (lost.length) console.log(`    재지 못한 것 ${lost.length}: ${lost.join(' · ')}`);
  const n = at.length;
  const least = (k, f = () => true) => at.filter(f).reduce((b, r) => (!b || r[k] < b[k] ? r : b), null);
  const v = least('vis');
  gate('E1', `비행에서 공이 보이는 실제 틱의 최솟값 (${v.id}, 가운데 값 ${quant(at.map((r) => r.vis), 0.5)})`, v.vis, v.vis >= 84, '≥ 84', n);
  const w = least('run', (r) => r.arch !== 'vanish');
  gate('E2', `끊김 없이 보이는 가장 긴 토막의 최솟값 (${w.id}, 사라지는 슛은 뺀다)`, w.run, w.run >= 84, '≥ 84', at.filter((r) => r.arch !== 'vanish').length);
  const cuts = at.reduce((a, r) => a + r.cuts, 0);
  gate('E3', `발사부터 만남까지 끼어든 큰 그림 (맞선 슛 ${at.filter((r) => r.answered).length}번)`, cuts, cuts === 0, '0', n);
  const faces = rows.flatMap((r) => r.faces);
  gate('E4', `가장 짧은 큰 그림(컷인 · 반반 그림)의 틱`, Math.min(...faces), Math.min(...faces) >= FACE, `≥ ${FACE}`, faces.length);
  const sh = (foe, again) => (r) => r.kind === 'shot' && r.answered === foe && r.again === again;
  const ult = (foe) => (r) => r.kind === 'ultimate' && r.answered === foe;
  // 너무 길어져도 안 된다. 가운데 값의 문에 0.2초를 더한 것이 최댓값의 문 — 사라지는 슛은 공이 숨은 틱만큼 더 걸린다
  for (const [k, what, f, max] of [['E13 혼자 처음', '필살 슛', sh(false, false), 3.8], ['E13 혼자 다시', '필살 슛', sh(false, true), 3.5], ['E13 맞섬 처음', '필살 슛', sh(true, false), 5.0], ['E13 맞섬 다시', '필살 슛', sh(true, true), 4.1], ['E13 궁극기 혼자', '궁극기', ult(false), 5.4], ['E13 궁극기 맞섬', '궁극기', ult(true), 6.7]]) {
    const a = at.filter(f).map((r) => r.total); const top = +(max + 0.2).toFixed(1);
    if (a.length) gate(k, `${what} 컷인부터 판정까지 (최소 / 가운데 / 최대)`, `${sec(Math.min(...a))} / ${sec(quant(a, 0.5))} / ${sec(Math.max(...a))}s`, quant(a, 0.5) / 60 <= max && Math.max(...a) / 60 <= top + 1e-9, `가운데 ≤ ${max}s, 최대 ≤ ${top}s`, a.length);
  }
  const kept = at.filter((r) => r.result !== 'goal');
  if (kept.length) gate('E 결과', '막힌 슛: 판정 뒤 멈춤과 느린 화면의 최솟값', Math.min(...kept.map((r) => r.slow)), Math.min(...kept.map((r) => r.slow)) >= 60, '≥ 60', kept.length);
  const both = at.filter((r) => r.answered);
  if (both.length) {
    const first = both.filter((r) => !r.again);
    gate('E 만남', '필살 대 필살: 처음은 반반 그림 + 연타, 다시는 연타만', `반반 ${span(first.map((r) => r.split))} · 연타 ${span(both.map((r) => r.mash))}`,
      first.every((r) => r.split === SHOW.split.normal) && both.every((r) => r.mash === BALANCE.special.clash.struggleTicks + BALANCE.special.clash.settleTicks) && both.filter((r) => r.again).every((r) => r.split === 0), `${SHOW.split.normal} · ${BALANCE.special.clash.struggleTicks} + 멈춘 막대 ${BALANCE.special.clash.settleTicks} · 다시 0`, both.length);
  }
  return rows;
}

// ── 설정 ──────────────────────────────────────────────────────────────────────

function settingPart(list) {
  console.log('\n■ 설정 — 필살 슛 보여 주기 · 컷인');
  const pick = ['blast', 'curve', 'giant', 'drop'].map((a) => list.find((c) => c.kind === 'shot' && getSpecial(c.id).archetype === a)).filter(Boolean);
  const run = (o) => pick.map((c) => {
    const m = newMatch(c, 0, true, false); Object.assign(m.cfg.options, o);
    return flightOnce(m, c, SPOTS[0], true);
  }).filter(Boolean);
  const vis = {}; const split = {}; const n = {};
  for (const k of ['long', 'normal', 'short']) { const a = run({ flightSlow: k }); vis[k] = Math.min(...a.map((r) => r.vis)); split[k] = quant(a.filter((r) => r.answered).map((r) => r.split), 0.5); n[k] = a.length; }
  gate('설정 비행', '길게 / 보통 / 짧게의 보이는 틱', `${vis.long} / ${vis.normal} / ${vis.short}`, vis.long >= 110 && vis.normal >= 84 && vis.short >= 55 && vis.short < vis.normal && vis.normal < vis.long, '≥ 110 / 84 / 55', n.normal);
  const cs = {};
  for (const k of ['full', 'short', 'off']) { const a = run({ cutin: k }).filter((r) => r.answered); cs[k] = [quant(a.map((r) => r.cut), 0.5), quant(a.map((r) => r.split), 0.5), Math.min(...a.map((r) => r.vis))]; }
  gate('설정 컷인', '전부 / 짧게 / 끔의 컷인 · 반반 그림 틱 (비행은 그대로)', `${cs.full.slice(0, 2)} / ${cs.short.slice(0, 2)} / ${cs.off.slice(0, 2)}`,
    cs.full[0] > cs.short[0] && cs.off[0] <= BALANCE.special.cutin.off && cs.full[1] === SHOW.split.normal && cs.short[1] === SHOW.split.short && cs.off[1] === 0 && Math.min(cs.full[2], cs.short[2], cs.off[2]) >= 84, '줄어들고, 끄면 숨 한 번(6) · 0', pick.length);
}

// ── 사람이 골키퍼일 때 ─────────────────────────────────────────────────────────

/** 상대가 필살 슛을 쏜다. off = 딱 맞는 때에서 몇 세계 틱 뒤에 누르나 (null = 안 누름), hz = 만난 뒤 1초에 몇 번 연타하나. */
function keeperOnce(c, s, off, hz) {
  const away = TEAMS[(TEAMS.indexOf(c.team) + 1 + s) % TEAMS.length];
  const m = sim.createMatch({ home: c.team, away: away === c.team ? TEAMS[(TEAMS.indexOf(c.team) + 1) % TEAMS.length] : away, pitch: 'grass', seed: 700 + s * 31, headless: false, debug: true, humans: [{ team: 1, device: 'script' }], options: { cutin: 'full', intro: false, replay: 'off', autoSwitch: 'off' } });
  for (let i = 0; i < 1500 && m.phase !== 'play'; i++) sim.step(m, [NEUTRAL]);
  const o = m.players.find((p) => p.team === 0 && p.heroId === c.hero); const gk = m.players.find((p) => p.team === 1 && p.isGK);
  for (const p of m.players) p.ki = 0;
  sim.debugScenario(m, { type: 'special', id: c.id });
  sim.debugScenario(m, { type: 'place', player: o.id, x: (L - [14, 10, 20][s % 3]) * m.teams[0].dir, z: 3, yaw: (Math.PI / 2) * m.teams[0].dir });
  const R = { grade: null, ideals: [], meet: -1, mash: 0 }; let from = -1;
  for (let t = 0; t < 1200; t++) {
    gk.ki = 100; const pr = m.prompt; let inp = NEUTRAL;
    if (off !== null && pr && pr.kind === 'special' && pr.pressed < 0 && m.simTick - pr.ideal >= off - 1) inp = { ...NEUTRAL, s: true };
    if (from >= 0 && hz && (t - from) % Math.round(60 / hz) === 0) inp = { ...NEUTRAL, s: true };
    sim.step(m, [inp]);
    if (m.prompt && m.prompt.kind === 'special' && m.prompt.pressed < 0) R.ideals.push([t, t + m.prompt.ideal - m.simTick]);
    if (m.clash && m.clash.mash) R.mash = m.clash.mash[1];
    for (const e of m.events) {
      if (e.type === 'gkPrompt' && e.stage === 'press') R.grade = e.grade;
      if (e.type === 'clash' && e.stage === 'start') { R.meet = t; if (e.struggle) from = t; }
      if (e.type === 'clash' && e.stage === 'result') { R.result = e.result; return R; }
    }
  }
  return R;
}

function fairPart(list) {
  console.log('\n■ 공평 — 사람이 골키퍼로 누르고 연타한다');
  const shots = list.filter((c) => c.kind === 'shot'); const early = BALANCE.special.gkPrompt.early;
  let perfect = 0; let n = 0; const err = [];
  for (const [i, c] of shots.entries()) {
    const r = keeperOnce(c, i, 0, 0); n++; if (r.grade === 'perfect') perfect++;
    const w = keeperOnce(c, i, null, 0);
    for (const back of [45, 30, 15]) { const f = w.ideals.find((x) => x[0] === w.meet - back - early); if (f) err.push(Math.abs(f[1] - (w.meet - early))); }
  }
  gate('누름', '고리가 딱 맞는 틱에 누른 것이 perfect', `${perfect}/${n}`, perfect === n, '100%', n);
  gate('고리', '만남 45 · 30 · 15틱 앞에서 고리가 가리킨 때의 틀림 (95 %)', `${quant(err, 0.95)}틱`, quant(err, 0.95) <= 3, '≤ 3틱', err.length);
  const count = (hz) => { const a = shots.slice(0, 16).map((c, i) => keeperOnce(c, i, 0, hz)).filter((r) => r.mash > 0).map((r) => r.mash); return a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0; };
  const five = count(5); const eight = count(8);
  gate('연타', '1초에 5번 / 8번 누른 것이 셈에 든 값', `${five.toFixed(1)} / ${eight.toFixed(1)}`, five >= 4 && eight >= 6, '≥ 4 / 6 (전과 같거나 낫게)', 32);
}

// ── 결과 건너뛰기 ──────────────────────────────────────────────────────────────

function skipPart(list) {
  console.log('\n■ 건너뛰기 — 내내 단추를 두드리는 사람과 가만히 있는 사람');
  // 조작 방식 둘 다: 축구게임식(기본)은 a · b 를 선수 바꾸기 · 타격으로 풀어 버리므로, 누름을 hold 로만 세면 그 방식에서 아무것도 건너뛰지 못한다
  const one = (c, s, press, scheme) => {
    const m = newMatch(c, s, true, true, scheme); for (const p of m.players) p.ki = 0;
    const o = m.players.find((p) => p.team === 0 && p.heroId === c.hero);
    sim.debugScenario(m, { type: 'special', id: c.id });
    sim.debugScenario(m, { type: 'place', player: o.id, x: (L - 14) * m.teams[0].dir, z: SPOTS[s][1], yaw: (Math.PI / 2) * m.teams[0].dir });
    let rel = -1; let meet = -1; let res = -1; let slow = 0; let held = false;
    for (let t = 0; t < 1200; t++) {
      // 두드림: 비행과 만남 내내 6틱마다. 결과에서는 press 틱째에 한 번
      const tap = press >= 0 && (res < 0 ? t % 6 === 0 : t - res === press);
      sim.step(m, [tap && !held ? { ...NEUTRAL, b: true } : NEUTRAL]); held = tap;
      for (const e of m.events) {
        if (e.type === 'flight' && e.phase === 'start') rel = t;
        if (e.type === 'clash' && e.stage === 'start') meet = t;
        if (e.type === 'specialResult' && e.id === c.id && res < 0) { res = t; if (e.result === 'goal') return null; }
      }
      if (res >= 0 && t > res) { if (m.time.hitStop > 0 || m.time.scale <= SHOW.blockSlow + 1e-9) slow++; else return { fly: meet - rel, clash: res - meet, slow }; }
    }
    return null;
  };
  const shots = list.filter((c) => c.kind === 'shot').slice(0, 14); let n = 0; let same = 0; let kept = 0; let early = 0; let late = 0;
  for (const scheme of ['football', 'classic']) for (const c of shots) {
    const a = one(c, 0, -1, scheme); const b = one(c, 0, 20, scheme); const d = one(c, 0, 40, scheme);
    if (!a || !b || !d) continue;
    n++; if (a.fly === b.fly && a.clash === b.clash) same++;
    if (b.slow >= a.slow - 1) early++; if (d.slow <= 40 + SHOW.skipBack + 1 && d.slow <= b.slow - 10 && d.slow >= 30) late++; kept = a.slow;
  }
  gate('건너뛰기 비행', '두드려도 비행과 만남의 길이가 그대로', `${same}/${n}`, n > 0 && same === n, '100%', n);
  gate('건너뛰기 결과', `결과 20틱째의 누름은 그대로(${kept}틱), 40틱째의 누름은 ${SHOW.skipBack}틱 안에 끝낸다 (그동안 카메라가 돌아온다)`, `${early}/${n} · ${late}/${n}`, n > 0 && early === n && late === n, '100%', n);
}

// ── 맞대결 ────────────────────────────────────────────────────────────────────

function duelPart(list) {
  console.log('\n■ 맞대결 — 필살 돌파 대 필살 수비');
  const drib = list.filter((c) => c.kind === 'dribble' && ['dash', 'whirl', 'ride'].includes(getSpecial(c.id).archetype));
  const rows = []; const hits = []; let words = 0;
  for (const [i, c] of drib.entries()) for (let s = 0; s < 4; s++) {                 // 2 · 3 = 닿은 바로 그 틱에 돌파한 쪽 · 막은 쪽이 다른 선수에게 맞아 쓰러진다
    const m = newMatch(c, s + i, true, false); for (const p of m.players) p.ki = 0;
    const foe = m.players.find((p) => p.team === 1 && p.d.sp.defense && ['shock', 'rush', 'wall', 'pull'].includes(getSpecial(p.d.sp.defense).archetype));
    if (!foe) continue;
    const o = m.players.find((p) => p.team === 0 && p.heroId === c.hero); const dir = m.teams[0].dir;
    sim.debugScenario(m, { type: 'special', id: c.id });
    for (const q of m.players) if (q.id !== o.id && q.id !== foe.id) sim.debugScenario(m, { type: 'place', player: q.id, x: q.x, z: (q.z < 0 ? -1 : 1) * 11, yaw: q.yaw });
    sim.debugScenario(m, { type: 'place', player: foe.id, x: 4 * dir, z: 0, yaw: (-Math.PI / 2) * dir });
    const D = { split: 0, len: 0, result: 0, after: 0, t0: -1, t1: -1 }; let asked = false; let hit = s < 2;
    for (let t = 0; t < 700; t++) {
      if (!asked && m.spx.live.some((r) => r.by === o.id && r.kind === 'dribble')) { foe.ki = 100; sim.debugScenario(m, { type: 'place', player: foe.id, x: o.x + 3.4 * dir, z: o.z, yaw: (-Math.PI / 2) * dir }); m.core.dbgSpecial = { player: foe.id, kind: 'defense' }; m.spx.lock = null; asked = true; }
      step(m);
      if (!hit && [m.cine, ...m.cineQ].some((k) => k && k.kind === 'duel' && k.t === 0)) { hit = true; knockdown(m, m.players[s === 2 ? o.id : foe.id], { ticks: 60, by: -1 }); }
      for (const e of m.events) { if (e.type === 'duel' && e.stage === 'start') { D.t0 = t; D.len = e.len; D.split = e.split; } if (e.type === 'duel' && e.stage === 'result') { D.t1 = t; D.result++; D.winner = e.winner; } }
      if (D.t1 >= 0) { if (m.time.scale <= BALANCE.special.duel.slow + 1e-9) D.after++; else if (t > D.t1 + 2) break; }
    }
    if (D.t0 >= 0 && s >= 2) { hits.push(D.result === 1 && (D.winner === (s === 2 ? 'def' : 'atk') || (s === 3 && getSpecial(foe.d.sp.defense).archetype === 'wall'))); continue; }    // 방벽은 세운 선수가 쓰러져도 서 있으므로 힘으로 겨룬다
    if (D.t0 >= 0) { rows.push(D); if (D.result === 1) words++; }
  }
  if (!rows.length) { gate('맞대결', '재지 못했다', 0, false, '> 0', 0); return rows; }
  const h = BALANCE.special.duel.holdTicks;
  gate('맞대결 맞음', '닿은 틱에 한쪽이 다른 선수에게 맞아 쓰러져도 승부는 한 번, 서 있는 쪽이 이긴다', `${hits.filter(Boolean).length}/${hits.length}`, hits.length > 0 && hits.every(Boolean), '100%', hits.length);
  gate('맞대결', `닿으면 멈춰서 보여 주고(반반 그림 0 또는 ${SHOW.split.normal} + 멈춤 ${h}), 승부는 한 번`, `${words}/${rows.length} · 멈춤 ${[...new Set(rows.map((r) => r.len))].join(', ')}틱 · 결과 뒤 느린 틱 최소 ${Math.min(...rows.map((r) => r.after))} · 돌파 승 ${rows.filter((r) => r.winner === 'atk').length}`,
    words === rows.length && rows.every((r) => r.len === r.split + h && r.t1 - r.t0 >= r.len && [0, SHOW.split.normal].includes(r.split) && r.after >= 30), '100% · 느린 틱 ≥ 30', rows.length);
  return rows;
}

// ── 이어서 쓰기 ────────────────────────────────────────────────────────────────

function chainPart() {
  console.log('\n■ 이어서 쓰기 — 컴퓨터끼리의 온 경기 6판');
  const C = BALANCE.special.calm; let n = 0; const bad = []; const gaps = [[], []]; let over = 0;
  for (let i = 0; i < 6; i++) {
    const m = sim.createMatch({ home: TEAMS[i % TEAMS.length], away: TEAMS[(i + 3) % TEAMS.length], pitch: 'grass', seed: 5200 + i * 37, headless: true, halfSeconds: 120, humans: [] });
    let at = -1e9; const own = [-1e9, -1e9]; let live = []; let phase = '';
    for (let t = 0; t < 60000 && m.phase !== 'ended'; t++) {
      sim.step(m, []);
      if (m.phase !== phase) { phase = m.phase; if (phase !== 'play') { at = -1e9; own[0] = own[1] = -1e9; } }         // 경기가 끊겼다 이어지면 다시 쓸 수 있다
      for (const e of m.events) if (e.type === 'special' && e.phase === 'cutin') {
        const kind = getSpecial(e.id).kind; if (kind === 'save') continue;
        const team = m.players[e.by].team;
        // 맞선 수비, 그리고 같은 틱에 함께 누른 슛과 상대의 수비 (둘 다 받아들인다: 수비는 띠, 슛만 컷인이다)
        const reply = live.some((r) => r.team !== team && (kind === 'defense' || (r.kind === 'defense' && live.some((q) => q.by === e.by))));
        n++;
        if (reply) { over++; continue; }
        if (live.some((r) => r.by !== e.by)) bad.push(`${e.id} 겹침`);
        const g = m.simTick - at; const h = m.simTick - own[team];
        if (g < C.ai - 1 && !live.length) bad.push(`${e.id} ${g}틱 뒤`); if (h < C.aiOwn - 1) bad.push(`${e.id} 같은 팀 ${h}틱 뒤`);
        if (g < 1e6) gaps[0].push(g); if (h < 1e6) gaps[1].push(h);
      }
      const now = m.spx.live.filter((r) => r.phase !== 'done').map((r) => ({ by: r.by, team: r.team, kind: r.kind }));
      for (const r of live) if (!now.some((q) => q.by === r.by && q.kind === r.kind)) { at = m.simTick; if (r.kind !== 'save') own[r.team] = m.simTick; }
      live = now;
    }
  }
  gate('쉼', `앞 필살기의 결과를 보기 전에 시작한 필살기 (맞선 수비 ${over}번은 뺀다)${bad.length ? ` — ${bad.slice(0, 6).join(' · ')}` : ''}`, `${bad.length} · 가장 짧은 사이 ${Math.min(...gaps[0])}틱, 같은 팀 ${Math.min(...gaps[1])}틱`, bad.length === 0, `0 (${C.ai} · 같은 팀 ${C.aiOwn}틱)`, n);
}

// ── 한 그림의 틱 (core/loop.js) ────────────────────────────────────────────────

async function loopPart() {
  console.log('\n■ 그림이 밀릴 때 — core/loop.js');
  const { createLoop } = await import('../../src/core/loop.js');
  const old = [globalThis.requestAnimationFrame, globalThis.cancelAnimationFrame]; let cb = null;
  globalThis.requestAnimationFrame = (f) => { cb = f; return 1; }; globalThis.cancelAnimationFrame = () => { cb = null; };
  let calm = [], free = [], dt = 0; let on = true;
  const L1 = createLoop({ tick: () => {}, frame: (f) => { (on ? calm : free).push(f.steps); if (on) dt = Math.max(dt, f.dt); } });
  L1.start(); let now = 0;
  for (const [mode, ms] of [[true, 100], [true, 34], [true, 16.7], [false, 100]]) { on = mode; L1.setCalm(mode); for (let i = 0; i < 40; i++) { now += ms; const f = cb; f(now); } }
  L1.stop(); [globalThis.requestAnimationFrame, globalThis.cancelAnimationFrame] = old;
  const slow30 = calm.slice(41, 80); const sixty = calm.slice(82, 120);
  gate('E14', '필살기 동안 한 그림에 도는 틱의 최댓값 (한 장에 100 ms 걸리는 기기)', `${Math.max(...calm)} (평소 ${Math.max(...free)}) · 30 fps 기기의 가운데 값 ${quant(slow30, 0.5)} · 60 fps ${quant(sixty, 0.5)} · f.dt 최대 ${(dt * 1000).toFixed(0)} ms`,
    Math.max(...calm) <= 2 && Math.max(...free) > 2 && quant(slow30, 0.5) === 2 && quant(sixty, 0.5) === 1 && dt <= 2 / 60 + 1e-9, '≤ 2', calm.length);
}

// ── 결과 ──────────────────────────────────────────────────────────────────────

function resultOnce(c, s) {
  const human = c.kind === 'defense';
  const m = newMatch(c, s, false, human);
  for (const p of m.players) p.ki = 0;
  const me = m.players.find((p) => p.team === 0 && p.heroId === c.hero);
  sim.debugScenario(m, { type: 'special', id: c.id });
  let wind = -1; const got = [];
  if (human) {
    const T = m.teams[0];
    for (const p of m.players) if (p.team === 0) p.ctrl = -1;
    me.ctrl = T.human; T.ctrl = me.id;
    const dir = T.dir;
    sim.debugScenario(m, { type: 'place', player: me.id, x: -8 * dir - GAPS[s % GAPS.length] * dir, z: 0, yaw: (Math.PI / 2) * dir });
  }
  for (let t = 0; t < 400; t++) {
    step(m);
    for (const e of m.events) {
      if (e.type === 'special' && e.id === c.id && e.phase === 'windup' && wind < 0) wind = m.simTick;
      if (e.type === 'specialResult' && e.id === c.id && e.by === me.id) got.push({ d: m.simTick - wind, result: e.result, ok: e.ok, victim: e.victim, foe: e.victim >= 0 && m.players[e.victim].team === 1 });
    }
    if (wind >= 0 && m.simTick - wind > RESULT_WITHIN + 60) break;
  }
  return { id: c.id, kind: c.kind, arch: getSpecial(c.id).archetype, s, wind, got };
}

function resultPart(list) {
  console.log(`\n■ 결과 — 필살 수비 ${list.filter((c) => c.kind === 'defense').length}종 · 세이브 ${list.filter((c) => c.kind === 'save').length}종 × 씨앗 ${SEEDS}`);
  const rows = []; const bad = []; const tally = {}; let good = 0;
  for (const c of list) for (let s = 0; s < SEEDS; s++) {
    const r = resultOnce(c, s); rows.push(r);
    const g = r.got[0];
    const why = r.wind < 0 ? '발동하지 않음' : !g ? '결과 없음' : r.got.length > 1 ? `결과 ${r.got.length}번` : g.d > RESULT_WITHIN ? `${g.d}틱 뒤 ${g.result}` : !g.foe ? `상대가 맞지 않음 (${g.result}, victim ${g.victim})` : '';
    const key = `${c.kind === 'save' ? '세이브' : r.arch}: ${g ? g.result : '없음'}`; tally[key] = (tally[key] || 0) + 1;
    if (why) bad.push(`${c.id}/씨앗 ${s} ${why}`); else good++;
    if (VERBOSE) console.log(`    ${c.id.padEnd(26)} ${r.arch.padEnd(8)} ${s} ${r.got.map((q) => `${q.d}틱 ${q.result} ${q.foe}`).join(' , ') || '-'}`);
  }
  console.log(`    ${Object.entries(tally).sort().map(([k, v]) => `${k} ${v}`).join(' · ')}`);
  console.log(`    준비부터 결과까지 가운데 값 ${quant(rows.filter((r) => r.got[0]).map((r) => r.got[0].d), 0.5)}틱 · 최댓값 ${Math.max(...rows.filter((r) => r.got[0]).map((r) => r.got[0].d))}틱`);
  gate('F13', `결과가 ${RESULT_WITHIN}틱 안에 정확히 한 번, 상대가 맞음${bad.length ? ` — ${bad.join(' · ')}` : ''}`, `${good}/${rows.length}`, good === rows.length, '100%', rows.length);
  return rows;
}

// ── 필살기 하나에 결과 한 번 ────────────────────────────────────────────────────

/** 컷인(발동)과 결과를 필살기 · 쓴 선수마다 센다. 발동 없는 결과, 둘째 결과, 끝난 뒤의 결과를 bad 에 적는다 */
function resultLedger() {
  const open = new Map(); const bad = []; let used = 0, told = 0;
  return {
    bad, get used() { return used; }, get told() { return told; }, get open() { return [...open.values()].filter((r) => !r.end); },
    read(m) {
      for (const e of m.events) {
        if (e.type !== 'special' && e.type !== 'specialResult') continue;
        const k = `${e.by}/${e.id}`; const r = open.get(k);
        if (e.type === 'specialResult') { told++; if (!r) bad.push(`${e.id} 발동 없는 결과`); else if (++r.n > 1) bad.push(`${e.id} 결과 ${r.n}번`); }
        else if (e.phase === 'cutin') { if (r && r.n !== 1) bad.push(`${e.id} 결과 ${r.n}번`); open.set(k, { id: e.id, n: 0, end: false }); used++; }
        else if (e.phase === 'end' && r) r.end = true;
      }
    },
    close() { for (const r of open.values()) if (r.end && r.n !== 1) bad.push(`${r.id} 끝났는데 결과 ${r.n}번`); return bad; },
  };
}

function oncePart(list) {
  console.log(`\n■ 필살기 하나에 결과 한 번 — ${list.length}종 × 씨앗 ${SEEDS}, 그리고 컴퓨터끼리의 온 경기`);
  const bad = []; const kinds = {}; let n = 0, good = 0;
  for (const c of list) for (let s = 0; s < SEEDS; s++) {
    const m = newMatch(c, s, false, false); const L1 = resultLedger();
    for (const p of m.players) p.ki = 0;
    sim.debugScenario(m, { type: 'special', id: c.id });
    let got = 0, tail = -1; const seen = {};
    for (let t = 0; t < 1200 && tail !== 0; t++) {
      step(m); L1.read(m);
      for (const e of m.events) if (e.id === c.id) { if (e.type === 'specialResult') { got++; seen[e.result] = 1; } if (e.type === 'special' && e.phase === 'end') tail = 60; }
      if (tail > 0) tail--;
    }
    n++; L1.close();
    if (got === 1 && !L1.bad.length) good++; else bad.push(`${c.id}/씨앗 ${s} 결과 ${got}번${L1.bad.length ? ` (${L1.bad.join(', ')})` : ''}`);
    for (const k in seen) { const q = `${c.kind}: ${k}`; kinds[q] = (kinds[q] || 0) + 1; }
  }
  console.log(`    ${Object.entries(kinds).sort().map(([k, v]) => `${k} ${v}`).join(' · ')}`);
  gate('F13 한 번', `필살기 하나씩: 결과가 정확히 한 번${bad.length ? ` — ${bad.slice(0, 8).join(' · ')}` : ''}`, `${good}/${n}`, good === n, '100%', n);
  let used = 0, told = 0; const live = []; let left = 0;
  for (let i = 0; i < 8; i++) {
    const m = sim.createMatch({ home: TEAMS[i % TEAMS.length], away: TEAMS[(i + 3) % TEAMS.length], pitch: 'grass', seed: 9100 + i * 31, headless: true, halfSeconds: 120, humans: [] });
    const L1 = resultLedger();
    for (let t = 0; t < 60000 && m.phase !== 'ended'; t++) { sim.step(m, []); L1.read(m); }
    L1.close(); used += L1.used; told += L1.told; left += L1.open.length; live.push(...L1.bad);
  }
  gate('F13 온 경기', `온 경기 8판의 필살기와 결과 수${left ? ` (경기가 끝날 때 쓰던 것 ${left})` : ''}${live.length ? ` — ${live.slice(0, 8).join(' · ')}` : ''}`, `${told}/${used}`, !live.length && used - told <= left, '어긋남 0', used);
  return { good, n, used, told, bad: bad.concat(live) };
}

const all = catalogue();
const out = { seeds: SEEDS };
if (!ONLY || ONLY === 'flight') { const l = all.filter((c) => c.kind === 'shot' || c.kind === 'ultimate'); if (l.length) out.flight = flightPart(l); }
const want = (k) => !ONLY || ONLY === k;
if (want('setting')) settingPart(all);
if (want('fair')) fairPart(all);
if (want('skip')) skipPart(all);
if (want('duel')) out.duel = duelPart(all);
if (want('chain')) chainPart();
if (want('loop')) await loopPart();
if (!ONLY || ONLY === 'result') { const l = all.filter((c) => c.kind === 'defense' || c.kind === 'save'); if (l.length) out.result = resultPart(l); }
if (!ONLY || ONLY === 'once') out.once = oncePart(all);
out.gates = gates;
if (opt('json', '')) writeFileSync(opt('json', ''), JSON.stringify(out));
console.log(`\n${fails.length ? `FAIL ${fails.join(' · ')}` : 'PASS'}`);
process.exit(fails.length ? 1 : 0);
