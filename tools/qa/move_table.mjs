// 이동 수치표와 입력 응답표 (owner: MOVE) — 영웅 7명의 달리기·점프·대시 수치와, "무엇을 하는 중에 무엇을 누르면 몇 틱 뒤에 보이나" 를 잰다.
//   node tools/qa/move_table.mjs [--heroes kael,bran] [--root TREE] [--json FILE] [--no-input] [--rows] [--check]
//   --root  다른 나무(예: 시작 때의 사본)를 잰다 · --rows 입력표의 늦거나 잃은 줄을 모두 찍는다 · --check 기준을 어기면 끝 코드 1
// 게임을 1/60초씩 직접 진행한다(그리지 않는다 → 약 1분). 입력은 input.sources.key (키보드와 같은 길).
// 입력표의 '늦음' = 답이 보인 틱 − max(누른 틱, 규칙이 허락하는 첫 틱). 규칙(docs/specs/feel.md §3.9):
//   대시·점프: 판정이 끝난 다음 틱부터(점프는 휘두르기 중에도) · 공격: 이어치기 틱(cancel) 또는 동작 끝, 공중 동작은 판정이 끝나고 땅에 닿은 틱
//   방향: 동작이 끝난 틱 · 피격 경직(hurtT)은 끝난 틱 · 대시 쉬는 시간·남은 공중 점프는 그대로 지킨다
import path from 'node:path';
import fs from 'node:fs';
import { launchBrowser, startStatic } from './lib/server.mjs';

const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const flag = (k) => argv.includes('--' + k);
const ROOT = path.resolve(String(opt('root', path.resolve(import.meta.dirname, '../..'))));
const HEROES = String(opt('heroes', 'kael,sera,victor,bran,lia,azel,isolde')).split(',');
const JSON_OUT = opt('json', null), INPUT = !flag('no-input');
const srv = await startStatic(ROOT, { brotli: false });
const browser = await launchBrowser(['--mute-audio']);

async function openHero(char) {
  const ctx = await browser.newContext({ viewport: { width: 960, height: 540 } });
  const page = await ctx.newPage(), errs = [];
  page.on('pageerror', (e) => errs.push('PAGE ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load|fonts|ERR_/.test(m.text())) errs.push(m.text().slice(0, 200)); });
  await page.addInitScript(() => { try { localStorage.setItem('bloodnocturne_settings', JSON.stringify({ settingsVersion: 2, quality: 'low', autoSprint: false, musicVol: 0, sfxVol: 0 })); } catch { /* */ } });
  await page.goto(`${srv.origin}/index.html?scene=stage&stage=s04&char=${char}&nosw`);
  await page.waitForFunction(() => { const g = window.__game; return !!g?.world?.player && g.scenesReady !== false && !g.fade?.dir; }, null, { timeout: 90000, polling: 100 });
  const r = await page.evaluate(pageRun, { char, INPUT });
  await ctx.close();
  return { ...r, errs };
}

async function pageRun({ char, INPUT }) {
  const g = window.__game, { input } = await import('/src/core/input.js'), PH = await import('/src/core/physics.js');
  const FMD = await import('/src/data/feel_move.js'), { Enemy } = await import('/src/game/enemy.js');
  g._pageHidden = true;
  let w = g.world, p = w.player;
  const K = input.sources.key, TILE = 48, r1 = (x) => Math.round(x * 10) / 10, r2 = (x) => Math.round(x * 1000) / 1000;
  const pop = () => { for (let k = 0; k < 4 && /^(dialogue|bossIntro|story|document|companionJoin|tutorial|pause)$/.test(g.top?.name ?? ''); k++) g.pop(); w.cutscene = false; w.inputLock = false; };
  pop();
  for (const e of w.entities) if (e !== p) e.dead = true;
  w.entities = w.entities.filter((e) => e === p);
  w.transitioning = true; p.buffs.invincible = 99999;
  // 넓은 평지 + 머리 위 여유
  const m = w.map; let best = null;
  const S = (x, y) => PH.isSolidType(m.typeAt(x, y));
  for (let ty = 3; ty < m.h; ty++) for (let tx = 0, run = 0; tx <= m.w; tx++) { if (tx < m.w && S(tx, ty) && !S(tx, ty - 1) && !S(tx, ty - 2)) run++; else { if (run > (best?.n ?? 0)) best = { n: run, t0: tx - run, ty }; run = 0; } }
  // 시험장: 그 평지의 위쪽을 모두 비운다 (천장·발판이 재는 값을 자르지 않게)
  for (let tx = best.t0; tx < best.t0 + best.n; tx++) for (let ty = 0; ty < best.ty; ty++) m.set(tx, ty, 0);
  const fl = { x0: best.t0 * TILE, x1: (best.t0 + best.n) * TILE, y: best.ty * TILE };
  const tick = (n = 1, fn) => { for (let i = 0; i < n; i++) { g.tick(1 / 60); if (g.top?.name !== 'stage') pop(); if (fn && fn(i) === false) return i + 1; } return n; };
  const up = () => { for (const k in K) K[k] = false; };
  const reset = (x = fl.x0 + 200, face = 1) => {
    up(); p.endMove(); p.dashT = 0; p.dashCool = 0; p.hurtT = 0; p.charging = 0; p.holdT = 0; p.iframes = 0; p.sprinting = false; p.moveFx = null; p.apexY = undefined; p.faceHoldT = 0; p.lastAirT = -9; p.poundT = -9; p.pogoT = -9; p.lastLaunch = null;
    if (p.fm) Object.assign(p.fm, { tapAt: -99, tapDir: 0, sprintT: 0, runHeldT: 0, momT: 0, airMom: false, chaseT: 0, chaseNext: false });
    p.x = x; p.y = fl.y - p.h - 1; p.vx = 0; p.vy = 0; p.facing = face; w.hitstop = 0; w.slowmo = 0; w.frozenRecent = 0; input.history.length = 0; w.arena = null;
    tick(26); p.facing = face;
  };
  const out = { char, view: g.viewW, floor: (fl.x1 - fl.x0) / TILE };
  const num = (out.num = {});
  // 달리기
  reset(fl.x0 + 30); K.right = true;
  let t95 = 0, tFull = 0, vmax = 0, tSpr = 0; const B = p.ch.move.speed * p.speedMul;
  tick(24, (i) => { const v = p.vx; if (!t95 && v >= B * 0.95) t95 = i + 1; if (!tFull && v >= B - 0.5) tFull = i + 1; vmax = Math.max(vmax, v); });
  num.run = r1(vmax); num.t95 = r2(t95 / 60); num.tFull = r2(tFull / 60);
  // 멈추기
  { const x0 = p.x; K.right = false; let n = 0; tick(40, (i) => { if (!n && Math.abs(p.vx) < 1) n = i + 1; }); num.stopPx = r1(p.x - x0); num.stopT = r2(n / 60); }
  // 누르고만 있을 때 질주까지
  reset(fl.x0 + 30); K.right = true; tick(90, (i) => { if (p.sprinting && !tSpr) tSpr = i + 1; return p.x < fl.x1 - 120; }); num.sprintAt = tSpr ? r2(tSpr / 60) : null;
  // 질주 속도 (두 번 톡)
  reset(fl.x0 + 30); K.right = true; tick(4); K.right = false; tick(4); K.right = true; tick(26); num.sprint = r1(p.vx); num.sprinting = p.sprinting;
  { const x0 = p.x; K.right = false; tick(40); num.sprintStopPx = r1(p.x - x0); }
  // 돌아서기: 반대로 눌러 속도가 반대쪽 95% 가 될 때까지, 같은 시간 곧장 달린 거리와의 차이 = 잃은 시간
  for (const spr of [0, 1]) {
    reset(fl.x0 + 260); K.right = true; if (spr) { tick(4); K.right = false; tick(4); K.right = true; } tick(20);
    K.right = false; K.left = true; let rev = 0, face = 0, zero = 0; const x0 = p.x;
    tick(30, (i) => { if (!face && p.facing < 0) face = i + 1; if (!zero && p.vx < 0) zero = i + 1; if (!rev && p.vx <= -B * 0.95) rev = i + 1; });
    const lost = 30 / 60 - (x0 - p.x) / B; num[spr ? 'turnSprint' : 'turn'] = { face: r2(face / 60), zero: r2(zero / 60), full: r2(rev / 60), lost: r2(lost) };
  }
  // 점프
  const jump = (hold, run, air = 0) => {
    reset(fl.x0 + 60); if (run) { K.right = true; tick(14); }
    const y0 = p.bottom, x0 = p.x; let mn = y0, n = 0, na = 0; K.jump = true;
    const per = air ? [0] : null;
    tick(140, (i) => {
      if (i + 1 === hold) K.jump = false;
      if (air && p.vy >= 0 && na < air && !p.onGround) { K.jump = false; tick(1); K.jump = true; na++; n++; per.push(r1(y0 - p.bottom)); }
      mn = Math.min(mn, p.bottom); n++; return !(p.onGround && i > 2);
    });
    return { apex: r2(y0 - mn), air: r2(n / 60), reach: r1(p.x - x0), per };
  };
  const J = jump(60, false); num.apex = J.apex; num.airT = J.air;
  const SJ = jump(3, false); num.hopApex = SJ.apex; num.hopT = SJ.air;
  { const j = jump(60, true); num.reach = j.reach; num.reachT = j.air; }
  { const j = jump(60, true, 9); num.multiApex = j.apex; num.multiReach = j.reach; num.multiT = j.air; }
  // 같은 턱까지 닿는 거리(위 2칸 발판에 올라서는 순간의 가로 거리)
  { reset(fl.x0 + 60); K.right = true; tick(14); const y0 = p.bottom, x0 = p.x; K.jump = true; let at = 0; tick(90, () => { if (p.vy > 0 && p.bottom >= y0 - 96) { at = p.x - x0; return false; } }); num.reachUp2 = r1(at); }
  // 벽차기
  if (p.ch.move.wallJump) {
    const cx = Math.floor((fl.x0 + 600) / TILE), sv = []; for (let ty = best.ty - 9; ty < best.ty; ty++) { sv.push([ty, m.typeAt(cx, ty)]); m.set(cx, ty, 1); }
    reset(cx * TILE - 120); K.right = true; K.jump = true; let y1 = 0, x1 = 0, st = 0, mn = 1e9, n = 0;
    tick(140, (i) => { if (!st && p.hitWallDir && p.vy > 0) { K.jump = false; tick(1); y1 = p.bottom; x1 = p.x; K.jump = true; K.right = false; K.left = true; st = 1; } if (st) { n++; mn = Math.min(mn, p.bottom); if (p.onGround) return false; } });
    num.wall = { up: r1(y1 - mn), away: r1(x1 - p.x), t: r2(n / 60) };
    for (const [ty, t] of sv) m.set(cx, ty, t);
  }
  // 포고: 아래 공격을 맞힌 뒤 오르는 높이
  { const d = p.moveSet.down; if (d?.pogo) { reset(); p.y -= 300; p.vy = 0; p.onGround = false; tick(1); const y0 = p.bottom; p.vy = -d.pogo; p.jumpCut = true; let mn = y0, n = 0; tick(80, () => { n++; mn = Math.min(mn, p.bottom); return p.bottom < y0 + 1; }); num.pogo = { up: r1(y0 - mn), t: r2(n / 60) }; } }
  // 솟구치는 위 공격
  { const u = p.moveSet.up; if (u?.vy < 0) { reset(); const y0 = p.bottom; K.up = true; K.attack = true; let mn = y0, n = 0; tick(100, (i) => { if (i === 2) { K.up = false; K.attack = false; } n++; mn = Math.min(mn, p.bottom); return !(p.onGround && i > 3); }); num.upMove = { up: r1(y0 - mn), t: r2(n / 60) }; } }
  // 대시 (서서 · 공중)
  const dash = (air) => {
    reset(fl.x0 + 200); if (air) { p.y -= 250; p.vy = 0; p.onGround = false; tick(1); }
    const x0 = p.x, y0 = p.y; K.dash = true; let inv = 0, n = 0, first = 0, x1 = x0, stop = 0; const xs = []; const buf = p.buffs.invincible; p.buffs.invincible = 0;
    tick(40, (i) => { if (i === 2) K.dash = false; if (p.invuln) inv++; if (p.dashT > 0) n++; xs.push(p.x - x0); if (!first && p.x - x0 > 2) first = i + 1; if (!stop && i > 3 && Math.abs(p.vx) < 30) { stop = i + 1; } });
    p.buffs.invincible = buf;
    let again = 0; reset(fl.x0 + 200); K.dash = true; tick(2); K.dash = false; for (let i = 3; i < 60 && !again; i++) { K.dash = i % 2 === 0; const a = p.lastDashT; tick(1); if (p.lastDashT !== a) again = i; }
    return { px: r1(xs[xs.length - 1]), in5: r1(xs[4]), firstMove: first, stopT: r2(stop / 60), inv: r2(inv / 60), dashN: n, cycle: r2((again - 1) / 60) };
  };
  // 달려 뛰어 꼭짓점에서 공중 대시하고 내려앉을 때까지 (가장 넓은 틈)
  { reset(fl.x0 + 60); K.right = true; tick(14); const x0 = p.x; let done = 0; K.jump = true; tick(140, (i) => { if (!done && p.vy >= 0 && i > 3) { done = 1; K.dash = true; } else if (done === 1) { done = 2; K.dash = false; } return !(p.onGround && i > 4); }); num.dashReach = r1(p.x - x0); }
  num.dash = dash(false); num.airDash = dash(true).px;
  if (!INPUT) return out;

  // ───── 입력 응답표 ─────
  const rows = (out.rows = []), ms = p.moveSet;
  let ev = null;
  const hook = (o, k, nm) => { const f = o[k]; o[k] = function (...a) { if (ev) ev[nm] = true; return f.apply(this, a); }; };
  hook(p, 'startMove', 'attack'); hook(p, 'startDash', 'dash');
  const jv0 = p.handleJump; p.handleJump = function (...a) { const v = this.vy, c = this.onGround, f = jv0.apply(this, a); if (ev && this.vy < v - 100 && this.vy < -100) ev.jump = true; return f; };
  // 상황 만들기: enter() 뒤 phaseTick 만큼 더 진행하고 누른다
  const ctxs = [];
  const phases = (mv) => { const s = p.atkSpeedMul, N = (t) => Math.max(1, Math.round((t / s) * 60)), a = [['준비', Math.max(1, Math.floor(N(mv.hit[0]) / 2))], ['판정', N(mv.hit[0]) + 1], ['회수', N(mv.hit[1]) + 2]]; const late = N(mv.dur) - 4; if (late > N(mv.hit[1]) + 3) a.push(['회수끝', late]); return a; };
  ctxs.push(['서기', () => reset(), 0]);
  ctxs.push(['달리기', () => { reset(fl.x0 + 100); K.right = true; tick(14); }, 0]);
  ctxs.push(['질주', () => { reset(fl.x0 + 60); K.right = true; tick(4); K.right = false; tick(4); K.right = true; tick(16); }, 0]);
  ms.ground.forEach((mv, i) => { for (const [ph, n] of phases(mv)) ctxs.push([`콤보${i + 1} ${ph}`, () => { reset(); p.chain = i; p.startMove(w, mv, 'ground'); }, n]); });
  ms.air.forEach((mv, i) => { for (const [ph, n] of phases(mv)) ctxs.push([`공중공격${i + 1} ${ph}`, () => { reset(); K.jump = true; tick(12); K.jump = false; p.jumpCut = true; p.chain = i; p.startMove(w, mv, 'air'); }, n]); });
  for (const [ph, n] of [['1틱', 1], ['4틱', 4], ['9틱', 9]]) {
    ctxs.push([`대시 ${ph}`, () => { reset(); K.dash = true; tick(1); K.dash = false; }, n]);
    ctxs.push([`공중대시 ${ph}`, () => { reset(); p.y -= 220; p.vy = 0; p.onGround = false; tick(1); K.dash = true; tick(1); K.dash = false; }, n]);
  }
  ctxs.push(['착지 순간', () => { reset(); K.jump = true; tick(4); tick(20); K.jump = false; tick(120, () => !p.onGround); }, 0]);
  ctxs.push(['착지 앞 8틱', () => { reset(); K.jump = true; tick(3); let n = 0; tick(120, () => { n++; return !p.onGround; }); reset(); K.jump = true; tick(3); p.airJumpsLeft = 0; p.airDashUsed = true; tick(20); K.jump = false; tick(n - 29); p.airJumpsLeft = 0; }, 0]);
  ctxs.push(['공중공격 착지', () => { reset(); const a = ms.air[ms.air.length - 1], N = Math.round((a.hit[1] / p.atkSpeedMul) * 60) + 2; K.jump = true; tick(4); let n = 0; tick(120, () => { n++; return !p.onGround; }); reset(); K.jump = true; tick(4); tick(20); K.jump = false; tick(Math.max(1, n - N - 21)); p.chain = ms.air.length - 1; p.startMove(w, a, 'air'); tick(60, () => !p.onGround); }, 0]);
  const hurt = () => { reset(); p.hurtT = 0.28; p.vx = -200; p.vy = -280; p.onGround = false; tick(1); };
  ctxs.push(['피격 처음', hurt, 2]); ctxs.push(['피격 끝 9틱 앞', hurt, 7]);
  const freeze = (i) => () => { reset(); p.chain = i; p.startMove(w, ms.ground[i], 'ground'); tick(Math.round((ms.ground[i].hit[1] / p.atkSpeedMul) * 60) - 1); w.hitstop = 8 / 60; tick(1); };
  ctxs.push(['역경직 콤보1', freeze(0), 1]); ctxs.push(['역경직 마무리', freeze(ms.ground.length - 1), 1]);
  const hitEnd = (mv) => mv.hit[1];
  // 규칙이 허락하는가 (지금 상태에서 다음 틱에)
  const allow = (act) => {
    if (w.hitstop > 0 || p.hurtT > 0) return false;
    const mv = p.move, t = (p.moveT + 1 / 60) * p.atkSpeedMul, after = !mv || p.moveT * p.atkSpeedMul > hitEnd(mv) || p.moveT * p.atkSpeedMul >= (mv.cancel ?? mv.dur);
    if (act === 'dash') return after && p.dashCool <= 1 / 60 + 1e-6 && (p.onGround || !p.airDashUsed) && !(p.dashT > 0);
    if (act === 'jump') return p.onGround || p.coyote > 1 / 60 || p.airJumpsLeft > 0;
    if (act === 'attack') { if (!mv) return true; const last = !p.moveSet[p.chainKind]?.[p.chain + 1] || mv.finisher; if (p.onGround && p.chainKind === 'air' && p.moveT * p.atkSpeedMul > hitEnd(mv)) return true; return !last && p.chainKind ? p.moveT * p.atkSpeedMul >= mv.cancel : false; }
    return !(mv && !mv.canMove) && !(p.dashT > 0);
  };
  for (const [name, enter, wait] of ctxs) for (const act of ['attack', 'jump', 'dash', 'left']) {
    // 1) 누르지 않은 흐름에서 허락되는 첫 틱
    enter(); ev = null; if (wait) tick(wait);
    let first = -1; for (let i = 0; i < 70 && first < 0; i++) { if (allow(act)) first = i; else tick(1); }
    // 2) 같은 상황에서 누르기 (3틱 누르고 뗀다; 방향은 누르고 있는다)
    enter(); if (wait) tick(wait); ev = {};
    if (act === 'left') { K.right = false; }
    let ans = -1; K[act] = true;
    const x0 = p.x;
    tick(75, (i) => {
      if (i === 2 && act !== 'left') K[act] = false;
      const x = p.x;
      const ok = act === 'left' ? (p.vx < -15 && !(p.move && !p.move.canMove) && !(p.hurtT > 0)) || (p.facing < 0 && !p.move) : act === 'dash' ? ev.dash && p.dashT > 0 && Math.abs(p.vx) > 300 : ev[act];
      if (ok) { ans = i; return false; }
    });
    up(); ev = null;
    rows.push({ ctx: name, act, first, ans, early: first > 9, late: ans < 0 ? null : first < 0 ? 0 : ans - first, wait: ans < 0 ? null : ans });
  }
  out.sum = { n: rows.length, lost: rows.filter((r) => r.ans < 0).length, lost016: rows.filter((r) => r.ans < 0 && !r.early).length, late: rows.filter((r) => r.ans >= 0 && r.late > 2).length, worst: Math.max(...rows.map((r) => r.late ?? 0)) };
  return out;
}

const res = [];
const q = HEROES.slice();
await Promise.all([0, 1].map(async () => { while (q.length) { const h = q.shift(); try { res.push(await openHero(h)); } catch (e) { console.log(h, 'ERROR', String(e.message).split('\n')[0]); process.exitCode = 1; } } }));
res.sort((a, b) => HEROES.indexOf(a.char) - HEROES.indexOf(b.char));
await browser.close(); srv.close?.();
for (const r of res) {
  const n = r.num, o = (x) => JSON.stringify(x).replace(/"/g, '');
  console.log(`${r.char.padEnd(7)} run ${n.run} t95 ${n.t95} full ${n.tFull} | sprint ${n.sprint} after ${n.sprintAt} | stop ${n.stopPx}px ${n.stopT}s spr ${n.sprintStopPx} | turn ${o(n.turn)} spr ${o(n.turnSprint)}`);
  console.log(`        apex ${n.apex} air ${n.airT} | hop ${n.hopApex}/${n.hopT} | reach ${n.reach} up2 ${n.reachUp2} | multi ${n.multiApex}/${n.multiReach}/${n.multiT} | wall ${o(n.wall ?? '-')} pogo ${o(n.pogo ?? '-')} up ${o(n.upMove ?? '-')} | dash ${o(n.dash)} air ${n.airDash} jump+airdash ${n.dashReach}`);
  if (r.sum) {
    console.log(`        input ${r.sum.n} pairs: lost ${r.sum.lost} (pressed ≤0.16 s early: ${r.sum.lost016}), later than 2 ticks ${r.sum.late}, worst ${r.sum.worst}`);
    if (flag('rows')) for (const x of r.rows) if (x.ans < 0 || x.late > 2) console.log(`          ${x.ctx} + ${x.act}: ${x.ans < 0 ? 'LOST' + (x.early ? ' (>0.16 s early)' : '') : `late ${x.late}`} (allowed ${x.first}, answer ${x.ans})`);
  }
  if (r.errs.length) { console.log('        ERR ' + r.errs.slice(0, 3).join(' | ')); process.exitCode = 1; }
  if (flag('check') && r.sum && (r.sum.lost016 || r.sum.late)) process.exitCode = 1;
}
if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify(res, null, 1));
