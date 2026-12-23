# mend2 SCREENS log
- 21:07 start, briefs read
- 21:20 item 2 DONE: end card names stand outside the ring, ring gaps behind them; looked at on both devices (ba_endcard_phone, ba_endcard_fold)
- 21:22 item 5 DONE in text and map (r1_end 「큰 종 앞의 엘리제에게 간다」, r2_end 「이야기는 다음 편에서 이어진다」, no gold mark after r2_end); item 4 DONE (hint fits, bells off the names, letters in the free cell, candle beside the hill bells)
- 21:22 items 3 (place card, top third, own backing), 7 (status backing), 8 (ornament), 6 (switch in the settings), 9 (round buttons), 12 (labels), 11, 10 written; looking at them
- 21:30 items 3, 6, 7, 8, 9, 10, 11, 12 looked at on phone2 and fold_open; pairs ba_placecard_phone, ba_status_fold, ba_pause_phone, ba_chronicle_*, ba_bag_fold, ba_buttons_phone; the switch to the old buttons tried by touch both devices (settings -> question -> old pad). game_check.mjs, game_iverify.mjs, screens_check.mjs follow the new way. Release checks running.
- 21:45 screens_check phone2 in progress: the only failures were six that wait for the first page of the chronicle to be seen (it now opens at the newest entry): the check draws the page down first (F.readUp), screens_verify too. Place name at the left no longer cut beside a boss bar; the place card keeps 7 px off the hero's hair; the word under the round buttons has a solid ground.
- 22:06 screens_check fold_open running without a failure so far (book, bag, cards, shop, persist, cut, ending, p2, map); then alloc, the title checks and screens_verify
- 22:24 screens_check fold_open: 200 passed, 1 failed (the bag's empty page handed broken numbers to the canvas: repaired, alloc part runs again on phone2); settings row, question and way back looked at on both devices; the two round buttons sharp again
