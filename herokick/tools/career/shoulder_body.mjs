// tools/career/shoulder_body.mjs — 어깨 검사의 몸과 자세 (node, 그림판 없이). shoulder_check.mjs 가 쓴다. 담당 tools.
//   ordinary(root, 'slim'|'normal'|'big', 긴소매) · hero(root, id) · human()  → 몸 { name, idx, part, pose(P) → 점들, joints() }
//   몸은 --root 의 파일을 그대로 읽는다: 뼈가 늘어도(도우미 뼈) 연결 값이 바뀌어도 여기는 그대로다.
//   run-time 에 움직이는 도우미 뼈(src/gfx/chars/shoulder.js)는 여기서 흉내 내지 않는다: 그런 나무의 일반 선수는 shoulder_live.mjs 가 게임의 코드로 잰다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readGLB } from '../pipeline/lib/glbio.mjs';
import { buildModel, readAccessor } from '../pipeline/lib/glb.js';
import { Rig, CPose, applyPose, qmul, qconj, qnorm } from '../pipeline/lib/skel.js';
import { DIRS, un, sub, dot, cross } from './shoulder_shape.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), DEG = Math.PI / 180;
export const arc = (a, b) => { const c = cross(a, b), d = dot(a, b); return d < -0.9999 ? [0, 0, 1, 0] : qnorm([c[0], c[1], c[2], 1 + d]); };
const axis = (v, a) => { const u = un(v), s = Math.sin(a / 2); return [u[0] * s, u[1] * s, u[2] * s, Math.cos(a / 2)]; };

/** GLB 하나 → 몸. pick(이름) = 넣을 조각과 그 표시, mix(이름) = 셰이프 키의 몫 */
function load(name, file, pick, mix = null) {
  const g = readGLB(file), model = buildModel(g), rig = new Rig(model), J = g.json, parts = [], P = new CPose();
  let nv = 0, ni = 0;
  for (const n of J.nodes) {
    if (n.mesh == null) continue;
    for (const p of J.meshes[n.mesh].primitives) {
      const tag = pick(n.name || ''); if (!tag) continue;
      const A = p.attributes, pos = Float32Array.from(readAccessor(g, A.POSITION, true)), W = Float32Array.from(readAccessor(g, A.WEIGHTS_0, true)), I = Uint16Array.from(readAccessor(g, A.JOINTS_0)), ix = readAccessor(g, p.indices);
      if (mix && p.targets) p.targets.forEach((t, k) => { if (mix[k]) { const d = readAccessor(g, t.POSITION, true); for (let i = 0; i < pos.length; i++) pos[i] += d[i] * mix[k]; } });
      if (n.scale || n.translation) { const s = n.scale || [1, 1, 1], t = n.translation || [0, 0, 0]; if (!model.skin) for (let i = 0; i < pos.length; i++) pos[i] = pos[i] * s[i % 3] + t[i % 3]; }
      for (let v = 0; v < W.length; v += 4) { const s = W[v] + W[v + 1] + W[v + 2] + W[v + 3] || 1; for (let k = 0; k < 4; k++) W[v + k] /= s; }
      parts.push({ tag, pos, W, I, ix, v0: nv }); nv += pos.length / 3; ni += ix.length;
    }
  }
  const rest = new Float32Array(nv * 3), W = new Float32Array(nv * 4), I = new Uint16Array(nv * 4), idx = new Uint32Array(ni), tag = new Uint8Array(ni / 3), out = new Float32Array(nv * 3); let o = 0;
  for (const p of parts) { rest.set(p.pos, p.v0 * 3); W.set(p.W, p.v0 * 4); I.set(p.I, p.v0 * 4); for (let i = 0; i < p.ix.length; i++) { if (!(i % 3)) tag[(o + i) / 3] = p.tag; idx[o + i] = p.ix[i] + p.v0; } o += p.ix.length; }
  const at = (k) => { const j = rig.key.get(k); return j == null ? null : [rig.world[j * 16 + 12], rig.world[j * 16 + 13], rig.world[j * 16 + 14]]; };
  const body = {
    name, rig, idx, tag, rest, W, I, P, count: nv, names: model.skin.names, extra: model.skin.names.filter((n) => !/^(Hips|Spine\d*|neck|Head|(Left|Right)(Shoulder|Scap|Arm|ForeArm|Hand|UpLeg|Leg|Foot|ToeBase)|head_end|headfront)$/i.test(n.replace(/^.*:/, ''))),
    skin(to = out) {
      const m = rig.jm;
      for (let v = 0; v < nv; v++) {
        const x = rest[v * 3], y = rest[v * 3 + 1], z = rest[v * 3 + 2]; let a = 0, b = 0, c = 0;
        for (let k = 0; k < 4; k++) { const w = W[v * 4 + k]; if (!w) continue; const j = I[v * 4 + k] * 12; a += w * (m[j] * x + m[j + 1] * y + m[j + 2] * z + m[j + 3]); b += w * (m[j + 4] * x + m[j + 5] * y + m[j + 6] * z + m[j + 7]); c += w * (m[j + 8] * x + m[j + 9] * y + m[j + 10] * z + m[j + 11]); }
        to[v * 3] = a; to[v * 3 + 1] = b; to[v * 3 + 2] = c;
      }
      return to;
    },
    at, joints() { const q = {}; for (const k of ['spine1', 'spine2', 'neck', 'head', 'shoulderL', 'armL', 'forearmL', 'handL', 'shoulderR', 'armR', 'forearmR', 'handR']) q[k] = at(k); return q; },
    apply() { applyPose(rig, P); return this; },
  };
  P.clear(); body.apply(); body.restJ = body.joints();
  return body;
}

const BUILD = { slim: [1, 0], normal: [0, 0], big: [0, 1] };
/** 일반 선수: 몸통과 팔에 걸리는 조각만. 표시 1 윗옷 · 2 팔(살 또는 긴 소매) · 3 손 · 4 머리와 목 */
export function ordinary(root, build = 'normal', long = false) {
  const T = { shirt: 1, [long ? 'gk_sleeves' : 'arms']: 2, [long ? 'gk_gloves' : 'hands']: 3, head: 4 };
  return load(`일반 ${build}${long ? ' 긴소매' : ''}`, path.join(root, 'assets/chars/generic.glb'), (n) => T[n] || 0, BUILD[build]);
}
export const hero = (root, id) => load(id, path.join(root, 'assets/heroes', id + '.glb'), () => 1);
export const heroIds = (root) => fs.readdirSync(path.join(root, 'assets/heroes')).filter((f) => f.endsWith('.glb')).map((f) => f.slice(0, -4)).sort();
/** 사람: MakeHuman 의 바탕 몸 (CC0). 어깨뼈 끝의 작은 뼈(Scap)는 팔이 오른 각의 40% 를 진다 */
export const human = () => { const b = load('사람', path.join(HERE, 'shoulder_human.glb'), () => 1); b.scap = 0.4; return b; };

/** 어깨뼈가 사람만큼 따라간 각(도): 팔이 lift 도, 앞(z)으로 f · 옆으로 s 만큼 향할 때 [올림, 앞으로] */
export function follow(lift, dir) { const up = Math.max(0, Math.min(30, (lift - 30) * 0.19)), out = Math.sin(Math.min(90, lift) * DEG); return [up, 17 * out * Math.max(-1, Math.min(1, dir[2]))]; }

/** 두 팔을 dir 쪽으로 lift 도 든다 (0 = 옆구리에 늘어뜨림). clav = [올림, 앞으로] 도 (빼면 사람만큼), bend = 팔꿈치 */
export function raise(body, lift, way, { clav = null, bend = 12 } = {}) {
  const P = body.P.clear(), R = body.restJ, a = lift * DEG, h = DIRS[way], c = clav || follow(lift, h);
  for (const s of ['L', 'R']) {
    const m = s === 'L' ? 1 : -1, aim = un([m * h[0] * Math.sin(a), -Math.cos(a), h[2] * Math.sin(a)]);
    const C = qmul(axis([0, 1, 0], -m * c[1] * DEG), axis([0, 0, 1], m * c[0] * DEG)), from = un(sub(R['forearm' + s], R['arm' + s])), W = arc(from, aim);
    P.q('shoulder' + s).splice(0, 4, ...C);
    let D = qnorm(qmul(qconj(C), W));
    const j = body.scap ? body.rig.key.get(s === 'L' ? 'leftscap' : 'rightscap') : null;
    if (j != null) { const t = body.scap, S = qnorm([D[0] * t, D[1] * t, D[2] * t, 1 + (D[3] - 1) * t].map((v) => (D[3] < 0 ? -v : v))); P.q(s === 'L' ? 'leftscap' : 'rightscap').splice(0, 4, ...S); D = qnorm(qmul(qconj(S), D)); }
    P.q('arm' + s).splice(0, 4, ...D);
    if (bend) { const f = un(sub(R['hand' + s], R['forearm' + s])), n = cross(from, f), k = Math.hypot(...n) > 0.05 ? n : [0, 0, 1], now = Math.acos(Math.max(-1, Math.min(1, dot(from, f)))) / DEG; P.q('forearm' + s).splice(0, 4, ...axis(k, (bend - now) * DEG)); }
  }
  for (const q of P.rot.values()) q.set = true;
  body.apply();
  return body.skin();
}
