// src/gfx/chars/party.js — 누가 어떻게 기뻐하고 아쉬워하는가 (그림 전용 자료). animmap.js 의 emoteRow 가 읽는다. 담당 gfx-chars.
//# allFunctionsCalledOnLoad
// 넣은 선수의 축하는 경기마다 뽑지 않고 영웅이 정한다: 주장 여덟은 저마다 다른 동작, 나머지는 성격에 맞는 것.
// 클립은 'joy2' 묶음(경기가 시작된 뒤에 받는다 — 달려와 서는 길은 joy.js). 아직 못 받았으면 animmap.js 의 partyRow 가 절차 자세로 대신한다.

import { getHero, whoOf } from '../../data/index.js';
import { LEG, RUN_M, joyOf, joyRow, rowClips } from './joy.js';

const table = (t) => Object.freeze(Object.fromEntries(Object.entries(t).map(([k, v]) => [k, joyRow('joy_' + v, v === 'jump' || v === 'hopin' ? 'joy_cheer_arms' : 'hold')])));

export const PARTY = table({
  // 주장 — 저마다 다른 축하
  yi_sunsin: 'rally',            // 군사를 부르듯 주먹을 높이 돌려 든다
  miyamoto_musashi: 'fold',      // 팔짱을 끼고 우뚝 선다
  guan_yu: 'roar',               // 두 주먹을 낮게 쥐고 포효한다
  napoleon: 'salute',            // 경례
  king_arthur: 'sword',          // 칼을 뽑듯 팔을 휘둘러 치켜든다
  julius_caesar: 'open',         // 관중에게 두 팔을 벌린다
  alexander: 'leap',             // 달리며 뛰어올라 주먹을 내지른다
  ramesses_ii: 'wave',           // 관중석 끝까지 큰 손짓
  // 대한민국 · 일본 · 중국
  gang_gamchan: 'bow', sejong: 'clap', gwanggaeto: 'flex', seondeok: 'sky',
  kintaro: 'flex', tomoe_gozen: 'archer', katsushika_hokusai: 'shrug', minamoto_yoshitsune: 'flip',
  qin_shi_huang: 'wide', xiang_yu: 'thump', zhuge_liang: 'point', hua_mulan: 'bow',
  // 프랑스 · 잉글랜드
  charlemagne: 'sky', roland: 'pull', jeanne_darc: 'pray', dartagnan: 'point',
  nelson: 'fist', boudica: 'punch', elizabeth_i: 'clap', robin_hood: 'archer',
  // 이탈리아 · 그리스 · 이집트
  marcus_aurelius: 'clap', spartacus: 'punch', leonardo_da_vinci: 'point', romulus: 'hopin',
  leonidas: 'pull', heracles: 'flex', odysseus: 'archer', achilles: 'thump',
  khufu: 'point', hatshepsut: 'clap', cleopatra: 'dance', tutankhamun: 'hopin',
});

/** 일반 선수(도전 모드): 이름표의 글자로 정해지는 하나 — 같은 선수는 언제나 같은 축하(좌우까지). 상점의 세리머니는 여기에 없다 */
const POOL = Object.freeze(['pull', 'ears', 'sky', 'thump', 'shrug', 'leap', 'jump', 'open', 'spring', 'plane', 'dance'].map((v) => ['', '_l'].map((m) => joyRow('joy_' + v + m, v === 'jump' ? 'joy_cheer_arms' : 'hold'))));
/** 골을 내준 쪽의 필드 선수: 허리에 손 · 머리를 감싸 쥐기 · 무릎 짚기 · 허공에 팔을 휘젓기 · 주저앉기 */
const SAD = Object.freeze(['joy_sad_hips', 'joy_sad_head', 'joy_sad_bend', 'joy_sad_arm', 'joy_sad_down', 'joy_sad_hips']);
/** 한 번 하고 나서 이어 도는 것 */
export const SAD_THEN = Object.freeze({ joy_sad_arm: 'joy_sad_hips', joy_sad_down: 'joy_sad_down2', joy_gk_down: 'joy_gk_down2' });

/** 글자 → 0 … n−1 (언제나 같은 값) */
export function pickOf(id, n, salt = 7) {
  let h = salt;
  const s = String(id);
  for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) >>> 0;
  return ((h ^ (h >>> 9)) >>> 0) % n;
}

export function partyOf(who) { return PARTY[who] || POOL[pickOf(who, POOL.length)][pickOf(who, 2, 28)]; }
export function sadOf(who, i = 0) { return SAD[(pickOf(who, SAD.length, 11) + i) % SAD.length]; }
/** 가장 크게 무너지는 몸짓 (주장 · 제 골대에 넣은 선수). 미리 구워 둔 제 셋 가운데서만 고른다: 어느 셋에나 주저앉기나 머리 감싸기가 있다 */
export function worstOf(who) { for (let i = 0; i < 3; i++) if (sadOf(who, i) === 'joy_sad_down') return 'joy_sad_down'; return 'joy_sad_head'; }
/** 그 선수가 쓰는 쪽: 좌우가 바뀐 클립의 끝 글자 */
export const sideOf = (who) => (pickOf(who, 2, 24) ? '_l' : '');

// ── 함께 기뻐하는 동료 (STYLE_SPEC 7장) ──
// 환호는 셋 — 두 팔을 들고 뛰기(arms) · 머리 위 손뼉(clap) · 몸을 낮추며 주먹 당기기(fist) — 이고 'joy2' 묶음의 joy_cheer_ 클립이다.
// 셋을 모두가 같은 박자로 하면 베낀 그림이 된다. 그래서 선수마다 버릇을 하나 정한다: 빠르기 · 시작이 늦는 틱 · 좌우 · 처음 하는 환호 · 달려올 때의 팔.
// 버릇은 이름표의 글자로 정해진다. 한 팀 안에서는 번호가 이웃한 선수끼리 처음 환호가 다르고, 필드 선수의 시작은 서로 0.1초 이상 벌어진다.

export const CHEERS = Object.freeze(['arms', 'clap', 'fist']);
/**
 * 두 동료의 포옹. ticks 안고 있는 틱(골마다 하나) · gap 안은 두 사람의 사이(m) · open 떨어지기 전에 팔부터 푸는 틱 · step 물러나는 틱 · hop 그때의 뜀(m) · after 물러난 뒤의 사이(m)
 * cheer 팔을 풀기 시작한 뒤 이만큼 지나야 다음 환호로 팔을 든다 (그때 가슴 사이가 0.75 m 를 넘어 팔이 상대의 얼굴을 지나지 않는다) · swap 안지 않는 골에서 저마다 환호를 바꾸는 틱
 */
export const HUG = Object.freeze({ ticks: Object.freeze([52, 60, 68]), gap: 0.42, open: 11, step: 17, hop: 0.07, after: 1.2, cheer: 21, swap: 72 });
/** 두 동료의 하이파이브: gap 두 사람의 사이(m) · hit 두 손이 만나는 틱(클립의 0.30초) · ticks 그 동작의 길이 · turn 그 뒤 카메라 쪽으로 도는 틱 */
export const FIVE = Object.freeze({ gap: 0.9, hit: 18, ticks: 46, turn: 24 });
/** 팔을 풀기 시작한 뒤 t 틱: 물러나기의 0 … 1 */
export const parting = (t) => Math.max(0, Math.min(1, (t - HUG.open) / HUG.step));
/**
 * 골마다 다른 장면 (난수가 아니라 경기의 씨앗 · 넣은 선수 · 몇 번째 골인가로 정해진다):
 * → { ticks 안고 있는 틱, side 둘이 모이는 쪽 −1 화면 왼쪽 · 1 오른쪽, back 뒤에 두는 경치 0 가장 좋은 쪽 · 1 그다음 쪽, five 안지 않는 골에서 둘이 손을 마주치는가 }
 */
export function sceneOf(match, id) {
  const n = match.score ? match.score[0] + match.score[1] : 0, key = `${(match.cfg && match.cfg.seed) || 0}|${id}|${n}`;
  return { ticks: HUG.ticks[pickOf(key, HUG.ticks.length, 31)], side: pickOf(key, 2, 32) ? 1 : -1, back: pickOf(key, 2, 33), five: pickOf(key, 5, 34) < 3 };
}

// ── 달려와 서기 ── 두 골 장면(stage/venuecam.js · gfx/goalview.js)이 함께 쓴다.
const TICK = 1 / 60;
/** 마지막 이만큼의 틱에 걸쳐 속도가 부드럽게 0 이 된다 (한 틱에 0.5 m/s 까지) · 그 끝의 디디며 멈추는 걸음(joy_arrive)이 시작되는 때(끝에서 거꾸로 틱) · 그 걸음의 길이 */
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
/** 손을 마주치는 골 { at, ticks, five } · 안는 골 { at, ticks }. 골 장면이 곧 끝나면(until 틱) 덜 안고, 그래도 모자라면 끝까지 안고 있는다 */
export function fiveOf(a, b) { return { at: Math.max(a.come, b.come) - 9, ticks: FIVE.ticks, five: true }; }
export function hugOf(a, b, ticks, until) {
  const at = meetAt(a, b), room = until - HUG.open - HUG.step - 6 - at;
  return { at, ticks: ticks <= room ? ticks : room >= 36 ? room : 999 };
}
const tallOf = (match, id) => { const h = getHero(whoOf(match, match.players[id])); return (h && h.height) || 1.8; };
/** 상대보다 큰가 't' · 작은가 's' · 비슷한가 '' (안기 · 손 마주치기의 손 높이) */
const sizeOf = (match, id, other) => { const d = tallOf(match, id) - tallOf(match, other); return d > 0.06 ? 't' : d < -0.06 ? 's' : ''; };
/**
 * 안는 둘의 모양: 어느 팔을 어깨에 얹고 어느 팔로 옆구리를 감는가(둘이 같은 쪽), 손을 얼마나 높이 두는가(상대의 키).
 * 카메라 쪽에서 어깨 위로 올라가는 팔은 작은 사람의 것으로 한다 (큰 사람의 팔이 작은 사람의 얼굴을 가리지 않게)
 */
export function hugWear(match, a, ia, b, ib, cam) {
  const d = tallOf(match, ia) - tallOf(match, ib);
  const right = (b.x - a.x) * Math.cos(cam) - (b.z - a.z) * Math.sin(cam) > 0;                   // 둘째가 화면에서 첫째의 오른쪽인가
  const flip = right === (d > 0) ? '_l' : '';
  a.v2 = sizeOf(match, ia, ib) + flip; b.v2 = sizeOf(match, ib, ia) + flip;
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
  if (H && H.five) { at.yaw = turnTo(at.yaw, s.open, (t - H.at - FIVE.hit - 8) / FIVE.turn); return at; }      // 손을 마주친 뒤 카메라 쪽으로 돌아선다
  if (H && t > H.at + H.ticks) {                                                // 물러나며 둘 다 카메라 쪽으로 몸을 연다. 바깥쪽 사람이 더 멀리 (넣은 선수 곁은 비워 둔다)
    const u = parting(t - H.at - H.ticks), back = (HUG.after - HUG.gap) * (s.k ? 0.85 : 0.15) * smooth(u);
    at.x -= Math.sin(s.yaw) * back; at.z -= Math.cos(s.yaw) * back; at.yaw = turnTo(at.yaw, s.open, u);
  }
  return at;
}
/** 달려올 사람의 몸: 다리의 길이(보폭)와 좌우 */
export function suitRun(match, s, id) { s.h = LEG[id] || 1; s.flip = !!habitOf(match, id).side; return s; }
const STEP_IN = 0.82, STEP_IN2 = 0.32;           // 다 왔을 때 달리는 고리의 위상: joy_arrive 의 첫 자세 (왼발을 디디기 0.15초 앞) · 그 거울
/** 골 장면의 껍데기 q 에 t 틱의 그 사람을 적는다: 달려오기(run) → 디디며 멈추기(stop) → [기다리기(wait) → 안기(hug) → 팔을 풀고 물러나기(part) | 손 마주치기(five)] → 저마다 환호(''). dt = 앞 틱에서 흐른 틱 (느린 화면에서는 1 보다 짧다)
 *  몸은 자리로만 옮기고 빠르기는 0 으로 둔다: 온몸을 클립이 움직이고(animmap 의 mateRow), 달리는 다리는 남은 거리로 돈다 */
export function joinAt(q, p, s, t, H, dt = 1) {
  let a = placeAt(s, t - dt, H);
  q.px = a.x; q.pz = a.z; q.pyaw = a.yaw;
  a = placeAt(s, t, H);
  q.x = a.x; q.z = a.z; q.yaw = a.yaw;
  const r = s.come - t, inHug = !!H && t >= H.at, run = r > STOP_AT && !inHug;
  q.state = 'emote'; q.sub = p.state === 'emote' && p.sub ? p.sub : 'celebrate1'; q.act = null;
  q.speed = q.vx = q.vz = q.moveX = q.moveZ = 0; q.sprinting = false; q.hasBall = false;
  q.stateTick = Math.max(1, t - s.t0 + 1);
  q.cheerK = s.k; q.cheerV = s.v2;
  if (run) { q.stride = ((s.flip ? STEP_IN2 : STEP_IN) + 40 - Math.hypot(s.x - q.x, s.z - q.z) / (RUN_M * (s.h || 1))) % 1; q.cheer = 'run'; q.cheerT = 0; return; }
  const since = STOP_AT - r;                                                     // 멈추는 걸음을 시작한 뒤의 틱
  if (inHug) { const h = t - H.at, on = h < H.ticks; q.cheer = H.five ? (on ? 'five' : '') : on ? 'hug' : 'part'; q.cheerT = on ? h : h - H.ticks; }
  else if (since < STOP_LEN) { q.cheer = 'stop'; q.cheerT = since; }
  else { q.cheer = H ? 'wait' : ''; q.cheerT = H ? since : since - STOP_LEN; }
}
/** 달리는 동료들(S)과 그 틱의 자리 사이의 가장 가까운 거리를 재는 함수 (joy.js 의 pickWay 가 넣은 선수의 길을 고를 때 쓴다) */
export const nearOf = (S, t0, H = null) => (k, x, z) => { let d = 9; for (const s of S) if (s) { const a = placeAt(s, Math.max(s.t0, t0 + k), H); d = Math.min(d, Math.hypot(a.x - x, a.z - z)); } return d; };
/** 동료 둘이 안는 골인가: 두 팀 점수의 합이 홀수 — 첫 골은 언제나, 그 뒤로는 번갈아. 동료가 함께 하는 세리머니(move.mates)일 때는 안지 않는다 */
export const hugTurn = (match, move) => !!match.score && (match.score[0] + match.score[1]) % 2 === 1 && !(move && move.mates);
/** 안지 않는 골 가운데 동료 둘이 손을 마주치는 골인가 */
export const fiveTurn = (match, id, move) => !hugTurn(match, move) && !(move && move.mates) && sceneOf(match, id).five;
const LATE_STEP = 7;                              // 필드 선수 넷의 시작은 이만큼(틱)씩 벌어진다 → 0 … 0.37초. 골키퍼는 12틱
const castOf = new WeakMap();                    // 경기 설정 → 버릇 열 줄 (골 장면의 껍데기 경기도 같은 설정을 물려받는다)

const RUNS = ['wide', 'up', 'fist', 'point'];
function habits(match) {
  const whos = match.players.map((p) => { const slot = match.cfg[p.id < 5 ? 'home' : 'away'].slots[p.id % 5]; return (slot && slot.def && slot.def.id) || p.heroId || 'p' + p.id; });
  const order = (i) => pickOf(whos[i], 997, 22) * 10 + (i % 5);
  const list = [];
  whos.forEach((who, i) => {
    const t0 = i < 5 ? 0 : 5, gk = i === t0, rank = [1, 2, 3, 4].filter((k) => order(t0 + k) < order(i)).length;
    let kind = pickOf(who, CHEERS.length, 25);
    if (!gk && list[i - 1] && i - 1 > t0 && list[i - 1].kind === kind) kind = (kind + 1) % CHEERS.length;
    const side = pickOf(who, 2, 24) ? '_l' : '';
    list.push(Object.freeze({
      rate: 0.92 + pickOf(who, 17, 21) * 0.01, late: gk ? 12 : rank * LATE_STEP + pickOf(who, 2, 26), kind, side,
      clips: Object.freeze(CHEERS.map((c) => 'joy_cheer_' + c + side)), run: 'joy_run_' + RUNS[(rank + pickOf(who, 2, 27)) % RUNS.length] + side,
    }));
  });
  return Object.freeze(list);
}
/** 이 경기에서 그 선수의 버릇 { rate, late(틱), kind(처음 환호), side 좌우, clips: [arms, clap, fist], run 달려올 때의 고리 } — 얼린 줄 하나 */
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
  const slot = match.cfg[id < 5 ? 'home' : 'away'].slots[id % 5], p = match.players[id], J = joyOf((move || partyOf((p && p.heroId) || (slot && slot.def && slot.def.id))).clip);
  return J ? J.kind : 2;
}

/** 경기 중에 미리 구워 둘 클립 (골이 들어간 순간의 멈칫을 줄인다) */
export function partyClips(who, h, gk = false) {
  const m = h ? h.side : '', out = rowClips(partyOf(who));
  if (h) out.push(...h.clips, h.run, 'joy_arrive' + m, 'joy_part' + m);
  if (gk) out.push('joy_keeper', 'joy_gk_down', 'joy_gk_down2');
  for (const i of [0, 1, 2]) { const c = sadOf(who, i); out.push(c + m); if (SAD_THEN[c]) out.push(SAD_THEN[c] + m); }
  return [...new Set(out)];
}
/** 그가 동료와 함께 할 수 있는 클립: 안기 · 손 마주치기를 같은 편 필드 선수들의 키에 맞춘 것과 그 거울 */
export function pairClips(match, id) {
  const t0 = id < 5 ? 0 : 5, out = new Set();
  if (id === t0) return [];
  for (let i = t0 + 1; i < t0 + 5; i++) if (i !== id && match.players[i]) for (const c of ['joy_hug', 'joy_hugb', 'joy_five']) for (const m of ['', '_l']) out.add(c + sizeOf(match, id, i) + m);
  return [...out];
}
