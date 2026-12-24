// v2 play - WHAT TWO BOSSES SHARE (PIECE 2, BRIDE; docs/v2/PLAY_API.md 17): the maker of an attack row · the kneel and the rise (the knell itself is Sim.knell) · marks that lie on the floor away from the one who
// put them there. Rules only. Nothing in here knows who the boss is.

/** one row of an attack table (what every field means: the head of enemies.js) */
export const attackRow = (o) => Object.freeze({ guard: 'block', parry: true, staggerT: 1.25, track: 6, cd: [0.8, 1.4], weapon: 'sword', str: 'M', knock: 240, ...o });

/**
 * THE KNEEL (GDD 7: only the long ring sends her). Called first by a boss's behaviour every tick. Under D.kneelAt of her health she kneels (event kneel 'down') and waits for the knell; left alone for
 * D.kneelWait seconds she rises with D.kneelHeal of it (event kneel 'rise'; D.rises false, the captain of PIECE 4: never - the picture bows his head deeper then). -> true = she kneels, there is nothing else to do this tick
 */
export function kneels(sim, e, dt, D) {
  if (e.kneel > 0) {   // 무릎 꿇고 조종을 기다린다. 오래 두면 조금 회복해 다시 일어난다 (막히지 않게)
    e.kneelT += dt; e.hover = Math.max(4, e.hover - 60 * dt); sim.setAnim(e, 'kneel', dt);
    if (D.rises !== false && e.kneelT > D.kneelWait) { e.kneel = 0; e.hp = Math.round(D.hp * D.kneelHeal); e.cd = 1; e.state = 'chase'; sim.emit('kneel', e, 'rise'); }
    return true;
  }
  e.hover += (D.hover - e.hover) * Math.min(1, 4 * dt);
  if (e.hp <= D.kneelAt * D.hp + 0.5) { if (e.state === 'attack') sim._cancelAttack(e, 1); e.kneel = 1; e.kneelT = 0; e.poiseHp = 0; e.staggerK = 0; e.solid = true; e.state = 'kneel'; sim.emit('kneel', e, 'down'); sim.setAnim(e, 'kneel', dt); return true; }
  return false;
}

/** she took D.slip of damage in a row (e.heat, cooling D.cool a second): she tears herself loose for D.slipT s - out of reach, and answers from there. -> true = that is this tick */
export function slips(sim, e, dt, D) {
  if (e.gritT > 0) { sim.steerHero(e, -0.86, 0.5 * e.side, D.slipV, dt, true); sim.setAnim(e, 'walk', dt); return true; }
  if (D.slip > 0 && e.heat > D.slip) { e.heat = 0; e.gritT = D.slipT; e.side = -e.side; e.cd = Math.max(e.cd, D.slipT + 0.1); return true; }
  return false;
}

// ───────── MARKS ON THE FLOOR ─────────
//   sim.marks[]  records that are used again and again (only those with .on count; the scene reads them, never writes):
//     { on, by (id of the enemy), x, y, z, r, n (0, 1, 2 .. in its row; -1 = a ring that only tells and strikes nobody: the pull of the drain, the thorns of the bind), seq (a new number for every mark laid), phase 0 only a footprint · 1 the circle fills · 2 it bursts · 3 it fades,
//       wait (s until the circle begins), tell (s the circle takes to fill), t (s since it was laid), k (0..1 the circle's filling), age (s in this phase) }
//   Events, for picture and sound, with the record itself: mark (m, 'print' | 'on' | 'burst' | 'off'). off = it withered: the one who laid it was stopped before it burst
//   A mark strikes once, at its burst (MARK_LIVE s), with the row that laid it. It lives only as long as that attack does.
export const MARK_FLOOR = 0.45;   // s: no circle of hers fills faster than this, in any difficulty (sheet 6)
const MARK_LIVE = 0.07, MARK_FADE = 0.35, MARKS = 16;
const blank = () => ({ on: false, by: -1, seq: 0, atk: null, x: 0.5, y: 0.5, z: 0.5, r: 0.5, n: 0, phase: 0, wait: 0.5, tell: 0.5, t: 0.5, k: 0.5, age: 0.5, hit: false });
export function initMarks(S) { S.marks = []; for (let i = 0; i < MARKS; i++) S.marks.push(blank()); S.markN = 0; S.markSeq = 0; S._mw = 0.5; S._mt = 0.5; S._gn = 0; }
export function clearMarks(S) { for (let i = 0; i < S.marks.length; i++) { S.marks[i].on = false; S.marks[i].atk = null; } S.markN = 0; }
/** lay one down at (S.qx, S.qz): r px, its circle begins after S._mw s and fills in S._mt s. -> the record */
export function layMark(S, e, r, n) {
  const M = S.marks; let m = null; for (let i = 0; i < M.length; i++) if (!M[i].on) { m = M[i]; break; } if (m === null) { m = blank(); M.push(m); }
  const x = S.qx, z = S.qz; S.qy = e.gy + 40; S._gq(); m.on = true; m.seq = ++S.markSeq; m.by = e.id; m.atk = e.atk; m.x = x; m.z = z; m.y = S.g > -1e9 ? S.g : e.gy; m.r = r; m.n = n; m.wait = S._mw; m.tell = S._mt; m.t = 0; m.k = 0; m.age = 0; m.hit = false; S.markN++;
  if (m.wait > 0) { m.phase = 0; S.emit('mark', m, 'print'); } else { m.phase = 1; S.emit('mark', m, 'on'); }
  return m;
}
/** a tick of all of them (Sim.update, only while there is one) */
export function tickMarks(S, dt) {
  const M = S.marks, h = S.hero;
  for (let i = 0; i < M.length; i++) {
    const m = M[i]; if (!m.on) continue; m.t += dt; m.age += dt;
    if (m.phase === 3) { if (m.age >= MARK_FADE) { m.on = false; m.atk = null; S.markN--; } continue; }
    const e = S.byId(m.by); if (e === null || e.atk !== m.atk || e.state !== 'attack') { const was = m.phase; m.phase = 3; m.age = 0; if (was < 2) S.emit('mark', m, 'off'); continue; }
    if (m.phase === 0 && m.t >= m.wait) { m.phase = 1; m.age = m.t - m.wait; S.emit('mark', m, 'on'); }
    if (m.phase === 1) { m.k = m.age < m.tell ? m.age / m.tell : 1; if (m.age >= m.tell) { m.phase = 2; m.age = 0; S.emit('mark', m, 'burst'); } }
    if (m.phase === 2) {
      if (m.n >= 0 && !m.hit && !h.dead) {
        const dx = h.x - m.x, dz = h.z - m.z, d = Math.sqrt(dx * dx + dz * dz);
        if (d <= m.r + h.r && h.y <= m.y + 90 && h.y + h.h >= m.y - 10) { const q = S._src; q.e = e; q.atk = m.atk; q.shot = null; S._hx = d > 1 ? dx / d : e.dirX; S._hz = d > 1 ? dz / d : e.dirZ; if (S._hurt(m.atk.dmg, q)) m.hit = true; }
      }
      if (m.age >= MARK_LIVE) { m.phase = 3; m.age = 0; }
    }
  }
}
