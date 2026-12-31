#!/usr/bin/env node
// tools/career/venue_check.mjs — 동네 구장(V0 · V1)과 구경꾼의 시험과 사진 (docs/career/HOOKUP.md G2 절의 증명). 담당 career-venue.
//   node tools/career/venue_check.mjs [--root <폴더>] [--pure] [--sound] [--hero [--write <json>|--against <json>]] [--shots [--only v0_12,v1_300] [--quality high] [--dpr 1]] [--goals] [--out .work/venue]
//   --pure   node 만: 표와 맥락 → 구장(결정적 · null 길 · 사람 수), 사람 자리(겹침 · 줄 안 침범), 소리 크기의 순서
//   --sound  브라우저: 가짜로 센 재생으로 setPitch / react 가 사람 수를 따르는지, 영웅 경기의 길은 그대로인지
//   --hero   브라우저: 여덟 경기장 × high · low 의 지문(메시 이름 · 정점 · 자리 행렬 · 재질 색 · 캔버스 그림의 점). 동네 구장 둘을 먼저 지은 뒤에 잰다. --write 로 적고 --against 로 견준다
//   --goals  브라우저: 골 다섯을 넣고 축하 장면을 찍는다. 넣은 선수가 가운데 있고, 앞을 가리는 사람이 없고, 뒤에 구장의 무언가가 있는가. 다시 보기에서는 진짜 자리로 돌아가는가
//   --ground 브라우저: 핫케이크의 구장(V3). 말한 수 800 · 1,600 · 2,500 과 그린 사람의 몫(±3%p), 구단마다 다른 현수막과 간판, 화질을 바꿔도 같은 구장, 사진 (POLISH_SPEC 6.4). 컵케이크 V4 와 케이크 V5: 말한 수 셋과 하늘 셋, 찬 자리(±1%p), 그림 하나에 드는 것 (TOP_SPEC 8장)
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
const modes = ['--pure', '--sound', '--hero', '--shots', '--goals', '--ground'].filter(has);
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
  const L3 = await import(url('src/data/career/leagues.js')), BARE = [0, 1, 2, 3, 4, 5, 6, 7, 8].filter((t) => !T.venueRow(t)), DRAWN = BARE.filter((t) => t <= 5);      // 표에 줄이 없는 단계 · 그 가운데 관중석을 설계로 짓는 단계 (컵에서는 아직 열리지 않은 리그의 구장에도 간다)
  ok(`줄이 없는 단계(V${BARE[0]} … V8)는 null`, BARE.every((t) => V.resolveVenue(context(t, 500)) === null && T.soundOf(context(t, 500)) === null));
  ok('같은 맥락이면 같은 구장', JSON.stringify(V.resolveVenue(context(0, 18))) === JSON.stringify(V.resolveVenue(context(0, 18))));
  const G = (n, club, tier = 3) => V.groundPlan(context(tier, n, { venue: { club } }));
  ok(`관중석의 설계는 표에 줄이 없는 ${DRAWN.map((t) => 'V' + t).join(' · ')}에만`, V.groundPlan(null) === null && V.groundPlan({ mode: 'cup', venue: { tier: 3, crowd: 900 } }) === null && [0, 1, 2, 3, 4, 5, 6, 7, 8].every((t) => (G(900, 'x', t) !== null) === DRAWN.includes(t)));
  ok('같은 구단 · 같은 수면 같은 설계, 다르면 다른 열쇠', JSON.stringify(G(900, 'a')) === JSON.stringify(G(900, 'a')) && new Set([G(900, 'a').key, G(1000, 'a').key, G(900, 'b').key]).size === 3);
  ok('말한 수가 자리를 채운다: 800 · 1,600 · 2,500 · 3,000', [800, 1600, 2500, 3000].map((n) => Math.round(G(n, 'a').share * 100)).join() === '31,61,96,100', [800, 1600, 2500, 3000].map((n) => G(n, 'a').share.toFixed(3)).join(' '));
  ok('컵케이크 리그: 1,000 · 4,500 · 8,000 · 9,000명이 채우는 몫', [1000, 4500, 8000, 9000].map((n) => Math.round(G(n, 'a', 4).share * 100)).join() === '44,70,96,96', [1000, 4500, 8000, 9000].map((n) => G(n, 'a', 4).share.toFixed(3)).join(' '));
  ok('케이크 리그: 5,000 · 17,500 · 30,000 · 40,000명이 채우는 몫', [5000, 17500, 30000, 40000].map((n) => Math.round(G(n, 'a', 5).share * 100)).join() === '52,71,90,90', [5000, 17500, 30000, 40000].map((n) => G(n, 'a', 5).share.toFixed(3)).join(' '));
  const day = (tier, more) => context(tier, 900, { venue: { club: 'a', ...more } }), key = (tier, more) => V.groundPlan(day(tier, more)).key;
  ok('하늘 · 날씨 · 컵이 다르면 다른 구장, 핫케이크의 열쇠는 옛 그대로', key(3, {}) === `V3.a.${Math.round(V.groundPlan(day(3, {})).share * 1000)}` && new Set([key(4, {}), key(4, { sky: false }), key(4, { sky: 'dusk' }), key(4, { sky: 'lit' }), key(4, { sky: 'lit', air: 'snow' }), key(4, { cup: 1 }), key(4, { cup: 2, neutral: true })]).size === 7, [key(3, {}), key(4, { sky: 'dusk', air: 'snow' }), key(5, { cup: 2, neutral: true })].join('  '));
  ok('하늘: 맥락이 말하지 않으면 조명을 켠 저녁, 말하면 그것', V.skyOf(day(3, {})) === 'lit' && V.skyOf(day(4, { sky: false })) === false && V.skyOf(day(4, { sky: 'dusk' })) === 'dusk' && V.skyOf(day(2, { sky: 'dusk' })) === false && V.skyOf(null) === false);
  ok('원정석은 컵케이크부터 한쪽 끝에만, 결승은 반반', V.groundPlan(day(4, {})).plan.host === 0 && V.groundPlan({ ...day(5, {}), career: { home: false } }).plan.host === 1 && V.groundPlan(day(3, {})).plan.host === undefined && V.groundPlan(day(5, { cup: 2, neutral: true })).plan.host === undefined && V.groundPlan(day(5, { cup: 2, neutral: true })).plan.cup === true);
  // 시즌의 하늘과 날씨 (stageOf): 구단마다 정한 것과 라운드의 철. 개막과 마지막 라운드와 컵은 조명
  { const L = (await import(url('src/data/career/clubs_top.js'))).TOP_CLUBS.map((c) => [c.id.startsWith('kr1') ? 5 : 4, c.id]), all = [], bad = [];
    for (const [tier, id] of L) for (let round = 0; round < 11; round++) { const st = T.stageOf({ id }, { tier, round, rounds: 11, rival: false, last: round === 10, cup: null }); all.push(st); if (JSON.stringify(st) !== JSON.stringify(T.stageOf({ id }, { tier, round, rounds: 11, rival: false, last: round === 10, cup: null }))) bad.push(id + ' ' + round); if (round === 10 && st.sky !== 'lit') bad.push(id + ' 마지막 라운드 ' + st.sky); if (![false, 'dusk', 'lit'].includes(st.sky) || !st.voice) bad.push(id + ' ' + JSON.stringify(st)); }
    const n = (f) => all.filter(f).length; ok('두 리그의 홈 경기 264번: 낮과 노을과 저녁이 모두 있고 두 번 물어도 같다', L.length === 24 && !bad.length && [false, 'dusk', 'lit'].every((k) => n((s) => s.sky === k) >= 26), bad.slice(0, 3).join(' ') || `낮 ${n((s) => s.sky === false)} · 노을 ${n((s) => s.sky === 'dusk')} · 저녁 ${n((s) => s.sky === 'lit')} · ` + ['petals', 'motes', 'leaves', 'snow', 'drizzle'].map((a) => a + ' ' + n((s) => s.air === a)).join(' '));
    ok('핫케이크까지는 아무 칸도 없다', [0, 1, 2, 3].every((t) => JSON.stringify(T.stageOf({ id: 'kr3_mokpo' }, { tier: t, round: 3, rounds: 11 })) === '{}')); }
  const looks = L3.clubsOf(L3.leagueOfTier(3)[0].id).map((id) => { const p = G(900, id).plan; return p.cloth.seq + '|' + p.board[0]; });
  ok('구단의 구장이 서로 다르게 보인다', new Set(looks).size >= Math.ceil(looks.length * 0.6), `${new Set(looks).size} / ${looks.length}`);
  const k = (c) => V.resolveVenue(c).key;
  ok('구단 · 사람 수 · 라운드 · 홈이 다르면 열쇠가 다르다', new Set([k(context(0, 18)), k(context(0, 17)), k(context(1, 18)), k(context(0, 18, { career: { round: 4 } })), k(context(0, 18, { career: { home: false } })), k(context(0, 18, { venue: { club: 'kr6_dunsan' } }))]).size === 6);
  ok('구장의 모습은 구단이 정한다 (라운드가 달라도 같은 현수막)', V.clothText(V.resolveVenue(context(0, 5))) === V.clothText(V.resolveVenue(context(0, 25, { career: { round: 9 } }))), V.clothText(V.resolveVenue(context(0, 5))));
  const over = V.overlay({ a: 1, sky: { top: 'x', clouds: 1 } }, { sky: { top: 'y' } });
  ok('look 은 두 번 덮어도 같고 원본을 건드리지 않는다', JSON.stringify(V.overlay(over, { sky: { top: 'y' } })) === JSON.stringify(over) && over.sky.clouds === 1);
  const cat = P.buildCatalog([idx]);
  let worst = 9, onPitch = 0, bad = '', hit = 0;
  for (const [tier, list] of [[0, [0, 1, 2, 3, 5, 8, 12, 18, 24, 30]], [1, [0, 1, 10, 25, 60, 80, 100, 150, 220, 300]], [2, [0, 1, 40, 120, 300, 420, 560, 700, 800, 900]]]) for (const n of list) for (const round of [1, 2, 3, 4, 5, 6]) {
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
  for (const tier of [0, 1, 2]) {
    const row = T.venueRow(tier), inside = V.venueEntries(row, row.crowd.max).filter((e) => e.prop !== 'goal' && e.prop !== 'cornerflag' && Math.abs(e.position[0]) < F.halfLength && Math.abs(e.position[2]) < F.halfWidth);
    ok(`V${tier} 소품이 경기장 밖에 있다`, inside.length === 0, inside.map((e) => e.prop).join(' '));
    const gone = V.venueEntries(row, row.crowd.max).filter((e) => /^(fence|stand|scoreboard|floodlight|dirt_|gate|lantern)/.test(e.prop));
    ok(`V${tier} 에 펜스 띠 · 큰 관중석 · 전광판 · 장터 소품이 없다`, gone.length === 0, gone.map((e) => e.prop).join(' '));
  }
  goalStage(V, cat, await import(url('src/gfx/stage/venuecam.js')), F);
  ok('소품 이름이 모두 목록에 있다', T.VENUES.every((r) => r.props.every(([p]) => meta[p] || /^(grass_|cornerflag|dugout)/.test(p))));
  const L = [0, 1, 6, 12, 18, 30, 100, 150, 400, 3000].map((n) => T.crowdLoudness(n));
  ok('구장의 이름', T.venueName(0, { dong: '상계동', city: '서울' }) === '상계동 학교 운동장' && T.venueName(1, { dong: '상계동', city: '서울' }) === '서울 지역 구장' && T.venueName(4, { id: 'kr2_busan', city: '부산' }) === (await import(url('src/data/career/clubs_top.js'))).topClub('kr2_busan').ground && T.venueName(2, { dong: '', city: '정읍' }) === '정읍 시민 운동장 보조구장' && T.venueName(3, { dong: '', city: '정읍' }) === '정읍 종합 운동장');
  ok('함성은 사람 수를 따라 커진다 · 0명이면 0', L[0] === 0 && L.every((v, i) => i === 0 || v > L[i - 1]) && L.at(-1) <= 1, L.map((v) => v.toFixed(2)).join(' '));
}

/** 골 장면의 자리 정하기 (GR-15): 구장 셋 × 골 200번. 난수 대신 정해진 수열 */
function goalStage(V, cat, C, F) {
  const FAR = 6.2;
  let seq = 7; const r = () => (seq = (seq * 16807) % 2147483647) / 2147483647;
  for (const [tier, n] of [[0, 4], [0, 30], [1, 80], [1, 300], [2, 300], [2, 900]]) {
    const venue = V.resolveVenue(context(tier, n)), entries = V.venueEntries(venue.row, venue.count), stands = {};
    for (const s of venue.row.people) if (s.kind === 'seats') stands[s.prop] = { seats: V.standSeats(entries, s.prop, (cat.get(s.prop) || {}).meta) };
    const sights = C.sightsOf(entries, cat, V.placePeople({ venue, n: venue.count, stands }));
    const bad = { block: 0, out: 0, view: 0, moved: 0, same: 0, tick: 0, far: 0, foe: 0 };
    let low = 9, mean = 0;
    for (let i = 0; i < 200; i++) {
      const side = i % 2 ? -1 : 1, sx = side * (4 + r() * 19), sz = (r() - 0.5) * 27, team = side > 0 ? 0 : 1;
      const players = Array.from({ length: 10 }, (_, id) => ({ id, team: id < 5 ? 0 : 1, isGK: id % 5 === 0, state: (id < 5) === (team === 0) ? 'emote' : 'state', sub: 'celebrate1', act: null, stateTick: 0, stride: 0, yaw: r() * 6.28,
        x: Math.max(-23, Math.min(23, sx + (r() - 0.5) * 16)), z: Math.max(-14, Math.min(14, sz + (r() - 0.5) * 12)) }));
      const who = team * 5 + 1 + ((i >> 1) % 4);
      Object.assign(players[who], { x: sx, z: sz });
      const five = (t) => ({ slots: [0, 1, 2, 3, 4].map((k) => ({ def: { id: `v${t}${k}`, kind: 'npc', ext: true, height: 1.65 + 0.06 * ((k * 2 + t + i) % 5) } })) }), match = { phase: 'goal', phaseTick: 41, players, cfg: { home: five(0), away: five(1) }, goal: { scorer: who, own: i % 17 === 0, team } };      // cfg: 환호의 버릇(party.js habits)이 사람을 여기서 찾는다
      const before = JSON.stringify(match);
      const a = C.placeCast(match, who, sights), b = C.placeCast(match, who, sights);
      if (JSON.stringify([...a.seats]) !== JSON.stringify([...b.seats]) || a.yaw !== b.yaw) bad.same++;
      const ux = -Math.sin(a.yaw), uz = -Math.cos(a.yaw), cx = a.x - ux * FAR, cz = a.z - uz * FAR;
      if (Math.abs(cx) > F.halfLength || Math.abs(cz) > F.halfWidth) bad.out++;
      if (Math.hypot(a.x - sx, a.z - sz) > 7.5) bad.far++;
      let best = 0; for (let k = 0; k < 48; k++) { const q = k / 48 * Math.PI * 2; best = Math.max(best, C.viewScore(sights, a.x + Math.sin(q) * 3.5, a.z + Math.cos(q) * 3.5, q + Math.PI)); }
      const got = C.viewScore(sights, a.x - ux * 3.5, a.z - uz * 3.5, a.yaw + Math.PI) / best; low = Math.min(low, got); mean += got / 200;
      if (got < 0.35) bad.view++;
      const G = C.createGoalStage(sights);
      for (const pt of [41, 42, 70, 110, 160]) {
        match.phaseTick = pt;
        const w = G.view(match, { alpha: 1 }, pt).match;
        if (w.players[who].stateTick !== pt) bad.tick++;
        for (const p of w.players) if (p.id !== who) {      // 카메라와 넣은 선수 사이의 띠 (사람의 반 너비 둘)
          const dx = p.x - cx, dz = p.z - cz, u = dx * ux + dz * uz, v = dx * uz * -1 + dz * ux;
          if (u > 0 && u < FAR - 0.2 && Math.abs(v) < 0.8) bad.block++;
          const near = u - FAR + 4.6;                         // 축하 카메라(4.6 m)에서의 거리: 화면 안에 크게 보이는 상대
          if (p.team !== team && near > 0 && near < 14 && Math.abs(v) < near * 0.52) bad.foe++;
        }
      }
      match.phaseTick = 41;
      if (JSON.stringify(match) !== before) bad.moved++;
    }
    ok(`V${tier} ${n}명 골 장면 200번: 가리는 사람 · 울타리 밖의 카메라 · 빈 쪽 · 바뀐 시뮬레이션 0`, Object.values(bad).every((x) => x === 0), `${JSON.stringify(bad)} 뒤에 보이는 것은 가장 좋은 쪽의 평균 ${Math.round(mean * 100)}% · 최저 ${Math.round(low * 100)}%`);
  }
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
  const all = [['v0_0', 0, 0], ['v0_12', 0, 12], ['v0_30', 0, 30], ['v1_80', 1, 80], ['v1_300', 1, 300], ['v2_300', 2, 300], ['v2_900', 2, 900]];
  const only = opt('--only', ''), quality = opt('--quality', 'high'), dpr = Number(opt('--dpr', '1'));
  for (const [name, tier, n] of all.filter((c) => !only || only.split(',').includes(c[0]))) {
    const page = await open(`scene=uilab&quality=${quality}&seed=1`, undefined, dpr);
    const told = await careerIntent(page, tier, n);
    if (name === 'v0_12') ok('규칙이 준 구장 값의 꼴', told.tier === 0 && told.crowd >= 0 && told.crowd <= 30 && /^kr6_/.test(told.club), JSON.stringify(told));
    await page.waitForFunction(() => window.__err || (window.__hk.match && window.__hk.ctx.stage.active && window.__hk.ctx.stage.active.venue), null, { timeout: 90000 }).catch(() => {});
    const err = await page.evaluate(() => window.__err);
    ok(name + ' 경기가 열린다', !err, err || '');
    const shot = async (tail, wait = 900) => { await page.waitForTimeout(wait); await page.screenshot({ timeout: 120000, path: path.join(OUT, `${name}_${tail}${quality === 'high' ? '' : '_' + quality}.png`) }); };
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
    const { Crowd } = await import('/src/audio/crowd.js'), D = await import('/src/data/index.js'), V = await import('/src/audio/crowd_few.js').catch(() => null);
    const ac = new AudioContext(), out = {};
    const run = (pitch, snd) => {
      const got = [];
      const c = new Crowd({ ac, out: ac.createGain(), play: (n, o) => { got.push([n, o]); return null; } });
      let hands = 0;
      if (snd === undefined) c.setPitch(pitch); else c.setPitch(pitch, { ...snd, hands: (...a) => { hands++; snd.hands(...a); } });
      const bed = !!c._bed, crowd = c.flavor.crowd, beat = c.flavor.beat;
      c.react('goal'); c.react('save');
      c.stop();
      return { bed, crowd, beat, hands, played: got.map(([n, o]) => n + ':' + JSON.stringify(o)) };
    };
    for (const id of ['grass', 'dirt', 'palace', 'moon']) out[id] = run(D.getPitch(id));
    if (V) for (const [t, n] of [[0, 0], [0, 12], [0, 30], [1, 80], [1, 300], [2, 300], [2, 900]]) out['v' + t + '_' + n] = run(D.getPitch(t > 1 ? 'grass' : 'dirt'), V.soundFor({ venue: { tier: t, crowd: n } }));
    return out;
  });
  fs.writeFileSync(path.join(OUT, 'sound.json'), JSON.stringify(r, null, 1));
  for (const k of Object.keys(r)) console.log('      ' + k.padEnd(8), 'crowd', r[k].crowd.toFixed(3), 'bed', r[k].bed, 'beat', r[k].beat, 'hands', r[k].hands, r[k].played.slice(0, 2).join('  '));
  ok('영웅 경기의 흙마당은 그대로 (0.7 · 북 · 바닥)', r.dirt.crowd === 0.7 && r.dirt.beat === 'village' && r.dirt.bed && r.dirt.hands === 0);
  if (r.v0_0) {
    ok('0명: 관중 소리 없음', r.v0_0.crowd === 0 && !r.v0_0.bed && r.v0_0.played.length === 0);
    ok('마흔 명 밑: 웅성거림 없이 박수', !r.v0_12.bed && r.v0_12.hands === 2 && !r.v0_30.bed);
    ok('사람 수를 따라 커진다', r.v0_12.crowd < r.v0_30.crowd && r.v0_30.crowd < r.v1_80.crowd && r.v1_80.crowd < r.v1_300.crowd && r.v1_300.crowd < r.dirt.crowd);
    ok('시민 운동장은 권역의 구장보다 크고 큰 경기장보다 작다', r.v2_900.crowd > r.v1_300.crowd && r.v2_900.crowd > r.v2_300.crowd && r.v2_900.crowd < r.grass.crowd && r.v2_300.bed);
  }
  await page.context().close();
}

/** 골 장면 (GR-15). 넣은 선수와 나머지를 흩어 놓고 공을 골문에 넣는다 */
async function goals() {
  const list = [['v0_30', 0, 30, 15, 3, 1], ['v0_4', 0, 4, -12, 12, 3], ['v1_80', 1, 80, 10, 0, 2], ['v1_300', 1, 300, 14, -9, 4], ['v1_300_left', 1, 300, -17, 4, 1]];
  const only = opt('--only', '');
  for (const [name, tier, n, sx, sz, cheer] of list.filter((c) => !only || only.split(',').includes(c[0]))) {
    const page = await open(`scene=uilab&quality=${opt('--quality', 'mid')}&seed=1`, { width: 800, height: 487 });
    await careerIntent(page, tier, n);
    // 경기는 불러오는 동안에도 있다(그림 미리 만들기). 장면이 준비됐다고 말해야 ffwd · step 이 붙는다
    await page.waitForFunction(() => window.__err || (window.__hk.scene === 'match' && window.__hk.match && window.__hk.ctx.stage.active && window.__hk.ctx.stage.active.venue && window.__hk.ready.then(() => true)), null, { timeout: 120000 });
    for (let i = 0; i < 80; i++) { if (await page.evaluate(() => window.__hk.match.phase) === 'play') break; await page.evaluate(() => window.__hk.ffwd(0.5)); }
    const made = await page.evaluate(async ([x, z, kind]) => {
      const hk = window.__hk, m = hk.match, s = x >= 0 ? 1 : -1; hk.ctx.loop.setPaused(true);
      const team = m.teams[0].dir === s ? 0 : 1, sc = m.players.filter((p) => p.team === team && !p.isGK)[2];
      const rnd = (i) => { const v = Math.sin(i * 12.9898 + x * 78.233) * 43758.5453; return v - Math.floor(v); };
      const put = (p, px, pz, yaw) => Object.assign(p, { x: px, px, z: pz, pz, y: 0, py: 0, vx: 0, vz: 0, yaw, pyaw: yaw, tp: true });
      let k = 0;
      for (const p of m.players) { p.hasBall = false; if (p === sc) continue; k++; if (p.isGK) put(p, (m.teams[p.team].dir > 0 ? -1 : 1) * 22, -2.5, 0); else put(p, x - s * (1 + rnd(k) * 11), z + (rnd(k + 40) - 0.5) * 14, s * Math.PI / 2); }
      put(sc, x, z, Math.atan2(s * 24 - x, -z));
      for (const t of m.teams) t.hasBall = false;
      Object.assign(m.ball, { mode: 'free', owner: -1, x: s * 23.95, px: s * 23.7, y: 0.8, py: 0.8, z: 0.8, pz: 0.8, vx: s * 40, vy: 0, vz: 0, lastTouch: sc.id, lastTouchTeam: team, shot: null, sp: null });
      for (let i = 0; i < 40 && m.phase !== 'goal'; i++) await hk.step(1);
      for (const p of m.players) if (p.state === 'emote' && String(p.sub).startsWith('celebrate')) p.sub = 'celebrate' + kind;
      return m.phase;
    }, [sx, sz, cheer]);
    ok(name + ' 골이 들어갔다', made === 'goal', made);
    const rows = [];
    const net = await page.evaluate(() => import('/src/data/index.js').then((d) => d.BALANCE.match.goal.netCamTicks));      // 넣은 선수의 토막이 시작되는 틱
    for (const at of [net + 30, net + 70]) {
      const r = await page.evaluate(async (tick) => {
        const hk = window.__hk, m = hk.match, st = hk.ctx.stage, A = hk.ctx.chars.actors;
        for (let g = 0; g < 400 && m.phase === 'goal' && m.phaseTick < tick; g++) await hk.step(1);
        st.render();
        const w = st.renderer.domElement.clientWidth || 800, pic = st.renderer.domElement.toDataURL('image/jpeg', 0.86), cam = st.camera.position, sc = A[m.goal.scorer];
        const see = (a) => { const q = a.root.position, v = { x: 0, y: 0 }, front = st.worldToScreen({ x: q.x, y: 1, z: q.z }, v); return { x: v.x / w, d: Math.hypot(q.x - cam.x, q.z - cam.z), front: front !== false }; };
        const me = see(sc), wide = 0.45 / me.d, hide = A.filter((a) => a && a !== sc && a.root.visible).map(see).filter((q) => q.front && q.d < me.d - 0.3 && Math.abs(q.x - me.x) < wide * me.d / q.d).length;
        const bones = []; sc.root.updateMatrixWorld(true); sc.skinned.skeleton.bones.forEach((b) => bones.push(b.matrixWorld.elements[12], b.matrixWorld.elements[13], b.matrixWorld.elements[14]));
        return { pic, x: me.x, d: me.d, hide, bones, shot: hk.ctx.camera.shot, inside: [Math.abs(cam.x), Math.abs(cam.z)] };
      }, at);
      fs.writeFileSync(path.join(OUT, `goal_${name}_${at}.jpg`), Buffer.from(r.pic.split(',')[1], 'base64'));
      rows.push(r);
    }
    ok(`${name} 넣은 선수가 가운데 있고 앞이 비었다`, rows.every((r) => Math.abs(r.x - 0.5) < 0.12 && r.hide === 0 && r.shot === 'goalCeleb'), rows.map((r) => `화면 ${Math.round(r.x * 100)}% 거리 ${r.d.toFixed(1)} m 가림 ${r.hide}`).join(' · '));
    const move = Math.max(...rows[0].bones.map((v, i) => Math.abs(v - rows[1].bones[i])));
    ok(`${name} 축하 동작이 흐른다`, move > 0.08, `두 그림 사이에 뼈가 ${move.toFixed(2)} m 움직였다`);
    const back = await page.evaluate(async () => {
      const hk = window.__hk, m = hk.match; for (let i = 0; i < 40 && m.phase === 'goal'; i++) await hk.ffwd(0.5); await hk.step(3);
      return { phase: m.phase, off: Math.max(...m.players.filter((p) => p.state !== 'out').map((p) => { const q = hk.ctx.chars.actors[p.id].root.position; return Math.hypot(q.x - p.x, q.z - p.z); })) };
    });
    ok(`${name} 골 장면이 끝나면 진짜 자리로`, back.phase !== 'goal' && back.off < 0.5, `${back.phase} ${back.off.toFixed(2)} m`);
    await page.context().close();
  }
  ok('골 장면: 콘솔 오류 0', errors.length === 0, [...new Set(errors)].slice(0, 5).join(' | '));
}

/** 핫케이크의 구장 (POLISH_SPEC 6.4): 규칙이 만든 진짜 홈 경기를 열고 말한 수만 바꾼다 */
async function townGround() {
  const save = await (await import(url('tools/career/climb.mjs'))).climb(3), T = await import(url('src/data/career/leagues.js'));
  const clubs = T.clubsOf(T.leagueOfTier(3)[0].id), list = [[800, 0], [1600, 0], [2500, 0], [2500, 1], [1200, 2]];
  await topGrounds(save);
  const quality = opt('--quality', 'mid'), [w, h] = opt('--size', '1000x609').split('x').map(Number), only = opt('--only', '');
  for (const [n, away] of list.filter(([n, a]) => !only || only.split(',').includes(`${n}_${a}`))) {
    const page = await open(`scene=uilab&quality=${quality}&seed=1&textzoom=1.3`, { width: w, height: h }, Number(opt('--dpr', '1'))), name = `v3_${n}_${away}`;
    const club = away ? clubs[away] : null;
    await page.evaluate(async ([doc, crowd, club]) => {
      const M = await import('/src/career/match.js'), S = await import('/src/career/state.js');
      const it = M.kickoff(S.migrate(doc).doc, { device: 'touch', intro: true }).intent;
      it.context.venue.crowd = crowd; if (club) it.context.venue.club = club;
      window.__err = null; window.__hk.ctx.scenes.go('match', it).catch((e) => { window.__err = String((e && e.stack) || e); });
    }, [save, n, club]);
    await page.waitForFunction(() => window.__err || (window.__hk.scene === 'match' && window.__hk.match && window.__hk.ctx.stage.active && window.__hk.ready.then(() => true)), null, { timeout: 180000 }).catch(() => {});
    const err = await page.evaluate(() => window.__err); ok(name + ' 경기가 열린다', !err, err || '');
    const shot = async (tail, wait = 700) => { await page.waitForTimeout(wait); await page.screenshot({ timeout: 120000, type: 'jpeg', quality: 86, path: path.join(OUT, `${name}_${tail}_${quality}_${w}x${h}.jpg`) }); };
    const facts = () => page.evaluate(() => {
      const st = window.__hk.ctx.stage, a = st.active, per = a.stands.anchors.standMeta.per, seats = per.reduce((k, p) => k + p.seatRows.reduce((m, r) => m + r.blocks.reduce((b, [x, y]) => b + Math.round((y - x) / 0.5), 0), 0), 0);
      const own = a.crowd.seats.filter((s) => s.st !== undefined).length, led = a.root.getObjectByName('stage:ledRibbon'), i = st.info();
      return { key: a.key, seats, own, share: own / seats, night: a.night, venue: !!a.venue, dress: !!a.goalCam, style: led ? led.material.uniforms.uStyle.value : -1, ads: led ? led.material.uniforms.uHas.value : 0, seq: a.ground && a.ground.plan.cloth.seq, board: a.ground && a.ground.plan.board.join(), info: { dc: i.drawCalls, tris: i.triangles, tex: i.textureMB, prog: i.programs }, tier: st.ctx.quality.name };
    });
    const f = await facts(), want = Math.min(1, 0.96 * n / 2500);
    ok(`${name} 찬 자리 ${(want * 100).toFixed(0)}% ± 3%p`, Math.abs(f.share - want) <= 0.03, `${(f.share * 100).toFixed(1)}% (${f.own} / ${f.seats})`);
    ok(`${name} 조명 · 골 장면은 영웅 경기의 길 그대로, 간판은 천`, f.night === 'lit' && !f.venue && !f.dress && f.style === 4 && f.ads === 1, JSON.stringify(f));
    seen[away ? 'a' + away : 'h'] = f.seq + f.board;
    await shot('intro', 1200);
    for (let i = 0; i < 60; i++) { if (await page.evaluate(() => window.__hk.match.phase) === 'kickoff') break; await page.evaluate(() => window.__hk.ffwd(0.25)); }
    await shot('kickoff');
    await page.evaluate(() => window.__hk.ffwd(6)); await shot('play');
    await page.evaluate(() => window.__hk.ffwd(5)); await shot('play2');
    if (n === 800 || has('--wide')) {      // 구장을 한눈에: 카메라 자리를 손으로 놓고 한 번만 그린다
      for (const [tail, pos, at] of [['wide', [0, 14, 30], [0, 1, -12]], ['corner', [-20, 6, 8], [20, 2, -20]], ['end', [6, 7, 6], [34, 2, -6]]]) {
        const pic = await page.evaluate(([p, q]) => { const hk = window.__hk, st = hk.ctx.stage, c = st.camera; hk.ctx.loop.setPaused(true); c.position.set(...p); c.lookAt(...q); c.updateMatrixWorld(true); if (st.active.stands) st.active.stands.update(c, st.active.crowd); st.render(); return st.renderer.domElement.toDataURL('image/jpeg', 0.88); }, [pos, at]);
        fs.writeFileSync(path.join(OUT, `${name}_${tail}_${quality}_${w}x${h}.jpg`), Buffer.from(pic.split(',')[1], 'base64'));
      }
      await page.evaluate(() => window.__hk.ctx.loop.setPaused(false));
    }
    if (n === 1600) {
      await page.evaluate(() => { const st = window.__hk.ctx.stage; window.__old = st.active; st.setQualityName('low'); });
      await page.waitForFunction(() => window.__hk.ctx.stage.active !== window.__old, null, { timeout: 90000 }).catch(() => {});
      const g = await facts();
      ok(name + ' 낮은 화질로 다시 지어도 같은 구장 · 같은 몫', g.key === f.key && g.tier === 'low' && Math.abs(g.share - want) <= 0.03, `${g.key} ${(g.share * 100).toFixed(1)}%`);
      const c = await page.evaluate(() => { const st = window.__hk.ctx.stage; return { keys: [...st._arenas.keys()], key: st.active.key }; });
      ok(name + ' 캐시 열쇠 = arena.key', c.keys.includes(c.key), c.keys.join(' '));
    }
    await page.context().close();
  }
  if (seen.h && seen.a1) ok('구단마다 다른 현수막 · 간판', new Set(Object.values(seen)).size > 1, JSON.stringify(seen));
  ok('큰 구장 셋: 콘솔 오류 · 못 찾은 파일 0', errors.length === 0, [...new Set(errors)].slice(0, 5).join(' | '));
}
const seen = {};

/** 컵케이크와 케이크의 구장 (TOP_SPEC 8장): 말한 수마다 찬 자리의 몫, 하늘 셋, 홈과 원정의 옷, 그림 하나에 드는 것 */
const TOP = { 4: { full: 8000, floor: 0.36, top: 0.96, at: [1000, 4500, 8000], club: 'kr2_anyang', ads: 'town' }, 5: { full: 30000, floor: 0.44, top: 0.9, at: [5000, 17500, 30000], club: 'kr1_ulsan', ads: 'nation' } };
const MOST = { tris: 137358, draws: 41.9 };              // 영웅 경기의 잔디 구장이 지금 쓰는 것 (TOP_SPEC 17장)
async function topGrounds(save) {
  const quality = opt('--quality', 'mid'), [w, h] = opt('--size', '1000x609').split('x').map(Number), only = opt('--only', '');
  for (const tier of [4, 5]) for (const [i, n] of TOP[tier].at.entries()) {
    const G = TOP[tier], sky = [false, 'dusk', 'lit'][i], name = `v${tier}_${n}`, away = tier === 5 && i === 1; if (only && !only.split(',').includes(name)) continue;
    const page = await open(`scene=uilab&quality=${quality}&seed=1&textzoom=1.3`, { width: w, height: h }, Number(opt('--dpr', '1')));
    await page.evaluate(async ([doc, venue, away, intro]) => {
      const M = await import('/src/career/match.js'), S = await import('/src/career/state.js'), it = M.kickoff(S.migrate(doc).doc, { device: 'touch', intro }).intent;
      Object.assign(it.context.venue, venue); it.context.career.home = !away;
      window.__err = null; window.__hk.ctx.scenes.go('match', it).catch((e) => { window.__err = String((e && e.stack) || e); });
    }, [save, { tier, crowd: n, club: G.club, sky }, away, i === 2]);
    await page.waitForFunction(() => window.__err || (window.__hk.scene === 'match' && window.__hk.match && window.__hk.ctx.stage.active && window.__hk.ready.then(() => true)), null, { timeout: 180000 }).catch(() => {});
    const err = await page.evaluate(() => window.__err); ok(name + ' 경기가 열린다', !err, err || '');
    if (i === 2) {                      // 여는 길: 처음의 자리가 구장의 것이고, 예전의 끝자리를 지나고(= 가장 가까운 때 1.5 m 안), 킥오프까지 멈추지 않는다
      // 끝의 한 점만 보면 안 된다: 카메라는 그림의 시간으로, 경기는 틱으로 간다. 느린 기계에서는 길이 먼저 끝나 중계 카메라로 흐르기 시작한다 (그때의 자리는 세 구장이 모두 같다)
      const way = await page.evaluate(async (tier) => [...(await import('/src/gfx/camera/shots.js')).INTRO_WAYS[tier]], tier);
      const g = await page.evaluate(async () => {
        const h = window.__hk, m = h.ctx.match, at = () => h.ctx.stage.camera.position.toArray().map((v) => +v.toFixed(2)); let first = null, last = null, near = 99, left = 0;
        for (let i = 0; i < 900 && m.phase === 'intro'; i++) { await h.step(1); if (m.phase === 'intro') { first ||= at(); last = at(); const d = Math.hypot(last[0] - 20.8, last[1] - 10, last[2] - 24); if (d < near) { near = +d.toFixed(2); left = 0; } else left++; } }
        return { phase: m.phase, first, last, near, left };
      }).catch((e) => ({ phase: String(e).slice(0, 160) }));
      const gap = (p, q) => (p ? Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) : 99);
      ok(name + ' 여는 길: 제 자리에서 떠나 예전의 끝자리로, 킥오프까지', g.phase !== 'intro' && gap(g.first, way) < 4 && g.near < 1.5 && gap(g.last, [20.8, 10, 24]) < 8, `${JSON.stringify(g)} (처음 ${way.slice(0, 3)})`);
    }
    await page.evaluate(() => window.__hk.ffwd(4)); await page.waitForTimeout(500);
    const f = await page.evaluate(() => {
      const st = window.__hk.ctx.stage, a = st.active, per = a.stands.anchors.standMeta.per, seats = per.reduce((k, p) => k + p.seatRows.reduce((m, r) => m + r.blocks.reduce((b, [x, y]) => b + Math.round((y - x) / 0.5), 0), 0), 0);
      const own = a.crowd.seats.filter((s) => s.st !== undefined).length, led = a.root.getObjectByName('stage:ledRibbon'), i = st.info(), sides = [0, 1].map((t) => a.crowd.seats.filter((s) => s.st !== undefined && s.side === t).length);
      return { key: a.key, seats, own, share: own / seats, night: a.night, ads: led ? led.material.uniforms.uHas.value : 0, plan: a.ground && a.ground.plan.ads, sides, dc: i.drawCalls, tris: i.triangles };
    });
    const want = Math.min(G.top, G.floor + (G.top - G.floor) * n / G.full);
    ok(`${name} 찬 자리 ${(want * 100).toFixed(1)}% ± 1%p`, Math.abs(f.share - want) <= 0.01, `${(f.share * 100).toFixed(1)}% (${f.own} / ${f.seats})`);
    const hosts = f.sides[away ? 1 : 0] / (f.sides[0] + f.sides[1]);
    ok(`${name} 옷의 색: 홈 70 · 원정 30 (±5)${away ? ' · 내가 원정인 날' : ''}`, Math.abs(hosts - 0.7) <= 0.05, `홈 ${(hosts * 100).toFixed(1)}%`);
    ok(`${name} 하늘 ${sky || '낮'} · 제 간판의 그림`, f.night === (sky || false) && f.plan === G.ads && f.ads === 1, `${f.key} ${f.night} ${f.plan} ${f.ads}`);
    ok(`${name} 그림 하나: 삼각형 ${MOST.tris} · 그리기 ${MOST.draws} 이하`, f.tris <= MOST.tris && f.dc <= MOST.draws, `삼각형 ${f.tris} · 그리기 ${f.dc}`);
    await page.screenshot({ timeout: 120000, type: 'jpeg', quality: 86, path: path.join(OUT, `${name}_play_${quality}_${w}x${h}.jpg`) });
    if (quality !== 'low' && i === 1) {
      await page.evaluate(() => { const st = window.__hk.ctx.stage; window.__old = st.active; st.setQualityName('low'); });
      await page.waitForFunction(() => window.__hk.ctx.stage.active !== window.__old, null, { timeout: 90000 }).catch(() => {});
      const k = await page.evaluate(() => window.__hk.ctx.stage.active.key); ok(name + ' 낮은 화질로 다시 지어도 같은 구장', k === f.key, k);
    }
    await page.context().close();
  }
  ok('컵케이크와 케이크의 구장: 콘솔 오류 · 못 찾은 파일 0', errors.length === 0, [...new Set(errors)].slice(0, 5).join(' | '));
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
          if (o.name === 'props:one') {      // 소품을 하나로 합친 덩이: 파일이 온 차례대로 이어 붙이므로 같은 구장도 실행마다 점의 차례가 다르다. 점마다의 지문을 더해 차례를 지운다
            const as = Object.keys(o.geometry.attributes).sort().map((n) => ({ array: o.geometry.attributes[n].array, itemSize: o.geometry.attributes[n].itemSize, use: n === 'hkC' ? 3 : o.geometry.attributes[n].itemSize })), N = o.geometry.attributes.position.count; let sum = 0;      // hkC 의 넷째 수는 조각이 온 차례다 (onedraw.js)
            for (let v = 0; v < N; v++) { let g = 2166136261; for (const t of as) for (let j = 0; j < t.use; j++) g = mix(g, t.array[v * t.itemSize + j]); sum = (sum + (g >>> 0)) >>> 0; }
            h = mix(mix(h, N), sum);
          } else for (const n of Object.keys(o.geometry.attributes).sort()) { const t = o.geometry.attributes[n].array; h = mix(h, t.length); for (let i = 0; i < t.length; i += Math.max(1, (t.length / 400) | 0)) h = mix(h, t[i]); }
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
  if (modes.includes('--goals')) await goals();
  if (modes.includes('--ground')) await townGround();
} finally {
  if (browser) await browser.close();
  if (srv) await srv.close();
}
console.log(`venue_check: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
