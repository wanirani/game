#!/usr/bin/env node
// tools/career/mission_sim.mjs — 미션과 스페셜 미션의 달성률을 잰 기록에서 센다 (CAREER_SPEC 6.5). 담당 tools.
//
//   node tools/career/mission_sim.mjs --ai <테이프 폴더>,… --human <사람 대신 폴더>,… [--try <그 동작을 노린 폴더>,…] [--save] [--all]
//       테이프 = real_sim.mjs --out 의 .jsonl.  사람 대신 = humanplay.mjs --setup human_setup.mjs --json 의 <포지션>.<단계>.<plain|weak>….json
//       노린 폴더 = 거기에 --try <동작> 을 준 <동작>.<포지션>.<단계>.<plain|weak>….json
//       --save 는 tools/career/mission_rates.json 에 쓴다. --long 은 긴 경기에서 범위보다 쉬워진 줄도 모두 보인다
//   … --pro 를 더하면 떡케이크 · 핫케이크 리그(단계 2 · 3)를 잰다: 스페셜은 P 로 시작하는 여덟이고, --save 는 같은 파일의 pro 칸에만 쓴다.
//       핫케이크 리그는 늘 반 90초라 그 기록이 곧 그 단계의 기록이다. missions.js 의 MISSION_SKIP 에 적힌 줄은 그 단계에 나오지 않으므로 보지 않는다 (권역 리그도 같다)
//   node tools/career/mission_sim.mjs --gate      적어 둔 달성률이 지금의 표(missions.js · specials.js)의 모든 줄을 덮고 범위 안에 있는지 (네 단계 모두)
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
const MISSION_LEFT = 8;              // 뺀 뒤에도 수준마다 남는 줄: 지난 셋 + 버린 셋 + 지금 하나 다음에도 하나 (career_proof 의 셈)
const LV = ['', '쉬움', '보통', '도전'];
const LONG = 90;
const PRO = has('pro'), TS = PRO ? [2, 3] : [0, 1], AT = (t) => t + (t === 3 ? 'L' : '');          // 핫케이크 리그의 경기는 늘 반 90초
const KO_T = ['동네', '권역', '떡케이크', '핫케이크'];

/** 한 줄이 묻는 것의 글: 표가 바뀌면 달라진다 */
const askOf = (x) => JSON.stringify([x.need || null, x.most || null, x.win || 0, x.even || 0, x.gap || 0, null, x.sum || null, x.n || 1, x.len || 1, x.need && x.need.some(([k]) => k.includes('far')) ? MISSION_RULE.far : 0]);

/** 이 포지션을 사람 대신으로 재는가: hand 는 true 이거나 포지션들의 목록이다 */
const handOf = (m, role) => role !== 'GK' && (Array.isArray(m.hand) ? m.hand.includes(role) : !!m.hand);

/** 표의 모든 줄 × 포지션 → [{ key, id, role, special, level, hand, ask }] */
function rowsNow(pro = false) {
  const out = [];
  for (const m of MATCH_MISSIONS) if (!m.old) for (const role of ROLES) if (m.at[role]) out.push({ key: `${m.id}.${role}`, id: m.id, role, level: m.at[role][0], hand: handOf(m, role), kind: m.kind, ask: askOf({ ...m, n: m.at[role][1] || 1 }), act: m.need ? TRY[m.need[0][0]] : '' });
  for (const m of SPECIALS) if (pro ? m.tier[1] >= 2 : m.tier[0] < 2) for (const role of ROLES) if (!m.by || m.by[role]) out.push({ key: `${m.id}.${role}`, id: m.id, role, special: true, wide: m.tier[0] < 2, len: m.len || 1, hand: !!(m.hand || (m.by && m.by[role].hand)) && role !== 'GK', when: m.when, ask: askOf({ ...m, ...(m.by ? m.by[role] : {}) }), act: TRY[(((m.by && m.by[role].need) || m.need || [['']])[0])[0]] || '' });
  return out;
}
const bandOf = (x) => (x.special ? L.special : L.mission[x.level - 1]);
/** 반 90초: 아래쪽은 그대로 지키고(더 어려워지지 않는다) 위쪽만 longEasy 만큼 봐준다. 여러 경기에 모으는 스페셜(sum)은 도중에 길이를 바꿀 수 있어 모을 수가 그대로다: 아래쪽만 본다 */
const inLong = (x, v) => v >= Math.max(20, bandOf(x)[0] - L.slack) && (JSON.parse(x.ask)[6] ? true : v <= bandOf(x)[1] + L.longEasy);
const inBand = (x, v) => v >= Math.max(20, bandOf(x)[0] - L.slack) && v <= bandOf(x)[1] + L.slack;
/** 네 리그에 모두 나오는 스페셜(S21, wide)은 표가 하나라 핫케이크 리그에서는 긴 경기의 문으로 본다. 위 리그의 문. 핫케이크 리그(i = 1)는 늘 반 90초라 '도전' 이 저절로 쉬워진다: 위 끝만 50% 까지 본다 (동네와 권역의 90초에는 60% 까지 준다) */
const inPro = (x, v, i) => inBand(x, v) || (i === 1 && x.wide && inLong(x, v)) || (i === 1 && !x.special && x.level === 3 && v >= 20 && v <= 50 + L.slack);
/** 반 90초에서 묻는 것: 표의 long · scale 이 바뀌면 달라진다 */
const growOf = (x) => { const m = (x.special ? SPECIALS : MATCH_MISSIONS).find((q) => q.id === x.id), y = x.special ? { ...m, ...(m.by ? m.by[x.role] : {}), by: null } : m; if (y.sum) return y.sum; const g = MI.goalOf(y, x.role, LONG); return [g.need, g.most, g.gap, g.win, g.even]; };
/** 사람 대신(능숙한 · 처음 하는 대신의 가운데)이 AI 보다 얼마나 더 해내나, 두 단계 평균 %p */
const apart = (r, ts = [0, 1]) => ts.reduce((a, t) => a + (r.plain[t] + r.weak[t]) / 2 - r.rate[t], 0) / ts.length;
/** 위의 두 단계에서 이 줄이 나오는 자리 (0 = 떡케이크, 1 = 핫케이크) */
const proAt = (x) => [0, 1].filter((i) => !(x.special ? QU.skippedSpecial : MI.skipped)(x.id, x.role, i + 2));
/** 동네와 권역에서 이 줄이 나오는 자리 (시험판 8 부터 권역에서도 빼는 줄이 있다) */
const lowAt = (x) => [0, 1].filter((t) => !(x.special ? QU.skippedSpecial : MI.skipped)(x.id, x.role, t));

function gate(data) {
  const bad = [];
  let n = 0;
  for (const x of rowsNow()) {
    const got = data.rows[x.key];
    n += 1;
    if (!got || got.ask !== x.ask || (!x.special && got.level !== x.level)) { bad.push(`${x.key}: 표가 바뀌었다. 다시 재야 한다`); continue; }
    if (got.by === 'ai' && x.role !== 'GK') { n += 1; const d = apart(got, lowAt(x)); if (!(Math.abs(d) <= L.human)) bad.push(`${x.key}: 사람 대신이 AI 보다 ${d > 0 ? '+' : ''}${d.toFixed(0)}%p (한도 ${L.human}). hand 로 재고 횟수를 맞춘다`); }
    for (const t of lowAt(x)) { n += 1; if (!inBand(x, got.rate[t])) bad.push(`${x.key} T${t}: ${got.rate[t]}% (${x.special ? '스페셜' : LV[x.level]} ${bandOf(x).join('–')})`); }
    const g90 = growOf(x);
    if (!got.long || JSON.stringify(got.grow) !== JSON.stringify(g90)) { bad.push(`${x.key}: 긴 경기의 횟수가 바뀌었다. 90초로 다시 재야 한다`); continue; }
    for (const t of lowAt(x)) { n += 1; if (!inLong(x, got.long[t])) bad.push(`${x.key} T${t} 반 90초: ${got.long[t]}% (${x.special ? '스페셜' : LV[x.level]} ${bandOf(x).join('–')})`); }
  }
  // 떡케이크 · 핫케이크 리그
  const pro = (data.pro || {}).rows || {};
  for (const x of rowsNow(true)) {
    const got = pro[x.key], ts = proAt(x);
    if (!ts.length) continue;
    n += 1;
    if (!got || got.ask !== x.ask || JSON.stringify(got.grow) !== JSON.stringify(growOf(x)) || (!x.special && got.level !== x.level)) { bad.push(`${x.key} (위 리그): 표가 바뀌었다. --pro 로 다시 재야 한다`); continue; }
    if (got.by === 'ai' && x.role !== 'GK') { n += 1; const d = apart(got, ts); if (!(Math.abs(d) <= L.human)) bad.push(`${x.key} (위 리그): 사람 대신이 AI 보다 ${d > 0 ? '+' : ''}${d.toFixed(0)}%p (한도 ${L.human})`); }
    for (const i of ts) { n += 1; if (!inPro(x, got.rate[i], i)) bad.push(`${x.key} T${i + 2}: ${got.rate[i]}% (${x.special ? '스페셜' : LV[x.level]} ${bandOf(x).join('–')})`); }
  }
  // 뺀 뒤에도 고를 것이 넉넉한가: 창(네 라운드)을 비우고도 수준마다 둘은 남는다
  for (const role of ROLES) for (const t of [1, 2, 3]) for (const lv of [1, 2, 3]) { n += 1; const left = MATCH_MISSIONS.filter((m) => !m.old && m.at[role] && m.at[role][0] === lv && !MI.skipped(m.id, role, t)).length; if (left < MISSION_LEFT) bad.push(`${role} T${t} ${LV[lv]}: 남은 줄이 ${left}개`); }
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

if (PRO) { proTable(); process.exit(0); }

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
  if (v90.every((q) => q !== null)) { Object.assign(out.rows[x.key], { long: v90, grow: growOf(x) }); if (!lowAt(x).every((t) => (has('long') ? inBand : inLong)(x, v90[t]))) { far += 1; console.log(`OUT90 ${x.key.padEnd(8)} ${(x.special ? '스페셜' : LV[x.level]).padEnd(4)} ${src.padEnd(5)} 60초 ${v.join(' / ')} → 90초 ${v90.join(' / ')} (${bandOf(x).join('–')}) ${JSON.stringify(growOf(x))}`); } } else gone += 1;
  const known = v.every((q) => q !== null);
  const human = src === 'ai' && x.role !== 'GK' && h.flat().every((q) => q !== null) ? apart(out.rows[x.key], lowAt(x)) : 0;
  const okk = known && lowAt(x).every((t) => inBand(x, v[t])) && Math.abs(human) <= L.human;
  if (!known) miss += 1; else if (!okk) bad += 1;
  if (!okk || has('all')) console.log(`${known ? (okk ? 'ok  ' : 'OUT ') : '?   '} ${x.key.padEnd(8)} ${(x.special ? `스페셜${x.len > 1 ? ' ' + x.len + '경기' : ''}` : LV[x.level]).padEnd(6)} ${src.padEnd(5)} ${v.join(' / ').padEnd(12)} (${bandOf(x).join('–')})  AI ${a.join('/')}  사람 대신 ${h.map((q) => q.join('·')).join(' / ')}${y ? `  노림 ${y.map((q) => q.join('·')).join(' / ')}` : ''}`);
}
const n = Object.values(ai).map((l) => l.length);
console.log(`줄 ${Object.keys(out.rows).length}, 범위 밖 ${bad}, 못 잰 것 ${miss} · 반 90초: 범위 밖 ${far}, 못 잰 것 ${gone} · AI 경기 ${n.join(' ')} · 사람 대신 ${Object.entries(hu).map(([k, l]) => `${k} ${l.length}`).join(', ')}`);
if (has('save')) {
  fs.writeFileSync(FILE, JSON.stringify({ note: 'mission_sim.mjs --save 가 쓴다. rate = [동네, 권역] 달성률 %. by = ai 진짜 경기의 AI | human 사람 대신의 가운데 | try 그 동작을 노린 사람 대신', date: new Date().toISOString().slice(0, 10), matches: { ai: n, human: Object.fromEntries(Object.entries(hu).map(([k, l]) => [k, l.length])) }, ...out }, null, 1).replace(/\n {4,}/g, ' ').replace(/\n {3}\}/g, ' }') + '\n');
  console.log('저장: ' + FILE);
}

/** --pro: 위의 두 리그. 한 줄에 두 단계를 나란히 적는다 */
function proTable() {
  const rows = {};
  let bad = 0, miss = 0;
  for (const x of rowsNow(true)) {
    const cell = (pre, t, model) => rate(x, hu[`${pre}${x.role}${t}${model}${t === 3 ? 'L' : ''}`]);
    const a = TS.map((t) => rate(x, ai[x.role + AT(t)]));
    const h = TS.map((t) => ['plain', 'weak'].map((m) => cell('', t, m)));
    const y = x.act ? TS.map((t) => ['plain', 'weak'].map((m) => cell(`${x.act}:`, t, m))) : null;
    const src = !x.hand ? 'ai' : y && y.flat().some((v) => v !== null) ? 'try' : 'human';
    const v = src === 'ai' ? a : (src === 'try' ? y : h).map(mean), ts = proAt(x);
    rows[x.key] = { ...(x.special ? { special: true } : { level: x.level }), by: src, rate: v, ai: a, plain: h.map((q) => q[0]), weak: h.map((q) => q[1]), ...(y ? { try: y } : {}), ask: x.ask, grow: growOf(x) };
    const off = [0, 1].filter((i) => v[i] !== null && !inPro(x, v[i], i)), human = src === 'ai' && x.role !== 'GK' && h.flat().every((q) => q !== null) ? apart(rows[x.key], ts) : 0;
    const wrong = off.some((i) => ts.includes(i)) || Math.abs(human) > L.human, blank = ts.some((i) => v[i] === null);
    if (blank) miss += 1; else if (wrong) bad += 1;
    if (wrong || blank || has('all')) console.log(`${blank ? '?   ' : wrong ? 'OUT ' : 'ok  '} ${x.key.padEnd(8)} ${(x.special ? '스페셜' : LV[x.level]).padEnd(4)} ${src.padEnd(5)} ${v.join(' / ').padEnd(12)} (${bandOf(x).join('–')}) ai ${a.join('/')} 사람 ${h.map((q) => q.join('·')).join(' / ')}${y ? ` 노림 ${y.map((q) => q.join('·')).join(' / ')}` : ''}${ts.length < 2 ? ` 나오는 곳 ${ts.map((i) => KO_T[i + 2]).join('') || '없음'}` : ''}`);
  }
  console.log(`위 리그: 줄 ${Object.keys(rows).length}, 범위 밖 ${bad}, 못 잰 것 ${miss} · AI 경기 ${Object.entries(ai).map(([k, l]) => `${k} ${l.length}`).join(' ')} · 사람 대신 ${Object.entries(hu).map(([k, l]) => `${k} ${l.length}`).join(', ')}`);
  if (has('save')) {
    const data = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    data.pro = { note: 'mission_sim.mjs --pro --save 가 쓴다. rate = [떡케이크, 핫케이크] 달성률 %', date: new Date().toISOString().slice(0, 10), rows };
    fs.writeFileSync(FILE + '.new', JSON.stringify(data, null, 1).replace(/\[\s+((?:[^\[\]{}\n]+\s*,?\s*)+)\]/g, (m, q) => '[' + q.replace(/\s*\n\s*/g, ' ').trim() + ']') + '\n');
    fs.renameSync(FILE + '.new', FILE);
    console.log('저장: ' + FILE);
  }
}
