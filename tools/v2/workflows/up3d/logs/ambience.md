# AMBIENCE log
- 01:38 started: brief and feel/, core audio, area data read. Plan: src/v2/game/ambience.js (own WebAudio nodes into the effects bus, one tick line in index.js), loops and single sounds by formula in assets/v2/audio/bed/ (tools/v2/audio/build_bed_audio.py), steps by ground in feel/table.js + feel/ground.js, music director in ambience.js.
- 01:49 built: 41 bed files (801 KB, 24 kHz) + 8 step files (22 KB); ambience.js + ground.js in and hooked by four lines in index.js; step/land/roll events by ground in table.js. Next: sound_bed_check.mjs
- 01:54 sound_bed_check: files 13/13 (seams), states 12/12 (dialogue, pause, fight, bell, crossing, hidden tab, leaving), areas: numbers in the report. Average pass 0.1-0.2 ms, eight a second
- 02:00 step events levelled: all grounds within about 3 dB of stone; sound_check --quick passes; fx_sound_link passes
- 02:10 bed files fetched one a pass (20 at once held a frame 20-45 ms on this loaded machine); states 12/12 again; peak now taken after the limiter
- 02:16 game_check alloc: standing +243 B a frame over the shell, fight +17780 (limits 12288 / 32768)
- 02:20 queen 3/3 (her tune back tonight, the kneel silent), smoke NO ERRORS, ground lookup 0.04-0.37 us a step; chapter bot over the queen running
- 02:24 chapter bot 073 -> ev_boss_sent: 8 beats, helps 0, failed 0 (both crossings and the queen)
- 02:29 --steps 8/8: every ground heard in walk, run, sprint, landing, roll; 20 bone steps in 10 s of a chase; bones heard before seen
