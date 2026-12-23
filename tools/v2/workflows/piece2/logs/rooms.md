# ROOMS - round 4 log (time box 12:35 - 14:05 UTC)
- 12:35 start, no earlier log. Briefs read.
- 12:50 first pass: skins.js (wall colour per light-grid corner, no draws) + props11.js (barefield, rootcrack, starsky) + skins on tonight's far and door walls; first pictures: five clearly different rooms; to fix: dark hall, green too strong, draws hall/rest 42/43 (folds not planned yet), a stray line
- 12:47 floors lit from the open side (hall +36 %, corridor +31, rest +32, chapel +26), cups' shadow, roots, plaster islands reworked
- 12:51 hill: gate trunks crooked with real spikes, bank with broken lip and roots, chapel roses with side shoots, hedge drawn 22 % taller (box unchanged); name stone left: no document gives the four names
- 13:02 triangles brought back (chapel frame +5 %, hall +3), folds redone, ids/boxes/enemies/exits equal in 33 states
- 13:07 world_check fold_open + phone2, four areas: draws at most 30 static / 34 total, page errors 0; only its old texture line fails (+12.4 MB, start tree +9.7)
- 13:20 world_verify_node ALL OK (once, whole); world_validate ALL OK; folds --check up to date; garbage of the frame no more than the start tree (magic_shell, one round); docs ENV_KIT 27.12, AREA_FORMAT 17.4

## REPORT

ROOMS, round 4 (12:35 - 13:25 UTC). No commit, no generation, no file of another lane touched.

**By step**
1. FIVE ROOMS - DONE, seven walls: cloister green lime, corridor ochre with a great field of bare brick, chapel white under a painted night sky with a root-split crack, hall bare field stone with soot over the hearth, rest room bare brick with two islands of plaster, mirror room old rose with roots, sick room white over blue. Red moon and blue light as before.
2. FLOORS - DONE. Mean brightness of the walking strip, before -> after: hall 22.7 -> 32.7 (+44 %), its east end 22.6 -> 33.1 (+46 %), after the table fell 23.7 -> 31.4 (+32 %), corridor 28.0 -> 36.7 (+31 %), its west end 30.5 -> 38.5 (+26 %), chapel 25.7 -> 34.3 (+33 %), its east end 26.7 -> 32.9 (+23 %), rest room 32.5 -> 42.9 (+32 %). Patterns and the pews' upper edges can be seen before the candles. He is still 1.9 to 2.6 times as bright as what is round him (before 2.0 to 2.7).
3. SICK ROOM'S DOORWAY - DONE by VERIFY2 before me (low wall, open top). Looked at after my colours: five spots tonight and one in 1697, he is seen from head to foot in all.
4. HILL AND GATE - PART. Gate: crooked trunks with real thorns, no hoops. Chapel roses: side shoots with flowers. Court hedge: drawn 22 % taller, box unchanged. Bank: broken lip and roots, but its top line is still straight. Not touched: mist, side gate.
5. NAME STONE - NOT. No document gives the four names; I did not invent any.
6. CUPS - DONE. A shadow under each of the seven, also after a load.

**Measures**
- Ids, walking boxes, enemies, exits, triggers: equal in 33 states of convent, hill and inn. Only `actors` differs (STAGE's work), and lights and triangle counts (mine).
- Chapter 1, convent 1697 and the inn: meshes equal byte for byte.
- world_validate, world_folds --check, world_verify_node: all OK. The last ran before one small late change to the cups' drawing. chapter_reach: every line ok as before, one count is higher (more people, STAGE).
- world_check, fold_open + phone2: at most 30 draws static, 34 in all; in the full scene 39 at the sick room (before 37). Page errors 0. It ends in FAIL on one line: textures +12.4 MB over the test route, its limit is 8. The start tree failed the same line with +9.7. Whole texture memory 108.2 MB (before 104.2, limit 110).
- Triangles per picture: at most +8 %. Counted without the hero, the altar spot is +18 %, chapel west +15 %, mirror room +10 %: over the 10 % if that is how it is meant.
- Garbage: standing 2.4 KB a frame, start tree 3.8, on the test yard only, one round (the second timed out). Not measured in the convent.
- look_read gives no numbers in the convent ("hero not seen", in the start tree too), so his contrast is from my own script on the pictures.

**Looked at**: ten places before/after. All better, none only fuller; the cloister's back wall is a little darker than it was. Owner sheet: /tmp/claude-0/v3d/p2/rooms/owner_rooms.png (left before, right after). Not watched: the fall of the red table in motion (its phases were built and counted, start and end were looked at).

**Departures**: wall colours are baked per corner of the wall's grid (no texture, no draw); floors are brighter by lights, not by paint. The corridor's glasses were photographed again.

**From others**: STORY/owner: four names for the stone. Nobody else.
**Next lanes must know**: ENV_KIT 27.12. After a change to the corridor run mirror_bake; after a new material world_folds. Room for textures in the convent: under 2 MB.

**Still not good**: the bank's straight top; the crack turns brown when the chapel's candles burn; the name stone's dashes.

오늘 밤의 수녀원은 이제 방마다 벽의 색과 모습이 달라서, 그림만 보아도 어느 방인지 알 수 있습니다.
어두워서 보이지 않던 바닥은 밤의 느낌을 지키면서 약 4분의 1에서 2분의 1 가까이 밝아졌고, 바닥의 무늬도 보입니다.
병자의 방 문틀에 새길 네 사람의 이름은 이야기 문서에 없어서 아직 넣지 못했으니, 이름을 정해 주시면 넣겠습니다.
