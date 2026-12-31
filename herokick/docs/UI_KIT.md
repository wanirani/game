# 메뉴의 한 벌 (k2)

메뉴 화면을 만들거나 고치는 사람이 읽는 문서입니다. 시험판 6(2026-12-23)부터 게임의 모든 화면이 이 한 벌로 되어 있고, 그 앞의 메뉴와 부품은 지웠습니다. 모양은 `css/k2.css`가, 동작은 `src/ui/stagekit.js`가 맡습니다. 실제로 완성된 예는 메인 메뉴(`src/ui/screens/menu.js`, `css/menu.css`)입니다.

## 1. 네 가지 규칙

1. **하얀 판은 "지금 누르면 되는 것"에만 씁니다.** 고른 줄, 고른 칸, 결정 판이 여기에 해당합니다. 장식에는 흰색 면을 쓰지 않습니다. HUD의 점수 칸과 이름표만 예외입니다.
2. **기울기(16.699도, 탄젠트 0.3)는 그림을 자르는 선에만 씁니다.** 표, 칸, 막대, 이름표는 반듯하게 그리고, 글자는 기울이지 않습니다.
3. **고른 영웅만 제 색으로 보여 줍니다.** 나머지는 흑백(`gray/`)이나 두 색조(`duo/`) 그림을 씁니다. 한 화면의 강조색은 `--c` 하나입니다.
4. **상자를 두르지 않습니다.** 테두리, 둥근 모서리, 빛 번짐, 그러데이션 단추, 줄무늬를 쓰지 않고 1px 선(`--rule`)과 빈자리로 묶음을 나눕니다.

## 2. 화면 하나를 만드는 방법

```js
return ui.screen({ k2: 'picture' | 'dense' | 'dialog', name, back, build(s, kit) { … } });   // Promise<닫힐 때의 값>
```

`build`는 화면의 뿌리 요소 `s`와 부품을 만드는 `kit`을 받습니다. 화면이 돌려주는 값은 흐름(`flow.js`)과의 약속입니다. 모양을 고칠 때도 `value`나 `press()`가 돌려주는 값은 그대로 둡니다.

| 항목 | 뜻 |
|---|---|
| `name` | 화면의 이름입니다. 시험 도구가 이 이름으로 화면을 찾으므로 바꾸지 않습니다. |
| `cls` | 이 화면만의 클래스입니다. 예: `'k2-cup'` |
| `tint` | 강조색입니다. 팀 id, `'#rrggbb'`, `{ colors: [첫째, 둘째] }` 가운데 하나를 줍니다. |
| `back` | 뒤로 갔을 때 돌려줄 값입니다. `null`이면 뒤로 갈 수 없습니다. |
| `onBack(kit)` | 화면 안에서 한 단계 물러나야 할 때 씁니다. `undefined`를 돌려주면 화면이 닫히지 않습니다. |
| `focusKey`, `focus` | 처음 고를 칸을 열쇠나 번호로 정합니다. |
| `onNav(dir, kit)` | 방향 입력을 먼저 받습니다. `true`를 돌려주면 기본 동작을 하지 않습니다. |
| `onAlt(kit)` | Tab 글쇠와 패드 Y 버튼의 일입니다. |
| `shown(how, kit)` | 화면이 보인 직후에 부릅니다. |
| `overlay: true` | 경기 위에 뜨는 화면입니다(일시정지). 칼날 없이 바로 뜹니다. 글이 읽히도록 `kit.bg(null)`로 왼쪽을 어둡게 합니다. |
| `strike(value)` | 닫힐 때 `{ hero, name }`을 돌려주면 영웅 일격으로 바뀝니다. 메인 메뉴만 씁니다. |

### 2.1 그림 틀 (`picture`)

비스듬한 칸에 영웅이 서는 화면입니다. 메인 메뉴, 팀 고르기, VS, 결과, 설정, 조작법에 씁니다.

```js
import { t } from '../text.js';
import { crest } from '../stagekit.js';
import '../text_front.js';

export default (ui, { value = 'kor' } = {}) => {
  const ids = ui.ctx.data.listTeams().map((x) => x.id);
  let pick = value;
  return ui.screen({
    k2: 'picture', name: 'teamselect', cls: 'k2-team', back: null, onBack: () => null,
    build(s, kit) {
      kit.bg('night');
      kit.bar(t('team.titleHome'));
      const hero = kit.hero(430, { size: 1.24, eye: 0.3 });          // 왼쪽 아래 모서리가 430u 인 비스듬한 칸
      kit.strip(ids.map((id) => ({ key: id, label: kit.ctx.data.getTeam(id).name, paint: (box) => crest(kit.ctx, box, id) })),
        ids.indexOf(pick), (i, quiet) => { pick = ids[i]; hero.set(kit.ctx.data.getTeam(pick).captain, pick, quiet); });
      kit.act(t('common.ok'), { press: () => pick });
    },
  });
};
```

### 2.2 촘촘한 틀 (`dense`)

반듯한 줄과 표로 이루어진 화면입니다. 표, 단계, 계약, 소식, 컵, 드림팀의 영웅 벽에 씁니다.

```js
return ui.screen({
  k2: 'dense', name: 'career_league', cls: 'k2-league', back: 'home', tint: club,
  build(s, kit) {
    kit.bg('desk', 'deep');
    const bar = kit.bar('리그', { note: '1시즌' });
    kit.coin(bar, 1250, '냥');
    const list = kit.list('k2-left', { pick: true, onPick: (i) => show(i) });      // 고른 줄이 하얗게 되는 목록
    players.forEach((p) => kit.row(list, { key: p.id, label: p.name, end: p.power }));
    kit.table(kit.el('div', 'k2-right', s), [{ label: '팀', left: true }, { label: '승점' }], rows);
    kit.act('고르기', { press: () => players[list.at].id });
    kit.subs([{ label: '지우기', key: 'del', press: () => { kit.ask({ title: '지울까요?', body: '되돌릴 수 없습니다.' }).then((yes) => { if (yes) remove(); }); } }]);
  },
});
```

## 3. 부품

| 부품 | 부르는 법 | 알아 둘 것 |
|---|---|---|
| 바탕 | `kit.bg(name, shade)` | `name`은 `key_<이름>.webp`의 이름이나 `assets/` 아래의 경로입니다. `null`이면 그림 없이 어둡게만 합니다. `shade`는 `''`(왼쪽이 어둡다), `'flat'`, `'deep'`, `'low'`입니다. |
| 위 띠 | `kit.bar(title, { note })` | 돌아가기 단추는 `back`이나 `onBack`이 있을 때 저절로 생깁니다. 오른쪽 끝에는 `bar.end()`나 `kit.coin(bar, 값, 이름)`으로 넣습니다. |
| 이름표 | `kit.tabs(bar, names, at, (i, quiet) => …)` | Q·E, LB·RB, 누름, 옆으로 밀기로 바뀝니다. 내용은 `list.clear()` 뒤에 줄을 다시 놓습니다. 처음 내용은 직접 한 번 그립니다. |
| 결정 판 | `kit.act(label, { value 또는 press, sfx, disabled, wide })` | 언제나 오른쪽 아래에 있습니다. 나중에 바꿀 때는 `it.set({ label, disabled })`를 부릅니다. |
| 곁 단추 | `kit.subs([{ label, key, value 또는 press }])` | 결정 판의 왼쪽에 놓입니다. |
| 목록 | `kit.list(자리, { pick, go, onPick, parent })` | `pick`은 고른 줄이 하얗고 결정 판으로 확정합니다. `go`는 줄을 누르면 바로 들어갑니다. 둘 다 없으면 설정 줄입니다. 넘치면 굴러가고 고른 줄을 따라갑니다. |
| 줄 | `kit.row(list, { label, note, end, key, value 또는 press, disabled, onFocus, choice })` | 더 넣을 것은 `it.el`에 붙입니다. |
| 값 고르기 | `choice: { options, at, onChange(v, i), as }` | 다섯 개까지는 칸을 모두 펼치고, 여섯 개부터와 퍼센트는 화살표가 됩니다. 화살표는 누르고 있으면 되풀이됩니다. |
| 띠 | `kit.strip(items, at, (i, quiet) => …)` | 팀이나 경기장처럼 한 줄로 고르는 것입니다. |
| 표 | `kit.table(parent, cols, rows)` | 자기 줄은 `me: true`, 흐린 줄은 `low: true`입니다. `set(rows)`로 다시 채웁니다. |
| 막대 | `kit.meter(parent, v, add)` | 값은 0에서 1까지입니다. `add`는 늘어난 몫이고 `--c`로 칠합니다. 오른쪽에서 자라는 막대는 `'k2-meter-r'`를 줍니다. |
| 영웅 칸 | `kit.hero(x, { size, eye, nudge, flip })` | `set(영웅, 팀, quiet)`으로 바꿉니다. `x`는 u 단위의 수나 함수입니다. |
| 영웅 앉히기 | `kit.seat(img, hero, 높이, cx, cy, flip)` | 얼굴이 (cx, cy)에 오도록 놓습니다. 단위는 px입니다. |
| 유니폼 | `kit.shirt(parent, { kit: { colors, pattern }, name, no, w })` | `set({ name, no })`로 바로 고쳐집니다. |
| 글쇠 | `kit.key(parent, 'Enter')` | |
| 묻는 창 | `kit.ask({ title, body, yes, no })` 또는 `{ cells, back }` | 화면이 떠 있는 채로 묻습니다. 안전한 답이 먼저 골라져 있습니다. |
| 직접 만든 칸 | `kit.group(node, { axis, follow, wrap, onPick })`와 `kit.item(el, { group, key, press })` | 칸 모양이 특별한 화면(대진표, 영웅 벽, 이름 자판)에 씁니다. `axis: 'free'`는 화면에서의 위치를 보고 움직입니다. 글쇠로 고른 표시는 `k2-item` 클래스를 주면 밑줄로 나옵니다. |

### 3.1 화면들이 함께 쓰는 조각

비슷한 것이 필요하면 새로 만들지 말고 아래의 것을 불러옵니다.

| 조각 | 자리 | 하는 일 |
|---|---|---|
| `Clash`, `faceOf`, `facesOf`, `markOf`, `dreamMark` | `src/ui/clash.js` | 두 팀이 부딪치는 화면입니다. 두 팀의 색이 비슷하면 한쪽의 색을 바꾸고, 문장이나 표식을 그립니다. 두 팀이 다 정해진 화면은 언제나 `facesOf`로 색을 얻습니다. 그래야 팀 고르기와 대결 화면의 색이 같습니다. 드림팀의 문장은 팀 색 방패에 다섯 모 별입니다. |
| `fitText(node, max, min)` | `src/ui/clash.js` | 자리를 넘는 글을 13px까지만 줄입니다. |
| `nameLines(parent, tag, cls, name)` | `src/ui/stagekit.js` | 긴 영웅 이름을 두 줄로 씁니다. "1세"와 "2세"는 이름 옆에 작게 붙습니다. |
| `sidesOf(data, cfg)` | `src/ui/sides.js` | 경기 설정에서 두 팀의 이름, 색, 다섯 선수를 얻습니다. 구단끼리면 실제로 입는 옷의 색입니다. |
| `scoreLine`, `statTable` | `src/ui/screens/result.js` | 점수 줄과 기록표입니다. 결과와 하프타임이 함께 씁니다. |
| `keepScore` | `src/ui/screens/pause.js` | 경기 위에 뜨는 화면에서 점수판만 남기고 HUD를 감춥니다. |
| `plateOf(색)` | `src/ui/hud.js` | 팀 색으로 판을 칠할 때의 바탕색과 글자색입니다. HUD와 격돌 막대가 씁니다. |
| `tintOf(club)`, `shirtOf`, `bodyOf`, `attrRow`, `lookRows` | `src/ui/screens/career_parts.js` | 도전 모드의 구단 색, 유니폼, 경기의 몸 그대로인 선수, 능력치 줄, 외형 고르기입니다. |
| `toast(ui, 글, 'good' 또는 'warn' 또는 'bad')`, `saveSign` | `src/ui/toast.js` | 오른쪽 위에서 내려오는 알림과 저장 표시입니다. 탭과 레벨 사이의 빈 곳에 뜨므로 제목과 표를 덮지 않습니다. 알림이 떠 있는 동안에는 저장 표시를 감춥니다. 누름을 막지 않습니다. |
| `ui.confirm({ title, body, yes, no })` | `src/ui/index.js` | 화면이 없을 때도 쓸 수 있는 예 또는 아니요 창입니다. 화면 안에서는 `kit.ask`를 씁니다. |

`press()`가 돌려주는 값의 뜻은 다음과 같습니다. 어떤 값이면 그 값으로 화면을 닫고, `undefined`이면 화면에 머물고, `false`이면 흔들리면서 거절하는 소리가 납니다.

확인(Enter, A)은 고른 칸에 할 일이 있으면 그 일을 하고, 없으면 결정 판을 누릅니다. 따라서 설정 줄에서 확인을 누르면 결정 판이 눌립니다. 결정 판이 없는 화면에서는 값이 하나 넘어갑니다.

그 밖에 자주 쓰는 함수는 `kit.sfx(이름)`, `kit.close(값, 'go' | 'back' | 'cut')`, `kit.after(ms, fn)`, `kit.onClose(fn)`, `kit.onLay(fn)`, `kit.enter(요소, 'row' | 'pic' | 'left' | 'right' | 'up' | 'down' | 'fade')`, `kit.waitFor(약속)`, `kit.alive()`입니다. 시간을 재는 일은 `setTimeout` 대신 `kit.after`를 써야 화면이 닫힌 뒤에 실행되지 않습니다.

## 4. 스타일시트를 쓰는 방법

- **클래스 이름은 모두 `k2-`로 시작합니다.** 화면만의 것은 `k2-<화면>-<이름>`으로 씁니다. 예: `k2-cup-col`. 짧은 이름(`mid`, `row`)은 다른 화면과 부딪칩니다. `tools/check.mjs`가 이 규칙을 확인합니다.
- **규칙은 화면의 클래스 아래에 씁니다.** 예: `.k2-cup .k2-left { width: calc(640 * var(--u)); }`
- **크기는 `calc(n * var(--u))`로 씁니다.** 1u는 1000×609 화면의 1px입니다. 글자는 `max(13px, …)`, 누르는 자리는 `max(44px, …)`로 아래를 막습니다.
- 세로가 480px 이하인 폰은 `@media (max-height: 480px)`에서 고칩니다. 폰에서는 화면이 약 952×440u이고, 작은 폰에서도 폭이 960u 아래로 줄지 않습니다(대신 1u가 작아집니다).
- 글이 서는 왼쪽 끝은 `--edge`, 오른쪽 끝은 `--edger`입니다. 두 값에는 노치의 자리가 이미 들어 있습니다.
- `k2-left`와 `k2-right`는 목록과 자세한 내용의 기본 자리입니다. 오른쪽 아래의 결정 판 자리에는 아무것도 놓지 않습니다.
- `ui.screen`을 거치지 않는 판(하프타임, HUD)은 뿌리에 `k2-vars` 클래스를 주면 같은 색과 크기를 씁니다.
- 줄여 쓰는 클래스로 `k2-cut`(제목 글꼴), `k2-num`(숫자), `k2-sm`(작은 글), `k2-hd`(묶음 제목), `k2-plate`(어두운 판)가 있습니다.

| 시트 | 화면 |
|---|---|
| `css/menu.css` | 메인 메뉴, 팀 고르기, VS |
| `css/match_menus.css` | 경기장, 경기 설정, 공, 로딩, 일시정지, 하프타임, 결과 |
| `css/modes.css` | 컵, 드림팀, 수련, 설정, 조작법 |
| `css/career.css` | 도전 모드. 이 시트는 도전 모드만 받으므로 `cr-` 클래스와 `toast.js`를 다른 화면이나 HUD에서 쓰지 않습니다. `check.mjs`가 막습니다. |
| `css/hud.css`, `css/hudhelp.css`, `css/touch.css`, `css/notices.css` | 경기 HUD |

이 시트들은 `src/core/sheets.js`에 이미 등록되어 있습니다. 새 시트를 만들지 말고 여기에 씁니다.

## 5. 화면이 바뀌는 움직임

`src/ui/blades.js`가 모든 새 화면에 똑같이 붙입니다. 화면은 따로 할 일이 없습니다.

| 갈래 | 언제 | 설계한 시간 |
|---|---|---|
| 앞으로 | `value`나 `press()`로 닫았을 때 | 약 202ms |
| 뒤로 | 뒤로 가기로 닫았을 때 | 약 186ms |
| 영웅 일격 | 메인 메뉴에서 모드로 들어갈 때 | 약 322ms |
| 제자리 | `how: 'cut'`으로 닫았을 때 | 0ms |

- 칼날이 화면을 덮은 뒤에, 새 화면의 그림이 풀리거나 120ms가 지나면 열립니다. `kit.bg`와 `kit.pic`은 저절로 기다립니다. 다른 준비를 기다려야 하면 `kit.waitFor(약속)`을 씁니다.
- 바뀌는 동안의 누름은 하나를 기억했다가 새 화면에서 실행합니다. 손가락과 마우스에는 두 가지 예외가 있습니다. 글쇠와 패드에는 없습니다.
  - 두 번 두드린 것의 두 번째는 버립니다. 누른 뒤 320ms 안의 것, 그리고 같은 자리(48px 안)를 420ms 안에 다시 누른 것입니다(`blades.js`의 `TWICE_MS`, `ECHO_MS`). 그래서 "결정"을 두 번 두드려도 한 화면만 넘어갑니다.
  - 앞 화면에서 누르고 있던 손을 새 화면에서 떼는 것은 누름이 아닙니다(`stagekit.js`의 `click` 리스너).
- 앞으로 갈 때의 흰 번쩍임은 불투명도 0.45에서 시작해 100ms 동안 사라집니다.
- `kit.seat`로 고른 영웅의 그림이 아직 오지 않았으면 앞의 그림을 어둡게 남겨 두고, 오면 바꿉니다. 빈 칸을 보이지 않습니다.
- 번쩍임 줄이기를 켰거나 기기가 움직임 줄이기를 요청하면 번쩍임과 일격이 사라지고 조용히 바뀝니다. 화면에서 번쩍임을 직접 만들 때는 `calmMode(ctx)`를, 움직임을 만들 때는 `anim()`을 씁니다. `anim()`은 움직임 줄이기를 스스로 지킵니다.
- 묻는 창이 떠 있는 동안 밑의 화면은 붙잡힌 상태(`held`)입니다. 새 화면은 그 위에 놓여야 하므로 `place()`의 이 조건을 지우지 않습니다.

## 6. 그림

그림은 `assets/ui/menu/`에 있습니다. 파일을 넣거나 뺀 뒤에는 `node tools/manifest.mjs`를 실행해야 합니다.

| 경로 | 내용 | 함수 |
|---|---|---|
| `key_<이름>.webp` | 바탕: night, dawn, town, desk, locker, training, tunnel | `kit.bg('desk')` |
| `night_<팀>.webp` | 팀 색의 밤 경기장 아홉 장 | `nightPath(team)` |
| `big/<영웅>.webp` | 큰 영웅 열세 명 | `kit.seat`가 고릅니다. 없는 영웅은 `cutins/`의 그림을 씁니다. |
| `duo/<영웅>.webp` | 팀 색의 두 색조 마흔 장 | `duoPath(id)` |
| `gray/<영웅>.webp` | 메인 메뉴의 흑백 여섯 장 | `grayPath(id)` |
| `logo.webp`, `ball.webp` | 메인 메뉴의 로고와 공 | |

컵의 바탕은 `assets/ui/trophy.webp`, 경기장 그림은 `assets/ui/pitch_<경기장>.webp`입니다. 그림을 굽는 방법과 크기는 `tools/pipeline/ui/README.md`에 있습니다.

- 큰 그림은 메뉴가 쉬는 동안 하나씩 미리 받습니다(`warmIdle`). 팀 고르기에서는 `warmTeams(ctx, [옆 팀들])`로 이웃을 먼저 받습니다.
- 주소를 직접 쓰지 말고 `kit.pic`, `kit.setPic`, `src(ctx, path)`를 거칩니다. 그림이 없는 환경에서도 화면이 멈추지 않습니다.
- 실행 중에 `mix-blend-mode`나 `filter`로 색을 입히지 않습니다. 색을 입힌 그림을 씁니다.

## 7. 글

`src/ui/text.js`는 타이틀이 받는 파일이므로 고치지 않습니다. 새 글은 담당 파일에 쓰고, 화면 모듈의 맨 위에서 그 파일을 불러옵니다.

| 파일 | 화면 |
|---|---|
| `src/ui/text_menu.js` | 메인 메뉴 |
| `src/ui/text_front.js` | 팀 고르기부터 결과까지 |
| `src/ui/text_modes.js` | 컵, 드림팀, 수련, 설정, 조작법 |
| `src/ui/text_hud.js` | HUD |
| `src/data/career/text_career.js` | 도전 모드 |

새 열쇠는 그 파일의 `NEW`에 적고 `t('열쇠')`로 읽습니다. 이미 있는 열쇠의 글은 그 열쇠가 적힌 자리에서 고칩니다. 같은 열쇠를 두 곳에 두지 않습니다. 플레이어에게 보이는 한국어는 이 파일에만 쓰고, 화면 코드에는 쓰지 않습니다.

글꼴 파일에는 게임에 나오는 글자만 들어 있습니다. 새 글자가 생기면 `tools/pipeline/ui/fonts.py`로 다시 굽고 `cover.py`로 빠진 글자가 없는지 확인합니다.

사람 이름에 글꼴의 기본 묶음에 없는 글자가 있을 수 있습니다. 플레이어가 지은 이름을 보일 때는 `rareFont(ctx, 이름)`(`src/ui/rarefont.js`)을 부릅니다. `kit.shirt`는 스스로 부릅니다.

## 8. 하지 않는 것

- 둥근 모서리, 두꺼운 테두리, 금박 틀, 붓글씨를 메뉴와 HUD에 쓰지 않습니다. 붓글씨와 금박은 타이틀과 필살기 컷인에만 있습니다.
- `index.js`, `flow.js`, `sheets.js`, `text.js`, `stagekit.js`, `k2.css`를 화면 하나 때문에 고치지 않습니다.
- `index.html`, `boot.js`, `title.js`에서 이 한 벌을 불러오지 않습니다. 타이틀의 크기 예산을 넘습니다.
- `<style>`과 `style="…"`을 쓰지 않습니다. 값은 `element.style.setProperty`로 넣습니다.
- 영웅의 이름을 줄임표로 자르지 않습니다. 긴 이름은 `twoLines(name)`으로 두 줄로 나눕니다.
- `document`에 글쇠 사건을 직접 달지 않습니다. 키보드와 패드는 `menu:nav`를 거쳐 `onNav`로 들어옵니다.
- 화면을 닫을 때 `ui._close`를 부르지 않습니다. `kit.close`를 부릅니다.

## 9. 확인하는 방법

세 기기에서 모두 봅니다: 1000×609(dpr 2, 터치), 1280×720(키보드와 패드), 844×390(폰). `?screen=<이름>`으로 화면을 바로 열 수 있습니다.

1. 글자는 13px 이상, 누르는 자리는 44px 이상, 대비는 4.5 이상이어야 합니다.
2. 가장 긴 이름(미나모토노 요시쓰네, 마르쿠스 아우렐리우스, 레오나르도 다 빈치)이 잘리지 않아야 합니다.
3. 화면의 모든 일을 글쇠, 패드, 손가락으로 각각 할 수 있어야 합니다.
4. `node tools/check.mjs --require M4`, `node tools/static_check.mjs`, `node tools/shot.mjs --preset smoke`를 통과해야 합니다. 도전 모드를 고쳤다면 `node tools/career/flow_proof.mjs --size all`도 돌립니다.
