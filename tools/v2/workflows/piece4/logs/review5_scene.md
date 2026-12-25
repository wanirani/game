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
