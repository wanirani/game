// 풍운축구 animlib — 클립 보기 (브라우저). tools/animlib/view.html 이 싣는다. README.md
// 영웅 GLB 하나에 index.json 의 모든 클립(옛 71 + 새 클립 + alias + mirror)을 게임과 같은 길(src/gfx/animlib.js → THREE.AnimationMixer)로 틀어 본다.
//   ?glb=영웅 (기본 ../../assets/heroes/yi_sunsin.glb) &lib=클립 폴더 (기본 ../../assets/clips/) &clip=shot &t=0.36(고정 시각) &yaw=35 &pitch=14 &dist=6
// 접촉점: 접촉 순간(±0.04초)에 주황 공 = index.json 에 적힌 자리 × (영웅 골반 ÷ 기준 골반), 하늘색 점 = 이 영웅의 뼈로 다시 잰 자리(lib.pointOn),
//         반투명 흰 공 = 게임이 공을 둘 자리 (접촉점에서 부위가 움직이는 방향으로 공 반지름 0.11 m 앞).
// 캡처 도구(shot.mjs)는 window.__al 을 쓴다: ready · error · info · sheet({w,h,cols,tiles,type}) → dataURL · extent(clip) → 뼈 상자 · lost()
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createAnimLib, eventsBetween } from '../../src/gfx/animlib.js';

const q = new URLSearchParams(location.search);
const cv = document.getElementById('cv'), info = document.getElementById('info'), ui = document.getElementById('ui');
const S = { clip: q.get('clip') ?? 'shot', fixed: q.has('t') ? Number(q.get('t')) : null, yaw: Number(q.get('yaw') ?? 35), pitch: Number(q.get('pitch') ?? 14), dist: Number(q.get('dist') ?? 6), ty: 0.85, tz: 0.25, slow: false, auto: false, useSpeed: true, marker: true, playing: true };
const api = (window.__al = { ready: false, error: null, S, events: [] });
const BALL_R = 0.11;

let renderer, scene, camera, hero, mixer, lib, action = null, prevT = 0;
const marks = {};

function setup() {
  renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  scene = new THREE.Scene(); scene.background = new THREE.Color(0x232a36);
  camera = new THREE.PerspectiveCamera(28, 1, 0.1, 80);
  scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x4a4438, 2.0));
  const sun = new THREE.DirectionalLight(0xfff2dc, 2.2); sun.position.set(2.5, 5, 4); scene.add(sun);
  // 땅: 불투명한 판(발이 꺼지면 가려진다) + 1 m 격자 + 앞(+Z) 표시
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshBasicMaterial({ color: 0x39424f })); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.002; scene.add(ground);
  const grid = new THREE.GridHelper(14, 14, 0x8a96aa, 0x586374); grid.position.y = 0.001; scene.add(grid);
  const fine = new THREE.GridHelper(14, 56, 0x465060, 0x465060); fine.position.y = 0.0005; scene.add(fine);
  const zAxis = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.004, 1.2), new THREE.MeshBasicMaterial({ color: 0xe8c060 })); zAxis.position.set(0, 0.003, 0.6); scene.add(zAxis);
  const zTip = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.18, 3), new THREE.MeshBasicMaterial({ color: 0xe8c060 })); zTip.rotation.x = Math.PI / 2; zTip.scale.y = 1; zTip.position.set(0, 0.006, 1.28); scene.add(zTip);
  const xAxis = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.004, 0.02), new THREE.MeshBasicMaterial({ color: 0xc86a5a })); xAxis.position.set(0.25, 0.003, 0); scene.add(xAxis);
  // 접촉점 표시
  const over = (color, r, opacity = 1) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: opacity < 1, opacity })); m.renderOrder = 10; m.visible = false; scene.add(m); return m; };
  marks.rec = over(0xff7a1a, 0.04); marks.exact = over(0x40e0ff, 0.022); marks.exact.renderOrder = 11;
  marks.ball = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 24, 16), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, roughness: 0.6 })); marks.ball.visible = false; scene.add(marks.ball);
  marks.ground = new THREE.Mesh(new THREE.RingGeometry(0.1, 0.14, 24), new THREE.MeshBasicMaterial({ color: 0xff7a1a, side: THREE.DoubleSide, depthTest: false })); marks.ground.rotation.x = -Math.PI / 2; marks.ground.renderOrder = 10; marks.ground.visible = false; scene.add(marks.ground);
}

function size(w, h) { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
function aim() {
  const p = (S.pitch * Math.PI) / 180, y = (S.yaw * Math.PI) / 180;
  camera.position.set(Math.sin(y) * Math.cos(p) * S.dist, S.ty + Math.sin(p) * S.dist, S.tz + Math.cos(y) * Math.cos(p) * S.dist);
  camera.lookAt(0, S.ty, S.tz);
}

/** 클립을 고르고 시각 t(초)에 세운다 (t 가 null 이면 흐르게 둔다) */
function pose(name, t) {
  if (!action || action.getClip().name !== name) {
    mixer.stopAllAction(); if (action) mixer.uncacheAction(action.getClip());
    action = lib.action(mixer, name, hero); action.play(); prevT = 0;
  }
  if (t != null) { action.paused = true; action.time = Math.max(0, Math.min(lib.meta(name).dur, t)); mixer.update(0); }
  hero.updateMatrixWorld(true);
}
/** 접촉점 표시를 시각 t 에 맞게 켜고 끈다. always: 시각과 무관하게 켠다 */
function showMarks(name, t, always = false) {
  for (const m of Object.values(marks)) m.visible = false;
  if (!S.marker) return null;
  const meta = lib.meta(name), sc = lib.scaleOf(hero); let shown = null;
  for (const p of meta.pts ?? []) {
    if (!always && Math.abs(t - p.t) > 0.04) continue;
    if (p.ev === 'land' || p.ev === 'body') { marks.ground.position.set(p.p[0] * sc, 0.004, p.p[2] * sc); marks.ground.visible = true; shown = p; continue; }
    marks.rec.position.set(p.p[0] * sc, p.p[1] * sc, p.p[2] * sc); marks.rec.visible = true;
    const ex = lib.pointOn(hero, name, p.ev, meta.pts.filter((x) => x.ev === p.ev).indexOf(p));   // 같은 이름의 점이 여럿이면(연타) 그 차례의 것
    if (ex) { marks.exact.position.copy(ex.p); marks.exact.visible = true; if (p.ev === 'contact') { marks.ball.position.copy(ex.p).addScaledVector(ex.dir, BALL_R); marks.ball.visible = true; } }
    shown = { ...p, exact: ex ? ex.p.toArray() : null, delta: ex ? ex.p.distanceTo(marks.rec.position) : null };
  }
  return shown;
}
function render() { aim(); renderer.render(scene, camera); }

// ── 캡처 도구용: 칸들을 한 장으로 ──
/** o: {w, h, cols, type:'image/png'|'image/webp', quality, tiles:[{clip, t, yaw, pitch, dist, ty, tz, label, sub, hi, marks:'auto'|'always'|'off'}]} → {url, notes} */
api.sheet = async (o) => {
  const W = o.w, H = o.h, C = Math.min(o.cols, o.tiles.length), rows = Math.ceil(o.tiles.length / C);
  size(W, H);
  const out = document.createElement('canvas'); out.width = C * W; out.height = rows * H; const x = out.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, out.width, out.height);
  const notes = [], keep = { ...S };
  for (let i = 0; i < o.tiles.length; i++) {
    const t = o.tiles[i]; if (!t.clip) continue;
    Object.assign(S, { yaw: t.yaw ?? 35, pitch: t.pitch ?? 14, dist: t.dist ?? 6, ty: t.ty ?? 0.85, tz: t.tz ?? 0.25 });
    pose(t.clip, t.t); const m = t.marks === 'off' ? (showMarks(t.clip, -99), null) : showMarks(t.clip, t.t, t.marks === 'always');
    render();
    const cx = (i % C) * W, cy = Math.floor(i / C) * H; x.drawImage(cv, 0, 0, cv.width, cv.height, cx, cy, W, H);
    if (m && m.delta != null) notes.push({ clip: t.clip, ev: m.ev, t: m.t, limb: m.limb, recorded: m.p, exact: m.exact.map((v) => +v.toFixed(3)), deltaCm: +(m.delta * 100).toFixed(1) });
    if (t.hi) { x.strokeStyle = '#ff7a1a'; x.lineWidth = 3; x.strokeRect(cx + 1.5, cy + 1.5, W - 3, H - 3); }
    x.textBaseline = 'alphabetic';
    if (t.label) { x.font = '600 13px DejaVu Sans, sans-serif'; const tw = x.measureText(t.label).width; x.fillStyle = 'rgba(0,0,0,.7)'; x.fillRect(cx, cy, Math.min(W, tw + 12), 20); x.fillStyle = '#ffe9b0'; x.fillText(t.label, cx + 6, cy + 14, W - 10); }
    if (t.sub) { x.font = '11px DejaVu Sans, sans-serif'; const tw = x.measureText(t.sub).width; x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(cx, cy + H - 17, Math.min(W, tw + 10), 17); x.fillStyle = t.hi ? '#ffb070' : '#b8c6dc'; x.fillText(t.sub, cx + 5, cy + H - 5, W - 8); }
  }
  Object.assign(S, keep);
  return { url: out.toDataURL(o.type ?? 'image/png', o.quality ?? 0.86), notes, w: out.width, h: out.height };
};
api.lost = () => renderer.getContext().isContextLost();
/** 클립이 차지하는 공간 = 모든 뼈 위치의 상자 {min:[x,y,z], max:[x,y,z]} (m). 캡처 도구가 높이 뜨거나 멀리 가는 클립에 화면을 맞추는 데 쓴다 */
api.extent = (name, n = 16) => {
  const d = lib.meta(name).dur, box = new THREE.Box3(), v = new THREE.Vector3(); let sk = null;
  hero.traverse((o) => { if (o.isSkinnedMesh && !sk) sk = o.skeleton; });
  for (let i = 0; i <= n; i++) { pose(name, (d * i) / n); for (const b of sk.bones) box.expandByPoint(v.setFromMatrixPosition(b.matrixWorld)); }
  return { min: box.min.toArray(), max: box.max.toArray() };
};

// ── 사람이 볼 때 ──
function tick(dt) {
  const meta = lib.meta(S.clip); if (!meta) return;
  if (S.fixed != null) pose(S.clip, S.fixed);
  else {
    pose(S.clip, null); action.paused = !S.playing; action.timeScale = (S.useSpeed ? meta.speed ?? 1 : 1) * (S.slow ? 0.2 : 1);
    mixer.update(dt);
    if (!meta.loop && action.time >= meta.dur - 1e-4 && S.playing) { S.hold = (S.hold ?? 0) + dt; if (S.hold > 0.7) { S.hold = 0; action.reset().play(); prevT = 0; } }
    for (const e of eventsBetween(meta, prevT, action.time)) api.events.push([e, +action.time.toFixed(3)]);
    prevT = action.time;
  }
  const t = action.time; showMarks(S.clip, t);
  const pt = lib.point(S.clip);
  info.textContent = `${api.title}\n${S.clip}${meta.alias ? ' = ' + meta.alias : ''}${meta.mirror ? ' ⇋ ' + meta.mirror : ''}${meta.fallback ? ' (아직 사지 않아 대신 트는 클립)' : ''} · ${meta.g} · ${meta.dur.toFixed(2)}초 × ${(meta.speed ?? 1).toFixed(2)}배속 · ${meta.loop ? '순환' : '한 번'} · t ${t.toFixed(2)}\n이벤트 ${(meta.ev ?? []).map((e) => e[1] + '@' + e[0]).join(' ') || '없음'}${meta.travel ? ' · 뺀 이동 ' + meta.travel.join(', ') + ' m' : ''}${pt ? `\n접촉점 ${pt.ev}@${pt.t}초 ${pt.limb} (${pt.p.join(', ')}) m` : ''}\n${meta.use ?? ''}`;
  if (S.auto) S.yaw += dt * 40;
  const w = cv.clientWidth, h = cv.clientHeight; if (cv.width !== w || cv.height !== h) size(w, h);
  render();
}

async function main() {
  setup();
  const url = q.get('glb') ?? '../../assets/heroes/yi_sunsin.glb', base = q.get('lib') ?? '../../assets/clips/';
  const gltf = await new GLTFLoader().loadAsync(url);
  hero = gltf.scene; scene.add(hero);
  let tris = 0, bones = 0; hero.traverse((o) => { if (o.isSkinnedMesh) { o.frustumCulled = false; bones = o.skeleton.bones.length; tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; } });
  mixer = new THREE.AnimationMixer(hero);
  lib = createAnimLib(THREE, { base }); await lib.load();
  const names = lib.names();
  api.title = `${url.split('/').pop()} · 뼈 ${bones} · 삼각형 ${tris} · 클립 ${names.length}개 (${lib.index.groups.map((g) => g.g + ' ' + g.clips).join(' · ')}) · 골반 비 ${lib.scaleOf(hero).toFixed(3)}`;
  api.info = { bones, tris, scale: lib.scaleOf(hero), groups: lib.index.groups.map((g) => g.g), clips: Object.fromEntries(names.map((n) => { const m = lib.meta(n); return [n, { g: m.g, dur: m.dur, loop: !!m.loop, speed: m.speed ?? 1, ev: m.ev ?? [], pts: m.pts ?? [], alias: m.alias ?? null, mirror: m.mirror ?? null, fallback: !!m.fallback }]; })) };
  if (!lib.has(S.clip)) S.clip = names[0];
  // 단추
  const row = (label) => { const r = document.createElement('div'); r.className = 'row'; const b = document.createElement('b'); b.textContent = label; r.appendChild(b); ui.appendChild(r); return r; };
  const btn = (r, label, fn, on) => { const b = document.createElement('button'); b.textContent = label; b.onclick = () => { fn(); sync(); }; b._on = on; r.appendChild(b); return b; };
  const sync = () => { for (const b of ui.querySelectorAll('button')) b.classList.toggle('on', !!b._on?.()); };
  const seen = []; for (const n of names) { const g = lib.meta(n).g; if (!seen.includes(g)) seen.push(g); }
  for (const g of seen) { const r = row(g); for (const n of lib.names(g)) { const b = btn(r, n, () => { S.clip = n; S.fixed = null; S.playing = true; }, () => S.clip === n); if (lib.meta(n).fallback) { b.style.opacity = '0.55'; b.title = '아직 사지 않음 — ' + (lib.meta(n).alias ?? lib.meta(n).mirror) + ' 로 대신'; } } }
  const r = row('보기');
  btn(r, '멈춤/재생', () => { S.playing = !S.playing; }, () => !S.playing);
  btn(r, '접촉 순간', () => { const p = lib.point(S.clip); if (p) S.fixed = S.fixed == null ? p.t : null; }, () => S.fixed != null);
  btn(r, '느리게', () => { S.slow = !S.slow; }, () => S.slow);
  btn(r, '권장 배속', () => { S.useSpeed = !S.useSpeed; }, () => S.useSpeed);
  btn(r, '돌리기', () => { S.auto = !S.auto; }, () => S.auto);
  btn(r, '옆에서', () => { S.yaw = S.yaw === -90 ? 35 : -90; S.pitch = S.yaw === -90 ? 4 : 14; }, () => S.yaw === -90);
  btn(r, '접촉점 표시', () => { S.marker = !S.marker; }, () => S.marker);
  ui.prepend(r);   // 보기 단추 줄을 맨 위에
  sync();
  let drag = null;
  cv.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, yaw: S.yaw, pitch: S.pitch }; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', (e) => { if (!drag) return; S.yaw = drag.yaw - (e.clientX - drag.x) * 0.5; S.pitch = Math.max(-5, Math.min(85, drag.pitch + (e.clientY - drag.y) * 0.3)); });
  cv.addEventListener('pointerup', () => { drag = null; });
  cv.addEventListener('wheel', (e) => { S.dist = Math.max(2, Math.min(20, S.dist * (e.deltaY > 0 ? 1.1 : 0.9))); });
  pose(S.clip, S.fixed ?? 0);
  api.ready = true;
  let last = performance.now();
  const loop = (now) => { const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; if (!api.hold) tick(dt); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
}
main().catch((e) => { api.error = String(e?.stack ?? e?.message ?? e); info.textContent = '열지 못했습니다: ' + api.error; console.error(e); });
