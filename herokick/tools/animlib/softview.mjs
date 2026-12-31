// 풍운축구 animlib — 브라우저 없이 그리는 판 (node 만). 자세를 보고 판단하는 빠른 그림이다. tools/animlib/README.md
//   몸: 일반 선수(assets/chars/generic.glb) 또는 영웅 GLB 를 CPU 에서 스키닝해 직교 투영으로 그린다. 오른쪽 팔다리 = 붉은빛, 왼쪽 = 푸른빛 (좌우를 헷갈리지 않게).
//   그 밖에 선(뼈대) · 공 · 바닥 · 글자. 한 장에 칸 수십 개가 1–2초에 나온다.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { readGLB } from '../pipeline/lib/glbio.mjs';
import { buildModel, readAccessor } from '../pipeline/lib/glb.js';
import { Rig, applyPose } from '../pipeline/lib/skel.js';

// ───────────────────────── PNG ─────────────────────────
const CRC = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
export function writePNG(file, w, h, rgb) {
  const row = w * 3, raw = Buffer.alloc((row + 1) * h);
  for (let y = 0; y < h; y++) {   // 위 줄과의 차(필터 2)로 줄인다
    const o = y * (row + 1); raw[o] = y ? 2 : 0;
    for (let x = 0; x < row; x++) raw[o + 1 + x] = y ? (rgb[y * row + x] - rgb[(y - 1) * row + x]) & 255 : rgb[x];
  }
  const chunk = (t, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length, 0); b.write(t, 4, 'latin1'); d.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, 8 + d.length)), 8 + d.length); return b; };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0))]));
  return file;
}

// ───────────────────────── 글자 (5×7 점글자, 영문 · 숫자) ─────────────────────────
const GL = '0:7599995e;';   // (아래 표에서 만든다)
const FONT = {}; void GL;
{
  const T = `
0 0E1113151911 0E|1 040C04040404 0E|2 0E1101020408 1F|3 1F0204020111 0E|4 02060A121F02 02|5 1F101E010111 0E|6 0608101E1111 0E|7 1F0102040808 08|8 0E11110E1111 0E|9 0E11110F0102 0C
A 0E11111F1111 11|B 1E11111E1111 1E|C 0E1110101011 0E|D 1C1211111112 1C|E 1F10101E1010 1F|F 1F10101E1010 10|G 0E1110171111 0F|H 1111111F1111 11|I 0E0404040404 0E|J 070202020212 0C|K 111214181412 11|L 101010101010 1F|M 111B15151111 11|N 111119151311 11|O 0E1111111111 0E|P 1E11111E1010 10|Q 0E1111111512 0D|R 1E11111E1412 11|S 0F10100E0101 1E|T 1F0404040404 04|U 111111111111 0E|V 11111111110A 04|W 11111115151B 11|X 11110A040A11 11|Y 1111110A0404 04|Z 1F0102040810 1F
. 000000000000 0C0C|- 0000001F0000 00|+ 0004041F0404 00|: 000C0C000C0C 00|/ 010102040810 10|_ 000000000000 1F|( 020408080804 02|) 080402020204 08|= 00001F001F00 00|% 181902040813 03|, 00000000000C 0408|@ 0E1101 0D1515 0E|> 080402010204 08|< 020408100804 02|* 0004150E1504 00|# 0A0A1F0A1F0A 0A`;
  for (const seg of T.trim().split(/[|\n]/)) { const m = /^(\S)\s+(.+)$/.exec(seg); if (!m) continue; const hex = m[2].replace(/\s/g, ''), r = []; for (let i = 0; i < 14; i += 2) r.push(parseInt(hex.slice(i, i + 2) || '0', 16)); FONT[m[1]] = r; }
}

// ───────────────────────── 화판 ─────────────────────────
export class Sheet {
  /** cols × rows 칸, 칸 크기 w × h. SS = 덧그림 배수(계단 줄이기) */
  constructor(cols, rows, w, h, bg = [238, 240, 236]) {
    this.cols = cols; this.rows = rows; this.w = w; this.h = h; this.W = cols * w; this.H = rows * h; this.SS = 2;
    this.rgb = new Uint8Array(this.W * this.H * 3); for (let i = 0; i < this.rgb.length; i++) this.rgb[i] = bg[i % 3];
    this.tw = w * this.SS; this.th = h * this.SS; this.c = new Float32Array(this.tw * this.th * 3); this.z = new Float32Array(this.tw * this.th); this.bg = bg;
  }
  /** 칸을 시작한다. cam: {yaw, pitch(도), look:[x,y,z], span(세로로 보이는 m)} — 직교 투영. yaw 0 = 캐릭터의 앞(+Z)에서 봄, 90 = 왼쪽(+X)에서 봄, -90 = 오른쪽에서 봄 */
  begin(cam, tint = null) {
    const bg = tint ?? this.bg; for (let i = 0; i < this.z.length; i++) { this.c[i * 3] = bg[0]; this.c[i * 3 + 1] = bg[1]; this.c[i * 3 + 2] = bg[2]; this.z[i] = -1e9; }
    const y = (cam.yaw * Math.PI) / 180, p = (cam.pitch * Math.PI) / 180, cy = Math.cos(y), sy = Math.sin(y), cp = Math.cos(p), sp = Math.sin(p);
    this.F = [sy * cp, sp, cy * cp];            // 눈 쪽 (물체 → 눈)
    this.Rt = [cy, 0, -sy]; this.Up = [-sy * sp, cp, -cy * sp];
    this.look = cam.look; this.k = this.th / cam.span; this.L = norm3([this.F[0] * 0.55 + this.Up[0] * 0.75 - this.Rt[0] * 0.35, this.F[1] * 0.55 + this.Up[1] * 0.75 - this.Rt[1] * 0.35, this.F[2] * 0.55 + this.Up[2] * 0.75 - this.Rt[2] * 0.35]);
    return this;
  }
  proj(x, y, z) { x -= this.look[0]; y -= this.look[1]; z -= this.look[2]; return [this.tw / 2 + this.k * (x * this.Rt[0] + y * this.Rt[1] + z * this.Rt[2]), this.th / 2 - this.k * (x * this.Up[0] + y * this.Up[1] + z * this.Up[2]), x * this.F[0] + y * this.F[1] + z * this.F[2]]; }
  tri(a, b, c, col) {   // a, b, c = 세계 좌표 [x, y, z] (겉면이 반시계)
    const A = this.proj(...a), B = this.proj(...b), C = this.proj(...c), ar = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]); if (ar >= 0) return;   // 뒷면
    const n = norm3(cross(sub(b, a), sub(c, a))), l = 0.38 + 0.62 * Math.max(0, n[0] * this.L[0] + n[1] * this.L[1] + n[2] * this.L[2]);
    this.fill(A, B, C, ar, col[0] * l, col[1] * l, col[2] * l);
  }
  fill(A, B, C, ar, r, g, b) {
    const x0 = Math.max(0, Math.floor(Math.min(A[0], B[0], C[0]))), x1 = Math.min(this.tw - 1, Math.ceil(Math.max(A[0], B[0], C[0]))), y0 = Math.max(0, Math.floor(Math.min(A[1], B[1], C[1]))), y1 = Math.min(this.th - 1, Math.ceil(Math.max(A[1], B[1], C[1])));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = x + 0.5, py = y + 0.5, u = ((B[0] - px) * (C[1] - py) - (C[0] - px) * (B[1] - py)) / ar, v = ((C[0] - px) * (A[1] - py) - (A[0] - px) * (C[1] - py)) / ar, w = 1 - u - v;
      if (u < 0 || v < 0 || w < 0) continue; const z = u * A[2] + v * B[2] + w * C[2], i = y * this.tw + x; if (z <= this.z[i]) continue;
      this.z[i] = z; this.c[i * 3] = r; this.c[i * 3 + 1] = g; this.c[i * 3 + 2] = b;
    }
  }
  /** 굵은 선 (세계 좌표, 굵기 m). front = 늘 앞에 */
  line(a, b, width, col, front = false) {
    const A = this.proj(...a), B = this.proj(...b), r = Math.max(0.8, (width * this.k) / 2), dx = B[0] - A[0], dy = B[1] - A[1], l2 = dx * dx + dy * dy || 1;
    const x0 = Math.max(0, Math.floor(Math.min(A[0], B[0]) - r)), x1 = Math.min(this.tw - 1, Math.ceil(Math.max(A[0], B[0]) + r)), y0 = Math.max(0, Math.floor(Math.min(A[1], B[1]) - r)), y1 = Math.min(this.th - 1, Math.ceil(Math.max(A[1], B[1]) + r));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const t = Math.max(0, Math.min(1, ((x + 0.5 - A[0]) * dx + (y + 0.5 - A[1]) * dy) / l2)), ex = x + 0.5 - A[0] - t * dx, ey = y + 0.5 - A[1] - t * dy; if (ex * ex + ey * ey > r * r) continue;
      const i = y * this.tw + x, z = A[2] + t * (B[2] - A[2]) + width / 2 + (front ? 1e3 : 0); if (z <= this.z[i]) continue; this.z[i] = z; this.c[i * 3] = col[0]; this.c[i * 3 + 1] = col[1]; this.c[i * 3 + 2] = col[2];
    }
  }
  /** 공 · 점 (중심, 반지름 m) */
  ball(p, R, col, front = false) {
    const A = this.proj(...p), r = Math.max(1, R * this.k), x0 = Math.max(0, Math.floor(A[0] - r)), x1 = Math.min(this.tw - 1, Math.ceil(A[0] + r)), y0 = Math.max(0, Math.floor(A[1] - r)), y1 = Math.min(this.th - 1, Math.ceil(A[1] + r));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const u = (x + 0.5 - A[0]) / r, v = (A[1] - y - 0.5) / r, d = u * u + v * v; if (d > 1) continue; const w = Math.sqrt(1 - d), z = A[2] + w * R + (front ? 1e3 : 0), i = y * this.tw + x; if (z <= this.z[i]) continue;
      const nx = u * this.Rt[0] + v * this.Up[0] + w * this.F[0], ny = u * this.Rt[1] + v * this.Up[1] + w * this.F[1], nz = u * this.Rt[2] + v * this.Up[2] + w * this.F[2], l = 0.45 + 0.55 * Math.max(0, nx * this.L[0] + ny * this.L[1] + nz * this.L[2]);
      this.z[i] = z; this.c[i * 3] = col[0] * l; this.c[i * 3 + 1] = col[1] * l; this.c[i * 3 + 2] = col[2] * l;
    }
  }
  /** 바닥 격자 (0.5 m). 몸 아래로만 */
  floor(cx, cz, half = 1.5, col = [196, 206, 190]) {
    const a = Math.floor((cx - half) * 2) / 2, b = Math.floor((cz - half) * 2) / 2, n = Math.round(half * 4) + 1;
    for (let i = 0; i <= n; i++) { this.line([a + i * 0.5, -0.004, b], [a + i * 0.5, -0.004, b + n * 0.5], 0.006, col); this.line([a, -0.004, b + i * 0.5], [a + n * 0.5, -0.004, b + i * 0.5], 0.006, col); }
  }
  /** 칸을 판에 옮긴다 */
  end(col, row, { border = null, label = '', sub = '' } = {}) {
    const S = this.SS, X = col * this.w, Y = row * this.h;
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      let r = 0, g = 0, b = 0; for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const o = ((y * S + j) * this.tw + x * S + i) * 3; r += this.c[o]; g += this.c[o + 1]; b += this.c[o + 2]; }
      const o = ((Y + y) * this.W + X + x) * 3, k = S * S; this.rgb[o] = r / k; this.rgb[o + 1] = g / k; this.rgb[o + 2] = b / k;
    }
    const edge = border ?? [205, 208, 202], t = border ? 3 : 1;
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (x < t || y < t || x >= this.w - t || y >= this.h - t) { const o = ((Y + y) * this.W + X + x) * 3; this.rgb[o] = edge[0]; this.rgb[o + 1] = edge[1]; this.rgb[o + 2] = edge[2]; }
    if (label) this.text(X + 5, Y + 5, label, [30, 40, 60]);
    if (sub) this.text(X + 5, Y + this.h - 13, sub, border ? [190, 60, 0] : [70, 80, 90]);
  }
  text(x, y, s, col = [30, 30, 30], k = 1) {
    for (const ch of String(s).toUpperCase()) { const g = FONT[ch]; if (g) for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) if (g[r] & (16 >> c)) for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) { const px = x + c * k + i, py = y + r * k + j; if (px < 0 || py < 0 || px >= this.W || py >= this.H) continue; const o = (py * this.W + px) * 3; this.rgb[o] = col[0]; this.rgb[o + 1] = col[1]; this.rgb[o + 2] = col[2]; } x += 6 * k; }
  }
  save(file) { return writePNG(file, this.W, this.H, this.rgb); }
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm3 = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// ───────────────────────── 몸 (메시) ─────────────────────────
const SKIN = [226, 178, 146], RED = [222, 74, 60], BLUE = [58, 112, 214], GREY = [232, 232, 236], DARK = [70, 74, 92], HAIR = [66, 48, 40];
const mixc = (a, b, w) => [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w, a[2] + (b[2] - a[2]) * w];
const GEN_PARTS = { head: 0, shirt: 0, shorts: 0, arms: 0, hands: 0, legs: 0, socks: 0, boots: 0, hair_03: 0 };
/** 그릴 몸 하나: {rig, prims, pose(CPose), draw(sheet), low(), verts}. file 이 없으면 일반 선수. build: 0.86–1.22 (몸 너비 — 일반 선수만) */
export class Doll {
  constructor(file, { scale = 1, build = 1 } = {}) {
    const g = readGLB(file), J = g.json, model = buildModel(g); this.rig = new Rig(model); this.scale = scale; this.generic = /generic\.glb$/.test(file); this.prims = [];
    const keyOfJoint = model.skin.joints.map((j) => this.rig.keyOf[j] ?? '');
    for (const nd of J.nodes) {
      if (nd.mesh == null || (this.generic && !(nd.name in GEN_PARTS))) continue;
      for (const p of J.meshes[nd.mesh].primitives) {
        const A = p.attributes, base = readAccessor(g, A.POSITION, true), pos = Float32Array.from(base); if (A.JOINTS_0 == null) continue;
        if (this.generic && p.targets?.length && build !== 1) {   // 몸 너비 셰이프 키 (첫째 = 마름, 둘째 = 큼 으로 본다)
          const names = J.meshes[nd.mesh].extras?.targetNames ?? [], slim = names.findIndex((x) => /slim|thin/i.test(x)), big = names.findIndex((x) => /big|broad|wide|fat/i.test(x)), ti = build < 1 ? slim : big;
          if (ti >= 0) { const d = readAccessor(g, p.targets[ti].POSITION, true), w = build < 1 ? (1 - build) / 0.12 : (build - 1) / 0.18; for (let i = 0; i < pos.length; i++) pos[i] += d[i] * w; }
        }
        const idx = p.indices != null ? readAccessor(g, p.indices) : Uint32Array.from({ length: pos.length / 3 }, (_, i) => i), jn = readAccessor(g, A.JOINTS_0), wt = Float32Array.from(readAccessor(g, A.WEIGHTS_0, true)), n = pos.length / 3;
        const col = new Array(n); for (let i = 0; i < n; i++) { let b = 0; for (let c = 1; c < 4; c++) if (wt[i * 4 + c] > wt[i * 4 + b]) b = c; col[i] = this.colour(nd.name, keyOfJoint[jn[i * 4 + b]]); }
        this.prims.push({ name: nd.name, pos, idx, jn, wt, col, n, out: new Float32Array(n * 3) });
      }
    }
  }
  colour(part, key) {
    const side = /R$/.test(key) ? RED : /L$/.test(key) ? BLUE : null;
    if (this.generic) { if (part === 'head') return SKIN; if (/^hair/.test(part)) return HAIR; if (part === 'shirt') return side && /arm/i.test(key) ? mixc(GREY, side, 0.35) : GREY; if (part === 'shorts') return side ? mixc(DARK, side, 0.25) : DARK; if (part === 'boots') return side ? mixc(side, [0, 0, 0], 0.25) : DARK; if (part === 'socks') return side ? mixc(side, [255, 255, 255], 0.35) : GREY; return side ? mixc(SKIN, side, 0.22) : SKIN; }
    return side ? mixc(/^(foot|toe|hand)/.test(key) ? side : [214, 206, 196], side, 0.38) : key === 'head' || key === 'neck' ? SKIN : [206, 204, 210];
  }
  /** 정규 자세를 입힌다 (정점까지). 자리에 off [x, z] 를 더한다 */
  pose(P) {
    const rig = this.rig; applyPose(rig, P); const jm = rig.jm, s = this.scale;
    for (const p of this.prims) for (let i = 0; i < p.n; i++) {
      const x = p.pos[i * 3], y = p.pos[i * 3 + 1], z = p.pos[i * 3 + 2]; let X = 0, Y = 0, Z = 0;
      for (let c = 0; c < 4; c++) { const w = p.wt[i * 4 + c]; if (!w) continue; const o = p.jn[i * 4 + c] * 12; X += w * (jm[o] * x + jm[o + 1] * y + jm[o + 2] * z + jm[o + 3]); Y += w * (jm[o + 4] * x + jm[o + 5] * y + jm[o + 6] * z + jm[o + 7]); Z += w * (jm[o + 8] * x + jm[o + 9] * y + jm[o + 10] * z + jm[o + 11]); }
      p.out[i * 3] = X * s; p.out[i * 3 + 1] = Y * s; p.out[i * 3 + 2] = Z * s;
    }
    return this;
  }
  /** 가장 낮은 정점 [높이, 조각 이름] */
  low() { let m = 1e9, nm = ''; for (const p of this.prims) for (let i = 1; i < p.out.length; i += 3) if (p.out[i] < m) { m = p.out[i]; nm = p.name; } return [m, nm]; }
  draw(sh) { for (const p of this.prims) { const o = p.out, I = p.idx; for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3; sh.tri([o[a], o[a + 1], o[a + 2]], [o[b], o[b + 1], o[b + 2]], [o[c], o[c + 1], o[c + 2]], p.col[I[t]]); } } return this; }
}
