# VERIFY 5, LOOK. Began 00:42:24 UTC, box ends 01:27. Tree /tmp/claude-0/v4/verify5_tree (frozen). Scratch /tmp/claude-0/v4/verify5/look.
- 00:46 read common, round5, verify3b, the four reports. Queue 1 runs: 13 places new and app 1 (rel8), Bran's strips, foes' blows.

## FINDINGS (worst first)
- 00:47 STOPPED BY THE OWNER'S WORD. Nothing had been judged yet.

# SECOND START 00:59:05 UTC, box ends 01:44. Same frozen tree. Pictures new/ of the first start are kept (13 places).
- 01:00 queue 2 runs: foes' blows of chapter 5, Bran's strips, app 1 pictures, blows of chapters 1 and 4.
- 01:01 point 1/4, 13 places new looked at large (new/*.jpg): none ends in black, nobody floats. NIT L-n1 cooling room (2400,1960): two stubs of chain (3 links each) end in the open air above the south portcullis near the camera (wall cut away there). NIT L-n2 same room: the middle leg of the wooden frame stands in the water of the middle trough.
- 01:01 point 3: smith_hammer, rolf_blow, rolf_chop, ian_blow in strips: iron at the body at the count, front foot on the floor, wind-up reads. Good.
- 01:02 **L1 (SMALL, but he would ask "why is that so odd?"; it is in app 1 too)**: Bern's thrown COALS burst as the bride's ROSE PETALS and thorns, with the bride's sound ('bride.burst'). Seen: blow/bern_bern_coals.jpg, pictures 8 to 15 (dark red hearts round his feet), enlarged look/z5.jpg. File src/v2/game/nightfx.js, _mark(), line 98: the branch `ph === 'burst' && own` serves every floor mark, whoever laid it.
  Edit: old `} else if (ph === 'burst' && own) { const R = m.r / 60;`
        new `} else if (ph === 'burst' && own && m.atk?.coals === true) { this.forge.coalburst?.(m); this._s('molten_drop', m); }   // Bern's coals: embers and slag, not the bride's petals`
            `else if (ph === 'burst' && own) { const R = m.r / 60;`
  and in src/v2/game/forgefx.js beside `event(name, a, b) {` a small method with what lies there already:
        `coalburst(m) { const fx = this.sc.fx; if (!fx) return; fx.particles.emit(DROPS, m.x, m.y + 8, m.z, 0, 1, 0, 1, m.y); fx.particles.emit(CHIPS, m.x, m.y + 8, m.z, 0, 1, 0, 1, m.y); fx.quads.ground(K.RING, m.x, m.y + 1.2, m.z, m.r, m.r, 0, 0.4, EMBER, 0.55, 1.22, 0, 0, 1, 0, 0, 0.01); fx.light(m.x, m.y + 40, m.z - 10, 260, EMBER, 1.2, 0.3, 0, 0); }`
  Proof: blow_look.mjs --ch5 <saves> --only bern. (Written by reading; not run: I may not edit.)
- 01:02 point 3, chapter 5: ian_blow2, dit_push, bern_blow, bern_coals, loren_run, loren_blow, markus_blow 1-3 looked at: iron or shield at the body at the count, feet on the floor. Good. Beside him Loren's run carries body and head through Bran's plate shield for 0.1 s (loren_run pictures 11-15; begun from touching distance by the tool: at a real distance not seen yet).
- 01:02 point 2, corridor (look/bl): the change, the ram, the way through the fire, the last fire's great blow: he reads against the fire in every picture, nobody twice, no page errors.
- 01:04 point 2, Bran in the yard (look/strips): idle, run, turn, stop, guard, guard walk, ram into a heavy one, blows 1 to 3 looked at large. Good: he runs with weight, the hammer stays behind the shield when he guards and walks, no white ball in the bump any more (item g, Bran's half: both bodies seen in every picture). Captain's third part (bl): change, charge held and thrown back, parry: clear.
- 01:04 L2 (NIT, new in app 2): Bran's blow out of the jump reaches 130 px round his landing, but the only thing to see there is the ordinary little ring of a landing (about 45 px wide when it counts) at his feet. A soldier 102 px away flashes and reels with 40 px of empty air between him and the shield (look/z6.jpg, strips/jump.jpg pictures 6 and 7). Edit, src/v2/game/index.js line 1051: old `const hard = sc._fallV < -900;` new `const hard = sc._fallV < -900 || h.move?.snd === 'bran.land';` (the heavy landing's own ring, dust and small shake; it is there already). Proof: bran_strips.mjs --only jump. Not run by me.
- 01:04 the fall, a heavy hit, the run into a blow, the parry with the riposte: good; the end of the fall is being photographed longer.
- 01:05 item e, the card of the corridor on the page of scenes: Bran whole behind his shield, hammer up, between two flames, nothing in front of him: PASS. The nine cards of chapter 5 read well.
- 01:05 Bran's fall to the end, the plant, the bell's bronze ring, the shoving match with the captain (won and lost), the throw: feet on the floor, shield against armour, nobody inside the other: PASS.
- 01:07 **L3 (IMPORTANT, new in app 2, seen in the yard; arena pictures follow): the great blow near a wall loses its knights.** The sun stands 80 px before the wall, the knights run on until 34 px before it: from 1.7 s they are BEHIND the sun's sheet. What is left are glass shields with black cut triangles in them and three helmet tips hanging in the air (look/z7.jpg). Cause: src/v2/game/dawnshow.js line 61. Edit under test, see below.
