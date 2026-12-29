#!/usr/bin/env node
// tools/career/gen_proof.mjs — 선수 생성과 이름 회피의 증명 (CAREER_SPEC 8.3 · 15.3 · 15.5).
//   node tools/career/gen_proof.mjs [--known <평문 목록 파일>] [--stop <둘째 목록>] [--abroad <외국 선수 목록>] [--players 10000] [--names 100000]
// 끝의 4 · 5 는 새 표의 사람 (GROW_SPEC 6장, 문 G14 · G15): 스위치와 상관없이 state.names 를 직접 적어 본다
// --known 과 --stop 은 저장소 밖의 목록이다(build_avoid.mjs 가 읽는 그 파일). 없으면 그 부분만 SKIP 이라고 적고 통과로 세지 않는다.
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
    const was = JSON.parse(JSON.stringify(st)); delete was.names; const next = JSON.parse(JSON.stringify(was)); next.season.n = 2;      // names 칸이 없는 저장은 시즌마다 모두 새 얼굴이다. 칸이 있는 저장은 아래 4
    if (G.squadOf(was, c.id)[0].name !== G.squadOf(next, c.id)[0].name) seasonal += 1;
  }
}
ok(clash === 0, `squads: ${n} built twice, equal, no repeated numbers or names`);
ok(miss / n < 0.6 && far <= 2.5, `squads: team rating against the club rating: mean miss ${f2(miss / n)}, worst ${f2(far)} (the floors of 8.3 lift the weakest clubs)`); ok(seasonal > n * 0.9, 'squads: new faces every season');
// 4. 새 표의 사람 (GROW_SPEC 6.2 ~ 6.4 · 6.8, 문 G14 · G15)
const PE = (await load('src/data/career/people.js')).PEOPLE, PD = await load('src/data/playerdef.js');
const j = (x) => JSON.stringify(x), OURS = ['name', 'nameEn', 'no', 'look', 'height', 'build'];
const body = (p) => j(OURS.map((k) => p[k])), rest = (p) => j(Object.entries(p).filter(([k]) => !OURS.includes(k)));
const group = (skin) => (skin < 3 ? 0 : skin === 3 ? 1 : 2), apart = (a, b) => [group(a.skin) !== group(b.skin), ...['hair', 'hairCol', 'face', 'beard', 'acc'].map((k) => a[k] !== b[k])].filter(Boolean).length;
{
  const seen = {}; let teams = 0; let near = 0; let twin = 0; let mix = 0; let moved = 0; let went = 0; let left = 0; let years = 0; let plan = 0; let odd = 0; let guests = 0; let crowd = 0; let marked = 0; let most = 0; let people = 0; const wrong = [];
  const marks = PE.mark.map((m) => Object.entries(m));
  for (let k = 0; k < 40; k++) {
    const role = ['striker', 'passer', 'stopper', 'keeper'][k % 4], dd = S.presetDraft(role); dd.name = '가온'; dd.nameEn = 'GAON'; dd.no = [9, 8, 4, 1][k % 4];
    const v = k % 2 ? 2 : 1;                                                     // 다른 나라의 이름은 표의 판이 2 가 된 뒤에만 열린다: 규칙은 여기서 미리 본다
    let st = T.joinClub(S.createCareer(dd, 'new' + k), 'kr6_mangwon').state; delete st.names; const mine = G.MY_SLOT[st.me.role];
    const old = Object.fromEntries(L.CLUBS.map((c) => [c.id, j(G.squadOf(st, c.id))])); st.names = 0;
    if (L.CLUBS.some((c) => j(G.squadOf(st, c.id)) !== old[c.id])) odd += 1;       // names 0 = 칸이 없는 저장
    const last = {};
    for (let n = 1; n <= 9; n++) {
      if (n === 4) { st.history.push({ s: 3, club: 'kr6_mangwon', tier: 0 }); st.club = { ...st.club, tier: 1 }; }      // 우리 구단이 올라갔다: 남은 동료는 그 사람이다
      if (n > 4) st.history.push({ s: n - 1, club: 'kr6_mangwon', tier: 1 });
      if (n < 4 && n > 1) st.history.push({ s: n - 1, club: 'kr6_mangwon', tier: 0 });
      st.season = { ...st.season, n };
      for (const c of L.CLUBS) {
        const plain = G.squadOf({ ...st, names: 0 }, c.id), head = G.headOf(st, c.id), q = G.dress(plain, { state: st, clubId: c.id, v, head }), ours = c.id === st.club.id;
        if (q.some((p, i) => rest(p) !== rest(plain[i]))) moved += 1;              // 여섯 칸 밖은 글자까지 그대로
        if (new Set(q.map((p) => p.no)).size !== 5 || new Set(q.map((p) => p.name)).size !== 5 || q.some((p) => p.name === st.me.name) || (ours && q.some((p) => p.no === st.me.no))) twin += 1;
        for (let a = 0; a < 5; a++) for (let b = a + 1; b < 5; b++) if (apart(q[a].look, q[b].look) < 2) near += 1;
        if (new Set(q.map((p) => p.look.hair)).size !== 5) mix += 1;
        const all = ours ? G.mySquad({ ...st, names: v }) : null;                // 진짜로 쓰는 길: 새 표의 판이 v 보다 낮으면 그 판으로
        if (all && all.filter((p) => p.no === st.me.no).length !== 1) twin += 1;
        for (const p of q) { const bad1 = PD.validateDef ? PD.validateDef(p) : []; const e = Array.isArray(bad1) ? bad1 : bad1 && bad1.errors ? bad1.errors : []; if (e.length && wrong.length < 3) wrong.push(j(e)); }
        const far = q.filter((p) => / /.test(p.name)).length; guests += far; people += 5; crowd = Math.max(crowd, far); if (v === 1 && far) wrong.push('guest in table 1');
        if (q.some((p, i) => i && !(ours && i === mine) && marks.some((m) => m.every(([key, val]) => p.look[key] === val)))) marked += 1;
        if (last[c.id]) { const out = q.filter((p, i) => p.name !== last[c.id][i].name), same = q.filter((p, i) => p.name === last[c.id][i].name && body(p) !== body(last[c.id][i])); left += out.length; went += same.length; years += 1; plan += PE.stay.reduce((x, y, i) => x + (head && head.slot === i ? 0 : 1 / y), 0); most = Math.max(most, out.length); }
        last[c.id] = q; teams += 1;
        if (n === 1) for (const p of q) for (const [key, val] of Object.entries(p.look)) { (seen[key] = seen[key] || {})[val] = (seen[key][val] || 0) + 1; }
      }
    }
  }
  ok(odd === 0, 'people: a save without the names cell and one with names 0 get the squads of today, letter for letter');
  ok(moved === 0, `people: outside of ${OURS.join(', ')} nothing moves (${teams} squads: feet, ratings, habits and voices are the same)`);
  ok(twin === 0, 'people: five different numbers and names, nobody is called like me, nobody of my club wears my number');
  ok(went === 0 && years > 1000, `people: whoever stays keeps name, face, number, height and build, even when the club moves up (${years} new seasons)`);
  ok(Math.abs(left - plan) / years < 0.06, `people: ${f2(left / years)} of five change a year (plan ${f2(plan / years)}: 1.75, and the star of a club stays), never more than ${most}`);
  ok(near === 0 && mix === 0, `people: any two of a team differ in two or more of the six, and always in hair shape (${teams} teams, ${near} + ${mix} against the rule)`);
  ok(marked === teams, `people: every team has one of the six easy to remember looks (${marked} of ${teams})`);
  ok(wrong.length === 0, `people: every one of them is a valid player${wrong.length ? ' ' + wrong.join(' ') : ''}`);
  ok(crowd <= 2 && guests > 0, `people: names from abroad only in table 2, at most ${crowd} in a team, ${f2((200 * guests) / people)}% of the players there`);
  const cover = { skin: 5, hair: 12, hairCol: 8, face: 10, beard: 4, acc: 4, brow: 3, sock: 3, flip: 2 };
  ok(Object.entries(cover).every(([key, n]) => Object.keys(seen[key]).length === n), `people: every choice appears: ${Object.entries(cover).map(([key]) => key + ' ' + Object.values(seen[key]).join('/')).join(' · ')}`);
}

// 5. 이름 10만 개: 묶음마다 다시 뽑는 비율 (회피 목록 때문에 다시 뽑는 것과 일곱 글자를 넘어 다시 뽑는 것을 따로 센다)
{
  const NN = Number(arg('names', 100000)), sums = {}; let dirty = 0;
  for (const pack of ['ko', ...Object.keys(PE.names)]) {
    const each = pack === 'ko' ? NN / 2 : NN / 8, r = R.hashRng('hundred', pack); let tries = 0; let give = 0;
    for (let i = 0; i < each; i++) {
      const n = NM.genName(r, { pack, part: i % 10, wide: false, senior: pack === 'ko' && i % 2 ? 0.65 : 0 }); tries += n.tries; if (n.tries > (pack === 'ko' ? CB.gen.redraw : 60)) give += 1;
      if (NM.inAvoid(n.name) || !NM.checkBackName(n.nameEn).ok || n.name.replace(' ', '').length > PE.max) { dirty += 1; if (dirty < 6) console.log('     refused:', pack, n.name.replace(/[^ ]/g, 'x').length, n.nameEn.length, NM.inAvoid(n.name), NM.checkBackName(n.nameEn).code); }
    }
    let hit = 0; let long = 0; let whole = 0;
    if (pack !== 'ko') { const P = Object.fromEntries(['family', 'given'].map((k) => [k, PE.names[pack][k].split(' ').map((x) => x.split(':'))])); for (const f of P.family) for (const g of P.given) { whole += 1; if (f[1].length + g[1].length > PE.max) long += 1; else if ([`${g[1]} ${f[1]}`, `${f[1]} ${g[1]}`, `${f[0]} ${g[0]}`, `${g[0]} ${f[0]}`].some(NM.inAvoid)) hit += 1; } }
    sums[pack] = pack === 'ko' ? (100 * tries) / each : (100 * hit) / whole;
    console.log(`     ${pack}: redraws ${f2((100 * tries) / each)}%, because of the avoid list ${f2(sums[pack])}%${pack === 'ko' ? '' : `, longer than ${PE.max} letters ${f2((100 * long) / whole)}%`}, given up ${give}`);
    if (give) dirty += give;
  }
  ok(dirty === 0 && Object.values(sums).every((x) => x < 5), `names: ${NN} drawn, none on the avoid list or longer than ${PE.max} letters, redraws because of the list below 5% in every pack`);
  // 둘째 목록(STOP): 새 표의 사람만 본다. 여기서는 더 자주 다시 뽑는 것이 맞고(흔한 이름일수록 누군가의 이름이다), 대신 남는 이름이 넉넉한지를 본다
  {
    const M = NN / 2, draw = (wide) => { const r = R.hashRng('hundred', 'stop'), set = new Set(); let tries = 0; let give = 0; let dirty = 0; let early = 0; for (let i = 0; i < M; i++) { const n = NM.genName(r, { part: i % 10, wide, senior: [0.65, 0.35, 0][i % 3] }); tries += n.tries; if (n.tries > 60) give += 1; if (NM.inAvoid(n.name) || NM.inStop(n.name)) dirty += 1; set.add(n.name); if (i === 9999) early = set.size; } return { tries: tries / M, give, dirty, early }; };
    const a = draw(false), b = draw(true);
    ok(b.dirty === 0 && b.give === 0 && b.tries < 1.5 && b.early >= a.early * 0.75, `stop list: ${M} drawn, ${b.dirty} on it (${a.dirty} without it), ${f2(b.tries)} redraws a name, given up ${b.give}, different names in 10000: ${b.early} (${a.early} without it)`);
    const st = { seed: 1, me: { name: '홍길동', role: 'FW', no: 9, look: {}, attr: Array(13).fill(40), h: 178, w: 72 }, opts: { difficulty: 0 } }; let people = 0; let hit = 0; let same = 0; let teams = 0;
    for (let i = 0; i < 400; i++) { st.seed = 7000003 * i + 11; const lid = L.LEAGUES[i % L.LEAGUES.length].id, ls = SE.initLeagues(st.seed), at = ls[lid]; if (!at) continue; Object.assign(st, { names: 1, leagues: ls, club: { id: at.clubs[i % at.clubs.length], tier: L.getLeague(lid).tier }, season: { n: 1 + (i % 6) }, history: [] }); for (const c of at.clubs) { const five = G.squadOf(st, c); teams += 1; people += five.length; hit += five.filter((d) => NM.inAvoid(d.name) || NM.inStop(d.name)).length; }
      const mine = G.mySquad(st), slot = G.MY_SLOT.FW, star = G.headOf(st, st.club.id), mate = mine.find((d, k) => k !== slot && !(star && star.slot === k)); st.me = { ...st.me, name: `${mate.name[0]} ${mate.name.slice(1)}` }; same += G.mySquad(st).filter((d, k) => k !== slot && d.name === mate.name).length; st.me = { ...st.me, name: '홍길동' }; }
    ok(people > 5000 && hit === 0 && same === 0, `stop list: ${people} people of ${teams} new teams, ${hit} on a list; a mate with my name, typed with a space: ${same}`);
    const file = arg('stop', null);
    if (file && fs.existsSync(file)) { const all = fs.readFileSync(file, 'utf8').split(/\r?\n/).filter((x) => x.trim() && x[0] !== '#').map((x) => x.split('\t')[0].trim()), KO = P.POOLS.ko, words = new Set((KO.given.young + ' ' + KO.given.senior).split(' ')), can = all.filter((x) => KO.family.some((f) => x.startsWith(f[0]) && words.has(x.slice(f[0].length)))), miss = can.filter((x) => !NM.inAvoid(x) && !NM.inStop(x)); ok(can.length > 1000 && miss.length === 0, `stop list: ${can.length - miss.length} of the ${can.length} listed names that the pools can make are caught`); } else console.log('SKIP stop list: give the plain list with --stop <file> (it is kept outside the repository)');
  }
  const words = Object.values(PE.names).map((p) => p.given.split(' ').map((x) => x.split(':')[1])).flat(), roman = Object.values(PE.names).flatMap((p) => (p.family + ' ' + p.given).split(' ').map((x) => x.split(':')[0]));
  ok(new Set(words).size === words.length && roman.every((x) => /^[A-Z]{2,10}$/.test(x)), `packs: ${words.length} given names from abroad, no word in two packs, all shirt names within 10 letters`);
  ok(!['아모링', '파리아스', '텔리스'].some((x) => PE.names.pt.family.includes(x)) && !PE.names.pt.given.includes('JOEL'), 'packs: the four words the critic took out are out');
  // 외국 선수의 평문 목록(저장소 밖). 없으면 외국 이름을 열 수 없다 (G15)
  const file = arg('abroad', null);
  if (file && fs.existsSync(file)) {
    const rows = fs.readFileSync(file, 'utf8').split(/\r?\n/).filter((l) => l.trim() && l[0] !== '#').map((l) => l.replace(/^[=-]/, '').split('\t').map((x) => x.trim()).filter(Boolean)), hit = rows.filter((row) => row.every((x) => NM.inAvoid(x))).length;
    ok(rows.length >= 50 && hit === rows.length, `abroad: ${hit} of ${rows.length} real names from the list are caught (at least 50 asked)`);
  } else { console.log('SKIP abroad: no list of foreign players given (--abroad <file>, kept outside the repository)'); ok(PE.v < 2, `abroad: without the list the names from abroad stay closed (PEOPLE.v = ${PE.v})`); }
}
console.log(`gen_proof: ${bad ? bad + ' failed' : 'all passed'}${known && fs.existsSync(known) ? '' : ', known names SKIPPED'} in ${Math.round(performance.now() - t0)} ms`);
process.exit(bad ? 1 : 0);
