// 골문 앞의 규칙 증명 (docs/POLISH_SPEC.md 2장 · 12.1 의 묶음 가). 진짜 시뮬(진짜 AI + 진짜 필살기)로 장면을 만들어 본다.
// 실행: node tools/simtest/drama_proof.mjs [--only A,B,…] [--n 1000] [--base <시험판 8 의 나무>]      실패가 있으면 종료 코드 1
//
//   A  맨손의 고리: 뜨는 자리와 뜨지 않는 자리, 누르면 골의 띠가 그만큼 좁아짐, 누르지 않은 n 번은 끈 경기와 같은 결과, 난수의 차례, 도전 모드의 떡케이크 에이스
//   B  아까운 슛: 4 m 앞의 빈 골문, 까닭마다의 확률, 가까운 골, 퍼펙트는 밀려나지 않음, 까닭과 mine 이 사건에 실림
//   C  흘린 공: 강슛을 잡는 빠르기, 앞이나 옆에 떨어지는 몫과 자리
//   D  골라인: 네 장면(막기 · 걷어차기 · 6 m 앞 · 빗나간 슛)과 600틱의 간격, 멈춤 6 과 느림 12
//   E  1대1 · 연속 선방: 혼자 / 길에 수비, 150틱 / 151틱, hero 를 끈 경기
//   F  유효 슛을 몸으로 막은 멈춤 4틱
//   G  살아 있는 공 90틱 · 리바운드의 이름 · 이야기를 읽는 일이 세계를 바꾸지 않음
//   H  등지고 받기 (trap.press)
//   I  사건의 모양: 온 경기 여섯의 모든 사건을 tools/schema.mjs 로
//   S  --base 를 주면: 규칙을 모두 끈 38경기가 틱마다, 멈춤과 맨손만 켠 도전 모드의 사람을 뺀 12경기가 simTick 마다 그 나무와 같다 (tools/career/ability_same.mjs)
//
// 온 경기의 셈 (12.2 의 차례 4): 이 파일을 '사람 대신' 의 --setup 으로 준다. 앞 판은 --root 로 같은 씨앗을 뛴다. 씨앗 한 묶음이 --n 0.8333 = 50판이다
//   node tools/simtest/humanplay.mjs --only MATCH --half 120 --cine --n 0.8333 --setup tools/simtest/drama_proof.mjs --shard 1 --json a1.json [--root <앞 판>] [--diff hard] [--drama 0|bare,miss] [--press no]
//   도전 모드: 같은 명령에 --tier 2 [--role FW] [--abil yes] (tools/career/human_setup.mjs 의 커리어를 뛰며 센다. --abil yes = 내가 기술을 고르고 나간다)
//   node tools/simtest/drama_proof.mjs --pool a1.json,a2.json [--with b1.json,b2.json]      모아서 한 표로
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const arg = (name, def) => { const i = process.argv.indexOf('--' + name); return i < 0 ? def : process.argv[i + 1]; };
const HERE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const MAIN = !!process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

// ── 온 경기의 셈 (--setup) ────────────────────────────────────────────────────

const TEAM_IDS = JSON.parse(fs.readFileSync(path.join(HERE, 'src/data/roster.json'), 'utf8').replace(/^\uFEFF/, '')).teams.map((t) => t.id);
const SHARD = Number(arg('shard', 1));
const TIER = arg('tier', null);
const CAREER = MAIN || TIER === null ? null : arg('abil', '') === 'yes' ? await careerWithAbil(Number(TIER), arg('role', 'FW')) : await import('../career/human_setup.mjs');
/** 사람 대신의 값: --press no 면 골키퍼의 고리를 하나도 누르지 않는다 (셈이 NaN 이라 누를 때가 오지 않고, 난수는 그대로 뽑는다) */
export const HUMAN = { ...(CAREER && CAREER.HUMAN), ...(arg('press', 'yes') === 'no' ? { promptSd: NaN } : null) };
let lcg = (77003 + SHARD * 5171) >>> 0; let nth = 0;
const draw = (n) => { lcg = (Math.imul(lcg, 1103515245) + 12345) >>> 0; return Math.floor(((lcg >>> 8) / 16777216) * n); };
/** 진짜로 리그를 올라간 커리어 (human_setup.mjs 와 같은 길). 드리블 기술을 하나 골랐다: 그래야 떡케이크부터 상대 에이스가 필살기를 쓴다 (career/ability.js 의 foeSp) */
async function climb(name, k, to, preset = 'striker') {
  const [S, T, R, LG, AB, B] = await Promise.all(['src/career/state.js', 'src/career/transfer.js', 'src/career/rng.js', 'src/data/career/leagues.js', 'src/data/abilities.js', 'tools/career/bot.mjs'].map((f) => import(pathToFileURL(path.join(HERE, f)).href)));
  const d = S.presetDraft(preset); d.name = '가온'; d.nameEn = 'GAON';
  const clubs = LG.clubsOf('kr_l6');
  let st = T.joinClub(S.createCareer(d, `${name}.${k}`), clubs[k % clubs.length]).state;
  for (let g = 0; st.club.tier < to && g < 14; g++) {
    st = await B.playSeason(st, 'good', R.hashRng(name, k, g), { spend: true });
    const e = st.season.end; const up = e.offers.findIndex((o) => o.tier === st.club.tier + 1);
    st = T.acceptOffer(st, up >= 0 ? up : e.pick).state;
  }
  st.me.lv = Math.max(8, st.me.lv);
  const id = AB.abilitiesOf('drib')[0].id; st.me.abil.own[id] = [1, 0]; st.me.abil.wear.drib = id;
  return st;
}
/** --tier 2 --abil yes: 기술을 고르고 나간 선수로 시즌을 뛴다 (human_setup.mjs 와 같은 네 이름) */
async function careerWithAbil(to, role) {
  const [M, SE, simx, CT] = await Promise.all(['src/career/match.js', 'src/career/season.js', 'src/sim/index.js', 'src/career/counter.js'].map((f) => import(pathToFileURL(path.join(HERE, f)).href)));
  const preset = { FW: 'striker', MF: 'passer', DF: 'stopper', GK: 'keeper' }[role]; const stock = [];
  let games = Math.max(6, Math.round(60 * Number(arg('n', 1)))) + 6;
  for (let k = 0; games > 0 && k < 60; k++) { const st = await climb(`drama.${role}`, SHARD * 100 + k, to, preset); if (st.club.tier === to) { stock.push(st); games -= SE.roundCount(st); } }
  if (!stock.length) throw new Error(`단계 ${to} 에 오른 커리어가 없다`);
  let s = null; let ctx = null; let cnt = null; let ace = '';
  return {
    config(half, autoSwitch) {
      if (!s || SE.seasonOver(s)) s = stock.shift();
      const ko = M.kickoff(s, { device: 'kb', autoSwitch, intro: false }); s = ko.state; ctx = ko.intent.context.career;
      cnt = CT.newCounter({ slot: ctx.mySlot, half: ctx.half, star: ctx.ace });
      ace = ko.intent.config.away.lineup.flatMap((p) => Object.keys(p.specials || {}).filter((k) => p.specials[k])).join('+');
      return ko.intent.config;
    },
    watch(m) { CT.feed(cnt, m); },
    done(m) { const r = M.applySummary(s, { ...simx.summarize(m), mis: CT.countsAt(cnt) }, ctx); if (!r.ok) throw new Error('summary refused'); s = r.state; return { ace }; },
  };
}
const dramaArg = () => { const d = arg('drama', ''); return d === '' ? null : { drama: d === '0' ? false : d === '1' ? true : d.split(',') }; };

export function config(half, autoSwitch) {
  if (CAREER) {
    const c = CAREER.config(half, autoSwitch);
    return { ...c, options: { ...c.options, ...dramaArg() } };
  }
  const home = TEAM_IDS[draw(TEAM_IDS.length)]; let away = home; while (away === home) away = TEAM_IDS[draw(TEAM_IDS.length)];
  return { home, away, pitch: 'grass', seed: 500009 + SHARD * 100003 + 1009 * nth++, difficulty: arg('diff', 'normal'), halfSeconds: half, humans: [{ team: 0, device: 'kb' }], options: { autoSwitch, cutin: 'full', intro: false, replay: 'off', ...dramaArg() } };
}

let seenMatch = null; let C = null; let open = null;
const bump = (o, k, by = 1) => { o[k] = (o[k] || 0) + by; };
const fresh = () => ({ key: '', by: -1, sp: [], ring: {}, n: {}, band: {}, t: { all: 0, cine: 0, stop: 0, slow: 0, prompt: 0, play: 0 }, was: 0 });
export function watch(m, evs) {
  if (m !== seenMatch) { seenMatch = m; C = fresh(); open = null; }
  if (CAREER) CAREER.watch(m, evs);
  const T = C.t; T.all += 1;
  if (m.phase === 'play') T.play += 1;
  if (m.cine) T.cine += 1; else if (m.time.hitStop > 0) T.stop += 1; else if (m.time.scale < 1) T.slow += 1;
  if (m.time.slows.some((s) => s.tag === 'prompt' && s.ticks > 0)) T.prompt += 1;
  if (m.core.alive > 0 && C.was === 0) bump(C.n, 'alive');
  C.was = m.core.alive || 0;
  const mine = (id) => (m.players[id].team === 0 ? 'us' : 'foe');
  for (const e of evs) {
    switch (e.type) {
      case 'gkPrompt': bump(C.ring, `${e.kind}.${e.stage}${e.grade ? '.' + e.grade : ''}`); if (e.stage === 'show') open = { kind: e.kind, grade: '' }; else if (open && e.stage === 'press') open.grade = e.grade; break;
      case 'clash': if (e.stage === 'result') { C.sp.push([m.players[e.shooter].team, e.saveId ? 1 : 0, e.result === 'goal' ? 1 : 0, e.bare ? 1 : 0, open && m.players[e.gk].team === 0 ? open.kind : '', open ? open.grade : '']); open = null; } break;
      case 'ballPost': case 'nearMiss': bump(C.n, e.type); bump(C.n, `${e.type}.${m.ball.shot ? (m.ball.shot.team === 0 ? 'us' : 'foe') : e.by >= 0 && e.by !== undefined ? mine(e.by) : '?'}`); if (e.why) bump(C.n, `why.${e.why}`); if (e.why && e.mine) bump(C.n, 'why.mine'); break;
      case 'parry': if (e.spill) bump(C.n, 'spill'); bump(C.n, 'parry'); break;
      case 'catch': if (e.from === 'shot') bump(C.n, 'catch'); break;
      case 'save': bump(C.n, `save.${e.kind}`); if (e.super) bump(C.n, `super.${e.kind}`); if (e.lone) bump(C.n, 'lone'); if (e.twice) bump(C.n, 'twice'); break;
      case 'lineClear': bump(C.n, `line.${e.how}`); bump(C.n, `line.${e.team === 0 ? 'us' : 'foe'}`); break;
      case 'trap': if (e.press) bump(C.n, 'trap.press'); break;
      case 'ballBody': if (e.block && !m.players[e.victim].isGK) bump(C.n, 'block'); break;
      case 'shot': { bump(C.n, `shot.${e.team === 0 ? 'us' : 'foe'}`); if (e.rebound) bump(C.n, `rebound.${e.rebound}`); C.key = e.band ? `${e.by === m.teams[0].ctrl ? 'me' : e.team === 0 ? 'mate' : 'foe'}.${e.band}` : ''; C.by = e.by; if (C.key) bump(C.band, C.key); break; }
      case 'goal': if (e.rebound) bump(C.n, `goal.rebound.${e.rebound}`); if (e.rebound) bump(C.n, `rgoal.${e.team === 0 ? 'us' : 'foe'}`); if (!e.special && !e.own && C.key && e.scorer === C.by) bump(C.band, `${C.key}.goal`); break;
      default: break;
    }
  }
}
export function done(m) {
  const { was, key, by, ...o } = C;
  return { ...o, score: m.score.slice(), golden: m.result && m.result.golden ? 1 : 0, ...(CAREER ? { career: CAREER.done(m) } : null) };
}
export function report(rows) { table([['이 묶음', rows]]); }

/** 여러 묶음을 한 표로: rows = done() 의 목록 */
function table(cols) {
  const line = (name, f) => console.log(`  ${name.padEnd(30)} ${cols.map(([, R]) => String(f(R)).padStart(46)).join('')}`);
  const per = (f, d = 2) => (R) => (R.reduce((a, x) => a + f(x), 0) / R.length).toFixed(d);
  const rate = (f) => (R) => { const L = R.flatMap((x) => x.sp).filter(f); const g = L.filter((x) => x[2]).length; const p = g / Math.max(1, L.length); return `${(100 * p).toFixed(1)}±${(100 * Math.sqrt((p * (1 - p)) / Math.max(1, L.length))).toFixed(1)}% ${g}/${L.length}`; };
  const k = (key) => (x) => x.n[key] || 0; const sum = (pre) => (x) => Object.entries(x.n).reduce((a, [q, v]) => a + (q.startsWith(pre) ? v : 0), 0);
  line('', (R) => ''); cols.forEach(([name]) => process.stdout.write(`${name}  `)); console.log(`(${cols.map(([, R]) => R.length).join(' · ')}판)`);
  line('사람 팀의 승점 비율', (R) => { const w = R.map((x) => (x.score[0] > x.score[1] ? 1 : x.score[0] === x.score[1] ? 0.5 : 0)); const p = w.reduce((a, b) => a + b, 0) / w.length; return `${(100 * p).toFixed(1)}±${(100 * Math.sqrt((p * (1 - p)) / w.length)).toFixed(1)}%`; });
  line('골 (우리 : 상대)', (R) => `${per((x) => x.score[0])(R)} : ${per((x) => x.score[1])(R)}`);
  line('골든골까지 간 경기', (R) => `${(100 * R.reduce((a, x) => a + x.golden, 0) / R.length).toFixed(1)}%`);
  line('컴퓨터 필살 슛의 골', rate((x) => x[0] === 1)); line('  맨손 앞', rate((x) => x[0] === 1 && !x[1])); line('  필살 세이브 앞', rate((x) => x[0] === 1 && x[1])); line('사람 팀 필살 슛의 골', rate((x) => x[0] === 0));
  line('컴퓨터 필살 슛 / 경기', per((x) => x.sp.filter((y) => y[0] === 1).length)); line('맨손의 고리 / 경기', per((x) => x.ring['bare.show'] || 0)); line('  띠가 막은 골 / 경기', per((x) => x.sp.filter((y) => y[3]).length));
  line('  누른 등급 (완벽 · 좋음 · 괜찮음 · 놓침)', (R) => ['perfect', 'good', 'ok', 'miss'].map((g) => R.reduce((a, x) => a + (x.ring[`bare.press.${g}`] || 0), 0)).join(' '));
  line('골대 + 아까운 슛 / 경기', per((x) => k('ballPost')(x) + k('nearMiss')(x))); line('  골대 · 살짝 빗나감', (R) => `${per(k('ballPost'))(R)} · ${per(k('nearMiss'))(R)}`); line('  까닭이 실린 것 · 사람의 것', (R) => `${per((x) => sum('why.')(x) - k('why.mine')(x))(R)} · ${per(k('why.mine'))(R)}`);
  line('쳐내기 · 흘림 · 잡기', (R) => `${per(k('parry'))(R)} · ${per(k('spill'))(R)} · ${per(k('catch'))(R)}`); line('다시 찬 슛 · 그 골 (우리 : 상대)', (R) => `${per(sum('rebound.'))(R)} · ${per(sum('goal.rebound.'))(R)} (${per(k('rgoal.us'))(R)} : ${per(k('rgoal.foe'))(R)})`);
  line('살아 있는 공 / 경기', per(k('alive'))); line('골라인 (몸 · 발)', (R) => `${per(k('line.body'))(R)} · ${per(k('line.kick'))(R)}`); line('몸으로 막음 / 경기', per(k('block')));
  line('슈퍼세이브 / 경기', per(sum('super.'))); line('  덮치기의 것', per(k('super.smother'))); line('1대1을 막음 · 연속 선방', (R) => `${per(k('lone'))(R)} · ${per(k('twice'))(R)}`); line('등지고 받기 / 경기', per(k('trap.press')));
  line('느린 틱 / 경기', per((x) => x.t.slow, 0)); line('  고리의 느림이 걸린 틱', per((x) => x.t.prompt, 0)); line('멈춘 틱 / 경기', per((x) => x.t.stop, 0)); line('경기의 길이 (틱)', per((x) => x.t.all, 0));
  if (cols.some(([, R]) => R.some((x) => x.career && x.career.ace !== undefined))) for (const kind of ['shot', 'dribble', 'defense', 'save', '']) line(`상대 에이스의 필살기: ${{ shot: '슛', dribble: '돌파', defense: '수비', save: '세이브' }[kind] || '모두'}, 고리가 뜬 판`, (R) => { const L = R.filter((x) => (kind ? x.career.ace === kind : true)); return `${L.length}판, ${L.filter((x) => x.ring['bare.show']).length}판에 ${L.reduce((a, x) => a + (x.ring['bare.show'] || 0), 0)}번`; });
  line('느린 틱 / 1분 (경기 중)', (R) => (R.reduce((a, x) => a + x.t.slow, 0) / (R.reduce((a, x) => a + x.t.play, 0) / 3600)).toFixed(1));
  for (const w of ['me', 'foe']) line(`${w === 'me' ? '내 슛' : '상대 슛'}의 골: 퍼펙트 · 반 · 풀 · 넘침 · 톡`, (R) => ['perfect', 'half', 'full', 'over', 'tap'].map((b) => { const n = R.reduce((a, x) => a + (x.band[`${w}.${b}`] || 0), 0); return n ? `${(100 * R.reduce((a, x) => a + (x.band[`${w}.${b}.goal`] || 0), 0) / n).toFixed(1)}(${n})` : '-'; }).join(' '));
}
function pool() {
  const read = (list) => list.split(',').filter(Boolean).flatMap((f) => JSON.parse(fs.readFileSync(f, 'utf8')).sections.MATCH.extra);
  table([['모은 것', read(arg('pool', ''))], ...(arg('with', '') ? [['견줄 것', read(arg('with', ''))]] : [])]);
}

if (MAIN) { if (arg('pool', '')) pool(); else await prove(); }

async function prove() {
  const { loadData, listTeams, resolveTeam, heroSpecials, getSpecial, BALANCE } = await import('../../src/data/index.js');
  await loadData();
  const { makeSim } = await import('../../src/sim/core.js');
  const ai = await import('../../src/sim/ai/index.js');
  const specials = await import('../../src/sim/specials/index.js');
  const { resolveClash } = await import('../../src/sim/specials/clash.js');
  const { startShotKick } = await import('../../src/sim/shoot.js');
  const { worldHash } = await import('../../src/sim/debug.js');
  const { rand } = await import('../../src/core/rng.js');
  const { checkEvent, checkMatch } = await import('../schema.mjs');

  const ONLY = String(arg('only', '')).toUpperCase().split(',').filter(Boolean);
  const N = Number(arg('n', 1000));
  const want = (k) => (ONLY.length ? ONLY.includes(k) : k !== 'S' || !!arg('base', ''));

  const sim = makeSim({ ai, specials });
  const L = BALANCE.field.halfLength;
  const HW = BALANCE.field.goal.halfWidth;
  const DR = BALANCE.drama;
  const TEAMS = listTeams().map((t) => t.id);
  const FW = 4;                                    // 팀 0 의 공격수 · 팀 1 의 수비 · 팀 1 의 골키퍼
  const DF = 6; const GK = 5;

  let pass = 0; let fail = 0;
  function check(name, ok, detail) {
    if (ok) pass++; else fail++;
    console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
  }
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const pct = (a, b) => `${a}/${b} (${((100 * a) / Math.max(1, b)).toFixed(1)}%)`;

  let schemaErrs = 0;
  function look(m) {
    for (const e of m.events) { const errs = checkEvent(e, m); if (errs.length) { schemaErrs++; if (schemaErrs <= 5) console.log('    모양:', e.type, errs.slice(0, 2).join('; ')); } }
  }

  /** 킥오프를 지나 경기 중(play)이 된 판. 팀 0 은 단추를 누르지 않는 사람이 쥔다 */
  function open({ seed = 1, drama, human = true, home = 0, away = 3, difficulty = 'normal' } = {}) {
    const m = sim.createMatch({
      home: TEAMS[home % 8], away: TEAMS[away % 8] === TEAMS[home % 8] ? TEAMS[(away + 1) % 8] : TEAMS[away % 8], seed, headless: true, debug: true, difficulty,
      humans: human ? [{ team: 0, device: 'script' }] : [], options: { intro: false, ...(drama === undefined ? null : { drama }) },
    });
    for (let k = 0; k < 600 && m.phase !== 'play'; k++) sim.step(m, []);
    return m;
  }
  const put = (m, player, x, z, yaw = 0) => sim.debugScenario(m, { type: 'place', player, x, z, yaw });
  /** 장면에 쓰지 않는 선수를 멀리 치운다: 상대는 우리 골문 쪽으로, 우리 편은 그 앞에 */
  function clear(m, keep) {
    for (const p of m.players) if (!keep.includes(p.id)) put(m, p.id, p.team === 0 ? -6 - p.id : -14 - (p.id - 5), (p.id % 5) * 4 - 8, Math.PI / 2);
  }
  function run(m, n, each) {
    for (let k = 0; k < n; k++) { sim.step(m, []); look(m); if (each(m, k) === true) return k; }
    return -1;
  }
  const seen = (m, type, f = () => true) => m.events.find((e) => e.type === type && f(e)) || null;

  /** FW 가 d m 앞에서 찬 뒤 그 틱에 멈춘 판 */
  function kicked({ seed, drama, d = 12, z = 0, hold = 38, gk = [L - 8, 11], more = null, foes = [] }) {
    const m = open({ seed, drama });
    clear(m, [FW, GK, ...foes]);
    put(m, GK, gk[0], gk[1], -Math.PI / 2);
    put(m, FW, L - d, z, Math.atan2(d, -z));
    if (more) more(m);
    sim.debugScenario(m, { type: 'give', player: FW });
    sim.step(m, []);
    startShotKick(m, m.players[FW], hold, false);
    let ev = null;
    run(m, 30, () => { ev = seen(m, 'shot'); return !!ev; });
    return { m, ev };
  }

  // ── A 맨손의 고리 ────────────────────────────────────────────────────────────

  const SHOTS = [];
  for (const t of listTeams()) {
    const T = resolveTeam(t.id);
    for (const sl of T.slots) { const h = heroSpecials(sl.heroId); if (h.shot && sl.slot !== 'GK') SHOTS.push([t.id, h.shot.id]); }
    if (T.ultimate && getSpecial(T.ultimate).kind === 'ultimate') SHOTS.push([t.id, T.ultimate]);
  }

  /** 컴퓨터 팀의 필살 슛 하나 앞에 사람 팀의 골키퍼. ki 를 비워 두면 맨손이다 */
  function bareScene(i, { drama, press = '', ki = 0, down = false, golden = 0, humans = 1 }) {
    const [team, id] = SHOTS[i % SHOTS.length];
    let h = (TEAMS.indexOf(team) + 1 + (i % 7)) % 8; if (TEAMS[h] === team) h = (h + 1) % 8;
    const m = sim.createMatch({ home: TEAMS[h], away: team, seed: 100 + i, headless: true, debug: true, humans: humans ? [{ team: 0, device: 'script' }] : [], options: { intro: false, ...(drama === undefined ? null : { drama }) } });
    sim.debugScenario(m, { type: 'special', id });
    const r = { id, m, ring: '', shows: 0, grade: '', result: '', delta: 0, bare: false, rngShow: 0, rngEnd: 0, requests: 0, ki: 0, clash: null, slow: 0 };
    let end = -1;
    for (let k = 0; k < 1500; k++) {
      const gk = m.players[0];
      gk.ki = ki;
      if (golden) m.golden.stage = golden;
      if (down && gk.state !== 'down' && m.phase === 'play') sim.debugScenario(m, { type: 'knockdown', player: 0 });
      const pr = m.prompt;
      const off = press === 'good' ? 8 : press === 'ok' ? 13 : press === 'miss' ? 25 : 0;
      const s = !!(press && pr && pr.pressed < 0 && m.simTick + 1 >= pr.ideal - off);
      sim.step(m, humans ? [{ mx: 0, mz: 0, s }] : []);
      look(m);
      if (m.time.scale < 1) r.slow += 1;
      if (!r.clash && m.clash && m.clash.stage !== 'result') r.clash = m.tick;
      if (press === 'stop' && m.clash) return r;
      for (const e of m.events) {
        if (e.type === 'gkPrompt' && e.stage === 'show') { r.ring = e.kind; r.shows += 1; r.rngShow = m.rng.sim.s; r.at = m.tick; }
        if (e.type === 'gkPrompt' && e.stage === 'press') r.grade = e.grade;
        if (e.type === 'special' && e.phase === 'windup' && e.by >= 5 && !r.rngShow) { r.rngShow = m.rng.sim.s; r.at = m.tick; }
        if (e.type === 'special' && e.kind === 'save') r.requests += 1;
        if (e.type === 'clash' && e.stage === 'result') { r.result = e.result; r.delta = e.delta; r.bare = e.bare === true; r.rngEnd = m.rng.sim.s; end = k; }
      }
      if (end >= 0 && k > end + 5) break;
    }
    return r;
  }

  if (want('A')) {
    console.log('A  맨손의 고리 (2.2)');
    const on = bareScene(0, { drama: ['bare'] });
    check('기력 없는 우리 골키퍼 앞의 컴퓨터 필살 슛에 맨손의 고리가 한 번 뜬다', on.ring === 'bare' && on.shows === 1, `${on.id}: '${on.ring}' ${on.shows}번`);
    check('처음 값(정하지 않음)에서도 뜬다', bareScene(1, {}).ring === 'bare');
    check('규칙을 끄면 뜨지 않는다', bareScene(0, { drama: false }).ring === '');
    check('기력이 있으면 지금처럼 필살 세이브의 고리다', bareScene(0, { drama: ['bare'], ki: 100 }).ring === 'special');
    check('넘어진 골키퍼에게는 뜨지 않는다', bareScene(0, { drama: ['bare'], down: true }).ring === '');
    check('골든골 2단계(골키퍼 없음)에는 뜨지 않는다', bareScene(0, { drama: ['bare'], golden: 2 }).ring === '');
    check('사람이 없는 경기에는 뜨지 않는다', bareScene(0, { drama: true, humans: 0 }).ring === '');

    // 띠: 같은 격돌을 난수만 바꿔 여러 번 정해 본다. r 은 같은 줄기를 따로 뽑아 안다
    const CL = BALANCE.special.clash; let off = 0; let flags = 0; let after = 0; const got = {};
    for (const grade of ['perfect', 'good', 'ok', 'miss']) got[grade] = { goals: 0, base: 0, p: 0 };
    let total = 0;
    for (let i = 0; i < SHOTS.length; i++) {
      const sc = bareScene(i, { drama: ['bare'], press: 'stop' });
      const m = sc.m; const R = m.spx.live.find((x) => x.kind === 'shot' || x.kind === 'ultimate');
      if (!R || !m.clash) continue;
      for (let k = 0; k < 400; k++) {
        const s0 = (k * 2654435761 + i * 97) >>> 0; const q = { s: s0 };
        rand(q); const r = rand(q);
        m.rng.sim.s = s0; R.data.bare = undefined;
        const a = resolveClash(m, R, null, m.clash); const sa = m.rng.sim.s;
        const pGoal = clamp((a.delta - CL.goalFrom) / CL.goalSpan, 0, 1);
        total += 1;
        for (const grade of Object.keys(got)) {
          m.rng.sim.s = s0; R.data.bare = grade;
          const b = resolveClash(m, R, null, m.clash); const G = got[grade];
          const goal = r < pGoal - DR.bare[grade];
          if ((b.result === 'goal') !== goal || (r >= pGoal && b.result !== a.result) || (!goal && r < pGoal && b.result !== 'parry')) off += 1;
          if (b.bare !== (r < pGoal && !goal)) flags += 1;
          if (m.rng.sim.s !== sa) after += 1;
          G.goals += b.result === 'goal' ? 1 : 0; G.base += a.result === 'goal' ? 1 : 0; G.p += Math.min(pGoal, DR.bare[grade]);
        }
      }
    }
    for (const [grade, G] of Object.entries(got)) console.log(`        ${grade.padEnd(8)} 골 ${pct(G.base, total)} → ${pct(G.goals, total)}, 표가 말하는 줄어듦 ${((100 * G.p) / total).toFixed(1)}%p`);
    check('누르면 골의 조건이 r < pGoal − 표의 값이고, 그 사이는 쳐내기, 그 위는 지금 그대로다', off === 0, `${total * 4}번 가운데 어긋남 ${off}`);
    check('띠가 결과를 바꾼 때에만 clash.bare 가 붙는다', flags === 0, `어긋남 ${flags}`);
    check('누르든 누르지 않든 뽑는 난수의 수가 같다', after === 0, `어긋남 ${after}`);
    check('퍼펙트에 누르면 골 확률이 .18 줄어든다', Math.abs((got.perfect.base - got.perfect.goals) / total - got.perfect.p / total) < 0.01, `${(100 * (got.perfect.base - got.perfect.goals) / total).toFixed(1)}%p`);

    // 진짜로 누른 장면
    for (const [press, ideal] of [['perfect', 'perfect'], ['good', 'good'], ['ok', 'ok'], ['miss', 'miss']]) {
      const r = bareScene(1, { drama: ['bare'], press });
      check(`고리의 때에 맞춰 누르면 '${ideal}'`, r.grade === ideal && r.requests === 0, `등급 '${r.grade}', 세이브 요청 ${r.requests}`);
    }

    // 누르지 않은 n 번 · 난수의 차례
    let same = 0; let goals = [0, 0]; let rng = 0; let n = 0; let slow = [0, 0]; let rings = 0;
    for (let i = 0; i < N; i++) {
      const a = bareScene(i, { drama: false }); const b = bareScene(i, { drama: ['bare'] });
      if (!a.result && !b.result) continue;
      n += 1;
      if (a.result === b.result) same += 1;
      if (a.result === 'goal') goals[0] += 1;
      if (b.result === 'goal') goals[1] += 1;
      if (b.ring === 'bare') rings += 1;
      if (a.at === b.at && a.rngShow === b.rngShow) rng += 1;
      slow[0] += a.slow; slow[1] += b.slow;
    }
    check(`누르지 않은 ${n}번: 끈 경기와 골의 수가 같다`, goals[0] === goals[1] && n > 0, `골 ${goals[0]} → ${goals[1]}, 결과가 같은 장면 ${same}/${n}, 고리 ${rings}번, 느린 틱 ${(slow[0] / n).toFixed(1)} → ${(slow[1] / n).toFixed(1)}`);
    check('고리가 뜬 틱에 rng.sim 의 다음 값이 끈 경기와 같다', rng === n, `${rng}/${n}`);

    await careerRing();
  }

  /** 떡케이크 리그: 내가 기술을 고르고 나간 경기에서 상대 에이스(공격수)가 필살 슛을 하나 쓴다. 처음 값(도전 모드)에서 고리가 뜨는가 */
  async function careerRing() {
    const M = await import('../../src/career/match.js');
    let tried = 0; let hit = null;
    for (let k = 0; k < 40 && !hit; k++) {
      const st = await climb('drama', k, 2);
      if (st.club.tier !== 2) continue;
      const cfg = M.kickoff(st, { device: 'kb', autoSwitch: 'assist', intro: false }).intent.config;
      const ace = cfg.away.lineup.findIndex((p) => p.specials && p.specials.shot);
      if (ace < 0) continue;
      tried += 1;
      const m = sim.createMatch({ ...cfg, headless: true, halfSeconds: 60 });
      const shot = m.players[5 + ace].d.sp.shot;
      sim.debugScenario(m, { type: 'special', id: shot });
      for (let t = 0; t < 900; t++) {
        sim.step(m, [{}]); look(m);
        const e = seen(m, 'gkPrompt', (x) => x.stage === 'show');
        if (e) { hit = { kind: e.kind, shot, drama: JSON.stringify(m.cfg.options.drama), club: cfg.away.name }; break; }
      }
    }
    check('도전 모드(떡케이크)의 에이스가 필살 슛을 쏘면 처음 값에서 맨손의 고리가 뜬다', !!hit && hit.kind === 'bare', hit ? `${hit.club} · ${hit.shot} · 켠 토막 ${hit.drama}` : `공격수 에이스 ${tried}명에게서 못 봄`);
  }

  // ── B 아까운 슛 ──────────────────────────────────────────────────────────────

  if (want('B')) {
    console.log('B  아까운 슛 (2.3)');
    const outcome = (o) => { const { m, ev } = kicked(o); let r = ''; run(m, 90, () => { if (seen(m, 'goal')) r = 'goal'; else if (seen(m, 'ballPost')) r = r || 'post'; return r === 'goal'; }); return { r, ev, why: ev && m.ball.shot ? m.ball.shot.why : '' }; };
    const HOLD = [6, 16, 38];                       // 톡 · 반 · 풀
    for (const drama of [false, ['miss']]) {
      let g = 0; let n = 0;
      for (let i = 0; i < 300; i++) {
        const o = outcome({ seed: 500 + i, drama, d: 4, z: ((i % 7) - 3) * 0.4, hold: HOLD[i % 3], foes: [DF], more: (m) => put(m, DF, L - 5, ((i % 7) - 3) * 0.4, Math.PI / 2) });
        n += 1; if (o.r === 'goal') g += 1;
      }
      check(`4 m 앞의 빈 골문, 수비는 등 뒤 (${drama ? '켬' : '끔'}): 100번 가운데 97번 넘게`, g / n > 0.97, pct(g, n));
    }
    // 까닭마다: 골키퍼가 제자리에 서 있는 슛. 밀려난 몫 = 표의 확률
    const rate = (o, n = 400) => { const w = {}; let hit = 0; let post = 0; for (let i = 0; i < n; i++) { const { m } = kicked({ gk: [L - 1, 0], drama: ['miss'], ...o, seed: 900 + i }); const s = m.ball.shot; if (s && s.why) { hit += 1; w[s.why] = (w[s.why] || 0) + 1; } if (o.fly && s && s.why) { let p = false; run(m, 80, () => { if (seen(m, 'ballPost', (e) => e.why === s.why && e.mine === true) || seen(m, 'nearMiss', (e) => e.why === s.why && e.mine === true)) p = true; return p || !m.ball.shot; }); if (p) post += 1; } } return { hit, n, w, post }; };
    const M = DR.miss; const near = (r, p) => Math.abs(r.hit / r.n - p) <= 3 * Math.sqrt((p * (1 - p)) / r.n) + 1e-9;
    const face = (dx, dz) => (m) => put(m, DF, L - 11 + dx, dz, -Math.PI / 2);
    const rows = [
      ['넘친 슛, 11 m', { d: 11, hold: 48 }, M.over, 'over'], ['톡 친 슛, 11 m', { d: 11, hold: 6 }, M.tap, 'tap'],
      ['반만 채운 슛, 11 m, 앞을 막아선 수비', { d: 11, hold: 16, foes: [DF], more: face(1, 0.75) }, M.press, 'press'],
      ['반만 채운 슛, 18 m', { d: 18, hold: 16 }, Math.min(M.far.max, (18 - M.far.from) * M.far.perM), 'far'], ['넘친 슛, 11 m, 막아선 수비 (max)', { d: 11, hold: 48, foes: [DF], more: face(1, 0.75) }, M.max, 'over'],
      ['넘친 슛, 7 m (가까울수록 줄어듦)', { d: 7, hold: 48 }, (M.over * (7 - M.near[0])) / (M.near[1] - M.near[0]), 'over'], ['넘친 슛, 5 m (0)', { d: 5, hold: 48 }, 0, ''],
      ['반만 채운 슛, 11 m, 등 뒤의 수비 (0)', { d: 11, hold: 16, foes: [DF], more: face(-1, 0) }, 0, ''],
      ['퍼펙트, 18 m (0)', { d: 18, hold: 31 }, 0, ''], ['넘친 슛, 11 m, 규칙을 끔 (0)', { d: 11, hold: 48, drama: false }, 0, ''],
    ];
    for (const [name, o, p, why] of rows) { const r = rate(o); check(`${name}: 밀려날 확률 ${p.toFixed(2)}`, near(r, p) && (!why || (r.w[why] || 0) === r.hit), `${pct(r.hit, r.n)} ${JSON.stringify(r.w)}`); }
    const f = rate({ d: 12, hold: 48, fly: true }, 300);
    check('밀려난 슛의 골대 · 살짝 빗나감 사건에 까닭과 mine 이 실린다', f.post > 0, `밀려난 ${f.hit} 가운데 ${f.post} 이 골대이거나 살짝 빗나감`);
  }

  // ── C 흘린 공 ────────────────────────────────────────────────────────────────

  if (want('C')) {
    console.log('C  흘린 공 (2.4)');
    const tally = (drama) => {
      const t = { catch: 0, parry: 0, spill: 0, bad: 0, n: 0 };
      for (let i = 0; i < 500; i++) {
        const { m } = kicked({ seed: 2000 + i, drama, d: 20 + (i % 5), z: ((i % 5) - 2) * 1.2, hold: 38, gk: [L - 1.2, 0] });
        run(m, 110, () => {
          const c = seen(m, 'catch', (e) => e.from === 'shot'); const p = seen(m, 'parry');
          if (c) t.catch += 1;
          if (p) {
            t.parry += 1;
            if (p.spill !== undefined) {
              t.spill += 1;
              const sp = Math.hypot(p.vx, p.vz); const a = Math.atan2(Math.abs(p.vz), -p.vx);      // 팀 1 의 골키퍼: 필드 쪽은 −x
              if (p.spill !== true || sp < DR.spill.speed[0] - 0.01 || sp > DR.spill.speed[1] + 0.01 || a < DR.spill.ang[0] - 0.01 || a > DR.spill.ang[1] + 0.01 || p.vy < DR.spill.up[0] - 0.01 || p.vy > DR.spill.up[1] + 0.01) t.bad += 1;
            }
          }
          if (c || p) t.n += 1;
          return !!(c || p || seen(m, 'goal'));
        });
      }
      return t;
    };
    const a = tally(false); const b = tally(['spill']);
    console.log(`        끔 잡기 ${a.catch} 쳐내기 ${a.parry} (흘림 ${a.spill}) · 켬 잡기 ${b.catch} 쳐내기 ${b.parry} (흘림 ${b.spill})`);
    check('끈 경기에는 흘린 공이 없다', a.spill === 0);
    check('켜면 먼 강슛을 잡는 일이 줄고 쳐내는 일이 는다', b.catch < a.catch && b.parry > a.parry, `잡기 ${a.catch} → ${b.catch}`);
    const p = DR.spill.low;
    check(`쳐낸 강슛의 ${p} 를 앞이나 옆에 떨어뜨린다`, b.parry > 40 && Math.abs(b.spill / b.parry - p) <= 3 * Math.sqrt((p * (1 - p)) / b.parry), pct(b.spill, b.parry));
    check('떨어지는 쪽 · 빠르기 · 높이가 표 안이다 (자기 골문 쪽으로는 가지 않는다)', b.bad === 0 && b.spill > 0, `어긋남 ${b.bad}`);
  }

  // ── D 골라인 · F 몸으로 막은 유효 슛 ─────────────────────────────────────────

  /** 날아가는 슛의 길에 수비를 세운다. back = 골라인에서 몇 m 앞, wide = 골대 밖으로 빗나가게 튼 슛 */
  function block({ seed = 1, drama, back, wide = false }) {
    const { m, ev } = kicked({ seed, drama, d: 13, hold: 16, foes: [DF] });
    const b = m.ball;
    if (!ev) return null;
    const zg = wide ? HW + 0.22 : clamp(b.z + (b.vz / b.vx) * (L - b.x), -2, 2);
    b.vz = ((zg - b.z) / (L - b.x)) * b.vx; b.wx = 0; b.wy = 0; b.wz = 0; b.vy = Math.min(b.vy, 1.5);
    b.shot.onTarget = !wide;
    const dz = b.z + ((zg - b.z) * (L - back - b.x)) / (L - b.x);
    const r = { body: false, line: null, stop: 0, slowTicks: 0, on: !wide, localStop: 0, tags: '' };
    const hold = () => { if (!r.body) put(m, DF, L - back, dz, -Math.PI / 2); };      // 맞을 때까지 그 자리를 지킨다 (AI 가 걸어 나오지 않게)
    hold();
    run(m, 60, () => {
      hold();
      if (seen(m, 'ballBody', (e) => e.block && e.victim === DF)) { r.body = true; r.stop = m.time.hitStop; r.localStop = m.players[DF].hitStop; }
      const l = seen(m, 'lineClear'); if (l) r.line = l;
      if (m.time.slows.some((s) => s.tag === 'line' && s.ticks > 0)) { r.slowTicks += m.time.hitStop > 0 ? 0 : 1; r.tags = 'line'; }
      return false;
    });
    r.m = m;
    return r;
  }
  /** 첫 씨앗부터 몸에 맞은 장면을 n 개 모은다 */
  function blocks(o, n = 8) {
    const out = [];
    for (let s = 1; s < 80 && out.length < n; s++) { const r = block({ ...o, seed: s }); if (r && r.body) out.push(r); }
    return out;
  }

  /** 골대에 맞고 나온 공을 수비가 골라인에서(back m 앞) 걷어찬다. wait = 골대에 맞은 뒤의 틱 */
  function hack({ seed = 1, drama, back = 0.9, wait = 40 }) {
    const m = open({ seed, drama });
    clear(m, [DF, GK]);
    put(m, GK, L - 6, 6, -Math.PI / 2); put(m, DF, L - 3, -6, -Math.PI / 2);
    sim.debugScenario(m, { type: 'ball', x: L - 6, y: 0.8, z: HW, vx: 20, vy: 1, vz: 0 });
    const r = { post: false, line: null, kick: null };
    run(m, 30, () => { r.post = r.post || !!seen(m, 'ballPost'); return r.post; });
    run(m, wait - 12, () => { for (const p of m.players) put(m, p.id, p.team ? -12 - p.id : -3 - p.id, p.id * 2 - 9, 0); sim.debugScenario(m, { type: 'ball', x: L - 5, y: 0.2, z: 6 }); });
    put(m, DF, L - back, 1, -Math.PI / 2);
    sim.debugScenario(m, { type: 'give', player: DF });
    sim.step(m, []); look(m);
    startShotKick(m, m.players[DF], 20, false);
    run(m, 20, () => { r.kick = r.kick || seen(m, 'kick', (e) => e.by === DF); r.line = r.line || seen(m, 'lineClear'); return !!r.kick; });
    r.m = m;
    return r;
  }

  if (want('D')) {
    console.log('D  골라인에서 걷어냄 (2.5)');
    const D1 = blocks({ back: 1.0 }); const D3 = blocks({ back: 6 }); const D4 = blocks({ back: 1.0, wide: true });
    const kicks = [1, 2, 3, 4].map((seed) => hack({ seed })).filter((r) => r.post && r.kick);
    check('골라인 위에서 유효 슛을 몸으로 막으면 lineClear{body}', D1.length >= 5 && D1.every((r) => r.line && r.line.how === 'body' && r.line.by === DF && r.line.team === 1), `${D1.filter((r) => r.line).length}/${D1.length}`);
    check('골대에 맞고 나온 공을 골라인에서 걷어차면 lineClear{kick}', kicks.length > 0 && kicks.every((r) => r.line && r.line.how === 'kick'), `${kicks.filter((r) => r.line).length}/${kicks.length}`);
    check('6 m 앞에서 막으면 나지 않는다', D3.length >= 5 && D3.every((r) => !r.line), `${D3.filter((r) => r.line).length}/${D3.length}`);
    check('빗나가던 슛을 골라인에서 막으면 나지 않는다', D4.length >= 5 && D4.every((r) => !r.line), `${D4.filter((r) => r.line).length}/${D4.length}`);
    const late = [1, 2, 3].map((seed) => hack({ seed, wait: 150 })).filter((r) => r.post && r.kick);
    check('흘린 지 120틱이 지난 공을 걷어차면 나지 않는다', late.length > 0 && late.every((r) => !r.line), `${late.filter((r) => r.line).length}/${late.length}`);
    check('멈춤은 큰 쪽 하나(6틱)이고 이어서 12틱 느려진다', D1.every((r) => r.stop === DR.thud.line && r.slowTicks === DR.lineSlow.ticks), `멈춤 ${D1.map((r) => r.stop).join(' ')} · 느림 ${D1.map((r) => r.slowTicks).join(' ')}`);
    const K1 = blocks({ back: 1.0, drama: DR.career });      // 9.1: 도전 모드의 처음 값도 토막을 모두 켠다
    check('도전 모드의 처음 값에서도 멈춤 6틱에 이어서 12틱 느려진다', DR.career === true && K1.length >= 5 && K1.every((r) => r.line && r.stop === DR.thud.line && r.slowTicks === DR.lineSlow.ticks), `느림 ${K1.map((r) => r.slowTicks).join(' ')}`);
    const C1 = blocks({ back: 1.0, drama: ['thud', 'bare'] });
    check('멈춤과 맨손만 켜면 사건과 멈춤만 있고 느림은 없다', C1.length >= 5 && C1.every((r) => r.line && r.stop === DR.thud.line && !r.tags), `느림 ${C1.filter((r) => r.tags).length}`);
    const O1 = blocks({ back: 1.0, drama: false });
    check('규칙을 꺼도 사건은 나고 멈춤과 느림은 없다', O1.length >= 5 && O1.every((r) => r.line && r.stop === 0 && !r.tags));
    // 600틱의 간격: 같은 판에서 한 번 더
    const g = D1[0].m; const t0 = D1[0].line.simTick; let again = 0;
    for (let k = 0; k < 6 && g.phase === 'play' && g.simTick < t0 + 500; k++) { g.core.shotFx.looseT[1] = g.simTick; put(g, DF, L - 0.9, 1, -Math.PI / 2); sim.debugScenario(g, { type: 'give', player: DF }); sim.step(g, []); startShotKick(g, g.players[DF], 20, false); run(g, 20, () => { if (seen(g, 'lineClear')) again += 1; return false; }); }
    check('600틱 안에는 다시 나지 않는다', again === 0, `${again}번`);
  }

  if (want('F')) {
    console.log('F  유효 슛을 몸으로 막음 (2.5)');
    const on = blocks({ back: 6, drama: ['thud'] }); const wide = blocks({ back: 6, drama: ['thud'], wide: true }); const off = blocks({ back: 6, drama: false });
    check('유효 슛이면 모두의 멈춤 4틱', on.length >= 5 && on.every((r) => r.stop === DR.thud.blockOnTarget), on.map((r) => r.stop).join(' '));
    check('빗나가던 슛이면 모두의 멈춤이 없다', wide.length >= 5 && wide.every((r) => r.stop === 0), wide.map((r) => r.stop).join(' '));
    check('규칙을 끄면 모두의 멈춤이 없다', off.length >= 5 && off.every((r) => r.stop === 0));
    check('두 사람만의 멈춤은 켜고 끄고 똑같다', on.every((r, i) => off[i] && r.localStop === off[i].localStop && r.localStop > 0), `${on.map((r) => r.localStop).join(' ')} / ${off.map((r) => r.localStop).join(' ')}`);
  }

  // ── E 1대1 · 연속 선방 ───────────────────────────────────────────────────────

  /** 공을 몬 FW 를 골키퍼가 덮친다. guard = 길에 선 수비, hold = 앞의 선방에서 이 틱 뒤에 덮침 */
  function smotherScene({ seed, drama, guard = false, at = 0, ago = 0 }) {
    const m = open({ seed, drama });
    clear(m, [FW, GK, DF]);
    put(m, FW, L - 5, 0.3, Math.PI / 2); put(m, GK, L - 3.7, 0.3, -Math.PI / 2);
    const lane = () => put(m, DF, guard ? L - 2 : -8, guard ? 2.4 : 9, -Math.PI / 2);     // 골키퍼가 나올 만큼은 비켜 있고(1.2 m 밖) 길 안에는 있다(3 m 안)
    lane();
    sim.debugScenario(m, { type: 'give', player: FW });
    let ev = null; let stop = 0;
    const mark = () => { if (at) m.core.shotFx.holdT[1] = at - ago; };
    mark();
    run(m, 60, () => { if (guard && !ev) lane(); mark(); ev = seen(m, 'save', (e) => e.kind === 'smother'); if (ev) stop = m.time.hitStop; return !!ev; });
    return ev ? { ev, stop, slows: m.time.slows.filter((s) => s.ticks > 0).length } : null;
  }

  if (want('E')) {
    console.log('E  골키퍼가 끝낸 순간 (2.7)');
    const seeds = []; for (let s = 1; s < 60 && seeds.length < 8; s++) if (smotherScene({ seed: s, drama: ['hero'] })) seeds.push(s);
    const all = (o) => seeds.map((seed) => smotherScene({ seed, ...o })).filter(Boolean);
    const alone = all({ drama: ['hero'] }); const lane = all({ drama: ['hero'], guard: true }); const off = all({ drama: false });
    check('혼자 온 상대를 덮치면 lone 이고 슈퍼세이브다', alone.length >= 5 && alone.every((r) => r.ev.lone === true && r.ev.super === true && !('twice' in r.ev)), `${alone.length} 장면`);
    check('슈퍼세이브의 멈춤을 쓰고 새 느림은 없다', alone.every((r) => r.stop === BALANCE.feel.classes.gk_catch.strong.hitStop && r.slows === 0), `멈춤 ${alone.map((r) => r.stop).join(' ')}`);
    check('길에 서 있는 수비가 있으면 둘 다 아니다', lane.length >= 3 && lane.every((r) => !('lone' in r.ev) && r.ev.super === false), `${lane.length} 장면`);
    check('hero 를 끄면 lone 만 붙고 슈퍼세이브가 아니다', off.length >= 5 && off.every((r) => r.ev.lone === true && r.ev.super === false && r.stop < BALANCE.feel.classes.gk_catch.strong.hitStop), `멈춤 ${off.map((r) => r.stop).join(' ')}`);
    let t150 = 0; let t151 = 0; let plain = 0; let n = 0;
    for (const seed of seeds) {
      const g = smotherScene({ seed, drama: ['hero'], guard: true }); if (!g) continue;
      n += 1; const at = g.ev.simTick;
      const a = smotherScene({ seed, drama: ['hero'], guard: true, at, ago: 150 }); const b = smotherScene({ seed, drama: ['hero'], guard: true, at, ago: 151 }); const c = smotherScene({ seed, drama: false, guard: true, at, ago: 150 });
      if (a.ev.twice === true && a.ev.super === true) t150 += 1;
      if (!('twice' in b.ev) && b.ev.super === false) t151 += 1;
      if (c.ev.twice === true && c.ev.super === false) plain += 1;
    }
    check('앞의 선방에서 150틱에 다시 막으면 twice 이고 슈퍼세이브다', n > 0 && t150 === n, `${t150}/${n}`);
    check('151틱이면 아니다', n > 0 && t151 === n, `${t151}/${n}`);
    check('hero 를 끄면 twice 만 붙는다', n > 0 && plain === n, `${plain}/${n}`);
    // 진짜 두 번: 쳐낸 뒤 150틱 안에 다시 막은 슛 (온 경기에서)
    let twice = 0; let wrong = 0;
    for (let i = 0; i < 10; i++) {
      const m = open({ seed: 40 + i, human: false, home: i, away: i + 3 }); const last = [-1e9, -1e9];
      for (let k = 0; k < 20000 && m.phase !== 'ended'; k++) {
        sim.step(m, []); look(m);
        for (const e of m.events) if (e.type === 'save') { const t = e.gk < 5 ? 0 : 1; const y = m.simTick - last[t] <= 150; if (e.twice === true) twice += 1; if ((e.twice === true) && !y) wrong += 1; }
        for (const e of m.events) { if (e.type === 'parry' || (e.type === 'save' && e.kind === 'block')) last[e.gk < 5 ? 0 : 1] = m.simTick; if (e.type === 'ballPost') last[e.goal] = m.simTick; }
        if (m.phase !== 'play') { last[0] = last[1] = -1e9; }      // 사건을 다 본 뒤에 비운다: 다시 막은 공이 그 틱에 골로 굴러 들어가면 막은 일은 아직 경기 중의 일이다
      }
    }
    check('온 경기 10판에서 까닭 없는 twice 가 없다', wrong === 0, `twice ${twice}번, 까닭 없음 ${wrong}번`);
  }

  // ── G 살아 있는 공 ───────────────────────────────────────────────────────────

  if (want('G')) {
    console.log('G  살아 있는 공과 리바운드 (2.6)');
    const m = open({ seed: 5 }); clear(m, []);
    const away = () => { for (const p of m.players) put(m, p.id, -10 - (p.id % 5), p.id * 2 - 9, 0); };
    away(); sim.debugScenario(m, { type: 'ball', x: L - 5, y: 0.8, z: HW, vx: 14, vy: 1, vz: 0 });
    let at = -1; const row = [];
    run(m, 140, () => { away(); if (at < 0 && seen(m, 'ballPost')) at = m.simTick; if (at >= 0) row.push([m.simTick - at, m.core.alive, m.ball.owner]); return row.length > 100; });
    const live = [...new Set(row.filter((r) => r[1] > 0).map((r) => r[0]))];      // 멈춘 틱은 한 번으로 센다
    check('골대에 맞은 틱부터 90틱 동안 살아 있다', at > 0 && live[0] === 0 && live.length === 90 && live[89] === 89, `${live[0]} … ${live[live.length - 1]} (${live.length}틱), 그다음 틱 ${(row.find((r) => r[0] === 90) || [])[1]}`);
    check('91틱째에 0 이다', (row.find((r) => r[0] === 90) || [])[1] === 0);
    check('이야기 칸: 골대, 다시 찰 팀 0, 그 골문의 골키퍼', m.core.story.how === 'post' && m.core.story.team === 0 && m.core.story.gk === GK, JSON.stringify(m.core.story));

    // 튀어나온 공을 다시 참 → shot.rebound → goal.rebound. 막는 팀이 만졌으면 아니다
    let got = false;
    const again = (touch, wait) => {
      const x = open({ seed: 9 }); clear(x, []);
      put(x, GK, L - 6, 9, 0);
      sim.debugScenario(x, { type: 'ball', x: L - 5, y: 0.8, z: HW, vx: 14, vy: 1, vz: 0 });
      let hit = -1; run(x, 60, () => { if (seen(x, 'ballPost')) hit = x.simTick; return hit >= 0; });
      if (touch) { for (let k = 0; k < 60 && x.ball.owner !== DF; k++) { put(x, DF, x.ball.x, x.ball.z, 0); sim.step(x, []); look(x); } got = x.ball.owner === DF; }
      while (x.simTick < hit + wait - 8 && x.phase === 'play') { for (const p of x.players) put(x, p.id, -10 - (p.id % 5), p.id * 2 - 9, 0); sim.debugScenario(x, { type: 'ball', x: L - 6, y: 0.2, z: 0 }); sim.step(x, []); }
      put(x, FW, L - 6, 0, Math.PI / 2); put(x, GK, L - 6, 9, 0); sim.debugScenario(x, { type: 'give', player: FW }); sim.step(x, []);
      startShotKick(x, x.players[FW], 16, false);
      let s = null; let g = null;
      run(x, 90, () => { s = s || seen(x, 'shot'); g = seen(x, 'goal'); return !!g; });
      return { s, g };
    };
    const r1 = again(false, 60); const r2 = again(false, 300); const r3 = again(true, 100);
    check("골대를 맞고 나온 공을 다시 차 넣으면 shot · goal 에 rebound 'post'", !!r1.s && r1.s.rebound === 'post' && !!r1.g && r1.g.rebound === 'post', `shot ${r1.s && r1.s.rebound} · goal ${r1.g && r1.g.rebound}`);
    check('240틱이 지난 슛에는 붙지 않는다', !!r2.s && !('rebound' in r2.s) && !!r2.g && !('rebound' in r2.g));
    check('그 사이에 막는 팀이 가졌던 공에는 붙지 않는다', got && !!r3.s && !('rebound' in r3.s), `수비가 가짐 ${got}`);

    // 이야기를 읽는 일은 세계를 바꾸지 않는다: 칸을 없애면(core.story = null) watchDrama 가 바로 돌아간다
    let bad = 0; let ticks = 0; const count = { alive: 0, line: 0, rebound: 0 };
    for (let i = 0; i < 6; i++) {
      const a = open({ seed: 70 + i, human: false, home: i, away: i + 2, drama: false }); const b = open({ seed: 70 + i, human: false, home: i, away: i + 2, drama: false });
      b.core.story = null; let was = 0;
      for (let k = 0; k < 20000 && a.phase !== 'ended'; k++) {
        sim.step(a, []); sim.step(b, []); ticks += 1;
        if (worldHash(a) !== worldHash(b)) { bad += 1; break; }
        if (a.core.alive > 0 && was === 0) count.alive += 1; was = a.core.alive;
        for (const e of a.events) { if (e.type === 'lineClear') count.line += 1; if (e.type === 'shot' && e.rebound) count.rebound += 1; }
      }
    }
    check('이야기를 읽는 경기와 읽지 않는 경기의 해시가 틱마다 같다', bad === 0, `6경기 ${ticks}틱 (그동안 살아 있는 공 ${count.alive} · 골라인 ${count.line} · 다시 찬 슛 ${count.rebound})`);
  }

  // ── H 등지고 받기 ────────────────────────────────────────────────────────────

  if (want('H')) {
    console.log('H  등지고 받기 (2.8)');
    /** 동료의 패스가 왼쪽에서 와 FW(왼쪽을 봄)에게 닿는다. side = 상대가 붙은 쪽 (1 등 뒤 · −1 앞), pass = 동료가 준 공인가 */
    const trap = ({ seed = 1, near = 1.2, side = 1, stick = 1, pass = true, vx = 9 }) => {
      const m = open({ seed }); clear(m, [FW]);
      const hold = () => { put(m, FW, 6, 0, -Math.PI / 2); put(m, DF, 6 + near * side, side < 0 ? 0.9 : 0, -Math.PI / 2); };
      hold();
      sim.debugScenario(m, { type: 'ball', x: 2, y: BALANCE.ball.radius, z: 0, vx, vy: 0, vz: 0 });
      let ev = null;
      for (let k = 0; k < 90 && !ev; k++) {
        const T = m.teams[0];
        if (T.ctrl !== FW) { if (T.ctrl >= 0) m.players[T.ctrl].ctrl = -1; T.ctrl = FW; m.players[FW].ctrl = T.human; }
        if (m.players[FW].state === 'idle' || m.players[FW].state === 'move') hold();
        sim.step(m, [{ mx: 0, mz: stick }]); look(m);
        if (pass && k === 0) m.ball.pass = { from: 3, to: FW, kind: 'ground', tick: m.simTick, kickX: 2, kickZ: 0, kickTick: m.simTick };
        ev = seen(m, 'trap', (e) => e.by === FW);
      }
      return ev;
    };
    const a = trap({}); const far = trap({ near: 2.4 }); const still = trap({ stick: 0 }); const front = trap({ side: -1, near: 1.1 }); const loose = trap({ pass: false });
    check('붙은 상대를 등지고 동료의 패스를 막대로 돌려 받으면 press', !!a && a.press === true);
    check('상대가 1.6 m 밖이면 아니다', !!far && !('press' in far));
    check('막대를 밀지 않으면 아니다', !!still && !('press' in still));
    check('상대가 앞을 막아섰으면 아니다', !!front && !('press' in front));
    check('흐른 공을 주운 것이면 아니다', !!loose && !('press' in loose));
  }

  // ── I 사건의 모양 ────────────────────────────────────────────────────────────

  if (want('I')) {
    console.log('I  사건과 상태의 모양 (tools/schema.mjs)');
    let bad = 0; const n = {};
    for (let i = 0; i < 6; i++) {
      const m = open({ seed: 300 + i, home: i, away: i + 4, human: i % 2 === 0, drama: i < 4 ? undefined : false });
      for (let k = 0; k < 20000 && m.phase !== 'ended'; k++) {
        sim.step(m, []); look(m);
        if (k % 60 === 0) { const e = checkMatch(m); if (e.length) { bad += 1; if (bad <= 3) console.log('    상태:', e.slice(0, 2).join('; ')); } }
        for (const e of m.events) for (const k2 of ['why', 'mine', 'rebound', 'spill', 'lone', 'twice', 'press', 'bare']) if (k2 in e) n[`${e.type}.${k2}`] = (n[`${e.type}.${k2}`] || 0) + 1;
      }
    }
    check('온 경기 여섯의 상태가 계약과 맞는다', bad === 0, JSON.stringify(n));
  }
  check('본 사건이 모두 계약과 맞는다', schemaErrs === 0, `어긋남 ${schemaErrs}`);

  // ── S 앞 판과 같은가 ─────────────────────────────────────────────────────────

  if (want('S')) {
    console.log('S  앞 판과 견줌 (2.1 · 10.2)');
    const base = path.resolve(arg('base', ''));
    for (const [name, args] of [
      ['규칙을 모두 끈 38경기가 틱마다 같다', ['--drama', '0', '--base', base]],
      ['멈춤과 맨손만 켜면 사람을 뺀 도전 모드 12경기가 simTick 마다 같다', ['--part', 'career', '--drama', 'thud,bare', '--nohuman', '--by', 'sim', '--base', base]],
    ]) {
      const r = spawnSync(process.execPath, [path.join(HERE, 'tools/career/ability_same.mjs'), ...args], { encoding: 'utf8', maxBuffer: 1 << 26 });
      const last = String(r.stdout || '').trim().split('\n').pop();
      check(name, r.status === 0, last);
      if (r.status !== 0) console.log(String(r.stdout || '').split('\n').filter((l) => l.startsWith('FAIL')).slice(0, 5).join('\n'));
    }
  }

  console.log(`\ndrama_proof: ${pass} PASS · ${fail} FAIL`);
  process.exitCode = fail ? 1 : 0;
}
