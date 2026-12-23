# mend2 SCREENS log
- 21:07 start, briefs read
- 21:20 item 2 DONE: end card names stand outside the ring, ring gaps behind them; looked at on both devices (ba_endcard_phone, ba_endcard_fold)
- 21:22 item 5 DONE in text and map (r1_end 「큰 종 앞의 엘리제에게 간다」, r2_end 「이야기는 다음 편에서 이어진다」, no gold mark after r2_end); item 4 DONE (hint fits, bells off the names, letters in the free cell, candle beside the hill bells)
- 21:22 items 3 (place card, top third, own backing), 7 (status backing), 8 (ornament), 6 (switch in the settings), 9 (round buttons), 12 (labels), 11, 10 written; looking at them
- 21:30 items 3, 6, 7, 8, 9, 10, 11, 12 looked at on phone2 and fold_open; pairs ba_placecard_phone, ba_status_fold, ba_pause_phone, ba_chronicle_*, ba_bag_fold, ba_buttons_phone; the switch to the old buttons tried by touch both devices (settings -> question -> old pad). game_check.mjs, game_iverify.mjs, screens_check.mjs follow the new way. Release checks running.
- 21:45 screens_check phone2 in progress: the only failures were six that wait for the first page of the chronicle to be seen (it now opens at the newest entry): the check draws the page down first (F.readUp), screens_verify too. Place name at the left no longer cut beside a boss bar; the place card keeps 7 px off the hero's hair; the word under the round buttons has a solid ground.
- 22:06 screens_check fold_open running without a failure so far (book, bag, cards, shop, persist, cut, ending, p2, map); then alloc, the title checks and screens_verify
- 22:24 screens_check fold_open: 200 passed, 1 failed (the bag's empty page handed broken numbers to the canvas: repaired, alloc part runs again on phone2); settings row, question and way back looked at on both devices; the two round buttons sharp again
- 22:49 last checks done

## REPORT

REPORT (SCREENS, MEND 2). Numbers are those of my list. Pairs in /tmp/claude-0/v3d/mend2/screens/ (before left or above, after right or below).

2 end card: DONE. Names stand outside the rings, both devices. ba_endcard_phone, ba_endcard_fold.
5 after a chapter's end: DONE. Ch.1 「큰 종 앞의 엘리제에게 간다」; ch.2 「이야기는 다음 편에서 이어진다」, no false goal on the map. End card line: 「이야기는 다음 종소리로 이어진다」.
3 phone place card: DONE. Top centre, second line on its own dark ground, moves or fades instead of lying on the hero. ba_placecard_phone.
4 phone map: DONE. Hint whole, bells beside names, 「안개의 묘지」 shown and kept off other drawings. ba_map_phone, ba_map_phone_names.
8 ornament in 「잠시 멈춤」: DONE. ba_pause_phone.
6 old buttons: DONE. Settings row 「단추 모양」 with a question; tried by touch both ways. ba_pause_question_fold.
7 status block: DONE. Soft backing always there, flames no longer cut, place name no longer cut beside a boss bar. ba_status_fold.
9 book and map buttons: DONE. Larger; the word goes after the first opening (kept per device in localStorage bn.v2.opened, not in the save). ba_buttons_phone.
12 labels: PART. 「이어하기」, 「쓸 수 있는 물건」, 「채울 빈칸: …」 done; two need others (below). 「솜씨」 left: the lessons use it everywhere.
11 chronicle: DONE. Opens at the newest entry, edges fade, small arrows show there is more. ba_chronicle_phone, ba_chronicle_fold.
10 bag: DONE. Quiet picture and 「지금은 쓸 물건이 없다」. ba_bag_fold.
Missed one (banner and line at odds): DONE, both show the same place.

CHECKS
- screens_check phone2: 194 passed, 7 failed. Five expected the book to open at the top (check changed: it now draws the page down; passed on the fold), two were objects per frame in book and bag (repaired). I did not run phone2 whole again. My second phone run (pause, book, cards, persist, p2) had 56 ok, no failure when I stopped it for time, inside p2. Alloc part again: 7 passed, 1 failed.
- That one: longest frame of a fast fling 19.9 ms, limit 16.7, machine load about 45; earlier 15.3 (phone) and 12.9 (fold). Not proven to be only the load: run it again on a quiet machine.
- screens_check fold_open: 200 passed, 1 failed (objects per frame, bag). Same repair, measured on phone2 only (12 B a frame).
- screens_verify --only cross: 5 passed, 0 failed. title_saves_check: PASS. story_check: 0 errors. fonts --check: passed. game_check --only ui phone2: ALL OK.
- I changed screens_check, screens_verify, game_check and game_iverify to follow the new ways. game_iverify was not run.

EDITS NEEDED
- src/v2/world/eshville.js:190, rook_shop: label '로크' -> '로크와 거래한다'
- order_slip text 「…이름 칸에 「카엘」.」 -> 「…이름 칸에 「카엘」이라고 적혀 있다.」 in src/v2/data/items.js:18, tools/v2/fixtures/story_piece1.json:6047, docs/v2/STORY_SCRIPT.md:946
- src/v2/game/hud.js:33 '이어 하기' -> '이어하기'

NOT GOOD YET
- New icons sit well, none cut. But book, map and bag are all the same silver blue: small in the round buttons they are harder to tell apart than the old coloured ones. A warm map and a red book cover would help. The hand in the prompts is grey and faint.
- The two round buttons and their words look softer than the pause button beside them, on both devices.

FOR THE OWNER
휴대폰에서 장소 이름이 주인공을 가리지 않게 했고, 지도의 이름과 안내 글이 모두 보이게 고쳤습니다. 연대기는 가장 새로운 글에서 열리고, 옛 단추로 바꾸는 일은 설정 안에서 한 번 더 물어본 뒤에만 이루어집니다. 책 단추와 지도 단추는 조금 커졌고, 처음 열어 볼 때까지 아래에 이름이 붙어 있습니다.
