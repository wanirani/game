# lane SOUND (early start beside round 1)
- 13:38 start (box to 15:18). Read common, rounds, brief, sheet 2.2/6/7.4/8.7/9/10.7, SOUND_FEEL 18-21, bran.md; ambience.js, sound.js, table.js, fxbridge.js, build_bed_audio.py

13:44 UTC - STEP 1a: tools/v2/audio/piece4_sounds.py stands (recipes of 8.7, all by formula) and build_bed_audio.py takes it in (as it does piece2_sounds.py). 41 files in the main bank (249 KB) + 9 in bed/ (127 KB) = 376 KB of the 400 allowed. The older files are bit for bit the same (index compared). The main bank samples of piece 4 stand in the index's `sfx`, NOT in its `names`: the other chapters never fetch or decode them.
