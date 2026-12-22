# 목소리 40줄을 게임에 넣을 때 (코드를 읽고 적은 것, 아직 시험하지 않음)

1. mp3 40개를 `assets/audio/voice/` 로 옮기고 `node tools/manifest.mjs`. 이름 · 찾기 · 미리 받기는 이미 맞는다. `roster.json` 은 그대로.
2. `src/audio/matchfx.js` `_special`(537행 근처): 목소리를 먼저 부르고 그 끝 시각까지 낮춘다. `const end = this._voice(ev.by,'shout',0.12,ev.id); this.duck(DUCK.cutin, Math.max(len + 0.2, end ? end - this.ac.currentTime + 0.1 : 0));` 줄은 2.35초까지, 컷인은 더 짧은 것이 많다.
3. `src/audio/voice.js` `_playFile`(239행 근처): 영웅마다 지금 나는 소리를 들고 있다가 골 · 필살기 줄이 시작되면 0.06초에 줄이고, 긴 줄이 나는 동안 맞는 소리는 건너뛴다(HERO_GAP 0.4초라 겹칠 수 있다).
4. 한국어 자막이 화면에 거의 없다: `special.quote` 는 30틱 이상의 큰 컷인에만, `hero.voice.{shout,goal,hit}` 은 어디에도 없다. 목소리 파일이 날 때 영웅 이름 + 대사를 `src/ui/notices.js` 의 자막 칸(`_say`)에 띄운다. 해설 설정과 따로.
5. 크기: 경기 소리 묶음이 이 379 KB 를 빼고도 3457 KB 로 한도 3072 KB 를 넘었다(대부분 음악). 음악 비트레이트나 길이를 줄여야 한다.
6. `asset_specs.json` 의 voice 는 종류 셋에 maxSec 하나(2.5)라 기합 · 맞음의 1.5초를 도구가 막지 못한다. `voice_goal` 을 나누면 된다.

값: 12.16 크레딧, 녹음 108개 + 엔진 시험 6개. 배역 · 고른 까닭은 `voices.json`, 귀로 확인할 줄은 `preview/voices_list.txt` 의 ? 표시.
