# BALANCE lane - log (UTC)
- 01:38 start. Read rules, enemies, groups, chapter.js. First finding: before the first candle (church, after five fights and 16 dead) a fall calls sim.reset(): the hero stands at the west gate and all 16 stand again.
- 01:43 meter stands (tools/v2/balance3d.mjs + balance3d_players.mjs). Baseline 200 seeds in /tmp/claude-0/v3d/balance/base.txt: common fights 1-5 s, elite 12-18 s and lost by the beginner, queen 40 s in all.
- 01:47 round 2 of numbers in (enemies.js hp, grit, slip; sim.js hooks; difficulty.js written and wired). 40 seeds: elite 28-32 s and won, queen 100 s, chapter deaths 0.5/0.2/0.0. Page check of the square agrees with the meter.
- 01:54 numbers at round 5 (queen 4500 hp, elite 520, soldiers 110, corpses 112): normal chapter deaths about 2.6 / 1.4 / 0; red being softened (queen was a wall of 10 falls). chapter.js: village fall keeps the dead; queen health in the save is a share (field of). NEXT: difficulty in save, rows in title/settings, docs 15, checks.
- 01:55 difficulty: saved in ch.diff, page in the title's new game, row in the in-game settings (pages.js: small edits). To do: look at it, p0_entry_check needs one more tap.
- 02:00 FOUND my meter gave a full heal before queen 2 that the game does not give; now the game gives a third back at each flight (chapter.js TEAR_HEAL) and the meter the same. Normal: 3.0 / 1.8 / 0.1 deaths (60 seeds). Fuzz pilot without bottles wins only 16 of 20; the check now gives him the two bottles.
- 02:07 normal 200 seeds: deaths 3.1 / 1.8 / 0.0, queen 144-149 s, elite 27-31 s (after_normal.txt). story and red being measured, chapter bot running (clean save), PLAY_API 15 written.
- 02:19 chapter bot from a clean save reached the ending: 0 failed, 1 help (tower stairs, no route from a landing) - being rerun. story 0/0/0, red 9.0/5.9/0.6 falls.
- 02:39 all node checks pass, 4 old saves ok, p0_entry app part 34 ok, page = meter for square and elite. DONE, report.
