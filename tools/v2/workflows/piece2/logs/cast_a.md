# CAST-A log (piece 2, round 2)
06:55 UTC start, box to 08:55. Briefs, sheet 5-6, CAST notes, ANIM_LIBRARY 5/9/11, motion.js, body.js, cast.js, people.js, the pictures of the nine rigs read. All nine packed files pass castenemy_check as they came.
06:57 FOR BRIDE - clip names of `elsebeth` (and `elsebeth_old`), write them into KINDS.elsebeth now; they are in the model's own file, a name that is not there yet falls back to idle without an error:
  idle/walk `float_idle` · lash `bride_lash` · bloom `bride_cup` (the cup is raised) · waltz/lastwaltz each turn `bride_waltz` (one full turn, no turn of the body needed) · curtsey `bride_curtsey` · drain `bride_drain` (arms wide) · bind `bride_bind` (the cup turned over)
  hurt `hit_light` · stagger `stun` · kneel `bride_kneel` (held at its end) · rise `bride_rise` · death `bride_kneel`. Leave `cut` out: each clip brings its own strike span.
06:57 FOR ENGINE - the ghost nun gets a file of her own (`ghost_nun`), the sisters and the stopped figures are `nun`: modelOf('ghost_nun') and modelOf('nun') stay as they are, nothing to edit.
06:58 nun: assets/v2/char3d/nun.glb (11,594 triangles, 360 KB, 1024 picture, people are drawn at 512) is on disk and in READY. FOR ENGINE: the body of the stopped figures stands, modelOf('nun') gives it now.
