#!/usr/bin/env node
// tools/career/mission_sim.mjs — 미션과 스페셜 미션의 달성률을 잰 기록에서 센다 (CAREER_SPEC 6.5). 담당 tools.
//
//   node tools/career/mission_sim.mjs --ai <테이프 폴더>,… --human <사람 대신 폴더>,… [--try <그 동작을 노린 폴더>,…] [--save] [--all]
//       테이프 = real_sim.mjs --out 의 .jsonl.  사람 대신 = humanplay.mjs --setup human_setup.mjs --json 의 <포지션>.<단계>.<plain|weak>….json
//       노린 폴더 = 거기에 --try <동작> 을 준 <동작>.<포지션>.<단계>.<plain|weak>….json
//       --save 는 tools/career/mission_rates.json 에 쓴다. --long 은 긴 경기에서 범위보다 쉬워진 줄도 모두 보인다
//   node tools/career/mission_sim.mjs --gate      적어 둔 달성률이 지금의 표(missions.js · specials.js)의 모든 줄을 덮고 범위 안에 있는지
//
// 재는 법: 보통은 AI 가 뛴 진짜 경기(우리 팀도 '보통' AI)에서 센다. 표에 hand 가 있는 줄은 AI 가 누르지 않는 단추의 동작이라 사람 대신으로 센다:
// 경기 길이를 '길게'(1.5배, 동네 · 권역에서 반 90초)로 둔 사람의 달성률도 잰다: 반 길이는 기록에 적혀 있으므로 90초로 뛴 폴더를 같은 자리에 더 넣으면 된다
// (real_sim · humanplay 의 --set tiers.0.half=90,tiers.1.half=90). 적힌 이름은 long 이다.
// 능숙한 대신(plain)과 처음 하는 대신(weak)의 가운데. 그 동작을 노리고 뛴 기록이 있으면 그것을 쓴다(그 미션을 고른 사람은 노리고 뛴다).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const arg = (name, def) => { const i = process.argv.indexOf('--' + name); return i < 0 ? def : process.argv[i + 1]; };
const has = (name) => process.argv.includes('--' + name);
const ROOT = path.resolve(arg('root', path.join(HERE, '../..')));
const load = (p) => import(pathToFileURL(path.join(ROOT, p)).href);
const FILE = path.join(HERE, 'mission_rates.json');
const ROLES = ['FW', 'MF', 'DF', 'GK'];
const { CB } = await load('src/data/career/career_balance.js');
const { MATCH_MISSIONS, MISSION_RULE } = await load('src/data/career/missions.js');
const { SPECIALS } = await load('src/data/career/specials.js');
const MI = await load('src/career/missions.js');
const QU = await load('src/career/quest.js');
const L = CB.gates;
const TRY = { 'sh.curl': 'curl', 'sh.far': 'far', 'p.thr': 'thr', 'st.slide': 'slide', 'st.barge': 'barge', 'sh.one': 'one', 'p.one': 'one' };
const LV = ['', '쉬움', '보통', '도전'];
const LONG = 90;

/** 한 줄이 묻는 것의 글: 표가 바뀌면 달라진다 */
const askOf = (x) => JSON.stringify([x.need || null, x.most || null, x.win || 0, x.even || 0, x.gap || 0, null, x.sum || null, x.n || 1, x.len || 1, x.need && x.need.some(([k]) => k.includes('far')) ? MISSION_RULE.far : 0]);

/** 표의 모든 줄 × 포지션 → [{ key, id, role, special, level, hand, ask }] */
function rowsNow() {
  const out = [];
  for (const m of MATCH_MISSIONS) if (!m.old) for (const role of ROLES) if (m.at[role]) out.push({ key: `${m.id}.${role}`, id: m.id, role, level: m.at[role][0], hand: !!m.hand && role !== 'GK', kind: m.kind, ask: askOf({ ...m, n: m.at[role][1] || 1 }), act: m.need ? TRY[m.need[0][0]] : '' });
  for (const m of SPECIALS) if (m.tier[0] < 2) for (const role of ROLES) if (!m.by || m.by[role]) out.push({ key: `${m.id}.${role}`, id: m.id, role, special: true, len: m.len || 1, hand: !!(m.hand || (m.by && m.by[role].hand)) && role !== 'GK', when: m.when, ask: askOf({ ...m, ...(m.by ? m.by[role] : {}) }), act: TRY[(((m.by && m.by[role].need) || m.need || [['']])[0])[0]] || '' });
  return out;
}
const bandOf = (x) => (x.special ? L.special : L.mission[x.level - 1]);
/** 반 90초: 아래쪽은 그대로 지키고(더 어려워지지 않는다) 위쪽만 longEasy 만큼 봐준다. 여러 경기에 모으는 스페셜(sum)은 도중에 길이를 바꿀 수 있어 모을 수가 그대로다: 아래쪽만 본다 */
const inLong = (x, v) => v >= Math.max(20, bandOf(x)[0] - L.slack) && (JSON.parse(x.ask)[6] ? true : v <= bandOf(x)[1] + L.longEasy);
const inBand = (x, v) => v >= Math.max(20, bandOf(x)[0] - L.slack) && v <= bandOf(x)[1] + L.slack;
/** 반 90초에서 묻는 것: 표의 long · scale 이 바뀌면 달라진다 */
const growOf = (x) => { const m = (x.special ? SPECIALS : MATCH_MISSIONS).find((q) => q.id === x.id), y = x.special ? { ...m, ...(m.by ? m.by[x.role] : {}), by: null } : m; if (y.sum) return y.sum; const g = MI.goalOf(y, x.role, LONG); return [g.need, g.most, g.gap, g.win, g.even]; };
/** 사람 대신(능숙한 · 처음 하는 대신의 가운데)이 AI 보다 얼마나 더 해내나, 두 단계 평균 %p */
const apart = (r) => [0, 1].reduce((a, t) => a + (r.plain[t] + r.weak[t]) / 2 - r.rate[t], 0) / 2;

function gate(data) {
  const bad = [];
  let n = 0;
  for (const x of rowsNow()) {
    const got = data.rows[x.key];
    n += 1;
    if (!got || got.ask !== x.ask || (!x.special && got.level !== x.level)) { bad.push(`${x.key}: 표가 바뀌었다. 다시 재야 한다`); continue; }
    if (got.by === 'ai' && x.role !== 'GK') { n += 1; const d = apart(got); if (!(Math.abs(d) <= L.human)) bad.push(`${x.key}: 사람 대신이 AI 보다 ${d > 0 ? '+' : ''}${d.toFixed(0)}%p (한도 ${L.human}). hand 로 재고 횟수를 맞춘다`); }
    for (const t of [0, 1]) { n += 1; if (!inBand(x, got.rate[t])) bad.push(`${x.key} T${t}: ${got.rate[t]}% (${x.special ? '스페셜' : LV[x.level]} ${bandOf(x).join('–')})`); }
    const g90 = growOf(x);
    if (!got.long || JSON.stringify(got.grow) !== JSON.stringify(g90)) { bad.push(`${x.key}: 긴 경기의 횟수가 바뀌었다. 90초로 다시 재야 한다`); continue; }
    for (const t of [0, 1]) { n += 1; if (!inLong(x, got.long[t])) bad.push(`${x.key} T${t} 반 90초: ${got.long[t]}% (${x.special ? '스페셜' : LV[x.level]} ${bandOf(x).join('–')})`); }
  }
  for (const b of bad) console.log('FAIL ' + b);
  console.log(`mission_sim: ${n - bad.length} of ${n} checks, ${bad.length} failed`);
  return bad.length;
}

if (has('gate')) process.exit(gate(JSON.parse(fs.readFileSync(FILE, 'utf8'))) ? 1 : 0);

const dirs = (k) => String(arg(k, '')).split(',').filter(Boolean);
const ai = {};                                       // 포지션+단계 → 경기들 { mis, k 커리어, n 시즌, r 라운드 }
for (const d of dirs('ai')) for (const f of fs.readdirSync(d).filter((x) => x.endsWith('.jsonl'))) for (const l of fs.readFileSync(path.join(d, f), 'utf8').split('\n')) {
  if (!l) continue;
  const x = JSON.parse(l);
  if (x.t === 'm' && x.sum.mis) (ai[x.role + x.tier + (x.half > 75 ? 'L' : '')] ||= []).push({ mis: x.sum.mis, car: `${x.role}.${x.k}`, at: x.n * 100 + x.r, half: x.half });
}
const hu = {};                                       // 포지션+단계+모형 (노린 것은 동작: 이 앞에)
const readHuman = (d, act) => {
  for (const f of fs.readdirSync(d).filter((x) => x.endsWith('.json'))) {
    const p = f.split('.');
    const [y, role, tier, model] = act ? p : ['', ...p];
    const extra = JSON.parse(fs.readFileSync(path.join(d, f), 'utf8')).sections.MATCH.extra;
    extra.forEach((e, i) => { if (e.counts) (hu[`${y ? y + ':' : ''}${role}${tier}${model}${e.half > 75 ? 'L' : ''}`] ||= []).push({ mis: e.counts, car: f, at: i, half: e.half || 60 }); });
  }
};
for (const d of dirs('human')) readHuman(d, false);
for (const d of dirs('try')) readHuman(d, true);

const pct = (a, n) => (n ? Math.round((1000 * a) / n) / 10 : null);
const mean = (a) => { const b = a.filter((v) => v !== null); return b.length ? Math.round((10 * b.reduce((x, y) => x + y, 0)) / b.length) / 10 : null; };

/** 경기들에서 이 줄의 달성률. 이어지는 스페셜은 잇단 라운드 len 개를 한 묶음으로 본다 */
function rate(x, list) {
  // 뒤에 생긴 칸(예: st.out)이 없는 옛 기록은 세지 않는다: 0 으로 읽으면 틀린다
  list = (list || []).filter((m) => JSON.parse(x.ask).slice(0, 2).concat(JSON.parse(x.ask)[6] ? [[[JSON.parse(x.ask)[6][0]]]] : []).flat(1).flatMap((q) => (Array.isArray(q) ? q[0] : typeof q === 'string' ? q : [])).every((k) => k.split('+').every((v) => m.mis[v] !== undefined)));
  if (!list.length) return null;
  const view = (m, sum = 0) => ({ role: x.role, half: m.half, mis: m.mis, period: 2, over: true, sum });
  if (!x.special) return pct(list.filter((m) => MI.judgeMission(x.id, view(m)).done).length, list.length);
  const done = (m, sum) => QU.specialStatus({ id: x.id, sum }, view(m));
  if (x.len === 1) return pct(list.filter((m) => done(m, 0).state === 'done').length, list.length);
  const by = {};
  for (const m of list) (by[m.car] ||= []).push(m);
  let hit = 0, all = 0;
  for (const l of Object.values(by)) {
    l.sort((a, b) => a.at - b.at);
    for (let i = 0; i + x.len <= l.length; i++) {
      all += 1;
      const win = l.slice(i, i + x.len);
      if (QU.specialOf(x.id).by && JSON.parse(x.ask)[6]) { let s = 0; for (const m of win) s = done(m, s).have; if (s >= JSON.parse(x.ask)[6][1]) hit += 1; } else if (win.every((m) => done(m, 0).state === 'done')) hit += 1;
    }
  }
  return pct(hit, all);
}

const out = { rows: {} };
let bad = 0, miss = 0, far = 0, gone = 0;
for (const x of rowsNow()) {
  const cell = (pre, t, model, len = '') => rate(x, hu[`${pre}${x.role}${t}${model}${len}`]);
  const a = [0, 1].map((t) => rate(x, ai[x.role + t]));
  const h = [0, 1].map((t) => ['plain', 'weak'].map((m) => cell('', t, m)));
  const y = x.act ? [0, 1].map((t) => ['plain', 'weak'].map((m) => cell(`${x.act}:`, t, m))) : null;
  const src = !x.hand ? 'ai' : y && y.flat().some((v) => v !== null) ? 'try' : 'human';
  const v = src === 'ai' ? a : (src === 'try' ? y : h).map(mean);
  out.rows[x.key] = { ...(x.special ? { special: true } : { level: x.level }), by: src, rate: v, ai: a, plain: h.map((q) => q[0]), weak: h.map((q) => q[1]), ...(y ? { try: y } : {}), ask: x.ask };
  // 긴 경기: 같은 곳에서 잰다
  const v90 = [0, 1].map((t) => (src === 'ai' ? rate(x, ai[x.role + t + 'L']) : mean(['plain', 'weak'].map((m) => cell(src === 'try' ? `${x.act}:` : '', t, m, 'L')))));
  if (v90.every((q) => q !== null)) { Object.assign(out.rows[x.key], { long: v90, grow: growOf(x) }); if (has('long') ? !v90.every((q) => inBand(x, q)) : !v90.every((q) => inLong(x, q))) { far += 1; console.log(`OUT90 ${x.key.padEnd(8)} ${(x.special ? '스페셜' : LV[x.level]).padEnd(4)} ${src.padEnd(5)} 60초 ${v.join(' / ')} → 90초 ${v90.join(' / ')} (${bandOf(x).join('–')}) ${JSON.stringify(growOf(x))}`); } } else gone += 1;
  const known = v.every((q) => q !== null);
  const okk = known && v.every((q) => inBand(x, q));
  if (!known) miss += 1; else if (!okk) bad += 1;
  if (!okk || has('all')) console.log(`${known ? (okk ? 'ok  ' : 'OUT ') : '?   '} ${x.key.padEnd(8)} ${(x.special ? `스페셜${x.len > 1 ? ' ' + x.len + '경기' : ''}` : LV[x.level]).padEnd(6)} ${src.padEnd(5)} ${v.join(' / ').padEnd(12)} (${bandOf(x).join('–')})  AI ${a.join('/')}  사람 대신 ${h.map((q) => q.join('·')).join(' / ')}${y ? `  노림 ${y.map((q) => q.join('·')).join(' / ')}` : ''}`);
}
const n = Object.values(ai).map((l) => l.length);
console.log(`줄 ${Object.keys(out.rows).length}, 범위 밖 ${bad}, 못 잰 것 ${miss} · 반 90초: 범위 밖 ${far}, 못 잰 것 ${gone} · AI 경기 ${n.join(' ')} · 사람 대신 ${Object.entries(hu).map(([k, l]) => `${k} ${l.length}`).join(', ')}`);
if (has('save')) {
  fs.writeFileSync(FILE, JSON.stringify({ note: 'mission_sim.mjs --save 가 쓴다. rate = [동네, 권역] 달성률 %. by = ai 진짜 경기의 AI | human 사람 대신의 가운데 | try 그 동작을 노린 사람 대신', date: new Date().toISOString().slice(0, 10), matches: { ai: n, human: Object.fromEntries(Object.entries(hu).map(([k, l]) => [k, l.length])) }, ...out }, null, 1).replace(/\n {4,}/g, ' ').replace(/\n {3}\}/g, ' }') + '\n');
  console.log('저장: ' + FILE);
}
