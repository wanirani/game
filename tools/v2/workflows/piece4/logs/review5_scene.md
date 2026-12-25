SCENE start 00:42:24
00:45:09
read: duo.js whole, storyhost.js whole, p4_events rows 1-92, chapter.js, films4.js, parts of index.js/people.js/allyshow.js/title
candidate A: autoPause (index.js 219) asks _travelBlock; bellHeld() -> 'busy' all through the queen's first act (ch.3): no pause there
- 00:47 STOPPED BY THE OWNER'S WORD. Candidate A is REAL (read by the main session): storyhost.js _travelBlock() says 'busy' while sc.ch.bellHeld() (the whole first act of the queen, chapter 3), so index.js autoPause() does not open the pause when the screen goes dark there. Mend: autoPause asks the fight itself (people.calm / state.boss) after the same "not in a scene, not in a crossing" tests, without bellHeld; then dark_check.mjs with a row in the queen's first act.
- 00:59:22 second start: read duo.js, storyhost.js whole
- 00:59:54 read people, chapter, run.js, p4_events whole. looking at: playAs refused when dead (kneel, handover)
- 01:00:48 read films4, index 200-384; now index 386-790, title/pages, stagecam _body/mark/_bringBran, crossing
- 01:01:06 read bran.js first 3/4, allyshow, index 386-830/1095-1200/1385-1432
- 01:02:02 read title/pages+index+live, index 1200-1385, p4_tables, p4_dialogs, grip, helm4, films4b
- 01:04:13 FOUND: Markus follows Bran past the dead last fire to the wheel (node sim: z 2383), relieved inside trigger fire_end -> ev6_corridor_end never fires until he leaves z<2300 and returns (run.js checked in node)
- 01:04:33 read since: rest of stagecam.js, drawing part of index.js, run.js queue; edit checked by reading (onFlag -> _whens -> _condN++; area.js keeps trigger fields). END: one finding (level 2). Not read: title/codebox.js, pages.js _bake, tail of p4_tables.js, crossing.js after refuse(), cut ends of long lines.

## REFUTER of SCENE (start 01:04:48, end about 01:07 UTC; node only, no browser)
- SCENE-1 CONFIRMED (level 2). Whole way walked with the frozen Sim in the real forge_now (Loren sent, Markus woken at z 1850, Bran played): five rays from the last fire at 7.0 s, great blow, flameOut at 9.1 s with Markus alive; Bran goes on to z 2375, Markus follows and is relieved at z 2264 from Bran's place. In 2 of 8 runs Bran stood inside fire_end at the relief (z 2331), in the other 6 one step north of it (z 2295-2299): there the trigger is freed and walking south again ends the corridor. So it does not happen every time, but it happens.
  With the real run.js + the trigger loop of index.js 1206-1213: Markus last, Loren last, or both relieved in the strip -> p4_corridor_out never set; stepping in after both -> set.
- Not a lasting lock: a few steps north of z 2300 and back, or a load, frees it. Nothing tells him so.
- The proposed edit works in the same script, but shows the toast "bell_unfinished" twice after the first of two reliefs in the strip (the flag and the finished sequence both raise _condN). Smaller edit, one line, checked in the same script (one toast): storyhost.js onFlag frees the trigger. It also takes away the lesson "dawn_wall", which ev6_relief_markus shows just before the corridor ends and which would stay about 4 s on the hunter's screen (hud.js lessonDone only marks it done; read, not run).
- Not looked at in a browser: where the relief film (films4.js relief) sets Bran down; if it sets him north of z 2300 the trigger is freed by itself.
