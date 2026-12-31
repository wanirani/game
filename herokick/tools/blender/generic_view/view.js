// tools/blender/generic_view/view.js — assets/chars/generic.glb 을 게임의 코드(loadGLB · Chars · Actor)로 세워 보는 화면. run.mjs 가 부른다. 게임은 읽지 않는다.
//   buildBody(o)  조각을 하나의 메시로: 몸 너비를 CPU 에서 섞고(셰이프 키 2개), 합치고, 뼈 22개 하나에 묶는다 → 그리기 호출 1 + 외곽선 1. buildGeneric 이 할 일의 본보기다.
//   __gen.sheet(cells, cols, w, h) · __gen.atlas(o) · __gen.bones() · __gen.measure(o, clips, frames)
import * as THREE from '../../../src/gfx/three.js';
import { BufferGeometryUtils } from '../../../src/gfx/three.js';
import { createAssets } from '../../../src/core/assets.js';
import { initGltf, loadGLB, canvasTexture } from '../../../src/gfx/gltf.js';
import { Chars } from '../../../src/gfx/chars.js';
import { Actor, checkSkeleton } from '../../../src/gfx/chars/actor.js';
import { buildPlaceholder } from '../../../src/gfx/chars/placeholder.js';
import * as data from '../../../src/data/index.js';
import { paint } from './paint.js';

const RED = { primary: '#C22F35', secondary: '#F2F2F2', accent: '#FFD23F' };
const assets = createAssets({ base: new URL('../../../assets/', import.meta.url).href });
await assets.init();
await data.loadData();
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setScissorTest(true);
const warns = [];
const quality = { outline: true, shadows: true, shadowCasters: 'players', textureMaxSize: 2048, anisotropy: 4 };
const ctx = { assets, quality, stage: { renderer }, data, params: {}, debug: { warn: (a, b) => warns.push(`${a}: ${b}`) } };
initGltf(ctx);
const glb = await loadGLB('chars/generic.glb');
const uv = await assets.json('chars/generic_uv.json');
const chars = new Chars(ctx);
await chars.ensureLib();
const part = {};
glb.scene.traverse((m) => { if (m.isSkinnedMesh) part[m.name] = m; });

/** o = { look, build, kit, pattern, number, name, role, height } */
export function buildBody(o) {
  const P = uv.parts;
  // 머리 조각은 늘 하나를 쓴다(1 = 빡빡머리). 정수리의 살은 어느 조각에나 가려지므로 몸에 없다.
  const names = [...P[o.role === 'GK' ? 'keeper' : 'field'], P.hair[o.look.hair], P.beard[o.look.beard || 0], o.look.band ? P.headband : null].filter(Boolean);
  const mixes = [o.build < 1 ? (1 - o.build) / 0.14 : 0, o.build > 1 ? (o.build - 1) / 0.22 : 0];       // slim, big
  const geos = names.map((name) => {
    const s = part[name].geometry;
    const n = s.attributes.position.count;
    const g = new THREE.BufferGeometry();
    for (const key of ['position', 'normal']) {
      const v = new THREE.Vector3();
      const out = new Float32Array(n * 3);
      const morphs = s.morphAttributes[key];
      for (let i = 0; i < n; i++) {
        v.fromBufferAttribute(s.attributes[key], i);
        if (morphs) mixes.forEach((k, j) => { if (k) { v.x += morphs[j].getX(i) * k; v.y += morphs[j].getY(i) * k; v.z += morphs[j].getZ(i) * k; } });
        if (key === 'normal') v.normalize();
        v.toArray(out, i * 3);
      }
      g.setAttribute(key, new THREE.BufferAttribute(out, 3));
    }
    for (const k of ['uv', 'color', 'skinIndex', 'skinWeight']) g.setAttribute(k, s.attributes[k].clone());
    g.setIndex(s.index.clone());
    return g;
  });
  const geo = BufferGeometryUtils.mergeGeometries(geos);
  const scene = new THREE.Group();
  const bones = new Map();
  const list = uv.skeleton.bones.map((name) => {
    const s = glb.scene.getObjectByName(name);
    const b = new THREE.Bone();
    b.name = name;
    b.position.copy(s.position);
    bones.set(name, b);
    if (s.parent && s.parent.isBone) bones.get(s.parent.name).add(b);
    return b;
  });
  scene.add(list[0]);
  scene.updateMatrixWorld(true);
  const map = canvasTexture(512, 256, (g) => paint(g, uv, o));
  const skinned = new THREE.SkinnedMesh(geo, new THREE.MeshStandardMaterial({ map, vertexColors: true }));
  skinned.name = 'body';
  scene.add(skinned);
  skinned.bind(new THREE.Skeleton(list), new THREE.Matrix4());
  const chk = checkSkeleton(scene);
  if (chk.missing.length) throw new Error('뼈가 없음 ' + chk.missing);
  return { model: scene, skinned, placeholder: true, bones: chk.bones, tris: geo.index.count / 3, colors: o.kit };
}

const scene = new THREE.Scene();
scene.background = new THREE.Color('#8fa9bd');
const sun = new THREE.DirectionalLight(0xfff2dc, 2.4);
const rim = new THREE.DirectionalLight(0xcfe0ff, 0.5);
rim.position.set(2, 3, -4);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -2.5, right: 2.5, top: 2.5, bottom: -2.5, near: 0.1, far: 14 });
sun.shadow.normalBias = 0.02;
const ground = new THREE.Mesh(new THREE.PlaneGeometry(30, 30).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#5f8a4a', roughness: 1 }));
ground.receiveShadow = true;
scene.add(new THREE.HemisphereLight(0xdfeaff, 0x6d7a52, 1.9), sun, sun.target, rim, ground);
const cam = new THREE.PerspectiveCamera(26, 1, 0.05, 60);

function actorOf(o) {
  const a = new Actor(buildBody(o), chars.src, { id: 0, hero: { id: 'g', height: o.height || 1.8 }, quality });
  a.model.traverse((m) => { if (m.isMesh && m.name === 'body') { m.castShadow = true; m.receiveShadow = true; } });
  return a;
}

const kept = new Map();
/** cells: [{ o 또는 hero, clip, t 0–1, yaw, pitch, dist, y, dx, follow }] 을 격자로 그린다 */
async function sheet(cells, cols, w, h) {
  const rows = Math.ceil(cells.length / cols);
  renderer.setSize(cols * w, rows * h, false);
  const tris = [];
  for (let i = 0; i < cells.length; i++) {
    const c = cells[i];
    const key = JSON.stringify(c.o || c.hero);
    if (!kept.has(key)) kept.set(key, c.hero ? await chars.createActor(c.hero, { colors: RED }) : actorOf(c.o));
    const a = kept.get(key);
    scene.add(a.root);
    if (c.clip) a.animator.pose(c.clip, c.t * (chars.lib.meta(c.clip).dur)); else a.skinned.skeleton.pose();
    if (a.blob) a.blob.visible = false;
    a.root.updateMatrixWorld(true);
    const at = new THREE.Vector3(0, c.y ?? 0.92, 0);
    if (c.follow) a.bones.get('hips').getWorldPosition(at);
    at.x += c.dx || 0;
    const yaw = (c.yaw || 0) * Math.PI / 180;
    const pitch = (c.pitch || 0) * Math.PI / 180;
    cam.position.set(at.x + Math.sin(yaw) * Math.cos(pitch) * c.dist, at.y + Math.sin(pitch) * c.dist, at.z + Math.cos(yaw) * Math.cos(pitch) * c.dist);
    cam.lookAt(at);
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    sun.target.position.set(at.x, 0, at.z);
    sun.position.set(at.x - 2.5, 5, at.z + 4);
    const box = [(i % cols) * w, (rows - 1 - Math.floor(i / cols)) * h, w, h];
    renderer.setViewport(...box);
    renderer.setScissor(...box);
    renderer.render(scene, cam);
    if (a.tris) tris.push(a.tris);
    scene.remove(a.root);
  }
  return { tris: Math.max(0, ...tris) };
}

/** 선수 한 명이 더하는 그리기 호출(외곽선 포함, 그림자 빼고)과 삼각형 */
function cost(o) {
  const a = actorOf(o);
  if (a.blob) a.blob.visible = false;
  const count = () => { renderer.shadowMap.enabled = false; renderer.info.reset(); renderer.render(scene, cam); renderer.shadowMap.enabled = true; return renderer.info.render.calls; };
  cam.position.set(0, 1, 5);
  cam.lookAt(0, 1, 0);
  a.animator.pose('idle', 0.1);
  const empty = count();
  scene.add(a.root);
  a.root.updateMatrixWorld(true);
  const full = count();
  scene.remove(a.root);
  return { calls: full - empty, tris: a.skinned.geometry.index.count / 3 };
}

/** 클립 전체에서: 쉬는 자세보다 모서리가 가장 많이 늘어난 배수, 두 배 넘게 늘어난 모서리의 비율(%), 수가 아닌 자리 */
function measure(o, clips, frames = 16) {
  const a = actorOf(o);
  const g = a.skinned.geometry;
  const n = g.attributes.position.count;
  const rest = g.attributes.position.array;
  const now = new Float32Array(n * 3);
  const v = new THREE.Vector3();
  const len = (A, p, q) => Math.hypot(A[p * 3] - A[q * 3], A[p * 3 + 1] - A[q * 3 + 1], A[p * 3 + 2] - A[q * 3 + 2]);
  const edges = [];
  for (let i = 0; i < g.index.count; i++) {
    const p = g.index.array[i];
    const q = g.index.array[i % 3 === 2 ? i - 2 : i + 1];
    const L = len(rest, p, q);
    if (L > 0.012) edges.push([p, q, L]);
  }
  scene.add(a.root);
  const out = {};
  for (const c of clips) {
    let max = 0; let over = 0; let bad = 0;
    for (let f = 0; f < frames; f++) {
      a.animator.pose(c, chars.lib.meta(c).dur * f / (frames - 1));
      a.root.updateMatrixWorld(true);
      a.skinned.skeleton.update();
      for (let i = 0; i < n; i++) {
        v.fromArray(rest, i * 3);
        a.skinned.applyBoneTransform(i, v);
        v.toArray(now, i * 3);
        if (!Number.isFinite(v.x + v.y + v.z)) bad += 1;
      }
      for (const [p, q, L] of edges) { const s = len(now, p, q) / L; max = Math.max(max, s); if (s > 2) over += 1; }
    }
    out[c] = { max: +max.toFixed(2), over2: +(100 * over / edges.length / frames).toFixed(3), bad };
  }
  scene.remove(a.root);
  return out;
}

/** GLB 의 뼈를 임시 몸(buildPlaceholder)의 뼈와 견준다 */
function bones() {
  const ph = buildPlaceholder(data.getHero('yi_sunsin'), RED, 'FIELD');
  ph.scene.updateMatrixWorld(true);
  glb.scene.updateMatrixWorld(true);
  const up = (b) => (b.parent && b.parent.isBone ? b.parent.name : null);
  const v = new THREE.Vector3();
  const w = new THREE.Vector3();
  const still = new THREE.Quaternion();
  const out = { want: ph.skinned.skeleton.bones.length, have: part.head.skeleton.bones.length, names: true, parents: true, move: 0, turn: 0 };
  ph.skinned.skeleton.bones.forEach((b, i) => {
    const g = part.head.skeleton.bones[i];
    if (!g || g.name !== b.name) { out.names = false; return; }
    if (up(b) !== up(g)) out.parents = false;
    out.move = Math.max(out.move, b.getWorldPosition(v).distanceTo(g.getWorldPosition(w)));
    out.turn = Math.max(out.turn, g.quaternion.angleTo(still));
  });
  return out;
}

function atlas(o) {
  const c = document.createElement('canvas');
  [c.width, c.height] = uv.size;
  paint(c.getContext('2d'), uv, o);
  return c.toDataURL();
}

window.__gen = { sheet, atlas, bones, measure, cost, names: chars.lib.names(), warns };
