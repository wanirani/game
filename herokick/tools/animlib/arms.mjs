// 풍운축구 animlib: 팔 자세 검사 — 팔이 어디에 있나를 눈 대신 숫자로 훑어 이상한 순간을 찾는다 (옷의 모양이 아니라 자세를 본다). 12.0.1
//   node tools/animlib/arms.mjs [--clips=폴더] [--json=파일] [--top=40] [이름 …]      assets/clips 의 모든 클립 (alias · mirror 는 빼고)
//   tools/animlib/arms_room.mjs 가 상점의 방과 경기에서 정말로 나온 자세를 적어 같은 자(lintArms)로 잰다
// 재는 것 (팔마다, 프레임마다):
//   lift 위팔을 든 각(몸통 기준: 0 내림 · 90 수평 · 180 하늘) · az 든 쪽(0 앞 · 90 옆 · 180 뒤) · bend 팔꿈치 · twist 위팔이 제 축으로 돈 각(+ 바깥)
//   back 사람보다 더 뒤로 간 각 · behind 위팔이 등 뒤에서 반대쪽으로 넘어간 각 · cross 가슴 앞으로 더 간 각 (anat.mjs 의 armDir 과 같은 한계) · turn 위팔이 사람보다 더 비틀린 각
//   nape 아래팔 · 손이 머리나 목 뒤에 있는 깊이 m · head 머리 · 목 속에 든 깊이 m · trunk 몸통 속에 든 깊이 m · jerk 위팔의 빠르기가 한 틱에 바뀐 양 (도/틱²)
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import * as C from './core.mjs';
import * as A from './anat.mjs';

const { V, qv, qc } = A, R2D = A.R2D, cl = (x, a, b) => (x < a ? a : x > b ? b : x);
/** 볼 만한 값과 틀린 값. 앞을 넘으면 적고, 뒤를 넘으면 틀림 */
export const ARM_LIMITS = Object.freeze({ back: [4, 14], behind: [8, 24], cross: [4, 14], turn: [12, 30], nape: [0.03, 0.07], head: [0.015, 0.03], trunk: [0.03, 0.05], jerk: [22, 34] });

/** 타원 기둥 · 타원 공 속으로 든 깊이 (m, 밖이면 0) */
const inEll = (x, z, a, b) => { const r = Math.hypot(x / a, z / b); return r >= 1 ? 0 : (1 - r) * Math.min(a, b); };

/**
 * 한 자세의 한 팔. f = { p: {뼈: [x, y, z] m}, chest · head · hips: 쉬는 자세에서 세계로 돈 양 (사원수) }, s = 'L' | 'R', k = 몸의 크기 배수
 */
export function armOf(f, s, k = 1) {
  const sg = s === 'L' ? 1 : -1, p = f.p, S = p['arm' + s], E = p['forearm' + s], H = p['hand' + s], ci = qc(f.chest), up = V.norm(V.sub(E, S)), fo = V.norm(V.sub(H, E)), d = qv(ci, up), g = qv(ci, fo);
  const lift = Math.acos(cl(-d[1], -1, 1)) * R2D, az = Math.atan2(sg * d[0], d[2]) * R2D, bend = Math.acos(cl(V.dot(up, fo), -1, 1)) * R2D;
  // 사람이 갈 수 있는 쪽 (anat.mjs 의 armDir)
  const lim = lift < 60 ? 58 : lift < 90 ? 58 - (lift - 60) * 0.5 : 43 - (lift - 90) * 0.27, back = Math.max(0, Math.asin(cl(-d[2], -1, 1)) * R2D - lim), cross = Math.max(0, Math.asin(cl(-sg * d[0], -1, 1)) * R2D - 56), behind = d[2] < -0.1 && lift > 30 && lift < 165 ? Math.max(0, Math.asin(cl(-sg * d[0], -1, 1)) * R2D) : 0;
  // 비틀림: 내린 팔에서 가장 짧게 들었을 때 아래팔이 굽는 쪽(앞)에서 얼마나 돌았나. 머리 위로 든 팔은 길에 따라 뜻이 달라 재지 않는다
  let twist = 0, turn = 0;
  if (bend > 28 && lift < 128) {
    const dn = [0, -1, 0], c = V.cross(dn, d), w = 1 + V.dot(dn, d), q = w < 1e-5 ? [1, 0, 0, 0] : A.qn([c[0], c[1], c[2], w]), z = qv(q, [0, 0, 1]), x = qv(q, [sg, 0, 0]);
    twist = Math.atan2(V.dot(g, x), V.dot(g, z)) * R2D; const out = lift < 40 ? 82 : 82 + Math.min(1, (lift - 40) / 40) * 26; turn = Math.max(0, twist - out, -twist - 104) * Math.min(1, (bend - 28) / 20);
  }
  // 아래팔 · 손이 머리 뒤 · 머리 속 · 몸통 속
  const tip = V.add(H, V.mul(fo, 0.12 * k)), hi = qc(f.head); let nape = 0, head = 0, trunk = 0, at = [0, 0, 0];
  for (let i = 0; i <= 8; i++) {
    // 팔꿈치 자신은 세지 않는다: 어깨 너머로 돌아보며 달리면 뒤로 흔든 팔꿈치가 '돌린 머리의 뒤'에 들지만 손은 허리에 있다
    const u = i / 8, P = u <= 0.66 ? V.lerp(E, H, u / 0.66) : V.lerp(H, tip, (u - 0.66) / 0.34), a = V.mul(qv(hi, V.sub(P, p.head)), 1 / k), b = V.mul(qv(ci, V.sub(P, p.spine2)), 1 / k);
    if (i > 1 && a[2] < -0.02 && a[2] > -0.36 && a[1] > -0.1 && a[1] < 0.27) { const n = Math.min(0.17 - Math.abs(a[0]), -0.02 - a[2]); if (n > nape) nape = n; }
    const hy = (a[1] - 0.115) / 0.125; if (Math.abs(hy) < 1) { const r = Math.sqrt(1 - hy * hy); head = Math.max(head, inEll(a[0], a[2] - 0.01, 0.08 * r + 0.02, 0.1 * r + 0.02)); }
    if (a[1] <= 0.02 && a[1] > -0.09) head = Math.max(head, inEll(a[0], a[2] + 0.01, 0.075, 0.075));
    if (i >= 1 && b[1] < 0.03 && b[1] > -0.34) trunk = Math.max(trunk, inEll(b[0], b[2] + 0.005, 0.15, 0.11));
    if (u === 1) at = b;
  }
  return { lift, az, bend, twist, back, behind, cross, turn, nape, head, trunk, d: up, hand: at, elbow: (E[1] - S[1]) / k };
}

/** 이어진 자세들 → 팔마다의 줄과 가장 나쁜 순간들. dt = 초 */
export function lintArms(F, dt, k = 1) {
  const out = { rows: { L: [], R: [] }, worst: {} };
  for (const s of ['L', 'R']) {
    const R = out.rows[s]; let v0 = null;
    for (let i = 0; i < F.length; i++) {
      const r = armOf(F[i], s, k); r.jerk = 0; r.speed = 0;
      if (i && !F[i].cut) { const a = R[i - 1].d, b = r.d, ax = V.cross(a, b), l = V.len(ax), w = Math.atan2(l, V.dot(a, b)) * R2D / (dt * 60), v = l > 1e-6 ? V.mul(ax, w / l) : [0, 0, 0]; r.speed = w; if (v0) r.jerk = V.len(V.sub(v, v0)) / (dt * 60); v0 = v; } else v0 = null;
      R.push(r);
    }
    for (const n of Object.keys(ARM_LIMITS)) { let b = 0, at = 0, cnt = 0; R.forEach((r, i) => { if (r[n] > b) { b = r[n]; at = i; } if (r[n] > ARM_LIMITS[n][1]) cnt++; }); out.worst[n + s] = { v: b, at, bad: cnt }; }
    let hi = 0, at = 0; R.forEach((r, i) => { if (r.lift > hi) { hi = r.lift; at = i; } }); out.worst['lift' + s] = { v: hi, at, bad: 0 };
  }
  return out;
}
const CMU = /^(nape|head|trunk)/;
export const tell = (w) => Object.entries(w).filter(([n, o]) => !/^lift/.test(n) && o.v > ARM_LIMITS[n.slice(0, -1)][0]).map(([n, o]) => `${o.bad ? '!!' : ''}${n} ${CMU.test(n) ? (o.v * 100).toFixed(0) + 'cm' : o.v.toFixed(0)}@${o.at}${o.bad ? '×' + o.bad : ''}`).join(' · ');
/** 순위를 매길 점수: 틀린 값이 이어진 만큼 */
export const score = (w) => Object.entries(w).reduce((a, [n, o]) => (/^lift/.test(n) ? a : a + (o.bad ? Math.min(6, (o.v / ARM_LIMITS[n.slice(0, -1)][1]) ** 2) * Math.min(3, 1 + o.bad / 10) : 0)), 0);

/** 클립 하나 → 자세의 줄 (정규 프레임에서) */
export function posesOf(body, F) { return body.fromFrames(F).map((s) => { const { X, p } = body.fk(s.J, s.root); return { p, chest: X.spine2, head: X.head, hips: X.hips }; }); }

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { args, opt } = C.opts(), dir = opt.clips ? path.resolve(opt.clips) : C.DIRS.clips, idx = C.readJSON(path.join(dir, 'index.json')), body = new A.Body(C.loadRig(path.join(C.HK, 'assets/chars/generic.glb')).rig), out = [];
  for (const g of idx.groups) {
    if (g.g === 'enemy') continue; const G = C.readGroup(path.join(dir, g.file));
    for (const [n, c] of Object.entries(G.clips)) { if (args.length && !args.some((a) => n === a || g.g === a)) continue; const F = C.framesFromClip(c, 60), r = lintArms(posesOf(body, F), F.dt); out.push({ g: g.g, n, dur: +c.duration.toFixed(2), w: r.worst, s: score(r.worst) }); }
  }
  out.sort((a, b) => b.s - a.s);
  if (opt.json) fs.writeFileSync(opt.json, JSON.stringify(out));
  const G = {}; for (const r of out) { const x = (G[r.g] ??= [0, 0, 0]); x[0]++; if (r.s > 0) x[1]++; x[2] += r.s; }
  for (const k in G) console.log(k.padEnd(11), `클립 ${G[k][0]} · 틀린 순간이 있는 것 ${G[k][1]} · 점수 ${G[k][2].toFixed(0)}`);
  for (const r of out.slice(0, +(opt.top ?? 40))) if (r.s > 0 || args.length) console.log(`${r.g}/${r.n} ${r.s.toFixed(1)} (팔 L${r.w.liftL.v.toFixed(0)} R${r.w.liftR.v.toFixed(0)}) ${tell(r.w)}`);
}
