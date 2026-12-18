// 스크립트 입력으로 sim-core 의 핵심 동작을 증명한다 (sim-core-2 인수 검사).
// 실행: node tools/simtest/proof.mjs  (herokick 폴더에서. 실패가 있으면 종료 코드 1)
// 사람(team 0, device 'script')이 조종하는 2번 선수에 입력을 넣고, 나머지는 ScriptAI 가 가만히 세워 둔다(시나리오별 손 하나만 움직임).
import { loadData } from '../../src/data/index.js';
import { makeSim } from '../../src/sim/core.js';
import { FallbackSpecials } from '../../src/sim/fallback.js';
import { checkEvent, checkMatch } from '../schema.mjs';
import { shotOnGoal } from '../../src/sim/keeper.js';
import { stun } from '../../src/sim/players.js';
await loadData();

let hook = null;     // 시나리오가 거는 AI 손: (match) => void (중립 명령 뒤에 불린다)
const ScriptAI = {
  initAI(m) { for (const T of m.teams) T.ai = {}; for (const p of m.players) p.ai = {}; },
  thinkAI(m) {
    for (const p of m.players) {
      if (p.ctrl !== -1) continue;
      const c = p.cmd;
      c.mx = 0; c.mz = 0; c.a = false; c.b = false; c.c = false; c.s = false; c.ult = false; c.sprint = false; c.switch = false; c.gk = null;
      if ('passTo' in c) c.passTo = -1;
    }
    if (hook) hook(m);
  },
  aiClashMash() { return 0; },
  aiGkSpecial() { return { use: false, grade: 'ok' }; },
};
const sim = makeSim({ ai: ScriptAI, specials: FallbackSpecials });
const N = () => ({ mx: 0, mz: 0, a: false, b: false, c: false, s: false, ult: false, sprint: false, switch: false });
let schemaErrs = 0;

function run(m, ticks, inputFn, until) {
  const evs = [];
  for (let k = 0; k < ticks; k++) {
    const inp = N();
    if (inputFn) inputFn(inp, k, m, evs);
    sim.step(m, [inp]);
    for (const ev of m.events) { evs.push({ k, tick: m.tick, ...ev }); if (checkEvent(ev, m).length) schemaErrs++; }
    if (checkMatch(m, { deep: true }).length) schemaErrs++;
    if (until && until(m, evs)) break;
  }
  return evs;
}

function setup(seed, away = 'fra', headless = true) {
  hook = null;
  const m = sim.createMatch({ home: 'kor', away, pitch: 'grass', seed, headless, debug: true, humans: [{ team: 0, device: 'script' }], options: { autoSwitch: 'off', hazards: false } });
  run(m, 400, null, (mm) => mm.phase === 'play');
  if (m.phase !== 'play') throw new Error('never reached play');
  return m;
}

const PI2 = Math.PI / 2;
/** 모두를 비켜 세운다. spots = { id: [x, z, yaw] } 로 덮어쓴다. */
function stage(m, spots, extra = []) {
  const base = { 0: [-20.5, 0, PI2], 1: [-12, 11, PI2], 3: [-6, 11, PI2], 4: [-12, -11, PI2], 5: [20.5, 0, -PI2], 6: [14, 11, -PI2], 7: [8, 11, -PI2], 8: [14, -11, -PI2], 9: [8, -11, -PI2], 2: [-6, -11, PI2] };
  const all = { ...base, ...spots };
  for (const id of Object.keys(all)) sim.debugScenario(m, { type: 'place', player: Number(id), x: all[id][0], z: all[id][1], yaw: all[id][2] });
  for (const sc of extra) sim.debugScenario(m, sc);
  run(m, 1);
}

const results = [];
function report(name, ok, detail) { results.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  ${detail}`); }
const find = (evs, pred) => evs.find(pred);

// 1) 패스가 동료에게 닿는다
{
  const m = setup(11);
  stage(m, { 2: [-6, 0, PI2], 3: [4, 0, -PI2] }, [{ type: 'give', player: 2 }]);
  // 찬 뒤에는 스틱을 놓는다 — 패스를 받는 3번에게 조종이 넘어가므로(switchPlayer) 계속 밀면 3번이 공에서 달아난다
  const evs = run(m, 150, (inp, k) => { inp.mx = k < 4 ? 1 : 0; inp.a = k < 3; }, (mm, e) => e.some((x) => x.type === 'passDone'));
  const sw = find(evs, (e) => e.type === 'switchPlayer');
  const pass = find(evs, (e) => e.type === 'pass' && e.by === 2);
  const done = find(evs, (e) => e.type === 'passDone' && e.by === 2);
  report('pass reaches teammate', !!(pass && done && done.to === 3 && m.ball.owner === 3),
    `pass{kind:${pass && pass.kind}, to:${pass && pass.to}, speed:${pass && pass.speed.toFixed(1)}} switchPlayer{to:${sw && sw.to}} passDone{to:${done && done.to}} at k=${done && done.k}, owner=${m.ball.owner}`);
}

// 1b) 원터치: 3번(AI)이 공이 오기 직전 A 를 눌러 받자마자 내준다
{
  const m = setup(12);
  stage(m, { 2: [-6, 0, PI2], 3: [4, 0, -PI2], 4: [4, -8, PI2] }, [{ type: 'give', player: 2 }]);
  // 조종이 3번으로 넘어온 뒤, 공이 2.5 m 안에 오면 A 를 눌러 둔다(원터치 창 12틱) — 스틱은 4번 쪽(−z)
  let pressed = false;
  const evs = run(m, 200, (inp, k, mm) => {
    if (k < 4) { inp.mx = 1; inp.a = k < 3; return; }
    const b = mm.ball; const q = mm.players[3];
    if (q.ctrl >= 0 && b.mode === 'free' && Math.hypot(b.x - q.x, b.z - q.z) < 2.5) { inp.mz = -1; if (!pressed) { inp.a = true; pressed = true; } }
  }, (mm, e) => e.some((x) => x.type === 'passDone' && x.by === 3));
  const ot = find(evs, (e) => e.type === 'pass' && e.by === 3);
  const done = find(evs, (e) => e.type === 'passDone' && e.by === 3);
  report('one-touch pass (A buffered before arrival)', !!(ot && ot.oneTouch && done && done.oneTouch),
    `pass by 3 {oneTouch:${ot && ot.oneTouch}, to:${ot && ot.to}} passDone{to:${done && done.to}, oneTouch:${done && done.oneTouch}}`);
}

// 2) 모은 슛이 빈 골문에 들어간다
{
  const m = setup(13);
  stage(m, { 2: [9, 0, PI2], 5: [12, 12, -PI2] }, [{ type: 'give', player: 2 }]);
  const evs = run(m, 240, (inp, k) => { inp.mx = 1; inp.b = k < 42; }, (mm, e) => e.some((x) => x.type === 'goal'));
  const shot = find(evs, (e) => e.type === 'shot' && e.by === 2);
  const charged = evs.filter((e) => e.type === 'shotCharged' && e.by === 2).map((e) => e.stage).join('>');
  const goal = find(evs, (e) => e.type === 'goal');
  report('charged shot scores on empty goal', !!(shot && goal && goal.team === 0 && goal.scorer === 2),
    `shotCharged ${charged}; shot{charge:${shot && shot.charge.toFixed(2)}, perfect:${shot && shot.perfect}, speed:${shot && shot.speed.toFixed(1)}} goal{team:${goal && goal.team}, scorer:${goal && goal.scorer}} score=${m.score.join(':')}`);
}

// 3) A 3연타가 넘어뜨린다
{
  const m = setup(14);
  stage(m, { 2: [0, 0, PI2], 7: [0.9, 0, -PI2], 9: [12, -11, -PI2] }, [{ type: 'give', player: 9 }]);
  const evs = run(m, 120, (inp, k) => { inp.a = k % 2 === 0; }, (mm, e) => e.some((x) => x.type === 'knockdown'));
  const hits = evs.filter((e) => e.type === 'hit' && e.attacker === 2).map((e) => `${e.kind}/${e.cls}`);
  const kd = find(evs, (e) => e.type === 'knockdown');
  const combo = evs.filter((e) => e.type === 'combo').map((e) => e.count ?? e.n ?? '?');
  report('3-hit combo knocks down', !!(kd && kd.victim === 7 && kd.by === 2 && hits.length === 3),
    `hits ${hits.join(' > ')}; knockdown{victim:${kd && kd.victim}, by:${kd && kd.by}, cause:${kd && kd.cause}} victim state=${m.players[7].state}`);
}

// 4) 슬라이딩 태클이 공을 빼앗는다 (깔끔한 탈취 확률은 수비 능력 30–75% — 여러 시드)
{
  const tally = { clean: 0, ball: 0, other: 0 }; let sample = '';
  for (let seed = 20; seed < 30; seed++) {
    const m = setup(seed);
    // 공을 가진 7번이 −x 를 보고 서 있고, 2번이 정면 3.2 m 에서 공을 향해 미끄러진다
    stage(m, { 7: [0, 0, -PI2], 2: [-3.2, 0, PI2] }, [{ type: 'give', player: 7 }]);
    const evs = run(m, 80, (inp, k) => { inp.mx = 1; inp.b = k < 2; }, (mm, e) => e.some((x) => x.type === 'tackle'));
    const t = find(evs, (e) => e.type === 'tackle' && e.by === 2);
    const r = t ? t.result : 'none';
    if (r === 'clean' && m.ball.owner === 2) tally.clean++; else if (r === 'ball' && m.ball.owner !== 7) tally.ball++; else tally.other++;
    if (!sample && r === 'clean') sample = `seed ${seed}: tackle{result:clean, victim:${t.victim}} owner=${m.ball.owner} possession=${(find(evs, (e) => e.type === 'possession') || {}).how}`;
  }
  report('slide tackle steals', tally.clean > 0 && tally.other === 0, `10 front tackles: clean steal ${tally.clean}, knocked loose ${tally.ball}, failed ${tally.other}; ${sample}`);
}

// 5) 완벽 회피 뒤 반격 (상대 7번이 잽을 걸고, 2번이 맞기 직전 구르기 → 다가가 A)
{
  const m = setup(15);
  stage(m, { 2: [0, 0, PI2], 7: [0.95, 0, -PI2], 9: [12, -11, -PI2] }, [{ type: 'give', player: 9 }]);
  let pressAt = 2; let dodged = -1; let counterPress = false; let slowSeen = null;
  let k0 = 0;
  hook = (mm) => { if (k0 === pressAt) mm.players[7].cmd.a = true; };
  const evs = run(m, 200, (inp, k, mm, e) => {
    k0 = k + 1;
    if (k === pressAt + 1) { inp.c = true; inp.mz = 1; }
    if (dodged < 0 && e.some((x) => x.type === 'perfectDodge')) dodged = k;
    // 요청은 12단계에서 합쳐져 다음 틱부터 걸린다 (10.2절)
    if (dodged >= 0 && !slowSeen && mm.time.scale < 1) slowSeen = `time.scale ${mm.time.scale}, attacker ts ${mm.players[7].ts}, dodger ts ${mm.players[2].ts}`;
    if (dodged >= 0 && mm.players[2].state !== 'dodge') {
      const me = mm.players[2]; const o = mm.players[7];
      const d = Math.hypot(o.x - me.x, o.z - me.z);
      if (d > 1.0) { inp.mx = (o.x - me.x) / d; inp.mz = (o.z - me.z) / d; } else if (!counterPress) { inp.a = true; counterPress = true; }
    }
  }, (mm, e) => e.some((x) => x.type === 'hit' && x.attacker === 2));
  const pd = find(evs, (e) => e.type === 'perfectDodge');
  const hit = find(evs, (e) => e.type === 'hit' && e.attacker === 2);
  const swing = find(evs, (e) => e.type === 'swing' && e.by === 2);
  report('perfect dodge triggers counter', !!(pd && pd.by === 2 && slowSeen && hit && hit.cls === 'counter' && swing && swing.counter),
    `perfectDodge{by:${pd && pd.by}, against:${pd && pd.against}} slowmo{${slowSeen}}; swing{counter:${swing && swing.counter}} hit{kind:${hit && hit.kind}, cls:${hit && hit.cls}} ball owner=${m.ball.owner}`);
}

// 6) 골키퍼: 약한 슛은 잡고, 강한 슛은 쳐낸다 (스틱 +x 로 골키퍼 정면을 겨눈다)
function keeperTry(seed, holdB) {
  const m = setup(seed);
  stage(m, { 2: [12, 0, PI2], 5: [20.6, 0, -PI2] }, [{ type: 'give', player: 2 }]);
  // 겨냥은 접촉 틱의 스틱으로 다시 정한다 — 접촉(놓은 뒤 5틱)까지 +x 를 잡고 있어야 골키퍼 정면(tz = 0)으로 간다
  const evs = run(m, 200, (inp, k) => { inp.mx = k < holdB + 10 ? 1 : 0; inp.b = k < holdB; }, (mm, e) => e.some((x) => x.type === 'catch' || x.type === 'parry' || x.type === 'goal'));
  const shot = find(evs, (e) => e.type === 'shot');
  const res = find(evs, (e) => e.type === 'catch' || e.type === 'parry' || e.type === 'goal');
  const save = find(evs, (e) => e.type === 'save');
  return { shot, res, save, cs: m.players[5].d.catchSpeed };
}
{
  let weak = null; let hard = null;
  for (let seed = 30; seed < 40 && !(weak && weak.res && weak.res.type === 'catch'); seed++) weak = keeperTry(seed, 1);
  for (let seed = 40; seed < 50 && !(hard && hard.res && hard.res.type === 'parry'); seed++) hard = keeperTry(seed, 44);
  report('keeper catches weak shot', !!(weak.res && weak.res.type === 'catch' && weak.save && weak.save.kind === 'catch'),
    `shot speed ${weak.shot && weak.shot.speed.toFixed(1)} (catchSpeed ${weak.cs.toFixed(1)}) -> ${weak.res && weak.res.type}{from:${weak.res && weak.res.from}} save{kind:${weak.save && weak.save.kind}}`);
  report('keeper parries hard shot', !!(hard.res && hard.res.type === 'parry' && hard.save && hard.save.kind === 'parry'),
    `shot speed ${hard.shot && hard.shot.speed.toFixed(1)} perfect:${hard.shot && hard.shot.perfect} (catchSpeed ${hard.cs.toFixed(1)}) -> ${hard.res && hard.res.type}{speed:${hard.res && hard.res.speed && hard.res.speed.toFixed(1)}} save{kind:${hard.save && hard.save.kind}}`);
}

// 7) 골키퍼 다이빙 명령 (6.4절의 cmd.gk): 구석으로 가는 슛을 keeper.shotOnGoal 로 읽고 그쪽으로 몸을 던진다
{
  let got = null;
  for (let seed = 50; seed < 60 && !(got && got.res && got.res.type !== 'goal'); seed++) {
    const m = setup(seed);
    stage(m, { 2: [11, 0, PI2], 5: [20.6, 0, -PI2] }, [{ type: 'give', player: 2 }]);
    const S = {};
    let dived = false;
    hook = (mm) => {
      const g = mm.players[5];
      if (dived || !shotOnGoal(mm, 1, S)) return;
      if (S.t <= 16) { g.cmd.gk = { act: 'dive', z: S.z, y: S.y }; dived = true; }
    };
    const evs = run(m, 200, (inp, k) => { inp.mx = k < 30 ? 0.6 : 0; inp.mz = k < 30 ? -0.8 : 0; inp.b = k < 20; }, (mm, e) => e.some((x) => x.type === 'catch' || x.type === 'parry' || x.type === 'goal'));
    got = { seed, dive: find(evs, (e) => e.type === 'gkDive'), res: find(evs, (e) => e.type === 'catch' || e.type === 'parry' || e.type === 'goal'), save: find(evs, (e) => e.type === 'save'), shot: find(evs, (e) => e.type === 'shot') };
  }
  hook = null;
  report('keeper dive command saves a corner shot', !!(got.dive && got.res && got.res.type !== 'goal' && got.save),
    `seed ${got.seed}: shot{tz:${got.shot && got.shot.tz.toFixed(2)}, speed:${got.shot && got.shot.speed.toFixed(1)}} gkDive{side:${got.dive && got.dive.side}, h:${got.dive && got.dive.h}, tz:${got.dive && got.dive.tz.toFixed(2)}} -> ${got.res && got.res.type} save{kind:${got.save && got.save.kind}}`);
}

// 8) 속박(8.4절 players.stun — sim-specials 가 부르는 API): stun 사건, 시간이 다하면 stunEnd{broken:false}, 맞으면 stunEnd{broken:true}
{
  const m = setup(61);
  stage(m, { 2: [0, 0, PI2], 7: [0.9, 0, -PI2], 9: [12, -11, -PI2] }, [{ type: 'give', player: 9 }]);
  // 스텝 사이에서 부른다 — 실제로는 sim-specials 가 8단계(updateSpecials) 안에서 부른다
  stun(m, m.players[7], { ticks: 40, by: 2, sub: 'dizzy' });
  const stunEv = m.events.find((e) => e.type === 'stun');
  const evA = run(m, 80, null, (mm, e) => e.some((x) => x.type === 'stunEnd'));
  const endA = find(evA, (e) => e.type === 'stunEnd');
  stun(m, m.players[7], { ticks: 120, by: 2, sub: 'dizzy' });
  const evB = run(m, 60, (inp, k) => { inp.a = k === 2; }, (mm, e) => e.some((x) => x.type === 'stunEnd'));
  const endB = find(evB, (e) => e.type === 'stunEnd');
  const hitB = find(evB, (e) => e.type === 'hit');
  report('stun: timeout and hit-break both end it', !!(stunEv && endA && endA.broken === false && endB && endB.broken === true && hitB),
    `stun{kind:${stunEv && stunEv.kind}, ticks:${stunEv && stunEv.ticks}} -> stunEnd{broken:${endA && endA.broken}} after ${endA && endA.k + 1} ticks; re-stun + jab -> hit{kind:${hitB && hitB.kind}} stunEnd{broken:${endB && endB.broken}}, victim state ${m.players[7].state}`);
}

// 9) 화면이 있는 경기(headless:false): 골 뒤 공이 그물에 닿고(net), 사람이 연출 단계를 건너뛴다(skip, skipAfter 60틱 뒤)
{
  const m = setup(62, 'fra', false);
  stage(m, { 2: [9, 0, PI2], 5: [12, 12, -PI2] }, [{ type: 'give', player: 2 }]);
  let goalK = -1;
  const evs = run(m, 500, (inp, k, mm, e) => {
    if (goalK < 0) { inp.mx = 1; inp.b = k < 42; }
    if (goalK < 0 && e.some((x) => x.type === 'goal')) goalK = k;
    if (goalK >= 0 && mm.phase === 'goal' && mm.phaseTick >= 62) inp.a = (k % 2) === 0;
  }, (mm, e) => e.some((x) => x.type === 'skip'));
  const net = find(evs, (e) => e.type === 'net');
  const skip = find(evs, (e) => e.type === 'skip');
  const hs = find(evs, (e) => e.type === 'goal');
  report('headful goal: net event and human skip', !!(hs && net && skip && skip.phase === 'goal'),
    `goal{team:${hs && hs.team}} net{goal:${net && net.goal}, speed:${net && net.speed.toFixed(1)}} skip{phase:${skip && skip.phase}} then phase ${m.phase}`);
}

// 10) 공중 공 타이밍 (GDD 6.7): 가슴 높이로 떨어지는 공에 B 를 누르는 틱을 바꿔 본다 — 이상적 접촉 10틱 전 ±4 가 perfect
{
  const rows = [];
  for (let press = 22; press <= 38; press += 2) {
    const m = setup(70);
    stage(m, { 2: [12, 0, PI2], 5: [20.5, 6, -PI2] }, [{ type: 'ball', x: 12.5, y: 1.0, z: 8, vx: 0, vy: 6.5, vz: -12 }]);
    let contact = null;
    const evs = run(m, 80, (inp, k, mm) => {
      inp.b = k === press;
      const q = mm.players[2];
      if (contact === null && q.state === 'aerial') contact = q.act.contact;
    }, (mm, e) => e.some((x) => (x.type === 'shot' || x.type === 'whiff' || x.type === 'trap') && x.by === 2));
    const r = evs.find((x) => (x.type === 'shot' || x.type === 'whiff' || x.type === 'trap') && x.by === 2);
    rows.push({ press, contact, r });
  }
  const perf = rows.filter((x) => x.r && x.r.type === 'shot' && x.r.perfect);
  const slop = rows.filter((x) => x.r && x.r.type === 'shot' && x.r.kind === 'volley' && !x.r.perfect);
  report('aerial volley timing (perfect vs sloppy)', perf.length > 0 && slop.length > 0 && perf.every((x) => x.contact >= 6 && x.contact <= 14) && perf[0].r.speed > slop[0].r.speed,
    rows.map((x) => `B@${x.press}:${x.r ? (x.r.type === 'shot' ? `${x.r.kind}${x.r.perfect ? '*' : ''}(t${x.contact},${x.r.speed.toFixed(0)})` : x.r.type) : '-'}`).join(' '));
}

// 11) 몸싸움 (GDD 6.2): 스프린트 드리블이 서 있는 수비와 부딪힌다.
//     스프린트 터치 직후 5틱은 공이 노출(6.1)이라, 발을 뻗을 수 있는 수비는 정면 충돌 전에 공을 먼저 뺏는다(먼저 이것을 확인).
//     그래서 몸싸움은 발을 못 뻗는 수비(방금 공을 잃어 reacq > 0)로 본다: 수비의 reacq 를 매 틱 2 이상으로 잡아 둔다.
{
  const sprintInto = (seed, cid, did, power, holdReacq, human) => {
    const m = setup(seed);
    stage(m, { [cid]: [-4, 0, PI2], [did]: [2, 0, -PI2], ...(cid !== 2 ? { 2: [-6, -11, PI2] } : {}) }, [{ type: 'give', player: cid }]);
    if (power) { m.players[cid].stats.power = power[0]; m.players[did].stats.power = power[1]; }
    hook = (mm) => {
      const q = mm.players[cid];
      if (!human && q.hasBall) { q.cmd.mx = 1; q.cmd.sprint = true; }
      if (holdReacq) mm.players[did].reacq = Math.max(mm.players[did].reacq, 2);
    };
    const out = { steal: null, jostle: null, speedAt: 0, after: null, defState: null, slowT: 0 };
    run(m, 120, (inp) => { if (human) { inp.mx = 1; inp.sprint = true; } }, (mm, e) => {
      out.steal = out.steal || e.find((x) => x.type === 'steal') || null;
      if (!out.jostle) { out.jostle = e.find((x) => x.type === 'jostle' && x.a === cid) || null; if (out.jostle) { out.speedAt = mm.players[cid].speed; out.slowT = mm.core.pl[cid].slowT; out.defState = `${mm.players[did].state}:${mm.players[did].sub}`; out.poise = mm.players[did].poise; out.at = mm.tick; } }
      return !!out.steal || (out.jostle && mm.tick >= out.at + 8);
    });
    out.after = m.players[cid].speed;
    hook = null;
    return out;
  };
  const ready = sprintInto(81, 3, 9, null, false, false);
  const win = sprintInto(81, 3, 9, null, true, false);            // 힘 10 → 힘 5
  const lose = sprintInto(81, 2, 6, null, true, true);            // 사람 2번 힘 5 → 힘 9
  const even = sprintInto(81, 3, 9, [7, 6], true, false);         // 차이 1
  const ok = !!(ready.steal && !ready.jostle && win.jostle && win.defState.startsWith('stagger') && lose.jostle && lose.slowT > 0 && lose.after < lose.speedAt * 0.8 && even.jostle && !even.defState.startsWith('stagger') && even.slowT === 0);
  report('body contest (power diff >= 2)', ok,
    `ready defender: steal:${ready.steal && ready.steal.how} jostle:${!!ready.jostle}; power 10 vs 5: jostle -> defender ${win.defState} poise ${win.poise && win.poise.toFixed(0)}; power 5 vs 9: carrier slowT ${lose.slowT}, speed ${lose.speedAt.toFixed(1)} -> ${lose.after.toFixed(1)} m/s; power 7 vs 6: defender ${even.defState}, slowT ${even.slowT}`);
}

console.log(`schema errors (checkEvent every event + checkMatch deep every tick): ${schemaErrs}`);
const fails = results.filter((r) => !r.ok).length;
console.log(fails ? `FAIL ${fails}/${results.length}` : `PASS ${results.length}/${results.length}`);
process.exit(fails || schemaErrs ? 1 : 0);
