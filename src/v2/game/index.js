// v2g — the real game scene (P1, milestone M1). docs/v2/ENGINE_API.md is the contract for the other lanes.
//   glr.js     world renderer (static meshes + dynamic ground decals)     charr.js  skinned characters (flash, dissolve, fx lights)
//   cast.js    one GPU model per kind, one Rig + Animator per instance    magic.js  enemy shots as 3D effects
//   area.js    area loading seam    hud.js  built-in minimal HUD    perf.js  saved performance settings    seams.js  lane switches
// Rules come only from src/v2/play (Sim, TUNE, KINDS, driveHero, driveActor). Effects: src/v2/fx. Sound + feel table: src/v2/feel.
// Nothing flat: every character is a 3D model, shots are effects, prop cards of the stage are not drawn.
// Picture layers: WebGL canvas UNDER the (alpha) game canvas when the shell allows it ('under'); otherwise the B way ('layer').
// 60 Hz ticks, drawn on every display frame with interpolation (game.alpha). No allocation in the tick / draw paths.
import { Scene, STEP } from '../../core/game.js';
import { input } from '../../core/input.js';
import { assets, ASSET_ROOT } from '../../core/assets.js';
import { sectionAt } from '../b/world.js';
// the scene's own copy of B's groundAt (the same loop). B's function also runs while the stage is compiled, on boxes of mixed key
// layouts, and stays on the engine's slow generic read afterwards (a number object per field read: about 10-20 KB a frame through the
// shadows). This copy only ever sees the uniform boxes made by area.js uniformBoxes().
function groundAt(W, x, z, yMax = Infinity) { let g = -Infinity; const B = W.boxes; for (let i = 0; i < B.length; i++) { const b = B[i]; if (x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1 || !b.walk) continue; if (b.y1 <= yMax && b.y1 > g) g = b.y1; } return g; }
import { KIT_TEX } from '../env/mats.js';
import { Sim, TUNE, KINDS, driveHero, driveActor } from '../play/index.js';
import { drivePerson, warmMotion } from '../play/motion.js';   // BODY: the townspeople's feet, knees and heads (docs/v2/ANIM_LIBRARY.md 11)
import { driveHero as PLACEHOLDER_DRIVE_HERO } from '../char3d/hero3d.js';
import { createFx, PRESET_IDS, hurtFlash, HURT_RIM_T, dissolveK } from '../fx/index.js';
import { createWhip, WhipRenderer, whipFx, driveWhip } from '../whip/index.js';
import { RB, Q } from '../fx/engine.js';
import { feel, FLAG } from '../feel/index.js';
import { bindFxSound } from '../feel/fxbridge.js';
import { GLR, SpriteBatch } from './glr.js';
import { Shadows } from './shadows.js';   // LIGHT
import { drawWindowSprites, buildWindows, writeWindows } from './windows.js';   // LIGHT
import { CharRenderer } from './charr.js';
import { Cast } from './cast.js';
import { loadArea, hasArea, flagsThatOpen, roomOf, kitTexPath, DEFAULT_AREA, TEST_AREA, worldInfo, freeSpot } from './area.js';
import { drawDecalSprites as drawEnvDecals, DECAL_ALPHA } from '../env/decals.js';
import { People, LINES } from './people.js';
import { Anchors } from './anchors.js';
import { Res } from './res.js';
import { createBuiltinHud } from './hud.js';
import { readPerf, frac } from './perf.js';
import { APP_3D } from '../../core/build_target.js';   // TITLE
import { shake as shakeSetting, brightK } from '../title/settings.js';   // TITLE: how much the camera shakes · how bright the picture is
import { UI_LOADER, UI_DEFAULT, STORY_LOADER } from './seams.js';
import { understands, playData, NEWER_SAVE } from './piece.js';   // PIECE 2: is this saved game one this app knows; the shape of the rules' new events (DATA_FORMAT 15)
import { StoryHost, readSave, clearSave } from './storyhost.js';   // STORY HOOK: the story plug-in, the save, the crossing (docs/v2/ENGINE_API.md 8-10)
import { elementOf, shotAttach, shotMove, shotDetach, shotImpact, shotElement, Magic } from './magic.js';
import { Parts, planParts } from './parts.js';   // PIECE 2: gates, shutters, hedges that move when their flag turns (docs/v2/ENGINE_API.md 15)
import { PARTS_LIVE, hiddenAt } from '../world/live.js';
import { Movers } from './movers.js';   // PIECE 4: leans, plates, still fire, fog (docs/v2/ENGINE_API.md 16)
import { Stilled } from './stilled.js';   // PIECE 2: the stopped figures (docs/v2/ENGINE_API.md 15)
import { Mirrors } from './mirrors.js';   // PIECE 2: what the glasses show (the plain pictures)
import { UltShow } from './ultshow.js';   // ULT: the show of the great blow and of the bell's blow (docs/v2/FX.md 19)
import { LightsLayer } from './lights.js';   // PIECE 2: flames, lit mirrors, the amber rim, the wind; what a night remembers of them (docs/v2/ENGINE_API.md 15)
import { NightFx } from './nightfx.js';   // PIECE 2 (MAGIC): the bride, the maid, the nun, the beams, the stands
import { Breakables } from './breakables.js';   // BREAK: jars, crates, barrels, their pieces and what drops out of them (docs/v2/ENGINE_API.md 13)
import { Crossing } from './crossing.js';   // CROSSING: the bell crossing as a staged moment — ring, passage, reveal (docs/v2/ENGINE_API.md 12.3)
import { Ambience } from './ambience.js';   // AMBIENCE: the bed of each night, sounds of places, steps of the others, how far forward the music stands (docs/v2/SOUND_FEEL.md 20)
import { Duo } from './duo.js';   // PIECE 2 (SERA-SWAP): who is played (docs/v2/ENGINE_API.md 15.10)
import { AllyShow } from './allyshow.js';   // PIECE 4 (CALL)
import { modelOf } from '../char3d/standins.js';
import { Chapter } from './chapter.js';   // CHAPTER: the last rest spot, the queen's flight · chase · return, the ending card (docs/v2/ENGINE_API.md 12.4)
const WAKE_NEAR = 200;   // px: a sleeping enemy this close (in sight, on his level) sets off its group's wake trigger (see _sync)
const SKY_CAP = 96;   // rows of the 512-row sky canvas above the painted picture: its top row melting into the area's sky.top (see _sky)

const FOCAL = 880, NEAR = 60, FAR = 24000, DIE_T = 0.9, HERO_MODEL = 'kael';
const ANIM_MID2 = 900 * 900, ANIM_FAR2 = 1700 * 1700;   // squared distances (from the camera target) where enemy poses drop to 30 Hz / 15 Hz
const TURN_RUN = 17.5, TURN_ACT = 34;   // rad/초: 달리며 반대로 도는 데 약 0.18초(예전 15 — 규칙의 turnRate · pivotRate 17.4 를 따른다), 공격이 판정 쪽으로 몸을 돌릴 때 0.09초
const TEX_SRC = {
  flag: { src: 'tex/tex_mossy_stone', desat: 0.35 }, block: { src: 'tex/tex_castle_stone' }, brick: { src: 'tex/tex_wet_stone', desat: 0.8 },
  wood: { src: 'tex/tex_wood' }, dirt: { src: 'tex/tex_dirt' },
};
const RIM_SAFE = new Float32Array(5), SAFE_COL = [0.62, 0.98, 1.6, 1.2];   // MEND2: the edge of a hero who cannot be hurt just now ([4] = how strong it is in this tick)
const RIM_BRIDE = [1.45, 1.1, 0.85, 0.55], RIM_SIL = [0.5, 0.75, 1.15, 0.62], RIM_SILF = [1.35, 0.7, 0.55, 0.9];   // MEND3: the thin edge of a hidden hero, of a hidden foe
const RIM_LOCKED = [0.85, 1.2, 1.8, 1.5];   // MEND2: ... and with a clear cold edge
const SEEN = 0.86;   // MEND2: the least a locked-on ghost is drawn with (TUNE.lockSeen in the rules asks the same of a new target)
const WORD = 'word';   // MEND2: a number that is a word (「거울이 막습니다」): ui/hud.js bakeNumber
const HIDE_BTNS = ['sub', 'skill2', 'swap', 'mount', 'guard', 'lock', 'auto', 'maptog', 'bag'];   // v1 pad buttons with no meaning here (pause = leave, fullscreen stay). skill1 = the whip skill and ult = the bell stay: without them the old pad cannot ring the bell or use a whip ring (INTEGRATE-VERIFY)
const HIDE_ULT = HIDE_BTNS.filter((q) => q !== 'skill2');   // ULT: the old pad shows the great blow in the place of the second skill (named by padFaces)
const DASH_TRAIL = RB({ mode: 1, life: 0.24, width: 58, col: [0.45, 0.8, 2.2, 0.5] });
const WHENS = ['leans', 'plates', 'grates', 'flames', 'stillFires', 'heats'];   // PIECE 4: the lists whose rows may have a `when`
const FIGHT_SHUT = new Set(['story:sidegate']);   // ways that a fight has shut (p2_events.js lockExit): pushing against one says what opens it
const WARN_COL = [1.5, 0.3, 0.14, 0.5], WARN_BREAK = [1.2, 0.24, 1.4, 0.5], WARN_AIR = [1.5, 0.6, 1.7, 0.7];   // attack warnings on the ground: red = can be guarded, violet = cannot; the ring in the air of a scream
const CRACK_K = { L: 0.7, M: 1, H: 1.3, F: 1.6 };   // strength of the lash's crack by the move's strength (docs/v2/WHIP.md 7-3)
const SUN = [0.56, 0.56, 0.62], AMB = [0.76, 0.77, 0.84], RIM_HERO = [0.6, 0.7, 1, 0.5], RIM_NEAR = [0.6, 0.7, 1, 0.5], RIM_SERA = [0.95, 0.74, 0.5, 0.34], RIM_BRAN = [1.0, 0.66, 0.36, 0.44], RIM_WARN = [1.7, 0.35, 0.2, 0.85], RIM_ENEMY = [0.55, 0.65, 0.9, 0.35], RIM_HIT = [1.6, 1.3, 0.9, 0.42], RIM_PEOPLE = [0.6, 0.66, 0.85, 0.3], RIM_NONE = [0, 0, 0, 0], RIM_QUEEN = [0.6, 1.15, 1.5, 1.1];   // LOOK2: the queen's pale dress had exactly the brightness of her blue floor: she wears a cold bright edge of her own
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const hyp = (x, y, z = 0) => Math.sqrt(x * x + y * y + z * z);   // Math.hypot makes a temporary array per call in V8
const wrapPi = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
const PX = new Uint8Array(4);
const LQ = new Float64Array(5), QC = new Float64Array(5), SQ = new Float64Array(6);   // PERF: what _lay, quadC and _shadow are given
const HU = { u0: 0.5, v0: 0.5, u1: 0.5, v1: 0.5 };   // the part of the glow's picture that is left when a wall cuts the halo (_glows)
// The whip module (src/v2/whip, another lane's folder) calls Math.hypot about 40 times per tick and per drawn frame; V8's built-in makes a
// temporary array per call (measured in the page: 25-45 KB of garbage per frame). While the whip's own code runs, the scene lends it a
// plain square-root version (same result for the 2 and 3 finite arguments the module passes) and puts the built-in back right after.

/** PIECE 2 (MAGIC): who sounds and sparks otherwise than the rules' material says: the maid of the glass, the bride young and old */
const skinOf = (e) => (e.kind === 'mirror_maid' ? 'glass' : e.kind === 'elsebeth' ? (e.bphase === 2 ? 'husk' : 'gown') : e.kind === 'ember_knight' || e.kind === 'gareth' ? (e.glow >= 0.5 ? 'ember' : 'iron') : null);
// the red of a wind-up begins at the outline and floods the body only in its last third: what the arm and the weapon do stays readable (left_ch1, MAGIC)
const RIM_W = [1.8, 0.32, 0.18, 0.5];
function warnRim(e) { const A = e.atk, k = A && A.windup > 0 && e.phase === 'windup' ? clamp(e.tele > 0 ? e.tele : e.stateT / A.windup, 0, 1) : 1; RIM_W[3] = A && e.phase === 'recover' ? 0.3 : k < 1 ? 0.4 + 0.45 * k * k * k : RIM_WARN[3]; if (e.kind === 'ghost_nun') RIM_W[3] *= 0.32; else if (e.kind === 'gareth') RIM_W[3] *= 0.4; return RIM_W; }
export default class V2Game extends Scene {
  constructor(game) {
    super(game);
    this.showPad = true; this.padHideButtons = HIDE_BTNS;
    this.glUnder = true;          // game.render() clears instead of filling black when the shell canvas has alpha
    this.everyFrame = true;       // draw on every display frame (core/game.js flag)
    this.ready = false; this.glError = null; this.glr = null;
  }
  // ───────────────────────── enter / exit ─────────────────────────
  enter(params) {
    const g = this.game;
    this.perf = readPerf(); this.everyFrame = this.perf.everyFrame; this.res = new Res(this.perf); this._lastDraw = 0;
    this.mode = g.canvasAlpha ? 'under' : 'layer';
    try { globalThis.localStorage?.setItem('bn.v2.under', '1'); } catch { /* private mode */ }   // next launch boots with an alpha canvas
    this.story = typeof params?.story === 'function' ? params.story : null; this.ui = { dialog: null }; this.locked = false;
    this.area = null; this.W = null; this.sim = null; this.fx = null; this.cr = null; this.cast = null; this.hud = createBuiltinHud();
    this.parts = new Parts(this); this.lights = new LightsLayer(this); this.mov = new Movers(this); this.still = new Stilled(this); this.night = new NightFx(this); this.glass = new Mirrors(this); this.brk = new Breakables(this); this._graceT = 0;   // BREAK: breakables + the coin count; _graceT = untouchable seconds after a save is restored
    this.people = new People(); this.anchors = new Anchors(); this.flags = new Set(); this.hidden = new Map(); this.lockOv = new Map(); this.storyFlag = null; this.worldFlags = {};
    this._use = false; this._ringTap = false; this._heroHid = false; this._sil = new Float32Array(2); this._silM = null; this._silPale = false; this._silA = 0.34; this._parryT = -9.5; this._occ = new Float32Array(0); this._occN = 0; this._caps = { skill: false, bell: false, ult: false }; this._moon = -1; this.padFaces = { skill1: { label: '등불' }, skill2: { label: '필살기', k: 0, full: false }, ult: { label: '종' } }; this.padWords = { dash: '구르기' }; /* ULT: what the old pad writes on its buttons (core/touchpad.js faceOf, wordOf) */ this._offT = 0; this._go = null; this.fadeA = 0; this.fadeTo = 0; this._flagFn = (n) => this.flag(n); this._useFn = () => { this._use = true; }; this._skyKey = ''; this._peopleN = 0;
    this.heroA = null; this.actors = []; this.pool = new Map(); this._ERef = null;
    // STORY HOOK (storyhost.js): the plugged-in story, what each night remembers (fallen enemies, fired triggers), the crossing in progress and its veil
    this.host = null; this.nights = new Map(); this.xing = null; this.veil = '#000'; this._veilUnder = false; this._carry = null; this._armT = 0; this._holdT = 0; this._quiet = false; this._lastArea = ''; this._refused = false; this._reraise = false; this._owe = ''; this._hostErr = false;
    this.amb = new Ambience(this);   // AMBIENCE
    this.cx = new Crossing(this);   // CROSSING: the staged bell crossing (crossing.js); state.cross is what the HUD reads while it runs
    this.ch = new Chapter(this);    // CHAPTER: what the scene remembers and stages for chapter 1 (chapter.js)
    this.duo = new Duo(this);       // PIECE 2 (SERA-SWAP)
    this.ally = new AllyShow(this); // PIECE 4 (CALL): he who is called
    this.ult = new UltShow(this);   // ULT
    this.mg = new Magic(this);      // MAGIC: the scene's side of the chapter's magic - the echo's finds, the marks of revealed and held ghosts, Sera's lantern, the knell's flares and lights (magic.js)
    this.bridge = bindFxSound(feel); this.feelN = 0; this.lastFeel = null; this._actE = null; this._simSteps = false;
    this.shotL = new Array(32).fill(null); this.shotN = 0;
    // the whip Vigilia (src/v2/whip, docs/v2/WHIP.md 7): simulated from the hero's hand every tick, drawn right after the characters
    this.rope = null;   // PIECE 2: the rope of the anchor bell while somebody pulls it (rope.js; made by stagecam.js ring())
    this.whip = null; this.wr = null; this.whipLink = null; this._whipTier = ''; this._whipReset = true; this._whipVp = [0, 0]; this._hitSnap = false;
    this.whipHand = { x: 0, y: 0, z: 0, dx: 0, dy: 1, dz: 0, bx: 0, by: 0, bz: 0, br: 12, bh: 104, fx: 1, fz: 0, ground: 0 };
    this.whipPullE = null; this.whipPull = { x: 0, y: 0, z: 0, r: 12 }; this.whipCrack = { x: 0, y: 0, z: 0, strength: 1 };
    this._aimPts = new Float32Array(12);   // WHIP3: who the rules expect the running strike to reach (sim.strikePreview -> whip.aim, once a tick in _sync)
    this._whipEv = (n, e) => { const L = this.whipLink; if (!L) return; if (n === 'ring') { if (TUNE.bellHit && this.sim.hero.act === 'echo') return; /* ULT: the bell of light says it (ultshow.js bell) */ const s = L.sound; L.sound = false; L.onEvent(n, e); L.sound = s; } else L.onEvent(n, e); };   // the bell's sound comes from the rules (holy.bell / bell.toll): only the picture of the whip's ring here
    this.cam = { yaw: 0, pitch: 0.35, dist: 800, lookY: 60, leadX: 0, leadZ: 0, face: 1, tx: 0, ty: 0, tz: 0, px: 0, py: 300, pz: -700, snap: true, fx: 0, fy: -0.3, fz: 0.95, zf: null, ck: 0, tallK: 0.4, minX: -1e5, maxX: 1e5, lastCenter: null, bx: 0, bz: 0 };
    this.camP = { px: 0, py: 300, pz: -700, fx: 0, fy: -0.3, fz: 0.95 };
    this.vp = new Float32Array(16); this.eye = new Float32Array(3); this.eye0 = new Float32Array(3); this.camR = new Float32Array(3); this.camU = new Float32Array(3); this.camF = new Float32Array(3);
    this.fxCam = { vp: this.vp, eye: this.eye, right: this.camR, up: this.camU, fwd: this.camF };
    this.env = { vp: this.vp, eye: this.eye, fog: null, sunDir: new Float32Array(3), sun: SUN, amb: AMB };
    this.A = 1; this.focal = FOCAL;
    this.samples = new Float32Array(300); this.sampleN = 0; this.sorted = new Float32Array(300); this.updMs = 0;
    this.inp = { mx: 0, mz: 0, jump: false, jumpHeld: false, attack: false, attackHeld: false, dash: false, guard: false, lockNext: false, jumpUsed: false, skill: false, skillHeld: false, bell: false, bellHeld: false, ult: false };
    this.people.prompt.onTap = this._useFn; this._talkT = 0;
    this.numbers = []; for (let i = 0; i < 16; i++) this.numbers.push(frac({ on: false, x: 0, y: 0, z: 0, str: '', color: '#fff', t: 0, big: false, e: null, side: 1, up: 0, lift: 0.5, at: -1 }));
    this.P12 = new Float32Array(12); this.tmpA = new Float32Array(3); this.tmpB = new Float32Array(3); this.tint = new Float32Array(3); this.pos = { x: 0, y: 0, z: 0 }; this.pr = { x: 0, y: 0, w: 0 };
    this.visY = 0; this.visYP = 0; this.stride = 0; this._mv = null; this._rb = -1; this._swung = false; this._turnDir = 0; this._turnHold = 0; this.tickN = 0; this._dashRb = -1; this._secId = ''; this._deaths = 0; this._ts = 1; this.doneT = 0; this._restored = 0;
    this.c3 = { draws: 0, tris: 0, drawn: 0, culled: 0 }; this.envStat = { chunks: 0, tris: 0, draws: 0 };
    this.layer = { hud: null, hctx: null, timer: 0, shown: true, cw: 0, ch: 0, iw: 0, ih: 0, force: true };
    this.fired = new Set();
    this.homes = new Set();   // PIECE 4: brothers who have gone back to their posts (storyhost.js _stirred lets them sleep)
    this._bossS = { id: 0, name: '', hp: 0, hpMax: 1, sub: '', stagger: 0, phase: 1, kneel: false, fled: false, staggered: false }; this._modelJobs = new Set(); this._doneN = 0; this._condN = 0; this._hide = null; this._occL = null;
    const sc = this;
    this.state = {
      viewW: g.viewW, viewH: g.viewH, safe: g.safe ?? { l: 0, t: 0, r: 0, b: 0 }, scale: g.scale, time: 0, hero: null, heroHpMax: TUNE.heroHp ?? 100,
      area: { id: '', name: '', era: 'now' }, night: 'now', section: { id: '', label: '' }, enemies: [], enemiesLeft: 0, yardLeft: 0, numbers: this.numbers, numberN: 0,
      project: (x, y, z, out) => sc.project(x, y, z, out), done: false, doneT: 0, loading: true, message: '', message2: '', debug: this.perf.debug,
      debugLine: () => sc._debugLine(), stats: () => sc.stats(), dialog: null,
      candles: { lit: 5, max: 5 }, resonance: { value: 0, cells: 3, max: undefined }, left: 0, prompts: this.people.none, boss: null, objective: '', coins: 0, cross: null,
      pad: { skill: { mode: 'hook', cd: 0, disabled: true }, bell: { mode: 'short', charge: 0, cd: 0, disabled: true, none: false }, roll: { cd: 0, disabled: false }, attack: { mode: 'whip', disabled: false }, jump: { disabled: false }, lock: { disabled: false }, burst: { gone: true, k: 0, full: false } },
    };
    try { this.glr = new GLR({ forceGL1: /[?&]v2gl=1(&|$)/.test(globalThis.location?.search ?? ''), antialias: this.res.aa, aniso: this.perf.aniso || (this.res.aa ? (this.perf.tier === 'high' ? 8 : 4) : 1) }); } catch (e) { this.glError = String(e?.message ?? e); console.warn('[v2g]', this.glError); }
    if (this.glr) {
      this._attach();
      this._boot(params).catch((e) => { if (!this.glr) return; this.glError = String(e?.message ?? e); console.error('[v2g] load failed', e); });   // (left the scene while loading: nothing to report)
    }
    this.hudKind = 'builtin';
    if (UI_LOADER && (this.perf.ui ?? UI_DEFAULT)) this._loadUi();
    try { feel.preload(); } catch { /* no audio yet */ }
    this._api();
  }
  exit() {
    if (this.host) { try { this.host.saveNow('leave'); this.host.release(); } catch (e) { console.error('[v2g] save on leaving failed', e); } }   // STORY HOOK
    this.amb?.release();   // AMBIENCE
    try { this.cx?.release(); } catch { /* lost context */ }   // CROSSING: a crossing under way leaves nothing behind (frame copies, programs, the passage's sound loop)
    this._detach();
    try { feel.setTimeScale(1); feel.release(); } catch { /* no audio */ }
    try { const hd = this.hud; if (hd) (hd.release ?? hd.dispose)?.call(hd); } catch { /* ui lane */ }
    if (this.fx) { try { this.fx.dispose(); } catch { /* lost context */ } this.fx = null; }
    if (this.rope !== null) { try { this.rope.release(); } catch { /* lost context */ } this.rope = null; } if (this.wr) { try { this.wr.destroy(); } catch { /* lost context */ } this.wr = null; } this.whip = null; this.whipLink = null; this.whipPullE = null;
    if (this.shd) this.shd.destroy(); this.shd = undefined;
    if (this.cr) { this.cr.destroy(); this.cr = null; }
    if (this.glr) { this.glr.destroy(); this.glr = null; }
    for (const c of this._canvases ?? []) { c.width = 1; c.height = 1; }
    this.people?.release(null); this._skyC = null; this.skyTex = null; this.tex = null;
    this._canvases = null; this.ready = false; this.actors.length = 0; this.pool.clear(); this.heroA = null; this.duo.kael = this.duo.sera = this.duo.bran = null; this.cast = null; this.sim = null; this.W = null;
    this.host = null; this.xing = null;
    if (globalThis.__v2?.scene === this) delete globalThis.__v2;
  }
  /** the plugged-in HUD threw (or did not load): say so once and carry on with the built-in one — play never stops for the interface */
  _hudFail(e) {
    console.warn('[v2g] interface module failed, using the built-in HUD:', String(e?.stack ?? e?.message ?? e));
    const old = this.hud; this.hud = createBuiltinHud(); this.hudKind = 'builtin'; this.showPad = true; this.hidePad = false; this.padHideButtons = HIDE_BTNS;
    try { if (old && old !== this.hud) (old.release ?? old.dispose)?.call(old); } catch { /* already broken */ }
  }
  /** plug the story in: fn(name, data, api); opts.flag(name) answers the actors' `when` flags (otherwise the built-in ones) */
  setStory(fn, opts) { this.story = typeof fn === 'function' ? fn : null; this.storyFlag = typeof opts?.flag === 'function' ? opts.flag : null; if (opts?.flags && typeof opts.flags === 'object') this.setWorldFlags(opts.flags, { reload: false }); }
  /** the cut-glass interface (src/v2/ui): replaces the built-in HUD and hides the v1 pad */
  _loadUi() {
    const g = this.game;
    return UI_LOADER().then((m) => {
      if (!this.glr || g.top !== this || typeof m.createHud !== 'function') return;
      const h = m.createHud(g, { onPause: () => this._pause(), onDisabledPress: (id) => this._padOff(id), model: () => this.host?.model ?? null }); if (!h) return;   // SCREENS: the screens' model (the chronicle, the bag, the shop, the cards) is the story host's - none without a story
      const old = this.hud; this.hud = h; this.hudKind = 'ui'; this._preBusts();   // (STORY2: the speakers' busts, ahead of the first line)
      try { if (old && old !== h) (old.release ?? old.dispose)?.call(old); } catch { /* built-in */ }
      if (h.padHideButtons) this.padHideButtons = h.padHideButtons;
      if (h.hidePad) { this.showPad = false; this.hidePad = true; }
    }).catch((e) => this._hudFail(e));
  }
  /** switch between the new buttons and the old pad while playing (pause menu row). Remembered in localStorage 'bn.v2.ui'. */
  setUi(on) {
    try { globalThis.localStorage?.setItem('bn.v2.ui', on ? '1' : '0'); } catch { /* private mode */ }
    if (on) { if (this.hudKind !== 'ui' && UI_LOADER) this._loadUi(); return; }
    if (this.hudKind !== 'ui') return;
    const old = this.hud; this.hud = createBuiltinHud(); this.hudKind = 'builtin'; this.showPad = true; this.hidePad = false; this.padHideButtons = HIDE_BTNS;
    try { (old.release ?? old.dispose)?.call(old); } catch { /* ui lane */ }
  }
  _leave() { const g = this.game; if ((APP_3D || g.v2home === 'v2title') && g.registry.v2title) { g.go('v2title', {}, { fade: true }); return; } if (g.registry.v2pick) g.go('v2pick', {}, { fade: true }); else g.go('title', {}, { fade: true }); }
  /** the screen went dark or the phone was turned upright (src/core/game.js calls it): a fight waits in the pause menu until he is back. Where nobody is near he simply goes on; a talk, a film, a journey and a load are left alone */
  autoPause() {
    const H = this.host; if (H === null || this.hud === null || this.hud.modal || !this.hud.openPause) return;
    const why = H._travelBlock(false); if (why === 'fight' || (why === null && this.state.boss !== null)) this._pause();
  }
  /** ESC / START / the pause button: the pause menu (resume, settings, new buttons <-> old pad, leave) */
  _pause() {
    const ui = this.hudKind === 'ui';
    if (!this.hud.openPause) { this._leave(); return; }
    const extra = ui ? [] : [{ icon: 'next', label: '새 단추로 바꾸기', onPick: () => this.setUi(true) }];   // MEND2: from the new buttons the switch is a row of the settings, behind a question; the old pad keeps the way back here
    if (this.host) extra.push({ draw: 'again', label: '처음부터 다시', onPick: () => this._askRestart() });   // STORY HOOK
    import('../title/index.js').catch(() => null);   // TITLE: the settings page, ready when its row is pressed
    this.hud.openPause({ onLeave: () => this._leave(), extra, onSettings: () => this._settings() });
  }
  /** TITLE: the settings page over the paused game (title/index.js V2Settings); closing it brings the pause panel back */
  async _settings() {
    const g = this.game;
    try { const m = await import('../title/index.js'); if (g.top !== this) return; g.register('v2settings', m.V2Settings); this.hud.rest?.(); let sw = null; g.push('v2settings', { onSetting: (id, v) => { if (id === 'pad') sw = v; }, onClose: () => { this._applySettings(); if (sw !== null && sw !== (this.hudKind === 'ui')) { this.setUi(sw); return; } if (g.top === this && !this.hud.modal) this._pause(); } }); }   // (MEND2: the buttons were changed: straight back into play with them)
    catch (e) { console.warn('[v2g] the settings page did not open:', String(e?.message ?? e)); if (g.top === this && g.registry.options) g.push('options'); }
  }
  /** TITLE: what the settings page may have changed while the game stood still */
  _applySettings() { if (this.fx) this.fx.feel.shakeScale = shakeSetting(this.game); }
  /** a short notice through the HUD (the v1 toast only when the HUD has none) */
  _toast(t, kind) { const h = this.hud; if (this.host) this.host.note('notice', t); if (h.toast) h.toast(t, kind ? { kind } : undefined); else this.game.toast?.(t); }
  /** a pad button the rules cannot use yet was pressed: say so (at most once every 1.5 s) */
  _padOff(id) {
    if (this._offT > 0) return; this._offT = 1.5;
    this._toast(id === 'bell' ? '종은 아직 울릴 수 없습니다.' : '지금은 쓸 수 없습니다.', 'info');
  }
  /** the rules refused the skill or the bell (PLAY: event deny): one short notice */
  _deny(what, why) {
    if (this._offT > 0 || why === 'busy') return; this._offT = 1.5;
    if (what === 'ult') { const T = this.host?.STORY.TEXT?.ult; this._toast(this.duo.kit.gauge === 'rays' ? T?.rays ?? '막으면 빛살이 모이고, 다섯이면 쓸 수 있습니다.' : T?.need ?? '달이 가득 차야 쓸 수 있습니다.', 'info'); return; }   // ULT · PIECE 4: Bran's gauge is his rays, his blows do not fill it
    if (why === 'room') { this._toast('브란이 설 자리가 없습니다.', 'info'); return; }   // PIECE 4: the called one finds no floor to land on
    const dark = why === 'reso' && !!this.sim.stands?.length && this.sim.lits.some((l) => !l.lit);   // (a room with something to light and a lantern stand: say where the fire is)
    this._toast(dark ? '울림이 모자랍니다. 등불대 곁에서는 울림이 줄지 않습니다.' : why === 'reso' ? '울림이 모자랍니다. 적을 때리면 다시 쌓입니다.' : why === 'cd' ? '아직 쓸 수 없습니다.' : '지금은 쓸 수 없습니다.', 'info');
  }
  /** the bell was rung long. Next to a bell of the area (interact kind bell) this is the crossing to the twin area — the same spot in the other night */
  _ringLong(boss) {
    const h = this.sim.hero, S = this.people.spots; let spot = null;
    for (let i = 0; i < S.length; i++) { const q = S[i]; if (q.def.kind !== 'bell') continue; const dx = q.x - h.x, dz = q.z - h.z; if (dx * dx + dz * dz < (q.r + 60) * (q.r + 60)) spot = q; }
    if (spot && !boss && spot.def.shutIf !== undefined && this.shut(spot.def)) { this.cx.refuse(true); this._says(spot.def); return; }   // PIECE 4: this bell stays shut for now
    this.emit('bell.long', { boss, spot: spot ? spot.id : null, twin: this.area.twin ?? null });
    if (this.story && spot && !boss) { const d = spot.def; this.emit('interact', { id: d.id, kind: d.kind, event: d.event ?? null, data: d.data ?? null, locked: d.locked ?? null, spot: d, ring: true }); }   // STORY HOOK (DATA_FORMAT 6)
    if (this.story && spot && !boss && spot.def.event === 'bell.sealed') this.cx.refuse(true);   // WHIP2: a long ring at a sealed bell is felt as the bell that stays shut (crossing.js refuse) - the story's line and notice follow; the held bell is cued by the story's own dull toll
    if (this.story || boss || !spot || !this.area.twin || this._go) return;   // the story decides when it is plugged in (api.bellCross)
    this.cross(null);   // without a story the long ring next to a bell is the same crossing the story uses (veil, toll, the nearest free spot over there, a clean refusal) - it used to be a plain dark fade onto the very same x, z, even into something solid (INTEGRATE-VERIFY)
  }
  /** the boss fight without a story plugged in: say what happened in one line (the story lane replaces these with its own events) */
  _bossNote(name, e, b) {
    if (e?.kid !== undefined && e.kid !== 'banshee_queen') { if (name === 'bossDown') this.emit('boss.down', { boss: e, knelled: !!b }); return; }   // (these lines are the queen's own)
    if (name === 'kneel') { if (b === 'down') this._toast('여왕이 무릎을 꿇었습니다. 곁에서 종을 길게 울리세요.', 'info'); }
    else if (name === 'bossFlee') this._toast('여왕이 그 밤으로 달아났습니다.', 'warn');
    else if (name === 'bossReturn') this._toast('여왕이 돌아왔습니다.', 'warn');
    else if (name === 'bossDown') { if (b) this._toast('조종이 울려 여왕이 잠들었습니다.', 'info'); this.emit('boss.down', { boss: e, knelled: !!b }); }
  }
  /** story flag: the story's own answer when plugged in, otherwise the built-in ones ("<section or group>_clear", set by events) */
  flag(name) {
    if (this.storyFlag) { try { return !!this.storyFlag(name); } catch { return false; } }
    if (this.flags.has(name) || this.worldFlags[name]) return true;
    const i = name.length - 6;
    if (i > 0 && name.indexOf('_clear') === i && this.sim) {
      const E = this.sim.enemies; let seen = false;
      for (let k = 0; k < E.length; k++) { const e = E[k], hit = e._sec !== undefined && (name.startsWith(e._sec) && e._sec.length === i || (e.group && name.startsWith(e.group) && e.group.length === i)); if (!hit) continue; seen = true; if (!e.dead && e.state !== 'dead') return false; }
      return seen;
    }
    return false;
  }
  /**
   * story flags the areas are built from (AREA_FORMAT 13: a shut gate, a mended stair, who stands where). Kept for the whole visit
   * and handed to every AREAS[id](flags). When a flag changes, the area the hero stands in is rebuilt in place behind a short fade:
   * same spot, the fallen stay fallen, health as it was. -> true when a rebuild was started.
   */
  setWorldFlags(obj, opts) {
    let changed = false;
    for (const k of Object.keys(obj ?? {})) { const v = !!obj[k]; if (!!this.worldFlags[k] !== v) { if (v) this.worldFlags[k] = true; else delete this.worldFlags[k]; changed = true; } }
    if (changed) this._flagsLive();
    if (!changed || opts?.reload === false) return false;
    return this.rebuildArea();
  }
  /** PIECE 2: a flag turned without a rebuild: the rules' world reads the flags as they are now (a hedge that is gone stays gone when the rules start over; from now on candles hold) */
  _flagsLive() { const W = this.W; if (!W || !W.flags || this.area?.test) return; W.flags = { ...this.worldFlags }; if (W.holdFlag) W.candlesHold = !!this.worldFlags[W.holdFlag]; }
  /** rebuild the area the hero stands in from the area flags as they are now (behind a short fade) */
  rebuildArea() {
    if (!this.ready || !this.area || this.area.test || this._go || this.xing) return false;
    this._go = { to: this.area.id, spawn: null, keep: true, same: true }; this.fadeTo = 1; this.locked = true;
    this.state.loading = true;   // STORY HOOK (STORY2): the controls step aside as the veil rises (the HUD takes the pad off while state.loading; _load puts it back) - the pad used to stay drawn over the black screen of the rebuild
    return true;
  }
  /** open / close an exit (the story decides; overrides are kept for the whole visit of the scene). areaId defaults to this area. */
  unlockExit(id, areaId) { return this._setLock(id, areaId ?? this.area?.id, null); }
  lockExit(id, areaId, key = 'story') { return this._setLock(id, areaId ?? this.area?.id, key); }
  _setLock(id, areaId, v) {
    this.lockOv.set(areaId + '/' + id, v);
    if (this.area?.id !== areaId) return false;
    for (const x of this.area.exits) if (x.id === id) { x.locked = v; if (x._box) x._box.solid = !!v; x._near = false; return true; }
    return false;
  }
  hideActor(id) { this.hidden.set(id, 'hide'); }   // story override, read by People.tick (people.js: Map actor id -> 'hide' | 'show')
  showActor(id) { this.hidden.set(id, 'show'); }
  /** STORY HOOK: hide / show a person of an area (another area than this one: ignored — the runner calls again on its area.enter) */
  setActor(id, areaId, v) { if (!areaId || areaId === this.area?.id) this.hidden.set(id, v === 'show' ? 'show' : 'hide'); }
  /** the hero uses what the prompt offers: a person (event talk) or a spot (event interact) */
  _useTarget() {
    const t = this.people.target; if (!t) return;
    const d = t.def;
    if (!t.a3 && d.shutIf !== undefined && this.shut(d)) { if (d.kind === 'bell') this.cx.refuse(true); this._says(d); return; }   // PIECE 4: a place that a condition shuts
    if (t.a3) {
      this.people.talking = t;
      const real = this.host ? this.host.hasTalk(d.talk) : !!this.story;   // STORY HOOK: the real talk key when the story has one, otherwise the person's neutral line
      if (real || !this.host) this.emit('talk', { id: t.id, talk: d.talk ?? null, actor: d });
      if (!real) this._say({ speaker: t.name, portrait: t.portrait, side: 'left', text: LINES[t.id] ?? LINES[d.model] ?? '……' });
    } else {
      this.emit('interact', { id: d.id, kind: d.kind, event: d.event ?? null, data: d.data ?? null, locked: d.locked ?? null, spot: d });
      if (d.kind === 'ring') { if (this._caps.skill && this.sim?.hero?.hookId != null) this._ringTap = true; else this._toast('채찍이 닿지 않습니다.', 'warn'); return; }   // a whip ring: the pill does what the skill button does here
      if (!this.story || (this.host && !this.host.hears('interact', d))) {   // no story, or no sequence listens to this spot: name the spot, and remember what it would change
        if (d.event === 'door.pull' && !this.story) this.flags.add('door_pulled');
        if (d.kind === 'rest' && !d.locked && this.sim?.heal) {   // a rest spot: full health, and the hero stands up here after a fall (PLAY-2: sim.heal / sim.respawnAt)
          const got = this.sim.heal('full'); this.sim.respawnAt?.(d.x, d.z, d.y, d.cells);
          this._toast(got > 0 ? '촛불 곁에서 쉬었습니다. 기운이 돌아왔습니다.' : '촛불 곁에서 쉬었습니다.', 'info');
        } else
        this._toast(d.locked ? d.label + ': 지금은 열리지 않습니다.' : d.label, d.locked ? 'warn' : 'info');
      }
    }
  }
  /** one dialogue box through the HUD (UI lane's box, or the built-in one) */
  _say(d) { if (this.host) this.host.dir.line(d); /* STAGE: who speaks to whom, the camera's place */ const h = this.hud; if (h.showDialog) h.showDialog(d); else this.ui.dialog = d; }
  /** wake every enemy of a spawn group (area triggers `wake`, or the story) */
  wakeGroup(group) {
    if (group === 'door_guard') this._age(KINDS.elsebeth);   // (her second body is fetched during the last fight before her door)
    const SP = this.W?.spawns ?? [], E = this.sim?.enemies ?? []; let n = 0;
    for (let i = 0; i < E.length; i++) { const e = E[i], g = e.group ?? (E.length === SP.length ? SP[i].group : null); if (g !== group || e.dead || e.state === 'dead') continue; if (e.early === true) this.host._here(e); if (this.sim.wake && !e.active) this.sim.wake(e); e.active = true; if (e.state === 'idle') { e.state = 'chase'; e.stateT = 0; } n++; }
    return n;
  }
  /** the hero stepped into an open exit: fade to black, load the target area at the named spawn, fade back in. A target that is not built says so. */
  _travel(x) {
    this._exitBusy = true;
    hasArea(x.to).then((ok) => {
      if (!this.glr) return;
      if (!ok) { this._exitBusy = false; this._toast((x.label ? x.label + ': ' : '') + '아직 갈 수 없는 곳입니다.', 'warn'); this.emit('exit.missing', { id: x.id, to: x.to }); return; }
      this.emit('exit', { id: x.id, to: x.to, spawn: x.spawn ?? null });
      this._go = { to: x.to, spawn: x.spawn ?? null }; this.fadeTo = 1; this.locked = true;   // update() starts the load when the picture is black
    }).catch((e) => { this._exitBusy = false; console.error('[v2g] travel failed', e); });
  }
  /** a locked exit is a wall; the hero pushing against it is told why (once per approach). 'not_built' = the target does not exist yet */
  _lockedMsg(x) {
    const nb = x.locked === 'not_built', lab = x.label ? x.label + ': ' : '';
    if (nb) this.emit('exit.missing', { id: x.id, to: x.to, exit: x }); else this.emit('exit.locked', { id: x.id, locked: x.locked, exit: x });
    if (nb) this._toast(lab + '아직 갈 수 없는 곳입니다.', 'warn');
    else if (!this.story || (this.host && !this.host.hears('exit.locked', x))) this._toast(lab + (this._autoKey(x) || (FIGHT_SHUT.has(x.locked) && this.sim?.enemies.some((e) => !e.dead && e.state !== 'dead' && e.active)) ? '이곳의 적을 모두 쓰러뜨리면 길이 열립니다.' : '지금은 열리지 않습니다.'), 'warn');
  }
  /** without a story: an exit locked by a key opens when the area's arena is cleared (the story lane replaces this rule) */
  _autoKey(x) { return !this.story && typeof x.locked === 'string' && x.locked !== 'not_built' && x.locked.indexOf('story:') !== 0; }
  /** story / event seam: the scene calls story(name, data, api) on triggers */
  emit(name, data) {
    if (!this.story) return;
    if (!this._sapi) {
      const sc = this;
      this._sapi = {
        scene: sc, get sim() { return sc.sim; }, lock(on) { sc.locked = !!on; }, teleport(id) { return globalThis.__v2?.teleport(id); },
        gotoArea(id, spawn, o) { return sc.gotoArea(id, spawn, o); }, fx(n, o) { sc.fx?.play(n, o); }, sound(n, pos) { try { feel.play(n, pos ?? null); } catch { /* no audio */ } }, setDialog(d) { sc.ui.dialog = d ?? null; },
        toast(t, kind) { sc._toast(t, kind); }, unlockExit(id, area) { return sc.unlockExit(id, area); }, lockExit(id, area, key) { return sc.lockExit(id, area, key); }, hideActor(id) { sc.hideActor(id); }, showActor(id) { sc.showActor(id); },
        setFlags(obj, o) { return sc.setWorldFlags(obj, o); }, heal(n) { return sc.sim?.heal ? sc.sim.heal(n ?? 'full') : 0; }, restAt(x, z, y) { sc.sim?.respawnAt?.(x, z, y); },
        wakeGroup(g) { return sc.wakeGroup(g); }, groupLeft(g) { return sc.groupLeft(g); }, bellCross(o) { if (!sc.area?.twin || sc._go) return false; sc._go = { to: sc.area.twin, spawn: null, keep: true, night: true }; sc.fadeTo = 1; sc.locked = true; return true; },
      };
    }
    try { this.story(name, data, this._sapi); } catch (e) { console.error('[v2g] story handler failed:', name, e); }
  }
  /** whose body the pad moves: 'kael' | 'sera' (duo.js) */
  get heroId() { return this.duo.id; }
  /** living enemies of a spawn group */
  groupLeft(group) { const E = this.sim?.enemies ?? []; let n = 0; for (let i = 0; i < E.length; i++) if (E[i].group === group && !E[i].dead && E[i].state !== 'dead') n++; return n === 0 && this.ult?.won.indexOf(group) >= 0 ? 1 : n; }   // ULT: won by the great blow: open until the moon has fallen
  /** leave this area for another one (resources of the old area are released). opts.keepPosition: stand at the same x, z (twin areas — the bell crossing) */
  async gotoArea(id, spawn, opts) {
    if (!this.glr) return false;
    if (this.ult.won.length > 0) { this.ult.won.length = 0; this._owe = this.area?.id ?? ''; }   // ULT: a fight won by the blow whose word has not been given yet does not speak in the next place: its fallen are remembered with this night, and its end is raised when he stands here again
    this.sim?.cutUlt?.();   // ULT: a great blow under way is broken off first: before the slam the moon is given back, and what is carried over the border is read after that
    const h = this.sim?.hero, keep = opts?.keepPosition && h ? { x: h.x, z: h.z, face: [h.dirX ?? 1, h.dirZ ?? 0] } : null;
    // STORY HOOK — the bell crossing: the twin is built first, behind the veil; when there is nowhere to stand over there nothing is released
    let pre = null;
    if (opts?.cross && keep) {
      // CROSSING: the staged crossing built the twin while the bell's light gathered (opts.pre, with the free spot it found then - used when the spot
      // under the hero's feet at this moment has none); without it (WebGL1) the twin is built here as before
      try { pre = opts.pre ?? await loadArea(id, this.worldFlags); const sp = (pre.id === id ? await freeSpot(pre, keep.x, keep.z) : null) ?? (opts.pre ? opts.spot ?? null : null); if (sp) { keep.x = sp.x; keep.z = sp.z; if (sp.y != null) keep.y = sp.y; keep.moved = sp.moved; } else pre = null; }
      catch (e) { console.warn('[v2g] crossing: the twin did not build:', String(e?.message ?? e)); pre = null; }
      if (!this.glr) return false;
      if (!pre) { this._refused = true; return false; }
    }
    let was = null;   // the same area rebuilt in another state (opts.same): who had fallen, the hero's health, whether the arena was done
    if (opts?.same && this.sim && id === this.area?.id) { was = { dead: new Set(), hp: h.hp, reso: this._gauge(h), done: !!this.sim.done }; for (const e of this.sim.enemies) if (e.dead || e.state === 'dead') was.dead.add(e.kind + '@' + Math.round(e.homeX ?? e.x) + ',' + Math.round(e.homeZ ?? e.z)); }
    // STORY HOOK — each night keeps its own state; with a story plugged in the hero's health travels with him
    if (opts?.fresh) { this.nights.clear(); this._carry = null; }
    else if (this.sim && this.area && !this.area.test && this.ready) { this._keepNight(); if (this.host && !was && h) this._carry = { hp: h.dead ? null : h.hp, reso: this._gauge(h), moon: this.duo.moon() }; }
    this._quiet = !!was;
    this.ready = false; this.state.loading = true;
    this._releaseArea();
    try { await this._load(id, spawn, keep, pre); } catch (e) { if (this.glr) { this.glError = String(e?.message ?? e); console.error('[v2g] area load failed', e); } }
    this._quiet = false;
    if (was && this.ready && this.sim) {
      const sim = this.sim, hh = sim.hero;
      for (const e of sim.enemies) if (was.dead.has(e.kind + '@' + Math.round(e.homeX ?? e.x) + ',' + Math.round(e.homeZ ?? e.z))) { e.dead = true; e.hp = 0; e.active = false; }
      if (was.hp > 0 && !hh.dead) hh.hp = Math.min(hh.hpMax ?? was.hp, was.hp);
      if (was.reso !== undefined && hh.reso !== undefined) this._gaugeIn(hh, was.reso);
      if (was.done) sim.done = true;   // the arena stays cleared: no second bell, no second "area.clear"
    }
    return this.ready;
  }
  // ───────────────────────── DOM layers ─────────────────────────
  _attach() {
    const cv = this.game.canvas, app = cv?.parentNode, gc = this.glr.canvas, L = this.layer; if (!app) return;
    gc.id = 'v2g-gl'; const st = gc.style; st.position = 'absolute'; st.pointerEvents = 'none'; st.display = 'block'; st.left = '0px'; st.top = '0px';
    if (this.mode === 'under') {
      st.zIndex = '0'; this._cvStyle = [cv.style.position, cv.style.zIndex]; if (getComputedStyle(cv).position === 'static') cv.style.position = 'relative'; cv.style.zIndex = '1';   // (the shell's canvas is already placed inside the safe area: 'relative' would add the cutout's offset a second time)
      app.insertBefore(gc, cv);
    } else {
      const hc = document.createElement('canvas'); hc.width = 2; hc.height = 2; hc.id = 'v2g-hud';
      const hs = hc.style; hs.position = 'absolute'; hs.pointerEvents = 'none'; hs.display = 'block'; hs.left = '0px'; hs.top = '0px'; hs.zIndex = '2'; st.zIndex = '1';
      app.appendChild(gc); app.appendChild(hc); L.hud = hc; L.hctx = hc.getContext('2d');
      L.timer = setInterval(() => this._show(this.game.top === this), 200);   // another scene on top: hide the layers
    }
    L.force = true;
  }
  _detach() {
    const L = this.layer, cv = this.game.canvas; if (!L) return;
    if (L.timer) { clearInterval(L.timer); L.timer = 0; }
    if (this.glr) this.glr.canvas.remove();
    if (L.hud) { L.hud.remove(); L.hud.width = 1; L.hud.height = 1; L.hud = null; L.hctx = null; }
    if (this._cvStyle && cv) { cv.style.position = this._cvStyle[0]; cv.style.zIndex = this._cvStyle[1]; this._cvStyle = null; }
  }
  _show(v) { const L = this.layer; if (!this.glr || L.shown === v) return; L.shown = v; const d = v ? 'block' : 'none'; this.glr.canvas.style.display = d; if (L.hud) L.hud.style.display = d; }
  _place() {
    const g = this.game, cv = g.canvas, L = this.layer, iw = globalThis.innerWidth | 0, ih = globalThis.innerHeight | 0;
    if (!L.force && L.cw === cv.width && L.ch === cv.height && L.iw === iw && L.ih === ih) return;
    L.force = false; L.cw = cv.width; L.ch = cv.height; L.iw = iw; L.ih = ih;
    const r = cv.getBoundingClientRect(), st = this.glr.canvas.style;
    st.left = r.left + 'px'; st.top = r.top + 'px'; st.width = r.width + 'px'; st.height = r.height + 'px';
    if (L.hud) { const hs = L.hud.style; hs.left = st.left; hs.top = st.top; hs.width = st.width; hs.height = st.height; L.hud.width = cv.width; L.hud.height = cv.height; }
  }
  resize() { if (this.layer) this.layer.force = true; try { this.hud?.resize?.(); } catch { /* ui lane */ } }
  // ───────────────────────── loading ─────────────────────────
  _releaseArea() {
    const glr = this.glr, gl = glr.gl;
    if (this.fx) this.fx.clear();
    for (const m of this.envMeshes ?? []) { if (m.mesh.buf) { gl.deleteBuffer(m.mesh.buf); glr.stats.bufBytes -= m.mesh.data.byteLength; } const i = glr.meshList.indexOf(m.mesh); if (i >= 0) glr.meshList.splice(i, 1); }
    this.envMeshes = null; this.sim = null; this._ERef = null; this.shotN = 0; this.brk.release(); this.parts.release(); this.mov.release(); this.lights.release(); this.still.release(); this.glass.release();
    for (const a of this.actors) this._free(a);
    this.actors.length = 0;
    this.people.release(this); this.anchors.list.length = 0; this.state.prompts = this.people.none;
  }
  async _load(areaId, spawn, keep, pre) {
    const t0 = performance.now(), glr = this.glr, first = !this.tex;
    const area = pre ?? await loadArea(areaId, this.worldFlags), W = area.W, E = W.env;
    if (!this.glr) return; this.state.loadTo = area.test ? null : { name: area.name ?? '', era: area.era };   // the loading screen says where he goes (ui/hud.js bakeLoad)
    if (area.id !== this._lastArea) { this.hidden.clear(); this._lastArea = area.id; }   // hide / show overrides belong to one area (the story sets them again on area.enter)
    for (const x of area.exits) {   // exits: saved lock overrides, and the wall that stands in the box while it is locked
      const k = area.id + '/' + x.id; if (this.lockOv.has(k)) x.locked = this.lockOv.get(k);
      x._box = null; for (let i = 0; i < W.boxes.length; i++) if (W.boxes[i].gate === x.id) x._box = W.boxes[i];
      if (x._box) x._box.solid = !!x.locked; x._near = false; x._shut = false; x._cn = 0;
    }
    const cvs = this._canvases ?? (this._canvases = []);
    const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; cvs.push(c); return c; };
    this.urls = this.urls ?? new Set();
    // 1) world textures: v1 stone/wood files + env kit files, only the ones this area uses
    this.lights.seed(area);   // PIECE 2: what this night remembers of candles, mirrors, hedges and the stopped - written into the area's rows, which the Sim reads once
    const plan = PARTS_LIVE ? planParts(area, this.worldFlags) : null;   // PIECE 2: the changing parts' meshes (and the textures they want)
    const need = [...new Set([...E.stats.textures, ...(plan?.tex ?? [])])].filter((n) => !(this.tex && this.tex[n]));
    const imgs = {}, jobs = [];
    {   // the pictures of areas he has left go back (walked in from Eshville the forge stood at 141 MB, alone at 105). Those of the same place in the other night stay: the ring goes to and fro.
      const use = this._texUse ?? (this._texUse = new Map()), now = [...E.stats.textures, ...(plan?.tex ?? [])], other = area.twin; use.set(area.id, now);
      if (this.tex) for (const n of Object.keys(this.tex)) if (!now.includes(n) && !use.get(other)?.includes(n)) { const t = this.tex[n], c = t.src(), i = cvs.indexOf(c); glr.freeTexture(t); if (i >= 0) cvs.splice(i, 1); c.width = c.height = 1; delete this.tex[n]; }
    }
    for (const n of need) {
      if (TEX_SRC[n]) jobs.push(assets.load(TEX_SRC[n].src).then((im) => { imgs[n] = im && im.width > 1 ? im : null; }, () => { imgs[n] = null; }));
      else jobs.push(new Promise((res) => { const im = new Image(); im.onload = () => { imgs[n] = im; res(); }; im.onerror = () => { imgs[n] = null; console.warn('[v2g] texture failed to load:', n); res(); }; im.src = ASSET_ROOT + kitTexPath(n); this.urls.add('assets/' + kitTexPath(n)); }));
    }
    const skyKey = (W.sky.dark ? 'dark|' : '') + (W.sky.file ? W.sky.file + '|' : '') + W.sky.img + '|' + W.sky.crop + '|' + (W.sky.tint ?? '') + '|' + W.fog.color.join(','), newSky = skyKey !== this._skyKey;   // sky picture and its fog colour belong to the area and its night
    if (newSky && W.sky.file) jobs.push(new Promise((res) => { const im = new Image(), src = ASSET_ROOT + 'v2/env/' + W.sky.file + '.webp'; im.onload = () => { imgs.__sky = im; imgs.__own = true; res(); }; im.onerror = () => { console.warn('[v2g] sky failed to load:', W.sky.file); assets.load(W.sky.img).then((o) => { imgs.__sky = o && o.width > 1 ? o : null; res(); }, () => { imgs.__sky = null; res(); }); }; im.src = src; this.urls.add('assets/v2/env/' + W.sky.file + '.webp'); }));   // PIECE 4: a sky of the area's own (stage.sky.file); a file that does not come leaves the older picture
    else if (newSky) jobs.push(assets.load(W.sky.img).then((im) => { imgs.__sky = im && im.width > 1 ? im : null; }, () => { imgs.__sky = null; }));
    await Promise.all(jobs);
    if (!this.glr) return;
    this.tex = this.tex ?? {};
    for (const n of need) {
      const im = imgs[n], T = TEX_SRC[n], c = mk(T ? 512 : im?.width ?? 64, T ? 512 : im?.height ?? 64), x = c.getContext('2d');
      if (im) x.drawImage(im, 0, 0, c.width, c.height); else { x.fillStyle = '#6a6a72'; x.fillRect(0, 0, c.width, c.height); }
      if (T?.desat) { x.globalCompositeOperation = 'saturation'; x.globalAlpha = T.desat; x.fillStyle = '#808080'; x.fillRect(0, 0, 512, 512); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; }
      this.tex[n] = glr.texture(() => c, { repeat: T ? true : KIT_TEX[n]?.repeat ?? true, mip: true });
      await this.cx.breath(1); if (!this.glr) return;   // CROSSING: a load under the passage lets a frame through between its steps (crossing.js breath: nothing happens on any other load)
    }
    if (newSky) {   // sky backdrop: the top of the painted background, melted into this area's fog colour at the bottom (one canvas, one texture, redrawn per area)
      const c = this._skyC ?? (this._skyC = mk(2048, 512)), x = c.getContext('2d'), im = imgs.__sky, f = W.fog.color, fr = Math.round(f[0] * 255), fg = Math.round(f[1] * 255), fb = Math.round(f[2] * 255);
      x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, 2048, 512);
      if (W.sky.dark) { const t = W.sky.top; x.fillStyle = `rgb(${Math.round(t[0] * 255)},${Math.round(t[1] * 255)},${Math.round(t[2] * 255)})`; x.fillRect(0, 0, 2048, 512); }   // under the ground there is no sky: over the walls of the ossuary stands the dark
      else if (im) x.drawImage(im, 0, 0, im.width, im.height * (imgs.__own ? 1 : W.sky.crop), 0, SKY_CAP, 2048, 512 - SKY_CAP);
      if (im && W.sky.tint && !W.sky.dark) { const t = W.sky.tint; x.globalCompositeOperation = 'color'; x.fillStyle = `rgba(${t[0]},${t[1]},${t[2]},${t[3]})`; x.fillRect(0, SKY_CAP, 2048, 512 - SKY_CAP); x.globalCompositeOperation = 'source-over'; }   // LIGHT: sky.tint [r, g, b, share]: the painted sky takes the hue of this night's fog and light (its light and dark stay)
      if (!im && !W.sky.dark) { const g = x.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, '#0a1018'); g.addColorStop(1, '#2a1a26'); x.fillStyle = g; x.fillRect(0, 0, 2048, 512); }
      {   // the cap above the picture: its top row drawn upward and melted into sky.top (= the clear colour), so a camera that looks above the picture (the opening's moon shot) never sees an edge
        const t = W.sky.top, tr = Math.round(t[0] * 255), tg = Math.round(t[1] * 255), tb = Math.round(t[2] * 255);
        x.drawImage(c, 0, SKY_CAP, 2048, 1, 0, 0, 2048, SKY_CAP);
        const gc = x.createLinearGradient(0, 0, 0, SKY_CAP); gc.addColorStop(0, `rgba(${tr},${tg},${tb},1)`); gc.addColorStop(0.08, `rgba(${tr},${tg},${tb},1)`); gc.addColorStop(1, `rgba(${tr},${tg},${tb},0)`); x.fillStyle = gc; x.fillRect(0, 0, 2048, SKY_CAP);
        const d = x.getImageData(0, 6, 2048, SKY_CAP - 6), q = d.data; let sd = 0x2f6e2b1;   // one level of fixed noise: a dark, slow gradient shows bands on an OLED otherwise
        for (let k = 0; k < q.length; k += 4) { sd = (Math.imul(sd, 1664525) + 1013904223) >>> 0; const n = ((sd >>> 24) % 3) - 1; q[k] = Math.max(0, q[k] + n); q[k + 1] = Math.max(0, q[k + 1] + n); q[k + 2] = Math.max(0, q[k + 2] + n); }
        x.putImageData(d, 0, 6);
      }
      // LOOK2: the haze stands as high as the far bank of land (about 3 degrees over the horizon) and thins out above it: the land ended in a ruler-straight edge against the red sky
      const g = x.createLinearGradient(0, 226, 0, 512), F = (a) => `rgba(${fr},${fg},${fb},${a})`; g.addColorStop(0, F(0)); g.addColorStop(0.2, F(0.2)); g.addColorStop(0.33, F(0.62)); g.addColorStop(0.42, F(1)); g.addColorStop(1, F(1)); x.fillStyle = g; x.fillRect(0, 226, 2048, 286);
      if (!this.skyTex) this.skyTex = glr.texture(() => c, {});
      else if (!glr.lost) { const gl = glr.gl; gl.bindTexture(gl.TEXTURE_2D, this.skyTex.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); }
      this._skyKey = skyKey;
      await this.cx.breath(2); if (!this.glr) return;
    }
    if (first) {
      {   // small atlas for ground decals (all eight kinds of the env kit) and lamp glows (no prop cards)
        const c = mk(1024, 512), x = c.getContext('2d'), R = (this.spr = {});
        const put = (name, px, w, h, draw) => { x.save(); x.translate(px, 2); draw(x); x.restore(); R[name] = { u0: (px + 0.5) / 1024, v0: 2.5 / 512, u1: (px + w - 0.5) / 1024, v1: (2 + h - 0.5) / 512 }; };
        const radial = (stops) => (q) => { const g = q.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [o, col] of stops) g.addColorStop(o, col); q.fillStyle = g; q.fillRect(0, 0, 128, 128); };
        put('glow', 2, 128, 128, radial([[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,255,255,0.55)'], [0.6, 'rgba(255,255,255,0.14)'], [1, 'rgba(255,255,255,0)']]));
        put('blob', 134, 128, 128, radial([[0, 'rgba(0,0,0,0.62)'], [0.55, 'rgba(0,0,0,0.4)'], [1, 'rgba(0,0,0,0)']]));
        const d = drawEnvDecals(x, 270, 2);
        for (const k of Object.keys(d)) R[k] = { u0: (d[k][0] + 1) / 1024, v0: (d[k][1] + 1) / 512, u1: (d[k][0] + 127) / 1024, v1: (d[k][1] + 127) / 512 };
        const wd = drawWindowSprites(x, 2, 300);   // LIGHT: light of the windows on the ground, their glass, their shaft in the air (rows 300 - 428 of the atlas)
        for (const k of Object.keys(wd)) R[k] = { u0: (wd[k][0] + 1) / 1024, v0: (wd[k][1] + 1) / 512, u1: (wd[k][0] + 127) / 1024, v1: (wd[k][1] + 127) / 512 };
        this.sprTex = glr.texture(() => c, {});
      }
      this.batch = new SpriteBatch(glr);
    }
    // 2) static meshes (chunk x texture) and what hangs on the ground
    if (this.cx.slicing) {   // CROSSING: under the passage the buffers go up a few per slice
      const L = []; for (const m of E.meshes) { L.push({ chunk: m.chunk, mesh: glr.mesh(m.data, m.count), tex: this.tex[m.tex], tris: m.count / 3, on: true }); await this.cx.breath(3); if (!this.glr) return; }
      this.envMeshes = L.filter((m) => m.tex);
    } else
    this.envMeshes = E.meshes.map((m) => ({ chunk: m.chunk, mesh: glr.mesh(m.data, m.count), tex: this.tex[m.tex], tris: m.count / 3, on: true })).filter((m) => m.tex);
    this.envChunks = [...E.bounds.entries()].map(([id, b]) => ({ id, b, on: true }));
    for (const m of this.envMeshes) m.c = this.envChunks.find((q) => q.id === m.chunk) ?? null;
    await this.cx.breath(3); if (!this.glr) return;
    for (const d of E.decals) { this._tintAt(W, d.x, (d.y ?? 0) + 4, d.z, 1, 1.8, this.tint); d._c = [this.tint[0], this.tint[1], this.tint[2]]; }
    // 3) characters: the hero + only the kinds this area spawns
    const kinds = [...new Set(W.spawns.map((s) => s.kind))].filter((k) => KINDS[k]);
    for (const k of [...kinds]) for (const at of KINDS[k].attacks ?? []) if (at.summon && KINDS[at.summon.kind] && !kinds.includes(at.summon.kind)) kinds.push(at.summon.kind);   // what a boss calls in (the queen's grave ghosts) is loaded with the area
    const missing = [...new Set(W.spawns.map((s) => s.kind))].filter((k) => !KINDS[k]);
    if (missing.length) console.warn('[v2g] spawn kinds without a KINDS entry are not drawn:', missing.join(', '));
    if (!this.cr) { this.cr = new CharRenderer(glr.gl, { maxJoints: 40 }); this.cast = new Cast(this.cr); this._restored = glr.restored; }
    if (this.shd === undefined) { try { this.shd = new Shadows(glr, this.cr, this.perf.tier === 'low'); } catch (e) { this.shd = null; console.warn('[v2g] shadows are off:', String(e?.message ?? e)); } }   // LIGHT: the shadows of bodies and tall things
    // models: the hero, the enemy kinds this area spawns, the people who live here. What the new area does not use is freed first
    // (GPU memory stays bounded by one area). People get half-size textures: they stand in the background of a fight.
    const eModels = [...new Set(kinds.map((k) => KINDS[k].model))], sword = !glr.webgl2, weapons = [...(sword ? ['blade'] : []), ...new Set([...kinds.map((k) => KINDS[k].weapon).filter(Boolean), ...this.duo.weapons(area)])];   // WebGL1 has no whip renderer: the box sword stays there
    const pModels = [...new Set([...People.models(area), ...Stilled.models(area)])].filter((m) => m !== HERO_MODEL && !eModels.includes(m));
    if (this.host !== null && this.host.piece >= 4 && String(this.host.called().caller ?? '').includes('bran')) { const m = modelOf('bran'); if (!pModels.includes(m)) pModels.push(m); }   // PIECE 4: he can be called here: his body comes with the place, not at the first call
    const who4 = [...new Set(W.spawns.map((s) => s.brother).filter(Boolean))];   // the brothers of this place: a thing each (cast.js arm)
    this._dropModels(new Set([HERO_MODEL, ...eModels, ...pModels]), new Set(weapons)); this.duo.swept();
    this.cx.mark(4);
    const cMods = [{ model: HERO_MODEL, hero: true }, ...eModels.map((m) => ({ model: m, tex: area.id === 'convent_now' && /^(skeleton_|gravekeeper)/.test(m) ? 512 : 0, ...(m === 'ember_knight' && who4.length ? { who: who4 } : null) }))], cOpt = { texCap: this.perf.texCap, libWins: driveHero !== PLACEHOLDER_DRIVE_HERO }, pOpt = { texCap: Math.min(512, this.perf.texCap) };
    if (this.cx.slicing) {   // CROSSING: under the passage every model is a job of its own - they are fetched and read side by side as before, but each one's upload to the GPU
      const jobs = [];       // is a task of its own (the browser draws frames of the passage between them) instead of one block for all of them
      for (const m of cMods) jobs.push(this.cast.load([m], [], cOpt));
      for (const w of weapons) jobs.push(this.cast.load([], [w], cOpt));
      for (const m of pModels) jobs.push(this.cast.load([{ model: m }], [], pOpt).catch((e) => console.warn('[v2g] a person model failed to load (that person is not drawn):', String(e?.message ?? e))));
      await Promise.all(jobs);
      if (!this.glr) return;
    } else {
      await this.cast.load(cMods, weapons, cOpt);
      if (!this.glr) return;
      if (pModels.length) { try { await this.cast.load(pModels.map((m) => ({ model: m })), [], pOpt); } catch (e) { console.warn('[v2g] a person model failed to load (that person is not drawn):', String(e?.message ?? e)); } }
      if (!this.glr) return;
    }
    this.cx.mark(6);
    if (!this.heroA) this.heroA = this.cast.actor(HERO_MODEL, sword ? 'blade' : null, {});   // no sword: the hand (GRIPS.blade) holds the whip's handle
    if (this.duo.kael === null) this.duo.kael = this.heroA;
    // 4) effects
    if (!this.fx) this._makeFx();
    await this.cx.breath(7); if (!this.glr) return;
    // 5) rules
    this.area = area; this.W = W; this.env.fog = W.fog;
    { const d = W.light.moonDir, l = hyp(d[0], d[1], d[2]) || 1; this.env.sunDir[0] = d[0] / l; this.env.sunDir[1] = d[1] / l; this.env.sunDir[2] = d[2] / l; }
    this.env.key = W.light.key ?? null; this.env.rimK = W.light.rimK ?? 1;   // WORLD-LOOK (light values only): the area's moon key and rim strength on characters (stage.light.key [r, g, b, darkSideRim] / .rimK; charr.js)
    if (this.sim) this.sim.cutUlt?.();   // (a great blow under way ends with the place: event ult 'end', 1)
    this.sim = new Sim(W, this.brk.hook(this._hooks()), { bind: this.duo.binds(area) }); this.duo.enter(area); this.grown(); this._whens();
    this.lights.enter(); this.night.enter(); this.glass.build(area);   // (paints when the other night's data is there: nothing waits for it)
    this._enterAt(spawn, keep);
    await this.cx.breath(8); if (!this.glr) return;
    W.shafts = area.stage.shafts ?? null; this.wins = buildWindows(W, area.stage.parts, groundAt, this.spr);   // LIGHT
    if (this.shd) { for (const _ of this.shd.build(W, area.stage.parts, area.stage)) { await this.cx.breath(8); if (!this.glr) return; } }   // LIGHT: what takes a shadow here, the lamps, the things' own shadows
    this.parts.enter(plan); this.mov.enter();   // PIECE 2: the changing parts stand as their flags say
    this.brk.enter(area, this._quiet);   // BREAK: what was broken in this visit stays broken; the whole ones are baked into one buffer
    this.still.build(); this.people.build(this, area, groundAt); this._guests(); this.duo.people(area); this.anchors.build(area, this.perf.tier, (x, z) => groundAt(this.W, x, z)); this._peopleN = 19;
    { const B = W.boxes, V = [], VC = []; for (let i = 0; i < B.length; i++) {   // what can hide the hero: walls and props (not floors, not the scene's own gate / person boxes)
        const b = B[i], P = b.part, m = P?.mesh; if (!b.solid || b.walk || b.gate || b.actor || b.brk !== undefined) continue;
        if (P ? P.t === 'blocker' || P.t === 'fence' && P.kind !== 'screen' || m === 'candles' || (m === 'cemgate' && b.x1 - b.x0 !== 46) /* (its two pillars do hide him) */ : b.y1 - b.y0 > 700 && b.x1 - b.x0 < 100) continue;   // LOOK2: an unseen blocker, a railing, the bars of the cemetery gate hide nobody (his legs turned flat blue behind the thin rail at the great bell)
        const y1 = P && (P.t === 'wall' || P.t === 'stairs' || P.collideH) && P.h ? Math.min(b.y1, (P.y ?? 0) + P.h) : b.y1;   // as high as it is DRAWN: a low wall's collision goes on far above it
        V.push(b.x0, b.x1, b.y0, y1, b.z0, b.z1); VC.push(P?.chunk ?? '');
      }
      this._occ = new Float32Array(V); this._occN = V.length; this._hide = null; this._occL = null;
      if (area.stage.hide) { const base = { chunks: null, occ: this._occ }; this._occL = [base]; for (const r of area.stage.hide) { const Q = []; for (let i = 0; i < V.length; i += 6) if (!r.chunks.includes(VC[i / 6])) for (let j = 0; j < 6; j++) Q.push(V[i + j]); this._occL.push({ chunks: r.chunks, occ: new Float32Array(Q) }); } } }   // PIECE 4: rooms over one another: what is not drawn hides nobody
    { const c = this._caps, sim = this.sim, hh = sim.hero;   // what the rules can do today (PLAY lane lands skill and bell later): the pad shows the rest as not usable yet
      c.skill = !!(sim.caps?.skill ?? (hh.callCd !== undefined || hh.skillMode !== undefined || TUNE.callCd !== undefined));   // PLAY: skill = whip hook / call (hero.callCd, skillMode)
      c.bell = this.heroId !== HERO_MODEL || !!(sim.caps?.bell ?? (hh.bellCd !== undefined || TUNE.bellCd !== undefined)); }                                 //       bell = echo (tap) / long ring (hold), hero.bellCd, bellCharge
    this._caps.ult = !!TUNE.ult?.on; this._moon = -1;   // ULT: the great blow (action skill2 -> inp.ult); _moon -1 = this place has just begun: a moon that is full already says nothing
    this._deaths = this.sim.deaths ?? 0; this._secId = ''; this.cam.snap = true; this.doneT = 0; this.fired.clear();
    this._applyNight();   // STORY HOOK: what this night remembers (the fallen stay fallen, fired triggers stay fired), candles and carried health
    this.ch.enter(); this.duo.placed();      // CHAPTER: the last rest spot and the queen's stretch are put back into the new rules object
    if (this.host) { this.applyCandles(); const c = this._carry, hh = this.sim.hero; this._carry = null; if (c) { if (c.hp > 0) hh.hp = Math.min(hh.hpMax, c.hp); this.duo.carried(hh, c); } }
    this.state.area.id = area.id; this.state.area.name = area.name; this.state.area.era = area.era; this.state.night = area.era;
    // 6) warm everything behind the loading screen, then wait for the GPU
    for (const k of kinds) for (let i = this._poolOf(KINDS[k].model).length; i < Math.min(4, W.spawns.length); i++) { const a = this._newActor(k); if (a) this._free(a); }
    await this.cx.breath(9); if (!this.glr) return;
    this._tick0();
    for (const k of ['stride', '_ts', '_turnHold', 'doneT', 'visY', 'visYP', '_talkT']) { const v = this[k] ?? 0; this[k] = 0.5; this[k] = v; } frac(this.cam); frac(this.camP);   // PERF: fraction fields from the start (perf.js frac)
    this._warm(1);
    await this.cx.breath(10); if (!this.glr) return;
    while (feel.sound.warm()) { await this.cx.breath(); if (!this.glr) return; }   // PERF: the first area only: sounds that are computed once
    this._warm(2);   // (CROSSING: under the passage this only clears the effects - the second, clean frame is the first frame of the reveal)
    this.cx.mark(11); await this.cx.hold(); if (!this.glr) return;   // CROSSING: the passage has its time (1.2 s; 3 s for the long form) even when the load was quicker
    if (this._bustsP) { const p = this._bustsP, tb = performance.now(); this._bustsP = null; await Promise.race([p, new Promise((r) => setTimeout(r, 1200))]); this.bustsWaitMs = Math.round(performance.now() - tb); if (!this.glr) return; }   // STORY HOOK (STORY2): the first line never opens before the busts are decoded - they loaded beside the area, so this waits 0 ms as a rule (1.2 s at most)
    this.loadMs = Math.round(performance.now() - t0);
    this.ready = true; this.state.loading = false; this.sampleN = 0;
    const quiet = this._quiet; this._quiet = false;
    if (!quiet) this.emit('area.enter', { area: area.id, era: area.era });   // (the same area rebuilt in another state is not a new arrival)
    if (!quiet && this.host !== null && this.host.piece >= 4) this._reliefs();   // PIECE 4: who was relieved while his sequence was cut off is told again
    if (!quiet) this.lights.again();   // PIECE 2: a group that is all lit / all freed while its flag does not stand is told again (a save, a fall or a journey cut its sequence off)
    if (this._reraise || (this._owe !== '' && this._owe === this.area.id)) { this._reraise = false; this._owe = ''; this._raiseCleared(); }   // STORY HOOK: first load of a saved game
    this.cx.prepare();   // CROSSING: its two shader programs are compiled behind the first loading screen
  }
  // ───────────────────────── STORY HOOKS: boot with the story and the save, nights, candles, the crossing (storyhost.js) ─────────────────────────
  /** plug the story in (seams.js STORY_LOADER: on for 「본 게임」, off with v2story=0 and when the address names an area without v2story=1), continue from the save, load the first area */
  async _boot(params) {
    let area = params?.area ?? this.perf.area ?? DEFAULT_AREA, spawn = params?.spawn ?? this.perf.spawn ?? null, keep = null, at = null;
    const named = !!(params?.area ?? this.perf.area);
    if (STORY_LOADER && !this.story && this.perf.story !== false && (this.perf.story === true || !named)) {
      try {
        const [mod, info] = await Promise.all([STORY_LOADER(), worldInfo()]);
        if (!this.glr) return;
        // PIECE 2: a saved game of a newer app (a place this one does not know, or chapter 2 begun where only chapter 1 is) is never played over: nothing is written, back to the title, which says so
        const sv = params?.fresh ? null : readSave(), svA = sv?.story?.area ?? sv?.area;
        if (sv && (!understands(sv) || (typeof svA === 'string' && svA !== TEST_AREA && !(await hasArea(svA))))) { this._newerSave(); return; }
        const host = new StoryHost(this, mod, info);
        this.host = host; this.story = host.story; this.storyFlag = (n) => host.flag(n);
        { const L = [], PP = host.STORY.PEOPLE ?? {}; for (const k in PP) { const p = PP[k]; if (p.portrait && !L.includes(p.portrait)) L.push(p.portrait); for (const m in p.moods ?? {}) if (p.moods[m] && !L.includes(p.moods[m])) L.push(p.moods[m]); } this._busts = L; this._preBusts(); }   // STORY HOOK (STORY2): the speakers' busts load and decode while the first area loads
        at = sv ? host.restore(sv) : null;
        if (at && !named && (at.area === TEST_AREA || !(await hasArea(at.area)))) at = null;   // the test route is never a saved place (it does not save: the player would be shut in it)
        if (sv && !at) host.reset();   // a save that cannot be used: new game
        if (at && !named) { area = at.area; spawn = at.spawn; keep = at.pos; this.nightsIn(at.nights); this._carry = { hp: at.hp, reso: at.reso, moon: at.moon }; this._reraise = true;
          this.brk.restore(at.area, at.broken, at.coins); this.ch.load(at.ch); this._graceT = 2; }   // BREAK: coins and what was broken where the save was made; two untouchable seconds for the hero (an enemy beside the saved spot used to hit at once)
        this.setWorldFlags(host.worldFlags(), { reload: false });
      } catch (e) { console.warn('[v2g] the story did not load - playing without it:', String(e?.stack ?? e?.message ?? e)); this.host = null; this.story = null; this.storyFlag = null; }
    }
    if (!this.glr) return;
    await this._load(area, spawn, keep);
  }
  /** PIECE 2: to the title with the two lines about a newer save; the stored text stays as it is, letter by letter */
  _newerSave() {
    const g = this.game, go = () => { if (g.top === this) g.go('v2title', { note: NEWER_SAVE.join(' ') }, { fade: true }); };
    if (g.registry.v2title) go(); else import('../title/index.js').then((m) => { if (!g.registry.v2title) g.register('v2title', m.default); go(); }).catch((e) => { console.warn('[v2g] the title did not load:', String(e?.message ?? e)); this._leave(); });
  }
  /** STORY HOOK (STORY2): hand the list of the speakers' busts to the cut-glass HUD's dialogue box (whichever of the story and the HUD arrives second calls this) */
  _preBusts() { const h = this.hud; if (!this._busts || this._bustsOn === h || typeof h.preloadPortraits !== 'function') return; this._bustsOn = h; try { this._bustsP = h.preloadPortraits(this._busts); } catch { this._bustsP = null; } }
  /** after loading a save: a fight that was already won raises its end again (group.clear; a boss that was sent off), so that a story scene the save
   *  cut off can play again from its start (DATA_FORMAT 10) — sequences that had finished ignore it. Triggers fire again by themselves (not saved). */
  _raiseCleared() {
    const E = this.sim?.enemies ?? [], G = new Map();
    for (let i = 0; i < E.length; i++) { const e = E[i]; if (!e.group) continue; G.set(e.group, (G.get(e.group) ?? false) || (!e.dead && e.state !== 'dead')); }
    for (const [g, alive] of G) if (!alive) this.emit('group.clear', { group: g, again: true });
    for (let i = 0; i < E.length; i++) { const e = E[i]; if (e.def?.boss && (e.dead || e.state === 'dead')) this.emit('boss.phase', { boss: e.kind, phase: 'sent', again: true }); }
  }
  /** PIECE 2: what the hunter has grown to and who answers his call -> the rules: after every new Sim and whenever a flag, the caller or the level changes. A game of chapter 1 has neither */
  grown() { const H = this.host, S = this.sim; if (!S || !H || !(H.piece >= 2)) return; const c = H.called(); let who = c.caller; if (H.piece >= 4 && this.area?.era === 'past' && typeof who === 'string') who = who.split('+').filter((w) => w !== 'bran').join('+') || null;   /* Bran of tonight cannot be called into 1697 (sheet 7.1): the button shows her alone */ S.setGrowth(H.growth()); S.setCaller(who, c.level); if (H.piece >= 4) { const L = H.st.state.callLvs; if (L && S.setCallLevel) for (const w in L) S.setCallLevel(w, L[w]); S.setReliefs?.(H.flag('p4_bran_free')); } }
  // ───────── PIECE 4: what depends on a condition (AREA_FORMAT 18). One reader for the rows of an area and the tables: the story runner's own (`flag`, `!flag`, `done:`, `era:`, `area:`, `has:`, `seen:`, `can:` words) ─────────
  /** do all the conditions of the list hold now? Without a story: the area flags, nothing else */
  conds(L) {
    if (L == null || L.length === 0) return true; if (typeof L === 'string') L = [L];
    if (this.host !== null && this.story) { try { return this.host.st.test(L); } catch (e) { console.warn('[v2g] condition:', L, String(e?.message ?? e)); return false; } }
    for (const c of L) { const no = c[0] === '!', w = no ? c.slice(1) : c, i = w.indexOf(':'), k = w.slice(i + 1), v = i < 0 ? !!this.worldFlags[w] : w.startsWith('flag:') ? !!this.worldFlags[k] : w.startsWith('era:') ? this.area?.era === k : w.startsWith('area:') ? this.area?.id === k : false; if (v === no) return false; }
    return true;
  }
  /** is this way, bell or place shut now? row.shutIf = [[cond, ...], ...]: while every condition of one of the lists holds. Asked at the touch, never kept */
  shut(row) { const R = row?.shutIf; if (!R) return false; for (let i = 0; i < R.length; i++) if (this.conds(R[i])) return true; return false; }
  /** what a shut one says: row.says = a word of TEXT.toasts */
  _says(row) { const t = this.host?.STORY.TEXT?.toasts?.[row.says]; this._toast(t ?? '지금은 열리지 않습니다.', 'warn'); this.emit('way.shut', { id: row.id ?? null, says: row.says ?? null }); }
  /** after a new Sim, a flag, a finished sequence: the rows with `when` are told to the rules (sim.setWhen), the sun marks know whether they are off. Nothing of it runs in an area without such rows */
  _whens() {
    const S = this.sim, W = this.W, H = this.host; this._doneN = H !== null ? H.st.state.done.length : 0; if (H !== null && this.duo.id === 'bran') this.duo.rest(); if (!S || !W || S.W !== W) return; this._condN = (this._condN ?? 0) + 1;
    const M = W.sunMarks; if (M) for (let i = 0; i < M.length; i++) { const q = M[i].row; if (q) M[i].off = (q.off ? this.conds(q.off) : false) || (q.when ? !this.conds(q.when) : false); }
    if (!W.leans || !S.setWhen) return;
    for (let k = 0; k < WHENS.length; k++) { const L = W[WHENS[k]]; for (let i = 0; i < L.length; i++) if (L[i].when) S.setWhen(L[i].id, this.conds(L[i].when)); }
  }
  /** PIECE 4: whom a foe may go for besides the hunter: the people of this place the rules may ask for (play/guests.js, the smith's clock in play/movers.js). Made once a Sim; _guestTick keeps their place */
  _guests() {
    const S = this.sim, H = this.host; if (!S || !H || !(H.piece >= 4) || !S.guests || !this.people) return; S.guests.length = 0;
    for (const p of this.people.list) { const id = p.id === 'bran' && (p.waits !== true || !H.flag('p4_bran_free')) ? 'bran' : p.id === 'hadwin1' ? 'smith' : p.id === 'osvin' || p.id === 'osvin_forge' ? 'osvin' : null; if (id !== null && this.area.id.startsWith('forge_')) S.guests.push({ id, x: p.x, z: p.z, r: 18, on: false, p }); }
  }
  _guestTick() { const G = this.sim.guests; for (let i = 0; i < G.length; i++) { const g = G[i], p = g.p; g.on = p.on; g.x = p.x; g.z = p.z; } }
  /** what fills the cells of the one who is played, carried over a load: the hunter's resonance, Sera's (sim.duo), PIECE 4: Bran's rays (sim.bran) */
  _gauge(h) { const S = this.sim; return this.duo.kit.gauge === 'rays' && S.bran ? S.bran.rays : this.heroId !== HERO_MODEL ? S.duo.reso : h.reso; }
  _gaugeIn(h, v) { const S = this.sim; if (this.duo.kit.gauge === 'rays') { if (S.bran) S.bran.rays = Math.min(5, v); return; } h.reso = v; if (this.heroId !== HERO_MODEL) S.duo.reso = v; }
  _nightKey(e) { return e.kind + '@' + Math.round(e.homeX ?? e.x) + ',' + Math.round(e.homeZ ?? e.z); }
  /** remember what happened in the area the hero is leaving */
  _keepNight() {
    const id = this.area.id, n = this.nights.get(id) ?? { dead: new Set(), done: false, fired: new Set() };
    const open = this.host !== null && this.host.piece >= 4 && !this.host.flag('p4_chain_cut');   // PIECE 4: the three waves at the chain are fought from the start again until it is cut (sheet 11.3)
    for (const e of this.sim.enemies) if ((e.dead || e.state === 'dead') && !(open && e.group === 'chain_waves')) n.dead.add(this._nightKey(e));
    if (this.sim.done) n.done = true;
    for (const t of this.fired) n.fired.add(t);
    this.lights.keep(n);   // PIECE 2
    this.nights.set(id, n);
  }
  _applyNight() {
    const n = this.nights.get(this.area.id), sim = this.sim; if (!n || !sim || this.area.test) return;
    for (const e of sim.enemies) if (n.dead.has(this._nightKey(e))) { e.dead = true; e.hp = 0; e.active = false; }
    if (n.done) sim.done = true;
    for (const t of n.fired) this.fired.add(t);
  }
  /** the nights' memory as plain data (the save) and back */
  nightsOut() { if (this.sim && this.area && !this.area.test && this.ready) this._keepNight(); const o = {}; for (const [id, n] of this.nights) o[id] = { dead: [...n.dead], done: n.done, ...(n.lit?.size ? { lit: [...n.lit] } : null), ...(n.freed?.size ? { freed: [...n.freed] } : null) }; return o; }   // (fired triggers are not saved: after a load they fire again, so a cut-off scene can replay)
  nightsIn(o) {
    this.nights.clear(); if (!o || typeof o !== 'object' || Array.isArray(o)) return;
    const strs = (v) => new Set(Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []);
    for (const id of Object.keys(o)) { const n = o[id]; if (n && typeof n === 'object') this.nights.set(id, { dead: strs(n.dead), done: !!n.done, fired: new Set(), ...(Array.isArray(n.lit) ? { lit: strs(n.lit) } : null), ...(Array.isArray(n.freed) ? { freed: strs(n.freed) } : null) }); }
  }
  /** candles of the story (3 at the start, one more per `candle +1` step) -> the HUD's candle count and the hero's greatest health */
  applyCandles() {
    const H = this.host, sim = this.sim; if (!H || !sim) return;
    const n = clamp(3 + (H.candleBonus | 0), 3, 16), hh = sim.hero, max = Math.round((TUNE.heroHp ?? 100) * n / 3), k = hh.hpMax > 0 ? hh.hp / hh.hpMax : 1;
    this.state.candles.max = n; if (hh.hpMax !== max) { hh.hpMax = max; hh.hp = hh.dead ? hh.hp : Math.min(max, Math.max(1, Math.round(max * k))); }
  }
  /** the story sends the hero to another area (step gotoArea): fade, load, area.enter. -> false when a journey is already under way */
  travelTo(id, spawn) { if (!this.glr || this._go || this.xing) return false; this._go = { to: id, spawn: spawn ?? null }; this.fadeTo = 1; this.locked = true; return true; }
  /**
   * The bell crossing (GDD 2.2, DATA_FORMAT bellCross): to the twin area, the same spot — or the nearest free one. The moment: the bell's light
   * and toll (sound + vibration through the feel module), the world slows, a pale veil rises (warm towards 1697, cold towards tonight); the twin
   * is built and warmed behind the veil; on the other side the veil thins under the night badge and the night banner.
   * -> false = refused, nothing changed (no twin, on the test route, fallen, a journey under way, a dialogue or the pause menu open).
   */
  cross(o) {
    const a = this.area, h = this.sim?.hero, to = (o && typeof o.to === 'string' && o.to) || a?.twin || null;
    if (!this.ready || !a || a.test || !to || this._go || this.xing || !h || h.dead || this.hud.modal) return false;
    if (this.cx.usable) return this.cx.begin(o, to);   // CROSSING: gather -> ring -> passage -> reveal (crossing.js). What follows is the old pale veil, kept for WebGL1
    this.xing = { to, years: !!o?.years, from: a.era }; this._refused = false;
    this.locked = true; this.veil = a.era === 'past' ? '#dfe6f4' : '#ffe9c8'; this._veilUnder = false;
    this._go = { to, spawn: null, keep: true, night: true, cross: true }; this.fadeTo = 1;   // update() starts the load when the veil is full (0.7 s)
    const fx = this.fx, id = PRESET_IDS['holy.bell'];
    if (fx) { if (id !== undefined) { try { fx.playAt(id, h.x, h.y, h.z, h.dirX ?? 1, h.dirZ ?? 0, 1.5, h.x, h.y, h.z); } catch { /* effect */ } } const F = fx.feel; F.slowMo(0.3, 0.8); F.zoomPunch(0.07, 0.6); F.flash(0.92, 0.95, 1, 0.5, 3); F.addTrauma(0.22); }
    try { feel.play('bell.toll', h); } catch { /* no audio */ }
    try { input.rumble?.(0.6, 0.9, 420); } catch { /* no pad */ }
    return true;
  }
  /** the other side of a crossing (or the refusal: no floor near that spot in the other night - the bell rings dull and the hero stays, GDD 2.2) */
  _crossed(go, ok) {
    const staged = !go || this.cx.on;   // CROSSING: the staged moment owns the far side (the reveal, the second toll, the banner) and the picture of the refusal
    if (ok && this.ready && this.sim) this.ch.arrived();   // CHAPTER: until a rest is taken here the hero stands up where the bell set him down; set down in the queen's hall, she wakes
    if (staged && ok) { this.cx.arrived(true); return; }
    const x = this.xing; this.xing = null; if (!staged) this._veilUnder = true;
    if (!ok) {
      if (this.cx.on) this.cx.arrived(false);   // (the twin failed after the passage had begun: the staged moment ends here)
      const t = this.host?.STORY.TEXT?.system?.dull ?? '종이 둔하게 울립니다.';
      if (this._refused) { this._refused = false; this._toast(t, 'warn'); if (this.ready && this.area) this.emit('area.enter', { area: this.area.id, era: this.area.era, refused: true }); }   // a sequence waiting for the other side goes on here
      return;
    }
    const h = this.sim.hero, fx = this.fx, era = this.area.era, T = this.host?.STORY.TEXT?.night ?? null, id = PRESET_IDS['holy.wave'] ?? PRESET_IDS['holy.bell'];
    if (fx) { if (id !== undefined) { try { fx.playAt(id, h.x, h.y, h.z, h.dirX ?? 1, h.dirZ ?? 0, 1.2, h.x, h.y, h.z); } catch { /* effect */ } } fx.feel.zoomPunch(0.05, 0.5); fx.feel.addTrauma(0.12); }
    try { feel.play('bell.toll', h, 0.6, era === 'past' ? 0.84 : 1.19); } catch { /* no audio */ }
    try { input.rumble?.(0.3, 0.6, 260); } catch { /* no pad */ }
    if (!(x && x.years) && this.hud.banner) { const nb = this.host !== null && this.host.nightT > 0 ? this.host.nightB : null; if (nb) { this.host.nightT = 0; this.hud.banner('night', nb.title, nb.sub); } else if (T && T[era]) { this.host.note('banner', T[era]); this.hud.banner('night', T[era]); } else this.hud.banner('night'); }   // a changed tonight gets the story's own banner
  }
  /** pause menu row 「처음부터 다시」: asked once more before anything is erased */
  _askRestart() {
    if (this.hudKind === 'ui' && this.hud.showDialog && !this.hud.modal) { this.hud.showDialog({ speaker: '', text: '지금까지의 기록을 지우고\n처음부터 다시 시작할까요?', choices: ['그만둔다', '처음부터'], onChoice: (i) => { if (i === 1) this.restart(); } }); return; }
    if (this._armT > 0) { this._armT = 0; this.restart(); } else { this._armT = 6; this._toast('한 번 더 고르면 기록을 지우고 처음부터 시작합니다.', 'warn'); }
  }
  /** new game: the save and every memory of the scene are erased, the first area loads */
  restart() {
    if (!this.host || this._go || this.xing) return false;
    clearSave(); this.host.reset(); this.nights.clear(); this.lockOv.clear(); this.hidden.clear(); this.flags.clear(); this.worldFlags = {}; this._carry = null; this._lastArea = ''; this.brk.reset(); this.ch.reset();
    this._go = { to: DEFAULT_AREA, spawn: null, fresh: true }; this.fadeTo = 1; this.locked = true;
    return true;
  }
  /** can the hero stand at p {x, z, y}? (a floor under it, no solid box around his body) */
  _spotOk(p) {
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.z)) return false;
    const W = this.W, gy = groundAt(W, p.x, p.z, Number.isFinite(p.y) ? p.y + 40 : Infinity); if (!Number.isFinite(gy)) return false;
    const B = W.boxes; for (let i = 0; i < B.length; i++) { const b = B[i]; if (b.solid && !b.walk && !b.gate && !b.actor && b.brk === undefined && p.x > b.x0 + 2 && p.x < b.x1 - 2 && p.z > b.z0 + 2 && p.z < b.z1 - 2 && gy + 50 > b.y0 && gy + 10 < b.y1) return false; }
    return true;
  }
  /** put the hero at a named spawn of the area (docs/v2/AREA_FORMAT.md 3); a section id still works for the test route */
  _enterAt(spawn, keep) {
    if (keep && !this._spotOk(keep)) { console.warn('[v2g] the kept position has no floor or is inside a wall - the spawn is used instead'); keep = null; }   // a broken save, or the area changed since it was written (INTEGRATE-VERIFY)
    const sim = this.sim, h = sim.hero, sp = keep ?? (spawn ? this.area.spawns?.[spawn] ?? null : null), ha = this.heroA;   // an unknown name: a section id of the test route (sim.teleport), else the default spawn the stage already used
    if (sp && Number.isFinite(sp.x) && Number.isFinite(sp.z)) {
      h.x = sp.x; h.z = sp.z; const gy = groundAt(this.W, h.x, h.z, sp.y != null ? sp.y + 40 : Infinity); if (Number.isFinite(gy)) h.y = gy;
      h.vx = 0; h.vz = 0; h.vy = 0; if (h.safe) { h.safe.x = h.x; h.safe.y = h.y; h.safe.z = h.z; }
      if (Array.isArray(sp.face)) { const l = hyp(sp.face[0], sp.face[1]) || 1; h.dirX = sp.face[0] / l; h.dirZ = sp.face[1] / l; if (h.facing !== undefined) h.facing = h.dirX < 0 ? -1 : 1; if (ha) { ha.dx = h.dirX; ha.dz = h.dirZ; } }
    } else if (spawn && sim.teleport) sim.teleport(spawn);
    if (!sp && ha && h.dirX !== undefined) { ha.dx = h.dirX; ha.dz = h.dirZ ?? 0; }
    this._exitIn = null; this._exitBusy = false;
  }
  _makeFx() {
    const p = this.perf;
    try { this.fx = createFx(this.glr.gl, { tier: p.tier, post: p.post, groundY: 0, lightPools: true, onEvent: this.bridge.onEvent }); }
    catch (e) { console.warn('[v2g] effects are off:', String(e?.message ?? e)); this.fx = null; }
    this.ult.make();   // ULT
    this._applySettings();   // TITLE
    this._dashRb = -1;
    for (let i = 0; i < this.shotN; i++) this.shotL[i]._rb = undefined;   // handles of a lost context are dead
    this.shotN = 0;
    this._makeWhip();
  }
  /** the whip: chain (per performance tier), its own renderer (WebGL2 only) and the default wiring of its events to effects + feel */
  _makeWhip() {
    const glr = this.glr; if (!glr || !glr.webgl2) return;
    this.whipLink = whipFx(this.fx, feel);
    const tier = this.perf.tier;
    if (!this.whip || this._whipTier !== tier) { this.whip = createWhip({ tier, onEvent: this._whipEv }); this._whipTier = tier; this._whipReset = true; }
    if (!this.wr) { try { this.wr = new WhipRenderer(glr.gl); } catch (e) { console.warn('[v2g] the whip is not drawn:', String(e?.message ?? e)); this.wr = null; } }
  }
  /** draw every model, texture and effect once and block until the GPU has really done it (no hitch in the first fight) */
  _warm(part = 0) {   // part 1 / 2 = its two halves on their own (CROSSING: a frame of the passage is drawn between them); 0 = both
    const glr = this.glr, gl = glr.gl, fx = this.fx, g = this.game, h = this.sim.hero;
    if (part === 2) { if (fx) { fx.clear(); if (!this.cx.slicing) { this._gl(g.viewW, g.viewH, 1, false); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, PX); } } return; }
    this._camera(1 / 60);
    try { this.brk.warm(glr); warmMotion(this.heroA, this.sim.enemies, this.cast.assets); } catch (e) { console.warn('[v2g] warm:', String(e?.message ?? e)); }   // PERF: tables and buffers that were made in the frame that first needed them
    if (fx) {
      const P = PRESET_IDS, x = h.x + 60, y = h.y, z = h.z, ev = fx.onEvent;
      fx.onEvent = null; fx.feelOn = false;   // warm-up is silent and must not leave a hit-stop or a flash behind
      for (const n of ['hit.slash.light', 'hit.slash.heavy', 'hit.crit', 'hit.finisher', 'hit.guard', 'move.dash', 'move.land', 'move.step', 'move.jump', 'enemy.hurt', 'enemy.death.bone', 'enemy.death.ash', 'bell.found', 'sera.lantern', 'mage.cast', 'death.skeleton', 'death.corpse', 'death.armor', 'death.ghost', 'death.bat', 'death.mage.crystal', 'bell.echo']) if (P[n] !== undefined) fx.playAt(P[n], x, y + 50, z, 1, 0, 1, x + 200, y, z);
      const el = elementOf(this.pos, null); shotImpact(fx, el, x, y + 50, z, y);
      const rb = fx.ribbons.start(DASH_TRAIL); fx.ribbons.push(rb, x, y + 50, z, 0, 0, 0); fx.update(0.02); fx.ribbons.push(rb, x + 30, y + 50, z, 0, 0, 0); fx.ribbons.end(rb);
      fx.feel.flash(1, 1, 1, 0.2); this.ult.warm(false); fx.update(0.03);   // ULT: its looks are drawn once here
      fx.onEvent = ev; fx.feelOn = true;
    }
    this._gl(g.viewW, g.viewH, 1, true);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, PX); this.ult.warm(true);
    if (part !== 1 && fx) { fx.clear(); this._gl(g.viewW, g.viewH, 1, false); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, PX); }
  }
  // ───────────────────────── characters ─────────────────────────
  _poolOf(model) { let p = this.pool.get(model); if (!p) { p = []; this.pool.set(model, p); } return p; }
  /** free the character and weapon models the next area does not use (their pooled actors go with them) */
  _dropModels(models, weapons) {
    const cast = this.cast, cr = this.cr; if (!cast || !cr) return;
    for (const [id, a] of [...cast.assets]) if (!models.has(id)) { cr.remove(a.gpu); cast.assets.delete(id); this.pool.delete(id); }
    for (const [id, w] of [...cast.weapons]) if (!weapons.has(id)) { cr.remove(w.gpu); cast.weapons.delete(id); }
  }
  /** the arena of this area is cleared and no story is plugged in: exits locked by a key open (the story lane owns this later) */
  _autoOpen() {
    for (const x of this.area?.exits ?? []) {
      if (!this._autoKey(x)) continue;
      const areaId = this.area.id;
      hasArea(x.to).then((ok) => (ok ? flagsThatOpen(areaId, this.worldFlags, x.id) : undefined)).then((fl) => {
        if (fl === undefined || !this.glr || this.area?.id !== areaId) return;
        this._toast((x.label ? x.label + ': ' : '') + '길이 열렸습니다.', 'info');
        if (fl) this.setWorldFlags(fl);          // the world has a state for it (the gate leaves swing open, the blocker goes): rebuild the area in that state
        else this._setLock(x.id, areaId, null);  // no such state: only the wall in the exit box goes
      });
    }
  }
  _newActor(kind) { const K = KINDS[kind]; if (!K) return null; const a = this.cast.actor(K.model, K.weapon, { height: K.height, grip: K.grip, scale: K.scale }); if (a) { a.kind = kind; a.e = null; } return a; }
  _take(e) {
    const K = KINDS[e.kind]; if (!K) return null;
    const p = this._poolOf(K.model); let a = p.length ? p.pop() : this._newActor(e.kind);
    if (!a) {   // a kind the area did not list (added by the rules or the story while playing): load its model once, the enemy is drawn when it has arrived
      const cast = this.cast, J = this._modelJobs;
      if (cast && !cast.assets.has(K.model) && !J.has(K.model)) { J.add(K.model); cast.load([{ model: K.model }], K.weapon ? [K.weapon] : [], { texCap: this.perf.texCap }).catch((er) => console.warn('[v2g] model failed to load:', K.model, String(er?.message ?? er))).then(() => { J.delete(K.model); if (!cast.assets.has(K.model)) J.add(K.model); }); }
      return null;
    }
    if (!a.warnH) a.warnH = new Int32Array(8); a.warnN = 0; a.warnAtk = null;
    a.kind = e.kind; a.e = e; a.hitAge = 9; a.seen = 0; a.dieAge = -1; a.dieHold = 0; a.accDt = 0; a.vis = !e.hid; a.kbT = 0; a.wasDead = false; a.seed = Math.random() * 7;
    const fx = e.dirX ?? e.facing ?? -1, fz = e.dirZ ?? 0, l = hyp(fx, fz) || 1; a.dx = fx / l; a.dz = fz / l;
    a.anim.play(a.asset.clips.idle ? 'idle' : Object.keys(a.asset.clips)[0], { fade: 0, restart: true }); a.anim.update(0);
    if (e.brother !== undefined && a.who !== e.brother) this.cast.arm(a, e.brother);   // PIECE 4: a pooled body takes this brother's thing
    e._a3 = a; this.actors.push(a);
    return a;
  }
  /** PIECE 4: a brother lies relieved in this night's memory, his flag does not stand (a save in the middle of the relief): the story hears of it again */
  _reliefs() { const E = this.sim.enemies; for (let i = 0; i < E.length; i++) { const e = E[i]; if (e.brother === undefined || !e.dead || this.host.flag('p4_' + e.brother + '_sent')) continue; let n = 1; for (const b of ['rolf', 'ian', 'dit', 'bern', 'loren', 'markus']) if (this.host.flag('p4_' + b + '_sent')) n++; this.people.standBy(e); this.emit('play.relief', { id: e.brother, n, again: true }); } }
  /** PIECE 4: has this place a changing part of that name? */
  _partOf(id) { const C = this.W.changing; if (C) for (let i = 0; i < C.length; i++) if (C[i].id === id) return true; return false; }
  /** an enemy starts to die: its death clip plays for the kind's own time (e.dying), the last DIE_T seconds dissolve to ash */
  _dying(a, e) { a.dieAge = 0; a.dieHold = Math.max(0, (e.dying > 0 ? e.dying : DIE_T) - DIE_T); }
  /** PIECE 2 (CAST-A): the bride's true age is a second body: fetched ahead of time, and changed when the rules say so (bphase 2) */
  _age(K) { const c = this.cast, J = this._modelJobs, id = K.model2; if (!c || !id || c.assets.has(id) || J.has(id)) return; J.add(id); c.load([{ model: id }], [], { texCap: this.perf.texCap }).catch((er) => console.warn('[v2g] model failed to load:', id, String(er?.message ?? er))).then(() => J.delete(id)); }
  _swapAge(e) {
    const K = e.def, id = K.model2, a = e._a3; if (e.active || e.bphase > 1) this._age(K);
    if (!(e.bphase > 1) || !a || a.asset.id === id || !this.cast.assets.has(id)) return; const p = this._poolOf(id), b = p.length ? p.pop() : this.cast.actor(id, null, { height: K.height }); if (!b) return;
    const i = this.actors.indexOf(a), vis = a.vis; this._free(a); b.kind = e.kind; b.e = e; b.hitAge = 9; b.seen = a.seen ?? 0; b.dieAge = -1; b.dieHold = 0; b.accDt = 0; b.vis = vis; b.kbT = 0; b.wasDead = false; b.seed = a.seed; if (!b.warnH) b.warnH = new Int32Array(8); b.warnN = 0; b.warnAtk = null; b.dx = a.dx; b.dz = a.dz;
    b.anim.play('float_idle', { fade: 0, restart: true }); b.anim.update(0); e._a3 = b; if (i >= 0) this.actors[i] = b; else this.actors.push(b);
  }
  _free(a) { if (a._fly === true) { a._fly = false; delete a.offMatrix; } if (a.warnN && this.fx) { for (let i = 0; i < a.warnN; i++) this.fx.quads.kill(a.warnH[i]); } a.warnN = 0; a.warnAtk = null; if (a.e && a.e._a3 === a) a.e._a3 = null; a.e = null; this._poolOf(a.asset.id).push(a); }
  /**
   * Where a wound-up attack will land, for the shapes the plain disc cannot show (PLAY_API 7): a fan (atk.arc), lanes of shots
   * (atk.mark.box x fan), circles away from the body (atk.mark.radius + ring: where the called ghosts rise), the ring in the air
   * of a scream (atk.air). Laid once when the wind-up starts as ground marks of the effects engine that fill up until the strike;
   * taken away when the wind-up ends or is broken. A song (atk.pulse) keeps its circle for as long as it is sung.
   */
  _warn(a, e, fx) {
    const A = e.atk, on = !!A && this.sim.U?.freeze !== true /* ULT: under the held night the mark is put out (its life would run away while the enemy stands still); when the night breathes on it is laid again and fills in the time that is left */ && !e.dead && e.state !== 'dead' && (e.tele > 0 || (!!A.pulse && e.state === 'attack' && a.warnAtk === A));
    if (!on) { if (a.warnN) { for (let i = 0; i < a.warnN; i++) fx.quads.kill(a.warnH[i]); a.warnN = 0; } a.warnAtk = null; return; }
    if (a.warnAtk === A) return;
    a.warnAtk = A;
    if (A.guard === 'break' && !A.pulse && !A.bind && this.host && !this.host.model.first.violet) { const h = this.sim.hero, ex = e.x - h.x, ez = e.z - h.z; if (ex * ex + ez * ez < 160000) this.host.firstUse('violet'); }   // (the first violet mark near him - the plain disc of _decals, a mark laid here, or a circle of the bride's: what the colour means)
    const M = A.mark ?? null; if (!A.arc && !M && !A.air) return;
    const Qd = fx.quads, H = a.warnH, gy = e._gy ?? e.gy ?? e.y, dx = e.dirX ?? a.dx, dz = e.dirZ ?? a.dz, yaw = Math.atan2(dz, dx);
    const T = Math.max(0.15, (A.windup ?? 0.8) * (1 - clamp(e.tele, 0, 1))), life = T + 0.14 + (A.pulse ? A.strike ?? 0 : 0), col = A.guard === 'break' ? WARN_BREAK : WARN_COL;
    let n = 0;
    if (A.arc) H[n++] = Qd.ground(Q.SECTOR, e.x, gy, e.z, A.arc.r, A.arc.r, yaw, life, col, 1, 1, T, 0, 1, 0, A.arc.deg * 0.5 * Math.PI / 180, 0.06);
    if (M && M.box) { const fan = M.fan ?? 1, sp = (M.spread ?? 0) * Math.PI / 180, f0 = M.box.f0, f1 = M.box.f1;
      for (let i = 0; i < fan && n < 6; i++) { const an = yaw + (i - (fan - 1) / 2) * sp, cx = Math.cos(an), cz = Math.sin(an), m = (f0 + f1) * 0.5; H[n++] = Qd.ground(Q.LINE, e.x + cx * m, gy, e.z + cz * m, (f1 - f0) * 0.5, Math.max(14, M.box.side * 1.5), an, life, col, 1, 1, T, 0, 1, 0, 0, 0.06); } }
    if (M && M.radius) {
      if (M.ring) { const k = A.summon ? A.summon.n : 2, t1 = (e.t ?? 0) + T; for (let i = 0; i < k && n < 7; i++) { const an = t1 * 1.7 + i * 6.2832 / k; H[n++] = Qd.ground(Q.CIRCLE, e.x + Math.cos(an) * M.ring, gy, e.z + Math.sin(an) * M.ring * 0.8, M.radius.r, M.radius.r, 0, life, col, 1, 1, T, 0, 1, 0, 0, 0.08); } }
      else H[n++] = Qd.ground(Q.CIRCLE, e.x + dx * (M.radius.fwd ?? 0), gy, e.z + dz * (M.radius.fwd ?? 0), M.radius.r, M.radius.r, 0, life, col, 1, 1, T, 0, 1, 0, 0, 0.08);
    }
    if (A.radius && !(M && M.radius) && n < 7) H[n++] = Qd.ground(Q.CIRCLE, e.x + dx * (A.radius.fwd ?? 0), gy, e.z + dz * (A.radius.fwd ?? 0), A.radius.r, A.radius.r, 0, life, col, 1, 1, T, 0, 1, 0, 0, 0.08);   // MAGIC: an attack that strikes in a circle and had no mark of its own (the queen's scream) shows its reach on the floor (FX.md 7 rule 4), in the colour that says whether it can be guarded: it lay there red under a violet ring
    if (A.air && n < 8) { const r = A.radius?.r ?? M?.radius?.r ?? 200; H[n++] = Qd.ground(Q.RING, e.x, gy + 78, e.z, r, r, 0, life, WARN_AIR, 0.12, 1, 0, 0, 1, 0, 0, 0.06); }
    a.warnN = n;
  }
  /** baked light of the stage at a point -> out[0..2] (same formula as world.js lightAt without a normal; allocation-free) */
  _tintAt(W, x, y, z, k0, max, out) {
    const L = W.light; let r = L.ambient[0] + L.moon[0] * 0.55, g = L.ambient[1] + L.moon[1] * 0.55, b = L.ambient[2] + L.moon[2] * 0.55;
    const PL = W.lights;
    for (let i = 0; i < PL.length; i++) {
      const p = PL[i], dx = p.x - x, dy = p.y - y, dz = p.z - z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > p.r * p.r) continue;
      const q = 1 - Math.sqrt(d2) / p.r, k = q * q * 0.7 * p.i; r += p.c[0] * k; g += p.c[1] * k; b += p.c[2] * k;
    }
    if (k0 === 1) { out[0] = clamp(r, 0, max); out[1] = clamp(g, 0, max); out[2] = clamp(b, 0, max); }
    else { out[0] = clamp(0.5 + 0.7 * r, 0, max); out[1] = clamp(0.5 + 0.7 * g, 0, max); out[2] = clamp(0.5 + 0.7 * b, 0, max); }
    return out;
  }
  /**
   * LIGHT: the light on a body standing at (x, y, z). o.tint = what comes from all around (sky, moon and a part of the lamps), o.lamp = the other part of the
   * lamps with its direction: the side towards the lamp is bright, the far side is not, and it goes when he has walked past. The sum is about what the flat
   * tint was - the picture does not get brighter. Between two equal lamps there is no side: more of their light stays all around.
   */
  _bodyTint(x, y, z, o) {
    const W = this.W, L = W.light, PL = W.lights, out = o.tint, lp = o.lamp; let lr = 0, lg = 0, lb = 0, dx0 = 0, dy0 = 0, dz0 = 0, sum = 0;
    for (let i = 0; i < PL.length; i++) {
      const p = PL[i], dx = p.x - x, dy = p.y - y, dz = p.z - z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > p.r * p.r) continue;
      const d = Math.sqrt(d2) + 1, q = 1 - d / p.r; if (q <= 0) continue; const k = q * q * 0.7 * p.i, w = k * (p.c[0] * 0.35 + p.c[1] * 0.5 + p.c[2] * 0.15) / d;
      lr += p.c[0] * k; lg += p.c[1] * k; lb += p.c[2] * k; dx0 += dx * w; dy0 += dy * w * 0.6; dz0 += dz * w; sum += w * d;
    }
    if (L.calm > 0) {   // PIECE 4: `calm` of the stage's light: in a room of red fire a body keeps a part of its own colours (black iron stood there in red lacquer, a pale man was one salmon-pink shape). The walls stay red
      const m = lr > lg ? (lr > lb ? lr : lb) : lg > lb ? lg : lb, lo = m * L.calm, lb0 = lo * 0.8, up = (lg < lo ? lo - lg : 0) + (lb < lb0 ? lb0 - lb : 0);
      if (up > 0) { if (lr === m) lr -= up * 0.42; if (lg < lo) lg = lo; if (lb < lb0) lb = lb0; }
      if (lr > lg * 1.12 && lb > lg * 0.8) lb = lg * 0.8;   // red fire and the cold lamp of the hall together made pink steel and pink faces: beside fire a body is lit orange
    }
    const len = Math.sqrt(dx0 * dx0 + dy0 * dy0 + dz0 * dz0), dir = sum > 1e-5 ? Math.min(1, len / sum) : 0, away = 0.72 * dir, bk = len > 1e-6 && dz0 > 0 ? dz0 / len : 0, f = 0.7 * (1 - away * (1 - 0.85 * bk)) + 0.16 * bk * dir, g = 2.2 * 0.7 * away, r = 0.55;   // bk: a fire BEHIND him (deeper in the picture) must not leave the side we see in the dark: there he keeps the light from all around
    out[0] = clamp(0.5 + 0.7 * (L.ambient[0] + L.moon[0] * r) + f * lr, 0, 1.6); out[1] = clamp(0.5 + 0.7 * (L.ambient[1] + L.moon[1] * r) + f * lg, 0, 1.6); out[2] = clamp(0.5 + 0.7 * (L.ambient[2] + L.moon[2] * r) + f * lb, 0, 1.6);
    if (L.calm > 0 && out[0] > out[1] * 1.06 && out[2] > out[1] * 0.92) out[2] = out[1] * 0.92;
    if (L.calm > 0) { const m = out[0] > out[1] ? (out[0] > out[2] ? out[0] : out[2]) : out[1] > out[2] ? out[1] : out[2]; if (m > 1) { const q = (1 + (m - 1) * 0.4) / m; out[0] *= q; out[1] *= q; out[2] *= q; } }   // (between six fires a dark red breastplate became a strawberry: over 1 only two fifths of it count)
    if (len > 1e-6) { lp[0] = dx0 / len; lp[1] = dy0 / len; lp[2] = dz0 / len; } lp[4] = Math.min(1.5, g * lr); lp[5] = Math.min(1.5, g * lg); lp[6] = Math.min(1.5, g * lb);
  }
  // ───────────────────────── rule hooks -> feel + effects ─────────────────────────
  /**
   * One-shot effect preset owned by the scene: picture + its sound event through the bridge, WITHOUT the preset's own
   * screen feel (hit-stop, shake, zoom come from the feel table once — see hit()). silent = picture only.
   * Without the effect engine (WebGL1) only the sound event is sent.
   */
  _fxp(name, x, y, z, dx, dz, pow, silent) {
    const fx = this.fx, id = PRESET_IDS[name]; if (id === undefined) return;
    if (!fx) { if (!silent) { try { this.bridge.onEvent(name, x, y, z, 1); } catch { /* no audio */ } } return; }
    const ev = fx.onEvent; fx.feelOn = false; if (silent) fx.onEvent = null;
    try { fx.playAt(id, x, y, z, dx, dz, pow, x + dx * 320, y, z + dz * 320); } catch { /* no audio */ }
    fx.feelOn = true; fx.onEvent = ev;
  }
  /** one melee contact: effect + sound + haptics in ONE call (bridge.strike); the screen feel is applied once from the table recipe */
  /** quiet (MEND 3): somebody else's blow: its light and its sound, but the time, the picture and the phone stay with the one who plays */
  _strike(weapon, material, st, flags, x, y, z, dx, dz, quiet = false) {
    const fx = this.fx, buzz = feel.vibrate; let r = null; if (quiet) feel.vibrate = false;
    if (fx) { fx.feelOn = false; const gy = groundAt(this.W, x, z, y + 10); fx.groundY = Number.isFinite(gy) && y - gy < 400 ? gy : 0; }   // MEND2: the floor under the blow (a terrace, steps): its light lies on it, its ring fades before it
    try { r = this.bridge.strike(fx, weapon, material, st, flags, x, y, z, dx, dz); } catch { r = null; }
    if (fx) { fx.feelOn = true; fx.groundY = 0; }
    if (quiet) { feel.vibrate = buzz; return null; }
    const F = fx ? fx.feel : null;
    if (F && r) {
      F.hitStop(r.stop, !!r.big); fx.trauma(r.shake, dx, 0, dz); if (r.kick) F.kick(dx, 0, dz, r.kick);
      if (r.zoom > 1) F.zoomPunch(r.zoom - 1, (r.zoomT ?? 0) * 0.5);
      if (r.slow) F.slowMo(r.slow[1], r.slow[0]);
      if (flags & FLAG.finisher) { F.flash(1, 0.92, 0.75, 0.42); F.vignette(1, 0.45, 0.1, 0.3); }
    }
    this.feelN++; this.lastFeel = r;
    return r;
  }
  _hooks() {
    const sc = this;
    const snd = (name, pos) => { try { return feel.play(name, pos); } catch { return null; } };
    // MEND2: e = whose number it is (null: a number of the hero). It stands beside his bar on the side away from the hero and goes with him; two at most a body: a new one pushes the last one up and takes the place of the one before
    const number = (x, y, z, str, color, big, e = null) => {
      if (e !== null && e._hd !== undefined) { x = e.x + e._hd[0]; y = e.y + e._hd[1]; z = e.z + e._hd[2]; }   // MEND3: the top of his head as it is drawn (ui/hud.js headOf)
      const N = sc.numbers; let n = null, last = null;
      if (e !== null) for (let i = 0; i < N.length; i++) { const q = N[i]; if (!q.on || q.e !== e) continue; if (color === WORD) { if (q.color === WORD) { if (q.t > 0.12) q.t = 0.12; return; } continue; } if (last === null) last = q; else if (q.t > last.t) { n = q; } else { n = last; last = q; } }   // (a word is said once and stays while the blows go on)
      if (last !== null) last.up = 1;
      if (n === null) { n = N[0]; for (let i = 0; i < N.length; i++) { if (!N[i].on) { n = N[i]; break; } if (N[i].t > n.t) n = N[i]; } }
      n.on = true; n.x = x; n.y = y; n.z = z; n.str = str; n.color = color; n.t = 0; n.big = !!big; n.e = e; n.up = 0; n.lift = 0; n.at = -1; n.side = e !== null && e.x < sc.sim.hero.x - 6 ? -1 : 1;
    };
    return {
      hit(e, dmg, mv, x, y, z, info) {
        const h = sc.sim.hero, K = KINDS[e.kind], kill = e.hp <= 0, blocked = !!info?.blocked && !kill;
        const st = mv?.strength ?? mv?.str ?? (mv?.finisher || mv?.id === 'sw3' ? 'H' : 'M');
        const ward = e.kind === 'elsebeth' && dmg <= 0 && !kill;   // MEND2: her years are kept by the dark mirrors (bride.js brideFloor), or by the thorns that hold him: the blow rings on glass, no warm star, and says why
        let flags = (mv?.crit ? FLAG.crit : 0) | (blocked || ward ? FLAG.guard : 0);
        if (kill) { flags |= FLAG.kill; let left = 0; const E = sc.sim.enemies; for (let i = 0; i < E.length; i++) if (E[i] !== e && !E[i].dead && E[i].state !== 'dead' && E[i].hp > 0 && (E[i].yard || !e.yard)) left++; if (e.yard && left === 0) flags |= FLAG.finisher; }
        const dx = info?.dirX ?? h.dirX ?? h.facing ?? 1, dz = info?.dirZ ?? h.dirZ ?? 0;
        const wpn = mv?.weapon ?? 'whip';
        if (sc.whip && wpn === 'whip') { const C = sc.whipCrack; C.x = x; C.y = y; C.z = z; C.strength = CRACK_K[st] ?? 1; sc.whip.set('crack', C); }   // the tip lands on the hit point in this tick; the hit-stop freezes it there
        sc._hitSnap = true;   // WHIP: the frames of this tick show the tick itself (no interpolation lag) - lash on the enemy, spark, number and flinch share one frame and the freeze starts on it (tools/v2/whip_feel.mjs)
        const light = mv !== undefined && mv !== null && (mv.great === true || mv.id === 'bell');   // ULT: a blow of the bell or of the great blow has its own light, sound and push (ultshow.js), once for all of them
        const ally = mv !== undefined && mv !== null && mv.ally === true;   // MEND 3: the hunter at the chapel's door struck him (duo.js Watch, sim.lash)
        if (light || ally) sc._hitSnap = false;
        const r = light ? (sc.ult.hit(e, mv, x, y, z, dx, dz, kill), null) : sc._strike(wpn, ward ? 'armor' : skinOf(e) ?? info?.material ?? K?.material ?? 'bone', st, flags, x, y, z, dx, dz, ally);
        if (sc.sim.temper > 1 && wpn === 'whip' && !blocked) snd('whip.temper', e); if (e.kind === 'mirror_maid' && !blocked && (e._blows = (e._blows | 0) + 1) % 3 === 0) snd('maid.ring', e);   // PIECE 2: the iron that lay a hundred years rings lower under the crack
        if (blocked && e.kind === 'gravekeeper_armor') { sc.mg.plate(e, x, y, z, dx, dz); if (e._backHit !== true && !(sc.sim.time - (e._plateT ?? -9) < 2.5 && sc.sim.time >= e._plateT)) { e._plateT = sc.sim.time; number(e.x, e.y + (e.h ?? 80), e.z, '앞은 단단합니다', WORD, false, e); } } else if (info?.back === true) e._backHit = true;   // MEND3: a blow on the plate is seen to stop, and a word says why until his back has been struck once
        if (ward) { number(e.x, e.y + (e.h ?? 80) + 26, e.z, e.bphase === 1 ? '거울이 막습니다' : '가시가 막습니다', WORD, false, e); if (e.bphase === 1) { try { sc.night.warded(x, y, z); } catch { /* effect */ } } }
        if (!blocked && !ward && !light) sc._fxp('enemy.hurt', x, y, z, dx, dz, 1, true);
        e._blk = blocked; if (e._a3 && !ward) e._a3.hitAge = 0;
        if (dmg > 0 || blocked) number(e.x, e.y + (e.h ?? 80) + 26, e.z, String(dmg), blocked ? '#9fb4d8' : skinOf(e) === 'iron' ? '#8a8f9a' : ally ? '#c6d0e2' : st === 'H' || st === 'F' ? '#ffd870' : '#ffffff', st === 'F' || !!(flags & FLAG.crit), e);
        if (!ally) try { input.rumble?.(0.3, 0.5, 40); } catch { /* no pad */ }
        return r;   // the rules may read r.stop (same table); the scene still owns the freeze
      },
      kill(e) {
        const K = KINDS[e.kind], h = sc.sim.hero, dx = h.dirX ?? h.facing ?? 1, dz = h.dirZ ?? 0, a = e._a3;
        if (e.empty === true) { sc.emit('enemy.kill', { enemy: e }); if (e.group && sc.groupLeft(e.group) === 0) sc.emit('group.clear', { group: e.group }); return; }   // PIECE 4: relieved: the armour stands on, nothing falls to ash
        if (a && a.dieAge < 0) sc._dying(a, e);
        const bone = (K?.death ?? (K?.material === 'bone' ? 'bone' : 'ash')) === 'bone';
        if (bone) sc._fxp('enemy.death.bone', e.x, e.y, e.z, dx, dz, 1, true);   // the kill layer of the hit sound already carries the collapse
        sc.mg.death(e, 0, dx, dz);   // FX3: each kind dies its own death - the beat of the killing blow (magic.js death: the mage's crystal bursts, a blue flame leaves the keeper's helmet)
        if (sc.ult.on && (sc.sim.hero.act === 'ult' || sc.sim.hero.act === 'oath') && e.group && sc.groupLeft(e.group) === 0) sc.ult.won.push(e.group);   // ULT: a fight won by the great blow - the story speaks when the moon has fallen (update below)
        sc.emit('enemy.kill', { enemy: e });
        if (e.group && sc.groupLeft(e.group) === 0) sc.emit('group.clear', { group: e.group });
      },
      heroHurt(dmg, pit) {
        const h = sc.sim.hero, r = snd('hero.hurt', h), F = sc.fx?.feel;
        if (F) { F.hitStop(r?.stop ?? 0.07); F.addTrauma(r?.shake ?? 0.4); F.hurt(0.62); } else sc.game.vignette?.('#ff0020', 0.26, 6);   // LIGHT: a thin rim for a third of a second, not a red picture
        if (!pit) sc._fxp('enemy.hurt', h.x, h.y + 55, h.z, -(h.dirX ?? 1), -(h.dirZ ?? 0), 1.4, true);
        sc.host?.wounded(); sc.feelN++;
      },
      sfx(name) {
        const h = sc.sim.hero, dx = h.dirX ?? h.facing ?? 1, dz = h.dirZ ?? 0;
        if (name === 'dash') sc._fxp('move.dash', h.x, h.y, h.z, dx, dz, 1, false);
        else if (name === 'jump') sc._fxp('move.jump', h.x, h.y, h.z, dx, dz, 1, false);
        else if (name === 'land') { const own = h.move?.snd === 'bran.land', hard = own || sc._fallV < -900; sc._fxp('move.land', h.x, h.y, h.z, dx, dz, own ? 2.6 : hard ? 1.4 : 0.8, hard);   /* own: Bran's blow out of the jump: the ring runs out as far as it strikes (130 px) */ if (hard) { snd('move.land_heavy', h); sc.fx?.feel.addTrauma(0.08); } }
        else if (name === 'swing') { try { feel.swing('blunt', 'M', sc._actE ?? null); } catch { /* no audio */ } sc._actE = null; }
        else if (name === 'cast') { snd('enemy.mage.chant', sc._actE ?? null); sc._actE = null; }
        else if (name === 'parry') { sc._strike('whip', 'armor', 'H', FLAG.parry, h.x + dx * 46, h.y + 58, h.z + dz * 46, dx, dz); if (!(sc.sim.time - sc._parryT < 0.9 && sc.sim.time >= sc._parryT)) { sc._parryT = sc.sim.time; sc.hud.callout?.(h.x + dx * 30, h.y + 118, h.z + dz * 30, '튕겨냄', 'parry'); } }
        else if (name === 'guard') { sc._strike('whip', 'armor', 'M', FLAG.guard, h.x + dx * 40, h.y + 58, h.z + dz * 40, dx, dz); sc.hud.callout?.(h.x + dx * 30, h.y + 118, h.z + dz * 30, '막음', 'guard'); }
        else if (name === 'die') { snd('hero.hurt', h); sc.emit('hero.dead', {}); }
        else { const mv = h.move; try { feel.swing(mv?.weapon ?? 'whip', mv?.strength ?? mv?.str ?? (h.combo >= 2 ? 'H' : 'M'), h); } catch { /* no audio */ } }   // the picture is the lash itself (_sync)
      },
      spark(x, y, z, kind) {
        if (kind === 'shot' && sc.ult.quench(x, y, z)) return;   // ULT: an old shot goes out in the moonlight, not in its own red
        if (kind === 'shot') { const el = shotElement(sc.sim, x, y, z); if (sc.fx) { const gy = groundAt(sc.W, x, z, y + 20); shotImpact(sc.fx, el, x, y, z, Number.isFinite(gy) ? gy : y - 50); } sc.pos.x = x; sc.pos.y = y; sc.pos.z = z; try { feel.magic(el.sound, 'impact', sc.pos); } catch { /* no audio */ } }
        else if (kind === 'ward') sc._fxp('hit.guard', x, y, z, 1, 0, 1, true);
        else if (kind === 'hit' || kind === 'wisp') sc._fxp('enemy.hurt', x, y, z, 1, 0, kind === 'wisp' ? 0.6 : 1, true);
        else if (kind === 'slam') { sc._fxp('move.land', x, y, z, 1, 0, 1.5, true); sc.fx?.feel.addTrauma(0.12); }
        else if ((kind === 'parry' || kind === 'guard') && sc.sim.kit.id === 'bran') {   // PIECE 4: the played Bran's shield answers (his rules bring their own sounds, so sfx('parry' | 'guard') never comes)
          const h = sc.sim.hero, P = kind === 'parry'; sc._fxp('hit.guard', x + h.dirX * 10, y, z + h.dirZ * 10, h.dirX, h.dirZ, P ? 1.4 : 1, true);
          if (!P || !(sc.sim.time - sc._parryT < 0.9 && sc.sim.time >= sc._parryT)) { if (P) sc._parryT = sc.sim.time; sc.hud.callout?.(h.x + h.dirX * 30, h.y + 118, h.z + h.dirZ * 30, P ? '튕겨냄' : '막음', kind); }
        }
      },
      number(x, y, z, str, color) { const hh = sc.sim.hero, q = color === '#ff7060' ? (hh.dirX < 0 ? 34 : -34) : 0; number(x + q, y - (q !== 0 ? 6 : 0), z, str, color, false); },   // (MEND2: what he loses stands behind his shoulder, not between him and the mark over the foe before him)
      pull(e) { sc.whipPullE = e; },   // the charged whip caught something: the lash wraps it while it is pulled (WHIP.md 5)
      shake(px) { sc.fx?.feel.addTrauma(clamp(px / 40, 0, 0.6)); },
      done() { sc.doneT = 0; try { feel.bell('dawn'); } catch { /* no audio */ } sc.emit('area.clear', { area: sc.area?.id }); sc._autoOpen(); },
      // newer rule sets (docs/v2/PLAY_API.md 5) — optional calls
      step(side, speed, who) { if (who !== sc.sim.hero) return; sc._simSteps = true; sc.bridge.speed = speed; sc._fxp('move.step', who.x, who.y, who.z, 1, 0, 1, false); },
      enemySwing(e) { sc._actE = e; },
      cast(e, phase) { if (phase === 'charge') { try { feel.magic(elementOf(sc.pos, KINDS[e.kind]?.element).sound, 'charge', e); } catch { /* no audio */ } } },
      // a full effect preset by name (magic, shield, pickup ...): the preset brings its own sound events and screen feel
      fx(name, x, y, z, dx = 1, dz = 0, pow = 1, tx = x + dx * 320, ty = y, tz = z + dz * 320) { if (name === 'holy.bell' && sc.cx.shutNow()) return; if (sc.mg.fx(name, x, y, z, dx, dz, pow, tx, ty, tz)) return; const id = PRESET_IDS[name]; if (sc.fx && id !== undefined) sc.fx.playAt(id, x, y, z, dx, dz, pow, tx, ty, tz); },   // (WHIP2: no golden light from a bell that has just stayed shut)
      event(name, a, b, c, d, x, y, z) {
        if (name === 'ult') sc.ult.event(a, b, c, d, x, y, z);   // ULT
        if (name === 'bell') sc.emit('bell.echo', { r: c });                       // short ring (echo)
        else if (name === 'ringLong') sc._ringLong(b ?? null);                     // long ring: b = the kneeling boss to be sent off, or null = the scene decides (crossing)
        else if (name === 'deny') sc._deny(b, c);                                  // a tool could not be used: say why
        else if (name === 'ult') { if (b === 'start') { sc.hud.blow?.(sc.host?.STORY.TEXT?.ult?.name ?? '만월의 종'); sc.host?.ultUsed(); } }   // ULT: its name in the picture for 1.1 s; the lesson is over
        else if (name === 'oath') { if (b === 'start') sc.hud.blow?.(sc.host?.STORY.TEXT?.prompts?.dawn_wall?.label ?? '새벽 서약'); }   // BRAN-SWAP: the played Bran's great blow says its name too (his lesson ends by play.oath)
        else if (name === 'act') { if (a === sc.sim?.hero) { if (b === 'ring') sc.cx.prebuild(); else if (b === 'echo' || b === 'call') sc.host?.firstUse(b); } }   // CROSSING: the long ring is being wound up in front of a bell - the other night is built now, so its answer is there when the bell sounds
        else if (!sc.story && (name === 'kneel' || name === 'bossFlee' || name === 'bossReturn' || name === 'bossDown')) sc._bossNote(name, a, b);
        if (name === 'kneel' || name === 'silence') sc.mg.event(name, a, b);   // MAGIC: her song is broken - the rings she has in the air shatter
        if (name === 'tie') { const h = sc.sim.hero; sc.hud.callout?.(h.x + (h.dirX ?? 1) * 60, h.y + 172, h.z + (h.dirZ ?? 0) * 60, '「공격」을 길게 누르세요!', 'parry'); }   // at every tie, over the two whips (the lesson at the bottom comes once)
        if (name === 'summon') sc.mg.summon(a, b);   // FX3: a ghost the queen calls is seen rising out of its circle on the floor (magic.js summon)
        if (name === 'heroSwap') sc.duo.swapped(a.to); else if (name === 'braced') sc.duo.braced(); if (name === 'ally' || name === 'wheel') sc.ally.event(name, a, b); if (name === 'plateShut') { const t = sc.host?.STORY.TEXT?.toasts?.plate_shut; if (t) sc._toast(t, 'warn'); } else if (name === 'backToPost' && a) sc.homes.add(a.id);
        if (name === 'stilled') { sc.still.free(a.id); sc.amb.meal(); } if (sc.lights.n > 0) sc.lights.on(name, a, b); sc.night.event(name, a, b); if (sc.host?.piece >= 4) sc.amb.event(name, a, b); if (sc.mov.on) sc.mov.event(name, a);   // PIECE 2: a flame catches, a flame dies, the wind
        if (sc.story && name === 'ally') { if (typeof b === 'string') sc.emit('play.ally', { who: a?.who ?? 'bran', how: b, id: b === 'relief' ? c?.brother ?? null : a?.mark ?? null }); }   // PIECE 4: the rules' loose words as one plain object (the sheet's play.ally)
        else if (sc.story) { if (name === 'light' && a.kind === 'fog' && sc.host?.piece >= 4) sc.host.seraComes(); sc.emit('play.' + name, playData(name, a, b, c, d));   // (PIECE 2: the events of PLAY_API 16 carry one plain object)
          if (name === 'shove' && b === 'thrown') sc.emit('play.throwBack', { id: c?.brother ?? c?.kind ?? null });   // PIECE 4: Bran's shield has thrown him back (the lesson bran_push ends by it)
          if (name === 'boss.phase') sc.emit('boss.phase', a);   // PIECE 4: the captain's second and third part, raised by his own rules (ev6_captain_2, ev6_handover | ev6_handover_cut)
          const ph = name === 'kneel' || name === 'bossFlee' || name === 'bossReturn' || name === 'bossDown' ? sc.ch.phase(name, a, b) : null;   // STORY HOOK (DATA_FORMAT 6). CHAPTER: the flight and the return are staged in chapter.js, which raises flee / driven itself when the tear is over
          if (sc.host !== null) { if (ph === 'sent') sc.host.unteach(); else if (name === 'kneel' && b === 'rise') sc.host.stood(); }   // MEND 3
          if (ph) sc.emit('boss.phase', { boss: a?.kind ?? null, phase: ph }); if (name === 'bossDown') sc.emit('boss.down', { boss: a, knelled: !!b }); }
      },
      sound(name, pos) { if (name === 'bell.toll' && (sc.cx.shutNow() || sc.mg.tollHeld())) return; snd(name, pos ?? null); },   // (WHIP2: the long ring's toll is kept back when the bell has just stayed shut - the dull toll is the whole answer, with no tail)
    };
  }
  // ───────────────────────── tick ─────────────────────────
  update(dt) {
    const t0 = performance.now(), g = this.game;
    this.amb.tick(dt);   // AMBIENCE
    if (this.ult.won.length > 0 && (!this.ult.on || this.ult.t > TUNE.ult.slam + 1)) { const w = this.ult.won; this.ult.won = []; if (this.ready && this.sim) for (const q of w) if (this.groupLeft(q) === 0) this.emit('group.clear', { group: q }); }   // ULT
    if (this._offT > 0) this._offT -= dt;
    if (this._armT > 0) this._armT -= dt;
    if (this.cx.on) this.cx.tick(dt);   // CROSSING: gather -> ring -> passage (starts the load) -> reveal -> glow (crossing.js)
    if (this.fadeA !== this.fadeTo) { this.fadeA = this.fadeTo > this.fadeA ? Math.min(this.fadeTo, this.fadeA + dt / (this.xing ? 0.7 : 0.28)) : Math.max(this.fadeTo, this.fadeA - dt / (this._veilUnder ? 1.1 : 0.5)); if (this.fadeA <= 0 && !this.xing) { this.veil = '#000'; this._veilUnder = false; } }   // area travel: to black, load, back (a crossing: a pale veil, slower)
    if (this.duo.go !== null) this.duo.tick(dt);   // PIECE 2: the veil of a swap
    if (this._go && this.fadeA >= 1) {
      const go = this._go; this._go = null;
      this.gotoArea(go.to, go.spawn, go.keep || go.fresh ? { keepPosition: !!go.keep, same: !!go.same, cross: !!go.cross, fresh: !!go.fresh } : null).then((ok) => {
        this.locked = false; this.fadeTo = 0; this._exitBusy = false;
        if (go.cross) { try { this._crossed(go, ok); } catch (e) { this.xing = null; console.error('[v2g] crossing: the far side failed', e); } } else if (go.night) this.hud.banner?.('night');   // STORY HOOK: the far side of a crossing
      });
      return;
    }
    if (input.pressed('menu') && g.registry.title && !this.hud.modal && !(this.xing && (this.ready || !this.glError))) { if (this.ready) this._pause(); else this._leave(); if (!this.hud.modal) return; }   // ESC / START: the pause menu (leaving is one of its rows). SCREENS-VERIFY (11-19): while a bell crossing runs the key does nothing at all - it used to LEAVE the game during the seconds the far side is built (not ready); a far side that failed to build can still be left
    if (!this.ready || !this.glr || this.glr.lost) return;
    const sim = this.sim, inp = this.inp, fx = this.fx;
    let mx = input.analogX || input.axisX, mz = -(input.analogY || input.axisY);
    { const T = input.touchStick ?? input._touchVec; if (input.mode === 'touch' && T && T.mag > 0.1) { mx = T.x; mz = -T.y; } }   // touch stick: raw 360 degrees
    const modal = this.hud.modal ?? null, host = this.host, locked = this.locked || modal === 'dialog' || (host !== null && host.locks());   // UI_API 2: 'pause' freezes the rules, 'dialog' locks the hero; STORY HOOK: a camera shot or a lockInput step of the story locks him too
    if (modal === 'pause') { this._dropPresses(); this._state(); try { this.hud.update(dt, this.state); } catch (e) { this._hudFail(e); } this.updMs += performance.now() - t0; return; }
    if (locked) { mx = 0; mz = 0; this._dropPresses(); }   // WHIP: a press the rules still carry (their input buffer) when a dialogue, a crossing, a journey or the pause begins is dropped, never fired afterwards
    if (host !== null) {   // STORY HOOK: waits, camera shots, walking people, the rebuild after a changed area flag
      try { host.tick(dt); } catch (e) { if (!this._hostErr) { this._hostErr = true; console.error('[v2g] story host failed in its tick (play goes on):', e); } }
      if (host.walk !== null) { mx = host.walk.mx; mz = host.walk.mz; }   // STORY HOOK (STORY2): the story walks the hero to a mark (step moveHero) - the stick of this tick comes from the host, the rules do the walking
      // while the story holds the hero (a dialogue, a camera shot, the crossing) nothing may hurt him: the rules' own untouchable time is kept topped up
      const hold = modal === 'dialog' || modal === 'end' || host.locks() || this.xing !== null, hh = sim.hero;
      sim.hold = hold; this.ch.tick(dt);   // CHAPTER: enemies wait while the story holds the hero (PLAY: sim.hold); the queen's flight and the ending card run on the scene's clock
      if (hold) { if (!hh.dead && hh.ifr < 0.4) hh.ifr = 0.4; this._holdT = 0.5; } else if (this._holdT > 0) this._holdT -= dt;
      // a restored save: two seconds of the rules' untouchable time, without the blink, ended by his first attack (INTEGRATE-VERIFY found an enemy beside the saved spot hitting at once)
      if (this._graceT > 0) { this._graceT -= dt; if (hh.dead || hh.move || hh.charging) this._graceT = 0; else { if (hh.ifr < 0.15) hh.ifr = 0.15; if (this._holdT < 0.1) this._holdT = 0.1; } }
    } else this.ch.marks.tick();   // (a hall without a story: the boss's circles are drawn all the same)
    if (!this.ready || !this.sim) return;   // (a story step may have started a journey)
    inp.mx = mx; inp.mz = mz; if (!locked && input.pressed('jump')) inp.jump = true; inp.jumpHeld = input.down('jump'); inp.jumpUsed = false;   // WHIP: the jump is a press like the others now - the rules carry it (TUNE.bufT) instead of the shell's 0.12 s
    inp.attackHeld = input.down('attack'); inp.guard = !locked && (input.down('guard') || input.down('dash'));
    if (!locked) { if (input.pressed('attack')) inp.attack = true; if (input.pressed('dash')) inp.dash = true; if (input.pressed('lock')) inp.lockNext = true; }   // latched until a rule step consumes them (hit-stop)
    // skill (skill1) and bell (ult): handed to the rules that read them; while the rules cannot use them the pad shows them as not usable and a press says so
    inp.skillHeld = !locked && input.down('skill1'); inp.bellHeld = !locked && input.down('ult'); inp.callPick = this.ally.face.pick;   // (callPick: PIECE 4, whom the thumb points at)
    if (!locked) {
      if (input.pressed('skill1')) { if (this._caps.skill) inp.skill = true; else this._padOff('skill'); }
      if (this._ringTap) { this._ringTap = false; inp.skill = true; }
      if (input.pressed('ult')) { if (this._caps.bell) inp.bell = true; else this._padOff('bell'); }
      if (this._caps.ult && this.duo.kit.bell && input.pressed('skill2')) inp.ult = true;   // ULT: the moon of the gauge is spent (play/ult.js); not Sera's
      if (this.people.target && (this._use || input.pressed('confirm'))) { inp.attack = false; this._useTarget(); }   // the prompt: a tap on it, or the confirm key
    }
    this._use = false;
    if (sim.done) {
      this.doneT += dt;
      if (this.area.test && this.doneT > 1.2 && (inp.attack || input.pressed('confirm') || input.pointer.tapped)) { sim.reset(); this.cam.snap = true; fx?.clear(); this._makeFxHandles(); for (const n of this.numbers) n.on = false; inp.attack = false; g.flash?.('#000', 0.6, 3); this.emit('hero.respawn', {}); return; }
    }
    this._savePrev(); this._hitSnap = false;
    const pdt = fx ? fx.begin(dt) : dt;   // MAGIC 1b: the tick in two halves - the screen feel now, the effect pools after the rules (fx.advance below; docs/v2/FX.md 16.1)
    if (fx) { const F = fx.feel, ts = F.stop <= 0 && F.slowT > 0 ? F.slowScale : 1; if (ts !== this._ts) { this._ts = ts; try { feel.setTimeScale(ts); } catch { /* no audio */ } } }
    if (pdt > 0) {
      this._fallV = sim.hero.vy ?? 0;
      sim.update(pdt, inp); this.duo.hold();
      this.ally.tick(pdt, dt);
      if (host !== null && host.piece >= 2) host.dir.pin();   // PIECE 2: the bride waits in her own picture
      if (inp.jumpUsed) input.consume('jump');
      inp.attack = false; inp.dash = false; inp.lockNext = false; inp.skill = false; inp.bell = false; inp.jump = false; inp.ult = false;
      if (sim.stop > 0) sim.stop = 0;   // hit-stop is owned by the feel table (ENGINE_API 1)
    }
    if (fx) fx.advance(); this.ult.tick(sim.hero, pdt);   // MAGIC 1b: what the rules asked for in this tick (hit sparks, magic, lights) is one tick old in the frame of this tick - it used to be drawn at age 0 = invisible, first seen a tick later
    if (host !== null && host.st.state.done.length !== this._doneN) this._whens();   // PIECE 4: a sequence has ended: `done:` conditions
    this.parts.tick(pdt);   // PIECE 2: a part whose flag has turned moves
    this.brk.tick(pdt);   // BREAK: pieces fly, pickups are followed, the coin count goes to the HUD state
    this._sync(pdt, dt);
    this.mg.tick(fx ? fx.fr[3] : dt);   // MAGIC: finds of the echo, marks, the lantern's end, flares, the knells' lights
    this._camera(dt);
    for (let i = 0; i < this.numbers.length; i++) { const n = this.numbers[i]; if (n.on && (n.t += n.lift > 22 && n.color !== WORD ? dt * Math.min(3.5, 1 + (n.lift - 22) / 20) : dt) >= (n.color === WORD ? 1.1 : 0.8)) { n.on = false; n.e = null; } }   // (one that was pushed up by the next ones goes sooner: they climbed to the roofs in a column)
    this._state(); try { this.hud.update(dt, this.state); } catch (e) { this._hudFail(e); }
    const c = this.cam;
    try { feel.setListener(c.px, c.py, c.pz, c.fx, c.fy, c.fz, c.dist, (g.viewW / 2) / this.focal); feel.update(); } catch { /* no audio */ }
    this.updMs += performance.now() - t0;
  }
  _makeFxHandles() { this._dashRb = -1; this.shotN = 0; this._whipReset = true; this.mg?.cleared(); this.ult?.stop(); }
  /** WHIP: forget every press still waiting - the scene's latches and the rules' input buffer (docs/v2/PLAY_API.md 1.1) */
  _dropPresses() { const i = this.inp, s = this.sim; i.attack = false; i.dash = false; i.lockNext = false; i.skill = false; i.bell = false; i.jump = false; i.ult = false; if (s && s.dropPresses) s.dropPresses(); }
  _savePrev() {
    const sim = this.sim, h = sim.hero, c = this.cam, q = this.camP;
    h._px = h.x; h._py = h.y; h._pz = h.z; this.visYP = this.visY;
    const E = sim.enemies; for (let i = 0; i < E.length; i++) { const e = E[i]; e._px = e.x; e._py = e.y; e._pz = e.z; }
    const S = sim.shots; for (let i = 0; i < S.length; i++) { const s = S[i]; s._px = s.x; s._py = s.y; s._pz = s.z; }
    q.px = c.px; q.py = c.py; q.pz = c.pz; q.fx = c.fx; q.fy = c.fy; q.fz = c.fz;
  }
  /** first positions after (re)loading: nothing to interpolate from */
  _tick0() { const h = this.sim.hero; this.visY = h.y; this._savePrev(); this._sync(0, 0); this._state(); }
  /** after a rule step: turn rule state into actors, effects and sound */
  _sync(pdt, dt) {
    const sim = this.sim, h = sim.hero, fx = this.fx, W = this.W, ha = this.heroA, P = PRESET_IDS;
    // respawn / reset
    if ((sim.deaths ?? 0) !== this._deaths) { this._deaths = sim.deaths ?? 0; this.cam.snap = true; this.game.flash?.('#000', 0.7, 2.5); ha.dx = 1; ha.dz = 0; fx?.clear(); this._makeFxHandles(); this.ch.revived(); this.duo.fell(); this.emit('hero.respawn', {}); }   // (_makeFxHandles also asks the whip to start over; CHAPTER: the queen's stretch starts again)
    if (h._px !== h._px || h._px === undefined) { h._px = h.x; h._py = h.y; h._pz = h.z; this.visY = this.visYP = h.y; }
    // section -> room reverb + story
    // real areas: the rules freeze their section at 'done' once the arena is cleared — the scene keeps reading the section under the hero's feet
    const secNow = this.area.test ? sim.section : (sectionAt(W, h.x, h.z)?.id ?? this._secId);
    if (secNow !== this._secId) { const from = this._secId; this._secId = secNow; if (secNow !== 'done') { try { feel.setRoom(roomOf(this.area, secNow)); } catch { /* no audio */ } this.ch.entered(secNow); this.emit('section.enter', { id: secNow, from }); } }
    const TR = this.area.triggers;
    for (let i = 0; i < TR.length; i++) {
      const t = TR[i], inside = h.x >= t.x0 && h.x < t.x1 && h.z >= t.z0 && h.z < t.z1;
      if (!inside) { if (t.once === false) this.fired.delete(t.id); continue; }
      if (this.fired.has(t.id)) continue;
      this.fired.add(t.id);
      if (t.wake) this.wakeGroup(t.wake);
      this.emit('trigger', { id: t.id, event: t.event ?? null, data: t.data ?? null, trigger: t });
    }
    // A sleeping enemy the hero comes close to (in sight, on his level) wakes with its group, from whichever side he came: he may have arrived behind the
    // trigger's line (a bell crossing, a save, another way in), or come back to an arena whose trigger went off on an earlier visit. If the group's wake
    // trigger has not gone off yet, it goes off now - the same event as stepping into its box, so the story sees one order of things. Before this the
    // three corpses of the 1697 square stood like statues beside a hero who came down from the church (the owner, 2026-11-18). Tested every sixth tick;
    // groups that sleep on purpose (spawns[].wake = 'trigger') and have no trigger left stay asleep.
    if ((this._wakeN = ((this._wakeN | 0) + 1) % 6) === 0 && !h.dead) {
      const E = sim.enemies; if (this.host !== null && this.host.earlyN > 0 && (this._earlyT = ((this._earlyT | 0) + 1) % 10) === 0) this.host._notYet(E);
      for (let j = 0; j < E.length; j++) {
        const e = E[j]; if (e.active || e.dead || e.state === 'dead' || (e.wave > 0 && e.waveGo)) continue;   // (one who has been called and waits for his turn is not called again: that would begin his wait anew every sixth tick)
        const dx = e.x - h.x, dz = e.z - h.z;
        if (dx * dx + dz * dz >= WAKE_NEAR * WAKE_NEAR * (e.wave > 0 && e.yard && e.wakeBy === null && e.sp?.wake === 'trigger' ? 6 : 1) || Math.abs(h.y - e.gy) >= 130 || (sim.clearLine && !sim.clearLine(e.x, e.z, h.x, h.z, e.gy + 56))) continue;
        let t = null; if (e.group != null) for (let i = 0; i < TR.length; i++) if (TR[i].wake === e.group) { t = TR[i]; break; }
        if (t && !this.fired.has(t.id)) { this.fired.add(t.id); this.wakeGroup(t.wake); this.emit('trigger', { id: t.id, event: t.event ?? null, data: t.data ?? null, trigger: t, near: true }); }
        else if (e.yard && e.wakeBy !== 'trigger') { if (e.group != null) this.wakeGroup(e.group); else if (sim.wake) sim.wake(e); }   // (an enemy outside an arena wakes by sight in the rules)
      }
    }
    const EX = this.area.exits;
    for (let i = 0; i < EX.length; i++) {
      const x = EX[i];
      if (x.locked) {   // a wall stands in the box (area.js): the hero pushing against it is told why, once per approach
        const m = x._near ? 96 : 36, g = x.lockAt;   // lockAt (AREA_FORMAT 3): a shut gate that stands in front of its exit box - the lock is felt there as well
        const near = (h.x >= x.x0 - m && h.x < x.x1 + m && h.z >= x.z0 - m && h.z < x.z1 + m) || (!!g && h.x >= g.x0 - m && h.x < g.x1 + m && h.z >= g.z0 - m && h.z < g.z1 + m);
        if (near && !x._near && !h.dead) this._lockedMsg(x);
        x._near = near;
        continue;
      }
      if (x.shutIf !== undefined) {   // PIECE 4: a way that a condition shuts: asked when he comes near (and again when something has changed while he stands there); shut = the wall of the exit box stands, and he is told why once an approach
        const m = x._near ? 96 : 36, near = h.x >= x.x0 - m && h.x < x.x1 + m && h.z >= x.z0 - m && h.z < x.z1 + m;
        if (near && (!x._near || x._cn !== this._condN)) { x._cn = this._condN; const was = x._shut; x._shut = this.shut(x); if (x._box) x._box.solid = x._shut; if (x._shut && !(x._near && was) && !h.dead) this._says(x); }
        x._near = near; if (near && x._shut) continue;
      }
      const inside = h.x >= x.x0 && h.x < x.x1 && h.z >= x.z0 && h.z < x.z1;
      if (!inside) { if (this._exitIn === x) this._exitIn = null; continue; }
      if (this._exitIn === x || this._exitBusy || h.dead) continue;
      this._exitIn = x;
      this._travel(x);
    }
    // hero: animation, the whip, dash trail, steps
    this.visY = h.onGround && Math.abs(this.visY - h.y) < 40 && dt > 0 ? this.visY + (h.y - this.visY) * (1 - Math.exp(-dt * 28)) : h.y;   // stairs: do not pop
    if (this.fx) this.fx.feel.low = !h.dead && h.hp > 0 && h.hp < (h.hpMax ?? 100) * 0.3 && !this.state.dialog && !this.hud.modal && !(this.host !== null && this.host.locks()) ? 1 : 0;   // LIGHT: little health left: a slow faint pulse at the very edge of the picture (12-24: not over a talk, a panel or a cut: `state.dialog` is only set without the real HUD, so every talk of a wounded hero had red sides)
    if (pdt > 0) { const a0 = Math.atan2(ha.dz, ha.dx); ha.footY = this.visY; ha.near = this.people.target; ha.grasp = this.whip && this.duo.kit.whip && !(this.host !== null && this.host.dir.seat.k > 0) && !(this.rope !== null && this.rope.lent) ? 1 : 0; if (this.mov.shove === null || !this.mov.push(ha, pdt)) driveHero(ha, h, pdt, TUNE, sim); this._turn(ha, h, a0, pdt); }   // BODY: each foot on its own step, a look at who stands near
    ha.rig.keep(ha.dx, ha.dz);   // BODY: the pose of this tick and of the one before - drawn between the two like the place (_chars)
    if (pdt > 0) { this._bodyTint(h.x, h.y + 50, h.z, ha.opt); if (this.host !== null) this.host.dir.light(h, ha.opt); this.duo.light(ha); ha.opt.flash = h.flash > 0 ? h.flash * 0.6 : 0; RIM_SAFE[4] = h.ifr > 0 && !h.dead && !(h.hurtT > 0) && !(h.dashT > 0) && !(this._holdT > 0) && h.act !== 'hook' && h.act !== 'ult' && this.duo.calm <= 0 ? Math.min(1, h.ifr * 3) * (0.5 + 0.35 * Math.cos(h.t * 18)) : 0; }   // MEND2: while nothing can hurt him he keeps his colours; a cold edge beats round him three times a second and goes out towards the end (he turned into a grey statue eleven times a second)
      // (WHIP3: no blink while he throws and rides the hook - he is untouchable from the throw's first tick now, and a hero who blinks as he throws reads as hurt)
    // the whip: hand from the posed skeleton, rule state -> mode, one step with the play dt (0 in hit-stop: the lash freezes with the world)
    if (this.whip && this.duo.kit.whip && ha.weaponMatrix(ha.place(h.x, this.visY + this.ult.lift(), h.z))) {
      const wp = this.whip, H = this.whipHand, P = this.whipPull, pe = this.whipPullE; let pull = null;
      wp.handFromMatrix(ha.WM, H);
      H.bx = h.x; H.by = this.visY; H.bz = h.z; H.fx = h.dirX ?? ha.dx; H.fz = h.dirZ ?? ha.dz;
      if (h.onGround) H.ground = h.y; else { const gy = groundAt(W, h.x, h.z, h.y + 30); H.ground = Number.isFinite(gy) ? gy : h.y; }
      if (pe) { if (pe.pullT > 0 || h.pullT > 0) { P.x = pe.x; P.y = (pe.y ?? pe.gy) + (pe.h ?? 80) * 0.55; P.z = pe.z;   /* WHIP: the body's own foot height (ground + hover): winding at the ground height put the coil 96 px under a caught bat */ P.r = Math.max(8, (pe.r ?? 15) * 0.55); pull = P; } else this.whipPullE = null; }
      wp.resonance = h.act === 'ult' ? 1.6 : h.resoMax ? h.reso / h.resoMax : 0;
      if (this._whipReset) { this._whipReset = false; this.whipPullE = null; pull = null; wp.reset(H); }   // new area / respawn / new chain: hang from the hand, no speed
      wp.aim(this._aimPts, sim.strikePreview(this._aimPts));   // WHIP3: the lash turns toward an enemy beside the hero while the strike winds up - it is on him on the tick he is struck (docs/v2/WHIP.md)
      driveWhip(wp, h, TUNE, pull); wp.update(pdt, H, dt);   // (dt = the real tick: it only runs the drawn swing-over of a side hit while the hit-stop holds the world - WHIP.md 3. WHIP 2026-11-19: the whip module no longer calls Math.hypot; tools/v2/whip_bits.mjs)
    }
    if (fx) {
      if (h.dashT > 0 && !h.dead) { if (this._dashRb < 0) this._dashRb = fx.ribbons.start(DASH_TRAIL); if (pdt > 0) fx.ribbons.push(this._dashRb, h.x, h.y + 50, h.z, 0, 0, 0); }
      else if (this._dashRb >= 0) { fx.ribbons.end(this._dashRb); this._dashRb = -1; }
      fx.setProtect(0, h.x, h.y + 55, h.z, 46);
      if (h.act === 'echo' || h.act === 'ring' || h.act === 'call') fx.rings.ready();   // PERF: the bell is being raised: what the first ring's frame needs is made now (fx/worldrings.js - nothing on most devices)
    }
    if (pdt > 0 && h.onGround && !h.dead && !h.move && !(h.dashT > 0) && !(h.hurtT > 0)) {
      const sp = hyp(h.vx ?? 0, h.vz ?? 0);
      if (sp > 60 && !this._simSteps) { this.stride += sp * pdt; if (this.stride > 96) { this.stride = 0; this.bridge.speed = sp; this._fxp('move.step', h.x, h.y, h.z, ha.dx, ha.dz, 1, false); } } else this.stride = 60;
    }
    h._gy = groundAt(W, h.x, h.z, h.y + 20);
    if (pdt > 0) { const S = this._sil, off = this.perf.tier === 'low' || (this.host !== null && (this.host.dir.k > 0 || this.host.st.busy)), was = S[0] > 0.5; this._heroHid = !off && (this._behind(h, was) || this._hidden(h, was)); S[0] = this._heroHid ? 1 : 0; S[1] = off ? 0 : Math.max(0, Math.min(1, S[1] + (this._heroHid ? pdt : -pdt) / 0.15)); }   // (never while a talk or a film holds the camera: a flat blue cut-out of him hung over the furniture beside the one who spoke)
    // enemies
    const E = sim.enemies, L = this.actors;
    if (E !== this._ERef) {
      for (let i = L.length - 1; i >= 0; i--) { this._free(L[i]); } L.length = 0; this._ERef = E;
      const SP = W.spawns;   // home section + group of every enemy (built-in "<name>_clear" flags, event group.clear)
      for (let i = 0; i < E.length; i++) { const e = E[i], sp = E.length === SP.length ? SP[i] : null, sec = sectionAt(W, sp ? sp.x : e.x, sp ? sp.z : e.z); e._sec = sec ? sec.id : ''; if (e.group === undefined && sp) e.group = sp.group ?? null; }
    }
    for (let i = 0; i < E.length; i++) { const e = E[i]; if (!e._a3 && !e.dead && e.state !== 'dead' && !(e.fleeHold && e.alpha <= 0)) this._take(e); if (e.def?.model2 && !e.dead) this._swapAge(e); }   // (CHAPTER: a boss that is away in the other night has no body here. PIECE 2: the bride's years)
    const fdt = fx ? dt * fx.feel.fxScale : dt, cam = this.cam, tickN = pdt > 0 ? ++this.tickN : this.tickN; if (pdt > 0) this._foeHid(pdt);
    for (let i = L.length - 1; i >= 0; i--) {
      const a = L[i], e = a.e;
      a.hitAge += fdt; if (e.def.fade != null && pdt > 0) { const want = h.lock === e.id && !(e.fleeT > 0) ? SEEN : 0; a.seen = a.seen < want ? Math.min(want, a.seen + pdt * 1.6) : Math.max(want, a.seen - pdt * 1.6); }   // MEND2: the one he has locked on never fades below what can be seen
      if (fx && (e.tele > 0 || a.warnAtk)) this._warn(a, e, fx);
      if (e.empty === true) { if (this.worldFlags['p4_' + e.brother + '_sent'] === true && this._partOf('empty_' + e.brother)) { this._free(a); L[i] = L[L.length - 1]; L.length--; continue; } }   // PIECE 4: he is relieved: his armour stands until the place's own part has taken its place (the same tick: parts.tick ran before)
      else if (a.dieAge < 0 && (e.state === 'dead' || e.dead)) { this._dying(a, e); if (e.dead) a.dieAge = a.dieHold + DIE_T; }
      if (a.dieAge >= 0) {
        const before = a.dieAge; a.dieAge += fdt;
        if (before <= a.dieHold && a.dieAge > a.dieHold && a.vis && !this.mg.death(e, 1, a.dx, a.dz)) this._fxp('enemy.death.ash', e.x, e.y, e.z, a.dx, a.dz, 1, true);   // the body starts to fall to ash (FX3: or dies its kind's own death - magic.js death)
        if (a.dieAge >= a.dieHold + DIE_T) { this._free(a); L[i] = L[L.length - 1]; L.length--; continue; }
      }
      if (pdt <= 0 || (!a.vis && a.dieAge < 0)) { a.accDt = 0; continue; }   // off-screen: no animation work
      // animation rate by distance from where the camera looks: near = every tick, far = every 2nd, very far = every 4th tick
      // (a small distant figure does not need a 60 Hz pose; anything that was just hit, attacks or dies stays at full rate)
      a.accDt += pdt;
      if (a.dieAge < 0 && a.hitAge > 0.4 && e.state !== 'attack' && e.state !== 'cast') {
        const ddx = e.x - cam.tx, ddz = e.z - cam.tz, d2 = ddx * ddx + ddz * ddz, every = d2 > ANIM_FAR2 ? 4 : d2 > ANIM_MID2 ? 2 : 1;
        if (every > 1 && ((tickN + i) % every) !== 0) continue;
      }
      const adt = a.accDt; a.accDt = 0;
      if (e.glow !== undefined && (a.slit || a.opt.heat >= 0)) a.opt.heat = e.glow;   // PIECE 4: iron with fire in it
      if (e.empty === true) { if (a.anim.cur?.name !== 'relieved' && a.asset.clips.relieved) a.anim.play('relieved', { fade: 0.25 }); a.anim.update(adt); }
      else if (e.dead) a.anim.update(adt);
      else if (a.show !== undefined && a.show !== null) { const A = a.anim; if (A.cur?.name !== a.show || (!A.cur.loop && A.t >= A.cur.duration - 0.03)) A.play(a.show, { fade: 0.12, restart: true }); A.update(adt); }   // PIECE 4: what a film shows him doing (stagecam.js shows)
      else {
        const ox = a.dx, oz = a.dz;
        driveActor(a, e, adt);
        if (e.dirX === undefined) {   // rules without a 360 degree facing: look at the hero while awake (characters face where they act)
          let tx = e.facing ?? ox, tz = 0;
          if (e.active && e.state !== 'dead' && !h.dead) { const d = hyp(h.x - e.x, h.z - e.z); if (d > 8) { tx = (h.x - e.x) / d; tz = (h.z - e.z) / d; } }
          const cur = Math.atan2(oz, ox), ang = cur + wrapPi(Math.atan2(tz, tx) - cur) * (1 - Math.exp(-adt * 10)); a.dx = Math.cos(ang); a.dz = Math.sin(ang);
        }
      }
      this._bodyTint(e.x, e.y + 50, e.z, a.opt); if (a.kind === 'plague_corpse') { const T = a.opt.tint; T[0] *= 0.8; T[1] *= 0.84; T[2] *= 0.56; }   // LOOK2: dead flesh, not a plaster statue (the 1697 night's commonest enemy was flat white)
      if (a.kind === 'gareth' || a.kind === 'chain_smith') { const T = a.opt.tint, Q = a.opt.lamp, k = a.kind === 'gareth' ? 0.85 : 0.72; T[0] *= k; T[1] *= k; T[2] *= k; Q[4] *= k; Q[5] *= k; Q[6] *= k; }   // PIECE 4: deep crimson over black iron, not a pink toy; a pale man in ember light, not one salmon shape
      if (a.kind === 'skeleton_mage') { const T = a.opt.tint, c = e.state === 'cast' || e.state === 'attack' ? 0.5 : 1; T[0] *= 1 - 0.2 * c; T[1] *= 1 - 0.1 * c; T[2] *= 1 - 0.34 * c; }   // MEND2: his violet is dull while he does nothing; it comes up when he casts
      if (a.kind === 'ghost_nun' && (e.state === 'attack' || e.tele > 0) && e.phase !== 'recover') { const T = a.opt.tint, c = e.atk && e.atk.windup > 0 && e.phase === 'windup' ? clamp(e.stateT / e.atk.windup, 0, 1) : 1; T[0] *= 1 + 0.75 * c; T[1] *= 1 - 0.38 * c; T[2] *= 1 - 0.42 * c; }   // MEND2: her warning is an even red over the whole figure (warnRim: a weak edge only - on the large flat folds of her robe the edge light stood in hard blotches)
      if (a.kind === 'banshee_queen') { const T = a.opt.tint, q = this.host !== null ? clamp(this.host.dir.k, 0, 1) : 0; T[0] *= 1.25 - 0.13 * q; T[1] *= 1.45 - 0.22 * q; T[2] *= 1.5 - 0.22 * q; RIM_QUEEN[3] = 1.1 - 0.55 * q; }   // (q: in the pictures of a talk she is near and stands before no floor: her face keeps its light and shade)
        // LOOK2: her own light: brighter than the floor behind her (12-24: and icy: as grey as the stones she could not be told from them in her second act; _characters gives her a later shoulder, 0.9)
      e._gy = e.gy !== undefined ? e.gy : groundAt(W, e.x, e.z, e.y - (e.hover ?? 0) + 20);   // ground under it, once per pose (shadow and warnings read it every drawn frame)
    }
    for (let i = 0; i < L.length; i++) { const a = L[i]; if (a.vis || a.dieAge >= 0) a.rig.keep(a.dx, a.dz); else a.rig.cut(); }   // BODY: as for the hero
    // shots: 3D magic that follows the rule's projectile
    const S = sim.shots;
    if (fx) {
      for (let i = 0; i < S.length; i++) { const s = S[i]; if (s.dead || s._rb !== undefined || this.shotN >= this.shotL.length) continue; const el = elementOf(s, null); shotAttach(fx, s, el); this.shotL[this.shotN++] = s; try { feel.magic(el.sound, 'release', s); } catch { /* no audio */ } }
      for (let i = this.shotN - 1; i >= 0; i--) {
        const s = this.shotL[i];
        if (s.dead || S.indexOf(s) < 0) { shotDetach(fx, s); this.shotL[i] = this.shotL[--this.shotN]; this.shotL[this.shotN] = null; continue; }
        if (pdt > 0 && !(this.ult.on && sim.U.freeze)) { /* ULT: a shot that stands still in the air drips nothing */ const gy = groundAt(W, s.x, s.z, s.y + 20); shotMove(fx, s, elementOf(s, null), Number.isFinite(gy) ? gy : s.y - 50, pdt); }
      }
    }
    // people and usable spots: who is here, who looks at the hero, the one prompt on offer (none while a fight is near)
    const modal = this.hud.modal ?? null;
    if (sim.guests.length > 0) this._guestTick();   // PIECE 4
    this.state.prompts = this.people.tick(this, pdt > 0 ? pdt : 0, h, E, this._flagFn, this.hidden, this.locked || !!modal || h.dead || !!this._go || (this.host !== null && this.host.locks()));   // STORY HOOK: no prompt while a cut holds the hero
    for (let i = 0, PL = this.people.list; i < PL.length; i++) { const p = PL[i]; if (p.on && p.vis) { drivePerson(p.a3, p, pdt > 0 ? pdt : 0, p.eye ?? (p.turns && !h.dead ? h : null)); } }   // BODY: straight knees, feet that stay, a look at the hero
    if (this.people.talking) { if (modal === 'dialog' || this.ui.dialog) this._talkT = 0; else if ((this._talkT += dt) > 0.5) this.people.talking = null; }
    // fires, embers, smoke, mist of the area (effects engine), culled off screen
    if (fx) this.anchors.tick(this, fx, fdt, this.vp, cam.tx, cam.tz);
    this.still.tick(pdt);   // PIECE 2: the stopped hour
    this.lights.tick(fx ? fdt : dt, this.vp, cam.tx, cam.tz); this.night.tick(fx ? fdt : dt); this.mov.tick(pdt > 0 ? pdt : 0, this.vp, cam.tx, cam.tz);   // PIECE 2
  }
  /**
   * Hero turning (ENGINE_API 2): the drive function decides where to look; the scene only shapes the way there.
   *  - turn rate limit: TURN_RUN rad/s while moving freely, TURN_ACT while a move / roll / hurt is on (the body must face where it acts)
   *  - a turn of more than ~115 degrees commits to its direction (kept 0.2 s after the goal last was that far), so a stick
   *    that flips or jitters around the opposite direction cannot make the body wobble back and forth
   * a0 = facing angle before the drive ran this tick.
   */
  _turn(ha, h, a0, dt) {
    const a1 = Math.atan2(ha.dz, ha.dx); let d = wrapPi(a1 - a0);
    const act = !!h.move || h.dashT > 0 || h.hurtT > 0 || h.dead, max = (act ? TURN_ACT : TURN_RUN) * dt;
    // where the rules look (the real goal of this turn); without it, the drive's own step tells the direction
    const gx = h.dirX ?? ha.dx, gz = h.dirZ ?? ha.dz, rem = wrapPi(Math.atan2(gz, gx) - a0), big = Math.abs(rem) > 2.0;
    if (big) { this._turnHold = 0.2; if (this._turnDir === 0 && Math.abs(d) > 1e-4) this._turnDir = d > 0 ? 1 : -1; }
    else if (this._turnDir !== 0 && (this._turnHold -= dt) <= 0) this._turnDir = 0;
    if (big && this._turnDir !== 0 && d * this._turnDir < 0) d = this._turnDir * max;   // the goal is still nearly behind: keep going the committed way
    if (d > max) d = max; else if (d < -max) d = -max;
    const a = a0 + d; ha.dx = Math.cos(a); ha.dz = Math.sin(a);
  }
  _state() {
    const s = this.state, g = this.game, sim = this.sim, W = this.W;
    s.viewW = g.viewW; s.viewH = g.viewH; s.safe = g.safe ?? s.safe; s.scale = g.scale; s.time = sim.time ?? 0; s.hero = sim.hero; s.heroHpMax = sim.hero.hpMax ?? TUNE.heroHp ?? 100;
    s.enemies = sim.enemies; s.done = !!sim.done && this.area.test; s.cleared = !!sim.done; s.doneT = this.doneT; s.dialog = this.ui.dialog; s.message = ''; s.message2 = '';
    const cur = this.area.test ? sim.section : this._secId, id = cur === 'done' ? s.section.id || 'yard' : cur;
    if (id !== s.section.id) { s.section.id = id; let lab = ''; for (let i = 0; i < W.sections.length; i++) if (W.sections[i].id === id) lab = W.sections[i].label ?? ''; s.section.label = lab; }
    let left = 0, yard = 0, awake = 0, near = false; const E = sim.enemies;
    for (let i = 0; i < E.length; i++) { const e = E[i]; if (e.dead || e.state === 'dead') continue; if (e.kneelRelief > 0) { const dx = e.x - sim.hero.x, dz = e.z - sim.hero.z; if (dx * dx + dz * dz < (this.heroId === 'bran' ? (110 + e.r) ** 2 : 52900) && Math.abs(e.y - sim.hero.y) < 90) near = true; } left++; if (e.yard) yard++; if ((e.active && !e.buried) || (e.wave > 0 && e.waveGo)) awake++; }   // PIECE 2: those of the group who are still to come count too ("남은 적" used to fall to three and jump up again)
    s.enemiesLeft = left; s.yardLeft = yard;
    // what the cut-glass HUD shows (docs/v2/UI_API.md 1): candles from health, enemies of the fight at hand, which pad buttons work
    { const hp = sim.hero.hp > 0 ? sim.hero.hp : 0, c = s.candles; c.lit = hp / (s.heroHpMax || 1) * c.max; }
    s.left = this.area.test ? 0 : awake;
    { const H = this.host; if (H !== null) { if (H.piece >= 4) { s.strokes = this.area.id === 'forge_now' ? H.strokes() || (H.st.flag('p4_gareth_sent') ? 0 : 1) : -1; s.reliefNear = near; s.hold = H.grip?.st ?? null; }   // PIECE 4 (UI_API 12): seven small shields while he is in the forge · a brother kneels beside him
      s.objective = H.objective; s.film = H.piece >= 4 && H.dir.mode === 'film'; s.cut = H.locks() || !!this.ch?.tear; s.story = H.st.busy; if (H.placeT > 0) s.prompts = this.people.none; else if (H.pillOn && !s.cut && !this.hud.modal && !(H.piece >= 4 && H.dir.bar > 0) && s.prompts === this.people.none) s.prompts = H.pills; } }   // STORY HOOK: the objective under the section name, the tutorial pill; state.cut = a camera cut or a lockInput step holds the hero (no pill here, no pad in the HUD)
    { const bs = sim.bossState ? sim.bossState() : null, B = this._bossS;   // the boss bar: name, health, stagger and act straight from the rules (PLAY_API 7)
      if (bs) { B.id = bs.id; B.name = bs.name; B.hp = bs.hp; B.hpMax = bs.hpMax; B.stagger = bs.stagger; B.phase = bs.phase; B.kneel = bs.kneel; B.fled = bs.fled; B.staggered = bs.staggered; B.mirrors = bs.mirrors ?? null; B.look = bs.mirrors ? bs.look : 0; B.bound = !!bs.bound; B.part = bs.part ?? 0; B.clasp = bs.clasp ?? 0; B.lock = bs.lock ?? null;
        B.sub = bs.kneel ? '종을 길게 울리세요' : bs.fled ? (this.area.era === 'past' ? '오늘 밤으로 쫓겨났습니다' : '그 밤으로 달아났습니다') : bs.staggered ? '비틀거립니다' : bs.sub || (bs.phase === 2 ? '둘째 막' : ''); s.boss = B; }
      else s.boss = null; }
    { const hh = sim.hero, pd = s.pad, sk = pd.skill, bl = pd.bell;
      sk.disabled = !this._caps.skill; bl.disabled = !this._caps.bell; bl.none = !this.duo.kit.bell; pd.attack.mode = this.duo.kit.whip ? 'whip' : this.heroId === 'bran' ? 'hammer' : 'staff';
      sk.mode = hh.skillMode === 'call' ? 'call' : 'hook'; this.padFaces.skill1.label = sk.mode === 'call' ? '등불' : '걸기'; sk.cd = hh.callCdMax > 0 ? clamp(hh.callCd / hh.callCdMax, 0, 1) : 0;
      bl.charge = hh.bellCharge > 0 ? hh.bellCharge : 0; bl.mode = hh.bellCharge > 0 || hh.knellId != null ? 'long' : 'short'; bl.cd = hh.bellCdMax > 0 ? clamp(hh.bellCd / hh.bellCdMax, 0, 1) : 0;
      if (hh.reso !== undefined) { s.resonance.value = hh.reso; s.resonance.cells = clamp(Math.floor((hh.resoMax ?? 3) + 1e-6), 3, 5); if (this.duo.kit.gauge === 'rays' && sim.bran) { s.resonance.value = sim.bran.rays; s.resonance.cells = s.resonance.max = 5; } else if (s.resonance.max !== undefined) s.resonance.max = undefined; }   // PIECE 4: five rays of his
      this._moonTick(hh, pd.burst); this.state.great = this.ult.on;
      if (pd.attack && hh.charge !== undefined) pd.attack.charge = hh.charge > 0 ? hh.charge : 0;                       // PLAY-2: the held attack charges the whip
      if (pd.roll && hh.rollCd !== undefined && TUNE.rollCd > 0) pd.roll.cd = hh.rollCd > 0 ? clamp(hh.rollCd / TUNE.rollCd, 0, 1) : 0; }
  }
  /** ULT: how full the moon is, for the button and the status block; the moment it fills has one short bell and one light tap. Whole cells only: that is what he can fill (sim.addReso) */
  _moonTick(hh, B) {
    const gone = !this._caps.ult || !this.duo.kit.bell; B.gone = gone; { const F = this.padFaces.skill2; F.k = gone ? 0 : Math.floor(clamp(hh.reso / Math.min(TUNE.ult.cells, Math.floor((hh.resoMax ?? 3) + 1e-6)), 0, 1) * 30 + 1e-6) / 30; F.full = !gone && F.k >= 1; } if (this.hudKind === 'builtin' && this.padHideButtons !== true) this.padHideButtons = gone ? HIDE_BTNS : HIDE_ULT;
    if (gone) { B.k = 0; B.full = false; return; }
    const top = Math.min(TUNE.ult.cells, Math.floor((hh.resoMax ?? 3) + 1e-6)), k = hh.ultK ?? clamp((hh.reso ?? 0) / top, 0, 1), full = k >= 1 - 1e-6; B.k = k; B.full = full;
    if (full && this._moon === 0) { try { feel.play('moon.full'); } catch { /* no audio */ } }
    this._moon = full ? 1 : 0;
  }
  // ───────────────────────── camera (section rigs, as in prototype B) ─────────────────────────
  /** PIECE 4: a boss who stands where the picture does not show him (before the hero, nearer to the eye than its lower edge; or beyond its sides) is brought into it: the point the picture looks at goes towards him by as much as
   *  he is outside, never so far that the hero comes near an edge or under the buttons, and comes back when he has gone in again. A blow that begins outside the picture is a blow without a warning. Measured in the captain's hall
   *  before this: a man 300 units before the hero was cut off, one at 400 was not seen. (bx, bz: how far the look point stands beside its usual place; read by _camera; px on the logical screen -> units with the depth) */
  _seeBoss(h, dt, snap) {
    const E = this.sim.enemies, c = this.cam; if (snap) { c.bx = c.bz = 0; return; }
    let b = null; if (!h.dead) for (let i = 0; i < E.length; i++) { const e = E[i]; if (e.def?.boss && !e.dead && e.active && !e.fled && e.state !== 'dead' && e.state !== 'gone' && !(e.alpha <= 0)) { b = e; break; } }
    if (b === null) { const k = 1 - Math.exp(-dt * 1.5); c.bx -= c.bx * k; c.bz -= c.bz * k; return; }
    const Wh = this.game.viewW / 2, Hh = this.game.viewH / 2, F = FOCAL * (1 + Math.max(0, Hh * 2 - 540) / 540 * 0.3), rl = Math.sqrt(c.fx * c.fx + c.fz * c.fz) || 1, rx = c.fz / rl, rz = -c.fx / rl;
    const dx = b.x - c.px, dy = b.y - c.py, dz = b.z - c.pz, w = Math.max(260, dx * c.fx + dy * c.fy + dz * c.fz), u = F / w, X = (dx * rx + dz * rz) * u, Y = -(dx * c.fy * rz + dy * rl - dz * c.fy * rx) * u;   // his feet on the screen, from its middle: X to the right, Y down
    const low = clamp((Y - Hh * 0.3) / (Hh * 0.35), 0, 1), right = Wh - 80 - 170 * low, left = Wh - 80 - 130 * low;   // (low in the picture stand the buttons at the right and the stick at the left)
    const nz = (Y - (Hh - 84)) / u / Math.max(0.3, -c.fy) * 0.45, nx = X > right ? (X - right) / u : X < -left ? (X + left) / u : c.bx > 0 ? Math.max(-c.bx, (X - right) / u) : Math.min(-c.bx, (X + left) / u);
    c.bz += (clamp(c.bz + nz, 0, 340) - c.bz) * (1 - Math.exp(-dt * (nz > 0 ? 4 : 1.6)));
    const hx = h.x - c.px, hy = h.y - c.py, hz = h.z - c.pz, hw = Math.max(260, hx * c.fx + hy * c.fy + hz * c.fz) / F, HY = -(hx * c.fy * rz + hy * rl - hz * c.fy * rx) / hw, free = clamp((Hh * 0.32 - HY) / (Hh * 0.16), 0, 1);   // the hero himself: as long as his feet stand above the buttons he may go further to the right of the picture
    c.bx += (clamp(c.bx + nx, -Math.min(340, (Wh - 290 + 130 * free) * hw), Math.min(340, (Wh - 150) * hw)) - c.bx) * (1 - Math.exp(-dt * (nx * c.bx >= 0 ? 3 : 1.6)));
  }
  _camera(dt) {
    const c = this.cam, h = this.sim.hero, W = this.W; this.ult.give(c); if (this.host !== null) this.host.dir.give(c);   // STAGE: the play camera goes on where it was; the director's picture is laid over it below
    const sec = sectionAt(W, h.x, h.z) ?? this._sec ?? W.sections[0]; this._sec = sec;
    const R = sec.cam, snap = c.snap, SH = this.host !== null ? this.host.shot : null;   // STORY HOOK: SH = a camera shot of the story (storyhost.js SHOTS) bends pitch, distance and height of the section rig
    const k = snap ? 1 : 1 - Math.exp(-dt * 2.3), kt = snap ? 1 : 1 - Math.exp(-dt * 8.5), kf = snap ? 1 : 1 - Math.exp(-dt * 2);   // kt 5.5 → 8.5: 달리는 영웅(410 px/초) 뒤로 처지는 거리 75 → 48 px(예전 275 px/초 때의 50 px 와 같게; 화면에서 82 → 54 px, 흔들림 0.1 px/틱) · kf 1.5 → 2: 앞쪽 여백이 방향을 조금 더 빨리 따른다
    c.face += (clamp(h.dirX ?? h.facing ?? 1, -1, 1) - c.face) * kf;   // lead follows the facing continuously (no flip when the stick reverses)
    c.yaw += ((SH && SH.yaw !== undefined ? SH.yaw : R.yaw + (R.yawLead ?? 0.03) * c.face) - c.yaw) * k;   // STORY HOOK: a shot may bring its own yaw (seen from the side)
    c.pitch += ((SH ? SH.pitch : R.pitch) - c.pitch) * k; c.dist += ((SH ? SH.dist : R.dist) - c.dist) * k; c.lookY += ((SH ? SH.lookY : R.lookY) - c.lookY) * k;
    c.leadX += ((R.leadX ?? 0) * c.face - c.leadX) * k; c.leadZ += ((R.leadZ ?? 0) - c.leadZ) * k;
    if (c.zf == null) c.zf = R.zFollow; c.zf += (R.zFollow - c.zf) * k;
    let tx = h.x + c.leadX, tz = 130 + (h.z - 130) * c.zf + c.leadZ;
    { const A = this.sim.duo.away; if (A.on) { tx += (A.x - tx) * 0.4; tz += (A.z - tz) * 0.25; } }   // PIECE 2 (the bind): he whom the thorns hold stays in the picture while she is played
    this._seeBoss(h, dt, snap); tx += c.bx; tz -= c.bz;   // PIECE 4
    if (R.lookZ !== undefined && tz < R.lookZ) tz = R.lookZ;   // a room cut open towards the camera: at its front edge the picture stays on the room (he goes lower in it), it does not follow him out over the dark ground before the house
    if (R.lookMin !== undefined) { const w = (R.lookWide ?? 0) * (1 - Math.min(1, Math.max(0, this.game.viewH - 540) / 200)); tx = clamp(tx, R.lookMin - w, (R.lookMax ?? 1e5) + w); }   // (lookWide: on a low wide screen the buttons stand higher in the picture, so it turns after him so much further that he does not stand under them)
    // a small room: not only the eye stays inside (minX, maxX), what it looks at does too - else it turns after him and shows the black outside the wall
    c.ck += ((R.center?.k ?? 0) - c.ck) * k;
    if (c.ck > 0.001) { const C = R.center ?? c.lastCenter; if (C) { c.lastCenter = C; tx += (C.x - tx) * c.ck; tz += (C.z - tz) * c.ck; } }
    const SA = SH ? SH.at ?? null : null; if (SA) { tx = SA[0]; tz = SA[1]; }   // STORY HOOK: a shot that looks at a place (the bell between the two keepers), not at the hero - then without the section's side limits
    const gy = SA && SH.groundY !== undefined ? SH.groundY : h.onGround ? h.y : Math.min(h.y, c.ty + 40 > h.y ? c.ty : h.y - 40);   // STORY HOOK (STORY2): a picture of a place may name the floor its lookY counts from (the inn's window from the street, while the hero stands on the church terrace)
    c.tx += (tx - c.tx) * kt; c.tz += (tz - c.tz) * kt; c.ty += (gy - c.ty) * (snap ? 1 : 1 - Math.exp(-dt * 4));
    const cp = Math.cos(c.pitch), sp = Math.sin(c.pitch);
    const tall = Math.max(0, this.game.viewH - 540);
    c.tallK += ((SH && SH.tallK !== undefined ? SH.tallK : R.tallK ?? 0.4) - c.tallK) * k;
    const lx = c.tx, ly = c.ty + c.lookY + tall * c.tallK, lz = c.tz;
    let px = lx - Math.sin(c.yaw) * cp * c.dist; const py = ly + sp * c.dist, pz = lz - Math.cos(c.yaw) * cp * c.dist;
    const kx = snap ? 1 : 1 - Math.exp(-dt * 3);
    c.minX += ((R.minX ?? -1e5) - c.minX) * kx; c.maxX += ((R.maxX ?? 1e5) - c.maxX) * kx;
    if (!SA) px = clamp(px, c.minX, c.maxX);
    const kp = snap ? 1 : 1 - Math.exp(-dt * 14);
    c.px += (px - c.px) * kp; c.py += (py - c.py) * kp; c.pz += (pz - c.pz) * kp;
    const fx = lx - c.px, fy = ly - c.py, fz = lz - c.pz, fl = hyp(fx, fy, fz) || 1;
    c.fx = fx / fl; c.fy = fy / fl; c.fz = fz / fl;
    if (snap) { const q = this.camP; q.px = c.px; q.py = c.py; q.pz = c.pz; q.fx = c.fx; q.fy = c.fy; q.fz = c.fz; }
    c.snap = false; if (this.host !== null) this.host.dir.take(c, this.camP, dt);   // STAGE (stagecam.js)
    this.ult.take(c);   // ULT: nearer and lower while the moon rises, back with every toll
  }
  /** view-projection for a moment `a` (0..1) between the last two ticks */
  _matrix(Wv, Hv, a) {
    const c = this.cam, q = this.camP, m = this.vp, e0 = this.eye0, e = this.eye, R = this.camR, U = this.camU, Fw = this.camF;
    let fx = q.fx + (c.fx - q.fx) * a, fy = q.fy + (c.fy - q.fy) * a, fz = q.fz + (c.fz - q.fz) * a; const fl = hyp(fx, fy, fz) || 1; fx /= fl; fy /= fl; fz /= fl;
    const rl = hyp(fz, fx) || 1, rx = fz / rl, rz = -fx / rl;          // r = up x f
    const ux = fy * rz, uy = fz * rx - fx * rz, uz = -fy * rx;                  // u = f x r
    R[0] = rx; R[1] = 0; R[2] = rz; U[0] = ux; U[1] = uy; U[2] = uz; Fw[0] = fx; Fw[1] = fy; Fw[2] = fz;
    e0[0] = q.px + (c.px - q.px) * a; e0[1] = q.py + (c.py - q.py) * a; e0[2] = q.pz + (c.pz - q.pz) * a;
    let zoom = 1;
    if (this.fx) { this.fx.at = a; this.fx.feel.applyToEye(e0, R, U, e); zoom = this.fx.feel.zoomAt; } else { e[0] = e0[0]; e[1] = e0[1]; e[2] = e0[2]; }
    const px = e[0], py = e[1], pz = e[2];
    const F = FOCAL * (1 + Math.max(0, Hv - 540) / 540 * 0.3) * zoom; this.focal = F;
    const zn = this.host !== null ? this.host.dir.near : NEAR, Z = zn < NEAR && this.host.piece >= 4 ? Math.max(10, zn) : Math.max(NEAR, zn), sx = F / (Wv / 2), sy = F / (Hv / 2), A = (FAR + Z) / (FAR - Z), B = -2 * FAR * Z / (FAR - Z);   // (a talk's picture may begin behind a railing or a beam that would stand before the two: stagecam.js near)
    const rd = -(rx * px + rz * pz), ud = -(ux * px + uy * py + uz * pz), fd = -(fx * px + fy * py + fz * pz);
    m[0] = sx * rx; m[4] = 0; m[8] = sx * rz; m[12] = sx * rd;
    m[1] = sy * ux; m[5] = sy * uy; m[9] = sy * uz; m[13] = sy * ud;
    m[2] = A * fx; m[6] = A * fy; m[10] = A * fz; m[14] = A * fd + B;
    m[3] = fx; m[7] = fy; m[11] = fz; m[15] = fd;
    this.A = A;
    return m;
  }
  /** world point -> logical screen {x, y, w(depth)} */
  project(x, y, z, out = {}) {
    const m = this.vp, W = this.game.viewW, H = this.game.viewH;
    const cw = m[3] * x + m[7] * y + m[11] * z + m[15];
    out.w = cw; if (cw <= 1) { out.x = -9999; out.y = -9999; return out; }
    out.x = W / 2 + (m[0] * x + m[4] * y + m[8] * z + m[12]) / cw * W / 2;
    out.y = H / 2 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / cw * H / 2;
    return out;
  }
  // ───────────────────────── draw ─────────────────────────
  render(ctx) {
    const g = this.game, Wv = g.viewW, Hv = g.viewH, s = this.state, t0 = performance.now(), L = this.layer;
    const hctx = this.mode === 'layer' && L.hctx ? L.hctx : ctx;
    s.viewW = Wv; s.viewH = Hv; s.safe = g.safe ?? s.safe;
    const off = this.glError || !this.glr ? 1 : !this.ready ? 2 : this.glr.lost ? 3 : 0;
    if (off) {
      if (off === 2 && this.cx.on && this.cx.phase === 'passage') { this.cx.passage(ctx, hctx); this._lastDraw = 0; return; }   // CROSSING: the frozen picture of the night being left, with time running over it, while the twin loads
      if (this.mode === 'layer') this._show(false);
      if (off === 2 && this.xing && this.fadeA > 0.5) { ctx.fillStyle = this.veil; ctx.fillRect(0, 0, Wv, Hv); this._lastDraw = 0; return; }   // STORY HOOK: (WebGL1 only) a crossing keeps its veil while the twin loads
      if (off === 2 && this._quiet) { ctx.fillStyle = this.veil; ctx.fillRect(0, 0, Wv, Hv); this._lastDraw = 0; return; }   // STORY HOOK (STORY2): the same area built again in place (a gate opened, a stair mended): the veil stays as it is - no 「불러오는 중…」, no HUD - for the second the build takes
      s.message = off === 1 ? 'WebGL 을 쓸 수 없어 게임을 열 수 없습니다' : off === 2 ? '불러오는 중…' : '화면을 되살리는 중…'; s.message2 = off === 1 ? String(this.glError || '') : '';
      try { this.hud.draw(ctx, s); } catch (e) { this._hudFail(e); } s.message = '';
      this._lastDraw = 0;
      return;
    }
    if (this.mode === 'layer') this._show(g.top === this);
    const glr = this.glr;
    if (this._restored !== glr.restored) { this._restored = glr.restored; const ult = this.ult.keep(); this.cx.lost(); this.cr.restore(); try { this.shd?.restore(); } catch { /* still lost */ } try { this.fx?.dispose(); } catch { /* dead objects */ } this._makeFx(); try { this.wr?.restore(); } catch { /* still lost */ } { const T = this.host?.dir?.line3; for (const q of new Set([this.rope, T, T?.was])) { try { q?.wr?.restore(); } catch { /* still lost */ } } } this._warm(); this.ult.resume(ult); }   // context came back (the rope of the anchor bell and the lent whip have a lash of their own: without this it wrote into the last body's buffer)
    if (this._lastDraw > 0 && !this.hud.modal && this.res.frame(t0 - this._lastDraw)) L.force = true;   // render size governor (res.js): measured on real frame intervals
    this._lastDraw = t0;
    this._place();
    const a = this.everyFrame && !this._hitSnap ? clamp(g.alpha ?? 1, 0, 1) : 1;   // (_hitSnap: a hero hit landed in the last tick - see the hit hook)
    s.alpha = a; this._gl(Wv, Hv, a, false);
    if (hctx !== ctx) { hctx.setTransform(1, 0, 0, 1, 0, 0); hctx.clearRect(0, 0, L.hud.width, L.hud.height); hctx.setTransform(g.scale, 0, 0, g.scale, 0, 0); }
    const under = this._veilUnder && this.fadeA > 0.004;
    if (under) { hctx.globalAlpha = this.fadeA; hctx.fillStyle = this.veil; hctx.fillRect(0, 0, Wv, Hv); hctx.globalAlpha = 1; }
    s.veilA = under ? 0 : this.fadeA;   // the pad (its own layer over the canvas) goes dark with the picture
    try { const D = this.host !== null ? this.host.dir : null; if (D !== null && (D.bar > 0 || D.hudK < 1 || D.N1.k < D.N1.len)) D.hud(hctx, s, hctx !== ctx); else this.hud.draw(hctx, s); } catch (e) { this._hudFail(e); }   // STAGE: bars, and the HUD steps back, while the director has the picture
    if (!under && this.fadeA > 0.004) { hctx.globalAlpha = this.fadeA; hctx.fillStyle = this.veil; hctx.fillRect(0, 0, Wv, Hv); hctx.globalAlpha = 1; }
    const ms = performance.now() - t0 + this.updMs; this.updMs = 0;
    this.samples[this.sampleN % 300] = ms; this.sampleN++;
  }
  /** one WebGL frame. a = interpolation between the last two ticks. warm = also draw every loaded model once */
  _gl(Wv, Hv, a, warm) {
    const g = this.game, glr = this.glr, gl = glr.gl, W = this.W, fx = this.fx, cr = this.cr, sim = this.sim, b = this.batch;
    const CR = g.canvasRect, rs = this.res.size(CR ? CR.w : g.canvas.width, CR ? CR.h : g.canvas.height, globalThis.devicePixelRatio || 1), w = rs.w, hgt = rs.h;   // the 3D picture has its own pixel size (device pixel ratio with a cap per tier)
    glr.resize(w, hgt);
    const vp = this._matrix(Wv, Hv, a);
    this._cull(vp);
    // dynamic quads: sky, ground decals, lamp glows
    b.reset();
    this._sky(b); const nSky = b.n;
    if (this.shd) { const now = performance.now(); this.shd.frame(this, a, Math.min(0.1, (now - (this._shT ?? now)) / 1000)); this._shT = now; }   // LIGHT: the bodies' shadows are drawn into their atlas before the picture is begun
    this._decals(b, a); this.ally.floor(b, a); const nDecal = b.n - nSky;
    this._glows(b); this.lights.glows(b, this.cam.tx, this.cam.tz); this.night.glows(b, this.cam.tx, this.cam.tz); this.brk.glows(b, a); const nGlow = b.n - nSky - nDecal; this.glass.quads(b, this.cam.tx, this.cam.tz); const nGlass = b.n - nSky - nDecal - nGlow, artT = this.lights.n > 0 ? this.lights.rose.art(b, this.cam.tx, this.cam.tz) : null, nArt = b.n - nSky - nDecal - nGlow - nGlass, nMov = this.mov.draw(b, this.cam.tx, this.cam.tz);   // PIECE 2: the glasses · MAGIC: the light of the rose window

    const cxT = this.cx.on ? this.cx.target(w, hgt) : null;   // CROSSING: while the ring runs over the old night / the new night opens, the frame goes into a copy (colour + depth) first
    const rgOn = !cxT && fx !== null && fx.rings.active, rgT = rgOn ? fx.rings.target(w, hgt, this.perf.ringaa) : null;   // MAGIC: while a ring of light runs over the world (echo, knell, lantern, the queen's voice) the frame goes into the effect engine's copy (src/v2/fx/worldrings.js; FX3: multisampled where the screen is - switch v2ringaa)
    if (fx) fx.post.begin(w, hgt, cxT ?? rgT); else if (cxT) gl.bindFramebuffer(gl.FRAMEBUFFER, cxT);
    glr.begin(vp, W.fog, W.sky.top, this.A);
    glr.uploadDyn(b.n);
    glr.drawDyn(this.skyTex, 0, nSky, false);
    const M = this.envMeshes; let tris = 0, draws = 0; glr.wind(1 + ((sim.time ?? 0) + a / 60) % 3600); if (this.host !== null && this.host.dir.mode !== '') glr.fine(512);   // LOOK2: grass, reeds and ivy move
    const lit = this.lights.n > 0 && this.lights.world(glr);   // PIECE 2: a room lit by its own candles
    for (let i = 0; i < M.length; i++) { const m = M[i]; if (m.c && !m.c.on) continue; glr.drawMesh(m.mesh, m.tex); tris += m.tris; draws++; }
    glr.wind(0); glr.fine(0); this.envStat.tris = tris; this.envStat.draws = draws;
    this.parts.draw(glr, vp);   // PIECE 2: one draw per texture the changing parts use
    this.brk.draw(glr, a);   // BREAK: the whole breakables (one draw), their pieces and the pickups (one draw, one more while pieces fade)
    if (lit) glr.litOff();
    gl.bindBuffer(gl.ARRAY_BUFFER, glr.dyn.buf); glr._attribs();
    if (nGlass > 0) glr.drawDyn(this.glass.tex, nSky + nDecal + nGlow, nGlass, true);
    if (artT !== null) glr.drawDyn(artT, nSky + nDecal + nGlow + nGlass, nArt, true);
    glr.drawDyn(this.sprTex, nSky, nDecal, true);
    if (this.shd) { this.shd.draw(vp, W.fog, this.A); glr.stats.draws += this.shd.draws; glr.stats.tris += this.shd.tris; }   // LIGHT: one draw lays every shadow
    if (this.ult.on) glr.stats.draws += this.ult.under(a, vp, this.eye);   // ULT: the dark, the moon, the dial - before the bodies
    // characters
    if (this.host !== null) { const D = this.host.dir, m = D.mode; this.env.fxK = m === 'talk' || m === 'back' ? 1 - 0.8 * D.k : 1; }   // (under Sera's lantern a speaker's shirt and hair burnt out to flat yellow)
    cr.begin(this.env, fx ? fx.tex.noise : null, fx ? fx.lights.pos : null, fx ? fx.lights.col : null);
    this._chars(a, vp);
    if (warm) { const ha = this.heroA, Mx = ha.place(sim.hero.x, sim.hero.y, sim.hero.z); for (const as of this.cast.assets.values()) { ha.opt.dis = 0.3; cr.draw(as.gpu, null, Mx, ha.opt); } for (const wp of this.cast.weapons.values()) cr.draw(wp.gpu, null, Mx, ha.opt); ha.opt.dis = 0; ha.opt.alpha = 0.5; cr.draw(ha.gpu, ha.rig.jm, Mx, ha.opt); ha.opt.alpha = 1; }
    cr.end();
    if (this.wr && this.whip && this.duo.kit.whip && !(this.host !== null && this.host.dir.seat.k > 0) && !(this.rope !== null && this.rope.lent)) {   // the whip (not while he sits at a table): one draw (+ one additive for the shard glow and the tip streak), lit like the hero
      const wr = this.wr, o = this.heroA.opt, h = sim.hero, V = this._whipVp;
      wr.tint[0] = o.tint[0]; wr.tint[1] = o.tint[1]; wr.tint[2] = o.tint[2]; wr.flash = o.flash; wr.alpha = o.alpha ?? 1;
      this.env.lightPos = fx ? fx.lights.pos : null; this.env.lightCol = fx ? fx.lights.col : null; V[0] = w; V[1] = hgt; this.env.viewport = V;
      this.ult.whip(wr, this.whip); if (this.ult.on) this.env.vp = this.ult.vp; wr.draw(this.whip, this.env, Math.abs(h.x - h._px) > 250 || Math.abs(h.z - h._pz) > 250 ? 1 : a); this.env.vp = this.vp; this.ult.unwhip(wr, this.whip);
    }
    if (this.rope !== null && this.rope.who !== null) { this.env.lightPos = fx ? fx.lights.pos : null; this.env.lightCol = fx ? fx.lights.col : null; this.rope.draw(w, hgt); }
    this.c3.draws = cr.stats.draws; this.c3.tris = cr.stats.tris;
    if (this.ult.on || this.ult.bt >= 0) glr.stats.draws += this.ult.over(a, vp, this.eye);   // ULT: the bell of light, the lash, the lances
    gl.useProgram(glr.prog); gl.bindBuffer(gl.ARRAY_BUFFER, glr.dyn.buf); glr._attribs();
    const LK = this.ult.lamps; if (LK < 0.999) { gl.blendColor(LK, LK, LK, LK); gl.blendFunc(gl.CONSTANT_COLOR, gl.ONE_MINUS_SRC_ALPHA); }   // ULT: the lamps go low under the dark
    const bank = nMov > 0 && this.mov.fogs.length > 0; if (bank) glr.drawDyn(this.mov.tex, b.n - nMov, nMov, true);   // a bank of fog lies UNDER the light of the lamps: it wiped out the light of every lamp that stands before it
    glr.drawDyn(this.sprTex, nSky + nDecal, nGlow, true);
    if (nMov > 0 && !bank) glr.drawDyn(this.mov.tex, b.n - nMov, nMov, true);   // PIECE 4: still fire and fog: before and behind the bodies that stand in them
    if (LK < 0.999) gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    glr.stats.draws += cr.stats.draws; glr.stats.tris += cr.stats.tris;
    if (fx) { fx.draw(this.fxCam); fx.post.lift = brightK(); fx.post.end(fx.feel.screen); }
    if (cxT) this.cx.compose(w, hgt);   // CROSSING: one pass composes the screen from the copy (crossing.js)
    else if (rgOn) fx.rings.compose(w, hgt, fx.post, this.eye, this.camR, this.camU, this.camF, this.focal / (g.viewW / 2), this.focal / (g.viewH / 2), this.A, this.vp[14] - this.A * this.vp[15]);   // MAGIC: one pass adds the rings
  }
  /** visible chunks only (bounding box against the view frustum) */
  _cull(m) {
    const far = (this.W.fog.far ?? 3300) * 1.15, C = this.envChunks; let on = 0;
    if (this._occL !== null) { const h = this.sim.hero, H = hiddenAt(this.area.stage, h.x, h.z); if (H !== this._hide) { this._hide = H; const L = this._occL; for (let i = 0; i < L.length; i++) if (L[i].chunks === H) { this._occ = L[i].occ; this._occN = L[i].occ.length; } } }   // PIECE 4 (AREA_FORMAT 18): stage.hide
    for (let j = 0; j < C.length; j++) {
      const c = C[j], bb = c.b; if (this._hide !== null && this._hide.includes(c.id)) { c.on = false; continue; } let l = 0, r = 0, t = 0, bt = 0, bh = 0, fa = 0;
      for (let i = 0; i < 8; i++) {
        const x = bb[i & 1 ? 3 : 0], y = bb[i & 2 ? 4 : 1], z = bb[i & 4 ? 5 : 2];
        const cx = m[0] * x + m[4] * y + m[8] * z + m[12], cy = m[1] * x + m[5] * y + m[9] * z + m[13], cw = m[3] * x + m[7] * y + m[11] * z + m[15];
        if (cx < -cw) l++; if (cx > cw) r++; if (cy < -cw) bt++; if (cy > cw) t++; if (cw < 1) bh++; if (cw > far) fa++;
      }
      c.on = !(l === 8 || r === 8 || t === 8 || bt === 8 || bh === 8 || fa === 8); if (c.on) on++;
    }
    this.envStat.chunks = on;
  }
  /** is most of the hero (two of feet, chest, head) hidden from the camera by a wall or prop box of the world? Once per tick.
   *  The boxes are a flat number array made at load (this._occ: x0 x1 y0 y1 z0 z1 per box) — plain arithmetic, nothing allocated. */
  _hidden(h, was, grow = 0) {   // MEND3: six points, both sides of his body at three heights: a thin post covers his middle and leaves his sides, it hides nobody. grow = a foe is asked: wide boxes, two points are enough (only what is truly behind something is drawn)
    const O = this._occ, n = this._occN, c = this.cam, ex = c.px, ey = c.py, ez = c.pz, top = h.y + 30, need = grow > 0 ? 2 : was ? 3 : 4, wx = h.x - ex, wz = h.z - ez, wl = Math.sqrt(wx * wx + wz * wz) || 1, sx = wz / wl * 9, sz = -wx / wl * 9; let hid = 0;
    for (let k = 0; k < 6; k++) {
      if (hid + 6 - k < need) return false;
      const q0 = k & 1 ? 1 : -1, dx = wx + sx * q0, dy = h.y + (k < 2 ? 14 : k < 4 ? 56 : 98) - ey, dz = wz + sz * q0;
      const ix = dx > 1e-6 || dx < -1e-6 ? 1 / dx : 0, iy = dy > 1e-6 || dy < -1e-6 ? 1 / dy : 0, iz = dz > 1e-6 || dz < -1e-6 ? 1 / dz : 0;
      for (let i = 0; i < n; i += 6) {
        if (O[i + 3] < top) continue;   // lower than the hero's knees: hides nothing
        const g = grow > 0 ? grow : O[i + 1] - O[i] >= 40 && O[i + 1] - O[i] < 130 ? 14 : 0;   // (the eaves of the well)
        let t0 = 0.02, t1 = 0.985, a = 0, q = 0;   // the segment camera -> point, a little short of both ends
        if (ix !== 0) { a = (O[i] - g - ex) * ix; q = (O[i + 1] + g - ex) * ix; if (a > q) { const w = a; a = q; q = w; } if (a > t0) t0 = a; if (q < t1) t1 = q; if (t0 > t1) continue; } else if (ex < O[i] || ex > O[i + 1]) continue;
        if (iy !== 0) { a = (O[i + 2] - ey) * iy; q = (O[i + 3] - ey) * iy; if (a > q) { const w = a; a = q; q = w; } if (a > t0) t0 = a; if (q < t1) t1 = q; if (t0 > t1) continue; } else if (ey < O[i + 2] || ey > O[i + 3]) continue;
        if (iz !== 0) { a = (O[i + 4] - g - ez) * iz; q = (O[i + 5] + g - ez) * iz; if (a > q) { const w = a; a = q; q = w; } if (a > t0) t0 = a; if (q < t1) t1 = q; if (t0 > t1) continue; } else if (ez < O[i + 4] || ez > O[i + 5]) continue;
        hid++; break;
      }
    }
    if (hid >= need) { if (grow === 0) { this._silPale = false; this._silA = 0.34; } return true; } return false;
  }
  /** MEND3: a foe who is awake and stands behind a well, a wall or a tall grave shows through it as a faint outline (one foe is asked in a tick, what was found stays until his next turn) */
  _foeHid(pdt) {
    const L = this.actors, n = L.length; if (n === 0) return; const off = this.perf.tier === 'low' || (this.host !== null && (this.host.dir.k > 0 || this.host.st.busy)), h = this.sim.hero;
    { const a = L[this.tickN % n], e = a.e, H = e._hd; if (H !== undefined) H[11] = !off && a.vis && a.dieAge < 0 && e.active && !e.hid && !(e.alpha < 0.5) && Math.abs(e.x - h.x) < 620 && Math.abs(e.z - h.z) < 520 && Math.abs(e.y - h.y) < 160 && this._hidden(e, H[11] > 0.5, 34) ? 1 : 0; }
    for (let i = 0; i < n; i++) { const H = L[i].e._hd; if (H !== undefined) H[10] = off ? 0 : Math.max(0, Math.min(1, H[10] + (H[11] > 0.5 ? pdt : -pdt) / 0.2)); }
  }
  /** MEND2: does a foe taller than he (the bride 102, the queen 157) stand between the camera and him? two of three points of his body, each foe as an upright post; was = it was so a moment ago (then a little more has to clear: no flicker at the edge) */
  _behind(h, was) {
    const L = this.actors, c = this.cam;
    for (let i = 0; i < L.length; i++) {
      const ac = L[i], e = ac.e; if (ac.height < 99 || !ac.vis || ac.dieAge >= 0 || e.hid || e.alpha < 0.7) continue;
      const dx = h.x - c.px, dz = h.z - c.pz, dd = dx * dx + dz * dz, ex = e.x - c.px, ez = e.z - c.pz, t = (ex * dx + ez * dz) / dd; if (t < 0.05 || t > 0.985) continue;
      const lx = ex - dx * t, lz = ez - dz * t, w = Math.max(e.r ?? 0, ac.height * 0.17) * (was ? 1.25 : 1); if (lx * lx + lz * lz > w * w) continue;
      const y0 = e.y + (KINDS[ac.kind]?.float ?? 0), y1 = y0 + ac.height * (was ? 1 : 0.94); let n = 0;
      for (let k = 0; k < 3; k++) { const y = c.py + (h.y + (k === 0 ? 14 : k === 1 ? 56 : 98) - c.py) * t; if (y > y0 && y < y1) n++; }
      if (n >= 2) { this._silPale = ac.kind === 'banshee_queen'; this._silA = this._silPale ? 0.5 : 0.27; return true; }
    }
    return false;
  }
  /** is a character at (x,y,z) with height hgt inside the view (with a margin)? */
  _seen(m, x, y, z, hgt) {
    const cw = m[3] * x + m[7] * y + m[11] * z + m[15]; if (cw < 30 || cw > (this.W.fog.far ?? 3300)) return false;
    const cx = m[0] * x + m[4] * y + m[8] * z + m[12], mg = 130 * Math.sqrt(m[0] * m[0] + m[8] * m[8]) + 60;   // margin: about 130 units sideways
    if (cx < -cw - mg || cx > cw + mg) return false;
    const cy0 = m[1] * x + m[5] * y + m[9] * z + m[13], cy1 = cy0 + m[5] * (hgt + 40);
    return !(cy1 < -cw - 20 || cy0 > cw + 60);
  }
  /** the hero's body; sil = how far his hidden part shows through what stands before him */
  _heroDraw(HM, sil = 0) {
    const ha = this.heroA, cr = this.cr;
    if (sil > 0) {   // the hero behind a wall, a gate post or a tall grave: the hidden part shows through as a faint cool silhouette (only on such frames: _hidden())
      const gl = this.glr.gl, o = ha.opt, t0 = o.tint[0], t1 = o.tint[1], t2 = o.tint[2], fl = o.flash;   // (reversed depth test against the world only: drawn before the hero's own body)
      gl.depthFunc(gl.GREATER); const see = !this._silPale; o.solid = see ? 0 : 1; o.alpha = (see ? this._silA * 1.7 : this._silA) * sil; o.flash = 0; o.tint[0] = t0 * 0.4; o.tint[1] = t1 * 0.47; o.tint[2] = t2 * 0.62; /* MEND3: his own body, darkened, with a thin cold edge - not a flat blue ghost */ if (this._silPale) { o.tint[0] = 0.1; o.tint[1] = 0.17; o.tint[2] = 0.4; }   // (before the pale queen he is dark: pale blue on pale blue was not to be seen)
      o.rim = see ? RIM_SIL : RIM_NONE;
      cr.draw(ha.gpu, ha.rig.jm, HM, o);
      gl.depthFunc(gl.LEQUAL); o.solid = 0; o.alpha = 1; o.flash = fl; o.tint[0] = t0; o.tint[1] = t1; o.tint[2] = t2;
    }
    const dk = this.host !== null ? this.host.dir.k : 0; if (dk > 0) { const t = ha.opt.tint, l = Math.max(t[0], t[1], t[2]) || 1; for (let i = 0; i < 3; i++) RIM_NEAR[i] = RIM_HERO[i] + (0.86 * t[i] / l - RIM_HERO[i]) * 0.65 * dk; RIM_NEAR[3] = RIM_HERO[3] * (1 - 0.56 * dk); }   // (seen from near in a warm room the cold bright edge that makes him readable in play stood round his face like a cut-out)
    ha.opt.rim = dk > 0 ? RIM_NEAR : this.duo.kit.whip ? RIM_HERO : this.heroId === 'bran' ? RIM_BRAN : RIM_SERA; if (RIM_SAFE[4] > 0.01 && dk <= 0) { const R = ha.opt.rim, k = RIM_SAFE[4]; for (let i = 0; i < 4; i++) RIM_SAFE[i] = R[i] + (SAFE_COL[i] - R[i]) * k; ha.opt.rim = RIM_SAFE; } const U = this.ult.on; if (U) { ha.opt.rim = this.ult.rimH; this.ult.tint(ha.opt); this.ult.fore(cr, null); } cr.knee = this.duo.kit.whip ? 0.92 : 0.7; ha.draw(cr, HM); cr.knee = 0.6; if (U) { this.ult.untint(ha.opt); this.ult.back(cr); }
  }
  _chars(a, m) {
    const sim = this.sim, h = sim.hero, cr = this.cr, ha = this.heroA, L = this.actors; let drawn = 0, culled = 0;
    // hero (no afterimage copies: the dash is a ribbon)
    { const snap = Math.abs(h.x - h._px) > 250 || Math.abs(h.z - h._pz) > 250, k = snap ? 1 : a; const y = this.visYP + (this.visY - this.visYP) * k + this.ult.liftAt(k), bl = ha.rig.blend(k), K = ha.rig._k;   // BODY: pose and facing drawn between the two ticks like the place
      const ST = this.host !== null ? this.host.dir.seat : null; let HM;   // STAGE: he sits at a table (stagecam.js sit): his body is drawn on the bench, the rules keep him where he stood
      if (ST !== null && ST.k > 0) { const q = ST.k * ST.k * (3 - 2 * ST.k); HM = ha.place(h.x + (ST.x - h.x) * q, y + (ST.y - y) * q, h.z + (ST.z - h.z) * q, ha.dx, ha.dz); }
      else HM = ha.place(h._px + (h.x - h._px) * k, snap ? h.y : y, h._pz + (h.z - h._pz) * k, bl ? K.x : ha.dx, bl ? K.z : ha.dz);
      const hid = this._sil[1] > 0.004 && this.perf.tier !== 'low'; if (!hid) this._heroDraw(HM); else this._silM = HM; drawn++; }   // MEND2: hidden: after the opaque bodies, so that a tall foe in front of him is one of the things he shows through
    // opaque bodies first, then the townspeople, then what is see-through (ghosts do not write depth: they must come last)
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < L.length; i++) {
        const ac = L[i], e = ac.e, fr = this.ult.on ? this.ult.front(e, ac.height, a) : 1, thin = (e.alpha !== undefined && e.alpha < 0.995 && ac.dieAge < 0) || fr < 0.995;   // fr: ULT, who stands between the eye and him steps back
        if (thin !== (pass === 1)) continue;
        const k = e._px === undefined || Math.abs(e.x - e._px) > 250 ? 1 : a;
        const x = e._px === undefined ? e.x : e._px + (e.x - e._px) * k, y = e._py === undefined ? e.y : e._py + (e.y - e._py) * k, z = e._pz === undefined ? e.z : e._pz + (e.z - e._pz) * k;
        ac.vis = !e.hid && this._seen(m, x, y, z, ac.height) && !(!e.active && this.host !== null && this.host.dir.aside(e)); ac.floatY = KINDS[ac.kind]?.float ?? 0;
        if (!ac.vis) { culled++; continue; }
        const o = ac.opt; o.flash = hurtFlash(ac.hitAge) * (e._blk === true ? 0.12 : 0.85) /* MEND3: a blow the plate has stopped does not make him white */; o.dis = ac.dieAge > ac.dieHold ? dissolveK(ac.dieAge - ac.dieHold, DIE_T) : 0; o.seed = ac.seed; o.pale = e._ulk === true ? 1 : 0;
        o.alpha = thin ? Math.max(clamp(e.alpha ?? 1, ac.kind === 'ghost_nun' ? 0.04 : 0.12, 1), ac.seen) : 1;   // ghosts fade in and out by the rules (PIECE 2: e.hid, one line above = he is not there yet, nor his shadow)
        o.rim = e.state === 'attack' || e.state === 'cast' || e.tele > 0 ? warnRim(e) : ac.hitAge < HURT_RIM_T ? RIM_HIT /* FX: a struck body wears a warm bright edge through the hit-stop, its surface stays readable (fx/feel.js) */ : e._mk !== undefined && e._mk.rim[4] > 0 ? e._mk.rim : ac.seen > 0.1 ? RIM_LOCKED : ac.kind === 'banshee_queen' ? RIM_QUEEN : ac.kind === 'elsebeth' ? RIM_BRIDE : RIM_ENEMY; if (ac.kind === 'elsebeth') { const t = o.tint; if (t[0] < 1.06) t[0] = 1.06; if (t[1] < 1.3) t[1] = 1.3; if (t[2] < 1.2) t[2] = 1.2; } /* MEND3: red on red: a warm edge and a lighter face */   // MAGIC: a ghost the echo has revealed (silver) or the lantern holds (amber) wears its mark; a wind-up always wins
        const U = this.ult.on; if (U) { if (fr < 1) o.alpha *= fr; this.ult.fore(cr, e); o.rim = this.ult.rimOf(e, o.rim, o.rim === RIM_HIT); this.ult.tint(o); if (!e.active) o.alpha *= this.ult.behind(x, z); }   // ULT
        const bl = ac.rig.blend(k), K = ac.rig._k;
        const hk = e._hd !== undefined && !U ? e._hd[10] : 0; if (hk > 0.01) { const gl = this.glr.gl, a0 = o.alpha, r0 = o.rim, f0 = o.flash, s0 = o.tint[0], s1 = o.tint[1], s2 = o.tint[2]; gl.depthFunc(gl.GREATER); o.alpha = 0.46 * hk; o.flash = 0; o.rim = RIM_SILF; o.tint[0] = s0 * 0.5; o.tint[1] = s1 * 0.36; o.tint[2] = s2 * 0.42; /* (dark and half clear: at 0.8 in his own colours he stood ON the roof of the well) */ cr.draw(ac.gpu, ac.rig.jm, ac.place(x, y + (KINDS[ac.kind]?.float ?? 0), z, bl ? K.x : ac.dx, bl ? K.z : ac.dz), o); gl.depthFunc(gl.LEQUAL); o.alpha = a0; o.rim = r0; o.flash = f0; o.tint[0] = s0; o.tint[1] = s1; o.tint[2] = s2; }   // MEND3: _foeHid
        const qn = ac.kind === 'banshee_queen'; if (qn) cr.knee = 0.9 - 0.2 * (this.host !== null ? clamp(this.host.dir.k, 0, 1) : 0); ac.draw(cr, ac.place(x, y + (KINDS[ac.kind]?.float ?? 0), z, bl ? K.x : ac.dx, bl ? K.z : ac.dz)); if (qn) cr.knee = 0.6; drawn++; if (U) { this.ult.untint(o); this.ult.back(cr); }
      }
      if (pass === 0) { if (this._sil[1] > 0.004 && this.perf.tier !== 'low') this._heroDraw(this._silM, this._sil[1]); if (this.still.list.length > 0) this.still.draw(cr, m); this.people.draw(this, cr, m, RIM_PEOPLE); this.ally.draw(cr, m, a, RIM_PEOPLE); drawn += this.people.drawn; culled += this.people.culled; }
    }
    this.c3.drawn = drawn; this.c3.culled = culled;
  }
  _sky(b) {
    const S = this.W.sky, e = this.eye, R = 4000, hw = R * Math.tan(S.span / 2), yb = e[1] + R * Math.tan(S.bottom), hh = hw * 2 * (940 * S.crop) / 2520 * (512 / (512 - SKY_CAP)), P = this.P12;   // the picture keeps its size; the cap rows stand above it
    for (let i = -1; i <= 1; i++) {
      const x0 = e[0] + (i * 2 - 1) * hw, x1 = x0 + 2 * hw, z = e[2] + R;
      P[0] = x0; P[1] = yb; P[2] = z; P[3] = x1; P[4] = yb; P[5] = z; P[6] = x1; P[7] = yb + hh; P[8] = z; P[9] = x0; P[10] = yb + hh; P[11] = z;
      b.quad(P, i ? 1 : 0, 0.002, i ? 0 : 1, 0.998, 1, 1, 1, 1, 1, 0, 0, 0);
    }
    for (let i = -1; i <= 1; i += 2) {   // (VERIFY1) a talk's camera that looks along the road saw the end of the three pictures: a black block with a ruler-straight edge. The picture turns the corner and goes on (R 9000 -> 4000: the corner stood behind the far plane; round the eye the size makes no other difference)
      const x = e[0] + i * 3 * hw, z0 = e[2] + R, z1 = e[2] - R;
      P[0] = x; P[1] = yb; P[2] = z0; P[3] = x; P[4] = yb; P[5] = z1; P[6] = x; P[7] = yb + hh; P[8] = z1; P[9] = x; P[10] = yb + hh; P[11] = z0;
      b.quad(P, i > 0 ? 0 : 1, 0.002, i > 0 ? 1 : 0, 0.998, 1, 1, 1, 1, 1, 0, 0, 0);
    }
    if (this.cam.fz < 0.7) for (let i = -1; i <= 1; i++) {   // and behind us as well: a picture of a talk that looks south-east showed a black block over the wall (the ring was open from 31 degrees south of east on)
      const x0 = e[0] + (i * 2 - 1) * hw, x1 = x0 + 2 * hw, z = e[2] - R;
      P[0] = x0; P[1] = yb; P[2] = z; P[3] = x1; P[4] = yb; P[5] = z; P[6] = x1; P[7] = yb + hh; P[8] = z; P[9] = x0; P[10] = yb + hh; P[11] = z;
      b.quad(P, i ? 0 : 1, 0.002, i ? 1 : 0, 0.998, 1, 1, 1, 1, 1, 0, 0, 0);
    }
  }
  _flat(x, y, z, rx, rz) { const P = this.P12; P[0] = x - rx; P[1] = y; P[2] = z - rz; P[3] = x + rx; P[4] = y; P[5] = z - rz; P[6] = x + rx; P[7] = y; P[8] = z + rz; P[9] = x - rx; P[10] = y; P[11] = z + rz; return P; }
  // PERF: numbers go through LQ and SQ, never as arguments (each one would be a 16-byte box at every call: a dozen for each of the 40 quads on the ground of a frame)
  /** a flat quad on the ground: LQ = x, y, z, half width, half depth, QC = r, g, b, a, fog */
  _lay(b, uv, mode, bias) { const P = this.P12, x = LQ[0], y = LQ[1], z = LQ[2], rx = LQ[3], rz = LQ[4]; P[0] = x - rx; P[1] = y; P[2] = z - rz; P[3] = x + rx; P[4] = y; P[5] = z - rz; P[6] = x + rx; P[7] = y; P[8] = z + rz; P[9] = x - rx; P[10] = y; P[11] = z + rz; b.quadC(P, uv, QC, mode, 0, bias); }
  /** a contact spot: SQ = x, z, y, half width, darkness, the ground's height (NaN = ask) */
  _shadow(b) {
    const x = SQ[0], z = SQ[1], y = SQ[2]; let gy = SQ[5]; if (gy !== gy) gy = groundAt(this.W, x, z, y + 20);
    if (!(gy > -1e30 && gy < 1e30)) return;
    let k = 1 - (y - gy) / 260; k = k < 0.35 ? 0.35 : k > 1 ? 1 : k; const r = SQ[3] * (0.7 + 0.3 * k);
    LQ[0] = x; LQ[1] = gy + 0.9; LQ[2] = z; LQ[3] = r; LQ[4] = r * 0.62; QC[0] = 0; QC[1] = 0; QC[2] = 0; QC[3] = SQ[4] * k; QC[4] = 1; this._lay(b, this.spr.blob, 1, 4);
  }
  /** things that lie on the ground: stains, light pools, prop shadows, character shadows, attack warnings */
  _decals(b, a) {
    const W = this.W, E = W.env, S = this.spr, c = this.cam, sim = this.sim, t = sim.time ?? 0, g = S.glow, bl = S.blob, tx = c.tx, tz = c.tz;
    const D = E.decals, HD = this._hide;   // PIECE 4: HD = the rooms the picture must not show now (AREA_FORMAT 18.9): their stains, pools and lamp halos stay out with them
    for (let i = 0; i < D.length; i++) {
      const d = D[i]; if (Math.abs(d.x - tx) > 1500 || d.z - tz < -700 || d.z - tz > 2600) continue; if (HD !== null && d.chunk !== undefined && HD.includes(d.chunk)) continue;
      const uv = S[d.k]; if (!uv) continue;
      const l = d._c, al = d.a ?? DECAL_ALPHA[d.k] ?? 0.7;
      LQ[0] = d.x; LQ[1] = (d.y ?? 0) + 0.6; LQ[2] = d.z; LQ[3] = d.rx; LQ[4] = d.rz; QC[0] = l[0]; QC[1] = l[1]; QC[2] = l[2]; QC[3] = d.k === 'puddle' ? al * 0.62 : al; QC[4] = 1; this._lay(b, uv, 1, 3);
      if (d.k === 'puddle') { const w = Math.abs(d.rx); LQ[0] = d.x + 0.45 * w * Math.sin(t * 0.7 + d.x); LQ[1] += 0.3; LQ[2] = d.z + 0.3 * d.rz; LQ[3] = 0.16 * w; LQ[4] = 0.05 * w; QC[3] = 0.3 + 0.22 * Math.sin(t * 2.3 + d.z); this._lay(b, g, 0, 4); }   // LOOK2: a glint that wanders on the water, and thinner water: the wet stones show through (it read as a pale smear)
    }
    if (this.wins) { writeWindows(b, this.wins.ground, tx, tz); writeWindows(b, this.wins.glass, tx, tz); }   // LIGHT
    const PL = E.fx.pools;
    for (let i = 0; i < PL.length; i++) {
      const p = PL[i]; if (Math.abs(p.x - tx) > 1500 || p.z - tz < -700 || p.z - tz > 2600) continue; if (HD !== null && p.chunk !== undefined && HD.includes(p.chunk)) continue;
      const f = p.breath ? 0.8 + 0.2 * Math.sin(t * p.breath + p.x * 0.02) : p.flicker ? 0.86 + 0.14 * Math.sin(t * 11 + p.x) : 1, r = p.r * (p.flicker ? 0.96 + 0.05 * Math.sin(t * 7 + p.z) : 1);
      LQ[0] = p.x; LQ[1] = p.y + 0.8; LQ[2] = p.z; LQ[3] = r; LQ[4] = r * 0.8; QC[0] = p.c[0]; QC[1] = p.c[1]; QC[2] = p.c[2]; QC[3] = p.a * f; QC[4] = 0.8; this._lay(b, g, 0, 4);
    }
    const SH = E.fx.shadows;
    for (let i = 0; i < SH.length; i++) { const s = SH[i]; if (Math.abs(s.x - tx) > 1500 || s.z - tz < -700 || s.z - tz > 2600) continue; if (HD !== null && s.chunk !== undefined && HD.includes(s.chunk)) continue; LQ[0] = s.x; LQ[1] = s.y + 0.9; LQ[2] = s.z; LQ[3] = s.rx; LQ[4] = s.rz; QC[0] = 0; QC[1] = 0; QC[2] = 0; QC[3] = s.a; QC[4] = 1; this._lay(b, bl, 1, 4); }
    const h = sim.hero, hx = h._px + (h.x - h._px) * a, hz = h._pz + (h.z - h._pz) * a;
    { const gy = h._gy ?? groundAt(W, hx, hz, h.y + 20), r = 150; if (Number.isFinite(gy)) { LQ[0] = hx; LQ[1] = gy + 0.5; LQ[2] = hz; LQ[3] = r; LQ[4] = r * 0.7; QC[0] = 0.55; QC[1] = 0.62; QC[2] = 0.9; QC[3] = 0.16; QC[4] = 1; this._lay(b, g, 0, 4); } }   // faint light under the hero: reads position and depth on dark ground
    { const k = this.heroA.shK ?? 0; SQ[0] = hx; SQ[1] = hz; SQ[2] = h.y; SQ[3] = 30 - 7 * k; SQ[4] = 0.95 - 0.35 * k; SQ[5] = h._gy ?? NaN; this._shadow(b); }   // LIGHT: the contact spot: smaller and lighter where the body has its own shadow
    const L = this.actors;
    for (let i = 0; i < L.length; i++) {
      const ac = L[i], e = ac.e; if (!ac.vis || e.hid) continue;
      const ex = e._px === undefined ? e.x : e._px + (e.x - e._px) * a, ez = e._pz === undefined ? e.z : e._pz + (e.z - e._pz) * a;
      if (ac.kind === 'grave_ghost') { const gy = e._gy ?? e.y - (e.hover ?? 0), r = 78, al = 0.3 * (e.alpha ?? 1) * (ac.dieAge > ac.dieHold ? clamp(1 - (ac.dieAge - ac.dieHold) / DIE_T, 0, 1) : 1); if (Number.isFinite(gy)) { LQ[0] = ex; LQ[1] = gy + 0.9; LQ[2] = ez; LQ[3] = r; LQ[4] = r * 0.7; QC[0] = 0.5; QC[1] = 0.85; QC[2] = 1.05; QC[3] = al; QC[4] = 1; this._lay(b, g, 0, 4); } }   // LIGHT: a ghost throws no shadow: its own cold light lies on the ground
      else { SQ[0] = ex; SQ[1] = ez; SQ[2] = e.y - (e.hover ?? 0); SQ[3] = 26 - 6 * (ac.shK ?? 0); SQ[4] = (0.9 - 0.35 * (ac.shK ?? 0)) * (ac.dieAge > ac.dieHold ? clamp(1 - (ac.dieAge - ac.dieHold) / DIE_T, 0, 1) : 1) * (e.alpha ?? 1); SQ[5] = e._gy ?? NaN; this._shadow(b); }
      if (ac.kind === 'banshee_queen' && ac.dieAge < 0) { const gy = e._gy ?? e.y - (e.hover ?? 0), r = 190; if (Number.isFinite(gy)) { LQ[0] = ex; LQ[1] = gy + 0.7; LQ[2] = ez; LQ[3] = r; LQ[4] = r * 0.62; QC[0] = 0.32; QC[1] = 0.78; QC[2] = 1.1; QC[3] = 0.24 * (e.alpha ?? 1); QC[4] = 1; this._lay(b, g, 0, 4); } }   // LOOK2: the queen's cold light on the floor round her
      // where the attack will land. Newer rules give e.tele (0..1) and the attack's reach; the prototype rules give a wind-up time
      let k = 0, reach = 46, rad = 0, wide = 30;
      const A = e.atk;
      if (e.tele !== undefined) { if (e.tele > 0 && e.state !== 'dead' && A && !A.shot && !(this.fx && (A.arc || A.mark))) { k = clamp(e.tele, 0.02, 1); if (A.box) { reach = (A.box.f0 + A.box.f1) * 0.5; rad = Math.max((A.box.f1 - A.box.f0) * 0.5, A.box.side); } else if (A.radius) { reach = A.radius.fwd; rad = A.radius.r; } } }
      else { const T = TUNE[e.kind]; if (e.state === 'attack' && T && T.windup && e.stateT < T.windup + 0.08) { k = clamp(e.stateT / T.windup, 0.02, 1); wide = T.reachZ ?? 30; } }
      if (k > 0) {
        const cx = ex + ac.dx * reach, cz = ez + ac.dz * reach, rr = rad > 0 ? rad * (0.7 + 0.5 * k) : 34 + 26 * k;
        const brk = A && A.guard === 'break';   // cannot be guarded: violet instead of red
        LQ[0] = cx; LQ[1] = (e._gy ?? e.y - (e.hover ?? 0)) + 0.6; LQ[2] = cz; LQ[3] = rr; LQ[4] = rad > 0 ? rr * 0.9 : Math.max(rr * 0.6, wide * 0.9); QC[0] = brk ? 1.25 : 1.5; QC[1] = brk ? 0.2 : 0.25; QC[2] = brk ? 1.35 : 0.12; QC[3] = (0.2 + 0.5 * k) * (e.def?.fly === true ? 0.3 : 1); /* (a bat bites in the air: under it only a hint) */ QC[4] = 1; this._lay(b, g, 0, 5);
      }
    }
    const PP = this.people.list;
    for (let i = 0; i < PP.length; i++) { const p = PP[i]; if (p.on && p.vis) { SQ[0] = p.x; SQ[1] = p.z; SQ[2] = p.y; SQ[3] = 26 - 6 * (p.a3.shK ?? 0); SQ[4] = 0.9 - 0.35 * (p.a3.shK ?? 0); SQ[5] = p.y; this._shadow(b); } }
    const SS = sim.shots;
    for (let i = 0; i < SS.length; i++) { const s = SS[i]; if (!s.dead) { SQ[0] = s._px === undefined ? s.x : s._px + (s.x - s._px) * a; SQ[1] = s._pz === undefined ? s.z : s._pz + (s.z - s._pz) * a; SQ[2] = s.y; SQ[3] = 15; SQ[4] = 0.7; SQ[5] = NaN; this._shadow(b); } }
    this.lights.decals(b, tx, tz); this.night.decals(b, tx, tz); this.mov.decals(b, tx, tz);   // PIECE 2: light of the candles and the glass on the floor
    this.brk.shadows(b, a);   // BREAK: contact shadows of the whole things and of what lies waiting to be picked up
  }
  /** lamp halos (camera facing, additive); without effects (WebGL1) the shots are drawn here too */
  _glows(b) {
    const E = this.W.env, R = this.camR, U = this.camU, g = this.spr.glow, c = this.cam, t = this.sim.time ?? 0, P = this.P12, G = E.fx.glows, ex = this.eye[0], HD = this._hide;
    if (this.wins) writeWindows(b, this.wins.air, c.tx, c.tz);   // LIGHT: the shafts
    for (let n = 0; n < G.length; n++) {
      const s = G[n]; if (Math.abs(s.x - c.tx) > 1700 || s.z - c.tz < -700 || s.z - c.tz > 2600) continue; if (HD !== null && s.chunk !== undefined && HD.includes(s.chunk)) continue;
      const k = s.breath ? 0.74 + 0.26 * Math.sin(t * s.breath + s.x * 0.02) : s.flicker ? 0.9 + 0.12 * Math.sin(t * 13 + s.x) + 0.06 * Math.sin(t * 31 + s.z) : 1, hd = this.ult.on ? this.ult.hid(s.x, s.y, s.z) : 1; if (hd < 0.02) continue;   // (a fire behind the moon of the great blow is not painted over it)
      const el = R[0] > 0.3 && s.x0 > -1e8 ? (s.x - s.x0) / R[0] : 1e9, er = R[0] > 0.3 && s.x1 < 1e8 ? (s.x1 - s.x) / R[0] : 1e9;   // it ends at the far face of a wall beside it (build.js haloEnds)
      const past = ex > s.x1 ? ex - s.x1 : ex < s.x0 ? s.x0 - ex : 0, bias = past > 150 ? 4 : 14 - past / 15 | 0;   // seen from beyond that wall: pulled 27 units instead of 90, the wall hides it
      for (let j = 0; j < 2; j++) {
        const rr = s.r * k * (j ? 2.6 : 1), ra = rr < el ? rr : el, rb = rr < er ? rr : er, cut = ra < rr || rb < rr;
        for (let i = 0; i < 4; i++) { const su = i === 0 || i === 3 ? -ra : rb, sv = i < 2 ? -rr : rr; P[i * 3] = s.x + R[0] * su + U[0] * sv; P[i * 3 + 1] = s.y + R[1] * su + U[1] * sv; P[i * 3 + 2] = s.z + R[2] * su + U[2] * sv; }
        if (cut) { const um = (g.u0 + g.u1) / 2, ud = (g.u1 - g.u0) / 2; HU.u0 = um - ud * ra / rr; HU.u1 = um + ud * rb / rr; HU.v0 = g.v0; HU.v1 = g.v1; }
        QC[0] = s.c[0]; QC[1] = s.c[1]; QC[2] = s.c[2]; QC[3] = (j ? 0.2 : 0.8) * hd; QC[4] = 0.6; b.quadC(P, cut ? HU : g, QC, 0, 0, bias);
      }
    }
    if (!this.fx) {
      const SS = this.sim.shots;
      for (let n = 0; n < SS.length; n++) { const s = SS[n]; if (s.dead) continue; for (let j = 0; j < 2; j++) { const rr = j ? 44 : 16; for (let i = 0; i < 4; i++) { const su = i === 0 || i === 3 ? -rr : rr, sv = i < 2 ? -rr : rr; P[i * 3] = s.x + R[0] * su + U[0] * sv; P[i * 3 + 1] = s.y + R[1] * su + U[1] * sv; P[i * 3 + 2] = s.z + R[2] * su + U[2] * sv; } b.quad(P, g.u0, g.v0, g.u1, g.v1, j ? 0.75 : 1.6, j ? 0.3 : 1.2, j ? 1.1 : 1.9, j ? 0.7 : 1, 0, 0, 10, 0.5); } }
    }
  }
  // ───────────────────────── numbers for the checks ─────────────────────────
  stats() {
    const n = Math.min(300, this.sampleN), a = this.sorted.subarray(0, n); a.set(this.samples.subarray(0, n)); a.sort();
    const pc = (k) => (n ? a[Math.min(n - 1, Math.floor(n * k))] : 0), G = this.glr, cr = this.cr, fx = this.fx, cast = this.cast;
    const tex = (G?.stats.texBytes ?? 0) + (cr?.stats.texBytes ?? 0) + (fx ? fx.gpuBytes : 0);
    return {
      frameMs: { p50: pc(0.5), p95: pc(0.95), n },
      gl: G ? { ...G.info(), draws: G.stats.draws + (fx?.stats.draws ?? 0), tris: Math.round(G.stats.tris), texBytes: tex, texMB: +(tex / 1048576).toFixed(1), bufBytes: G.stats.bufBytes + (cr?.stats.bufBytes ?? 0), canvas: [G.canvas.width, G.canvas.height], lost: G.lost, restored: G.restored } : null,
      world: { tris: Math.round(this.envStat.tris), draws: this.envStat.draws, chunks: this.envStat.chunks, texBytes: G?.stats.texBytes ?? 0, flatPropsDropped: this.area?.flatProps.length ?? 0 },
      chars: cr ? { draws: this.c3.draws, tris: Math.round(this.c3.tris), drawn: this.c3.drawn, culled: this.c3.culled, texBytes: cr.stats.texBytes, bufBytes: cr.stats.bufBytes, models: cast ? [...cast.assets.keys()] : [], weapons: cast ? [...cast.weapons.keys()] : [], clips: cast?.lib ? Object.keys(cast.lib.clips).length : 0, libError: cast?.libError ?? null, actors: this.actors.length, heroClip: this.heroA?.anim.cur?.name ?? '' } : null,
      fx: fx ? { tier: fx.tier, post: fx.postOn, bytes: fx.gpuBytes, particles: fx.particles.drawn ?? 0, lights: fx.lights.count } : null,
      parts: { ...this.parts.stat }, lit: { ...this.lights.stat }, stilled: { ...this.still.stat }, mirrors: { ...this.glass.stat },
      breakables: { ...this.brk.stat, peak: this.brk.shPeak, coins: this.brk.coins }, res: this.res.info(), area: this.area?.id ?? '', people: { n: this.people.list.length, drawn: this.people.drawn ?? 0, spots: this.people.spots.length }, anchors: { n: this.anchors.list.length, live: this.anchors.live, lit: this.anchors.lit },
      mode: this.mode, hud: this.hudKind, resK: this.perf.resK, everyFrame: this.everyFrame, perfSaved: this.perf.saved, loadMs: this.loadMs ?? 0, cross: this.cx ? this.cx.info() : null,
      canvases: (this._canvases?.length ?? 0) + (G ? 1 : 0) + (this.layer.hud ? 1 : 0), assets: this.assetList(),
    };
  }
  /** every assets/v2 file this scene has loaded (for tools/deploy/v2_ship.txt) */
  assetList() { const out = [...(this.urls ?? [])]; for (const u of this.cast?.urls ?? []) out.push(String(u).replace(/^.*?assets\//, 'assets/')); return [...new Set(out)].sort(); }
  _debugLine() {
    const st = this.stats(), g = this.game;
    return `v2g · ${st.gl.api} · ${st.mode} · ${st.res.w}x${st.res.h}${st.res.level ? '(-' + st.res.level + ')' : ''} · ${g.fps | 0}fps · ${st.frameMs.p50.toFixed(1)}/${st.frameMs.p95.toFixed(1)}ms · ${st.gl.draws}dc ${st.gl.tris}tri · ${st.gl.texMB}MB · ${st.chars.drawn}+${st.chars.culled}`;
  }
  _api() {
    const sc = this;
    globalThis.__v2 = {
      id: 'g', scene: sc,
      get ready() { return sc.ready; }, get error() { return sc.glError; },
      get hero() { const h = sc.sim?.hero; return h ? { x: h.x, y: h.y, z: h.z, hp: h.hp, facing: h.facing, dirX: h.dirX, dirZ: h.dirZ, onGround: h.onGround, anim: h.anim, dead: h.dead, face: [sc.heroA?.dx ?? 0, sc.heroA?.dz ?? 0], clip: sc.heroA?.anim.cur?.name ?? '' } : null; },
      get enemies() { return (sc.sim?.enemies ?? []).filter((e) => !e.dead).map((e) => ({ id: e.id, kind: e.kind, x: e.x, y: e.y, z: e.z, hp: e.hp, yard: e.yard, state: e.state, active: e.active, model: KINDS[e.kind]?.model ?? null, clip: e._a3?.anim.cur?.name ?? null, drawn: !!e._a3?.vis, group: e.group ?? null, solid: e.solid, alpha: e.alpha, tele: e.tele })); },
      get cam() { const c = sc.cam; return { x: c.px, y: c.py, z: c.pz, yaw: Math.atan2(c.fx, c.fz), pitch: -Math.asin(c.fy), dist: c.dist }; },
      get section() { return (sc.area?.test ? sc.sim?.section : sc._secId) ?? ''; }, get area() { return sc.area?.id ?? ''; },
      get people() { return sc.people.list.map((p) => ({ id: p.id, model: p.def.model, x: p.x, y: p.y, z: p.z, on: p.on, drawn: p.vis, clip: p.a3.anim.cur?.name ?? '', solid: p.solid })); },
      get prompt() { const t = sc.people.target; return t && sc.state.prompts.length ? { id: t.id, label: t.label, person: !!t.a3 } : null; },
      get exits() { return (sc.area?.exits ?? []).map((x) => ({ id: x.id, to: x.to, locked: x.locked ?? null, x0: x.x0, x1: x.x1, z0: x.z0, z1: x.z1, lockAt: x.lockAt ?? null })); },
      use() { sc._use = true; },
      get stats() { return sc.stats(); },
      get shots() { return (sc.sim?.shots ?? []).filter((s) => !s.dead).map((s) => ({ x: s.x, y: s.y, z: s.z })); },
      teleport(sec) { const ok = sc.sim?.teleport?.(sec) ?? false; sc.cam.snap = true; return ok; },
      project(x, y, z) { return sc.project(x, y, z, {}); },
      loseContext() { const e = sc.glr?.gl.getExtension('WEBGL_lose_context'); if (!e) return false; e.loseContext(); setTimeout(() => e.restoreContext(), 300); return true; },
    };
  }
}
