// v2g people — townspeople (area.actors) as 3D models with library clips, and the usable spots of an area (area.interact).
// docs/v2/AREA_FORMAT.md 4-5, docs/v2/ENGINE_API.md 3.
//   - every actor is an Actor3D of the cast (same models, same clip library as the hero and the enemies; group "story" has the poses)
//   - near the hero a person turns the head-and-body towards him; while spoken to, the talk clip plays
//   - one prompt at a time (the nearest person or spot in reach) and only while no awake enemy is close: people never get in the way of a fight
//   - solid people are collision boxes of the world (area.js adds them), so the rules' own collision keeps the hero and the enemies out
// The scene raises the events (talk / interact); until the story lane is plugged in, each person has one neutral line (LINES).
import { seatOf, floorOf } from '../char3d/seats.js';
import { sisterTint, personBody } from '../char3d/standins.js';
import { blanket, HANDED, ways, thing, sash, train, CLOTH, gear } from '../char3d/held.js';
import { fistOf } from '../char3d/hands.js';
import { dyeOf } from '../char3d/dyes.js';
import { Rope, armsOf, holdRope } from './rope.js';
const POSE = { idle: 'idle', talk: 'talk2', kneel: 'kneel_down', sit: 'sit_idle', lantern: 'lantern_look', work: 'idle', cower: 'kneel_down', pack: 'pack', table: 'seat_bowl', rope: 'idle', hold_gate: 'hold_gate', asleep: 'sit_asleep' };   // table: at a table with a bowl before her (char3d/seats.js, made for this body when she is placed)
/** PIECE 2: a whip ring is offered only where the whip reaches it and it carries him somewhere else: not to a man who stands on the bank it leads to (one who stands below or above it is let through) */
const ringServes = (d, h) => { if (h.hookId == null) return false; const L = d.landing; if (!L) return true; const x = L.x - h.x, z = L.z - h.z; return x * x + z * z > 25600 || Math.abs((L.y ?? 0) - h.y) > 40; };
const TURNS = { idle: 1, talk: 1, lantern: 1, work: 1, pack: 1 };   // poses that may turn to look at the hero (kneeling / sitting people only turn the head by staying put)
const LIT = 0.82, NEAR = 250, REACH = 92, CALM2 = 560 * 560, FADE0 = 1500, NEAR2 = FADE0 * FADE0, FAR2 = 1700 * 1700;
// STAGE: everyone has a way of standing: the pedlar and the old hunter keep an eye on the street, the innkeeper has a hand on her hip; the old ones move slower than the child
const STAND = { rook: 'look_around', kael: 'look_around', edmund: 'look_around', marta: 'talk3', sister_cat: 'stand_c', sister_wall_r: 'stand_c', sister_ward: 'stand_b', sister_wall_l: 'stand_b', sister_bell: 'stand_b' }, TEMPO = { alberto: 0.78, hadwin: 0.86, hadwin1: 0.94, edmund: 0.9, sera: 0.92, lotte: 1.08, elise: 1.24, rook: 1.12, agnes: 1.14, nun: 0.94, nun_young: 1.06, camilla: 1 };   // PIECE 2: Agnes has packed since noon; Camilla only breathes
/** Korean display names by actor id, then by model id */
export const NAMES = {
  alberto: '알베르토 신부', elise: '엘리제', lotte: '로테', sera: '세라', marta: '마르타', hadwin: '하드윈', hadwin1: '하드윈 1세', edmund: '에드문트',
  rook: '로크', keeper: '묘지기', stallkeeper: '좌판 아낙', farmer: '농부', wounded: '다친 남자', trapped: '마을 여자', villager_f: '마을 사람', villager_m: '마을 사람',
};
/** one neutral line per person until the story is plugged in (each keeps the person's way of speaking) */
export const LINES = {
  alberto: '허허, 자네 왔는가. 밤이 길다네.', elise: '아저씨, 조심해요!', lotte: '아저씨, 있잖아요… 조심하세요.', sera: '사냥꾼님, 빛이 함께하기를.',
  marta: '하하! 무사했네, 사냥꾼 양반.', hadwin: '… 왔소.', hadwin1: '허, 손님이구려.', edmund: '젊은이, 밤이 길군.', rook: '헤헤, 나리. 또 뵙습죠.',
  keeper: '손님, 밤길 조심하시지요.', stallkeeper: '어서… 가세요…', farmer: '밤이 깊었소. 조심하시오.', wounded: '고맙소… 덕분에 살았소.', trapped: '고마워요… 정말 고마워요.',
};
const PORTRAITS = { alberto: 1, edmund: 1, elise: 1, hadwin: 1, hadwin1: 1, lotte: 1, marta: 1, rook: 1, sera: 1, agnes: 1, camilla: 1, nun_young: 1 };
const wrapPi = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };

const SIDE = [48, 0, -48, 0, 0, -48, 48, -40, -48, -40, 96, 0, -96, 0, 0, -96];   // WORLD-LOOK: where a person steps to when the hero stands on her place (x, z offsets, nearest first)
const HR = new Float64Array(3), HL = new Float64Array(3);
const HOME = [0, -1];
export class People {
  constructor() {
    this.list = []; this.spots = []; this.target = null; this.talking = null; this.calm = true; this.tickN = 0;
    this.prompt = { action: 'confirm', label: '', x: 0, y: 0, z: 0, icon: 'interact', onTap: null };
    this.shown = [this.prompt]; this.none = []; this.waits = null; this.stood = { x: 0.5, y: 0.5, z: 0.5, face: [0.5, 0.5], n: 0 };
    this.hand = { d: null, id: null, clip: null, hero: null, R: null, L: null, both: null, tool: null, lie: false, belt: false, her: null, va: null, bR: null, bL: null, M: new Float32Array(16) };   // MEND 2: what goes from hand to hand on this page of a talk (held.js HANDED)
  }
  /** model ids the area's people need (for Cast.load) */
  static models(area) { const out = []; for (const a of area.actors) { const m = personBody(a); if (m && !out.includes(m)) out.push(m); } if (area.def?.waits?.length > 0 && !out.includes('bran')) out.push('bran'); return out; }
  /** make the actors of an area. sc = the scene (cast, ground, boxes). Call after the cast has loaded the models. */
  build(sc, area, groundAt) {
    this.release(sc);
    for (const d of area.actors) this.join(sc, area, d, groundAt);
    this._spots(area, groundAt); this.waits = area.def?.waits ?? null;
    if (this.waits !== null && this.waits.length > 0) { this.ground = groundAt; let p = this.byId('bran'); if (p === null && sc.cast.assets?.has('bran')) p = this.join(sc, area, { id: 'bran', model: 'bran', x: this.waits[0].x, z: this.waits[0].z, face: this.waits[0].face, pose: 'idle', solid: false, talk: null, when: '-' }, groundAt); if (p === null) this.waits = null; else { p.wait = null; p.waits = true; } } else this.waits = null;   // PIECE 4: where Bran waits by himself (no flag is named '-': the one joined here stands where the nearest row of `waits` says; with p4_bran_free he stood at the first of them for ever after a load. The one who sits at the gate before he is free keeps his own `when`)
  }
  /** one person more: a row like those of area.actors (build's own; PIECE 2: the hunter at the chapel's door, duo.js) -> her entry | null */
  join(sc, area, d, groundAt) {
    const W = area.W; {
      const body = personBody(d), a3 = sc.cast.actor(body, null, {}); if (!a3) { console.warn('[v2g] actor model missing:', d.model); return null; }
      const f = Array.isArray(d.face) ? d.face : [0, -1], l = Math.sqrt(f[0] * f[0] + f[1] * f[1]) || 1, gy = groundAt(W, d.x, d.z, d.y != null ? d.y + 40 : Infinity);
      const pose = POSE[d.pose] ? d.pose : 'idle'; let clip = 'idle'; const seat = pose === 'table' ? seatOf(a3, 'bowl', d.at ?? null) : null; const st = STAND[d.id] ?? STAND[d.model]; clip = seat ?? (pose === 'idle' && a3.asset.clips[st] ? st : a3.asset.clips[POSE[pose]] ? POSE[pose] : 'idle');   // `at: { bench, board, edge }` = the table's own measures when it is not the supper's
      // MEND 2: a row's `nap: { bench, front, back, wakes }` (world px; bench = the top of the seat, front = where it ends before her, back = how far she sits back on it): asleep on it under a wool blanket (seats.js nap, held.js blanket)
      const nap = d.nap ? { clip: seatOf(a3, 'nap', d.nap), wake: d.nap.wakes ? seatOf(a3, 'wake', d.nap) : null, flag: d.nap.wakes ?? '', cloth: null } : null; if (nap !== null) { clip = nap.clip; const u = 1 / a3.scale, N = d.nap; nap.cloth = sc.cr ? blanket(sc.cr, a3, clip, { bench: N.bench * u, front: N.front * u }) : null; }
      const way = d.way ?? (pose === 'cower' ? 'cower' : null); if (way !== null) clip = floorOf(a3, way); if (pose === 'rope') clip = holdRope(a3); if (pose === 'lantern') for (const n of ['lantern_look', 'lantern_talk']) { const c = a3.asset.clips[n]; if (c && c.hands === undefined) { c.hands = n === 'lantern_talk' ? [0.2, 1] : [0.45, 1]; c._hc = null; } }   // MEND 2: on the ground, each by the bones of this body (seats.js FLOOR): `way` = cower | hurt | tend
      a3.dx = f[0] / l; a3.dz = f[1] / l; a3.anim.play(clip, { fade: 0, restart: true }); a3.anim.update(pose === 'kneel' || pose === 'cower' ? 5 : Math.random() * 3);
      a3.tintK = body === 'sera' ? null : Array.isArray(d.tint) ? d.tint : sisterTint(d.id);   // (PIECE 2: Sera's white cloth is held back by itself, cast.js CLOTH: the grey over her whole body took the blue and the warm light of the room with it)   // (CAST-A: the seven sisters each in cloth of their own; also clears what a pooled body kept)
      a3.opt.dye = dyeOf(d.id, body);   // (the villagers' wool in a colour of its own; also clears what a pooled body kept)
      a3.off = sc.cast.held(body, pose);   // PIECE 2: the sisters' lantern (cast.js CARRIES)
      let box = null; for (let i = 0; i < W.boxes.length; i++) if (W.boxes[i].actor === d.id) box = W.boxes[i];
      const w = d.withActor ? area.actors.find((o) => o.id === d.withActor)?.when : d.when;   // PIECE 2 (CAST): `withActor: id` = here exactly when that person is (Agnes at Edmund's table: chapter 1's flag lists stay letter for letter)
      this.list.push({
        lamp: pose === 'lantern' && !!a3.asset.clips.lantern_talk,
        def: d, id: d.id, a3, x: d.x, y: (d.apart && d.y != null ? d.y : Number.isFinite(gy) ? gy : d.y ?? 0) + (d.seat ?? 0), z: d.z, hx: a3.dx, hz: a3.dz, pose, clip, r: d.r ?? 16, solid: d.solid !== false, box,
        when: w ? String(w).replace(/^!/, '') : null, not: String(w ?? '')[0] === '!', until: d.until ?? null,   // (STAGE: `until: flag` = and only until that flag is set)
          // PIECE 2: `when: '!flag'` = here until the flag is set (read once: no string is cut in the tick)
        on: true, fresh: true, vis: false, turns: !!TURNS[pose] && d.model !== 'camilla', name: d.name ?? NAMES[d.id] ?? NAMES[d.model] ?? '', label: d.label ?? '말을 건다', talkT: 0, acc: 0,
        portrait: PORTRAITS[d.model] ? d.model : null, act: null, face: null, eye: null, tempo: TEMPO[d.model] ?? 1,   // STAGE (stagecam.js): while a dialogue runs - the clip of the moment, where she turns to, whom she looks at
        nap, sash: sc.cr ? (d.id === 'wolfram' ? gear(sc.cr, a3) : sash(sc.cr, a3)) : null, scene: d.scene ?? null, sitC: null, train: null,   // MEND 3: the skirt of who sits on a bench with her back to the picture falls over its hind edge (held.js)
        duo: false,   // PIECE 2: the one who waits while the other is played (duo.js)
        look: Array.isArray(d.look) ? { x: d.look[0], z: d.look[1] } : null,   // STORY: a place she keeps looking at (the two keepers look at each other across the bell) - the story may set it too (moveActor opts.face)
      });
    }
    return this.list[this.list.length - 1];
  }
  _spots(area, groundAt) {
    const W = area.W;
    for (const s of area.interact) {
      const gy = s.y ?? groundAt(W, s.x, s.z, Infinity);
      this.spots.push({ def: s, id: s.id, x: s.x, y: Number.isFinite(gy) ? gy : 0, z: s.z, r: s.r ?? 60, label: s.label ?? '살핀다', on: true, ok: true, cn: -1, when: s.when ? [s.when] : null, until: s.until ? [s.until] : null });
    }
  }
  release(sc) {
    for (const p of this.list) if (sc && p.a3) sc._poolOf(p.a3.asset.id).push(p.a3);
    this.list.length = 0; this.spots.length = 0; this.target = null; this.talking = null;
  }
  byId(id) { for (const p of this.list) if (p.id === id) return p; return null; }
  /**
   * Once a rule tick: who is here (flags), who looks at the hero, which one prompt is offered.
   * flag(name) -> bool (story flags; the scene has built-in ones until the story is plugged in), hidden = Map actor id -> 'hide' | 'show' (story overrides of this area).
   */
  /**
   * WORLD-LOOK: where a person stands when shown. Her own place (the area's x, z) - unless the hero stands there (the woman freed from her house
   * appeared on the spot where he pulled her door): then the nearest free place beside it. Her collision box goes with her.
   */
  _stand(sc, p, hero) {
    const R = p.r + 14 + 6, B = sc.W?.boxes ?? [], L = this.list;
    const clash = (x, z) => Math.abs(hero.x - x) < R && Math.abs(hero.z - z) < R;
    const free = (x, z) => {
      if (clash(x, z) || !sc._spotOk({ x, z, y: p.y })) return false;
      for (let i = 0; i < B.length; i++) { const b = B[i]; if (b !== p.box && b.solid && !b.walk && x + p.r > b.x0 && x - p.r < b.x1 && z + p.r > b.z0 && z - p.r < b.z1 && p.y + 60 > b.y0 && p.y + 6 < b.y1) return false; }
      for (let i = 0; i < L.length; i++) { const q = L[i]; if (q !== p && q.on && Math.abs(q.x - x) < q.r + p.r + 4 && Math.abs(q.z - z) < q.r + p.r + 4) return false; }
      return true;
    };
    p.x = p.def.x; p.z = p.def.z;
    if (clash(p.x, p.z)) for (let i = 0; i < SIDE.length; i += 2) { const x = p.def.x + SIDE[i], z = p.def.z + SIDE[i + 1]; if (free(x, z)) { p.x = x; p.z = z; break; } }
    if (p.box) { p.box.x0 = p.x - p.r; p.box.x1 = p.x + p.r; p.box.z0 = p.z - p.r; p.box.z1 = p.z + p.r; }
  }
  /** a new page is up: does somebody hand something over on it? */
  _handed(sc, dir) {
    const H = this.hand, d = dir.d; H.d = d; H.id = H.clip = H.hero = H.R = H.L = H.both = H.tool = H.her = null; if (d === null || !dir.keyOf) return;
    const q = dir.keyOf.get(d.who + '|' + d.text), G = q ? HANDED[q.k]?.[q.i] : undefined; if (G === undefined || (G.of !== undefined && !q.v?.if?.includes(G.of))) return;
    if (G.hero) { H.hero = sc.heroA ? (G.seat ? seatOf(sc.heroA, G.seat, G.where) : armsOf(sc.heroA, G.hero) ?? ways(sc.heroA, G.hero)) : null; const q2 = G.also ? this.byId(G.also.id) : null; if (q2 && q2.on) { H.clip = armsOf(q2.a3, G.also.way) ?? ways(q2.a3, G.also.way); if (H.clip !== null) { H.id = q2.id; if (G.also.way === 'whip_take') H.her = q2.a3; if (G.also.free === true) { q2.turns = true; q2.clip = 'idle'; } } /* (free: she lets go of what her pose held and turns to him) */ } if (H.hero !== null) { for (const k of ['R', 'L', 'both']) if (G[k]) H[k] = thing(sc.cr ?? sc.cast.cr, G[k]); if (G.tool) { H.tool = sc.cast.props.get(G.tool)?.gpu ?? null; H.lie = G.lie === true; } } return; }
    const p = this.byId(G.id); if (!p || !p.on) return; H.clip = G.seat ? seatOf(p.a3, G.seat, G.where) : G.way === 'own' ? p.clip : ways(p.a3, G.way); if (H.clip === null) return;
    H.id = G.id; for (const k of ['R', 'L', 'both']) if (G[k]) H[k] = thing(sc.cr ?? sc.cast.cr, G[k]); if (G.tool) { H.tool = sc.cast.props.get(G.tool)?.gpu ?? null; H.lie = G.lie === true; }
  }
  /** PIECE 4: Bran comes with his shield alone ("I left my sword") until the hunter lends him the old hammer, and his fist is empty again when it has gone home. dir.ham = 1 | -1: a page of a talk is ahead of the story (he has just taken it · somebody else holds it) */
  _hammer(sc) {
    const D = sc.host.dir, has = (sc.host.st.state.items.old_hammer | 0) > 0 && sc.host.flag('p4_hammer_lent'); if (D.ham !== 0 && has === (D.ham > 0)) D.ham = 0;
    const no = D.ham === 0 ? !has : D.ham < 0, p = this.byId('bran'), q = sc.ally.body.a3; if (p !== null && p.a3) p.a3.bare = no; if (q !== null) q.bare = no;
  }
  /** PIECE 4: a weapon in hands that are not made for it (+Y = its head, in cm, the head's long side along X): it stands in the right fist, or lies across both palms */
  _tool(cr, a3, g, lie, o) {
    const T = this.hand.M, M = a3.M; let x = HR[0], y = HR[1], z = HR[2]; if (lie) { x = (x + HL[0]) / 2 - 0.085; y = (y + HL[1]) / 2 + 0.05; z = (z + HL[2]) / 2 - 0.05; }   // (across both palms, aslant: shaft and head are both seen)
    for (let c = 0; c < 3; c++) { const X = M[c], Y = M[4 + c], Z = M[8 + c]; T[c] = (lie ? (Z - X) * 0.7071 : Z * 0.978 - Y * 0.208) * 0.01; T[4 + c] = (lie ? (X + Z) * 0.7071 : Y * 0.978 + Z * 0.208) * 0.01; T[8 + c] = (lie ? Y : -X) * 0.01; T[12 + c] = M[12 + c] + X * x + Y * y + Z * z; } T[15] = 1; cr.draw(g, null, T, o);
  }
  /** the middle of a fist in the body's own space (m) */
  _fist(a3, side, o) { const H = this.hand; if (H.va !== a3) { H.va = a3; H.bR = a3.rig.boneWorld('handR'); H.bL = a3.rig.boneWorld('handL'); } const b = side === 'L' ? H.bL : H.bR, f = fistOf(a3.rig, side); for (let c = 0; c < 3; c++) o[c] = b[12 + c] + b[c] * f[0] + b[4 + c] * f[1] + b[8 + c] * f[2]; }
  _hold(cr, a3, g, x, y, z, o) { const T = this.hand.M, M = a3.M; for (let c = 0; c < 12; c++) T[c] = M[c]; for (let c = 0; c < 3; c++) T[12 + c] = M[12 + c] + M[c] * x + M[4 + c] * y + M[8 + c] * z; T[15] = 1; cr.draw(g, null, T, o); }
  _drawHeld(cr, a3, o) {
    const H = this.hand, dy = o.dye; this._fist(a3, 'R', HR); this._fist(a3, 'L', HL); o.dye = null;   // MEND 3: (the dye of his wool is not for the iron he holds: the chisel was brown)
    if (H.both !== null) this._hold(cr, a3, H.both, (HR[0] + HL[0]) / 2, (HR[1] + HL[1]) / 2 + 0.022, (HR[2] + HL[2]) / 2 + 0.02, o);
    if (H.R !== null) this._hold(cr, a3, H.R, HR[0], HR[1], HR[2], o);
    if (H.L !== null) this._hold(cr, a3, H.L, HL[0], HL[1], HL[2], o); if (H.tool !== null) this._tool(cr, a3, H.tool, H.lie, o); o.dye = dy;
  }
  /** MEND 3: while he stands in a talk the hunter's whip hangs at his belt and his hands are free (rope.js Belt); it is back in his fist a quarter of a second after the last word, and at once when a fight begins */
  _belt(sc, dir, hero, dt) {
    const has = !!sc.whip && !!sc.wr && !!sc.duo && !!sc.duo.kit.whip, talk = has && !!dir && dir.mode === 'talk' && !(dir.seat.k > 0) && hero.onGround === true && !hero.dead, H = this.hand; if (sc.rope === null) { if (!talk) return; sc.rope = new Rope(sc); }
    sc.rope.hang(talk, talk ? dir.cut === true : !has || hero.dead || !hero.onGround || !!hero.act || !!hero.move || !!hero.guard || !!hero.charging || hero.dashT > 0 || hero.hurtT > 0, dt); if (sc.rope.belt) sc.rope.belt.her = H.her;
    if (!talk || (H.hero !== null && !H.belt)) return; const mine = dir.S !== null && dir.S.k === 'hero', n = mine && dir.kindOf === 'say' && dir.actT < 0.7 + dir.len / 24 ? 'belt_talk' : dir.nodT < 0 && dir.nodT > -2.4 && dir.L !== null && dir.L.k === 'hero' ? 'belt_nod' : 'belt_idle'; H.belt = true; H.hero = armsOf(sc.heroA, n);
  }
  /** PIECE 4: free, not called, not played: Bran stands at the nearest of the area's `waits` whose flag stands; he changes the place only when the hunter is far from it. -> does he wait now? */
  _wait(sc, p, hero, flag, busy) {
    const W = this.waits, A = sc.sim.ally, at = this.stood; if (sc.heroId === 'bran') return false; if (p.put) { if (busy) { if (sc.ally.st !== '' && A && A.state === 'go') sc.ally._end(); return sc.ally.st === ''; } p.put = false; at.x = p.x; at.y = p.y; at.z = p.z; at.face[0] = p.hx; at.face[1] = p.hz; at.n = 0; this._waitAt(p, at, p.y); return sc.ally.st === ''; }   // (a picture has set him down (films4.js relief): there he stays while they talk and until the hunter is far. Before, `put` took him away in the next tick and for the rest of the area: Dit's relief without Bran)
    if (A && A.on && A.state === 'stand') { at.x = A.x; at.y = A.y; at.z = A.z; at.face[0] = A.dirX; at.face[1] = A.dirZ; at.n = 1; }
    if (busy && at.n === 1 && (sc.ally.st === '' || (A && A.state === 'go'))) { at.n = 0; p.wait = null; this._waitAt(p, at, at.y); sc.ally._end(); return true; }   // (his other body goes in the same moment: he stood there twice) a talk has begun and the rules let the called one go: he stays where he stood, he does not speak from another room
    if (sc.ally.st !== '') { if (!busy) p.wait = null; return p.wait === at && busy; } if (!busy) at.n = 0; let b = null, bd = 1e12;
    for (let i = 0; i < W.length; i++) { const q = W[i]; if (q.when && !flag(q.when)) continue; const dx = q.x - hero.x, dz = q.z - hero.z, d = dx * dx + dz * dz; if (d < bd) { bd = d; b = q; } } if (b === null) return false;
    if (p.wait === null || (p.wait !== b && !busy && (!p.on || (p.x - hero.x) ** 2 + (p.z - hero.z) ** 2 > 250000))) {
      const g = this.ground(sc.W, b.x, b.z, Infinity); this._waitAt(p, b, Number.isFinite(g) ? g : hero.y);
    }
    return true;
  }
  /** a relief told again after a load: he stands beside that brother for the talk */
  standBy(e) { const at = this.stood, p = this.byId('bran'); if (p === null || p.waits !== true) return; at.x = e.x + 78; at.y = e.y; at.z = e.z + 26; at.face[0] = -0.95; at.face[1] = -0.31; at.n = 0; this._waitAt(p, at, at.y); }
  /**
   * PIECE 4: who can be CALLED to a fight does not stand in the middle of it (`away` = the group's name; before the village Bran and Sera stood calmly among eleven dead, who walked through them). He thins out within half a second of the first who wakes, as a called one does when he goes;
   * he is there again with the next talk (back()) or when the hunter has gone far from the place. -> 0 there .. 1 gone
   */
  _away(p, enemies, hero, dt) {
    let on = false; for (let i = 0; i < enemies.length; i++) { const e = enemies[i]; if (e.group === p.def.away && e.active && !e.dead && e.state !== 'dead') { on = true; break; } }
    if (on) p.gone = Math.min(1, (p.gone ?? 0) + dt * 2); else if (p.gone > 0 && (hero.x - p.x) ** 2 + (hero.z - p.z) ** 2 > 810000) p.gone = 0; return p.gone ?? 0;
  }
  /** they stand there again: their talk begins (films4b.js road) */
  back() { for (let i = 0; i < this.list.length; i++) { const p = this.list[i]; if (p.gone > 0) { p.gone = 0; p.on = true; p.fresh = false; } } }
  /** set down there for a talk (stagecam.js _bringBran); he goes back to his waiting place once the hunter is far from him */
  standAt(p, x, y, z, dx, dz) { const at = this.stood, l = Math.hypot(dx, dz) || 1; at.x = x; at.y = y; at.z = z; at.face[0] = dx / l; at.face[1] = dz / l; at.n = 0; this._waitAt(p, at, y); p.on = true; }
  _waitAt(p, b, y) { p.wait = b; p.x = b.x; p.z = b.z; p.y = y; const f = b.face ?? HOME; p.hx = f[0]; p.hz = f[1]; p.a3.dx = f[0]; p.a3.dz = f[1]; p.pose = 'idle'; p.clip = 'idle'; p.turns = true; p.solid = false; p.fresh = false; }
  tick(sc, dt, hero, enemies, flag, hidden, busy) {
    if (sc.host !== null && sc.host.piece >= 4) this._hammer(sc);
    const dir = sc.host?.dir; if (dir && dir.d !== this.hand.d) { this.hand.belt = false; this._handed(sc, dir); } this._belt(sc, dir, hero, dt);   // (hand.hero = the hunter's own gesture on this page: stagecam.js _bodies asks for it)
    const L = this.list, tickN = ++this.tickN;
    // is a fight going on near the hero?
    let calm = true;
    for (let i = 0; i < enemies.length; i++) { const e = enemies[i]; if (e.dead || e.state === 'dead' || !e.active || e.buried) continue; const dx = e.x - hero.x, dz = e.z - hero.z; if (dx * dx + dz * dz < CALM2) { calm = false; break; } }
    this.calm = calm;
    let best = null, bd = 1e9, bestSpot = null;
    for (let i = 0; i < L.length; i++) {
      const p = L[i], ov = hidden ? hidden.get(p.id) : undefined; let on = p.visit === true ? !!dir && (dir.mode === 'talk' || (busy && dir.mode === '')) : p.scene !== null ? !!dir && dir.mode === 'talk' && p.scene.includes(dir.setKey) : p.duo ? sc.heroId !== p.id : p.id === sc.heroId || (p.id === 'bran' && sc.ally.st !== '') ? false : ov ? ov === 'show' : (p.when === null || !!flag(p.when) !== p.not) && (p.until === null || !flag(p.until));   // a story override (hide / show) wins over `when`
      if (on && p.def.away && this._away(p, enemies, hero, dt) >= 1) on = false;
      if (p.waits === true && !on && ov !== 'hide') { if (this._wait(sc, p, hero, flag, busy)) { on = true; p.on = true; } } else if (p.waits === true && on) p.wait = null;
      if (on !== p.on || p.fresh) { const came = on && (!p.on || p.fresh); p.on = on; p.fresh = false; if (came && !p.put) this._stand(sc, p, hero); }   // WORLD-LOOK: where a person stands when shown (STORY2: not one the story has just set down somewhere - storyhost.js putActor)
      if (p.box) p.box.solid = on && p.solid;
      if (!on) continue;
      const dx = hero.x - p.x, dz = hero.z - p.z, dist = Math.sqrt(dx * dx + dz * dz), a3 = p.a3;
      const packs = p.pose === 'pack' && Math.abs(p.x - p.def.x) + Math.abs(p.z - p.def.z) < 8;   // PIECE 2 (CAST): Agnes packs only at her own chest and stands up to speak; where the story has put her she just stands
      // body direction: towards the hero when he is near (and this pose can turn), otherwise back to the home direction
      if (p.turns) {
        // STORY: a person with a `look` keeps looking there; she turns to the hero only when he speaks to her or stands right before her ({ hero: true }: she follows him wherever he is)
        const K = p.look, look = dist > 6 && !hero.dead && (packs ? this.talking === p : K ? !!K.hero || this.talking === p || dist < 56 : dist < NEAR);
        let tx = p.hx, tz = p.hz;
        if (p.face !== null) { const lx = p.face.x - p.x, lz = p.face.z - p.z, ll = Math.sqrt(lx * lx + lz * lz); if (ll > 6) { tx = lx / ll; tz = lz / ll; } }
        else if (look) { tx = dx / dist; tz = dz / dist; } else if (K && !K.hero) { const lx = K.x - p.x, lz = K.z - p.z, ll = Math.sqrt(lx * lx + lz * lz); if (ll > 6) { tx = lx / ll; tz = lz / ll; } }
        const cur = Math.atan2(a3.dz, a3.dx), ang = cur + wrapPi(Math.atan2(tz, tx) - cur) * (1 - Math.exp(-dt * 5)); a3.dx = Math.cos(ang); a3.dz = Math.sin(ang);
      }
      let want = p.act !== null && p.clip !== 'walk' ? p.act : this.talking === p && a3.asset.clips.talk1 && p.turns ? 'talk1' : p.pose === 'pack' && !packs && p.clip === 'pack' ? 'idle' : p.clip;
      if (want === 'talk3' && p.act === null && dir && sc.host.piece >= 4 && dir.mode === 'talk' && !(dir.S !== null && dir.S.p === p)) want = 'idle';   // PIECE 4: the landlady's way of standing is a talking hand: while somebody else speaks it is still
      if (p.lamp && want !== p.clip && p.clip !== 'walk') want = want === 'talk1' || want === 'talk2' ? 'lantern_talk' : p.clip;   // PIECE 2: she speaks and listens with the lantern in her hand
      if (p.nap !== null && p.nap.wake !== null && p.act === null && want === p.nap.clip && dist < 170 && flag(p.nap.flag)) want = p.nap.wake;   // MEND 2: she has been woken: the same seat, the head up
      if (this.hand.id !== null && this.hand.id === p.id) want = this.hand.clip;
      if (a3.anim.cur?.name !== want) { const cut = !p.vis && ((p.pose === 'pack' && !packs) || (this.hand.id !== null && this.hand.id === p.id)); a3.anim.play(want, { fade: cut ? 0 : p.act !== null ? 0.4 : 0.25 }); if (want === 'nod') a3.anim.t = 1.1; if (cut) a3.anim.update(0.001); }   // (the library's nod begins with the chin thrown up by 23 degrees: from 1.1 s on it is a plain nod)
        // (moved while nobody saw her: she is not seen straightening up)
      if (a3.anim.cur !== p.sitC) { const c = p.sitC = a3.anim.cur; p.train = c !== null && c.sit === true && a3.dz > 0.5 && CLOTH[a3.asset.id] !== undefined && /^seat_[a-z]+$/.test(c.name) && sc.cr ? train(sc.cr, a3, c.name, -9 / a3.scale, 29 / a3.scale) : null; p.sitC = a3.anim.cur; }
      // pose: visible people every tick when near, every 3rd tick further away, never when off screen
      p.acc += dt;
      if (p.vis && (dist < 700 || (tickN + i) % 3 === 0)) { a3.anim.update(p.acc * p.tempo); p.acc = 0; } else if (!p.vis) p.acc = 0;
      if (calm && !busy && p.def.talk !== null && !p.comes && !p.wait && dist < REACH + p.r && Math.abs(hero.y - p.y) < 60 && dist < bd) { bd = dist; best = p; bestSpot = null; }
    }
    const S = this.spots, p4 = sc.host !== null && sc.host.piece >= 4;
    for (let i = 0; i < S.length; i++) {
      const s = S[i]; if (p4) { const ov = hidden ? hidden.get(s.id) : undefined; if (s.cn !== sc._condN) { s.cn = sc._condN; s.ok = (s.when === null || sc.conds(s.when)) && (s.until === null || !sc.conds(s.until)); } s.on = ov ? ov === 'show' : s.ok; }   // PIECE 4: a hot spot too can be hidden or shown by the story, stand from a condition on, end with one (asked again only when a flag or a finished sequence has changed something)
      if (!s.on || (sc.host?.piece >= 2 && s.def.kind === 'ring' && !ringServes(s.def, hero))) continue;
      const dx = hero.x - s.x, dz = hero.z - s.z, dist = Math.sqrt(dx * dx + dz * dz);
      if (calm && !busy && dist < s.r && Math.abs(hero.y - s.y) < 110 && dist < bd) { bd = dist; best = null; bestSpot = s; }
    }
    const t = best ?? bestSpot, P = this.prompt;
    this.target = t;
    if (t) { P.label = t.label; P.x = t.x; P.y = t.y + (best ? best.a3.height + 18 : 96); P.z = t.z; P.icon = best ? 'interact' : t.def.kind === 'bell' ? 'bell' : 'interact'; }
    return t ? this.shown : this.none;
  }
  /** draw the people that are on screen. seen(m, x, y, z, h) = the scene's frustum test, tint(x, y, z, out) = baked light at a point */
  draw(sc, cr, m, rim) {
    const L = this.list; let drawn = 0, culled = 0;
    for (let i = 0; i < L.length; i++) {
      const p = L[i]; if (!p.on) { p.vis = false; continue; }
      // far from where the camera looks a person is a few fogged pixels at the full triangle cost: not drawn beyond FAR, faded in over the last 200 units
      const cdx = p.x - sc.cam.tx, cdz = p.z - sc.cam.tz, cd2 = cdx * cdx + cdz * cdz, a3 = p.a3;
      p.vis = cd2 < FAR2 && sc._seen(m, p.x, p.y, p.z, a3.height) && !(sc.host && sc.host.dir.aside(p));
      if (!p.vis) { culled++; continue; }
      const o = a3.opt; sc._bodyTint(p.x, p.y + 50, p.z, o);
      o.tint[0] *= LIT; o.tint[1] *= LIT; o.tint[2] *= LIT;   // LOOK2: townspeople stand in the light of their room, not in the hero's own
      if (a3.tintK) { o.tint[0] *= a3.tintK[0]; o.tint[1] *= a3.tintK[1]; o.tint[2] *= a3.tintK[2]; o.lamp[4] *= a3.tintK[0]; o.lamp[5] *= a3.tintK[1]; o.lamp[6] *= a3.tintK[2]; }
      if (p.id === 'sera' && sc.duo.kit.whip) {   // PIECE 2 (S1): the ember of his whip lies on the side of her cloth that is towards him
        const h = sc.sim.hero, ex = h.x - p.x, ez = h.z - p.z, e2 = ex * ex + ez * ez; if (e2 < 90000) { const k = 1 - e2 / 90000, q = 0.55 * k, l = Math.sqrt(e2) + 1, L2 = o.lamp; L2[0] += (ex / l * 0.86 - L2[0]) * q; L2[1] += (0.2 - L2[1]) * q; L2[2] += (ez / l * 0.86 + 0.3 - L2[2]) * q; L2[4] += 0.46 * k; L2[5] += 0.24 * k; L2[6] += 0.08 * k; }
      }
      if (sc.host) sc.host.dir.light(p, o);   // STAGE
      o.rim = rim; o.flash = 0; o.dis = 0; o.alpha = cd2 > NEAR2 ? Math.max(0.05, 1 - (Math.sqrt(cd2) - FADE0) / 200) : 1; if (p.comes) o.alpha *= sc.host.dir.comp.k; if (p.gone > 0) o.alpha *= 1 - p.gone; if (sc.ult.on) { o.alpha *= sc.ult.behind(p.x, p.z); if (o.alpha < 0.02) continue; }   // STAGE: she who came along for a talk (stagecam.js _bring)
      a3.draw(cr, a3.place(p.x, p.y, p.z)); drawn++; if (p.sash !== null) { const dy = o.dye, r = o.rim[3]; o.dye = null; if (p.scene !== null) o.rim[3] = r * 0.2; cr.draw(p.sash, a3.rig.jm, a3.M, o); o.dye = dy; o.rim[3] = r; } if (p.train !== null && a3.anim.cur === p.sitC) cr.draw(p.train, null, a3.M, o); if (p.nap !== null && p.nap.cloth !== null) { const c = a3.anim.cur; if (c !== null && (c.name === p.nap.clip || c.name === p.nap.wake)) cr.draw(p.nap.cloth, null, a3.M, o); }
      if (this.hand.id !== null && this.hand.id === p.id && a3.anim.cur?.name === this.hand.clip) this._drawHeld(cr, a3, o);
    }
    if (this.hand.hero !== null && (this.hand.both !== null || this.hand.R !== null || this.hand.tool !== null) && sc.heroA.anim.cur?.name === this.hand.hero) this._drawHeld(cr, sc.heroA, sc.heroA.opt);   // (what he himself holds)
    this.drawn = drawn; this.culled = culled;
  }
}
