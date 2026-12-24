// src/audio/stands_table.js — 응원석의 표: 리그 단계마다의 소리 세계, 이웃 열 명과 그 말, 묶음과 노래, 파일의 크기 (ARCHITECTURE 13.7절). 담당 audio.
// 순수한 자료와 작은 함수뿐이다. 지휘는 stands.js, 받기는 files.js 가 이 표를 읽는다. 타이틀까지의 길에는 없다 (17.4절).
//
// 크기는 모두 기본 음량 막대에서 버스에서 잰 LUFS 다 (stands.js 가 파일의 크기 LUFS 와 버스의 크기를 빼서 이득으로 바꾼다).

/**
 * 단계표. 줄의 번호 = 리그 단계 (0 동네 · 1 지역 · 2 직장 · 3~5 프로 3 · 2 · 1부 · 6 해외). 7 이상은 6 을 쓴다. hero = 영웅 경기.
 *   people  이웃의 말 LUFS (null 이면 이웃이 말하지 않는다)   say 장내 방송 LUFS (없으면 call + 2)   gap 말과 말의 시작 사이 (초)
 *   bed     [차분할 때, 가장 달아올랐을 때 더하는 dB]          roar [골 함성 3초, 길이(초)]
 *   call    구호 · 응원가 LUFS   drum 북 LUFS (차분할 때)   gapCall 구호 사이 [초, 초]
 *   songs   응원가 { goal 골 뒤, rise 공격 · 막판, scarf 경기 전 }   pa 장내 방송의 스피커   rev 울림(초)   last 막판(초)
 */
export const TIERS = Object.freeze({
  0: { people: -24.5, gap: 2.2, roar: [-23.6, 1.8], trot: -32, pa: 'mega', last: 15 },
  1: { people: -24, say: -26, gap: 2.2, roar: [-24.2, 2.2], trot: -32, pa: 'bad', last: 15, bed: [-39, 4], drum: -35 },
  2: { people: -28.5, say: -28, gap: 3.0, roar: [-22, 2.8], bed: [-37, 5], call: -30, drum: -41, gapCall: [16, 24], songs: { goal: 'song_more' }, pa: 'mid', rev: 0.4, last: 15 },
  3: { people: -30, say: -30, gap: 4.0, roar: [-21, 3.5], bed: [-36, 6], call: -29, drum: -40, gapCall: [14, 22], songs: { goal: 'song_more', rise: 'song_rise' }, pa: 'clear', rev: 0.6, last: 20 },
  4: { people: null, gap: 2, roar: [-20.5, 4.5], bed: [-35, 7], call: -28.5, drum: -39.5, gapCall: [14, 22], songs: { goal: 'song_more', rise: 'song_rise', scarf: 'song_scarf' }, pa: 'big', rev: 1.0, last: 20 },
  5: { people: null, gap: 2, roar: [-20, 5.5], bed: [-34.5, 8], call: -28, drum: -39, gapCall: [12, 19], songs: { goal: 'song_more', rise: 'song_rise', scarf: 'song_scarf' }, pa: 'big', rev: 1.5, last: 20 },
  6: { people: -32, gap: 4.0, roar: [-20, 6], bed: [-34, 8], call: -28, drum: -39, gapCall: [12, 19], songs: { goal: 'chant_la', rise: 'chant_oh' }, pa: 'big', rev: 2.0, last: 30, wordless: true },
  hero: { people: null, gap: 2, roar: [-20.7, 6], bed: [-35.2, 8], call: -29.2, drum: -40.7, gapCall: [14, 22], songs: { goal: 'song_more', rise: 'song_rise' }, pa: null, rev: 1.8, last: 30 },
});

/** 관중석 깔개의 크기: 단계와 관중 수 → 's' | 'm' | 'l' */
export const bedSize = (tier, n) => (tier === 'hero' || tier >= 6 ? 'l' : tier === 5 ? (n >= 12000 ? 'l' : 'm') : tier === 4 ? 'm' : tier === 3 ? (n >= 600 ? 'm' : 's') : 's');

/** 이웃: [몇 명부터 나오는가]. 총무(mega)는 구단 사람이라 관중이 0명이어도 있다 */
export const PEOPLE = Object.freeze({ mega: 0, coach: 1, lead: 2, knee: 4, kidb: 5, away: 6, gran: 7, meal: 9, kidg: 11, gp: 13 });
/** 원정에 따라오는 이웃 · 해외까지 따라온 셋 */
const TRAVEL = new Set(['mega', 'coach', 'lead', 'knee', 'away']);
const ABROAD = new Set(['lead', 'gran', 'meal']);

/**
 * 이웃 → 상황 → 말의 번호 (소리 파일 town_<이웃>_<번호>). 글은 tools/audio/src/lines.json.
 * PRE 경기 전 · KO 킥오프 · BUILD 공을 돌림 · ATT 공격 · SHOOT 슛 직전 · NEAR 아깝게 빗나감 · SAVED 상대 골키퍼가 막음 · GOAL 골 · CONC 실점 · DEF 상대 공격 · OATT 상대편의 말
 * OGOAL 실점(상대편) · ONEAR 상대 슛이 빗나감(상대편) · SAVE 우리 골키퍼 · TACK 빼앗음 · HIT 넘어짐 · IDLE 아무 일도 없음 · HALF · LAST 막판 · WIN · DRAW · LOSS · END 끝인사
 */
export const SAY = Object.freeze({
  mega: { PRE: [1], KO: [2], GOAL: [3], CONC: [4], HALF: [5], LAST: [6], IDLE: [7, 8], WIN: [9], END: [10] },
  coach: { KO: [1], ATT: [2], BUILD: [3], SHOOT: [4], DEF: [5, 6], NEAR: [7], TACK: [8], LAST: [9], IDLE: [10] },
  lead: { KO: [1], ATT: [2], BUILD: [3, 4], NEAR: [5], GOAL: [6], SAVED: [7], DEF: [8], LAST: [9], WIN: [10], IDLE: [11] },
  knee: { HIT: [1, 2, 3], IDLE: [4, 5], ATT: [6], CONC: [7], WIN: [8] },
  kidb: { KO: [1], SHOOT: [2], GOAL: [3], SAVE: [4], IDLE: [5], LAST: [6] },
  gran: { KO: [1], GOAL: [2], DEF: [3], SAVE: [4], IDLE: [5], WIN: [6], LOSS: [7] },
  meal: { KO: [1], IDLE: [2, 3], BUILD: [4], GOAL: [5], NEAR: [6], LAST: [7], WIN: [8], LOSS: [9], DRAW: [10] },
  kidg: { ATT: [1], NEAR: [2], HIT: [3], GOAL: [4], IDLE: [5], WIN: [6] },
  gp: { BUILD: [1], IDLE: [2], NEAR: [3], TACK: [4], SAVE: [5], LOSS: [6] },
  away: { KO: [1], OATT: [2], OGOAL: [3], ONEAR: [4], SAVED: [5], END: [6] },
});
/** 목소리의 결 때문에 작게 들리는 이웃을 조금 크게 (dB): 노래와 겹치는 300~3,000 Hz 에서 잰 값으로 맞췄다 */
export const WHO_DB = Object.freeze({ gp: 4, lead: 2, kidb: 2, away: 2, coach: 1.5, knee: 1, mega: -1.5 });
/** 주고받기: 앞의 말 → 답하는 말 (한 경기에 한 번) */
export const PAIRS = Object.freeze({
  coach_7: 'meal_6', knee_2: 'kidg_3', lead_11: 'kidb_5', mega_3: 'gran_2', away_3: 'knee_7', meal_3: 'lead_4', mega_9: 'meal_8',
});
/** 확성기 총무 대신 장내 방송이 말하는 상황 → pa 의 번호. 원정 경기의 골: VISIT 원정 팀(우리)의 골은 담담하게 · HOSTS 홈 팀의 골은 기쁘게 */
export const PA_OF = Object.freeze({ PRE: 1, KO: 3, GOAL: 4, CONC: 5, HALF: 6, KO2: 7, LAST: 8, WIN: 9, END: 10, VISIT: 11, HOSTS: 12 });
/** 그 상황의 말이 다 막혔을 때 아무 말(IDLE)로 가도 되는 상황. 골 · 실점 · 넘어짐 · 선방에서는 떼 소리만 난다 */
export const LOOSE = new Set(['BUILD', 'ATT', 'DEF', 'LAST']);

/** 녹음 트로트의 박자: bpm, lead = 첫 큰 박(초), from = 시작해도 되는 자리(1절 · 2절 · 후렴) */
export const TROT = Object.freeze({
  town: { bpm: 126, lead: 0.742, from: [0, 15.238095, 30.476190] },
  town_b: { bpm: 128, lead: 0.032, from: [0, 45, 15] },
});
/** 응원가: loop = 도는 구간(44,100 Hz 표본), bpm. 첫 박은 모두 파일의 0.1초 자리에 있다 */
export const SONGS = Object.freeze({
  song_rise: { bpm: 120, loop: [2205, 1413405], bars: 16 },
  song_scarf: { bpm: 80, loop: [2205, 1589805], bars: 12 },
  song_more: { bpm: 132, loop: [2205, 804023], bars: 10 },
  chant_oh: { bpm: 120, loop: null, bars: 4 },
  chant_la: { bpm: 132, loop: null, bars: 4 },
});

/** 파일의 크기 (LUFS): 앞에서부터 처음 맞는 줄 */
const LOUD = [
  [/^town_(go|ooh|aww|cheer|count)/, -15], [/^town_/, -16], [/^jing_1/, -19.3], [/^jing_2/, -16.7], [/^janggu/, -24.9], [/^bottle/, -26], [/^clap_small/, -23.8],
  [/^amb_/, -30], [/^(far_bell|scooter)/, -24], [/^dog/, -18.1], [/^mega_click/, -19.9], [/^bed_._calm/, -25], [/^bed_._up/, -22], [/^bed_._roar/, -19], [/^roar/, -14],
  [/^groan/, -18], [/^(swell|clap)_/, -20], [/^jeer/, -22], [/^region_crowd/, -24], [/^region_drum/, -22], [/^region_go/, -15], [/^drum_lo/, -22], [/^drum_hi/, -19],
  [/^drum_roll/, -20], [/^(call|song|chant)_/, -17], [/^away_/, -18], [/^horn/, -14], [/^pa_/, -16], [/^whistle_vol_/, -15],
];
export const loudOf = (name) => { for (const [re, v] of LOUD) if (re.test(name)) return v; return -18; };

/**
 * 경기의 정보 → 이 경기의 응원석 { key 단계표의 열쇠, tier, n 관중 수, home, packs 받을 묶음, songs 받을 응원가, trot 받을 트로트, size, who, speaker } | null(맥락을 모르는 경기장)
 * crowdOn = 관중이 있는 경기장인가. sound = data/career/venues.js soundOf 의 값 (자리)
 */
export function standsFor(info, sound = null) {
  const c = info && info.context, v = c && c.mode === 'career' ? c.venue : null;
  if (!v) {
    const on = !!(info && info.pitch && info.pitch.look && info.pitch.look.crowd);
    return { key: 'hero', tier: -1, n: 0, home: true, career: false, crowdOn: on, size: 'l', packs: on ? ['crowd_l', 'support'] : [], late: ['voice_ann'], songs: on ? ['song_more', 'song_rise'] : [], trot: null, who: null, speaker: null };
  }
  const tier = Math.max(0, v.tier | 0), key = Math.min(6, tier), T = TIERS[key], n = Number.isFinite(v.crowd) ? Math.max(0, Math.round(v.crowd)) : 0;
  const size = bedSize(key, n), packs = [];
  if (key <= 1) packs.push('town'); else packs.push('crowd_' + size, 'support');
  if (key === 1) packs.push('region');
  if (key >= 1) packs.push('pa');
  packs.push('calls');
  const late = key <= 1 || T.people !== null ? (key >= 2 ? ['town', 'town_more'] : ['town_more']) : [];
  const songs = T.songs ? Object.values(T.songs).filter((x) => x.startsWith('song_')) : [];
  return {
    key, tier, n, home: !(c.career && c.career.home === false), career: true, crowdOn: true, size, packs, late, songs, trot: key <= 1 ? 'town' : null,
    who: (sound && sound.who) || null, speaker: (sound && sound.speaker) || null,
  };
}

/** 이 경기에 나온 이웃들 */
export function peopleOf(plan) {
  const out = [];
  if (!plan.career || TIERS[plan.key].people === null) return out;
  for (const w of Object.keys(PEOPLE)) {
    if (plan.key >= 6 ? !ABROAD.has(w) : plan.n < PEOPLE[w] || (!plan.home && !TRAVEL.has(w))) continue;
    if (w === 'mega' && plan.key >= 1) continue;               // 지역 구장부터는 장내 방송이 총무의 일을 한다
    out.push(w);
  }
  return out;
}
