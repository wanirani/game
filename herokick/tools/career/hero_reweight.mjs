// tools/career/hero_reweight.mjs — 영웅의 겨드랑이: 팔을 들면 부챗살로 늘어나는 면 둘레의 연결 값을 이웃끼리 나눠 가지게 한다 (값만 바꾼다: 점 · 그림 · 파일 크기는 그대로). 담당 tools.
//   node tools/career/hero_reweight.mjs 영웅 [번=40] [둘레=3] [늘어남=1.8] [새 파일.glb] [나무]     새 파일을 빼면 앞뒤 값만 말한다. 제 파일 위에 쓰지 않는다 (assets 는 나무끼리 이어져 있다): 새로 쓰고 이름을 바꾼다
//   12.0.1 에 넣은 다섯 (12.0 의 파일에서 한 번씩): charlemagne · khufu · heracles 120 5, kintaro · ramesses_ii 30 2. 이미 고친 파일에 또 돌리지 않는다. 숫자보다 그림을 보고 고른다
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const B = await import('./shoulder_body.mjs'), S = await import('./shoulder_shape.mjs');
const id = process.argv[2], IT = +(process.argv[3] || 40), RG = +(process.argv[4] || 3), ST = +(process.argv[5] || 1.8), OUT = process.argv[6];
const root = path.resolve(process.argv[7] || path.join(path.dirname(fileURLToPath(import.meta.url)), '../..'));
const POSE = [[60, 'side'], [90, 'side'], [125, 'side'], [165, 'side'], [90, 'fwd'], [125, 'fwd'], [165, 'fwd']];
const score = (b) => { const TT = S.topo({ ...b, many: true }), J0 = b.restJ, o = { web: 0, root: 9, waist: 9, cap: 9, turned: 0 }; for (const s of 'LR') { const r = S.ruler(TT, J0, s); for (const [l, w] of S.POSES) { const p = B.raise(b, l, w), m = S.measure(TT, p, b.joints(), r, s); if (l < 60) continue; o.web = Math.max(o.web, m.web); o.turned = Math.max(o.turned, m.turned); for (const k of ['root', 'waist', 'cap']) o[k] = Math.min(o[k], m[k]); } } return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, +v.toFixed(2)])); };
const b = B.hero(root, id), n = b.count, X = b.rest, idx = b.idx, NB = b.names.length;
console.log(id, 'before', JSON.stringify(score(b)));
const key = new Map(), weld = new Int32Array(n); for (let i = 0; i < n; i++) { const k = `${Math.round(X[i * 3] * 4000)},${Math.round(X[i * 3 + 1] * 4000)},${Math.round(X[i * 3 + 2] * 4000)}`; if (key.has(k)) weld[i] = key.get(k); else { key.set(k, i); weld[i] = i; } }
const adj = Array.from({ length: n }, () => new Set()); for (let t = 0; t < idx.length; t += 3) for (let k = 0; k < 3; k++) { const a = weld[idx[t + k]], c = weld[idx[t + (k + 1) % 3]]; if (a !== c) { adj[a].add(c); adj[c].add(a); } }
// 늘어나는 면의 점
const hot = new Uint8Array(n), D = (p, a, c) => Math.hypot(p[a * 3] - p[c * 3], p[a * 3 + 1] - p[c * 3 + 1], p[a * 3 + 2] - p[c * 3 + 2]);
const bare = b.names.map((s) => s.replace(/^.*:/, '')), trunk = bare.map((s) => /^(Spine|Hips|neck|Head|head|.*Shoulder|.*Arm|.*ForeArm)/.test(s));
const near = (i) => { for (const s of 'LR') { const A = b.restJ['arm' + s], dx = Math.abs(X[i * 3] - A[0]), dy = A[1] - X[i * 3 + 1]; if (dx < 0.24 && dy > -0.08 && dy < 0.62) return true; } return false; };
for (const [l, w] of POSE) { const p = B.raise(b, l, w); for (let t = 0; t < idx.length; t += 3) for (let k = 0; k < 3; k++) { const a = idx[t + k], c = idx[t + (k + 1) % 3], r = D(X, a, c); if (r > 1e-4 && D(p, a, c) > ST * r + 0.004 && near(a) && near(c)) hot[weld[a]] = hot[weld[c]] = 1; } }
let h0 = 0; for (let i = 0; i < n; i++) h0 += hot[i];
for (let g = 0; g < RG; g++) { const add = []; for (let i = 0; i < n; i++) if (weld[i] === i && !hot[i]) for (const j of adj[i]) if (hot[j]) { add.push(i); break; } for (const i of add) if (near(i)) hot[i] = 1; }
const F = new Float64Array(n * NB); for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) F[i * NB + b.I[i * 4 + k]] += b.W[i * 4 + k];
// 다리 · 천의 뼈가 섞인 점은 그대로 둔다
const L = []; for (let i = 0; i < n; i++) if (hot[i] && weld[i] === i && adj[i].size) { let ok = true; for (let j = 0; j < NB; j++) if (F[i * NB + j] > 0.05 && (!trunk[j] || /Hand/.test(bare[j]))) ok = false; if (ok) L.push(i); }
let G = F.slice(); const len = (i, j) => 1 / Math.max(0.004, D(X, i, j));
for (let it = 0; it < IT; it++) { const N = G.slice(); for (const i of L) { let sw = 0; const s = new Float64Array(NB); for (const j of adj[i]) { const w = len(i, j); sw += w; for (let q = 0; q < NB; q++) s[q] += w * G[j * NB + q]; } for (let q = 0; q < NB; q++) N[i * NB + q] = 0.35 * G[i * NB + q] + 0.65 * s[q] / sw; } G = N; }
const set = new Uint8Array(n); for (const i of L) set[i] = 1; const NI = b.I.slice(), NW = b.W.slice();
for (let i = 0; i < n; i++) if (set[weld[i]]) { const r = []; for (let q = 0; q < NB; q++) r.push([G[weld[i] * NB + q], q]); r.sort((a, c) => c[0] - a[0]); const s = r[0][0] + r[1][0] + r[2][0] + r[3][0]; let left = 255; for (let k = 0; k < 4; k++) { const v = k === 3 ? 0 : Math.round(255 * r[k][0] / s); NI[i * 4 + k] = r[k][1]; NW[i * 4 + k] = Math.min(v, left) / 255; left -= Math.min(v, left); } NW[i * 4 + 3] = left / 255; }
const P0 = {}; b.I.set(NI); b.W.set(NW); console.log(id, 'after ', JSON.stringify(score(b)), `hot ${h0} region ${L.length} it ${IT} rings ${RG}`);
if (OUT) { // 같은 길이의 새 파일: JOINTS_0 · WEIGHTS_0 의 자리만 바꾼다
  const src = path.join(root, 'assets/heroes', id + '.glb'), u = Buffer.from(fs.readFileSync(src)), jl = u.readUInt32LE(12), J = JSON.parse(u.slice(20, 20 + jl)), bin = 20 + jl + 8, at = (a) => { const A = J.accessors[a], V2 = J.bufferViews[A.bufferView]; if (A.componentType !== 5121) throw new Error('type ' + A.componentType); return [bin + (V2.byteOffset || 0) + (A.byteOffset || 0), V2.byteStride || 4]; };
  let v0 = 0; for (const nd of J.nodes) { if (nd.mesh == null) continue; for (const p of J.meshes[nd.mesh].primitives) { const [a, sa] = at(p.attributes.JOINTS_0), [w, sw] = at(p.attributes.WEIGHTS_0), c = J.accessors[p.attributes.POSITION].count; for (let i = 0; i < c; i++) if (set[weld[v0 + i]]) for (let k = 0; k < 4; k++) { u[a + i * sa + k] = NI[(v0 + i) * 4 + k]; u[w + i * sw + k] = Math.round(NW[(v0 + i) * 4 + k] * 255); } v0 += c; } }
  fs.writeFileSync(OUT, u); console.log('wrote', OUT, u.length); }
