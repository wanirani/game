// v2 play - BLACK AND GLOWING IRON (PIECE 4; docs/v2/PLAY_API.md 21, sheet docs/v2/PIECE4.md 2.2, 5.3). Rules only: one number a foe (e.glow 0..1), nothing is made per tick.
//   black iron (glow 0) takes 0.4 of a blow, glowing iron (1) 1.3 of it, between them the straight line. It glows
//     · by itself: the seam runs red IRON.seam s before his strike, he glows through the strike and through the pause after it
//     · IRON.hold s after: a parry · a ring of the bell · Bran's landing or his answer to a great blow · a run into a wall (heatUp)
//   and it fades in IRON.fade s. EVERY blow is answered by an event of its own, beside the common `hit`: glowHit { id, glow } bright, ironHit { id, glow, low } dull (low: he kneels or is being relieved, nothing was taken)
// The hooks of a kind's row are general (a captain may use them with numbers of his own): armor: ironArmor · tick(sim, e, dt) calls tickIron. e.heat is another thing: it counts blows in a row (Sim._hitEnemy).
export const IRON = Object.freeze({ black: 0.35, hot: 1.3, seam: 0.6, hold: 1.7, fade: 0.6, bright: 0.5 });

/** he glows at once, for so long */
export function heatUp(S, e, secs = IRON.hold) { e.glow = 1; if (e.glowT < secs) e.glowT = secs; }
/** once a tick, whatever he does */
export function tickIron(S, e, dt) {
  const a = e.state === 'attack' ? e.atk : null; let to = 0;
  if (a !== null) { const left = a.windup - e.stateT; to = left <= 0 ? 1 : left < IRON.seam ? 1 - left / IRON.seam : 0; }
  if (e.glowT > 0) { e.glowT -= dt; if (e.glowT < 0) e.glowT = 0; to = 1; }
  if (e.glow < to) e.glow = to; else if (e.glow > to) { const g = e.glow - dt / IRON.fade; e.glow = g < to ? to : g; }
}
/** what this blow is worth on him now (black .. hot) */
export const ironK = (e) => IRON.black + (IRON.hot - IRON.black) * e.glow;
/** a kind row's `armor` hook: which share of the blow he takes. factor = what the common rules would have said (a shield before him, his back, a stagger): a shield counts, the back of a suit of iron is as hard as its breast. It answers the blow too */
export function ironArmor(S, e, mv, factor) {
  if (mv.id === 'bran_land' || mv.id === 'bran_wave') heatUp(S, e);
  const low = e.low, k = ironK(e) * (factor < 1 ? factor : 1); S.emit(e.glow >= IRON.bright && !low ? 'glowHit' : 'ironHit', { id: e.id, glow: e.glow, low }); return k;
}
