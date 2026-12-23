// What is under a foot (AMBIENCE, docs/v2/SOUND_FEEL.md 20): stone, earth, wood, grass, water, bones - read once a step from the floor parts of the area
// (material, strips), its puddles and its heaps of bones. No allocation: the lists are made when the area is.
export const GROUND = Object.freeze({ stone: 0, earth: 1, wood: 2, grass: 3, water: 4, bone: 5, petal: 6, shard: 7, clay: 8 });   // PIECE 2: rose petals, splinters and broken tile, the convent's baked clay tiles
export const GROUNDS = Object.freeze(Object.keys(GROUND));
const MAT = { soil: 1, dirt: 1, cobworn: 1, straw: 3, moss: 3, grass: 3, planks: 2, darkwood: 2, wood: 2, oldwood: 2, sod: 3, quarry: 8 };   // every other material rings as stone
const code = (m) => (m !== undefined && Object.hasOwn(MAT, m) ? MAT[m] : 0);

export class Ground {
  constructor() { this.quiet = null; this.W = null; this.box = []; this.mat = new Uint8Array(0); this.strips = []; this.spots = new Float32Array(0); this.n = 0; }
  /** the lists of an area: walkable boxes with their code, and round spots (puddles, bones, moss) that win over the floor */
  build(area) {
    const W = (this.W = area ? area.W : null); this.box = []; this.strips = []; const mat = [], S = [];
    if (W) for (const b of W.boxes) {
      if (!b.walk) continue;
      const p = b.part, k = p && p.kit; this.box.push(b); mat.push(k ? (k.tread === 'wood' ? 2 : code(k.mat ?? p.mat)) : p ? code(p.mat) : 0);
      this.strips.push(k && k.strips && k.strips.length ? k.strips.map((s) => ({ x0: p.x + (s.x0 ?? 0), x1: p.x + (s.x1 ?? p.w), z0: p.z + (s.z0 ?? 0), z1: p.z + (s.z1 ?? p.d), m: code(s.mat) })) : null);
    }
    const spot = (x, z, rx, rz, m, y) => S.push(x, z, 1 / (rx * rx), 1 / (rz * rz), m, y ?? NaN);
    for (const d of area?.stage?.decals ?? []) if (d.k === 'puddle') spot(d.x, d.z, d.rx ?? d.r ?? 40, d.rz ?? d.r ?? 24, 4, d.y);
    for (const p of area?.stage?.parts ?? []) if (p.mesh === 'bonepile') { const r = (p.h || 44) * 1.75; spot(p.x, p.z, r, r * 0.85, 5, p.y); }
    for (const d of area?.stage?.decals ?? []) if (d.k === 'moss' || d.k === 'leaves' || d.k === 'straw') spot(d.x, d.z, (d.rx ?? d.r ?? 40) * 0.8, (d.rz ?? d.r ?? 24) * 0.8, 3, d.y);
    if (area && /^(convent|rosehill|inn)/.test(area.id)) {   // PIECE 2: what lies on these floors
      const now = area.era === 'now'; if (now) for (let i = 0; i < S.length; i += 6) if (S[i + 4] === 3) S[i + 4] = 6;   // (its `leaves` are fallen rose petals)
      for (const p of area.stage?.parts ?? []) if (p.mesh === 'tilebits') spot(p.x, p.z, (p.w ?? 100) * 0.5, (p.d ?? 60) * 0.5, 7, p.y); else if (p.mesh === 'strawbed') spot(p.x, p.z, 60, 34, 3, p.y); else if (now && p.mesh === 'thorncoil') spot(p.x, p.z, 70, 40, 6, p.y);
    }
    this.mat = Uint8Array.from(mat); this.spots = Float32Array.from(S); this.n = S.length;
  }
  /** pos {x, y, z} -> a GROUND code. (The box list is the living one: a floor the story takes away is no longer in W.boxes only after a reload, as for the rules) */
  at(pos) {
    if (this.quiet !== null && this.quiet(pos)) return -1;   // (a place where time stands: no foot is heard)
    const x = pos.x, z = pos.z, top = (pos.y || 0) + 24, B = this.box; let g = -Infinity, k = -1;
    for (let i = 0; i < B.length; i++) { const b = B[i]; if (x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1 || !b.walk || b.y1 > top || b.y1 <= g) continue; g = b.y1; k = i; }
    if (k < 0) return 0;
    const S = this.spots;
    for (let i = 0; i < this.n; i += 6) { const dx = x - S[i], dz = z - S[i + 1]; if (dx * dx * S[i + 2] + dz * dz * S[i + 3] < 1 && !(Math.abs(S[i + 5] - g) > 30)) return S[i + 4] | 0; }
    const s = this.strips[k];
    if (s !== null) for (let i = s.length - 1; i >= 0; i--) { const q = s[i]; if (x >= q.x0 && x <= q.x1 && z >= q.z0 && z <= q.z1) return q.m; }
    return this.mat[k];
  }
}
