# DATA_FORMAT — 이야기 자료 모양 (STORY 구역)

2026-11-17 · first version 23:30 UTC, second version 00:00 UTC (the runner, the script of the first release and the check exist). Code and text: `tools/v2/story_stage/` (staged; the main session moves the folder to `src/v2/data/` and rebuilds the fonts in the same step — see §11). Check: `node tools/v2/story_check.mjs`. Owner script: `/tmp/claude-0/v2/story/script_owner.md`.
(The body is in English so that every lane can read it fast. Everything the player sees is Korean.)

## 바뀐 것
- 12-24 13:55 **PIECE 4 — the fifth chapter's tables and 95 sequences** (§16): the overlay over three old rows, `tables.variants`, the steps `hold` `heldBy` `reliefTell`, `callLevel` with a second name, `can:playAs.bran`, map bells with `area` and `place`, `GROWTH.candles`, the search for dead ends (`tools/v2/story_walk4.mjs`). `PIECE` stays 2: pieces 1 and 2 are letter for letter the same.
- 12-23 05:20 **PIECE 2 — the second chapter's tables, behind one switch** (§15): `makeStory(piece)`, `src/v2/game/piece.js`, the steps `caller` `callLevel` `playAs`, the condition `can:<word>`, `until` of a lesson, `TEXT.endings`, `STORY.GROWTH`, the event `card.closed`. With piece 1 (the tree and every app so far) nothing changes: `STORY` is letter for letter the same (`tools/v2/fixtures/story_piece1.json`, compared by `story_check`).
- 11-19 13:00 **SCREENS — what the screens read** (the chronicle book, the bag, the choice cards, Rook's shop: UI_API §10). ① **`CHRONICLE[id]`** (§8): `era` on written lines; `did`, `pastTitle`, `nowTitle`, `place` on blanks - filled for all eight entries of the first piece (`bell_cracked` now · `fourth_moon` past · `banshee` now; `graveyard_key`, `nameless_graves`, `road_bell`, `four_knells`, `two_keepers`). ② **`ITEMS[id]`** (§7): `icon`, `gone`. ③ **A choice option** (§3) may carry `icon` and `line` → the dialogue object gets `choiceMeta: [{ icon, line }, …]` beside `choices` (filled for the key of silver / iron and for the statue / crate). ④ **New table `SHOP`** (`src/v2/data/shop.js`, §7b) and **new step `shop`** ⏳ `id` → `api.shop(id, done)`: the step waits until the screen is closed (no `api.shop`: it goes on at once). `ev_rook_shop` is now `[['shop', 'rook']]` - it was `['say', 'rook.shop']`; Rook's line stands on the screen (`SHOP.rook.line.now / past`). ⑤ **`api.onItem(id, count, change)`**: an answer of `true` means the game has shown the thing itself (the item card) and the runner adds no notice of its own; any other answer: as before. ⑥ **`TEXT.screens`**: every word of the screens (titles, page heads, card lines, refusals). ⑦ `storyObj.save()` is unchanged; what the screens remember is the scene's `save.scr` (ENGINE_API §12.2). `node tools/v2/story_check.mjs` knows the new fields and the step.
- 11-19 09:18 **STORY2-VERIFY — Elise stays for the hundred years' shot** (`events.js` `ev_ending`): the step `['hideActor', 'elise', 'eshville_past']` is gone from `ev_ending`. She used to vanish from the close picture the tick Lotte's last line was turned, three seconds before the crossing (in the published build too). Now she stands right of the bell through `camera years` and crosses with the hunter; `ev_ending_home` (its second step) takes her out of that night, and a refused crossing leaves her where she is. No id, flag or save field changed. Proof: `node tools/v2/chapter_cuts.mjs --saves <bot saves> --out <dir> --devices fold_open,phone2 --chains tools/v2/story_verify2_chains.mjs --only w_end_rail` (stills `rail_years_t2`, `rail_years_t30`).
- 11-19 08:20 **STORY2 — the ending on its marks** (proofs: `node tools/v2/chapter_cuts.mjs --saves <bot saves> --out <dir> --devices fold_open --chains tools/v2/story_end_chains.mjs --only end_west,end_east,end_south,end_farN,end_farW,end_farE,end_farS` · `--chains tools/v2/story_pause_chains.mjs --only pause_open,pause_keepers,pause_leave` · `--chains tools/v2/story_more_chains.mjs --only promise_after,rebuild_real,busts,banners,held_bell2` · a camera shot looked at before it is used: `--chains tools/v2/story_probe_chains.mjs --only probe --probe <json>`).
  - **New step `moveHero`** ⏳ `to, opts?` → `api.moveHero(to, opts, done)`: the hero walks to a mark. The scene hands the rules a stick every tick (walk speed, slower over the last steps); the rules walk him - collision, steps, sound. `to` = a spawn name, a spot or actor id, `[x, z]`. `opts.face` = where he looks once he stands there (an actor id: where she is at that moment · a spawn / spot · `[x, z]`). **A wall in the way**: before he sets out the host looks for a way round on a 20 px grid of the floor he stands on (walls, props, people; `storyhost.js` `_route`) and walks its corners; if he stops getting nearer all the same he steps sideways, one way round then the other. `opts.cap` = seconds (3; a long way round gets `length / 200 + 1.5`): when he has not arrived by then he is **set on the mark - or on the nearest free spot within 96 px of it** (`seen` gets a `placed` entry; a walk gets `hero`). `cap: 0` = no walk, set there at once unless he already stands within 16 px (the first step of a scene that begins behind a fade). The step waits; a missing `api.moveHero` skips it with a warning.
  - **New step `putActor`** `actorId, to, opts?` → `api.putActor(id, to, opts)`: a person is set down at a place at once - for a place OUTSIDE the picture (she then walks in with `moveActor`). `opts.face` as for `moveActor`. Kept until the area is built again. **`moveActor` opts**: `wait: false` = the step does not wait for her (she walks on while the next steps run), `speed` = px a second (130). A new walk of the same person takes over from the one under way. People's feet follow the floor (a walk up stairs).
  - **`bellCross`**: `api.bellCross` may answer `false` = refused (the bell rang dull). That is an answer, not a fault: no warning, the sequence goes on with its next step. Any other value: the step waits for the far side. **`ev_bell_held`** is a once-sequence now: every long ring at the held bell gets the dull toll and the notice from the scene, the line that says why is said once.
  - **Camera shots**: `cut: true` (the camera cuts to the shot and away from it - for a place far from where it was), `groundY` (the floor `lookY` counts from; default the hero's). New shot `inn_window`; `ring_widen` reframed (lower, nearer, the lit church front). `camera 'years'` starts the build of the other night (the crossing that follows finds it ready).
  - **`FLAGS[name].quiet: true`** (§9): the flag only says where people stand and the sequence that sets it has already walked them there - the area the hero stands in is not built again for it (the next load builds from it): `keepers_promised`, `elise_home`. And for every world flag: only a real change of value asks for the rebuild in place; the request is dropped when the hero arrives in another area (that area has just been built from the flags - a request left over from the ossuary used to rebuild the village right after the two keepers' scene, with 「불러오는 중…」), and no rebuild happens between the `end` step and the ending card.
  - **The ending**: `ev_ending` holds the hero (`lockInput`), walks him to the spawn `bell` before the bell (`moveHero`, facing Lotte), sets `bells_answered` BEFORE the last crossing (tonight is built from it: he arrives in the changed night) and lets go after `bellCross` (the far side holds him again in the same tick). `ev_ending_home`: `moveHero 'bell' { cap: 0 }` (a save of an earlier build made in this scene), Marta is set down in the square (`putActor`) and walks up the church stairs during the ring shot while Alberto walks to Lotte's place (`moveActor … wait: false`), the bell's rings (`fx holy.bell` twice), the town's lines with Marta at the picture's left edge, the narrator's last line in its own dialogue set `ending.feather` over `camera inn_window`, back to `two_keepers`, `end`. Marta's second line is rewritten for where she stands (nobody is told to sit down at the bell).
- 11-19 07:20 **STORY-VERIFY** (own probes: `node tools/v2/story_verify_cuts.mjs --saves <bot saves> --out <dir> [--only keepers,keepers_fast,keepers_fall,ending_mid,ending_west,ending_east,ending_south,card,held_bell,old_boss] [--devices fold_open,phone2] [--lite]` - the last scenes at several moments and hero positions, hidden saves loaded, the card reloaded, the held bell, old boss saves). Two small changes: `ev_ending_home` clears the objective at its start (`['objective', null]`; the line under the section name read 「큰 종에서 오늘 밤으로 돌아간다」 through the whole last scene) and sets `r1_end` at its end as before; a loaded save of an earlier build in the queen's stretches gets the objective of the stretch it is in (storyhost.js `restore`: `face_queen` → `fight_queen` once `ev_boss_intro` is done, `chase_queen` → `drive_queen` facing her in 1697, `send_queen` → `back_queen` in the 1697 hall she has left) - no id, flag or save field was renamed.
- 11-19 06:10 **STORY — every cut seen** (`node tools/v2/chapter_cuts.mjs --saves <bot saves> --out <dir>` + `python3 tools/v2/chapter_cuts_sheet.py <dir>`: a still of every camera step and every scene with people on fold_open and phone2, with numbers per person - inside the picture, not covered - by an id pass of the scene's own renderer). Step vocabulary is unchanged; what is new:
  - **`moveActor` opts `face`**: `['moveActor', id, to, { face: [x, z] | '<spot or actor id>' | 'hero' }]` - where she looks once she stands there (kept until the area is built again). A move to her own place only turns her. Area actors may carry **`look: [x, z]`** (the same, built in): a person with a look turns to the hero only when he speaks to her or stands right before her.
  - **Camera shots** (`storyhost.js` `SHOTS`, names in `TEXT.shots`): a shot may carry `at: [x, z]` (a picture of a place - the section's side limits do not hold), `yaw` (from which side) and `tallK`. `two_keepers` is the big bell seen from the churchyard (both nights: the ending reuses it tonight, with Lotte's place empty and then the old priest in it); `table`, `knot` and the new **`beside`** are side views (the hero used to stand between the camera and whoever he spoke to; `beside` is used by `ev_smithy_past` and `ev_elise_wake`). `ring_widen` rises over the church front.
  - **`ev_keepers`** (cut 7): the hero arrives at the new spawn `keepers` (left of the bell, out of the picture's middle), the camera goes to the bell, Elise walks through the picture to the right of the bell, the two look at each other, then the promise. **`ev_ending` / `ev_ending_home`**: the bread and tonight's bell play in the same picture; tonight Elise stands where she stood in 1697 (`eshville_now` builds her there once `keepers_promised`), Alberto walks to Lotte's place before her name is said; the hero's input is held until the last line.
  - **While a camera step or `lockInput` holds the hero** there is no pad, no prompt pill and no tutorial pill (one rule: `state.cut`, ENGINE_API §12.4 / UI_API); they are back the tick the story lets go.
  - **Lines and objectives in order**: new objectives `to_deep` (after the second name - the road bell is not named before Edmund has handed it over) and `to_post`; `face_queen` names the bell (「석관 방 종으로 건너 여왕에게」) and `bell.sealed` says which bell to go back to; `door.ossuary.now` says its ghost lines once (then one short line) and `ev_ossuary_exit_now` speaks only when it has something new (`!seen:door.ossuary.now` or `bell_hung`); the three places that show the ghosts set the objective once (`!saw_ghosts`); two doubled objectives removed (`ev_tower_enter`, the opened ossuary door).
  - **Sera's lamp scene waits for a quiet room**: `ev_oss_arena` sets `arena_fight`, `ev_oss_arena_clear` (`group.clear oss_arena`) clears it; the lamp room's threshold (`ev_oss_lamp`, trigger `oss.lamp` - now `once: false` in the area) sets `at_lamp` and runs `ev_oss_sera` (no `on` of its own any more) when no fight is on; otherwise the last ghost's fall runs it. Her first line fits where she stands (she came ahead by a side way).
  - **New event `bell.held`** (§6): tonight, while the queen is in her first act, the hall's bell does not carry the hero away - the scene refuses the crossing (dull bell) and raises `bell.held` → `ev_bell_held` says why (dialogue set `bell.held`). Chosen over "leaving is told and does not reset her": the bell of 1697 is sealed until her flight, so the two nights now answer alike, and nothing has to be explained about an empty hall.
  - **A reload on the ending card shows the card again**: the scene reads from the loaded story whether a sequence with an `end` step is done while the card was never dismissed (`save.ch.card`, written when the card is left; `why: 'end'` counts as dismissed for older saves) and raises `end` again. A save made during a running sequence still holds the state from before it (§10) - the queen's entrance is played again from its start (checked by `chapter_verify` S5; the earlier report of lost lines was a misreading of the last three entries of `seen`).
- 11-19 02:30 **CHAPTER** (the chapter audit's blockers 3-6 and its unfinished list; scene side: ENGINE_API §12.4). Shapes and step vocabulary are unchanged.
  - **No bridges are left** (every area is built): `ev_tower_bridge` and `ev_ossuary_bridge` are deleted; `ev_tower_locked`, `ev_ossuary_exit_now`, `ev_ossuary_exit_past` and `ev_ossuary_door_past` only say their line. The road bell is hung by the player at the empty post (`interact bell.hang` → `ev_hang_bell`): the threshold of the ossuary door, whose margin the whip landing lies in, no longer runs `ev_hang_bell` - it points to the post (`door.ossuary.past`, new variant `has:road_bell`). `story_check`'s route B is now the same chapter through the other branch of every choice (iron key; the wooden crate first, then the statue).
  - **`boss.phase`**: `flee` is raised when the queen has torn through the hall's bell at half health and is gone from tonight, `driven` when the hero has brought her down to a quarter of her health in 1697 and she has torn back (the scene stages both - `src/v2/game/chapter.js`; the rules' `bossReturn` is not a phase any more). New sequences: `ev_boss_back` (`area.enter ossuary_now` with `queen_driven`), `ev_bell_sealed` (`interact bell.sealed`: the arena bell of 1697 before her flight answers dull). `ev_boss_kneel` is `once: false`.
  - **Dialogue sets**: `keepers.found` (the first line of the promise; `ev_keepers` then walks Elise to the bell with `moveActor` and holds the hero's input with `lockInput`) · `elise.asleep` (the sleeping girl's talk key and what the spot `oss.elise` says; its first variant carries `elise_found`, the objective and the journey - it replaces `elise.wake`) · `elise.past` · `bell.sealed`. `ev_oss_enter` shows Sera at the lantern (`showActor sera ossuary_now`), so she is there when she speaks.
  - **Save steps** were added wherever the bot's line of play went about three game minutes without one: `ev_square_clear`, `ev_church_arrive`, `ev_past_wake`, `ev_past_street_clear`, `ev_knot`, `ev_smithy_past`, `ev_smithy_now`, `ev_gate_now`, `ev_graveyard_enter`, `ev_elite_down`, `ev_gate_past`, `ev_keeper_greets`, `ev_carve_a/b`, `ev_oss_enter`, `ev_oss_past_first`, `ev_oss_wedge`, `ev_oss_sera`, `ev_oss_riddle_echo`, `ev_knell_take`, `ev_knell_1..4`, `ev_boss_flee`, `ev_boss_past`, `ev_boss_driven`, `ev_boss_back`.
  - **Objectives say where** (still 16 characters or fewer); new ids `to_past_graves`, `fight_queen`, `drive_queen`, `back_queen`. **`TEXT.ending`** = the ending card (`title, sub, home, far[2], cont, hint`); the `end` step now brings up that card and leaves for the 3D chooser (§5 `end`). `FLAGS.keepers_promised` is `world: true` (the place of Elise in `eshville_past` is built from it).
  - `candle 0` after a rest: the rest spot is the one whose `interact` raised the sequence (the host keeps it), no longer the prompt target - there is none while a dialogue is open, so the bread before the queen's door never became the place the hero stands up at.
- 23:30 first version: shapes, key names, step vocabulary, the api the runner needs, save shape.
- 00:00 second version, after writing and playing the whole script: `ifAny` on variants and events; `bridge` / `waiting` on events (§4); the `prompt` step also shows the tip as a notice; the dialogue object carries `who`; listeners of one event are all tested before any of them starts (§4); `save` may be the last step of a `run` chain; new §12 (hooks STORY expects from areas that are not built) and §13 (status, check, numbers).

- 00:20 review (STORY-REVIEW lane), see `/tmp/claude-0/v2/story/review_changes.md`:
  - **A sequence ends at an area change.** `gotoArea` / `bellCross` is the last step; what happens on the other side is a second sequence on `area.enter` with a flag condition (`ev_return_first`, `ev_hung_now`, `ev_ending_home`). A save / load between the two can no longer lose the second half or leave the hero in a night the story does not know about.
  - **The scene restores the hero from the story save**: `save().area` / `.spawn` (§10) are where the hero stands when the game is loaded — not the scene's own idea of the current area. `ev_bell_lost` (`safety: true`) is the net for a save that still disagrees: tonight + fell + not crossed → the bell takes the hero back.
  - **The same sequence is never started twice at once** (runner): a second press of a bell / a person while their sequence runs or waits in the queue is dropped.
  - New event field `safety: true` (a net for cut-off saves; the check does not ask for it to be reached). New listener `section.enter {id: 'church'}` (the crossing tip appears at the bell). New hooks: `group.clear {group: 'out_a'}`, `exit.locked {id: 'to_belltower'}`, `exit.locked {id: 'to_ossuary'}` in both nights, trigger `grave.edmund` (§12).
  - Out-of-place events are ignored: tower sequences need `promise`, boss beats need `area:ossuary_now` / `area:ossuary_past`, the road bell needs `area:graveyard_past`.
  - Script changes that move hooks: the table is two talks with Edmund (`ev_table` → objective `show_shard` → `ev_knot`); Edmund in the graveyard is a trigger on the near side of the gap (`grave.edmund`), the bell is hung on the far side (`bell.hang`); the four knells are picked up in `ossuary_past` on entering after the riddle (`ev_knell_take`, no interact needed); Sera is hidden in the square while she stands at the lantern (`hideActor('sera', 'eshville_now')`); `tower.crack` has a short variant for the built tower (`area:belltower_now`: the camera shows the rest) and the told variant for the bridge; the tavern door says why it is shut while `street_clear` is not set.
  - Break tests: `node --expose-gc tools/v2/story_break.mjs` (unknown events, wrong order, double presses, save mid-sequence, choice under load, 10,000 unmatched events, the whole release with every step tripled, every scene cut off by save → load, 60,000 random events).

## 0. At a glance

```
tools/v2/story_stage/        (→ src/v2/data/)
  index.js       export const STORY (all tables in one object) · export { createStory }
  run.js         createStory(data, opts) — the only code. Pure, no browser / Node API, imports nothing.
  people.js      PEOPLE
  dialogs_now.js · dialogs_past.js · dialogs_dungeon.js     DIALOGS (talk key → variants): tonight · that night · bell tower, ossuary, boss, ending
  events.js      EVENTS (sequences)
  items.js       ITEMS · OBJECTIVES
  chronicle.js   CHRONICLE
  flags.js       FLAGS
  text.js        TEXT (banners, tutorial prompts, death / retry lines, system lines)
```

Rules for every file in the folder: imports only from inside the folder (relative paths), no `window` / `document` / `localStorage` / timers / `fetch` / Node modules. Data files contain literals only.

Use from the game scene:

```js
import { STORY, createStory } from '../data/index.js';
const st = createStory(STORY, { warn: (m) => console.warn('[story]', m) });
scene.setStory(st.story);                 // ENGINE_API §6: story(name, data, api)
// actor pressed:   st.talk(actor.talk, api)       (or raise the event  talk {id, talk})
// actor `when`:    st.flag('square_clear')
// save / load:     const obj = st.save();  …  st.load(obj)
```

## 1. Conditions (used by dialogue variants, events, chronicle)

A condition is a **list of strings; all must hold** (`if`), and — when `ifAny` is given too — at least one of that list. An empty or missing list is true.

| string | true when |
|---|---|
| `'name'` | flag `name` is set (truthy) |
| `'!name'` | flag is not set |
| `'era:past'` · `'era:now'` | the current night (`state.era`, updated on `area.enter`) |
| `'area:eshville_now'` | the current area id |
| `'has:key_silver'` · `'!has:key_silver'` | the item is (not) in the bag |
| `'done:ev_id'` · `'!done:ev_id'` | the sequence has (not) finished |
| `'seen:talk.key'` · `'!seen:talk.key'` | the dialogue set has (not) been played at least once |

## 2. People — `PEOPLE[id]`

```js
alberto: {
  id: 'alberto',
  name: '알베르토 신부',          // name plate
  title: '에슈빌 성당의 사제',      // one line for lists
  eras: ['now'],                  // 'now' = 1797 오늘 밤 · 'past' = 1697 그 밤
  model: 'alberto',               // assets/v2/char3d/<model>.glb, or null (voice only / not built)
  portrait: 'alberto',            // assets/v2/portraits/<portrait>.webp, or null (no bust)
  moods: { joy: 'elise__joy' },   // mood name → portrait file id (optional)
  side: 'left',                   // bust side in the dialogue box (the hero is 'right')
  voice: '하게체(~하게, ~일세, ~다네). 느리고 따뜻하다. 버릇말 「허허」.',   // how they speak — the rule the lines are checked against by hand
}
```

Special ids: `narrator` (no name plate = 해설), `kael` (the hero), `sign` (글씨·비석·쪽지 — shown as 해설 with a title line).

## 3. Dialogue sets — `DIALOGS[talkKey]`

`talkKey` is what an area actor carries in `talk` (AREA_FORMAT §4) or what a `say` step names. A set is a **list of variants, first match wins** (put the default last, without `if`).

```js
'hadwin.smithy.now': [
  { if: ['left_key', '!has:key_silver', '!gate_open'],       // conditions (§1)
    once: true,                                              // optional: this variant plays only once (state.seen)
    pages: [                                                 // one page = one screen of the dialogue box
      ['hadwin', '할아버지 때부터 내려온 건데,\n이름 칸이 비어 있소.'],          // [who, text, mood?]
      ['hadwin', '선불이랍디다.'],
    ],
    choice: {                                                // optional two-way choice, shown on the last page
      options: [
        { label: '은 열쇠', pages: [...], then: [['setFlag', 'key_is_silver']] },
        { label: '쇠 열쇠', pages: [...], then: [['setFlag', 'key_is_iron']] },
      ],
    },
    then: [['give', 'key_silver'], ['setFlag', 'got_key']],  // steps (§4) run after the pages (and after the chosen option)
  },
  { pages: [['hadwin', '…망치질 중이오.']] },                // default
],
```

- **Choice cards (SCREENS, 11-19):** an option may carry `icon` (a name of `src/v2/ui/icons.js`) and `line` (the one line the card shows under the name): `{ label: '은 열쇠', icon: 'key_silver', line: '은은 백 년 뒤에도 그대로다', pages: […], then: […] }`. The runner hands them on as `choiceMeta: [{ icon, line }, …]` beside `choices`; a choice is confirmed by a second tap on its card (UI_API §10.5).
- **Page rule: at most 2 lines, each at most 30 Hangul-width characters** (`\n` between the lines). Longer speech = more pages. The check enforces it.
- `who` is a `PEOPLE` id; `mood` picks `PEOPLE[who].moods[mood]` as the portrait. The object given to `showDialog` is the UI_API §4 shape plus `who` (the id — `narrator` and `sign` have an empty `speaker`; the UI may style `sign` as written text).
- Kael's inner voice is written in round brackets `(…)`; the UI may draw it dimmer. He has no bust yet (`portrait: null`).
- Era variants: use `'era:past'` / `'era:now'` in `if`, or separate keys (`rook.now`, `rook.past`) when the area already names them so.
- A set with no matching variant plays nothing and warns once.

## 4. Event sequences — `EVENTS[i]`

```js
{ id: 'ev_square_clear',
  minute: '5-12',                        // row of GDD §9.1 (for the owner script and the check order)
  on: 'group.clear',                     // ENGINE event name (§6)
  match: { group: 'sq' },                // every key must equal the event data (dotted keys reach inside: 'data.grave': 'a')
  if: ['era:now'],                       // conditions (§1)
  once: true,                            // default true: finished sequences never run again (state.done)
  waiting: null,                         // or 'belltower_now' / 'ossuary_now' / 'hook:<what>' = the area or hook is not built yet
  steps: [
    ['setFlag', 'square_clear'],
    ['say', 'sera.square.first'],
    ['objective', 'to_church'],
  ],
}
```

Sequences run **one at a time**; a second match while one runs is queued. A step that waits (marked ⏳) suspends the sequence until the game answers; nothing runs per frame.
When an event arrives, **all** its listeners are tested against the state of that moment and then started in table order (a sequence that sets a flag cannot make a later listener of the same event fire).
`waiting: 'ossuary_now'` (an area id) or `'hook:<area>/<what>'` marks a sequence whose area or hook WORLD has not built — the text is final, the check skips the hook test. `bridge: true` marks a sequence that exists only to cross such a gap today (it plays the waiting scenes as text through `run`); delete it when the area arrives. A sequence without `on` runs only through `run`.

| step | arguments | what the runner asks of the game (§5) |
|---|---|---|
| `say` ⏳ | `key` ｜ inline pages `[[who, text, mood?], …]` | `api.showDialog(d)` once per page; the next page / step runs from `onDone` / `onChoice`. Input is locked while it is open (the HUD does that through `hud.modal`) |
| `banner` | `kind, title, sub?` | `api.banner(kind, title, sub)` — kinds of UI_API §2: `area section night clear dead` |
| `toast` | `text, kind?` | `api.toast(text, {kind})` — `item info warn` |
| `prompt` | `textId ｜ null` | `TEXT.prompts[textId]` = `{action, label, tip}`: `api.prompt({action, label, tip})` puts the pill up (skipped when `action` is null) and `api.toast(tip, {kind:'info'})` shows the one-line explanation. `null` clears the pill |
| `give` | `item, n = 1` | bag += n, then `api.toast('<name>을/를 얻었습니다.', {kind:'item'})` and `api.onItem?.(id, count)` |
| `take` | `item, n = 1` | bag −= n, `api.onItem?.(id, count)` (no toast) |
| `setFlag` · `clearFlag` | `name` | state only, then `api.onFlag?.(name, value)` so the scene can show / hide actors with `when` |
| `unlockExit` · `lockExit` | `exitId, areaId?` ｜ `exitId, key, areaId?` | `api.unlockExit(exitId, areaId)` / `api.lockExit(exitId, key, areaId)`; also remembered in `state.exits` and **called again on every `area.enter` of that area** (so the scene needs no memory of its own) |
| `wakeGroup` | `group` | `api.wakeGroup(group)` |
| `spawn` | `kind, at, opts?` | `api.spawn(kind, at, opts)` — `at` = spawn name, interact / actor id, or `[x, z]` |
| `moveActor` ⏳ | `actorId, to, opts?` | `api.moveActor(id, to, opts, done)` — walk there; `opts.pose` at the end |
| `hideActor` · `showActor` | `actorId, areaId` | `api.hideActor(id, areaId)` / `api.showActor(id, areaId)`; remembered in `state.actors` and called again on every `area.enter` of that area. Wins over the actor's `when` |
| `camera` ⏳ | `shot, seconds?` | `api.camera(shot, seconds, done)` — `shot` = a name from `TEXT.shots` (described there) or `null` = back to the section rig |
| `wait` ⏳ | `seconds` | `api.wait(seconds, done)` |
| `sound` · `music` · `fx` | `name, at?` ｜ `id` ｜ `name, o?` | `api.sound(name, at)` · `api.music(id)` · `api.fx(name, o)` |
| `objective` | `id ｜ null` | `state.objective = id`, `api.objective(text, id)` — the short text under the section name |
| `chronicle` | `id` | adds to `state.chronicle` (once), then `api.chronicle?.(entry)`; without that function a notice 「연대기 — <title>」 |
| `candle` | `n` | `api.candle(n)` — `+1` = one more candle (max health), `0` = refill (rest) |
| `moon` · `ring` | `step` | `api.moon(step)` (moon cell 0–7) · `api.ring(n)` (bell-sound circle on the map) |
| `save` | — | `api.save(storyObj.save())` — **always the last step of a sequence** (the copy counts the sequence as finished) |
| `gotoArea` ⏳ | `areaId, spawn?` | `api.gotoArea(id, spawn)`; resumes on the next `area.enter` |
| `bellCross` ⏳ | `opts?` | `api.bellCross(opts)` — to the twin area at the same spot, with the "hundred years in three seconds" shot when `opts.years`; resumes on `area.enter` |
| `lockInput` | `on` | `api.lock(on)` |
| `if` | `conds, steps, elseSteps?` | — |
| `run` | `eventId` | runs another sequence's steps inline (ignores its `on` / `if`) |
| `end` | `id` | `api.end?.(id)` — end of the first release: the closing banner, the ending card (`TEXT.ending`), then the 3D chooser |

Anything the api does not have is **skipped with one warning** (`opts.warn`), and a waiting step continues at once — the story never blocks the game.

## 5. The api the runner needs from the game scene

`api` is the third argument of `story(name, data, api)`. For each call the runner looks at `api.<name>`, then `api.scene?.hud?.<name>` (UI functions), then `api.scene?.<name>`. Two exceptions: `toast` prefers `api.scene.hud.toast` (the v2 notice) over ENGINE's `api.toast` (the old shell toast); a dialogue falls back to `api.setDialog(d)` when there is no `showDialog` (the runner clears it with `setDialog(null)` when the page is dismissed). So with today's ENGINE api (`scene, lock, toast, gotoArea, fx, sound, setDialog` + `scene.hud` + `scene.wakeGroup`) dialogue, banners, notices, input lock, area changes and enemy groups already work; every row marked **new** is skipped with one warning until the scene supplies it.

| function | arguments | must do | async | status |
|---|---|---|---|---|
| `showDialog(d)` | UI_API §4 object: `{speaker, portrait, side, text, choices?, onDone, onChoice}` | open the dialogue box; call `onDone()` when the page is dismissed or `onChoice(i)` | yes (callback) | exists (UI `hud.showDialog`) |
| `banner(kind, title, sub)` | | big strip | no | exists (UI) |
| `toast(text, opts)` | | small notice | no | exists (UI `hud.toast`; ENGINE `api.toast(text)`) |
| `lock(on)` | boolean | lock hero input | no | exists (ENGINE) |
| `gotoArea(id, spawn)` | | change area; raise `area.enter` when open | yes (event) | exists (ENGINE) |
| `sound(name, pos)` · `fx(name, o)` | | | no | exists (ENGINE) |
| `wakeGroup(group)` | | wake an enemy group | no | exists (`scene.wakeGroup`) |
| `unlockExit(exitId, areaId)` | `areaId` may be another area than the current one (then only remember it) | set `exits[i].locked = null` now, and again whenever that area loads (the runner also keeps `state.exits['<area>/<exit>'] = null`; the scene may read `storyObj.exitLock(area, exit, original)` on load) | no | **new** |
| `lockExit(exitId, key, areaId?)` | | the reverse | no | **new** |
| `prompt(p)` | `{action, label, tip}` ｜ `null` | put one pill into `state.prompts` (UI_API §1) until the next `prompt` call; the scene may place it over the nearest matching interact spot | no | **new** (the field exists in the UI) |
| `objective(text, id)` | `text` may be `''` | show the line under the section name | no | **new** |
| `onFlag(name, value)` | | optional: re-evaluate actors with `when` | no | **new** (optional) |
| `onItem(id, count)` | | optional: bag screen | no | **new** (optional) |
| `spawn(kind, at, opts)` | | add an enemy / prop actor | no | **new** |
| `moveActor(id, to, opts, done)` | | walk an actor; call `done()` | yes (callback) | **new** |
| `hideActor(id, areaId)` · `showActor(id, areaId)` | | hide / show a person of that area (ignore when it is not the current area — the runner calls again on `area.enter`) | no | **new** |
| `camera(shot, seconds, done)` | | scripted camera; call `done()` | yes (callback) | **new** |
| `wait(seconds, done)` | | call `done()` after game time | yes (callback) | **new** |
| `music(id)` | area music ids + `TEXT.music` | cross-fade | no | **new** |
| `candle(n)` · `moon(step)` · `ring(n)` | | health candles · moon cell · map circle | no | **new** |
| `chronicle(entry)` | `CHRONICLE` entry | optional: chronicle screen / notice | no | **new** (optional) |
| `bellCross(opts)` | `{years?: true, to?: areaId}` | go to `area.twin` keeping `x, z` (AREA_FORMAT §3), play the crossing effect, raise `area.enter` | yes (event) | **new** |
| `save(obj)` | plain JSON object | write it to storage | no | **new** |
| `end(id)` | | end screen | no | **new** (optional) |

## 6. Events the runner listens to

Existing (ENGINE_API §6): `area.enter {area}` · `section.enter {id, from}` · `enemy.kill {enemy}` · `area.clear {area}` · `hero.dead {}` · `hero.respawn {}` · `trigger {id, event, data}` · `exit {id, to, spawn}` · `exit.locked {id, locked}` · `exit.missing {id, to}` · `play.<name>`.

**New — the scene has to raise these:**

| event | data | when |
|---|---|---|
| `interact` | `{id, kind, event, data}` | the hero uses an `interact` spot (AREA_FORMAT §5). For `kind: 'bell'` this is the long press of 「종」 in front of the bell |
| `talk` | `{id, talk}` | the hero talks to an actor. The runner plays `DIALOGS[talk]` (same as `storyObj.talk(talk, api)`) |
| `group.clear` | `{group}` | the last enemy of a group fell. If the scene cannot, the runner derives it from `enemy.kill {enemy}` (`enemy.group`) when `api.groupLeft(group)` exists and returns 0 |
| `bell.echo` | `{}` | short press of 「종」 (메아리) |
| `bell.held` | `{}` | a long ring at the bell of the queen's hall tonight while she is in her first act: the crossing is refused (11-19 STORY) |
| `boss.phase` | `{boss, phase}` | boss fight beats, PLAY: `flee` (half health: she leaves through the crack) · `driven` (beaten back in the other night) · `kneel` (ready for the knell) · `sent` (the long press of 「종」 landed) |

`area.enter` must carry `{area, era}` or the runner reads `api.scene.area.era`.

## 6b. The voice of the lines on the screen (2026-12-24, `src/v2/data/say.js`)
| Who speaks | How | Where |
|---|---|---|
| **The game to the player** | whole sentences in 합니다체, with particles and endings, no dash standing for a verb: 「낡은 은 열쇠를 얻었습니다.」, 「가까이에 적이 있어 갈 수 없습니다.」 | `toast` steps, `TEXT.prompts.*.tip` (at most 34 wide), `TEXT.system`, the lines of the shop, the bag, the map, a choice, the letters, a refusal, the words that float over a fight (「앞은 단단합니다」, 「거울이 막습니다」), `ITEMS.*.gone` (at most 24 wide), a good's `line` |
| **The tale** | the plain book voice (「…다」, 「…다.」) | talks, chronicle entries, what an item is (`desc`), titles, the big banners (「오늘 밤이 달라졌다」, 「촛불이 꺼졌다」), the ending's `cont`, `OBJECTIVES` (the goal line) |
| **A button** | the bare verb | 「쉰다」, 「맡긴다」, 「새긴다」, 「살핀다」, 「말을 건다」, 「그만둔다」 |

A line with a blank says which particle follows it: `{name}{을}`, `{title}{이}`, `{x}{은}`, `{x}{과}`; `fill()` writes the one that the word asks for (을/를, 이/가, 은/는, 과/와; a digit at the end counts as it is read). `story_check.mjs` refuses a `toast`, a `tip` or a `gone` that is not a whole polite sentence.

**`TEXT.first`** (12-24): `{ id: { action, label, tip } }` — what a player has to know the moment it happens, told once each in a game (`storyhost.js firstUse`; kept in `save.scr.first`; the id at most 11 letters). `echo`, `call`: the first short bell, the first light, before the story has taught them. `violet`: the first blow no guard stops, wound up within 400 px of him. `hurt`: his first wound. `jars`: hurt at 45 % of his health or less with a whole jar within 520 px, when he has never taken a red piece. `heal`, `mote`: his first red piece, his first blue drop. One or two whole sentences in 합니다체, 48 wide at most (two lines of the lesson panel); `action: null` = nothing to press, `label` = the thing's name, its picture in `ui/hud.js LESSON_SPRITE`.

## 7. Items · objectives

```js
ITEMS.key_silver = { id: 'key_silver', name: '낡은 은 열쇠', desc: '백 년 묵은 묘지 문 열쇠. 은은 녹슬지 않는다.', kind: 'key' };
OBJECTIVES.to_church = { id: 'to_church', text: '성당으로 간다' };     // ≤ 16 characters, shown under the section name
```

`kind`: `key` (opens something) · `tool` (stays with the hero: 종 조각, 매듭) · `keepsake` (story thing) · `food` · `letter`.

**Since 11-19 (SCREENS):** `icon` = the thing's picture in the bag and on its card - a name of `src/v2/ui/icons.js` (drawn in code; without it a pouch). `gone` = the words of the card shown when the story takes the thing away and means the player to notice (「<gone> — <name>」: `lotte_bread.gone = '먹었다'`, `bell_shard.gone = '매듭에 묶였다'`; without it a `take` is silent, as before). In the bag `food` stands in the column 「쓰는 것」, every other kind in 「이야기의 물건」 (UI_API §10.2).

## 7b. Shops — `SHOP[id]` (`src/v2/data/shop.js`, SCREENS 11-19)

```js
SHOP.rook = { id: 'rook', keeper: 'rook', title: '로크의 보따리',       // keeper = a PEOPLE id (name and bust)
  line: { now: '…', past: '…' },                                     // his line on the screen, one per night
  say: { bought: '…', poor: '…', full: '…', none: '…' },             // one short line each: a purchase and the refusals
  goods: [{ id: 'draught', name: '성수 한 병', line: '…', price: 20, limit: 2, icon: 'draught', use: 'draught' }, …] };
```

`price` in silver · `limit` = how many may be carried / kept lit at once (0 = no limit of its own) · `icon` = a name of `icons.js` · `use` = what it does; the game knows three: **`'draught'`** (carried; used by itself when the hero would fall - he stands where he is with one candle of health, untouchable for 1.2 s; it is no fall), **`'reso'`** (the resonance gauge is full at once; refused while it is full), **`'guide'`** (while the hero stays in this place - both its nights - a line under the objective names where the nearest blank can be filled, `CHRONICLE[id].place.at`; refused when no blank can be filled now). Goods today: 성수 한 병 20 (two at most) · 종 기름 12 · 길잡이 초 8. The step `['shop', 'rook']` opens the screen (UI_API §10.6) and waits until it is closed. The table is the whole economy and is meant to be changed: one pass through both nights of the village is 46 breakable things, about 44 silver (the areas' breakables × the drop table of `src/v2/play/breakables.js`).

## 8. Chronicle — `CHRONICLE[id]`

The in-game record (알베르토 신부의 연대기). An entry is either a **written line** (cannot change) or a **blank** the player fills.

```js
key_silver: {
  id: 'key_silver', order: 3, kind: 'blank',            // 'line' | 'blank'
  title: '묘지 문 열쇠',
  body: '묘지 문의 열쇠는 그 밤 뒤로 본 사람이 없다.',      // what the chronicle says before (for a blank: the gap)
  past: '그 밤 — 하드윈 1세에게 은 열쇠를 맡겼다.',        // filled: what was done that night
  now:  '오늘 밤 — 손자의 서랍에 백 년 묵은 열쇠가 있다.',  // filled: what is different tonight
  unlock: ['got_key'],                                  // conditions (§1) — when true the entry shows `past` / `now`
  show: [],                                             // conditions for the entry to be listed at all (missing = always)
}
```

**Since 11-19 (SCREENS) - fields for the book of two pages** (UI_API §10.1), filled for every entry of the first piece:

```js
bell_cracked:  { …, kind: 'line', era: 'now' },        // a written line: the page it stands on - 'past' (그 밤 · 1697) | 'now' (오늘 밤 · 1797); missing = 'now'
graveyard_key: { …, kind: 'blank',
  did: ['key_entrusted'],                              // conditions: the deed of that night is done -> the left cell is written (`past`, under `pastTitle`)
  pastTitle: '대장간에 맡긴 열쇠', nowTitle: '손자의 서랍', // the titles of the cause and of its consequence, joined across the fold
  place: { area: 'eshville_past', at: '그 밤의 대장간', if: ['fell'] } },   // where the deed is done: what Rook's guide candle names while `if` holds
```

A blank's row goes `blank` (nothing done: an empty frame and `body` as the one hinting line) → `half` (`did` holds: the left cell is written, the right one waits) → `pair` (the story's `chronicle` step has written the entry: `now` under `nowTitle`). The words 「그 밤 — 」 / 「오늘 밤 — 」 at the start of `past` / `now` are not shown in the book - the page says it. A blank without `did` goes from `blank` straight to `pair`. A written line whose `unlock` does not hold yet shows its title only.

## 9. Flags — `FLAGS[name]`

```js
square_clear: { means: '광장의 해골을 모두 쓰러뜨렸다', world: true,          // world: an area actor uses it in `when`
                set: ['ev_square_clear'], read: ['area:eshville_now/sera', 'sera.square.now'] }
```

Every flag used anywhere must be declared; `set` / `read` list sequence ids, talk keys and `area:<id>/<actor>`; the check recomputes both lists and fails when they differ (`node tools/v2/story_check.mjs --sync-flags` rewrites them).

## 10. Story state and save shape

`storyObj.state` (live) and `storyObj.save()` (a plain JSON copy):

```js
{ v: 1,
  flags: { square_clear: true, … },
  items: { key_silver: 1 },
  done: ['ev_opening', …],          // finished once-sequences
  seen: { 'lotte.fell': 2 },        // times a dialogue set was played; 'key#i' for once-variants
  chronicle: ['bell_cracked', …],   // unlocked entries, in order
  objective: 'to_church',
  exits: { 'eshville_now/to_graveyard': null },   // lock overrides
  actors: { 'eshville_past/edmund': 'hide' },     // hide / show overrides
  area: 'eshville_now', era: 'now', spawn: 'bell',
  moon: 0, ring: 0, candles: 3 }
```

`save()` while a sequence is running returns the copy taken **when that sequence started** — a cut-off scene replays from its beginning after loading, never from the middle. `load(obj)` replaces the state (unknown keys ignored, missing keys defaulted) and drops running sequences. `reset()` = new game.

## 11. Moving the staged folder into the game (main session)

**Done 2026-11-18 00:35 UTC**: the folder now lives at `src/v2/data/` (the tools default to it; `tools/v2/story_stage/` no longer exists) and the fonts were rebuilt. The steps below are kept as a record.

1. `git mv tools/v2/story_stage src/v2/data` (the folder has no imports to the outside).
2. `python3 tools/fonts/build_fonts.py` (rebuild — the story brings new Hangul; the list and count are printed by `node tools/v2/story_check.mjs`, section "fonts"), then `--check`.
3. `node tools/v2/story_check.mjs --dir src/v2/data` must still exit 0.

## 12. Hooks STORY expects from areas that are not built yet

Everything below is already written and played by the check (route A simulates these events). Names may change — tell STORY, the table in `events.js` is the only place to edit.

| area | what STORY listens to | sequences |
|---|---|---|
| `eshville_now` | **actor `hadwin`** at the smithy with `talk: 'hadwin.smithy.now'` (today only `interact smithy_door`, event `shop.smithy`, locked `not_built` — `ev_smithy_now` listens to it as a bridge; ENGINE must raise `interact` for it even though it is "not built") | grandson's drawer, 33–36 |
| `eshville_past` | **actor `elise`** near the big bell (the story shows her with `showActor('elise', 'eshville_past')` after the rescue; give her `when: 'elise_found'` or start hidden). `interact inn_door` (event `door.tavern`) and the actor `edmund` (talk `edmund.tavern`) already exist — the table scene starts from talking to him | 26–33, 114–118 |
| `graveyard_past` | **trigger `{ event: 'grave.edmund' }`** on the near side of the broken stone path (Edmund stands there: actor `edmund`, `when: 'past_gate_open'`; he hands over the road bell and the whip-ring tip appears) and **`interact { id: 'road_bell', kind: 'bell', event: 'bell.hang' }`** on the far side of the broken stone path in front of the ossuary (a whip ring to cross). After it is hung the same spot is a bell in both eras: `event: 'bell.ring'` (in `graveyard_now` always). Until then `ev_ossuary_door_past` starts the scene from `interact ossuary_door` | 58–68 |
| `belltower_now` | spawn `bottom`; trigger `{ event: 'tower.top', wake: 'tower_bats' }` at the bell; enemy group `tower_bats` (bats); actor `elise` at the rope. The fall is `gotoArea('eshville_past', 'from_belltower')` | 15–20 |
| `belltower_past` | optional. Today the two keepers' promise plays in `eshville_past` at spawn `bell` (`ev_keepers`); when the tower exists change its `match.area` and the `gotoArea` of `ev_elise_wake` | 114–118 |
| `ossuary_now` | spawn `entry`; triggers `oss.coffins` · `oss.gap` (**`once: false`**) · `oss.arena` (`wake: 'oss_arena'`) · `oss.lamp` · `boss.enter`; interact `oss.riddle` (kind `sign`), `rest` with **id `boss_rest`**, three room bells and the arena bell (kind `bell`, event `bell.ring`); actor `sera` (`talk: 'sera.ossuary'`, `when: 'sera_follows'`); the boss raises `boss.phase` | 68–114 |
| `ossuary_past` | same layout; interact `oss.wedge` (kind `pull`, the statue (석상) / wooden crate choice), four bell posts `oss.knell` with `data: { post: 1..4 }`, `oss.elise` (the sleeping girl, after the queen is sent); the same bells | 68–114 |

Flags the world may use in `when`: `door_pulled` · `street_clear` · `square_clear` (already used), `sera_follows`, `elise_found`. `street_clear` means "the main street of the night you are in is safe": it is cleared at the fall and set again when group `st_p` is cleared, so Edmund appears at the tavern door only after the fight. Area states for later (fires out after the ending): flag `bells_answered`.

Sound names the script asks for: `bell.toll` (opening) · `bell.crack`. Music ids: `TEXT.music`. Camera shots: `TEXT.shots` (eight cuts of GDD 9.2).

## 13. Status after the review (2026-11-18 00:20 UTC)

- `node tools/v2/story_check.mjs` → `OK: 0 errors, 0 warning(s)`; `node --expose-gc tools/v2/story_break.mjs` → all passed.
- Numbers: 25 people · 78 dialogue sets (161 variants, 299 pages) · 86 sequences (29 wait for areas, 6 bridges, 1 safety net) · 11 items · 24 objectives · 13 chronicle entries · 43 flags · 24 tutorial prompts · 556 distinct Hangul syllables, 11 new to the fonts (`넜닭댓둡딨밧뵌샌앓칩켠`).
- The numbers in the older status below are from before the review.

## 13b. Status before the review (2026-11-18 00:00 UTC)

- `node tools/v2/story_check.mjs` → exit 0. It checks: the folder rules (imports, no browser / Node API), every table against this document, people ↔ model and portrait files, talk keys ↔ area actors, sequence hooks ↔ triggers / interact / exits / enemy groups of the built areas (imported read-only), flags (declared, set, read, lists in sync), items (given before taken), no orphan dialogue, no unreachable sequence, the page rule (2 lines × 30), years and names written one way, button names in tutorial text, the Hangul the fonts lack, and four plays of the whole first release against a fake api: route A (as designed), route B (only built areas, through the bridges, the other branch of both choices), and both again with every callback answered later (dialogue, camera, area change). Save → load → continue is exercised three times per play.
- Outputs: `/tmp/claude-0/v2/story/transcript.txt` (route A) · `transcript_bridge.txt` (route B) · `script_owner.md` · `font_new_chars.txt` · `report.json`.
- Numbers: 25 people · 73 dialogue sets · 75 sequences (27 wait for the bell tower / ossuary / one hook, 4 bridges) · 11 items · 22 objectives · 13 chronicle entries (8 written or filled in the first release, 5 blanks stay open) · 43 flags · 24 tutorial prompts.
- Font cost when the folder moves under `src/`: 11 new Hangul syllables (`넜닭댓둡딨밧뵌샌앓칩켠`), no other new characters.

## 14. The map and the bell letters — `MAP`, `LETTERS` (`src/v2/data/map.js`, 2026-12-23)

`MAP.rings` the reach of the bells · `areas` area without its night → place · `places[]` `{ id, name, x, y, art, open?, seen: { now, past }, ring?, far? }` (conditions as everywhere; `far` = named, never entered in this chapter) · `roads[]` pairs · `bells[]` `{ id, name, place, spot (interact id), spawn, awake, post?, mine?, reach? }` · `goals` objective → `[place, era, bell?]`. **Every objective needs a goal**: `story_check` fails without one.
`LETTERS[]` `{ id, title, text }`. Step `['letter', id]` gives one: `state.seen['letter:' + id] = 1` (inside the old save shape) and `api.letter?.(id)` shows the card.

## 15. PIECE 2: the switch, three steps, hooks, growth (2026-12-23)

The plan is `docs/v2/PIECE2.md` (10.2 = this contract, 8.1 = the sequences, 9 = every id). This is what stands in the code.

### 15.1 The switch
- `src/v2/data/index.js`: `export const PIECE = 1` · `export function makeStory(piece = PIECE)` · `export const STORY = makeStory(PIECE)`. `makeStory(1)` is chapter 1 alone; `makeStory(2)` merges `p2_tables.js`, `p2_dialogs.js` (both **written by `node tools/v2/piece2_tables.mjs` out of the sheet; never edit them by hand**: change the sheet, run it, `--check` compares) and `p2_events.js` (by hand).
- In the page only `src/v2/game/piece.js` decides: `pieceOf()` = `?piece=1|2` in the address, else `localStorage['bn.v2.piece']`, else `PIECE`. `storyOf()` = the one story object of the page: `StoryHost`, the title and its pages all hold this object. **Read tables from `host.STORY` or `storyOf()`, never from `src/v2/data/text.js`.**
- What is new in the tables of piece 2: `TEXT.banners`, `TEXT.toasts`, `TEXT.attacks`, `TEXT.kinds`, `TEXT.endings { r1, r2 }` (`TEXT.ending` = r1), `TEXT.system.newer_save` (two lines), `TEXT.screens.caller / inn`, `STORY.GROWTH`, `MAP.rings` with a third ring. `PEOPLE.agnes.model` is `'agnes'` (piece 1: none).
- No chapter-2 sequence can finish before `ev_ending_home` (every one carries `done:ev_ending_home` or a flag only chapter 2 sets, or stands on something only chapter 2 has).

### 15.2 Steps, condition, state
| step | args | api call (optional: a game without it goes on, no warning) | state |
|---|---|---|---|
| `caller` | `id \| null` | `api.caller(id)` | `caller` (`'sera'`) |
| `callLevel` | `n` | `api.callLevel(n)` | `callLv` (1) |
| `playAs` | `'sera' \| 'kael'` | `api.playAs(id, done)` — **the step waits for `done`** (the swap's veil); no api or `false` = go on | `hero` (`'kael'`) |

The three are saved only when they are not the default (a save of chapter 1 keeps its shape). `host.called()` → `{ caller, level, hero }`.
- **`can:<word>`** in any `if` / `ifAny` asks `createStory(…, { can: (word) => bool })`; false when nobody answers. The host's answers are the plain object **`host.cans = { playAs: false, armour: false }`**: whoever builds the thing sets it true. `playAs` = the scene can swap the hunter for Sera (rows 52, 53, 55, 71, 72 have both sides) · `armour` = the mirror m4 shows the silver armour pass (else the hunter says what he saw).
- **`moveHero` opts `open: 'walk'`** (with `cap: 0`): behind a fade (load, crossing, arrival) he is set on the mark at once; when the picture is open he came on foot and walks there.
- **Marks.** Where a chapter-2 scene names `mark_…` it means a **spawn** of that area; a person's own id as the target of `moveActor` = back to the place the area gives him. A name the area does not have is passed over in silence.

### 15.3 Events
- The rules' new events carry one plain object (PLAY_API 16) and reach the story as that object: `light lightCount lightClear blown stilled stilledHit stilledClear bossClamp bossBind bossUnbind noBell tie` → `play.<name>` with `match: { group: 'court' }`. The list is `P2_PLAY_EVENTS`; every other rule event keeps its array `[a, b, c, d]`. In a debug tool: `scene.sim.hooks.event('light', { id, kind, group })`.
- **`card.closed { id }`**: the ending's card `id` was put away and he stays in the world. Once, after everything that was held back (15.4).
- A lesson's **`until: 'play.light:mirror'`** = it closes when the event `play.light` arrives whose data has `kind: 'mirror'`; without the colon the event alone. With `until` a press alone does not close it; `['prompt', null]` still does.

- **`section.enter` at a crossing** (piece 2): the scene feels the section before the story has heard `area.enter`, and both nights name their sections alike. The host drops that early one and has it said again right after `area.enter`: a scene with `on: 'section.enter'` + `era:` plays when he arrives by a bell. Areas need nothing for it.
- **Words of a person who is just spoken to**: a sheet block headed `[talk:<talk key of the area>]` becomes the dialogue of that key (`sister.watch`, `agnes.gate`, `sera.wall`).

### 15.4 Endings, the card, the save
- `save.ch.cards = { r1: true, … }` (piece 2 only; `ch.card` stays = r1's). After a load the LAST finished sequence with an `end` step decides; its card comes up when `cards` does not name it. Older saves: `ch.card: true`, or `why: 'end'` without `cards`, or `ev4_open` done = r1 was put away.
- **While a card is up** (from the `end` step, or from a load that owes it, until the first row is pressed) no event reaches the runner in piece 2: `host.held` keeps them in order, `host.cardClosed(id)` tells them, then `card.closed`. The second row (to the title) tells nothing.
- **A save this app does not understand** (`understands(save)` in piece.js: an area that `TEXT.areas` does not name, or `ev4_open` / `p2_open` in a game of piece 1; in the scene also an area that is not built) is never opened and never written over: title, scene and save code say `NEWER_SAVE` / `why: 'version'`.
- A group that a finished `ev4_` sequence has woken once wakes by sight after a fall, a journey or a load (`host._stirred`): `wake: 'trigger'` in the area is right and does not lock.

### 15.5 Growth
`STORY.GROWTH = { roadBells, resoBase, resoPerBell, resoCap, temper, temperMul }`. **Derived, never stored:** `host.growth()` → `{ temper, resoMax }` (piece 1: `{ 1, 3 }`; after chapter 1 with piece 2: 3.4; at the end of chapter 2: 1.15 and 3.8). ENGINE hands it to `sim.setGrowth` after every new Sim and whenever a flag of it changes.

### 15.6 Checks
**The one command: `bash tools/v2/chapter4_chain.sh <dir>`** (AUDIT, round 5): 14 steps, at the end 「CHAPTER 2 OK」 or 「CHAPTER 2 FAIL: which」 and exit 1. `SOLO=1` one browser at a time, `ONLY="beats rows"` only these. Its heart is `tools/v2/chapter4_rows.mjs`: the 87 rows of the chapter stand in a list of their own (`tools/v2/fixtures/chapter4_rows.json`); a row that is not run in the page by one of the walks fails, and so does a row that is in the data and not in the list or the other way round. **Who adds or takes out a row on purpose runs `chapter4_rows.mjs --write` and reads the difference.** Saves of the owner's app 1 inside this chapter: `fixtures/saves_p2/ob1_*` (one a room, both nights), opened by `chapter4_saves.mjs`.
`node tools/v2/story_check.mjs` (piece 1) · `--piece 2` (both ways of C6, the wood, the ways off the route, 300 wanderers each; prints what the areas still owe, `--strict` = an error) · `node tools/v2/piece2_sheet_check.mjs` (the tables and sequences against the sheet, row by row, line by line) · `node tools/v2/piece2_tables.mjs --check` · `node tools/v2/piece2_saves_check.mjs` (the four shapes, the card of r2 and the newer saves, in the page) · `node tools/v2/piece2_walk_page.mjs [--route] [--play]` (chapter 2 in the page: hot spots pressed, groups felled by the tool; `--route` tells the scene the events of rooms that are not built).

## 16. PIECE 4: tables, steps, conditions (2026-12-24)
Chapter 5 of the game, `docs/v2/PIECE4.md` (what stands there is the sheet; this section says how the code has it). `PIECE` stays 2; `?piece=4` and `--piece 4` open it. `makeStory(1)` and `makeStory(2)` are equal to their fixtures.

### 16.1 The tables
- `src/v2/data/p4_tables.js` and `p4_dialogs.js` are **written by the tool** from the sheet: `node tools/v2/piece2_tables.mjs --piece 4 --sheet docs/v2/PIECE4.md` (`--out <dir>` to try, `--check` to compare). Never by hand: a word is changed in the sheet, then the tool runs. `p4_events.js` (95 sequences) is by hand after sheet 8.1 and is compared row by row by `piece2_sheet_check.mjs --piece 4`.
- **The overlay** (`OVER4` in `data/index.js`). `dispatch()` starts EVERY sequence that matches, in the order of the tables, so three old rows fall silent in piece 4 (their files stay as they are): `ev_smithy_now` gets `ifAny: ['!p4_open', 'p4_hammer_home']` · `ev4_talk_hadwin` gets `'!p4_open'` more in its `if` (its words are a variant from then on) · `ev4_inn_again` gets `'!p4_inn_night_2'` more in its `if` and `ifAny: ['!p4_hammer_home', 'done:ev6_inn_night']`.
- **One press, one answer.** In every state that can be reached at most ONE sequence answers a press at `shop.smithy`, `inn.table`, `anchor.forge` and at the talk keys of the chapter. `story_check --piece 4` proves it over all states of the search. A new `interact` row needs the condition that shuts out its neighbours.
- **Going to the man instead of the door:** `ev6_pot_talk` and `ev6_hammer_talk` hear his talk key and run the same scene as `ev6_pot` and `ev6_hammer`.
- **`tables.variants`** in the sheet's ids: `{ "<block>": { "of": "<talk key>", "when": [conditions] } }` puts the words of `[talk:<block>]` IN FRONT OF the list of that key. A key of an older piece goes into `P4_FRONT` and `makeStory(4)` lays it in.
- **Map bells:** `MAP.bells[i]` has `area` AND `place` (`ranch` and `fort` are both the area `west`). A journey goes to `b.area ?? b.place`; the rows of piece 2 have no `area` and stay as they are.
- **`PEOPLE.hadwin1.moods.laugh`** exists in piece 4 only (first page of `ev6_let_go`).
- **`GROWTH.candles`** = the flags that give one candle each (`p4_forge_rung`, `p4_hammer_home`). `temperMul` and `resoMax` as in piece 2: derived, never stored.
- **`FLAGS[f].world / quiet`** as marked in the sheet: `world` = the picture changes, `quiet` = without the banner.
- The first guard of every `ev6_*` row that could match earlier is `p4_open` or `inn_night_1`.

### 16.2 Steps and conditions
| step | api call | goes on |
|---|---|---|
| `['hold', { who, by, max, until }]` | `api.hold(opts, done)`: the player's button is a hold; `max` seconds; ends with `play.letGo` | at `done()`; at once when the call is missing or answers `false` |
| `['heldBy', { who }]` · `['heldBy', null]` | `api.heldBy(opts or null)`: a person holds the hunter by the belt, he cannot walk · lets go | at once |
| `['reliefTell', { id }]` | `api.reliefTell(opts, done)`: the plate of this brother turns, the anvil strikes what is left | as `hold` |
| `['callLevel', n, 'bran']` | `api.callLevel(n, 'bran')`; `state.callLvs.bran = n` | at once |
| `['callLevel', n]` | `api.callLevel(n)`: Sera's number, as before | at once |
| `['caller', 'sera+bran']` | as in 15.2: `caller` replaces, it never adds | at once |

- `state.callLvs` is written into a save only once the story has touched it; `v` stays 1.
- **`can:playAs.bran`** is a word of its own (`host.cans['playAs.bran']`, false until he can be played). `can:playAs` has been true since Sera and says nothing about him. Rows with two sides: `ev6_handover` / `ev6_handover_cut`, `ev6_dawn`.
- **From `heldBy` on the attack button belongs to the scene** (`ev6_let_go`): the pages turn by themselves, the button is the whip.
- **A nested scene and its save:** `['run', 'ev6_let_go']` is the last step of `ev6_chain`, `save` the last step of `ev6_let_go`: that save counts both as done. Before it nothing of the two is kept: a load leads back to the beginning of the scene.
- `gotoArea` and `bellCross` are always the last step of a row.

### 16.3 What the host tells the story
- `play.relief { id }` = the seat of a relief is done; the row says the words, sets the flag and turns the plate. **After a load every brother who is down and whose `p4_<id>_sent` does not stand must be told again** (`_reliefs()` in game/index.js does it): without it a load in the middle of a relief is a dead end.
- **The strokes** are derived: `7 -` the number of the six `*_sent` flags; 0 once `ev6_captain` is done. The world's sound reads that, nobody stores it.
- **The knights** stand in the sheet's ids only (`knights`: id, name, prop, flag, post, strokes left); no table in `src/v2/data` repeats them. The kind is `ember_knight`; the row gives name, prop and manner. Loren and Markus may be relieved in either order, so may Ian and Dit.
- **`hideActor` / `showActor` must reach hot spots** as well as people: `oath_answer` (「답한다」) and `anchor_forge` lie on one spot. The row `ev6_oath_rope` keeps the way open when they do not.
- `chain_waves` is woken when `done:ev6_chain_talk` and not `p4_chain_cut`. A load with `p4_gareth_knelt` and without `p4_gareth_sent` finds Gareth kneeling.
- Rows the sheet had not foreseen at first: 94 `ev6_fire_waits` (the still fire is reached before its word is known) and 95 `ev6_oath_rope`.

### 16.4 The order of the flags on the main road
`p4_open` · `p4_pot_given` · `p4_slab_over` · `p4_hall_thaw` · `p4_seat_stone` · `p4_clasp_set` · `p4_bran_free` · `p4_rolf_sent` · `p4_ian_sent` / `p4_dit_sent` · `p4_scale_open` · `p4_bern_sent` · `p4_chain_cut` · `p4_hammer_lent` · `p4_loren_sent` / `p4_markus_sent` · `p4_corridor_out` · (`p4_cool_open`, a short cut, may stay shut) · `p4_gareth_knelt` · `p4_gareth_sent` · `p4_osvin_rung` · `p4_forge_rung` + `p4_bran_joined` · `p4_hammer_home` · `p4_inn_night_2`.

### 16.5 Checks
- `node tools/v2/story_walk4.mjs`: the main road in the full and in the cut version (without Bran played), the save shapes of sheet 11.1, the strays, and **the search**: every state that can be reached, each with a way on to the card `r4`. `--story` prints the road with its words; `--bran-bells` lets Bran ring; `--old` walks the older places too. The world in it (rooms, bells, doors, movers) is a small model of sheet 4, 5 and 9: **who changes a door or a way in `world/west.js` or `forge.js` changes `EDGES` / `EXITS` / `BELLS` there.** Exports for page tools: `Walk4 routes4 strays4 starts4 search4 answers4 PRESS4`.
- `node tools/v2/story_check.mjs --piece 4` runs the walks and the search as well and prints what the areas still owe; with `--strict` that is an error.
- `node tools/v2/piece2_sheet_check.mjs --piece 4 --verbose`; `--write-ids` writes `tools/v2/fixtures/piece4_ids.json`. `story_piece4.json` comes from `node tools/v2/fixtures/story_piece1_dump.mjs --piece 4`. Both may be written anew until the first app for the owner; then `frozen: true` is set in `piece4_ids.json` and a difference is an error.
