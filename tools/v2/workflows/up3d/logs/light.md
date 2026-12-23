# LIGHT lane, round 2 (times UTC)
- 23:59 before-stills of the round-1 tree (rel1), 26 pictures: /tmp/claude-0/v3d/light/before
- 00:10 item 1: src/v2/game/shadows.js (atlas 1024x1024 R8 = 1 MB, one composite draw, true silhouettes of bodies + baked shadows of ~30 kinds of things, moon + strongest lamp), charr.js shadow index, light.shade in the world files (moon stands ahead right: moonDir.x turned to the right, shadows come towards the viewer), restore/destroy/area change wired
- 00:12 item 5: hurt veil = 7.5 % rim, up in 2 frames, gone in 0.33 s (feel.js hurt/low, post.js ed()), low-health pulse
- 00:14 item 2: _bodyTint: the lamps' share of a body's light has a direction (charr uLD/uLK), fx lights fall on their side only
- 00:23 item 3 (windows) in: new src/v2/game/windows.js - light of every lit window / open lit door on the ground (3 strips each, follows the ground), a faint shaft, deep glass; all in existing batches (0 draws). Ghosts: cold light on the ground, no shadow.
- 00:23 item 4 first pass: ossuary tonight - earth floor under pale flags (was the green-blue cellar tile), 26 candle groups, light from above (stage.shafts), haze instead of black. Draws rest 24 / boss 25 / 81 k tris.
- 00:30 item 4 done: ossuary both nights + bell tower lower floors. look_read ossuary_now hero lit/around min 1.40 median 1.97 (rel1 1.80 / 2.04, but hero's own light 0.50 against 0.38 and the ground 0.25 against 0.18); draws 24-25 / 82 k tris at rest and boss
- 00:36 item 6 done: stage.sky.tint - the painted sky takes the hue of each night's fog and light (tonight's village red under the red moon, 1697 blue with a pale moon, graveyard grey-teal / blue)
