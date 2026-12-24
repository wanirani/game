// src/gfx/lookroom.js — 외형을 고르는 화면에 서는 진짜 선수 (docs/CAREER_SPEC.md 8.1 · 14장). 담당 gfx-chars.
//   openLookRoom(ctx) → { el: <canvas>, show(def, o), turn(도), close() }      화면(ui)은 chars.js 가 거는 ctx.portraits.lookRoom() 으로 부른다
//   warmLookRoom(ctx) 몸의 파일을 미리 받아 둔다 (앞 걸음을 고르는 동안)
// 경기의 그 몸(chars/generic.js)을 경기의 렌더러로 화면 밖 렌더 타깃에 그려 2D 캔버스로 옮긴다. 늘 돌지 않는다: 바뀔 때, 돌릴 때, 다가갈 때만 그린다.
// 방은 앱에 하나다. 걸음을 넘기면 캔버스만 새것이고 몸은 그대로 쓴다. 닫히고 잠깐 뒤에 몸과 렌더 타깃을 치운다 — 경기에 들고 가지 않는다.

import * as THREE from './three.js';
import '../data/playerdef.js';
import { getClub } from '../data/career/leagues.js';
import { genericModel, genericKey, loadGeneric } from './chars/generic.js';

const DEG = Math.PI / 180, FOV = 22, KEEP_MS = 2500;
/** 보는 자리: 가운데의 높이(m, 키 180 기준), 화면에 담는 높이(m), 몸을 돌린 각. 머리와 발은 키를 따라 움직인다 */
const VIEWS = Object.freeze({
  body: { y: 0.93, h: 2.06, yaw: -20 },
  head: { y: 1.6, h: 0.66, yaw: -24, scale: true },
  feet: { y: 0.33, h: 0.94, yaw: -38, x: -0.06 },
  tall: { y: 1.0, h: 2.2, yaw: 0, x: 0.17 },
});
/** 서 있는 자세: 팔을 내리고 한쪽에 조금 기대선다. [뼈, x, y, z] (라디안) */
const POSE = [
  ['armL', 0.06, 0, -0.6], ['armR', 0.06, 0, 0.6], ['forearmL', -0.3, 0, 0.02], ['forearmR', -0.3, 0, -0.02], ['neck', 0.02, 0.05, 0], ['head', -0.01, 0.08, 0.02],
  ['uplegL', -0.05, 0.08, -0.11], ['uplegR', 0.03, 0, 0.07], ['legL', 0.09, 0, 0], ['legR', 0.02, 0, 0], ['footL', -0.04, 0.12, 0.1], ['footR', -0.05, -0.04, -0.06],
];

let room = null;

function createRoom(ctx) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(FOV, 0.6, 0.1, 30);
  // 탈의실: 앞 왼쪽 위의 따뜻한 등 하나, 뒤 오른쪽의 찬 테두리 빛, 바닥에서 올라오는 옅은 빛
  const key = new THREE.DirectionalLight(0xfff0dc, 2.7), back = new THREE.DirectionalLight(0xbcd2ff, 2.2), sky = new THREE.HemisphereLight(0xdfe8ff, 0x6d5c50, 1.15);
  key.position.set(-1.9, 2.7, 3); back.position.set(2.4, 2.2, -2.2);
  scene.add(key, back, sky);
  const old = { c: new THREE.Color() }, v = new THREE.Vector3();
  let rt = null, px = null, img = null, W = 0, H = 0;
  let actor = null, have = '', want = null, busy = false, bin = 0;
  let face = null;                       // 지금 그림을 받는 손잡이
  let raf = 0, last = 0;
  const cur = { y: 0, h: 0, x: 0, yaw: 0, tall: 1 }, goal = { ...cur };

  const renderer = () => { const r = ctx.stage && ctx.stage.renderer; return r && !r.getContext().isContextLost() ? r : null; };

  function size(el) {
    const dpr = Math.min(2, window.devicePixelRatio || 1), w = Math.max(64, Math.min(900, Math.round(el.clientWidth * dpr))), h = Math.max(64, Math.min(1200, Math.round(el.clientHeight * dpr)));
    if (!el.clientWidth) return false;
    if (el.width !== w || el.height !== h) { el.width = w; el.height = h; }
    if (rt && w === W && h === H) return true;
    if (rt) rt.dispose();
    W = w; H = h;
    rt = new THREE.WebGLRenderTarget(W, H, { samples: 4, colorSpace: THREE.SRGBColorSpace, generateMipmaps: false });
    px = new Uint8Array(W * H * 4);
    img = new ImageData(W, H);
    return true;
  }

  function place() {
    const d = cur.h / 2 / Math.tan((FOV / 2) * DEG), pitch = 2.5 * DEG;
    cam.aspect = W / H;
    cam.position.set(cur.x, cur.y + Math.sin(pitch) * d, Math.cos(pitch) * d);
    cam.lookAt(cur.x, cur.y, 0);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld(true);
    actor.root.scale.setScalar(cur.tall);
    actor.root.rotation.set(0, cur.yaw * DEG, 0);
    actor.root.updateMatrixWorld(true);
  }

  /** 렌더러를 빌려 한 장. 상태는 모두 되돌린다 (portrait.js expose 와 같다) */
  function draw() {
    const r = renderer();
    if (!r || !face || !actor || !size(face.el)) return;
    place();
    const a = r.getClearAlpha(), auto = r.autoClear, sh = r.shadowMap.autoUpdate, was = r.getRenderTarget(), info = { ...r.info.render };
    r.getClearColor(old.c);
    r.shadowMap.autoUpdate = false; r.autoClear = true;
    r.setClearColor(0x000000, 0);
    r.setRenderTarget(rt);
    r.clear();
    r.render(scene, cam);
    r.readRenderTargetPixels(rt, 0, 0, W, H, px);
    r.setRenderTarget(was);
    r.setClearColor(old.c, a); r.autoClear = auto; r.shadowMap.autoUpdate = sh;
    for (const k of ['calls', 'triangles', 'points', 'lines']) r.info.render[k] = info[k];
    const row = W * 4;
    for (let y = 0; y < H; y++) img.data.set(px.subarray((H - 1 - y) * row, (H - y) * row), y * row);
    const g = face.el.getContext('2d');
    g.putImageData(img, 0, 0);
    g.globalCompositeOperation = 'destination-over';
    ground(g);
    if (face.o.ruler) ruler(g, face.o.ruler);
    g.globalCompositeOperation = 'source-over';
    face.el.dataset.shown = have;
  }

  const at = (x, y, z) => { v.set(x, y, z).project(cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; };
  /** 발밑의 그늘 */
  function ground(g) {
    const [x, y] = at(0, 0, 0), rx = (at(0.42, 0, 0)[0] - x), ry = rx * 0.2;
    if (y - ry > H) return;
    g.save();
    g.translate(x, y); g.scale(1, ry / rx);
    const f = g.createRadialGradient(0, 0, 0, 0, 0, rx);
    f.addColorStop(0, 'rgba(0,0,0,.72)'); f.addColorStop(0.55, 'rgba(0,0,0,.4)'); f.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = f; g.fillRect(-rx, -rx, rx * 2, rx * 2);
    g.restore();
  }
  /** 키 눈금: 10 cm 마다 금, 지금의 키에 팀 색 줄 */
  function ruler(g, o) {
    const u = W / 300, line = (x0, y0, x1, y1, w, c) => { g.strokeStyle = c; g.lineWidth = w * u; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
    const X = 0.62, soft = 'rgba(255,255,255,.62)';
    const [mx, my] = at(0, goal.tall * 1.8, 0);
    line(mx - 46 * u, my, at(X, goal.tall * 1.8, 0)[0], my, 2, o.color || '#ff6a3d');
    g.fillStyle = 'rgba(255,255,255,.85)'; g.font = `400 ${15 * u}px ${o.font || 'sans-serif'}`; g.textAlign = 'right'; g.textBaseline = 'middle';
    for (let cm = 100; cm <= 200; cm += 10) {
      const [x, y] = at(X, cm / 100, 0), long = cm % 50 === 0;
      line(x - (long ? 18 : 9) * u, y, x, y, long ? 2.2 : 1.3, soft);
      if (cm >= 160 && cm % 20 === 0) g.fillText(String(cm), x - 13 * u, y);
    }
    line(...at(X, 1, 0), ...at(X, 2, 0), 1.6, soft);
  }

  function tick(now) {
    raf = 0;
    if (!face || !actor) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000)), k = face.o.calm ? 1 : 1 - Math.exp(-dt * 11);
    last = now;
    let left = 0;
    for (const n of ['y', 'h', 'x', 'yaw', 'tall']) {
      const d = goal[n] - cur[n];
      if (Math.abs(d) < (n === 'yaw' ? 0.25 : 0.002)) cur[n] = goal[n]; else { cur[n] += d * k; left += 1; }
    }
    draw();
    if (left) raf = requestAnimationFrame(tick);
  }
  const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };

  function drop() { if (actor) { scene.remove(actor.root); actor.dispose(); actor = null; have = ''; } }

  /** 마지막에 부탁받은 몸을 짓는다. 짓는 동안 더 부탁받으면 가운데 것은 건너뛴다 */
  async function build() {
    if (busy) return;
    busy = true;
    try {
      while (want && want.key !== have) {
        const w = want, r = renderer(), warn = (m) => console.warn('[hk:chars] ' + m);
        if (!r || !ctx.chars) break;
        const built = await genericModel(w.def, { assets: ctx.assets, colors: w.colors, slotRole: w.role, warn });
        if (!built) break;
        const next = ctx.chars._makeActor(built, w.def, w.colors, -1), first = !actor;
        next.skinned.skeleton.pose();
        for (const [k, x, y, z] of POSE) { const b = next.bones.get(k); if (b) b.rotation.set(x, y, z); }
        next.uniforms.uRim.value = 0.22; next.uniforms.uRimColor.value.set(0.82, 0.9, 1);
        if (next.outline) next.outline.visible = false;
        if (next.blob) next.blob.visible = false;
        next.root.position.set(0, 0, 0);
        if (first && face && size(face.el) && r.compileAsync) {     // 처음 한 번: 셰이더가 다 될 때까지 다른 일을 막지 않는다
          const was = r.getRenderTarget();
          scene.add(next.root); r.setRenderTarget(rt);
          const done = r.compileAsync(scene, cam);
          r.setRenderTarget(was); scene.remove(next.root);
          await Promise.race([done, new Promise((k) => setTimeout(k, 1500))]).catch(() => {});
        }
        drop();
        actor = next; have = w.key;
        scene.add(actor.root);
        if (!face) { if (!bin) bin = setTimeout(clear, KEEP_MS); break; }
        wake();
      }
    } finally { busy = false; }
  }

  function clear() {
    clearTimeout(bin); bin = 0;
    if (face) return;
    want = null;
    drop();
    if (rt) { rt.dispose(); rt = null; px = null; img = null; }
  }

  /** 새 화면의 캔버스. 앞의 손잡이는 마지막 그림을 단 채 남는다 (사라지는 화면) */
  function open() {
    clearTimeout(bin); bin = 0;
    const el = document.createElement('canvas');
    el.width = el.height = 1;                                   // 모양(클래스)은 부른 화면이 붙인다
    const h = {
      el, o: {}, view: '',
      /** def = { look, build, height(m), role, no, nameEn, club }, o = { view: 'body' | 'head' | 'feet' | 'tall', calm, ruler: { color, font } | null } */
      show(def, o = {}) {
        face = h; h.o = o;
        const V = VIEWS[o.view] || VIEWS.body, k = (def.height || 1.8) / 1.8, fresh = !actor || !h.view;
        goal.y = V.y * (V.scale ? k : 1); goal.h = V.h * (V.scale ? k : 1);
        if (V === VIEWS.body && k * 1.95 > goal.h - 0.1) { goal.h = k * 1.95 + 0.1; goal.y = goal.h / 2 - 0.1; }      // 큰 키와 솟은 머리도 잘리지 않게
        goal.x = V.x || 0; goal.tall = k;
        if (h.view !== o.view) goal.yaw = V.yaw + 360 * Math.round((cur.yaw - V.yaw) / 360);
        h.view = o.view;
        if (fresh) Object.assign(cur, goal, { yaw: goal.yaw - (o.calm ? 0 : 50) });      // 들어설 때 몸을 돌려 앞을 본다
        const club = def.club ? getClub(def.club) : null, colors = club ? { primary: club.colors[0], secondary: club.colors[1], accent: club.colors[1] } : { primary: '#F2F2F2', secondary: '#8FA3C8' };
        const role = def.role === 'GK' ? 'GK' : 'FIELD';
        if (role === 'GK' && ctx.data.keeperColor) { const c = ctx.data.keeperColor(def.club || '', [colors.primary], [colors.secondary]); if (c) colors.keeper = c; }
        want = { key: genericKey(def, colors, role), def, colors, role };
        if (want.key === have) wake(); else { if (actor) wake(); build().catch((e) => console.warn('[hk:chars] look room: ' + (e && e.message ? e.message : e))); }
      },
      turn(deg) { if (face !== h) return; goal.yaw += deg; cur.yaw = goal.yaw; wake(); },
      /** 손을 뗀 뒤 조금 더 돈다 */
      fling(deg) { if (face !== h || h.o.calm) return; goal.yaw += Math.max(-120, Math.min(120, deg)); wake(); },
      close() { if (face !== h) return; face = null; cancelAnimationFrame(raf); raf = 0; clearTimeout(bin); bin = setTimeout(clear, KEEP_MS); },
    };
    return h;
  }
  return { open, info: () => ({ actor: !!actor, rt: !!rt, face: !!face }) };
}

export function openLookRoom(ctx) { room = room || createRoom(ctx); return room.open(); }
export const warmLookRoom = (ctx) => loadGeneric(ctx.assets);
export const lookRoomInfo = () => (room ? room.info() : null);
