# 메뉴 그림과 글꼴 굽기

새 메뉴(`assets/ui/menu/**`)의 그림을 우리 초상 · 컷인에서 만든다. 유료 호출은 없다. 파이썬은 PIL 과 numpy 가 있는 것이면 된다(이 컴퓨터에서는 `/opt/hk-venv/bin/python`).

```
P=/opt/hk-venv/bin/python; U=tools/pipeline/ui
$P $U/art.py hero <영웅 id>          # 새 영웅: 두 색 초상 (--big 이면 큰 그림도)
$P $U/art.py team <팀 id>            # 새 팀 한 벌: 밤 바탕 + 다섯 명의 초상 + 주장의 큰 그림
$P $U/art.py big                     # 큰 그림 열셋 (주장 여덟 + 메뉴에 서는 다섯)
$P $U/art.py duo|gray|night|pitch|key|shirt [id …]    # 한 가지만
$P $U/ball.py                        # 주 메뉴의 공
$P $U/fonts.py                       # 화면 글꼴 (글을 더해 음절이 모자랄 때)
$P $U/cover.py                       # 게임의 글자가 글꼴에 다 있는가 (모자라면 종료 코드 1)
$P $U/glyph.py texts.json            # 화면에 나온 글자가 글꼴에 다 있는가
```

새 영웅이나 팀은 먼저 `src/data/roster.json` 에 있어야 하고, `assets/portraits/<id>.webp` 와 `assets/cutins/<id>.webp` 가 있어야 한다.
주장이 바뀌거나 새 팀이 생기면 `src/ui/menupics.js` 의 `BIG` 과 `SLAB` 에도 적는다. 그림을 더한 뒤에는 `node tools/manifest.mjs` 를 돌려야 게임이 새 파일을 안다.
팀 색 사다리는 `common.py` 의 `DUO` · `NIGHT` 표에서 읽고, 표에 없는 팀은 roster 의 팀 색에서 짓는다. 노랑 · 주황 팀은 눈으로 보고 표에 한 줄 적는 편이 낫다.

## 원본의 자리

| 무엇 | 자리 (모두 git 에 없음) | 바꾸는 환경 변수 | 없으면 |
|---|---|---|---|
| 컷인 원본 2720 x 1536 | `tools/pipeline/.work/inbox/<나라>/<영웅>/cutin.png` | `HK_INBOX` | 1280 컷인을 1.6배로 키운다(무르다. 경고를 적는다) |
| 바탕 일곱 · 셔츠 · 공의 원본 PNG | `tools/pipeline/.work/inbox/menu/{night,dawn,town,desk,locker,training,tunnel,shirt,ball}.png` | `HK_MENU_RAW` | `night` 는 실린 `key_night.webp` 로 대신한다. 나머지는 멈춘다 |
| Wanted Sans TTF | `tools/pipeline/.work/fonts_src/wanted-sans-1.0.3/package/fonts/ttf` | `HK_WANTED` | 멈춘다 |
| fontTools · brotli | `tools/pipeline/.work/pylib` | `HK_PYLIB` | 멈춘다 |

바탕과 공 · 셔츠 원본은 장부 `L0595` · `L0596` 의 job 번호로 다시 받을 수 있다. 나오는 곳은 `HK_MENU_OUT` 으로 바꿀 수 있다(시험할 때).

## 큰 영웅 그림 (`big/`)

- 원본을 가운데 16:9 로 잘라(2720 x 1530) 그대로 webp 로 담는다. 구도는 `assets/cutins/<id>.webp` 와 화소까지 같으므로 얼굴 자리 값(`assets/cutins/focus.json`)을 그대로 쓴다. 키우지도, 날 세우지도 않는다.
- 태블릿(1000 x 609, dpr 2)에서 필요한 높이는 주 메뉴 1534, 팀 고르기 1400, 설정 1462, 대결 1828 화소다. 대결 화면만 1.2배 늘어난다.
- 열셋의 합은 2.83 MB, 상한은 3.0 MB 다. 넘으면 도구가 멈춘다. 한 장을 펼치면 메모리 16.6 MB 이므로 열셋을 한꺼번에 펼쳐 두지 않는다.
- 유료 확대는 쓰지 않았다. 원본이 이미 화면의 화소 수와 같아서 더 얻을 것이 없고, 얼굴이 바뀔 위험만 있다.

## 동료 초상의 크기

`duo` 는 768(마흔 명 1.77 MB, 한 팀에 넷씩만 받는다), `gray` 는 1024(여섯 장 0.42 MB)로 굽는다. 태블릿(dpr 2)에서 주장 옆에 서도 무르지 않은 크기다. 512 보다 크면 1024 원본(`portrait.png`)에서 굽는다. 더 작게 줄이려면 `--size` 를 준다.

## 글꼴

원본은 npm 꾸러미 `wanted-sans` 1.0.3 이다(SIL OFL 1.1). 라이선스 글은 `assets/fonts/LICENSE-wanted-sans.txt` 에 있다. 원본 30 MB 는 저장소에 넣지 않는다.

```
mkdir -p tools/pipeline/.work/fonts_src/wanted-sans-1.0.3 && cd tools/pipeline/.work/fonts_src
npm pack wanted-sans@1.0.3 && tar xzf wanted-sans-1.0.3.tgz -C wanted-sans-1.0.3
pip install --target ../pylib fonttools brotli
```

굽는 일은 `tools/pipeline/menu_fonts.py` 가 한다. `fonts.py` 는 원본의 자리만 찾아 그것을 부른다. 이때 `src/ui/rarefont.js` 의 드문 음절 표도 함께 새로 적힌다.
