// tools/career/gear_shots.mjs — 꾸밈(docs/SHOP_SPEC.md 3장)을 눈으로 보는 모아 찍기와, 세어서 보는 것들. 담당 tools (묶음 G).
//   node tools/career/gear_shots.mjs [--only heads,tattoo,shoes,socks,arms,kits,color,tris] [--out .work/gear] [--root <폴더>]
//   heads   머리 26 × 모자 10 (앞 · 옆 · 뒤)     tattoo 문신 7 × 살빛 3     shoes 신발 10     socks 양말 4     arms 팔 7     kits 유니폼 6 × 구단 넷
//   room    상점의 방 (--set arm,match,abil): 보는 자리 · 경기에서 보기 · 기술의 미리 보기. 부를 때만
//   look    한 벌을 네 쪽에서 크게 (--wear '{"hd":"hd_pot"}' --look '{"hair":3}' --y 1.5 --h 0.6). 부를 때만
//   thumbs  상점 목록의 물건 그림 한 장(assets/ui/menu/goods.webp 의 바탕, 투명 PNG). 칸의 차례는 src/ui/screens/career_shop.js 의 GOODS_AT. 부를 때만
//   tris    모든 짝의 삼각형: 내 선수 8,000 · 나머지 7,000 이하 (그리는 구간으로 센다)
//   color   구단 32 × 유니폼 6 × 두 벌: 앞면의 평균색이 민무늬에서 .065 (kitDistance 의 자) 넘게 움직이지 않는가
// PASS 는 "깨지지 않았다"는 뜻일 뿐이니 찍은 그림은 사람이 연다. 그림은 JPEG 모음 한 장씩이다.

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf(n); return i < 0 ? d : args[i + 1]; };
const ROOT = path.resolve(opt('--root', HERE)), OUT = path.resolve(ROOT, opt('--out', '.work/gear'));
const only = opt('--only', '').split(',').filter(Boolean), on = (n) => !only.length || only.includes(n);
const { startServer } = await import(pathToFileURL(path.join(ROOT, 'tools/serve.mjs')).href);
const { chromium } = createRequire(import.meta.url)('playwright');
fs.mkdirSync(OUT, { recursive: true });
const srv = await startServer({ port: 0, root: ROOT, quiet: true }), base = srv.url.replace(/\/$/, '');
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let pass = 0, fail = 0;
const ok = (name, good, detail = '') => { if (good) pass += 1; else fail += 1; console.log(`${good ? 'PASS' : 'FAIL'}  ${name}${detail === '' ? '' : '  ' + detail}`); };
const bad = [];
const save = (name, url) => { fs.writeFileSync(path.join(OUT, name + '.jpg'), Buffer.from(url.split(',')[1], 'base64')); console.log('그림 ' + path.join(OUT, name + '.jpg')); };
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  page.on('console', (m) => { if (m.type() === 'error') bad.push(m.text().slice(0, 240)); });
  page.on('pageerror', (e) => bad.push(String(e.stack || e).slice(0, 400)));
  await page.goto(base + '/?scene=uilab&quality=high&seed=1', { waitUntil: 'load' });
  await page.waitForFunction(() => window.__hk && (window.__hk.ready === true || document.documentElement.dataset.hk === 'ready'), null, { timeout: 90000 });
  await page.evaluate(async () => {
    const THREE = await import('/src/gfx/three.js'), G = await import('/src/gfx/chars/generic.js'), S = await import('/src/career/state.js'), D = await import('/src/data/career/gear.js'), L = await import('/src/data/career/leagues.js');
    const { Actor } = await import('/src/gfx/chars/actor.js');
    const hk = window.__hk, chars = hk.ctx.chars || hk.chars;
    await chars.ensureLib();
    const canvas = document.createElement('canvas'), r = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    r.toneMapping = hk.stage.renderer.toneMapping; r.toneMappingExposure = hk.stage.renderer.toneMappingExposure; r.setScissorTest(true);
    const scene = new THREE.Scene(); scene.background = new THREE.Color('#5f8f58');
    const key = new THREE.DirectionalLight(0xfff0dc, 2.7), back = new THREE.DirectionalLight(0xbcd2ff, 2.0), sky = new THREE.HemisphereLight(0xdfe8ff, 0x6d5c50, 1.25);
    key.position.set(-1.9, 2.7, 3); back.position.set(2.4, 2.2, -2.2); scene.add(key, back, sky);
    const cam = new THREE.PerspectiveCamera(20, 1, 0.1, 60);
    let made = 0;
    const T = window.__T = {
      THREE, D, L,
      def(over = {}, look = {}) { const d = S.presetDraft('striker'); return { kind: 'custom', id: 'me' + made++, ext: true, name: '한가온', nameEn: 'HANGAON', no: 9, role: 'FW', club: L.clubsOf('kr_l6')[2].id, height: 1.8, build: 1, ...over, look: { ...d.look, skin: 2, hair: 1, hairCol: 0, face: 0, beard: 0, boots: 0, acc: 0, ...look } }; },
      async actor(def, colors = { primary: '#C8322B', secondary: '#F4F1E8', accent: '#F4F1E8', pattern: 0 }, role = 'FIELD') {
        const b = await G.genericModel(def, { assets: hk.ctx.assets, colors, slotRole: role, warn: (m) => console.error(m) });
        if (!b || !b.generic) throw new Error('몸을 만들지 못했다 ' + JSON.stringify(b && b.reason));
        const a = new Actor(b, chars.src, { id: -1, hero: def, quality: hk.ctx.quality, warn: (m) => console.error(m) });
        a.setTeamColor({ primary: colors.primary }); a.rate = b;
        a.pose = (clip, at) => { a.play(clip, { loop: true }); a.update(at * chars.src.dur(clip)); };
        return a;
      },
      sheet(cols, rows, w, h) { r.setPixelRatio(1); r.setSize(cols * w, rows * h, false); T.g = { cols, rows, w, h }; r.setScissor(0, 0, cols * w, rows * h); r.setViewport(0, 0, cols * w, rows * h); r.clear(); },
      // view: { y 가운데의 높이, h 담는 높이, yaw 몸의 각, pitch, x }
      cell(i, a, v) {
        const { cols, rows, w, h } = T.g, c = i % cols, q = Math.floor(i / cols), d = v.h / 2 / Math.tan(10 * Math.PI / 180), p = (v.pitch || 4) * Math.PI / 180;
        scene.add(a.root); a.root.rotation.y = (v.yaw || 0) * Math.PI / 180; a.root.updateMatrixWorld(true);
        cam.aspect = w / h; cam.position.set(v.x || 0, v.y + Math.sin(p) * d, Math.cos(p) * d); cam.lookAt(v.x || 0, v.y, 0); cam.updateProjectionMatrix();
        r.setViewport(c * w, (rows - 1 - q) * h, w, h); r.setScissor(c * w, (rows - 1 - q) * h, w, h); r.render(scene, cam); scene.remove(a.root);
      },
      url: (q = 0.86) => canvas.toDataURL('image/jpeg', q), r, scene, cam,
      gone: (a) => { a.root.removeFromParent(); a.dispose(); },
    };
  });

  if (on('heads')) for (const [name, yaw] of [['front', 28], ['side', 95], ['back', 160]]) {
    if (opt('--view', name) !== name) continue;
    save('heads_' + name, await page.evaluate(async (yaw) => {
      const T = window.__T, hats = T.D.gearIn('hd').map((x) => x.id); T.sheet(20, 13, 128, 128);
      for (let h = 0; h < 26; h++) for (let k = 0; k < 10; k++) { const a = await T.actor(T.def({ gear: { hd: hats[k] } }, { hair: h, hairCol: h % 4, skin: 1 + h % 5, face: (h * 3 + k) % 26 })); a.pose('idle', 0); T.cell(h * 10 + k, a, { y: 1.69, h: 0.52, yaw, pitch: 6 }); T.gone(a); }
      return T.url();
    }, yaw));
  }
  if (on('tattoo')) save('tattoos', await page.evaluate(async () => {
    const T = window.__T, list = T.D.gearIn('tt'); T.sheet(list.length, 4, 230, 260);
    let i = 0;
    for (const skin of [1, 3, 5]) for (const t of list) { const at = t.at[0], a = await T.actor(T.def({ gear: { [at]: t.id } }, { skin })); a.pose('idle', 0); T.cell(i++, a, at === 'tG' ? { y: 0.62, h: 0.62, yaw: 35, pitch: 4 } : at === 'tN' ? { y: 1.52, h: 0.42, yaw: 40 } : { y: 1.2, h: 0.62, yaw: at === 'tL' ? -70 : 70, x: 0 }); T.gone(a); }
    for (const t of list) { const at = t.at[0], a = await T.actor(T.def({ gear: { [at]: t.id } }, { skin: 1 })); a.pose('idle', 0); T.cell(i++, a, { y: 0.92, h: 2.2, yaw: at === 'tL' ? -45 : 45 }); T.gone(a); }
    return T.url();
  }));
  if (on('shoes')) save('shoes', await page.evaluate(async () => {
    const T = window.__T, list = T.D.gearIn('bt'); T.sheet(5, 6, 260, 170);
    for (let k = 0; k < 10; k++) { const a = await T.actor(T.def({ gear: { bt: list[k].id } })); a.pose('idle', 0); const c = k % 5, q = Math.floor(k / 5) * 3; T.cell(q * 5 + c, a, { y: 0.1, h: 0.36, yaw: 90, pitch: 8 }); T.cell((q + 1) * 5 + c, a, { y: 0.12, h: 0.46, yaw: 20, pitch: 24 }); T.cell((q + 2) * 5 + c, a, { y: 0.35, h: 0.9, yaw: -50, pitch: 8 }); T.gone(a); }
    return T.url();
  }));
  if (on('socks') || on('arms')) save('limbs', await page.evaluate(async () => {
    const T = window.__T, S = T.D.gearIn('sk'), A = T.D.gearIn('ar'); T.sheet(7, 4, 220, 240);
    for (let k = 0; k < S.length; k++) for (const c of [0, 1]) { const a = await T.actor(T.def({ gear: { sk: S[k].id } }), c ? { primary: '#1F3F8F', secondary: '#FFD23F', accent: '#FFD23F' } : undefined); a.pose('idle', 0); T.cell(c * 7 + k, a, { y: 0.35, h: 0.86, yaw: c ? -30 : 30, pitch: 6 }); T.gone(a); }
    for (let k = 0; k < A.length; k++) { const a = await T.actor(T.def({ gear: { ar: A[k].id } })); a.pose('idle', 0); T.cell(14 + k, a, { y: 1.1, h: 0.75, yaw: 0, pitch: 4 }); T.cell(21 + k, a, { y: 1.1, h: 0.75, yaw: -75, pitch: 4 }); T.gone(a); }
    return T.url();
  }));
  if (on('kits')) save('kits', await page.evaluate(async () => {
    const T = window.__T, K = T.D.gearIn('kt'), clubs = [{ primary: '#C8322B', secondary: '#F4F1E8', accent: '#F4F1E8', pattern: 1 }, { primary: '#F2F2F2', secondary: '#1F3F8F', accent: '#1F3F8F', pattern: 0 }, { primary: '#1D5E3A', secondary: '#FFD23F', accent: '#FFD23F', pattern: 2 }]; T.sheet(7, 6, 190, 220);
    for (let c = 0; c < 3; c++) for (let k = 0; k < 7; k++) { const a = await T.actor(T.def({ gear: k ? { kt: K[k - 1].id } : undefined }), clubs[c]); a.pose('idle', 0); T.cell(c * 14 + k, a, { y: 1.22, h: 0.86, yaw: 12 }); T.cell(c * 14 + 7 + k, a, { y: 1.22, h: 0.86, yaw: 175 }); T.gone(a); }
    return T.url();
  }));
  if (only.includes('room')) {
    // 상점의 방: 팔(오른 · 왼) · 머리 · 온몸, 경기에서 보기 넷, 기술 여덟. 한 칸 = 한 순간. --set 'arm,match,abil' 로 고른다
    const sets = opt('--set', 'arm,match,abil').split(','), cw = 480, ch = 340;
    await page.setViewportSize({ width: 1000, height: 609 });
    for (const set of sets) {
      const R = await page.evaluate(async ({ set, cw, ch, wear, look }) => {
        const hk = window.__hk, room = await hk.ctx.portraits.lookRoom(), T = window.__T, sleep = (ms) => new Promise((k) => setTimeout(k, ms));
        const box = document.createElement('div'); box.style.cssText = `position:fixed;left:0;top:0;width:${cw}px;height:${ch}px;z-index:99;background:#7a8794`; room.el.style.cssText = 'width:100%;height:100%;display:block'; document.body.append(box); box.append(room.el);
        const gear = { hd: 'hd_nice', kt: 'kt_burst', ar: 'ar_scale', sk: 'sk_fire', bt: 'bt_nice', tR: 'tt_dragon', tL: 'tt_carp', ...wear }, def = T.def({ gear }, look), pics = [], times = [];
        const shown = async (id) => { for (let i = 0; i < 400; i++) { if (id ? room.el.dataset.play === id : room.el.dataset.shown) return; await sleep(25); } };
        const snap = async (t) => { const c = document.createElement('canvas'); c.width = cw; c.height = ch; const g = c.getContext('2d'); g.fillStyle = '#7a8794'; g.fillRect(0, 0, cw, ch); g.drawImage(room.el, 0, 0, cw, ch); g.fillStyle = '#fff'; g.font = '16px sans-serif'; g.fillText(t, 8, 20); pics.push(c); };
        room.show(def, { view: 'body', calm: true }); await shown(); await sleep(500);
        if (set === 'arm') {
          for (const v of [{ view: 'body' }, { view: 'head' }, { view: 'arm' }, { view: 'arm', side: 'L' }, { view: 'feet' }]) { room.show(def, { ...v, calm: true }); await sleep(250); await snap(v.view + (v.side || '')); }
          for (const hd of ['hd_lab', 'hd_gat', 'hd_pot']) if (T.D.gearIn('hd').some((x) => x.id === hd)) { const was = room.el.dataset.shown, t0 = performance.now(); room.show(T.def({ gear: { ...gear, hd } }, look), { view: 'head', calm: true }); while (room.el.dataset.shown === was) await sleep(4); times.push(Math.round(performance.now() - t0)); await sleep(200); await snap(hd); room.show(T.def({ gear: { ...gear, hd } }, look), { view: 'body', calm: true }); await sleep(200); await snap(hd + ' body'); }
        } else if (set === 'match') {
          for (const [slot, id, at] of [['kt', 'kt', [600, 2600, 4200]], ['hd', 'hd', [900, 1500, 1900, 2600, 3300, 3900]], ['bt', 'bt', [1200, 1500, 1750]], ['tR', 'me', [1000]]]) { room.match({ slot, id: 'x' }); await shown(id); const t0 = performance.now(); for (const t of at) { await sleep(Math.max(0, t - (performance.now() - t0))); await snap(slot + ' ' + t); } }
          room.match(null); await sleep(400); await snap('back');
        } else for (const id of ['ab_phantom', 'ab_step', 'ab_roulette', 'ab_burst', 'ab_cut', 'ab_clean', 'ab_through', 'ab_head', 'ab_banana']) { let hit = 0; room.play({ shelf: 'abil', id, onKick: () => { hit = performance.now(); } }); await shown(id === 'ab_banana' ? 'sh_basic' : id); while (!hit) await sleep(4); for (const t of id === 'ab_banana' ? [900] : [60, 160, 260, 420]) { while (performance.now() - hit < t) await sleep(4); await snap(id + ' ' + t); } }
        room.play(null); room.close(); box.remove();
        const n = 5, sheet = document.createElement('canvas'); sheet.width = n * cw * 0.7; sheet.height = Math.ceil(pics.length / n) * ch * 0.7; const g = sheet.getContext('2d'); pics.forEach((c, i) => g.drawImage(c, (i % n) * cw * 0.7, Math.floor(i / n) * ch * 0.7, cw * 0.7, ch * 0.7));
        return { url: sheet.toDataURL('image/jpeg', 0.85), times };
      }, { set, cw, ch, wear: JSON.parse(opt('--wear', '{}')), look: JSON.parse(opt('--look', '{}')) });
      save('room_' + set, R.url); if (R.times.length) console.log('옷만 바꿀 때 보이기까지 ms ' + R.times.join(' '));
    }
  }
  if (only.includes('look')) save('look', await page.evaluate(async ({ wear, look, y, h, colors }) => {
    const T = window.__T; T.sheet(4, 1, 420, 420);
    const a = await T.actor(T.def({ gear: wear }, look), colors || undefined); a.pose('idle', 0); [0, 60, 180, -60].forEach((yaw, i) => T.cell(i, a, { y, h, yaw, pitch: 8 })); T.gone(a);
    return T.url(0.9);
  }, { wear: JSON.parse(opt('--wear', '{}')), look: JSON.parse(opt('--look', '{}')), y: +opt('--y', 1.5), h: +opt('--h', 0.6), colors: JSON.parse(opt('--colors', 'null')) }));
  if (only.includes('thumbs')) {
    // 한 칸 256 으로 그려 128 로 줄인다. 모자는 모자의 삼각형만 남기고, 팔 · 양말 · 신발은 그 자리를 가까이에서. 유니폼은 구단의 색이라 화면이 그리고, 문신은 판박이 그림이 있다
    const png = await page.evaluate(async () => {
      const T = window.__T, THREE = T.THREE, C = 8, N = 256, ids = ['hd', 'ar', 'sk', 'bt'].flatMap((s) => T.D.gearIn(s).map((x) => [s, x.id]));
      const cv = document.createElement('canvas'), r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, premultipliedAlpha: false, preserveDrawingBuffer: true });
      r.toneMapping = T.r.toneMapping; r.toneMappingExposure = T.r.toneMappingExposure * 1.12; r.setPixelRatio(1); r.setSize(N, N, false); r.setClearColor(0, 0); T.scene.background = null;
      const out = document.createElement('canvas'); out.width = C * 128; out.height = Math.ceil(ids.length / C) * 128; const g = out.getContext('2d'); g.imageSmoothingQuality = 'high';
      const kit = { primary: '#F1F1F1', secondary: '#C9CEDA', accent: '#C9CEDA', pattern: 0 };
      let i = 0;
      for (const [slot, id] of ids) {
        const a = await T.actor(T.def({ gear: { [slot]: id } }, { hair: 8, skin: 1 }), kit); a.pose('idle', 0);
        const m = a.skinned, geo = m.geometry, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight, ix = geo.index, keep = [];
        const part = { hd: /^Gear_Cap$/, ar: /^LeftForeArm$/, sk: /^(LeftLeg|LeftFoot|LeftToe.*)$/, bt: /^(LeftFoot|LeftToe.*)$/ }[slot], bones = m.skeleton.bones.map((b) => part.test(b.name));
        const share = (q) => { let n = 0; for (let k = 0; k < 4; k++) if (bones[si.getComponent(q, k)]) n += sw.getComponent(q, k); return n; };
        for (let k = 0; k < ix.count; k += 3) { const q = [ix.getX(k), ix.getX(k + 1), ix.getX(k + 2)]; if (q.every((j) => share(j) > (slot === 'hd' ? 0.5 : slot === 'sk' ? 0.35 : 0.2))) keep.push(...q); }
        geo.setIndex(keep); geo.setDrawRange(0, keep.length);
        const yaw = { hd: id === 'hd_back' ? 142 : 38, ar: -88, sk: 28, bt: -74 }[slot], pitch = { hd: 14, ar: 4, sk: 8, bt: 20 }[slot] * Math.PI / 180, cam = T.cam;
        T.scene.add(a.root); a.root.rotation.y = yaw * Math.PI / 180; a.root.updateMatrixWorld(true); m.skeleton.update();
        // 남은 것을 보는 쪽에서 재어 칸을 채운다
        const w = new THREE.Vector3(), up = new THREE.Vector3(0, Math.cos(pitch), -Math.sin(pitch)), n = new THREE.Vector3(0, Math.sin(pitch), Math.cos(pitch)), lo = [9, 9, 9], hi = [-9, -9, -9];
        for (const j of new Set(keep)) { m.getVertexPosition(j, w); w.applyMatrix4(m.matrixWorld); const u = [w.x, w.dot(up), w.dot(n)]; for (const k of [0, 1, 2]) { lo[k] = Math.min(lo[k], u[k]); hi[k] = Math.max(hi[k], u[k]); } }
        const h = Math.max(hi[0] - lo[0], hi[1] - lo[1]) * (slot === 'hd' ? 1.17 : 1.12), cx = (lo[0] + hi[0]) / 2, cy = (lo[1] + hi[1]) / 2, d = h / 2 / Math.tan(10 * Math.PI / 180);
        cam.aspect = 1; cam.up.set(0, 1, 0); const at = new THREE.Vector3(cx, 0, 0).addScaledVector(up, cy).addScaledVector(n, (lo[2] + hi[2]) / 2); cam.position.copy(at).addScaledVector(n, d); cam.lookAt(at); cam.updateProjectionMatrix();
        r.clear(); r.render(T.scene, cam); T.scene.remove(a.root); T.gone(a);
        g.drawImage(cv, (i % C) * 128, Math.floor(i / C) * 128, 128, 128); i += 1;
      }
      return { url: out.toDataURL('image/png'), ids: ids.map((x) => x[1]) };
    });
    fs.writeFileSync(path.join(OUT, 'goods.png'), Buffer.from(png.url.split(',')[1], 'base64')); console.log('그림 ' + path.join(OUT, 'goods.png') + '  차례 ' + png.ids.join(' '));
  }
  if (on('color')) {
    // 앞면의 평균색: 산 무늬를 입힌 것과 민무늬(번호와 상표는 같다)를 그려 견준다. 구단 32 × 유니폼 6 × 홈 · 원정(두 색을 바꾼 옷)
    const R = await page.evaluate(async () => {
      const T = window.__T, P = await import('/src/gfx/chars/generic_paint.js'), G = await import('/src/gfx/chars/gear.js'), K = await import('/src/gfx/chars/kitlook.js');
      const uv = await (await fetch('/assets/chars/generic_uv.json')).json(), c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d', { willReadFrequently: true });
      const mean = (kit, kt) => { const def = { kind: 'generic', gear: { kt } }, fuse = { size: [512, 256], parts: [] }; g.reset(); P.paintGeneric(g, uv, { look: P.normLook(T.def().look), kit, gk: false, number: 9, name: 'KIM', mark: 0, gear: kt ? (l, x, k) => G.paintGear(g, uv, def, k, l, { ...x, g, fuse }) : null }); const [x, y, w, h] = uv.regions.shirt_front.rect, d = g.getImageData(x, y, w, h).data, s = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) for (let j = 0; j < 3; j++) s[j] += d[i + j]; return s.map((v) => v / (w * h)); };
      const D = await import('/src/data/index.js'), out = [], cover = {};
      const clubs = T.L.CLUBS;
      for (const [kt, C] of Object.entries(K.COVER)) { 
        // 덮는 몫: 뚜렷한 세 색으로 칠해 세어 본다 (kitlook.js 의 COVER 가 이 값이어야 한다)
        const L0 = K.kitLook(kt, '#7f7f7f', '#ff0000'), near = (p, h) => Math.hypot(p[0] - parseInt(h.slice(1, 3), 16), p[1] - parseInt(h.slice(3, 5), 16), p[2] - parseInt(h.slice(5, 7), 16)), [x0, y0, w0, h0] = uv.regions.shirt_front.rect; g.reset();
        G.paintGear(g, uv, { gear: { kt } }, { P: '#7f7f7f', trim: '#ff0000' }, 'panel', { x: x0, y: y0, w: w0, h: h0, back: false }); const im = g.getImageData(x0, y0, w0, h0).data; let na = 0, nt = 0; for (let i = 0; i < im.length; i += 4) { const p = [im[i], im[i + 1], im[i + 2]], a = near(p, L0.A), t = near(p, L0.T), q = near(p, L0.G); if (a < t && a < q) na += 1; else if (t < q) nt += 1; }
        const seen = [na / (w0 * h0), nt / (w0 * h0)]; let worst = [0, ''], lite = 0, low = [2, '']; for (const club of clubs) for (const sw of [0, 1]) { const kit = { primary: club.colors[sw], secondary: club.colors[1 - sw], accent: club.colors[1 - sw], pattern: club.pattern || 0, crest: club.crest || null }, k0 = P.kitPaint(kit, false), L = K.kitLook(kt, k0.P, k0.trim); const a = mean(kt === 'kt_polo' ? kit : { ...kit, pattern: 0 }, null), q = mean(kit, kt), d = Math.hypot(a[0] - q[0], a[1] - q[1], a[2] - q[2]) / 255 / Math.sqrt(3); if (d > worst[0]) worst = [d, club.nick + (sw ? ' 원정' : '') + ' ' + kit.primary]; if (L.lite) lite += 1; if (L.k < low[0]) low = [L.k, club.nick + ' ' + kit.primary]; } out.push({ kt, worst, lite, low, n: clubs.length * 2 }); out[out.length - 1].cover = [C.a, C.t]; out[out.length - 1].seen = seen; }
      return out;
    });
    for (const r of R) ok(`유니폼 ${r.kt}: 구단 ${r.n / 2} × 두 벌의 평균색 이동 .065 미만`, r.worst[0] < 0.065, `가장 큰 ${r.worst[0].toFixed(4)} (${r.worst[1]}), 깃과 상표만 ${r.lite}벌, 가장 옅은 진하기 ${r.low[0].toFixed(2)} (${r.low[1]}), 덮는 몫 ${r.seen.map((v) => v.toFixed(3)).join(' ')} (표 ${r.cover.join(' ')})`);
  }
  if (on('tris')) {
    const out = await page.evaluate(async () => {
      const T = window.__T, D = T.D, ids = (s) => ['', ...D.gearIn(s).map((x) => x.id)], res = { me: [0, ''], gk: [0, ''], mate: [0, ''], bare: [0, ''], glb: 0 };
      const count = async (key, over, look, role) => { const a = await T.actor(T.def(over, look), undefined, role), n = a.tris; if (n > res[key][0]) res[key] = [n, JSON.stringify([look, over.gear])]; const h = a.skinned.geometry.userData.hat; if (h && h.off) { const b = h.bare[1] / 3; if (b > res.bare[0]) res.bare = [b, JSON.stringify([look, over.gear])]; } T.gone(a); };
      const heavy = { ar: 'ar_towel', bt: 'bt_rain', kt: 'kt_polo', sk: 'sk_fire', tR: 'tt_bolt' };
      for (let h = 0; h < 26; h++) for (const hd of ids('hd')) for (const beard of [0, 8]) {
        if (beard && beard !== 3 && h % 4) continue;
        const gear = { ...heavy, ...(hd ? { hd } : {}) };
        await count('me', { gear }, { hair: h, beard, acc: 1 }, 'FIELD'); await count('gk', { gear }, { hair: h, beard, acc: 1 }, 'GK'); await count('mate', { kind: 'generic', gear: { kt: 'kt_polo', ...(hd ? { hd } : {}) } }, { hair: h, beard, acc: 1 }, 'FIELD');
      }
      return res;
    });
    ok('내 선수: 가장 무거운 짝 8,000 이하', out.me[0] <= 8000, out.me.join('  ')); ok('내 선수가 골키퍼일 때 8,000 이하', out.gk[0] <= 8000, out.gk.join('  ')); ok('동료와 상대(에이스의 모자까지) 7,000 이하', out.mate[0] <= 7000, out.mate.join('  ')); ok('모자가 벗겨진 동안에도 8,000 이하', out.bare[0] <= 8000, out.bare.join('  '));
  }
  if (bad.length) ok('콘솔 오류 0', false, [...new Set(bad)].slice(0, 6).join(' | ')); else ok('콘솔 오류 0', true);
} catch (e) { ok('돌지 못했다', false, String(e.stack || e).slice(0, 800) + ' ' + [...new Set(bad)].slice(0, 5).join(' | ')); } finally { await browser.close(); srv.close(); }
console.log(`gear_shots: ${pass} PASS, ${fail} FAIL`);
process.exit(fail ? 1 : 0);
