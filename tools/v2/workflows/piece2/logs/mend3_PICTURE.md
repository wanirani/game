# mend3 PICTURE log
04:06 started; read brief
04:15 numbers at the head, small bars at the head, no small bar for bosses, pale lost piece, plate word + sparks, silhouette = own body, foes behind roofs, turned shots blue/gold: in, looked at queen_low past_street elite arena square
04:18 item 4 turned bolt flies back as a streak, tail thins out; item 6 portraits dim, bride's edge: in
04:19 item 7 lesson goes 1.5 s after readable in a fight / at once when done; locked ghost looked at: readable
04:23 item 8 slam: rings start apart, no white patch: looked, good
04:24 item 8 bell ring no longer broken on the coffins: looked, good; now item 5 (well)
04:27 item 5: foes and hero show through the well's roof, ring whole; the roof itself does not fade (glr.js, not mine). Now pairs + checks
04:29 nine before/after pairs written; thumb_check 24/0, fx_link ok; alloc + screens running
04:50 alloc on fold_open: ok but fight 31433 of 32768 (rel6: 14560) with the machine at load 19; comparing with the tree before the round
04:54 alloc: +1.5 KB was hud.draw (now less), +8.4 KB is clothStep (char3d/cloth.js, not mine)
04:55 correction: cloth.js did not change this round - its share is the unoptimised code of a starved machine (load 19), not a new allocation; to be measured again on a quiet machine
04:57 FOUND (not mine): people.js:134 _belt throws in the ward guard scene (duo.js Watch has no belt); edit sent to main, not applied by me
05:01 12 pairs written (returned_shot = staged probe); screens fold_open running, machine at load 23
05:17 screens fold_open still running (no failure so far); people.js _belt line still unchanged
05:25 screens fold_open OK 206/0; phone2 running

REPORT
REPORT PICTURE (05:38 UTC). My files load and nothing of mine is half done, but the ward fight throws in people.js (see EXACT EDIT).

1 DONE. Numbers start at the struck head or beside it, keep off other bodies and each other. Small bar and diamond sit on the drawn head; bosses have no small bar; the lost piece stands pale, then drains. During the great blow a number can still lie over Kael.
2 DONE. Sparks and short ring at the plate, 「앞은 단단합니다」, no white flash of the whole keeper. That the word stops once his back was struck is code only, not seen.
3 DONE. Five of six sight lines must be blocked; then his own body, darkened, thin cold rim. Seen: bell post, well, gate pillar, grave. Not looked at: a foe before him, flicker in motion.
4 DONE. No blood on a deflect; blue/gold splinters; the shot flies back as a streak and bursts on the mage (seen in a STAGED probe: I set the parry timer by hand). Locked ghost readable.
5 PART. Hero and foes show through the well's roof, the deflect ring is whole. The roof does NOT fade: the world is baked and nothing in the game fades it today; it needs a uniform in src/v2/b/glr.js, which no lane owns.
6 DONE. Portraits dim and bluish, only the glass she will leave brightens (toned down after my last look at it, not re-viewed). Bride: warm edge, lighter skin. The tint is on her whole body, not the face alone.
7 DONE. In a fight the parry card goes 1.5 s after it could be read, or at once when done. The small button hint 「튕겨내기」 stays below.
8 DONE. No white patch at the slam; the bell's ring no longer breaks on the coffins.

PAIRS in /tmp/claude-0/v3d/mend3/PICTURE/ba_*.jpg: queen_numbers, bride_bar, plate, hidden_kael, deflect, returned_shot (staged; another moment and place than its before), ghost (locked foe differs: see the left ghosts only), well, bride_portraits, lesson_card, slam, bell_ring.

CHECKS
screens_check fold_open: OK: 206 passed, 0 failed
screens_check phone2: OK: 206 passed, 0 failed
thumb_check both devices: OK: 24 passed, 0 failed (04:27, before a small later saving in hud.js)
fx_link: 맞물림 검사 통과 · ult_places: OK · fonts: 글꼴 검사 통과 (chain.mjs names no check called magic)
game_check alloc fold_open: ok, fight 20416 B over the shell, limit 32768. rel6 had 14560, so it rose; a first run at machine load 19 gave 31433. Not all of the rise is explained.
fight_strips: queen_low, bats, elite, arena, square, bride, bride_low ran clean. FAILED: ward (below); it stopped the run, so chapel_sera, maids, cloister, hill were NOT seen after my edits.

EXACT EDIT NEEDED, BLOCKS SHIPPING (PEOPLE, src/v2/game/people.js line 134; sent to main 04:58, still unchanged 05:34). The ward fight throws every tick: "Cannot set properties of undefined (setting 'her')", because sc.rope is then duo.js's Watch, which has no belt.
old: if (sc.rope.belt !== null) sc.rope.belt.her = H.her;
new: if (sc.rope.belt) sc.rope.belt.her = H.her;
Not tested. Afterwards run fight_strips --only ward,chapel_sera,maids,cloister,hill.

FOR THE OWNER
피해 숫자와 체력 막대가 이제 맞은 적의 머리 바로 곁에 나타나고, 튕겨낸 마법은 푸른빛을 끌며 마법사에게 되돌아갑니다. 기둥이나 우물 뒤에 선 카엘은 푸른 유령처럼 보이지 않고 자기 모습 그대로 보입니다. 다만 광장 우물의 지붕 자체가 옅어지는 효과는 아직 넣지 못했습니다.
