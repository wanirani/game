# GROUND: BUILD - what the engine can carry for piece 4 (2026-12-24, 12:00 UTC)
Read in the code unless marked **[log]** (a lane's words, not measured again) or **[guess]**. No game run. S < 1 h, M 1-3 h, L more. Paths: play/ game/ ui/ world/ data/ = src/v2/..; T/ = tools/v2/; logs/ = T/workflows/piece2/logs/.

## 1. What is there
| thing | where | limits |
|---|---|---|
| Call | play/sim.js:490 `_skillGo`, :545 `_call`, :581 `setCaller`; aim play/lightables.js:66 | One caller at a time (`sim.caller`). `_call` always lays a LIGHT, whoever is named. No body comes: Sera is never seen when called. Costs 1 cell; reach, stay and rest by level (play/tune.js:57) |
| Second kit | play/heroes.js:17 `KITS`, `hands()`; hooks play/sim.js:61, 245, 768 | `change()` and `hands()` read `K.dome` unasked: a kit without a dome crashes. Blows swap by id only |
| Swap in the scene | game/duo.js:13 | Hard-wired to Sera: `SHE`, `AREA 'convent_now'`, door coordinates, `candles_lit`. Same Sim, health and dead; veil 0.4 s; save holds `state.hero` |
| Hooks, whip pull | play/sim.js:445, :889 | Ring: he flies to it (330 px). Lash: pulls small foes to him, him to big ones. Never a THING |
| Guard, parry | play/sim.js:339, :937 | Only standing still (`!moving`); same button plus stick = roll (:325). Front ±100°, parry 0.2 s. `atk.guard`: block / chip / break |
| Hard front | play/sim.js:860 `armorFront`; keeper play/enemies.js:80 | From the front 15 % damage; off while staggered |
| Lunging blow | play/sim.js:1196 `a.lunge` | One straight dash inside `strike`; a parry staggers the foe (:941), a plain block does nothing to him |
| Boss kit | play/bosskit.js:11, :41 | Kneel, rise, floor marks (a mark dies with its attack). Health floor hook: play/bride.js:72. Knell: sim.js:572 |
| Changing parts | world/live.js:17 `MOVES`, game/parts.js:139 | swing, slide, shrink, ring; by FLAG, one way at a time. Opens at 0.6 of the way, shuts at once |
| Breakables; light-ables, wind, stopped figures | play/breakables.js:15; lightables.js:133 | Jar, pot, urn, crate, barrel. Wind blows out candles, it does nothing to the hero |
| Ally's blow | play/sim.js:899 `lash`; game/duo.js `Watch` | A person posed with the hunter's drive who fights by a door: the pattern for a called Bran |
| Mirrors, films, talks | T/mirror_bake.mjs; game/films2.js, stagecam.js, sight.js | Mirrors are photographs (live ones take 0.9-1.4 s to build **[log dress.md:32]**). The camera finds its own place at each cut |
| Map | data/p2_tables.js:547, ui/mapview.js:102, :143 | Ranch 「불탄 목장」 and fort 「요새 터」 are ALREADY drawn, far off, no travel |
| Growth, chronicle, letters, shop | game/index.js:658, data/p2_tables.js, data/shop.js | All data; growth = temper, cells, call level |
| Motions | docs/v2/ANIM_LIBRARY.md:60, 67, 109 | In the library: `heavy` (hammer), `block`, `block_hit`, `push`, `carry`, `guard_walk`, `brute_walk`, `ground_slam`. MISSING: shield bash (its §7 names Shield_Push_Left 220). No upper/lower body split |

**Not in the 3D rules at all** (grep): pushables, weights, plates, damaging floors, moving solids, a four-legged rig, anyone who follows the hero.

## 2. What is missing
| need | smallest honest way | files | size | fallback |
|---|---|---|---|---|
| **Kit table made general** (first) | `dome` optional; duo.js takes area, places, line swaps from a table per area; HUD/pad ask `kit` | heroes.js, duo.js, sim.js, pad.js | M | - |
| **Bran called** | `_call` branches on `who`; new play/ally.js with ONE record: comes, plants, t, leaves. Shield = a solid box for foes and shots; blocks one great blow; steps on a plate if one is within reach. Body posed as `Watch` does | sim.js, new play/ally.js, new game/ally.js, cast.js | L | He appears planted, no walk: M |
| **Wheel** | Below | pad.js, game/index.js:1073, model.js, storyhost.js | M | Short press = call; a small second bust beside the button swaps |
| **Bran played** | Kit row + BRAN_MOVES; `guardWalk` at sim.js:339 and `_locomote`; charge in the roll's place; no roll | heroes.js, moves.js, sim.js, motion.js, duo.js | L | Three blows, guard walk, charge; no great blow |
| His great blow | play/ult.js is written for Kael's rows: a second, simpler table (one slam, one ring), its own picture | ult.js, fx/ult.js, game/ultshow.js | L | `ground_slam` clip + ring of the bell in amber: M |
| **Push, weights, plates** | New play/movers.js: a mover is a box in `W.boxes`; collision walks a flat list (collide.js:41), so changing x0..x1 is enough for bodies. Push along ONE axis between stops; plate = circle asks hero, ally, mover, then a flag or a timer | new play/movers.js, sim.js, parts.js (draw), save, world/lists_check.js | L | Slides to its stop after 0.6 s of pushing (a changing part, `slide`): S-M |
| Fire corridor | Rows `W.flames` { box, dir, period, on }: call `sim._hurt` with a source ahead of him, `guard: 'block', parry: false`: the shield then holds. But a block stops and pushes him back (sim.js:948): Bran's guard walk must take neither | new list beside `wind`, fx anchors | M | Bursts with the wind's clock |
| Chains | Swing: a timed circle on an arc + a drawn rope (game/rope.js). Drag: chain blow of a foe = `pullT` on the hero (exists, sim.js:375) | movers.js, rope.js | M each | Drag only |
| Furnace; falling grates | Prop + fire anchor + flag; changing part that slides in y, one blow under it | env/props14.js; parts.js, movers.js | S-M each | The grate only shuts |
| **Boss: charge met by the shield** | New play/gareth.js. Charge = `lunge`, with `onGuard(sim, e, atk, who)` called where runAttack gets its result (sim.js:1202-1204): 'guard' or the planted shield -> collar open N s; `floor` hook holds his health while shut | gareth.js, sim.js one line, enemies.js, chapter.js boss memory | L | A parry already staggers him today: keep it, so Kael alone is never stuck |
| **Horse** | No rig. Precedent: the bat has a rig of its own (T/castenemy_bat_rig.mjs). Stand, breathe, turn its head, walk one path: code-written bones | new horse_rig tool, cast.js, a person row | L | 1697: stands behind a fence, neck and tail move. Tonight: a ghost that stands, fades, is heard galloping. NEVER ridden: M |

**The press.** The pad sends DOWN at touch and UP at release (ui/pad.js:257); it knows nothing of long. The rules tell long: the bell by `bellHeld` ≥ 0.3 s (sim.js:472), the whip by `atkHold` ≥ 0.25 s (:484). The skill fires on DOWN. `inp.skillHeld` is ALREADY filled (game/index.js:1073) and nobody reads it. So: hook in reach -> fire on DOWN as today (a hook must never wait). One caller known -> as today. Two callers -> fire at release, or open the wheel at 0.3 s; slide the thumb, release = choose AND call. A tap then answers about 0.08 s later **[guess]**.

**Bran must not feel slow:** the hunter runs 410 px/s (tune.js:6); give the guard walk ≥ 300 and the charge ≥ 650 **[guess]**.

## 3. The piece switch
`PIECE = 2` (data/index.js:22) -> `makeStory(n)` (:40, `>= 2` merges P2_*) -> `pieceOf()` (game/piece.js:10): address `?piece=`, then storage `bn.v2.piece`, then PIECE. World areas know NO piece: they look at flags (`p2_open`, world/index.js:89, :255). So piece 4's areas may sit in the tree: without `p4_open` nobody gets there.
**Rule for the build: `PIECE` stays 2 until the owner's app; a lane types `?piece=4` in a page, `--piece 4` at a tool.** Use the number 4 (there is no 3); `>= 2` stays true.

| place that says 2 and means "the newest" | change |
|---|---|
| game/piece.js:8 `num()` takes only '1' and '2' | **`?piece=4` is silently ignored today.** First edit of round 1 |
| game/piece.js:26 `understands` | also false when `p4_open` / its first row is in the save and n < 4 |
| data/index.js:41 | second merge with P4_*; PIECE untouched |
| game/chapter.js:227, storyhost.js:518 `id === 'r2' ? 'end2' : 'end'` | a table ending -> card |
| title/index.js:39, :99; title/pages.js:112, :298 | scenes2.json only, two pages: make a list. Needs scenes4 |
| ui/model.js:18 `HOUSE`, ui/hud.js:13, nightfx.js:56, storyhost.js:24 (music) | know the convent only: new rows |
| world/index.js `AREAS`, `AREA_FLAGS` | new rows; validate then covers them |
| T/story_check.mjs:26, story_walk2.mjs | `>= 2`: runs, but would walk chapter 2 only |
| T/stage_check.mjs:17, balance3d.mjs:65, sound_bed_check.mjs:72, cast2_talks.mjs:92, title_scenes.mjs:7 | `=== 2`: with 4 (or chapter 4) they quietly test CHAPTER 1 |
| T/piece2_tables.mjs, piece2_sheet_check.mjs | paths, `ev4_`, names fixed: generalise with `--sheet`, or copy |
| T/release/chain.mjs:16 | default 2; `PIECE > 1` runs piece 2's set. Add `PIECE > 3` rows; piece 2's set must stay |
| T/fixtures | freeze story_piece2.json (as story_piece1.json) BEFORE the first data edit |

**What still leaks into an app built meanwhile:** all code; only ASSETS are listed (tools/deploy/v2_ship.txt, web3d_ship.txt). A broken shared file breaks piece 2. Guard: `play_seedrun`, `story_check --piece 2` equal to its fixture, chapter 2's bot after every round. New asset paths wait in a ship_add file until piece 4's app.

## 4. Budgets now
| what | now | limit / room |
|---|---|---|
| Static triangles, whole area, worst state (chain_rel8/validate.log), tonight / 1697 | eshville 75,993 / 74,915 · graveyard 55,047 / 49,851 · ossuary 66,925 / 51,682 · hill 75,098 / 75,862 · convent 131,748 / 116,124 · tower 20,192 · inn 11,808 | 76,000 is per VIEW (world_check.mjs:30): a long house in chunks may hold 130,000. **Eshville and the hill are full** |
| Draws per view | convent 40 with people **[log dress.md:23]** | 42, 32 of them static |
| Test yard (gc_*.log) | 35-58 draws, 146-234 k triangles, characters 117-187 k (14 k a body); peak 275 k | People cost more than walls |
| Textures | test yard 72-75 MB; convent tonight 110.9 **[log dress.md:24]** | 112 for the convents (world_check.mjs:29). Never three atlases at once |
| Prop atlas | 2048² full but for about 16 % in scraps, the largest at the top right; second 1024 × 512 about 17 % (my count) | **Piece 4 needs a pack of its own**, loaded only in its areas; props2 is the pattern (73 KB + 142 KB) |
| Garbage | fight 23.6 KB (fold), 24.6 (phone) a frame **[HANDOFF:63]** | 32.8 KB |
| App; save | 36,123,735 bytes, 26.3 MB before piece 2; a save up to 11 KB | Plan +10 MB again: about 46 MB |
| Models | 0.78-0.92 MB a person, ghost nun 0.27 | Piece 4: 4-5 MB **[guess]** |

## 5. Ten lessons of piece 2
1. **Green tools, stopped players.** A tool that travels (`go:`) hid a shut gate on the main road (logs/verify1.md:7, :64). Cure: every round ends with the touch bot on foot.
2. **The tool was the fault, too.** Every check that failed app 3's and app 4's release run was the tool's fault (HANDOFF:63-64). Cure: reproduce by hand first; change rows and counting tools together.
3. **A count is not a look.** "0 heads outside" with half a body cut off (logs/cast.md); nuns who read as long-haired women in trousers (verify2_worst.md 3). Cure: the lane opens its pictures, a stranger ranks them each round.
4. **Bodies done two or three times**: habits, fists, seats a hand too high, white cloth burning out. Cure: before round 2 one test hall with Bran, Gareth and foes under the warmest lamp: grip, walk, block, sit.
5. **Places done twice.** Hill: rounds 1, 2, 5, mend 2, mend 3; one grey wall in all rooms until round 4. Cure: a colour, a light and one great thing per room, in the sheet.
6. **Triangles spent before the dressing**: later props had to be paid back. Cure: first build stops at 60,000 a view.
7. **Files that everybody needs** (sim.js, game/index.js, storyhost.js): edits by report, lost or late. Cure: one owner a round; new systems in new files with one-line hooks.
8. **Rules without a picture**: mirrors all alike, candles that go out unexplained, a bell that struck nobody. Cure: each new rule needs a sign before, an answer during, a trace after.
9. **Foes that wait, hide or stand still**: round corners, `hid` but awake after a load, behind a lintel. Cure: save, load and lose every fight in its middle; no fight under a front wall.
10. **A loaded machine lies.** Browsers side by side failed screens and first15. Cure: one browser a lane; measure when quiet; release from a frozen tree.
Also: the bride stayed too hard for beginners from round 2 to 4: measure the beginner on day one.

## 6. How long piece 2 took (23-24 Dec, UTC, from the logs)
| step | lanes | from - to |
|---|---|---|
| Sheet: read, write, revise, plan | 3 readers, 1 author | before 03:22 - 04:04 |
| Round 1 | story, hill, lantern | 04:56 - 06:12; verify to 06:52 |
| Round 2 | engine, convent A, bride, cast A, hill 2 | 06:55 - 08:31; verify to 09:22 |
| Round 3 | convent B then road, cast, magic | 09:33 - 11:38; verify to 12:33 |
| Round 4 | stage, UI, Sera's kit, rooms | 12:35 - 14:28; verify to 15:37 |
| App 1 | chain 15:42 - 17:58 (one repair pass) | out 17:59 |
| Round 5 | Sera's swap, dress, audit | 15:46 - 17:44; verify to 18:40 |
| App 2 | chain 18:42 - 20:27 | out 20:28 |
| Hands, critics, mend 2, great blow | 6 + 3 lanes | 18:11 - 00:35; app 3 out 02:51 |
| Critics 2, mend 3 | 6 lanes | 04:04 - 06:20; app 4 out 09:32 |

A round = 1.3-2 h + 0.6-1.1 h of proof; an app = 1.8-2.3 h (one chain pass 50-100 min). From the sheet's start: cut version 14.5 h, whole chapter 17 h, the owner's version of today 30 h: **over 40 % of the time went into looks and repairs after "finished".**
**For piece 4 [guess]:** as much place work and MORE new rules (movers, ally, wheel, a full kit): 6 rounds of 3 lanes, mending before the first app.
Order: **0** switch, fixture, test hall, kit table · **1** story, ranch, movers + plates · **2** Bran called + wheel, fortress front, bodies · **3** Gareth's rules, fortress back, Bran's kit · **4** magic + sound, stage, UI · **5** swap, dress, audit · **6** critics and mend.
Cut first: walking horse, his great blow, swinging chains, free pushing. Never: Bran called, shield against charge, the walk through fire.
