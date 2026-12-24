// v2g allyshow - HE WHO IS CALLED, as the scene sees him (piece 4, lane CALL; the rules' half: src/v2/play/ally.js, sim.ally). Bran falls the last metre out of a half sun of pale gold light in the floor, lands behind his
// shield, stands braced, takes the blows, and goes: he turns, walks two steps into the light and is gone.
//   new AllyShow(sc)     one a scene (sc.ally) · tick(pdt, dt) once a tick after the rules · floor(b, a) the light and the spot under him (after the decals) · draw(cr, m, a, rim) with the people · event(name, a, b) from the rules
//   sc.ally.body         { a3, vis } for the shadows · sc.ally.face = what the skill button and the wheel show (ui/wheel.js) and what the thumb has chosen (face.pick -> inp.callPick)
//   his body is loaded by itself as soon as he can be called; until it is there the light alone tells of him (the rules do not wait)
//   ?piece=4&callers=sera,bran in the page's address: both can be called whatever the story says (tests, pictures)
import { feel } from '../feel/index.js';
import { modelOf } from '../char3d/standins.js';
import { restOf, canCall, several, WHEEL, BRAN } from '../play/ally.js';
import { groundAt } from '../b/world.js';
import { pieceOf } from './piece.js';

const TEST = (() => { try { const q = new URLSearchParams(globalThis.location?.search ?? '').get('callers'); return q && pieceOf() >= 4 ? q.split(',').filter(Boolean) : null; } catch { return null; } })();
const DROP = 62, AFTER = 0.42, WALK = 118, LIT = 0.9;   // px he falls (a metre) · s the light stays after he has landed · px/s on his two steps
const GOLD = [1.25, 0.98, 0.52], RAYS = 7, UP = { u0: 0, v0: 0, u1: 1, v1: 1 }, RAY = { u0: 0, v0: 0, u1: 1, v1: 1 };
const P = new Float32Array(12), QC = new Float64Array(5);
const snd = (n, at, v = 1, p = 1) => { try { feel.play(n, at, v, p); } catch { /* no audio */ } };
const ease = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));

export class AllyShow {
  constructor(sc) {
    this.sc = sc; this.body = { a3: null, vis: false }; this.loading = false; this.model = modelOf('bran');
    this.st = ''; this.t = 0.5; this.t = 0; this.x = 0.5; this.y = 0.5; this.z = 0.5; this.px = 0.5; this.py = 0.5; this.pz = 0.5; this.al = 0.5; this.al = 0; this.glow = 0.5; this.glow = 0; this.wx = 0.5; this.wz = 0.5; this.act = 0.5; this.act = 0; this.cut = true; this.gx = 0.5; this.gz = 0.5; this.opened = false; this.landed = false; this.of = null;
    this.L = [{ x: 0.5, y: 0.5, z: 0.5, t: -1.5, life: 0.5, k: 0.5 }, { x: 0.5, y: 0.5, z: 0.5, t: -1.5, life: 0.5, k: 0.5 }]; this.nL = 0;   // the lights in the floor: where he comes, where he goes
    this.rim = [1, 0.8, 0.5, 0.5]; this.slow = false; this.sun = null; this.teach = ''; this.quiet = 0.5; this.want = null;
    this.face = { n: 0, ids: [], who: 0, other: -1, up: 0, left: 0, rest: new Float64Array(4), able: new Uint8Array(4), free: false, on: false, moved: false, choice: 0, pick: undefined, mirror: false };
    if (TEST !== null) { this.test = TEST; } else this.test = null;
  }
  // ───────── once a tick ─────────
  tick(pdt, dt) {
    const sc = this.sc, S = sc.sim; if (!S) return;
    if (this.test !== null && (S.callers.length !== this.test.length || this.of !== S)) { this.of = S; S.setCallers(this.test); }
    this._face(S); if (this.face.n === 0) { if (this.st !== '') this._end(); return; }
    const W = S.wheel, F = sc.fx ? sc.fx.feel : null;   // the world goes on slowly while the wheel is open
    if (W.on) { if (F !== null) F.slowMo(WHEEL.slow, 0.1); this.slow = true; } else if (this.slow) { this.slow = false; if (F !== null && F.slowScale === WHEEL.slow) { F.slowT = 0; F.slowScale = 1; } }
    const A = S.ally; if (A === undefined) return; this._load(); this._teach(dt);
    for (let i = 0; i < 2; i++) { const l = this.L[i]; if (l.t >= 0 && (l.t += pdt) > l.life) l.t = -1; }
    this.px = this.x; this.py = this.y; this.pz = this.z; if (this.st === '') return;
    this.t += pdt; const a = this.body.a3;
    if (this.st === 'fall') {
      const k = Math.min(1, this.t / BRAN.sign); this.x = this.px = A.nx; this.z = this.pz = A.nz; this.y = A.ny + DROP * (1 - k * k); this.al = Math.min(1, 0.15 + k * 1.4); this.wx = A.ndX; this.wz = A.ndZ; if (!A.sign && !A.on) { this._end(); return; }
      if (this.t > BRAN.sign + 0.3) { this._end(); return; }
    } else if (this.st === 'stand') {
      if (!A.on) { this._end(); return; } this.x = A.x; this.y = A.y; this.z = A.z; this.al = 1; this.wx = A.dirX; this.wz = A.dirZ; if (this.act > 0) { this.act -= pdt; if (this.act < 0.45 && a !== null && a.rig.hold && a.rig.hold.want === 'guard') a.rig.hold.want = 'plant'; if (this.act <= 0) this._pose('stand', 0.22); }
    } else {   // go: he turns to the side that is nearer to the picture's edge of light, walks, and thins out over the last two tenths
      const k = this.t / BRAN.out; if (k >= 1 || !A.on) { this._end(); return; }
      const v = WALK * ease((this.t - 0.08) / 0.12); this.x += this.gx * v * pdt; this.z += this.gz * v * pdt; this.wx = this.gx; this.wz = this.gz; this.al = 1 - ease((k - 0.5) / 0.5);
    }
    if (a === null) return; const q = 1 - Math.exp(-pdt * (this.st === 'go' ? 22 : 16)); let dx = a.dx + (this.wx - a.dx) * q, dz = a.dz + (this.wz - a.dz) * q; if (this.cut || dx * dx + dz * dz < 0.02) { if (this.cut) { dx = this.wx; dz = this.wz; } else { dx = -a.dz * 0.5 + this.wx * 0.5; dz = a.dx * 0.5 + this.wz * 0.5; } }
    const l = Math.sqrt(dx * dx + dz * dz) || 1; a.dx = dx / l; a.dz = dz / l; a.footY = this.y; if (this.body.vis || this.cut) a.anim.update(pdt); this.cut = false;
  }
  /** what the button and the wheel show */
  _face(S) {
    const f = this.face, pad = this.sc.state.pad.skill; if (!several(S)) { if (f.n !== 0) { f.n = 0; f.on = false; f.pick = undefined; pad.call = null; } return; }
    const C = S.chooser, W = S.wheel; if (f.ids !== C.list) { f.ids = C.list; f.up = Math.max(0, C.list.indexOf('sera')); f.left = C.n > 1 ? (f.up === 0 ? 1 : 0) : f.up; } f.n = C.n; f.who = C.who; f.other = C.n > 1 ? (C.who === f.up ? f.left : f.up) : -1; f.free = C.free;
    for (let i = 0; i < C.n; i++) { f.rest[i] = restOf(S, i); f.able[i] = canCall(S, i) ? 1 : 0; }
    f.on = W.on; f.moved = W.on && W.moved; f.choice = W.moved ? W.pick : W.def; pad.call = f;
    if (W.on && this.sc.game.input.mode !== 'touch') {   // the same key held, and an arrow
      const inp = this.sc.game.input, lf = inp.pressed('left'), rt = inp.pressed('right'), m = f.mirror; if (inp.pressed('up')) f.pick = f.up; else if (m ? rt : lf) f.pick = f.left; else if (lf || rt || inp.pressed('down')) f.pick = -1;
    } else if (!W.on && this.sc.game.input.mode !== 'touch') f.pick = undefined;
  }
  // ───────── his body ─────────
  _load() {
    const sc = this.sc, C = sc.cast, b = this.body, as = C?.assets.get(this.model); if (!C || !this.face.ids.includes('bran')) return;
    if (as !== undefined) { if (b.a3 === null || b.a3.asset !== as) { b.a3 = C.actor(this.model, null, {}); this.cut = true; if (this.st !== '') this._pose(this.st, 0); } return; }
    b.a3 = null; if (this.loading || !sc.ready || sc.xing || sc._go) return; this.loading = true;
    C.load([{ model: this.model }], [], { texCap: Math.min(512, sc.perf.texCap) }).then(() => { this.loading = false; }, (e) => { console.warn('[v2g] the called one has no body:', String(e?.message ?? e)); });   // (a load that failed is not tried again)
  }
  _pose(what, fade) {
    const a = this.body.a3; if (a === null) return; const c = a.asset.clips, H = a.rig.hold, n = (x, y) => (c[x] ? x : y); let k = 'idle', o = 1, t = 0, want = '';
    if (what === 'fall') { k = n('shield_plant', 'block'); t = 0.1; o = 0.5; want = 'plant'; }
    else if (what === 'land') { k = n('shield_plant', 'block'); t = 0.15; o = 1.1; want = 'plant'; }
    else if (what === 'stand') { k = n('shield_plant', 'block'); t = 0.6; o = 0.25; want = 'plant'; }
    else if (what === 'jolt') { k = n('block_hit', 'block'); want = 'guard'; o = 1.1; }
    else if (what === 'great') { k = n('shield_plant', 'block_hit'); t = 0.02; o = 0.7; want = 'guard'; }   // (up behind the raised shield, and down on its spikes again)
    else if (what === 'go') { k = n('walk', 'idle'); o = 1.25; t = 0.2; want = 'carry'; }
    if (H) H.want = want; if (a.anim.play(k, { fade, restart: true, speed: o })) { a.anim.t = t; if (fade === 0) { a.anim.update(0.001); a.rig.cut?.(); } }
  }
  _end() { this.st = ''; this.al = 0; this.act = 0; this.body.vis = false; this.cut = true; }
  _light(x, y, z, life, k) { const l = this.L[this.nL = 1 - this.nL]; l.x = x; l.y = y; l.z = z; l.t = 0; l.life = life; l.k = k; }
  // ───────── what the rules say ─────────
  event(name, A, w) {
    const sc = this.sc; if (name === 'wheel') { if (A === 'open') { snd('ui.open', null, 0.5); this.opened = true; sc.hud.lessonDone?.('first.wheel'); } else if (A === 'pick') snd('ui.move', null, 0.6); else if (A === 'cancel' || A === 'cut') snd('ui.close', null, 0.5); return; }
    if (typeof w !== 'string') return; const fx = sc.fx;
    if (w === 'sign') { this.st = 'fall'; this.t = 0; this.cut = true; this.x = this.px = A.nx; this.z = this.pz = A.nz; this.y = this.py = A.ny + DROP; this.al = 0.1; this._light(A.nx, A.ny, A.nz, BRAN.sign + AFTER, 1); const a = this.body.a3; if (a !== null) { a.dx = A.ndX; a.dz = A.ndZ; this._pose('fall', 0); } }
    else if (w === 'land') { this.st = 'stand'; this.t = 0; this.x = this.px = A.x; this.z = this.pz = A.z; this.y = A.y; this.act = 0.55; this._pose('land', 0.03); sc._fxp('move.land', A.x + A.dirX * 16, A.y, A.z + A.dirZ * 16, A.dirX, A.dirZ, 1.5, true); snd('move.land_heavy', A, 0.9, 0.95); snd('bell.strike', A, 0.75, 0.62); snd('knell.small', A, 0.4, 0.5); this.landed = true; }
    else if (w === 'jolt' || w === 'shot' || w === 'haul') { this.act = 0.42; this._pose('jolt', 0.04); snd('hit.guard', A, 0.8, 0.82); }
    else if (w === 'great') { this.act = 0.75; this._pose('great', 0.05); snd('hit.guard', A, 1, 0.7); snd('bell.blow', A, 0.7, 0.72); if (fx) fx.feel.addTrauma(0.16); this._light(A.x + A.dirX * 20, A.y, A.z + A.dirZ * 20, 0.46, 1.8); sc._fxp('move.land', A.x + A.dirX * 22, A.y, A.z + A.dirZ * 22, A.dirX, A.dirZ, 1.6, true); }
    else if (w === 'relief') this.act = 0.8;
    else if (w === 'go') { if (this.st !== 'stand') return; this.st = 'go'; this.t = 0; this.act = 0; const h = sc.sim.hero, dx = A.x - h.x, dz = A.z - h.z; let s = -A.dirZ * dx + A.dirX * dz >= 0 ? 1 : -1, gx = -A.dirZ * s, gz = A.dirX * s; if (!this._free(A.x + gx * 52, A.y, A.z + gz * 52)) { gx = -gx; gz = -gz; if (!this._free(A.x + gx * 52, A.y, A.z + gz * 52)) { gx *= 0.2; gz *= 0.2; } } this.gx = gx; this.gz = gz; this._light(A.x + gx * 40, A.y, A.z + gz * 40, 0.62, 0.72); this._pose('go', 0.1); snd('foley.gear', A, 0.9, 0.9); }
    else if (w === 'gone' && this.st === 'go') this._end();
  }
  /** may he walk there? the same floor, nothing solid */
  _free(x, y, z) { const g = groundAt(this.sc.W, x, z, y + 40), B = this.sc.W.boxes; if (!(Math.abs(g - y) < 8)) return false; for (let i = 0; i < B.length; i++) { const b = B[i]; if (b.solid && !b.walk && b.actor !== '_ally' && x + 14 > b.x0 && x - 14 < b.x1 && z + 14 > b.z0 && z - 14 < b.z1 && y + 60 > b.y0 && y + 6 < b.y1) return false; } return true; }
  /** the first time: what he does, in one sentence; and when both can be called: how one chooses. Each once a game (model.first, kept in the save), in a quiet moment */
  _teach(dt) {
    const sc = this.sc, H = sc.host, M = H?.model; if (!M || !M.first || !sc.hud.lesson) return; const F = M.first; if (F.wheel && F.bran) return;
    if (this.opened) F.wheel = true; if ((this.quiet -= dt) > 0) return; this.quiet = 0.4; if (sc.hud.lessonOn?.() || H.st.busy || H.locks() || sc.hud.modal || sc.state.cross || !sc.ready || sc.sim.hero.dead) return;
    if (this.landed && !F.bran) { F.bran = true; const s = '브란이 방패를 들고 내려와 4초 동안 앞을 막아 줍니다.'; H.note('notice', s); sc.hud.lesson(s, { id: 'first.bran', label: '브란', action: 'skill1' }); sc.hud.lessonDone('first.bran'); }
    else if (!F.wheel && this.face.n > 1 && this.st === '') { F.wheel = true; const s = '단추를 길게 누르면 부를 사람을 고를 수 있습니다.'; H.note('notice', s); sc.hud.lesson(s, { id: 'first.wheel', label: '부르기', action: 'skill1' }); }
  }
  // ───────── the picture ─────────
  /** on the floor, under every body: the half sun of pale gold light, and the dark spot under his feet */
  floor(b, a) {
    const g = this.sc.spr?.glow; if (!g) return; const L = this.L, mu = (g.u0 + g.u1) / 2, mv = (g.v0 + g.v1) / 2;
    if (this.st !== '' && this.body.a3 !== null) { const x = this.px + (this.x - this.px) * a, y = this.py + (this.y - this.py) * a, z = this.pz + (this.z - this.pz) * a, A = this.sc.sim.ally, gy = this.st === 'fall' ? A.ny : A.y, up = 1 - Math.min(1, Math.max(0, y - gy) / 90), w = 20 + 12 * up; QC[0] = QC[1] = QC[2] = 0; QC[3] = 0.9 * this.al * up; QC[4] = 1; this._quad(b, x - w, gy + 0.9, z - w * 0.62, x + w, z + w * 0.62, this.sc.spr.blob, 1); }
    for (let i = 0; i < 2; i++) {
      const l = L[i]; if (l.t < 0) continue; const u = l.t / l.life, on = Math.min(1, l.t / 0.05), k = on * (1 - ease((u - 0.3) / 0.7)), r = 66 * l.k * (0.72 + 0.28 * on + 0.2 * u), y = l.y + 1.2;
      QC[0] = GOLD[0]; QC[1] = GOLD[1]; QC[2] = GOLD[2]; QC[4] = 1;
      UP.u0 = g.u0; UP.u1 = g.u1; UP.v0 = g.v0; UP.v1 = mv; QC[3] = 0.85 * k; this._quad(b, l.x - r, y, l.z - 6, l.x + r, l.z - 6 + r * 1.05, UP);   // the disc, cut off by its horizon
      UP.v0 = mv - 0.004; UP.v1 = mv + 0.004; QC[3] = 0.9 * k; this._quad(b, l.x - r * 1.15, y, l.z - 9, l.x + r * 1.15, l.z - 5, UP);   // the line it stands on
      RAY.u0 = mu; RAY.u1 = g.u1; RAY.v0 = mv - 0.012; RAY.v1 = mv + 0.012; QC[3] = 0.8 * k;
      for (let j = 0; j < RAYS; j++) { const an = (j + 0.5) * Math.PI / RAYS, c = Math.cos(an), s = Math.sin(an), r0 = r * 0.5, r1 = r * (j % 2 ? 1.75 : 1.4), w = 1.9 * l.k + 2.2; P[0] = l.x + c * r0 + s * w; P[1] = y; P[2] = l.z - 6 + s * r0 - c * w; P[3] = l.x + c * r1 + s * w * 0.3; P[4] = y; P[5] = l.z - 6 + s * r1 - c * w * 0.3; P[6] = l.x + c * r1 - s * w * 0.3; P[7] = y; P[8] = l.z - 6 + s * r1 + c * w * 0.3; P[9] = l.x + c * r0 - s * w; P[10] = y; P[11] = l.z - 6 + s * r0 + c * w; b.quadC(P, RAY, QC, 0, 0, 4); }
    }
  }
  _quad(b, x0, y, z0, x1, z1, uv, mode = 0) { P[0] = x0; P[1] = y; P[2] = z0; P[3] = x1; P[4] = y; P[5] = z0; P[6] = x1; P[7] = y; P[8] = z1; P[9] = x0; P[10] = y; P[11] = z1; b.quadC(P, uv, QC, mode, 0, 4); }
  /** with the people */
  draw(cr, m, a, rim) {
    const b = this.body, a3 = b.a3; b.vis = false; if (this.st === '' || a3 === null || this.al < 0.02) return; const sc = this.sc, x = this.px + (this.x - this.px) * a, y = this.py + (this.y - this.py) * a, z = this.pz + (this.z - this.pz) * a; if (!sc._seen(m, x, y, z, a3.height)) return; b.vis = true;
    const o = a3.opt; sc._bodyTint(x, y + 50, z, o); o.tint[0] *= LIT; o.tint[1] *= LIT; o.tint[2] *= LIT; const g = this.st === 'fall' ? 1 : this.st === 'stand' ? Math.max(0, 1 - this.t / 0.5) : ease(this.t / 0.3), R = this.rim; for (let i = 0; i < 4; i++) R[i] = rim[i] + ((i < 3 ? GOLD[i] * 1.2 : 0.75) - rim[i]) * g;
    o.rim = R; o.flash = 0; o.dis = 0; o.alpha = this.al * (sc.ult.on ? sc.ult.behind(x, z) : 1); if (o.alpha < 0.02) return; a3.draw(cr, a3.place(x, y, z));
  }
  info() { return { st: this.st, t: this.t, x: this.x, y: this.y, z: this.z, clip: this.body.a3?.anim.cur?.name ?? null, body: this.body.a3?.asset.id ?? null, seen: this.body.vis, loading: this.loading }; }
}
