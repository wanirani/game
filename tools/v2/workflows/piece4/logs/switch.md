- 12:33 SWITCH starts. Step 1 DONE: fixtures/story_piece2.json frozen from the untouched data (tree a24925c, story_check 1 and 2 clean before); story_piece1_dump.mjs takes --piece n; story_check compares BOTH fixtures on every run.
- 12:35 Step 2 FIRST HALF. FOR THE AUTHOR OF THE SHEET: `node tools/v2/piece2_tables.mjs --piece 4 --sheet docs/v2/PIECE4.md [--check] [--out /tmp/dir]` gives p4_tables.js + p4_dialogs.js (without --out it writes into src/v2/data; use --out for trials). The ids block has the keys of PIECE2.md section 9; what piece 2's tool decided by hand stands for piece 4 in the ids block under an extra key "tables" { names, who, split, saidOnce, named, moods, unlock, show } (all optional, exact form in the tool's head), a choice in "choiceIn", map places carry their own open / seen, travelling bells their own awake / post / mine / spawn. FIXED NAMES: sequences `ev6_`, talks `p4.`, flags `p4_`, opened by flag `p4_open`, strip `ch5` (ids.banners.ch5) with chapter 5, ending `r4` (ids.endings.r4) with the card `end4` (ids.banners.end4), "boss.attacks": { "gareth": [..] }. Rows of both tools: tools/v2/sheet_pieces.mjs. Without options piece 2's two files come out byte for byte.
- 12:36 Step 2 DONE. The check: `node tools/v2/piece2_sheet_check.mjs --piece 4 [--sheet docs/v2/PIECE4.md] [--verbose]` (exit 0 = every line holds). It holds the sheet against makeStory(2) and fixtures/piece2_ids.json (names of pieces 1+2, frozen today). Not built yet = a note, no fault. Exceptions stand in the ids block: "check": { "bossGroups": [], "freeGroups": [], "wokenElsewhere": [], "shownBy": [], "buttons": ["막기", ...] }. It wants: table of section 2 with the 8 columns of PIECE2 (clock from its first row to its last), 8.1 with "### 8.2" after it, every group named in 5.5, films in 8.4, seven contract headings `### 10.N → \`docs/v2/X.md\` §NN`, docs/v2/piece4/gen_requests.json (sum <= 200), docs/v2/PIECE4_OWNER.md, section 14 may be empty. A map place that replaces a far one says "replaces"; "growth" and "screens.map.rings" may be left out (piece 2's stay). Tried on a tiny sheet; without options the output for piece 2 is identical line for line (also --verbose).
- 12:36 Steps 3 and 4 DONE: game/piece.js PIECES = [1, 2, 4], understands() refuses p4_open / ev6_open under 4; data/p4_tables.js, p4_dialogs.js, p4_events.js (empty, valid) and withFour() in data/index.js. makeStory(1), (2) = their fixtures; makeStory(4) = makeStory(2). PIECE stays 2.
- 12:37 Step 5 written, not yet seen in the browser: END_CARDS in game/piece.js (r2 -> end2, r4 -> end4) read by chapter.js and storyhost.js; MUSIC rows; BRIGHT; PLACES in nightfx; title MORE = pages 4장, 5장 (scenes4.json is there and empty).
- 12:39 Step 6 DONE: askPiece()/nothingYet() in sheet_pieces.mjs; story_check --piece 4 (chapter 2 walked in the tables of 4, what of chapter 5 no walk plays is a list, an error only with --strict), balance3d (STEPS4 empty), stage_check, cast2_talks, sound_bed_check, title_scenes --chapter 5: all say NOTHING TO TEST YET in one line; --piece 3 stops them (exit 2).
- 12:43 Proofs: story_check 1, 2, 4 OK 0/0; play_seedrun 180/180; new tool tools/v2/piece_open.mjs (title, scenes page, new game, console errors): 1, 2, 4 ALL OK; --third (two trial cards in memory): third tab 5장 stands, card of r4 reads end4.
- 12:48 Real sheet tried in a copy (deleted): check without FAIL, tables written, title and r4 card right. Sheet check now also takes a goal bell by its map place; greta and chain_smith taken out of fixtures/piece2_ids.json (BODIES registered them today).

## REPORT

SWITCH, round 0 (12:31-12:50 UTC). All paths under /home/user/game. PIECE stays 2.

STEPS
1 Freeze DONE: tools/v2/fixtures/story_piece2.json; story_check compares makeStory(1) and (2) with their fixtures on every run.
2 Sheet tools DONE: piece2_tables.mjs / piece2_sheet_check.mjs --piece 4 [--sheet f] [--out dir]; output for piece 2 identical. On the real PIECE4.md (12:45): no FAIL line; 83 talks, 190 pages written to a trial folder.
3 piece.js DONE: pieces 1, 2, 4; a p4_open save is refused below 4.
4 Tables DONE: data/p4_tables.js, p4_dialogs.js, p4_events.js (empty), withFour() in data/index.js. makeStory(4) = makeStory(2).
5 Switches DONE except HOUSE (CALL's): END_CARDS, music rows, BRIGHT, nightfx, title pages as a list.
6 Tools DONE: all seven take 4 and print NOTHING TO TEST YET; --piece 3 exits 2.
7 Chain lines below; --list: 46 / 56 / 61 checks for 1 / 2 / 4.

NUMBERS
story_check 1, 2, 4: 0 errors, 0 warnings (story_walk2 for 2 runs inside it: 300/300 wanderers reach r2). play_seedrun 180/180. New tools/v2/piece_open.mjs (title, scenes page, new game): 1, 2, 4 no console error.

LOOKED AT MYSELF
Scenes page of 2; of 4 with two trial cards (fold_open, phone2): third tab stands. With the sheet's tables in a copy: title reads 「5장 — 새벽의 서약」, card of r4 reads end4.

DEPARTURES
Shared tools/v2/sheet_pieces.mjs. Music picked from scores, not heard. forge_past in BRIGHT is a guess. I took models that BODIES had already registered (bran, greta, chain_smith ...) out of fixtures/piece2_ids.json by hand.

EDITS FOR OTHERS
CALL, src/v2/ui/model.js: after HOUSE add `export const PLANS = { convent: HOUSE, forge: FORGE };` (FORGE in HOUSE's shape, boxes from PIECE4 4.2). :173 `over = /^r[24]_end$/.test(st.state.objective)`. :178 `house: two && a && PLANS[place(a.id)] ? X.sections?.[place(a.id)] ?? null : null, plan: a ? PLANS[place(a.id)] ?? null : null,`. ui/mapview.js: drop the import in :7, first line of house2 `const HOUSE = m.plan;`. Not tried.
src/v2/game/anchors.js:65: regex `/^(rosehill|convent|inn|west|forge)/`.
src/v2/game/ambience.js:49 add `west_now: 'west_now', west_past: 'west_past', forge_now: 'forge_now', forge_past: 'forge_past'`; :52 add `gareth: ['boss_gareth', 'p4_gareth_sent']`; BEDS rows for the four areas.
Main session, tools/v2/release/chain.mjs, after line 46:
const real5 = { log: (s) => /NOTHING TO TEST YET|NOT WALKED/.test(s) ? 'chapter 5 is not tested' : true };
if (PIECE > 3) {
  add('story4', 'node', 1, 300, ['node', T + 'story_check.mjs', '--piece', '4', '--strict'], real5);
  add('sheet4', 'node', 1, 120, ['node', T + 'piece2_sheet_check.mjs', '--piece', '4']);
  add('tables4', 'node', 1, 120, ['node', T + 'piece2_tables.mjs', '--piece', '4', '--check']);
  add('fights4', 'node', 1, 900, ['node', T + 'balance3d.mjs', '--piece', '4', '--mode', 'fights'], real5);
  add('open4', 'page', 2, 600, () => ['node', T + 'piece_open.mjs', '--pieces', '1,2,4', '--out', S('open4')]);
}

CONTRACT
Sequences ev6_*, talks p4.*, flags p4_*, chapter: 5, strip ch5, api.end('r4') -> end4. Tables only through piece2_tables; sequences by hand in p4_events.js. Land both together: tables alone make story_check --piece 4 red (269 errors). Fights: STEPS4 in balance3d. Scene cards: title_scenes --chapter 5 -> scenes4.json/.webp.

NOT GOOD YET
No walk of chapter 5 (story_walk4.mjs), so story4 and fights4 stay red until written; no bot or stage check of it in the chain. title_scenes, cast2_talks for 4 only tried empty.

5장을 넣을 자리를 마련했고, 지금까지의 1장부터 4장까지는 점검에서 예전과 똑같이 나왔습니다.
5장의 이야기와 장소는 아직 게임에 들어 있지 않으며, 다음 차례에서 만들어 넣습니다.
