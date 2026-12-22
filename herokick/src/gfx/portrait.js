// src/gfx/portrait.js — 일반 선수의 초상과 컷인 그림 (docs/CAREER_SPEC.md 8.4 · 15.4, docs/career/HOOKUP.md G). 담당 gfx-chars.
//   createPortraits(ctx) → { bust, cut, still, stillNow, paint, paintNow, faceNow, cutNow, warm, info, clear }     앱에 하나. 화면(ui)은 chars.js 가 거는 ctx.portraits 로 부른다
//   faceNow(def) → 찍어 둔 초상 | null      ctx 를 모르는 전광판(stage/jumbo.js)이 쓴다
// 경기에 나오는 바로 그 몸(chars/generic.js)을 경기의 렌더러로 화면 밖 렌더 타깃에 찍어 2D 캔버스로 돌려준다. 그림 파일은 없다.
//   초상 256×256 (머리와 가슴, 바탕은 비침) — 외형 · 옷 열쇠로 12장까지 기억. HUD · VS · 결과 · 전광판이 쓴다.
//   컷인 512×512 (필살기 종류에 맞는 자세, 왼쪽을 본다) — 8장까지. 경기를 읽어 들일 때 필살기를 가진 선수의 것만 미리 찍는다. 다 못 찍으면 경기가 쉬는 때(골 · 킥오프)에 한 장씩 잇는다.
//   사진 (커리어 화면: ui/career_art.js 의 흉상 · 온몸 자리에 앉는 큰 그림) — 그림 주소로 12장까지. 그려 낸 그림과 머리 · 발의 자리가 같다.
// 이 파일도 `ext` 를 가진 선수를 처음 그릴 때에만 import() 로 들어온다. 영웅만 나오는 경기는 받지도 만들지도 않는다.
// 렌더러의 상태(렌더 타깃 · 지우는 색 · 그림자 · 통계)는 찍은 뒤 모두 되돌린다.

import * as THREE from './three.js';
import { getClub } from '../data/career/leagues.js';
import '../data/playerdef.js';          // 골키퍼의 색(ctx.data.keeperColor)을 건다
import { genericModel, genericKey } from './chars/generic.js';
import { mix, luma } from './chars/generic_paint.js';

export const BUST_SIZE = 256, CUT_SIZE = 512;
export const BUST_KEEP = 12, CUT_KEEP = 8, STILL_KEEP = 12;
/** 커리어 화면의 사진: 픽셀 [너비, 높이], box = 그려 낸 그림의 눈금(흉상 200×220, 온몸 240×420 · 1 cm = 1.86)에서 앉는 자리 [x, y, 너비, 높이] */
export const STILLS = Object.freeze({ bust: { px: [512, 512], box: [-16, 5, 234, 234] }, body: { px: [512, 896], box: [0, 0, 240, 420] } });
const REST_MS = 250;                    // 경기가 쉬는지 보는 사이
const INK = '#0C101C', NONE = '#8FA3C8';
const DEG = Math.PI / 180;

/**
 * 필살기 종류 → 자세. at = 클립의 몇 할, yaw = 몸을 돌리는 각(음수 = 화면 왼쪽), look = 얼굴이 보는 [왼쪽 각, 숙임, 갸웃]도 — 얼굴은 언제나 보이게 카메라 쪽으로 돌린다,
 * roll = 그림을 기울이는 각(차는 발이 올라간다), near = 컷인 틀이 1.28배 당겨 잡는다,
 * left = 왼쪽 팀(오른쪽을 본다)에만 쓰는 자세,
 * pitch = 카메라의 높낮이 각(음수 = 올려다본다), h = 화면에 담는 높이(m), up · side = 가운데의 치우침(m)
 */
export const CUT_POSES = Object.freeze({
  shot: { clip: 'volley', at: 0.2, yaw: -50, look: [-38, 4, 0], pitch: -8, h: 1.3, up: 0.03, side: -0.09,
    left: { clip: 'sp_flying', at: 0.33, yaw: -42, look: [-38, 4, 0], pitch: -8, h: 1.62, up: -0.02, side: -0.27, roll: -10, near: true } },   // 발리는 오른쪽을 보면 팔이 얼굴을 가린다
  dribble: { clip: 'sprint', at: 0.4, yaw: -45, look: [-40, 2, 0], pitch: -6, h: 1.25, up: 0.03, side: 0 },
  defense: { clip: 'guard_walk', at: 0.7, yaw: 10, look: [-40, 6, -4], pitch: -6, h: 1.2, up: 0.05, side: -0.03 },
  save: { clip: 'gk_catch_high', at: 0.4, yaw: -22, look: [-38, -12, 0], pitch: -10, h: 1.42, up: 0.2, side: -0.04 },
  ultimate: { clip: 'roar', at: 0.4, yaw: -40, look: [-38, 0, 0], pitch: -10, h: 1.25, up: 0.08, side: 0 },
});
/** 온몸 사진의 자세: 팔을 내리고 한쪽에 조금 기대선다. [뼈, x, y, z] (라디안) */
const BODY_POSE = [
  ['armL', 0.06, 0, -0.6], ['armR', 0.06, 0, 0.6], ['forearmL', -0.3, 0, 0.02], ['forearmR', -0.3, 0, -0.02], ['neck', 0.02, 0.05, 0], ['head', -0.01, 0.08, 0.02],
  ['uplegL', -0.05, 0.08, -0.11], ['uplegR', 0.03, 0, 0.07], ['legL', 0.09, 0, 0], ['legR', 0.02, 0, 0], ['footL', -0.04, 0.12, 0.1], ['footR', -0.05, -0.04, -0.06],
];
const poseKind = (kind) => (CUT_POSES[kind] ? kind : 'shot');           // 모르는 종류는 차는 자세

const same = (a, b) => String(a || '').toLowerCase() === String(b || '').toLowerCase();
const pause = () => new Promise((r) => setTimeout(r, 0));
function canvasOf(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

/** 쓴 차례로 버리는 작은 창고 */
function shelf(max) {
  const m = new Map();
  return {
    get(k) { const v = m.get(k); if (v !== undefined) { m.delete(k); m.set(k, v); } return v; },
    set(k, v) { m.delete(k); m.set(k, v); while (m.size > max) m.delete(m.keys().next().value); return v; },
    has: (k) => m.has(k), clear: () => m.clear(), get size() { return m.size; },
  };
}

let live = null;                        // 앱의 하나뿐인 사진첩 (전광판이 묻는다)
export const faceNow = (def) => (live ? live.faceNow(def) : null);

export function createPortraits(ctx) {
  const busts = shelf(BUST_KEEP), cuts = shelf(CUT_KEEP), stills = shelf(STILL_KEEP);
  const worn = new Map();                // 선수 id → { look, colors, role } : 이 경기에서 실제로 입은 옷
  const stat = { shots: 0, ms: 0, bodies: 0 };
  let studio = null, chain = Promise.resolve(), todo = [], timer = 0;

  const warn = (m) => { const d = ctx.debug; if (d && d.warn) d.warn('chars', m); else console.warn('[hk:chars] ' + m); };
  const renderer = () => (ctx.stage && ctx.stage.renderer) || null;

  /** 옷: 이 경기에서 입은 것 → 부르는 쪽이 준 팀 색과 맞는 구단의 옷 → 구단의 첫째 옷 */
  function outfit(def, team, role) {
    const tp = team && team.colors ? team.colors.primary : null, w = worn.get(def.id);
    if (w && w.look === JSON.stringify(def.look) && (!tp || same(tp, w.colors.primary))) return w;
    return wardrobe(def, team, role);
  }
  function wardrobe(def, team, role) {
    const tp = team && team.colors ? team.colors.primary : null, gk = (role || def.role) === 'GK';
    const club = def.club ? getClub(def.club) : null;
    let colors = team && team.colors ? team.colors : { primary: '#F2F2F2', secondary: NONE };
    if (club) {
      const [a, b] = club.colors;
      colors = !tp || same(tp, a) ? { primary: a, secondary: b, accent: b } : same(tp, b) ? { primary: b, secondary: a, accent: a } : { primary: tp, secondary: same(tp, a) ? b : a, accent: b };
    }
    // 골키퍼의 제 색: 이 경기의 것 → (경기 밖에서는) 그 구단이 먼저 고르는 색
    const keeper = (team && team.colors && team.colors.keeper) || (gk && def.club && ctx.data.keeperColor ? ctx.data.keeperColor(def.club, [colors.primary], [colors.secondary]) : null);
    if (keeper) colors = { ...colors, keeper };
    return { look: JSON.stringify(def.look), colors, role: gk ? 'GK' : 'FIELD' };
  }

  // ── 사진관 ──

  function open(W = CUT_SIZE, H = CUT_SIZE) {
    if (studio && studio.W === W && studio.H === H) return studio;
    close();
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, W / H, 0.1, 30);
    const key = new THREE.DirectionalLight(0xfff1de, 2.15), back = new THREE.DirectionalLight(0xfff4e6, 0.35), sky = new THREE.HemisphereLight(0xeaf1ff, 0x8a7a70, 1.5);     // 뒤 빛이 세면 검은 머리 옆이 은빛으로 뜬다
    key.position.set(-1.6, 2.4, 3.2); back.position.set(2.2, 1.9, -2.6);
    scene.add(key, key.target, back, back.target, sky);
    // SRGB8 렌더 타깃: 셰이더는 선형으로 쓰고 하드웨어가 sRGB 로 바꾼다. 톤 매핑은 렌더 타깃에는 걸리지 않는다
    const rt = new THREE.WebGLRenderTarget(W, H, { samples: 4, colorSpace: THREE.SRGBColorSpace, generateMipmaps: false });
    const px = new Uint8Array(W * H * 4), raw = canvasOf(W, H), ink = canvasOf(W, H);
    studio = { W, H, scene, cam, rt, px, raw, ink, lit: { uRim: { value: 0.12 }, uRimColor: { value: new THREE.Color(1, 1, 1) } } };
    return studio;
  }
  /** 쉬는 동안 렌더 타깃(GPU 약 9 MB)과 작업 버퍼를 들고 있지 않는다 */
  function close() { if (studio) { studio.rt.dispose(); studio = null; } }

  /** 배우 하나를 S.scene 에서 찍어 S.raw 에 옮긴다 (가장자리는 비침) */
  function expose(S, r, root) {
    const old = { rt: r.getRenderTarget(), c: r.getClearColor(new THREE.Color()), a: r.getClearAlpha(), auto: r.autoClear, sh: r.shadowMap.autoUpdate, info: { ...r.info.render } };
    S.scene.add(root);
    root.updateMatrixWorld(true);
    r.shadowMap.autoUpdate = false; r.autoClear = true;
    r.setClearColor(0x000000, 0);
    r.setRenderTarget(S.rt);
    r.clear();
    r.render(S.scene, S.cam);
    r.readRenderTargetPixels(S.rt, 0, 0, S.W, S.H, S.px);
    r.setRenderTarget(old.rt);
    r.setClearColor(old.c, old.a); r.autoClear = old.auto; r.shadowMap.autoUpdate = old.sh;
    for (const k of ['calls', 'triangles', 'points', 'lines']) r.info.render[k] = old.info[k];     // 장면 번호(frame)는 되돌리지 않는다: 같은 번호면 뼈가 새로 계산되지 않는다
    S.scene.remove(root);
    const g = S.raw.getContext('2d'), img = g.createImageData(S.W, S.H), W = S.W * 4;
    for (let y = 0; y < S.H; y++) img.data.set(S.px.subarray((S.H - 1 - y) * W, (S.H - y) * W), y * W);
    g.putImageData(img, 0, 0);
  }

  /** 그림의 오른쪽 · 아래 끝에서 잘린 몸인가 (컷인 틀이 그쪽 끝을 화면 밖으로 민다). 왼쪽 · 위는 자세가 끝에 닿지 않게 잡아 둔다 */
  function edges(S, mirror) {
    const N = CUT_SIZE, a = (x, y) => S.px[(y * N + x) * 4 + 3] > 40;
    const out = { bleedL: false, bleedT: false, bleedR: false, bleedB: false };
    for (let i = 0; i < N; i++) { if (a(0, i)) out.bleedL = true; if (a(N - 1, i)) out.bleedR = true; if (a(i, 0)) out.bleedB = true; if (a(i, N - 1)) out.bleedT = true; }
    if (mirror) [out.bleedL, out.bleedR] = [out.bleedR, out.bleedL];
    return out;
  }

  /** S.raw → 먹색 테를 두른 캔버스 (너비 size) */
  function develop(S, size, line, mirror = false) {
    const high = Math.round(size * S.H / S.W);
    const k = S.ink.getContext('2d');
    k.globalCompositeOperation = 'copy'; k.drawImage(S.raw, 0, 0);
    k.globalCompositeOperation = 'source-in'; k.fillStyle = INK; k.fillRect(0, 0, S.W, S.H);
    const out = canvasOf(size, high), g = out.getContext('2d');
    g.imageSmoothingQuality = 'high';
    if (mirror) { g.translate(size, 0); g.scale(-1, 1); }
    for (const [n, d] of [[20, line], [10, line * 0.5]]) for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; g.drawImage(S.ink, Math.cos(a) * d, Math.sin(a) * d, size, high); }
    g.drawImage(S.raw, 0, 0, size, high);
    return out;
  }

  /**
   * 배우를 세워 한 장 찍는다. what = 'bust' · 'still'(큰 흉상) · 'body'(온몸) 또는 컷인 종류. 배우는 처음 자세 · 처음 자리로 돌려놓는다 → { el, focus }
   * mirror: 컷인 틀은 왼쪽 팀(0)의 칸을 통째로 뒤집는다. 그 팀은 오른쪽을 보는 자세로 찍어 그림을 뒤집어 둔다 — 화면에서는 번호가 바로 읽힌다
   */
  function shoot(actor, what, mirror = false) {
    const S = what === 'body' ? open(...STILLS.body.px) : open(), r = renderer(), t0 = performance.now();
    const root = actor.root, home = root.parent, vis = root.visible, pos = root.position.clone(), rot = root.rotation.clone(), sc = root.scale.clone();
    const u = actor.uniforms, rim = u.uRim.value, rimC = u.uRimColor.value.clone(), line = actor.outline && actor.outline.visible, blob = actor.blob && actor.blob.visible;
    u.uRim.value = S.lit.uRim.value; u.uRimColor.value.copy(S.lit.uRimColor.value);
    if (actor.outline) actor.outline.visible = false;
    if (actor.blob) actor.blob.visible = false;
    root.visible = true; root.position.set(0, 0, 0); root.scale.setScalar(1);
    const bone = (k) => actor.bones.get(k), eye = new THREE.Vector3(), at = new THREE.Vector3();
    const place = (cx, cy, cz, high, pitch, roll = 0) => {
      const d = high / 2 / Math.tan(S.cam.fov / 2 * DEG);
      S.cam.position.set(cx, cy + Math.sin(pitch) * d, cz + Math.cos(pitch) * d);
      S.cam.up.set(Math.sin(roll), Math.cos(roll), 0); S.cam.lookAt(cx, cy, cz); S.cam.updateMatrixWorld(true);
    };
    const skel = actor.skinned.skeleton;
    let el, focus, bleed = null, src = 'body';
    if (what === 'body') {
      skel.pose();
      root.rotation.set(0, -16 * DEG, 0);
      for (const [k, x, y, z] of BODY_POSE) { const b = bone(k); if (b) b.rotation.set(x, y, z); }
      const k = 1 / 186;                                      // 그려 낸 온몸의 눈금 한 칸 (m). 땅은 y = 400, 몸의 가운데는 x = 104
      place(16 * k, 190 * k, 0, 420 * k, 3 * DEG);
      expose(S, r, root);
      el = develop(S, S.W, 3.4); focus = [0.43, 0.12];
    } else if (what === 'bust' || what === 'still') {
      skel.pose();
      root.rotation.set(0, -20 * DEG, 0);
      for (const [k, s] of [['armL', -1], ['armR', 1]]) { const b = bone(k); if (b) b.rotation.z = s * 0.5; }
      const nk = bone('neck'), hd = bone('head');
      if (nk) nk.rotation.set(0.02, 6 * DEG, 0);
      if (hd) hd.rotation.set(-0.02, 7 * DEG, 0.02);
      place(0, 1.6, 0, 0.56, 2 * DEG);
      expose(S, r, root);
      el = develop(S, what === 'still' ? S.W : BUST_SIZE, what === 'still' ? 4.6 : 2.6); focus = [0.5, 0.4];
      el.hkEdges = edges(S, false);
    } else {
      const pick = CUT_POSES[poseKind(what)], P = (mirror && pick.left) || pick, sg = mirror ? -1 : 1;
      const dur = actor.animator.src.dur ? actor.animator.src.dur(P.clip) : 1;
      actor.animator.pose(P.clip, P.at * dur);
      root.rotation.set(0, sg * P.yaw * DEG, 0);
      S.scene.add(root); root.updateMatrixWorld(true);
      const [ly, lp, lr] = P.look || [-38, 4, 0], hd = bone('head');
      if (hd && hd.parent) {
        hd.quaternion.copy(hd.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(lp * DEG, sg * ly * DEG, sg * lr * DEG, 'YXZ'))));
        root.updateMatrixWorld(true);
      }
      bone('hips').getWorldPosition(at); bone('head').getWorldPosition(eye);
      place((at.x + eye.x) / 2 + sg * P.side, (at.y + eye.y) / 2 + P.up, (at.z + eye.z) / 2, P.h, P.pitch * DEG, sg * (P.roll || 0) * DEG);
      expose(S, r, root);
      eye.y += 0.09; eye.project(S.cam);
      el = develop(S, CUT_SIZE, 5, mirror); el.className = 'ci-f-art';
      focus = [(1 + sg * eye.x) / 2, (1 - eye.y) / 2]; bleed = edges(S, mirror); if (P.near) src = 'gen';
      if (actor.animator.reset) actor.animator.reset();
    }
    skel.pose();
    root.position.copy(pos); root.rotation.copy(rot); root.scale.copy(sc); root.visible = vis;
    if (home) home.add(root);
    u.uRim.value = rim; u.uRimColor.value.copy(rimC);
    if (actor.outline) actor.outline.visible = line;
    if (actor.blob) actor.blob.visible = blob;
    stat.shots += 1; stat.ms += performance.now() - t0;
    return { el, focus, ...bleed, ghost: null, pop: true, src, path: '', w: el.width, h: el.height };   // cutin_art.js 의 그림 한 장과 같은 모양
  }

  const usable = () => { const r = renderer(); return !!r && typeof document !== 'undefined' && !r.getContext().isContextLost(); };

  /** 찍는 일은 한 줄로 선다 (렌더 타깃 하나를 나눠 쓴다) */
  function queue(job) {
    const p = chain.then(job).catch((e) => { warn('portrait failed: ' + (e && e.message ? e.message : e)); return null; });
    chain = p;
    p.then(() => { if (chain === p) close(); });
    return p;
  }

  /** 경기 배우가 없을 때: 몸을 하나 만들어 찍고 바로 치운다 */
  async function withBody(def, w, clips, fn) {
    const chars = ctx.chars;
    if (!usable() || !chars) return null;
    if (clips) await chars.ensureLib();                         // 초상과 사진은 뼈만 돌린다: 메뉴에서 클립 묶음을 부르지 않는다
    const built = await genericModel(def, { assets: ctx.assets, colors: w.colors, slotRole: w.role, warn });
    if (!built) return null;
    const actor = chars._makeActor(built, def, w.colors, -1);
    stat.bodies += 1;
    try { return fn(actor); } finally { actor.dispose(); }
  }

  const keyOf = (def, w) => genericKey(def, w.colors, w.role);
  const cutKey = (def, w, kind, mirror) => kind + (mirror ? '<' : '>') + keyOf(def, w);

  /** → Promise<256×256 캔버스 | null>. 바탕은 비친다. team = { colors } (없으면 구단의 옷) */
  function bust(def, team, role) {
    const w = outfit(def, team, role), k = keyOf(def, w), hit = busts.get(k);
    if (hit) return Promise.resolve(hit);
    return queue(async () => busts.get(k) || withBody(def, w, false, (a) => busts.set(k, shoot(a, 'bust').el)));
  }
  /** → Promise<컷인 그림 | null> = { el: 512×512 캔버스, focus: [x, y], bleedR, bleedB, … } */
  function cut(def, kind, team, mirror = false, role) {
    const w = outfit(def, team, role), pk = poseKind(kind), k = cutKey(def, w, pk, mirror), hit = cuts.get(k);
    if (hit) return Promise.resolve(hit);
    return queue(async () => cuts.get(k) || withBody(def, w, true, (a) => cuts.set(k, shoot(a, pk, mirror))));
  }

  // ── 커리어 화면의 사진 ──

  const stillKey = (def, w, what) => what + keyOf(def, w);
  const stillNow = (def, what) => (def && def.ext ? stills.get(stillKey(def, wardrobe(def), what)) || null : null);
  /** 구단의 첫째 옷을 입은 큰 사진 → Promise<{ href, box } | null>. what = 'bust' | 'body'. wanted() 가 거짓이면(화면이 이미 다른 것을 본다) 찍지 않는다 */
  function still(def, what, wanted = () => true) {
    const w = wardrobe(def), k = stillKey(def, w, what), hit = stills.get(k);
    if (hit) return Promise.resolve(hit);
    return queue(async () => {
      if (stills.get(k) || !wanted()) return stills.get(k) || null;
      const got = await withBody(def, w, false, (a) => stills.set(k, { href: shoot(a, what === 'body' ? 'body' : 'still').el.toDataURL('image/webp', 0.92), box: STILLS[what].box }));
      await pause();
      return got;
    });
  }
  /** 찍어 둔 것만 (기다리지 않는다) */
  const faceNow = (def, team) => (def && def.ext ? busts.get(keyOf(def, outfit(def, team))) || null : null);
  /** special = 필살기 id. 컷인이 뜨는 틱에 부른다. 그 자세를 아직 못 찍었으면 초상을 크게 놓는다 (얼굴 없는 실루엣보다 낫다) */
  function cutNow(def, special, team, mirror = false) {
    if (!def || !def.ext) return null;
    let kind = 'shot';
    try { kind = ctx.data.getSpecial(special).kind; } catch { /* 모르는 필살기: 차는 자세 */ }
    const w = outfit(def, team);
    return cuts.get(cutKey(def, w, poseKind(kind), mirror)) || standIn(busts.get(keyOf(def, w)), mirror);
  }
  function standIn(img, mirror) {
    if (!img) return null;
    const el = canvasOf(CUT_SIZE, CUT_SIZE), g = el.getContext('2d'), e = img.hkEdges || {};
    g.imageSmoothingQuality = 'high';
    if (mirror) { g.translate(CUT_SIZE, 0); g.scale(-1, 1); }
    g.drawImage(img, 0, 0, CUT_SIZE, CUT_SIZE);
    el.className = 'ci-f-art';
    return { el, focus: [0.5, 0.4], bleedL: !!(mirror ? e.bleedR : e.bleedL), bleedR: !!(mirror ? e.bleedL : e.bleedR), bleedT: false, bleedB: true, ghost: null, pop: true, src: 'body', path: '', w: CUT_SIZE, h: CUT_SIZE };
  }

  /** 팀 색 바탕 + 초상 + 테 (career_art.js clubArt.paint 와 같은 짜임). 작은 칸은 얼굴을 당긴다 */
  function compose(canvas, img, w) {
    const g = canvas.getContext('2d'), { width: W, height: H } = canvas, side = w.colors.primary;
    const bg = mix(side, luma(side) > 0.6 ? '#0B1838' : '#FFFFFF', luma(side) > 0.6 ? 0.42 : 0.3);
    const l = g.createRadialGradient(W * 0.5, H * 0.36, 0, W * 0.5, H * 0.45, H * 0.8);
    l.addColorStop(0, mix(bg, '#FFFFFF', 0.42)); l.addColorStop(1, mix(bg, '#0B1838', 0.28));
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    g.fillStyle = l; g.fillRect(0, 0, W, H);
    const small = W <= 130, z = small ? 1.5 : 1.22;
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, W * (0.5 - (small ? 0.485 : 0.495) * z), H * (small ? -0.06 : -0.02), W * z, H * z);
    if (W <= 200) {                                           // 큰 초상(VS · 카드)은 화면의 틀이 따로 있다
      g.strokeStyle = side; g.lineWidth = Math.max(2, W * 0.05);
      g.strokeRect(g.lineWidth / 2, g.lineWidth / 2, W - g.lineWidth, H - g.lineWidth);
    }
    return true;
  }
  function paintNow(canvas, def, team) {
    const img = faceNow(def, team);
    return img ? compose(canvas, img, outfit(def, team)) : false;
  }
  async function paint(canvas, def, team, role) {
    if (!def || !def.ext) return false;
    const img = await bust(def, team, role);
    return img ? compose(canvas, img, outfit(def, team, role)) : false;
  }

  /**
   * 경기를 읽어 들일 때 (Chars.load). list = [{ def, colors, role, team, actor }] 열 명. 이미 만든 배우로 찍는다.
   * 차례: 내 선수의 초상과 컷인 → 필살기를 가진 다른 선수의 초상과 컷인(컷인은 모두 8장까지) → 남은 초상.
   * alive() 가 거짓이면(배우가 경기에 나갔다) 멈추고, 못 찍은 컷인은 경기가 쉬는 때마다 한 장씩 잇는다. 못 찍은 초상은 HUD 가 부를 때 찍힌다
   */
  function warm(list, alive = () => true) {
    const men = list.filter((m) => m.def && m.def.ext && m.actor && m.actor.generic);
    worn.clear(); rest(null);
    for (const m of men) worn.set(m.def.id, { look: JSON.stringify(m.def.look), colors: { ...m.colors }, role: m.role });
    const mine = (m) => (m.def.kind === 'custom' ? 1 : 0), kinds = (m) => [...new Set(Object.entries(m.def.specials || {}).filter(([, id]) => id).map(([kd]) => poseKind(kd)))];
    const jobs = [], late = [];
    let left = CUT_KEEP;
    for (const m of [...men].sort((a, b) => mine(b) - mine(a))) {
      const w = worn.get(m.def.id), mirror = m.team !== 1, ks = kinds(m);
      const face = { m, k: keyOf(m.def, w), box: busts, go: () => shoot(m.actor, 'bust').el };
      if (!ks.length && !mine(m)) { late.push(face); continue; }
      jobs.push(face);
      for (const kind of ks) if (left-- > 0) jobs.push({ m, w, kind, mirror, k: cutKey(m.def, w, kind, mirror), box: cuts, go: () => shoot(m.actor, kind, mirror) });
    }
    jobs.push(...late);
    return queue(async () => {
      if (!usable()) return null;
      for (let i = 0; i < jobs.length; i++) {
        const j = jobs[i];
        if (!alive()) { rest(jobs.slice(i).filter((x) => x.kind)); return null; }
        if (j.box.get(j.k)) continue;
        j.box.set(j.k, j.go());
        await pause();
      }
      return null;
    });
  }

  /** 못 찍은 컷인 잇기: 공이 멈춘 때(골 · 킥오프 · 쉬는 시간)마다 몸을 새로 세워 한 장. 경기가 바뀌면 버린다 */
  function rest(jobs) {
    clearInterval(timer); timer = 0;
    todo = jobs || [];
    if (!todo.length) return;
    let match = null, spent = false;
    timer = setInterval(() => {
      const m = ctx.match;
      if (m && !match) match = m;
      if (match && m !== match) { rest(null); return; }
      if (!m) return;
      if (m.phase === 'play') { spent = false; return; }
      if (spent) return;
      const j = todo.shift();
      spent = true;
      if (!j) { rest(null); return; }
      queue(async () => cuts.get(j.k) || withBody(j.m.def, j.w, true, (a) => cuts.set(j.k, shoot(a, j.kind, j.mirror))));
    }, REST_MS);
  }

  live = {
    bust, cut, still, stillNow, paint, paintNow, faceNow, cutNow, warm,
    info: () => ({ busts: busts.size, cuts: cuts.size, stills: stills.size, todo: todo.length, ...stat, open: !!studio }),
    clear() { rest(null); busts.clear(); cuts.clear(); stills.clear(); worn.clear(); close(); },
  };
  return live;
}
