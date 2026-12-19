// 모드 로직(컵 대회 · 드림팀 · 수련)의 인수 검사 (ui-modes, ARCHITECTURE 18.4 M4).
// 실행: node tools/simtest/modes_proof.mjs [--quick] [--seed N]   (herokick 폴더에서. 실패가 있으면 종료 코드 1)
//   (1) 컵: 사람 팀의 경기까지 화면 없이 자동으로 돌려 우승 팀이 나올 때까지. 걸음마다(라운드 경계 포함) 저장하고
//       새 저장 객체로 다시 읽어(새로 고침 흉내) 같은지, 다시 읽은 컵으로 이어 가는지. 같은 시드면 같은 대진 · 같은 결과.
//   (2) 드림팀: 올바른 편성 하나와 틀린 편성(같은 영웅 둘 · 골키퍼 둘 · 주장 없음 …)의 막는 이유, 저장 · 읽기 · 지우기,
//       드림팀으로 화면 없는 경기 한 판.
//   (3) 수련: 과제 10개마다 장면을 놓고, 시범 입력(createDemo)으로 통과 · 아무것도 안 하면 실패. 기록 저장.
// --quick 은 (1)의 같은 시드 다시 돌리기를 결과 비교 대신 대진 비교만 한다.
import { loadData, listTeams, getTeam, BALANCE } from '../../src/data/index.js';
import { checkMatch, checkEvent } from '../schema.mjs';

await loadData();
const sim = await import('../../src/sim/index.js');
const { createSave } = await import('../../src/core/save.js');
const T = await import('../../src/ui/tournament.js');
const D = await import('../../src/ui/dreamteam.js');
const P = await import('../../src/ui/practice.js');
const { TEXT } = await import('../../src/ui/text.js');

const args = process.argv.slice(2);
const QUICK = args.includes('--quick');
const SEED = (() => { const i = args.indexOf('--seed'); return i >= 0 ? Number(args[i + 1]) : 20261219; })();

let fails = 0;
let passes = 0;
function check(name, ok, detail = '') {
  if (ok) passes += 1; else fails += 1;
  process.stdout.write(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}\n`);
  return ok;
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** localStorage 흉내 (Map). 새로 고침은 같은 저장소 위에 새 createSave 를 만드는 것으로 흉내 낸다 */
function memStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); }, map: m };
}
/** 쓰기 · 읽기마다 던지는 저장소 (사생활 보호 모드의 Safari 같은 것) */
const throwingStorage = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); }, removeItem() { throw new Error('denied'); } };

const t0 = Date.now();

// ── (1) 컵 대회 ────────────────────────────────────────────────────────────────

function playCup(seed, human, opts = {}) {
  const storage = memStorage();
  let save = createSave({ storage });
  let cup = T.startCup(save, { human, seed, difficulty: 'normal', halfSeconds: 60, hazards: true });
  const log = { steps: 0, reloads: 0, roundTrips: [], humanMatches: 0, simMatches: 0, intents: [], cupStatus: [] };
  let guard = 0;
  for (;;) {
    const step = T.nextStep(cup);
    if (step.type === 'done' || guard++ > 20) break;
    const roundBefore = cup.round;
    if (step.type === 'human') {
      // 사람의 경기: 경기 장면이 여는 Intent 를 확인하고, 그 경기는 AI 끼리 자동으로 돌린 결과를 사람의 결과로 넣는다
      const intent = T.cupIntent(cup, { device: 'script' });
      log.intents.push(intent);
      const summary = T.simulateFixture(cup, step.fixture.id, sim);
      cup = T.recordHumanResult(save, intent.context.cup, summary);
      log.humanMatches += 1;
    } else {
      const summary = T.simulateFixture(cup, step.fixture.id, sim);
      cup = T.recordResult(cup, step.fixture.id, summary);
      T.saveCup(save, cup);
      log.simMatches += 1;
    }
    log.steps += 1;
    log.cupStatus.push(T.cupStatus(cup));
    // 새로 고침: 같은 저장소 위의 새 저장 객체로 다시 읽는다 — 걸음마다(라운드 경계 포함) 같아야 하고, 다시 읽은 것으로 잇는다
    const before = JSON.stringify(cup);
    save = createSave({ storage });
    const loaded = T.loadCup(save);
    const boundary = cup.round !== roundBefore;
    log.roundTrips.push({ step: log.steps, boundary, round: cup.round, ok: JSON.stringify(loaded) === before });
    cup = loaded || cup;
    log.reloads += 1;
    if (opts.onStep) opts.onStep(cup);
  }
  return { cup, save, storage, log };
}

const human = 'kor';
const ca = T.createCup({ human, seed: SEED });
const cb = T.createCup({ human, seed: SEED });
check('cup: same seed gives the same bracket', same(ca, cb) && same(ca.teams, cb.teams));
const others = [SEED + 1, SEED + 2, SEED + 3].map((s) => T.createCup({ human, seed: s }).teams.join(','));
check('cup: other seeds give other draws', others.some((x) => x !== ca.teams.join(',')), others[0]);
check('cup: 8 teams, rounds 4/2/1', ca.teams.length === 8 && new Set(ca.teams).size === 8 && ca.rounds.map((r) => r.fixtures.length).join() === '4,2,1');
check('cup: final on the moon, others from the pool', ca.rounds[2].pitch === BALANCE.modes.cup.finalPitch && ca.rounds.slice(0, 2).every((r) => BALANCE.modes.cup.pitchPool.includes(r.pitch) && r.pitch !== 'moon'));
check('cup: difficulty steps only in the final', ca.rounds.map((r) => r.difficulty).join() === 'normal,normal,hard', ca.rounds.map((r) => r.difficulty).join());
check('cup: round names', [0, 1, 2].map(T.roundName).join() === BALANCE.modes.cup.rounds.join());

const tc = Date.now();
const A = playCup(SEED, human);
const cupMs = Date.now() - tc;
const cup = A.cup;
check('cup: played to a champion', !!cup.champion && cup.round === 3 && T.nextStep(cup).type === 'done', `champion ${cup.champion}, ${A.log.humanMatches} human + ${A.log.simMatches} sim matches, ${(cupMs / 1000).toFixed(1)} s`);
check('cup: every step saved and reloaded identically', A.log.roundTrips.every((r) => r.ok), A.log.roundTrips.map((r) => (r.ok ? '' : 'x') + r.step).join(' '));
const boundaries = A.log.roundTrips.filter((r) => r.boundary);
check('cup: round boundaries round-trip (8강->4강->결승->우승)', boundaries.length === 3 && boundaries.every((r) => r.ok), boundaries.map((r) => 'r' + r.round).join(' '));
check('cup: all 7 fixtures have results', cup.rounds.every((r) => r.fixtures.every((f) => f.result && [f.a, f.b].includes(f.result.winner))));
const advanceOk = cup.rounds.slice(1).every((r, ri) => r.fixtures.every((f, i) => {
  const prev = cup.rounds[ri].fixtures;
  return f.a === prev[i * 2].result.winner && f.b === prev[i * 2 + 1].result.winner;
}));
check('cup: winners advance into the next round slots', advanceOk);
check('cup: champion = winner of the final', cup.champion === cup.rounds[2].fixtures[0].result.winner);
check('cup: scores agree with winners (no draws)', cup.rounds.every((r) => r.fixtures.every((f) => f.result.score[0] !== f.result.score[1] || f.result.golden || f.result.judged)));
const hi = A.log.intents[0];
check('cup: human intent is a real match config (team 0 human, mode cup)', !!hi && hi.type === 'match' && hi.config.home === human && hi.config.humans.length === 1 && hi.config.humans[0].team === 0 && hi.config.mode === 'cup' && hi.context.mode === 'cup' && hi.context.cup.seed === cup.seed);
check('cup: human intent config accepted by createMatch', (() => { try { sim.createMatch({ ...hi.config, headless: true }); return true; } catch (e) { return false; } })());
const humanFixtures = cup.rounds.flatMap((r) => r.fixtures).filter((f) => f.a === human || f.b === human);
const lostAt = humanFixtures.find((f) => f.result.winner !== human);
check('cup: human matches = rounds survived + 1 (or 3 if champion)', A.log.humanMatches === (cup.champion === human ? 3 : humanFixtures.length) && (!lostAt || humanFixtures.indexOf(lostAt) === humanFixtures.length - 1));
check('cup: status at the end', T.cupStatus(cup) === (cup.champion === human ? 'won' : 'lost'));
check('cup: bracket view', (() => { const v = T.bracketView(cup); return v.length === 3 && v[2].fixtures[0].played && v[0].fixtures.every((f) => f.a && f.b && f.score); })());
// 같은 시드로 처음부터 다시: 결과까지 같아야 한다
if (!QUICK) {
  const B = playCup(SEED, human);
  check('cup: same seed replays to the identical cup (results included)', same(B.cup, cup), `champion ${B.cup.champion}`);
}
// 우승 기록 · 마치기
const recBefore = T.loadRecords(A.save)[human];
const fin = T.finishCup(A.save, cup);
const recAfter = T.loadRecords(createSave({ storage: A.storage }))[human];
check('cup: finish records a title only when the human won, and clears the cup', !T.hasCup(createSave({ storage: A.storage })) && (fin.won ? recAfter && recAfter.cups === 1 : !recAfter || !recAfter.cups) && !recBefore);
// 중간에 그만두기 · 망가진 저장 · 던지는 저장소
{
  const st = memStorage();
  const s = createSave({ storage: st });
  T.startCup(s, { human: 'egy', seed: 5 });
  check('cup: hasCup after start', T.hasCup(createSave({ storage: st })));
  T.abandonCup(s);
  check('cup: abandon clears the save', !T.hasCup(createSave({ storage: st })));
  st.setItem('herokick.cup', JSON.stringify({ v: 1, kind: 'cup', seed: 1, teams: ['kor'], rounds: [] }));
  check('cup: broken save is ignored', T.loadCup(createSave({ storage: st })) === null);
  st.setItem('herokick.cup', '{not json');
  check('cup: unparsable save is ignored', T.loadCup(createSave({ storage: st })) === null);
  const ts = createSave({ storage: throwingStorage });
  const c = T.startCup(ts, { human: 'jpn', seed: 9 });
  check('cup: throwing localStorage falls back to memory', same(T.loadCup(ts), c));
}
// 프레임마다 조금씩 돌리는 러너 = 한 번에 돌린 결과
{
  const c = T.createCup({ human, seed: SEED });
  const f = T.pendingFixtures(c)[0];
  const r = T.createFixtureRunner(c, f.id, sim);
  let last = -1; let mono = true; let frames = 0;
  while (!r.run(8)) { const p = r.progress(); if (p < last) mono = false; last = p; frames += 1; if (frames > 100000) break; }
  const s1 = r.summary();
  const s2 = T.simulateFixture(c, f.id, sim);
  check('cup: chunked runner = one-shot run, progress rises to 1', same(s1, s2) && mono && r.progress() === 1, `${frames} frames`);
}
// 보기용 가짜 컵
check('cup: sampleCup for uilab', (() => { const s = T.sampleCup(7, 5); return s.rounds[0].fixtures.every((f) => f.result) && s.round === 1 && T.bracketView(s)[1].fixtures[0].played; })());

// ── (2) 드림팀 ─────────────────────────────────────────────────────────────────

const codes = (d) => D.validateDream(d).errors.map((e) => e.code);
const valid = {
  id: 'dream1', name: '세계 연합', colors: { ...D.DREAM_KITS[3] }, captain: 'napoleon',
  lineup: ['khufu', 'heracles', 'zhuge_liang', 'king_arthur', 'napoleon'],
};
check('dream: valid lineup accepted', D.validateDream(valid).ok, codes(valid).join(','));
check('dream: national captain keeps the ultimate', (() => { const k = D.captainPerk(valid); return k.nationalCaptain && !!k.ultimate; })());
check('dream: other captain has no ultimate', (() => { const k = D.captainPerk({ ...valid, captain: 'heracles' }); return !k.nationalCaptain && k.ultimate === null; })());
const invalid = [
  ['duplicate hero', { ...valid, lineup: ['khufu', 'heracles', 'napoleon', 'king_arthur', 'napoleon'] }, 'duplicate'],
  ['two goalkeepers', { ...valid, lineup: ['khufu', 'nelson', 'zhuge_liang', 'king_arthur', 'napoleon'] }, 'twoGk'],
  ['no captain', { ...valid, captain: null }, 'noCaptain'],
  ['field hero in GK slot', { ...valid, lineup: ['heracles', 'odysseus', 'zhuge_liang', 'king_arthur', 'napoleon'] }, 'gkSlot'],
  ['captain not in lineup', { ...valid, captain: 'cleopatra' }, 'captain'],
  ['empty slot', { ...valid, lineup: ['khufu', null, 'zhuge_liang', 'king_arthur', 'napoleon'] }, 'empty'],
  ['bad name', { ...valid, name: '' }, 'name'],
  ['name with a glyph the font lacks', { ...valid, name: '별★팀' }, 'name'],
  ['bad colours', { ...valid, colors: { primary: 'red', secondary: '#000000', accent: '#FFFFFF' } }, 'colors'],
];
const st2 = memStorage();
const dsave = createSave({ storage: st2 });
for (const [label, d, code] of invalid) {
  const c = codes(d);
  const r = D.saveDream(dsave, 1, d);
  check(`dream: refuses ${label} -> ${code}`, c[0] === code && !r.ok && r.errors[0].code === code && D.loadDream(createSave({ storage: st2 }), 1) === null, c.join(','));
}
check('dream: every refusal reason has Korean text', D.DREAM_ERRORS.every((c) => typeof TEXT[D.dreamErrorKey({ code: c })] === 'string') && typeof TEXT['dream.defaultName'] === 'string');
check('dream: newDream is valid out of the box', listTeams().every((t, i) => D.validateDream(D.newDream(i % 3, { base: t.id })).ok));
check('dream: setSlot swaps and refuses GK into field', (() => {
  let d = D.newDream(0, { base: 'kor' });
  const swapped = D.setSlot(d, 1, d.lineup[2]);
  const refused = D.setSlot(d, 2, 'khufu');
  return swapped.lineup[1] === d.lineup[2] && swapped.lineup[2] === d.lineup[1] && same(refused.lineup, d.lineup) && D.validateDream(swapped).ok;
})());
check('dream: sanitizeName drops glyphs and trims to 10', D.sanitizeName('  드림★팀   만세!! ABCDEFGHIJK ') === '드림팀 만세 ABC');
const saved = D.saveDream(dsave, 1, valid);
const reloaded = D.loadDream(createSave({ storage: st2 }), 1);
check('dream: save and reload (herokick.dream.1)', saved.ok && same(reloaded, D.toTeam(valid)) && st2.map.has('herokick.dream.1') && JSON.parse(st2.map.get('herokick.dream.1')).v === 1);
check('dream: listDreams', (() => { const l = D.listDreams(createSave({ storage: st2 })); return l.length === 3 && l[0] === null && l[1] && l[1].name === '세계 연합' && l[2] === null; })());
// 나라 팀과 색이 같은 드림팀: resolveKits 가 원정 색을 바꾼다
const clashing = { ...valid, id: 'dream2', name: 'KOR TWIN', colors: { ...getTeam('kor').colors } };
const kits = D.previewKits('kor', clashing);
check('dream: kit clash with a national team is resolved', kits[0].primary !== kits[1].primary || kits[0].secondary !== kits[1].secondary, `${kits[0].primary} vs ${kits[1].primary}`);
// 드림팀으로 화면 없는 경기 한 판 (cfg.debug 불변식 + schema)
{
  const runner = sim.createRunner({ home: D.toTeam(reloaded), away: 'fra', pitch: 'grass', halfSeconds: 60, seed: 5, debug: true });
  let schemaErr = 0; let ticks = 0;
  while (runner.match.phase !== 'ended' && ticks < 30000) {
    runner.run(1, 1);
    ticks += 1;
    for (const ev of runner.match.events) if (checkEvent(ev, runner.match).length) schemaErr += 1;
    if (ticks % 600 === 0 && checkMatch(runner.match).length) schemaErr += 1;
  }
  const s = runner.summary();
  check('dream: headless match with a dream team ends cleanly', runner.match.phase === 'ended' && s.home.id === 'dream1' && s.home.name === '세계 연합' && schemaErr === 0 && runner.match.teams[0].ultimate !== null,
    `${s.score.join('-')} in ${ticks} ticks, schema errors ${schemaErr}`);
  const r2 = sim.createRunner({ home: 'kor', away: D.toTeam(clashing), pitch: 'moon', halfSeconds: 10, seed: 6 });
  while (!r2.run(1000)) { /* */ }
  const ks = r2.match.teams.map((x) => x.colors.primary);
  check('dream: dream team as away side with a clashing kit plays', r2.match.phase === 'ended' && ks[0] !== ks[1], ks.join(' vs '));
}
check('dream: delete', D.deleteDream(dsave, 1) && D.loadDream(createSave({ storage: st2 }), 1) === null);

// ── (3) 수련 과제 ──────────────────────────────────────────────────────────────

function runDrill(id, mode, opts = {}) {
  const home = opts.home || 'kor';
  // 경기와 같은 설정으로 돈다. opts.debug 면 cfg.debug 의 틱마다 불변식 검사(위반이면 step 이 던진다)도 켠다
  const cfg = { ...P.drillConfig(id, { home, device: 'script', seed: opts.seed || 1 }), debug: !!opts.debug };
  const m = sim.createMatch(cfg);
  const run = P.createDrillRun(id, { home });
  const demo = P.createDemo(id);
  let steps = 0; let schemaErr = 0;
  while (run.status === 'running' && steps < 80000) {
    const inp = mode === 'demo' ? demo(m, run) : sim.neutralInput();
    sim.step(m, [inp]);
    P.drillTick(run, m, sim);
    steps += 1;
    if (steps % 300 === 0 && checkMatch(m).length) schemaErr += 1;
  }
  return { run, m, steps, schemaErr };
}

const psave = createSave({ storage: memStorage() });
for (const d of P.DRILLS) {
  const keys = P.drillKeys(d.id);
  const textOk = [keys.name, keys.desc, ...Object.values(keys.goals)].every((k) => typeof TEXT[k] === 'string');
  const pass = runDrill(d.id, 'demo');
  const idle = runDrill(d.id, 'idle');
  let dbg;
  try { dbg = runDrill(d.id, 'demo', { debug: true }).run.status; } catch (e) { dbg = 'threw ' + e.message; }
  const pg = P.drillProgress(pass.run);
  const ig = P.drillProgress(idle.run);
  const rec = P.recordDrill(psave, pass.run);
  P.recordDrill(psave, idle.run);
  check(`practice ${String(d.n).padStart(2)} ${d.id.padEnd(7)}: demo passes, idle fails`,
    pass.run.status === 'passed' && idle.run.status === 'failed' && textOk && rec.newBest && pass.schemaErr + idle.schemaErr === 0 && idle.run.ticks >= idle.run.limit && dbg === 'passed',
    `demo ${(pass.run.ticks / 60).toFixed(1)}s (debug ${dbg}) [${pg.goals.map((g) => g.id + ' ' + g.shown + '/' + g.need).join(', ')}]  idle ${ig.done}/${ig.total} goals at ${(idle.run.ticks / 60).toFixed(0)}s, served ${idle.run.served}`);
}
{
  const recs = P.loadPracticeRecords(psave);
  check('practice: records saved per drill (herokick.practice)', P.practiceDoneCount(psave) === 10 && P.DRILLS.every((d) => recs[d.id].done && recs[d.id].clears === 1 && recs[d.id].bestSec > 0));
  // 더 느린 통과는 최고 기록을 바꾸지 않는다
  const slow = { ...runDrill('combo', 'demo').run };
  slow.ticks += 600;
  const r = P.recordDrill(psave, slow);
  check('practice: a slower clear keeps the best time', !r.newBest && r.record.clears === 2 && r.record.bestSec === recs.combo.bestSec);
}
// 드림팀으로 수련: 필살 돌파가 없는 편성이면 ⑨ 의 돌파 목표는 없다
{
  const noDribble = { id: 'dream0', name: 'WALL', colors: { ...D.DREAM_KITS[1] }, captain: 'yi_sunsin', lineup: ['khufu', 'yi_sunsin', 'tomoe_gozen', 'xiang_yu', 'roland'] };
  const run0 = P.createDrillRun('special', { home: noDribble });
  const r = runDrill('special', 'demo', { home: noDribble });
  check('practice: dream team without dribble specials - drill 9 waives that goal and passes', run0.goals.find((g) => g.id === 'spDribble').need === 0 && r.run.status === 'passed');
  const r2 = runDrill('shot', 'demo', { home: D.toTeam(valid) });
  check('practice: drill with a dream team', r2.run.status === 'passed');
}
// 다른 나라 팀으로도 시범이 통한다 (시드 2)
{
  const bad = [];
  for (const t of listTeams()) {
    if (t.id === 'kor') continue;
    for (const d of P.DRILLS) { const r = runDrill(d.id, 'demo', { home: t.id, seed: 2 }); if (r.run.status !== 'passed') bad.push(t.id + ':' + d.id); }
  }
  check('practice: demos pass for all 8 national teams', bad.length === 0, bad.join(' '));
}
// 자유 연습: 허수아비가 공을 가지면 30틱 뒤 사람에게 돌려준다
{
  const m = sim.createMatch({ ...P.practiceConfig({ dummy: 'still', device: 'script' }), debug: true });
  const fr = P.createFreeRun();
  let k = 0;
  while (m.phase !== 'play' && k++ < 600) { sim.step(m, [sim.neutralInput()]); P.freeTick(fr, m, sim); }
  sim.debugScenario(m, { type: 'give', player: 7 });
  let returnedAt = -1;
  for (let i = 0; i < 120 && returnedAt < 0; i++) { sim.step(m, [sim.neutralInput()]); if (P.freeTick(fr, m, sim)) returnedAt = i; }
  for (let i = 0; i < 3; i++) sim.step(m, [sim.neutralInput()]);
  check('practice: free practice returns the ball after 30 ticks', returnedAt >= P.RESET_TICKS - 1 && returnedAt <= P.RESET_TICKS + 2 && m.ball.owner === m.teams[0].ctrl, `at ${returnedAt}`);
  const cfg = P.practiceConfig({ dummy: 'attack', infiniteKi: false });
  check('practice: free practice config (no clock, dummy, ki)', cfg.practice.noClock && cfg.practice.dummy === 'attack' && cfg.practice.infiniteKi === false && cfg.mode === 'practice');
  const it = P.drillIntent('clash', { home: 'gre' });
  check('practice: drill intent carries the lesson id', it.type === 'match' && it.context.mode === 'practice' && it.context.lesson === 'clash' && it.context.cup === null);
  check('practice: hero move list', P.heroMoves('napoleon').some((x) => x.kind === 'ultimate') && P.heroMoves('khufu').every((x) => x.kind !== 'dribble'));
}

const sec = ((Date.now() - t0) / 1000).toFixed(1);
process.stdout.write(`\nmodes_proof  ${fails === 0 ? 'PASS' : 'FAIL'}  ${passes} passed, ${fails} failed  (${sec} s)\n`);
process.exit(fails === 0 ? 0 : 1);
