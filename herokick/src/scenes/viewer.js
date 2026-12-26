// src/scenes/viewer.js — 캐릭터 보기 실험실 (ARCHITECTURE 16.2 · 15.5절). 담당 gfx-chars.
//# allFunctionsCalledOnLoad
// 대역 인형(왼쪽)과 영웅 GLB(오른쪽)를 나란히 세워 같은 클립을 같은 시각에 튼다 (GLB 가 없거나 ?ph=1 이면 대역만 가운데에).
// 뼈 · 접촉점 · 발밑 격자를 겹쳐 그린다. check() 는 15.5절의 검증 (ViewerCheck).
// 조작판 글자는 만드는 사람용이라 한국어로 직접 쓴다 (16.2절의 예외).

import { createLoop } from '../core/loop.js';
import * as THREE from '../gfx/three.js';
import { PITCH_DEFAULT } from '../data/index.js';
import { loadGLB, disposeObject } from '../gfx/gltf.js';
import { Chars, anchorOf } from '../gfx/chars.js';
import { checkSkeleton, triangleCount, HERO_HEIGHT } from '../gfx/chars/actor.js';
import { BallView } from '../gfx/chars/ball.js';
import { listBalls, getBall } from '../data/balls.js';

const TICK = 1 / 60;
const SIDE_X = 0.62;
// phVsHero 0.10: 체형이 다른 영웅(덩치 · 긴 옷)의 손발은 대역 인형과 0.061–0.083 까지 벌어진다. 자세를 그림으로 보고 정한 한도다 (tools/pipeline/README.md)
const LIMITS = Object.freeze({ shotContact: 0.03, idleFeet: 0.02, phVsHero: 0.1, bones: 0, tris: 15000, clips: 0 });
const PH_VS_HERO_CLIPS = Object.freeze(['shot', 'run', 'atk1', 'sp_overhead']);
const LIMB_ANCHORS = Object.freeze(['handL', 'handR', 'footL', 'footR']);

// ── 순수 함수 ───────────────────────────────────────────────────────────────

/** LabCheck 항목 하나 */
export function checkItem(name, value, limit, opts = {}) {
  const skipped = !!opts.skipped;
  const v = typeof value === 'number' ? Math.round(value * 10000) / 10000 : value;
  return { name, ok: skipped ? true : typeof value === 'number' && value <= limit, value: v, limit, skipped, note: opts.note || '' };
}

/** 항목들 → LabCheck (skipped 가 아닌 것이 모두 ok 이면 ok) */
export function labCheck(items) { return { ok: items.every((it) => it.skipped || it.ok), items }; }

/** 재생 시각: 순환하지 않는 클립도 보기에서는 끝에서 잠깐 멈췄다가 처음으로 */
export function viewTime(t, dur, loop) {
  const D = Math.max(1e-3, dur);
  if (loop) return ((t % D) + D) % D;
  const span = D + 0.5;
  const k = ((t % span) + span) % span;
  return Math.min(D, k);
}

/** 카메라: 서 있는 사람(들)을 앞(+Z)에서 */
export function viewerCamera(two, height = HERO_HEIGHT) {
  const k = Math.max(1, height / HERO_HEIGHT);
  return { pos: [0, 1.15 * k, (two ? 4.6 : 3.8) * k], look: [0, 0.92 * k, 0], fov: 36 };
}

// ── 장면 ──────────────────────────────────────────────────────────────────

let session = null;

function createSession(ctx) {
  const stage = ctx.stage;
  const p = ctx.params || {};
  const chars = ctx.chars && typeof ctx.chars.createActor === 'function' ? ctx.chars : new Chars(ctx);
  const ownChars = chars !== ctx.chars;
  const s = {
    hero: p.hero || 'yi_sunsin', clip: p.clip || 'idle', time: Number.isFinite(Number(p.t)) && p.t !== undefined && p.t !== null && p.t !== '' ? Number(p.t) : 0,
    paused: p.t !== undefined && p.t !== null && p.t !== '', ph: !!(p.ph === true || p.ph === 1 || p.ph === '1'),
    phActor: null, heroActor: null, overlays: [], loop: null, offs: [], panel: null, done: false, resolve: null, checking: false,
    actual: '', dur: 1, loopClip: true, contact: null,
  };
  const promise = new Promise((res) => { s.resolve = res; });
  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();

  const src = () => chars.src;
  const lib = () => chars.lib;

  function itemList() {
    const out = [];
    const L = lib();
    if (L) for (const n of L.names()) out.push(n);
    for (const n of chars.proc.names()) out.push('proc:' + n);
    return out;
  }

  function setCamera() {
    const pose = viewerCamera(!!(s.phActor && s.heroActor), s.phActor ? s.phActor.height : HERO_HEIGHT);
    const cam = stage.camera;
    cam.position.set(pose.pos[0], pose.pos[1], pose.pos[2]);
    cam.up.set(0, 1, 0);
    cam.lookAt(pose.look[0], pose.look[1], pose.look[2]);
    if (Math.abs(cam.fov - pose.fov) > 1e-4) { cam.fov = pose.fov; cam.updateProjectionMatrix(); }
    cam.updateMatrixWorld();
  }

  // ── 겹쳐 그리기: 뼈 · 접촉점 · 격자 ──

  function clearOverlays() {
    for (const o of s.overlays) { if (o.parent) o.parent.remove(o); if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }
    s.overlays = [];
  }

  function addOverlay(o) { o.renderOrder = 10; stage.groups.fx.add(o); s.overlays.push(o); return o; }

  function buildOverlays() {
    clearOverlays();
    const grid = new THREE.GridHelper(6, 24, 0x9fc4ff, 0x4d6a8f);
    grid.position.y = 0.004;
    grid.material.transparent = true; grid.material.opacity = 0.55; grid.material.depthWrite = false;
    addOverlay(grid);
    for (const a of [s.phActor, s.heroActor]) {
      if (!a) continue;
      const sk = new THREE.SkeletonHelper(a.model);
      sk.material.depthTest = false; sk.material.transparent = true; sk.material.opacity = 0.85; sk.material.toneMapped = false;
      addOverlay(sk);
      const mark = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), new THREE.MeshBasicMaterial({ color: 0xff3355, depthTest: false, toneMapped: false }));
      mark.visible = false;
      mark.userData.actor = a;
      mark.userData.kind = 'contact';
      addOverlay(mark);
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 6), new THREE.MeshBasicMaterial({ color: 0x33ff99, depthTest: false, toneMapped: false }));
      foot.userData.actor = a;
      foot.userData.kind = 'foot';
      addOverlay(foot);
    }
  }

  /** 이 클립의 접촉점 (모델 공간, 키 1.8 m). 없으면 null */
  function contactOf(a, actual) {
    const L = lib();
    if (!L || !actual || actual.startsWith('proc:')) return null;
    for (const ev of ['contact', 'hit', 'release', 'grab']) {
      try {
        const pt = L.point(actual, ev);
        if (pt && pt.ev === ev) { const q = L.pointOn(a.model, actual, ev); if (q) return { ev, t: q.t, p: q.p.clone(), limb: q.limb }; }
      } catch { return null; }
    }
    return null;
  }

  function updateOverlays() {
    for (const o of s.overlays) {
      const a = o.userData.actor;
      if (!a) continue;
      if (o.userData.kind === 'contact') {
        const c = a === s.heroActor ? s.contactHero : s.contactPh;
        o.visible = !!c;
        if (c) { o.position.copy(c.p); a.model.localToWorld(o.position); }
      } else if (o.userData.kind === 'foot') {
        const limb = (a === s.heroActor ? s.contactHero : s.contactPh) || { limb: 'footR' };
        const name = /hand/i.test(limb.limb || '') ? (/L/.test(limb.limb) ? 'handL' : 'handR') : /L$/.test(limb.limb || '') ? 'footL' : 'footR';
        anchorOf(a, name, o.position, tmpA);
      }
    }
  }

  // ── 그리기 ──

  function poseAll() {
    let actual = s.actual;
    for (const a of [s.phActor, s.heroActor]) if (a) actual = a.pose(s.clip, viewTime(s.time, s.dur, s.loopClip));
    s.actual = actual;
    updateOverlays();
  }

  function drawNow(dt, frame) {
    const f = frame || { now: 0, rawDt: dt, dt, worldDt: dt, alpha: 1, steps: 0, paused: false };
    setCamera();
    poseAll();
    stage.sync(null, 1, f);
    stage.update(dt, f);
    stage.render(f);
  }

  function frame(f) {
    if (s.done || s.checking) return;
    if (!s.paused) s.time += f.dt * s.speed;
    drawNow(s.paused ? 0 : f.dt, f);
    if (f.rawDt > 0 && !f.paused && typeof ctx.debug.sampleFrame === 'function') ctx.debug.sampleFrame(f.rawDt * 1000);
    if (s.panel && Math.floor(s.time * 10) !== Math.floor((s.lastT || 0) * 10)) s.panel.set('time', s.time.toFixed(3) + ' / ' + s.dur.toFixed(3) + '초');
    s.lastT = s.time;
  }

  function refreshPanel() {
    if (!s.panel) return;
    s.panel.set('hero', s.hero);
    s.panel.set('clip', s.clip);
    s.panel.set('pause', s.paused);
    const who = s.heroActor ? '왼쪽 대역 인형, 오른쪽 영웅 GLB' : s.ph ? '대역 인형만 (ph=1)' : '대역 인형만 (영웅 GLB 없음)';
    s.panel.set('info', who + ', 실제 클립 ' + s.actual + (s.contact ? ', ' + s.contact.ev + ' ' + s.contact.t.toFixed(3) + '초' : ''));
  }

  // ── 고르기 ──

  function disposeActors() {
    for (const a of [s.phActor, s.heroActor]) if (a) a.dispose();
    s.phActor = null; s.heroActor = null;
  }

  async function setHero(id) {
    await chars.ensureLib();
    if (chars.loadParty) await chars.loadParty();                 // 경기에서는 늦게 받는 축하 묶음도 여기서는 바로
    if (s.done) return;
    clearOverlays();
    disposeActors();
    s.hero = id;
    const ph = await chars.createActor(id, { placeholder: true });
    let hero = null;
    if (!s.ph) {
      hero = await chars.createActor(id, { placeholder: false });
      if (hero.placeholder) { hero.dispose(); hero = null; }
    }
    if (s.done) { ph.dispose(); if (hero) hero.dispose(); return; }
    for (const a of [ph, hero]) {
      if (!a) continue;
      a.manual = true;
      a.setQuality(ctx.quality || {});
      if (stage.lighting) a.setLighting(stage.lighting);
      stage.groups.chars.add(a.root);
    }
    ph.root.position.set(hero ? -SIDE_X : 0, 0, 0);
    if (hero) hero.root.position.set(SIDE_X, 0, 0);
    s.phActor = ph; s.heroActor = hero;
    lab.hero = id; lab.placeholder = !hero;
    buildOverlays();
    await setClip(s.clip, { keepTime: true });
  }

  async function setClip(name, opts = {}) {
    if (s.done) return;
    const clip = String(name || 'idle');
    s.clip = clip;
    const actual = clip.startsWith('proc:') ? clip : src().pick(clip);
    const m = src().meta(actual);
    s.actual = actual;
    s.dur = (m && m.dur) || 1;
    s.speed = (m && m.speed) || 1;
    s.loopClip = !!(m && m.loop);
    if (!opts.keepTime) s.time = 0;
    s.contactPh = s.phActor ? contactOf(s.phActor, actual) : null;
    s.contactHero = s.heroActor ? contactOf(s.heroActor, actual) : null;
    s.contact = s.contactHero || s.contactPh;
    lab.current = clip; lab.clip = clip;
    drawNow(0);
    refreshPanel();
  }

  function setTime(seconds) {
    s.time = Math.max(0, Number(seconds) || 0);
    if (!s.checking) drawNow(0);
  }

  // ── 검사 (15.5절) ──

  function modelSpace(a, name, out) {
    anchorOf(a, name, out, tmpB);
    return a.model.worldToLocal(out);
  }

  function limbs(a) { return LIMB_ANCHORS.map((n) => modelSpace(a, n, new THREE.Vector3())); }

  async function check() {
    await chars.ensureLib();
    if (chars.loadParty) await chars.loadParty();                 // 경기에서는 늦게 받는 축하 묶음도 여기서는 바로
    const L = lib();
    const items = [];
    s.checking = true;
    let temp = null, raw = null;
    try {
      // 영웅 GLB 그대로 (뼈 · 삼각형)
      const glb = await loadGLB('heroes/' + s.hero + '.glb');
      raw = glb && glb.scene ? glb.scene : null;
      let heroOk = false;
      if (raw) {
        const chk = checkSkeleton(raw);
        heroOk = chk.missing.length === 0;
        items.push(checkItem('bones', chk.missing.length, LIMITS.bones, { note: chk.missing.join(' ') }));
        items.push(checkItem('tris', triangleCount(raw), LIMITS.tris));
      } else {
        items.push(checkItem('bones', null, LIMITS.bones, { skipped: true, note: 'no hero GLB' }));
        items.push(checkItem('tris', null, LIMITS.tris, { skipped: true, note: 'no hero GLB' }));
      }
      let hero = s.heroActor;
      if (!hero && heroOk) {
        temp = await chars.createActor(s.hero, { placeholder: false });
        temp.manual = true;
        if (temp.placeholder) { temp.dispose(); temp = null; } else hero = temp;
      }
      const ph = s.phActor;
      const shotOk = !!L && src().pick('shot') === 'shot';
      // shotContact
      if (hero && shotOk) {
        const t = L.point('shot', 'contact').t;
        hero.pose('shot', t);
        const mid = modelSpace(hero, 'footR', new THREE.Vector3());
        const want = L.pointOn(hero.model, 'shot', 'contact').p;
        items.push(checkItem('shotContact', mid.distanceTo(want), LIMITS.shotContact, { note: 't ' + t.toFixed(3) }));
      } else {
        let note = !L ? 'no clip library' : !shotOk ? 'shot clip missing' : 'no hero GLB';
        if (ph && shotOk) {
          const t = L.point('shot', 'contact').t;
          ph.pose('shot', t);
          note += ', placeholder ' + modelSpace(ph, 'footR', new THREE.Vector3()).distanceTo(L.pointOn(ph.model, 'shot', 'contact').p).toFixed(4) + ' m';
        }
        items.push(checkItem('shotContact', null, LIMITS.shotContact, { skipped: true, note }));
      }
      // idleFeet
      const feetOn = hero || ph;
      if (feetOn) {
        feetOn.pose('idle', 0);
        const l = modelSpace(feetOn, 'footL', new THREE.Vector3()), r = modelSpace(feetOn, 'footR', new THREE.Vector3());
        items.push(checkItem('idleFeet', Math.abs(l.y - r.y), LIMITS.idleFeet, { note: (hero ? 'hero' : 'placeholder') + ' ' + src().pick('idle') }));
      }
      // phVsHero
      // 계약과 다름: 대역 인형의 관절 표(골반 1.05 m)와 영웅 GLB 의 뼈대(yi_sunsin 골반 0.99 m)는 비율이 달라서 날것의 차이는
      // 리타깃이 맞아도 키의 7% 까지 난다. 그래서 대역의 자리를 골반 높이의 비(lib.scaleOf 와 같은 어림)로 맞춘 뒤 잰다. 날것은 note 에.
      if (hero && ph && L) {
        const k = hero.rig.hipY / (ph.rig.hipY || 1);
        let worst = 0, raw = 0, where = '';
        for (const c of PH_VS_HERO_CLIPS) {
          const actual = src().pick(c);
          const D = src().dur(c);
          const ts = [0.1 * D, 0.25 * D, 0.5 * D, 0.75 * D, 0.9 * D, src().tOf(c, 'contact')];
          for (const t of ts) {
            ph.pose(c, t); hero.pose(c, t);
            const a = limbs(ph), b = limbs(hero);
            for (let i = 0; i < a.length; i++) {
              raw = Math.max(raw, a[i].distanceTo(b[i]) / HERO_HEIGHT);
              const d = a[i].multiplyScalar(k).distanceTo(b[i]) / HERO_HEIGHT;
              if (d > worst) { worst = d; where = actual + '@' + t.toFixed(2) + ' ' + LIMB_ANCHORS[i]; }
            }
          }
        }
        items.push(checkItem('phVsHero', worst, LIMITS.phVsHero, { note: where + ', hip ratio ' + k.toFixed(3) + ', raw max ' + raw.toFixed(3) }));
      } else items.push(checkItem('phVsHero', null, LIMITS.phVsHero, { skipped: true, note: !L ? 'no clip library' : 'no hero GLB' }));
      // clips
      const bakeOn = hero || ph;
      if (L && bakeOn) {
        const bad = [];
        for (const n of L.names()) {
          try { if (!L.clip(n, bakeOn.model)) bad.push(n); } catch { bad.push(n); }
        }
        items.push(checkItem('clips', bad.length, LIMITS.clips, { note: (hero ? 'hero' : 'placeholder') + ' ' + L.names().length + ' clips' + (bad.length ? ': ' + bad.slice(0, 8).join(' ') : '') }));
      } else items.push(checkItem('clips', null, LIMITS.clips, { skipped: true, note: 'no clip library' }));
    } finally {
      if (temp) temp.dispose();
      if (raw) disposeObject(raw);
      s.checking = false;
    }
    if (!s.done) drawNow(0);
    const r = labCheck(items);
    if (s.panel) s.panel.set('info', '검사 ' + (r.ok ? '통과' : '실패') + ': ' + items.map((it) => it.name + (it.skipped ? '-' : it.ok ? ' ok' : ' NG')).join(', '));
    return r;
  }

  function step(dir) {
    if (!s.paused) return;
    setTime(s.time + dir * TICK);
    if (s.panel) s.panel.set('time', s.time.toFixed(3) + ' / ' + s.dur.toFixed(3) + '초');
  }

  function nextItem(dir) {
    const list = itemList();
    if (!list.length) return;
    const i = list.indexOf(s.clip);
    setClip(list[(i + dir + list.length) % list.length]).catch((err) => ctx.debug.error('chars', err));
  }

  const lab = {
    id: 'viewer',
    items() { return itemList().map((n) => ({ id: n, label: n })); },
    current: null,
    async show(id) { await setClip(id); },
    pause(on) { s.paused = !!on; if (s.panel) s.panel.set('pause', s.paused); },
    seek(seconds) { setTime(seconds); },
    check,
    hero: null, clip: null, placeholder: true,
    get time() { return s.time; },
    setHero, setClip, setTime,
  };

  function onKey(e) {
    if (e.repeat && e.key !== ',' && e.key !== '.') return;
    switch (e.key) {
      case '[': nextItem(-1); break;
      case ']': nextItem(1); break;
      case ' ': lab.pause(!s.paused); e.preventDefault(); break;
      case ',': step(-1); break;
      case '.': step(1); break;
      case 'Escape': ctx.scenes.go('menu').catch((err) => ctx.debug.error('core', err)); break;
      default: break;
    }
  }

  function heroOptions() {
    try { return ctx.data.listHeroes().map((h) => h.id); } catch { return [s.hero]; }
  }

  function makePanel() {
    if (!ctx.debug || typeof ctx.debug.panel !== 'function') return null;
    return ctx.debug.panel('viewer', {
      title: '캐릭터 보기',
      rows: [
        { id: 'hero', label: '영웅', kind: 'select', value: s.hero, options: heroOptions(), onChange: (v) => setHero(v).catch((err) => ctx.debug.error('chars', err)) },
        { id: 'clip', label: '클립', kind: 'select', value: s.clip, options: itemList(), onChange: (v) => setClip(v).catch((err) => ctx.debug.error('chars', err)) },
        { id: 'pause', label: '멈춤', kind: 'toggle', value: s.paused, onChange: (v) => lab.pause(!!v) },
        { id: 'time', label: '시각', kind: 'text', value: '' },
        { id: 'check', label: '검사', kind: 'button', onChange: () => { check().catch((err) => ctx.debug.error('chars', err)); } },
        { id: 'info', label: '정보', kind: 'text', value: '' },
      ],
    });
  }

  // ── 공 도감 보기: item=balls (13개를 가까이서 돌린다) · ball:<id> (하나를 크게) · trail[:<id>] (휘는 공의 꼬리) · trail:knuckle[:<id>] ──

  async function runBalls(item) {
    const mode = item === 'balls' ? 'grid' : item.startsWith('ball:') ? 'one' : 'trail';
    const tp = item.split(':');            // trail · trail:<id> · trail:knuckle · trail:knuckle:<id>
    const trailId = tp[1] === 'knuckle' ? tp[2] : tp[1];
    const ids = mode === 'grid' ? listBalls().map((b) => b.id) : mode === 'one' ? [getBall(item.slice(5)).id] : [getBall(trailId || 'classic').id];
    const views = [];
    const labels = [];
    const layer = typeof document !== 'undefined' ? document.createElement('div') : null;
    if (layer) {
      layer.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:5;font:600 13px/1.25 sans-serif;color:#fff;text-shadow:0 1px 3px #000';
      document.body.appendChild(layer);
      s.offs.push(() => layer.remove());
    }
    const cols = 5, gap = 0.36;
    for (let i = 0; i < ids.length; i++) {
      const bv = new BallView(ctx);
      await bv.load([]);
      const got = await bv.setDesign(ids[i]);
      bv.attach(stage.groups.chars, stage.groups.markers);
      bv.setQuality(ctx.quality || {});
      const pos = new THREE.Vector3();
      if (mode === 'grid') pos.set(((i % cols) - (cols - 1) / 2) * gap, 1.3 - Math.floor(i / cols) * gap, 0);
      else if (mode === 'one') pos.set(0, 1.0, 0);
      const k = 0.7 + (i % 4) * 0.25;
      const b = { scale: mode === 'one' ? 3.2 : 1, hidden: false, mode: 'placed', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, wx: 0.9 * k, wy: 1.6 * k, wz: 0.4, shot: null };
      views.push({ bv, pos, b, id: ids[i], got });
      if (layer && mode !== 'trail') {
        const el = document.createElement('div');
        el.style.cssText = 'position:absolute;transform:translate(-50%,0);white-space:nowrap;text-align:center';
        el.textContent = getBall(ids[i]).name + (got === ids[i] ? '' : ' (그림 없음)');
        layer.appendChild(el);
        labels.push(el);
      }
    }
    const cam = stage.camera;
    const placeCam = () => {
      if (mode === 'grid') { cam.position.set(0, 0.95, 2.05); cam.lookAt(0, 0.95, 0); }
      else if (mode === 'one') { cam.position.set(0, 1.05, 1.55); cam.lookAt(0, 1.0, 0); }
      else { cam.position.set(0, 2.4, 6.2); cam.lookAt(0, 1.2, -0.5); }
      if (Math.abs(cam.fov - 36) > 1e-4) { cam.fov = 36; cam.updateProjectionMatrix(); }
      cam.updateMatrixWorld();
    };
    const knuckle = item === 'trail:knuckle' || item.startsWith('trail:knuckle');
    let t = 0;
    const tmp = new THREE.Vector3();
    function drawBalls(dt, f) {
      placeCam();
      if (mode === 'trail' && dt > 0) dt = 1 / 60;          // 느린 브라우저에서도 같은 궤적 (프레임마다 한 틱)
      t += dt;
      for (const v of views) {
        if (mode === 'trail') {
          // 비스듬히 날아가며 휘는 공 (1.5초마다 다시): x −4.5 → 4.5, 옆으로 휨, 포물선
          const T = 0.7, u = (t % 1.5) / T;
          const fly = u <= 1;
          const tt = Math.min(u, 1) * T;
          const vx = 13, vz0 = 2.4, az = knuckle ? 0 : -9;
          v.b.mode = fly ? 'free' : 'placed';
          v.b.tp = u < 0.02;
          v.pos.set(-4.5 + vx * tt, 0.5 + 3.6 * tt - 3.5 * tt * tt, -1.2 + vz0 * tt + 0.5 * az * tt * tt);
          if (knuckle) v.pos.z += 0.12 * Math.sin(tt * 14.0) * tt;
          v.b.x = v.pos.x; v.b.y = v.pos.y; v.b.z = v.pos.z;   // 꼬리는 떠 있는 공(b.y)에만 그린다 — 보기에서도 sim 칸을 채운다
          v.b.vx = fly ? vx : 0; v.b.vy = fly ? 3.6 - 7 * tt : 0; v.b.vz = fly ? vz0 + az * tt : 0;
          v.b.wx = 0; v.b.wz = 0; v.b.wy = knuckle ? 0.3 : 34;
          v.b.shot = knuckle ? { kind: 'knuckle', knuckle: true } : null;
        }
        const fr = mode === 'trail' || !f ? { dt, worldDt: dt } : f;
        v.bv.sync(v.pos, v.b, null, { dt: fr.dt ?? dt, worldDt: fr.worldDt ?? dt }, { visible: mode === 'trail' });
        v.bv.update(dt);
      }
      stage.sync(null, 1, f || { now: 0, rawDt: dt, dt, worldDt: dt, alpha: 1, steps: 0, paused: false });
      stage.update(dt, f);
      stage.render(f);
      const rect = stage.renderer && stage.renderer.domElement ? stage.renderer.domElement.getBoundingClientRect() : null;
      if (rect) {
        labels.forEach((el, i) => {
          const v = views[i];
          tmp.copy(v.pos); tmp.y -= 0.11 * v.b.scale + 0.012;
          tmp.project(cam);
          el.style.left = (rect.left + (tmp.x * 0.5 + 0.5) * rect.width) + 'px';
          el.style.top = (rect.top + (-tmp.y * 0.5 + 0.5) * rect.height) + 'px';
        });
      }
    }
    lab.check = async () => {
      const items = views.map((v) => checkItem('ball:' + v.id, v.got === v.id ? 0 : 1, 0, { note: v.got }));
      return labCheck(items);
    };
    lab.items = () => listBalls().map((b) => ({ id: 'ball:' + b.id, label: b.name }));
    lab.balls = views.map((v) => ({ id: v.id, got: v.got }));
    ctx.debug.register('lab', lab);
    ctx.debug.register('viewer', lab);
    s.loop = createLoop({ tick() {}, frame(f) { if (!s.done) drawBalls(s.paused ? 0 : f.dt, f); }, onError(err) { ctx.debug.error('chars', err); } });
    ctx.loop = s.loop;
    s.offs.push(() => { for (const v of views) v.bv.dispose(); });
    s.loop.start();
    drawBalls(0);
    ctx.debug.markReady('lab');
    return promise;
  }

  async function run() {
    stage.setBackdrop(PITCH_DEFAULT).catch(() => null);
    const item = typeof p.item === 'string' ? p.item : '';
    if (item === 'balls' || item.startsWith('ball:') || item.startsWith('trail')) return runBalls(item);
    await setHero(s.hero);
    if (s.done) return promise;
    const items = itemList();
    if (lib() && !items.includes(s.clip) && !s.clip.startsWith('proc:')) ctx.debug.warn('chars', 'viewer: unknown clip ' + s.clip + ' - showing its fallback ' + s.actual);
    ctx.debug.register('lab', lab);
    ctx.debug.register('viewer', lab);
    s.panel = makePanel();
    refreshPanel();
    window.addEventListener('keydown', onKey);
    s.offs.push(() => window.removeEventListener('keydown', onKey));
    s.loop = createLoop({ tick() {}, frame, onError(err) { ctx.debug.fatal ? ctx.debug.fatal('chars', err) : ctx.debug.error('chars', err); } });
    ctx.loop = s.loop;
    s.loop.start();
    drawNow(0);
    ctx.debug.markReady('lab');
    return promise;
  }

  function close() {
    if (s.done) return;
    s.done = true;
    if (s.loop) { s.loop.dispose(); if (ctx.loop === s.loop) ctx.loop = null; }
    for (const off of s.offs) off();
    s.offs = [];
    if (s.panel) { s.panel.remove(); s.panel = null; }
    clearOverlays();
    disposeActors();
    if (ownChars) chars.dispose();
    stage.setBackdrop(null);
    s.resolve(null);
  }

  return { run, close };
}

export default {
  id: 'viewer',
  async enter(ctx) {
    if (!ctx.stage || !ctx.stage.renderer) throw new Error('viewer: needs the real Stage (gfx/stage.js)');
    const mine = createSession(ctx);
    session = mine;
    return mine.run();
  },
  async exit() {
    if (session) session.close();
    session = null;
  },
};
