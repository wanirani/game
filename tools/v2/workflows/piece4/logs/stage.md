- 16:21 UTC started; reading (time box 100 min: to 18:00)
- 16:25 films4b.js (new, taken in by films.js and films2.js), threeline.js (new: the whip from fists to wrist + the burning chain); first trial of chain_takes
- 16:36 chain_takes: third trial good (film_look forge_past, 0 errors): furnace, red-hot links round the waist, whip taut to the wrist, the hold's picture = the hunter's shoulder and fists at the right, the smith's face upper left, lower quarter free for the words. Smith holds himself in the lean of `push`.
- 16:36 ember_shown: second trial good: the old pot opens in his hands, the new one with the sharp half sun stands beside him on the hearth; the smith looks down, still, head back, laughs. His whip is put away for it (emptyHand in threeline.js).
- 16:42 film_look.mjs: --busy (people where the film puts them, buttons away), --as bran, --skip, --say, --log. helm4.js (new): the captain's helm off his head, into Bran's fists, on the floor for as long as his body is there; his face lifted.
- 16:42 bare_face (3 trials), last_stroke (3), captain_rests (1): good. They stand on own marks before the furnace (Gareth 1500,2330), so no anvil can come before the glass.
- 16:50 film_look.mjs --talk <keys>: the pages of a talk, one picture each. All nine films stand. PAGES4B: 32 talks; `turns` seeks for every page head and shoulders of the speaker from three quarters (rays, people, ground), great pages by dist. Looked at 9 talks (40 pages).
- 16:55 hammer_rings (3 trials) good: the grandson's back, one blow, hammer and open pot on the anvil. First the things were white: a matrix without the mirror of this world shows the inside. asleep: as MAIN tried it, good (the buttons in its pictures come from the test without --busy). Osvin was not drawn on one page: _seen, FOR HOLD 3.
- 17:04 read again: brief (notes 16:24, 16:48 of the main session), engine.md, forge_b.md. hold.md does not exist yet.
- 17:04 skip at 0.6 s: all nine, no error, mode goes on. People missing (byId null, foes dead): all nine play their fallback, no error.
- 17:04 the chain is now real links (threeline.js: a mesh of 13 links with a bone each, 3 draws, every second one on its edge); looked at: reads as a chain. bare_face, both devices: Bran's hammer hangs on all six pages, the captain's face is free. p4.anchor_home.1 page 1 was black: the picture was sought at Bran's waiting place a floor higher; `turns` fetches him first.

## FOR HOLD (written 16:32; new lines are added below, never changed silently)
1. **storyhost.js `SHOTS`: a film plays only if its name has a row there** (api.camera: `H.shot = SHOTS[shot] ?? null`, no row = `dir.shot(null)`). None of the 13 names of rows 51 to 93 has one. Please add behind `gate_held_up` (the rig is only the fallback when a film cannot be made):
```js
  // PIECE 4, rows 51 to 93 (films4b.js has the films; these are the rigs behind them)
  chain_takes: { pitch: 0.2, dist: 420, lookY: 80, at: [1430, 2300], yaw: 0, tallK: 0 }, ember_shown: { pitch: 0.12, dist: 300, lookY: 90, at: [1400, 2150], yaw: 0, tallK: 0 },
  hammer_passed: { pitch: 0.12, dist: 320, lookY: 90, yaw: 0, tallK: 0 }, last_stroke: { pitch: 0.12, dist: 420, lookY: 100, at: [1500, 2120], yaw: 0, tallK: 0 },
  shield_under: { pitch: 0.12, dist: 420, lookY: 100, yaw: 0, tallK: 0 }, bare_face: { pitch: 0.1, dist: 300, lookY: 80, yaw: 0, tallK: 0 }, captain_rests: { pitch: 0.12, dist: 320, lookY: 70, yaw: 0, tallK: 0 },
  osvin_rings: { pitch: 0.1, dist: 420, lookY: 110, at: [1700, 2320], yaw: 0, tallK: 0 }, osvin_stone: { pitch: 0.2, dist: 320, lookY: 50, at: [1840, 2320], yaw: 0, tallK: 0 },
  anchor_hammer: { pitch: 0.1, dist: 480, lookY: 120, at: [1700, 2330], yaw: 0, tallK: 0 }, hammer_rings: { pitch: 0.12, dist: 320, lookY: 80, yaw: 0, tallK: 0 }, inn_five: { pitch: 0.2, dist: 420, lookY: 70, yaw: 0, tallK: 0 }, asleep: { pitch: 0.12, dist: 360, lookY: 70, yaw: 0, tallK: 0 },
```
2. **The picture of the hold.** `chain_takes` sets `H.dir.stays = true`: its last picture then stays through p4.chain and through your hold until you call the camera away (`camera null`, `api.camera(null)` or `H.dir.shot(null, 0)`). Do not call the camera while the button is held.
   The three men in one line are one object, `H.dir.line3` (threeline.js, null when the film could not be made: always ask `H.dir.line3?.live`):
   `line3.slide(px)` moves smith AND hunter together towards the furnace (the film uses about 25 px of the 40; the hold has 15 left); `line3.slack = 0..1` 0 the whip is taut, 1 it has slipped and hangs; `line3.heat = 0..1` how white the chain burns (1 at the start). `line3.tick(dt)` runs by itself. You write numbers, it draws. Nothing of it needs a call when the hold ends: taking the camera away clears it.

**3. index.js `_seen` (line about 1607), one word.** When a camera looks south, `m[0]` is negative, the side margin becomes about -170 and a man in the middle of the picture is not drawn (measured: Osvin in `p4.oath.2`, 150 before the lens, `p.vis` false, `aside` false). Old: `mg = 130 * m[0] + 60;` New: `mg = 130 * Math.abs(m[0]) + 60;` The play camera looks north, there nothing changes. Until then my pages keep off such places.
