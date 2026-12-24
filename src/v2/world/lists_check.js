// PIECE 2 (AREA_FORMAT 17): the validator's rules for the six lists (AREA_FORMAT 17) and the six of the west and the forge (18). validateArea (index.js) calls checkLists once the walk of the area is known.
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
  // PIECE 4 (AREA_FORMAT 18): what lies in area.stage for the rules of the west and the forge
  const st = a.stage, LQ = (k) => Array.isArray(st[k]) ? st[k] : [], part = (list, id, p) => { if (p && !a.changing.some((c) => c.id === p) ) E(`${list} ${id}: no changing part ${p}`); };
  const spots = [...Object.entries(a.spawns).map(([n, s]) => ['spawn ' + n, s.x, s.z]), ...a.interact.map((it) => [`${it.kind} ${it.id}`, it.x, it.z]), ...a.actors.filter((p) => p.talk && !p.apart).map((p) => ['actor ' + p.id, p.x, p.z])];
  const inBox = (x, z, x0, x1, z0, z1, m) => x > x0 - m && x < x1 + m && z > z0 - m && z < z1 + m;
  for (const l of LQ('leans')) {
    uniq('leans', l.id); if (!okXZ('leans', l)) continue; part('leans', l.id, l.part);
    if (!(l.w > 0 && l.d > 0 && l.h > 0 && l.run > 0 && l.secs > 0) || !/^[xz][+-]$/.test(l.axis ?? '') || !l.flag) { E(`leans ${l.id}: w, d, h, run, secs, axis 'x+ x- z+ z-' and flag are needed`); continue; }
    const s = l.axis[1] === '+' ? 1 : -1, X = l.axis[0] === 'x', cx = X ? (s > 0 ? l.x - 20 : l.x + l.w + 20) : l.x + l.w / 2, cz = X ? l.z + l.d / 2 : (s > 0 ? l.z - 20 : l.z + l.d + 20);
    if (!G.near(cx, cz, 30)) E(`leans ${l.id}: nobody can stand behind it to push (${cx},${cz})`);
  }
  for (const s of LQ('suns')) { uniq('suns', s.id); if (!okXZ('suns', s)) continue; if (!(s.r > 0)) E(`suns ${s.id}: r missing`); if (!G.reachable(s.x, s.z)) E(`suns ${s.id} (${s.x},${s.z}): not on reached ground`); }
  for (const p of LQ('plates')) { uniq('plates', p.id); if (!(p.hold > 0) || !p.flag) E(`plates ${p.id}: hold and flag`); for (const q of p.pads ?? []) if (!G.reachable(q.x, q.z)) E(`plates ${p.id}: pad ${q.id} (${q.x},${q.z}) is not on reached ground`); for (const id of p.ids ?? []) if (![...LQ('suns'), ...(p.pads ?? [])].some((q) => q.id === id)) E(`plates ${p.id}: ${id} is neither a sun nor a pad`); }
  for (const g of LQ('grates')) {   // a grate is a rhythm, never a wall: beside it 80 px and more of the same ground stay free
    uniq('grates', g.id); if (!okXZ('grates', g)) continue; if (!G.reachable(g.x, g.z)) E(`grates ${g.id}: not over reached ground`);
    let run = 0, best = 0; for (let x = g.x - 700; x <= g.x + 700; x += 10) { if (G.reachable(x, g.z) && Math.abs(x - g.x) > g.w / 2) { run += 10; best = Math.max(best, run); } else run = 0; } if (best < 80) E(`grates ${g.id}: it falls over the only lane (${best} free beside it)`);
    for (const [n, x, z] of spots) if (inBox(x, z, g.x - g.w / 2, g.x + g.w / 2, g.z - 12, g.z + 12, 30)) E(`grates ${g.id}: ${n} stands under it`);
  }
  for (const f of LQ('flames')) {
    uniq('flames', f.id); if (!(f.x1 > f.x0 && f.d > 0 && f.on > 0 && f.off > 0 && f.warn >= 0.45)) { E(`flames ${f.id}: x0, x1, d, on, off, warn (0.45 at least)`); continue; }
    if (!G.anyIn(f.x0, f.x1, f.z - f.d / 2, f.z + f.d / 2)) E(`flames ${f.id}: not over reached ground`);
    for (const [n, x, z] of spots) if (inBox(x, z, f.x0, f.x1, f.z - f.d / 2, f.z + f.d / 2, 40)) E(`flames ${f.id}: ${n} stands in it or within 40`);
  }
  for (const f of LQ('stillFires')) { uniq('stillFires', f.id); if (!okXZ('stillFires', f)) continue; part('stillFires', f.id, f.part); if (!f.flag) E(`stillFires ${f.id}: no flag`); if (!G.anyIn(f.x - 40, f.x + f.w + 40, f.z - 40, f.z + f.d + 40)) E(`stillFires ${f.id}: no reached ground beside it`); for (const [n, x, z] of spots) if (inBox(x, z, f.x, f.x + f.w, f.z, f.z + f.d, 30)) E(`stillFires ${f.id}: ${n} stands in it`); }
  for (const h of LQ('heats')) { uniq('heats', h.id); if (!okXZ('heats', h)) continue; if (!(h.w > 0 && h.d > 0) || !h.flag) E(`heats ${h.id}: w, d and flag`); if (!G.anyIn(h.x - 40, h.x + h.w + 40, h.z - 40, h.z + h.d + 40)) E(`heats ${h.id}: no reached ground beside it`); }   // the white heat on an anvil
  for (const id of a.ways ?? []) if (!(st.parts ?? []).some((p) => p.t === 'blocker' && p.part === id)) part('ways', id, id);   // (a way may also be a blocker that is left out when the area is built with its flag)
  const chunks = new Set(st.parts.map((p) => p.chunk)); for (const r of LQ('hide')) for (const c of r.chunks) if (!chunks.has(c) && !a.twinPart) E(`hide: no chunk ${c}`);
  for (const r of LQ('hide')) for (const p of st.sections) if (r.x0 <= p.x0 && r.x1 >= p.x1 && r.z0 <= p.z0 && r.z1 >= p.z1 && r.chunks.includes(p.id)) E(`hide: section ${p.id} hides its own chunk`);
}
