// tools/pipeline/lib/heroglb.mjs — 영웅 GLB 검사 (ARCHITECTURE 13.3 의 규격 · PIPELINE.md ②–⑤ 의 검수 기준). 읽기만 한다.
//   inspectStatic(path)  → 리깅 전 정지 모델: 삼각형 · 상자 · 앞 방향 추정 · A자세 폭 · 그림
//   inspectRigged(path)  → 리깅된 모델: 뼈 수 · 필수 뼈 · 키 · 발 높이 · 앞(+Z) · 왼쪽(+X) · 클립 · 확장 · 그림
// 문제는 problems[](실패) 와 warnings[](눈으로 볼 것) 로 나눈다.
import fs from 'node:fs';
import { parseGLB, buildModel } from './glb.js';
import { Rig } from './skel.js';
import { readJSON, PIPE } from './names.mjs';
import path from 'node:path';

const SPEC = readJSON(path.join(PIPE, 'asset_specs.json')).hero;
const OK_EXT = new Set(['KHR_mesh_quantization', 'EXT_texture_webp', 'KHR_texture_transform', 'KHR_materials_emissive_strength']);

function load(file) {
  const b = fs.readFileSync(file);
  const g = parseGLB(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
  return { g, M: buildModel(g), bytes: b.length };
}

function bbox(M) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const p of M.prims) for (let i = 0; i < p.pos.length; i += 3) for (let k = 0; k < 3; k++) { const v = p.pos[i + k]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }
  return { lo, hi, size: hi.map((v, k) => v - lo[k]) };
}

const r3 = (v) => Math.round(v * 1000) / 1000;

/** 리깅 전 정지 모델 (Tripo 결과 · blender_clean · orient 뒤) */
export function inspectStatic(file, { oriented = false } = {}) {
  const { g, M, bytes } = load(file), b = bbox(M), problems = [], warnings = [];
  const tris = M.stats.tris;
  if (tris > SPEC.glb.maxTris) problems.push(`삼각형 ${tris} > ${SPEC.glb.maxTris}`);
  if (!M.images.length) warnings.push('그림(텍스처)이 없음');
  if (M.skin) warnings.push('이미 뼈대가 있음 (정지 모델 검사)');
  const [W, H, D] = b.size;
  const out = { file, bytes, tris, size: b.size.map(r3), images: M.images.map((i) => i.mime), problems, warnings };
  if (oriented) {
    if (Math.abs(b.lo[1]) > 0.005) problems.push(`발 높이 y ${r3(b.lo[1])} ≠ 0`);
    // 앞 = +Z: 발끝(아래 4%)이 발목 높이(10–16%)보다 +Z 쪽으로 더 나왔나 (orient.mjs auto 와 같은 잣대)
    const ext = (y0, y1) => { let zmax = -1e9, zmin = 1e9; for (const p of M.prims) for (let i = 0; i < p.pos.length; i += 3) { const y = (p.pos[i + 1] - b.lo[1]) / H; if (y < y0 || y > y1) continue; zmax = Math.max(zmax, p.pos[i + 2]); zmin = Math.min(zmin, p.pos[i + 2]); } return [zmin, zmax]; };
    const f = ext(0, 0.04), a = ext(0.1, 0.16), toeFront = f[1] - a[1], toeBack = a[0] - f[0];
    out.toe = { front: r3(toeFront), back: r3(toeBack) };
    if (!(toeFront > toeBack)) problems.push(`발끝이 +Z 쪽이 아님 (앞 ${r3(toeFront)} · 뒤 ${r3(toeBack)}) — orient.mjs 의 front 를 직접 주어 다시`);
    out.aPose = r3(W / H);
    if (W / H < 0.45) warnings.push(`팔 폭/키 ${r3(W / H)} — 팔이 몸에 붙었을 수 있음 (PIPELINE ① 고르는 기준: 겨드랑이가 보이게)`);
    if (D > W) warnings.push('앞뒤 폭이 좌우 폭보다 큼 — 팔 벌린 쪽이 좌우가 맞는지 4방향 그림으로 확인');
  }
  out.ok = !problems.length;
  return out;
}

/** 리깅된 모델 (Meshy 결과 · 또는 pack 뒤의 게임 GLB) */
export function inspectRigged(file) {
  const { g, M, bytes } = load(file), problems = [], warnings = [];
  const out = { file, bytes, tris: M.stats.tris, joints: M.stats.joints, anims: M.anims.map((a) => ({ name: a.name, duration: r3(a.duration) })), images: M.images.map((i) => i.mime), problems, warnings };
  const req = (g.json.extensionsRequired ?? []).filter((e) => !OK_EXT.has(e));
  if (req.length) problems.push('게임이 못 읽는 필수 확장: ' + req.join(', '));
  if (!M.skin) { problems.push('스킨(뼈대)이 없음'); out.ok = false; return out; }
  if (M.prims.length !== 1) warnings.push(`프림 ${M.prims.length}개 — pack.mjs 는 첫 번째만 싼다`);
  if (M.stats.tris > SPEC.glb.maxTris) problems.push(`삼각형 ${M.stats.tris} > ${SPEC.glb.maxTris}`);
  if (M.stats.joints !== SPEC.glb.joints) warnings.push(`뼈 ${M.stats.joints}개 (Meshy 규칙은 ${SPEC.glb.joints})`);
  const rig = new Rig(M);
  const missing = SPEC.requiredBones.filter((k) => !rig.key.has(k));
  for (const any of SPEC.requiredOneOf) if (!any.some((k) => rig.key.has(k))) missing.push(any.join('|'));
  if (missing.length) problems.push('필수 뼈 없음: ' + missing.join(', ') + ' (게임은 대역 인형으로 간다 — ARCH 13.3)');
  out.height = r3(rig.maxY - rig.minY); out.footY = r3(rig.minY);
  if (Math.abs(rig.minY) > 0.02) problems.push(`발밑 y ${out.footY} ≠ 0`);
  if (Math.abs(out.height - SPEC.glb.height) > 0.06) problems.push(`키 ${out.height} m ≠ ${SPEC.glb.height} m (meshy_rigging 의 height_meters 는 1.8 — 영웅 키는 게임이 root.scale 로)`);
  const P = (k) => { const w = rig.boneWorld(k); return w ? [w[12], w[13], w[14]] : null; };
  const fl = P('footL'), tl = P('toeL'), fr = P('footR'), tr = P('toeR'), al = P('armL'), ar = P('armR'), ul = P('uplegL'), ur = P('uplegR');
  if (fl && tl && fr && tr) {
    out.toeZ = [r3(tl[2] - fl[2]), r3(tr[2] - fr[2])];
    if (!(tl[2] > fl[2] && tr[2] > fr[2])) problems.push(`발끝이 +Z 를 보지 않음 (발→발끝 z ${out.toeZ.join(', ')}) — 리깅 전에 orient.mjs 를 건너뛰었나 (PIPELINE ③)`);
  } else warnings.push('발끝 뼈가 없어 앞 방향을 뼈로 재지 못함');
  if (al && ar && ul && ur) {
    out.leftX = [r3(al[0]), r3(ul[0])];
    if (!(al[0] > 0 && ul[0] > 0 && ar[0] < 0 && ur[0] < 0)) problems.push('왼쪽 뼈가 +X 쪽이 아님 — 좌우가 뒤섞인 뼈대 (PIPELINE ③)');
  }
  if (!M.anims.length) warnings.push('덤 클립이 없음 (enable_animation 을 빠뜨렸나)');
  if (!M.images.length) problems.push('그림(텍스처)이 없음');
  out.ok = !problems.length;
  return out;
}

/** 클립 이름(Armature|Kick_a_Soccer_Ball|baselayer) → 원본 이름 */
export const clipSrcName = (n) => String(n).replace(/^Armature\|/, '').replace(/\|baselayer$/, '');

// ── 명령줄: node tools/pipeline/lib/heroglb.mjs <file.glb> [--rigged | --static [--oriented]] ──
import { fileURLToPath as _f2p } from 'node:url';
if (process.argv[1] && _f2p(import.meta.url) === fs.realpathSync(process.argv[1])) {
  const args = process.argv.slice(2);
  const file = args.find((a) => !a.startsWith('--'));
  if (!file || args.includes('--help') || args.includes('-h')) {
    console.log('쓰는 법: node tools/pipeline/lib/heroglb.mjs <file.glb> [--rigged | --static [--oriented]]\n  영웅 GLB 검사 (ARCH 13.3 · PIPELINE ②–⑤). --rigged(기본: 뼈가 있으면) · --static 정지 모델 · --oriented 방향을 맞춘 뒤의 기준. 결과 JSON, 실패면 끝 코드 1.');
    process.exit(args.includes('--help') || args.includes('-h') ? 0 : 2);
  }
  const rigged = args.includes('--rigged') || (!args.includes('--static') && (() => { const b = fs.readFileSync(file); return parseGLB(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)).json.skins?.length > 0; })());
  const r = rigged ? inspectRigged(file) : inspectStatic(file, { oriented: args.includes('--oriented') });
  console.log(JSON.stringify(r, null, 1));
  process.exit(r.ok ? 0 : 1);
}
