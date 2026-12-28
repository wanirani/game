// src/gfx/chars/party.js — 누가 어떻게 기뻐하고 아쉬워하는가 (그림 전용 자료). animmap.js 의 emoteRow 가 읽는다. 담당 gfx-chars.
//# allFunctionsCalledOnLoad
// 넣은 선수의 축하는 경기마다 뽑지 않고 영웅이 정한다: 주장 여덟은 혼자만 쓰는 동작, 나머지는 성격에 맞는 것.
// 클립은 'party' 묶음(경기가 시작된 뒤에 받는다)과 'emote' 묶음. 아직 못 받았으면 emoteRow 가 예전 축하로 대신한다.

import { getHero, whoOf } from '../../data/index.js';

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
  napoleon: ['proc:st_fist', 'proc:salute'],      // 짧게 주먹을 불끈 쥐고 경례
  king_arthur: ['celeb_sword', 'hold'],          // 칼을 뽑듯 팔을 휘둘러 주먹을 치켜든다
  julius_caesar: ['celeb_speech', 'party_applaud'],   // 관중에게 연설
  alexander: ['celeb_openarms', 'cheer'],        // 두 팔을 벌리고 뛰어오른다
  ramesses_ii: ['celeb_bigwave', 'party_wave'],  // 관중석 끝까지 큰 손짓
  // 대한민국 · 일본 · 중국
  gang_gamchan: ['proc:greet', 'hold'], sejong: 'party_applaud', gwanggaeto: 'flex', seondeok: 'party_clap',
  kintaro: 'party_leap', tomoe_gozen: ['party_pose', 'hold'], katsushika_hokusai: 'proc:st_clap', minamoto_yoshitsune: 'celebrate_backflip',
  qin_shi_huang: ['proc:st_wide', 'hold'], xiang_yu: ['roar', 'cheer'], zhuge_liang: ['party_shrug', 'party_applaud'], hua_mulan: ['proc:greet', 'party_wave'],
  // 프랑스 · 잉글랜드
  charlemagne: 'party_clap', roland: ['roar', 'cheer'], jeanne_darc: 'proc:st_hop', dartagnan: ['proc:st_leap', 'proc:mt_arms'],
  nelson: ['proc:salute', 'hold'], boudica: ['party_pose', 'hold'], elizabeth_i: ['party_walk', 'party_wave'], robin_hood: ['proc:st_archer', 'proc:st_point'],     // party_archery 는 당기는 손이 얼굴을 가린다
  // 이탈리아 · 그리스 · 이집트
  marcus_aurelius: 'party_applaud', spartacus: ['proc:st_punch', 'proc:mt_arms', 2], leonardo_da_vinci: 'party_skip', romulus: ['party_leap', 'cheer'],
  leonidas: ['roar', 'flex'], heracles: 'flex', odysseus: ['proc:st_archer', 'cheer'], achilles: ['proc:st_yell', 'hold'],
  khufu: ['proc:st_point', 'hold'], hatshepsut: 'party_clap', cleopatra: ['party_walk', 'party_wave'], tutankhamun: 'party_skip',
});

/** 일반 선수(도전 모드): 이름표의 글자로 정해지는 하나 — 같은 선수는 언제나 같은 축하. 공중제비와 무릎 미끄럼은 상점의 세리머니라 여기에 없다 */
const POOL = Object.freeze(['proc:st_hop', 'proc:st_fist', 'proc:st_clap', ['proc:st_leap', 'proc:mt_arms'], 'party_leap', 'party_skip', ['proc:st_punch', 'proc:mt_arms', 2], ['proc:st_yell', 'proc:mt_arms']]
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
/**
 * 두 동료의 포옹. ticks 안고 있는 틱(골마다 하나) · gap 안은 두 사람의 사이(m) · open 떨어지기 전에 팔부터 푸는 틱 · step 물러나는 틱 · hop 그때의 뜀(m) · after 물러난 뒤의 사이(m)
 * cheer 팔을 풀기 시작한 뒤 이만큼 지나야 다음 환호로 팔을 든다 (그때 가슴 사이가 0.75 m 를 넘어 팔이 상대의 얼굴을 지나지 않는다) · swap 안지 않는 골에서 저마다 환호를 바꾸는 틱
 */
export const HUG = Object.freeze({ ticks: Object.freeze([52, 60, 68]), gap: 0.42, open: 11, step: 17, hop: 0.07, after: 1.2, cheer: 21, swap: 72 });
/** 팔을 풀기 시작한 뒤 t 틱: 물러나기의 0 … 1 */
export const parting = (t) => Math.max(0, Math.min(1, (t - HUG.open) / HUG.step));
/**
 * 골마다 다른 장면 (난수가 아니라 경기의 씨앗 · 넣은 선수 · 몇 번째 골인가로 정해진다):
 * → { ticks 안고 있는 틱, side 둘이 모이는 쪽 −1 화면 왼쪽 · 1 오른쪽, back 뒤에 두는 경치 0 가장 좋은 쪽 · 1 그다음 쪽 }
 */
export function sceneOf(match, id) {
  const n = match.score ? match.score[0] + match.score[1] : 0, key = `${(match.cfg && match.cfg.seed) || 0}|${id}|${n}`;
  return { ticks: HUG.ticks[pickOf(key, HUG.ticks.length, 31)], side: pickOf(key, 2, 32) ? 1 : -1, back: pickOf(key, 2, 33) };
}

// ── 달려와 서기 ── 두 골 장면(stage/venuecam.js · gfx/goalview.js)이 함께 쓴다.
const TICK = 1 / 60;
/** 마지막 이만큼의 틱에 걸쳐 속도가 부드럽게 0 이 된다 (한 틱에 0.5 m/s 까지) · 그 끝의 디디며 멈추는 걸음(proc:mt_stop)이 시작되는 때(끝에서 거꾸로 틱) · 그 걸음의 길이 */
export const BRAKE = 16, STOP_AT = 6, STOP_LEN = 14;
const eased = (u) => u - u * u * u + (u * u * u * u) / 2;                      // 속도가 1 → 0 (smoothstep) 으로 떨어질 때 간 거리 0 … 0.5
/** 서기까지 r 틱 남았을 때 남은 거리 m */
export const runLeft = (v, r) => (r <= 0 ? 0 : r >= BRAKE ? v * TICK * (r - BRAKE / 2) : v * TICK * BRAKE * (0.5 - eased(1 - r / BRAKE)));
/** 안으러 오는 둘째는 멈추기 전에, 남은 거리가 이만큼일 때 품에 든다: 서기까지 남은 틱 */
export const INTO = 7;
const smooth = (k) => { const t = k < 0 ? 0 : k > 1 ? 1 : k; return t * t * (3 - 2 * t); };
const turnTo = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * smooth(k);
/**
 * 달려오는 사람 하나의 길: s = { x, z 서는 자리, yaw 선 뒤에 보는 쪽, open 안은 뒤에 보는 쪽, k 첫째 0 · 둘째 1 } 에 from [x, z] 에서 t0 틱에 떠나는 것을 적는다.
 * still 이면 선 채로 떠나 START 틱에 걸쳐 빨라지고, 아니면 이미 달리는 중이다(화면 밖이나 넘어가는 그림에서 들어온다). 빠르기는 v 를 넘지 않는 선에서 틱에 맞춘다
 */
const START = 10;
export function setRun(s, from, t0, v, still = false) {
  s.D = Math.max(0.7, Math.hypot(s.x - from[0], s.z - from[1])); s.run = Math.atan2(s.x - from[0], s.z - from[1]); s.still = still;
  const over = BRAKE / 2 + (still ? START / 2 : 0), n = Math.max(BRAKE + (still ? START : 0), Math.ceil(s.D / (v * TICK) + over));
  s.v = s.D / ((n - over) * TICK); s.t0 = t0; s.come = t0 + n;
  return s;
}
export const meetAt = (a, b) => Math.max(a.come - 2, b.come - INTO);
/** 안는 골 { at, ticks }. 골 장면이 곧 끝나면(until 틱) 덜 안고, 그래도 모자라면 끝까지 안고 있는다 */
export function hugOf(a, b, ticks, until) {
  const at = meetAt(a, b), room = until - HUG.open - HUG.step - 6 - at;
  return { at, ticks: ticks <= room ? ticks : room >= 36 ? room : 999 };
}
/**
 * 안는 둘의 모양: 어느 팔을 어깨에 얹고 어느 팔로 옆구리를 감는가(둘이 같은 쪽), 손을 얼마나 높이 두는가(상대의 키).
 * 카메라 쪽에서 어깨 위로 올라가는 팔은 작은 사람의 것으로 한다 (큰 사람의 팔이 작은 사람의 얼굴을 가리지 않게)
 */
export function hugWear(match, a, ia, b, ib, cam) {
  const tall = (id) => { const h = getHero(whoOf(match, match.players[id])); return (h && h.height) || 1.8; }, d = tall(ia) - tall(ib);
  const right = (b.x - a.x) * Math.cos(cam) - (b.z - a.z) * Math.sin(cam) > 0;                   // 둘째가 화면에서 첫째의 오른쪽인가
  const flip = right === (d > 0) ? '_l' : '';
  a.v2 = (d > 0.06 ? 't' : d < -0.06 ? 's' : '') + flip; b.v2 = (d < -0.06 ? 't' : d > 0.06 ? 's' : '') + flip;
}
/** 두 사람의 길이 달리는 동안 가장 가까워지는 거리 m (안는 둘은 품에 들기 전까지) */
export function apart(a, b, H) {
  let m = 9;
  for (let t = Math.min(a.t0, b.t0); t < (H ? H.at - 4 : Math.max(a.come, b.come)); t += 2) { const A = placeAt(a, t, null), x = A.x, z = A.z, B = placeAt(b, t, null); m = Math.min(m, Math.hypot(B.x - x, B.z - z)); }
  return m;
}
const at = { x: 0, z: 0, yaw: 0 };
/** 그 사람의 t 틱의 자리와 몸의 쪽. H = 안는 골 { at, ticks } | null */
function placeAt(s, t, H) {
  const n = t - s.t0, left = s.still && n < START ? s.D - (n > 0 ? (s.v * TICK * n * n) / (2 * START) : 0) : runLeft(s.v, s.come - t);
  at.x = s.x - Math.sin(s.run) * left; at.z = s.z - Math.cos(s.run) * left;
  const seat = H ? Math.min(s.come - 8, H.at - 9) : s.come - 8;                 // 서기 조금 전부터 몸을 돌린다
  at.yaw = turnTo(s.run, s.yaw, (t - seat) / 15);
  if (H && t > H.at + H.ticks) {                                                // 물러나며 둘 다 카메라 쪽으로 몸을 연다. 바깥쪽 사람이 더 멀리 (넣은 선수 곁은 비워 둔다)
    const u = parting(t - H.at - H.ticks), back = (HUG.after - HUG.gap) * (s.k ? 0.85 : 0.15) * smooth(u);
    at.x -= Math.sin(s.yaw) * back; at.z -= Math.cos(s.yaw) * back; at.yaw = turnTo(at.yaw, s.open, u);
  }
  return at;
}
/** 골 장면의 껍데기 q 에 t 틱의 그 사람을 적는다: 달려오기(run) → 디디며 멈추기(stop) → [기다리기(wait) → 안기(hug) → 팔을 풀고 물러나기(part)] → 저마다 환호(''). dt = 앞 틱에서 흐른 틱 (느린 화면에서는 1 보다 짧다) */
export function joinAt(q, p, s, t, H, dt = 1) {
  let a = placeAt(s, t - dt, H);
  q.px = a.x; q.pz = a.z; q.pyaw = a.yaw;
  a = placeAt(s, t, H);
  q.x = a.x; q.z = a.z; q.yaw = a.yaw;
  const r = s.come - t, dx = q.x - q.px, dz = q.z - q.pz, w = dt > 0 ? 60 / dt : 0, v = Math.hypot(dx, dz) * w, inHug = !!H && t >= H.at, run = r > STOP_AT && !inHug;
  q.state = run ? 'move' : p.state; q.sub = run ? null : p.sub; q.act = run ? null : p.act;
  q.speed = run ? v : 0; q.vx = run ? dx * w : 0; q.vz = run ? dz * w : 0; q.moveX = run && v ? q.vx / v : 0; q.moveZ = run && v ? q.vz / v : 0;
  q.sprinting = false; q.hasBall = false;
  q.stateTick = run ? Math.max(1, t - s.t0 + (s.still ? 0 : 30)) : Math.max(1, t - s.come + STOP_AT);
  q.cheerK = s.k; q.cheerV = s.v2;
  if (run) { q.stride = ((40 - Math.hypot(s.x - q.x, s.z - q.z)) / 2.3) % 1; q.cheer = 'run'; q.cheerT = 0; return; }
  q.stride = p.stride;
  const since = STOP_AT - r;                                                     // 멈추는 걸음을 시작한 뒤의 틱
  if (inHug) { const h = t - H.at; q.cheer = h < H.ticks ? 'hug' : 'part'; q.cheerT = h < H.ticks ? h : h - H.ticks; }
  else if (since < STOP_LEN) { q.cheer = 'stop'; q.cheerT = since; }
  else { q.cheer = H ? 'wait' : ''; q.cheerT = since - STOP_LEN; }
}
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
      clips: Object.freeze(CHEERS.map((c) => 'proc:mt_' + c + amp + side)), run: 'proc:mt_run' + side, runAt: (rank % 4) * 0.31,
    }));
  });
  return Object.freeze(list);
}
/** 이 경기에서 그 선수의 버릇 { rate, late(틱), kind(처음 환호), clips: [arms, clap, fist], run, runAt(달려올 때의 팔이 시작하는 초) } — 얼린 줄 하나 */
export function habitOf(match, id) {
  let list = castOf.get(match.cfg);
  if (!list) castOf.set(match.cfg, list = habits(match));
  return list[id];
}

/**
 * 넣은 선수가 하는 환호의 갈래: 0 두 팔 · 1 손뼉 · 2 주먹 · −1 그 셋이 아니다. 곁의 동료 둘은 이 갈래를 피한다 (옆 사람을 베낀 그림이 되지 않게).
 * 자책골의 가운데 사람은 제 축하를 하지 않고 주먹 환호를 한다 (animmap.js 의 mateRow)
 */
export function starKind(match, id, move) {
  if (match.goal && match.goal.own) return 2;
  const slot = match.cfg[id < 5 ? 'home' : 'away'].slots[id % 5], p = match.players[id];
  const { clip, then } = move || partyOf((p && p.heroId) || (slot && slot.def && slot.def.id));
  return /fist|punch|yell|flex/.test(clip) ? 2 : /clap|applaud/.test(clip) ? 1 : /hop|leap|jump|arms|point|wide|rally/.test(clip) || then === 'proc:mt_arms' ? 0 : -1;
}

/** 세리머니를 시작한 뒤 n 틱까지 간 거리 m (stylecele.js 의 travel · slide). 걷기는 12틱에 걸쳐 빨라지고, 미끄럼은 달리다 무릎을 던진 뒤 서서히 선다 */
export function celeWay(move, n) {
  if (!move || n <= 0) return 0;
  const ramp = (v, k, m) => (m < k ? (v * TICK * m * m) / (2 * k) : v * TICK * (m - k / 2));
  if (move.travel) return ramp(move.travel, 12, n);
  if (!move.slide) return 0;
  const [run, v, len] = move.slide, m = Math.min(len, Math.max(0, n - run));       // [달리는 틱, 빠르기 m/s, 미끄러지는 틱]
  return ramp(v, 10, Math.min(n, run)) + v * TICK * (m - (m * m) / (2 * len));
}

const EASE = 0.3;                                 // 걷는 사람이 화면 끝의 한도 앞에서 서는 거리 m
/** 한도(most m) 안에서 간 거리: 걷기는 그 앞에서 부드럽게 서고, 미끄럼은 길 전체를 줄여 끝 자세와 함께 선다 */
function heldWay(move, n, most) {
  const d = celeWay(move, n);
  if (move.travel) return d <= most - EASE ? d : most - EASE * Math.exp((most - EASE - d) / EASE);
  return d * Math.min(1, most / Math.max(0.01, celeWay(move, 9999)));
}
/**
 * 산 세리머니의 걸음을 넣은 선수의 껍데기 q 에 적는다 (두 골 장면 stage/venuecam.js · gfx/goalview.js 가 함께 쓴다).
 * n = 세리머니를 시작한 뒤의 틱, (x, z) 시작한 자리, go = 가는 쪽(yaw), most = 넘지 않을 거리 m. 다리를 걸음 섞임에 맡기는 것은 걷는 세리머니뿐이다
 */
export function celeStep(q, move, n, x, z, go, most = 99) {
  const d = move ? heldWay(move, n, most) : 0, d0 = move ? heldWay(move, n - 1, most) : 0, ux = Math.sin(go), uz = Math.cos(go);
  q.x = x + ux * d; q.z = z + uz * d; q.px = x + ux * d0; q.pz = z + uz * d0;
  q.speed = move && move.travel ? (d - d0) / TICK : 0; q.vx = ux * q.speed; q.vz = uz * q.speed;
  if (move && move.travel) q.stride = (d / 1.25) % 1;
}

/** 경기 중에 미리 구워 둘 클립 (골이 들어간 순간의 멈칫을 줄인다) */
export function partyClips(who, h) {
  const P = partyOf(who);
  return [P.clip, P.then, 'sad_head', 'party_shrug', 'sad_knees', ...(h ? [...h.clips, 'proc:mt_stop', 'proc:mt_open', 'proc:mt_hug', 'proc:mt_hugb', 'proc:mt_part'] : [])].filter((n) => n !== 'hold');
}
