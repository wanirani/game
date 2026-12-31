// 풍운축구 — 공용 클립 라이브러리 읽기 (브라우저 · ES 모듈). 만드는 쪽: tools/animlib/ (README.md)
//# allFunctionsCalledOnLoad
//
// 이 파일은 아무것도 import 하지 않는다. three 는 밖에서 받는다 (BRIEF §3: three 는 src/gfx/three.js 한 곳에서만 들여온다).
// 클립은 "뼈 이름 → 쉬는 자세에서 캐릭터 축으로 얼마나 돌았나"(정규 클립)로 들어 있어서, 같은 클립을 어느 영웅 뼈대에나 맞춰 THREE.AnimationClip 으로 만든다.
//
// ── 쓰는 법 ─────────────────────────────────────────────────────────────────────────────
//   import * as THREE from './three.js';
//   import { createAnimLib, eventsBetween, timeForImpact } from './animlib.js';
//
//   const lib = createAnimLib(THREE, { base: 'assets/clips/' });
//   await lib.init();                              // index.json 만 받는다 (약 50 KB, gzip 전)
//   await lib.load(['locomotion', 'shot']);        // 묶음 이름이나 클립 이름. 필요한 묶음 GLB 만, 한 번만 받는다. 인자가 없으면 전부
//
//   const hero = gltf.scene;                       // GLTFLoader 로 읽은 영웅 (SkeletonUtils.clone 한 것도 됨). 이 객체의 로컬 공간 = 모델 공간(+Z 를 봄, 발 높이 0)
//   const mixer = new THREE.AnimationMixer(hero);
//   const act = lib.action(mixer, 'shot', hero);   // = mixer.clipAction(lib.clip('shot', hero)) + 순환/한 번 · 끝 자세 유지 · 권장 배속 설정
//   act.play();
//
//   lib.clip(name, hero)        → THREE.AnimationClip (영웅 뼈대별로 캐시. 뼈 22개 전부에 트랙이 있어 앞 클립의 자세가 남지 않는다)
//   lib.meta(name)              → index.json 의 그 줄: { n, g, kind, loop, dur, speed, ev:[[초,이름]…], pts, strike, travel, moveT, mps, use … }
//                                 alias 는 대상의 메타에 자기 칸을 덮어쓴 것, mirror 는 이미 좌우를 뒤집어 적은 것
//                                 fallback:true 는 원본을 아직 사지 않아 다른 클립으로 대신하는 줄 — 이름은 그대로 쓰면 되고, 사서 다시 만들면 진짜 클립이 된다
//   lib.point(name, ev, i)      → 접촉점 { ev, t, limb, p:[x,y,z], dir:[x,y,z], spd } | null. ev 기본 'contact' (없으면 'hit'). 기준 몸(키 1.8 m · 골반 index.hip) 값
//                                 i = 같은 이름의 점이 여럿일 때 몇 번째인가 (기본 0. 예: sp_rapid 의 hit 0 · 1)
//   lib.pointOn(hero, name, ev, i) → 같은 것을 이 영웅의 뼈 길이로 다시 잰 것 (p · dir 은 THREE.Vector3, 모델 공간). 공을 발에 정확히 붙일 때
//                                 dir 은 세계 기준이다: 클립에서 뺀 이동의 속도(pts[].rv, m/s)를 더한 방향 — 날아차기 · 다이빙 헤더처럼 몸이 가면서 치는 동작에서도 공이 나갈 쪽이 맞다
//   meta.aim (도)               → 있으면 타격 순간 부위의 수평 방향이 +Z(모델의 앞)가 되게 몸을 그만큼 돌려 구운 클립이다 (처음 · 끝은 앞을 본다). 게임은 모델을 목표 쪽으로 세우고 그대로 튼다
//   그 밖에 meta 에 실리는 것: air {t:[도약, 착지], apex 골반 최고 높이 m, rise, tApex} (뜨는 동작) · dive {dir:[x,z], dist m, t, reach 초} (골키퍼 다이빙)
//   lib.scaleOf(hero)           → 영웅 골반 높이 ÷ index.hip. travel · mps · point().p 에 곱하면 그 영웅의 값(어림)
//   lib.names(group?) · lib.has(name) · lib.loaded(name) · lib.index
//
//   eventsBetween(meta, t0, t1) → 그 사이(클립 초, 1배속 기준)에 지난 이벤트 이름들. 순환 클립은 넘어간 것도 센다
//   timeForImpact(meta, tau, tauHit, total, ev) → 놀이 규칙의 시각 tau(0…total, 타격은 tauHit)를 클립 시각으로. 클립의 접촉 순간이 놀이의 타격 순간과 맞는다
//
// 좌표: +Y 위, 캐릭터는 +Z 를 본다, +X 는 캐릭터의 왼쪽. 시각은 초(1배속). ev 이름: contact(공에 닿음) hit(상대를 침) swing takeoff land body footL footR …
// 메모: 한 번짜리 클립은 끝 자세에서 멈춘다(clampWhenFinished). 수평 이동은 클립에서 빼 두었으므로(meta.travel) 캐릭터 위치는 게임이 옮긴다.

const KEYS = ['hips', 'spine', 'spine1', 'spine2', 'neck', 'head', 'shoulderL', 'armL', 'forearmL', 'handL', 'shoulderR', 'armR', 'forearmR', 'handR', 'uplegL', 'legL', 'footL', 'toeL', 'uplegR', 'legR', 'footR', 'toeR'];
const swapLR = (k) => (/L$/.test(k) ? k.slice(0, -1) + 'R' : /R$/.test(k) ? k.slice(0, -1) + 'L' : k);

// ───────────────────────── 쿼터니언 (x, y, z, w) — 배열 ─────────────────────────
function qmul(a, ao, b, bo, o, oo) {
  const ax = a[ao], ay = a[ao + 1], az = a[ao + 2], aw = a[ao + 3], bx = b[bo], by = b[bo + 1], bz = b[bo + 2], bw = b[bo + 3];
  o[oo] = aw * bx + ax * bw + ay * bz - az * by; o[oo + 1] = aw * by - ax * bz + ay * bw + az * bx;
  o[oo + 2] = aw * bz + ax * by - ay * bx + az * bw; o[oo + 3] = aw * bw - ax * bx - ay * by - az * bz;
}
const qconj = (a, ao, o) => { o[0] = -a[ao]; o[1] = -a[ao + 1]; o[2] = -a[ao + 2]; o[3] = a[ao + 3]; return o; };
function qnorm(a, o) { const l = Math.sqrt(a[o] * a[o] + a[o + 1] * a[o + 1] + a[o + 2] * a[o + 2] + a[o + 3] * a[o + 3]) || 1; a[o] /= l; a[o + 1] /= l; a[o + 2] /= l; a[o + 3] /= l; }
/** 열쇠마다 out = 고르게(A · q · B): qmul 둘과 qnorm 을 이은 것과 끝자리까지 같다 (클립을 푸는 일 · 굽는 일의 거의 전부라 펴서 쓴다) */
function turnAll(A, q, B, out, n) {
  const ax = A[0], ay = A[1], az = A[2], aw = A[3], bx = B[0], by = B[1], bz = B[2], bw = B[3];
  for (let i = 0; i < n * 4; i += 4) {
    const qx = q[i], qy = q[i + 1], qz = q[i + 2], qw = q[i + 3];
    const x = aw * qx + ax * qw + ay * qz - az * qy, y = aw * qy - ax * qz + ay * qw + az * qx, z = aw * qz + ax * qy - ay * qx + az * qw, w = aw * qw - ax * qx - ay * qy - az * qz;
    out[i] = w * bx + x * bw + y * bz - z * by; out[i + 1] = w * by - x * bz + y * bw + z * bx; out[i + 2] = w * bz + x * by - y * bx + z * bw; out[i + 3] = w * bw - x * bx - y * by - z * bz;
    const l = Math.sqrt(out[i] * out[i] + out[i + 1] * out[i + 1] + out[i + 2] * out[i + 2] + out[i + 3] * out[i + 3]) || 1; out[i] /= l; out[i + 1] /= l; out[i + 2] /= l; out[i + 3] /= l;
  }
}
/** 푼 자리에 그대로: q = 고르게(P · (q · L) · B), 앞 열쇠와 부호를 맞춘다 */
function bareAll(P, p, q, L, B, n) {
  const px = P[p], py = P[p + 1], pz = P[p + 2], pw = P[p + 3], lx = L[0], ly = L[1], lz = L[2], lw = L[3], bx = B[0], by = B[1], bz = B[2], bw = B[3];
  for (let i = 0; i < n * 4; i += 4) {
    const qx = q[i], qy = q[i + 1], qz = q[i + 2], qw = q[i + 3];
    const x = qw * lx + qx * lw + qy * lz - qz * ly, y = qw * ly - qx * lz + qy * lw + qz * lx, z = qw * lz + qx * ly - qy * lx + qz * lw, w = qw * lw - qx * lx - qy * ly - qz * lz;
    const u = pw * x + px * w + py * z - pz * y, v = pw * y - px * z + py * w + pz * x, r = pw * z + px * y - py * x + pz * w, s = pw * w - px * x - py * y - pz * z;
    q[i] = s * bx + u * bw + v * bz - r * by; q[i + 1] = s * by - u * bz + v * bw + r * bx; q[i + 2] = s * bz + u * by - v * bx + r * bw; q[i + 3] = s * bw - u * bx - v * by - r * bz;
    const l = Math.sqrt(q[i] * q[i] + q[i + 1] * q[i + 1] + q[i + 2] * q[i + 2] + q[i + 3] * q[i + 3]) || 1; q[i] /= l; q[i + 1] /= l; q[i + 2] /= l; q[i + 3] /= l;
    if (i && q[i - 4] * q[i] + q[i - 3] * q[i + 1] + q[i - 2] * q[i + 2] + q[i - 1] * q[i + 3] < 0) { q[i] = -q[i]; q[i + 1] = -q[i + 1]; q[i + 2] = -q[i + 2]; q[i + 3] = -q[i + 3]; }
  }
}
function qrot(q, qo, v, o) {   // o = q · v
  const x = v[0], y = v[1], z = v[2], qx = q[qo], qy = q[qo + 1], qz = q[qo + 2], qw = q[qo + 3];
  const tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
  o[0] = x + qw * tx + qy * tz - qz * ty; o[1] = y + qw * ty + qz * tx - qx * tz; o[2] = z + qw * tz + qx * ty - qy * tx; return o;
}

// ───────────────────────── 뼈 이름 → 정규 이름 ─────────────────────────
/** 'mixamorig:LeftForeArm' · 'L_Forearm' · 'LeftForeArm' … → 'forearmL'. 모르는 이름은 소문자 그대로 (tools/pipeline/lib/skel.js 와 같은 규칙) */
export function boneKey(name) {
  const n = String(name).replace(/^.*[:|]/, '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const side = /left|^l(?=[a-z])|l$/.test(n) && !/^(leg|lower)/.test(n) ? (/left/.test(n) ? 'L' : '') : '';
  const S = /left/.test(n) ? 'L' : /right/.test(n) ? 'R' : side;
  const b = n.replace(/left|right/g, '');
  if (/end$|front$|top$/.test(b)) return n;
  if (/hips|pelvis/.test(b)) return 'hips';
  if (/spine/.test(b)) { const k = b.match(/(\d+)$/); const i = k ? Number(k[1]) : 0; return i <= 0 ? 'spine' : i === 1 ? 'spine1' : 'spine2'; }
  if (/chest/.test(b)) return 'spine2';
  if (/neck/.test(b)) return 'neck';
  if (/^head/.test(b)) return 'head';
  if (!S) return n;
  if (/shoulder|clavicle/.test(b)) return 'shoulder' + S;
  if (/forearm|lowerarm/.test(b)) return 'forearm' + S;
  if (/hand/.test(b)) return /thumb|index|middle|ring|pinky|finger/.test(b) ? n : 'hand' + S;
  if (/arm/.test(b)) return 'arm' + S;
  if (/upleg|thigh|upperleg/.test(b)) return 'upleg' + S;
  if (/toe/.test(b)) return 'toe' + S;
  if (/foot/.test(b)) return 'foot' + S;
  if (/leg|calf|shin/.test(b)) return 'leg' + S;
  return n;
}
/** 이름표 붙이기: items = [{name, parent(번호|-1), children[번호…]}] → Map(정규 이름 → 번호). 척추는 골반에서 가까운 순서로 spine · spine1 · spine2 (Meshy 는 번호가 거꾸로다) */
function keyMap(items) {
  const key = new Map(), keyOf = new Array(items.length).fill(null);
  items.forEach((it, i) => { const k = boneKey(it.name); if (!key.has(k)) { key.set(k, i); keyOf[i] = k; } });
  const chain = []; let cur = key.get('hips');
  while (cur != null) { const nx = items[cur].children.find((c) => /^spine/.test(keyOf[c] ?? '')); if (nx == null) break; chain.push(nx); cur = nx; }
  if (chain.length) {
    for (const k of ['spine', 'spine1', 'spine2']) key.delete(k);
    const names = chain.length === 1 ? ['spine'] : chain.length === 2 ? ['spine', 'spine2'] : ['spine', 'spine1', 'spine2'];
    chain.slice(0, 3).forEach((j, i) => { key.set(names[i], j); keyOf[j] = names[i]; });
  }
  return key;
}

// ───────────────────────── 묶음 GLB → 정규 클립 ─────────────────────────
function parseGLB(buf) {
  const dv = new DataView(buf);
  if (dv.byteLength < 20 || dv.getUint32(0, true) !== 0x46546c67) throw new Error('animlib: not a GLB');
  const total = Math.min(dv.getUint32(8, true), dv.byteLength); let off = 12, json = null, bin = null;
  while (off + 8 <= total) {
    const len = dv.getUint32(off, true), type = dv.getUint32(off + 4, true);
    if (type === 0x4e4f534a) json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, off + 8, len)));
    else if (type === 0x004e4942 && !bin) bin = new DataView(buf, off + 8, len);
    off += 8 + len;
  }
  if (!json) throw new Error('animlib: GLB without JSON');
  return { json, bin };
}
function accessor(g, index) {   // → Float32Array (정규화 정수는 실수로). 한 클립의 줄들은 같은 시각표를 가리킨다: 방금 읽은 것이면 그것을 준다
  if (g.last === index) return g.clock;
  const a = g.json.accessors[index], n = { SCALAR: 1, VEC3: 3, VEC4: 4 }[a.type], bv = g.json.bufferViews[a.bufferView];
  const base = (bv.byteOffset ?? 0) + (a.byteOffset ?? 0), out = new Float32Array(a.count * n);
  const size = a.componentType === 5126 ? 4 : a.componentType === 5122 ? 2 : 1, stride = bv.byteStride || size * n, at = g.bin.byteOffset + base;
  if (stride === size * n && size > 1 && at % size === 0) {      // 이어져 담긴 것(우리 묶음은 모두 그렇다)은 배열로 바로 읽는다
    if (size === 4) out.set(new Float32Array(g.bin.buffer, at, out.length));
    else { const v = new Int16Array(g.bin.buffer, at, out.length); for (let i = 0; i < v.length; i++) out[i] = v[i] === -32768 ? -1 : v[i] / 32767; }
    if (n === 1) { g.last = index; g.clock = out; }
    return out;
  }
  for (let i = 0; i < a.count; i++) for (let k = 0; k < n; k++) {
    const o = base + i * stride + k * size;
    out[i * n + k] = a.componentType === 5126 ? g.bin.getFloat32(o, true) : a.componentType === 5122 ? Math.max(-1, g.bin.getInt16(o, true) / 32767) : Math.max(-1, g.bin.getInt8(o) / 127);
  }
  return out;
}
/** 묶음 GLB → 클립을 푸는 함수 (이름) → 정규 클립 {dur, rot: Map(key → {times, q}), root: {times, p} | null} | null. 클립은 부를 때 하나씩 푼다: 한 경기에 쓰는 것은 묶음의 절반이다 */
function openGroup(buf) {
  const g = parseGLB(buf), J = g.json, N = J.nodes.length;
  const nodes = J.nodes.map((n) => ({ name: n.name ?? '', parent: -1, children: n.children ?? [], t: n.translation ?? [0, 0, 0], r: n.rotation ?? [0, 0, 0, 1], s: n.scale ?? [1, 1, 1] }));
  nodes.forEach((n, i) => { for (const c of n.children) nodes[c].parent = i; });
  const order = []; const visit = (i) => { order.push(i); for (const c of nodes[i].children) visit(c); }; nodes.forEach((n, i) => { if (n.parent < 0) visit(i); });
  // 묶음에 든 기준 뼈대의 쉬는 자세: 세계 회전 · 부모의 세계 회전(P) · 부모까지의 크기 · 골반 높이
  const WR = new Float32Array(N * 4), PR = new Float32Array(N * 4), WS = new Float32Array(N), WP = new Float32Array(N * 3), v = [0, 0, 0];
  for (const i of order) {
    const p = nodes[i].parent, n = nodes[i];
    if (p < 0) { PR.set([0, 0, 0, 1], i * 4); WS[i] = 1; WP.set(n.t, i * 3); }
    else { PR.set(WR.subarray(p * 4, p * 4 + 4), i * 4); WS[i] = WS[p] * nodes[p].s[0]; qrot(WR, p * 4, [n.t[0] * WS[i], n.t[1] * WS[i], n.t[2] * WS[i]], v); WP[i * 3] = WP[p * 3] + v[0]; WP[i * 3 + 1] = WP[p * 3 + 1] + v[1]; WP[i * 3 + 2] = WP[p * 3 + 2] + v[2]; }
    qmul(PR, i * 4, n.r, 0, WR, i * 4); qnorm(WR, i * 4);
  }
  const joints = J.skins?.[0]?.joints ?? nodes.map((_, i) => i), jset = new Set(joints);
  const jn = joints.map((j) => ({ name: nodes[j].name, children: nodes[j].children.filter((c) => jset.has(c)).map((c) => joints.indexOf(c)) }));
  const key = keyMap(jn), keyOfNode = new Map(); for (const [k, ji] of key) keyOfNode.set(joints[ji], k);
  const hips = joints[key.get('hips')], hipY = WP[hips * 3 + 1] || 1;
  const clips = new Map((J.animations ?? []).map((an) => [an.name, { animations: [an] }])), a = [0, 0, 0, 1], b = [0, 0, 0, 1];
  const bake = (J) => {
  for (const an of J.animations ?? []) {
    const clip = { dur: 0, rot: new Map(), root: null }; let clock = null;      // 한 클립의 뼈들은 같은 시각표를 쓴다: 한 장만 둔다
    for (const ch of an.channels) {
      const node = ch.target.node, k = keyOfNode.get(node); if (!k) continue;
      const s = an.samplers[ch.sampler], read = accessor(g, s.input), times = clock && clock.length === read.length && clock.every((t, i) => t === read[i]) ? clock : (clock = read), val = accessor(g, s.output);
      if (times.length) clip.dur = Math.max(clip.dur, times[times.length - 1]);
      if (ch.target.path === 'rotation') {       // D = P · L · L(rest)⁻¹ · P⁻¹
        bareAll(PR, node * 4, val, qconj(nodes[node].r, 0, a), qconj(PR, node * 4, b), times.length);
        clip.rot.set(k, { times, q: val });
      } else if (ch.target.path === 'translation' && k === 'hips') {   // 골반 이동 ÷ 골반 높이 (모델 공간)
        const p = new Float32Array(val.length), sc = WS[node] / hipY, rt = nodes[node].t;
        for (let i = 0; i < times.length; i++) { qrot(PR, node * 4, [val[i * 3] - rt[0], val[i * 3 + 1] - rt[1], val[i * 3 + 2] - rt[2]], v); p[i * 3] = v[0] * sc; p[i * 3 + 1] = v[1] * sc; p[i * 3 + 2] = v[2] * sc; }
        clip.root = { times, p };
      }
    }
    return clip;
  }
  };
  return (name) => (clips.has(name) ? bake(clips.get(name)) : null);
}
/** 정규 클립의 좌우 거울상: 좌우 뼈를 맞바꾸고 회전 (x,y,z,w) → (x,−y,−z,w), 골반 이동 x → −x */
function mirrorCanon(src) {
  const out = { dur: src.dur, rot: new Map(), root: null };
  for (const [k, tr] of src.rot) { const q = new Float32Array(tr.q.length); for (let i = 0; i < q.length; i += 4) { q[i] = tr.q[i]; q[i + 1] = -tr.q[i + 1]; q[i + 2] = -tr.q[i + 2]; q[i + 3] = tr.q[i + 3]; } out.rot.set(swapLR(k), { times: tr.times, q }); }
  if (src.root) { const p = new Float32Array(src.root.p); for (let i = 0; i < p.length; i += 3) p[i] = -p[i]; out.root = { times: src.root.times, p }; }
  return out;
}
function seek(times, t) { let lo = 0, hi = times.length - 1; if (t <= times[0]) return 0; if (t >= times[hi]) return Math.max(0, hi - 1); while (hi - lo > 1) { const m = (lo + hi) >> 1; if (times[m] <= t) lo = m; else hi = m; } return lo; }
/** 정규 클립의 t 초 자세: out.rot[key] = [x,y,z,w] (없는 뼈는 안 돌림), out.root = [x,y,z] */
function sampleCanon(clip, t, out) {
  for (const k of KEYS) { const q = out.rot[k] ?? (out.rot[k] = [0, 0, 0, 1]); q[0] = q[1] = q[2] = 0; q[3] = 1; }
  for (const [k, tr] of clip.rot) {
    const n = tr.times.length, i = n > 1 ? seek(tr.times, t) : 0, j = Math.min(n - 1, i + 1), r = tr.q, a = i * 4, b = j * 4, q = out.rot[k] ?? (out.rot[k] = [0, 0, 0, 1]);
    const u = j === i ? 0 : Math.max(0, Math.min(1, (t - tr.times[i]) / (tr.times[j] - tr.times[i] || 1))), s = r[a] * r[b] + r[a + 1] * r[b + 1] + r[a + 2] * r[b + 2] + r[a + 3] * r[b + 3] < 0 ? -u : u;
    q[0] = r[a] * (1 - u) + r[b] * s; q[1] = r[a + 1] * (1 - u) + r[b + 1] * s; q[2] = r[a + 2] * (1 - u) + r[b + 2] * s; q[3] = r[a + 3] * (1 - u) + r[b + 3] * s; qnorm(q, 0);
  }
  out.root[0] = out.root[1] = out.root[2] = 0;
  if (clip.root) { const tr = clip.root, n = tr.times.length, i = n > 1 ? seek(tr.times, t) : 0, j = Math.min(n - 1, i + 1), u = j === i ? 0 : Math.max(0, Math.min(1, (t - tr.times[i]) / (tr.times[j] - tr.times[i] || 1))); for (let c = 0; c < 3; c++) out.root[c] = tr.p[i * 3 + c] * (1 - u) + tr.p[j * 3 + c] * u; }
  return out;
}

// ───────────────────────── 순수 도우미 (three 없이도 쓴다 — sim 쪽에서 메타만 볼 때) ─────────────────────────
/** 직전 시각 t0 → 지금 시각 t1 (클립 초, 1배속 기준) 사이에 지난 이벤트 이름들. meta = lib.meta(name) */
export function eventsBetween(meta, t0, t1) {
  const ev = meta?.ev; if (!ev || !ev.length || t1 === t0) return [];
  const d = meta.dur, out = [];
  if (meta.loop) { const a = ((t0 % d) + d) % d, b = ((t1 % d) + d) % d; for (const e of ev) if (a <= b ? e[0] > a && e[0] <= b : e[0] > a || e[0] <= b) out.push(e[1]); }
  else for (const e of ev) if (e[0] > t0 && e[0] <= t1) out.push(e[1]);
  return out;
}
/** 메타에서 접촉점 한 개: ev 를 주면 그 이름의 i 번째 점(기본 0 = 첫 점. 연타처럼 같은 이름이 여럿일 때 1, 2 …), 안 주면 'contact' → 'hit' → 첫 점 */
export function pointOf(meta, ev, i = 0) {
  const pts = meta?.pts; if (!pts || !pts.length) return null;
  if (ev) return pts.filter((p) => p.ev === ev)[i] ?? null;
  return pts.find((p) => p.ev === 'contact') ?? pts.find((p) => p.ev === 'hit') ?? pts[0];
}
/**
 * 놀이 규칙의 시각 → 클립 시각. 놀이 규칙의 동작이 total 초이고 tauHit 초에 타격(공을 참)이 일어난다면,
 * 클립의 접촉 순간(pts 의 t)이 정확히 그때 오도록 앞뒤를 따로 늘이고 줄인다. 접촉점이 없는 클립은 고르게 편다.
 *   action.time = timeForImpact(meta, tau, tauHit, total);  (action.paused = true 로 두고 시각을 직접 준다)
 */
export function timeForImpact(meta, tau, tauHit, total, ev) {
  const d = meta.dur, p = pointOf(meta, ev);
  if (!p || !(tauHit > 0) || !(total > tauHit)) return Math.max(0, Math.min(d, (tau / (total || 1)) * d));
  if (tau <= tauHit) return Math.max(0, (tau / tauHit) * p.t);
  return Math.min(d, p.t + ((tau - tauHit) / (total - tauHit)) * (d - p.t));
}

// ───────────────────────── 라이브러리 ─────────────────────────
/**
 * THREE: three 모듈 (Matrix4 · Quaternion · Vector3 · QuaternionKeyframeTrack · VectorKeyframeTrack · AnimationClip · LoopOnce · LoopRepeat 를 쓴다)
 * opt: { base: 'assets/clips/' (index.json 과 묶음 GLB 가 있는 곳, / 로 끝남), fetch: 대신 쓸 fetch (node 검사용) }
 */
export function createAnimLib(THREE, opt = {}) {
  const base = opt.base ?? 'assets/clips/', doFetch = opt.fetch ?? ((u) => fetch(u));
  const lib = { index: null };
  const entries = new Map();        // 이름 → index 의 줄
  const groupFile = new Map();      // 묶음 → 파일
  const groupData = new Map();      // 묶음 → Promise<{ buf 받은 바이트, open 푸는 함수 (openGroup) | null }>
  const packs = new Map();          // 묶음 → 받은 것 (groupData 의 값)
  const canon = new Map();          // 이름 → 정규 클립 (받은 것 · 거울상 포함)
  const kept = new Set();           // 구운 뒤에도 다시 보는 정규 클립의 이름 (lib.rest)
  const rigs = new Map();           // 뼈대 서명 → {rig, clips: Map}
  const rigOfSkel = new WeakMap();  // THREE.Skeleton → 뼈대 서명

  lib.init = async () => {
    if (lib.index) return lib;
    const res = await doFetch(base + 'index.json'); if (!res.ok) throw new Error('animlib: index.json -> ' + res.status);
    const index = await res.json();
    for (const g of index.groups) groupFile.set(g.g, g.file);
    for (const c of index.clips) entries.set(c.n, c);
    lib.index = index; return lib;
  };
  const need = () => { if (!lib.index) throw new Error('animlib: call init() first'); };
  /** 이름 → 자료가 실제로 든 줄 (alias · mirror 를 따라간다). {entry, mirrored} */
  function resolve(name) {
    let e = entries.get(name), mirrored = false, hops = 0;
    while (e && (e.alias || e.mirror) && hops++ < 8) { if (e.mirror) mirrored = !mirrored; e = entries.get(e.alias ?? e.mirror); }
    return e && !e.alias && !e.mirror ? { entry: e, mirrored } : null;
  }
  lib.has = (name) => { need(); return !!resolve(name); };
  lib.names = (group) => { need(); return [...entries.values()].filter((c) => !group || c.g === group).map((c) => c.n); };
  lib.meta = (name) => {
    need(); const e = entries.get(name); if (!e) return null;
    if (e.alias) { const t = lib.meta(e.alias); return t ? { ...t, ...e } : null; }
    return e;
  };
  lib.point = (name, ev, i = 0) => pointOf(lib.meta(name), ev, i);

  function loadGroup(g) {
    if (!groupData.has(g)) groupData.set(g, (async () => {
      const file = groupFile.get(g); if (!file) throw new Error('animlib: unknown group ' + g);
      const res = await doFetch(base + file); if (!res.ok) throw new Error('animlib: ' + file + ' -> ' + res.status);
      const buf = await res.arrayBuffer(), G = { buf, open: openGroup(buf) };
      packs.set(g, G); return G;
    })().catch((e) => { groupData.delete(g); throw e; }));
    return groupData.get(g);
  }
  /** 묶음 이름 · 클립 이름(들)에 필요한 묶음 GLB 를 받는다. 인자가 없으면 전부 */
  lib.load = async (what) => {
    await lib.init();
    const list = what == null ? [...groupFile.keys()] : [].concat(what), gs = new Set();
    for (const w of list) { if (groupFile.has(w)) gs.add(w); else { const r = resolve(w); if (!r) throw new Error('animlib: unknown clip or group ' + w); gs.add(r.entry.g); } }
    await Promise.all([...gs].map(loadGroup));
    return lib;
  };
  lib.loaded = (name) => { const r = lib.index && resolve(name); return !!r && packs.has(r.entry.g); };
  /**
   * 이 경기에 쓸 클립은 다 구웠다: 묶음의 목차(JSON 을 푼 것)를 놓는다. baked 면 구운 뒤에 다시 볼 일이 없는 정규 클립도 놓는다
   * (모두 같은 뼈대일 때. 영웅은 저마다 새로 구우므로 둔다). 바이트는 그대로 있어, 다시 부르면 그 클립만 다시 푼다
   */
  lib.rest = (baked = false) => { for (const G of packs.values()) G.open = null; if (baked) { tamed.clear(); for (const n of [...canon.keys()]) if (!kept.has(n)) canon.delete(n); } };
  /** 정규 클립을 미리 풀어 둔다 (받지 않은 것은 지나간다) */
  lib.open = (name) => { if (lib.loaded(name)) canonOf(name); };
  /** keep = 구운 뒤에도 다시 본다 (닿는 자리 재기: contact.js · pointOn) */
  function canonOf(name, keep = false) {
    if (keep) kept.add(name);
    if (canon.has(name)) return canon.get(name);
    const e = entries.get(name); if (!e) throw new Error('animlib: unknown clip ' + name);
    const G = !e.alias && !e.mirror ? packs.get(e.g) : null, own = G && (G.open ?? (G.open = openGroup(G.buf)))(name);
    if (!e.alias && !e.mirror && !own) throw new Error('animlib: clip ' + name + ' is not loaded yet - await lib.load(["' + name + '"])');
    const src = own || canonOf(e.alias ?? e.mirror), c = e.mirror ? mirrorCanon(src) : src;
    canon.set(name, c); return c;
  }

  // ── 영웅 뼈대 읽기 ──
  const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();
  const meshOf = new WeakMap();      // 모델 → 그 스킨 메시 (클립을 처음 쓸 때마다 모델의 모든 마디를 훑지 않는다)
  /**
   * hero(모델 뿌리 Object3D) 의 뼈대 → 쉬는 자세 자료. 쉬는 자세는 스킨의 역바인드 행렬에서 얻는다 → 지금 어떤 자세로 움직이고 있어도 된다.
   * (Meshy 로 리깅한 GLB 는 노드 값 = 바인드 자세다. tools/animlib/check.mjs 가 영웅마다 확인한다.)
   */
  function rigOf(hero) {
    let mesh = meshOf.get(hero) || null;
    if (mesh) return rigOfMesh(hero, mesh);
    if (hero.isSkinnedMesh) mesh = hero; else hero.traverse((o) => { if (!mesh && o.isSkinnedMesh) mesh = o; });
    if (!mesh || !mesh.skeleton) throw new Error('animlib: hero has no SkinnedMesh');
    meshOf.set(hero, mesh);
    return rigOfMesh(hero, mesh);
  }
  function rigOfMesh(hero, mesh) {
    const sk = mesh.skeleton;
    let sig = rigOfSkel.get(sk);
    if (sig && rigs.has(sig)) return rigs.get(sig);
    const bones = sk.bones, nb = bones.length, idx = new Map(bones.map((b, i) => [b, i]));
    let h = 2166136261 >>> 0; const f32 = new Float32Array(1), u8 = new Uint8Array(f32.buffer);
    for (let i = 0; i < nb; i++) { for (const ch of bones[i].name) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0; for (const e of sk.boneInverses[i].elements) { f32[0] = e; for (const b of u8) h = Math.imul(h ^ b, 16777619) >>> 0; } }
    sig = nb + ':' + h.toString(16); rigOfSkel.set(sk, sig);
    if (rigs.has(sig)) return rigs.get(sig);
    const key = keyMap(bones.map((b) => ({ name: b.name, children: b.children.map((c) => idx.get(c)).filter((c) => c != null) })));
    const W = bones.map((b, i) => new THREE.Matrix4().copy(sk.boneInverses[i]).invert());   // 쉬는 자세의 세계(= 모델 공간) 행렬
    const rig = { key, bones: {}, hipY: 1, names: bones.map((b) => b.name) };
    const parentWorld = (b) => {   // 부모의 쉬는 자세 세계 행렬: 부모가 뼈면 역바인드에서, 아니면(Armature 등 움직이지 않는 노드) hero 까지의 로컬 행렬을 곱해서
      const pi = idx.get(b.parent); if (pi != null) return W[pi];
      const chain = []; for (let o = b.parent; o && o !== hero; o = o.parent) chain.push(o);
      const m = new THREE.Matrix4(); for (let i = chain.length - 1; i >= 0; i--) m.multiply(_m.compose(chain[i].position, chain[i].quaternion, chain[i].scale)); return m;
    };
    for (const [k, i] of key) {
      const b = bones[i], PW = parentWorld(b), o = { name: b.name, parent: null, pos: [0, 0, 0], W: [0, 0, 0, 1], P: [0, 0, 0, 1], Pinv: null };
      W[i].decompose(_p, _q, _s); o.pos = [_p.x, _p.y, _p.z]; o.W = [_q.x, _q.y, _q.z, _q.w];
      PW.decompose(_p, _q, _s); o.P = [_q.x, _q.y, _q.z, _q.w];
      if (k === 'hips') o.Pinv = new THREE.Matrix4().copy(PW).invert();
      const pk = [...key].find(([, j]) => bones[j] === b.parent); o.parent = pk ? pk[0] : null;
      rig.bones[k] = o;
    }
    if (!rig.bones.hips) throw new Error('animlib: hero skeleton has no hips bone');
    rig.hipY = rig.bones.hips.pos[1] || 1;
    const entry = { rig, clips: new Map() }; rigs.set(sig, entry); return entry;
  }
  lib.scaleOf = (hero) => { need(); return rigOf(hero).rig.hipY / (lib.index.hip || 1.05); };

  // 받은 클립의 손목은 사람이 꺾을 수 없는 만큼(최대 111°) 꺾인다: 축하 · 아쉬움 · 이야기 동작은 28° 부터 부드럽게 눌러 45°, 나머지는 40° 부터 눌러 62° 를 넘지 않게 한다 (손의 회전은 아래팔에 대한 것이다)
  const DEG = Math.PI / 180, SOFT = [28 * DEG, 45 * DEG], HARD = [40 * DEG, 62 * DEG], WRIST = { party: SOFT, emote: SOFT, story: SOFT, combat: HARD, magic: HARD, reactions: HARD, enemy: HARD, locomotion: HARD, air2: HARD, react: HARD, soccer: HARD, keeper: HARD, fight: HARD, special: [50 * DEG, 74 * DEG] }, tamed = new Map();
  function wristOf(name, k, tr) {
    const e = entries.get(name);
    if (!tr || !/^hand[LR]$/.test(k) || !e || !WRIST[e.g]) return tr;
    const key = name + k; if (tamed.has(key)) return tamed.get(key);
    const q = new Float32Array(tr.q), [W0, W1] = WRIST[e.g];
    for (let i = 0; i < q.length; i += 4) {
      const s = q[i + 3] < 0 ? -1 : 1, a = 2 * Math.acos(Math.min(1, q[i + 3] * s)); if (a <= W0) continue;
      const b = W0 + (W1 - W0) * (1 - Math.exp(-(a - W0) / (W1 - W0))), m = (Math.sin(b / 2) / Math.sin(a / 2)) * s;
      q[i] *= m; q[i + 1] *= m; q[i + 2] *= m; q[i + 3] = Math.cos(b / 2);
    }
    const out = { times: tr.times, q }; tamed.set(key, out); return out;
  }

  /** 정규 클립 → 이 뼈대의 THREE.AnimationClip.  L_b = P_b⁻¹ · D_b · W_b(rest),  골반 위치 = 부모⁻¹ · (쉬는 자리 + 이동 × 골반 높이) */
  function build(name, rig) {
    const c = canonOf(name), tracks = [], a = [0, 0, 0, 1], b = [0, 0, 0, 1];
    // 뼈마다의 값을 한 장에 이어 담는다 (한 경기에 클립 천오백 개 × 뼈 스물셋: 저마다 제 버퍼를 두면 쓰레기 줍기가 볼 것이 그만큼 는다)
    let size = (c.root ? c.root.times.length : 1) * 3, at = 0;
    for (const k of KEYS) if (rig.bones[k]) { const tr = c.rot.get(k); size += (tr ? tr.times.length : 1) * 4; }
    const all = new Float32Array(size), take = (n) => all.subarray(at, at += n);
    for (const k of KEYS) {
      const B = rig.bones[k]; if (!B) continue;
      const tr = wristOf(name, k, c.rot.get(k)), n = tr ? tr.times.length : 1, vals = take(n * 4);
      qconj(B.P, 0, a);
      if (tr) turnAll(a, tr.q, B.W, vals, n);
      else { qmul(a, 0, B.W, 0, vals, 0); qnorm(vals, 0); }   // 이 클립이 안 움직이는 뼈 → 쉬는 자세로 못 박는다 (앞 클립의 자세가 남지 않게)
      tracks.push(new THREE.QuaternionKeyframeTrack(B.name + '.quaternion', tr ? tr.times : [0], vals));
    }
    const H = rig.bones.hips, rt = c.root, n = rt ? rt.times.length : 1, pv = take(n * 3);
    for (let i = 0; i < n; i++) {
      _p.set(H.pos[0] + (rt ? rt.p[i * 3] : 0) * rig.hipY, H.pos[1] + (rt ? rt.p[i * 3 + 1] : 0) * rig.hipY, H.pos[2] + (rt ? rt.p[i * 3 + 2] : 0) * rig.hipY).applyMatrix4(H.Pinv);
      pv[i * 3] = _p.x; pv[i * 3 + 1] = _p.y; pv[i * 3 + 2] = _p.z;
    }
    tracks.push(new THREE.VectorKeyframeTrack(H.name + '.position', rt ? rt.times : [0], pv));
    const meta = lib.meta(name), clip = new THREE.AnimationClip(name, meta?.dur ?? c.dur, tracks);
    clip.userData = { ...(clip.userData ?? {}), meta };
    return clip;
  }
  /** name 클립을 hero 뼈대에 맞춘 THREE.AnimationClip (캐시). 그 묶음을 먼저 load() 해 두어야 한다 */
  lib.clip = (name, hero) => {
    need(); const R = rigOf(hero);
    if (!R.clips.has(name)) R.clips.set(name, build(name, R.rig));
    return R.clips.get(name);
  };
  /** 이 뼈대에 맞춰 구운 클립을 버린다 (배우를 치울 때). 같은 뼈대가 다시 오면 새로 굽는다. 배우는 이미 없고 뼈대의 서명만 남았으면 { sig } 로 */
  lib.forget = (hero) => { if (hero.sig) { rigs.delete(hero.sig); return; } let sk = null; hero.traverse((o) => { if (!sk && o.isSkinnedMesh) sk = o.skeleton; }); const sig = sk && rigOfSkel.get(sk); if (sig) rigs.delete(sig); };
  /** mixer.clipAction + 메타대로 설정: 순환/한 번, 한 번짜리는 끝 자세 유지, 권장 배속 */
  lib.action = (mixer, name, hero) => {
    const meta = lib.meta(name), act = mixer.clipAction(lib.clip(name, hero ?? mixer.getRoot()));
    act.setLoop(meta.loop ? THREE.LoopRepeat : THREE.LoopOnce, meta.loop ? Infinity : 1); act.clampWhenFinished = !meta.loop; act.timeScale = meta.speed ?? 1;
    return act;
  };

  // ── 이 영웅의 뼈 길이로 접촉점 다시 재기 (정규 공간 FK) ──
  //   A_b(t) = A_부모(t) · D_b(t)  (쉬는 자세에서 세계 기준으로 얼마나 돌았나),  자리_b(t) = 자리_부모(t) + A_부모(t) · (쉬는 자리_b − 쉬는 자리_부모)
  const _pose = { rot: {}, root: [0, 0, 0] };
  function fkPoint(rig, c, t, limb) {
    sampleCanon(c, t, _pose);
    const A = {}, P = {}, v = [0, 0, 0];
    const solve = (k) => {
      if (P[k]) return; const B = rig.bones[k];
      if (!B.parent || !rig.bones[B.parent]) { A[k] = (_pose.rot[k] ?? [0, 0, 0, 1]).slice(); P[k] = k === 'hips' ? [B.pos[0] + _pose.root[0] * rig.hipY, B.pos[1] + _pose.root[1] * rig.hipY, B.pos[2] + _pose.root[2] * rig.hipY] : B.pos.slice(); return; }
      solve(B.parent); const pb = rig.bones[B.parent], pa = A[B.parent];
      qrot(pa, 0, [B.pos[0] - pb.pos[0], B.pos[1] - pb.pos[1], B.pos[2] - pb.pos[2]], v); P[k] = [P[B.parent][0] + v[0], P[B.parent][1] + v[1], P[B.parent][2] + v[2]];
      A[k] = [0, 0, 0, 1]; qmul(pa, 0, _pose.rot[k] ?? [0, 0, 0, 1], 0, A[k], 0); qnorm(A[k], 0);
    };
    const at = (k) => { if (!rig.bones[k]) return null; solve(k); return P[k]; };
    const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2];
    const instep = (s) => { const f = at('foot' + s), tt = at('toe' + s); return f && tt ? mid(f, tt) : f; };
    const fist = (s) => { const hnd = at('hand' + s), fa = at('forearm' + s); if (!hnd || !fa) return hnd; const d = [hnd[0] - fa[0], hnd[1] - fa[1], hnd[2] - fa[2]], l = Math.hypot(d[0], d[1], d[2]) || 1; return [hnd[0] + (d[0] / l) * 0.09, hnd[1] + (d[1] / l) * 0.09, hnd[2] + (d[2] / l) * 0.09]; };
    switch (limb) {
      case 'footL': return instep('L'); case 'footR': return instep('R'); case 'feet': return mid(instep('L'), instep('R'));
      case 'handL': return fist('L'); case 'handR': return fist('R'); case 'hands': return mid(fist('L'), fist('R'));
      case 'head': return at('headfront') ?? (at('head') && [P.head[0], P.head[1] + 0.1, P.head[2] + 0.09]);
      case 'body': { const hp = at('hips'); return [hp[0], 0, hp[2]]; }
      default: return at(limb);
    }
  }
  /** 접촉점을 이 영웅의 몸으로: { ev, t, limb, spd, p: Vector3, dir: Vector3 } (모델 공간) | null */
  lib.pointOn = (hero, name, ev, i = 0) => {
    const meta = lib.meta(name), pt = pointOf(meta, ev, i); if (!pt) return null;
    const { rig } = rigOf(hero), c = canonOf(name, true), p = fkPoint(rig, c, pt.t, pt.limb); if (!p) return null;
    const out = { ...pt, p: new THREE.Vector3(p[0], pt.ev === 'land' || pt.ev === 'body' ? 0 : p[1], p[2]), dir: pt.dir ? new THREE.Vector3(pt.dir[0], pt.dir[1], pt.dir[2]) : null };
    if (pt.dir) { const h = 1 / 120, a = fkPoint(rig, c, Math.max(0, pt.t - h), pt.limb), b = fkPoint(rig, c, Math.min(meta.dur, pt.t + h), pt.limb); out.dir.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).multiplyScalar(1 / (2 * h)); if (pt.rv) { const sc = rig.hipY / (lib.index.hip || 1.05); out.dir.x += pt.rv[0] * sc; out.dir.z += pt.rv[2] * sc; }   // rv = 클립에서 뺀 이동의 속도 (세계 기준 방향이 되게 도로 더한다)
      const l = out.dir.length(); if (l > 1e-6) out.dir.multiplyScalar(1 / l); else out.dir.set(pt.dir[0], pt.dir[1], pt.dir[2]); }
    return out;
  };
  /** (검사 · 도구용) 뼈대 자료와 정규 클립을 그대로 본다 */
  lib._debug = { rigOf: (hero) => rigOf(hero).rig, canonOf, fkPoint, sampleCanon, KEYS };
  return lib;
}
