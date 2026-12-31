// tools/simtest/front_proof.mjs — 메뉴에서 킥오프까지, 결과 화면과 그 뒤 (POLISH_SPEC 7장 · 12.1 의 바). 담당 ui (모드 묶음).
//
//   node tools/simtest/front_proof.mjs [이름 …] [--shots 폴더]        이름을 주지 않으면 pool 말고 모두 (브라우저까지 몇 분)
//   flow     누름 수: 지난번에 고른 것이 있으면 메뉴 → 대결 화면 → 킥오프(두 번), 없으면 다섯 화면. 한 칸 바꿔 다시 · 다음 상대가 무엇을 바꾸는가
//   coach    지어낸 요약들이 뜻한 까닭을 준다. 이긴 경기에는 없다. 크게 지거나 밀린 경기를 가까웠다고 하지 않는다. 하프타임의 말은 바뀌지 않는다. 필살기가 없는 팀에는 필살기 과제를 권하지 않는다
//   beat     여덟 나라의 표가 이긴 경기 · 컵 우승 · 저장 파일을 거쳐도 남고 큰 쪽이 이긴다
//   screens  진짜 브라우저: 대결 화면의 작은 단추 넷(손가락 · 키보드 · 패드), 10초를 두어도 시작하지 않음, 결과 화면의 단추, 떨어진 컵, 30초 해 보기와 돌아오기
//   pool a.json b.json …      까닭의 몫: 진 경기 200판에서 한 까닭이 절반을 넘지 않는다. 파일은 사람 대신이 뛴 것이다 (이 파일이 그 설정이 된다):
//       node tools/simtest/humanplay.mjs --only MATCH --setup tools/simtest/front_proof.mjs --seed 1 --n 1 --diff hard --json a.json        (--n 1 = 60판)
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const HERE = fileURLToPath(import.meta.url), MAIN = path.resolve(process.argv[1] || '') === HERE;
const opt = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const { loadData, listTeams, listPitches, getTeam, getPitch, getHero } = await import('../../src/data/index.js');
await loadData();
const sim = await import('../../src/sim/index.js');
const C = await import('../../src/ui/coach.js');
const NATIONS = listTeams().map((x) => x.id);

// ── 사람 대신의 설정 (humanplay.mjs --setup) ────────────────────────────────────
let turn = Number(opt('seed', 1)) * 1000;
/** 나라 둘을 차례로 바꿔 가며, 빠른 대전의 설정 그대로 */
export function config(half, autoSwitch) {
  const k = turn++, home = NATIONS[k % 8], away = NATIONS[(k % 8 + 1 + (Math.floor(k / 8) % 7)) % 8];
  return { home, away, pitch: 'grass', seed: 7919 * (k + 1), difficulty: opt('diff', 'normal'), halfSeconds: half, humans: [{ team: 0, device: 'kb' }], options: { autoSwitch, golden: true, hazards: false } };
}
export function watch() {}
const slim = (s) => ({ winner: s.winner, score: s.score, teams: s.teams.map((x) => ({ shots: x.shots, onTarget: x.onTarget, passes: x.passes, passesDone: x.passesDone, steals: x.steals, saves: x.saves })), goals: s.goals.map((g) => ({ team: g.team, kind: g.kind })) });
export function done(m) { return slim(sim.summarize(m)); }
export function report(list) { shares(list, console.log); }

/** 진 경기마다의 까닭(문턱의 몫)과, 잇달아 진 사람이 보는 글의 몫(같은 말을 잇달아 하지 않는다) → { n, first, seen } */
function shares(list, say) {
  const lost = list.filter((s) => s.winner === 1), first = {}, seen = {}, was = { key: '' };
  for (const s of lost) {
    const a = C.whyOf(s, 0, false).key, b = C.coachLine(s, 0, false, { last: was.key });
    first[a] = (first[a] || 0) + 1; seen[b.key] = (seen[b.key] || 0) + 1; was.key = b.key;
  }
  const line = (o) => Object.entries(o).sort((x, y) => y[1] - x[1]).map(([k, n]) => `${k.replace('coach.', '')} ${((100 * n) / lost.length).toFixed(1)}%`).join(', ');
  const todo = Object.entries(first).reduce((a, [k, n]) => a + (/good|ace/.test(k) ? 0 : n), 0);
  say(`진 경기 ${lost.length} / ${list.length}: 까닭 ${line(first)} (할 일이 있는 까닭 ${((100 * todo) / lost.length).toFixed(0)}%)`);
  say(`          잇달아 볼 때 ${line(seen)}`);
  return { n: lost.length, first, seen };
}

if (MAIN) {
  const PARTS = {}, shots = opt('shots', '');
  if (shots) fs.mkdirSync(shots, { recursive: true });
  let pass = 0, fail = 0;
  const ok = (good, text, more = '') => { good ? pass++ : fail++; console.log(`${good ? 'PASS' : 'FAIL'}  ${text}${more === '' ? '' : '  ' + (typeof more === 'string' ? more : JSON.stringify(more))}`); return good; };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const { createSave } = await import('../../src/core/save.js');
  const F = await import('../../src/ui/flow.js');
  const store = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); } }; };

  /** 화면이 없는 ui: show 마다 대본이 답한다. 답이 누름 하나다 */
  function fake(save, script) {
    const seen = [], ctx = { save, settings: {}, input: { lastDevice: 'touch' }, data: { listTeams, listPitches, getTeam, getPitch, getHero } };
    return { ctx, seen, loading() {}, async show(name, params) { seen.push({ name, params }); const a = script.shift(); if (a === undefined) throw new Error('대본에 없는 화면 ' + name); return typeof a === 'function' ? a(params) : a; } };
  }
  const LAST = { home: 'kor', away: 'fra', pitch: 'desert', half: 120, diff: 'normal', hazards: false, kiSpeed: 'normal', kiFull: false, ball: 'classic' };
  const summary = (over = {}) => ({ winner: 1, score: [0, 1], teams: [{ shots: 5, onTarget: 3, passesDone: 20, steals: 5, saves: 1 }, { shots: 5, onTarget: 3, passesDone: 20, steals: 5, saves: 1 }], goals: [{ team: 1, kind: 'normal' }], ...over });

  PARTS.flow = async () => {
    let save = createSave({ storage: store() });
    save.set('last', LAST);
    let ui = fake(save, ['quick', 'go']), it = await F.runFlow(ui, 'menu');
    ok(it.type === 'match' && ui.seen.map((x) => x.name).join() === 'menu,vs', '지난번이 있으면 메뉴에서 킥오프까지 누름 두 번', ui.seen.map((x) => x.name).join(' → '));
    const vs = ui.seen[1].params;
    ok(vs.auto === false && vs.chips === true && vs.n === undefined, '메뉴에서 바로 온 대결 화면은 저절로 시작하지 않고 작은 단추가 있다');
    ok(it.config.home === 'kor' && it.config.away === 'fra' && it.config.pitch === 'desert' && it.config.halfSeconds === 120 && it.config.difficulty === 'normal' && it.config.options.hazards === false, '지난번의 팀 · 상대 · 경기장 · 설정 그대로', { home: it.config.home, away: it.config.away, pitch: it.config.pitch, half: it.config.halfSeconds, diff: it.config.difficulty, hazards: it.config.options.hazards });
    save = createSave({ storage: store() });
    ui = fake(save, ['quick', 'jpn', 'egy', 'next', 'next', 'go']); it = await F.runFlow(ui, 'menu');
    ok(ui.seen.map((x) => x.name).join() === 'menu,teamselect,teamselect,pitchselect,matchoptions,vs' && ui.seen[5].params.auto === true && ui.seen[5].params.n === 5, '저장이 없으면 다섯 화면이 그대로', ui.seen.map((x) => x.name).join(' → '));
    ok(it.config.home === 'jpn' && it.config.away === 'egy' && it.config.difficulty === 'easy' && save.get('last').home === 'jpn' && save.get('last').mode === 'quick', '처음이면 쉬움으로 시작하고 고른 것이 남는다');
    // 하나만 바꾸기: 나머지는 그대로다
    for (const [chip, answer, key, want] of [['team', 'ita', 'home', 'ita'], ['foe', 'gre', 'away', 'gre'], ['pitch', (p) => { p.pick.pitch = 'ice'; return 'next'; }, 'pitch', 'ice'], ['opts', (p) => { p.pick.diff = 'hard'; return 'next'; }, 'difficulty', 'hard']]) {
      save = createSave({ storage: store() }); save.set('last', LAST);
      ui = fake(save, ['quick', chip, answer, 'go']); it = await F.runFlow(ui, 'menu');
      const was = { home: 'kor', away: 'fra', pitch: 'desert', difficulty: 'normal' }, now = Object.fromEntries(Object.keys(was).map((k) => [k, it.config[k]]));
      ok(same(now, { ...was, [key]: want }) && ui.seen.length === 4, `대결 화면의 '${chip}' 은 그것만 바꾸고 대결 화면으로 돌아온다`, now);
    }
    save = createSave({ storage: store() }); save.set('last', LAST);
    ui = fake(save, ['quick', 'pitch', (p) => { p.pick.pitch = 'moon'; return 'back'; }, 'team', 'fra', 'go']); it = await F.runFlow(ui, 'menu');
    ok(it.config.pitch === 'desert', '바꾸다가 뒤로 나오면 그대로다');
    ok(it.config.home === 'fra' && it.config.away === 'kor', '지금 상대를 내 팀으로 고르면 두 팀이 자리를 바꾼다');

    // 결과 화면 뒤
    const { quickActions } = await import('../../src/ui/screens/result.js');
    const intent = () => F.buildQuickIntent(fake(save, []).ctx, { ...F.initialPick({ listTeams, listPitches }, LAST) }, 7, null);
    const acts = (s, cfg) => quickActions(s, cfg), keys = (s, cfg) => acts(s, cfg).map((a) => a.value + (a.main ? '*' : '')).join(' ');
    const base = intent().config, W = summary({ winner: 0, score: [3, 0] }), L = summary();
    ok(keys(W, base) === 'next* again menu', '이긴 뒤에는 다음 상대가 하얀 판', keys(W, base));
    ok(keys(L, base) === 'again* next menu easier', '진 뒤에는 한 판 더가 하얀 판이고 한 칸 쉽게가 있다', keys(L, base));
    ok(!keys(L, { ...base, difficulty: 'easy' }).includes('easier') && keys(W, { ...base, difficulty: 'easy' }).includes('harder') && !keys({ ...W, score: [2, 0] }, { ...base, difficulty: 'easy' }).includes('harder'), '쉬움에서 지면 없고, 쉬움에서 세 골 차로 이기면 한 칸 어렵게');
    const dream = { id: 'dream0', name: 'A', lineup: getTeam('kor').lineup, colors: getTeam('kor').colors, captain: getTeam('kor').captain };
    const without = [['관전', { ...base, humans: [] }], ['두 사람', { ...base, humans: [{ team: 0, device: 'kb' }, { team: 1, device: 'pad' }] }], ['드림팀 상대', { ...base, away: dream }]];
    for (const [n, cfg] of without) ok(!/easier|harder/.test(keys(L, cfg) + keys(W, { ...cfg, difficulty: 'easy' })), `한 칸 바꿔 다시가 없다: ${n}`, keys(L, cfg));
    ok(!keys(W, without[0][1]).includes('next') && !keys(W, without[1][1]).includes('next'), '다음 상대가 없다: 관전, 두 사람');
    for (const [choice, s, want] of [['easier', L, 'easy'], ['harder', summary({ winner: 0, score: [4, 0] }), 'hard']]) {
      save = createSave({ storage: store() }); save.set('last', LAST);
      const a = intent(), b = await F.afterMatch(fake(save, [choice]), s, a), c = b.config;
      ok(c.difficulty === want && c.home === a.config.home && c.away === a.config.away && c.pitch === a.config.pitch && c.halfSeconds === a.config.halfSeconds && c.options.intro === false && save.get('last').diff === want && save.get('last').home === 'kor',
        `${choice}: 난이도만 바뀌고 last 에 남는다`, `${a.config.difficulty} → ${c.difficulty}`);
    }
    save = createSave({ storage: store() }); save.set('last', LAST);
    const met = new Set(); let cur = intent();
    for (let i = 0; i < 6; i++) { const n = await F.afterMatch(fake(save, ['next']), W, cur); ok(NATIONS.includes(n.config.away) && n.config.away !== n.config.home && !met.has(n.config.away) && n.config.away !== cur.config.away && n.config.home === 'kor' && n.config.pitch === 'desert' && save.get('last').away === n.config.away, `다음 상대 ${i + 1}: 아직 못 이긴 나라`, n.config.away); met.add(cur.config.away); cur = n; }
    // 코치의 30초
    save = createSave({ storage: store() }); save.set('last', LAST);
    ui = fake(save, ['try', 'menu', 'title']); const q = intent(), FEW = summary({ teams: [{ ...L.teams[0], shots: 1, onTarget: 1 }, L.teams[1]] }), tried = await F.afterMatch(ui, FEW, q);
    const coach = ui.seen[0].params.coach;
    ok(tried.context.mode === 'practice' && tried.context.short === true && tried.context.lesson === coach.drill && tried.config.home === 'kor', '30초 해 보기는 그 까닭의 짧은 과제를 연다', tried.context.lesson);
    const rec = JSON.stringify(save.get('records'));
    ui = fake(save, ['again']);
    const back = await F.backToResult(ui, tried.context.back);
    ok(ui.seen[0].name === 'result' && ui.seen[0].params.plainly === true && ui.seen[0].params.summary === FEW && back.config.away === 'fra' && JSON.stringify(save.get('records')) === rec, '끝나면 같은 결과 화면으로 돌아오고 전적은 다시 세지 않는다');
  };

  /** 화면이 없는 하프타임 판: 휘슬 뒤 0.33초에 안내가 바뀔 때 코치의 말이 그대로인가 */
  async function stays(H) {
    const was = ['document', 'window', 'getComputedStyle'].map((k) => [k, globalThis[k]]), list = [];
    const node = () => { const n = { children: [], style: { setProperty() {} }, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, textContent: '', parentNode: null, append(...x) { x.forEach(n.appendChild); }, appendChild(x) { n.children.push(x); x.parentNode = n; return x; }, insertBefore: (x) => n.appendChild(x), setAttribute() {}, removeAttribute() {}, querySelector: () => null, remove() {}, animate: () => ({}), addEventListener() {}, clientWidth: 100, offsetWidth: 50, scrollWidth: 50 }; list.push(n); return n; };
    globalThis.document = { createElement: node, createElementNS: node, createTextNode: node, fonts: { status: 'loaded' }, documentElement: node() }; globalThis.window = { addEventListener() {}, removeEventListener() {} }; globalThis.getComputedStyle = () => ({ fontSize: '20px' });
    try {
      const match = sim.createMatch(config(60)); match.score = [0, 2];
      Object.assign(match.teams[0].stats, { shots: 0, steals: 1, passesDone: 3, passes: 12 }); Object.assign(match.teams[1].stats, { shots: 7, steals: 9, passesDone: 20 });
      const ctx = { data: await import('../../src/data/index.js'), input: { lastDevice: 'touch' } }, p = H.mountHalftime({ ctx }, node(), match), said = () => list.map((x) => x.textContent).filter((x) => /전반에|습니다\. /.test(x)).join('|');
      const seen = []; for (let i = 0; i < 60; i++) { match.phaseTick = i; p.update(match); if (said() !== seen[seen.length - 1]) seen.push(said()); }
      return seen.length === 1 && seen[0].length > 5;
    } finally { for (const [k, v] of was) if (v === undefined) delete globalThis[k]; else globalThis[k] = v; }
  }

  PARTS.coach = async () => {
    const t = (over) => ({ shots: 5, onTarget: 3, passesDone: 20, steals: 5, saves: 1, ...over }), S = (a, b, goals, more) => summary({ teams: [t(a), t(b)], ...(goals ? { goals } : null), ...more });
    const sp = { team: 1, kind: 'special' }, no = { team: 1, kind: 'normal' };
    const CASES = [
      ['슛 0번', S({ shots: 0, onTarget: 0 }), 'coach.few.none', 'shot'], ['슛 2번', S({ shots: 2, onTarget: 2 }), 'coach.few', 'shot'],
      ['슛 8번에 유효 3번', S({ shots: 8, onTarget: 3 }), 'coach.wide', 'shot'], ['네 골 가운데 셋이 필살기', S({}, {}, [sp, no, sp, sp]), 'coach.special', 'clash'],
      ['뺏기 2 대 5', S({ steals: 2 }), 'coach.steal', 'guard'], ['패스 9 대 20', S({ passesDone: 9 }), 'coach.pass', 'pass'], ['패스 40번에 24번만 이어졌다', S({ passes: 40, passesDone: 24 }), 'coach.pass', 'pass'],
      ['슛 4 대 9', S({ shots: 4, onTarget: 4 }, { shots: 9 }), 'coach.few', 'shot'],
      ['뺏기가 더 많다', S({ steals: 8 }), 'coach.good.steal', ''], ['패스가 더 많다', S({ passesDone: 25 }), 'coach.good.pass', ''],
      ['선방 3번', S({ saves: 3 }), 'coach.good.save', ''], ['한 골을 필살기로 내준 것은 많이가 아니다', S({}, {}, [sp]), 'coach.good.none', ''],
      // 도전 모드의 셈(summary.mis)에만 있는 까닭 (시험판 9.1)
      ['마지막 공격의 골로 졌다', S({}, {}, null, { score: [0, 1], mis: { 'o.g.last': 1 } }), 'coach.last', 'guard'], ['두 골 차로 졌으면 마지막 골 탓이 아니다', S({}, {}, null, { score: [0, 2], mis: { 'o.g.last': 1 } }), 'coach.good.none', ''],
      ...['press', 'tap', 'late', 'far', 'over'].map((k) => [`같은 까닭으로 두 번 아깝게 빗나갔다: ${k}`, S({ shots: 8, onTarget: 3 }, {}, null, { mis: { near: 3, ['near.' + k]: 2, 'near.far': k === 'far' ? 2 : 1 } }), 'coach.near.' + k, 'shot']),
      ['한 번 아까운 것은 버릇이 아니다', S({ shots: 8, onTarget: 3 }, {}, null, { mis: { near: 2, 'near.tap': 1, 'near.far': 1 } }), 'coach.wide', 'shot'],
      ['전반 마지막 공격의 골 하나로 졌다', S({}, {}, null, { score: [0, 1], mis: { 'o.g.last': 1, 'o.g.last.h1': 1 } }), 'coach.last.h1', 'guard'], ['전반에도 끝에도 내줬으면 끝을 말한다', S({}, {}, null, { score: [1, 2], mis: { 'o.g.last': 2, 'o.g.last.h1': 1 } }), 'coach.last', 'guard'],
      // 크게 졌거나 밀린 경기는 아까운 경기가 아니다 (선방이 많아도, 골라인에서 걷어냈어도)
      ['0 대 5 에 선방 6번', S({ saves: 6 }, {}, null, { score: [0, 5] }), 'coach.lost.far', 'guard'], ['0 대 3', S({ steals: 8, passesDone: 25 }, {}, null, { score: [0, 3], mis: { line: 1, 'sv.lone': 1 } }), 'coach.lost.far', 'guard'],
      ['할 일이 있는 까닭은 크게 져도 먼저다', S({ steals: 2 }, {}, null, { score: [0, 4] }), 'coach.steal', 'guard'], ['공을 거의 갖지 못했다', S({ possession: 0.3, saves: 4 }), 'coach.lost.under', 'pass'], ['반쯤 가졌으면 밀린 것이 아니다', S({ possession: 0.45, saves: 4 }), 'coach.good.save', ''],
      ['팀은 덜 뺏었어도 나는 여섯 번 뺏었다', S({ steals: 6 }, { steals: 12 }, null, { score: [1, 4], mis: { st: 6 } }), 'coach.lost.far', 'guard'], ['나도 한 번뿐이었다', S({ steals: 2 }, {}, null, { mis: { st: 1 } }), 'coach.steal', 'guard'],
      ['튀어나온 공에 내줬다', S({ steals: 2 }, {}, null, { mis: { 'o.g.re': 1 } }), 'coach.rebound', 'guard'],
      ['골라인에서 걷어냈다', S({ steals: 8 }, {}, null, { mis: { line: 1, 'sv.lone': 1 } }), 'coach.good.line', ''], ['1대1을 막았다', S({}, {}, null, { mis: { 'sv.lone': 1 } }), 'coach.good.lone', ''],
    ];
    for (const [n, s, key, drill] of CASES) { const r = C.whyOf(s, 0, false); ok(r.key === key && r.drill === drill, `까닭: ${n}`, `${r.key} ${r.drill}`); }
    const { t: say } = await import('../../src/ui/text.js'), MORE = ['last', 'last.h1', 'lost.far', 'lost.far.half', 'lost.under', 'lost.under.half', 'lost.more', 'lost.more.half', 'rebound', 'near.press', 'near.tap', 'near.late', 'near.far', 'near.over', 'good.line', 'good.lone'].flatMap((k) => ['coach.' + k, `coach.${k}.b`]);
    ok(MORE.every((k) => say(k) !== k && /[.]$/.test(say(k))) && new Set(MORE.map((k) => say(k))).size === MORE.length, '골문 앞과 막판의 까닭마다 글이 둘씩 있다 (.b = 같은 까닭을 다시 말할 때)', MORE.filter((k) => say(k) === k).join(' '));
    const ace = S({}, {}, null, { mis: { 'o.star.g': 1 } });
    ok(C.coachLine(ace, 0, false, { ace: '강철' }).key === 'coach.ace' && C.coachLine(ace, 0, false, { ace: '강철' }).text.includes('강철') && C.coachLine(ace, 0, false).key !== 'coach.ace', '에이스에게 졌으면 이름을 부르고, 이름을 모르면 그 글을 쓰지 않는다');
    ok(CASES.every(([, s]) => C.coachLine({ ...s, winner: 0 }, 0, false) === null), '이긴 경기에는 나오지 않는다');
    ok(CASES.every(([, s]) => C.coachLine(s, 0, false, { stole: true }).key !== 'coach.steal'), '뺏기의 미션을 해낸 경기에는 뺏기가 적었다고 하지 않는다');
    ok(CASES.every(([, s]) => !['special', 'clash'].includes(C.whyOf(s, 0, true).drill)), '필살기가 없는 팀에는 필살기 과제를 권하지 않는다');
    ok(CASES.every(([, s]) => { const a = C.coachLine(s, 0, false), b = C.coachLine(s, 0, false, { last: a.key }); return b.key !== a.key || a.key === 'coach.good.none'; }), '같은 까닭이 잇달아 나오지 않는다');
    Object.assign(C.SAID, { half: '', last: '', n: Object.create(null) });            // 앞의 갈래(flow)가 한 말을 잊고 처음부터: 같은 까닭의 둘째 말은 글이 다르다
    const m = await import('../../src/ui/screens/halftime.js'), h = (score, humans = [{ team: 0 }]) => m.halfCoach({ ...S({ shots: 1 }), winner: undefined, score }, { humans });
    ok(h([0, 1]).startsWith('전반에 슛이 1번뿐') && h([1, 1]) === '' && h([2, 1]) === '' && h([0, 1], []) === '' && h([0, 1], [{ team: 0 }, { team: 1 }]) === '', '하프타임: 혼자 하고 뒤졌을 때만', h([0, 1]));
    // 말과 점수 차: 세 골 넘게 진 경기를 전반에도 끝에도 가깝다고 하지 않는다
    const CLOSE = /아까운|한 골만|잘 지켰|좋았/, far = [], none = { shots: 6, onTarget: 5, steals: 6, passesDone: 21 };
    for (const [d, over] of [[3, {}], [5, { saves: 6 }], [4, { steals: 9 }], [3, { passesDone: 40 }], [2, { possession: 0.2, saves: 5 }], [1, { possession: 0.2, shots: 3, onTarget: 3 }]]) for (const half of [false, true]) for (const mis of [null, { line: 1 }, { 'sv.lone': 2 }]) {
      const mem = { half: '', last: '', n: Object.create(null) }; for (let i = 0; i < 4; i++) { const r = C.coachLine({ ...S({ ...none, ...over }, {}, null, { score: [0, d], ...(mis ? { mis } : {}) }), ...(half ? { winner: undefined } : {}) }, 0, false, { half, mem }); if (!r || CLOSE.test(r.text) || /[{}]/.test(r.text) || (half && / 졌습니다|판 더|다음 경기/.test(r.text))) far.push([d, half, r && r.text]); }
    }
    ok(!far.length, '크게 지거나 밀린 경기를 가까웠다고 하지 않는다 (전반 · 끝, 글 둘 다)', far.slice(0, 3));
    // 하프타임의 판은 안내가 '넘길 수 있다' 로 바뀌어도 고른 말을 바꾸지 않는다
    ok(await stays(m), '하프타임의 한마디는 처음 고른 그대로 서 있다');
    const all = CASES.map(([, s]) => C.coachLine(s, 0, false).text);
    ok(all.every((x) => /[.]$/.test(x) && !/[{}—]/.test(x)), '글은 모두 끝맺은 문장이다');
    // 한 말의 기억: 하프타임의 까닭은 그 경기의 끝에서 되풀이하지 않고, 다음 경기의 첫 말도 다르고, 같은 까닭이 다시 오면 글이 다르다
    const fresh = () => ({ half: '', last: '', n: Object.create(null) }), again = [], seen = [];
    for (const [n, s] of CASES) {
      const mem = fresh(), a = C.coachLine({ ...s, winner: undefined }, 0, false, { half: true, mem }), b = C.coachLine(s, 0, false, { mem }), c = C.coachLine({ ...s, winner: undefined }, 0, false, { half: true, mem });
      if (a && (a.key === b.key || a.text === b.text)) again.push([n, 'full', a.key]);
      if (c && b.key === c.key) again.push([n, 'next', c.key]);
      const m2 = fresh(), one = C.coachLine(s, 0, false, { mem: m2 }), other = Object.keys(m2.n)[0]; m2.last = ''; const two = C.coachLine(s, 0, false, { mem: m2 });
      if (one.key !== two.key || one.text === two.text || /[{}]|coach\./.test(two.text)) seen.push([n, one.text, two.text, other]);
    }
    ok(!again.length, '하프타임의 까닭을 경기 끝에서도, 다음 하프타임에서도 되풀이하지 않는다', again);
    ok(!seen.length, '같은 까닭이 다시 오면 다른 글이다', seen);
  };

  PARTS.beat = async () => {
    const T = await import('../../src/ui/tournament.js'), M = await import('../../src/core/store_file.js');
    const st = store(), save = createSave({ storage: st }), beat = () => (createSave({ storage: st }).get('records').teams.kor || {}).beat;
    const it = (difficulty, away = 'fra', over = {}) => ({ type: 'match', config: { home: 'kor', away, difficulty, humans: [{ team: 0, device: 'kb' }], mode: 'quick', ...over }, context: { mode: 'quick' } }), W = { winner: 0, score: [1, 0] }, L = { winner: 1, score: [0, 1] };
    F.recordResult(save, W, it('normal')); ok(same(beat(), { fra: 1 }), '이긴 경기가 적힌다', beat());
    F.recordResult(save, W, it('easy')); ok(same(beat(), { fra: 1 }), '쉬운 승리가 어려운 승리를 덮지 않는다');
    F.recordResult(save, W, it('legend')); F.recordResult(save, W, it('easy', 'jpn')); F.recordResult(save, L, it('hard', 'chn')); ok(same(beat(), { fra: 3, jpn: 0 }), '더 어려운 승리는 올리고, 진 경기는 적지 않는다', beat());
    F.recordResult(save, W, it('hard', 'egy', { humans: [] })); F.recordResult(save, W, it('hard', 'egy', { humans: [{ team: 0 }, { team: 1 }] })); F.recordResult(save, W, it('hard', { id: 'dream0' })); ok(same(beat(), { fra: 3, jpn: 0 }), '관전 · 두 사람 · 드림팀은 적지 않는다');
    F.recordResult(save, W, { ...it(['normal', 'hard'], 'ita', { mode: 'cup' }), context: { mode: 'cup', cup: {} } }); ok(same(beat(), { fra: 3, jpn: 0, ita: 2 }), '컵의 승리도 상대 쪽 난이도로 적힌다', beat());
    // 컵 우승
    let cup = T.startCup(save, { human: 'kor', seed: 5, difficulty: 'normal', halfSeconds: 60, hazards: true });
    while (!cup.champion) for (const f of cup.rounds[cup.round].fixtures.filter((x) => !x.result)) cup = T.recordResult(cup, f.id, { home: { id: f.a }, away: { id: f.b }, winner: f.b === 'kor' ? 1 : 0, score: f.b === 'kor' ? [0, 1] : [1, 0], golden: false, judged: false });
    T.finishCup(save, cup); const row = createSave({ storage: st }).get('records').teams.kor;
    ok(cup.champion === 'kor' && row.cups === 1 && same(row.beat, { fra: 3, jpn: 0, ita: 2 }), '컵 우승이 표를 지우지 않는다', row);
    // 저장 파일 합치기: 두 쪽의 큰 것
    const merge = (cur, inc) => M.bestRecords({ v: 1, teams: cur }, { v: 1, teams: inc }).teams;
    ok(same(merge({ kor: { w: 1, l: 0, cups: 0, beat: { fra: 2, jpn: 0 } } }, { kor: { w: 3, l: 1, cups: 0, beat: { fra: 1, egy: 3 } } }).kor.beat, { fra: 2, jpn: 0, egy: 3 }), '파일과 합치면 나라마다 큰 쪽');
    ok(same(merge({ kor: { w: 1, l: 0, cups: 0 } }, { kor: { w: 0, l: 1, cups: 0, beat: { fra: 1 } } }).kor.beat, { fra: 1 }) && same(merge({ kor: { w: 1, l: 0, cups: 0, beat: { fra: 1 } } }, {}).kor.beat, { fra: 1 }), '한쪽에만 있어도 남는다');
    ok(!('beat' in merge({ kor: { w: 1, l: 0, cups: 0 } }, { kor: { w: 2, l: 0, cups: 0 } }).kor), '옛 저장끼리 합치면 새 칸이 생기지 않는다');
  };

  PARTS.pool = async (files) => {
    const list = files.flatMap((f) => { const j = JSON.parse(fs.readFileSync(f, 'utf8')); return Array.isArray(j) ? j : j.sections.MATCH.extra; });
    const s = shares(list, console.log), top = (o) => Object.entries(o).reduce((a, x) => (x[1] > a[1] ? x : a), ['', 0]);
    ok(s.n >= 200, '진 경기 200판이 넘는다', String(s.n));
    for (const [n, o] of [['고른 까닭', s.first], ['잇달아 질 때 보는 글', s.seen]]) { const [k, v] = top(o); ok(v * 2 <= s.n, `${n}: 어느 것도 절반을 넘지 않는다`, `${k} ${((100 * v) / s.n).toFixed(1)}%`); }
  };

  PARTS.screens = async () => {
    const { startServer } = await import('../serve.mjs'), { chromium } = createRequire(import.meta.url)('playwright');
    const srv = await startServer({ port: 0, quiet: true });
    const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    async function open(saves, w = 1000, h = 609) {
      const c = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true }), p = await c.newPage(), errs = [];
      p.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
      await c.addInitScript((s) => {
        window.__pad = { id: 'pad', index: 0, connected: true, mapping: 'standard', timestamp: 1, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
        navigator.getGamepads = () => (window.__padOn ? [window.__pad, null, null, null] : [null, null, null, null]);
        if (!sessionStorage.getItem('put')) { sessionStorage.setItem('put', '1'); for (const [k, v] of Object.entries(s)) localStorage.setItem('herokick.' + k, JSON.stringify({ v: 1, ...v })); }
      }, saves);
      await p.goto(srv.url + '?textzoom=1.3&quality=low&screen=menu', { waitUntil: 'commit' });
      const S = {
        p, c, errs,
        cur: () => p.evaluate(() => { const u = window.__hk && __hk.ctx && __hk.ctx.ui; return u && u.cur ? u.cur.name : null; }),
        until: async (n, rest = 900, ms = 60000) => { await p.waitForFunction((x) => { const u = window.__hk && __hk.ctx && __hk.ctx.ui; return !!(u && u.cur && u.cur.name === x); }, n, { timeout: ms }); await wait(rest); },
        at: (k) => p.evaluate((x) => { const i = __hk.ctx.ui.cur.items.find((y) => y.key === x); if (!i) return null; const b = i.el.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2, w: b.width, h: b.height }; }, k),
        focus: () => p.evaluate(() => { const c2 = __hk.ctx.ui.cur, i = c2.items[c2.focus]; return i ? i.key : null; }),
        tap: async (k) => { const b = await S.at(k); if (!b) throw new Error('없는 칸 ' + k); await p.touchscreen.tap(b.x, b.y); },
        pad: async (i) => { await p.evaluate((n) => { window.__padOn = true; __pad.buttons[n] = { pressed: true, value: 1 }; __pad.timestamp++; }, i); await wait(120); await p.evaluate((n) => { __pad.buttons[n] = { pressed: false, value: 0 }; __pad.timestamp++; }, i); await wait(200); },
        shot: async (n) => { if (shots) await p.screenshot({ path: path.join(shots, n + '.png') }); },
        play: (ms = 120000) => p.waitForFunction(() => window.__hk && __hk.match && __hk.match.tick > 5, null, { timeout: ms }),
      };
      return S;
    }
    const last = { ...LAST, pitch: 'grass', half: 60 };
    {
      const S = await open({ last });
      await S.until('menu', 1500); ok(await S.focus() === 'quick', '메뉴는 마지막으로 한 모드에 선다');
      await S.tap('quick'); await S.until('vs', 1200);
      const go = await S.at('go') || await S.at('act');
      for (const k of ['team', 'foe', 'pitch', 'opts']) {
        const b = await S.at(k); ok(!!b && b.w >= 44 && b.h >= 44 && !!go, `작은 단추 '${k}' 가 손가락에 넉넉하다`, b ? `${Math.round(b.w)}x${Math.round(b.h)}` : '없음');
        await S.tap(k); await wait(1200); const to = await S.cur();
        ok(to !== 'vs' && !(await S.p.evaluate(() => !!(__hk.match && __hk.match.tick > 0))), `손가락: '${k}' 는 제 화면을 열고 경기를 시작하지 않는다`, to);
        await S.p.keyboard.press('Escape'); await S.until('vs', 900);
      }
      // 키보드와 패드: 시작에서 아래로 내려가 넷 가운데 하나를 고른다
      for (const how of ['키보드', '패드']) {
        const down = () => (how === '패드' ? S.pad(13) : S.p.keyboard.press('ArrowDown')), right = () => (how === '패드' ? S.pad(15) : S.p.keyboard.press('ArrowRight')), press = () => (how === '패드' ? S.pad(0) : S.p.keyboard.press('Enter'));
        if (how === '패드') { await S.p.evaluate(() => { window.__padOn = true; }); await wait(500); }      // 꽂힌 것을 먼저 알아본다
        await down(); await wait(200); const a = await S.focus(); await right(); await right(); await wait(200); const b = await S.focus();
        await press(); await wait(1200); ok(a === 'team' && b === 'pitch' && await S.cur() === 'pitchselect', `${how}: 작은 단추로 건너가 누른다`, `${a} → ${b} → ${await S.cur()}`);
        if (how === '패드') await S.pad(1); else await S.p.keyboard.press('Escape');
        await S.until('vs', 900);
      }
      await wait(10000); ok(await S.cur() === 'vs', '10초를 두어도 저절로 시작하지 않는다');
      await S.shot('vs');
      const key = await S.at('go') ? 'go' : 'act'; await S.tap(key); await S.play(); ok(true, '손가락 두 번으로 킥오프까지');
      // 그 경기를 지게 한다(시계와 골은 디버그 장면으로): 하프타임의 한 줄 → 결과 화면의 까닭 · 단추 → 30초 해 보기 → 같은 결과 화면
      const order = (o) => S.p.evaluate((x) => { __hk.match.core.dbg.push(x); }, o), phase = (...l) => S.p.waitForFunction((x) => { const m = __hk.match; return m && x.includes(m.phase) && (m.phase !== 'play' || !m.cine); }, l, { timeout: 120000 });
      const stats = (a, b) => S.p.evaluate(([x, y]) => { const T = __hk.match.teams; Object.assign(T[0].stats, x); Object.assign(T[1].stats, y); }, [a, b]);
      await phase('play'); await order({ type: 'goal', team: 1 }); await phase('goal'); await phase('play'); await wait(600);
      await stats({ shots: 1, onTarget: 1 }, {}); await order({ type: 'clock', secondsLeft: 1 }); await phase('halftime'); await wait(2200); await S.shot('half');
      const h1 = await S.p.evaluate(() => (document.querySelector('.k2-half-coach') || {}).textContent); ok(/^전반에 슛이 \d번뿐이었습니다|^전반에 슛을 \d번밖에 못 했습니다|^슛을 한 번도|^골문을 한 번도/.test(h1 || ''), '지고 있는 하프타임에 까닭이 한 줄 보인다', h1);
      await S.p.touchscreen.tap(500, 330); await phase('play'); await wait(600);
      await stats({ shots: 5, onTarget: 4, steals: 1, passesDone: 20 }, { steals: 9, passesDone: 20 }); await order({ type: 'clock', secondsLeft: 1 });
      await S.until('result', 3500, 120000); await S.shot('result');
      ok(await S.focus() === 'again', '초점은 한 판 더에 있다', await S.focus());
      const names = await S.p.evaluate(() => __hk.ctx.ui.cur.items.map((i) => i.key).join(' ')); ok(/try/.test(names) && /easier/.test(names) && /next/.test(names), '코치의 30초, 한 칸 쉽게, 다음 상대가 있다', names);
      const said = await S.p.evaluate(() => (document.querySelector('.k2-result-coach') || {}).textContent); ok(/뺏은 횟수/.test(said || ''), '진 까닭이 한 줄 보인다', said);
      const drilling = () => S.p.waitForFunction(() => __hk.ctx.ui.drill && __hk.match && __hk.match.cfg.mode === 'practice' && __hk.match.phase === 'play', null, { timeout: 120000 });
      await S.tap('try'); await drilling(); await wait(2500); await S.shot('try');
      const drill = await S.p.evaluate(() => { const d = __hk.ctx.ui.drill; return d ? { lesson: d.lesson, short: d.run.short, limit: d.run.limit / 60, need: d.run.goals[0].need } : null; });
      ok(!!drill && drill.lesson === 'guard' && drill.short && drill.limit === 30 && drill.need === 1, '짧은 과제: 목표 절반, 30초', drill);
      await S.p.keyboard.press('Escape'); await S.until('pause', 900); const q = await S.p.evaluate(() => __hk.ctx.ui.cur.items.map((i) => i.key).join(' ')); await S.tap('quit').catch(() => {}); await wait(900);
      if (await S.cur() === 'confirm') { const yes = await S.p.evaluate(() => __hk.ctx.ui.cur.items.map((i) => i.key)); await S.tap(yes.find((k) => k === 'yes') || yes[0]); }
      await S.until('result', 1500, 90000).catch(() => {}); ok(await S.cur() === 'result', '그만두어도 같은 결과 화면으로 돌아온다', `${await S.cur()} (멈춤 창 ${q})`);
      await S.shot('back');
      ok(await S.p.evaluate(() => /뺏은 횟수/.test((document.querySelector('.k2-result-coach') || {}).textContent || '')), '돌아온 화면에도 같은 까닭이 있다');
      await S.tap('try'); await drilling(); await S.until('result', 1500, 180000).catch(() => {}); ok(await S.cur() === 'result', '30초가 다 되어도 저절로 결과 화면으로 돌아온다', await S.cur());
      const recs = await S.p.evaluate(() => { const r = __hk.ctx.save.get('records', null); return r && r.teams.kor ? r.teams.kor.l : 0; }); ok(recs === 1, '진 경기는 한 번만 센다', String(recs));
      ok(S.errs.length === 0, '오류 없음', S.errs); await S.c.close();
    }
    await browser.close(); await srv.close();
  };

  const names = process.argv.slice(2).filter((a, i, L) => !a.startsWith('--') && !(L[i - 1] || '').startsWith('--'));
  if (names[0] === 'pool') await PARTS.pool(names.slice(1));
  else for (const n of names.length ? names : ['flow', 'coach', 'beat', 'screens']) { console.log(`\n[${n}]`); await PARTS[n](); }
  console.log(`\nfront_proof  ${fail ? 'FAIL' : 'PASS'}  ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
}
