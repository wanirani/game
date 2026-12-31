# STADIUM_SPEC — crowd, stadium life and stadium/pitch effects

Owner request (the only user voice): "관중과 여러 가지 이펙트 있는 것들도 해줘. 경기장에 대한 이펙트도"
(do the crowd, all kinds of effects, and effects for the stadium and pitch).
Direction: a premium console-game feel with Tecmo-style punch, an original look, everything procedural now (Opus phase,
0 credits). Fable art (crowd cards, sky pictures) drops in later through readers that change nothing while the files are absent.

Status: design only. This file is the single spec for the stadium work packages (WP0–WP7, section 9).
Audit evidence is in `/tmp/claude-0/s/784790624879/scratchpad/shots/` (file names are cited below) and
`.../scratchpad/perf/report.json`.

Contents: 1 Audit · 2 Ground rules · 3 Module map and ownership · 4 A. Crowd · 5 B. Ambience, lighting, sky ·
6 C. Event spectacle · 7 D. Pitch reactions · 8 E. Budgets, degradation, acceptance (`tools/stadium_check.mjs`) ·
9 Work packages · 10 Requests to other owners.

---

## 1. Audit — why the stadium feels dead

Shots: 8 pitches × high in the default diagonal view (`auto-match_human-none_pitch-<id>_seed-3_ffwd-20_quality-high.png`);
broadcast (`…seed-5_ffwd-30_quality-high_camview-broadcast`) and close (`…seed-7_ffwd-25_quality-high_camview-close`) views;
low/mid (`…quality-low`, `…ice…quality-mid`); stagelab wide (`scene-stagelab_pitch-<id>_quality-high_cam-fixed-0-30-44-0-0--10`);
stand close-ups (`…cam-fixed-4-5--6-0-4--24` for grass/ice/palace); night (`…grass_quality-high_item-night…`);
goal (`goal_palace_close`, grass seed 3 `--until "m.phase==='goal' && m.phaseTick>=50"`); ultimate (`ult_cutin_grass`, `ult_release_grass`);
fire special on ice (`fire_impact_ice`).

| # | Finding | Evidence / cause |
|---|---|---|
| D1 | **The crowd is a still image.** Every fan holds the same arms-up pose in a lull and at a goal. The only motion is a 1–2 cm bob, which cannot be seen at broadcast distance. | `crowd.js` uses three static GLB poses (crowd_a/b/c, all "arms up") and the `bobMaterial` bob; `cheer(k)` only scales the bob. |
| D2 | **No supporters.** Colours are washed toward white (pale blue-grey crowd), so the two teams' fans cannot be told apart and there are no sections. | `setTeams` lerps every colour 0.35 toward white; 45/35/20 random mix per seat. |
| D3 | **Small, empty stands.** A stand module has 52 seats (4 rows × 13). High: grass 156 fans, others 104. Low (`crowdDensity 0.25`): 39/26 fans, so the stands read as empty (`scene-stagelab_pitch-grass_quality-low…`). No upper tier and no corners: the roofline is the edge of the world. | `STAND_META_DEFAULT`, `SEAT_PITCH 0.66`. |
| D4 | **No crowd props:** no flags, scarves, banners, smoke flares, camera flashes or tifo. The flags on the flagpole row and the stand pennants are baked and static. | — |
| D5 | **The stadium does not react to the match.** A goal gives a net ripple plus 4–6 soft glow dots (`goal_burst`). An ultimate release changes no light or sky (`ult_release_grass`). Clash, save and golden goal do nothing in the stadium. | `arena.onEvent` handles net/goal/ballPost/hazard/golden/phase only to call `cheer()`. |
| D6 | **Static lighting.** Hemi/sun/rim stay constant all match. Night floodlights glow but cast no pools or beams. **Bug:** grass floodlights glow in daylight. | `lights.js` has no modulation; `props.js` boosts emissive whatever `night` is. |
| D7 | **The pitch is never marked:** no footprints in sand, moon dust or dirt, no skid marks after slides, nothing after a fire special on ice (`fire_impact_ice`), no divots. **Bug:** kick-up dust is the default beige `#C8B48A` on every pitch. | `fx.load` reads `look.kickUp` as a string, but it is `{type,color,amount}`. |
| D8 | **No theme life:** no birds; beach waves are a scrolling texture with no breaking foam; no dust or sand devils; `volcano_cone` (6,0,−84) never erupts; lava pools are a static glow and a static orange crack sits in the sky; no shooting stars; the aurora never reacts; lanterns do not flicker; the palace drums are silent; the lighthouse is dark. | — |
| D9 | **What the default camera sees.** The diagonal view is about 70% pitch, plus the far fence ad boards (in every frame), the lower half of the far stands and side props. The sky is almost never in frame. Broadcast and close show more stands. The goal orbit (`BALANCE.camera.goal`, height 1.6 m) and cut-in shots are the only moments when sky and stands fill the frame. | All diagonal shots. **Design rule: put the spectacle on the pitch surface, ad boards, stand fronts and low air (≤ 15 m). Sky effects need a lighting counterpart.** |
| D10 | **Theme flaws.** Moon: the Earth sits at about 25° elevation (`look.sky.earth.dir`) and is never in frame. Ice: a blown-out specular blob near the left goal (`ROUGH ice 0.28` + sun). Beach: a huge sun-glare blob over the sea, top-left in the diagonal view. Dirt/palace/desert: haze washes the sky flat. | — |
| D11 | **Scoreboard:** Latin-only text (`boardText`), "HOME/AWAY" in the title backdrop, and a goal only flashes a colour: no scorer, no Korean. Only grass has a scoreboard; the other 7 pitches have no message surface. | `scoreboard.js`, `layouts.json`. |
| D12 | **Contract gaps.** The crowd keeps animating during time-stop (10.4 says freeze + desaturate). `decals.addScorch` uses `Math.random`. | — |

Baselines (SwiftShader, 1280×720, dpr 1):

| Shot | Draw calls | Triangles | Programs | Textures | Stage CPU |
|---|---|---|---|---|---|
| Match high grass | 105–118 | ~120k | 37 | 49.8 MB | stage sync 0.03 + update 0.07 ms; render 3.47 ms; heap flat 33.5 MB |
| Match high, other pitches | 102–140 (volcano 140) | 96–124k | — | — | — |
| Match mid ice | 93 | 95k | — | — | — |
| Match low grass | 61–77 | 46–48k | 21 | — | stage 0.06 ms; render 1.77 ms |
| Match low volcano | 93 | — | — | — | — |
| Stagelab high | 48–72 | 23–51k | — | — | — |
| Stagelab low grass | 31 | 23k | — | — | — |

BUDGET (quality.js, whole frame):

| Tier | Draw calls | Triangles | Texture MB | Programs |
|---|---|---|---|---|
| low | 120 | 250k | 64 | 40 |
| mid | 200 | 600k | 128 | 60 |
| high | 300 | 1M | 192 | 70 |
| ultra | 400 | 1.5M | 256 | 70 |

Stage share at high: 116 dc / 155k tris. Title path: 1.070 MB of 1.2 MB.

---

## 2. Ground rules (every item below obeys these)

- **R1 Pure view.** Read match state and events; never write the sim and never import `src/sim/**` (layers: gfx → gfx/core/data).
  - Attack direction: `match.teams[t].dir` (+1 means team 0 attacks +X, so team 0 defends −X; there is no swap at half time).
  - Colours: `match.teams[t].colors.{primary,secondary,accent}`.
  - Hero: `match.players[i].heroId`, with the name from the roster in `src/data`.
  - Ball: `match.ball.{x,y,z,owner,lastTouchTeam,shot,sp,mode}`.
- **R2 Three clocks.**
  - `worldT` (Σ `frame.worldDt`): everything physical. Covers bursts (fireworks, confetti, smoke, debris), mark fades, cloth wind, birds, devils, waves, eruptions and weather. Freezes in hit-stop and time-stop; slows in slow-mo.
  - `crowdT` (Σ `dt`, but no advance while `match.cine && match.cine.kind === 'timestop'`): crowd animation and camera flashes. During time-stop the crowd also desaturates (`uDesat` 0.6) — this fixes D12.
  - `realT` (Σ `dt`): UI-like items that must move during cut-in freezes: light modulation, LED boards, jumbotron, sky darkening and lightning.
- **R3 No per-frame allocation** in `update`/`onEvent`/cue paths: no objects, arrays, closures or strings.
  - Pools are preallocated at arena build; use typed arrays, ring buffers and `BufferAttribute.addUpdateRange` + `needsUpdate` for partial uploads.
  - Exceptions: jumbotron/ticker canvas redraws (≤ 10 Hz, only for ≤ 1.5 s after an event) and load-time work.
- **R4 Seeded randomness only.**
  - Build time: `util.seeded(seed)`.
  - Event time: `hash3(ev.tick ?? match.simTick, (x*64)|0, k)`.
  - Never `Math.random` in new or changed files (fix `decals.addScorch`).
  - The same query must render the same frame (screenshots are deterministic).
- **R5 Constant light count** (hemi + sun + rim). Spot, beams and pools are faked with additive cones and pitch-shader pools. Never add or remove a three.js light at runtime (that recompiles every program).
- **R6 Precompile.**
  - Every new material exists at arena build.
  - Idle spectacle objects stay `visible = true` with instance count 0 until `Stage.begin`'s `compileAsync` resolves, then switch to `visible = false` while idle.
  - Acceptance: `renderer.info.programs.length` does not grow after `begin` through goal, ultimate, clash, golden and full time.
- **R7 Glow.** Glowing effects use HDR colour > 1 with `toneMapped = false` (bloom threshold 1.0). Low has no bloom, so every glow also needs a bright core that reads unbloomed. In open play, LED boards and the crowd stay ≤ 1.0 (no bloom), so the players and the ball remain the brightest focus.
- **R8 No persistent grading through post.** fx resets `stage.setGrade` and `setBloom`. Golden-goal grade and dims use lights, fog, sky and pitch uniforms only (request 10.2).
- **R9 Fable readers.**
  - Probe a file only if `ctx.assets.has(path) !== false`. When the manifest lists it as absent, no request is made.
  - A missing file returns null and the render is identical: same programs, uniforms in their "off" defaults, a 1×1 dummy texture bound.
- **R10 Quality — existing keys only:**

| Item | Rule |
|---|---|
| 3D fan share | `crowdDensity ≥ 0.5 ? crowdDensity : 0` |
| Cloth items | `round(48·propDensity²)` |
| Burst pool | `round(maxParticles·0.8)` |
| Flash points | `0.9·seats·share3D` |
| Birds | `weatherScale ≥ 0.6 ? round(12·weatherScale) : 0` |
| Mark cap | `maxDecals·2` |
| Theme life counts | × `weatherScale` |
| Pitch pools | 6 when `post.bloom > 0`, else 2 |

  Tier name (`quality.name`) is used only for logging. New keys are requests only (10.4).
- **R11 Bytes (17.4).**
  - `boot.js` loads `stage.js` and `fx/index.js`, so all of their static imports are title-path code. This plan adds about 95 KB.
  - Ship `src/gfx/stage/show/**` behind one literal dynamic import (request 10.1).
  - Until that is granted, the stage team's title-path growth is capped at **+60 KB**: ship WP0–WP4 first, terse code, English comments.
- **R12 Text.** Player-facing text is Korean and only through `ctx.ui.t(key, vars)` with existing keys: `banner.goal` 골!!, `banner.scorer` {name} 득점, `banner.ownGoal`, `banner.golden.0..4`, `banner.half` 전반 종료, `banner.full` 경기 종료, `banner.catch` 막았다!, `banner.parry`, `banner.clash` 격돌!, `banner.kickoff` 킥오프!, `result.win` 승리!, `hint.gkSave` 필살 선방. Gfx holds no strings.
- **R13 Readability and comfort.**
  - Crowd shirt colours are clamped to S ≤ 0.75 and V ≤ 0.85.
  - Photosensitivity: no element flashes the full frame faster than 3 Hz. The light strobe changes scene luminance by ≤ 35%. Lightning: ≤ 2 flashes/s. LED band alternation: ≤ 3 Hz.

---

## 3. Module map and ownership

Owner = the stadium implementers (this workstream) unless marked. "dc" = steady draw calls at high (peak in brackets).

| File | Status | Responsibility | Bytes | dc high |
|---|---|---|---|---|
| `src/gfx/stage.js` | edit | <ul><li>`get crowdMood()`, `surfaceAt(x,z)`, `info().stadium`</li><li>call `rig.tick(dt)`</li><li>pass `match`, `crowdDt` and `worldDt` to `arena.update`</li><li>hide idle objects after `compileAsync`</li><li>later: the dynamic import of `./stage/show/index.js`</li></ul> | +1.5 KB | 0 |
| `src/gfx/stage/arena.js` | edit | Build the show; route events to show/crowd/lights; keep the three clocks; extend stats. | +2 KB | 0 |
| `src/gfx/stage/crowd.js` | rewrite | Seat model, sections, 3D fan instancing, shared crowd GLSL chunk, mood → uniforms, tifo colours. | 14 KB | 1 (replaces 3) |
| `src/gfx/stage/crowdgeo.js` | new | Code-built rigless fan, 60 tris, `aPart` attribute. | 4 KB | — |
| `src/gfx/stage/lights.js` | edit | Modulation layer (dim/strobe/flash/gold/dark) + `cue()` + `tick()`. | +3 KB | 0 |
| `src/gfx/stage/sky.js` | edit | Sky shader: `uDark`, `uGold`, lightning bolts, shooting stars, eruption glow, aurora surge, Fable band. `buildSea`: breaking crests + foam. | +4.5 KB | 0 |
| `src/gfx/stage/weather.js` | edit | `gust(k, sec)` API; `motes` def for the moon. | +1.5 KB | 0 (+1 moon) |
| `src/gfx/stage/scoreboard.js` | edit | Jumbotron modes, Korean font, portrait/badge, backdrop text fix. | +5 KB | 0 |
| `src/gfx/stage/props.js` | edit | <ul><li>Add `props/index.stadium.json` to `PROP_INDEXES`</li><li>`STADIUM_EXTRA` placement</li><li>anchors: fence, floodlight lamp banks, roofs, cone top, lighthouse lamp, drums, lanterns, flagpoles</li><li>day/night emissive fix</li><li>emissive flicker groups</li><li>palm sway patch</li></ul> | +3 KB | +3 (stand modules) |
| `src/gfx/stage/pitch.js` | edit | Shader patch: light pools, cut-in spot, impact glow, ice aurora tint, lava pulse. Ice roughness 0.28 → 0.42. | +2 KB | 0 |
| `src/gfx/stage/hazards.js` | edit | `inTide(x,z)` for `surfaceAt`. | +0.3 KB | 0 |
| `src/gfx/stage/util.js` | edit | `hash3`, `hashF`, colour clamps. | +0.5 KB | 0 |
| `src/gfx/stage/show/index.js` | new | `createShow(arena, opts)`: bundle entry, wires the show modules. | 1.5 KB | — |
| `src/gfx/stage/show/crowdmood.js` | new, **pure** (no three/DOM) | Mood model; read by crowd, director and audio. | 6 KB | — |
| `src/gfx/stage/show/cards.js` | new | Billboard crowd: procedural silhouettes + Fable crowd-card reader. | 6 KB | 1 (mid/low/Fable) |
| `src/gfx/stage/show/cloth.js` | new | Instanced wind cloth: flags, banners, held flags, kites, pennants. | 5 KB | 1 |
| `src/gfx/stage/show/bursts.js` | new | GPU-analytic two-phase particle pool, premultiplied (additive + normal in 1 dc). | 7 KB | 0 [1] |
| `src/gfx/stage/show/flash.js` | new | Camera-flash sparkles (also ice glints). | 1.5 KB | 0 [1] |
| `src/gfx/stage/show/beams.js` | new | Additive cones: floodlight beams, cut-in spot, lighthouse. | 3 KB | 0–1 |
| `src/gfx/stage/show/boards.js` | new | LED ribbon on all 34 fence tiles: patterns, themes, Korean ticker. | 6 KB | 1 |
| `src/gfx/stage/show/life.js` | new | Per-theme ambience table, timers, continuous emitters. | 7 KB | — |
| `src/gfx/stage/show/flock.js` | new | Birds and gulls, parametric in the vertex shader. | 2.5 KB | 1 |
| `src/gfx/stage/show/devils.js` | new | Dust/sand devils (twisted ribbons). | 2.5 KB | 0–1 |
| `src/gfx/stage/show/mist.js` | new | Soft cards: ground mist, heat shimmer, ash plume, lava steam. | 2.5 KB | 0–1 |
| `src/gfx/stage/show/director.js` | new | Event → cue sheets, fixed 64-slot cue queue, per-theme goal tables. | 9 KB | — |
| `src/gfx/fx/decals.js` | rewrite (API kept) | One atlas `InstancedMesh`, per-kind rings, shader-time fades, `onEvent(ev, m, surface)`. | +5 KB | 1 (replaces 2) |
| `src/gfx/fx/kickup.js` | new | Per-surface kick-up recipes from `look.kickUp`. | 3 KB | 0 (fx pools) |
| `src/gfx/fx/index.js` | 4 precise edits (§7.6) | — | +0.4 KB | 0 |
| `src/scenes/stagelab.js` | edit | Items `goal` `kickoff` `cutin` `ultimate` `clash` `golden` `half` `fulltime` `save` `wave` `gasp` `marks` `life`; `lab.cue(name,a)`; `lab.stadium()`. | +3 KB (dev-only) | — |
| `src/data/pitches.js` | look-only precise edits | Moon `look.sky.earth.dir`; optional `look.skyBand`, `look.stadium`, `look.life` (validate.js only requires the listed keys; extra keys are allowed). | +0.6 KB | — |
| `tools/blender/props_stadium.py` | new | Builds `stand_upper.glb`, `stand_corner.glb`, `flagpole_bare.glb`. | — | — |
| `assets/props/{stand_upper,stand_corner,flagpole_bare}.glb` | new | ≤ 60 KB total. | — | — |
| `assets/props/index.stadium.json` | new | Same schema as `index.kit.json`, `set: "stadium"`. | — | — |
| `tools/stadium_check.mjs` | new | Acceptance runner (§8.5). | — | — |

Not touched (other owners): `layouts.json` (placement goes in a code table until request 10.6), `fx/particles.js`, `fx/impacts.js`, `fx/flipbook.js`, `post.js`, `quality.js`, camera, chars, ui, audio, sim. `impacts.js` keeps calling `fx.decals.addCrack(x,z,a,len,color)` and `archetypes.js` calls `addScorch(x,z,d,color,sec)`; both signatures stay.

Data flow:

```
events ──► Stage.onEvent ─► arena.onEvent ─┬─► crowdmood.onEvent (pure)
                                           ├─► director.onEvent ─► cue queue (realT/worldT)
                                           └─► goals / hazards / scoreboard (existing)
frame  ──► Stage.update(dt, frame)
            ├─ rig.tick(dt)                       lights modulation (realT)
            └─ arena.update(dt, worldDt, crowdDt, camera, center, match)
                 ├─ crowdmood.update(crowdDt, match) ─► crowd.apply(mood)  (≈30 uniform floats)
                 ├─ director.update(dt, worldDt)     ─► lights.cue / bursts.emit / boards / sky / beams / scoreboard
                 ├─ life.update(worldDt, match)      timers, continuous emitters, skid tracking
                 └─ existing: sky, sea, goals, hazards, weather
ctx.stage.crowdMood ─► audio (later, request 10.3)        ctx.stage.surfaceAt ─► fx marks/kick-up
```

---

## 4. A. CROWD (pitches with `look.crowd`: grass, dirt, beach, ice, palace)

### 4.1 Seats and capacity

- **Seat model.** All seats go in one `Float32Array` seat buffer built once per arena. Fans, cards and flash points share it.
  - Per seat: world `x,y,z`, `yaw` (faces the pitch centre), `ringS` (arc length around the pitch, `atan2(z,x)·30 m`), `row`, `side` (0 home / 1 away / 2 neutral), `rand`.
- **Lower stand** (existing `stand.glb`, 12 m wide): terrace density 0.5 m (fans are 0.42 m wide; the modelled seat spacing cannot be read at ≥ 20 m). Per row: 5 + 10 + 5 seats over `seatBlocksX` → 4 rows × 20 = **80 seats**.
- **Upper tier** (new `stand_upper.glb`, placed at the lower stand's origin and yaw): a second bowl behind and above the roof. 6 rows, first row (y 7.8, z −3.0) local, rise 0.62, tread 0.95 → last row (y 10.9, z −7.75); back wall to 12.4 m with an emissive crown strip. 6 × 20 = **120 seats**, ≤ 900 tris.
- **Corner** (new `stand_corner.glb`, 45° wedge, 4 rows): **40 seats**, ≤ 500 tris. Grass only, at (±19.5, 0, −20.5) facing the centre.
- **Theme groups (no new mesh):**
  - dirt: fans sitting on the 8 `dirt_wall` tops (10 per wall, y = wall bbox top).
  - beach: 2 standing groups of 30 on the sand behind the end stands.
- **Opt-in:** `look.stadium = { upper, corners, wallFans, sandFans }`, with code defaults keyed by pitch id if the field is absent.

| Pitch | Modules | Seats | high (3D / cards) | mid | low |
|---|---|---|---|---|---|
| grass | 3 lower + 3 upper + 2 corners | 240+360+80 = **680** | 680 / 0 | 340 / 340 | 0 / 680 |
| ice | 2 lower + 2 upper | **400** | 400 / 0 | 200 / 200 | 0 / 400 |
| palace | 2 lower + 2 upper | **400** | 400 / 0 | 200 / 200 | 0 / 400 |
| dirt | 2 lower + wall tops | 160+80 = **240** | 240 / 0 | 120 / 120 | 0 / 240 |
| beach | 2 lower + sand groups | 160+60 = **220** | 220 / 0 | 110 / 110 | 0 / 220 |
| moon/volcano/desert | — | 0 | — | — | — |

- At mid, seats are sorted by distance to the pitch centre: the nearest 3D share are 3D fans and the rest are cards (the upper tier becomes cards).
- Ultra = high counts, plus the ultra cloth/burst/flash counts below.
- **Every tier fills 100% of seats** (cards cost 2 tris), which fixes D3.

### 4.2 Sections and colours

- **Home** = the end team 0 defends (−X when `teams[0].dir = +1`); **away** = +X.
- Section weights (home / away / neutral):

| Stand | Rule | Weights |
|---|---|---|
| End stands (x ±31.5) | own end | 80 / 10 / 10 |
| Far stands (z −21.5) | x < −4 | 70 / 15 / 15 |
| Far stands (z −21.5) | \|x\| ≤ 4 | 42 / 42 / 16 |
| Far stands (z −21.5) | x > 4 | 15 / 70 / 15 |
| Ice far stands (x ±6) | x < 0 | 70 / 15 / 15 |
| Ice far stands (x ±6) | x > 0 | 15 / 70 / 15 |
| Corners | follow their x side | — |

- Side per seat is chosen by `hashF(seatIndex, 17) < w`.
- **Ultras block:** per side, the 30 seats with the highest side weight nearest that side's corner. They carry the held flags (4.6), flares (4.8) and denser scarves.
- **Shirt per seat (supporter of team t):**
  - primary 60% / secondary 25% / accent 5% / neutral 10% (`NEUTRAL` 8 tones: denim, charcoal, sand, olive, burgundy, cream, grey, navy).
  - Clamp S ≤ 0.75, V ∈ [0.18, 0.85]. No white lerp (fixes D2).
  - If the two primaries are closer than ΔRGB 0.25, the away side uses its secondary as "primary".
- **Look flags per seat (`aLook`):**
  - skin tone index 0–5 (uniform palette `uSkin[6]`)
  - hat 30% (cap or beanie in a side colour; beanie 70% on ice)
  - scarf 45% for supporters (striped primary/secondary), 0% for neutral
  - height scale 0.92–1.08
  - phase 0–1

### 4.3 Procedural fan (`crowdgeo.js`)

- One `BufferGeometry`, **60 tris**, built in code (no GLB needed; `crowd_a/b/c.glb` stay as a fallback only).
- Origin at seat level, faces +Z. Seated head top 1.15 m; standing 1.70 m.
- Attribute `aPart` (float):

| aPart | Part | Tris |
|---|---|---|
| 0 | hips + thighs | 8 |
| 1 | torso | 10 |
| 2 | head (stretched octahedron) | 8 |
| 3 | arm L (shoulder pivot) | 10 |
| 4 | arm R (shoulder pivot) | 10 |
| 5 | hat | 6 |
| 6 | scarf | 4 |
| 7 | tifo card | 2 |

- The hat, scarf and card collapse to zero scale when off.
- Attribute `aUV0` gives the arm-tip weight (0 shoulder … 1 hand) for elbow fold.
- Optional Blender `props/crowd_fan.glb` with a `_PART` vertex attribute can replace it later; the code path stays the same.
- Material: `MeshLambertMaterial` + `onBeforeCompile` (lit, so dims and strobes affect the crowd). `castShadow = false`.
- `instanceColor` = shirt. Hat and scarf colours come from the uniforms `uSideCol[3]`, `uSideCol2[3]`.

### 4.4 Animation states (shared GLSL chunk `CROWD_GLSL`, used by fans and cards)

Uniforms (≈ 40 floats, written once per frame from the mood):
`uCT` (crowdT), `uSideA[3]` = (lean, stand, celebrate, despair), `uSideB[3]` = (armsUp, clap, jump, scarf),
`uGasp[2]` = (x, z, t0, amp), `uWave` = (pos m, k, ringLen), `uTifo`, `uDesat`, `uBall` = (x, z), `uLight`.

Per instance: side `s = aSeat.z`, rand `r = aSeat.w`, phase `ph = aLook.w`.

```
gaspK  = max over 2 slots: g.w · clamp(1 − d/60, 0.3, 1) · env(uCT − g.z − d/18)
         d = |seatXZ − g.xy|; env(t) = smoothstep(0,.12,t) · (1 − smoothstep(.12,.75,t))   // propagates at 18 m/s
waveK  = uWave.y · exp(−(wrap(aSeat.x − uWave.x, uWave.z)/1.75)²)                         // 3.5 m window
standK = smoothstep(0.35r, 0.35r + 0.45, max(A.y, waveK)) · (1 − A.w)                      // ragged rise; despair sits
hipY   = 0.42 · standK + jump
jump   = B.z · standK · 0.32 · pow(|sin(2π(1.9 uCT + ph))|, 0.7)
leanX  = 0.28 A.x − 0.32 gaspK                                    // forward on tension, back on gasp (rad, hip pivot)
arms   = max(B.x, waveK, 0.9 A.z): shoulder 0 → 2.8 rad, per-fan amplitude 0.8–1.0, pump ±0.25 at 2.2 Hz when A.z > 0.5
clap   = B.y > 0.1 and arms < 0.5: arms forward 1.2 rad ± 0.2·sin(2π·3.2 uCT + 6ph)
despair= A.w: shoulders 2.5 rad + hand fold to the head (aUV0 > 0.5 offset), head pitch +0.35, slow head shake 0.6 Hz
gaspHands: shoulders 1.4 rad (hands to face) by gaspK
idle   = torso roll 0.06 sin(2π(0.31 uCT + ph)); head yaw toward the ball: 0.6·atan((uBall.x − seatX)/dist), ±0.7 clamp
scarf  = B.w and aLook scarf bit: scarf part raised between the hands, twirl 2.5 Hz
tifo   = card part scale = smoothstep(0,1, 1.6 uTifo − 0.6 ringSnorm) (ripple), colour = aCard
colour = mix(col, vec3(luma), uDesat) · uLight (cards only; the fans' Lambert material lights itself)
```

### 4.5 Crowd mood (`show/crowdmood.js`, pure, no three/DOM)

```js
export function createCrowdMood(seed) → mood   // plain object, all numbers, no per-frame allocation
mood.reset(match)                  // phase-aware start values
mood.onEvent(ev, match)            // table below
mood.update(dt, match)             // dt = crowdDt (0 in time-stop)
// read-only fields (also for audio, via ctx.stage.crowdMood):
// tension, tensionRaw, excite, hype0, hype1, stand0, stand1, standN, celebrate0, celebrate1,
// despair0, despair1, armsUp0, armsUp1, clap0, clap1, flash, wavePos, waveK, ringLen, tifo,
// gasp0x, gasp0z, gasp0t, gasp0a, gasp1x, gasp1z, gasp1t, gasp1a, chant, beat (phase 0..1), beatHz, version
```

- **Tension.**
  - `tensionRaw` uses the audio formula exactly (`src/audio/crowd.js tensionOf`): `max(near·0.8, flying 0.6, special 1, golden 0.25)`; goal phase 1; other non-play 0.1.
  - Smoothing: τ_up 0.35 s, τ_down 2.5 s.
  - Floors from events and from the golden stage (0.6 / 0.7 / 0.8 / 0.9 / 0.95 for stages 0–4).
- **Side stand target.** `S*_t = clamp(0.12 + 0.9·chance_t + imp_t, 0, 1)`.
  - `chance_t = clamp(1 − (L − dir_t·ball.x)/14, 0, 1)` when team t owns the ball (or `lastTouchTeam`, or the shot is team t's).
  - Otherwise `0.4·chance_t` (nervous lean). L = `BALANCE.field.halfLength`.
  - Lean `A.x = 0.6·tension + 0.4·chance`. Neutral uses `max(stand0, stand1)·0.6`.
- **Decay half-lives:** imp 1.5 s, excite 1.2 s, celebrate 2.0 s and despair 2.5 s (both counted only after the goal phase ends), clap 1.5 s, flash 0.6/s linear, hype 6 s.
- **Gasp slots:** 2, round-robin, overwriting the older one.

| Event | Mood change |
|---|---|
| `phase` → `intro` | tifo → 1 over 1 s |
| `whistle{kickoff}` | tifo → 0 with ripple; clap 1 both sides; tension floor 0.3 for 2 s |
| `kickoff` | clap 1 |
| `shot{team,onTarget}` | imp[team] += onTarget ? 0.9 : 0.6; excite += 0.4; tension ≥ 0.75 |
| `ballPost` | gasp(x, z, 0.8); despair[shooter side] 0.4 for 1.5 s |
| `save` / `catch` / `parry` | imp[def] += 0.5; celebrate[def] 0.35 (1.2 s); despair[att] 0.35; flash += 0.4 if `save.special` |
| `goal{team,golden}` | celebrate[team] = 1, despair[other] = 1, flash = 1, excite = 1, tension = 1; golden holds 10 s |
| `special{cutin,team,ultimate}` | tension = 1; imp both 0.8 (own side 1); flash = ultimate ? 1 : 0.6 |
| `special{release}` | gasp(x, z, ultimate ? 1 : 0.6) |
| `special{impact}` | gasp(x, z, 0.5); excite += 0.3 |
| `hit{cls}` | heavy/counter: gasp 0.5; special_hit: gasp 0.7 |
| `knockdown` | gasp(x, z, 0.3) |
| `clash{start}` | imp all 0.9; tension 1 |
| `clash{result}` | celebrate[winner team] 0.7 (2 s); gasp(x, z, 1) |
| `perfectDodge` | gasp 0.3; excite += 0.2 |
| `combo{count≥3}` | hype[team] += 0.15 |
| `steal` | hype[team] += 0.2 |
| `clock{count}` (≤ 10 s) | tension ≥ 0.6; clap (rhythmic) 0.6 |
| `golden{stage}` | tension floor (above); beatHz 2.0 / 2.2 / 2.4 / 2.6 / 2.6 |
| `whistle{half}` | clap 1 both sides |
| `whistle{full}` / `matchEnd` | celebrate[winner] hold 8 s, despair[loser] 0.6; draw: clap both sides |
| `hazard{stage:'start'}` | gasp(x, z, meteor 0.8, else 0.4) |

- **Mexican wave.**
  - Starts when `phase === 'play'`, tension < 0.2 for 12 s, there has been no event impulse for 12 s, and the 40 s cooldown is over.
  - Start position: `hash(seed, waveCount)`. Speed 14 m/s along `ringS`; 2 laps or 25 s.
  - Cancels when tension > 0.5. Dirt/beach have only 2 end stands: the wave jumps the gap.
- **Chant and beat.** `chant = smooth(max(hype0, hype1, tension > 0.5 ? 0.6 : 0))`; `beat` phase at `beatHz` (default 2.0 = 120 bpm). This drives the rhythmic clap, palace drum and lantern pulse, and later the audio.
- **Backdrop (title, no match).** A synthetic driver: tension 0.3 ± noise, a wave every 45 s, nothing else.
- **Determinism.** The mood depends only on events, state and dt. It is presentation-only and not bit-identical across frame rates.

### 4.6 Cloth: flags, banners, scarves held up, kites, pennants (`show/cloth.js`)

- One `InstancedMesh`: a quad grid of 8×4 segments (64 tris), `MeshLambertMaterial` + patch, double-sided, 1 dc.
- Per instance:
  - `aAnchor` (x, y, z, yaw)
  - `aSize` (w, h, kind, seed)
  - `aColA` / `aColB` (rgb)
  - `aPat` (pattern 0 solid, 1 halves, 2 tri-stripe, 3 cross, 4 diagonal, 5 star, 6 ring emblem — all original shapes, no real flags)
- Wind: `z_local = A·u^1.4·sin(6k·u − ωt + seed) + droop`, with ω = 5 + 4w, A = 0.12 + 0.18w, `w = theme wind + arena.gust.k`. worldT.
- Moon: w = 0 and a rigid top bar (deliberately stiff).

| Kind | Anchor | Motion |
|---|---|---|
| 0 pole flag | left edge on a pole (`flagpole_bare.glb` or existing poles) | wind |
| 1 hanging banner | top edge (stand fronts, palace walls, spires) | bottom sway |
| 2 held flag | ultras seat | pole swings ±40° at 1.1 Hz when side excite + celebrate > 0.3; raised 0.8 m when standing |
| 3 kite | parametric bob at 25–40 m, diamond mask + tail | string drawn as a thin quad |
| 4 pennant | catenary bunting lines, triangle mask | wind |

| Pitch | High items (48 max) | Mid / low |
|---|---|---|
| grass | 8 pole flags on the flagpole rows (hide the baked flag nodes if the GLB has nodes matching `/flag/i`, else add next to them), 12 stand-front banners (team colours), 20 held flags (ultras), 8 roof flags | 24 / 8 (banners only) |
| dirt | 3 kites, 2 bunting lines × 12 pennants, 8 held flags | 24 / 8 (bunting) |
| beach | 6 beach flags, 10 held flags, 6 lifeguard pennants | 16 / 6 |
| moon | 2 rigid team flags at `moon_lander` | 2 / 2 |
| ice | 8 pole flags, 12 held flags | 14 / 6 |
| volcano | 6 tattered banners on spires (theme dark red/black) | 4 / 2 |
| palace | 8 overlays on `palace_banner` (team tint 40%), 12 held flags, 8 wall flags | 20 / 8 |
| desert | 6 wind flags on obelisks/ruins, 4 long pennants | 6 / 4 |

### 4.7 Camera-flash sparkles (`show/flash.js`)

- `Points` at fan head positions (subset of the seat buffer); additive, HDR 4.0, point size clamped to 2–8 px. 1 dc while `mood.flash > 0.01`, otherwise hidden.
- Per point, per 1/15 s slot: fires when `hash(id, floor(15·uCT + 97r)) < 0.035·uFlash`, lasting one slot.
  - At flash 1 with 600 points that is about 20 lit at once.
- Baseline `uFlash` 0.02 during play and 0.15 during cut-ins.
- Counts: high 600, ultra 900, mid 300, low 0.
- The same program at a second instance draws the **ice glints** (300 / 150 / 0 points on the ice surface, view-dependent twinkle).

### 4.8 Smoke flares, confetti, streamers (recipes in `show/bursts.js`, §5.7)

**Safe festive look:** coloured smoke and paper only; flare cores are small hand-held light sticks; no fire on people.

| Item | Trigger | High | Mid | Low | Look |
|---|---|---|---|---|---|
| Smoke flares | goal (scoring ultras front row), full time (winner) | 6 flares × 30 puffs (4 s, 7.5/s) | 4 × 20 | 2 × 12 | team primary lightened 30%, α 0.45, size 1.0 → 3.5 m, rise 0.9 m/s, wind drift; core HDR 2.5 flicker |
| Confetti | goal: 2 cannons at the scoring stand front; full time: both ends | 800 (2 × 400) | 400 | 120 | 2-phase: packed shot 9–12 m (tb 0.35–0.6 s), then flutter (drag 9.8 → 1 m/s fall, sine drift 0.6 m, spin by quad aspect); team primary/secondary/white/gold 40/30/15/15; min 1.5 px with alpha fade |
| Streamers | 10% of confetti | — | — | — | aspect 1:8, slower fall |
| Ultra | — | confetti 1,400, flares 8 × 36 | — | — | — |

### 4.9 Kickoff card display (tifo)

- `aCard` rgb per seat, computed on CPU in `setTeams` (once per match; no texture fetch in the shader).
- Pattern: chosen from 6 by `hash(teamId)`: stripes, chevron, ring, star, halves, checker. Colours from that side's primary/secondary/white, mapped over (ringS normalised within the section, row normalised).
- Fable/UI hook: if `ui/emblem_<teamId>.webp` exists (`has()` true), sample it once at load into a 32×12 grid and place it in the central home/away section.
- Shown during `phase === 'intro'` and at `golden{stage:0}` (gold/white "golden" pattern on both sides). Cards go down with a ripple at `whistle{kickoff}`.
- Low: cards reuse `aCard` the same way.

### 4.10 Billboard crowd and the Fable crowd-card reader (`show/cards.js`)

> **Replaced on 2026-12-23 (look v2).** Every spectator is a painted figure now, near and far, at every tier: `crowdpeople.js` + `crowdatlas.js` +
> `assets/tex/crowd/fans.webp`. Body, head and the thing in the hand are three upright quads per seat (6 triangles), one draw call per chunk of
> seats. The picture is rendered from our own player body: `node tools/crowd/face_tex.cjs <work>/tex` →
> `/opt/hk-venv/bin/python tools/crowd/crowd_figures.py <work>` → `/opt/hk-venv/bin/python tools/crowd/crowd_pack.py <work>` →
> `node tools/manifest.mjs`. Without the file the crowd falls back to plain silhouettes. The 3D box fans (4.x), the SDF cards and the strips
> `tex/crowd/1..6.webp` below no longer exist.
>
> **How it sits in the new stands (merge of 2026-12-23).**
> - Seats come from `stands.js` (`standMeta.arena`): `seat.y` is the top of the seat and the feet are 0.45 m below it. `rk` is the row in the stand
>   (0 = front), `shade` the roof over it. Low quality takes 0.78 of the seats that mid and high take.
> - `anchors.staff` (the words of `plan.loose`: photographers, ball boys, stewards, coach, substitutes, the TV camera man) are the same painted
>   people with `src` 5 and a `role` (`JOBS` in `crowd.js`). They do not sing, wave or wear scarves.
> - Section shares: behind each goal 0.94 of one team, the sides 0.82, a mixed middle block 0.36 / 0.36. The singing block is 7 % of all seats
>   (30–110), standing in the middle behind the goal, with drum, lettered cloths and big flags.
> - Career grounds V0 / V1 (`venue.js`) hand their people to `buildCrowd({ given })`: the number, places, sides and team shirts stay the rule of
>   the venue, only the drawing is shared. People on the ground mats sit on `venue_stool.glb`
>   (the atlas has no pose for sitting on the floor); the 3D bodies of `venue_people.glb` are gone.
> - Reactions (`crowdmood.js` → vertex shader): a blow sends a ring of people to their feet from the place it happened (`kick`, 0.40 m), a near miss
>   or a post puts hands on heads, a special brings phone lights and cards, a goal lifts one side (first hop 0.62 m) with small flags out of the
>   pocket while the other side sinks and gets darker.
> - A goal at the near end of the camera is seen from over the front rows. There a roof in the way goes alone (`stands.js`: roof triangles are last in
>   the mesh, `setDrawRange`), the rows and the people stay, and flags fold away close to the camera (big 10–13 m, small 5–8 m) so nothing covers the net.
> - Draw order: players and props, then people (front rows first), then the stands (`renderOrder` 0.5), then the sky (0.6). The sky shader is the
>   dearest full-screen one; drawn last it is paid only where it can be seen. That is what keeps the frame time at the old level.

- **Procedural (no art).**
  - One `InstancedMesh` of quads (2 tris per seat), cylindrical billboard (yaw to the camera), 0.5 × 0.9 m seated, stretching to 1.5 m standing.
  - The fragment SDF draws head, shoulders, optional raised arms, hat and scarf in shirt/skin/side colours.
  - Alpha-tested (`discard`, depth write on, so no sorting). Animated by `CROWD_GLSL` (stand stretch, jump, lean shear, arms toggled in the SDF).
  - `uLight` = rig hemi factor, so cards dim with the lights.
- **Fable reader:** `tex/crowd/<n>.webp`, n = 1..6, probed per R9.
  - Load each strip, downscale to 1024×256 and stack into one 1024×1536 canvas atlas (6 MB + mips, every tier).
  - Slice detection (load time, ≤ 5 ms per strip on a 256-wide copy): column alpha sums, split at valleys (< 2% of max over ≥ 3 columns), expect 6–10 fans per strip.
  - Rects go into `uniform vec4 uRect[64]` + per-fan index (`hash(seat)`): strips 1–3 = seated set, 4–6 = cheering set. A fan switches to its cheering rect when `standK > 0.45 + 0.2r`.
  - **Tint:** `mask = (1 − 3.5·sat)·smoothstep(0.55, 0.8, val)`; `rgb = mix(texel, luma·sideCol·1.25, 0.85·mask)`. If the art is already coloured (mean saturation of opaque non-skin pixels > 0.35), skip the tint and give strips to sides by hue distance.
  - When present, cards replace the 3D fans on **every tier** (painted art reads better at 20–60 m). Programs unchanged (same shader with `uUseAtlas`).
  - Contract for Fable: request 10.5.

---

## 5. B. AMBIENCE, LIGHTING, SKY (all 8 pitches; moon/volcano/desert get a theme reaction channel instead of a crowd)

### 5.1 Light modulation (`lights.js`)

The base stays `lightValues(look, night, pitchId)`. New `rig.mod` fields: `dimH`, `dimS`, `strobe`, `flash`, `flashCol` (reused `Color`), `gold`, `dark`. `rig.tick(dt)` runs on realT; `rig.cue(name, a, b)` takes no objects.

```
hemi.intensity = base.ambient·K.ambient·dimH·(1 + 0.25·strobe)
hemi.color     = baseHemi → flashCol by 0.6·flash → gold #FFC870 by 0.3·gold
sun.intensity  = base.sun·K.sun·dimS·(1 + 0.35·strobe + 0.4·flash);  sun.color → gold by 0.35·gold
rim.intensity  = base.rim·K.rim·(1 + 1.2·(1 − dimH))      // players pop by rim light while the world dims
fog.color      = baseFog·(0.55 + 0.45·dimH) → amber #7A4A12 by 0.25·gold   (density unchanged)
night floodlight emissive ×(1 + 1.5·strobe)
```

| Cue | Trigger | Shape |
|---|---|---|
| `goalStrobe` | goal | 3 pulses (on 0.06 s / off 0.065 s, amplitude 1), then 1.2 s ease back |
| `dim(k)` | special cut-in k 0.55 (ultimate 0.35); clash start 0.45; golden start 0.5 (0.6 s) | in 0.25 s; hold until `special end` / `clash result` / +1.2 s; restore 0.6 s; dimS = 0.4 + 0.6k |
| `flash(col, a)` | special impact 0.6 (ultimate 0.8, element colour); `hit special_hit` 0.4; clash result 1 (white); eruption 0.5 (#FF6A2A) | attack 0.04 s, decay 0.35 s |
| `lightning` | ultimate cut-in: 2–3 bolts within 1.2 s; clash: one per 1.4–2.0 s | white 0.9 for 0.08 s, gap 0.05 s, flicker 0.3 s; with a sky bolt |
| `gold(level)` | golden stage 0..4 → 0.5 / 0.65 / 0.8 / 0.9 / 1.0 | ramp 2 s; hold until the period changes or `matchEnd` |
| `sweep` | kickoff of periods 1 and 3 | beams (night) or the pitch pool (day) sweep x −30 → +30 over 1.4 s |
| `halfDip` | whistle half/full | dim 0.8 for 1.5 s |

Element colours come from `ELEMENT_LOOK` in `src/gfx/fx/elements.js` (read-only import), so they match fx.

### 5.2 Fake lights (`show/beams.js`, `pitch.js` patch)

- **Beams.**
  - Open cone (16 radial segments, 32 tris), additive, `alpha = (1 − v)^1.5 · |dot(n, view)|^1.5`, HDR 0.6–1.2. `InstancedMesh` ≤ 8, 1 dc only while any beam is on.
  - Instances: 4 floodlight beams (grass when night, or wherever floodlights exist at night), 1 cut-in spot cone over `players[by]`, 1 beach lighthouse (rotating 0.25 rev/s; 0.5 intensity by day, 1.2 at night), 2 extra for golden/kickoff sweeps.
  - Aim matrices are recomposed only while animating (≤ 8, no allocation).
- **Pitch pools** (`pitch.js` `onBeforeCompile`): `uPool[6]` = (x, z, r, k) + `uPoolCol[6]`. Each adds `albedo·col·k·(1 − smoothstep(0, r, d))²` before tone mapping, so it looks like light, not paint.

| Slot | Use |
|---|---|
| 0–3 | night floodlight pools, k 0.35, r 14 m |
| 4 | cut-in spot, k 1.2, r 3.2 m, follows `players[by]` |
| 5 | impact glow, element colour, k 1.5, decay 0.8 s (also eruption and lava flash) |

  - Low (no bloom): slots 4–5 only.
  - Same patch: `uAuroraTint` (ice: aurora colours × 0.12 by cheap sine bands; surge on goal); `uLava` (volcano `GLOW_LINES` × (0.75 + 0.25·sin(2π·0.25·worldT + phase)), boost 3× on eruption/goal).
- **Fixes:**
  - Ice `ROUGH` 0.28 → 0.42 (D10 glare blob).
  - Beach: clamp the sea shader sun specular to 2.0 and narrow the glare lobe (sun disc stays).
  - Floodlight lamp emissive ×0.12 by day (D6).

### 5.3 Sky (`sky.js`)

All in the existing sky sphere shader (0 dc). Uniforms are added once, so programs are identical on every pitch.

| Uniform | Clock | Effect |
|---|---|---|
| `uDark` (0..1) | realT | colour × (1 − 0.75·dark); sun disc and clouds hidden. Ultimate 0.7, special 0.3, clash 0.5. Paired with light `dim` because the diagonal view rarely sees sky. |
| `uGold` | realT | top → #3A1E08, horizon → #FFB040 by gold |
| `uBolt[2]` (az, el, t0, seed) | realT | jagged bolt line in angle space (3-octave displacement, width 0.004 rad, HDR 6) + sky flash; placed over the far stands (az ±40° of −Z, el 8–25°) |
| `uStar[2]` (az0, el0, az1, el1) + `uStarT` | worldT | shooting stars (0.6 s streak, HDR 3) on the moon and at night: every 6–14 s, plus a 6-streak shower on a moon goal |
| `uErupt` | worldT | horizon glow at the `volcano_cone` azimuth, decays 3 s; the static ash crack becomes a slow flow (0.03 uv/s) |
| `uAuroraK` | realT | aurora ×2.5 for 6 s on an ice goal, tinted 30% toward the scorer colour |

**Fable sky band** (`tex/sky/<pitchId>.webp`, 21:9, per R9):

- Load downscaled to 2048 wide (1024 on low). Uniforms `uBand` sampler (1×1 dummy when absent), `uBandK` (0/1), `uBandHorizon`.
- Mapping: azimuth θ = atan(dir.x, −dir.z) covers [−90°, +90°] → u = θ/π + 0.5. Vertical span = 180°·9/21 = 77.1°. Horizon at v = `look.skyBand.horizonV` (default 0.32 from the bottom), so elevation spans [−24.7°, +52.4°].
- Blend: the top 18% of the band fades into the `look.sky` gradient; below −3° it fades into fog/bottom. Outside ±90° the band is mirror-sampled at α 0.6, so the seams match and the back is not empty.
- Night: × night tint; stars only where band alpha < 0.5. `look.skyBand.sun = false` hides the procedural sun disc when the picture has its own sun.
- Moon: the Earth prop stays in front of the band. Default `horizonV` 0.32; overridable per pitch.

### 5.4 LED ribbon boards (`show/boards.js`)

- One merged strip mesh over the pitch-facing side of all 34 fence tiles (from `anchors.fence`): per tile a quad x −1.95..1.95, y 0.12..0.86, z +0.19 local (1 cm in front of the board).
  - 68 tris, `MeshBasicMaterial` + patch, `toneMapped = false`, 1 dc, every pitch.
  - `uv.x` = metres along the ring / 4.
- Patterns (`uMode`, `uColA`, `uColB`, `uFlash`, realT): 0 `ads`, 1 `chase`, 2 `strobe`, 3 `gold`, 4 `pulse`, 5 `wave`, 6 `ticker`.
  - `ads`: original procedural "logo" blocks — rounded rects, stripes, chevrons in the theme palette; no text, no real brands; scrolling 0.4 m/s.
  - `chase`: team chevrons racing toward the scoring end, 12 m/s.
  - `strobe`: A/B alternation ≤ 3 Hz.
  - `gold`: shimmer.
  - `pulse`: element colour decay.
  - `wave`: follows `mood.wavePos`.
  - `ticker`: a 1024×64 canvas texture with `ctx.ui.t('banner.goal') + ' ' + ctx.ui.t('banner.scorer', {name})`, scrolling 6 m/s, redrawn once per goal. This gives **all 8 pitches** a scorer message (D11).
- Brightness: ≤ 1.0 in play (no bloom). `chase`, `ticker` and the save flash also stay below the bloom threshold (trial 6: they burned out to blank white slabs over the pitch and the scorer). The kick-off ticker keeps the dark ground.
- Theme styles:

| Pitch | Style |
|---|---|
| grass / ice / beach | LED pixel grid: 6 cm pixels, dark gaps |
| moon | cyan holo scanlines, α 0.85 |
| volcano | glowing rune glyphs from hash cells, orange |
| palace | warm lantern-paper glow, no pixel grid |
| dirt | painted cloth (not emissive; colour only, bright on events) |
| desert | gold hieroglyph strip |

### 5.5 Per-theme life (`show/life.js` table keyed by pitch id; optional `look.life` overrides)

Counts are high / mid / low.

**grass**
- Always on: birds 12 / 7 / 0 (pigeons circling over the far stand; land/take off every 25–40 s); cloth 48 / 24 / 8; LED ads; floodlight beams at night only (day: lamps unlit); 3D crowd 680.
- Hooks: goal full burst (6.2); birds scatter on goal and whistle; kickoff sweep.

**dirt**
- Always on:
  - bunting 24 pennants; kites 3 / 2 / 1 (low: static bob)
  - dust devils 2 / 1 / 0, wandering outside the touchlines (\|z\| > 16 or \|x\| > 25), spawn every 14–24 s, life 9 s
  - autumn leaves falling from `dirt_tree_autumn` (continuous: 1 leaf / 0.4 s; 0 on low)
  - `dirt_lantern_post` flicker (8)
  - crows 6 / 4 / 0
  - no chickens
- Hooks: goal: firecracker strings along the stand fronts (40 pops), 6 sky lanterns (rise 0.4 m/s, HDR 1.6 warm, life 12 s), hanji-colour confetti.

**beach**
- Always on:
  - breaking waves: 3 crest bands moving shoreward at 1.6 m/s (period 7 s), whitening within 6 m of shore z −23, foam sheet up the wet sand
  - sea spray at crest arrival: 12 particles; 0 on low
  - gulls 10 / 6 / 0 (hover and glide; a dive every 12–20 s)
  - palm sway (vertex patch on palm materials: bend ∝ y², 0.3 Hz + gust; free on low)
  - lighthouse beam; 2 boats bob (transform update)
- Timers: big wave set every 25–35 s (crest ×1.6, spray ×3).
- Hooks: goal: 4 spray cannons on the shoreline (60 each) + 8 shells over the sea; gulls scatter.

**moon** (no crowd)
- Always on:
  - Earth moved into view (`look.sky.earth.dir` ≈ [0.30, 0.17, −0.94], elevation ~10°, distance 130, scale 4; tune until ≥ 60% of the disc shows above the far props at kickoff in the default view), slow spin 0.01 rad/s
  - dust motes 160 / 100 / 40 (new weather def `motes`: slow drift, no gravity)
  - shooting stars (sky)
  - `moon_dome` / `moon_antenna` blink (red 1 Hz, white 0.5 Hz)
  - rigid lander flags
- Hooks:
  - impacts with power ≥ 0.5: low-gravity debris 24 / 16 / 8 chunks, g 1.62, life 4.5 s + a slow `dust_ring`
  - goal: 6 low-g "comet salute" shells (slow bloom) + 6-streak shower + dome lights in the team colour + Earth rim glow pulse

**ice**
- Always on:
  - aurora (exists) + aurora tint on the ice
  - snow gusts: `weather.gust(1, 2 s)` every 10–20 s
  - ground mist 12 / 6 / 0 cards drifting over the outer ice
  - glints 300 / 150 / 0
  - `ice_lamp` flicker
- Hooks: goal: aurora surge ×2.5 for 6 s (team tint 30%) + glitter confetti (white/blue/team); heavy impacts: ice cracks (§7).

**volcano** (no crowd)
- Always on:
  - lava pools pulse (emissive + `uLava`, 0.25 Hz, seeded phase per pool)
  - heat shimmer cards over the pools 8 / 4 / 0
  - embers (exists)
  - sky crack flow
- Eruptions from the `volcano_cone` top (6, bboxTop, −84):
  - every 18–30 s: bombs 60 / 40 / 20 (HDR orange 3, g 9.8, life 3.5 s) + 8 ash-plume cards (rising, growing, dark) + `uErupt` + light flash 0.5
  - ash fall: embers recolour to grey for 6 s
- Hooks: ultimate release or special impact with power ≥ 0.8 → eruption (8 s cooldown). Goal: big eruption (90 bombs) + `uLava` ×3 + ember storm (gust 3 s) + 6 red/gold shells.

**palace**
- Always on:
  - `palace_stone_lantern` flicker (8, warm), petals (exists)
  - banner cloth overlays (team tint)
  - magpies 6 / 4 / 0 circling `palace_hall`
  - `palace_drum` ×2: scale pulse 1.04 on `mood.beat` when chant > 0.4
- Hooks: goal: petal storm 300 / 150 / 60 (pink/white + team colour), lanterns ×2.5 decaying 3 s, drum roll (beat 4 Hz for 2 s), 10 gold/red shells.

**desert** (no crowd)
- Always on:
  - heat-haze shimmer band: 10 / 6 / 4 cards along the far horizon (z −45..−60, height 0–6 m, vertical wobble)
  - sand devils 3 / 2 / 1 crossing the background (one may pass behind a goal)
  - dune streamers from 3 dune crests (6 particles / 0.3 s; ×0.5 mid; 0 low)
  - sun disc HDR 2.6 + halo
  - wind flags
- Timers: devil every 12–20 s; `hazard{gust}` start → a devil along the gust + streamers ×4.
- Hooks: goal: 4 sand geysers from the dunes (60 each), 8 gold shells, LED gold.

The no-crowd pitches react through their theme (eruption, shooting stars and dome lights, sand geysers), the LED ribbon and the light cues. They have no crowd mood output, except for audio (`crowdMood` still computes tension).

### 5.6 Shared life primitives

| Module | What | Shader motion (worldT) | CPU |
|---|---|---|---|
| `flock.js` | 4-tri V birds (two hinged wings), dark #2A2A30 or white gulls #F4F4F0 | circle (centre, r, h, speed, phase); flap 0.6·sin(rate·t) or glide; scatter: r += 8k, h += 6k, speed ×1.8 from `uScatterT` for 6 s, back over 4 s | 0 |
| `devils.js` | twisted ribbon (16 × 2 segments, 64 tris), soft α noise | spin 4 rad/s, wandering path (centre, r, speed), life envelope; spawn writes `t0` | per spawn only |
| `mist.js` | yaw billboards + a 64×64 R8 seeded noise texture (4 KB) | mist drift, shimmer wobble, plume rise/grow | 0 |
| `bursts.js` | §5.7 | — | per emit |

### 5.7 GPU-analytic bursts (`show/bursts.js`)

- **Pool.** `InstancedBufferGeometry` (one quad), ring buffer of N = `round(maxParticles·0.8)`: low 480, mid 1,200, high 2,400, ultra 4,000.
- **Per instance (6 × vec4):**

| Attribute | Contents |
|---|---|
| `aP0` | x, y, z, t0 |
| `aV1` | phase-1 velocity, life |
| `aV2` | phase-2 velocity, tb |
| `aK` | g, d1, d2, spin |
| `aS` | size0, size1, kind, seed |
| `aC` | rgb (HDR allowed), blend |

- **Blending.** Premultiplied alpha: blend 0 = additive (α_out 0), 1 = normal. This puts fireworks and smoke in **1 dc, 1 program**. `depthWrite = false`, unsorted.
- **Motion.** Two phases with closed-form drag: `v(t) = (v0 + g/d)e^(−dt) − g/d`, so `p(t) = p0 + (v0 + g/d)(1 − e^(−dt))/d − (g/d)t` on y, and the same without g on x/z. Phase 2 starts at tb from the phase-1 end state.
- **Recipes:** shell (peony / ring / willow, with a launch trail), gerb, confetti, streamer, smoke, flareCore, spray, bomb, ash, debris_lowg, petal, leaf, lantern, sandgeyser, glitter, cracker, dune.
- **Fragment.** Per-kind shape: soft dot, spark streak along the velocity, paper rectangle (flip by spin), soft smoke with noise, petal. Minimum 1.5 px with alpha compensation.
- **Emission.** `emit(recipe, x, y, z, n, colA, colB, power)` with positional args, writing ≤ n slots and one `addUpdateRange`. The director caps emission at **400 particles per frame** and queues the rest. When the pool is > 90% full, non-confetti emission is skipped.
- **Clock and visibility.** `uTime` = worldT. Visible only while `lastDeath > worldT`.

---

## 6. C. EVENT SPECTACLE (cue sheets, `show/director.js`)

- The cue queue is fixed at 64 slots `{t, clock, cueId, a0..a3}`; due cues run in `update`.
- All positions come from anchors: stand roofs, stand fronts, ultras block, fence ring, cone top, shoreline, dunes.
- **Fireworks use two layers:**
  - low layer 10–14 m above the stand roofs, visible in the diagonal view
  - high layer 22–32 m, visible in the goal orbit, broadcast view and cut-ins (D9)

### 6.1 Kickoff (`kickoff`, periods 1 and 3; period 2 = lights/LED only)

| t (s) | Clock | Item |
|---|---|---|
| 0 | real | lights `sweep` 1.4 s; LED `chase` both colours toward the centre 2 s; jumbotron `kickoff` (`banner.kickoff`) 2 s; crowd clap; tifo down ripple |
| 0.2 | world | shells: high 4 / mid 4 / low 2, low layer, team colours |

### 6.2 Goal (`goal{team,scorer,own,special,golden}`)

| t (s) | Clock | Item | High / mid / low |
|---|---|---|---|
| 0.00 | real | `goalStrobe`; LED `chase` (scoring colour toward that end) 2 s → `ticker` 4 s; jumbotron `goal` 6 s; flash 1 (decay 0.25/s); crowd mood goal | all tiers |
| 0.00 | world | net ripple + fx `goal_burst` (existing) | — |
| 0.10 | world | confetti cannons at the scoring stand front (theme substitute below) | 800 / 400 / 120 |
| 0.15 | world | smoke flares, scoring ultras | 6 / 4 / 2 |
| 0.30–1.90 | world | shells staggered 0.13 s (half low layer, half high); colours primary 40, secondary 30, gold 20, white 10; types peony/ring/willow by hash | 12×64 / 8×40 / 4×24 sparks |
| 0.40 | world | gerb spark fountains on stand fronts, 1.2 s | 6×40 / 3×30 / 0 |
| 1.50 | world | birds scatter; theme extras (table below) | — |
| 6.0 | real | jumbotron → score; lights restored | — |

- **Golden goal:** shells ×1.5, 60% gold, then the full-time finale right after.
- **Own goal:** `team` still celebrates; the jumbotron uses `banner.ownGoal`.
- **Theme substitutes:**
  - no stands (moon/volcano/desert): confetti launches from the fence behind the goal.
  - dirt: the cannons become firecrackers + sky lanterns.
  - beach: + spray cannons.
  - ice: + aurora surge + glitter.
  - volcano: + big eruption.
  - palace: + petal storm, lanterns, drum roll.
  - desert: + sand geysers.
  - moon: + comet salute, star shower, dome lights.

### 6.3 Half time / full time / golden start

- **Half time** (`whistle{half}`): `halfDip`; crowd clap; jumbotron `half` (`banner.half` + score) for the halftime card; LED `ads` with a score sweep.
- **Full time** (`whistle{full}` / `matchEnd`):
  - finale of 20 / 10 / 4 shells over 6 s; confetti at both ends (70% winner colours); winner flares
  - jumbotron `full` (`banner.full`, then winner name + `result.win`)
  - crowd: winner celebrate hold 8 s, loser despair 0.6
  - draw: gold/white confetti, both sides clap
- **Golden start** (`golden{stage:0}`):
  - `dim(0.5)` 0.6 s, then `gold(0.5)` ramp 2 s and persists
  - beams converge on the centre circle, then sweep
  - sky `uGold`; LED `gold`; jumbotron `golden` (`banner.golden.0`); 2 gold shells; tifo gold flip; beat 2.0 Hz
- **Stages 1–4:** gold level and beat step up (5.1, 4.5). Jumbotron/ticker show `banner.golden.<stage>`.

### 6.4 Ultimate, special, clash, saves

| Event | Real-time cues | World-time cues |
|---|---|---|
| `special{cutin, ultimate:true}` | `dim(0.35)`; `uDark` 0.7; spot cone + pitch spot on `players[by]`; `lightning` 2–3 bolts within 1.2 s; LED `pulse` element colour; flash 1 | — |
| `special{cutin}` (normal) | `dim(0.55)`; `uDark` 0.3; spot; LED `pulse` | — |
| `special{release}` | `flash(element, 0.8 ult / 0.6)` | volcano eruption (cooldown) |
| `special{impact}` | flash; pitch impact pool (element) 0.8 s | marks (§7); moon debris; gasp |
| `special{end}` | restore 0.6 s | — |
| `clash{start}` | `dim(0.45)`; `uDark` 0.5; lightning every 1.4–2.0 s; 2 floodlight beams retarget to the clash point; LED `strobe` both colours (≤ 3 Hz) | — |
| `clash{result}` | `flash(white, 1)`; LED `chase` winner colour | gasp 1 |
| big save: `save{special}`, or `catch`/`parry` within 2 s of an on-target `shot` | LED defending colour 1 s; jumbotron `save` 2 s (`banner.catch` / `banner.parry`; special: `hint.gkSave`); flash 0.4 | special save: 2 shells defending colour (high only) |
| `ballPost` | LED white flicker 0.3 s | crowd gasp |
| `combo` ≥ 5 / `steal` | LED team flash 0.4 s | — |
| `hazard` (meteor/gust/vent) | existing hazardfx | crowd gasp; desert devil on gust |

### 6.5 Jumbotron (`scoreboard.js`, grass only; the other pitches use the LED ticker)

- Canvas 512×288 (existing). Layout: left 160 px portrait or badge; right text; bottom score bar.
- Modes: `score` (team short names, score, clock, period), `goal`, `save`, `golden`, `half`, `full`, `clash`, `kickoff`.
- Portraits: `portraits/<heroId>.webp` via `ctx.assets.image`, preloaded at `begin` for the 10 players (cached; missing → badge = side-colour circle with the first Hangul syllable of the hero name). Gfx must not import `src/ui/portrait.js` (layer rule).
- Font: the UI's Korean family read once from `getComputedStyle(document.body).fontFamily`, bold.
- Redraws: pop animation ≤ 10 Hz for 1.2 s (low 4 Hz), then static; emissive pulse via material colour.
- Backdrop mode (title): the pitch's Korean name instead of HOME/AWAY.

---

## 7. D. PITCH REACTIONS (`fx/decals.js` rewrite + `fx/kickup.js`)

### 7.1 Mark mesh

- One `InstancedMesh` (unit plane on the ground, `polygonOffset −2`, `depthWrite false`, renderOrder after the pitch).
- Atlas: 512×256 RGBA `DataTexture`, generated with a seed at load (0.7 MB with mips). Cells (128×128):

| Cell | Kind |
|---|---|
| 0 | footprint (mirrored by the scale.x sign for L/R) |
| 1 | skid strip |
| 2 | scorch |
| 3 | crack star (6 rays) |
| 4 | crater (dark rim, light core) |
| 5 | divot (torn turf ring) |
| 6 | wet patch / splash ring |
| 7 | long crack (legacy `addCrack`) |

- Per instance: `instanceColor` + `aD` = (cell, t0, life, fadeIn). The fade is computed in the shader from `uTime` (worldT), so there is **no per-frame CPU or matrix work**. Fade-out over the last 25%; life × 0.6 on low.
- Colours are precomputed per pitch from `look.ground` (darker/lighter factors), not hard-coded.
- **Caps** (one mesh, partitioned rings; total = `maxDecals·2`):

| Kind | low | mid | high | ultra |
|---|---|---|---|---|
| footprints | 0 | 24 | 56 | 88 |
| skids | 4 | 8 | 16 | 24 |
| scorch | 8 | 10 | 16 | 24 |
| cracks (incl. legacy `addCrack`) | 12 | 12 | 20 | 28 |
| craters / divots | 6 | 6 | 12 | 18 |
| splash / wet | 2 | 4 | 8 | 10 |
| **total** | **32** | **64** | **128** | **192** |

### 7.2 Per-surface table

| Pitch | Footprints (`step`) | Skid (`swing{slide}`) | Scorch | Cracks | Craters / divots | Other |
|---|---|---|---|---|---|---|
| grass | — | torn turf (dark green + soil), 8 s | fire/thunder | — | divot 0.35 m, 10 s, on `kick`/`shot` mag > 0.5 and slide start | — |
| dirt | yes, 4 s | groove, 8 s | yes | — | dust divot | — |
| beach | deep, 5 s | furrow + berm | dark glassy | — | small sand crater | tide zone: splash ring + wet patch + droplets (`surfaceAt` = WET) |
| moon | crisp, 14 s | grey furrow | yes | — | crater 1–2.5 m, 20 s, impacts with power ≥ 0.5 and `ballBounce` speed > 18 | — |
| ice | — | white frost scratch, 10 s | melt patch (wet blue) | star 1.5–3.5 m, 12 s: `hit` heavy/special_hit, `knockdown{hard}`, special impact, `ballBounce` > 22 | — | — |
| volcano | ash prints, 3 s (high/ultra only) | ash scuff | yes | dark cracks + fx glow sparks along them | — | — |
| palace | — | faint scuff, 3 s | yes | stone cracks on special impacts, 10 s | — | — |
| desert | yes, 5 s; fade ×4 during a gust hazard | furrow | yes | — | sand crater | — |

### 7.3 Triggers

- **Footprints** from `step{by,foot,x,z}`:
  - yaw = `match.players[by].yaw`, lateral offset ±0.11 m by foot, size 0.16 × 0.30 m
  - every step when sprinting, every second step when jogging
  - only within 22 m of the camera target
- **Skids** start at `swing{kind:'slide',x,z,dx,dz}`. Up to 2 active skids are tracked; each frame while `players[id].state === 'slide'` the strip length is set to the distance travelled (one instance matrix per active skid).
- **Scorch:** `hit` with element fire/thunder and `special{impact}` with those elements, size 1.2–3.0 m by power; meteor (existing hazardfx call).
- Hash-seeded yaw and variation (R4). The `addCrack`/`addScorch` signatures are kept.

### 7.4 Kick-up (`fx/kickup.js`, existing fx pools, × `look.kickUp.amount` × `particleScale`)

| type | Sprint step | Slide | Kick (mag > 0.6) | Hard land |
|---|---|---|---|---|
| grass_blades | 2 blades (#58C063, g 9, 0.5 s) | 8 blades + 3 clods | 6 blades | 3 |
| dust_puff | 2 puffs | 10 + ring | 4 | 8 + ring |
| sand_spray | 3 fast grains (g 12) | 14 spray + 4 puffs | 6 | 10 |
| slow_dust (moon) | 2 puffs, g 1.6, drag 0.3, 2.5 s | 10 slow | 5 | 12 + slow ring |
| ice_shards | 1 glint (glow pool, HDR 1.4) | 10 shards + 6 frost | 4 | 6 |
| ember_sparks | 2 sparks (glow pool, HDR 2) | 12 sparks + ash puff #3A2E2A | 5 | 8 |
| stone_dust | 30% of sprint steps | 5 light puffs | 2 | 4 |
| WET (beach tide) | 6 droplets #E8F6FF | 14 + ripple ring | — | 20 droplets on `ballBounce` |

### 7.5 Surface query

`ctx.stage.surfaceAt(x, z)` → small int: 0 = theme (`look.kickUp.type`), 1 = WET (tide band from `hazards.js`), 2 = SOFT (softSand zone). fx calls it at event time through `ctx`.

### 7.6 Precise `fx/index.js` edits (shared hub, Edit tool only)

1. `load()` (line ~183): `const k = info.pitch.look.kickUp; this.kick = (k && typeof k === 'object') ? k : { type: 'dust_puff', color: typeof k === 'string' ? k : '#C8B48A', amount: 1 }; this.dustHex = this.kick.color;` This fixes D7.
2. `_event` `step`, `jump`, `swing` (slide), `tackle`, `land`: call `kickUp(this, ev, m)` instead of `PRESETS.step_dust` / `slide_dust`.
3. `_event`: add one line `this.decals.onEvent(ev, m, this.ctx)` for marks.
4. `setQuality(q)`: add `this.decals.setCap(q.maxDecals * 2)`.

---

## 8. E. BUDGETS, DEGRADATION, ACCEPTANCE

### 8.1 Stage-share budget (stagelab and match; measured by `stadium_check`)

| Tier | Stage dc steady / peak | Stage tris steady / peak | 3D fans / cards | Cloth | Burst pool | Marks | Birds | Flash pts | Programs added |
|---|---|---|---|---|---|---|---|---|---|
| low | ≤ 45 / 48 | ≤ 60k / 62k | 0 / ≤ 680 | ≤ 8 | 480 | 32 | 0 | 0 | ≤ 6 (21 → ≤ 27) |
| mid | ≤ 75 / 80 | ≤ 110k / 115k | ≤ 340 / ≤ 340 | ≤ 24 | 1,200 | 64 | ≤ 7 | ≤ 300 | ≤ 9 |
| high | ≤ 90 / 96 | ≤ 150k / 155k | ≤ 680 / 0 | ≤ 48 | 2,400 | 128 | ≤ 12 | ≤ 600 | ≤ 10 (37 → ≤ 47) |
| ultra | ≤ 100 / 106 | ≤ 200k / 210k | ≤ 680 / 0 | ≤ 64 | 4,000 | 192 | ≤ 16 | ≤ 900 | ≤ 10 |

**Whole frame in a match:** ≤ 85% of BUDGET.

| Tier | Draw calls | Triangles | Texture MB | Programs |
|---|---|---|---|---|
| low | ≤ 102 | ≤ 150k | ≤ 54 | ≤ 34 |
| mid | ≤ 170 | ≤ 360k | — | — |
| high | ≤ 255 | ≤ 600k | ≤ 163 | ≤ 60 |
| ultra | ≤ 340 | ≤ 900k | — | — |

Expected draw-call delta vs baseline (grass):

| Tier | Steady | Peak | Composition |
|---|---|---|---|
| high | +3 | +5 | fans −2, cloth +1, flock +1, LED +1, stand modules +3, decals −1; peak adds flash + bursts |
| mid | +4 | +6 | — |
| low | +3 | +4 | — |

- Volcano low (93 today) → ≤ 95.
- Shadow pass unchanged: every new mesh has `castShadow = false`.

**CPU** (`__hk.perf` modules.stage, compared in the same run):
- steady ≤ +0.15 ms high and ≤ +0.08 ms low over baseline
- goal / ultimate event frame ≤ +1.0 ms (emission capped at 400 particles/frame; jumbotron ≤ 0.6 ms per redraw)

**Memory and textures:**
- Heap slope ≤ 1 MB/min.
- Allocation samples attributed to `src/gfx/stage/**`, `fx/decals.js`, `fx/kickup.js` ≤ 32 KB per 10 s of steady play.
- New textures: mark atlas 0.7 MB, noise 4 KB, ticker 0.25 MB. With Fable art: card atlas 8 MB, sky band 9.6 MB (high) / 2.4 MB (low).

**Bytes:** see R11. Props ≤ 60 KB added (per-pitch prop budget 1.0 MB unaffected).

### 8.2 Degradation on low (and mid)

| Item | mid | low |
|---|---|---|
| Crowd | near 50% 3D, rest cards | all cards (2 tris), same mood/animation chunk; tifo works |
| Flash sparkles | 300 | off (goal flash shown by LED + lights) |
| Cloth | 24 | 8 (banners only) |
| Bursts | pool 1,200 | pool 480; recipes use the low column; no gerbs |
| Fireworks | 8 shells | 4 shells, low layer only |
| Beams | as high | cut-in spot + lighthouse only |
| Pitch pools | 6 | 2 (spot, impact) |
| Sky | full | full (costs nothing), Fable band 1024 wide |
| Theme life | ×0.6 | birds 0, mist 0, glints 0, devils ≤ 1, streamers 0, leaves 0, spray 0; eruption bombs 20; motes 40 |
| Marks | 64 | 32, no footprints, life ×0.6 |
| Kick-up | × particleScale 0.7 | × 0.35 (existing) |
| Jumbotron | ≤ 10 Hz | ≤ 4 Hz redraws |
| LED ribbon | same | same (1 dc, cheap) |

### 8.3 Visual acceptance (LOOK at the shots)

- **Diagonal, high, steady play (any crowd pitch):**
  - the two supporter sections are identifiable by colour
  - over 3 s, at least idle sway, head-follows-ball and lean are visible
  - LED ads move
  - the stands never look empty (every tier, including low)
- **Goal + 0.8 s (orbit camera):** at least 3 of {crowd jump, LED chase/ticker, confetti, smoke flares, fireworks, strobe}. The scoring side stands and jumps while the other side sits / hands on head.
- **Ultimate cut-in:** the world is visibly darker (pitch luminance −30% or more) while the user is spot-lit and rim-lit; lightning is visible in a broadcast or close shot.
- **Golden:** a warm gold grade on the pitch and fog for the whole period.
- **Moon:** Earth in frame in the default view at kickoff.
- **Volcano:** an eruption seen within 30 s.
- **Beach:** a breaking foam line.
- **Sand/moon/snow/dirt after 20 s of play:** footprints and skids visible; scorch or crack after a fire special on ice/palace.
- **Brightness:**
  - fraction of grid pixels with luminance > 0.95: ≤ 4% in steady play, ≤ 15% at goal + 0.8 s
  - no full-frame luminance oscillation > 3 Hz (sampled at 30 fps over the goal strobe)

### 8.4 Regression gates (all must pass)

1. `node tools/check.mjs --require M3`: FAIL 0 (size within the title budget, or the split granted).
2. `node tools/simtest.mjs data matches --matches 10`: PASS (no sim change; pitches.js look-only edits).
3. `node tools/stadium_check.mjs`: PASS (§8.5).
4. `node tools/shot.mjs` on the 8 pitches (high diagonal), plus the spectacle shots: PASS, and LOOK at them.
5. stagelab `check()` passes at every tier.
6. Fable readers absent → no request to `tex/crowd/*` or `tex/sky/*` when the manifest exists; the render is identical to the procedural path (grid diff 0, same program count).

### 8.5 `tools/stadium_check.mjs` (new)

```
node tools/stadium_check.mjs [--tiers low,mid,high,ultra] [--pitches all|grass,beach,…] [--quick]
                             [--lab] [--match] [--mood] [--alloc] [--fable-dummy] [--shots] [--out .work/stadium]
```

- With no mode flag it runs `--mood --lab --match --alloc`. `--quick` = high + low on grass, beach, moon, volcano.
- Launch: reuse `startServer` from `./serve.mjs` and the same `playwright.chromium.launch` arguments as `shot.mjs`. Import `finalQuery` and `judge` from `./shot.mjs` (exported; its `main` is guarded by `isMain`). Viewport 1280×720, deviceScaleFactor 1.
- Output: `.work/stadium/report.json` + console table. Exit 0 pass / 1 fail / 2 infra.

| Mode | How | Fails when |
|---|---|---|
| `--mood` (node, no browser) | Run 3 seeded matches with `src/sim` (tools may import the sim) and feed every event + state at 60 Hz into `createCrowdMood`. | any field non-finite or outside [0, 1]; celebrate[team] < 0.95 or despair[other] < 0.95 within 0.1 s of a goal; waveK > 0 while tension > 0.5; trace hash differs between two runs of the same seed; average update > 5 µs |
| `--lab` | For each tier × pitch: `?scene=stagelab&pitch=<id>&quality=<tier>&freeze=1`. Measure steady at the 3 `CHECK_POSES` (via `__hk.stagelab`), then `lab.cue('goal',0)` + 90 frames (peak), `cue('ultimate')`, `cue('clash')`, `cue('golden')`, `cue('fulltime')`, `cue('marks')` (fills every ring to cap), `cue('wave')`. Read `stage.info()` and `stage.info().stadium` (fans, cards, cloth, burstsAlive, marks, birds, flashPts, beams). | over §8.1 for the tier; `programs.length` grew after the first cue; instance counts over caps; textureMB over budget; any `__hk.errors` |
| `--match` | For each pitch at high and low: `?auto=match&human=none&pitch=<id>&quality=<tier>&seed=3&ffwd=10&do=goal:0` (peak over the goal phase); an ultimate via the shot.mjs release preset; `do=phase:golden`; `do=phase:fulltime`. | whole frame over the §8.1 85% table; programs grew |
| `--alloc` | High grass + low beach: 600 frames of auto play with CDP `HeapProfiler.startSampling({samplingInterval: 4096})`, attributing bytes by `callFrame.url`; plus `usedJSHeapSize` slope over 60 s with `HeapProfiler.collectGarbage` at both ends. | > 32 KB / 10 s attributed to stadium files; slope > 1 MB/min |
| `--fable-dummy` | Generate dummy crowd strips and a 21:9 sky image in the page (canvas `toDataURL('image/webp')`) and inject them with `page.route` for `tex/crowd/1..6.webp`, `tex/sky/<id>.webp` and a patched `manifest.json` — **no files on disk**. Then run without the injection. | readers crash, cards not shown, band not shown, programs differ between the two runs, or the no-file run makes requests |
| `--shots` | Per pitch at high: steady, goal + 0.8 s, goal + 2.5 s, ultimate cut-in, clash, golden, full time + 2 s, marks after 20 s; low steady; grass night. Writes PNGs + the §8.3 luminance numbers. | luminance limits |

---

## 9. Work packages (order; each ends with its gates)

| WP | Content | Gate |
|---|---|---|
| WP0 fixes + infra | <ul><li>kickUp object read (7.6.1)</li><li>decals seeded yaw</li><li>crowd time-stop freeze + desaturate</li><li>floodlight day emissive</li><li>ice roughness, beach sun glare</li><li>scoreboard backdrop text</li><li>`stage.crowdMood` / `surfaceAt` / `info().stadium`</li><li>stagelab `cue()` items</li><li>`stadium_check` skeleton (`--lab` programs/dc)</li></ul> | check FAIL 0, simtest PASS, 8 pitch shots unchanged except the fixes |
| WP1 crowd | `crowdgeo`, `crowd.js` rewrite, `crowdmood`, procedural cards, sections, tifo; Blender `props_stadium.py` → `stand_upper` / `stand_corner` / `flagpole_bare` + `index.stadium.json` + `node tools/manifest.mjs` | `--mood`, `--lab`; LOOK at stand close-ups at 4 tiers |
| WP2 light/sky | lights modulation, beams, pitch pools, sky uniforms, director cues for cut-in/ultimate/clash/golden | `--lab` cues; cut-in shots |
| WP3 spectacle | bursts, flash, goal/kickoff/half/full sheets, LED ribbon + ticker, jumbotron | `--match`, goal shots per pitch |
| WP4 marks | decals rewrite, kickup, `surfaceAt`, tide splashes | `cue('marks')` caps, sand/moon/ice shots |
| WP5 life | life table × 8, flock, devils, mist, cloth, sea crests, eruptions, Earth placement | shots per pitch, `--alloc` |
| WP6 Fable readers | crowd cards, sky band | `--fable-dummy` |
| WP7 perf pass | all tiers, budgets, bytes, final LOOK review | all gates in §8.4 |

---

## 10. Requests to other owners (exact asks; nothing here is assumed)

1. **check.mjs / size-budget owner.** Allow a literal dynamic import from `src/gfx/stage.js` to `./stage/show/index.js` (add to `DYNAMIC_OK`). Count `src/gfx/stage/show/**` as match-path code. Until then, stage title-path growth is capped at +60 KB.
2. **post.js owner.** Layered grade API `post.setGradeLayer(id, grade | null)`, composited with the fx grade, so golden grade and dims can use real grading on mid+. Until then: lights, fog and sky only (R8).
3. **audio owner.** Read `ctx.stage.crowdMood` (tension, excite, hype0/1, celebrate0/1, despair0/1, chant, beat, beatHz, gasp slots) for the crowd bed; fallback `tensionOf(match)` (same formula as `tensionRaw`).
4. **settings / quality owners.** Optional setting `reduceFlash`, label '번쩍임 줄이기': stage caps strobe, lightning and flash amplitude to 30% and turns LED strobe into a pulse. No new quality keys are needed (R10). Optional future keys `crowdMax`, `lifeScale` only if tuning demands them.
5. **FABLE_PLAN owner (3.3).**
   - (dropped 2026-12-23, see 4.10) Crowd cards `tex/crowd/1..6.webp`: 2048×512 transparent strips, 8 fans each, feet on the bottom edge, neutral light-grey shirts (#D0D0D0–#E6E6E6) so tint works, no text or logos; strips 1–3 seated (arms down / clapping), 4–6 standing and cheering (arms up / scarf).
   - Sky `tex/sky/<pitchId>.webp`: 21:9, 180° around −Z, horizon at 32% from the bottom, left/right edges that mirror cleanly, no sun in the picture (or set `look.skyBand.sun = false`).
6. **Asset / layout owner** (`layouts.json`, `make_layouts.py`). Later, move the `STADIUM_EXTRA` code placements (`stand_upper`, `stand_corner`, wall/sand fan groups, flagpoles, cloth anchors) into `layouts.json`.
7. **camera owner.** If the camera API offers a small shake call, the stage would request `shake(0.08, 0.4)` on distant eruptions and the full-time finale. Otherwise none (the stage never moves the camera).
8. **fx owner** (FYI). `fx.decals.addCrack` / `addScorch` keep their signatures. New: `fx.decals.onEvent`, `setCap`, `fx/kickup.js`.
9. **sim / events.** No change needed: footprint yaw comes from `players[by].yaw`, skid length from player state, team side from `teams[t].dir`.
