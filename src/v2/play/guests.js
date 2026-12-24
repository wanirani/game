// v2 play - GUESTS (PIECE 4; docs/v2/PLAY_API.md 21, sheet docs/v2/PIECE4.md 10.3): foes who go for somebody else. Rules only, nothing is made per tick.
//   sim.guests = [{ id, x, z, r?, on? }]   filled by the scene from the people of the area (Bran under the gate 'bran', the smith at the chain 'smith', Osvin at the rope 'osvin'). Empty = nothing happens
//   a spawn row with `goes: '<id>'` walks to that guest and strikes at him: no damage, no fall, only the event guest { id } (he flinches; the smith's hammer waits). At most GUEST.most at once; the others, and everybody when the guest is
//   not there, go for the hunter. e.visit = he is at it now. Struck by the hunter, or after three blows at the guest, he turns to the hunter for good. After a fall he goes again. His own blow never carries him into the guest
//   Every blow at a guest is heard and seen (MEND, 24 Dec: it was silent, a dead man waved at Bran and nothing answered): sound bran.block, spark 'ward' where the guest wards it off
export const GUEST = Object.freeze({ most: 2, gap: 24, slow: 14, r: 18, pause: 1.1 });

/** after a fall: what the row said stands again */
export function goesHome(e) { e.goes = e.sp.goes; e.visit = false; e.visitT = 0; e.visitN = 0; }
const quit = (S, e) => { e.visit = false; return false; };
/** in the place of his own mind, once a tick -> true = that was it */
export function goesTick(S, e, dt, D) {
  const L = S.guests; if (L.length === 0) return quit(S, e); let g = null; for (let i = 0; i < L.length; i++) if (L[i].id === e.goes && L[i].on !== false) g = L[i]; if (g === null || D.attacks[0] === undefined || D.attacks[0].shot || D.attacks[0].summon) return quit(S, e);   // (who strikes from afar keeps to the hunter)
  if (!e.visit) { if (e.state === 'attack') return false; let n = 0; const E = S.enemies; for (let i = 0; i < E.length; i++) if (E[i].visit && !E[i].dead && E[i].state !== 'dead') n++; if (n >= GUEST.most) return false; e.visit = true; e.visitT = 0; e.visitN = 0; }
  const dx = g.x - e.x, dz = g.z - e.z, d = Math.sqrt(dx * dx + dz * dz) || 1, a = D.attacks[0];
  if (e.state === 'attack') {   // the common blow, with nobody in it: it is meant for the guest and hurts no one else
    const w = e.phase, ox = e.x, oz = e.z; e.hitDone = true; S.runAttack(e, dt); if (d < e.r + (g.r ?? GUEST.r) + GUEST.gap) { e.x = ox; e.z = oz; } e.dirX = dx / d; e.dirZ = dz / d; if (e.state === 'attack') { if (w === 'windup' && e.phase === 'strike') { S.emit('guest', { id: g.id }); S.hooks.sound?.('bran.block', e); S.hooks.spark?.(g.x - (dx / d) * 22, e.y + 62, g.z - (dz / d) * 22, 'ward'); e.visitN = (e.visitN ?? 0) + 1; } } else { e.cd = Math.max(e.cd, GUEST.pause); if (e.visitN >= 3) { e.goes = undefined; e.visit = false; } } return true;   // (he is let go when the third blow is over: let go in the middle of it, the rest of his step went into the guest)
  }
  const at = e.r + (g.r ?? GUEST.r) + GUEST.gap;
  if (d > at) { S.turnTo(e, dx, dz, D.turn, dt); S.steer(e, dx / d, dz / d, D.speed, dt); S.setAnim(e, 'walk', dt); e.visitT = e.moved < 12 ? e.visitT + dt : 0; if (e.visitT > 3) { e.goes = undefined; e.visit = false; } return true; }   // (3 s against something: he gives it up and takes the hunter)
  S.turnTo(e, dx, dz, D.turn, dt); e.visitT = 0;
  if (e.cd <= 0 && a !== undefined && (dx * e.dirX + dz * e.dirZ) / d > 0.8) { S.startAttack(e, a); return true; }
  S.setAnim(e, 'idle', dt); return true;
}
