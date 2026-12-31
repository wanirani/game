// human_hero.mjs — '사람 대신'(진짜 입력) 이 영웅이 있는 팀으로 뛴다. humanplay.mjs --only MATCH --setup 이 파일 --hero 없음|c1|best …
import fs from 'node:fs';
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; };
const { load, r2, P } = await import('./lib.mjs');
const { pick } = await import('./arms.mjs'), { RULES } = await import('./list.mjs');
const H = await load('src/career/hero.js'), { rateAll } = await load('src/career/match.js'), sim = await load('src/sim/index.js');
const base = await import((process.env.TREE || P + "/herokick") + "/tools/career/human_setup.mjs");
const plan = arg('hero', 'none'), R = RULES[plan] || null, MY = { GK: 0, DF: 1, MF: 2, FW: 3 };
let seats = [];
if (R) { H.RULE.of = (t, g, n, i) => R.of(t, g, n, i); globalThis.__heroes = (s, k) => {
  const x = { id: `0.${s.me.role}.${k}.${s.season.round}`, my: MY[s.me.role] }, L = [], n = R.n(s.club.tier);
  for (let i = 0; i < n; i++) { const id = pick(x, null, L, i); if (id) L.push(id); }
  seats = []; for (const id of L) seats.push(H.seatOf(id, x.my, seats));
  return L.map((id, i) => ({ id, g: R.g(s.club.tier, i), bond: 0, slot: seats[i], at: 1 }));
}; }
export const HUMAN = base.HUMAN;
let sp, T; const reset = () => { sp = []; T = { slow: 0, stop: 0, play: 0, all: 0 }; }; reset();
export function config(half, a) { reset(); seats = []; return base.config(half, a); }
export function watch(m, evs) {
  base.watch(m, evs);
  T.all += 1; if (m.phase === 'play') { T.play += 1; if (m.cine) T.cine = (T.cine || 0) + 1; else if (m.time.hitStop > 0) T.stop += 1; else if (m.time.scale < 1) T.slow += 1; }
  for (const e of evs) {
    if (e.type === 'special' && e.phase === 'cutin') sp.push([m.tick, 0, e.by, e.kind, m.spx.live.some((R) => R.team !== e.team && R.by !== e.by && R.phase !== 'done') ? 1 : 0, 0]);
    else if (e.type === 'specialResult') { for (let k = sp.length - 1; k >= 0; k--) if (sp[k][2] === e.by && !sp[k][1]) { sp[k][1] = m.tick; sp[k][5] = e.ok ? 1 : 0; break; } }
  }
}
export function done(m) {
  const s = sim.summarize(m), rec = s.players.map((p) => p.rec), out = base.done(m), t = Number(arg('tier', 0)), R2 = rateAll(s, out.half, t);
  let near = 0, ans = 0; for (let i = 1; i < sp.length; i++) if (sp[i][0] - (sp[i - 1][1] || sp[i - 1][0]) < 180) { near += 1; if (sp[i][4]) ans += 1; }
  const row = { arm: plan, t, r: arg('role', 'FW'), h: seats.slice(), s: s.score, sh: [s.teams[0].shots, s.teams[1].shots], g: rec.slice(0, 5).map((r) => r.goals), a: rec.slice(0, 5).map((r) => r.assists), S: rec.slice(0, 5).map((r) => r.shots), rt: R2.list.slice(0, 5).map((r) => r2(r.rate)), mvp: R2.mvp, sp: sp.map((q) => [q[2], q[3] === 'shot' ? 's' : q[3] === 'save' ? 'v' : q[3][0] === 'u' ? 'u' : q[3].slice(0, 2), q[5]]), near, ans, T: [T.play, T.stop, T.slow, T.cine || 0], ctrl: r2(out.me.ctrl / Math.max(1, out.ticks)) };
  fs.appendFileSync(`${P}/out/human.${plan}.T${t}.${row.r}.jsonl`, JSON.stringify(row) + '\n');
  return out;
}
export const report = base.report;
