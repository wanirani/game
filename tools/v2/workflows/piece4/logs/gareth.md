# LANE GARETH log (round 2)
- 14:41 UTC start. Read common, round2, brief, sheet 5-7 10.3 12, PLAY_API 21, bride.js, bosskit.js, iron_rules.md, bran.md.
- 14:50 UTC real gareth.js in the tree (all three parts, clasp, lock, rings, fires, rim, kneel written; not measured yet); bosskit kneels: rises:false; lines 1, 2 in sim_lines.md. Copy with the lines: /dev/shm/gareth (sync.sh; BN_SRC=/dev/shm/gareth/src/v2)
- 15:03 UTC rules lines 1, 2 are in (FIRE-RULES). Balance: health 5,200 gave usual 242 s; LOWERED to 3,800 (never raised). Heals a half of the hunter's health at each part (breath 0.5). Row `captain` in STEPS4, captainBot in play_bot, players know rings/fire/rim. A charge that has struck the hunter opens nothing at the anvil/pillar (else the naive bot gets a free opening): naive stands at 60 %.
- 15:12 UTC normal, 20 seeds, hp 3,800: usual 180, good 182, beginner 293 (all win) · captainBot 12 of 12 (161-203 s) · beginner bot (two of three calls late) 12 of 12, mean 273 · naive stands at 60 % · seedrun 180/180. NEXT: motion.js (charge clips, clasp, bow after 12 s), hall by address, gareth_states.mjs, pictures.
- 15:31 UTC SECOND RUNNER starts (box to 16:45). Reading.
- 15:40 UTC NEW tool tools/v2/gareth_look.mjs (his hall by address, no story; strips of every act). motion.js: charge_scrape / charge_run / charge_stop, axe trails while he walks, sways while the clasp is open, bows deeper after 12 s on his knee. Looking.
- 15:43 UTC Looked at (strips in his hall): charge now lowers the horns, scrapes twice with sparks, runs with the axe behind him, brakes. KNEEL WAS NOT A KNEEL (he stood in a wide lunge): mended, relieve -> relieved, axe laid beside him. Hauled: on one knee in 0.25 s, held up on his axe. Clasp band of the body (Actor3D.clasp) was set by nobody: motion.js does it now. Fire of the collar: leaps, burns lower so that his head is seen, flickers 0.7 s before it shuts (e.glowT). Bran on a sun now turns his shield to the captain.
- 15:40 UTC (e) bran_fit: all within 6 px (nearest -5.4), feet still. In the page with the REAL captain (new flag: bran_strips.mjs --only shove,thrown --captain gareth): gap -5 .. -6.9 while pressed, feet 0-2 px from 0.62 s on; when thrown his left arm passes the shield rim for 0.2 s (gap -22). balance after the edits unchanged: 293 / 180 / 182 s.
- 15:46 UTC (f) four small numbers in gareth.js: open 1.5 -> 1.65, breath 0.5 -> 0.75, kneeT 1.5 -> 1.8, charge 26 -> 23 damage; his health as it was. 40 seeds normal --revive: 325/186/181 -> 268/178/174 s. (g) a part does not end while he leans on Bran's shield (S.meet); a fall beside the kneeling man leaves him kneeling. (c) written: tools/v2/gareth_states.mjs + fixtures/gareth_save.json
- 15:49 UTC gareth_states.mjs: 28 of 28 with ENGINE's one line (request P-G1 in verify1_play.md; --patch puts it in for the tool); without the line the health comes back whole when the app is closed after a fall. Kneel, fall and load there: good.
- 15:59 UTC gareth_soak.mjs written (400 seeds OK); thrown captain reels again (kx kept)

REPORT - GARETH, second runner (15:31 to 16:00 UTC)

DONE (first runner's parts I-III stand, proofs run again)
(a) Motion. motion.js, his three charge clips: he lowers the horns and scrapes twice, runs leaning with the axe behind him, brakes. Walks with the axe trailing. Hauled: down on one knee, held up by his axe. The kneel was only a wide lunge: now a real knee, axe laid beside him, head bowed after 12 s. The band at his throat (Actor3D.clasp) was set by nobody: it is now. While open he sways instead of freezing.
(b) Hall by address, no story: index.html?scene=v2g&piece=4&v2auto=0&area=forge_now&spawn=anchor&callers=bran,sera
(c) tools/v2/gareth_states.mjs (save: fixtures/gareth_save.json): falls, saves, loads in each part and at the kneel, one fall in mid-charge. 28 of 28 WITH the one line asked of ENGINE below (--patch puts it in for the tool); without it health is lost (below).
(d) New tool gareth_look.mjs (strips in his hall).
(e) Shove. bran_fit: all within 6 px (worst 5.4), feet still. In the page with the real captain (bran_strips.mjs --only shove,thrown --captain gareth, my new flag in BRAN's tool): worst 6.9 px at 0.42 s, 6.0-6.2 after; feet 0-3 px from 0.62 s. So 1 px over the measure there. Bug found and mended: thrown off the shield he did not move; now he reels about 95 px.
(g) Read as a stranger. Mended: a part cannot end while he leans on the shield; a fall beside the kneeling man leaves him kneeling. New gareth_soak.mjs (random hands, stolen health, falls; 400 seeds, 1,199 min of fight, 1,741 falls, 207 kneels): nothing sticks.

PART
(f) Four small numbers in gareth.js, health still 3,800: blow on the open collar 1.5 -> 1.65, breath between parts 0.5 -> 0.75, knee after the haul 1.5 -> 1.8 s, charge 26 -> 23. Chosen from about ten trials on 20-40 seeds, so small differences are noise.
balance3d --piece 4 --mode fights --fights captain --revive, beginner/usual/good, seconds:
 normal, 40 seeds: 325/186/181 before, 268/178/174 now (falls 2.3/0.3/0.15)
 story, 20 seeds: 249/188/170; red, 20 seeds: 355/191/182 (beginner falls 5.1)
 Good stays at 174, not 160: the count of charges sets the pace. All won, but only because --revive stands him up again. Without it, before these numbers: 0/65/90 % won; not run since.

PROOFS: seedrun 180 of 180; play_rules 350, forge_rules 173, bran_rules 45, play_motion 53, call_rules 52, oath_check, marks_check: no failure. The last three ran before the final edit (the reel).

LOOKED AT: strips of the acts on fold_open. Six wind-ups are told apart by the body at about 80 px; I saw them with the floor marks showing, so this is not a blind test. Collar fire leaps, then burns lower and flickers before it shuts. Hall, lane, Bran and fire stay readable.

DEPARTURES: the four numbers above. Bran on a sun mark turns his shield to the captain (gareth.js turns the ally's direction).

EDIT NEEDED, ENGINE, src/v2/game/chapter.js line 122 (also P-G1 in verify1_play.md, not in at 15:57)
 old: if (!fresh && e.bphase === 2) B.cur = B.hp;
 new: if (!fresh && (e.bphase === 2 || D.locks !== undefined)) B.cur = B.hp;
Without it, closing the app between a fall and his waking gives him full health (0.866 -> 1; in part II 0.539 -> 1 and part I again).

CONTRACT
bossState() adds: part 1-3, clasp 0..1, rays (Bran's), lock { at (0 = none), cracks 0-6 }.
Opens the collar: called Bran or Bran on a sun 4 s; shield of the played Bran 4 s; pillar or anvil 2 s; parry 1.5 s.
Events: clasp {id,n}, claspShut, claspDull, lock, boss.phase 2 | 3 | kneel | sent, ring, burn, rim, sunHint, shieldWall, ironHit, glowHit.
sim_lines.md: none of mine open (1 and 2 are in).
BRAN-SWAP: the rows P3 at "ROUND 4, BRAN-SWAP" in gareth.js, and the count c.met in openClasp.

STILL NOT GOOD
- If he kneels behind the anvil, it hides him from the game's camera (seen once, in the states tool). For ENGINE.
- Charging from the near side, his wind-up is cut by the lower edge: only the horns show. For ENGINE's camera.
- A load (not a fall) in part III forgets charges already met.
- The anvil hides his lower half while he strikes it.
NOT MEASURED: garbage per frame, frame time, a phone-sized screen, a whole fight by a person, part III with Bran played.

가레스는 이제 도끼를 끌며 돌진하고, 싸움이 끝나면 한쪽 무릎을 꿇고 고개를 숙입니다.
보통 난이도로 모의 싸움을 돌려 보니 보통 실력은 약 3분, 처음 하는 사람은 두세 번 쓰러지며 약 4분 반이 걸렸습니다.
쓰러진 직후에 앱을 닫으면 가레스의 체력이 모두 돌아오는 문제가 남아 있으며, 고칠 한 줄을 담당 작업에 넘겼습니다.
