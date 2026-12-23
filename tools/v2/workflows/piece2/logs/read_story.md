# READ: STORY AND CANON - independent reader, 2026-12-23
Read whole: PIECE2.md, PIECE2_OWNER.md, GDD.md, README 2, STORY_SCRIPT.md (chapter 1 as shipped); STORY_CANON in the parts on this chapter and its people (1-5, line hits for the rest); plan_piece2 1.2-1.5 + the 35 corrections, the review's verdict; src/v2/data people / dialogs / events / map in part; ENGINE_API 14 (STAGE), films.js, SOUND_FEEL 20 (first part); v1's chapter 24, trial I of Sera, the inn talks. Not opened: the lane reports other than STAGE's log and verify1_worst. `piece2_sheet_check`: OK (it checks ids and widths, none of what follows).
In the Korean blocks ｜ = line break. Order: gravest first.

## A. Breaks against the canon, chapter 1 or the sheet's own rules
1. **8.2 `ev4_court_past`, 8.3, 5.1: Agnes never corrected the hunter.** Shipped (`dialogs_past.js` table.knot): Edmund says 「칸은 비워 둬라. 돌아와서 채우지.」 and Agnes answers HIM. So 「돌아와서, 라고 제가 고쳐 드렸지요」 and 「제 말을 한 번 고쳐 주셨습니다」 are false, and the inn talk stands on them. Her first word to him about words is at the anchor: 「뒤에 올 수녀에게, 입니다. 꼭 그리하십시오.」 - and that line is about Sera. Build the inn talk on it (section C). Court: 카엘: …돌아오십시오. / 아그네스 수녀: 에드문트 씨께도 그 말을 받아 두었습니다.｜저도 그리하겠습니다.
2. **`ev4_chapel_changed`: Sera remembers what she cannot.** GDD 2.4 rule 10: only shard bearers and the two bell keepers know "before". Sera: 「아까는 비어 있었는데….」 breaks it. For her the lantern has always been there. Give the memory to him, which is also stronger: 세라: 사냥꾼님, 저기 보세요!｜유리함에 등불이 있어요. 켜져 있어요! / 카엘: (아까는 비어 있었다.) No later line of hers may know the open shutters or the empty case.
3. **Night grille (4.2, crossing 4) against the keeping table.** Table: iron "rusts and SETS where it is". The shutters he closes rust shut; the locked iron grille one room earlier rusts OPEN. The player learns the opposite of what he needs ten minutes later. Make it a **wooden** door: locked in 1697, rotted away tonight. Then the corridor teaches wood and the chapel teaches iron just before he chooses 받침돌 / 받침목. 카엘: (나무 문이다. 잠겼군.) - the glass beside it shows the rest. Label 「안쪽 문」 stays; the id may stay.
4. **`ev4_anchor_home`: 「닻종의 줄을 당긴다」 - a rope after a hundred years.** Table: rope rots. Do not swap in a chain (it would set). Make it a picture: tonight only the bare iron eye is left; he loops the whip through it and puts the grip in her hands; she pulls. 세라: 줄이 없어요…. / 카엘: 이걸 잡으십시오. The person of tonight still rings (GDD line 159), and it points at the seven on one rope in chapter 18. If too dear: she strikes the bell with her staff.
5. **`ev4_order`: Hadwin I knows the name.** In chapter 1 he asked for it and was told 「비워 두십시오」. 「카엘. 그리 적으면 되오?」 cannot be said. → 하드윈 1세: 이번엔 이름을 적겠소.｜뭐라고 적으면 되오? / 카엘: 카엘입니다. 선불입니다.
6. **`ev4_bride_intro`: Elsebeth does not know him.** She spoke to him in the glass in 1697 (`ev4_prop`), and those who lived the hundred years remember the traveller (rule 10). 「백 년 만의 손님이네」 throws away the best causal moment of the boss. Rewrite in B8.
7. **`prayer_first`: an item from nowhere.** The case receives a lantern; tonight a prayer comes out. Nobody put it in, the verse is never heard, only told by the narrator, and nothing says why it is half. Repair in B2.
8. **`ev4_court_past` 「문은 잠그지 않았습니다」** - twenty minutes later the inner door is locked. → 집은 둘러보셔도 좋습니다.｜안쪽 문만 밤이라 잠갔습니다.
9. **`ev4_open`: why does he not walk with Sera?** 「등불 없이는 못 가는 안개 길」 invites "then go beside her lantern". → 세라: 저는 안개 낀 순례길로 갈게요.｜등불 든 사람 하나만 보내 주는 길이에요. / 세라: 사냥꾼님은 다리로 오세요.｜건너편에서 만나요.
10. **The sick are abandoned.** A sick room is in use, and all seven sisters leave tonight. The player who thinks will hold it against them. The last four died this evening: that is why they are free to go. `ev4_ward_clear`: 마지막 네 분이었습니다.｜이제 이 방에는 돌볼 사람이 없습니다. / 이름은 저희가 적어 두겠습니다.｜한 사람도 빠짐없이. Tonight: four names cut in the stone over the cots (stone stays), read at a press.
11. **The word 「닻」 has never been on screen** (0 hits in `src/v2/data`), and 「장미 수녀원이 굳었다」 sounds like "went stiff" - after a hall of stopped people, the wrong way round. Agnes says once what the bell is (`ev4_case_past`): 닻종이라고 합니다. 배의 닻처럼｜이 골짜기를 오늘에 붙들어 둡니다. Banner `anchor`: 「오늘 밤이 달라졌다」 / 「가시가 모두 시들었다」; chronicle `mirror_anchor` now: 「오늘 밤 — 세라가 답했다. 수녀원의 멈춘 밤이 풀렸다.」
12. **1.5 and the owner's page say every problem of tonight is solved in 1697.** Not true of the thorn hedge and the stopped hall, and the mirror shutters are solved before the problem is seen. Soften the sentence, and plant the third: in `ev4_chapel_wind` Sera looks through the bars of the inner door: 안쪽 거울 방은 더 어두워요.｜덧문이 닫힌 채 녹슬었어요. B1 ties the hall to 1697 by a deed.
13. **`ev4_stilled_enter` 「유령이 아닙니다. 그림자도 없습니다.」** A ghost has no shadow either: no proof. → 카엘: 유령이 아닙니다.｜수프에서 김이 납니다.
14. **The convent's old dead are whipped away without a word.** Chapter 1 taught that the dead get their name and pass. Here Sera's own seniors are struck down and "fade, no words". Keep the fight; let the last of the group fold her hands before she fades, and give `ev4_cloister_clear` (no text today) one line: 세라: 편히 주무세요, 선배님들.｜이제 아무도 안 깨울 거예요.
15. **Agnes's body.** In chapter 1 she has the shared villager's model in the data and no figure of her own in the area. When her model exists she must sit at Edmund's table too, or 「카엘 씨」 comes from a stranger.

## B. The heart: what the chapter has and does not yet use
1. **The table of 1697 is two lines on the way through; so the stopped table cannot hurt.** Agnes is not even there, though seven figures stand tonight. Make it the chapter's warm scene (45 s, one film, one deed). Agnes brings him in; seven sit; an eighth bowl is set for him. He eats. The youngest cannot tie her bundle; he ties it with Edmund's knot. Tonight: the same seven gestures, red; the eighth bowl still stands at HIS place, steaming; the youngest looks at the knot. Rung free, she lifts the bundle, looks once at his place and goes to the door. The knot is met again on her in the ice in chapter 14 (ice keeps).
```ko
아그네스 수녀: 앉으십시오. 한 그릇 더 있습니다.
어린 수녀: 저희 수프는 심심합니다.｜미리 말씀드립니다.
카엘: …잘 먹겠습니다.
어린 수녀: 이 매듭이 자꾸 풀립니다.
카엘: 이리 주십시오. 발크레인 매듭입니다.｜안 풀립니다.
카엘: 이름을 여쭤도 되겠습니까.
어린 수녀: 돌아와서 알려 드리겠습니다.｜그래야 꼭 돌아오지요.
```
   The last answer also turns the blank of the six names (owner question 5) from a gap into a promise that chapter 14 keeps.
2. **The lantern must still BURN, and the prayer must be heard.** Glass keeps "not changed at all": so the flame of 1697 is alight in the black chapel, the only warm light of tonight's house. This is the moment of wonder, and the sheet never says it. She lights the seven candles from that flame. Never replace it: GDD ⑦ needs "Sera's ember" in 1697 to melt the ice round Agnes - it would be Agnes's own fire. The prayer goes in with it:
```ko
아그네스 수녀: 기도문도 함께 넣겠습니다.｜앞 절만 적었습니다.
카엘: 뒷줄은요.
아그네스 수녀: 돌아와서 적겠습니다.｜…에드문트 씨 말버릇이 옮았군요.
(tonight, at the case)
세라: 「뒤에 올 수녀에게.」｜…백 년 동안 아무도 안 왔는데.
카엘: 수녀님이 오셨습니다.
세라: …그럼 저네요.
세라: 「주여, 저희가 돌아오지 못하거든.」｜…여기서 끝나요. 뒷줄이 없어요.
```
   The verse is v1's own (trial I). The back verse ("send a child to ring the bell for us") stays unsaid until chapter 14; the player has by then seen it answered.
3. **Agnes should hear the answer.** Crossing 7 leaves him a spectator and Sera's 「들리세요, 선배님?」 goes nowhere. Chapter 1 set that the bells answer across the nights (Lotte: 「종이 혼자 답했어요」). When Sera rings, the plain mirror of the apse shows that night for three seconds: seven on the hill road, six lanterns; the last one, without a light, stops and turns her head. No word. (Two still pictures of that night in the glass are enough, and keep the owner's answer on mirrors.) It fits rule 3 (nothing of 1697 changes) and gives chapter 14 its recognition.
4. **`ev4_anchor_home` is told by the narrator and cut in two by the silver knight.** Order: whip through the eye - 세라: 「주여, 저희가 돌아오지 못하거든.」 - she pulls - bell - B3 - 세라: 들리세요, 선배님?｜뒤에 온 수녀예요. - banner, moon, candle - 세라: 이제 어디서든 부르세요. 달려갈게요. Isolde's glint belongs in the corridor's last mirror before the chapel (minute 168), alone and silent; tell it only if the picture is not built.
5. **The bell that covers the warning is narrated:** 「닻종이 울린다. 말이 종소리에 묻힌다.」 Chapter 1's data says "heard, not told". Cut the page, use the sound step.
6. **The case of 1697 must not be simply empty.** Agnes takes out a rose put there in summer, still fresh, to make room: 이 속에서는 꽃도 시들지 않습니다.｜여름에 넣은 장미가 아직 이렇습니다. / 꽃은 꺼내겠습니다.｜등불이 들어갈 자리니까요. It replaces 「유리 속의 것은 변하지 않습니다. 백 년이 지나도…」 (a rule read aloud, with a number she cannot mean) and lays the ground for Camilla's 「시들지 않는 장미는」.
7. **Elsebeth's reason is in the sheet and nowhere on screen.** No line names the count or why she stays. One wistful page, which leaves chapter 9 its answer: 엘제베트: 그분이 이 밤을 지키라 하셨어.｜왜 하필 이 밤인지는 말씀 안 하시더라. (He keeps it for Amelia. She does not know.) And why light undoes her: 세라: 이 집 등불이에요.｜이 집 거울은 이 불 앞에서 거짓말 못 해요. (in place of 「저 얼굴은 거울이 붙들고 있는 거예요」)
8. **Her entrance and her face.** She stands with her back to him and never turns while she talks; the four reflections look at him. She has pushed at his shutters for a hundred years: the deed of 1697 out of the enemy's mouth, and a smile.
```ko
엘제베트: 어머. 그 손님이네.｜덧문을 받쳐 놓고 간.
엘제베트: 백 년을 밀어도 안 닫히더구나.｜…작은 수녀까지 데려왔네.
엘제베트: 보렴, 나는 아직 열여섯이야.｜거울이 그렇다잖니.
```
9. **Her end.** 「…세월이 이렇게 무거웠구나.」 is an abstract noun saying the theme, and Camilla speaks when her sister is already gone. v1 has the true line. Order: she kneels, knell begins, window:
```ko
카밀라: 언니. 시들지 않는 장미는｜장미가 아니야. 조화지.
엘제베트: …막내구나. 언니가 열여섯이던 아침｜생각나니? 나는 생각이 안 나.
카엘: 잘 가십시오.
```
   Camilla gives no answer: the window is empty. (Owner question 8 stays answered: no number of years.) Camilla has then heard him and seen his face: ground for chapter 8's 「백 년 전에도 그 얼굴이었지」. A dark red figure standing silent behind the voice in the glass of 1697 would complete it.
10. **Seven candles open a door by magic.** Use the known rule: thorns grip the inner door, candle light drives them back. 세라: 안쪽 문이 가시에 물렸어요.｜초를 다 켜면 물러날 거예요. And one candle for each sister: in 1697 each of the seven lights her own.
11. **After the hall is freed, leave something.** The table fades with the hour (wood); seven silver cups stay in a row on the bare floor (silver stays). No line. It is the only trace of them, and it obeys the table.

## C. The voice
1. **Inn talk (8.3): the subject is right, the talk explains itself.** 「기도는 뒤에 올 사람한테 남기는 거예요」 and 「백 년이 걸렸지만요」 say the theme aloud; the rest is question and report. Replacement, worth staying for because he brings her something of theirs:
```ko
마르타: 수프 네 그릇! 식기 전에 먹어.｜엘리제는 벌써 잔다, 하하!
세라: 잘 먹겠습니다. …따뜻해요.
세라: 사냥꾼님. 아그네스 수녀님은｜어떤 분이셨어요?
카엘: 말을 고쳐 주시는 분이었습니다.
세라: 말을요?
카엘: 등불을 잘 전하겠다고 했더니｜「뒤에 올 수녀에게, 입니다.」 하셨습니다.
세라: …그거, 저네요.
카엘: 예.
세라: 그 집 저녁은 뭐였어요?
카엘: 수프를 얻어먹었습니다.｜…맛이 심심했습니다.
세라: 저희 수도원 수프도 심심해요!｜왜 그런지 아무도 몰랐는데.
세라: …선배님들 솜씨였네요.
카엘: 성에 가지 말라고 하려 했습니다.｜종이 울려서 못 했습니다.
세라: 들으셨으면, 안 가셨을까요?
카엘: 가셨을 겁니다.
세라: 네. 저라도 갔을 거예요.
카엘: 뒷줄은 돌아와서 적겠다고 하셨습니다.
세라: 그럼 기다릴래요.｜…너무 늦으시면 제가 가고요.
엘리제: …으음. 약속….
세라: 네. 약속.
마르타: 자, 한 그릇 더!｜심심하면 소금 쳐!
```
2. **The narrator says what is on the picture.** `people.js`: 「화면에 보이는 것은 말하지 않는다」. With films this is doubly heard. Cut: `ev4_gorge` 해설, `ev4_wall_now` 해설, `ev4_chapel_changed` 해설, `ev4_anchor_past` 해설, `ev4_anchor_home` first 해설, first page of the inn. Keep: 「창가에는 아무도 없다. 장미 향만 남았다.」 as 「장미 향만 남았다.」
3. **Sera is a manual.** Line after line of hers gives the rule that the lesson panel gives right after. Now that lessons are panels that stay, she may speak like a person:
   - `ev4_sera_wall`: 사냥꾼님! 순례길로 왔어요.｜안개가 어찌나 짙던지요. / 여기가 선배님들 집이에요.｜백 년 동안 아무도 안 왔대요.
   - `ev4_hedge_open`: 보세요, 물러나요!｜등불이 무서운가 봐요.
   - `ev4_cloister`: 여기 잠드셨던 선배님들이에요.｜…누가 깨웠을까요.
   - `ev4_corridor_gap`: 거울 좀 보세요!｜저쪽은 바닥이 그대로예요. / 카엘: (그 밤이군.)
   - `ev4_maid_refused`: 됐어요! 저 거울로는 이제 못 들어가요!
   - `ev4_chapel_wind`: …꺼졌어요.｜저 덧문으로 바람이 다 들어와요. / 카엘: (쇠 덧문. 녹슬어 꿈쩍도 않는다.) - he should not say the answer.
4. **`ev4_stilled_enter`** 「그 밤의 저녁이 여기 붉게 걸려 있어요」 is written. → 세라: 그날 저녁이에요.｜여기는 아직도 안 끝났어요. Keep 「선배님들은 여기 안 계세요. 성으로 가셨으니까요.」 `ev4_stilled_free`: 세라: 짐을 들고 나가셨어요.｜…그날처럼요. Banner sub: 「그 밤 저녁이 아직 끝나지 않았다」. Objective 「멈춘 식탁 앞에서 종을 친다」 (「깨운다」 says they sleep).
5. **`ev4_temper_home`** 「건넌다기에 궤짝째 들고 왔소」: who told him? Rule 10 gives a better line, he grew up with that name: 하드윈: …궤짝째 들고 왔소. 당신 거요. / 할아버지 때부터 해마다｜기름을 갈았소. 까닭도 모르고. / …어릴 때부터 이 이름을 봤소.｜당신인 줄은 몰랐소.
6. **`ev4_order`**: 카엘: 채찍 손잡이가 닳았습니다.｜감을 쇠를 백 년만 묵혀 주십시오. / 하드윈 1세: 허, 또 백 년이오?｜쇠는 그냥 두면 녹만 스오. (his catchword is 「허,」)
7. **`ev4_gate_held`** 「식탁의 길손이시군요」 reads translated. → 주막에서 만났지요.｜카엘 씨, 라고 하셨습니까.
8. **`ev4_shutters_done`** seven fighting sisters too weak for a shutter. → 고맙습니다. 박쥐 때문에｜창가에 갈 수가 없었습니다. **`ev4_hill_past`** why he hangs the bell: 저는 이 자리를 뜰 수 없습니다.｜이 길종을 걸어 주시겠습니까.
9. **`ev4_gorge`** 「이쪽 길종은 두 밤에 다 있다」 is a design note. → (그 밤엔 성했다고 했지.) **`ev4_talk_edmund`** 「제 집에」 reads low. → 아그네스 수녀는 수녀원에 올라갔다.｜자매들을 데려온다더군.
10. **「빛이 함께하기를」 four times** in the key lines (open, case, anchor, inn). Keep one: at the case, to Agnes, before she lights the first candle. **「그녀」** is nowhere in chapter 1: notice → 「거울이 어두우면 시들지 않는다」; `unfading_rose` last sentence → 「조종이 울리고, 장미가 졌다.」 Banner `play_kael` 「남은 것들」 → 「문을 지킨다」; plate 「돌려받는 세월」 → 「빌린 세월」 (she gives it back).

## D. Ten moments for a film (who, where, what moves, what the camera does)
1. **The gap** - he, gorge tonight: fog runs through the broken bridge; low behind his shoulder, up to the empty post, wind only; he rings; same frame, bridge whole, harvest light.
2. **A hundred years on the post** - the hung bell alone: rust climbs, roses cover the wall behind; still camera, then a slow pull back shows him beyond the gorge.
3. **Agnes at the gate** - gate opens from inside, warm light over the dead; six lanterns on the wall; over his shoulder onto her, she lifts hers to see his face.
4. **The lantern into the glass** - her hands lift the lid, his set it in, the rose lies beside; close on the flame; tilt to her face as she lets go.
5. **Soup** - the long table 1697: along seven bowls to the eighth; two-shot of him and the youngest over the knot; last frame = the exact frame of 7. [warmth, smile]
6. **The flame that waited** - black chapel tonight: one warm point far off; slow walk-in behind Sera; close, her face lit by it from below; he stays in the dark. [wonder]
7. **The stopped table** - same frame as 5, red, no sound but one held note; the camera travels past the still faces and ends on his own bowl, steaming. [dread]
8. **The bride's back** - Elsebeth before four mirrors, back to us; she lifts a hand, the four reflections turn their heads to him one after another; push in on the last; her name.
9. **The window** - knell: she kneels small in the hall, white hair; cut up to the red moon and a dark red figure; back to her face; the window again, empty.
10. **Two pulls** - 1697: Agnes's hands on the rope, his mouth moves, bell swings over it, the seven go out. Tonight: same frame, Sera's hands on the whip; the bell; in the mirror the last of the seven turns her head; roofs, gold ring, thorns falling. [heart]
Special pictures only: the glass voice of 1697; the thorn ring closing on him as she steps in; four bowls at the inn.

## E. Three things that must survive the revision
1. The lantern left in the glass 「뒤에 올 수녀에게」, his hands and her decision, and Sera's 「싫어요. 이건 저한테 남기신 거예요!」 against Elsebeth. That is the chapter.
2. The anchor in both nights with the covered warning, and 「뒤에 올 수녀에게, 입니다. 꼭 그리하십시오.」
3. The stopped hour that is not a soul: they finish the gesture and walk out by the door (5.6). And the small forge errand with 「해마다 기름을 갈았소. 까닭도 모르고.」

## F. What chapter 2 should take from what is new, place by place
- **Eshville**: the letter as a real bell letter in the map's list; the temper at the bell as a filmed two-shot (chest, grip, his face); the convent and the bridge bell as map goals for every new objective. Agnes's new body at the table of chapter 1.
- **Back road, gorge**: first-sight lean on 유령 수녀, after her sob was heard unseen (AMBIENCE). Bed: wind in the gap tonight, crickets and sheaves in 1697, music out at the edge until he rings. Wheel tracks run to the broken edge.
- **Gate and court 1697**: filmed talks need about 260 px of free floor south of the speakers - reserve it at the gate, the cart, the case, the table, the prop, the bell. Lit windows on the ground, the cart's tracks, steps on straw.
- **Court and cloister tonight**: lesson panel for the stand (first hard new control); moss, puddles, petals; body-shaped shadows of the nuns before they are seen.
- **Corridor**: candle light of 1697 falling OUT of the glass onto tonight's floor - the mirror is read before any text. First-sight lean on 거울 시녀. One lesson for reading, one for lighting, never in the same fight.
- **Chapel**: seven candles that really light a dark room one after another, a bed that loses its wind when the shutters are shut, Agnes's flame the first light. Lesson 'play_sera' as a panel; the swap after the talk, not in it.
- **Long table**: music out, one held note, no bed; on the ring the sounds of the meal come back for two seconds (cup, bench, steps).
- **Mirror room**: her fight measured like the queen's on three difficulties (her kneeling must not come before both of her faces have been seen); a light of her own - chapter 1's queen was hard to see in the dark (verify1_worst 10). Sera's white must not glare there (5).
- **Inn**: fire, bowls, rain or wind outside, music very low; the talk in close pictures; Elise asleep in the frame.
- **Every new person** (Agnes, the sisters, Elsebeth, Camilla, Sera when played) passes `body3d_check`; faces do not move, so each needs one gesture of her own: Agnes straightens things, the youngest holds the knot, Elsebeth touches her cheek, Camilla does not move at all.
- **장면 고르기**, eight rows: 「백 년 묵힌 쇠」 · 「끊긴 다리」 · 「수녀원의 문」 · 「거울 복도」 · 「뒤에 올 수녀에게」 · 「멈춘 식탁」 · 「시들지 않는 장미」 · 「닻종과 여관의 밤」.
- **Skip**: films can be ended by a touch; nothing the story needs (knot tied, whip in her hands) may live only in a film.

## G. The questions of the brief, short
- *Journey as the heart*: yes in structure (bridge, wind, case, mirrors, anchor), with A3, A12 to mend. *Paradox*: none that breaks the story; the slips are A2, A3, A4, A6. *Later chapters*: consistent with 6, 8, 9, 14, 18; B1-B4 give chapter 14 four things to pay back (knot, name, back verse, the heard bell).
- *Elsebeth*: a reason on paper, not on screen (B7); a face once B8 is in. *Stillness that hurts*: not yet (B1). *Wonder* D6, *dread* D7 and D8, *warmth* D5 and the inn, *smile* the soup and the forge - today only the forge and the bread smile.
- *Forms of address*: as in chapter 1 (카엘 씨, 사냥꾼님, 아저씨, 사냥꾼 양반, 하오체 of both smiths); he calls Sera 「수녀님」. *Inn talk*: right subject, not yet worth staying for; C1.
- Every Korean syllable proposed here was tested against the three shipped font families: none is missing. All pages are within 2 lines x 30.

**Fit to build from: no - not before A1-A7 and B1-B4 are in; the structure, the order of places and the ids can stand almost as they are, so one revision pass of the beats and lines is enough.**
