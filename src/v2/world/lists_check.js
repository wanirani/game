// PIECE 2 (AREA_FORMAT 17): the validator's rules for the six lists. validateArea (index.js) calls checkLists once the walk of the area is known.
import { LIGHT_KINDS, POSES, MOVES } from './live.js';

const num = Number.isFinite;
/** a = area · W = its compiled world · G = its reach grid (near, anyIn, reachable) · sec(x, z) = the section there · E / Wn = say an error / a warning */
export function checkLists(a, W, G, sec, E, Wn) {
  const seen = new Map(), uniq = (list, id) => { if (!id) E(`${list}: a row without id`); const k = list + ':' + id; if (seen.has(k)) E(`${list}: duplicate id ${id}`); seen.set(k, 1); };
  const okXZ = (list, r) => { if (num(r.x) && num(r.z)) return true; E(`${list} ${r.id}: x, z missing`); return false; };
  const box = (b) => b && num(b.x0) && b.x1 > b.x0 && num(b.z0) && b.z1 > b.z0;
  for (const L of a.lightables) {
    uniq('lightables', L.id); if (!okXZ('lightables', L)) continue;
    if (!LIGHT_KINDS.includes(L.kind)) E(`lightables ${L.id}: unknown kind ${L.kind}`);
    if (!(L.r > 0)) E(`lightables ${L.id}: r missing`); if (!L.group) E(`lightables ${L.id}: no group`);
    const shut = L.kind === 'thorn' || L.kind === 'fog';
    if (shut && !box(L.box)) E(`lightables ${L.id}: a ${L.kind} needs a box { x0, x1, z0, z1 }`);
    if (shut && box(L.box) ? !G.anyIn(L.box.x0 - 40, L.box.x1 + 40, L.box.z0 - 40, L.box.z1 + 40) : !G.near(L.x, L.z, L.kind === 'mirror' ? 110 : 60)) E(`lightables ${L.id} (${L.x},${L.z}): no reachable ground beside it`);
    if (L.kind === 'mirror' && !a.mirrors.some((m) => m.id === L.id)) E(`lightables ${L.id}: a mirror needs a row with the same id in mirrors`);
  }
  for (const s of a.stands) {
    uniq('stands', s.id); if (!okXZ('stands', s)) continue;
    if (!(s.r > 0)) E(`stands ${s.id}: r missing`); if (!G.near(s.x, s.z, 50)) E(`stands ${s.id} (${s.x},${s.z}): no reachable ground beside it`);
    if (!a.enemies.some((e) => Math.hypot(e.x - s.x, e.z - s.z) <= 420) && !a.lightables.some((L) => (L.box ? Math.hypot(Math.max(L.box.x0 - s.x, 0, s.x - L.box.x1), Math.max(L.box.z0 - s.z, 0, s.z - L.box.z1)) : Math.hypot(L.x - s.x, L.z - s.z)) <= 260)) E(`stands ${s.id}: nothing to light within 260 and no fight round it`);
  }
  for (const w of a.wind) {
    uniq('wind', w.id); if (!box(w)) { E(`wind ${w.id}: empty box`); continue; }
    if (!(w.period > 0) || !(w.gust > 0) || w.gust >= w.period) E(`wind ${w.id}: period and gust`);
    if (!a.stage.sections.some((s) => w.x0 >= s.x0 && w.x1 <= s.x1 && w.z0 >= s.z0 && w.z1 <= s.z1)) E(`wind ${w.id}: the box does not lie inside one section`);
  }
  for (const s of a.stilled) {
    uniq('stilled', s.id); if (!okXZ('stilled', s)) continue;
    if (!POSES.includes(s.pose)) E(`stilled ${s.id}: unknown pose ${s.pose}`); if (!s.group) E(`stilled ${s.id}: no group`);
    if (!(Array.isArray(s.face) && Math.abs(Math.hypot(s.face[0], s.face[1]) - 1) < 0.02)) E(`stilled ${s.id}: face must be a unit [dx, dz]`);
    if (!G.near(s.x, s.z, 60)) E(`stilled ${s.id} (${s.x},${s.z}): no reachable ground beside it`);
    if (s.box && !box(s.box)) E(`stilled ${s.id}: empty box`);
  }
  const twins = {};
  for (const m of a.mirrors) {
    uniq('mirrors', m.id); if (!okXZ('mirrors', m)) continue;
    if (m.shows !== 'twin' && m.shows !== 'face') E(`mirrors ${m.id}: shows must be twin | face`); if (m.shows === 'twin' && !a.twin) E(`mirrors ${m.id}: shows the twin, but the area has none`);
    if (!(m.w > 0 && m.h > 0)) { E(`mirrors ${m.id}: w, h missing`); continue; }
    const y = m.y ?? 0; if (!W.boxes.some((b) => b.solid && b.x0 <= m.x - m.w / 2 + 6 && b.x1 >= m.x + m.w / 2 - 6 && b.z0 >= m.z - 4 && b.z0 - m.z <= 24 && b.y0 <= y + 4 && b.y1 >= y + m.h * 0.6)) E(`mirrors ${m.id} (${m.x},${m.z}): no wall right behind it that faces the camera`);
    if (!G.near(m.x, m.z, 160)) E(`mirrors ${m.id}: no reachable ground before it`);
    if (m.shows === 'twin') { const s = sec(m.x, m.z)?.id ?? '?'; twins[s] = (twins[s] ?? 0) + 1; }
  }
  for (const [s, n] of Object.entries(twins)) if (n > 4) E(`section ${s}: ${n} mirrors show the other night (4 at most)`);
  for (const c of a.changing) {
    uniq('changing', c.id); if (!okXZ('changing', c)) continue;
    if (!c.mesh) E(`changing ${c.id}: no mesh`); if (!c.flag) E(`changing ${c.id}: no flag`); if (!MOVES.includes(c.move)) E(`changing ${c.id}: unknown move ${c.move}`);
    if (!(c.w > 0 && c.h > 0)) E(`changing ${c.id}: w, h missing`); if (c.move !== 'none' && !(c.secs > 0)) E(`changing ${c.id}: secs missing`);
    if (!c.solid || typeof c.solid !== 'object') E(`changing ${c.id}: solid { from, to } missing`); if (!c.from || !c.to) Wn(`changing ${c.id}: from, to missing`);
  }
}
