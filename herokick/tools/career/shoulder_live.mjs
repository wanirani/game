// tools/career/shoulder_live.mjs — shoulder_check.mjs 의 브라우저 쪽: 시험 자세를 게임의 코드로(live) · 상점의 방(room) · 진짜 경기(match). 담당 tools.
// 고르는 나무(--root)에 이 검사가 없어도 된다: 화면이 찾는 tools/career/shoulder_*.{js,mjs} 는 이 폴더의 것을 준다. 게임의 파일은 고치지 않고, 읽는 구멍 두 줄만 받아 가는 길에 끼운다
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { shoulderPage } from './shoulder_page.js';
import { POSES, WAY, faults } from './shoulder_shape.mjs';
import { follow } from './shoulder_body.mjs';
import { DIRS } from './shoulder_shape.mjs';
import { rowsOf, judge, say, needOf } from './shoulder_motion.mjs';

export const STYLES = { cele: ['fist', 'hop', 'clap', 'punch', 'tea', 'photo', 'baby', 'point', 'stroll', 'ring', 'phone', 'slide', 'fold', 'wide', 'flip', 'spin', 'zen'].map((x) => 'ce_' + x), shot: ['basic', 'toe', 'blast', 'zone', 'calm', 'volley', 'bend', 'cannon', 'stance'].map((x) => 'sh_' + x), drib: ['basic', 'bull', 'scissor', 'shield', 'twotouch', 'drag', 'upright', 'samba', 'close'].map((x) => 'dr_' + x) };
export const TICKS = { cele: 24 + 160 + 24, shot: 138 * 2, drib: 226 * 2 };      // 축하 한 바퀴 · 슛 둘 · 드리블 두 바퀴 (속임이 두 쪽)

export async function chromium() { let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire('/usr/lib/node_modules/')('playwright'); } return pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio'] }); }
/** 읽는 구멍: 이 검사의 파일 · 일반 선수의 도형에 조각 이름 · 방의 손잡이 */
export async function holes(page, HERE) {
  const edit = async (r, list) => { const q = await r.fetch(); let s = await q.text(); for (const [a, b] of list) { if (!s.includes(a)) throw new Error('shoulder_live: 게임의 글이 바뀌었다: ' + a); s = s.replace(a, b); } await r.fulfill({ response: q, body: s }); };
  await page.route('**/tools/career/shoulder_*', (r) => { const f = path.join(HERE, path.basename(new URL(r.request().url()).pathname)); return fs.existsSync(f) ? r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(f, 'utf8') }) : r.continue(); });
  await page.route('**/src/gfx/chars/generic.js*', (r) => edit(r, [['  geo.userData.top = top;', '  geo.userData.parts = list.map(([n, p]) => [n, p.n]);\n  geo.userData.top = top;']]));
  await page.route('**/src/gfx/lookroom.js*', (r) => edit(r, [
    ['  return { open, info: ()', `  window.__rm = { peek: () => ({ actor, reading, live, busy, show }), run: () => { spin.position.set(0, 0, 0); spin.rotation.set(0, 0, 0); spin.updateMatrix(); spin.matrixWorld.identity(); show.run(1, ball); }, draw: (yaw = 0) => { const y = cur.yaw; plain = true; cur.yaw += yaw; draw(); cur.yaw = y; } };\n  return { open, info: ()`],
    ['  function tick(now) {', '  function tick(now) { if (window.__held) { raf = 0; return; }'], ['    r.render(scene, cam);', '    const undo_ = window.__pre ? window.__pre(actor) : null; r.render(scene, cam); if (undo_) undo_();']]));
}
/** 상점의 방: 한 사람 (키 · 몸무게)이 서 있다 */
export async function openRoom(b, base, HERE, size = 1) {
  const c = await b.newContext({ viewport: { width: 1000, height: 755 }, deviceScaleFactor: size, hasTouch: true, isMobile: true }), p = await c.newPage(); p.errors = []; p.on('pageerror', (e) => p.errors.push(String(e).slice(0, 200)));
  await holes(p, HERE); await p.goto(base + '/?textzoom=1.3&quality=high', { waitUntil: 'commit' }); await p.waitForFunction(() => document.documentElement.dataset.hk === 'ready', null, { timeout: 90000 });
  await p.evaluate(shoulderPage); return p;
}
/** def = { h, w, long } 일반 선수 | 영웅의 정의 */
export const wear = (p, o) => p.evaluate(async (o) => {
  const ctx = window.__hk.ctx, wait = (ms) => new Promise((r) => setTimeout(r, ms)); window.__held = false;
  for (let i = 0; i < 200 && !(ctx.portraits && ctx.portraits.lookRoom); i++) await wait(100);
  let room = window.__room; if (!room) { room = window.__room = await ctx.portraits.lookRoom(); room.el.style.cssText = 'position:fixed;left:0;top:0;width:460px;height:560px;z-index:9999'; document.body.append(room.el); }
  const G = await import('/src/career/state.js'), BP = await import('/src/career/attrs.js'), saves = await fetch('/tools/career/saves/t6.json').then((r) => r.json()), doc = G.migrate(saves.FW_season2).doc, me = doc.me || doc.player || doc, P = me.look ? me : me.p || doc.p;
  const old = window.__rm.peek().actor, look = { ...P.look }; if (o.long) look.acc = (await import('/src/gfx/chars/generic.js')).LONG_SLEEVE ?? 3;
  room.show({ id: 'sh' + JSON.stringify(o), kind: 'custom', ext: {}, look, build: o.build ?? BP.buildOf(o.h ?? 178, o.w ?? 72), height: (o.h ?? 178) / 100, role: 'FW', no: 7, name: 'x', nameEn: 'X', club: '' }, { view: 'body', calm: true, ruler: null });
  for (let i = 0; i < 600; i++) { const k = window.__rm.peek(); if (k.actor && k.actor !== old && !k.busy && i > 5) break; await wait(30); }
  return (window.__rm.peek().actor.skinned.geometry.userData.parts || []).map((x) => x[0]);
}, o);
/** 한 가지를 처음으로 되돌려 손으로 넘기게 세운다 */
export const cue = (p, shelf, id) => p.evaluate(async ([shelf, id]) => {
  const R = window.__rm, room = window.__room, wait = (ms) => new Promise((r) => setTimeout(r, ms)); window.__held = false;
  room.play(null); await wait(80); const k0 = R.peek().show; if (k0) k0.turn = 0; room.play({ shelf, id });
  for (let i = 0; i < 1500; i++) { const k = R.peek(); if (k.live && k.show && k.show.id === id && k.show.actor === k.actor) break; await wait(10); } window.__held = true; for (let i = 0; i < 400 && R.peek().reading; i++) await wait(5);
  const S = R.peek().show, a = R.peek().actor; if (!S || S.id !== id) throw new Error('방이 ' + id + ' 를 시작하지 않는다');
  Object.assign(S, { i: 0, n: 0, turn: 0, hold: 0, fresh: true }); Object.assign(S.p, { speed: 0, vx: 0, vz: 0, act: null, state: 'idle', stateTick: 0, hasBall: false, stride: 0 }); S.b.vx = S.b.vy = S.b.vz = 0; S.toy.tick = S.toy.simTick = 0; a.animator.reset(); if (a.animator.mo) a.animator.mo.reset(); if (a.__hold) a.__hold = null;
}, [shelf, id]);
/** 넘기며 적는다 → { F, rest, k, tag, S: [{ f, side, m, lift }] } 팔을 든 틱에서는 모양도 */
export const walk = (p, n, every, turns = false) => p.evaluate(([n, every, turns]) => {
  const R = window.__rm, SP = window.__SP, S = R.peek().show, a = R.peek().actor, F = [], tag = [], M = []; const last = { L: -99, R: -99 };
  for (let f = 0; f < n; f++) {
    R.run(); const q = SP.frame(a); F.push(q); tag.push((S.beats[S.i] || [''])[0]);
    const chest = q.chest, inv = [-chest[0], -chest[1], -chest[2], chest[3]]; for (const s of ['L', 'R']) { const d = SP.Z.un(SP.Z.sub(q.p['forearm' + s], q.p['arm' + s])), t = SP.Z.cross(inv, d), y = d[1] + 2 * (inv[3] * t[1] + inv[2] * t[0] - inv[0] * t[2]), lift = Math.acos(Math.max(-1, Math.min(1, -y))) * 57.29578; if (lift > 58 && f - last[s] >= every) { last[s] = f; M.push({ f, side: s, lift, m: SP.shape(a, s)[s], q: turns ? SP.turns(a) : null }); } }
  }
  return { F, tag, rest: SP.rest(a), k: SP.scale(a), M };
}, [n, every, turns]);

const deg = (x) => x.toFixed(0) + '도';
export async function run({ ROOT, HERE, LIST, live, room, match, ok, reportShape, arg }) {
  const { startServer } = await import(pathToFileURL(path.join(ROOT, 'tools/serve.mjs')).href), srv = await startServer({ port: 0, root: ROOT, quiet: true }), base = srv.url.replace(/\/$/, ''), b = await chromium();
  const few = (L, f, g, quiet) => { for (const x of LIST ? L : L.slice(0, f)) g(x); if (!LIST && !quiet && L.length > f) console.log(`      … 그리고 ${L.length - f}줄 더 (--list)`); };
  try {
    if (live || room) {
      const p = await openRoom(b, base, HERE);
      if (live) for (const o of [{ build: 0.8, h: 178 }, { build: 1, h: 178 }, { build: 1.25, h: 178 }, { build: 1, h: 178, long: true }]) {
        const name = `게임이 움직인 몸 · ${o.build < 1 ? '마름' : o.build > 1 ? '큼' : '보통'}${o.long ? ' 긴소매' : ''}`, parts = await wear(p, o); if (o.long && !parts.includes('gk_sleeves')) { ok(false, name, '긴 소매를 입히지 못했다'); continue; }
        await cue(p, 'cele', 'ce_fist');
        const rows = await p.evaluate(([L]) => { const R = window.__rm, SP = window.__SP, a = R.peek().actor, out = []; const S = R.peek().show, still = (n) => { for (let i = 0; i < n; i++) { S.i = 0; S.n = 5; R.run(); } }; still(20); for (const q of L) { SP.hold(a, q); still(24); const upOf = () => { const J = SP.skin(a).J, B = SP.body(a).J, e = (o) => Math.asin(SP.Z.un(SP.Z.sub(o.armL, o.shoulderL))[1]) * 57.29578; return e(J) - e(B); }, over = upOf() - q.clav[0]; if (Math.abs(over) > 3) { SP.hold(a, { ...q, clav: [q.clav[0] - over, q.clav[1]] }); still(24); /* 게임이 어깨뼈를 스스로 올리는 나무: 두 번 올라가지 않게 */ } const m = SP.shape(a), s = SP.skin(a); for (const c of ['L', 'R']) { const d = SP.Z.un(SP.Z.sub(s.J['forearm' + c], s.J['arm' + c])), u = SP.Z.un(SP.Z.sub(s.J['arm' + c], s.J['shoulder' + c])), u0 = SP.Z.un(SP.Z.sub(s.B.J['arm' + c], s.B.J['shoulder' + c])); out.push({ ...q, side: c, m: m[c], got: Math.acos(Math.max(-1, Math.min(1, -d[1]))) * 57.29578, up: (Math.asin(u[1]) - Math.asin(u0[1])) * 57.29578 }); } } SP.hold(a, null); return out; }, [POSES.map(([lift, way]) => ({ lift, way, clav: follow(lift, DIRS[way]) }))]);
        const off = rows.filter((r) => Math.abs(r.got - r.lift) > 15); if (off.length) ok(false, name + ' · 시험 자세', `게임이 팔을 다른 곳으로 옮긴다: ${off.slice(0, 3).map((r) => `${r.lift}도 ${WAY[r.way]} → ${deg(r.got)}`).join(', ')}`);
        for (const r of rows) r.bad = faults(r.m, r.lift); reportShape(name, rows);
      }
      if (room) {
        await wear(p, {}); const sum = { lag: 0, n: 0, s: 0, t: 0 };
        for (const [shelf, ids] of Object.entries(STYLES)) for (const id of ids) {
          let r; try { await cue(p, shelf, id); r = await walk(p, TICKS[shelf], 9); } catch (e) { ok(false, '방 · ' + id, String(e.message).slice(0, 200)); continue; }
          const rows = rowsOf(r.F, r.rest, r.k), bad = judge(rows, { raise: () => shelf === 'cele', kick: (i) => r.tag[i] === 'kick', skip: (i) => i < 12 }), S = r.M.map((x) => ({ ...x, bad: faults(x.m, x.lift).filter((y) => y[0] !== 'edge') })).filter((x) => !(rows[x.side][x.f].back > 0)), thin = S.filter((x) => x.bad.length), sick = S.length > 2 && thin.length > 0.4 * S.length, hole = thin.filter((x) => x.m.root < 0.6).length > 1; sum.s += S.length; sum.t += thin.length;
          for (const s of ['L', 'R']) for (const q of rows[s]) if (q.lift > 90) { sum.n++; sum.lag += q.up / needOf(q.lift); }
          const top = Math.max(...rows.L.map((q) => q.lift), ...rows.R.map((q) => q.lift)), name = '방 · ' + id;
          if (!bad.length && !sick && !hole) { ok(true, name, `팔 ${deg(top)}까지`); continue; }
          for (const k of new Set(bad.map((x) => x.what))) { const L = bad.filter((x) => x.what === k).sort((x, y) => (LIST ? x.at - y.at : y.v * y.n - x.v * x.n)); few(L, 1, (x) => ok(false, name, `${say(x)} [${r.tag[x.at]}]${LIST || L.length < 2 ? '' : ` · 모두 ${L.length}번 ${L.reduce((q, z) => q + z.n, 0)}프레임`}`), true); }
          if (sick || hole) { const w = thin.sort((x, y) => y.bad.length - x.bad.length || x.m.root - y.m.root)[0]; ok(false, name + ' · 모양', `팔을 든 ${S.length}틱 가운데 ${thin.length}틱이 어김. ${w.f}번째 ${w.side === 'L' ? '왼' : '오른'}팔 ${deg(w.lift)}: ${w.bad.map((x) => x[2]).join(' · ')}`); }
        }
        ok(sum.t <= 0.15 * sum.s, '방 · 팔을 든 모든 틱의 모양', `${sum.s}번 가운데 ${sum.t}번이 어김 (${((100 * sum.t) / sum.s).toFixed(0)}%, 사람의 몸은 같은 자세에서 6%, ≤ 15%)`);
        await party(p, ok, few);
        console.log(`      방에서 팔이 90도 넘게 올라간 ${sum.n}번, 어깨뼈는 사람이 따라갈 만큼의 평균 ${sum.n ? (sum.lag / sum.n).toFixed(2) : '·'} 배`);
      }
      if (p.errors.length) ok(false, '방 · 화면의 오류', p.errors.slice(0, 3).join(' | ')); await p.close();
    }
    if (match) await matches({ ROOT, HERE, base, b, ok, few, arg });
  } finally { await b.close(); await srv.close(); }
}

/** 보아도 틀림으로 세지 않는 클립과 까닭 */
const LEAVE = { joy_archer: '활을 당기는 손은 귀 뒤로 간다', shot: '옛 차기: 새 차기(kick2)가 없을 때만 쓴다', pass: '옛 차기: 새 차기(kick2)가 없을 때만 쓴다' };
/** 축하 · 머리받기 · 문지기 · 차기의 클립을 게임의 배우에 그대로: 상점에 없는 버릇과 영웅의 축하도 아래팔이 머리를 뚫지 않는가 (어깨뼈는 방과 경기에서 본다) */
async function party(p, ok, few) {
  const L = await p.evaluate(async () => {
    const R = window.__rm, SP = window.__SP, a = R.peek().actor, C = window.__hk.ctx.chars, lib = C.lib, out = []; await C.loadParty();
    for (const g of ['joy2', 'emote', 'react', 'air2', 'keeper', 'soccer', 'kick2']) { for (const n of lib.names(g)) { if (/_l$/.test(n) || !C.src.has(n)) continue; const m = C.src.meta(n), D = Math.min(6, (m && m.dur) || 1), F = []; for (let i = 0; i <= D * 30; i++) { a.pose(n, i / 30); F.push(SP.frame(a)); } out.push({ n, F }); } }
    return { out, rest: SP.rest(a), k: SP.scale(a) };
  });
  if (!L.out.length) { ok(false, '축하 클립', '클립의 이름을 찾지 못했다'); return; } let clean = 0;
  for (const c of L.out) { const bad = judge(rowsOf(c.F, L.rest, L.k), { skip: (i) => i < 2 }).filter((x) => /behind|inside|trunk|back/.test(x.what)); if (!bad.length) { clean++; continue; } if (LEAVE[c.n]) { console.log(`      클립 · ${c.n}: ${say(bad[0])} → 세지 않음 (${LEAVE[c.n]})`); continue; } for (const k of new Set(bad.map((x) => x.what))) ok(false, '클립 · ' + c.n, say(bad.filter((x) => x.what === k).sort((x, y) => y.v - x.v)[0]) + ' (초당 30장)'); }
  ok(clean > 0, '축하 클립', `${L.out.length}개 가운데 ${clean}개가 깨끗하다`);
}

/** 팔을 드는 것이 그 동작인 상태: 팔꿈치가 어깨 위로 가도 된다 */
const RAISE = /emote|aerial|down|getup|gk|dive|save|stun|charge.*special|special|ult|cine|throw|cheer|sad|celebrate|win|lose|knock|hit|parry|launch|attack|swing|grab/i;
const CLIP = /^(joy|gk|hd|air|jp|cast|power|flex|cheer|celebrate|call|point|proc:st|ov_|vl_)|_up$|throw/;
async function matches({ ROOT, HERE, base, b, ok, few, arg }) {
  const MP = await import(pathToFileURL(path.join(ROOT, 'tools/motion_probe.mjs')).href), { matchIntent } = await import(pathToFileURL(path.join(ROOT, 'tools/motion_probe_sim.mjs')).href);
  for (const m of String(arg('matches', '0,1')).split(',').map(Number)) {
    const t0 = Date.now(), wrap = { newPage: async (o) => { const p = await b.newPage(o); await holes(p, HERE); return p; } }, page = await MP.openPage(wrap, base, { quality: 'low' }); await MP.go(page, await matchIntent(m)); await page.evaluate(shoulderPage);
    const by = new Map(), sum = { n: 0, lag: 0 }, chunk = +arg('chunk', 240); let F = null, meta = null, ticks = 0, end = false;
    while (!end && ticks < +arg('ticks', 5200) && Date.now() - t0 < +arg('seconds', 75) * 1000) {
      const r = await page.evaluate((n) => { const MP = window.__MP, SP = window.__SP, A = MP.ctx.chars.actors, F = A.map(() => []), T = A.map(() => []); let end = false; for (let i = 0; i < n; i++) { MP.step(1); const M = MP.hk.match; if (!M || M.phase === 'fulltime' || M.phase === 'ended') { end = true; break; } A.forEach((a, j) => { const q = M.players[j]; if (!a.root.visible) { F[j].push(null); T[j].push(''); return; } F[j].push(SP.frame(a)); T[j].push(`${M.tick}|${q.state}|${q.sub || ''}|${a.animator.clip || (a.animator.cur && a.animator.cur.name) || ''}|${M.phase}|${q.tp || (a.animator.mo && a.animator.mo.has < 2) ? 1 : 0}|${a.animator.mo && a.animator.mo.up && a.animator.mo.up.w > 0.3 ? a.animator.mo.up.name : ''}`); }); } return { F, T, end, rest: A.map(SP.rest), k: A.map(SP.scale), who: A.map((a) => a.heroId) }; }, chunk);
      end = r.end; ticks += r.F[0].length; meta = r; F = r.F;
      F.forEach((L, j) => {
        const T = r.T[j], G = []; let cut = true, was = null; const at = []; L.forEach((f, i) => { if (!f) { cut = true; return; } const t = T[i].split('|'), h = f.p.hips; f.cut = cut || t[5] === '1' || (was && (was[1] !== t[4] || Math.hypot(h[0] - was[0][0], h[2] - was[0][2]) > 0.5)); was = [h, t[4]]; cut = false; /* 자리를 옮긴 틱 · 장면이 바뀐 틱 · 자세를 새로 시작한 틱(mo.has < 2: 리플레이로 겹쳐 넘기는 순간)은 이어지지 않는다 */ G.push(f); at.push(t); }); if (!G.length) return;
        const rows = rowsOf(G, r.rest[j], r.k[j]); for (const s of ['L', 'R']) for (const q of rows[s]) if (q.lift > 90) { sum.n++; sum.lag += q.up / needOf(q.lift); }
        const calm = (i) => RAISE.test(at[i][1] + ' ' + at[i][2]) || CLIP.test(at[i][3]) || at[i][6] === 'call_ball' /* 윗몸에 얹은 클립: 달리며 손을 들어 공을 부른다 (call_ball) */ || at[i][4] !== 'play';
        for (const x of judge(rows, { raise: (i) => calm(i) || (j % 5 === 0 && r.who[j] !== undefined), skip: (i) => G[i].cut || (i && G[i - 1].cut), body: /^(me$|p\d|kr|\w+\.\d)/.test(r.who[j] || '') })) { const t = at[x.at], k = `${x.what} ${t[1]}${t[2] ? '/' + t[2] : ''}${t[3] ? ' ' + t[3] : ''}`; const o = by.get(k) || { n: 0, w: null, k }; o.n++; if (!o.w || x.v > o.w.v) { o.w = x; o.who = r.who[j]; o.tick = t[0]; } by.set(k, o); }
      });
    }
    const name = `경기 ${m} (${m % 2 ? '영웅' : '동네 선수'})`, L = [...by.values()].sort((x, y) => y.n - x.n);
    if (!L.length) ok(true, name, `${ticks}틱 × 열 사람, 어긴 것 없음`);
    few(L, 8, (o) => ok(false, `${name} · ${o.k.replace(/^\S+ /, '')}`, `${o.n}번. ${say(o.w)} [${o.who} 틱 ${o.tick}]`));
    console.log(`      ${name}: ${ticks}틱 × 열 사람, ${((Date.now() - t0) / 1000).toFixed(0)}초. 팔이 90도 넘게 올라간 ${sum.n}번, 어깨뼈는 사람의 평균 ${sum.n ? (sum.lag / sum.n).toFixed(2) : '·'} 배`);
    if (page.errors && page.errors.length) ok(false, name + ' · 화면의 오류', page.errors.slice(0, 3).join(' | ')); await page.close();
  }
}
