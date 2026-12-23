# BALANCE lane - log (UTC)
- 01:38 start. Read rules, enemies, groups, chapter.js. First finding: before the first candle (church, after five fights and 16 dead) a fall calls sim.reset(): the hero stands at the west gate and all 16 stand again.
- 01:43 meter stands (tools/v2/balance3d.mjs + balance3d_players.mjs). Baseline 200 seeds in /tmp/claude-0/v3d/balance/base.txt: common fights 1-5 s, elite 12-18 s and lost by the beginner, queen 40 s in all.
- 01:47 round 2 of numbers in (enemies.js hp, grit, slip; sim.js hooks; difficulty.js written and wired). 40 seeds: elite 28-32 s and won, queen 100 s, chapter deaths 0.5/0.2/0.0. Page check of the square agrees with the meter.
- 01:54 numbers at round 5 (queen 4500 hp, elite 520, soldiers 110, corpses 112): normal chapter deaths about 2.6 / 1.4 / 0; red being softened (queen was a wall of 10 falls). chapter.js: village fall keeps the dead; queen health in the save is a share (field of). NEXT: difficulty in save, rows in title/settings, docs 15, checks.
- 01:55 difficulty: saved in ch.diff, page in the title's new game, row in the in-game settings (pages.js: small edits). To do: look at it, p0_entry_check needs one more tap.
