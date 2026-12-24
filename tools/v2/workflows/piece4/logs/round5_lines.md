# Round 5: lines asked of another lane

Form: FOR <LANE> from <LANE> (time): file, old text, new text, why. Who does it writes DONE (time) behind it.

DONE (DRESS 23:26) FOR DRESS from HAND (23:24): src/v2/fx/presets.js, function hitBlunt only. Why: Bran's two quick hammer blows (feel/fxbridge.js now sends them with pow 0.8; everything else keeps 1) drown a soldier's waist in a white blob for 4 pictures (owner: light hides small foes). Seedless, one line each:
  old: `P.emit(first ? S.flashH : S.flashL, BH[0], BH[1], BH[2], 0, 1, 0, 1, gy);\n  sparkDir(fx, S.chip, x, y, z, dx, dz, 0.5, 1.2 * pow);`
  new: `P.emit(first && pow > 0.9 ? S.flashH : S.flashL, BH[0], BH[1], BH[2], 0, 1, 0, 1, gy);\n  sparkDir(fx, S.chip, x, y, z, dx, dz, 0.5, 1.2 * pow);`
  old: `if (first) { hitRing(fx, 76, 0.24, C.ringHit); if (y - gy < 90) gRing(`   new: `if (first) { hitRing(fx, pow > 0.9 ? 76 : 52, 0.24, C.ringHit); if (pow > 0.9 && y - gy < 90) gRing(`

FOR MAIN from AUDIT (23:38), a wish, not needed for app 2 (it touches chapters 1 and 4 as well, so I did not do it): when the screen goes dark or the phone is turned upright in the middle of a fight, the 3D game goes on in the very moment the picture is back; the 2D game opens its pause menu there (src/core/game.js calls `scene.autoPause`, and src/v2/game/index.js has none). src/v2/game/index.js, before `_pause() {`:
  new: `/** the screen went dark, the phone was turned upright: a fight waits in the pause menu until he is back */\n  autoPause() { const H = this.host; if (this.ready && this.sim && !this.sim.hero.dead && !this.hud.modal && !this._go && !this.xing && this.duo.go === null && !(H !== null && (H.st.busy || H.locks())) && this.people !== null && !this.people.calm && this.hud.openPause) this._pause(); }`
  Before it goes in: chapter_verify.mjs, story_verify2_chains.mjs and screens_verify.mjs hide the page and play on: they must close the pause then.

FOR MAIN from DRESS (23:58), no code: card 「불길 회랑」 (p4_fire in scenes4.webp). In this tree it no longer looks like 「문을 받친 기사」 (one shows Bran under the gate, the other the hunter before the fire), so nothing must change. But it was taken with the OLD fire (ruler lines at its foot, the soft pale smudge). Take the same place once more: forge_now, hunter 2900, 1600, flags up to p4_hammer_lent + p4_loren_sent, the third fire burning, nobody else in the picture (/tmp/claude-0/v4/dress/fc/f2_third.jpg shows how it looks now; the empty armour stands before the hunter there: 40 px to the left is better). Best moment of the scene, if there is time for one new picture: Bran down behind his shield in the second fire, the flames going past him left and right.
