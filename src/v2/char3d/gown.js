// v2 char3d — a habit to the ankle (PIECE 2, CAST): a robe that hangs from the waist in two halves, one before and one behind, each in two lengths (waist to knee, knee to hem).
// The leg in front pushes the front half out, the leg behind takes the back half with it, a lifted heel lifts the hem: the robe opens before and behind like a bell and never splits or winds round a leg.
// Made by tools/v2/cast2_habit.py (which point hangs on which half) and cast2_build.mjs (four joints gownF1 F2 B1 B2 without a parent, the shape at rest in `extras`). Runs inside Rig.poseJ(), so every way
// of posing a body has it: people, the stopped, films, the tools. Bodies without these joints (all of chapter 1): gownOf gives null, nothing changes. Nothing is allocated after the first call.
const sin = Math.sin, cos = Math.cos, atan2 = Math.atan2;
/** the robe of a rig or null */
export function gownOf(rig) {
  const N = rig.model.nodes, at = (n) => N.findIndex((q) => q.name === n), f1 = at('gownF1'); if (f1 < 0) return null;
  const X = N[f1].extras.gown, k = (n) => (rig.key.get(n) ?? 0) * 16, h = rig.key.get('hips') * 16;
  return { f1: f1 * 16, f2: at('gownF2') * 16, b1: at('gownB1') * 16, b2: at('gownB2') * 16, h, hy: rig.world[h + 13], hz: rig.world[h + 14], kn: [k('legL'), k('legR')], an: [k('footL'), k('footR')],
    y1: X.y1, zf: X.zf, zb: X.zb, yk: X.yk, zfk: X.zfk, zbk: X.zbk, yh: X.yh, zfh: X.zfh, zbh: X.zbh };
}
/** a joint of the robe: turned by t about her side axis, standing at (x, y, z) */
function put(W, o, t, x, y, z, wide) { const c = cos(t), s = sin(t); W[o] = wide; W[o + 1] = 0; W[o + 2] = 0; W[o + 3] = 0; W[o + 4] = 0; W[o + 5] = c; W[o + 6] = s; W[o + 7] = 0; W[o + 8] = 0; W[o + 9] = -s; W[o + 10] = c; W[o + 11] = 0; W[o + 12] = x; W[o + 13] = y; W[o + 14] = z; W[o + 15] = 1; }
const KNEE = 0.085, HEEL = 0.135, SHIN = 0.075;   // cloth and leg between the bone and the outside of the robe (m)
/** rig.world holds the finished pose: the four joints of the robe are written into it */
export function gownPose(rig, g) {
  const W = rig.world, h = g.h, dx = W[h + 12], dy = W[h + 13] - g.hy, dz = W[h + 14] - g.hz;
  const bz = W[h + 14] - 0.06, sits = W[g.an[0] + 14] > bz && W[g.an[1] + 14] > bz && W[g.kn[0] + 14] > bz + 0.25 && W[g.kn[1] + 14] > bz + 0.25;   // on a seat: both knees and both feet before her - the back half hangs down behind the seat and its end folds under, it does not trail
  let wx = 0; for (let i = 0; i < 2; i++) { const f = i === 0 ? g.an[0] : g.an[1], k = i === 0 ? g.kn[0] : g.kn[1], u = Math.abs(W[f + 12] - dx) + 0.105, v = Math.abs(W[k + 12] - dx) + 0.075; if (u > wx) wx = u; if (v > wx) wx = v; }
  wx = wx > 0.27 ? wx / 0.27 : 1;   // a foot or a knee set far to the side (kneeling): the robe is as wide as that
  for (let s = 0; s < 2; s++) {   // 0 = the front half, 1 = the back half. All angles: 0 = straight down, + = forward
    const m = s === 0 ? 1 : -1, z1 = s === 0 ? g.zf : g.zb, zk = s === 0 ? g.zfk : g.zbk, zh = s === 0 ? g.zfh : g.zbh, py = g.y1 + dy, pz = z1 + dz, l1 = g.y1 - g.yk, rz = zk - z1, r1 = atan2(rz, l1), r2 = atan2(zh - zk, g.yk - g.yh);
    let a = r1, b = r2;
    for (let i = 0; i < 2; i++) { const k = i === 0 ? g.kn[0] : g.kn[1], d = py - W[k + 13], q = atan2(W[k + 14] + m * KNEE - pz, d > 0.03 ? d : 0.03); if ((q - a) * m > 0) a = q; }
    { const L = Math.sqrt(l1 * l1 + rz * rz), q = (py - (s === 1 && sits ? 0.03 : 0.09)) / L; if (q < 1) { const u = Math.acos(q < 0.05 ? 0.05 : q); if ((s === 0 ? a : -a) < u) a = m * u; } }   // sitting, kneeling: the cloth lies down on the floor, it does not go through it
    if (s === 1 && !sits) { const ky = py - l1 * cos(a - r1) + rz * sin(a - r1); for (let i = 0; i < 2; i++) { const f = i === 0 ? g.an[0] : g.an[1]; if (W[f + 13] + 0.07 > ky) { const d = py - W[f + 13] - 0.1, q = atan2(W[f + 14] - 0.05 - pz, d > 0.05 ? d : 0.05); if (q < a) a = q; } } }   // kneeling: the shoe behind her lies under the cloth
    a = a > 1.45 ? 1.45 : a < -1.2 ? -1.2 : a;
    const c = cos(a - r1), n = sin(a - r1), ky = py - l1 * c + rz * n, kz = pz + l1 * n + rz * c;   // where the knee's ring is now
    for (let i = 0; i < 2; i++) { const f = i === 0 ? g.an[0] : g.an[1], d = ky - W[f + 13], q = atan2(W[f + 14] + m * (s === 0 ? SHIN : HEEL) - kz, d > 0.08 ? d : 0.08); if ((q - b) * m > 0) b = q; }
    { const v = zh - zk, w = g.yk - g.yh, q = (ky - 0.022) / Math.sqrt(v * v + w * w); if (q < 1) { const u = Math.acos(q < 0.05 ? 0.05 : q); if (s === 1 && sits) b = u; else if ((s === 0 ? b : -b) < u) b = m * u; } }
    b = b > 1.52 ? 1.52 : b < -1.52 ? -1.52 : b;
    put(W, s === 0 ? g.f1 : g.b1, r1 - a, dx, py, pz, 1 + (wx - 1) * 0.5); put(W, s === 0 ? g.f2 : g.b2, r2 - b, dx, ky, kz, wx);
  }
}
