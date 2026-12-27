#!/usr/bin/env node
// tools/career/ability_same.mjs — '기술이 없는 경기는 한 틱도 달라지지 않는다' 의 재료 (docs/SHOP_SPEC.md 9.3). 담당 sim.
//
//   node tools/career/ability_same.mjs [--root 다른 나무] [--part hero,drill,cup,career]      경기마다 틱별 worldHash 를 모두 이은 지문을 한 줄씩
//
// 영웅 경기 12 (절반은 아무 단추나 누르는 가짜 사람: 두 조작 방식), 연습 10, 컵 2, 드림팀 2, 기술 없는 도전 모드 12 (동네 6 · 권역 6).
// ability_proof.mjs 가 적어 둔 지문과 견주고, --base 가 있으면 그 나무를 바로 돌려 견준다.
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

/** 나무 하나에서 경기 하나씩: each({ name, hash, score, ticks }) */
export async function sameSet(root, parts, each, dress = (c) => c) {        // dress: 도전 모드의 설정을 손보는 함수 (물건 입히기)
  const load = (p) => import(pathToFileURL(path.join(root, p)).href);
  const D = await load('src/data/index.js');
  await D.loadData();
  const sim = await load('src/sim/index.js');
  const { worldHash } = await load('src/sim/debug.js');
  const TEAMS = D.listTeams().map((t) => t.id);
  const run = (name, config, seed) => {
    const m = sim.createMatch(config);
    const hand = (config.humans || []).length ? monkey(seed * 7919 + 13, config.options && config.options.mySlot >= 0 ? 40 : 0) : null;
    let h = 0x811c9dc5;
    for (let i = 0; i < 40000 && m.phase !== 'ended'; i++) {
      sim.step(m, hand ? [hand()] : []);
      const w = worldHash(m);
      for (let k = 0; k < w.length; k++) h = Math.imul(h ^ w.charCodeAt(k), 0x01000193) >>> 0;
      if (config.practice && m.tick >= 3600) break;
    }
    each({ name, hash: h.toString(16).padStart(8, '0'), score: m.score.join(':'), ticks: m.tick, m });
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
  if (parts.includes('career')) for (let i = 0; i < 12; i++) run(`${i < 6 ? 'town' : 'area'}${(i % 6) + 1}`, dress(await careerConfig(root, i < 6 ? 0 : 1, i % 6)), i + 91);
}

/** 기술이 없는 도전 모드의 한 경기 (단계 tier, 몇째 표본 k): 구단을 그 단계의 것으로 바꿔 넣은 새 커리어 */
export async function careerConfig(root, tier, k, half = 40) {
  const load = (p) => import(pathToFileURL(path.join(root, p)).href);
  const S = await load('src/career/state.js');
  const T = await load('src/career/transfer.js');
  const M = await load('src/career/match.js');
  const L = await load('src/data/career/leagues.js');
  const PRE = ['striker', 'winger', 'passer', 'allround', 'stopper', 'striker'];
  const d = S.presetDraft(PRE[k]);
  d.name = '가온'; d.nameEn = 'GAON';
  const clubs = L.clubsOf('kr_l6');
  const st = T.joinClub(S.createCareer(d, `ability.${tier}.${k}`), clubs[k % clubs.length]).state;
  const cfg = JSON.parse(JSON.stringify(M.kickoff(st, { device: 'kb', autoSwitch: 'assist', intro: false }).intent.config));
  if (tier > 0) {                                    // 한 단계 위의 상대와 난이도: 규칙의 차이가 아니라 몸과 AI 의 차이만 본다
    const { CB } = await load('src/data/career/career_balance.js');
    cfg.difficulty = [CB.tiers[tier].ai, CB.tiers[tier].ai];
    for (const side of ['home', 'away']) for (const p of cfg[side].lineup) for (const key of Object.keys(p.stats)) p.stats[key] = Math.min(10, Math.round((p.stats[key] + 0.8) * 100) / 100);
  }
  return { ...cfg, halfSeconds: half, headless: true, controlScheme: k % 2 ? 'classic' : 'football' };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const t0 = process.hrtime.bigint();
  await sameSet(path.resolve(arg('root', HERE)), arg('part', 'hero,drill,cup,career').split(','), (r) => console.log(`${r.name} ${r.hash} ${r.score} ${r.ticks}`));
  console.error(`${(Number(process.hrtime.bigint() - t0) / 1e9).toFixed(0)}초`);
}
