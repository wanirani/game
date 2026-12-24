READER STORY - PIECE4.md, PIECE4_OWNER.md, gen_requests.json (2026-12-24, read against GDD, STORY_CANON, src/v2/data, run.js). "->" = the exact change.

1. OLD LISTENERS TALK OVER THE BEST SCENES (§8.1 rows 4, 83, 85, 87). run.js dispatch() starts EVERY matching listener in table order. `ev_smithy_now` (events.js:211, only `era:now`, not once) also hears `shop.smithy`: before the fire-pot, and before the hammer comes home, Hadwin says 「…그 채찍, 손잡이가 닳았소. 다음에 맡기시오.」; without `whip_left` also `ev4_talk_hadwin`. `ev4_inn_again` (`inn.table`, `inn_night_1`, not once) lets Marta say 「앉아, 앉아! 수프는 늘 있어, 하하!」 before the inn night. And `ev6_pot` / `ev6_hammer` hear only the door: who talks to Hadwin himself (talk `hadwin.smithy.now`) gets the old line and no pot. -> §10.2: in piece 4 `ev_smithy_now` and `ev4_talk_hadwin` stand only while `!p4_open` or after `p4_hammer_home`, `ev4_inn_again` only while `!p4_hammer_home`; both Hadwin beats also on that talk key; a new plain line for him in between: 「…불은 보고 있소. 다녀오시오.」

2. 1697 KNOWS OF THE FIRE OF 1787. ev6_slab_ready (Osvin) 「나무로 놓은 건 두 번 탔네」 and ev6_talk_elise (Lotte's letter) 「요새는 두 번 탔대요」: that night it has burnt once (Osvin himself: 「십 년 전에 다 탔네」). -> Osvin: 「나무로 놓은 건 다 탔네.｜이번엔 돌로 하세.」 Elise p.2: 「요새는 그 밤에도 탄 자리래요.｜돌만 남아 있대요.」 Letter `ditch`: title 「불탄 요새」, 「요새는 그 밤에도 불탄 자리였다. 돌만 남아 있었다.」 The chronicle row (written tonight) may keep "두 번".

3. BRAN KNOWS A NAME NOBODY TOLD HIM. After the seat he meets us anew (§3, paradox 4), the hunter does not give his name again, yet Bran says 「카엘 공」 at the handover. 「왔소?」 also greets someone expected, and nobody says why he sits there instead of relieving Rolf. -> ev6_bran_seat:
브란: 누구시오. …처음 뵙겠소. 브란이오.
카엘: 카엘 발크레인입니다.｜(두 번째 인사다.)
브란: 종자 때부터 여기가 내 자리였소.｜이 돌 덕에 문이 안 내려앉소.
브란: 누가 놓았는지, 고마운 양반이오.
카엘: 아래에 단장님이 계십니다.
브란: …아오. 혼자라 자리를 못 비웠소.｜이제 둘이니 교대부터 하겠소.

4. THE CAPTAIN IS NEVER RELIEVED IN WORDS. Six brothers get name + 「교대요」; Gareth, the goal of the chapter, gets only v1's lines. -> ev6_gareth_sent, first: 브란: 「단장님. …교대입니다.」, then S379 as it stands.

5. DOES THE PLAYER KNOW THE SMITH CANNOT BE SAVED? Not surely: no shipped line says that a written line stays, and the hunter does not show that he knows this man. -> ev6_open:
알베르토 신부: 들리는가. 모루 소리일세.｜일곱 번 치고 한 번 쉬네.
알베르토 신부: 십 년 전에 불탄 요새일세.｜새벽 서약 기사단이 지키던 곳이지.
알베르토 신부: 여기 한 줄이 있네.｜백 년 전 오늘 밤 일이야.
알베르토 신부: 「대장장이 하드윈, 요새에서｜불타는 사슬에 끌려감.」
카엘: (선불이라던 그 대장장이다.)
알베르토 신부: 적힌 줄은 누구도 못 지우네.｜비어 있는 건 까닭뿐일세.

6. 「…뭐라고 했소? 종이 울려서.」 TWICE from the same man in five minutes, the second time while a burning chain drags him: it turns comic there. -> keep it in ev6_chain_talk; ev6_chain ends on 「그 불은….」 and the bell. The pot is the answer.

7. THE LESSON `let_go` EXPLAINS THE SECRET AND HIDES THE PRICE. 「…손을 떼면 불씨통의 뚜껑이 열립니다」 tells the film beforehand, not that he lets the man go. -> 「「공격」에서 손을 떼면 채찍을 놓고 불씨통을 엽니다.」, shown only after his last line.

8. THE SON VANISHES AND CLOSES THE GRIP ERRAND. §8.3: nobody at the 1697 forge after the chain, so `ev6_son_order` is lost for good, against §4.3 ("chapter 4 stays open") and GDD §8 (after Hadwin I his son takes the orders, three times). -> he stays, no hammer sounds. New: `p4_chain_cut`: 「요새 쪽 소리가 멎었습니다.｜…아버지가 늦으십니다.」; `p4_osvin_rung`: 「요새에서 불씨통만 왔습니다.｜…꺼뜨리지 않겠습니다.」 The second closes the ring of the fire.

9. TWO POTS, ONE SEEN. The new pot of 1697 stands only in §3; Osvin's 「불씨통은…」 sounds like the hunter's. -> it stands in shot `collar_told` and behind him in `ember_shown` (sharp stamp); Osvin: 「화덕의 불씨통은｜대장장이 아들에게 보내겠네.」 Tonight's pot is never given back and has no `gone` text (§11.3 says it has): in ev6_hammer the hunter sets it on the anvil at 「보고 가셨습니다.」; `gone`: 「하드윈에게 돌려주었습니다.」

10. GARETH AGAINST THE LETTER. Wall: the captain was already dragged off when Loren and Markus sent the boy; he says 「샛길로 보냈더니」. Why he knelt stands only in the chronicle. -> 「…샛길로 보내라 했더니.｜왜 돌아왔느냐.」 and before the oath, after v1 l04: 「무릎을 꿇으면 다 산다기에 꿇었다.｜…백작은 약속을 어겼다.」 (not the price for Bran).

11. EDMUND STILL STANDS AT THE TAVERN OF 1697 (eshville.js:182, no piece 4 condition) with warm soup; §1 calls him gone, GDD: the party leaves. -> §4.3: gone from `p4_open`; door: 「작은 주막. 불이 꺼져 있다.｜수프 솥이 아직 미지근하다.」

12. 「교대다. 가서 자라.」 MUST BE EARNED BY THE HUNTER. The voice speaks to Bran in the fire while he waits at the rail (§10.4). -> ev6_corridor_end begins: 카엘: 「…저도 들었습니다. 그 목소리.」 브란: 「마커스요. 늘 나를 먼저 재웠소.」 Also in the cut version.

13. ev6_captain: after 「교대하러 왔습니다, 단장님.」 the hunter explains the clasp before the enemy; lesson and objective say it again. -> move his line to ev6_cool, answer 브란: 「받는 건 내가 하겠소.」; the scene ends on Bran.

14. ev6_seat 「…앉을 사람이 있을 겁니다.」 tells the future with no bell (GDD 2.4 rule 6, no exception). -> 「…누가 앉아도 편하겠습니다.」

15. ev6_hammer 「…자루가 닳았구려」 against §3 (2): it never aged, and Hadwin sees that. -> 「…백 년 된 쇠에 녹이 없구려.」

16. THE INN. Sera asks 「누구 이름을 부르고 계세요?」 but nobody heard names. -> before it 브란: 「(롤프. 이안. 디트….)」, his answer then 「형제들이오.｜부르다 보면 날이 새오.」 Row 85 says six lines at the door; there are four. Elise has no word and nobody has news afterwards: little reason to stay. -> after `p4_inn_night_2`: 엘리제: 「브란 아저씨 방패에 올라가 봤어요!｜하나도 안 움직여요!」; 알베르토: 「그 종자가 살아 있었군.｜…아직 인사도 못 했네.」

17. WRITTEN THINGS (wall, roster, Osvin's stone) are given to 해설 in 「」. As built (people.js:8) they are `sign`, without quotes. -> speaker 글씨; piece2_tables.mjs needs that name.

18. VOICE. ev6_loan 「벨 수가 있어야지」 is not 하오체 -> 「형제를 벨 수는 없었소.」 ev6_gate 「같이 나가시죠」 -> 「함께 나가십시오.」 ev6_oath 「한 번만 더」 is the phrase of the voice behind the count (GDD 5.1) -> 「…다시 한 번 해 주겠나.」 ev6_anchor_past forgets the smith -> 「대장장이가 풀어 준 종일세.｜헌데 죽은 것들이 문 앞까지 왔네.」

19. OWNER PAGE. Question 1 says 「4장의 잠긴 수문」; his 4장 is the convent, and skipping the sluice is decided (README, 12-24). -> 「화면에 5장이라고 적어도 될까요? 설계서로는 여섯째 장입니다.」 Credits without a number -> 184.5 spent (sum of the manifest jobs today), at most 79.25 more asked for (gen_requests), limit 360.

20. SMALL. Chronicle `captain_collar` 「십 년 전에도」: which fire? -> 「안에서 갇힌 이를 아무도 꺼내지 못했다.」 §3 (7) "died" -> "was taken" (his end is open). Greta never says when the ranch burned -> 「그레타야, 여기 주인.｜저녁까지는 지붕도 있었어.」

MUST SURVIVE: (a) letting go of the whip opens the pot: 「허. …농이 아니었구려.」 and 「보고 가셨습니다.」 (b) the oath in halves: Osvin unanswered, Bran under the gate, our answer. (c) roster, strokes counted down, 「푹 자고 왔소」, the player standing on Bran's post.
(No line over two rows or 22 letters, no long dash in talk; the price of the knee, 가웨인, Rook and Lia's name are kept back. Wonder: the pot; laugh: Marta, Rook; dread: 「내일이면 오십니다」.)
FIT TO BUILD FROM: yes, once 1 to 9 are in the sheet; the rest are single lines.
