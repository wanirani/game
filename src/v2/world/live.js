// PIECE 2 (AREA_FORMAT 17): the lists the lantern, the wind, the stopped figures, the mirrors and the changing parts are read from.
//   PARTS_LIVE  false: finishArea bakes every `changing` part into the static mesh in the state its flag says (a flag that turns is then seen after a rebuild).
//               true (ENGINE, round 2): src/v2/game/parts.js draws them and plays the movement; the world leaves their MESH out of the static one.
// The collision box of a changing part is a box of its own in W.boxes. Solid in this state: a stage part 'blocker' with `part: id` (b.part.part === id), baked or live alike.
// Not solid now but in the other state: game/area.js adds it with solid false (changingBoxes; b.part === id), so that a flag can switch it as b.gate does.
export const PARTS_LIVE = true;
export const LISTS = ['lightables', 'stands', 'wind', 'stilled', 'mirrors', 'changing'];
export const LIGHT_KINDS = ['candle', 'mirror', 'thorn', 'fog'];
export const POSES = ['cup', 'bundle', 'turn', 'sit', 'stand'];
export const MOVES = ['swing', 'slide', 'shrink', 'none', 'ring'];   // ring = a bell hung in its frame: no flag turns it, game/parts.js strike(id) swings it about a line `pivot` px over y (its flag only says which event is its own)

/** a flag expression in a state: 'a' · '!a' · 'a|b' (either) */
export const flagOn = (expr, flags) => !!expr && String(expr).split('|').some((f) => (f[0] === '!' ? !flags?.[f.slice(1)] : !!flags?.[f]));
/** does this changing part stand in its end state? */
export const partDone = (c, flags) => flagOn(c.flag, flags);
/** the solid box of a changing part (its own `box` {x0, x1, z0, z1}, else w x d round x, z) */
export function partBox(c) { const y = c.y ?? 0, b = c.box ?? { x0: c.x - c.w / 2, x1: c.x + c.w / 2, z0: c.z - (c.d ?? 20) / 2, z1: c.z + (c.d ?? 20) / 2 }; return { x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1, y0: y - 20, y1: y + (c.collideH ?? 600) }; }
/** the boxes of all changing parts, for a world that draws them live: `part` = the id, `solid` = as the flag says now */
export const changingBoxes = (area, flags = area.flags) => (area.changing ?? []).filter((c) => c.solid?.from || c.solid?.to).map((c) => ({ ...partBox(c), solid: !!(partDone(c, flags) ? c.solid.to : c.solid.from), walk: false, part: c.id }));
/** what a changing part is as a static stage part in one state: PROPS[mesh] gets every field of the row and `phase` (0 = `from`, 1 = `to`; the live drawer may ask for anything between) */
export const partMesh = (c, phase) => ({ ...c.look, t: 'deco', mesh: c.mesh, x: c.x, y: c.y ?? 0, z: c.z, w: c.w, h: c.h, d: c.d, rot: c.rot ?? 0, phase, changing: c.id, ...(c.chunk ? { chunk: c.chunk } : {}) });

/** PIECE 4: stage.hide = [{ x0, x1, z0, z1, chunks: [ids] }]: what is not drawn while the hero stands in the first row that holds him (rooms over one another: the hub's floor lies between the camera and the hall under it) -> the chunk ids | null */
export function hiddenAt(stage, x, z) { const L = stage.hide; if (L) for (let i = 0; i < L.length; i++) { const r = L[i]; if (x >= r.x0 && x < r.x1 && z >= r.z0 && z < r.z1) return r.chunks; } return null; }

/** finishArea calls this: fill the six lists; while the parts are not live, bake them */
export function finishLists(a, flags = {}) {
  for (const k of LISTS) if (!Array.isArray(a[k])) a[k] = [];
  // a hedge, a fog bank or a stopped figure with a `box` of its own shuts the way until it is lit / freed (`part` = its id; a changing part of the same id brings the box itself)
  for (const r of [...a.lightables, ...a.stilled]) if (r.box && !r.lit && !r.freed && !a.changing.some((c) => c.id === r.id)) a.stage.parts.push({ t: 'blocker', x: r.box.x0, z: r.box.z0, w: r.box.x1 - r.box.x0, d: r.box.z1 - r.box.z0, y: (r.y ?? 0) - 20, h: 620, part: r.id });
  for (const c of a.changing) {
    const done = partDone(c, flags), P = a.stage.parts;
    if (!PARTS_LIVE) P.push(partMesh(c, done ? 1 : 0));   // (live: game/parts.js draws it - its box stays a blocker of the stage in both cases, so every tool that walks a compiled stage meets the same doors)
    if (done ? c.solid?.to : c.solid?.from) { const b = partBox(c); P.push({ t: 'blocker', x: b.x0, z: b.z0, w: b.x1 - b.x0, d: b.z1 - b.z0, y: b.y0, h: b.y1 - b.y0, part: c.id, ...(c.chunk ? { chunk: c.chunk } : {}) }); }
  }
  return a;
}
