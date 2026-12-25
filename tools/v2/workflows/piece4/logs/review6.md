# The late mends of app 2, read once more (2026-12-25 02:23–02:29 UTC, wf_7c3a2cb5-01a)

Read: `git diff 18a7402 29f98c9 -- src` (14 files). Three readers (rules · pictures · story and glass), read only, no browser.
**Nothing that stops the story, nothing a player would plainly see.** Seven nits, none mended: the code was frozen for the release (29f98c9).

- RULES-1 `src/v2/play/forge.js:28` (Ian, second blow): beside Dit he is pushed back in his windup, and since `over: 0.02` his second blow falls short of a hunter who stands completely still
  (real room, 4 spots x 40 blows: 34/156 before, 18/156 now; a hunter who walks or strikes is hit as before; model players lose 24/21/5 % of their health instead of 22/20/7 %).
  Tried in a scratch copy: iron 94 / 82 gives 42/42 on a flat floor; `blow_check` has not been run on those values.
- RULES-2 `src/v2/play/gareth.js:19` (the captain's shoulder): his mind begins it below 112 px, it now reaches 95–106 px. A still hunter at the very end is missed (27 of 29 land on normal, 18 of 24 on story).
- RULES-3 `src/v2/play/forge.js:31`: in the last 1–8 px of their range, straight in depth, the first blows of Ian and Markus and Dit's push miss a still hunter (1 to 3 of 108 starts).
- PIC-1 `src/v2/game/dawnshow.js:62`: near a wall the six halt earlier than the rules' front (O.far = 600), so a foe 200 px ahead can be thrown up to 145 px before their shields (median: 0 px in the corridor, 51 px in the hall).
- PIC-2 `src/v2/game/films4.js:92`: `beside` with Bran as a standing person looks only 40 px over his old feet; reachable only with ?branplay=0.
- SG-1 `src/v2/game/storyhost.js:503`: the freed trigger `fire_end` comes back out of the night's memory (`nights[..].fired`) when the screen went dark inside the strip, the first brother was sent and the second is relieved from inside it: one step out and back is needed then, as before the mend.
- SG-2 same line: the notice 「이 밤에 할 일이 아직 남아 있습니다.」 can come a second time when the first of the two is relieved from inside the strip.

What was traced and holds: a stroke with `over` always has at least one tick at every difficulty and in hit-stop; raised shields and parries take every changed blow; `fire_end` fires once and never early in every order; the pause opens in the queen's first act and in no scene; no circular import; the camera search ends; coalburst makes no garbage.
