// v2 game - the circles a boss lays on the floor away from her body (sim.marks, docs/v2/PLAY_API.md 17), as ground marks of the effects engine (PIECE 2, BRIDE; MAGIC dresses them in round 3).
//   print  the whole dance at once: a thin ring and a pale footprint disc    on  the circle fills in its colour until it bursts    burst  a flash of the disc and a crack    off  taken away
//   red = can be guarded · violet = cannot (the same two colours as index.js _warn). A mark with n -1 only tells (the pull of the drain, the thorns of the bind): its ring closes, nothing bursts.
// chapter.js calls tick() every tick. No object is made while a fight runs.
import { Q } from '../fx/engine.js';
import { DECAL } from '../fx/sprites.js';

// MAGIC: every circle has a dark ground and a bright rim, so that it reads in the amber light of four mirrors (the violet washed to pink there), on the chequered floor and without colour
const RED = [1.5, 0.22, 0.1, 0.5], VIOLET = [0.62, 0.1, 1.7, 0.62], RIM_R = [2.0, 0.55, 0.36, 0.95], RIM_V = [1.15, 0.5, 2.3, 1], DARK_R = [0.05, 0.006, 0.01, 0.62], DARK_V = [0.02, 0.004, 0.07, 0.72], PALE = [0.5, 0.2, 0.22, 0.32], FLASH = [2.2, 0.9, 0.7, 0.9], CRACK = [1.6, 0.4, 0.3, 0.8];
const N = 24, H = 4;
export class BossMarks {
  constructor(sc) { this.sc = sc; this.seq = new Int32Array(N); this.ph = new Int8Array(N).fill(-1); this.h = new Int32Array(N * H).fill(-1); }
  _kill(i, a = 0) { const q = this.sc.fx?.quads; for (let k = a; k < H; k++) { if (this.h[i * H + k] >= 0 && q) q.kill(this.h[i * H + k]); this.h[i * H + k] = -1; } }
  clear() { for (let i = 0; i < N; i++) { this._kill(i); this.ph[i] = -1; this.seq[i] = 0; } }
  tick() {
    const sim = this.sc.sim, fx = this.sc.fx, M = sim && sim.marks; if (!M || !fx || !fx.quads) return; const q = fx.quads, h = this.h;
    for (let i = 0; i < M.length && i < N; i++) {
      const m = M[i], o = i * H;
      if (!m.on) { if (this.ph[i] >= 0) { this._kill(i); this.ph[i] = -1; } continue; }
      if (this.seq[i] !== m.seq) { this._kill(i); this.seq[i] = m.seq; this.ph[i] = -1; }
      if (this.ph[i] === m.phase) continue;
      const was = this.ph[i], brk = !!m.atk && m.atk.guard === 'break', y = m.y + 1, all = Math.max(0, m.wait - m.t) + m.tell + 0.12; this.ph[i] = m.phase;
      if (m.phase <= 1 && was < 0) {   // laid: the ring stands from the first moment to the burst
        h[o + 3] = q.ground(Q.GLOW, m.x, y - 0.4, m.z, m.r * 1.25, m.r * 1.25, 0, all, brk ? DARK_V : DARK_R, 1, m.n < 0 ? 0.6 : 1, 0, 0, 0, 0, 0, 0.08);
        h[o] = q.ground(Q.RING, m.x, y, m.z, m.r, m.r, 0, all, brk ? RIM_V : RIM_R, 1, m.n < 0 ? 0.35 : 1, 0, 0, 1, 0, 0, 0.08);
        if (m.phase === 0) h[o + 1] = q.ground(Q.CIRCLE, m.x, y, m.z, m.r * 0.94, m.r * 0.94, 0, m.wait - m.t + 0.06, PALE, 1, 1, 0, 0, 1, 0, 0, 0.12);
      }
      if (m.phase === 1 && m.n >= 0) h[o + 2] = q.ground(Q.CIRCLE, m.x, y + 0.4, m.z, m.r, m.r, 0, m.tell + 0.1, brk ? VIOLET : RED, 1, 1, m.tell, 0, 1, 0, 0, 0.05);
      if (m.phase === 2) { this._kill(i); if (m.n >= 0) { q.ground(Q.GLOW, m.x, y + 0.6, m.z, m.r * 1.1, m.r * 1.1, 0, 0.28, FLASH, 0.7, 1.12, 0, 0, 1, 0, 0, 0.01); q.ground(Q.CRACK, m.x, y, m.z, m.r * 0.9, m.r * 0.9, m.n * 1.3, 0.8, CRACK, 0.7, 1, 0, DECAL.CRACK, 1, 0, 0, 0.02); } }
      if (m.phase === 3) this._kill(i);
    }
  }
}
