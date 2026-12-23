# MAP lane log. Start 2026-12-23 01:47 UTC
- 01:50 steps a, c, f in: HUD words veiled behind panel/screens; 이름 없는 무덤 둘 written at the ossuary door (old saves repaired on load); 3.9 s hold for the knell before boss.sent; story_check 0/0
- 01:51 map data (src/v2/data/map.js), strings, model map()/travel()/letters(); story_check 0/0, fonts ok
- 01:56 mapview.js + wiring (index, cards map button, pause row, icons map/letter), host travel, step letter; now checks
02:12 banner / objective rule in hud.js (keepOff + placeBanner: banner takes the free place nearest its own; prompts drawn over the band; objective, section and guide on a soft dark ground; banner fades while a choice is asked). screens_check places fold_open 8 ok 0 failed. Map drawing redone (ridges, crowns, fields, reeds, compass, ring words, bats/birds); phone2 map 12 ok.
02:20 docs: UI_API 10.8/10.11, DATA_FORMAT 14, STORY_SCRIPT regenerated; the pin on the map is now his candle; white drops off the sheet; sluice label kept inside on phone2.
02:28 banner keeps higher / smaller before it goes under a prompt, clear of the hero; places 16 ok on phone2 + fold_open (smallest 0.64 at the graveyard bell on phone2)
02:38 owner sheet /tmp/claude-0/v3d/owner_map.png; numbers and called words stay under a standing banner; section name hidden behind panels; full screens_check fold_open running, then the chain (/tmp/claude-0/v3d/map/chain.sh)
02:44 screens_check fold_open full: 160 ok, 3 failed (two were the check's own old expectations, fixed; the bag's bytes per frame to be measured again). ui_check 3238 ok, 8 failed while hud.js was being edited by another lane ('mid is not defined' in one page load): to be run again. reach, boot, saves ALL OK, bot 052 -> ev_oss_enter 36 rows, 0 helps.
