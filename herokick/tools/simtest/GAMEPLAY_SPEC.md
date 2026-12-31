# GAMEPLAY_SPEC — player switching, pass assist and crosses, tackles, team AI (v1, 2026-12-19)

This spec merges the controls audit (requests 1–3) and the AI realism audit (request 4) into one build plan.
The owner's requests (verbatim) are the authority:

1. 선수 전환이 수동과 반자동(공잡은 선수 옆쪽) 필요
2. 패스와 롱패스 센터링 등의 방향 보조, 특히 상대 골대쪽 센터링은 사이드에서 골대쪽으로 날려서 헤딩 가능하게
3. 태클은 선수 방향으로 그리고 자연스럽게, 슬라이딩 태클도 있지만 어깨 태클도 있음
4. 전체적인 축구 인공지능을 높여줘 상대도 우리도 실제 축구 같이, 터무니없는 경기 운영은 없도록

Coordinates: team frame x′ = x·dir (our goal at x′ = −22, theirs at +22), z′ = z·dir. "Box" = the goal area
(GDD `field.goalArea`: 7 m deep, z ±6), measured as x′ > 15, |z| < 7 in metrics (same as realism_probe).

---

## 0. Ground rules for the builders

- Editable: `src/sim/**` (not `src/sim/specials/**`), the sections of `src/data/balance.js` named here
  (`input`, `pass`, `aerial`, `combat.slide`, `combat.barge`, `gk.parry` (no value change), `ai`), `tools/simtest.mjs`,
  new files under `tools/simtest/`. Do NOT edit `src/data/enums.js`, `src/ui/**`, `src/core/**`, `src/gfx/**`, audio, docs.
- Because `enums.js` (STATE_SUBS) is frozen for us: no new player states and no new `sub` values.
  Crosses use kick `sub: 'lob'` + `act.cross = true`. Slide phases go in `act.phase` (sub stays `null`).
  No new hint values (HINT_A/HINT_B are schema-checked); request them in openIssues.
- Determinism: sim randomness only from `match.rng.sim`, AI only from `match.rng.ai`. All memory that crosses ticks
  lives in `match.teams[t]`, `match.teams[t].ai`, `match.players[i].ai`, or `match.core` (plain JSON). Module-level arrays
  are per-tick scratch only.
- Budgets: thinkAI average ≤ 10 µs (baseline 4.22 µs, `node tools/simtest.mjs perf --profile`), step average ≤ 60 µs.
  Note the baseline thinkAI worst case is already a WARN (290 µs > 200); do not make it worse.
- Must stay green: `simtest all` (data, matches, specials, inputs, equiv, determinism, physics, perf) incl.
  `BALANCE.match.targets` (goals 4–7, specials 10–14/team, possession changes 8–12/min, knockdowns 4–6/min,
  pass completion 0.62–0.80; baseline 4.67 / 12.67 / 10.46 / 5.01 / 0.78), `specials_proof.mjs`, `modes_proof.mjs`,
  `check.mjs --require M3`. Plus the two new suites in §6.
- Keep exported names used by tools: `team.formSpot(p,bx,bz,attack,out)`, `team.ROLE_OF`, `util.ROLE`, `util.PLAN`
  (realism_probe imports them). New ROLE/PLAN keys are appended (never renumber).
- sim-core must not import sim-ai. Switching logic lives in sim-core (new `src/sim/switching.js`).

### Build order (each stage ends with its gate)

| Stage | Content | Gate |
|---|---|---|
| S1 | Parry fix (§5.0) | own goals ≤ 0.15/match in realism probe; matches suite targets |
| S2 | Switching (§2) | controls suite C-SW-*, inputs suite |
| S3 | Tackles (§4) | C-TK-*, inputs, modes_proof tackle drill |
| S4 | Pass assist, lob fix, cross flight + aerial reception (§3, sim part) | C-PA-*, C-CR-*, physics, modes_proof pass/aerial drills |
| S5 | Team AI shape/roles/decisions/defence/GK (§5) | realism suite (§6.2), matches targets, perf |
| S6 | Full regression | `simtest all`, specials_proof, modes_proof, check.mjs, browser smoke via shot.mjs |

---

## 1. Summary of decisions

| Topic | Decision |
|---|---|
| Switch modes | Stored values stay `'off' \| 'assist' \| 'always'` (settings, params, UI already use them). Meaning: `off` = 수동 (manual), `assist` = 반자동 (semi-auto, default), `always` = 자동 (auto). `createMatch` also accepts aliases `'manual'→'off'`, `'semi'→'assist'`, `'auto'`/`'on'→'always'`. |
| Switch button | Works in every mode, also in possession. First press = best-placed teammate (claim-time rank 1, goal-side, never knocked down); further presses within 40 ticks cycle a frozen order. |
| Semi-auto | Switches to the ball owner, to the receiver when our human strikes a pass, on defence to the teammate best placed beside/goal-side of the opponent carrier, on an opponent pass to the best interceptor, and to the earliest claimer of a loose ball. Hysteresis + cooldowns. |
| Pass assist | Receiver by stick cone (snap ±30°, hard limit ±50°) scored by angle, distance, lane risk, marking. Never > 50° off. Own GK only on a clear back pass. No receiver in cone → pass into space along the stick. |
| Cross | Long press (≥ 12 ticks) from the wide attacking channel (x′ ≥ 6, |z| ≥ 6.5) toward the box = `cross`: a lofted ball solved to arrive at head height 1.75 m (1.4–2.3) at near post / far post / penalty spot or at a running teammate, with inswing curl. Receivers can "arm" a header/volley; GK and defenders contest. |
| Lob fix | Lob angle solved so the ball clears 2.35 m at the blocker's distance (30°–55°). |
| Slide tackle | K (B) without ball. Direction = stick (≥ 0.3) else facing, plus auto-aim to the predicted ball inside ±40° within 4.2 m. No instant backward snap: turns > 60° extend the windup. Lunge shortened for close targets. `act.phase` windup → slide → down → rise. |
| Shoulder charge | Shift + J (A) without ball = 어깨치기 at any speed (touch: A while the stick is at full tilt, which auto-sprints). Old rule (J while sprinting ≥ 6 m/s) still works. Auto-aim ±35° within 3.2 m. Hint shows "어깨치기" as soon as Shift is held. |
| Parry bug | keeper.js parry goes away from goal to the side (GDD 10.3). |
| AI | Phase-specific shape (wide in attack, compact in defence), rest defence, real support angles 8–11 m, box runs and AI crosses, one presser + inside cover + danger-ranked marking + box guard, swarm cap, jog instead of sprint, natural tackles (no slides/barges from behind), GK claims crosses, anti-absurd guards. |

---

## 2. Request 1 — player switching

### 2.1 Mode mapping (sim)

- `src/sim/match.js`: keep `AUTO_SWITCH = ['always','assist','off']`; before `pick`, normalise aliases:
  `on|auto → always`, `semi → assist`, `manual → off`. cfg keeps the canonical value.
- Internal helper in `switching.js`: `modeOf(match)` → `'manual' | 'semi' | 'auto'`.
- **Practice compatibility**: when `cfg.mode === 'practice'` and mode is `assist`, use `'semiLegacy'`
  = only (a) switch to our ball owner and (b) switch to the receiver of the human's pass (today's behaviour).
  Practice drills track the actor through `teams[0].ctrl`; this keeps them stable (practice.js:98-103 comment).

### 2.2 Data — `BALANCE.input`

```js
switchCooldownTicks: 8,            // was 12: button repeat
autoSwitchCooldownTicks: 45,       // kept (legacy; used by semiLegacy and as the generic auto cooldown)
autoSwitchAdvantage: 8.0,          // kept for doc compatibility, no longer read
switch: {
  cycleWindowTicks: 40,            // presses within this window continue the frozen order
  evalEvery: { semi: 6, auto: 3 },
  defGain: { semi: 24, auto: 12 },          // ticks of claim-time advantage needed on defence
  looseGain: { semi: 15, auto: 10 },
  interceptGain: { semi: 12, auto: 8 },     // opponent pass just struck
  defCooldown: { semi: 60, auto: 30 },
  looseCooldown: { semi: 45, auto: 30 },
  engagedDist: 3.0,                // current player within this of carrier/ball: never auto-switch away
  goalSide: 1.0,                   // m goal-side of the carrier for the pressure point
  carrierLeadMax: 0.4,             // s of carrier velocity lead
  beatenX: 1.5,                    // m upfield of the carrier (team frame) = beaten
  beatenPenalty: 30,               // ticks
  predictTicks: 48, predictEvery: 6,
},
```

### 2.3 Team state (match.js team init; serialisable)

`swOrder: []` (frozen id order), `swAt: -999` (simTick of last press), `swNext: 0` (next eval tick),
`lockCarrier: -1` (owner lock, §2.7), `swBest: -1` (rank-1 candidate, for HUD preview).

### 2.4 Eligibility

A switch target must be: same team, not GK, state not in `out, down, getup, launched`, not `stun` with sub `freeze`,
not `scripted`. (Today only GK/out are excluded — audit SW-2 found a press landing on a `down` player.)

### 2.5 Claim time (ticks) — `claimTicks(match, q, ctx)` in `switching.js`

`speed(q)` = sprintSpeed if stamina > 18 and not exhausted, else runSpeed, × pitch moveScale.
`busy(q)` = remaining ticks of an action state (`kick, aerial, strike, barge, slide, dodge, spin, charge`:
stateLen − stateTick; `stagger`: remaining; idle/move: 0).

- **Opponent carrier c**: pressure point G = c + 1.0·û(c→own goal centre) + c.v·min(0.4, |q−c|/7).
  t = |q − G| / speed · 60 + busy + (q.x′ − c.x′ > 1.5 ? 30 : 0).
- **Ball free (loose, opponent pass, shot rebound)**: one `predictPath(match, 48, 6, PATH)` per evaluation (shared by all
  candidates). t = first sample k with reach_k ≤ t_k, where reach_k = |q − P_k|/speed·60 + busy; if none,
  reach to the last sample + (48 − t_last). Airborne ball above 2.5 m at a sample: that sample does not count.
- **Our ball (button only)**: the carrier is rank 1 (t = 0); others by distance to the ball.

Cost guard: semi/auto evaluate only on their cadence (`evalEvery`) or on a trigger event; never more than one
`predictPath` per team per tick.

### 2.6 Switch button (all modes) — replaces `input.js manualSwitch`

1. Ignored while `T.switchCd > 0` or during a cine (as now).
2. If `simTick − T.swAt > cycleWindowTicks` or `swOrder` is empty: rebuild `swOrder` = eligible players sorted by
   claim time (ties → id). Choose `swOrder[0]`, or `swOrder[1]` if the current player is already rank 1.
3. Else continue to the next entry after the current player in the frozen `swOrder` (skip entries that became
   ineligible), wrapping.
4. Pressing while **our human controls the ball carrier**: target = the eligible teammate nearest the stick direction
   (cone ±60°) or, with a neutral stick, the most advanced teammate; set `T.lockCarrier = carrier id` (§2.7).
5. `switchControl(..., auto=false)`, `T.swAt = simTick`, emit with `why: 'button'`.

The existing inputs contract case "공이 동료에게 · switch 1틱 → 수동 전환" must still pass: with our ball owned by a
teammate, the first press goes to the carrier, before the same-tick automatic owner switch (routeInputs runs before
rulesPost).

### 2.7 Owner lock

`T.lockCarrier ≥ 0` suppresses the "switch to owner" rule while that player still owns the ball. It clears when the ball
leaves him (pass, shot, loss) or our team loses possession. Then normal rules resume (in semi/auto the next receiver
gets control).

### 2.8 Automatic triggers (rulesPost → `switching.autoSwitch(match)`; actions.js:304 calls `switching.onHumanPass`)

| Trigger | manual | semiLegacy | semi | auto |
|---|---|---|---|---|
| Our field player gains the ball, controlled ≠ owner, no lock | — | switch | switch | switch |
| Our human strikes a pass/cross/header pass (receiver known) | — | switch at strike | switch at strike | switch at strike |
| Our human crosses into a zone (no receiver) | — | — | earliest claimer of the cross target | same |
| Opponent carrier: best claim − current claim ≥ defGain, current not engaged (> 3 m from carrier) and in idle/move, human not holding A/B/S, cooldown 0 | — | — | every 6 t, gain 24, cd 60 | every 3 t, gain 12, cd 30 |
| Opponent pass struck this tick (b.pass.from opponent) | — | — | immediate, gain 12 | gain 8 |
| Loose ball (no owner, not our pass in flight to a known mate) | — | — | every 6 t, gain 15, cd 45 | every 3 t, gain 10, cd 30 |

- No auto switch away from a player in an action state; wait until he is free.
- No ping-pong: an auto switch may not return control to the player it left within 60 ticks (button excepted).
- GK throw by the human (gkReq 'throw') counts as "our human strikes a pass" for semi/auto.
- Remove the `T.autoSwitchCd` reuse for defensive/loose switches; keep separate cooldown counters
  (`T.swDefCd`, `T.swLooseCd`) or reuse `autoSwitchCd` with the per-trigger values above.

### 2.9 Events, hints, HUD data

- `switchPlayer` gets an additive field `why: 'button' | 'owner' | 'pass' | 'defence' | 'intercept' | 'loose'`.
- `T.swBest` = current rank-1 candidate (updated on eval ticks) so the HUD can preview the next switch target
  (request in openIssues). `hint.sw` unchanged.

### 2.10 Acceptance (controls suite, §6.1)

C-SW-1 manual: 0 automatic switches in 4 × 2 × 120 s AI-vs-scripted-human play (audit: 2.06/min today).
C-SW-2 one press lands on the claim-rank-1 player ≥ 90% (13–20% today); a press lands farther from the ball than
the current player ≤ 10% (74–84% today); never on an ineligible player.
C-SW-3 semi defence: controlled player is the best-claim teammate ≥ 55% of defending ticks (23% today); mean
distance to carrier ≤ 1.6 × best teammate's (4.3 vs 1.7 m today); defence + intercept + loose auto switches ≤ 8/min,
all automatic switches ≤ 24/min (assist 17.3, always 19.5 today); no A→B→A within 60 ticks.
C-SW-4 loose: controlled = earliest claimer ≥ 60% (semi) / ≥ 70% (auto) of loose ticks (34–49% today).
C-SW-5 press while dribbling, every mode: control moves and is not reverted in the same tick or while the carrier keeps
the ball.
C-SW-6 practice + assist = legacy: 0 defence/loose switches.

---

## 3. Request 2 — pass direction assist, lob, cross, headers

### 3.1 Receiver selection — rewrite `actions.js pickReceiver` (human path; AI keeps `cmd.passTo`)

Data `BALANCE.pass.target`:

```js
target: {
  cone: 0.5236,       // 30°: snap zone (keyboard 8-way error ≤ 22.5° fits inside)
  coneMax: 0.8727,    // 50°: hard limit, never beyond
  minDist: 2, maxDist: 34,
  angleWeight: 1.0, outerWeight: 2.0,   // per (ang/cone); beyond cone the excess is weighted ×2
  distWeight: 0.0125,                    // per m
  laneWeight: 0.8, laneWeightAir: 0.25,  // ground vs lob/cross
  markWeight: 0.35, markRadius: 1.5,
  snapAngle: 0.2094,                     // 12°: clearly aimed → take it whatever the lane
  leadMaxSec: 0.6,
  gkBackCone: 0.4363,                    // 25°
},
```

Algorithm:
1. a = aim (stick ≥ aimNeutral else facing).
2. For each teammate q (not self, not out, `minDist ≤ d ≤ maxDist`): predicted point P = q + q.v·min(leadMaxSec, d/12).
   ang = |angle(a, P − p)|. Skip if ang > coneMax.
3. Own GK: candidate only if ang ≤ gkBackCone, the passer is in our half, and no other candidate has ang ≤ cone.
4. Score (lower better): `angleWeight·min(ang,cone)/cone + outerWeight·max(0, ang−cone)/cone + distWeight·d
   + laneW·laneRisk + markWeight·max(0, (markRadius − nearestOpp(P))/markRadius)`.
   laneRisk ∈ {0, 0.5, 1}: 1 if an opponent stands within 1.2 m of the segment p→P before 0.8·d, 0.5 if an opponent
   can reach the segment before the ball (simple time test: opponent distance to segment / run speed < ball time to that
   point − 0.1 s), else 0. laneW = laneWeightAir when the kind will be lob/cross.
5. If some candidate has ang ≤ snapAngle, take the one with the smallest ang (ties → distance, then id).
   Otherwise take the lowest score. Ties → id.
6. No candidate → space pass (§3.2).

### 3.2 Pass into space (no receiver in the ±50° cone)

`BALANCE.pass.space = { shortDist: 10, shortArrive: 3.5, longDist: 16, longArrive: 4.0, edgeMargin: 2.5 }`.
Short tap: ground ball to p + a·10 with `groundPassSpeed(d, shortArrive)`. Long press: through ball to p + a·16
(clamped to |x| ≤ L − edgeMargin, |z| ≤ W − 1.5) with arrive 4.0, kind `through`, `to = −1`.
In semi/auto the earliest claimer of that point gets control (§2.8).

### 3.3 Kind decision for a long press (hold ≥ passHoldTicks) — `passKind`

Order:
1. **cross** if the passer is in the wide attacking channel (x′ ≥ 6 and |z| ≥ 6.5) and (aim within 60° of the vector to
   the box centre (x′ 17, z 0) or the chosen receiver is in the box area x′ ≥ 14, |z| ≤ 8).
2. **lob** if the lane is blocked (opponent within `auto.laneHalfWidth` 1.6 m of the line) or d ≥ 16, and d ≥ 8 (as now).
3. **through** if the receiver has ≥ 6 m of space ahead (as now).
4. **firm** otherwise.
Short tap is always ground (also from the flank: that is the low cross / cut-back).

The inputs contract "a 12틱 → 로빙 · 스루" (passer at −10,0) is outside the channel, so it stays lob/through.

### 3.4 Lob clearance fix (audit PA-3)

`BALANCE.pass.lob`: `angleMax: 0.9599` (55°), add `clearHeight: 2.35, clearStep: 0.0698, blockerLateral: 1.6,
blockerEndGap: 3.0`; `blockerDist` is no longer read.
In `releasePass` for `lob`: find the opponent on the lane (lateral ≤ 1.6 m, 0.5 m < along < d − 3) with the smallest
along s_b. Start θ from the current rule (38°, or 30° for flat long passes when the lane is clear); while θ < 55°,
compute the analytic height at s_b: `y = y0 + s·tanθ − g·s²/(2·v²·cos²θ)·(1 + 0.3·k·s)` with v from
`lobPassSpeed(d, θ)`; if y ≥ 2.35 stop, else θ += 4°. Gate C-PA-3: blockers at 3/4/5/6 m → ball height at the
blocker ≥ 2.3 m, no `ballBody` hit (today: 1.80 m at 4.9 m, hits the head).

### 3.5 Cross — sim

Data `BALANCE.pass.cross`:

```js
cross: {
  zone: { minX: 6, minAbsZ: 6.5 },
  aimCone: 1.0472, boxCentre: { x: 17, z: 0 }, boxReceiver: { minX: 14, maxAbsZ: 8 },
  targets: { near: { x: 18.6, z: 2.2 }, far: { x: 18.0, z: -3.2 }, spot: { x: 15.0, z: -0.5 } }, // z × side (passer side = +)
  clamp: { minX: 13.5, maxX: 19.8, maxAbsZ: 5.5 },
  arriveHeight: 1.75, heightRange: [1.4, 2.3],
  flight: { base: 0.62, perM: 0.028, min: 0.85, max: 1.35 },   // flight time (s) = clamp(base + perM·d, min, max)
  speedMax: 25,
  curl: 16,                 // rad/s side spin, inswing (bends toward the goal line)
  solveIters: 2,
  receiverLeadSec: 1.0,
  error: { perStat: 0.0087, pressure: 0.0349, turned: 0.0524, heightPct: 0.04 },
  arm: { windowTicks: 40, radius: 4.0, maxStep: 3.0 },
},
```

**Target selection** (side s = sign of the passer's z′):
1. Receiver chosen by §3.1 (laneWeightAir) and inside box area → target = receiver + receiver.v·min(T, receiverLeadSec)·0.9,
   clamped to `clamp`.
2. Else zone by the stick angle relative to the passer→box-centre vector: toward the near post (rotated toward the goal
   line) → near; toward the far side → far; toward the box centre or back → spot. Neutral stick → the zone with the
   largest gap to defenders that has an attacker within 6 m; else far.
3. AI passes `cmd.passTo = runner id` (target = runner's predicted run point).

**Flight solve** (deterministic, no RNG; runs once per cross kick, not in thinkAI):
1. d = horizontal distance ball→target, T = clamp(0.62 + 0.028·d, 0.85, 1.35).
2. Initial guess: vh = (exp(k·d) − 1)/(k·T) (k = pitch airDrag), vy = (h* − y0 + ½·g·T²)/T, direction straight at the
   target rotated against the expected curl drift (drift ≈ ½·mk·curl·vh·T²).
3. New `physics.simulateLaunch(match, state, ticks, out)` (export from physics.js): integrates a hypothetical free ball with
   `freeTick(..., ctx = null)` (same integrator as predictBall, gust/tide deterministic) and returns the position at
   `round(T·60)` ticks. Correct the aim by the horizontal miss and vy by −dy/T; repeat `solveIters` (2) times.
4. Cap total speed at 25 m/s (if capped, accept the shorter/lower arrival).
5. Error after solving (like passError): yaw sd = (10 − pass)·0.5° + 2° pressured (1.5 m) + 3° turned (> 90°),
   × AI passError for AI; vy × (1 + gauss·0.04). Uses `rng.sim`.
6. Side spin `wy = ±16` so the ball bends toward the goal line (inswinger) — sign chosen from the side so that the curl
   moves the ball away from the GK and into the runners' path.
Typical result from (12, 11) to the near post: ~11 m, T ≈ 0.93 s, ~16–17 m/s, apex ≈ 3 m (over a 2.3 m defender
mid-flight), arriving at ~1.75 m while dropping.

**Bookkeeping**: kick state `sub: 'lob'`, `act.cross = true` (STATE_SUBS frozen); `b.pass = { from, to, kind: 'cross',
tick, oneTouch: false, tx, tz, ty: 1.75, arrive: tick + T·60 }` (additive fields tx/tz/ty/arrive);
`pass` event `kind: 'cross'` with `tx, tz`. `passDone` with kind 'cross' counts as long (ki longPassDone).

### 3.6 Receiving a cross

**Aerial arm (human and AI)** — `actions.js startFromFree`: if `b.pass.kind === 'cross'` from a teammate, the ball is
airborne, and its predicted path (one `predictPath(arm.windowTicks)`) passes within `arm.radius` (4 m) of the player in
the header/volley band (0.4–2.5 m), then an A or B press **arms** (`pl.aerArm = 'a'|'b'`, `pl.aerArmT = simTick`)
instead of being dropped by `expectingBall`. While armed (state idle/move): the player is auto-steered toward the nearest
predicted point in the band (total step ≤ 3 m, at run/sprint speed; cancelled if the stick pushes > 90° away). As soon
as `aerialMeet` returns a meet, `startAerial(meet, shoot = arm === 'b')` with timing: 'perfect' if the press was within
±4 ticks of the ideal lead (AERIAL_LEAD 10), else **'ok'** (new middle grade, `aerial.timing.okSpeedScale: 1.0,
okErrorScale: 1.3`; 'ok' is already in ARCHITECTURE 5.2). Presses inside the normal 20-tick window keep today's
perfect/sloppy rules. The practice 'aerial' drill (ball served by debugScenario, no `b.pass`) is untouched.

**Aerial duel** (new, `aerial.duel = { tieTicks: 2, powerWeight: 0.08, perfectBonus: 0.3, defenderBonus: 0.1,
noise: 0.25 }`): when a player reaches his contact tick and an opponent in `aerial` targeting the same ball has contact
within ±2 ticks and is within 1.4 m of the ball, resolve once: score = perfectBonus·[perfect] + powerWeight·power +
defenderBonus·[defending inside own box] + noise·rand(rng.sim). The winner plays the ball now; the loser emits `whiff`.
Fixes today's "last id in the tick overrides" bias.

**GK claim** — §5.7. **Defender clearance header** — §3.7 + §5.4.

### 3.7 Header pass and clearance use the stick

`releaseAerial` `headerPass`: receiver = §3.1 with cone ±40°, 4–20 m. None → if the player is in his own half:
clearance header 15 m/s, up 5 m/s along the aim, with the aim forced upfield (x′ component ≥ +0.3) and never into the
own goal mouth; else header into space 8 m along the aim at 10 m/s. (`aerial.clear = { speed: 15, up: 5, minUpfield: 0.3 }`)

### 3.8 Acceptance (controls suite)

C-PA-1 72-direction sweep (audit layout P1): 0 receivers > 50° off (29 today), own GK only within ±25° of the GK
direction with no other candidate (7 today), no-candidate directions → space pass within 5° of the stick.
C-PA-2 P2 layout (opponent 0.3 m off the lane, free teammate 29° away): the free teammate is chosen.
C-PA-3 lob clearance (above).
C-CR-1 flank layouts from the audit: (13,11), (18,12), (8,12) with a long press toward goal give `kind 'cross'`;
(3,12) is outside the channel (x′ < 6) and stays lob/through/firm; arrival height at the target tick 1.4–2.3 m; with pass stat 10 and no pressure the arrival point is
within 1.0 m of the target (with stat 5 within 2.0 m in ≥ 80% of 20 seeds).
C-CR-2 timed B sweep 0–50 ticks by the receiver (audit P5): header/volley/overhead shots ≥ 60% of presses made inside
the arm window (0/26 today); a single early press (arm) ≥ 80%.
C-CR-3 live: 80 human-scripted crosses vs real AI: attacker aerial touch (shot or header pass) ≥ 30%; opponent first
touch ≤ 55% (74/80 today).

---

## 4. Request 3 — tackles

### 4.1 Input mapping (no new raw keys)

| Situation | Keyboard | Touch | Result |
|---|---|---|---|
| No ball, ball not aerial-near, not expecting a pass | K | B | 슬라이딩 태클 (auto-aim) |
| No ball, Shift held | Shift + J | A with the stick at full tilt (auto-sprint) | 어깨치기 |
| No ball, no Shift, speed ≥ 6.0 m/s and sprinting (old rule) | J | A | 어깨치기 |
| No ball, otherwise | J | A | 잽 → 훅 → 돌려차기 |
| Ball in the air near (GDD 6.7) | J / K | A / B | header pass / header-volley shot (unchanged) |

Gamepad follows whatever core/input maps to `sprint` and `a` (no change needed).

### 4.2 Slide tackle (sim: `actions.js startSlide`, `tickSlide`; data `combat.slide`)

```js
aim: { cone: 0.6981, reach: 4.2, iters: 2 },          // ±40°
turn: { free: 1.0472, perExtraTick: 0.5236, maxExtra: 6 }, // ≤ 60° free; +1 windup tick per extra 30°, ≤ +6
lunge: { minScale: 0.5, extra: 0.8 },
phase: { downFrac: 0.6 },
```

1. Base direction u0 = stick (≥ 0.3) else facing.
2. Auto-aim target: the opponent-owned ball, or a free ball below 0.9 m within reach. Predicted point P after the time
   the slide needs to cover the distance (startup 5 + active-phase travel from the 11→5 m/s profile), iterate twice using
   the carrier's velocity (owned) or ball velocity (free).
3. If |angle(u0, P − p)| ≤ 40° and |P − p| ≤ 4.2 m → final direction toward P (the correction is ≤ 40° by construction).
   Else no correction (u0).
4. **Turn-in**: Δ = |angle(final, current yaw)|. If Δ ≤ 60°: rotate linearly to the final yaw during the 5 startup ticks.
   If Δ > 60°: startup += ceil((Δ − 60°)/30°) (≤ +6, so a full reversal takes 11 ticks) and rotate linearly over the
   longer startup. During startup the velocity is rotated toward the slide direction (no momentum snap).
   No instant `p.yaw = …` on the press tick any more.
5. **Lunge**: with a target at distance dT, active speeds × clamp((dT + 0.8)/3.2, 0.5, 1) (× pitch slideScale as now).
   No target → full length.
6. **Phases** (`act.phase`): 'windup' (startup) → 'slide' (active) → 'down' (first 60% of recovery, +6 ticks on whiff,
   as now) → 'rise' (rest). stateLen = startup + active + recovery (+whiff extra) as now. Gfx can key on act.phase
   (request in openIssues).
7. Hit rules unchanged (GDD 7.4: ball first within 0.7 m of the toe = steal, clean steal by defence stat; man = poise 45,
   ×1.3 from behind; ≤ 0.9 m height).
8. Add `aimed: bool` to the `swing` event for slides/barges (additive) so tests and HUD can see the assist.

### 4.3 Shoulder charge (sim: `startFromFree`, `startBarge`, `tickBarge`; data `combat.barge`)

```js
minSpeed: 6.0,                   // kept: no-Shift path (old rule)
staminaMin: 6,                   // = costBarge; below → jab
dashScaleMin: 0.55,              // dash × clamp(speed/6.0, 0.55, 1): a standing barge is a short bump (~1.2 m)
aim: { cone: 0.6109, range: 3.2 },  // ±35°, prefer the carrier
maxTurnFromVel: 1.0472,          // the charge goes along the run: ≤ 60° from the velocity direction when speed > 2 m/s
```

- Trigger: A pressed, no ball, not aerial/one-touch context, and (`cmd.sprint` held and stamina ≥ staminaMin) or (old
  rule). Exhausted players (sprint blocked) may still barge if stamina ≥ staminaMin.
- Direction: stick/facing, auto-aimed toward the nearest opponent (carrier first) inside ±35° within 3.2 m, then clamped
  to ≤ 60° from the velocity direction when moving. Startup 3 ticks accelerates to at least the player's run speed along
  that direction; active phase dash = 2.2 m × dashScale.
- Hint (`rules.js hintFor`): `hint.a = 'barge'` when no ball, not aerial-near, and (`p.cmd.sprint && p.stamina ≥ 6`
  or the old speed rule). So "어깨치기" shows the moment Shift is held (audit TK-4: today only after ~11 ticks of sprint,
  50 on ice).
- Practice tackle drill bot (sprint + A at ≥ 6.2 m/s within 3 m) still produces `hit.kind === 'barge'`.

### 4.4 AI use of both tackles — §5.6.

### 4.5 Acceptance (controls suite)

C-TK-1 carrier 2.5 m away, facing 30° off, neutral stick → contact (ball or man) ≥ 95% over 20 seeds (whiff today at 60°).
C-TK-2 facing away, neutral stick → slide goes the facing direction, max yaw change per tick ≤ 30° in every slide
(180° instant today); stick 180° → startup ≥ 11 ticks.
C-TK-3 carrier crossing at 5 m/s from 3.5 m, stick aimed at his current position ±20° (8-way quantised) → hit ≥ 80%
(always whiff today).
C-TK-4 `act.phase` order windup → slide → down → rise; phase lengths sum to stateLen.
C-TK-5 Shift + J at 0, 3, 5, 7 m/s → `swing kind 'barge'` each time; J without Shift at 5 m/s → jab;
`hint.a === 'barge'` within 1 tick of Shift being held (no ball).
C-TK-6 opponent 2.5 m at 30° off, Shift + J → barge hits.
Inputs contract additions: "공 없음 · Shift+J 제자리 → 어깨치기", "수동(off) · 패스 → 자동 전환 없음".

---

## 5. Request 4 — team AI

### 5.0 Own-goal loop fix (sim-core, keeper.js:100 `parryVelocity`) — S1

Today `ang = atan2(side·0.866, d·0.5)` with `x = sin(ang)·sp` gives x = side·0.866·sp: 46% of parries go toward the
keeper's own goal; 17 of 19 own goals came within 90 ticks of the conceding keeper's parry. Fix:
`ang = atan2(d·0.5, side·0.866) + jitter` (yaw convention atan2(x, z)), i.e. 30° upfield of the goal line, jitter ±30°
(gk.parry.sideJitter) → never backward. GDD 10.3 already says "골문에서 먼 쪽 옆으로". Gate: parries toward own goal line
≤ 5%, own goals ≤ 0.15/match. Watch goalsPerMatch (removing ~0.6 own goals/match must be made up by crosses/headers).

### 5.1 Shape per phase — replace `team.formSpot` internals (keep the signature)

Data `BALANCE.ai.formation` (legacy `roles` table kept for reference; new tables used):

```js
attack: {
  DF:  { behind: 9,  xMin: -16, xMax: 4,    zFollow: 0.3,   zMax: 5 },   // rest defence
  MF:  { behind: 3,  xMin: -10, xMax: 12,   zFollow: -0.35, zMax: 7 },   // diagonal, opposite side → switch option
  FW1: { ahead: 4,   xMin: -2,  xMax: 18.5, zWide: -10, zTuck: -4.5 },   // left winger
  FW2: { ahead: 4,   xMin: -2,  xMax: 18.5, zWide: 10,  zTuck: 4.5 },    // right winger
  tuckFromX: 8,      // far-side winger tucks to the far post when ball x′ > 8 on the other flank
},
defend: {
  DF:  { behind: 7,   xMin: -19, xMax: 0, zMax: 6 },
  MF:  { behind: 3.5, xMin: -15, xMax: 6, zMax: 8 },
  FW1: { behind: 1,   xMin: -8,  xMax: 10, zBase: -5, zMax: 9 },
  FW2: { behind: 1,   xMin: -8,  xMax: 10, zBase: 5,  zMax: 9 },
  zFollow: 0.55,
},
arriveRadius: 1.0, sprintIfFar: 9.0, walkInside: 3.0,
attackShift / defendShift: removed from use (folded into behind/ahead).
```

x′ = clamp(ball x′ − behind (or + ahead), xMin, xMax); z′ as given (attack DF/MF: zFollow·ball z′ clamped ±zMax;
wingers: zWide, or zTuck when tucking; defend: zBase + zFollow·ball z′ clamped ±zMax). Targets: attacking width
15–22 m, defensive block width 9–15 m, defensive depth 10–14 m.

### 5.2 Attack roles (team.js analyzeAttack)

Order of assignment (carrier excluded; human-controlled players get a role for AI reference but are not steered):

1. **OUTLET** (rest defence): the DF, or the MF if the DF is the carrier. Target x′ = max(xMin −16, carrier x′ − 8),
   never ahead of carrier x′ − 5 and never beyond x′ 4; z′ = 0.3·carrier z′. Offers the back pass.
2. **SUPPORT**: the MF if it is not carrier/outlet and within 20 m of the carrier; else the nearest FW.
   Recomputed every 15 ticks (was 45) relative to the carrier's position 0.5 s ahead: 8–11 m away at 30–60° forward-diagonal
   on the open side, or at 110–140° (square/back-diagonal "recycle") when an opponent is within 3 m in front of the carrier.
   Guards: ≥ 6 m from the carrier, ≥ 5 m from other teammates; if the lane carrier→spot is blocked, shift 2 m sideways.
   Arrive 1.2 m, sprint only beyond 6 m. Data `ai.support = { dist: [8, 11], fwd: [0.52, 1.05], recycle: [1.92, 2.44],
   refreshTicks: 15, predictSec: 0.5, minSpacing: 6, mateSpacing: 5, laneShift: 2.0, arrive: 1.2, sprintFar: 6 }`.
3. **BOX runs** (cross situations): trigger when the carrier is in the cross channel (x′ ≥ 6, |z′| ≥ 6.5, same as §3.3)
   or anywhere with x′ ≥ 12. Assign NEAR (x′ 18.5, z′ = s·2.2), FAR (18.0, −s·3.2), EDGE (14.5, −s·1.0) to the remaining FWs and the MF:
   nearest-to-zone matching, EDGE to the MF when possible. Each point gets a per-possession deterministic jitter ±1 m
   (rng.ai at assignment); if a defender stands within 1 m of the point, shift it 1.5 m into the nearest gap. Runners
   wait 3.5 m outside the point until the carrier is at x′ ≥ 10 or has started a cross windup (`p.ai.plan === CROSS`),
   then sprint in. Data `ai.box = { triggerX: 6, triggerAbsZ: 6.5, anyX: 12, near, far, edge, holdBack: 3.5,
   jitter: 1.0, gapShift: 1.5 }`.
4. **RUN in behind**: when the carrier is in the middle third with no opponent within 3 m, the weak-side FW runs to
   x′ = min(last defender x′ + 3, 19) in its lane, max 90 ticks, then returns. (`ai.run = { freeRadius: 3, behindLast: 3,
   maxX: 19, maxTicks: 90 }`.) Replaces today's "DF/MF carrier and FW > 14 m away" rule.
5. Everyone else: FORM with the attack shape.
6. GK carrier: DF to x′ −14, z′ ±8 (side away from the nearest opponent), MF to x′ −6, z′ 0, wingers to attack shape.

New ROLE keys (appended): `OUTLET: 9, BOX: 10, LAST: 11, AIR: 12, SECOND: 13`.

### 5.3 Carrier decisions (field.js decideCarrier / teammatePassValue)

- **Guards**: normal shot only if x′ ≥ 2 and dGoal ≤ 24 (maxDist 28 → 24). No pass to own GK unless pressured in the
  own third and the GK is open (else value −0.3). No pass to a teammate in a non-idle/move state (as now).
- **Pass value** additions (`ai.utility.pass`): `lineBreak: 0.15` if the receiver is beyond ≥ 1 opponent in x′ and the lane
  is clear; `recycle: 0.10` for a back/side pass to a teammate with ≥ 4 m free when pressured; `short: −0.10` for passes
  < 5 m (except one-touch returns); keep MARKED and ASSIST terms.
- **Calm passing** (fixes "90% of passes under pressure"): replace `PASS_CALM_MARGIN 0.15` by
  `ai.utility.calmMargin = { forward: 0.0, other: 0.10 }` (forward = progress ≥ 6 m with blocked === 0). Treat the carrier
  as pressured if the nearest opponent's ETA to him is < 0.8 s, not only when within 2.5 m.
- **CROSS plan** (new `PLAN.CROSS = 10`): only in the wide channel (x′ ≥ 6, |z′| ≥ 6.5).
  value = 0.30 + 0.30·boxThreat + 0.15·[x′ ≥ 13] + 0.15·[pressured] − 0.25·[no BOX runner within 6 m of a zone]
  − 0.20·[opponent within 1.5 m in the front ±45° cone] + noise.
  boxThreat = max over BOX runners of clamp(free/3, 0, 1)·clamp((distance from opp GK − 1.5)/3, 0, 1), using each runner's
  run target. Execution: `cmd.passTo = runner`, stick toward the zone, press A for passHoldTicks + 1..3 (the sim makes it a
  cross by §3.3). Cut-backs to the EDGE runner are ordinary ground passes (get the ASSIST bonus).
  Data `ai.utility.cross = { base: 0.30, threat: 0.30, deep: 0.15, deepX: 13, pressure: 0.15, noRunner: -0.25, blocked: -0.20 }`.
- **Dribble**: target by slot — DF: x′ ≤ 2, dribble value −0.25 beyond x′ 2 (pass instead); MF: (x′ 12, z′ 0); FW: the
  half-space (x′ 17, z′ ±4); a wide FW in the final third heads for the byline zone (x′ 17, |z′| 8), not the corner flag.
  Corner penalty −0.3 for x′ > 17 and |z′| > 6. `lobFits` LOB_MAX_X 12 stays for lobs; crosses are the box delivery.
- **Long shots**: for 12 ≤ d ≤ 22, open goal ≥ 0.6 and shot stat ≥ 7, shot threshold 0.38 and value +0.08. Target share of
  normal shots from ≥ 12 m: 12–35% (5.2% today).
- **AI aim error with distance** (actions.js shotError, AI-controlled only): sd × (1 + 0.04·max(0, d − 10)).
- **Stuck guards**: `p.ai.holdT` ticks with the ball; > 240 with an opponent within 4 m, or > 120 in a corner → dribble value
  −1 (forces pass/cross/clear).

### 5.4 Defence (team.js analyzeDefend / assignMarks / analyzeLoose)

1. **Presser**: claim rank 1 (as now) → PRESS. Second presser only on hard/legend AND in a trap situation (carrier within
   4 m of the touchline, or in our third with ≥ 2 teammates goal-side). `difficulty.pressers` now means "max pressers in
   a trap". Approach "show outside": target = carrier + goal-side unit·1.5 m rotated 20° toward the centre; contain
   distance 1.8–2.6 m; lunge/poke rules as now.
2. **Cover**: next rank (DF preferred if within +6 ticks): on the carrier→goal line 4–6 m behind the presser, shifted 35%
   toward the centre (inside cover), x′ ≤ carrier x′ − 3.
3. **LAST / box guard**: when ball x′ < −8 and nobody is assigned inside the box (x′ < −15, |z′| < 6), the deepest
   remaining outfielder becomes LAST: x′ = clamp(ball x′ − 4, −17, −15.5), z′ = 0.4·ball z′, goal-side of the most dangerous
   opponent in the box if any.
4. **MARK by danger** (replaces greedy nearest pairs): danger(o) = 1.2·clamp((10 − o.x′)/30, 0, 1)
   + 0.6·clamp(1 − |o.z′|/14, 0, 1) + 0.4·[o in our box] − 0.5·[o within 4 m of the carrier (cover handles it)].
   Highest danger first, nearest free marker; keep the current pair unless the new pair is > 3 m cheaper (refresh 12 ticks).
   Mark point = o + goal-side·markDist + 0.20·(ball − o) clamped to 3 m (was 0.30 / 5 m). DF x′ ≤ min(2, ball x′ + 1).
   Marks deep in the opponent half (o.x′ > 10) → defend shape (as now).
5. **Swarm cap**: besides PRESS and COVER, no defender target may be within 5 m of the ball; push such targets radially out
   to 5 m (goal-side). LAST is exempt inside the box.
6. **Separation**: two non-press defenders with targets < 3 m apart → move the later one 1.5 m perpendicular.
7. **Loose ball**: one CHASE (+ RECEIVE for our pass). SECOND: if the loose ball is in our third and the opponent's ETA is
   lower, the second-best takes the goal-side cover point (no second chaser). Others: attack shape if bestT + 6 < oppT,
   else defend shape + marks.
8. **Cross defence**: opponent `b.pass.kind === 'cross'` in flight → arrival point A = (b.pass.tx, tz) or predicted.
   The outfielder with the earliest ETA to A (within 6 m) becomes AIR: go to A and header-clear (tryAerial: press A with the
   stick upfield/outward → §3.7). Markers step 0.8 m toward A while staying goal-side of their runners. GK §5.7.
Data `ai.defend`: `slideRange: 3.4, slideMin: 1.8, slideArc: 0.5236, slideMinSpeed: 2.5, slideBehindDot: 0.3,
bargeRange: 1.8, bargeLateral: 0.5, bargeAlong: 0.8, bargeVelAngle: 0.6109, bargeMinSpeed: 4.5, coverDist: [4, 6],
coverInside: 0.35, markBallShift: 0.2, markPullMax: 3, dfMaxX: 2, lastX: [-17, -15.5], lastTriggerX: -8, swarmCap: 2,
swarmRadius: 5, separation: 3.0, showOutside: 0.349, contain: [1.8, 2.6], airRadius: 6`.

### 5.5 Movement intensity (util.steer + role sprint distances)

`steer(p, tx, tz, arrive, sprintFar, walkInside = 1.6)`: walk (stick 0.5) inside walkInside, run up to sprintFar, sprint
beyond (if stamina allows). Role values: FORM walkInside 3 / sprintFar 9; SUPPORT 2 / 6; COVER, MARK 2 / 7 (sprint
regardless when the player is > 8 m goal-side-behind after a turnover = recovery run); PRESS sprint beyond 3 m; CHASE 1.5;
BOX runners sprint once triggered; LAST 2 / 7. Target: sprint share 12–22% (28.8% today), standing+walking ≥ 35%.

### 5.6 AI tackling (field.js defend) — natural, from the front or side

- **Slide** only if: distance 1.8–3.4 m, own speed ≥ 2.5 m/s (standing defenders jockey/poke instead), approach angle to
  the predicted ball ≤ 30°, and not from behind: dot(carrier facing, slide direction) ≤ 0.3. The sim auto-aim (§4.2) then
  helps it reach the ball. Keep the tackleChance × TACKLE_SCALE roll (raise TACKLE_SCALE 0.14 → up to 0.2 only if
  knockdowns drop below 4/min).
- **Shoulder charge** only alongside: carrier within 1.8 m, both speeds ≥ 4.5 m/s, angle between the two velocities
  ≤ 35°, lateral offset ≥ 0.5 m and along offset ≤ 0.8 m. Press with `cmd.sprint = true` + A. Never into the back.
- From behind: no slide/barge; keep chasing to get goal-side, poke when the ball is exposed.
- Strikes at the carrier stay rare (STRIKE_SCALE). Keep GDD 11.5: no fights > 6 m from the ball; also cancel a started
  windup when the ball has moved > 6.5 m away (fixes 3.6 hits/match far from the ball).

### 5.7 Goalkeeper (gk.js)

- Positioning: unchanged (already excellent: 4.4° mean angle error).
- **Claim crosses**: opponent cross in flight → first predicted point inside our area with 0.4 ≤ y ≤ 2.6 and within
  4.5 m of the goal line and 3 m of the GK; if GK ETA (+ reaction) + 4 ≤ ball ticks to that point → steer there and
  `cmd.gk = { act: 'dive', y, z }` when within 1.5 m / 12 ticks (keeperCapture catches or parries). Otherwise take the
  near-post side of the arc. (`ai.gk = { claimLine: 4.5, claimRadius: 3.0, claimMargin: 4 }`.)
- **Sweeper**: an opponent through ball into space within 12 m of goal and GK ETA ≤ attacker ETA − 8 → come out to
  collect (inside the area).
- **Distribution**: throw only if the lane is clear (laneBlocked halfWidth 1.2) and no opponent within 4 m of the mate;
  prefer the OUTLET/wide option; punt to the most advanced open mate after 75 ticks.

### 5.8 The human's AI teammates

- Press promotion: if the human-controlled player is claim rank 1 but is > 5 m from the carrier or closes at < 1.5 m/s for
  30 ticks (`T.ai.humSlack`), the rank-2 AI teammate also gets PRESS (fixes "nobody presses if the human doesn't").
  When the human is engaged (≤ 3 m) no AI teammate doubles unless it is a trap situation.
- All attack roles (§5.2) apply when the human carries: SUPPORT and OUTLET offer lanes, BOX runners attack the human's
  crosses (key for request 2).
- Ally difficulty stays 'normal' (GDD 11.6).

### 5.9 Anti-absurd guards (hard rules)

1. No normal shot with x′ < 2; no shot > 24 m.
2. Clearances always upfield; in our box with |z| < 6 aim toward the nearer touchline at 35°.
3. Own-goal guard for AI-controlled kicks only (pass, clear, header): if the kick ray crosses our goal line between the
   posts within 25 m, rotate toward the nearer touchline until it misses the post by 2 m. Human kicks untouched.
4. Back pass in our own third only to a receiver with no opponent within 4 m.
5. Carrier stuck guards (§5.3). Idle guard: an off-ball AI player not moving and > 10 m from his target for 3 s re-steers.
6. Only one CHASE per team for a loose ball (+ SECOND as cover).
7. DF never past x′ 4 in attack (OUTLET) and x′ 2 in defence unless he is the presser.

### 5.10 Difficulty

Difficulty changes reaction, decision noise, tackle chance, mark distance, aim error — not the number of chasers.
Legend must not swarm more than easy: defending ball-chasers legend ≤ 0.7 and ≤ easy + 0.25 (1.21 vs 0.46 today).

### 5.11 Performance plan

Per team per tick: analyze once (as now). Refresh support points every 15 ticks, box assignments when the trigger flips or
every 15 ticks, marks every 12 ticks, danger scores with the marks. Cross value only when the carrier is in the channel.
Cache nearestOpp per player per tick in a module scratch array (per-tick only). Profile after S5; average ≤ 10 µs.

---

## 6. Tests

### 6.1 New suite `controls` (tools/simtest/controls.mjs, wired into tools/simtest.mjs SUITES; in `all`, not in the default set)

Deterministic scenario tests with debugScenario + scripted inputs, all from §2.10, §3.8, §4.5:
C-SW-1…6, C-PA-1…3, C-CR-1…3, C-TK-1…6. Each prints the measured value and the threshold; FAIL below threshold.

### 6.2 New suite `realism` (tools/simtest/realism.mjs; reuse realism_probe.mjs collectors; in `all`)

Default 16 matches (`--matches` applies), 120 s halves, rotating teams × pitches × the probe's 8 difficulty pairs, sample
every 6 ticks, ~7 s. Gate metrics FAIL outside the band; watch metrics WARN.

| id | metric | now (probe32) | gate |
|---|---|---|---|
| R1 | samples with ≥ 6 outfielders within 5 m of the ball | 13.3% | ≤ 6% |
| R2 | defending: ≥ 3 of 4 outfielders within 5 m of the ball | 38.6% | ≤ 22% |
| R3 | defending width mean (m) | 7.3 | 9–15 |
| R4 | attacking width mean (m) | 11.65 | 15–22 |
| R5 | SUPPORT-role distance to carrier p50 (m) | 3.0 | 6–11 |
| R6 | possession time with a teammate within 3 m of the carrier | 49.6% | ≤ 25% |
| R7 | open pass options 4–20 m: mean / share with none | 0.80 / 41.3% | ≥ 1.3 / ≤ 25% |
| R8 | rest defence: outfielders > 5 m behind the ball, mean / none | 0.54 / 57.2% | ≥ 1.0 / ≤ 25% |
| R9 | DF in the attacking third (possession time) | 18.6% | ≤ 8% |
| R10 | attackers in box with the ball wide in the attacking third: mean / none | 0.37 / 66.4% | ≥ 1.2 / ≤ 25% |
| R11 | lofted crosses per match (both teams) | 0 (1.16 ground) | 3–12 |
| R12 | shots within 90 ticks after a lofted cross / crosses | n/a | ≥ 15% |
| R13 | header + volley + overhead shots per match | 2.5 | ≥ 3.0 |
| R14 | opp ball in our third, no outfielder in our box | 32.5% | ≤ 10% |
| R15 | opp ball in our half, no outfielder nearer our goal than the ball | 20.5% | ≤ 8% |
| R16 | opponents in our half > 4 m from every defender | 45.6% | ≤ 32% |
| R17 | slides on the carrier from behind | 57% | ≤ 25% |
| R18 | barges on the carrier from behind | 95% | ≤ 20% |
| R19 | sprinting share of player time | 28.8% | 12–22% |
| R20 | own goals per match / parries toward own goal line | 0.59 / 45.9% | ≤ 0.15 / ≤ 5% |
| R21 | carrier stuck in a corner 2 s, per match | 3.22 | ≤ 1.0 |
| R22 | one carrier holding > 6 s, per match | 4.97 | ≤ 2.0 |
| R23 | player > 12 m from his target for 3 s (not press/chase/carry), per match | 26.1 | ≤ 12 (measure vs the new targets) |
| R24 | player standing 3 s far from target and ball, per match | 3.22 | ≤ 1.0 |
| R25 | normal shots from own half / AI passes to nobody / AI kicks at own goal mouth from own third | 0 / 0.06 / 0.13 | 0 / ≤ 0.1 / ≤ 0.05 |
| R26 | strikes/barges/slides landing > 6.5 m from the ball, per match | 3.59 | ≤ 1.5 |
| R27 | defending ball-chasers at legend | 1.21 | ≤ 0.7 and ≤ easy + 0.25 |

Watch (WARN): W1 passes made with no opponent within 2.5 m ≥ 22% (10%); W2 passes per possession chain ≥ 1.4 and
zero-pass chains ≤ 42% (1.00 / 49.8%); W3 passes < 6 m ≤ 30% (42.4%); W4 normal shots from ≥ 12 m 12–35% (5.2%);
W5 normal shots on target 55–85% (91.7%); W6 GK angle error mean ≤ 6° (4.4°, regression guard).

`matches` keeps BALANCE.match.targets unchanged. Expected tension: better passing pushes passCompletion toward 0.80 and
possession changes toward 8/min; tune with AI passError/pressing, never by bringing back swarming. Fewer tackles from
behind may cut knockdowns below 4/min; compensate with front/side tackle frequency or near-ball brawl, never from behind.

### 6.3 Commands

```
node tools/simtest.mjs all
node tools/simtest.mjs controls realism --matches 16
node tools/simtest.mjs perf --profile
node tools/simtest/specials_proof.mjs
node tools/simtest/modes_proof.mjs
node tools/simtest/realism_probe.mjs --matches 32 --json .work/realism/after.json --snaps .work/realism/after_snaps --snap-matches 3 --png
node tools/check.mjs --require M3
node tools/shot.mjs --q 'auto=match&human=1&autoswitch=assist&seed=3&ffwd=40'
```

---

## 7. Requests to other teams (openIssues)

1. text.js (settings): `'set.autoSwitch': '선수 전환'`, `'set.autoSwitch.off': '수동'`, `'set.autoSwitch.assist': '반자동'`,
   `'set.autoSwitch.always': '자동'`; optional descriptions `'set.autoSwitch.off.desc': '전환 버튼으로만 선수를 바꿉니다'`,
   `'set.autoSwitch.assist.desc': '공을 잡거나 패스를 받을 때, 수비 때는 공 가진 상대 곁의 동료로 바꿔 줍니다'`,
   `'set.autoSwitch.always.desc': '공에 가장 먼저 닿는 선수로 늘 바꿉니다'`. Stored values stay off/assist/always.
2. text.js (help): `'help.a': '패스 / 타격 (길게: 로빙·스루, 측면에서 크로스 · Shift+J: 어깨치기)'`,
   `'help.b': '슛 / 슬라이딩 태클 (길게 누르면 힘을 모은다)'`, `'help.switch': '선수 바꾸기 (공에 가장 먼저 닿는 동료부터)'`,
   append to `'help.tip'`: `' 측면에서 J 를 길게 누르면 골문 앞으로 크로스, 공이 날아오는 동안 K 를 누르면 헤딩·발리 슛.'`;
   touch help: `'터치: 스틱을 끝까지 민 채 A = 어깨치기'`. Practice tackle drill desc can say `'K: 슬라이딩 태클, Shift+J: 어깨치기'`.
3. enums.js + schema + text (optional): HINT_A `'cross'` with `'hint.cross': '크로스'` — the sim would then show it in the
   wide channel; until then the sim keeps `'pass'`.
4. gfx-chars: slide animation can key on `act.phase` ('windup' | 'slide' | 'down' | 'rise'); a cross is kick `sub 'lob'`
   with `act.cross === true` (could use a whipped-cross clip); barge dash is shorter from standstill.
5. HUD: show the cross target (`b.pass.kind === 'cross'`, `b.pass.tx/tz`, `b.pass.arrive`) and the aerial ring for the
   armed receiver; optional next-switch preview from `teams[t].swBest`; `switchPlayer.why` is available.
6. audio/fx: pass event kind `'cross'` should be treated like `'lob'`.
7. modes/practice: practice mode keeps the legacy assist switching (owner + pass receiver only); if free practice should use
   the new semi-auto, tell sim-ai and we add an explicit cfg flag.
8. Docs (verify step): see §8.

## 8. Doc deltas for the verify step

GDD 4/17.3 controls (Shift+J barge, touch full-tilt A), 6.4 (receiver scoring, space pass, cross kind, lob clearance
angle 30–55°), 6.7 (cross arm, 'ok' grade, aerial duel, header clearance by stick), 7.4 (barge without speed threshold,
slide auto-aim/turn-in/lunge/phases), 10.3 unchanged text but now true, 10.x GK cross claim/sweeper, 11.1–11.5 (phase
shapes, roles OUTLET/BOX/LAST/AIR/SECOND, decision terms, cross plan, press/cover/mark/box/swarm cap, tackling rules),
16.3 (수동/반자동/자동 semantics). ARCHITECTURE 5.2 (slide act.phase, kick act.cross), 8.1 (autoSwitch aliases),
9.x (pass kind 'cross' + tx/tz, switchPlayer.why, swing.aimed), 12.6/8.1 input notes, 16 (controls + realism suites).

## 9. Risks

| Risk | Mitigation |
|---|---|
| matches targets drift (completion > 0.80, possession changes < 8, knockdowns < 4, goals < 4 after own-goal fix) | tune AI passError, tackle frequency (front/side), cross conversion; re-run 40 matches after each S5 sub-step |
| thinkAI over budget | refresh cadences in §5.11; profile after each role change |
| Practice drills break | semiLegacy in practice; barge old rule kept; arm only for real crosses; run modes_proof after S2/S3/S4 |
| Determinism | no Math.random, rng.sim only in sim (cross error, duel), rng.ai in AI (box jitter); state in match only; run equiv/determinism |
| Gfx unknown subs | no new sub values (enums frozen); new info only in act fields |
