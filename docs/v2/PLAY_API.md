# PLAY 규약 — 놀이 규칙과 움직임 (`src/v2/play/`)

2026-11-18 (3차) · 담당 PLAY · 공개 면은 `src/v2/play/index.js` 하나 · 검사 `node tools/v2/play_rules_test.mjs` · `node tools/v2/play_motion_check.mjs` · `node tools/v2/play_alloc.mjs` · 보기 `tools/v2/play_view.html`

**바뀐 것**
- 2026-12-24 (IRON-RULES · 브란 편) **검은 쇠와 달아오른 쇠 · 여섯 형제와 보내 주기 · 사슬 대장장이 · 움직이는 것들 — §21.** 새 파일 `iron.js` · `forge.js` · `movers.js`, 종류표의 새 응답 `armor` · `onWall` · `onFall` · `onHurt` · `tick`, `sim.setReliefs` · `setCallLevel` · `setWhen` · `toPost` · `setHeat`. 새 종류와 목록이 없는 지역의 규칙은 예전과 비트까지 같다.
- 2026-12-23 (LANTERN · 2장) **등불의 규칙이 들어왔다 — §16.** 부른 등불이 초 · 거울 · 가시를 켜고, 바람이 초를 끄고, 멈춘 사람들이 짧은 종소리에 풀린다. 새 적 둘(유령 수녀 · 거울 시녀)과 세워만 둔 엘제베트, 한 무리가 나뉘어 오는 규칙, `sim.setGrowth` · `sim.callTarget` · `setCaller(id, 단계)`. 새 목록이 없는 지역에서는 규칙이 예전과 비트까지 같다(`play_seedrun.mjs`).
- 2026-12-22 (MASH) **구르기와 공격을 함께 연타하면 훑기의 연속이 아니라 연타가 이어진다 — §1.1.** 첫 「구르며 공격」은 예전 그대로 구르기 끝의 훑기, 그 뒤 `TUNE.rollChain` 1.2초 안의 다음 것은 적이 닿는 거리에 있으면 연타의 둘째 · 셋째 타다: 두 단추를 같이 눌렀으면 `rollIn` 0.05초에(몸을 숙이며 들어가 친다), 구르다 눌렀으면 `rollUp` 80 % 에서(다시 일어선 때 — 구르는 몸이 거꾸로인 동안에는 나오지 않고, 그때까지는 구르기의 무적이 그대로다). 남은 무적은 타가 나오는 때 끝난다. 판정 구간 안에서 두 단추를 같이 누르면 구르기만 나가고 공격은 버려지던 것도 고쳤다(구르기가 시작될 때 공격을 이어받는다). 새 도구 `node tools/v2/play_presses.mjs`: 「하는 중 × 누름」 표(0.15초 이내로 이른 눌림을 잃은 칸 0) · 연타의 피해(10초, 보통 연타의 68–73 % → **86–105 %**, 훑기 14번 → 5번, 맞지 않는 시간 53 → 21–37 %). 기술 하나하나의 숫자는 그대로다. 규칙 검사 +4.
- 2026-12-22 (WHIP3 · H1, APK 15 의 남은 흠 「공중에서 되돌려 놓기」) **두 물건 사이 모서리 위를 지나던 영웅을 뛴 자리로 되돌리지 않는다 — §14.** 곧게 나갈 네 자리가 모두 막혔을 때 `collide.js wayOutS`(새 함수)가 둘째 물건 너머의 가장 가까운 설 자리(120 px 안)를 찾고, `sim.js _wayOut` 이 여느 밀어내기와 같은 걸음(틱에 6 px)으로 그리 옮긴다. 새 도구 `node tools/v2/play_putback.mjs`: 157,193번의 뜀에서 공중 되돌림 40 → **0**. 규칙 검사 +2.
- 2026-11-29 밤 (WHIP3 · W4 · W5) **스틱을 밀고 누른 구르기는 구르기다 · 공격과 점프를 한 틱에 누르면 공격만 — §1.1.** 구르기 눌림은 누른 순간의 스틱 방향을 기억한다(`hero.bufDX · bufDZ`). 판정 구간 안 · 구른 직후의 쉼 0.13초에 스틱을 튕기며 톡 누른 구르기가 스틱이 돌아온 틱에 「막기」로 바뀌던 것을 고쳤다: 구를 수 있게 되는 첫 틱에 **단추가 아직 눌려 있으면 막기(예전 그대로 — 같은 틱 · 같은 튕겨내기 창), 떼어져 있으면 기억한 방향으로 구른다.** 공격 + 점프를 같은 틱에 누르면 그 점프 눌림은 그 틱에 버린다(지금까지도 점프는 나가지 않았다 — 두 숫자의 우연이던 것을 규칙으로). 새 도구 `node tools/v2/whip_rollpress.mjs`, 규칙 검사 +5.
- 2026-11-29 밤 (WHIP3 · H2, APK 15 의 남은 흠 「`carryS` 가 할당한다」) **속에 있지 않은 몸은 밀어내기 규칙에 아무것도 치르지 않는다 — §12.** `collide.js insideS`(새로 내보냄) · `_carry` 의 이른 되돌아감 · `moveXZs` 고리 밖으로 뺀 덧셈. 규칙의 결과는 비트 단위로 같다(§12 의 증명 넷).
- 2026-11-29 밤 (WHIP3 · W2) **더하기만: `sim.strikePreview(out)` — §11.** 채찍이 옆에 선 적 쪽으로 미리 돌아가도록, 돌고 있는 기술이 지금 판정을 열면 누가 맞는지를 묻는 함수 하나와 방금 돈 틱의 dt 를 담는 칸 `sim.ldt`. 누가 언제 얼마나 맞는지는 한 줄도 바뀌지 않았다(`whipverify_same` — 아래 W1a 의 표).
- 2026-11-29 밤 (WHIP3 · 계획 `docs/v2/plans/plan_whip3.md` W1a) **던진 채찍은 끊기지 않는다 — §1.1.** 채찍 걸기의 무적은 이제 **던지는 첫 틱부터**다(`sim.js _skillGo` 한 줄: `h.ifr = max(h.ifr, hookThrow + hookDur)`; 전에는 걸리는 순간부터 — 그 사이 0.16초에 맞으면 채찍을 던지다 말고 쓰러졌다). 걸린 뒤의 무적 · 날아가는 길 · 내려서는 자리 · `hook` 사건의 순서(`throw` → `latch` → `land`)는 그대로이고, 내려선 뒤에 남는 무적도 없다(0.0002초). **맞기 전에 누른 솜씨 눌림은 여전히 그 타격에 버려진다**(타격을 건너 나가는 눌림은 없다). 공중에서 거는 것(W1b)은 넣지 않았다 — 소유자 결정 뒤. 잰 값(`node tools/v2/whip_hookpress.mjs`, 무덤지기가 치는 곁의 고리 아래 1,000번씩, 두 가지 누름 섞음): 걸림 lane 94.6 → **98.8 %** · page 97.2 → **99.1 %**, 「던지다 맞아 끊김」 46 · 20 → **0 · 0**; 남은 12 · 9번은 모두 「던지기 전에 맞음」. 도구는 던짐 · 걸림 · 내려섬을 따로 세고 잃은 눌림마다 까닭을 적는다(걸림 95 % 아래거나 끊긴 던지기가 하나라도 있으면 exit 1). 규칙 검사 +2 (`play_rules_test` WHIP3: 던지는 열 틱 각각의 끝에 온 타격이 하나도 안 닿고 10번 모두 걸려 내려선다 · 타격 전에 누른 눌림은 버려진다). 장면: 채찍을 던지고 타는 동안에는 몸이 깜박이지 않는다(`game/index.js _sync` 한 조건 — 무적 깜박임이 던질 때부터 켜지면 맞은 것처럼 읽힌다).
- 2026-11-29 17:00 (본 세션 · HOPFIX-VERIFY 의 발견: "점프 바로 뒤에 구르기를 누르면 274 px 까지 뜬다 — 계단 머리(134)와 종탑 한 층 위(136)에 올라선다. 시작 커밋에도 있던 것") **공중의 구르기는 올려 주지 않는다.** `sim.js` 한 줄: 구르는 동안의 가벼운 낙하(중력의 1/4)는 **내려가는 동안에만**(`vy <= 0`) — 아직 올라가는 중이면 점프와 같은 무게다. 그래서 점프 + 구르기의 꼭대기는 점프의 꼭대기와 같고(「뛰어서 못 오르는 높이」는 구르기를 섞어도 못 오른다), 꼭대기를 지난 뒤 · 턱에서 굴러 나갈 때의 뜨는 느낌은 그대로다. 규칙 검사 +2 (`play_rules_test` AIRROLL), 재는 도구 `/tmp/claude-0/v2/hopfixverify/tools/hfv_air.mjs`.
- 2026-11-29 16:35 (HOPFIX-VERIFY · 검증: "구덩이 가장자리에서 천천히 내려서면 값을 치르지 않고 제자리로 돌아온다 — 납골당의 구덩이 가장자리 17 + 46 자리 모두") **구덩이로 떨어지는 몸은 구덩이 규칙이 데려간다 (§14).** 발밑에 구덩이 선(`TUNE.pitY`) 위의 땅이 없는 공중의 영웅은, 나갈 자리가 없어도 안전한 자리로 되돌리지 않는다 — 떨어져서 `pitDmg` 를 치른다(출시된 모든 판과 같다). 고치기 전에는 떠난 바닥의 옆면에 몸이 걸친 채 한 턱만큼 가라앉으면 「자리 없음」이 되어 곧바로, 값 없이, 스틱을 미는 동안 되풀이해(150틱에 11번까지) 되돌려졌다: 느린 걸음 · 가장자리를 따라 걷기 · 짧은 뜀 0 / 63 자리가 값을 치렀다(옛 규칙 63 / 63; 끝까지 민 걸음 · 구르기는 그대로였다). 바뀐 것은 `sim.js _carry` 의 한 줄. `play_rules_test` 189 → 193.
- 2026-11-29 15:00 (HOPFIX · 검증: "가볍게 뛰면 낮은 물건 속에 선다 — 구유 · 모루 · 장작 · 항아리, 60번에 10–30번") **몸은 단단한 것 속에 머물지 않는다 — §14.** 뛰거나 떨어져 발보다 낮은 단단한 것 속으로 내려온 몸(영웅 · 걷거나 떠다니는 적)은 들어맞는 가장 가까운 자리로 틱마다 6 px(한 틱에 8 px 를 넘지 않는다)씩 밀려 나온다 — 공중에서도, 땅에서도, 스틱을 그쪽으로 밀고 있어도. 내보내는 이름은 그대로이고 더해진 것: `collide.js` 의 `carryS · fitsS · opensS · freeSpotS · CARRY`, `sim.carryN · sim.carryMax`(도구용), 사건 `unstuck(body, 'safe'｜'near')`(바로 나갈 자리가 없을 때만). **바뀐 것 하나: `moveXZ` 는 이미 상자 속에 든 몸을 더는 한 틱에 면 밖으로 튕겨 내지 않는다**(예전에는 면에서 반지름 안쪽에 있던 몸이 그쪽으로 움직이면 최대 28 px 를 한 번에 되돌렸다 — 그 자리가 다른 상자 속이어도). 밖에서 오는 몸을 면에서 세우는 것은 한 글자도 바뀌지 않았다(검사: 무작위 21,960 걸음이 옛 함수와 같다 · 벽과 모서리 걷기 260틱이 옛 규칙과 틱마다 같은 자리). 오를 수 있는 곳은 그대로다(윗면을 걷는 면으로 만들지 않았고 높이도 올리지 않았다). 평지 싸움의 숫자는 하나도 바뀌지 않았다(`whipverify_same` 12 씨앗 × 6,000틱: 모든 줄 0.0 %).
- 2026-11-19 저녁 (JUMPFIX · 검증: "연타를 잇는 눌림 뒤에 누른 점프가 36번에 19번 아무 일도 하지 않는다") **점프는 구르기와 같은 이동 눌림이다 — 가장 새 이동 눌림이 이긴다 (§1.1).** 다음 타가 들려 있는 동안 누른 점프는 구르기와 똑같이 그 타의 자리를 차지하고, 뛸 수 있는 첫 틱에 나간다(APK 12 · 13 의 규칙 그대로). 솜씨 눌림은 WHIP2 그대로다 — 들려 있는 타를 지우지 못하고, 들고 있다가 그 타의 판정 뒤에 나간다. 바뀐 것은 `sim.js _hero` 의 조건 하나(`keepQ` 에 `!pJump`)뿐: 새 기억 시간도 `TUNE` 숫자도 없고, 점프가 기술을 `cancel` 전에 끊지도 않는다. 잰 값: 공격 · 공격 · 1–12틱 뒤 점프 36가지에서 점프 17 → **33** 번(6f77240 과 가지마다 같다; 남은 3 은 둘째 타가 이미 시작된 다음 틱에 누른 것 — 둘째 타는 14틱째부터 끊을 수 있고 눌림은 11틱을 산다) · 마구 누르기(12판 × 6,000틱) 점프 235 → **265** · 내려베기 151 → **169** · 셋째 타 119 → 106 · 고리 아래 걸기 986 / 1,000 그대로. §1.1 의 마구 누르기 표에서 "첫 판" 칸을 바로잡았다(재는 도구가 기억이 있는 규칙에도 점프를 0.12초 눌러 주어 375 로 읽혔다 — 그 장면이 실제로 주는 한 번 눌림으로는 265). `play_rules_test` 168 → 170.
- 2026-11-19 (WHIP · 주인: "경쾌한 움직임", 검증: "솜씨 단추가 가끔 아무 일도 하지 않는다") **입력 기억(input buffer) — §1.1, 구르기 무적 0.26 → 0.34초 — §4.1.** 공격 · 구르기 · 점프 · 솜씨의 눌림을 `TUNE.bufT`(0.19 = 누른 틱 + 11틱) 동안 들고 있다가 영웅이 그 일을 할 수 있는 첫 틱에 쓴다. 가장 새 눌림이 이기고(다른 단추의 묵은 눌림은 잊는다), 같은 틱의 눌림은 솜씨 > 구르기 > 공격 > 점프, 쓴 눌림은 다시 쓰지 않는다. 종은 그대로(CHAPTER). 바뀐 끊기 규칙은 하나: **모으는 중(공격을 누르고 있는 동안)의 솜씨 눌림은 모으기를 풀고 나간다**(예전에는 삼켜졌다). 맞아서 밀리는 동안의 눌림도 마지막 0.18초 것은 풀리는 틱에 나간다(예전: 모두 버림). 셋째 타 · 훑기 · 휘감기 · 내려베기가 끝나기 전에 누른 공격은 그 기술이 끝나는 틱에 새 연타로 나간다(예전: 버림). 점프는 이제 장면이 "눌린 틱"만 준다(예전: 셸의 0.12초 기억). 새 영웅 칸 `bufD · bufJ · bufS`(공격은 `queued`), 새 함수 `sim.dropPresses()`(장면이 영웅을 붙드는 동안 부른다). 재는 도구 `node tools/v2/whip_press.mjs`(규칙의 전 · 후 + 패드의 포인터 처리기로 게임 시간에), `play_rules_test` 145 → 159.
- 2026-11-19 02:30 (CHAPTER · 1장 점검의 막힘 4 · 6과 「말하는 사람을 때린다」) 더하기만 했다. **`sim.hold`**(장면이 이야기가 영웅을 붙드는 동안 켠다 — 대화 · 카메라 컷 · 건넘): 적은 기다린다 — 예고 중이던 공격을 거두고(`_cancelAttack`), 새 공격 · 탄을 시작하지 않고(`cd` 를 0.8초로 채워 둔다), 걷는 적은 150 px 안에서 멈추고 120 px 안이면 물러선다(나는 것은 맴돌고, 보스는 제자리에서 떠 있다 — 무릎 꿇음 · 달아남은 그대로 흐른다). 놓으면 0.8초 뒤부터 다시 싸운다(`Sim._wait`). **`hero.bellWait`**: 종이 쉬는 중 · 기술 · 점프 도중에 시작한 긴 누름을, 누르고 있는 동안 기억했다가 종이 준비되면(`bellOk`) 그때부터 길게 누른 것으로 친다(전에는 누르고 있는 내내 무시됐다 — 무릎 꿇은 여왕 앞에서 260틱). 떼면 잊는다(뒤늦게 울리지 않는다). **보스의 달아남**: 장면이 붙든 동안(`e.fleeHold`)에는 `alpha` 가 0 까지 내려간다(전에는 0.12 에서 멈췄다) — 장면이 그 밤에 없는 것으로 다룬다(ENGINE_API §12.4). 검사: `node tools/v2/chapter_reach.mjs`(적 다섯 종의 기다림 · 종 누름 둘).
- 2026-11-18 17:20 (BREAK · 주인: "항아리 같은것들은 쨍그랑 소리와 함께 깨지고 랜덤으로 아이템, 돈 등이 나오면") **더하기만 했다 — §13.** 새 파일 `src/v2/play/breakables.js`. 세계의 `W.breakables` → `sim.breakables[]`(멀쩡할 때는 단단한 상자) · `sim.pickups[]`(40칸 풀) · `sim.brkLive` · `sim.pickN`. 영웅의 모든 판정 모양(연타 1·2·3 · 훑기 · 모아 휘감기 · 내려베기와 그 착지 원)이 한 번에 깬다. **구르기는 도기(jar · pot · urn)만 깨고 속도를 잃지 않는다**(나무 상자 · 술통은 구르기를 막는다). 적 · 적의 탄은 깨지 못한다. 새 사건 `break` · `drop` · `pickup` · `pickupLand`, 새 영웅 칸 `hero.coins`, 새 함수 `sim.seedDrops(seed)` · `sim.breakAt(x, z, r, by)`. 내보내는 이름: `BREAK_KINDS` · `DROP_TABLE` · `PICK` · `WHAT` · `seedBreak` · `breakOne` · `breakSilent` · `spawnPickup`. `sim.js` 에 고친 자리는 여덟 줄(`BREAK` 로 찾는다). `play_rules_test` 113 → 145.
- 2026-11-18 11:55 (SPEED-FIRE · 주인: "움직임이 느린 느낌") 숫자만 바뀌었다 — 이름 · 모양 · 규칙은 그대로. `tune.js`: 달리기 275 · 208 → **410 · 310** · accel 20 → 28 · airAccel 9 → 12 · turnRate/pivotRate 14.8 → **17.4**(한 프레임 17° 아래 — 툭 꺾이지 않는 한계) · turnEase 30 → 36 · brake 18 → 26 · walkBelow 120 → 150(1.25배만: 걷기 보폭이 짧아 더 올리면 종종걸음) · 구르기 0.46초/150/쉼 0.62 → **0.35초/175/0.48**(무적 0.3 → 0.26, 훑기 받기 0.26 → 0.24) · 점프 720/2300 → 822/3000(높이 113 그대로, 공중 0.62 → 0.53초) · landT 0.12 → 0.1 · 모으기 0.3/0.55 → 0.25/0.44 · 새 `stopSkidT` 0.25(미끄러져 서는 그림 길이, 예전 0.3 고정) · 새 `enemyPace` 1.2(적의 걷기 빠르기 배수 — `KINDS[k].speed` 는 곱한 값, 표의 숫자는 `speed0`; 예고 windup 은 그대로). `moves.js`: 규칙 시간(dur · hit · cancel · free · step · recover)을 모두 0.78배(1.28배 빠름), 클립 초(strike · lead · tail)는 그대로 → 같은 클립을 빨리 튼다(판정은 여전히 칼이 지나는 구간 위). 내려베기 fallV −520 → −600. 돌아서기 뒤 박차는 발 = 마지막으로 디딘 발의 반대(`hero.pivotG` · `hero.lastStep`; 예전엔 늘 오른발이라 발소리가 R R 로 겹칠 수 있었다). `motion.js`: 걷던 빠르기로 돌아서면 제자리걸음으로 도는 경계 150 고정 → `walkBelow + 30`(180). 시간표: `node tools/v2/speedfire_times.mjs`.
- 2026-11-18 02:15 (PLAY2-VERIFY · 검증하며 고친 작은 것 셋) 내보내는 이름 · 모양은 그대로다.
  - **뗀 종 단추가 뒤늦게 울리던 것**: 종과 솜씨를 같은 틱에 누르거나 모으는 도중에 종을 눌렀다 떼면, 그 동작이 끝난 뒤(0.5–0.7초 뒤) 메아리가 저절로 나갔다 → 다른 도구 · 모으기가 영웅을 쥔 동안 종을 떼면 그 누름을 잊는다(`sim.js _tools`).
  - **울음 탄의 예고 길이**: 탄은 775 px 까지 날아가는데 바닥의 길은 430 px 였다(여왕은 620 px 밖에서도 쏜다) → `Q_WAIL.mark.box.f1` 430 → 775.
  - `sim.update(dt)` 를 입력 없이 불렀을 때, 멈춤 중에 기억해 둔 점프가 있으면 얼린 빈 입력에 `jumpUsed` 를 적다가 죽었다 → 빈 입력에는 적지 않는다.
  - 새 영웅 칸 `hero.cutOn`(0｜1): 칼이 지금 베는 중인가(판정 0.04초 전 – 판정 끝 0.05초 뒤; 내려베기는 닿을 때까지). 장면이 칼 궤적 띠를 이 동안에만 그리라고 둔 값이다 — 지금 장면은 기술이 시작된 틱부터 띠를 그려서, 돌아서며 벨 때 몸이 도는 것까지 넓은 띠로 그려진다(requests.md "PLAY2-VERIFY").
  - 새 검사: `node tools/v2/play_verify_fuzz.mjs`(단추 둘씩 같은 틱 1,260 가지 · 뗀 뒤 0.5초 넘어 시작되는 동작이 없는가 · 낭떠러지 · 벽 · 보스 예고와 판정 모양 · 조종 둘 20판씩 · 3만 틱 마구잡이) · `node tools/v2/play_verify_touch.mjs`(본 게임 장면 `v2g` 에서 진짜 터치로 새 단추를 눌러 돌기 · 모든 기술 · 보스를 본다).
- 2026-11-18 01:50 (3차 이어서 · PLAY-2) 01:30 에 끊긴 작업을 이어받아 다시 확인하고 마무리했다. 내보내는 이름 · 모양은 그대로다.
  - **돌아서며 버티는 자세를 덜 젖힌다**(그림만): 미끄러지는 클립(`run_stop`)이 이미 20.7° 뒤로 젖어 있는데 달리기의 "세우기"(`runLeanFix`)가 남아 겹쳐서 넘어갈 듯 보였다 → 버티는 동안에는 세우기를 얹지 않고 윗몸을 `TUNE.pivotLean`(9°) 만큼 앞으로 당긴다. 골반–머리 선 −20.7° → −16.1° (`play_motion_check` 에 한 줄 더함 → 53).
  - **모으는 동안 윗몸을 웅크린다**(그림만): 모은 정도에 따라 `TUNE.chargeCoil`(12°) 까지 앞으로 숙였다가 놓으면 풀린다. 여전히 밋밋한 편이다(전용 동작이 없다).
  - 본 게임 장면(`v2g`) 안에서 규칙을 직접 몰아 본 것(`tools/v2/game_probe.mjs --q area=slice0 --js …`): 길게 눌러 휘감기(모음 1.0) · 종 메아리 · 반전(속도와 그림의 방향 차 최대 9.5°, 뒤로 간 틱 0) · 싸움(세 번 돌려 타격 9 · 11 · 10, 쓰러뜨림 3 · 3 · 3, 영웅 체력 78 · 79 · 100) — 페이지 오류 0 (도구의 마지막 화면 찍기만 30초를 넘겨 끝난다).
  - WHIP 구역의 요청(기술의 `weapon` 기본값을 `'whip'` 으로)은 **아직 바꾸지 않았다**: 장면이 아직 칼을 들고 있어 소리만 채찍이 된다. 규칙은 이 값을 읽지 않는다(훅에 넘기기만 한다) — 장면이 채찍을 꽂는 날 `moves.js` 의 `M()` 에서 한 낱말만 바꾸면 된다(requests.md "PLAY-2 (이어서)").
  - §12 의 숫자를 오늘 네 번 더 잰 값까지 넣어 넓혔다(돌릴 때마다 흔들린다).
- 2026-11-18 01:20 (3차 · PLAY-2) **내보내는 이름과 모양은 그대로이고, 더하기만 했다.** 알아 둘 것:
  - **돌기를 규칙이 한다.** `hero.dirX/dirZ` 는 이제 "몸이 보는 방향"이고 규칙이 빠르기를 묶어 돌린다(`TUNE.turnRate` 14.8 rad/초). **속도는 늘 그 방향으로만 난다** — 스틱을 반대로 꺾으면 멈추고(0.07초) → 제자리에서 돌아서고(`hero.anim === 'turn'`, 180° = 0.21초) → 새 쪽으로 박찬다. 옆 · 뒤로 미끄러지는 틱이 없다(§2.1). 장면의 회전 묶음(`TURN_RUN` 15)은 이 값보다 **작아지면 안 된다**. 스틱이 가리키는 쪽은 `hero.wishX/wishZ`.
  - 새 입력: `attackHeld`(길게 = 모아 휘감기) · `skill`(솜씨: 채찍 걸기 / 부름) · `bell` + `bellHeld`(종: 짧게 = 메아리, 길게 = 조종 / 장면의 건넘) — §10.
  - 새 영웅 칸(HUD 용): `reso · resoMax · charge · charging · callCd · callCdMax · bellCd · bellCdMax · bellCharge · bellOk · knellId · skillMode · hookId · whipOn · whipX/Y/Z · act · actT · pivot · wishX/wishZ` — §2.
  - 새 `hero.anim`: `turn charge echo ring call hook`. 새 기술 `MOVES.whip`.
  - **보스 밴시 여왕**이 싸운다(`KINDS.banshee_queen`, 체력 900, 공격 다섯, 2막, 비틀거림 눈금, 달아남, 무릎 꿇음 → 조종). HUD 값은 `sim.bossState()` — §7.
  - 적이 깨어나는 조건이 바뀌었다: 앞쪽 시야 300 px(술사 400 · 박쥐 360) · 등 뒤는 150 px · 벽 너머는 못 본다 · 곁의 한패가 같이 깬다. 지역이 `spawns[].sight · wake:'trigger' · face` 로 달리 정할 수 있다 — §3.
  - 구르기 단추를 톡 눌러 뗀 뒤 0.3초 안에 스틱을 밀어도 **구르지 않는다**(막는 중의 구르기는 단추를 누르고 있을 때만).
  - 공격의 내딛기: 가장 멀리 78 → **42 px**, 대상이 없을 때 26/30/34/44 → 20/22/26/36 px. 그동안 뒷발을 땅에 붙든다(그림, §2.1).
  - 장면을 위한 것: `sim.here`(늘 영웅이 선 구역) · `sim.freezeSection` · `sim.heal()` · `sim.respawnAt()` · `sim.caps` · `sim.setCaller()` · `sim.hookPoints` · `sim.lights` · `sim.knell()` · `sim.bossReturn()` — §11.
  - 틱마다 만드는 쓰레기: 규칙 4.7–5.7 KB → 0.3–1.2 KB(싸움) · 0.6 KB → 0.01–0.07 KB(달리기만). **0 은 아니다** — 재는 법과 남은 것은 §12.
  - `TUNE.accel` 16 → 20, `strideWalk` 80 → 74, `stopSkidAbove` 190 → 130, `lungeMax` 78 → 42. `KINDS.banshee_queen.hp` 600 → 900.
- 22:20 (2차) **알맹이를 PLAY 판으로 바꿨다.** `index.js` 가 이제 `src/v2/play/` 의 규칙과 움직임을 내보낸다(시범판 B 의 것이 아니다). 이름과 모양은 그대로: `Sim` · `TUNE` · `KINDS` · `driveHero` · `driveActor`. 더해진 것: `MOVES` · `kindOf` · `registerKind` · `placeActor` · `loadPlayClips` · `flatArena` …
  - `KINDS[kind].float`(숫자)는 **없다.** 떠 있는 높이는 규칙이 `e.y` 에 이미 넣는다(`e.gy` = 발밑 땅, `e.hover` = 뜬 높이). 장면이 `float` 를 더하던 줄은 0 이 더해져 그대로 맞는다. 뜨는 종류 표시는 `floats: true` · `fly: true`.
  - 옛 `sfx(name)` 으로는 장면이 아는 이름만 낸다: `dash jump land swing cast parry guard die slash slash_heavy` (`guard` = 막음 — 새 훅 `guard(…)` 도 같이 온다, §5).
  - 기술 한 줄에 `strength`(= `str`)가 있다 — 장면의 `mv.strength` 읽기가 그대로 맞는다.
- 15:20 첫 판 (이름과 모양)

## 0. 한눈에

```js
import { Sim, TUNE, KINDS, driveHero, driveActor, placeActor, kindOf } from '../play/index.js';

const sim = new Sim(W, hooks);          // W = 세계(상자 목록) · hooks = 사건을 받는 함수들 (§5)
sim.update(dt, inp);                    // 틱마다 (§1 입력)
driveHero(heroChar, sim.hero, dt, TUNE);                       // 영웅 상태 → heroChar.dx/dz + 클립
for (const e of sim.enemies) if (!e.dead) driveActor(charOf(e), e, dt);   // 적 상태 → 방향 + 클립
// 그리기: heroChar.place(h.x, h.y, h.z) · 적은 ch.place(e.x, e.y, e.z) (placeActor(ch, e) 도 같은 것). 박쥐의 숙임 · 유령의 기울임은 driveActor 가 골반 뼈에 넣는다
```

- **규칙은 화면을 모른다.** 좌표는 x 오른쪽 · z 화면 안쪽 · y 위, 단위는 논리 px (1 m = `UNIT` 58).
- **보는 방향은 규칙이 정하고 규칙이 돌린다**(`dirX`,`dirZ` 단위 벡터, 360°). 걷고 달릴 때 몸은 한 틱에 14.1° 까지 돌고(`TUNE.turnRate`) 속도는 늘 몸이 보는 쪽으로만 난다. 그림(`ch.dx`,`ch.dz`)은 그 방향을 그대로 따른다(4° 안). 공격 · 구르기 · 막기는 방향을 그 자리에서 바꾸고 그림이 0.09초 안에 따라간다.
- **그림에만 얹는 것**(`driveHero`): 락온한 채 서 있으면 칼 든 팔만 겨눔 자세로 덮고(준비 자세 — 칼끝이 앞), 공격이 몸을 옮기는 동안 뒷발을 땅에 붙들고(두 마디 IK), 달릴 때 윗몸을 12° 세우고, 돌 때 도는 쪽으로 기울이고, 락온한 적을 고개로 보고, 달리다 스틱을 놓으면 뒤로 버티며 미끄러져 선다(`run_stop`, 0.3초 — 다시 밀면 바로 끊긴다). 자세를 입힌 뒤 뼈 몇 개를 더 돌리는 것이라 클립은 그대로다(`TUNE.runLeanFix · runBank · lookMax` 를 0 으로 두면 꺼진다).
- **클립은 공용 라이브러리**(`assets/v2/char3d/clips/`). 장면이 `ch.asset.clips` 에 이미 붙여 두었으면 그대로 쓰고, 없으면 `driveHero`/`driveActor` 가 처음 불릴 때 스스로 받는다(받기 전에는 시범판의 몰이로 돈다). 모델 파일에 든 클립(`float_idle` · `fly`)은 이름 그대로 `ch.asset.clips` 에 더한다. 미리 받으려면 `await loadPlayClips(asset)`.
- 세계 `W`: `{ start:{x,y,z}, spawns:[{kind,x,y,z,yard?,active?}], boxes:[{x0,x1,z0,z1,y0,y1,solid,walk}], sections:[{id,x0,x1,z0,z1}], tele?:{id:[x,z]} }` (시범판 B 의 `compileStage` · 환경 키트 `compileEnv` 결과 그대로). 다른 충돌을 쓰려면 `W.groundAt(x,z,yMax)` · `W.moveXZ(e,dx,dz)` · `W.sectionAt(x,z)` 를 달아 주면 그것을 쓴다.
- 타격 멈춤: 규칙은 `sim.stop`(초)을 스스로 건다(`TUNE.ownHitstop`). 장면이 멈춤을 쥐면(ENGINE_API §1) 틱마다 `sim.stop = 0` 으로 지우면 된다 — 지금 장면이 그렇게 한다. `hooks.hit` 이 `{ stop }` 을 돌려주면 그 값을 쓴다.

## 1. 입력 `inp`

| 칸 | 뜻 |
|---|---|
| `mx`, `mz` | 스틱 −1…1 (`mz` + = 화면 안쪽). 길이 0.15 아래는 0. 절반 아래로 밀면 걷기 |
| `jump` (눌린 틱) · `jumpHeld` | 점프 · 누르고 있으면 높이 뛴다 (놓으면 낮게) |
| `attack` (눌린 틱) | 연타 1 · 2 · 3 / 공중 = 내려베기 / 구른 직후(0.26초 안, 구르는 중에 눌러도 됨) = 훑기 |
| `attackHeld` (누르고 있음) | **길게 = 모아 휘감기**: 0.3초 넘게 누르고 있으면(연타의 판정이 끝난 뒤부터) 모으기 시작, 놓으면 채찍이 250 px 뻗는다 — §10 |
| `skill` (눌린 틱) | **솜씨** (패드의 `skill1`): 빛나는 고리가 가까우면 채찍 걸기, 아니면 고른 사냥꾼 부름(울림 한 칸) — §10. `skillHeld` 는 규칙이 읽지 않는다(길게 = 고르는 판은 장면 · UI 의 일; 고른 사람은 `sim.setCaller(id)`) |
| `bell` (눌린 틱) · `bellHeld` (누르고 있음) | **종** (패드의 `ult`): 0.3초 안에 떼면 메아리, 더 누르고 있으면 종 조각을 들고 서서 차오르고(`hero.bellCharge`) 0.8초 뒤 다 차면 `ringLong` — 무릎 꿇은 보스가 앞에 있으면 조종, 없으면 장면이 건넘을 정한다. 장면이 `bellHeld` 를 아예 주지 않으면(undefined) 눌린 틱에 바로 메아리 — §10 |
| `ult` (the tick of the press) | **the great blow** 「만월의 종」 (action `skill2`, the pad's button `burst`): goes when the moon (all whole cells of `reso`) is full. A press is kept like `skill`'s (0.17 s, up to 0.5 s) - §20 |
| `dash` (눌린 틱) | 스틱을 민 채 = **구르기**(0.46초 · 150 px · 처음 0.3초 무적). 스틱이 없으면 구르지 않고 막기를 든다(짧게 누르면 0.3초 막기 = 튕겨내기 시도) |
| `guard` (누르고 있음) | 스틱 없이 누르고 있으면 **막기**. 막기 시작 뒤 `TUNE.parryWin`(0.2초) 안에 공격이 닿으면 **튕겨내기**. 막는 중에(= 단추를 누른 채) 스틱을 밀면 그쪽으로 구른다. 단추를 뗀 뒤에는 구르지 않는다 |
| `lockNext` (눌린 틱) | 락온 대상을 다음 적으로 (4초 동안 저절로 바뀌지 않는다) |

`dash` 와 `guard` 는 같은 단추에서 나와도 된다(눌린 틱에 `dash`, 누르는 동안 `guard`). 단추: 공격(`attack`) · 점프(`jump`) · 구르기/막기(`dash` + `guard`) · 솜씨(`skill1` → `inp.skill`) · 종(`ult` → `inp.bell` · `inp.bellHeld`) · 다음 적(`lock` → `inp.lockNext`).
눌림 입력(`attack dash jump lockNext skill bell`)은 타격 멈춤 중에 와도 잃지 않는다(규칙이 기억했다가 멈춤이 풀린 틱에 쓴다). 공격 · 구르기 · 점프 · 솜씨의 눌림은 영웅이 바쁠 때 와도 0.18초 동안 들고 있다가 풀리는 첫 틱에 쓴다 — §1.1.

### 1.1 Input buffer (WHIP, 2026-11-19) — no dropped presses

(English.) A press of **attack, roll (`dash`), jump or skill** is carried for `TUNE.bufT` = 0.19 s (the press tick + 11 rule ticks; the timers run in rule time, so a hit-stop does not use them up) and fires on **the first tick the hero may do that thing** under the unchanged cancel rules. The bell is not buffered here (its long press is the chapter's code and stays as it was).

| press | carried in | fires when | what it used to do |
|---|---|---|---|
| attack | `hero.queued` (0.25 s `queueT` when pressed during hit 1 or 2 — the combo chain, as before; `bufT` otherwise) | no move → hit 1 (air: plunge, within `rollSweep` of a roll: sweep) · hit 1 / 2 past `cancel` → the next hit · a move ends (`dur`, or `free` with the stick pushed) → hit 1 **on that same tick** · mid-roll (also the tick the roll starts) → the sweep after the roll | pressed late in hit 3, the sweep, the whip or the plunge: dropped |
| roll | `hero.bufD` (+ `bufDX`, `bufDZ`: where the stick pointed at the press — WHIP3 W4) | stick pushed, roll rest over, the hit window of the running move over. Pressed with no stick on the ground it is a guard tap at once (and is used up — a tap, a release and then the stick still does not roll). **Pressed with the stick pushed and the stick let go before the roll may start (WHIP3 W4): on the first tick the roll may start — button still down = the guard, button let go = the roll, the way the stick pointed** | pressed inside a hit window or during the roll's rest: dropped |
| jump | `hero.bufJ` | on the ground (or coyote time), not rolling, the move past `cancel` | the shell kept it 0.12 s |
| skill | `hero.bufS` | on the ground, not rolling, the hit window over (`freeNow`) — hook if a ring is in reach, else the call. `deny` with `'reso'` / `'cd'` is said at once; `'busy'` only on the tick a carried press runs out | `deny 'busy'` on the press tick |

- **The newest press wins**: a fresh press of any of the four forgets the older carried presses of the other three (WHIP2 + JUMPFIX: except a **queued next combo hit**, which a later **skill** press no longer forgets; a later roll or jump — the movement presses — still takes its place. See the WHIP2 bullet below). **Same tick**: skill > roll > attack > jump (skill + attack: the skill goes, the attack of that tick is dropped; roll + attack: the roll, then the sweep — as before).
- **A press fires once**: whatever uses it zeroes it (`_startMove`, `_startRoll`, the jump, `_startAct('hook'｜'call')`, the guard tap).
- **Stunned** (`hurtT`): presses are carried like any other, so the last 0.18 s of a stun is not dead input (a roll pressed there rolls on the first free tick). Presses at the start of the stun run out as before.
- **One cancel rule changed**: a skill press that can fire (ring in reach, or resonance for the call) **lets go of the charge** (attack held) and goes. Everything else cancels as before.
- **The scene holds the hero** (dialogue, crossing, journey, the pause menu): `sim.dropPresses()` every such tick — it clears the hit-stop latch, the four carried presses, the queued sweep and the guard tap, so nothing pressed before fires afterwards (ENGINE_API 12.3). The rules call it themselves when the hero falls (dies) or drops into a pit.
- **Two more changes that follow from the rules above** (found by WHIP-VERIFY: 12 seeded runs of 6,000 ticks against commit 9468e00 — not in the lane's own list): (a) a later press of another button also forgets the **queued next combo hit** — attack, attack, jump used to give the second hit, now the jump wins and the second hit does not come; (b) an attack carried during hit 3 or the sweep **no longer keeps the hero inside the finished move**: with the stick pushed he is free at the move's `free` time and the carried attack starts hit 1 there (it used to hold him until `dur`). Under random mashing 27 % fewer third hits and 32 % fewer charged coils come out, because a later roll or skill press wins; nothing became slower, shorter-ranged or less safe (hero hurt 440 → 403 times over 72,000 ticks, damage dealt the same).
- **WHIP2 (2026-11-19, later the same day; its queued-hit rule corrected by JUMPFIX that evening) — what was still open above is closed, and rule (a) is taken back for the skill press only.**
  - **A skill press is held** (`hero.bufSH`, `TUNE.bufHold` = 0.35 s = one roll): while the hero cannot act for a reason that ends by itself — a roll, a stun, the air, a hit window still open, a plunge — the carried skill press does not age, for 0.35 s at most; after that, and in every other case, it ages as before (`bufT`). **Pressed in a roll it fires on the tick the roll ends** (`_skillGo`, as an attack pressed in a roll becomes the sweep: he comes up out of the roll throwing the hook) — 0.35 s after the press at the latest when it was pressed on the roll's first tick. It reads as meant because the roll itself is the answer to the press for that long and the hook follows without a gap. Pressed in the air under a ring it fires on landing. Held through a stun and then waiting for a free tick, the longest wait is `bufHold` + `bufT` = 0.54 s (longest seen under random mashing: 25 ticks = 0.42 s). A skill press made **before** a hit lands is dropped by the hit, as before (nothing fires across a hit); one made during the stun is carried to its end.
  - **A combo hit that is already queued is kept against a later skill press**: the skill waits its turn and goes right after that hit's window. **The movement presses — the roll and the jump — take the queued hit's place: the newest movement press wins.** The jump then fires on the first tick the hero may jump (hit 1 or 2 past `cancel`), on the very tick it would with nothing queued. Inside a roll the newest press still wins (a skill pressed after an attack takes the sweep's place).
  - **JUMPFIX (2026-11-19, evening) — why the jump is back with the roll.** WHIP2 had kept the queued hit against a later **jump** too. The jump then waited behind that hit — the rest of hit 1, then hit 2 up to its `cancel` (14 ticks) — with only its 0.19 s (11 ticks) and ran out: in the verifier's probe (`node tools/v2/whip_v2rules.mjs`, part D: attack, attack 4 / 8 / 11 ticks later, jump 1–12 ticks after that, 36 cases) the jump came out in 17 of 36, against 33 of 36 on WHIP2's start commit 6f77240 — the rule the published APK 12 and 13 were played with. Now **33 of 36 again, case by case as on 6f77240** (one condition in `_hero`: `keepQ` asks `!pJump`; no new hold time, no `TUNE` number). The three that still do nothing are not behind a queued hit: the jump was pressed on the tick after hit 2 had already **begun**; hit 2 may be cut by a jump from its 14th tick and a press lives 11 ticks after its own — one tick short, as before WHIP2 (a jump never cuts a hit before its `cancel`). The cost is the one WHIP2 had removed: a jump pressed between the second (or third) attack press and the hit it queued takes that hit away (attack, attack, jump → hit 1, jump). A queued hit the jump did **not** replace — attack and jump pressed on the same tick inside hit 1 or 2 — still goes first, as under WHIP2, and the jump of that tick is spent on that tick (WHIP3 W5, 2026-11-29: `if (pAttack && pJump) h.bufJ = 0` - it used to be carried behind the hit and run out there; same-tick order: attack > jump; the first pass jumped there and plunged on the next tick).
  - **The mash table** (`node tools/v2/whipverify_same.mjs --base <tree>`, 12 seeds × 6,000 ticks of random input, six enemies kept alive; moves started), in the order rules before the buffer (9468e00) → first pass (6f77240 = APK 12 · 13) → WHIP2 (99a32d0) → **today (JUMPFIX)**: third hits 120 → 88 → 119 → **106**; charged coils 90 → 61 → 57 → **73**; sweeps 251 → 368 → 324 → **319**; plunges 166 → 168 → 151 → **169**; jumps 273 → 265 → 235 → **265**; hooks thrown 96 → 169 → 247 → **203**; calls 53 → 84 → 75 → **80**; skill denied 483 → 263 → 183 → **227**; times hurt 440 → 403 → 393 → **399**; damage dealt 14,879 → 14,882 → 16,853 → **15,751**.
    - *The first-pass column is corrected.* It used to read 93 / 65 / 342 / 159 / 249 / 375 / 404 / 15,774: the tool gave every base the jump **held for 0.12 s**, which only the scene of 9468e00 did. On rules that already carry presses that is eight fresh jump presses in a row — each renews the 0.19 s carry and forgets the other carried presses — and the first pass read 375 jumps and 210 plunges where its own scene's single press gives 265 and 168. So WHIP2 had cost 11 % of the jumps under mashing (265 → 235), not 37 %. The tool now gives a base the held jump only when its rules have no buffer (`TUNE.bufT`).
    - *Read as a player:* the jump answers as often as in APK 12 · 13 and 13 % more often than under WHIP2, and the plunge with it. The finishing hit is still kept against a stray **skill** press (106 against the first pass's 88), but a jump pressed inside the chain takes it again (119 → 106; over 96 seeds 909 → 795, −12.5 %). Hooks 247 → 203 is mostly where the random hero happens to stand in twelve runs: over 96 seeds 1,662 → 1,575 (−5 % — he is in the air more often, and the skill needs the ground), and the controlled measure below is unchanged. The charged coil is still lost on purpose to a skill press that can fire: random input presses skill during most charges — a player holding attack does not.
  - **WHIP3 W4 (2026-11-29) — a roll pressed with the stick pushed is a roll.** A carried roll press whose stick had gone back to rest used to become a guard tap on that very tick (`_hero`: `wDash && !moving`): a flick of the stick and a tap inside a hit window, in the 0.13 s rest after a roll, in a stun or during the call raised the guard instead of rolling. Now the press remembers the stick's unit direction (`hero.bufDX`, `bufDZ`; cleared with `bufD` — by `_startRoll`, `dropPresses`, a newer press of another button, the guard tap, when it runs out) and is judged **on the first tick the roll may start** (`rollCd` over, not rolling, the hit window over): the stick pushed again → the roll, that way (as before) · the stick at rest and the **button still down** → the guard, exactly as before (a held button is a guard: it comes up by itself as soon as it may, on the same tick as before, with its parry window — pinned in both places) · the stick at rest and the **button let go** (a tap) → the roll, toward the remembered direction. A press made with the stick at rest is the guard at once, as before; "tap, release, then push the stick: no roll" and "hold the button and push the stick: a roll" are unchanged. What a tap that runs out before the roll may start does: nothing (as a roll press with the stick held always did) — it used to leave a 0.3 s guard tap behind. `node tools/v2/whip_rollpress.mjs [--seeds 5,6,7] [--base <tree>]` (the page tool's press mix on the rules, 4,000 presses a button; a second pass in which every sixth roll press is a block — stick let go after 1-3 ticks, button held 12-30): roll presses with the stick pushed that **became a guard tap** 68 / 83 / 93 of 3,400 on the start tree (7 / 13 / 17 of them made in the rest after a roll — the planner's "7-13 free presses") → **0 / 0 / 0**; rolls that started with the stick at rest: 0 → 47 / 63 / 59, every one for a released press and toward its direction; **rolls that started with the stick at rest and the button down: 0 in both passes** (no block became a roll); what is left of the presses that did not roll are the call's 0.7 s (550-610 — a roll cannot cut the call and a press lives 0.19 s; not looked into), a roll still running (150-190), a newer press (120-160), a stun, a hit. Rules test +4 (the tap and the held button, in the rest after a roll and inside the window of the first hit).
  - **WHIP3 W5 (2026-11-29) — attack and jump on one tick: the hit; the jump press of that tick is spent.** One line after the buffer is set (`if (pAttack && pJump) h.bufJ = 0`). Standing, running, on every tick of the first hit, in the air (the plunge) and in a roll (the sweep) nothing changes — the jump never came out there, by an accident of two numbers (a press lives 11 ticks, hit 1 may be cut from its 13th); the line makes it a rule that survives a retuning. Rules test +1 (26 cases, each also asks `hero.bufJ === 0` after the tick). **Not quite "no case changes"**: under mashing (`whipverify_same`'s scripts, 96 × 6,000 ticks) 3 of 307 chords on the start tree ended in a jump — each time a guard that was held with the stick at rest cut the hit after its window and dropped the queued attack, and the carried jump then fired; with W5 he guards and does not jump.
  - **MASH (2026-12-22) — roll and attack hammered together are a combo.** Every attack pressed in a roll used to become the sweep at the roll's end, so two hammering thumbs gave a row of sweeps, one every 0.71 s: 14 in ten seconds, 68-73 % of the plain combo's damage, the hero untouchable 53 % of the time. Now `sim.rollN` / `rollNT` (on the Sim, not the hero - four more fields on the hero's object doubled the garbage of a fight) remember that a sweep came out of a roll: within `TUNE.rollChain` (1.2 s) an attack that goes with the next roll is the combo's next hit (`c2`, then `c3`), provided an enemy he can strike is within reach (`_inReach`: 111 px + his radius) and not behind the pushed stick. It comes out of the roll only while the body is on its feet: pressed on the roll's tick or the next (`sim.rollB`) at `TUNE.rollIn` 0.05 s - he leans in and strikes; pressed later at `TUNE.rollUp` 0.8 of the roll (tick 16) - until then the roll is a whole dodge with its untouchable time, so a dodge under a hammering attack thumb stays a dodge. What is left of the untouchable time ends with the roll (what he had before it - the time after a blow, `sim.rollI` - stays). Nobody in reach, a roll away from him, or no sweep before: the whole roll and the sweep, tick for tick as before - a single "roll, attack" is unchanged, and a roll without an attack press is never cut. **And a lost press less**: attack and roll pressed on ONE tick inside a hit's window gave the roll alone (the roll had to wait, and `_startRoll` threw the carried attack away) - `_startRoll` now takes it over (`sweepQ`), as if it had been pressed in the roll. Measured by `node tools/v2/play_presses.mjs --part mash` (10 s, five rhythms, stick toward him; before -> after, mean % of the plain combo in the same rhythm): both on one tick 68 -> 105 · the roll half a beat later 72 -> 88 · two thumbs without rhythm 73 -> 86 · attack, attack, roll 95 -> 96; sweeps 14 -> 5; untouchable 53 -> 21-37 %. With the stick at rest (the roll button is the guard) nothing changed: 87-100 %.
  - **The input table** (`--part table`): eighteen states x five presses, the press on every tick of the state. No press made at most 9 ticks (0.15 s) before it could act is lost; the least early press that is lost anywhere was 12 ticks early (0.2 s: `bufT` is 0.19). The answer comes on the press tick when he is free, and in the middle case 2-3 ticks later inside hits 1 and 2, 6 inside hit 3, the sweep and the plunge. By design without an answer: the call (0.7 s, nothing cuts it).
  - **WHIP3 (2026-11-29) — the thrown hook is not cut.** The hero is untouchable from the tick the hook is **thrown** (`_skillGo`: `h.ifr = max(h.ifr, TUNE.hookThrow + h.hookDur)`), not only from the latch 0.16 s later; the latch repeats the flight's time as before, so nothing is left over after the landing. A blow in the throw used to set `h.act = null` (`_hurt`) - the whip left his hand and he went down: 46 of 1,000 presses beside a striking grave-keeper (lane mix), 20 of 1,000 (page mix). Unchanged: a press made before a blow is dropped by it; in a roll the hook goes on the tick the roll ends; in a stun at its end; in the air it waits for the landing (the hook out of a jump - plan W1b - is NOT in: it waits for the owner). `node tools/v2/whip_hookpress.mjs [--mix both|lane|page] [--base <tree>] [--out <file>]` counts thrown / caught (latch) / landed apart and names the cause of every press that did not catch (`hit before the throw` · `knocked out of the throw` · `ran out` · `no ring on the free tick` · `taken by a newer press`); exit 1 under 95 % caught or on any throw knocked out. Start tree 8cef13f → today: lane thrown 99.2 → 98.8 %, **caught 94.6 → 98.8 %**, knocked out 46 → 0; page thrown 99.2 → 99.1 %, **caught 97.2 → 99.1 %**, knocked out 20 → 0; what is left (12 and 9 presses) is all `hit before the throw` (pressed inside hit 1 or in the air and struck before he was free).
  - **Measured**: `node tools/v2/whip_hookpress.mjs` (rules, the hook under a ring with an enemy striking, 1,000 presses) 751 → 986 thrown (986 again after JUMPFIX); on the page (phone-size, the grave-keeper striking, the verifier's tool, 120 presses) 76 of 100 → 105 of 120 (87.5 % — under the 95 % asked for; the 15 lost were not broken down by cause, the tool keeps no record per press). Free roll presses that did nothing: 2 of 400, not explained for the same reason. `whipverify_same` part C's line "no press fires later than 12 rule ticks" failed by design for skill presses (36 of 322 fired 13–25 ticks after the press — the held ones) until the verifier set its limit for a carried skill to `bufT` + `bufHold` (33 ticks); it passes (after JUMPFIX: 283 skill fires, the longest 25 ticks after the press; no jump later than 11).
- Measured (`node tools/v2/whip_press.mjs`, rules of commit 9468e00 against today, and today's tree again through the pad's own pointer handlers in game time on the phone-size screen — same ticks): skill tapped 0–14 ticks after an attack tap: 4 → 15 of 15 throw the hook · roll the same: 4 → 15 of 15 · attack in the last 16 ticks of hit 3: 0 → 12 of 16 start a new hit 1 on the tick hit 3 ends · jump 6–20 ticks into a roll: 4 → 6 of 8 · the hook under the graveyard ring while the grave-keeper strikes: thrown at the first or second press from 8 starts.

## 2. 영웅 상태 `sim.hero` (읽기 전용으로 쓴다)

| 칸 | 뜻 |
|---|---|
| `x y z` · `vx vy vz` · `onGround` | 위치(발밑) · 속도 · 땅에 있는가 |
| `dirX dirZ` · `facing`(±1, 옛 코드용) | **몸이 보는 방향** (규칙이 돌린다 — 그림의 `ch.dx, ch.dz` 는 이것을 따른다). 속도 `vx, vz` 는 걷고 달릴 때 늘 이 방향이다 |
| `wishX wishZ` · `mx mz m ux uz` | 스틱이 마지막으로 가리킨 방향(단위) · 이 틱의 스틱 값(크기 `m`, 방향 `ux,uz`) |
| `pivot`(0｜±1 도는 쪽) · `pivotT` · `pivotA`(시작 때 벌어진 각 rad) · `pivotV`(시작 때 속도) | **돌아서기**(스틱이 몸과 100° 넘게 벌어짐): 멈춤 → 제자리 돌기 → 45° 안으로 들어오면 박참. 이 동안 `anim === 'turn'` |
| `hp` · `hpMax` · `dead` · `deadT` · `ifr`(무적 남은 초) · `hurtT` · `flash` · `heavyHurt` | 몸 상태 |
| `anim` · `animT` | 상태 이름과 그 상태에 든 시간: `idle walk run turn jump fall land roll attack guard parry block hurt death charge echo ring call hook` (`dash` 대신 `roll`; 뒤의 다섯은 도구 — §10) |
| `move` · `moveT` · `combo` | 지금 기술(§4 의 한 줄, 없으면 `null`) · 기술 시간 · 연타 번호 0–2. `move.hit[0..1]` = 판정 구간, `move.id` · `move.strength` · `move.weapon` |
| `dashT` · `roll:{t,dur,dx,dz}` | 구르기 남은 초 (0 보다 크면 구르는 중) · 구르는 방향 |
| `guard`(막는 중) · `parryT`(튕겨내기 창 남은 초) · `parryOk`(튕겨낸 뒤 남은 초) · `blockT`(막고 밀리는 초) | 막기 |
| `lock` · `lockT` · `lockX lockY lockZ` | **락온한 적의 `id` 또는 `null`** — 장면이 표식을 그린다(`sim.byId(h.lock)`). `lockT` = 걸린 뒤 흐른 초. `lockX/Y/Z` = 그 적의 가슴 자리(틱마다 갱신) — 카엘이 고개를 돌려 그쪽을 본다 |
| `pushed` | 이 틱에 스틱으로 걷고 달리는 중인가 |
| `gait` · `gaitMode` | 걸음 주기(0…1 을 되풀이; 0 = 오른발, 0.5 = 왼발) · `'walk'｜'run'`. 발소리 사건과 달리기 클립이 이 값 하나를 같이 쓴다 |
| `plungeEta` · `plungeLand` | 내려베기: 땅에 닿기까지 남은 초 · 닿은 때의 `moveT` |
| `safe` | 마지막으로 선 안전한 자리 (구덩이에 빠지면 돌아오는 곳) |
| `reso` · `resoMax` | **울림 눈금** (칸 단위 소수, 0…`resoMax` 3). 타격으로 찬다(L 0.08 · M 0.1 · H 0.16 · F 0.2 · 휘감기 0.18–0.45 · 튕겨내기 0.5), 부름에 한 칸 쓴다, 배웅가에 맞으면 0.2 빠진다. HUD: `resonance = { value: reso, cells: resoMax }`. 한 칸이 찰 때 사건 `reso` |
| `charging` · `charge`(0…1) · `whipLv` | 모으는 중 · 모은 정도 · 방금 놓은 휘감기의 세기 |
| `act`(`null`｜`'echo'｜'ring'｜'call'｜'hook'`) · `actT` · `actDone` | 도구 동작과 흐른 초 |
| `skillMode`(`'hook'｜'call'`) · `hookId`(닿는 고리 id｜null) · `callCd` · `callCdMax` | 솜씨 단추가 지금 하는 일 · 부름 쉼(초) |
| `bellOk` · `bellCd` · `bellCdMax` · `bellCharge`(0…1) · `knellId`(무릎 꿇은 보스 id｜null) | **지금 종을 칠 수 있나** · 쉼 · 길게 누르는 중 차오름 · 조종을 받을 보스 |
| `cutOn`(0｜1) | 칼이 지금 베는 중 — 칼 궤적 띠는 이 동안에만 |
| `whipOn`(0｜1) · `whipX whipY whipZ` | 채찍이 뻗어 있는 동안 그 끝 자리 — 장면이 손에서 여기까지 띠를 그린다 |

락온: 380 px 안의 깨어 있는 적 가운데 가깝고 앞쪽인 것에 저절로 걸린다(470 px 를 넘거나 쓰러지면 풀린다). 스틱 없이 공격하면 230 px 안의 락온 대상 쪽으로 돌아서 베고, 스틱을 민 채 공격하면 그 방향 ±55° 안의 적으로 맞춘다. 대상이 판정 한가운데 오도록 최대 42 px 내딛는다(`TUNE.lungeMax`).

### 2.1 돌기와 발 — 잰 값 (`node tools/v2/play_motion_check.mjs`)

- **속도와 몸**: 가장 빠른 속도의 30 % 넘게 움직이는 동안 속도 방향과 몸(그림)의 방향이 벌어진 가장 큰 각 — 네 축 반전 9.5° · 12.0° · 7.9° · 10.4°, 직각 꺾기 3.8–12°, 0.13초마다 좌우 뒤집기 10.5°, 원 9–10.4° (기준 35°; 남는 8–12° 는 앞뒤 속도를 좌우의 76 % 로 줄인 데서 온다 — 대각선으로 달릴 때 속도 방향이 스틱과 8° 어긋난다). 뒤로 움직인 틱 0.
- **반전에 드는 시간**: 스틱을 뒤집고 새 쪽으로 가장 빠른 속도의 70 % 에 닿기까지 0.22–0.23초(걷기도 0.22초), 그 사이 가장 느린 속도 6–8 px/초(= 서서 돈다), 멈추는 동안 더 나아가는 거리 7 px 쯤.
- **디딘 발**: 달리기 10 %(275 · 208 px/초 둘 다), 걷기 18 %(예전 27 %; 걷기 클립은 디딘 발이 뒤로 가는 빠르기가 고르지 않아, 걸음 주기를 "디딘 발이 간 거리"에 맞춰 클립 시각을 고른다 — `motion.js gaitWarp`). 기준: 달리기 15 % · 걷기 20 %.
- **내딛기**: 42 px 를 218 px/초로 내딛는 동안 땅에 닿은 발이 움직이는 빠르기 93 px/초(43 %; 손대기 전 75 %). 뒷발은 다리가 다 펴질 때까지 제자리에 있고 그 뒤로는 끌려온다.
- **돌아서며 버티기**: 반전의 처음 5틱(0.08초)은 미끄러지는 자세(`run_stop`)다. 골반–머리 선이 뒤로 16.1° (클립 그대로는 20.7°; 고치기 전에는 달리기의 세우기가 겹쳐 더 젖었다). 다리의 버팀은 클립 그대로다.
- **준비 자세**: 칼끝이 몸 앞 0.74 m · 방위 −27° · 높이 0.82 m (클립 그대로는 몸 뒤 0.8 m · −176°). 공격이 시작되면 0.06초에 풀려 준비 동작(칼을 뒤로 0.5 m 당김)이 그대로 나온다.

## 3. 적 `sim.enemies[]` 와 종류표 `KINDS`

적 상태: `id kind kid(바른 이름) def(= KINDS 한 줄) x y z gy dirX dirZ hp hpMax r h state stateT anim animT dead active yard` + `phase`(`'windup'｜'strike'｜'recover'｜null`) · `tele`(예고 0…1 — 장면이 번쩍임 · 바닥 표시를 그린다) · `atk`(지금 쓰는 공격 한 줄: `box`｜`radius`｜`shot`, `guard`, `windup` …) · `alpha`(유령의 비침 0…1) · `solid`(맞는가) · `hover`(뜬 높이 px — `y = gy + hover`) · `stagger`(튕겨져 비틀거리는 남은 초) · `stun` · `flashT` · `dying`(쓰러지는 남은 초).
`state`: `idle`(아직 못 봄) `rise`(땅에서 일어서는 중) `chase` `attack` `stagger` `dead`(쓰러지는 중 — `dying` 이 0 이 되면 `dead = true`). `anim`: `idle buried rise walk attack cast hurt stagger death`.

**깨어남(잠든 적이 영웅을 알아채는 조건)**: 앞쪽 ±105°(`sightArc`) 는 `sight` 거리까지(기본 300 · 술사 400 · 박쥐 360(사방) · 여왕 520(사방)), 옆 · 등 뒤는 150 px(`senseNear`) 안에서만, **단단한 상자(벽) 너머는 못 본다**(`sim.clearLine`), 높이 차 130 넘으면 못 본다. 맞으면 깬다. 하나가 깨면 220 px 안의 한패(같은 `group` 이면 420 px)가 같이 깬다 — 벽 너머는 아니다. 마당(`yard`) 적은 영웅이 `yard` 구역에 든 뒤에만. 지역이 달리 정하는 법(스테이지 `spawns[]` 한 줄): `sight: 500`(더 멀리 본다) · `wake: 'trigger'`(`sim.wake(e)` 나 맞았을 때만) · `face: [dx, dz]`(보는 쪽; 없으면 영웅이 들어오는 `W.start` 쪽).

**땅에서 일어나는 적**: 스테이지의 `spawns[]` 한 줄에 `rise: true` 를 주면(또는 종류에 `rise: true`) 그 적은 엎드려 누워 있다가(`e.buried`, 베이지 않고 락온되지 않는다) 영웅이 230 px 안에 오면 1.25초 동안 일어선 뒤 싸운다(`rise` 클립). 걷는 종류만 — 유령 · 박쥐는 무시한다. 기본은 꺼져 있다.

`KINDS[kind]` = `{ name(한국어), model, weapon, height(m), material, grip?, hp, speed, r, hpx(맞는 상자 높이 px), ai, attacks:[…], clips:{idle,walk,hurt,stagger,death}, floats?, fly?, hover?, pitch?(도 — 앞으로 숙여 그린다), fade?, armorFront?, elite?, boss?, wakeSound? }`. 스테이지의 `spawns[].kind` 로 쓰는 이름:

| kind | 다른 이름 | 모델 · 무기 | 키 · 재질 | 체력 · 속도 | 성격과 공격 (예고 → 판정 → 틈, 초) |
|---|---|---|---|---|---|
| `skeleton_soldier` | `melee` `soldier` | `skeleton_soldier` · `w_rusty_sword` | 1.75 · `bone` | 34 · 104 | 기본 근접. 다가와 `slash`(0.46 → 0.14 → 0.42, 10) · 조금 떨어져 있으면 `stab`(0.52 → 0.16 → 0.5, 11, 74 px 내지름). 기다리는 동안 옆으로 돈다. 한 번에 둘까지만 덤빈다 |
| `skeleton_mage` | `ranged` `mage` | `skeleton_mage` · `w_crystal_staff` | 1.85 · `bone` | 26 · 78 | 190–350 px 거리를 지킨다. `bolt`(0.8 → 쏨 → 0.45, 9; 탄 250 px/초 · `element:'blood'`). 코앞에서는 쏘지 않고 물러선다. 탄은 벨 수 있고, 튕겨내면 쏜 적에게 돌아간다 |
| `plague_corpse` | `corpse` | `plague_corpse` · — | 1.76 · `flesh` | 82 · 46 | 느리고 질기다(맞아도 공격을 멈추지 않는다). `grab`(0.8 → 0.3 → 0.95, 16, 128 px 덮침) — **막을 수 없다**(`guard:'break'`) → 구른다 |
| `grave_ghost` | `ghost` | `grave_ghost` · — | 1.95 · `ghost` | 30 · 80 | 떠서 맴돈다. 흐릴 때(`alpha` 0.3, `solid=false`)는 베이지 않는다. `swoop`(0.62 → 0.3 → 1.0, 10) 예고 중간부터 또렷해지고, 덮친 뒤 0.9초 동안만 맞는다. `sim.reveal(x,z,r,초)` 로 드러낼 수 있다(메아리 · 등불 자리) |
| `gravekeeper_armor` | `armor` | `gravekeeper_armor` · `w_grave_spade` | 2.35 · `armor` | 170 · 58 | 정예. 앞 ±80° 는 단단하다(피해 15 %, 영웅이 튕겨 밀린다) → 튕겨내 비틀거리게 하거나(1.7–1.9초 동안 어디서 쳐도 1.3배) 구르기로 등 뒤로. `slam`(1.0 → 0.16 → 1.05, 24, 반지름 118 원; 막아도 35 % 닳는다) · `thrust`(0.72 → 0.18 → 0.75, 16, 길이 196) |
| `bat` | — | `bat` · — | 0.45 · `flesh` | 8 · 200 | 작은 떼. 영웅 둘레(130–190 px)를 높이 96 px 로 맴돌다 한 마리씩 `dive`(0.36 → 0.5 → 0.3, 5). 튕겨내면 그대로 떨어진다 |
| `banshee_queen` | `boss` | `banshee_queen` · — | 2.7 · `cloth` | 900 · 70 | **보스** — §7 |

`kindOf(kind)` 가 다른 이름까지 풀어 한 줄을 돌려준다(모르는 이름은 `skeleton_soldier`). `KINDS.melee === KINDS.skeleton_soldier`.

- **판정은 보는 방향 기준 상자**다(영웅과 같다): `atk.box = { f0, f1, side, y0, y1 }`(앞으로 f0…f1, 옆 ±side) 또는 `atk.radius = { r, fwd }`(앞으로 fwd 떨어진 원) 또는 `atk.arc = { r, deg }`(부채꼴 — 여왕의 물결). 판정 모양이 없는 공격(탄 · 부르기 · 노래)의 예고 모양은 `atk.mark`, 공중에 뜨는 예고는 `atk.air` (§7). 예고 동안 `atk.track`(rad/초)로 영웅을 따라 돌다가 예고의 마지막 20 % 에서 방향이 굳는다 → 그때 옆으로 비키면 빗나간다.
- 옛 장면 코드를 위해 `TUNE[kind] = { windup, reachZ }`(첫 공격의 값)도 채워 둔다. 공격마다 예고 길이가 다르므로 새 코드는 `e.atk.windup` · `e.tele` 를 읽는다.
- **한 번에 둘까지**: 걷는 적은 둘까지만 동시에 공격한다(`sim.mayAttack`; 정예 · 보스는 예외, 나는 것은 따로 하나). 차례를 기다리는 적은 52 px 물러선 고리에서 옆으로 돈다 → 여럿이 한 점에 뭉치지 않는다.
- **길 찾기**: `sim.steer(e, wx, wz, speed, dt)` — 가려는 쪽이 0.1초 넘게 막히면 옆으로 0.55–0.75초 돌아간다(벽 모서리와 소품 사이에 끼어 서 있던 문제, requests.md envkit 3 — `play_rules_test` 가 그 자리를 그대로 재현해 본다). 걷는 적은 낭떠러지로 가지 않는다.

## 4. 기술표와 조율값

`MOVES`(`src/v2/play/moves.js`). 시간은 초, 거리는 px. 판정은 영웅이 보는 방향 기준.

| id | 클립 | 전체 | 판정 구간 | 다음 타 | 이동으로 끊기 | 판정 모양 | 내딛기 | 세기 · 피해 배수 |
|---|---|---|---|---|---|---|---|---|
| `c1` 연타 1 | `atk1` | 0.44 | 0.13–0.25 | 0.26 | 0.36 | 상자 앞 106 · 옆 ±46 | 20 | M · 1.0 |
| `c2` 연타 2 | `atk2` | 0.46 | 0.11–0.27 | 0.28 | 0.38 | 상자 앞 112 · 옆 ±54 | 22 | M · 1.1 |
| `c3` 연타 3 (넓게) | `atk3` | 0.74 | 0.20–0.38 | — | 0.58 | 부채꼴 반지름 132 · 300° | 26 | F · 1.65 |
| `sweep` 구른 뒤 훑기 | `launcher` | 0.56 | 0.12–0.27 | — | 0.42 | 부채꼴 반지름 124 · 180° | 36 | H · 1.35 |
| `whip` 모아 휘감기 | `charged` | 0.62 | 0.12–0.26 | — | 0.5 | 상자 앞 10–250 · 옆 ±40 | — | H · 1.3 × (0.7 + 0.6 × 모은 정도) · `weapon: 'whip'` |
| `plunge` 내려베기 | `plunge` | 땅에 닿을 때까지 + 0.3 | 0.06–착지 (+ 착지 원 반지름 92) | — | — | 상자 앞 84 · 옆 ±46 (아래 50 까지) | — | H · 1.5 |

- 피해 = `TUNE.dmgBase`(11) × 배수 × 0.9–1.12. 등 뒤 · 비틀거리는 적에게는 1.3배.
- 구르기는 판정이 끝나면 언제든 공격을 끊는다. 점프는 "다음 타" 시각부터.
- **칼이 판정 구간 안에서 대상을 지난다**: 클립에서 칼끝이 몸 앞을 지나는 구간(`move.strike`, 없으면 클립 자료의 `strike`)을 판정 구간에 겹쳐 튼다(`warpMove`). 구간은 `node tools/v2/play_cliptrace.mjs <clip>` 로 칼끝 궤적을 찍어 정했다. `play_motion_check` 가 기술마다 "칼끝이 가장 빠른 순간이 판정 구간 안"임을 본다.

`TUNE`(`src/v2/play/tune.js`)의 중요한 값:

| 값 | 뜻 |
|---|---|
| `runX 275` · `runZ 208` · `accel 20` | 가장 빠른 속도(좌우 · 앞뒤) · 속도가 따라가는 빠르기 |
| `turnRate 14.8` · `turnEase 30` · `turnKeep 40` · `turnSlow 0.5` | 몸이 도는 가장 빠른 빠르기(rad/초 — **장면의 `TURN_RUN` 15 를 넘기지 않는다**) · 작은 각을 따라붙는 빠르기 · 이 각(도) 안으로 꺾을 때는 속도 그대로 · 100° 에 가까울수록 이 비율까지 줄인다 |
| `pivotAt 100` · `pivotEnd 45` · `pivotRate 14.8` · `brake 18` · `sideDamp 24` | 돌아서기: 시작하는 각 · 끝나는 각(도) · 도는 빠르기(rad/초; 180° = 0.21초) · 멈추는 빠르기 · 몸이 보는 쪽이 아닌 속도(밀림 뒤)가 스러지는 빠르기 |
| `strideRun 222` · `strideWalk 74` | 한 걸음 주기에 나아가는 거리 — 달리기 · 걷기 클립의 실제 보폭(발이 미끄러지지 않게; `play_motion_check --stride` 로 다시 잰다) |
| `jumpV 720` · `gravity 2300` · `jumpCut 0.42` · `coyote 0.09` | 점프 (높이 112 px) |
| `rollT 0.35` · `rollDist 175` · `rollIfr 0.34` · `rollCd 0.48` · `rollSweep 0.24` | 구르기 (무적 0.34 — §4.1) |
| `bufT 0.19` · `queueT 0.25` | 입력 기억 (§1.1) · 연타를 잇는 눌림 |
| `parryWin 0.2` · `guardArc 100` · `guardTap 0.3` · `guardPush 130` | 막기 · 튕겨내기 |
| `lockRange 380` · `lockKeep 470` · `lockAim 230` · `aimCone 55` · `lungeMax 42` | 락온 · 조준 보정 |
| `chargeHold 0.3` · `chargeT 0.55` · `chargeMin 0.35` · `chargeKeep 0.6` · `pullT 0.2` | 모아 휘감기: 누르고 있어야 하는 시간 · 다 모으는 시간 · 이보다 덜 모으면 그냥 푼다 · 다 모은 채 버티는 시간 · 끌어오는 시간 |
| `resoCells 3` · `resoParry 0.5` | 울림 눈금 칸 수 · 튕겨낼 때 차는 양 |
| `hookRange 330` · `hookRise 280` · `hookThrow 0.16` · `hookSpeed 760` | 채찍 걸기: 닿는 거리 · 높이 차 · 던지는 시간 · 날아가는 빠르기(0.22–0.55초) |
| `callCd 6` · `callAt 0.32` · `callT 0.7` · `callR 190` · `callDur 5` · `callAim 260` | 부름: 쉼 · 빛이 놓이는 때 · 동작 길이 · 빛의 반지름 · 머무는 시간 · 락온 대상이 이 거리 안이면 그 발밑에 |
| `bellTap 0.3` · `bellCd 2.2` · `echoAt 0.2` · `echoT 0.52` · `echoR 260` · `echoReveal 3.5` · `ringT 0.8` · `knellRange 200` | 종: 짧게/길게를 가르는 시간 · 쉼 · 울리는 때 · 동작 길이 · 닿는 반지름 · 드러나 있는 시간 · 길게 차오르는 시간 · 조종이 닿는 거리 |
| `heroHp 100` · `hurtIfr 0.95` · `hurtT 0.26` · `deadT 2.1` | 몸 |
| `runLeanFix 12` · `pivotLean 9` · `chargeCoil 12` · `runBank 1.1` · `lookMax 58` · `stopSkidAbove 130` | 그림만 바뀌는 값: 달리기 클립의 숙임(26°)을 이만큼 세운다 · 돌아서며 버티는 자세의 젖힘을 이만큼 앞으로 당긴다 · 모으는 동안 윗몸을 이만큼까지 웅크린다 · 달리며 돌 때 도는 쪽으로 기우는 정도(최대 11°) · 락온한 적을 고개로 보는 최대 각도 · 이 속도 넘게 달리다 놓으면 미끄러져 서는 동작 |
| `stepL { run 0.54, walk 0.46 }` | 걸음 주기에서 왼발이 닿는 때(오른발 = 0) — 클립의 발 사건 자리. `step` 사건이 이때 난다 |

### 4.1 The roll against every enemy attack (WHIP, 2026-11-19)

(English.) The roll: no start-up — untouchable from the tick it starts (`hero.ifr`) for `rollIfr` **0.34 s** of its 0.35 s (was 0.26), 175 px, next roll 0.48 s after its start. An enemy attack tests the hero on every tick of its active window (`strike`), so a roll that is to pass *through* an attack must outlast the window. Table: `play_rules_test` section 14 rolls 1,736 times (each attack × roll started 6 … 0 ticks before the first active tick × 8 directions × 3–5 distances); "hurt" = rolls of that row that were hit, before (0.26) → now (0.34).

| attack | wind-up | active | meant answer | hurt at 0.26 s | hurt at 0.34 s |
|---|---|---|---|---|---|
| soldier `slash` | 0.46 | 0.14 | guard / parry / roll | 0 | 0 |
| soldier `stab` | 0.52 | 0.16 | guard / parry / roll | 0 | 0 |
| corpse `grab` (cannot be guarded) | 0.80 | **0.30** | roll | 2 of 224 (roll on the last wind-up tick or the first active tick) | 0 |
| ghost `swoop` | 0.62 | **0.30** | roll / parry | 4 of 280 (roll 3 … 0 ticks early) | 0 |
| grave-keeper `slam` (chips through a guard) | 1.00 | 0.16 | roll / parry | 0 | 0 |
| grave-keeper `thrust` | 0.72 | 0.18 | roll to his back / parry | 0 | 0 |
| bat `dive` | 0.36 | 0.50 (a 24 px body flying 215 px) | parry / step aside | 7 of 224 | 0 |
| queen `sweep` | 0.90 | 0.20 | parry / roll | 24 of 168 (roll 5–6 ticks early) | 0 |
| queen `scream` (cannot be guarded) | 1.15 | **0.25** | echo / roll | 80 of 168 (only a roll on the last wind-up tick or the first active tick passed) | 0 |

Shots (`bolt`, `wail`) are instant bodies and the queen's `song` pulses once every 0.7 s — any roll passes them. A roll started *after* the first active tick is late by definition (the hit has landed). `rollCd` is unchanged, so two rolls in a row leave 0.14 s open between them (was 0.22).

## 5. 사건 (hooks)

`new Sim(W, hooks)` 의 `hooks` 는 있는 것만 불린다. **모든 사건은 `hooks.event(name, 첫 인자, …)` 로도 한 번씩 온다**(아래 "새 이름" 칸의 이름으로).

옛 이름(시범판 B 와 같은 인자):

| 훅 | 언제 |
|---|---|
| `hit(e, dmg, mv, x, y, z, info)` | 영웅의 공격(또는 되돌린 탄)이 적에게 닿음. `mv.strength` · `mv.weapon`. `info = { strength, weapon, material, blocked(갑주 앞면), back(등 뒤), kill, dirX, dirZ, elite, boss }`. `{ stop }` 을 돌려주면 그 초만큼 멈춘다 |
| `kill(e)` | 적이 쓰러지기 시작 (`e.state === 'dead'`) |
| `heroHurt(dmg, pit, src)` | 영웅이 맞음 (`pit` = 구덩이). `src = { e, atk, shot }` |
| `sfx(name)` | `dash`(구르기) `jump` `land` `slash`/`slash_heavy`(영웅 휘두름 — 판정 0.085초 전) `swing`(적 휘두름 — 판정 0.12초 전; 바로 앞에 `enemySwing(e)` 가 온다) `cast`(주문) `parry`(튕겨냄 · 탄을 벰) `guard`(막음) `die` |
| `spark(x, y, z, kind)` | `dust` `shot` `parry` `guard` `slam` `wisp`(흐린 유령을 헛벰) |
| `number(x, y, z, text, color)` · `shake(px)` · `done()` | 영웅 피해 숫자 · 흔들림 · 마당 정리 끝 |
| `sound(name, pos)` | SOUND_FEEL §6 의 사건 이름: `enemy.skel.rattle`(해골이 깨어남) · `enemy.bat.screech`(박쥐가 내리꽂기 시작) |

새 이름:

| 훅 | 인자 | 언제 · 쓰임 |
|---|---|---|
| `step` | `(side 'L'｜'R', speed, who)` | 발이 닿는 순간. 영웅은 걸음 주기(달리기 클립과 같은 시계)에서, 갑주는 걸음마다. → `feel.step(speed, who)` |
| `attack` · `swing` | `(hero, mv)` | 기술 시작 · 휘두름 소리를 낼 때(판정 0.085초 전 = 표의 lead) |
| `whiff` | `(e, mv)` | 흐린 유령을 헛벰 |
| `roll` · `jump` · `land` | `(dx, dz, hero)` · `(hero)` · `(speed, heavy, hero)` | 구르기 · 도약 · 착지 (`heavy` = 높은 데서 또는 내려베기) |
| `dodge` | `(hero, src)` | 구르기 무적으로 공격을 흘림 |
| `guardUp` | `(hero)` | 막기를 듦 |
| `guard` | `(x, y, z, chip, src)` | **막음** (옛 `sfx('guard')` 도 같이 온다 — 둘 가운데 하나만 쓴다). `chip` = 닳은 체력 |
| `parry` | `(x, y, z, src)` | **튕겨냄** (옛 `sfx('parry')` 도 같이 온다) |
| `stagger` | `(e, 초)` | 적이 비틀거리기 시작 |
| `tell` | `(e, atk)` | 적의 예고 시작 → 바닥 표시 · 번쩍임 (`e.tele` 0…1 을 틱마다 읽어도 된다) |
| `enemySwing` | `(e, atk)` | 적의 판정 0.12초 전 |
| `cast` | `(e, 'charge'｜'release')` | 주문 모으기 · 놓기 → `feel.magic(element, …)` |
| `shot` | `(s, 'spawn'｜'cut'｜'reflect'｜'block'｜'hit'｜'wall')` | 탄의 일생 |
| `lock` | `(id｜null, e)` | 락온 대상이 바뀜 |
| `wake` | `(e)` | 적이 영웅을 봄 |
| `heroDie` | `(hero)` | 영웅 쓰러짐 |
| `pivot` | `(hero, 각 rad)` | 돌아서기 시작 (발 미끄러지는 소리 · 먼지) |
| `charge` | `(hero, 'start'｜'full'｜'release'｜'cancel', 모은 정도)` | 모으기 시작 · 다 참 · 놓음 · 끊김 |
| `pull` | `(e, 'in'｜'to', hero)` | 휘감기: 작은 적을 끌어옴 · 큰 적에게 끌려감 |
| `act` | `(hero, 'echo'｜'ring'｜'call'｜'hook')` | 도구 동작 시작 |
| `hook` | `(hero, 고리, 'throw'｜'latch'｜'land')` | 채찍 걸기: 던짐 · 걸림(이때부터 난다) · 내려섬 |
| `call` | `(hero, 누구, 'start'｜'cast'｜'end', 빛)` | 부름: 동작 시작 · 빛이 놓임(`빛 = { who, x, y, z, r, t, dur }`) · 빛이 꺼짐 |
| `bell` | `(hero, 'echo', 반지름)` | 메아리가 울림 (`hooks.fx('holy.bell', …)` 도 같이 부른다) |
| `ringLong` | `(hero, 무릎 꿇은 보스｜null)` | 길게 친 종이 다 참. 보스가 있으면 규칙이 곧 조종한다. `null` 이면 장면이 건넘을 정한다 |
| `silence` | `(e, atk?)` | 종에 주문 · 노래가 끊김 |
| `reso` | `(hero, 찬 칸 수)` | 울림 눈금의 칸이 바뀜 |
| `deny` | `(hero, 'skill', 'reso'｜'cd'｜'busy')` | 솜씨를 쓸 수 없음 |
| `deny` | `(hero, 'ult', 'reso'｜'busy')` | the great blow: the moon is not full · a kept press ran out |
| `ult` | `(hero, kind, i, e, x, y, z)` | the beats of the great blow: `'start'` · `'toll'` 0..2 · `'lance'` i, e or null, its place · `'slam'` · `'end'` (1 = cut) - §20 |
| `heal` · `respawn` | `(hero, 찬 양)` · `(hero, 쉼터)` | 체력 채움 · 쉼터에서 일어남 |
| `kneel` · `knell` | `(e, 'down'｜'rise')` · `(e, hero)` | 보스가 무릎 꿇음 / 다시 일어남 · 조종으로 보냄 |
| `bossFlee` · `bossReturn` · `bossStagger` · `bossDown` | `(e)` · `(e)` · `(e)` · `(e, knelled)` | 보스가 그 밤으로 달아남 · 돌아옴 · 크게 비틀거림 · 쓰러짐 |
| `summon` · `pulse` | `(보스, 유령)` · `(보스, atk)` | 유령을 부름 · 배웅가의 울림 한 번 |

규칙이 스스로 내는 효과(`hooks.fx` — FX.md 의 프리셋 이름): `holy.bell`(메아리 · 길게 친 종) · `holy.wave`(부름의 빛 · 여왕의 물결) · `holy.pillar`(조종) · `ice.nova`(비명). 소리 `hooks.sound('bell.toll')`(길게 친 종).

밖에서 부르는 함수: `sim.wake(e)`(잠든 적 깨우기 — 스테이지 `spawns[].group` 은 `e.group` 으로 실려 온다) · `sim.hitStop(초)` · `sim.hurtHero(dmg, dirX, dirZ, { e, atk, shot })` → `false｜'parry'｜'guard'｜'hurt'` · `sim.staggerEnemy(e, 초)`(종소리 등) · `sim.reveal(x, z, r, 초)` · `sim.addEnemy({kind, x, z, active?})` · `sim.byId(id)` · `sim.teleport(구역 id)`.

## 6. 적 종류를 더하는 법

```js
import { registerKind, attackDef, ATTACKS } from '../play/index.js';
registerKind('wolfman', {
  name: '늑대인간', model: 'wolfman', weapon: null, height: 2.0, material: 'flesh', ai: 'melee',
  hp: 60, speed: 150, stride: 120, turn: 7, standoff: 70,
  attacks: [attackDef({ id: 'claw', clip: 'atk2_fore', range: 90, windup: 0.4, strike: 0.14, recover: 0.4, dmg: 12, lunge: 30, box: { f0: -6, f1: 104, side: 40, y0: 0, y1: 112 }, weapon: 'dagger', str: 'M' })],
  clips: { idle: 'idle_combat', walk: 'limp', hurt: 'hit_light', stagger: 'stagger', death: 'death_back' },
});   // 세 번째 인자로 행동 함수 (sim, e, dt, D) 를 주면 그것을 쓴다 (없으면 ai 이름의 것: melee · ranged · ghost · bat · boss)
```

- 공격 한 줄: `range`(이 거리 안에서 시작; `[가까이, 멀리]` 도 됨 · `chance`) · `windup` → `strike` → `recover` · `box`｜`radius`｜`shot` · `lunge`(판정 동안 앞으로) · `track`(예고 동안 따라 도는 빠르기) · `guard: 'block'｜'chip'｜'break'` · `parry`(튕겨낼 수 있나) · `staggerT` · `cd:[최소,최대]` · `weapon` · `str` · `clip`(틀 클립 — 칼이 지나는 구간이 판정에 겹치게 `warpAttack` 이 시간을 접는다) · `cut:[클립 초, 클립 초]`(그 구간을 직접 줄 때 — 없으면 클립 자료의 `strike`; **`strike` 는 판정 길이(초)** 이니 헷갈리지 말 것) · `sound`.
- 행동 함수는 "언제 무엇을 시작하고 그 사이에 어떻게 움직이나"만 정한다: `sim.turnTo` · `sim.steer` · `sim.mayAttack` · `sim.startAttack(e, atk)` · `sim.runAttack(e, dt)` · `sim.setAnim(e, 'walk', dt)`.
- 그림: `driveActor` 가 `clips` 의 이름으로 튼다. 걷기 클립은 `stride`(px/주기)로 발을 맞춘다(지금 값은 뼈대에서 잰 것: 병사 78 · 술사 86 · 주검 40 · 갑주 86). 뜨는 것은 `floats: true`(다리 뼈를 묶는다), 나는 것은 `fly: true` + `pitch`.

## 7. 보스 — 밴시 여왕 (`KINDS.banshee_queen`, `AI.boss`)

GDD §4 ① · §9.1(104–114분): "조종을 쳐 노래를 깨고, 그 밤으로 달아나면 쫓아 건너 몰아내고, 오늘 밤으로 돌아와 조종으로 보낸다." 규칙이 맡는 것은 싸움이고, 건넘 · 그 밤의 장면은 장면(ENGINE) · 이야기의 일이다.

| 공격 (`atk.id` · `label`) | 클립 | 예고 → 판정 → 틈 (초) | 판정 · 예고 모양 | 피해 · 막기 | 답 |
|---|---|---|---|---|---|
| `wail` 울음 탄 | `cast_channel` | 0.75 → 쏨 → 0.7 | 탄 셋(부채 20° 간격, 235 px/초, `element:'ice'`). 예고 = 바닥의 길 셋(`mark.box` 길이 775 = 탄이 날아가는 거리 · `mark.fan 3`) — 예고가 가리킨 쪽으로 쏜다 | 10 · 막힌다 · 튕겨내면 되돌아간다 | 옆으로 비킨다 / 튕겨낸다 |
| `sweep` 울음 물결 | `cast_sweep` | 0.9 → 0.2 → 0.95 | 부채꼴 반지름 205 · 210°(`arc`) — 등 뒤는 안 맞는다 | 16 · 막힌다 · **튕겨낼 수 있다**(비틀거림 눈금 +40) | 튕겨내고 틈에 친다 |
| `scream` 비명 | `scream` | 1.15 → 0.25 → 1.25 | 둘레 원 반지름 235. 예고 = 공중의 고리(`air`)가 커지고 바닥 원이 찬다 | 14 · **막을 수 없다** · 맞으면 0.8초 굳는다 | **메아리로 끊는다**(예고 중: 곧 비틀거린다) / 굴러 흘린다 / 원 밖으로 |
| `summon` 유령 부르기 (2막) | `cast_big` | 1.3 → 부름 → 0.8 | 무덤 유령 둘(동시에 둘까지). 예고 = 나올 자리의 원 둘 | — | 세라의 등불로 굳히고 벤다 |
| `song` 배웅가 (2막) | `cast_channel` | 1.0 → 4.0 → 1.1 | 반지름 330 안에 0.7초마다 울림(`pulse`): 5 피해 + 울림 눈금 −0.2 | 막을 수 없다 | **메아리로 끊는다**(노래 중 언제든: 곧 비틀거린다) / 원 밖으로 |

- **막**: 1막(체력 50 % 까지)은 울음 탄 · 물결 · 비명. 절반에서 **그 밤으로 달아난다**: 사건 `bossFlee`, `e.fled = true`, 맞지 않고 흐려진다(`alpha` 0.12). 장면이 쫓아 건너는 연출을 하려면 `e.fleeHold = true` 로 붙들어 두고 끝나면 `sim.bossReturn(e, { hp?, x?, z? })`. 아무것도 안 하면 4초(`fleeAuto`) 뒤 스스로 돌아온다. 돌아오면 2막(`e.bphase === 2`): 유령 부르기 · 배웅가가 더해지고 쉼이 0.25초 짧다. 스테이지에서 `{ kind: 'banshee_queen', phase: 2 }` 로 2막부터 세울 수도 있다(그 밤의 싸움터용).
- **비틀거림 눈금** `e.poiseHp / def.poiseMax(100)` (= `e.staggerK` 0…1): 타격 = 피해 × 0.45(셋째 타 ×1.5 · 휘감기 ×2.2) · 튕겨내기 +40 · 세라의 등불 +40 · 그냥 메아리 +12 · **비명의 예고나 배웅가를 메아리로 끊으면 곧 가득**. 가득 차면 2.6초 비틀거리고(`bossStagger`, 그동안 어디서 쳐도 1.3배) 눈금은 0 으로.
- **끝**: 베어서는 끝나지 않는다. 체력이 4 %(`kneelAt`)에 닿으면 무릎 꿇고(`e.kneel`, 사건 `kneel`, `hero.knellId`) 조종을 기다린다 — 200 px 안에서 종을 **길게** 끝까지 누르면 보낸다(`knell` → `bossDown(e, true)`, 2.4초에 걸쳐 스러진다). 12초 두면 15 % 로 다시 일어난다(막히지 않게).
- **HUD**: `sim.bossState()` → `{ id, name, hp, hpMax, stagger(0…1; 비틀거리는 동안 · 무릎 꿇은 동안 1), phase(1｜2), kneel, fled, staggered, sub(지금 예고 중인 공격 이름) }` 또는 `null`(한 객체를 다시 쓴다). 적 칸: `e.bphase · e.poiseHp · e.staggerK · e.kneel · e.fled · e.fleeHold · e.name`.
- 시험 조종(`tools/v2/play_bot.mjs`): `bossBot`(예고를 읽는다) 은 40–47초에 이기고(체력 58–68 남김), `naiveBot`(다가가 공격만) 은 55–77초에 진다 (`play_rules_test` 의 씨앗 다섯).
- 숫자는 폴드에서 해 보고 고칠 값이다(체력 900 · 예고 길이 · 눈금).

## 8. 시험 화면과 검사

- `tools/v2/play_view.html` — 평평한 마당에서 진짜 규칙을 돌려 카엘의 모든 기술(여덟 방향)과 적 여섯 종을 본다. 단추: 시범 고르기 · 카메라(게임/높이/가까이/옆/앞/위/적 가까이) · 판정 보기 · 느리게 · 멈춤. `?demo=free` 는 직접 조작(방향키/WASD · J 공격 · K 점프 · L 구르기/막기 · O 락온).
- `node tools/v2/play_shot.mjs [이름…]` — 그 화면을 헤드리스로 띄워 붙임 그림을 `/tmp/claude-0/v2/play/` 에 찍는다(`--list` 로 묶음 목록, `--gallery="clip:초,…"` 로 클립 자세만).
- `node tools/v2/play_rules_test.mjs` — 규칙(화면 없음): 기술 · 여덟 방향 판정 · 구르기 무적 · 막기/튕겨내기 · 락온 · 여섯 종 · 끼임 · 사건.
- `node tools/v2/play_motion_check.mjs [--stride]` — 뼈대 숫자로: 칼이 판정 구간 안에서 몸 앞을 지나는가 · 디딘 발이 미끄러지지 않는가 · 반전 때 한쪽으로만 도는가 · NaN · 클립 이름 · 달리기 숙임/기울임 · 락온한 적 보기 · 박쥐 숙임.
- `node tools/v2/play_cliptrace.mjs <clip…>` — 칼끝 궤적 · 골반 높이 · 숙임을 시간순으로 찍는다(판정에 맞출 구간을 고를 때).
- `node tools/v2/play_alloc.mjs [--profile] [--entry=다른 index.js]` — 규칙 · 몰이가 틱마다 만드는 바이트(§12).
- `tools/v2/play_bot.mjs` — 보스전 시험 조종 둘(`bossBot` · `naiveBot`). 시험 화면과 규칙 검사가 같이 쓴다.
- 3차에 더한 시범: `rev4`(반전 네 축 · 직각 · 빠른 좌우) · `ready`(준비 자세) · `lunge`(내딛기) · `charge` · `chargeBig`(휘감기) · `hook` · `call` · `echo` · `knell` · `boss`(자동으로 이긴다) · `bossTell` · `bossFar` · `bossSweep` · `bossScream` · `bossSummon` · `bossSong` · `boss2`. 직접 조작(`?demo=free`): J 를 누르고 있기 = 모으기 · I 솜씨 · U 종(누르고 있으면 길게). `?legacy=1` = 2차의 돌기 방식(비교용; `play_shot.mjs --legacy`).

## 10. 도구 — 모아 휘감기 · 솜씨 · 종 (GDD §7)

| 무엇 | 입력 | 규칙 | 상태 · 사건 | 클립 |
|---|---|---|---|---|
| **모아 휘감기** | `attackHeld` 0.3초 넘게 (연타의 판정 뒤 · 서서) | 제자리에서 모은다(스틱으로 방향을 돌릴 수 있다, 구르기로 끊는다). 놓으면 `MOVES.whip`: 250 px 앞까지. **작은 적(무게 0.5 미만)은 영웅 앞으로 끌어오고**(0.2초, 0.6초 굳음) **큰 적 · 정예 · 보스에게는 영웅이 끌려간다**(갑주의 앞면이 막아도 감긴다) | `charging` · `charge` · 사건 `charge` · `pull` · `whipOn` | `charged` (모으기 0.5–0.84초 → 휘두름 0.93–1.13초) |
| **솜씨: 채찍 걸기** | `skill`, 고리가 330 px 안 | 0.16초 던지고 → 고리의 내릴 자리(`to`, 없으면 고리 아래)로 포물선으로 난다(0.22–0.55초, 그동안 무적). 고리는 `W.hookPoints` / `sim.hookPoints` | `skillMode 'hook'` · `hookId` · `act 'hook'` · 사건 `hook` · `whipOn` | `thrust` → `air` → `land` |
| **솜씨: 부름** (세라의 등불) | `skill`, 고리가 없을 때 | 울림 한 칸 + 쉼 6초. 0.32초 뒤 빛의 동그라미(반지름 190, 5초; 락온 대상이 260 px 안이면 그 발밑, 아니면 영웅 앞 80 px): **안의 유령은 드러나 굳고**(빛이 있는 동안) 다른 적은 0.9초 비틀거린다(큰 적은 움찔), 보스는 눈금 +40. `sim.lights[]` | `skillMode 'call'` · `callCd` · 사건 `call` · `deny` | `point` |
| **종: 메아리** | `bell` 을 0.3초 안에 뗌 | 0.2초 뒤 울린다: 반지름 260 안의 숨은 유령이 3.5초 드러나고(`sim.reveal`), 주문을 외던 적은 끊기고(`silence`), 보스의 비명 예고 · 배웅가는 끊겨 곧 비틀거린다. 쉼 2.2초. 눈금을 쓰지 않는다 | `act 'echo'` · `bellCd` · `bellOk` · 사건 `bell` | `cast_raise` |
| **종: 길게** | `bell` + `bellHeld` 0.3초 넘게 | 종 조각을 들고 서서 0.8초 차오른다(`bellCharge`). 다 차면 `ringLong(hero, 무릎 꿇은 보스｜null)`: 보스가 200 px 안에 무릎 꿇고 있으면 **조종**(`sim.knell`), 없으면 **장면이 건넘을 정한다**(규칙은 종이 어디 걸려 있는지 모른다). 다 차기 전에 놓으면 메아리가 된다. 맞으면 끊긴다 | `act 'ring'` · `bellCharge` · `knellId` · 사건 `ringLong` · `knell` | `cast_big` |

- 종을 칠 수 있는 때 = `hero.bellOk`: 땅에 서 있고, 구르는 중 · 공격의 판정 전 · 다른 도구 중이 아니고, 쉼이 끝났을 때. 건넘은 장면의 일이라 규칙은 이것과 `ringLong` 만 알려 준다.
- 고르는 판(솜씨 길게)은 만들지 않았다. 부를 사람은 `sim.setCaller('sera'｜null)`.

## 11. 장면을 위한 것 (쉼터 · 구역 · 물음)

- `sim.heal(n｜'full')` → 찬 양 · `sim.respawnAt(x, z)`: 쉼터를 정하면 쓰러진 뒤 그 자리에서 가득 찬 체력으로 일어난다(쓰러진 적은 그대로, 살아 있는 적은 제자리로 돌아가 잠들고, 보스는 처음부터). `sim.respawnAt(null)` = 예전처럼 처음부터(`sim.reset`).
- `sim.here` = 늘 영웅이 선 구역 id. `sim.section` 은 마당을 다 치우면 `'done'` 에 멈춘다(시범 구간의 옛 약속) — `sim.freezeSection = false` 면 멈추지 않는다.
- `sim.caps = { charge, skill, bell, boss, heal, rest }` · `sim.setCaller(id)` · `sim.hookPoints` · `sim.lights` · `sim.knell(e)` · `sim.bossReturn(e, o)` · `sim.bossState()` · `sim.addReso(칸)` · `sim.addPoise(e, v)` · `sim.clearLine(x0, z0, x1, z1, y)`.
- **`sim.strikePreview(out)` → n** (WHIP3, 2026-11-29 — 채찍이 묻는다: 「지금 판정이 열리면 이 기술은 누구를 맞히는가」). 돌고 있는 기술의 판정 구간이 **아직 검사되지 않은 동안에만** 답한다: 규칙은 구간을 틱의 걸음 **앞** 시각으로 검사하므로(`_hero`: `t = moveT; moveT += dt; t >= hit[0]`) 「아직」은 `moveT − (방금 돈 틱의 dt, sim.ldt) < hit[0]` — 감기는 마지막 틱에는 `moveT` 가 이미 `hit[0]` 을 넘었어도 참이다(여섯 기술 모두 그렇다; `moveT < hit[0]` 로 물으면 타격 바로 앞 틱에 답이 비어 버린다). 판정이 열린 틱과 그 뒤 · 기술이 없을 때 · 내려치기가 내려선 뒤에는 0. 검사는 `_heroHit` 과 같다(쓰러지지 않았고 · 묻혀 있지 않고 · 또렷하며(`solid` — 흐린 유령은 아니다) · 모양 안; 내려치기는 공중의 상자만, 착지 원은 아니다). `out` = `Float32Array(12)`: 맞을 점(`_hitEnemy` 가 `hit` 사건에 싣는 그 점: 영웅 쪽으로 8 px, 높이 `min(h × 0.62, 70)`) 네 개까지, 보는 쪽에 가까운 순서. **아무것도 바꾸지 않고 아무것도 만들지 않는다**(틱마다 불러도 된다 — 장면이 `whip.aim(out, n)` 에 넘긴다, `docs/v2/WHIP.md`). 규칙 검사 +2: 여섯 기술 × 여덟 방향에서 미리보기가 부른 적 = 다음 틱에 맞은 적(48/48, 흐린 유령은 부르지 않는다) · 부르기 전후의 Sim · 영웅 · 적이 같다.
- 행동 함수용(숫자 인자를 넘기지 않는 판 — §12): `sim.faceHero(e, dt)` · `sim.steerHero(e, f(영웅 쪽 +1/−1), s(옆 ±1), k(빠르기 배수), dt, straight)`. 옛 `turnTo` · `steer` 도 그대로 있다.

## 12. 틱마다 만드는 쓰레기 (`node tools/v2/play_alloc.mjs`)

재는 법: 젊은 세대를 1 GB 로 잡아 재는 동안 수집이 한 번도 돌지 않게 하고(`--trace-gc` 로 0 번임을 센다), 100,000 틱 동안 젊은 세대가 자란 만큼을 틱 수로 나눈다. `--profile` 은 표본 프로파일로 함수별 출처를 찍는다.

| 장면 | 2차 (커밋 98e7cd9) | 지금 (열 번 잰 값의 범위 — 01:00–01:47; 기계가 바쁠 때 높게 나온다) |
|---|---|---|
| 규칙: 싸움(영웅 + 적 여섯) | 4,716 바이트/틱 | 663–1,195 |
| 규칙: 적 여섯, 영웅은 막기만 | 5,657 | 267–1,015 |
| 규칙: 달리기 · 반전만 | 584 | 7–190 |
| 규칙: 보스 | — | 216–1,322 |
| 규칙 + 몰이: 싸움 | 8,823 이상(재는 동안 수집 3번) | 1,050–1,920 |
| 규칙 + 몰이: 달리기 | 8,244 | 320–670 |

(몰이 줄은 01:21 에 장면의 자세 입히기(`src/v2/game/anim.js`)가 할당을 없앤 뒤의 값이다. 그 전에는 규칙 + 몰이 달리기가 6,230–7,890 이었고 그 가운데 PLAY 몫은 `driveHero` 300 이었다.)

- **0 이 아니다.** 무엇이 문제였나: ① 적 객체가 놀이 도중에 칸을 더해 모양이 여러 가지였다 → 그 객체를 읽는 모든 코드가 느린 길로 떨어져 실수 칸을 읽을 때마다 16 바이트 상자를 만들었다. 모든 칸을 태어날 때 만들고 한 번 굳힌다(`sim.js settle`). ② 실수를 함수 인자 · 반환값으로 넘길 때마다 상자가 생긴다(엔진이 그 함수를 끼워 넣지 못하면). 틱마다 부르는 길(땅 높이 · 옮기기 · 적 걸음 · 방향 돌리기 · 판정)은 `Sim` 의 칸으로 주고받게 바꿨다. ③ `Math.hypot`(32곳) → `Math.sqrt`. ④ 공격마다 새 `Set` · 구르기마다 새 객체 · 길 찾기의 배열 · `pick(...)` 의 인자 배열 · `subarray`.
- **남은 것**: `_hero`(300줄짜리 한 함수라 엔진이 일부만 다듬는다) 안의 상자 6–25개/틱, 사건 때의 객체(타격 `info` · 탄 · 부름의 빛 — 틱마다가 아니다), 공격 중인 적의 `runAttack` 130 쯤. 몰이 쪽 PLAY 몫: `driveHero` 270–310 · 적 하나에 `driveActor` 20–40 + 공격 중 `warpAttackPO` (실수를 `TG · GT · WM · PB` 칸과 `_oT.time` 으로 주고받게 바꿨지만 0 까지는 못 갔다 — 어디서 나는지 끝까지 못 찾았다). 얼린 폴더의 `char3d/skel.js qnorm`(`Math.hypot`) · `mixPose` 가 싸움에서 100–190 씩 남아 있다(requests.md).
- 값은 돌릴 때마다 흔들린다(엔진이 그때그때 다르게 다듬는다). 기기에서 다시 잴 것.
- **WHIP3 H2 (2026-11-29) — 「몸은 단단한 것 속에 머물지 않는다」(§14)가 만들던 쓰레기.** 재는 장면이 넷 늘었고(`stand` 서 있기 · `wall` 벽에 대고 걷기 · `crowd` 낮은 물건 둘레의 해골 16 · `hop` 낮은 물건 위로 뛰기), **진짜 지역의 세계**(`area graveyard_now` · `eshville_past`: 서 있기 · 벽 · 그 지역의 적 + 10)와 두 가지 상태가 더해졌다 — `--cold`(첫 틱부터 재기) · `--unopt`(엔진이 다듬지 못하게 막고 재기: 그런 코드에서는 작은 정수가 아닌 숫자가 모두 16 바이트 상자라, 한 틱의 덧셈 · 칸 읽기 수를 그대로 센다 = 페이지의 첫 몇 초와, 전체 수거가 다듬은 코드를 버린 직후의 상태. `game_check` 의 프레임 쓰레기 문이 재는 창이 바로 `gc()` 다음이다). 다른 나무와 견줄 때는 `--entry=<나무>/src/v2/play/index.js`.
  - **찾은 것.** 평평한 마당(상자 다섯, 모양 하나)에서는 다듬어진 뒤 0 이라 보이지 않았다. ① 진짜 지역에서는 **다듬어진 뒤에도** `_carry` 가 몸 하나에 틱마다 상자 1–2개를 만들었다(묘지에 서 있기 26 바이트/틱, 돌릴 때마다 26–590 으로 흔들림; APK 14 는 1.6) — 속에 있지 않은 몸에게도 밀어낼 숫자(`cmx · cmz · cstep · cpit · cax · caz`)를 먼저 적어 두던 줄들. ② 다듬어지기 전에는 `carryS` 의 첫 고리가 상자마다 `x + r · x − r · z + r · z − r` 를 다시 더하고 높이 칸부터 읽어 **몸 하나에 틱마다 7.4 KB**(묘지, 상자 92개)를 만들었다. `moveXZs` 의 고리도 같은 덧셈을 상자마다 했다(이쪽은 APK 11 부터 있던 것).
  - **고친 것(결과는 비트 단위로 같다).** `collide.js insideS(W, e)` — `carryS` 의 첫 물음(「속에 있는가」)만 값싸게: 네 덧셈은 한 번, 상자에게는 먼저 「옆에 있기는 한가」를 묻는다. `sim.js _carry` 는 `insideS` 가 0 이면 아무 숫자도 적지 않고 돌아간다(거의 모든 몸, 거의 모든 틱). `carryS` 는 그대로다(속에 든 몸에게만 불린다; `tools/v2/world_dropin.mjs` 가 직접 부른다). `moveXZs` 는 고리 밖으로 뺄 수 있는 덧셈을 뺐다(같은 실수 값).
  - **잰 값**(바이트/틱; APK 14 `b2014d1` → 고치기 전 → 지금). 다듬어진 뒤(30,000틱): 묘지에 서 있기 1.6 → 26–590 → **1.6** · 묘지 벽 4.4 → 99 → **4.4** · 평평한 마당 서 있기 0.2 → 0.2 → 0.2. `--unopt`(3,000틱): 묘지 서 있기 17,000 → 24,409 → **20,105** · 묘지 벽 25,054 → 34,123 → **18,638** · 묘지 싸움(적 17) 330,255 → 284,666 → **99,327** · 낮은 물건 둘레 16 121,761 → 128,856 → **115,852** · 평평한 마당 싸움 19,364 → 21,725 → **19,648** · 서 있기 3,225 → 3,705 → 3,449 · 뛰기 4,247 → 5,593 → 5,065. 걷기와 싸움은 APK 14 아래로 내려갔고, **남은 것**은 서 있을 때의 +3.1 KB(`--unopt` 에서만): 몸 하나가 단단한 상자마다 칸 하나 이상을 읽어야 「속에 있는가」를 알 수 있고, 다듬어지지 않은 코드는 분수가 든 칸을 읽을 때마다 상자를 만든다(`groundAtS` · `moveXZs` 도 같은 값을 치른다). 상자 쪽 자료를 바꾸지 않고는 더 줄지 않는다.
  - **같다는 증명.** `play_rules_test` +2(무작위 상자 28개의 세계 60개에서 몸 24,000개: `insideS` 가 1 인 것과 `carryS` 가 움직이는 것이 한 번도 다르지 않음 · 24,000번의 옮기기가 APK 15 의 고리(검사 안에 그대로 적어 둠)와 `Object.is` 로 같음), `whipverify_same --base <H2 바로 앞 나무>` 모든 줄 0.0 % · 12개 씨앗 모두 첫 차이 없음, `hop_check` ALL OK, 검수 도구 `hfv_hop --mode hops` 의 합계 한 줄이 그대로.

## 9. 장면(ENGINE)이 해 주면 좋은 것

`/tmp/claude-0/v2/requests.md` 의 "play (2차)" 절과 같다: ① (필요 없어짐 — 박쥐 숙임은 `driveActor` 가 뼈에 넣는다) ② 유령 비침: `driveActor` 가 `ch.opt.alpha = e.alpha` 를 적는다(`ch.opt` 가 있을 때 — 장면의 `Actor3D`). 장면이 스스로 `e.alpha` 를 읽어 테두리 빛까지 다루면 더 좋다 ③ `hooks.guard` → 막기 소리 ④ `hero.lock` 표식 ⑤ `e.tele`/`tell` 예고 표시 ⑥ `step` 훅으로 발소리(지금은 장면이 96 px 마다 낸다 — 클립의 발과 어긋난다).

## 상태

| 무엇 | 상태 |
|---|---|
| 공개 이름 · 규칙(영웅 기술 여섯 · 구르기 · 막기/튕겨내기 · 락온 · 돌아서기 · 도구 셋 · 울림 눈금 · 적 여섯 종 · 깨어남 · 끼임 · 보스 · 쉼터) | 동작 — `play_rules_test` 113/113 (시범판 B 의 세계와 환경 키트 세계 둘 다에서) |
| 움직임(`driveHero` · `driveActor` — 라이브러리 클립) | 동작 — `play_motion_check` 53/53, 붙임 그림 52묶음(`node tools/v2/play_shot.mjs` → `/tmp/claude-0/v2/play/`)으로 눈으로 봄 · 본 게임 장면(`v2g`)에서 오류 없이 돈다(`tools/v2/game_probe.mjs`) |
| 모아 휘감기 · 솜씨(채찍 걸기 / 세라의 등불) · 종(메아리 / 길게 → 조종) · 보스 밴시 여왕 | 동작 (규칙 · 시험 화면). 장면에 꽂는 것 — 입력 `skill` · `bell` · `bellHeld`, 예고 표시, 빛, 고리, 보스 막대 — 은 장면 · UI 의 일(requests.md "PLAY-2") |
| 약한 곳 | 반전의 버티는 자세가 여전히 크게 젖는다(클립 `run_stop`; 윗몸만 9° 세웠다) · 내딛을 때 앞발은 아직 미끄러진다(땅에 닿은 발 43 %) · 걷기의 발 미끄러짐 18 % · 모으는 자세가 밋밋하다 · 채찍 전용 동작이 없다(칼 휘두름 클립 + 띠) · 여왕의 손은 주먹(노래하는 손 못 함) · 무릎 꿇음은 숙인 채 떠 있는 자세 · 솜씨의 고르는 판 없음 · 틱마다 쓰레기가 0 은 아니다(§12) |

## 13. 깨지는 것과 줍는 것 (BREAK, 2026-11-18) — `src/v2/play/breakables.js`

(English, so every lane reads it fast.) Rules only: data with hit circles, no screen. Nothing is allocated per tick (the records, the 40 pool objects and one probe are made in `Sim.reset()`).

### 13.1 Breakables
- `W.breakables = [{ kind, x, z, rot?, drop?, y? }]` (AREA_FORMAT 15) -> `sim.breakables[i] = { id (= index), kind, mat ('clay'｜'wood'｜'barrel'), def (BREAK_KINDS row), x, y, z, r, h, rot, drop, broken, by, box }`. `box` is its collision box in `W.boxes` (`brk: id`; made by the scene's area loader so every box keeps one key layout, or pushed by the rules in tests): `solid` while whole -> the hero and the enemies walk around it; it is switched off in the tick the thing breaks.
- `BREAK_KINDS`: `jar` r 17 h 66 - `pot` r 19 h 40 - `urn` r 11 h 32 (clay, `roll: true`) - `crate` r 27 h 52 - `barrel` r 23 h 70 (wood, `roll: false`).
- **What breaks them - one hit, always**: every hero hit shape, tested exactly like an enemy (`_inShapeO` with the thing's x, z, r, y, h) from `Sim._heroHit`: `c1 c2 c3 sweep whip plunge`; the plunge's landing ring (`breakCircle`); and `sim.breakAt(x, z, r, by = 'area')` for a skill that hurts in an area (-> how many broke). The bell's echo and the hunter's call hurt nobody and break nothing.
- **The roll**: while the hero rolls, clay whose box the body would touch in this tick's move breaks *before* the move (`rollBreaks`: the same square the walls stop, swept one step ahead, +2), so the roll is never clipped - measured: 180.2 px with and without three jars in the way. Crates and barrels are left whole and stop the roll at their side like any prop.
- **Enemies never break them**: nothing in an enemy's attack, shot or body path calls this module (test: a soldier, an armour, a mage and a bat fight beside two jars and a crate for 14 s).
- `breakOne(sim, b, by, dx, dz, silent)` is the one place a thing breaks; `breakSilent(sim, ids)` breaks without events or drops (the scene's memory of this visit). `sim.reset()` stands everything up again.

### 13.2 Events (all also through `hooks.event(name, ...)`)
| hook | arguments | when |
|---|---|---|
| `break` | `(b, by, dirX, dirZ)` | a thing broke. `b` = its record (kind, mat, x, y, z, r, h, rot), `by` = `'c1'｜'c2'｜'c3'｜'sweep'｜'whip'｜'plunge'｜'roll'｜'area'`, direction = from the hero to the thing (the roll: the roll's direction), unit length |
| `drop` | `(what, n, b)` | right after `break`: `what` = `'none'｜'coin'｜'heal'｜'reso'`, `n` = how many pickups pop out (coins 1-5, heal and resonance 1, none 0) |
| `pickup` | `(what, n, p)` | the hero took one (`p` = the pool object, already off) |
| `pickupLand` | `(p, speed)` | a pickup touched the ground in its arc (the scene plays a coin's clink; not passed on to the story) |

### 13.3 Drops - the table (`DROP_TABLE`, shares in percent)
| kind | nothing | coins (count) | heal | resonance |
|---|---|---|---|---|
| `urn` | 46 | 34 (1-2) | 12 | 8 |
| `pot` | 40 | 35 (1-3) | 15 | 10 |
| `jar` | 38 | 36 (1-4) | 15 | 11 |
| `crate` | 32 | 40 (2-5) | 17 | 11 |
| `barrel` | 30 | 40 (2-5) | 18 | 12 |

The count of coins is uniform in its range. Randomness is `mulberry32` on `sim.brkSeed` - **no `Math.random`**; the scene seeds it per visit (`sim.seedDrops(seed)`, address `?v2seed=N` fixes it), tests fix it. Measured over 10,000 seeded breaks per kind: every share within 0.7 points of the table.

### 13.4 Pickups (`sim.pickups[]`, `PICK`)
Pool object: `{ on, what (0 coin｜1 heal｜2 resonance), x, y, z, vx, vy, vz, gy (the floor it belongs to), t (age), rest, pull, n, seq }`.
- pop out at 55 % of the thing's height, 70-165 px/s within about 70 degrees of the hit direction and 300-430 up; gravity 1500; bounce 0.42 (a `pickupLand` each time) until slower than 90, then `rest`.
- **walls and floors**: the body (r 6) is moved by the rules' own `moveXZ` at the height of *its floor*, so a low wall or a fence stops it however high it flies; a move onto a spot with no floor within 20 below (an edge, a pit) is turned back. A pickup never rests under a floor, inside a wall or beyond an edge (tests: 300 coins thrown from jars along walls and in corners; coins thrown at a floor edge).
- after 0.28 s, within `pullR` 118 of the hero (and within 90 of his height) it flies to his chest at up to 560 px/s (he runs 410); within `takeR` 24 it is taken: coin -> `hero.coins += 1`, heal -> `hero.hp = min(hpMax, hp + 12)`, resonance -> `addReso(0.34)` (never above `resoMax`).
- **nothing that drops refuses to be picked up** (2026-11-18, the owner: a piece that would not be taken read as a bug): a heal piece at full health and a mote at full resonance are pulled and taken like any other and turn to silver - `hero.coins += PICK.spare` (2), event `pickup('coin', 2, p)` (the pool object `p` still says what it was: `p.what` 1 or 2).
- after `life` 12 s it is gone (the scene blinks it for the last 3 s).

## 14. A body never rests inside a solid (HOPFIX, 2026-11-29) — `collide.js carryS`, `sim.js _carry`

**Why.** `moveXZs` stops a body only from the side, and only while its feet + the step (`y + STEP_UP` 18) are under the solid's top. A jump (113 high, 131 with the step) carried the hero over anything lower and he came down INSIDE its footprint (the ground is looked up among boxes with `walk` only); once inside nothing held or moved him. Measured on the tree before (real `Sim`, `node tools/v2/hop_check.mjs`, same hops and drops): at rest inside a solid 2,208 / 2,376 (Eshville tonight / 1697), 935 / 691 (graveyard), 222 (bell tower), 1,694 / 544 (ossuary). THINGS had hidden sixteen such places behind columns (a stone 60 high was 160 to the rules); those are real heights again (`ENV_KIT.md` §25.1).

**The rule.** Once a tick, after its own move and its fall: a body whose square (the square `moveXZs` moves, half-width `r`) is deeper than `CARRY.eps` (0.05 px) in a solid it overlaps in height (the height test of `moveXZs`) is carried towards the nearest place where it fits - `CARRY.v` 360 px a second = **6 px a tick, never more than `CARRY.max` 8 px in one tick** whatever `dt` is - in the air while it comes down as well as on the ground. What it moved AGAINST the way out in that tick is taken back (the thing is solid: his own move adds sideways and outwards, not deeper), so a stick held on the thing does not keep him in it.
- **Where it fits** = one of the four places straight out of everything it is in (`-x`, `+x`, `-z`, `+z`: its square just clear of those solids - and, while it is in the air, clear of what it will stand in once it is down), where
  1. it is free of every solid at its height now AND at the height it will stand at;
  2. there is ground it can stand on: at its own level (within a step) first; a drop only for the hero (`cdrop`) and never below `TUNE.pitY`; never a place without ground (outside the walkable world);
  3. it can walk on from there (`opensS`, steps of 10 px that follow the ground like a walk): **open ground** (straight walks four ways add up to 200 px or more) counts as it is, a **slot or a nook with a way on** (a stair between its cheeks, the strip behind a market stall) counts as `CARRY.slot` 120 px further, a **pocket** (shut in, no way to where the body came from - the hero's `safe` place, an enemy's home) is no place at all; a slot narrower than the body is never free, so never a place.
  It never goes on through a second solid. Every place it can be carried to is one it could have walked to under the old rules (a body inside a solid could walk out any free side): **nothing is added to the reach**, no top was made walkable, no height was raised.
- **Which place**: the nearest; one lying the way the body moved this tick counts as nearer by `CARRY.lead` 3 ticks of that move (a hop that comes down on a gravestone slides on the way it was going when both sides are open).
- **No place straight out** (shut in on every side; in `hop_check` this happens in 6 of 5,148 hops of 1697 Eshville - a hop over the barrel at (3390, 852) into the corner behind it - and in no other area's hops or drops): the hero is put at his last `safe` place, anything else (or a hero whose safe place is taken) at the nearest free, open place of the section it stands in (`freeSpotS`, rings of 10 px out to 400). This is the only move of more than 8 px, and it is said: event **`unstuck(body, 'safe' | 'near')`**.
  - **Not over a pit (HOPFIX-VERIFY, 11-29 16:35).** A hero in the air with no ground above `TUNE.pitY` under him is falling into a pit, not resting in a solid: `_carry` leaves him to the pit rule (he pays `pitDmg` and stands at his safe place, as in every published build). Before this line a body that went off a pit's edge slowly was still in the side of the floor it had left when it had sunk a step, no place was found, and the fallback put it back at once and for nothing (0 of 63 edge places of the two ossuaries paid the price on a slow walk, a creep along the edge or a short hop; the old rules 63 of 63).
  - **The fallback is not as rare as the count above says (HOPFIX-VERIFY).** The verifier's own hops (122,430 at 375 low solids of the seven areas, breakables whole, with a roll, an attack, a second jump and steering mixed in) end in it 49 times: 23 at the 1697 market stall (barrel (3390, 852) 11, hay (3624, 850) 9, stall (3500, 836) 3), 17 and 9 in the two graveyards (the unseen blocker at (426, 1830) 13 / 7, the obelisk on the terrace edge (285, 1893) 4 / 2). In every case printed he is IN THE AIR, passing over a corner where the four places straight out are taken, and is put back 44 to 311 px at the place he jumped from. Not cured then - cured by the next line.
  - **Past a second solid (WHIP3 H1, 2026-12-22) - the hero only.** Before the fallback he now looks for a way out past the second thing: `collide.js wayOutS(W, e, S, sec)` asks rings of 10 px out to 120 px round him for the nearest place that is free at his height now and at the height he will stand at, whose ground is on the level of the ground under him (never more than a step over it, so it can never lift him; a lower floor, not below the pit line, only when there is no level one), from which he can walk on (`opensS`: open ground first, then a slot), and whose straight line from him crosses no solid higher than a jump (131 px over that ground) that he is not in already - a wall is never passed. `sim.js _wayOut` carries him there at the carry's own pace (6 px a tick; his own move counts only as far as it goes that way), keeps the place (`sim.cway, cwx, cwz`) until he stands free, a way straight out opens or the place is taken. No such place: the fallback as above. Enemies: unchanged. `node tools/v2/play_putback.mjs [--areas a,b] [--mix 300] [--tree <older tree>]` (hops, rolls, plunges, second jumps, blows and random sticks at every low solid of every area and state; exit 1 on a put-back in the air, a rest inside, or a rest up on the graveyard's terrace while its stair is broken): 157,193 flights, put back in the air **40 -> 0** (25 in the two markets of Eshville, 15 at the graveyard's blocker (426, 1830) and obelisk (285, 1893)), at rest inside 0, got up 0 in the base states; `hop_check` puts 6 -> 0, everything else as it was.
- `hero.safe` is no longer set while he is inside a solid (it used to be: after a hop into a trough the pit rule would have brought him back INTO the trough).

**For whom.**
| body | carried? | why |
|---|---|---|
| the hero walking, jumping, falling, rolling, knocked (`hurtT`), plunging, pulled by a whipped big enemy, dead | yes | all of these move through `moveXZs`; a roll or a plunge that ends in a thing ends beside it; a fallen body does not lie in a thing |
| the hero riding the hook (`act === 'hook'`) | no | the pull puts him where it goes each tick; its landing is validated free |
| the hero while the story holds or walks him (`sim.hold`) | no | the story's marks are the story's; the rule takes him out the tick the story lets go |
| enemies that walk (soldier, mage, corpse, armour), awake or dying | yes, level places only | they never leave their floor (as in `_emq`); they get inside a thing only off a step under 20 px or when something closes round them |
| enemies that float (ghost, queen) | yes, level places only | they hover 14-23 px over the ground and sink into things when they drift off a ledge |
| enemies that fly (bat) | no | they pass over things and dive through their height on purpose |
| a queen that has fled to the other night (`fled`), sleepers | no | not in this night / never moved |
| pickups, shots | no | not bodies (a pickup keeps its own wall rule, §13.4) |

**`moveXZ` changed in one case only**: a body that STARTS inside a solid is no longer snapped out through the nearest face in one tick (the old code moved a body whose centre was within `r` inside a face back to that face - up to 28 px in a tick, also into another solid behind it: a hero over a gargoyle was thrown into the wall beside it). A body that starts outside or leaning (up to `CARRY.eps`) is stopped exactly as before: `play_rules_test` compares 21,960 seeded moves with the old function word for word, and a walk along a wall, along a low thing and into their corner gives the same positions on all 260 ticks as the rules of the tree before.

**Numbers go through fields, nothing is allocated, nothing is random.** `S.cmx, S.cmz` (what the body moved this tick), `S.cstep`, `S.cdrop`, `S.cpit`, `S.cax, S.caz` (where it came from) in; `S.cx, S.cz` (the carry of this tick) out; the pocket test's lattice (21 x 21 cells) is three typed arrays made once. The world's own code: the real areas (`compileEnv`) bring no `groundAt` / `moveXZ` of their own (checked in every area and state), so they run `collide.js` and the rule acts in all of them; a world that brings its own `moveXZ` is carried by its `W.boxes` all the same, and one without `W.boxes` is left alone.

**For tools.** `sim.carryN` (ticks any body was carried), `sim.carryMax` (the largest carry of one tick, px), `sim.cx / sim.cz` (the last carry); `fitsS(W, e, S)` (does `e` fit at `S.qx, S.qz`?), `opensS`, `carryS`, `freeSpotS`, `CARRY` from `src/v2/play/collide.js` (not re-exported by `index.js`: the scene needs none of them).

**Checks.** `node tools/v2/play_rules_test.mjs` (19 new expectations: a hop at a low thing with a wall behind it - out 7 ticks after landing with the stick still on it; a jump over a gravestone still clears it and nothing is carried; a drop from above; a 20 px slot and a shut nook are never the place; an enemy knocked off a step into a thing; a bat, the hook's ride and a body the story holds are not carried; 6 px a tick at 60 Hz, 8 at 30 Hz; the fallback; the old `moveXZ`; the wall-and-corner walk; 24 presses made during a carry all fire). `node tools/v2/hop_check.mjs` (every low solid of every area and state, hops from each free side and every way off the edges near it; exit 1 unless "at rest inside" and "wedged" are 0; `--quick` is check 6 of `world_verify_node.mjs`). `node tools/v2/world_dropin.mjs` flies the rule and counts jumps now.

**What it does not do.** It does not keep a jump from landing BEHIND a thing: a nook between a jar and the wall that he can jump into he can jump out of, and the reach grid still does not know it (`hop_check` prints these as "in a nook he hops out of": 32 / 56 hops in the two Eshvilles, 20 in tonight's ossuary, 0 elsewhere - the old rules: 74 / 230 / 184 / 92 / 56). Cure: the gap rule of `ENV_KIT.md` §25 for those five clusters of breakables (the story's; not moved here).

## 15. How hard it is (BALANCE, 2026-12-23) — `src/v2/play/difficulty.js`, `enemies.js`, `sim.js`, `game/chapter.js`, `tools/v2/balance3d.mjs`

(English.) The numbers of §3 and §7 are the ones of APK 15; where this section names a number, this section is right.

**The meter.** `node tools/v2/balance3d.mjs [--seeds 200] [--diff story|normal|red] [--fights keeper,queen1] [--mode fights|chapter|both] [--json f]` plays the 18 fights of chapter 1 in their real places against the real rules with three model players (`balance3d_players.mjs`), then the chapter in order with carried health, candles, jars, silver, Rook and draughts. `balance3d_page.mjs --fight sq` plays one fight with the same players in the real page through the pad's own handlers. `BN_SRC=<tree>/src/v2` measures another tree. It leaves out: the charged lash and the hook, hiding behind walls, story pauses, and how a person learns from one try to the next.

**What was wrong** (200 seeds): common groups lay dead after 1–5 s because one held button kept every soldier in his hurt pose; the grave-keeper took 111 % of a beginner's health (11 % won) and had no way in from the front but the parry; the queen lasted about 40 s; before the first candle a fall raised all sixteen dead of the village again.

| change | from → to | reason |
|---|---|---|
| soldier `hp`, `slash`, `stab` | 34 → 110, dmg 10 → 12 and 11 → 13, `cd` 0.8–1.4 → 0.6–1.1 | he lives long enough to strike back |
| `grit 2`, `gritT 2` (soldier) | new | struck twice in a row he sets his teeth: until he has answered once (2 s at most) only the third hit, the lash or a parry shakes him. `e.heat`, `e.gritT` |
| mage `hp`, `bolt` | 26 → 42, 9 → 11 | |
| corpse `hp`, `grab` | 82 → 112, dmg 16 → 14, `cd` 1.2–2 → 0.8–1.4 | the grab cannot be guarded: 14 % is the top of an ordinary blow |
| ghost `hp`, `swoop` | 30 → 46, 10 → 12 | |
| bat `hp`, `dive`, `cd`, at once | 8 → 20, 5 → 8, 2–3.6 → 1.5–2.8, one → two | |
| grave-keeper `hp`, `slam`, `thrust`, `slam.cd` | 170 → 520, 24 → 27, 16 → 18, slam pause 1.1–1.8 → 1.2–2 | the elite is a real fight of half a minute |
| grave-keeper `poiseMax 100`, `poiseBlock 7`, `poiseHit 0.3`, `poiseParry 100` | new | blows on the armour are not for nothing: about a dozen open him (1.9 s, 1.3×), a parry at once |
| queen `hp`, `wail`, `sweep`, `scream` | 900 → 4500, 10 → 12, 16 → 19, 14 → 17 | about two and a half minutes of fighting |
| queen `slip 90`, `cool 12`, `slipT 0.6`, `slipV 5` | new | she took 90 in a row: she tears herself out of reach and answers from there, instead of standing in the combo |
| `TEAR_HEAL 0.34` (chapter.js) | 0 → a third | each time she has fled the hero gets one candle of three back |
| the fall before the first candle (chapter.js `_rest`, sim.js `_checkpoint`) | whole area again → he stands up where his last fight ended, the dead stay dead | `sim.rest.auto = true` marks such a place; a candle's place never moves. Without a rest the rules still do `sim.reset()` |

**The choice.** `setDifficulty('story' | 'normal' | 'red')`, `difficulty()`, `DIFFICULTY`, `DIFFICULTY_IDS`. `sim.startAttack` takes every blow through `atkOf(a)`, so a change counts from the next blow, also in the middle of a fight; `sim.mayAttack` adds `more`. Enemy health is the same in all three.

| | damage | at once | wind-up | pause | holy water |
|---|---|---|---|---|---|
| 이야기 `story` | × 0.5 | one | × 1.15 | × 1.35 | two bottles at the start and at every candle |
| 보통 `normal` | × 1 | two | × 1 | × 1 | what he buys |
| 붉은 달 `red` | × 1.2 | three | × 0.88 | × 0.85 | what he buys |

- Save: `ch.diff` (absent = normal) and `ch.queen.of`, her full health when the save was written (absent = 900): her health is read as a share, so an old save in the middle of her fight stays where it was.
- Rows: title, 새로 시작 → one page with three rows (`title/pages.js` `_diff`); settings inside the game, 난이도. A scene from 장면 고르기 is always normal.
- A new number in `enemies.js` is measured before and after with the meter; the aims for normal: beginner 3–8 falls over the chapter, usual 0–3, good 0–1.

## 16. PIECE 2: the lantern's rules, growth, a second kit (LANTERN, 2026-12-23) — `src/v2/play/lightables.js` (new), `sim.js`, `enemies.js`, `tune.js`

(English.) First the block of the design sheet (`docs/v2/PIECE2.md` 10.3) as it stands there; from 16.1 on what is built, with the fields the scene draws from. Not built in this lane: the bride (`bossClamp`, `bossBind`, `bossUnbind`, `tie`, `mirrors / look / bound`; BRIDE) and the second kit (`swapHero`, `opts.hero`, `noBell`; SERA-KIT).

- `W.lightables / stands / wind / stilled` come from the area; lit and freed states are read from `W` at `new Sim`.
- `_call`: the aim of the sheet's §7.1; `sim.callTarget()` returns what would be lit now (for the amber rim; no object per frame). Every unlit lightable whose centre lies in the light → `lit`. Within a stand's `r`: no cell, rest 2 s. Levels: `TUNE.callLevels = [[190, 5, 6], [220, 6, 5.5], [250, 7, 5]]`, set by `sim.setCaller(id, level)` (today it takes one argument and `_call` reads `TUNE.callR / callDur / callCd`).
- **The new rule events carry ONE plain object as first argument:** `light { id, kind, group }` · `lightCount { group, n }` (**once per candle**, never once per call) · `lightClear { group }` · `blown { id }` · `stilled { id }` · `stilledHit { id }` · `stilledClear { group }` · `bossClamp { id }` · `bossBind { id }` · `bossUnbind { id }` · `noBell {}` · `tie { id }`. (Today `game/index.js` hands every rule event to the story as an array `[a, b, c, d]`, which no `match` can read; the old events keep their array.) Kneel and knell are `boss.phase { boss, phase: 'kneel' | 'sent' }`, as in chapter 1.
- Candle rules (soft and hard draught, 15 s, holds after two), candle circles r 130, stopped figures, a struck hedge, the nun's veil broken by a short ring: §7.1, §5.5, §5.6.
- `sim.setGrowth({ temper = 1, resoMax = 3 })`: `temper` multiplies every whip blow's damage after all other factors; `resoMax` may be fractional — cells that can be spent are `floor(resoMax)`; `_newHero` and the respawn copy keep it; `addReso` clamps at `floor(resoMax)`. On a stage without the new lists and with the default growth the rules are **bit-equal** to before: `tools/v2/play_seedrun.mjs --write-base / --against` (it does not exist yet; it is the LANTERN lane's first job).
- Kinds and boss: §5.5, §6. Kneel, rise and knell become a helper both bosses call. `bossState()` gains `mirrors`, `look`, `bound`. No mark of the bride under 0.45 s after the difficulty's factor.
- **Difficulty:** every blow on him goes through `atkOf`; the soft draught does not blow out on 이야기.
- A second kit: `sim.swapHero(id)` changes the played kit **in place**; `opts.hero` at `new Sim`. Sera's kit: §7.3.
- Proofs: `play_rules_test` (213 today) + a line for every rule named; `balance3d.mjs` + the 20 groups; `whip_check` 82, `play_motion_check` 53 stay green.

### 16.1 What the area hands in — all optional; without them (and with the default growth) the rules are bit-equal to before

| on `W` | read | meaning |
|---|---|---|
| `lightables[]` `{ id, kind: 'candle' \| 'mirror' \| 'thorn' \| 'fog', group, x, z, y, r, lit, box }` | once, at `new Sim` | `lit: true` = it comes burning / open. A thorn or fog row has `box`; the rules look for boxes of `W` with `part === id` (or `part.part === id`), else for a solid one on the same place, else they push one with `part: id`; only `solid` is ever written |
| `stands[]` `{ id, x, z, r }` · `wind[]` `{ id, x0, x1, z0, z1, period, gust, hard, when, from }` · `stilled[]` `{ id, x, z, pose, face, group, freed }` | once | a wind with no candle in its box is left out |
| **`flags`** (plain object, the area flags) | once | answers `wind[].when`; a hedge whose `changing` part (same id) has its flag set is gone whatever its row says. Without `W.flags` every wind blows |
| **`candlesHold`** | every tick | `false` = `lantern_found` is not set: no candle holds. The scene may turn it while the Sim lives |

### 16.2 What the rules hold — the scene reads, never writes

`sim.lits[]` `{ id, kind, group, x, y, z, area, lit, t, under, burnT, bend, outs, flinch }`: `t` s since it was lit or went out · `under` her light lies on it · `burnT` s left (−1 = it burns steadily) · `bend` 0..1 how far the flame leans · `flinch` 0.6 → 0 a struck hedge. `sim.stands[]`, **`sim.stand`** = the id he stands in or null. `sim.winds[]` `{ …, group, on, live, t, phase }`: phase 0 still, 1 petals (1 s), 2 it blows. `sim.still[]` `{ id, group, x, y, z, pose, face, freed, freeT }`. All of them outlive a fall. While the story holds him (`sim.hold`) the winds stand still and no flame burns down. **`sim.callTarget()`** → the record of `sim.lits` he would light if he pressed now, or null: the amber rim; ask once a frame, it makes no object. `litCount(sim, group)` from `lightables.js`.

New fields of an enemy: `e.flash` 0.15 → 0 (the maid's face at a wind-up) · **`e.hid`** he is not there: do not draw him, no shadow, no plate (a maid in the glass; one whose wave has not come) · `e.wave` > 0 waits · `e.comeT` · `e.folded` with `e.anim === 'folded'` (state stays `dead`) 1.2 s, then `death` · states `sink`, `gone` of the maid · `e.gx, e.gz` where she goes in · `e.sp` his spawn row.

### 16.3 Events

One plain object, made new each time, so a reader may keep it: `light { id, kind, group }` · `lightCount { group, n }` once per thing · `lightClear { group }` · `blown { id }` · `stilled { id }` · `stilledHit { id }` · `stilledClear { group }` · `handbell { group }`. Not raised for what comes lit or freed. For picture and sound, old style (arguments): `gust (wind, 'warn' | 'blow' | 'end')` · `thornHit (lit)` · `veilBreak (e)` · `glassIn (e, x, z)` · `glassOut (e, x, z)` · `refused (e, lit)` · `wave (group, n)`.

### 16.4 Calls

`setCaller(id, level = the level she has)` · `setGrowth({ temper, resoMax })` (kept by a fall and by `reset`; a new Sim starts at 1 and 3) · `callTarget()`. A call lights the nearest unlit thing (nearest point of a hedge) within `callAim` 260 and the 120 degrees before him, within `callNear` 110 and at a stand all round; what he saw rimmed at the press is what is lit. Everything unlit whose middle lies in the light (a hedge: whose nearest leaf) is lit too — **with candles 170 apart and level 2 (220) one call lights three**.

### 16.5 The kinds

- `ghost_nun` 84 health (sheet: 64), `ai: 'nun'`. Unseen (`alpha` 0.04). `veil`: 0.7 s, 220 px, 12. `snuff`: the same tell over a candle, strikes nobody. She goes for a candle within 620 unless he is within 105. `veilT` 1.5 is what a ring breaks.
- `mirror_maid` 220 health (sheet: 130), `grit` 2, `ai: 'maid'`. `fan` (reach 112, wind-up 0.5, 13), `lunge` (104–214 px, 0.58, 14), `glass` (r 90, mark 0.6 s, 13). Her step needs a mirror among the lightables or `well: [x, z]` in her spawn row.
- `elsebeth` 3600, `boss: true`, no attacks, `AI.elsebeth` stands: BRIDE.

### 16.6 Waves of a group

A spawn row's `wave: 1, 2 ..` waits; how it comes is said by `TUNE.waves[group]` or by the row (it wins): `left` (when at most so many are on their feet), `after` (the last of that kind has fallen), `behind` (set down so far behind his back), `daze` (1.6 s after each wave a hand bell stuns the two in front so long). `groupLeft` counts those who wait. A group name with no row in the table: `left: 0`.

### 16.7 The meter of the second piece

`node tools/v2/balance3d.mjs --piece 2 [--diff …] [--fights …] [--gap 230] [--more '{"group":[["kind",x,z,wave]]}']`. The street, the side gate and the hill are the real areas; the convent is a plain floor of the room's size until it is built. 60 seeds; three values = beginner · usual · good. Red: seconds / health lost % / tries won %; story: seconds / health lost %.

| group | aim s | s, normal | lost %, normal | won %, normal | story | red |
|---|---|---|---|---|---|---|
| `st_deep` | 14 | 13 · 13 · 13 | 35 · 30 · 15 | 100 · 100 · 100 | 14 / 21 · 13 / 15 · 14 / 8 | 13 / 48 / 100 · 13 / 40 / 100 · 13 / 18 / 100 |
| `side_gate` | 8 | 5 · 6 · 6 | 11 · 10 · 8 | 100 · 100 · 100 | 5 / 5 · 5 / 5 · 6 / 4 | 5 / 18 / 100 · 5 / 11 / 100 · 6 / 9 / 100 |
| `hill_ghosts` | 14 | 10 · 12 · 12 | 29 · 26 · 15 | 100 · 100 · 100 | 11 / 13 · 12 / 13 · 12 / 8 | 10 / 33 / 100 · 11 / 28 / 100 · 12 / 18 / 100 |
| `hill_bend` | 15 | 14 · 14 · 16 | 15 · 23 · 17 | 100 · 100 · 100 | 14 / 7 · 14 / 10 · 16 / 9 | 14 / 24 / 100 · 14 / 23 / 100 · 15 / 23 / 100 |
| `hill_corpses` | 15 | 10 · 11 · 11 | 46 · 43 · 19 | 100 · 100 · 100 | 10 / 21 · 11 / 20 · 10 / 6 | 9 / 41 / 100 · 11 / 39 / 100 · 10 / 23 / 100 |
| `gate_corpses` | 28 | 23 · 21 · 20 | 57 · 44 · 18 | 100 · 100 · 100 | 23 / 31 · 23 / 24 · 23 / 12 | 22 / 67 / 85 · 21 / 57 / 88 · 21 / 23 / 100 |
| `wall_bones` | 14 | 16 · 17 · 17 | 40 · 31 · 16 | 98 · 100 · 100 | 16 / 16 · 16 / 10 · 17 / 13 | 16 / 54 / 100 · 16 / 42 / 100 · 17 / 22 / 100 |
| `court_well` | 16 | 11 · 12 · 13 | 32 · 27 · 21 | 100 · 100 · 100 | 11 / 10 · 12 / 14 · 13 / 8 | 11 / 48 / 100 · 12 / 31 / 100 · 13 / 23 / 100 |
| `cloister` | 28 | 18 · 19 · 20 | 49 · 51 · 31 | 98 · 97 · 100 | 19 / 22 · 19 / 18 · 20 / 12 | 18 / 63 / 95 · 19 / 53 / 95 · 20 / 47 / 95 |
| `ward_dead` | 16 | 14 · 15 · 14 | 45 · 39 · 14 | 100 · 100 · 100 | 15 / 25 · 15 / 18 · 14 / 6 | 14 / 57 / 100 · 15 / 49 / 100 · 15 / 17 / 100 |
| `corridor_maids` | 22 | 22 · 22 · 22 | 79 · 54 · 30 | 87 · 100 · 100 | 22 / 26 · 23 / 29 · 23 / 16 | 21 / 108 / 28 · 22 / 67 / 90 · 22 / 41 / 100 |
| `ward_ghost` | 5 | 4 · 4 · 4 | 1 · 1 · 0 | 100 · 100 · 100 | 4 / 0 · 4 / 0 · 4 / 0 | 3 / 1 / 100 · 4 / 1 / 100 · 4 / 0 / 100 |
| `chapel_bats_n` | 7 | 3 · 4 · 4 | 0 · 4 · 4 | 100 · 100 · 100 | 3 / 1 · 4 / 1 · 4 / 1 | 3 / 2 / 100 · 4 / 6 / 100 · 4 / 5 / 100 |
| `chapel_bats_s` | 7 | 3 · 4 · 4 | 0 · 5 · 4 | 100 · 100 · 100 | 3 / 1 · 3 / 1 · 4 / 1 | 3 / 2 / 100 · 4 / 6 / 100 · 4 / 6 / 100 |
| `mirror_maid_past` | 10 | 9 · 9 · 9 | 16 · 13 · 4 | 100 · 100 · 100 | 9 / 2 · 9 / 7 · 9 / 2 | 9 / 24 / 100 · 9 / 17 / 100 · 9 / 6 / 100 |
| `chapel_weep` | 60 | 40 · 35 · 33 | 2 · 8 · 6 | 100 · 100 · 100 | 45 / 3 · 35 / 3 · 34 / 2 | 45 / 7 / 100 · 35 / 8 / 100 · 35 / 9 / 100 |
| `chapel_door` | 14 | 7 · 7 · 8 | 18 · 13 · 10 | 100 · 100 · 100 | 6 / 7 · 7 / 3 · 8 / 4 | 7 / 26 / 100 · 7 / 15 / 100 · 8 / 11 / 100 |
| `door_guard` | 29 | 30 · 28 · 26 | 97 · 93 · 33 | 50 · 38 · 100 | 31 / 53 · 32 / 51 · 27 / 22 | 28 / 108 / 33 · 28 / 106 / 33 · 25 / 49 / 92 |

Falls over all of them, candles and all (the bride not counted): normal 2.1 · 1.1 · 0.0, story 0 · 0 · 0, red 2.9 · 1.8 · 0.0. What the four places ask for (most on their feet at once / time with one close behind him): street 3, two of them out of the alley behind · bridge 3 on a floor 170 wide, 8–28 % · gate 5, and a third of the time some of them stand stunned by the hand bell · sick room 1 at a time.

**Too short, and only more bodies help** (counts belong to the sheet and the areas): `gate_corpses` + 3 as a fourth wave → 29 · 27 · 27 s, but then tries won fall to 77 · 88 · 100 % at normal and 32 · 58 · 98 % on red; `cloister` + 1 nun and 1 soldier as a third wave → 22 · 24 · 25 s; never more than five on their feet in either. `chapel_weep`: candles 230 apart instead of 170 → 102 · 81 · 79 s (the sheet asks for 80–100).

### 16.8 Proofs

`play_seedrun.mjs` (18 fights × 10 seeds, 259,942 ticks of chapter 1 against `fixtures/seedrun_ch1.json`: **run it after every change in `src/v2/play/`**) · `play_rules_test.mjs` (the lines beginning with `P2`) · `play_rules_mut.mjs` takes each of those rules out of a copy once and demands that its line fails.

## 17. PIECE 2: Elsebeth, the Count's first bride (BRIDE, 2026-12-23) — `src/v2/play/bride.js`, `bosskit.js` (new), `lightables.js`, `sim.js`, `enemies.js`, `src/v2/game/chapter.js`, `bossmarks.js` (new), `stagecam.js`

**The fight.** Young (`e.bphase` 1) while one of the four mirrors (lightables of the group `KINDS.elsebeth.mirrors` = `bride`) is dark: her health stops at half. All lit: her true age (`bphase` 2), 1.2 s in which her health runs down to half, then act 2. Under 4 % she kneels for 12 s; the long bell beside her sends her, else she rises with 15 %.

| blow | id | wind-up | hurt | answer |
|---|---|---|---|---|
| lash | `lash` | 0.70 | 14 | lane 320 x 70, laid once, does not turn; roll, guard, parry (parry = the tie) |
| bloom | `bloom` | 0.80 each | 8 | 3 circles r 60 (5 in act 2), 0.25 s apart; not guardable |
| waltz | `waltz` | 1.0 | 13 | 3 circles r 120, 0.5 s apart, all on the floor from the first tick; guardable |
| last waltz | `lastwaltz` | 0.95 | 24 | 5 circles, 0.45 s apart, never two on one spot |
| out of the glass | `step` | 0.6 | 13 | circle r 90 before the mirror; only young, every 13-17 s |
| drain | `drain` | 1.6 | 19 | pulls him in from 330 at 90 a second, bursts at r 150; not guardable |
| bind | `bind` | 1.0 | 0 | only with `opts.bind`, once, at 15 % |

**ONE LIGHT, ONE MIRROR.** `castLight` lights only the nearest dark mirror (candles as before: all in reach). In her room they hang 170 apart and a light is 220 wide: without this two calls lit all four.

**States** (`e.state`) beside the usual: `sink` (0.5 s into the glass, `e.alpha` 1 to 0) · `gone` (1.2 s) · `tied` (1.2 s: with 0.6 nobody could read what to press; the scene writes it over the whips at every event `tie`) · `age` (1.2 s). `e.hid`: nobody can see or strike her.
**Clips asked for**: `float_idle hit_light stun bride_lash bride_cup bride_waltz bride_drain bride_bind bride_kneel bride_rise bride_age`.

**Events** (each once; the plain object is `{ id: 'elsebeth' }`): `bossClamp {id}` health stopped at half (at most every 4 s) · `bossAge e` · `refused (e, lit)` a mirror lit near her or a lit mirror threw her back · `glassIn / glassOut (e, x, z)` · `tie {id}` · `pull (e, 'in', hero)` · `bossBind {id}` · `bindBurn (e, thornsLeft 1..0)` · `bossUnbind {id}` · `mark (m, 'print' | 'on' | 'burst' | 'off')` · and `kneel`, `bossStagger`, `knell`, `bossDown` as the queen's.

**Marks** `sim.marks[]` (a fixed pool, no garbage): `{ on, by (e.id), seq, atk, x, y, z, r, n, phase 0 print | 1 fills | 2 burst | 3 fades, wait, tell, t, k 0..1 filled, age, hit }`. A circle always fills for at least `MARK_FLOOR` seconds, on every difficulty. `n` -1 = a ring that only tells (drain, bind). `src/v2/game/bossmarks.js` draws them; `Chapter.tick` drives it.

**`sim.bossState()`** has three more fields: `mirrors [lit, all] | null`, `look 1 | 2` (which of her faces), `bound`. `sub` is the name of her blow.

**Hooks of a kind** (any later boss): `top(S, e)` when made and after a fall · `onLight(S, e, L)` · `onCall(S, e)` · `onBell(S, e)` · `floor(S, e, dmg)` how much of a blow counts. `bosskit.js`: `attackRow`, `kneels` (kneel, rise, knell: the queen uses the same), `slips`, `layMark`.

**The bind (SERA-SWAP).** Off in the tree. `new Sim(world, hero, { bind: true })`: at 15 % she binds the hunter (`sim.br.held` 1): no input, no harm, health stops at 8 %. Each light that stands on her (`sim._call` -> `D.onCall`) burns the thorns (`bindBurn`), two free him (`bossUnbind`, she staggers 2.5 s). The second body who casts those lights is SERA-SWAP's.

**What the chapter remembers.** `ch.boss { id, of, hp, cur, lit[] }`, in the save only once there is one; the queen's `ch.queen` is unchanged. `ch.bossLit()` -> ids of lit mirrors | null (lights.js asks it when a room is built), `ch.bossLight(id)` for a mirror lit by somebody else. A fall: mirrors stay; young she stands at the top again, in her true age only a third of what he took since he last stood up comes back (AUDIT, round 5: `KINDS.elsebeth.keep` 0.67, red moon `keepRed` 0.5, never under `keepLow` 8 %; `S.br.last / stood`, bride.js `brideTop`). A crossing or a load: her health as it was. She wakes 0.7 s after the hero stands free in section `boss` (6 s while `ev4_bride_intro` has not been played, so that its trigger comes first).

**Measured after round 5's fall rule** (60 seeds, her real room, `--revive`; seconds / falls, everybody sends her): 보통 called: beginner 139 / 0.95, usual 124 / 0.42, good 111 / 0; with the bind 144 / 0.95, 130 / 0.27, 119 / 0. 붉은 달 called: beginner 161 / 1.70, usual 134 / 0.73; with the bind 157 / 1.38, 141 / 0.75. The table below is from before it.

**Measured** (`balance3d --piece 2 --fights bride --seeds 60 --mode fights`; falls with `--revive`; health 4900, his 167):

| difficulty | beginner s / lost / won at once / falls | usual | good |
|---|---|---|---|
| normal | 116 / 104 % / 8 % / 1.9 | 108 / 82 % / 67 % / 0.4 | 106 / 37 % / 100 % / 0 |
| story | 120 / 55 % / 100 % / 0 | 108 / 36 % / 100 % / 0 | 104 / 16 % / 100 % / 0 |
| red | with standing up again 70 % send her at all, 12.6 falls | 1.4 falls, all send her | 108 / 44 % / 100 % / 0 |

Red was measured again on 12-23 (120 seeds) after `redK: 0.9` on LASH and DRAIN (red only: lash 15, drain 21); before it was 53 % and 15.8 falls for the beginner, 2.0 falls for the usual player. Normal, the same day with the corners rule: beginner 106 s / 103 % / 8 % at once, usual 109 / 80 % / 75 %, good 107 / 38 % / 100 %. The whole chapter on red: beginner 12.5 falls, usual 2.0, good 0.

**Tools**: `bride_page.mjs` (lab2 with her put in; `--look` pictures of every blow, else a bot fights through the pad) · `bride_states.mjs` (falls, loads, crossings in her own room, 17 checks) · `play_rules_test.mjs` lines "P2 bride".

## 18. Corners (2026-12-23) — `src/v2/play/nav.js`, `Sim.shut`, `TUNE.corners`

An enemy used to walk straight at him and to strike once it was near enough, a wall between them or not: behind a door jamb it stood for ever, and through a thin wall it struck.

- **`sim.shut(e, dt)`** is asked first by the minds `melee`, `ranged`, `ghost`, `nun` (and `maid` through `melee`); a new mind that walks on foot asks it too: `if (sim.shut(e, dt)) return;` before it turns to him. Every eighth tick it looks whether a body 11 px to each side of its middle has a free way to him at the height of 56 (`sim.clearWay`). When it has had none for 0.35 s, or was stopped three times within four seconds, it goes the way round until the way is free again.
- **`e.walled`** = something stands between them and it is not yet as near as it can come: no attack is begun (a blow through a wall, a bolt at the stones).
- **`nav.js wayRound`**: a flood from his feet over squares of 8 px, 468 px to every side, for the walker's own width; steps up to `STEP_UP`, down to `STEP_DOWN`. 0.2 to 0.5 ms a search in node, at most two a second, only while somebody asks; nothing is allocated after the first. Farther off than 468 px it walks straight on as before.
- **No way on foot** (a wall without a door, a gate that is shut): it waits on its side.
- **Chapter 1** changes where something tall stood between them. 100 seeds of every fight, normal: nothing moves by more than 5 points of health; the square's five are 4 s shorter for a beginner (nobody hangs behind the well any more), the grave ghosts cost him 12 instead of 17 % (no swoop through a stone). `TUNE.corners = false` gives the old chapter 1 bit for bit: `play_seedrun.mjs` turns it off and stays 180/180.
- **Check**: `node tools/v2/corner_check.mjs` (in `chain.mjs` as `corners`): in every area an enemy is put behind something, he stands still, it has 14 s to strike once. Before: about one in ten never did. Now none of 1500.
- **Cost** (`play_alloc.mjs --only=fight`, the same machine, corners off / on): the graveyard with 17 alive 122 / 134 µs and 4.8 / 5.2 KB a tick, Eshville 1697 with 21 alive 128 / 142 µs a tick; six kinds in an open yard 4.6 / 5.8 µs.

## 19. PIECE 2: who is played — the hunter or Sera (SERA-KIT, 2026-12-23) — `src/v2/play/heroes.js` (new), `moves.js SERA_MOVES`, three places in `sim.js`

The rules and the body are there; **the game does not play her yet** (`can:playAs` stays false until SERA-SWAP). The hunter goes through one comparison at each of the three places and is bit-equal (`play_seedrun` 180 of 180).

| call | what it does |
|---|---|
| `new Sim(W, hooks, { hero: 'sera' })` / `sim.setHero(id)` | who plays this Sim: for an area, or while the story holds |
| `sim.swapHero(id, at)` | the same in a fight: same health, same enemies, no new Sim. `at = { x, z }`: she stands there and his place is kept in `sim.duo.away { on, x, y, z, dirX, dirZ }`; `swapHero('kael')` puts him back on it. `false`: no such kit, or the hero lies dead |
| `sim.kit` | the row of `KITS`: `.id .model .weapon .grip .bell .guard .whip .gauge` - the pad, the bars and the scene ask here |
| `sim.setCaller('sera', level)` | must be set while she plays: the dome's radius is that of the call at her level (190 / 220 / 250) |

- **Three blows** `SERA_MOVES`: 0.7 of the whip's reach, 0.85 of its damage, no tempering. The third is an arc of 150 degrees, r 120: every ghost in it is seen and stands still for 0.6 s, on the tick of the blow.
- **The dome** is on the skill button: at her own feet, 5 s, then 4 s of rest, no gauge. Candles inside catch, ghosts inside stand still, others stagger, the bride staggers once a dome.
- **She has no** guard, parry, bell, whip rings or lantern stands. A roll with the stick at rest goes the way she looks. The bell's place gives the event `noBell {}`.
- **Events**: `heroSwap { from, to }`, `noBell {}`.
- **The bind** (`opts.bind: true`): on `bossBind` call `sim.swapHero('sera', { x, z })` at the south door. The bride keeps to LASH and BLOOM at 0.85 of her pace. With the second dome on her the rules put him back on his ground themselves, the bride 100 px before him, 2.5 s without a will. A fall of hers is his fall: the bind begins again.
- **Whoever swaps** changes the body at `heroSwap`, draws the hunter at `duo.away` while `away.on`, hides the whip and, while `kit.gauge === false`, the call's aim ring.
- **Bots and measures**: `seraBot(sim, inp, st)` in `tools/v2/play_bot.mjs` (the bind); `node tools/v2/balance3d.mjs --piece 2 --fights chapel_sera [--slv 1|2] [--wind 1]` (the real chapel). 100 seeds, normal, level 1: usual player 60 s, beginner 93 s, no falls. The bind: 60 of 60 done in 11 to 14 s.
- **Tests**: 18 lines "Sera" at the end of `play_rules_test.mjs`.

## 19b. One who fights beside the hero (MEND 3, 2026-12-24) — `sim.js lash`, `game/duo.js Watch`
`sim.lash({ x, y, z, dirX, dirZ }, reach)` → how many were struck. Everybody the lash passes over (within `e.r + 16` of its line, up to `reach`) takes half a common blow (`ALLY`, `mv.ally === true`) and is driven back. It fills no gauge and stops no time; the
scene shows it with its own light, sound and a paler number, without shaking the picture or the phone (`_strike(…, quiet)`). Kael uses it while he holds the chapel's west door and Sera is played: he strikes whoever comes within 215 px, about every two seconds.

## 20. The bell strikes, and the great blow 「만월의 종」 (2026-12-24) — `src/v2/play/ult.js` (new), `tune.js`, `sim.js`, `heroes.js`

**The short bell is a blow** (`TUNE.bellHit`; off = the game before, bit for bit). At `echoAt` (0.2 s, event `bell`) a ring begins to run over the ground: `sim.rb { on, t, x, y, z, r }`, `r = t × TUNE.bellV` (1180 px/s) up to `echoR` 260. Whoever it reaches is struck on that tick: row `BELL_ROW` (`mv.id 'bell'`, weapon `'bell'`), about 9.

| who | what the ring does |
|---|---|
| a small one | thrown straight away from him about 70 px (`bellPush`), 0.35 s without a will: a wind-up is broken |
| a hidden ghost | shown and struck on the same tick |
| one that flies | falls and tumbles 0.7 s |
| one with balance (`poise`) | flinches, loses `poiseBell` |
| a boss | takes the damage; only her own `onBell` answers |
| behind a solid wall · asleep for the story · in the ground · kneeling | nothing |

A press while he is being thrown back is kept (`sim.rb.keep`, 0.5 s) and rings when he is free. It fills no gauge and no push goes over an edge or into a thing. The long press is as before. Sera has no bell.

**The great blow** (`TUNE.ult`; `on: false` = the game before, bit for bit). `inp.ult` with three cells full (`TUNE.ult.cells`; the moon stays three cells wide when the second road bell gives him a fourth: that one is one light of Sera's that does not put the moon out), on the ground, whenever a call could go - and out of guard, of the end of a blow, of a held charge, of being hurt. Three cells are spent at the press.

| s after the press | beat | worth × `dmgBase` |
|---|---|---|
| 0 | `start`: `hero.act 'ult'`, `sim.U.freeze` | |
| 0.56 · 0.92 · 1.28 | `toll` | 1.6 each, on everyone reached |
| 1.5 to 1.98 | `lance` × 12 to 24, faster and faster; at most 4 for one body, the others fall round him | 1.0 each |
| 2.14 | `slam`: the night goes on, breakables within 260 break, hostile shots within 460 go out | 13 |
| 2.44 | the stick or a press ends it early | |
| 2.5 | `end` | |

- **Whom it reaches** is settled at the press: living, awake (or free to wake), within 460 px, 120 below to 200 above, not behind a wall, a floor, a closed door or gate or a small house. What merely stands about (a well, a statue, a brazier, a lamp, a fence, a breakable) shelters nobody (`bars` in ult.js; the same for the ring of the bell). `sim.U.E`, the nearest first.
- **`sim.U.freeze`**: enemies, shots, lights, waves, wind and marks stand still from the press to the slam. Their pictures must stand still too. The hero cannot be touched until 0.6 s after the end.
- **Nobody dies before the slam**: tolls and lances leave 1 of health (the number passed is what they were worth). What a boss does at a threshold - the flight, the kneel, the bride's steps - happens after the slam.
- **Nobody reached** (`sim.U.n` 0 from the press on: they stood too far off, behind a wall, or the bride had stepped into a glass): it goes as usual, and at its end the moon comes back.
- **Cut** (a talk or a cut scene holds him, `swapHero`, `sim.reset()`, the scene leaves the place: `sim.cutUlt()`): before the slam the moon comes back. Event `end` 1. A save written before the slam holds the moon too (storyhost.js `compose`); `gotoArea` cuts first and reads what is carried after that. A fight won by the slam whose end was not told yet (`ult.won`) is told when he stands in that area again (`_owe`).
- **The blows** come as the event `hit` after the event `ult` of the same beat: rows `ULT_ROWS` (`mv.great === true`, ids `ult.toll` `ult.lance` `ult.slam`).
- **For the button**: `hero.ultK` 0..1, `hero.ultOk` (does not flicker while he rolls or jumps), `sim.caps.ult`.
- **The moon**: a blow fills it by about 0.13; the last cell fills at `TUNE.ult.last` 0.6 of that, so 28 blows in all. Gifts and parries count in full. The great blow fills nothing.

**Measured** (`balance3d.mjs`, normal, 50 seeds in chapter 1 and 25 in chapter 2, player "usual"; `--ult 0` = never, `--ult 1` = the moon is always kept for it):

| fight | without | with |
|---|---|---|
| square, 5 enemies | 15 s | 12 s |
| grave-keeper armour | 30 s, won 42 % | 22 s, won 90 % |
| queen, three parts | 71 + 40 + 38 = 149 s | 56 + 31 + 32 = 119 s |
| bride with the bind | 122 s | 99 s |

One great blow: soldier, corpse, nun, ghost, bat, mage, maid fall; the armour loses 253 of 520; the queen 231 of 4500; the bride 240 of 4900.

**The bell against the whip** (damage in a second of his time, enemies packed at 85 px): one 18 to 53 · three 49 to 94 · five 82 to 142. By damage alone the whip stays ahead of it; the bell is for what the whip cannot do: it reaches all of them at once at 260 px, breaks what they wind up and throws them off him.

**Tests**: 39 lines "BELL" and "GREAT BLOW" at the end of `play_rules_test.mjs`. `play_seedrun.mjs` turns both flags off. The model players and both chapter bots use both.

## 21. PIECE 4: iron, the brothers, the relief, the chain smith, things that move (IRON-RULES, 2026-12-24) — `src/v2/play/iron.js`, `forge.js`, `movers.js` (new), `sim.js`, `ally.js`, `enemies.js`, `motion.js`, `ult.js`

Proof: `node tools/v2/forge_rules_test.mjs` (a line for each rule, 1,000 blows on each foe in each state) · groups of the sheet: `node tools/v2/balance3d.mjs --piece 4 --mode fights --seeds 20`. A place without these kinds and lists plays bit for bit as before (`play_seedrun.mjs --against`).

### 21.1 Black and glowing iron (`iron.js`)

- `e.glow` 0..1. A blow is worth `0.35 + 0.95 * glow` of itself on him (black 0.35, glowing 1.3). It glows by itself (the seam rises over the last 0.6 s before his strike, stays 1 through strike and recover) and for 1.7 s after a parry, a ring of the bell, Bran's landing or his great answer, a run into a wall (`heatUp(sim, e, secs)`). It fades in 0.6 s. `e.heat` is another thing (blows in a row). Every foe has `e.glow` (0 for all others); the game lays it on `actor.opt.heat`.
- Every blow is answered: `glowHit { id, glow, low }` from 0.5 up, else `ironHit { id, glow, low }` (id = `e.id`; low = he kneels, sleeps or is being relieved: nothing was taken). Both beside the common `hit`.

### 21.2 The six brothers (`forge.js`, kind `ember_knight`, spawn row `brother: 'rolf' | 'ian' | 'dit' | 'bern' | 'loren' | 'markus'`, `face: [x, z]`)

`e.brother` (undefined on everybody else), `e.def` = the row of that one (`KINDS.ember_knight.forms[brother]`; `mad` = Dit when Ian is down). `e.low` = he is out of the fight: no lock, no aim, no blow takes anything, nothing pushes him. `e.state` then says which: `down` (on his knee) · `given` (Bran's fist on his breast, 1.6 s) · `up` (rises, 1.3 s) · `home` (walks to his post) · `post` (sleeps standing, `e.active` false).

- **At the end of his health** he kneels. `sim.setReliefs(false)` (before Bran is free): he rises after 3 s, walks home, sleeps: `backToPost { id }`, no kill, and neither sight nor `sim.wake` nor the scene's `active = true` wakes him. `sim.setReliefs(true)`: `e.kneelRelief` runs from 8 s down; Bran called within 230 goes to him, no cell, no rest; Bran himself: bell or skill within 110 (`sim.relief(sim, hero)` -> true = the press was for that). Then state `dead`, `e.empty = true`, `kill`, and `relief { id, n }`. Missed: he rises with a third.
- `sim.toPost(id)` puts him to sleep at his post at once, without an event (after a load). `sim.reliefs`, `sim.relieved` are first read from `W.flags` (`p4_bran_free`, `p4_*_sent`).
- A fall: he who slept sleeps on; he who knelt stands at his post with a third; a relief that has begun is finished.
- Bern's helpers (a later `wave` of his group) come at the first blow he takes.
- More events: `kneels { id, by, relief }`, `risesAgain { id, by, home }` (id = brother, by = `e.id`), `shieldTurned { id }` (the ring has turned Dit's shield). None of them is `kneel`: that is the queens'.

### 21.3 The chain smith (kind `chain_smith`)

`sim.chain` is the one hook that can be in the air, one object for ever: `{ id (smith, -1 = none), state, x0 y0 z0 (his hand), x y z (the hook), dirX dirZ, k 0..1 (in this state), t, reach }`. Event `hook(sim.chain, state)`: `tell` (0.8 s: draw the red line from x0,z0 along dir, `reach` long, 36 wide) · `out` · `haul` (the hunter comes in 160 px) · `held` (slack on a guard) · `reel` (he is torn forward himself) · `back` (drawn in over the floor) · `off`. The hunter's own hook event is `hook(hero, hk, 'throw' | 'latch' | 'land')`: tell them apart by the type of the second argument. `hookHeld { id, by: 'guard' | 'parry' | 'blow' | 'bran' }`. `e.bare > 0` = empty-handed (2 s; blows count 1.3; only now he stamps).

### 21.4 Things that move (`movers.js`)

`sim.mv` = null without lists, else `{ leans, plates, grates, flames, still, heat, smith }`; rows = the area's rows plus `k` 0..1, `on`, `done`, `state`.

| list | from | state | k | more | event |
|---|---|---|---|---|---|
| leans | `W.leans` | rest · push · slide · home | way slid | `p` how long he has leaned, `boxes`, `floor` | `leanGo { id }` it starts · `lean { id }` home |
| plates | `W.plates` | idle · half · open | of the common second | `lit[i]` for `ids[i]` | `plates { id }` · `plateShut { id }` one alone for 3 s |
| still | `W.stillFires` | still · thaw · out | burnt down (1.4 s) | | `thaw { id }` at the start |
| heat | `W.heats` or `sim.setHeat(row)` | cold · white · wait · done | how white | `n` blows, `t` | `heat { id, n }` · `heatDull { id }` |
| grates | `W.grates` | up · warn · down · still | 0 up .. 1 down; while it warns it shakes between about 0.06 and 0.11 | `wk` 0..1 how far the warning has run · `half`, `dh` half its width and depth · `gy` its floor | |
| flames | `W.flames` | off · warn · on · out (for good) | how high it stands | `wk` · `gy` · `split` = null or `{ x, z, w, l }` the shield that parts it and the free box round it (w across, l along the way) · `n` gusts held | `gustHeld { id, n }` · `flameOut { id }` |

A row with `when` is off until `sim.setWhen(id, true)`. A row whose `flag` stands is done. The rules own the boxes of the slab, the seat and the still fire (found by `box.part === row.part`); a stone that is home is a floor at its `top`. A stone pushes the hero along and waits when he cannot give way. `heats` row: `{ id, x, z, w, d, y?, when?, flag?, times? }`, x and z the least corner of the anvil.

**The falling grate** (x, z its middle; `w`, `d`, `up` 1.6, `warn` 0.8, `down` 1.2, `dmg` 12, `lag` = its round begins so much later, else 0.3 s a row). Down it is a wall (box `_grate_<id>`). Who stands under it takes 12 once and is set back to the side he came from; while a body is under it, it rests on that body (k 0.42) and is no wall: nobody is ever inside it. It falls on no foe. Condition gone: `still`, it hangs open.

**The breathing fire** (`x0`, `x1`, `z`, `d` 120, `on` 1.6 s, `off` 1.4 s of which the last `warn` 0.5, `dmg` 14, `push` 60, `last`). All of an area breathe in step and begin with the pause, after every fall too. It burns from k 0.55, throws him to the side he is on, always out of its box, and no roll of his is needed: a roll passes it. Foes are not hurt. **The lee** (`FIRE.lee` 160 x 200) round Bran who was called and stands in its row: nothing burns there; a stick held straight against his back leads the hunter round him (`ally.js`). **Bran played**: behind his raised shield nothing burns, 0.2 s in it is a gust (`gustHeld`, one ray). The `last` fire then never pauses, lets him no further than its rim and gives a ray a second until the six shields of the great blow reach it (700 px): `out`. For the hunter the last one breathes like the others.

`FIRE`, `GRATE`, `STROKES`, `GUEST` hold the numbers. All clocks stand while `sim.hold`.

**The smith at the count's chain** `sim.mv.smith` = null or `{ id: 'chain', group, x, z, n, wait, k, state, t, clear }`, made when the area has the group `chain_waves` (table `STROKES`). x, z = the guest `smith` when there is one. state `off` (they are not awake) · `work` · `wait` · `done`; k 0..1 = the hammer goes up (0.7 s, the blow at 1). He strikes when the room has been empty for 1.0 s, or 22 s after his last stroke with nobody within 120 of him (never the third: that one falls in an empty room). `stroke { id, n }` on the tick of the blow, n 1..3. **Each stroke calls the next wave of the group**; no wave of it comes by itself. Nobody can hurt him. After a fall n is 0 and the whole group stands up again, the dead ones too: so the group must not be written into the night's memory before `p4_chain_cut`.

### 21.4b Guests (`guests.js`)

`sim.guests = [{ id, x, z, r?, on? }]`, filled by the scene from the people of the area; keep the objects and move their numbers. A spawn row with `goes: '<id>'` walks to that guest and strikes at him with his first blow: it hurts nobody, `guest { id }` is said on the tick of the blow. `e.visit` = he is at it. At most two at once; the others, and everybody when that guest is not there or `on` is false, go for the hunter. Struck by the hunter he turns to him for good; 3 s against a thing: he gives up. After a fall he goes again.

### 21.4c After a fall

`sim.respawnAt(x, z, y, cells)`: cells (a candle's `cells: 2`) = so many cells of resonance he has when he stands up there. Without it none, as ever.

### 21.5 Bran's levels

`sim.setCallLevel('bran', 1 | 2 | 3)`: stands 4 / 4.5 / 5 s, rests 5 / 4.5 / 4 s, his answer reaches 180 / 200 / 220. `sim.reset()` and a new life clear the ally that stood there.

### 21.6 What a kind's row may answer (for a captain; `registerKind(id, row, mind)`)

- `armor(sim, e, mv, factor)` -> the share of the blow he takes. factor = what the common rules would say (1; 1.3 from behind or reeling; `armorFront.k` on a shield). The common factor is then not laid on. Called for each blow, the great blow's too: emit the answer here.
- `floor(sim, e, dmg)` -> what may be taken (a bar that stops) · `onGuard(sim, e, atk, who, r)` who `'hero' | 'ally'`, r `'guard' | 'parry'` for the hero; true = answered · `onHurt(sim, e, atk)` his blow has struck the hero
- `onHaul(sim, e, atk, who)` an attack with `chain: true` met Bran (called: who = the ally; played, on his raised shield: who = the hero) · `onWall(sim, e, what)` an attack with `charge: true` ran into something: `what` = part or name of the box, `'wall'` without one · `onFall(sim, e)` the hero falls
- In an attack row (all of it in 21.9): `snap` (s) = the picture's stroke begins so much before the blow counts, so the iron is at him at the tick of the hit (brothers and hammer 0.08, stamp 0.06; without it the clip's `strike[0]` is the tick of the hit). A row with `snap` (0 too) is never shortened under 0.45 s by a red night (or stays as it is when it is shorter).
- `tick(sim, e, dt)` before everything else of his turn, true = the turn is over (call `tickIron` here if he is of iron) · `again(sim, e)` after a fall · `give` = how far a blow moves him (0..1), when that is not `1 - weight`.

### 21.7 Three small things of round 3 (HOLD)

- `sim.restK` (absent or 0 = 1): the pause after a call is multiplied by it when it is paid (`ally.js`). The story writes it, nobody else.
- The captain before he kneels (`gareth.js`, `ASIDE`): when he would kneel close behind the anvil (|dx| < 135, 30 before to 250 behind it) he first reels out to the side for at most 0.9 s, 230 px a second, so that the kneeling man is seen. Nothing hurts in that time.
- The event `shove` with `'thrown'` (great shield) is what the game turns into `play.throwBack`.
- The rule event `boss.phase` `{ boss, phase: 2 | 3 }` (the captain) is handed on by `index.js` under its own name as well as `play.boss.phase`: the rows `ev6_captain_2`, `ev6_handover`, `ev6_handover_cut` listen to `boss.phase`.
- The captain's blows, softer than the sheet's 8.1 (24 December, measured at 200 health): `cut` 14 (16), `shoulder` 10 (12), `charge` 20 (23). Nothing else of him was turned.
- Whom the button calls (`ally.js look`): the captain awake -> Bran, always; else a brother on his knee before any half sun, however near; else the nearest half sun / Sera's flame; else the last one called (`chooser.pick`, now set by a short press too, not only by the wheel).
- `ally.js round()`: Bran's own box is laid aside while the ground round him is looked at, so his landing blow reaches the foes beside him.

### 21.8 Bran as the one who is played, against the captain and the brothers (ROUND 4, BRAN-SWAP)

- `sim.setHero('bran')`; his rays are `sim.bran.rays` (0..5), `sim.bran.up` = with how many he stands up (3 in the captain's third part). A press of `inp.dash` raises the shield, `inp.guard` keeps it up.
- `TUNE.bran.meet`: a run (`atk.charge`) that ends on the held shield -> the hero's act `shove`; a press of the attack after 0.3 s -> `heave` -> event `shove` `'thrown'`. `light` 1.8: whoever is no boss flies that much further (150 px, the captain 84).
- A kind's row may answer `onOath(sim, e)` (the great blow has reached him). The captain: the light opens the collar when his charge runs at Bran or when two charges are met.
- The captain's part III with Bran played: three charges (held and thrown back, parried, the great blow); a miss costs health and the charge comes again; `cut` and `shoulder` at 0.85 of their pace; the bar stops at 4 % until the third is met; a fall begins the part again.
- The great blow carries small foes (weight under 0.5, no boss, no elite) 30 px ahead of the wall until the hammer.
- The last fire of the corridor (`flames` row `last: true`) goes out by his great blow only after his shield has held it for one ray (`q.n` > 0).
- The shield standing in the floor (act `plant`) holds a charge by itself: `R.set`; the finger need not stay down as it must for the held shield (`R.held`).
- The great blow turns to the foe he has in mind (`h.lock`), else to the nearest, as far as the seven run (`TUNE.bran.oath.far`). If it reaches nobody and puts out no fire (`R.won` false) the rays come back.
- The captain's hot rim does not burn while the two stand shield against axe (`S.meet`) or while he is thrown.
- ROUND 5 (HAND): `c1` .36 s, `c2` .35 s, the next blow is taken 0.21 s after each (13 ticks, as the hunter; before: 16). A press while his hands are full (plant before `plant[0]`, the bell before `bronze[1]`, a guard tap in the air) is kept (`keep()` in bran.js) instead of lost. The table of every press, Bran beside the hunter: `node tools/v2/hand_clock.mjs`.
- `knockdown` of `bran` is `death_front` (oathclips.js): he goes down forward. Stances in oath.js: `blow` (first blow), `plant` and `guard` keep the hammer behind the shield, the riposte ends in `guard`.

### 21.9 A blow counts when the iron is there (CONTACT, 24 December)

Before: the box of a blow was open from the first tick of `strike`, so a thrust from far off hurt while the weapon was still a step away. Now three things belong together, and `tools/v2/blow_check.mjs` (3 s, no browser, in the release chain) measures them for every row of every kind from every distance at which that kind begins the blow: the weapon may be at most 38 px from his middle on the tick that counts.

- **The stroke of the picture** begins `snap` (rows of the brothers, the smith, the captain) or `arrive` (older rows) seconds before the count.
- **The step**: `stepLead(a)` (tune.js) seconds before the count the body begins to move: `a.stepT`, or else `snap`/`arrive`; 0 without a `lunge` and for a charge. `lunge` px are covered in `stepLead + strike` seconds; he stops 12 px before the body he strikes, ghosts go through. motion.js: the front foot lands before the step ends, the hind foot is drawn after it.
- **`iron`** (px) = how far before his middle the end of the weapon is during the stroke. The blow counts from the first tick on which the hunter's near side is within it (straight on, or all round for an arc). Rule of thumb: `iron + lunge + 18` is not less than the upper end of `range`, or a blow from its far end never lands (play_rules_test, "CONTACT").
- **`over`** (s, optional; 25 December) = so long after the count the stroke has gone by and hurts nobody any more. A swing that passes in two ticks needs it: at the far end of its range the hunter came within `iron` one to six ticks late, when the hammer was already at the ground, and was hurt by nothing. Rows with it: both blows of Ian, Dit's push and second blow, Markus's first two, the smith's hammer, the captain's shoulder (0.02 to 0.034). They step earlier or farther instead (`stepT`, `lunge`), so that a hunter who stands still is met in time; who walks back out of the last few px is missed.
- A blow that has landed ends the step. `TUNE.stepIn = false` puts the old way back (play_seedrun compares with the old runs so).
- A new row: write `range`, `lunge`, `clip`, `snap`; run `node tools/v2/blow_check.mjs --only <kind> -v`; put `iron` where the weapon ends at the count; look at it with `blow_look.mjs`.
- The heroes' own blows: `hit[0]` (rules) is the tick that counts, `strike[0]` (picture, clip seconds) is what the clip shows then. Sera's third blow came three ticks late and has a `strike` of its own now.
- `BRAN_MOVES.c2`: reach 92, half width 74.
- Tests: `tools/v2/bran_rules_test.mjs` (section 11), `tools/v2/bran_walk.mjs` (both stretches in Node), `tools/v2/bran_swap_states.mjs` and `tools/v2/bran_look.mjs` (the page).

### 21.10 What a blow weighs in chapter 5, and three small rules (BALANCE, round 5)

- **`WEIGHT` in `difficulty.js`**: damage by the group of the foe, times this, after the difficulty; `atkOf(a, group)` gives the heavier copy (made once). Groups that are not named count 1, so chapters 1 and 4 are untouched (play_seedrun). `WEIGHT_RED` once more under the red moon. A shot takes the damage of the blow that throws it, so it is weighed too. A new group of chapter 5 gets its row there, never a new health.
- **Bran in the lane** (`ally.js`): against a foe whose running blow has `charge: true` he lands in the lane, before the foe (`lane`), and looks for him over the whole `range` of the run (`far`); only if there is no room anywhere in it, elsewhere. `runs(S)`: while somebody runs at the hunter a strike does not take the carried press for a call back.
- **`clasp`** says who opened it: `{ id, n, by: 'bran' | 'hero' | 'wall' }`. Open for 4 s by Bran, 2.6 s by a stone, 2.2 s by the hunter's parry.
- **`TUNE.bran.hide`** 0.75: what goes past his shield costs him a quarter less than the hunter.
- The meter: `balance3d.mjs --piece 4 --cut 0` plays Bran in the corridor and in the captain's third part; `--only stone|parry|bran` = one answer to the captain's charge; `--solo 1 --fights solo_rolf,...` = the six brothers one by one; `rest: 1` in STEPS4 only where a candle really stands.

