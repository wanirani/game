// 모드 로직(컵 대회 · 드림팀 · 수련)의 인수 검사 (ui-modes, ARCHITECTURE 18.4 M4).
// 실행: node tools/simtest/modes_proof.mjs [--quick] [--seed N] [--drill cross,guard]   (herokick 폴더에서. 실패가 있으면 종료 코드 1)
//   (1) 컵: 사람 팀의 경기까지 화면 없이 자동으로 돌려 우승 팀이 나올 때까지. 걸음마다(라운드 경계 포함) 저장하고
//       새 저장 객체로 다시 읽어(새로 고침 흉내) 같은지, 다시 읽은 컵으로 이어 가는지. 같은 시드면 같은 대진 · 같은 결과.
//   (2) 드림팀: 올바른 편성 하나와 틀린 편성(같은 영웅 둘 · 골키퍼 둘 · 주장 없음 …)의 막는 이유, 저장 · 읽기 · 지우기,
//       드림팀으로 화면 없는 경기 한 판.
//   (3) 수련: 과제 12개마다 장면을 놓고, 시범 입력(createDemo)으로 두 조작 방식 모두 통과 · 아무것도 안 하면 실패. 기록 저장.
//       글(data/text_practice.js)은 방식 · 장치마다 단추 칩이 비지 않는지. 사람 흉내(반응 0.2~0.3초, 때와 방향의 오차)로 과제를 깰 수 있는지.
//   해설: 2^31 을 넘는 시드로도 40열쇠의 줄이 모두 나오는지.
// --quick 은 (1)의 같은 시드 다시 돌리기를 결과 비교 대신 대진 비교만 한다. --drill 은 (3)을 그 과제들로만 돌린다.
import { loadData, listTeams, getTeam, BALANCE } from '../../src/data/index.js';
import { checkMatch, checkEvent } from '../schema.mjs';

await loadData();
const sim = await import('../../src/sim/index.js');
const { createSave } = await import('../../src/core/save.js');
const T = await import('../../src/ui/tournament.js');
const D = await import('../../src/ui/dreamteam.js');
const P = await import('../../src/ui/practice.js');
const { TEXT } = await import('../../src/ui/text.js');
const { PRACTICE_TEXT } = await import('../../src/data/text_practice.js');
const { capTable } = await import('../../src/ui/screens/help_body.js');

const args = process.argv.slice(2);
const QUICK = args.includes('--quick');
const ONLY = (() => { const i = args.indexOf('--drill'); return i >= 0 ? args[i + 1].split(',') : null; })();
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

// ── 해설: 큰 시드 ──────────────────────────────────────────────────────────────
// 시드는 부호 없는 32비트다. 2^31 을 넘는 시드(컵 경기의 절반)에서 해설 줄의 번호가 음수가 되어 오류 창이 뜬 일이 있다 (시험판 5) — 진짜 알림 층을 그 시드로 돌린다.
{
  const { Notices } = await import('../../src/ui/notices.js');
  const { COMMENTARY_KEYS } = await import('../../src/data/commentary.js');
  const { getHero } = await import('../../src/data/index.js');
  const heroId = getTeam('kor').lineup[1];
  for (const seed of [7, 3000000000, 4000000000]) {
    const bad = [];
    let said = 0;
    try {
      const n = new Notices({ ctx: { data: { getHero } } });
      n.begin({ cfg: { seed, humans: [{ team: 0 }] }, players: [], tick: 0 });
      for (const key of COMMENTARY_KEYS) for (let i = 0; i < 12; i++) {
        n.lastLine = null;
        n._say({ key, vars: { heroId } }, { tick: i });
        const l = n.lastLine && n.lastLine.line;
        if (typeof l === 'string' && l && !l.includes('undefined') && !l.includes('{')) said += 1; else bad.push(`${key}: ${l}`);
      }
    } catch (e) { bad.push(String(e && e.message || e)); }
    check(`commentary: every key speaks with seed ${seed}`, bad.length === 0 && said === COMMENTARY_KEYS.length * 12, bad.length ? bad.slice(0, 3).join(' / ') : `${said} lines`);
  }
}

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
  // 시범은 사람이 고른 조작 방식으로 논다 (screens/practice.js drillSession) — opts.scheme 'football'(기본값) | 'classic'
  const scheme = opts.scheme || 'football';
  const cfg = { ...P.drillConfig(id, { home, device: 'script', seed: opts.seed || 1 }), debug: !!opts.debug };
  const m = sim.createMatch(cfg);
  m.cfg.controlScheme = scheme;
  const run = P.createDrillRun(id, { home, scheme, device: opts.device || 'kb' });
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

const SCHEMES = ['football', 'classic'];
const DEVICES = ['kb', 'pad', 'touch'];
/** 과제의 글: 이름 · 설명 · 목표 · 한 줄 안내가 있고, 그 방식 · 장치에 없는 단추를 누르라고 하지 않는가 → 틀린 것들 */
function drillTextProblems(id) {
  const keys = P.drillKeys(id);
  const bad = [];
  for (const scheme of SCHEMES) for (const device of DEVICES) {
    const caps = capTable(scheme, device);
    caps.CMOD = device === 'kb' ? caps.CURL.slice(1) : [];      // screens/practice.js handsOf 와 같다
    for (const k of [keys.name, keys.desc, ...Object.values(keys.goals), ...Object.values(keys.how)]) {
      const s = [`${k}.${device}.${scheme}`, `${k}.${device}`, `${k}.${scheme}`, k].map((x) => PRACTICE_TEXT[x]).find((x) => typeof x === 'string');
      if (!s) { bad.push(`${k} 없음`); continue; }
      for (const [, name] of s.matchAll(/\{(\w+)\}/g)) if (!(caps[name] || [])[0] || caps[name][0] === '-') bad.push(`${scheme}/${device} ${k} {${name}}`);
    }
  }
  return bad;
}

const DRILLS = P.DRILLS.filter((d) => !ONLY || ONLY.includes(d.id));
const psave = createSave({ storage: memStorage() });
for (const d of DRILLS) {
  const textBad = drillTextProblems(d.id);
  const pass = runDrill(d.id, 'demo');
  const classic = runDrill(d.id, 'demo', { scheme: 'classic' });
  const idle = runDrill(d.id, 'idle');
  let dbg;
  try { dbg = runDrill(d.id, 'demo', { debug: true }).run.status; } catch (e) { dbg = 'threw ' + e.message; }
  const pg = P.drillProgress(pass.run);
  const ig = P.drillProgress(idle.run);
  const rec = P.recordDrill(psave, pass.run);
  P.recordDrill(psave, idle.run);
  check(`practice ${String(d.n).padStart(2)} ${d.id.padEnd(7)}: demo passes, idle fails`,
    pass.run.status === 'passed' && classic.run.status === 'passed' && idle.run.status === 'failed' && textBad.length === 0 && rec.newBest && pass.schemaErr + idle.schemaErr === 0 && idle.run.ticks >= idle.run.limit && dbg === 'passed',
    `${textBad.slice(0, 3).join(', ')}demo football ${(pass.run.ticks / 60).toFixed(1)}s, classic ${classic.run.status === 'passed' ? (classic.run.ticks / 60).toFixed(1) + 's' : 'failed'} (debug ${dbg}) [${pg.goals.map((g) => g.id + ' ' + g.shown + '/' + g.need).join(', ')}]  idle ${ig.done}/${ig.total} goals at ${(idle.run.ticks / 60).toFixed(0)}s, served ${idle.run.served}`);
}
if (!ONLY) {
  const recs = P.loadPracticeRecords(psave);
  check('practice: records saved per drill (herokick.practice)', P.practiceDoneCount(psave) === 12 && P.DRILLS.every((d) => recs[d.id].done && recs[d.id].clears === 1 && recs[d.id].bestSec > 0));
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
// 다른 나라 팀으로도 시범이 통한다 (시드 2, 두 조작 방식)
{
  const bad = [];
  for (const t of listTeams()) {
    if (t.id === 'kor') continue;
    for (const scheme of SCHEMES) for (const d of DRILLS) {
      const r = runDrill(d.id, 'demo', { home: t.id, seed: 2, scheme });
      if (r.run.status !== 'passed') bad.push(`${t.id}:${d.id}/${scheme}`);
    }
  }
  check('practice: demos pass for all 8 national teams in both schemes', bad.length === 0, bad.join(' '));
  const slide = runDrill('tackle', 'demo', { device: 'touch' });
  check('practice: tackle demo slides with A (football touch)', slide.run.status === 'passed', `${(slide.run.ticks / 60).toFixed(1)}s`);
}

// 사람 흉내: 시범처럼 딱 맞게 누르지 않는다. 장면을 보고 0.2~0.3초 뒤에 움직이고, 누르는 때는 3~6틱(표준편차) 어긋나고, 키보드는 화면의
// 8방향으로만 민다. 화면의 한 줄 안내(practice.how.*)가 시키는 것만 한다. 손마다 시드 넷 중 셋은 제한 시간 안에 깨야 한다.
{
  const HANDS = [['football', 'kb'], ['football', 'touch'], ['classic', 'kb'], ['classic', 'pad']];
  const SEEDS = 4;
  const YAW = ((BALANCE.camera.views.diagonal.yawDeg || 0) * Math.PI) / 180;
  const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

  function randomOf(seed) {
    let s = seed >>> 0;
    const u = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    return { u, i: (a, b) => a + Math.floor(u() * (b - a + 1)), g: (sd) => sd * Math.sqrt(-2 * Math.log(Math.max(1e-9, u()))) * Math.cos(2 * Math.PI * u()) };
  }

  /** 두 손: press(단추, 틱) · stick(세계 방향) → 그 방식 · 장치의 입력 기록 */
  function handsOf(scheme, device, r) {
    const fb = scheme === 'football';
    const keys = { A: 'a', B: 'b', C: 'c', S: 's', LOB: 'lob', THR: 'through', HIT: fb ? 'b' : 'a', SLIDE: fb ? 'lob' : 'b' };
    const caps = capTable(scheme, device);
    const down = new Map();
    let mx = 0; let mz = 0; let sprint = false; let mod = null;
    return {
      device,
      has: (n) => (n === 'LOB' || n === 'THR' ? device !== 'touch' : true) && caps[n].length > 0,     // 터치의 로빙은 A 를 길게
      press(n, ticks) { const k = keys[n]; if (!down.has(k)) down.set(k, ticks); },
      release(n) { down.delete(keys[n]); },
      swipe() { mod = 'curl'; },
      stick(x, z, run = false) {
        sprint = run;
        if (!x && !z) { mx = 0; mz = 0; return; }
        let a = Math.atan2(z, x) - YAW;
        a = device === 'kb' ? Math.round(a / (Math.PI / 4)) * (Math.PI / 4) : a + r.g(0.09);
        const len = device === 'touch' && !run ? 0.8 : 1;
        mx = Math.cos(a + YAW) * len; mz = Math.sin(a + YAW) * len;
      },
      input() {
        const c = { ...sim.neutralInput(), mx, mz, sprint, shotMod: mod };
        mod = null;
        for (const [k, n] of [...down]) { c[k] = true; if (n <= 1) down.delete(k); else down.set(k, n - 1); }
        return c;
      },
    };
  }

  const wait = function* (n) { for (let i = 0; i < n; i++) yield; };
  const go = (h, me, t, run) => h.stick(t.x - me.x, t.z - me.z, run);
  /** 패스하면 받는 동료를 조종하게 된다: 반응한 뒤 공이 떨어질 자리(뜬 공) · 공 바로 앞(구르는 공)으로 간다 */
  const meetBall = function* (s, h, r) {
    yield* wait(r.i(12, 18));
    for (let i = 0, next = 0; i < 200 && s.live() && s.m.ball.mode === 'free'; i++) {
      if (i >= next) {
        next = i + r.i(6, 10);
        const b = s.m.ball; const me = s.me();
        const fall = b.y > 0.6 ? (b.vy + Math.sqrt(b.vy * b.vy + 19.6 * b.y)) / 9.8 : 0.15;
        const at = { x: b.x + b.vx * fall * 0.93 + r.g(0.5), z: b.z + b.vz * fall * 0.93 + r.g(0.5) };
        if (far(at, me) < 0.7) h.stick(0, 0); else go(h, me, at, far(at, me) > 3);
      }
      yield;
    }
    h.stick(0, 0);
  };
  /** 과제마다 사람의 순서 (yield 한 번 = 한 틱). s = { m, run, me(), foe(), live(), done(목표) } */
  const PLAY = {
    *move(s, h, r) { let d = 1; for (;;) { h.stick(d, 0, true); yield* wait(r.i(55, 95)); d = -d; } },
    *pass(s, h, r) {
      for (let k = 0; ; k++) {
        while (!s.live() || !s.me().hasBall) yield;
        yield* wait(r.i(12, 18));
        const me = s.me();
        if (!me.hasBall) continue;
        const long = s.done('short');
        const to = s.m.players.filter((p) => p.team === 0 && !p.isGK && p.id !== me.id).sort((a, b) => far(a, me) - far(b, me))[long ? 2 : 0];
        go(h, me, to);
        yield* wait(r.i(5, 12));
        const n = !long || (h.has('THR') && k % 2) ? r.i(4, 10) : r.i(15, 40);
        if (long && h.device === 'touch') { yield* wait(BALANCE.input.touch.lobHoldTicks); h.press('LOB', n - BALANCE.input.touch.lobHoldTicks + 1); }      // A 를 길게 = 로빙 (ui/touch.js)
        else h.press(!long ? 'A' : h.has('THR') && k % 2 ? 'THR' : h.has('LOB') ? 'LOB' : 'A', n);
        yield* wait(n + r.i(6, 16));
        h.stick(0, 0);
        yield* meetBall(s, h, r);
        yield* wait(12);
      }
    },
    *shot(s, h, r, curl = false) {
      for (;;) {
        while (!s.live() || !s.me().hasBall) yield;
        yield* wait(r.i(12, 18));
        if (!s.me().hasBall) continue;
        h.press('B', 1e9);
        for (let i = 0; i < 30 && s.me().state !== 'charge'; i++) yield;
        const at = Math.max(8, Math.round((s.me().pf + s.me().pt) / 2 + r.g(curl ? 4 : 3)));      // 금빛 구간의 한가운데를 노린다
        for (let i = 0; i < 70 && s.me().state === 'charge' && s.me().stateTick < at; i++) yield;
        if (curl) { if (h.device === 'touch') h.swipe(); else h.press('C', r.i(4, 8)); yield* wait(6); }
        h.release('B');
        yield* wait(60);
      }
    },
    *curve(s, h, r) { yield* PLAY.shot(s, h, r, true); },
    *aerial(s, h, r) {
      let served = -1;
      for (;;) {
        while (!s.live() || s.run.served === served) yield;
        served = s.run.served;
        const lead = 10 + r.g(6);
        for (let i = 0; i < 200 && s.live() && s.run.served === served && s.m.ball.mode === 'free'; i++) {
          const b = s.m.ball; const me = s.me();
          const v2 = b.vx * b.vx + b.vz * b.vz;
          const eta = v2 > 1 ? (((me.x - b.x) * b.vx + (me.z - b.z) * b.vz) / v2) * 60 : -1;
          if (eta >= 0 && eta <= lead) { h.press('B', r.i(4, 9)); break; }
          yield;
        }
        yield* wait(20);
      }
    },
    *combo(s, h, r) {
      for (;;) {
        while (!s.live()) yield;
        yield* wait(r.i(12, 18));
        for (let i = 0; i < 40 && s.live() && far(s.foe(), s.me()) > 1.35; i++) { go(h, s.me(), s.foe()); yield* wait(r.i(5, 9)); }
        const beat = r.i(9, 14);
        for (let i = 0; i < 4 && s.live(); i++) { go(h, s.me(), s.foe()); h.press('HIT', r.i(3, 6)); yield* wait(beat + r.i(-2, 2)); }
        h.stick(0, 0);
        yield* wait(r.i(15, 30));
      }
    },
    *tackle(s, h, r) {
      for (;;) {
        while (!s.live()) yield;
        yield* wait(r.i(12, 18));
        const { served } = s.run;
        const barge = s.done('tackle');
        const key = !barge && h.has('SLIDE') ? 'SLIDE' : 'HIT';
        const near = barge ? 1.6 + 1.4 * r.u() : key === 'SLIDE' ? 1.8 + 1.4 * r.u() : 0.9 + 0.5 * r.u();
        for (let i = 0; i < 400 && s.live() && s.run.served === served; i++) {
          if (i % 9 === 0) go(h, s.me(), s.foe(), barge);
          if (far(s.foe(), s.me()) < near) { h.press(key, r.i(4, 9)); break; }
          yield;
        }
        yield* wait(r.i(30, 50));
        h.stick(0, 0);
        yield* wait(20);
      }
    },
    *dodge(s, h, r) {
      let served = -1; let near = 0; let used = false; let until = -1; let cool = 0;
      for (;;) {
        yield;
        const me = s.me();
        for (const e of s.m.events) if (e.type === 'perfectDodge' && e.by === me.id) { until = s.m.tick + BALANCE.combat.perfectDodge.counterTicks; cool = r.i(12, 18); }
        cool -= 1;
        if (s.m.tick < until && !me.hasBall) {
          const foe = s.m.players.filter((p) => p.team === 1 && !p.isGK && p.state !== 'down').sort((a, b) => far(a, me) - far(b, me))[0];
          if (cool <= 0) { go(h, me, foe); if (far(foe, me) < 1.5) { h.press('HIT', 4); cool = r.i(8, 12); } }
          continue;
        }
        if (!s.live()) continue;
        if (s.run.served !== served) { served = s.run.served; near = 2.3 + r.g(0.45); used = false; h.stick(0, 0); }
        if (!used && far(s.foe(), me) < near) { h.press('C', r.i(4, 9)); used = true; }
      }
    },
    *special(s, h, r) {
      for (;;) {
        while (!s.live()) yield;
        yield* wait(r.i(12, 18));
        h.stick(P.nextGoal(s.run) === 'spDefense' ? 0 : 1, 0);
        yield* wait(5);
        h.press('S', r.i(4, 10));
        yield* wait(r.i(70, 120));
      }
    },
    *cross(s, h, r) {
      for (;;) {
        while (!s.live() || !s.me().hasBall) yield;
        yield* wait(r.i(12, 18));
        const { served } = s.run, me = s.me();
        if (!me.hasBall) continue;
        go(h, me, { x: me.x + 1, z: 0 });                                   // 골문 쪽으로 (대각선 아무 데나)
        yield* wait(r.i(5, 12));
        const n = r.i(15, 40);
        if (h.device === 'touch') { yield* wait(BALANCE.input.touch.lobHoldTicks); h.press('LOB', n - BALANCE.input.touch.lobHoldTicks + 1); } else h.press(h.has('LOB') ? 'LOB' : 'A', n);
        yield* wait(n + 2);
        h.stick(0, 0);
        // 머리 위 고리가 금색일 때 누른다: 띠의 한가운데에서 때가 어긋난다
        const off = r.g(5);
        for (let i = 0; i < 200 && s.live() && s.run.served === served; i++) {
          const g = s.m.teams[0].hint;
          if (g.hd >= 0 && g.hd <= (g.hdLo + g.hdHi) / 2 + off) { h.press('B', r.i(4, 9)); break; }
          yield;
        }
        yield* wait(40);
      }
    },
    *guard(s, h, r) {
      for (;;) {
        while (!s.live()) yield;
        yield* wait(r.i(12, 18));
        const { served } = s.run, key = h.has('SLIDE') ? 'SLIDE' : 'HIT', near = 1.8 + 1.4 * r.u();
        for (let i = 0; i < 400 && s.live() && s.run.served === served; i++) {
          if (i % 9 === 0) go(h, s.me(), s.foe());
          if (s.foe().hasBall && far(s.foe(), s.me()) < near) { h.press(key, r.i(4, 9)); break; }
          yield;
        }
        yield* wait(r.i(30, 50));
        h.stick(0, 0);
      }
    },
    *clash(s, h, r) {
      let ring = null; let off = 0; let gap = 0;
      for (;;) {
        yield;
        const pr = s.m.prompt;
        if (pr && pr.team === 0 && pr.pressed < 0) {
          if (ring !== pr.start) { ring = pr.start; off = r.g(5); }
          if (pr.ideal - s.m.simTick <= 1 + off) h.press('S', 5);
        } else if (s.m.clash && s.m.clash.stage === 'struggle' && (gap -= 1) <= 0) { h.press('S', 3); gap = r.i(6, 9); }
      }
    },
  };

  function humanRun(id, scheme, device, seed) {
    const m = sim.createMatch(P.drillConfig(id, { home: 'kor', device: device === 'touch' ? 'touch' : 'kb', seed }));
    m.cfg.controlScheme = scheme;
    const run = P.createDrillRun(id, { home: 'kor', scheme, device });
    const r = randomOf(seed * 7919 + 13);
    const h = handsOf(scheme, device, r);
    const s = {
      m, run, me: () => m.players[m.teams[0].ctrl], foe: () => m.players[run.mem.victim],
      live: () => run.stage === 'live' && m.phase === 'play' && run.since > 1,
      done: (g) => { const x = run.goals.find((y) => y.id === g); return x.n >= x.need; },
    };
    const play = PLAY[id](s, h, r);
    for (let k = 0; run.status === 'running' && k < 40000; k++) { play.next(); sim.step(m, [h.input()]); P.drillTick(run, m, sim); }
    return run;
  }

  for (const d of DRILLS) {
    const parts = []; let ok = true;
    for (const [scheme, device] of HANDS) {
      const runs = Array.from({ length: SEEDS }, (_, i) => humanRun(d.id, scheme, device, i + 1));
      const n = runs.filter((x) => x.status === 'passed').length;
      if (n < SEEDS - 1) ok = false;
      parts.push(`${scheme}/${device} ${n}/${SEEDS} max ${Math.round(Math.max(...runs.map((x) => x.ticks)) / 60)}s`);
    }
    check(`practice ${String(d.n).padStart(2)} ${d.id.padEnd(7)}: a person can clear it (limit ${d.limitSec}s)`, ok, parts.join(', '));
  }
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
