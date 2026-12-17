// 풍운축구 animlib — 브라우저 적재 시험 (tools/animlib/loadtest.html 이 싣고, loadtest.mjs 가 Playwright 로 돌린다)
// 게임과 같은 길로: src/gfx/animlib.js → 모든 묶음 load() → 영웅 GLB 에 리타깃 → THREE.AnimationMixer 로 처음부터 끝까지 재생.
// 표본마다 (1/30 초): 뼈 행렬 · 상자에 NaN 이 없는가, 스킨을 입힌 메시의 상자가 터지지 않았는가, 발 · 손 · 골반 관절이 땅 밑으로 꺼지지 않았는가.
// 순환 클립은 이음매를 넘겨 1.5바퀴 돌려 이음매에서 관절이 튀는지(pop) 본다.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createAnimLib } from '../../src/gfx/animlib.js';

const q = new URLSearchParams(location.search);
const api = (window.__lt = { ready: false, error: null, result: null });
const out = document.getElementById('out');
const LIMITS = { hMin: 0.5, hMax: 3.2, low: -0.08, step: 1 / 30 };
const LOW_BONES = ['hips', 'footL', 'footR', 'toeL', 'toeR', 'handL', 'handR'];

async function main() {
  const url = q.get('glb') ?? '../../assets/heroes/yi_sunsin.glb', base = q.get('lib') ?? '../../assets/clips/';
  const gltf = await new GLTFLoader().loadAsync(url);
  const hero = gltf.scene; const scene = new THREE.Scene(); scene.add(hero);
  const meshes = []; hero.traverse((o) => { if (o.isSkinnedMesh) meshes.push(o); });
  if (!meshes.length) throw new Error('영웅에 SkinnedMesh 가 없습니다');
  const lib = createAnimLib(THREE, { base });
  await lib.load();                                   // 묶음 전부
  const groups = lib.index.groups.map((g) => g.g), names = lib.names();
  const notLoaded = names.filter((n) => !lib.loaded(n));
  const mixer = new THREE.AnimationMixer(hero);
  const rig = lib._debug.rigOf(hero), bone = (k) => (rig.bones[k] ? hero.getObjectByName(rig.bones[k].name) : null);
  const lows = LOW_BONES.map((k) => [k, bone(k)]).filter(([, b]) => b), track = ['hips', 'head', 'handL', 'handR', 'footL', 'footR'].map((k) => bone(k)).filter(Boolean);
  const v = new THREE.Vector3(), box = new THREE.Box3(), b1 = new THREE.Box3();
  const restHip = rig.hipY;
  const clips = [];
  for (const name of names) {
    const meta = lib.meta(name), r = { n: name, g: meta.g, dur: meta.dur, loop: !!meta.loop, samples: 0, problems: [], hMin: 1e9, hMax: -1e9, top: -1e9, low: 1e9, lowBone: null, lowT: 0, meshLow: 1e9, maxStep: 0, wrapStep: 0 };
    try {
      mixer.stopAllAction();
      const act = lib.action(mixer, name, hero); act.timeScale = 1; act.reset().play();
      if (!(meta.dur > 0)) r.problems.push('길이가 0 이하');
      const total = meta.loop ? meta.dur * 1.5 : meta.dur, steps = Math.ceil(total / LIMITS.step - 1e-6);
      let prev = null, bad = 0;
      for (let i = 0; i <= steps; i++) {
        mixer.update(i === 0 ? 0 : LIMITS.step); hero.updateMatrixWorld(true);
        const t = Math.min(total, i * LIMITS.step);
        // NaN: 뼈 행렬
        for (const m of meshes) for (const b of m.skeleton.bones) { const e = b.matrixWorld.elements; for (let k = 0; k < 16; k++) if (!Number.isFinite(e[k])) { bad++; break; } }
        // 스킨을 입힌 메시의 상자
        box.makeEmpty(); for (const m of meshes) { m.computeBoundingBox(); b1.copy(m.boundingBox).applyMatrix4(m.matrixWorld); box.union(b1); }
        const sz = box.getSize(v), h = sz.y, wide = Math.max(sz.x, sz.z);
        if (![box.min.x, box.min.y, box.min.z, box.max.x, box.max.y, box.max.z].every(Number.isFinite)) { bad++; continue; }
        const hipY = track[0].getWorldPosition(v).y, lying = hipY < restHip * 0.45;
        r.hMin = Math.min(r.hMin, h); r.hMax = Math.max(r.hMax, h); r.top = Math.max(r.top, box.max.y); r.meshLow = Math.min(r.meshLow, box.min.y);
        if (h > LIMITS.hMax || wide > LIMITS.hMax) r.problems.push(`t=${t.toFixed(2)} 상자가 터짐 (높이 ${h.toFixed(2)} · 너비 ${wide.toFixed(2)} m)`);
        else if (h < LIMITS.hMin && !(lying && wide >= LIMITS.hMin)) r.problems.push(`t=${t.toFixed(2)} 상자 높이 ${h.toFixed(2)} m < ${LIMITS.hMin} (누운 자세도 아님: 골반 ${hipY.toFixed(2)} m)`);
        // 발 · 손 · 골반 관절의 높이
        for (const [k, b] of lows) { const y = b.getWorldPosition(v).y; if (y < r.low) { r.low = y; r.lowBone = k; r.lowT = t; } }
        // 프레임 사이 관절 이동 (이음매에서 튀는가)
        const cur = track.map((b) => b.getWorldPosition(new THREE.Vector3()));
        if (prev) { let d = 0; for (let k = 0; k < cur.length; k++) d = Math.max(d, cur[k].distanceTo(prev[k])); const wrapped = meta.loop && Math.floor((i * LIMITS.step) / meta.dur) > Math.floor(((i - 1) * LIMITS.step) / meta.dur); if (wrapped) r.wrapStep = Math.max(r.wrapStep, d); else r.maxStep = Math.max(r.maxStep, d); }
        prev = cur; r.samples++;
      }
      if (bad) r.problems.push(`NaN/Inf ${bad}건`);
      if (r.low < LIMITS.low) r.problems.push(`${r.lowBone} 관절이 땅 밑 ${r.low.toFixed(3)} m (t=${r.lowT.toFixed(2)})`);
      if (!meta.loop && Math.abs(act.time - meta.dur) > 0.05) r.problems.push(`끝까지 재생되지 않음 (시각 ${act.time.toFixed(2)} / ${meta.dur})`);
      if (meta.loop && r.wrapStep > Math.max(0.05, r.maxStep * 2.5)) r.problems.push(`순환 이음매에서 튐: ${(r.wrapStep * 100).toFixed(1)} cm (클립 안 최대 ${(r.maxStep * 100).toFixed(1)} cm/프레임)`);
      // 접촉점: 이 영웅의 뼈로 다시 잰 자리가 유한한가
      for (const [i, p] of (meta.pts ?? []).entries()) { const ex = lib.pointOn(hero, name, p.ev, (meta.pts ?? []).filter((x) => x.ev === p.ev).indexOf(p)); if (!ex || ![ex.p.x, ex.p.y, ex.p.z].every(Number.isFinite)) r.problems.push(`pointOn(${p.ev}#${i}) 이 유한하지 않음`);
        // 접촉 방향: 로더가 이 영웅의 몸으로 다시 잰 방향(뺀 이동의 속도 rv 를 더한 세계 기준)이 index.json 의 dir 과 35° 안에서 맞아야 한다 (느린 점 < 1.5 m/s 는 방향이 흔들려서 뺀다)
        else if (p.dir && ex.dir && (p.spd ?? 0) >= 1.5) { const d = ex.dir.x * p.dir[0] + ex.dir.y * p.dir[1] + ex.dir.z * p.dir[2], ang = (Math.acos(Math.max(-1, Math.min(1, d))) * 180) / Math.PI; r.dirErr = Math.max(r.dirErr ?? 0, +ang.toFixed(1)); if (!(ang <= 35)) r.problems.push(`pointOn(${p.ev}#${i}) 의 방향이 index 와 ${ang.toFixed(0)}° 다름`); } }
      mixer.uncacheAction(act.getClip());
    } catch (e) { r.problems.push('예외: ' + String(e?.message ?? e)); }
    for (const k of ['hMin', 'hMax', 'top', 'low', 'meshLow', 'maxStep', 'wrapStep']) r[k] = Number.isFinite(r[k]) ? +r[k].toFixed(3) : null;
    clips.push(r);
  }
  api.result = { glb: url, groups, names: names.length, notLoaded, limits: LIMITS, restHip: +restHip.toFixed(3), clips };
  out.textContent = `clips ${names.length} · problems ${clips.reduce((a, c) => a + c.problems.length, 0)}`;
  api.ready = true;
}
main().catch((e) => { api.error = String(e?.stack ?? e?.message ?? e); out.textContent = 'ERROR ' + api.error; console.error(e); });
