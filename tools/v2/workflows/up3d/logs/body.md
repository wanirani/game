22:05 BODY start: read brief, motion.js, skel.js, cast.js, play_motion_check
22:08 tools: body3d_lib / body3d_check / body3d_view / body3d_shot; first measure in /tmp/claude-0/v3d/body/before.txt (old tree /dev/shm/body_old = 55d6664): idle knee 14 mean 22 max, ready 53, run slide 1.7-2.8 mean 4.4 max, stop 48, roll 29, combo 15, corpse walk 11, armour 15
22:15 char3d/body.js (feet stay, pelvis up, small steps, lean) + motion.js hero + walking enemies: hero idle knee 14->11 mean, ready 53->28, stop slide 48->0.2, turn180 pop 25->17, run 1.7->0.5, soldier walk 2.4->0.3, armour walk 14.9->1.5, corpse walk 10.7->9.0 (still)
22:18 people (drivePerson), 120 Hz pose blend (Rig.keep/blend), feet on steps, carried weapons, stab aim. Townspeople in story walks 25-30 px slide -> 0.5
22:20 stab/thrust: blade at the target; play_motion_check updated 53/53, rules 208, whip_check 82, world_check fold ALL OK
22:23 cloth.js + cloth_bake.py: kael ponytail (2 bones) + 2 sash ends, sera veil (2 bones); kael.glb 827008->830116, sera.glb 844816->847064, 24->28/26 joints (renderer max 32)
22:29 weapon swing rate-limited (no roll flips); hero drive +3 us, soldier +6 us a tick
22:38 bend per bone once; in-game look OK (stairs, alberto, elise)
22:44 ready stance: head up, front hand off the face; owner_body.gif/png made; alloc gate 28841 of 32768 (standing 6498 of 12288)
22:47 120 Hz: planted sole jumps 4.3 -> 0.4 px between pictures; alloc old tree on this machine 41938 over shell (red), this tree 28841 (green) / 40096 under load; running whip_feel, world_check, smoke, game_check interp,turn,far
22:53 whip_feel ALL OK, world_check fold ALL OK, smoke NO ERRORS, game_check interp,turn,far ALL OK; fuzz 40000 ticks no NaN
22:55 DONE: all lane checks green; owner_body.gif 1.5 MB, owner_body.png; report handed over
