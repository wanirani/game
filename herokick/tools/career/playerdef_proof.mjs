// tools/career/playerdef_proof.mjs — src/data/playerdef.js 와 S-1 · S-14 의 증명 (docs/CAREER_SPEC.md 15.1 · 15.6 의 G1 G2 G3). 담당 tools.
//   node tools/career/playerdef_proof.mjs                       모두
//   node tools/career/playerdef_proof.mjs fields sim            고른 부분만: fields sim common validate generic goals hash grow
//   node tools/career/playerdef_proof.mjs hash --n 4            영웅 경기의 해시를 찍는다 (S-1 을 넣기 전과 뒤의 값을 견준다)
//   grow 는 내 선수의 마디가 그림에 하는 일 (GROW_SPEC 2.4): 브라우저 없이 몇 번 · 얼마나 크게 그리는가만 센다
//   … --root <폴더>                                             다른 나무(사본)의 src 와 tools/schema.mjs 로 잰다
//   … -v                                                        통과한 줄도 모두 찍는다
// generic 은 S-1, goals 는 S-14 가 들어온 뒤에만 잰다. 없으면 SKIP 이고 실패가 아니다.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(name); return i < 0 ? def : args[i + 1]; };
const ROOT = path.resolve(opt('--root', path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..')));
const load = (f) => import(pathToFileURL(path.join(ROOT, f)).href);
const VERBOSE = args.includes('-v');
const N = Math.max(1, Number(opt('--n', 4)) || 4);
const PARTS = ['fields', 'sim', 'common', 'validate', 'generic', 'goals', 'hash', 'grow'];
const chosen = args.filter((a) => PARTS.includes(a));
const want = (p) => !chosen.length || chosen.includes(p);

const DATA = await load('src/data/index.js');
await DATA.loadData();
const PD = await load('src/data/playerdef.js');
const E = await load('src/data/enums.js');
const { hashSeed } = await load('src/core/rng.js');
const sim = await load('src/sim/index.js');
const { checkMatch, checkEvent, diffMatch } = await load('tools/schema.mjs');

const S1 = typeof DATA.whoOf === 'function';
const roster = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/roster.json'), 'utf8').replace(/^\uFEFF/, ''));
const HEROES = roster.heroes.map((h) => h.id);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const clone = (v) => JSON.parse(JSON.stringify(v));

let pass = 0; let fail = 0; let skip = 0; let part = '';
const t0 = Date.now();
function ok(name, good, detail = '') {
  if (good) { pass += 1; if (VERBOSE) console.log(`PASS  ${part}  ${name}`); } else { fail += 1; console.log(`FAIL  ${part}  ${name}${detail === '' ? '' : '  ' + detail}`); }
  return good;
}
function throws(name, fn, re) {
  let msg = null;
  try { fn(); } catch (e) { msg = String(e && e.message); }
  ok(name, msg !== null && re.test(msg), msg === null ? '던지지 않음' : msg);
}
async function run(name, fn) {
  if (!want(name)) return;
  part = name;
  const [p0, f0, t1] = [pass, fail, Date.now()];
  const note = await fn();
  console.log(`${name.padEnd(9)} PASS ${pass - p0} FAIL ${fail - f0}  ${((Date.now() - t1) / 1000).toFixed(1)} s${note ? '  ' + note : ''}`);
}
const skipPart = (why) => { skip += 1; return `SKIP: ${why}`; };

// ── fields: 정의의 값 = getHero 의 값 (영웅 40명, 칸 하나하나) ─────────────────────

await run('fields', () => {
  let n = 0;
  const eq = (id, k, a, b) => { n += 1; ok(`${id}.${k}`, Object.is(a, b), `${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`); };
  ok('영웅 40명', HEROES.length === 40, HEROES.length);
  for (const id of HEROES) {
    const h = DATA.getHero(id);
    const d = PD.heroToDef(id);
    for (const k of ['id', 'name', 'nameEn', 'role', 'height', 'build', 'atkStyle']) eq(id, k, d[k], h[k]);
    eq(id, 'heroId', d.heroId, h.id);
    eq(id, 'stats 객체', d.stats, h.stats);
    eq(id, 'specials 객체', d.specials, h.specials);
    for (const k of PD.STAT_KEYS) eq(id, `stats.${k}`, d.stats[k], h.stats[k]);
    const five = DATA.heroSpecials(id);
    const mine = PD.defSpecials(d);
    for (const k of E.KINDS) { eq(id, `specials.${k}`, d.specials[k], h.specials[k]); eq(id, `필살기 객체 ${k}`, mine[k], five[k]); }
    ok(`${id} 두 번 불러도 같은 객체`, PD.heroToDef(id) === d);
    ok(`${id} JSON 왕복`, same(clone(d), d) && PD.validateDef(clone(d)).ok, PD.validateDef(clone(d)).errors.join(' / '));
  }
  // 화면과 소리는 이 칸이 있느냐로 '영웅이 아닌 선수' 를 가른다 (HOOKUP S-1). look 은 로스터에도 있는 칸(생김새를 적은 글)이라 쓸 수 없다
  for (const k of ['ext', 'no', 'cry', 'kind', 'def']) ok(`로스터의 영웅에는 ${k} 칸이 없다`, roster.heroes.every((h) => !(k in h)));
  for (const sp of roster.specials) eq(sp.id, 'resolveSpecial', PD.resolveSpecial(sp.id), DATA.getSpecial(sp.id));
  return `영웅 ${HEROES.length}명, 견준 값 ${n}개`;
});

// ── sim: 경기 안의 선수가 읽는 값 ──────────────────────────────────────────────────

await run('sim', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/sim/players.js'), 'utf8');
  const reads = new Set();
  for (const name of ['makePlayer', 'derived']) {
    const at = src.indexOf(`function ${name}(`);
    const body = src.slice(at, src.indexOf('\n}\n', at));
    for (const m of body.matchAll(/\bhero\.(\w+)/g)) reads.add(m[1]);
    for (const m of body.matchAll(/\bs\.(\w+)/g)) if (name === 'derived') reads.add(`stats.${m[1]}`);
  }
  const known = new Set(['stats', 'height', 'build', 'atkStyle', 'specials', 'ext', 'abil', 'abilHand', 'spPow', 'kiMul', 'body', ...PD.STAT_KEYS.map((k) => `stats.${k}`)]);
  ok('sim 이 영웅에게서 읽는 칸은 모두 아래에서 견준다', [...reads].every((k) => known.has(k)), [...reads].filter((k) => !known.has(k)).join(', '));
  const seen = new Set();
  const teams = DATA.listTeams().map((t) => t.id);
  teams.forEach((home, i) => {
    const away = teams[(i + 1) % teams.length];
    const m = sim.createMatch({ home, away, seed: 11 + i, headless: true, humans: [] });
    for (const p of m.players) {
      const h = DATA.getHero(p.heroId);
      const d = PD.playerDefOf(m, p.id);
      seen.add(p.heroId);
      ok(`${p.heroId} playerDefOf`, d === PD.heroToDef(p.heroId) && d === PD.playerDefOf(m, p));
      for (const k of PD.STAT_KEYS) ok(`${p.heroId} stats.${k}`, p.stats[k] === h.stats[k] && d.stats[k] === p.stats[k]);
      for (const k of ['height', 'build', 'atkStyle']) ok(`${p.heroId} d.${k}`, p.d[k] === h[k] && d[k] === p.d[k]);
      for (const k of ['shot', 'dribble', 'defense', 'save']) ok(`${p.heroId} d.sp.${k}`, p.d.sp[k] === (h.specials[k] || null) && p.d.sp[k] === (d.specials[k] || null));
      // 발(F-34): sim 은 ext 가 있는 선수에게만 d.foot 을 만든다. 영웅에게는 둘 다 없어야 영웅 경기가 그대로다
      ok(`${p.heroId} 기술과 필살기의 힘을 읽지 않는다`, !('ab' in p.d) && !('abHand' in p.d) && !('spPow' in p.d) && !('kiMul' in p.d) && h.kiMul === undefined && h.abil === undefined && h.abilHand === undefined && h.spPow === undefined && !m.core.ab);
      ok(`${p.heroId} 몸(def.body)을 읽지 않는다`, !('own' in p.d) && h.body === undefined && !m.core.own);
      ok(`${p.heroId} 발을 읽지 않는다`, !('foot' in p.d) && h.ext === undefined && d.ext == null);
      const r = p.team ? m.cfg.away : m.cfg.home;
      ok(`${p.heroId} d.sp.ultimate`, p.d.sp.ultimate === (r.captain === p.heroId ? r.ultimate : null));
      ok(`${p.heroId} 주장`, p.isCaptain === (r.captain === p.heroId));
    }
  });
  ok('40명이 모두 경기에 섰다', seen.size === 40, seen.size);
  return `읽는 칸 ${reads.size}가지, 영웅 ${seen.size}명`;
});

// ── common: 공용 필살기 ───────────────────────────────────────────────────────────

await run('common', () => {
  const ids = PD.listCommonSpecials();
  ok('원형 22 × 속성 10 + 궁극기 10', ids.length === 230 && new Set(ids).size === 230, ids.length);
  const names = new Set();
  const model = {};
  for (const sp of roster.specials) (model[sp.kind] = model[sp.kind] || []).push(DATA.getSpecial(sp.id));
  const HEX = /^#[0-9a-f]{6}$/i;
  for (const id of ids) {
    const sp = PD.resolveSpecial(id);
    const m = model[sp.kind][0];
    ok(`${id} 칸 이름이 로스터와 같음`, same(Object.keys(sp).sort(), Object.keys(m).sort()), Object.keys(sp).join());
    ok(`${id} choreo 칸`, same(Object.keys(sp.choreo).sort(), Object.keys(m.choreo).sort()), `${Object.keys(sp.choreo)} ≠ ${Object.keys(m.choreo)}`);
    ok(`${id} 원형 · 속성 · 색`, E.ARCHETYPES[sp.kind === 'ultimate' ? 'shot' : sp.kind].includes(sp.archetype) && E.ELEMENTS.includes(sp.element) && HEX.test(sp.fx.color) && HEX.test(sp.fx.color2));
    ok(`${id} 연출 낱말`, E.IMPACTS.includes(sp.choreo.impact) && E.CAMERAS.includes(sp.choreo.camera) && (!sp.choreo.launch || E.LAUNCHES.includes(sp.choreo.launch)) && (!sp.choreo.guard || E.GUARDS.includes(sp.choreo.guard)));
    ok(`${id} 같은 id 는 같은 객체`, PD.resolveSpecial(id) === sp && Object.isFrozen(sp) && Object.isFrozen(sp.fx));
    names.add(`${sp.kind}|${sp.name}`);
  }
  ok('이름이 겹치지 않음', names.size === 230, names.size);
  const lo = Math.min(...ids.filter((x) => !x.startsWith('c_ult')).map((x) => PD.resolveSpecial(x).power));
  const heroLo = Math.min(...roster.specials.filter((s) => s.kind !== 'ultimate').map((s) => s.power));
  ok('공용 필살기는 영웅의 가장 약한 필살기보다 세지 않게 시작', lo <= heroLo, `${lo} > ${heroLo}`);
  ok('숙련 1 – 5 의 위력이 오른다', E.KINDS.filter((k) => k !== 'ultimate').every((k) => [2, 3, 4, 5].every((n) => PD.commonPower(k, n) > PD.commonPower(k, n - 1)) && PD.commonPower(k, 5) <= PD.POWER_MAX[k]));
  for (const id of ['c_shot_wall@fire', 'c_shot_blast@gold', 'c_ultimate_curve@fire', 'c_shot_blast', 'c_shot___proto__@fire', '', null]) throws(`모르는 id ${id}`, () => PD.resolveSpecial(id), /unknown|special/i);
  return `${ids.length}개`;
});

// ── validate: 받는 것과 거절하는 것 ─────────────────────────────────────────────────

/** 커리어의 진짜 경기 의도. 파일이 없으면 null */
async function careerIntents(count) {
  if (!fs.existsSync(path.join(ROOT, 'src/career/match.js'))) return null;
  const S = await load('src/career/state.js');
  const T = await load('src/career/transfer.js');
  const M = await load('src/career/match.js');
  const L = await load('src/data/career/leagues.js');
  const presets = S.presetIds();
  const clubs = L.clubsOf('kr_l6');
  const out = [];
  for (let i = 0; i < count; i++) {
    const d = S.presetDraft(presets[i % presets.length]);
    d.name = '가온'; d.nameEn = 'GAON';
    const st = T.joinClub(S.createCareer(d, 'proof' + i), clubs[i % clubs.length]).state;
    out.push(M.kickoff(st).intent);
  }
  return out;
}

const GEN = (o = {}) => ({
  id: 'gen.1', kind: 'generic', heroId: null, name: '한결', nameEn: 'HANGYEOL', no: 10, role: 'FW',
  stats: { speed: 5.2, power: 4.8, shot: 5.5, pass: 4.4, defense: 3.1, tech: 4.9 }, ext: Object.fromEntries(PD.EXT_KEYS.map((k) => [k, 40])),
  height: 1.78, build: 1.02, atkStyle: 'boxer', look: { skin: 2, hair: 3, hairCol: 0, face: 1, beard: 0, boots: 4, acc: 0 },
  specials: { shot: null, dribble: null, defense: null, save: null, ultimate: null }, spPow: {}, cry: {}, voice: 1, ult: false, grade: null, ...o,
});
const styleOk = E.ATK_STYLES[0];
const five = (tag, o = {}) => ['GK', 'DF', 'MF', 'FW', 'FW'].map((role, i) => GEN({ id: `${tag}.${i}`, role, atkStyle: E.ATK_STYLES[i % E.ATK_STYLES.length], no: i + 1, name: `${tag}${i}`, ...o }));

await run('validate', async () => {
  const good = (name, d) => { const v = PD.validateDef(d); ok(name, v.ok && !v.errors.length, v.errors.join(' / ')); };
  const no = (name, o, where) => { const v = PD.validateDef(typeof o === 'function' ? o(GEN({ atkStyle: styleOk })) : GEN({ atkStyle: styleOk, ...o })); ok(`거절: ${name}`, !v.ok && v.errors.some((e) => e.startsWith(where)), v.errors.join(' / ') || '통과해 버림'); };
  good('일반 선수', GEN({ atkStyle: styleOk }));
  good('내 선수', GEN({ atkStyle: styleOk, id: 'me', kind: 'custom', cry: { shot: '가자!' }, specials: { shot: 'c_shot_blast@fire', dribble: null, defense: null, save: null, ultimate: null }, spPow: { shot: 70 } }));
  for (const id of HEROES) {
    good(`영웅 ${id}`, PD.heroToDef(id));
    let last = null;
    for (const g of PD.GRADES) {
      const d = PD.heroToDef(id, g, 93);
      good(`영웅 ${id} ${g}`, d);
      ok(`${id} ${g} 는 앞 등급보다 약하지 않다`, !last || PD.STAT_KEYS.every((k) => d.stats[k] >= last.stats[k]));
      ok(`${id} ${g} 상한 9.3`, PD.STAT_KEYS.every((k) => d.stats[k] <= 9.3));
      last = d;
    }
  }
  no('없는 칸', (d) => { delete d.stats; return d; }, 'stats');
  no('모르는 칸', { hp: 3 }, 'hp');
  no('종류', { kind: 'robot' }, 'kind');
  no('heroId 가 든 일반 선수', { heroId: HEROES[0] }, 'heroId');
  no('영웅 id 를 쓰는 일반 선수', { id: HEROES[0] }, 'id');
  no('빈 이름', { name: '  ' }, 'name');
  no('긴 이름', { name: '가'.repeat(21) }, 'name');
  no('번호 0', { no: 0 }, 'no');
  no('역할', { role: 'CM' }, 'role');
  no('능력치 NaN', { stats: { ...GEN().stats, shot: NaN } }, 'stats.shot');
  no('능력치 11', { stats: { ...GEN().stats, shot: 11 } }, 'stats.shot');
  no('능력치 글자', { stats: { ...GEN().stats, shot: '5' } }, 'stats.shot');
  no('ext 없음', { ext: null }, 'ext');
  no('키', { height: 2.4 }, 'height');
  no('몸집', { build: 2 }, 'build');
  no('싸움새', { atkStyle: 'ninja9' }, 'atkStyle');
  no('외형 칸 빠짐', { look: { skin: 1 } }, 'look.hair');
  no('외형 범위', { look: { ...GEN().look, skin: 9 } }, 'look.skin');
  no('없는 필살기', { specials: { ...GEN().specials, shot: 'nope' } }, 'specials.shot');
  no('다른 종류의 필살기', { specials: { ...GEN().specials, shot: 'c_dribble_dash@fire' } }, 'specials.shot');
  no('필드 선수의 세이브', { specials: { ...GEN().specials, save: 'c_save_wall@fire' } }, 'specials.save');
  no('위력', { spPow: { shot: 200 } }, 'spPow.shot');
  good('필살기 셋을 낀 내 선수', GEN({ atkStyle: styleOk, id: 'me', kind: 'custom', kiMul: 0.9 }));
  for (const kiMul of [0.4, 1.1, '0.9', NaN]) no(`기력이 차는 빠르기 ${kiMul}`, { id: 'me', kind: 'custom', kiMul }, 'kiMul');
  no('내 선수가 아닌데 기력이 천천히', { kiMul: 0.9 }, 'kiMul');
  no('긴 구호', { cry: { shot: '일곱글자구호다' } }, 'cry.shot');
  no('목소리', { voice: 7 }, 'voice');
  no('궁극기 없는 완장', { ult: true }, 'ult');
  no('등급이 있는 일반 선수', { grade: 'S' }, 'grade');
  // 도전 모드의 기술과 꾸밈 (SHOP_SPEC 8.4): 없어도 되고, 있으면 비어 있지 않아야 한다
  good('기술 셋', GEN({ atkStyle: styleOk, abil: [['ab_phantom', 3], ['ab_banana', 1], ['ab_cut', 2]] }));
  good('손에 익힌 둘', GEN({ atkStyle: styleOk, abilHand: [['ab_phantom', 1], ['ab_cannon', 1]] }));
  good('꾸밈', GEN({ atkStyle: styleOk, gear: { hd: 'hd_rear', tR: 'tt_bolt', tL: 'tt_bolt', bt: 'bt_gomu' } }));
  no('빈 기술', { abil: [] }, 'abil');
  no('기술이 배열이 아님', { abil: { ab_phantom: 1 } }, 'abil');
  no('없는 기술', { abil: [['ab_nope', 1]] }, 'abil[0]');
  no('기술의 이름표 __proto__', { abil: [['__proto__', 1]] }, 'abil[0]');
  no('기술 단계 0', { abil: [['ab_phantom', 0]] }, 'abil[0]');
  no('기술 단계 4', { abil: [['ab_phantom', 4]] }, 'abil[0]');
  no('기술 단계 1.5', { abil: [['ab_phantom', 1.5]] }, 'abil[0]');
  no('같은 갈래의 기술 둘', { abil: [['ab_phantom', 1], ['ab_step', 1]] }, 'abil[1]');
  no('손에 익힌 수비 기술', { abilHand: [['ab_cut', 1]] }, 'abilHand[0]');
  no('손에 익힌 것이 2단계', { abilHand: [['ab_phantom', 2]] }, 'abilHand[0]');
  no('빈 꾸밈', { gear: {} }, 'gear');
  no('없는 자리', { gear: { zz: 'hd_rear' } }, 'gear.zz');
  no('자리의 이름표 constructor', { gear: { constructor: 'hd_rear' } }, 'gear.constructor');
  no('없는 물건', { gear: { hd: 'hd_nope' } }, 'gear.hd');
  no('다른 자리의 물건', { gear: { hd: 'bt_gomu' } }, 'gear.hd');
  for (const [k, v] of [['body', {}], ['abil', [['ab_phantom', 1]]], ['abilHand', [['ab_phantom', 1]]], ['gear', { hd: 'hd_rear' }]]) {
    const r = PD.validateDef({ ...PD.heroToDef(HEROES[0]), [k]: v });
    ok(`거절: 영웅의 ${k}`, !r.ok && r.errors.some((e) => e.startsWith(k)), r.errors.join(' / ') || '통과해 버림');
  }
  for (const bad of [null, undefined, 3, 'x', []]) ok(`거절: ${JSON.stringify(bad)}`, !PD.validateDef(bad).ok);
  throws('모르는 등급', () => PD.heroToDef(HEROES[0], 'Z'), /grade/);

  ok('다섯 명', PD.validateLineup(five('a')).ok, PD.validateLineup(five('a')).errors.join(' / '));
  ok('영웅과 섞은 다섯', PD.validateLineup([...five('a').slice(0, 4), HEROES.find((h) => DATA.getHero(h).role === 'FW')]).ok);
  const L = (fn) => { const l = five('a'); return PD.validateLineup(fn(l) || l); };
  ok('거절: 넷', !L((l) => l.slice(1)).ok);
  ok('거절: 같은 선수 둘', !L((l) => { l[4] = clone(l[3]); }).ok);
  ok('거절: 골키퍼 칸의 필드 선수', !L((l) => { l[0].role = 'DF'; }).ok);
  ok('거절: 필드 칸의 골키퍼', !L((l) => { l[2].role = 'GK'; }).ok);
  const intents = await careerIntents(24);
  if (intents) for (const [i, it] of intents.entries()) for (const side of ['home', 'away']) {
    const v = PD.validateLineup(it.config[side].lineup);
    ok(`커리어가 만든 팀 ${i} ${side}`, v.ok, v.errors.slice(0, 4).join(' / '));
  }
  return intents ? `커리어가 만든 팀 ${intents.length * 2}개 포함` : '커리어 파일 없음';
});

// ── 경기 돌리기 ───────────────────────────────────────────────────────────────────

/** 정해진 난수로 단추를 누르는 사람 대신 */
function scripted(seed) {
  let s = seed >>> 0;
  const next = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  let cur = null; let left = 0;
  return () => {
    if (left-- <= 0) {
      left = 6 + Math.floor(next() * 24);
      cur = sim.neutralInput();
      const a = next() * Math.PI * 2;
      cur.mx = Math.cos(a); cur.mz = Math.sin(a);
      for (const k of ['a', 'b', 'c', 's']) if (k in cur) cur[k] = next() < 0.22;
      if ('sprint' in cur) cur.sprint = next() < 0.5;
    }
    return [cur];
  };
}

/** 끝까지 돌린다 → { m, trail, bad, goals }. check 면 600틱마다 상태 모양을 본다 */
function play(cfg, { check = false, input = null } = {}) {
  const m = sim.createMatch(cfg);
  const trail = [];
  const bad = [];
  const goals = [];
  const look = () => { if (check) for (const e of checkMatch(m)) if (bad.length < 5) bad.push(`tick ${m.tick}: ${e}`); };
  look();
  const cap = (2 * m.cfg.halfTicks + 9000) * 4;
  while (m.phase !== 'ended' && m.tick < cap) {
    sim.step(m, input ? input() : []);
    for (const ev of m.events) {
      if (ev.type === 'goal') goals.push({ ...ev, tick: m.simTick });
      if (check) for (const e of checkEvent(ev, m)) if (bad.length < 5) bad.push(`tick ${m.tick}: ${e}`);
    }
    if (m.tick % 600 === 0) { trail.push(sim.hashMatch(m)); look(); }
  }
  trail.push(sim.hashMatch(m));
  if (m.phase !== 'ended') bad.push('끝나지 않음');
  return { m, trail, bad, goals };
}
const side = (id, lineup, o = {}) => ({ id, name: `${id} 구단`, short: id, colors: { primary: '#1144aa', secondary: '#ffffff', accent: '#ffcc00' }, lineup, captain: null, ...o });

// ── generic: 정의가 든 설정 (G2 결정론 · G3 직렬화) ──────────────────────────────────

await run('generic', async () => {
  if (!S1) return skipPart('S-1 이 아직 들어오지 않았다 (data.whoOf 없음)');
  const sp = { shot: 'c_shot_blast@fire', dribble: 'c_dribble_dash@wind', defense: 'c_defense_wall@earth', save: null, ultimate: null };
  const armed = five('b').map((d, i) => (i === 0 ? { ...d, specials: { ...sp, shot: null, dribble: null, defense: null, save: 'c_save_punch@water' } }
    : { ...d, specials: i === 3 ? { ...sp, ultimate: PD.commonUltimateId('fire') } : sp, ult: i === 3 }));
  const cfgOf = (seed) => ({ home: side('AAA', five('a')), away: side('BBB', clone(armed), { captain: 'b.3' }), seed, halfSeconds: 60, headless: true, humans: [], mode: 'career', options: { golden: false, hazards: false } });
  // 필살기 셋을 낀 내 선수: 같은 몫을 받아도 기력이 0.9배로 찬다. 정해진 양(addKiRaw)과 나머지 아홉은 그대로다
  {
    const KI = await load('src/sim/players.js'), of = (kiMul) => { const c = cfgOf(9); Object.assign(c.home.lineup[3], { id: 'me', kind: 'custom', specials: { ...sp }, spPow: { shot: 62, dribble: 58, defense: 58 }, ...(kiMul ? { kiMul } : null) }); return sim.createMatch(c); };
    const [one, slow] = [of(0), of(0.9)], gain = (m, i, f) => { const q = m.players[i], was = q.ki; KI[f](m, q, 0.1, 'hit'); return q.ki - was; }, near = (x, y) => Math.abs(x - y) < 1e-9;
    ok('셋을 낀 내 선수의 기력은 0.9배로 찬다', gain(one, 3, 'addKi') > 0 && near(gain(slow, 3, 'addKi'), 0.9 * gain(one, 3, 'addKi')));
    ok('나머지 아홉은 그대로다', one.players.every((q, i) => i === 3 || near(gain(slow, i, 'addKi'), gain(one, i, 'addKi'))));
    ok('정해진 양은 그대로 받는다', near(gain(slow, 3, 'addKiRaw'), 0.1) && near(gain(one, 3, 'addKiRaw'), 0.1));
  }
  let specials = 0;
  for (const seed of [101, 202, 303]) {
    const cfg = cfgOf(seed);
    const before = JSON.stringify(cfg);
    const a = play(cfg, { check: true });
    const b = play(cfg);
    const c = play(clone(cfg));
    ok(`G2 시드 ${seed} 두 번이 같다`, same(a.trail, b.trail) && same(sim.summarize(a.m), sim.summarize(b.m)));
    ok(`G3 시드 ${seed} JSON 을 거쳐도 같다`, same(a.trail, c.trail) && same(sim.summarize(a.m), sim.summarize(c.m)), diffMatch(a.m, c.m, 3).map((d) => d.path).join());
    ok(`시드 ${seed} 상태 · 사건 모양`, !a.bad.length, a.bad.join(' | '));
    ok(`시드 ${seed} 부른 쪽의 설정을 건드리지 않는다`, JSON.stringify(cfg) === before && !Object.isFrozen(cfg.home.lineup[0]));
    ok(`시드 ${seed} heroId 는 모두 null, 정의는 그대로`, a.m.players.every((p) => p.heroId === null && same(PD.playerDefOf(a.m, p.id), (p.team ? cfg.away : cfg.home).lineup[p.id % 5]) && DATA.whoOf(a.m, p) === PD.playerDefOf(a.m, p)));
    ok(`시드 ${seed} 완장: 없는 팀 −1, 있는 팀은 그 선수`, a.m.teams[0].captain === -1 && a.m.teams[1].captain === 8 && a.m.players[8].isCaptain && a.m.players[8].d.sp.ultimate === PD.commonUltimateId('fire') && a.m.players[0].isCaptain === false, `${a.m.teams[0].captain} ${a.m.teams[1].captain}`);
    ok(`시드 ${seed} 짧은 이름`, a.m.teams[0].short === 'AAA');
    const mid = sim.createMatch(cfg);
    for (let i = 0; i < 1500; i++) sim.step(mid, []);
    const back = sim.deserialize(sim.serialize(mid));
    for (let i = 0; i < 1500; i++) { sim.step(mid, []); sim.step(back, []); }
    ok(`G3 시드 ${seed} 경기 중 저장 · 읽기`, sim.hashMatch(mid) === sim.hashMatch(back));
    const s = sim.summarize(a.m);
    ok(`시드 ${seed} 요약에 정의가 실린다`, s.players.every((p) => p.heroId === null && p.def && p.def.name) && same(clone(s), s));
    specials += a.m.teams.reduce((n, t) => n + (t.stats.specials || 0), 0);
  }
  ok('일반 선수가 공용 필살기를 쓴다', specials > 0, specials);
  // 능력치가 정말로 경기에 들어가는가: 정의의 값이 그대로 선수의 값
  const one = sim.createMatch(cfgOf(1));
  ok('능력치 · 키 · 몸집이 정의에서 온다', one.players.every((p) => { const d = PD.playerDefOf(one, p); return PD.STAT_KEYS.every((k) => p.stats[k] === d.stats[k]) && p.d.height === d.height && p.d.build === d.build && p.d.atkStyle === d.atkStyle; }));
  // 영웅만 든 정의 = 영웅 id 로 만든 경기
  const nat = DATA.resolveTeam('kor');
  const ids = nat.slots.map((s) => s.heroId);
  const byId = { home: side('KKK', ids, { captain: ids[1] }), away: 'jpn', seed: 77, halfSeconds: 30, headless: true, humans: [], options: { golden: false } };
  if (DATA.listTeams().every((t) => t.id !== 'jpn')) byId.away = DATA.listTeams().find((t) => t.id !== 'kor').id;
  const byDef = { ...byId, home: side('KKK', ids.map((id) => clone(PD.heroToDef(id))), { captain: null }) };
  const x = play({ ...byId, home: { ...byId.home, captain: null } });
  const y = play(byDef);
  ok('영웅 다섯을 정의로 실어도 id 로 실은 경기와 같다', same(x.trail, y.trail), `${x.trail.at(-1)} ≠ ${y.trail.at(-1)}`);
  // 거절
  const broken = (fn) => () => { const c = cfgOf(1); fn(c); sim.createMatch(c); };
  throws('거절: 깨진 정의', broken((c) => { c.home.lineup[2].stats.pass = 99; }), /stats\.pass/);
  throws('거절: 없는 필살기', broken((c) => { c.away.lineup[1].specials.shot = 'zzz'; }), /specials\.shot/);
  throws('거절: 같은 선수 둘', broken((c) => { c.home.lineup[4] = clone(c.home.lineup[3]); }), /같은/);
  throws('거절: 필드 선수 골키퍼', broken((c) => { c.home.lineup[0].role = 'FW'; }), /골키퍼|GK/);
  throws('거절: lineup 에 없는 주장', broken((c) => { c.home.captain = 'nobody'; }), /주장/);
  // 커리어의 진짜 의도
  const intents = await careerIntents(3);
  if (intents) {
    const M = await load('src/career/match.js');
    for (const [i, it] of intents.entries()) {
      const r = play({ ...it.config, halfSeconds: 30, headless: true, humans: [] }, { check: true });
      ok(`커리어의 경기 ${i}`, !r.bad.length, r.bad.join(' | '));
      const rated = M.rateAll(sim.summarize(r.m), 30);
      ok(`커리어의 경기 ${i} 평점`, rated.list.length === 10 && rated.list.every((p) => p.rate >= 3 && p.rate <= 10));
    }
  }
  return `필살기 ${specials}번`;
});

// ── goals: 요약의 골 기록과 필살기 성공 수 (S-14) ──────────────────────────────────

await run('goals', () => {
  const probe = sim.summarize(sim.createMatch({ home: 'kor', away: 'fra', seed: 1, headless: true, humans: [] }));
  if (!Array.isArray(probe.goals)) return skipPart('S-14 가 아직 들어오지 않았다 (summary.goals 없음)');
  const teams = DATA.listTeams().map((t) => t.id);
  const KINDS = ['normal', 'special', 'header', 'volley', 'onetouch'];
  const FEET = ['R', 'L', 'head', 'hand', null];
  const count = {}; const feet = {}; let total = 0; let wins = 0;
  for (let i = 0; i < N * 2; i++) {
    const r = play({ home: teams[i % 8], away: teams[(i + 3) % 8], seed: 500 + i, halfSeconds: 90, headless: true, humans: i % 2 ? [{ team: 0, device: 'script' }] : [] }, { input: i % 2 ? scripted(900 + i) : null });
    const s = sim.summarize(r.m);
    ok(`경기 ${i} 골 수 = 점수`, [0, 1].every((t) => s.goals.filter((g) => g.team === t).length === s.score[t]) && s.goals.length === r.goals.length, `${s.goals.length} · ${s.score}`);
    ok(`경기 ${i} 사건 기록과 하나하나 같다`, s.goals.every((g, k) => { const e = r.goals[k]; return g.team === e.team && g.own === !!e.own && g.by === (e.own ? -1 : e.scorer) && g.tick === e.tick && (g.kind === 'special') === !!e.special; }), JSON.stringify([s.goals[0], r.goals[0]]));
    ok(`경기 ${i} 값의 범위`, s.goals.every((g) => KINDS.includes(g.kind) && FEET.includes(g.foot) && [1, 2, 3].includes(g.half) && Number.isInteger(g.sec) && g.sec >= 0 && g.sec <= 91 + 60 && (g.assist === -1 || (g.assist !== g.by && (g.assist < 5 ? 0 : 1) === g.team))), JSON.stringify(s.goals));
    ok(`경기 ${i} 차례`, s.goals.every((g, k) => !k || g.tick > s.goals[k - 1].tick));
    ok(`경기 ${i} 선수의 골 수 = 골 기록`, s.players.every((p) => p.rec.goals === s.goals.filter((g) => g.by === p.id).length && p.rec.assists === s.goals.filter((g) => g.assist === p.id).length));
    ok(`경기 ${i} spWins 는 필살기 골보다 적지 않다`, s.players.every((p) => Number.isInteger(p.rec.spWins) && p.rec.spWins >= s.goals.filter((g) => g.by === p.id && g.kind === 'special').length));
    for (const g of s.goals) { count[g.kind] = (count[g.kind] || 0) + 1; feet[g.foot] = (feet[g.foot] || 0) + 1; total += 1; }
    wins += s.players.reduce((n, p) => n + p.rec.spWins, 0);
  }
  // 원터치 슛은 AI 가 거의 하지 않는다. 사람이 받기 직전에 슛 단추를 두드리게 해서 나온 원터치 슛의 공을 골문 안에 놓아 본다
  let one = null;
  for (let seed = 1; seed <= 12 && !one; seed++) {
    const m = sim.createMatch({ home: 'kor', away: 'fra', seed: 60 + seed, halfSeconds: 90, headless: true, humans: [{ team: 0, device: 'script' }] });
    while (m.phase !== 'ended' && !one) {
      const c = sim.neutralInput();
      const o = m.ball.owner;
      const mine = o >= 0 && o < 5;
      c.mx = 1; c.a = mine && m.tick % 20 < 3; c.b = !mine && m.tick % 8 < 3;
      sim.step(m, [c]);
      const k = m.events.find((e) => e.type === 'kick' && e.kind === 'shot' && e.by < 5);
      if (!k || !m.core.kickOne) continue;
      const had = m.core.goals.length;
      const B = DATA.BALANCE.field;
      Object.assign(m.ball, { x: m.teams[0].dir * (B.halfLength + 0.6), y: 0.6, z: 0, px: m.teams[0].dir * (B.halfLength + 0.4), py: 0.6, pz: 0 });
      for (let i = 0; i < 4 && m.core.goals.length === had; i++) sim.step(m, [sim.neutralInput()]);
      one = { g: m.core.goals[had] || null, k };
    }
  }
  ok('원터치 슛의 골은 onetouch, 찬 발이 적힌다', one && one.g && one.g.kind === 'onetouch' && one.g.by === one.k.by && one.g.foot === one.k.foot, JSON.stringify(one && [one.g, one.k.by, one.k.foot]));
  ok('골이 났다', total > 0);
  ok('필살기 성공이 세어진다', wins > (count.special || 0), `${wins} · ${count.special || 0}`);
  return `골 ${total}개 ${JSON.stringify(count)} 발 ${JSON.stringify(feet)} 필살기 성공 ${wins}번`;
});

// ── grow: 내 선수의 마디 (GROW_SPEC 2.4, 문 G13): 그림이 마디마다 커지고, 0 과 남의 선수는 그대로이고, 킥오프 뒤에 새로 만드는 것이 없다 ──

await run('grow', async () => {
  const nodeModule = await import('node:module');
  if (!nodeModule.registerHooks) return skipPart('node 의 registerHooks 가 없다');
  const map = JSON.parse(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').match(/<script type="importmap"[^>]*>([\s\S]*?)<\/script>/)[1]).imports;
  nodeModule.registerHooks({ resolve(s, c, next) { for (const [k, v] of Object.entries(map)) if (s === k || (k.endsWith('/') && s.startsWith(k))) return { url: pathToFileURL(path.join(ROOT, v + s.slice(k.length))).href, shortCircuit: true }; return next(s, c); } });
  const S = await load('src/gfx/fx/shotfx.js');
  if (!S.growFx) return skipPart('growFx 가 없다');
  const num = (a) => a.every((x) => typeof x !== 'number' || Number.isFinite(x));
  const stage = (g, kick = 'full') => {
    const c = { put: 0, net: 0, seg: 0, bad: 0, blue: 0 }, pool = () => ({ brush: { color() {} }, emit(...a) { c.put += 1; if (!num(a)) c.bad += 1; }, segment(...a) { c.seg += 1; if (!num(a.slice(0, 10))) c.bad += 1; c.blue += a[9] - a[7]; } });
    const look = Object.freeze({ w: 0.2, px: 5, len: 45, a: 0.9, c1: '#FFFFFF', c2: '#FFFFFF' }), cur = { key: kick, look, t0: 10 };
    return { c, look, cur, fx: { grow: g, growSlot: 3, ctx: { chars: { path: { cur } }, stage: { active: { goals: { onNet(e) { c.net += e.speed; } } } } }, glow: pool(), dust: pool(), streak: pool(), rings: { emit(...a) { c.put += 1; if (!num(a)) c.bad += 1; } },
      n: (x) => (x <= 0 ? 0 : Math.max(1, Math.round(x))), opts: () => ({ dx: 0, dy: 0, dz: 0, scale: 1, world: false }), earthHex: '#D9CCA6', dustHex: '#C8B48A', bladeHex: '#E2D9C4', _cam: { x: 0, y: 8, z: 20 }, alpha: 1, wtime: 0.3, scaleK: 1 } };
  };
  const m = { tick: 10, players: Array.from({ length: 10 }, (_, i) => ({ x: 1, z: 2, px: 1, pz: 2, vx: 0, vz: 8, yaw: 0.4, sprinting: true, ctrl: i === 3 ? 0 : -1, hasBall: false, state: 'move', d: { sprintSpeed: 8 } })) };
  const at = { x: 1, y: 0.5, z: 2, tick: 10 }, only = (i, n) => Array.from({ length: 13 }, (_, k) => (k === i ? n : 0));
  const scenes = { 2: { type: 'cutback', by: 3 }, 4: { type: 'shotCharged', by: 3, stage: 'perfect' }, 5: { type: 'jump', by: 3 }, 9: { type: 'swing', by: 3, kind: 'slide', dx: 1, dz: 0 }, 10: { type: 'hit', attacker: 3, victim: 7, source: 'barge' }, 11: { type: 'catch', gk: 3 }, 12: { type: 'trap', by: 3 } };
  for (const [i, ev] of Object.entries(scenes)) {
    const put = [0, 1, 3, 5].map((n) => { const q = stage(only(Number(i), n)); S.growFx(q.fx, { ...at, ...ev }, m); ok(`${ev.type}: 숫자가 모두 수`, !q.c.bad); return q.c.put; });
    ok(`${ev.type}: 마디 0 은 그대로, 커지면 줄지 않는다`, put[0] === 0 && put[1] > 0 && put[1] <= put[2] && put[2] <= put[3], put.join(' '));
    const q = stage(Array(13).fill(5)); S.growFx(q.fx, { ...at, ...ev, ...(ev.gk === undefined ? { by: 2, attacker: 1, victim: 2 } : { gk: 0 }) }, m); ok(`${ev.type}: 남의 선수에게는 없다`, q.c.put === 0);
  }
  const tail = (i, n, more = {}, key) => { const q = stage(only(i, n), key); S.growFx(q.fx, { ...at, type: 'kick', by: 3, foot: 'R', ...more }, m); return { ...q.cur.look, same: q.cur.look === q.look, q }; };
  ok('공 꼬리의 길이: 찬 발의 마디만, 다섯 단계에 60%', Math.abs(tail(0, 5).len - 72) < 1e-9 && tail(1, 5).same && Math.abs(tail(1, 5, { foot: 'L' }).len - 72) < 1e-9 && tail(5, 5, { foot: 'head' }).len > 71);
  ok('공 꼬리의 굵기: 슛 강도의 마디, 한 단계에 12%', Math.abs(tail(3, 1).w - 0.224) < 1e-9 && Math.abs(tail(3, 5).w - 0.32) < 1e-9 && tail(3, 5).len === 45);
  ok('패스의 줄은 슛 강도가 아니라 패스의 마디', tail(3, 5, {}, 'short').same && tail(6, 5, {}, 'short').w > 0.31);
  ok('마디가 없거나 다른 사람이 차면 꼬리의 모양이 같은 물건 그대로다', tail(0, 0).same && tail(0, 5, { by: 2 }).same);
  const net = (n) => { const { q } = tail(3, n); S.growFx(q.fx, { ...at, type: 'net', speed: 25 }, m); return q.c.net; };
  ok('그물의 흔들림: 내 슛에만, 마디마다', net(0) === 0 && net(1) === 3 && net(5) === 15);
  const run2 = (i, n) => { const q = stage(only(i, n)); S.sprintStreaks(q.fx, m); return q.c; };
  ok('질주의 바람 줄: 속도의 마디만큼 늘고, 지구력의 마디만큼 푸르다', [0, 1, 3, 5].map((n) => run2(7, n).seg).join() === '2,3,5,7' && run2(8, 0).blue === 0 && run2(8, 5).blue > run2(8, 2).blue && run2(8, 2).blue > 0);
  const looks = new Set(); for (let k = 0; k < 40; k++) looks.add(tail(0, 5).q.cur.look); ok('꼬리의 모양은 미리 만든 여덟을 돌려 쓴다', looks.size === 8, looks.size);
});

// ── hash: 영웅 경기의 해시. S-1 · S-14 앞뒤로 같아야 한다 (G1) ─────────────────────────

await run('hash', () => {
  const teams = DATA.listTeams().map((t) => t.id);
  const pitches = DATA.listPitches().map((p) => (typeof p === 'string' ? p : p.id));
  const world = []; const sums = [];
  let ticks = 0;
  for (let i = 0; i < N; i++) {
    const human = i % 2 === 1;
    const cfg = { home: teams[(i * 3) % 8], away: teams[(i * 3 + 1 + (i % 6)) % 8], pitch: pitches[i % pitches.length], seed: 9000 + i, halfSeconds: 60, headless: true, humans: human ? [{ team: 0, device: 'script' }] : [], options: { hazards: i % 4 !== 2 } };
    if (i % 4 === 3) {                                   // 넷 가운데 하나는 드림팀
      const pick = (role, n) => HEROES.filter((h) => DATA.getHero(h).role === role).slice(i % 3, (i % 3) + n);
      const lineup = [...pick('GK', 1), ...pick('DF', 1), ...pick('MF', 1), ...pick('FW', 2)];
      cfg.home = side('dream', lineup, { name: '드림 팀', captain: lineup[3] });
      delete cfg.home.short;
    }
    const r = play(cfg, { input: human ? scripted(40 + i) : null });
    const s = sim.summarize(r.m);
    delete s.goals;
    for (const p of s.players) delete p.rec.spWins;
    world.push(...r.trail);
    sums.push(JSON.stringify(s));
    ticks += r.m.tick;
    ok(`경기 ${i} 끝까지 돌았다`, !r.bad.length, r.bad.join());
  }
  const hex = (x) => (hashSeed(x) >>> 0).toString(16).padStart(8, '0');
  return `영웅 경기 묶음 해시 ${hex(world.join('|'))} · 요약 ${hex(sums.join('|'))} (${N}판, ${ticks}틱, 견준 자리 ${world.length}곳)`;
});

console.log(`PASS ${pass} FAIL ${fail}${skip ? ` SKIP ${skip}` : ''}  (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
process.exit(fail ? 1 : 0);
