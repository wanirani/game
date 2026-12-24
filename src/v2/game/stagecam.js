// v2g stage camera — the director of every dialogue and of the great moments (docs/v2/ENGINE_API.md 8; tools/v2/workflows/up3d/stage.txt).
//   - nobody writes a shot for a line: when a page opens (storyhost.js showDialog -> line) the director looks who speaks to whom, lets them turn to each other and
//     stand a good step apart, and searches a place for the camera: first both of them from the side the play camera is on, then over the listener's shoulder or near
//     the speaker, sizes in turn, never within 2.5 s of the last cut, never for a very short page
//   - a place is good when nothing of the world stands in it or between it and the faces (the area's own boxes and a ray), nobody else walks through the picture, and it
//     looks north (the world and the sky are built to be seen from the south). No place free: the section's own picture stays, as it always was
//   - the speaker's head stands in the upper third, above the dialogue box; the picture moves in by a few percent while a page is read
//   - the films (FILMS): the great moments as a few moving pictures each, over the `camera` steps of the story; one touch ends one
//   - at the end the picture goes back to the play camera in half a second
// The scene calls: tick (storyhost.js tick), take / give (index.js _camera), light (a body's light), hud (index.js render). Nothing is allocated per frame.
import { groundAt, sectionAt } from '../b/world.js';
import { shake as shakeSetting } from '../title/settings.js';
import { input } from '../../core/input.js';
import { FILMS } from './films.js';
import { PAGES, TO, lastPlace } from './films2.js';   // PIECE 2: talks whose pictures are set by hand, page by page
import { FONTS } from '../ui/draw.js';
import { activeSlot } from './saveslots.js';
import { sampleClip } from './anim.js';
import { qmul, qeuler } from '../char3d/skel.js';
import { seatOf } from '../char3d/seats.js';
import { Rope, pullOf } from './rope.js';   // somebody at a table: hips on the bench, soles on the floor, hands on the board
import { Sight } from './sight.js';   // what really stands before the people: bars, beams, wall tops
import { KINDS } from '../play/enemies.js';   // PIECE 2: which names are bosses

const FOCAL = 880, MIN_CUT = 2.5, RELEASE = 0.5, D2R = Math.PI / 180;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), wrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
/** a joint bent back (degrees < 0: the face comes up) over what the clip says */
const lift = (q, deg) => { const a = deg * D2R / 2, s = Math.sin(a), c = Math.cos(a), x = q[0], y = q[1], z = q[2], w = q[3]; q[0] = c * x + s * w; q[1] = c * y - s * z; q[2] = c * z + s * y; q[3] = c * w - s * x; };
const ease = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
// how each one speaks (clips of the shared library, the first the model has): the hands of the first page, of the next …
const TALK = { marta: ['talk3', 'talk1'], alberto: ['talk2', 'talk1'], elise: ['talk1', 'talk2'], lotte: ['talk1', 'talk2'], sera: ['talk2', 'talk1'], hadwin: ['talk2'], hadwin1: ['talk2', 'talk1'], edmund: ['talk2', 'talk1'], rook: ['talk1', 'talk2'], keeper: ['talk2'], kael: ['talk1'],
  agnes: ['talk1', 'talk2'], nun: ['talk1', 'talk2'], sister_ward: ['talk2', 'talk1'], nun_young: ['talk2', 'talk1'], camilla: ['idle'], sera2: ['talk1', 'talk3'] };   // PIECE 2 (CAST): each has her own talk1 / talk2 in char3d/clips2.js: Agnes sets things straight, the youngest holds the knot, Camilla does not move
const FAR_A = [62, 44, 80, 98, 26, 116, 134], FAR_K = [1.7, 1.95, 2.25, 1.45], FAR_UP = [22, 60, 96], NEAR_K = [1, 0.86, 1.2, 1.45], NEAR_UP = [3, 22];
const SIDE2 = [72, 60, 86, 100, 46], SIDE1 = [72, 60, 86, 100, 46, 114, 130, 146];   // (alone and looking north, away from every camera: over his shoulder, at what he looks at)
const LOOKS = 16, LEAN = 1.2, MET = 'bn.v2.met';   // MET: which kinds of enemy each place has shown already (its own key: the save itself is not touched)

class Body {   // one who takes part: the hero, a person, the queen
  constructor() { this.k = ''; this.id = ''; this.p = null; this.e = null; this.a3 = null; this.x = 0.5; this.y = 0.5; this.z = 0.5; this.hy = 0.5; this.r = 16.5; }
}

export class StageCam {
  constructor(host) {
    this.host = host; this.sc = host.sc;
    this.backs = [];           // every way back to the play camera so far: [place, what stood on it]
    this.mode = '';            // '' play camera · 'talk' a dialogue · 'film' a great moment · 'back' on the way back
    this.next = null; this.d = null;
    this.S = null; this.L = null; this.cast = [];
    this.W = null; this.box = new Float32Array(0); this.boxN = 0;
    this.N = { px: 0.5, py: 0.5, pz: 0.5, fx: 0.5, fy: 0.5, fz: 0.5, tx: 0.5, tz: 0.5, on: false };   // the play camera's own state while the director holds the picture
    this.E = new Float64Array(14);      // the shot: eye x y z, look direction x y z, push (share of the way to the face), face x y z, the face's distance, tx tz are the face's
    this.O = new Float64Array(6);       // the picture of the last tick (eye, direction): where the way back begins
    this.T = new Float64Array(14);      // the candidate under test ([11] = where the picture begins: dir.near)
    this.sight = new Sight(host.sc); this.CL = new Float64Array(13 * 260); this.cn = 0;      // the places that could be, dearest last looked at (_search)
    this.shotT = 0.5; this.lineT = 0.5; this.cutT = 9.5; this.gone = 0.5; this.backT = 0.5; this.bar = 0.001; this.hudK = 1.001; this.drift = new Float64Array(3);
    this.kind = ''; this.cut = false; this.pend = false; this.free = false; this.nCut = 0; this.sinceTwo = 0; this.nx = 0; this.nz = -1; this.len = 0.5;
    this.keyOf = null; this.log = [];   // log: every page's picture (tools read it)
    this.boxTop = 0.76; this.boxKnown = false; this.cardT = 0.001; this.off = false;
    this.film = null; this.filmT = 0.5; this.seg = 0; this.skipT = 0.001;
    this.X = { on: false, k: 1, back: false, turn: 0, year: 0, from: 'now', to: 'now', beat: 0, no: 0 };
    this.N1 = { t: '', s: '', k: 9.5, len: 0.5 };
    this.LN = { e: null, t: 0.5, hp: 0.5, h: 0.5, on: false }; this.met = null; this.metOf = -1; this.lookT = 1.5; this.tore = null;
    this.set = null; this.setKey = ''; this.sh = null;      // PIECE 2: the talk whose pictures are set (films2.js PAGES) and the one that is up
    this.seat = { on: false, clip: '', k: 0.001, x: 0.5, y: 0.5, z: 0.5, dx: 0.001, dz: 0.001 };      // he sits: where his body is drawn, k = 1 .. 0 while he gets up (his place in the rules stays where he stood)
    this.comp = { p: null, k: 1.0001, x: 0.5, y: 0.5, z: 0.5, dx: 0.001, dz: 0.001, solid: true };      // she who came along for a talk
    this.sat = [];      // the people who sit for this scene
    this.pn = { e: null, x: 0.5, z: 0.5, dx: 0.001, dz: 0.001 };
    this.stays = false; this.line3 = null;   // PIECE 4 (films4b.js chain_takes): the picture stays between the last word and the hand that lets go, until the story calls the camera away · the three men in one line (threeline.js)
    this.held = { e: null, a3: null, x: 0.5, z: 0.5, dx: 0.001, dz: 0.001, up: 0.001, t: 0.5 };      // a boss that has been sent stays until her last word is said
    this.hush = 1.001;      // the beams of her mirrors and what they lay on the floor: turned down while anybody speaks (nightfx.js)
    this._undo = null;     // what a set picture changed in the world (a figure in a glass): put back when the talk lets go (see `undo` below)
    this.ham = 0;      // PIECE 4: whose hands the old hammer is in on this page, ahead of the story: 1 Bran's, -1 not his (people.js _hammer)
    this.actT = 0.5; this.nodT = 0.5; this.lines = 0; this.heroClips = null; this.look = 0.5;
  }
  get on() { return this.mode !== ''; }
  /** where the picture begins (depth): 60, or just behind a thing that would stand between the camera and the two of a talk (sight.js) */
  get near() { if (this.mode === 'talk' && this.free) return this.sh === null ? this.E[11] : this.sh[4]?.near ?? 60; if (this.mode === 'film') return this.film.G[this.seg][5]?.near ?? 60; return 60; }
  /** the area changed, a new game, a fall: the play camera has the picture at once */
  drop() {
    this.getUp(); this.free3();
    if (this.N.on) { this.N.on = false; this.sc.cam.snap = true; }
    this.LN.on = false; this.LN.e = null; this._filmEnd(); this._letGo(); this.mode = ''; this.next = null; this.d = null; this.pend = false;
  }
  // ───────── what the story says ─────────
  /** a page is shown (storyhost.js showDialog) */
  line(d) { this.next = d; }
  /** a card or a banner is up: the HUD's pieces for it stay on the picture */
  card(sec) { if (sec > this.cardT) this.cardT = sec; }
  // ───────── per tick (before the camera of this tick) ─────────
  tick(dt) {
    const sc = this.sc, H = this.host;
    if (this.cardT > 0) this.cardT -= dt; if (this.held.e !== null) this._hold(dt); this._seatTick(dt); if (this.comp.p !== null) this._compTick(dt);
    if (!sc.ready || !sc.sim || !sc.W) return;
    if (this.W !== sc.W) { this.drop2(); this._world(sc.W); }
    const talk = sc.hud?.modal === 'dialog' || (sc.ui && !!sc.ui.dialog);
    if (this.film !== null) this._filmTick(dt, talk);
    if (this.LN.on) this._leanTick(dt, talk); else if (this.mode === '' && !talk && !this.off && (this.lookT -= dt) <= 0) { this.lookT = 0.2; this._firstSight(); }
    if (sc.ch?.tear && this.tore !== sc.ch.tear.e) this._tear(sc.ch.tear); else if (this.tore && !sc.ch?.tear) this.tore = null;
    this.N1.k += dt; this.cutT += dt; this.shotT += dt; this.lineT += dt; if (this.mode === 'talk' && this.N1.mid === true && this.N1.k < this.N1.len - 0.25) this.N1.k = this.N1.len - 0.25;   // (the name of a foe seen for the first time goes when somebody begins to speak: it hung in the talk's picture over nobody)
    if (this.next && talk && !this.off) { const d = this.next; this.next = null; try { this._line(d); } catch (e) { this._fail(e); } }
    else if (!talk) this.next = null;
    if (this.mode === 'talk') {
      if (talk) {
        this.gone = 0;
        if (this.pend && this.cutT >= MIN_CUT && this.d && this.lineT < 1.6 + this.len / 22) { this.pend = false; try { this._cut(this._want()); } catch (e) { this._fail(e); } }
        this._bodies(dt);
      } else if (this.stays && H.st.busy) { this.gone = 0; this._bodies(dt); if (this.line3 !== null && !H.grip?.st) this.line3.tick(dt); }   // PIECE 4: held
      else { this.gone += dt; if (this.gone > 0.05 && (H.shot !== null || !H.st.busy || this.gone > 0.4)) this._release(H.shot !== null && H.shotLock); }
    }
    this.hush += ((this.mode === 'talk' ? 0.36 : this.mode === 'film' ? this.film?.G[this.seg][5]?.hush ?? 0.6 : 1) - this.hush) * (1 - Math.exp(-dt * 5)); if (this.hush > 0.995) this.hush = 1;
    const t = this.mode === 'talk' || this.mode === 'film' ? 1 : this.LN.on && this.LN.t < LEAN - 0.35 ? 0.55 : 0, k = 1 - Math.exp(-dt * (t ? 9 : 7));
    this.bar += (t - this.bar) * k; if (this.bar < 0.004) this.bar = 0; this.hudK += ((t === 1 ? 0 : 1) - this.hudK) * (1 - Math.exp(-dt * 12)); if (this.hudK < 0.01) this.hudK = 0; else if (this.hudK > 0.99) this.hudK = 1;
  }
  // ───────── the first sight of a kind of enemy ─────────
  _met() {
    const s = activeSlot(); if (this.met && this.metOf === s) return this.met; let o = null; try { o = JSON.parse(localStorage.getItem(MET) ?? 'null'); } catch { o = null; }
    this.metOf = s; this.met = new Set(Array.isArray(o?.[s]) ? o[s] : []); return this.met;
  }
  _keep() { try { let o = null; try { o = JSON.parse(localStorage.getItem(MET) ?? 'null'); } catch { o = null; } if (!o || typeof o !== 'object' || Array.isArray(o)) o = {}; o[this.metOf] = [...this.met]; localStorage.setItem(MET, JSON.stringify(o)); } catch { /* private mode: once per visit */ } }
  /** a new game in this place (storyhost.js reset) */
  forget() { this._met().clear(); this._keep(); }
  _calm(h) { return !h.dead && h.hurtT <= 0 && h.ifr <= 0 && h.onGround && !h.move && !h.act && !h.charging && h.dashT <= 0; }
  _firstSight() {
    const sc = this.sc, h = sc.sim.hero, E = sc.sim.enemies, g = sc.game, H = this.host; if (sc.area?.test || !(shakeSetting(g) > 0) || sc.xing || sc._go || sc.fadeA > 0.01 || H.st.busy || H.locks() || H.shot !== null || sc.ch?.tear || !this._calm(h)) return;
    const M = this._met(), c = sc.cam, F = FOCAL * (1 + Math.max(0, g.viewH - 540) / 540 * 0.3), l = Math.sqrt(c.fx * c.fx + c.fz * c.fz) || 1; let best = null, bd = 620;
    for (let i = 0; i < E.length; i++) {
      const e = E[i], d = Math.hypot(e.x - h.x, e.z - h.z);
      if (d < 210 && !e.dead && e.active) return;   // one is at his throat already: no time for a look
      if (d >= bd || e.dead || e.def?.boss || e.buried || !e._a3 || !(e.alpha > 0.5) || M.has(e.kind)) continue;
      const dx = e.x - c.px, dy = e.y + 60 - c.py, dz = e.z - c.pz, w = dx * c.fx + dy * c.fy + dz * c.fz; if (w < 200) continue; const sx = (dx * c.fz - dz * c.fx) / l * F / w; if (Math.abs(sx) > g.viewW * 0.4 || Math.abs((dy * l - (dx * c.fx + dz * c.fz) * c.fy / l) * F / w) > g.viewH * 0.42) continue;   // (above or below the picture: not seen yet - the bats under the tower's roof)
      best = e; bd = d;
    }
    if (!best || sc.hud.stats?.().bannerShown) return;   // (the name of the place is read first)
    M.add(best.kind); this._keep(); const L = this.LN; L.e = best; L.h = best._a3.height; L.t = 0; L.hp = h.hp; L.on = true; const T = this.host.STORY.TEXT?.boss?.[best.kind]; this.name(T?.name ?? best.def.name, T?.sub ?? '', LEAN + 0.5, true);
    if (this.log.length < 3000) this.log.push([sc.area?.id ?? '', 'sight', 0, best.kind, best.def.name, Math.round(bd) + ' px']);
  }
  _leanTick(dt, talk) {
    const L = this.LN, h = this.sc.sim.hero; L.t += dt; if (L.t >= LEAN || L.e.dead || !L.e._a3 || talk || this.mode === 'talk' || this.mode === 'film') { L.on = false; L.e = null; if (this.mode === '') this.N.on = false; return; }
    if (L.t < LEAN - 0.3 && (h.hp < L.hp || h.hurtT > 0)) L.t = LEAN - 0.3;   // he is struck: back at once
  }
  _lean(c) {
    const L = this.LN, N = this.N; N.px = c.px; N.py = c.py; N.pz = c.pz; N.fx = c.fx; N.fy = c.fy; N.fz = c.fz; N.tx = c.tx; N.tz = c.tz; N.on = true;
    const e = L.e, k = ease(L.t / 0.38) * (1 - ease((L.t - (LEAN - 0.4)) / 0.4)), dx = e.x - c.px, dy = e.y + L.h * 0.55 - c.py, dz = e.z - c.pz, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1, go = Math.min(d * 0.3, Math.max(0, d - 330)) * k, q = 0.62 * k;
    c.px += dx / d * go; c.py += dy / d * go * 0.8; c.pz += dz / d * go; this._dir(c, c.fx + (dx / d - c.fx) * q, c.fy + (dy / d - c.fy) * q, c.fz + (dz / d - c.fz) * q);
  }
  /** she tears through the hall's bell into the other night (chapter.js _tear, 0.9 s and the slowed clock): two pictures of it; the story's own film goes on from there */
  _tear(T) {
    this.tore = T.e; if (this.mode === 'talk') return; const q = T.e, bx = T.x1, bz = T.z1, sec = sectionAt(this.sc.W, bx, bz), ex = (x) => sec ? Math.max(sec.x0 + 90, Math.min(sec.x1 - 90, x)) : x;   // VERIFY3: the eye stays inside the hall (she was struck beside the west wall: half the picture was the end of a pillar and the black behind it)
    this.play('tear', () => [
      [0.46, [ex(q.x - 40), 120, q.z - 330], [ex(q.x - 24), 116, q.z - 290], [q.x, 120, q.z], [q.x + (bx - q.x) * 0.25, 116, q.z + (bz - q.z) * 0.25]],
      [0.7, [ex(bx - 330), 150, bz - 330], [ex(bx - 300), 138, bz - 292], [bx - 30, 84, bz], [bx - 10, 92, bz]]]);
  }
  // ───────── films (films.js) ─────────
  /** a `camera` step of the story begins (storyhost.js api.camera) -> how long its film runs, 0 = it has none (the old rig has the picture) */
  shot(name, sec) {
    if (this.sc.W && this.W !== this.sc.W) { this.drop2(); this._world(this.sc.W); }   // (a film that begins with the area: before the first tick in it)
    const F = this.off || !name ? null : FILMS[name + ':' + sec] ?? FILMS[name]; if (F) { const n = this.play(name, F); if (n > 0) return n; }
    const up = !name && (this.seat.on || this.sat.length > 0); if (up) this.getUp();   // (they get up under a cut)
    if (this.film !== null || (name && this.mode !== '') || (up && this.mode !== '') || (!name && this.stays && this.mode === 'talk')) this._release((!!name && sec > 0) || up);
    return 0;
  }
  /** make(dir, hero) -> [[seconds, eye from, eye to, look from, look to, { on, per, end, mist }], …]: moving pictures, one after the other; the last one goes on, slower and slower, until the story takes the picture away or somebody with a body speaks */
  play(name, make) {
    let G = null; try { G = make(this, this.sc.sim?.hero ?? null); } catch (e) { console.warn('[v2g] film ' + name + ' could not be made:', String(e?.message ?? e)); }
    if (!G || !G.length || !this.sc.sim) return 0; const was = this.N.on; if (this.film !== null) this._filmEnd(); this._letGo(); if (was) this.N.on = true;
    let n = 0; for (const s of G) n += s[0]; this.film = { name, G, len: n, held: false }; this.seg = 0; this.filmT = 0; this.filmA = 0; this.mode = 'film'; this.free = true; this.cut = true; this.gone = 0; this.skipT = -1; this._segOn(0); this._geom();
    if (this.log.length < 3000) this.log.push([this.sc.area?.id ?? '', 'film', 0, name, G.length + ' pictures', n.toFixed(1) + ' s']);
    return n;
  }
  _segOn(i) { const o = this.film.G[i][5]; if (o && o.on) { try { o.on(this); } catch { /* an effect */ } } }
  _filmTick(dt, talk) {
    const f = this.film, G = f.G, H = this.host;
    if (this.skipT >= 0) { this.skipT = -1; f.held = true; this.filmA = f.len; if (this.N1.k < this.N1.len - 0.3) this.N1.k = this.N1.len - 0.3; this._fin(f); const o = G[this.seg][5]; if (o && o.end) o.end(this); if (H.shotLock && H.shotT > 0) H._shotEnd(); return; }
    this.filmT += dt; this.filmA += dt;
    while (this.seg < G.length - 1 && this.filmT >= G[this.seg][0]) { this.filmT -= G[this.seg][0]; const o = G[this.seg][5]; if (o && o.end) o.end(this); this.seg++; this.cut = true; this._segOn(this.seg); if (this.seg === G.length - 1) this._fin(f); }
    const o = G[this.seg][5]; this._heroClip(o?.hero ?? ''); if (o && o.act) for (const id in o.act) { const p = this.sc.people.byId(id); if (p && p.on && p.a3.asset.clips[o.act[id]]) p.act = o.act[id]; }
    if (o && o.per) o.per(this, Math.min(1, this.filmT / G[this.seg][0]), dt);
    if (H.shotLock && this.filmA > 0.4 && (input.pointer.tapped || input.pressed('attack') || input.pressed('confirm') || input.pressed('jump'))) this.skipT = 0;   // one touch: the film is over (in the next tick: the touch that ended it does not turn the first page as well)
    if (talk) this.gone = 0; else if (!H.shotLock && this.filmA >= f.len) { this.gone += dt; if (this.gone > 0.05 && (H.shot === null || !H.st.busy) && !this.sc.xing && !this.sc.cx?.on && !(this.stays && H.st.busy)) this._release(false); }
  }
  _fin(f) { const F = f.G.fin; if (F) { f.G.fin = null; try { F(); } catch { /* */ } } }
  /** PIECE 4: a foe of the area (by kind) does `clip` over and over as long as this film is up (films4.js: the captain at the anvil) */
  shows(kind, clip) { const E = this.sc.sim?.enemies ?? []; for (let i = 0; i < E.length; i++) { const a = E[i]._a3; if (E[i].kind === kind && !E[i].dead && a && a.asset.clips[clip]) { a.show = clip; this.shown3 = a; return; } } }
  _filmEnd() { const f = this.film; if (!f) return; this.film = null; if (this.shown3) { this.shown3.show = null; this.shown3 = null; } this._fin(f); const o = f.G[this.seg]?.[5]; if (o && o.end) { try { o.end(this); } catch { /* */ } } }
  /** the queen, whatever state she is in */
  /** PIECE 2 (after the rules' tick, while they hold): the bride waits where she stands as long as a film or a talk is up - the rules let a boss come on while the story speaks, and she walked out of her own picture. pn.dx, pn.dz = where she looks (a film may set it) */
  pin() {
    const q = this.pn, e = this.mode === 'film' || this.mode === 'talk' ? this.boss() : null; if (e === null || e.kid !== 'elsebeth' || e.dead || !e.active || (e.state !== 'chase' && e.state !== 'age')) { q.e = null; return; }
    if (q.e !== e) { q.e = e; q.x = e.x; q.z = e.z; q.dx = e.dirX; q.dz = e.dirZ; }
    e.x = q.x; e.z = q.z; e.dirX = q.dx; e.dirZ = q.dz; if (e.anim === 'walk') e.anim = 'idle';
  }
  boss() { const E = this.sc.sim?.enemies ?? []; let q = null; for (let i = 0; i < E.length; i++) if (E[i].def?.boss) { if (!E[i].dead && E[i].state !== 'dead') return E[i]; q ??= E[i]; } return q; }   // (whoever is the boss of the room; the one on her feet before one that is sent)
  /** a name on the picture */
  name(t, sub, sec, mid = false) { const n = this.N1; n.mid = mid; n.t = String(t ?? ''); n.s = String(sub ?? ''); n.k = 0; n.len = sec; }
  drop2() { this.N.on = false; this._filmEnd(); this._letGo(); this.mode = ''; this.pend = false; this.d = null; this.LN.on = false; this.LN.e = null; this.tore = null; }
  _fail(e) { this.LN.on = false; this.LN.e = null; this.N.on = false; if (!this._err) { this._err = true; console.error('[v2g] stage camera failed (the play camera goes on):', e); } this.off = true; this.drop(); }
  /** the story lets the picture go: half a second back (hard = a cut, a shot of the story follows) */
  _release(hard) {
    this._filmEnd(); const free = this.free; this._letGo();
    if (hard || !free || !this.N.on) { if (this.N.on) { this.N.on = false; this.sc.cam.snap = true; } this.mode = ''; return; }
    const why = this._through(); if (this.backs.length < 400) this.backs.push([this.sc.area?.id ?? '', why]); if (why !== '') { this.N.on = false; this.sc.cam.snap = true; this.mode = ''; return; }
    this.mode = 'back'; this.backT = 0;
  }
  /** what stands on the straight way from the picture that is up to the play camera ('' = nothing): then it is a cut, not a flight (12-24: the forge's fire filled the picture on the way back) */
  _through() {
    const O = this.O, N = this.N, sc = this.sc, dx = N.px - O[0], dy = N.py - O[1], dz = N.pz - O[2], l2 = dx * dx + dy * dy + dz * dz || 1; if (this._ray(O[0], O[1], O[2], N.px, N.py, N.pz)) return 'wall';
    const near = (x, y, z, r) => { const t = clamp(((x - O[0]) * dx + (y - O[1]) * dy + (z - O[2]) * dz) / l2, 0, 1), a = O[0] + dx * t - x, b = O[1] + dy * t - y, c = O[2] + dz * t - z; return a * a + b * b + c * c < r * r; };
    for (const q of sc.area?.anchors ?? []) if (q.kind === 'fire' && near(q.x, (q.y ?? 0) + 46 * (q.size ?? 1), q.z, 40 + 52 * (q.size ?? 1))) return 'fire';
    for (const p of sc.people.list) if (p.on && near(p.x, (p.y ?? 0) + 92, p.z, 34)) return 'person'; const h = sc.sim.hero; return near(h.x, h.y + 92, h.z, 34) ? 'hero' : '';
  }
  /** the halo of a lamp is drawn over what stands near it (index.js _glows): while a talk's picture is up the lamps around the speaker burn with a smaller one. k = 1: as they were */
  _halos(S, k) {
    const GL = this.GL, G = this.glow; if (!GL || (S === null && !this.dimN)) return; let n = 0;
    for (let i = 0; i < GL.length; i++) { const r = G[i * 4 + 3], dx = S ? G[i * 4] - S.x : 0, dz = S ? G[i * 4 + 2] - S.z : 0, near = S ? dx * dx + dz * dz < 160000 : GL[i].r < r - 0.01; if (near && k < 1) { GL[i].r = r * k; n++; } else if (GL[i].r !== r) GL[i].r = r; }
    this.dimN = n;
  }
  /** `d.undo = f`: what a picture has changed is put back when the talk lets go. Two pictures of one scene (a film and the talk right behind it, two people sent away) each keep theirs: the last one first */
  get undo() { return this._undo; }
  set undo(f) { const U = this._undo; this._undo = f === null || U === null || U === f ? f : (d) => { try { f(d); } finally { U(d); } }; }
  _letGo() {
    if (this.dimN) this._halos(null, 1);
    const L = this.sc.people?.list ?? []; for (let i = 0; i < L.length; i++) { const p = L[i]; p.act = null; p.face = null; p.eye = null; }
    const ha = this.sc.heroA; if (ha && ha.anim.clips !== ha.asset.clips) ha.anim.clips = ha.asset.clips;
    this.S = null; this.L = null; this.cast.length = 0; this.free = false; this.d = null; this.sh = null; this.set = null; this.setKey = ''; const U = this.undo; if (U !== null) { this.undo = null; try { U(this); } catch { /* a picture in a glass */ } }
  }
  // ───────── who speaks to whom ─────────
  _body(id) {
    const sc = this.sc, h = sc.sim.hero; let b = null;
    if (id === sc.heroId) { b = new Body(); b.k = 'hero'; b.a3 = sc.heroA; }
    else if (KINDS[id]?.boss) { const E = sc.sim.enemies; for (let i = 0; i < E.length; i++) { const e = E[i]; if (e.kid === id && e._a3 && !e.dead && (e.state !== 'dead' || e === this.held.e) && !e.fled) { b = new Body(); b.k = 'boss'; b.e = e; b.a3 = e._a3; b.r = 26; break; } } }
    else { let p = sc.people.byId(id); if ((!p || !p.on) && this.host.piece >= 4) p = sc.people.byId(id + '_forge') ?? p;   /* PIECE 4: Osvin has two places in the forge, a row for each */ if (!p && id === 'sister') { let d = 900 * 900; for (const q of sc.people.list) { if (!q.on || q.def.name !== undefined || !/^sister_/.test(q.id)) continue; const w = (q.x - h.x) ** 2 + (q.z - h.z) ** 2; if (w < d) { d = w; p = q; } } }   /* a sister without a name of her own: the one nearest to him says it */ if (p && p.on) { if (p.pose === 'pack' && p.turns && p.a3.anim.cur?.name === 'pack') { p.a3.anim.play('idle', { fade: 0, restart: true }); p.a3.anim.update(0.001); p.act = 'idle'; }   /* (Agnes at her chest: the picture was measured on her bent head, then she stood up out of it) */ b = new Body(); b.k = 'person'; b.p = p; b.a3 = p.a3; b.r = p.r; } }
    if (!b && id === 'bran' && this.host.piece >= 4) { const A = sc.sim.ally, a3 = sc.ally?.body.a3; if (A && A.on && A.who === 'bran' && a3 && sc.ally.st !== '') { b = new Body(); b.k = 'ally'; b.e = A; b.a3 = a3; b.r = 24; } }   // PIECE 4: he who was called a moment ago speaks where the rules have him
    if (!b) return null; b.id = id; this._pos(b, h); return b;
  }
  _pos(b, h = this.sc.sim.hero) {
    if (b.k === 'hero') { const s = this.seat; if (s.on) { b.x = s.x; b.y = s.y; b.z = s.z; } else { b.x = h.x; b.y = h.y; b.z = h.z; } } else if (b.k === 'person') { b.x = b.p.x; b.y = b.p.y; b.z = b.p.z; } else { b.x = b.e.x; b.y = b.e.y; b.z = b.e.z; }
    const w = b.a3.rig.boneWorld('head'), s = b.a3.scale, y = w ? w[13] * s : b.a3.height * 0.87; b.hy = b.y + (y > 20 ? y + 7.5 : b.a3.height * 0.9);
    return b;
  }
  /** 'who|text' of every page of the story -> the variant it belongs to, the name of its set, its number */
  _keys() {
    if (this.keyOf) return; this.keyOf = new Map(); const D = this.host.STORY.DIALOGS ?? {};
    for (const k in D) { const V = Array.isArray(D[k]) ? D[k] : [D[k]]; for (const v of V) (v.pages ?? []).forEach((p, i) => { if (Array.isArray(p) && typeof p[1] === 'string' && !this.keyOf.has(p[0] + '|' + p[1])) this.keyOf.set(p[0] + '|' + p[1], { v, k, i }); }); }
  }
  // ───────── PIECE 2: pictures set by hand, a seat, a boss who is not gone yet ─────────
  /** this page's own picture (films2.js PAGES[set](dir, hero) -> [picture of page 1, …]; a picture = [eye from, eye to, look from, look to, { hero, act, secs }] · 'keep' = the one before stays · null = the director looks for one) */
  _setOf(d) {
    this._keys(); let q = this.keyOf.get(d.who + '|' + d.text); if (q === undefined && PAGES[d.who + '|' + d.text] !== undefined) q = { k: d.who + '|' + d.text, i: 0 };   // (a line that stands in the story's rows and in no set: a sign)
    if (q !== undefined && this.host.piece >= 4 && this.mode === 'talk' && q.k !== this.setKey) { const D = this.host.STORY.DIALOGS?.[this.setKey]; for (const v of Array.isArray(D) ? D : D ? [D] : []) { const i = (v.pages ?? []).findIndex((p) => p[0] === d.who && p[1] === d.text); if (i >= 0) { q = { v, k: this.setKey, i }; break; } } }   // PIECE 4: the same words stand in two talks (「….」): the one that is being spoken
    const M = q ? PAGES[q.k] : undefined; if (!M || this.off) { this.set = null; this.setKey = ''; return undefined; }
    if (this.setKey !== q.k || this.set === null) { this.setKey = q.k; try { this.set = M(this, this.sc.sim.hero); } catch (e) { this.set = null; console.warn('[v2g] pictures of ' + q.k + ':', String(e?.message ?? e)); } }
    const P = this.set?.[q.i] ?? undefined; return typeof P === 'function' ? P() ?? undefined : P;   // (a function: worked out when its page comes, from where the two stand by then)
  }
  /** MEND 3: to whom this line is said when the director could not know it (films2.js TO: set of the dialogue -> { number of the page: id }) */
  _toOf(d) { this._keys(); const q = this.keyOf.get(d.who + '|' + d.text); return (q === undefined ? undefined : TO[q.k]?.[q.i]) ?? ''; }
  /** he stands there now, looking at (fx, fz): under a cut only */
  mark(x, z, fx, fz) {
    const sc = this.sc, h = sc.sim.hero; h.x = x; h.z = z; h.vx = 0; h.vz = 0; let gy = groundAt(sc.W, x, z, h.y + 30); if (!Number.isFinite(gy)) gy = groundAt(sc.W, x, z, h.y + 90); if (Number.isFinite(gy)) h.y = gy;   // (a stair's step higher than his old feet: he stood inside it and fell for ever)
    h._px = x; h._py = h.y; h._pz = z; sc.visY = sc.visYP = h.y; sc._whipReset = true;
    if (h.safe) { h.safe.x = h.x; h.safe.y = h.y; h.safe.z = h.z; } this.turnHero(fx - x, fz - z);
  }
  /** PIECE 2: the bride and he stand on their last marks (magic.js: before the last ring is drawn) */
  lastPlace(e) { lastPlace(this, e); }
  turnHero(dx, dz) { const h = this.sc.sim.hero, l = Math.sqrt(dx * dx + dz * dz) || 1, ha = this.sc.heroA; h.dirX = dx / l; h.dirZ = dz / l; if (h.facing !== undefined && Math.abs(h.dirX) > 0.25) h.facing = h.dirX < 0 ? -1 : 1; ha.dx = h.dirX; ha.dz = h.dirZ; }
  /** a person stands there now, looking at (fx, fz) (id of somebody who is not here: nothing) */
  put(id, x, z, fx, fz) { const p = this.sc.people.byId(id); if (!p) return; this.host.api.putActor(id, [x, z], { face: [fx, fz] }); }
  /** he sits down (under a cut): x, z = where his hips are on the bench, looking along dx, dz; kind = what his hands do (char3d/seats.js). He gets up when the story lets him go */
  sit(x, z, dx, dz, kind = 'board', where = null) { const s = this.seat, h = this.sc.sim?.hero; if (!h) return; s.on = true; s.k = 1; s.x = x; s.z = z; s.y = h.y; s.dx = dx; s.dz = dz; this.turnHero(dx, dz); s.clip = seatOf(this.sc.heroA, kind, where); this._heroClip(s.clip); this.sc.heroA.anim.play('idle', { fade: 0, restart: true }); }
  /** tonight's convent: Sera waits in the court (her light comes when he calls), but in her talks she stands beside him. Under the first cut she is put near him; she stays until he has walked on, calls her light or fights - then she is in the court again */
  _bring(d) {
    if (this.host.piece >= 4 && this.sc.heroId !== 'bran') this._bringBran(d);
    const sc = this.sc, C = this.comp, h = sc.sim.hero; if (sc.area?.id !== 'convent_now' || !this._castOf(d).includes('sera')) return;
    const p = sc.people.byId('sera'); if (!p || !p.on || (p.x - h.x) ** 2 + (p.z - h.z) ** 2 < 300 * 300) { if (C.p !== null) C.k = 1; return; }
    if (C.p === null) { C.p = p; C.x = p.x; C.y = p.y; C.z = p.z; C.dx = p.a3.dx; C.dz = p.a3.dz; C.solid = p.solid; C.put = p.put; C.look = p.look; C.hx = p.hx; C.hz = p.hz; } C.k = 1; p.comes = true; p.solid = false;
    const s = h.x > 640 && h.dirX < -0.25 ? 1 : -1; for (const r of [92, 78, 112, 64]) for (const a of [0, 24, -24, 48, -48, 75, -75, 180, 156, -156]) { const x = h.x + s * Math.cos(a * D2R) * r, z = h.z + Math.sin(a * D2R) * r; if (this._stand(h, x, z, { y: h.y, p })) { this.beside(x, z); return; } }
    this.beside(h.x + s * 74, h.z - 20);
  }
  /** PIECE 4: Bran waits at his own places (area.waits), but whoever has a line in a talk stands beside the hunter: under the first cut he is set down near him. Not while the rules have him on a mark, nor before he is free (then he is one of the place's own people) */
  _bringBran(d) {
    const sc = this.sc, h = sc.sim.hero, p = sc.people.byId('bran'), A = sc.sim.ally; if (p === null || p.waits !== true || !sc._flagFn('p4_bran_free') || !sc._flagFn('p4_bran_free') || sc.people.waits === null || h.dead || !this._castOf(d).includes('bran')) return;
    if (A && A.on && (A.state === 'go' || (A.state === 'stand' && this.host.st.running === 'ev6_captain'))) { A.on = false; A.state = ''; sc.ally?._end(); }   // (he was just leaving: he stays for the talk. Before the captain: who ran straight on from the door of the cooling room left him standing at it, and he spoke his line, and stood through the whole fight, one room away)
    if ((A && A.on && (A.x - h.x) ** 2 + (A.z - h.z) ** 2 < 600 * 600) || (p.on && Math.abs(p.y - h.y) < 60 && (p.x - h.x) ** 2 + (p.z - h.z) ** 2 < 240 * 240)) return;   // (whom a film has just set beside the hunter stays there, wherever his called body still stands)
    for (const r of [104, 88, 124]) for (const a of [0, 180, 24, 156, -24, -156, 50, 130, -50, -130, 90, -90]) { const x = h.x + Math.cos(a * D2R) * r, z = h.z + Math.sin(a * D2R) * r; if (this._stand(h, x, z, { y: h.y, p })) { sc.people.standAt(p, x, h.y, z, h.x - x, h.z - z); return; } }
  }
  /** PIECE 2 (duo.js): under the veil of a swap whoever came along for a talk is where she lives again, and the play camera has the picture */
  part() { const p = this.comp.p; if (p !== null) { if (this.sc.people.list.indexOf(p) >= 0) this._home(); else this.comp.p = null; } if (this.mode !== '') this._release(true); this._mist(false); }
  beside(x, z) { const C = this.comp, h = this.sc.sim.hero; if (C.p !== null) this.host.api.putActor('sera', [x, z], { face: [h.x, h.z] }); }
  _compTick(dt) {
    const C = this.comp, p = C.p, sc = this.sc; if (sc.people.list.indexOf(p) < 0) { p.comes = false; C.p = null; return; } if (this.mode === 'talk' || this.mode === 'film' || this.host.st.busy) return;
    const h = sc.sim.hero, d = (p.x - h.x) ** 2 + (p.z - h.z) ** 2, call = h.act === 'call'; if (C.k >= 1 && d < 560 * 560 && !call) { let foe = false; const E = sc.sim.enemies; for (let i = 0; i < E.length; i++) { const e = E[i]; if (e.active && !e.dead && !e.hid && (e.x - h.x) ** 2 + (e.z - h.z) ** 2 < 640 * 640) { foe = true; break; } } if (!foe) return; }
    C.k = Math.max(0, C.k - dt / 0.6); if (C.k <= 0) this._home();
  }
  _home() {
    const C = this.comp, p = C.p;
    p.x = C.x; p.y = C.y; p.z = C.z; p.a3.dx = C.dx; p.a3.dz = C.dz; p.solid = C.solid; p.put = C.put; p.look = C.look; p.hx = C.hx; p.hz = C.hz; p.comes = false; C.p = null; C.k = 1;
  }
  /** a person sits at a table for a scene (under a cut): x, z = where her hips are on the bench, looking along dx, dz; kind = what her hands do (char3d/seats.js). getUp() sets everybody back where they were */
  seatFor(id, x, z, dx, dz, kind = 'board', where = null) { const p = this.sc.people.byId(id); if (p) this._bind(p, seatOf(p.a3, kind, where), x, z, dx, dz, 1.1 + this.sat.length * 0.83); }
  /** somebody rings the anchor bell (under a cut, in the middle of the stroke): x, z = where she stands, looking along dx, dz; kind = 'rope' (1697) | 'whip' (tonight: his whip through the iron eye). getUp() lets her go */
  ring(id, x, z, dx, dz, kind = 'rope') {
    const sc = this.sc, p = sc.people.byId(id), part = sc.parts.get('anchor_rope'); if (!p || part === null) return; this._bind(p, pullOf(p.a3), x, z, dx, dz, 0.02);
    if (sc.rope === null) sc.rope = new Rope(sc); sc.rope.on(p, part, kind); sc.parts.hold('anchor_rope', true); sc.parts.strike('anchor_rope', true);
  }
  /** a person kept in one motion at one place until getUp(); t = where in the motion she is under the cut */
  _bind(p, clip, x, z, dx, dz, t) {
    let o = this.sat.find((q) => q.p === p); if (!o) this.sat.push(o = { p, x: p.x, y: p.y, z: p.z, clip: p.clip, turns: p.turns, look: p.look, dx: p.a3.dx, dz: p.a3.dz, put: p.put, hx: p.hx, hz: p.hz, solid: p.solid });
    p.x = x; p.z = z; p.y = o.y - (p.def.seat ?? 0); p.put = true; p.turns = false; p.look = null; p.act = null; p.clip = clip; p.solid = false; p.a3.dx = p.hx = dx; p.a3.dz = p.hz = dz; p.a3.anim.play(clip, { fade: 0, restart: true }); p.a3.anim.update(t);
  }
  getUp() {
    const up = this.seat.on || this.seat.k > 0; this.seat.on = false; this.seat.k = 0;
    if (up) { const ha = this.sc.heroA; if (ha && ha.asset.clips.idle) { ha.anim.clips = ha.asset.clips; ha.anim.play('idle', { fade: 0, restart: true }); ha.anim.update(0.01); } }   // MEND 3: he too stands at once (for seven ticks he squatted in the air beside the chair)
    if (this.sc.rope !== null && this.sc.rope.who !== null) { this.sc.rope.off(); this.sc.parts.hold('anchor_rope', false); } for (const o of this.sat) { const p = o.p; if (this.sc.people.list.indexOf(p) < 0) continue; p.x = o.x; p.y = o.y; p.z = o.z; p.clip = o.clip; p.turns = o.turns; p.look = o.look; p.put = o.put; p.solid = o.solid; p.a3.dx = o.dx; p.a3.dz = o.dz; p.hx = o.hx; p.hz = o.hz; p.a3.anim.play(p.a3.asset.clips[p.clip] ? p.clip : 'idle', { fade: 0 }); p.a3.anim.update(0.01); } this.sat.length = 0; }
  _seatTick(dt) { const s = this.seat; if (s.on) { if (this.host.st.busy || this.mode === 'talk') { const h = this.sc.sim?.hero; if (h) { h.dirX = s.dx; h.dirZ = s.dz; } return; } s.on = false; } if (s.k > 0) s.k = Math.max(0, s.k - dt / 0.5); }
  /** a boss that has just been sent: she stays as she kneels until free3() or the end of the sequence. up = how far she has lifted her head and body (0 kneels low .. 1) */
  hold(e, up = 0.4) {
    const q = this.held, a3 = e?._a3; if (!a3) return false; q.e = e; q.a3 = a3; q.x = e.x; q.z = e.z; q.up = up; q.t = 0; q.dx = a3.dx; q.dz = a3.dz;
    const C = a3.asset.clips, R = C.bride_rise ?? C.bride_kneel; if (R) { const o = { ...C }, c = { name: 'held', duration: 1, loop: true, tracks: [], events: [], own: true, fn: (t, P) => { sampleClip(R, Math.max(0, q.up * R.duration + 0.012 * Math.sin(q.t * 1.7)), P); lift(P.q('neck'), -14 * Math.min(1, q.up * 2.4)); lift(P.q('head'), -26 * Math.min(1, q.up * 2.4)); } }; o.bride_kneel = c; a3.anim.clips = o; }
    this._hold(0); return true;
  }
  _hold(dt) { const q = this.held, e = q.e; if (e.dead || e._a3 !== q.a3 || (!this.host.st.busy && q.t > 0.5)) { this.free3(); return; } q.t += dt; e.dying = Math.max(1.2, e.dying); q.a3.dieAge = 0; q.a3.dieHold = 1; e.x = q.x; e.z = q.z; e.dirX = q.dx; e.dirZ = q.dz; q.a3.dx = q.dx; q.a3.dz = q.dz; }
  /** she kneels there now, looking at (fx, fz): under a cut only */
  holdAt(x, z, fx, fz, up) { const q = this.held, e = q.e; if (e === null) return; q.x = x; q.z = z; const l = Math.hypot(fx - x, fz - z) || 1; q.dx = (fx - x) / l; q.dz = (fz - z) / l; if (up !== undefined) q.up = up; e.x = e._px = x; e.z = e._pz = z; this._hold(0); }
  /** and now she goes, in her own time */
  free3() { const q = this.held, e = q.e; if (e === null) return; q.e = null; e.dying = 1.15; if (q.a3) { q.a3.dieAge = 0; q.a3.dieHold = 0.25; } q.a3 = null; }
  /** the people of the dialogue this page belongs to (its set in the story's data: everyone who says something in it) */
  _castOf(d) { this._keys(); const v = this.keyOf.get(d.who + '|' + d.text)?.v, ids = [];
    if (v) for (const p of v.pages) if (Array.isArray(p) && !ids.includes(p[0])) ids.push(p[0]);
    if (!ids.includes(d.who)) ids.push(d.who);
    return ids;
  }
  _dist(a, b) { const dx = a.x - b.x, dz = a.z - b.z; return Math.sqrt(dx * dx + dz * dz) + Math.abs(a.y - b.y) * 1.5; }
  _line(d) {
    const sc = this.sc; let open = this.mode !== 'talk', hold = false;
    if (this.mode === 'film') {   // the narrator speaks over the last picture of a film: it stays; as soon as somebody speaks it is his
      if (this._setOf(d) === undefined && (d.who === 'narrator' || (!this._body(d.who) && d.who !== 'sign'))) { this.kindOf = 'narrator'; this.d = d; this.lineT = 0; this.len = String(d.text ?? '').length; if (this.log.length < 3000) this.log.push([sc.area?.id ?? '', d.who ?? '', this.len, 'place', 'film', String(d.text ?? '').slice(0, 18)]); return; }
      hold = true; this._filmEnd(); open = true;
    }
    if (open && this.host.piece >= 4 && sc.heroId !== 'bran') this._bringBran(d);   // (before the picture is worked out: it is made of where the two stand)
    const st = this._setOf(d); if (open) { this._open(d, st !== undefined); }
    if ((!d.who || d.who === 'sister') && sc.people.talking) d.who = sc.people.talking.id;   // (a townsman's everyday line carries his name only)
    this.d = d; this.lineT = 0; this.len = String(d.text ?? '').length; this.lines++;
    const th = /^\s*\(/.test(d.text ?? ''); this.kindOf = d.who === 'narrator' ? 'narrator' : d.who === 'sign' ? 'sign' : th ? 'thought' : 'say';
    for (const b of this.cast) this._pos(b);
    let S = this.cast.find((b) => b.id === d.who) ?? null; if (!S && d.who && this.kindOf === 'say') { S = this._body(d.who); if (S) this.cast.push(S); }
    const was = this.S; let L = null;
    if (S && this.kindOf === 'say') {
      const to = this._toOf(d); this.toOn = to !== ''; if (to !== '') { L = this.cast.find((b) => b.id === to) ?? null; if (L === null) { L = this._body(to); if (L !== null) this.cast.push(L); } if (L === S || (L !== null && this._dist(L, S) > 430)) L = null; }   // MEND 3: the line names whom it is spoken to
      if (L !== null) { /* the one it is said to */ } else if (was && was !== S && this._dist(was, S) < 340) L = was; else if (was === S && this.L) L = this.L;
      if (!L) { let bd = 340; for (const b of this.cast) if (b !== S) { const q = this._dist(b, S); if (q < bd) { bd = q; L = b; } } }
    }
    if (!S && this.kindOf === 'say') this.kindOf = 'voice';   // (a voice without a body: both who hear it)
    const newOne = S !== was; if (S) { this.S = S; this.L = L; }
    this.actT = 0; this.nodT = 0.9 + (this.lines % 3) * 0.7;
    if (st !== undefined && st !== null) {   // PIECE 2: the picture of this page is set
      this.pend = false; this.kindOf = this.kindOf === 'voice' && d.who !== 'narrator' ? 'say' : this.kindOf; if (open) this._faces(true);
      if (st === 'keep' && this.sh !== null) { this._did(d, 'keep'); return; }
      if (st !== 'keep' && st !== this.sh) this._pic(st);
      this._did(d, 'set'); return;
    }
    const up = this.sh; this.sh = null;
    if (open && this.S !== null && this.S.k === 'hero' && this.L === null && this.kindOf === 'say' && !this.host.walk && !this.seat.on && sc.sim.hero.dirZ > 0.2) this.turnHero(sc.sim.hero.dirX < 0 ? -0.9 : 0.9, -0.42);   // (she calls to somebody who is not in the picture: with her face to the room, not to the wall)
    if (open && this.kindOf === 'thought' && this.S !== null && this.S.k === 'hero' && this.cast.length === 1 && !this.host.walk && !this.seat.on) this._heeds();
    if (open) { this._faces(true); if (!(hold && this._holds())) this._cut(this._first()); }
    else if (up !== null) { this.pend = false; const n = this.nCut; if (this.kindOf !== 'narrator') this._cut(this._want()); if (this.nCut === n) this.sh = up; }   // MEND 3: a set picture has no free place to go on from (E holds an old one: the page was black): a page without a row of its own gets a cut at once, or the picture stays
    else if (this.kindOf === 'narrator' && (!newOne || this.kind === 'two')) { /* the picture stays */ }
    else if ((this.cutT >= MIN_CUT || (this.host.piece >= 4 && newOne && S !== null && this.cutT > 0.8 && !this._sees(S))) && (newOne ? this.len > 5 || !this._sees(S) || (this.kind === 'over' && this.len > 2) : this.cutT > 3.4 && this.len > 12)) { this.pend = false; this._cut(this._want()); }
    else this.pend = newOne ? this.len > 6 || !this._sees(S) || (this.kind === 'over' && this.len > 2) : false;   // (over his shoulder he who answers would be seen from behind: a short word has its picture too)
    if (open && this.S && this.L && this.len > 22) this.pend = true;
  }
  /** MEND 3: alone with a thought while one of them is about (first sight of the dead in the street): he looks at the nearest one, not at the wall behind his way */
  _heeds() {
    const h = this.sc.sim.hero, Y = this.sc.sim.enemies ?? []; let b = null, bd = 640 * 640;
    for (let i = 0; i < Y.length; i++) { const e = Y[i]; if (e.dead || e.state === 'dead' || !e.active || e.hid || e.buried || e.def?.fly || (e.alpha ?? 1) < 0.5 /* (a ghost he cannot see: the thought before the echo says so) */ || Math.abs(e.y - h.y) > 60) continue; const d = (e.x - h.x) ** 2 + (e.z - h.z) ** 2; if (d < bd && d > 3600 && !this._ray(h.x, h.y + 90, h.z, e.x, e.y + 80, e.z)) { bd = d; b = e; } }
    if (b === null) return; const l = Math.sqrt(bd), dx = (b.x - h.x) / l, dz = (b.z - h.z) / l; this.turnHero(dx, dz);
    if (l < 400 && b._a3) { const q = new Body(); q.k = 'boss'; q.e = b; q.a3 = b._a3; q.r = 26; q.id = 'foe'; this._pos(q); this.cast.push(q); this.L = q; }   // near enough: both stand in the picture
  }
  /** a picture that is set: under a cut (MEND 3: `then: [seconds, picture]` in its options = a second picture on the same page) */
  _pic(st) { this._geom(); const E = this.E, a = st[0], l = st[2]; this.sh = st; E[7] = l[0]; E[8] = l[1]; E[9] = l[2]; E[10] = Math.hypot(l[0] - a[0], l[1] - a[1], l[2] - a[2]); if (st[4]?.on) st[4].on(this); if (st[4]?.see) this._faces(true); this.kind = 'set'; this.free = true; this.cut = true; this.cutT = 0; this.shotT = 0; this.nCut++; this.drift[0] = this.drift[1] = 0; this.at = null; this._halos(this.S ?? { x: l[0], z: l[2] }, 0.42); }
  _did(d, how) { if (this.log.length < 3000) this.log.push([this.sc.area?.id ?? '', d.who ?? '', this.len, 'set', how, String(d.text ?? '').slice(0, 18)]); }
  /** a film ended on a picture of just these two: the talk begins in it, without a cut */
  _holds() {
    const S = this.S, L = this.L, c = this.sc.cam, E = this.E; if (!S || !L) return false; this._geom(); this.free = true;
    const a = Math.hypot(S.x - c.px, S.hy - c.py, S.z - c.pz), ok = Math.max(a, Math.hypot(L.x - c.px, L.hy - c.py, L.z - c.pz)) < 112 * this.F / (0.26 * this.Vh) && this._sees(S) && this._sees(L) && this._blocked('two', c.px, c.py, c.pz, S, L) < 1e4;
    if (!ok) { this.free = false; return false; }
    E[0] = c.px; E[1] = c.py; E[2] = c.pz; E[3] = c.fx; E[4] = c.fy; E[5] = c.fz; E[6] = 0.03; E[11] = 60; E[7] = S.x; E[8] = S.hy; E[9] = S.z; E[10] = a;
    this.kind = 'two'; this.cutT = 0; this.shotT = 0; this.nCut++; this.sinceTwo = 0; this.drift[0] = this.drift[1] = 0; this.at = S; this.ax = S.x; this.az = S.z;
    if (this.log.length < 3000) this.log.push([this.sc.area?.id ?? '', this.d?.who ?? '', this.len, 'two', 'film', String(this.d?.text ?? '').slice(0, 18)]); return true;
  }
  /** is his face inside the picture that is up? */
  _sees(b) {
    if (b === null) return true;   // (PIECE 4: a voice without a body: there is nobody to be seen)
    const c = this.sc.cam, dx = b.x - c.px, dy = b.hy - c.py, dz = b.z - c.pz, w = dx * c.fx + dy * c.fy + dz * c.fz; if (!this.free || !this.F || w < 60) return !this.free;
    const l = Math.sqrt(c.fx * c.fx + c.fz * c.fz) || 1, x = (dx * c.fz - dz * c.fx) / l, s = Math.abs(x) * this.F / w; return s < this.Vw * 0.46;
  }
  _open(d, set = false) {
    const sc = this.sc, h = sc.sim.hero; this.mode === 'back' && (this.N.on = this.N.on);
    this._bring(d); this.mode = 'talk'; this.cast.length = 0; this.S = null; this.L = null; this.nCut = 0; this.sinceTwo = 0; this.gone = 0; this.free = false; this.lines = 0;
    for (const id of this._castOf(d)) { const b = this._body(id); if (b) this.cast.push(b); }
    this.said = this.cast.some((b) => b.k === 'hero');
    // he who is spoken to by a person belongs to it although he says nothing
    if (!this.cast.some((b) => b.k === 'hero') && this.cast.some((b) => b.k !== 'hero')) { const b = this._body(this.sc.heroId); if (b && this.cast.some((q) => q !== b && this._dist(q, b) < 340)) this.cast.push(b); }
    const t = sc.people.talking; if (t && !this.cast.some((b) => b.p === t)) { const b = this._body(t.id); if (b) this.cast.push(b); }
    // he has a thought: no one else stands in it
    if (!set) this._marks(h);
    // the side the pictures are taken from: the play camera's side of the line between the two
    let A = null, B = null; for (const b of this.cast) { if (!A) A = b; else if (!B && this._dist(A, b) < 420) B = b; }
    this.nx = 0; this.nz = -1; if (A && B) { const dx = B.x - A.x, dz = B.z - A.z, l = Math.sqrt(dx * dx + dz * dz) || 1; this.nx = -dz / l; this.nz = dx / l; const c = sc.cam, m = (c.px - (A.x + B.x) / 2) * this.nx + (c.pz - (A.z + B.z) / 2) * this.nz; if (Math.abs(this.nz) > 0.25 ? this.nz > 0 : m < 0) { this.nx = -this.nx; this.nz = -this.nz; } }
  }
  /** two people talk side by side, not one behind the other: when he stands south of her (the way he comes to everyone) he steps to her side under the cut */
  _marks(h) {
    const sc = this.sc, st = this.host.st; if (this.cast.length < 2 || h.dead || !h.onGround || this.host.walk || this.host.inputLock || this.host.moves.length) return;
    let P = null, bd = this.said ? 640 : 230; const me = this.cast.find((b) => b.k === 'hero'); if (!me) return;
    for (const b of this.cast) if (b.k === 'person') { const q = this._dist(b, me); if (q < bd) { bd = q; P = b; } }
    if (!P || Math.abs(P.y - h.y) > (this.said ? 96 : 14)) return;   // (he who has lines in the scene steps up to the others - up the church stairs as well, when there is a way on foot)
    const dx = h.x - P.x, dz = h.z - P.z, l = Math.sqrt(dx * dx + dz * dz) || 1; if (l > 84 && l < 135 && Math.abs(dz) / l < 0.62 && this._between(P, h.x, h.z) < 20) return;   // he stands well
    let best = 1e9, bx = 0, bz = 0; const face = P.p.turns ? 0 : 1, fx = P.a3.dx, fz = P.a3.dz;
    for (const sg of [-1, 1]) for (const a of [0, -18, 18, -34, 34]) for (const r of [104, 92, 118]) {
      const x = P.x + Math.cos(a * D2R) * sg * r, z = P.z + Math.sin(a * D2R) * r, m = Math.hypot(x - h.x, z - h.z) + Math.abs(a) * 0.7 + Math.abs(r - 104) + (face ? (1 - ((x - P.x) * fx + (z - P.z) * fz) / r) * 45 : 0);
      if (m < best && this._stand(h, x, z, P)) { const q = m + this._between(P, x, z); if (q < best) { best = q; bx = x; bz = z; } }
    }
    if (best > 1e8) return;
    h.x = bx; h.z = bz; h.vx = 0; h.vz = 0; const gy = groundAt(sc.W, bx, bz, P.y + 30); if (Number.isFinite(gy)) h.y = gy;
    h._px = h.x; h._py = h.y; h._pz = h.z; sc.visY = sc.visYP = h.y; sc._whipReset = true; if (h.safe) { h.safe.x = h.x; h.safe.y = h.y; h.safe.z = h.z; } this._pos(me, h);
    this.moved = true;
  }
  /** a post or a burning lamp between her and that mark: every picture of the two would look through it */
  _between(P, x, z) {
    let c = this._ray(x, P.y + 90, z, P.x, P.y + 90, P.z) || this._ray(x, P.y + 50, z, P.x, P.y + 50, P.z) ? 90 : 0; const G = this.glow, dx = x - P.x, dz = z - P.z, l2 = dx * dx + dz * dz || 1;
    for (let i = 0; i < G.length; i += 4) { if (G[i + 1] < P.y + 40 || G[i + 1] > P.y + 230) continue; const t = clamp(((G[i] - P.x) * dx + (G[i + 2] - P.z) * dz) / l2, 0, 1), q = Math.hypot(P.x + dx * t - G[i], P.z + dz * t - G[i + 2]); if (q < 80) c += (80 - q) * 1.2; }
    return c;
  }
  _stand(h, x, z, P) {
    const sc = this.sc, W = sc.W, gy = groundAt(W, x, z, P.y + 24); if (!Number.isFinite(gy) || Math.abs(gy - P.y) > 10) return false;
    const B = W.boxes, R = 20; for (let i = 0; i < B.length; i++) { const b = B[i]; if (b.solid && !b.walk && x > b.x0 - R && x < b.x1 + R && z > b.z0 - R && z < b.z1 + R && gy + 60 > b.y0 && gy + 12 < b.y1) return false; }
    const n = Math.max(6, Math.ceil(Math.hypot(x - h.x, z - h.z) / 14)); let gp = h.y; for (let k = 1; k < n; k++) { const qx = h.x + (x - h.x) * k / n, qz = h.z + (z - h.z) * k / n, g = groundAt(W, qx, qz, gp + 24); if (!Number.isFinite(g) || Math.abs(g - gp) > 24) return false; gp = g; for (let i = 0; i < B.length; i++) { const b = B[i]; if (b.solid && !b.walk && !b.actor && qx > b.x0 - 4 && qx < b.x1 + 4 && qz > b.z0 - 4 && qz < b.z1 + 4 && g + 60 > b.y0 && g + 12 < b.y1) return false; } }
    for (const q of sc.people.list) if (q.on && q !== P.p && (q.x - x) ** 2 + (q.z - z) ** 2 < 3600) return false;
    for (const q of sc.area.exits ?? []) if (x > q.x0 - 58 && x < q.x1 + 58 && z > q.z0 - 58 && z < q.z1 + 58) return false;
    for (const t of sc.area.triggers ?? []) { if (sc.fired?.has(t.id)) continue; const a = x >= t.x0 && x < t.x1 && z >= t.z0 && z < t.z1, b = h.x >= t.x0 && h.x < t.x1 && h.z >= t.z0 && h.z < t.z1; if (a !== b) return false; }
    return true;
  }
  /** PIECE 2 (S4): somebody's close picture is up and this person is far behind it, with no part in the talk: not drawn (they stood like grey statues over his shoulder in the smith's street; there it was the dead who still sleep: index.js asks for them too) */
  aside(p) {
    if (this.host.piece >= 4 && this.mode === 'talk' && this.free && p.active === false && p.sp !== undefined && !p.brother && p.def?.boss !== true) return true;   // PIECE 4: foes whose fight has not begun do not stand round people who talk (a brother at his post does)
    const S = this.S; if (this.mode !== 'talk' || !this.free || S === null || this.kind === 'wide') return false; if (p.def?.fly && p.active === false && this.sc.area?.id === 'convent_now') return true;   /* MEND 3: the bats of the cloister wake after her words: they do not hang asleep over her head */ const dx = p.x - S.x, dz = p.z - S.z; if (dx * dx + dz * dz < (this.kind === 'close' || this.kind === 'over' ? 48000 : 260000)) return false;
    for (let i = 0; i < this.cast.length; i++) if (this.cast[i].p === p || this.cast[i].e === p) return false; return true;
  }
  // ───────── bodies: who looks where, hands, a nod ─────────
  _faces(now) {
    const S = this.S, L = this.L, h = this.sc.sim.hero;
    for (const b of this.cast) {
      let o = b === S ? L : S; if (o === null && b.k === 'person') for (const q of this.cast) if (q.k === 'hero') o = q;   // (he calls across the yard: he looks at whom he calls)
      const see = b === S && this.sh !== null ? this.sh[4]?.see : undefined; if (see !== undefined) { if (this.see === undefined) this.see = { x: 0, y: 0, z: 0, k: '' }; this.see.x = see[0]; this.see.z = see[1]; o = this.see; }   // MEND 3: he speaks of a thing: he is turned to it
      if (!o || o === b) continue;
      let dx = o.x - b.x, dz = o.z - b.z, l = Math.sqrt(dx * dx + dz * dz); if (l < 6 || l > 900) continue;
      let veil = false; if (b.k === 'person' && b.p.id === 'sera' && dx > 0 && dz / l > -0.7) { dx = dx / l + 0.12; dz = dz / l - 0.66; veil = true; l = Math.sqrt(dx * dx + dz * dz); }   // PIECE 2 (S5): from the left of him her veil stood between her face and the picture: a quarter turn towards the room (her eyes stay on him)
      if (b.k === 'hero') { if (this.host.walk) continue; const c = h.dirX * dx / l + h.dirZ * dz / l; if (now || c < 0.86) { h.dirX = dx / l; h.dirZ = dz / l; if (h.facing !== undefined && Math.abs(h.dirX) > 0.25) h.facing = h.dirX < 0 ? -1 : 1; if (now) { b.a3.dx = h.dirX; b.a3.dz = h.dirZ; } } }
      else if (b.k === 'person') {
        const p = b.p; p.eye = o.k === 'hero' ? h : o.k === 'person' ? o.p : o.k === '' ? o : o.e; if (!p.turns) continue;
        const c = p.a3.dx * dx / l + p.a3.dz * dz / l; if (now || c < 0.86 || !p.face) { p.face = p.face ?? { x: 0, z: 0 }; p.face.x = veil ? b.x + dx * 200 : o.x; p.face.z = veil ? b.z + dz * 200 : o.z; } if (now) { p.a3.dx = dx / l; p.a3.dz = dz / l; }
      }
    }
  }
  /** he who speaks came into the street in the same moment as his first word (a flag of the row before put him there): the picture is his after all (S6) */
  _late() {
    const b = this._body(this.d.who); if (!b || !b.p || !b.p.on) return; this._pos(b); if (!this.cast.some((q) => q.k === 'hero')) { const h = this._body(this.sc.heroId); if (h) { this._pos(h); if (this._dist(h, b) < 340) this.cast.push(h); } } this.cast.push(b); let L = null, bd = 340; for (const q of this.cast) if (q !== b) { const d = this._dist(q, b); if (d < bd) { bd = d; L = q; } }
    this.S = b; this.L = L; this.kindOf = 'say'; this._faces(true); this._cut(this._first());
  }
  _bodies(dt) {
    for (const b of this.cast) this._pos(b);
    if (!this.host.moves.length) this._faces(false); else for (const b of this.cast) if (b.k === 'person') b.p.face = null;
    if (this.kindOf === 'voice' && this.lineT < 0.7 && this.d !== null && this.d.who && this.sh === null) this._late();
    const S = this.S, L = this.L, sc = this.sc, ha = sc.heroA; this.actT += dt;
    const say = this.kindOf === 'say' && this.actT < 0.7 + this.len / 24, C = ha.asset.clips;
    for (const b of this.cast) {
      const mv = this.host.moves.length > 0;
      if (b.k === 'person') { const p = b.p, T = (p.id === 'sera' && this.host.piece >= 2 && (this.setKey === 'p2.open.2' || this.host.st.flag('p2_open')) ? TALK.sera2 : null) ?? TALK[p.id] ?? TALK[p.def.model] ?? TALK.edmund; let a = null; if (p.turns && !mv) { if (b === S && say) { a = /__joy$/.test(this.d?.portrait ?? '') && p.a3.asset.clips.cheer ? 'cheer' : T[(this.lines >> 1) % T.length]; } else if (b === L && this.nodT < 0 && this.nodT > -1.7) a = 'nod'; else a = 'idle'; } p.act = a && p.a3.asset.clips[a] ? a : null; }
    }
    if (this.nodT > -9) this.nodT -= dt;
    const by = S && S.k !== 'hero' && (this.kind === 'near' || this.kind === 'close' || this.kind === 'over'), nods = L && L.k === 'hero' && this.nodT < 0 && this.nodT > -2.6, was = this.heroClips?.idle ?? null;
    const hs = S && S.k === 'hero' && say && C.talk1 ? 'talk1' : by ? (nods ? 'quietnod' : 'quiet') : nods && C.nod ? 'nod' : '';
    this._heroClip(this.sc.people?.hand?.hero ?? hs); const o = this.sh !== null ? this.sh[4] : undefined; if (o !== undefined) this._acts(o); if (o !== undefined && o.then !== undefined && this.lineT > o.then[0]) this._pic(o.then[1]);
    if (this.cut && was !== null && ha.anim.cur === was && this.heroClips.idle !== was) ha.anim.play('idle', { fade: 0 });   // the new picture opens with him already standing as he will stand in it
  }
  /** what a picture asks of the bodies in it: { hero: clip, act: { id: clip } } */
  _acts(o) { if (o.hero !== undefined) this._heroClip(o.hero); if (o.act) for (const id in o.act) { const p = this.sc.people.byId(id); if (p && p.on && p.a3.asset.clips[o.act[id]]) p.act = o.act[id]; } }
  /** what he does while he stands (his own table of clips with one put in the place of standing; the guard he stands in before an enemy rests as well: it hides his face) */
  _heroClip(n) { if (this.seat.on && !(typeof n === 'string' && n.startsWith('seat_'))) n = this.seat.clip;
    const ha = this.sc.heroA, C = ha.asset.clips, c = n === 'quiet' ? this._quiet(C).c : n === 'quietnod' ? this._quiet(C).nod : C[n] ?? C.idle; if (!this.heroClips || this.heroClips.of !== C) this.heroClips = { ...C, of: C };
    this.heroClips.idle = c; if (C.idle_combat) this.heroClips.idle_combat = c; ha.anim.clips = this.heroClips;
  }
  /** he listens at the edge of another's picture: his own standing held at its quietest moment, with no more than a breath in it (a hand that swung with the whip came in and out at the edge) */
  _quiet(C) {
    if (this.quietC?.of !== C) {
      const c = C.idle, t0 = Math.min(0.42, (c.duration || 1) * 0.2), D = [0, 0, 0, 1], R = [0, 0, 0, 1], bow = (P, k, a) => { const q = P.q(k); qmul(q, qeuler(a, 0, 0, D), R); q[0] = R[0]; q[1] = R[1]; q[2] = R[2]; q[3] = R[3]; };
      this.quietC = { of: C, c: { name: 'idle', duration: 4, loop: true, source: c.source, fn: (t, P) => { sampleClip(c, t0 + 0.08 * (1 - Math.cos(t * Math.PI / 2)), P); } },
        nod: { name: 'idle', duration: 2.6, loop: false, source: c.source, fn: (t, P) => { sampleClip(c, t0, P); const a = t > 0.1 && t < 0.8 ? Math.sin((t - 0.1) / 0.7 * Math.PI) ** 2 : t > 0.86 && t < 1.42 ? 0.55 * Math.sin((t - 0.86) / 0.56 * Math.PI) ** 2 : 0; bow(P, 'neck', a * 0.07); bow(P, 'head', a * 0.17); } } };   // one nod and a smaller one: only neck and head move (the library's nod turned his whole trunk round at the edge of the picture)
    }
    return this.quietC;
  }
  // ───────── the pictures ─────────
  _first() { return this.kindOf === 'narrator' && !this.host.shot ? (this.S && this.L ? 'two' : 'wide') : this.S && this.L ? 'two' : this.kindOf === 'thought' || !this.S ? 'side' : 'close'; }
  _want() {
    if (this.kindOf === 'thought') return 'side'; if (this.kindOf === 'narrator' || this.kindOf === 'sign' || this.kindOf === 'voice') return this.S && this.L ? 'two' : 'side';
    if (!this.L) return this.kind === 'close' ? 'near' : 'close'; if (this.S.hy - this.S.y < 78) return 'two';   // (she kneels: he would stand in every near picture without a head)
    if (this.sinceTwo >= 5 || this.toOn === true) return 'two';
    return this.kind === 'over' ? 'close' : this.kind === 'close' ? 'over' : this.nCut % 4 === 3 ? 'close' : 'over';
  }
  /** search a place for the picture `kind`; when there is none, the next best kind; when there is none at all the picture that is up stays */
  _cut(kind) {
    const order = kind === 'two' ? ['two', 'over', 'close', 'side'] : kind === 'over' ? (this.kind === 'close' ? ['over', 'near', 'close', 'two', 'side'] : ['over', 'close', 'near', 'two', 'side']) : kind === 'close' ? ['close', 'over', 'near', 'two', 'side'] : kind === 'near' ? ['near', 'close', 'side'] : kind === 'side' ? ['side', 'close', 'near', 'two'] : ['wide', 'side', 'close'];
    this._geom(); let got = '';
    const Q = this.S, low = Q !== null && this.L !== null && Q.k === 'person' && (Q.p.pose === 'kneel' || Q.p.pose === 'cower');   // (S6: he stood in her near picture without a head)
    const T = this.T, K = this._K ?? (this._K = new Float64Array(14)), t0 = performance.now(); let bp = 1e9, i = 0; this._sightAt();
    for (const k0 of order) { let k = low && k0 !== 'two' ? 'far' : k0; if (!this._search(k)) { if (k === k0 || !this._search(k0)) continue; k = k0; } const p = this.pen + i++ * 22; if (p < bp) { bp = p; got = k; for (let j = 0; j < 12; j++) K[j] = T[j]; } if (this.pen <= 24 || k === 'far') break; }   // the first kind whose people stand free; when there is none, the freest
    if ((!got || bp > 110) && Q !== null && (Q.k === 'person' || !got) && this._search('far') && this.pen + 30 < bp) { got = 'far'; for (let j = 0; j < 12; j++) K[j] = T[j]; }
    this.cutMs = Math.max(this.cutMs ?? 0, performance.now() - t0); if (got) for (let j = 0; j < 12; j++) T[j] = K[j];   // (S6: Edmund at the foot of the stair spoke from under the box: no near place was free)
    const S = this.S ?? this.cast[0] ?? null;
    if (this.log.length < 3000) this.log.push([this.sc.area?.id ?? '', this.d?.who ?? '', this.len, kind, got || 'play', String(this.d?.text ?? '').slice(0, 18)]);
    if (!got) { if (!this.free) { this.free = false; } return; }
    const E = this.E; if (this.free && this.mode === 'talk' && this.at === S && Math.abs(T[0] - E[0]) + Math.abs(T[2] - E[2]) < 40 && Math.abs(T[3] - E[3]) + Math.abs(T[5] - E[5]) < 0.12) { this.cutT = Math.max(this.cutT, 1); return; }   // (the same place again: the picture goes on)
    for (let j = 0; j < 12; j++) E[j] = T[j];
    this.kind = got; this.free = true; this.cut = true; this.cutT = 0; this.shotT = 0; this.nCut++; this.sinceTwo = got === 'two' ? 0 : this.sinceTwo + 1; this.drift[0] = this.drift[1] = 0; this.at = S; this.ax = S ? S.x : 0; this.az = S ? S.z : 0; this._halos(S, 0.42);
  }
  _geom() {
    const g = this.sc.game; this.Vw = g.viewW; this.Vh = g.viewH; this.F = FOCAL * (1 + Math.max(0, g.viewH - 540) / 540 * 0.3);
    let b = null; try { b = this.sc.hudKind === 'ui' ? this.sc.hud.metrics().dialog?.box : null; } catch { b = null; }
    if (b && b.h > 20 && b.y > 60) this.boxTop = clamp(b.y / g.viewH, 0.5, 0.9);
  }
  _search(kind) {
    const S = this.S ?? this.cast.find((b) => b.k === 'hero') ?? this._body(this.sc.heroId), L = this.L, T = this.T, F = this.F, Vw = this.Vw, Vh = this.Vh; if (!S) return false;
    const CL = this.CL, over = kind === 'over'; this.cn = 0;
    const hv = clamp(this.boxTop * 0.4, 0.24, 0.31), child = S.hy - S.y < 92;
    const tryIt = (ex, ey, ez, hx, hy, hz, u, v, cost) => {
      if (this.cn >= 260) return;
      const dx = hx - ex, dy = hy - ey, dz = hz - ez, dh = Math.sqrt(dx * dx + dz * dz) || 1;
      const yaw = Math.atan2(dx, dz) - Math.atan((u - 0.5) * Vw / F), pit = Math.atan2(dy, dh) - Math.atan((0.5 - v) * Vh / F * 0.985), fz = Math.cos(yaw) * Math.cos(pit); if (fz < 0.26) return;
      const c = cost + this._blocked(kind, ex, ey, ez, S, L); if (c > 900) return;
      const o = 13 * this.cn++; CL[o] = ex; CL[o + 1] = ey; CL[o + 2] = ez; CL[o + 3] = Math.sin(yaw) * Math.cos(pit); CL[o + 4] = Math.sin(pit); CL[o + 5] = fz; CL[o + 6] = kind === 'two' ? 0.035 : 0.05; CL[o + 7] = hx; CL[o + 8] = hy; CL[o + 9] = hz; CL[o + 10] = Math.sqrt(dx * dx + dy * dy + dz * dz); CL[o + 11] = 60; CL[o + 12] = c;
    };
    const side = (ex, ez, mx, mz) => ((ex - mx) * this.nx + (ez - mz) * this.nz < 0 ? 60 : 0);
    if (kind === 'two' || kind === 'wide') {
      const A = S, O = L ?? S, mx = (A.x + O.x) / 2, mz = (A.z + O.z) / 2, dx = O.x - A.x, dz = O.z - A.z, sep = Math.sqrt(dx * dx + dz * dz); if (kind === 'two' && (!L || sep > 430)) return false;
      const hy = Math.max(A.hy, O.hy) * 0.5 + (A.hy + O.hy) * 0.25, base = Math.atan2(this.nz, this.nx), tall = kind === 'wide' ? 0.3 : 0.5, D0 = Math.max(112 * F / (tall * Vh), (sep + 62) * F / (0.62 * Vw));
      for (const a of [0, 14, -14, 28, -28, 42, -42, 58, -58]) for (const k of [1, 0.84, 1.18, 1.4, 0.7]) for (const up of [16, 44]) {
        const an = base + a * D2R, D = D0 * k, ex = mx + Math.cos(an) * D, ez = mz + Math.sin(an) * D, rx = Math.abs(-Math.sin(an) * dx + Math.cos(an) * dz) / (sep || 1);
        if (sep > 40 && rx < 0.55) continue;   // one would stand behind the other
        tryIt(ex, hy + up, ez, mx, hy, mz, 0.5, hv + 0.02, Math.abs(a) * 0.5 + Math.abs(k - 1) * 40 + (up > 20 ? 12 : 0) + side(ex, ez, mx, mz));
      }
    } else if (kind === 'over') {
      if (!L) return false; const dx = L.x - S.x, dz = L.z - S.z, sep = Math.sqrt(dx * dx + dz * dz), dy = Math.abs(L.hy - S.hy); if (sep < 58 || sep > 205 || dy > 60) return false;
      const base = Math.atan2(dz, dx);
      for (const sg of [1, -1]) for (const th of [30, 24, 38, 46]) for (const add of [104, 92, 122, 146]) {
        const an = base + sg * th * D2R, D = sep * Math.cos(th * D2R) + add, ex = S.x + Math.cos(an) * D, ez = S.z + Math.sin(an) * D;
        // the listener stands at one edge, the speaker's face on the other side of the middle
        const right = Math.sin(wrap(Math.atan2(L.x - ex, L.z - ez) - Math.atan2(S.x - ex, S.z - ez))) > 0;
        tryIt(ex, S.hy + (L.hy - S.hy) * 0.4 + 9, ez, S.x, S.hy, S.z, right ? 0.4 : 0.6, hv + 0.03, Math.abs(th - 30) + Math.abs(add - 104) * 0.4 + side(ex, ez, S.x, S.z));
      }
    } else {
      const f = L ? Math.atan2(L.z - S.z, L.x - S.x) : Math.atan2(S.a3.dz, S.a3.dx), far = kind === 'far', sidev = kind === 'side', A = far ? FAR_A : sidev ? (L === null ? SIDE1 : SIDE2) : kind === 'near' ? [44, 58, 30, 72, 88] : [36, 48, 62, 26, 76, 90], big = child ? 0.9 : 1;
      const D0 = (sidev ? 178 : kind === 'near' ? 142 : 168) * big * (F / 970) * (725 / Vh) ** 0.35;
      for (const sg of [1, -1]) for (const th of A) for (const k of far ? FAR_K : NEAR_K) for (const up of far ? FAR_UP : NEAR_UP) {
        const an = f + sg * th * D2R, D = D0 * k, ex = S.x + Math.cos(an) * D, ez = S.z + Math.sin(an) * D;
        const lk = Math.atan2(Math.cos(f), Math.sin(f)), cy = Math.atan2(S.x - ex, S.z - ez), toR = Math.sin(wrap(lk - cy)) > 0;   // he looks to the right of the picture: he stands left of the middle
        tryIt(ex, S.hy + up, ez, S.x, S.hy, S.z, toR ? 0.41 : 0.59, hv + 0.03, A.indexOf(th) * 7 + Math.abs(k - 1) * 30 + (up > 9 ? 8 : 0) + (L ? side(ex, ez, S.x, S.z) : 0));
      }
    }
    return this._freest(S, kind === 'two' ? L : null, over);
  }
  /** the world's triangles round the two, for this cut */
  _sightAt() { const S = this.S ?? this.cast.find((b) => b.k === 'hero') ?? this._body(this.sc.heroId), L = this.L; if (!S) return; this.sight.gather(L ? (S.x + L.x) / 2 : S.x, L ? (S.z + L.z) / 2 : S.z, S.y); }
  /** of the places in CL the cheapest one from which the people are really seen: -> T, this.pen = how much is still in the way. The cheap ones are looked at first; at most LOOKS of them */
  _freest(S, L, over) {
    const CL = this.CL, T = this.T, n = this.cn, G = this.sight; let best = 1e9, bp = 1e9; this.pen = 1e9; const far = L !== null ? Math.max(0, Math.hypot(S.x - L.x, S.z - L.z) - 255) * 0.5 : 0;   // (two who stand far apart are small in a picture of both)
    for (let q = 0; q < LOOKS; q++) {
      let c = best, i = -1; for (let j = 0; j < n; j++) { const v = CL[j * 13 + 12]; if (v < c) { c = v; i = j; } } if (i < 0) break;
      const o = i * 13; for (let j = 0; j < 12; j++) T[j] = CL[o + j]; CL[o + 12] = 1e9;
      let p = this._covered(T, S, L, 60, over), z = 60;
      if (p > 12 && G.far > 0) {   // what stands before them may be left out: the picture begins behind it, as long as nobody and no ground is cut away with it
        let lim = G.floor - 14; for (const b of this.cast) { const w = (b.x - T[0]) * T[3] + (b.hy - 30 - T[1]) * T[4] + (b.z - T[2]) * T[5]; if (w > 40) lim = Math.min(lim, w - 48); } const w = (S.x - T[0]) * T[3] + (S.hy - 30 - T[1]) * T[4] + (S.z - T[2]) * T[5]; lim = Math.min(lim, w - 48);
        const want = G.far + 4; if (want > 60 && want <= lim) { const p2 = this._covered(T, S, L, want, over) + 7 + G.cut * 260; if (p2 < p) { p = p2; z = want; } }
      }
      if (c + p < best) { best = c + p; bp = p + far; if (this._W === undefined) this._W = new Float64Array(12); for (let j = 0; j < 12; j++) this._W[j] = T[j]; this._W[11] = z; }
    }
    if (best > 1800) return false; for (let j = 0; j < 12; j++) T[j] = this._W[j]; this.pen = bp; return true;
  }
  /** how much of the people stands behind things in the picture that is up (the tools ask: stage_check.mjs) */
  seen() {
    const c = this.sc.cam, G = this.sight, S = this.S ?? this.cast.find((b) => b.k === 'hero') ?? null; if (S === null) return null; this._geom(); this._sightAt(); const L = this.L !== null && this._sees(this.L) ? this.L : null, f = (v) => Math.round(v * 100);
    G.look([c.px, c.py, c.pz, c.fx, c.fy, c.fz], this.F, this.Vw, this.Vh, this.boxTop, S, L, this.near); return { S: [f(G.head[0]), f(G.chest[0]), f(G.hips[0]), f(G.legs[0])], L: L ? [f(G.head[1]), f(G.chest[1]), f(G.hips[1]), f(G.legs[1])] : null, clut: f(G.clut), near: Math.round(this.near) };
  }
  _covered(T, S, L, near, over) {
    const G = this.sight; G.look(T, this.F, this.Vw, this.Vh, this.boxTop, S, L, near); let p = Math.max(0, G.clut - 0.08) * 220;
    for (let b = 0; b < (L ? 2 : 1); b++) p += (b ? 0.75 : 1) * (Math.max(0, G.head[b] - 0.04) * 700 + Math.max(0, G.chest[b] - 0.06) * 330 + Math.max(0, G.hips[b] - 0.08) * 260 + Math.max(0, G.legs[b] - 0.18) * 110);
    // other people: nobody stands between the camera and him who speaks, and he is not shown from behind when he can be shown from the side
    const fl = Math.sqrt(T[3] * T[3] + T[5] * T[5]) || 1, wS = (S.x - T[0]) * T[3] + (S.hy - 24 - T[1]) * T[4] + (S.z - T[2]) * T[5], sS = ((S.x - T[0]) * T[5] - (S.z - T[2]) * T[3]) / fl / Math.max(30, wS), h = this.sc.sim.hero, P = this.sc.people.list;
    const body = (x, y, z) => { const w = (x - T[0]) * T[3] + (y - T[1]) * T[4] + (z - T[2]) * T[5]; if (w > wS - 20 || w < 24) return 0; const s = ((x - T[0]) * T[5] - (z - T[2]) * T[3]) / fl / w, r = 15 / wS + 19 / w; return clamp(1.25 - Math.abs(s - sS) / r, 0, 1); };
    // (and nobody is cut in two by the edge of the picture)
    const edge = (x, y, z) => { const w = (x - T[0]) * T[3] + (y - T[1]) * T[4] + (z - T[2]) * T[5]; if (w < 40 || w > 520) return 0; const s = Math.abs((x - T[0]) * T[5] - (z - T[2]) * T[3]) / fl * this.F / w - this.Vw / 2; return clamp(1.2 - Math.abs(s + 4) * w / this.F / 17, 0, 1) * Math.min(1, 170 / w); };
    // (a foe who is still about does not stand larger in the picture than the one who speaks: candles_lit, a sister's ghost before Sera)
    const front = (x, y, z) => { const w = (x - T[0]) * T[3] + (y - T[1]) * T[4] + (z - T[2]) * T[5]; if (w < 24 || w > wS - 12) return 0; return Math.abs((x - T[0]) * T[5] - (z - T[2]) * T[3]) / fl * this.F / w > this.Vw / 2 + 34 * this.F / w ? 0 : clamp(wS / w - 1.06, 0, 0.8); };
    // (MEND 3: and no bat spreads its wings right behind a head: cloister)
    const wings = (x, y, z) => { const w = (x - T[0]) * T[3] + (y - T[1]) * T[4] + (z - T[2]) * T[5]; if (w < wS || w > wS * 3) return 0; const r = 34 / w + 14 / wS, v = ((y - T[1]) * fl - ((x - T[0]) * T[3] + (z - T[2]) * T[5]) * T[4] / fl) / w - ((S.hy - T[1]) * fl - ((S.x - T[0]) * T[3] + (S.z - T[2]) * T[5]) * T[4] / fl) / Math.max(30, wS); return 0.45 * clamp(1.3 - Math.abs(((x - T[0]) * T[5] - (z - T[2]) * T[3]) / fl / w - sS) / r, 0, 1) * clamp(1.3 - Math.abs(v) / r, 0, 1); };
    const eL = over ? this.L : null; let o = 0, g = 0, big = 0; if (S.k !== 'hero' && !this.seat.on) { o = body(h.x, h.y + 60, h.z); g = edge(h.x, h.y + 60, h.z) * (eL !== null && eL.k === 'hero' ? 0.6 : 1); }
    for (let i = 0; i < P.length; i++) { const q = P[i]; if (q.on && q !== S.p && Math.abs(q.x - S.x) + Math.abs(q.z - S.z) < 700) { o = Math.max(o, body(q.x, (q.y ?? S.y) + 60, q.z)); g += edge(q.x, (q.y ?? S.y) + 60, q.z) * (eL !== null && eL.p === q ? 0.6 : 1); } }
    const Y = this.sc.sim.enemies ?? []; for (let i = 0; i < Y.length; i++) { const q = Y[i]; if (q.dead || q.def?.boss || q === S.e || Math.abs(q.x - S.x) + Math.abs(q.z - S.z) > 600 || Math.abs(q.y - S.y) > (q.def?.fly ? 190 : 60)) continue; if (q.def?.fly) o = Math.max(o, wings(q.x, q.y + 12, q.z)); o = Math.max(o, body(q.x, q.y + 60, q.z)); g += edge(q.x, q.y + 60, q.z) * 0.7; big = Math.max(big, front(q.x, q.y + 60, q.z)); }
    // (nobody stands under the upper edge without a head: knot, Agnes at the table under two bodies · and no third person stands where the one who is spoken to is looked for: church, 'you hold the rope' to the priest)
    const M = this.L, lat = (x, z) => ((x - T[0]) * T[5] - (z - T[2]) * T[3]) / fl, dep = (x, y, z) => (x - T[0]) * T[3] + (y - T[1]) * T[4] + (z - T[2]) * T[5], half = this.Vw / 2 / this.F, top = this.Vh * 0.43 / this.F, up = (x, y, z) => (y - T[1]) * fl - ((x - T[0]) * T[3] + (z - T[2]) * T[5]) * T[4] / fl;
    const seenL = M === null || (() => { const w = dep(M.x, M.hy, M.z); return w > 60 && Math.abs(lat(M.x, M.z)) / w < half - 19 / w; })(), toL = M === null ? 0 : lat(M.x, M.z) - lat(S.x, S.z); let cutH = 0, wrong = 0;
    for (let i = -1; i < P.length; i++) {
      const q = i < 0 ? h : P[i]; if (i < 0 ? S.k === 'hero' || this.seat.on : !q.on || q === S.p) continue; if (over && M !== null && (i < 0 ? M.k === 'hero' : M.p === q)) continue; const y0 = q.y ?? S.y; if (Math.abs(q.x - S.x) + Math.abs(q.z - S.z) > 700 || Math.abs(y0 - S.y) > 110) continue;
      const w = dep(q.x, y0 + 84, q.z); if (w < 70 || w > 900) continue; const s = lat(q.x, q.z) / w; if (Math.abs(s) > half + 6 / w) continue;
      if (up(q.x, y0 + (q.pose === 'kneel' || q.pose === 'cower' ? 66 : 98), q.z) / w > top && up(q.x, y0 + 46, q.z) / w < top) cutH = Math.max(cutH, clamp(1.35 - w / 900, 0.3, 1));
      if (!seenL && !(i < 0 ? M.k === 'hero' : M.p === q) && w > wS * 0.55 && w < wS * 1.8 && Math.abs(toL) > 8 && (s - sS * Math.max(30, wS) / wS) * toL > 0) wrong = 1;
    }
    p += cutH * 110 + wrong * 48;
    p += o * 190 + Math.min(1.5, g) * 26 + big * 240; let ax = S.a3?.dx ?? 0, az = S.a3?.dz ?? 0; if (this.L !== null && (S.k !== 'person' || S.p.turns)) { ax = this.L.x - S.x; az = this.L.z - S.z; } const al = Math.sqrt(ax * ax + az * az) || 1, t = -(ax * T[3] + az * T[5]) / al / fl; return p + Math.max(0, -0.12 - t) * 90;
  }
  /** what stands in the way of this place: 1e4 = it cannot be, else a small cost */
  _blocked(kind, ex, ey, ez, S, L) {
    const sc = this.sc, O = this.box, n = this.boxN, W = sc.W;
    for (let i = 0; i < n; i += 6) if (ex > O[i] - 12 && ex < O[i + 1] + 12 && ey > O[i + 2] - 8 && ey < O[i + 3] + 8 && ez > O[i + 4] - 12 && ez < O[i + 5] + 12) return 1e4;
    const gy = groundAt(W, ex, ez, 1e5), gl = groundAt(W, ex, ez, ey); if (Number.isFinite(gl) && ey < gl + 26) return 1e4; void gy;
    if (this._ray(ex, ey, ez, S.x, S.hy, S.z) || this._ray(ex, ey, ez, S.x, S.hy - 26, S.z)) return 1e4;
    let c = 0; if (this._ray(ex, ey, ez, S.x, S.hy - 50, S.z)) c += 30;
    if (L && kind === 'two' && (this._ray(ex, ey, ez, L.x, L.hy, L.z) || this._ray(ex, ey, ez, L.x, L.hy - 26, L.z))) return 1e4;
    if (L && kind === 'two' && this._ray(ex, ey, ez, (S.x + L.x) / 2, S.hy - 20, (S.z + L.z) / 2)) c += 26;   // (a post between the two)
    const G = this.glow, hx = S.x - ex, hy = S.hy - ey, hz = S.z - ez, h2 = hx * hx + hy * hy + hz * hz || 1;   // a lamp's halo is drawn over what stands in it: no face under one that hangs nearer than he stands
    for (let i = 0; i < G.length; i += 4) {
      const gx = G[i] - ex, gy2 = G[i + 1] - ey, gz = G[i + 2] - ez, t = (gx * hx + gy2 * hy + gz * hz) / h2; if (t < 0.12 || t > 1.06) continue;
      const qx = gx - hx * t, qy = gy2 - hy * t, qz = gz - hz * t, q = Math.sqrt(qx * qx + qy * qy + qz * qz) - 9, R = G[i + 3] * 1.15; if (q < R) c += (1 - q / R) * 130;
    }
    const PL = sc.people.list, h = sc.sim.hero;
    for (let i = -1; i < PL.length; i++) {   // someone else between the camera and a face, or right before the camera
      const p = i < 0 ? h : PL[i]; if (i >= 0 && !p.on) continue; if (i < 0 ? S.k === 'hero' : S.p === p) continue; const isL = L && (i < 0 ? L.k === 'hero' : L.p === p); if (Math.abs(p.y - S.y) > 110) continue;
      const q = this._near2(ex, ez, S.x, S.z, p.x, p.z); if (q < (isL ? 26 : 30)) return 1e4; if (!isL) { const d = Math.hypot(p.x - ex, p.z - ez); if (d < 95) return 1e4; if (q < 60) c += 14; const wx = ex + hx * 1.9, wz = ez + hz * 1.9; if (q > 1e8 && this._near2(S.x, S.z, wx, wz, p.x, p.z) < 26) c += 22;   // (nor another head right behind the speaker's)
        if (L && kind === 'two' && this._near2(ex, ez, L.x, L.z, p.x, p.z) < 28) return 1e4; }
      else if (kind !== 'over' && kind !== 'two') { const d = Math.hypot(p.x - ex, p.z - ez); if (d < 80) return 1e4; if (d < 150) { const w = (p.x - ex) * hx + (p.z - ez) * hz, l = Math.sqrt(hx * hx + hz * hz) || 1, f = w / l, s2 = Math.abs((p.x - ex) * hz - (p.z - ez) * hx) / l; if (f > 20 && s2 / f < 0.5) c += (150 - d) * 0.9; } }   // (his back does not fill a picture that is hers alone)
    }
    const EN = sc.sim.enemies; for (let i = 0; i < EN.length; i++) { const e = EN[i]; if (e.dead || e.state === 'dead' || e === S.e || (L && e === L.e)) continue; if (this._near2(ex, ez, S.x, S.z, e.x, e.z) < 34 || Math.hypot(e.x - ex, e.z - ez) < 110) return 1e4; }
    return c;
  }
  /** distance of (x, z) from the way a -> b on the ground (beyond b: far) */
  _near2(ax, az, bx, bz, x, z) { const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1, t = ((x - ax) * dx + (z - az) * dz) / l2; if (t < 0 || t > 1.02) return 1e9; const qx = ax + dx * t - x, qz = az + dz * t - z; return Math.sqrt(qx * qx + qz * qz); }
  _ray(ex, ey, ez, px, py, pz) {
    const O = this.box, n = this.boxN, dx = px - ex, dy = py - ey, dz = pz - ez;
    for (let i = 0; i < n; i += 6) {
      let t0 = 0, t1 = 0.96, a = 0, q = 0;
      if (dx > 1e-6 || dx < -1e-6) { a = (O[i] - ex) / dx; q = (O[i + 1] - ex) / dx; if (a > q) { const w = a; a = q; q = w; } if (a > t0) t0 = a; if (q < t1) t1 = q; if (t0 > t1) continue; } else if (ex < O[i] || ex > O[i + 1]) continue;
      if (dy > 1e-6 || dy < -1e-6) { a = (O[i + 2] - ey) / dy; q = (O[i + 3] - ey) / dy; if (a > q) { const w = a; a = q; q = w; } if (a > t0) t0 = a; if (q < t1) t1 = q; if (t0 > t1) continue; } else if (ey < O[i + 2] || ey > O[i + 3]) continue;
      if (dz > 1e-6 || dz < -1e-6) { a = (O[i + 4] - ez) / dz; q = (O[i + 5] - ez) / dz; if (a > q) { const w = a; a = q; q = w; } if (a > t0) t0 = a; if (q < t1) t1 = q; if (t0 > t1) continue; } else if (ez < O[i + 4] || ez > O[i + 5]) continue;
      return true;
    }
    return false;
  }
  /** the world as the camera feels it: every box that is drawn, and a post for every standing thing without one */
  _world(W) {
    this.W = W; const V = [], B = W.boxes;
    for (let i = 0; i < B.length; i++) { const b = B[i], P = b.part; if (b.actor || (P && P.t === 'blocker')) continue; if (!b.solid && !b.walk) continue; const y1 = P && (P.t === 'wall' || P.t === 'stairs' || P.collideH) && P.h ? Math.min(b.y1, (P.y ?? 0) + P.h) : b.y1; V.push(b.x0, b.x1, b.y0, y1, b.z0, b.z1); }
    for (const p of this.sc.area?.stage?.parts ?? []) if (p.t === 'prop' && !p.solid && (p.h ?? 0) > 70 && Number.isFinite(p.x) && Number.isFinite(p.z)) { const r = Math.min(18, p.h * 0.1), y = p.y ?? 0; V.push(p.x - r, p.x + r, y, y + p.h, p.z - r, p.z + r); }
    for (const p of this.sc.area?.stage?.parts ?? []) if ((p.t === 'prop' || p.t === 'deco') && p.mesh === 'grave' && Number.isFinite(p.x) && Number.isFinite(p.z)) { const r = Math.max(p.solid ?? 0, (p.h ?? 80) * 0.27), q = (p.solidZ ?? 9) + 4, y = p.y ?? 0; V.push(p.x - r, p.x + r, y, y + (p.h ?? 80), p.z - q, p.z + q); }   // (a gravestone is taller and wider than what one bumps into)
    for (const p of this.sc.area?.stage?.parts ?? []) if (p.t === 'fence' && Number.isFinite(p.x0)) { const y = Number.isFinite(p.y) ? p.y : groundAt(W, (p.x0 + p.x1) / 2, (p.z0 + p.z1) / 2 + 12, 1e5), y0 = Number.isFinite(y) ? y : 0; V.push(Math.min(p.x0, p.x1) - 3, Math.max(p.x0, p.x1) + 3, y0, y0 + (p.h ?? 50) + 6, Math.min(p.z0, p.z1) - 3, Math.max(p.z0, p.z1) + 3); }   // (no place is behind the bars of a fence)
    for (const p of this.sc.area?.stage?.parts ?? []) if (p.t === 'deco' && p.mesh === 'greatanvil') { const y = p.y ?? 0; V.push(p.x - 104, p.x + 84, y + 40, y + 94, p.z - 36, p.z + 36); }   // PIECE 4: (its face is higher and longer than the box he stands on, and the great wheel has no box at all)
    for (const p of W.changing ?? []) if (p.mesh === 'valvewheel') V.push(p.x - 84, p.x + 84, p.y ?? 0, (p.y ?? 0) + 186, p.z - 22, p.z + 22);
    this._halos(null, 1); const GL = W.env?.fx?.glows ?? []; this.GL = GL; this.dimN = 0; this.glow = new Float32Array(GL.length * 4); GL.forEach((g, i) => { this.glow[i * 4] = g.x; this.glow[i * 4 + 1] = g.y; this.glow[i * 4 + 2] = g.z; this.glow[i * 4 + 3] = g.r ?? 60; });
    for (const g of GL) V.push(g.x - 15, g.x + 15, g.y - 24, g.y + 26, g.z - 15, g.z + 15);   // every lit lantern: one that hangs before a face washes it out
    this.box = new Float32Array(V); this.boxN = V.length;
    try { this.sight.warm(this.sc.sim?.hero, this.sc.cam); } catch { /* the first cut does it */ }
  }
  // ───────── index.js _camera: the play camera works on its own state (give), the director's picture goes over it (take) ─────────
  give(c) { const N = this.N; if (!N.on) return; c.px = N.px; c.py = N.py; c.pz = N.pz; c.fx = N.fx; c.fy = N.fy; c.fz = N.fz; c.tx = N.tx; c.tz = N.tz; }
  take(c, q, dt) { try { this._take(c, q, dt); } catch (e) { this._fail(e); c.snap = true; } }   // (a fault in a picture must never stop the game: the play camera goes on)
  _take(c, q, dt) {
    if (this.mode === '' && this.LN.on) { this._lean(c); return; }
    if (this.mode === '' || (this.mode === 'talk' && !this.free)) { if (this.N.on) { this.N.on = false; this._mist(false); } return; }
    const N = this.N, O = this.O; N.px = c.px; N.py = c.py; N.pz = c.pz; N.fx = c.fx; N.fy = c.fy; N.fz = c.fz; N.tx = c.tx; N.tz = c.tz; N.on = true;
    if (this.mode === 'back') {
      this._mist(false);
      this.backT += dt; const u = ease(this.backT / RELEASE), far = Math.abs(O[0] - c.px) + Math.abs(O[2] - c.pz) > 1700;
      if (this.backT >= RELEASE || far) { this.mode = ''; N.on = false; if (far) { q.px = c.px; q.py = c.py; q.pz = c.pz; q.fx = c.fx; q.fy = c.fy; q.fz = c.fz; } return; }
      c.px = O[0] + (c.px - O[0]) * u; c.py = O[1] + (c.py - O[1]) * u; c.pz = O[2] + (c.pz - O[2]) * u; this._dir(c, O[3] + (c.fx - O[3]) * u, O[4] + (c.fy - O[4]) * u, O[5] + (c.fz - O[5]) * u); return;
    }
    if (this.mode === 'film') {
      const g = this.film.G[this.seg], u = this.filmT / g[0], last = this.seg === this.film.G.length - 1, a = g[1], b = g[2], l = g[3], m = g[4];
      let p = last ? (u < 1 ? 1 - (1 - u) ** 1.7 : 1) : 0.82 * u + 0.18 * ease(u); if (last && u > 1) p = 1 + 0.12 * (1 - Math.exp(-(this.filmT - g[0]) / 6)); else if (last) p *= 1;
      c.px = a[0] + (b[0] - a[0]) * p; c.py = a[1] + (b[1] - a[1]) * p; c.pz = a[2] + (b[2] - a[2]) * p; c.tx = l[0] + (m[0] - l[0]) * p; c.tz = l[2] + (m[2] - l[2]) * p; this._dir(c, c.tx - c.px, l[1] + (m[1] - l[1]) * p - c.py, c.tz - c.pz);
      O[0] = c.px; O[1] = c.py; O[2] = c.pz; O[3] = c.fx; O[4] = c.fy; O[5] = c.fz; this._mist(false);
      if (this.cut) { this.cut = false; q.px = c.px; q.py = c.py; q.pz = c.pz; q.fx = c.fx; q.fy = c.fy; q.fz = c.fz; }
      return;
    }
    const E = this.E, D = this.drift, b = this.at; this._mist(this.mode === 'talk' && this.sh === null && this.kind !== 'two' && this.kind !== 'wide');
    if (b) { const kx = b.x - this.ax, kz = b.z - this.az, k = 1 - Math.exp(-dt * 5); D[0] += (kx - D[0]) * k; D[1] += (kz - D[1]) * k; }   // (someone who walks takes the picture along)
    if (this.sh !== null) {   // PIECE 2: a picture that is set: it goes from the first place to the second, slower and slower
      const s = this.sh, a = s[0], b2 = s[1], l = s[2], m = s[3], p = 1 - Math.exp(-this.shotT / (s[4]?.secs ?? Math.max(3.5, this.len / 14)) * 1.8);
      c.px = a[0] + (b2[0] - a[0]) * p; c.py = a[1] + (b2[1] - a[1]) * p; c.pz = a[2] + (b2[2] - a[2]) * p; c.tx = l[0] + (m[0] - l[0]) * p; c.tz = l[2] + (m[2] - l[2]) * p; this._dir(c, c.tx - c.px, l[1] + (m[1] - l[1]) * p - c.py, c.tz - c.pz);
      O[0] = c.px; O[1] = c.py; O[2] = c.pz; O[3] = c.fx; O[4] = c.fy; O[5] = c.fz; if (this.cut) { this.cut = false; q.px = c.px; q.py = c.py; q.pz = c.pz; q.fx = c.fx; q.fy = c.fy; q.fz = c.fz; }
      return;
    }
    const dur = Math.max(4, this.len / 14), u = 1 - Math.exp(-this.shotT / dur * 1.6), p = E[6] * u;
    c.px = E[0] + (E[7] - E[0]) * p + D[0]; c.py = E[1] + (E[8] - E[1]) * p; c.pz = E[2] + (E[9] - E[2]) * p + D[1]; c.fx = E[3]; c.fy = E[4]; c.fz = E[5]; c.tx = E[7]; c.tz = E[9];
    O[0] = c.px; O[1] = c.py; O[2] = c.pz; O[3] = c.fx; O[4] = c.fy; O[5] = c.fz;
    if (this.cut) { this.cut = false; q.px = c.px; q.py = c.py; q.pz = c.pz; q.fx = c.fx; q.fy = c.fy; q.fz = c.fz; }
  }
  /** how much of the picture is the director's now (1 = all of it, 0 = the play camera's) */
  get k() { return this.mode === 'talk' || this.mode === 'film' ? (this.free || this.mode === 'film' ? 1 : 0) : this.mode === 'back' ? 1 - ease(this.backT / RELEASE) : 0; }
  /** the light on one who takes part, over what the scene worked out for the place (index.js _bodyTint, people.js draw): the strongest lamp near him comes a little round
   *  to the side the camera sees, never less than a soft key; his shadow side is lifted a little; a face is never burnt out. The scene's own values are the base. */
  light(b, o) {
    const k = this.k; if (k <= 0 || !o) return; const t = o.tint, lp = o.lamp, c = this.sc.cam, l = t[0] * 0.3 + t[1] * 0.59 + t[2] * 0.11;
    const f = 1 + ((l < 0.78 ? Math.min(1.45, 0.78 / Math.max(0.2, l)) : l > 1 ? 1 / l : 1) - 1) * k; t[0] *= f; t[1] *= f; t[2] *= f;
    const ll = lp[4] * 0.3 + lp[5] * 0.59 + lp[6] * 0.11, night = this.sc.area?.era === 'now', want = 0.42, add = Math.max(0, want - ll) * k;
    const w = ll / (ll + 0.35), sx = c.fz, sz = -c.fx, sg = lp[0] * sx + lp[2] * sz >= 0 ? 1 : -1;   // the camera's right hand; the key stays on the side the lamp is on
    let kx = -c.fx * 0.62 + sx * sg * 0.7, ky = 0.5, kz = -c.fz * 0.62 + sz * sg * 0.7;
    const m = k * 0.75, back = lp[0] * -c.fx + lp[2] * -c.fz; const q = w * (back < 0 ? 0.35 : 1);
    kx = kx * (1 - q) + lp[0] * q; ky = ky * (1 - q) + lp[1] * q; kz = kz * (1 - q) + lp[2] * q; const n = Math.sqrt(kx * kx + ky * ky + kz * kz) || 1;
    lp[0] += (kx / n - lp[0]) * m; lp[1] += (ky / n - lp[1]) * m; lp[2] += (kz / n - lp[2]) * m;
    if (ll > 0.06) { const r = add / ll; lp[4] += lp[4] * r; lp[5] += lp[5] * r; lp[6] += lp[6] * r; } else { lp[4] += add * (night ? 1.02 : 1.1); lp[5] += add * (night ? 0.98 : 0.98); lp[6] += add * (night ? 1.02 : 0.8); }
    const l2 = lp[4] * 0.3 + lp[5] * 0.59 + lp[6] * 0.11; if (l2 > 0.6) { const r = 1 + (0.6 / l2 - 1) * k; lp[4] *= r; lp[5] *= r; lp[6] *= r; }
    const T = t[0] * 0.3 + t[1] * 0.59 + t[2] * 0.11 + 0.8 * (lp[4] * 0.3 + lp[5] * 0.59 + lp[6] * 0.11); if (T > 1.08) { const r = 1 + (1.08 / T - 1) * k; t[0] *= r; t[1] *= r; t[2] *= r; lp[4] *= r; lp[5] *= r; lp[6] *= r; }   // both together: a white shirt beside a lamp stays a shirt
  }
  /** the HUD of this frame (index.js render): bars above and below, the HUD's own pieces step back, the dialogue box, the cards and the banners stay. own = the HUD has a canvas of its own over the picture */
  hud(c, s, own) {
    const H = this.sc.hud, Vw = s.viewW, Vh = s.viewH, bh = Math.round(Vh * 0.068 * this.bar), X = this.X;
    const bars = () => { if (bh > 0) { c.fillStyle = '#000'; c.fillRect(0, 0, Vw, bh); c.fillRect(0, Vh - bh, Vw, bh); } };
    if (!own) bars();
    const was = s.cross, past = was !== null && was !== undefined && was.turn >= 1 && this.hudK <= 0;   // a crossing whose badge has turned waits for the controls to come back: a talk that begins there keeps them away, and the badge stood on the black bar until its last page
    if ((was && !past) || s.message || this.sc.hudKind !== 'ui' || this.hudK >= 1 || (!own && this.hudK > 0.5)) H.draw(c, s);
    else {
      const era = this.sc.area?.era ?? 'now', q = H.modal === 'pause' ? -1e4 : 118;   // (the book opened during a cut is drawn whole: its icon stands in that corner)
      X.k = own ? this.hudK : 0; X.from = X.to = era; s.cross = X;
      c.save(); c.beginPath(); c.rect(0, 0, Vw, Vh); c.rect(0, 0, q + (s.safe?.l ?? 0), q + (s.safe?.t ?? 0)); c.clip('evenodd');
      try { H.draw(c, s); } finally { s.cross = null; c.restore(); }
      if (this.cardT > 0 && this.hudK <= 0) {   // what has just been given, or a title: drawn alone, over the picture
        const D = H.metrics().dialog; if (!D || !D.choices) { const y1 = D ? D.box.top : Vh, x1 = Math.max(Vw * 0.3, (s.safe?.l ?? 0) + 372), ym = Math.min(y1, 172); c.save(); c.beginPath(); c.rect(x1, bh, Vw - x1, ym - bh); c.rect(Vw * 0.3, ym, Vw * 0.7, y1 - ym); c.clip(); const p = s.prompts, b = s.boss, z = s.section, e = s.enemies, u = s.numbers; s.boss = null; s.section = null; s.enemies = null; s.numbers = null; try { H.draw(c, s); } finally { s.prompts = p; s.boss = b; s.section = z; s.enemies = e; s.numbers = u; c.restore(); } }   // (the place's own line reaches past the edge of this window: its tail "적 4" stood in the picture; the ring of the foe he had locked on hung on the queen while she said farewell)
      }
      if (past) s.cross = was;
    }
    const n = this.N1; if (n.k < n.len) this._name(c, s, n);
    if (own && bh > 0) { c.globalCompositeOperation = 'destination-over'; bars(); c.globalCompositeOperation = 'source-over'; }
  }
  _name(c, s, n) {   // the name of the queen: low on the left, a thin line under it; of a kind of enemy he sees for the first time: in the free upper middle (VERIFY3: at 0.74 it lay over the hero's boots)
    const Vw = s.viewW, Vh = s.viewH, a = Math.min(1, n.k / 0.28, (n.len - n.k) / 0.3), z = Math.round(Vh * (n.s ? 0.058 : 0.043)), x = Math.round(n.mid ? Vw * 0.5 : Vw * 0.075 + (s.safe?.l ?? 0)), y = Math.round(Vh * (n.mid ? 0.25 : 0.8)); if (a <= 0) return;
    c.save(); c.globalAlpha = a; c.textAlign = n.mid ? 'center' : 'left'; c.textBaseline = 'alphabetic'; c.shadowColor = 'rgba(0,0,0,0.85)'; c.shadowBlur = 10;
    c.font = `800 ${z}px ${FONTS.title}`; c.fillStyle = '#f3e9d2'; c.fillText(n.t, x, y); const w = c.measureText(n.t).width;
    const x0 = n.mid ? x - w / 2 - z : x; c.shadowBlur = 0; const g = c.createLinearGradient(x0, 0, x0 + w + z * 2, 0); g.addColorStop(0, n.mid ? 'rgba(214,184,120,0)' : 'rgba(214,184,120,0.95)'); g.addColorStop(0.5, 'rgba(214,184,120,0.9)'); g.addColorStop(1, 'rgba(214,184,120,0)'); c.fillStyle = g; c.fillRect(x0, y + z * 0.28, (w + z * 2) * ease(n.k / 0.5), 1.6);
    if (n.s) { c.shadowBlur = 8; c.font = `600 ${Math.round(z * 0.48)}px ${FONTS.title}`; c.fillStyle = '#cdbf9f'; c.fillText(n.s, n.mid ? x : x + 2, y + z * 1.02); }
    c.restore();
  }
  _mist(on) {   // the ground behind a face lies a little further back in the area's own mist
    const F = this.sc.W?.fog; if (!F) return; if (this.fog !== F) { this.fog = F; this.fog0 = F.near; }
    F.near = on ? Math.min(this.fog0, this.E[10] + 130) : this.fog0;
  }
  _dir(c, x, y, z) { const l = Math.sqrt(x * x + y * y + z * z) || 1; c.fx = x / l; c.fy = y / l; c.fz = z / l; }
}
