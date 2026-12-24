# AREA_FORMAT — 지역 자료 모양 (WORLD 구역)

2026-11-17 · 첫 판 (22:10 UTC). 코드 `src/v2/world/` · 검사 `node tools/v2/world_check.mjs` · 걸어 보기 `index.html?scene=v2c&area=<id>`.
이 문서만 보고 ENGINE · PLAY · UI · STORY 가 맞출 수 있게 적는다. 바꾸면 아래 "바뀐 것"에 한 줄.
(The body is in English so that every lane can read it fast. Player-visible names are Korean.)

## 바뀐 것
- 12-24 13:55 **PIECE 4, WEST** (§18): areas `west_now / _past` and `forge_now / _past` (bare), the exit `to_west` of Eshville, lists `leans suns plates grates flames stillFires`, `shutIf` / `says`, `stage.hide`, `ways`, `waits`, `twinPart`; the forge stands 300 higher than the sheet's numbers.
- 2026-12-23 (DRESS, 5차): `stage.ground`, 소품 묶음 둘(`r_*`). ENV_KIT.md 27.13
- 12-23 10:10 **PIECE 2, CONVENT-B** (§17.3): the back half of the convent and the inside of the inn are furnished in both nights; eleventh changing part `supper_table`; anchor kind `steam`; `anchor_rung` in `AREA_FLAGS` of `convent_past` and `rosehill_past`. No spawn, exit, section, enemy or spot was renamed; `inn_now`'s door and spawn moved to 120/110.
- 12-23 07:45 **PIECE 2, CONVENT-A** (§17.2): `convent_now / _past` are whole: eight rooms side by side along x, every id of the convent, both nights; `CONVENT` exports the numbers other lanes need. The validator's stand rule: a stand is also right when a fight stands within 420 of it. New tool `tools/v2/v2g_places.mjs` (pictures of places in the game's own scene, with flags and numbers).
- 12-23 05:32 **PIECE 2, HILL** (§17): the convent's hill `rosehill_now / _past` with three sections, the graveyard's side gate and `to_rosehill` (only with `p2_open`), four dead `st_deep` in Eshville 1697, stubs `convent_*` and `inn_now`, the test hall `lab2`; six lists on an area; `exits[i].lockAt` / `oneNight`, `actors[i].apart`, `enemies[i].wave` / `from`. Without `p2_open` and `sera_joined` every older area is equal to before (compared as JSON in every state).
- 11-29 15:30 **HOPFIX** (the rules: `PLAY_API.md` §14 - a body never rests inside a solid). **The meaning of `solidH` is the thing's real height again**: a low thing under a ledge or on the walk no longer has to be made a column for the rules (THINGS, the line below) - a body that comes down inside any solid, a breakable too, is carried out of it by the rules. Area data that changed, heights only, back to what every published build had: `graveyard_*` five row stones near the terrace and five on it 160 / 300 -> **60** (over their floor), two Valkrein stones 160 -> **70**, the coffin (800, 1716) 160 -> **50**; `belltower_now` goods (150, 196) 300 -> **66**, spare stairs (250, 176) 300 -> **70**, goods (120, 836) 164 -> **60** over floor 4. **The `wheelbarrow` of THINGS is no longer in `graveyard_*`** (its niche box x 1023..1093, z 962..1070 is gone: the narrow way behind the keeper's hut is open at its east end as before). Kept: `stairstump` with its top, the `blocker` x 426..478, z 1830..1850. No spawn, exit, section, trigger, actor, enemy, interact or breakable was touched; **the reach grid is identical cell for cell in all 42 area states with the rule and the real heights** (hash dump of both grids, before / after: `/tmp/claude-0/v2/hopfix/before/reach.txt`, `after/reach_rule_and_heights_only.txt`); taking the barrow out gives the graveyards back the 10 cells of its niche, (1050..1070, 990..1070), and nothing else (`after/reach.txt`). New checks: `node tools/v2/hop_check.mjs` (also check 6 of `world_verify_node.mjs`, short mode); `world_dropin.mjs` flies the rule and jumps.
- 11-29 13:30 **THINGS** (owner: "사물이나 벽면 등도"; pieces, rules and numbers: `ENV_KIT.md` §25). **No spawn, exit, section, trigger, actor, enemy, interact or breakable was renamed, moved or changed; no stone of the story was moved.** Collision that changed, all of it additive or a height: (1) `graveyard_*` while the stair is broken - the fallen stair's box (x 516..684, z 1754..1846, 70 high, no top) is now `stairstump`: x 540..660, z 1806..1850, 134 high **with `walk`** (a body off the terrace lands on it; no way up); stones, the coffin and the cross within 175 px of the terrace and three props of the bell tower are taller **to the rules only** (`solidH`); one new `blocker` x 426..478, z 1830..1850 behind the third Valkrein stone. (2) New solid props, each against a wall: `eshville_*` grindstone 2746..2792 x 225..299, anvil 2795..2851 x 259..299, trough 3300..3354 x 533..667, bench 4662..4700 x 541..639, `eshville_past` only wood pile 1190..1274 x 255..299; `graveyard_*` wheelbarrow 1030..1100 x 962..1070 (closes the east end of the 40 px corridor before the keeper's hut), wood pile 100..194 x 1160..1210. A prop part may carry **`old: true`** (tonight's state of a generated thing), `tip`, `tipX`, `sink`. **The drop-in rule** (ENV_KIT §25.1) holds for every solid placed within 160 px below an edge: `node tools/v2/world_dropin.mjs`, also check 5 of `world_verify_node.mjs`. Light: `stage.light.rimK` 1.6 -> 2.5 and `key[3]` 1.5 -> 2.0 in `eshville_past`, `rimK` 2.0 -> 2.4 in `graveyard_now`.
- 11-19 07:00 **DETAIL** (owner: "배경도 좀 더 디테일하게 … 사물이나 벽면 등도"; pieces and numbers: `ENV_KIT.md` §24). **No spawn, exit, section, trigger, actor, enemy, interact or breakable was renamed, moved or changed, and no collision box was added, moved or resized** (the 1697 screen's boxes are byte-equal to the fence it was). New stage fields, both optional: **`stage.wear: 'now' | 'past'`** (the kit dresses every wall in that night: footing, courses, proud stones, arrow loops, damp, soot, cracks, boarded windows / whitewash, plague crosses, downpipes …; the stage's front face becomes a retaining wall) and **`stage.skirtFoot`** (how far under the front edge the ground outside lies). All four area files set `wear: era`; `slice0` has none and builds as before. New in the areas, all drawing only: wall `hang` types `soot pipe washline garland tools` (+ `sign` hangs from a bracket and `ivy` has leaves that stand off the wall when the stage has `wear`); wall kit keys `loculi` (the ossuary's side walls), `slits: false`, `mend: false`, `plain: true`; floor kit key `skirt: true | 'plain' | false`; `house({ hang, plague })`; fence **`kind: 'screen'`** (the 1697 screen across the ossuary hall: same line, height and collision as `kind: 'wood'`); `deco` meshes `keptplace` (the rest spot before the last hall, (322, 2966) in both nights, on and at the foot of the rail wall), `rafters` (the keeper's hut tonight), `hedge`, `bushes`; `treeline` takes `detail`. Eshville's three ground floors bake their light on a 56 / 56 / 62 grid (was 44 / 44 / 50). `beyond.js` exports `LOW_GROUND` (124): a meadow at the foot of the front wall in Eshville and the graveyard. Candle stands (`candelabrum`, `chandelier`, `altar`, lit) are candle groups for the game's living flames (`candleSpots`). Static triangles, base state, before -> after: `eshville_now` 37,912 -> 40,551 · `eshville_past` 39,148 -> 41,326 · `graveyard_now` 25,916 -> 28,125 · `graveyard_past` 25,905 -> 27,496 · `belltower_now` 12,729 -> 13,121 · `ossuary_now` 34,463 -> 36,271 · `ossuary_past` 26,912 -> 28,831 · `slice0` 29,993 -> 29,993. Static draws per chunk unchanged (`folds.js` regenerated).
- 11-19 02:30 **CHAPTER** (the chapter audit's blockers and unfinished list). `enemies[i]` may carry **`wake: 'trigger'`** (sleeps until a trigger, the story or a blow wakes it - not by sight) and **`phase: 2`** (a boss that starts in her second act); `finishArea` now hands both on to the rules (they were dropped). What moved or changed in the areas: **`ossuary_*`** - trigger `boss_enter` is the whole last hall (x 100..1100, z 3010..3700) and `once: false`; in 1697 the arena bell has `event: 'bell.sealed'` until `queen_fled`; the queen of 1697 is `phase: 2` and no longer `active` (+ trigger `boss_hall`, the same box, `wake: 'boss'`, there only with her); the sleeping Elise is shown from the first visit (talk key `elise.asleep`); **a wooden screen** stands across the hall at z 1494 in 1697 (a `fence` of 680 between two stone stubs that stand in both nights: 160 x 20 at each side wall) - the rooms behind it are reached only by the bells beyond it, so the empty night can no longer be walked past the wailing room and Sera's lamp (`entry` of the 1697 states without the statue also seeds spawn `lamp`). **`graveyard_past`** - the three corpses of the road stand at (560, 660) (650, 560) (600, 800) (were 125-200 px from the spawn with the exit to the village right behind it: the road is a lane 204 wide, a fight there is pushed backwards and out of the area), `wake: 'trigger'`; trigger `road_corpses` at z 420..470, `once: false`. Nothing wakes them while the hero stands at the gate - they wake when he has walked on (the trigger, or the scene's near-wake within 200 px). **`validateArea`**: an enemy start with something solid (or a drop) within 20 px is an error now (it tested 14 px; no area state raised the stricter rule when it was added). **`eshville_past`** - with `elise_found` Lotte stands left of the big bell at (4104, 1436); Elise stands beside spawn `bell` at (4250, 1372) and, with `keepers_promised`, right of the bell at (4296, 1436) (talk key `elise.past`); spawn `inn` moved to (1800, 196) (it lay on the innkeeper's / Edmund's place). Static triangles: ossuary_now +60, ossuary_past +328 (chunk c2), draws per chunk and the fold plan unchanged.
- 11-18 21:40 **WORLD-LOOK** (owner: the hero hard to read in the graveyard, empty space beyond the world, flat spots). Nothing was renamed or removed; the data diff against the tree before (every area state: spawns, exits, enemies, triggers, interacts, breakables, sections, cameras) shows only: actor `trapped` (eshville_now) stands at **(2344, 262)** beside her door (was 2270, on the pull spot), and the two brazier fire anchors by the tower door follow their braziers. New, all additive: **`stage.light.key: [r, g, b, darkSideRim]` and `stage.light.rimK`** - the area's moon key and light-edge strength on characters (`src/v2/game/charr.js` `uKey` / `uRimK`; absent = as before; set in every area but slice0); graveyard fog starts behind the figures (`near` 380 -> 900 tonight, 800 -> 900 in 1697). **§16 (new): the land beyond the walls** - `src/v2/world/beyond.js` adds `deco` parts in a chunk **`far`** (one or two textures the area loads anyway; no collision, nothing reachable; same pieces in both nights): ground running into the fog, the road out of Eshville's west gate between hedges and trees, far houses, the churchyard wall, graves and firs behind the church, the lane running on to the graveyard, graves, bare trees and hills round the cemetery; the bell tower and the ossuary get the wall / rock that goes on beside their cut-open front. Kit pieces `apron ridge treeline farhouse farwall gravefield` and wall dressing `boards crack ivy drape` (`hang` types): ENV_KIT §23. Braziers: collision as wide as the bowl and 300 high (not jumpable) - `eshville_*` (2700, 262) 84 x 48, the tower-door pair moved to (3778 / 4022, 1558) in front of the buttresses (h 96, 72 x 64), `belltower_now` 80 x 60. **Rule learned the hard way: a solid box must stay clear of an enemy's start by more than the validator's 14** - a box 2 px from the plague corpse at (2700, 216) passed `validateArea` and stopped the chapter bot in 1697 (the corpse's own body is wider); keep 20+. Budgets of `world_check`: static 43,000 triangles / 32 static draws / 42 frame draws (was 35,000 / 30 / 40). Tools: `node tools/v2/look_read.mjs` (hero size and contrast per still), `node tools/v2/look_edge.mjs` (empty picture below the horizon at every standable edge + the story's camera shots). Numbers: §16.
- 11-18 17:20 **BREAK** (owner: "항아리 같은것들은 쨍그랑 소리와 함께 깨지고 랜덤으로 아이템, 돈 등이 나오면"). New area field **`breakables: [{ kind, x, z, rot?, drop? }]`** (§15) - jars, pots, urns, crates and barrels the hero breaks. They are dynamic things (drawn and collided by the game, not stage parts), solid while whole. `finishArea` gives every area the field (`[]` when it has none); `validateArea` walks the area with all of them standing and checks each one (§15.2). Every area has them now: `eshville_*` 23, `graveyard_*` 17, `belltower_now` 8, `ossuary_*` 10. **Static props taken out where a breakable stands instead**: `eshville_*` barrel (2420, 264); `eshville_now` crate (2150, 258), sacks (1960, 266) and (4340, 842), barrel (4080, 846); `eshville_past` sacks (1960, 266) and (4180, 850) - the cloth sacks a reviewer read as untextured clay jars are real glazed jars now; `belltower_now` barrels (60, 60) and (80, z2+110), crates (660, z1+96), (650, z3+110) and (80, top+60 -> a breakable at top+120, outside trigger `tower_top`). No spawn, exit, section, trigger, actor or interact was renamed or moved. `folds.js` was regenerated (two chunks fold `wood` into `planks` now).
- 11-18 14:00 **FENCE** (owner: "담장을 뚫는 버그"). Fences, railings, balustrades, stair cheeks, low walls and the cemetery gate now **collide where they are drawn** - the kit piece that draws them also pushes their collision (ENV_KIT §21). Nothing in the area shape changed (no part, spawn, exit, section or flag renamed or moved). What an area author must know: a `t:'fence'` part **is solid now** (it was drawn only: the hero stopped at the area edge 9 units behind the bars and the railing ran through his legs) - as tall as a low wall's collision (`collideH` 800 by default; a part may set its own `collideH`), so do not put a fence across a way the hero must walk; a slanted fence collides as a chain of boxes 8 long. Stair `cheeks`, a block's `balustrade` and the posts and leaves of `mesh:'cemgate'` collide too (an open gate's leaves narrow the gateway by about 14 a side: 132 free of the 160 between the old post blockers). A low wall (`style:'low'` / `rail` / `piers`) collides out to its pier caps and coping (8 beyond a face with piers, 3.5 with coping only). Check: `node tools/v2/world_fence_node.mjs` (every drawn piece, every area and geometry state, the rules' own moveXZ: the body circle r 14 may not reach into the drawn bars).
- 11-18 02:55 **WORLD-2, final re-check** — nothing in the areas changed since 02:10; §13.5 now holds the numbers measured again on the final tree (every check of §10 / §13 exits 0; `story_check` 0 errors, 28 warnings "area is built now").
- 11-18 02:00 **WORLD-2** (§13 — new section, everything below is additive; no spawn, exit, section, group or actor of the five older areas was renamed or moved). `AREAS[id](flags)` builds an area **for the given story flags** (`AREA_FLAGS`, §13.1); new interact kind **`ring`** (whip ring, §13.2) → `stage.hookPoints`; new areas **`belltower_now` · `ossuary_now` · `ossuary_past`** (§13.3); `eshville_now` actor `hadwin`, `eshville_past` actor `elise` (`when: 'elise_found'`), Edmund's `when` may be `past_street_clear`; `graveyard_*`: the ossuary forecourt is a terrace 140 above the field behind a broken stair — trigger `grave.edmund`, actor `edmund`, whip ring `depths_ring`, `interact road_bell`; new fields `area.flags`, `area.entry`, `area.knells`, `enemies[].rise`, `stage.folds`; `ENEMY_KINDS` + `banshee_queen`; draw calls per chunk went down (ENV_KIT §18). Numbers in §13.5.
- 11-18 00:50 **PROPS-VERIFY** (review by another lane, `docs/v2/ENV_KIT.md` §17). Nothing in the area shape changed. Collision boxes now match what is seen: cart `solid: 90, solidZ: 36`, `goods` `solidZ: 40`, brazier `solid: 30, solidZ: 24` (22 × 22 beside the church door, where the actors stand). The generated `lanternpost` now has its origin under the post (arm toward +x, toward −x when flipped): `LAMP` (eshville) and `LP` (graveyard) shift it by 20 so it stands where it did; **a new placement puts the POST at the part's x**. The pack's `h` is the height of the decimated model (cart 88, lanternpost 176.5, chapel 205.5, plaguepost 194.3): a part's `h` scales against that, and every generated model now starts at y = 0 (the lantern post floated 11 units).
- 11-18 00:10 **PROPS** (generated models and painted surfaces, `docs/v2/ENV_KIT.md` §16). Nothing in the area shape changed. New for whoever places props: prop names `goods` (barrels + crates + sacks), `chapel` (small tomb chapel), and the four generated gravestones behind `mesh:'grave'` / `mesh:'tomb'` (kinds `round point broken cross`; `obelisk` and `ledger` stay code-built). A part may say **`code: true`** to get the code-built version of a prop even though the pack has a generated one of that name (used for lantern and plague posts where the hero can walk behind them: the generated posts are thicker and hid him). `lit: false` on a `lanternpost` now also darkens the generated lantern glass. Fires: the visible flames are still the static `mesh:'fire'` (new leaf shapes + ground embers); **`area.anchors` of kind `fire` / `embers` / `smoke` are unchanged** — the game scene should add particles there. Placements changed: the graveyard field's three dead trees stand outside the side walls (crowns over the battlements), one `chapel` in the north-west corner, coffins bigger (`h` 58–62), `eshville_*` outskirts got `goods` instead of barrel + crate / sacks + barrel, slice0 garden angels are `h` 178 and its well `h` 120. Hidden-hero cells are equal or lower than before in every area (§12 numbers updated in ENV_KIT §16).
- 23:15 **WORLD-VERIFY** (review by another lane): `graveyard_*` inner gate wall is now a low wall with a railing (was 190 high and hid the hero behind it), the 1697 keeper's hut is lower (132 + roof 30, no chimney); burnt ruins made by `house()` always collide up to 800 (a 96-high ruin in `eshville_now` could be hopped into → the hero fell through the world); `stage.spawns[i]` now also carries `face` (§2). Numbers of the graveyard in §11 re-measured. Mismatches with ENGINE_API.md are listed in `/tmp/claude-0/v2/requests.md` (section WORLD-VERIFY) and in §12 below.
- 22:10 first version (shape and names fixed; areas arrive the same day — see §8 for what exists).
- 22:55 `graveyard_past` added (twin of `graveyard_now`).
- 22:45 areas exist and validate (`eshville_now`, `eshville_past`, `graveyard_now`, `slice0`). Corrections to the first version: static meshes are opaque (no alpha cut-outs — removed `KIT_TEX.alpha`); a texture name may be a relative path (`'../props/props_atlas'`); **a locked exit should be solid** (§3); `stage.decals[].k` has 8 kinds (§2); `anchors` kinds listed in §6; `AREAS.slice0` added so the test route also gets its baked statues (§9).

## 1. One area = one object

`src/v2/world/index.js` exports

```js
export const AREAS = { eshville_now: async () => area, eshville_past: async () => area, graveyard_now: async () => area, … };
export function validateArea(area, twin = null)   // → { errors: string[], warnings: string[], stats: {…} }   (pure JS, runs in node)
export async function validateAll()               // every area + twin consistency → { [id]: {errors, warnings, stats} }
export const ENEMY_KINDS                          // ['melee','ranged','skeleton_soldier','skeleton_mage','plague_corpse','grave_ghost','gravekeeper_armor','bat']
export const DEFAULT_AREA = 'eshville_now';
```

`await AREAS[id]()` returns a **fresh plain object** every call (safe to mutate):

```js
{
  id: 'eshville_now',                 // same key as in AREAS
  name: '에슈빌',                      // Korean, shown to the player (place name only; the night is shown by the HUD from `era`)
  era: 'now',                         // 'now' = tonight 1797 | 'past' = that night 1697
  twin: 'eshville_past',              // the same place in the other era (null if none). twin.twin === id, same spawn names, same exit ids
  room: 'street',                     // default reverb tag: street | alley | courtyard | hall | crypt | tower | field
  rooms: { square: 'courtyard' },     // per-section override (section id → tag)
  music: 'village_burning',           // music id (STORY/ENGINE map it to a track; null = keep what plays)

  stage: { … },                       // §2 — the env-kit stage, pass it to compileEnv(area.stage). This is what draws and collides.

  spawns:   { default: { x, z, face: [dx, dz], section: 'outskirts' }, from_graveyard: {…}, bell_fall: {…} },   // §3 named entry points
  exits:    [ { id, x0, x1, z0, z1, to: 'graveyard_now', spawn: 'from_eshville', label: '안개의 묘지', locked: null } ],   // §3
  actors:   [ { id, model: 'sera', x, z, face: [dx, dz], talk: 'sera.square', pose: 'idle', r: 16, solid: true } ],          // §4 people
  enemies:  [ { kind: 'skeleton_soldier', x, z, group: 'outskirts_a', active: false, yard: false } ],                        // §4
  triggers: [ { id, x0, x1, z0, z1, event: 'bell.first', once: true } ],                                                     // §5
  interact: [ { id, kind: 'bell', x, z, y: 0, r: 70, label: '종', event: 'bell.ring' } ],                                    // §5
  anchors:  [ { id, kind: 'fire', x, y, z, size: 1.0, light: true } ],                                                       // §6 effect anchors
  camera:   { outskirts: { yaw, pitch, dist, lookY, … }, street: {…} },                                                      // §7 (same objects as stage.sections[i].cam)
}
```

Units and axes are the charter's: logical px, x right, z into the screen, y up; a person is about 104 tall. All positions are **feet positions on the ground**; `y` may be omitted (= ground height at x,z from the kit's collision).

## 2. `stage` — the env-kit stage (unchanged format)

Exactly the format of `src/v2/env/stage_slice0_env.js` (docs/v2/ENV_KIT.md §4): `{ id, name, start, goal?, sky, fog, light, sections, spawns, chunks, parts, decals }`.

- `compileEnv(area.stage)` (from `src/v2/env/build.js`) → `W` (boxes, lights, sections, spawns, fog, light, sky, `env{meshes, bounds, decals, fx, stats}`). Nothing else is needed to draw and collide.
- The area loader **fills three stage fields from the area fields**, so you never have to merge by hand:
  - `stage.start` = `spawns.default` (`{x, z}`)
  - `stage.spawns` = `enemies` mapped to the kit/B spawn shape `{ kind, x, z, yard, active, group, face }` (what `Sim` already reads from `W.spawns`; `face` = the enemy's `face` or null)
  - `stage.sections[i].cam` = `camera[section.id]`
- Textures: `W.env.stats.textures` lists the texture names the meshes use. A name is either a v1 tile (`flag block brick wood dirt`) or a kit file at `assets/v2/env/<name>.webp`. **One name is a relative path: `'../props/props_atlas'`** = `assets/v2/props/props_atlas.webp`, the atlas of the baked props. ENGINE's current loader (`ASSET_ROOT + 'v2/env/' + n + '.webp'`, `KIT_TEX[n]?.repeat ?? true`) already loads it correctly — the browser resolves the `..`. Everything in the static meshes is opaque; there are no alpha cut-outs.
- **Baked props** (angel statue, gargoyle, dead tree — and generated models later) come from `assets/v2/props/props.bin`. It must be in memory before `compileEnv`: `AREAS[id]()` does that (`ensureWorldAssets()`). If it is missing, low-poly stand-ins are used and nothing breaks.
- Ground decals `stage.decals[] = { k, x, z, rx, rz, y?, a? }`, `k` ∈ `moss puddle stain crack scorch ash leaves straw`. The sprite sheet for all eight is drawn by `drawDecalSprites(ctx, ox, oy)` in `src/v2/env/decals.js` (4 × 2 cells of 128 px; default alphas in `DECAL_ALPHA`). ENGINE's own copy knows only the first three — unknown kinds are skipped, so areas still load; importing the shared function shows all of them.
- No flat cards: areas made by WORLD contain **no** `prop` with `img` (W.sprites has no `kind:'prop'`). Statues, gargoyles, bells … are baked 3D props inside `W.env.meshes`.
- Sections: `{ id, label (Korean), x0, x1, z0, z1, cam, room? }`. Every walkable spot is inside exactly one section.

## 3. Spawns and exits

- `spawns[name] = { x, z, face: [dx, dz] (unit vector the hero looks along), section }`. `default` always exists. Entering an area with an unknown spawn name falls back to `default`.
- `exits[i] = { id, x0, x1, z0, z1, to, spawn, label, locked }` — an axis-aligned box on the ground. When the hero's feet are inside and `locked` is null → `gotoArea(to, spawn)`. `locked` is a string key (e.g. `'key_graveyard'`, `'story:bell_tower'`); STORY decides when it opens. **While locked, ENGINE should treat the exit box as solid** (the gate or door prop stands there; there is no other collision for it) and raise event `exit.locked {id, locked}` when the hero pushes against it. `locked: 'not_built'` = the target does not exist yet. Optional `lockAt: { x0, x1, z0, z1 }` (2026-11-18): the place where the lock is felt when the gate that shuts the way stands in front of the exit box (Eshville's cemetery gate: the shut leaves are 210 px before the box at the end of the lane) — ENGINE raises `exit.locked` when the hero comes within 36 px of the exit box **or of `lockAt`**. It is null once the gate is open. The exit box itself must stay the same in both nights (twin rule below).
- Areas not built yet still appear as `to` targets; check `AREAS[to]` before travelling (if missing: toast the `label` and stay).
- Twin rule: an area and its twin have the same spawn names at the same coordinates (the bell crossing keeps `x, z`): `gotoArea(area.twin, null, { keepPosition: true })` is always safe — the layout (floors, walls, collision of buildings) is generated from the same function for both eras; only dressing, lights, people and enemies differ. Props that block the way in one era only are kept off the main path (validated: every spawn/exit is reachable in both eras).

## 4. People and enemies

- `actors[i] = { id, model, x, z, face, talk, pose, r, solid }` — `model` is a file id in `assets/v2/char3d/` (`alberto edmund elise hadwin hadwin1 lotte marta rook sera villager_f villager_m`), `talk` is a STORY dialogue key (WORLD invents readable keys like `'sera.square.now'`; STORY may rename — tell WORLD), `pose` is a clip hint (`idle | talk | kneel | sit | lantern | work | cower`), `r` = talk/collision radius (default 16), `solid` (default true) = the hero cannot walk through. Optional: `tint: [r,g,b]` (villager colour per era), `when: 'flag'` (STORY flag; absent = always).
- `enemies[i] = { kind, x, z, group, active, yard, face, wake?, phase? }` — `kind` ∈ `ENEMY_KINDS`. `wake: 'trigger'` = not woken by sight (a trigger's `wake`, the story's `wakeGroup` or a blow wakes it); `phase: 2` = a boss in her second act. `group` = a name; enemies of one group wake together and `triggers` may reference it (`wake: 'group'`). `active: true` = already hunting when the area loads. `yard: true` = counts for "clear the arena" (kept from the prototype). `bat` may stand over a pit (it flies); every other kind must stand on reachable ground. `face` = `[dx, dz]` the way a sleeper looks; **without it he looks toward the area's default entry turned by his own ±70°** (a hash of his place — a square full of sleepers all looking one way read as a formation; the owner, 2026-11-18). Give `face` where the picture needs it (a guard at a door, a figure at a grave).
- Old kinds `melee` and `ranged` stay valid (prototype rules map them to the skeleton soldier / mage).

## 5. Triggers and interactables

- `triggers[i] = { id, x0, x1, z0, z1, event, once = true, wake?: group, data? }` — when the hero's feet first enter the box, raise story event `trigger {id, event, data}` (ENGINE_API §6). `wake` activates an enemy group. **Since 2026-11-18 a `wake` trigger also goes off when the hero comes within 200 px of a sleeping member of its group (in sight, on his level), from any side** — he may arrive behind the trigger's line by a bell crossing, a save or another entrance; the event is the same (`trigger {…, near: true}`), so place the box where the story wants the event on the normal way in and trust the group to wake anywhere else. An arena group (`yard: true`) whose trigger went off on an earlier visit wakes the same way.
- `interact[i] = { id, kind, x, z, y?, r, label, event, locked?, data? }` — `kind` ∈ `bell | door | sign | chest | lever | grave | rest | shop | pull` (`grave` = a nameless grave to carve, `rest` = candle/rest spot, `pull` = something the whip pulls). The hero within `r` of `(x, z)` may use it → event `interact {id, kind, event, data}`. `label` is Korean (button caption). The prop itself is already in the stage; `interact` only says where the hot spot is.

## 6. Effect anchors (fires, smoke, mist) — not baked brightness

`anchors[i] = { id, kind, x, y, z, size, light, group? }`, `kind` ∈ `fire | embers | smoke | mist | candle | glow_red | fog_bank | leaves`. The stage already contains the matching **light** (baked into vertex colours and readable by `lightAt` for characters) and a flickering glow sprite; the anchor is where ENGINE's fx should emit particles (`docs/v2/FX.md`). An area renders correctly with anchors ignored. `eshville_now` fires are anchors + lights, so the "fires go out" village state later = same stage without them (`stage` is produced by a function of flags — §8).

## 7. Camera rigs

`camera[sectionId]` = the prototype rig object (`{ yaw, pitch, dist, lookY, leadX, leadZ, minX, maxX, zFollow, yawLead, tallK, center }`, radians) — the same object as `stage.sections[i].cam`. Rule kept from the kit: nothing taller than the camera path between camera and play space; overhangs only above head height (80).

## 8. Areas (status)

| id | name | era | twin | what is there |
|---|---|---|---|---|
| `eshville_now` | 에슈빌 | now | `eshville_past` | burning outskirts (2 groups of skeleton soldiers) → main street (inn, house with the trapped villager = `interact trapped_door` kind `pull`, smithy; soldiers + mages) → square with the well (arena group `sq`, Sera + the wounded man appear `when: 'square_clear'`, Rook's corner) → church front on a terrace (Alberto, Elise, the big bell = `interact big_bell`, rest candles, bell tower door = exit `to_belltower`) + the graveyard road and gate (exit `to_graveyard`, locked `key_graveyard`) |
| `eshville_past` | 에슈빌 | past | `eshville_now` | the same layout, cool moonlight, thatch, harvest stalls, plague posts and black flags, candles; plague corpses in three groups; Lotte at the tower door, Edmund at the tavern door, Hadwin I at the smithy, two villagers at the stalls, Rook in the same corner |
| `graveyard_now` | 안개의 묘지 | now | `graveyard_past` | road between grave gardens (soldiers, bats) → inner gate (elite `gravekeeper_armor`, rest candles) → grave field with solid stones in rows, the four Valkrein stones (`interact valkrein_stones`), two nameless graves to carve (`kind: 'grave'`), ghosts, mausoleum = exit `to_ossuary` (locked) |
| `graveyard_past` | 안개의 묘지 | past | `graveyard_now` | the same layout, tended: upright stones, three Valkrein stones (the fourth is not there yet), warm lanterns, the keeper (`actors keeper`, model `villager_m`) at his lit thatched hut — the hut is a roofless ruin tonight; plague corpses on the road; the nameless graves are `kind: 'grave'` here (carve) and `kind: 'sign'` tonight |
| `slice0` | 시범 구간 | now | — | the old test route as an area object (v2c default, v2bench uses the prototype stage directly) |

| `belltower_now` | 종탑 | now | — | the climb inside the bell tower: five floors, stairs and ledges at alternating ends, three broken floors to jump, the bats' roost, the bell chamber with the big bell, the rope and Elise (§13.3) |
| `ossuary_now` | 배웅의 납골당 | now | `ossuary_past` | the same nine rooms under a hundred years of coffins and bones; the coffin corridor is walled up by coffins; the Banshee Queen in the last hall (§13.3) |
| `ossuary_past` | 배웅의 납골당 | past | `ossuary_now` | a candle-lit chapel cave in use: candelabra, new coffins on trestles, the statue-or-crate choice at the gap, four empty bell posts (§13.3) |

Section ids: eshville `outskirts street square church graveroad`; graveyard `road field`; belltower `stairs top`; ossuary `entry coffins wedge arena lamp riddle rest boss posts`. Spawn names: eshville `default from_west from_graveyard from_belltower bell inn square`; graveyard `default from_eshville from_ossuary gate`.
Exit targets named but not built: `belltower_past`, `stable_*` (`belltower_now` and `ossuary_*` exist since WORLD-2). Place names use only glyphs the fonts have (font check passes; no name had to be changed).

## 9. What ENGINE has to do to load an area (short)

1. In `src/v2/game/seams.js`: `export const WORLD_LOADER = () => import('../world/index.js');` — the file exists now. Route the default too: `AREAS.slice0` returns the test route **after** the baked props are loaded (calling `compileEnv(STAGE)` directly before `ensureWorldAssets()` gives low-poly stand-in statues).
2. `const area = await AREAS[id]()` → `const W = compileEnv(area.stage)`. Textures: every name in `W.env.stats.textures` (§2 — no loader change needed). Meshes: `W.env.meshes[i] = { chunk, tex, data, count }` as today, chunk bounds in `W.env.bounds`.
3. Hero at `area.spawns[spawn ?? 'default']`, looking along `face`. Note `compileEnv` puts the hero start at `spawns.default`; for another spawn set the hero position after `new Sim`.
4. `Sim` gets `W`; enemies are in `W.spawns` as `{ kind, x, z, y, yard, active, group }` with the six real kinds. People from `area.actors` (honour `when`). Exits (solid while locked) / triggers / interact: test the hero's feet each tick.
5. Reverb: `area.rooms[section.id] ?? area.room`. Music: `area.music`. Effects: `area.anchors` (§6).
6. Budgets measured in scene v2c (headless, fold_open): see §11.

## 10. Validation and tools

- `validateArea(area, twin)` (pure JS): required fields, Korean name, era, **no flat prop cards left**, the stage itself (`validateEnv`), then a breadth-first walk on a 20-unit grid over **the kit's own collision** (`W.boxes`: floors, walls, raised pavements, door steps, prop footprints; steps up to the jump height) from `spawns.default`:
  every spawn reachable and inside the section it names · every exit / trigger box contains reachable ground · every actor stands on ground, not inside a wall or prop, and the hero can get within talking distance · every enemy (except `bat`) stands on reachable ground · every interact has reachable ground within its radius · ids unique, kinds known, groups referenced by `wake` exist · twin: points back, other era, same spawn names and coordinates, same exit boxes, same sections, **same floors and building footprints**.
- `node tools/v2/world_validate.mjs` — all areas in node (0.5 s). `node tools/v2/world_check.mjs` — validation + scene v2c on fold_open and phone2: opens each area, 0 page errors, per-spot numbers against budgets (static ≤ 35,000 triangles, frame ≤ 40 draw calls, textures ≤ +8 MB over the test route), and **a bot walks from the default spawn into every exit box** (route from the same reach grid), then captures to `/tmp/claude-0/v2/world/shots/`; `python3 tools/v2/world_sheet.py` makes the sheets.
- Walk an area today: `index.html?scene=v2c&area=eshville_now` (`&spawn=square`, `&peace=1` = no enemies, `&areanav=0` = do not follow exits). Prototype rules: the six kinds are mapped to the prototype's melee / ranged, people are not drawn (v2c has no actor renderer), exits to built areas reload the scene in the target area, locked exits are only announced.
- Look without the game: `tools/v2/env_view.html?area=eshville_past` (section camera buttons), `?mode=gallery` (every prop).

## 11. Numbers (scene v2c, headless fold_open, 2026-11-17 22:44 UTC)

| area | static triangles (whole area) | chunks: triangles / draw calls | worst view: static triangles · frame draw calls | lights | GL textures vs test route |
|---|---|---|---|---|---|
| `eshville_now` | 33,840 | out 5,545 / 10 · street 6,956 / 10 · east 21,339 / 13 | 33,840 · 37 (street by the inn: all three chunks in the frustum) | 55 | 35.8 MB (+5.4) |
| `eshville_past` | 34,455 | out 6,028 / 11 · street 6,779 / 11 · east 21,648 / 13 | 34,455 · 39 | 59 | 37.1 MB (+6.7) |
| `graveyard_now` | 21,473 | road 7,447 / 7 · field 14,026 / 12 | 21,473 · 23 | 9 | 33.1 MB (+2.7) |
| `graveyard_past` | 21,520 | road 7,462 / 7 · field 14,058 / 13 | 21,520 · 24 | 10 | 34.4 MB (+4.0) |
| `slice0` (test route) | 29,045 | street 10,961 / 9 · north 18,084 / 10 | 29,045 · 32 | 43 | 30.4 MB |

Frame numbers include the hero model (19,638 triangles, 4 draws). Headless Chromium is a software renderer: frame times there say nothing about the device.

## 12. Review (WORLD-VERIFY, 2026-11-17 23:00–23:20 UTC)

Tools: `node tools/v2/world_verify_node.mjs` (no browser: an independent walk flood with the rules' own `moveXZ` on a 10-unit grid, open edges, props without collision on walkable ground, lights under the floor, camera rays from the section rig to the hero's feet / chest / head against the static meshes) · `node tools/v2/world_verify_shot.mjs` (scene v2c on fold_open and phone2 with **real touch events** on the virtual stick: a push from every spawn, the last stretch into every exit box; worst view over a lattice of standable spots; captures; enter / leave five times) · `node tools/v2/world_verify_owner.mjs` (owner sheet).

- Collision: no standable cell outside a section in any area; no open edge into nothing left (one was found and closed: the 96-high burnt ruin at x 360..520, z 300 in `eshville_now` — anything lower than about 130 can be hopped over: jump apex 112 + step 18. **Rule for new areas: every wall the hero must not cross needs `h` ≥ 130 or `collideH`.**)
- Props without collision that the hero walks through: the open cemetery gate leaves (`cemgate`, by design) and ground candles (5 places). The coffin at `graveyard_*` (300, 1300) had no collision either — it is a solid prop now. Roadside graves, trees and the angel in the non-walkable gardens stand on visual-only floors at y 0 (fine).
- Lights under the floor: none. Fires at y 70 / 72 on the outskirts are on the ruin's wall top (intended).
- **Hero hidden by the world** (all three rays blocked, worst of both facings, fold_open / phone2): `eshville_now` 317 / 323 of 13,386 cells (2.4 %), `eshville_past` 425 / 428 of 13,201 (3.2 %), `graveyard_now` 538 / 597 of 5,741 (9.4 %; was 1,131 = 19.7 %), `graveyard_past` 649 / 713 (11.3 %; was 1,301 = 22.7 %), `slice0` 311 / 344 of 7,786 (4.0 %). Left in the graveyard: behind each gate post (70 × 300), behind the dead trees and tall angels, a narrow band behind the hut. In `slice0` the two garden angels (now meshes, as big as the old cards) hide about 100 cells each. Left in Eshville: behind the big bell and the terrace statues, along the east wall of the grave road.
- Spawn `bell` (4200, 1390) faces the bell 16 units ahead on purpose; every other spawn has free ground along its `face`.
- GL resources: enter / leave ×5 in `eshville_now`, `graveyard_now`, `slice0` — `__v2` gone and the GL canvas removed every time, texture and buffer bytes identical on every re-entry, 2 DOM canvases throughout.
- Known gaps the format has (see requests.md): no way to unlock an exit, no `keepPosition` in ENGINE's `gotoArea`, `AREAS[id]()` takes no flags although §6 speaks of village states, `locked: 'not_built'` reads as a normal lock in ENGINE.

> **Changed 2026-11-18 (WORLD-3, §14):** tower and graveyard stairs rebuilt (rise ≤ 18, tread > 14); `bell_arena` moved to the right wall (1082, 3250); knell posts at z 3872 (hot spots unchanged); `ossuary_past` + `wedge_wood` locks `bell_riddle` / `bell_arena` (`event: 'bell.locked'`); `nearestFreeSpot()`; `world_verify_node` fails over hidden-hero limits.

## 13. WORLD-2 (2026-11-18): area states, whip rings, the bell tower and the ossuary

Code `src/v2/world/{index,eshville,graveyard,belltower,ossuary,reach,folds}.js`, props `src/v2/env/props3.js`. Checks: `node tools/v2/world_validate.mjs` (every area in its base state **and in every flagged state**), `node tools/v2/world_check.mjs` (browser: + flagged states, the tower climb, the drop test), `node tools/v2/world_folds.mjs --check`.

### 13.1 Area states — `AREAS[id](flags)`

```js
const area = await AREAS.graveyard_now({ bell_hung: true, ossuary_open: true });   // no argument or {} = the base state (nothing done yet)
export const AREA_FLAGS   // { areaId: [flag, …] } — the story flags that change what the area is built from
export function areaStates(id)   // [{}, {flag: true} for each flag, all flags together] — what validateAll() walks (wedge_stone and wedge_wood never together)
export const stateName    // (flags) => 'base' | 'bell_hung+ossuary_open'
area.flags                // the flags the area was built with (a copy)
```

Unknown flags are ignored, so the scene may pass its whole flag table. A state changes **stage parts, collision, lights, anchors, actors, enemies, exits' `locked`, interacts** — never a spawn name, an exit id or box, a section, or (in twins) the shared floor plan. To apply a flag the scene rebuilds the area (`AREAS[id](flags)` + `compileEnv`, about 0.1–0.3 s in node) and keeps the hero where he stands. Scene v2c: `?area=<id>&flags=a,b`.

| area | flag | what it changes |
|---|---|---|
| `eshville_now` | `door_pulled` | the door of the house with the trapped villager stands open (the actor `trapped` already has `when: 'door_pulled'`) |
| | `gate_open` | the cemetery gate is drawn open, its collision is gone, exit `to_graveyard` is not locked (`locked: null`; shut = `key_graveyard`) |
| | `promise` | Elise is gone from the church front (she is up the tower, then lost in 1697) … |
| | `elise_home` | … and back again (`promise` + `elise_home` = she stands there) |
| | `bells_answered` | after the ending: every fire is out (no `fire` / `embers` anchors, no flame meshes, no fire lights — `smoke` anchors where the big fires were), cool moonlight and fog, no enemies (triggers keep their ids but wake nobody) |
| `eshville_past` | `past_gate_open` | the cemetery gate of 1697 open, exit `to_graveyard` unlocked (shut = `past_gate`) |
| | `past_street_clear` | nothing is built differently. **Passing this key at all** (true or false) makes Edmund's `when` `'past_street_clear'` instead of `'street_clear'`: the two meanings of `street_clear` (Marta tonight, Edmund in 1697) are then separate flags. A scene that never passes the key gets the old name, as before |
| `graveyard_now` | `bell_hung` | the road bell has hung in front of the ossuary for a hundred years: **the broken stair is whole tonight** (a `stairs` part instead of the rubble heap), the post carries a rusted bell, `interact road_bell` (`bell.ring`) exists |
| | `ossuary_open` | exit `to_ossuary` and `interact ossuary_door` are not locked |
| | `carved_a` · `carved_b` | a nameless grave that was given a name in 1697: candles on it, and its ghost is gone from group `ghosts` |
| `graveyard_past` | `bell_hung` | the post carries the new bronze bell, `interact road_bell` changes from `bell.hang` (label 「길종 걸기」) to `bell.ring` (「종 치기」). The stair stays broken in 1697 |
| | `carved_a` · `carved_b` | candles on the carved grave |
| `belltower_now` | `fell` | after the bell cracked: no Elise at the rope, no bats, no triggers |
| `ossuary_past` | `wedge_stone` · `wedge_wood` | what was pushed into the gap (§13.3): the statue on its plinth, or the wooden crate — the gap is bridged |
| | `knell_1` … `knell_4` | that bell post carries its knell (`area.knells[i].hung`) |
| | `queen_fled` | the Banshee Queen is here (she fled across the bell; `active: true`), unless `queen_sent` |
| | `queen_sent` | no boss |
| | `elise_found` | the sleeping girl and `interact oss_elise` are gone |
| `ossuary_now` | `wedge_stone` | the statue still stands in the gap — bridged tonight too (stone stays) |
| | `wedge_wood` | a heap of rot at the bottom of the gap — **not** bridged (wood rots) |
| | `knells_hung` | the four posts carry rusted knells |
| | `queen_sent` | no boss, no `boss.enter` trigger |

`when` flags on actors (the scene asks the story): `door_pulled` `street_clear` `square_clear` `sera_follows` `elise_found` `past_gate_open` `queen_sent` (+ `past_street_clear`, see above).

### 13.2 Whip rings — interact kind `ring`

```js
{ id: 'depths_ring', kind: 'ring', x: 644, z: 1866, y: 140, h: 150, r: 300, label: '채찍 걸기', event: 'ring.hook', landing: { x: 600, y: 140, z: 1905 } }
```

- `x, z` = where the ring's post stands, `y` = the ground under the ring, `h` = height of the ring's centre above `y` (default 150), `r` = from how far the prompt may be offered (the rules' own range is `hookRange` 330), **`landing: {x, y, z}`** = where the hero's feet come down (validated: ground exists there at that height, nothing solid, a warning beyond 330 from the ring).
- `finishArea` copies every ring into **`stage.hookPoints = [{ id, x, z, y, h, to: [x, z] }]`** — exactly what `src/v2/play/sim.js` reads as `W.hookPoints` (PLAY_API: `hero.hookId` = the ring in reach). Nothing else is needed from the scene; `interact` is only the hot spot for the prompt.
- The prop is `mesh: 'whipring'` (`src/v2/env/props3.js`): a thick iron ring on a bracket with a pale bell-silver line of light, a glow sprite and a small light pool — readable at night in both eras. `mount: 'post'` (default) | `'wall'` | `'hang'` (`drop` = chain length), `lit: false` = dead ring, `c` = colour (`RING_GLOW`).
- Placed where GDD 9.1 teaches and uses the hook (minute 58–68): **`graveyard_past` and `graveyard_now`, on the edge of the ossuary terrace above the broken stair**. Edmund hands over the road bell at its foot (trigger `grave.edmund` on the near side, box 480..720 × 1640..1700), the ring lifts the hero onto the terrace, the bell post stands at (500, 1940).
- Reachability (`reach.js`): a ring within 300 of reachable ground makes its landing reachable; a crossing at a `bell.ring` interact carries the flood to the same x, z in the twin night and back (both nights are flooded together). The validator therefore accepts places that are only reached by the whip or through the other night.

### 13.3 New areas

**`belltower_now`** (GDD 9.1 minutes 15–20). 720 wide. Floor k (k = 0…4) is a slab from the ground up, 136 higher and 160 deeper into the screen than the one before, so the raised camera reads the whole climb and nothing in front is taller than what stands behind it; the bell chamber is floor 5 (y 680, z 880…1280).
- way up: stone stair (right) → floor 1 (gap) → wooden stair (left) → floor 2 (the bats' roost under floor 3's edge) → ledge half a floor high (right) → floor 3 (gap) → wooden stair (left) → floor 4 (gap) → ledge (right) → the bell chamber. A floor edge is 136 high: it cannot be hopped (jump 112 + step 18), the stairs and ledges are the way.
- **a fall lands on the floor below** — a gap is a notch whose ground is the lower floor, every x, z of the tower has ground at y ≥ 0, there is no pit (`world_check` drops the hero on a 60-unit lattice over the whole tower: 252 of 252 land on a floor, unhurt).
- sections `stairs` (z < 880) · `top`; spawns `default` = `bottom` (360, 80) · `top` (360, 940); exit `to_eshville` → `eshville_now` spawn `from_belltower`; triggers `tower_roost` (`tower.roost`, wakes group `tower_roost`: 2 bats) and **`tower_top` (`tower.top`, wakes `tower_bats`: 5 bats, `yard`)**; actor **`elise`** at the rope (232, 1102), talk `elise.promise`; anchors: two brazier fires, a dust shaft, the red moon. The fall itself is the story's `gotoArea('eshville_past', 'from_belltower')`.
- `eshville_now` exit `to_belltower` (spawn `bottom`) now has a target. `belltower_past` is not built (`eshville_past` still warns).

**`ossuary_now` / `ossuary_past`** (GDD 4, 9.1 minutes 68–114) — one layout function, two nights; one hall 1000 wide going into the screen, rooms told apart by floor, low banks and dressing (no wall across: the camera rule).

| section (label) | z | both nights | 1697 | tonight |
|---|---|---|---|---|
| `entry` (납골당 어귀) | 0–400 | exit `to_graveyard` (→ spawn `from_ossuary`), two mourner statues, bell `bell_entry` | candelabra | bone heaps, mist |
| `coffins` (관의 복도) | 400–1000 | low banks left and right, skull niche walls, bell `bell_coffins` | new coffins on the banks, candles | **walled up by stacked coffins** (z 640–770): cross at `bell_entry`, walk through in 1697, cross back at `bell_coffins`; trigger `oss.coffins` (wakes `oss_hall`: 2 soldiers, `rise`) |
| `wedge` (틈의 방) | 1000–1500 | the gap z 1200–1400 (a fall = the pit rule) | `interact oss_wedge` (kind `pull`, 「밀어 넣기」, event `oss.wedge`); the statue on its plinth (290, 1130) and the crate (910, 1130) stand ready | trigger `oss.gap` (**`once: false`**); the statue in the gap / a heap of rot |
| `arena` (곡하는 방) | 1500–2100 | the altar | lit altar, a coffin on trestles | trigger `oss.arena` (wakes `oss_arena`: 3 ghosts + 2 mages, `yard`) |
| `lamp` (등불대의 방) | 2100–2450 | the lantern stand (780, 2280) | | trigger `oss.lamp`; actor `sera` (`talk: 'sera.ossuary'`, `when: 'sera_follows'`) |
| `riddle` (석관의 방) | 2450–2800 | three sarcophagi, bell `bell_riddle` | | `interact oss_riddle` (kind `sign`, event `oss.riddle`) |
| `rest` (문 앞) | 2800–3000 | two waist-high fire posts and low rail walls = the door of the last hall | `interact past_rest` | **`interact boss_rest`** (kind `rest`) |
| `boss` (맨 안) | 3000–3700 | flat 1000 × 700, wall piers only (nothing to stand behind), the arena bell `bell_arena` in the middle (600, 3350) | the queen when `queen_fled` | trigger `boss.enter` (wakes `boss`: `banshee_queen` at (600, 3600)) |
| `posts` (종 기둥의 회랑) | 3700–3900 | four knell posts (250 / 480 / 720 / 950, 3790), the sealed crypt door, two chandeliers | `interact knell_1…4` (kind `bell`, event `oss.knell`, `data: { post }`); actor `elise` (`when: 'queen_sent'`) + `interact oss_elise` | |

- spawns (both nights, same x, z): `default` = `entry` (600, 110) · `wedge_far` (600, 1450) · `lamp` · `rest` · `boss` (600, 3120). Bells: every `kind: 'bell'` with `event: 'bell.ring'` is a crossing spot.
- `area.knells = [{ post, x, z, y, h, hung }]` — the knell bells the whip strikes in the fight (for PLAY / the scene). `area.entry = ['wedge_far']` while nothing bridges the gap: spawn names that lie behind something shut in this state (the validator starts its flood from them too; `eshville_*` uses it for `from_graveyard` behind the shut gate).
- music ids `ossuary_now` / `ossuary_past`; room tags `crypt` (hall rooms: `arena boss posts` = `hall`).

### 13.4 Small additions

- `enemies[i].rise: true` → `stage.spawns[i].rise` (PLAY: lies in the ground until the hero is near). `ENEMY_KINDS` has `banshee_queen` (prototype rules map it to `melee`).
- A stage part may carry `state: '<flag>'`: it exists only in that story state of one night (the rebuilt stair) and is left out of the twin floor-plan comparison.
- `stage.folds` (filled from `src/v2/world/folds.js`): which small materials of a chunk are drawn with a look-alike texture (ENV_KIT §18). `compileEnv` reads it; a stage without it compiles exactly as before.
- Collision boxes from `compileEnv` all have the same keys in the same order (`uniformBoxes`, requests.md core-verify).
- Prop names new in `props3.js`: `whipring roadbell footbridge towerface beam rope roost debris rubble stoneblock` (code-built) and, from the pack, `sarcophagus coffinstack bonepile skullwall candelabrum chandelier altar mourner cryptdoor stairs stall2 wreck2` (`stall` / `wreck` / `niche` use the generated `stall2` / `wreck2` / `skullwall` when the pack has them; `code: true` keeps the code-built one).

### 13.5 Numbers (node + scene v2c, headless fold_open, final tree — measured again 2026-11-18 02:47–02:55 UTC)

| area | static triangles: base state · heaviest flagged state | chunks: triangles / static draws | worst view: static triangles · static draws · frame draws | lights | GL textures vs test route (50.2 MB) |
|---|---|---|---|---|---|
| `eshville_now` | 34,909 · 34,915 (`door_pulled`) | out 6,228 / 9 · street 7,111 / 10 · east 21,570 / 11 | 34,909 · **30** · 35 (the street by the inn: all three chunks) | 56 (45 with `bells_answered`) | 55.5 MB (+5.3) |
| `eshville_past` | 34,957 · 34,957 | out 6,072 / 9 · street 7,101 / 10 · east 21,784 / 11 | 34,957 · **30** · 35 | 59 | 56.9 MB (+6.7) |
| `graveyard_now` | 22,774 · 23,060 (all four flags) | road 7,322 / 7 · field 15,452 / 8 | 22,774 · 15 · 20 | 10 (13) | 48.8 MB (−1.4) |
| `graveyard_past` | 22,763 · 22,935 | road 7,328 / 7 · field 15,435 / 9 | 22,763 · 16 · 21 | 11 (14) | 50.2 MB (+0) |
| `belltower_now` | 12,954 · 12,954 | low 6,670 / 7 · high 6,284 / 7 | 12,954 · 14 · 19 | 14 | 48.8 MB (−1.4) |
| `ossuary_now` | 34,179 · 34,723 (`wedge_stone` + `knells_hung` + `queen_sent`) | c1 10,428 / 6 · c2 8,122 / 6 · c3 7,149 / 6 · c4 8,480 / 7 | 34,179 · 25 · 30 (the gap room: all four chunks) | 15 | 48.8 MB (−1.4) |
| `ossuary_past` | 26,895 · 27,471 (every flag) | c1 6,952 / 6 · c2 6,053 / 6 · c3 6,192 / 6 · c4 7,698 / 7 | 26,895 · 25 · 30 | 49 | 48.8 MB (−1.4) |
| `slice0` (through `AREAS`) | 30,133 | street 11,385 / 9 · north 18,748 / 10 | 30,133 · 19 · 24 | 43 | 50.2 MB |

- Budgets `world_check` enforces at every named spot: static ≤ 35,000 triangles, **static draws ≤ 30**, frame ≤ 40 draws, textures ≤ +8 MB over the test route. Frame draws include the hero model (19,638 triangles, 4 draws); `world_verify_shot` counts one more at its worst spot (35 in Eshville) than `world_check` at its named spots (34). "Worst view" = the worst over a lattice of standable spots (`world_verify_shot`, 17–59 spots per area), same on fold_open and phone2.
- Before this round (§11 / ENV_KIT §17): `eshville_now` 34,430 triangles · 33 static / 37 frame draws; `eshville_past` 34,706 · 35 / 39; `graveyard_now` 21,588 · 23 frame; `graveyard_past` 21,577 · 24 frame; `slice0` 30,000 · 24 frame.
- Hero fully hidden by the world (`world_verify_node`, fold_open / phone2, cells of 10 × 10): `eshville_now` 243 / 248 of 12,864 (was 313 / 318) · `eshville_past` 363 / 371 of 12,679 (was 421 / 423) · `graveyard_now` 461 / 514 of 4,929 (was 476 / 530) · `graveyard_past` 575 / 637 (was 590 / 653) · `belltower_now` 3 / 3 of 1,090 · `ossuary_now` 7 / 7 of 2,273 · `ossuary_past` 65 / 67 of 3,779 (behind the crate and the statue waiting at the gap, and the entry statues) · `slice0` 280 / 338 of 7,830 (was 270 / 330: **ten cells more**, behind the thicker generated props).
- The bot (`world_check`, both devices, 190 lines passed, 0 failed): every exit of every area in its base state and in the flagged states `gate_open`, `bells_answered`, `past_gate_open`, `bell_hung` (+ `ossuary_open`), `fell`, `wedge_stone`, `wedge_wood`, `knells_hung` + `queen_sent`; the tower climb door → bell chamber in 1,030 ticks with 7 jumps, 252 of 252 drops land on a floor; the rebuilt stair tonight (653 ticks); the gap over the statue plinth (2 jumps) and over the crate (2 jumps). The whip ring is crossed by setting the bot on the landing spot (scene v2c has no whip).
- Known notes from `world_verify_node` (exit 0): the gap's near edge in `ossuary_past` is an open edge by design (98 cells along z 1205: a fall is the pit rule, §13.3); props without collision on walkable ground: one bone heap in `ossuary_now` (440, 590, 44 high), in the tower a fallen beam, a debris heap and floor candles, and the ones §12 already lists.

## 14. WORLD-3 (2026-11-18): stairs the stick climbs, honest hidden-hero numbers, a hall that cannot trap, the crate state

Answers the review WORLD2-VERIFY. Checks: `node tools/v2/world_stairs_node.mjs` (new), `node tools/v2/world_verify_node.mjs` (now fails over limits), `node tools/v2/world_spot_test.mjs` (new), `node tools/v2/world_check.mjs` (counts every jump).

### 14.1 Stairs — the rule
The rules (`src/v2/play/collide.js`, `sim.js`): the hero is a square of half-width **r 14**, he walks up a step of at most **STEP_UP 18** and down **STEP_DOWN 20**. His body already touches the step *after the next* when a tread is shallower than r, and that step stands 2 × rise above his feet. **A flight therefore needs rise ≤ 18 and tread > 14** (built with 16). The old tower flights (rise 15.1, tread 13.3–13.8) and the rebuilt graveyard stair (rise 14, tread 11) stopped him at the foot.
- `belltower_now`: stone flight 0→1 `z+` at x 520..680, z 48..240; wooden flights 1→2 and 3→4 run **sideways** (`x-`, x 60..252, 64 wide) along the face of the next floor up to a corner landing (block x 0..60) from which the hero steps onto the floor above. All 12 steps, rise 11.3, tread 16. The half-height ledges 2→3 and 4→top and the three broken floors are still jumped (on purpose).
- `graveyard_now` + `bell_hung`: the rebuilt stair is x 540..660, z 1658..1850 (12 steps, rise 11.7, tread 16).
- `world_stairs_node` walks every flight of every area up and down with the stick alone under the real rules (centre line and 16 inside each edge) and fails when one stops him: 8 flights, 0 jumps. `world_check` logs every jump the bot makes (also the one pressed when stuck), prints jumps per flight and fails on a jump on a flight or a stuck-jump.

### 14.2 Hidden hero — limits `world_verify_node` enforces
Cells = the lane's reach grid on a 20-unit lattice, flooded from every spawn, entry spawn, whip landing and crossing bell, in every flagged state whose geometry differs; hidden = feet, chest and head rays all blocked (both facings), fold_open and phone2.
| limit | value |
|---|---|
| ossuary section `boss` (the fight floor), both nights | 0 cells |
| within 60 of any crossing bell (`kind: 'bell'`, `event: 'bell.ring'`), every area | 0 cells |
| `ossuary_now` strip behind the coffin wall (x 410..770, z 790..930) | 0 cells |
| every other section of the ossuary and the bell tower | under 3 % of its cells |
| older areas, % of all cells (what they had; not brought down this round) | `eshville_now` 3 · `eshville_past` 4 · `graveyard_now` 11 · `graveyard_past` 14 · `slice0` 5 |

Building rule that follows from the camera (pitch 26–28°): the ray to the hero's head clears a thing of height **100 + 0.49 × distance behind it**. Nothing the hero can stand right behind may be taller than 104; taller things stand against a wall with no standable ground behind them.

Numbers (fold_open / phone2), before → after: `ossuary_now` base 178 / 194 of 5,694 (review; 268 / 294 of 6,261 with the bell seeds) → **18 / 19 of 6,399**; with `wedge_stone` 278 / 305 → **18 / 19 of 6,486**; `ossuary_past` 156 / 165 → **42 / 48 of 7,201**; section `boss` 58–63 → **0**; the strip behind the coffin wall 73–77 → **0**; `posts` 26–28 → 4; `belltower_now` 6 / 6 of 1,875. Not brought down: `graveyard_now` 216 / 236 of 2,428 (8.9 / 9.7 %), `graveyard_past` 270 / 306 (11.1 / 12.6 %), `eshville_now` 122 / 125 of 6,004, `eshville_past` 154 / 165 of 6,025, `slice0` 117 / 141 of 3,499.

### 14.3 The last hall
- Wall piers are 14 deep (were 40), the door fire posts 80 high (were 118), no candelabra on the floor in 1697 (low candle rows flush to the walls, more sconces), tonight's corner stacks 96 high and flush in the corners, bone heaps against the wall.
- **`bell_arena` stands against the right wall at (1082, 3250)**, a low standing bell (104), hot spot (1052, 3222) — it stood in the middle of the fight floor at (600, 3350). Same id, kind, event.
- **The four knell posts stand against the far wall (z 3872, were 3790)**; `area.knells[i].z` follows. Their hot spots `knell_1…4` stay at (x, 3760), r 110 (was 70). The bays between the corner statues and the outer posts are filled by a low bank.
- `world_verify_node` (hall test, boss radius 30, hero r 14, 10-unit lattice over rest + boss + posts): **trap** — the boss is put on every 20-unit spot where it fits, hero cells within 44 of it are removed, and no piece of more than 6 cells may be cut off from the rest (a plain corner of two walls gives at most 5: cornered, not trapped); **orbit** — a ring of radius 150 round the boss is free at ≥ 70 % of boss spots on the fight floor (the flagstone field x 300..900, z 3100..3600). Result: trap pieces 0 in both nights; orbit 75 % tonight, 86 % in 1697 (over every spot of boss + posts where the boss fits, the reviewer's count: 42 % / 46 %, was 23 % — the walls alone cap that count near 50 %).

### 14.4 The crate state (`ossuary_past` + `wedge_wood`)
The crate bridges the gap in 1697, but wood rots: tonight the gap is open again. So that the hero cannot walk on and cross to tonight beyond the gap (skipping `oss.arena` and Sera's trigger), **while `wedge_wood` is set and `wedge_stone` is not, the bells beyond the gap in `ossuary_past` — `bell_riddle` and `bell_arena` — are built unlit and empty (`state: 'empty'`, no light) and their interact carries `event: 'bell.locked'`, `locked: 'wedge_stone'`** instead of `bell.ring`. Ids, kinds, positions and radii do not change. With `wedge_stone` (or nothing in the gap) they ring as before. `validateAll()` walks this state (`ossuary_past@wedge_wood`); the reach flood does not cross at a locked bell. `ossuary_now` is not changed by this (its bells always ring).

### 14.5 `nearestFreeSpot(area, W, x, z, opt)` (exported from `src/v2/world/index.js`)
`-> { x, z, y, moved, grid } | null` — the nearest spot that is clear of solids by `opt.r` (16) and reachable (flooded from every spawn, entry, whip landing and crossing bell of that state), looking up to `opt.max` (400) away, towards the camera first. For a bell crossing: call it with the twin area in the same flags and the hero's x, z; `moved > 0` means he would have landed inside something. Pass `opt.grid` from an earlier result to reuse the flood. `world_spot_test`: 655 spots, 9 of 111 crossings 1697 → tonight are moved (at most 30), 5 of 25 in the graveyard (at most 10).

### 14.6 Other
Collision added: the bone heap in `ossuary_now` at (440, 590). Bell posts of the ossuary are 136 high (were 160), candelabra of 1697 124 (were 170), the lantern stand 150 (was 190), the statue in the gap 136 (was 170), every coffin stack on the floor ≤ 104 with collision scaled to its size; the coffin wall is two low rows (110 / 96) inside the same blocker.

## 15. BREAK (2026-11-18): `breakables` - things the hero breaks

Code: rules `src/v2/play/breakables.js` (PLAY_API 13), meshes `src/v2/env/breakables.js`, scene `src/v2/game/breakables.js` (ENGINE_API 13). Placement check: `node tools/v2/world_validate.mjs` (the area walk now includes them). What stands where: `node tools/v2/break_dump.mjs <areaId>`.

### 15.1 The field
```js
breakables: [ { kind: 'jar', x: 212, z: 266 }, { kind: 'barrel', x: 536, z: 262, rot: 0.3 }, { kind: 'crate', x: 2150, z: 250, drop: 'coin3' } ]
```
| key | meaning |
|---|---|
| `kind` | `jar` tall storage jar (r 17, 66 high) - `pot` round pot with two lugs (r 19, 40) - `urn` small lidded offering jar (r 11, 32) - `crate` nailed boards (r 27, 52) - `barrel` staves and three iron hoops (r 23, 70). r = half-size of the square collision box and radius of the hit circle (`BREAK_KINDS`) |
| `x, z` | feet position on the ground; the height is the floor under it (pass `y` only where two floors lie over each other) |
| `rot` | turn about y in radians (crates and barrels; clay ignores it so the gloss of the glaze faces the camera) |
| `drop` | fixes what comes out: `'none'` - `'coin'` (count from the table) - `'coin3'` (that many, up to 8) - `'heal'` - `'reso'`. Absent = drawn from the kind's table (PLAY_API 13.3) |

The index in the list is the thing's id (the scene remembers what is broken by `kind@x,z`). The list must not depend on story flags that can change while the hero stands in the area (none does).

### 15.2 Placement rules (`validateArea` fails otherwise)
- stands on level ground (the four corners of its footprint within 1.5 of its centre), not inside a wall or a prop, the hero can get to it, no two overlap;
- clear of every exit box by its r + 30, outside every trigger box, r + 34 from a person's body, r + 40 from an interact hot spot, r + 60 from a spawn point, r + 50 from where an enemy starts;
- **never in the way**: the area is flooded twice with the kit's own collision - once without the breakables, once with all of them whole - for the hero (body radius 14: nothing walkable may be cut off) and for a body of radius 40 (a way that was 80 wide must stay 80 wide; exits, triggers, hot spots and people that were reached with that margin must still be).
- On Eshville's street the kerb begins at z 280: breakables stand in front of it (z + r <= 279).
- Where a static jar, crate or barrel of the kit stood at such a spot it was taken out of the stage (list in the change line above). `goods` (one generated model of barrels, crates and sacks) and Rook's crate stay static.

### 15.3 Where they stand
| area | n | groups |
|---|---|---|
| `eshville_now` | 23 | outskirts: pot + jar by the first ruin, barrel + jar after the wreck, a jar between cart and goods, a crate before the street - street: barrel + jar + urn left of the inn, pot where the sacks lay, crate + jar at the house of the trapped villager, barrel + pot at the smithy side, a jar by the hay - square: jar + barrel in the north-west corner, barrel + crate + jar east of the church steps, a pot on the east wall - church terrace: two offering urns |
| `eshville_past` | 23 | the same corners dressed for the harvest market: jars and a pot on the harvest road, two jars + urn where the "untextured" sacks stood, jar + pot + crate at the stalls of the square |
| `graveyard_now` / `graveyard_past` | 17 | two urns on the road's edge - barrel, crate and jar at the keeper's hut - seven offering urns beside gravestones - a pot and a jar by the two coffins, a pot at the east wall - two urns on the ossuary terrace |
| `belltower_now` | 8 | the store room at the foot (barrel, jar, pot) - a crate or a barrel on a landing of floors 1-3 - a crate and an urn in the keeper's corner of the bell chamber |
| `ossuary_now` / `ossuary_past` | 10 | urns by the two mourners, at the altar, beside the three sarcophagi - a jar + urn and a pot against the walls of the lantern room. None in the gap room and none on the fight floor of the last hall |

## 16. WORLD-LOOK (2026-11-18): the hero reads, the land goes on beyond the walls

Code `src/v2/world/beyond.js` (what lies beyond each area), `src/v2/env/props4.js` (the pieces, ENV_KIT §23), light values in each area's `stage.light` / `stage.fog`. Tools (scene v2g, fold_open, tier mid, one browser): `node tools/v2/look_read.mjs [--areas ..] [--tag ..] [--root <snapshot>]` and `node tools/v2/look_edge.mjs [--areas ..] [--step 200] [--root <snapshot>]`.

### 16.1 The hero reads at a glance
`look_read` puts the hero on 8-11 spots per area with one enemy three metres (178 px) beside him, reads the 3D picture back three times (whole, without the hero, without the enemy: the difference is the exact silhouette) and reports: height on screen, luma of the brighter half of the figure / luma of what is behind and around it (aim 1.6), the 3 px band inside the outline on the darker side / the body next to it (aim 1.15).

| area | hero lit / around, min · median: before -> after | light edge, median | stills failing an aim |
|---|---|---|---|
| `graveyard_now` | 1.47 · 1.73 -> **1.72 · 2.00** | 1.14 -> 1.54 | 8 -> 2 of 10 |
| `graveyard_past` | 1.36 · 1.80 -> **1.55 · 2.06** | 1.44 -> 1.49 | 6 -> 2 of 10 |
| `eshville_now` | 1.36 · 2.03 -> 1.69 · 2.23 | 1.10 -> 1.10 | 9 -> 6 of 11 |
| `eshville_past` | 1.32 · 2.06 -> 1.36 · 2.21 | 1.08 -> 1.13 | 9 -> 7 of 11 |
| `belltower_now` | 1.53 · 2.42 -> 1.75 · 2.62 | 1.26 -> 1.30 | 3 -> 3 of 8 |
| `ossuary_now` | 1.57 · 1.91 -> 1.78 · 2.06 | 1.29 -> 1.21 | 3 -> 1 of 9 |
| `ossuary_past` | 1.50 · 1.90 -> 1.67 · 2.17 | 1.20 -> 1.29 | 5 -> 2 of 9 |

Size: 14.3-25.7 % of the screen height at every fighting spot (aim 11 %; no rig was changed). What was done: the graveyard's fog began at 380 px while the field camera stands 830 px from the hero - 44 % of the figure was fog; it begins at 900 now. Characters get the area's moon key (`light.key`, added to the lit side only) and a stronger light edge on the side away from the moon (`light.rimK`, 4th value of `key`); ground and walls are lit exactly as before. Still under the aim: the edge in Eshville (the rim is thin at Fold size), the hero in front of lit church windows and braziers (1.36-1.44: a bright wall behind him).

### 16.2 No empty space beyond the world
`look_edge` puts the hero on every standable spot of a lattice over each walk box (edges included; both facings) and at the places of the story's camera shots, draws one frame without the sky picture on magenta and counts the pixels below the horizon line where nothing of the world is drawn.

| area | views with >= 0.3 % empty: before -> after (of all) | worst view | story shots |
|---|---|---|---|
| `eshville_now` | 243 -> 15 of 276 | 65.2 % -> 2.9 % | opening moon shot 6.4 -> 0 · bell shot 22.3 -> 0 |
| `eshville_past` | 242 -> 15 of 274 | 63.5 % -> 2.9 % | bell shot 22.7 -> 0 · two keepers 8.9 -> 0 · ending pull-up 46.5 -> 0 |
| `graveyard_now` / `_past` | 50 / 98 -> **0 / 0** of 126 | 14.8 / 34.3 % -> 0 | 0 |
| `belltower_now` | 34 -> 24 of 176 | 41.9 % -> 2.0 % | 0 |
| `ossuary_now` / `_past` | 96 / 88 -> 24 / 48 of 284 / 298 | 41.9 / 40.9 % -> 1.2 / 2.4 % | 0 |
| `slice0` (test route, not touched) | 158 of 198 | 56.1 % | - |

Rules for a new area: (1) everything beyond the edge goes into chunk `far` with one material the area loads (`beyond.js` `far()`), never into a play chunk - a play chunk's box must not grow (a deeper floor front or a far wall made the street, the outskirts and the square all draw together: +22 draws in one view); (2) the front of the ground under the floors' own 220-deep fronts is an `apron` strip with `skirt: 520` in `far`; (3) a boundary wall's end that the camera can see needs its `F` face (`faces: 'FR'`); (4) no `wood` fences out there (they stop the chunk's `wood` -> oak fold: one more texture).

### 16.3 Cost (scene v2g, fold_open, mid; worst of the `look_read` spots; before -> after)
| area | frame draws | world draws | world triangles in view | static triangles (area) | textures MB (world part) |
|---|---|---|---|---|---|
| `eshville_now` | 42 -> 44 | 21 -> 23 | 28,009 -> 32,376 | 33,553 -> 37,912 | 80.2 (43.5) -> 80.2 (43.5) |
| `eshville_past` | 35 -> 37 | 21 -> 23 | 28,370 -> 33,020 | 34,442 -> 39,148 | 72.1 (44.9) -> 72.1 (44.9) |
| `graveyard_now` | 34 -> 35 | 15 -> 16 | 22,705 -> 25,916 | 22,705 -> 25,916 | 70.8 (38.2) -> same |
| `graveyard_past` | 26 -> 27 | 16 -> 17 | 22,694 -> 25,905 | 22,694 -> 25,905 | 60.1 (39.5) -> same |
| `belltower_now` | 26 -> 28 | 14 -> 15 | 12,671 -> 12,729 | 12,671 -> 12,729 | 52 (36.8) -> same |
| `ossuary_now` / `_past` | 40 / 32 -> 41 / 33 | 25 -> 26 | 34,263 / 26,444 -> 34,391 / 26,572 | 34,263 / 26,444 -> 34,391 / 26,572 | 77.5 / 52 -> same |

In every measured view: at most +2 draws and +4,650 world triangles; no texture was added (the fold plan `folds.js` is byte for byte the one before). First load 2.1-4.6 s before, 2.9-4.9 s after on the same loaded machine (no change beyond its noise).

## 17. PIECE 2 (2026-12-23): lists for the lantern, the wind, the stopped, the mirrors and the changing parts

- **Exits and twins.** `to_inn` exists only in `eshville_now` and only with the flag `sera_joined`; 1697 has none (C2). `graveyard_*` gain exit `to_rosehill` (only with `p2_open`: C3) and spawn `from_rosehill` in the same box in both nights. A far spawn that the base state cannot reach on foot (`rosehill_now` `far`) is listed in `area.entry`.
- **Five optional lists on an area** (absent = `[]`; `finishArea` fills them in):

```js
lightables: [{ id: 'c1', kind: 'candle' | 'mirror' | 'thorn' | 'fog', x, z, y, r, group, lit: false }],   // a thorn or fog row also has a box { x0, x1, z0, z1 } that is solid until lit
stands:     [{ id: 'stand_court', x, z, r: 120 }],                                                       // lantern stands: the call is free here
wind:       [{ id: 'draught_n', x0, x1, z0, z1, period: 6, gust: 1.2, hard: true, when: '!shutter_n', from: 0 }],   // `when` = a story flag of that night's deed; hard = blows a candle out even under a light; `from` = blows only when so many candles burn
stilled:    [{ id: 's1', x, z, face: [dx, dz], pose: 'cup' | 'bundle' | 'turn' | 'sit' | 'stand', group: 'hall', freed: false }],
mirrors:    [{ id: 'm1', x, z, y, w, h, shows: 'twin' | 'face' }],                                       // a glass the lantern can light also has a lightables row of kind 'mirror' with the same id
```

- **b. Changing parts** (a sixth list): `changing: [{ id, mesh, x, z, y, rot, w, h, d, flag, from, to, move: 'swing' | 'slide' | 'shrink' | 'ring' | 'none', secs, sound, solid: { from, to } }]` (`'ring'` = a bell on its yoke: it swings round the line `pivot` over its floor, driven by `parts.strike(id)` at every pull, and dies away in `secs`; nothing else about it changes). The world lists them and leaves them **out of the static mesh**; `src/v2/game/parts.js` draws them as dynamic meshes, plays the movement when the flag turns, and switches the box in `W.boxes` by `b.part = id`, as `b.gate` does. After a load they stand in `to`. The ten of this piece are `ids.parts`. **`src/v2/world/live.js` holds `PARTS_LIVE`** (C5): while it is false `finishArea` bakes every `changing` part into the static mesh in the state its flag says; ENGINE turns it true when `parts.js` draws them. Fallback, part by part: drop `quiet` and rebuild under the camera cut of that beat (gate, case) — **never** for the shutters, the hedge or the inner door: a rebuild makes a new Sim in the middle of a fight or of Sera's stretch.
- **Triggers** of this piece carry `once: false` (they arm again when he leaves the box) and never `wake`: the beat wakes the group.
- **Names.** `ENEMY_KINDS`, `ACTOR_MODELS` and `PROTO_KIND` in `world/index.js` gain the new names. **Stand-ins:** `KINDS[k].model` and a person's model fall back to `ids.standIns` when the file is missing (nun → `villager_f`, maid → `villager_f` tinted silver, Elsebeth → `banshee_queen`, Agnes → `marta`, Camilla → `sera`); the validator does not fail on a missing file that has a stand-in. Everything asks one small file, `src/v2/char3d/standins.js`: `modelOf(name)` gives the model itself once its file is on disk, else its stand-in (C4); a stand-in's name stands nowhere else.
- **Validator.** Every lightable, stand and stopped figure stands on ground the reach flood finds; a stand has a lightable within 260; mirrors hang only on walls that face the camera; a wind box lies inside one section; at most four `shows: 'twin'` mirrors a section. `reach.js`: a `thorn` or `fog` box, a `stilled` group and a solid part shut the way until their flag.
- **States.** `AREA_FLAGS` as in `ids.areaFlags`. `convent_now`'s all-flags state is built with `prop_stone` and without `prop_wood`. Without `prop_stone` the part `mirror_door` is solid.
- **The static build reads flags only**; `nights[area].lit / .freed` belong to the dynamic layer.
- **Budgets** (`world_check`): the limit is 76,000 static triangles, 42 draws, 32 static. Convent and hill **aim at 60,000, never over 65,000** in either night; whole frame with bodies at most 290,000; graphics memory of tonight's convent at most 110 MB (Eshville 98.5). One hedge in the picture at a time.

### 17.1 As built (HILL, round 1)

- **Files.** `world/live.js` (PARTS_LIVE, the lists' names, `flagOn` for `'a' · '!a' · 'a|b'`, `changingBoxes`, `partBox`), `world/lists_check.js` (the validator's rules for the lists), `world/rosehill.js`, `world/lab2.js`. Each rule was tried on a broken copy of lab2.
- **Boxes.** The solid box of a changing part, a hedge or a fog bank is a stage blocker with `part: '<id>'` (in `W.boxes`: `b.part.part === id`; with PARTS_LIVE `b.part === id`). A `lightables` or `stilled` row with a `box` and no changing part of the same id gets its blocker by itself until it is `lit` / `freed`.
- **`exits[i].lockAt`** `{ x0, x1, z0, z1 }`: a gate stands before the exit's own box; while `locked` the validator asks for reachable ground at `lockAt` instead of in the box. **`oneNight: true`**: this exit is meant to exist in one night only (`to_inn`). **`actors[i].apart: true`**: a figure the hero never reaches (the two sisters on the walk behind the wall).
- **`enemies[i].wave`** (0 or absent = there from the start) and **`from`** (`parapet` `road` `hedge_l` `hedge_r` `alley`): handed on in `stage.spawns`; the rules decide when a wave stands up.
- **`stage.grow.roads`** `[{ pts: [[x, z] …], w }]`: no tuft grows in the middle of a road that is drawn over the grass.
- **The hill** (x 0..1200, z 0..2300): `lane` z < 860, `gorge` 860..1430, `wall` 1430... The gorge is z 1060..1330 and 270 deep; tonight an unseen barrier stands before the far edge (jump + roll in the air reaches 305), `node tools/v2/world_gorge_test.mjs` proves it. The whip's ring on the near edge brings him back. Group positions, talk spots and numbers: `tools/v2/workflows/piece2/logs/hill.md`.

### 17.2 The convent as built (CONVENT-A, round 2)

- **File** `world/convent.js`: `convent(era, flags)` = the plan (walls, doors, ids, people, lists), `dress(q)` = what stands in the rooms and the light. `CONVENT` = `{ far, door, pit, oak, candles, altar, table, mirrors, bell }` for whoever needs a place by number.
- **Rooms, west to east** (doors are in walls that run along z, so no wall ever stands between the camera and him):

| Section | x | z | Chunk | What is where |
| --- | --- | --- | --- | --- |
| `court` | 0..1200 | 0..860 | court | exit `to_rosehill` south, low wall z 430 with the hedge in its gap (410..830), well 900/740, statue 300/730, candles 420/776 |
| `cloister` | 1240..2440 | 430..1290 | cloister | arcade z 1110 (bays 1, 3, 5 open), bell 2140/1066 |
| `mirrors` | 2480..5480 | 1000..1290 | west, mid, east | the gap tonight 2790..3560; bell 3624/1256; ward door 3700..3840; oak door x 4060; mirrors m1 2690, m2 3950, m3 4560, m4 5000 |
| `ward` | 3430..4110 | 1330..1790 | ward | eight cots at z 1726, names in the lintel (`ward_names` 3770/1250) |
| `chapel` | 5520..7560 | 790..1290 | chapel | candles c1..c7 from 5850 every 200 at z 1262, side altar and case 6550, windows 5950 / 6950, barred window 6750, bell 6350/1258 |
| `stilled` | 7600..9100 | 790..1290 | hall | table 8350/1110, `s1..s7`; s6 and s7 shut the east door |
| `rest` | 9140..10140 | 690..1390 | rest | `door_guard`, candles, the iron door to the mirror room (z 1010..1150) |
| `boss` | 10180..11180 | 690..1390 | boss | mirrors b1..b4, apse with `anchor_bell` 10680/1350; 1697 the stone and the wood block at 10214 |

- **Which way is open when**: `node tools/v2/chapter_reach.mjs` part 7 (18 lines) proves it: hedge = `thorn_court`; the gap never, on foot, by jump or by roll; inner chapel door = `candles_lit`; table = `stilled_freed`; mirror room = `prop_stone` (`prop_wood` alone keeps it shut); 1697: the oak door stays locked, the chapel is reached by its bell.
- **Light.** One low blue ambient for the whole area tonight; the rooms differ by their own `light` parts. The seven candles are NOT baked: the lights layer adds them when they burn. What shines on a floor (moon through an arch or a window, the other night's candle out of a mirror, the red of the barred window) is the mesh `floorlight`: the floor drawn once more with the floor's own light plus a colour that is nothing at its rim. A warm colour tonight = the lantern or a mirror, nothing else.
- **`tools/v2/v2g_places.mjs`** `--out dir --spots file.json|'[[name, area, x, z, "flag,flag"]]' [--device fold_open] [--only regexp] [--numbers file] [--hud 1]`: draws the game's own scene with the changing parts in the state of the flags, without story and enemies' moves. `texMB` counts the bodies of the enemies too.

### 17.3 The back half and the inn (CONVENT-B, round 3) - `world/convent_back.js`, `world/inn.js`

`dressBack(q)` stands in hall, `rest` and mirror room of both nights; plan, doors and ids stay in `convent.js`. `INN` (inn.js) exports the inn's points.

| Room | What is where | Eye points and free floor (for STAGE) |
| --- | --- | --- |
| `stilled` | table 8350/1110 (700 x 64, solid to z 1050 and 1170), **his bowl 8150/1093**, seven others in `SUPPER.places`; window 8331 (y 150..296), hearth 8800/1290, dresser 7850, far door x 9100 (z 1010..1150) | the shared frame of `supper` and `stilled_table`: he stands at 8180/940, the table, the window and the panelling lie the same in both nights. Free floor z 790..1000 from wall to wall |
| `rest` | niche 9760 (the keeper's place), window 9470, tablet of the five leaves 9960 (y 86..170), bar y 190 to the door x 10140, candle 10070/1262, spot 10050/1226 | floor free from 9180 to 10100, z 790..1250: nothing to walk round in the duel |
| `boss` | mirrors b1..b4, rail 10564..10796 at z 1402, high window 10680 (sill y 214, a sill 42 deep to stand on: Camilla), plain glass 10764 (y 34..138, z 1500), chandelier 11098/1290 (its lowest point y 176), rose in the floor 10680/960 r 140 (flat, two tones near each other) | flat and empty x 10200..11160, z 700..1370; bell from 10680/1240, nothing between |
| `inn_now` | room 780 x 460, table 430/262 (solid 280..580 x 202..314), **free seat 370/178**, Sera 500/328, Elise 432/428 on the settle, Marta 604/330, window 452 (y 118..268), hearth 196/460, door 70..170 at z 0 | free floor in front of the seat: z 0..200 over the whole width, and nothing is drawn south of z 0 but the step: a near camera may stand outside (z -260) |
- Eye points left out above: the glass case stands at 6550/1262, he looks into it from 6550/1206. Agnes packs in the court of 1697 at 620/590 (pose `pack`, faces the chest at 682/584); the floor on the camera's side of her is free.

- **`supper_table`** (changing part, flag `stilled_freed`, 3.2 s, mesh `suppertable`): that evening stopped in red -> grey -> the wood falls, seven silver cups go down and stay in a row on the boards (x 8092 .. 8608, z 1110). Its box (8000..8700 x 1050..1170) is solid until the flag stands. The static table exists only in 1697.
- **`leaftablet`** says why the last door is shut: five iron leaves on one bar, four over glass and one over a doorway; they stand open when the stone holds the bar (`prop_stone`; in 1697 `prop_wood` too). The same bar runs over the door and round the corner over the four mirrors.
- Anchor kind **`steam`** with `until: '<flag>'` (MAGIC draws it): `steam_own` over his bowl until `stilled_freed`.
- `convent_past`, `rosehill_past`: Agnes and her six carry `when: '!anchor_rung'` (Agnes at the gate is left out when the area is built).
- `graveyard_now`: trigger `side_gate` (x 700..750, z 1400..1640, only with `p2_open`) wakes the three at the side gate.
- `eshville_now` with `sera_joined`: the Black Cat's door is drawn open and lit (`litdoorway`) where `to_inn` is.
- Validator: a person without words who is `apart` keeps no breakable away (nobody walks up to him).

### 17.4 The rooms' look (ROOMS, round 4)
No new area field. `convent_now` only: walls carry `kit.skin` (ENV_KIT 27.12), the one large thing on each wall stands at the end of `world/convent_walls.js` (`if (now)`), `pale(chunk, [x], strength, { y, z, r })` in `world/convent.js` lights the front of the floors. A `changing` row may hand its mesh drawing options through `look: {...}`; walking boxes come from `box` alone. Ids, boxes, enemies, triggers and exits are as they were.

### 17.V What VERIFY1 added (2026-12-23)
- **Stairs**: a tread is at least 15 px deep (the body's radius is 14): with 12 px treads he runs on the spot. Now an error in `b/world.js` when `h` is over STEP_UP; `rosehill` has 80 px for 4 steps.
- **`banks: z`** (an area's own word, beside `room`): a gorge parts the area there. A candle on the other bank is no place to stand up at after a fall: he stands up where the bell last set him down on this area's own bank, until he rests again (`game/chapter.js _rest`). `banksX: x` = the same for an area that is parted along x (the convent: the fallen corridor tonight, the oak door in 1697).
- **A quiet flag that a `changing` part reads** rebuilds the area as long as `PARTS_LIVE` is false (`game/storyhost.js _worldChanged`): otherwise the convent's gate stays shut after its scene. With PARTS_LIVE true this falls silent.

## 18. PIECE 4 (2026-12-24): things that move, plates, suns, breathing fire (sheet 10.1; areas `west_now / _past` = `world/west.js`, `forge_now / _past` = `world/forge.js`)

- Five optional lists on an area (absent = `[]`): `leans [{ id, x, z, w, d, axis, run, secs, when, flag }]` (`when`: before it holds the stone does not move) · `suns [{ id, x, z, r, does, off }]` (`off` = a word `can:…`; the scene writes it once, at the build of the rules, into `m.off`, which `ally.js` reads) · `plates [{ id, ids, pads, hold, flag }]` (`ids` = a sun for Bran and a pad for the hunter; `scale_e` is a pad, no sun) · `grates [{ id, x, z, w, up, warn, down, dmg, when }]` · `flames [{ id, x0, x1, z, d, on, off, warn, dmg, push, last }]`; `stillFires [{ id, x, z, w, d, flag }]` is a changing part with a bell hook (`thaw` when a ring reaches it). Rows in `ids`.
- **Moving solids.** A lean slides its own box: while it moves the box is solid at its present place, never over the hero (it pushes him along at its own speed), and after the flag it stands in `to` in both nights. The bridge slab is floor, not wall: `floorAt` reads it by flag.
- **Exits and hot spots** may carry `shutIf: [[condition, …], …]` and `says: '<toast>'`: shut while every condition of one row holds (flags, `!`, `done:`), read at the moment he touches it, never stored. Five users: the west gate, the hub bell in both nights, the way up from `forge_past`, **the way down from `west_past`** (`!done:ev6_gate_clear`, notice `stair_wait`): the slab lies in both nights at once, and without this row he could walk into the forge of 1697 before tonight's and never come out. So nobody can leave 1697 between a deed begun and the deed done, or cross before he has seen the problem. The map's travel obeys the same row. Without `p4_open` the old exit row `to_west` stays letter for letter.
- **What hides a flame:** behind Bran's planted shield (called, on a sun) a box 110 wide and 200 long is free of fire; behind a shield held by the played Bran the man himself.
- **Changing pictures:** one part per roster plate and per empty armour (12 rows `plate_<id>`, `empty_<id>`): `flagOn` reads a list of flags as OR, so one part with six flags would turn all plates at the first relief.
- **Persons and hot spots by flag:** Edmund's row in `eshville_past` gets `!p4_open`; `anchor_forge` is gone after `p4_forge_rung` (`until`); `oath_answer` has `when: 'done:ev6_answer'` and `until: 'p4_osvin_rung'` (both lie on one spot; the story's showActor / hideActor go before them); `osvin_stone` has `when: 'p4_osvin_rung'`.
- **Fog** (`lightables` kind `fog`): solid until lit, now with a picture (§10.6).
- **Validator:** the ditch cannot be jumped and the rail cannot be reached from the hub before X3 (`reach.js` tries run, jump and **the roll in the air**; 40 px short); every sun, plate and lean on reached ground; a flame never lies on a spawn, a candle or a talk spot; the hook ring over the hole lands on the rail; no grate over the only lane. States: every flag of `ids.areaFlags`, in the order of play and all at once.
- **Budgets:** 60,000 a view at the first build, never over 76,000; 42 draws; own prop pack 1024 × 512; an area at most 110 MB. `forge_now` in chunks: R7 is not in the world while he is in R1, R3, R4, R5; the hub's look down uses R7's far list (≤ 14,000).

### 18.1 What WEST built beyond the sheet's block
- **Heights of the forge: LIFT = 300.** Whoever is under y -170 has fallen (`play/tune.js pitY`), so the game's forge stands 300 higher than the sheet's: hall and cooling room 0, upper rooms 300, rail 450. `forge.js` writes the sheet's heights and lifts the finished area at its end (`lifted`): new rows there are written with the SHEET's heights. x and z are the sheet's. Everybody else reads the area, or `FORGE.* + LIFT`.
- `stage.hide [{ x0, x1, z0, z1, chunks }]`: while the hero stands in the rectangle (first match wins) these chunks are not drawn, neither static nor `changing`. `live.js hiddenAt(stage, x, z)` answers with the list or null.
- `changing` rows may carry `chunk`: they are hidden with it.
- `heats [{ id, x, z, w, d, y, when, flag }]` (PIECE 4; rules in `PLAY_API.md` 21): the white heat on an anvil; `x`, `z` = the least corner of its box, `y` = the floor it stands on. In `forge.js` it is lifted with the rest: write `DN` for the hall.
- `world_verify_node.mjs` leaves out of its rays every chunk that `hiddenAt` takes away where the hero stands. Limit of hidden cells for `forge_now / _past`: 4 % (measured 3.7 / 3.5 on 12-24: the shadows of the four pillars); `west_*`: the default 3 %. A room that adds a wall south of a walk adds a `hide` row too.
- `area.ways [id]`: `changing` rows that open a way in the course of the story. The validator's flood takes them as open (`reach.js openWays`); every flag's own doors are held by `world_gorge_test.mjs`, with the real rules.
- `area.twinPart: true` on both nights: the twin has only a part of the rooms (1697: R1, R2, R3, R7). The twin checks (same sections, same ground) do not ask for more.
- `area.waits [{ x, z, face, when }]`: where Bran waits by himself from `p4_bran_free` on: the row nearest to the hunter whose flag stands.
- `leans[].y, h, part, top`: the height it stands at, how high it is (his hands), the `changing` row that shows it, the top of the floor it becomes. `suns[].does`: `gate` | `plate` | `ray`.
- `lists_check.js` holds: somebody can stand behind a lean to push it, and it has run, secs, axis and flag; suns, plates and leans on reached ground; a grate leaves 80 free beside it; nothing (spawn, candle, talk spot, foe) within 40 of a flame; `ways` and `hide` name what exists.
- `tools/v2/world_gorge_test.mjs`: the ditch (303 of 360 at the height of the lip, both nights, slab and none), hub to rail (none of 11,520 runs), the ring, the doors flag by flag, nine ways on foot.
- Sky by file: `sky { file: 'sky_west_now', img (falls back to it), crop: 1, span: 70 deg, bottom: -13 deg }`: a whole picture stands about 6 deg lower than the older cropped ones, else the haze of the horizon (up to a third of its height) covers its mountains. The moon is a thing of the area: deco `fortmoon` in chunk `far`, at z 7,600.
- New pieces: `env/fort.js` `earthramp` (trodden slope over a flight of low steps: the steps only carry the feet), `fortmoon`; `ditch` deeper than 200 goes black at 0.44 of its depth; `env/iron.js` `watchplate`, `emptyarmour`, `ironcollar`, `gatestone`, `scaleleaves`. Tonight's `hayrick` needs `code: true` (the pack has a yellow one of that name).

**Rows of round 2 (FORGE-A).**
- `waits` rows may carry `talk` (the forge's cooling room: `bran.cooling`). The host does not read it yet (the edit is in the REPORT of tools/v2/workflows/piece4/logs/forge_a.md).
- `inn_now` is built with flags now: while `p4_hammer_home` stands and `p4_inn_night_2` does not, Bran stands inside the door (206, 62) and the trigger `inn_post` (event `inn.post`) lies beside him, x 234..324, z 34..94.
- `eshville_now`: Bran beside the smith (2726, 250) from `p4_bran_joined` until `p4_hammer_home`, beside the inn's door (1744, 246) from `p4_inn_night_2` on (talk `bran.village`).
- Chunk `grounds` of `forge_now / _past` = the floors of R3 and R4 alone. They stay where `hide` takes the walls of those rooms away: a man sits on the edge of one.

## `light.calm` (piece 4, 2026-12-24)
`light: { ..., calm: 0.44 }`: a body under a lamp of one strong colour (the red fire of the forge tonight) keeps a part of its own colours: no channel of its lamp light falls under `calm` of the brightest one, and the brightest gives way a little (`_bodyTint` in src/v2/game/index.js). Without the field nothing changes. In use: forge_now, west_now.

### 18.9 The lower forge (FORGE-B, round 3, 2026-12-24) - `src/v2/world/forge_lower.js`, props in `src/v2/env/forgelow.js`

- **The light tells the room.** R5 orange on black: only the vents are lights, the side walls are tinted dark (`kit.tint`); with `p4_corridor_out` the vents are black and a weak grey light stays. R6 blue from below: two basins are its lamps. R7 cold iron with ONE red mouth: no other red light, the seams of the round floor are dark tonight (`ironround seams: 0`), nothing on the floor is as bright as the captain. Baked lights change when the area is built again, not in the moment a flag is set.
- **Flag `p4_furnace_awake`** (set at the captain's second part, `ev6_captain_2`): the changing part `furnace_bed` (coals) and the fire anchor `furnace_wake`. Without the flag the furnace is dead and black.
- **1697 after `p4_chain_cut`:** no fire, sparks or steam (`until` on the anchors), coals 0.22, lamps at half, black iron in the channel.
- **After `p4_osvin_rung`** the smith's stone stands at 1840, 2362 (`smithstone`, solid 76 x 34); **after `p4_forge_rung`** the hall has two warm lights and the red ones are out.
- **Chunk on lights and marks:** in a stage with `trod`, `W.env.fx.glows / pools / shadows` and `decals` carry `chunk`. Rooms lie over one another here: whoever draws them must leave out those whose chunk is hidden, else a stain of the hub hangs over the captain.
- **Chunk `coolrock`:** the dark rock round R6. Only the rooms with `x0 2150` in `hide` show it.
- **Do not put a `floor` with `walk: false` beside a room:** it is a solid box 220 thick. Use `rockground` (only seen). What stands higher than the hunter before him is cut out of the picture: rock at his side must lie at his feet.
- **Free floor:** corridor posts and niches stand 15 and 12 out from the wall and have no box. R6: rack 2210..2462 x 2328..2400 (188 free inside the door of the corridor), basins 2203..2347 x 2171..2281 and 2505..2649 x 2085..2195, Rook's cloth 2370..2478 x 1984..2036.
- **Props:** `firepost { side, h, lit }` · `farroom { w, d, h, c, side }` (what is seen through a side door) · `rockground { w, d, k }` · `furnacebed` · `smithstone { w, h, lit }` · `rookwares { w }`; `sunniche` takes `dim`.
- **Grates:** g2 is x 1095, w 150. The west wall of the passage is flush at x 900 from R3 to the hub, so beside every grate 120 px are free.
