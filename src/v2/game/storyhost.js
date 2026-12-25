// v2g story host — plugs the story (src/v2/data: STORY, createStory) into the scene. docs/v2/ENGINE_API.md 8-10, docs/v2/DATA_FORMAT.md 5, 6, 10.
//   - the api object of DATA_FORMAT 5 (dialogue through the HUD, banners, notices, objective line, prompts, exits, actors, camera shots,
//     waits, sound, music, candles, moon, chronicle, save, area changes, the bell crossing, the end)
//   - story flags that areas are built from (FLAGS world: true, and every name in the world module's AREA_FLAGS) go on as area flags
//   - SCREENS (11-19): host.model (src/v2/ui/model.js) - the chronicle book, the bag, Rook's shop, the cards 「… 얻었습니다.」 / 「연대기에 … 적혔습니다.」, the book chip, the draughts
//     and the guide candle. The HUD reads it (createHud opts.model); what it remembers itself is saved as `scr` (ENGINE_API 12.2)
//   - the save: localStorage 'bn.v2.save' { v: 1, story: storyObj.save(), area, era, spawn, pos, hp, reso, nights, coins, broken, ch, scr, t } — written at the
//     story's save steps and on leaving; a broken or foreign value is ignored (new game)
// Nothing here may stop the game: every call into the story and every api function is guarded.
import { audio } from '../../core/audio.js';
import { input } from '../../core/input.js';
import { feel } from '../feel/index.js';
import { groundAt } from '../b/world.js';
import { createModel } from '../ui/model.js';          // SCREENS: what the chronicle, the bag, the shop, the cards and the HUD's small marks show (pure; UI_API 10)
import { storyOf, pieceOf, END_CARDS } from './piece.js';   // PIECE 2: which chapters this game has, and the one story object everybody holds (DATA_FORMAT 15)
import { SAVE_KEYS, SAVE_V, activeSlot, readSlot, writeSlot, clearSlot } from './saveslots.js';   // TITLE: three places, and which one is being played
import { Grip } from './grip.js';   // PIECE 4 (HOLD): the smith on the whip
import { PARTS_LIVE } from '../world/live.js';   // PIECE 2: do the changing parts move in the page yet
import { StageCam } from './stagecam.js';   // STAGE: the director of every dialogue and of the great moments
import { fill, many } from '../data/say.js';
import { attachChoiceCards } from '../ui/choice.js';   // SCREENS: the old pad's built-in HUD asks a choice on the same two cards

export const SAVE_KEY = SAVE_KEYS[0];   // place 1
// story / area music ids -> v1 tracks (assets/audio/music/<id>.m4a)
const MUSIC = { village_burning: 's01', village_past: 'hub', graveyard_mist: 's02', table_warm: 'inn', ossuary_now: 's03', ossuary_past: 'church', boss_banshee: 'boss', dawn_bell: 'ending',
  hill_now: 's02', hill_past: 'hub', convent_now: 's11', convent_past: 'story', boss_bride: 'boss2' };   // PIECE 2 (s11, story, boss2 join the build with it: tools/v2/workflows/piece2/ship_add.txt)
const SENT4 = ['rolf', 'ian', 'dit', 'bern', 'loren', 'markus'].map((b) => 'p4_' + b + '_sent');
Object.assign(MUSIC, { west_now: 'sad', fort_now: 's05', west_past: 'prologue', forge_now: 's15', forge_past: 'smith', boss_gareth: 'boss4', boss_captain: 'boss4', dawn_road: 's05' });   // PIECE 4 (chosen from their scores, not heard yet; a track is fetched when an area or a scene names its row, and joins the build with piece 4: tools/v2/workflows/piece4/ship_add.txt)
// camera shots of the `camera` step (TEXT.shots): what the section rig is bent to while the shot runs - pitch, distance and height; and, for a cut that is a picture of
// a place (STORY, 11-19): `at: [x, z]` = what the camera looks at instead of the hero (the section's side limits do not hold then), `yaw` = from which side (0 = from
// the south), `tallK` = how much a tall screen lifts the look point (0: the same picture on the Fold and on a phone).
export const SHOTS = {
  moon_bell: { pitch: -0.2, dist: 1500, lookY: 420 }, bell_crack: { pitch: 0.12, dist: 560, lookY: 170, at: [360, 1180], tallK: 0, shake: 0.5 },   // (close on the tower's bell; it used to look up past the bell at the moon)
  fall: { pitch: 0.9, dist: 1300, lookY: 40, shake: 0.6, flash: true },
  wake_past: { pitch: 0.1, dist: 480, lookY: 70 }, table: { pitch: 0.22, dist: 520, lookY: 80, yaw: 0.85 }, knot: { pitch: 0.16, dist: 360, lookY: 86, yaw: 0.85 },   // (from the side: the hero stands between the camera and whoever he speaks to)
  beside: { pitch: 0.26, dist: 500, lookY: 76, yaw: 0.85 },   // two people talking, seen from the side so that neither hides the other
  years: { pitch: 0.42, dist: 1040, lookY: 110 }, banshee_song: { pitch: 0.12, dist: 1100, lookY: 220 }, two_keepers: { pitch: 0.5, dist: 444, lookY: 80, at: [4186, 1436], yaw: 0, tallK: 0 },   // the big bell from the churchyard below the terrace: Lotte left of it, Elise right (both nights: the same picture a hundred years apart)
  ring_widen: { pitch: 0.48, dist: 1050, lookY: 140, at: [4050, 1480], yaw: 0, tallK: 0 },   // STORY2 (11-19): was pitch 0.62 from 1500 at (4130, 1500) - two thirds dark roofs and the unlit graveyard side (mean brightness 40 against 60 of the cut before it); now the lit church front, the bell and the stairs the town comes up
  // STORY2 (11-19): the inn's lit window beside its door, for the narrator's last line. The house stands 2,200 px west of the bell: `cut` = the camera does not travel
  // there and back, it cuts; `groundY` = the floor lookY counts from (the street - the hero stands on the terrace, 84 higher)
  // STAGE (chapter 2): the films of films2.js; when a film cannot be made these are its picture
  forge_chest: { pitch: 0.24, dist: 300, lookY: 56, at: [4146, 1380], yaw: 0, tallK: 0 }, glass_case: { pitch: 0.22, dist: 230, lookY: 78, at: [6551, 1240], yaw: 0, tallK: 0 }, flame_waited: { pitch: 0.22, dist: 230, lookY: 78, at: [6551, 1240], yaw: 0, tallK: 0 }, rose_wakes: { pitch: -0.05, dist: 620, lookY: 220, at: [6980, 1270], yaw: 0, tallK: 0 },
  seven_go: { pitch: 0.12, dist: 330, lookY: 96, at: [10706, 1320], yaw: 0, tallK: 0 }, anchor_answer: { pitch: 0.12, dist: 330, lookY: 96, at: [10706, 1320], yaw: 0, tallK: 0 }, anchor_widen: { pitch: 0.3, dist: 700, lookY: 110, at: [10680, 1300], yaw: 0, tallK: 0 }, inn_supper: { pitch: 0.36, dist: 420, lookY: 60, at: [440, 280], yaw: 0, tallK: 0 },
  bride_ages: { pitch: 0.2, dist: 560, lookY: 80, at: [10680, 1180], yaw: 0, tallK: 0 }, mirror_bars: { pitch: -0.05, dist: 380, lookY: 160, at: [6950, 1290], yaw: 0, tallK: 0 },
  bridge_gap: { pitch: 0.2, dist: 700, lookY: 60, at: [800, 1250], yaw: 0, tallK: 0 }, bell_post: { built: true, pitch: 0.14, dist: 300, lookY: 100, at: [900, 1396], yaw: 0, tallK: 0 }, agnes_gate: { pitch: 0.16, dist: 330, lookY: 84, at: [650, 1960], yaw: 0, tallK: 0 },
  bride_mirror: { pitch: 0.1, dist: 520, lookY: 96, at: [10680, 1300], yaw: 0, tallK: 0 }, anchor_two: { pitch: 0.12, dist: 330, lookY: 96, at: [10706, 1320], yaw: 0, tallK: 0 },
  supper: { pitch: 0.24, dist: 620, lookY: 60, at: [8350, 1110], yaw: 0, tallK: 0 }, stilled_table: { pitch: 0.24, dist: 620, lookY: 60, at: [8350, 1110], yaw: 0, tallK: 0 },
  camilla_window: { pitch: 0.12, dist: 620, lookY: 120, at: [10680, 1200], yaw: 0, tallK: 0 }, bride_goes: { pitch: 0.1, dist: 560, lookY: 130, at: [10680, 1240], yaw: 0, tallK: 0 },
  inn_window: { pitch: 0.04, dist: 270, lookY: 80, groundY: 0, at: [1706, 300], yaw: 0.13, tallK: 0, cut: true },
  // PIECE 4: the films of films4.js; when a film cannot be made these are its picture
  ditch_gap: { pitch: 0.2, dist: 700, lookY: 60 }, captain_anvil: { pitch: 0.5, dist: 900, lookY: 80, groundY: 0, at: [1500, 2100], yaw: 0, tallK: 0 }, gate_held_up: { pitch: 0.12, dist: 420, lookY: 90, at: [1375, 480], yaw: 0, tallK: 0 }, bran_sits: { pitch: 0.12, dist: 400, lookY: 80, at: [1366, 452], yaw: 0, tallK: 0 },
  collar_told: { pitch: 0.26, dist: 420, lookY: 70, at: [1500, 2070], yaw: 0, tallK: 0 }, plate_turns: { pitch: 0.1, dist: 300, lookY: 160, at: [450, 1361], yaw: 0, tallK: 0 }, bell_below: { pitch: 0.4, dist: 700, lookY: 40, groundY: 300, at: [1236, 1318], yaw: 0, tallK: 0 },
  // PIECE 4, rows 51 to 93 (films4b.js has the films; these are the rigs behind them)
  chain_takes: { pitch: 0.2, dist: 420, lookY: 80, at: [1430, 2300], yaw: 0, tallK: 0 }, ember_shown: { pitch: 0.12, dist: 300, lookY: 90, at: [1400, 2150], yaw: 0, tallK: 0 },
  hammer_passed: { pitch: 0.12, dist: 320, lookY: 90, yaw: 0, tallK: 0 }, last_stroke: { pitch: 0.12, dist: 420, lookY: 100, at: [1500, 2120], yaw: 0, tallK: 0 },
  shield_under: { pitch: 0.12, dist: 420, lookY: 100, yaw: 0, tallK: 0 }, bare_face: { pitch: 0.1, dist: 300, lookY: 80, yaw: 0, tallK: 0 }, captain_rests: { pitch: 0.12, dist: 320, lookY: 70, yaw: 0, tallK: 0 },
  osvin_rings: { pitch: 0.1, dist: 420, lookY: 110, at: [1700, 2320], yaw: 0, tallK: 0 }, osvin_stone: { pitch: 0.2, dist: 320, lookY: 50, at: [1840, 2320], yaw: 0, tallK: 0 },
  anchor_hammer: { pitch: 0.1, dist: 480, lookY: 120, at: [1700, 2330], yaw: 0, tallK: 0 }, hammer_rings: { pitch: 0.12, dist: 320, lookY: 80, yaw: 0, tallK: 0 }, inn_five: { pitch: 0.2, dist: 420, lookY: 70, yaw: 0, tallK: 0 }, asleep: { pitch: 0.12, dist: 360, lookY: 70, yaw: 0, tallK: 0 },
};

/** the saved game of the place being played (saveslots.js: three places; place 1 is SAVE_KEY as always), or null (nothing saved, another version, broken data) */
export function readSave() { return readSlot(activeSlot()); }
export function writeSave(o) { return writeSlot(activeSlot(), o); }
export function clearSave() { clearSlot(activeSlot()); }

/** PIECE 2 (SERA-SWAP): the two switches of the played Sera: the chapel · the bind of the bride's fight. In the address v2play=1 turns both on, v2play=0 both off (the cut version), v2play=chapel the first alone */
export const PLAY_SERA = true, PLAY_BRIDE = true;
/** PIECE 4: is Bran played in the corridor and in the captain's third part? ?branplay=1 | 0 in the address; without it PLAY_BRAN: true = the later version. The version in which he is only called stays as it is (`!can:playAs.bran`) */
const PLAY_BRAN = true, playBran = () => { const m = /[?&]branplay=(\w+)/.exec(globalThis.location?.search ?? ''); return m ? m[1] === '1' : PLAY_BRAN; };
const playSera = (what, own) => { const m = /[?&]v2play=(\w+)/.exec(globalThis.location?.search ?? ''); return m ? m[1] === '1' || m[1] === what : own; };
const LATER = /^ev6_relief_(ian|dit|bern|loren)$/;   // PIECE 4: the reliefs that may come in the middle of a fight
const TELL = 1.6;   // PIECE 4: s a later relief holds the scene after its words
const LONG = { guard: 1, coil: 1, cross: 1, chase: 1, knell: 1, bride_tie: 1, bride_knell: 1 };   // VERIFY3: these are taught as 'keep it pressed': a short press (a roll, a blow, the echo) is not yet the thing the lesson speaks of
export class StoryHost {
  /** sc = the scene, mod = src/v2/data/index.js, info = { AREA_FLAGS } of the world module (may be null) */
  constructor(sc, mod, info) {
    mod = { ...mod, STORY: storyOf() }; this.piece = pieceOf();   // PIECE 2: the tables of this page's piece (1 = mod.STORY as it always was)
    this.sc = sc; this.STORY = mod.STORY; this.areaFlags = info?.AREA_FLAGS ?? {};
    this.warnings = []; this.seen = [];   // seen: what the player was shown, in order (tools read it: banners, lines, notices, objectives, prompts)
    this.cans = { playAs: playSera('chapel', PLAY_SERA), 'playAs.bride': playSera('bride', PLAY_BRIDE), armour: false, 'playAs.bran': playBran() };   // PIECE 2: what `can:<word>` answers (sheet C6). playAs = the scene can swap the hero for Sera; armour = the mirror of m4 shows the silver armour pass. ENGINE sets them true when they are built.
    this.nightB = null; this.nightT = 0;         // PIECE 4: the story's own banner of a changed night (chapter 5): the landing of the crossing shows it again instead of its plain one
    this.grip = this.piece >= 4 ? new Grip(this) : null; this.anewT = 0.5;   // PIECE 4 (HOLD, grip.js): the scene in which the button is a hold: { hold(o, done), heldBy(o), tick(dt), release(), st: null | { k, word } } - ENGINE_API 16.3. null = both steps go on at once
    this.tellT = 0; this.placeT = 0;             // STAGE: seconds until the next notice may come (_turn) · seconds the name of a place keeps the prompt away
    this._early = false; this.earlyN = 0; this.held = null;       // PIECE 2: while an ending's card is up the story hears nothing: what happens meanwhile waits here ([name, data], in order) until the card is closed
    this.st = mod.createStory(mod.STORY, { can: (w) => this.cans[w] === true, warn: (m) => { this.warnings.push(m); console.warn('[story]', m); } });
    this.objective = ''; this.pill = { action: 'confirm', label: '', icon: undefined }; this.pillOn = false; this.pillT = 0; this.pills = [this.pill]; this.les = { on: false, id: '', a: null, until: null, x: 0, z: 0 };
    this.was = null; this.waits = []; this.moves = []; this.shot = null; this.shotT = 0; this.shotDone = null; this.shotLock = false;
    this.feetX = this.feetZ = 0;   // where he stood in the last tick (_feet)
    this.walk = null;       // STORY2: the hero's walk to a mark (api.moveHero): { x, z, mx, mz, ... } - the scene hands walk.mx / walk.mz to the rules as the stick of this tick
    this.restSpot = null;   // CHAPTER: the rest spot the hero last pressed ({ area, def }) - the `candle` step makes it the place he stands up at (chapter.js)
    this.inputLock = false; this.dirty = false; this.saves = 0; this.lastSave = null; this.ended = null; this.moon = null; this.ringN = 0; this.musicId = null; this.candleBonus = 0;
    const F = mod.STORY.FLAGS ?? {}; this.pt = 0;   // TITLE: seconds played (null = a save of an earlier build that did not count them)
    this.world = new Set();
    for (const k of Object.keys(F)) if (F[k] && F[k].world) this.world.add(k);
    for (const a of Object.keys(this.areaFlags)) for (const n of this.areaFlags[a]) if (F[n]) this.world.add(n);   // a name the story does not declare (past_street_clear) is not passed: the area then keeps its older condition
    // SCREENS: the screens' model. Silver is the scene's (brk.coins - the rules' hero.coins follows it every tick), the resonance gauge the rules'.
    this.model = createModel({ STORY: mod.STORY, st: this.st,
      coins: () => sc.brk?.coins ?? 0, setCoins: (n) => { n = Math.max(0, n | 0); if (sc.brk) sc.brk.coins = n; if (sc.state) sc.state.coins = n; const h = sc.sim?.hero; if (h) h.coins = n; },
      who: () => sc.duo?.kit?.id ?? null, area: () => sc.area ?? null, section: () => sc._secId || null, reso: () => { const h = sc.sim?.hero; return h ? { v: h.reso ?? 0, max: h.resoMax ?? 0 } : null; }, fillReso: () => { try { sc.sim?.addReso?.(99); } catch { /* rules */ } },
      bellAt: () => this._bellAt(), travelBlock: () => this._travelBlock(), travel: (b) => this._travel(b) });   // MAP: the journey between awake bells (UI_API 10.6)
    this.pendTravel = null;
    this.model.sound = (name) => { try { if (feel.has(name)) feel.play(name, null); } catch { /* no audio */ } };
    this.dir = new StageCam(this);   // STAGE
    this.api = this._api();
    this.story = (name, data) => {
      if (this.les.on && this.les.until !== null) this._until(name, data);   // PIECE 2: a lesson that closes when the thing itself has happened
      // SCREENS: a draught was used by the rules (sim.js _die: the hero stays on his feet - no fall, nothing told to scene.ch); the guide candle goes out when he leaves the place
      if (name === 'play.draught') { this.model.draughtUsed(); this._card('note', { text: this.model.T.bag?.draught ?? '', icon: 'draught' }); this.model.sound('draught.use'); this.api.fx('holy.bell'); return; }
      if (name === 'area.enter' && !(data && data.refused)) this.model.enterArea(this.sc.area?.id ?? null);
      if (name === 'interact' && data && data.kind === 'rest') this.restSpot = { area: this.sc.area?.id ?? null, def: data.spot ?? data };   // CHAPTER
      if (name === 'area.enter' && !(data && data.refused)) { this.dirty = false; if (this.piece >= 2 && this.st.flag('p2_open')) this.placeT = 2.6; }   // STORY2 (11-19): this area has just been built from the flags as they are. (A flag set in the area he left - elise_found under the altar - stayed "to be shown" through the journey, and the village was built a second time right after the two keepers' scene: 「불러오는 중…」)
      if (name === 'area.enter') { const id = this.sc.area?.music; if (id && MUSIC[id] && id !== this.musicId) this.api.music(id); }   // each night has its own tune (GDD 2.4 rule 1); a track the build does not ship is skipped by the audio module
      const trip = name === 'area.enter' && this.pendTravel; if (trip) this.pendTravel = null;   // MAP: set down by the other bell
      if (this.piece >= 2 && (name === 'area.enter' || name === 'hero.respawn')) this._stirred(); if (name === 'hero.respawn') this.stood();
      if (trip && trip === this.sc.area?.id && !(data && data.refused)) { try { this.sc.ch.arrived(); } catch { /* the chapter's rest place */ } this.api.sound('cross.arrive.' + this.sc.area.era); this.api.fx('bell.long'); }
      // PIECE 2: at a crossing the scene feels the section under the hero before the story has heard of the new night (section.enter came first, with the old night's conditions, and never again:
      // the section has the same name in both). The early one is dropped, and the scene says it again on its next tick after area.enter.
      if (this.piece >= 2) { if (name === 'section.enter' && this.st.state.area && this.sc.area && this.sc.area.id !== this.st.state.area) { this._early = true; return; } if (name === 'area.enter' && this._early) { this._early = false; this.sc._secId = ''; } }
      if (this.held !== null) { if (this.held.length < 200) this.held.push([name, data]); }   // PIECE 2
      else try { this.st.story(name, data, this.api); } catch (e) { console.error('[v2g] story failed on', name, e); }
      if (name === 'area.enter' && this.piece >= 4) { this.sc._whens(); this._goalHere(); }   // (the runner knows the new area and its night only now)
      if (trip && trip === this.sc.area?.id && !this.st.busy) this.saveNow('travel');
    };
    this._onHide = () => { if (globalThis.document?.visibilityState === 'hidden') this.saveNow('hidden'); };
    try { globalThis.document?.addEventListener('visibilitychange', this._onHide); } catch { /* no DOM */ }
  }
  release() { try { globalThis.document?.removeEventListener('visibilitychange', this._onHide); } catch { /* no DOM */ } this.grip?.release(); this.waits.length = 0; this.moves.length = 0; this.walk = null; if (this.musicId) { try { audio.stopMusic?.(0.6); } catch { /* no audio */ } this.musicId = null; } }
  /** SCREENS: a card through the cut-glass HUD (hud.card); with the old pad's HUD the same words as a notice. Either way `seen` gets the line (tools read it). */
  _card(kind, o) { this._turn(() => this._card1(kind, o), 1.5); }
  _card1(kind, o) {
    const sc = this.sc, T = this.model.T, text = kind === 'chronicle' ? fill(T.chronicle?.card ?? '{title}', { title: o.title }) : kind === 'item' ? fill(T.bag?.got ?? this.STORY.TEXT?.system?.got ?? '{name}', { name: many(o) }) : String(o.text ?? '');
    if (!text) return; this.dir.card(3);   // (STAGE: the HUD's cards stay on a picture of the story)
    if (sc.hudKind === 'ui' && typeof sc.hud.card === 'function') { this.note('notice', text); try { sc.hud.card(kind, o); } catch (e) { console.warn('[v2g] card:', String(e?.message ?? e)); } }
    else sc._toast(text, kind === 'item' ? 'item' : 'info');
  }
  /** STAGE (chapter 2 only): what the story tells comes one after the other. go = show it; secs = how long it has the place to itself; what is already up is waited for */
  _turn(go, secs) {
    if (this.piece < 2 || !this.st.flag('p2_open')) { go(); return; }
    if (this.tellT > 0) this.waits.push({ t: this.tellT, fn: go }); else { this.tellT = 0; go(); } this.tellT += secs;
  }
  /** PIECE 4: does another foe still fight (who kneels, sleeps or is relieved does not count) */
  others() { const E = this.sc.sim?.enemies; if (E) for (let i = 0; i < E.length; i++) { const e = E[i]; if (e.active && !e.dead && !e.low && e.state !== 'dead' && e.state !== 'given') return true; } return false; }
  /** is the hero's input held by the story (a camera shot, a lockInput step)? */
  // ───── MAP: from one awake bell to another, in the same night (model.js map / travel; docs/v2/UI_API.md 10.6) ─────
  /** the crossing bell of this area the hero stands at (its interact id), or null */
  _bellAt() {
    const sc = this.sc, h = sc.sim?.hero, S = sc.people?.spots; if (!h || !S) return null;
    for (let i = 0; i < S.length; i++) { const q = S[i]; if (q.def.kind !== 'bell' || q.def.event !== 'bell.ring') continue; const dx = q.x - h.x, dz = q.z - h.z, r = q.r + 60; if (dx * dx + dz * dz < r * r) return q.def.id; }
    return null;
  }
  /** why he cannot leave now: 'fight' (an enemy is awake close by) | 'busy' (the story, a load, a crossing, a fall) | null */
  _travelBlock(bell = true) {   // bell false = whatever the queen does with the bell of her hall (index.js autoPause)
    const sc = this.sc, h = sc.sim?.hero;
    if (!sc.ready || !h || h.dead || sc._go || sc.xing || sc.area?.test || this.ended || this.st.busy || this.locks() || (bell && sc.ch.bellHeld())) return 'busy';
    return sc.people.calm ? null : 'fight';
  }
  /** the bell is rung and he is on his way: the scene's own short fade, the area at that bell's spawn. -> false = refused, nothing changed */
  _travel(b) {
    const at = this._bellAt(), from = at === null ? null : this.sc.people.spots.find((q) => q.def.id === at)?.def ?? null;   // PIECE 4: a shut bell carries nobody away, a shut place takes nobody in (rows as at the exits)
    for (const r of [from, b]) if (r !== null && r.shutIf !== undefined && this.sc.shut(r)) { this.sc._says(r); return false; }
    const sc = this.sc, to = (b.area ?? b.place) + '_' + sc.area.era; if (!sc.travelTo(to, b.spawn)) return false;
    this.pendTravel = to; this.note('travel', b.id, to);
    this.api.sound('bell.toll'); this.api.fx('bell.long'); return true;
  }
  // ───── PIECE 2: the ending's card and what comes after it (chapter.js end / stay; DATA_FORMAT 15.4) ─────
  /** from now on the story hears nothing (chapter 1 alone: as it always was, nothing follows its card) */
  hold() { if (this.piece >= 2 && this.held === null) this.held = []; }
  /** the card of this ending has been put away and he stays: what happened meanwhile is told now, in order, then the one event `card.closed { id }` */
  cardClosed(id) {
    const L = this.held; this.held = null; if (this.piece < 2) return;
    for (let i = 0; i < (L?.length ?? 0); i++) { try { this.st.story(L[i][0], L[i][1], this.api); } catch (e) { console.error('[v2g] story failed on', L[i][0], e); } }
    this.story('card.closed', { id });
  }
  /** a group of chapter 2 that a finished sequence has already woken once does not sleep "until the story wakes it" any more: after a fall, a journey or a load in the middle of its
   *  fight it wakes by sight like everybody else (its sequence plays once - the gate of 1697 would have stayed shut for good) */
  _stirred() {
    const E = this.sc.sim?.enemies; if (!E) return; if (this.piece >= 4) this._notYet(E);
    const G = new Set(), scan = (L) => { for (const q of L ?? []) if (q[0] === 'wakeGroup') G.add(q[1]); else if (q[0] === 'if') { scan(q[2]); scan(q[3]); } };
    for (const e of this.STORY.EVENTS) if ((e.id.startsWith('ev4_') || e.id.startsWith('ev6_')) && this.st.isDone(e.id)) scan(e.steps);
    const free = this.piece < 4 || this.st.flag('p4_bran_free'), gone = (b) => this.sc.homes.has(b) || this.STORY.EVENTS.some((e) => e.on === 'play.backToPost' && e.match?.id === b && this.st.isDone(e.id));   // PIECE 4: a brother who went back to his post sleeps standing until somebody can relieve him
    for (let i = 0; i < E.length; i++) if (!E[i].active && E[i].wakeBy === 'trigger' && G.has(E[i].group) && (free || E[i].brother === undefined || !gone(E[i].brother))) E[i].wakeBy = null;
  }
  /** PIECE 4: a group in the yard manner (spawns[].yard) which only a sequence of chapter 5 wakes, and that sequence may not come yet (its `if` does not hold, and it never ran): it is not there - not drawn, no wall, struck by nothing,
   *  and nobody wakes it by coming near. (the smith's three waves of 1697 woke in the room of the clasp and played the end of the chain an hour too soon.) They are there as soon as the conditions hold (index.js asks once a second while one is away), or the story wakes them */
  _notYet(E) {
    const rows = (g, L) => L.some((q) => (q[0] === 'wakeGroup' && q[1] === g) || (q[0] === 'if' && (rows(g, q[2] ?? []) || rows(g, q[3] ?? [])))), seen = new Map(); this.earlyN = 0;
    for (const e of E) {
      if (!e.yard || e.group == null || e.active || e.dead) continue;
      if (!seen.has(e.group)) { const R = this.STORY.EVENTS.filter((v) => v.id.startsWith('ev6_') && rows(e.group, v.steps)); seen.set(e.group, R.length > 0 && !R.some((v) => this.st.isDone(v.id) || this.st.test(v.if ?? [], v.any ?? null))); }
      if (seen.get(e.group)) { this.earlyN++; e.early = true; e.wakeBy = 'trigger'; if (!(e.sp?.wave > 0)) { e.hid = true; e.solid = false; } } else if (e.early === true) this._here(e);
    }
  }
  _here(e) { e.early = false; e.wakeBy = e.sp?.wake ?? null; if (!(e.sp?.wave > 0)) { e.hid = false; e.solid = true; } }
  /** what the hunter has grown to, from the flags: { temper, resoMax } (ENGINE hands it to the rules after every new Sim) · who answers the call and who is played: { caller, level, hero } */
  growth() { return this.st.growth(); }
  called() { const s = this.st.state; return { caller: s.caller, level: s.callLv, hero: s.hero }; }
  /** `until: 'play.light:mirror'` = the event play.light whose data.kind is mirror; without the colon the event alone */
  _until(name, d) { const u = this.les.until, i = u.indexOf(':'); if (i < 0 ? name === u : name === u.slice(0, i) && d?.kind === u.slice(i + 1)) { this.les.on = false; this.sc.hud.lessonDone?.(this.les.id); } }
  locks() { return this.shotLock || this.inputLock || (this.grip !== null && this.grip.st !== null); }
  note(kind, a, b) { const S = this.seen; if (S.length < 4000) S.push([kind, a ?? '', b ?? '']); }
  flag(name) { return this.st.flag(name); }
  /** PIECE 4: how many strokes the hammer in the deep makes: 7 less one for each brother who has gone, 0 once the captain has laid it down (SOUND: feel/anvil.js asks) */
  strokes() { if (this.piece < 4 || this.st.isDone('ev6_captain')) return 0; let n = 7; for (let i = 0; i < SENT4.length; i++) if (this.st.flag(SENT4[i])) n--; return n; }
  /** every world flag as the story has it now -> the scene's area flags (no rebuild here) */
  worldFlags() { const o = {}, f = this.st.state.flags; for (const n of this.world) o[n] = !!f[n]; return o; }
  /** does this talk key say anything (a dialogue set or a sequence listening to it)? Otherwise the person keeps the neutral line. */
  hasTalk(key) { if (!key) return false; if (this.STORY.DIALOGS?.[key]) return true; for (const e of this.STORY.EVENTS ?? []) if (e.on === 'talk' && e.match?.talk === key) return true; return false; }
  /** does any sequence listen to this event with this data (conditions aside)? When none does, the scene says its own short line. */
  hears(name, d) {
    for (const e of this.STORY.EVENTS ?? []) {
      if (e.on !== name) continue; let ok = true;
      for (const k in e.match ?? {}) { let v = d; for (const q of k.split('.')) v = v == null ? undefined : v[q]; if (v !== e.match[k]) { ok = false; break; } }
      if (ok) return true;
    }
    return false;
  }
  /** a saved game -> the story state; returns where the hero stands: { area, spawn, pos | null, hp | null, reso } (null: nothing usable) */
  restore(o) {
    try { this.st.load(o.story); } catch (e) { console.error('[v2g] story load failed', e); try { this.st.reset(); } catch { /* runner */ } return null; }
    const s = this.st.state; if (!s.area) return null;
    // STORY-VERIFY (11-19): a save of an earlier build (APK 11 / 12) in the queen's stretches keeps the objective id that build had set there, and the texts have moved on -
    // it read 「석관 방 종으로 건너 여왕에게」 in the middle of her first act, 「방 안 종에서 쫓아 건넌다」 facing her in 1697, 「무릎 꿇리고…」 in the hall she had left. The stretch decides.
    try { const f = s.flags ?? {}, o = s.objective; if (!f.queen_sent) { if (o === 'face_queen' && this.st.isDone('ev_boss_intro') && !f.queen_fled) s.objective = 'fight_queen'; else if (o === 'chase_queen' && f.queen_fled && !f.queen_driven && s.area === 'ossuary_past' && this.st.isDone('ev_boss_past')) s.objective = 'drive_queen'; else if (o === 'send_queen' && f.queen_driven && s.area === 'ossuary_past' && !this.st.isDone('ev_boss_back')) s.objective = 'back_queen'; } } catch { /* an older runner */ }   // (ev_boss_back not done: the way back sets send_queen again; once it is done the line is this build's own)
    // MAP: the row 「이름 없는 무덤 둘」 is written at the ossuary's door since 12-23 (dialogs_now.js); a save from beyond that door gets it here, in its place (after the road bell: the ending's book opens at the last entry)
    try { const f = s.flags ?? {}, C = s.chronicle; if (f.ossuary_open && f.carved_a && f.carved_b && C.indexOf('nameless_graves') < 0) { const i = C.indexOf('road_bell'); C.splice(i < 0 ? C.length : i + 1, 0, 'nameless_graves'); } } catch { /* an older runner */ }
    this.pt = Number.isFinite(o.pt) && o.pt >= 0 ? o.pt : null;
    this.objective = this.st.objectiveText?.() ?? ''; this.moon = s.moon; this.candleBonus = Math.max(0, (s.candles | 0) - 3);
    if (s.moon > 0 && this.sc.state) this.sc.state.moon = { phase: Math.max(0, Math.min(1, (s.moon | 0) / 7)) };   // MAP: the HUD's moon after a load (only the story's step used to set it)
    this.model.load(o.scr ?? null);   // SCREENS: which entries have been on screen, the book chip, the draughts, the guide candle (a save of an earlier build has none)
    const same = o.area === s.area && o.pos && Number.isFinite(o.pos.x) && Number.isFinite(o.pos.z);   // otherwise the save was cut in the middle of an area change: the story's area and spawn decide
    // STORY (11-19): has the story ended in this save (a finished sequence with an `end` step) while its card was never dismissed? Then the card comes up again after the
    // load (chapter.js pend). `why: 'end'` is the save the card's own way out wrote in builds that did not keep `ch.card` yet.
    let end = null;
    let ch = o.ch && typeof o.ch === 'object' ? o.ch : null;
    if (this.piece >= 2) { const r = this._endOf(o); end = r.end; if (r.r1 && !(ch && ch.card)) ch = { ...ch, card: true }; }   // PIECE 2: endings by their id, the last one decides (sheet 11.1)
    else if (o.why !== 'end' && !(o.ch && o.ch.card)) { const has = (L) => { for (const q of L ?? []) { if (!Array.isArray(q)) continue; if (q[0] === 'end') return String(q[1] ?? 'end'); if (q[0] === 'if') { const r = has(q[2]) ?? has(q[3]); if (r) return r; } } return null; }; for (const e of this.STORY.EVENTS ?? []) { if (!this.st.isDone(e.id)) continue; const r = has(e.steps); if (r) { end = r; break; } } }
    return { area: s.area, spawn: s.spawn ?? null, pos: same ? { x: o.pos.x, z: o.pos.z, y: Number.isFinite(o.pos.y) ? o.pos.y : undefined, face: Array.isArray(o.pos.face) ? o.pos.face : undefined } : null,
      hp: Number.isFinite(o.hp) && o.hp > 0 ? o.hp : null, reso: Number.isFinite(o.reso) ? o.reso : 0, ...(Number.isFinite(o.moon) ? { moon: o.moon } : null), nights: o.nights && typeof o.nights === 'object' ? o.nights : null,
      coins: Number.isFinite(o.coins) && o.coins > 0 ? Math.floor(o.coins) : 0, broken: same && Array.isArray(o.broken) ? o.broken : null,
      ch: ch ? (end ? { ...ch, end } : ch) : end ? { end } : null };   // CHAPTER: the last rest spot, the last bell, the queen's health (chapter.js; an old save has none)   // BREAK: the coin count (an old save without it reads 0) and what was broken in the saved area
  }
  /** PIECE 2: which ending's card is still owed: { end: id | null, r1: the card of chapter 1 has been put away }. The LAST finished sequence with an `end` step decides; its card is
   *  owed when ch.cards does not name it. Older saves: `ch.card: true`, or the save the card's own way out wrote (`why: 'end'`), or chapter 4 begun = r1 was put away. */
  _endOf(o) {
    const has = (L) => { for (const q of L ?? []) { if (!Array.isArray(q)) continue; if (q[0] === 'end') return String(q[1] ?? 'end'); if (q[0] === 'if') { const r = has(q[2]) ?? has(q[3]); if (r) return r; } } return null; };
    const c = o.ch?.cards ?? null, r1 = !!(o.ch?.card || c?.r1 || (o.why === 'end' && !c) || this.st.isDone('ev4_open')), E = this.STORY.EVENTS ?? [];
    for (let i = E.length - 1; i >= 0; i--) { if (!this.st.isDone(E[i].id)) continue; const id = has(E[i].steps); if (id) return { end: id === 'r1' ? (r1 ? null : id) : c?.[id] ? null : id, r1: r1 || id !== 'r1' }; }
    return { end: null, r1: false };
  }
  /** new game: forget everything (the scene clears its own memory and the stored save) */
  reset() { this.pt = 0; this.grip?.release(); this.sc.duo.go = null; this.dir.drop(); this.dir.forget(); try { this.st.reset(); } catch (e) { console.error('[v2g] story reset failed', e); } this.model.reset(); this.objective = ''; this.pillOn = false; this.les.on = false; this.waits.length = 0; this.moves.length = 0; this.walk = null; this.shot = null; this.shotT = 0; this.shotDone = null; this.shotLock = false; this.inputLock = false; this.restSpot = null; this.dirty = false; this.ended = null; this.held = null; this.moon = null; this.candleBonus = 0; this.lastSave = null; }
  // ───────── save ─────────
  /** the save object for the state as it is (storyObj = st.save(): the copy from before a running sequence) */
  compose(storyObj) {
    const sc = this.sc, h = sc.sim?.hero, a = sc.area;
    const o = { v: SAVE_V, t: Date.now(), story: storyObj, area: a?.id ?? storyObj.area ?? null, era: a?.era ?? storyObj.era ?? 'now', spawn: storyObj.spawn ?? null, pos: null, hp: null, reso: 0, nights: sc.nightsOut?.() ?? {}, coins: sc.brk?.coins ?? 0, broken: sc.brk && sc.ready && a && !a.test && sc.brk.brokenArea === a.id ? sc.brk.brokenOut() : [], ch: sc.ch ? sc.ch.out() : null, scr: this.model.out() };   // BREAK: coins + the breakables broken in this area (they stand again on a new arrival)
    if (this.pt !== null) o.pt = Math.round(this.pt);   // TITLE
    if (h && sc.ready && a && !a.test) {
      const ok = h.onGround && !h.dead, p = ok ? h : h.safe ?? h;
      if (Number.isFinite(p.x) && Number.isFinite(p.z)) o.pos = { x: Math.round(p.x), z: Math.round(p.z), y: Math.round(p.y ?? 0), face: [h.dirX ?? 1, h.dirZ ?? 0] };
      o.hp = h.dead || !(h.hp > 0) ? null : Math.round(h.hp); o.reso = (sc.heroId === 'bran' ? sc._gauge(h) : sc.heroId !== 'kael' ? sc.sim.duo.reso : h.reso) ?? 0; { const m = sc.duo.moon(); if (m !== undefined) o.moon = m; }   // PIECE 4: (his rays; the hunter's moon beside them)
      const U = sc.sim.U; if (U && U.on && (!U.slam || U.n === 0) && sc.heroId === 'kael') o.reso = Math.min(h.resoMax ?? 3, o.reso + U.paid);   // ULT: written in the middle of a great blow that has not fallen yet (the enemies of this save stand), or that fell on nobody (the moon comes back at its end): the moon is in it too
      { const R = sc.sim.bran; if (R && sc.heroId === 'bran' && h.act === 'oath' && (!R.hammer || !R.won)) o.reso = Math.max(o.reso, R.paid); }   // PIECE 4: the same for Bran's (AUDIT 5): the seven have not struck yet, the foes of this save stand, so his rays are in it
    }
    return o;
  }
  saveNow(why) {
    const sc = this.sc; if (!sc.area || sc.area.test || this.ended) return false;
    let s = null; try { s = this.st.save(); } catch (e) { console.error('[v2g] story save failed', e); return false; }
    if (!s || !s.area) return false;   // nothing has happened yet
    const o = this.compose(s); o.why = why ?? '';
    if (o.area !== s.area) {   // a sequence is in the middle of an area change: the story's own area and spawn decide
      o.pos = null;
    }
    if (o.pos === null) {   // (also while the old area is being let go: nobody stands anywhere)
      const w = this.was;
      if (this.st.busy && w !== null && w.id === s.area) { o.area = s.area; o.era = s.era ?? o.era; o.broken = []; o.pos = { x: Math.round(w.x), z: Math.round(w.z), y: Math.round(w.y), face: [w.fx, w.fz] }; }   // PIECE 2: the save is from before the sequence, which plays again only where it began (the anchor: he stood at the convent's gate, seven rooms away from it)
    }
    this.lastSave = o; this.saves++;
    return writeSave(o);
  }
  // ───────── per tick ─────────
  /** PIECE 2: while a sequence runs: where he stands, for a save that is written after its last step has already left the area */
  _where() { const sc = this.sc, h = sc.sim?.hero, id = this.st.state.area; if (!h || !sc.ready || sc.area?.id !== id || h.dead || !h.onGround) return; const w = this.was ?? (this.was = { id: null, x: 0.5, z: 0.5, y: 0.5, fx: 0.5, fz: 0.5 }); w.id = id; w.x = h.x; w.z = h.z; w.y = h.y; w.fx = h.dirX ?? 1; w.fz = h.dirZ ?? 0; }
  /** who knelt at her own place and is sent elsewhere stands there (Sera came from the wounded man in the square and spoke at the bell on her knees). -> true = she got up */
  _rise(p, x, z) { if (p.pose !== 'kneel' || Math.abs(x - p.def.x) + Math.abs(z - p.def.z) < 40 || !p.a3.asset.clips.idle) return false; p.pose = 'idle'; p.turns = true; if (!p.vis) { p.a3.anim.play('idle', { fade: 0, restart: true }); p.a3.anim.update(0.001); } return true; }
  /** the lesson of a control (12-23): what a button does stays on the screen until it could be read and was done once; a display without lessons shows the old short notice */
  teach(text, o) {
    const sc = this.sc, h = sc.sim?.hero, L = this.les; if (!sc.hud.lesson) { if (o.id !== 'lock') sc._toast(text, 'info'); return; }   // (the old pad has no button for the next foe)
    if (o.id === 'echo' || o.id === 'call') this.model.first[o.id] = true;   // (the story has told him: nothing more at the first use)
    this.note('notice', text); sc.hud.lesson(text, o); L.id = o.id; L.a = o.action; L.until = o.until ?? null; L.on = !!o.action || o.id === 'move' || L.until !== null;   /* (a line that is only read waits for nothing: it held the lesson of the great blow back until the story's next prompt) */ L.x = h?.x ?? 0; L.z = h?.z ?? 0;
  }
  /** MEND 3: a lesson that has lost its sense: gone at once, shown or waiting behind a talk (the bell of the knell stood on the screen for three more seconds when she had long been sent) */
  unteach(id) { const L = this.les; if (id === undefined || L.id === id) L.on = false; this.sc.hud.lessonDrop?.(id); }
  /** PIECE 4: a goal that names the way into the other night is done when he stands there: the smith is the goal then, and the bell again when he rings himself home (he was told to do what he had just done) */
  _goalHere() {
    const s = this.st.state, o = s.objective, past = this.sc.area?.era === 'past', f = (k) => this.st.flag(k); let n = o;
    if (past) { if (o === 'chain_to_past' || (o === 'gate_to_past' && f('p4_seat_stone'))) n = 'to_smith_past'; } else if (o === 'to_smith_past') n = f('p4_bern_sent') ? 'chain_to_past' : 'gate_to_past';
    if (n !== o) { s.objective = n; this.objective = this.st.objectiveText?.() ?? this.objective; }
  }
  /** MEND 3: she stands again (left alone on her knees too long), or he fell while she knelt: the goal is the fight's once more, the lesson of the knell and the bell's picture go */
  stood() { const id = this.les.id, s = this.st.state; if (id === 'knell' || id === 'bride_knell') { this.unteach(id); this.pillOn = false; } if (s.objective === 'send_bride') { s.objective = 'face_bride'; this.objective = this.st.objectiveText?.() ?? this.objective; } }
  _lessonTick() {
    const sc = this.sc, L = this.les, h = sc.sim?.hero; if (L.until !== null) return;   // (PIECE 2: the press alone does not teach it - see _until)
    if (!h || this.locks() || sc.hud.modal) return;
    if (L.a ? (LONG[L.id] ? sc.game.input.heldFor(L.a) > 0.3 : sc.game.input.pressed(L.a)) : L.id === 'move' && Math.hypot(h.x - L.x, h.z - L.z) > 140) { L.on = false; sc.hud.lessonDone?.(L.id); }
  }
  /** ULT: the first time in a game that the moon is full while an enemy is awake: the lesson of the great blow, once (model.burst, kept in save.scr). It waits for a quiet moment: no talk, no cut, no other lesson. An old save has never seen it */
  _burstTick() {
    const sc = this.sc, s = sc.state, M = this.model, h = sc.sim?.hero; if (M.burst || sc.heroId !== 'kael' || !s.pad.burst.full || !(s.left > 0 || s.boss !== null) || !h || h.dead || h.act === 'ult' || sc.hud.lessonOn?.() || this.st.busy || this.locks() || sc.hud.modal || s.cross || !sc.ready) return;
    const p = this.STORY.TEXT?.prompts?.burst; M.burst = true; if (p) this.teach(p.tip, { id: 'burst', label: p.label, action: p.action, until: 'ult' });
  }
  /** 12-24: what a player has to know the moment it happens, one or two short sentences: he rings the short bell or calls her light for the first time in a game, long before the story comes to teach it (the bell 36 minutes in); a blow that no guard
   *  stops is wound up beside him; he loses his first health; he is low, whole jars stand near and he has never taken a red piece (jars); he takes his first red piece, his first blue drop.
   *  Once each (model.first, kept in save.scr; an old save is told once as well). Not over another lesson: then at the next use */
  firstUse(id) {
    const M = this.model, hud = this.sc.hud, p = this.STORY.TEXT?.first?.[id]; if (!p || M.first[id] || this.sc.heroId !== 'kael' || !hud.lesson || this.st.busy || this.locks() || hud.modal || hud.lessonOn?.()) return;
    M.first[id] = true; if (id === 'heal') M.first.jars = true; this.note('notice', p.tip); const did = id === 'echo' || id === 'call'; hud.lesson(p.tip, { id: 'first.' + id, label: p.label, action: p.action, told: !did }); if (did) hud.lessonDone('first.' + id);   // (the mark of a thing done only for what he has just done)
  }
  /** he has been struck: the first wound of a game says what the candles are; later, when he is low and has never taken a red piece, the whole jars near him are named */
  wounded() {
    const F = this.model.first, S = this.sc.sim, h = S?.hero; if (!h || h.dead) return; if (!F.hurt) { for (let i = 0; i < S.enemies.length; i++) { const e = S.enemies[i]; if (e.active && !e.dead && e.def?.boss) return; } this.firstUse('hurt'); return; }   // (not in the middle of a boss)
    if (F.jars || F.heal || h.hp > h.hpMax * 0.45) return; const L = S.breakables ?? []; for (let i = 0; i < L.length; i++) { const b = L[i], dx = b.x - h.x, dz = b.z - h.z; if (!b.broken && dx * dx + dz * dz < 270400) { this.firstUse('jars'); return; } }
  }
  /** a lesson of the story once more (the second bind of the bride's fight, after a fall: the sequence plays once) */
  remind(id) { const p = this.STORY.TEXT?.prompts?.[id]; if (p) this.teach(p.tip, { id, action: p.action ?? null, label: p.label ?? '', until: p.until ?? null }); }
  /** ULT: he has used it: the lesson goes at once, it does not lie over the blow; a player who found it by himself needs none */
  ultUsed() { this.model.burst = true; if (this.les.on && this.les.id === 'burst') this.les.on = false; this.sc.hud.lessonDone?.('burst', true); }
  /** PIECE 4 (sheet: 'she steps out of the light when called'): the first fog has opened and Sera speaks: for these words she stands in her light, a step before the hunter (people.js: p.visit = there only while the talk is open) */
  seraComes() {
    const sc = this.sc, h = sc.sim?.hero, p = sc.people?.byId('sera'); if (!p || p.on || !h || h.dead || sc.area?.id !== 'west_now' || this.st.busy || this.st.isDone('ev6_fog')) return;
    for (const r of [96, 80, 116]) for (const a of [12, 168, 30, 150, 50, 130, -15, 195]) {   // (beside him, a little deeper in the picture)
      const x = h.x + Math.cos(a * 0.01745) * r, z = h.z + Math.sin(a * 0.01745) * r; if (!this.dir._stand(h, x, z, { y: h.y, p })) continue;
      p.y = h.y; this._place(p, x, z); p.a3.dx = p.hx = (h.x - x) / r; p.a3.dz = p.hz = (h.z - z) / r; p.look = null; p.put = p.visit = p.on = true; p.fresh = false; return;
    }
  }
  /** PIECE 4: a picture has set the hunter somewhere else in one step (stagecam.js mark): if a stair higher than 30 px over his old feet is there he stood inside it and fell for ever (Markus's relief, in the corridor) */
  _feet() {
    const h = this.sc.sim?.hero, W = this.sc.W; if (!h || !W) return; const dx = h.x - this.feetX, dz = h.z - this.feetZ; this.feetX = h.x; this.feetZ = h.z;
    if (dx * dx + dz * dz < 1600) return; const M = this.sc.sim.mv; if (M) for (let i = 0; i < M.flames.length; i++) M.flames[i].t = 0;   // (set down beside or in a fire: it begins with its pause, as after a fall)
    if (Number.isFinite(groundAt(W, h.x, h.z, h.y + 30))) return;
    const g = groundAt(W, h.x, h.z, h.y + 90); if (!Number.isFinite(g)) return;
    h.y = h._py = g; h.vy = 0; h.onGround = true; if (h.safe) { h.safe.x = h.x; h.safe.y = g; h.safe.z = h.z; } this.sc.visY = this.sc.visYP = g;
  }
  tick(dt) {
    if (this.piece >= 2 && this.st.busy) this._where();
    if (this.pt !== null) this.pt += dt;   // TITLE: play time (the scene does not call this while it is paused or loading)
    { const h = this.sc.sim?.hero; if (h) h.draughts = this.model.dr; }   // SCREENS: the draughts the rules may use (a new Sim after every crossing, journey and load starts with none - like the silver)
    if (this.nightT > 0) this.nightT -= dt; if (this.tellT > 0) this.tellT -= dt; if (this.placeT > 0) this.placeT -= dt;
    const W = this.waits;
    for (let i = W.length - 1; i >= 0; i--) { const w = W[i]; if (w.tap !== undefined && (w.tap += dt) > 0.8 && (input.pointer.tapped || input.pressed('attack') || input.pressed('confirm'))) w.t = 0; if ((w.t -= dt) > 0) continue; W.splice(i, 1); try { w.fn(); } catch (e) { console.error('[v2g] story wait', e); } }
    this.grip?.tick(dt); if (this.shot && this.shotT > 0 && (this.shotT -= dt) <= 0) this._shotEnd();
    if (this.piece >= 4 && (this.anewT -= dt) <= 0) { this.anewT = 0.5; this._chainAnew(); const S = this.sc.sim; if (S) S.restK = this.sc.area?.id === 'west_now' && this.st.isDone('ev6_road_dead') && !this.st.isDone('ev6_road_clear') ? 0.5 : 1; }   // (row 86: both callers rest half as long in the fight before the village)
    if (this.pillOn && (this.pillT -= dt) <= 0) this.pillOn = false;
    if (this.les.on) this._lessonTick(); if (!this.model.burst) this._burstTick();
    if (this.dirty && !this.ended && !this.st.busy && !this.sc._go && !this.sc.xing && !this.sc.hud.modal && this.sc.ready) { this.dirty = false; this.sc.rebuildArea(); }   // a flag this area is built from changed: show it once the scene is over (STORY2: never between the story's end step and its card - the next load shows it)
    const M = this.moves, sc = this.sc;
    this.dir.tick(dt); if (this.piece >= 4) this._feet();   // STAGE
    if (this.walk !== null) this._walkTick(this.walk, dt);   // STORY2: the hero's walk to a mark
    for (let i = M.length - 1; i >= 0; i--) {
      const m = M[i], p = m.p, dx = m.x - p.x, dz = m.z - p.z, d = Math.sqrt(dx * dx + dz * dz), st = (m.v ?? 130) * dt;
      if (d <= st || (m.t += dt) > 20 || sc.people.list.indexOf(p) < 0) {
        if (sc.people.list.indexOf(p) >= 0) { this._place(p, m.x, m.z); if (m.clip0) p.clip = m.clip0; }
        M.splice(i, 1); try { m.done?.(); } catch (e) { console.error('[v2g] story move', e); }
      } else { this._place(p, p.x + dx / d * st, p.z + dz / d * st); p.a3.dx = dx / d; p.a3.dz = dz / d; p.hx = dx / d; p.hz = dz / d; }
    }
  }
  /** PIECE 4 (sheet 10.4): the chain is cut in one go or not at all. Until p4_chain_cut stands a load or a fall leads back to the beginning of the room and its three waves: he steps into the furnace again and they come, without a word */
  _chainAnew() {
    const sc = this.sc, q = sc.sim?.mv?.smith; if (sc._secId === 'furnace' && !this.st.busy && sc.ready && !sc.hud.modal && !sc.sim.hero.dead && sc.area?.era === 'past' && this.st.isDone('ev6_anchor_past') && !this.st.isDone('ev6_answer')) { let up = false; for (const e of sc.sim.enemies) if (e.group === 'door_dead' && e.active && !e.dead) { up = true; break; } if (!up) sc.wakeGroup('door_dead'); }   // (the same at the door: opened again in the middle of that fight, the dead stood idle in the arch until he walked up to them)
    if (!q || q.state !== 'off' || sc._secId !== 'furnace' || this.st.busy || sc.sim.hero.dead || !sc.ready || sc.hud.modal || !this.st.isDone('ev6_chain_talk') || this.flag('p4_chain_cut')) return;
    sc.wakeGroup(q.group);
  }
  _place(p, x, z) {
    const b = p.box; if (b) { const r = (b.x1 - b.x0) / 2; b.x0 = x - r; b.x1 = x + r; b.z0 = z - r; b.z1 = z + r; } p.x = x; p.z = z;
    const W = this.sc.W; if (W) { const gy = groundAt(W, x, z, p.y + 40); if (Number.isFinite(gy)) p.y = gy; }   // STORY2: her feet follow the floor (a walk up the church stairs)
  }
  /** STORY2: the bell answers dull (a crossing the queen does not allow): the dull toll, its grey puff at the bell the hero stands at, the notice */
  _dull() {
    const sc = this.sc, h = sc.sim?.hero, S = sc.people.spots; let x = h?.x ?? 0, y = h?.y ?? 0, z = h?.z ?? 0, best = 1e12;
    if (h) for (let i = 0; i < S.length; i++) { const q = S[i]; if (q.def.kind !== 'bell') continue; const dx = q.x - h.x, dz = q.z - h.z, d = dx * dx + dz * dz; if (d < best) { best = d; x = q.x; y = q.y; z = q.z; } }
    this.api.sound('cross.dull'); this.api.fx('cross.dull', { x, y, z, dx: -1, dz: 0, pow: 1 });
    sc._toast(this.STORY.TEXT?.system?.dull ?? '', 'warn');
  }
  // ───────── STORY2: the hero on a mark (api.moveHero) ─────────
  /** one tick of the walk: the stick the scene hands to the rules this tick (w.mx, w.mz) - the rules walk him: collision, steps, sound */
  _walkTick(w, dt) {
    const sc = this.sc, h = sc.sim?.hero; w.mx = 0; w.mz = 0;
    if (!h || h.dead || !sc.ready) { this._walkEnd(false); return; }
    const ex = w.x - h.x, ez = w.z - h.z, de = Math.sqrt(ex * ex + ez * ez);
    if (w.at > 0) { if ((w.at += dt) > 0.3) this._walkEnd(false); return; }   // on the mark: he comes to rest and turns, then the story goes on
    if (de <= 8) { w.at = dt; this._look(w); return; }
    if ((w.t += dt) > w.cap) { this._walkEnd(true); return; }                 // the time is up (a way he could not find or finish): he is set on the mark
    // the way: straight when nothing stands between (w.path null), else the corners of the way round (_route) one after the other
    const P = w.path; let tx = w.x, tz = w.z, last = true;
    if (P !== null && w.pi < P.length - 1) { tx = P[w.pi][0]; tz = P[w.pi][1]; last = false; const qx = tx - h.x, qz = tz - h.z; if (qx * qx + qz * qz < 144) { w.pi++; w.best = 1e9; tx = P[w.pi][0]; tz = P[w.pi][1]; last = w.pi >= P.length - 1; } }
    const dx = tx - h.x, dz = tz - h.z, d = Math.sqrt(dx * dx + dz * dz) || 1;
    // when he stops getting nearer all the same (something the way did not know of) he steps sideways for a moment - one way round, then the other
    if (d < w.best - 2) { w.best = d; w.stuck = 0; } else if ((w.stuck += dt) > 0.25 && w.sideT <= 0) { w.side = w.side > 0 ? -1 : 1; w.sideT = 0.4 + 0.2 * w.turns++; w.stuck = 0; }
    let ux = dx / d, uz = dz / d;
    if (w.sideT > 0) { const sx = -uz * w.side, sz = ux * w.side; ux = sx * 0.94 + ux * 0.34; uz = sz * 0.94 + uz * 0.34; if ((w.sideT -= dt) <= 0) w.best = 1e9; }
    const m = !last || de > 80 ? 0.66 : Math.max(0.3, 0.66 * de / 80);        // a walk, slower over the last steps (the rules' own stick: 0.15 is their dead zone, 1 a run)
    w.mx = ux * m; w.mz = uz * m;
  }
  /** a way round what stands between him and the mark (the bell's frame, a person): a coarse grid over the floor he stands on (20 px), breadth first, then every corner he
   *  can cut is cut. -> [[x, z], …] ending on the mark, or null = the straight way is free (or no way was found: he walks straight and the time cap sets him there) */
  _route(h, tx, tz) {
    const W = this.sc.W; if (!W) return null;
    const R = 17, C = 20, x0 = Math.min(h.x, tx) - 260, z0 = Math.min(h.z, tz) - 260, nx = Math.ceil((Math.abs(h.x - tx) + 520) / C), nz = Math.ceil((Math.abs(h.z - tz) + 520) / C);
    if (nx * nz > 8000) return null;
    const B = [], WB = W.boxes;
    for (let i = 0; i < WB.length; i++) { const b = WB[i]; if (b.solid && !b.walk && b.x1 > x0 - R && b.x0 < x0 + nx * C + R && b.z1 > z0 - R && b.z0 < z0 + nz * C + R && h.y + 50 > b.y0 && h.y + 10 < b.y1) B.push(b); }
    const free = (x, z) => { const gy = groundAt(W, x, z, h.y + 30); if (!Number.isFinite(gy) || Math.abs(gy - h.y) > 30) return false; for (let i = 0; i < B.length; i++) { const b = B[i]; if (x > b.x0 - R && x < b.x1 + R && z > b.z0 - R && z < b.z1 + R) return false; } return true; };
    const clear = (ax, az, bx, bz) => { const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 8)); for (let i = 1; i <= n; i++) if (!free(ax + (bx - ax) * i / n, az + (bz - az) * i / n)) return false; return true; };
    if (clear(h.x, h.z, tx, tz)) return null;
    const ci = (x) => Math.max(0, Math.min(nx - 1, Math.round((x - x0) / C))), cj = (z) => Math.max(0, Math.min(nz - 1, Math.round((z - z0) / C)));
    const s = ci(h.x) + cj(h.z) * nx, e = ci(tx) + cj(tz) * nx, from = new Int32Array(nx * nz).fill(-1), Q = [s], DI = [1, -1, 0, 0, 1, 1, -1, -1], DJ = [0, 0, 1, -1, 1, -1, 1, -1]; from[s] = s;
    for (let qi = 0; qi < Q.length && from[e] < 0; qi++) {
      const c = Q[qi], i = c % nx, j = (c - i) / nx;
      for (let k = 0; k < 8; k++) {
        const a = i + DI[k], b = j + DJ[k]; if (a < 0 || b < 0 || a >= nx || b >= nz) continue;
        const n = a + b * nx; if (from[n] >= 0) continue;
        if (n !== e && !free(x0 + a * C, z0 + b * C)) continue;
        if (k > 3 && (!free(x0 + a * C, z0 + j * C) || !free(x0 + i * C, z0 + b * C))) continue;   // no cutting through a corner
        from[n] = c; Q.push(n);
      }
    }
    if (from[e] < 0) return null;
    const P = [[tx, tz]]; for (let c = from[e]; c !== s; c = from[c]) P.push([x0 + (c % nx) * C, z0 + Math.floor(c / nx) * C]); P.reverse();
    const out = []; let ax = h.x, az = h.z, i = 0;
    while (i < P.length) { let j = P.length - 1; while (j > i && !clear(ax, az, P[j][0], P[j][1])) j--; out.push(P[j]); ax = P[j][0]; az = P[j][1]; i = j + 1; }
    return out;
  }
  /** where he looks on the mark (set as a spawn's `face` is: the rules' facing; the body turns there by the scene's own turn rule) */
  _look(w) {
    const sc = this.sc, h = sc.sim?.hero, f = w.face; if (!h || f == null) return;
    const q = typeof f === 'string' ? sc.people.byId(f) ?? this._spot(f) : this._spot(f); if (!q) return;
    const lx = q.x - h.x, lz = q.z - h.z, l = Math.sqrt(lx * lx + lz * lz); if (l < 4) return;
    h.dirX = lx / l; h.dirZ = lz / l; if (h.facing !== undefined && Math.abs(h.dirX) > 0.25) h.facing = h.dirX < 0 ? -1 : 1;
  }
  /** the walk is over. place = he did not get there: he is set on the mark, or on the nearest free spot beside it (the scene's own way of standing him somewhere) */
  _walkEnd(place) {
    const w = this.walk, sc = this.sc; if (!w) return; this.walk = null;
    const h = sc.sim?.hero;
    if (place && h && !h.dead && sc.ready) {
      let at = null;
      for (let r = 0; r <= 96 && !at; r += 24) for (let k = 0; k < (r ? 8 : 1) && !at; k++) { const a = k * Math.PI / 4, q = { x: w.x + Math.cos(a) * r, z: w.z + Math.sin(a) * r, y: h.y }; if (sc._spotOk(q)) at = q; }
      if (at) { sc._enterAt(null, at); this.note('placed', Math.round(at.x) + ', ' + Math.round(at.z)); }
      this._look(w);
    }
    const d = w.done; if (d) { try { d(); } catch (e) { console.error('[v2g] story moveHero', e); } }
  }
  _shotEnd() { const d = this.shotDone; this.shotDone = null; this.shotT = 0; this.shotLock = false; if (d) { try { d(); } catch (e) { console.error('[v2g] story camera', e); } } }
  /** where a step points: a spawn name, an interact or actor id, or [x, z] */
  _spot(at) {
    const a = this.sc.area; if (!a) return null;
    if (Array.isArray(at) && Number.isFinite(at[0]) && Number.isFinite(at[1])) return { x: at[0], z: at[1] };
    if (typeof at !== 'string') return null;
    const sp = a.spawns?.[at]; if (sp) return sp;
    for (const s of a.interact) if (s.id === at) return s;
    for (const s of a.actors) if (s.id === at) return s;
    return null;
  }
  // ───────── the api of DATA_FORMAT 5 ─────────
  _api() {
    const H = this, sc = this.sc;
    return {
      // the runner prefers scene.hud.toast over api.toast (DATA_FORMAT 5): it gets a small face of the scene whose notice goes through the scene (so `seen` has it)
      scene: { get area() { return sc.area; }, hud: { toast(text, o) { if (o && o.kind === 'tip') { H.teach(text, o); return; } H._turn(() => sc._toast(text, typeof o === 'string' ? o : o?.kind), 2); } } }, get sim() { return sc.sim; },
      showDialog(d) {
        H.note('line', d.speaker || (d.who === 'sign' ? '(글씨)' : '(해설)'), d.text);
        if (d.choices) H.note('choice', d.choices.join(' / '));
        // SCREENS (11-19): the built-in box of the old pad asks on the same two cards (src/v2/ui/choice.js extends that HUD once). It used to take the first choice unasked.
        if (d.choices && sc.hudKind !== 'ui') { try { attachChoiceCards(sc.hud, sc.game, () => H.model.T, H.model.sound); } catch (e) { console.warn('[v2g] choice cards:', String(e?.message ?? e)); const pick = d.onChoice; d = { ...d, choices: undefined, onDone: () => pick?.(0) }; } }
        // PIECE 4: one of two brothers is relieved and the other still fights: the game does not stop for his words, they pass at the edge of the picture
        if (d.onDone && !d.choices && H.piece >= 4 && LATER.test(H.st.running ?? '') && H.others() && sc.hud.toast) { sc.hud.toast(d.text, { icon: 'i_shield_sun', time: 3.4 }); H.waits.push({ t: 0.05, fn: d.onDone }); return; }
        sc._say(d);
      },
      setDialog(d) { sc.ui.dialog = d ?? null; },
      banner(kind, title, sub) { if (kind === 'night' && title && H.piece >= 4 && /^(west|forge)_/.test(sc.area?.id ?? '')) { H.nightB = { title, sub }; H.nightT = 6; } if (H.piece >= 2 && H.st.flag('p2_open')) { H.tellT = Math.max(H.tellT, 2.4); if (kind === 'area' || kind === 'night') H.placeT = 2.6; } H.dir.card(3.6); H.note('banner', title ?? kind, sub); if (sc.hud.banner && sc.hudKind === 'ui') sc.hud.banner(kind, title, sub); else if (title) sc._toast(sub ? title + ' — ' + sub : title, 'info'); },
      toast(text, o) { if (o && o.kind === 'tip') { H.teach(text, o); return; } H._turn(() => sc._toast(text, typeof o === 'string' ? o : o?.kind), 2); },   // (the scene writes every notice into `seen`)
      lock(on) { H.inputLock = !!on; },
      gotoArea(id, spawn) { H.note('goto', id, spawn); if (H.piece >= 4 && sc.xing) { let n = 0; const go = () => { if (sc.xing && ++n < 400) H.waits.push({ t: 0.05, fn: go }); else sc.travelTo(id, spawn ?? null); }; H.waits.push({ t: 0.05, fn: go }); return; }   /* PIECE 4: the way back to tonight is not over yet (the last bell of the forge): the journey waits for it */ if (!sc.travelTo(id, spawn ?? null)) throw new Error('area change refused: ' + id); },
      bellCross(o) {
        // STORY (11-19): the queen holds the bell of her hall while she is in her first act (chapter.js bellHeld) - the bell answers dull and the story says why (ev_bell_held)
        // STORY2 (11-19): a refusal is an answer, not a fault - the step gets `false` (run.js goes on without a warning). Every long ring at the held bell gets the dull
        // answer: the dull toll (sound cross.dull + its grey puff at the bell), the notice; the line that says why is said once (ev_bell_held is a once-sequence).
        if (sc.ch.bellHeld()) { H._dull(); H.story('bell.held', {}); return false; }
        if (!sc.cross(o ?? null)) { sc._toast(H.STORY.TEXT?.system?.dull ?? '', 'warn'); return false; } H.note('cross', sc.xing?.to ?? '');
        return true;
      },
      sound(name, pos) { try { if (feel.has(name)) feel.play(name, pos && typeof pos === 'object' ? pos : null); } catch { /* no audio */ } },
      fx(name, o) { const h = sc.sim?.hero; try { sc.fx?.play(name, o ?? (h ? { x: h.x, y: h.y + 50, z: h.z, dx: h.dirX ?? 1, dz: h.dirZ ?? 0 } : {})); } catch { /* unknown effect */ } },
      music(id) { H.musicId = id; try { if (id === 'quiet' || id == null) audio.stopMusic?.(1.5); else if (MUSIC[id]) audio.music(MUSIC[id], { fade: 1.5 }); } catch { /* no audio */ } },
      wakeGroup(g) { if (g === 'road_dead') sc.sim?.addReso?.(9); return sc.wakeGroup(g); }, groupLeft(g) { return sc.groupLeft(g); },   // (PIECE 4: the road before the village begins with the great blow full, sheet 8.1 row 86)
      unlockExit(id, area) { sc.unlockExit(id, area); },
      lockExit(id, key, area) { sc.lockExit(id, area, key ?? 'story'); },
      // PIECE 2 (PIECE2 10.2): who answers the call, how far her light reaches - the rules hear it at once; playAs: the swap under a veil (duo.js; `cans.playAs`); false = nothing to do, the story goes on by itself
      caller() { sc.grown(); }, callLevel() { sc.grown(); }, playAs(id, done) { H.note('playAs', String(id ?? '')); return sc.duo.play(id, done); },
      hideActor(id, area) { sc.setActor(id, area ?? sc.area?.id, 'hide'); }, showActor(id, area) { sc.setActor(id, area ?? sc.area?.id, 'show'); },
      prompt(p) { if (!p) { H.les.on = false; sc.hud.lessonDone?.(H.les.id); } if (!p || !p.action) { H.pillOn = false; return; } H.pill.action = p.action; H.pill.label = p.label ?? ''; H.pill.icon = p.action === 'skill1' && p !== H.STORY.TEXT?.prompts?.hook ? 'call' : undefined; H.pillOn = true; H.pillT = 20; H.note('prompt', p.label, p.action); },
      objective(text, id) { H.objective = text || ''; if (text) H.note('objective', text); },
      onFlag(name) { H.model.touch(); if (H.world.has(name)) H._worldChanged(name); sc.grown(); sc._whens(); if (name === 'p4_loren_sent' || name === 'p4_markus_sent') sc.fired.delete('fire_end'); else if (name === 'p4_corridor_out') H.unteach('dawn_wall'); /* PIECE 4: the last of the two goes home while Bran stands before the wheel already: the end of the corridor asks once more */ },   // (SCREENS: a flag may list a blank or write the half of one)
      // SCREENS: the bag. A thing given -> the card 「<name>을 얻었습니다.」 with its picture (true = shown here: the runner adds no notice of its own); a thing taken ->
      // 「<gone> — <name>」 where ITEMS[id].gone says the player should notice (the bread eaten, the shard tied into the knot)
      onItem(id, count, change) {
        if (id === 'ember_pot' && change > 0) { const p = sc.people.byId('hadwin'); if (p !== null && p.potOn) { p.potOn = false; p.a3?.pot?.(''); } }   // PIECE 4: he held it out while he spoke (films4.js)
        H.model.touch(); const it = H.STORY.ITEMS?.[id]; if (!it || !change) return false;
        if (change > 0) { H._card('item', { id, name: it.name, icon: it.icon ?? 'pouch', n: change }); return true; }
        if (it.gone) H._card('note', { text: it.gone, icon: it.icon ?? 'pouch', kind: 'plain' });
        return false;
      },
      // SCREENS: a keeper's goods (the step ['shop', id]). The screen stops the game like the pause panel; the step goes on when it is closed. The old pad's HUD has no screens: one notice.
      shop(id, done) {
        H.note('shop', String(id ?? ''));
        if (sc.hudKind === 'ui' && typeof sc.hud.openScreen === 'function' && sc.hud.openScreen('shop', { shop: id, onClose: () => { try { done?.(); } catch (e) { console.error('[v2g] story shop', e); } } })) return;
        if (sc.hudKind !== 'ui') sc._toast(H.model.T.shop?.old ?? '', 'info');
        done?.();
      },
      spawn(kind) { console.warn('[v2g] story spawn is not supported by the rules yet:', kind); },
      moveActor(id, to, o, done) {
        const p = sc.people.byId(id), q = H._spot(to);
        if (!p || !q) { done?.(); return; }
        // opts.face (STORY, 11-19): where she looks once she stands there - a spot, [x, z] or 'hero' (people.js `look`: kept until the area is built again; the area's own `look` takes over then)
        const f = o && o.face !== undefined ? (o.face === 'hero' ? { hero: true } : H._spot(o.face)) : undefined, look = f === undefined ? null : () => { if (sc.people.list.indexOf(p) >= 0) p.look = f ? (f.hero ? f : { x: f.x, z: f.z }) : null; };
        // STORY2 (11-19): opts.wait === false - the step does not wait for her (she walks on while the next steps run: a camera shot, another person's walk);
        // opts.speed = px a second (130). A new walk of the same person takes over from the one under way (from where she is; the clip she had before the first walk comes back at the end).
        let clip0 = p.clip;
        for (let i = H.moves.length - 1; i >= 0; i--) if (H.moves[i].p === p) { clip0 = H.moves[i].clip0; H.moves.splice(i, 1); }
        if (H._rise(p, q.x, q.z)) clip0 = 'idle';
        const free = !!o && o.wait === false, done2 = () => { look?.(); if (!free) done?.(); };
        H.moves.push({ p, x: q.x, z: q.z, t: 0, done: done2, clip0, v: o && o.speed > 0 ? o.speed : undefined }); if (p.a3.asset.clips.walk && (Math.abs(q.x - p.x) > 2 || Math.abs(q.z - p.z) > 2)) p.clip = 'walk';
        if (free) done?.();
      },
      // STORY2 (11-19): a person is set down at a place at once - for a place OUTSIDE the picture (she then walks in with moveActor); to = a spawn name, a spot or actor id, [x, z].
      // opts.face as for moveActor. Kept until the area is built again (the area's own place takes over then); a person the area does not show is not shown by this.
      putActor(id, to, o) {
        const p = sc.people.byId(id), q = H._spot(to); if (!p || !q) return;
        for (let i = H.moves.length - 1; i >= 0; i--) if (H.moves[i].p === p) { p.clip = H.moves[i].clip0; H.moves.splice(i, 1); }
        if (H._rise(p, q.x, q.z)) p.clip = 'idle';
        p.y = Number.isFinite(q.y) ? q.y : 1e5; H._place(p, q.x, q.z); if (p.y > 9e4) p.y = 0;   // (her feet: the highest floor at that place when the place names no height)
        p.put = true;   // (people.js: when she is shown after this she stays where she was put)
        if (o && o.face !== undefined) { const f = o.face === 'hero' ? { hero: true } : H._spot(o.face); p.look = f ? (f.hero ? f : { x: f.x, z: f.z }) : null; if (f && !f.hero) { const lx = f.x - p.x, lz = f.z - p.z, l = Math.sqrt(lx * lx + lz * lz); if (l > 4) { p.a3.dx = lx / l; p.a3.dz = lz / l; p.hx = p.a3.dx; p.hz = p.a3.dz; } } }
      },
      // STORY2 (11-19): the hero walks to a mark. The scene feeds the rules a stick (index.js update: host.walk.mx / mz), the rules walk him - nothing moves him behind their back.
      // to = a spawn name, a spot or actor id, [x, z]; opts.face = where he looks once he stands there (an actor id: where she is at that moment · a spawn / spot · [x, z]);
      // opts.cap = seconds (3): when he has not arrived by then (a wall in the way that his side steps do not get him round) he is set on the mark - on the nearest free spot of it.
      // cap 0 = no walk: set there at once (the first step of a scene that begins behind a fade), unless he already stands within 16 px.
      // PIECE 2: opts.open: 'walk' with cap 0 - only behind a fade (a load, a crossing, an arrival) is he set there; when the picture is open he came on foot and walks the rest.
      moveHero(to, o, done) {
        const q = H._spot(to), h = sc.sim?.hero;
        if (H.walk) H._walkEnd(false);
        if (!q || !h || h.dead) { done?.(); return; }
        const walks = !!o && o.open === 'walk' && sc.ready && !sc.xing && !(sc.fadeA > 0.5), cap = walks ? Math.max(3, Math.hypot(q.x - h.x, q.z - h.z) / 200 + 1.5) : o && Number.isFinite(o.cap) ? Math.max(0, o.cap) : 3;
        const w = (H.walk = { x: q.x, z: q.z, t: 0, cap, face: o && o.face !== undefined ? o.face : null, done: done ?? null, mx: 0, mz: 0, best: 1e9, stuck: 0, side: 0, sideT: 0, turns: 0, at: 0, path: null, pi: 0 });
        H.note('hero', 'to ' + Math.round(q.x) + ', ' + Math.round(q.z));
        if (cap <= 0) { const dx = q.x - h.x, dz = q.z - h.z; if (dx * dx + dz * dz <= 256) { H._look(w); H._walkEnd(false); } else H._walkEnd(true); return; }
        try { w.path = H._route(h, q.x, q.z); } catch (e) { console.warn('[v2g] story moveHero: no way worked out -', String(e?.message ?? e)); w.path = null; }
        if (w.path) { let len = 0, ax = h.x, az = h.z; for (const p of w.path) { len += Math.hypot(p[0] - ax, p[1] - az); ax = p[0]; az = p[1]; } if (walks || !(o && Number.isFinite(o.cap))) w.cap = Math.max(cap, len / 200 + 1.5); }   // a long way round has its time
      },
      camera(shot, seconds, done) {
        if (H.shot && H.shotDone) H._shotEnd();
        // STAGE: a film of the deed itself (`built`): the place is built with what he has just done before it is looked at - behind the same short fade the rebuild has anyway, only now instead of after the scene
        if (shot && SHOTS[shot]?.built && H.dirty && sc.ready && !sc._go && !sc.xing && sc.rebuildArea()) { H.dirty = false; let n = 0; const go = () => { if ((sc._go || !sc.ready || !sc.sim) && ++n < 400) H.waits.push({ t: 0.03, fn: go }); else this.camera(shot, seconds, done); }; H.waits.push({ t: 0.03, fn: go }); return; }
        const was = H.shot;
        H.shot = shot && SHOTS[shot] ? SHOTS[shot] : null;
        if (was !== H.shot && ((was && was.cut) || (H.shot && H.shot.cut))) sc.cam.snap = true;   // STORY2: a shot marked `cut` is cut to and cut away from (no travel between two far places)
        if (shot === 'years') { try { sc.cx?.prebuild?.(); } catch { /* the crossing builds it when it begins */ } }   // STORY2: the hundred years are the breath before a crossing - the other night is built meanwhile, from the flags as they are now and from where he stands now (his mark)
        if (!H.shot || !(seconds > 0)) { H.dir.shot(null, 0); done?.(); return; }
        { const n = H.dir.shot(shot, seconds); if (n > 0) seconds = n; }   // STAGE: a great moment has its film (films.js), as long as it runs
        sc.night?.left(shot, seconds);   // MAGIC: the hundred years over one left thing (chapter 2 only) - after his mark, so it is the thing he stands at
        H.shotT = seconds; H.shotDone = done ?? null; H.shotLock = true;
        if (H.shot.shake) sc.fx?.feel.addTrauma(H.shot.shake); if (H.shot.flash) sc.fx?.feel.flash(1, 1, 1, 0.5);
      },
      // PIECE 4 (sheet 4.3): a plate has turned: the anvil begins a new round, one stroke fewer. The first time nobody speaks until the last stroke has rung (one touch goes on); later at most TELL s, and not at all
      // while somebody of that fight still stands: the strokes ring on by themselves
      reliefTell(o, done) {
        const s = sc.amb.tell(), first = o?.id === 'rolf', more = !first && H.others();
        H.note('tell', String(o?.id ?? ''), String(H.strokes()));
        if (more || !(s > 0)) { done?.(); return; } H.waits.push({ t: first ? s : Math.min(s, TELL), fn: done, tap: 0 });
      },
      hold(o, done) { return H.grip !== null ? H.grip.hold(o, done) : false; },   // (false = the step goes on at once, run.js waitOpt)
      heldBy(o) { return H.grip?.heldBy(o); },
      wait(seconds, done) { if (!(seconds > 0)) { done?.(); return; } H.waits.push({ t: seconds, fn: done }); },
      candle(n) {
        const sim = sc.sim; if (!sim) return; if (n > 0) H.candleBonus += n; sc.applyCandles(); if (sim.heal) sim.heal('full');
        // CHAPTER: the rest spot that was pressed is where the hero stands up after a fall - kept by the scene (chapter.js), so it outlives crossings, journeys and loads.
        // (It used to be read from the prompt target: none while a dialogue is open, so the bread before the queen's door never set it.)
        const r = H.restSpot, s = sc.people.target, d = r && r.area === sc.area?.id ? r.def : s && !s.a3 && s.def.kind === 'rest' ? s.def : null; H.restSpot = null;
        if (d) sc.ch.restAt(d);
      },
      moon(step) { H.moon = step; sc.state.moon = { phase: Math.max(0, Math.min(1, (step | 0) / 7)) }; },
      ring(n) { H.ringN = n; H.model.touch(); },
      letter(id) { const l = (H.STORY.LETTERS ?? []).find((q) => q.id === id); H.model.touch(); if (l) { H._card('note', { text: fill(H.model.T.letters?.card ?? '{title}', { title: l.title }), head: H.model.T.letters?.head, name: l.title, icon: 'letter' }); H.model.sound('book.chime'); } },   // MAP: a bell letter came (step letter)
      // SCREENS: an entry was written - the card 「연대기에 「<title>」이 적혔습니다.」 (a tap opens the book there), the book chip and its chime
      chronicle(e) { H.model.wrote(); H._card('chronicle', { id: e?.id ?? null, title: e?.title ?? '' }); H.model.sound('book.chime'); },
      save(obj) { const o = H.compose(obj); o.why = 'story'; H.lastSave = o; H.saves++; writeSave(o); },
      // CHAPTER: the closing banner, then the 3D edition's ending card and the 3D chooser (chapter.js end / leave) - it used to drop to the old 2D title after six seconds
      end(id) { H.ended = id ?? 'end'; H.note('end', String(id ?? '')); H.inputLock = true; const c = H.STORY.TEXT?.chapters?.[END_CARDS[id] ?? 'end']; if (c && sc.hud.banner) sc.hud.banner('clear', c.title, c.sub); sc.ch.end(id); },
    };
  }
  /** a world flag changed: hand all of them to the scene; when the area the hero stands in is built from it, rebuild once the story is idle */
  _worldChanged(name) {
    // STORY2 (11-19): only a flag whose value really changed asks for the rebuild, and never one marked `quiet` in FLAGS (it only says where people stand, and the
    // sequence that sets it has already walked them there - keepers_promised, elise_home: the next load builds the area from it all the same)
    const sc = this.sc, was = !!sc.worldFlags?.[name];
    sc.setWorldFlags(this.worldFlags(), { reload: false });
    const L = this.areaFlags[sc.area?.id]; if (!L || !L.includes(name) || was === !!sc.worldFlags?.[name]) return;
    // PIECE 2 (VERIFY1): a quiet flag that turns a changing part (the convent's gate) waits for parts.js to move it; while the parts are baked into the area (PARTS_LIVE false) only a rebuild opens it - else the gate stood shut in front of him in both nights
    if (!this.STORY.FLAGS?.[name]?.quiet || (!PARTS_LIVE && (sc.W?.changing ?? []).some((c) => String(c.flag ?? '').split('|').some((f) => f === name || f === '!' + name)))) this.dirty = true;
  }
}
