# 목소리 40줄을 게임에 넣을 때

전체 순서는 `README.md` 의 "게임에 넣는 순서"를 따른다. 여기에는 목소리에만 해당하는 내용을 적는다.

1. mp3 40개를 `assets/audio/voice/` 로 복사하고 `node tools/manifest.mjs` 를 실행한다. `voice.js` 의 `hero()` 가 `voice/sp_<필살기 id>` 와 `voice/<영웅 id>_<종류>` 를 이미 찾으므로 이름과 `roster.json` 은 바꾸지 않는다.
2. `code/audio_files.patch` 가 두 가지를 처리한다. 필살기 대사와 골 대사가 나는 동안에는 음악이 4 dB 낮아진다(`matchfx.js` `_voice`). 같은 영웅의 앞 소리는 골 대사나 필살기 대사가 시작될 때 지워지고, 긴 대사가 나는 동안에는 맞는 소리를 내지 않는다(`voice.js` `_heroFile`).
3. 아직 하지 않은 일: 한국어 자막이 화면에 거의 나오지 않는다. `special.quote` 는 큰 컷인에만 나오고 `hero.voice` 의 대사는 어디에도 나오지 않는다. 목소리 파일이 날 때 영웅 이름과 대사를 `src/ui/notices.js` 의 `_say` 로 띄우면 프랑스어 대사의 뜻이 전달된다.
4. 아직 하지 않은 일: `tools/pipeline/asset_specs.json` 의 voice 는 길이 한도가 하나(2.5초)뿐이어서 기합과 맞음의 한도 1.5초를 도구가 검사하지 못한다. `voice_goal` 을 따로 두면 된다.

크레딧은 12.80이다. 처음 제작에 12.16, 검수 뒤 강감찬 재녹음에 0.64가 들었다. 배역과 고른 까닭은 `voices.json` 에, 귀로 확인할 대사는 `preview/voices_list.txt` 에 ? 표시로 적었다.
