# plan_piece2 — first inventory of piece 2 (GDD chapter 4 「장미 수녀원」: the Rose Convent, the mirror anchor, Sera)

Written 2026-11-29 14:35–15:25 UTC by the planner (read only: no edit in the repository, no browser, no long check).
Line numbers are from the working tree in that time. HOPFIX (`src/v2/play · world · env`) and MAGICFIX (`src/v2/fx · game · feel`) were still editing: grep the name if a number is off by a few lines.
This is an inventory, not one lane's brief: section 3 is a list of **units**, each of which becomes the brief of one or two build lanes (a lane = 150 minutes of building + 60 of verifying, one headless browser). Sister plans in the same folder: `plan_screens2.md` (map, fast travel, bell letters, inn and smithy shops — piece 1's last screens; piece 2 builds on it) and `plan_whip3.md`.

---

## 0. One page

**What piece 2 is.** One chapter, GDD chapter 4 (act 2 「종소리가 닿는 곳」), about **90 minutes** of play (story clock 120–210). After the first chapter the bell is heard as far as the Rose Convent. The hunter walks up the hill behind the graveyard; tonight the gorge bridge is broken, in 1697 it stands — he crosses it that night, hangs a road bell on the far side, meets Sister Agnes and her six sisters on the eve of their climb to the castle, and leaves three things behind: closed chapel shutters, a prop under the shutters of the mirror room, and (Agnes herself) a lantern "for the sister who comes after". Tonight the same house is dungeon ②, the mirror anchor: thorn roses, mirrors that show the other night, ghost nuns, mirror maids, the first "stopped place", and the boss **Elsebeth**, the count's first bride, whose young face lives in the mirrors until Sera's lantern reaches them. The anchor bell is rung once by Agnes in 1697 and once by Sera tonight; **Sera joins**, the moon tilts a second cell, the bell circle widens by one rim, and the piece ends at the inn table with the first 「여관의 밤」.

**What it holds** (section 1.3): 2 new places in both nights (`rosehill_*`, `convent_*`) + 1 small room (`inn_now`) + a new gate in the graveyard; 2 new enemy kinds, the "stopped" figures, 1 boss in two looks; 3 new speaking people in 3D (Agnes, Camilla, Elsebeth) + one shared nun body; the call system given a body (visible caller, candles / thorns / mirrors, levels); the first test of a second playable hunter (Sera, about 6 minutes + the boss's last stretch); about 60 story sequences and 200 dialogue pages; a second ending card.

**What exists** (section 2): everything piece 1 built is reusable — the area format with states and twins, the kit, the story runner with 89 sequences as a pattern, the crossing, the save, the bot, the release chain. **Missing**: every area, model, line and rule named above; and four things the code cannot do at all today: a picture of the other night in a frame (the echo "window" of GDD 2.2 was never built — it is one line of narration, `src/v2/data/dialogs_dungeon.js:84`), a second hero (`HERO_MODEL = 'kael'`, `src/v2/game/index.js:44`), a boss other than the queen (`src/v2/game/chapter.js` reads `queen_*` flags), and props beyond the full atlas (2,038 of 2,048 rows used, ENV_KIT §25.2).

**The work**: 13 units, **18 lanes** (16 without the playable-Sera test), which is 9–10 rounds of two lanes side by side. Order and pairs in section 9; the table the task asks for is the last thing in this file.

**Before production starts** the owner should answer three questions (the other nine have safe defaults, section 5): **Q1** Sera playable in this piece? **Q2** the inn night inside a small new room? **Q3** how the mirrors show the other night. And one thing must be **written first**, because the GDD has only seven lines on this piece: the chapter sheet `docs/v2/PIECE2.md` (unit U0).

**What surprised the planner** (details in section 2.4): the call already works anywhere from minute 0 (`sim.js:61` sets `caller = 'sera'` and nothing ever calls `setCaller`); the echo window does not exist; the prop atlas is full and `eshville_past` has 112 triangles left of 43,000; the asset folders ship whole (`tools/deploy/v2_ship.txt:6,8,20–22`), so piece-2 art would ride along in the next piece-1 fix APK; GDD's own word 「쐐기」 needs a syllable (쐐) the first-screen fonts do not have; v1's story of Elsebeth (the borrowed years come back after the count falls) cannot be copied, because in chapter 4 the count still stands.

### 0.1 Read this first (holds for every lane cut from this plan)

- **Project.** 「블러드 녹턴」 3D edition (code name v2): three.js, plain ES modules, no bundler; also an Android app. Repository `/home/user/game`. The 3D edition is `src/v2`, `assets/v2`, `tools/v2`, `docs/v2`. The old 2D game outside those folders is never touched and never read as a rule book (its story notes may be read for wording: `docs/v2/STORY_CANON.md`).
- **Owner.** Plays by touch on a Galaxy Z Fold, unfolded: preset `fold_open`; second preset `phone2`. Every text the player sees is Korean. Five buttons, no aiming, landscape (GDD lines 15, 294–302).
- **House rules** (`docs/v2/P1_CONTRACT.md` §2–§4): a lane owns its zone's folders and only reads the others — ENGINE `src/v2/game/`, PLAY `src/v2/play/`, WORLD `src/v2/world/ · src/v2/env/ · assets/v2/env/ · assets/v2/props/`, UI `src/v2/ui/`, STORY `src/v2/data/`, FX `src/v2/fx/`, FEEL `src/v2/feel/ · assets/v2/audio/`, CAST `assets/v2/char3d/ · assets/v2/portraits/`. Never commit, push, checkout, reset, stash or clean; never `pkill`; one headless browser at a time; fonts only with `python3 tools/fonts/build_fonts.py --check` (without the option it rebuilds them); `src/scenes/reg_v2.js`, `tools/deploy/**`, `tools/v2/release/**`, the font files and `docs/HANDOFF.md` are the main session's. Paid generation (pictures, models, rigging) is refused inside a lane: write the prompts to `/tmp/claude-0/v2/<lane>/gen_requests.json` in the first 15 minutes and go on with stand-ins; the main session runs them.
- **Contracts first** (P1_CONTRACT §3): a unit that adds a field, a step or an id writes it into its zone's note (`AREA_FORMAT.md`, `PLAY_API.md`, `ENGINE_API.md`, `UI_API.md`, `DATA_FORMAT.md`, `FX.md`, `SOUND_FEEL.md`) in its first 20 minutes, one line under 「바뀐 것」.
- **The switch.** Until piece 2 is released, every release must still be "piece 1 only". This plan uses one constant: `PIECE` in `src/v2/data/index.js` (1 today; the chapter-4 tables are merged only when it is 2; tools take `--piece 2`). The new areas may be registered at once — they cannot be reached while the graveyard's new gate is locked by a story key no chapter-1 sequence opens.

---

## 1. What the design and the owner's decisions say

### 1.1 Owner decisions that bind (`docs/v2/README.md`)

| Where | Sentence | What it means here |
|---|---|---|
| §2, 11-17 (line 29) | 「시간 넘나들기(종을 울려 과거의 붉은 달 밤과 현재를 오감)를 이야기의 중심에 둔다」 | every new place exists in both nights; the weakness of the boss is made in 1697 |
| §2, 11-17 (line 34) | 「GDD 가 v2 의 기준 설계다」; ① hunters come when called and are played directly in the key stretch of their own dungeon and at the end of its boss ⑤ the size of the first release | piece 2 follows GDD §10 row 2; the playable stretch is decided, its first test is here |
| §2 (line 28) | camera from above at a slant, no free camera | mirrors can only hang on far walls (they must face the camera) |
| §2 (line 31) | 「타격감(효과·음향)을 최고로 … 마법도 3D 로 화려하게 … 경쾌한 움직임」 | Sera's lantern, the mirrors and Elsebeth get a magic lane of their own (U8) |
| §2 (lines 32, 35) | glass buttons, 「세공한 유리」, Korean label under each button | no sixth button for Sera or for calling |
| §3.4 | 「먼저 플레이해 보고 넓힌다」 | two owner builds on the Fold before the piece is whole (section 9) |
| §7 | APK ≤ 95 MB, first-screen fonts ≤ 500 KB, generation only by the listed service with a cap and a manifest | section 2.4, section 8 |

### 1.2 The GDD's sentences about piece 2 (`docs/v2/GDD.md`)

| § (line) | Sentence | Binds |
|---|---|---|
| §10 (395) | 「2 ｜ 장미 수녀원 + ② + 부름 체계 + 여관의 밤 + 직접 뛰기 첫 시험 ｜ 세라 ｜ 1.5시간」 | the whole scope |
| §10 (390) | 「조각마다 닻종 하나가 울리고 동그라미가 한 겹 넓어지는 것으로 맺는다」 | the ending: anchor bell, third rim |
| §3 (133) | convent, north-east hill: tonight 「가시 장미가 담을 덮고 골짜기 다리가 끊김」; that night 「아그네스 수녀와 자매 여섯이 성에 오를 채비를 한다」; anchor 「② 거울의 닻」; opened by 「① 뒤 종소리가 닿음 + 그 밤의 성한 다리(길종을 건다)」 | the hill, the gorge, the second road bell hung by the player |
| §3 (115) | 「모든 곳은 걸어서 이어져 있고, 두 밤에 같은 뼈대로 두 번 있다. 한 지역은 걸어서 3~5분 크기다」 | twin areas, size |
| §4 (159) | a dungeon is 6–8 rooms, 30–40 minutes; front half → the hunter of that anchor is met in the middle → back half and boss → 「닻종을 그 밤의 사람이 한 번, 오늘 밤의 사냥꾼이 한 번」; 「보스마다 그 밤에서 약점을 하나 만들어 둔다」; 「보내는 것은 늘 오늘 밤에서」; puzzles only by pushing, standing, lighting, choosing | the convent's frame |
| §4 (164) | ②: 「"빛과 거울." 거울마다 다른 밤의 같은 복도가 비친다」; Sera — the lantern 「유령을 굳히고, 초를 켜고, 안개와 핏빛 가시를 걷는다」; Elsebeth — 「그 밤에 거울 방 덧문을 돌 쐐기로 괴어 두면 오늘 밤 덧문이 열려 있어 등불이 거울에 닿고, 제 나이의 얼굴이 드러난다」 | mirrors, the lantern's three verbs, the boss's weakness |
| §4 (177) | puzzle 「기도초 일곱 자루 — 그 밤에 덧문을 닫아 두면 오늘 밤 바람길이 바뀐다. 남은 초를 등불로 차례로 켠다」 | the chapel |
| §5.3 (217) | chapter 4: 「아그네스가 "뒤에 올 수녀에게" 등불을 남긴다. 세라 합류, 엘제베트를 보낸다. 창가의 카밀라 "언니. 시들지 않는 장미는 장미가 아니야". 첫 「멈춘 자리」」 | the events and their order |
| §5.1 (200, 202) | the count stops the anchor lines; 「닻줄이 멈춘 자리는 붉게 멈춘다(사람들이 1697년의 모습으로 서 있다)」; 「사냥꾼이 닻종을 두 번 울리면 그 고장은 굳는다」; Camilla 「는 악역이 아니라 변수다」 | the stopped place; Camilla only speaks |
| §6.1 (264–268) | calling: the hunter's note moves to the bell shard, 「솜씨」 brings her for one deed; direct play in the story stretch (5–8 min) and the boss's last stretch; 「조각 2에서 세라로 처음 시험하고, 품이 맞지 않으면 사연 구간만 빼도 던전은 풀린다」 | U5, U10 and the cut rule |
| §6.2 (277, 284–285) | Sera: joins in chapter 4; played in 「수녀원 예배당, 엘제베트 끝 토막」; partner of that night: Agnes — the broken prayer; 「여관의 밤」 comes into the main story; Elise sends bell letters | people |
| §7 (301, 305, 310, 316, 320, 322) | the skill button calls; hold = a wheel to choose who; the beat of a fight: fill resonance → call → strike → knell; that night's enemies are the newly risen, tonight's the hundred-year-old; 「유령 수녀」 (shown by echo or lantern); 「거울 시녀」 (the anchor's own kind, 「그 닻의 사냥꾼이 답」); 「멈춘 밤의 사람들 … 베지 않는다. 종으로 깨운다」 | enemies |
| §8 (330–333) | a candle for every anchor bell; resonance grows with road bells hung; the whip is tempered three times through that night's smithy; a hunter's skill grows once at the anchor bell and once at her inn night | growth in this piece |
| §2.2 (62–66) | echo: a small round window into the other night **only at places the author sets** | the mirrors' pictures may be few and still |
| §2.3 (79–90), §2.4 rules 5, 6, 9 | the keeping table (stone stays, wood rots, glass case keeps); written lines cannot be undone; the bell covers words about the future; nothing can be spoiled, no undo | the prop choice; Agnes cannot be warned |
| §11 (416, 420) | risks: Fold cost of windows into the other night; the six playable hunters — 「조각 2에서 시험하고, 안 맞으면 부름만으로 간다」 | sections 5 and 6 |
| §10 (407) | cut order for the whole game: 「… 사연 구간을 뺀다 → 던전 방을 6개로. 일곱 닻터는 줄이지 않는다」 | section 6 |

Piece 1 already points at piece 2 (do not break these hooks): the toast 「종소리가 장미 수녀원과 잠긴 수문까지 닿는다」 (`src/v2/data/events.js:565`), Elise's letter 「수녀원 가는 다리가 그 밤엔 성했대요」, Sera's 「다음은 제가 나설 차례네요」, Hadwin's 「그 채찍, 손잡이가 닳았소. 다음에 맡기시오」, the inn's lit window with the crow feather (`STORY_SCRIPT.md` lines 751–797), and the ending card's two far names (`src/v2/data/text.js:111`).

### 1.3 What piece 2 holds

**Places — and which exist in both nights** (ids are this plan's defaults; U0 fixes them)

| Place (area ids) | Tonight, 1797 | That night, 1697 | Built today |
|---|---|---|---|
| 에슈빌 `eshville_now / _past` | the village after the bell (state `bells_answered`: fires out); Sera at the church; Hadwin's chest | Lotte, Edmund at the tavern, Hadwin I at his forge | yes, both. **No geometry may be added to 1697** (section 2.4) |
| 흑묘 여관 안 `inn_now` (new, small; Q2) | the table: Marta, Elise, Sera, the hunter | — (the tavern of 1697 stays a door) | no |
| 안개의 묘지 `graveyard_now / _past` | + a side gate in the east wall of the field | the same gate | yes; the gate and its exit are missing (`graveyard.js:124–126` has two exits) |
| 수녀원 언덕 `rosehill_now / _past` (new) | hill road, the gorge with the broken bridge, the rose wall; ghost nuns, skeletons, bats | the whole bridge; plague dead at the convent gate; an empty bell post beyond the gorge | no |
| 장미 수녀원 `convent_now / _past` (new) = dungeon ②, the mirror anchor, 8 rooms | thorn roses, mirrors, the stopped place, Elsebeth, the anchor bell | a candle-lit house in use: Agnes, six sisters, shutters, the reliquary, the anchor bell | no |
| 종탑, 배웅의 납골당 | as they are | as they are | yes |
| 잠긴 수문 (piece 3) · 불탄 목장 · 요새 터 (piece 4) | names on the map only | — | not in this piece |

**Enemies and boss.** New: `ghost_nun` 유령 수녀 (tonight; a weeping kind — seen by echo, held by the lantern), `mirror_maid` 거울 시녀 (tonight; steps through dark mirrors), the **stopped figures** (tonight; not enemies: that night's sisters standing red and still — woken by the echo, never struck), boss `elsebeth` 엘제베트 in two looks (the young lady; her true age). Reused: skeleton soldier and mage, bat, grave ghost, gravekeeper armour as a room's elite (GDD line 376 「정예 겸 뒷날의 졸개」) tonight; plague corpse in 1697. The GDD's 「성의 병사 · 시녀」 of 1697 are not needed here (the house of 1697 is at peace).

**Story events, in order** (GDD line 217 + the frame of line 159): the bell letter and the way to the hill → the broken bridge tonight → the whole bridge in 1697, the second road bell **hung** → Agnes and the sisters; her lantern **left** in the glass case; the shutters closed; the mirror room's shutters **propped** (stone or wood) → back to tonight by the new bell → front half of the convent with Sera at lantern stands → the chapel's seven candles, Agnes's lantern in Sera's hands (the middle) → Sera's own stretch → the first stopped place → Elsebeth: mirrors lit, true face, knell; Camilla at the window → the anchor bell in 1697 (Agnes; the bell covers the warning) and tonight (Sera) → Sera joins; moon cell 2, a candle, rim 3 → the inn night.

**People.** New in 3D: Agnes (her voice is already defined, `src/v2/data/people.js:32`, on the shared villager body), the sisters (one shared nun body, six tints), Elsebeth, Camilla. Returning: Sera (joins), Elise (letters), Alberto, Marta (inn), Hadwin and Hadwin I (the tempering), Rook (both nights), Lotte, Edmund (one line). Voices only: Lia's shadow (GDD 6.2: she follows from chapter 3), and — a default the owner may strike — one glimpse of the silver knight in the anchor mirror (GDD 5.5: Isolde shows her face in every act).

**New abilities and rules.** (1) The call gets a body: Sera is seen running in; her light does three more things — lights candles, parts blood thorns, reaches mirrors; at a lantern stand it is free; it has levels (1 → 2 at the anchor bell → 3 at the inn night). (2) Mirrors: a still picture of the other night in a frame; a mirror lit by the lantern. (3) Wind that blows candles out, decided by that night's shutters. (4) The stopped place: the echo wakes, blows do nothing. (5) Sera as a second playable hunter (the test). (6) The anchor bell rung in both nights. (7) The second use of the keeping table (stone or wood under the shutters). (8) The first whip tempering through that night's smithy (default, Q7).

**Screens.** From `plan_screens2.md`, extended: the map with a third rim and the hill's bell, two more bell letters, the inn's list of inn nights, a small bust of the caller on the skill button, the ending card of this piece. No new full screen.

**Length.** 90 minutes: about 10 in the village and on the way, 20 on the hill in both nights, 10 in the convent of 1697, 40 in the dungeon tonight (GDD: 30–40), 10 for boss, anchor and inn.

### 1.4 Where the design is thin or silent — and the default this plan takes

The GDD gives piece 2 one row each in §3, §4, §5.3, §6.2, §10 and one puzzle line. Piece 1 had a minute table (§9.1), a scope list (§9.2) and a full script. **To be written first (unit U0): `docs/v2/PIECE2.md`** with the same three things. Until the owner says otherwise it takes these defaults:

| Silent or thin | Default | Why |
|---|---|---|
| No minute table, no scope list | section 1.5 below | the units need rooms and beats to build against |
| Why Elsebeth is there (v1: after the count's fall her borrowed years return — impossible in chapter 4) | she keeps the mirror anchor **for the count** (GDD 5.1 「제 사람(엘제베트 …)이 지키고」); the anchor's mirrors hold her young face; lit by a lantern of that house they show her true age | uses only GDD sentences; keeps the v1 line of Camilla |
| Who lives in the convent tonight (v1 had novices and Elise in danger) | nobody: Elsebeth, Camilla at a window, the stopped figures. Elise is **not** taken again (GDD 5.5 「한 번만 잃고」) | smaller cast; no second kidnapping |
| What a 「멈춘 자리」 is in play | a hall where seven red, still figures of that night's sisters stand in the way; a short ring of the bell within its reach wakes them one by one; when all are woken the way is open; a blow does nothing and says so once | GDD line 322, cheapest form: no fight, one new rule |
| What the mirror maid does | a fast melee fighter who, hurt, steps into the nearest dark mirror and out of another; a mirror the lantern has lit refuses her and she staggers | "the hunter of that anchor is the answer" |
| The second puzzle (GDD names one) | 「거울 복도」: each mirror shows the same corridor in the other night; a door that stands open only in the glass is open in the other night; the room's bells let him choose the night per stretch (concept 3, `gdd_concept_3.md:146`; GDD §12: mirrors are only *read*) | no aiming, uses the crossing |
| How the candles are a puzzle and cannot be failed | two shutters with bell marks in 1697; closing is one-way and always right; tonight a weak draught still crosses three of the seven candles — they stay lit only while Sera's light stands over them, so the last call must cover them while the seventh catches | 「밀기·서기·켜기·고르기」; rule 9 |
| What Agnes's lantern is kept in | a glass reliquary (keeping table, line 88: glass keeps unchanged) — her own deed, no choice for the player | one choice per dungeon stays the shutters' prop |
| The words 쐐기 / 괴다 | 「받침돌」 / 「받침목」, 「받친다」 | 쐐 and 괸 are not in the first-screen fonts (probed 11-29); 0 new syllables. Or the main session rebuilds the fonts for two syllables |
| Where the call works before Sera has joined | unchanged for chapter 1 (it works anywhere today); in the convent before the anchor bell it is **free at lantern stands** and costs a resonance cell elsewhere, as today | no rule of chapter 1 moves |
| The wheel for choosing whom to call (GDD line 301) | not built in this piece (there is one hunter); piece 4 | Q8 |
| Sera's own moves (v1: staff and scripture) | three staff blows, roll, jump, 「솜씨」 = her lantern at her own feet without the gauge; no bell (the shard is the hunter's) | section 3 U10 |
| 「여관의 밤」: the GDD brings v1's fourteen talks into the main story (line 284), but v1 wrote thirteen of them for a pair of hunters and one for all; with two hunters only one pair exists (the hunter and Sera), and its v1 text speaks of a later chapter | one talk, the hunter and Sera, **newly written** for this night, at the end of the piece; seeing it raises her lantern to level 3 | GDD §8: a skill grows once with the hunter's inn night |
| How 1697 Eshville "deepens" at moon cell 1 (GDD line 150) | nothing is rebuilt; Agnes and Wolfram are no longer named at the table; one line of Edmund's changes | 112 triangles left there |
| Season of 1697's convent (concept 2 says winter, GDD's village says harvest) | harvest, as the village | one sky, one light for that night |
| Growth numbers | anchor bell: +1 candle; road bell hung: +⅓ resonance cell (a fourth cell after three bells); first tempering: whip damage ×1.15 | GDD §8 gives no numbers |
| Music | v1 recordings, none new: convent tonight `s11`, convent 1697 `story`, hill as the graveyard, Elsebeth `boss2`; `dracula` is kept for the count | Q11 |

### 1.5 Proposed minute table (the planner's default for U0 — not the GDD's)

| Min | Place | What the player does | Learns |
|---|---|---|---|
| 120–127 | Eshville tonight | Elise's letter; Sera decides to go; Hadwin's handle → entrusted to Hadwin I that night, tempered whip in tonight's chest (optional detour); the map shows two rims | bell to bell (from SCREENS2), tempering |
| 127–138 | graveyard side gate → the hill tonight | hill road: ghost nuns (the echo shows them), skeletons; the gorge: the bridge is broken; an empty post beyond | ghost nun |
| 138–150 | the hill and the convent gate, 1697 | walks the hill that night (plague dead), crosses the whole bridge, **hangs** the road bell; helps the sisters hold the gate; Agnes knows the traveller from Edmund's table | second road bell |
| 150–158 | the convent, 1697 | Agnes sets her lantern into the glass case; he **closes** two chapel shutters and **props** the mirror room's shutters: 받침돌 or 받침목 | keeping table again |
| 158–162 | the new bell → tonight | a hundred years in three seconds; the rose wall; Sera arrives | — |
| 162–174 | convent tonight: court, cloister, mirror corridor | blood thorns part before Sera's lantern (stand); a fight in the cloister (ghost nuns, a mirror maid); reading the mirrors, crossing at room bells | lantern on thorns; reading mirrors |
| 174–184 | chapel | seven candles; the reliquary opens; Sera takes Agnes's lantern | lighting candles |
| 184–191 | the sisters' cells | **plays Sera** | direct play |
| 191–195 | the stopped place, the rest before the door | wakes seven stopped figures with the echo; rests | the stopped are woken, not struck |
| 195–205 | the mirror room | Elsebeth: four mirrors lit, true face, last stretch as Sera, knell; Camilla's line | the boss's weakness |
| 205–208 | the anchor bell, both nights | Agnes rings once (the bell covers his warning); Sera answers tonight; she joins | anchor bell |
| 208–210 | Eshville tonight, the inn | moon 2, candle, third rim (불탄 목장 · 요새 터); 「여관의 밤」 | inn night |

No stretch without a fight is longer than 8 minutes (GDD asks 5: the fight at the convent gate of 1697 is there for that; U0 should tighten 150–158).

---

## 2. What exists today

### 2.1 Code and data (opened by the planner)

| Subject | File : line | What it is |
|---|---|---|
| Areas | `src/v2/world/index.js:61–70` `AREAS` | seven areas + `slice0`; `:72–81` `AREA_FLAGS` (states an area is built from); `:19–21` `ENEMY_KINDS` (9), `ACTOR_MODELS` (12), `INTERACT_KINDS` (`bell door sign chest lever grave rest shop pull ring`); `:34` `finishArea`; `:93` `validateArea` (walk flood, twin rule) |
| One layout, two nights | `eshville.js:13`, `graveyard.js:8`, `ossuary.js:18` | one function `(era, flags)`; a part may carry `state` to exist in one state only (AREA_FORMAT §13.4) |
| Graveyard exits | `graveyard.js:124–126` | `to_eshville`, `to_ossuary`; the field's east wall is `:42` (x 1100, z 900–2190); a cross path already runs to it (`:18` strip x 160–1040, z 1460–1580) |
| Eshville | `eshville.js:161`, `:170` | `inn_door` and `smithy_door` are hot spots with `locked: 'not_built'`; `:205–207` exits (`to_west` → `stable_*`, not built) |
| Room bells, a boss hall, area lists | `ossuary.js:57` bell helper, `:173` `area.knells` | the pattern for the convent's bells and for new per-area lists |
| Enemy kinds | `src/v2/play/enemies.js:50` `KINDS` (6 + queen), `:99` `AI` (`melee ranged ghost bat boss`), `:158` `AI.boss` = the queen's own, `:191` `registerKind` | adding a kind is supported (PLAY_API §6) |
| The call | `src/v2/play/sim.js:61` `caller = 'sera'` by default, `:340` / `:382` (needs no ring in reach, one resonance cell, `callCd`), `:423` `_call` (a light of `TUNE.callR` 190 for 5 s; ghosts inside are shown and held; a boss gets poise), `:436` `_lights`, `:455` `setCaller`; numbers `tune.js:48–52` | works anywhere, from the first minute; nobody is seen coming unless Sera stands in the hall (`src/v2/game/magic.js:128`) |
| The hero | `src/v2/game/index.js:44` `HERO_MODEL = 'kael'`, `:480–498`; `src/v2/play/moves.js` (one frozen `MOVES` table, weapon `'whip'`) | one hero everywhere |
| Boss staging | `src/v2/game/chapter.js:73` `_stage()` reads `queen_sent / queen_driven / queen_fled`; `:126` `_tear`; `:178` `end`; `:206` `leave` → the 3D chooser | generic parts: rest spot and bell memory, the ending card |
| Story host | `src/v2/game/storyhost.js:16–17` save key `bn.v2.save`, `v: 1`; `:19` `MUSIC` (8 ids → v1 tracks); `:23` `SHOTS` (12); `:103` `restore`; `:135` `saveNow` (nothing is saved while `ended`); `:359–365` `moon`, `ring`, `end` | all steps piece 2 needs exist except the ones in U5 / U7 / U10 |
| Story data | `src/v2/data/index.js` merges 10 tables; sizes today: 25 people, 82 dialogue sets (168 variants, 305 pages), 89 sequences, 11 items, 30 objectives, 13 chronicle entries, 45 flags, 24 prompts, 12 shots (counted 11-29) | `events.js:515–580` the ending; `:576–578` `prompt letter`, `objective r1_end`, `end r1`; `flags.js:139` `never` (blanks kept open); `text.js:9–15` chapter strips, `:109–113` one ending text |
| Models | `assets/v2/char3d/`: 12 people (`sera.glb` 845 KB, hero grade, shares the 24-bone clips), 6 enemies, the queen, 3 weapons; busts in `assets/v2/portraits/` (13; the hunter has none: `people.js` `kael.portrait: null`) | every humanoid plays the shared clip library (`ANIM_LIBRARY.md`) |
| Kit | arches, pillars, pointed lit windows with shutters, stairs, low walls, fences, bridges, candle stands with living flames, wall hangings (`ivy` …), `wear` per night, the land beyond (`ENV_KIT.md` §1–§2, §23–§25) | no mirror, no working shutter, no thorn hedge, no gorge bridge in two states, no anchor bell |
| Props | `src/v2/env/baked.js:6–8`: **one** pack, **one** atlas | a second pack is not supported |
| Screens | chronicle book, bag, Rook's shop, cards, choice cards, ending card (`UI_API.md` §10) | map, fast travel, letters, inn / smithy shops: planned in `plan_screens2.md`, not built |

### 2.2 Checks that exist

- Release chain `tools/v2/release/pre_chain.sh` (71 lines, about 35 steps, 70 minutes): `world_folds --check`, `world_validate`, `world_verify_node`, `world_fence_node`, `play_rules_test` (170 lines), `play_motion_check`, `whip_check`, `story_check`, `chapter_reach`, `fx_sound_link`, fonts, `game_story` plans `boot first15 saves edges cross30`, `cross_edge`, `break_check`, `owner_fix_check`, `whip_press / whip_many / whip_feel`, `smoke`, `p0_entry_check`, `world_check`, `game_check`, the chapter bot `chapter_audit.mjs` (645 lines, beats written for chapter 1) from a clean save to `ev_ending_home`, `chapter_states` (28 checks on the queen), `screens_check` on two devices, `screens_verify --only cross`, `whip_bell`, and 12 old saves through `old_saves.sh` (fixtures `tools/v2/fixtures/saves_apk11 … saves_apk14`).
- `story_check.mjs` plays the release against a fake api along `tools/v2/story_route.mjs` (`MINUTES` rows `'0-5' … '118-120'`, routes A and B) and enforces the page rule (2 lines × 30), objectives ≤ 16 characters, button names in tips, flags in sync, fonts.
- World tools know some names by heart: `world_verify_node.mjs:111–112` (`STRICT = ['ossuary', 'belltower']`, `LIMIT_AREA`), the hall test only for the ossuary's `boss` section.

### 2.3 Need — have — missing

| Piece 2 needs | Today | Missing |
|---|---|---|
| 4 areas in two nights, 1 room, a gate | format, validator, kit, 7 areas as patterns | all of them; kit pieces (mirror, shutter, thorn hedge, bridge in two states, reliquary, anchor bell); area lists for lightable things, stands, wind, stopped figures; a second prop pack |
| 2 enemy kinds, stopped figures, a boss | `registerKind`, ghost AI with fade and reveal, kneel and knell in the rules | the kinds, the boss's AI and attacks, the mirror rule; models; a feel material for glass |
| The call with a body | the light, its hold on ghosts, the gauge, `setCaller` | a visible caller, lightables, stands, levels, story steps, the bust on the button |
| A playable Sera | her model; shared clips | hero kits in the rules, the swap in the scene, her pad, a story step, the save field |
| Chapter 4's story | the runner, the check, the voice of Agnes, the hooks of piece 1's ending | every sequence, line, item, entry, flag; the route for the check; the owner script |
| The other night in a mirror | the crossing can build the twin ahead (`crossing.js` `prebuild`) | the picture itself, its fallback |
| The inn night | door hot spot, music id `table_warm`, shots `table`, `inn_window` | the room (Q2), the scene, the list |
| Anchor bell twice, moon 2, rim 3, candle | steps `moon ring candle`, effects `holy.bell`, `bell.widen` | the bell, its two scenes, the third rim on the map |
| A second ending that does not throw the player out | one ending text; `leave()` goes to the chooser | endings by id; piece 1's card continuing in place |
| A chapter-4 bot and proofs | the bot's machinery (honest touch, saves per event, helps counted) | its beats; reach proofs; fixtures of a finished piece 1 flowing on |

### 2.4 Budgets today, and traps

- **World** (`tools/v2/world_check.mjs:24`): static ≤ 43,000 triangles, ≤ 32 static draws, ≤ 42 frame draws, textures ≤ +8 MB over the test route, per area. **`eshville_past` stands at 42,888 triangles and 32 draws** — nothing more fits there (HANDOFF 11-29 14:45). The ossuary uses 36,271 / 28,831.
- **Prop atlas**: 40 props fill 2,038 of 2,048 rows of the 2048² page (ENV_KIT §25.2). Every further generated prop needs a second pack: one more texture (2.8–5.6 MB on the GPU) and one more draw call in each chunk that shows both.
- **Fonts**: first screen 474.5 KB of 500 KB (`build_fonts.py --check`, run 11-29). The strings proposed in this plan need no new syllable (probed against `hahmlet`, `noto-sans-kr`, `bn-brush`); 쐐 and 괸 would.
- **App**: APK 14 is 25.0 MB of 95 MB; `assets/v2` is 18 MB. Piece 2 adds about 10–11 MB (section 8).
- **Fold**: 120 Hz, no dropped frame with 13 characters and 264,078 triangles in the bench (PERF_NOTES §9) — headroom for a second night's still picture is likely but **not measured**.
- **Trap: whole folders ship.** `tools/deploy/v2_ship.txt` lines 6, 8, 20, 21, 22 list `assets/v2/env/`, `props/`, `audio/`, `char3d/`, `portraits/` as folders. A piece-2 model dropped there is in the next APK. Default: the main session writes those five lines out as file lists before the first piece-2 asset lands (`node tools/v2/dist_boot_check.mjs` proves nothing is missing).
- **Trap: once-variants are remembered by position** (the save's `seen['key#i']`): never insert a dialogue variant before an existing once-variant (found by `plan_screens2.md`).
- **Trap: a sequence ends at an area change** (DATA_FORMAT 「바뀐 것」 00:20): what happens on the far side of a crossing is a second sequence on `area.enter`.
- **Trap: skirts.** Generated walking figures need the skirt rule of `CAST_R1_PEOPLE.md` §4 (knee-length bell, or a long coat open at the front to the calf); long gowns only on figures that float (`floats: true` binds the legs — the queen, the ghosts).
- **Trap: the weekly usage limit** cut lanes on 11-18 and 11-19 (HANDOFF). Every unit must leave the tree passing `story_check`, `world_validate` and `play_rules_test` at any moment it may be cut off.

---

## 3. The units, in the order to build

Each unit: what the player sees and does · strings · files · data and rules · proof. Korean strings below are in the tone of the existing ones and were probed against the fonts; U0 and U1 may reword, the ids and limits stand (objective ≤ 16 characters; a page ≤ 2 lines × 30; tips name buttons only as 공격 · 점프 · 구르기 · 솜씨 · 종 · 다음 적).

### U0 — SHEET: the chapter sheet and the contracts (1 lane; documents only, no browser)

- **Why first.** Section 1.4. Every other unit builds against its ids.
- **Writes.** `docs/v2/PIECE2.md` — the minute table (section 1.5, corrected), a scope list in the shape of GDD 9.2, the convent's room list with its bell marks (at most 8: bridge post, shutter north, shutter south, the prop, the reliquary) and its three room bells, the boss sheet in the shape of PLAY_API §7 (attack · wind-up → strike → recover · shape · answer), the lantern's rules, Sera's kit, the growth numbers, what stays a blank. `docs/v2/PIECE2_OWNER.md` — three minutes of Korean for the owner in the shape of `GDD_OWNER.md`, ending with the questions of section 5. One fenced JSON block **`ids`** in `PIECE2.md`: area ids, section ids and labels, spawn names, exit ids, hot spots (`id kind event`), trigger events, enemy groups, flags, items, chronicle ids, objective ids and texts, shot names, music ids, model ids. Contract paragraphs appended to `AREA_FORMAT.md` (§17: the optional lists `lightables`, `stands`, `wind`, `stilled`, `mirrors`), `DATA_FORMAT.md` (§14: hooks the story expects from the new areas; steps `caller`, `callLevel`, `playAs`) and `PLAY_API.md` (§14: events `light blown stilled stilledClear`).
- **Default ids** (so that U2–U6 can start the same day): areas `rosehill_now / _past` 「수녀원 언덕」 with sections `lane` 묘지 뒷길 · `gorge` 골짜기 다리 · `wall` 장미 담장; `convent_now / _past` 「장미 수녀원」 with sections `court` 앞뜰 · `cloister` 회랑 · `mirrors` 거울 복도 · `chapel` 예배당 · `cells` 수녀들의 방 · `stilled` 멈춘 자리 · `rest` 문 앞 · `boss` 거울 방; `inn_now` 「흑묘 여관」. Bells: `bridge_bell` (hill; `bell.hang` → `bell.ring`), `bell_cloister`, `bell_mirrors`, `bell_chapel` (`bell.ring`), `anchor_bell` (`anchor.ring`). Flags: `p2_open whip_left whip_tempered bridge_bell met_agnes lantern_left shutter_n shutter_s prop_stone prop_wood thorn_court candles_lit lantern_found sera_walked stilled_freed mirrors_lit elsebeth_knelt elsebeth_sent anchor_past anchor_now sera_joined inn_night_1`. Kinds `ghost_nun mirror_maid elsebeth`; models `agnes nun mirror_maid elsebeth elsebeth_old camilla`. End id `r2`.
- **Must not edit.** Anything under `src/`, `assets/`, `tools/` except the one new check below.
- **Proof.** New `tools/v2/piece2_sheet_check.mjs` (node, 1 second) reads the `ids` block and the live tables and prints: `ids: N new, 0 collide with AREAS / FLAGS / ITEMS / CHRONICLE / OBJECTIVES / EVENTS / prompts` · `objectives: all <= 16` · `minute rows: 12, 120-210, no fightless stretch over 5 min` · `bell marks: 5 of 8` · `every flag has a setter beat and a reader`.

### U1 — STORY4: the script and data of chapter 4 (1 lane; zone STORY)

- **Player.** Everything said and shown in words from minute 120 to 210, in both branches of the prop choice; the same rules of speech as chapter 1 (`STORY_SCRIPT.md` 덧붙임 1). The bell covers the hunter's warning to Agnes (GDD rule 6). Camilla's line is v1's, whole.
- **Strings** (samples; the lane writes all of them):
  - chapter strip `ch4: { title: '4장 — 장미 수녀원', sub: '뒤에 올 수녀에게' }`; end strip `end2: { title: '달이 두 칸 기울었다', sub: '종소리가 한 겹 더 멀리 닿는다' }`; ending `r2: { title: '블러드 녹턴', sub: '종소리가 한 겹 더 멀리 닿는다', home: '에슈빌', far: ['불탄 목장', '요새 터'], cont: '이야기는 다음 종소리로 이어집니다', hint: '화면을 누르면 이어서 한다' }`.
  - area subtitles: `rosehill_now` 「끊긴 다리와 장미 담장」, `rosehill_past` 「길 떠날 채비를 하는 밤」, `convent_now` 「가시 장미가 덮은 집」, `convent_past` 「촛불 켠 수녀원」, `inn_now` 「늦은 저녁의 식탁」. Boss plate `elsebeth: { name: '엘제베트', sub: '백작의 첫 신부' }`, second look `{ name: '시든 신부', sub: '돌려받는 세월' }`.
  - objectives: `장미 수녀원으로 간다` · `그 밤의 다리를 건넌다` · `다리 건너에 길종을 건다` · `아그네스 수녀를 만난다` · `예배당 덧문을 닫는다` · `거울 방 덧문을 받친다` · `기도초 일곱 자루를 켠다` · `아그네스의 등불을 찾는다` · `세라 — 수녀들의 방을 지난다` · `멈춘 이들을 종으로 깨운다` · `엘제베트와 맞선다` · `등불로 거울 넷을 비춘다` · `조종으로 보낸다` · `그 밤의 닻종으로 간다` · `오늘 밤의 닻종을 울린다` · `흑묘 여관에 들른다` · `종소리가 두 겹 넓어졌다`.
  - tips: `등불대에서 「솜씨」 — 가시를 걷는다` · `초 가까이에서 「솜씨」 — 초를 켠다` · `거울에는 다른 밤의 같은 자리가 비친다` · `거울 가까이에서 「솜씨」 — 등불을 비춘다` · `멈춘 이 앞에서 「종」을 짧게 — 깨운다` · `닻종 앞에서 「종」을 길게 — 닻종을 울린다` · `「솜씨」 — 세라가 어디서나 달려온다` · `세라 — 「공격」 지팡이, 「솜씨」 등불`.
  - system lines: `받쳤다 — 받침돌` · `닫았다 — 예배당 덧문` · `켰다 — 기도초` · `비췄다 — 거울` · `깨웠다 — 멈춘 이` · `세라가 함께한다 — 등불의 음이 종 조각에 옮았다` · `종소리가 불탄 목장과 요새 터까지 닿는다` · `벼렸다 — 채찍 비질리아`.
  - items: `agnes_lantern` 「아그네스의 등불」 — 「뒤에 올 수녀에게」. 백 년을 유리함에서 기다렸다. · `prayer_first` 「기도문 앞 절」 — 아그네스 수녀의 기도. 뒷줄은 아직 적히지 않았다. · choice cards 받침돌 「돌은 백 년을 버틴다」 / 받침목 「나무는 백 년을 못 버틴다」.
  - chronicle (orders 9–15; existing orders are not moved): `골짜기 다리의 길종` (blank: 「수녀원 가는 다리는 끊겼고, 건너편 종대는 비어 있다.」 → 「그 밤 — 다리 건너 빈 종대에 길종을 걸었다.」 / 「오늘 밤 — 녹슨 길종이 백 년째 걸려 있다. 끊긴 다리 너머에서 건널 수 있다.」) · `일곱 수녀` (line, 1697) · `뒤에 올 수녀에게` (blank: Agnes's lantern → Sera) · `기도초 일곱 자루` (blank: shutters → all seven lit) · `거울 방의 덧문` (blank: 받침돌 → the lantern reached the mirrors) · `시들지 않는 장미` (line, 1797: 「… 등불이 거울에 닿자 제 나이가 돌아왔다. 조종이 그녀를 보냈다.」) · `거울의 닻` (blank: 「그 밤 — 아그네스 수녀가 닻종을 한 번 쳤다.」 / 「오늘 밤 — 세라가 답했다. 장미 수녀원이 굳었다.」); kept open with `never`: `끊긴 기도`.
  - lines in voice — Agnes: 「식탁의 길손이시군요.\n카엘 씨라고 하셨습니까.」 「이 등불은 유리함에 두겠습니다.\n뒤에 올 수녀에게 남깁니다.」 · the covered warning: 「수녀님. 성에 오르시면—」 *종이 울린다. 말이 종소리에 묻힌다.* 「…방금 뭐라고 하셨습니까?\n종이 울려서 듣지 못했습니다.」 · Sera: 「선배님들의 수녀원이에요.\n백 년 동안 아무도 돌아오지 않았어요.」 「제 이름은 없는데…\n저한테 남기신 등불이네요.」 「부르면 달려갈게요. 이제 어디서든요.\n빛이 함께하기를.」 · Elsebeth (new voice: sweet, slow 해체 with 「~렴」; calls Sera 「작은 수녀」): 「거울은 거짓말을 못 해.\n보렴, 나는 아직 열여섯이야.」 「…비추지 마.\n그 얼굴은 내 것이 아니야!」 「…백 년이 이렇게 무거웠구나.」 · Camilla: 「언니. 시들지 않는 장미는\n장미가 아니야. 조화지.」 · the hunter at the knell: 「잘 가십시오.」 · Hadwin: 「…궤짝에 있었소.\n백 년 묵힌 쇠요.」 · Elise: 「종 편지 왔어요! 로테 언니가 그러는데,\n그 밤엔 예배당 덧문이 열려 있었대요.」
- **Files.** New `src/v2/data/p2_dialogs.js`, `p2_events.js`, `p2_tables.js` (the piece's people — `sister`, `elsebeth`, `camilla`, and the row that gives Agnes her own model and bust —, items, chronicle entries, objectives, flags, text; nothing of piece 2 is written into the chapter-1 files, so a `PIECE` 1 build is byte-equal in its tables); `flags` lists through `story_check --sync-flags`; `index.js`: `export const PIECE = 1`, `export function makeStory(piece)` (merges the `p2_*` tables when `piece >= 2`), `STORY = makeStory(PIECE)` — the tools call `makeStory(2)` for `--piece 2`; `run.js`: four new steps — `caller` `id | null` and `callLevel` `n` (optional api calls through `callOpt`, `run.js:140`, as `end` at `:356`), `anchor` `who` (the same), and `playAs` `id` (a step that waits for the swap's veil, built like `shop` at `:299`; without the api it goes on at once — the runner's own rule, so the story never blocks); the same four in `STEP_ARITY` (`tools/v2/story_check.mjs:97`) and in the check's fake api; the runner's state gains `caller`, `callLv`, `hero` (set by those steps; `load` gives an older save `'sera'`, 1, `'kael'` — DATA_FORMAT §10: missing keys are defaulted). Tools: `tools/v2/story_route.mjs` (`MINUTES` rows `'120-127'` … `'208-210'`, routes `A4`, `B4` that start from the end state of route A), `story_check.mjs` (`--piece 2`). Generated: `docs/v2/STORY_SCRIPT_P2.md`.
- **Must not edit.** Any existing sequence, variant or id of chapter 1; `src/v2/game/**`; areas. People of chapter 1 get their chapter-4 lines without their sets being touched: a sequence that listens to `talk` (`match: { talk: 'elise.promise' }` with a piece-2 condition) wins over the plain set (`src/v2/data/run.js:423–424`) and says a new set from `p2_dialogs.js` (the way `plan_screens2.md` opens Marta's supper). Sequences whose areas or hooks do not exist yet carry `waiting:` (DATA_FORMAT §4).
- **Data.** About 60 sequences (a `save` step at least every three game minutes, as chapter 1 after the audit), 55 dialogue sets, 8 chronicle entries, 22 flags (`world: true` for those an area is built from), 17 objectives, 8 tips, 7 shots named in `TEXT.shots`. The first sequence hangs on `talk elise.promise` or `area.enter eshville_now` with `elise_home`, so that **every finished chapter-1 save walks into it**. The last two: `ev_anchor_home` (tonight's side of the anchor: Sera answers and joins, `moon 2`, `candle 1`, `ring 2`, the chronicle entry, objective 「흑묘 여관에 들른다」, `save`) and `ev_inn_night_1` (the talk at the inn; `callLevel 3`; `end r2`; `save`).
- **Proof.** `node tools/v2/story_check.mjs --piece 2` → `OK: 0 errors, 0 warning(s)` and the lines `piece 2: N sequences (M wait for areas), routes A4 and B4 played, save -> load x3, ends with end r2` · `new Hangul: 0` (or the list for the main session). `node tools/v2/story_check.mjs --piece 1` writes a script byte-equal to today's `docs/v2/STORY_SCRIPT.md`. `node --expose-gc tools/v2/story_break.mjs --piece 2`: all passed.

### U2 — HILL: the graveyard's side gate, the hill in both nights, the inn room (1 lane; zone WORLD)

- **Player.** In the grave field the cross path now ends at an iron side gate in the east wall. Behind it a road climbs into the screen: graves thin out, roses begin. Tonight ghost nuns drift over the road (invisible until the echo), skeletons hold the bend; the road ends at a gorge — the stumps of a bridge, a fall is the pit rule; beyond it an empty bell post, and the rose-covered wall of the convent. In 1697 the same road in harvest light: the bridge stands, plague dead press on the convent gate, the post is empty until he hangs the bell. After that the rusted bell hangs there tonight and he arrives beyond the gorge. A whip ring on the near edge is the way back tonight (far side → near side, one way, like the ossuary terrace). Touch only: stick, the pill at the post (「길종 걸기」 / 「종 치기」), the bell button held to cross; keys and pad as everywhere (`confirm`, `ult`).
- **Strings.** Section labels above; hot spots 「길종 걸기」, 「종 치기」, 「채찍 걸기」, sign 「끊긴 다리」; exit labels 「수녀원 언덕」, 「장미 수녀원」, 「안개의 묘지」, 「흑묘 여관」.
- **Files.** New `src/v2/world/rosehill.js`, `src/v2/world/inn.js` (if Q2 = yes), `src/v2/env/props7.js` (code-built: the bridge whole / broken, the side gate, the rose wall dressing as a `hang` type); edits: `world/index.js` (register, `AREA_FLAGS.rosehill_* = ['bridge_bell']`, `ENEMY_KINDS` and `PROTO_KIND` + `ghost_nun mirror_maid elsebeth`, `ACTOR_MODELS` + `agnes nun camilla`), `graveyard.js` (exit `to_rosehill` + spawn `from_rosehill`, the same box in both nights, `locked: 'story:rosegate'`; the gate where the strip of `:18` meets the wall of `:42`), `beyond.js`, `folds.js` (by `world_folds.mjs`), `eshville.js` **only** the hot spot → exit `to_inn` for tonight (a box, no geometry). Notes: `AREA_FORMAT.md` change line, `ENV_KIT.md` §26.
- **Must not edit.** `src/v2/play/**`, `src/v2/game/**`, `src/v2/data/**`; any spawn, exit, section, trigger, actor, enemy, hot spot or breakable of the seven existing areas; **any geometry of `eshville_past`**.
- **Data and rules.** Start numbers: the hill 1,200 wide, 2,400 deep; `lane` z 0–900, `gorge` z 900–1,500 with the pit at least 240 deep in z (the ossuary's 200 cannot be jumped; let `reach.js` confirm), `wall` z 1,500–2,400; the post 100 behind the far edge; the ring within 330 of the far edge with `landing` on the near side. The bridge deck exists in 1697 only: give it `state` so the twin floor-plan comparison leaves it out. Enemies: tonight groups `hill_ghosts` (3 ghosts — this lane writes the existing kind `grave_ghost`, because an unknown kind falls back to the skeleton soldier in the rules; U3 switches them to `ghost_nun` once U5's kind is in the tree), `hill_bend` (2 soldiers, 1 mage), 4 bats over the gorge; 1697 `hill_corpses` (3), `gate_corpses` (5, `yard`). **The side gate in a piece-1 build**: it is drawn shut and pushing it gives the scene's own notice 「수녀원 언덕 — 지금은 열리지 않는다」 (`src/v2/game/index.js:297–301`, no listener needed). If the main session wants piece-1 builds to look exactly as before, make the gate a state: without world flag `p2_open` the wall is whole, and `area.entry` lists `from_rosehill` so the validator still floods the far side. One rest spot before the gorge. 8–10 breakables by the rules of AREA_FORMAT §15.2. The inn: one room 700 × 420 cut open at the front, a long table, a hearth (fire anchor), benches (`sit` pose), spawn `door`, exit `to_eshville` (→ spawn `inn`), music `table_warm`.
- **Proof.** `node tools/v2/world_validate.mjs` ALL OK (all states of `rosehill_*`, `graveyard_*`, `inn_now`) · `world_verify_node.mjs` ALL OK with `graveyard_now` ≤ 11 % and `graveyard_past` ≤ 14 % hidden cells (no worse), the new areas < 3 %, drop-in list empty, `hop_check` OK · `world_fence_node`, `world_stairs_node`, `world_folds --check` · `world_check.mjs` on both devices: the bot walks into every exit in states base and `bridge_bell`; budgets printed and held · `chapter_reach.mjs` + 3 proofs: `tonight the far side of the gorge is reached only through bridge_bell` · `in 1697 the post is reached over the bridge` · `the side gate is shut in both nights without p2_open` · the chapter-1 bot stretch `ev_gate_now → ev_hung_now` and `ev_carve_a → ev_edmund_grave`: helps 0 (the graveyard changed).

### U3 — CONVENT: dungeon ② in both nights (1 lane; zone WORLD; after U2 — same files)

- **Player.** Eight rooms, both nights from one layout. 1697: whitewash and candlelight, pews, a cloister garden with a well, sisters packing; shutters with bell marks beside the chapel's far windows; the mirror room's tall shutters and, beside them, a stone block and a wooden one; the glass reliquary on the chapel's side altar; the anchor bell in its frame in the apse of the mirror room. Tonight: thorn roses through every wall, a blood-thorn hedge across the court, mirrors on the far wall of the corridor and four in the last room, cold light; the same shutters hang open or have fallen shut; seven red figures in the hall before the rest. Three room bells to cross inside (GDD 9.2: 「안의 종 3개」).
- **Strings.** Section labels of U0; hot spots 「덧문 닫기」, 「덧문 받치기」, 「유리함」, 「촛불」 (rest), 「닻종」, 「종 치기」.
- **Files.** New `src/v2/world/convent.js`; `src/v2/env/props7.js` (+ `mirror` — frame and glass quad with its own UV cell; `shutter` open / shut / propped; `priedieu`, `pew`, `cot`, `reliquary`, `thornhedge`, `anchorbell`, `lampstand`); `world/index.js` (register; `AREA_FLAGS`; `finishArea` gives every area the new lists as `[]`; `validateArea`: every lightable, stand and stopped figure stands on reachable ground, a stand has a lightable within 260, mirrors only on walls that face the camera, a wind box lies inside one section), `reach.js` (a thorn hedge and a stopped group shut the way until their flag); tools `world_verify_node.mjs` (`STRICT` + `'convent'`; the hall test for the convent's `boss`), `world_check.mjs` (the flagged states to walk).
- **Data.** Area lists (contract of U0):

```js
lightables: [{ id: 'c1', kind: 'candle' | 'mirror' | 'thorn', x, z, y, r, group, lit: false }],   // what the lantern's light acts on
stands:     [{ id: 'stand_court', x, z, r: 120 }],                                                // lantern stands: the call is free here
wind:       [{ id: 'draught_n', x0, x1, z0, z1, period: 6, gust: 1.2, when: '!shutter_n' }],      // tonight's gusts, decided by that night's shutters
stilled:    [{ id: 's1', x, z, face: [dx, dz], group: 'hall', freed: false }],                    // that night's sisters, red and still
mirrors:    [{ id: 'm1', x, z, y, w, h, shows: 'twin' | 'face' }],                                // the glass and what it shows (U11)
```

  (`mirrors` are the glasses and what they show; a glass the lantern can light also has a `lightables` row of kind `mirror` with the same id.)
  States — `convent_past`: `shutter_n`, `shutter_s`, `prop_stone`, `prop_wood`, `lantern_left`, `anchor_past`; `convent_now`: the same four deeds as their consequences (wind zones; the mirror room's shutters open with `prop_stone`, fallen shut over a heap of rot with `prop_wood`), `thorn_court`, `candles_lit` (the reliquary stands open), `lantern_found`, `stilled_freed`, `elsebeth_sent`, `anchor_now`. With `prop_wood` and no `prop_stone` the door of the last room is `locked: 'prop_stone'` and says why (the pattern of AREA_FORMAT §14.4). The last room: flat, 1,000 × 700, piers 14 deep, nothing to stand behind, the four mirrors on the far wall and the two far piers, the anchor bell behind a low rail in the apse.
- **Must not edit.** As U2. Budgets: each night ≤ 43,000 static triangles, ≤ 32 static draws; one prop pack only (code-built pieces) — the generated dressing is U11. At its end this lane (1) switches the ghosts of the hill and the convent to `ghost_nun` if U5's kind is in the tree, and (2) writes the request file for U11b's eight props (`/tmp/claude-0/v2/convent/gen_requests.json`: thick, simple forms, as THINGS asked), so that the main session has them ready two rounds later.
- **Proof.** `world_validate` ALL OK for every state (print the count per area) · `world_verify_node`: fight floor 0 hidden cells, 0 within 60 of a crossing bell, other sections < 3 %; hall test `trap pieces 0`, `orbit >= 70 %` · stairs, fence, folds · `world_check` budgets and the exit bot through base, `prop_stone`, `prop_wood`, `thorn_court + candles_lit + stilled_freed` · `world_spot_test.mjs`: crossings at the three room bells moved ≤ 30 px.

### U4 — CAST2: models, busts, clips (1 lane; zone CAST; may start with U0)

- **Player sees.** Agnes — a calm woman of forty, the convent's habit open at the front to the calf, a lantern at her belt; the sisters — one body, six tints of scapular and veil; Elsebeth — a pale lady who seems sixteen, rose crown on a black lace veil, crimson gown with a train (she glides: `floats`), a thorn whip and a gold cup; her true age — the same gown in rags, white hair, a face like cracked porcelain; Camilla — the count's "daughter" at a window, dark red, one white hair; the mirror maid — a slight figure in silvered livery with a blank mirror for a face. All in the look of `ART_PILOT.md` / `CAST_R1_PEOPLE.md` (same reference picture, same service settings). No brand, game or company name in any prompt.
- **Files.** `assets/v2/char3d/{agnes,nun,mirror_maid,elsebeth,elsebeth_old,camilla}.glb`, `nun_cloth.webp` (tint mask), hand props `w_thorn_whip.glb`, `w_gold_cup.glb`, `w_lantern_staff.glb` (only if U10 runs); `assets/v2/portraits/{agnes,elsebeth,elsebeth_old,camilla,kael}.webp` + one mood each for Sera and Agnes; hand-written clips where the library has none: `pray` (hands together), `bell_pull` (both named as missing in `CAST_R1_PEOPLE.md` §0), `curtsey`; bought with the rigs: a waltz turn, a lash, raising a cup. `tools/higgsfield/manifest_cast2.json`, `docs/v2/CAST_R2.md`.
- **Stand-ins from minute one** so nobody waits: byte-copies under the final names (`nun.glb` = `villager_f.glb`, `agnes.glb` = `villager_f.glb`, `mirror_maid.glb` = `grave_ghost.glb`, `elsebeth.glb` = `banshee_queen.glb`); the check prints which ids are still copies.
- **Must not edit.** Any existing model or bust; `src/**` (report the ids for `ACTOR_MODELS` / `KINDS`).
- **Proof.** `node tools/v2/castenemy_check.mjs` and `char3d_built_check.mjs` pass for every new file (pose samples per clip, no NaN, weight sums, bone names) · a line-up at the camera of `docs/v2/img/cast_people_lineup.webp` · game-camera stills on `fold_open`: figure ≥ 11 % of the screen height, `look_read` aims (lit / around ≥ 1.6, edge ≥ 1.15) in `convent_now` and `convent_past` · manifest total under the cap (section 8) · `placeholders left: 0`.

### U5 — LANTERN: the lantern's rules, two enemy kinds, the stopped (1 lane; zone PLAY)

- **Player.** At a lantern stand in the court he presses 「솜씨」: Sera's light goes to the thorn hedge and the thorns shrink away — no gauge is used there. In the chapel the light catches the candles it covers; a gust puts out the ones in its lane unless a light stands over them. Ghost nuns sob unseen until the echo or the light shows them; in the light they are held and can be struck. A mirror maid, hurt, runs into a dark mirror and leaps out of another — unless that mirror is lit. Stopped figures: his whip passes through, a small notice says they are not struck; a short ring of the bell wakes those within its reach, one by one.
- **Files.** `src/v2/play/sim.js` (`_call`, `_lights`, `_echo`, the stand test in `_tools`), new `src/v2/play/lightables.js` (state and collision of candles, thorns, mirrors, wind, stopped figures — the way `breakables.js` keeps its own), `enemies.js` (`registerKind('ghost_nun' …)`, `registerKind('mirror_maid' …, ai)`), `tune.js` (`callLevels`, `standCd`), `index.js` exports; `tools/v2/play_rules_test.mjs`, `play_view.html` demos, `play_bot.mjs`. Note: `PLAY_API.md` §14.
- **Rules.** `W.lightables / stands / wind / stilled` come from the area. `_call`: every unlit lightable whose centre lies in the light → `lit`, event `light (id, kind)`; a thorn's collision box is switched off; a mirror also calls the boss kind's `onMirror`. Within a stand's `r`: no resonance cell, cooldown `standCd` 2 s, the light is put on the nearest unlit lightable within `callAim` (260), else as today. `callLevel` 1 / 2 / 3 → radius 190 / 220 / 250, stay 5 / 6 / 7 s, rest 6 / 5.5 / 5 s (first guesses for the Fold). Wind: a zone blows for `gust` s every `period`; candles in it go out (event `blown`) unless inside a live light. Stopped figures: solid, radius 20, never locked on, never hurt; `_echo` frees those within `echoR` (260) 0.25 s apart, nearest first (event `stilled`), the last of a group raises `stilledClear (group)`. `ghost_nun`: the ghost AI, 38 health, slower and tougher than the grave ghost, one swoop. `mirror_maid`: melee, 60 health, a fan cut and a lunge; below half health one mirror step (0.5 s untouchable, out of another dark mirror 1.2 s later behind a floor mark); a lit mirror refuses her: 1.4 s stagger; no mirror near: plain melee. Lit and freed states are the scene's to remember (U7); the rules read them from `W` at `new Sim`.
- **Must not edit / change.** The hunter's moves and numbers, the six kinds, the queen; `src/v2/game/**`. On a stage without the new lists the rules must be bit-equal: the hash of 5 seeds × 6,000 ticks (MAGIC's proof) stays.
- **Proof.** `node tools/v2/play_rules_test.mjs` → at least 200 passed, 0 failed, with lines: `stand: call free and aimed at the nearest unlit` · `levels: 190 / 220 / 250` · `candle: lit, blown in the gust, kept under a light` · `thorn: box off after the light, never by blows` · `stilled: freed by the echo only; 7 of 7 -> stilledClear` · `ghost nun held for the whole light` · `maid: step refused by a lit mirror` · `rules unchanged: 5 seeds x 6000 ticks hash equal`. `node tools/v2/play_alloc.mjs`: a tick with 7 candles, 2 wind zones and 7 stopped figures makes no more garbage than today + 64 B.

### U6 — BRIDE: the boss Elsebeth (1 lane; zone PLAY; after U5)

- **Player.** A lady glides between four mirrors. While a mirror is dark she is young: her health cannot be brought under a half, and stepping into the glass she is gone for a breath. He fills the gauge with the whip, calls Sera's light onto a mirror (the shutters stand open because of the stone he set a hundred years ago): the glass shows an old woman, she reels, he strikes. Four mirrors lit: her gown is rags, her hair white, she pulls the room toward her and dances a last, faster waltz. At the end she kneels; a long ring of the bell sends her. Every attack is marked on the floor before it strikes (the queen's rules): a line of thorns to jump or step out of, blooms under his feet, the marks of her waltz steps, the ring of her pull.
- **Strings.** Boss bar sub-lines: 「가시 채찍」 「핏빛 장미」 「피의 왈츠」 「거울 걸음」 「세월 흡수」 「마지막 왈츠」; kneeling 「종을 길게 울려라」 (exists); the refusal 「거울이 어두운 동안 그녀는 시들지 않는다」.
- **Files.** `src/v2/play/enemies.js` (`KINDS.elsebeth`, `AI.elsebeth`, attacks through `attackDef`), `sim.js` only where the mirror rule needs it (`bossState()` gains `mirrors: [lit, total]`), `play_bot.mjs` (`brideBot`), tests, `play_view.html` demos. Kneel, the 12-second rise and the knell are the shared rule (`enemies.js:160–166` inside `AI.boss`, `sim.js:451` `knell`) — lift them into a helper both bosses call, without changing the queen's numbers.
- **Must not edit.** `src/v2/game/**`, `src/v2/world/**`; the queen's attacks and numbers (`KINDS.banshee_queen`, `Q_*`); the six kinds; the hunter's moves.
- **Rules (start values).** Health 1,000. Act 1 — `LASH` (0.6 → 0.2 → 0.6; a box 320 long), `BLOOM` (three circles r 60, strike after 0.8), `WALTZ` (three steps: mark 0.45 → circle r 120; after the third a curtsey of 0.6 s = the opening), `STEP` (into a dark mirror, out of another); health is clamped at 50 % while a mirror is dark, with a pale flash and the refusal once. A mirror lit while she is within 300 or inside it: stagger 2.6 s. Act 2 when all four are lit — `DRAIN` (pull 1.6 s, burst r 150, then 0.9 s open), `LASTWALTZ` (five steps), five blooms. Kneel at 4 %. Lit mirrors stay lit through a fall (nothing can be spoiled); her health starts again at the act's top.
- **Proof.** `play_rules_test`: `elsebeth: brideBot wins 5 of 5 seeds in 60-95 s` · `naiveBot (never lights a mirror) cannot bring her under 50 % in 120 s, 5 of 5` · `kneel -> knell sends her; left alone 12 s she rises at 15 %` · `a fall: mirrors stay, health back to the act's top` · `queen: bossBot 40-47 s as before`. `play_motion_check` for her clips.

### U7 — CHAPTER4: the chapter in the game (2 lanes; zone ENGINE)

- **Player.** Lane A: from a finished chapter-1 save he can walk to the hill, cross, hang the bell, meet Agnes, do the three deeds, come back, and play the front half up to the door of the last room — with saves, falls and loads anywhere. Sera is **seen**: when called she runs in from the nearest door, lifts the lantern, stays while the light stands and leaves. Lane B: the boss, the two rings of the anchor bell, the joining, the ending card of this piece — and chapter 1's card no longer sends him to the chooser.
- **Files.** `src/v2/game/area.js` (hands the new lists to the rules; boxes for thorns and stopped figures), new `src/v2/game/lights.js` (the dynamic layer, modelled on `breakables.js`: living flames on lit candles, the glow of a lit mirror, hedges that shrink, stopped figures as actors with a red tint and the `pray` pose; remembers `lit` and `freed` per area in `scene.nights`), `people.js` (the caller's figure), `storyhost.js` (api `caller`, `callLevel`, `anchor`; after every new Sim the caller and level are handed to the rules like the draughts at `:146`; `MUSIC` + `hill_* convent_* boss_bride inn_night`; `SHOTS` + seven), `chapter.js` (lane B: a second, small memory `ch.boss = { id, hp, cur }` for a boss without a flight; **the queen's paths are not touched**; `end(id)` takes its card from `TEXT.endings[id]`; with `PIECE` 2 the card of `r1` closes into play — book, then the hunter free at the bell with objective `to_convent` — instead of `_leave()`; `ch.cards = { r1, r2 }`, an old save's `card: true` reads as `r1`), `index.js` (tags `CHAPTER4`: the event names `play.light`, `play.blown`, `play.stilled`; models taken by `_take`). Notes: `ENGINE_API.md` §14.
- **Must not edit.** `src/v2/play/**`, `src/v2/world/**`, `src/v2/data/**` (requests go to `/tmp/claude-0/v2/requests.md`), `src/v2/game/magic.js` (U8's), `crossing.js` except a call.
- **Save** (additive, `v` stays 1): `nights[area].lit`, `.freed`; `ch.boss`, `ch.cards`; story state `caller`, `callLv` (absent = `'sera'`, 1). A candle lit in a wind lane is not saved as lit.
- **Proof.** A — new plan in `tools/v2/game_story.mjs`: `--plan p2_first10 --save tools/v2/fixtures/saves_apk14/084_ev_ending_home.json` → `beats run N, beats not run 0, page errors 0` by real touch; `--plan p2_saves`: a save with 4 of 7 candles, a save beyond the gorge tonight, a save in 1697's chapel → each loads to the same picture (lit count, position, objective); `node tools/v2/game_spots.mjs --areas rosehill_now,rosehill_past,convent_now,convent_past,inn_now` inside the budgets; `cross_edge.mjs` at the convent's room bells. B — new `tools/v2/chapter4_states.mjs`, at least 20 scripted checks: a load in act 1 with two mirrors lit, a fall in each act, leaving the room, the wood state locks the door and says why, the kneel left alone, a save after the knell, the anchor rung in one night only then a load, the card of `r2` reloaded, the card of `r1` continuing in place; `chapter_states.mjs` (the queen) 28 of 28 as before; old saves 12 ok, 0 helped, 0 failed.

### U8 — MAGIC2: the chapter's effects and sounds (1 lane; zones FX and FEEL + `src/v2/game/magic.js`)

- **Player sees and hears**, in the language of `FX.md` §16 (silver = the echo, gold = a bell that answers, cold blue-white = the dead, amber = Sera) with two new colours: **rose crimson** for Elsebeth and a **dull standing red** for the count's hold — neither may be the danger colour of FX §7 rule 4. Moments: the lantern catching a candle; a gust and a candle going out; thorns burning back in amber, ash upward; an amber beam from lantern to glass, the glass turning from her young reflection to plain silver; her true face; lash, bloom, waltz marks, mirror step, pull and burst, the change of her look; the red haze on the stopped and its release (red drains to silver, the figure leaves upward — family of the small knell); the anchor's toll in 1697 (warm, pitch 0.84) and tonight (gold ring through the hall, then `bell.widen`); Sera's note crossing from her lantern to the shard; the ghost nun's sob; the maid's step.
- **Files.** `src/v2/fx/presets.js` and `src/v2/feel/table.js` — new entries **at the end only** (MAGIC's rule), `fxbridge.js`, `sound.js` (`SYN` only if a layer is missing), `src/v2/game/magic.js`, `tools/v2/audio/build_feel_audio.py` + up to 6 new formula-made samples in `assets/v2/audio/` (glass ring, glass crack, shutter thump, gust, candle catch, thorn rustle), tools `magic_look.mjs`, `magic_cost.mjs`. Notes: `FX.md` §17, `SOUND_FEEL.md` §19.
- **Must not edit.** Any preset or table entry above the new block; `src/v2/game/index.js` (hooks are asked of U7).
- **Proof.** `node tools/v2/magic_look.mjs` — a sheet per moment with the rules' radius drawn over it, and the table of FX §16.4 for the new moments (overdraw ≤ 3.6 screens, flash ≤ 0.2) · `magic_cost.mjs` with a convent fight: world rings alive ≤ 8, particle ring ≤ 85 % · `fx_sound_link.mjs` passes · `fx_check.mjs --quick` page errors 0 · loudness of every new sound within 6 dB of a hit of strength M (MAGIC-VERIFY found the echo 8–10 dB too quiet).

### U9 — SCREENS3: map, letters, the caller's bust, the inn's list, the second card (1 lane; zone UI + the screens' tables; needs SCREENS2 in the tree)

- **Player.** Pause → 「지도」: after the anchor bell a third rim; 「수녀원 언덕」 and 「장미 수녀원」 are places he can stand in; the hill's bell appears as an empty post, then as 「다리 건너 길종」 with 「내가 건 종」, and takes part in bell-to-bell travel in the same night; 「불탄 목장」 and 「요새 터」 stand dim in the new rim. The skill button, whenever a press would call, shows the lantern and a small round bust of Sera at its upper right with one to three pips; no new touch target. At the inn the shop screen has a second page 「여관의 밤」 listing the talks seen, to read again. The ending card of `r2`. Keys and pad: as `plan_screens2.md` (up / down, confirm twice, left / right for pages, cancel).
- **Strings.** `MAP` places `rosehill` 「수녀원 언덕」, `ranch` 「불탄 목장」, `fort` 「요새 터」; bell 「다리 건너 길종」; letters 「다리 건너 종대」 — 「다리 건너 종대가 그 밤엔 비어 있었다.」 and 「예배당 덧문」 — 「그 밤엔 예배당 덧문이 열려 있었다.」; caller label 「세라」; inn page 「여관의 밤」, empty 「아직 들은 이야기가 없다」.
- **Files.** `src/v2/ui/pad.js`, `hud.js`, `mapview.js`, `endcard.js`, `screens.js`, `icons.js` (`lantern`); `src/v2/data/map.js` (`rings` + a third value, `areas`, `places`, `bells`, `LETTERS`), `text.js` (`screens`), `shop.js` (the inn's page). The first tempering is a story sequence of U1 (a deed at the forge, not a good).
- **Must not edit.** The three existing screens' layout by a pixel; `src/v2/game/index.js`.
- **Proof.** `node tools/v2/screens_check.mjs --devices fold_open,phone2` with new parts: `map: three rims on a save after ev_anchor_home; the hill's bell a post, then awake and mine; travel among three bells in one night; never into the convent` · `pad: the bust lies inside the skill button's 56 px target; 600 frames make no garbage` · `ending: the card of r2, a reload on it` · `inn: the page lists one talk after inn_night_1`.

### U10 — SERA: the first test of direct play (2 lanes; lane a zone PLAY, lane b zones ENGINE + UI; built late, cut first)

- **Player.** In the chapel, when the reliquary has opened, the picture dims for 0.4 s and he plays Sera through her seniors' cells (5–7 minutes): the stick, jump and roll as always; 「공격」 = three blows of her staff, the third a wide arc of light, shorter than the whip; 「솜씨」 = her lantern at her own feet (a dome of the call's radius for 5 s, 4 s rest, no gauge) — ghost nuns inside are held and can be struck, candles inside catch; 「종」 is not on her pad. A fall puts her back at the cell door. At the hall of the stopped the hunter arrives, the picture dims, and the player is the hunter again. In the boss fight at 15 % health Elsebeth binds the hunter in a ring of thorns (held, not hurt): the player is Sera until her light has stood on Elsebeth twice; then the hunter is free for the knell. Keys and pad: the same actions; `ult` shows once 「세라에게는 종 조각이 없다」.
- **Strings.** Banner 「세라 — 수녀들의 방」; back 「카엘 — 거울 방」; tip 「세라 — 「공격」 지팡이, 「솜씨」 등불」; pad labels 「지팡이」 「등불」.
- **Files.** a) new `src/v2/play/heroes.js` (`HEROES = { kael: { moves: MOVES, combo: COMBO, tools: { hook, call, bell, charge } }, sera: { moves: SERA_MOVES, tools: { lantern } } }`), `moves.js` (+ `SERA_MOVES`; the existing table untouched), `sim.js` (takes `opts.hero`, default `'kael'`; every existing path identical for him), `motion.js` (clip names by kit), tests. b) `src/v2/game/index.js` (`HERO_MODEL` → `this.heroId`; the whip is made and drawn for the hunter only; `playAs(id)` = a new Sim with that kit on the same spot behind a 0.4 s veil), `storyhost.js` (step `playAs`), `src/v2/ui/pad.js`, `icons.js`; story state `hero` in the save.
- **Must not edit.** The existing `MOVES` / `COMBO` tables and `TUNE` numbers; `src/v2/whip/**`; `src/v2/world/**`; `src/v2/data/**` beyond what U1 left waiting for the `playAs` hook; lane a does not touch `src/v2/game/**`, lane b does not touch `src/v2/play/**`.
- **Stop rule** (GDD §6.1, §11 risk 5). If after lane a the hunter's hash of 5 seeds × 6,000 ticks differs, or the kit needs more than `heroes.js`, `moves.js` and three hooks in `sim.js`, stop and report: the piece ships with calling only; the cells become a room he walks with Sera at stands.
- **Proof.** `play_rules_test`: `sera: three blows, the arc, the lantern at her feet, no bell, no hook, no charge; roll untouchable as his` · `kael unchanged: hash equal`. New `tools/v2/sera_play.mjs` (browser, both devices, touch): `swap in <= 0.6 s, no frame without a hero` · `her pad: four buttons, each 56 px, the bell gone` · `the cells finished by the bot in N s, helps 0` · `save -> load in the middle: Sera at the cell door` · `the whip is not drawn for her and is back for him` · `GL bytes equal after 5 swaps`.

### U11 — MIRRORS ‖ DRESS: the look (2 lanes that can run side by side: a zone ENGINE, b zone WORLD)

- **a) MIRRORS — player.** In the corridor each mirror holds a still, slightly breathing picture of the same stretch in the other night — candles where it is dark tonight, an open door where his own is walled by thorns. In the last room the four mirrors hold Elsebeth's young face until lit. **Built first, in 20 minutes, the fallback**: a picture painted in code from the twin area's data (its fog colour, the arch of the door open or shut, dots where it has lights) — the puzzle must be solvable with this alone. Then the real one: once per area build, for at most four mirrors of the section, build the twin's static meshes (the crossing's own `prebuild`), draw one frame from the section's camera mirrored at the glass into a 256² (low) or 384² texture, free the twin; the glass quad samples it under a vignette and a slow sheen (shader only). Redone when a flag of the twin changes; on a lost context redrawn or the fallback.
  - **Files.** New `src/v2/game/mirrors.js`; hooks in `index.js` tagged `MIRROR`. **Must not edit:** `crossing.js` beyond calling its builder, `glr.js`'s shader, anything under `src/v2/world/` or `src/v2/play/`; no per-frame second render of a world. **Proof.** New `tools/v2/mirror_check.mjs`: `pictures made N (<= 4)` · `added to the area load: p50 / p95 ms over 5 loads (limit 400 ms here)` · `texture bytes <= 2.4 MB` · `per frame: 0 extra draw calls` · `context lost -> restored or fallback` · `5 x enter / leave: GL bytes equal`; a sheet of the corridor in both nights. The Fold's own cost is measured on the owner build (not provable headless).
- **b) DRESS — player.** The convent reads as a house: a saint's statue in the court, rose arbours, carved pews — generated things where code-built ones read as boxes; walls with wear in both nights; the hunter readable everywhere.
  - **Files.** `src/v2/env/baked.js` (more than one pack: `ensureProps(url)` per pack, a second atlas name), `tools/v2/world_props_bake.mjs` (`--pack p2`; the default bake must reproduce pack 1 byte for byte), `assets/v2/props/props2.bin`, `props2_atlas.webp`, placements in `rosehill.js`, `convent.js`. **Must not edit:** pack 1 (`props.bin`, `props_atlas.webp` stay byte-equal), any collision that the reach flood or the story's marks stand on (a prop with a footprint obeys the drop-in rule and stays 20 px from every enemy start), `eshville_*`. **Proof.** `world_check` budgets (a chunk showing both packs pays one draw: still ≤ 32 / 42) · `look_read.mjs` and `look_edge.mjs` for the four areas: lit / around median ≥ 1.6, edge ≥ 1.15, empty pixels 0 at the story shots · `world_dropin`, `hop_check`, `world_verify_node` ALL OK.

### U12 — AUDIT4 → FIX4 → CUTS4 (3 lanes, one after the other)

- **AUDIT4** (reads the game, owns the bot): `tools/v2/chapter_audit.mjs --chapter 4` with a new beat file `tools/v2/chapter4_beats.mjs`; from `084_ev_ending_home.json` and from a clean save through chapter 1; honest touch; the table of beats, helps, lost ways, falls, the longest stretch without a save (≤ 3 game minutes), both branches of the prop choice (`--wood 1`). Prints `chapter 4 reached=true rows=N helps=0 page-errors=0` or the list of blockers.
- **FIX4**: the blockers, by zone.
- **CUTS4** (zone STORY + `storyhost.js` `SHOTS`): every camera step and every scene with people seen on both devices — `node tools/v2/chapter_cuts.mjs --saves <bot saves> --out <dir> --chains tools/v2/story4_chains.mjs` → per person `frame >= 0.98`, `seen >= 0.75`, at least 46 px, no head under the dialogue box, no pad or pill while the story holds him: `WEAK 0`; one owner sheet per device.

---

## 4. What must not change

- **Saves of older releases.** `localStorage['bn.v2.save']`, `v: 1`; every new field is optional and read with a default. The twelve fixtures of the chain (`apk11:074 … apk14:082`) load and go on; a finished chapter-1 save (`…084_ev_ending_home.json`) must reach the first beat of chapter 4 without help. No id of a sequence, flag, item, chronicle entry, objective, dialogue set, spawn, exit, section or hot spot is renamed; no dialogue variant is inserted before an existing once-variant; no existing `order` in `CHRONICLE` moves.
- **The story's events and their order.** `story_check --piece 1` reproduces today's `docs/v2/STORY_SCRIPT.md` byte for byte. `ev_ending` / `ev_ending_home` keep their steps; only what the scene does with `end r1` changes, and only with `PIECE` 2. Elise is not lost a second time; the dead of 1697 are not saved; nothing done in 1697 can be undone or done wrong for good (GDD 2.4 rules 5, 6, 9); the boss is sent tonight.
- **Rules the tests pin.** `play_rules_test` (170 lines today) and the 5 × 6,000-tick hash; `whip_check`, `whip_press`, `whip_many`, `whip_feel`; `chapter_states` (28); `world_stairs_node` (rise ≤ 18, tread > 14); the hidden-hero limits of `world_verify_node` (`LIMIT_AREA`, the fight floor at 0); the hall's trap and orbit test; the breakables' placement rules; the drop-in rule; the effect language and "new entries at the end" in `presets.js` and `table.js`.
- **Budgets.** Per area: 43,000 static triangles, 32 static draws, 42 frame draws, +8 MB textures. `eshville_past`: nothing added. First-screen fonts ≤ 500 KB. APK ≤ 95 MB. The HUD makes no object, array, string or closure per frame (UI_API §7); frame garbage of the scene does not rise (ENGINE_API §7); effect numbers stay inside FX §8 and §16.4.
- **The owner's decisions.** Slanted follow camera, five buttons, no aiming, landscape, the glass interface; one ending line of design per piece: an anchor bell, a wider circle.
- **Not ours.** The 2D game; `src/core/`; `tools/deploy/`, `tools/v2/release/`, the font files, `src/scenes/reg_v2.js`, `docs/HANDOFF.md` (main session).

---

## 5. Risks, and questions for the owner

### Risks

| # | Risk | What this plan does |
|---|---|---|
| 1 | The design is seven lines; the owner may want it otherwise after it is built | U0 first, with a three-minute Korean summary and the questions below; U2–U6 build only what any answer keeps (places, kinds, the lantern) |
| 2 | A picture of the other night costs load time and memory on the Fold | still pictures, at most four, made at area build; a code-painted fallback built first; the Fold measured on the first owner build |
| 3 | A second hero in rules written for one (`sim.js` 1,053 lines, the whip wired through the scene) | U10 is last, has a stop rule, and the hunter's hash proves he did not move |
| 4 | The prop atlas is full | code-built pieces in U3; the second pack only in U11b, with the draw budget checked |
| 5 | Generated models: the service invents backs and long skirts | the skirt rule; floating figures for gowns; stand-ins by copy so no lane waits; Elsebeth's second look decided by eye (Q4) |
| 6 | New syllables against the 500 KB font budget | the proposed strings need none; `story_check` prints new Hangul; reword first |
| 7 | The graveyard already hides the hero in up to 9.7 % of its cells tonight and 12.6 % in 1697 (limits 11 / 14, AREA_FORMAT §14.2) | the side gate is a low iron gate in an existing wall; `world_verify_node` must print no worse |
| 8 | `chapter.js` was written around the queen | her paths are not touched; `chapter_states` 28 of 28 is a proof of U7 |
| 9 | The bot's beats are per chapter: a second chapter costs a lane | U12 budgets it; the first owner build is checked by the short plans of U7 |
| 10 | Whole asset folders ship; unfinished art in a piece-1 fix APK | the main session writes the ship list out before U4 delivers (section 2.4) |
| 11 | The weekly usage limit cuts lanes | every unit keeps the tree green at any cut; the `PIECE` switch keeps releases whole |
| 12 | 90 minutes of new play with one new verb family may feel like chapter 1 again | the lantern's three verbs, the mirrors and Sera's stretch are the new feel; if U10 is cut, the cells become a lantern-stand room so the pacing holds |

### Questions for the owner (plain words; each with the default the lanes build if there is no answer)

1. **세라를 직접 움직이는 대목을 이번 조각에 넣을까요?** (수녀들의 방 6분쯤 + 엘제베트 싸움의 마지막) — *Default: yes, as the GDD says, but built last; if it does not fit, the piece ships with calling only.*
2. **「여관의 밤」을 어디서 볼까요?** ㉠ 흑묘 여관 안에 작은 방을 하나 새로 짓는다 ㉡ 여관 창가 그림 위에서 대화만 — *Default: ㉠. Every later piece uses the table.*
3. **거울에 비치는 "다른 밤"을 어떻게 보일까요?** ㉠ 방에 들어설 때 찍어 둔 정지 그림 ㉡ 문이 열렸는지만 알려 주는 단순한 그림 ㉢ 실제로 움직이는 화면 — *Default: ㉠, with ㉡ underneath if the Fold slows. ㉢ is not planned.*
4. **엘제베트의 늙은 얼굴은** ㉠ 따로 만든 둘째 모델 (생성 약 35 크레딧 더) ㉡ 같은 모델에 색과 금 간 무늬만 — *Default: ㉠; ㉡ if the two models do not look like one person.*
5. **카밀라를 이번에 입체 인물로 만들까요?** (창가에 한 번 서서 한 줄을 말합니다. 뒤 조각에서도 나옵니다) — *Default: yes.*
6. **오늘 밤의 수녀원에 산 사람이 있습니까?** — *Default: no. Elsebeth, Camilla at the window, and the red, still figures of that night's sisters. Elise is not taken again.*
7. **채찍의 첫 「백 년 벼림」을 이 조각 첫머리에 넣을까요?** (하드윈이 이미 "다음에 맡기시오"라고 했습니다) — *Default: yes; the whip hits 15 % harder.*
8. **부를 사람을 고르는 둥근 판**은 사냥꾼이 둘이 되는 조각 4에서 만들어도 될까요? — *Default: yes.*
9. **1697년 수녀원의 계절**은 마을과 같은 수확철로 할까요 (구상에는 겨울이라는 말도 있습니다)? — *Default: harvest.*
10. **중간판을 두 번 폴드에 올려 볼까요?** ① 언덕과 그 밤의 수녀원, 오늘 밤 수녀원의 보스 문 앞까지 ② 보스와 맺음, 여관의 밤까지 (세라 직접 뛰기 · 거울의 진짜 그림은 그다음) — *Default: yes, two builds before the whole (after rounds 5 and 8 of section 9).*
11. **음악**은 지금 게임의 녹음곡에서 고릅니다: 수녀원 오늘 밤 = 「피의 예배당」 곡, 그 밤 = 이야기 곡, 엘제베트 = 둘째 보스 곡 (백작의 곡은 백작을 위해 아낍니다) — *Default: as written; no new recording.*
12. **1장 끝의 맺음 카드**: 조각 2가 들어오면 "처음으로 돌아갑니다" 대신 그 자리에서 이어 하게 할까요? — *Default: yes.*

Already asked by the main session and still open (they touch this piece too): shop prices and goods, double press or hold, the new masonry.

---

## 6. If the time box runs short — what to leave out first, and what a second round does

In this order (the GDD's own order of line 407 is inside it):

1. **Sera's own stretch in the cells** (U10 lane b's story part); then **her stretch in the boss fight**; then all of U10. The cells stay as a room with two lantern stands.
2. **The real mirror pictures** (U11a beyond its fallback).
3. **Generated dressing and the second prop pack** (U11b) — the convent ships code-built.
4. **Elsebeth's second model** → one model, a colder tint and a code-drawn crack mask.
5. **Camilla in 3D** → her bust and her line from a dark window.
6. **The inn room** → the talk over the shot `inn_window`.
7. **The first tempering.**
8. **Rooms 8 → 6**: `cells` (already empty of its stretch) and `rest` fold into `stilled`.
9. **The hill's first section** (`lane`): the side gate opens straight onto the gorge.

Never left out: the anchor bell rung in both nights, Sera joining, the weakness made in 1697, the second road bell hung by the player, a finished chapter-1 save walking on, the release chain green.

A **second round** takes the cut things back in the reverse order of their worth to the owner: Sera's stretch first (it is the GDD's test for all six hunters), the mirror pictures, the inn room, then dressing.

---

## 7. Checks that should join the release chain (`tools/v2/release/pre_chain.sh` — lines for the main session)

Run with `PIECE` 2 once piece 2 is to be released; until then only the first four (they are true for piece 1 too).

| Step | Line | Must print |
|---|---|---|
| world | (the existing `validate`, `verify_node`, `fence_node`, `world_check` cover the new areas by themselves) | ALL OK; budgets |
| hop / drop-in | `node tools/v2/hop_check.mjs` (HOPFIX's), `node tools/v2/world_dropin.mjs` | ALL OK |
| reach | `node tools/v2/chapter_reach.mjs` (with the proofs of U2 / U3) | ALL OK |
| rules | `node tools/v2/play_rules_test.mjs` (U5, U6, U10 lines) | N passed, 0 failed; hash equal |
| story 4 | `node tools/v2/story_check.mjs --piece 2` | OK: 0 errors, 0 warning(s) |
| first ten minutes | `node tools/v2/game_story.mjs --plan p2_first10 --save <the chapter-1 bot's last save>` | beats not run 0 |
| chapter 4 bot | `node tools/v2/chapter_audit.mjs --chapter 4 --from <same save> --to ev_inn_night_1 --max-seconds 500` (resumed like chapter 1's) | reached=true helps=0 page-errors=0 |
| boss states | `node tools/v2/chapter4_states.mjs --save <bot save after the boss's entrance>` | 20+ checks, 0 failed |
| screens | `screens_check` (parts `map`, `pad`, `ending`, `inn`) on both devices | N / 0 |
| mirrors | `node tools/v2/mirror_check.mjs` | the six lines of U11a |
| Sera | `node tools/v2/sera_play.mjs --devices fold_open` (if U10 shipped) | the six lines of U10 |
| magic | `node tools/v2/magic_cost.mjs` (convent line), `fx_sound_link.mjs` | within limits; passes |
| old saves | add `tools/v2/fixtures/saves_apk15` (piece 1 closed) and, after the release, `saves_p2`; list four of each | N ok, 0 helped, 0 failed |
| the app | `dist_boot_check` with the new files in `v2_ship.txt`; fonts `--check`; APK size | 0 missing; ≤ 500 KB; ≤ 95 MB |

The chain grows from about 70 to about 100 minutes; the chapter-4 bot is the longest new step.

---

## 8. Art and sound that would have to be generated

Paid generation is the main session's, inside a cap; prices are the ones paid in `CAST_R1_PEOPLE.md` §10 and `CAST_R1_ENEMIES.md` §8. Everything else is drawn or synthesised in code.

| What | Count | Credits (about) | Note |
|---|---|---|---|
| Agnes — model, rig, one bought clip | 1 | 18–27 | 27 if hero-grade texture (she returns in chapter 14) |
| Nun body — model, rig, cloth mask for tints | 1 | 18 | six sisters, the ghost nun (drawn thin), the stopped figures (red) |
| Mirror maid — model, rig | 1 | 18 | |
| Elsebeth, young — detailed model, rig, 3–4 own clips | 1 | 61 | the queen cost 61 |
| Elsebeth, true age — model, rig | 1 | 35 | Q4 |
| Camilla — model, rig | 1 | 18 | Q5 |
| Hand props — thorn whip handle, gold cup, lantern staff | 2–3 | 19–29 | or built in code |
| Design pictures (2k) for the six | 6–9 | 6 | |
| Busts (1k): Agnes, Elsebeth ×2, Camilla, the hunter (he has none), one mood each for Sera and Agnes | 7 | 2–4 | |
| Generated props for the second pack: saint's statue, rose arbour, carved pew, well with roses, reliquary, lectern, convent bed, gate | ≤ 8 | 76 | U11b; all have code-built stand-ins |
| Redo allowance (17 % was the waste of the people lane) | | 45 | |
| **Total** | **6 models, 2–3 hand props, ≤ 8 props, 7 busts** | **about 320–340; cap proposed 360** | piece 1 spent about 450 on its cast |
| Textures | 3–4 new 512² (whitewash, chapel chequer, rose trim cells) | 0 | painted by `tools/v2/world_tex.py`, about +250 KB |
| Sky | 0 new | 0 | the hill and the convent reuse a v1 night sky already shipped |
| Music | 0 new recordings; 3 more v1 tracks shipped (`s11`, `story`, `boss2`) | 0 | +2.0 MB in the app |
| Sounds | about 14 table entries, ≤ 6 new samples made by formula (`tools/v2/audio/build_feel_audio.py`) | 0 | about +60 KB; nothing recorded or generated |
| Icons | `lantern`, and what U9 needs | 0 | drawn in `src/v2/ui/icons.js` |

App size: about +4.5 MB models, +1.4 MB busts, +1 MB props, +2 MB music, +0.6 MB the rest ≈ **+10 MB** (25 → about 35 MB of 95).

---

## 9. Order, what depends on what, what runs side by side

Two lanes run at once on one tree, each in its own zone. Rounds of 3.5 hours:

| Round | Lane 1 | Lane 2 | After it |
|---|---|---|---|
| 1 | U0 SHEET (documents) | U4 CAST2 (requests in the first 15 minutes; stand-ins by copy) | the owner reads `PIECE2_OWNER.md` |
| 2 | U1 STORY4 (data) | U2 HILL (world) | the hill can be walked with `?scene=v2g&area=rosehill_now` |
| 3 | U5 LANTERN (play) | U3 CONVENT (world) | |
| 4 | U6 BRIDE (play) | U9 SCREENS3 (ui + screens' tables) | |
| 5 | U7 CHAPTER4 lane A (game) | U11b DRESS (world) | **owner build ①**: to the door of the last room |
| 6 | U7 CHAPTER4 lane B (game) | U8 MAGIC2 (fx, feel, `magic.js`) | |
| 7 | U12 AUDIT4 (the bot; reads the game) | U10 SERA lane a (play) | the list of blockers |
| 8 | U12 FIX4 (the blockers; findings in `src/v2/game/` first) | spare, or FIX4's world / data half if the audit found blockers in two zones | **owner build ②**: the whole piece, without Sera's stretch and the real mirror pictures |
| 9 | U10 SERA lane b (game, ui) | U11b leftovers or verifier findings (world) | |
| 10 | U11a MIRRORS (game) | U12 CUTS4 (data; it asks the game lane for `SHOTS` changes through the requests file) | the chain with `PIECE` 2 → the release |

Rounds 8–10 hold three lanes that all want `src/v2/game/` (FIX4, U10 lane b, U11a): they are one after the other on purpose. Ten rounds are about 35 hours of lanes; at the pace of 11-18 / 11-19 (four to five rounds a day until the weekly limit) that is two to three weekends. What can start **before piece 1 is closed**, because it touches nothing piece 1 ships: U0 (documents) and the request file of U4.

Dependencies in one line each: U0 needs the owner's answers or their defaults · U1 needs U0 · U2 needs U0 · U3 needs U0 and comes after U2 (same files) · U4 needs U0's look notes (may start beside it) · U5 needs U0 · U6 needs U5 (and U4's clip names, stand-ins do) · U7A needs U1, U2, U3, U5 · U7B needs U6, U7A, U4 · U8 needs U5, U6 and U7A's hooks · U9 needs the SCREENS2 lane of piece 1 and U1's tables · U10 needs U5 and U7A · U11a needs U3 and U7A · U11b needs U3 · U12 needs everything it is to judge.

### The table

| Unit | Lanes | Depends on | Risk |
|---|---|---|---|
| U0 SHEET — `docs/v2/PIECE2.md`, owner summary, id contract | 1 | owner's answers Q1–Q3 (or defaults) | **Medium** — the design is thin; an answer after round 2 costs rework in story and rooms |
| U1 STORY4 — script and data of chapter 4, route for the check | 1 | U0 | **Low** — the runner, check and voice rules exist; watch new syllables and the once-variant trap |
| U2 HILL — graveyard side gate, `rosehill_*`, `inn_now` | 1 | U0 | **Medium** — touches the graveyard (hidden-hero limit, chapter-1 bot); bridge in one night against the twin rule |
| U3 CONVENT — `convent_*`, eight rooms, new area lists, code-built pieces | 1 | U0; after U2 | **Medium** — the largest area yet inside the 43,000 / 32 budget; many flagged states to validate |
| U4 CAST2 — six models, hand props, busts, clips | 1 | U0 (look); generation by the main session | **Medium** — waits and quality of generated figures; stand-ins keep others moving |
| U5 LANTERN — lightables, stands, wind, levels, ghost nun, mirror maid, the stopped | 1 | U0 | **Medium** — touches `_call`, `_echo`, `_tools` in `sim.js`; the hash proof guards chapter 1 |
| U6 BRIDE — Elsebeth: AI, attacks, mirror rule, bots | 1 | U5; U4 (clip names) | **Medium** — a fight nobody has played; numbers are first guesses for the Fold |
| U7 CHAPTER4 — areas, lights layer, caller's figure, boss memory, anchor, endings, saves | 2 | U1, U2, U3, U5 (lane A); U6, U4 (lane B) | **High** — the hot file `game/index.js`, `chapter.js` beside the queen's code, save additions, the ending's new way out |
| U8 MAGIC2 — effects and sounds of the chapter | 1 | U5, U6, U7 lane A | **Low** — the engine, the language and the tools exist; loudness needs the verifier's ear |
| U9 SCREENS3 — third rim, hill's bell, letters, caller's bust, inn list, second card | 1 (2 if SCREENS2 is not in the tree) | SCREENS2; U1 | **Low** — extensions of screens that will exist; shares `text.js` with U1 (run after it) |
| U10 SERA — second playable hunter: kits, swap, pad, her two stretches | 2 | U5, U7 lane A | **High** — rules and scene assume one hero; cut first, with a written stop rule |
| U11 MIRRORS ‖ DRESS — the other night in a frame; second prop pack and dressing | 2 | U3, U7 lane A (a); U3 (b) | **High** for a (Fold cost unknown; fallback built first) · **Medium** for b (draw budget with two packs) |
| U12 AUDIT4 → FIX4 → CUTS4 — the chapter-4 bot, the blockers, every cut seen | 3 | all above | **Medium** — a bot written for new beats; what it finds decides how long FIX4 is |
| **Total** | **18** (16 without U10; 14 with U11 cut too) | | |

---

## CORRECTIONS BY THE SECOND READER

Second reading 2026-11-29, 15:17–15:45 UTC, tree `af2e9f3` → `301f10d` (HOPFIX and MAGICFIX still running). Every file and line named above was opened; `play_rules_test` was run (**189 / 0**), every Korean syllable of this plan was probed against `hahmlet`, `noto-sans-kr` and `bn-brush` (0 new: confirmed), the generated owner script was compared with the copy in the notes, the fixtures `apk14:084`, `apk14:082`, `apk12:082` were read. The reasons, the size estimate and a proposed order are in `plan_piece2.md.review.md` beside this file. What follows are the facts to correct; the plan above is unchanged.

**The tree and the tools**
1. `play_rules_test` prints 189 passed, not 170 (HOPFIX added 19 lines at 15:13; it may still grow). U5's "at least 200" should read "189 + every line named". `sim.js` has 1,084 lines; today: `caller` 62 · `_tools` 332 (skill test 345) · `_skillGo` 380 (the call 387) · `_echo` 416 · `_call` 428 · `_lights` 441 · `knell` 451 · `setCaller` 460 · `bossState` 790. `graveyard.js` exits 129–130. `world_verify_node.mjs` `STRICT` 116.
2. The hash of 5 seeds × 6,000 ticks is in no tool of the repository and is not a line of `play_rules_test`. It is the verifier's `/tmp/claude-0/v2/magicverify/seedrun.mjs` (`node seedrun.mjs <rules entry> <seed> [ticks]`), run on two trees and compared by eye; the old tree was a `git archive` in `/dev/shm`. HOPFIX has changed the rules since. Before U5: bring it into `tools/v2` as an A/B (a base written at the lane's start, compared at its end). A golden hash pinned in `play_rules_test` fails on the next correct rules fix. (U5, U6, U10, §4, §7.)
3. `docs/v2/STORY_SCRIPT.md` is the copy of 11-18 00:31 (906 lines). What `story_check` writes today — `/tmp/claude-0/v2/story/script_owner.md`, 966 lines — differs from it in 146 lines, and SCREENS2 will change it again. "Byte-equal to today's `STORY_SCRIPT.md`" (U1, §4) cannot pass: the base is the check's own output, copied aside at U1's start. `story_check` has no `--piece` option and one fixed output folder: a `--piece 2` run must write somewhere else.
4. `game_story.mjs` has no `--save` (options: `--plan --out --device --res --verbose`; its plans boot clean). Fixture files are bot records — the save is under `.save`. (U7A, §7.)
5. `PLAY_API.md` §14 is HOPFIX's since today ("A body never rests inside a solid"). U0 and U5 write §15. The other section numbers named are free today.
6. Checks that do not look at a new thing unless a list in the tool is extended: `world_check.mjs` `SPOTS` (25–30; U2 must add its areas — the file is not in U2's list), `world_spot_test.mjs` line 10 (U3 — not in its list). `char3d_built_check.mjs` only reports whether the hero loads in `dist/web` (scene `v2b`): it proves nothing about a new model; `castenemy_check.mjs <files>` does. (U4.)

**`chapter.js`, `storyhost.js`, the saves (U7, §4, §7)**
7. "The queen's paths are not touched" cannot be kept. `chapter.js` 71: `_queen()` returns any living enemy whose kind has `boss`. With `queen_sent` — set in every finished chapter-1 save — `_stage()` is 3 and `_place()` (line 94) calls `_gone(e)`: Elsebeth is hidden, inactive and out of her group on every new Sim. `_queen()` must ask for `banshee_queen` (one line; proof: `chapter_states` 28 / 28).
8. `storyhost.js` `restore()` 115 takes the first finished sequence with an `end` step in table order: a reload on the card of `r2` would raise `r1`. `api.end` 365 always shows the strip `TEXT.chapters.end` and sets `inputLock = true`, which only leaving the scene clears today. Both belong to U7B.
9. `saveNow` refuses while ended, but the story's `save` step (`api.save` 363) writes all the same, and `leave()` (chapter.js 209) writes `why: 'end'` with `ch.card: true`. A finished chapter 1 therefore exists in three shapes: (a) card not dismissed — the card comes up again on load (the fixture `apk14:084`: `why: 'audit'`, `card: false`); (b) card dismissed — a free hero at the bell, objective `r1_end` (what the owner's device holds; no fixture exists); (c) APK 12 — `why: 'end'`, no `card` key. None of the chain's twelve saves is a finished one. Proofs and fixtures are needed for (b) and (c).
10. The chain pins chapter 1's ending in four places: the bot's last beat `to_chooser` (`chapter_audit.mjs` 589), `screens_check.mjs` 483 and 536 (both devices), `screens_verify.mjs` 297 and 303 — "card → book → the 3D chooser, the save with the card dismissed". With `PIECE` 2 they fail unless they are made to know the piece. §7 lists only additions.
11. Keep writing `ch.card: true` beside `ch.cards` (pinned by `screens_check.mjs` 536, `screens_verify.mjs` 297). The runner rebuilds its state key by key (`run.js` `freshState` 12, `serialize` 436, `assign` 444): `caller`, `callLv`, `hero` go into all three.
12. Owner builds ① and ② are releases to the owner's device. From build ① on, a save with chapter-4 flags, sequence ids, spawn names, `nights[area].lit` and a position inside a new room is a save of an older release: chapter 4's ids and room layouts are frozen from then (§4 freezes only chapter 1's), and its saves join `old_saves.sh` then.
13. A world flag whose value changes makes the area the hero stands in be built again — a new Sim — once the story is idle (`storyhost.js` 151, 369–374). `thorn_court`, `candles_lit`, `stilled_freed`, `lantern_found`, `anchor_now` need `quiet: true` (DATA_FORMAT §9) with the dynamic layer showing the change, or the rebuild comes the moment the hedge parts / the seventh candle catches. U0 must say which memory an area is built from: the flag or `nights[area].lit`.

**World (U2, U3)**
14. The graveyard's east wall (line 42) is not low: 250 high, 100 thick, battlements, buttresses at z 1030 · 1350 · 1670 · 1990, ivy at about z 1520–1630. The cross path's strip ends at x 1040; at its east end stand the angel (1010, 1520), a lantern post (950, 1530), the nameless grave b (900, 1560, r 70) and its ghost (860, 1510). The section ends at x 1200: the gateway is the gap in the wall, and a hero in it is hidden behind the flank nearer the camera (AREA_FORMAT §14.2: 100 + 0.49 × distance) — about 30–40 cells. The margins by the numbers of 11-18 are 31 cells tonight and 34 in 1697. Lower the flanks beside the gate (as the gate wall of line 37) or "no worse" fails.
15. An exit `to_inn` "for tonight" fails `twin: exits differ` (`world/index.js` 189): it must stand in both nights. The hot spot `inn_door` must stay: `ev_inn_door` (events.js 61) speaks through it from minute 5 and SCREENS2 opens the inn's shop from the same event. Press = shop (and U9's list), walk in = the room; the exit locked until chapter 4 opens it — otherwise piece-1 releases get an open inn (it is not behind the graveyard's gate, §0.1). The inn room is not needed before round 6; take it out of U2.
16. `rosehill_now` in its base state has no way to the far side: its far spawn goes into `area.entry`, as the ossuary does (`ossuary.js` 174). The validator's ring reach is 300 (`reach.js` `HOOK_R`), the rules' 330.
17. Sizes for U3: 6 + 10 flags are 8 and 12 states to validate; the ossuary is 36,271 triangles and 26 draws, so a second prop pack (+1 draw in each chunk that shows both) lands near 30 of 32.

**Against README §2 and the GDD**
18. GDD line 277: Sera is played in 「수녀원 예배당」 and at the end of Elsebeth. The plan gives the chapel to the hunter's calls and adds the cells for her. Follow the GDD (the seven candles are her stretch; cut = the same chapel with calls) or ask the owner.
19. GDD lines 264, 277, 379: before the anchor bell Sera helps at set places; the call anywhere is what joining gives. Today's rules let the call work anywhere from minute 0, and §1.4 keeps that — joining then changes a radius (190 → 220) and nothing else. A question for the owner, missing from §5.
20. The stopped figures: seven "sisters of that night" are Agnes and her six. They are alive in the ice and wake in chapter 14 (GDD lines 98, 227, 250). A release that "leaves upward — family of the small knell" (U8) reads as a soul sent off. U0 defines what the figures are (GDD line 200); U8 draws the release otherwise.
21. §1.5's table has 12 fightless minutes (150–162) and 10 (174–184, no fight listed), not "at most 8"; it teaches 12–13 new things in 90 minutes (GDD line 343: 5 minutes; one thing in ten). "The house of 1697 is at peace" (§1.3) does not survive U0's own check.
22. Forgotten: the lantern's fourth verb, fog (GDD lines 164, 277; the lock of piece 4, line 135) — add `fog` to the lightables contract now; something for the lantern in an old place once she has joined (line 144), or a sentence that it waits; the resonance gauge reaching five cells with five bells hung by the player is 0.4 a bell, not ⅓ (lines 77, 331), and the bell hung in chapter 1 must count for old saves.
23. Smaller: a pad of four buttons for Sera and two renamed buttons against "단추 다섯" (lines 23, 294) and against the plan's own tip rule — keep five places, grey the bell; the caller "running in from the nearest door" needs a way round solids, which GDD line 264 says the call must not need — default: she steps out of the light; Camilla's white hair is v1's sign of the broken yoke (STORY_CANON 214).

**Order and size**
24. U4 is not one lane: paid generation is refused inside a lane, and a figure is three paid steps judged by eye. Requests go into U0; the main session generates between rounds and writes the ship list out before any copy lands in `assets/v2/char3d` (the stand-ins are 2.6 MB from minute one); the lane is an integration lane when the models exist. Hand-written clips live inside a model's GLB (`motion.js` `ownClip` 40): `bell_pull` for Sera needs her existing file repacked or the shared library extended; `POSE` (`game/people.js` 8) has no `pray`.
25. U9 cannot prove its `ending`, `map` and `inn` lines in round 4 (they need U7B and a save after `ev_anchor_home`): place it beside U7B or later. U11a's fallback picture must be in the tree for owner build ① (the corridor's puzzle is in it), and one real picture should be measured on the Fold in that build — round 10 is after the last owner build.
26. U1 and U2 in one round: `story_check` warns as soon as an area a sequence waits for is built (line 258) and then checks the hooks for real. Name who takes the `waiting` marks off after U2 and U3 (U7 may not edit `src/v2/data`).
27. U10: the bind at 15 % is a boss rule in `enemies.js` (not in U10's files; U6 kneels at 4 %) and changes U6's `brideBot` line. While `playAs` is absent — owner build ②, or the cut — the cells still show 「세라 — 수녀들의 방을 지난다」 to a player who is Kael: U1 needs both variants.
28. My estimate is 22–24 lanes, not 18: U3 two, U8 two (or a ranked list), AUDIT4 two (or U7A / U7B write their walks as the first beats of `chapter4_beats.mjs`), CAST2 as above, a STORY slot after the areas.

**Not in any unit**
29. The browser side of the switch: `PIECE` is a constant and "tools take `--piece 2`", but every browser proof of U7, U9, U10, U11, U12 and both owner builds need the game in the page in piece 2 before the constant is turned.
30. Growth: no unit owns the resonance gauge growing (rule, HUD, save), nor the tempering's × 1.15 (who multiplies when `TUNE` and `MOVES` may not be edited; no proof line).
31. `TEXT.endings`: today there is `TEXT.ending` (`text.js` 109); U1 may not edit `text.js`, U7 may not edit data, U9 edits `endcard.js`. And U9 writing `LETTERS`, `rings`, `places` into `map.js` and `text.js` puts piece 2 into piece-1 files (against U1's rule and the piece-1 script).
32. A proof that Sera reads in a run, a roll and a jump (her model was accepted for walking, speaking and lifting the lantern — GDD line 374; her veil hangs to the waist — CAST_R1_PEOPLE §8): `play_motion_check` for her kit and stills from the game camera, in U10.

**Added after reading the second reader's section of `plan_screens2.md` (15:33)**
33. The bot writes one save `<nnn>_<event>.json` for every sequence that completes (`chapter_audit.mjs` 409), and the chain opens saves by name and number (`whip_bell.mjs` 93–95: `071_ev_knells_done.json`, `074_ev_boss_intro.json`; `screens_check.mjs` 56). With `PIECE` 2 no sequence of chapter 4 may be able to complete before `ev_ending_home`: every any-time listener (`hero.respawn`, `bell.echo`, `play.*`, a `talk`) carries a condition such as `elise_home`, and the clean run still counts 84 rows up to the ending. (U1, §4.)
34. Chapter 1 already serves the new places: `ev_bell_cross` (events.js 214) crosses at every `bell.ring` spot of any area once `elise_home` is set, `ev_rest` (84) answers every rest spot. `ev_hang_bell` (308) is tied to `area:graveyard_past` — the hill's post needs its own sequence.
35. SCREENS2 was cut to a first box without the inn and smithy shops and without the letters' page (its correction 28); those wait for a second round and the owner's answers. U9's inn list and its two letters lean on that second round, not only on "SCREENS2 in the tree".
