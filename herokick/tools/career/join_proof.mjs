#!/usr/bin/env node
// tools/career/join_proof.mjs — 상점의 고리가 진짜로 이어져 있는가: 사고 입고 계약한 저장 → 킥오프 → 진짜 경기 → 경기 화면이 세는 것(ui/misline.js) → 경기 뒤의 규칙 → 저장 (docs/SHOP_SPEC.md 8.5). 담당 tools.
//   node tools/career/join_proof.mjs [--matches 6]
// 묶음마다의 증거 도구는 가짜 요약을 쓴다. 그래서 한쪽이 적지 않는 칸을 다른 쪽이 기다려도 모두 통과한다(필살기를 쓴 횟수가 그랬다). 여기서는 가운데에 가짜가 없다: 화면이 없는 것만 다르다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const load = (f) => import(pathToFileURL(path.join(ROOT, f)).href);
const at = process.argv.indexOf('--matches'), N = at < 0 ? 6 : Number(process.argv[at + 1]);
const D = await load('src/data/index.js'); await D.loadData();
const sim = await load('src/sim/index.js'), ML = await load('src/ui/misline.js'), M = await load('src/career/match.js'), ST = await load('src/career/state.js'), G = await load('src/career/gear.js'), A = await load('src/career/ability.js');
const L = await load('src/career/loop.js'), SE = await load('src/career/season.js'), T = await load('src/career/transfer.js'), { SHIP } = await load('src/data/career/loop.js'), { abilityOf, AB_GROW } = await load('src/data/abilities.js'), { CB } = await load('src/data/career/career_balance.js');
const cp = (x) => JSON.parse(JSON.stringify(x));
let pass = 0, fail = 0;
const ok = (c, what, more = '') => { if (c) pass++; else { fail++; console.log(`FAIL ${what} ${more}`); } };
const must = (r, what) => { ok(r.ok, what, r.code); return r.ok ? r.state : null; };
ok(SHIP.abil.length === 12 && SHIP.gear.length === 4 && ['leagues', 'hats', 'kits', 'lessons', 'special', 'sponsor', 'sets', 'hunt', 'titles', 'nearest'].every((k) => SHIP[k] === true), '모두 내보낸다 (SHIP)');

// 사람 대신: 내 선수로 공을 몰고, 상대가 붙으면 회피 단추, 골문이 가까우면 슛, 기가 모이면 필살기
const REST = { mx: 0, mz: 0, a: false, b: false, c: false, s: false, lob: false, through: false, switch: false, sprint: false, mod1: false, mod2: false };
function hand(m, tick, mem) {
  const cmd = { ...REST }, me = m.players.find((p) => p.ctrl !== -1), b = m.ball;
  if (!me) return cmd;
  if (me.hasBall) {
    const gx = 24 - me.x, gz = -me.z, d = Math.hypot(gx, gz), foe = Math.min(...m.players.filter((p) => p.team === 1 && !p.isGK).map((p) => Math.hypot(p.x - me.x, p.z - me.z)));
    cmd.sprint = true; cmd.mx = gx / d; cmd.mz = gz / d;
    const press = me.id === mem.slot && d < 20 && tick % 90 < 8 ? 's' : d < 12 ? 'b' : foe < 2.4 ? 'c' : '';
    if (press && tick >= mem.free) { cmd[press] = true; if (!mem.held) mem.held = tick; if (tick - mem.held > (press === 'b' ? 14 : 5)) { mem.held = 0; mem.free = tick + 10; } } else mem.held = 0;
  } else { const dx = b.x - me.x, dz = b.z - me.z, d = Math.hypot(dx, dz) || 1; cmd.mx = dx / d; cmd.mz = dz / d; cmd.sprint = d > 4; cmd.a = d < 1.3 && tick % 20 === 0; cmd.b = d > 2 && d < 3 && tick % 40 === 0; mem.held = 0; }
  return cmd;
}

const docs = cp(JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/career/saves/t7.json'), 'utf8')));
for (const [name, set, brand] of [['FW_mid', ['ab_phantom', 'ab_cannon', 'ab_cut'], 'boot_b'], ['MF_mid', ['ab_roulette', 'ab_banana', 'ab_through'], 'boot_e']]) {
  const m0 = ST.migrate(docs[name]);
  ok(m0.ok, `${name} 이 열린다`);
  let s = m0.doc;
  s.wallet.coin = 20000; s.me.lv = Math.max(12, s.me.lv);
  s = must(G.pickFirst(s, 'hd_nice'), '첫 선물') || s;
  for (const id of set) s = must(A.buyAbil(s, id), `산다 ${id}`) || s;
  s = must(A.pickSp(s, A.spChoices(s)[0].id), '필살기를 고른다') || s;
  const offer = L.sponList(s).find((x) => x.id === brand);
  ok(!!offer, `${brand} 의 제안이 있다`);
  s = must(L.signSpon(s, brand), '계약한다') || s;
  for (const slot of ['kt', 'ar', 'sk', 'bt', 'tt']) { const x = G.goodsList(s, slot).find((g) => g.state === 'can'); if (x) { const r = G.buyGear(s, x.id); ok(r.ok, `산다 ${x.id}`, r.code); if (r.ok) s = r.state; } }
  const spId = s.me.sp.slots.first, base = spId.split('@')[0], start = { own: cp(s.me.abil.own), sp: s.me.sp.known[base] || 0, coin: s.wallet.coin };
  let used = 0, spon = 0, taught = 0;
  const count = Object.fromEntries(set.map((id) => [id, 0]));
  for (let k = 0; k < N; k++) {
    if (SE.seasonOver(s)) s = T.acceptOffer(s, s.season.end.pick).state;
    const ko = M.kickoff(s), I = cp(ko.intent), C = I.context.career, me = I.config.home.lineup[C.mySlot];
    ok(me.gear && me.gear.hd && me.abil.length === 3 && Object.values(me.specials).filter(Boolean).length === 1, `${name} ${k}: 내 선수가 차림 · 기술 · 필살기를 들고 나온다`, JSON.stringify([me.gear, me.abil, me.specials]));
    ok(!me.gear.kt || I.config.home.lineup.every((d) => d.gear && d.gear.kt === me.gear.kt), `${name} ${k}: 우리 팀 다섯이 같은 유니폼을 입는다`);
    ok(I.config.away.lineup[C.ace - 5].abil, `${name} ${k}: 상대 에이스도 기술을 쓴다`);
    const m = sim.createMatch({ ...I.config, headless: true }), hook = ML.missionSession({ ctx: { audio: null, intent: I } }, I), mem = { slot: C.mySlot, held: 0, free: 0 };
    hook.begin(m);
    for (let i = 0; i < 400000 && m.phase !== 'ended'; i++) {
      sim.step(m, [hand(m, i, mem)]); hook.step(m);
      for (const e of m.events) { if (e.type === 'ability' && e.stage === 'end' && e.ok && e.hum && e.by < 5) count[e.id]++; if (e.type === 'specialResult' && e.by === C.mySlot) used++; }
    }
    const sum = cp(hook.summary(sim.summarize(m))), was = s, r = M.applySummary(ko.state, sum, C);
    ok(r.ok && sum.mis && sum.ab && Number.isInteger(sum.sp), `${name} ${k}: 요약에 mis · ab · sp 가 있고 규칙이 받는다`, r.code);
    if (!r.ok) break;
    s = r.state;
    for (const id of set) ok(s.me.abil.own[id][1] === was.me.abil.own[id][1] + Math.min(AB_GROW.perMatch, sum.ab[id] || 0), `${name} ${k}: ${id} 의 성공이 저장에 더해졌다`);
    ok((s.me.sp.known[base] || 0) === (was.me.sp.known[base] || 0) + sum.sp, `${name} ${k}: 필살기를 쓴 횟수가 저장에 더해졌다 (${sum.sp})`);
    const W = CB.tiers[was.club.tier].W, line = r.report.coin.lines ? r.report.coin.lines.find(([q]) => q === 'sponsor') : null, pay = r.report.spon ? r.report.spon.coin : 0;
    ok(pay > 0 && pay <= Math.round(0.6 * W), `${name} ${k}: 후원금 ${pay} (0 보다 크고 ${Math.round(0.6 * W)} 까지)`, JSON.stringify([r.report.spon, line]));
    spon += pay; if (r.report.teach) taught += r.report.teach.add;
    ok(!M.applySummary(s, sum, C).ok, `${name} ${k}: 같은 요약을 두 번 넣으면 물리친다`);
    const back = ST.migrate(cp(s)); ok(back.ok && !back.fixed.length && JSON.stringify(back.doc) === JSON.stringify(s) && ST.validateCareer(s).ok, `${name} ${k}: 저장을 다시 열어도 같다`);
  }
  ok(Object.values(count).reduce((a, b) => a + b, 0) > 0, `${name}: 기술이 한 번은 성공했다`, JSON.stringify(count));
  ok(used > 0 && (s.me.sp.known[base] || 0) === start.sp + used, `${name}: 필살기를 ${used}번 썼고 저장도 그 수를 안다`, String(s.me.sp.known[base]));
  console.log(`${name}: ${N}경기 · 성공 ${set.map((id) => `${abilityOf(id).name} ${count[id]}`).join(', ')} · 단계 ${set.map((id) => s.me.abil.own[id][0]).join('/')} · 필살기 ${used}번(${A.spLevel(s, spId)}단계) · 후원금 ${spon} · 수업 +${taught}, 끝낸 수업 ${s.teach.done.length}`);
}
console.log(`join_proof: PASS ${pass} FAIL ${fail}`);
process.exit(fail ? 1 : 0);
