// 타격감 표 (v2 · 3D 판) — 소리 층·시각·진동·경직·흔들림·줌의 **단일 기준**. 순수 데이터 + 순수 함수 (node 에서도 돈다, import 없음).
//  소리 쪽(sound.js)이 이 표를 읽는다. 효과 쪽(src/v2/fx)은 아직 자기 프리셋 값을 쓴다 — 둘을 잇는 다리는 fxbridge.js, 값 비교는 docs/v2/FX.md §11.3. 설명·숫자 표: docs/v2/SOUND_FEEL.md
//
//  층(layer) = { k, n, at, g, p, pv, gv, sv, q }
//    k  'o' v1 고급 효과음 샘플 (assets/audio/sfx_v2, 이름 n) · 'n' v2 새 샘플 (assets/v2/audio) · 's' 합성 층 (sound.js SYN[n])
//    at 시작 시각(초, 타격 순간 = 0) · g 음량 · p 피치(재생 속도) · pv/gv 무작위 흔들림(±비율) · sv 시작 위치 흔들림(초)
//    q  이 층이 울리는 최소 품질 (0 낮음부터 · 1 보통부터 · 2 높음만) — 휴대폰에서는 층 수가 준다
//  역할: 휘두름(whoosh, 타격 전) → 순간음(trans) → 몸통(body) → 꼬리(tail: 울림·뼈·천·돌)
const L = (k, n, at = 0, g = 1, p = 1, q = 0, x) => Object.freeze({ k, n, at, g, p, q, pv: 0.045, gv: 0.08, sv: 0, ...x });
const o = (n, at, g, p, q, x) => L('o', n, at, g, p, q, x);
const n = (nm, at, g, p, q, x) => L('n', nm, at, g, p, q, { sv: nm === 'cloth' || nm === 'debris' || nm === 'gear' ? 0.012 : 0, ...x });
const s = (nm, at, g, p, q, x) => L('s', nm, at, g, p, q, x);

/** 품질 단계 이름 → 번호 */
export const QUALITY = Object.freeze({ low: 0, medium: 1, high: 2 });

// ───────────────────────────── 세기 ─────────────────────────────
// stop 경직(초, 60·120 Hz 공통) · shake 흔들림(트라우마 0–1 더하기) · kick 카메라 밀림(월드 단위, 타격 방향) · zoom 줌 배율·시간
// duck [음악 낮춤 0–1, 초] · gain 소리 크기 · tailAt 꼬리 층을 늦추는 시간(경직이 풀릴 때 울림이 피어나게) · haptic 진동 이름
export const STRENGTH = Object.freeze({
  L: Object.freeze({ id: 'L', stop: 0.045, shake: 0.10, kick: 3, zoom: 1, zoomT: 0, duck: null, gain: 1.0, tailAt: 0.02, haptic: 'hitL' }),
  M: Object.freeze({ id: 'M', stop: 0.067, shake: 0.16, kick: 5, zoom: 1, zoomT: 0, duck: null, gain: 1.0, tailAt: 0.03, haptic: 'hitM' }),
  H: Object.freeze({ id: 'H', stop: 0.100, shake: 0.26, kick: 9, zoom: 1.02, zoomT: 0.14, duck: Object.freeze([0.3, 0.35]), gain: 1.04, tailAt: 0.05, haptic: 'hitH' }),
  F: Object.freeze({ id: 'F', stop: 0.133, shake: 0.36, kick: 13, zoom: 1.035, zoomT: 0.18, duck: Object.freeze([0.45, 0.5]), gain: 0.98, tailAt: 0.07, haptic: 'hitF' }),
});
export const STRENGTHS = Object.freeze(Object.keys(STRENGTH));

// ───────────────────────────── 무기 ─────────────────────────────
// whoosh[세기] = 휘두름 층 (feel.swing 이 낸다) · lead = 휘두름 시작 → 닿는 순간(초): 애니메이션이 이만큼 먼저 swing 을 부르면 바람 소리 꼭대기가 타격에 맞는다
// trans[세기] = 타격 순간음 · cut = 베는 무기(살·천 재질에서 베는 소리가 더해짐) · stopK 경직 배율
const SW = (name, p = 1, g = 1) => ({ L: [o(name, 0, 0.5 * g, 1.1 * p)], M: [o(name, 0, 0.62 * g, p)], H: [o(name, 0, 0.75 * g, 0.92 * p), s('air', 0, 0.3, 0.9, 1)], F: [o('slash_heavy', 0, 0.7 * g, 0.84 * p), s('air', 0, 0.42, 0.75, 1), n('cloth', 0.03, 0.28, 0.9, 2)] });
export const WEAPON = Object.freeze({
  sword: { label: '한손검', cut: true, stopK: 1, lead: 0.085, whoosh: SW('slash'),
    trans: { L: [o('hit', 0, 0.7, 1.12)], M: [o('hit', 0, 0.85, 1.02), s('snap', 0, 0.28, 1, 1)], H: [o('hit_heavy', 0, 0.82, 1.03), s('snap', 0, 0.36)], F: [o('hit_heavy', 0, 0.95, 0.94), s('snap', 0, 0.42), o('impact_crack', 0.012, 0.55, 1, 1)] } },
  great: { label: '대검', cut: true, stopK: 1.25, lead: 0.14, whoosh: SW('slash_heavy', 0.86, 1.1),
    trans: { L: [o('hit', 0, 0.8, 0.94)], M: [o('hit_heavy', 0, 0.8, 0.95)], H: [o('hit_heavy', 0, 0.95, 0.86), s('snap', 0, 0.3)], F: [o('hit_heavy', 0, 1.05, 0.78), o('impact_crack', 0.014, 0.7, 0.9), s('snap', 0, 0.36)] } },
  dagger: { label: '단검', cut: true, stopK: 0.8, lead: 0.05, whoosh: SW('dagger', 1.05, 0.9),
    trans: { L: [o('hit', 0, 0.6, 1.3)], M: [o('hit', 0, 0.72, 1.2), s('snap', 0, 0.3, 1.3, 1)], H: [o('hit', 0, 0.85, 1.1), s('snap', 0, 0.38, 1.2)], F: [o('hit_heavy', 0, 0.85, 1.1), s('snap', 0, 0.44, 1.2), o('crit', 0.008, 0.4, 1.05, 1)] } },
  whip: { label: '채찍', cut: false, stopK: 0.9, lead: 0.11, whoosh: { L: [o('whip', 0, 0.55, 1.08)], M: [o('whip', 0, 0.68)], H: [o('whip', 0, 0.8, 0.94), s('air', 0, 0.26, 1.2, 1)], F: [o('whip', 0, 0.9, 0.86), s('air', 0, 0.36, 1, 1)] },
    trans: { L: [o('whip_crack', 0, 0.5, 1.1)], M: [o('whip_crack', 0, 0.65), o('hit', 0.004, 0.5, 1.1, 1)], H: [o('whip_crack', 0, 0.8, 0.95), o('hit', 0.004, 0.7)], F: [o('whip_crack', 0, 0.95, 0.9), o('hit_heavy', 0.004, 0.8), s('snap', 0, 0.4)] } },
  blunt: { label: '둔기', cut: false, stopK: 1.3, lead: 0.15, whoosh: SW('axe', 0.9, 1),
    trans: { L: [o('hit', 0, 0.75, 0.86)], M: [o('hit_heavy', 0, 0.78, 0.9)], H: [o('hit_heavy', 0, 0.95, 0.8), o('down_hit', 0.006, 0.5, 0.9, 1)], F: [o('hit_heavy', 0, 1.05, 0.72), o('ground_bounce', 0.008, 0.7, 0.85), o('impact_crack', 0.016, 0.6, 0.85, 1)] } },
  // PIECE 4 (SOUND): Bran's hammer and shield. stops = the stillness of a blow in seconds, by strength, as the sheet has it (10.7: 0.06 / 0.05 / 0.11): the great swing keeps the push of the picture, the short ones do not hold the fight up
  iron: { label: '대장장이 망치', cut: false, stopK: 0.9, stops: { L: 0.05, M: 0.06, H: 0.09, F: 0.11 }, lead: 0.15, whoosh: SW('axe', 0.86, 1.05),
    trans: { L: [o('hit', 0, 0.72, 0.8)], M: [o('hit_heavy', 0, 0.74, 0.84)], H: [o('hit_heavy', 0, 0.9, 0.76), o('down_hit', 0.006, 0.5, 0.86, 1)], F: [o('hit_heavy', 0, 1.0, 0.68), o('ground_bounce', 0.008, 0.7, 0.8), o('impact_crack', 0.016, 0.6, 0.8, 1)] } },
  arrow: { label: '화살', cut: true, stopK: 0.6, lead: 0, whoosh: { L: [o('dagger', 0, 0.45, 1.25)], M: [o('dagger', 0, 0.55, 1.15)], H: [o('dagger', 0, 0.65, 1.05)], F: [o('dagger', 0, 0.75, 0.95), s('air', 0, 0.3, 1.4, 1)] },
    trans: { L: [o('hit', 0, 0.55, 1.4)], M: [o('hit', 0, 0.68, 1.3)], H: [o('hit', 0, 0.8, 1.2), s('snap', 0, 0.3, 1.3)], F: [o('hit_heavy', 0, 0.8, 1.15), s('snap', 0, 0.4, 1.3)] } },
});
export const WEAPONS = Object.freeze(Object.keys(WEAPON));

// ───────────────────────────── 재질 ─────────────────────────────
// body = 몸통 층, tail = 꼬리 층 (세기 M 부터, tailAt 만큼 늦춰 울린다), cutx = 베는 무기일 때 더하는 층
// stopK 경직 배율 (단단할수록 길게) · spark 불티 종류(효과 쪽 힌트) · die = 마지막 일격 때 더하는 층
export const MATERIAL = Object.freeze({
  flesh: { label: '살', stopK: 1, spark: 'blood', body: [o('hit_flesh', 0.004, 0.8), s('thud', 0, 0.5, 1, 1)], tail: [n('cloth', 0, 0.2, 1.1, 2)], cutx: [o('slash', 0, 0.3, 1.25, 1)], die: [o('enemy_die', 0.03, 0.7)] },
  bone: { label: '뼈', stopK: 1.05, spark: 'bone', body: [o('hit_bone', 0.003, 1.0), s('knock', 0, 0.35, 1.2, 1)], tail: [o('bone_rattle', 0, 0.55, 1.05), o('bone_rattle', 0.07, 0.3, 1.3, 2)], cutx: [], die: [o('enemy_die_bone', 0.03, 0.85), o('bone_rattle', 0.16, 0.5, 0.9, 1), n('debris', 0.1, 0.3, 1.3, 2)] },
  armor: { label: '갑옷', stopK: 1.2, spark: 'spark', body: [o('clang', 0, 0.9), s('knock', 0, 0.3, 0.8, 1)], tail: [n('ring', 0, 0.42), o('clang', 0.05, 0.25, 1.4, 2)], cutx: [], die: [o('enemy_die', 0.03, 0.6), o('clang', 0.12, 0.5, 0.8), n('ring', 0.12, 0.35, 0.85, 1)] },
  stone: { label: '돌', stopK: 1.25, spark: 'dust', body: [o('hit_stone', 0, 0.85), s('thud', 0, 0.45, 0.8, 1)], tail: [n('debris', 0, 0.5), n('debris', 0.09, 0.25, 0.8, 2)], cutx: [], die: [o('enemy_die_stone', 0.03, 0.85), n('debris', 0.08, 0.6, 0.75)] },
  wood: { label: '나무', stopK: 0.95, spark: 'splinter', body: [o('step_wood', 0, 2.0, 0.7), s('knock', 0, 0.5, 0.9)], tail: [n('debris', 0, 0.22, 1.5, 1)], cutx: [], die: [o('break_wall', 0.02, 0.6, 1.2), n('debris', 0.06, 0.4, 1.2)] },
  ghost: { label: '영체', stopK: 0.7, spark: 'wisp', body: [o('hit_ghost', 0, 0.9)], tail: [s('wisp', 0, 0.3, 1, 1)], cutx: [], die: [o('enemy_die_ghost', 0.03, 0.85)] },
  cloth: { label: '천', stopK: 0.9, spark: 'thread', body: [n('cloth', 0, 0.75, 0.9), o('hit_flesh', 0.004, 0.55, 1.1), s('thud', 0, 0.3, 1.1, 1)], tail: [n('cloth', 0.02, 0.35, 1.2, 1)], cutx: [o('slash', 0, 0.28, 1.35, 1)], die: [o('enemy_die', 0.03, 0.7), n('cloth', 0.08, 0.5, 0.75)] },
  // PIECE 2 (MAGIC, docs/v2/SOUND_FEEL.md 21): the maid of the glass (porcelain and silver), Elsebeth young (heavy cloth, petals) and old (dry cloth, plaster). The stop is the cloth's own: the fights keep their time
  glass: { label: '거울 살', stopK: 0.9, spark: 'glass', body: [n('clay_tinkle', 0, 0.55, 1.7, 0, { sv: 0.03 }), o('hit', 0.003, 0.5, 1.35), s('knock', 0, 0.3, 1.7, 1)], tail: [n('ring', 0.01, 0.24, 1.5, 1), n('clay_tinkle', 0.07, 0.25, 2.2, 2, { sv: 0.05 })], cutx: [o('slash', 0, 0.2, 1.5, 1)], die: [n('clay_crash', 0.02, 0.8, 1.35), n('glass_ring', 0.03, 0.5, 1.12, 1)] },
  gown: { label: '비단과 꽃잎', stopK: 0.9, spark: 'petal', body: [n('cloth', 0, 0.85, 0.72), o('hit_flesh', 0.004, 0.6, 0.95), s('thud', 0, 0.35, 0.95, 1)], tail: [n('cloth', 0.02, 0.4, 1.0, 1), n('grass', 0.05, 0.22, 1.5, 1)], cutx: [o('slash', 0, 0.28, 1.25, 1)], die: [n('cloth', 0.02, 0.8, 0.6), n('glass_ring', 0.05, 0.3, 0.7, 1)] },
  husk: { label: '마른 옷', stopK: 0.9, spark: 'dust', body: [n('cloth', 0, 0.6, 1.15), n('debris', 0.002, 0.42, 1.25), s('knock', 0, 0.4, 0.8), o('hit_flesh', 0.004, 0.35, 1.2, 1)], tail: [n('debris', 0.03, 0.3, 1.5, 1, { sv: 0.03 })], cutx: [o('slash', 0, 0.24, 1.35, 1)], die: [n('debris', 0.02, 0.7, 0.9), n('cloth', 0.02, 0.6, 0.7)] },
  // PIECE 4 (SOUND, docs/v2/SOUND_FEEL.md 22): the iron of the brothers. One hears whether the blow was worth it: black iron takes it and gives nothing back (dull, short, 0.03 s), glowing iron rings and spits (0.06 s).
  // stopTo = the stillness itself, whatever strikes (x STOP_BY for the great blows) · mute = how much of the weapon's own crack is left
  iron: { label: '검은 쇠', stopK: 0.45, stopTo: 0.03, mute: 0.5, spark: 'dust', body: [n('iron_dull', 0, 1.35, 1), s('thud', 0, 0.45, 0.85, 1)], tail: [], cutx: [], die: [n('iron_dull', 0.02, 0.8, 0.8), n('plates_rattle', 0.08, 0.5, 0.8)] },
  ember: { label: '달아오른 쇠', stopK: 0.9, stopTo: 0.06, mute: 0.75, spark: 'spark', body: [n('iron_glow', 0, 0.98, 1), o('clang', 0, 0.28, 1.12, 1)], tail: [n('molten_drop', 0.03, 0.26, 1.15, 1)], cutx: [], die: [n('iron_glow', 0.02, 0.7, 0.8), n('plates_rattle', 0.08, 0.5, 0.8)] },
});
export const MATERIALS = Object.freeze(Object.keys(MATERIAL));
/** PIECE 4: the stillness of iron by strength (L M H F): only the great blows hold a little longer */
const STOP_BY = [0.8, 1, 1.15, 1.4];

// ───────────────────────────── 덧붙임 (치명타·막힘·받아치기·마무리) ─────────────────────────────
// add 더할 층 · stop/shake/zoom 은 세기 값에 더하거나(＋) 바꾼다(=) · slow [실시간 초, 배속] · only = 몸통·꼬리 대신 이 층만
export const MOD = Object.freeze({
  crit: { add: [o('crit', 0, 0.55), s('snap', 0, 0.3, 1.5, 1)], stopAdd: 0.033, shakeAdd: 0.08, zoom: 1.03, zoomT: 0.16, gain: 1.0, haptic: 'crit' },
  kill: { stopAdd: 0.05, shakeAdd: 0.06, gain: 1.04 },
  // 막힘: 적의 방패·가드에 막혔다 — 몸통 없이 쇳소리, 경직은 짧고 딱딱하게
  guard: { only: [o('clang', 0, 0.95, 0.92), o('knight_guard', 0.004, 0.5, 1, 1), s('knock', 0, 0.4, 0.7), n('ring', 0.03, 0.3, 1.1, 1)], stop: 0.05, shake: 0.12, kick: -4, zoom: 1, gain: 0.95, haptic: 'guard' },
  // 받아치기: 플레이어의 완벽한 막기 — 맑은 울림 + 짧은 느린 화면
  parry: { only: [o('counter', 0, 0.9), o('clang', 0, 0.8, 1.25), n('ring', 0.02, 0.6, 1.2), o('impact_frame', 0, 0.5, 1, 1), s('snap', 0, 0.45, 1.4)], stop: 0.12, shake: 0.2, kick: 0, zoom: 1.05, zoomT: 0.25, slow: Object.freeze([0.28, 0.35]), duck: Object.freeze([0.5, 0.7]), gain: 1.05, haptic: 'parry', big: true },
  // 마무리 일격: 방의 마지막 적·보스 — 깊은 쿵 + 느린 화면 + 음악이 물러남
  finisher: { add: [s('drop', 0, 0.6), o('kill_slowmo', 0.02, 0.6), n('ring', 0.09, 0.3, 0.7, 2)], stop: 0.18, shakeAdd: 0.2, kick: 16, zoom: 1.08, zoomT: 0.4, slow: Object.freeze([0.36, 0.25]), duck: Object.freeze([0.5, 1.0]), gain: 0.74, haptic: 'finisher', big: true },
});
/** 경직 상한 (초): 보통 타격 · 큰 순간(마무리 일격·받아치기). 효과 쪽은 여기에 '1초 창에 합계 0.4초' 상한(v1 feel §4.1)을 더 건다 */
export const STOP_MAX = 0.2, STOP_MAX_BIG = 0.25;
/** flags 비트 */
export const FLAG = Object.freeze({ crit: 1, kill: 2, guard: 4, parry: 8, finisher: 16 });

// ───────────────────────────── 진동 ─────────────────────────────
// pad [강(저음 모터), 약(고음 모터), ms] · phone = navigator.vibrate 값 (ms | [진동, 쉼, …] | 0 = 없음). 세기 설정(vibeLevel)·60ms 제한은 core/haptics.js 가 맡는다
export const HAPTIC = Object.freeze({
  hitL: { pad: [0, 0.25, 40], phone: 5 }, hitM: { pad: [0.1, 0.4, 60], phone: 8 }, hitH: { pad: [0.35, 0.6, 90], phone: 15 }, hitF: { pad: [0.6, 0.8, 140], phone: [18, 22, 30] },
  crit: { pad: [0.25, 0.75, 80], phone: [10, 18, 14] }, guard: { pad: [0.5, 0.15, 55], phone: 10 }, parry: { pad: [0.2, 0.95, 120], phone: [10, 28, 26] },
  finisher: { pad: [1, 1, 320], phone: [32, 40, 80] }, hurt: { pad: [0.55, 0.25, 140], phone: 30 },
  dash: { pad: [0, 0.2, 35], phone: 0 }, land: { pad: [0.15, 0.1, 40], phone: 0 }, landHeavy: { pad: [0.45, 0.2, 100], phone: 14 },
  cast: { pad: [0.1, 0.45, 70], phone: 10 }, magicHit: { pad: [0.7, 0.6, 180], phone: [24, 20, 36] }, zap: { pad: [0.2, 0.9, 90], phone: [8, 12, 8, 12, 16] },
  chime: { pad: [0, 0.3, 50], phone: 8 }, toll: { pad: [0.9, 0.35, 480], phone: [60, 50, 120] }, ui: { pad: [0, 0, 0], phone: 0 },
  bellBlow: { pad: [0.5, 0.4, 130], phone: 22 }, ultToll: { pad: [0.75, 0.3, 190], phone: [38, 30, 22] }, ultSlam: { pad: [1, 0.9, 420], phone: [70, 30, 110, 40, 40] },   // ULT
  breakL: { pad: [0.05, 0.3, 45], phone: 6 },   // BREAK: a jar, crate or barrel breaking — lighter than the lightest blow that lands on an enemy (hitM: 8 ms)
  // CROSSING (the bell crossing): one heartbeat of the passage, the second toll on the far side, the dull toll of a refusal
  crossBeat: { pad: [0.22, 0.1, 60], phone: 8 }, crossArrive: { pad: [0.8, 0.5, 320], phone: [40, 40, 90] }, dull: { pad: [0.8, 0, 120], phone: 36 },   // (WHIP2: one low thud - the low motor only, one 36 ms pulse on a phone. It was a light double tick that read as a notification)
});

// ───────────────────────────── 타격 조합 ─────────────────────────────
const cache = new Map();
const shift = (ls, dt, k = 1) => ls.map((l) => (dt || k !== 1 ? Object.freeze({ ...l, at: l.at + dt, g: l.g * k }) : l));
/**
 * 타격 한 번의 느낌 — 표에서 조합해 캐시한다 (같은 조합은 같은 객체 → 타격마다 새 객체를 만들지 않는다).
 * @param {string} weapon WEAPON 키 · @param {string} material MATERIAL 키 · @param {string} strength 'L'|'M'|'H'|'F'
 * @param {number} flags FLAG 비트 합 (crit|kill|guard|parry|finisher)
 * @returns {{key, weapon, material, strength, flags, layers, stop, shake, kick, zoom, zoomT, slow, duck, gain, haptic, spark, big}}
 */
export function hitFeel(weapon, material, strength, flags = 0) {
  // 캐시 열쇠는 정수 (문자열을 잇지 않는다 — 타격마다 할당 0). 모르는 이름은 한손검·살·M 으로
  let wi = WEAPONS.indexOf(weapon), mi = MATERIALS.indexOf(material), si = STRENGTHS.indexOf(strength);
  if (wi < 0) wi = 0; if (mi < 0) mi = 0; if (si < 0) si = 1;
  const ck = (((wi * 16 + mi) * 4 + si) * 32) + (flags & 31);
  let r = cache.get(ck);
  if (r) return r;
  weapon = WEAPONS[wi]; material = MATERIALS[mi];
  const key = `${weapon}|${material}|${STRENGTHS[si]}|${flags & 31}`;
  const W = WEAPON[weapon], M = MATERIAL[material], S = STRENGTH[STRENGTHS[si]];
  const only = flags & FLAG.parry ? MOD.parry : flags & FLAG.guard ? MOD.guard : null;
  let layers, stop = M.stopTo ? M.stopTo * STOP_BY[si] : (W.stops ? W.stops[S.id] : S.stop * W.stopK) * M.stopK, shake = S.shake, kick = S.kick, zoom = S.zoom, zoomT = S.zoomT, slow = null, duck = S.duck, gain = S.gain, haptic = S.haptic, big = false;
  if (only) {
    layers = only.only.slice(); stop = only.stop; shake = only.shake; kick = only.kick; zoom = only.zoom; zoomT = only.zoomT || 0; slow = only.slow || null; duck = only.duck || null; gain = only.gain; haptic = only.haptic; big = !!only.big;
  } else {
    const bodyK = [0.7, 0.85, 1, 1.1][si];
    layers = [...(M.mute ? shift(W.trans[S.id], 0, M.mute) : W.trans[S.id]), ...shift(M.body, 0, bodyK)];
    if (W.cut && M.cutx.length) layers.push(...shift(M.cutx, 0, bodyK));
    if (si >= 1) layers.push(...shift(M.tail, S.tailAt, [0, 0.7, 1, 1.15][si]));
    if (si >= 2) layers.push(s('sub', 0, si === 3 ? 0.62 : 0.45, 1, 0));
    for (const m of ['crit', 'kill', 'finisher']) {
      if (!(flags & FLAG[m])) continue;
      const D = MOD[m];
      if (D.add) layers.push(...D.add);
      if (D.stop != null) stop = Math.max(stop, D.stop); if (D.stopAdd) stop += D.stopAdd;
      if (D.shakeAdd) shake += D.shakeAdd; if (D.kick != null) kick = Math.max(kick, D.kick);
      if (D.zoom) { zoom = Math.max(zoom, D.zoom); zoomT = Math.max(zoomT, D.zoomT || 0); }
      if (D.slow) slow = D.slow; if (D.duck) duck = D.duck; if (D.gain) gain *= D.gain; if (D.big) big = true;
      if (D.haptic && (m !== 'crit' || si < 3)) haptic = D.haptic;
    }
    if (flags & (FLAG.kill | FLAG.finisher)) layers.push(...M.die);   // 죽음 층 (재질별: 뼈 무너짐·돌 부서짐 …)
  }
  layers.sort((a, b) => a.at - b.at);
  // 경직 상한: 보통 타격 0.2초 (무기·재질 배율과 치명타·처치를 다 더해도 — 길면 움직임이 무거워진다), 마무리 일격·받아치기만 0.25초
  r = Object.freeze({ key, weapon, material, strength: S.id, flags: flags & 31, layers: Object.freeze(layers), stop: +Math.min(big ? STOP_MAX_BIG : STOP_MAX, stop).toFixed(3), shake: +Math.min(1, shake).toFixed(2), kick, zoom, zoomT, slow, duck, gain: +gain.toFixed(3), haptic, spark: M.spark, big });
  cache.set(ck, r);
  return r;
}
/** 휘두름(타격 전 바람 소리) — { layers, lead, gain } */
export function swingFeel(weapon, strength) {
  let wi = WEAPONS.indexOf(weapon), si = STRENGTHS.indexOf(strength);
  if (wi < 0) wi = 0; if (si < 0) si = 1;
  const ck = -1 - (wi * 4 + si);
  let r = cache.get(ck);
  if (r) return r;
  const W = WEAPON[WEAPONS[wi]], S = STRENGTH[STRENGTHS[si]];
  r = Object.freeze({ key: `sw|${WEAPONS[wi]}|${S.id}`, weapon: WEAPONS[wi], strength: S.id, layers: Object.freeze(W.whoosh[S.id]), lead: W.lead, gain: 0.72 + 0.04 * si, duck: null, haptic: null, big: false });
  cache.set(ck, r);
  return r;
}

// ───────────────────────────── 마법 ─────────────────────────────
// 원소마다 charge(모으기) · release(쏘기) · loop(날아가는 고리, sound.js 가 만든 고리 버퍼) · impact(맞음: 경직·흔들림·줌 포함)
const mag = (label, color, charge, release, loop, impact, fx) => Object.freeze({ label, color, charge, release, loop, impact, ...fx });
export const MAGIC = Object.freeze({
  fire: mag('불', '#ff8a3c', [s('riser', 0, 0.5, 0.9, 0, { el: 'fire' }), o('fire_breath', 0.1, 0.3, 0.8, 1)], [o('fire', 0, 0.9), s('air', 0, 0.35, 0.7), s('sub', 0, 0.3, 1.2, 1)], 'fire',
    [o('explode', 0, 0.7), o('fire', 0.02, 0.6, 0.8), s('sub', 0, 0.5), n('debris', 0.06, 0.35, 1, 1)], { loopG: 0.55, stop: 0.09, shake: 0.34, zoom: 1.03, zoomT: 0.2, duck: [0.4, 0.5], haptic: 'magicHit' }),
  ice: mag('얼음', '#8fd8ff', [s('riser', 0, 0.45, 1.15, 0, { el: 'ice' }), o('ice', 0.25, 0.25, 1.5, 1)], [o('ice', 0, 0.85, 1.1), s('air', 0, 0.3, 1.5), s('snap', 0, 0.3, 1.5, 1)], 'ice',
    [o('ice', 0, 1.1, 0.85), o('hit_stone', 0, 0.6, 1.3), n('debris', 0.03, 0.5, 1.7), n('ring', 0.02, 0.3, 1.5, 1)], { loopG: 0.32, stop: 0.1, shake: 0.26, zoom: 1.025, zoomT: 0.18, duck: [0.35, 0.45], haptic: 'magicHit' }),
  lightning: mag('번개', '#fff27a', [s('riser', 0, 0.75, 1.1, 0, { el: 'lightning' }), s('zap', 0.2, 0.2, 1.4, 1)], [o('thunder', 0, 0.9, 1.1), s('zap', 0, 0.45), s('snap', 0, 0.4, 1.2)], 'lightning',
    [o('thunderclap', 0, 0.8), o('thunder', 0.03, 0.5, 0.8), s('zap', 0, 0.5, 0.8), s('sub', 0, 0.5, 1.1)], { loopG: 0.85, stop: 0.07, shake: 0.4, zoom: 1.04, zoomT: 0.14, duck: [0.45, 0.5], haptic: 'zap' }),
  holy: mag('신성', '#fff4c8', [s('riser', 0, 0.85, 1, 0, { el: 'holy' }), s('shimmer', 0.2, 0.3, 1, 1)], [o('holy', 0, 0.8), n('bell_high', 0, 0.3, 1.5), s('air', 0, 0.25, 1.3, 1)], 'holy',
    [o('holy', 0, 0.9, 0.9), o('cross', 0, 0.5, 1), n('bell_mid', 0.01, 0.45, 2), s('sub', 0, 0.45, 1.2), s('shimmer', 0.05, 0.35, 1, 1)], { loopG: 0.3, stop: 0.09, shake: 0.24, zoom: 1.03, zoomT: 0.25, duck: [0.4, 0.6], haptic: 'magicHit' }),
  blood: mag('피·그림자', '#c0183c', [s('riser', 0, 0.5, 0.85, 0, { el: 'blood' }), o('heartbeat', 0.05, 0.6, 1, 1)], [o('dark', 0, 0.85), o('hit_flesh', 0, 0.5, 0.8), s('air', 0, 0.3, 0.6)], 'blood',
    [o('dark', 0, 0.9, 0.85), o('soul_reap', 0.02, 0.55, 0.9), o('hit_flesh', 0, 0.7, 0.7), s('drop', 0, 0.55, 1.2), s('wisp', 0.06, 0.3, 0.7, 1)], { loopG: 0.55, stop: 0.11, shake: 0.3, zoom: 1.035, zoomT: 0.22, duck: [0.45, 0.6], haptic: 'magicHit' }),
});
export const ELEMENTS = Object.freeze(Object.keys(MAGIC));

// ───────────────────────────── 종 ─────────────────────────────
// 배운 종소리 5가지 (시간을 바꾸는 가락) — [반음(기준 D4), 시각(초), 세기]. 반음 9 이상은 높은 종(bell_high, 기준 D5)으로 친다.
// 가락은 이 게임을 위해 새로 지은 것이다 (라 단조/프리지안 색). toll = 큰 순간의 깊은 종 한 번.
export const BELL = Object.freeze({
  dawn: { label: '새벽의 종', text: '날이 밝는다', notes: [[0, 0, 0.8], [7, 0.3, 0.85], [12, 0.6, 0.9], [14, 0.9, 1], [12, 1.5, 0.7]] },
  dusk: { label: '황혼의 종', text: '해가 진다', notes: [[12, 0, 0.95], [10, 0.32, 0.85], [7, 0.64, 0.85], [3, 0.96, 0.8], [0, 1.45, 1]] },
  bloodmoon: { label: '붉은 달의 종', text: '붉은 달의 밤으로', notes: [[0, 0, 0.9], [1, 0.36, 0.8], [7, 0.72, 0.95], [6, 1.08, 0.85], [0, 1.62, 1], [-12, 1.62, 0.6]] },
  return: { label: '돌아오는 종', text: '지금으로 돌아온다', notes: [[7, 0, 0.85], [3, 0.26, 0.8], [5, 0.52, 0.85], [12, 0.78, 1], [7, 1.3, 0.6], [0, 1.3, 0.7]] },
  still: { label: '멈춘 시간의 종', text: '시간이 멎는다', notes: [[12, 0, 1], [12, 0.5, 0.7], [7, 0.75, 0.8], [12, 1.25, 0.95], [0, 1.25, 0.5]] },
});
export const BELLS = Object.freeze(Object.keys(BELL));

// ───────────────────────────── 그 밖의 사건 ─────────────────────────────
// 이름 → { bus(엔진 효과음 묶음), layers, gain, duck?, haptic?, flat?(공간 처리 없음), loop?(고리 버퍼 이름) , stop/shake/zoom(있으면 효과 쪽 추천값) }
const ev = (bus, layers, x) => Object.freeze({ bus, layers: Object.freeze(layers), gain: 1, ...x });
export const EVENT = Object.freeze({
  // 이동 — 발소리는 애니메이션의 발 닿는 순간(contact)이 부른다. 속도(월드 단위/초)는 feel.step(speed) 가 walk/run/sprint 로 나눈다
  'step.walk': ev('f3_step', [o('step_stone', 0, 1.0, 0.96)], { gain: 1.15 }),
  'step.run': ev('f3_step', [o('step_stone', 0, 1.0, 1.02), s('scuff', 0, 0.12, 1, 2)], { gain: 1.5 }),
  'step.sprint': ev('f3_step', [o('step_stone', 0, 1.0, 1.07), s('scuff', 0, 0.2, 1.1, 1), n('gear', 0.01, 0.1, 1.1, 2)], { gain: 1.6 }),
  'move.dash': ev('f3_foley', [o('dash_burst', 0, 0.8), o('dash', 0, 0.6, 1.05), n('cloth', 0.01, 0.4, 1.1, 1), s('air', 0, 0.3, 1.1, 1)], { haptic: 'dash' }),
  'move.jump': ev('f3_foley', [o('jump', 0, 0.9), n('cloth', 0.01, 0.3, 1.25, 1), n('gear', 0, 0.16, 1.1, 2)]),
  'move.land': ev('f3_foley', [o('land', 0, 1.0), o('step_stone', 0.004, 0.9, 0.9), n('gear', 0.015, 0.2, 0.95, 1)], { gain: 1.3, haptic: 'land' }),
  'move.land_heavy': ev('f3_foley', [o('land_heavy', 0, 0.95), s('sub', 0, 0.4, 1.1), n('debris', 0.03, 0.22, 1.2, 1), n('gear', 0.02, 0.3, 0.9, 1)], { haptic: 'landHeavy', shake: 0.14, stop: 0 }),
  'foley.cloth': ev('f3_foley', [n('cloth', 0, 0.5)], { gain: 0.6 }),
  'foley.gear': ev('f3_foley', [n('gear', 0, 0.5)], { gain: 0.5 }),
  'weapon.draw': ev('f3_foley', [n('draw', 0, 0.75), n('gear', 0, 0.2, 0.9, 1), n('ring', 0.24, 0.22, 1.3, 1)], { gain: 0.6 }),
  'weapon.sheath': ev('f3_foley', [o('sheath', 0, 0.9), n('gear', 0.12, 0.25, 0.9, 1)]),
  'hero.hurt': ev('f3_hit', [o('hurt', 0, 0.9), o('hit_flesh', 0, 0.6, 0.85), s('thud', 0, 0.5, 0.8)], { gain: 1.3, haptic: 'hurt', stop: 0.05, shake: 0.3, duck: [0.3, 0.4] }),
  // 적
  'enemy.skel.rattle': ev('f3_enemy', [o('bone_rattle', 0, 0.8), o('bone_rattle', 0.09, 0.45, 1.25, 1)], { gain: 0.85 }),
  'enemy.skel.collapse': ev('f3_enemy', [o('enemy_die_bone', 0, 0.9), o('bone_rattle', 0.12, 0.6, 0.85), o('bone_rattle', 0.27, 0.4, 1.15, 1), n('debris', 0.1, 0.4, 1.25, 1), s('thud', 0.05, 0.4, 0.9)]),
  'enemy.mage.chant': ev('f3_enemy', [n('chant', 0, 0.8), s('wisp', 0.1, 0.25, 0.8, 1)], { gain: 0.6 }),
  'enemy.bat.screech': ev('f3_enemy', [o('screech', 0, 0.5, 1.5), o('bat', 0.02, 0.8, 1.1)], { gain: 1.1 }),
  'enemy.bat.flap': ev('f3_enemy', [o('wing_flap', 0, 0.7, 1.3)], { gain: 1.2 }),
  // 세계
  'world.torch.light': ev('f3_enemy', [o('candle', 0, 0.8, 0.8), o('fire', 0.02, 0.3, 1.3, 1)], { gain: 0.6 }),
  'loop.torch': ev('f3_loop', [], { loop: 'torch', gain: 0.3, life: 3600, keep: true }),
  'loop.street': ev('f3_loop', [], { loop: 'street', gain: 0.1, life: 3600, keep: true, flat: true }),
  // 인터페이스 (작게, 공간 처리 없음)
  'ui.move': ev('f3_ui', [n('ui_tick', 0, 0.7)], { flat: true, gain: 0.5 }),
  'ui.tab': ev('f3_ui', [n('ui_tab', 0, 0.5)], { flat: true, gain: 0.55 }),
  'ui.open': ev('f3_ui', [n('ui_open', 0, 0.5)], { flat: true, gain: 0.55 }),
  'ui.close': ev('f3_ui', [n('ui_close', 0, 0.5)], { flat: true, gain: 0.55 }),
  'ui.ok': ev('f3_ui', [n('ui_ok', 0, 0.5)], { flat: true, gain: 0.6 }),
  'ui.deny': ev('f3_ui', [n('ui_deny', 0, 0.55)], { flat: true, gain: 0.6 }),
  // 깨지는 것들 (BREAK — docs/v2/SOUND_FEEL.md 14). The clay crash has three layer sets; the scene picks one per break (never the same twice in a row) and
  // varies pitch and level itself (feel.play(name, pos, vol, pitch)) on top of each layer's own pv / gv / sv and the bank's rotation of variants.
  // stop / shake = what the scene applies (lighter than an L blow on an enemy: 0.045 / 0.10). A roll through a jar takes no stop at all.
  'break.clay': ev('f3_enemy', [n('clay_crash', 0, 0.92), o('candle', 0.003, 0.5, 1.12, 1), n('clay_tinkle', 0.09, 0.45, 1.0, 1, { sv: 0.1 }), n('debris', 0.13, 0.2, 1.5, 2)], { gain: 1.15, haptic: 'breakL', stop: 0.03, shake: 0.07 }),
  'break.clay.b': ev('f3_enemy', [n('clay_crash', 0, 0.86, 1.08), o('candle', 0, 0.42, 0.9, 1), n('clay_tinkle', 0.16, 0.52, 1.12, 0, { sv: 0.14 })], { gain: 1.15, haptic: 'breakL', stop: 0.03, shake: 0.07 }),
  'break.clay.c': ev('f3_enemy', [n('clay_crash', 0, 0.95, 0.94), o('hit_stone', 0.002, 0.3, 1.3, 1), n('clay_tinkle', 0.05, 0.36, 0.9, 1, { sv: 0.08 }), n('debris', 0.2, 0.18, 1.7, 2)], { gain: 1.15, haptic: 'breakL', stop: 0.03, shake: 0.07 }),
  'break.crate': ev('f3_enemy', [n('wood_crack', 0, 0.95), o('step_wood', 0.004, 1.5, 0.8), s('knock', 0, 0.4, 0.8, 1), n('wood_clatter', 0.07, 0.6, 1, 0, { sv: 0.05 }), n('debris', 0.1, 0.16, 1.2, 2)], { gain: 1.1, haptic: 'breakL', stop: 0.035, shake: 0.09 }),
  'break.barrel': ev('f3_enemy', [n('wood_crack', 0, 0.9, 0.78), s('thud', 0, 0.55, 0.8), n('wood_clatter', 0.08, 0.6, 0.82, 0, { sv: 0.05 }), n('hoop_ring', 0.05, 0.5, 1, 0, { pv: 0.08 }), o('clang', 0.03, 0.22, 0.7, 2)], { gain: 1.15, haptic: 'breakL', stop: 0.04, shake: 0.11 }),
  'pickup.clink': ev('f3_foley', [n('coin_clink', 0, 0.5, 1, 0, { pv: 0.1 })], { gain: 0.7 }),   // a dropped coin touching the ground
  // 종 (가락은 BELL — sound.js 가 층으로 푼다)
  'bell.toll': ev('f3_bell', [n('bell_toll', 0, 0.68), s('drop', 0, 0.5, 0.9), o('bell', 0.004, 0.35, 0.5, 1)], { duck: [0.5, 2.4], haptic: 'toll', shake: 0.3, stop: 0, zoom: 1.04, zoomT: 1.2 }),
  // 건넘 (CROSSING — docs/v2/SOUND_FEEL.md 15): the staged bell crossing (src/v2/game/crossing.js). Its first toll is 'bell.toll' above.
  // gather = the bell's light gathers · rush = the rising rush under the passage, cut at its top where the second toll lands (rush.long: the last 1.25 s of the
  // three-second form) · beat = one heartbeat ring of the passage (the scene lowers the level and raises the pitch a little per beat) · loop.cross = the bed
  // under the passage, stopped by the second toll · arrive.past / arrive.now = the second toll with its tail (warm and low towards 1697, cold and glassy
  // towards tonight) · dull = the refused crossing. None of them sits in the world (flat): the whole picture is the bell.
  'cross.gather': ev('f3_bell', [s('shimmer', 0, 0.5, 1.25), s('wisp', 0, 0.45, 1.2, 1)], { gain: 0.7, flat: true }),
  'cross.rush': ev('f3_big', [n('cross_rush', 0, 0.75, 1, 0, { pv: 0, gv: 0 })], { gain: 0.85, flat: true }),
  'cross.rush.long': ev('f3_big', [n('cross_rush', 1.75, 0.75, 1, 0, { pv: 0, gv: 0 }), s('riser', 0, 0.4, 1, 0, { el: 'holy' })], { gain: 0.85, flat: true }),
  'cross.beat': ev('f3_bell', [n('cross_swell', 0, 0.8, 1, 0, { pv: 0.02, gv: 0.03 })], { gain: 0.9, flat: true, haptic: 'crossBeat' }),
  'loop.cross': ev('f3_loop', [], { loop: 'holy', gain: 0.2, life: 9, flat: true }),
  'cross.arrive.past': ev('f3_bell', [n('bell_toll', 0, 0.42, 0.84), n('cross_tail_past', 0.03, 0.62, 1, 0, { pv: 0 }), s('drop', 0, 0.35, 0.8)], { duck: [0.5, 2.4], haptic: 'crossArrive' }),
  'cross.arrive.now': ev('f3_bell', [n('bell_toll', 0, 0.42, 1.19), n('cross_tail_now', 0.03, 0.55, 1, 0, { pv: 0 }), s('shimmer', 0.08, 0.3, 1.4, 1)], { duck: [0.5, 2.4], haptic: 'crossArrive' }),
  // (WHIP2 - the bell that will not answer: lower and heavier, on the big bus - the bell bus sends to the hall reverb and a refusal has NO tail -, flat, with a sub thump under it)
  'cross.dull': ev('f3_big', [n('bell_dull', 0, 1, 0.8, 0, { pv: 0.01 }), s('thud', 0, 0.7, 0.62), s('sub', 0.005, 0.55, 0.9), s('knock', 0.03, 0.22, 0.6, 1)], { haptic: 'dull', flat: true, roomK: 0 }),
  // 화면들 (SCREENS — docs/v2/UI_API.md 10): small, flat, never over a fight's sounds. book.chime = an entry was written (the book chip comes up)
  'book.chime': ev('f3_ui', [n('bell_high', 0, 0.34, 1, 0, { pv: 0, gv: 0.03 }), n('bell_high', 0.16, 0.2, 1.498, 1, { pv: 0, gv: 0.03 })], { flat: true, gain: 0.5 }),
  'moon.full': ev('f3_bell', [n('bell_high', 0, 0.42, 0.75, 0, { pv: 0, gv: 0.03 }), n('bell_high', 0.09, 0.26, 1.123, 1, { pv: 0, gv: 0.03 }), s('shimmer', 0.03, 0.2, 1.5, 1)], { flat: true, gain: 0.62, haptic: 'chime' }),   // ULT: the moon of the gauge is full - one short bell and one light tap (game/index.js _moonTick)
  'card.rise': ev('f3_ui', [n('ui_open', 0, 0.42, 1.18), n('cloth', 0.01, 0.2, 1.3, 1)], { flat: true, gain: 0.5 }),   // a card 「… 얻었습니다.」 rises
  'shop.buy': ev('f3_ui', [n('coin_clink', 0, 0.6, 1, 0, { pv: 0.06 }), n('coin_clink', 0.08, 0.42, 1.18, 0, { pv: 0.06 }), n('ui_ok', 0.03, 0.34)], { flat: true, gain: 0.65 }),   // a purchase: silver changes hands
  'shop.deny': ev('f3_ui', [n('ui_deny', 0, 0.55), n('coin_clink', 0.02, 0.18, 0.7, 1)], { flat: true, gain: 0.6 }),   // a refusal: not enough silver, no room, no use for it now
  'draught.use': ev('f3_bell', [n('bell_mid', 0, 0.5, 1.26, 0, { pv: 0, gv: 0.03 }), s('shimmer', 0.02, 0.4, 1.3), n('ring', 0.05, 0.25, 1.2, 1)], { gain: 0.8, haptic: 'chime' }),   // a draught of holy water keeps the hero on his feet
});
// 마법·종 가락·고리도 사건 이름으로 부를 수 있게 펼친다: magic.<원소>.<charge|release|impact>, loop.magic.<원소>, bell.<가락>
const X = {};
for (const el of ELEMENTS) {
  const m = MAGIC[el];
  X[`magic.${el}.charge`] = ev('f3_magic', m.charge, { gain: 0.8 });
  X[`magic.${el}.release`] = ev('f3_magic', m.release, { gain: 0.95, haptic: 'cast' });
  X[`magic.${el}.impact`] = ev('f3_big', m.impact, { gain: 0.95, stop: m.stop, shake: m.shake, zoom: m.zoom, zoomT: m.zoomT, duck: m.duck, haptic: m.haptic });
  X[`loop.magic.${el}`] = ev('f3_loop', [], { loop: m.loop, gain: m.loopG, life: 8 });
}
for (const b of BELLS) {
  const ls = BELL[b].notes.map(([semi, at, vel]) => (semi >= 9 ? L('n', 'bell_high', at, 0.62 * vel, Math.pow(2, (semi - 12) / 12), 0, { pv: 0, gv: 0.03 }) : L('n', 'bell_mid', at, 0.7 * vel, Math.pow(2, semi / 12), 0, { pv: 0, gv: 0.03 })));
  X[`bell.${b}`] = ev('f3_bell', ls, { duck: [0.5, 2.6], haptic: 'chime', gain: 0.72 });
}
// 마법 (MAGIC, 2026-11-29 — docs/v2/SOUND_FEEL.md 18): the echo, the knell, Sera's lantern, the queen's voice. Layered from the packs and the synth (nothing new
// was recorded). The effect presets ask for them through the bridge (fxbridge.js 'magic.echo' ...); echo.* / knell.small / knell.post follow the night's pitch there.
//   echo.ring = a small clear bell with a searching tail (the rising wisp) · echo.ping = one brighter note per ghost found (the bridge steps it up a whole tone
//   twice) · echo.none = the same bell a fourth lower with a breath: nothing here · knell.toll = the deep toll (the bridge plays it three times, a fourth apart) ·
//   knell.breath = her last breath under the first toll · knell.shimmer = the soft high end · knell.small / knell.post = one toll for a lesser one / a knell hung
//   on a post · lantern.strike = a struck glass · loop.lantern = the low warm drone while the light holds · lantern.crack = the rim breaks ·
//   queen.sweep / queen.scream / queen.shatter = her voice as a weapon, and her song breaking like glass.
// LEVELS (MAGICFIX 2026-11-29, from the verifier's offline figures through the game's mix; every level here is linear, the event gain stays at 1 and the rest is in the
// layers): echo.ring +6.0 dB (-26.0 -> about -20 LUFS-M) · echo.ping +5.5 (-25.5 -> -20) · echo.none +6.5 (-31.5 -> -25: 5 dB under the ring) · queen.scream +7.4
// (-23.1 -> -15.7) · queen.sweep +6.9 (-26.9 -> -20) · queen.shatter +4.8 (-27.6 -> about -22: its glass has variants 1.6 dB apart) · knell.breath +11.7 (-38.7 -> -27).
// Measured after (tools/v2/sound_check.mjs --quick --no-demos, LUFS-M / peak before the master): echo.ring -19.8 / -13.2 · echo.ping -19.8 / -14.0 · echo.none -24.8 / -18.7 ·
// queen.scream -15.7 / -7.2 · queen.sweep -19.8 / -12.5 · queen.shatter -20.4 / -9.1 (before its last 0.8 dB down) · knell.breath -26.8 / -21.3 · knell.toll unchanged -13.1 / -3.2.
const MGX = {
  'echo.ring': ev('f3_bell', [n('bell_high', 0, 0.37, 1.0, 0, { pv: 0, gv: 0.03 }), s('wisp', 0.01, 0.62, 1.4), s('shimmer', 0.05, 0.27, 1.5, 1)], { gain: 1.0 }),
  // THE BELL STRIKES, THE GREAT BLOW (ULT, 2026-12-24 - docs/v2/FX.md 19; the show asks for them: src/v2/game/ultshow.js). bell.blow = the hand bell struck to hit: the clear bell, a mid bell under it and a push of air ·
  // bell.strike = it reaches a body · ult.rise = the night draws its breath: the swell that runs into the first toll · ult.toll = one of the three (the show raises them by a tone each time) · ult.lance = one lance (it climbs) · ult.slam = the whole weight of it
  'bell.blow': ev('f3_bell', [n('bell_mid', 0, 0.62, 1.335, 0, { pv: 0, gv: 0.02 }), n('bell_high', 0, 0.34, 1.0, 0, { pv: 0, gv: 0.03 }), s('sub', 0.004, 0.62, 1.1), s('air', 0.01, 0.55, 0.75), s('wisp', 0.02, 0.4, 1.1, 1)], { gain: 1.0, haptic: 'bellBlow', duck: [0.7, 0.5] }),
  'bell.strike': ev('f3_hit', [s('thud', 0, 0.75, 0.9), s('knock', 0, 0.35, 0.8), n('ring', 0.004, 0.42, 0.9, 0), n('bell_high', 0, 0.12, 1.498, 1, { pv: 0 })], { gain: 0.95 }),
  'ult.rise': ev('f3_big', [s('riser', 0, 0.42, 0.62, 0, { el: 'holy' }), s('air', 0.02, 0.8, 0.4), s('wisp', 0.05, 0.6, 0.6), n('cross_swell', 0.0, 0.5, 0.94, 1, { pv: 0, gv: 0 }), s('shimmer', 0.2, 0.3, 0.75, 1)], { gain: 1.0, flat: true, haptic: 'cast', duck: [0.35, 2.6] }),
  'ult.toll': ev('f3_bell', [n('bell_toll', 0, 0.86, 1, 0, { pv: 0, gv: 0 }), n('bell_mid', 0, 0.3, 1, 0, { pv: 0, gv: 0 }), s('drop', 0, 0.5, 1.1), s('sub', 0.004, 0.6, 1), s('air', 0.02, 0.4, 0.6, 1)], { gain: 1.0, flat: true, haptic: 'ultToll' }),
  'ult.lance': ev('f3_magic', [n('glass_ring', 0, 0.42, 1.1, 0, { pv: 0.01 }), s('zap', 0, 0.2, 0.7), s('snap', 0, 0.3, 1.2), s('thud', 0.004, 0.4, 1.2, 1)], { gain: 0.9, haptic: 'hitL' }),
  'ult.leap': ev('f3_big', [s('air', 0, 0.9, 0.9), s('air', 0.06, 0.7, 1.5, 1)], { gain: 0.9, flat: true }),
  'ult.slam': ev('f3_big', [n('bell_toll', 0, 0.8, 0.63, 0, { pv: 0, gv: 0 }), s('drop', 0, 0.95, 0.8), s('sub', 0, 1.0, 0.8), o('explode', 0.002, 0.42, 0.8), n('debris', 0.05, 0.4, 0.85), n('glass_ring', 0.03, 0.3, 0.7, 1), s('shimmer', 0.12, 0.35, 1.2, 1), n('cross_tail_now', 0.1, 0.35, 0.84, 1, { pv: 0 })], { gain: 1.0, flat: true, haptic: 'ultSlam', duck: [0.25, 1.6] }),
  'echo.none': ev('f3_bell', [n('bell_high', 0, 0.21, 0.749, 0, { pv: 0, gv: 0.03 }), s('wisp', 0.01, 0.35, 0.8), s('air', 0.03, 0.16, 0.6, 1)], { gain: 1.0 }),
  'echo.ping': ev('f3_magic', [n('bell_high', 0, 0.4, 1.498, 0, { pv: 0, gv: 0.02 }), n('ring', 0.008, 0.16, 1.7, 1)], { gain: 1.0 }),
  'knell.toll': ev('f3_bell', [n('bell_toll', 0, 0.78, 0.84, 0, { pv: 0 }), s('drop', 0, 0.55, 0.8), s('sub', 0.004, 0.45, 0.8), o('bell', 0.004, 0.3, 0.42, 1), n('cross_tail_past', 0.06, 0.3, 0.84, 1, { pv: 0 })], { duck: [0.5, 2.6], haptic: 'toll' }),
  'knell.breath': ev('f3_enemy', [o('screech', 0, 0.37, 0.42), s('air', 0, 1.27, 0.45), s('wisp', 0.06, 0.69, 0.55, 1)], { gain: 1.0 }),
  'knell.shimmer': ev('f3_magic', [s('shimmer', 0, 0.5, 1.5), n('bell_high', 0.12, 0.2, 2, 1, { pv: 0 }), n('cross_tail_now', 0.05, 0.22, 1.19, 2, { pv: 0 })], { gain: 0.6 }),
  'knell.small': ev('f3_bell', [n('bell_mid', 0, 0.6, 0.749, 0, { pv: 0, gv: 0.03 }), s('drop', 0, 0.3, 1.1), s('shimmer', 0.1, 0.2, 1.2, 1)], { gain: 0.8, haptic: 'chime' }),
  'knell.post': ev('f3_bell', [n('bell_mid', 0, 0.55, 1, 0, { pv: 0, gv: 0.03 }), n('bell_high', 0.01, 0.2, 1, 1, { pv: 0 }), s('shimmer', 0.06, 0.25, 1.2, 1)], { gain: 0.75, haptic: 'chime' }),
  'lantern.strike': ev('f3_magic', [n('ring', 0, 0.5, 1.45, 0, { pv: 0.02 }), n('bell_high', 0.004, 0.22, 1.19, 0, { pv: 0 }), s('snap', 0, 0.1, 1.7, 1), s('wisp', 0.02, 0.3, 0.9, 1)], { gain: 0.7, haptic: 'cast' }),
  'loop.lantern': ev('f3_loop', [], { loop: 'holy', gain: 0.13, life: 6 }),
  'lantern.crack': ev('f3_magic', [n('clay_tinkle', 0, 0.3, 1.5, 0, { sv: 0.05 }), s('snap', 0, 0.3, 1.3), n('ring', 0.012, 0.16, 0.9, 1)], { gain: 0.6 }),
  'queen.sweep': ev('f3_enemy', [o('screech', 0, 0.6, 0.8), s('air', 0, 1.2, 0.7), s('wisp', 0, 1.0, 0.7), n('cloth', 0.01, 0.6, 0.8, 1)], { gain: 1.0 }),
  'queen.scream': ev('f3_big', [o('screech', 0, 1.38, 0.62), o('screech', 0.03, 0.89, 0.93, 1), s('zap', 0, 0.45, 0.6), s('air', 0, 1.11, 1.3), s('sub', 0.01, 0.89, 1.2)], { gain: 1.0, haptic: 'hitH' }),
  'queen.shatter': ev('f3_enemy', [n('clay_tinkle', 0, 0.65, 1.7, 0, { sv: 0.06 }), n('ring', 0, 0.39, 1.9), s('snap', 0, 0.39, 1.5, 1)], { gain: 1.0 }),
};
// FX3 (2026-11-29, docs/v2/SOUND_FEEL.md 19): three sounds for three new pictures, layered from the packs and the synth (nothing recorded, nothing generated). All on the magic
// bus (five voices, not counted by the flurry rule of the enemy bus: a kill's own voices stay as they are). The other new pictures are silent on purpose - a death's sound is
// the kill layer of the blow that dealt it.
//   cast.break = the mage's ring of script shatters (the queen's broken song a fifth higher and thinner) · death.armor = the keeper's plates come down (clang, a hoop's ring,
//   debris) 0.3 s after the armour gives way · ghost.rise = a called ghost rises out of its circle (a low wisp and breath, a far high bell from high quality)
const FX3X = {
  'cast.break': ev('f3_magic', [n('clay_tinkle', 0, 0.5, 2.2, 0, { sv: 0.06 }), n('ring', 0, 0.3, 2.5), s('snap', 0, 0.3, 1.9, 1)], { gain: 0.9 }),
  'death.armor': ev('f3_magic', [o('clang', 0, 0.55, 0.72), n('hoop_ring', 0.04, 0.4, 0.8, 1), n('debris', 0.06, 0.5, 0.85, 1)], { gain: 0.9 }),
  'ghost.rise': ev('f3_magic', [s('wisp', 0, 0.6, 0.62), s('air', 0.02, 0.5, 0.5, 1), n('bell_high', 0.12, 0.1, 0.5, 2, { pv: 0 })], { gain: 0.85 }),
};
// AMBIENCE (2026-12-23, docs/v2/SOUND_FEEL.md 20): the ground under a foot. step.<gait>.<ground>, move.land.<ground>, move.land_heavy.<ground>, move.dash.<ground>; stone keeps the
// old names. Levels are set so that every ground is as loud as stone within 2 dB. The hero: a light boot and leather. The others: iron plates, dry bones, Sera's small heel.
const GR = {
  earth: [[o('step_dirt', 0, 0.85, 0.95)], [o('step_dirt', 0, 0.5, 0.88)], 0.05],
  wood: [[o('step_wood', 0, 0.9, 0.98), s('knock', 0, 0.05, 0.62, 2)], [o('step_wood', 0, 1.0, 0.8), s('knock', 0, 0.2, 0.6)], 0.04],
  grass: [[n('grass', 0, 0.13), o('step_dirt', 0, 0.4, 0.9)], [n('grass', 0, 0.2, 0.85), o('step_dirt', 0, 0.4, 0.85)], 0],
  water: [[o('step_water', 0, 0.85, 1.0), o('step_stone', 0, 0.35, 0.92, 1)], [o('step_water', 0, 1.0, 0.85), o('step_stone', 0, 0.4, 0.9)], 0],
  bone: [[o('step_bone', 0, 0.8, 1.05), o('step_dirt', 0, 0.35, 0.95, 1)], [o('step_bone', 0, 0.9, 0.85), o('bone_rattle', 0.02, 0.25, 1.1, 1)], 0.05],
  // PIECE 2 (MAGIC): dry petals over stone · broken tile and splinters · baked clay tiles, a little hollow (the order is the order of ground.js GROUND)
  petal: [[n('grass', 0, 0.1, 1.5), o('step_stone', 0, 0.55, 0.92)], [n('grass', 0, 0.2, 1.35), o('step_stone', 0, 0.6, 0.86)], 0],
  shard: [[n('debris', 0, 0.12, 1.5), o('step_stone', 0, 0.7, 1.05)], [n('clay_tinkle', 0, 0.2, 1.1), o('step_stone', 0, 0.7, 0.9)], 0.04],
  clay: [[o('step_stone', 0, 0.8, 1.08), s('knock', 0, 0.05, 1.1, 1)], [o('step_stone', 0, 0.85, 0.98), s('knock', 0, 0.16, 0.9)], 0.03],
};
const GRX = {};
for (const g in GR) {
  const [st, ld, sc] = GR[g], sf = (k, q) => (sc ? [s('scuff', 0, sc * k, g === 'wood' ? 1.1 : 0.8, q)] : []);
  GRX['step.walk.' + g] = ev('f3_step', st, { gain: 1.15 });
  GRX['step.run.' + g] = ev('f3_step', [...st, ...sf(2, 2)], { gain: 1.5 });
  GRX['step.sprint.' + g] = ev('f3_step', [...st, ...sf(3, 1), n('gear', 0.01, 0.1, 1.1, 2)], { gain: 1.6 });
  GRX['move.land.' + g] = ev('f3_foley', [o('land', 0, 0.8), ...ld, n('gear', 0.015, 0.2, 0.95, 1)], { gain: 1.3, haptic: 'land' });
  GRX['move.land_heavy.' + g] = ev('f3_foley', [o('land_heavy', 0, 0.8), s('sub', 0, 0.4, 1.1), ...ld, n('debris', 0.03, 0.12, 1.2, 1), n('gear', 0.02, 0.3, 0.9, 1)], { haptic: 'landHeavy', shake: 0.14, stop: 0 });
  GRX['move.dash.' + g] = ev('f3_foley', [o('dash_burst', 0, 0.6), o('dash', 0, 0.6, 1.05), n('cloth', 0.01, 0.4, 1.1, 1), ...ld.slice(0, 1), s('air', 0, 0.3, 1.1, 1)], { haptic: 'dash' });
}
const FOE = {
  'step.iron': ev('f3_foe', [o('step_metal', 0, 0.8, 0.72), n('plates', 0.015, 0.24, 0.85), s('sub', 0, 0.16, 1.3, 1)], { gain: 1.1 }),
  'step.bones': ev('f3_foe', [o('step_bone', 0, 1.0, 1.12)], { gain: 1.0 }),
  'step.drag': ev('f3_foe', [o('step_flesh', 0, 1.0, 0.9), s('scuff', 0.02, 0.2, 0.6, 1)], { gain: 1.1 }),
  'step.sera': ev('f3_foe', [n('heel', 0, 0.26), n('cloth', 0.01, 0.06, 1.3, 1)], { gain: 0.8 }),
  'step.other': ev('f3_foe', [o('step_stone', 0, 1.0, 0.9)], { gain: 0.9 }),
};
/** the event of a ground: GROUND_EVENT[name][code] (feel/ground.js GROUND: 0 stone, 1 earth, 2 wood, 3 grass, 4 water, 5 bone) - ready names, nothing is joined at a step */
export const GROUND_EVENT = Object.freeze(Object.fromEntries(['step.walk', 'step.run', 'step.sprint', 'move.land', 'move.land_heavy', 'move.dash'].map((k) => [k, Object.freeze([k, ...Object.keys(GR).map((g) => k + '.' + g)])])));
// PIECE 2 (MAGIC, 2026-12-23, docs/v2/SOUND_FEEL.md 21): the Rose Convent. Samples of its own by formula (tools/v2/audio/piece2_sounds.py), laid over the packs. Nothing here uses the danger's scream or the
// knell's bells: a candle is glass over D, the stopped who leave are a breath and a cup.
//   light.*   the lantern's work: a wick takes the flame + a note (lights.js steps it up the scale) · a mirror takes the light · a hedge gives way · a flame dies · rose.wake the seventh candle's chord
//   part.*    what moves (parts.js) · wind.* the gust and the second before it · veil.breath the nun who snuffs · still.free one of the stopped goes: breath, cup, two steps
//   bride.*   lash, bloom, waltz, her walk through the glass, the drain, the tie, the bind and its thorns, her years
const P2X = {
  'light.candle': ev('f3_magic', [n('candle_catch', 0, 0.5, 1)], { gain: 1 }),
  'light.note': ev('f3_bell', [n('candle_note', 0.03, 0.5, 1, 0, { pv: 0, gv: 0.02 })], { gain: 1, haptic: 'chime' }),
  'rose.wake': ev('f3_big', [n('rose_chord', 0.42, 1.0, 1, 0, { pv: 0, gv: 0 }), n('gust', 0.3, 0.22, 0.62, 1, { pv: 0 })], { gain: 1, duck: [0.55, 3.2], haptic: 'chime' }),
  'light.mirror': ev('f3_magic', [n('glass_ring', 0, 0.5, 1), n('candle_catch', 0, 0.3, 1.2, 1)], { gain: 1, haptic: 'chime' }),
  'light.thorn': ev('f3_magic', [n('thorn', 0, 0.9, 0.9), n('candle_catch', 0.05, 0.45, 0.72), n('thorn', 0.22, 0.6, 1.1, 0, { sv: 0.05 }), n('thorn', 0.5, 0.45, 0.95, 1, { sv: 0.05 })], { gain: 1 }),
  'light.blown': ev('f3_magic', [n('veil_breath', 0, 0.26, 1.7), s('scuff', 0.02, 0.3, 0.6, 1)], { gain: 1 }),
  'thorn.hit': ev('f3_magic', [n('thorn', 0, 0.62, 1.1), n('grass', 0.02, 0.2, 1.3, 1)], { gain: 1 }),
  'cloth.tear': ev('f3_magic', [n('cloth', 0, 0.7, 1.3), o('slash', 0, 0.3, 1.5, 1), n('cloth', 0.06, 0.4, 0.8, 1)], { gain: 0.8 }),
  'whip.temper': ev('f3_magic', [n('hoop_ring', 0, 0.2, 0.5, 0, { pv: 0.02 }), n('ring', 0.004, 0.12, 0.42, 1)], { gain: 1 }),
  'mirror.dull': ev('f3_magic', [n('glass_ring', 0, 0.2, 0.55), s('knock', 0, 0.5, 0.7), n('ring', 0.004, 0.16, 0.6, 1)], { gain: 1 }),
  'wind.warn': ev('f3_magic', [n('gust', 0, 0.2, 1.5), n('grass', 0.05, 0.12, 1.6, 1)], { gain: 1 }),
  'wind.gust': ev('f3_magic', [n('gust', 0, 0.62, 1)], { gain: 1 }),
  'veil.breath': ev('f3_enemy', [n('veil_breath', 0, 0.75, 1)], { gain: 1 }),
  'veil.puff': ev('f3_enemy', [n('veil_breath', 0, 0.5, 1.5)], { gain: 1 }),
  'part.door': ev('f3_magic', [o('step_wood', 0, 0.9, 0.42), n('wood_clatter', 0.02, 0.24, 0.55, 1), s('scuff', 0, 0.4, 0.42)], { gain: 1.9 }),
  'part.door.end': ev('f3_magic', [o('step_wood', 0, 1.3, 0.55), s('knock', 0, 0.6, 0.5), n('gear', 0.02, 0.3, 0.7, 1)], { gain: 1.6 }),
  'part.shutter': ev('f3_magic', [n('hoop_ring', 0, 0.16, 0.42), s('scuff', 0, 0.5, 0.5), n('gear', 0.04, 0.4, 0.6, 1)], { gain: 1 }),
  'part.shutter.end': ev('f3_magic', [o('clang', 0, 0.6, 0.52), s('knock', 0, 0.7, 0.5), n('hoop_ring', 0.02, 0.26, 0.6, 1)], { gain: 1, haptic: 'dull' }),
  'part.thorn': ev('f3_magic', [n('thorn', 0, 0.8, 0.85), n('thorn', 0.16, 0.5, 1.05, 0, { sv: 0.05 }), n('grass', 0.1, 0.3, 0.8, 1)], { gain: 1 }),
  'part.slide': ev('f3_magic', [s('scuff', 0, 0.7, 0.36), o('step_stone', 0, 0.6, 0.6), n('debris', 0.05, 0.16, 0.7, 1)], { gain: 2.6 }),
  'part.glass': ev('f3_magic', [n('glass_lid', 0, 0.7, 1)], { gain: 1 }),
  'part.rope': ev('f3_magic', [n('draw', 0, 0.4, 0.6), n('cloth', 0.05, 0.4, 0.6), n('gear', 0.12, 0.3, 0.7, 1)], { gain: 1 }),
  'still.free': ev('f3_magic', [n('veil_breath', 0, 0.42, 0.72), n('clay_tinkle', 0.42, 0.16, 1.25, 0, { sv: 0 }), o('step_stone', 0.72, 0.5, 0.95), n('cloth', 0.74, 0.18, 0.9, 1), o('step_stone', 1.18, 0.36, 0.9)], { gain: 1 }),
  'maid.knock': ev('f3_magic', [o('step_wood', 0, 0.7, 1.5), n('glass_ring', 0, 0.12, 1.3), o('step_wood', 0.17, 0.55, 1.45)], { gain: 1.7 }),
  'maid.flash': ev('f3_enemy', [n('glass_ring', 0, 0.4, 1.4), n('ring', 0, 0.3, 1.9, 1)], { gain: 1 }),
  'maid.ring': ev('f3_magic', [n('glass_ring', 0, 0.5, 1.18, 0, { pv: 0 }), n('clay_tinkle', 0.03, 0.3, 1.9, 1, { sv: 0.04 })], { gain: 1 }),   // her porcelain rings at every third blow
  'maid.step': ev('f3_enemy', [n('cloth', 0, 0.5, 1.2), n('clay_tinkle', 0.03, 0.28, 2.1, 0, { sv: 0.04 })], { gain: 1 }),
  'bride.lash': ev('f3_enemy', [n('draw', 0, 0.42, 0.7), n('thorn', 0.05, 0.36, 1.2), n('cloth', 0.02, 0.4, 0.7, 1)], { gain: 1 }),
  'bride.crack': ev('f3_enemy', [o('whip_crack', 0, 0.85, 0.8), n('thorn', 0.01, 0.6, 1), n('grass', 0.06, 0.24, 1.3, 1)], { gain: 1 }),
  'bride.print': ev('f3_enemy', [n('heel', 0, 0.3, 0.9), n('grass', 0.02, 0.14, 1.6, 1)], { gain: 2 }),
  'bride.burst': ev('f3_big', [n('thorn', 0, 0.9, 0.8), s('thud', 0, 0.7, 0.8), n('grass', 0.03, 0.34, 1.1, 1)], { gain: 0.9 }),
  'bride.glassin': ev('f3_enemy', [n('glass_ring', 0, 0.42, 0.75), n('cloth', 0.02, 0.4, 0.8), n('veil_breath', 0, 0.3, 0.8, 1)], { gain: 1 }),
  'bride.glassout': ev('f3_enemy', [n('glass_ring', 0, 0.5, 0.9), n('clay_tinkle', 0.02, 0.3, 1.8, 1, { sv: 0.04 })], { gain: 1 }),
  'bride.refused': ev('f3_big', [n('glass_ring', 0, 0.7, 0.62), n('clay_crash', 0, 0.5, 1.5), o('screech', 0.05, 0.4, 0.72, 1)], { gain: 0.9 }),
  'bride.drain': ev('f3_enemy', [n('gust', 0, 0.6, 0.62), n('cross_rush', 0, 0.22, 0.7, 1), s('air', 0, 0.7, 0.5)], { gain: 1 }),
  'bride.age': ev('f3_big', [n('cross_swell', 0, 0.5, 0.7), n('gust', 0, 0.5, 0.5), n('debris', 0.5, 0.4, 0.8), n('glass_ring', 0.75, 0.5, 0.5, 0, { pv: 0 }), o('screech', 0.35, 0.34, 0.5, 1)], { gain: 1, duck: [0.55, 1.4], haptic: 'toll' }),
  'bride.clamp': ev('f3_magic', [n('glass_ring', 0, 0.3, 0.8), s('air', 0, 0.4, 0.8, 1)], { gain: 1 }),
  'bride.tie': ev('f3_big', [n('gear', 0, 0.8, 0.8), n('thorn', 0, 0.5, 0.8), o('clang', 0, 0.4, 0.62), n('draw', 0.06, 0.5, 0.55, 1)], { gain: 1, haptic: 'guard' }),
  'bride.pull': ev('f3_enemy', [n('draw', 0, 0.6, 0.85), n('cloth', 0.02, 0.7, 0.7), n('gear', 0.03, 0.4, 0.9, 1)], { gain: 1 }),
  'bride.bind': ev('f3_big', [n('thorn', 0, 1.0, 0.66), n('thorn', 0.14, 0.8, 0.76), n('thorn', 0.3, 0.7, 0.7, 0, { sv: 0.04 }), s('thud', 0, 0.6, 0.7)], { gain: 0.9, haptic: 'hitH' }),
  'bride.burn': ev('f3_magic', [n('candle_catch', 0, 0.9, 0.72), n('thorn', 0.08, 0.6, 1.15), n('candle_note', 0.02, 0.34, 0.75, 0, { pv: 0 })], { gain: 0.82 }),
  'bride.free': ev('f3_big', [n('thorn', 0, 1.0, 1.2), n('candle_catch', 0, 0.9, 0.62), n('candle_note', 0.03, 0.5, 1, 0, { pv: 0 }), n('grass', 0.06, 0.4, 0.8, 1)], { gain: 0.66, haptic: 'chime' }),
  'anchor.warm': ev('f3_bell', [n('bell_toll', 0, 0.62, 0.84, 0, { pv: 0 }), n('bell_mid', 0, 0.3, 0.42, 0, { pv: 0 }), n('cross_tail_past', 0.06, 0.3, 0.84, 1, { pv: 0 })], { gain: 1, duck: [0.5, 2.6], haptic: 'toll' }),
  'anchor.answer': ev('f3_bell', [n('bell_toll', 0, 0.6, 1, 0, { pv: 0 }), n('candle_note', 0.35, 0.34, 0.5, 0, { pv: 0 }), n('cross_tail_now', 0.06, 0.3, 1, 1, { pv: 0 })], { gain: 1, duck: [0.5, 2.8], haptic: 'toll' }),
};
/** PIECE 4: Bran's iron, laid under the blow the table of weapons gives (blunt): a low clang, the ground under it, a dull knock. Asked for by name from play/bran.js; no new files */
const BRN = {
  'bran.hit': ev('f3_foley', [o('clang', 0, 0.5, 0.74), s('sub', 0, 0.42, 0.95), s('thud', 0, 0.5, 0.8)], { gain: 0.9 }),
  'bran.rim': ev('f3_foley', [o('knight_guard', 0, 0.55, 0.8), o('clang', 0.004, 0.42, 0.88), s('sub', 0, 0.36, 1.05), s('thud', 0, 0.4, 0.9, 1)], { gain: 0.9 }),
  'bran.anvil': ev('f3_big', [o('clang', 0, 0.7, 0.62), n('ring', 0.012, 0.6, 0.72, 0, { pv: 0 }), s('sub', 0, 0.85, 0.72), s('thud', 0, 0.7, 0.66), n('debris', 0.03, 0.34, 0.8, 1)], { gain: 0.95, haptic: 'hitH' }),
  'bran.note': ev('f3_big', [n('ring', 0, 0.8, 1.34, 0, { pv: 0 }), n('bell_high', 0, 0.16, 0.9, 1, { pv: 0 }), o('clang', 0, 0.3, 1.5, 1, { pv: 0 })], { gain: 0.8 }),   // the anvil answers: every third blow, always the same note
  'bran.floor': ev('f3_big', [o('hit_stone', 0, 0.6, 0.72), s('sub', 0, 0.7, 0.7), s('thud', 0, 0.6, 0.62), n('debris', 0.02, 0.4, 0.85, 1)], { gain: 0.9, haptic: 'landHeavy' }),
  'bran.land': ev('f3_big', [o('ground_bounce', 0, 0.7, 0.8), o('clang', 0, 0.5, 0.66), s('sub', 0, 0.8, 0.7), n('debris', 0.03, 0.4, 0.8, 1)], { gain: 0.95, haptic: 'landHeavy' }),
  'bran.surge': ev('f3_foley', [n('plates', 0, 0.55, 0.82), n('cloth', 0, 0.4, 0.7), s('air', 0, 0.3, 0.7, 1)], { gain: 0.9 }),
  'bran.raise': ev('f3_foley', [o('knight_guard', 0, 0.5, 0.76), n('gear', 0.01, 0.34, 0.8, 1)], { gain: 0.85, haptic: 'guard' }),
  'bran.block': ev('f3_foley', [o('clang', 0, 0.6, 0.7), s('sub', 0, 0.45, 0.9), s('knock', 0, 0.4, 0.62)], { gain: 0.95, haptic: 'guard' }),
  'bran.parry': ev('f3_big', [o('clang', 0, 0.75, 0.86), n('ring', 0, 0.75, 1.0, 0, { pv: 0 }), s('sub', 0, 0.5, 0.95), s('snap', 0, 0.3, 0.8, 1)], { gain: 1, haptic: 'hitH' }),
  'bran.break': ev('f3_big', [o('clang', 0, 0.8, 0.56), n('plates', 0.03, 0.7, 0.7), s('sub', 0, 0.6, 0.8), n('wood_crack', 0.01, 0.5, 0.7, 1)], { gain: 1, haptic: 'hitF' }),
  'bran.plant': ev('f3_big', [o('hit_stone', 0, 0.75, 0.66), o('clang', 0.004, 0.5, 0.6), s('sub', 0, 0.8, 0.66), n('debris', 0.03, 0.4, 0.9, 1)], { gain: 0.95, haptic: 'landHeavy' }),
  'bran.charge': ev('f3_foley', [n('plates', 0, 0.75, 0.72), n('cloth', 0, 0.5, 0.62), s('air', 0, 0.55, 0.58)], { gain: 0.95 }),
  'bran.ram': ev('f3_foley', [o('knight_guard', 0, 0.7, 0.66), o('clang', 0, 0.45, 0.7), s('sub', 0, 0.6, 0.85), s('thud', 0, 0.55, 0.7)], { gain: 0.95, haptic: 'hitM' }),
  'bran.crush': ev('f3_big', [o('clang', 0, 0.75, 0.58), o('hit_heavy', 0, 0.5, 0.7), s('sub', 0, 0.9, 0.7), n('plates', 0.03, 0.5, 0.8), n('debris', 0.04, 0.34, 0.8, 1)], { gain: 1, haptic: 'hitF' }),
  'bran.meet': ev('f3_big', [o('clang', 0, 0.9, 0.5), n('ring', 0.02, 0.6, 0.56, 0, { pv: 0 }), s('sub', 0, 1, 0.58), s('thud', 0, 0.8, 0.55), n('plates', 0.05, 0.6, 0.62), n('debris', 0.08, 0.4, 0.75, 1)], { gain: 1, haptic: 'hitF', duck: [0.5, 0.8] }),
  'bran.bell': ev('f3_bell', [n('bell_mid', 0, 0.55, 0.62, 0, { pv: 0 }), o('clang', 0, 0.5, 0.66), n('ring', 0.01, 0.5, 0.66, 0, { pv: 0 }), s('sub', 0, 0.5, 0.75)], { gain: 0.95, haptic: 'chime' }),
};
/** PIECE 4 (SOUND, 2026-12-24, docs/v2/SOUND_FEEL.md 22): iron and fire. The names of docs/v2/PIECE4.md 8.7 are the names here: the story asks for them with ['sound', name], the parts with row.sound, the rules' events
 *  through feel/iron.js. Samples by formula (tools/v2/audio/piece4_sounds.py), fetched only by chapter 5 (feel.warm4). pv 0 = a note: it keeps its pitch.
 *  THE SCALE (DAWN_SCALE): D minor without its sixth, D5 up to D6. The dawn sings its first six notes, the seventh is the anvil's own; each brother's stroke has one of them under it (feel/anvil.js). */
const NOTE = { pv: 0, gv: 0.02 };
const P4X = {
  // the blows, for whoever asks by name (the material does it by itself: hitFeel 'iron' | 'ember')
  'iron_dull': ev('f3_foley', [n('iron_dull', 0, 0.9), s('thud', 0, 0.4, 0.85, 1)], { gain: 1, stop: 0.03 }),
  'iron_glow': ev('f3_foley', [n('iron_glow', 0, 0.9), o('clang', 0, 0.3, 1.12, 1)], { gain: 1, stop: 0.06 }),
  'heat_rise': ev('f3_foe', [n('heat_rise', 0, 0.5, 1)], { gain: 1 }),   // the seam runs red before his strike: it may be struck now
  'molten_drop': ev('f3_foe', [n('molten_drop', 0, 0.6)], { gain: 1 }),
  'ember.kneel': ev('f3_magic', [n('plates_rattle', 0, 0.6, 0.72), n('iron_dull', 0.05, 0.8, 0.7), s('thud', 0.05, 0.5, 0.7), n('quench', 0.1, 0.24, 1.1, 1)], { gain: 1 }),
  'ember.rise': ev('f3_magic', [n('heat_rise', 0, 0.44, 0.84), n('plates_rattle', 0.05, 0.5, 0.86), n('fire_gust', 0.1, 0.2, 1.25, 1)], { gain: 1 }),
  'ember.turned': ev('f3_foe', [n('charge_scrape', 0, 0.3, 1.25, 0, { sv: 0.02 }), n('plates_rattle', 0.05, 0.36, 0.9, 1)], { gain: 1 }),   // Dit's shield is wrenched round
  'plates_rattle': ev('f3_foe', [n('plates_rattle', 0, 0.7)], { gain: 1 }),
  // the smith and his chain (sim.chain: tell, out, held | haul | back, reel, off)
  'hook_throw': ev('f3_enemy', [n('hook_throw', 0, 0.85, 1, 0, { pv: 0.02 })], { gain: 1 }),   // it whistles 0.7 s: he swings it 0.8 s before it flies
  'hook.out': ev('f3_foe', [o('whip', 0, 0.6, 0.72), n('gear', 0, 0.6, 1.1), n('plates', 0.02, 0.24, 1.3, 1)], { gain: 1 }),
  'hook_shield': ev('f3_magic', [n('hook_shield', 0, 0.95), s('sub', 0, 0.4, 0.95)], { gain: 1, haptic: 'guard' }),
  'hook.haul': ev('f3_magic', [n('big_chain', 0, 0.62, 1.75, 0, { pv: 0.02 }), n('hook_shield', 0, 0.34, 0.8), n('cloth', 0.04, 0.3, 0.7, 1)], { gain: 1, haptic: 'guard' }),
  'hook.reel': ev('f3_magic', [n('big_chain', 0, 0.55, 2.1, 0, { pv: 0.02 }), n('draw', 0, 0.36, 0.6, 1)], { gain: 1 }),
  'hook.back': ev('f3_foe', [n('big_chain', 0, 0.36, 1.5, 0, { pv: 0.03 }), s('scuff', 0, 0.3, 0.5, 1)], { gain: 1 }),
  // what moves
  'slab_slide': ev('f3_magic', [n('slab_slide', 0, 1, 1, 0, { pv: 0 }), s('sub', 0.95, 0.4, 0.85)], { gain: 1.1, haptic: 'landHeavy' }),   // it grinds 0.95 s, then lies
  'lean.grind': ev('f3_foe', [n('charge_scrape', 0, 0.34, 0.62, 0, { sv: 0.03 }), s('scuff', 0, 0.4, 0.34, 1)], { gain: 1 }),   // while he leans (movers.js, every beat)
  'lean.home': ev('f3_magic', [s('sub', 0, 0.55, 0.85), s('thud', 0, 0.7, 0.7), n('debris', 0.02, 0.4, 0.75), o('hit_stone', 0, 0.4, 0.62, 1)], { gain: 1, haptic: 'landHeavy' }),
  'thaw_fire': ev('f3_magic', [n('thaw_fire', 0, 0.95, 1, 0, { pv: 0 })], { gain: 1 }),   // drawn in 0.8 s, then it burns
  'portcullis': ev('f3_magic', [n('portcullis', 0, 0.95, 1, 0, { pv: 0 }), s('sub', 1.18, 0.4, 0.85)], { gain: 1 }),
  'grate_fall': ev('f3_magic', [n('grate_fall', 0, 0.9, 1, 0, { pv: 0.03 }), s('sub', 0.31, 0.35, 0.95, 1)], { gain: 1 }),   // the chain runs 0.3 s, then the iron strikes
  'grate.warn': ev('f3_enemy', [n('plates_rattle', 0, 0.62, 0.8), n('gear', 0.12, 0.6, 0.72), n('plates_rattle', 0.36, 0.5, 0.9)], { gain: 1 }),   // 0.8 s before it falls
  'grate.up': ev('f3_foe', [n('big_chain', 0, 0.3, 1.45, 0, { pv: 0.03 })], { gain: 1 }),
  'big_chain': ev('f3_magic', [n('big_chain', 0, 1, 0.95)], { gain: 1 }),
  'valve': ev('f3_magic', [n('valve', 0, 1, 1, 0, { pv: 0 })], { gain: 1 }),
  'quench': ev('f3_magic', [n('quench', 0, 0.8), s('sub', 0, 0.2, 1.2, 1)], { gain: 1 }),
  'plate_turn': ev('f3_magic', [n('plate_turn', 0, 0.7, 1, 0, NOTE)], { gain: 1, haptic: 'chime' }),
  'plate.on': ev('f3_magic', [n('plate_turn', 0, 0.62, 0.8, 0, NOTE), s('knock', 0, 0.4, 0.7)], { gain: 1 }),
  'plate.half': ev('f3_magic', [n('plate_turn', 0, 0.34, 1.06, 0, NOTE), s('knock', 0, 0.3, 0.9, 1)], { gain: 1 }),
  'plate.shut': ev('f3_magic', [n('iron_dull', 0, 0.8, 0.8), n('plate_turn', 0.02, 0.24, 0.56, 1, NOTE)], { gain: 1 }),
  // the breathing fire: half a second of breath, the roar, and what the shield does to it (two halves, one to each side: feel/iron.js)
  'gust_warn': ev('f3_magic', [n('gust_warn', 0, 1, 1, 0, { pv: 0 })], { gain: 1.15 }),
  'gust': ev('f3_magic', [n('fire_gust', 0, 0.85, 1, 0, { pv: 0.02 }), s('sub', 0, 0.35, 0.9, 1)], { gain: 1 }),
  'gust.split': ev('f3_magic', [n('gust_split', 0, 0.62, 1, 0, { pv: 0.02 })], { gain: 1 }),
  'gust.held': ev('f3_magic', [n('shield_set', 0, 0.6, 1.2), n('ring', 0.02, 0.3, 0.8, 1)], { gain: 1, haptic: 'guard' }),
  'fire.thaw': ev('f3_magic', [n('thaw_fire', 0, 0.95, 1, 0, { pv: 0 })], { gain: 1 }),   // (movers.js calls it so)
  // his shield, the captain
  'shield_set': ev('f3_magic', [n('shield_set', 0, 0.9), s('sub', 0, 0.4, 0.8)], { gain: 1, haptic: 'landHeavy' }),
  'shield_bash': ev('f3_magic', [n('shield_bash', 0, 0.95), s('sub', 0, 0.35, 0.95)], { gain: 1, stop: 0.1, haptic: 'hitH' }),
  'shield_ram': ev('f3_magic', [n('shield_ram', 0, 0.95), s('sub', 0.36, 0.45, 0.85), n('debris', 0.4, 0.3, 0.8, 1)], { gain: 1, stop: 0.1, haptic: 'hitH' }),
  'axe_stick': ev('f3_big', [n('axe_stick', 0, 0.95), s('sub', 0, 0.6, 0.8), n('debris', 0.02, 0.3, 0.85, 1)], { gain: 0.95, shake: 0.34, haptic: 'landHeavy' }),
  'charge_scrape': ev('f3_enemy', [n('charge_scrape', 0, 0.95, 1, 0, { pv: 0.02 })], { gain: 1.1 }),   // iron on stone, twice: he will run
  'gareth.step': ev('f3_foe', [o('step_metal', 0, 0.9, 0.56), n('plates', 0.015, 0.3, 0.66), s('sub', 0, 0.34, 1)], { gain: 1.1 }),
  'gareth.swing': ev('f3_enemy', [o('axe', 0, 0.8, 0.66), s('air', 0, 0.6, 0.55), n('plates', 0, 0.3, 0.7, 1)], { gain: 1 }),
  'gareth.kneel': ev('f3_big', [n('axe_stick', 0, 0.62, 0.72), n('plates', 0.04, 0.7, 0.62), s('sub', 0, 0.8, 0.62), n('plates_rattle', 0.16, 0.4, 0.66)], { gain: 0.95, duck: [0.6, 1.6], haptic: 'landHeavy' }),
  // the clasp: the fight holds its breath for a tenth of a second and one high note stands alone (hush: feel/sound.js)
  'clasp_open': ev('f3_bell', [n('clasp_open', 0, 1, 1, 0, { pv: 0, gv: 0 })], { gain: 1, stop: 0.14, hush: 0.1, duck: [0.75, 0.9], haptic: 'parry' }),
  'clasp_shut': ev('f3_magic', [n('clasp_shut', 0, 0.8)], { gain: 1 }),
  // the relief: a low bronze note, a breath let out
  'relief_note': ev('f3_bell', [n('relief_note', 0, 1, 1, 0, { pv: 0, gv: 0 })], { gain: 1, duck: [0.45, 2.2], haptic: 'chime' }),
  'ray_light': ev('f3_bell', [n('ray_light', 0, 0.7, 1, 0, NOTE)], { gain: 1, haptic: 'chime' }),   // pitch = DAWN_SCALE[how many rays - 1]
  // the great blow of the oath (heard in round 4)
  'dawn_line': ev('f3_big', [n('dawn_line', 0, 0.9, 1, 0, { pv: 0 })], { gain: 1, duck: [0.6, 2.4] }),
  'dawn_note': ev('f3_bell', [n('dawn_note', 0, 0.62, 1, 0, { pv: 0, gv: 0 })], { gain: 1, haptic: 'chime' }),   // pitch = DAWN_SCALE[0 .. 5], one a shield
  'dawn_wall': ev('f3_big', [n('dawn_wall', 0, 1), s('sub', 0, 0.55, 0.85), n('plates', 0.02, 0.4, 0.75, 1)], { gain: 1, haptic: 'landHeavy' }),
  'dawn_fall': ev('f3_big', [n('dawn_fall', 0, 1, 1, 0, { pv: 0, gv: 0 }), s('sub', 0, 0.9, 0.6), n('debris', 0.05, 0.4, 0.7, 1)], { gain: 1, duck: [0.7, 2.6], haptic: 'finisher' }),
  // far and near, for whoever asks by name (the beds play them themselves: game/ambience.js)
  'wood_crack_far': ev('f3_foe', [n('wood_crack_far', 0, 0.5)], { gain: 1 }),
  'iron_groan': ev('f3_magic', [n('iron_groan', 0, 0.85)], { gain: 1 }),
  'horse_breath': ev('f3_foe', [n('horse_breath', 0, 0.7)], { gain: 1 }),
  'anvil': ev('f3_bell', [n('anvil', 0, 0.8, 1, 0, NOTE)], { gain: 1 }),   // one near stroke, by hand (the round of the chapter is feel/anvil.js)
};
/** the seven notes: D E F G A C D over the note of the file (dawn_note, ray_light, anvil_note are D5) */
export const DAWN_SCALE = Object.freeze([1, 1.12246, 1.18921, 1.33484, 1.49831, 1.7818, 2]);
export const EVENTS = Object.freeze({ ...EVENT, ...X, ...MGX, ...FX3X, ...GRX, ...FOE, ...P2X, ...BRN, ...P4X });
/** the samples of chapter 5 (stand in the bank's index but not among its `names`): fetched by feel.warm4 */
export const P4_SAMPLES = Object.freeze([...new Set([...Object.values(P4X).flatMap((e) => e.layers), ...['iron', 'ember'].flatMap((m) => [...MATERIAL[m].body, ...MATERIAL[m].tail, ...MATERIAL[m].die])].filter((l) => l.k === 'n').map((l) => l.n).concat('anvil_note', 'anvil'))]);
/** 사건 이름 찾기 표 (문자열을 잇지 않게): MAGIC_EVENT[원소][단계] · BELL_EVENT[가락|'toll'] · MAGIC_LOOP[원소] */
export const MAGIC_EVENT = Object.freeze(Object.fromEntries(ELEMENTS.map((el) => [el, Object.freeze({ charge: `magic.${el}.charge`, release: `magic.${el}.release`, impact: `magic.${el}.impact` })])));
export const MAGIC_LOOP = Object.freeze(Object.fromEntries(ELEMENTS.map((el) => [el, `loop.magic.${el}`])));
export const BELL_EVENT = Object.freeze({ ...Object.fromEntries(BELLS.map((b) => [b, `bell.${b}`])), toll: 'bell.toll' });
export const EVENT_NAMES = Object.freeze(Object.keys(EVENTS));

/** 발소리 속도 구간 (월드 단위/초) → 사건 이름. 걷기 < 150 ≤ 달리기 < 300 ≤ 전력 */
export function stepEvent(speed) { return speed >= 300 ? 'step.sprint' : speed >= 150 ? 'step.run' : 'step.walk'; }

/** 표가 쓰는 샘플 이름 (미리 받기·검사용): { old:[v1 고급 효과음 이름], neu:[v2 새 샘플 이름], syn:[합성 층 이름] } */
export function usedSources() {
  const old = new Set(), neu = new Set(), syn = new Set();
  const add = (ls) => { for (const l of ls) (l.k === 'o' ? old : l.k === 'n' ? neu : syn).add(l.n); };
  for (const w of WEAPONS) for (const st of STRENGTHS) { add(WEAPON[w].whoosh[st]); add(WEAPON[w].trans[st]); }
  for (const m of MATERIALS) { add(MATERIAL[m].body); add(MATERIAL[m].tail); add(MATERIAL[m].cutx); add(MATERIAL[m].die); }
  for (const k in MOD) { if (MOD[k].add) add(MOD[k].add); if (MOD[k].only) add(MOD[k].only); }
  for (const k in EVENTS) add(EVENTS[k].layers);
  syn.add('sub');
  return { old: [...old], neu: [...neu], syn: [...syn] };
}
