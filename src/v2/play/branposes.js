// v2 play - POSES MADE FOR THE SHIELD (PIECE 4), as clips of the bodies that need them; made once a body, when it is first driven (play/motion.js). Seconds of a clip = seconds of its act (hero.actT, or the clock of the shove).
//   bran      brace (the charge is met: he is pressed down behind the shield, then he holds) · knell (the hammer's head on the shield's edge; it touches at 0.13 s)
//   whoever has a kind row with onGuard (the captain; any body)   shoulder (he sinks back and brings the left shoulder ahead, axe trailing) · press (his shoulder against the shield; the same clock as brace)
// Places in metres for a body of 1.88 m (Bran) and of 1.80 m (the other; fitted to the body it is made for).
import { CPose, applyPose } from '../char3d/skel.js';
import { pose2clip } from '../char3d/clips2.js';

const key = (base) => (t, o = {}, stop = false) => ({ ...base, ...o, t, stop });
const B = key({ root: [0, -0.2, -0.02], hips: [6, -10, 0], spine: [10, 4, 0], spine2: [10, 4, 0], neck: [-4, 2, 0], head: [-12, 2, 0], FL: [0.17, 0.157, 0.3], FR: [-0.2, 0.18, -0.52], toeL: 4, toeR: 34, kneeR: [-0.25, 0.7, 1], R: [-0.42, 1.05, 0.05] });
const OATH = { root: [0, -0.24, -0.06], hips: [6, 0, 0], spine: [12, 0, 0], spine2: [8, 0, 0], neck: [-6, 0, 0], head: [-16, 0, 0], FL: [0.22, 0.157, 0.14], FR: [-0.24, 0.17, -0.5], toeL: 6, R: [-0.42, 0.93, 0.02] }, UPP = [[0, 0.93, 0.36], [1, 0, 0]];
const WIND = [[-0.3, -0.6, 0.67], [0.77, 0.2, 0.525]];   // (fingers, palm; the shaft leaves the fist on the thumb's side: fingers x palm)
const FALL = { root: [0, -0.43, 0.08], hips: [26, 6, 0], spine: [20, 6, 0], spine2: [14, 4, 0], neck: [-10, 0, 0], head: [-24, 0, 0], FL: [0.2, 0.157, 0.44], FR: [-0.2, 0.2, -0.56], toeL: 0, toeR: 44, L: [0.52, 0.95, -0.02], R: [-0.1, 0.46, 0.7], aimR: [[0, -0.9, -0.44], [1, 0, 0]], poleR: [-1, 0, -0.4] };
const BRAN = {
  brace: { dur: 1.7, keys: [B(0, { root: [0, -0.12, 0.02] }), B(0.09, { root: [0, -0.31, -0.07], spine: [4, 4, 0], spine2: [2, 4, 0], neck: [6, 2, 0], head: [4, 2, 0] }), B(0.3, { root: [0, -0.3, -0.05], spine: [10, 4, 0] }), B(0.62, { root: [0, -0.27, 0], hips: [10, -10, 0], spine: [14, 4, 0], spine2: [12, 4, 0], head: [-18, 2, 0] }), B(1.7, { root: [0, -0.255, 0.02], hips: [12, -10, 0], spine: [15, 4, 0], spine2: [12, 4, 0], head: [-20, 2, 0] }, true)] },
  heave: { dur: 0.6, keys: [
    B(0, { root: [0, -0.255, 0.02], hips: [12, -10, 0], spine: [15, 4, 0], spine2: [12, 4, 0], head: [-20, 2, 0] }), B(0.07, { root: [0, -0.34, 0], hips: [16, -10, 0], spine: [16, 4, 0], spine2: [12, 4, 0], head: [-14, 2, 0] }),
    B(0.14, { root: [0, -0.15, 0.12], hips: [10, -4, 0], spine: [8, 0, 0], spine2: [4, 0, 0], head: [-12, 0, 0] }), B(0.24, { root: [0, -0.1, 0.17], hips: [8, 6, 0], spine: [4, 4, 0], spine2: [2, 4, 0], head: [-8, -4, 0], toeR: 40 }), B(0.6, { root: [0, -0.14, 0.02], hips: [4, 0, 0], spine: [6, 0, 0], spine2: [6, 0, 0], head: [-6, 0, 0] })] },
  // 「새벽 서약」, on the rules' own clock (TUNE.bran.oath): he sets the shield down (0.24), the row fills, he leans into it (1.25), gathers himself (1.62), is in the air with the hammer behind his head (1.82), and brings it down before him (2.0)
  vow: { dur: 2.4, keys: [
    B(0, { root: [0, -0.08, 0] }), B(0.1, { root: [0, -0.03, 0.03], spine: [2, 0, 0], head: [-4, 0, 0] }), B(0.24, OATH, true), B(0.7, { ...OATH, root: [0, -0.22, -0.05] }), B(1.12, { ...OATH, head: [-20, 0, 0] }),
    B(1.3, { ...OATH, root: [0, -0.24, 0.03], hips: [16, 0, 0], spine: [16, 0, 0], head: [-26, 0, 0], R: [-0.46, 0.98, -0.1] }), B(1.64, { ...OATH, root: [0, -0.36, -0.02], hips: [16, 6, 0], spine: [18, 8, 0], head: [-26, 0, 0], R: [-0.5, 0.95, -0.3], aimR: [[0, -0.9, 0.3], [1, 0, 0]] }),
    B(1.8, { root: [0, 0.02, -0.02], hips: [-10, -8, 0], spine: [-10, -8, 0], spine2: [-8, -8, 0], neck: [4, 4, 0], head: [6, 6, 0], FL: [0.15, 0.42, 0.2], FR: [-0.16, 0.3, -0.42], toeL: 30, toeR: 60, L: [0.42, 1.35, 0.28], R: [-0.24, 1.98, -0.12], aimR: UPP, poleR: [-1, 0.3, 0.3] }),
    B(1.9, { root: [0, 0.0, 0], hips: [-4, -8, 0], spine: [-6, -8, 0], spine2: [-6, -6, 0], neck: [4, 4, 0], head: [8, 6, 0], FL: [0.16, 0.36, 0.3], FR: [-0.17, 0.24, -0.4], toeL: 10, toeR: 60, L: [0.46, 1.25, 0.2], R: [-0.22, 2.02, 0.02], aimR: UPP, poleR: [-1, 0.3, 0.3] }),
    B(2.0, FALL, true), B(2.12, { ...FALL, root: [0, -0.45, 0.1] }, true), B(2.4, { root: [0, -0.18, 0.02], spine: [12, 0, 0], head: [-10, 0, 0], R: [-0.36, 0.9, 0.3], aimR: [[0, -0.85, 0.5], [1, 0, 0]] })] },
  knell: { dur: 0.5, keys: [
    B(0, { root: [0, -0.08, 0], hips: [0, 0, 0], spine: [2, -10, 0], spine2: [2, -8, 0], head: [-2, 12, 0], FR: [-0.2, 0.157, -0.3], L: [0.12, 1.2, 0.4], R: [-0.52, 1.18, 0.1], aimR: WIND }),
    B(0.07, { root: [0, -0.06, 0], hips: [0, -8, 0], spine: [0, -14, 0], spine2: [0, -10, 0], head: [-2, 20, 0], FR: [-0.2, 0.157, -0.3], L: [0.12, 1.24, 0.42], R: [-0.62, 1.4, 0.12], aimR: WIND }),
    B(0.13, { root: [0, -0.11, 0.02], hips: [0, 6, 0], spine: [5, 8, 0], spine2: [4, 6, 0], head: [-2, -6, 0], FR: [-0.2, 0.157, -0.3], L: [0.1, 1.24, 0.42], R: [-0.2, 1.02, 0.36], aimR: [[-0.1, -0.65, 0.76], [0.775, -0.51, -0.335]] }, true),
    B(0.22, { root: [0, -0.1, 0.01], hips: [0, 2, 0], spine: [4, 2, 0], spine2: [3, 2, 0], head: [-6, 0, 0], FR: [-0.2, 0.157, -0.3], L: [0.12, 1.24, 0.4], R: [-0.42, 1.14, 0.34], aimR: [[-0.1, -0.6, 0.8], [1, -0.06, 0.08]] }),
    B(0.5, { root: [0, -0.06, 0], hips: [0, 0, 0], spine: [2, 0, 0], spine2: [3, 0, 0], head: [-4, 0, 0], FR: [-0.2, 0.157, -0.3], L: [0.12, 1.2, 0.36], R: [-0.44, 1.05, 0.12], aimR: [[-0.3, -0.5, 0.8], [0, 0.5, 0.85]] })] },
};
// the captain: the left shoulder ahead, the head behind it, the axe low behind him in his right hand
const AXE = { aimR: [[-0.1, -0.95, 0.15], [-0.3, 0.28, -0.9]], poleR: [-0.8, -0.3, -0.8] }, SH = { hips: [10, -34, 0], spine: [10, -14, 0], spine2: [10, -14, 0], neck: [-4, 24, 0], head: [-6, 34, 0], FL: [0.12, 0.154, 0.4], FR: [-0.12, 0.17, -0.56], toeL: 0, toeR: 44, kneeR: [-0.3, 0.6, 1], L: [0.05, 1.18, 0.42], poleL: [0.5, -0.5, 0.9], R: [-0.4, 0.86, -0.3], ...AXE };
const P = key({ ...SH, hips: [26, -34, 0], spine: [16, -12, 0], spine2: [14, -12, 0], neck: [-14, 22, 0], head: [-22, 30, 0], FL: [0.16, 0.154, 0.2], FR: [-0.14, 0.2, -0.78], L: [-0.02, 0.86, 0.415], poleL: [1, -0.4, -0.1], R: [-0.46, 0.66, -0.22] });
const C = key(SH), CAPTAIN = {
  shoulder: { dur: 1.2, keys: [C(0, { root: [0, -0.04, 0], hips: [0, -10, 0], spine: [3, 0, 0], spine2: [3, 0, 0], neck: [0, 5, 0], head: [0, 6, 0], FL: [0.13, 0.154, 0.16], FR: [-0.14, 0.154, -0.14], toeR: 20, L: [0.24, 1.02, 0.28], R: [-0.36, 0.9, 0.05] }), C(0.35, { root: [0, -0.2, -0.16] }), C(0.95, { root: [0, -0.25, -0.2], hips: [14, -40, 0] }), C(1.2, { root: [0, -0.18, 0.06], hips: [16, -34, 0] }, true)] },
  press: { dur: 1.7, keys: [P(0, { root: [0, -0.24, -0.1], L: [0.02, 0.96, 0.36] }), P(0.09, { root: [0, -0.36, 0.09] }), P(0.3, { root: [0, -0.35, 0.09] }), P(0.62, { root: [0, -0.33, 0.04] }), P(1.7, { root: [0, -0.33, 0.015] }, true)] },
};
const HANDED = ['L', 'R', 'FL', 'FR'], fit = (q, k) => { const w = { ...q, root: q.root.map((x) => x * k) }; for (const s of HANDED) if (w[s]) w[s] = w[s].map((x) => x * k); return w; };
/** made for this body and laid beside its clips. who = 'bran' | 'captain' */
export function layPoses(ch, who) {
  const T = who === 'bran' ? BRAN : CAPTAIN, rig = ch.rig, k = who === 'bran' ? 1 : (rig.maxY - rig.minY) / 1.8, was = rig.put?.(), H = rig.hold ?? null; if (H !== null) H.on = false;   // (the layer that carries the shield or the axe would move the arms while they are being solved)
  for (const n in T) { const c = pose2clip(rig, n, { ...T[n], keys: T[n].keys.map((q) => fit(q, k)) }); c.own = false; ch.asset.clips[n] = c; }
  const P = new CPose(); P.clear(); applyPose(rig, P); if (H !== null) H.on = true; if (was !== undefined) rig.back?.(was);
}
