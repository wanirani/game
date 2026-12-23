# HILL log
- 04:57 UTC start (time box 110 min, to about 06:47)
- 05:01 UTC HANDED OVER (steps a, b, c): src/v2/char3d/standins.js (modelOf, STAND_INS, READY, isStandIn, standTint) · src/v2/world/live.js (PARTS_LIVE=false, finishLists, changingBoxes, partBox, flagOn) · src/v2/world/lab2.js = AREAS.lab2 (flags lab_door, lab_thorn; validate 0 errors, 7,281 tris, 5 draws) · src/v2/env/props7.js first pieces · game/area.js hands lightables, stands, wind, stilled, mirrors, changing into W.
  LANTERN: the solid box of a thorn hedge is today a stage blocker: find it by `b.part === id || b.part?.part === id` (id = the lightables row's id = the changing part's id, lab: `lab_hedge`); if you find none, make one from the row's `box`.
