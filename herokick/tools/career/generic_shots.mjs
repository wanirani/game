// tools/career/generic_shots.mjs — 일반 선수 열 명의 경기를 진짜 화면으로 보는 묶음 (docs/career/HOOKUP.md S-1 과 G 의 증명). 담당 tools.
//   node tools/career/generic_shots.mjs [--root <폴더>] [--out .work/generic] [--only vs,match,sheet,people,reuse,memory,perf,hero,missing,late,career]
// S-1 이 들어온 나무에서만 돈다(없으면 SKIP). G 가 아직 없으면 몸 · 얼굴 검사는 건너뛴다. 커리어 규칙이 만든 진짜 경기 의도에 공용 필살기를 달아 연다.
//   vs       VS 화면의 열 얼굴                                                → vs
//   match    HUD · 컷인(두 팀) · 골 · 전광판 · 다시 보기 · 결과 · 격돌, 몸의 삼각형 · 그리기 호출   → hud · cutin · cutin_away · goal · jumbo · replay · result · clash
//   sheet    얼굴 · 살빛 · 머리 스물여섯 · 수염의 초상, 두 벌의 옷과 번호 · 이름(앞 · 뒤), 컷인 자세  → faces · kits · cuts
//   people   새 표의 사람 (GROW_SPEC 6장): 여덟 팀 마흔 명의 초상과 온몸, 얼굴 스물여섯 · 눈썹 셋 · 수염 아홉 · 염색 셋 · 양말 셋 · 거울  → people_40 · people_line · people_faces · people_parts
//   reuse    같은 선수의 몸은 다시 쓰고, 머리나 번호를 바꾸면 새로 만드는가
//   memory   상대가 바뀌는 네 경기에서 도형 · 질감의 수가 쌓이지 않는가
//   perf     같은 장면을 대역 인형으로 그릴 때와의 시간 (소프트웨어 렌더링의 값이다. 기기의 값이 아니다)
//   hero     영웅만 나오는 경기는 일반 선수의 파일을 하나도 받지 않는가
//   missing  몸 파일이 없으면 대역 인형으로 도는가
//   late     초상을 다 못 찍고 시작한 경기: 내 컷인은 실루엣이 아니고, 못 찍은 컷인은 공이 멈출 때마다 이어 찍고, HUD 의 글자는 얼굴로 바뀌는가   → late_first · late_faces
//   career   커리어 화면(만들기 · 서명 · 기사 · 경기 전 · 허브 · 선수 · 외형)의 선수가 경기의 그 몸인가. 손가락 화면, 태블릿 크기 1000×609 (--view 844x390 처럼 바꾼다), 두 배 화소  → career_*
// PASS 는 "깨지지 않았다"는 뜻일 뿐이니 찍은 그림은 사람이 연다.

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(name); return i < 0 ? def : args[i + 1]; };
const ROOT = path.resolve(opt('--root', HERE));
const OUT = path.resolve(ROOT, opt('--out', '.work/generic'));
const DATA = await import(pathToFileURL(path.join(ROOT, 'src/data/index.js')).href);
if (typeof DATA.whoOf !== 'function') { console.log('SKIP: S-1 이 아직 들어오지 않았다 (data.whoOf 없음)'); process.exit(0); }
const HOOKED = fs.readFileSync(path.join(ROOT, 'src/gfx/chars.js'), 'utf8').includes('ctx.portraits');      // G 가 들어왔는가
const only = (opt('--only', '') || '').split(',').filter(Boolean);
const on = (name, needsG = false) => { if (only.length && !only.includes(name)) return false; if (needsG && !HOOKED) { console.log(`SKIP  ${name}: G 의 토막이 아직 없다`); return false; } return true; };
const TRI_LIMIT = 7000, SIZES = ['512x512', '1024x1024'];      // 동료 · 상대 / 내 선수 (men.js 의 SHEET)

const { startServer } = await import(pathToFileURL(path.join(ROOT, 'tools/serve.mjs')).href);
const { chromium } = createRequire(import.meta.url)('playwright');
fs.mkdirSync(OUT, { recursive: true });
const srv = await startServer({ port: 0, root: ROOT, quiet: true });
const base = srv.url.replace(/\/$/, '');
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
let bad = [];
let asked = [];
page.on('request', (r) => asked.push(r.url().slice(base.length)));
page.on('console', (m) => { if (m.type() === 'error') bad.push('콘솔 ' + m.text().slice(0, 200)); });
page.on('pageerror', (e) => bad.push('예외 ' + e.message.slice(0, 200)));
page.on('response', (r) => { if (r.status() >= 400) bad.push(`${r.status()} ${r.url().slice(base.length)}`); });

let pass = 0; let fail = 0;
const ok = (name, good, detail = '') => { if (good) pass += 1; else fail += 1; console.log(`${good ? 'PASS' : 'FAIL'}  ${name}${detail === '' ? '' : '  ' + detail}`); };
const save = (name, url) => fs.writeFileSync(path.join(OUT, name + '.png'), Buffer.from(url.split(',')[1], 'base64'));
const quiet = (name) => { ok(name + ': 콘솔 오류 · 예외 · 못 찾은 파일 0', !bad.length, [...new Set(bad)].slice(0, 6).join(' | ')); bad = []; };
const shot = (name) => page.screenshot({ path: path.join(OUT, name + '.png'), timeout: 120000 });     // 다른 일로 바쁜 기계에서는 그림 한 장이 30초를 넘기도 한다
const blankCount = (sel) => page.evaluate((s) => [...document.querySelectorAll(s)].filter((c) => {
  let k = c;
  if (c.tagName === 'IMG') { if (!c.complete || !c.naturalWidth) return true; k = document.createElement('canvas'); k.width = c.naturalWidth; k.height = c.naturalHeight; k.getContext('2d').drawImage(c, 0, 0); }      // HUD 의 얼굴은 그려서 굳힌 그림이다
  const d = k.getContext('2d').getImageData(0, 0, k.width, k.height).data;
  for (let i = 3; i < d.length; i += 4) if (d[i]) return false;
  return true;
}).length, sel);
const hudFaces = () => page.evaluate(() => document.querySelectorAll('.hud-mini > img').length);

async function open(query) {
  await page.goto(`${base}/?${query}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__hk && (window.__hk.ready === true || document.documentElement.dataset.hk === 'ready'), null, { timeout: 90000 });
}
async function boot(query, club = 2) {
  await open(query);
  await page.evaluate(async (club) => {
    const S = await import('/src/career/state.js');
    const T = await import('/src/career/transfer.js');
    const M = await import('/src/career/match.js');
    const L = await import('/src/data/career/leagues.js');
    await import('/src/data/playerdef.js');                    // 공용 필살기 표를 건다 (경기 길에서는 sim 이 들인다)
    const d = S.presetDraft('striker');
    d.name = '한가온'; d.nameEn = 'HANGAON';
    const st = T.joinClub(S.createCareer(d, 'browse'), L.clubsOf('kr_l6')[club]).state;
    const it = M.kickoff(st).intent;
    it.config.humans = [{ team: 0, device: 'kb' }];
    Object.assign(it.config.options, { intro: false, cutin: 'full' });
    it.config.pitch = 'grass';                                 // 전광판이 있는 경기장
    Object.assign(it.config.home.lineup[3].specials, { shot: 'c_shot_blast@fire' });
    it.config.home.lineup[3].cry = { shot: '간다!' };
    window.__it = it;
  }, club);
}

async function play() {
  await page.evaluate(() => { window.__err = null; window.__hk.ctx.scenes.go('match', structuredClone(window.__it)).catch((e) => { window.__err = String(e && e.stack || e); }); });
  await page.waitForTimeout(500);
  await page.waitForFunction(() => window.__err || (window.__hk.ctx.loop && (() => { try { window.__hk.summary(); return true; } catch { return false; } })()), null, { timeout: 90000 });
  const err = await page.evaluate(() => window.__err);
  if (err) throw new Error(err);
}
/** 내 선수의 배우 번호 (같은 몸이면 같은 번호) */
const myActor = () => page.evaluate(() => { const a = window.__hk.chars.actors[3]; const L = window.__A || (window.__A = []); if (!L.includes(a)) L.push(a); return L.indexOf(a); });
const leave = async (change) => { await page.evaluate((c) => { window.__hk.ctx.scenes.go('uilab').catch(() => {}); if (c) Object.assign(window.__it.config.home.lineup[3].look, c); }, change || null); await page.waitForFunction(() => !window.__hk.match, null, { timeout: 60000 }); await page.waitForTimeout(1500); };


/** 전광판의 판 (512×288 캔버스) */
const board = () => page.evaluate(() => {
  let out = null;
  window.__hk.stage.scene.traverse((o) => { const im = o.material && o.material.map && o.material.map.image; if (!out && im && im.width === 512 && im.height === 288 && im.toDataURL) out = im.toDataURL(); });
  return out;
});

const SETS = {
  async vs() {
    await boot('auto=match&human=none&seed=1&quality=low');
    await page.evaluate(() => import('/src/ui/career_art.js').then((m) => { window.__hk.ctx.ui.clubArt = window.__hk.ctx.ui.clubArt || m.clubArt; }).then(() => import('/src/core/sheets.js')).then((m) => m.loadSheets('career')));   // 커리어의 문이 거는 것
    await page.evaluate(() => { window.__hk.ctx.ui.show('vs', { intent: window.__it, n: 5, total: 5, auto: false }); });   // auto: false = 5초 뒤에 저절로 닫히지 않는다
    await page.waitForSelector('.k2-vs-name', { timeout: 20000 });
    await page.waitForTimeout(1200);
    await shot('vs');
    const vs = await page.evaluate(() => ({ names: [...document.querySelectorAll('.k2-vs-name b, .k2-vs-sub')].map((e) => e.textContent.trim()) }));
    ok('VS 의 두 구단과 두 주장의 이름', vs.names.length === 4 && vs.names.every(Boolean), vs.names.join(' '));
    const top = await page.evaluate(() => ({ crests: document.querySelectorAll('.k2-vs-mark .k2-mark-club').length, text: document.querySelector('.k2-vs').textContent, want: (window.__it.context.venue || {}).name }));
    if (top.crests || HOOKED) ok('VS 의 구단 문장 둘과 구장 이름 (GR-18 · GR-19)', top.crests === 2 && !!top.want && top.text.includes(top.want), `문장 ${top.crests} ${top.want}`);
  },

  async match() {
    // 초상을 기다리는 한도(6초)를 60초로 늘려 둔다. 여기서 보는 것은 '만든 배우로 다 찍는가' 다. 소프트웨어 렌더링으로 다른 일과 함께 돌면 열세 장이 6초를 넘기도 한다.
    // 한도를 넘긴 경기는 late 가 본다
    await page.route('**/src/gfx/chars.js', async (r) => { const a = await r.fetch(); await r.fulfill({ response: a, body: (await a.text()).replace(/FACE_WAIT_MS = \d+/, 'FACE_WAIT_MS = 60000') }); });
    await boot('scene=uilab&quality=mid&seed=1');
    // 큰 전광판까지 보려고 보통 경기장에서 연다. 동네 구장(G2)에는 큰 화면이 없다. 동네 구장의 그림은 venue_check.mjs 와 이 파일의 다른 부분에서 나온다
    await page.evaluate(() => { Object.assign(window.__it.config.away.lineup[3].specials, { shot: 'c_shot_blast@ice' }); window.__it.config.home.lineup[0].specials.save = 'c_save_wall@fire'; delete window.__it.context.venue;  });
    await play();
    await page.evaluate(() => window.__hk.ffwd(6));
    await page.waitForTimeout(800);
    await shot('hud');
    const hud = await page.evaluate(() => ({ minis: document.querySelectorAll('.hud-mini').length, me: document.querySelectorAll('.hud-mini-me').length, name: document.querySelector('.hud-card-name').textContent }));
    ok('HUD: 초상 열, 별 하나, 카드에 번호와 이름', hud.minis === 10 && hud.me === 1 && /^\d+ \S+/.test(hud.name), JSON.stringify(hud));
    ok('HUD 의 빈 초상 0', await hudFaces() === 10 && await blankCount('.hud-mini > img, .hud-card-face img') === 0);
    ok('몸이 열이고 모두 제 선수의 것', await page.evaluate(() => window.__hk.chars.actors.every((a, i) => a && a.heroId === (i < 5 ? window.__it.config.home : window.__it.config.away).lineup[i % 5].id)));
    if (HOOKED) {
      const b = await page.evaluate(async () => {
        const hk = window.__hk, A = hk.chars.actors, st = hk.stage, info = st.renderer.info.render, maps = new Set();
        hk.ctx.loop.setPaused(true);
        const calls = (v) => { for (const a of A) a.root.visible = v; info.calls = 0; st.render({ now: 0, rawDt: 0, dt: 0, worldDt: 0, alpha: 1, steps: 0, paused: true }); return info.calls; };
        const far = A.map((a) => [a.root, a.skinned.frustumCulled]);
        const shadow = st.renderer.shadowMap.enabled, all = calls(true), none = calls(false);
        st.renderer.shadowMap.autoUpdate = false; const all2 = calls(true), none2 = calls(false); st.renderer.shadowMap.autoUpdate = true;
        calls(true); hk.ctx.loop.setPaused(false);
        const P = await hk.ctx.portraits.open();
        const each = A.map((a) => { const n = []; a.model.traverse((o) => { if (o.isMesh && o.visible) n.push(o.name); }); const m = a.skinned.material.map; maps.add(m); return [a.generic === true, a.tris, n.length, m && m.image ? m.image.width + 'x' + m.image.height : '-']; });
        return { each, maps: maps.size, shadow, withShadow: all - none, plain: all2 - none2, faces: P.info(), matte: [st.renderer.info.programs.filter((p) => st.renderer.getContext().getShaderSource(p.fragmentShader).includes('hkCalm')).length, A.filter((a) => a.skinned.material.userData.matte && a.skinned.material.roughness === 1).length], n: far.length, heights: A.map((a) => +a.root.scale.y.toFixed(3)) };
      });
      const tris = b.each.map((e) => e[1]);
      ok(`몸: 열 모두 generic, 삼각형 ${TRI_LIMIT} 이하 (내 선수 8000)`, b.each.every((e) => e[0] && Number(e[1]) <= (e[3] === SIZES[1] ? 8000 : TRI_LIMIT)), `${Math.min(...tris)}–${Math.max(...tris)}`);
      ok('몸: 메시 둘(몸 + 외곽선), 저마다 질감 한 장', b.each.every((e) => e[2] === 2 && SIZES.includes(e[3])) && b.each.filter((e) => e[3] === SIZES[1]).length <= 1 && b.maps === 10, `${b.maps}장 ${[...new Set(b.each.map((e) => e[3]))].join(' ')}`);
      ok('몸: 무광 천의 셰이더 (G4)', b.matte[0] >= 1 && b.matte[1] === 10, `그 글이 든 프로그램 ${b.matte[0]}, 몸 ${b.matte[1]}`);
      ok('몸: 그리기 호출 (화면 안의 몸 + 외곽선)', b.plain <= 20, `열 명을 숨기면 ${b.plain} 줄고, 그림자를 함께 그리면 ${b.withShadow} 준다`);
      ok('몸: 키가 저마다 다르다', new Set(b.heights).size >= 5, b.heights.join(' '));
      ok('초상 열 장은 경기 전에 찍혔고 사진관은 닫혔다', b.faces.busts === 10 && b.faces.bodies === 0 && !b.faces.open, JSON.stringify(b.faces));
    }

    for (const [who, id, name] of [[3, 'c_shot_blast@fire', 'cutin'], [8, 'c_shot_blast@ice', 'cutin_away']]) {
      if (who === 8) {
        const can = await page.evaluate((id) => { try { window.__hk.scenario({ type: 'special', id }); return true; } catch { return false; } }, id);
        if (!can) continue;
      } else await page.evaluate((id) => window.__hk.scenario({ type: 'special', id }), id);
      const cut = await page.evaluate(() => window.__hk.stepUntil((m) => m.cine && m.cine.kind === 'cutin' && m.cine.t >= m.cine.len / 2, 600));
      await page.waitForTimeout(400);
      await shot(name);
      ok('공용 필살기의 컷인 ' + name, cut > 0);
      if (HOOKED) ok('컷인의 그림은 실루엣이 아니라 그 선수다 ' + name, await page.evaluate(() => { const a = document.querySelector('canvas.ci-f-art'); return !!a && !a.classList.contains('ci-f-gen') && a.width === 512; }));
      if (who === 3) await SETS.goal();
    }
    // 격돌 막대의 두 얼굴: 상대의 필살 슛에 우리 골키퍼가 필살 방어로 맞선다
    await page.evaluate(() => window.__hk.stepUntil((m) => m.phase === 'play' && !m.cine, 3000));
    await page.evaluate(() => window.__hk.scenario({ type: 'special', id: 'c_save_wall@fire' }));
    const met = await page.evaluate(() => window.__hk.stepUntil((m) => m.clash, 1200));
    await page.evaluate(() => window.__hk.stepUntil(() => false, 6));
    await page.waitForTimeout(500);
    await shot('clash');
    if (met > 0) ok('격돌 막대의 두 얼굴', await page.evaluate(() => document.querySelectorAll('.ci-clash-face canvas').length) === 2 && await blankCount('.ci-clash-face canvas') === 0);
    else {                                                      // 골키퍼가 닿지 못해 격돌이 나지 않으면 막대가 부르는 그 함수로 두 얼굴만 그려 본다
      const url = await page.evaluate(async () => {
        const ui = window.__hk.ctx.ui, G = ui && ui.cutin && ui.cutin.impl && ui.cutin.impl.gauges;
        if (!G || !G._clashFace) return null;
        const out = document.createElement('canvas'); out.width = 200; out.height = 100;
        const box = [8, 0].map((pid) => { const side = { face: document.createElement('div'), name: document.createElement('span') }; G._clashFace(side, window.__hk.match, pid); return side; });
        await new Promise((r) => setTimeout(r, 600));
        box.forEach((b, i) => { const c = b.face.querySelector('canvas'); if (c) out.getContext('2d').drawImage(c, i * 100, 0, 100, 100); });
        return { url: out.toDataURL(), names: box.map((b) => b.name.textContent) };
      });
      if (url) save('clash_faces', url.url);
      const want = await page.evaluate(() => [window.__it.config.away.lineup[3].name, window.__it.config.home.lineup[0].name]);
      ok('격돌 막대의 두 얼굴 (격돌은 나지 않아 함수만 불렀다)', !!url && await page.evaluate(async (u) => { const im = new Image(); im.src = u; await im.decode(); const c = document.createElement('canvas'); c.width = 200; c.height = 100; const g = c.getContext('2d'); g.drawImage(im, 0, 0); return [0, 100].every((x) => { const d = g.getImageData(x, 0, 100, 100).data, n = new Set(); for (let i = 0; i < d.length; i += 4) n.add((d[i] >> 4) << 8 | (d[i + 1] >> 4) << 4 | d[i + 2] >> 4); return n.size > 60; }); }, url.url) && url.names.every((n, i) => n.includes(want[i])), url ? url.names.join(' · ') : '막대가 없다');
    }
    quiet('경기');
    await page.unroute('**/src/gfx/chars.js');
  },

  /** match 의 가운데: 골 · 전광판 · 다시 보기 · 결과 */
  async goal() {
    const goal = await page.evaluate(() => { const n = window.__hk.match.score[0] + window.__hk.match.score[1]; return window.__hk.stepUntil((m) => m.score[0] + m.score[1] > n, 5000); });
    await page.evaluate(() => window.__hk.stepUntil(() => false, 45));
    await page.waitForTimeout(400);
    await shot('goal');
    const banner = await page.evaluate(() => { const g = window.__hk.match.goal; const cfg = window.__it.config; return { by: g && (g.scorer < 5 ? cfg.home : cfg.away).lineup[g.scorer % 5].name, text: document.querySelector('.hud-banner') ? document.querySelector('.hud-banner').textContent : '' }; });
    ok('골 띠에 넣은 선수의 이름', goal > 0 && !!banner.by && banner.text.includes(banner.by), JSON.stringify(banner));
    // 전광판 · 축포는 화면이 넣은 선수에게 넘어갈 때(match.goal.netCamTicks) 시작한다. 그때까지는 그물 속 공을 본다
    await page.evaluate(async () => { const { BALANCE } = await import('/src/data/index.js'), at = BALANCE.match.goal.netCamTicks + 40; await window.__hk.stepUntil((m) => m.phase !== 'goal' || m.phaseTick >= at, 200); });
    await page.waitForTimeout(400);
    const jumbo = await board();
    if (jumbo) save('jumbo', jumbo);
    ok('전광판의 판을 떴다', !!jumbo);
    if (HOOKED && jumbo) {
      // 둥근 판의 가운데가 얼굴인가: 첫 글자(흰색)도 팀 색도 아닌 살빛
      const c = await page.evaluate(async (url) => { const im = new Image(); im.src = url; await im.decode(); const k = document.createElement('canvas'); k.width = 512; k.height = 288; const g = k.getContext('2d'); g.drawImage(im, 0, 0); const seen = new Set(); for (let y = 60; y < 170; y += 6) for (let x = 60; x < 126; x += 6) { const d = g.getImageData(x, y, 1, 1).data; seen.add([d[0] >> 4, d[1] >> 4, d[2] >> 4].join()); } return seen.size; }, jumbo);
      ok('전광판의 둥근 판에 얼굴', c > 24, `색 ${c}가지 (글자뿐이면 열 가지 안팎)`);
    }
    await page.evaluate(() => window.__hk.ffwd(2.2));
    await page.waitForTimeout(700);
    await shot('replay');
    await page.evaluate(() => window.__hk.stepUntil((m) => m.phase === 'play', 3000));      // 다시 보기가 화면을 덮고 있으면 결과 화면이 그 밑에 깔린다
    await page.waitForFunction(() => !document.querySelector('.hk-replaying'), null, { timeout: 15000 }).catch(() => {});
    await page.evaluate(() => { const s = window.__hk.summary(); if (s.mvp < 0) s.mvp = 3; window.__done = window.__hk.ctx.ui.show('result', { summary: s, intent: window.__it }); });
    await page.waitForSelector('.k2-result-mvp > b', { timeout: 20000 });
    await page.waitForTimeout(3500);                              // 등장 움직임이 끝날 때까지
    await shot('result');
    ok('결과 화면이 맨 위에 보인다', await page.evaluate(() => { const e = document.querySelector('.k2-result-mvp > b'); if (!e || document.querySelector('.hk-replaying')) return false; const b = e.getBoundingClientRect(), hit = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); let o = 1; for (let n = e; n && n.nodeType === 1; n = n.parentElement) o *= Number(getComputedStyle(n).opacity); return !!hit && !!hit.closest('.k2-result') && o > 0.9; }));
    const mvp = await page.evaluate(() => { const e = document.querySelector('.k2-result-mvp > b'); return e ? e.textContent.trim() : ''; });
    ok('결과 화면의 최우수 선수: 이름과 번호', /\S+ \d+$/.test(mvp), mvp);
    await page.evaluate(() => { window.__hk.ctx.ui.hide(); });
    await page.waitForTimeout(400);
  },

  async sheet() {
    await boot('scene=uilab&quality=mid&seed=1');
    const r = await page.evaluate(async () => {
      const hk = window.__hk, ctx = hk.ctx, P = await ctx.portraits.open(), L = await import('/src/data/career/leagues.js'), T = await import('/src/gfx/three.js');
      const G = await import('/src/gfx/chars/generic.js');
      const all = L.clubsOf('kr_l6').map((id) => L.getClub(id)), clubs = [0, 1, 2, 3].map((n) => all.find((c) => c.pattern === n));
      const names = ['HANGAON', 'KIM', 'BAEK SEUNGHO', 'OH', 'JANG', 'NAMGUNG', 'SEO', 'MIN'];
      const def = (i, look, x = {}) => ({ id: 'sheet' + i, ext: {}, name: '선수', nameEn: names[i % names.length], no: [7, 10, 23, 99, 1, 18, 4, 31][i % 8], height: 1.8, build: 1, role: 'FW', club: clubs[i % 4].id, look, ...x });
      const canvas = (w, h, bg) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, w, h); return [c, g]; };
      const box = async (d, team, size) => { const c = document.createElement('canvas'); c.width = c.height = size; await P.paint(c, d, team); return c; };
      // 얼굴: 머리 스물여섯 · 얼굴 스물여섯 · 살빛 다섯 · 머리 색 여덟 · 수염을 고루
      const [faces, fg] = canvas(9 * 256, 3 * 256, '#223');
      for (let i = 0; i < 26; i++) {
        const look = { skin: 1 + (i * 2 + (i >> 2)) % 5, hair: i, hairCol: (i * 3) % 8, face: i < 10 ? i : (i * 7) % 26, beard: [0, 0, 1, 0, 2, 0, 3, 0, 4, 0, 5, 0, 6, 0, 7, 0, 8][i % 17], boots: i % 6, acc: i === 13 ? 1 : 0 };
        fg.drawImage(await box(def(i, look), null, 256), (i % 9) * 256, Math.floor(i / 9) * 256);
      }
      // 옷: 구단 넷의 첫째 옷 · 둘째 옷 · 골키퍼 · 지난 시즌에 컵을 든 구단의 첫째 옷(문장 위의 금색 별), 앞과 뒤
      const W = 200, H = 330, cols = 8, [kits, kg] = canvas(cols * W, 4 * H, '#6b8f5a');
      const rr = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); rr.setSize(W * 2, H * 2, false); rr.setClearColor(0, 0);
      const scene = new T.Scene(), cam = new T.PerspectiveCamera(22, W / H, 0.1, 30), sun = new T.DirectionalLight(0xfff2dd, 2.4); sun.position.set(-2.5, 5, 4);
      scene.add(sun, new T.HemisphereLight(0xdfeaff, 0x6d7a52, 1.5)); cam.position.set(0, 1.15, 5.4); cam.lookAt(0, 0.95, 0);
      const tris = [];
      for (let row = 0; row < 4; row++) for (let i = 0; i < 4; i++) {
        const [a, b] = clubs[i].colors, colors = row === 1 ? { primary: b, secondary: a, accent: a } : { primary: a, secondary: b, accent: b };
        const n = row * 4 + i, d = def(n, { skin: 1 + n % 5, hair: (n * 5) % 26, hairCol: n % 8, face: (n * 3) % 26, beard: n % 9, boots: n % 6, acc: 0 }, { club: clubs[i].id, build: [0.86, 1, 1.12, 1.22][i], height: 1.8, ...(row === 3 ? { cupStar: true } : {}) });
        const actor = await hk.ctx.chars.createActor(d, { colors, slotRole: row === 2 ? 'GK' : 'FIELD' });
        tris.push(actor.tris);
        actor.pose(row === 2 ? 'gk_ready' : 'idle', 0.4); actor.blob.visible = false; scene.add(actor.root);
        for (const [k, yaw] of [[0, 0.25], [1, Math.PI + 0.25]]) { actor.root.rotation.y = yaw; rr.render(scene, cam); kg.drawImage(rr.domElement, (i * 2 + k) * W, row * H, W, H); }
        actor.dispose();
      }
      rr.dispose();
      // 컷인 자세 다섯 × 두 팀 (화면에 나오는 방향으로)
      const [cuts, cg] = canvas(5 * 300, 2 * 300, '#1b2438');
      for (let t = 0; t < 2; t++) for (const [i, kind] of ['shot', 'dribble', 'defense', 'save', 'ultimate'].entries()) {
        const rec = await P.cut(def(20 + i + t * 5, { skin: 1 + (i + t) % 5, hair: (i * 5 + t * 3) % 26, hairCol: i, face: i * 5 + t, beard: 0, boots: i, acc: 0 }, { role: kind === 'save' ? 'GK' : 'FW' }), kind, null, t === 0);
        cg.save(); cg.translate(i * 300, t * 300); if (t === 0) { cg.translate(300, 0); cg.scale(-1, 1); } cg.drawImage(rec.el, 0, 0, 300, 300); cg.restore();
      }
      return { faces: faces.toDataURL(), kits: kits.toDataURL(), cuts: cuts.toDataURL(), info: P.info(), tris, limit: G.TRI_LIMIT };
    });
    for (const k of ['faces', 'kits', 'cuts']) save(k, r[k]);
    ok('초상 · 컷인의 창고가 넘치지 않는다 (12 · 8장)', r.info.busts <= 12 && r.info.cuts <= 8 && !r.info.open, JSON.stringify(r.info));
    ok('옷 열여섯 벌의 몸', Math.max(...r.tris) <= r.limit, `${Math.min(...r.tris)}–${Math.max(...r.tris)}`);
    quiet('그림판');
  },

  async people() {
    await boot('scene=uilab&quality=mid&seed=1');
    const r = await page.evaluate(async () => {
      const hk = window.__hk, P = await hk.ctx.portraits.open(), T = await import('/src/gfx/three.js'), G = await import('/src/gfx/chars/generic.js'), GP = { PICK: (await import('/src/data/playerdef.js')).LOOK_PICK };
      const S = await import('/src/career/state.js'), TR = await import('/src/career/transfer.js'), GE = await import('/src/career/gen.js'), L = await import('/src/data/career/leagues.js');
      const canvas = (w, h, bg) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, w, h); return [c, g]; };
      const box = async (d, team, size) => { const c = document.createElement('canvas'); c.width = c.height = size; await P.paint(c, d, team); return c; };
      const word = (g, text, x, y, px = 15) => { g.fillStyle = '#fff'; g.font = `${px}px sans-serif`; g.textAlign = 'center'; g.fillText(text, x, y); };
      const d = S.presetDraft('striker'); d.name = '한가온'; d.nameEn = 'HANGAON';
      const st = TR.joinClub(S.createCareer(d, 'people'), L.clubsOf('kr_l6')[2]).state; st.names = 9; st.season.n = 2;
      const teams = ['kr_l6', 'kr_l5', 'kr_l4', 'kr_l3'].flatMap((l) => L.clubsOf(l).slice(2, 4)).filter((c) => c !== st.club.id).concat(L.clubsOf('kr_l6').slice(4, 5)).slice(0, 8).map((id) => [id, GE.squadOf(st, id)]);
      // 온몸: 경기의 카메라처럼 조금 위에서, 팀마다 다섯이 한 줄
      const W = 130, H = 210, [line, lg] = canvas(10 * W, 4 * H, '#5d8a4e'), rr = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); rr.setSize(W * 2, H * 2, false); rr.setClearColor(0, 0);
      const scene = new T.Scene(), cam = new T.PerspectiveCamera(16, W / H, 0.1, 40), sun = new T.DirectionalLight(0xfff2dd, 2.4); sun.position.set(-2.5, 5, 4);
      scene.add(sun, new T.HemisphereLight(0xdfeaff, 0x6d7a52, 1.5)); cam.position.set(0, 3.3, 8.4); cam.lookAt(0, 0.95, 0);
      const B = 200, [forty, fg] = canvas(10 * B, 4 * (B + 22), '#223'), tris = [], keys = new Set();
      for (const [t, [id, five]] of teams.entries()) for (const [i, p] of five.entries()) {
        const col = (t % 2) * 5 + i, row = t >> 1, gk = i === 0, c = L.getClub(id).colors, colors = { primary: c[0], secondary: c[1], accent: c[1] };
        fg.drawImage(await box(p, null, B), col * B, row * (B + 22)); word(fg, `${p.no} ${p.name} ${Math.round(p.height * 100)}`, (col + 0.5) * B, row * (B + 22) + B + 16);
        const a = await hk.ctx.chars.createActor(p, { colors, slotRole: gk ? 'GK' : 'FIELD' });
        tris.push(a.tris); keys.add(G.genericKey(p, colors, gk ? 'GK' : 'FIELD')); a.pose(gk ? 'gk_ready' : 'idle', 0.4); a.blob.visible = false; a.root.rotation.y = 0.35; scene.add(a.root); rr.render(scene, cam); lg.drawImage(rr.domElement, col * W, row * H, W, H); a.dispose();
      }
      const one = (look, x = {}) => ({ id: 'p', kind: 'custom', ext: {}, name: '선수', nameEn: 'SON', no: 7, height: 1.8, build: 1, role: 'FW', club: 'kr6_sanggye', look: { skin: 2, hair: 2, hairCol: 0, face: 0, beard: 0, boots: 0, acc: 0, ...look }, ...x });
      const n = GP.PICK.face, [faces, g2] = canvas(13 * B, 6 * B, '#223');
      for (let k = 0; k < 3; k++) for (let f = 0; f < n; f++) g2.drawImage(await box(one({ face: f, skin: [2, 4, 1][k], hair: [12, 1, 14][k], hairCol: [0, 0, 2][k] }), null, B), (f % 13) * B, (k * 2 + Math.floor(f / 13)) * B);
      const [parts, g3] = canvas(8 * B, 7 * B, '#223');
      let at = 0; const put = async (look, text) => { const x = (at % 8) * B, y = Math.floor(at / 8) * B; g3.drawImage(await box(one(look), null, B), x, y); word(g3, text, x + B / 2, y + B - 6); at += 1; };
      for (const f of [0, 1, 2, 8]) for (const b of [1, 0]) await put({ face: f, brow: b ? 1 : 2 }, `얼굴 ${f} 눈썹 ${b ? 1 : 2}`);
      for (const k of [2, 5, 1, 4]) for (const b of [3, 1]) await put({ skin: k, beard: b, face: 1, hairCol: k === 1 ? 4 : 0 }, `살 ${k} 수염 ${b}`);
      for (let b = 1; b < 9; b++) await put({ beard: b, face: 23, skin: 3, hair: 12 }, `수염 ${b}`);
      for (const h of [12, 14, 15, 18, 21, 22, 23, 24]) await put({ hair: h, hairCol: h % 4, face: h - 10, skin: 1 + h % 4 }, `머리 ${h}`);
      for (const h of [0, 4, 6, 7, 1, 8, 9, 11]) await put({ hair: h, tint: 1 + h % 3 }, `머리 ${h} 염색 ${1 + h % 3}`);
      for (const h of [0, 4, 13, 11]) for (const f of [0, 1]) await put({ hair: h, flip: f, hairCol: 2 }, `머리 ${h} 거울 ${f}`);
      for (const h of [6, 2, 0, 5]) for (const c of [0, 4]) await put({ hair: h, hairCol: c, acc: 1 }, `머리띠 ${h}.${c}`);
      const [socks, g4] = canvas(6 * 260, 360, '#5d8a4e'); cam.position.set(0, 1.0, 5.2); cam.lookAt(0, 0.45, 0); cam.fov = 14; cam.updateProjectionMatrix();
      for (let k = 0; k < 3; k++) for (const [j, yaw] of [[0, 0.4], [1, Math.PI - 0.6]]) { const a = await hk.ctx.chars.createActor(one({ sock: k, skin: [2, 4, 1][k] }, { club: ['kr6_sanggye', 'kr6_mangwon', 'kr6_guwol'][k] }), { slotRole: 'FIELD' }); a.pose('idle', 0.4); a.blob.visible = false; a.root.rotation.y = yaw; scene.add(a.root); rr.render(scene, cam); g4.drawImage(rr.domElement, 0, 0, W * 2, H * 2, (k * 2 + j) * 260, 0, 260, 420); a.dispose(); }
      rr.dispose();
      return { forty: forty.toDataURL(), line: line.toDataURL(), faces: faces.toDataURL(), parts: parts.toDataURL(), socks: socks.toDataURL(), tris, keys: keys.size, limit: G.TRI_LIMIT };
    });
    for (const [k, name] of [['forty', 'people_40'], ['line', 'people_line'], ['faces', 'people_faces'], ['parts', 'people_parts'], ['socks', 'people_socks']]) save(name, r[k]);
    ok('마흔 명의 몸: 열쇠가 저마다 다르고 삼각형이 상한 안', r.keys === 40 && Math.max(...r.tris) <= r.limit, `열쇠 ${r.keys}, ${Math.min(...r.tris)}–${Math.max(...r.tris)}`);
    quiet('새 표의 사람');
  },

  async reuse() {
    await boot('scene=uilab&quality=low&seed=1');
    await play(); const a = await myActor();
    await leave(); await play(); const b = await myActor();
    await leave({ hair: 5 }); await play(); const c = await myActor();
    ok('같은 외형이면 몸을 다시 쓰고, 머리를 바꾸면 새로 만든다', a === b && c !== b, `${a} ${b} ${c}`);
    if (HOOKED) {
      await leave(); await page.evaluate(() => { window.__it.config.home.lineup[3].no = 77; }); await play(); const d = await myActor();
      ok('번호를 바꾸면 새로 만든다', d !== c, `${c} ${d}`);
    }
    quiet('몸 다시 쓰기');
  },

  async memory() {
    await boot('scene=uilab&quality=low&seed=1');
    await page.evaluate(async () => {                          // 상대 네 팀: 다른 구단에서 같은 리그의 경기를 만들어 원정 쪽만 바꾼다
      const S = await import('/src/career/state.js'), T = await import('/src/career/transfer.js'), M = await import('/src/career/match.js'), L = await import('/src/data/career/leagues.js');
      window.__away = [3, 4, 5, 6].map((n) => { const d = S.presetDraft('striker'); d.name = '남'; d.nameEn = 'NAM'; return M.kickoff(T.joinClub(S.createCareer(d, 'other' + n), L.clubsOf('kr_l6')[n]).state).intent.config.away; });
    });
    const seen = [];
    for (let i = 0; i < 4; i++) {
      await page.evaluate((i) => { window.__it.config.away = structuredClone(window.__away[i]); }, i);
      await play();
      await page.evaluate(() => window.__hk.ffwd(2));
      await page.waitForTimeout(600);
      seen.push(await page.evaluate(async () => { const m = window.__hk.stage.renderer.info, P = window.__hk.ctx.portraits ? (await window.__hk.ctx.portraits.open()).info() : {}; return { geo: m.memory.geometries, tex: m.memory.textures, prog: m.programs.length, pool: window.__hk.ctx.chars.pool.length, busts: P.busts, cuts: P.cuts }; }));
      if (i < 3) await leave();
    }
    const last = seen[3], ref = seen[1];
    ok('상대가 바뀌는 네 경기: 둘째 경기부터 도형 · 질감이 늘지 않는다', last.geo <= ref.geo && last.tex <= ref.tex && last.pool <= 10, seen.map((m) => `도형 ${m.geo} 질감 ${m.tex} 셰이더 ${m.prog} 배우 ${m.pool} 초상 ${m.busts}`).join(' → '));
    quiet('네 경기');
  },

  async perf() {
    // 같은 경기 장면에 같은 선수의 몸 열과 인형 열을 번갈아 세우고, 사람이 없는 장면과의 차이를 잰다 (번갈아 재면 다른 일로 느려진 때가 고르게 섞인다)
    await boot('scene=uilab&quality=mid&seed=1');
    await play();
    await page.evaluate(() => window.__hk.ffwd(6));
    await page.waitForTimeout(500);
    const r = await page.evaluate(async () => {
      const hk = window.__hk, st = hk.stage, gl = st.renderer.getContext(), px = new Uint8Array(4), f = { now: 0, rawDt: 0, dt: 0, worldDt: 0, alpha: 1, steps: 0, paused: true };
      hk.ctx.loop.setPaused(true);
      const A = hk.chars.actors, B = [];
      for (const [i, a] of A.entries()) { const d = await hk.ctx.chars.createActor(a.hero, { placeholder: true, slotRole: i % 5 === 0 ? 'GK' : 'FIELD' }); st.scene.add(d.root); B.push(d); }
      for (const set of [A, B]) set.forEach((a, i) => { if (a.pose) a.pose('idle', 0.4); a.root.position.set((i - 4.5) * 1.1, 0, 0); a.root.rotation.y = 0.3 * i; a.root.updateMatrixWorld(true); });
      const cam = st.camera; cam.position.set(0, 2.2, 9); cam.lookAt(0, 0.9, 0); cam.updateMatrixWorld(true);
      const see = (m) => { for (const a of A) a.root.visible = m === 0; for (const b of B) b.root.visible = m === 1; };
      const t = [[], [], []], calls = [0, 0, 0], tri = [0, 0, 0];
      for (let i = 0; i < 24 * 3; i++) {
        const m = i % 3; see(m);
        st.renderer.info.render.calls = 0; st.renderer.info.render.triangles = 0;
        const t0 = performance.now(); st.render(f); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        if (i >= 9) t[m].push(performance.now() - t0);
        calls[m] = st.renderer.info.render.calls; tri[m] = st.renderer.info.render.triangles;
      }
      const mid = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1], ms = t.map(mid);
      for (const b of B) { st.scene.remove(b.root); b.dispose(); }
      return { ms, calls, tri, generic: A.filter((a) => a.generic).length, dolls: B.filter((b) => !b.generic && b.placeholder).length, tris: [A, B].map((s) => s.reduce((n, a) => n + a.tris, 0)) };
    });
    const [g, d, none] = r.ms;
    ok('열 명이 카메라 앞에 선 한 장의 시간: 인형으로 그린 장면의 1.25배 안', r.generic === 10 && r.dolls === 10 && g <= d * 1.25,
      `몸 ${g.toFixed(1)} ms · 인형 ${d.toFixed(1)} ms · 아무도 없으면 ${none.toFixed(1)} ms / 열 명의 삼각형 ${r.tris.join(' · ')} / 호출 ${r.calls.join(' · ')} (소프트웨어 렌더링)`);
    quiet('시간');
  },

  async hero() {
    asked = [];
    await open('auto=match&human=none&seed=1&quality=low');
    await page.waitForFunction(() => window.__hk.match && window.__hk.match.tick > 60, null, { timeout: 90000 });
    const got = asked.filter((u) => /generic|gfx\/portrait\.js|career/.test(u));
    ok('영웅만 나오는 경기: 일반 선수의 파일을 받지 않는다', !got.length, `요청 ${asked.length}건 ${got.join(' ')}`);
    ok('영웅만 나오는 경기: 배우 열이 영웅의 것', await page.evaluate(() => window.__hk.chars.actors.length === 10 && window.__hk.chars.actors.every((a) => a && !a.generic)));
    quiet('영웅 경기');
  },

  async missing() {
    await page.route('**/chars/generic.glb', (r) => r.fulfill({ status: 404, body: '' }));
    await boot('scene=uilab&quality=low&seed=1');
    await play();
    await page.evaluate(() => window.__hk.ffwd(3));
    await page.waitForTimeout(500);
    await shot('missing');
    const a = await page.evaluate(() => window.__hk.chars.actors.map((x) => [x.generic, x.placeholder, x.reason].join()));
    ok('몸 파일이 없으면 인형 열로 돈다', a.length === 10 && a.every((x) => x === 'false,true,missing'), a[0]);
    ok('HUD 의 빈 초상 0', await hudFaces() === 10 && await blankCount('.hud-mini > img, .hud-card-face img') === 0);
    const rest = bad.filter((b) => !/generic\.glb|status of 404/.test(b));
    ok('예외 0 (못 찾은 파일은 그 하나)', !rest.length, [...new Set(rest)].slice(0, 4).join(' | '));
    bad = [];
    await page.unroute('**/chars/generic.glb');
  },

  async late() {
    // 기다리는 한도를 6초에서 0초로 줄인 chars.js 를 준다: 느린 기기에서 시간이 다 된 것과 같다
    await page.route('**/src/gfx/chars.js', async (r) => { const a = await r.fetch(); const t = await a.text(); if (!/FACE_WAIT_MS = \d+/.test(t)) throw new Error('FACE_WAIT_MS 가 없다'); await r.fulfill({ response: a, body: t.replace(/FACE_WAIT_MS = \d+/, 'FACE_WAIT_MS = 0') }); });
    // 경기 전의 사진은 1.5초에 한 장으로 늦춘다: 경기를 읽어 들이는 시간이 길어도(바쁜 기계) 사진이 먼저 끝나지 않는다
    await page.route('**/src/gfx/portrait.js', async (r) => { const a = await r.fetch(), t = await a.text(), re = /(j\.box\.set\(j\.k, j\.go\(\)\);\s*)await pause\(\);/; if (!re.test(t)) throw new Error('warm 의 쉼이 없다'); await r.fulfill({ response: a, body: t.replace(re, '$1await new Promise((r) => setTimeout(r, 1500));') }); });
    await boot('scene=uilab&quality=low&seed=1');
    // 필살기를 가진 선수를 다섯으로: 컷인 다섯 장 가운데 몇 장은 경기가 시작한 뒤로 밀린다
    await page.evaluate(() => { const c = window.__it.config; for (const m of [c.home.lineup[1], c.away.lineup[1], c.away.lineup[3]]) Object.assign(m.specials, { shot: 'c_shot_blast@ice' }); c.home.lineup[0].specials.save = 'c_save_wall@fire'; });
    await play();
    const info = () => page.evaluate(async () => (await window.__hk.ctx.portraits.open()).info());
    // 줄은 찍던 사진이 끝나고 쉼까지 지나야 선다 (위에서 1.5초로 늦췄다): 설 때까지 기다린다
    let a = await info();
    for (let i = 0; i < 60 && !a.todo && a.cuts < 5; i++) { await page.waitForTimeout(250); a = await info(); }
    ok('경기가 초상보다 먼저 시작했고 못 찍은 컷인이 줄을 섰다', a.cuts < 5 && a.todo > 0, JSON.stringify(a));
    const special = async (name) => {
      await page.evaluate(() => window.__hk.stepUntil((m) => m.phase === 'play' && !m.cine, 3000));
      await page.evaluate(() => window.__hk.scenario({ type: 'special', id: 'c_shot_blast@fire' }));
      const n = await page.evaluate(() => window.__hk.stepUntil((m) => m.cine && m.cine.kind === 'cutin' && m.cine.t >= m.cine.len / 2, 600));
      await page.waitForTimeout(400); await shot(name);
      return n > 0 && await page.evaluate(() => { const c = document.querySelector('canvas.ci-f-art'); return !!c && !c.classList.contains('ci-f-gen') && c.width === 512; });
    };
    ok('내 선수의 컷인은 실루엣이 아니다', await special('late_first'));
    // 공이 멈출 때마다 한 장: 경기를 멈춤에서 멈춤으로 넘기며 센다
    const grown = [a.cuts];
    for (let i = 0; i < 6 && grown[grown.length - 1] < 5; i++) {
      await page.evaluate(() => window.__hk.stepUntil((m) => m.phase === 'play', 3000));
      await page.waitForTimeout(700);
      await page.evaluate(() => window.__hk.stepUntil((m) => m.phase !== 'play', 9000));
      await page.waitForTimeout(2500);
      grown.push((await info()).cuts);
    }
    const b = await info();
    ok('공이 멈춘 사이마다 컷인을 이어 찍었다', b.cuts === 5 && b.todo === 0 && !b.open, grown.join(' → ') + ' ' + JSON.stringify(b));
    // HUD 의 얼굴 열: 글자로 시작했어도 초상이 찍히는 대로 바뀐다. 지금의 그림을 찍어 둔 초상과 견준다 (채널 평균 차이, 글자면 30 을 넘는다)
    const far = await page.evaluate(async () => {
      const hk = window.__hk, m = hk.match, P = await hk.ctx.portraits.open(), W = 40, H = 34;
      const px = (src, sx, sy, sw, sh) => { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.drawImage(src, sx, sy, sw, sh, 0, 0, W, H); return g.getImageData(0, 0, W, H).data; };
      return hk.ctx.ui.hud.minis.flat().map(({ id, box }) => {
        const p = m.players[id], who = hk.ctx.data.whoOf(m, p), big = document.createElement('canvas'), im = box.querySelector('img');
        big.width = big.height = 192;
        if (!P.paintNow(big, who, hk.ctx.ui.hud._teamLook(m, p.team))) return 999;
        const w = 192 * 0.86, h = w * 32 / 37, x = px(big, (192 - w) / 2, 192 * 0.07, w, h), y = px(im, 0, 0, im.naturalWidth, im.naturalHeight);
        let d = 0; for (let i = 0; i < x.length; i++) d += Math.abs(x[i] - y[i]);
        return Math.round(d / x.length);
      });
    });
    await shot('late_faces');
    ok('HUD 의 글자는 늦게 찍힌 얼굴로 바뀌었다', far.length === 10 && far.every((d) => d < 12), far.join(' '));
    quiet('늦은 초상');
    await page.unroute('**/src/gfx/chars.js');
    await page.unroute('**/src/gfx/portrait.js');
  },

  async career() {
    const [width, height] = opt('--view', '1000x609').split('x').map(Number);
    const box = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const p = await box.newPage();
    p.on('console', (m) => { if (m.type() === 'error') bad.push('콘솔 ' + m.text().slice(0, 200)); });
    p.on('pageerror', (e) => bad.push('예외 ' + e.message.slice(0, 200)));
    p.on('response', (r) => { if (r.status() >= 400) bad.push(`${r.status()} ${r.url().slice(base.length)}`); });
    try {
      await p.goto(`${base}/?screen=career&seed=7&quality=low`, { waitUntil: 'load' });
      await p.waitForFunction(() => window.__hk && document.documentElement.dataset.hk === 'ready', null, { timeout: 90000 });
      const name = () => p.evaluate(() => { const c = window.__hk.ctx.ui.cur; return c ? c.name : ''; });
      const until = async (want, rest = 500) => {
        for (let i = 0; i < 9; i++) {      // 소식 한 장(career_up)은 기다리는 화면 위에 뜬다: 닫고 다시 기다린다
          await p.waitForFunction((n) => { const c = window.__hk.ctx.ui.cur; return c && (c.name === n || c.name === 'career_up'); }, want, { timeout: 40000 }).catch(async () => { throw new Error(`${want} 화면이 오지 않는다 (지금 ${await name()})`); });
          await p.waitForTimeout(rest);
          if ((await name()) !== 'career_up') return;
          await key('Enter');
        }
      };
      const key = async (k, rest = 450) => { await p.keyboard.press(k); await p.waitForTimeout(rest); };
      const has = (k) => p.evaluate((x) => window.__hk.ctx.ui.cur.items.some((it) => it.key === x), k);
      const focus = (k) => p.evaluate((x) => { const u = window.__hk.ctx.ui, i = u.cur.items.findIndex((it) => it.key === x); if (i >= 0) u._focus(i, true); return i; }, k);
      const press = async (k, rest) => { if ((await focus(k)) < 0) throw new Error(k + ' 단추가 없다'); await key('Enter', rest); };
      /**
       * 화면에 선 사람은 모두 경기의 그 몸이고(사진으로 바뀔 때까지 기다린다), 그린 그림이 남아 있지 않은가.
       * 시험판 6 부터 사람은 외형을 고르는 화면에만 서고 나머지는 내 유니폼이 선다: 그 옷의 천이 그려졌고 내 이름과 등번호가 적혀 있는지 본다.
       * how: 'body' 사람 · 'shirt' 내 유니폼 · 'blank' 아직 이름 없는 유니폼 (서명 화면의 옷은 서명한 뒤에 드러나지만 미리 놓여 있다)
       */
      let mine = null;
      const seen = async (label, how) => {
        const t0 = Date.now();
        const count = () => p.evaluate(() => {
          const L = [...document.querySelectorAll('.cr-body')];
          // 진짜 몸이 그려진 캔버스: 방이 적어 둔 몸의 열쇠가 있고(lookroom.js), 가운데 줄에 살 · 옷 · 바지 · 양말의 색이 여럿 있다
          const drawn = (c) => { if (!c || !c.dataset.shown || c.width < 100) return false; const d = c.getContext('2d').getImageData(c.width >> 2, 0, c.width >> 1, c.height).data, n = new Set(); for (let i = 0; i < d.length; i += 404) if (d[i + 3] > 200) n.add((d[i] >> 4) * 256 + (d[i + 1] >> 4) * 16 + (d[i + 2] >> 4)); return n.size > 20; };
          const cloth = (c) => { if (!c || !c.width) return false; const d = c.getContext('2d').getImageData(c.width >> 1, c.height >> 1, 1, 1).data; return d[3] > 200; };
          return { all: L.length, real: L.filter((e) => drawn(e.querySelector('canvas.cr-room3d'))).length,
            shirts: [...document.querySelectorAll('.cr-shirt')].map((e) => [e.querySelector('.cr-shirt-name').textContent, e.querySelector('.cr-shirt-no').textContent, cloth(e.querySelector('canvas'))]) };
        });
        const fine = (x) => x.all === x.real && (how === 'body' ? x.all > 0 : x.all === 0) && (how === 'body' || (x.shirts.length > 0 && x.shirts.every((q) => q[2])));
        let n = await count();
        while (!fine(n) && Date.now() - t0 < 30000) { await p.waitForTimeout(100); n = await count(); }
        await p.waitForTimeout(100);
        await p.screenshot({ path: path.join(OUT, 'career_' + label + '.png') });
        if (how === 'shirt' && !mine) mine = await p.evaluate(() => [document.querySelector('.ui-screen .cr-card-names > b').textContent.trim(), '10']);
        const own = how !== 'shirt' || n.shirts.every((q) => q[0] === mine[0] && q[1] === mine[1]);
        const what = how === 'body' ? `사람 ${n.all}명이 모두 경기의 그 몸` : how === 'shirt' ? '내 이름과 등번호가 적힌 유니폼' : '이름 없는 유니폼';
        ok(`커리어 ${label}: ${what}, 그린 사람 0`, fine(n) && own, `몸 ${n.real}/${n.all} 유니폼 ${n.shirts.map((q) => q.join(' ')).join(' | ')}`);
      };
      await until('career_slots'); await key('Enter'); await until('career_create'); await seen('start', 'blank');
      await press('free', 900);
      for (let i = 1; i < 5; i++) {
        if (i === 2) await p.evaluate(() => { const f = [...document.querySelectorAll('.cr-field input')]; f.forEach((e, k) => { if (!e.value) { e.value = k ? 'HANGAON' : '한가온'; e.dispatchEvent(new Event('input', { bubbles: true })); } }); });
        await key('KeyE', 700);
      }
      await seen('look', 'body');
      await focus('skin'); await key('ArrowRight'); await focus('hair'); for (let i = 0; i < 8; i++) await key('ArrowRight', 60);
      await p.waitForTimeout(2500); await seen('look_long', 'body');
      for (let i = 0; i < 4 && !(await has('done')); i++) await key('KeyE', 800);      // 외형 방에 이름표가 둘이면 한 번 더 넘긴다
      await seen('card', 'shirt');
      await press('done', 900); await key('Enter', 100);
      await until('career_sign', 1200); await seen('sign', 'shirt');
      await p.keyboard.down('Enter'); await p.waitForTimeout(1000); await p.keyboard.up('Enter');      // 서명은 꾹 눌러 직접 한다 (2026-12-23)
      await until('career_news', 700); await seen('news', 'shirt');
      await key('Enter', 0);                                            // 기사는 누를 때까지 남는다
      await until('career_prematch', 700); await seen('prematch', 'shirt');
      await key('Escape'); await until('career_hub', 700); await seen('hub', 'shirt');
      await key('KeyE'); await until('career_player', 700); await seen('player', 'shirt');
      // 단추 − + 는 고른 줄에만 나온다: 열세 줄을 하나씩 골라 가며 이름 · 막대 · 값 · 단추(잠긴 줄은 꼬리표)가 서로 닿지 않는지 잰다
      const rows = await p.evaluate(async () => {
        const u = window.__hk.ctx.ui, out = [];
        for (const e of document.querySelectorAll('.ui-screen .cr-at[data-label]')) {
          const i = u.cur.items.findIndex((it) => it.el === e); if (i >= 0) u._focus(i, true);
          await new Promise((r) => setTimeout(r, 250));
          const ink = (c) => { const n = e.querySelector(c); if (!n || !n.textContent || !n.offsetWidth) return null; const g = document.createRange(); g.selectNodeContents(n); return g.getBoundingClientRect(); };
          const box = (c) => { const n = e.querySelector(c); return n && n.offsetWidth ? n.getBoundingClientRect() : null; };
          const sign = (c) => { const r = box(c); return r && new DOMRect(r.x + r.width / 2 - 8, r.y + r.height / 2 - 8, 16, 16); };      // 둘레의 빈 자리는 손가락 몫이다
          const hit = (a, b) => !!a && !!b && a.width > 0 && b.width > 0 && a.right > b.left + 0.5 && b.right > a.left + 0.5 && a.bottom > b.top + 2 && b.bottom > a.top + 2;
          const all = [ink('.cr-at-l'), box('.cr-at-m'), ink('.cr-at-v'), sign('.cr-stat-minus'), sign('.cr-stat-plus'), ink('.cr-tag')].filter(Boolean);
          const name = e.dataset.label, locked = e.classList.contains('cr-stat-locked');
          if (i < 0) out.push([name + ' (고를 수 없다)', true]);
          else if (!sign('.cr-stat-plus') && !(locked && ink('.cr-tag'))) out.push([name + ' (단추도 꼬리표도 없다)', true]);
          else out.push([name, all.some((a, k) => all.some((b, m) => m > k && hit(a, b)))]);
        }
        return out;
      });
      ok('커리어 player: 능력치의 이름 · 숫자 · 단추가 겹치지 않는다', rows.length === 13 && rows.every((r) => !r[1]), `${rows.length}줄 ${rows.filter((r) => r[1]).map((r) => r[0]).join(', ')}`);
      await press('look', 200); await until('career_look', 700); await seen('player_look', 'body');      // 선수 화면의 외형 바꾸기
      ok('커리어: 사진을 찍은 뒤 사진관은 닫혔다', await p.evaluate(async () => { const P = await window.__hk.ctx.portraits.open(); await new Promise((r) => setTimeout(r, 300)); window.__cinfo = P.info(); return !window.__cinfo.open; }), JSON.stringify(await p.evaluate(() => window.__cinfo)));
      quiet('커리어 화면');
    } finally { await p.screenshot({ path: path.join(OUT, 'career_last.png') }).catch(() => {}); await box.close(); }
  },
};

for (const [name, needsG] of [['vs'], ['match'], ['sheet', true], ['people', true], ['reuse'], ['memory', true], ['perf', true], ['hero'], ['missing', true], ['late', true], ['career', true]]) {
  if (!on(name, needsG)) continue;
  try { await SETS[name](); } catch (e) {
    ok(name + ': 끝까지 돌았다', false, String(e && e.message).slice(0, 300));
    await shot('fail_' + name).catch(() => {});
  }
}
ok('남은 콘솔 오류 · 예외 · 못 찾은 파일 0', !bad.length, [...new Set(bad)].slice(0, 6).join(' | '));
await browser.close();
await srv.close();
console.log(`PASS ${pass} FAIL ${fail}  그림: ${OUT}`);
process.exit(fail ? 1 : 0);
