// v2g - THE STOPPED FIGURES (PIECE 2; docs/v2/PIECE2.md 5.6, docs/v2/ENGINE_API.md 15): that night's hour itself, standing in the room. Not the dead, not souls: the picture of a supper, red and still.
// The rules (play/lightables.js) own where they stand, what they stop and when the ring frees them (sim.still); here is only what is seen.
//   held    one body per row of area.stilled, in ONE pose of the shared clips, skinned once when the area is built and never again; no shadow, no turning of the head, no light of the room on it:
//           a standing red from the edges, the face dark
//   freed   (event play.stilled) the red drains into the candle colour of 1697, the gesture ends, two or three steps toward the far door ON THE FLOOR, thinned out on the way. Never upward, no ring, no knell
//   a row   { id, x, z, face, pose, group, freed } of the world, and what it may add for the picture: model ('nun' | 'nun_young'), y (a seat's height is in the clip already), to: [x, z] = where the far door is
//           (without it: the way he looks, turned away from the hunter)
// Nothing is allocated per tick or frame.
import { modelOf } from '../char3d/standins.js';
import { CPose } from '../char3d/skel.js';
import { seatOf } from '../char3d/seats.js';
import { sampleClip } from './anim.js';
import { groundAt } from '../b/world.js';
import { train } from '../char3d/held.js';

/** pose of a row -> which clip at which second (held there); seat: the seat of char3d/seats.js, fwd = px from the row's place towards the table to where the hips are; arm: the right arm out of another clip */
export const STILL_POSE = {
  sit: { seat: 'bowl', t: 1.2, fwd: 16 }, cup: { seat: 'cup', t: 0.4, fwd: 16 }, bundle: { clip: 'pickup', t: 1.2 }, turn: { clip: 'look_around', t: 2.1 }, stand: { clip: 'idle', t: 0.6 },
};
export const STILL_LOOK = {
  // MAGIC: they are stopped, they do not burn: their own cloth and skin, drained and pale as if a hundred years of dust lay on them, and a thin dull red at the edge that comes and goes as slowly as a held breath
  red: [0.46, 0.4, 0.4], dust: 0.32, rimRed: [0.95, 0.13, 0.12, 0.3], breath: 0.14, beat: 0.9, warm: [1.16, 0.9, 0.64], rimWarm: [1.0, 0.7, 0.4, 0.3],
  drain: 0.7, rise: 0.55, walk: 64, steps: 1.75, fade: 1.2,                                  // seconds: the red drains · the gesture ends · px a second · seconds of steps · the last of them thinning out
};
const ARM = new Set(['shoulderR', 'armR', 'forearmR', 'handR']);
const modelFor = (r) => modelOf(r.model ?? 'nun');

export class Stilled {
  constructor(sc) { this.sc = sc; this.list = []; this.live = 0; this.stat = { n: 0, held: 0, leaving: 0, drawn: 0 }; }
  /** the models the stopped figures of an area need */
  static models(area) { const out = []; for (const r of area.W?.stilled ?? []) if (!r.freed) { const m = modelFor(r); if (!out.includes(m)) out.push(m); } return out; }
  build() {
    this.release(); const sc = this.sc, S = sc.sim?.still ?? [], W = sc.W;
    for (let i = 0; i < S.length; i++) {
      const q = S[i], r = (W.stilled ?? []).find((o) => o.id === q.id) ?? {}; if (q.freed) continue;
      const m = modelFor(r), a3 = sc.cast.actor(m, null, {}); if (!a3) { console.warn('[v2g] stopped figure: no model', m); continue; }
      const f = Array.isArray(q.face) ? q.face : [0, -1], l = Math.sqrt(f[0] * f[0] + f[1] * f[1]) || 1; a3.dx = f[0] / l; a3.dz = f[1] / l;
      const P = STILL_POSE[q.pose] ?? STILL_POSE.stand; this._hold(a3, P); const near = P.seat && a3.dz > 0.5;   // (on the bench towards the camera: her skirt falls over its hind edge, held.js train)
      a3.opt.lamp.fill(0); a3.opt.rim = [...STILL_LOOK.rimRed]; a3.opt.seed = i;
      const o = { id: q.id, q, a3, x: 0.5, y: 0.5, z: 0.5, tx: 0.5, tz: 0.5, t: 0.5, k: 0.5, al: 0.5, on: true, far: Array.isArray(r.to) ? r.to : null, walks: false, up: q.pose === 'sit' || q.pose === 'cup', train: near && sc.cr ? train(sc.cr, a3, seatOf(a3, P.seat), -9 / a3.scale, 29 / a3.scale) : null }; if (near) this._hold(a3, P);
      o.x = q.x + a3.dx * (P.fwd ?? 0); o.y = q.y; o.z = q.z + a3.dz * (P.fwd ?? 0); o.tx = 0; o.tz = 0; o.t = -1; o.k = 0; o.al = 1; this.list.push(o);
    }
    this.stat.n = this.list.length;
  }
  /** one pose, one skinning */
  _hold(a3, P) {
    const C = a3.asset.clips, n = P.seat ? seatOf(a3, P.seat) : P.clip; let c = C[n] ?? C.idle ?? Object.values(C)[0], t = P.t;
    if (P.arm && C[P.arm[0]] && c.tracks) {   // the right arm of another clip, frozen, laid over this one
      const A = new CPose(); sampleClip(C[P.arm[0]], P.arm[1], A); const tr = []; for (const k of ARM) { const q = A.rot.get(k); if (q && q.set) tr.push({ key: k, times: new Float32Array([0]), rot: new Float32Array([q[0], q[1], q[2], q[3]]), step: true }); }
      c = { ...c, name: 'still', tracks: [...c.tracks.filter((q) => !ARM.has(q.key)), ...tr] }; a3.asset.clips.still_arm = c; a3.anim.play('still_arm', { fade: 0, restart: true });
    } else a3.anim.play(c.name && C[c.name] ? c.name : n, { fade: 0, restart: true });
    a3.anim.t = 0; a3.anim.update(t); a3.rig.cut?.();
  }
  release() { const sc = this.sc; for (const o of this.list) if (o.on) { o.a3.opt.solid = 0; sc._poolOf(o.a3.asset.id).push(o.a3); } this.list.length = 0; const s = this.stat; s.n = s.held = s.leaving = s.drawn = 0; }
  /** the ring has reached this one */
  free(id) {
    const h = this.sc.sim.hero; for (const o of this.list) {
      if (o.id !== id || o.t >= 0) continue; o.t = 0;
      let dx = o.far ? o.far[0] - o.x : o.a3.dx, dz = o.far ? o.far[1] - o.z : o.a3.dz; if (!o.far && dx * (h.x - o.x) + dz * (h.z - o.z) > 0) { dx = -dx; dz = -dz; }
      const l = Math.sqrt(dx * dx + dz * dz) || 1; o.tx = dx / l; o.tz = dz / l; const C = o.a3.asset.clips; if (C.idle) o.a3.anim.play('idle', { fade: STILL_LOOK.rise });
    }
  }
  tick(dt) {
    const L = this.list, s = this.stat, K = STILL_LOOK; s.held = 0; s.leaving = 0; if (L.length === 0) return;
    for (let i = 0; i < L.length; i++) {
      const o = L[i]; if (!o.on) continue; if (o.t < 0) { s.held++; continue; }
      s.leaving++; o.t += dt; o.k = Math.min(1, o.t / K.drain); const a3 = o.a3;
      if (o.t > K.rise) {
        if (!o.walks) { o.walks = true; if (a3.asset.clips.walk) a3.anim.play('walk', { fade: 0.35 }); }
        const u = Math.min(1, (o.t - K.rise) / 0.4), v = K.walk * u * dt; o.x += o.tx * v; o.z += o.tz * v;
        const cur = Math.atan2(a3.dz, a3.dx); let d = Math.atan2(o.tz, o.tx) - cur; if (d > Math.PI) d -= 2 * Math.PI; else if (d < -Math.PI) d += 2 * Math.PI; const g = cur + d * Math.min(1, dt * 7); a3.dx = Math.cos(g); a3.dz = Math.sin(g);
        const gy = groundAt(this.sc.W, o.x, o.z, o.y + 30); if (gy > -1e4) o.y += (gy - o.y) * Math.min(1, dt * 12);
      }
      const end = K.rise + K.steps; o.al = o.t < end - K.fade ? 1 : Math.max(0, (end - o.t) / K.fade); a3.anim.update(dt);
      if (o.t >= end) { o.on = false; a3.opt.solid = 0; this.sc._poolOf(a3.asset.id).push(a3); }
    }
  }
  draw(cr, m) {
    const L = this.list, sc = this.sc, K = STILL_LOOK; let n = 0;
    for (let i = 0; i < L.length; i++) {
      const o = L[i]; if (!o.on) continue; const a3 = o.a3; if (!sc._seen(m, o.x, o.y, o.z, a3.height)) continue;
      const p = a3.opt, k = o.k, T = p.tint, R = p.rim;
      if (k > 0) sc._bodyTint(o.x, o.y + 50, o.z, p); else { T[0] = K.red[0]; T[1] = K.red[1]; T[2] = K.red[2]; }
      if (k > 0) for (let c = 0; c < 3; c++) { T[c] = K.red[c] + (T[c] * K.warm[c] - K.red[c]) * k; p.lamp[4 + c] *= k; }
      for (let c = 0; c < 4; c++) R[c] = K.rimRed[c] + (K.rimWarm[c] - K.rimRed[c]) * k;
      if (k < 1) R[3] += (1 - k) * K.breath * Math.sin(sc.sim.time * K.beat + i * 1.3); p.solid = K.dust * (1 - k);
      p.flash = 0; p.dis = 0; p.alpha = o.al; a3.draw(cr, a3.place(o.x, o.y, o.z)); if (o.train !== null && o.t < K.rise * 0.6) { if (o.t > 0) p.alpha = o.al * (1 - o.t / (K.rise * 0.6)); cr.draw(o.train, null, a3.M, p); } n++;
    }
    this.stat.drawn = n;
  }
}
