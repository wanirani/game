23:57 start; frozen tree rel1 = bfa5f9e; baseline c7f8a8d in /dev/shm/apk15
00:07 fix 1 (rel1 + game): src/v2/whip/fxlink.js - the whip's own flash and ring of a hit stand 96 px behind the struck body (FX's open request)
00:15 chapter bot clean save -> ev_ending_home: 84 rows, failed 0, helps 0, page errors 0; alloc bisected (JIT warm-up of the new body code); draws/tris = APK 15; texMB +73 (ring copy) under inspection; fx_cover ALL OK with fix 1
00:18 body strips + body3d 67 rows ALL AIMS MET; chapter_states 28 OK; whip_feel OK with fix 1; whip_reach 4 coil lines are the same in APK 15
00:20 fix 2 (rel1 + game): world/ossuary.js sky.dark + game/index.js _load sky canvas: no outdoor sky over the walls of the queen's hall (still 084_boss_enter)
00:25 p0 PASS, story_boot + first15 OK, old saves 13/13 (30 s each)
00:31 fix 2 looked at: dark over the hall (sky_before_after.jpg)
00:33 fix 3 (rel1 + game): game/index.js - no floating '0' when a blow does no damage (kneeling queen)
00:50 after fixes 1-3: game_check (touch,turn,interp,far,seams,ctx,cycle,ui) OK, world_check OK, whip_feel OK, cross_edge OK, story_cross30 OK, boss legs 073->flee and 078->sent OK; screens fold 123/0, cross 5/0, whip_bell OK. Not run: game_check alloc (real tool: only a timeout) and troute, owner_fix, whip_press, whip_many, dist build, phone2.
