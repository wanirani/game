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

/** 일반 선수(도전 모드): 이름표의 글자로 정해지는 하나 — 같은 선수는 언제나 같은 축하. 공중제비와 무릎 미끄럼은 상점의 세리머니라 여기에 없다 */
const POOL = Object.freeze([['party_hop', 'proc:mt_arms', 2], 'proc:st_fist', 'party_clap', 'party_jump', 'party_leap', 'party_skip', ['party_sky', 'proc:mt_arms'], 'flex']
  .map((v) => row(Array.isArray(v) ? v : [v, 'proc:mt_arms'])));
/** 골을 내준 쪽의 필드 선수: 머리를 감싸 쥐기 · 어깨를 으쓱하고 고개 떨구기 · 무릎 꿇기 · 그냥 고개 떨구기 */
const SAD = Object.freeze(['sad_head', 'party_shrug', 'kneel_down', 'sad_head', 'head_down', 'sad_knees']);

/** 글자 → 0 … n−1 (언제나 같은 값) */
export function pickOf(id, n, salt = 7) {
  let h = salt;
  const s = String(id);
  for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) >>> 0;
  return ((h ^ (h >>> 9)) >>> 0) % n;
}

export function partyOf(who) { return PARTY[who] || POOL[pickOf(who, POOL.length)]; }
export function sadOf(who, i = 0) { return SAD[(pickOf(who, SAD.length, 11) + i) % SAD.length]; }

// ── 함께 기뻐하는 동료 (STYLE_SPEC 7장) ──
// 환호는 셋 — 두 팔을 들고 뛰기(arms) · 머리 위 손뼉(clap) · 몸을 낮추며 주먹 당기기(fist) — 이고 procanim.js 의 mt_ 클립이다.
// 셋을 모두가 같은 박자로 하면 베낀 그림이 된다. 그래서 선수마다 버릇을 하나 정한다: 빠르기 · 시작이 늦는 틱 · 크기(셋) · 좌우 · 처음 하는 환호.
// 버릇은 이름표의 글자로 정해진다. 한 팀 안에서는 번호가 이웃한 선수끼리 처음 환호가 다르고, 필드 선수의 시작은 서로 0.1초 이상 벌어진다.

export const CHEERS = Object.freeze(['arms', 'clap', 'fist']);
/** 곁에 온 동료 둘이 안고(또는 저마다 환호하고) 있는 틱 · 안은 두 사람의 사이(m) · 떨어지며 뛰는 틱(wait 뒤에 part 동안)과 높이(m) · 그 뒤의 사이(m) */
export const HUG = Object.freeze({ ticks: 72, gap: 0.50, wait: 2, part: 20, hop: 0.12, after: 1.15 });
/** 안기 시작한 뒤 t 틱: 떨어지는 뜀의 0 … 1. 돌아서기와 물러나기가 모두 이 뜀 안에서 끝난다 (선 발을 끌지 않게) */
export const parting = (t) => Math.max(0, Math.min(1, (t - HUG.ticks - HUG.wait) / HUG.part));
/** 동료 둘이 안는 골인가: 두 팀 점수의 합이 홀수 — 첫 골은 언제나, 그 뒤로는 번갈아. 동료가 함께 하는 세리머니(move.mates)일 때는 안지 않는다 */
export const hugTurn = (match, move) => !!match.score && (match.score[0] + match.score[1]) % 2 === 1 && !(move && move.mates);
const LATE_STEP = 7;                              // 필드 선수 넷의 시작은 이만큼(틱)씩 벌어진다 → 0 … 0.37초. 골키퍼는 12틱
const castOf = new WeakMap();                    // 경기 설정 → 버릇 열 줄 (골 장면의 껍데기 경기도 같은 설정을 물려받는다)

function habits(match) {
  const whos = match.players.map((p) => { const slot = match.cfg[p.id < 5 ? 'home' : 'away'].slots[p.id % 5]; return (slot && slot.def && slot.def.id) || p.heroId || 'p' + p.id; });
  const order = (i) => pickOf(whos[i], 997, 22) * 10 + (i % 5);
  const list = [];
  whos.forEach((who, i) => {
    const t0 = i < 5 ? 0 : 5, gk = i === t0, rank = [1, 2, 3, 4].filter((k) => order(t0 + k) < order(i)).length;
    let kind = pickOf(who, CHEERS.length, 25);
    if (!gk && list[i - 1] && i - 1 > t0 && list[i - 1].kind === kind) kind = (kind + 1) % CHEERS.length;
    const amp = ['', '2', '3'][pickOf(who, 3, 23)], side = pickOf(who, 2, 24) ? '_l' : '';
    list.push(Object.freeze({
      rate: 0.90 + pickOf(who, 23, 21) * 0.01, late: gk ? 12 : rank * LATE_STEP + pickOf(who, 2, 26), kind,
      clips: Object.freeze(CHEERS.map((c) => 'proc:mt_' + c + amp + side)), run: 'proc:mt_run' + side,
    }));
  });
  return Object.freeze(list);
}
/** 이 경기에서 그 선수의 버릇 { rate, late(틱), kind(처음 환호), clips: [arms, clap, fist], run } — 얼린 줄 하나 */
export function habitOf(match, id) {
  let list = castOf.get(match.cfg);
  if (!list) castOf.set(match.cfg, list = habits(match));
  return list[id];
}

/** 넣은 선수가 주먹을 쓰는 축하를 하는가 (곁의 동료는 그때 주먹 대신 두 팔을 든다 — 옆 사람을 베낀 그림이 되지 않게) */
export function fistStar(match, id, move) {
  const slot = match.cfg[id < 5 ? 'home' : 'away'].slots[id % 5], p = match.players[id];
  return /fist|punch/.test(move ? move.clip : partyOf((p && p.heroId) || (slot && slot.def && slot.def.id)).clip);
}

/** 경기 중에 미리 구워 둘 클립 (골이 들어간 순간의 멈칫을 줄인다) */
export function partyClips(who, h) {
  const P = partyOf(who);
  return [P.clip, P.then, 'sad_head', 'party_shrug', 'sad_knees', ...(h ? [...h.clips, 'proc:mt_hug'] : [])].filter((n) => n !== 'hold');
}
