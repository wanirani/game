#!/usr/bin/env node
// tools/career/gen_proof.mjs — 선수 생성과 이름 회피의 증명 (CAREER_SPEC 8.3 · 15.3 · 15.5).
//   node tools/career/gen_proof.mjs [--known <평문 목록 파일>] [--players 10000]
// --known 은 저장소 밖의 목록이다(build_avoid.mjs 가 읽는 그 파일). 없으면 그 부분만 SKIP 이라고 적고 통과로 세지 않는다.
import fs from 'node:fs';
import { load } from './bot.mjs';

const arg = (name, def) => { const i = process.argv.indexOf('--' + name); return i < 0 ? def : process.argv[i + 1]; };
const N = Number(arg('players', 10000));
const known = arg('known', null);
const [G, NM, R, A, S, T, SE, L, D, AV, P, CBM] = await Promise.all(['src/career/gen.js', 'src/career/names.js', 'src/career/rng.js', 'src/career/attrs.js', 'src/career/state.js', 'src/career/transfer.js', 'src/career/season.js',
  'src/data/career/leagues.js', 'src/data/index.js', 'src/data/career/avoid_hash.js', 'src/data/career/names.js', 'src/data/career/career_balance.js'].map(load));
await D.loadData();
const { CB } = CBM;
let bad = 0;
const ok = (c, what) => { if (!c) bad += 1; console.log(`${c ? 'ok  ' : 'FAIL'} ${what}`); };
const f2 = (x) => Math.round(x * 100) / 100;

// 1. 알려진 이름 100개: 한글과 로마자(게임의 표기 · 흔한 표기 두 차례)가 모두 걸리는가
if (known && fs.existsSync(known)) {
  const by = new Map();
  const bare = [];
  const single = [];                                   // '=' 줄: 한 낱말로 통하는 외국 선수
  for (const line of fs.readFileSync(known, 'utf8').split(/\r?\n/)) {
    if (!line.trim() || line[0] === '#') continue;
    if (line[0] === '=') { single.push(...line.slice(1).split('\t').map((x) => x.trim()).filter(Boolean)); continue; }
    if (line[0] === '-') { bare.push(line.slice(1).trim()); continue; }      // 다른 종목: 한글 이름만
    const [ko, en] = line.split('\t').map((x) => x.trim());
    if (!by.has(ko)) by.set(ko, []);
    if (en) by.get(ko).push(en);
  }
  const all = [...by.entries()];
  const list = R.shuffled(R.hashRng('known', 1), all.filter((x) => x[1].length)).slice(0, 100);
  let hang = 0; let rom = 0; let usual = 0; let swapped = 0; let soft = 0;
  for (const [ko, ens] of list) {
    if (NM.inAvoid(ko) && NM.inAvoid(`${ko[0]} ${ko.slice(1)}`)) hang += 1;
    if (NM.inAvoid(NM.romanize(ko))) rom += 1;
    if (ens.every((e) => NM.inAvoid(e) && NM.inAvoid(e.toUpperCase().replace(/-/g, '')))) usual += 1;
    if (ens.every((e) => { const w = e.split(' '); return NM.inAvoid(`${w.slice(1).join(' ')} ${w[0]}`); })) swapped += 1;
    const c = NM.checkName(ko);
    if (!c.ok && c.soft && c.code === 'real') soft += 1;
  }
  ok(hang === 100 && rom === 100 && usual === 100 && swapped === 100, `known names caught: Hangul ${hang}/100, game romanisation ${rom}/100, usual romanisation ${usual}/100, given name first ${swapped}/100`);
  ok(soft === 100, `checkName warns once for all of them (${soft}/100)`);
  ok(all.every(([ko]) => NM.inAvoid(ko)) && bare.every((ko) => NM.inAvoid(ko)), `every listed name is in the filter (${all.length} + ${bare.length} of other sports)`);
  ok(single.length > 0 && single.every((x) => { const c = NM.checkName(x); return NM.inAvoid(x) && (c.code === 'long' || (c.code === 'real' && c.soft)); }), `very famous foreign names get the notice (${single.length} spellings)`);
  const src = ['src/data/career/avoid_hash.js', 'src/data/career/names.js', 'src/data/career/name_rules.js', 'src/career/names.js', 'tools/career/gen_proof.mjs', 'tools/career/build_avoid.mjs', 'tools/career/career_proof.mjs'].map((f) => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8')).join('\n');
  ok(![...all.map(([ko]) => ko), ...bare].some((ko) => ko.length >= 3 && src.includes(ko)), 'no listed name is written in the repository files of this feature');
} else console.log('SKIP known names: give the plain list with --known <file> (it is kept outside the repository)');

// 흔한 이름은 막지 않는다: 이름만 같은 것은 괜찮고, 성까지 같을 때만 한 번 알린다
{
  const G = ('민준 서준 도윤 예준 시우 하준 주원 지호 지후 준우 도현 준서 건우 현우 지훈 우진 선우 서진 유준 민재 현준 연우 은우 정우 승우 승현 시윤 준혁 지환 승민 지우 유찬 윤우 민성 준영 시후 진우 수현 재윤 한결 '
    + '지안 강인 재현 태윤 동현 성민 태민 민규 승준 예성 서연 서윤 지유 서현 하윤 지민 수아 하은 민서 채원 윤서 예은 지원 소율 다은 예린 수빈 유나 시은 가은 지아 소윤 유진 은서 수민 예서 하린 나은 서영 민지').split(' ');
  const F = P.POOLS.ko.family.slice(0, 10).map((x) => x[0]);
  const alone = G.filter((g) => !NM.checkName(g).ok || !NM.checkBackName(NM.backName(g)).ok);
  const full = F.flatMap((f) => G.map((g) => f + g));
  const back = full.filter((x) => !NM.checkBackName(NM.backName(x)).ok);
  const hit = full.filter((x) => !NM.checkName(x).ok);
  ok(alone.length === 0 && back.length === 0, `common given names pass, alone and on the shirt (${G.length} names, ${alone.length} + ${back.length} stopped)`);
  ok(hit.length / full.length < 0.05, `family + given: ${hit.length} of ${full.length} get the one-time notice (${f2((100 * hit.length) / full.length)}%, limit 5%)`);
}

// 2. 만 명: 다시 뽑는 비율, 겹침, 분포
const t0 = performance.now();
const r = R.hashRng('gen_proof', 1);
let redraw = 0; let leak = 0; let dirty = 0;
const names = new Map();
for (let i = 0; i < N; i++) {
  const n = NM.genName(r, { senior: i % 2 ? 0.65 : 0.35 });
  redraw += n.tries;
  if (NM.inAvoid(n.name) || NM.inAvoid(NM.romanize(n.name)) || NM.inAvoid(n.nameEn)) leak += 1;
  const c = NM.checkName(n.name);
  if (!c.ok || !NM.checkBackName(n.nameEn).ok) dirty += 1;
  names.set(n.name, (names.get(n.name) || 0) + 1);
}
ok((100 * redraw) / N < 5, `names: ${redraw} redraws in ${N} (${f2((100 * redraw) / N)}%, limit 5%)`);
ok(leak === 0 && dirty === 0, `names: ${leak} on the avoid list, ${dirty} refused by the name check`);
ok(Math.max(...names.values()) <= N * 0.004, `names: ${names.size} different, most common ${Math.max(...names.values())} times`);
const pool = P.POOLS.ko;
const givens = (pool.given.young + ' ' + pool.given.senior).split(' ');
ok(new Set(givens).size === givens.length && givens.every((g) => [...g].every((ch) => NM.charOk(ch))), `pool: ${pool.family.length} family and ${givens.length} given names, no repeats, all drawable`);
let fp = 0; const M = 20000;
for (let i = 0; i < M; i++) if (NM.inAvoid('x' + i.toString(36) + 'q')) fp += 1;
ok(fp / M < 0.003, `filter: ${f2((100 * fp) / M)}% false alarms on ${M} nonsense words (n ${AV.AVOID.n}, ${AV.AVOID.m} bits)`);

const roles = ['GK', 'DF', 'MF', 'FW'];
const look = { skin: {}, hair: {}, hairCol: {}, face: {}, beard: {}, boots: {} };
const hs = { GK: [], DF: [], MF: [], FW: [] };
let off = 0; let worst = 0; let floor = 0; let left = 0; let both = 0;
for (let i = 0; i < N; i++) {
  const role = roles[i % 4];
  const ovr = 24 + (i % 14);
  const p = G.genPlayer('p' + i, { role, ovr });
  for (const k of Object.keys(look)) look[k][p.look[k]] = (look[k][p.look[k]] || 0) + 1;
  hs[role].push(p.height * 100);
  const attr = CBM.ATTRS.map((id) => p.ext[id]);
  const gap = Math.abs(A.ovrOf(attr, role) - ovr); off += gap; worst = Math.max(worst, gap);
  if (p.ext.speed < 30 || p.ext.pass < 30 || Math.max(p.ext.footR, p.ext.footL) < 45 || (role === 'GK' && p.ext.keeper < 35)) floor += 1;
  if (p.ext.footR === p.ext.footL) both += 1; else if (p.ext.footL > p.ext.footR) left += 1;
}
const share = (o) => Object.values(o).map((v) => (100 * v) / N);
ok(Object.keys(look.skin).length === 5 && Math.min(...share(look.skin)) >= 3.4, `skin tones: ${share(look.skin).map(f2).join(' / ')}%`);
ok(Object.keys(look.hair).length === 12 && Math.min(...share(look.hair)) >= 2, `hair: ${share(look.hair).map(f2).join(' / ')}%`);
ok(Object.keys(look.hairCol).length === 8 && Math.min(...share(look.hairCol)) >= 1.5, `hair colours: ${share(look.hairCol).map(f2).join(' / ')}%`);
ok(Object.keys(look.face).length === 6 && Object.keys(look.beard).length === 3 && Object.keys(look.boots).length === 6, 'faces, beards and boots all appear');
for (const k of roles) { const m = hs[k].reduce((a, b) => a + b, 0) / hs[k].length; ok(Math.abs(m - CB.gen.height.mean[k]) < 0.6 && Math.min(...hs[k]) >= 160 && Math.max(...hs[k]) <= 200, `height ${k}: mean ${f2(m)} cm, ${Math.min(...hs[k])}-${Math.max(...hs[k])}`); }
ok(off / N < 0.6, `overall rating: mean miss ${f2(off / N)}, worst ${f2(worst)}`);
ok(floor === 0, 'floors hold: speed and pass 30, strong foot 45, keeper 35');
ok(Math.abs((100 * both) / N - 12) < 2 && Math.abs((100 * left) / (N - both) - 25) < 2, `feet: two-footed ${f2((100 * both) / N)}%, left-footed ${f2((100 * left) / (N - both))}% of the rest`);
const same = [0, 1, 2].every((k) => JSON.stringify(G.genPlayer('p' + k, { role: 'FW', ovr: 30 })) === JSON.stringify(G.genPlayer('p' + k, { role: 'FW', ovr: 30 })));
ok(same, 'the same seed gives the same player');

// 3. 선수단: 한 시즌 동안 같고 시즌이 바뀌면 바뀐다. 번호 · 이름이 겹치지 않는다
const d = S.presetDraft('striker'); d.name = '가온'; d.nameEn = 'GAON';
let clash = 0; let miss = 0; let far = 0; let n = 0; let seasonal = 0;
for (let k = 0; k < 40; k++) {
  const st = T.joinClub(S.createCareer(d, 'gp' + k), 'kr6_mangwon').state;
  for (const c of L.CLUBS) {
    const q = G.squadOf(st, c.id);
    n += 1;
    if (new Set(q.map((x) => x.no)).size !== 5 || new Set(q.map((x) => x.name)).size !== 5 || q.some((x) => x.name === st.me.name)) clash += 1;
    const gap = G.teamOvr(q) - G.clubOvr(st, c.id);
    miss += Math.abs(gap); far = Math.max(far, Math.abs(gap));
    if (JSON.stringify(q) !== JSON.stringify(G.squadOf(JSON.parse(JSON.stringify(st)), c.id))) clash += 1;
    const next = JSON.parse(JSON.stringify(st)); next.season.n = 2;
    if (q[0].name !== G.squadOf(next, c.id)[0].name) seasonal += 1;
  }
}
ok(clash === 0, `squads: ${n} built twice, equal, no repeated numbers or names`);
ok(miss / n < 0.6 && far <= 2.5, `squads: team rating against the club rating: mean miss ${f2(miss / n)}, worst ${f2(far)} (the floors of 8.3 lift the weakest clubs)`); ok(seasonal > n * 0.9, 'squads: new faces every season');
console.log(`gen_proof: ${bad ? bad + ' failed' : 'all passed'}${known && fs.existsSync(known) ? '' : ', known names SKIPPED'} in ${Math.round(performance.now() - t0)} ms`);
process.exit(bad ? 1 : 0);
