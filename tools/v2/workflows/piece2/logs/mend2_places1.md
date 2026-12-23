# MEND2 PLACES-1 (log)
21:10 started; read brief, critics, ossuary.js, geo.js.
21:17 ossuary: vault (props4 vault), code-built coffins (307 tris) and bone heaps (1,038) in props3, corridor rows 78/60; ossuary_now 61.5k tris. ba_vault, ba_vault_past, ba_coffins.
21:23 belltower (roost beam split, side windows raised, course clear of glass, hills+lit windows behind), kit: arch reveals closed, ironRail round, cracks thin (also wear.js crackUp, unowned)
21:26 roofs: eave just under wall top (no strip through roofs, windows whole), washing lines clear of door/windows
21:33 moon (disc on the painted moon, no haze ring, leads before it), church section edges (two houses d 45 + low shed, same footprint), lantern posts on stone collars and out of stone/angels
21:43 (extras) bell: oak laid over the green inner sides of the frame, iron clapper; inn: thrown jugs, round smooth dishes, 28-sided bowls
21:58 bone heaps are heaps (mound wears the painted bones), arch of the cemetery gate in old iron, cracks as thin splinters; chapter_reach ALL OK; world_check running
22:10 world_check run 1: 5 FAIL = ossuary_now 33 static draws (my painted bones; c3's two short pillars now of 'stone': 32 again) and eshville 76,485/76,219 static triangles (new stall, hay, well and cart of props13: +1,400/+2,400). Paid back out of my things: urns of the cemetery gate -220, second row of far trees in 1697 -294: 75,822 / 75,832. Notices and cracks keep clear of hanging banners (kit.js hit). Run 2 started
22:29 skull crowns stained unevenly; ossuary 32 static draws again; the second dead tree of the churchyard taken away (only a broken limb of it showed over the low house); the leads before the red moon were black by a wrong option: now dark red. world_validate ALL OK (22:24)
22:40 world_check run 2 (eshville, ossuary both nights, tower): ALL OK, at most 75,567 static triangles, 32 static draws. Edits frozen; last validate and chapter_reach running

## REPORT
PLACES-1, end 22:52 UTC. Pairs (left before, right after): /tmp/claude-0/v3d/mend2/places1/ba_<name>.jpg

1 DONE ossuary roof: rock and vault stubs rise from the wall tops into black, both nights (ba_vault, ba_vault_past).
2 DONE nothing before the hero: roost beam split (ba_tower_beam), front coffins 78/60 high (ba_coffins), the two houses at the churchyard's mouth lower, same footprint (ba_church0, ba_church1). Left: a dark sliver of roof at the right edge of church_1.
3 DONE coffins six-sided with cross lids, some open (307 triangles); bone heaps of skulls, long bones, ribs (720, aim 700).
4 DONE red moon: no dark disc, it stands behind the window's leads (ba_moon).
5 lantern posts DONE (ba_lanterns, ba_lanterns_past); thatch and washing DONE (ba_thatch, ba_washing). "No more triangles in Eshville" is NOT met in total: now 75,309 (start 75,077), 1697 75,382 (start 73,510). Growth comes from the new stall, hay, well and cart in props13.js; my own things take less than before. Under the 76,000 limit.
6 DONE tower top: windows raised, band off the glass, hills, firs and lit windows behind (ba_tower_top). The land stays very dark.
7 DONE cracks (ba_crack), fences (ba_fence, ba_gate), arch shoulders (ba_arch).
Extras PART: oak boards over the bell frame's green inner sides, rounder jugs and plates at the inn; NOT looked at again on their talk pages (temper_home_04, inn_night_1_12). The market stall is another lane's work (props13.js).

CHECKS, fold_open only (phone2 not run)
world_validate: "ALL OK". chapter_reach: "ALL OK (chapter proofs)", 0 FAIL. Both after my last edit.
world_check: the first run had 5 FAIL (Eshville over 76,000 triangles twice, ossuary_now 33 static draws three times). Fixed. Then Eshville, ossuary (both nights) and tower "ALL OK", at most 75,567 triangles and 32 draws (limit 32, nothing spare); graveyard (both nights) and inn "ALL OK". The Eshville/ossuary/tower run was already going when I took one tree out of the churchyard.
Not measured in the browser: Eshville with whip_left (about +1,700 triangles in the validator), so it may pass 76,000.
Walk in pictures: ossuary, tower, graveyard, both nights where they exist. After it I changed bone heaps, the land behind the tower, gate urns and two short ossuary pillars; retaken only: 5 ossuary, 1 tower, 1 graveyard view.

FROM OTHERS
- Main session: bake folds, mirrors and glass once; walls, roofs, windows and door jambs changed in Eshville and the tower.
- I edited src/v2/env/wear.js (crackUp), which is in no lane's list.
- props13.js owner: measure whip_left; do not let Eshville grow.
- FIGHT (game/index.js): the hero turns into a flat blue figure behind bell posts (tower, ossuary_past_riddle_1).

STILL NOT GOOD
Green stain at the feet of the bell frame (baked model). Skulls seen from above are still angular. Fence rails seen along their length: orange top, black bars.

FOR THE OWNER
지하 납골당에 어두운 바위 천장이 생겨서 이제 땅속에 있는 방처럼 보입니다. 관과 뼈 더미를 새로 만들었고, 종탑과 납골당에서 카엘을 가리던 들보와 관을 치우거나 낮췄습니다. 창밖의 붉은 달에서 검은 테두리를 없앴고, 묘비를 뚫고 서 있던 등불 기둥도 옆으로 옮겼습니다.
