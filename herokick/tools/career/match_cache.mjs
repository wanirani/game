// tools/career/match_cache.mjs — 다시 재지 않기 위한 세 가지: sim 의 지문 · 경기 창고 · 단계마다의 지문 (docs/TOP_SPEC.md 17.3). 담당 나(리그와 세기).
//   real_sim.mjs 가 쓴다: --cache <폴더> 면 같은 설정의 경기를 다시 뛰지 않고 창고에서 꺼낸다. 폴더는 저장소 밖에 둔다
//   node tools/career/match_cache.mjs            지금의 지문을 보인다: sim 하나, 단계마다 cfg 와 rule
//
// 창고의 열쇠 = sim 의 지문 + sha1(JSON([경기 설정, mySlot, half, ace, 기술 묶음])), 값 = 미션의 셈과 기술의 셈이 붙은 경기 요약(real_sim.mjs 의 slim).
// 규칙을 고쳤어도 경기 설정이 같으면 창고에서 나오고, 설정이나 sim 이 달라졌으면 열쇠가 달라져 저절로 다시 뛴다.

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const sha = (...parts) => { const h = crypto.createHash('sha1'); for (const p of parts) h.update(p); return h.digest('hex'); };

/**
 * 숫자를 바꿔 보며 고를 때의 --set: 'tiers.0.half=90,FB.cup.band.2.0=3,BB.gain=0.8'. 앞이 FB. 면 상대의 세기(foe_balance.js), BB. 면 내 선수의 몸(body_balance.js), 아니면 CB(career_balance.js)의 칸이다.
 * FB 와 BB 는 얼린 표라서 그 파일을 처음 부르는 동안만 얼리기를 멈춘다. 그래서 게임의 다른 파일을 부르기 전에 한 번 부른다
 */
export async function setNumbers(load, text) {
  const rows = String(text || '').split(',').filter(Boolean).map((kv) => kv.split('=')), freeze = Object.freeze, body = rows.some(([k]) => k.startsWith('BB.'));
  if (body || rows.some(([k]) => k.startsWith('FB.'))) Object.freeze = (o) => o;
  const [{ CB }, { FB }, { BB }] = [await load('src/data/career/career_balance.js'), await load('src/data/career/foe_balance.js'), body ? await load('src/data/career/body_balance.js') : { BB: null }];
  Object.freeze = freeze;
  for (const [k, v] of rows) {
    const keys = k.replace(/^[FB]B\./, '').split('.');
    let o = k.startsWith('FB.') ? FB : k.startsWith('BB.') ? BB : CB;
    for (const x of keys.slice(0, -1)) o = o[x];
    o[keys[keys.length - 1]] = v === 'true' ? true : v === 'false' ? false : Number.isNaN(Number(v)) ? v : Number(v);
  }
  return { CB, FB };
}

// ── sim 의 지문 ───────────────────────────────────────────────────────────────

const FROM = /(?:^|\n)\s*(?:import|export)\b[^;'"]*?\bfrom\s*['"]([^'"]+)['"]|(?:^|\n)\s*import\s*['"]([^'"]+)['"]|\bimport\(\s*['"]([^'"]+)['"]\s*\)/g;
/** file 에서 import 를 따라가 닿는 파일 모두 (나무에서의 길, 이름 차례) */
export function reach(root, file) {
  const seen = new Set(), go = (f) => { if (seen.has(f)) return; seen.add(f); for (const m of fs.readFileSync(path.join(root, f), 'utf8').matchAll(FROM)) { const p = m[1] || m[2] || m[3]; if (p.startsWith('.')) go(path.posix.join(path.posix.dirname(f), p)); } };
  go(file);
  return [...seen].sort();
}
/** 경기를 정하는 코드와 숫자의 지문: src/sim/index.js 가 닿는 파일 전부(기술의 수 abilities.js 도 든다)와 BALANCE 의 값 */
export function simPrint(root, BALANCE) {
  // balance*.js 는 파일이 아니라 값으로 잰다: 화면에만 쓰이는 값(카메라의 시점과 필살기 구도, 골 장면의 순서, 골 다시 보기)이 바뀌었다고 다시 잴 까닭은 없다. src/sim 과 src/career 는 이 넷을 읽지 않는다
  const { views, special, ...camera } = BALANCE.camera, { goalSeq, replay, ...feel } = BALANCE.feel || {};
  const files = reach(root, 'src/sim/index.js').filter((f) => !/^src\/data\/balance\w*\.js$/.test(f));
  return sha(...files.flatMap((f) => [f, fs.readFileSync(path.join(root, f))]), JSON.stringify({ ...BALANCE, camera, feel })).slice(0, 10);
}

// ── 경기 창고 ─────────────────────────────────────────────────────────────────

export const keyOf = (print, parts) => sha(print, JSON.stringify(parts));
/**
 * 창고를 연다. 한 과정이 제 파일 하나에만 쓰므로 여러 과정이 같은 폴더를 함께 써도 된다 (다른 과정이 지금 쓰는 것은 다음에 열 때 보인다).
 * → { get(key) 값 | undefined, put(key, 값), hit, miss, size }
 */
export function openCache(dir, print) {
  const home = path.join(dir, print), map = new Map(), mine = path.join(home, `${process.pid}.${Date.now().toString(36)}.jsonl`);
  fs.mkdirSync(home, { recursive: true });
  for (const f of fs.readdirSync(home).filter((x) => x.endsWith('.jsonl')).sort()) for (const line of fs.readFileSync(path.join(home, f), 'utf8').split('\n')) if (line.length > 41 && line.endsWith('}')) map.set(line.slice(0, 40), line.slice(41));      // 끊긴 마지막 줄은 버린다
  const box = {
    hit: 0, miss: 0, get size() { return map.size; },
    get(key) { const v = map.get(key); if (v === undefined) { box.miss += 1; return undefined; } box.hit += 1; return JSON.parse(v); },
    put(key, value) { const v = JSON.stringify(value); map.set(key, v); fs.appendFileSync(mine, `${key} ${v}\n`); return JSON.parse(v); },      // 꺼낼 때와 똑같은 값을 돌려준다
  };
  return box;
}

// ── 단계마다의 지문 ───────────────────────────────────────────────────────────

const PRESETS = { FW: ['striker', 'winger'], MF: ['passer', 'allround'], DF: ['stopper', 'stopper'], GK: ['keeper', 'keeper'] };

/**
 * 지금의 규칙이 단계마다 어떤 경기를 만드는가 → 부르면 { 단계: { cfg, rule } } 를 주는 함수. load = 나무의 파일을 부르는 함수(real_sim.mjs 의 것).
 * 정해진 여덟 선수(포지션 넷 × 둘)가 결과 모델 봇(bot.mjs)으로 단계마다 한 시즌을 뛰며 올라간다. 진짜 경기는 한 판도 뛰지 않는다.
 *   cfg  = 그 여덟 시즌의 경기 설정 전부(와 mySlot · half · ace)의 해시. 적어 둔 것과 같으면 그 단계의 경기는 다시 뛸 까닭이 없다
 *   rule = 그 경기들을 규칙이 셈한 것(평점 · 기여 · 경험치 · 인기도 · 코인 · 미션의 달성)의 해시. 이것만 다르면 창고나 테이프로 다시 세면 된다 (--merge)
 * 컵은 없는 것으로 친다: 재는 것은 리그의 경기다. 그래서 컵을 넣거나 고쳐도 두 지문이 그대로다.
 */
export async function tierPrinter(load) {
  const [S, T, M, GR, SE, R, MI] = await Promise.all(['state', 'transfer', 'match', 'growth', 'season', 'rng', 'missions'].map((x) => load(`src/career/${x}.js`)));
  const L = await load('src/data/career/leagues.js'), { MATCH_MISSIONS } = await load('src/data/career/missions.js'), { playBot } = await import('./bot.mjs');
  // 11.1 부터(LEVEL 5) 내 선수의 몸이 경기 설정에 실린다. 몸의 표는 그 선수들이 닿지 않은 능력치의 값도 바꾸므로 표째로 지문에 넣는다: BB.gain 하나만 바꾸어도 cfg 가 달라진다. 화면만 읽는 칸(mark · tag)은 뺀다
  const bodyTable = S.LEVEL >= 5 ? await load('src/data/career/body_balance.js').then(({ BB: { mark, tag, ...x } }) => JSON.stringify(x)) : '';
  const year = (s0, skill, r, goal, each) => {
    let s = s0;
    while (!SE.seasonOver(s)) {
      s = { ...s, season: { ...s.season, cup: null } };                    // 재는 것은 리그의 경기다. 위 리그를 뺀 문서에는 대진의 자리도 비어 있다
      const pre = M.preview(s), k = M.kickoff(s), x = k.intent.context.career, sum = playBot(k.intent, pre, skill, r, { goal }), res = M.applySummary(k.state, sum, x);
      if (each) each(k.intent.config, x, sum, res.report, pre);
      s = res.state; if (s.me.ap > 0) s = GR.spendAp(s, GR.recommendAp(s)).state;
    }
    return s;
  };
  let out = null;
  return () => {
    if (out) return out;
    const cfg = {}, rule = {}, at = (o, t) => (o[t] = o[t] || crypto.createHash('sha1').update(o === cfg ? bodyTable : ''));
    for (const role of Object.keys(PRESETS)) for (const k of [0, 1]) {
      const d = S.presetDraft(PRESETS[role][k]), clubs = L.clubsOf('kr_l6'); d.name = '가온'; d.nameEn = 'GAON';
      let s = T.joinClub(S.createCareer(d, `print.${role}.${k}`), clubs[(k * 3 + 1) % clubs.length]).state;
      // 아직 뛰지 않을 위 리그는 문서에서 뺀다. 리그를 하나 열면 그 리그와 자리를 바꾼 구단이 아래로 내려와 만나는 구단의 이름이 달라지는데, 그것은 규칙이 바뀐 것이 아니다. 네 리그까지는 함께 재었으므로 언제나 둔다
      const upTo = (top) => { for (const { id, tier } of L.LEAGUES) if (tier > top) for (const o of [s.leagues, s.season.tables, s.season.scores]) delete o[id]; };
      upTo(3);
      for (let t = 0; t <= L.OPEN_TIER; t++) {
        year(s, 'normal', R.hashRng('print', role, k, t), t, (config, x, sum, rep, pre) => {
          at(cfg, t).update(JSON.stringify([config, x.mySlot, x.half, x.ace]));
          at(rule, t).update(JSON.stringify([rep.rate, rep.contrib, rep.xp.gain, rep.pop.gain, rep.coin.total, rep.mission.id, rep.mission.done, MATCH_MISSIONS.filter((m) => !m.old && m.at && m.at[role] && !MI.skipped(m.id, role, t)).map((m) => MI.judgeMission(m.id, { role, half: pre.half, mis: sum.mis }).done)]));
        });
        if (t >= 3 && t < L.OPEN_TIER) { s = structuredClone(s); SE.repairLeagues(s); upTo(t + 1); }
        for (let g = 0; s.club.tier === t && t < L.OPEN_TIER; g++) {      // 다음 단계로: 잘하는 봇이 올려 준다
          if (g === 20) throw new Error(`print.${role}.${k}: ${t + 1}단계에 닿지 못했다`);
          s = year(s, 'good', R.hashRng('print-climb', role, k, t, g), t + 1, null);      // 목표는 바로 다음 단계: 맨 위를 적으면 리그를 하나 열 때마다 아래 단계의 길이 바뀌어 지문이 달라진다
          const o = s.season.end.offers, up = o.findIndex((q) => q.tier === t + 1);
          s = T.acceptOffer(s, up >= 0 ? up : Math.max(0, o.findIndex((q) => q.tier === t))).state;
        }
      }
    }
    out = Object.fromEntries(Object.keys(cfg).map((t) => [t, { cfg: cfg[t].digest('hex').slice(0, 10), rule: rule[t].digest('hex').slice(0, 10) }]));
    return out;
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = path.join(HERE, '../..'), load = (p) => import(pathToFileURL(path.join(root, p)).href);
  console.log(`sim ${simPrint(root, (await load('src/data/balance.js')).BALANCE)}`);
  for (const [t, x] of Object.entries((await tierPrinter(load))())) console.log(`T${t} cfg ${x.cfg} rule ${x.rule}`);
}
