# BODIES2 lane log
- 13:05 UTC start; read the brief, round0, bodies.md, the sheet 5, 6, 8.4, 10.4, the code of the hold layer
- 13:15 STEP 1 CHAIN SMITH done (looked at: 5 sides, walk, brute_walk, strips of all clips from 2 sides, near ones). READY; both new bodies are in ship_add.txt.
  - BODY `chain_smith` 2.05 m, 14,158 tris, 32 joints, 509 KB; apron 2 cloth panels, bucket + collar wholly on the head bone, tongs on the hip, fingers.
  - HANDS: right `w_forge_hammer`, left `w_chain_hook` (his bought throw is used MIRRORED: the left arm throws, the hammer stays in the right). The hook hangs by its ring from the fist and swings by its own weight; the hammer goes by itself to his belt while both hands are at the chain (chain_throw 0.90-2.20 s, chain_reel, chain_hauled) and comes back.
  - SWITCH: `actor.hook = false` the hook has left the hand (true = it hangs there again). `actor.fistPoint('L', out)` world point where the chain ends; `actor.hookPoint(out)` the ring, `actor.hookPoint(out, -21)` the point of the hook. Call after place(); write into your own array. A flying hook: draw prop `w_chain_hook` (ring at y +15 cm, point +x) from the scene.
  - SLIT: `actor.faceK` 0..1 (motion.js driveActor already raises it at a wind-up) or `actor.opt.heat` 0..1; never under 0.3. Orange-red.
  - CLIPS (all: speed 1, the enemies' clock may warp the wind-up; strike seconds are in clip.meta.strike):
    `smith_idle` loop 3.6 (his idle; also `walk` or `brute_walk` at 70 px/s) · `chain_throw` 2.60 s, strike 0.80-0.98 (let the hook go at 0.88, `hook=false`), 1.30-2.20 he hauls hand over hand, back to the stance at 2.6 · `chain_reel` loop 0.96 (two pulls: 0.0 and 0.48) for a longer haul · `chain_hauled` 2.20 (0.11 torn forward, 0.60 on knees and hands, 1.25 gets up; the rule moves him) · `smith_blow` 1.45, strike 0.44-0.60 (warp the wind-up to 0.70) · `smith_stamp` 1.35, strike 0.55-0.65 · `empty_hand` 2.0 (play with hook=false)
- 13:40 STEP 2 SIX BROTHERS done (looked at: idle, ready, walk, relieved of all six from two sides; strips of all attacks; near ones). ONE TABLE: `src/v2/char3d/brothers.js` (pure data): BROTHERS[id] = { name, R, L, hold, idle, walk, turn (deg/s), moves: { name: { clip, speed, windup, strike, recover, reach, step.. } }, chain, then }, BROTHER_IDS, BROTHER_CLIPS.
  - LOAD: cast.load([{ model: 'ember_knight', tex: 512, who: ['rolf','dit'] }], ...) loads their things too. ACTOR: cast.actor('ember_knight', null, { who: 'rolf' }), or for a pooled body cast.arm(actor, 'rolf') (sets weapon, grip, shield and the hold; actor.who). Without `who` he has the old sword as before.
  - HOLD by the thing: halberd, shovel, spear = both hands on the shaft (char3d/holds.js PoleHold: standing head up and slanting, ready = lowered at the foe, run = level; on his knees it stands upright on its butt); tower shield = the shield layer; blade, mace = one hand, on his knees they stand point down before him under both fists (this is also the old sword's: leftover of BODIES closed).
  - CLIPS (speed 1, strike second = the sheet's wind-up, so no warp at 보통): pole_thrust 0.60-0.72 / 1.9 s · pole_chop 0.60-0.72 / 1.9 · coal_fling 0.70-0.80 / 1.75 (coals leave the blade at 0.72: weaponMatrix(), weaponPoint(95, out)) · spear_charge 0.70-1.20 / 2.3 (brace, run, stop; the rule moves him 520 px/s in the strike) and spear_run (loop, for a longer run) · blade_a 0.60 / 1.75, blade_b 0.34 / 1.5 · dit_push 0.45 / 1.35 · mad_a 0.60 / 1.75, mad_b 0.40 / 1.5 · mace_a 0.60 / 1.8, mace_b 0.60 / 1.8, mace_c 0.80 / 2.0. All end in idle_combat.
  - rattle_hit 0.30 s (struck on black iron: plates shiver, 8 cm back in the clip; the rule adds the half step, about 14 px).
- 13:20 (clock) STEP 3 CAPTAIN done (looked at: strips of all clips, near: scrape, run, chain, stagger, chop from two sides, bare_face; shoulders with raised arms before and after).
  Section 6, row by row: `atk` -> clip (speed 1; strike second = the sheet's wind-up; the tail comes back to idle_combat):
    cut -> `cap_cut` strike 0.65-0.81, 1.50 s · chop -> `cap_chop` 0.95-1.11, the axe sticks until 2.05, free at 2.5 s · shoulder -> `cap_shoulder` 0.45-0.59, 1.25 s
    charge -> `charge_scrape` 1.10 s (the axe is drawn over the floor 0.18-0.42 and 0.62-0.86: sparks at weaponPoint(100, out)) then `charge_run` (loop 0.50 s; at 760 px/s play it at speed 1.61; its own pace on him is 471 px/s) then `charge_stop` 1.2 s (0.9 of it is recovery); into a pillar: `stagger`
    chain -> `cap_chain` strike 0.80-1.05 (thrown with the LEFT hand: actor.fistPoint('L', out)), hauls 1.10-1.70, 2.2 s · anvil -> `cap_anvil` two blows: 1.00 and 1.50, 2.4 s
    hauled by Bran: `kneel_down`/`relieve`; met charge: `press` (BRAN's branposes.js) · kneel -> `relieve` 1.6 then `relieved`; film bare_face -> clip `bare_face` 6 s: helm off with `actor.helm = false` at 2.1, he lifts his face 2.9-4.4.
  The axe has two new holds: 'trail' (drawn along the floor, its head on the ground whatever the pose) and 'low' (struck: out to his right, clear of the horns: stagger, hit_light, hit_heavy, stun). hold.want = 'trail' | 'low' works too.
  Shoulder plates of Gareth and Bran: tools/v2/body4_stiff.py (run ONCE on each; the files keep their size, only weights).
- 13:26 (clock) STEPS 4-7 built (looked at near and in strips).
  GRETA: hold 'staff': the fork's butt stands on the floor on her right while she stands, nods, talks; goes with her step in walk, run, limp. Away with it (she sits, she ladles soup): `actor.wield(null, null)`; back: `actor.wield(cast.props.get('w_hay_fork'), null)`.
  POT: `await cast.pot(actor)` (loads pot + lid for that body), then `actor.pot('side' | 'breast' | 'stamp' | '')`; `actor.lid = 0..1` any frame. side = from the left fist by its grip, always upright, swings; breast = both hands, front ahead; stamp = right hand and thumb over its front (ember_shown). The coals lie about 13 cm under the origin of actor.offM. For kael, hadwin1 and any body without a shield.
  CLIPS: bran `hold_gate` (loop 2.0, trembles, fists at 1.9 m, shield and hammer stand beside him) · `gate_out` 2.4 (push at 0.6, back from under it 0.85, ends 24 cm behind his place: move him by -14 px and fade to idle) · `lift_helm` 3.4 (hands at the helm 1.2, off 2.1, before his breast 3.0; Gareth's hips 0.75 m before his) then loop `helm_held` 4.0; the helm model between fistPoint('L') and fistPoint('R') · `sit_asleep` loop 5.0
         hadwin1 `laugh` 4.4 (down 0-0.5, still until 1.5, head back 2.2-3.2) then loop `laugh_on` 3.6 (ebbing) · kael `hauled_line` loop 1.2 (move him 0.62 m = 36 px a round, 30 px/s, forward)
         These clips exist only while the piece is 4.
  SHIELD ON HIS KNEES: whenever Bran plays sit_idle, sit_down (from 0.9 s), sit_asleep; any other seat: `actor.rig.hold.want = 'knees'`. 'down' = shield flat on the ground, hammer on its head.
  CLASP: rides on the chest now (it hung off the collar when he bowed), glows orange with its edges to be seen instead of one flat bright shape.

REPORT of LANE BODIES2 (13:05 to 13:31 by the container's clock)

STEPS. 1 chain smith DONE. 2 six brothers DONE. 3 captain DONE. 4 Greta DONE. 5 pot DONE (the stamp pose is only fair). 6 clips DONE, plus lift_helm/helm_held for the film bare_face. 7 leftovers PART: shield across his knees, sword point down, clasp and seat height done; feet of the four with the enemy driver NOT (there are no KINDS rows for them yet).

NUMBERS. Smith 14,158 triangles, 507 KB; Greta 13,808, 451 KB; oath.glb 91 -> 117 KB. oath_check all good (now also covers the new clips). castenemy_check ALL OK. body3d_check exits 1 with 2 misses in the full run: gareth turn slides 3.6 px (limit 3; the tree of 13:03 has the same miss), chain_smith turn sole 0.6 px under the floor (new row of mine). Garbage 32-48 bytes a tick like the hunter; captain and smith 80-130; Greta walking 64. Loaded without page error: pieces 1, 2 and 4 (graveyard, convent, inn, west, eshville). Card memory and triangles per frame NOT measured.

LOOKED AT: all new clips near and in strips; all bodies together in eshville_now from the game's camera. Not seen: a real fight, the films, the pot in the hunter's hand in the game.

FOUND AND MENDED. seats.js worked out a seat while the shield bent the arm: Bran's wrist lay under the table. The captain's left hand jumped 70 cm in one tick in cap_cut: it now lets go and grips over 1/8 s. The clasp hung off the collar when he bowed. The smith's skin was chalk white: toned down by body4_soot.py.

DEPARTURES. bran.glb and gareth.glb rewritten (stiff shoulder plates). body3d_lib.mjs and oath_look.mjs (--six) extended.

EDITS NEEDED
- src/v2/play/motion.js, P_OWN: add greta: { back: 0, up: 0.1, max: 14.5 } (turn 6.0 -> 1.7 px run alone, tried in a copy). NO row for chain_smith: every one I tried made his turn worse (3.4 -> 6.3 or more). Gareth: max 17 only gives 3.3.
- src/v2/char3d/clips2.js:96 and src/v2/game/rope.js:36 pose a body with rig.hold on, as seats.js did: set rig.hold = null while solving, then put it back. Read, not tested.

CONTRACT (seconds of every clip are in the log)
- cast.load([{ model: 'ember_knight', who: [ids] }]); cast.actor('ember_knight', null, { who }); ids in char3d/brothers.js: rolf ian dit bern loren markus.
- await cast.pot(actor); actor.pot('side'|'breast'|'stamp'|''); actor.lid 0..1. Take the whip out of his hand first.
- actor.wield(right, left); (null, null) puts Greta's fork away: do that before she sits. actor.hook = false once the smith's hook has flown; actor.fistPoint('L'|'R').
- Bran: hold_gate (loop 2.0), gate_out 2.4 (ends 24 cm behind his place: move him -14 px, fade to idle), lift_helm 3.4 (helm off at 2.1; Gareth's hips 0.75 m before his), helm_held, sit_asleep. The shield lies on his knees in sit_idle, sit_down, sit_asleep; at any other seat: actor.rig.hold.want = 'knees'.
- hadwin1: laugh 4.4, then laugh_on (loop 3.6). kael: hauled_line (loop 1.2, 30 px/s forward); the line itself is not drawn.
- Clips for kael, bran and hadwin1 exist only from piece 4 on.

STILL NOT GOOD. Stamp pose: the right hand hides part of the pot's front, the thumb hardly shows. cap_cut and both overhead chops are very fast (a hand up to 49 cm a tick). For about 0.1 s after Bran takes the shield up again his fist is up to 2 cm off the handle. Small tear at the top of the smith's apron slit; Greta's hat brim slightly broken; a blue patch at Bran's plate edge with arms raised. Bran's steel fists stay closed at the gate and the table.

사슬 대장장이와 그레타, 여섯 기사, 단장이 저마다의 물건을 손에 쥐고 움직이며, 브란은 문을 떠받치고 방패를 무릎에 얹고 앉을 수 있습니다.
다만 실제 싸움과 이야기 장면 속에서는 아직 확인하지 못했고, 몸을 돌릴 때 단장의 발이 조금 미끄러지는 문제가 남아 있습니다.
