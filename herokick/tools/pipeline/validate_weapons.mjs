#!/usr/bin/env node
// tools/pipeline/validate_weapons.mjs — 무기·상징 데이터(weapons.json)와 무기 GLB 를 검사한다 (FABLE_PLAN 5.1 의 12번).
// 게임이 읽는 src/gfx/chars/weapon_data.js 가 weapons.json 과 같은지도 본다. --install 이 그 파일을 새로 쓴다.
// 사용:  node tools/pipeline/validate_weapons.mjs [--file <json>] [--fit] [--install] [--quiet] [--help]
// 실패(FAIL)가 하나라도 있으면 종료 코드 1.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const HELP = `validate_weapons.mjs — 무기 데이터 + 무기 GLB 검사

  node tools/pipeline/validate_weapons.mjs                 기본 파일을 검사
  node tools/pipeline/validate_weapons.mjs --file <json>   다른 파일을 검사
  node tools/pipeline/validate_weapons.mjs --install       검사가 통과하면 게임 데이터(src/gfx/chars/weapon_data.js)를 새로 쓴다
  node tools/pipeline/validate_weapons.mjs --fit           등 무기의 앞뒤 기울임(rotation[0])과 틈(gap)을 영웅마다 자기 등에 맞춰 weapons.json 에 새로 쓴다
  --quiet   팀별 표를 찍지 않는다

기본 파일: tools/pipeline/weapons.json.

검사하는 것
  · roster.json 의 영웅 40명이 모두 있고 그 밖의 id 가 없는지
  · kind · slot · bone · snap · tint 가 정해진 값인지, offset · pivot · rotation 이 수 3개인지, scale 범위
  · hand-idle 은 stow(손에 들지 않을 때의 자리)가 있는지
  · 영웅마다 GLB(assets/props/weapon_<heroId>.glb, 굽기 tools/pipeline/props/build_w.py)가 있고: 거울로 만들 뒤쪽까지 삼각형 800 이하,
    재질 이름 wpn_base · wpn_tint 만, 그림 한 장, wpn_tint 있음, 몸에 닿는 면 z ≥ 0, 파일 20 KB 이하,
    가장 어두운 색(그림, sRGB 최대 채널) ≥ 0.20 은 굽는 쪽(build_w.py lift)이 지킨다 — 재질 색도 여기서 본다
  · 이순신 GLB(assets/heroes/yi_sunsin.glb, 실제 Meshy 24뼈)에 실제로 붙여 본 자리:
    뼈 이름이 리그에 있는지, 무기의 가장 낮은 점이 땅에 끌리지 않는지(y ≥ 0.12 m), 너무 높지 않은지(y ≤ 3.0 m),
    허리 무기가 몸 안으로 들어가지 않는지
  · 등 무기와 자기 몸(assets/heroes/<id>.glb)의 등 사이를 1 cm 칸마다 잰 값: 파고듦 0.3 cm 이하, 가장 가까운 데가 3 cm 이내 (lib/weapon_press.mjs)
  · 게임 데이터 weapon_data.js 가 이 파일에서 뽑은 것과 같은지 (손에 드는 자리는 쓰지 않는다: hand-idle 은 stow 자리로 들어간다),
    assets/heroes 에 있는 영웅 GLB 마다 자기 무기를 자기 몸에 붙여 본 자리 (위와 같은 기준)
  · 같은 팀 안에서 같은 kind 를 같은 자리에 쓰면 INFO (실루엣이 겹친다)`;

const args = process.argv.slice(2);
if (args.includes('--help') || args.includes('-h')) { console.log(HELP); process.exit(0); }
const argVal = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const QUIET = args.includes('--quiet');
const INSTALL = args.includes('--install');
const RUNTIME = path.join(ROOT, 'src/gfx/chars/weapon_data.js');
const STAGED = path.join(ROOT, 'tools/pipeline/weapons.json');
const FILE = argVal('--file') ? path.resolve(argVal('--file')) : STAGED;

const THREE = await import(pathToFileURL(path.join(ROOT, 'vendor/three/three.module.js')).href);
const { SLOTS, SNAPS, TINTS, socketOf, modelMatrix, sampleSurface } = await import(pathToFileURL(path.join(ROOT, 'tools/pipeline/lib/weapon_attach.js')).href);

const { backDepth, press, fit } = await import(pathToFileURL(path.join(ROOT, 'tools/pipeline/lib/weapon_press.mjs')).href);
const FIT = args.includes('--fit');

const out = { FAIL: [], WARN: [], INFO: [] };
const report = (lvl, where, msg) => out[lvl].push(`${lvl.padEnd(4)} ${where}: ${msg}`);
const rel = (p) => path.relative(ROOT, p);

// ---------- GLB 읽기 (외부 의존 없음) ----------
function readGlb(file) {
  const b = fs.readFileSync(file);
  if (b.readUInt32LE(0) !== 0x46546c67) throw new Error('glTF 매직 아님');
  let off = 12, json = null, bin = null;
  while (off < b.length) {
    const len = b.readUInt32LE(off), type = b.readUInt32LE(off + 4);
    const chunk = b.subarray(off + 8, off + 8 + len);
    if (type === 0x4e4f534a) json = JSON.parse(chunk.toString('utf8'));
    else if (type === 0x004e4942) bin = chunk;
    off += 8 + len;
  }
  return { json, bin, size: b.length };
}
const COMP = { 5120: [1, 'getInt8', 127], 5121: [1, 'getUint8', 255], 5122: [2, 'getInt16', 32767], 5123: [2, 'getUint16', 65535], 5125: [4, 'getUint32', 0], 5126: [4, 'getFloat32', 0] };
const NCOMP = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
function readAccessor(g, idx) {
  const a = g.json.accessors[idx];
  const n = NCOMP[a.type], [sz, fn, norm] = COMP[a.componentType];
  const outArr = new Float64Array(a.count * n);
  if (a.bufferView === undefined) return outArr;
  const bv = g.json.bufferViews[a.bufferView];
  const dv = new DataView(g.bin.buffer, g.bin.byteOffset + (bv.byteOffset || 0) + (a.byteOffset || 0));
  const stride = bv.byteStride || sz * n;
  for (let i = 0; i < a.count; i++) {
    for (let k = 0; k < n; k++) {
      let v = dv[fn](i * stride + k * sz, true);
      if (a.normalized && norm) v = Math.max(v / norm, -1);
      outArr[i * n + k] = v;
    }
  }
  return outArr;
}
function nodeMatrix(n) {
  const m = new THREE.Matrix4();
  if (n.matrix) return m.fromArray(n.matrix);
  return m.compose(new THREE.Vector3(...(n.translation || [0, 0, 0])), new THREE.Quaternion(...(n.rotation || [0, 0, 0, 1])), new THREE.Vector3(...(n.scale || [1, 1, 1])));
}
function worldMatrices(g) {
  const nodes = g.json.nodes || [];
  const parent = new Map();
  nodes.forEach((n, i) => (n.children || []).forEach((c) => parent.set(c, i)));
  const cache = new Map();
  const world = (i) => {
    if (cache.has(i)) return cache.get(i);
    const p = parent.get(i);
    const m = p === undefined ? nodeMatrix(nodes[i]) : world(p).clone().multiply(nodeMatrix(nodes[i]));
    cache.set(i, m);
    return m;
  };
  return nodes.map((_, i) => world(i));
}
const lin2srgb = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);

const BACK = +(fs.readFileSync(path.join(ROOT, 'src/gfx/chars/weapons.js'), 'utf8').match(/const BACK = ([\d.]+)/) || [])[1];   // 뒤쪽 거울의 두께 배율 (게임과 같은 수)

/** 무기 GLB 하나 검사 → { tris, verts(모델 공간 Float64Array, 노드 변환 적용), darkest } */
function checkWeaponGlb(id, file) {
  const where = `heroes.${id} (${rel(file)})`;
  let g;
  try { g = readGlb(file); } catch (e) { report('FAIL', where, 'GLB 를 읽지 못함: ' + e.message); return null; }
  const W = worldMatrices(g);
  const mats = (g.json.materials || []).map((m) => m.name);
  const allowed = new Set(['wpn_base', 'wpn_tint']);
  for (const m of mats) if (!allowed.has(m)) report('FAIL', where, `재질 이름 '${m}' — wpn_base · wpn_tint 만 쓴다`);
  if (!mats.includes('wpn_tint')) report('FAIL', where, 'wpn_tint 재질이 없음 (팀 색을 물들일 곳)');
  if ((g.json.textures || []).length !== 1) report('FAIL', where, `그림이 ${(g.json.textures || []).length}장 — 한 장이어야 한다`);
  let tris = 0, darkest = 1, minZ = Infinity;
  const verts = [], faces = [];
  (g.json.nodes || []).forEach((n, ni) => {
    if (n.mesh === undefined) return;
    if (n.rotation || n.matrix) report('WARN', where, `노드 '${n.name}' 에 돌림이 남아 있음 (적용해서 내보낸다)`);   // 자리와 배율은 int16 자리의 눈금이다
    const half = n.name === 'half';
    for (const p of g.json.meshes[n.mesh].primitives) {
      if (p.mode !== undefined && p.mode !== 4) report('FAIL', where, '삼각형이 아닌 프리미티브');
      const pos = readAccessor(g, p.attributes.POSITION);
      const cnt = pos.length / 3;
      tris += (half ? 2 : 1) * (p.indices !== undefined ? g.json.accessors[p.indices].count / 3 : cnt / 3);
      const v = new THREE.Vector3(), base = verts.length / 3, ix = p.indices !== undefined ? readAccessor(g, p.indices) : pos.map((_, i) => i).slice(0, cnt);
      for (const i of ix) faces.push(base + i);
      for (let i = 0; i < cnt; i++) {
        v.set(pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]).applyMatrix4(W[ni]);
        verts.push(v.x, v.y, v.z);
        if (v.z < minZ) minZ = v.z;
      }
      if (half) {                                                       // 뒤쪽: 게임이 가장자리(가장 낮은 z)를 지나는 면에 거울로 만든다
        const at = verts.length - 3 * cnt; let rim = Infinity;
        for (let i = 0; i < cnt; i++) rim = Math.min(rim, verts[at + 3 * i + 2]);
        for (let i = 0; i < cnt; i++) { const z = rim - BACK * (verts[at + 3 * i + 2] - rim); verts.push(verts[at + 3 * i], verts[at + 3 * i + 1], z); if (z < minZ) minZ = z; }
        for (const i of ix) faces.push(base + cnt + i);
      }
      const mat = p.material !== undefined ? g.json.materials[p.material] : null;
      const f = (mat && mat.pbrMetallicRoughness && mat.pbrMetallicRoughness.baseColorFactor) || [1, 1, 1, 1];
      const tinted = mat && mat.name === 'wpn_tint';
      if (p.attributes.COLOR_0 !== undefined) {
        const acc = g.json.accessors[p.attributes.COLOR_0];
        const nc = NCOMP[acc.type];
        const col = readAccessor(g, p.attributes.COLOR_0);
        for (let i = 0; i < cnt; i++) {
          // 팀 색은 나중에 곱해지므로 wpn_tint 는 재질 색(흰빛)만 본다 — 어두운 팀 색은 팀 색 쪽 규칙(2.1)이 맡는다
          const r = col[nc * i] * (tinted ? 1 : f[0]), gg = col[nc * i + 1] * (tinted ? 1 : f[1]), b = col[nc * i + 2] * (tinted ? 1 : f[2]);
          const s = Math.max(lin2srgb(r), lin2srgb(gg), lin2srgb(b));
          if (s < darkest) darkest = s;
        }
      } else {
        const s = Math.max(lin2srgb(f[0]), lin2srgb(f[1]), lin2srgb(f[2]));
        if (s < darkest) darkest = s;
      }
    }
  });
  if (tris > 800) report('FAIL', where, `삼각형 ${tris} > 800`);
  if (minZ < -0.002) report('FAIL', where, `몸에 닿는 면보다 뒤(z < 0)에 점이 있음: z = ${minZ.toFixed(4)}`);
  if (darkest < 0.20) report('FAIL', where, `가장 어두운 색 sRGB ${darkest.toFixed(2)} < 0.20 (FABLE_PLAN 2.1: 검정에 가까운 바탕색 금지)`);
  else if (darkest < 0.25) report('WARN', where, `가장 어두운 색 sRGB ${darkest.toFixed(2)} — 0.25 이상을 권함`);
  if (g.size > 20 * 1024) report('WARN', where, `파일 ${(g.size / 1024).toFixed(0)} KB — 무기 하나 20 KB 안을 권함`);
  return { tris, verts: Float64Array.from(verts), faces, darkest, size: g.size };
}

/** 이순신 GLB → { bones: Map(name → 모델 공간 Matrix4), body: { position, index } } */
function readRig(file) {
  const g = readGlb(file);
  const W = worldMatrices(g);
  const bones = new Map();
  const skin = (g.json.skins || [])[0];
  if (skin) for (const j of skin.joints) bones.set(g.json.nodes[j].name, W[j]);
  const P = [], I = [];
  (g.json.nodes || []).forEach((n) => {
    if (n.mesh === undefined || n.skin === undefined) return;   // 스킨 메시: position 이 곧 쉬는 자세 모델 공간
    for (const p of g.json.meshes[n.mesh].primitives) {
      const base = P.length / 3;
      const pos = readAccessor(g, p.attributes.POSITION);
      for (const v of pos) P.push(v);
      if (p.indices !== undefined) for (const k of readAccessor(g, p.indices)) I.push(base + k);
      else for (let k = 0; k < pos.length / 3; k++) I.push(base + k);
    }
  });
  return { bones, body: { position: Float32Array.from(P), index: Uint32Array.from(I) } };
}

// ---------- 시작 ----------
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const isVec3 = (v) => Array.isArray(v) && v.length === 3 && v.every(isNum);
const roster = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/roster.json'), 'utf8'));
let data;
try { data = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch (e) { console.log(`FAIL ${rel(FILE)}: 읽지 못함 — ${e.message}`); process.exit(1); }
console.log(`weapons: ${rel(FILE)}`);
if (data.v !== 1) report('FAIL', 'v', '판 번호가 1 이 아님');

// 뼈 목록: 데이터의 bones, 대역 인형의 PH_BONE, 이순신 GLB 의 실제 리그
const bones = new Set(data.bones || []);
if (bones.size !== 24) report('FAIL', 'bones', `뼈 ${bones.size}개 — 24뼈 리그(13.3절)`);
const phSrc = fs.readFileSync(path.join(ROOT, 'src/gfx/chars/placeholder.js'), 'utf8');
const phBlock = (phSrc.match(/export const PH_BONE = Object\.freeze\(\{([\s\S]*?)\}\)/) || [])[1] || '';
const phNames = new Set([...phBlock.matchAll(/'([A-Za-z0-9_]+)'/g)].map((m) => m[1]));
const RIG_FILE = path.join(ROOT, 'assets/heroes/yi_sunsin.glb');
const rig = fs.existsSync(RIG_FILE) ? readRig(RIG_FILE) : null;
if (!rig) report('WARN', 'rig', `${rel(RIG_FILE)} 이 없어 실제로 붙여 보는 검사를 건너뜀`);
for (const b of bones) if (rig && !rig.bones.has(b)) report('FAIL', 'bones', `'${b}' 가 이순신 GLB 리그에 없음`);

// kinds
const kindInfo = {};
const kinds = data.kinds || {};
const nk = Object.keys(kinds).length;
if (nk < 6 || nk > 8) report('WARN', 'kinds', `${nk}종 — 6~8종으로 정했다`);
for (const [k, v] of Object.entries(kinds)) {
  if (!/^[a-z]+$/.test(k)) report('FAIL', `kinds.${k}`, '이름은 영문 소문자');
  if (!v || !v.name || !/[가-힣]/.test(v.name)) report('FAIL', `kinds.${k}`, 'name 은 한국어');
}

// heroes
const heroes = data.heroes || {};
const ids = new Set(roster.heroes.map((h) => h.id));
for (const [id, h] of Object.entries(heroes)) {
  if (!h || !h.kind) continue;
  const f = path.join(ROOT, 'assets/props', `weapon_${id}.glb`);
  if (!fs.existsSync(f)) { report('FAIL', `heroes.${id}`, `${rel(f)} 이 없음 (/opt/hk-venv/bin/python -I tools/pipeline/props/build_w.py ${id})`); continue; }
  kindInfo[id] = checkWeaponGlb(id, f);
}
for (const id of ids) if (!heroes[id]) report('FAIL', `heroes.${id}`, '빠짐 — 40명 모두 적는다 (상징이 없으면 kind: null)');
for (const id of Object.keys(heroes)) if (!ids.has(id)) report('FAIL', `heroes.${id}`, 'roster.json 에 없는 id');

const BONE_FOR_SLOT = { back: /^Spine/, hip: /^(Hips|LeftUpLeg|RightUpLeg)$/, 'hand-idle': /Hand$/ };
function checkPlacement(where, spec) {
  if (!SLOTS.includes(spec.slot)) { report('FAIL', where, `slot '${spec.slot}' — ${SLOTS.join(' | ')} | null`); return; }
  if (!bones.has(spec.bone)) report('FAIL', where, `bone '${spec.bone}' 이 24뼈 목록에 없음`);
  else if (!BONE_FOR_SLOT[spec.slot].test(spec.bone)) report('WARN', where, `slot ${spec.slot} 에 bone ${spec.bone} — 어울리지 않음`);
  if (phNames.size && !phNames.has(spec.bone)) report('FAIL', where, `bone '${spec.bone}' 이 대역 인형(placeholder.js PH_BONE)에 없음`);
  for (const k of ['offset', 'pivot', 'rotation']) if (!isVec3(spec[k])) report('FAIL', where, `${k} 는 수 3개 [x, y, z]`);
  const sc = spec.scale;
  const scs = Array.isArray(sc) ? sc : [sc];
  if (!(scs.length === 1 || scs.length === 3) || !scs.every((v) => isNum(v) && v >= 0.3 && v <= 2)) report('FAIL', where, 'scale 은 0.3~2 의 수 또는 [x, y, z]');
  if (spec.snap !== null && spec.snap !== undefined && !SNAPS.includes(spec.snap)) report('FAIL', where, `snap '${spec.snap}' — ${SNAPS.join(' | ')} | null`);
  if (spec.slot === 'back' && spec.snap !== 'back') report('WARN', where, "등 무기인데 snap 이 'back' 이 아님 — 몸 두께가 다른 영웅에서 떠 보이거나 파고든다");
  // 음수도 된다: snap 은 메는 점 둘레 9 cm 의 가장 튀어나온 곳을 재는데, 기울여 붙이면 닿는 곳은 거기가 아니다. 파고드는지는 아래 press 가 점마다 잰다
  if (spec.gap !== undefined && !(isNum(spec.gap) && spec.gap >= -0.05 && spec.gap <= 0.1)) report('FAIL', where, 'gap 은 -0.05~0.1 m');
}
/** 이순신 GLB 에 붙였을 때의 무기 꼭짓점 범위 */
function tryOnRig(where, spec, id, rg = rig) {
  if (!rg || !kindInfo[id] || !rg.bones.has(spec.bone) || !isVec3(spec.offset)) return null;
  const bp = new THREE.Vector3().setFromMatrixPosition(rg.bones.get(spec.bone));
  const socket = socketOf(spec, [bp.x, bp.y, bp.z], rg.body);
  const M = modelMatrix(THREE, spec, socket);
  const V = kindInfo[id].verts, v = new THREE.Vector3();
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < V.length; i += 3) {
    v.set(V[i], V[i + 1], V[i + 2]).applyMatrix4(M);
    lo[0] = Math.min(lo[0], v.x); lo[1] = Math.min(lo[1], v.y); lo[2] = Math.min(lo[2], v.z);
    hi[0] = Math.max(hi[0], v.x); hi[1] = Math.max(hi[1], v.y); hi[2] = Math.max(hi[2], v.z);
  }
  if (lo[1] < 0.12) report('FAIL', where, `가장 낮은 점 y = ${lo[1].toFixed(2)} m — 땅에 끌린다 (pivot y 를 줄여 무기를 위로 올리거나 scale 을 줄인다)`);
  else if (lo[1] < 0.3) report('INFO', where, `가장 낮은 점 y = ${lo[1].toFixed(2)} m (정강이 아래)`);
  if (hi[1] > 3.0) report('FAIL', where, `가장 높은 점 y = ${hi[1].toFixed(2)} m — 너무 높다`);
  if (spec.slot === 'back' && (rg !== rig || !fs.existsSync(path.join(ROOT, 'assets/heroes', `${id}.glb`)))) {   // 자기 몸이 있으면 자기 몸으로만 잰다
    const c = press(M, kindInfo[id], rg.depth || (rg.depth = backDepth(rg.body)));
    if (!c) report('FAIL', where, '등 무기가 등과 겹치는 데가 없음 (떠 있음)');
    else if (c.lo < -0.003) report('FAIL', where, `등 무기가 몸 안으로 파고듦: ${(-c.lo * 100).toFixed(1)} cm (--fit 으로 다시 맞춘다)`);
    else if (c.lo > 0.03) report('FAIL', where, `등 무기가 떠 있음: 가장 가까운 데가 ${(c.lo * 100).toFixed(1)} cm (--fit 으로 다시 맞춘다)`);
    if (c && !QUIET) console.log(`  등과의 틈 ${id}: 가장 가까운 데 ${(c.lo * 100).toFixed(1)} cm, 평균 ${(c.mean * 100).toFixed(1)} cm`);
  }
  if (spec.snap === 'hipL' && lo[0] < socket[0] - 0.02) report('FAIL', where, `허리 무기가 몸 안으로 들어감: x ${lo[0].toFixed(3)} < ${socket[0].toFixed(3)}`);
  if (spec.snap === 'hipR' && hi[0] > socket[0] + 0.02) report('FAIL', where, `허리 무기가 몸 안으로 들어감: x ${hi[0].toFixed(3)} > ${socket[0].toFixed(3)}`);
  return { socket, lo, hi };
}

const placed = {};
for (const h of roster.heroes) {
  const spec = heroes[h.id];
  if (!spec) continue;
  const where = `heroes.${h.id}`;
  if (typeof spec.why !== 'string' || !/[가-힣]/.test(spec.why)) report('WARN', where, 'why(고른 까닭)를 한국어로 적는다');
  if (spec.kind === null) {
    if (spec.slot !== null) report('FAIL', where, 'kind 가 null 이면 slot 도 null');
    continue;
  }
  if (!kinds[spec.kind]) { report('FAIL', where, `kind '${spec.kind}' 가 kinds 에 없음`); continue; }
  if (!TINTS.includes(spec.tint)) report('FAIL', where, `tint '${spec.tint}' — ${TINTS.join(' | ')}`);
  checkPlacement(where, spec);
  if (spec.slot === 'hand-idle') {
    if (!spec.stow) report('FAIL', where, 'hand-idle 은 stow(손에 들지 않을 때 back/hip 자리)가 있어야 한다');
    else {
      if (spec.stow.slot === 'hand-idle') report('FAIL', where + '.stow', 'stow 는 back 또는 hip');
      checkPlacement(where + '.stow', { scale: spec.scale, ...spec.stow });
      tryOnRig(where + '.stow', { scale: spec.scale, ...spec.stow }, h.id);
    }
  } else {
    placed[h.id] = tryOnRig(where, spec, h.id);
  }
}

// 진짜 모델이 있는 영웅: 자기 몸에 붙여 본다
const heroDir = path.join(ROOT, 'assets/heroes');
for (const f of fs.existsSync(heroDir) ? fs.readdirSync(heroDir).filter((n) => n.endsWith('.glb')) : []) {
  const id = f.slice(0, -4), src = heroes[id];
  if (!src || !src.kind) continue;
  const spec = src.slot === 'hand-idle' ? { ...src, ...src.stow } : src, rg = readRig(path.join(heroDir, f)), where = `heroes/${f}`;
  if (!rg.bones.has(spec.bone)) { report('FAIL', where, `메는 뼈 '${spec.bone}' 이 이 모델에 없음`); continue; }
  if (FIT && spec.slot === 'back') {   // 등의 기울기에 맞춰 weapons.json 의 rotation[0] 과 gap 을 새로 쓴다
    const bp = new THREE.Vector3().setFromMatrixPosition(rg.bones.get(spec.bone)), s0 = socketOf({ ...spec, gap: 0 }, [bp.x, bp.y, bp.z], rg.body);
    rg.depth = backDepth(rg.body);
    const best = fit((rx, gap) => modelMatrix(THREE, { ...spec, rotation: [rx, spec.rotation[1], spec.rotation[2]] }, [s0[0], s0[1], s0[2] - gap]), kindInfo[id], rg.depth, !['fan', 'shield', 'sword'].includes(spec.kind), spec.kind === 'fan' ? -1 : -7);
    if (best) { for (const t of src.slot === 'hand-idle' ? [spec, src.stow] : [spec, src]) { t.rotation = [best.rx, spec.rotation[1], spec.rotation[2]]; t.gap = best.gap; } }
  }
  const r = tryOnRig(where, spec, id, rg);
  if (r && !QUIET) console.log(`실제 모델 ${id}: ${spec.kind} y ${r.lo[1].toFixed(2)}~${r.hi[1].toFixed(2)} m, 등에서 ${(-r.lo[2]).toFixed(2)} m 까지`);
}

// 팀별 표 + 같은 팀 안 겹침
for (const team of roster.teams) {
  const members = roster.heroes.filter((h) => h.team === team.id);
  const seen = new Map();
  if (!QUIET) console.log(`\n${team.id} ${team.name}`);
  for (const h of members) {
    const s = heroes[h.id] || {};
    const key = s.kind ? `${s.kind}/${s.slot}` : null;   // 같은 kind 라도 자리(등/허리/손)가 다르면 실루엣이 다르다
    if (key) seen.set(key, [...(seen.get(key) || []), h.id]);
    if (!QUIET) {
      const p = placed[h.id];
      const range = p ? `y ${p.lo[1].toFixed(2)}~${p.hi[1].toFixed(2)} m` : '';
      console.log(`  ${h.id.padEnd(22)} ${String(h.name).padEnd(8)} ${String(h.atkStyle || '').padEnd(6)} ${String(s.kind ?? '-').padEnd(7)} ${String(s.slot ?? '-').padEnd(10)} ${String(s.tint ?? '').padEnd(5)} ${range}`);
    }
  }
  for (const [k, list] of seen) if (list.length > 1) report('INFO', `team ${team.id}`, `${k} 를 ${list.join(', ')} 가 같이 씀 — 실루엣이 겹친다`);
}

// 게임이 읽는 데이터: 손은 늘 비어 있으므로 hand-idle 은 stow 자리로 바꾸고, 도구에만 쓰는 값(why · slot)은 뺀다
function runtimeSource() {
  const K = ['kind', 'bone', 'offset', 'snap', 'gap', 'pivot', 'rotation', 'scale', 'tint'];
  const rows = roster.heroes.filter((h) => heroes[h.id] && heroes[h.id].kind).map((h) => {
    const src = heroes[h.id], spec = src.slot === 'hand-idle' ? { ...src, ...src.stow } : src;
    const body = K.filter((k) => spec[k] !== undefined).map((k) => `${k}: ${JSON.stringify(spec[k]).replace(/"/g, "'").replace(/,/g, ', ')}`).join(', ');
    return `  ${h.id}: { ${body} },`;
  }).join('\n');
  return `// src/gfx/chars/weapon_data.js — 영웅마다 메는 무기와 자리. 손으로 고치지 않는다:
// tools/pipeline/weapons.json 을 고친 뒤 node tools/pipeline/validate_weapons.mjs --install 이 새로 쓴다. 수의 뜻은 weapon_fit.js 머리말.

/** 영웅마다 파일 하나 (굽기 tools/pipeline/props/build_w.py) */
export const weaponFile = (id) => 'props/weapon_' + id + '.glb';

export const HERO_WEAPONS = Object.freeze({\n${rows}\n});\n`;
}
if (!INSTALL && !argVal('--file')) {
  const now = fs.existsSync(RUNTIME) ? fs.readFileSync(RUNTIME, 'utf8') : '';
  if (now !== runtimeSource()) report('FAIL', 'runtime', `${rel(RUNTIME)} 이 weapons.json 과 다름 — --install 로 새로 쓴다`);
}

if (!QUIET) {
  console.log('\nkinds');
  for (const [k, v] of Object.entries(kindInfo)) if (v) console.log(`  ${k.padEnd(7)} 삼각형 ${String(v.tris).padStart(4)}  가장 어두운 sRGB ${v.darkest.toFixed(2)}  ${(v.size / 1024).toFixed(1)} KB`);
}
for (const lvl of ['FAIL', 'WARN', 'INFO']) for (const l of out[lvl]) console.log(l);
const nHeroes = Object.keys(heroes).length;
console.log(`\nweapons: 영웅 ${nHeroes} · 종류 ${nk} · FAIL ${out.FAIL.length} · WARN ${out.WARN.length} · INFO ${out.INFO.length}`);
if (out.FAIL.length) process.exit(1);

if (FIT) {
  let txt = fs.readFileSync(FILE, 'utf8');
  for (const [id, h] of Object.entries(heroes)) {   // 손으로 맞춘 줄 모양을 지키려고 값 두 개만 바꾼다
    const t = h.slot === 'hand-idle' ? h.stow : h;
    if (!t || t.slot !== 'back') continue;
    const a = txt.indexOf(`"${id}": {`), b = txt.indexOf('\n    }', a), cut = h.stow ? txt.indexOf('"stow"', a) : a;
    txt = txt.slice(0, cut) + txt.slice(cut, b).replace(/"gap": [-\d.]+/, `"gap": ${t.gap}`).replace(/"rotation": \[[^\]]*\]/, `"rotation": [${t.rotation.join(', ')}]`) + txt.slice(b);
  }
  JSON.parse(txt);
  fs.writeFileSync(FILE, txt);
  console.log(`새로 맞춤: ${rel(FILE)}`);
}
if (INSTALL) {
  fs.writeFileSync(RUNTIME, runtimeSource());
  console.log(`새로 씀: ${rel(RUNTIME)}`);
}
