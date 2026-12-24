// 환경 키트 — 구운 소품 (docs/v2/ENV_KIT.md §11). tools/v2/world_props_bake.mjs 가 만든 묶음(assets/v2/props/props.bin)과 아틀라스 한 장을 읽어
// 소품을 **덩어리 메시 안에** 써 넣는다 → 소품 하나는 그리기 호출이 아니라 삼각형 값만 든다 (같은 덩어리의 구운 소품은 모두 그리기 1회).
//   await ensureProps(url)          브라우저: 묶음을 한 번 받는다 (compileEnv 전에)      setPropPack(arrayBuffer)   node 도구: 읽은 파일을 넣는다
//   bakedDef(name)                  { h, foot:[rx,rz], footH, light, tris } | null        bakedProp(G, name, x, y, z, o)   o = { h, flip, rot, tint, k, lit, c, flicker, tip, tipX, sink }
// 묶음이 없으면(받기 전·실패) bakedDef 가 null 이라 build.js 가 손으로 짠 저폴리 소품으로 대신한다.
let PACK = null, LOADING = null, PACK2 = null, LOADING2 = null, PACK4 = null, LOADING4 = null;
/** 아틀라스의 텍스처 이름. 키트 텍스처는 assets/v2/env/<이름>.webp 로 받으므로 이 이름은 assets/v2/props/props_atlas.webp 를 가리킨다 */
export const PROP_ATLAS = '../props/props_atlas';
/** PIECE 2 (DRESS): the second pack, assets/v2/props2/ (the convent's furniture, names r_*, material `props2`). Its geometry comes with the first pack, its picture only with an area that uses one of its things */
export const PROP_ATLAS2 = '../props2/props_atlas';
/** PIECE 4: the third pack, assets/v2/props4/ (the fort and its forge: furnace, great anvil, bell, keep, hay wagon; names f_*, material `props4`). Only the areas of chapter 5 ask for it (world/index.js: make(f, true)) */
export const PROP_ATLAS4 = '../props4/props_atlas';
const packOf = (name) => (PACK?.head.props[name] ? PACK : PACK2?.head.props[name] ? PACK2 : PACK4?.head.props[name] ? PACK4 : null);

export function setPropPack(buf) { return (PACK = read(buf, 'props')); }
export function setPropPack2(buf) { return (PACK2 = read(buf, 'props2')); }
export function setPropPack4(buf) { return (PACK4 = read(buf, 'props4')); }
function read(buf, mat) {
  const ab = buf instanceof ArrayBuffer ? buf : buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), dv = new DataView(ab);
  if (dv.getUint32(0, true) !== 0x31504e42) throw new Error('props.bin: bad magic');
  const jl = dv.getUint32(4, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(ab, 8, jl))), base = 8 + jl;
  return { head, ab, base, mat, cache: new Map() };
}
export function ensureProps(url) {
  if (PACK) return Promise.resolve(PACK);
  if (!LOADING) LOADING = fetch(url).then((r) => { if (!r.ok) throw new Error('props.bin ' + r.status); return r.arrayBuffer(); }).then(setPropPack).catch((e) => { LOADING = null; throw e; });
  return LOADING;
}
/** the second pack: a missing file is no fault (every r_* thing has its hand-built shape) */
export function ensureProps2(url) {
  if (PACK2) return Promise.resolve(PACK2);
  if (!LOADING2) LOADING2 = fetch(url).then((r) => { if (!r.ok) throw new Error('props2 ' + r.status); return r.arrayBuffer(); }).then(setPropPack2).catch((e) => { LOADING2 = null; throw e; });
  return LOADING2;
}
/** the third pack: a missing file is no fault either (every f_* thing has its hand-built shape) */
export function ensureProps4(url) {
  if (PACK4) return Promise.resolve(PACK4);
  if (!LOADING4) LOADING4 = fetch(url).then((r) => { if (!r.ok) throw new Error('props4 ' + r.status); return r.arrayBuffer(); }).then(setPropPack4).catch((e) => { LOADING4 = null; throw e; });
  return LOADING4;
}
export const propPack = () => PACK;
export const propPack2 = () => PACK2;
export const propPack4 = () => PACK4;
export const bakedDef = (name) => packOf(name)?.head.props[name] ?? null;
export const bakedNames = () => (PACK ? Object.keys(PACK.head.props) : []);

function decode(name) {
  const PACK = packOf(name); let m = PACK.cache.get(name); if (m) return m;
  const d = PACK.head.props[name], nv = d.nv, b = PACK.base;
  const qp = new Int16Array(PACK.ab, b + d.pos, nv * 3), qn = new Int8Array(PACK.ab, b + d.nrm, nv * 4), qu = new Uint16Array(PACK.ab, b + d.uv, nv * 2), I = new Uint16Array(PACK.ab, b + d.idx, d.ni);
  const V = new Float32Array(nv * 8), E = d.emis ? new Uint8Array(nv) : null;
  for (let i = 0; i < nv; i++) {
    for (let k = 0; k < 3; k++) { V[i * 8 + k] = d.lo[k] + ((qp[i * 3 + k] + 32768) / 65535) * (d.hi[k] - d.lo[k]); V[i * 8 + 3 + k] = qn[i * 4 + k] / 127; }
    V[i * 8 + 6] = qu[i * 2] / 65535; V[i * 8 + 7] = qu[i * 2 + 1] / 65535;
    if (E && qn[i * 4 + 3] > 0) E[i] = 1;   // glow flag (lantern glass, coals, flames): this vertex is not darkened by the baked light
  }
  m = { d, V, I, E }; PACK.cache.set(name, m); return m;
}
/** DETAIL: the glow-flagged vertices of a prop in the model's own units -> [[x, y, z], ...] (where its candles burn: props2.js candleSpots clusters them into wicks) */
export function bakedFlagged(name) {
  if (!packOf(name)) return [];
  const { V, E } = decode(name), out = []; if (!E) return out;
  for (let i = 0; i < E.length; i++) if (E[i]) out.push([V[i * 8], V[i * 8 + 1], V[i * 8 + 2]]);
  return out;
}
/** candle stands: in the game a living flame burns on every wick (game/anchors.js), so the modelled candle tops glow at half strength - the flame is the light */
const CANDLE_PROPS = new Set(['candelabrum', 'chandelier']);
/** 소품 하나를 (x, y, z) 발밑에 세운다. o.h = 세계 높이, o.flip = 좌우 뒤집기, o.rot = y 축 회전(라디안), o.tint, o.k */
export function bakedProp(G, name, x, y, z, o = {}) {
  const pk = packOf(name); if (!pk) return false;
  const { d, V, I, E } = decode(name), s = (o.h ?? d.h) / d.h, fl = o.flip ? -1 : 1, c = Math.cos(o.rot ?? 0), sn = Math.sin(o.rot ?? 0), n = V.length / 8, W = new Float32Array(V.length);
  // THINGS (11-29, ENV_KIT 25.3): o.tip = the thing leans or lies - radians about its own depth axis (it falls to its side; with o.rot any way), o.tipX = about its
  // width axis (it falls on its back / face); it is then set down again on its lowest point. o.sink = how far it stands in the ground (px).
  const tz = o.tip ?? 0, tx = o.tipX ?? 0, tipped = tz !== 0 || tx !== 0, cz = Math.cos(tz), sz = Math.sin(tz), cx = Math.cos(tx), sx = Math.sin(tx); let low = 0;
  if (tipped) { low = 1e9; for (let i = 0; i < n; i++) { const q = i * 8, ax = V[q] * fl * s, ay = V[q + 1] * s, az = V[q + 2] * s, y1 = ax * sz + ay * cz, y2 = y1 * cx - az * sx; if (y2 < low) low = y2; } }
  const y0 = y - low - (o.sink ?? 0), kx = o.sx ?? 1, kz = o.sz ?? 1;   // sx, sz (DRESS): stretched along its own width / depth
  for (let i = 0; i < n; i++) {
    const q = i * 8; let px = V[q] * fl * s * kx, py = V[q + 1] * s, pz = V[q + 2] * s * kz, nx = V[q + 3] * fl, ny = V[q + 4], nz = V[q + 5];
    if (tipped) { let t = px * cz - py * sz; py = px * sz + py * cz; px = t; t = py * cx - pz * sx; pz = py * sx + pz * cx; py = t; t = nx * cz - ny * sz; ny = nx * sz + ny * cz; nx = t; t = ny * cx - nz * sx; nz = ny * sx + nz * cx; ny = t; }
    W[q] = x + c * px + sn * pz; W[q + 1] = y0 + py; W[q + 2] = z - sn * px + c * pz;
    W[q + 3] = c * nx + sn * nz; W[q + 4] = ny; W[q + 5] = -sn * nx + c * nz; W[q + 6] = V[q + 6]; W[q + 7] = V[q + 7];
  }
  if (o.whole && name === 'bell') {   // the great bell before it cracked: the crack is painted on the left half of its front, so that half wears the mirrored right one
    const u0 = (d.cell[0] + 60) / 2048, uc = (d.cell[0] + 133) / 2048, v0 = (d.cell[1] + 57) / 2048, v1 = (d.cell[1] + 215) / 2048;
    for (let i = 0; i < n; i++) { const q = i * 8; if (V[q + 1] > 78 && V[q + 1] < 144 && Math.abs(V[q]) < 23 + (150 - V[q + 1]) * 0.25 && V[q + 6] > u0 && V[q + 6] < uc && V[q + 7] > v0 && V[q + 7] < v1) W[q + 6] = 2 * uc - V[q + 6]; }   // (its body only: not the crown, the clapper, the posts of the frame)
  }
  let J = I;
  if (o.drop) {   // o.drop(x, y, z) in the model's own units: triangles whose middle it accepts are left out (the cart's melted shafts - props3.js builds real ones)
    const K = []; for (let t = 0; t < I.length; t += 3) { const p = I[t] * 8, q = I[t + 1] * 8, r = I[t + 2] * 8; if (!o.drop((V[p] + V[q] + V[r]) / 3, (V[p + 1] + V[q + 1] + V[r + 1]) / 3, (V[p + 2] + V[q + 2] + V[r + 2]) / 3)) K.push(I[t], I[t + 1], I[t + 2]); }
    J = new Uint16Array(K);
  }
  if (fl < 0) { const S = J; J = new Uint16Array(S.length); for (let t = 0; t < S.length; t += 3) { J[t] = S[t]; J[t + 1] = S[t + 2]; J[t + 2] = S[t + 1]; } }
  const lit = o.lit !== false, gc = o.c ?? d.glow?.c ?? [1, 0.72, 0.36];
  G.mesh(pk.mat, W, J, { tint: o.tint, k: o.k ?? 1, E, emisK: lit ? (CANDLE_PROPS.has(name) && !G.flames ? 0.72 : 1.45) : 0.22, emisTint: lit && o.c ? [0.55 + 0.45 * o.c[0], 0.55 + 0.45 * o.c[1], 0.55 + 0.45 * o.c[2]] : null });
  if (lit && d.glow && d.glowAt) {   // glow sprite and light pool at the glowing part (the light itself is the part's `light`)
    const gx = d.glowAt[0] * fl * s, gz = d.glowAt[2] * s, F = G.fx ?? (G.fx = { glows: [], pools: [], shadows: [] });
    F.glows.push({ x: x + c * gx + sn * gz, y: y + d.glowAt[1] * s, z: z - sn * gx + c * gz - 6 * s, r: d.glow.r * s, c: gc, flicker: o.flicker ?? !!d.glow.flicker });
    F.pools.push({ x: x + c * gx + sn * gz, y, z, r: d.glow.pool ?? 190, c: gc, a: 0.3, flicker: o.flicker ?? !!d.glow.flicker });
  }
  if (o.shadow === false) return true;
  const rx = (d.foot?.[0] || (d.hi[0] - d.lo[0]) * 0.35) * s, rz = (d.foot?.[1] || (d.hi[2] - d.lo[2]) * 0.35) * s;
  (G.fx ?? (G.fx = { glows: [], pools: [], shadows: [] })).shadows.push({ x, y, z, rx: rx * 1.25, rz: rz * 0.9, a: 0.5 });
  return true;
}
