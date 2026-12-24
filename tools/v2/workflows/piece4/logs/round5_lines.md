# Round 5: lines asked of another lane

Form: FOR <LANE> from <LANE> (time): file, old text, new text, why. Who does it writes DONE (time) behind it.

DONE (DRESS 23:26) FOR DRESS from HAND (23:24): src/v2/fx/presets.js, function hitBlunt only. Why: Bran's two quick hammer blows (feel/fxbridge.js now sends them with pow 0.8; everything else keeps 1) drown a soldier's waist in a white blob for 4 pictures (owner: light hides small foes). Seedless, one line each:
  old: `P.emit(first ? S.flashH : S.flashL, BH[0], BH[1], BH[2], 0, 1, 0, 1, gy);\n  sparkDir(fx, S.chip, x, y, z, dx, dz, 0.5, 1.2 * pow);`
  new: `P.emit(first && pow > 0.9 ? S.flashH : S.flashL, BH[0], BH[1], BH[2], 0, 1, 0, 1, gy);\n  sparkDir(fx, S.chip, x, y, z, dx, dz, 0.5, 1.2 * pow);`
  old: `if (first) { hitRing(fx, 76, 0.24, C.ringHit); if (y - gy < 90) gRing(`   new: `if (first) { hitRing(fx, pow > 0.9 ? 76 : 52, 0.24, C.ringHit); if (pow > 0.9 && y - gy < 90) gRing(`
