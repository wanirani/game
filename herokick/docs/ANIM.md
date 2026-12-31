# 풍운축구 — 애니메이션 계획 (ANIM)

> 배정표 `tools/pipeline/clip_plan.json` · 검사 `node tools/pipeline/validate_clip_plan.mjs` · 클립을 만드는 도구 `tools/animlib/` · 게임에서 읽는 쪽 `src/gfx/animlib.js`
> 이 문서의 표는 배정표에서 뽑았다. 둘이 다르면 배정표가 맞다.
> **검수(2차)를 마쳤다 — §12.** 검수에서 `punch1` · `punch2` · `header` · `gk_dive_r` 을 다시 만들고 접촉 시각 · 방향 · 배속을 고쳤다. §11 의 표와 숫자는 검수 뒤의 값으로 갈았고, §1–§9 와 다르면 §11 · §12 가 맞다.
> **46개를 모두 샀다.** §1–§9 는 사기 전의 계획(자르는 시각은 미리보기에서 잰 어림값)이고, 사서 만든 결과 — 최종 클립 표 · 품질 판정 · 계획과 달라진 곳 — 는 **§11** 에 있다. 둘이 다르면 §11 과 `assets/clips/index.json` 이 맞다.

## 1. 한눈에

> **시험판 12 에서 공을 차고 받고 기뻐하는 동작을 모두 새로 지었다 — 14장.** 이 장부터 13장까지는 그 전의 기록이다.

- 게임 상태 **90개**와 필살기 발동 동작 **11 + 6 + 5 + 5개**를 모두 클립에 이었다.
- 이미 있는 것: 옛 공용 묶음 71개 가운데 **50개**를 그대로 쓴다. 여기에 시범 영웅(이순신)을 리깅하며 산 410 Kick_a_Soccer_Ball 로 만든 `shot` 과 그 다른 이름 `pass`.
- 새로 살 것: Meshy 액션 **46개** → 게임 클립 **51개**. 좌우 거울상 8개는 사지 않는다.

| 우선순위 | 뜻 | 액션 수 | 크레딧 (8 × 수) | 슬롯 |
|---|---|---|---|---|
| 1 | 꼭 — 기본 조작(3연타 · 어깨치기 · 슬라이딩 · 스핀 무브), 골키퍼 기본, 발동 11종의 전용 동작 | 22 | 176 | 1–22 |
| 2 | 되도록 — 대체 클립이 있지만 사야 제대로 읽히는 것 (드리블 달리기 · 준비 자세 · 헤더 · 세이브 2종 · 돌파 3종 · 수비 1종 · 피격 3종 · 세리머니 2종) | 16 | 128 | 23–38 |
| 3 | 있으면 좋음 — 세리머니 · 승리 · 도발 · 칩 · 뒷걸음 · 변주 | 8 | 64 | 39–46 |
| 합계 | | 46 | 368 | |

- (계획 당시) 아직 한 개도 사지 않았다 — 지금은 46개를 모두 샀다 (§11). 이 문서의 §1–§9 는 계획이고, 사는 일은 영웅을 리깅하는 쪽이 한다 (PIPELINE.md ⑤: 영웅 한 명에 클립 하나, `animation_action_id` = 그 영웅이 받은 슬롯의 `actionId`).
- 영웅은 40명이고 한 명(이순신)은 이미 리깅했다. 남은 39명으로 **슬롯 1–39** (우선순위 1 · 2 전부와 3의 첫 개)를 산다. 슬롯 40–46 은 리깅을 따로 더 해야 살 수 있고(한 번에 8 크레딧), 사지 않아도 대체 클립으로 게임은 돈다.
- 슬롯 순서가 곧 사는 순서다. 중간에 멈춰도 앞 슬롯만으로 조작이 성립하게 순서를 잡았다 (1–5 격투 · 태클, 6–18 발동 동작과 골키퍼 다이빙 · 캐치, 19–22 기 모으기 · 골키퍼 나머지 · 옆걸음).

## 2. 고른 방법과 기준

1. BRIEF 4 · 5 · 5.1 장과 GDD 6–10 장에서 필요한 상태를 뽑았다 (GDD 의 프레임 표 · 공중 동작 표 · 필살 돌파/수비 표 · 골키퍼 장).
2. 옛 묶음 71개에서 먼저 찾았다. 칼을 쥔 손 모양이 드러나는 것은 빼고, 이동 · 피격 · 마법 · 이야기 동작을 우선 썼다.
3. Meshy 라이브러리 **678개 전부**를 번호순으로 넘겨 받아 `tools/pipeline/meshy_actions.json` 에 적어 두었다. 이름으로 고른 후보 **257개**의 미리보기 GIF 를 받아 판(contact sheet)으로 만들어 눈으로 보고 골랐다 (`tools/pipeline/.work/_previews/` — 깃에는 넣지 않는다. 다시 만드는 법은 10장).

고르는 기준:

- **멀리서 읽히는가.** 카메라는 멀리서 비스듬히 내려다본다. 팔다리가 몸통 밖으로 크게 나가거나 몸 높이가 크게 바뀌는 동작을 골랐다. 제자리에서 윗몸만 움직이는 것은 뺐다.
- **짧고 타격 순간이 뚜렷한가.** 게임은 클립을 틱 수에 맞춰 늘이고 줄인다 (`timeForImpact`). 그래서 길이보다 "어느 순간이 접촉인가"가 또렷해야 한다. 2.5초를 넘는 것은 쓸 구간만 자른다.
- **빈손으로 말이 되는가.** 미리보기에 칼 · 방패가 보여도 산 클립에는 소품이 없다. 다만 손이 무기를 쥔 채 굳어 있는 동작은 피했다.
- **기본 동작과 필살 동작이 겹치지 않는가** (BRIEF 5.1). 기본 슛은 디딤발 인스텝(410), 기본 발리는 한 발 딛고 높이차기(218), 기본 오버헤드는 두 발로 서는 뒤공중제비(452)다. 필살 발동 11종은 전부 다른 원본이고 실루엣이 다르다 (4.1절의 표).
- **한 번 사서 여러 번 쓰는가.** 198 → 잽 · 훅 · 어퍼컷, 280 → 줍기 · 던지기, 218 → 돌려차기 · 발리, 452 → 오버헤드킥 · 세리머니.
- **독창성 · 건전함** (BRIEF 2장). 실제 안무를 가리키는 춤(74 Gangnam_Groove, 596 ymca_dance 등)과 목을 긋는 몸짓(411 Neck_Slashing_Gesture)은 쓰지 않는다.

시각에 대해: 미리보기 GIF 와 산 클립의 시간축은 같다 (410 으로 확인: GIF 1.64초 = 클립 1.633초). 다만 판에서 눈으로 잰 값이라 **±0.15초**의 오차가 있다. 배정표의 `cut` 은 그래서 앞뒤로 여유를 두었고, 사고 나서 다시 잰다 (9장).

## 3. 상태 표

> 시험판 12 에서 축구 동작을 새로 지었다. 아래 표는 바뀐 줄을 새 클립으로 갈았다. 고르는 법과 숫자는 **14장**. 옛 클립은 묶음을 못 받았을 때의 대신과 격투 · 필살기에 남는다.

"못 샀을 때"는 그 클립이 아직 `index.json` 에 없을 때 대신 틀 클립이다 (배정표의 `fallback` 을 끝까지 따라간 것). 대신 트는 일은 `build.mjs` 가 한다: 그런 이름은 `index.json` 에 `{n, alias:<대신 틀 클립>, fallback:true}` 줄로 들어가므로 게임은 처음부터 마지막 이름으로 부르면 된다. 대신 트는 중인지는 `lib.has(이름)` 이 아니라 **`lib.meta(이름).fallback`** 으로 안다 (`has` 는 참이다). 못 쓸 동작이라 대신하는 줄에는 `bad:true` 도 붙는다 (§11.3).

### 이동

| 상태 | 클립 | 어디서 오나 | 못 샀을 때 | 메모 |
|---|---|---|---|---|
| `idle` | `idle` | 옛 클립 | — | 서 있기 |
| `ready` | `mv_ready_a` · `b` · `c` | 새로 지음 `move2` (14장) | `ready` | 준비 자세 셋 — 공과의 거리로 고른다 (가까움 b · 보통 a · 멂 c) |
| `walk` | `mv_walk` | 새로 지음 `move2` (14장) | `walk` | 걷기 — 스틱을 조금만 |
| `jog` | `mv_jog` | 새로 지음 `move2` (14장) | `run` | 조깅 — 제 칸이 생겼다 |
| `run` | `mv_run` | 새로 지음 `move2` (14장) | `run` | 달리기 |
| `sprint` | `mv_sprint` | 새로 지음 `move2` (14장) | `sprint` | 전력 질주 — 발이 땅에 닿는다 |
| `dribble` | `mv_drib` | 새로 지음 `move2` (14장) | `dribble` → `run` | 드리블 달리기 — 짧은 걸음, 둘셋째 걸음마다 발이 공에 닿는다 (`gait.js`) |
| `dribble_sprint` | `mv_sprint` | 새로 지음 `move2` (14장) | `sprint` | 스프린트 드리블 |
| `turn_stop` | `mv_brake_l` · `r` | 새로 지음 `move2` (14장) | `run_stop` | 멈추는 걸음 (층으로 얹는다) · 급히 꺾기는 `mv_cut_l` · `r` |
| `backpedal` | `mv_back` · `_l` · `_r` | 새로 지음 `move2` (14장) | `backpedal` | 뒷걸음 (비스듬한 둘과 섞는다) |
| `backstep` | `backstep` | 옛 클립 | — | 뒷걸음 한 발 |
| `strafe_l` | `mv_side_l` | 새로 지음 `move2` (14장) | `strafe_l` | 옆걸음 (왼쪽) |
| `strafe_r` | `mv_side_r` | 새로 지음 `move2` (14장) | `strafe_r` | 옆걸음 (오른쪽) |
| `jump` | `jump` | 옛 클립 | — | 점프 시작 · 헤더의 대체 · ride 에 올라타기 |
| `air` | `air` | 옛 클립 | — | 공중 (떠 있는 동안) |
| `land` | `land` | 옛 클립 | — | 착지 |

### 공 다루기

| 상태 | 클립 | 어디서 오나 | 못 샀을 때 | 메모 |
|---|---|---|---|---|
| `pass_short` | `k_pass` · `k_pass_b` · `k_in45` · `k_in90` · `k_out60` · `k_heel` | 새로 지음 `kick2` (14장) | `pass` | 짧은 패스 — 공이 갈 각으로 고른다. 옆은 먼 발의 안쪽, 뒤는 뒤꿈치 |
| `pass_short_l` | `k_*_l` | 새로 지음 `kick2` (14장) | `pass_l` | 위의 거울상 (왼발) |
| `pass_long` | `k_long` | 새로 지음 `kick2` (14장) | `shot` | 긴 패스 — 발등 안쪽으로 밑을 찬다 |
| `cross` | `k_cross` | 새로 지음 `kick2` (14장) | `chip` → `pass` | 크로스 — 골반을 열고 다리를 감는다 |
| `shot` | `k_drive` · `k_drive_b` · `k_power` · `k_place` · `k_hook` | 새로 지음 `kick2` (14장) | `shot` | 슛 — 게이지 · 거리 · 달리는 빠르기로 고른다. 감아차기 `k_curl_in` · `k_curl_out`, 무회전 `k_knuckle`, 걷어내기 `k_clear` |
| `shot_l` | `k_*_l` | 새로 지음 `kick2` (14장) | `shot_l` | 위의 거울상 (왼발) |
| `chip` | `k_chip` | 새로 지음 `kick2` (14장) | `chip` | 칩 — 밑을 짧게 찍고 멈춘다 |
| `volley` | `vl_low` · `vl_mid` · `vl_side` | 새로 지음 `air2` (14장) | `volley` | 발리 — 공 높이로 고른다. 옆 발리 · 시저스는 `vl_side` |
| `volley_l` | `vl_*_l` | 새로 지음 `air2` (14장) | `volley_l` | 위의 거울상 |
| `header_stand` | `hd_low` · `hd_nod` · `hd_stand` | 새로 지음 `air2` (14장) | `header` | 서서 하는 헤딩 — 공 높이로 고른다 |
| `header_jump` | `hd_jump` · `hd_run` · `hd_down` · `hd_up` · `hd_glance` · `hd_back` · `hd_dive` | 새로 지음 `air2` (14장) | `header` | 뜨는 헤딩 — 높이 · 빠르기 · 공이 온 쪽으로 고른다. 맨 위에서 이마가 공에 닿는다 |
| `overhead_kick` | `ov_kick` · `ov_low` | 새로 지음 `air2` (14장) | `overhead_kick` | 오버헤드킥 — 누운 몸, 발등이 머리 위의 공에 |
| `chest_trap` | `tr_chest` · `tr_thigh` · `tr_foot` | 새로 지음 `air2` (14장) | `block_hit` | 받기 — 가슴 · 허벅지 · 발 안쪽 |

### 격투

| 상태 | 클립 | 어디서 오나 | 못 샀을 때 | 메모 |
|---|---|---|---|---|
| `punch1` | `punch1` | 새로 삼 #1 (198 Punch_Combo) · P1 | `atk1` | 연타 1 잽 (A) |
| `punch2` | `punch2` | 새로 삼 #1 (198 Punch_Combo) · P1 | `atk2` | 연타 2 훅 (A 두 번째) |
| `punch3` | `punch3` | 새로 삼 #1 (198 Punch_Combo) · P1 | `launcher` | 어퍼컷 — 절묘한 회피 뒤 반격 · 공중 추가타 |
| `kick_finisher` | `kick_high` | 새로 삼 #2 (218 Step_in_High_Kick) · P1 | `atk3` | 연타 3 돌려차기 (띄우기) |
| `counter` | `punch3` | 새로 삼 #1 (198 Punch_Combo) · P1 | `launcher` | 어퍼컷 — 절묘한 회피 뒤 반격 · 공중 추가타 |
| `air_spike` | `heavy` | 옛 클립 | — | 공중 3타 내려찍기 — heavy(두 손 내려치기)를 빈손으로 |
| `shoulder_charge` | `sh_charge` | 새로 지음 `air2` (14장) | `shoulder` | 어깨로 밀기 |
| `shoulder_charge_r` | `sh_charge_l` | 새로 지음 `air2` (14장) | `shoulder_r` | 위의 거울상 |
| `slide_tackle` | `sl_slide` | 새로 지음 `air2` (14장) | `slide_tackle` | 슬라이딩 — 곧게 뻗은 다리의 발바닥이 먼저 |
| `slide_tackle_l` | `sl_slide_l` | 새로 지음 `air2` (14장) | `slide_tackle_l` | 위의 거울상 |
| `stand_tackle` | `tk_block` · `tk_poke` · `tk_sweep` | 새로 지음 `air2` (14장) | `tackle_stand` | 서서 태클 셋 (땅 위의 연타 1 · 2 · 3 도 이것) |
| `dodge_roll` | `roll` | 옛 클립 | — | 구르기 회피 (C) · 낙법 |
| `tech_roll` | `roll` | 옛 클립 | — | 낙법 — roll 을 1.5 m 로 줄여서 |
| `spin_move` | `mv_spin_l` | 새로 지음 `move2` (14장) | `spin_move` | 스핀 무브 — 발목만 고친 것 |
| `spin_move_l` | `mv_spin_r` | 새로 지음 `move2` (14장) | `spin_move_l` | 스핀 무브 (반대로 돎) |
| `guard` | `block` | 옛 클립 | — | GDD 에는 가드 조작이 없다 — 필살 슛을 몸으로 막는 수비수의 버티기 자세로만 쓴다 |
| `guard_hit` | `block_hit` | 옛 클립 | — | 가슴 트래핑 · 골키퍼 정면 캐치 (공을 받아 뒤로 밀림) |

### 골키퍼

| 상태 | 클립 | 어디서 오나 | 못 샀을 때 | 메모 |
|---|---|---|---|---|
| `gk_ready` | `gk_set` | 새로 지음 `air2` (14장) | `gk_ready` | 골키퍼 준비 자세 |
| `gk_shuffle_l` | `mv_side_l` | 새로 지음 `move2` (14장) | `strafe_l` | 옆걸음 (왼쪽) |
| `gk_shuffle_r` | `mv_side_r` | 새로 지음 `move2` (14장) | `strafe_r` | 옆걸음 (오른쪽) |
| `gk_dive_l` | `gk_fly_l` · `gk_low_l` | 새로 지음 `air2` (14장) | `gk_dive_l` | 다이빙 (왼쪽) — 뜬 공 · 낮은 공. 두 손이 먼저 |
| `gk_dive_r` | `gk_fly_r` · `gk_low_r` | 새로 지음 `air2` (14장) | `gk_dive_r` | 다이빙 (오른쪽) |
| `gk_catch` | `gk_chest` | 새로 지음 `air2` (14장) | `block_hit` | 정면으로 온 공 — 가슴 앞에서 두 손으로 |
| `gk_catch_high` | `gk_high` · `gk_tips` | 새로 지음 `air2` (14장) | `gk_catch_high` | 높은 공 — 잡기 · 손끝으로 넘기기 |
| `gk_scoop` | `gk_gather` | 새로 지음 `air2` (14장) | `gk_scoop` | 낮은 공 — 무릎을 굽혀 쓸어 담는다 |
| `gk_punch` | `gk_fist` | 새로 지음 `air2` (14장) | `gk_punch` | 펀칭 |
| `gk_hold` | `gk_hug` | 새로 지음 `air2` (14장) | `carry` | 공을 안고 서기 |
| `gk_kick_out` | `k_punt` | 새로 지음 `kick2` (14장) | `shot` | 펀트 — 손에서 떨어뜨린 공을 발등으로 |
| `gk_throw_out` | `gk_roll` · `gk_hurl` | 새로 지음 `air2` (14장) | `gk_throw` | 굴려 주기 · 멀리 던지기 |
| `gk_down` | `rise` | 옛 클립 | — | rise 의 첫 프레임에서 멈춤 (엎드려 누운 자세, 다이빙 뒤 20틱) |
| `gk_getup` | `gk_rise_l` · `r` | 새로 지음 `air2` (14장) | `rise` | 다이빙 뒤 일어나기 (`gk_down` 도 그 첫 자세) |

### 피격 · 쓰러짐

| 상태 | 클립 | 어디서 오나 | 못 샀을 때 | 메모 |
|---|---|---|---|---|
| `hit_light` | `hit_light` | 옛 클립 | — | 약한 피격 (잽) |
| `hit_heavy` | `hit_heavy` | 옛 클립 | — | 강한 피격 (훅 · 태클) |
| `stagger` | `stagger` | 옛 클립 | — | 휘청 (옆으로) |
| `stagger_r` | `stagger_r` | 옛 클립 | — | 휘청 (반대쪽) |
| `stumble` | `stumble` | 새로 삼 #37 (416 Hit_in_Back_While_Running) · P2 | `stagger` | 앞으로 휘청 — 달리다 맞음 · 몸싸움에 밀림 |
| `launched` | `launched` | 옛 클립 | — | 띄워짐 (돌려차기에 맞음) |
| `knockdown` | `knockdown` | 옛 클립 | — | 넉다운 |
| `blown_away` | `blown_away` | 새로 삼 #27 (182 Shot_and_Blown_Back) · P2 | `launched` | 날아감 — 필살 슛 · 궁극기에 튕겨 나감 |
| `down` | `getup` | 옛 클립 | — | getup 의 첫 프레임에서 멈춤 (등으로 누운 자세) |
| `getup` | `getup` | 옛 클립 | — | 일어나기 (등으로 누운 데서) — 첫 프레임 = 누운 자세 |
| `shocked` | `shocked` | 새로 삼 #34 (172 Electrocution_Reaction) · P2 | `stun` | 감전 (thunder 원소 피격) |
| `frozen` | `block` | 옛 클립 | — | block 자세에서 애니메이션을 멈추고 얼음 셰이더 (속박 90틱) |
| `dizzy` | `stun` | 옛 클립 | — | stun — 머리 위 별과 함께 |
| `burned` | `burn_hop` | 새로 삼 #45 (326 jumping_jacks) · P3 | `backhop` | burn_hop 을 1.4배속 순환 + 불꽃 입자 |

### 세리머니 · 감정

| 상태 | 클립 | 어디서 오나 | 못 샀을 때 | 메모 |
|---|---|---|---|---|
| `celebrate_1` | `joy_flip` | 새로 지음 `joy2` (14장) | `celebrate_backflip` | 공중제비 (`joy_spring` 은 손 짚고 앞돌기) |
| `celebrate_2` | `joy_flex` | 새로 지음 `joy2` (14장) | `flex` | 알통 자랑 |
| `celebrate_3` | `joy_cheer_arms` · `_clap` · `_fist` | 새로 지음 `joy2` (14장) | `cheer` | 동료 · 승리의 환호 |
| `celebrate_4` | `joy_slide` | 새로 지음 `joy2` (14장) | `celebrate_slide` | 무릎 슬라이딩 |
| `defeat_1` | `joy_sad_bend` | 새로 지음 `joy2` (14장) | `kneel_down` | 무릎 짚기 (`joy_sad_hips` 허리에 손 · `joy_sad_arm` 팔 휘젓기) |
| `defeat_2` | `joy_sad_head` | 새로 지음 `joy2` (14장) | `stun` | 머리 감싸 쥐기 |
| `defeat_3` | `joy_sad_down` | 새로 지음 `joy2` (14장) | `kneel_down` | 주저앉기 |
| `taunt` | `taunt` | 새로 삼 #41 (88 Chest_Pound_Taunt) · P3 | `roar` → `scream` | 도발 |
| `command` | `point` | 옛 클립 | — | 주장 지시 · summon 발동 — 팔을 뻗어 지목 |
| `kneel` | `kneel_down` | 옛 클립 | — | kneel_down 의 끝 자세에서 멈춤 |
| `kneel_up` | `kneel_up` | 옛 클립 | — | 무릎 꿇은 데서 일어서기 |
| `victory` | `joy_cheer_*` | 새로 지음 `joy2` (14장) | `victory` | 승리 |
| `greet` | `wave` | 옛 클립 | — | 입장 인사 — 손 흔들기 |
| `bow` | `bow` | 옛 클립 | — | 경기 뒤 인사 — 허리 숙임 |

### 필살기 공통

| 상태 | 클립 | 어디서 오나 | 못 샀을 때 | 메모 |
|---|---|---|---|---|
| `power_up` | `power_up` | 새로 삼 #19 (17 Skill_01) · P1 | `cast_big` | 컷인 정지 직전 0.3초 + 정지 동안의 자세 (끝 자세 유지) |
| `ult_windup` | `cast_big` | 옛 클립 | — | cast_big — charge(0.57초)에 기가 모이고 release(1.7초)에 소환물 등장. 준비 동작 ×1.5 에 맞춰 늘려 튼다 |

### 거울상

| 거울상 | 원본 | 쓰임 |
|---|---|---|
| `shot_l` | `shot` | 슛 (왼발) |
| `pass_l` | `pass` | 짧은 패스 (왼발) |
| `volley_l` | `volley` | 발리 (대신 트는 옛 클립) |
| `strafe_r` | `strafe_l` | 옆걸음 (오른쪽) |
| `gk_dive_l` | `gk_dive_r` | 골키퍼 다이빙 (왼쪽) |
| `slide_tackle_l` | `slide_tackle` | 슬라이딩 태클 (반대쪽) |
| `spin_move_l` | `spin_move` | 스핀 무브 (반대로 돎) |
| `shoulder_r` | `shoulder` | 어깨치기 (오른어깨) |

거울상은 자료를 따로 굽지 않는다. `index.json` 에 `{n, mirror}` 한 줄로 들어가고 읽는 쪽이 뒤집는다. `strafe_l` 과 `gk_dive_r` 은 원본이 실제로 어느 쪽으로 가는지 산 뒤에 확인해야 한다 (9장).

## 4. 필살기 발동 동작 (BRIEF 5.1)

### 4.1 슛 · 궁극기 — launch 11종

> 12부터 몸 동작은 모두 축구 동작으로 새로 지은 `air2` 의 `fx_*` 다(14장). 원본 칸의 옛 클립(`sp_*`)은 그 묶음을 못 받았을 때의 대신으로만 남는다. 준비 틱 · 공의 자리는 그대로다.

| launch | 몸 동작 (클립) | Meshy 원본 | 공을 띄우는 방법 | 띄우기 시작 | 접촉 높이 | 접촉 이벤트 | 변주 |
|---|---|---|---|---|---|---|---|
| `overhead` | `fx_overhead` | #6 413 Backflip_and_Rise | 뒤꿈치로 공을 머리 위로 차올리고 그 밑에서 공중제비 | 접촉 0.6초 전 | 2 m | `contact` | `overhead_kick` |
| `volley` | `fx_volley` | #9 207 Roundhouse_Kick | 발등으로 가슴 높이까지 살짝 띄운다 | 접촉 0.5초 전 | 1.3 m | `contact` | `sp_scissor` |
| `spin` | `fx_spin_l` | #13 216 Lunge_Spin_Kick | 회전하는 몸을 따라 공이 나선으로 떠오른다 | 접촉 0.7초 전 | 1.4 m | `contact` | `sp_twister` |
| `stomp` | 앞 `sp_stomp` → `fx_stomp` | #15 215 High_Kick | 두 발로 땅을 내리찍은 충격(pre 의 land)으로 공이 솟았다 떨어진다 | 접촉 0.7초 전 | 1.1 m | `contact` | — |
| `charge` | 앞 `power_up` → `fx_charge` | #16 206 Spartan_Kick | 기를 모으는 동안 공이 발 앞 허공에 떠서 맴돈다 | 접촉 0.8초 전 | 0.9 m | `contact` | — |
| `heel` | `fx_heel` | #17 399 Step_Step_Turn_Kick | 뒤꿈치로 등 뒤 위로 차올린 공이 돌아서는 사이 떨어진다 | 접촉 0.6초 전 | 1 m | `contact` | — |
| `flying` | 앞 `sprint` → `fx_flying` | #10 422 Rising_Flying_Kick | 달리며 발끝으로 앞쪽 위로 띄워 놓고 쫓아 뛴다 | 접촉 0.45초 전 | 1.4 m | `contact` | — |
| `header` | `fx_header` | #11 463 Run_and_Jump | 발로 앞쪽 허리 높이에 띄워 놓고 몸을 던진다 | 접촉 0.55초 전 | 1.1 m | `contact` | — |
| `skyfall` | `fx_skyfall` | #12 457 Jumping_Punch | 공을 하늘 높이 차올리고 뒤따라 뛰어오른다 (몸 높이는 rootLift 만큼 게임이 더한다) | 접촉 0.9초 전 | 3.2 m | `contact` | — |
| `rapid` | `fx_rapid_l` | #18 202 Weapon_Combo_1 | 가슴 높이에 띄운 공의 둘레를 두 발로 번갈아 넘긴다 | 접촉 1초 전 | 1.1 m | `contact` | — |
| `summon` | 앞 `cast_raise` → `point` | 옛 클립 (mage_soell_cast_7) | 공을 소환물(대포 · 함선) 앞 허공으로 높이 띄워 보낸다 — 몸은 닿지 않고, 가리키는 순간 소환물이 쏜다 | 접촉 0.67초 전 | 2 m | `release` | — |

- "띄우기 시작"과 "접촉 높이"는 공 궤적을 짤 때의 **계획값**이다 (1배속, 키 1.8 m). 클립을 만든 뒤에는 `lib.point(클립, 'contact')` 가 주는 접촉 시각 · 자리 · 방향이 정답이다. 공은 그 시각에 그 자리에 오도록 거꾸로 계산해 띄운다.
- 실루엣이 서로 어떻게 다른가: overhead 는 **거꾸로 선 몸**, volley 는 **누워 떠서 가로 후리기**, spin 은 **땅에서 한 바퀴 돌아 옆 발리**, stomp 는 **밟기 → 앞으로 곧게 차기**, charge 는 **크게 디디고 뒤로 누운 가슴 높이 강슛**, heel 은 **등을 보이는 뒤꿈치**, flying 은 **앞으로 나는 몸**, header 는 **수평으로 던진 몸**, skyfall 은 **높이 솟아 내리꽂기**, rapid 는 **두 발의 헛다리 → 발리**, summon 은 **차지 않고 가리키기**.
- summon 은 몸이 공에 닿지 않으므로 접촉 이벤트가 `release` 다 (옛 클립 `point` 의 0.67초).
- skyfall 은 클립 안의 도약에 게임이 몸 높이를 2.2 m 더 얹는다 (`rootLift`).
- 궁극기는 `ult_windup`(옛 `cast_big`)으로 소환물을 부른 뒤 그 영웅의 launch 동작으로 넘어간다.

### 4.2 골키퍼 세이브 — guard 6종

| guard | 몸 동작 (클립) | 어디서 오나 | 못 샀을 때 | 판정 이벤트 | 보이는 것 |
|---|---|---|---|---|---|
| `palm` | `cast_channel` → 뒤 `cast_channel_end` | 옛 클립 | — | `release` | 내민 두 손 앞에 기로 만든 거대한 손바닥 · 변주 `gk_punch` |
| `rampart` | `ground_slam` (0.9초부터) | 옛 클립 | — | `hit` | 바닥을 치는 순간 성벽 · 방패가 솟는다 |
| `slash` | `atk1` | 옛 클립 | — | `hit` | 빈손의 궤적을 따라 기의 무기가 그려진다 · 변주 `launcher` |
| `vortex` | `sp_twister` | 새로 삼 #30 (397 360_Power_Spin_Jump) · P2 | `atk3` | `contact` | 몸의 회전에서 회오리가 일어 공을 감는다 |
| `roar` | `roar` | 새로 삼 #29 (51 Shouting_Angrily) · P2 | `scream` | `release` | 팔을 벌려 내지르는 순간 충격파 |
| `timestop` | 앞 `walk` → `open_door` | 옛 클립 | — | `grab` | 색이 빠진 세상을 걸어가 손을 뻗어 공을 집는다 |

- GDD 9.8 의 세이브 원형(wall · catch · punch · time)과는 따로다. 원형은 규칙, guard 는 몸 동작이다. punch 원형에 몸 동작을 하나 더 주고 싶으면 `gk_punch` 를 쓴다.
- rampart 는 옛 `ground_slam` 을 0.9초부터 튼다 (앞의 모으는 구간이 1.4초라 세이브에는 길다).

### 4.3 필살 돌파 5종

| 원형 | 몸 동작 (클립) | 어디서 오나 | 못 샀을 때 | 판정 이벤트 | 보이는 것 |
|---|---|---|---|---|---|
| `dash` | `charge_run` (순환) | 새로 삼 #32 (512 Male_Head_Down_Charge) · P2 | `sprint` | — | 머리를 숙인 돌진 + 잔상 |
| `whirl` | `whirl` (순환) | 새로 삼 #31 (395 Breakdance_1990) · P2 | `atk3` | — | 물구나무 회전 + 회오리 기둥 |
| `blink` | `run_stop` | 옛 클립 | — | — | 사라졌다 도착점에서 미끄러지며 선다 (출발점에는 잔상) |
| `ride` | 앞 `jump` → `ride` → 뒤 `land` (순환) | 새로 삼 #36 (390 Stand_on_Pole_and_Balance) · P2 | `idle_combat` | — | 소환한 탈것 위에 서서 균형 · 변주 `sit_idle` |
| `clone` | `cast_quick` → 그다음 `dribble` | 옛 클립 | — | `release` | 두 손을 튕기는 순간 분신 둘이 갈라진다 |

### 4.4 필살 수비 5종

| 원형 | 몸 동작 (클립) | 어디서 오나 | 못 샀을 때 | 판정 이벤트 | 보이는 것 |
|---|---|---|---|---|---|
| `shock` | `sp_stomp` | 새로 삼 #14 (257 Angry_Ground_Stomp_2) · P1 | `ground_slam` | `land` | 뛰어올라 내리찍는 순간 원형 충격파 |
| `rush` | `dash_strike` | 새로 삼 #33 (19 Skill_03) · P2 | `thrust` | `hit` | 몸을 감았다 직선으로 튀어나감 |
| `pull` | `pull_rope` (순환) | 옛 클립 | — | `pull` | 두 손으로 보이지 않는 줄을 당김 |
| `wall` | `cast_raise` | 옛 클립 | — | `release` | 한 손을 치켜드는 순간 방벽이 솟는다 |
| `freeze` | `cast_sweep` | 옛 클립 | — | `release` | 팔을 휘젓는 순간 예고 원이 발동 |

- shock 은 stomp 발동의 앞 동작과 같은 클립(`sp_stomp`)이다. GDD 9.5 가 shock 의 준비를 "뛰어올라 내리찍기"로 적어 둔 그대로다. 슛에서는 바로 내려차기가 이어지므로 겹쳐 보이지 않는다.

## 5. 살 것 (46개)

자를 곳의 시각은 원본 클립의 초다 (어림값 — 2장). 고른 근거가 된 판: `tools/pipeline/.work/_previews/sheets/plan_p1_core.png` · `plan_p1_special.png` · `plan_p2.png` · `plan_p3.png`.

| # | 우선 | 번호 | Meshy 이름 | 길이 | 게임 클립 — 자를 곳 | 고른 까닭 |
|---|---|---|---|---|---|---|
| 1 | 1 | 198 | Punch_Combo | 2.44초 | `punch1` 0.2–0.68초<br>`punch2` 0.58–1.04초<br>`punch3` 0.98–1.8초 | 잽 · 훅 · 어퍼컷이 한 번의 모션 캡처라 타와 타 사이가 끊기지 않는다 |
| 2 | 1 | 218 | Step_in_High_Kick | 1.32초 | `kick_high` 0.08–1.25초<br>`volley` 0.08–1.25초 | 한 발 딛고 차는 높은 옆차기 — 1.3초로 짧고 다리 궤적이 위에서도 크게 보인다 |
| 3 | 1 | 517 | slide_right | 1.52초 | `slide_tackle` 0.08–1.46초 | 다리를 뻗고 옆으로 누워 미끄러지는 진짜 슬라이딩. 끝에 무릎으로 일어난다 |
| 4 | 1 | 384 | Quick_Step_and_Spin_Dodge | 1.2초 | `spin_move` 0.12–1.05초 | 한 걸음 딛고 한 바퀴 도는 1.2초 — 스핀 무브(22틱)에 맞춰 줄여 틀기 좋다 |
| 5 | 1 | 220 | Shield_Push_Left | 2.36초 | `shoulder` 0.5–1.65초 | 낮게 웅크렸다가 왼어깨 · 팔로 밀쳐 내는 동작 — 방패 없이 보면 어깨치기다 |
| 6 | 1 | 413 | Backflip_and_Rise | 2.64초 | `sp_overhead` 0.1–2.62초 | 거꾸로 선 채 다리를 가위처럼 차는 구간이 있는 공중제비 — 소유자가 예로 든 오버헤드킥 그대로 · 리깅이 실패하면: 452 Backflip 의 overhead_kick 을 대신 쓴다 |
| 7 | 1 | 429 | Parkour_Vault | 2.6초 | `gk_dive_r` 0.25–0.98초 | 몸이 옆으로 수평이 되어 날아가는 구간(0.4초)이 있다 — 골키퍼 다이빙 전용 클립은 라이브러리에 없다 · 리깅이 실패하면: 419 Jump_to_Catch_and_Fall (뛰어 잡고 뒤로 넘어짐) — 옆 다이빙은 아니다 |
| 8 | 1 | 465 | Leap_Right_and_Catch | 2.64초 | `gk_catch_high` 0.1–1.5초 | 웅크렸다 뛰어 두 팔을 머리 위로 뻗어 잡고 착지 — 높은 공 캐치 그대로 |
| 9 | 1 | 207 | Roundhouse_Kick | 2.64초 | `sp_volley` 0.55–2초 | 몸을 틀어 모았다가 뛰어 돌려차는 큰 동작 — 기본 높이차기(218)와 실루엣이 다르다 |
| 10 | 1 | 422 | Rising_Flying_Kick | 1.48초 | `sp_flying` 0–1.2초 | 시작하자마자 몸이 떠서 앞으로 차는 날아차기 — 도움닫기는 sprint 로 붙인다 |
| 11 | 1 | 463 | Run_and_Jump | 2.28초 | `sp_header` 0.35–2.25초 | 달려와 몸을 수평으로 던지고(슈퍼맨 자세) 굴러 일어나는 다이빙 — 다이빙 헤더로 읽힌다 |
| 12 | 1 | 457 | Jumping_Punch | 2.64초 | `sp_skyfall` 0.3–2.4초 | 뛰어올라 공중에서 한 팔을 치켜들었다 내리꽂고 웅크려 착지 — Leap_and_Punch(464)는 서비스에서 두 번 실패한 기록이 있어 피했다 |
| 13 | 1 | 216 | Lunge_Spin_Kick | 1.64초 | `sp_spin` 0.2–1.62초 | 낮게 내딛고 한 바퀴 돈 뒤 높이 차는 1.6초 — "회전으로 기를 감아" 그대로 |
| 14 | 1 | 257 | Angry_Ground_Stomp_2 | 1.8초 | `sp_stomp` 0.3–1.5초 | 뛰어올라 두 발로 한 번 크게 내리찍는다 (255 · 256 은 한 발로 잘게 여러 번) |
| 15 | 1 | 215 | High_Kick | 2.04초 | `sp_axe` 0.35–1.7초 | 다리를 머리 위까지 올렸다 뒤꿈치로 내리찍는 도끼차기 |
| 16 | 1 | 206 | Spartan_Kick | 1.44초 | `sp_charge` 0.1–1.3초 | 무릎을 접었다 정면으로 밀어 차는 강한 앞차기 — 인스텝 슛(410)과 다르게 몸이 뒤로 젖혀진다 |
| 17 | 1 | 399 | Step_Step_Turn_Kick | 1.96초 | `sp_heel` 0.7–1.95초 | 뒤로 돌아서며 뒤꿈치로 차는 뒤차기가 끝에 있다 |
| 18 | 1 | 202 | Weapon_Combo_1 | 3.44초 | `sp_rapid` 0.55–2.5초 | 이름과 달리 주먹 세 번 뒤 높은 옆차기로 끝나는 맨손 연타 |
| 19 | 1 | 17 | Skill_01 | 1.1초 | `power_up` 0–1.07초 | 팔로 원을 그리고 낮은 기마 자세로 버티는 1.1초 — 기 모으기 자세 |
| 20 | 1 | 214 | Punch_Forward_with_Both_Fists | 3.4초 | `gk_punch` 0.45–2초 | 두 주먹을 당겼다 앞으로 내지르고 버틴다 — 골키퍼 펀칭 |
| 21 | 1 | 280 | Female_Crouch_Pick_Throw_Forward | 4.76초 | `gk_scoop` 0.4–1.6초<br>`gk_throw` 1.6–3.5초 | 쪼그려 줍기와 앞으로 던지기가 한 클립에 — 골키퍼 동작 둘을 한 번에 산다 |
| 22 | 1 | 525 | Cautious_Crouch_Walk_Left | 1.16초 | `strafe_l` 통째 (순환) | 무릎을 굽힌 옆걸음 순환 — 옛 묶음에는 옆걸음이 없다 |
| 23 | 2 | 536 | run_fast_8 | 0.8초 | `dribble` 통째 (순환) | 윗몸을 세운 잔걸음 달리기 — 공 가진 선수가 run 과 구별된다 |
| 24 | 2 | 245 | Idle_5 | 1.84초 | `gk_ready` 통째 (순환) | 무릎을 굽히고 두 팔을 벌린 채 들썩이는 자세 |
| 25 | 2 | 452 | Backflip | 2.12초 | `overhead_kick` 0.3–1.7초<br>`celebrate_backflip` 0.1–2.1초 | 두 발로 깨끗이 서는 뒤공중제비 — 기본 오버헤드킥과 세리머니 두 곳에 쓴다 |
| 26 | 2 | 156 | Stand_Dodge | 1.44초 | `header` 0.12–1.25초 | 헤더 전용 클립이 없다. 윗몸을 젖혔다 되돌아오는 동작이 가장 가깝다 (맞춤은 약함) |
| 27 | 2 | 182 | Shot_and_Blown_Back | 2.6초 | `blown_away` 0.65–2.4초 | 맞고 몸이 떠서 뒤로 날아가 등으로 떨어진다 — launched(위로 뜸)와 방향이 다르다 |
| 28 | 2 | 250 | Idle_10 | 3.56초 | `ready` 통째 (순환) | 두 주먹을 올린 맨손 격투 자세 (옛 idle_combat 은 무기를 든 손이 앞) |
| 29 | 2 | 51 | Shouting_Angrily | 7.2초 | `roar` 1.1–3.9초 | 웅크려 모았다가 두 팔을 벌려 내지르는 기합 |
| 30 | 2 | 397 | 360_Power_Spin_Jump | 3초 | `sp_twister` 0.2–2.2초 | 공중에서 몸이 수평으로 한 바퀴 도는 버터플라이 — 회오리로 읽힌다 |
| 31 | 2 | 395 | Breakdance_1990 | 0.52초 | `whirl` 통째 (순환) | 물구나무로 도는 0.5초 순환 — 48틱 동안 도는 회오리 |
| 32 | 2 | 512 | Male_Head_Down_Charge | 0.56초 | `charge_run` 통째 (순환) | 머리를 숙이고 들이받는 달리기 순환 — sprint 와 실루엣이 다르다 |
| 33 | 2 | 19 | Skill_03 | 1.66초 | `dash_strike` 0–1.62초 | 몸을 감았다 튀어나가 낮게 뻗은 자세로 버틴다 — 직선 돌진 태클 |
| 34 | 2 | 172 | Electrocution_Reaction | 4.52초 | `shocked` 순환 찾기 0.5–1.2초 (0.6–3.8초 안에서) | 온몸이 굳어 떠는 감전 — 번개 원소 피격 |
| 35 | 2 | 388 | Show_Both_Arm_Muscles | 1.88초 | `flex` 0.1–1.8초 | 두 팔 알통을 내보이는 1.9초 |
| 36 | 2 | 390 | Stand_on_Pole_and_Balance | 1.84초 | `ride` 통째 (순환) | 두 팔을 벌려 균형을 잡는 순환 — 달리는 탈것 위에 선 자세 |
| 37 | 2 | 416 | Hit_in_Back_While_Running | 2.44초 | `stumble` 0.1–1.75초 | 달리다 뒤에서 맞고 팔을 허우적거리며 앞으로 비틀거린다 (옛 stagger 는 옆으로) |
| 38 | 2 | 213 | Leg_Sweep | 2.44초 | `tackle_stand` 0.4–1.45초 | 몸을 돌리며 낮게 쓸어 차는 동작 — 서서 공만 걷어 내는 태클 |
| 39 | 3 | 516 | slide_light | 1.52초 | `celebrate_slide` 0.1–1.46초 | 무릎으로 미끄러지며 한 팔을 뻗는다 — 축구다운 세리머니 |
| 40 | 3 | 412 | victory | 8.28초 | `victory` 순환 찾기 1–2.4초 (1.5–5.2초 안에서) | 두 주먹을 치켜들고 흔드는 승리 자세 |
| 41 | 3 | 88 | Chest_Pound_Taunt | 4.9초 | `taunt` 1.2–3.9초 | 한 주먹을 하늘로 치켜드는 도발 (미리보기는 칼 · 방패를 들고 있지만 산 클립에는 소품이 없다) |
| 42 | 3 | 209 | Boxing_Guard_Right_Straight_Kick | 1.4초 | `chip` 0.3–1.3초 | 앞으로 짧게 뻗어 차는 앞차기 — 발끝으로 떠올리는 칩 |
| 43 | 3 | 544 | Walk_Backward | 0.92초 | `backpedal` 통째 (순환) | 뒤로 걷는 순환 |
| 44 | 3 | 368 | Angry_To_Tantrum_Sit | 8.2초 | `defeat_tantrum` 1.2–6초 | 주저앉아 발버둥 치는 익살스러운 패배 |
| 45 | 3 | 326 | jumping_jacks | 1.12초 | `burn_hop` 통째 (순환) | 팔다리를 벌렸다 모으며 뛰는 순환 — 불붙어 폴짝거리는 익살 |
| 46 | 3 | 456 | Jumping_Head_Scissor_Takedown | 3.56초 | `sp_scissor` 0.6–3.2초 | 뛰어올라 몸을 수평으로 눕히고 다리를 가위처럼 쓰는 공중 동작 |

## 6. 다시 쓰는 옛 클립 (52개 이름)

| 클립 | 옛 묶음 | 풍운축구에서의 쓰임 |
|---|---|---|
| `idle` | locomotion | 서 있기 |
| `idle_combat` | locomotion | 준비 자세의 대체 (ready · gk_ready 를 사기 전) |
| `walk` | locomotion | 걷기 — 스틱을 조금만 · timestop 세이브에서 걸어가기 |
| `run` | locomotion | 달리기 · 조깅(0.75배속) |
| `sprint` | locomotion | 전력 질주 · 스프린트 드리블 · flying 발동의 도움닫기 |
| `guard_walk` | locomotion | 옆걸음 · 뒷걸음의 대체 (거꾸로 재생) |
| `run_stop` | locomotion | 급정지 턴 · 필살 돌파 blink 의 도착 |
| `backstep` | locomotion | 뒷걸음 한 발 |
| `jump` | locomotion | 점프 시작 · 헤더의 대체 · ride 에 올라타기 |
| `air` | locomotion | 공중 (떠 있는 동안) |
| `land` | locomotion | 착지 |
| `roll` | locomotion | 구르기 회피 (C) · 낙법 |
| `backhop` | locomotion | 뒤로 폴짝 — burn_hop 의 대체 |
| `block` | combat | 버티기 자세 · 얼음 속박(멈춘 채) |
| `block_hit` | combat | 가슴 트래핑 · 골키퍼 정면 캐치 (공을 받아 뒤로 밀림) |
| `atk1` | combat | 필살 세이브 slash — 빈손 사선 베기 · punch1 의 대체 |
| `atk2` | combat | punch2 의 대체 |
| `atk3` | combat | 한 바퀴 도는 동작의 대체 (spin_move · whirl · sp_twister · kick_high) |
| `launcher` | combat | slash 세이브의 변주 · punch3 의 대체 |
| `heavy` | combat | 공중 3타 내려찍기 · sp_axe 의 대체 |
| `thrust` | combat | 어깨치기 · rush 의 대체 (한 발 내딛으며 내지름) |
| `plunge` | combat | sp_skyfall 의 대체 (뛰어올라 내리꽂음) |
| `hit_light` | reactions | 약한 피격 (잽) |
| `hit_heavy` | reactions | 강한 피격 (훅 · 태클) |
| `stagger` | reactions | 휘청 (옆으로) |
| `stagger_r` | reactions | 휘청 (반대쪽) |
| `stun` | reactions | 어지럼 · 패배 2 (머리를 감싸 쥠) · 감전의 대체 |
| `launched` | reactions | 띄워짐 (돌려차기에 맞음) |
| `knockdown` | reactions | 넉다운 |
| `getup` | reactions | 일어나기 (등으로 누운 데서) — 첫 프레임 = 누운 자세 |
| `rise` | enemy | 골키퍼 일어나기 (엎드린 데서) — 첫 프레임 = 다이빙 뒤 누운 자세 |
| `cast_quick` | magic | 필살 돌파 clone — 두 손을 튕겨 분신을 가름 · gk_throw 의 대체 |
| `cast_channel` | magic | 필살 세이브 palm — 두 손을 내밀어 버팀 |
| `cast_channel_end` | magic | palm 세이브 끝 — 손을 거둠 |
| `cast_big` | magic | 궁극기 준비 — 웅크려 모았다가 두 손을 하늘로 |
| `cast_raise` | magic | 필살 수비 wall · summon 발동의 부름 — 한 손을 높이 듦 |
| `point` | magic | 주장 지시 · summon 발동 — 팔을 뻗어 지목 |
| `cast_sweep` | magic | 필살 수비 freeze — 팔을 크게 휘저어 뿌림 |
| `kneel_down` | story | 무릎 꿇기 · 패배 1 |
| `kneel_up` | story | 무릎 꿇은 데서 일어서기 |
| `pickup` | story | gk_scoop 의 대체 (허리 숙여 줍기) |
| `pull_rope` | story | 필살 수비 pull — 두 손으로 끌어당김 (순환) |
| `open_door` | story | 필살 세이브 timestop — 손을 뻗어 공을 집음 |
| `cheer` | story | 골 세리머니 3 — 두 팔 환호 · 승리의 대체 |
| `wave` | story | 입장 인사 — 손 흔들기 |
| `bow` | story | 경기 뒤 인사 — 허리 숙임 |
| `carry` | story | 골키퍼가 공을 안고 있기 |
| `sit_idle` | story | ride 의 변주 — 안장 있는 탈것에 앉은 자세 |
| `scream` | enemy | roar 의 대체 (웅크리며 내지름) |
| `ground_slam` | enemy | 필살 세이브 rampart — 두 손으로 바닥을 침 · sp_stomp 의 대체 |
| `shot` | soccer | 슛 · 긴 패스 · 크로스 · 골키퍼 길게 차기 (410, 이미 만들어 둠) |
| `pass` (= `shot` ×1.6) | soccer | 짧은 패스 — 같은 킥을 1.6배속으로 (접촉 0.23초) |

쓰지 않는 옛 클립 (21개): `atk2_fore` `combo_a1` `combo_a2` `combo_a3` `stab` `charged` `whip_lash` `parry` `death_front` `death_back` `talk1` `talk2` `nod` `push` `sit_down` `look_around` `talk3` `lantern_look` `shamble` `limp` `brute_walk`. 칼 연타 · 죽음 · 대화 · 적 걸음이라 축구에는 자리가 없다. 묶음째 받으므로 용량을 줄이려면 `story` · `enemy` 묶음에서 쓰는 것만 골라 새 묶음으로 옮기는 일이 남는다 (지금은 그대로 둔다).

## 7. 버린 후보

미리보기를 보고 뺀 것들이다. 번호는 Meshy 라이브러리 번호.

| 무엇을 찾다가 | 버린 것 | 까닭 |
|---|---|---|
| 슛 · 패스 | 103 Simple_Kick | 2.4초로 길고 칼 · 방패 자세에서 찬다 |
| | 414 Double_kick_forward | 쓸 수는 있지만 410 을 빠르게 튼 `pass` 로 충분하다 |
| 3연타 | 191–197 (Left_Jab_from_Guard … Left_Short_Hook_from_Guard) | 한 타씩 따로 사야 한다. 198 은 세 타가 한 번의 모션 캡처라 이어 치기가 끊기지 않는다 |
| | 200 · 201 · 203 · 204 · 205 Punch_Combo_1–5 | 동작이 작거나 길다 |
| | 199 Weapon_Combo · 241 Weapon_Combo_2 | 길다 |
| | 96 Kung_Fu_Punch | 7.4초짜리 품새 |
| | 87 Boxing_Practice · 90 Counterstrike · 93 Dodge_and_Counter | 6.5–9.4초 |
| | 210 Boxing_Guard_Prep_Straight_Punch · 211 Boxing_Guard_Step_Knee_Strike · 212 Elbow_Strike | 198 · 218 을 골랐다 |
| 발차기 | 94 Flying_Fist_Kick | 4.7초 |
| | 208 Lunge_Roundhouse_Kick | 2.9초 — 207 을 골랐다 |
| | 217 Sweeping_Kick · 455 Sweep_Kick | 바닥에 내려앉아 쓸어 찬다, 2.3–4초 |
| | 453 · 604 Backflip_Sweep_Kick | 4.7초에 동작 둘이 붙어 있다 |
| | 378 Large_step_then_high_kick | 같은 종류의 218 을 골랐다 |
| 내리꽂기 | 464 Leap_and_Punch | 이름으로는 가장 잘 맞지만 옛 프로젝트에서 리깅 서비스가 두 번 실패했다 (ANIM_LIBRARY 기록) — 457 로 바꿈 |
| | 382 Jump_and_Slam_Back_Down | 등으로 떨어진다 |
| | 506 · 507 · 508 Dive_Down_and_Land | 머리부터 떨어지는 낙하 |
| 회전 | 100 Rightward_Spin · 91 Double_Blade_Spin | 무기 동작이고 길다 |
| 회피 · 구르기 | 157 · 162 · 164 Stand_Dodge_1–3, 158 · 160 · 161 · 163 Roll_Dodge 들 | 구르기는 옛 `roll` (159) 이 가장 짧다. 제자리 젖히기는 위에서 잘 안 보인다 |
| 공중제비 | 462 Backflip_Jump | 4초 |
| | 450 Wall_Flip · 407 Wall_Push_Jump_and_Flip | 벽을 짚는 동작 |
| | 375 Handstand_Flip · 392 Ground_Flip_and_Sweep_Up · 394 Backflip_and_Hooks · 401 Sprint_Roll_and_Flip | 413 · 452 를 골랐다 |
| | 406 Thomas_Flair_to_Jump_Up | 멋진 일어나기지만 옛 `getup` 이 있다 (슬롯이 남으면 살 만한 것) |
| 골키퍼 | 419 Jump_to_Catch_and_Fall | 4초. 위로 뛰어 잡고 **뒤로** 넘어져 구른다 — 옆 다이빙이 아니다 |
| | 427 Vault_and_Land · 428 Unarmed_Vault · 430 Parkour_Vault_with_Roll · 471 Jump_Over_Obstacle | 429 를 골랐다 (몸이 수평으로 뜨는 구간이 또렷하다) |
| | 393 baseball_pitching · 398 Crouch_Charge_and_Throw · 239 Crouch_Pull_and_Throw · 389 Grip_and_Throw_Down | 280 하나로 줍기와 던지기를 함께 얻는다 |
| | 273 Male_Run_Forward_Pick_Up_Left | 280 을 골랐다 |
| 점프 · 헤더 | 460 Jump_with_Arms_Open · 461 Jump_with_Arms_and_Legs_Open · 417 Hop_with_Arms_Raised | 팔을 벌리거나 든 점프 — 헤더로 읽히지 않는다 |
| | 402 Run_and_Leap · 459 Run_Jump_and_Roll · 501 Leap_of_Faith | 463 을 골랐다 (몸을 수평으로 던지는 구간이 있다) |
| | 518 sliding_rool · 519 sliding_stumble | 518 은 엎드려 미끄러지다 뒤집혀 일어난다 — 다이빙 헤더 후보였지만 463 을 골랐다 |
| 내리찍기 | 255 Angry_Ground_Stomp · 256 Angry_Ground_Stomp_1 · 26 Angry_Stomp | 한 발로 잘게 여러 번 — 257 은 뛰어올라 두 발로 한 번 |
| 기 모으기 | 376 Punch_Pose · 377 Relax_arms_then_strike_battle_pose · 12 Idle_03 · 18 Skill_02 | 17 Skill_01 을 골랐다 (1.1초, 끝 자세가 낮고 넓다) |
| 돌진 | 509 Lean_Forward_Sprint · 510 Standard_Forward_Charge | 옛 `sprint` 와 겹친다 — 512 를 골랐다 |
| | 511 Rifle_Charge · 513 Female_Head_Down_Charge | 미리보기를 받지 않고 이름만으로 뺐다 (총 자세 · 512 의 다른 판) |
| 달리기 | 530 · 532–535 · 537–539 run_fast 들 | 팔이 과하거나 길다 — 536 을 골랐다 |
| | 5 BackLeft_run · 6 BackRight_Run · 9 · 10 Forward…_Run_Fight · 20 Walk_Fight_Back | 대각선 · 뒤 달리기는 게임이 몸 방향을 돌려서 한다 |
| | 571 Run_Turn_Left · 581 Run_Sharp_Turn_Right · 575 Combat_Idle_Turn_Left · 589 Alert_Quick_Turn_Right | 몸이 실제로 도는 클립 — 게임이 방향을 돌리는 것과 두 번 돈다 |
| | 526 Cautious_Crouch_Walk_Right | 525 의 거울상으로 얻는다 |
| 피격 | 190 Knock_Down_1 | 3.2초 — 182 가 더 짧고 뒤로 난다 |
| | 316 Headache_Relief | 옛 `stun` 과 겹친다 |
| 세리머니 | 59 Victory_Cheer · 403 Victory_Fist_Pump · 298 Cheer_with_Both_Hands_Up · 301 Cheer_with_Both_Hands_1 · 306 Cheer_with_One_Hand_Up · 49 Motivational_Cheer · 35 Clapping_Run | 옛 `cheer` 가 있다 — 승리 자세로는 412 를 골랐다 |
| | 춤 갈래 33개 (74 Gangnam_Groove · 596 ymca_dance 등) | 실제 안무를 가리키는 것은 독창성 규칙에 걸린다. 나머지도 쓰지 않았다 (596 은 미리보기를 받지 않고 이름만으로 뺌) |
| | 46 Jump_Rope | 8.6초 |
| 몸짓 | 411 Neck_Slashing_Gesture | 수위 (BRIEF 2장 건전함) |
| | 409 Finger_Wag_No · 29 Call_Gesture · 317 Shrug · 31 Catching_Breath · 408 Jazz_Hands · 101 Sword_Shout | 쓰지 않았다 — 도발 · 지시는 88 과 옛 `point` · `scream` 으로 한다 |
| 주문 | 126 Charged_Spell_Cast_1 · 131 · 133 · 134 · 135 mage_soell_cast_2/4/5/6 | 옛 마법 묶음 7개로 충분하다 (133 은 slash 세이브 후보였지만 옛 `atk1` 을 쓴다) |
| 걸음 | 114 Proud_Strut · 107 Confident_Strut · 563 Stylish_Walk · 106 Confident_Walk · 39 · 40 Excited_Walk | 옛 `walk` 로 한다 |
| 그 밖에 보고 쓰지 않은 것 | 4 Attack · 36 Confused_Scratch · 54 Squat_Stance · 86 Basic_Jump · 110 Hello_Run · 116 Run_to_Walk_Transition · 120 Touch_and_Run · 123 Unsteady_Walk · 235 Forward_Roll_and_Fire · 262 Crouch_and_Push_Forward · 283 Pull_Radish · 323 golf_drive · 327 kettlebell_swing · 333 Look_Around_Dumbfounded · 361 Sit_Dodge · 379 Side_jumps_in_horse_stance · 381 Step_Right_for_Exercise · 387 Half_Squat_with_Thumb_Up · 396 Burpee_Exercise · 404 Crouch_and_Step_Back · 421 Over_Shoulder_Throw · 426 Roll_Behind_Cover · 445 diagonal_wall_run · 448 Jump_and_Grab_Wall · 451 One_Arm_Handstand · 458 Unicycle_Jump_Dismount · 470 Jumping_Down · 485 Jump_and_Hang_on_Bar · 492 Wall_Support_Jump_to_Ground · 494 Swing_on_Rope_to_Ground · 496 Rope_Hang_Backflip_to_Crouch · 502 Fall1 · 504 Fall3 · 505 Fall4 · 559 Sneaky_Walk · 564 Tightrope_Walk | 맞는 상태가 없거나 고른 것보다 못했다 (379 는 7초) |

## 8. 못 찾은 것과 대체

| 필요한 것 | 라이브러리에 | 지금의 답 | 더 나아지려면 |
|---|---|---|---|
| 골키퍼 옆 다이빙 | 없음 | 429 Parkour_Vault 의 몸이 수평으로 뜬 0.4초 (`gk_dive_r`) + 거울상. 끝은 공중 자세라 누운 자세(`rise` 첫 프레임)로 잇는다 | 손이 공 쪽으로 뻗도록 팔만 절차 동작으로 덧입힌다 |
| 헤더 (서서 · 뛰어서) | 없음 | 156 Stand_Dodge 의 젖혔다 되돌아오는 윗몸 (`header`, 맞춤이 약함) | 사지 않고 `jump` + 접촉 틱에 윗몸 숙이기로 해도 비슷하다. 판단은 실제로 틀어 보고 |
| 공을 몰고 달리기 | 없음 (공 있는 달리기가 없다) | 536 run_fast_8 (`dribble`) — 공은 GDD 6.1 의 기준점 물리로 붙는다 | 터치 틱에 발 디딤(`footL/R`)을 맞춘다 |
| 패스 전용 킥 | 없음 (축구공을 차는 클립은 410 하나뿐) | `shot` 을 1.6배속으로 튼 `pass` | 410 을 뒤쪽만 짧게 다시 잘라 `pass` 를 따로 굽는다 (overrides.json) |
| 가슴 트래핑 | 없음 | 옛 `block_hit` 의 앞 0.35초 | — |
| 옆걸음 | 웅크린 옆걸음뿐 | 525 Cautious_Crouch_Walk_Left (`strafe_l`) | — |
| 골키퍼가 공을 들고 서 있기 | 없음 | 옛 `carry` 를 느리게 | — |
| 얼음 속박 자세 | 없음 | 옛 `block` 에서 멈춤 + 얼음 셰이더 | — |
| 불붙어 뛰기 | 없음 | 326 jumping_jacks 를 빠르게 (`burn_hop`, 우선순위 3) | — |
| 탈것에 앉은 자세 | 없음 | 390 의 균형 자세로 탈것 위에 **선다** (`ride`). 안장 있는 탈것은 옛 `sit_idle` | — |
| 서서 하는 태클 | 없음 | 213 Leg_Sweep (`tackle_stand`) | — |
| 스로인 · 코너킥 | — | 필요 없다 (아웃이 없다) | — |

## 9. 산 뒤에 할 일과 알려진 위험

1. 영웅을 리깅하면 `node tools/animlib/build.mjs` 가 `rigged.glb` 에서 클립을 꺼내(`.work/_clips/<번호>/raw.json`) 배정표의 `cut` 대로 자른다.
2. **자를 곳을 다시 잰다.** `raw.json` 의 `hint` (strikes · air · plants) 를 보고 배정표의 `cut` · `from` 과 맞는지 확인한다. 어긋나면 `tools/animlib/overrides.json` 에 그 클립의 `cut` 을 적는다 (배정표를 고쳐도 된다).
3. 방향 확인 두 곳: `strafe_l` 의 `travel` 이 +x(왼쪽)인지, `gk_dive_r` 의 `travel` 이 −x(오른쪽)인지. 반대면 원본과 거울상의 이름을 맞바꾼다.
4. `sp_rapid` 는 주먹 세 번의 시각을 `hint.strikes` 의 손에서 읽어 `ev: [[초, "hit"], …]` 로 적는다 (자동으로는 발차기의 `contact` 하나만 찾는다).
5. `sp_axe` · `sp_spin` · `sp_heel` · `sp_skyfall` 은 앞쪽의 예비 동작에서 발 · 손이 더 빠를 수 있어 `from` 으로 찾는 구간을 좁혔다. `cut` 을 바꾸면 `from` 도 같이 옮긴다.
6. 거꾸로 서는 클립(`sp_overhead` · `overhead_kick` · `whirl` · `sp_twister`)은 팔다리가 짧고 몸통이 큰 영웅에게 틀었을 때 손발이 몸을 뚫는지 본다.
7. `sp_skyfall` 은 주먹으로 내리친다. 발로 치는 그림을 원하면 `sp_axe` 를 공중에서 트는 것으로 바꿀 수 있다 (배정표의 `launches.skyfall.clip` 한 줄).
8. 리깅이 실패하는 액션이 있으면(옛 프로젝트의 464 처럼 환불됨) 배정표의 `ifFails` 를 따르고, 없으면 대체 클립으로 둔 채 다음 슬롯을 산다.

`tools/animlib/` 와의 약속: 배정표는 `tools/animlib/spec.mjs` 가 읽는다. 클립 줄의 `n`(= `name`) · `group` · `kind` · `cut` · `loop` · `limb` · `from` · `speed` · `fps` · `meta` · `fallback` · `events` 는 그 도구가 그대로 읽는 칸이고, `launches` 등의 `{clip: …}` 은 정의가 아니라 가리킴으로 읽힌다. 2026-12-17 에 그 도구의 `loadSpec()` 으로 읽어 확인했다: 클립 52(새 51 + `shot`) · alias 1 · mirror 8 · 경고 0. `extract.mjs` 의 번호 찾기(`sourceTable`)도 46개 액션 이름을 모두 번호로 푼다.

## 10. 도구

```
node tools/pipeline/validate_clip_plan.mjs          # 배정표 검사 (종료 코드 0 = 문제 없음)
python3 -I tools/pipeline/preview_sheets.py <out.png> [--n=8] [--cell=150] [--t0=0 --t1=1] <a.gif> …   # 미리보기 GIF → 판
```

- 검사가 보는 것: 상태 · 발동 동작이 가리키는 이름이 모두 `buy[].clips` · `reuse` · `mirrors` 에 있는가, 이름이 겹치지 않는가, `actionId` 가 겹치지 않는가(이미 산 410 포함). 그리고 46개 이하 · 슬롯 순서 · 발동 11/세이브 6/돌파 5/수비 5 가 다 있는가 · `reuse.from` 이 `index.json` 에 있는가 · `fallback` 이 이미 있는 클립에 닿는가 · `src` 가 Meshy 목록의 이름과 같은가 · 판정 이벤트가 그 클립에 있는가.
- 미리보기 GIF 주소: `https://cdn.meshy.ai/webapp-assets/feature-demo/animation/preview/biped/<이름>.gif` (`_inplace` 로 끝나는 번호는 원본 이름의 GIF). 받은 것은 `tools/pipeline/.work/_previews/gif/<번호>_<이름>.gif` 에 둔다. GIF 는 남이 만든 자료이므로 판을 만들 때 반드시 `python3 -I` 로 돌린다.
- 판의 프레임 아래 숫자가 그 프레임의 시각(초)이다. `--t0/--t1` 로 구간을 좁혀 자세히 본다.

## 11. 산 뒤의 결과 — 최종 클립 표

> 만든 것: `node tools/animlib/build.mjs` → `assets/clips/{soccer,fight,keeper,special,emote,react}.glb` + `index.json`. 검사: `node tools/animlib/check.mjs` (이순신 모델) 통과.
> 자른 구간 · 이벤트 · 배속은 `tools/animlib/overrides.json` 에 있다 (배정표의 `cut` 은 어림값 그대로 두었다 — 같은 이름이면 overrides 가 이긴다).
> 클립마다의 연속 사진: `tools/pipeline/.work/_sheets/<이름>.png`, 묶음 사진: `docs/img/anim_<묶음>.webp`, 판정: `tools/pipeline/manifest/clip_quality.json`.

### 11.1 한눈에

- 산 액션 46개(+ 이미 있던 410)를 모두 꺼내 원본 전체를 연속 사진으로 본 뒤(`rawsheet.mjs`) 자를 곳을 다시 쟀다. 계획한 클립 51개 가운데 처음에는 48개를 만들고 3개(`punch1` · `punch2` · `header`)는 못 쓸 동작이라 다른 클립으로 대신했다.
- **검수(§12) 뒤: 51개 모두 진짜 클립이다** (`shot` 까지 52개). `punch1` · `punch2` 는 새로 산 191 · 193 으로, `header` 는 산 156 을 가공해서, `gk_dive_r` 은 465 를 옆으로 눕혀 다시 만들었다.
- 판정 (`shot` 포함 52개 이름): **good 34 · usable 18 · bad 0**. 거울상 8 · 다른 이름 1(`pass`)은 원본 클립의 판정을 따른다.
- 새 묶음 6개의 크기: soccer 121,204 + fight 66,568 + keeper 81,296 + special 251,376 + emote 92,528 + react 51,528 = **664,500 B (0.63 MB)** — 한도 2.0 MB. 30 fps(긴 감정 클립은 15–20 fps) · 회전 int16.
- 옛 묶음 6개(71클립)는 바이트까지 그대로다. `index.json` 은 132줄 = 옛 71 + 새 52 + alias 1 + mirror 8 (대신 트는 줄 0).
- 필살 발동 동작(§4.1)의 "시작 → 접촉" 은 권장 배속에서 모두 0.40–0.87초다 (기준 0.35–0.9초 — §12.4 의 표, `node tools/animlib/timing.mjs`).

### 11.2 계획과 달라진 곳

| 무엇 | 계획 | 실제 | 까닭 |
|---|---|---|---|
| `punch1` · `punch2` | 198 Punch_Combo 의 첫째 · 둘째 타 | 처음엔 **bad** → `atk1` · `atk2`. **검수에서 191 Left_Jab_from_Guard · 193 Left_Hook_from_Guard 를 사서 진짜 잽 · 훅으로 바꿨다** | Punch_Combo 는 주먹 셋이 아니다. 왼손이 잠깐 내려가고(2.3 m/s) 몸을 감은 뒤 오른손 어퍼컷 하나가 나온다. `punch3`(어퍼컷)만 거기서 나왔다 |
| `header` | 156 Stand_Dodge | 처음엔 **bad** → `jump`. **검수에서 진짜 클립으로**: 젖힘 + 구워 넣은 윗몸 숙임(`bend`) + 방향 맞춤(`aim` −51°) | 원본은 윗몸을 옆 뒤로 젖혔다 돌아올 뿐이다 (머리 최대 1.4 m/s). 숙임을 더하니 이마를 앞으로 찍는 헤더로 읽힌다 (usable) |
| `gk_ready` ↔ `ready` | 245 Idle_5 ↔ 250 Idle_10 | 서로 맞바꿈 | 사서 보니 Idle_10 이 무릎을 깊게 굽히고 손을 앞에 둔 골키퍼 자세, Idle_5 가 선 자세였다 |
| `volley` | 218 을 그대로 (왼발) | 좌우로 뒤집어 구움 → 오른발 | `shot`(오른발) · `shot_l`(왼발)과 이름 규칙을 맞췄다. `volley_l` 이 원본의 왼발이다 |
| `sp_flying` 의 발 | 오른발 | 왼발 | 원본이 왼발을 뻗는다 |
| `sp_overhead` · `overhead_kick` | 발이 앞으로 | 원본은 발이 뒤(−Z)로 지나간다 → **검수에서 몸을 180° 돌려 구웠다(`aim`)**: 돌아서며 뒤공중제비, 발이 +Z 로 지나가고, 끝에 다시 앞을 본다 | 뒤공중제비라서 그렇다. 이제 골을 등지고 세울 필요가 없다 (`pts.dir` 의 수평 성분이 +Z) |
| `sp_stomp` | 뛰어올라 두 발로 찍기 | 뛰지 않는 한 발 구르기 | 원본이 그렇다. `land` 는 발이 땅을 치는 순간(0.4초)에 손으로 적었다. 큰 그림이 필요하면 옛 `ground_slam` |
| `sp_rapid` | 주먹 세 번 + 발차기 | 손 휘두르기 둘(`hit` 0.17 · 0.97초) + 뛰어 돌려차기 | 원본이 무기 콤보다. 같은 이름의 점이 둘이라 `lib.point(이름, 'hit', 0 또는 1)` 로 읽는다 |
| `whirl` | 바닥 회전 | 한 손 물구나무 회전 | 원본의 골반이 바닥 높이라 몸이 땅속에 잠겼다 → 1.22 m 올려 짚은 손이 바닥에 닿게 했다 (`dy`) |
| `spin_move` | 311° 회전 | 360° | 끝에서 방향이 튀지 않게 49° 를 고르게 더했다 (`turn`) |
| `gk_dive_r` | 옆으로 몸을 던짐 (429 Parkour_Vault) | **검수에서 465 Leap_Right_and_Catch 를 옆으로 눕혀(`roll` + `dy`) 다시 만들었다** — 두 팔을 머리 위로 뻗고 수평으로 날아가 옆으로 떨어진다 | 파쿠르 볼트는 손이 가슴에 있고 발로 내려서서 다이빙으로 읽히지 않았다. 429 는 이제 쓰지 않는다 (usable) |
| `victory` | 1.0–2.4초 순환 | 2.6초 순환 | 좌우로 돌아보는 한 주기를 통째로 써야 한쪽만 보지 않는다 |

확인한 방향: `strafe_l` 은 +X(왼쪽)로 간다 · `gk_dive_r` 은 −X(오른쪽)로 몸을 던진다 — 이름을 바꿀 필요가 없었다.

### 11.3 게임 쪽이 알아야 할 약속

- **수평 이동은 클립에서 뺐다.** 표의 "이동 (x, z) m @구간" 이 원본이 그 구간에 간 거리다 — 게임이 캐릭터를 옮긴다. 순환 클립은 m/s.
- **뜨는 높이는 클립에 들어 있다** (`root` 가 `…/keep`). `air` = `{t:[도약, 착지], apex 골반 최고 높이 m, rise 서 있을 때보다 얼마나, tApex}`. 더 높이 띄우려면 게임이 루트에 더한다 (skyfall 의 `rootLift`).
- **골키퍼 다이빙**: `dive` = `{dir:[x, z] 몸을 던지는 쪽, dist 옆으로 가는 거리 m(권장값 1.6 — 손으로 적었다), t 뜬 구간, reach 손을 가장 뻗은 시각}`. `contact` 이벤트 = `reach`. 거울상(`gk_dive_l`)은 `dir` 의 x 가 뒤집혀 있다. 클립은 옆으로 누운 자세로 끝난다(`body` 이벤트) → `gk_down`(= `rise` 의 첫 프레임)으로 0.15초쯤 섞는다.
- **접촉 방향**: `pts[].dir` 은 그 순간 부위가 움직이는 방향이고, 클립에서 뺀 이동의 속도(`pts[].rv`)를 더한 **세계 기준**이다. 공을 차는 발동 클립은 수평 방향이 +Z(캐릭터의 앞)가 되게 구워 두었다(`aim` — §12.3 의 표) → 게임은 "접촉 순간 공이 모델의 앞으로 나간다"고 보면 되고, 공을 둘 자리만 `lib.pointOn()` 으로 받는다. `aim` 이 없는 클립 가운데 정면에서 15° 넘게 벗어나는 것: `sp_scissor` −24° · `volley` 23° · `chip` 20° (공의 방향은 게임이 정한다). 내려찍는 `sp_axe` · `sp_skyfall` 은 `dir` 이 아래를 향한다.
- **대신 트는 줄**: `lib.meta(이름).fallback` 이 참이면 다른 클립으로 대신하는 중이다 (`bad:true` 가 함께 있으면 못 쓸 동작이라는 뜻). **검수 뒤에는 그런 줄이 없다** — 배정표의 `states` 도 `punch1` · `punch2` · `header` 를 직접 가리킨다.
- 끝 자세: `power_up`(낮게 앉아 팔 벌림) · `defeat_tantrum`(주저앉음) · `blown_away`(누움) · `dash_strike`(낮은 런지)는 서 있는 자세로 돌아오지 않는다 — 다음 클립으로 0.15–0.25초 섞는다. `celebrate_slide` 는 달리는 자세로 끝난다.

### 11.4 최종 클립 표 (`node tools/animlib/table.mjs --fallback` 의 출력)

판정: good = 뜻한 동작으로 읽힌다 · usable = 쓸 수 있으나 흠이 있다 (`clip_quality.json` 의 note) · bad = 못 써서 다른 클립으로 대신한다. 시각은 1배속의 초, 자리는 기준 몸(키 1.8 m).

클립 132줄 · 묶음 locomotion 13개 124 KB · combat 17개 184 KB · reactions 10개 145 KB · magic 7개 96 KB · story 18개 264 KB · enemy 6개 89 KB · soccer 11개 118 KB · fight 6개 65 KB · keeper 6개 79 KB · special 19개 245 KB · emote 6개 90 KB · react 4개 50 KB · 기준 몸: 키 1.8 m · 골반 1.05 m

### soccer — 축구 (슛 · 패스 · 드리블 · 헤더 · 태클)

| 클립 | 판정 | 원본 [자른 구간] | 길이 × 배속 | 이벤트 (초) | 접촉점 (기준 몸, x 왼쪽+ · y 위 · z 앞+) | 이동 · 뜀 | 쓰임 |
|---|---|---|---|---|---|---|---|
| `volley` | good | 218 Step_in_High_Kick [0.07–1.27] | 1.2초 × 1.15 | swing@0.17 contact@0.325 footL@0.8 footR@1.1 | contact footR @0.325초 (-0.473, 1.105, 0.942) m |  | 발리 (오른발) — 허리 높이의 공을 찬다. Step_in_High_Kick 을 좌우로 뒤집어 구웠다 (원본은 왼발) |
| `slide_tackle` | good | 517 slide_right [0.03–1.67] | 1.633초 × 1.5 | swing@0.19 contact@0.3 body@0.433 | contact footR @0.3초 (0.013, 0.26, 1.482) m | 이동 (-0.01, 4.27) m @0.1–1.33초 | 슬라이딩 태클 — 발부터 미끄러져 들어간다. 이동 4.3 m 는 뺐다 (게임이 옮긴다). contact = 뻗은 발이 낮게 깔린 순간, active = 발이 앞에 나가 있는 구간(클립 초) |
| `spin_move` | good | 384 Quick_Step_and_Spin_Dodge [0.07–1.1] | 1.033초 × 1 | footR@0.6 footL@0.87 |  | 이동 (1.37, 1.35) m @0.17–0.93초 | 마르세유 턴 — 왼쪽으로 한 바퀴 돌며 빠져나간다 (원본 311° 를 360° 로 맞췄다) |
| `strafe_l` | usable | 525 Cautious_Crouch_Walk_Left [0–1.17] | 1.167초 순환 × 1 | footL@0.5 footR@0.73 |  | 1.37 m/s (1.6, 0) | 옆걸음 (왼쪽, +X) — 낮은 자세 |
| `dribble` | good | 536 run_fast_8 [0–0.7] | 0.7초 순환 × 1 | footL@0.1 footR@0.5 |  | 3.04 m/s (0, 2.13) | 드리블 달리기 (공을 가진 선수) |
| `overhead_kick` | usable | 452 Backflip [0.3–1.7] | 1.4초 × 1.1 | takeoff@0.37 swing@0.59 contact@0.7 land@1 footL@1.07 footR@1.07 | contact footR @0.7초 (0.085, 1.925, -0.418) m | 이동 (-0.1, -0.05) m @0.1–0.63초<br>뜸 0.37–1초 · 골반 1.49 m (+0.44) @0.83초 | 오버헤드 킥 (일반) — 돌아서며 제자리 뒤공중제비. 머리 위(1.9 m)에서 발이 골 쪽(+Z)으로 지나가며 찬다. 착지 뒤 다시 돌아선다 (aim 으로 180° 를 구웠다) |
| `header` | usable | 156 Stand_Dodge [0.2–1.3] | 1.1초 × 1.2 | footR@0.17 swing@0.34 contact@0.45 footR@0.8 | contact head @0.45초 (-0.29, 1.224, 0.026) m |  | 헤더 (서서 · 뛰어서 공용) — 윗몸을 옆 뒤로 젖혔다가 이마를 앞으로 찍는다. Stand_Dodge 의 젖힘에 윗몸 숙임(bend)을 구워 만들었다. 뜨는 높이는 게임이 준다 |
| `tackle_stand` | usable | 213 Leg_Sweep [0.4–1.47] | 1.067초 × 1.5 | swing@0.32 contact@0.43 | contact footR @0.43초 (-0.255, 0.236, 0.563) m | 이동 (0.25, 0.01) m @0.4–0.87초 | 서서 태클 — 낮게 돌려 쓸어 찬다 |
| `chip` | good | 209 Boxing_Guard_Right_Straight_Kick [0.27–1.3] | 1.033초 × 1.05 | swing@0.19 contact@0.3 footR@0.8 | contact footR @0.3초 (-0.275, 0.391, 0.562) m |  | 칩 · 로빙 — 오른발 앞차기. 발이 낮을 때(0.3 m) 공 밑을 떠 올린다 |
| `backpedal` | good | 544 Walk_Backward [0–0.87] | 0.867초 순환 × 1 | footL@0.13 footR@0.43 |  | 1.39 m/s (0, -1.2) | 뒷걸음 (공을 보며 물러남) |
| `shot` | good | 410 Kick_a_Soccer_Ball [0.1–1.1] | 1초 × 1.3 | swing@0.24 contact@0.363 footR@0.87 | contact footR @0.363초 (-0.004, 0.209, 0.4) m |  | 슛 (기본) — 왼발을 딛고 오른발 인스텝으로 찬다. 접촉점에 공을 둔다 |
| `pass` | good | = shot | 1초 × 1.6 | swing@0.24 contact@0.363 footR@0.87 | contact footR @0.363초 (-0.004, 0.209, 0.4) m |  | 짧은 패스 — 같은 킥을 1.6배속으로 (접촉 0.23초) |
| `pass_l` | good | ⇋ pass (좌우 거울상) | 1초 × 1.6 | swing@0.24 contact@0.363 footL@0.87 | contact footL @0.363초 (0.004, 0.209, 0.4) m |  | 짧은 패스 (왼발) |
| `shot_l` | good | ⇋ shot (좌우 거울상) | 1초 × 1.3 | swing@0.24 contact@0.363 footL@0.87 | contact footL @0.363초 (0.004, 0.209, 0.4) m |  | 슛 (왼발) — shot 의 좌우 거울상 |
| `slide_tackle_l` | good | ⇋ slide_tackle (좌우 거울상) | 1.633초 × 1.5 | swing@0.19 contact@0.3 body@0.433 | contact footL @0.3초 (-0.013, 0.26, 1.482) m | 이동 (0.01, 4.27) m @0.1–1.33초 | 슬라이딩 태클 (반대쪽) |
| `spin_move_l` | good | ⇋ spin_move (좌우 거울상) | 1.033초 × 1 | footL@0.6 footR@0.87 |  | 이동 (-1.37, 1.35) m @0.17–0.93초 | 스핀 무브 (반대로 돎) |
| `strafe_r` | usable | ⇋ strafe_l (좌우 거울상) | 1.167초 순환 × 1 | footR@0.5 footL@0.73 |  | 1.37 m/s (-1.6, 0) | 옆걸음 (오른쪽) |
| `volley_l` | good | ⇋ volley (좌우 거울상) | 1.2초 × 1.15 | swing@0.17 contact@0.325 footR@0.8 footL@1.1 | contact footL @0.325초 (0.473, 1.105, 0.942) m |  | 발리 (반대 발) |

### fight — 격투 (잽 · 훅 · 발차기)

| 클립 | 판정 | 원본 [자른 구간] | 길이 × 배속 | 이벤트 (초) | 접촉점 (기준 몸, x 왼쪽+ · y 위 · z 앞+) | 이동 · 뜀 | 쓰임 |
|---|---|---|---|---|---|---|---|
| `punch1` | good | 191 Left_Jab_from_Guard [0.2–1.1] | 0.9초 × 1.1 | swing@0.08 hit@0.185 footL@0.2 footR@0.7 footL@0.9 | hit handL @0.185초 (-0.212, 1.271, 0.824) m |  | 1타 — 가드에서 왼손 잽 (검수에서 191 Left_Jab_from_Guard 를 사서 바꿨다. Punch_Combo 에는 잽이 없었다) |
| `punch2` | good | 193 Left_Hook_from_Guard [0.13–0.93] | 0.8초 × 1 | swing@0.04 footL@0.13 hit@0.15 | hit handL @0.15초 (-0.078, 1.357, 0.626) m |  | 2타 — 왼손 훅, 몸이 따라 돈다 (검수에서 193 Left_Hook_from_Guard 를 사서 바꿨다) |
| `punch3` | good | 198 Punch_Combo [1.03–1.87] | 0.833초 × 1.3 | swing@0.11 hit@0.22 | hit handR @0.22초 (-0.128, 1.289, 0.401) m | 이동 (-0.1, -0.06) m @0.1–0.73초 | 3타 — 오른손 어퍼컷 (띄우기). 접촉 = 주먹이 가장 빠르게 올라가는 순간(턱 높이 1.2 m) |
| `kick_high` | good | 218 Step_in_High_Kick [0.07–1.27] | 1.2초 × 1.1 | swing@0.17 hit@0.326 footR@0.8 footL@1.1 | hit footL @0.326초 (0.471, 1.109, 0.946) m |  | 막타 — 한 걸음 들어가며 왼발 하이킥 |
| `shoulder` | usable | 220 Shield_Push_Left [0.47–1.8] | 1.333초 × 1.6 | swing@0.54 hit@0.629 footR@1.27 | hit handL @0.629초 (-0.245, 1.342, 0.712) m |  | 어깨 · 팔로 밀쳐내기 (왼쪽) — 웅크렸다가 왼팔로 밀어 올린다 |
| `ready` | usable | 245 Idle_5 [0–1.83] | 1.833초 순환 × 1 |  |  |  | 대기 (필드) — 한 발을 살짝 뺀 선 자세 (Idle_5. 배정표의 Idle_10 은 gk_ready 로 보냈다) |
| `shoulder_r` | usable | ⇋ shoulder (좌우 거울상) | 1.333초 × 1.6 | swing@0.54 hit@0.629 footL@1.27 | hit handR @0.629초 (0.245, 1.342, 0.712) m |  | 어깨치기 (오른어깨) |

### keeper — 골키퍼

| 클립 | 판정 | 원본 [자른 구간] | 길이 × 배속 | 이벤트 (초) | 접촉점 (기준 몸, x 왼쪽+ · y 위 · z 앞+) | 이동 · 뜀 | 쓰임 |
|---|---|---|---|---|---|---|---|
| `gk_dive_r` | usable | 465 Leap_Right_and_Catch [0.3–1.2] | 0.9초 × 1.2 | takeoff@0.3 swing@0.39 contact@0.5 body@0.9 | contact hands @0.5초 (-0.827, 0.886, 0.368) m | 이동 (-0.51, 0.43) m @0.1–0.8초<br>뜸 0.23–0.87초 · 골반 1.25 m (+0.2) @0.3초<br>다이빙 (-1, 0) 1.6 m · 손 뻗음 @0.5초 | 골키퍼 다이빙 (오른쪽, -X) — 두 팔을 머리 위로 뻗고 몸을 옆으로 눕혀 날아가 옆으로 떨어진다. Leap_Right_and_Catch(위로 뛰어 잡기)를 옆으로 눕혀(roll) 만들었다. 옆으로 가는 거리는 게임이 준다 (dive.dist) |
| `gk_catch_high` | good | 465 Leap_Right_and_Catch [0.1–1.6] | 1.5초 × 1.2 | takeoff@0.43 swing@0.62 contact@0.73 land@1.067 | contact hands @0.73초 (-0.315, 2.361, 0.335) m | 이동 (-0.58, 0.37) m @0.2–1.23초<br>뜸 0.43–1.07초 · 골반 1.53 m (+0.48) @0.73초 | 높은 공 잡기 — 뛰어올라 두 손으로 잡고 내려와 품는다 |
| `gk_punch` | good | 214 Punch_Forward_with_Both_Fists [0.97–2.6] | 1.633초 × 1.4 | swing@0.39 contact@0.5 | contact hands @0.5초 (-0.064, 1.344, 0.729) m |  | 펀칭 — 두 주먹을 가슴에서 앞으로 내지른다 |
| `gk_scoop` | usable | 280 Female_Crouch_Pick_Throw_Forward [0.4–1.6] | 1.2초 × 1.4 | swing@0.49 contact@0.6 | contact hands @0.6초 (0.14, 0.443, 0.408) m |  | 굴러온 공 줍기 — 허리를 숙여 두 손으로 (손 높이 0.44 m) |
| `gk_throw` | good | 280 Female_Crouch_Pick_Throw_Forward [1.6–3.5] | 1.9초 × 1.3 | footL@0.57 release@0.797 | release handR @0.797초 (-0.311, 1.828, 0.402) m | 이동 (0.01, 0.4) m @0.13–0.8초 | 던지기 — 오른손 오버핸드 |
| `gk_ready` | good | 250 Idle_10 [0–3.67] | 3.667초 순환 × 1 |  |  |  | 골키퍼 대기 — 무릎을 깊게 굽히고 두 손을 앞에 둔 자세 (Idle_10. 배정표는 Idle_5 였는데 사서 보니 이쪽이 골키퍼답다) |
| `gk_dive_l` | usable | ⇋ gk_dive_r (좌우 거울상) | 0.9초 × 1.2 | takeoff@0.3 swing@0.39 contact@0.5 body@0.9 | contact hands @0.5초 (0.827, 0.886, 0.368) m | 이동 (0.51, 0.43) m @0.1–0.8초<br>뜸 0.23–0.87초 · 골반 1.25 m (+0.2) @0.3초<br>다이빙 (1, 0) 1.6 m · 손 뻗음 @0.5초 | 골키퍼 다이빙 (왼쪽) |

### special — 필살기 발동 동작

| 클립 | 판정 | 원본 [자른 구간] | 길이 × 배속 | 이벤트 (초) | 접촉점 (기준 몸, x 왼쪽+ · y 위 · z 앞+) | 이동 · 뜀 | 쓰임 |
|---|---|---|---|---|---|---|---|
| `sp_overhead` | usable | 413 Backflip_and_Rise [0.2–2.67] | 2.467초 × 1.1 | takeoff@0.3 swing@0.66 contact@0.77 body@1 footL@1.13 footR@1.33 rise@1.7 | contact footR @0.77초 (0.316, 1.42, -0.248) m | 이동 (0.13, 1.37) m @0.3–1.6초<br>뜸 0.3–1.1초 · 골반 1.29 m (+0.24) @0.57초 | 필살 오버헤드 — 돌아서며 뒤공중제비, 엎드려 떨어진 뒤 일어나며 다시 돌아선다. 발이 골 쪽(+Z)으로 지나가며 찬다 (aim 으로 180° 를 구웠다) |
| `sp_volley` | good | 207 Roundhouse_Kick [0.7–2] | 1.3초 × 1.1 | takeoff@0.43 swing@0.63 contact@0.735 land@0.8 footL@0.83 footR@1.13 | contact footR @0.735초 (0.818, 1.607, -0.16) m | 이동 (0.06, 1.75) m @0.13–1.1초<br>뜸 0.43–0.8초 · 골반 1.38 m (+0.34) @0.6초 | 필살 발리 — 돌며 뛰어올라 오른발 돌려차기 (1.6 m). 발이 +Z 로 쓸고 지나가는 순간이 접촉 |
| `sp_flying` | good | 422 Rising_Flying_Kick [0–1.2] | 1.2초 × 1 | takeoff@0.07 swing@0.34 contact@0.45 land@0.633 footR@0.67 footL@0.9 | contact footL @0.45초 (-0.088, 1.546, 1.216) m | 이동 (-0.06, 2.11) m @0.13–1초<br>뜸 0.07–0.63초 · 골반 1.53 m (+0.48) @0.37초 | 필살 날아차기 — 달리던 그대로 뛰어 왼발을 앞으로 뻗는다 (1.5 m) |
| `sp_header` | good | 463 Run_and_Jump [0.3–2.3] | 2초 × 1 | takeoff@0.23 swing@0.39 contact@0.5 body@0.9 footL@1.33 footR@1.33 | contact head @0.5초 (-0.205, 1.629, 0.785) m | 이동 (-0.08, 4.82) m @0.17–1.73초<br>뜸 0.23–1.3초 · 골반 1.68 m (+0.63) @0.57초 | 필살 다이빙 헤더 — 몸을 던져 날아가 이마로, 앞구르기로 일어난다 |
| `sp_skyfall` | usable | 457 Jumping_Punch [0.43–2.5] | 2.067초 × 1.1 | takeoff@0.17 swing@0.74 contact@0.85 land@1.1 footL@1.1 footR@1.2 | contact handL @0.85초 (0.298, 2.015, 0.788) m | 이동 (-0.11, 2.21) m @0.13–1.43초<br>뜸 0.17–1.1초 · 골반 2.1 m (+1.05) @0.57초 | 필살 낙하 강타 — 높이 뛰어 왼 주먹으로 내리찍고 네 발로 내려앉는다 (발이 아니라 주먹) |
| `sp_spin` | good | 216 Lunge_Spin_Kick [0.47–1.63] | 1.167초 × 1.2 | footR@0.53 swing@0.69 contact@0.8 footL@1.03 | contact footL @0.8초 (-0.764, 1.589, 0.261) m | 이동 (0.05, 1.24) m @0.1–0.9초 | 필살 회전 킥 — 낮게 감았다가 돌며 왼발 하이킥 (1.6 m) |
| `sp_stomp` | usable | 257 Angry_Ground_Stomp_2 [0.3–1.5] | 1.2초 × 1 | footL@0.27 footR@0.37 land@0.4 | land footR @0.4초 (-0.057, 0.092, 0.467) m |  | 발 구르기 — 오른발로 땅을 내리찍는다 (뛰지 않는다). land = 발이 땅을 치는 순간 |
| `sp_axe` | good | 215 High_Kick [0.47–1.7] | 1.233초 × 1.2 | footL@0.13 swing@0.64 contact@0.75 footR@1.07 | contact footR @0.75초 (0.098, 1.066, 0.722) m | 이동 (0.67, 0.92) m @0.13–1.1초 | 필살 내려찍기 — 오른발을 머리 위(1.8 m)까지 차올렸다 내려찍는다. 접촉은 내려오는 발 |
| `sp_charge` | good | 206 Spartan_Kick [0.1–1.3] | 1.2초 × 1 | swing@0.29 contact@0.4 footR@1.03 footL@1.2 | contact footR @0.4초 (-0.195, 1.021, 0.878) m |  | 필살 밀어차기 — 무릎을 접었다 오른발바닥으로 민다. 접촉 = 발이 앞 위로 가장 빠르게 나가는 순간 (1.0 m) |
| `sp_heel` | good | 399 Step_Step_Turn_Kick [0.8–2] | 1.2초 × 1.2 | footL@0.6 swing@0.63 contact@0.735 footR@1.1 | contact footR @0.735초 (1.004, 1.425, 0.001) m | 이동 (0.28, 0.58) m @0.17–0.87초 | 필살 뒤돌려차기 — 돌아서며 오른발 뒤꿈치로 (1.4 m) |
| `sp_rapid` | usable | 202 Weapon_Combo_1 [0.6–3.4] | 2.8초 × 1.6 | hit@0.17 hit@0.97 swing@1.29 takeoff@1.3 contact@1.4 land@1.767 footR@1.8 footL@2.77 | hit handR @0.17초 (0.402, 0.82, 0.649) m<br>hit handL @0.97초 (0.304, 1.254, 0.567) m<br>contact footR @1.4초 (0.97, 1.116, 0.19) m | 이동 (0.16, 1.89) m @0.2–2.2초<br>뜸 1.3–1.77초 · 골반 1.39 m (+0.34) @1.5초 | 필살 연타 — 오른손 내려치기 · 왼손 휘두르기 뒤 뛰어 돌려차기 (손 타격은 둘) |
| `power_up` | good | 17 Skill_01 [0–1.07] | 1.067초 × 1 | release@0.415 | release hands @0.415초 (0.038, 1.235, 0.109) m | 이동 (0.05, 0.2) m @0.1–0.83초 | 기 모으기 — 두 팔을 휘둘러 내리며 낮게 앉는다. 끝 자세 유지 |
| `roar` | good | 51 Shouting_Angrily [2–3.9] | 1.9초 × 1.1 | footR@0.73 release@0.8 | release hands @0.8초 (0.043, 1.384, 0.262) m | 이동 (0.05, -0.1) m @0.1–0.8초 | 포효 — 웅크렸다 두 팔을 벌려 내지른다 |
| `sp_twister` | good | 397 360_Power_Spin_Jump [0.8–2.4] | 1.6초 × 1.1 | takeoff@0.53 swing@0.66 contact@0.77 land@0.933 footR@0.97 footL@1.27 | contact footL @0.77초 (0.831, 1.595, 0.239) m | 이동 (-0.28, 2.22) m @0.17–1.33초<br>뜸 0.53–0.93초 · 골반 1.19 m (+0.14) @0.73초 | 회오리 — 몸을 눕혀 공중에서 한 바퀴 (버터플라이 트위스트) |
| `whirl` | good | 395 Breakdance_1990 [0–0.5] | 0.5초 순환 × 1 |  |  |  | 회전 돌파 — 한 손 물구나무로 도는 브레이크댄스(1990). 원본은 골반이 바닥 높이에 있어 몸이 땅속에 잠긴다 → 짚은 손이 바닥에 닿게 1.22 m 올렸다 |
| `charge_run` | good | 512 Male_Head_Down_Charge [0–0.5] | 0.5초 순환 × 1 | footL@0.17 footR@0.43 |  | 5.99 m/s (0.01, 2.99) | 필살 돌파 dash — 무적 돌진 |
| `dash_strike` | usable | 19 Skill_03 [0.3–1.63] | 1.333초 × 1.2 | footR@0.27 footR@0.73 swing@0.74 hit@0.85 footL@0.9 | hit handR @0.85초 (-0.873, 0.949, 0.234) m | 이동 (-0.2, -0.02) m @0.73–1.17초 | 돌진 베기 — 낮게 감았다 오른팔을 크게 휘두른다 |
| `ride` | usable | 390 Stand_on_Pole_and_Balance [0–1.83] | 1.833초 순환 × 1 |  |  |  | 필살 돌파 ride — 탈것 위에 올라탄 자세 |
| `sp_scissor` | usable | 456 Jumping_Head_Scissor_Takedown [0.3–3.3] | 3초 × 1 | takeoff@0.3 swing@0.49 contact@0.6 body@1.66 footR@1.93 land@1.933 footL@2.2 | contact footL @0.6초 (0.279, 2.094, 1.409) m | 이동 (0.7, 4.08) m @0.13–2.57초<br>뜸 0.3–1.93초 · 골반 1.95 m (+0.9) @0.7초 | 필살 가위차기 (발리의 변주) — 달려가 높이 뛰어 두 다리를 앞으로, 물구나무로 내려와 일어난다 |

### emote — 세리머니 · 감정

| 클립 | 판정 | 원본 [자른 구간] | 길이 × 배속 | 이벤트 (초) | 접촉점 (기준 몸, x 왼쪽+ · y 위 · z 앞+) | 이동 · 뜀 | 쓰임 |
|---|---|---|---|---|---|---|---|
| `celebrate_backflip` | good | 452 Backflip [0.1–2.1] | 2초 × 1 | takeoff@0.57 land@1.2 footL@1.27 footR@1.27 |  | 뜸 0.57–1.2초 · 골반 1.49 m (+0.44) @1.03초 | 골 세리머니 1 — 뒤공중제비 |
| `flex` | good | 388 Show_Both_Arm_Muscles [0.1–1.8] | 1.7초 × 1 |  |  |  | 골 세리머니 2 — 알통 자랑 |
| `celebrate_slide` | usable | 516 slide_light [0.1–1.1] | 1초 × 1 |  |  | 이동 (-0.02, 4.44) m @0.1–0.87초 | 세리머니 — 엉덩이로 미끄러졌다 일어난다 (무릎 슬라이딩은 아니다) |
| `victory` | good | 412 victory [2.17–4.77] | 2.6초 순환 × 1 |  |  |  | 승리 포즈 (순환) — 두 팔을 들고 좌우로 돌아보며 환호한다 |
| `taunt` | usable | 88 Chest_Pound_Taunt [1.4–3.47] | 2.067초 × 1 |  |  | 이동 (-0.09, 0.05) m @0.03–0.37초 | 도발 |
| `defeat_tantrum` | good | 368 Angry_To_Tantrum_Sit [1.2–6] | 4.8초 × 1 |  |  | 이동 (-0.17, -0.2) m @0.1–1.13초 | 패배 3 — 주저앉아 발버둥 |

### react — 피격 · 넉다운

| 클립 | 판정 | 원본 [자른 구간] | 길이 × 배속 | 이벤트 (초) | 접촉점 (기준 몸, x 왼쪽+ · y 위 · z 앞+) | 이동 · 뜀 | 쓰임 |
|---|---|---|---|---|---|---|---|
| `blown_away` | good | 182 Shot_and_Blown_Back [0.7–2.4] | 1.7초 × 1.2 | takeoff@0.2 body@0.467 footR@1.1 footL@1.13 |  | 이동 (0.02, -5.73) m @0.1–0.83초<br>뜸 0.2–1.03초 · 골반 0.91 m (+-0.14) @0.2초 | 날아감 — 필살 슛 · 궁극기에 튕겨 나감 |
| `shocked` | good | 172 Electrocution_Reaction [2.43–3] | 0.567초 순환 × 1 |  |  | 0.15 m/s (-0.04, -0.07) | 감전 (thunder 원소 피격) |
| `stumble` | good | 416 Hit_in_Back_While_Running [0.1–1.87] | 1.767초 × 1.2 | footR@1.43 footL@1.63 |  | 이동 (-0.23, 3.72) m @0.17–1.57초 | 앞으로 휘청 — 달리다 맞음 · 몸싸움에 밀림 |
| `burn_hop` | usable | 326 jumping_jacks [0–1.1] | 1.1초 순환 × 1.4 |  |  |  | 불붙어 폴짝 (fire 원소 피격) |

---

## 12. 검수 기록 (2차 — 애니메이션 검수)

> 검수한 날 2026-12-17 · 영웅 `assets/heroes/yi_sunsin.glb` · 구매 기록 `tools/pipeline/manifest/clips_review.json` · 판정 `tools/pipeline/manifest/clip_quality.json` (`reviewed:true` 가 손댄 줄)
> 다시 돌리는 법: `node tools/animlib/build.mjs && node tools/animlib/check.mjs && node tools/animlib/coverage.mjs && node tools/animlib/loadtest.mjs && node tools/animlib/timing.mjs && node tools/pipeline/validate_clip_plan.mjs`

### 12.1 무엇을 봤나

| # | 검사 | 도구 | 처음 결과 | 고친 뒤 |
|---|---|---|---|---|
| 1 | 배정표의 이름이 모두 `index.json` 으로 풀리는가, 발동 11 · 세이브 6 이 서로 다른 클립인가 | `tools/animlib/coverage.mjs` (새로 씀) | **실패 1건** — 세이브 `slash` 의 클립 `atk1` 이 기본 동작 `punch1`(대신 트는 줄)과 같은 클립 | 통과 (상태 90 → 진짜 클립 71 · 주 동작 27개가 서로 · 기본 동작과 다름 · 알림 1건) |
| 2 | 진짜 브라우저에서 모든 묶음을 싣고 132클립을 끝까지 틀기 | `tools/animlib/loadtest.mjs` (새로 씀, Playwright) | 통과 (콘솔 오류 0 · NaN 0) | 통과 — 표본 8,178개 · 상자 높이 최대 2.16 m(`cast_raise`) · 관절 최저 −3.9 cm(옛 `rise` 의 손) |
| 3 | 연속 사진을 새로 찍어 눈으로 | `shot.mjs clip …` → `.work/_review/` | 아래 12.2 의 흠들 | 고친 클립은 다시 찍어 다시 봤다 |
| 4 | 권장 배속에서의 접촉 시각 | `tools/animlib/timing.mjs` (새로 씀) | 슬라이딩 태클 0.38초 · `punch3` 0.23초 · `punch1/2`(= `atk1/2`) 0.30초가 기준 밖 | 기준이 있는 20줄 모두 통과 (12.4) |
| 5 | 꼭 필요한데 없거나 못 쓸 동작 | Meshy 목록 678개를 다시 훑음 | `punch1` · `punch2` 가 bad | 191 · 193 을 삼 (16 크레딧, 6개 한도 중 2개) |

눈으로 연 판 (모두 이번에 새로 찍은 것): 발동 `sp_overhead` `sp_volley` `sp_spin` `sp_stomp` `sp_axe` `power_up` `sp_charge` `sp_heel` `sp_flying` `sp_header` `sp_skyfall` `sp_rapid` `cast_raise` `point` + 변주 `overhead_kick` `sp_scissor` ·
세이브 `cast_channel` `ground_slam` `atk1` `sp_twister` `roar` `open_door` + 변주 `launcher` `gk_punch` · 기본 `shot` `shot_l` `pass` `pass_l` `slide_tackle` `slide_tackle_l` `header` `punch1` `punch2` `punch3` `kick_high` ·
골키퍼 `gk_dive_r` `gk_dive_l` `gk_catch_high` `gk_punch` · 세리머니 `celebrate_backflip` `flex` `cheer` `celebrate_slide` · 쓰러짐 `knockdown` `getup` · 수비 필살 `plunge` · 문서용 묶음 판 `anim_fight.webp`.
모두 +Z 를 보고 시작하고, 접촉 표시가 치는 부위 위에 놓이며, 거울상(`shot_l` `pass_l` `slide_tackle_l` `gk_dive_l`)은 좌우가 정확히 뒤집힌다. 순환 33개는 이음매에서 뼈가 튀는 거리가 클립 안의 한 프레임 이동보다 작다 (loadtest 가 잰다 — 가장 큰 것 `sprint` 22.5 cm / 클립 안 35.9 cm).

### 12.2 찾은 것과 고친 것

| 찾은 것 | 고친 것 |
|---|---|
| **주먹 연타의 1 · 2타가 칼 휘두르기였다.** `punch1 → atk1`(한 손 사선 베기, hit 0.30초) · `punch2 → atk2`(백핸드 긋기). 세이브 `slash` 와 같은 클립이라 "필살기는 기본 동작과 달라 보여야 한다"도 어겼다 | **191 Left_Jab_from_Guard · 193 Left_Hook_from_Guard 를 사서** `punch1`(가드에서 왼손 잽, hit 0.185초 ×1.1 = 0.17초) · `punch2`(왼손 훅, 0.15초 ×1.0)를 만들었다. `states.punch1/2` 를 되돌렸다 |
| `punch3`(어퍼컷)의 hit 가 0.23초 — 기준 0.12–0.20초 밖. 접촉이 주먹이 다 올라간 꼭대기에 찍혀 있었다 | 시작을 1.03초로 늦추고 접촉을 주먹이 가장 빠른 순간(턱 높이 1.29 m)으로 → ×1.3 에서 0.17초 |
| **헤더가 없었다.** `header → jump`(0.37초짜리 도약 시작 클립). 머리가 움직이지 않는다 | 산 156 Stand_Dodge 의 젖힘에 윗몸 숙임(`bend` −14° → +42°)을 구워 넣고 `aim` 으로 방향을 맞췄다. 젖혔다가 이마를 앞 아래로 찍는다 (usable). `states.header_stand/jump → header` |
| **골키퍼 다이빙이 다이빙으로 안 보였다.** 파쿠르 볼트를 −50° 돌린 것 — 손이 가슴에 있고 발로 내려선다 | 465 Leap_Right_and_Catch(두 팔을 머리 위로 뻗고 뛰어 잡기)를 옆으로 눕혀(`roll` 0 → 82 → 100°) 바닥까지 내렸다(`dy`). 두 팔을 뻗고 수평으로 날아가 옆으로 떨어진다 (usable). `dive.dist` 는 1.6 m 로 손으로 적었다 |
| **슬라이딩 태클이 느렸다.** contact 0.57초 ÷ 1.5 = 0.38초 (기준 0.20초). 발은 0.14초부터 이미 앞에 나가 있는데 접촉을 "가장 멀리 뻗은 순간"에 찍었다 | contact 를 뻗은 발이 낮게 깔린 순간(0.30초 · 0.26 m)으로 → 0.20초. `active: [0.14, 0.9]`(판정 구간 권장값)을 실었다 |
| **이동하며 치는 클립의 접촉 방향이 틀렸다.** `pts.dir` 을 이동을 뺀 몸 기준으로 재서 `sp_flying` 이 (0.83, 0.54, −0.12) · 0.9 m/s(옆으로!), `sp_header` 가 아래-뒤로 나왔다 | 뺀 이동의 속도 `rv` 를 도로 더해 세계 기준으로 적는다 (`build.mjs`). `sp_flying` (0.24, 0.18, 0.95) · `sp_header` (0.03, −0.34, 0.94) · `slide_tackle` (0.08, −0.23, 0.97). `lib.pointOn()` 도 같이 고쳤다 |
| **돌려차기류의 접촉이 늦었다.** `sp_spin` 0.878초는 발이 내려오는 중, `sp_volley` 0.787초 · `sp_heel` 0.764초는 발이 정면을 지난 뒤, `sp_charge` 0.53초는 다 뻗고 발이 내려가는 중(공이 발 밑에 그려졌다) | 원본을 프레임별로 재어(`probe.mjs`) 옮겼다: `sp_spin` 0.80 · `sp_volley` 0.735 · `sp_heel` 0.735 · `sp_charge` 0.40초 (발이 가장 높이 · 빠르게 지나가는 순간) |
| **발동 클립마다 공이 나가는 쪽이 제각각이었다.** 오버헤드 둘은 −Z(뒤), 돌려차기 셋은 옆(±X), `sp_rapid` 는 41° 비스듬히 | `aim` 을 새로 만들어 구웠다 — 12.3 |
| 수비 필살 `shock` 이 작은 발 구르기(`sp_stomp`)였고 발동 `stomp` 의 준비 동작과 같은 클립이었다 | `shock = {pre: jump, clip: plunge, event: hit}` — 옛 클립 `plunge`(공중에서 떨어져 한 무릎으로 내려앉음). `sp_stomp` 는 발동 `stomp` 의 준비 동작으로만 쓴다 |
| 발동 `spin` 의 변주(`alt`)가 세이브 `vortex` 의 주 동작 `sp_twister` 였다 | `alt` 를 뺐다 |
| 배정표의 `popUp.lead` · `height` 가 어림값 그대로였다 (overhead 2.0 → 실제 1.42 m 등), `rapid` 의 설명이 "hit 세 번" | `index.json` 의 접촉 시각 ÷ 배속 · 접촉 높이로 갈았다. skyfall 은 `rootLift` 를 1.2 로 내려 합이 3.2 m. 설명은 "손 타격 두 번" |
| `probe.mjs` 의 `--step` 은 프레임 수다 (초로 주면 죽는다) | 고치지 않음 — 쓰는 법만 적어 둔다 |

### 12.3 접촉 방향 약속 — `aim`

`aim` 을 준 클립은 **타격 순간 부위가 움직이는 수평 방향이 정확히 +Z** 다. 몸과 골반이 간 길을 함께 Y 축으로 돌려 구웠고, 클립의 처음과 끝은 앞(0°)을 본다 — 게임은 모델을 목표 쪽으로 세우고 그대로 틀면 된다.
`index.json` 의 `aim` = 접촉 때 몸이 돌아가 있는 각(도, + = 캐릭터의 왼쪽으로).

| 클립 | aim | 도는 구간 → 되도는 구간 (클립 초) | 접촉점 (x 왼쪽+, y, z 앞+) m | 보이는 모습 |
|---|---|---|---|---|
| `sp_overhead` | 176° | 0–0.33 → 1.65–2.4 (한 바퀴를 마저 돈다) | (0.32, 1.42, −0.25) | 돌아서며 뒤공중제비, 엎드려 떨어진 뒤 일어나며 다시 앞을 봄. 이동 +1.37 m(골 쪽) |
| `overhead_kick` | −167° | 0–0.3 → 1.0–1.37 | (0.09, 1.93, −0.42) | 돌아서며 제자리 뒤공중제비, 착지 뒤 돌아섬 |
| `sp_volley` | 105° | 0–0.58 → 1.04–1.27 | (0.82, 1.61, −0.16) | 옆으로 선 채 발이 +Z 로 쓸고 지나감 — 공은 몸의 왼쪽 0.8 m |
| `sp_spin` | −80° | 0–0.64 → 0.92–1.14 | (−0.76, 1.59, 0.26) | 공은 몸의 오른쪽 0.8 m |
| `sp_heel` | 105° | 0–0.58 → 0.95–1.17 | (1.00, 1.43, 0.00) | 공은 몸의 왼쪽 1.0 m |
| `sp_rapid` | 41° | 1.0–1.24 → 1.7–2.77 | (0.97, 1.12, 0.19) | 손 타격 둘은 그대로, 마지막 돌려차기만 맞춤 |
| `header` | −51° | 0–0.3 → 0.6–1.0 | (−0.29, 1.22, 0.03) | 젖히며 오른쪽으로 돌았다가 이마를 +Z 로 찍음 |

`aim` 을 주지 않은 발동 클립: `sp_charge`(0°) · `sp_header`(2°) · `sp_flying`(14°) 은 이미 앞을 향한다. `sp_scissor`(−24°)는 몸이 4 m 를 날아가는 동작이라 돌리면 가는 길이 틀어져서 두었다. `sp_axe` · `sp_skyfall` · `sp_stomp` 는 내려찍는 동작이다.
흠: 땅에 선 채 도는 구간(`sp_overhead` 의 앞 0.33초 · `header`)에서는 디딘 발이 제자리에서 돈다. 접촉점이 몸의 옆에 있는 클립은 공을 `popUp` 으로 그 자리에 띄워야 한다 (`lib.pointOn(hero, 이름)` 의 `p`).

### 12.4 타이밍 표 (`node tools/animlib/timing.mjs --md`)

실제 시각 = 클립 안의 시각 ÷ 권장 배속. 기준이 "—" 인 줄은 참고다 (세이브 · 수비 필살은 게임이 `timeForImpact()` 로 공이 오는 때에 맞춘다).

| 쓰임 | 클립 | 이벤트 | 클립 안의 시각 | 권장 배속 | 실제 시각(초) | 기준(초) | 판정 |
|---|---|---|---|---|---|---|---|
| 짧은 패스 | `pass` | contact | 0.363 | ×1.6 | **0.23** | 0–0.25 | 통과 |
| 짧은 패스 (왼발) | `pass_l` | contact | 0.363 | ×1.6 | **0.23** | 0–0.25 | 통과 |
| 슛 | `shot` | contact | 0.363 | ×1.3 | **0.28** | 0.25–0.45 | 통과 |
| 슛 (왼발) | `shot_l` | contact | 0.363 | ×1.3 | **0.28** | 0.25–0.45 | 통과 |
| 슬라이딩 태클 | `slide_tackle` | contact | 0.3 | ×1.5 | **0.2** | 0–0.2 | 통과 |
| 슬라이딩 태클 (반대) | `slide_tackle_l` | contact | 0.3 | ×1.5 | **0.2** | 0–0.2 | 통과 |
| 1타 잽 | `punch1` | hit | 0.185 | ×1.1 | **0.17** | 0.12–0.2 | 통과 |
| 2타 훅 | `punch2` | hit | 0.15 | ×1 | **0.15** | 0.12–0.2 | 통과 |
| 3타 어퍼컷 | `punch3` | hit | 0.22 | ×1.3 | **0.17** | 0.12–0.2 | 통과 |
| launch overhead | `sp_overhead` | contact | 0.77 | ×1.1 | **0.7** | 0.35–0.9 | 통과 |
| launch volley | `sp_volley` | contact | 0.735 | ×1.1 | **0.67** | 0.35–0.9 | 통과 |
| launch spin | `sp_spin` | contact | 0.8 | ×1.2 | **0.67** | 0.35–0.9 | 통과 |
| launch stomp | `sp_axe` | contact | 0.75 | ×1.2 | **0.63** | 0.35–0.9 | 통과 |
| launch charge | `sp_charge` | contact | 0.4 | ×1 | **0.4** | 0.35–0.9 | 통과 |
| launch heel | `sp_heel` | contact | 0.735 | ×1.2 | **0.61** | 0.35–0.9 | 통과 |
| launch flying | `sp_flying` | contact | 0.45 | ×1 | **0.45** | 0.35–0.9 | 통과 |
| launch header | `sp_header` | contact | 0.5 | ×1 | **0.5** | 0.35–0.9 | 통과 |
| launch skyfall | `sp_skyfall` | contact | 0.85 | ×1.1 | **0.77** | 0.35–0.9 | 통과 |
| launch rapid | `sp_rapid` | contact | 1.4 | ×1.6 | **0.87** | 0.35–0.9 | 통과 |
| launch summon | `point` | release | 0.67 | ×1.1 | **0.61** | 0.35–0.9 | 통과 |
| 막타 하이킥 | `kick_high` | hit | 0.326 | ×1.1 | **0.3** | — | 참고 |
| 헤더 | `header` | contact | 0.45 | ×1.2 | **0.38** | — | 참고 |
| 발리 | `volley` | contact | 0.325 | ×1.15 | **0.28** | — | 참고 |
| 칩 | `chip` | contact | 0.3 | ×1.05 | **0.29** | — | 참고 |
| 서서 태클 | `tackle_stand` | contact | 0.43 | ×1.5 | **0.29** | — | 참고 |
| 어깨치기 | `shoulder` | hit | 0.629 | ×1.6 | **0.39** | — | 참고 |
| 다이빙 | `gk_dive_r` | contact | 0.5 | ×1.2 | **0.42** | — | 참고 |
| 높은 공 잡기 | `gk_catch_high` | contact | 0.73 | ×1.2 | **0.61** | — | 참고 |
| 펀칭 | `gk_punch` | contact | 0.5 | ×1.4 | **0.36** | — | 참고 |
| guard palm | `cast_channel` | release | 0.17 | ×1.2 | **0.14** | — | 참고 |
| guard rampart | `ground_slam` | hit | 1.57 (0.9초부터 틂) | ×1.1 | **0.61** | — | 참고 |
| guard slash | `atk1` | hit | 0.33 | ×1.1 | **0.3** | — | 참고 |
| guard vortex | `sp_twister` | contact | 0.77 | ×1.1 | **0.7** | — | 참고 |
| guard roar | `roar` | release | 0.8 | ×1.1 | **0.73** | — | 참고 |
| guard timestop | `open_door` | grab | 0.7 | ×1.2 | **0.58** | — | 참고 |
| defense shock | `plunge` | hit | 0.27 | ×1.2 | **0.23** | — | 참고 |
| defense rush | `dash_strike` | hit | 0.85 | ×1.2 | **0.71** | — | 참고 |
| defense pull | `pull_rope` | pull | 0.83 | ×1 | **0.83** | — | 참고 |
| defense wall | `cast_raise` | release | 0.5 | ×1.15 | **0.43** | — | 참고 |
| defense freeze | `cast_sweep` | release | 1.2 | ×1.15 | **1.04** | — | 참고 |

배속을 바꾼 것: `punch1` 1.1(새 클립) · `punch2` 1.0(새 클립) · `punch3` 1.6 → 1.3(자른 곳을 늦춤) · `sp_charge` 1.1 → 1.0 · `slide_tackle` 은 1.5 그대로(접촉 시각을 옮김). 나머지 배속은 그대로다.

### 12.5 loadtest 의 기준과 예외

- 기준: 표본(1/30초)마다 스킨 메시 상자의 높이 0.5–3.2 m · 너비 ≤ 3.2 m, 골반 · 발 · 발끝 · 손 뼈의 높이 ≥ −0.08 m, 뼈 행렬에 NaN 없음, 한 번 트는 클립이 끝에 닿음, 순환 이음매가 클립 안 최대 걸음의 2.5배(최소 5 cm)를 넘지 않음, 콘솔 · 페이지 오류와 404 없음.
- **예외 하나**: 누운 자세(골반이 쉬는 높이의 45% 아래)에서는 상자 높이가 0.5 m 아래로 내려가는 것이 맞다(`knockdown` · `getup` 0.42–0.49 m) → 그때는 높이 대신 수평 길이 ≥ 0.5 m 를 본다.
- 접촉 방향: 로더가 영웅의 몸으로 다시 잰 `lib.pointOn().dir` 이 `index.json` 의 `dir` 과 35° 안에서 맞아야 한다 (1.5 m/s 이상인 점 — 35클립, 가장 큰 차이 `punch2` 12.4°). `rv` 를 더하는 로더 수정이 브라우저에서 맞게 도는지 이것으로 본다.
- 메시 자체의 가장 낮은 점은 참고로만 적는다: `gk_dive_r/l` −11 ~ −12 cm(옆으로 눕는 구간) · 옛 `rise` −9 cm · 옛 `launched` −8 cm.

### 12.6 남은 것

- **`pass` 는 여전히 `shot` 을 1.6배속으로 튼 것이다.** 인사이드 패스 전용 액션을 목록에서 찾지 못했다. 다리를 크게 휘두르는 모양이 슛과 같다.
- **`header`** 는 가공해서 만든 동작이다 (usable). 팔 · 다리의 준비가 작고 땅에서는 발이 돈다. 더 낫게 하려면 466 Regular_Jump(8 크레딧 — 우선순위 2 라 이번에는 사지 않았다)에 같은 `bend` 를 구우면 된다.
- **`gk_dive_r/l`** 도 가공한 동작이다 (usable). 떨어진 뒤 위쪽 다리가 들려 있고 메시가 최대 12 cm 잠긴다. 일어나는 동작은 옛 `rise`(엎드린 데서) — 옆으로 누운 끝 자세와 0.15초쯤 섞어야 한다.
- 세이브 `timestop` 의 `open_door` 는 손을 허리 높이로 조금 내미는 작은 동작이다. 연출(색이 빠진 화면 · 느린 걸음)이 받쳐 줘야 한다.
- 발동 `summon` 의 준비 동작과 수비 필살 `wall` 의 주 동작이 같은 클립(`cast_raise`)이다 (coverage 의 알림 1건). 주 동작끼리는 다르다.
- `sp_rapid` 는 손 타격이 둘이고 ×1.6 에서 접촉 0.87초 — 기준(0.9초)에 바짝 붙어 있다. `sp_skyfall` 은 주먹으로 친다. `sp_scissor` 는 접촉 높이 2.1 m · 회복 3초.
- `sp_stomp` 는 발동 `stomp` 의 준비 동작으로만 남았다 (작은 발 구르기).
- 영웅이 이순신 하나뿐이라 몸 비율이 다른 영웅에서의 물구나무 · 다이빙(`whirl` `sp_overhead` `overhead_kick` `sp_twister` `sp_header` `gk_dive_r`)은 보지 못했다. 영웅이 늘면 `node tools/animlib/loadtest.mjs assets/heroes/*.glb` 를 돌린다.
- 서 있는 자세로 끝나지 않는 클립은 그대로다: `power_up` · `defeat_tantrum` · `blown_away` · `dash_strike` · `celebrate_slide` · `sp_skyfall`(구부정) · `gk_dive_r`(누움).
- 배정표의 `buy[]` 는 고치지 않았다 (검사기가 46줄을 요구한다). `punch1` · `punch2` 의 실제 원본(191 · 193)과 `gk_dive_r` 의 원본(465), 다시 잰 `cut` 은 `tools/animlib/overrides.json` 에만 있다. 429 Parkour_Vault 는 이제 어느 클립도 쓰지 않는다.
- §1–§9 의 글은 여전히 사기 전의 계획이다. §4 의 표에 적힌 접촉 높이 · 시각은 12.3 · 12.4 가 맞다.

## 13. 동작 층 (`src/gfx/chars/motion.js`)

> 2026-12-19 · 주인 요청 "움직임 모션의 전환을 좀 더 유연하고 부드럽게" · 구조는 ARCHITECTURE 14.8절 · 수치 표는 `MOTION` 한곳
> 경기 그림에서만 쓰므로 `chars.js` 의 `ensureLib` 이 글자 그대로의 `import('./chars/motion.js')` 로 늦게 읽는다 (타이틀 크기에 들지 않음). 읽지 못하면 옛 애니메이터가 그대로 그린다.
> 같은 날 검토(M1–M3 · N1–N6) 뒤 고침: 킥 접촉 프레임, 멈춤 · 출발의 발 쓸림, 디딤발 잡기, 2차 걸음 무게, 방향 넘침, IK 품질, 할당. 아래 표는 고친 뒤 값이다.

### 13.1 하는 일

- **바탕 층은 언제나 하나**: 클립 하나, 또는 걸음 섞임. 바뀌면 **관성 섞기** — 직전 보이던 자세와 새 자세의 차(뼈 회전 · 골반 자리 · 띄움)를 5차 곡선으로 0 까지. 섞는 중에 또 바뀌어도 보이던 자세에서 다시 잡으므로 층을 한 프레임에 버리지 않는다. 새 자세는 그 프레임부터 바로 보이므로(차만 줄어든다) 반응이 늦지 않다.
- **걸음 섞임**: 서기 · 걷기 · 달리기 · 질주 · 드리블 · 옆걸음 · 뒷걸음을 보이는 땅 속도와 가는 방향으로 섞는다(문턱이 없어 깜박임이 없다). 위상 하나 = 움직인 거리 ÷ 섞인 보폭. 클립마다 위상 0(왼발이 디딘 채 몸 밑을 지남)과 보폭을 그 클립의 발에서 한 번 잰다 — 메타의 `footL` 사건은 클립마다 뜻이 달라 `strafe_r` 는 반 주기, `walk` 는 거의 반 주기 어긋나 있었고, `travel` 은 발이 실제로 쓸어 가는 거리보다 10–25% 길었다(run 4.24 → 3.6 m, dribble 2.13 → 1.75 m, 키 1.8 m). 보폭은 다리 길이 × 키 배로 선수마다 바꾼다.
- **걸음 무게 (`MOTION.loco`)**: 땅 속도는 1차로 고르되(올라갈 때 `speedUpTau` 0.012 s, 내려갈 때 `speedTau` 0.035 s) — 서기 ↔ 걸음 무게(`moveW`, 속도 `move` [0.06, 0.5] m/s 사이)와 걷기 · 달리기 · 질주 사슬에 쓰는 속도(`vG`)는 **2차 임계 감쇠 용수철**로 고른다(`moveOmega` [출발 60, 멈춤 24] /s, `gaitOmega` 22 /s, 목표를 지나치지 않는 `noCross`). sim 은 틱마다 0.5 m/s 씩 꺾어 가속하므로 1차로 고르면 무게의 기울기가 틱마다 끊겨 팔 · 골반이 튀었다(달리기 안정 구간 팔 α 22 → 15). 사슬 안 두 칸 사이는 smoothstep 으로 섞는다(선형은 닻 속도 1.7 · 3.4 · 5.0 m/s 에서 꺾였다). `cut` 0.02 보다 작은 칸 무게는 0 으로 접어 믹서가 계산하지 않는다. 서 있다 출발하면 위상을 서기 자세의 발에 가장 가까운 걸음 위상에서 시작한다(`_matchPhi`).
- **땅 높이**: 걸음 클립마다 잰 가장 낮은 발이 서기보다 높으면 골반을 그만큼(최대 `ground.max` 0.09 m, 걸음 무게만큼) 내린다 — 질주 · 달리기의 발이 0.114–0.12 m 떠 있던 것이 0.068–0.08 m (서기 0.061 m).
- **뿌리**: 보이는 방향 = 임계 감쇠 용수철(ω 34) + sim 방향의 실제 회전 속도(보간한 방향의 프레임 미분 — 느린 선수 `ts` · 슬로에도 맞다)를 앞먹임, 남은 차가 0 을 지나지 않게 자른다(넘침 없음; 예전에는 90° 돌기 뒤 +7° 넘침). 슛 · 태클 · 헤더 같은 동작 상태에서는 남은 차를 접촉(시작) 틱까지 0 으로 — 그 프레임의 방향은 sim 그대로. 가속 · 회전에 따른 몸 기울임(동작 상태에서는 접촉까지 0). 몸이 보는 쪽과 가는 쪽이 다르면 **아래몸을 가는 쪽으로 비튼다**(최대 40°, 가슴 · 시선은 그대로).
- **디딤발 잡기 (`MOTION.pivot`)**: 돌 때 **디딘 발을 축으로** 보이는 뿌리를 옮기고(몸 속도 `rotV` 1.0–2.6 m/s 사이에서 사라짐 — 빨리 뛰며 도는 180° 되돌기에서 한계에 붙던 것), 몸(sim)이 거의 서 있을 때(`lockV` 0.35–0.9 m/s) 자세가 바뀌며 디딘 발이 움직이는 몫(멈춤 · 출발 · 제자리 돌기의 섞임)을 뿌리를 반대로 옮겨 지운다. 어긋남은 최대 0.4 m(잡기로 쌓는 몫은 `lockMax` 0.3 m), 되돌리기는 `tau` 0.3 s 이되 `vmax` 0.45 m/s 까지(그만큼만 발이 미끄러진다), 달리는 중엔 `tauRun` 0.15 s, 발이 뜨면 `tauAir`, 걸음이 아니면 `tauOff`. 멈추거나 출발하는 섞임 동안 옮겨 가는 발은 두 뼈 IK 로 살짝 들어 올려(빠르기 × `liftK`, 최대 `liftMax` 0.08 m, `liftTau` 로 고름) 한 걸음 딛는다 — 멈추면 발이 쓸리지 않고 서기 자세로 딛는다. 멈출 때 남길 디딤발은 서기 자세 발에 가까운 쪽.
- **덧입힘**(이어짐): 머리 · 윗몸 바라보기(공 · 가까운 상대, 제한), 맞은 흔들림(가벼운 맞음은 걸음 위 윗몸 층 — 뛰다 맞아도 다리가 끊기지 않는다), 떠서 버둥, 발 디딤 두 뼈 IK(서기 · 느린 걸음, **높음 · 최고 품질만** `ik.quality` — 중간 품질에서는 떨림을 20–40% 늘리고 미끄럼은 8% 만 줄였다; 멈춤 · 출발 섞임 중에는 디딤발 잡기가 대신한다). 골키퍼가 `gk_ready` 로 서 있는 동안의 윗몸 층(`gk_ready` 0.85)은 걸음 무게로 들인다(서 있으면 바탕과 같아 0).
- **animmap 고침**: 일어나기 seg 를 일어남 진행으로(누웠다 섰다 다시 눕던 것), 경기 중 쉬는 자세는 `ready`(기지개 `idle` 은 지쳤을 때만), 차는 발을 들어올 때 미리 골라 지킨다(sim 은 접촉 틱에 `act.foot` 를 정해 `pass → pass_l` 로 접촉 순간 다리가 바뀌던 것 — 고르는 식은 sim `footFor` 와 같다: 목표가 보는 쪽의 왼쪽이면 조금이라도 `L`), GK 다이빙 뒤 `getup` 꼬리, 헤더 · 발리가 공을 기다리는 동안은 걸음.

### 13.2 섞는 시간 (`MOTION.blend`, 초)

| 바뀜 | 시간 | 까닭 |
|---|---|---|
| 걸음 ↔ 걸음 (섞임 안) | 이어짐 | 무게가 속도 · 방향을 따라 움직인다 (서기 ↔ 걸음은 2차 용수철 ω 60 · 24, 사슬 속도 ω 22 — 13.1) |
| 걸음으로 / 쉬는 자세로 | 0.2 / 0.3 | |
| 킥 · 타격 들어감 (`kick` · `strike`) | n = 접촉까지 남은 상태 틱일 때 min(n/60, clamp(0.85·n/60, 0.02, 0.11 · 타격 0.1)) — **상태 시계**(sim `stateTick`)로 진행, 바뀐 프레임에서 한 틱 앞서 시작 | 배 0.85 < 1 이라 다리 · 골반 · 몸통 섞임이 접촉 틱 앞에서 끝난다 → 접촉 프레임이 클립 그대로 (히트스톱 · 느린 선수 · 슬로에도). 방향 차 · 기울임 · 디딤발 어긋남 · 아래몸 비틀기도 접촉 틱에 0. 접촉 프레임에 들어오면 0.02, 접촉이 없는 줄은 보통 시간 |
| 킥 · 타격의 팔 · 손 | 위 시간과 `armT` 0.1 중 긴 쪽 | 달리던 팔이 2틱 만에 꺾여 튀던 것 (팔은 접촉에 닿지 않는다) |
| 맞음 | 0.08 | |
| GK · 공중 · 이동기 · 필살기 | 0.1 · 0.13 · 0.1 · 0.1 | |
| 누운 자세 → 서는 쪽 | 0.28 | |
| 세리머니 | 0.28 | |
| animmap 이 fade 를 정한 줄 | fade × 1.4, 0.06–0.4 · fade 0 은 0.04 (`cut`) | 끊는 것은 순간이동 · 되감기뿐 |
| 연출 연기 (`A.cine`) | spec fade × 1.5, 0.08–0.3 | |
| 같은 클립 안에서 자세가 한 프레임에 크게 뜀 | 0.12 | 저절로 잡는다 |

### 13.3 전후 (`node tools/animprobe.mjs` 기본: 3 시드 × 잔디 · 달 · 얼음 60초 + 인형만 1판 = 100 배우·분)

예전 = 바꾸기 전 코드(`.work/animprobe/pre/`), 끔 = 같은 날 `--motion off`(animmap 고침만), 첫 판 = `.work/animprobe/post/`(검토 M1–N6 전), 고친 뒤 = 같은 잣대(AI 경기 10판 · kor 대 fra · 60초 · 100 배우·분)로 검토 고침을 모두 넣은 뒤.

| 지표 | 예전 | 끔 | 첫 판 | 고친 뒤 |
|---|---|---|---|---|
| 전환 /배우·분 | 376.6 | — | 11.1 | 10.4 |
| 핑퐁 /배우·분 | 234.1 | 236.9 | 1.9 | 2.2 |
| 튐 (α > 30) 비율 · /배우·분 | 66.4% · 250 | 66.8% · 252.6 | 28.4% · 3.2 | 32.2% · 3.4 |
| 크게 튐 (α > 60) | 42.2% | 43.4% | 0.8% | 10.3% (킥 들어감 — 아래 글) |
| 전환 α p50 · p90 · 최대 | 48.8 · 114.5 · 206.9 | 50.2 · 115.0 · 206.9 | 21.0 · 36.0 · 111.2 (최대는 필살 드리블의 순간이동 한 번) | 17.0 · 60.3 · 109.3 |
| 모든 프레임 α p99 · p99.9 | 115.3 · 125.3 | 115.3 · 125.8 | 18.8 · 34.8 | 18.3 · 51.3 |
| α > 30 · > 60 프레임 /배우·분 | 358.9 · 197.2 | 360.6 · 202.2 | 8.1 · 0.7 | 9.7 · 2.0 |
| 끊긴 섞임 | 77.2% | — | 5.9% (관성 섞기라 층을 버리지 않음 — 보이던 자세에서 다시 잡은 것) | 5.8% |
| 단절 (섞음 0) | 0.1% | 0% | 0.1% (sim 의 순간이동만) | 0.0% |
| 뿌리 방향 튐 /배우·분 · 저크 p99 | 0.18 · 19.3 | 0.19 · 19.3 | 0.02 · 8.3 | 0.04 · 12.3 |
| 골반 방향 튐 /배우·분 · p99 | 85.8 · 39.3 | 86.2 · 39.3 | 3.4 · 18.3 | 5.4 · 18.8 |
| move 상태 디딤발 미끄럼 | — | 3.09 m/s | 1.74 m/s | 1.32 m/s |
| move 상태 모든 딛은 발 | — | 3.43 m/s | 2.11 m/s | 1.54 m/s |
| idle 상태 딛은 발 | — | 0.63 m/s | 0.44 m/s | 0.55 m/s |
| 서기 클립(idle · ready · gk_ready) 딛은 발 | — | 0.41 m/s | 1.26 m/s | 0.60 m/s |
| `gk_ready` 가 주인 클립인 프레임의 발 (몸 속도) | — | — | 1.58 (0.67) m/s | 0.94 (0.73) m/s |
| 멈춤 프레임 (움직이는데) | 3249 | 2658 | 142 | 135 |
| 안정 구간 α p99 · p99.9 | 13.8 · 31.8 | 13.8 · 30.3 | 16.3 · 28.3 | 15.8 · 25.3 |

고친 뒤 따로 잰 것 (검토 때 쓴 같은 잣대):

| 경우 | 끔 (옛 애니메이터) | 첫 판 | 고친 뒤 |
|---|---|---|---|
| 킥 접촉 틱의 차는 발 ↔ 공 (달리다 패스 · 옆 패스 · 모아 찬 슛) | 0.21 · 0.39 · 0.14 m | 0.46 · 0.73 · 0.16 m | 0.21 · 0.39 · 0.14 m (방향 차 · 기울임 · 어긋남 · 비틀기 0) |
| 달리다 멈춤 (k60–100, 몸이 선 동안 디딤발) 평균 · 최고 | 0.66 · 1.40 m/s | 1.61 · 11.27 m/s | 0.40 · 1.46 m/s (멈춘 틱 k64–74 는 0–0.48; 최고는 서기 자세의 숨쉬기, 끔도 같은 틱에 1.40) |
| 입력 → 첫 5 cm 움직임 (앞 · 질주 · 90° · 180° · 패스 · 슛, 프레임) | 1 · 1 · 1 · 1 · 4 · 4 | 2 · 2 · 1 · 1 · 4 · 4 | 1 · 1 · 1 · 1 · 4 · 4 (뿌리는 1 프레임 먼저: 1 대 2) |
| 90° 돌기 뒤 방향 넘침 | — | +7°, 10틱 | 0 (넘침 없음) |
| 질주 · 달리기의 가장 낮은 발 (서기 0.061 m) | — | 0.114–0.120 m | 0.068–0.08 m |

- 크게 튐(α > 60)이 늘어난 것은 거의 다 **킥 들어감**이다: sim 의 패스는 상태 시작 2틱 뒤가 접촉이라 접촉 프레임을 클립 그대로 두려면 섞임이 0.028 s 다(드리블 → 패스 α 평균 53.7; 첫 판 33.0 은 접촉 때 발이 공에 닿지 않던 값, 옛 애니메이터 59.1 · 최대 151). 접촉 프레임이 정확한 쪽을 골랐다 — 더 줄이려면 sim 의 킥 준비를 길게(아래 13.5).

- 클립 이름별 "걸음 발 미끄럼"(예전 1.36 m/s)은 섞는 프레임을 뺀 값이라 섞임이 이어지는 지금과 견줄 수 없다. 같은 잣대인 move · idle 상태 줄을 본다.
- 안정 구간 α p99 가 조금 오른 것은 다리가 땅 속도에 맞춰 더 빨리 돌기 때문이다(걷기 1.7 m/s 는 클립의 1.3배 박자). 그 대신 발이 덜 미끄러진다.
- 걸음 배속 비(메타 `mps` 기준)는 첫 판 0.87, 고친 뒤 0.91 이다 — 잰 보폭이 메타보다 짧아 일부러 더 빨리 돌린다. 직접 잣대는 발 미끄럼.
- 할당(힙 표본 · 낮음 품질 · 틱당 sim 포함): 첫 판 127.6 KB 대 끔 83.7 KB(차 +43.9) → 고친 뒤 102.8 KB 대 끔 81.0 KB(차 +21.8, 반으로). motion.js 안의 임시 배열 · 인자 묶음을 모듈 칸으로 옮겼고(`hyp2` · `OV_*` · `ovW`), 거의 0 인 걸음 칸을 접는다(`cut`). 남은 것은 거의 three.js 믹서(`evaluate` · `slerpFlat`)가 켜진 동작을 프레임마다 계산하는 몫이다.
- 각본 장면(0.25 배속, `.work/animprobe/post/scenes/`)에서 본 것: 오버헤드 끝의 180° 뒤집힘 · 공중에 뜬 채 섞임이 없어졌다(쪼그린 착지에서 이어서 선다), 넉다운은 누움 → 앉음 → 섬이 한 번에 이어진다, 헤더 · 발리 들어감에 튐이 없다.

### 13.4 곧 들어올 sim 동작의 칸 (`animmap.js` 의 `ACTION_SLOTS`)

다음 팀은 sim 상태 · sub 만 이으면 지금 클립으로 그린다. `mod` 는 motion.js 의 자세 변형(`_mod`).

| 동작 | 클립 | 없을 때 | 고르는 줄 |
|---|---|---|---|
| 오버헤드킥 | `overhead_kick` (seg, 골반 반 바퀴는 나갈 때 섞여 0) | `sp_overhead` → `shot` | aerial sub `overhead` |
| 헤딩 슛 | `header` + `header_nod` | `jump` | aerial sub `header` · `headerShot` |
| 다이빙 헤더 | `sp_header` (seg) | `roll` | aerial sub `diving` · `divingHeader` |
| 발리 | `volley` / `volley_l` (들어올 때 고른 발) | `shot` | aerial sub `volley` |
| 시저스 · 옆 발리 | `sp_scissor` | `sp_volley` → `volley` | aerial sub `scissor` · `sideVolley` |
| 감아차기 | `shot` + `curl` (엉덩이를 열고 발 안쪽으로 감는다) | `atk3` | kick sub `curl` · `shotCurl` 또는 `act.curl` |
| 무회전 | `shot` + `knuckle` (짧게 찍고 멈추는 끝동작) | `atk3` | kick sub `knuckle` · `shotKnuckle` 또는 `act.knuckle` |
| 크로스 | `chip` + `cross` | `pass` | kick sub `cross` 또는 lob + `act.cross` |
| 어깨 밀기 | `shoulder` / `shoulder_r` (대상 쪽 어깨) | `thrust` | barge |
| 방향 슬라이딩 | `slide_tackle` / `slide_tackle_l` (공 쪽) | `roll` | slide |

### 13.5 남은 것

- 빨리 꺾을 때(> 6 rad/s) · 되돌기 뒤 다시 가속할 때 발이 여전히 미끄러진다(move 상태 디딤발 1.32 m/s, 목표 0.5 m/s). 중간 · 낮음 품질에는 IK 가 없고 디딤발 축 · 잡기 · 아래몸 비틀기로 줄인 만큼이 지금의 한계 — 더 줄이려면 걸음에도 발 고정 IK(떨림을 늘리지 않는 쪽으로) 또는 방향을 바꾸는 걸음 클립(`turn_180` 등).
- 골키퍼 옆걸음: `gk_ready` 가 주인 클립인 프레임의 발 0.94 m/s (몸 0.73 m/s) — 서기 자세가 섞인 채 몸이 옆으로 간다. GK 옆걸음 클립(`gk_shuffle_l/r`)이 오면 걸음 섞임의 옆걸음 칸에 넣는다.
- 서 있다 출발하는 첫 틱(k91 정도)의 디딤발 4 m/s (몸이 이미 1.1 m/s) — 옛 애니메이터 6.3 보다는 낫다.
- 킥 들어감의 튐(드리블 → 패스 α 평균 54): sim 의 패스는 상태 시작 2틱 뒤가 접촉이라 접촉 프레임을 지키면 섞임이 0.028 s 밖에 없다. **sim 요청**: 킥 준비(상태 시작 → 접촉)를 4틱 이상으로 — 그러면 같은 규칙으로 섞임이 0.057 s 가 된다. 발리 · 헤더도 보이는 전환 1틱 뒤가 접촉이다.
- 서기 · 준비 자세의 안정 구간 α (`ready` 12.3, `gk_ready` 16.8)는 걸음 무게 용수철이 남긴 몫이다 — 걸음(16.8) · 달리기(14.8)와 같은 크기.
- 남은 할당은 거의 three.js 믹서(켜진 걸음 칸마다 `evaluate`) — 무게 0 인 칸을 멈추는 것은 이미 `cut` 으로 하고 있고, 더 줄이려면 믹서 대신 직접 섞기.
- 헤더 클립(`Stand_Dodge`)은 뛰지 않고 이마가 공에서 멀다 — 점프 헤더 클립을 구해야 한다(칸은 13.4).
- `sprint`(RunFast) 클립은 발이 땅에 닿지 않는다(가장 낮은 발 > 0.12 m) — 지금은 골반을 내려(`ground`) 0.068–0.08 m. 클립 쪽에서 고치면 `ground.max` 를 줄인다.

## 14. 축구 동작을 새로 만들다 (시험판 12)

소유자의 말: "슛 헤딩 등에서 공을 정확히 차는 모션, 이상하게 꺾인 슛도 모션 이상, 골 넣고 세레모니 등 모션 이상. 결론은 캐릭터들의 관절과 모션이 이상해." 11.1 까지는 무술 클립을 축구에 맞춰 썼다: 패스 · 슛 · 긴 패스 · 크로스가 한 클립이고, 헤딩은 몸을 피하는 동작이었다. 공이 떠나는 틱에 발은 아직 공 뒤에 있었고 바로 그 그림이 타격 정지로 멈춰 보였다.

동작 자료의 일부: mocap.cs.cmu.edu (NSF EIA-0196217)

### 14.1 새 클립 묶음 넷

| 묶음 | 클립 (거울 포함) | 무엇 | 고르는 곳 | 짓는 곳 (`tools/animlib/authored/`) |
|---|---|---|---|---|
| `kick2` | 40 | 땅의 공을 차는 법 스물(뜬 공을 무릎 들어 미는 `k_vol` 포함): 패스 여섯 · 긴 패스 · 크로스 · 걷어내기 · 슛 다섯 · 감아차기 둘 · 칩 · 무회전 · 펀트 | `kicks.js` | `kick2.mjs` |
| `air2` | 65 | 헤딩 열둘 · 발리 셋 · 오버헤드 둘 · 받기 셋 · 태클 · 어깨 · 골키퍼 · 필살 발동 열 | `airmap.js` | `air2_*.mjs` |
| `joy2` | 126 | 버릇 열하나 · 상점 · 영웅의 세리머니, 함께 기뻐하기, 아쉬워하기 | `party.js` · `stylecele.js` · `joy.js` | `joy2_*.mjs` |
| `move2` | 38 | 걷기부터 전력 질주 · 드리블 · 옆 · 뒷걸음 · 준비 자세 셋 · 멈추기 · 꺾기 · 스핀 · 넘어지고 일어나기(`fl_*`) · 킥오프 앞(`in_*`) | `motion.js` `LOCO_SLOTS` · `gait.js` · `animmap.js` | `move2_*.mjs` |

- 옛 묶음 `party` 는 아무도 읽지 않아 뺐다. `soccer` · `keeper` · `special` 같은 옛 묶음은 새 묶음을 못 받았을 때의 대신(`CLIP_FALLBACK`)과 격투 · 필살기의 앞 동작에 남는다.
- 고르는 일에 주사위는 없다. 공이 갈 각 · 높이 · 빠르기 · 센 발 · 게이지가 같으면 언제나 같은 동작이다.
- 스타일 상점의 id 는 그대로다. 슛 폼은 새 킥 위에 얹히고, 세리머니는 같은 id 가 새 클립을 가리킨다.

### 14.2 닿는 면을 공에 맞추는 해결사는 하나 (`contact.js`)

접촉 틱과 공의 길은 sim 이 정한다. 그림은 거기에 맞춘다.

1. 줄(spec)이 닿을 면(`surf`: 발등 · 안쪽 · 바깥쪽 · 발끝 · 이마 · 가슴 · 허벅지)과 몸을 돌릴 각(`turn`)을 적는다.
2. 준비하는 동안 몸을 조금씩 옮기고 돌린다. 디딤발은 공의 옆 제자리에 놓는다.
3. 닿는 틱에 그 면이 공의 겉에 온다. 타격 정지 동안은 붙들고, 풀리면 클립의 끝동작으로 보낸다.
4. 닿는 동안에도 발목은 47°까지만 꺾고 그 발의 면을 다시 공에 댄다. 끝난 뒤 무릎 · 골반이 사람의 한도를 넘지 않게, 발이 땅에 묻히지 않게 한다.

닿는 자리는 몸마다 살에서 잰다 (`skinOf`). 일반 선수의 새 두상과 새 몸은 스스로 안다: 이마는 `men.js` `browOf`(눈썹 위의 살, 머리카락이 덮으면 그 겉에서 1.2 cm 안, 챙 있는 모자는 챙과 정수리 사이에 공이 앉는 자리), 가슴은 `generic.js` 의 셔츠 앞면(`userData.chest`). 두상 · 머리 · 모자를 새로 더하면 고칠 것이 없다. 배가 가슴보다 나온 몸(`skin.belly`)은 가슴보다 낮은 공을 받을 때 그만큼 물러선다 (`airmap.js` `airTouch`). 공의 가운데가 0.74 m 아래면 가슴이 아니라 발로 받는다 (`TRAP.foot`).

`motion.js` 의 `post()` 에서 IK 의 차례: 걸음의 디딤 → 공중 동작의 몸 옮기기(`airTouch`) → 드리블의 발(`touchFoot`) → **해결사** → 튐 막이. 해결사 뒤에 다른 IK 를 넣으면 발이 공에서 떨어진다.

원터치는 sim 의 준비가 1틱뿐이다. 미리 눌러 두었으면 공이 오는 여덟 틱 앞부터 다리를 뺀다(`primeRow`). 늦게 눌렀으면 뻗어서 대는 그림이 된다 — 이것은 sim 을 바꾸지 않고는 더 고칠 수 없다.

골키퍼가 안은 공은 두 손의 가운데에 그려진다. 배가 나온 몸 · 갑옷을 두른 몸에서는 공이 몸속에 묻히므로, 두 손을 몸의 앞면(`skinOf` 의 `front`)까지 내밀고 손목을 조금 푼다 (`motion.js` 의 `_hug`).

### 14.3 이음매 (`soft.js`)

관성 섞기(`_inert`)는 클립이 바뀌는 순간만 안다. 그 뒤에 얹는 IK 가 켜지고 꺼질 때 다리가 한 틱에 60~120° 튀었다. 그래서 `post()` 의 끝에서 다리 여섯 · 팔 넷 · 발가락 둘의 한 틱 회전이 앞 틱과 `SOFT.leg`(33°/틱²) · `SOFT.arm`(41°/틱²)보다 더 달라지면 그만큼만 가고 나머지는 몇 틱에 나눠 푼다.

- 언제나 앞 자세와 뜻한 자세의 사이에 있으므로 무릎이 거꾸로 꺾이거나 넘어가 떨지 않는다.
- 공에 닿기 두 틱 앞부터 한 틱 뒤까지는 건드리지 않는다. 채찍처럼 빠른 것은 거기서만 옳다.
- 늦춘 발이 땅에 묻히면 다시 든다.

그 밖에 고친 이음매: 드리블의 발을 놓는 순간(`letFoot`), 정지가 풀릴 때의 디딤발, 미리 못 본 받기의 자리(`airTrapped`), 게이지를 모으는 몸의 좌우(정면 가까이에서 찰 발이 틱마다 바뀌어 어깨가 떨던 것 — `cs`).

### 14.4 잰 값 (11.1 → 12)

`tools/motion_probe.mjs` 의 값, 네 몸(큰 · 넓은 일반 선수, yi_sunsin, heracles)의 가운데 값 (괄호 = 가장 나쁜 값).

| 무엇 | 11.1 | 12 |
|---|---|---|
| 땅볼 킥: 차야 할 면과 공의 틈 | 6 (13) cm | 2 (6) cm |
| 땅볼 킥: 디딤발 미끄럼 | 18 (68) cm | 3 (8) cm |
| 땅볼 킥: 발이 휘둘리는 쪽과 공이 가는 쪽 | 53° | 13° |
| 원터치 | 51 (52) cm | 8 (19) cm |
| 헤딩: 이마와 공 | 62 (99) cm | 2 (13) cm |
| 발리 · 시저스 · 오버헤드 | 47 (97) cm | 2 (4) cm |
| 받기 | 40 (107) cm | 7 (34) cm |
| 드리블의 터치 | 30 (44) cm | 4 (6) cm |
| 골키퍼의 손 | 64 (108) cm | 14 (90) cm |
| 필살기: 사람의 한도를 넘은 관절 | 14 (47)° | 3 (14)° |
| 걸음: 땅에 묻힌 발 | −4.7 (−9.7) cm | −0.4 (−1.7) cm |

온 경기 훑기(10명, 3,000틱): 발이 땅에 묻힌 순간은 5,000 가운데 1,491 → 3 (일반), 1,836 → 13 (영웅). 차는 순간 말고 한 틱²에 60° 넘게 튄 뼈는 두 판 모두 없다.
신발 바닥의 점으로 잰 디딤 한 번의 미끄럼(열 번에 아홉 번이 이 안): 서기 170 → 36 cm, 걷기 160 → 22, 달리기 63 → 40, 질주 38 → 25.
차는 순간의 다리는 11.1 보다 세게 친다 (한 틱²에 28° → 42°, 감아차기는 63 ~ 75°). `animprobe` 의 '걸음 디딤발'은 오히려 커 보이는데, 발목 높이 12 cm 안을 낮게 지나가는 흔드는 발을 디딘 발로 세기 때문이다.

빠르기: `tools/steady.mjs`(주 스레드 시간, 11.1 과 번갈아 세 번) 영웅 경기 3.60 → 3.63 ms, 버린 메모리 120 → 127 KB (한도 135). 배우의 몫은 0.80 → 0.90 ms 이고 그리기의 몫이 1.02 → 0.95 ms 로 줄어 온 그림은 같다. 덜 하는 일: 화면에서 2.2 m 넘게 벗어난 선수의 마무리(`chars.js` 의 `_outside`), 오일러를 거치지 않는 덧입힘(`canon`), 막 뒤에서 덥히기(`_heat`). 경기 중에 늦게 굽는 축하 클립 하나는 길어야 7.4 → 2.5 ms.

### 14.5 남은 것

- 늦게 누른 원터치 패스 · 슛: 준비가 1틱이라 발이 8~19 cm 모자라고 다리가 한 틱에 63~139° 바뀐다. sim 에서 접촉을 3틱으로 늘려야 낫는다.
- 감아차기의 닿는 틱은 63~70°/틱²: 정강이가 채찍처럼 도는 진짜 타격이라 그대로 둔다.
- 뒤꿈치 패스는 골반이 공과 반대쪽이라 측정기의 '골반 70°' 선을 넘는다. 옳은 모습이다.
- 골 킥(펀트): sim 의 준비는 3틱뿐이다. 공을 안고 있는 동안 미리 찰 쪽으로 돌고(`football.js` 의 `keeperYaw`) 공을 발등으로 떨어뜨려 무릎 47° 안에서 닿는다. 다리는 그래도 빨리 돈다.
- 굴려 주기: sim 의 공은 놓는 틱에 이미 땅에 있다. 그림의 공은 `THROW_LAG`(3틱) 동안 손바닥에 있다가 팔이 앞으로 뻗을 때 떠난다. 그 3틱 안에 다른 사람이 공을 가지면 이어 줄 수 없다.
- 태클에 맞은 공은 2~3틱 뒤에 떠나는데 사람은 10틱쯤 멈춘다. 두 사람의 정지 길이는 sim 의 값이다.
- 차는 바로 그 틱에 맞아 휘청이는 슛(81번에 2번), 2틱 만에 몸을 던지는 막기도 sim 의 값이다.
- 다툰 헤딩에서 진 사람은 공에 닿지 않는다 (공은 이긴 사람의 이마로 간다).

### 14.6 심사 뒤에 고친 것 (둘째 바퀴)

| 무엇이 이상했나 | 어떻게 고쳤나 | 어디 |
|---|---|---|
| 헤딩의 공이 배 · 팔 · 빈 곳에서 떠남 (119번에 49번이 6 cm 밖) | 공의 높이로 클립과 뛰는 높이를 고른다(낮으면 숙여 받기). 준비가 짧으면 스냅 가까이에서 시작하고, 못 간 만큼은 그려지는 공이 이마로 휘어 온다 | `airmap.js` · `contact.js` · `chars.js` `_steerBall` · `_holdBall` |
| 발리 · 오버헤드의 공이 발등에서 뜸 | 같은 휘기를 발에도(다리가 10 cm 를 먼저 맡는다). 다툼에서 져 공이 60 cm 넘게 멀면 몸을 꼬지 않고 헛찬다(`mw`) | `contact.js` |
| 가슴 높이의 공을 땅볼 패스로 참 | 공의 가운데가 0.5 m 를 넘으면 무릎 들어 안쪽으로 미는 `k_vol` | `kicks.js` |
| 슬라이딩의 발이 공에 닿지 않고, 멈춘 동안 몸이 공에서 물러남 | 앞발 발바닥이 공으로 간다. 맞은 뒤의 시계는 사람 시간이라 멈춘 동안은 붙어 있다(`slide()` 의 `slQ`) | `contact.js` |
| 정지가 풀린 뒤 다리가 공보다 늦음 | 닿은 뒤의 클립은 느려진 사람 시간이 아니라 공과 함께 풀린다(`sh`) | `contact.js` · `animmap.js` |
| 던져지고 맞고 구르는 것이 격투 클립 | `fl_*` 새로 지음. 골반 높이는 몸의 가장 낮은 곳을 따라간다. 날아가기 `flyRow`, 쓰러지기 `fallRow`, 골을 먹은 골키퍼의 착지 `carryRow` | `move2_fall.mjs` · `animmap.js` |
| 킥오프 앞에 모두 첫 프레임에 섬 | `introClip(번호, 주장)`: 화면 시계로 흐르고 사람마다 다른 버릇 · 다른 때 | `move2_intro.mjs` · `animmap.js` |
| 안을 때 손이 몸에 묻히거나 떠 있음 | 클립은 몸과 머리만. 두 손은 상대 등의 진짜 겉면으로(폭 · 두께 · 키를 불러올 때 잰다) | `embrace.js` |
| 골 장면에서 넣은 선수가 벌린 팔이 동료의 얼굴을 가림 | 몸이 넓은 영웅에게 자리를 더(`roomOf`), 가까운 동료는 화면에서 팔 밖(`ARMS_M`)에 선다. 멀리 돌아 안는 때를 놓치면 덜 민다. 틱은 그대로 | `goalplan.js` · `goalview.js` `_pair` |
| 활 세리머니에서 활 든 팔이 제 얼굴을 가림 | 활 팔을 옆으로 펴고 고개를 그 팔을 따라 돌림 | `joy2_hero.mjs` `joy_archer` |
| 영웅의 손바닥이 앞 · 위를 봄 | 모델의 손을 돌려 다시 구움(아래팔과 나눔, 손가락은 느슨하게). 게임이 할 일은 없다 | `tools/animlib/handfix.mjs` |
| 옛 클립의 손목이 130° 까지 꺾임 | 클립을 구울 때 묶음마다 한도로 누른다: 세리머니 45°, 경기 62°, 필살 74° | `animlib.js` `wristOf` |
| 멈춰 선 세리머니가 동상 같음 | 0.8초 넘게 멈춘 데마다 숨 · 무게 옮김 · 고개를 클립에 구워 넣음 | `_joy2.mjs` `alive()` |
| 슛 게이지를 모으는 걸음이 느린 화면 같음 | 그동안 걸음 박자 1.6배, 폭은 같은 비로 줄임(`chW`) | `motion.js` |
| 일반 선수의 얼굴 사진을 찍으려고 몸을 열 개 더 만듦 (굽는 동작이 늘어 HUD 가 배우보다 먼저 얼굴을 물음) | 경기를 읽는 동안 HUD 의 얼굴은 배우가 설 때까지 기다린다: `ctx.portraits.hold()` | `chars.js` `portraitDoor` |

진짜 경기의 문: `node tools/motion_real.mjs --m 0,1,2,3 --gate [--list]`. 경기를 통째로 돌며 공이 닿는 순간마다 가장 가까운 부위 · 틈 · 멈춘 동안의 틈 · 무릎 · 다리가 나아간 거리를 재고, 헤딩은 준비 틱과 공 높이로 묶는다. 각본(`motion_probe.mjs`)은 준비가 넉넉한 장면뿐이라 이것과 함께 본다.

같은 16경기(로봇끼리, 접촉 1,800번 남짓)를 11.1 과 지금의 나무에서 잰 값. 틈 = 닿는 틱에 그려진 공의 겉면에서 맞아야 할 부위의 살까지 (cm, 가운데 값 / 90 %), 어긋남 = 틈 · 붙듦 · 부위 · 무릎 · 다리 가운데 하나라도 문을 넘은 것.

| 묶음 | 번 | 11.1 틈 | 지금 틈 | 11.1 어긋남 | 지금 어긋남 |
|---|---|---|---|---|---|
| 슛 · 걷어내기 | 105 | 26 / 40 | -2 / 0 | 104 | 4 |
| 패스 | 803 | 1 / 18 | -1 / 0 | 486 | 5 |
| 높은 공의 패스 | 12 | 44 / 51 | -1 / 0 | 12 | 0 |
| 헤딩 | 118 | 62 / 103 | -2 / -1 | 115 | 1 |
| 발리 · 가위차기 · 오버헤드 | 12 | 49 / 81 | -3 / -2 | 12 | 0 |
| 슬라이딩 | 8 | 11 / 25 | -2 / 0 | 4 | 0 |
| 받기 | 883 | -1 / 17 | -5 / -1 | 244 | 25 |
| 골키퍼 막기 | 37 | 38 / 92 | -4 / 3 | 36 | 3 |
| 펀트 | 9 | 55 / 74 | -3 / 0 | 9 | 0 |
| 던지기 | 18 | 32 / 44 | -4 / 11 | 18 | 1 |

남은 어긋남: 다투다 진 헤딩 하나(19 cm), 막다가 맞아 쓰러지는 골키퍼 셋, 차는 틱에 맞아 휘청이는 슛 둘, `k_clear` 둘(6 · 12 cm), 준비가 1틱인 패스 몇.

빠르기(다 합친 12.0, 같은 기계에서 11.1 과 번갈아, `tools/steady.mjs`): 그림 하나에 주 스레드가 하는 일의 가운데 값이 도전 모드 97 %, 골 장면 103 %, 영웅 경기 103 %, 필살기 96 % 다(95 % 자리는 101 · 98 · 105 · 101 %). 버린 메모리는 97 · 100 · 98 · 91 %, 도전 모드의 삼각형은 118 %, 케이크 리그의 홈 경기는 가운데 값 103 % · 삼각형 115 % 이고 그리기 · 질감 · 프로그램의 수는 같다. 처음 만든 동작은 도전 모드에서 109 % 였다. 그림을 그대로 두고 줄인 길은 ARCHITECTURE 17.7 에 있다.

### 14.7 합친 뒤에 고친 것 (12.0 의 마지막)

| 무엇이 이상했나 | 어떻게 고쳤나 | 어디 |
|---|---|---|
| 헤딩골 · 공중에서 부딪힌 뒤 내려선 몸이 0.6 m 떠올라 달림 | 제 높이(`A.own`)는 sim 의 높이도 땅에 가까울 때(`view.py < 0.03`) 놓는다. 꼬리가 끝난 뒤의 어떤 줄에서도(기쁨 · 대기 · 휘청임) 발은 땅에 있다 | `airmap.js` `airTail` · `airStay` · `airWatch` |
| 맨손으로 필살 슛을 만난 골키퍼가 걷던 모습 그대로 굳음 | 날아올 때부터 슈터를 보고(`football.js` `shotYaw`), 옆으로 벗어나면 몸을 던지고 아니면 두 손으로 막는다. 격돌의 멈춤(`clash` 의 `quick`) 동안 화면의 시간으로 버티며 조금 밀린다 | `airmap.js` `meetSpecial` · `gripRow` · `GRIP` |
| 버티던 골키퍼가 맞고 쓰러질 때 반 바퀴 돌거나 다시 섬 | 버티던 방향(`A.gy`)을 쓰러졌다 일어날 때까지 지킨다. 던진 몸은 서지 않고 그대로 땅에 닿는다 | `motion.js` `yaw` · `animmap.js` `braced` · `fallRow` |
| 강한 발리를 아무 몸짓 없이 막음 | 빠른 공은 걸음이 2.6 m/s 안이면 온몸으로 받고, 가슴보다 낮으면 무릎을 굽힌다(`CROUCH`). 팔보다 먼 공으로만 손을 더 뻗는다(`farBall`) | `airmap.js` `trapStart` · `trapRow` |
| 골 뒤 · 킥오프 앞에 옛 클립의 벌린 자세로 섬 | `waitRow`: `mv_ready_a` · `mv_ready_b` | `animmap.js` |
| 펀트 앞에 굴리는 손 감기로 굳어 있음 | 펀트를 고른 골키퍼는 감지 않고 안고 있다. 감았는데 던지지 않으면 다시 안는다 | `animmap.js` `gkHoldRow` |
| 큰 넘어짐이 거의 앞구르기 | 뒤로 넘어지는 각의 문턱을 사람과 때마다 달리(`FALL.back`): 뒤 · 앞이 섞인다 | `animmap.js` `flyOf` |

막 뒤에서 미리 묶는 클립의 목록은 `chars/stock.js`(그 선수가 틀 수 있는 이름만), 묶음을 푸는 것은 부르는 클립만(`animlib.js` `openGroup`), 경기 배우의 action 은 `chars/lightact.js`. 줄에 새 클립 이름을 적으면 `stock.js` 에도 있는지 본다.

### 14.8 팔 자세를 고친 것 (12.0.1)

12.0 의 새 달리기는 팔을 11.1 보다 크고 높게 흔든다(위팔 23–48°, 11.1 은 13–26°). 스타일의 자세는 그 위에 **더하는** 각이라, 11.1 에서 맞춘 값이 12.0 에서는 넘쳐 팔꿈치가 어깨보다 높이 오르고 손이 머리 뒤로 갔다.

**팔의 자리(`styleform.js` 의 `arms`).** 자세마다 팔이 있을 자리를 함께 적는다: `arms: { L: [옆으로 든 각 아래, 위, 앞뒤 각 아래, 위, 팔꿈치 아래, 위], R: […] }` (도, 가슴에서 본 각. 앞뒤는 + 가 앞). 적지 않으면 `ARM`(넓은 자리)이다. 자세가 다 더해진 뒤 `fitArms(rig, L, W)` 가 한 번 누른다: 끝에 가까울수록 천천히(14° 앞부터) 가므로 흔들기는 살아 있고 끝만 넘지 않는다. 자세의 무게가 1 보다 작으면 그만큼만 누른다. 굽힌 팔은 위팔의 비틀림도 사람의 끝(바깥 80–106°)에서 되돌린다. 열 사람에 0.0085 ms, 만드는 것 없음.

- 새 폼을 적을 때: 먼저 더하는 각으로 모양을 만들고, `arms` 로 자리를 좁힌다. 폼의 성격(팔을 붙이는 `sh_calm`, 벌리는 `dr_twotouch`)은 자리의 가운데가 정한다.
- `dr_shield` 의 막는 팔은 몸통에서 66–84°, 조금 앞, 팔꿈치 14–42°. 손을 끌어 맞추던 `_guard` 는 없앴다: 가슴을 크게 비튼 채 손만 옆으로 끌어 팔꿈치가 등 뒤로 갔다. 가슴의 비틂은 −56° → −26°.

**클립의 팔.** `author.mjs` 의 `arms` 열쇠 사이는 **가장 짧은 돌림**으로 잇는다. 뒤로 뺀 팔(`side` 120 넘음)에서 머리 위(`raise` 150 넘음)로 곧장 이으면 아래팔이 머리 뒤로 접히며 지나간다. 사이에 앞을 지나는 열쇠(`raise` 84, `side` 32–40, `bend` 104–112, `fore: 'up'`)를 하나 넣는다. 이렇게 고친 것: `joy_punch` · `joy_spin` · `joy_leap`. 그 밖에 `joy_ears`(팔꿈치가 사람보다 더 돌아감) · `joy_archer`(시위 당긴 손이 머리 뒤) · `joy_sword`(아래팔이 배 속) · `gk_hurl`(놓은 뒤 팔이 접혔다 펴짐) · `gk_gather` · `gk_rise_r/_l`(팔에 얼굴이 묻힘) · `fx_overhead`(일어날 때 손이 땅과 허벅지 속). 길이 · 닿는 때 · 사건 · 뿌리의 길은 그대로다.

**재는 것.**
- `node tools/animlib/arms.mjs [이름|묶음 …] [--top=N]` — 클립마다 팔이 틀린 순간(1초). `back` · `behind` 등 뒤로 간 팔, `turn` 비틀림, `nape` 머리 뒤의 아래팔 · 손, `head` · `trunk` 몸속, `jerk` 튐.
- `node tools/animlib/arms_room.mjs room all` — 상점의 방에서 스타일이 실제로 도는 모습을 같은 자로(8초). `match 0,1,2 [--spots=파일]` 은 진짜 경기의 열 사람, `shot 선반:id@틱+틱 --out=그림.jpg` 는 사진.

**팔을 따라가는 어깨뼈 (경기 때의 셈, `src/gfx/chars/shoulder.js` `Girdle`).** 자세가 다 섞인 뒤(스타일 · 팔 덧그림까지), 닿는 면을 맞추기 전에 `Motion.sync` 가 부른다. 방 · 다시 보기 · 컷인 · 초상도 같은 길이다. 클립에 어깨뼈를 따로 그려 넣지 않아도 된다.
- 올림: 위팔이 28° 를 넘으면 도마다 0.235, 많아야 30°. 앞으로 18° · 뒤로 15°. 클립이 이미 올린 만큼은 빼고 모자란 만큼만 더한다. 클립이 내려앉힌 어깨뼈는 되돌리고, 사람보다 6° 넘게 으쓱한 것은 12° 안으로, 38° 를 넘는 것은 38° 로 내린다. 영웅은 이 몫의 0.6.
- 손: 얼굴 · 머리 · 허리 · 무릎에 닿는 팔은 손의 자리를 지킨다. 공을 만지는 손(골키퍼 · 던지기)도 그대로다.
- 팔의 끝(`REACH`): 등 뒤로는 사람의 끝에서 부드럽게 멈춘다. 달리다 슛을 모을 때(`calm`) 팔꿈치는 98° 위로 오르지 않는다. 한 틱에 17° 넘게 꺾이는 위팔은 다음 틱들에 나눈다. 골키퍼와 차는 순간에는 나누지 않는다(손과 발이 닿을 때를 지킨다).
  - 2026-12-31 고침: 나폴레옹의 골 세레모니(`point`)에서 오른팔이 등 뒤로 갔다가 모자 옆으로 136° 까지 솟아 얼굴을 가렸다. 까닭은 `_smooth` 가 옛 빠르기를 한 틱에 17° 씩만 줄인 것: 멈추거나 되돌아가는 팔이 자세를 지나쳐 몇 틱을 더 갔다. 이제 팔은 늘 지금 자세 쪽으로만 가고 지나치지 않는다. 자세에 와서 멈추는 것은 늦추지 않고, 갑자기 되돌아가는 팔은 한 틱 멈칫한 뒤 되돌아간다. 자세와 어긋나는 각은 재 본 여섯 경기에서 많아야 32° 이고, 10° 넘게 어긋나는 것은 거의 한 틱, 길어야 5틱이다(앞에서는 80° 까지, 14틱까지).
  - 2026-12-31 고침: 골 뒤에 가드로 선 아킬레우스(`block`)의 오른손이 턱에서 정수리로 튀었다 돌아왔다(위팔 38 → 77 → 38°). 같은 까닭, 같은 고침. 달타냥이 달리며 모자 위로 손을 튕기던 것(`mv_run`, 영웅 경기 3 의 7468틱)도 함께 없어졌다.
- 자세가 다 놓인 뒤에 팔을 다시 놓는 것(`embrace.js` 의 안기, `motion.js` 의 `_scoop`)은 위의 셈보다 늦다. 그런 곳은 손을 놓은 다음 `Girdle.late(팔, 몫)` 을 부르고, 참이면 손을 한 번 더 놓는다. 모자란 올림만 더하고 내리지는 않는다.
  - 2026-12-31 고침: 둘이 하는 세레모니(`joy_part` · `joy_hugt`, 영웅 경기 1)에서 팔은 65–71° 인데 왼쪽 어깨뼈가 1° 와 −11° 였다. 까닭은 차례다. 어깨뼈를 셈할 때 클립의 팔은 32–41° 였고, 그 뒤에 `embrace.js` 가 손을 상대의 등으로 올렸다. `joy_hugt` 는 클립의 어깨뼈도 12° 내려앉아 있다. 이제 5° 와 4–5° 이고 손의 자리는 그대로다. 동네 경기 0–18 의 짝수 번 열 경기에는 안는 장면이 없어 일반 선수의 안기는 보지 못했다.
- 값: 열 명에 한 그림 0.02 ms 아래, 새로 만드는 것 없음.

**땅볼을 퍼 올리는 골키퍼의 두 손 (`gk_gather`, `motion.js` 의 `_scoop` · 표 `SCOOP`).** 몸을 다 옮기고도 공이 옆에 남으면 클립의 두 손을 그 차이만큼 함께 옮기고(많아야 36 cm, 위로는 2 cm), 팔꿈치를 어깨와 손을 잇는 줄 둘레로 40° 바깥으로 연다. 손바닥은 공 쪽 그대로다. 잡은 뒤나 공이 튕겨 나간 뒤 손은 0.2초, 팔꿈치는 0.35초에 걸쳐 클립으로 돌아간다.
- 2026-12-31 고침: 동네 경기 0 의 748틱에 잡는 골키퍼의 오른 아래팔이 세 틱 동안 목에 4 cm 묻혔다(12.0 에도 있던 것). 까닭은 `reach_ball` 이 두 팔을 펴서 공을 겨눈 것: 웅크린 몸의 어깨는 낮아서, 옆에 놓인 공을 겨누면 먼 쪽 팔꿈치가 턱 밑을 지난다. 클립의 두 팔꿈치도 턱 바로 밑에 모여 있어 손만 올려도 묻힌다. 그래서 팔꿈치를 연다.
- 잰 것(동네 경기 0 · 6 · 8 · 14 · 18 · 20 의 일곱 번): 머리 · 목속은 가장 깊은 곳이 7.1 → 1.6 cm 이고, 3 cm 넘게 묻힌 틱은 23 → 0. 한 틱에 바뀌는 위팔은 다섯 번이 줄거나 그대로다.
- 전보다 못한 것(모두 문의 끝 30° 안): 튀어 온 공(경기 14 의 3829틱)에서 27 → 29°, 튕겨 나간 공(같은 경기 4047틱)에서 8 → 19°. 곧장 앞으로 온 공(경기 18)은 손이 마중 나가지 않고 몸 앞에서 기다려서, 잡는 틱에 손과 공의 가운데가 12–17 → 30 cm 떨어져 있다.
- `out` 과 `up` 은 서로 당긴다: 덜 열면 팔이 묻히고(위 4 cm 에 36° 이면 3.5 cm), 더 열면 튄다(75° 이면 37°).
- 고치지 않은 것: 필살 슛을 서서 잡을 때(`gripRow`)와 몸을 날려 잡을 때(`diveRow`)의 `gk_gather` 는 옛 길 그대로다. 본 경기에 나오지 않아 눈으로 보지 못했다.

**어깨의 문.** `node tools/career/shoulder_check.mjs [shape|live|room|match|heroes|self] [--gate]` (CAREER_SPEC 8.5). 클립 · 스타일 · 옷의 그물 · 어깨뼈를 고치면 `live,room` 과 `match` 를 돌리고 나온 틱을 눈으로 본다.

**일반 선수의 윗옷에서 고친 것 (2026-12-31, 12.0.3 뒤).** 움직임과 게임의 코드는 그대로이고 `generic.glb` 의 몫과 법선만 바뀌었다. 점 · 세모의 수와 한 그림의 값도 그대로다.
- 등의 이름: 두 팔을 들면 이름의 양 끝이 높이의 0.3–0.5 로 눌려 긴 이름(HYEONGGI)은 글자의 위쪽 절반이 없어졌다. 이름은 등의 6줄과 7줄 사이에 찍히는데, 그 점들은 어깨 관절보다 안쪽이라 절반 관절과 위팔을 따르면 팔이 오를 때 7줄은 내려가고 6줄은 올라온다. 등의 7–9 칸은 이제 `generic_player_shoulder.py` 의 `BACK` 을 쓴다: 8 · 9 칸은 팔을 놓고 7 · 8줄은 어깨뼈를 따라 함께 오른다. 이름의 끝은 0.54–0.77, 가운데는 12.0 과 같은 0.76–0.9. 맨 끝 글자는 여전히 조금 낮다.
  - 7칸이 팔을 더 놓으면 겨드랑이 뒤에 천막이 서고(막 240 cm², 끝은 120), 7줄 7칸이 어깨뼈를 더 따르면 몸집 큰 선수가 팔을 앞으로 뻗을 때 등에 모서리가 선다(57도, 끝은 55).
- 어깨의 하얀 김: 두 팔을 든 골키퍼의 어깨와 가슴 가장자리가 희게 떴다. 칠이 아니라 법선이다. 겨드랑이 앞의 법선이 팔을 따라 돌아 천은 앞을 보는데 법선은 하늘을 봤고(50–60° 어긋남), 위에서 오는 빛과 테두리 빛을 다 받았다. `settle` 이 쉬는 자세의 법선을 열여덟 자세에서 가장 덜 어긋나는 쪽으로 옮긴다(평균 4°, 많아야 23°). 팔을 든 자세의 어긋남은 13 → 10°, 늘어뜨린 자세는 5 → 7° 이지만 눈에 띄지 않는다. 김은 옅어졌고 다 없어지지는 않았다: 햇빛을 바로 받는 쪽 어깨를 비스듬히 보면 조금 남는다.
- 이 몸으로는 고치지 못한 것: 뛰기 앞에 몸을 숙이며 두 팔을 뒤로 던질 때(`ce_punch` 73, `ce_spin` 73–81, `ce_flip` 73) 두 어깨가 한 줄로 넓고 끝이 네모나다. 몸이 카메라 쪽으로 30–45° 숙어 판판한 등이 윤곽이 되기 때문이다. 팔이 뒤로 갈 때 어깨뼈를 10–13° 내려 보았으나 조금만 나아지고, 달리기와 슛에서 팔을 60도 넘게 든 채 어깨가 처져 `room` 과 `match` 의 문을 어겼다. 등 쪽 고리의 몫을 줄이는 것은 `ce_punch` 의 모서리를 더 세웠다. 둘 다 되돌렸다. 자세로 고쳤다: 바로 아래.
- 이 표나 고리를 고치면 `live` 의 '막'과 '모서리' 줄을 보고, 등 번호 위 이름을 두 팔 든 동작(`joy_cheer_arms_l`)으로 본다.

**모으는 자세의 네모난 어깨 (2026-12-31, 12.0.4 뒤).** 몸 · 몫 · 어깨뼈의 규칙은 그대로 두고 자세만 바꿨다. 까닭은 둘이 겹친 것이다: 녹화(`jump_big` · `jump_turn_b` · `flip_back_a`)의 윗몸이 42–56° 숙고, 위팔이 등 뒤로 36–41° 넘어간다. 숙임만 줄이면 뒤로 간 팔 쪽의 모서리가 남고, 팔만 고치면 두 어깨가 한 줄로 남는다. 둘을 함께 해야 풀린다.

| 스타일 | 고친 곳 (`joy2_shop.mjs`, 클립의 초) | 가장 숙인 각 | 위팔이 뒤로 간 각 (왼 · 오른) |
|---|---|---|---|
| `ce_punch` | 오른팔 열쇠 0.32 · 0.42 (든 24–26, 굽힘 100–104), `spineBend` −16 | 43 → 29° | 4 · 38 → 2 · 23° |
| `ce_spin` | 두 팔 열쇠 0.33 · 0.47 (오른팔이 조금 더 높고 뒤로), `spineBend` −26 | 56 → 35° | 13 · 41 → 9 · 22° |
| `ce_flip` | 두 팔 열쇠 0.32 · 0.40, 0.48 부터 녹화 그대로, `spineBend` −18 | 44 → 29° | 31 · 41 → 16 · 24° |
| `sh_calm` (`styleform.js`) | `tail` 의 `arms` 뒤쪽 끝 −32 → −18 · −12, 팔꿈치 덜 굽은 끝 6 → 14 · 24, `chest` 22 → 14 | 30 → 24° (97틱) | 21 · 35 → 17 · 17° (97틱) |

- 허리만 폈으므로 골반과 두 발은 한 치도 옮기지 않는다(모든 틱에서 0.0000 m). 무릎 · 골반의 웅크림은 그대로라 힘을 모으는 자세로 읽힌다. 뜨고 내리는 때도 그대로다. 달라진 것은 `ce_flip` 0.62초 · `ce_spin` 0.72초까지이고, `ce_punch` 는 앞의 열쇠(0.86초, 첫 주먹의 꼭대기)로 이어지므로 뜬 뒤에도 조금 다르다(93틱에 손 6 cm).
- 목은 허리를 편 만큼의 절반쯤 숙여(`neckBend` +8 … +12) 눈이 가던 곳을 본다.
- 한 틱에 도는 각과 그 바뀜은 네 스타일 모두 앞의 것과 같거나 작다(다만 `ce_punch` 오른팔은 75틱에 16.8, 앞은 91틱에 16.0). 방의 문 37 PASS.
- 새 뛰기 동작을 녹화에서 지을 때: 앞에서 보이는 윗몸의 숙임을 35° 안, 뒤로 가는 위팔을 25° 안, 팔꿈치를 55° 넘게 굽혀 둔다.
- 남은 것: `ce_flip` 75틱은 두 팔이 늘어져 지나가는 순간이라 어깨가 여전히 넓다(모서리는 둥글다). `sh_calm` 93–97틱은 나아졌지만 고개와 윗몸이 함께 숙어 어깨선이 조금 판판하다.
**영웅의 겨드랑이 덮개 (2026-12-31, 12.0.4 뒤).** `kintaro` · `charlemagne` 의 몸은 팔과 몸통 사이를 잘라 두 장의 얇은 덮개(팔 쪽 · 몸통 쪽)를 겹쳐 두었다. 12.0.4 는 `kintaro` 의 찢어진 겨드랑이를 닫았지만 덮개가 제 색으로 드러났다: 오른팔을 내밀며 일어설 때(영웅 경기 3, 9161) 조끼에 갈색 테두리의 타원, 소매 안쪽에 갈색 띠와 흰 조각. 점 · 세모의 수, 파일 크기, 게임의 코드는 그대로이고 두 파일의 값만 바뀌었다(`tools/career/hero_reweight.mjs` 의 `cap`).
- 갈색 테두리는 덮개가 아니라 벽이었다. 잘린 줄에 선 벽의 점들이 그림에서 소매와 조끼의 경계를 밟고 있었다. 조끼 쪽 점은 빨강 쪽으로, 소매 쪽 점은 소매 쪽으로 옮긴다.
- 덮개의 색은 둘레에서 받는다. 점마다 바로 옆 벽의 색을 재고, 그 색들이 차례로 놓인 짧은 줄을 제 천의 그림에서 찾아 그 위에만 놓는다. 딴 옷감 조각을 입히면(12.0.4) 무늬와 테두리가 보인다.
- 두 덮개가 만나는 끝점의 법선은 제 덮개의 이웃 점들의 것을 쓴다. 벽과 두 덮개를 다 더하면 덮개의 반대쪽을 봐서, 넓은 세모 하나가 끝에서 어두워진다(갈색 띠).
- `kintaro` 의 연결 값은 12.0.4 와 같다: 닫힌 겨드랑이(9110–9121)와 모든 윤곽이 그대로다.
- `charlemagne` 는 12.0 의 파일에서 새로 만들었다(14 2, 당김 0.02). 전에는 두 덮개가 붙어 공을 안을 때 소매가 뒤집혀 접히고, 팔을 들면 금띠가 늘어졌다. 소매와 옷이 한 천이라 경계는 없고 둘레의 그늘만 짙어, 덮개 둘레 6 cm 의 어두운 점을 가까운 천의 밝기 쪽으로 옮겼다. 옮길 때는 세모의 안쪽까지 본다: 점만 보면 어두운 조각이 남는다.
- 남은 것: 팔을 앞으로 내밀며 햇빛을 받으면(9161) 소매 안쪽의 덮개가 둘레보다 조금 희고 모서리가 있다. `charlemagne` 가 더 보인다. 납작한 면이 빛을 고르게 받아서이고, 없애려면 점을 더해야 한다.

**남은 것.** 받아 온 옛 클립은 `author.mjs` 가 쓰지 못한다: `soccer/shot`(찬 뒤 오른팔이 뒤로 37°) · `combat/launcher` · `combat/charged` · `combat/atk1` · `magic/cast_channel` · `magic/cast_sweep` · `special/sp_skyfall` · `special/sp_rapid` · `keeper/gk_scoop_run` · `emote/defeat_tantrum`. 어깨뼈가 멎은 것은 위의 어깨뼈가 맡는다. 잔 다르크는 달리다 급히 돌 때 왼 아래팔이 골반을 스친다(m1 에서 302틱): 클립이 아니라 그 영웅의 뼈대에서 나온다.
