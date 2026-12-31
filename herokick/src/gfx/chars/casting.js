// src/gfx/chars/casting.js — 선수 정의 → 두상 · 머리 · 수염 · 모양의 고름 (docs/CAREER_SPEC.md 8.1.1). 담당 gfx-chars.
//# allFunctionsCalledOnLoad
//   castOf(def) → pick { face 0–25, hair 0–25, beard 0–8, brow 0–2, marks:[이름], age 0–1, flip 0|1, shape:[-1…1 여덟], asym -1…1, mix:[얼굴, 0–0.5] | null, shade 0–1, own 타고난 머리색 0–7 | null,
//                     top 머리의 색 '#rrggbb' | null(고른 번호의 색), root 눈썹 · 수염 · 뿌리의 색 '#rrggbb' | null }
//   bulkOf(def) → 그릴 때의 몸집, tallOf(def) → 그릴 때의 키를 곱할 값: 멀리서도 저마다 다르게 조금 키운 차이 (규칙은 정의의 값을 그대로 쓴다)
//   oldLook(look) → 옛 몸(generic.glb 의 머리)이 아는 번호로 바꾼 사본: men.bin 이 없을 때와 옷 · 두피의 칠이 쓴다
// 선수 정의만 보는 순수한 해시다: 무작위도, 시각도, 팀도 보지 않는다. 그래서 어느 화면에서나 같은 사람이고, 규칙(career/gen.js)이 뽑는 것은 하나도 바뀌지 않는다.
// 옛 얼굴 0–9 · 옛 머리 0–11 · 옛 수염 0–3 은 저마다 서로 겹치지 않는 닮은 것들(kin)을 거느린다: 한 팀의 다섯이 다른 번호를 받으면(gen.js 의 arrive) 여기서도 겹치지 않는다.
// 내가 만든 선수(kind 'custom')는 고른 번호 그대로다. 고르지 않은 표시나 모양을 얹지 않는다.

import { PEOPLE } from '../../data/career/people.js';

/** 얼굴마다 [갈래, 닮은 옛 얼굴]. men.bin 의 faces 와 같아야 한다 (tools/career/men_check.mjs 가 견준다) */
export const FACE = Object.freeze([
  ['ea', 0], ['ea', 1], ['ea', 2], ['ea', 3], ['ea', 4], ['ea', 5], ['ea', 6], ['ea', 7], ['ea', 8], ['ea', 9], ['ea', 5], ['ea', 1],
  ['eu', 4], ['eu', 1], ['eu', 0], ['eu', 7], ['af', 5], ['af', 8], ['af', 2], ['af', 6], ['la', 0], ['la', 4], ['la', 3], ['me', 7], ['me', 8], ['me', 2],
]);
/** 머리마다 [닮은 옛 머리, 어울리는 갈래, 좌우가 다른가, 머리띠가 놓이는가] */
export const HAIR_OF = Object.freeze([
  [0, 'ea eu la me', 1, 1], [1, 'ea eu af la me', 0, 1], [2, 'ea eu la me', 0, 1], [3, 'ea eu af la me', 0, 1], [4, 'ea eu la me', 1, 1], [5, 'ea eu la', 1, 1],
  [6, 'ea eu la me', 0, 1], [7, 'ea eu la me', 0, 1], [8, 'ea eu la me', 0, 1], [9, 'ea eu af la me', 0, 1], [10, 'af la ea', 0, 0], [11, 'ea eu la me', 1, 1],
  [2, 'ea eu af la me', 0, 1], [5, 'ea la eu', 1, 1], [0, 'ea eu la me', 1, 1], [9, 'la af me ea eu', 0, 1], [10, 'af la', 0, 0], [10, 'af la', 0, 1],
  [7, 'ea eu la me', 0, 1], [6, 'ea eu la me', 0, 1], [8, 'ea eu la me', 1, 1], [11, 'ea eu af la me', 1, 1], [5, 'ea eu la me', 1, 1], [4, 'ea eu la me', 1, 1], [4, 'af la', 0, 1], [1, 'ea eu af la me', 0, 1],
]);
/** 윗머리를 금빛으로 뺀 머리(men.js 가 머리색 위에 금빛을 섞는다): 고르거나 금발인 사람에게만. 검은 머리의 동료가 금발이 되지 않게 */
const BLEACHED = 21;
/** 수염마다 닮은 옛 수염 */
export const BEARD_OF = Object.freeze([0, 1, 2, 3, 3, 2, 2, 3, 1]);

const kinOf = (table, i, d = 0) => (table[i] ? (Array.isArray(table[i]) ? table[i].find((x) => typeof x === 'number') : table[i]) : d);
export const oldLook = (l) => ({ ...l, face: kinOf(FACE, l.face), hair: kinOf(HAIR_OF, l.hair), beard: kinOf(BEARD_OF, l.beard) });

let packs = null;
/** 등의 로마자 성 → 이름 묶음 'ja' | 'en' | 'pt' | 'ar' | 'ko'. 'P. MOORE' 처럼 앞글자가 붙어도 찾는다 */
export function packOf(nameEn) {
  if (!packs) { packs = new Map(); for (const [k, p] of Object.entries(PEOPLE.names)) for (const part of [p.given, p.family]) for (const w of part.split(' ')) packs.set(w.slice(0, w.indexOf(':')), k); }
  for (const w of String(nameEn || '').toUpperCase().split(/[ .]+/).reverse()) if (packs.has(w)) return packs.get(w);
  return 'ko';
}
/** 이름 묶음과 살빛 → 얼굴의 갈래들. 앞의 것을 먼저 쓴다 */
const FAMILY = Object.freeze({
  ko: [null, 'ea', 'ea', 'ea', 'ea la', 'af ea'], ja: [null, 'ea', 'ea', 'ea', 'ea la', 'af ea'], en: [null, 'eu', 'eu', 'eu la', 'af', 'af'],
  pt: [null, 'la eu', 'la eu', 'la', 'la af', 'af'], ar: [null, 'me', 'me', 'me', 'me', 'me af'],
});

function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 0x2C1B3C6D); h = Math.imul(h ^ (h >>> 12), 0x297A2D39);
  return (h ^ (h >>> 15)) >>> 0;
}
const part = (v) => v - Math.floor(v);
/**
 * 머리색의 결: 고른 번호(0 검정 · 1 짙은 밤색 · 2 밤색 · 3 밝은 밤색)마다 [여기까지, 윗머리, 뿌리]. 색의 갈래는 번호가 뜻하던 그대로다 —
 * 검은 머리가 금발이 되거나 은발이 검어지면 하던 저장의 동료가 다른 사람이 된다. 금발 · 붉은 · 회색 · 흰 머리(4 – 7)는 번호의 색을 그대로 쓴다
 */
const K = '#1f1a18', KB = '#2a1f1a', DB = '#33251c', DM = '#3f2c20', MB = '#4b3425', MM = '#5d422a', LB = '#71502f', AB = '#8d6b42', CARAMEL = '#94643a';
const SHADES = Object.freeze([
  [[0.44, K, K], [0.74, KB, K], [1, DB, K]],
  [[0.30, DB, K], [0.66, DM, DB], [1, MB, DB]],
  [[0.36, '#684a2e', MB], [0.70, LB, MB], [1, '#80593a', MM]],
  [[0.32, '#8a6240', MM], [0.68, CARAMEL, LB], [1, AB, LB]],
]);
/** 옛 머리 번호마다 색의 결이 시작하는 자리: 앞에서 비슷해 보이는 짧은 머리(0 · 2 · 4 · 11)의 색을 서로 떼어 놓는다 */
const TONE_AT = Object.freeze([0.54, 0.0, 0.0, 0.3, 0.44, 0.62, 0.2, 0.7, 0.1, 0.35, 0.0, 0.64]);
const clip = (v, a, b) => Math.max(a, Math.min(b, v));
const real = (def) => !def || def.kind === 'custom' || !def.id;
export const bulkOf = (def, build) => { const b = Number(build) || 1; return real(def) ? build : clip(1 + (b - 1) * 1.5 + (hash(def.id + '|' + (def.nameEn || '') + '|bulk') / 4294967296 - 0.5) * 0.10, 0.86, Math.max(1.17, b)); };
export const tallOf = (def) => { const h = Number(def && def.height); return real(def) || !h ? 1 : clip(1.785 + (h - 1.785) * 1.3, 1.66, 2.0) / h; };
const PLAIN = Object.freeze([0, 0, 0, 0, 0, 0, 0, 0]);
const round = (v) => Math.round(v * 100) / 100;

/** look = normLook 을 거친 외형. 머리 모양을 뒤집는 일(flip)은 좌우가 다른 머리에만 */
export function castOf(def, look) {
  const l = look, turn = HAIR_OF[l.hair] && HAIR_OF[l.hair][2] ? l.flip : 0;
  if (!def || def.kind === 'custom' || !def.id) return { face: l.face, hair: l.hair, beard: l.beard, brow: l.brow, marks: [], age: 0.2, flip: turn, shape: PLAIN, asym: 0, mix: null, shade: 0, own: null, top: null, root: null };
  const seed = def.id + '|' + (def.nameEn || ''), H = (k) => hash(seed + '|' + k), U = (k) => H(k) / 4294967296, pack = packOf(def.nameEn), fams = FAMILY[pack][l.skin].split(' '), fam = fams.length > 1 && U('fam') < 0.45 ? fams[1] : fams[0];
  // 얼굴: 갈래 안의 닮은 얼굴 → 없으면 갈래를 옛 번호로 나눠 갖는다
  const mine = FACE.map((f, i) => i).filter((i) => FACE[i][0] === fam), like = mine.filter((i) => FACE[i][1] === l.face % 10), face = like.length ? like[H('face') % like.length] : mine[(l.face + Math.floor(U('face') * 2) * 5) % mine.length];
  // 한 갈래의 다른 얼굴을 반까지 섞는다 (눈가는 그대로): 얼굴 넷인 갈래에서도 같은 뼈대가 둘 나오지 않는다
  const others = mine.filter((i) => i !== face), mix = others.length ? [others[H('mix') % others.length], round(0.12 + 0.36 * U('mixT'))] : null;
  const cuts = HAIR_OF.map((h, i) => i).filter((i) => HAIR_OF[i][0] === l.hair && (i === l.hair || HAIR_OF[i][1].includes(fam)) && (i !== BLEACHED || i === l.hair || l.hairCol === 4)), own = HAIR_OF[l.hair][1].includes(fam) ? 1 : 0, pool = own || cuts.length === 1 ? cuts : cuts.filter((i) => i !== l.hair), hair = l.hair > 11 ? l.hair : pool[H('hair') % pool.length];
  // 회색 · 흰 머리의 얼마는 나이 든 사람이고 나머지는 물들인 젊은 사람이다. 금발 · 붉은 머리도 유럽 갈래가 아니면 물들인 것: 눈썹 · 수염 · 뿌리는 타고난 짙은 색
  const pro = /^kr[1-3]_/.test(def.club || def.id), c = l.hairCol, old = !pro && c >= 6 && U('old') < (c === 6 ? 0.45 : 0.2), dyed = !old && c >= (fam === 'eu' ? 6 : 4), born = dyed ? (fam === 'eu' ? 2 : U('born') < 0.35 ? 1 : 0) : null;
  const age = round(old ? 0.65 + 0.35 * U('age') : U('age') * 0.8), likeB = BEARD_OF.map((b, i) => i).filter((i) => BEARD_OF[i] === l.beard && !(i === 8 && fam === 'ea'));
  // 색과 수염은 옛 머리 번호로 벌려 놓는다: 한 팀의 다섯은 번호가 서로 다르니 같은 검은 머리가 나란히 서지 않는다
  const step = (k, o) => part(l.hair * 0.618034 + o + 0.30 * U(k)), u = part(TONE_AT[l.hair % 12] + 0.42 * U('tone')), hue = c < SHADES.length ? SHADES[c].find((x) => u <= x[0]) : null;
  const grow = step('grow', 0.37) < (fam === 'ea' ? 0.24 : 0.46) * (age < 0.12 ? 0.4 : 1), kinds = fam === 'ea' ? [3, 3, 5, 6, 4, 7] : fam === 'af' ? [4, 7, 5, 6, 3] : [4, 4, 3, 6, 7, 1];
  const beard = l.beard > 3 ? l.beard : l.beard === 0 && grow ? kinds[H('beard') % kinds.length] : likeB[H('beard') % likeB.length];
  const marks = [], m = H('mark') % 100;
  if (m < 9) marks.push('freckles'); else if (m < 24) marks.push('mole' + (H('mole') % 6)); else if (m < 30) marks.push('scar' + (H('scar') % 2)); else if (m < 40) marks.push('dimple'); else if (m < 47 && age < 0.3) marks.push('blemish');
  if (age > 0.62) marks.push('wrinkle'); if (age > 0.45 && U('bag') < 0.45) marks.push('eyebag');
  const shape = PLAIN.map((_, i) => round((U('s' + i) + U('t' + i) - 1) * [0.8, 0.9, 0.8, 0.8, 0.8, 0.8, 0.7, 1][i])), big = Math.max(-0.4, Math.min(0.4, ((Number(def.build) || 1) - 1) * 2));
  shape[7] = round(Math.max(-1, Math.min(1, shape[7] * 0.7 + big + 0.15)));
  return { face, hair, beard, brow: l.brow, marks, age, flip: HAIR_OF[hair][2] ? (l.flip || H('flip') % 2) : 0, shape, asym: round((U('as') * 2 - 1) * 0.8), mix, shade: beard || fam === 'ea' && age < 0.4 ? 0 : round(U('shade') * (fam === 'af' ? 0.4 : 0.8)), own: born, top: hue ? hue[1] : null, root: hue ? hue[2] : null };
}
