// THE LIGHT OF BRAN'S OWN HANDS (PIECE 4 round 4, lane DAWN; docs/v2/FX.md 21.6): the wake of the ram, the crush at a wall, the shoulder on the shield and the throw, the parry that sends the steel up.
//   Bronze and stone, none of it larger than half of 「새벽 서약」 (rings to r 190 at most, lights to 340). It decides nothing: the rules' events (play/bran.js) and hero.act alone. ForgeFx owns it. Nothing is made per frame.
import { E } from '../fx/engine.js';
import { RG } from '../fx/worldrings.js';
import { SPR } from '../fx/sprites.js';

const BRONZE = [1, 0.66, 0.3], SPARK = [2.6, 1.7, 0.7, 1], OUT = [1.7, 0.6, 0.12, 0];
const EDGE = E({ sprite: SPR.STREAK, stretch: 5.5, n: 2, spread: 0.08, shape: 2, rad: 9, speed: [60, 240], drag: 1.8, life: [0.24, 0.42], size: [6, 10], grow: 0.4, c0: [2.4, 1.5, 0.6, 0.9], c1: [1.4, 0.5, 0.1, 0] });
const DUST = E({ sprite: SPR.DUST, add: 0.05, n: 1, spread: 0.6, speed: [30, 120], vy: [8, 44], drag: 2.8, life: [0.35, 0.65], size: [22, 42], grow: 2.0, c0: [0.58, 0.5, 0.41, 0.5], c1: [0.32, 0.29, 0.26, 0], fadeIn: 0.06, floor: 1 });
const CHIP = E({ sprite: SPR.SHARD, add: 0.1, n: 1, spread: 0.8, speed: [60, 190], vy: [70, 230], grav: 900, life: [0.3, 0.6], size: [2.5, 5.5], spin: [-12, 12], c0: [0.55, 0.5, 0.44, 1], c1: [0.3, 0.28, 0.25, 0], floor: 2 });
const GRIND = E({ sprite: SPR.STREAK, stretch: 2.6, n: 2, spread: 1.2, speed: [80, 260], grav: 520, drag: 2, life: [0.12, 0.3], size: [3.4, 6.5], grow: 0.5, c0: SPARK, c1: OUT });
const FAN = E({ sprite: SPR.STREAK, stretch: 3.0, n: 16, spread: 0.55, speed: [260, 620], vy: [40, 260], grav: 560, drag: 2.6, life: [0.2, 0.46], size: [5, 9.5], grow: 0.5, c0: SPARK, c1: OUT, min: 6 });
const STONES = E({ sprite: SPR.SHARD, add: 0.1, n: 9, shape: 2, rad: 16, speed: [70, 260], vy: [120, 360], grav: 1100, drag: 0.4, life: [0.5, 0.9], size: [4, 9], spin: [-12, 12], c0: [0.56, 0.48, 0.4, 1], c1: [0.3, 0.26, 0.22, 0], floor: 2, min: 4 });
const PUFF = E({ sprite: SPR.SMOKE, add: 0.08, n: 7, shape: 2, rad: 16, speed: [70, 210], vy: [8, 44], drag: 3.2, life: [0.45, 0.85], size: [26, 50], grow: 1.8, spin: [-0.6, 0.6], c0: [0.55, 0.46, 0.36, 0.32], c1: [0.32, 0.28, 0.24, 0], fadeIn: 0.05, floor: 1, min: 3 });
/** the blow is sent up: a few long bright splinters that rise with the steel, turn over at the top and fall (the foe's own arm shows the weapon thrown up), small chips of it that spin and stay on the floor */
const STEEL = E({ sprite: SPR.STREAK, stretch: 3.6, n: 3, spread: 0.16, speed: [10, 60], vy: [400, 560], grav: 1250, drag: 0.1, life: [0.7, 0.86], size: [7, 10], c0: [2.6, 2.2, 1.6, 1], c1: [1.8, 1.0, 0.4, 0.2], floor: 2, min: 2 });
const BITS = E({ sprite: SPR.SHARD, add: 0.4, n: 6, spread: 0.6, speed: [40, 190], vy: [160, 400], grav: 1150, life: [0.5, 0.85], size: [4, 7], spin: [-16, 16], c0: [1.3, 1.2, 1.0, 1], c1: [0.6, 0.5, 0.4, 0], floor: 2, min: 3 });
const WAY = E({ sprite: SPR.STREAK, stretch: 4.2, n: 5, spread: 0.12, speed: [320, 640], grav: 700, drag: 1.4, life: [0.2, 0.4], size: [4, 7], grow: 0.4, c0: [2.4, 1.8, 1.0, 0.9], c1: [1.5, 0.7, 0.2, 0], min: 2 });
const R_CRUSH = RG({ r0: 24, r1: 150, dur: 0.2, hold: 0.04, fade: 0.24, col: [1.2, 0.76, 0.32], str: 0.8, width: 2.8, ky: 0.42, gap: 20, gapStr: 0.3, ease: 1, spare: 0.8, base: 20 });
const R_THROW = RG({ r0: 30, r1: 190, dur: 0.24, hold: 0.05, fade: 0.28, col: [1.25, 0.8, 0.34], str: 0.95, width: 3.2, ky: 0.42, gap: 24, gapStr: 0.35, ease: 1, spare: 0.8, base: 22 });

export class BranFx {
  constructor(sc) { this.sc = sc; this.t = 0.001; this.l = 0.001; this.k = 0; }
  event(name, a, b, e) {
    const sc = this.sc, S = sc.sim, fx = sc.fx; if (!fx || !S || S.kit?.id !== 'bran') return; const h = S.hero, P = fx.particles, dx = h.dirX, dz = h.dirZ, y = h.y, px = h.x + dx * 38, pz = h.z + dz * 38;
    if (name === 'parry') { P.emit(STEEL, px + dx * 14, y + 96, pz + dz * 14, dx, 0, dz, 1, y); P.emit(BITS, px, y + 88, pz, dx * 0.4, 1, dz * 0.4, 1, y); P.emit(WAY, px, y + 84, pz, dx * 0.16, 1, dz * 0.16, 1, y); fx.light(px, y + 90, pz, 240, BRONZE, 0.9, 0.22, 0, 0); return; }
    if (a !== h) return;
    if (name === 'ram') {
      if (b === 'start') { this.t = this.l = 0; P.emit(PUFF, h.x - dx * 14, y + 6, h.z - dz * 14, 0, 1, 0, 0.7, y); }
      else if (b === 'catch') { P.emit(GRIND, px, y + 62, pz, 0, 1, 0, 2, y); fx.light(px, y + 60, pz, 170, BRONZE, 0.8, 0.16, 0, 0); }
      else if (b === 'crush') { P.emit(FAN, px, y + 60, pz, -dx * 0.5, 0.7, -dz * 0.5, 0.8, y); P.emit(STONES, px, y + 30, pz, 0, 1, 0, 1, y); P.emit(PUFF, px, y + 10, pz, 0, 1, 0, 1.2, y); fx.groundY = y; fx.rings.play(R_CRUSH, px, y + 20, pz, 1, 1); fx.groundY = 0; fx.light(px, y + 60, pz, 300, BRONZE, 1.2, 0.3, 0, 0); }
      else if (b === 'bump') { P.emit(FAN, px + dx * 8, y + 104, pz + dz * 8, -dx * 0.4, 0.8, -dz * 0.4, 0.4, y); fx.light(px, y + 20, pz, 150, BRONZE, 0.6, 0.2, 0, 0); }   // (HAND: over the rim of the shield, the light low: with the blow's own flash at one place it was a white ball that hid them both)
    } else if (name === 'shove') {
      if (b === 'meet') { this.t = this.l = 0; P.emit(FAN, px, y + 78, pz, -dz * 0.2, 0.9, dx * 0.2, 1, y); P.emit(PUFF, h.x - dx * 26, y + 5, h.z - dz * 26, 0, 1, 0, 1.2, y); fx.light(px, y + 70, pz, 300, BRONZE, 1.2, 0.26, 0, 0); }
      else if (b === 'thrown') { P.emit(FAN, px, y + 66, pz, dx, 0.35, dz, 1.4, y); P.emit(STONES, px, y + 6, pz, 0, 1, 0, 1.1, y); P.emit(PUFF, px, y + 8, pz, 0, 1, 0, 1.3, y); fx.groundY = y; fx.rings.play(R_THROW, px, y + 22, pz, 1, 1); fx.groundY = 0; fx.light(px, y + 70, pz, 340, BRONZE, 1.3, 0.34, 0, 0); }
    }
  }
  /** what lasts: the wake while he rams, the grinding while they stand against each other */
  tick(dt, S, fx) {
    const h = S.hero, a = h.act; if (S.kit === undefined || S.kit.id !== 'bran' || (a !== 'ram' && a !== 'shove')) return; const v2 = h.vx * h.vx + h.vz * h.vz, low = fx.tier === 'low'; this.t += dt; this.l += dt; const P = fx.particles, dx = h.dirX, dz = h.dirZ, y = h.y;
    if (a === 'ram') {
      const step = low ? 0.034 : 0.016; if (v2 < 90000 || this.t < step) return; let n = Math.min(5, Math.floor(this.t / step)); this.t = 0;   // (as many as the time asks for, laid out along his way: a slow picture has the same wake)
      for (; n > 0; n--) {
        const s = (this.k++ & 1) === 0 ? 1 : -1, b = 26 - n * 11, ex = h.x + dx * b - dz * 25 * s, ez = h.z + dz * b + dx * 25 * s, hh = 16 + ((this.k * 37) % 84);
        P.emit(EDGE, ex, y + hh, ez, -dx - dz * 0.24 * s, 0.02, -dz + dx * 0.24 * s, 1, y); P.emit(DUST, ex, y + 5, ez, -dx * 0.5 - dz * 0.8 * s, 0.3, -dz * 0.5 + dx * 0.8 * s, 1, y); if (this.k % 3 === 0) P.emit(CHIP, ex, y + 5, ez, -dx * 0.3 - dz * s, 0.6, -dz * 0.3 + dx * s, 1, y);
      }
      if (this.l > 0.1) { this.l = 0; fx.light(h.x + dx * 40, y + 34, h.z + dz * 40, 150, BRONZE, 0.55, 0.14, 0, 0); }
    } else {
      if (this.t < 0.05 || (v2 < 900 && this.t < 0.16)) return; this.t = 0; P.emit(GRIND, h.x + dx * 36, y + 64 + ((this.k++ * 23) % 34), h.z + dz * 36, -dx * 0.2, 0.8, -dz * 0.2, 0.7, y); if (v2 > 900) { P.emit(DUST, h.x - dx * 24, y + 4, h.z - dz * 24, -dx, 0.4, -dz, 1, y); P.emit(CHIP, h.x - dx * 24, y + 4, h.z - dz * 24, -dx, 0.6, -dz, 1, y); }
    }
  }
}
