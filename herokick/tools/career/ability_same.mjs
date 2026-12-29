#!/usr/bin/env node
// tools/career/ability_same.mjs — '기술이 없는 경기는 한 틱도 달라지지 않는다' 의 재료 (docs/SHOP_SPEC.md 9.3). 담당 sim.
//
//   node tools/career/ability_same.mjs [--root 다른 나무] [--part hero,drill,cup,career]      경기마다 틱별 worldHash 를 모두 이은 지문을 한 줄씩
//     --drama 0|1|thud,bare   골문 앞과 막판의 규칙(options.drama, docs/POLISH_SPEC.md 2.1)을 모두 끄거나 모두 켜거나, 적은 토막만 켠다. 적지 않으면 그 나무의 처음 값이다
//     --nohuman        사람을 뺀다 (가짜 사람은 틱마다 단추를 누르므로 멈춤이 낀 경기를 견줄 수 없다)
//     --by sim         틱이 아니라 simTick 마다 한 번 본다. 모두의 멈춤은 틱의 수만 늘리고 세계는 그대로 두므로, 멈춤을 더한 나무도 같게 나온다
//     --base <나무>    그 나무와 바로 견준다: 처음 달라진 자리를 적고, 하나라도 다르면 종료 코드 1
//     --part own       중립의 몸 (docs/GROW_SPEC.md 10.7): 지금 값을 그대로 셈한 def.body(career/body.js 의 neutralBody)를 열 명에게 붙인 경기와 붙이지 않은 경기(이름 끝이 .bare)가 틱마다 같은가. 다르면 종료 코드 1.
//                      sim 의 읽는 줄을 빠뜨리거나 두 번 곱한 잘못이 여기서 잡힌다. --base 의 나무가 몸을 모르면 붙이지 않고 돌려 견준다
//     --part day0      하던 커리어의 첫날: tools/career/saves 의 표본(t*.json)을 모두 열어 바로 다음 경기를 한 판씩. 앞날의 칸을 채운 next.json 은 뺀다(옛 나무가 모르는 외형 칸이 있어 경기를 열지 못한다). 표본은 언제나 이 나무의 것이고, --base <보낸 판의 나무> 와 견주어야 뜻이 있다. --save t9 처럼 하나만 고를 수 있다
//   켠 규칙이 멈춤뿐인지 보는 줄: node tools/career/ability_same.mjs --part career --drama thud,bare --nohuman --by sim --base <시험판 8 의 나무>      (시험판 9.1 부터 도전 모드의 처음 값은 모든 토막이다)
//
// 영웅 경기 12 (절반은 아무 단추나 누르는 가짜 사람: 두 조작 방식), 연습 10, 컵 2, 드림팀 2, 기술 없는 도전 모드 12 (동네 6 · 권역 6).
// ability_proof.mjs 가 적어 둔 지문과 견주고, --base 가 있으면 그 나무를 바로 돌려 견준다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const arg = (name, def) => { const i = process.argv.indexOf('--' + name); return i < 0 ? def : process.argv[i + 1]; };
export const HERE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

const TURN = { switch: 1, a: 1, mod2: 1 };          // 수비할 때 선수를 바꾸는 단추: 축구식에서는 패스 · 보조 단추도 그렇다
/** 씨앗으로만 움직이는 가짜 사람: 방향은 가끔 바꾸고 단추는 아무 때나 누르고 뗀다 */
export function monkey(seed, apart = 0) {          // apart: 전환 단추를 이 틱 안에 다시 누르지 않는다 (도전 모드의 '두 번 누르면 내 선수로' 는 일부러 새로 만든 것이다)
  let s = seed >>> 0 || 1;
  const u = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const KEYS = ['a', 'b', 'c', 's', 'lob', 'through', 'switch', 'sprint', 'mod1', 'mod2'];
  const RATE = { a: 0.03, b: 0.03, c: 0.035, s: 0.01, lob: 0.012, through: 0.012, switch: 0.01, sprint: 0.05, mod1: 0.004, mod2: 0.004 };
  const held = {};
  let mx = 1, mz = 0, n = 0, sw = -999;
  return () => {
    n += 1;
    if (u() < 0.06) { const a = u() * Math.PI * 2; const m = u() < 0.15 ? 0 : 1; mx = Math.cos(a) * m; mz = Math.sin(a) * m; }
    const c = { mx, mz };
    for (const k of KEYS) {
      if (held[k] > 0) held[k] -= 1;
      else if (u() < RATE[k] && !(TURN[k] && n - sw < apart)) held[k] = k === 'sprint' ? 40 + Math.floor(u() * 90) : 2 + Math.floor(u() * (k === 'b' ? 55 : 20));
      c[k] = held[k] > 0;
      if (TURN[k] && c[k]) sw = n;
    }
    return c;
  };
}

/**
 * 나무 하나에서 경기 하나씩: each({ name, hash, score, ticks, m, line }). dress: 도전 모드의 설정을 손보는 함수 (물건 입히기).
 * opt = { drama 0 | 1 | [토막] | 없음, nohuman, by 'tick' | 'sim' }. line = 본 자리마다의 [세계의 해시, 그 자리에 단계가 바뀌었나, 걸린 멈춤] (by 'sim' 일 때만)
 */
export async function sameSet(root, parts, each, dress = (c) => c, opt = {}) {
  const load = (p) => import(pathToFileURL(path.join(root, p)).href);
  // 규칙이 없던 나무(시험판 8 까지)는 options.drama 를 모른다: 끈 것과 같으므로 그냥 뺀다. 켤 수는 없다
  const knows = fs.existsSync(path.join(root, 'src/data/balance_drama.js'));
  if (opt.drama === 1 && !knows) throw new Error(`${root} 에는 켤 규칙이 없다 (src/data/balance_drama.js)`);
  const bySim = opt.by === 'sim';
  const D = await load('src/data/index.js');
  await D.loadData();
  const sim = await load('src/sim/index.js');
  const { worldHash } = await load('src/sim/debug.js');
  const TEAMS = D.listTeams().map((t) => t.id);
  const run = (name, given, seed) => {
    const config = { ...given, ...(opt.nohuman ? { humans: [] } : null), ...(knows && opt.drama !== undefined ? { options: { ...given.options, drama: Array.isArray(opt.drama) ? opt.drama : opt.drama === 1 } } : null) };
    const m = sim.createMatch(config);
    const hand = (config.humans || []).length ? monkey(seed * 7919 + 13, config.options && config.options.mySlot >= 0 ? 40 : 0) : null;
    let h = 0x811c9dc5, at = -1, phase = m.phase;
    const line = [];
    for (let i = 0; i < 40000 && m.phase !== 'ended'; i++) {
      sim.step(m, hand ? [hand()] : []);
      if (!bySim || m.simTick !== at) {
        at = m.simTick;
        const w = worldHash(m);
        for (let k = 0; k < w.length; k++) h = Math.imul(h ^ w.charCodeAt(k), 0x01000193) >>> 0;
        if (bySim) line.push([w, m.phase !== phase, m.time.hitStop]);
        phase = m.phase;
      }
      if (config.practice && m.tick >= 3600) break;
    }
    each({ name, hash: h.toString(16).padStart(8, '0'), score: m.score.join(':'), ticks: m.tick, m, line });
  };
  const DIFF = ['easy', 'normal', 'hard', 'legend'];
  if (parts.includes('hero')) for (let i = 0; i < 12; i++) {
    const human = i % 2 === 1;
    run(`hero${i + 1}`, { home: TEAMS[i % TEAMS.length], away: TEAMS[(i + 3) % TEAMS.length], seed: 4100 + i, halfSeconds: 30, difficulty: DIFF[i % 4], headless: true, humans: human ? [{ team: 0, device: 'kb' }] : [], controlScheme: i % 4 === 1 ? 'classic' : 'football', options: { autoSwitch: ['assist', 'always', 'off'][i % 3] } }, i + 1);
  }
  if (parts.includes('drill')) for (let i = 0; i < 10; i++) {
    run(`drill${i + 1}`, { home: TEAMS[(i + 1) % TEAMS.length], away: TEAMS[(i + 5) % TEAMS.length], seed: 5200 + i, halfSeconds: 60, difficulty: DIFF[i % 4], headless: true, mode: 'practice', humans: [{ team: 0, device: 'kb' }], controlScheme: 'football', practice: { dummy: [null, 'still', 'defend', 'attack', null][i % 5], infiniteKi: i % 2 === 0, noClock: true } }, i + 31);
  }
  if (parts.includes('cup')) {
    for (let i = 0; i < 2; i++) run(`cup${i + 1}`, { home: TEAMS[(i + 2) % TEAMS.length], away: TEAMS[(i + 6) % TEAMS.length], seed: 6300 + i, halfSeconds: 40, difficulty: DIFF[1 + i], headless: true, mode: 'cup', humans: [{ team: 0, device: 'kb' }], controlScheme: 'football', options: { golden: true } }, i + 61);
    const mix = (k) => { const ids = ['GK', 'DF', 'MF', 'WG', 'FW'].map((slot, j) => D.getTeam(TEAMS[(k + j) % TEAMS.length]).lineup.find((l) => l.slot === slot) || D.getTeam(TEAMS[(k + j) % TEAMS.length]).lineup[j]); return { id: `dream${k}`, name: `드림${k}`, short: `D${k}`, colors: D.getTeam(TEAMS[k]).colors, lineup: ids.map((l) => l.heroId || l.id || l), captain: null }; };
    for (let i = 0; i < 2; i++) run(`dream${i + 1}`, { home: mix(i), away: TEAMS[(i + 4) % TEAMS.length], seed: 6400 + i, halfSeconds: 40, difficulty: DIFF[2 - i], headless: true, humans: [{ team: 0, device: 'kb' }], controlScheme: 'football' }, i + 71);
  }
  if (parts.includes('own')) for (let i = 0; i < 12; i++) {
    const plain = custom(await careerConfig(root, i < 6 ? 0 : 1, i % 6, 40, true), i), knows = fs.existsSync(path.join(root, 'src/career/body.js'));
    if (knows) {
      const { neutralBody } = await load('src/career/body.js');
      const cfg = JSON.parse(JSON.stringify(plain));
      for (const side of i % 3 === 2 ? ['home'] : ['home', 'away']) for (const p of cfg[side].lineup) p.body = neutralBody(p);
      run(`own${i + 1}`, cfg, i + 121);
      if (opt.bare) run(`own${i + 1}.bare`, plain, i + 121);
    } else run(`own${i + 1}`, plain, i + 121);
  }
  if (parts.includes('day0')) {
    const [S, M] = [await load('src/career/state.js'), await load('src/career/match.js')], dir = path.join(HERE, 'tools/career/saves');
    let n = 0;
    for (const f of fs.readdirSync(dir).filter((x) => /^t\d+\.json$/.test(x) && (!opt.save || x === opt.save + '.json')).sort()) for (const [key, doc] of Object.entries(JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')))) {
      const r = S.migrate(JSON.parse(JSON.stringify(doc))), name = `day0.${f.slice(0, -5)}.${key}`;
      n += 1;
      if (!r.ok) { each({ name, hash: 'closed.' + r.code, score: '-', ticks: 0, m: null, line: [] }); continue; }
      let cfg = null;
      try { if (r.doc.club && r.doc.season) cfg = M.kickoff(r.doc, { device: 'kb', autoSwitch: 'assist', intro: false }).intent.config; } catch (e) { if (!/season is over/.test(e.message)) throw e; }
      if (!cfg) { each({ name, hash: 'nomatch', score: '-', ticks: 0, m: null, line: [] }); continue; }
      run(name, { ...JSON.parse(JSON.stringify(cfg)), halfSeconds: 40, headless: true, controlScheme: n % 2 ? 'classic' : 'football' }, n + 151);
    }
  }
  if (parts.includes('career')) for (let i = 0; i < 12; i++) run(`${i < 6 ? 'town' : 'area'}${(i % 6) + 1}`, dress(await careerConfig(root, i < 6 ? 0 : 1, i % 6, 40, true)), i + 91);
}

/** 갈래 own 의 설정: 열 명을 모두 '만든 선수' 로 적고(몸은 그 종류에만 붙는다) 셋에 하나는 우리 편 공격수에게 필살 슛을 준다. 돌파는 주지 않는다: 둘을 함께 가지면 새 손짓이 일부러 다르게 논다 */
function custom(cfg, i) {
  for (const side of ['home', 'away']) for (const p of cfg[side].lineup) p.kind = 'custom';
  if (i % 3 === 0) for (const p of cfg.home.lineup) if (p.role === 'FW') { p.specials = { ...p.specials, shot: 'c_shot_blast@fire' }; p.spPow = { ...p.spPow, shot: 66 }; }
  return cfg;
}

/** 기술이 없는 도전 모드의 한 경기 (단계 tier, 몇째 표본 k): 구단을 그 단계의 것으로 바꿔 넣은 새 커리어.
 * old = 11.0 까지의 선수(옛 체격표, 몸 없음). 앞 판의 지문과 견주는 두 갈래(own, career)가 쓴다: 11.1 의 새 선수는 시작 능력치도 몸도 달라서 sim 이 앞 판과 같은지를 볼 수 없다. 몸이 하는 일은 attr_proof 와 ability_proof --part body 가 본다 */
export async function careerConfig(root, tier, k, half = 40, old = false) {
  const load = (p) => import(pathToFileURL(path.join(root, p)).href);
  const S = await load('src/career/state.js');
  const T = await load('src/career/transfer.js');
  const M = await load('src/career/match.js');
  const L = await load('src/data/career/leagues.js');
  const PRE = ['striker', 'winger', 'passer', 'allround', 'stopper', 'striker'];
  const d = S.presetDraft(PRE[k]);
  d.name = '가온'; d.nameEn = 'GAON';
  if (old) d.t2 = false;
  const clubs = L.clubsOf('kr_l6');
  const born = S.createCareer(d, `ability.${tier}.${k}`);
  if (old && born.me.body) { born.me.body.at = born.me.attr.slice(); born.me.rebuild = 1; }      // 이어 온 저장과 같은 꼴 (state.js 의 _fillV11)
  const st = T.joinClub(born, clubs[k % clubs.length]).state;
  const cfg = JSON.parse(JSON.stringify(M.kickoff(st, { device: 'kb', autoSwitch: 'assist', intro: false }).intent.config));
  if (tier > 0) {                                    // 한 단계 위의 상대와 난이도: 규칙의 차이가 아니라 몸과 AI 의 차이만 본다
    const { CB } = await load('src/data/career/career_balance.js');
    cfg.difficulty = [CB.tiers[tier].ai, CB.tiers[tier].ai];
    for (const side of ['home', 'away']) for (const p of cfg[side].lineup) for (const key of Object.keys(p.stats)) p.stats[key] = Math.min(10, Math.round((p.stats[key] + 0.8) * 100) / 100);
  }
  return { ...cfg, halfSeconds: half, headless: true, controlScheme: k % 2 ? 'classic' : 'football' };
}

/**
 * simTick 마다 적은 두 줄을 견준다 → { ok, seen 같은 자리의 수, off 처음 달라진 자리 | −1, cut 그 뒤를 견주지 않은 자리 | −1 }.
 * 멈춤이 걸린 바로 그 자리에 단계가 바뀌면(반이 끝남) 단계의 길이는 틱으로 세므로 그 뒤의 simTick 이 어긋난다: 거기까지만 견준다.
 */
export function sameLine(a, b) {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const x = a[i], y = b[i];
    if (!x || !y || x[0] !== y[0]) return { ok: false, seen: i, off: i, cut: -1 };
    if ((x[1] || y[1]) && x[2] !== y[2]) return { ok: true, seen: i + 1, off: -1, cut: i };
  }
  return { ok: true, seen: a.length, off: -1, cut: -1 };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const t0 = process.hrtime.bigint();
  const drama = arg('drama', undefined), by = arg('by', 'tick'), base = arg('base', '');
  if (drama === '' || !['tick', 'sim'].includes(by)) { console.error('--drama 는 0 이나 1 이나 토막의 이름들, --by 는 tick 이나 sim 이다'); process.exit(2); }
  const opt = { drama: drama === undefined ? undefined : /^[01]$/.test(drama) ? Number(drama) : drama.split(','), nohuman: process.argv.includes('--nohuman'), by, bare: !base, save: arg('save', '') };
  const root = path.resolve(arg('root', HERE)), parts = arg('part', 'hero,drill,cup,career').split(',');
  if (!base) {
    const seen = {};
    await sameSet(root, parts, (r) => { console.log(`${r.name} ${r.hash} ${r.score} ${r.ticks}`); seen[r.name] = r.hash; }, undefined, opt);
    const pairs = Object.keys(seen).filter((k) => seen[k + '.bare']), off = pairs.filter((k) => seen[k] !== seen[k + '.bare']);
    if (pairs.length) { console.log(`own: ${pairs.length - off.length} of ${pairs.length} 같음 (중립의 몸을 붙인 경기와 붙이지 않은 경기, 틱마다)${off.length ? ' FAIL ' + off.join(' ') : ''}`); if (off.length) process.exitCode = 1; }
  } else {
    const old = {};
    let bad = 0, n = 0, late = 0;
    await sameSet(path.resolve(base), parts, (r) => { old[r.name] = { hash: r.hash, line: r.line, ticks: r.ticks }; }, undefined, { ...opt, drama: opt.drama === 1 ? undefined : opt.drama });
    await sameSet(root, parts, (r) => {
      if (old[r.name].hash === 'closed.newer' && r.hash !== 'closed.newer') { late += 1; return; }      // 이 나무보다 새 저장: 앞 판의 앱은 '더 새로운 판의 저장' 이라고 하고 열지 않는다 (9.1). 견줄 경기가 없다
      const o = old[r.name], s = by === 'sim' ? sameLine(o.line, r.line) : { ok: o.hash === r.hash };
      n += 1; if (!s.ok) bad += 1;
      const what = by !== 'sim' ? (s.ok ? `${r.hash}` : `${o.hash} → ${r.hash}`) : !s.ok ? `simTick ${s.off} 에서 처음 다르다` : s.cut >= 0 ? `simTick ${s.seen} 까지 같다 (그 자리에 멈춤과 함께 단계가 바뀌어 뒤는 견주지 않는다)` : `simTick ${s.seen} 모두 같다`;
      console.log(`${s.ok ? 'ok  ' : 'FAIL'} ${r.name} ${r.score} ${what}${o.ticks === r.ticks ? '' : `, 틱 ${o.ticks} → ${r.ticks}`}`);
    }, undefined, opt);
    console.log(`ability_same: ${n - bad} of ${n} 같음${by === 'sim' ? ' (simTick 마다)' : ' (틱마다)'}${late ? `, 앞 판이 '더 새로운 판' 이라고 한 저장 ${late}` : ''}`);
    process.exitCode = bad ? 1 : 0;
  }
  console.error(`${(Number(process.hrtime.bigint() - t0) / 1e9).toFixed(0)}초`);
}
