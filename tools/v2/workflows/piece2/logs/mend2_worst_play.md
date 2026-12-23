# MEND 2, VERIFY-PLAY: the ten worst things left (written 23:31 UTC, 2026-12-23)

Pictures are in /tmp/claude-0/v3d/mend2/vplay/ unless a whole path is given. "Old" = the same in app 2.

1. **Bodies stand inside each other** (old). The hero stands inside the locked mourner (n_arena.jpg); two nuns fill one spot after one blow (h2.jpg, middle row). A push apart of the drawn bodies only, not of the rules, would keep play_seedrun equal.
2. **Damage numbers still climb far from the foe** (partly mended). Two foes in one spot give a column of up to four; the oldest stands on the house front or the roof. VERIFY-PLAY brought them a little nearer (hud.js, 24 -> 16 and closer steps): h2.jpg, left before, right after; p2f.jpg on the phone. A shorter life for the pushed-up number would do more.
3. **The ghost nuns share one stiff pose** and hardly react to a blow (old). n_hill.jpg, n_chapel_sera.jpg. Needs clips.
4. **The hero is a flat blue figure behind posts and walls**, and only a blue veil before the bride. /tmp/claude-0/v3d/mend2/look/p1/ossuary_past_riddle_1.png (posts: old, same strength as app 2), /tmp/claude-0/v3d/mend2/fight/ba_silhouette.jpg (bride: new, better than nothing).
5. **The book has a hole when it is opened during a camera cut** (old, both devices): a square at the top left cuts off its icon and part of 「연대기」. screens/phone2_cut_book.png; mended in a copy: cutfix/phone2_cut_book.png. Exact edit, src/v2/game/stagecam.js, hud(): `q = 118;` -> `q = H.modal === 'pause' ? -1e4 : 118;`
6. **The grave-keeper is hidden behind the hero in the gate** (old); his bar and mark lie on the iron arch. n_bats.jpg; better seen in n_elite.jpg.
7. **Sera's loss is written on Kael's chest** when he stands behind her: the red -12 seems to be his. n_chapel_sera.jpg, right column top and middle.
8. **Queen, second act: pale on pale.** The locked small ghost can now be seen but is weak, and the lock stays on it while the queen stands beside it. q2.jpg.
9. **The old buttons lie on the answer cards** and cover 「한 번 더 누르면 정한다」 (old; only for those who choose the old buttons). oldpad.png.
10. **The bell's gold ring breaks into bright patches** where it meets the coffin stack, and the blue ring is cut straight by the well's roof. ring_coffins.jpg, n_square.jpg.

Not pictures, but numbers to watch: Eshville with whip_left has 76,886 triangles in node (limit 76,000; smithchest 1,712), and world_check does not look at that state. The whip's mesh is near its 60 us limit.

Best pairs for the owner:
- /tmp/claude-0/v3d/mend2/fight/ba_deflect.jpg
- /tmp/claude-0/v3d/mend2/fight/ba_numbers.jpg
- /tmp/claude-0/v3d/mend2/fight/ba_bride_ward.jpg
- /tmp/claude-0/v3d/mend2/screens/ba_placecard_phone.jpg
