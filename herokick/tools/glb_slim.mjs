#!/usr/bin/env node
// tools/glb_slim.mjs — GLB 에서 게임이 읽지 않는 것을 덜어 낸다 (받는 양 줄이기). 모양은 그대로다.
//   node tools/glb_slim.mjs [--check] [파일 …]          파일을 주지 않으면 assets/heroes/*.glb 와 assets/props/stands_kit.glb
// · 영웅: 리깅할 때 덤으로 붙은 애니메이션을 뺀다. 게임의 동작은 clips/ 의 묶음에서만 온다 (animlib.js) — 영웅 하나에 약 55 KB.
// · stands_kit: 법선 → 8비트, 색 → 16비트, 0 … 1 안의 UV → 16비트 (KHR_mesh_quantization, three 가 바로 읽는다). 위치는 건드리지 않는다.
// · 둘 다: 쓰이지 않게 된 자료를 버리고, 자료 칸(bufferView)을 종류마다 하나로 모으고, 노드의 숫자를 float32 의 정밀도(아홉 자리)로 적는다.
// 영웅이나 stands_kit 을 새로 만들었으면 다시 돌린다. 두 번 돌려도 결과가 같다. --check 는 쓰지 않고 줄일 것이 남았는지만 본다.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SIZE = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }, WIDE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const ARR = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const pad4 = (n) => (n + 3) & ~3;

export function readGLB(buf) {
  if (buf.readUInt32LE(0) !== 0x46546c67) throw new Error('GLB 이 아니다');
  const n = buf.readUInt32LE(12), json = JSON.parse(buf.subarray(20, 20 + n).toString('utf8')), at = 20 + n;
  return { json, bin: at + 8 <= buf.length ? buf.subarray(at + 8, at + 8 + buf.readUInt32LE(at)) : Buffer.alloc(0) };
}
export function writeGLB(json, bin) {
  let j = Buffer.from(JSON.stringify(json), 'utf8');
  j = Buffer.concat([j, Buffer.alloc(pad4(j.length) - j.length, 0x20)]);
  const b = Buffer.concat([bin, Buffer.alloc(pad4(bin.length) - bin.length)]), out = Buffer.alloc(28 + j.length + b.length);
  out.writeUInt32LE(0x46546c67, 0); out.writeUInt32LE(2, 4); out.writeUInt32LE(out.length, 8);
  out.writeUInt32LE(j.length, 12); out.writeUInt32LE(0x4e4f534a, 16); j.copy(out, 20);
  out.writeUInt32LE(b.length, 20 + j.length); out.writeUInt32LE(0x004e4942, 24 + j.length); b.copy(out, 28 + j.length);
  return out;
}

/** 접근자 하나 → 빈틈없는 배열 */
function take(J, bin, a) {
  const A = J.accessors[a], V = J.bufferViews[A.bufferView], w = WIDE[A.type], s = SIZE[A.componentType], step = V.byteStride || w * s, from = (V.byteOffset || 0) + (A.byteOffset || 0);
  if (A.sparse) throw new Error('sparse 접근자는 다루지 않는다');
  const out = new ARR[A.componentType](A.count * w), raw = Buffer.from(out.buffer);
  for (let i = 0; i < A.count; i++) bin.copy(raw, i * w * s, from + i * step, from + i * step + w * s);
  return out;
}

export function slimGLB(buf, { anims = true, quant = false } = {}) {
  const { json: J, bin } = readGLB(buf);
  if (anims) delete J.animations;
  const use = new Map();                                  // 옛 접근자 → { kind, data, A }
  const want = (a, kind) => { if (a !== undefined && !use.has(a)) use.set(a, { kind, A: J.accessors[a], data: take(J, bin, a) }); };
  for (const m of J.meshes || []) for (const p of m.primitives) {
    if (p.targets || p.extensions) throw new Error('모르는 도형 꼴');
    for (const k in p.attributes) want(p.attributes[k], k);
    want(p.indices, 'INDEX');
  }
  for (const s of J.skins || []) want(s.inverseBindMatrices, 'SKIN');
  for (const an of J.animations || []) for (const s of an.samplers) { want(s.input, 'ANIM'); want(s.output, 'ANIM'); }

  let quantized = false;
  if (quant) for (const u of use.values()) {
    if (u.A.componentType !== 5126) continue;
    const vals = u.data, all01 = vals.every((v) => v >= 0 && v <= 1);
    const to = u.kind === 'NORMAL' ? [5120, 127] : (u.kind === 'COLOR_0' || u.kind === 'TEXCOORD_0') && all01 ? [5123, 65535] : null;
    if (!to) continue;
    u.data = Float64Array.from(vals, (v) => Math.round(v * to[1]));
    u.data = new ARR[to[0]](u.data);
    u.A = { ...u.A, componentType: to[0], normalized: true };
    quantized = true;
  }
  if (quantized) for (const k of ['extensionsUsed', 'extensionsRequired']) J[k] = [...new Set([...(J[k] || []), 'KHR_mesh_quantization'])];

  // 자료 칸: 종류 · 한 점의 크기마다 하나. 꼭짓점 자료는 네 바이트로 맞춘다
  const views = new Map(), accessors = [], bufferViews = [], blobs = [], idx = new Map();
  for (const [old, u] of use) {
    const w = WIDE[u.A.type], s = SIZE[u.A.componentType], tight = w * s, vertex = !['INDEX', 'SKIN', 'ANIM'].includes(u.kind), step = vertex ? pad4(tight) : tight;
    const key = vertex ? 'V' + step : u.kind === 'INDEX' ? 'I' : 'X', v = views.get(key) || { key, step: vertex && step !== tight ? step : 0, vertex, parts: [], size: 0 };
    if (vertex && step !== tight) v.step = step;
    views.set(key, v);
    const raw = Buffer.from(u.data.buffer, u.data.byteOffset, u.data.byteLength), blob = Buffer.alloc(pad4(step * u.A.count));
    for (let i = 0; i < u.A.count; i++) raw.copy(blob, i * step, i * tight, (i + 1) * tight);
    const A = { bufferView: key, byteOffset: v.size, componentType: u.A.componentType, count: u.A.count, type: u.A.type };
    if (u.A.normalized) A.normalized = true;
    if (u.kind === 'POSITION') for (const k of ['min', 'max']) A[k] = u.A[k];
    if (!A.byteOffset) delete A.byteOffset;
    v.parts.push(blob); v.size += blob.length;
    idx.set(old, accessors.push(A) - 1);
  }
  let at = 0;
  const viewAt = new Map();
  const push = (b, extra) => { bufferViews.push({ buffer: 0, ...(at ? { byteOffset: at } : null), byteLength: b.length, ...extra }); blobs.push(b); at += pad4(b.length); if (b.length % 4) blobs.push(Buffer.alloc(pad4(b.length) - b.length)); return bufferViews.length - 1; };
  for (const v of views.values()) viewAt.set(v.key, push(Buffer.concat(v.parts), { ...(v.vertex ? { byteStride: Number(v.key.slice(1)), target: 34962 } : v.key === 'I' ? { target: 34963 } : null) }));
  for (const A of accessors) A.bufferView = viewAt.get(A.bufferView);
  for (const im of J.images || []) { const V = J.bufferViews[im.bufferView]; im.bufferView = push(Buffer.from(bin.subarray(V.byteOffset || 0, (V.byteOffset || 0) + V.byteLength))); }
  for (const m of J.meshes || []) for (const p of m.primitives) { for (const k in p.attributes) p.attributes[k] = idx.get(p.attributes[k]); if (p.indices !== undefined) p.indices = idx.get(p.indices); }
  for (const s of J.skins || []) if (s.inverseBindMatrices !== undefined) s.inverseBindMatrices = idx.get(s.inverseBindMatrices);
  for (const an of J.animations || []) for (const s of an.samplers) { s.input = idx.get(s.input); s.output = idx.get(s.output); }
  J.accessors = accessors; J.bufferViews = bufferViews; J.buffers = [{ byteLength: at }];
  const nine = (x) => (typeof x === 'number' ? Number(x.toPrecision(9)) : x);
  for (const n of J.nodes || []) for (const k of ['translation', 'rotation', 'scale', 'matrix']) if (n[k]) n[k] = n[k].map(nine);
  for (const A of accessors) for (const k of ['min', 'max']) if (A[k]) A[k] = A[k].map(nine);
  return writeGLB(J, Buffer.concat(blobs));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), check = args.includes('--check'), files = args.filter((a) => !a.startsWith('--'));
  const H = path.join(ROOT, 'assets/heroes'), KIT = path.join(ROOT, 'assets/props/stands_kit.glb');
  const list = files.length ? files.map((f) => path.resolve(f)) : [...fs.readdirSync(H).filter((f) => f.endsWith('.glb')).sort().map((f) => path.join(H, f)), KIT];
  let a = 0, b = 0, left = 0;
  for (const f of list) {
    const old = fs.readFileSync(f), out = slimGLB(old, { quant: path.basename(f) === 'stands_kit.glb' });
    a += old.length; b += out.length;
    if (out.equals(old)) continue;
    left++;
    if (!check) { fs.writeFileSync(f + '.new', out); fs.renameSync(f + '.new', f); }
  }
  console.log(`GLB ${list.length}개: ${(a / 1e6).toFixed(2)} MB → ${(b / 1e6).toFixed(2)} MB, ${check ? '줄일 것이 남은' : '바꾼'} 파일 ${left}개`);
  if (check && left) process.exit(1);
}
