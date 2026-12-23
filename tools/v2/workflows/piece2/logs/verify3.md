# VERIFY3 log
11:38 start; briefs and reports read (box to 12:38)
11:40 REPAIRS first (before any walk, so that everything below is measured with them): cast_edits.patch applied (portraits, anchor_rung world:true, silent row in story_check, stagecam speaker 'sister'); p2_events.js ev4_side_gate now on trigger side.gate (sheet row 10 too), anchor.warm / anchor.answer in the two anchor scenes; sim.js: the bride's den (she cannot leave her room).
11:43 node: folds, validate, story 1 0 errors, whip 82, titlesaves, fxlink, fonts, seedrun 180/180. Whole walk of chapter 2 running (normal, stills).
11:44 looked at in motion: seven candles and rose window (splendid), hedge (quick, clear, a little small), stopped table (good, dark), bride's lash (clear).
11:48 The side-gate edit needed two more lines nobody had named: story_walk2.mjs (trigger side_gate in the walker's world and its route) and areaFlags of rosehill_past / convent_past in the sheet (anchor_rung). story_check --piece 2 --strict: 3 owed icons only; sheet check OK.
11:50 people looked at front, side, walking (p/front, side, walk.jpg): good; hem opens to a stiff bell at full stride. Beams: start on the floor below the glass, faint until the fourth.
11:50 WHOLE WALK (b_dismissed, normal, stills): letter to the ending card in 95 beats, beats failed 0, helps 0, page errors 0, context lost 0, falls 1. Wood walk (whole, from the letter) started. Maid and ghost nun in blows looked at: readable.
11:52 REPAIR convent_back.js: the anchor bell of 1697 was missing: its niche stood empty while the prompt 「닻종」 hung there (prop state 'rope' existed, nobody had placed it). Placed, folds up to date, validate OK, looked at (bell.jpg).
11:52 three old saves OK 3 of 3; chapter 1 bot tower bell -> ossuary: reached, helps 0, failed 0.
11:54 wood walk stopped at side_gate: the tool asked the scene for its hero while no scene stood (sim null). Same thing VERIFY2 saw once. Goes on from its last save; cause looked for.
11:57 cause: he steps through the open hill exit in the fight, no fault of the game; the tool now treats that as "fight left" (chapter2_play.mjs, group()). Wood walk goes on.
11:57 chapter 1 bot to the end (ev_ending_home): failed 0, helps 0, page errors 0. enemies, body, vnode: OK. chapter4_beats / --stray / states started.
12:01 wood walk to the end of the inn and out: beats failed 0, helps 0, page errors 0 (without stills). chapter4_beats route A: 0 failed actions, 0 page errors, 1 row missing (ev4_inn_again: the tool presses while the end card stands; the bot reached it by playing), so its exit is 1.
12:01 REPAIR piece2_tables.mjs: Elsebeth's face beside her words is the old one from the fourth glass on. REPAIR tint on Sera (court, wall, inn) and Elise (inn): they glowed white; picture to follow.
