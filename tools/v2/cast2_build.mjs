// CAST-A (piece 2): the bodies of the convent, from tools/v2/gen2/bodies/ (rigged, packed, one bought motion each) to assets/v2/char3d/. Runs again at any time and gives the same files.
//   node tools/v2/cast2_build.mjs [--only nun,ghost_nun,...]
// What it does: takes the mesh and the picture as they are · cuts, renames and thins out the bought motions (a loop is closed by a cross fade) · sews on what a body lacks (SEW) · puts another picture on (tex).
// A motion in these files carries `extras` { loop, strike, speed }: char3d/clips2.js hands it to the cast under its name (docs/v2/ANIM_LIBRARY.md 12). Hand-written motions are not in the files, they are lines in clips2.js.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readGLB, writeGLB } from './char3d_glbio.mjs';
import { buildModel } from '../../src/v2/char3d/glb.js';
import { Rig, CPose, clipFromAnim, sampleClip, applyPose } from '../../src/v2/char3d/skel.js';
import { SEW } from './cast2_sew.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), argv = process.argv.slice(2), only = argv.includes('--only') ? argv[argv.indexOf('--only') + 1].split(',') : null;
const BODY = path.join(root, 'tools/v2/gen2/bodies'), OUT = path.join(root, 'assets/v2/char3d'), TEX = path.join(root, 'tools/v2/gen2/tex');
export const SPEC = {
  nun: { from: 'nun', geo: 'nun.geo', tex: 'nun.webp', clips: [{ as: 'sit_idle', cut: [1, 6.2], loop: 0.6, fps: 10 }] },
  nun_old: { from: 'nun', geo: 'nun_old.geo', tex: 'nun_old.webp', clips: [] },   // round 3: the second woman among the sisters (cast2_habit.py)
  ghost_nun: { from: 'nun', tex: 'ghost_nun.webp', sew: 'ghost_nun', clips: [] },
  agnes: { from: 'agnes', geo: 'agnes.geo', tex: 'agnes.webp', clips: [{ as: 'pack', cut: [0.4, 8.9], fps: 14, loop: 0.5 }, { f: 'nun', as: 'sit_idle', cut: [1, 6.2], loop: 0.6, fps: 10 }] },
  mirror_maid: { from: 'mirror_maid', tex: 'mirror_maid.webp', clips: [] },
  elsebeth: { from: 'elsebeth_lash', clips: [] },   // (her dance, her lash, her cup: clips2.js. The three bought motions turn half way and back and swing her legs)
  nun_young: { from: 'nun_young', geo: 'nun_young.geo', tex: 'nun_young.webp', clips: [{ as: 'sit_drink', cut: [0.5, 9.5], fps: 12, loop: 0.6 }] },
  elsebeth_old: { from: 'elsebeth_old', clips: [], tex: 'elsebeth_old.webp' },
  camilla: { from: 'camilla', tex: 'camilla.webp', clips: [] },
};
const load = (f) => { const G = readGLB(path.join(BODY, f + '.glb')), M = buildModel(G); return { G, M, rig: new Rig(M) }; };

/** points and triangles made by cast2_habit.py (the habits of the living): they take the place of the body's own */
function geo(f) { const b = fs.readFileSync(path.join(TEX, f)), { n, t, gown } = JSON.parse(b.subarray(0, 256).toString()), A = b.buffer.slice(b.byteOffset, b.byteOffset + b.length); let o = 256; const take = (T, k) => { const a = new T(A, o, k); o += k * 4; return a; }; return { pos: take(Float32Array, n * 3), nrm: take(Float32Array, n * 3), uv: take(Float32Array, n * 2), joints: take(Uint32Array, n * 4), weights: take(Float32Array, n * 4), idx: take(Uint32Array, t * 3), gown }; }

export function build(id) {
  const S = SPEC[id], B = load(S.from), { G, M, rig } = B, P = M.prims[0], sewn = S.geo ? geo(S.geo) : S.sew ? SEW[S.sew](P, M, rig) : null, V = sewn ?? P;
  const chunks = [], views = [], accessors = []; let size = 0;
  const view = (a, o = {}) => { const pad = (4 - (size % 4)) % 4; if (pad) { chunks.push(new Uint8Array(pad)); size += pad; } views.push({ buffer: 0, byteOffset: size, byteLength: a.byteLength, ...o }); chunks.push(new Uint8Array(a.buffer, a.byteOffset, a.byteLength)); size += a.byteLength; return views.length - 1; }, acc = (o) => accessors.push(o) - 1;
  const nv = V.pos.length / 3, mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for (let i = 0; i < V.pos.length; i++) { const k = i % 3; mn[k] = Math.min(mn[k], V.pos[i]); mx[k] = Math.max(mx[k], V.pos[i]); }
  const nrm = new Int8Array(nv * 4), uv = new Uint16Array(nv * 2), jn = new Uint8Array(nv * 4), wt = new Uint8Array(nv * 4);
  for (let i = 0; i < nv; i++) {
    const l = Math.hypot(V.nrm[i * 3], V.nrm[i * 3 + 1], V.nrm[i * 3 + 2]) || 1; for (let k = 0; k < 3; k++) nrm[i * 4 + k] = Math.round((V.nrm[i * 3 + k] / l) * 127); for (let k = 0; k < 2; k++) uv[i * 2 + k] = Math.round(Math.max(0, Math.min(1, V.uv[i * 2 + k])) * 65535);
    let s = 0, a = 0, b = 0; for (let k = 0; k < 4; k++) s += V.weights[i * 4 + k]; for (let k = 0; k < 4; k++) { const w = Math.round((V.weights[i * 4 + k] / (s || 1)) * 255); wt[i * 4 + k] = w; jn[i * 4 + k] = w ? V.joints[i * 4 + k] : 0; a += w; if (w > wt[i * 4 + b]) b = k; } wt[i * 4 + b] += 255 - a;
  }
  const attributes = { POSITION: acc({ bufferView: view(Float32Array.from(V.pos), { target: 34962 }), componentType: 5126, count: nv, type: 'VEC3', min: mn, max: mx }), NORMAL: acc({ bufferView: view(nrm, { target: 34962, byteStride: 4 }), componentType: 5120, normalized: true, count: nv, type: 'VEC3' }), TEXCOORD_0: acc({ bufferView: view(uv, { target: 34962 }), componentType: 5123, normalized: true, count: nv, type: 'VEC2' }), JOINTS_0: acc({ bufferView: view(jn, { target: 34962 }), componentType: 5121, count: nv, type: 'VEC4' }), WEIGHTS_0: acc({ bufferView: view(wt, { target: 34962 }), componentType: 5121, normalized: true, count: nv, type: 'VEC4' }) };
  const indices = acc({ bufferView: view(Uint16Array.from(V.idx), { target: 34963 }), componentType: 5123, count: V.idx.length, type: 'SCALAR' }), gw = V.gown, GJ = gw ? [['gownF1', gw.y1, gw.zf], ['gownF2', gw.yk, gw.zfk], ['gownB1', gw.y1, gw.zb], ['gownB2', gw.yk, gw.zbk]] : [];   // (the robe's four joints: no parent, src/v2/char3d/gown.js puts them)
  const IB = new Float32Array((M.skin.joints.length + GJ.length) * 16); IB.set(M.skin.ibm); GJ.forEach(([, y, z], i) => IB.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, -y, -z, 1], (M.skin.joints.length + i) * 16));
  const ibm = acc({ bufferView: view(IB), componentType: 5126, count: IB.length / 16, type: 'MAT4' });
  // ── motions ──
  const animations = [], PA = new CPose(), PB = new CPose();
  for (const c of S.clips) {
    const X = c.f ? load(c.f) : B, clip = clipFromAnim(X.rig, X.M.anims[0], { loop: false, rootRel: true }), [t0, t1] = c.cut, d = t1 - t0, n = Math.round(d * c.fps) + 1, times = new Float32Array(n), rot = new Map(), hip = new Float32Array(n * 3), jh = rig.key.get('hips'), keys = [...rig.key.keys()].filter((k) => !/head(end|front)|^head_|^cloth/i.test(k));
    for (const k of keys) rot.set(k, new Int16Array(n * 4));
    for (let i = 0; i < n; i++) {
      const t = (i / (n - 1)) * d; times[i] = t; sampleClip(clip, t0 + t, PA); const w = c.loop ? Math.max(0, (t - (d - c.loop)) / c.loop) : 0;
      if (w > 0) { sampleClip(clip, Math.max(0, t0 + t - d), PB); applyPose(rig, PA, PB, w * w * (3 - 2 * w)); } else applyPose(rig, PA);
      for (const k of keys) { const j = rig.key.get(k), o = rot.get(k); for (let q = 0; q < 4; q++) o[i * 4 + q] = Math.round(rig.R[j * 4 + q] * 32767); }
      hip.set(rig.T.subarray(jh * 3, jh * 3 + 3), i * 3);
    }
    const aT = acc({ bufferView: view(times), componentType: 5126, count: n, type: 'SCALAR', min: [0], max: [times[n - 1]] }), samplers = [], channels = [];
    for (const k of keys) { const o = rot.get(k); let still = true; for (let i = 4; i < o.length && still; i++) if (Math.abs(o[i] - o[i % 4]) > 40) still = false; const j = rig.key.get(k); if (still && Math.abs(o[0] - rig.restR[j * 4] * 32767) < 40 && Math.abs(o[1] - rig.restR[j * 4 + 1] * 32767) < 40 && Math.abs(o[2] - rig.restR[j * 4 + 2] * 32767) < 40) continue;
      samplers.push({ input: aT, output: acc({ bufferView: view(o), componentType: 5122, normalized: true, count: n, type: 'VEC4' }), interpolation: 'LINEAR' }); channels.push({ sampler: samplers.length - 1, target: { node: j, path: 'rotation' } }); }
    samplers.push({ input: aT, output: acc({ bufferView: view(hip), componentType: 5126, count: n, type: 'VEC3' }), interpolation: 'LINEAR' }); channels.push({ sampler: samplers.length - 1, target: { node: jh, path: 'translation' } });
    animations.push({ name: c.as, samplers, channels, extras: { loop: !!c.loop, ...(c.strike ? { strike: c.strike } : {}) } });
  }
  const im = S.tex ? fs.readFileSync(path.join(TEX, S.tex)) : M.images[P.image].bytes, image = view(new Uint8Array(im)), J = G.json;
  const nodes = J.nodes.map((n) => { const o = { name: n.name }; for (const k of ['children', 'translation', 'rotation', 'scale', 'matrix']) if (n[k]) o[k] = n[k]; if (n.mesh != null) { o.mesh = 0; if (n.skin != null) o.skin = 0; } return o; });
  const own = nodes.length; GJ.forEach(([name, y, z], i) => nodes.push({ name, translation: [0, y, z], ...(i ? {} : { extras: { gown: gw } }) })); const more = GJ.map((_, i) => own + i);
  const json = { asset: { version: '2.0', generator: 'bloodmoon tools/v2/cast2_build.mjs' }, extensionsUsed: ['EXT_texture_webp', 'KHR_mesh_quantization'], extensionsRequired: ['EXT_texture_webp', 'KHR_mesh_quantization'], scene: 0, scenes: [{ nodes: [...J.scenes[J.scene ?? 0].nodes, ...more] }], nodes,
    meshes: [{ name: 'body', primitives: [{ attributes, indices, material: 0 }] }], materials: [{ name: 'body', pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0, roughnessFactor: 0.9 } }], skins: [{ joints: [...J.skins[0].joints, ...more], inverseBindMatrices: ibm }], textures: [{ extensions: { EXT_texture_webp: { source: 0 } } }], images: [{ bufferView: image, mimeType: 'image/webp' }], accessors, bufferViews: views, ...(animations.length ? { animations } : {}) };
  const bin = new Uint8Array(size); { let o = 0; for (const c of chunks) { bin.set(c, o); o += c.byteLength; } }
  const bytes = writeGLB(path.join(OUT, id + '.glb'), json, bin);
  console.log(`${id.padEnd(13)} ${(bytes / 1024).toFixed(0)} KB · ${V.idx.length / 3} triangles · ${nv} points · picture ${(im.length / 1024).toFixed(0)} KB · ${animations.map((a) => a.name).join(', ') || 'no motion of its own'}`);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) for (const id of Object.keys(SPEC)) if (!only || only.includes(id)) build(id);
