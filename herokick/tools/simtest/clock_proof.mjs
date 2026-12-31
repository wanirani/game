#!/usr/bin/env node
// tools/simtest/clock_proof.mjs — 상대와 시계의 관문 (POLISH_SPEC 3장 · 12.1 의 '나'). 담당 sim.
//
//   node tools/simtest/clock_proof.mjs [--only LAST,BEAT,TACKLE,ATTACK,STYLE] [--n 1] [--json out.json]
//       장면으로 보는 관문. STYLE 은 여섯 색깔의 표가 줄에 합쳐지는가와 패스의 어긋남까지 (경기는 돌리지 않는다)
//   node tools/simtest/clock_proof.mjs --run press|counter|short|long|body|trick|none [--games 50] [--seed 1] [--half 60] --out a.json
//       한 색깔로 컴퓨터끼리 뛴다. 색깔은 1번 팀이 입는다(3.5). 같은 --seed 는 색깔이 달라도 같은 두 팀 · 같은 씨앗이다
//   node tools/simtest/clock_proof.mjs --judge a.json b.json …
//       모은 파일로 색깔의 관문을 본다: 저마다의 표시 값이 여섯의 가운데와 20% 넘게 다르고, 승점률이 서로 8%p 안. humanplay.mjs --style 의 --json 도 그대로 읽는다
//
// 무거운 판은 줄서기(heavy.sh)를 거쳐 돌린다. 관문이 하나라도 떨어지면 종료 코드 1.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const arg = (k, d = null) => { const i = argv.indexOf('--' + k); return i >= 0 && i + 1 < argv.length ? argv[i + 1] : d; };
const MAIN = !!process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
const ROOT = path.resolve(MAIN ? arg('root', path.join(HERE, '../..')) : path.join(HERE, '../..'));
const load = (p) => import(pathToFileURL(path.join(ROOT, p)).href);
const hyp = Math.hypot;

// ── 색깔의 표시 값 ────────────────────────────────────────────────────────────

export const STYLES = ['press', 'counter', 'short', 'long', 'body', 'trick'];
/** 색깔이 보이는 한 값 (사람이 겪는 쪽에서 고른 것): 이름과 셈. 모두 경기가 아니라 시간이나 횟수로 나눈 비율이다 */
export const MARKS = {
  press: { name: '우리가 공을 가진 1분에 들어온 태클과 주먹', of: (s) => (s.tackles + s.swings) / (s.foeBall / 3600) },
  counter: { name: '우리가 뒤에서 공을 돌릴 때 가장 가까운 상대까지의 거리 (m)', of: (s) => s.highSum / s.highN },
  short: { name: '패스 한 번의 거리 (m)', of: (s) => s.passLen / s.passes },
  long: { name: '골문 14 m 밖에서 찬 슛 (경기마다)', of: (s) => s.farShots / s.games },
  body: { name: '넘어뜨림 (1분에)', of: (s) => s.downs / (s.play / 3600) },
  trick: { name: '회피와 제침 (공을 가진 1분에)', of: (s) => (s.dodges + s.beats) / (s.ownBall / 3600) },
};
const ZERO = { games: 0, points: 0, gf: 0, ga: 0, play: 0, ownBall: 0, foeBall: 0, passes: 0, passLen: 0, passOk: 0, shots: 0, farShots: 0, shotDist: 0, blocked: 0, downs: 0, downed: 0, hits: 0, tackles: 0, swings: 0, dodges: 0, beats: 0, steals: 0, cuts: 0, nearSum: 0, nearN: 0, tight: 0, markSum: 0, markN: 0, highSum: 0, highN: 0, breaks: 0, breakM: 0, fast: 0, quick: 0, specials: 0 };
export const addStyle = (a, b) => { for (const k of Object.keys(ZERO)) a[k] = (a[k] || 0) + (b[k] || 0); return a; };
export const zeroStyle = () => ({ ...ZERO });

/** 한 경기를 틱마다 보며 t 팀의 버릇을 센다. watch(m, 그 틱의 사건들) */
export function styleWatch(t = 1) {
  const s = { ...ZERO };
  const of = (m, id) => (id >= 0 && m.players[id] ? m.players[id].team : -1);
  let pass = -1, won = -1, wonX = 0, had = -1, wonAt = -9999;
  const close = (m) => { if (won < 0) return; const x = m.ball.x * m.teams[t].dir; s.breaks++; s.breakM += x - wonX; if (x > 8) s.fast++; won = -1; };
  return { s,
    watch(m, evs) {
      for (const e of evs) switch (e.type) {
        case 'pass': if (of(m, e.by) === t) { s.passes++; s.passLen += hyp(e.tx - e.x, e.tz - e.z); pass = e.by; } else pass = -1; break;
        case 'possession': if (pass >= 0 && e.player !== pass) { if (e.team === t) s.passOk++; pass = -1; } if (e.team === t && e.how === 'intercept') s.cuts++;
          if (e.team !== t) close(m); else if (had !== t && e.how !== 'kickoff' && e.how !== 'drop') { won = wonAt = s.play; wonX = m.ball.x * m.teams[t].dir; }
          had = e.team; break;
        case 'shot': pass = -1; if (e.team === t) { s.shots++; s.shotDist += e.dist; if (e.dist >= 14) s.farShots++; if (s.play - wonAt <= 360) s.quick++; } break;
        case 'knockdown': if (e.by >= 0 && of(m, e.by) === t && of(m, e.victim) !== t) s.downs++; else if (of(m, e.victim) === t) s.downed++; break;
        case 'hit': if (of(m, e.attacker) === t && of(m, e.victim) !== t) s.hits++; break;
        case 'tackle': if (of(m, e.by) === t) s.tackles++; break;
        case 'swing': if (of(m, e.by) === t) s.swings++; break;
        case 'dodge': if (of(m, e.by) === t) s.dodges++; break;
        case 'beat': if (of(m, e.by) === t) s.beats++; break;
        case 'steal': if (of(m, e.by) === t) s.steals++; break;
        case 'special': if (e.phase === 'release' && of(m, e.by) === t) s.specials++; break;
        case 'goal': if (e.team === t) s.gf++; else s.ga++; break;
        default: break;
      }
      if (m.phase !== 'play' || m.cine) return;
      s.play++;
      if (won >= 0 && s.play - won >= 180) close(m);
      const b = m.ball;
      if ((b.mode !== 'owned' && b.mode !== 'held') || b.owner < 0) return;
      const own = m.players[b.owner];
      if (own.team === t) { s.ownBall++; return; }
      s.foeBall++;
      if (own.isGK) return;
      let near = 99;
      for (const o of m.players) if (o.team === t && !o.isGK && o.state !== 'down') near = Math.min(near, hyp(o.x - own.x, o.z - own.z));
      s.nearSum += near; s.nearN++; if (own.x * m.teams[1 - t].dir < 0) { s.highSum += Math.min(near, 12); s.highN++; } if (near < 2.5) s.tight++;
      for (const q of m.players) {
        if (q.team === t || q.isGK || q.id === own.id) continue;
        let k = 99; for (const o of m.players) if (o.team === t && !o.isGK) k = Math.min(k, hyp(o.x - q.x, o.z - q.z));
        s.markSum += Math.min(k, 12); s.markN++;
      }
    },
    done(m) { s.games = 1; const d = m.score[t] - m.score[1 - t]; s.points = d > 0 ? 1 : d === 0 ? 0.5 : 0; return s; },
  };
}
const SHOW = [['승점률 %', (s) => (100 * s.points) / s.games], ['골', (s) => s.gf / s.games], ['내준 골', (s) => s.ga / s.games], ['점유 %', (s) => (100 * s.ownBall) / (s.ownBall + s.foeBall)], ['패스/경기', (s) => s.passes / s.games], ['패스 m', MARKS.short.of], ['이어짐 %', (s) => (100 * s.passOk) / s.passes],
  ['슛', (s) => s.shots / s.games], ['슛 m', (s) => s.shotDist / s.shots], ['먼 슛', MARKS.long.of], ['태클/분', (s) => s.tackles / (s.foeBall / 3600)], ['주먹/분', (s) => s.swings / (s.play / 3600)], ['넘어뜨림/분', MARKS.body.of], ['넘어짐/분', (s) => s.downed / (s.play / 3600)], ['압박', MARKS.press.of], ['붙음 %', (s) => (100 * s.tight) / s.nearN], ['지킴 m', (s) => s.markSum / s.markN], ['앞압박 m', MARKS.counter.of], ['역습 m', (s) => s.breakM / s.breaks], ['3초에 앞 %', (s) => (100 * s.fast) / s.breaks], ['속공 슛', (s) => s.quick / s.games], ['패스/공1분', (s) => s.passes / (s.ownBall / 3600)], ['끊음', (s) => s.cuts / s.games], ['딴 공', (s) => s.steals / s.games], ['회피/분', (s) => s.dodges / (s.play / 3600)], ['제침', (s) => s.beats / s.games], ['재주', MARKS.trick.of], ['필살', (s) => s.specials / s.games]];

/** 파일들을 색깔마다 모아 관문을 본다. 표시 값은 '여섯의 가운데'(중앙값)와 견준다 */
const med = (a) => { const b = a.slice().sort((x, y) => x - y); return b.length % 2 ? b[(b.length - 1) / 2] : (b[b.length / 2 - 1] + b[b.length / 2]) / 2; };
const BYFILE = argv.includes('--files');
function judge(files, minGames = 200) {
  const by = {};
  for (const f of files) { const o = JSON.parse(fs.readFileSync(f, 'utf8')); const id = BYFILE ? path.basename(f, '.json').slice(0, 9) : o.style || o.meta.style || 'none'; const L = o.per || o.sections.MATCH.per.map((x) => x.sty); by[id] = by[id] || { ...ZERO }; for (const x of L) addStyle(by[id], x); }
  const ids = BYFILE ? Object.keys(by) : ['none', ...STYLES].filter((x) => by[x]);
  const f2 = (v) => (Number.isFinite(v) ? (Math.abs(v) >= 100 ? v.toFixed(0) : v.toFixed(2)) : '-');
  console.log(['', ...ids].map((x) => x.padStart(9)).join(' '));
  console.log(['경기', ...ids.map((x) => by[x].games)].map((x) => String(x).padStart(9)).join(' '));
  for (const [n, f] of SHOW) console.log([n, ...ids.map((x) => f2(f(by[x])))].map((x) => String(x).padStart(9)).join(' '));
  const have = STYLES.filter((x) => by[x]);
  console.log('');
  for (const id of have) { const v = have.map((x) => MARKS[id].of(by[x])); const mid = med(v), mine = MARKS[id].of(by[id]); const off = (100 * (mine - mid)) / mid; const none = by.none ? MARKS[id].of(by.none) : NaN;
    ok(`STYLE ${id}: ${MARKS[id].name} ${f2(mine)} (여섯의 가운데 ${f2(mid)}, 색깔 없음 ${f2(none)})`, Math.abs(off) > 20 && by[id].games >= minGames, `${off > 0 ? '+' : ''}${off.toFixed(0)}% · ${by[id].games}경기`); }
  if (have.length === STYLES.length) { const p = have.map((x) => (100 * by[x].points) / by[x].games); const gap = Math.max(...p) - Math.min(...p); ok('STYLE 승점률의 가장 큰 차이 8%p 안', gap <= 8, `${gap.toFixed(1)}%p (${have.map((x, i) => `${x} ${p[i].toFixed(1)}`).join(' · ')})`); }
}

// ── 관문 ─────────────────────────────────────────────────────────────────────

const GATES = [];
function ok(what, pass, value = '') { GATES.push({ what, pass: !!pass, value: String(value) }); console.log(`${pass ? 'ok  ' : 'FAIL'} ${what}${value === '' ? '' : ' — ' + value}`); }
function finish() {
  const bad = GATES.filter((g) => !g.pass).length;
  console.log(`\nclock_proof: ${GATES.length - bad} of ${GATES.length} 통과`);
  if (arg('json')) fs.writeFileSync(arg('json'), JSON.stringify(GATES, null, 1));
  process.exitCode = bad ? 1 : 0;
}

async function runStyle(id) {
  const D = await load('src/data/index.js'); await D.loadData();
  const SIM = await load('src/sim/index.js');
  const teams = D.listTeams().map((t) => t.id), games = Number(arg('games', 50)), seed = Number(arg('seed', 1)), half = Number(arg('half', 60));
  const tune = arg('tune') ? JSON.parse(arg('tune')) : null;      // 고를 때: 줄의 칸을 바꿔 본다 --tune '{"play":{"far":0.1}}'
  const per = [];
  for (let i = 0; i < games; i++) {
    const k = seed * 1000 + i;
    const h = teams[(k * 7) % teams.length]; let a = teams[(k * 7 + 1 + (k % (teams.length - 1))) % teams.length]; if (a === h) a = teams[(teams.indexOf(h) + 1) % teams.length];
    const m = SIM.createMatch({ home: h, away: a, pitch: 'grass', seed: 7919 * k + 13, headless: true, difficulty: arg('diff', 'normal'), halfSeconds: half, humans: [], options: { golden: false, ...(id === 'none' ? null : { foeStyle: id }) } });
    if (tune) { const R = m.core.diffRow[1]; for (const [k, v] of Object.entries(tune)) R[k] = typeof v === 'object' && !Array.isArray(v) ? { ...R[k], ...v } : v; }
    const w = styleWatch(1);
    for (let n = 0; n < 60 * (half * 2 + 400) && m.phase !== 'ended'; n++) { SIM.step(m, []); w.watch(m, m.events); }
    per.push(w.done(m));
  }
  fs.writeFileSync(arg('out'), JSON.stringify({ style: id, per }));
  console.log(`${id}: ${games}경기 → ${arg('out')}`);
}

// ── 장면을 짓는 자리 ──────────────────────────────────────────────────────────

let LAB = null;
/** 진짜 규칙에 AI 만 우리가 정한 명령으로 바꾼 sim. plan(m, p) 이 {mx, mz, a, b, …} 를 돌려주면 그 명령, 아니면 가만히 선다. free(m) 이면 진짜 AI */
async function lab() {
  if (LAB) return LAB;
  const D = await load('src/data/index.js'); await D.loadData();
  const { makeSim } = await load('src/sim/core.js'); const ai = await load('src/sim/ai/index.js'); const specials = await load('src/sim/specials/index.js');
  const plans = new WeakMap();
  const sim = makeSim({ specials, ai: { initAI: ai.initAI, aiClashMash: ai.aiClashMash, aiGkSpecial: ai.aiGkSpecial, thinkAI(m) {
    ai.thinkAI(m);
    const f = plans.get(m); if (!f) return;
    for (const p of m.players) {
      const c = p.cmd, w = f(m, p) || {};
      for (const k of Object.keys(c)) { if (typeof c[k] === 'boolean') c[k] = !!w[k]; else if (k === 'mx' || k === 'mz') c[k] = w[k] || 0; else if (k === 'passTo') c[k] = -1; else if (k === 'gk' || k === 'shotMod') c[k] = null; }
    }
  } } });
  LAB = { D, B: D.BALANCE, sim, plans };
  return LAB;
}
/** play 까지 간 경기. o = 경기의 options, h = 전후반 길이(초) */
async function scene(o = {}, { half = 30, humans = [], seed = 11, home = 'france', away = 'korea', cfg = {} } = {}) {
  const { sim, D } = await lab();
  const T = D.listTeams().map((t) => t.id);
  const m = sim.createMatch({ home: T.includes(home) ? home : T[0], away: T.includes(away) ? away : T[1], pitch: 'grass', seed, headless: true, halfSeconds: half, humans, options: { golden: false, cutin: 'off', ...o }, ...cfg });
  for (let i = 0; i < 600 && m.phase !== 'play'; i++) sim.step(m, []);
  return m;
}
const stand = () => null;
/** 모두를 구석으로 치우고(우리 넷은 우리 골문 쪽, 상대 넷은 z 끝) who 에게 공을 주고 (x, z) 에 세운다. x 는 그 팀에서 본 값 */
async function put(m, who, x, z, left = 0.05, plan = stand, extra = []) {
  const { sim, plans } = await lab();
  plans.set(m, plan);
  const dir = m.teams[m.players[who].team].dir;
  for (const p of m.players) if (!p.isGK && p.id !== who) sim.debugScenario(m, { type: 'place', player: p.id, x: -dir * (6 + (p.id % 5) * 2), z: p.team ? 13 : -13 });
  sim.debugScenario(m, { type: 'place', player: who, x: x * dir, z, yaw: Math.atan2(dir, 0) });
  for (const e of extra) sim.debugScenario(m, e.type === 'place' ? { ...e, x: e.x * dir } : e);
  sim.debugScenario(m, { type: 'give', player: who });
  sim.debugScenario(m, { type: 'clock', secondsLeft: left });
}
/** 반이 끝날 때까지. 돌려주는 값: over 0:00 뒤의 틱, last · buzzer 사건들, sp 필살 슛이 난 틱 */
async function toEnd(m, max = 900, each = null) {
  const { sim } = await lab(); const r = { over: 0, last: [], buzzer: [], sp: 0, end: '', goal: 0, how: '' };
  const per = m.period;
  for (let i = 0; i < max; i++) {
    const sp = !!m.ball.sp, t0 = m.simTick, fly = !!m.ball.shot;
    sim.step(m, []);
    for (const e of m.events) { if (e.type === 'clock' && e.kind === 'last') r.last.push(e); if (e.type === 'clock' && e.kind === 'buzzer') r.buzzer.push(m.simTick); if (e.type === 'goal') r.goal++; }
    if (m.phase !== 'play' || m.period !== per) { r.end = m.phase; r.cut = fly && !r.goal; break; }
    if (m.simTick > t0 && m.clock.limit > 0 && m.clock.ticks >= m.clock.limit) { r.over++; if (sp) r.sp++; }
    if (each) each(m, i, r);
  }
  return r;
}

async function secLAST() {
  const { B, sim, plans } = await lab();
  const MAXT = B.match.buzzer.maxExtendTicks; console.log(`\n■ LAST — 0:00 의 마지막 공격 (3분의 1 = 골라인에서 ${(2 * B.field.halfLength / 3).toFixed(0)} m, 많아야 ${MAXT}틱)`);
  const wob = (who) => (m, p) => (p.id === who ? { mx: Math.floor(m.simTick / 20) % 2 ? 0.6 : -0.6, mz: 0 } : null);
  for (const who of [4, 9]) {
    const t = who < 5 ? 0 : 1; const m = await scene(); await put(m, who, 13, 3, 0.05, wob(who)); const r = await toEnd(m);
    ok(`상대 진영에서 몰면 이어진다 (팀 ${t}, 사건 한 번)`, r.last.length === 1 && r.last[0].team === t && r.over > 60 && r.end === 'halftime', `${r.over}틱`);
    ok(`이어져도 ${MAXT}틱을 넘지 않는다 (팀 ${t})`, r.over <= MAXT, `${r.over}틱`);
    ok(`끝나면 비운다 (팀 ${t})`, m.clock.last === -1 && m.clock.lastUsed === true, `last ${m.clock.last}`);
    // 후반에도 다시
    for (let i = 0; i < 1200 && !(m.phase === 'play' && m.period === 2); i++) sim.step(m, []);
    ok(`후반에는 새로 (팀 ${t})`, m.period === 2 && !m.clock.lastUsed && !m.clock.buzzed && m.clock.buzzer === 0);
    await put(m, who, 13, 3, 0.05, wob(who)); const q = await toEnd(m); ok(`후반에도 쓴다 (팀 ${t})`, q.last.length === 1 && q.over > 60 && q.over <= MAXT && q.end === 'fulltime', `${q.over}틱 ${q.end}`);
  }
  for (const [nm, x] of [['우리 진영', -10], ['가운데', 3]]) { const m = await scene(); await put(m, 4, x, 3, 0.05, stand); const r = await toEnd(m); ok(`${nm}에서 몰면 0:00 에 끝난다`, !r.last.length && r.over === 0 && r.end === 'halftime', `${r.over}틱`); }
  { const m = await scene(); sim.debugScenario(m, { type: 'phase', phase: 'golden' }); for (let i = 0; i < 900 && !(m.phase === 'play' && m.period === 3); i++) sim.step(m, []);
    plans.set(m, wob(4)); sim.debugScenario(m, { type: 'place', player: 4, x: 13 * m.teams[0].dir, z: 3 }); sim.debugScenario(m, { type: 'give', player: 4 }); let n = 0; for (let i = 0; i < 900 && m.phase === 'play'; i++) { sim.step(m, []); n += m.events.filter((e) => e.type === 'clock').length; }
    ok('골든골에서는 쓰지 않는다', m.period === 3 && n === 0 && !m.clock.lastUsed); }
  { const m = await scene(); await put(m, 4, 13, 3, 0.05, wob(4)); const r = await toEnd(m, 900, (mm, i, z) => { if (z.over === 30) sim.debugScenario(mm, { type: 'give', player: 7 }); }); ok('상대가 공을 가지면 끝난다', r.last.length === 1 && r.over >= 30 && r.over <= 33, `${r.over}틱`); }
  { const m = await scene(); await put(m, 4, 9.5, 3, 0.05, (mm, p) => (p.id === 4 ? { mx: -mm.teams[0].dir, mz: 0, sprint: true } : null)); const r = await toEnd(m); ok('공이 3분의 1 을 벗어나면 끝난다', r.last.length === 1 && r.over > 3 && r.over < 90, `${r.over}틱`); }
  // 슛: 이어지는 동안 찬다
  const CUT = MAXT - B.match.buzzer.shotRoom;
  for (const [nm, at] of [['이어지는 중에', 20], ['거의 다 쓰고', CUT - 20], ['막대를 채우다 때가 되어', CUT - 3]]) { const m = await scene(); let on = 0; await put(m, 4, 13, 2, 0.05, (mm, p) => { if (p.id !== 4) return null; const o = mm.clock.ticks - mm.clock.limit; if (o >= at && o < at + 14) { on = 1; return { b: true, mx: mm.teams[0].dir, mz: 0 }; } return on ? { mx: 0.3 * mm.teams[0].dir, mz: 0 } : wob(4)(mm, p); });
    const r = await toEnd(m); ok(`${nm} 찬 슛에도 'buzzer' 가 한 번`, r.last.length === 1 && r.buzzer.length === 1 && r.over <= MAXT && (r.goal > 0 || !r.cut), `${r.over}틱, buzzer ${r.buzzer.length}, 골 ${r.goal}${r.cut ? ', 하늘에서 끊김' : ''}`); }
  { const m = await scene(); let on = false; await put(m, 4, 13, 2, 0.5, (mm, p) => { if (p.id !== 4) return null; const l = mm.clock.limit - mm.clock.ticks; if (l < 24 && l > 12) { on = true; return { b: true, mx: mm.teams[0].dir, mz: 0 }; } return on ? null : null; }); const r = await toEnd(m); ok("0:00 앞에 찬 슛은 전과 같다 ('buzzer' 한 번, 'last' 없음)", r.buzzer.length === 1 && r.last.length === 0 && r.over > 0, `${r.over}틱, 골 ${r.goal}`); }
  { const m = await scene(); await put(m, 4, 5.5, 2, 0.12, (mm, p) => (p.id === 4 ? { b: mm.clock.ticks < mm.clock.limit + 18, mx: mm.teams[0].dir, mz: 0 } : null)); const r = await toEnd(m); ok('3분의 1 밖에서 채우던 막대도 끝까지 (슛 하나)', r.last.length === 1 && r.buzzer.length === 1, `${r.over}틱`); }
  { const m = await scene(); const dir = m.teams[0].dir; await put(m, 4, 3, 12, 0.1, stand, [{ type: 'place', player: 3, x: 19, z: -1 }]); sim.step(m, []);
    sim.debugScenario(m, { type: 'ball', x: 6 * dir, y: 1.2, z: 12, vx: 9 * dir, vy: 6, vz: -8, pass: { kind: 'cross', from: 4, to: 3, tx: 19 * dir, tz: -1, ticks: 60 } }); const r = await toEnd(m); ok('3분의 1 밖에서 골문 앞으로 날아가는 크로스는 끊기지 않는다', r.last.length === 1 && r.over > 10, `${r.over}틱`); }
  for (const [d, want] of [[2, 1], [3, 0]]) { const m = await scene(); m.score[0] = d; await put(m, 9, 13, 3, 0.05, wob(9)); const r = await toEnd(m); ok(`점수 차 ${d}: ${want ? '쓴다' : '쓰지 않는다'}`, r.last.length === want); }
  { const m = await scene({ drama: false }); await put(m, 4, 13, 3, 0.05, wob(4)); const r = await toEnd(m); ok('스위치를 끄면 전과 같이 0:00 에 끝난다', !r.last.length && r.over === 0); }
  { const m = await scene({ drama: ['thud', 'bare'] }); await put(m, 4, 13, 3, 0.05, wob(4)); const r = await toEnd(m); ok('이 토막을 켜지 않은 경기(멈춤 · 맨손만)에서는 쓰지 않는다', !r.last.length && r.over === 0); }
  { const m = await scene({ mySlot: 4 }); await put(m, 4, 13, 3, 0.05, wob(4)); const r = await toEnd(m); ok('도전 모드의 처음 값에서도 쓴다 (시험판 9.1)', r.last.length === 1 && r.over > 0, `${r.over}틱`); }
  { // 이어지는 중에 저장했다가 연다. 진짜 AI 로 끝까지
    const m = await scene({ golden: true }); await put(m, 4, 13, 3, 0.05, wob(4)); for (let i = 0; i < 40; i++) sim.step(m, []); const mid = m.clock.last; plans.delete(m);
    const c = sim.deserialize(sim.serialize(m)); let same = 0, n = 0; for (; n < 6000 && m.phase !== 'ended'; n++) { sim.step(m, []); sim.step(c, []); if (sim.hashMatch(m) === sim.hashMatch(c) && JSON.stringify(m.clock) === JSON.stringify(c.clock)) same++; }
    ok('이어지는 중에 저장했다가 열어도 끝까지 같다', mid === 0 && n > 100 && same === n, `${same} of ${n}틱`); }
  { // 온 경기: 컴퓨터끼리
    const n = Math.max(6, Math.round(40 * Number(arg('n', 1)))); let used = 0, halves = 0, ext = 0, most = 0, goals = 0, bad = 0, cut = 0;
    for (let i = 0; i < n; i++) { const m = await scene({ golden: true }, { seed: 900 + i, half: 30, home: null, away: null }); let over = 0, sp = 0, was = 0, per = 1;
      for (let k = 0; k < 12000 && m.phase !== 'ended'; k++) { const s0 = !!m.ball.sp, t0 = m.simTick, fly = m.ball.shot; sim.step(m, []); if (was && m.phase !== 'play' && was === 1 && m.phase !== 'goal') { was = 2; if (fly && !s0 && m.ball.lastTouch === fly.by && hyp(m.ball.vx, m.ball.vz) > 8) cut++; } if (m.period !== per || m.phase === 'halftime') { if (over) { halves++; ext += over; most = Math.max(most, over - sp); if (over - sp > MAXT) bad++; } over = 0; sp = 0; was = 0; per = m.period; }
        for (const e of m.events) { if (e.type === 'clock' && e.kind === 'last') { used++; was = 1; } if (e.type === 'goal' && was === 1) { goals++; was = 2; } }
        if (m.simTick > t0 && m.phase === 'play' && m.period < 3 && m.clock.ticks >= m.clock.limit) { over++; if (s0) sp++; } } }
    ok(`온 경기 ${n}판: 찬 뒤 아무도 건드리지 않은 슛이 끊기지 않는다`, cut === 0, `${cut}번`); ok(`온 경기 ${n}판: 연장이 ${MAXT}틱을 넘지 않는다`, bad === 0, `마지막 공격 ${used}번 (반마다 ${(used / n / 2).toFixed(2)}), 이어진 반 ${halves}번 평균 ${(ext / Math.max(1, halves) / 60).toFixed(1)}초, 가장 긴 것 ${most}틱, 그 안의 골 ${goals}`); }
}

/** 제침 한 번: 우리 4번이 서 있는 상대 7번의 옆 side m 를 지나 곧게 달린다 → 그동안의 beat 사건들 */
async function runPast(o, side, { times = 1, walk = false, gap = 0 } = {}) {
  const { sim, plans } = await lab(); const out = [];
  const m = await scene({ ...o });
  for (let k = 0; k < times; k++) {
    await put(m, 4, -6, 0, 25, (mm, p) => (p.id === 4 ? { mx: mm.teams[0].dir * (walk ? 0.45 : 1), mz: 0, sprint: !walk } : null), [{ type: 'place', player: 7, x: 0, z: side }]);
    for (let i = 0; i < (walk ? 260 : 130); i++) { sim.step(m, []); for (const e of m.events) if (e.type === 'beat' && e.by === 4 && e.victim === 7) out.push(e); m.players[7].invuln = 0; }
    for (let i = 0; i < gap; i++) sim.step(m, []);
  }
  plans.delete(m); return out;
}
async function secBEAT() {
  const { sim } = await lab(); console.log("\n■ BEAT — '제쳤다' 는 진짜로 제친 것만");
  const one = (L) => L.map((e) => `${e.how}:${e.real}`).join(' ') || '없음';
  { const a = await runPast({}, 1.0); ok('1.0 m 옆을 달려서 지나면 real 이 참', a.length === 1 && a[0].real === true, one(a)); }
  { const a = await runPast({}, 1.9); ok('1.9 m 옆을 지나면 사건은 나고 real 이 거짓', a.length === 1 && a[0].real === false, one(a)); }
  { const a = await runPast({}, 1.0, { walk: true }); ok('걸어서 지나면 참이 아니다', a.every((e) => e.real === false), one(a)); }
  { const a = await runPast({}, 1.0, { times: 2 }); ok('480틱 안의 두 번째는 사건은 나고 real 이 거짓', a.length === 2 && a[0].real === true && a[1].real === false, one(a)); }
  { const a = await runPast({}, 1.0, { times: 2, gap: 480 }); ok('480틱이 지나면 다시 참', a.length === 2 && a[1].real === true, one(a)); }
  { const a = await runPast({ drama: false }, 1.9); ok('스위치가 꺼져 있으면 늘 참', a.length === 1 && a[0].real === true, one(a)); }
  const n = Math.max(6, Math.round(40 * Number(arg('n', 1)))); let all = 0, real = 0; const how = {};
  for (let i = 0; i < n; i++) { const m = await scene({ golden: true }, { seed: 300 + i, half: 60, home: null, away: null }); for (let k = 0; k < 24000 && m.phase !== 'ended'; k++) { sim.step(m, []); for (const e of m.events) if (e.type === 'beat') { all++; if (e.real) { real++; how[e.how] = (how[e.how] || 0) + 1; } } } }
  ok(`컴퓨터끼리 ${n}판(60초 하프): 말하는 제침이 경기마다 2–6번`, real / n >= 2 && real / n <= 6, `${(real / n).toFixed(2)}번 (사건은 ${(all / n).toFixed(2)}번) ${Object.entries(how).map(([k, v]) => `${k} ${v}`).join(' · ')}`);
}

/** 완벽한 태클: 드러난 공을 슬라이딩으로 따낸다. a 가 미는 선수, v 가 공 가진 선수. 돌려줌: 멈춘 틱 */
async function slideOn(o, humans, a, v) {
  const { sim, plans } = await lab();
  const m = await scene(o, { humans }); const dir = m.teams[v < 5 ? 0 : 1].dir;
  await put(m, v, 0, 0, 20, stand, []); for (const T of m.teams) if (T.human >= 0) { const want = T.id === 0 || m.teams[0] === T ? (a < 5 ? a : v) : (a < 5 ? v : a); for (const p of m.players) if (m.teams[p.team] === T && p.ctrl !== -1) p.ctrl = -1; m.players[want].ctrl = T.human; T.ctrl = want; }
  sim.debugScenario(m, { type: 'place', player: a, x: 2.4 * dir, z: 0, yaw: Math.atan2(-dir, 0) }); sim.step(m, humans.map(() => ({})));
  plans.set(m, (mm, p) => (p.id === a ? { b: true, mx: -dir, mz: 0 } : null)); let got = null, stop = 0;
  for (let i = 0; i < 60 && !got; i++) { m.ball.exposed = 20; const cmd = humans.length && m.players[a].ctrl >= 0 ? [{ mx: -dir, mz: 0, a: false, b: true, c: false, s: false, ult: false, sprint: false, switch: false }] : humans.map(() => ({})); sim.step(m, cmd); got = m.events.find((e) => e.type === 'tackle' && e.by === a && e.result === 'clean') || null; }
  if (!got) return { got, stop };
  for (let i = 0; i < 30; i++) { const t = m.simTick; sim.step(m, humans.map(() => ({}))); if (m.simTick !== t) break; stop++; }
  return { got, stop };
}
async function secTACKLE() {
  const { B } = await lab(); const TH = B.drama.thud; console.log('\n■ TACKLE — 완벽한 태클의 멈춤');
  const H = [{ team: 0, device: 'kb' }];
  const show = (r) => (r.got ? `${r.got.how || '-'} ${r.got.perfect === undefined ? '' : r.got.perfect ? 'perfect ' : ''}멈춤 ${r.stop}틱` : '태클이 닿지 않음');
  const mine = await slideOn({}, H, 4, 9), theirs = await slideOn({}, H, 9, 4), ai = await slideOn({}, [], 4, 9), off = await slideOn({ drama: false }, H, 4, 9), career = await slideOn({ mySlot: 4 }, H, 4, 9);
  ok(`사람이 따내면 ${TH.perfectTackle}틱 멈춘다`, mine.got && mine.stop === TH.perfectTackle, show(mine)); ok(`사람이 당해도 ${TH.perfectTackle}틱 멈춘다`, theirs.got && theirs.stop === TH.perfectTackle, show(theirs));
  ok('컴퓨터끼리는 전과 같다', ai.got && ai.stop < TH.perfectTackle, show(ai)); ok('스위치를 끄면 전과 같다', off.got && off.stop < TH.perfectTackle, show(off)); ok('도전 모드의 처음 값에서도 멈춘다', career.got && career.stop === TH.perfectTackle, show(career));
}

/** 색깔을 받는 자리 (3.5): 줄을 합치는 법, 표가 그대로인가, 색깔이 없으면 같은가, 패스의 어긋남에 정말 곱해지는가 */
async function secSTYLE() {
  const { B, sim, plans, D } = await lab(); const { stateHash } = await load('src/sim/debug.js');
  console.log('\n■ STYLE — 색깔을 받는 자리');
  const S = B.ai.style; const before = JSON.stringify(B.ai); const J = JSON.stringify; const H = [{ team: 0, device: 'kb' }];
  const N = J(B.ai.difficulty.normal);
  for (const id of STYLES) {
    const m = await scene({ foeStyle: id }, { cfg: { difficulty: ['normal', 'normal'] } }); const r = m.core.diffRow[1], n = B.ai.difficulty.normal; const bad = [];
    const cap = (k, v) => (B.ai.styleCap[k] ? Math.max(B.ai.styleCap[k][0], Math.min(B.ai.styleCap[k][1], v)) : v);
    for (const [k, v] of Object.entries(S[id].set || {})) if (r[k] !== cap(k, v)) bad.push(k);
    for (const [k, v] of Object.entries(S[id].mul || {})) if (Math.abs(r[k] - cap(k, n[k] * v)) > 1e-9) bad.push(k);
    for (const [k, v] of Object.entries(S[id].add || {})) if (typeof v === 'number' && Math.abs(r[k] - cap(k, n[k] + v)) > 1e-9) bad.push(k);
    for (const k of Object.keys(n)) if (!(k in r)) bad.push(`${k} 없음`);
    for (const k of Object.keys(n.finish)) { const a = S[id].add && S[id].add.finish && S[id].add.finish[k] || 0; if (J(r.finish[k]) !== J(typeof n.finish[k] === 'number' ? n.finish[k] + a : n.finish[k])) bad.push(`finish.${k}`); }
    if (J(m.core.diffRow[0]) !== N) bad.push('0번 팀의 줄이 바뀜');
    ok(`${id}: 1번 팀의 줄에만 합쳐지고 finish 의 다른 칸이 남는다`, !bad.length, bad.join(', '));
  }
  { const a = await scene({ foeStyle: 'body' }, { humans: H }), b = await scene({ foeStyle: 'body' }, { humans: [{ team: 1, device: 'kb' }] }), c = await scene({ foeStyle: 'body' }, { humans: [H[0], { team: 1, device: 'pad0' }] });
    ok('사람이 있으면 사람이 없는 팀에, 사람이 둘이면 아무에게도', [a, b, c].map((m) => m.core.diffRow.map((r) => (r.only ? 1 : 0)).join('')).join(' ') === '01 10 00'); }
  ok('표는 그대로다', J(B.ai) === before);
  { const run = async (o) => { const m = await scene(o, { half: 40 }); let h = ''; for (let i = 0; i < 6000 && m.phase !== 'ended'; i++) { sim.step(m, []); if (i % 50 === 0) h += stateHash(m); } return h; };
    const a = await run({}), b = await run({ foeStyle: null }), c = await run({ foeStyle: 'press' }), d = await run({ foeStyle: 'none' });
    ok('색깔이 없거나 모르는 이름이면 틱마다 같고, 있으면 다르다', a === b && a === d && a !== c); }
  { let own = 0, oldOk = 0; const m = await scene({}, { half: 40 }); const w = await scene({}, { half: 40 }); delete w.core.diffRow; for (let i = 0; i < 3000; i++) { sim.step(m, []); sim.step(w, []); own++; if (stateHash(m) === stateHash(w)) oldOk++; }
    ok('줄이 없는 옛 경기도 열리고 같다', own === oldOk, `${oldOk} / ${own}틱`); }
  { const kick = async (seed, o, pe) => { const m = await scene(o, { seed, cfg: { difficulty: ['normal', 'normal'] } }); if (pe !== undefined) m.core.diffRow[1].passError = pe; const dir = m.teams[1].dir;
      await put(m, 9, 0, 0, 20, (mm, p) => (p.id === 9 ? { a: mm.simTick % 40 < 8, mx: dir } : null), [{ type: 'place', player: 8, x: 9, z: 1 }]);
      for (let i = 0; i < 80; i++) { sim.step(m, []); const e = m.events.find((q) => q.type === 'kick' && q.by === 9); if (e) return Math.atan2(e.vx, e.vz); } return NaN; };
    const r = []; for (let s = 1; s <= 24; s++) { const z = await kick(s, {}, 0), n = await kick(s, {}), q = await kick(s, { foeStyle: 'short' }), t = await kick(s, { foeStyle: 'trick' }); if (Math.abs(n - z) > 1e-4) r.push([(q - z) / (n - z), (t - z) / (n - z)]); }
    const all = (k, v) => r.length >= 12 && r.every((x) => Math.abs(x[k] - v) < 0.02);
    ok('짧은 패스: 한 패스의 어긋남에 .75 가 곱해진다', all(0, 0.75), `${r.length}번, 가운데 ${med(r.map((x) => x[0])).toFixed(3)}`); ok('재주꾼: 한 패스의 어긋남에 1.2 가 곱해진다', all(1, 1.2), `가운데 ${med(r.map((x) => x[1])).toFixed(3)}`); }
}

/** 컴퓨터가 골을 넣는 길 (3.3): 스위치를 끄면 난수를 쓰지 않고, 먼 슛의 골이 5% 를 넘지 않는다 */
async function secATTACK() {
  const { sim } = await lab(); const { stateHash } = await load('src/sim/debug.js'); console.log('\n■ ATTACK — 중거리 슛, 오버헤드킥, 두 번째 크로스');
  const base = arg('base') ? path.resolve(arg('base')) : null;
  { const G = await scene({ drama: false }, { half: 40 }); let k = 0; for (let i = 0; i < 6000 && G.phase !== 'ended'; i++) { sim.step(G, []); if (G.teams.some((T) => T.ai.lgP !== -1) || G.players.some((p) => p.ai.ovK !== -2)) k++; } ok('스위치를 끄면 한 번도 굴리지 않는다', k === 0, `${k}틱`); }
  void base; void stateHash;
  const n = Math.max(6, Math.round(60 * Number(arg('n', 1))));
  const tally = async (o, seed0) => { const r = { goals: 0, far: 0, shots: 0, farShots: 0, over: 0, overG: 0, cross: 0, back: 0, games: n };
    for (let i = 0; i < n; i++) { const m = await scene({ golden: true, ...o }, { seed: seed0 + i, half: 60, home: null, away: null, cfg: {} }); let shot = null, lastCross = null;
      for (let k = 0; k < 30000 && m.phase !== 'ended'; k++) { sim.step(m, []); for (const e of m.events) {
        if (e.type === 'shot') { shot = e; r.shots++; if (e.dist >= 15) r.farShots++; if (e.kind === 'overhead') r.over++; }
        else if (e.type === 'pass' && e.kind === 'cross') { r.cross++; const t = m.players[e.by].team; if (lastCross && lastCross.t === t && lastCross.poss === m.teams[t].ai.poss && lastCross.by !== e.by) r.back++; lastCross = { t, by: e.by, poss: m.teams[t].ai.poss }; }
        else if (e.type === 'goal') { r.goals++; if (shot && shot.team === e.team && shot.dist >= 15 && !shot.special) r.far++; if (shot && shot.kind === 'overhead' && shot.team === e.team) r.overG++; } } } }
    return r; };
  const on = await tally({}, 700), off = await tally({ drama: false }, 700); const p = (a, b) => `${((100 * a) / Math.max(b, 1)).toFixed(1)}%`;
  console.log(`  켬: 골 ${on.goals}, 슛 ${on.shots}, 15 m 밖 슛 ${on.farShots} (골 ${on.far}), 오버헤드 ${on.over} (골 ${on.overG}), 크로스 ${on.cross}, 되받은 크로스 ${on.back}`);
  console.log(`  끔: 골 ${off.goals}, 슛 ${off.shots}, 15 m 밖 슛 ${off.farShots} (골 ${off.far}), 오버헤드 ${off.over} (골 ${off.overG}), 크로스 ${off.cross}, 되받은 크로스 ${off.back}`);
  ok(`중거리 슛의 골은 모든 골의 5% 를 넘지 않는다 (${n}판)`, on.far / Math.max(on.goals, 1) <= 0.05, `${p(on.far, on.goals)} (끄면 ${p(off.far, off.goals)})`);
  ok('중거리 슛이 실제로 나온다', on.farShots > off.farShots, `${(on.farShots / n).toFixed(2)}번 (끄면 ${(off.farShots / n).toFixed(2)}번)`);
  ok('같은 공격에서 되받아 올리는 크로스가 없다', on.back === 0, `${on.back}번 (끄면 ${off.back}번)`);
}

const SECTIONS = { LAST: secLAST, BEAT: secBEAT, TACKLE: secTACKLE, STYLE: secSTYLE, ATTACK: secATTACK };

if (MAIN) {
  if (arg('run')) await runStyle(arg('run'));
  else if (argv.includes('--judge')) { judge(argv.slice(argv.indexOf('--judge') + 1).filter((x) => x.endsWith('.json')), Number(arg('min', 200))); finish(); }
  else { const only = (arg('only', '') || '').split(',').filter(Boolean); for (const k of Object.keys(SECTIONS)) if (!only.length || only.includes(k)) await SECTIONS[k](); finish(); }
}
