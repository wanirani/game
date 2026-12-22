#!/usr/bin/env node
// tools/career/venue_check.mjs — 동네 구장(V0 · V1)과 구경꾼의 시험과 사진 (docs/career/HOOKUP.md G2 절의 증명). 담당 career-venue.
//   node tools/career/venue_check.mjs [--root <폴더>] [--pure] [--sound] [--hero [--write <json>|--against <json>]] [--shots [--only v0_12,v1_400] [--quality high] [--dpr 1]] [--out .work/venue]
//   --pure   node 만: 표와 맥락 → 구장(결정적 · null 길 · 사람 수), 사람 자리(겹침 · 줄 안 침범), 소리 크기의 순서
//   --sound  브라우저: 가짜로 센 재생으로 setPitch / react 가 사람 수를 따르는지, 영웅 경기의 길은 그대로인지
//   --hero   브라우저: 여덟 경기장 × high · low 의 지문(메시 이름 · 정점 · 자리 행렬 · 재질 색 · 캔버스 그림의 점). 동네 구장 둘을 먼저 지은 뒤에 잰다. --write 로 적고 --against 로 견준다
//   --shots  브라우저: 커리어 규칙이 만든 진짜 경기 의도로 열어 등장 · 킥오프 · 경기 · 골을 찍고 사람 수 · 사라진 소품 · 삼각형을 잰다
// 토막이 들어온 나무에서 돈다. --pure 는 토막 없이도 돈다. 아무 묶음도 고르지 않으면 --pure.

import fs from 'node:fs';
import path from 'node:path';
import { createRequire, registerHooks } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const has = (n) => args.includes(n);
const opt = (n, d) => { const i = args.indexOf(n); return i < 0 ? d : args[i + 1]; };
const ROOT = path.resolve(opt('--root', HERE));
const OUT = path.resolve(ROOT, opt('--out', '.work/venue'));
fs.mkdirSync(OUT, { recursive: true });
let pass = 0, fail = 0;
const ok = (name, good, detail = '') => { if (good) pass++; else fail++; console.log(`${good ? 'PASS' : 'FAIL'}  ${name}${detail === '' ? '' : '  ' + detail}`); };
const url = (p) => pathToFileURL(path.join(ROOT, p)).href;
const modes = ['--pure', '--sound', '--hero', '--shots'].filter(has);
if (!modes.length) modes.push('--pure');

const context = (tier, crowd, more = {}) => ({ mode: 'career', cup: null, lesson: null, career: { seed: 7, season: 1, round: 3, home: true, ...more.career }, venue: { tier, crowd, club: 'kr6_sanggye', ...more.venue } });

async function pure() {
  // three 는 브라우저의 import map 이 풀어 준다. node 에서는 여기서 푼다
  const three = url('vendor/three/three.module.js'), addons = url('vendor/three/addons/');
  registerHooks({ resolve: (s, c, next) => (s === 'three' ? { url: three, shortCircuit: true } : s.startsWith('three/addons/') ? { url: addons + s.slice(13), shortCircuit: true } : next(s, c)) });
  const V = await import(url('src/gfx/stage/venue.js')), T = await import(url('src/data/career/venues.js')), P = await import(url('src/gfx/stage/props.js'));
  const { BALANCE } = await import(url('src/data/index.js'));
  const F = BALANCE.field, idx = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/props/index.venue.json'), 'utf8'));
  const meta = Object.fromEntries(idx.props.map((p) => [p.id, p.meta || {}])), size = Object.fromEntries(idx.props.map((p) => [p.id, p.size]));
  ok('맥락이 없으면 null', V.resolveVenue(null) === null && V.resolveVenue({}) === null && V.resolveVenue({ mode: 'cup' }) === null);
  ok('줄이 없는 단계(V2 … V8)는 null', [2, 3, 4, 5, 6, 7, 8].every((t) => V.resolveVenue(context(t, 500)) === null && T.soundOf(context(t, 500)) === null));
  ok('같은 맥락이면 같은 구장', JSON.stringify(V.resolveVenue(context(0, 18))) === JSON.stringify(V.resolveVenue(context(0, 18))));
  const k = (c) => V.resolveVenue(c).key;
  ok('구단 · 사람 수 · 라운드 · 홈이 다르면 열쇠가 다르다', new Set([k(context(0, 18)), k(context(0, 17)), k(context(1, 18)), k(context(0, 18, { career: { round: 4 } })), k(context(0, 18, { career: { home: false } })), k(context(0, 18, { venue: { club: 'kr6_dunsan' } }))]).size === 6);
  ok('구장의 모습은 구단이 정한다 (라운드가 달라도 같은 현수막)', V.clothText(V.resolveVenue(context(0, 5))) === V.clothText(V.resolveVenue(context(0, 25, { career: { round: 9 } }))), V.clothText(V.resolveVenue(context(0, 5))));
  const over = V.overlay({ a: 1, sky: { top: 'x', clouds: 1 } }, { sky: { top: 'y' } });
  ok('look 은 두 번 덮어도 같고 원본을 건드리지 않는다', JSON.stringify(V.overlay(over, { sky: { top: 'y' } })) === JSON.stringify(over) && over.sky.clouds === 1);
  const cat = P.buildCatalog([idx]);
  let worst = 9, onPitch = 0, bad = '', hit = 0;
  for (const [tier, list] of [[0, [0, 1, 2, 3, 5, 8, 12, 18, 24, 30]], [1, [0, 1, 10, 25, 60, 99, 100, 150, 250, 400]]]) for (const n of list) for (const round of [1, 2, 3, 4, 5, 6]) {
    const venue = V.resolveVenue(context(tier, n, { career: { round } }));
    const entries = V.venueEntries(venue.row, venue.count);
    const stands = {};
    for (const s of venue.row.people) if (s.kind === 'seats') stands[s.prop] = { seats: V.standSeats(entries, s.prop, (cat.get(s.prop) || {}).meta) };
    const people = V.placePeople({ venue, n: venue.count, stands });
    if (people.length !== n) bad += ` V${tier}:${n}→${people.length}`;
    if (JSON.stringify(people) !== JSON.stringify(V.placePeople({ venue, n: venue.count, stands }))) bad += ` V${tier}:${n} 흔들림`;
    for (const p of people) {
      if (Math.abs(p.x) < F.halfLength + 0.5 && Math.abs(p.z) < F.halfWidth + 0.5) onPitch++;
      for (const q of people) if (q !== p) worst = Math.min(worst, Math.hypot(p.x - q.x, p.z - q.z, p.y - q.y));
      // 서 있는 사람이 소품(발자국의 85 %) 속에 들어가지 않는다
      if (p.kind === 'stand' || p.kind === 'floor') for (const e of entries) {
        const s = size[e.prop];
        if (!s || /tyres|rail|tent|town/.test(e.prop)) continue;
        const dx = p.x - e.position[0], dz = p.z - e.position[2], c = Math.cos(e.rotationY), sn = Math.sin(e.rotationY);
        const back = e.prop === 'venue_stand' ? 1.75 : 0;       // 관중석은 앞 모서리가 기준점
        if (Math.abs(dx * c - dz * sn) < s[0] * 0.425 && Math.abs(dx * sn + dz * c + back) < s[2] * 0.425) { hit++; bad += ` V${tier}:${n} ${e.prop}`; }
      }
    }
  }
  ok('사람 수가 말한 수와 같다 · 두 번 해도 같다 · 소품 속에 없다', bad === '', bad.slice(0, 200));
  ok('경기장 안에 선 사람 0', onPitch === 0, String(onPitch));
  ok('사람 사이 0.4 m 이상', worst >= 0.4, worst.toFixed(2) + ' m');
  for (const tier of [0, 1]) {
    const row = T.venueRow(tier), inside = V.venueEntries(row, row.crowd.max).filter((e) => e.prop !== 'goal' && e.prop !== 'cornerflag' && Math.abs(e.position[0]) < F.halfLength && Math.abs(e.position[2]) < F.halfWidth);
    ok(`V${tier} 소품이 경기장 밖에 있다`, inside.length === 0, inside.map((e) => e.prop).join(' '));
    const gone = V.venueEntries(row, row.crowd.max).filter((e) => /^(fence|stand|scoreboard|floodlight|dirt_|gate|lantern)/.test(e.prop));
    ok(`V${tier} 에 펜스 띠 · 큰 관중석 · 전광판 · 장터 소품이 없다`, gone.length === 0, gone.map((e) => e.prop).join(' '));
  }
  ok('소품 이름이 모두 목록에 있다', T.VENUES.every((r) => r.props.every(([p]) => meta[p] || /^(grass_|cornerflag|dugout)/.test(p))));
  const L = [0, 1, 6, 12, 18, 30, 100, 150, 400, 3000].map((n) => T.crowdLoudness(n));
  ok('함성은 사람 수를 따라 커진다 · 0명이면 0', L[0] === 0 && L.every((v, i) => i === 0 || v > L[i - 1]) && L.at(-1) <= 1, L.map((v) => v.toFixed(2)).join(' '));
}

// ── 브라우저 ──────────────────────────────────────────────────────────────────

let srv = null, browser = null, base = '';
const errors = [];
async function open(query, size = { width: 1000, height: 609 }, dpr = 1) {
  if (!srv) {
    const { startServer } = await import(url('tools/serve.mjs'));
    const { chromium } = createRequire('/opt/')('playwright');
    srv = await startServer({ port: 0, root: ROOT, quiet: true });
    base = srv.url.replace(/\/$/, '');
    browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  }
  const ctx = await browser.newContext({ viewport: size, deviceScaleFactor: dpr });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') errors.push('콘솔 ' + m.text().slice(0, 200)); });
  page.on('pageerror', (e) => errors.push('예외 ' + e.message.slice(0, 200)));
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url().slice(base.length)}`); });
  await page.goto(`${base}/?${query}`);
  await page.waitForFunction(() => window.__hk && (window.__hk.ready === true || document.documentElement.dataset.hk === 'ready'), null, { timeout: 120000 });
  return page;
}

/** 커리어 규칙이 만든 진짜 의도. 구장의 단계 · 사람 수만 바꾼다 */
const careerIntent = (page, tier, crowd) => page.evaluate(async ([t, n]) => {
  const S = await import('/src/career/state.js'), T = await import('/src/career/transfer.js'), M = await import('/src/career/match.js'), L = await import('/src/data/career/leagues.js');
  await import('/src/data/playerdef.js');
  const d = S.presetDraft('striker'); d.name = '한가온'; d.nameEn = 'HANGAON';
  const st = T.joinClub(S.createCareer(d, 'browse'), L.clubsOf('kr_l6')[2]).state;
  const it = M.kickoff(st).intent;
  it.config.humans = [{ team: 0, device: 'kb' }];
  const told = { ...it.context.venue };
  Object.assign(it.context.venue, { tier: t, crowd: n });
  window.__it = it; window.__err = null;
  window.__hk.ctx.scenes.go('match', structuredClone(it)).catch((e) => { window.__err = String((e && e.stack) || e); });
  return told;
}, [tier, crowd]);

/** 경기장만의 몫 (8.1 표와 같은 잣대): 경기장 뿌리 말고는 숨기고 지금 카메라로 한 번 그린다 (그림자 포함) */
const SHARE = { low: [48, 62000], mid: [80, 115000], high: [96, 155000], ultra: [106, 210000] };
const stageShare = (page) => page.evaluate(() => {
  const st = window.__hk.ctx.stage, r = st.renderer, a = st.active, hid = [];
  const walk = (o) => { for (const c of o.children) { if (c === a.root || c.isLight || c.isCamera) continue; let has = false; c.traverse((x) => { if (x === a.root) has = true; }); if (has) walk(c); else if (c.visible) { c.visible = false; hid.push(c); } } };
  walk(st.scene);
  const auto = r.info.autoReset; r.info.autoReset = false; r.info.reset(); if (r.shadowMap) r.shadowMap.needsUpdate = true;
  r.render(st.scene, st.camera);
  const out = { dc: r.info.render.calls, tris: r.info.render.triangles };
  r.info.autoReset = auto; r.info.reset(); for (const c of hid) c.visible = true;
  return out;
});

const arenaFacts = (page) => page.evaluate(() => {
  const st = window.__hk.ctx.stage, a = st.active, names = [];
  a.root.traverse((o) => { if (o.isMesh || o.isPoints) names.push(o.name); });
  const i = st.info(), c = a.crowd;
  return { key: a.key, night: a.night, count: a.stats.crowd, stats: c && c.stats, director: !!a.director, cfx: !!a.crowdFx, names, dc: i.drawCalls ?? i.calls, tris: i.triangles ?? i.tris, prog: i.programs, info: Object.fromEntries(Object.entries(i).filter(([, v]) => typeof v === 'number')), phase: window.__hk.match && window.__hk.match.phase };
});

async function shots() {
  const all = [['v0_0', 0, 0], ['v0_12', 0, 12], ['v0_30', 0, 30], ['v1_150', 1, 150], ['v1_400', 1, 400]];
  const only = opt('--only', ''), quality = opt('--quality', 'high'), dpr = Number(opt('--dpr', '1'));
  for (const [name, tier, n] of all.filter((c) => !only || only.split(',').includes(c[0]))) {
    const page = await open(`scene=uilab&quality=${quality}&seed=1`, undefined, dpr);
    const told = await careerIntent(page, tier, n);
    if (name === 'v0_12') ok('규칙이 준 구장 값의 꼴', told.tier === 0 && told.crowd >= 0 && told.crowd <= 30 && /^kr6_/.test(told.club), JSON.stringify(told));
    await page.waitForFunction(() => window.__err || (window.__hk.match && window.__hk.ctx.stage.active && window.__hk.ctx.stage.active.venue), null, { timeout: 90000 }).catch(() => {});
    const err = await page.evaluate(() => window.__err);
    ok(name + ' 경기가 열린다', !err, err || '');
    const shot = async (tail, wait = 900) => { await page.waitForTimeout(wait); await page.screenshot({ path: path.join(OUT, `${name}_${tail}${quality === 'high' ? '' : '_' + quality}.png`) }); };
    await shot('intro', 1400);
    for (let i = 0; i < 60; i++) { if (await page.evaluate(() => window.__hk.match.phase) === 'kickoff') break; await page.evaluate(() => window.__hk.ffwd(0.25)); }
    await shot('kickoff');
    await page.evaluate(() => window.__hk.ffwd(5));
    await shot('match');
    const f = await arenaFacts(page);
    fs.writeFileSync(path.join(OUT, name + '_' + quality + '.json'), JSON.stringify(f, null, 1));
    const want = n <= 40 || quality !== 'low' ? n : Math.round(n * 0.65);
    ok(name + ' count: 그린 사람 수', f.count === want, `${f.count} / 말한 수 ${n}  ${JSON.stringify(f.stats)}`);
    const gone = f.names.filter((s) => /fence|scoreboard|floodlight|prop:stand$|prop:dirt_|led|ribbon|jumbo|firework/i.test(s));
    ok(name + ' gone: 사라진 것 (펜스 띠 · 전광판 · 불꽃 · 꽃가루)', gone.length === 0 && !f.director && !f.cfx, gone.join(' '));
    const sh = await stageShare(page), lim = SHARE[quality];
    ok(`${name} ${quality} 경기장의 몫 (그리기 ≤ ${lim[0]} · 삼각형 ≤ ${lim[1]})`, sh.dc <= lim[0] && sh.tris <= lim[1], `${sh.dc} / ${sh.tris}`);
    console.log(`      ${name} ${quality} 화면 전체: 그리기 ${f.info.drawCalls} 삼각형 ${f.info.triangles} 질감 ${f.info.textureMB} MB 기하 ${f.info.geometryMB} MB 프로그램 ${f.info.programs}`);
    if (!has('--fast')) {
      await page.evaluate(async () => { window.__hk.scenario('goal:0'); await window.__hk.step(110); });
      await shot('goal', 600);
    }
    if (name === 'v0_12') {
      await page.evaluate(() => { const st = window.__hk.ctx.stage; window.__old = st.active; st.setQualityName('low'); });
      await page.waitForFunction(() => window.__hk.ctx.stage.active !== window.__old, null, { timeout: 60000 }).catch(() => {});
      const g = await arenaFacts(page);
      ok('rebuild: 품질을 바꿔도 같은 구장 · 같은 사람 수', g.key === f.key && g.count === f.count, g.key);
      const c = await page.evaluate(() => { const st = window.__hk.ctx.stage; return { keys: [...st._arenas.keys()], key: st.active.key }; });
      ok('cache: 캐시 열쇠 = arena.key', c.keys.includes(c.key), c.keys.join(' '));
    }
    await page.context().close();
  }
  ok('콘솔 오류 · 못 찾은 파일 0', errors.length === 0, [...new Set(errors)].slice(0, 5).join(' | '));
}

async function sound() {
  const page = await open('scene=uilab&quality=low&seed=1');
  const r = await page.evaluate(async () => {
    const { Crowd } = await import('/src/audio/crowd.js'), D = await import('/src/data/index.js'), V = await import('/src/data/career/venues.js').catch(() => null);
    const ac = new AudioContext(), out = {};
    const run = (pitch, snd) => {
      const got = [];
      const c = new Crowd({ ac, out: ac.createGain(), play: (n, o) => { got.push([n, o]); return null; } });
      let hands = 0; if (c._hands) { const h = c._hands.bind(c); c._hands = (...a) => { hands++; h(...a); }; }
      if (snd === undefined) c.setPitch(pitch); else c.setPitch(pitch, snd);
      const bed = !!c._bed, crowd = c.flavor.crowd, beat = c.flavor.beat;
      c.react('goal'); c.react('save');
      c.stop();
      return { bed, crowd, beat, hands, played: got.map(([n, o]) => n + ':' + JSON.stringify(o)) };
    };
    for (const id of ['grass', 'dirt', 'palace', 'moon']) out[id] = run(D.getPitch(id));
    if (V) for (const [t, n] of [[0, 0], [0, 12], [0, 30], [1, 150], [1, 400]]) out['v' + t + '_' + n] = run(D.getPitch('dirt'), V.soundOf({ venue: { tier: t, crowd: n } }));
    return out;
  });
  fs.writeFileSync(path.join(OUT, 'sound.json'), JSON.stringify(r, null, 1));
  for (const k of Object.keys(r)) console.log('      ' + k.padEnd(8), 'crowd', r[k].crowd.toFixed(3), 'bed', r[k].bed, 'beat', r[k].beat, 'hands', r[k].hands, r[k].played.slice(0, 2).join('  '));
  ok('영웅 경기의 흙마당은 그대로 (0.7 · 북 · 바닥)', r.dirt.crowd === 0.7 && r.dirt.beat === 'village' && r.dirt.bed && r.dirt.hands === 0);
  if (r.v0_0) {
    ok('0명: 관중 소리 없음', r.v0_0.crowd === 0 && !r.v0_0.bed && r.v0_0.played.length === 0);
    ok('마흔 명 밑: 웅성거림 없이 박수', !r.v0_12.bed && r.v0_12.hands === 2 && !r.v0_30.bed);
    ok('사람 수를 따라 커진다', r.v0_12.crowd < r.v0_30.crowd && r.v0_30.crowd < r.v1_150.crowd && r.v1_150.crowd < r.v1_400.crowd && r.v1_400.crowd < r.dirt.crowd);
  }
  await page.context().close();
}

/** 여덟 경기장의 지문: 숫자가 하나라도 다르면 다른 글자가 나온다 */
async function hero() {
  const out = {};
  for (const quality of opt('--tiers', 'high,low').split(',')) {
    const page = await open(`scene=uilab&quality=${quality}&seed=1`, { width: 480, height: 270 });
    out[quality] = await page.evaluate(async () => {
      const stage = window.__hk.ctx.stage, D = await import('/src/data/index.js'), res = {};
      const mix = (h, v) => { h ^= Math.round(v * 1000) | 0; h = Math.imul(h, 16777619); return h ^ (h >>> 13); };
      const pix = (h, t) => {          // 캔버스 그림은 점 400개를 함께 섞는다
        const c = t && t.image; if (!c || !c.width) return mix(h, t ? 1 : 0);
        h = mix(mix(h, c.width), c.height);
        if (!t.isCanvasTexture || !c.getContext) return h;
        const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        for (let i = 0; i < d.length; i += Math.max(4, ((d.length / 1600) | 0) * 4)) h = mix(mix(mix(h, d[i]), d[i + 1]), d[i + 2]);
        return h;
      };
      // 동네 구장을 먼저 지어 둔다: 영웅 경기장에 흔적이 남으면 지문이 달라진다 (토막이 없는 나무에서는 그냥 흙 구장이다)
      const venues = [];
      for (const [tier, crowd] of [[0, 12], [1, 150]]) {
        await stage.load({ pitch: D.getPitch('dirt'), context: { mode: 'career', career: { seed: 5, season: 1, round: 1, home: true }, venue: { tier, crowd, club: 'kr6_sanggye' } } });
        venues.push(stage._loaded.key + ' ' + stage._loaded.stats.crowd);
      }
      res._before = venues.join(' · ');
      for (const p of D.listPitches()) {
        await stage.load({ pitch: D.getPitch(p.id) });
        const a = stage._loaded, rows = [];
        a.root.updateMatrixWorld(true);
        a.root.traverse((o) => {
          if (!o.geometry) return;
          let h = 2166136261;
          for (const n of Object.keys(o.geometry.attributes).sort()) { const t = o.geometry.attributes[n].array; h = mix(h, t.length); for (let i = 0; i < t.length; i += Math.max(1, (t.length / 400) | 0)) h = mix(h, t[i]); }
          for (const e of o.matrixWorld.elements) h = mix(h, e);
          if (o.instanceMatrix) for (const e of o.instanceMatrix.array) h = mix(h, e);
          for (const m of [].concat(o.material)) { if (m.color) h = mix(mix(mix(h, m.color.r), m.color.g), m.color.b); h = mix(h, m.roughness ?? 0); h = mix(h, m.emissiveIntensity ?? 0); h = pix(pix(h, m.map), m.emissiveMap); }
          rows.push([o.name, o.count ?? 1, o.geometry.index ? o.geometry.index.count : 0, o.castShadow ? 1 : 0, o.receiveShadow ? 1 : 0, h >>> 0].join('/'));
        });
        let h = 2166136261;
        for (const r of rows.sort()) for (let i = 0; i < r.length; i++) h = mix(h, r.charCodeAt(i));
        res[p.id] = { key: a.key, meshes: rows.length, crowd: a.stats.crowd, fans: a.stats.fans, placed: a.stats.placed, source: a.stats.source, print: (h >>> 0).toString(16), rows };
      }
      return res;
    });
    await page.context().close();
  }
  const against = opt('--against', '');
  if (has('--write')) {
    const to = opt('--write', ''), file = to && !to.startsWith('--') ? path.resolve(to) : path.join(OUT, 'hero_print.json');
    fs.writeFileSync(file, JSON.stringify(out)); console.log('지문을 적은 곳: ' + file);
  }
  const ref = against ? JSON.parse(fs.readFileSync(against, 'utf8')) : null;
  for (const q of Object.keys(out)) console.log(`      ${q}: 먼저 지은 구장 ${out[q]._before}`);
  for (const q of Object.keys(out)) for (const id of Object.keys(out[q]).filter((k) => k !== '_before')) {
    const a = out[q][id], b = ref && ref[q] && ref[q][id];
    const diff = b ? a.rows.filter((r) => !b.rows.includes(r)).concat(b.rows.filter((r) => !a.rows.includes(r))) : [];
    ok(`${q} ${id}`, !ref || (b && a.print === b.print && a.key === b.key), `${a.key} 메시 ${a.meshes} 관중 ${a.crowd} 지문 ${a.print}${b ? ' ← ' + b.print : ''} ${diff.slice(0, 4).join(' | ')}`);
  }
}

if (modes.includes('--pure')) await pure();
try {
  if (modes.includes('--sound')) await sound();
  if (modes.includes('--hero')) await hero();
  if (modes.includes('--shots')) await shots();
} finally {
  if (browser) await browser.close();
  if (srv) await srv.close();
}
console.log(`venue_check: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
