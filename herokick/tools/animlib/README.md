# animlib — 공용 클립 라이브러리 도구

영웅을 리깅할 때 한 개씩 끼워 산 Meshy 애니메이션을 **어느 영웅에게나 틀 수 있는 정규 클립**으로 바꿔
`assets/clips/` 에 쌓는 도구 모음이다. 옛 프로젝트에서 가져온 6묶음 71클립은 그대로 두고, 이 게임의 묶음
(`soccer` `fight` `keeper` `special` `emote` `react`)을 그 옆에 만든다.

```
영웅 리깅 (PIPELINE.md ⑤, 클립 1개 포함)        tools/pipeline/.work/<heroId>/rigged.glb
   │  extract.mjs                               (build.mjs 가 알아서 부른다)
   ▼
tools/pipeline/.work/_clips/<번호>/raw.json      정규 프레임 30fps + 자를 곳 분석(hint)
   │  build.mjs  ← spec.mjs ← tools/pipeline/clip_plan.json + tools/animlib/overrides.json
   ▼
assets/clips/<묶음>.glb + index.json             게임이 읽는 것 (src/gfx/animlib.js)
   │  check.mjs (숫자 검사)   shot.mjs + view.html (그림 검사)
   ▼
tools/pipeline/.work/_sheets/<클립>.png · docs/img/anim_<묶음>.webp
```

모든 명령은 `herokick/` 에서 돌린다. 실행 중에 `herokick/` 밖의 파일은 읽지 않는다.

> 새 동작은 `author.mjs` 로 짓는다: [AUTHOR.md](AUTHOR.md) (쓰는 법) · [CATALOG.md](CATALOG.md) (사람의 녹화 목록). 이 글은 그 앞에 산 클립의 이야기다.

## 1. 명령

| 명령 | 하는 일 |
|---|---|
| `node tools/animlib/extract.mjs <rigged.glb> [--id=번호] [--anim=이름] [--force]` | GLB 에 든 클립을 `.work/_clips/<번호>/raw.json` 으로 꺼내고 분석을 찍는다 |
| `node tools/animlib/extract.mjs --all [--force]` | `.work/<heroId>/rigged.glb` 를 모두 (번호를 알 수 있는 것만) |
| `node tools/animlib/build.mjs` | 꺼내기 → 자르기 · 가공 · 이벤트 찾기 → 새 묶음 GLB 를 쓰고 `index.json` 에 합친다 |
| `node tools/animlib/check.mjs [영웅.glb …] [--verbose] [--json=파일]` | 모든 클립을 영웅에게 틀어 숫자로 검사. 문제가 있으면 종료 코드 1 |
| `node tools/animlib/shot.mjs clip <이름,…\|new\|all>` | 클립마다 판 한 장 → `.work/_sheets/<클립>.png` |
| `node tools/animlib/shot.mjs group <묶음,…\|all>` | 묶음마다 문서용 판 → `docs/img/anim_<묶음>.webp` |
| `node tools/animlib/shot.mjs info [out.json]` | 보기 화면이 읽은 클립 목록 |
| `node tools/animlib/table.mjs [--all] [--fallback]` | `index.json` → 마크다운 표 (문서에 붙일 것). 판정 칸은 `manifest/clip_quality.json`, 이동 · 뜀 칸은 `travel` · `air` · `dive` |
| `node tools/animlib/rawsheet.mjs <번호,…\|all> [--step=0.13] [--from= --to=] [--cols=9]` | **자르기 전에** 원본 액션 전체를 연속 사진으로 → `.work/_sheets/raw/raw_<번호>.png` (칸 아래 숫자 = 원본의 초). `assets/clips` 는 건드리지 않는다 (`.work/_rawlib` 에 임시 묶음을 짓는다) |
| `node tools/animlib/probe.mjs <번호> [--limbs=footR,handL,head] [--from= --to=] [--step=2]` | 원본의 프레임별 숫자: 골반 자리 · 돌아선 각 · 발바닥 높이 · 부위의 자리와 빠르기 (접촉 시각을 사진과 맞춰 볼 때) |
| `node tools/animlib/coverage.mjs [--json=파일] [--quiet]` | **검수**: 배정표의 states · launches · guards · dribbleSpecials · defenseSpecials 가 모두 `index.json` 으로 풀리는가(다른 이름 · 거울상을 따라가 묶음 GLB 안의 애니메이션까지), 발동 11 · 세이브 6 · 돌파 5 · 수비 5 의 주 동작 27개가 서로 다르고 기본 동작과도 다른가, 적어 둔 이벤트가 그 클립에 있는가. 어기면 종료 코드 1 |
| `node tools/animlib/loadtest.mjs [영웅.glb …] [--json=파일] [--verbose]` | **검수**: 진짜 브라우저(Playwright)에서 `src/gfx/animlib.js` 로 모든 묶음을 싣고 클립을 하나씩 끝까지 틀어 본다 — 콘솔 오류 · NaN · 상자 높이(0.5–3.2 m) · 발 손 골반의 높이(−0.08 m 이상) · 순환 이음매. 어기면 종료 코드 1 (`loadtest.html` · `loadtest.js` 가 화면 쪽) |
| `node tools/animlib/timing.mjs [--md] [--quiet]` | **검수**: 권장 배속에서 "누른 뒤 몇 초에 닿는가" 표. 패스 ≤ 0.25 · 슛 0.25–0.45 · 슬라이딩 태클 ≤ 0.20 · 주먹 0.12–0.20 · 필살 발동 0.35–0.90초를 벗어나면 종료 코드 1 |

`build.mjs` 의 선택지: `--only=이름,이름`(그 클립만 만들어 보고 쓰지는 않음) · `--dry`(쓰지 않음) · `--quiet` ·
`--report=파일.json` · `--no-extract` · `--no-fallback` · `--plan=다른 배정표` · `--overrides=다른 덮어쓰기`.

`shot.mjs` 의 선택지: `--n=칸 수` `--w= --h=`(칸 크기) `--glb=다른 영웅.glb`(herokick 안) `--out=폴더` `--yaw=35` `--with-fallback`
· `--cols=한 줄의 칸 수` `--dist=카메라 거리(기본 6)` `--t0=시각 표시에 더할 초` `--lib=다른 클립 폴더`(rawsheet.mjs 가 쓴다).
Playwright 의 Chromium 을 선택지 없이 띄우고, 서버는 운영체제가 주는 빈 포트(127.0.0.1)로 열어 `herokick/` 만 내준 뒤 끝나면 닫는다.

사람이 직접 볼 때: `herokick/` 을 아무 정적 서버로 열고 `tools/animlib/view.html?clip=shot` (끌기 = 돌리기, 휠 = 거리.
`&t=0.36` 그 시각에 멈춤, `&glb=` 다른 영웅). 아직 사지 않아 대신 트는 클립은 단추가 흐리다.

시험용: 환경 변수 `ANIMLIB_CLIPS=<폴더>` 를 주면 `assets/clips` 대신 그 폴더를 읽고 쓰고, `ANIMLIB_RAW=<폴더>` 를 주면
`.work/_clips` 대신 그 폴더에서 raw.json 을 읽는다 (복사본에 지어 볼 때).

## 2. 정규 클립 — 왜 어느 영웅에게나 틀 수 있나

뼈마다 "쉬는 자세에서 **캐릭터 축**(x 왼쪽 · y 위 · z 앞)으로 얼마나 돌았나"를 적는다.

```
D_b(t) = P_b · L_b(t) · L_b(rest)⁻¹ · P_b⁻¹        P_b = 부모 뼈의 쉬는 자세 세계 회전
입힐 때  L_b(t) = P_b⁻¹ · D_b(t) · P_b · L_b(rest)   (받는 쪽 뼈대의 P · L(rest) 로)
골반 이동 = (골반 자리 − 쉬는 자리) ÷ 골반 높이      (입힐 때 × 그 영웅의 골반 높이)
```

뼈의 로컬 축 · 길이 · 비율과 무관하다. 다루는 뼈는 Meshy 사람형 24뼈 가운데 22개
(`hips spine spine1 spine2 neck head shoulderL/R armL/R forearmL/R handL/R uplegL/R legL/R footL/R toeL/R`,
척추는 골반에서 가까운 순서로 다시 이름 붙인다). 수식의 구현은 `tools/pipeline/lib/skel.js` (도구) 와
`src/gfx/animlib.js` (게임) 두 곳이고, `check.mjs` 가 둘이 같은 자세를 내는지 본다.

좌표: **+Y 위, 캐릭터는 +Z 를 본다, +X 는 캐릭터의 왼쪽.** 키 1.8 m, 발 높이 0. 시각은 초(1배속).
m 로 적는 값(이동 · 접촉점)은 **기준 몸**(옛 묶음 GLB 에 든 뼈대: 키 1.8 m, 골반 1.05 m = `index.hip`)에서 잰 것이다.

### 좌우 거울상

`core.mjs` 의 `mirror()` — 캐릭터의 가운데 면(x = 0)에 비춘다.

- 왼쪽 뼈 ↔ 오른쪽 뼈를 맞바꾼다
- 회전 `(x, y, z, w) → (x, −y, −z, w)` (회전축은 유사 벡터라 비추면 y · z 성분이 뒤집힌다)
- 골반 이동 `x → −x`, 메타는 `mirrorMeta()` 로: 이벤트 `footL ↔ footR`, 접촉점의 부위 · `p.x` · `dir.x`, `travel.x`

`check.mjs` 가 모든 클립에 대해 **두 번 뒤집으면 원래와 정확히 같음(오차 0)** 과, 뒤집은 자세의 관절 자리가
원래 자세를 x → −x 로 비춘 자리와 같음(기준 뼈대의 쉬는 자세 좌우 차이 2.3 cm 범위)을 숫자로 확인한다.

**결정: 거울상은 굽지 않는다.** `index.json` 에 `{n, mirror:<클립>}` + 이미 뒤집은 메타 한 줄만 들어가고,
게임의 로더가 읽을 때 자료를 뒤집는다 (GLB 가 커지지 않고, 원본을 다시 자르면 거울상도 따라 바뀐다).
굳이 구워 넣고 싶으면 클립 줄에 `mir: true` 를 적는다 (그 클립 자체가 뒤집힌 채 GLB 에 들어간다).

## 3. 파일과 형식

### raw.json — `.work/_clips/<번호>/raw.json`

`{v, format:'herokick-canonical-clip', id, name, from, srcHip, fps:30, n, dur, keys:[뼈 22], rot:{뼈: [x,y,z,w …]}, root:[x,y,z …], hint}`
— 원본 전체를 30fps 로 뽑은 정규 프레임. 어느 영웅의 리깅에서 나왔는지와 무관해진다. `hint` 는 자를 곳을 정할 때 보는 분석:

| 칸 | 뜻 |
|---|---|
| `trim` | 앞뒤의 죽은 프레임을 뺀 구간 [초, 초] |
| `strikes.<부위>` | 그 부위가 빠른 순간들 `{t, spd m/s, p:[x,y,z]}` (footR footL handR handL head) |
| `air` | 두 발이 다 뜬 구간 `{takeoff, land, limb}` |
| `plants.footL/R` | 발 디딤 시각들 |
| `travel` · `hipY` | 순이동 [옆, 앞] m · 골반 높이 범위 m |

번호(Meshy `animation_action_id`)는 GLB 안에 없어서 **클립 이름으로** 찾는다: `--id` → `overrides.json` 의 `sources`
→ `clip_plan.json` → `tools/pipeline/meshy_actions.json` → `.work/_previews/` 의 목록 → `manifest/<heroId>.json` 의 `rig.clipId`.

### 묶음 GLB — `assets/clips/<묶음>.glb`

뼈대(기준 몸) + 스킨 + 애니메이션만 든 GLB (메시 없음). 클립마다 버퍼뷰 하나:
`[시각 f32][골반 이동 f32×3][회전 int16(정규화)×4 × 움직이는 뼈]`. 움직이지 않는 뼈는 트랙이 없다.
클립 하나가 4–6 KB (1초 · 30fps).

### index.json — `assets/clips/index.json`

```
{ v, height:1.8, hip:1.05, note, generator,
  groups: [{g, file, bytes, clips}],          묶음 GLB 들 (옛 6 + 새 묶음 가운데 클립이 있는 것)
  clips:  [ 한 줄에 클립 하나 ],
  ext:    {generator, groups, note} }          이 도구가 더한 칸의 설명
```

클립 한 줄:

| 칸 | 뜻 |
|---|---|
| `n` `g` | 이름 · 묶음 |
| `id` `src` `cut` `root` | 원본 번호 · 원본 이름 · 자른 구간(초) · 골반 처리 `xz/y` |
| `loop` `dur` `keys` `fps` | 순환 여부 · 길이(초) · 키 수 · 키 간격 |
| `speed` | 권장 재생 배속 (타격 클립은 시작→접촉이 `kind` 의 `lead` 초가 되게 정한다) |
| `ev` | 이벤트 `[[초, 이름], …]` — `swing contact hit release takeoff land body footL footR` (+ 옛 클립의 `hurt charge grab …`) |
| `pts` | **접촉점** `[{ev, t, limb, p:[x,y,z], dir:[x,y,z], spd}]` — 4장 |
| `strike` | 부위가 빠른 구간 [초, 초] (잔상 · 판정을 켤 구간) |
| `travel` `moveT` `mps` | 클립에서 뺀 수평 이동 [x, z] m 와 그 이동이 일어난 구간 · 순환 클립의 이동 속도 m/s |
| `kind` `use` | 이벤트 규칙 이름 · 쓰임 한 줄. 그 밖에 목록의 `meta{…}` 에 적은 칸이 그대로 실린다 (예 `launch`) |

자료가 없는 줄 세 가지:

| 줄 | 뜻 |
|---|---|
| `{n, g, alias:<클립>, …}` | **재사용** — 그 클립을 다른 이름으로. 같은 줄에 적힌 칸(`speed` `use` …)만 덮어쓴다 |
| `{n, g, mirror:<클립>, …뒤집은 메타}` | **좌우 거울상** — 메타는 이미 뒤집어 적혀 있다 |
| `…, fallback:true` | **대신 트는 줄** — 원본을 아직 사지 않아 배정표의 `fallback` 클립으로 대신한다. 사서 다시 만들면 진짜 클립 줄로 바뀐다 |

대신 트는 줄에 그 클립이 내야 할 타격 이벤트(`contact` `hit` `release`)가 없으면 `build.mjs` 가 대신 트는 클립에서
어림으로 채운다 (시각 = 그 클립의 다른 타격 이벤트, 없으면 길이의 40%. 자리 = 그 순간 부위의 자리. `pts` 에 `est:true`).
그래서 게임은 산 클립이든 아니든 같은 이름 · 같은 방법(`lib.point(이름)`)으로 쓰면 된다. 진짜인지는 `lib.meta(이름).fallback` 으로 안다.

**옛 묶음은 건드리지 않는다.** `build.mjs` 는 옛 6묶음(locomotion combat reactions magic story enemy)의 GLB 와 그 71줄을
한 글자도 바꾸지 않고, 새 묶음의 줄만 매번 통째로 갈아 끼운다. 몇 번을 돌려도 결과가 같다.
`g` 를 안 적은 alias · mirror 는 대상이 새 묶음이면 그 묶음, 옛 묶음이면 이름에서 짐작한 새 묶음에 들어간다 (옛 묶음의 구성 불변).

## 4. 이벤트와 접촉점

`build.mjs` 가 `kind` 의 규칙(`spec.mjs` 의 `KINDS`)대로 찾는다.

| kind | 기본 묶음 | 타격 이벤트 | 후보 부위 | 접촉 시각 | 그 밖에 찾는 것 |
|---|---|---|---|---|---|
| `kick` 슛 · 패스 · 발리 | soccer | `contact` | footR footL | 가장 빠른 순간 | 뜀 · 발 디딤 |
| `header` | soccer | `contact` | head | 앞 속도 최대 | 뜀 · 발 디딤 |
| `tackle` 슬라이딩 | soccer | `contact` | footR footL | 가장 멀리 뻗은 순간 | 뜀 · 몸이 닿음 |
| `punch` | fight | `hit` | handR handL | 가장 멀리 뻗은 순간 | 발 디딤 |
| `strike` 발차기 | fight | `hit` | footR footL | 가장 빠른 순간 | 뜀 · 발 디딤 |
| `attack` 부위 모름 | fight | `hit` | 손 · 발 넷 | 가장 빠른 순간 | 뜀 · 발 디딤 |
| `save` 골키퍼 | keeper | `contact` | hands handR handL | 가장 멀리 뻗은 순간 | 뜀 · 몸이 닿음 |
| `cast` 기 방출 | special | `release` | hands handR handL | 가장 빠른 순간 | 뜀 · 발 디딤 |
| `jump` `loco` `react` `emote` `story` | soccer / react / emote | — | — | — | 뜀 · 몸 · 발 (kind 마다 다름) |

- **타격 부위** = 후보 가운데 봉우리 빠르기가 가장 큰 것 (디딤발도 움직이지만 차는 발이 훨씬 빠르다). `limb` 로 정해 줄 수 있다.
- **재는 점**: 발 = 발등(발목과 발볼의 가운데) · 손 = 주먹(손목에서 팔 방향으로 9 cm) · 머리 = 이마(`headfront` 뼈) ·
  `hands` `feet` = 두 점의 가운데.
- **접촉 시각**은 프레임 사이까지 포물선으로 맞춘다. 타격 이벤트 앞에 `swing`(빠른 구간이 시작되기 0.03초 전)이 붙는다.
- `takeoff` · `land` = 두 발이 다 뜬 구간의 처음과 끝 (`pts` 에 `land` 의 발 자리, 높이 0). `land` 는 **발로 내려설 때만** 적는다 —
  눕거나 엎어지며 닿는 것은 `body`(몸이 바닥에 닿는 순간)가 알린다. 뜬 채로 시작하거나 끝나는 클립은 한쪽만 나온다.
- `footL/R` = 발바닥이 내려와 땅에 닿는 순간.
- 자동이 틀리면: `from`/`to` 로 찾는 구간을 좁히거나, `tContact` 로 시각을 직접 주거나(자리는 그 시각에 다시 잰다),
  `ev` 로 손수 더하고 `noAuto` 로 자동을 끈다.

`pts` 한 개: `{ev, t, limb, p, dir, spd}` — `p` 는 캐릭터 발밑이 원점인 **기준 몸의** 자리(m), `dir` 은 그 순간 부위가
움직이는 방향(단위 벡터), `spd` 는 빠르기(m/s).

게임에서 공을 두는 법:

```js
const pt = lib.pointOn(hero, 'shot');            // 이 영웅의 뼈 길이로 다시 잰 접촉점 (정확). pt.p · pt.dir 은 모델 공간의 Vector3
ball.position.copy(pt.p).addScaledVector(pt.dir, BALL_R);   // 공의 중심 = 접촉점에서 부위가 가는 쪽으로 반지름만큼
// 그릴 뼈가 없는 곳(시뮬레이션)에서는: lib.point('shot').p × lib.scaleOf(hero)  — 어림값 (이순신에서 2.5–4.3 cm 차이)
action.time = timeForImpact(meta, tau, tauHit, total);       // 놀이 규칙의 타격 틱에 클립의 접촉 순간을 맞춘다
```

## 5. 목록 — clip_plan.json + overrides.json

`spec.mjs` 가 두 파일을 합친다. 같은 이름이면 칸마다 `overrides.json` 이 이긴다.

**`tools/pipeline/clip_plan.json`** (애니메이션 담당의 배정표). 없어도 되고, 쓰는 중이어서 깨져 있어도 된다 (경고만 하고 덮어쓰기로만 만든다).
지금 배정표에서 읽는 것:

- `buy[]` = `{actionId, src, clips:[{n, group, kind, loop, cut, limb, from, speed, fps, meta, events, fallback, use}]}` — 산(살) 액션 하나에 게임 클립 여럿.
  `events` 는 나와야 할 이벤트 이름들(만든 클립에 없으면 경고), `fallback` 은 아직 사지 않았을 때 대신 틀 클립.
- `reuse[]` = `{name, from, …}` — 이름과 `from` 이 다르면 alias, 같으면 적어 두기일 뿐이라 넘어간다.
- `mirrors[]` = `{n, of}` — 거울상.
- `states{상태: 클립}` — 만들지는 않고, 끝에 모든 값이 `index.json` 에 있는지 확인해 알려 준다.
- `launches` `guards` 등의 `{clip: 이름}` 처럼 원본 번호가 없는 줄은 **가리키기만 하는 줄**로 보고 정의로 치지 않는다 (끝에 그 이름이 있는지만 본다).

그 밖의 모양도 너그럽게 읽는다: 칸 이름 `n|clip|game|gameClip`, `actionId|action_id|clipId|action|id`, `group|g`, `cut|cutHint`,
`{clips:[…]}` · `{soccer:[…]}` · `{이름:{…}}` · 영웅별 `{yi_sunsin:{clipId, gameClips:[…]}}` (영웅 id 는 클립 이름으로 읽지 않는다),
`aliases|reuse` · `mirrors` 표. 모르는 `group` · `kind` 는 비슷한 말로 바꾸거나 이름에서 짐작하고 알려 준다.

**`tools/animlib/overrides.json`** (손으로 적는 것):

```json
{
  "sources": { "Kick_a_Soccer_Ball": 410 },
  "clips":   { "shot": { "g": "soccer", "id": 410, "kind": "kick", "cut": [0.1, 1.1], "xz": "keep", "use": "…" } },
  "mirrors": { "shot_l": { "mirror": "shot", "use": "…" } },
  "aliases": { },
  "drop":    [ ]
}
```

`sources` = 원본 이름 → 번호 (다른 데서 못 찾을 때) · `clips` = 클립 줄(배정표의 줄에 칸을 덮어쓰거나 새 줄을 더한다. `null` 이면 그 줄을 뺀다) ·
`drop` = 뺄 이름들.

클립 줄의 칸:

| 칸 | 뜻 (기본값) |
|---|---|
| `g` `id` `src` `kind` | 묶음 · 원본 번호 · 원본 이름 · 이벤트 규칙 (`kind` 를 안 적으면 이름에서 짐작) |
| `cut` | `[시작초, 끝초]` \| `{loop:[최소초, 최대초], from, to}` 가장 잘 이어지는 순환 구간 찾기 \| 없으면 죽은 프레임만 자동으로 뺀다 |
| `loop` `rev` `mir` | 순환(끝 자세를 첫 자세에 맞춰 닫는다) · 거꾸로 · 거울상을 구워 넣기 |
| `xz` | 골반 수평 이동: `auto` 느린 이동만 뺌(한 번짜리 기본) · `loop` 직선 성분 제거(순환 기본) · `keep` 그대로(첫 프레임이 원점) |
| `y` | `keep`(기본) · `zero` · `clamp` 선 높이 위로 뜬 만큼 뺌(높이는 게임이 준다) · `detrend` 끝 높이를 처음과 같게 |
| `fps` `speed` | 저장 키 간격(30) · 권장 배속(kind 규칙) |
| `limb` `at` `hits` `from` `to` `tContact` | 타격 부위 · 접촉 시각 규칙(`speed` `forward` `reach`) · 타격 수 · 찾는 구간(자른 뒤의 초) · 접촉 시각을 직접 |
| `ev` `noAuto` | 손으로 더하는 이벤트 `[[초, 이름]]` · 자동 이벤트 끄기(`true` 또는 이름 목록) |
| `mps` `use` `meta` | 제자리 순환이 뜻하는 이동 속도 · 쓰임 · `index.json` 의 줄에 그대로 실을 값 |
| `fallback` `events` | 아직 사지 않았을 때 대신 틀 클립 · 나와야 할 이벤트 이름들 |

수평 이동을 뺀 클립(`xz` 가 `auto`/`loop`)은 `travel` 에 뺀 양이 적힌다 — 캐릭터 위치는 게임이 옮긴다.
제자리에서 하는 동작(슛처럼 디딤발만 나가는 것)은 `xz:"keep"` 이 자연스럽다.

## 6. 클립 하나 더하기

1. **산다.** 영웅을 리깅할 때 `animation_action_id` 로 끼워 산다 (PIPELINE.md ⑤, 8 크레딧) → `.work/<heroId>/rigged.glb`.
2. **꺼내 본다.** `node tools/animlib/extract.mjs tools/pipeline/.work/<heroId>/rigged.glb` — 찍히는 분석에서
   가장 빠른 부위와 시각(접촉), 발 디딤, 움직이는 구간을 본다. 번호를 못 찾는다고 하면 `--id=번호` 를 준다.
3. **목록에 적는다.** 배정표에 이미 줄이 있으면 그대로 만들어진다. 고칠 것만 `overrides.json` 의 `clips` 에 적는다:
   `"volley": { "cut": [0.3, 1.2], "limb": "footR" }`. 배정표에 없는 클립이면 `g` `id` `kind` 까지 적는다.
4. **만든다.** `node tools/animlib/build.mjs` — 클립마다 길이 · 배속 · 이벤트 · 접촉점이 찍힌다. 경고를 읽는다
   (나와야 할 이벤트가 없음, 대상이 없는 alias · mirror, 이름이 옛 클립과 겹침 …).
5. **본다.** `node tools/animlib/shot.mjs clip <이름>` → `.work/_sheets/<이름>.png`. 윗줄은 비스듬한 앞, 아랫줄은 옆.
   주황 테두리 칸이 접촉 순간이고 주황 공 = `index.json` 의 접촉점(× 골반 비), 하늘색 점 = 이 영웅의 뼈로 다시 잰 자리,
   반투명 흰 공 = 게임이 공을 둘 자리다. 자세가 맞는지, 발이 땅에 있는지, 표시가 부위에 붙었는지 본다.
6. **검사한다.** `node tools/animlib/check.mjs` (영웅이 늘면 `assets/heroes/*.glb` 를 인자로) → `통과: 문제 0건`.
7. 문서용 판을 다시 찍는다: `node tools/animlib/shot.mjs group all`.

좌우 반대 동작은 사지 말고 `mirrors` 에, 같은 동작을 다른 이름 · 배속으로 쓰려면 `aliases` 에 적는다.

## 7. 게임에서 읽기 — `src/gfx/animlib.js`

three 는 밖에서 넘겨받는다 (BRIEF §3: three 는 `src/gfx/three.js` 한 곳에서만 들여온다). 자세한 설명은 파일 맨 위.

```js
const lib = createAnimLib(THREE, { base: 'assets/clips/' });
await lib.init();                          // index.json 만
await lib.load(['locomotion', 'shot']);    // 묶음 이름이나 클립 이름 — 필요한 GLB 만, 한 번만. 인자가 없으면 전부
const act = lib.action(mixer, 'shot', hero);   // hero = gltf.scene (또는 SkeletonUtils.clone 한 것)
act.play();
```

| | |
|---|---|
| `lib.clip(name, hero)` | 그 영웅 뼈대에 맞춘 `THREE.AnimationClip` (뼈대별 캐시, 뼈 22개 전부 + 골반 이동 트랙) |
| `lib.action(mixer, name, hero)` | `clipAction` + 순환/한 번 · 끝 자세 유지 · 권장 배속 |
| `lib.meta(name)` | `index.json` 의 줄 (alias 는 대상에 자기 칸을 덮어쓴 것). `fallback` 이 참이면 대신 트는 클립 |
| `lib.point(name, ev?)` · `lib.pointOn(hero, name, ev?)` | 접촉점 (기준 몸) · 이 영웅의 뼈로 다시 잰 접촉점 |
| `lib.scaleOf(hero)` | 영웅 골반 높이 ÷ `index.hip` — `travel` `mps` `point().p` 에 곱한다 |
| `lib.names(group?)` `lib.has(name)` `lib.loaded(name)` | 목록 · 있는가 · 받았는가 |
| `eventsBetween(meta, t0, t1)` · `timeForImpact(meta, tau, tauHit, total)` | 지난 이벤트들 · 놀이 시각 → 클립 시각 |

영웅의 쉬는 자세는 스킨의 역바인드 행렬에서 얻으므로 영웅이 이미 움직이고 있어도 된다.
`hero` 는 **모델의 뿌리**(GLTFLoader 의 `gltf.scene`)를 넘긴다 — 그 객체의 로컬 공간을 모델 공간으로 본다.

## 8. check.mjs 가 보는 것

1. 파일: 묶음 GLB 가 있고 애니메이션 수 · 크기가 `index.json` 과 같다. 길이, 이벤트 · 접촉점 시각이 클립 안, alias · mirror 의 대상이 있다. 옛 클립이 71개다.
2. 자료: NaN 없음 · 저장된 쿼터니언 길이 1 (±0.002) · 순환 클립의 처음과 끝이 같다 · 영웅에게 정규 뼈 22개가 다 있다.
3. 거울상: 두 번 뒤집으면 원래와 같다 · 뒤집은 관절 자리 = 비춘 자리.
4. 영웅마다 모든 클립을 30fps 로 틀어: 뼈 행렬에 NaN 없음 · 발 디딤 이벤트(`footL` `footR` `land`) 순간 그 발의 **메시**(가장 낮은 정점)가
   땅 아래로 5 cm 넘게 내려가지 않는다.
5. 런타임 로더를 three 와 함께 node 에서 그대로 돌려: 로더가 만든 클립을 `AnimationMixer` 로 튼 뼈 자리 = 기준 구현(≤ 3 mm) ·
   `pointOn()` = 그 순간 실제 부위 자리(≤ 3 mm) · 역바인드에서 얻은 쉬는 자세 = 노드의 쉬는 자세.

알아 둘 것:

- 4번에서 **눕거나 구르는 자세**(그 순간 골반이 쉬는 높이의 절반 아래)의 발 이벤트는 10 cm 까지 허용하고, 5 cm 를 넘으면
  실패가 아니라 "살펴볼 것"에 적는다. 지금 한 건 있다: 옛 클립 `launched` 의 `footL@0.8` 에서 발뒤꿈치가 −7.0 cm
  (누워서 발이 바닥을 치는 순간. 원본 몸에서도 −6 cm 라 원본 모션의 성질이고, 옛 자료는 고치지 않는다).
- 접촉점의 `p` 는 기준 몸의 값이다. 영웅에게는 `pointOn` (정확) 이나 `× scaleOf` (어림) 를 쓴다.
- `kind: attack` 처럼 손 · 발을 다 후보로 두면 발차기에서도 팔이 더 빠르게 잡힐 수 있다 → `limb` 를 적는다.
- 판의 글자는 영문이다 (캔버스에 쓰는 글꼴에 한글이 없다).

## 9. 지금 들어 있는 것

- 옛 6묶음 71클립 (바이트까지 그대로) + 새 6묶음 **52클립**: soccer 11 · fight 6 · keeper 6 · special 19 · emote 6 · react 4 — 합쳐 664,500 B.
  산 액션 46개 + 410 + 검수에서 산 191 · 193 을 꺼내 다시 재어 잘랐다 (`overrides.json`). 표와 판정은 `docs/ANIM.md` §11 · §12, `tools/pipeline/manifest/clip_quality.json`.
- 다른 이름 1(`pass` = `shot` × 1.6) · 거울상 8(`shot_l` `pass_l` `volley_l` `strafe_r` `gk_dive_l` `slide_tackle_l` `spin_move_l` `shoulder_r`).
- 대신 트는 줄은 이제 없다 — 검수에서 `punch1`(191 잽) · `punch2`(193 훅)를 사서 만들고, `header` 와 `gk_dive_r` 은 산 원본을 가공해 다시 만들었다 (구매 기록 `manifest/clips_review.json`).
- `index.json` 132줄. `check.mjs` · `coverage.mjs` · `loadtest.mjs` · `timing.mjs` 통과 (살펴볼 것 1건: 옛 `launched`).
- 판: `docs/img/anim_<묶음>.webp` 12장, `.work/_sheets/<클립>.png`, 원본 전체 `.work/_sheets/raw/raw_<번호>.png`, 검수 때 새로 찍은 판 `.work/_review/`.

### 산 뒤에 더한 칸 (overrides.json · index.json)

| 칸 | 어디 | 뜻 |
|---|---|---|
| `ev: [[초, 이름, 부위]]` | overrides | 손으로 적는 이벤트에 부위를 붙이면 그 순간의 자리 · 방향도 `pts` 에 잰다 (예: `sp_stomp` 의 `land`, `sp_rapid` 의 `hit` 둘) |
| `turn` | overrides | 몸을 Y 축으로 더 돌린다. 수 = 처음 0 → 끝 그 각(`spin_move` 49°), `[[초, 도], …]` = 키를 따라 |
| `dy` | overrides | 몸 전체를 위아래로 옮긴다 (m). 원본이 땅속에 잠겼을 때 (`whirl` 1.22) |
| `air: 1` · `noAuto: ['air']` | overrides | 뜀이 여럿 잡힐 때 가장 높은 것만 `takeoff/land` 로 · 뜀 통계를 싣지 않는다 |
| `bad: true` · `why` | overrides | 못 쓸 동작 — 만들지 않고 `fallback` 클립으로 대신하는 줄을 넣는다 |
| `air` | index | `{t:[도약, 착지], apex 골반 최고 높이 m, rise, tApex}` — 뜨는 클립에 자동으로 |
| `dive` | index | `{dir:[x, z], dist m, t, reach 초}` — kind `save` 이고 뜨는 클립에 자동으로. 거울상 줄은 `dir` 의 x 가 뒤집힌다 |
| `bad` · `why` | index | 대신 트는 줄이 "아직 안 삼"이 아니라 "못 쓸 동작" 일 때 |

### 검수에서 더한 칸 (모두 안 적으면 예전과 같다)

| 칸 | 어디 | 뜻 |
|---|---|---|
| `aim` | overrides → index `aim: 각(도)` | `true` 또는 `{deg, in:[초,초], out:[초,초], hold, min}`. 타격 순간 부위가 움직이는 **수평 방향이 +Z(캐릭터의 앞)** 가 되게 몸과 골반이 간 길을 Y 축으로 돌려 굽는다. 클립의 처음과 끝은 앞을 보고(0°), `in` 구간에 돌고 `out` 구간에 되돈다 (180° 에 가까우면 끝은 한 바퀴를 마저 돈다). `turn` 과 함께 쓸 수 없다. 쓰는 곳: `sp_overhead` 176° · `overhead_kick` −167° · `sp_volley` 105° · `sp_spin` −80° · `sp_heel` 105° · `sp_rapid` 41° · `header` −51° |
| `roll` · `pitch` | overrides | 골반을 세계 Z · X 축으로 기울인다 `[[초, 도], …]` (roll + = 머리가 캐릭터의 오른쪽 −X 로). 선 자세를 옆으로 눕힐 때 — `gk_dive_r` |
| `bend` | overrides | 윗몸(척추 3마디 + 목)을 앞으로 숙인다 `[[초, 도], …]` (+ = 앞). 각을 0.3 · 0.25 · 0.2 · 0.25 로 나눠 건다 — `header` 의 이마 찍기 |
| `dy` (키) · `dx` | overrides | `dy` 를 `[[초, m], …]` 로 적으면 키를 따라 몸을 올리고 내린다 (`gk_dive_r` 이 바닥까지 내려가는 길). `dx` 는 옆으로 |
| `walk` | overrides | 제자리걸음 원본을 몸이 보는 쪽(`turn`)으로 정말 나아가게 한다: m/s 또는 `[[초, m/s], …]` |
| `pose` | overrides | 뼈 하나를 덧돌린다 `[[뼈, 축 0–2, [[초, 도], …]], …]` |
| `pts[].rv` | index | 그 순간 클립에서 뺀 이동의 속도 `[x, 0, z]` m/s (0.3 m/s 이상일 때만). `pts[].dir` · `spd` 는 이것을 **더한 세계 기준** 값이다 — 날아차기 · 다이빙 헤더 · 슬라이딩 태클처럼 몸이 가면서 치는 동작에서 공이 나갈 쪽이 맞다. `lib.pointOn()` 도 `rv × 영웅 크기`를 더해 방향을 낸다 |
| `active` | overrides `meta` → index | `[시작, 끝]` 초 — 판정이 살아 있는 구간의 권장값 (`slide_tackle` [0.14, 0.9]) |

런타임: 같은 이름의 접촉점이 여럿이면 `lib.point(이름, ev, i)` · `lib.pointOn(영웅, 이름, ev, i)` 의 `i` 로 고른다 (기본 0).
