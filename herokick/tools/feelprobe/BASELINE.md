# feelprobe 기준 기록 (2026-12-20, 0단계 직후)

Built `tools/feelprobe.mjs` and `tools/feelprobe/` (thresholds.json, lib, sim, browser, audio). It implements FEEL_SPEC chapter 4: modes sim/browser/audio/all, writes report.json and report.txt, and exits 1 on any FAIL. Thresholds match the chapter 1 tables. A missing event or file gives 'n/a — needs <event>' instead of a crash. N1–N4 switch on once `src/ui/tiers.js` exists (checked with a stand-in file via `FEELPROBE_TIERS`).

Baseline is saved in `.work/feelprobe/base/`: PASS 49 · WARN 11 · FAIL 99 · n/a 13 (exit 1, expected on this build). `check.mjs --require M4` is still FAIL 0 with 1 WARN.

**Timings (4 cores):** sim 9–12 s for 24 matches (budget ≤240 s); browser ~350 s (diagonal 223, broadcast 30, close 30, bot 62; budget ≤480 s); audio 13–20 s (≤60 s); all ~6–7 min. With a sim loop running alongside, browser without the bot went from 280 s to 368 s, same results.

**Baseline, sim (value, PASS range, status):**
- T1 14.8% ≤8% FAIL · T2 191.7 ≤100 FAIL · T3 122.7 ≤100 FAIL · T3b 5.3% ≥45% FAIL · T3c 19.2 ≤8 FAIL · T4 102.4 ≤100 WARN
- T5 18.5 ≤10 FAIL · T6 15.4 s ≥18 WARN · T7 27.1 ≤12 FAIL
- T8a 124/104 f ≤75/57 FAIL · T8b 240/194 ≤135/99 FAIL · T8c 36/76 ≤35/75 WARN · T8d 76 ≤60 WARN · T8e 179/411 ≤125/165 FAIL
- T9 2 =0 FAIL · T10 2.56 ≤1.5 FAIL · T11 replay off 310 ≤300 WARN (replay on: n/a)
- C1 2.68 3–4 WARN · C2 88% 55–70% FAIL · C3 0.63 ≥1.5 FAIL · C4 0.21 1–2.5 FAIL · C5 1.81 1.5–2.5 PASS · C6 0.29 1.5–3 FAIL · C7 0.04 ≥0.5 FAIL
- C8 goals 5.29 4–7 PASS · C8 special share 85% ≤50% FAIL · C9 67.9% 35–50% FAIL · C10 71.6 s ≤30 FAIL · C11 54% 15–25% FAIL
- P1 10.1 4–7 FAIL · P2 31.6% ≥30% PASS · P3 34.7 ≥4 PASS (oneTwo event) · P4 1.24 1.5–2.5 WARN · P5 3.34/118 f 4–6/≤66 WARN/FAIL
- P7 n/a (needs beat event) · regain→shot 4.25 s ≤4 WARN · N1–N4 n/a (needs src/ui/tiers.js)

**Baseline, browser:**
- R1: passes 3/4/6 f FAIL (≤2), all other cases 0 f PASS.
- R2: passes 2 f, shots 5 f, slides 11/7 f, barge 7 f PASS; special 117 f (≤75) and ultimate 240 f (≤135) FAIL; combo3 4–27 f, varies.
- R3: only pass_tap and cross PASS. Every zoom is missing except ultimate (−4.1°) and clash (−4.6° vs −6); camera.kick does not exist. Stops: perfect G6 vs G8, overhead G5 vs G8, post G4 vs G6, clean slide G8 vs G5. Shake: special ~72 px vs 16, clash ~116 vs 24, goal ~24 vs 16. Keeper catch/parry have no text.
- R4 PASS except overhead and near_miss (no text). R5 70% FAIL. R6 goal frames 7/10, 5/10, 4/10 with 7 blend frames FAIL. R7 3 FAIL (ultimate). R8 flash max 1.0 FAIL.
- R9: width 64 px FAIL, gold zone from 0f PASS, no 'ching' sound FAIL, no over blink FAIL.
- R10: freeze_tap 3 f PASS, freeze_hold ground pass PASS, no click during freeze FAIL. P6 bot 0.88 s / 36% WARN.
- n/a: gk_block, smother, chip, one_two, feint, R11.

**Baseline, audio:** A3 16 missing sounds FAIL; A1 all 19 FAIL (mostly no click and no tail); A2 shot tap/half/full/over and the 4 pass kinds share one sound FAIL; over-perfect PASS; perfect ping 2401 Hz PASS.

**Flaky:** the sim is deterministic and load does not change it. Camera-driven numbers vary because the camera runs on real time (R6 4–8/10 frames, blend count, shake ±1 px), and the P6 bot is real-time and random. combo3, gk_parry, gk_catch and barge depended on the previous case's leftover state; I fixed most of it by waiting until no one is down and the keeper isn't holding the ball. Up to 3 tries per case, and retried cases are listed in the report notes; combo3's first hit still varies.
## 알려진 한계
- T8 S-press is taken from new match.spx.live records because no special{phase:'queued'} event is emitted; T8c 'judgment plane' uses the clash-start/goal/save/post tick until an `edge` event exists.
- Near-miss geometry uses x = L-0.3 because the fence sits on the goal line (ball never crosses L outside the goal); switches to `nearMiss` events automatically when they appear.
- A1 layer cut-offs (click share >=0.05 in 2-8 kHz over 0-10 ms, body share >=0.25 in 50-250 Hz over 30-150 ms, tail >=-30 dB at 300 ms) are my operationalisation of 4.4, not numbers from the spec.
- Not drivable today (reported n/a with the needed event/scene): gk_block, smother, chip, one_two, feint, result_flow/R11; T11 replay-on; P7 (beat); N1-N4 until src/ui/tiers.js exists.
- Browser uses chromium.launch() with no options (task rule); spec 4.1 mentions swiftshader flags — WebGL works with defaults here.
- Screen-space metrics (R6, shake px, zoom) depend on the real-time camera, so they vary slightly between runs; P6 bot is real-time (60 s, not 2 full matches) to fit the 8-min budget.
- combo3's first contact still varies with prior match state (R2 4 f vs 27 f across runs).
