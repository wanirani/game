# READ - play, pacing, feel, look on the Fold (2026-12-23)
Read whole: PIECE2.md, PIECE2_OWNER.md. Checked against: PLAY_API 15, src/v2/play (sim, enemies, tune, moves, difficulty), crossing.js notes in ENGINE_API, films.js, data/dialogs_dungeon.js, the balance table after_normal.txt, lane reports, owner sheets of LIGHT and STAGE. Read only in part: GDD (sections 1, 2, 4, 7, 9), the plan's corrections (1-33), STAGE, SOUND_FEEL 20, ENV_KIT 26. Not read: STORY_CANON, STORY_SCRIPT, the plan's body, its review. Nothing was run but the sheet check (passes). My Korean lines are not font-checked: run the sheet check after taking them in. Seconds marked "est." are my arithmetic from measured numbers, not measurements.

## FINDINGS, gravest first

1. **The lantern cannot be put on a mirror in the boss room.** Where: §6 act 1, §7.1, §10.3, tip `mirror_light`. The sheet aims the light at the nearest unlit thing only at a lantern stand; the boss room has no stand. In the code (`sim.js _call`) the light falls under the locked enemy within 260, else 80 px ahead. So 「솜씨」 beside a mirror mostly lights Elsebeth's feet: she stays at 50 % and he does not know why. Change, for §7.1 and §10.3: "Aim of 「솜씨」: (1) an unlit mirror, candle or thorn within 260 of him and inside the 120° before him (stick, else face); (2) the locked enemy within 260; (3) 80 px ahead. The thing that would be lit wears a thin amber rim BEFORE the press." Proof line for U5: locked on the bride at 100 px, mirror at 240 in front: the mirror is lit.

2. **Every health number is from before BALANCE.** Where: §5.5, §6, §12 (U6). Elsebeth has 1,000; the queen now has 4,500 and takes 145-149 s, about 30 damage a second. Elsebeth would last about 35 s of blows (est.), the shortest boss of the game after the longest. The nun's 38 is called "tougher than the grave ghost", who now has 46; one combo does 41. The maid's 60 falls to 5 blows, two of them after the half health where her only trick begins. Change: first guesses nun 75, maid 150, Elsebeth 3,600; delete "wins in 60-95 s". Aim for Elsebeth on normal, all three model players: 105-125 s with the bind, shorter than the queen because the owner wants it brisk; falls in the chapter at her: beginner 1-2, usual 0.5-1, good 0-0.2. Give her the queen's `slip / cool`. Put chapter-2 rows into `balance3d.mjs`; §12 names the meter as proof for U5, U6 and the audit, on all three difficulties.

3. **Sera's candles can become a game of luck.** Where: §7.1 wind, §7.3, sequence 49. The soft draught blows every 6 s for 1.2 s and puts out c3, c5, c6 unless a light stands; her dome stands 5 s and rests 4 s. If the three do not fit under one dome (r 190; at even spacing in a 2-screen room c3-c6 is about 850 px), a candle must survive the 4 s rest: only about 1 start in 8 fits between two gusts (est.). He will relight the same candle for minutes, in his first minutes as Sera, with ghosts on him. Change: "A soft gust bends a flame, it does not put it out at once: a candle in the draught burns 15 s after her light has left it (the flame leans and shrinks in the last 4 s), then goes out. After it has gone out twice it holds. On 이야기 the soft draught never puts one out. Petals run over the floor 1 s before each gust." Bot proof: seven lit in under 90 s in 20 of 20 seeds.

4. **The prop is no puzzle: chapter 1 asked it, and the card prints the answer again.** Where: §3 crossing 5, §8 seq. 44, `choices`. `dialogs_dungeon.js` 48-50 already has 석상 / 나무 상자 with 「돌은 백 년 뒤에도 그대로다」 / 「나무는 백 년이면 삭아 없어진다」. Here the same choice carries the same verdict, and it is the one deed whose problem he has not seen. Change: (a) he meets it first: at 171, through the bars of the chapel's inner door, a look at the dark mirror room, its shutters rusted shut; Sera: 「저 안쪽 덧문도 닫혀 있어요.｜빛이 하나도 안 들어요.」 (b) the card describes, it does not judge: 받침돌 「무겁고 차갑다」 · 받침목 「가볍고 단단하다」. (c) keep the wood branch, but see 13.

5. **The minute table measures nothing: 42.5 minutes of fighting on paper, about 4 in the hand.** Where: §2, §1, owner page 「약 90분」. Written: five corpses 3 min, the cloister 4 min, the bride 10.5 min. Measured in chapter 1: three corpses 11-13 s, five 18 s, three ghosts and two mages 11 s. My sum for the chapter: fights about 4 min, crossings 1, some 200 pages of talk 12-13, films 1-2, walking and looking 8-12: about 30-35 minutes, not 90. The rule "no 5 minutes without a fight" passes only because the fights are stretched. Change: a second column "hand clock (s)" from meter and bot; the rule is checked on that column; the owner page says 「처음 하시면 한 시간 안쪽」 until the bot and a person have been timed. Aim: fighting 8-9 min with the bride. Length comes from finding 6 and the rooms of finding 21, never from walking or text.

6. **The groups are chapter 1's, and too small.** Where: §9 `enemyGroups`. Chapter 1's first groups die in 5-9 s; the balance lane says: one more enemy per group, not more health. Arrivals I would write (aim: common 10-15 s, the three "hold" fights 22-30 s):
   | group | now | make it |
   |---|---|---|
   | st_deep | 3 corpses | 2 on the street, 2 from the alley behind him when the first falls |
   | hill_ghosts | 3 nuns | 2, then 2 behind him; the second pair sobs first |
   | hill_bend + gorge_bats | 2 soldiers 1 mage; 4 bats | one fight: 3 soldiers, the mage on the bank above, 4 bats when the mage falls |
   | hill_corpses | 3 | 3 in a row on the narrow bridge, then 2 over the parapet behind |
   | gate_corpses | 5 in two waves | 3 + 3 + 2, from the road and out of both hedges (hold) |
   | wall_bones | 3 | 5 rising exactly where those of the gate fell |
   | court_well | 5 bats 1 mage | 5 bats and ONE maid out of the well's black water (finding 8) |
   | cloister | 3 nuns 2 soldiers | 3 nuns 2 soldiers, then 2 soldiers 1 mage through the arches (hold) |
   | corridor_maids | 2 at once | 1, then 2 |
   | chapel_door | 2 nuns 1 soldier | 4 soldiers in the doorway: the whip after Sera must feel like a storm |
   Never more than two bats of a group left alone: the last two dive at once (chapter 1's tower: 3.6 s without a blow).

7. **All ground fights of 1697 are the same slow corpse.** Where: rows 122, 135, 140, 160: 15 corpses with one attack, a grab that cannot be guarded; five of them cost a beginner 59 % of his health. Make each its own problem: the street = roll behind; the bridge = the long lash down a narrow line; the gate = the sisters on the wall ring a hand bell once per wave, the front row stands dazed 2 s; the sick room = they come one by one through a door, he holds the doorway. Drop one of the four if work is short: the street.

8. **The first new enemy that fights differently comes half way (165).** Until then he meets bones, bats, corpses and a ghost he knows. Bring one maid forward to the well at 151: she steps out of its still water, fights plainly, and at half health sinks back in and comes out behind him. Teaches "she comes out of what shines" before the lantern has to answer it. Her entry gets the 1.2 s first look there.

9. **The nun asks nothing new of him.** §5.5 says so itself ("a known rule, a new face"). Give her one tell and one answer he owns: she lifts her veil (0.7 s, cold light under it, a rising breath), then glides 220 px. A short ring of the bell while the veil is up breaks it: 1.5 s stagger for every nun in reach. Rolling works too. In the chapel she goes for the nearest burning candle and snuffs it with the same tell unless she is struck or held. Then the grave ghost = ring to see, the nun = ring at the right moment, and Sera has something to protect.

10. **Two lessons under pressure.** (a) seq. 33: 「거울 비추기」 is taught while two maids strike. Change: one maid stands IN glass m3, looking at him; nobody attacks; Sera at the stand: 「거울 속에 있어요. 비춰 볼까요?」; he lights it free of charge, she beats against the silver; then the others come out of m4. (b) seq. 47: at one moment a new body, staff, dome, candles, draught, ghosts. Change the order: first candle, no enemy; `chapel_weep_1` wakes on `lightCount 1`; the first draught candle comes after four are lit; `chapel_weep_2` stays at four but only 3 s after the first gust was seen.

11. **The tip for Sera names two buttons; a lesson panel follows one.** `storyhost._lessonTick` closes on one action. Split: `sera_light` 「「솜씨」 — 발밑에 등불을 켠다」 at the first candle, `sera_staff` 「「공격」 — 지팡이로 세 번 친다」 when the first ghost shows. `play_sera` goes. Every tip of §9 needs its `action` written beside it; `mirror_read` and `inn_night` have none and stay for their reading time. `knell2` and `anchor` repeat chapter 1: objective text is enough.

12. **Without the bell and without a guard, is Sera helpless between two domes?** §7.3. A ghost can be struck only when lit or in its own swoop, so 4 of every 9 s she waits and rolls. Change: each burning candle keeps a small circle (r 130) in which ghosts are seen and can be struck. Every candle then makes the room safer: the seven candles become the fight, not an errand beside it. With this and 9 and 10 her three moves are fun for the 80-100 s they should last; not for seven minutes.

13. **The wood branch is a minute of walking (est.).** From the last door back to the chapel's west bell, over, through four rooms, back, over, through again. Change: put `bell_chapel` beside the side altar, middle of the room, not at the west door; and after wood the grave-keeper and all dead of the way stay down (say it).

14. **Crossings: ten, about one minute in all (est.: 3.8 s each, 8.6 s with the hundred years). Not too many, but four look alike.** `films.js years` has its three pictures only at Eshville's great bell; every other bell gets the old fixed picture. Make the four into the chapter's signature, 3 s each, always ONE thing he left, the camera still, the light running over it: the oiled iron in its chest, four pairs of hands (0b) · the road bell, bright to rusted, roses climbing behind (2) · the iron shutter rusting while the lantern in the glass does not change (6) · the anchor bell, seven sisters leave the picture, dust, one small figure with a lantern enters (8). Second time, and for w1 / w2: no film.

15. **Crossings 3 and 4 leave nothing behind: the only place where the bell is just a door key.** Keep them (the mirror needs them) but let the sick room answer. The sister promises 「한 사람도 빠짐없이」; tonight the room shows it: names cut into the stone lintel, four fresh-looking lines among old ones. 해설: 「문틀 돌에 이름 넷이 새겨져 있다.｜한 사람도 빠지지 않았다.」 `ward` then has a reason to be entered tonight. Stone keeps: the rule holds.

16. **Waltz marks are too short on 붉은 달.** `lastwaltz` 0.38 × 0.88 = 0.33 s, `waltz` 0.40 s, for a circle of r 120: running out takes about 0.29 s sideways and 0.39 s in depth, before he has reacted. Change: no mark of hers under 0.45 s after the difficulty; the whole waltz is drawn before it begins as a chain of small rose footprints, and the full circle blooms one step ahead. The answer becomes a rhythm: he walks her dance backwards, then strikes in the curtsey.

17. **The lantern should visibly break her, not switch a flag.** §6: lit early, act 2 starts at any health between 100 and 50 %, and a fall then puts her at 50 %. Change: at the fourth mirror her years fall on her: the bar runs down to 50 % in 1.2 s, she screams, the old face stands there. Clever play is paid at once, a fall costs nothing odd. Earliest after about 20 s (three 6 s rests between four calls). Notice: 「거울이 비었다 — 세월이 돌아온다」. Sera calls once per mirror, short: 「하나!」 … 「넷!」

18. **The splendid moment of light is not written down anywhere.** Two pictures, to stand in §6 and §8 as requirements. Mirror room: each lit glass throws one amber beam across the dark floor (the window light of LIGHT, coloured); with four they meet on her; her shadow, body-shaped, turns old before she does. Chapel: the room begins nearly black; each candle lifts it by a seventh and adds one note of a rising scale; at the seventh the chord sounds, the rose window lights from inside and lays its pattern over floor, hunter and Sera. First in FX's ranked list (§10.6), before thorns.

19. **Red on red.** §10.6 gives Elsebeth rose crimson; the floor marks of danger are thin pale red (owner_light sheet, queen's hall). Crimson gown, crimson roses, red marks, red moon: the tell drowns. Change: the mirror room's floor is polished black and bone-white tile, tonight grey with dust; her petals fall, never lie on a live mark; marks keep FX §7 rule 4 (bright rim, dark ground). Still at the game camera with all three circles of `bloom`: readable in grey.

20. **Every fight must read at 80 pixels.** At the game camera a body is about a sixth of the picture's height. Maid: her blank face must flash once at each wind-up (a glint, 0.15 s, and a glass "ting"); fan cut = arm wide to the side, lunge = arm drawn back low. Nun: must not look like the pale queen, the pale grave ghost or Sera: dark habit, only the hands and the light under the veil are pale. Sera is white: in the chapel she has to be the only white body.

21. **The convent is described as chapter 1's stone with roses on it.** §4.2 names no wall, no floor, no colour. Law for the whole house: whitewashed plaster over old brick, dark oak, red clay tile, linen, silver glass; no grey flagstone except the cellar edge of the pit. 1697 = honey, linen, straw. Tonight = blue-grey plaster fallen off in maps, black-red roses, tarnished silver, and one warm colour only: the lantern. One box picture per room:
   | place | tonight | 1697 | what moves |
   |---|---|---|---|
   | hill, gorge | stumps of the bridge like two hands, an empty bell post against the red moon | the whole bridge, sheaves on it, a nun's lamp at its middle | fog below / straw in the wind |
   | rose wall | a wall of thorns taller than the gate, one rusted bell | lamps in a row on the wall, veils behind them | roses turning toward him / lamps |
   | court | the saint's statue wrapped to the neck in thorns, the black well | a cart half loaded, white sheets on lines, the moon behind them | thorns drawing back / sheets |
   | cloister | moonlight in arches on the floor, roses come through the vault | bundles by each arch, a cat on one | petals / a sister's shadow passing |
   | corridor | four mirrors over a hole, each holding a candle-lit floor | the same mirrors holding the ruin | the candle in the glass |
   | sick room | made beds, a hundred years of dust, names in the stone | eight cots behind sheets, light through the cloth | dust / shadows behind the cloth |
   | chapel | black; seven unlit candles under a dead rose window | seven flames blown flat, bats across a red window | the curtain of wind / flames |
   | long table | seven red figures over a table set with cups | the same supper, steam, laughing | nothing at all / steam |
   | mirror room | four tall mirrors, one young face in each, black and white floor | shutters shut, one slit of light on the stone block | her train / dust in the slit |
   | inn | four bowls, the hearth, the window with the moon tilted | not built | fire, steam |

22. **Near camera: six sisters with one face.** §5.1, §9 `models`. Talks now show the speaker at a third of the picture. The shared body with six tints was right for 70 px. Change: two heads at least (one old, one young; the young sister also shorter), no shot with two faces of the same head, the stopped seven stay red and faceless in the light. To be made well enough to be seen from close: Agnes's hands and lantern, the lid of the glass case, the slip with 카엘 on it, the bell rope at the anchor, Elsebeth's cracked cheek, the soup.

23. **The request file for the models is not on this machine.** `/tmp/claude-0/v2/piece2/gen_requests.json` (§1.1, §12; "sum 337") was not found in any folder. It has to be written again, in the repository, with finding 22 in it and still under 360.

24. **The end is 38 pages with no thumb to move.** Bride's end 4, anchor 1 + 6 + 4, home 1, inn 20 (the key lines alone): about 2½ minutes of reading (est.) after the climax. Cut the inn to 13: drop 「사냥꾼님. 하나 여쭤봐도 돼요?」/「물으십시오.」, 「고쳐요?」, 「후후. 그럼 저는 이렇게 할게요.…」, 「네. 앞 절뿐이에요.…」 with 「뒷줄은 아직 없다고 했지요.」, and 엘리제 「…약속….」. Let him walk in, choose his seat and press for the soup (one bite closes the talk). Best line of the chapter, 「기도는 뒤에 올 사람한테 남기는 거예요.」, stands alone on its page.

25. **172-179 is five errands from one mouth.** Agnes: close the shutters, take the lantern, hold it here, one thing more, and the anchor needs it. 12 pages in about a minute of play. Change: she says the lantern part only at the glass case (3 pages in all); the prop is no request: he has seen the shut door (finding 4), so Agnes only answers when he looks at the shutters: 「무거워서 저절로 닫힙니다.｜받칠 것이 있으면 좋겠습니다.」

26. **The opening delays the chapter.** 120-127: two crossings and two talks in the old village for +15 %: 9 blows on a soldier become 8. Nobody feels it. The owner wants the tempering at the head: keep it, 90 s at most, and make it felt: the whip's third blow leaves a short ember line, its crack has a lower iron ring, the grip shows new metal in the next close picture, and `ev4_side_gate` puts 3 soldiers at the graveyard's side gate as the first thing he strikes. Objective at once 「장미 수녀원으로 간다」; the forge is named by the letter, not ordered.

27. **What the whip meets is not written.** §10.7 has one line on `glass`. Table to add: thorns = a wet crack, petals, a red-brown spark; a struck hedge flinches, closes again in 0.6 s (so he learns the whip is not the way) · maid = porcelain: each blow chips silver, the third blow rings; she dies into 12 mirror shards that show the lamp's colour as they fall · small hand mirrors and a tall cracked one in corridor and sick room are breakable, `mirrors` m1-m4 never · cloth: sheets in the court, bed curtains, tear and swing · stopped figure = no sound at all, the whip loses its trail inside it · Elsebeth = heavy cloth and petals; old: dry cloth and plaster dust.

28. **Whip against whip.** The one thing only this boss has. A parried `lash`: the two whips tie, 0.12 s stand, the line between them taut and lit; if he holds 「공격」 in the next 0.6 s he pulls her into reach. Uses the long lash he owns. If nothing else is added to the fight, add this.

29. **The bind takes the end of the fight out of his hands.** §6, 15 %. It is right for Sera, but it must be short: 12-18 s, two stands of light on Elsebeth, her pace 0.85, never `waltz`; the hunter stays in the picture. After it he must still have a last blow: `bossUnbind` leaves her staggered 2.5 s before him. Then the kneel. And say that Sera cannot leave: the south door is behind her and shut (the chapel's west door likewise: 카엘 holds it).

30. **The elite before the door stands in half a screen.** §4.2 `rest` (about 500 px). The grave-keeper reaches 226 px with the thrust and takes a beginner's whole health (34 % won alone). Make the section one screen; keep the candle AFTER him and `chapel_rest` before him; no second film for him.

31. **Budgets are old.** §12 U3: 43,000 triangles / 32 draws. The limit is 76,000 static and Eshville uses 73,659. Set 65,000 for the convent in either night (roses and mirrors come on top of the cast; the frame of the heaviest fight so far is 293,000), draws 42 / static 32 as in `world_check`. Thorns: one hedge in the picture at a time.

32. **Where can he stop?** Saves are dense and fine. Missing: rows for 장면 고르기 and the map. Scenes (each a prepared save): 「끊긴 다리」 · 「수녀원 문」 · 「가시와 거울」 · 「일곱 촛불」 · 「멈춘 식탁」 · 「엘제베트」 · 「닻종, 두 밤」 · 「남긴 등불」. Map: every one of the 29 objectives needs a `goals` row or `story_check` fails; the hill's bell and the bridge bell are travel targets once rung, or he must walk back from the village for every later visit.

33. **A way to be lost:** after 146 he stands beyond the gorge; the way home is a whip ring over the pit, never mentioned. One line when he comes near: 카엘: 「(고리가 있다. 돌아갈 때는 저것이다.)」 In the corridor the hole must not look like a jump: broken edge, no far lip in reach, the mirror lit above it.

34. **Falls at the bride.** Rest candle at the door is right. Add: from the fall to the first blow at most 12 s; the intro film plays once per save; Sera's line 「거울부터예요, 사냥꾼님!」 only while a mirror is dark, later 「왈츠가 끝날 때예요!」 (both to the font check).

35. **Sound of the house is missing.** Five areas, none with a bed. By SOUND_FEEL 20: hill tonight = wind over the gorge, one rope end creaking; hill 1697 = crickets, far cart · convent tonight = wind through the house (it STOPS when the shutters are shut: the best proof of the deed) ; convent 1697 = low voices, a broom, a psalm behind a door · inn = hearth, spoons. Ground codes: clay tile, straw, petals, glass splinters, boards. The stopped hall: everything off, also his steps.

36. **Sera must pass the hero's body measure, not a townsperson's.** §7.3 asks for stills. Ask for `body3d_check` rows: stand, walk, run, start, stop, turn 180, roll, jump, three blows, at the hero's aims; veil and skirt not through the legs in 6 frames of a run. Elsebeth floats: her measure is the train (no foot, no slide) and a turn that lags 0.2 s behind the body. If Sera fails, the cut version ships: rule stands.

37. **Smaller.** Tip `candle_light` tells him to light what the wind will take: good joke once; the notice 「바람이 세다…」 must come within 1 s or it reads as a fault. · Stopped figures: three rings with 2.2 s rest are 7 s: enough, never more than 7 figures. · `ev4_door_rest`: 「백 년 된 건 아니고요」 is the only joke of the chapter: keep.

## IS THERE ENOUGH TO REMEMBER?
After a week he remembers: seven candles he lit himself, one note each, and the window waking (18, 12) · the hundred years over ONE thing he left (14) · four beams and a face that grows old (17, 18) · the bell that swallowed his warning (as written) · a line: 「저한테 남기신 등불이네요.」 To pay for it, leave out in this order: the street corpses of 1697, the separate bats at the gorge, the mage in the well, Camilla's second look, the tips `knell2` / `anchor`, seven pages of the inn, the second film of any crossing.

## BOSS, TELL BY TELL
lash 0.6 fair, answer parry (28) · bloom 0.8 fair, keep moving · waltz see 16 · step: the mark before the mirror is the best tell of the fight, keep 0.6 · drain 1.6 fair; the pull needs petals running inward, else he thinks the stick is broken · lastwaltz see 16 · bind fair as a story beat. Each attack except `drain` has an answer known from chapter 1; `drain` must be seen once before act 2 mixes it with others: her first act-2 attack is always `drain`, alone.

## THREE THINGS THAT MUST SURVIVE
1. Each problem of tonight is met first and solved by a deed in 1697 (§3), with the keeping rules true for iron, glass, stone, wood.
2. The lantern left 「뒤에 올 수녀에게」, and that the player is Sera when it is lifted and the candles are lit.
3. The anchor bell in two nights with the same picture, the warning drowned by the ring; and the stopped supper that walks out on the floor and is nobody's soul.

## WHAT IS NEW SINCE THE SHEET, PLACE BY PLACE
- Village, forge: STAGE two-shot with the slip in close picture; lesson panel for nothing here; letter card with the map's goal.
- Hill: 1.2 s first look at the nun; bed of wind; GROUND wheel tracks and straw (1697), long dry grass and puddles with the red moon (tonight); both road bells on the map.
- Rose wall, gate: body shadows of the sisters on the wall thrown down on the dead; Agnes over the shoulder, her lantern as key light.
- Court: moving sheets, ivy wind for the roses; lesson `thorn` waits until done.
- Cloister: window light as arches on the floor, broken by roses; music comes in with the second wave, steps back after.
- Corridor: lesson `mirror_light` in peace (10); first look at the maid at the well, not here; the glass always lit from inside.
- Sick room: shadows on cloth; names in the stone.
- Chapel: LIGHT's "candles that light a dark room" is this room's whole idea; the wind bed stops with the shutters; film of 6-8 s when the seventh burns, one touch skips.
- Long table: all sound off; no key light on the red figures; film of three pictures.
- Mirror room: entrance film (four young faces, then the one that is not in a mirror), close pictures of both faces, difficulty by section 15, bodies' shadows.
- Anchor: the two keepers' film of chapter 1 as model, same camera in both nights.
- Inn: talk camera at a table for four, hearth as key light, the bed of spoons and fire.
- Everywhere: scene list, three saves, 이야기 / 보통 / 붉은 달 measured, garbage and memory limits of PERF, `stage_check` for every page.

**Fit to build from: no, not yet - the skeleton is sound, but the aim of the lantern (1), the numbers (2), the draught (3), the repeated prop (4) and the clock (5) must be put right first.**
