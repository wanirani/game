# VERIFY-3D-1, 2026-12-23 00:50 UTC - the ten worst things of round 1 (its stills: /tmp/claude-0/v3d/verify1/chapter/shots/)

## TEN WORST THINGS, WORST FIRST
Stills are in /tmp/claude-0/v3d/verify1/chapter/shots/. Causes come from looking and reading, not from trial fixes. Where I have no coordinates, I say so.

1. **A hit on the hero paints about two fifths of the screen red.** Where: any fight; seen in the square and on the way to the graveyard (no coordinates). Picture: 011_square_enter.png, 033_to_graveyard.png. Cause: the hurt veil is too large and strong. File: the hurt veil's code, which I did not trace; start at `src/v2/game/index.js`.
2. **People cast no real shadow and look pasted on, while dark ovals lie under nothing.** Where: everywhere; for example the square and the queen's hall near (711, 3607). Picture: 012_sq*, 112_boss_2.png. Cause: weak contact shadows, and puddle decals that read as lost shadows. File: `src/v2/game/index.js` (`_decals`), `src/v2/game/charr.js`, `src/v2/env`.
3. **The hero stands inside the candle flames when he rests or carves.** Where: church rest, eshville about (3640, 1600); graveyard carving spots about (300 and 900, 1540); the rest before the queen. Picture: 016_rest_church, 049_rest_church_past, 054_carve_a, 083_boss_rest. Cause: his spot is the candles' own place. File: `src/v2/world/eshville.js`, `graveyard.js`, `ossuary.js`.
4. **At the great bell his lower legs turn flat blue.** Where: eshville (4200, 1398), the place of every crossing. Picture: 017, 021, 028 to 030, 048. Cause: the hidden-hero silhouette shows through a thin railing. File: `src/v2/game/index.js` (hidden-hero test) or the railing in `src/v2/world/eshville.js`.
5. **Sera is glaring white in the dark ossuary.** Where: ossuary, the riddle rooms (no coordinates). Picture: 074, 075, 082; also a kneeling townsman in 008 and 014. Cause: people's light ignores the dark room. File: `src/v2/game/charr.js`.
6. **Floors change along ruler-straight, stepped edges, like carpets.** Where: ossuary, today's graveyard, the queen's hall (no coordinates). Picture: 062, 067, 068, 041_grave_now_a, 112_boss_2.png. Cause: ground patches meet without blending. File: `src/v2/env` (ground).
7. **Today's ossuary sinks into black.** Where: ossuary_now, the rooms before the queen's hall (no coordinates). Picture: 062 to 066, 069. Cause: too little ambient and lamp light. File: `src/v2/world/ossuary.js`.
8. **Fires hang on the wall top and wall face with nothing burning.** Where: eshville_now, x about 330 (z not measured). Picture: 001_opening, 002, 004. Cause: where the fires are placed. File: `src/v2/world/eshville.js`.
9. **Banners cover floating words and button prompts, and the objective text lies over bright house fronts.** Where: graveyard entry; the great bell (4200, 1398). Picture: 033_to_graveyard.png, 060, 061, 012, 013. Cause: no shared placement rule for the texts. File: `src/v2/game/hud.js`.
10. **The queen is half transparent and hard to see in her dark hall.** Where: ossuary_now, about (742, 3480). Picture: 085 to 093. Cause: low opacity and no light of her own against a dark floor. File: `src/v2/game/charr.js`, `src/v2/world/ossuary.js`.

**Also seen:** a thin neon outline of the bell ring climbs the walls (077 to 080, 099, 107); the plague corpse dies propped on its hands and its drops are plain white balls (023_st_p).

Log: /home/user/game/tools/v2/workflows/up3d/logs/verify1.md (its times for fixes 2 and 3 run a minute or two late). None of my processes is still running.
