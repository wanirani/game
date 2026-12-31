# 0단계 계약 (2026-12-20)

football-2 와 feel-build 가 함께 읽는 사건·상태·파일 계약. 0단계는 경기 결과를 바꾸지 않았다(40경기 같은 씨앗에서 점수·해시 동일).

```
stage0-contract (FOOTBALL2_SPEC 9.2 '0단계 C', items 1-8) is done and outcome-neutral. All gates hold.

Gate results:
- Same seeds give identical per-match scores, summaryHash and metrics across all 40 matches. The only change is possessionChangesPerMin, which now uses the official definition: 11.26 → 10.03. The raw value equals the old value in every match.
- The realism FAIL list is unchanged: R4, R10a, R10b, R14, R16, summary 34/41.
- determinism summaryHash is unchanged.
- The proofs give the same results.
- check: FAIL 0. Title 1.143 → 1.146 MB, entirely from text.js (+2.7 KB of spec 8.2 keys) and enums.js (+0.3 KB). The new sim files are not on the title path.

==== CONTRACT ====

[1] FILE SPLITS

src/sim/actions.js (still the entry point)
- Re-exports `solveShot`, `forceShot`, `aerialTiming`, `crossArmable` from ./shoot.js, so old import paths still work.
- Newly exported: `pickReceiver`, `startDodge`, `startSpin`.
- New constants: `PASS_AIM_GAP = 4`, `ONE_TWO_TICKS = 120`.
- New function `passAimWatch(match, p, pl)`.

src/sim/shoot.js (new; all shot, aerial and clear code)
- Exports `shotBand(t, perfect, over)`. Order of tests: perfect → 'perfect'; over → 'over'; t ≤ 15 → 'tap'; t ≤ 35 → 'half'; otherwise 'full'.
- Exports `shotGrade(band)`: tap → 'weak'; half or full → 'good'; perfect and over pass through unchanged.
- Exports startShotCharge, startShotKick, finishShot, releaseShot, releaseClear and releaseAerial, plus solveShot, forceShot, aerialTiming, crossArmable and headerPass.
- Exports `watchShot(match)`. It is an empty stub for P5/S6, called every tick from step.js right after stepBall.

src/sim/acthelp.js (new)
- Exports: dirOf, attackGoalX, yawOf, gauss, isAiControlled, aiDiff, opponentNear, stickOf, aimDir, aimLatched(match, p, windowTicks), spendStamina, footFor, drive, hold, setVel, toFree, cineFor.

src/data/balance_shot.js (new)
- `export const BALANCE_SHOT = { input, shot, aerial, gk }`.

src/data/balance_ai.js (new)
- `export const BALANCE_AI = { ai, special }`.

src/data/balance.js
- Its keys input, shot, aerial and gk point to BALANCE_SHOT.*; ai and special point to BALANCE_AI.*. Key order is preserved.
- BALANCE deepStrictEquals the pristine copy, with identical JSON key order, once the following additions are removed:
  - `match.goal.replayTicks: 0`.
  - 7 new feel.classes, each a copy of an existing class:
    - kick_clear ← kick_shot
    - overhead ← volley
    - header_shot ← header
    - steal_light ← steal
    - tackle_clean ← steal
    - gk_block ← body_block
    - near_miss = {hitStop 0, local, shake 0, flash null, slowmo null, sound 'near_whoosh', haptic 0}
- Related changes: validate.js expects 31 feel classes, and check.mjs DATA_FILES includes both new balance files.

[2] FIELDMAP — src/data/fieldmap.js (new)
- The default `f` is BALANCE.field. `BASE = { L: 22, W: 14 }` (half length, half width).
- Functions:
  - `kMid(f)` = f.halfLength / 22.
  - `kW(f)` = f.halfWidth / 14.
  - `fromLine(d, f)` = L − d.
  - `lineX(x, f)` = x + sign(x)·(L − 22).
  - `midX(x, f)`: if |x| ≤ 14, returns x·kMid; otherwise returns lineX(x).
  - `wideZ(z, f)`: if |z| ≤ 5.5, returns z; otherwise z + sign·(|z| − 5.5)·(kW − 1).
  - `fieldBox(side = 1, f)` → { xMin, xMax, zMin, zMax, depth, halfWidth }.
- At 44×28 every function is bit-identical to the old literal.
- Converted call sites:
  - ai/field.js: LOB_MAX_X = fromLine(10), ASSIST_ZONE_X = fromLine(14), dribbleGoal, canShoot.
  - ai/team.js: gkBuild, danger, inArea.
  - time.js offscreen test, now `halfLength − 5` and `halfWidth − 3`.
  - practice.js: park and GK positions, drill placements, steer target.
  - controls_proof.mjs, and the realism_probe.mjs zone constants.

[3] EVENTS
Every new field below has its default. All values are filled in without changing rules.

kick
- `band`: 'tap' | 'half' | 'full' | 'perfect' | 'over' | null. It is null for non-charged kicks.
- New cls values:
  - kick_clear: clear and gkPunt.
  - overhead.
  - header_shot: header and diving.
  - scissor: uses kick_shot or kick_perfect.
- The 'header' cls remains for headerPass.
- Hitstop timing still uses the old class through `meta.feelCls`.

shotCharged
- Adds `{ pf: int, pt: int }` at start, release and cancel. These are the player's perfect window, defaulting to BALANCE.shot.perfectFrom and perfectTo.

shot
- `style`: 'drive' for ground shots, null for aerial.
- `grade`: shotGrade(band) for ground shots; for aerial, the aerial timing grade.
- `band`.
- `t`: charge ticks, or null for aerial.
- `pf` and `pt`: ground shots only.
- `power` = v / p.d.shotMax.

passAim {by, to, kind}
- Only for human players holding A.
- Emitted on the press tick, then again when the target or kind changes, at most once every 4 ticks.
- kind is 'pass' or 'cross'.
- Uses the pure planPass, so it is outcome-neutral.

touch {by, x, z, sprint}
- Emitted on each dribble touch.

oneTwo {a, b, x, z}
- Emitted in trapBall when the previous assist came from the receiver within 120 ticks.

edge {by, x, y, z}; nearMiss {by, part: 'wide' | 'over', dist, x, y, z, cls: 'near_miss'}; beat {by, victim, how}
- In the schema and EVENTS. Emitters `emitEdge`, `emitNearMiss` and `emitBeat` exist in events.js but have no callers yet.

save
- `super`: always false for now.
- `kind` may be 'block', with cls gk_block. The schema accepts it, but the sim does not emit it yet.

specialDenied
- `reason` may be 'kickoff' (schema only).

goal
- `replayTicks`: 0, from BALANCE.match.goal.replayTicks. The same value is copied to match.goal.

steal cls by `how`
- intercept and poke → steal_light.
- slide → tackle_clean.
- anything else → steal.
- applyFeel still uses 'steal'.

createMatch options
- `replay`: 'off' | 'goal' | 'goalSave', default 'goal'.

[4] STATE (behaviour-neutral defaults)
- Player: protect 0; pf = shot.perfectFrom; pt = shot.perfectTo; shield 0; call 0.
  - `call` is 0, 1 or 2. It is set each thinkAI by updateCalls for the human carrier's teammates: 2 if the role is RUN; 1 if the player is open (NOPP > 4), 8–22 m away and within ±50° of the stick or yaw; otherwise 0. No rng is used.
- Player core: paTo −1; paKind ''; paT −999.
- Ball: wob null; settle 0. New `setWobble(b, wob)` in physics.js. copyBall and simulateLaunch carry wob and settle.
- b.shot: style; knuckle false; wobble 0.
- b.pass: kickX, kickZ, kickTick.
- match.core.ballPhys: an unfrozen copy of getBall(BALL_DEFAULT).phys.
- match.goal.replayTicks.

[5] ENUMS
- EVENTS gains touch, passAim, edge, nearMiss, oneTwo, beat.
- STATE_SUBS.aerial gains diving, scissor.

[6] TEXT
- All spec 8.2 keys are now in src/ui/text.js:
  - set.autoSwitch* changed to 선수 전환 / 수동 / 반자동 / 자동.
  - help.a, help.b, help.c and help.tip rewritten.
  - New keys: set.desc.autoSwitch, set.stickFrame*, help.barge, help.slide, help.shield, help.shots, help.shot.*, hint.chip, hint.curl, hint.overhead, tip.gauge, banner.* (overhead, diving, scissor, curl, knuckle, chip, perfectShot, beat, oneTwo), opt.ball, opt.desc.ball, opt.ball.era, opt.ball.base.

[7] TIME AND STEP
- time.js exports `SLOW_TAG` = {heavy, counter, clash, goal, launch, prompt, dodge, save, edge, aerial, buzzer}.
- step.js calls watchShot(match) after stepBall.

[8] SIMTEST
- possessionChangesPerMin now uses the official spec 0.2 definition, which excludes changes with how 'kickoff' or 'drop'. possessionChangesRawPerMin is printed as INFO.
- New suites pitchfit, ballphys, possession and shots are registered. Each prints SKIP when tools/simtest/<name>.mjs does not exist.
- Suite file contract: `export async function run(opts, ctx)`, where ctx = { check(name, status, value, target, text), note, sims: {sim, ai, specials, aiIsFallback, specialsIsFallback}, lists, root }.

HASH BASELINES
- determinism summaryHash is unchanged: 1:8500232c 2:71aef163 3:af611792 4:13c3327f.
- stateHash and hashMatch values change because of the new state fields. No committed baseline file stores them, so there was nothing to regenerate. The baseline outputs in scratch/base/ count as the reference.

Mock and schema: checkMock in src/dev/mockmatch.js returns 0 errors. It covers every new event type and class. tools/schema.mjs is updated for all of the above.
```

## 남은 일 (0단계가 넘긴 것)
- edge, nearMiss and beat are schema plus emitter stubs with no callers. watchShot is an empty stub. They belong to the S6/P5 streams.
- The nearMiss distance threshold differs between specs: FEEL_SPEC says 1.5 m, FOOTBALL2_SPEC says 0.3 m. Whoever wires it needs to choose.
- save.super is always false, and the sim never emits save{kind:'block'}. Both are for S6.
- specialDenied{reason:'kickoff'} has no emitter (A5). goal.replayTicks stays 0 (P5, F-12).
- The 7 new feel classes still need entries in the gfx and audio maps (FEEL_FX, CLS_RANK, popups), plus a 'near_whoosh' sfx recipe; it is silent for now. This belongs to the feel-build stream.
- The official possession metric is 10.03 against the spec's estimate of about 10.23. It still passes the 8–12 target.
- The audio_smoke real match now shows 43 event types instead of 41 (touch and oneTwo). The match itself is identical: same 5413 ticks, same 1:0.
- controls_proof positions near the centre were left as relative literals because they are not tied to the field lines.
- copyBall still does not copy b.pass (pre-existing).
- Title path grew 1.143 → 1.146 MB from text.js and enums.js, out of a 1.2 MB budget.
