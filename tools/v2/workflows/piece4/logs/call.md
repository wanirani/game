# LANE CALL log
12:33 UTC start (box to 15:03). Read round0, brief, frame, ground_build.
- 12:45 UTC step 1-3 rules: src/v2/play/ally.js + call lines of sim.js; play_seedrun 180 of 180 equal. Next: call_rules_test.mjs
- 12:46 UTC tools/v2/call_rules_test.mjs: 52 of 52 (600 yards, 2,000 random runs, 600 ledgers, garbage 1,700 -> 530 B a tick)
- 12:50 wheel.js, pad.js, model.js, allyshow.js and the lines in index.js are written; looking at them next
- 12:59 the call and the wheel run in the real page by a real thumb (tools/v2/call_look.mjs --plan check: 12 of 12 on fold_open); looked at: strip of the call, a great blow, his going; the open wheel on fold_open and phone2 with a thumb drawn in. Rule changed: the thumb down/away or back = nobody, also before a first choice (call_rules_test 52/52)
- 12:58 ui_check 2732/0, thumb_check 24/0 (both presets), seedrun 180/180
- 13:06 e.fell (small foes on their back 1.3 s): my half in ally.js; the two edits outside my files as call_requests.patch (applies; looked at in a copy of the tree). call_rules 52/0, seedrun 180/180, play_rules 350/0. Lessons, keyboard (S held + arrow) and a sun mark (7 s and more, free) seen in the page with the story on
- 13:20 looked: left-handed wheel, phone2 strip, great blow (light slimmer, foe readable); fonts --check passes; garbage of the settled page: one caller 8.4 KB a frame, two callers running
- 13:31 final run on the last files: call_rules 52/0, seedrun 180/180, call_look check 12/12 on both presets, ui_check 2732/0, thumb_check 24/0; garbage 9-22 KB a frame; 26 draws, 112k triangles while he stands

## REPORT
LANE CALL, round 0. Steps 1-7 of the brief are built and run in the real page. PART inside steps 2, 3 and 6, as marked.

BY STEP
1 ally record, callers, callWho, own rest per person: DONE.
2 Bran called: DONE in the rules. PART in the picture: small foes only stagger until the patch below is applied. The chain haul is a hook only.
3 sun marks: DONE as rules, tried with a mark set by hand (he stood 7 s, free, onMark told). No area has marks yet. The kneeling-knight side is tested in the rules only.
4 wheel, 5 button: DONE, touch, left-handed and keyboard (S held + arrow).
6 body: DONE; he has only a contact spot, no cast shadow, until the patch.
7 lessons: DONE, both seen on the screen.

NUMBERS (final files)
play_seedrun 180/180 equal. call_rules_test 52/0 (2,000 random runs). ui_check 2732/0. thumb_check 24/0. call_look check 12/12 on fold_open and on phone2, real touches. play_rules_test 350/0 (run at 13:05; my rule files have not changed since). Fonts --check passes.
Garbage, whole page after warm-up, KB a frame: Sera only 8.4; two callers 9-14, he stands 12-22, wheel open 9-15 (few, noisy samples; limit 32.8).
One view: 23 draws/86k triangles alone, 30/117k at the landing, 26/112k while he stands.

LOOKED AT MYSELF: strips of the call (both presets), jolt, great blow, going; open wheel with thumb on both presets and left-handed; lessons, keyboard, a mark. The great blow in the pictures was set off by the tool, not by a foe; the rule itself is covered by the test.

DEPARTURES
Bran's bust exists, so the wheel and small faces use it; the half sun is the main icon. Thumb away without a choice = nobody, cell back. After 1.6 s it calls by itself. Small foes are down 1.3 s.

EDITS I NEED
A. tools/v2/workflows/piece4/call_requests.patch (git apply --check passes): motion.js (BRAN): foes with e.fell lie down and get up; game/shadows.js (no owner): his cast shadow. Looked at in a copy of the tree, which I have deleted; no test suite was run with it.
B. sim.js (BRAN): call onGuard(sim,e,atk,'hero') for the hero; clear the ally in reset()/_revive().
C. index.js/SWITCH: load 'bran' with an area when he is a caller; until then the first call may show light without a body. Toast for deny reason 'room': 「브란이 설 자리가 없습니다.」 (now the general one).
D. Story: setCaller('sera+bran') or setCallers([...]) when he joins.

CONTRACT
play/ally.js: sim.setCallers, callWho, chooser, wheel{on,t,pick}, ally{who,on,x,y,z,dirX,dirZ,t,dur,mark,taken,state}, sunMarks rows {x,z,r?,id,y?,dir?,off?}, onMark(id,on). Foe fields: kneelRelief, fell.
Kind hooks: onGuard(sim,e,atk,'ally'), onHaul(sim,e,atk,ally) for attacks with chain:true, onRelief(sim,e,ally).
Inputs: skillHeld, callPick (undefined, -1 or index).
Events: call(hero,who,'start'|'cast'); ally(A,'sign'|'land'|'jolt'|'great'|'shot'|'haul'|'relief'|'go'|'gone',e?); wheel('open'|'pick'|'call'|'cancel'|'cut'|'none',i).
game/allyshow.js AllyShow; ui/wheel.js createWheel. Test page: ?piece=4&callers=sera,bran. Tools: call_rules_test.mjs, call_look.mjs. Pictures: /tmp/claude-0/v4/call/.

AGAINST PIECE4.md (finished after I built; read now, only its call and wheel parts). It differs from my brief or build in: the button words 「등불」/「방패」 (built: 「세라」/「브란」, as my brief says); the lesson texts and keys bran_call, sun_mark, wheel (built: bran, wheel; none for the mark); foes sought within 260 (built 420, BRAN.aim); levels from callLvs.bran (built: constants); toast bran_past in 1697; event payload ally{who,how,id}. I changed none of these; decide in round 1.

STILL NOT GOOD
Never played by hand in a real fight or on the device, nor timed at 120 Hz. onHaul and onRelief have no foe that uses them yet. The bust, small, hides part of the half sun on the button.

이제 등불 단추를 길게 누르면 세라와 브란 중에서 부를 사람을 고를 수 있고, 브란은 방패를 들고 내려와 4초 동안 앞을 막아 줍니다.
작은 적이 뒤로 넘어지는 모습과 브란의 그림자는 다른 갈래의 파일을 고쳐야 해서 아직 들어가지 않았고, 실제 기기에서는 아직 해 보지 않았습니다.
