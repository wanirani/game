// 환경 키트 — 재질 표. docs/v2/ENV_KIT.md §3
// tex: 텍스처 이름. B 가 이미 올리는 다섯 장(flag·block·brick·wood·dirt)은 그대로 다시 쓰고, 키트 전용 여섯 장(k_*)은 assets/v2/env/ 에 있다.
// tile: 무늬 한 번이 차지하는 세계 길이. tint: 색 배율. reg: 잡동사니 아틀라스(k_trim) 안의 조각 이름 (반복하지 않는다).
const px = (x, y, w, h) => [(x + 0.5) / 512, (y + 0.5) / 512, (x + w - 0.5) / 512, (y + h - 0.5) / 512];
/** k_trim.webp 안의 조각 (tools/v2/envkit_tex.py atlas_trim 과 같은 배치) → [u0, v0, u1, v1] */
export const TRIM = {
  timber: px(4, 4, 248, 248), glass: px(260, 4, 120, 120), glassDark: px(388, 4, 120, 120),
  straw: px(260, 132, 120, 120), metal: px(388, 132, 120, 120), cloth: px(4, 260, 120, 120), coal: px(132, 260, 120, 120),
  white: px(272, 400, 224, 96),
};
/** 키트가 새로 받는 텍스처 (파일 = assets/v2/env/<이름>.webp). repeat = 반복 + 밉맵 */
export const KIT_TEX = { k_cobble2: { repeat: true }, k_cobworn: { repeat: true }, k_rubble: { repeat: true }, k_thatch: { repeat: true }, k_soil: { repeat: true }, k_cellar: { repeat: true }, k_planks: { repeat: true }, k_bone: { repeat: true },
  k_ashlar: { repeat: true }, k_plaster: { repeat: true }, k_slate: { repeat: true }, k_cobble: { repeat: true }, k_flag: { repeat: true }, k_trim: { repeat: false },
  k_iron: { repeat: true }, k_ironfloor: { repeat: true }, k_soot: { repeat: true }, k_fort: { repeat: true }, k_forgeart: { repeat: false }, k_coals: { repeat: true },   // PIECE 4 (lane IRON, tools/v2/envkit_iron_tex.py): forge and fort; forgeart = the chapter's one pack (iron.js ART)
  k_art: { repeat: false },   // PIECE 2: the convent's pictures (props9.js)
  '../props4/props_atlas': { repeat: false },   // PIECE 4: the fort and its forge = assets/v2/props4/props_atlas.webp
  '../props2/props_atlas': { repeat: false },   // PIECE 2 (DRESS): the convent's furniture = assets/v2/props2/props_atlas.webp, 1024 x 512
  '../props/props_atlas': { repeat: false } };   // 구운 소품 아틀라스 = assets/v2/props/props_atlas.webp (이름이 env 폴더 기준 상대 경로다)
export const KMATS = {
  props4: { tex: '../props4/props_atlas', tile: 1, tint: [1, 1, 1] },
  props2: { tex: '../props2/props_atlas', tile: 1, tint: [1, 1, 1] },
  props: { tex: '../props/props_atlas', tile: 1, tint: [1, 1, 1] },          // 구운 소품 아틀라스 (baked.js — uv 는 묶음에 들어 있다)

  // 벽
  ashlar: { tex: 'k_ashlar', tile: 250, tint: [0.84, 0.85, 0.97] },          // 다듬은 돌 쌓기
  rubble: { tex: 'brick', tile: 210, tint: [0.8, 0.76, 0.86] },              // 거친 돌 (B 의 facade)
  stone: { tex: 'k_block', tile: 256, tint: [0.88, 0.88, 0.98] },              // 큰 돌 (단상·옹벽·계단)
  trimstone: { tex: 'k_block', tile: 170, tint: [1.08, 1.05, 1.1] },           // 밝은 마감 돌 (모서리돌·띠·창틀·갓돌)
  plaster: { tex: 'k_plaster', tile: 300, tint: [0.98, 0.9, 0.8] },          // 회벽
  slate: { tex: 'k_slate', tile: 190, tint: [0.78, 0.8, 0.98] },             // 지붕 돌기와
  // 바닥
  cobble: { tex: 'k_cobble', tile: 150, tint: [0.8, 0.8, 0.9] },          // 조약돌 길
  flags: { tex: 'k_flag', tile: 300, tint: [0.86, 0.86, 0.96] },             // 판석
  moss: { tex: 'flag', tile: 240, tint: [0.72, 0.8, 0.8] },                  // 이끼 낀 돌 (B 의 cobble 텍스처에 초록빛)
  slabs: { tex: 'flag', tile: 240, tint: [0.76, 0.78, 0.92] },                // 갈라진 큰 판석 (v1 손그림 타일 그대로 — 골목)
  dirt: { tex: 'dirt', tile: 340, tint: [1.05, 0.98, 0.95] },
  // WORLD 구역이 더한 재질 (tools/v2/world_tex.py — ENV_KIT.md §12)
  cobble2: { tex: 'k_cobble2', tile: 170, tint: [0.84, 0.84, 0.94] },       // 잔돌 포장 (광장)
  cobworn: { tex: 'k_cobworn', tile: 210, tint: [0.9, 0.86, 0.84] },         // 닳고 진흙에 묻힌 길 가운데
  fieldstone: { tex: 'k_rubble', tile: 200, tint: [0.86, 0.84, 0.92] },      // 막돌 쌓기 (굵은 회반죽) - THINGS (11-29, ENV_KIT 25.6): coursed rubble in pale lime mortar (a new painted tile, about 10 stones by 13 courses); tile 280 -> 200: a stone is 19 x 15 px, the hero's head (the old tile's stones were as large as his chest)
  thatch: { tex: 'k_thatch', tile: 150, tint: [0.92, 0.88, 0.8] },           // 초가 지붕
  soil: { tex: 'k_soil', tile: 300, tint: [1.0, 0.96, 0.9] },                // 묘지 흙 + 마른 풀
  cellar: { tex: 'k_cellar', tile: 220, tint: [0.96, 1.0, 1.02] },           // 젖은 지하 돌
  planks: { tex: 'k_planks', tile: 150, tint: [1.0, 0.95, 0.9] },            // 낡은 널
  bone: { tex: 'k_bone', tile: 120, tint: [1.0, 0.98, 0.94] },               // 해골 더미 (납골 벽감)
  charred: { tex: 'k_trim', reg: 'timber', tile: 150, tint: [0.3, 0.27, 0.27], grain: true },   // 탄 나무 (들보 조각을 검게)
  // PIECE 2 (ENV_KIT 27): the convent's own materials - whitewash over brick, hollow clay tile; the hill's dry grass
  lime: { tex: 'k_lime', tile: 290, tint: [0.98, 0.96, 0.95] },
  claytile: { tex: 'k_tile', tile: 176, tint: [0.98, 0.94, 0.94] },
  chess: { tex: 'k_chess', tile: 330, tint: [0.9, 0.92, 1.0] },                // CONVENT-A: black and bone squares (55 each) - chapel, table hall, mirror room
  quarry: { tex: 'k_quarry', tile: 340, tint: [0.98, 0.95, 0.95] },           // burnt clay floor tiles (42 each) - cloister, corridor, sick room
  sod: { tex: 'k_sod', tile: 330, tint: [0.92, 0.95, 0.98] },
  // the convent's pictures and what they stand on (props9.js, tools/v2/convent_art.py): one sheet; the lime wall of 1697; the chapel's inlaid floor (8 x 8 tiles of 30); the thin old bricks under fallen plaster
  art: { tex: 'k_art', tile: 1, tint: [1, 1, 1] },
  wall97: { tex: 'k_wall97', tile: 300, tint: [1, 0.97, 0.93] },
  rosetile: { tex: 'k_rosetile', tile: 240, tint: [1.05, 1.0, 1.0] },
  oldbrick: { tex: 'k_oldbrick', tile: 146, tint: [1.0, 0.97, 0.96] },
  // PIECE 4 (ENV_KIT 28): the forge under the fort and the fort itself. FOLDS names one alone, k_soot, for its smallest strips: else they are drawn with their own pictures
  ironwall: { tex: 'k_iron', tile: 236, tint: [1.0, 1.0, 1.04] },              // riveted plates, rust run down from the bolts (a course is 59 high)
  livecoals: { tex: 'k_coals', tile: 150, tint: [1, 1, 1] },                  // living coals (forgegen.js; drawn as light)
  ironfloor: { tex: 'k_ironfloor', tile: 216, tint: [1.0, 1.0, 1.02] },        // worn floor plates, 72 square
  sootstone: { tex: 'k_soot', tile: 232, tint: [1.0, 1.0, 1.03] },             // big soot-black blocks (a course is 46 high)
  fortstone: { tex: 'k_fort', tile: 260, tint: [0.7, 0.68, 0.68] },            // 1697: pale new dressed stone (a course is 43 high)
  fortburnt: { tex: 'k_fort', tile: 260, tint: [0.5, 0.48, 0.5] },             // tonight: the same stone after the fire
  forgeart: { tex: 'k_forgeart', tile: 1, tint: [1, 1, 1] },                    // banner, half sun, the seven plates
  copper: { tex: 'k_trim', reg: 'metal', tile: 70, tint: [1.5, 0.82, 0.5] },
  coalbed: { tex: 'k_trim', reg: 'coal', tile: 46, tint: [0.62, 0.6, 0.66] },  // cold coal
  slag: { tex: 'k_trim', reg: 'coal', tile: 70, tint: [0.95, 0.8, 0.74] },
  // 나무
  wood: { tex: 'wood', tile: 128, tint: [1.2, 1.02, 0.88] },
  darkwood: { tex: 'wood', tile: 128, tint: [0.66, 0.52, 0.46] },
  // 아틀라스 조각
  timber: { tex: 'k_trim', reg: 'timber', tile: 150, tint: [0.92, 0.84, 0.8], grain: true },   // 어두운 참나무 (들보·문틀)
  glass: { tex: 'k_trim', reg: 'glass', tile: 44, tint: [1.5, 1.32, 1.1] },                     // 불 켜진 납선 유리 (emis 로 쓴다)
  glassDark: { tex: 'k_trim', reg: 'glassDark', tile: 44, tint: [1.1, 1.15, 1.3] },
  straw: { tex: 'k_trim', reg: 'straw', tile: 70, tint: [1.0, 0.95, 0.85] },
  metal: { tex: 'k_trim', reg: 'metal', tile: 60, tint: [0.8, 0.82, 0.92] },
  cloth: { tex: 'k_trim', reg: 'cloth', tile: 80, tint: [1, 1, 1] },
  coal: { tex: 'k_trim', reg: 'coal', tile: 40, tint: [1.7, 1.3, 1.0] },
  white: { tex: 'k_trim', reg: 'white', tile: 1e6, tint: [1, 1, 1] },
};

// ───────────── WORLD-2: folding small materials (fewer draw calls per chunk - docs/v2/ENV_KIT.md 18) ─────────────
/** average colour of each texture as the scenes load it (0..1; a TRIM piece by its name): keeps the look when a material is drawn with another texture */
export const TEX_AVG = {
  wood: [0.238, 0.22, 0.219], dirt: [0.278, 0.258, 0.24], flag: [0.498, 0.471, 0.418], block: [0.386, 0.394, 0.393], k_block: [0.386, 0.394, 0.393], brick: [0.237, 0.25, 0.262],
  k_planks: [0.341, 0.282, 0.249], k_soil: [0.274, 0.24, 0.198], k_flag: [0.462, 0.455, 0.44], k_ashlar: [0.436, 0.438, 0.45], k_rubble: [0.442, 0.422, 0.395], k_cobworn: [0.307, 0.27, 0.225], k_slate: [0.3, 0.331, 0.395],
  timber: [0.329, 0.235, 0.162], k_sod: [0.38, 0.34, 0.23], k_lime: [0.75, 0.72, 0.66], k_tile: [0.43, 0.28, 0.22], k_chess: [0.42, 0.41, 0.39], k_quarry: [0.5, 0.35, 0.28],
  k_coals: [0.426, 0.185, 0.145], k_iron: [0.33, 0.306, 0.298], k_ironfloor: [0.376, 0.357, 0.345], k_soot: [0.314, 0.306, 0.314], k_fort: [0.737, 0.706, 0.643],
  k_art: [0.31, 0.25, 0.21], k_wall97: [0.77, 0.75, 0.7], k_rosetile: [0.43, 0.33, 0.26], k_oldbrick: [0.43, 0.36, 0.31],
};
/**
 * [texture, the most triangles it may have in one chunk to be folded, look-alike materials in order of preference].
 * When a chunk holds that texture with no more triangles than the limit, its faces are drawn with the first look-alike whose texture the chunk uses
 * anyway (and which is not itself small): one draw call less for that chunk. Colour is kept by the ratio of the two textures' average colours.
 */
export const FOLDS = [
  ['wood', 1000, ['planks', 'timber']],        // VERIFY-LOOK: was 460; the new crates, stalls and well took Eshville and the tower over it (two draws more in the street, 34 of 32)
  ['dirt', 120, ['soil', 'cobworn', 'slabs', 'flags', 'stone']],
  ['flag', 130, ['flags', 'stone']],
  ['k_ashlar', 90, ['stone', 'fieldstone']],
  ['brick', 120, ['fieldstone', 'stone']],
  ['k_flag', 100, ['slabs', 'stone']],          // a short strip of flagstones beside mossy slabs
  ['k_slate', 12, ['stone', 'fieldstone']],     // a sliver of slate (a prop's little roof): a whole house roof stays slate
  ['k_soot', 20, ['stone']],                  // PIECE 4: a strip of soot stone (12 triangles in the hub, 6 on the stair) cost a draw each at the rail
];
/** counts = Map('chunk|texture' -> triangles) from a counting pass -> { chunk: { texture: look-alike material name } } */
export function foldPlan(counts) {
  const per = {}, plan = {};
  for (const [k, n] of counts) { const i = k.indexOf('|'), c = k.slice(0, i); (per[c] ?? (per[c] = {}))[k.slice(i + 1)] = n; }
  for (const c of Object.keys(per)) {
    const T = per[c], small = new Set(FOLDS.filter(([t, max]) => T[t] > 0 && T[t] <= max).map(([t]) => t));
    for (const [t, , subs] of FOLDS) {
      if (!small.has(t)) continue;
      const s = subs.find((m) => { const x = KMATS[m].tex; return x !== t && T[x] > 0 && !small.has(x); });
      if (s) (plan[c] ?? (plan[c] = {}))[t] = s;
    }
  }
  return plan;
}
/** the material M drawn with look-alike S: S's texture, tile and piece; M's tint (also a tint given per call) times the colour ratio */
export function foldMat(M, S) {
  const a = TEX_AVG[M.reg ?? M.tex], b = TEX_AVG[S.reg ?? S.tex], cl = (v) => Math.max(0.5, Math.min(1.9, v));
  return { ...S, tint: M.tint, mul: a && b ? [cl(a[0] / b[0]), cl(a[1] / b[1]), cl(a[2] / b[2])] : [1, 1, 1] };
}
