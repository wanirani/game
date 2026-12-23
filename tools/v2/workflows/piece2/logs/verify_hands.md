# VERIFY-HANDS log
- 20:19 UTC start; read the briefs, hands.md, the diff
- 20:21 node checks of the chain OK (11, with this tree); 86 chapter-2 talk pages looked at, hands cropped at full size: good; Kael actions running in the browser
- 20:22 69 chapter-1 pages and 43 Kael pictures looked at: good. Bodies' pictures outside the hand patch: mean difference 0.6-1.5 of 255, largest 32 - nothing lost. Found: a dark speck on nun_young's wrist (table_past)
- 20:23 REPAIRED in the tree: hands_bake.py (the last point of the wrist ring took its colour from beside the hand's patch, up to 11 texels) and all 20 GLBs baked again: 2-4 uv values moved a body, everything else bit-equal; speck gone
- 20:27 bent wrists, grips from six sides (Kael 9 clips, Sera 9), 12 bodies in talk gestures, no-pop test over all clips (75,360 ticks, no bad number, largest turn 43 deg a tick, fist to open in an enemy's cast)
- 20:48 Elsebeth: whip handle stood in front of her face in float_idle (5.8-8.5 s; live tree too) and through her crown/neck in bride_age: both poses set anew in clips2.js (CHEEK, bride_age), seen in bride_intro, bride_face and the fight; ANIM_LIBRARY.md line on float_idle. Node checks 11/11 again after GLB rebake and poses; game_check alloc fold_open ALL OK (398 / 15485 over shell); phone2 new and old running
- 21:05 phone2 alloc: new ALL OK (1365 / 19591 over shell), old tree 1273 / 19849: the same. Live tree already holds the GLBs with my wrist fix; missing there: clips2.js (whole file can be copied) and the float_idle line of ANIM_LIBRARY.md. /dev/shm/vh deleted. VERDICT GO, all 20.
