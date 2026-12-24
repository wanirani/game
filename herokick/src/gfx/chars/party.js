// src/gfx/chars/party.js — 누가 어떻게 기뻐하고 아쉬워하는가 (그림 전용 자료). animmap.js 의 emoteRow 가 읽는다. 담당 gfx-chars.
// 넣은 선수의 축하는 경기마다 뽑지 않고 영웅이 정한다: 주장 여덟은 혼자만 쓰는 동작, 나머지는 성격에 맞는 것.
// 클립은 'party' 묶음(경기가 시작된 뒤에 받는다)과 'emote' 묶음. 아직 못 받았으면 emoteRow 가 예전 축하로 대신한다.

/**
 * 축하 한 줄 = 클립 | [클립, 끝난 뒤, 되풀이].
 * 끝난 뒤: 'hold' 끝 자세 그대로 (멋진 자세로 끝나는 클립) | 이어서 돌릴 클립 이름. 도는 클립(party_applaud · party_wave)은 계속 돈다
 */
const row = (v) => Object.freeze(Array.isArray(v) ? { clip: v[0], then: v[1] || 'cheer', n: v[2] || 1 } : { clip: v, then: 'cheer', n: 1 });
const table = (t) => Object.freeze(Object.fromEntries(Object.entries(t).map(([k, v]) => [k, row(v)])));

export const PARTY = table({
  // 주장 — 저마다 혼자만의 축하
  yi_sunsin: ['celeb_rally', 'hold'],            // 군사를 부르듯 두 팔을 번쩍
  miyamoto_musashi: ['celeb_stance', 'hold'],    // 천천히 자세를 잡고 멈춘다
  guan_yu: ['celeb_palm', 'hold'],               // 낮게 돌며 큰 자세
  napoleon: ['celeb_fist', 'proc:salute', 2],    // 짧게 주먹을 두 번 불끈 쥐고 경례
  king_arthur: ['celeb_sword', 'hold'],          // 칼을 뽑듯 팔을 휘둘러 주먹을 치켜든다
  julius_caesar: ['celeb_speech', 'party_applaud'],   // 관중에게 연설
  alexander: ['celeb_openarms', 'cheer'],        // 두 팔을 벌리고 뛰어오른다
  ramesses_ii: ['celeb_bigwave', 'party_wave'],  // 관중석 끝까지 큰 손짓
  // 대한민국 · 일본 · 중국
  gang_gamchan: ['proc:greet', 'hold'], sejong: 'party_applaud', gwanggaeto: 'flex', seondeok: 'party_clap',
  kintaro: 'party_leap', tomoe_gozen: ['party_pose', 'hold'], katsushika_hokusai: 'party_hop', minamoto_yoshitsune: 'celebrate_backflip',
  qin_shi_huang: ['party_sky', 'hold'], xiang_yu: ['roar', 'cheer'], zhuge_liang: ['party_shrug', 'party_applaud'], hua_mulan: ['proc:greet', 'party_wave'],
  // 프랑스 · 잉글랜드
  charlemagne: 'party_clap', roland: ['roar', 'cheer'], jeanne_darc: 'party_hop', dartagnan: 'party_jump',
  nelson: ['proc:salute', 'hold'], boudica: ['party_pose', 'hold'], elizabeth_i: ['party_walk', 'party_wave'], robin_hood: ['party_archery', 'hold'],
  // 이탈리아 · 그리스 · 이집트
  marcus_aurelius: 'party_applaud', spartacus: ['party_sky', 'cheer'], leonardo_da_vinci: 'party_skip', romulus: ['party_leap', 'cheer'],
  leonidas: ['roar', 'flex'], heracles: 'flex', odysseus: ['party_archery', 'cheer'], achilles: ['celebrate_slide', 'hold'],
  khufu: ['party_sky', 'hold'], hatshepsut: 'party_clap', cleopatra: ['party_walk', 'party_wave'], tutankhamun: 'party_skip',
});

/** 일반 선수(도전 모드): 이름표의 글자로 정해지는 하나 — 같은 선수는 언제나 같은 축하 */
const POOL = Object.freeze(['celebrate_backflip', 'party_hop', ['celebrate_slide', 'hold'], 'party_clap', 'party_jump', 'party_leap', 'party_skip', ['party_sky', 'cheer'], 'flex'].map(row));
/** 함께 기뻐하는 동료: 영웅마다 하나씩 도는 동작 */
const MATE = Object.freeze(['cheer', 'party_applaud', 'party_wave', 'cheer', 'party_applaud']);
/** 골을 내준 쪽의 필드 선수: 머리를 감싸 쥐기 · 어깨를 으쓱하고 고개 떨구기 · 무릎 꿇기 · 그냥 고개 떨구기 */
const SAD = Object.freeze(['sad_head', 'party_shrug', 'kneel_down', 'sad_head', 'head_down', 'sad_knees']);

/** 글자 → 0 … n−1 (언제나 같은 값) */
function pickOf(id, n, salt = 7) {
  let h = salt;
  const s = String(id);
  for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) >>> 0;
  return ((h ^ (h >>> 9)) >>> 0) % n;
}

export function partyOf(who) { return PARTY[who] || POOL[pickOf(who, POOL.length)]; }
export function mateOf(who) { return MATE[pickOf(who, MATE.length, 3)]; }
export function sadOf(who, i = 0) { return SAD[(pickOf(who, SAD.length, 11) + i) % SAD.length]; }
/** 경기 중에 미리 구워 둘 클립 (골이 들어간 순간의 멈칫을 줄인다) */
export function partyClips(who) { const P = partyOf(who); return [P.clip, P.then, mateOf(who), 'sad_head', 'party_shrug', 'sad_knees'].filter((n) => n !== 'hold' && !n.startsWith('proc:')); }
