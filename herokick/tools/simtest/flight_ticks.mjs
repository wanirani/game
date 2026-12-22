// 필살기를 틱으로 재는 검사 (PLAY3_SPEC 3.2 의 F1–F4 · F13 · F16). 그림 없이 진짜 시뮬(진짜 AI + 진짜 필살기)만 돌린다.
// 실행: node tools/simtest/flight_ticks.mjs [--seeds 3] [--only flight|result|once] [--id <필살기>] [--json 파일] [-v]
//
//   flight  필살 슛 32종 + 궁극기 8종 × 씨앗 × (처음 · 다시). 관문은 골라인까지 14 m(씨앗마다 z 가 다르다)에서 잰다.
//           11 m 와 18 m 는 한 번씩 더 재어 옆에 적는다 (--far 0 이면 뺀다).
//           F1 보이며 움직이는 틱의 가운데 값, F2 그 최솟값, F3 이어서 움직이는 가장 긴 구간의 가운데 값, F4 공이 움직인 뒤의 멈춤 횟수,
//           F16 컷인부터 다시 조종할 때까지(결과를 멈춰 보여 주는 구간이 끝나는 틱). 세계 빠르기의 최댓값도 적는다.
//   result  필살 수비 32종 · 세이브 8종 × 씨앗. F13 준비 동작이 시작된 뒤 90틱 안에 specialResult 가 정확히 한 번, victim 은 상대.
//           수비는 사람이 조종하는 선수가 공 가진 컴퓨터에게 쓴다 (씨앗마다 3 · 5 · 7 m). 빗나간 것도 실패로 센다.
//   once    필살기 104종 × 씨앗을 하나씩 쓰고, 컴퓨터끼리의 온 경기 8판도 돌린다. 필살기 하나(컷인 하나)에 specialResult 가 정확히 한 번.

import { writeFileSync } from 'node:fs';
import { loadData, listTeams, resolveTeam, heroSpecials, getSpecial, BALANCE } from '../../src/data/index.js';
import { makeSim } from '../../src/sim/core.js';
import * as ai from '../../src/sim/ai/index.js';
import * as specials from '../../src/sim/specials/index.js';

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
const FLIGHT_LOW = 24;                                             // 비행이 이보다 짧으면 따로 적는다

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

function newMatch(c, seed, screen, human) {
  const away = TEAMS[(TEAMS.indexOf(c.team) + 1 + seed) % TEAMS.length];
  const m = sim.createMatch({
    home: c.team, away: away === c.team ? TEAMS[(TEAMS.indexOf(c.team) + 1) % TEAMS.length] : away, pitch: 'grass', seed: 4000 + seed * 977, headless: !screen, debug: true,
    humans: human ? [{ team: 0, device: 'script' }] : [], options: screen ? { cutin: 'full', intro: false, replay: 'off', autoSwitch: 'off' } : { autoSwitch: 'off' },
  });
  for (let i = 0; i < 1500 && m.phase !== 'play'; i++) step(m);
  return m;
}
const step = (m) => sim.step(m, m.teams[0].human >= 0 ? [NEUTRAL] : []);

const fails = [];
const gates = [];
function gate(id, what, value, ok, need, n) { gates.push({ id, what, value, ok, need, n }); console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${id}  ${what}: ${value} (기준 ${need}, n ${n})`); if (!ok) fails.push(id); }

// ── 비행 ──────────────────────────────────────────────────────────────────────

/** 필살 슛 한 번: 컷인부터 결과를 멈춰 보여 주는 구간이 끝날 때까지. */
function flightOnce(m, c, spot) {
  for (const p of m.players) p.ki = 0;
  const owner = m.players.find((p) => p.team === 0 && (c.kind === 'ultimate' ? p.isCaptain : p.heroId === c.hero));
  sim.debugScenario(m, { type: 'special', id: c.id });
  sim.debugScenario(m, { type: 'place', player: owner.id, x: (L - spot[0]) * m.teams[0].dir, z: spot[1], yaw: (Math.PI / 2) * m.teams[0].dir });
  const R = { id: c.id, kind: c.kind, arch: getSpecial(c.id).archetype, dist: spot[0], vis: 0, run: 0, stops: 0, vmax: 0, fly: 0 };
  let cut = -1; let rel = -1; let end = -1; let run = 0; let frozen = false; let moved = false; let struggle = 0;
  let px = 0; let py = 0; let pz = 0;
  for (let t = 0; t < 1500; t++) {
    step(m);
    const b = m.ball;
    for (const e of m.events) {
      if (e.type === 'special' && e.id === c.id && e.phase === 'cutin' && cut < 0) { cut = t; R.cut = e.ticks; }
      if (e.type === 'flight' && e.id === c.id) { if (e.phase === 'start') rel = t; if (e.phase === 'end') end = t; }
      if (e.type === 'specialResult' && e.id === c.id && e.by === owner.id) R.result = e.result;
    }
    if (rel >= 0 && end < 0 && t > rel) {
      R.fly++;
      const v = Math.hypot(b.x - px, b.y - py, b.z - pz) * 60;
      const moving = v > 0.5;
      if (moving) { moved = true; frozen = false; if (!b.hidden) R.vis++; run++; R.run = Math.max(R.run, run); R.vmax = Math.max(R.vmax, v / Math.max(0.05, m.time.scale)); } else {
        run = 0;
        if (moved && !frozen) { R.stops++; frozen = true; }
      }
    }
    if (rel >= 0 && end < 0 && m.cine && m.cine.kind === 'cutin') R.fly--;       // 비행 중 세이브 컷인
    px = b.x; py = b.y; pz = b.z;
    if (m.cine && m.cine.kind === 'clash' && m.cine.len > BALANCE.special.clash.freezeAITicks) struggle = m.cine.len - BALANCE.special.clash.freezeAITicks;
    if (end >= 0 && t > end + 1 && !m.cine && !m.cineQ.length && !(m.time.hitStop > 0)) { R.total = t - cut - struggle; return cut < 0 ? null : R; }
    if (m.phase === 'ended') return null;
  }
  return null;
}

function flightPart(list) {
  console.log(`\n■ 비행 — 필살 슛 ${list.filter((c) => c.kind === 'shot').length}종 + 궁극기 ${list.filter((c) => c.kind === 'ultimate').length}종 × 씨앗 ${SEEDS} (처음 · 다시)`);
  const rows = []; const lost = [];
  const spots = [...Array.from({ length: SEEDS }, (_, s) => SPOTS[s % SPOTS.length]), ...FAR];
  for (const c of list) for (let s = 0; s < spots.length; s++) {
    const m = newMatch(c, s, true, false);
    for (const again of [false, true]) {
      const r = flightOnce(m, c, spots[s]);
      if (!r) { lost.push(`${c.id}/${s}${again ? ' 다시' : ''}`); break; }
      r.again = again; rows.push(r);
      for (let t = 0; t < 1500 && (m.phase !== 'play' || m.spx.live.length || m.cine); t++) step(m);
    }
  }
  const byId = {};
  for (const r of rows) (byId[r.id] ||= []).push(r);
  if (VERBOSE) for (const id in byId) { const a = byId[id]; console.log(`    ${id.padEnd(26)} ${a[0].arch.padEnd(8)} ${a.map((r) => `${r.dist}m 보임 ${r.vis} 이어짐 ${r.run} 멈춤 ${r.stops} 최고 ${r.vmax.toFixed(0)} ${sec(r.total)}s ${r.result}`).join(' | ')}`); }
  const arch = {};
  for (const r of rows) (arch[r.arch] ||= []).push(r);
  for (const k in arch) { const a = arch[k]; console.log(`    ${k.padEnd(8)} n ${String(a.length).padStart(3)} · 보이며 움직임 ${Math.min(...a.map((r) => r.vis))} / ${quant(a.map((r) => r.vis), 0.5)} / ${Math.max(...a.map((r) => r.vis))} · 가장 빠름 ${Math.max(...a.map((r) => r.vmax)).toFixed(1)} m/s`); }
  const every = rows.slice();
  for (const [x] of FAR) {
    const a = every.filter((r) => r.dist === x);
    const mx = (f) => sec(Math.max(...a.filter(f).map((r) => r.total)));
    if (a.length) console.log(`    참고 ${x} m: 보이며 움직임 ${Math.min(...a.map((r) => r.vis))} / ${quant(a.map((r) => r.vis), 0.5)} / ${Math.max(...a.map((r) => r.vis))} · 멈춤 최대 ${Math.max(...a.map((r) => r.stops))} · 다시 조종할 때까지 최대 처음 ${mx((r) => r.kind === 'shot' && !r.again)} · 다시 ${mx((r) => r.kind === 'shot' && r.again)} · 궁극기 ${mx((r) => r.kind === 'ultimate')}s (n ${a.length})`);
  }
  rows.splice(0, rows.length, ...every.filter((r) => r.dist === SPOTS[0][0]));
  for (const k in byId) byId[k] = byId[k].filter((r) => r.dist === SPOTS[0][0]);
  const vis = rows.map((r) => r.vis);
  const low = every.filter((r) => r.vis < FLIGHT_LOW).map((r) => `${r.id}@${r.dist}m ${r.vis}`);
  if (lost.length) console.log(`    재지 못한 것 ${lost.length}: ${lost.join(' · ')}`);
  if (low.length) console.log(`    짧은 비행: ${low.join(' · ')}`);
  gate('F1', '보이며 움직이는 틱의 가운데 값', quant(vis, 0.5), quant(vis, 0.5) >= 45, '≥ 45', rows.length);
  // 가장 짧은 필살: 필살기 하나하나의 가운데 값 가운데 가장 작은 것 (모든 자리의 최솟값은 옆에 적는다)
  const meds = Object.entries(byId).map(([id, a]) => ({ id, v: quant(a.map((r) => r.vis), 0.5) })).sort((x, y) => x.v - y.v);
  gate('F2', `가장 짧은 필살의 같은 값 (${meds[0].id}, 모든 자리의 최솟값 ${Math.min(...vis)})`, meds[0].v, meds[0].v >= 30, '≥ 30', rows.length);
  gate('F3', '이어서 움직이는 가장 긴 구간의 가운데 값', quant(rows.map((r) => r.run), 0.5), quant(rows.map((r) => r.run), 0.5) >= 35, '≥ 35', rows.length);
  const stops = Math.max(...rows.map((r) => r.stops));
  gate('F4', `발사 뒤 격돌까지 멈춤 횟수의 최댓값${stops > 1 ? ` (${[...new Set(rows.filter((r) => r.stops > 1).map((r) => r.id))].join(' · ')})` : ''}`, stops, stops <= 1, '≤ 1', rows.length);
  const t = (f) => rows.filter(f).map((r) => r.total);
  const span = (a) => `${sec(Math.min(...a))} / ${sec(quant(a, 0.5))} / ${sec(Math.max(...a))}s`;
  for (const [k, what, f, max] of [['F16 처음', '필살 슛', (r) => r.kind === 'shot' && !r.again, 3.9], ['F16 다시', '필살 슛', (r) => r.kind === 'shot' && r.again, 3.4], ['F16 궁극기', '궁극기', (r) => r.kind === 'ultimate', 5.6]]) {
    const a = t(f);
    if (a.length) gate(k, `${what} 컷인부터 다시 조종할 때까지 (최소 / 가운데 / 최대)`, span(a), Math.max(...a) / 60 <= max, `최대 ≤ ${max}s`, a.length);
  }
  return every;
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
if (!ONLY || ONLY === 'result') { const l = all.filter((c) => c.kind === 'defense' || c.kind === 'save'); if (l.length) out.result = resultPart(l); }
if (!ONLY || ONLY === 'once') out.once = oncePart(all);
out.gates = gates;
if (opt('json', '')) writeFileSync(opt('json', ''), JSON.stringify(out));
console.log(`\n${fails.length ? `FAIL ${fails.join(' · ')}` : 'PASS'}`);
process.exit(fails.length ? 1 : 0);
