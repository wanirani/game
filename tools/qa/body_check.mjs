// 인물 비율·걸음 검사 (owner: BODY) — 영웅마다 서기·전투 자세·걷기·달리기·질주의 무릎 각, 등신, 발 미끄러짐, 두 발이 뜬 프레임을 잰다.
// node tools/qa/body_check.mjs [--heroes kael,bran,…] [--root TREE] [--json FILE] [--strip DIR] [--gaits run,sprint,walk] [--cls id] [--h 726]
//   골격은 render/hero.js 의 BODY_PROBE 에서 읽는다 (화면이 아니라 그 프레임에 실제로 그린 관절). 게임을 1/60초씩 진행하며 진짜 입력으로 달린다.
//   --strip DIR: 달리기 한 주기의 그림을 단색 배경에 크게 저장한다 (DIR/<hero>_<gait>.png, 12장 + 선 자세 2장)
//   --seq stop,turn,air,land,dash,stance,idle: 그 동작의 프레임 띠도 저장한다 (--strip 과 함께)
// 기준(끝 코드 1): 서기 무게 다리 무릎 < 18°, 서기 95% 이상, 등신 6.7~7.4, 카엘 코트 굽음 ≥ 25°·밑단 늦음 3~5프레임·멈춘 뒤 2~4번 흔들림, 달리기 접지 미끄러짐 < 2px(정속), 두 발이 뜬 프레임 ≥ 2/걸음, 미는 다리 ≥ 22°
import path from 'node:path';
import fs from 'node:fs';
import { launchBrowser, startStatic } from './lib/server.mjs';
import { freeze } from './lib/step.mjs';

const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const ROOT = path.resolve(String(opt('root', path.resolve(import.meta.dirname, '../..'))));
const HEROES = String(opt('heroes', 'kael,sera,victor,bran,lia,azel,isolde')).split(',');
const GAITS = String(opt('gaits', 'run,sprint,walk')).split(',');
const SEQ = String(opt('seq', '')).split(',').filter(Boolean);
const STRIP = opt('strip', null), JOBS = Number(opt('jobs', 2)), CLS = String(opt('cls', '')), Z = Number(opt('zoom', 3.2)), NST = Number(opt('n', 12));
// 턱 끝(원화에서 잰 값: 맨 위에서 몇 단위 아래, 키 90 기준) — 등신 = 선 키 ÷ (정수리~턱 × 머리 배율)
const CHIN = { kael: 12.0, sera: 14.5, victor: 13.2, bran: 11.8, lia: 12.7, azel: 12.0, isolde: 12.3 };
if (STRIP) fs.mkdirSync(STRIP, { recursive: true });
const srv = await startStatic(ROOT, { brotli: false });
const browser = await launchBrowser(['--mute-audio']);

async function runHero(char) {
  const ctx = await browser.newContext({ viewport: { width: 1000, height: 756 } });
  const page = await ctx.newPage(), errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load|fonts/.test(m.text())) errs.push(m.text().slice(0, 200)); });
  await page.goto(`${srv.origin}/index.html?scene=stage&stage=s04&char=${char}&nosw`);
  await page.waitForFunction(() => window.__game?.world?.player, null, { timeout: 90000 });
  await page.evaluate(async (cls) => {
    const g = window.__game; g.autoQualityOn = () => false; g._tier = 'high'; g.world.applyQuality?.();
    window.__hero = await import('/src/render/hero.js');
    window.__fmd = await import('/src/data/feel_move.js');
    window.__hp = await import('/src/render/hero_puppet.js');
    if (cls) { const pl = g.world.player; pl.hero.classId = cls; const st = await import('/src/game/stats.js'); pl.look = st.composeLook(pl.state, pl.hero); }
  }, CLS);
  for (let k = 0; k < 160; k++) {
    const ok = await page.evaluate(([char, cls]) => {
      const g = window.__game;
      for (let i = 0; i < 4 && /^(dialogue|bossIntro|story|document|companionJoin|tutorial)$/.test(g.top?.name ?? ''); i++) g.pop();
      if (g.world) { g.world.cutscene = false; g.world.inputLock = false; }
      try { window.__hero.drawHero(document.createElement('canvas').getContext('2d'), g.world.player, g.world, {}); } catch { /* */ }
      return Object.entries(window.__hero.puppetStatus()).some(([k2, v]) => k2.startsWith(char + '/' + (cls || '')) && v.state === 1);
    }, [char, CLS]);
    if (ok && k > 5) break;
    await page.waitForTimeout(100);
  }
  await freeze(page);
  const res = await page.evaluate(([char, GAITS, strip, Z, NST, chin, SEQ]) => {
    const g = window.__game, w = g.world, p = w.player, H = window.__hero;
    const cv = document.createElement('canvas'); cv.width = 64; cv.height = 64; const oc = cv.getContext('2d');
    const pop = () => { for (let k = 0; k < 4 && /^(dialogue|bossIntro|story|document|companionJoin|tutorial)$/.test(g.top?.name ?? ''); k++) g.pop(); w.cutscene = false; w.inputLock = false; };
    for (const e of w.entities) if (e !== p) e.dead = true;
    w.entities = w.entities.filter((e) => e === p);
    const key = (c, d) => window.dispatchEvent(new KeyboardEvent(d ? 'keydown' : 'keyup', { code: c, key: c, bubbles: true }));
    const D = 180 / Math.PI, r1 = (x) => Math.round(x * 10) / 10;
    // 넓은 평지로
    const m = w.map, T = 48; let best = null;
    const solid = (tx, ty) => { const t = m.typeAt(tx, ty); return t === 1 || t === m.SOLID; };
    const y0 = p.bottom;
    pop(); for (let i = 0; i < 40; i++) { window.__qaStep(1, false); pop(); }
    const x0 = p.x; void best; void solid; void T; void y0;
    const LIM = { a: x0, b: x0 };
    const probe = () => {
      const E = H.BODY_PROBE.e(), s = H.BODY_PROBE.sk(), K = E.K, P = E.P, hs = E.hs, fac = E.fac;
      const kn = (hx, hy, kx, ky, ax, ay) => { const a = Math.atan2(kx - hx, ky - hy), b = Math.atan2(ax - kx, ay - ky); return { knee: (a - b) * D, thigh: a * D, leg: Math.atan2(ax - hx, ay - hy) * D, use: Math.hypot(ax - hx, ay - hy) / (K.thigh + K.shin) }; };
      const L = [kn(s.hp1x, s.hp1y, s.k1x, s.k1y, s.a1x, s.a1y), kn(s.hp2x, s.hp2y, s.k2x, s.k2y, s.a2x, s.a2y)];
      const pt = (ax, ay, t, bx) => { const c = Math.cos(t), n = Math.sin(t), h = 2.8 * K.ls; return { x: p.cx + fac * hs * (ax + bx * K.ls * c - h * n), y: hs * (ay + bx * K.ls * n + h * c) }; };
      const F = [[pt(s.a1x, s.a1y, P.t1, 7.2), pt(s.a1x, s.a1y, P.t1, -2.4)], [pt(s.a2x, s.a2y, P.t2, 7.2), pt(s.a2x, s.a2y, P.t2, -2.4)]];
      return { L, F, py: P.py, hip: s.py * hs, lean: P.lean * D, ls: K.ls, hs, headK: K.pupHeadK, torso: K.torso, vx: p.vx, el: Math.abs(((Math.atan2(s.e1y - s.s1y, s.e1x - s.s1x) - Math.atan2(s.h1y - s.e1y, s.h1x - s.e1x)) * D + 540) % 360 - 180) };
    };
    const draw = () => { oc.setTransform(1, 0, 0, 1, 0, 0); H.drawHero(oc, p, w, {}); return probe(); };
    const shot = (o, i, n, lab) => {
      const [W, Hh] = [Math.round(130 * Z), Math.round(140 * Z)], col = i % 7, row = (i / 7) | 0;
      if (!o.width || o.__n !== n) { o.width = W * 7; o.height = Hh * Math.ceil(n / 7); o.__n = n; const c = o.getContext('2d'); c.fillStyle = '#4a4656'; c.fillRect(0, 0, o.width, o.height); }
      const c = o.getContext('2d'); c.save(); c.beginPath(); c.rect(col * W, row * Hh, W, Hh); c.clip();
      const gy = row * Hh + Hh * 0.9; c.fillStyle = '#26232e'; c.fillRect(col * W, gy, W, Hh);
      c.fillStyle = '#777'; for (let x = Math.floor((p.cx - 80) / 32) * 32; x < p.cx + 80; x += 32) c.fillRect(col * W + W / 2 + (x - p.cx) * Z, gy, 2, 10);
      c.translate(col * W + W / 2 - p.cx * Z, gy - p.bottom * Z); c.scale(Z, Z);
      const d = p.rig?.lastT; H.drawHero(c, p, w, {}); if (p.rig) p.rig.lastT = d; c.restore();
      c.fillStyle = '#ff8'; c.font = '16px sans-serif'; c.fillText(lab, col * W + 6, row * Hh + 18);
    };
    const step = () => { window.__qaStep(1, false); pop(); return draw(); };
    const out = { char, gaits: {}, shots: {} };
    // 코트 자락: 달리기에서 허리·밑단 각의 차(굽음)와 밑단이 늦는 프레임, 멈춘 뒤 흔들리는 횟수, 낙하·착지에서 뜨는 높이 (hero_puppet.js COAT_PROBE)
    const CP = window.__hp?.COAT_PROBE, coatOf = () => (CP?.on ? { b: CP.belt, h: CP.hem, x: CP.x, y: CP.y, f: CP.front, k: CP.back } : null);
    const coat = () => {
      const go = (gt) => {
        p.x = x0; p.vx = 0; p.facing = 1; for (let i = 0; i < 40; i++) step();
        key('ArrowRight', true); const A = [];
        for (let i = 0; i < 100; i++) { if (gt === 'run' && p.fm) p.fm.runHeldT = 0; step(); const q = coatOf(); if (!q) break; if (i >= 32) A.push(q); }
        key('ArrowRight', false); return A;
      };
      const A = go('run'); if (A.length < 60) return null;
      const m = (k) => A.reduce((a, q) => a + q[k], 0) / A.length, mb = m('b'), mh = m('h'), rng = (k, L = A) => Math.max(...L.map((q) => q[k])) - Math.min(...L.map((q) => q[k]));
      let lag = 0, bc = -1e9; for (let g = 0; g <= 9; g++) { let c = 0; for (let i = 0; i + g < A.length && i < A.length - 10; i++) c += (A[i].b - mb) * (A[i + g].h - mh); if (c > bc) { bc = c; lag = g; } }
      const r = { bend: r1(Math.max(...A.map((q) => Math.abs(q.h - q.b)))), lag, hemTravel: r1(Math.hypot(rng('x'), rng('y'))), flaps: r1(Math.max(...A.map((q) => Math.abs((q.k - q.f) - (m('k') - m('f')))))) };
      // 멈춤: 멈춘 뒤 밑단이 앞뒤로 바뀌는 횟수 (1.2px 넘게 움직인 것만)
      const S = []; for (let i = 0; i < 150; i++) { step(); S.push({ ...coatOf(), v: Math.abs(p.vx) }); }
      const T = S.slice(S.findIndex((q) => q.v < 12)); let dir = 0, ext = T[0].x; const sw = [];
      for (const q of T) { if (dir >= 0 && q.x < ext - 1.2) { if (dir) sw.push(1); dir = -1; ext = q.x; } else if (dir <= 0 && q.x > ext + 1.2) { if (dir) sw.push(1); dir = 1; ext = q.x; } else if (dir > 0 ? q.x > ext : q.x < ext) ext = q.x; }
      r.swings = sw.length;
      p.x = x0; p.vx = 0; for (let i = 0; i < 40; i++) step();
      const y0 = coatOf().y; key('KeyZ', true); for (let i = 0; i < 14; i++) step(); key('KeyZ', false);
      let up = 0, lift = 0, ld = 0, G = null; for (let i = 0; i < 90 && ld < 40; i++) { step(); const q = coatOf(); if (!p.onGround) up = Math.max(up, y0 - q.y); else { ld++; G ??= q.y; lift = Math.max(lift, G - q.y); } }
      r.flare = r1(up); r.landLift = r1(lift); return r;
    };
    // 서기
    p.facing = 1; let s; for (let i = 0; i < 50; i++) s = step();
    const idle = []; for (let i = 0; i < 90; i++) idle.push(step());
    const avg = (f) => idle.reduce((a, q) => a + f(q), 0) / idle.length;
    out.idle = { knee: [r1(avg((q) => q.L[0].knee)), r1(avg((q) => q.L[1].knee))], use: [r1(avg((q) => q.L[0].use) * 100), r1(avg((q) => q.L[1].use) * 100)], heads: null };
    s = idle[idle.length - 1];
    // 선 키 = 골반 높이 + 원화의 골반~정수리 (머리 배율 반영), 등신
    const J = H.BODY_PROBE.e().K.pup?.E?.J, PS = H.BODY_PROBE.e().K.pup?.E?.PS, top = H.BODY_PROBE.e().K.pup?.E?.rig?.figTop;
    if (J) { const neck = (J.neck[1] - top) * PS, tall = -s.hip / s.hs + (J.pelvis[1] - J.neck[1]) * PS + neck * s.headK; out.idle.heads = Math.round((tall / (chin * s.headK)) * 100) / 100; }
    out.stance = null;
    if (strip) { out.cv = document.createElement('canvas'); }
    const B = p.ch.move.speed;
    for (const gt of GAITS) {
      // 한쪽으로 달렸다가 돌아온다: 앞 40프레임은 버린다
      const o = strip ? document.createElement('canvas') : null; let ns = 0;
      p.x = x0; p.vx = 0; p.facing = 1; for (let i = 0; i < 30; i++) step();
      if (o) { shot(o, ns++, NST + 2, 'idle'); }
      const dirKey = 'ArrowRight';
      if (gt === 'sprint') { key(dirKey, true); step(); step(); step(); key(dirKey, false); step(); step(); step(); }
      key(dirKey, true);
      const inp = g.input, ox = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(inp), 'analogX') || Object.getOwnPropertyDescriptor(inp, 'analogX');
      if (gt === 'walk') Object.defineProperty(inp, 'analogX', { configurable: true, get: () => 0.4, set() {} });
      const F = [];
      let air = 0;
      for (let i = 0; i < 100; i++) {
        if (gt === 'run' && p.fm) p.fm.runHeldT = 0;   // 달리기만 본다 (0.4초 계속 달리면 저절로 질주가 된다: SPRINT.holdAfter)
        const px = p.x; const q = step(); q.dx = p.x - px; q.anim = p.anim; q.gait = p.gait;
        if (i === 3 && o) shot(o, ns++, NST + 2, 'start+4');
        if (i >= 30 && Math.abs(p.vx) > 40 && p.onGround) { F.push(q); if (o && ns < NST + 2 && i >= 36 && (i - 36) % 2 === 0) shot(o, ns++, NST + 2, gt + ' +' + (i - 36)); }
        if (!p.onGround) air++;
        if (F.length > 8 && Math.abs(q.dx) < 0.5) break;
      }
      key(dirKey, false);
      if (gt === 'walk') { if (ox && ox.configurable !== false) { delete inp.analogX; if (!('analogX' in inp) || ox.value !== undefined) inp.analogX = 0; } }
      if (o) out.shots[gt] = o.toDataURL('image/png');
      for (let i = 0; i < 40; i++) step();
      // 접지 = 발볼이나 뒤꿈치가 바닥에서 0.8px 안. 미끄러짐 = 두 프레임 모두 닿은 점 중 가장 적게 움직인 것의 합 (한 접지마다)
      const slips = [], T0 = 0.8, cons = [];
      let fl = 0, flights = [], pushA = 0, pushK = [], maxTh = 0, foldK = 0; const mid = [];
      for (let k = 0; k < 2; k++) {
        let acc = 0, n = 0, sx = null, whole = false;
        for (let i = 1; i < F.length; i++) {
          let mv = 1e9;
          for (let j = 0; j < 2; j++) if (F[i].F[k][j].y > -T0 && F[i - 1].F[k][j].y > -T0) mv = Math.min(mv, Math.abs(F[i].F[k][j].x - F[i - 1].F[k][j].x));
          if (mv < 1e9) { acc += mv; n++; } else { if (n && whole) { slips.push(acc); cons.push(n + 1); pushK.push(F[i - 1].L[k].knee); pushA = Math.max(pushA, -F[i - 1].L[k].leg); } acc = 0; n = 0; whole = true; }
        }
        for (const q of F) { maxTh = Math.max(maxTh, q.L[k].thigh); foldK = Math.max(foldK, q.L[k].knee); if (q.F[k][0].y > -T0 && Math.abs(q.L[k].leg) < 6) mid.push(q.L[k].knee); }
      }
      let run = 0, seen = false;
      for (const q of F) { const touch = [0, 1].some((k) => q.F[k][0].y > -T0 || q.F[k][1].y > -T0); if (!touch) { run++; fl++; } else { if (run && seen) flights.push(run); run = 0; seen = true; } }
      const hy = F.map((q) => q.hip), mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
      out.gaits[gt] = { n: F.length, anim: [...new Set(F.map((q) => q.anim))].join('/'), v: r1(mean(F.map((q) => q.dx * 60))), slipMax: slips.length ? r1(Math.max(...slips)) : null, slipAvg: slips.length ? r1(mean(slips)) : null, contactF: r1(mean(cons) ?? 0), flightMin: flights.length ? Math.min(...flights) : 0, flightAvg: r1(mean(flights) ?? 0),
        push: r1(pushA), pushKnee: r1(mean(pushK) ?? 0), midKnee: r1(mean(mid) ?? 0), thighFwd: r1(maxTh), fold: r1(foldK), bob: r1(Math.max(...hy) - Math.min(...hy)), lean: r1(mean(F.map((q) => q.lean))), elbow: r1(180 - mean(F.map((q) => q.el))) };
    }
    // 동작 띠: [키, 프레임, n 마다 한 장(0 = 안 찍음)]
    const RT = 'ArrowRight', LF = 'ArrowLeft', JP = 'KeyZ', DS = 'KeyC', AT = 'KeyX';
    const SQ = { stop: [[RT, 40, 0], [RT, 2, 2], [null, 26, 2]], turn: [[RT, 40, 0], [RT, 2, 2], [LF, 26, 2]], start: [[null, 2, 2], [RT, 26, 2]], air: [[null, 2, 2], [JP, 14, 2], [null, 24, 4]], land: [[JP, 14, 0], [null, 21, 0], [null, 28, 2]],
      runjump: [[RT, 36, 0], [RT, 2, 2], [JP, 14, 2, RT], [RT, 28, 4]], dash: [[RT, 20, 0], [DS, 2, 2], [null, 26, 2]], stance: [[null, 4, 4], [AT, 2, 2], [null, 36, 3]], idle: [[null, 112, 8]] };
    for (const q of strip ? SEQ : []) {
      const o = document.createElement('canvas'), S = SQ[q]; let ns = 0; if (!S) continue;
      p.x = x0; p.vx = 0; p.facing = 1; for (let i = 0; i < 40; i++) step();
      const tot = 14; let f = 0; const log = [];
      for (const [k, n, ev, k2] of S) {
        if (k) key(k, true); if (k2) key(k2, true);
        for (let i = 0; i < n; i++) { step(); f++; if (ev && i % ev === ev - 1 && ns < tot) shot(o, ns++, tot, q + ' ' + f + ' ' + p.anim); log.push(p.anim); }
        if (k) key(k, false);
      }
      for (const k of [RT, LF, JP]) key(k, false);
      out.shots[q] = o.toDataURL('image/png'); for (let i = 0; i < 60; i++) step();
    }
    out.coat = coat();
    void B; void LIM;
    return out;
  }, [char, GAITS, !!STRIP, Z, NST, CHIN[char] ?? 12.5, SEQ]);
  if (STRIP) for (const [k, u] of Object.entries(res.shots)) fs.writeFileSync(path.join(STRIP, `${char}_${k}.png`), Buffer.from(u.split(',')[1], 'base64'));
  delete res.shots; delete res.cv; res.errs = errs.slice(0, 5);
  await ctx.close();
  return res;
}
const all = [], q = HEROES.slice();
await Promise.all(Array.from({ length: JOBS }, async () => { while (q.length) { const c = q.shift(); try { all.push(await runHero(c)); } catch (e) { all.push({ char: c, err: String(e.message).slice(0, 300) }); } } }));
all.sort((a, b) => HEROES.indexOf(a.char) - HEROES.indexOf(b.char));
let bad = 0;
for (const r of all) {
  if (r.err) { console.log(r.char, 'ERROR', r.err); bad++; continue; }
  const i = r.idle, f = [];
  if (Math.min(...i.knee) >= 18) f.push('서기 무릎'); if (i.heads && (i.heads < 6.7 || i.heads > 7.4)) f.push('등신');
  console.log(`${r.char.padEnd(7)} 서기 무릎 ${i.knee.join('/')}° 다리 ${i.use.join('/')}% 등신 ${i.heads}`);
  for (const [k, g] of Object.entries(r.gaits)) {
    if (g.slipMax === null || g.slipMax >= 2) f.push(k + ' 미끄러짐'); if (k !== 'walk' && g.flightMin < 2) f.push(k + ' 뜬 프레임'); if (k !== 'walk' && g.push < 22) f.push(k + ' 밀기');
    console.log(`   ${k.padEnd(6)} v ${g.v} [${g.anim}] 미끄러짐 ${g.slipAvg}/${g.slipMax}px 접지 ${g.contactF}f 뜸 ${g.flightAvg}f(최소 ${g.flightMin}) 밀기 ${g.push}° 무릎(밀기 ${g.pushKnee} 가운데 ${g.midKnee} 접기 ${g.fold}) 허벅지 앞 ${g.thighFwd}° 상하 ${g.bob}px 기울기 ${g.lean}° 팔꿈치 ${g.elbow}°`);
  }
  if (r.coat) {
    const q = r.coat; console.log(`   자락   굽음 ${q.bend}° 밑단 늦음 ${q.lag}f 밑단 폭 ${q.hemTravel}px 앞뒤 엇갈림 ${q.flaps}° 멈춘 뒤 ${q.swings}번 흔들림 낙하 ${q.flare}px 착지 ${q.landLift}px`);
    if (r.char === 'kael' && (q.bend < 25 || q.lag < 3 || q.lag > 5 || q.swings < 2 || q.swings > 4)) f.push('코트 (굽음 ≥ 25°, 늦음 3~5f, 흔들림 2~4번)');
  }
  if (r.errs.length) { f.push('오류'); console.log('   errs', r.errs); }
  if (f.length) { bad++; console.log('   ✗', f.join(', ')); }
}
if (opt('json', null)) fs.writeFileSync(String(opt('json')), JSON.stringify(all, null, 1));
await browser.close(); srv.close?.();
console.log(bad ? `${bad} 영웅 기준 밖` : '모두 통과');
process.exit(bad ? 1 : 0);
