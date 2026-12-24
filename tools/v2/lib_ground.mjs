// Does anybody sit on nothing? (the owner, 12-24: "why does he float there without a chair?")   docs/v2/ENGINE_API.md 8
// ground(page) puts window.__ground() into the page: for every body that is drawn (people, both hunters, the figures of a film) it is worked out from its own bones, its own skin and the
// world's own triangles what carries it:   seat = its behind lies on something · knees = it kneels · feet = it stands or squats over its own feet · none = it hangs in the air.
//          line = he leans back against a line he holds, his feet on the ground
//   low  = px between the lowest point of the body and what is under it (over 5: it floats, under -7: it stands in the ground)
export async function ground(page) {
  await page.evaluate(async () => {
    const { skinned } = await import('/src/v2/char3d/held.js');
    const HAULS = ['hauled_line'];   // who leans back against a taut line is carried by the line and by his feet (the smith's chain: Kael holds three men's pull; 2026-12-24)
    window.__ground = () => {
      const sc = window.__v2.scene, out = [], L = sc.glr?.meshList ?? [], TR = [];
      const near = (x, z, r) => { const T = []; for (const m of L) { if (!m.data || !m.count) continue; const d = m.data, f = new Float32Array(d.buffer ?? d, d.byteOffset ?? 0, m.count * 7), u = new Uint8Array(f.buffer, f.byteOffset, m.count * 28); for (let v = 0; v < m.count; v += 3) { const a = v * 7, b = a + 7, c = b + 7; if (Math.min(f[a], f[b], f[c]) > x + r || Math.max(f[a], f[b], f[c]) < x - r || Math.min(f[a + 2], f[b + 2], f[c + 2]) > z + r || Math.max(f[a + 2], f[b + 2], f[c + 2]) < z - r || u[a * 4 + 24] < 100) continue; T.push(f[a], f[a + 1], f[a + 2], f[b], f[b + 1], f[b + 2], f[c], f[c + 1], f[c + 2]); } } return T; };
      const under = (T, x, z, top) => { let y = -1e9; for (let i = 0; i < T.length; i += 9) { const ax = T[i], az = T[i + 2], bx = T[i + 3], bz = T[i + 5], cx = T[i + 6], cz = T[i + 8], d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(d) < 1e-6) continue; const p = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, q = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d; if (p < -0.001 || q < -0.001 || p + q > 1.001) continue; const h = p * T[i + 1] + q * T[i + 4] + (1 - p - q) * T[i + 7]; if (h <= top && h > y) y = h; } for (const b of sc.W.boxes) if (b.walk && x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 && b.y1 <= top && b.y1 > y) y = b.y1; return y; };
      const one = (id, a3, extra) => {
        if (!a3.rig) return;   // (a thing drawn with the bodies: the crow's feather, game/feather.js)
        const M = a3.M, s = Math.hypot(M[0], M[1], M[2]), P = []; for (const A of skinned(a3)) for (let i = 0; i < A.length; i += 3) P.push(M[0] * A[i] + M[4] * A[i + 1] + M[8] * A[i + 2] + M[12], M[1] * A[i] + M[5] * A[i + 1] + M[9] * A[i + 2] + M[13], M[2] * A[i] + M[6] * A[i + 1] + M[10] * A[i + 2] + M[14]);
        const J = (k) => { const b = a3.rig.boneWorld(k); return b ? [M[0] * b[12] + M[4] * b[13] + M[8] * b[14] + M[12], M[1] * b[12] + M[5] * b[13] + M[9] * b[14] + M[13], M[2] * b[12] + M[6] * b[13] + M[10] * b[14] + M[14]] : null; };
        const uL = J('uplegL'), uR = J('uplegR'), kL = J('legL'), kR = J('legR'), fL = J('footL'), fR = J('footR'); if (!uL || !uR || !fL || !fR) return;
        const hx = (uL[0] + uR[0]) / 2, hy = (uL[1] + uR[1]) / 2, hz = (uL[2] + uR[2]) / 2, T = near(hx, hz, 110);
        let lo = 1e9; for (let i = 1; i < P.length; i += 3) if (P[i] < lo) lo = P[i]; let lx = 0, lz = 0, n = 0; for (let i = 0; i < P.length; i += 3) if (P[i + 1] < lo + 2.5) { lx += P[i]; lz += P[i + 2]; n++; }
        // what is under each foot, under both knees, under the behind
        const g = Math.max(under(T, lx / n, lz / n, lo + 14), under(T, fL[0], fL[2], fL[1] + 6), under(T, fR[0], fR[2], fR[1] + 6)), low = lo - under(T, lx / n, lz / n, lo + 14);
        let seat = 1e9; for (const dx of [-7, 0, 7]) for (const dz of [-7, 0, 7]) { let y = 1e9; for (let i = 0; i < P.length; i += 3) if (Math.abs(P[i] - hx - dx) < 5 && Math.abs(P[i + 2] - hz - dz) < 5 && P[i + 1] < y) y = P[i + 1]; if (y > 1e8) continue; const q = y - under(T, hx + dx, hz + dz, y + 12); if (q < seat) seat = q; }
        const kneeLow = Math.min(kL[1] - g, kR[1] - g) / s, stand = (hy - g) / s / (a3.rig.restHipY || 0.9);
        // over its own feet? the middle of the hips and the breast against the stretch between the two feet
        const ch = J('spine2') ?? J('spine') ?? [hx, hy, hz], cx = hx * 0.55 + ch[0] * 0.45, cz = hz * 0.55 + ch[2] * 0.45, ex = fR[0] - fL[0], ez = fR[2] - fL[2], e2 = ex * ex + ez * ez || 1, t = Math.max(0, Math.min(1, ((cx - fL[0]) * ex + (cz - fL[2]) * ez) / e2)), off = Math.hypot(cx - fL[0] - ex * t, cz - fL[2] - ez * t) / s;
        const how = seat < 7 ? 'seat' : kneeLow < 0.2 ? 'knees' : off < 0.26 ? 'feet' : HAULS.includes(a3.anim?.cur?.name) && low < 5 ? 'line' : 'NONE';
        out.push({ id, clip: a3.anim?.cur?.name ?? '', how, low: +low.toFixed(1), seat: +seat.toFixed(1), knee: +kneeLow.toFixed(2), off: +off.toFixed(2), stand: +stand.toFixed(2), x: Math.round(hx), z: Math.round(hz), ...extra });
      };
      return { sc, one, out };
    };
  });
}
/** the rows that are wrong */
export const hangs = (r) => r.how === 'NONE' || r.low > 5 || r.low < -7;
