// src/gfx/chars/men.js — 일반 선수의 두상 · 머리카락 · 수염 (assets/chars/men). 한 도형에 사람마다의 자리 · 법선 · 살 그림. 담당 gfx-chars.
//# allFunctionsCalledOnLoad
//   loadMen(assets, picks, sheet) → Promise<boolean>    men.bin 은 한 번, 그림은 고른 번호의 것만 미리 풀어 둔다. 몸을 다 지으면 doneMen() 으로 알린다. men.bin 이 없으면 false
//   manParts(pick, joints, sheet) → [[이름, 조각]]   generic.js 가 합치는 조각 ('man' 머리 · 'man_hair' 머리카락). uv 는 큰 질감 기준
//   paintMan(g, pick, c, sheet)                  질감의 머리 칸과 머리카락 칸을 칠한다. 화소를 읽지 않는다 (곱하기와 가림판뿐)
// pick 은 casting.js. 질감은 512×512 의 눈금으로 적는다: 위의 반은 옷과 몸(generic_uv.json 그대로), 아래 왼쪽이 머리, 오른쪽이 머리카락. 내 선수는 두 배(1024)로 그리고 머리카락 밑에 차림의 칸이 있다.

const DIR = 'chars/men/';
/** scale = 512 눈금 하나가 몇 화소인가. head [x, y, 한 변], hair · gear [x, y, 너비, 높이] */
export const SHEET = Object.freeze({
  own: Object.freeze({ id: 'own', scale: 2, size: [512, 512], head: [0, 256, 256], hair: [256, 256, 256, 128], gear: [256, 384, 256, 128] }),
  lite: Object.freeze({ id: 'lite', scale: 1, size: [512, 512], head: [0, 256, 256], hair: [256, 256, 256, 256], gear: null }),
});
const GAIN = 1.18;                                   // 살 그림의 1.0 = 살빛 × 1.18
const THICK = 0.00004;                               // 수염 두께(bt_) 1 = 0.04 mm
const REST_MS = 8000;                                // 이만큼 아무도 짓지 않으면 푼 그림을 내려놓는다 (받은 바이트는 그대로 있다)
const two = (n) => String(n).padStart(2, '0'), F = (n) => 'f' + two(n), H = (n) => 'h' + two(n), B = (n) => 'b' + two(n);

// ── 받기 ──────────────────────────────────────────────────────────────────────
let bin = null, wait = null, busy = 0, timer = 0;
const pics = new Map(), still = new Map();            // 이름 → 그림 | Promise, 머리 · 머리카락마다 늘 같은 배열

const TYPE = { u16: Uint16Array, i16: Int16Array, u8: Uint8Array, i8: Int8Array };
function open(buf) {
  const u = new DataView(buf), len = u.getUint32(4, true);
  if (u.getUint32(0, false) !== 0x484b4d4e) throw new Error('men.bin');
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, len))), at = 8 + len, arr = {};
  if (head.v !== 3) throw new Error('men.bin v' + head.v);
  for (const [k, [o, n, t]] of Object.entries(head.arrays)) arr[k] = new TYPE[t](buf, at + o, n);
  return { ...head, arr };
}
/** 색인의 목록은 앞 번호와의 차이로 담겨 있다 (한두 바이트씩). 처음 쓸 때 한 번 푼다 */
function ids(k) {
  const b = bin.arr[k]; if (!(b instanceof Uint8Array)) return b || null;
  let n = 0; for (const v of b) if (v < 128) n += 1;
  const out = new Uint16Array(n); for (let i = 0, o = 0, v = 0; o < n; o++) { let d = b[i++]; if (d > 127) d += (b[i++] - 1) * 128; v += d & 1 ? -(d + 1) >> 1 : d >> 1; out[o] = v; }
  return (bin.arr[k] = out);
}
/** 조각의 성긴 색인 [작게 보일 때의 그림, 그림자] (tools/blender/men/low). 같은 꼭짓점을 더 적은 세모로 잇는다. batch.js 가 쓴다. 없으면 null */
export const lowOf = (name) => (bin && bin.arr['ls_' + name] ? [ids('lo_' + name), ids('ls_' + name)] : null);
export const menReady = () => !!bin;
export const menInfo = () => bin;

const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
/** 수염과 빡빡머리의 가림판에는 올을 미리 그려 둔다: 바탕 · 밝은 올 · 어두운 올. 사람마다는 색을 반투명하게 덮기만 하면 결이 비친다 (사람마다 획을 그으면 몸을 짓는 시간이 두 배가 된다) */
const TW = 320, TH = 256, tiles = [], WOOL = /^beard_|^scalp_h(01|25)$/, KNIT = [96, 84, 74];
function strandTile(k) {
  if (tiles[k]) return tiles[k]; const c = canvas(TW, TH), t = c.getContext('2d'); let r = 7 + k * 5; const R = () => (r = (Math.imul(r, 48271) >>> 0) % 2147483647) / 2147483647;
  t.fillStyle = `rgb(${KNIT})`; t.fillRect(0, 0, TW, TH); t.lineWidth = 1.2;
  for (let i = 0, n = k ? 1500 : 830; i < n; i++) {
    const x = R() * TW, y = R() * TH, l = 22 * (0.5 + R()), dx = ((x / TW - 0.5) * 1.15 + (R() - 0.5) * 0.35) * l; t.strokeStyle = i % 5 < 2 ? '#000' : 'rgb(255,222,196)';
    t.beginPath(); t.moveTo(x, y); t.lineTo(x + dx * 0.45, y + l * 0.5); t.lineTo(x + dx, y + l); t.stroke();
  }
  return (tiles[k] = c);
}
function weave(im, name) {
  const W = im.width, HH = im.height, c = canvas(W, HH), t = c.getContext('2d'), s = W < 160 ? 2 : 1;
  t.drawImage(strandTile(name[0] === 's' ? 1 : 0), (TW - W * s) / 2, 0, W * s, HH * s, 0, 0, W, HH); t.globalCompositeOperation = 'destination-in'; t.drawImage(im, 0, 0); if (im.close) im.close(); return c;
}
/** 그림 하나를 화면의 실 밖에서 푼다. 이름 끝의 '@' = 작은 질감의 칸 크기로 줄여서 */
async function fetchPic(assets, key) {
  const small = key.endsWith('@'), name = small ? key.slice(0, -1) : key, path = DIR + name + '.webp', to = small ? { resizeWidth: 256, resizeHeight: 256, resizeQuality: 'medium' } : null;
  if (typeof createImageBitmap === 'function') { try { const b = await assets.buffer(path); if (!b) return null; const blob = new Blob([b], { type: 'image/webp' }); return await (to ? createImageBitmap(blob, to).catch(() => createImageBitmap(blob)) : createImageBitmap(blob)); } catch { /* 아래로 */ } }
  return assets.image(path);
}
function pic(assets, name) {
  if (!pics.has(name)) pics.set(name, fetchPic(assets, name).then((im) => { if (im && WOOL.test(name)) im = weave(im, name); if (im) pics.set(name, im); else pics.delete(name); return im; }, () => { pics.delete(name); return null; }));
  return pics.get(name);
}
const got = (name) => { const im = pics.get(name); return im && !im.then ? im : null; };
const cut = (sheet) => (sheet.scale === 1 ? '@' : '');
function needs(p, end) {
  const w = ['brow_', 'eye_'].map((k) => k + F(p.face)).concat('scalp_' + H(p.hair), 'skin_' + F(p.face) + end);
  if (p.beard) w.push('beard_' + B(p.beard)); if (p.shade) w.push('beard_b03');
  if (bin.hair[p.hair].tris) w.push('hair_' + H(p.hair) + end);
  for (const m of p.marks) if (bin.marks[m]) w.push('mark_' + m);
  return w;
}
export async function loadMen(assets, picks, sheet = SHEET.lite) {
  busy += 1; clearTimeout(timer);
  try {
    if (!bin) { if (assets.has(DIR + 'men.bin') === false) return false; wait = wait || assets.buffer(DIR + 'men.bin').then((b) => { if (b) bin = open(b); }); await wait; wait = null; }
    if (!bin) return false;
    await Promise.all(picks.flatMap((p) => needs(p, cut(sheet))).map((n) => pic(assets, n)));
    return true;
  } catch (e) { wait = null; console.warn('[hk:chars] men.bin unusable - old heads instead (' + (e && e.message ? e.message : e) + ')'); return false; }
}
/** 짓지 않고 미리 받아만 둔다 (그림은 풀지 않은 바이트로) → Promise<boolean> */
export async function fetchMan(assets, pick, sheet) {
  const ok = await loadMen(assets, [], sheet); doneMen();
  if (ok) await Promise.all(needs(pick, cut(sheet)).map((n) => assets.buffer(DIR + n.replace('@', '') + '.webp').catch(() => null)));
  return ok;
}
/** 다 지었다. 아무도 짓지 않은 지 오래면 푼 그림을 내려놓는다 */
export function doneMen() {
  busy = Math.max(0, busy - 1);
  if (busy || typeof setTimeout === 'undefined') return;
  clearTimeout(timer);
  timer = setTimeout(() => { if (busy) return; for (const [k, im] of pics) if (!im.then) { if (im.close) im.close(); pics.delete(k); } wash.clear(); }, REST_MS);
}

// ── 도형 ──────────────────────────────────────────────────────────────────────
const attr = (array, itemSize, normalized) => ({ array, itemSize, normalized, isInterleavedBufferAttribute: false });
/** 늘 같은 배열들 (사람과 상관없이): 자리(m) · 법선 · uv · 색 · 뼈 · 색인. dusk = 외곽선이 얇은 점(두피에 닿는 데)을 어둡게 하는 만큼 */
function base(key, P, N, U, al, ix, wt, low, rect, joints, flip, dusk = 0) {
  if (still.has(key)) return still.get(key);
  const n = P.length / 3, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Uint16Array(n * 2), color = new Uint8Array(n * 4).fill(255), si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4), s = flip ? -1 : 1;
  for (let i = 0; i < n * 3; i++) { pos[i] = P[i] / bin.q + (i % 3 === 1 ? bin.y0 : 0); nor[i] = N[i] / 127; }
  if (flip) for (let i = 0; i < n * 3; i += 3) { pos[i] *= s; nor[i] *= s; }
  for (let i = 0; i < n; i++) {
    uv[i * 2] = rect[0] * 65535 + U[i * 2] * rect[2]; uv[i * 2 + 1] = rect[1] * 65535 + U[i * 2 + 1] * rect[3]; color[i * 4 + 3] = al[i];
    if (dusk) color[i * 4] = color[i * 4 + 1] = color[i * 4 + 2] = 255 - dusk * (255 - al[i]);      // 두피에 닿는 뿌리는 어둡게: 밝은 머리의 가장자리가 두피 그림에 이어진다
    for (let k = 0; k < 3; k++) { si[i * 4 + k] = joints[k]; sw[i * 4 + k] = k === 2 ? 255 - sw[i * 4] - sw[i * 4 + 1] : wt[i * 2 + k]; }
  }
  const turn = (l) => (flip && l ? l.map((_, i) => l[i - i % 3 + 2 - i % 3]) : l), out = { n, pos, nor, index: turn(ix), low: low && low.map(turn), share: { uv: attr(uv, 2, true), color: attr(color, 4, true), skinIndex: attr(si, 4, false), skinWeight: attr(sw, 4, true) } };
  still.set(key, out);
  return out;
}
/** 머리카락의 점마다 가장 가까운 얼굴의 점과 그 몫 (모양 값이 관자놀이 · 귀 · 목을 옮기면 머리끝도 따라간다). 머리마다 한 번 */
function nearest(st, head) {
  if (st.near) return st.near;
  const id = new Int16Array(st.n), w = new Float32Array(st.n), E = bin.n - bin.eye * 2, h = head.pos, p = st.pos;
  if (!head.tall) { const by = Array.from({ length: E }, (_, j) => j).sort((a, b) => h[a * 3 + 1] - h[b * 3 + 1]); head.tall = { by, xyz: Float32Array.from({ length: E * 3 }, (_, j) => h[by[(j / 3) | 0] * 3 + j % 3]) }; }
  const { by, xyz } = head.tall, last = E - 1;
  for (let i = 0; i < st.n; i++) {                                // 높이의 차례로 늘어놓은 점들에서 위아래로 번갈아 넓혀 가며 찾는다 (5 cm 밖은 몫이 0)
    let d = 0.0025, k = 0, a = 0, b = last; const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2];
    while (a < b) { const m = (a + b) >> 1; if (xyz[m * 3 + 1] < y) a = m + 1; else b = m; }
    for (let j = a; j <= last; j++) { const v = xyz[j * 3 + 1] - y; if (v * v >= d) break; const u = xyz[j * 3] - x, t = xyz[j * 3 + 2] - z, q = u * u + v * v + t * t; if (q < d) { d = q; k = by[j]; } }
    for (let j = a - 1; j >= 0; j--) { const v = xyz[j * 3 + 1] - y; if (v * v >= d) break; const u = xyz[j * 3] - x, t = xyz[j * 3 + 2] - z, q = u * u + v * v + t * t; if (q < d) { d = q; k = by[j]; } }
    id[i] = k; w[i] = Math.max(0, 1 - Math.sqrt(d) / 0.05);
  }
  return (st.near = { id, w });
}
/** 고른 자리의 옮김을 성긴 격자에서 읽는다 (머리카락을 이 사람의 머리에 맞춘다) */
function bend(pos, La, Lb, t) {
  const { lo, hi, n } = bin.lattice, q = 10 / bin.q, W = n[0], WH = n[0] * n[1];
  for (let i = 0; i < pos.length; i += 3) {
    const u = Math.max(0, Math.min(n[0] - 1.0001, (pos[i] - lo[0]) / (hi[0] - lo[0]) * (n[0] - 1))), v = Math.max(0, Math.min(n[1] - 1.0001, (pos[i + 1] - lo[1]) / (hi[1] - lo[1]) * (n[1] - 1))), w = Math.max(0, Math.min(n[2] - 1.0001, (pos[i + 2] - lo[2]) / (hi[2] - lo[2]) * (n[2] - 1)));
    const a = u | 0, b = v | 0, c = w | 0, fu = u - a, fv = v - b, fw = w - c, o = c * WH + b * W + a;
    for (let k = 0; k < 8; k++) {
      const m = (k & 1 ? fu : 1 - fu) * (k & 2 ? fv : 1 - fv) * (k & 4 ? fw : 1 - fw) * q, j = (o + (k & 1) + (k & 2 ? W : 0) + (k & 4 ? WH : 0)) * 3;
      for (let e = 0; e < 3; e++) pos[i + e] += m * (Lb ? La[j + e] * (1 - t) + Lb[j + e] * t : La[j + e]);
    }
  }
}

const headOf = (pick, joints, sheet) => { const A = bin.arr, f = F(pick.face), [TW, TH] = sheet.size, [hx, hy, hs] = sheet.head; return base(sheet.id + f, A['p_' + f], A['n_' + f], A.uv, A.alpha, ids('index'), A.weight, lowOf('head'), [hx / TW, hy / TH, hs / TW, hs / TH], joints, 0); };
const hairOf = (pick, joints, sheet) => { const A = bin.arr, h = H(pick.hair), [TW, TH] = sheet.size, [rx, ry, rw, rh] = sheet.hair; return base(sheet.id + h + pick.flip, A['hp_' + h], A['hn_' + h], A['hu_' + h], A['ha_' + h], ids('hi_' + h), A['hw_' + h], lowOf(h), [rx / TW, ry / TH, rw / TW, rh / TH], joints, pick.flip, 0.3); };
/** 번호마다 한 번 하는 일을 먼저 해 둔다: 몸을 짓는 토막이 처음에도 길지 않게 */
export function warmMan(pick, joints, sheet) { if (!bin) return; const st = headOf(pick, joints, sheet); if (bin.hair[pick.hair].tris) nearest(hairOf(pick, joints, sheet), st); }

/** 맨머리의 정수리: 모난 윤곽이 서지 않게 위쪽 모서리의 가운데마다 점을 하나 더 둔다 (두 끝의 법선이 이루는 둥근 면 위에). 머리카락 조각이 없는 머리에만 */
function round(part, y0 = 1.690) {
  const { n, pos, nor, index, share } = part, mids = new Map(), P = Array.from(pos), N = Array.from(nor), add = [], ix = [];
  const mid = (a, b) => {
    if (pos[a * 3 + 1] < y0 || pos[b * 3 + 1] < y0) return -1;
    const key = a < b ? a * 65536 + b : b * 65536 + a; if (mids.has(key)) return mids.get(key);
    const at = [0, 1, 2].map((k) => (pos[a * 3 + k] + pos[b * 3 + k]) / 2), to = at.slice(), q = [0, 1, 2].map((k) => nor[a * 3 + k] + nor[b * 3 + k]), l = Math.hypot(...q) || 1;
    for (const v of [a, b]) { let d = 0; for (let k = 0; k < 3; k++) d += (at[k] - pos[v * 3 + k]) * nor[v * 3 + k]; for (let k = 0; k < 3; k++) to[k] -= d * nor[v * 3 + k] * 0.36; }
    P.push(...to); N.push(...q.map((x) => x / l)); add.push([a, b]); mids.set(key, n + add.length - 1); return n + add.length - 1;
  };
  for (let i = 0; i < index.length; i += 3) {
    const v = [index[i], index[i + 1], index[i + 2]], m = [mid(v[0], v[1]), mid(v[1], v[2]), mid(v[2], v[0])], c = m.filter((x) => x >= 0).length;
    if (!c) ix.push(...v);
    else if (c === 3) ix.push(v[0], m[0], m[2], m[0], v[1], m[1], m[2], m[1], v[2], m[0], m[1], m[2]);
    else { const k = m.findIndex((x) => x >= 0); ix.push(v[k], m[k], v[(k + 2) % 3], m[k], v[(k + 1) % 3], v[(k + 2) % 3]); }      // 위쪽의 끝: 점 셋 가운데 둘만 높으면 모서리도 하나다
  }
  const grow = (a) => { const s = a.itemSize, o = new a.array.constructor((n + add.length) * s); o.set(a.array); add.forEach(([x, y], i) => { for (let k = 0; k < s; k++) o[(n + i) * s + k] = a.array === share.skinIndex.array ? a.array[x * s + k] : Math.round((a.array[x * s + k] + a.array[y * s + k]) / 2); }); return { ...a, array: o }; };
  return { ...part, n: n + add.length, pos: Float32Array.from(P), nor: Float32Array.from(N), index: Uint16Array.from(ix), share: Object.fromEntries(Object.entries(share).map(([k, a]) => [k, grow(a)])) };
}
/** joints = [Spine, neck, Head] 의 번호 */
export function manParts(pick, joints, sheet) {
  const A = bin.arr, f = F(pick.face), m = bin.faces[pick.face], [TW, TH] = sheet.size, [hx, hy, hs] = sheet.head, out = [], q = 1 / bin.q, n = bin.n, eye0 = n - bin.eye * 2;
  const st = headOf(pick, joints, sheet), pos = st.pos.slice(), nor = st.nor.slice(), uv = st.share.uv.array.slice(), ec = m.ec;
  const [f2, t] = pick.mix || [0, 0], P2 = t ? A['p_' + F(f2)] : null, N2 = t ? A['n_' + F(f2)] : null;
  if (t) for (let i = 0; i < eye0; i++) {                       // 다른 얼굴을 섞는다. 눈가(2–4.5 cm)는 제 것: 눈꺼풀과 눈알의 그림이 어긋나지 않게
    const x = st.pos[i * 3], y = st.pos[i * 3 + 1], z = st.pos[i * 3 + 2], e = ec[x > 0 ? 0 : 1], d = z > 0.03 ? Math.hypot(x - e[0], y - e[1]) : 1, w = Math.max(0, Math.min(1, (d - 0.02) / 0.025)) * t;
    if (w) for (let k = 0; k < 3; k++) { const j = i * 3 + k; pos[j] += (P2[j] * q + (k === 1 ? bin.y0 : 0) - pos[j]) * w; nor[j] += (N2[j] / 127 - nor[j]) * w; }
  }
  const add = (S, v) => { if (S && v) for (let i = 0, g = v * bin.slideMax / 127; i < n * 3; i++) if (S[i]) pos[i] += S[i] * g; };
  const before = pos.slice(); pick.shape.forEach((v, i) => add(A['s_' + i], v)); add(A.s_asym, pick.asym);
  const T = pick.beard && A['bt_' + B(pick.beard)], moved = pos.slice(); if (T) for (let i = 0; i < eye0; i++) if (T[i]) for (let k = 0; k < 3; k++) pos[i * 3 + k] += st.nor[i * 3 + k] * T[i] * THICK;
  // 눈알의 uv 는 옮기기 전의 자리에서: 눈알 가운데에서 가로 ±15.2 mm, 세로 ±9.5 mm 가 눈알 칸이다. 오른눈은 거울로 같은 칸을 쓴다
  const [ex, ey, ew, eh] = bin.eyeAt, box = (v, w) => Math.max(1, Math.min(w - 1, v));
  for (let i = eye0; i < n; i++) {
    const s = i - eye0 < bin.eye ? 0 : 1, x = (st.pos[i * 3] - ec[s][0]) * (s ? -1 : 1), y = st.pos[i * 3 + 1] - ec[s][1];
    uv[i * 2] = (hx + (ex + box((x / 0.0304 + 0.5) * ew, ew)) * hs / 512) / TW * 65535; uv[i * 2 + 1] = (hy + (ey + box((0.5 - y / 0.019) * eh, eh)) * hs / 512) / TH * 65535;
  }
  const body = { n, pos, nor, morph: [], index: st.index, low: st.low, share: { ...st.share, uv: attr(uv, 2, true) } }, bare = !bin.hair[pick.hair].tris;
  out.push(['man', bare ? round({ ...body, low: st.low && [null, st.low[1]] }) : body]);      // 둥글린 정수리는 점이 더 있다: 그림에는 늘 온전한 색인
  if (bin.hair[pick.hair].tris) {
    const sh = hairOf(pick, joints, sheet), p = sh.pos.slice();
    bend(p, A['l_' + f], t ? A['l_' + F(f2)] : null, t);
    const { id, w } = nearest(sh, st); for (let i = 0; i < sh.n; i++) if (w[i]) for (let k = 0; k < 3; k++) p[i * 3 + k] += (moved[id[i] * 3 + k] - before[id[i] * 3 + k]) * w[i];
    out.push(['man_hair', { ...sh, pos: p, morph: [], bun: bin.hair[pick.hair].bun }]);
  }
  return out;
}

/** 앞에서 곧게 본 겉의 자리 z: 높이 y 의 세 자리(가운데 · 좌우 wide)를 지나는 삼각형 가운데 가장 앞 (없으면 -9) */
export function frontAt(pos, ix, v0, y, wide) {
  let z = -9;
  for (let t = 0; t < ix.length; t += 3) {
    const a = (v0 + ix[t]) * 3, b = (v0 + ix[t + 1]) * 3, c = (v0 + ix[t + 2]) * 3, ya = pos[a + 1] - y, yb = pos[b + 1] - y, yc = pos[c + 1] - y;
    if (ya > 0 && yb > 0 && yc > 0 || ya < 0 && yb < 0 && yc < 0) continue;
    const d = (yb - yc) * (pos[a] - pos[c]) + (pos[c] - pos[b]) * (ya - yc); if (Math.abs(d) < 1e-9) continue;
    for (let k = -1; k < 2; k++) { const x = k * wide, p = ((pos[c] - pos[b]) * -yc + (yb - yc) * (x - pos[c])) / d, q = ((pos[a] - pos[c]) * -yc + (yc - ya) * (x - pos[c])) / d; if (p >= 0 && q >= 0 && p + q <= 1) z = Math.max(z, p * pos[a + 2] + q * pos[b + 2] + (1 - p - q) * pos[c + 2]); }
  }
  return z;
}
/**
 * 헤딩에서 공이 닿는 자리 → [높이, 앞, 법선의 위, 법선의 앞] (쉬는 자세 m). heads = [[종류 'man' | 'hair' | 'hat', 색인, 첫 점]], pos = 합친 자리.
 * 이마의 살(눈썹 위 – 머리카락 앞)에서 잰다: 머리카락의 법선은 제멋대로라 머리마다 공이 위아래로 4 cm 씩 달라졌다. 앞머리는 1.2 cm 까지만 두께로 친다(눌린다).
 * 모자를 썼으면 공을 여러 각에서 굴려 와 가장 깊이 오는 데: 앞으로 나온 챙이 있으면 챙 위의 모자 몸통이 된다.
 */
export function browOf(heads, pos) {
  let skin = -9, hair = -9; const hat = [];
  for (const [kind, ix, v0] of heads) {
    if (kind === 'hat') {
      for (let t = 0; t < ix.length; t += 3) for (let e = 0; e < 3; e++) {
        const a = (v0 + ix[t + e]) * 3, b = (v0 + ix[t + (e + 1) % 3]) * 3, m = Math.min(12, 1 + Math.ceil(Math.hypot(pos[a + 1] - pos[b + 1], pos[a + 2] - pos[b + 2]) / 0.012));
        for (let i = 0; i < m; i++) { const u = i / m, x = pos[a] + (pos[b] - pos[a]) * u, y = pos[a + 1] + (pos[b + 1] - pos[a + 1]) * u, z = pos[a + 2] + (pos[b + 2] - pos[a + 2]) * u; if (Math.abs(x) < 0.05 && z > 0.02 && y < 1.90) hat.push([y, z]); }
      }
      continue;
    }
    const z = frontAt(pos, ix, v0, BROW.y, 0.02);
    if (kind === 'man') skin = z; else hair = Math.max(hair, z);
  }
  if (skin < 0) return null;
  const front = skin + Math.min(BROW.hair, Math.max(0, hair - skin)), n0 = [Math.sin(BROW.tilt), Math.cos(BROW.tilt)];
  if (!hat.length) return [BROW.y, front, ...n0];
  const R = 0.11, soft = BROW.soft, oy = BROW.y, oz = front - 0.09; let best = null;      // 공의 가운데를 머리 안의 한 점에서 각마다 바깥으로 뺀다
  for (let a = BROW.tilt; a < 1.1; a += 0.05) {
    const s = Math.sin(a), c = Math.cos(a); let t = R - soft + 0.09 / (s * n0[0] + c * n0[1]);
    for (const [y, z] of hat) { const u = (y - oy) * s + (z - oz) * c, w = (R - soft) ** 2 - ((y - oy) ** 2 + (z - oz) ** 2 - u * u); if (w > 0) t = Math.max(t, u + Math.sqrt(w)); }
    if (!best || t + 0.05 * (a - BROW.tilt) < best[0]) best = [t + 0.05 * (a - BROW.tilt), t, s, c];
  }
  const [, t, s, c] = best; return [oy + s * (t - R), oz + c * (t - R), s, c];
}
const BROW = Object.freeze({ y: 1.722, hair: 0.012, tilt: 0.28, soft: 0.01 });

// ── 칠하기 ────────────────────────────────────────────────────────────────────
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const css = (c) => `rgb(${c.map((v) => Math.max(0, Math.min(255, Math.round(v)))).join(',')})`;
const mixc = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const lum = (c) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
const wash = new Map();                              // 물들이는 판: 가림판의 크기마다 하나 (통째로 지우고 쓰므로 앞의 그림을 베끼지 않는다)
/** 가림판을 색으로 물들여 얹는다. 가림판은 비지 않은 네모만 담겨 있다 (bin.mask = 512 칸에서의 자리). lip 이면 입술의 자리를 비우고, ky 는 위아래로 늘리는 배율(눈썹의 굵기) */
/** 짙은 살의 얼굴은 입술이 살보다 밝다: 옅은 살에 얹으면 허옇게 되므로 붉은 기를 곱한다 */
function lips(g, L) {
  g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = 'rgb(214,150,138)';
  const c = 255.75, pts = [...L.map((p) => [c + p[0] / 2, p[1]]), ...L.slice().reverse().map((p) => [c + p[0] / 2, p[2]]), ...L.map((p) => [c - p[0] / 2, p[2]]), ...L.slice().reverse().map((p) => [c - p[0] / 2, p[1]])];
  for (const [w, a] of [[0, 0.5], [3, 0.3]]) { g.globalAlpha = a; g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.closePath(); g.fill(); if (w) { g.lineWidth = w; g.strokeStyle = g.fillStyle; g.stroke(); } }
  g.restore();
}
/** hairs 0 한 빛깔 | 0.04–0.34 밑의 올이 비치는 만큼 (그때 color 는 [r, g, b]) */
function stamp(g, name, color, a, flip = 0, lip = null, ky = 1, hairs = 0) {
  const im = got(name), r = bin.mask[name] || (bin.marks[name.slice(5)] || {}).rect;
  if (!im || !r || !a) return;
  const W = im.width, HH = im.height, size = W * 1024 + HH; if (!wash.has(size)) wash.set(size, canvas(W, HH));
  const tmp = wash.get(size), t = tmp.getContext('2d');
  t.globalCompositeOperation = 'source-over'; t.globalAlpha = 1; t.clearRect(0, 0, W, HH); t.drawImage(im, 0, 0); t.globalCompositeOperation = 'source-atop'; if (hairs) { t.globalAlpha = 1 - hairs; color = css(color.map((v, i) => (v - hairs * KNIT[i]) / (1 - hairs))); }
  t.fillStyle = color; t.fillRect(0, 0, W, HH); t.globalAlpha = 1;
  if (lip) {
    const kx = W / r[2], k1 = HH / r[3], c = (255.75 - r[0]) * kx, L = [...lip.map((p) => [c + p[0] / 2 * kx, p[1]]), ...lip.slice().reverse().map((p) => [c + p[0] / 2 * kx, p[2]]), ...lip.map((p) => [c - p[0] / 2 * kx, p[2]]), ...lip.slice().reverse().map((p) => [c - p[0] / 2 * kx, p[1]])];
    t.globalCompositeOperation = 'destination-out'; for (const [d, k] of [[0, 1], [2, 0.5], [4, 0.3]]) { t.globalAlpha = k; t.beginPath(); L.forEach((p, i) => t[i ? 'lineTo' : 'moveTo'](p[0], (p[1] - r[1]) * k1)); t.closePath(); t.fill(); if (d) { t.lineWidth = d; t.stroke(); } } t.globalAlpha = 1;
  }
  g.save(); g.globalAlpha = a; if (flip) { g.translate(512, 0); g.scale(-1, 1); } g.drawImage(tmp, r[0], r[1] + r[3] * (1 - ky) / 2, r[2], r[3] * ky); g.restore();
}

/** 표시의 세기: 나이 값이 고르는 것은 나이만큼, 나머지는 그대로 */
const markAlpha = (m, pick) => (m === 'wrinkle' ? Math.min(0.8, (pick.age - 0.5) * 1.8) : m === 'eyebag' ? 0.55 : m === 'blemish' ? 0.5 : m === 'freckles' ? 0.75 : 0.9);
const BLEACH = [232, 180, 128];
/** 밝은 올이 바탕에서 이만큼 밝아 보이려면 밑의 올이 얼마나 비쳐야 하는가 */
const seen = (lite, base) => Math.max(0.04, Math.min(0.34, 0.6 * (lum(lite) - lum(base)) / 141));

/** c = { skin, hair, own, tint } : 살빛 · 머리색(염색했으면 그 색) · 본디 머리색 (#rrggbb) · 염색했는가. g 는 512×512 의 눈금 */
export function paintMan(g, pick, c, sheet) {
  const f = F(pick.face), h = H(pick.hair), m = bin.faces[pick.face], skin = rgb(c.skin), own = rgb(c.own), bleached = pick.hair === 21, top = rgb(c.hair), hair = c.tint ? top : bleached ? mixc(BLEACH, own, lum(own) > 120 ? 0.3 : 0.08) : lum(top) > 150 && top[0] - top[2] > 60 ? mixc(top, BLEACH, 0.75) : top, lit = Math.min(1, lum(hair) / 110), silver = lum(hair) > 95 && Math.max(...hair) - Math.min(...hair) < 34, root = mixc(mixc(hair.map((v, i) => v * (silver ? 0.68 : 0.54 - 0.07 * Math.max(0, Math.min(1, (lum(hair) - 55) / 70))) + [24, 19, 15][i] * (1 - Math.min(1, lum(hair) / 90))), bleached ? own.map((v) => v * Math.min(1, 34 / lum(own))) : own, bleached ? 0.92 : c.tint || c.own !== c.hair ? (silver ? 0.12 : lum(hair) > 150 && !c.tint ? 0.24 : 0.35) : 0), skin, 0.03 + 0.05 * lit), [hx, hy, hs] = sheet.head, l = lum(own);
  g.save(); g.beginPath(); g.rect(hx, hy, hs, hs); g.clip(); g.translate(hx, hy); g.scale(hs / 512, hs / 512);
  const pale = Math.max(0, Math.min(1, (skin[2] - 130) / 50)); g.fillStyle = css(skin.map((v, i) => v * GAIN * (1 - pale * [0.02, 0.15, 0.225][i]))); g.fillRect(0, 0, 512, 512);      // 옅은 살은 밝은 해 아래서 잿빛으로 날린다
  const im = got('skin_' + f + cut(sheet)); if (im) { g.globalCompositeOperation = 'multiply'; g.drawImage(im, 0, 0, 512, 512); }
  g.globalCompositeOperation = 'source-over';
  if (m.tone >= 4 && lum(skin) > 125 && m.lip) lips(g, m.lip);
  for (const k of pick.marks) { const r = bin.marks[k]; if (r) stamp(g, 'mark_' + k, css(skin.map((v, i) => v * r.mul[i])), markAlpha(k, pick)); }
  // 두피는 머리카락 그림의 평균보다 조금 짙게(그늘), 물들인 머리는 본디 색을 섞어: 이마 선에 색 판이 서지 않는다. 빡빡 깎은 머리는 두 번 얹어 빽빽하게
  const wool = !bin.hair[pick.hair].tris, back = mixc(hair, own, bleached ? 0.8 : 0), dim = 1 - Math.min(1, lum(back) / 90), tuft = back.map((v, i) => v * 0.96 + [46, 38, 32][i] * dim);      // 두피에서도 보이는 머리카락 한 올의 색
  for (let i = !wool || pick.hair === 25 ? 1 : 0; i < 2; i++) stamp(g, 'scalp_' + h, wool ? css(root) : root, 0.97, pick.flip, null, 1, wool ? 0 : seen(tuft, root));
  // 수염과 눈썹은 염색하지 않는다. 밝은 머리도 한 단 짙고 덜 노랗게, 흰머리는 잿빛으로
  const grey = l > 130 && own[0] - own[2] < 24, dark = grey ? [76, 61, 50] : [104, 60, 38], fuzz = l > 60 ? mixc(own, dark, l > 120 ? 0.68 : 0.4) : l > 40 ? mixc(own, [107, 61, 34], 0.3) : mixc(own, [30, 19, 17], 0.35);
  if (pick.shade) stamp(g, 'beard_b03', css(mixc(fuzz, skin, 0.25)), pick.shade * 0.45, 0, m.lip);
  if (pick.beard) {                                   // 수염도 한 빛깔 판이 아니다: 밝고 어두운 올이 섞이고 살이 조금 비친다
    const lift = 1 - Math.min(1, lum(fuzz) / 70), lite = fuzz.map((v, i) => v * 1.35 + [40, 30, 24][i] * lift), body = mixc(fuzz, skin, 0.10);
    stamp(g, 'beard_' + B(pick.beard), body, 0.9, 0, m.lip, 1, seen(lite, body));
  }
  stamp(g, 'brow_' + f, css(l > 60 ? mixc(own, dark, 0.68) : mixc([18, 10, 8], own, 0.5)), pick.brow === 2 ? 0.85 : 0.96, 0, null, [1, 1.32, 0.66][pick.brow]);
  const e = got('eye_' + f); if (e) g.drawImage(e, ...bin.eyeAt);
  g.restore();
  const hp = got('hair_' + h + cut(sheet)), [rx, ry, rw, rh] = sheet.hair;
  if (hp) {                                           // 머리카락 그림: 0.5 = 머리색 그대로. 까만 머리에도 윤이 보이게 조금 들어 올린다
    // 그림을 두 번 곱하면 결이 세진다: 어두운 머리일수록 그만큼 (한 번만 곱하면 까만 머리가 한 덩이로 뭉친다)
    const up = Math.min(1.45, 252 / Math.max(...hair)), deep = 1 - Math.min(1, lum(hair) / 90), twice = 0.9 * deep;   // 밝은 머리는 색이 넘치지 않는 만큼만: 넘치면 노란 연두가 된다
    // 회색 · 흰 머리(silver)는 그늘진 올까지 까매지면 검은 머리에 새치가 난 것으로 읽힌다: 그림을 옅게 곱한다. 금발도 조금 (짙은 올이 많으면 갈색 머리로 읽힌다)
    g.save(); g.fillStyle = css(hair.map((v, i) => (v * up + [64, 53, 45][i] * deep) / (1 - twice / 2))); g.fillRect(rx, ry, rw, rh); g.globalCompositeOperation = 'multiply'; g.globalAlpha = silver ? 0.62 : lum(hair) > 150 && !c.tint ? 0.76 : 1; g.drawImage(hp, rx, ry, rw, rh); if (twice > 0.05) { g.globalAlpha = twice; g.drawImage(hp, rx, ry, rw, rh); } g.restore();
  }
}
