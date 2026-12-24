
### 8.3 Standing talk (people of the areas spoken to again; the lines above are said once by their scenes)

```ko
[talk:greta.ranch]
그레타: 불씨 조심해. 울타리는 새로 치면 돼.

[talk:carter.ranch]
수레꾼: 말이 겨우 가라앉았습니다.｜고맙습니다, 나리.

[talk:osvin.yard]
오스빈: 돌은 서두르면 깨지네.｜사람도 그렇고.

[talk:osvin.gate]
오스빈: 문은 이제 됐네.｜아래로 내려가 보게.

[talk:osvin.forge]
오스빈: 기름은 사흘에 한 번일세.｜내 뒤에 올 사람도 그래야 하네.

[talk:hadwin1.forge]
하드윈 1세: 쇠가 식소.｜말은 치면서 합시다.

[talk:hadwin.smithy.wait]
하드윈: …불은 보고 있소. 다녀오시오.

[talk:bran.gate]
브란: 먼저 가시오. 뒤는 내가 보겠소.

[talk:bran.cooling]
브란: 단장님은 검은 쇠를 입으셨소.｜돌진하실 때만 틈이 보이오.

[talk:bran.sun]
브란: 해 무늬요! 거기 세워 주시오!

[talk:bran.village]
브란: 마을이 조용하오.｜…좋은 소리요.

[talk:bran.inn]
브란: 앉으면 잠이 올 것 같소.｜그래서 서 있소.

[talk:smith_son.smithy]
하드윈의 아들: 불은 제가 보고 있습니다.｜아버지는 내일이면 오십니다.

[talk:smith_son.smithy.cut]
하드윈의 아들: 요새 쪽 소리가 멎었습니다.｜…아버지가 늦으십니다.

[talk:smith_son.smithy.pot]
하드윈의 아들: 요새에서 불씨통만 왔습니다.｜…꺼뜨리지 않겠습니다.

[talk:door.inn.cold]
해설: 작은 주막. 불이 꺼져 있다.｜남은 수프가 아직 미지근하다.

[talk:elise.promise.night2]
엘리제: 브란 아저씨 방패에 올라가 봤어요!｜하나도 안 움직여요!

[talk:alberto.church.night2]
알베르토 신부: 그 종자가 살아 있었군.｜…아직 인사도 못 했네.

[talk:sera.road]
세라: 안개는 제가 걷을게요!｜발밑만 조심하세요.
```

**Variants.** Six of these are no keys of their own but a variant that is put **in front of** the list of a key that exists; `ids.tables.variants` gives key and condition: `hadwin.smithy.wait` (of `hadwin.smithy.now`: `p4_pot_given`, `!p4_bran_joined`) · `smith_son.smithy.cut` (`p4_chain_cut`, `!p4_osvin_rung`) · `smith_son.smithy.pot` (`p4_osvin_rung`) · `elise.promise.night2` and `alberto.church.night2` (`p4_inn_night_2`) · `door.inn.cold` (`era:past`, `p4_open`). `piece2_tables.mjs` does not know the word yet: STORY, round 1.

After `ev6_let_go` the son still stands at the street forge of 1697. No hammer sounds there any more; the second of his new lines closes the ring of the fire.

### 8.4 The films (3–8 s; each has a fallback; a touch skips)

| id | s | what is seen | fallback |
|---|---|---|---|
@@FILMS@@

`years over \`bell\`` stays the same three seconds for every crossing. `chain_takes` and the hold are one shot: the camera stays behind the hunter's shoulder, the player holds 「공격」; it ends when he lets go after the last bell stroke (§10.4; 6 s: by itself).

### 8.5 The lessons (one a time, gone with the first success; whole sentences)

Id, title, sentence, the button they point at and the event that ends them: `prompts` in §9. Sixteen, never two in one minute; `clasp` comes back once in every part of Gareth if no charge was met, `bran_push` once at the handover. `let_go` appears only after 「그 불은….」 and the bell, never before. Two texts quote one button only (a panel follows one button): the shield half of `bran_push` was learned with `bran_guard`.

The pad while Bran is played: 공격 · 점프 · 막기 · 버팀 · 교대 · 필살기. Beside a kneeling brother 버팀 turns into 「교대」 and does it too: for twenty minutes his thumb has relieved with that button. As the hunter the skill button is called 「등불」 or 「방패」, whichever face it shows; during the hold the attack button shows the fire-pot and the word 「불씨통」.

### 8.6 Notices, plates, objectives, chronicle, map, 장면 고르기

All in the ids block (§9): `toasts`, `banners`, `objectives`, `chronicle`, `screens`. When a notice shows that no beat names: `pot_first` pushing at the west gate before the pot; `stair_wait` the forge stair of 1697 before tonight's fortress has been seen; `plate_shut` one sun plate alone held for 3 s; `clasp_shut` first blow at Gareth's shut iron; `bran_past` holding the button for Bran in 1697; `no_echo` pressing the great blow as Bran without five rays. Rook's words, the candle's and the bell's are the built ones.

### 8.7 Sounds the beats need

@@SOUNDS@@

---
