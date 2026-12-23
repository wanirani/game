# CAST-A log (piece 2, round 2)
06:55 UTC start, box to 08:55. Briefs, sheet 5-6, CAST notes, ANIM_LIBRARY 5/9/11, motion.js, body.js, cast.js, people.js, the pictures of the nine rigs read. All nine packed files pass castenemy_check as they came.
06:57 FOR BRIDE - clip names of `elsebeth` (and `elsebeth_old`), write them into KINDS.elsebeth now; they are in the model's own file, a name that is not there yet falls back to idle without an error:
  idle/walk `float_idle` · lash `bride_lash` · bloom `bride_cup` (the cup is raised) · waltz/lastwaltz each turn `bride_waltz` (one full turn, no turn of the body needed) · curtsey `bride_curtsey` · drain `bride_drain` (arms wide) · bind `bride_bind` (the cup turned over)
  hurt `hit_light` · stagger `stun` · kneel `bride_kneel` (held at its end) · rise `bride_rise` · death `bride_kneel`. Leave `cut` out: each clip brings its own strike span.
06:57 FOR ENGINE - the ghost nun gets a file of her own (`ghost_nun`), the sisters and the stopped figures are `nun`: modelOf('ghost_nun') and modelOf('nun') stay as they are, nothing to edit.
06:58 nun: assets/v2/char3d/nun.glb (11,594 triangles, 360 KB, 1024 picture, people are drawn at 512) is on disk and in READY. FOR ENGINE: the body of the stopped figures stands, modelOf('nun') gives it now.
07:09 START AGAIN (box to 08:58). Found in the tree, made between 06:58 and 07:05 and not yet in this log: tools/v2/cast2_build.mjs (gen2/bodies -> assets/v2/char3d, one run makes all), cast2_sew.mjs (robe of the ghost nun), cast2_tex.py (her picture), src/v2/char3d/clips2.js (motions of one body: bride, ghost nun, maid), all 8 GLBs written, body3d_check has rows for the new people. Not looked at yet: agnes, maid, bride, young, old, camilla. READY has only nun.
07:11 pictures: mirror_maid (skin -> tarnished silver, one clean mirror for a face, legs dark) and camilla (hair dark behind) painted by cast2_tex.py; all eight files built again, looked at from front, back, near: good. READY now: nun, ghost_nun (own file), mirror_maid, elsebeth, elsebeth_old, camilla. ENGINE/BRIDE: no edit needed, modelOf gives them. ship_add.txt written (8 bodies). Next: agnes and nun_young miss one aim each (a planted foot 4.3 / 3.7 px > 3 at stop / turn).
07:12 agnes and nun_young repaired in motion.js (P_OWN: a trailing foot is lifted sooner, 14.5 px; the settling step is higher): body3d_check ALL AIMS MET, 90 rows, chapter 1's rows as before. READY has all eight. castenemy_check ALL OK.
07:15 cast.js: CARRIES (a body brings what it holds: the bride her thorn handle in the right hand and the gold cup upright in the left, the maid a face that lights up at a wind-up, +1 draw each while it shows); freed with the body. motion.js: GOWN (skirts of the bride and the ghost nun swing as one bell, turn 0.2 / 0.12 s after the chest), a kneel and a rise of her own, faceK. FOR BRIDE: put no `weapon` and no `grip` into KINDS.elsebeth; clips.rise 'bride_rise' is played by itself for 1.15 s after a kneel. FOR MAGIC (round 3): the lash leaves the handle at a3.weaponPoint(21, out). seedrun 180/180, old enemies' rows equal line for line.
07:18 whip handle 38 cm and cup 25 cm in her hands; maid: two blows of her own (doll legs, face stays on him), darker cloth, face flash seen in the game; ghost nun without the pale band at the hem; bride_drain/bind/kneel/rise looked at. castenemy_check 10 files ALL OK; enemies rows: only the old skeleton_soldier -0.7 px, as in the base tree.
07:21 camilla: one pose and a breath (clips2 STILL), never turns her head to him; TEMPO rows for agnes, nun, nun_young, camilla; sisterTint(id) in src/v2/char3d/standins.js; elsebeth_old: gown of dried blood instead of pink, ash hair, deeper cracks. Looked at in the game with src tools/v2/cast2_game.mjs (new: --put enemies, --folk people, --walk, --old).
  - **FOR ENGINE (3 exact edits; tried in the page, the change of body works):**
    1. src/v2/game/people.js, the line `if (Array.isArray(d.tint)) { a3.tintK = d.tint; }` -> `a3.tintK = Array.isArray(d.tint) ? d.tint : sisterTint(d.id);` with `import { sisterTint } from '../char3d/standins.js';` (this also clears the tint a pooled body kept from its last owner).
    2. src/v2/game/people.js, in the same build(): `turns: !!TURNS[pose]` -> `turns: !!TURNS[pose] && d.model !== 'camilla'` (she stands with her back to nobody and turns to nobody).
    3. src/v2/game/index.js: the two methods _age(K) and _swapAge(e) of /tmp/claude-0/v3d/p2/cast_a/swap.js as methods of the scene (text below), `this._swapAge(e)` for every enemy whose def.model2 is set, once a tick right after the loop with `this._take(e)`; and `if (g === 'door_guard') this._age(KINDS.elsebeth);` in wakeGroup(g), so her second body is fetched during the last fight before her door and not in the middle of hers.
        sc._age = function (K) { const c = this.cast, J = this._modelJobs, id = K.model2; if (!c || !id || c.assets.has(id) || J.has(id)) return; J.add(id); c.load([{ model: id }], [], { texCap: this.perf.texCap }).catch((er) => console.warn('[v2g] model failed to load:', id, String(er?.message ?? er))).then(() => J.delete(id)); };
        sc._swapAge = function (e) { const K = e.def, id = K.model2, a = e._a3; if (!id) return; if (e.active || e.bphase > 1) this._age(K); if (!(e.bphase > 1) || !a || a.asset.id === id || !this.cast.assets.has(id)) return; const p = this._poolOf(id), b = p.length ? p.pop() : this.cast.actor(id, null, { height: K.height }); if (!b) return; const i = this.actors.indexOf(a); this._free(a); b.kind = e.kind; b.e = e; b.hitAge = 9; b.dieAge = -1; b.dieHold = 0; b.accDt = 0; b.vis = true; b.kbT = 0; b.wasDead = false; b.seed = a.seed; if (!b.warnH) b.warnH = new Int32Array(8); b.warnN = 0; b.warnAtk = null; b.dx = a.dx; b.dz = a.dz; b.anim.play('float_idle', { fade: 0, restart: true }); b.anim.update(0); e._a3 = b; this.actors[i] = b; };
07:23 maid: a row of her own in the walk table (straight doll's legs standing, low shuffle after a blow), new measured rows mirror_maid walk/attack/idle; bride: bride_age (hands to her face while her years leave her; played by itself in state 'age'), stays down when sent while kneeling. Her drain and the maid's walk + lunge looked at in the running game: good.
07:29 MEMORY of tonight's convent (stats.gl.texMB, effects 25.5 MB counted in): as it loads now 113.9 (maid still 1024) -> with elsebeth_old, nun_young and camilla too 121.9: OVER. Maid now 512 in her file (373 KB): 117.9. Measured with the soldier and the mage at 512 as well: 109.9 = inside 110. The old bodies' files stay as they are (chapter 1).
  - **FOR ENGINE (exact edit 4, src/v2/game/index.js, the line `const cMods = ...`):** `...eModels.map((m) => ({ model: m }))` -> `...eModels.map((m) => ({ model: m, tex: area.id === 'convent_now' && /^(skeleton_|gravekeeper)/.test(m) ? 512 : 0 }))`. cast.load knows `tex` (a body's own cap; 0 = none). (corrected 07:45: with the dressed rooms the first version, skeletons only, gives 110.5 = over. With the armour too: 106.5.)
  - FOR CONVENT-A / B: pose 'sit' works for nun and nun_young (she has a bowl motion of her own): the seat is about 45 px high, put a bench under it. Sisters' tints by id: sister_cart, _cat, _ward, _table, _watch, _wall_l, _wall_r (standins.js sisterTint; needs ENGINE's edit 1).
07:35 left_ch1 line (people in strong coloured light): TRIED, NOT SOLVED, taken out again (cast.js and motion.js draw chapter 1's people as before). Two caps on people only, measured at the three named places (lit half of the figure : what is around it; spread = folds):
  - only the colour of the light pulled towards grey, brightness kept: no change (Elise 1697 1.44 -> 1.44, spread 0.048 -> 0.049).
  - a ceiling on the sum of light at 0.92: folds come back (Elise 0.048 -> 0.077) but she sinks further into her bright floor (1.44 -> 1.27; the aim is 1.6); Sera in the ossuary 1.90 -> 1.79; the pair in the square 2.99 -> 2.84 and still flat. In between (1.12): 1.35, pair unchanged.
  - so it is not the lamps' share. The pair is pale because their own cloth is cream (repaint sera's veil shadows / villager_m's shirt); Elise is under 1.6 because the floor of 1697 round the lamps is bright (0.51): that is the world's light. Two of the three can only be mended there.
07:45 MEMORY again, with CONVENT-A's dressed rooms: 108.5 as it loads now, without elsebeth_old, nun_young and camilla. With all three: 118.6 (sum). With edit 4 as corrected (soldier, mage, armour at 512 in this area only): 106.5 measured. Soldier, mage and armour at 1024 and at 512 side by side in the convent: no difference to be seen.
  Looked at in the convent: her glide, lash, waltz, kneel, rise, drain; the maid's fan and lunge with the face lit; the dead nun; the sisters of 1697 at the table and in the ward. Garbage in node, bytes a tick with the rules: ghost_nun 3668, elsebeth 6018, mirror_maid 4188 (chapter 1's grave_ghost 6536, soldier 12224). Owner sheet: /tmp/claude-0/v3d/p2/cast/owner_people.png.
  - FOR CONVENT-A and ENGINE: 108.5 is read too early. 2.0 MB of scenery (world 44.9 -> 46.9) arrive a moment after the area opens, so tonight's convent sits at 110.5 without the three extra bodies, 118.6 with them, 106.5 with edit 4 (one page, three readings after each other, repeated twice).

## REPORT
REPORT, CAST-A, piece 2 round 2 (07:08 to 07:54 UTC of a box to 08:58)

FINISHED, by step
1. nun, ghost_nun, body of the stopped figures: DONE. Sisters are told apart by a light tint per id (sisterTint in standins.js); it is subtle, because stronger ones dye the white linen.
2. agnes: DONE, brisk (TEMPO 1.14). PART: her packing motion is in her file, but no area row asks for it.
3. mirror_maid: DONE. Doll's stand, walk and two blows; her mirror face lights up at every wind-up.
4. elsebeth: DONE. One body, ten motions of her own, thorn whip right, cup upright left, gown swings as one bell and turns 0.2 s late. All of BRIDE's clip names resolve.
5. nun_young, elsebeth_old, camilla: DONE. No cut was needed.
6. STAND / TEMPO: PART. TEMPO rows are in; no STAND rows (nobody needed one).
Leftover of chapter 1 (people flat or orange in strong coloured light): NOT SOLVED. Two caps tried, measured, removed. A ceiling on the light gave Elise her folds back but took her from 1.44 to 1.27 (aim 1.6); the wounded pair stayed flat. Cause: cream cloth and a bright floor, not the lamps' share.

NUMBERS
- castenemy_check: all files OK. body3d_check full run: all aims met, 94 rows (new: four people x 6 or more, maid walk / attack / idle). With --only enemies the old skeleton_soldier misses by 0.1 px; the tree before my work does the same.
- Chapter 1: seedrun 180 of 180 equal; its people's and enemies' rows equal to the old tree. story_check 0 errors.
- Memory of tonight's convent, limit 110 MB: 118.6 with everybody before the caps, 106.5 with maid, soldier, mage and armour at 512. In the joined tree I read 103.8 with the bride's second body, without nun_young and camilla (2.7 more). ENGINE logged 91.3; I could not reproduce that. 2 MB of scenery arrive late: a reading at once is too low.
- Garbage in node, bytes a tick with the rules: elsebeth 6018, maid 4188, ghost nun 3668 (old soldier 12224).

LOOKED AT MYSELF, in the running game: all eight beside the hero; both nights of the hill, the convent of both nights; walks 0.2 s apart (agnes, nun, nun_young, maid); bride glide, lash, waltz, drain, kneel, rise, change of age; maid fan and lunge; ghost nun's veil. Studio only: bride cup, curtsey, bind. NOT looked at: bride_age in motion, camilla at her window, a phone, the low tier.
Owner sheet: /tmp/claude-0/v3d/p2/cast/owner_people.png

DEPARTURES
- The bought motions of the bride and maid are not used (they turn half way and swing her legs); hand-written ones instead.
- New tools: tools/v2/cast2_{tex.py,sew.mjs,build.mjs,game.mjs}.
- I logged a memory recipe that was too weak (skeletons only, 110.5) and corrected it.

EDITS ASKED OF ENGINE: all four are already in (tints, Camilla turns to nobody, second body at door_guard, caps). One more, optional: src/v2/game/people.js POSE add `pack: 'pack'`, then a row of Agnes with pose 'pack' shows her packing.

FOR THE NEXT LANES
- KINDS rows need no weapon: CARRIES in src/v2/game/cast.js says what a body holds.
- MAGIC: the lash starts at a3.weaponPoint(21, out).
- CONVENT: pose 'sit' needs a seat about 45 px high.
- DRESS: only about 3.5 MB are free in tonight's convent; a second 1024 atlas (5.4 MB) does not fit without another cut.
- Sera's staff is not installed (tools/v2/gen2/props, round 3).

STILL NOT GOOD
- The sisters share one face and look like sisters by blood. All hands are fists. Coats and skirts of the living have no cloth bones. The maid is still a little pale in cold light. Camilla stands with her feet wide.

FOR THE OWNER
2장에 나오는 새 인물 여덟 명이 모두 게임 안에 들어갔고, 주인공 옆에 세워서 크기와 걸음걸이를 확인했습니다.
신부 엘제베트는 가시 채찍과 금잔을 들고 미끄러지듯 움직이며, 거울 네 개를 모두 밝히면 백발의 본모습으로 바뀝니다.
다만 1장에서 강한 불빛 옆에 선 사람들이 밋밋하게 보이는 문제는 이번에 해결하지 못했고, 새 인물들도 아직 실제 휴대전화에서는 확인하지 못했습니다.
