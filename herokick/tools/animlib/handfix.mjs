#!/usr/bin/env node
// 영웅 모델의 손: 손바닥이 앞 · 위를 보던 손을 엄지가 앞으로 오게 돌려 굽는다. 아래팔이 조금씩 나누어 돌고(손목이 꼬이지 않게),
// 편 손가락은 느슨하게 굽는다. 모양(꼭짓점)만 바뀌므로 게임이 할 일은 없다. 한 번 구운 파일은 asset.extras.hand 로 알아보고 건너뛴다.
//   node tools/animlib/handfix.mjs [영웅 …] [--dry]
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), DIR = path.join(ROOT, 'assets/heroes');
const args = process.argv.slice(2), dry = args.includes('--dry'), names = args.filter((a) => !a.startsWith('--'));
const GOAL = 8;            // 엄지가 앞에서 몸 안쪽으로 이만큼 (도)
const CURL = 58;           // 손끝까지 굽는 각 (도)
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mad = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], nrm = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const rot = (v, u, t) => { const c = Math.cos(t), s = Math.sin(t), d = dot(u, v) * (1 - c), x = cross(u, v); return [v[0] * c + x[0] * s + u[0] * d, v[1] * c + x[1] * s + u[1] * d, v[2] * c + x[2] * s + u[2] * d]; };
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mul = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const trs = (n) => { if (n.matrix) return n.matrix; const [x, y, z, w] = n.rotation ?? [0, 0, 0, 1], s = n.scale ?? [1, 1, 1], t = n.translation ?? [0, 0, 0]; return [(1 - 2 * (y * y + z * z)) * s[0], 2 * (x * y + z * w) * s[0], 2 * (x * z - y * w) * s[0], 0, 2 * (x * y - z * w) * s[1], (1 - 2 * (x * x + z * z)) * s[1], 2 * (y * z + x * w) * s[1], 0, 2 * (x * z + y * w) * s[2], 2 * (y * z - x * w) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0, ...t, 1]; };

function fix(file) {
  const d = fs.readFileSync(file), jn = d.readUInt32LE(12), j = JSON.parse(d.subarray(20, 20 + jn).toString('utf8')), bin = Buffer.from(d.subarray(28 + jn));
  if (j.asset.extras?.hand) return 'done';
  const par = new Map(); j.nodes.forEach((n, i) => (n.children ?? []).forEach((c) => par.set(c, i)));
  const world = (i) => { let m = trs(j.nodes[i]); while (par.has(i)) { i = par.get(i); m = mul(trs(j.nodes[i]), m); } return m; };
  const mn = j.nodes.find((n) => n.skin !== undefined), sk = j.skins[mn.skin], pr = j.meshes[mn.mesh].primitives[0], nm = sk.joints.map((i) => j.nodes[i].name);
  const view = (k) => { const a = j.accessors[pr.attributes[k]], v = j.bufferViews[a.bufferView]; return { a, o: (v.byteOffset ?? 0) + (a.byteOffset ?? 0), s: v.byteStride, n: a.count }; };
  const P = view('POSITION'), N = view('NORMAL'), J = view('JOINTS_0'), W = view('WEIGHTS_0');
  if (P.a.componentType !== 5126 || N.a.componentType !== 5120 || J.a.componentType !== 5121 || W.a.componentType !== 5121) throw new Error('모르는 꼴');
  const out = [];
  for (const S of ['Left', 'Right']) {
    const hi = nm.indexOf(S + 'Hand'), fi = nm.indexOf(S + 'ForeArm'), at = (k) => world(sk.joints[k]).slice(12, 15), H = at(hi), F = at(fi), u = nrm(sub(H, F)), len = Math.hypot(...sub(H, F)), left = S === 'Left' ? 1 : -1;
    const V = []; for (let i = 0; i < P.n; i++) {
      let wh = 0, wf = 0; for (let k = 0; k < 4; k++) { const q = bin[J.o + i * J.s + k], w = bin[W.o + i * W.s + k] / 255; if (q === hi) wh += w; else if (q === fi) wf += w; }
      if (wh + wf < 0.02) continue; const p = [0, 4, 8].map((c) => bin.readFloatLE(P.o + i * P.s + c)), r = sub(p, H), a = dot(r, u); V.push({ i, wh, wf, p, r, a, q: mad(r, u, -a), n: nrm([0, 1, 2].map((c) => bin.readInt8(N.o + i * N.s + c) / 127)) });
    }
    const hand = V.filter((v) => v.wh > 0.6), al = hand.map((v) => v.a).sort((x, y) => x - y), L = al[Math.floor(al.length * 0.98)];
    // 손의 폭: 가운데 손바닥에서 가장 넓은 쪽 (팔 축에 수직인 면 안에서)
    const e1 = nrm(mad([0, 0, 1], u, -u[2])), e2 = cross(u, e1), mid = hand.filter((v) => v.a > 0.35 * L && v.a < 0.75 * L); let mx = 0, my = 0, xx = 0, xy = 0, yy = 0;
    for (const v of mid) { mx += dot(v.q, e1); my += dot(v.q, e2); } mx /= mid.length; my /= mid.length;
    for (const v of mid) { const x = dot(v.q, e1) - mx, y = dot(v.q, e2) - my; xx += x * x; xy += x * y; yy += y * y; }
    let th = 0.5 * Math.atan2(2 * xy, xx - yy); const thin = Math.sqrt(((xx + yy) / 2 - Math.sqrt(((xx - yy) / 2) ** 2 + xy * xy)) / mid.length) * 100;
    const wide = (t) => mad(e1.map((x) => x * Math.cos(t)), e2, Math.sin(t)); let w = wide(th), tip = hand.filter((v) => v.a > 0.75 * L), c0 = tip.reduce((s, v) => s + dot(v.q, w), 0) / tip.length, lo = 0, hiw = 0;
    for (const v of hand) if (v.a > 0.1 * L && v.a < 0.6 * L) { const x = dot(v.q, w) - c0; if (x > hiw) hiw = x; if (-x > lo) lo = -x; }
    if (lo > hiw) { th += Math.PI; w = wide(th); }
    // e1 = 앞, e2 = u × 앞. 왼팔은 +, 오른팔은 − 쪽이 몸 안쪽
    let deg = ((th * 180) / Math.PI + 540) % 360 - 180; const turn = Math.abs(deg - left * GOAL) > 24 ? left * GOAL - deg : 0, curl = CURL * Math.min(1, Math.max(0, (2.5 - thin) / 0.8));
    const pal = cross(u, w).map((x) => x * left), R = Math.max(0.05, ...hand.filter((v) => v.a < 0.2 * L).map((v) => Math.hypot(...v.q)));
    for (const v of V) {
      let p = v.r, n = v.n; const f = v.wh + v.wf;
      if (v.wh > 0.3 && curl > 1) {      // 손가락: 손바닥 위에서부터 손끝까지 활처럼 굽는다 (축 = 폭 쪽)
        const a0 = 0.5 * L, s = v.a - a0;
        if (s > 0) { const k = (curl * Math.PI) / 180 / (L - a0), g = k * Math.min(s, L * 0.6), h = dot(v.q, pal), b = dot(v.q, w), x = Math.sin(g) / k - h * Math.sin(g) , y = (1 - Math.cos(g)) / k + h * Math.cos(g);
          p = [0, 1, 2].map((c) => u[c] * (a0 + x) + pal[c] * y + w[c] * b); const nu = dot(n, u), np = dot(n, pal), nw = dot(n, w); n = [0, 1, 2].map((c) => u[c] * (nu * Math.cos(g) - np * Math.sin(g)) + pal[c] * (nu * Math.sin(g) + np * Math.cos(g)) + w[c] * nw); }
      }
      if (turn) {
        const near = v.wh > 0.35 ? 1 : 1 - sm(R * 1.35, R * 2.1, Math.hypot(...v.q)), t = v.a >= 0 ? 1 : sm(-0.8 * len, 0, v.a), g = ((turn * Math.PI) / 180) * t * Math.max(v.wh, near) * Math.min(1, f * 1.5);      // 넓은 소매는 돌지 않는다
        p = rot(p, u, g); n = rot(n, u, g);
      }
      if (p === v.r) continue;
      for (let c = 0; c < 3; c++) { bin.writeFloatLE(p[c] + H[c], P.o + v.i * P.s + c * 4); bin.writeInt8(Math.max(-127, Math.min(127, Math.round(n[c] * 127))), N.o + v.i * N.s + c); }
    }
    out.push(`${S[0]} 엄지 ${deg.toFixed(0)}° → ${(deg + turn).toFixed(0)}°, 두께 ${thin.toFixed(1)}, 굽힘 ${curl.toFixed(0)}°`);
  }
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < P.n; i++) for (let c = 0; c < 3; c++) { const x = bin.readFloatLE(P.o + i * P.s + c * 4); if (x < lo[c]) lo[c] = x; if (x > hi[c]) hi[c] = x; }
  P.a.min = lo; P.a.max = hi; j.asset.extras = { ...(j.asset.extras ?? {}), hand: 1 };
  let js = Buffer.from(JSON.stringify(j), 'utf8'); while (js.length % 4) js = Buffer.concat([js, Buffer.from(' ')]);
  const head = Buffer.alloc(20), bh = Buffer.alloc(8); d.copy(head, 0, 0, 12); head.writeUInt32LE(28 + js.length + bin.length, 8); head.writeUInt32LE(js.length, 12); head.writeUInt32LE(0x4e4f534a, 16); bh.writeUInt32LE(bin.length, 0); bh.writeUInt32LE(0x004e4942, 4);
  if (!dry) { fs.writeFileSync(file + '.tmp', Buffer.concat([head, js, bh, bin])); fs.renameSync(file + '.tmp', file); }      // 굳은 연결(다른 사본)은 건드리지 않는다
  return out.join(' · ');
}
for (const f of fs.readdirSync(DIR).filter((x) => x.endsWith('.glb') && (!names.length || names.includes(x.slice(0, -4))))) console.log(f.slice(0, -4).padEnd(20), fix(path.join(DIR, f)));
