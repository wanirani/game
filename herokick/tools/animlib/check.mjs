// 풍운축구 animlib: 라이브러리 검사 (그리지 않고 숫자로). tools/animlib/README.md
//   node tools/animlib/check.mjs [영웅.glb …] [--json=결과.json] [--verbose]        (기본 영웅: assets/heroes/yi_sunsin.glb)
// 보는 것 (index.json 의 모든 줄 = 옛 71 + 새 클립 + alias + mirror + 아직 사지 않아 다른 클립으로 대신하는 줄(fallback)):
//   ① 파일: 묶음 GLB 가 있고 애니메이션 수가 index 와 같다. 클립마다 길이가 맞고, 이벤트 · 접촉점 시각이 클립 안에 있다. alias · mirror 의 대상이 있다
//   ② 자료: NaN 없음 · 저장된 쿼터니언의 길이 1 (±0.002) · 순환 클립의 처음과 끝이 같다 · 뼈 범위(클립이 움직이는 뼈가 모두 영웅에게 있고, 영웅에게 정규 뼈 22개가 다 있다)
//   ③ 거울상: 두 번 뒤집으면 원래와 같다(오차 0) · 뒤집은 자세의 관절 자리가 원래 자세를 x → −x 로 비춘 것과 같다(쉬는 자세의 좌우 차이만큼만 다름)
//   ④ 영웅마다 모든 클립을 30fps 로 틀어: 뼈 행렬에 NaN 없음 · 발 디딤 이벤트(footL/footR/land) 순간에 그 발의 메시(가장 낮은 정점)가 땅 아래로 5 cm 넘게 내려가지 않음
//      (서서 디딘 발 = 그 순간 골반이 쉬는 높이의 절반 위. 눕거나 구르는 자세에서 발이 바닥을 치는 순간은 10 cm 까지 — 5 cm 를 넘으면 "살펴볼 것"에 적는다)
//   ⑤ 런타임 로더(src/gfx/animlib.js)를 three 와 함께 node 에서 그대로 돌려: 로더가 만든 THREE.AnimationClip 을 AnimationMixer 로 튼 뼈 자리가
//      기준 구현(tools/pipeline/lib/skel.js)과 같다 (≤ 3 mm) · pointOn() 이 그 순간 실제 부위 자리와 같다 (≤ 3 mm) · 역바인드 행렬에서 얻은 쉬는 자세 = 노드의 쉬는 자세
// 끝에 한 줄 요약. 문제가 있으면 종료 코드 1. "살펴볼 것"은 실패가 아니다.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import * as C from './core.mjs';

const { args, opt } = C.opts();
const heroes = args.length ? args.map((a) => path.resolve(a)) : [C.DIRS.hero];
const DIR = C.DIRS.clips, index = C.readJSON(path.join(DIR, 'index.json'));
const problems = [], notes = [], info = [];
const P = (s) => problems.push(s), N = (s) => notes.push(s);

// ── ① 파일 ──
const groups = {}, raw = {};   // raw[이름] = skel.js 정규 클립 (묶음 GLB 에서)
let total = fs.statSync(path.join(DIR, 'index.json')).size;
for (const g of index.groups) {
  const f = path.join(DIR, g.file);
  if (!fs.existsSync(f)) { P(`${g.file}: 파일이 없음`); continue; }
  total += fs.statSync(f).size;
  const G = C.readGroup(f); groups[g.g] = G;
  if (G.model.anims.length !== g.clips) P(`${g.file}: 애니메이션 ${G.model.anims.length}개 ≠ index ${g.clips}개`);
  if (fs.statSync(f).size !== g.bytes) P(`${g.file}: 크기 ${fs.statSync(f).size} ≠ index ${g.bytes}`);
  Object.assign(raw, G.clips);
  // ② 저장된 쿼터니언의 길이
  const gl = C.readGLB(f); let worst = 0;
  for (const a of gl.json.animations) for (const ch of a.channels) {
    if (ch.target.path !== 'rotation') continue;
    const acc = gl.json.accessors[a.samplers[ch.sampler].output], bv = gl.json.bufferViews[acc.bufferView], dv = new DataView(gl.bin.buffer, gl.bin.byteOffset + (bv.byteOffset ?? 0) + (acc.byteOffset ?? 0));
    for (let i = 0; i < acc.count; i++) { let s = 0; for (let c = 0; c < 4; c++) { const v = acc.componentType === 5126 ? dv.getFloat32(i * 16 + c * 4, true) : dv.getInt16(i * 8 + c * 2, true) / 32767; if (!Number.isFinite(v)) P(`${g.file} · ${a.name}: 회전 키에 NaN`); s += v * v; } worst = Math.max(worst, Math.abs(Math.sqrt(s) - 1)); }
  }
  if (worst > 0.002) P(`${g.file}: 저장된 쿼터니언의 길이가 1 에서 ${worst.toExponential(1)} 벗어남`);
  info.push(`${g.file} ${(fs.statSync(f).size / 1024).toFixed(0)} KB · 클립 ${G.model.anims.length} · 쿼터니언 길이 오차 ≤ ${worst.toExponential(1)}`);
}
const entries = new Map(index.clips.map((c) => [c.n, c]));
if (entries.size !== index.clips.length) P('index.json: 같은 이름의 줄이 있음');
const resolve = (name) => { let e = entries.get(name), mir = false, hops = 0; while (e && (e.alias || e.mirror) && hops++ < 8) { if (e.mirror) mir = !mir; e = entries.get(e.alias ?? e.mirror); } return e && !e.alias && !e.mirror ? { e, mir } : null; };
const metaOf = (name) => { const e = entries.get(name); return e?.alias ? { ...metaOf(e.alias), ...e } : e; };

/** 클립 이름 → 30fps 정규 프레임 (alias · mirror 를 풀어서) */
const frameCache = new Map();
function framesOf(name) {
  if (!frameCache.has(name)) { const r = resolve(name), c = r && raw[r.e.n]; frameCache.set(name, c ? (r.mir ? C.mirror(C.framesFromClip(c)) : C.framesFromClip(c)) : null); }
  return frameCache.get(name);
}

const OLD = ['locomotion', 'combat', 'reactions', 'magic', 'story', 'enemy'];
let nOld = 0, nNew = 0, nAlias = 0, nMirror = 0, nLoop = 0, nStand = 0;
for (const m of index.clips) {
  if (m.alias || m.mirror) {
    if (m.fallback) nStand++; else if (m.alias) nAlias++; else nMirror++;
    const r = resolve(m.n); if (!r) { P(`${m.n}: ${m.alias ? 'alias' : 'mirror'} 대상 '${m.alias ?? m.mirror}' 을 찾지 못함`); continue; }
    if (!raw[r.e.n]) continue;
  } else {
    if (OLD.includes(m.g)) nOld++; else nNew++;
    if (!groups[m.g]) { P(`${m.n}: 묶음 '${m.g}' 이 index.groups 에 없음`); continue; }
    if (!groups[m.g].clips[m.n]) { P(`${m.n}: ${m.g}.glb 에 없음`); continue; }
  }
  const mm = metaOf(m.n), c = raw[resolve(m.n).e.n];
  if (Math.abs(c.duration - mm.dur) > 0.02) P(`${m.n}: 길이 ${c.duration.toFixed(3)} ≠ index ${mm.dur}`);
  for (const e of mm.ev ?? []) if (!(e[0] >= 0 && e[0] <= mm.dur + 0.001)) P(`${m.n}: 이벤트 ${e[1]}@${e[0]} 가 클립 밖`);
  for (const p of mm.pts ?? []) {
    if (!(p.t >= 0 && p.t <= mm.dur + 0.001)) P(`${m.n}: 접촉점 ${p.ev}@${p.t} 가 클립 밖`);
    if (!Array.isArray(p.p) || p.p.length !== 3 || !p.p.every(Number.isFinite)) P(`${m.n}: 접촉점 ${p.ev} 의 자리가 숫자가 아님`);
    if (!(mm.ev ?? []).some((e) => e[1] === p.ev && Math.abs(e[0] - p.t) < 1e-6)) P(`${m.n}: 접촉점 ${p.ev}@${p.t} 에 맞는 이벤트가 ev 에 없음`);
  }
  // ② NaN · 순환 이음
  const F = framesOf(m.n);
  for (const key of C.KEYS) for (const v of F.rot[key]) if (!Number.isFinite(v)) { P(`${m.n}: ${key} 회전에 NaN`); break; }
  for (const v of F.root) if (!Number.isFinite(v)) { P(`${m.n}: 골반 이동에 NaN`); break; }
  if (mm.loop) {
    nLoop++; const A = new C.CPose(), B = new C.CPose(); C.sampleClip({ ...c, loop: false }, 0, A); C.sampleClip({ ...c, loop: false }, c.duration, B);
    let d = 0; for (const [k, q] of A.rot) { const p = B.rot.get(k); if (q.set && p?.set) d = Math.max(d, 1 - Math.abs(q[0] * p[0] + q[1] * p[1] + q[2] * p[2] + q[3] * p[3])); }
    const dr = Math.hypot(A.root[0] - B.root[0], A.root[1] - B.root[1], A.root[2] - B.root[2]);
    if (d > 1e-4 || dr > 2e-3) P(`${m.n}: 순환 이음 어긋남 (회전 ${d.toExponential(1)}, 골반 ${dr.toExponential(1)})`);
  }
}
if (nOld !== 71) P(`옛 클립이 ${nOld}개 (71개여야 함)`);

// ── ③ 거울상 ──
{
  let worst2 = 0, worstGeo = 0, worstName = '';
  const ref = groups[index.groups[0].g].rig;
  const J0 = (F, rig) => { const pos = []; const Pz = new C.CPose(); for (let k = 0; k < F.n; k += 3) { C.applyPose(rig, C.poseAt(F, k, Pz)); const row = {}; for (const key of C.KEYS) { const w = rig.key.get(key) * 16; row[key] = [rig.world[w + 12], rig.world[w + 13], rig.world[w + 14]]; } pos.push(row); } return pos; };
  const Pz = new C.CPose(); C.applyPose(ref, Pz.clear()); let asym = 0;
  for (const key of C.KEYS) { const a = ref.key.get(key) * 16, b = ref.key.get(C.swapLR(key)) * 16; asym = Math.max(asym, Math.hypot(ref.world[a + 12] + ref.world[b + 12], ref.world[a + 13] - ref.world[b + 13], ref.world[a + 14] - ref.world[b + 14])); }
  for (const m of index.clips) {
    const F = framesOf(m.n); if (!F) continue;
    const M1 = C.mirror(F), d = C.framesDiff(C.mirror(M1), F); worst2 = Math.max(worst2, d.rot, d.root);
    const a = J0(F, ref), b = J0(M1, ref); let g = 0;
    for (let i = 0; i < a.length; i++) for (const key of C.KEYS) { const p = a[i][key], q = b[i][C.swapLR(key)]; g = Math.max(g, Math.hypot(p[0] + q[0], p[1] - q[1], p[2] - q[2])); }
    if (g > worstGeo) { worstGeo = g; worstName = m.n; }
  }
  if (worst2 > 1e-9) P(`거울상을 두 번 하면 원래와 달라짐 (가장 큰 차이 ${worst2.toExponential(2)})`);
  if (worstGeo > Math.max(0.08, asym * 6)) P(`거울상의 관절 자리가 비춘 자리와 ${(worstGeo * 100).toFixed(1)} cm 다름 (${worstName}) — 거울상 수식이 틀렸다`);
  info.push(`거울상: 두 번 뒤집기 오차 ${worst2 === 0 ? '0 (정확히 같음)' : worst2.toExponential(2)} · 비춘 자리와의 차이 최대 ${(worstGeo * 100).toFixed(1)} cm (${worstName}; 기준 뼈대의 쉬는 자세 좌우 차이 ${(asym * 100).toFixed(1)} cm 에서 온다) · 클립 ${frameCache.size}개`);
}

// ── ④ · ⑤ 영웅마다 ──
const THREE = await import(pathToFileURL(path.join(C.HK, 'vendor/three/three.module.js')).href);
const { createAnimLib } = await import(pathToFileURL(path.join(C.HK, 'src/gfx/animlib.js')).href);
const fileFetch = async (u) => { try { const b = fs.readFileSync(u); return { ok: true, status: 200, json: async () => JSON.parse(b.toString('utf8')), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; } catch { return { ok: false, status: 404 }; } };

/** glb.js 모델 → GLTFLoader 가 만드는 것과 같은 모양의 three 객체 (뼈 · 스켈레톤 · 빈 SkinnedMesh) */
function threeHero(model) {
  const jset = new Set(model.skin.joints);
  const objs = model.nodes.map((n, i) => { const o = jset.has(i) ? new THREE.Bone() : n.mesh >= 0 ? new THREE.SkinnedMesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial()) : new THREE.Object3D(); o.name = n.name; o.position.fromArray(n.t); o.quaternion.fromArray(n.r); o.scale.fromArray(n.s); return o; });
  const root = new THREE.Group(); model.nodes.forEach((n, i) => { for (const c of n.children) objs[i].add(objs[c]); }); model.nodes.forEach((n, i) => { if (n.parent < 0) root.add(objs[i]); });
  const bones = model.skin.joints.map((j) => objs[j]), sk = new THREE.Skeleton(bones, model.skin.joints.map((_, k) => new THREE.Matrix4().fromArray(model.skin.ibm, k * 16)));
  for (const o of objs) if (o.isSkinnedMesh) o.bind(sk, new THREE.Matrix4());
  return { root, objs };
}

const perHero = [];
for (const hp of heroes) {
  const name = path.basename(hp), { model, rig } = C.loadRig(hp), Pz = new C.CPose();
  const miss = C.KEYS.filter((k) => !rig.key.has(k)); if (miss.length) P(`${name}: 정규 뼈가 없음 — ${miss.join(', ')}`);
  // 발 메시 정점 (발목 · 발볼 뼈에 절반 넘게 묶인 정점)
  const prim = model.prims[0], sk = model.skin, feet = {};
  for (const s of ['L', 'R']) { const jf = sk.joints.indexOf(rig.key.get('foot' + s)), jt = sk.joints.indexOf(rig.key.get('toe' + s)), sel = []; if (prim?.joints) for (let i = 0; i < prim.pos.length / 3; i++) { let w = 0; for (let c = 0; c < 4; c++) if (prim.joints[i * 4 + c] === jf || prim.joints[i * 4 + c] === jt) w += prim.weights[i * 4 + c]; if (w > 0.5) sel.push(i); } feet[s] = sel; }
  if (!feet.L.length || !feet.R.length) N(`${name}: 발 정점을 찾지 못해 발 높이는 뼈로 잽니다`);
  const footLow = (s) => {   // 지금 자세에서 그 발 메시의 가장 낮은 높이 (m)
    const sel = feet[s]; if (!sel.length) return Math.min(rig.world[rig.key.get('foot' + s) * 16 + 13] - 0.09, rig.world[rig.key.get('toe' + s) * 16 + 13] - 0.03);
    let lo = 1e9; for (const i of sel) { let y = 0; for (let c = 0; c < 4; c++) { const w = prim.weights[i * 4 + c]; if (!w) continue; const o = prim.joints[i * 4 + c] * 12; y += w * (rig.jm[o + 4] * prim.pos[i * 3] + rig.jm[o + 5] * prim.pos[i * 3 + 1] + rig.jm[o + 6] * prim.pos[i * 3 + 2] + rig.jm[o + 7]); } if (y < lo) lo = y; } return lo;
  };
  C.applyPose(rig, Pz.clear()); const restLow = Math.min(footLow('L'), footLow('R'));
  const ground = Number.isFinite(rig.minY) && Math.abs(rig.minY) < 0.5 ? Math.min(0, rig.minY) : 0;

  // ⑤ 런타임 로더
  const TH = threeHero(model), lib = createAnimLib(THREE, { base: DIR + path.sep, fetch: fileFetch });
  await lib.load();
  const lrig = lib._debug.rigOf(TH.root); let restRot = 0, restPos = 0;
  for (const key of C.KEYS) {   // 역바인드에서 얻은 쉬는 자세 = 노드의 쉬는 자세?
    const B = lrig.bones[key], j = rig.key.get(key); if (!B || j == null) continue;
    C.applyPose(rig, Pz.clear());
    const q = rig.restWR.subarray(j * 4, j * 4 + 4), d = Math.abs(q[0] * B.W[0] + q[1] * B.W[1] + q[2] * B.W[2] + q[3] * B.W[3]);
    restRot = Math.max(restRot, 2 * Math.acos(Math.min(1, d)) * 57.2958); restPos = Math.max(restPos, Math.hypot(B.pos[0] - rig.world[j * 16 + 12], B.pos[1] - rig.world[j * 16 + 13], B.pos[2] - rig.world[j * 16 + 14]));
  }
  if (restRot > 0.5 || restPos > 0.003) P(`${name}: 역바인드 행렬의 쉬는 자세가 노드의 쉬는 자세와 다름 (회전 ${restRot.toFixed(2)}°, 자리 ${(restPos * 1000).toFixed(1)} mm) — 런타임 로더가 어긋난다`);
  const mixer = new THREE.AnimationMixer(TH.root), boneObj = {}; for (const key of C.KEYS) if (rig.key.has(key)) boneObj[key] = TH.objs[rig.key.get(key)];
  const v3 = new THREE.Vector3();

  const out = { name, hip: rig.restHipY, rows: [] };
  let worstLoader = 0, worstLoaderName = '', worstPoint = 0, worstPointName = '', worstPlant = 1e9, worstPlantName = '', worstLying = 1e9, worstLyingName = '', nPlant = 0, nanClips = 0;
  for (const m of index.clips) {
    const F = framesOf(m.n); if (!F) continue;
    const mm = metaOf(m.n), dur = (F.n - 1) * F.dt, row = { n: m.n, g: m.g, plants: [] };
    // ④ 30fps 로 틀기
    let nan = false, low = 1e9;
    for (let k = 0; k < F.n; k++) { C.applyPose(rig, C.poseAt(F, k, Pz)); for (let i = 0; i < rig.jm.length; i++) if (!Number.isFinite(rig.jm[i])) { nan = true; break; } low = Math.min(low, footLow('L'), footLow('R')); }
    if (nan) { P(`${name} · ${m.n}: 뼈 행렬에 NaN`); nanClips++; }
    row.low = +(low - ground).toFixed(3);
    const at = (t) => { const kf = Math.max(0, Math.min(F.n - 1, t / F.dt)), k0 = Math.min(F.n - 2, Math.floor(kf)), u = kf - k0; C.poseAt(F, k0, Pz); if (u > 1e-6) { const B = new C.CPose(); C.poseAt(F, k0 + 1, B); for (const key of C.KEYS) { const a = Pz.rot.get(key), b = B.rot.get(key), s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -u : u; for (let c = 0; c < 4; c++) a[c] = a[c] * (1 - u) + b[c] * s; const l = Math.hypot(a[0], a[1], a[2], a[3]) || 1; for (let c = 0; c < 4; c++) a[c] /= l; } for (let c = 0; c < 3; c++) Pz.root[c] = Pz.root[c] * (1 - u) + B.root[c] * u; } C.applyPose(rig, Pz); };
    // 저장된 키에서 바로 잰 자세 (30fps 로 다시 뽑지 않는다 — 키 간격이 다른 클립에서도 로더와 같은 키 사이를 보간한다). 접촉점 비교용
    const exactAt = (t) => { const r = resolve(m.n), c = raw[r.e.n], P1 = new C.CPose(); C.sampleClip({ ...c, loop: false }, Math.max(0, Math.min(c.duration, t)), P1); let F1 = C.newFrames(1, 1 / 30); for (const key of C.KEYS) { const q = P1.rot.get(key); if (q && q.set) F1.rot[key].set(q, 0); } F1.root.set(P1.root, 0); if (r.mir) F1 = C.mirror(F1); C.applyPose(rig, C.poseAt(F1, 0, Pz)); };
    const plantEv = [];
    for (const e of mm.ev ?? []) { if (e[1] === 'footL' || e[1] === 'footR') plantEv.push([e[0], e[1].slice(-1), e[1]]); }
    for (const p of mm.pts ?? []) if (p.ev === 'land') for (const s of p.limb === 'feet' ? ['L', 'R'] : p.limb === 'footL' ? ['L'] : p.limb === 'footR' ? ['R'] : []) plantEv.push([p.t, s, 'land']);
    for (const [t, s, evn] of plantEv) {
      at(Math.min(dur, t)); const y = footLow(s) - ground, hipY = rig.world[rig.key.get('hips') * 16 + 13], upright = hipY >= rig.restHipY * 0.5; nPlant++; row.plants.push([evn, t, +y.toFixed(3), upright]);
      // 서서 디딘 발(골반이 쉬는 높이의 절반 위): 5 cm. 눕거나 구르는 자세에서 발이 바닥을 치는 순간(몸무게를 싣지 않는다): 10 cm, 5 cm 를 넘으면 살펴볼 것
      if (upright && y < worstPlant) { worstPlant = y; worstPlantName = `${m.n} ${evn}@${t}`; }
      if (!upright && y < worstLying) { worstLying = y; worstLyingName = `${m.n} ${evn}@${t}`; }
      if (y < (upright ? -0.05 : -0.1)) P(`${name} · ${m.n}: ${evn}@${t}초에 발이 땅 아래로 ${(-y * 100).toFixed(1)} cm (허용 ${upright ? '5 cm' : '누운 자세 10 cm'})`);
      else if (y < -0.05) { if (!mm.fallback) N(`${name} · ${m.n}: ${evn}@${t}초 (누운 자세, 골반 ${(hipY * 100).toFixed(0)} cm) 에 발뒤꿈치가 땅 아래로 ${(-y * 100).toFixed(1)} cm`); }
      else if (upright && y > 0.12 && !mm.fallback) N(`${name} · ${m.n}: ${evn}@${t}초에 발이 땅 위 ${(y * 100).toFixed(0)} cm 에 떠 있음 (디딤 이벤트가 이른 것일 수 있다)`);
    }
    if (low - ground < -0.1 && !mm.fallback) N(`${name} · ${m.n}: 재생 중 발 메시가 땅 아래로 ${(-(low - ground) * 100).toFixed(0)} cm 까지 내려감 (디딤 이벤트 밖)`);
    // ⑤ 로더가 만든 THREE 클립을 믹서로 틀어 기준 구현과 비교
    let clip; try { clip = lib.clip(m.n, TH.root); } catch (e) { P(`${name} · ${m.n}: 로더가 클립을 만들지 못함 — ${e.message}`); continue; }
    for (const tr of clip.tracks) for (const v of tr.values) if (!Number.isFinite(v)) { P(`${name} · ${m.n}: 로더가 만든 트랙 ${tr.name} 에 NaN`); break; }
    if (clip.tracks.length !== Object.keys(boneObj).length + 1) P(`${name} · ${m.n}: 로더 클립의 트랙 ${clip.tracks.length}개 ≠ 뼈 ${Object.keys(boneObj).length} + 골반 이동 1`);
    const act = lib.action(mixer, m.n, TH.root); act.timeScale = 1; act.play();
    let dev = 0;
    for (let k = 0; k < F.n; k += Math.max(1, Math.floor(F.n / 12))) {
      const t = Math.min(k * F.dt, dur * 0.9999); mixer.setTime(t); TH.root.updateMatrixWorld(true); at(t);
      for (const key in boneObj) { v3.setFromMatrixPosition(boneObj[key].matrixWorld); const w = rig.key.get(key) * 16; dev = Math.max(dev, Math.hypot(v3.x - rig.world[w + 12], v3.y - rig.world[w + 13], v3.z - rig.world[w + 14])); }
    }
    act.stop(); mixer.uncacheAction(clip);
    row.loaderDev = +dev.toFixed(5); if (dev > worstLoader) { worstLoader = dev; worstLoaderName = m.n; }
    if (dev > 0.003) P(`${name} · ${m.n}: 로더가 만든 클립의 뼈 자리가 기준 구현과 ${(dev * 1000).toFixed(1)} mm 다름 (허용 3 mm)`);
    // 접촉점: pointOn() ↔ 그 순간 기준 구현으로 잰 부위 자리
    const seen = {};   // 같은 이름의 점이 여럿이면(연타) 차례대로
    for (const p of mm.pts ?? []) {
      const nth = seen[p.ev] ?? 0; seen[p.ev] = nth + 1;
      if (p.ev === 'land' || p.ev === 'body') continue;
      const got = lib.pointOn(TH.root, m.n, p.ev, nth); if (!got) { P(`${name} · ${m.n}: pointOn(${p.ev}) 이 null`); continue; }
      exactAt(p.t); const ex = C.limbNow(rig, p.limb), d = Math.hypot(got.p.x - ex[0], got.p.y - ex[1], got.p.z - ex[2]);
      row.point = { ev: p.ev, limb: p.limb, index: p.p, hero: [+got.p.x.toFixed(3), +got.p.y.toFixed(3), +got.p.z.toFixed(3)] };
      if (d > worstPoint) { worstPoint = d; worstPointName = m.n; }
      if (d > 0.003) P(`${name} · ${m.n}: pointOn(${p.ev}) 이 실제 ${p.limb} 자리와 ${(d * 1000).toFixed(1)} mm 다름`);
      const sc = lib.scaleOf(TH.root), approx = Math.hypot(p.p[0] * sc - ex[0], p.p[1] * sc - ex[1], p.p[2] * sc - ex[2]);
      if (!mm.fallback) info.push(`${name} · ${m.n} ${p.ev}@${p.t}초 ${p.limb}: index (${p.p.join(', ')}) × ${sc.toFixed(3)} ↔ 이 영웅 (${row.point.hero.join(', ')}) — 어림값과 ${(approx * 100).toFixed(1)} cm 차이`);
    }
    out.rows.push(row);
  }
  perHero.push(out);
  info.push(`${name}: 골반 ${rig.restHipY.toFixed(3)} m (기준의 ${(rig.restHipY / index.hip).toFixed(3)}배) · 쉬는 자세의 발 메시 최저 ${(restLow * 100).toFixed(1)} cm · 역바인드↔노드 쉬는 자세 차이 ${restRot.toFixed(3)}° / ${(restPos * 1000).toFixed(2)} mm`);
  info.push(`${name}: 클립 ${out.rows.length}개 재생 · NaN ${nanClips} · 발 디딤 ${nPlant}곳: 서서 디딘 발의 가장 낮은 곳 ${(worstPlant * 100).toFixed(1)} cm (${worstPlantName})${worstLying < 1e8 ? `, 누운 자세에서 가장 낮은 곳 ${(worstLying * 100).toFixed(1)} cm (${worstLyingName})` : ''} · 로더↔기준 구현 차이 최대 ${(worstLoader * 1000).toFixed(2)} mm (${worstLoaderName}) · pointOn 차이 최대 ${(worstPoint * 1000).toFixed(2)} mm${worstPointName ? ' (' + worstPointName + ')' : ''}`);
}

for (const s of info) console.log(s);
console.log(`클립 줄 ${index.clips.length} = 옛 ${nOld} + 새 ${nNew} + alias ${nAlias} + mirror ${nMirror}${nStand ? ' + 대신 트는 줄(fallback) ' + nStand : ''} · 순환 ${nLoop} · 묶음 ${index.groups.length} · 전체 ${(total / 1024).toFixed(0)} KB (${total} B) · 영웅 ${perHero.map((p) => p.name).join(', ')}`);
if (opt.verbose) for (const p of perHero) for (const r of p.rows) console.log(`  ${p.name} ${r.g.padEnd(10)} ${r.n.padEnd(18)} 발 최저 ${String(r.low).padStart(7)} m · 로더 차이 ${(r.loaderDev * 1000).toFixed(2)} mm · 디딤 ${r.plants.map((x) => `${x[0]}@${x[1]}:${(x[2] * 100).toFixed(0)}cm`).join(' ')}`);
for (const s of notes) console.log('살펴볼 것  ' + s);
for (const s of problems) console.log('문제  ' + s);
if (opt.json) fs.writeFileSync(opt.json, JSON.stringify({ total, perHero, notes, problems, info }, null, 1));
console.log(problems.length ? `실패: 문제 ${problems.length}건` : `통과: 문제 0건 · 살펴볼 것 ${notes.length}건`);
process.exit(problems.length ? 1 : 0);
