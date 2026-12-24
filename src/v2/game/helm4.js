// v2g - THE CAPTAIN'S HELM OFF HIS HEAD (PIECE 4, STAGE; docs/v2/PIECE4.md 8.4 `bare_face`, `captain_rests`): in the hands of whoever lifts it off, then on the floor for as long as his body is there.
//   helmOf(e)            the one helm of this captain (made when first asked; null while its model is not loaded)
//   h.off(b3)            it leaves his head into the two fists of the actor b3
//   h.lay(x, y, z, rock) it lies on the floor there; rock = it rocks once more and comes to rest (h.tick(dt) from the film)
//   turned(a3, clip, at, up) his kneeling pose for this scene: `clip` (bare_face) at the second at() in place of `relieved`, his face up() (0..1) higher than the clip has it; null = his own again
// It is drawn with his body (inside the renderer's batch, the same light): nothing is allocated per frame.
import { sampleClip } from './anim.js';
import { qmul } from '../char3d/skel.js';

const C = [0.004, 1.952, -0.018], MID = [0.004, 2.277, -0.018], A = [0, 0, 0], B = [0, 0, 0];   // the foot and the middle of the model (metres, as it sits on his head)
const ALL = new WeakMap();

/** the light that falls on him falls on his things too */
const lit = (a3) => { const a = a3.opt, b = a3.wopt; b.tint[0] = a.tint[0]; b.tint[1] = a.tint[1]; b.tint[2] = a.tint[2]; b.lamp = a.lamp; b.flash = 0; b.alpha = a.alpha; b.dis = 0; b.seed = a.seed; b.heat = -1; return b; };
class Helm {
  constructor(a3, gpu) {
    this.a3 = a3; this.gpu = gpu; this.b3 = null; this.on = false; this.x = this.y = this.z = 0.5; this.t = 9.5; this.M = new Float32Array(16);
    const own = Object.getPrototypeOf(a3).draw; a3.draw = (cr, M) => { if (M === undefined) own.call(a3, cr); else own.call(a3, cr, M); if (this.on) this._draw(cr); };
  }
  off(b3) { this.a3.helm = false; this.b3 = b3; this.on = b3 !== null; }
  lay(x, y, z, rock = true) { this.a3.helm = false; this.b3 = null; this.on = true; this.x = x; this.y = y; this.z = z; this.t = rock ? 0 : 9; }
  tick(dt) { this.t += dt; }
  _draw(cr) {
    const G = this.a3.M, M = this.M; let r = 0, px = this.x, py = this.y, pz = this.z, c = C;
    if (this.b3 !== null) { this.b3.fistPoint('L', A); this.b3.fistPoint('R', B); px = (A[0] + B[0]) / 2; py = (A[1] + B[1]) / 2; pz = (A[2] + B[2]) / 2; c = MID; }
    else { r = 0.1 + 0.4 * Math.exp(-1.3 * this.t) * Math.cos(5.2 * this.t); }
    const cs = Math.cos(r), sn = Math.sin(r); for (let i = 0; i < 3; i++) { M[i] = G[i] * cs + G[4 + i] * sn; M[4 + i] = G[4 + i] * cs - G[i] * sn; M[8 + i] = G[8 + i]; }
    M[3] = M[7] = M[11] = 0; M[15] = 1; M[12] = px - (M[0] * c[0] + M[4] * c[1] + M[8] * c[2]); M[13] = py - (M[1] * c[0] + M[5] * c[1] + M[9] * c[2]); M[14] = pz - (M[2] * c[0] + M[6] * c[1] + M[10] * c[2]);
    const o = lit(this.a3); cr.draw(this.gpu, null, M, o);
  }
}
export function helmOf(sc, e) {
  const a3 = e?._a3; if (!a3) return null; let h = ALL.get(a3); if (h !== undefined) return h; const gpu = sc.cast.props.get('p_gareth_helm')?.gpu; if (!gpu) return null; h = new Helm(a3, gpu); ALL.set(a3, h); return h;
}
const Q0 = [0, 0, 0, 1], Q1 = [0, 0, 0, 1], lift = (P, b, deg) => { const q = P.q(b), h = deg * 0.00873; Q0[0] = q[0]; Q0[1] = q[1]; Q0[2] = q[2]; Q0[3] = q[3]; Q1[0] = Math.sin(h); Q1[3] = Math.cos(h); qmul(Q0, Q1, q); };
export function turned(a3, clip, at, up = null) {
  if (!a3) return; const C0 = a3.asset.clips; if (clip === null) { a3.anim.clips = C0; return; } const q = C0[clip]; if (!q || !C0.relieved) return;
  const c = { name: 'relieved', duration: 4, loop: true, tracks: [], events: [], own: true, sit: true, hands: q.hands, fn: (t, P) => { sampleClip(q, at(t), P); const k = up === null ? 0 : up() * (a3._pm?.bow ?? 0); if (k > 0) { lift(P, 'spine1', -9 * k); lift(P, 'spine2', -9 * k); lift(P, 'neck', -17 * k); lift(P, 'head', -17 * k); } } }; a3.anim.clips = { ...C0, relieved: c, relieve: c }; a3.anim.play('relieved', { fade: 0, restart: true });
}

/** things that lie or stand there as long as this body is drawn (the hammer and the open pot on the anvil): lay(a3, gpu, x, y, z, { s: px per unit, turn: about the upright axis, roll: 90 = it lies on its side }) · lay(a3, null) = all of them away */
const LAID = new WeakMap(), D2R = Math.PI / 180;
export function lay(a3, gpu, x = 0, y = 0, z = 0, o = {}) {
  if (!a3) return; let L = LAID.get(a3); if (gpu === null) { if (L) L.length = 0; return; } if (!gpu) return;
  if (!L) { LAID.set(a3, L = []); const was = a3.draw; a3.draw = (cr, M) => { if (M === undefined) was.call(a3, cr); else was.call(a3, cr, M); if (L.length === 0) return; const w = lit(a3); for (let i = 0; i < L.length; i++) cr.draw(L[i].gpu, null, L[i].M, w); }; }
  // (the world is left-handed: x east, y up, z north - the third axis is turned round, or the inside of the thing is seen)
  const s = o.s ?? 0.58, t = (o.turn ?? 0) * D2R, r = (o.roll ?? 0) * D2R, ct = Math.cos(t), st = Math.sin(t), cr = Math.cos(r), sr = Math.sin(r);
  L.push({ gpu, M: new Float32Array([ct * cr * s, sr * s, -st * cr * s, 0, -ct * sr * s, cr * s, st * sr * s, 0, -st * s, 0, -ct * s, 0, x, y, z, 1]) });
}
