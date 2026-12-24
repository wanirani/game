# THE INN ON THE LAST NIGHT (main session, 24 December, 16:12 UTC) - item 5 of FORGE-B, done
- src/v2/world/inn.js: from `p4_hammer_home` on (and for ever after) a fifth place at the end of the table by the door: the big bowl (props10.js suppertable: places row `[u, 0, null, 1.4]`, the fourth number = how big), its steam (anchor steam_4), an oak chair with a red cushion (`oakchair`, env/forgegen2.js) at (252, 262), looking at the table, solid 40 x 44. Nobody sits in it.
- His sign in chalk on the boards (`chalksun`, r 34) at (279, 66): the middle of the trigger `inn_post` (234, 34, 90 x 60). Bran stands at (206, 62) until `p4_inn_night_2`. The hunter who takes the post stands ON the sign: the film `asleep` can end on it.
- A CHAMBER beside the room for the film `asleep` (behind the west wall, x -300 to -40, z 200 to 420; built only from `p4_hammer_home` on; its door in the west wall at z 252 to 336 is shut before that night and ajar after it, solid all the time): a bed (`innbed`), a stool with a candle, a small window with the red moon (`sidepane`), an oak frame (`oakframe`), a near wall that is black from outside (`innerwall`), all in env/forgegen2.js. After `p4_inn_night_2` the row `bran` sits asleep there (pose `asleep` = clip sit_asleep: his shield lies on his knees; people.js POSE has the word now).
- THE FILM, tried on fold_open and phone2 (/tmp/claude-0/v4/yard/n6.jpg), for films4.js as it stands (HOLD):
  asleep: () => [
    [4.4, [150, 92, 268], [70, 78, 282], [-224, 62, 306], [-222, 56, 311], { on: (d) => { const p = d.sc.people.byId('bran'); if (!p) return; d.host._place(p, -216, 318); p.y = 0; p.a3.dx = 0.96; p.a3.dz = -0.28; p.hx = 0.96; p.hz = -0.28; p.act = 'sit_asleep'; } }],
    [3.6, [60, 128, 330], [96, 118, 300], [262, 66, 74], [268, 70, 72]],
  ],
  The second picture wants the hunter on the chalk sun (279, 66), looking out. The step `setFlag p4_inn_night_2` comes after the film, so `until` takes Bran away only then: no second Bran at the door.
- Seen: /tmp/claude-0/v4/yard/n1.jpg, n6.jpg. The trigger's id is `bran_post`, as in the sheet.
