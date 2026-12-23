# LANTERN - log
- 04:56 UTC start. No older log. Tree 3cbf713.
- 04:59 step 1 DONE: tools/v2/play_seedrun.mjs + fixtures/seedrun_ch1.json (18 fights x 10 seeds, 259,942 ticks, 29 kinds of events; the places are kept in the base, so a change of world/ does not show; seen failing with callDur 5.01: 67 of 180). Old tree in /dev/shm/lantern for comparisons.
- 05:04 steps 2-8 written once, not yet tested one by one: KINDS ghost_nun 64, mirror_maid 130, elsebeth stub 3600 (models through modelOf); src/v2/play/lightables.js (candles, mirrors, thorns, fog, stands, wind, the stopped); sim.js callTarget / setCaller(id, level) / setGrowth / waves / hand bell. seedrun 180 of 180 equal, play_rules_test 213 of 213.
