// 3인칭 추적 카메라: 캐릭터를 뒤따르며 진행 방향을 앞질러 보여주고(룩어헤드),
// 콤보/보스 연출 시 줌인, 흔들림(쉐이크), 방 경계 클램프를 처리한다.
//
// 손맛 API (feel.md §4.9, MASTER_PLAN §1.7 WORLD-CAM; 옛 호출부는 그대로 동작):
//  kick(dx, dy)                 스프링 반동 (k 260, c 22). 약 0.15초 만에 제자리. settings.screenShake 배율 적용
//  addTrauma(t)                 트라우마 0..1 (초당 1.6 감소). 흔들림 = 14·trauma²·값노이즈 (+회전 0.012·trauma², low 품질에선 끔)
//  shake(mag, time)             옛 API → addTrauma(mag/16) + time 동안 최소값 유지. mag ≥ 8 이면 bus 'shake' {mag} (진동)
//  punchZoom(z, t)              순간 줌 (배율, 기본 줌에 곱함) → t 유지 후 ease.outCubic 0.18초로 복귀
//  zoomPulse(z, tin, hold, tout) 모양 있는 줌 (필살기·처치 슬로모션)
//  가까운 구도 [LOOK] (nearK)    세로로 넉넉한 화면(논리 높이 > 560: 폴드 펼침·태블릿)의 스테이지는 기본 줌에 ×1.2 까지 곱한다 (영웅이 20 % 크게).
//                               보스 경기장·마을·연출 구도(절대 줌)·휴대폰(540)은 예전 그대로. zoomTarget 에는 드러나지 않는다 (1 = 보통)
//  roll                         화면 기울기(rad, ±0.03), 뷰 중심 기준 회전. 필살기·각성 마무리 전용 (low 품질·동작 줄이기에선 끔)
//  cine(x, y, zoom, t) / cine(entity, zoom, t)   연출 구도로 t초 동안 부드럽게 전환 (zoom 은 절대값)
//  cineEnd(t)                   연출 구도 해제 (t초에 걸쳐 추적 구도로 복귀)
//  frameOn(x, y, zoom)          연출 구도를 즉시 적용하고 x/y 를 바로 다시 계산 (월드가 멈춘 컷인 장면용; 끝낼 때 cineEnd)
//  lookBoost                    추가 룩어헤드(px, 바라보는 방향). 질주·대시 소유자가 매 프레임 넣는다
//  floorY                       보스 경기장 바닥 y(px) 힌트: 바닥이 화면 아래쪽에 오도록 세로 구도를 잡는다 (null = 끔)
//  boss                         보스 경기장 가로 구도 대상 (영웅 0.6 : 보스 0.4 가중점, 영웅은 화면 가장자리에서 15% 안쪽; null = 끔)
//  tick(dt)                     흔들림·스프링·줌 연출·연출 구도만 진행 (월드가 멈춘 오버레이 장면이 매 프레임 부른다; tickShake 는 옛 이름)
//  reset()                      방 로딩 시 줌·연출·흔들림 초기화
// 터치 모드에서 오른쪽을 볼 때는 추적점을 화면 폭의 6% 앞쪽으로 당긴다 (platform §5.4: 버튼 묶음에 적이 가리기 전에 보이게).
// 가로 넘겨 보기 (PLAY P05): 터치 패드가 게임 화면 위에 있으면(touchpad.bottomReserve > 0) 방 오른쪽 끝에서 오른쪽을 볼 때 버튼 묶음 폭만큼,
//  왼쪽 끝에서 왼쪽을 볼 때 스틱 자리 폭만큼 방 밖까지 화면이 갈 수 있다 → 영웅·다가오는 적이 버튼 아래에 숨지 않는다 (보스 경기장 포함).
//  넘겨 보는 폭(ovL/ovR, 월드 px)은 부드럽게 바뀌고(방향을 바꿔도 화면이 튀지 않게), 방 밖은 tiles.js drawSides 가 스테이지
//  옆 채우기(stages.js padSide)로 칠한다 — 검게 비지 않는다. 키보드·패드·아래 띠 배치는 0 (예전과 같다)
import { clamp, lerp, ease } from './math.js';

const BASE_VIEW_H = 540;   // core/game.js VIEW_H (16:9 이상 화면의 논리 높이)
import { game } from './game.js';
import { input } from './input.js';
import { touchpad } from './touchpad.js';
import { bus } from './events.js';

/** [s6 fore] QA 전후 비교용 스위치: bossSafe = 터치 보스 경기장에서 보스 몸통을 버튼 묶음 밖에 두는 구도 (기본 켬) */
export const CAM_FLAGS = { bossSafe: true };

const KICK_K = 260, KICK_C = 22, KICK_MAX = 28;
const TRAUMA_DECAY = 1.6, SHAKE_PX = 14, SHAKE_ROT = 0.012, NOISE_HZ = 32;
const ROLL_MAX = 0.03;
const PUNCH_OUT = 0.18;
const TOUCH_BIAS = 0.06;               // 화면 폭 대비 (platform §5.4)
const ARENA_FLOOR = 0.1;               // 경기장: 바닥 아래로 보여 줄 화면 높이 비율
const ARENA_FLOOR_TOUCH_MAX = 0.26;    // 터치(게임 화면 위 패드): 바닥을 조작 줄 위로 올릴 때의 상한 (hudfix)
const ARENA_HEAD = 0.14;               // 경기장: 플레이어 머리 위로 최소한 남길 화면 높이 비율
const BOSS_W_HERO = 0.6;               // 보스 경기장 구도: 영웅 가중치 (보스 0.4)
const BOSS_EDGE = 0.15;                // 보스 경기장 구도: 영웅과 화면 가장자리 사이 최소 거리 (화면 폭 비율)
const OVER_MAX = 0.38;                 // 가로 넘겨 보기 상한 (화면 폭 비율, P05)
const OVER_PAD = 10;                   // 넘겨 보기 폭에 더하는 여유 (논리 px)
const OVER_LOOK = 64;                  // [matrix] 바라보는 쪽이면 영웅 앞 이만큼(한 칸 남짓)도 버튼 묶음 밖에 (넘겨 보기 폭 계산)
const TOUCH_AHEAD_K = 0.35;            // [matrix] 터치 · 오른쪽을 볼 때 버튼 묶음 폭의 이만큼을 앞쪽으로 더 본다 (가시·적이 묶음 밑에 숨지 않게)
const TOUCH_AHEAD_MAX = 0.3;           // [matrix] 룩어헤드 상한 (화면 폭 비율) — 영웅이 화면 왼쪽 끝으로 밀리지 않게

const NEAR_MAX = 0.2;                  // [LOOK] 세로로 넉넉한 화면(폴드 펼침·태블릿): 기본 줌을 이만큼 더 가까이 (가로 시야 960 / 1.2 = 800 px ≥ 780)
const NEAR_H0 = 560, NEAR_H1 = 700;    // 논리 높이 이 사이에서 0 → NEAR_MAX (16:9 이상 휴대폰 = 540 은 그대로)
/** [s-LOOK] QA 전후 비교용: near = 가까운 구도 (기본 켬) */
CAM_FLAGS.near = true;

// 값 노이즈 (흰 잡음 대신 부드럽게 흔들린다): 정수 격자 해시를 smoothstep 으로 보간, -1..1
function hash(n) {
  n = ((n << 13) ^ n) | 0;
  const m = (Math.imul(n, (Math.imul(Math.imul(n, n), 15731) + 789221) | 0) + 1376312589) & 0x7fffffff;
  return 1 - m / 1073741824;
}
function vnoise(x, seed) {
  const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f), o = seed * 7919;
  const a = hash(i + o), b = hash(i + 1 + o);
  return a + (b - a) * u;
}
/** 흔들림·반동 배율: settings.screenShake (0..1), 동작 줄이기면 절반 */
function shakeK() {
  const s = game.settings;
  const k = s?.screenShake ?? 1;
  return (k > 0 ? Math.min(1, k) : 0) * (s?.reduceMotion ? 0.5 : 1);
}
/** 화면 회전 허용: low 품질·동작 줄이기에선 끔 */
/**
 * 경기장 바닥 아래로 남길 화면 비율 (hudfix, 사용자 의견 8): 터치 패드가 게임 화면 위에 있으면 바닥이 쉬고 있는 스틱 받침·아래 줄
 * 버튼(점프·공격·대시) 위에 오도록 그 높이 + 2 % (보통 방은 바닥 아래 땅이 두 칸이라 이미 그 위다). 폴드 ≈ 0.22, 휴대폰은 상한 0.26.
 * 키보드·패드·아래 띠는 예전 그대로 0.1
 */
function arenaFloorK() {
  if (!input.touchMode) return ARENA_FLOOR;
  let r = 0;
  try { r = touchpad.bottomReserve?.() ?? 0; } catch { r = 0; }
  return r > 0 ? clamp(r + 0.02, ARENA_FLOOR, ARENA_FLOOR_TOUCH_MAX) : ARENA_FLOOR;
}
/**
 * 가로 넘겨 보기에 쓸 터치 조작 자리 (논리 px, 화면 기준): { l: 왼쪽 아래 조작(스틱) 오른쪽 끝, r: 오른쪽 아래 버튼 묶음 왼쪽 끝부터 화면 끝까지 }.
 * 패드가 게임 화면 위에 없으면(키보드·패드·아래 띠·편집기) null. 배치 판(layoutVersion)·화면 크기가 같으면 다시 재지 않는다
 */
const SIDE = { key: '', v: null };
function touchSides(w, h) {
  if (!input.touchMode) return null;
  let br = 0;
  try { br = touchpad.bottomReserve?.() ?? 0; } catch { br = 0; }
  if (!(br > 0)) return null;
  let ver = 0;
  try { ver = touchpad.layoutVersion?.() ?? 0; } catch { ver = 0; }
  const key = `${ver}|${w}|${h}`;
  if (SIDE.key === key) return SIDE.v;
  let l = 0, r = 0;
  try {
    const low = h * 0.55;   // 아래쪽 조작만 (위의 Ⅱ·가방·지도 단추는 영웅을 가리지 않는다)
    for (const b of touchpad.occupiedRects?.() ?? []) {
      if (!(b.y + b.h > low)) continue;
      if (b.x + b.w / 2 > w / 2) r = Math.max(r, w - b.x); else l = Math.max(l, b.x + b.w);
    }
    const z = touchpad.stickZone?.();
    if (z && z.y + z.h > low) { if (z.x + z.w / 2 > w / 2) r = Math.max(r, w - z.x); else l = Math.max(l, z.x + z.w); }
  } catch { l = 0; r = 0; }
  const cap = w * OVER_MAX;
  SIDE.key = key;
  SIDE.v = { l: l > 0 ? Math.min(cap, l + OVER_PAD) : 0, r: r > 0 ? Math.min(cap, r + OVER_PAD) : 0 };
  return SIDE.v;
}
function rotOK() {
  const s = game.settings;
  if (s?.reduceMotion) return false;
  return (game.quality ?? s?.quality) !== 'low';
}

export class Camera {
  constructor(w, h) {
    this.x = 0; this.y = 0;          // 뷰 좌상단 (월드 좌표)
    this.w = w; this.h = h;          // 뷰 크기 (줌 1 기준)
    this.zoomTarget = 1;             // 기본 줌이 다가갈 값 (보스 경기장·질주)
    this.baseZoom = 1;               // 기본 줌 (zoomTarget 으로 부드럽게 이동)
    this._zoom = 1;                  // 실제 적용 줌 (기본 × 펀치/펄스, 또는 연출 구도)
    this.bounds = null;              // {x,y,w,h}
    this.lookX = 0; this.lookY = 0;
    this.lookBoost = 0;              // [hook:feel] 질주·대시 추가 룩어헤드 px
    this.floorY = null;              // [hook:plat] 보스 경기장 바닥 y (px)
    this.boss = null;                // 보스 경기장 구도 대상 (world 가 경기장이 잠긴 동안 넣는다; R1-RUN-BOSSFRAME)
    this.cx = 0; this.cy = 0;        // 부드럽게 따라가는 추적 중심 (월드 좌표)
    this.shakeX = 0; this.shakeY = 0; // 이번 프레임의 흔들림+반동 오프셋 (lighting.js 도 읽는다)
    this.rot = 0;                    // 이번 프레임의 화면 회전 (rad)
    this.trauma = 0; this.traumaFloor = 0; this.traumaHold = 0;
    this.kickX = 0; this.kickY = 0; this.kvx = 0; this.kvy = 0;
    this.punch = null;               // {z, hold, t}
    this.pulse = null;               // {z, from, tin, hold, tout, t}
    this._cine = null;               // {tgt, x, y, z, w, from, to, t, dur}
    this.roll = 0;                   // [hook:feel] 필살기 마무리 기울기 (rad)
    this.focus = null;               // 연출용 강제 초점 {x,y,t,w}
    this.locked = false;             // 보스전 등 고정
    this.ovL = 0; this.ovR = 0;      // [P05] 가로 넘겨 보기 폭 (월드 px, 기본 줌 기준) — 터치 패드가 화면 위에 있을 때만
    this.time = 0;
  }
  setView(w, h) { this.w = w; this.h = h; }
  setBounds(x, y, w, h) { this.bounds = { x, y, w, h }; }

  /** 실제 적용 줌. 대입하면 기본 줌으로 즉시 설정하고 펀치·펄스를 취소한다 (옛 호출부 호환) */
  get zoom() { return this._zoom; }
  set zoom(v) { this.baseZoom = v; this._zoom = v; this.punch = null; this.pulse = null; }
  get vw() { return this.w / this._zoom; }
  get vh() { return this.h / this._zoom; }
  /** [LOOK] 가까운 구도 배율: 스테이지에서만, 보스 경기장(floorY·boss)·마을은 1. zoomTarget 의 뜻(1 = 보통, <1 = 물러남)은 그대로고 여기서 곱한다 */
  nearK() {
    if (!CAM_FLAGS.near || this.floorY != null || this.boss || game.world?.room?.boss || game.world?.mode === 'town') return 1;
    return 1 + NEAR_MAX * clamp((this.h - NEAR_H0) / (NEAR_H1 - NEAR_H0), 0, 1);
  }
  get cineActive() { return !!this._cine; }

  /** 방 로딩: 줌·연출·흔들림을 모두 초기화 */
  reset() {
    this.zoomTarget = 1; this.baseZoom = 1; this._zoom = 1;
    this.punch = null; this.pulse = null; this._cine = null; this.focus = null;
    this.trauma = 0; this.traumaFloor = 0; this.traumaHold = 0;
    this.kickX = 0; this.kickY = 0; this.kvx = 0; this.kvy = 0;
    this.shakeX = 0; this.shakeY = 0; this.rot = 0;
    this.roll = 0; this.lookBoost = 0; this.floorY = null; this.boss = null;
    this.ovL = 0; this.ovR = 0; this.bossOv = false;
  }

  // ─────────────────────────── 흔들림·반동 ───────────────────────────
  /** 스프링 반동: 화면을 (dx, dy) 만큼 밀었다가 약 0.15초 만에 되돌린다. 설정 배율은 여기서 한 번만 적용 */
  kick(dx = 0, dy = 0) {
    const k = shakeK();
    if (!(k > 0)) return;
    this.kickX = clamp(this.kickX + dx * k, -KICK_MAX, KICK_MAX);
    this.kickY = clamp(this.kickY + dy * k, -KICK_MAX, KICK_MAX);
  }
  /** 트라우마 추가 (0..1). 흔들림 크기는 trauma² 에 비례, 초당 1.6 감소 */
  addTrauma(t = 0.2) {
    if (!(t > 0)) return;
    this.trauma = clamp(this.trauma + t, 0, 1);
  }
  /** 옛 흔들림 API: addTrauma(mag/16) + time 동안 그 값 아래로 줄지 않음. 설정 배율은 출력에서 적용 — 호출부에서 곱하지 말 것 */
  shake(mag = 6, time = 0.25) {
    if (mag >= 8) bus.emit('shake', { mag });   // [hook:plat] 진동(haptics.js)
    if (!(mag > 0)) return;
    const tr = clamp(mag / 16, 0, 1);
    this.addTrauma(tr);
    this.traumaFloor = Math.max(this.traumaHold > 0 ? this.traumaFloor : 0, tr);
    this.traumaHold = Math.max(this.traumaHold, time);
  }

  // ─────────────────────────── 줌 연출 ───────────────────────────
  /** 순간 줌인 (기본 줌에 곱하는 배율). time 동안 유지 후 0.18초 ease.outCubic 복귀 */
  punchZoom(z = 1.08, time = 0.25) {
    this.punch = { z: Math.max(this.punchMul(), z), hold: Math.max(0, time), t: 0 };   // 진행 중이면 지금 배율에서 이어서 (튀지 않게)
  }
  /** 모양 있는 줌: tin 동안 z 배율까지 (outCubic) → hold → tout 동안 복귀 (inOutCubic). z < 1 이면 줌아웃 */
  zoomPulse(z = 1.1, tin = 0.1, hold = 0.1, tout = 0.2) {
    this.pulse = { z, from: this.pulseMul(), tin: Math.max(0, tin), hold: Math.max(0, hold), tout: Math.max(0.0001, tout), t: 0 };
  }
  punchMul() {
    const p = this.punch;
    if (!p) return 1;
    if (p.t <= p.hold) return p.z;
    const k = clamp((p.t - p.hold) / PUNCH_OUT, 0, 1);
    return lerp(p.z, 1, ease.outCubic(k));
  }
  pulseMul() {
    const p = this.pulse;
    if (!p) return 1;
    if (p.t < p.tin) return lerp(p.from, p.z, ease.outCubic(p.t / p.tin));
    if (p.t < p.tin + p.hold) return p.z;
    return lerp(p.z, 1, ease.inOutCubic(clamp((p.t - p.tin - p.hold) / p.tout, 0, 1)));
  }

  // ─────────────────────────── 연출 구도 ───────────────────────────
  /** 연출 구도: cine(x, y, zoom, t) 또는 cine(entity, zoom, t). entity 면 중심을 계속 따라간다. zoom 은 절대값 */
  cine(a, b, c, d) {
    let tgt = null, x = 0, y = 0, z, t;
    if (a && typeof a === 'object') { tgt = a; z = b; t = c; } else { x = a; y = b; z = c; t = d; }
    const w0 = this._cine ? this._cine.w : 0;
    this._cine = { tgt, x, y, z: z ?? 1.2, w: w0, from: w0, to: 1, t: 0, dur: Math.max(0.0001, t ?? 0.3) };
    this.cineTarget();
  }
  /** 연출 구도 해제: t초에 걸쳐 추적 구도로 돌아간다 */
  cineEnd(t = 0.3) {
    const c = this._cine;
    if (!c) return;
    c.from = c.w; c.to = 0; c.t = 0; c.dur = Math.max(0.0001, t);
  }
  /** 연출 구도를 즉시 적용 (가중치 1)하고 x/y 를 바로 다시 계산. frameOn(entity, zoom) 도 가능 */
  frameOn(x, y, zoom) {
    let tgt = null;
    if (x && typeof x === 'object') { tgt = x; zoom = y; x = 0; y = 0; }
    const z = zoom ?? this._cine?.z ?? this._zoom;
    this._cine = { tgt, x, y, z, w: 1, from: 1, to: 1, t: 0, dur: 0.0001 };
    this.cineTarget();
    this.compose();
  }
  cineTarget() {
    const c = this._cine, e = c?.tgt;
    if (!e) return;
    c.x = e.cx ?? (e.x + (e.w ?? 0) / 2);
    c.y = e.cy ?? (e.y + (e.h ?? 0) / 2);
  }

  // ─────────────────────────── 추적 ───────────────────────────
  /** target: {x,y,w,h,vx,vy,facing,onGround}. dt = 추적 속도용, fxDt = 흔들림·반동·줌 연출용 (히트스톱 중엔 실제 dt) */
  follow(t, dt, snap = false, fxDt = dt) {
    const cx = t.x + t.w / 2, cy = t.y + t.h / 2;
    if (!(Number.isFinite(cx) && Number.isFinite(cy))) { this.tick(fxDt); return; }   // 잘못된 좌표 한 프레임이 추적 중심을 영구히 NaN 으로 만들지 않게
    const f = t.facing || 1, near = this.nearK(), nk = near - 1;
    if (snap) this.baseZoom = this.zoomTarget * near;
    const vwB = this.w / this.baseZoom, vhB = this.h / this.baseZoom;
    // 룩어헤드: 이동 방향 앞쪽을 더 보여줌 (+질주·대시 추가, +터치 모드 오른쪽 바이어스)
    // [matrix] 터치(게임 화면 위 버튼 묶음): 오른쪽을 볼 때 묶음 폭의 35 % 를 더 앞으로 — 앞의 가시·적이 묶음 밑에 숨지 않게 (replay f23)
    // [s6 phone→verifyB] 왼손 모드(touchLeftHanded): 버튼 묶음이 왼쪽 → 왼쪽을 볼 때 같은 규칙으로 더 앞을 본다 (오른손은 sg = 1 이라 예전과 같은 식)
    const sg = game.settings?.touchLeftHanded ? -1 : 1, ahead = sg > 0 ? f > 0 : f < 0;
    const tsR = input.touchMode && ahead && game.world?.mode !== 'town' ? touchSides(this.w, this.h) : null;
    const touchBias = input.touchMode && ahead ? sg * (vwB * TOUCH_BIAS + (tsR ? (sg > 0 ? tsR.r : tsR.l) / (this.baseZoom || 1) * TOUCH_AHEAD_K : 0)) : 0;   // [hook:plat]
    let wantLook = clamp((t.vx || 0) * 0.28, -130, 130) + f * (40 + nk * 200 * Math.min(1, Math.abs(t.vx || 0) / 240) + (this.lookBoost || 0)) + touchBias;   // [hook:feel] [hook:plat]
    if (tsR) wantLook = sg > 0 ? Math.min(wantLook, vwB * TOUCH_AHEAD_MAX) : Math.max(wantLook, -vwB * TOUCH_AHEAD_MAX);
    // [MOVE] 빨리 달리다 돌아서면 앞보기가 더 빨리 넘어간다 (새로 가는 쪽 화면이 좁은 채로 달려 들어가지 않게)
    const turned = wantLook * this.lookX < 0 && Math.abs(t.vx || 0) > 240 && Math.sign(t.vx) === f;
    this.lookX = snap ? wantLook : lerp(this.lookX, wantLook, 1 - Math.pow(turned ? 0.004 : 0.04, dt));
    // [LOOK] 가까운 구도: 제자리 뜀마다 화면이 위아래로 따라 뛰지 않게, 공중에서는 디뎠던 높이를 기준으로 잡고 위로 화면 18 %·아래로 한 칸을 벗어날 때만 따라간다
    let ty = cy;
    if (nk > 0) {
      if (snap || t.onGround || !Number.isFinite(this.gy)) this.gy = cy;
      else this.gy = clamp(this.gy, cy - 40, cy + vhB * 0.18);
      ty = this.gy;
    } else this.gy = cy;
    // 디뎠던 높이보다 한 칸 넘게 떨어지는 중(제자리 뜀은 아님): 가까운 구도에서도 착지할 곳이 예전만큼 일찍 보이게 더 빨리, 더 아래를 본다 (VERIFY-1)
    const drop = nk > 0 && !t.onGround && (t.vy || 0) > 300 && cy - this.gy > 39;
    const wantLookY = t.onGround ? -40 : ((t.vy || 0) > 300 ? 40 + nk * (drop ? 700 : 200) : nk > 0 ? -40 : -20);
    this.lookY = snap ? wantLookY : lerp(this.lookY, wantLookY, 1 - Math.pow(drop ? 0.01 : 0.1, dt));
    let fx = cx + this.lookX, fy = ty + this.lookY;
    const B = this.boss;
    if (B && !B.dead && !B.hidden) {
      // 보스 경기장 구도 (R1-RUN-BOSSFRAME): 영웅(0.6)과 보스 몸통 중심(0.4)의 가중점을 겨누되, 영웅은 화면 가로 15% 안쪽에 둔다.
      // 둘 다 담을 수 없으면 영웅이 우선 (보스는 다가오면서 들어온다). 경기장 경계 클램프는 아래 clampCentre·clamp 가 한다
      let bx = B.cx ?? (B.x + (B.w ?? 0) / 2);
      if (Number.isFinite(bx)) {
        const b = this.bounds;
        if (b) bx = clamp(bx, b.x, b.x + b.w);   // 화면 밖에 세워 둔 몸통(잠수·비행 이탈)은 경기장 끝으로
        const m = vwB * (0.5 - BOSS_EDGE);
        fx = clamp(BOSS_W_HERO * (cx + this.lookX * 0.5) + (1 - BOSS_W_HERO) * bx, cx - m, cx + m);
      }
    }
    if (this.floorY != null) {
      // [hook:plat] 보스 경기장: 바닥이 화면 아래 10% 지점에 오게 (높은 방에서 땅 속만 보이던 문제; 터치는 조작 줄 위 — arenaFloorK).
      // 높이 뛰면 머리 위 여백을 지키며 따라간다
      const fk = arenaFloorK();   // 터치: 바닥을 조작 줄 위로 (hudfix)
      const floorFy = this.floorY + vhB * fk - vhB / 2;
      const headFy = t.y - vhB * ARENA_HEAD + vhB / 2;
      const feetFy = t.y + t.h + vhB * fk - vhB / 2;
      fy = Math.max(Math.min(floorFy, headFy), Math.min(feetFy, headFy));
    }
    if (this.focus) {
      fx = lerp(fx, this.focus.x, this.focus.w ?? 0.6);
      fy = lerp(fy, this.focus.y, this.focus.w ?? 0.6);
      this.focus.t -= dt;
      if (this.focus.t <= 0) this.focus = null;
    }
    // 기본 줌 복귀 (보스 경기장 줌아웃·질주 줌)
    if (!snap) this.baseZoom = lerp(this.baseZoom, this.zoomTarget * near, 1 - Math.pow(0.02, dt));
    // [P05] 가로 넘겨 보기: 바라보는 쪽 끝에서만 (방 시작에서 오른쪽을 보고 서 있으면 왼쪽으로는 넘기지 않는다)
    const sides = game.world?.mode === 'town' ? null : touchSides(this.w, this.h), zk = 1 / (this.baseZoom || 1);   // 마을은 넘겨 보지 않는다
    // 오른쪽 묶음은 크다(화면 폭 ~37 %): 오른쪽 벽 가까이에서 왼쪽을 보고 싸울 때도(보스 경기장에서 흔하다 — PLAY P05 의 L18·L19)
    // 영웅이 묶음 아래로 들어가지 않을 만큼만 넘겨 본다 (바라보는 쪽이면 묶음 폭 전부). 방향을 바꿔도 화면이 1/3 씩 휙 넘어가지 않는다
    const bd = this.bounds;
    // [matrix] 바라보는 쪽이어도 묶음 폭 전부가 아니라 영웅(+앞 OVER_LOOK)이 묶음 밖에 설 만큼만 — 좁은 방(s01 r2 수직 통로)에서
    //   화면 37 % 가 방 밖 빈 판이 되던 문제 (replay f24). 왼쪽 스틱 자리도 같은 규칙
    const needR = sides && bd ? clamp(t.x + t.w + OVER_PAD + (f > 0 ? OVER_LOOK : 0) - (bd.x + bd.w - sides.r * zk), 0, sides.r * zk) : 0;
    const needL = sides && bd ? clamp(bd.x + sides.l * zk - (t.x - OVER_PAD - (f < 0 ? OVER_LOOK : 0)), 0, sides.l * zk) : 0;
    // [s6 fore] 터치 보스 경기장 구도 (폴드 알려진 문제): 오른쪽 벽에 붙은 보스 몸통이 오른쪽 아래 버튼 묶음 밑에 들어가지 않게
    //   추적점을 오른쪽으로 당기고 그만큼 방 밖으로 넘겨 본다 (왼쪽 벽·스틱 자리도 같은 규칙). 영웅이 반대쪽 조작 밑으로 가면 영웅 우선.
    //   넘겨 보는 폭은 조작 자리 폭까지 (방 밖은 tiles.js drawSides 가 칠한다). 키보드·패드·아래 띠(sides = null)는 예전 그대로
    let bossR = 0, bossL = 0;
    if (sides && bd && B && !B.dead && !B.hidden && CAM_FLAGS.bossSafe) {
      const bx0 = clamp(B.x, bd.x, bd.x + bd.w), bx1 = clamp(B.x + (B.w ?? 0), bd.x, bd.x + bd.w);
      const sr = sides.r * zk, sl = sides.l * zk, hv = vwB / 2;
      const em = vwB * BOSS_EDGE;   // 영웅은 화면 가장자리에서 15 % 안쪽 (위 보스 구도와 같은 규칙) — 영웅 우선
      const bossMin = bx1 + OVER_PAD + sr - hv, heroMax = t.x - Math.max(sl, em) + hv;   // 보스 오른끝이 묶음 왼쪽에 · 영웅은 왼쪽 조작 자리·가장자리 15 % 밖에
      if (sr > 0 && bossMin > fx) fx = Math.max(fx, Math.min(bossMin, heroMax));
      const bossMax = bx0 - OVER_PAD - sl + hv, heroMin = t.x + t.w + Math.max(sr, em) - hv;   // [verifyB] max: 영웅을 반대쪽 버튼 묶음 밑으로 밀지 않는다 (왼손 모드·왼쪽 벽 보스)
      if (sl > 0 && bossMax < fx) fx = Math.min(fx, Math.max(bossMax, heroMin));
      // [verifyB] 방 밖 넘겨 보기는 영웅이 반대쪽 조작 밑으로 가지 않는 데까지만 (보스 가중 구도 fx 가 방 경계에 막혀 있던 것을 풀지 않게)
      bossR = clamp(Math.min(fx, Math.max(heroMax, bd.x + bd.w - hv)) + hv - (bd.x + bd.w), 0, sr);
      bossL = clamp(bd.x - (Math.max(fx, Math.min(heroMin, bd.x + hv)) - hv), 0, sl);
    }
    const wantR = Math.max(needR, bossR), wantL = Math.max(needL, bossL);
    // 좁은 경기장에서 넘겨 보기를 쓰는 동안 (보스가 쓰러진 뒤 넘겨 보기가 0 으로 줄어드는 동안도) 켜 둔다 — 화면이 가운데로 튀지 않게
    this.bossOv = bossR > 0 || bossL > 0 || (!!this.bossOv && (this.ovR > 0 || this.ovL > 0));
    if (snap) { this.ovL = wantL; this.ovR = wantR; }
    else { const k = 1 - Math.pow(0.06, dt); this.ovL = lerp(this.ovL, wantL, k); this.ovR = lerp(this.ovR, wantR, k); }
    if (this.ovL < 0.5 && wantL === 0) this.ovL = 0;
    if (this.ovR < 0.5 && wantR === 0) this.ovR = 0;
    if (snap) { this.cx = fx; this.cy = fy; }
    else {
      this.cx = lerp(this.cx, fx, 1 - Math.pow(0.0008, dt));
      this.cy = lerp(this.cy, fy, 1 - Math.pow(0.004, dt));
    }
    this.clampCentre();
    this.tick(fxDt);
  }
  /** 추적 중심을 방 경계 안으로 (경계 밖으로 밀려 있다가 되돌아올 때의 지연 방지) */
  clampCentre() {
    const b = this.bounds;
    if (!b) return;
    const vw = this.w / this.baseZoom, vh = this.h / this.baseZoom;
    const cy0 = this.cy;
    if (b.w <= vw) {
      // 좁은 방: 가운데 고정. [s6 fore] 터치 보스 경기장에서 넘겨 보기 폭이 가운데 맞춤의 여백보다 크면 그만큼만 옮길 수 있다
      const c0 = b.x + b.w / 2;
      this.cx = this.bossOv && (this.ovR > 0 || this.ovL > 0) ? clamp(this.cx, Math.min(c0, b.x + vw / 2 - this.ovL), Math.max(c0, b.x + b.w - vw / 2 + this.ovR)) : c0;
    } else this.cx = clamp(this.cx, b.x + vw / 2 - this.ovL, b.x + b.w - vw / 2 + this.ovR);
    this.cy = b.h <= vh ? b.y + b.h - vh / 2 + this.padLift(b.h, vh, this.baseZoom) : clamp(this.cy, b.y + vh / 2, b.y + b.h - vh / 2);
    const lim = this.arenaLowLimit(b, vh);   // [hudfix] 터치 보스 경기장: 바닥을 조작 줄 위로 올리는 목표(fy)는 방 경계 맞춤보다 조금 더 내려가도 된다
    if (lim != null) this.cy = Math.max(this.cy, Math.min(cy0, lim + vh / 2));
  }
  /**
   * 방이 시야보다 낮을 때 화면을 바닥 맞춤에서 얼마나 올리나 (hud_mobile §2 세로 확장 시야).
   * 논리 높이 540(16:9 이상)을 넘는 만큼만 위아래로 나눠 방을 가운데에 둔다 — 540 화면은 예전처럼 바닥 맞춤(0)이라 픽셀 단위로 같다.
   */
  padLift(bh, vh, z) {
    const extra = Math.max(0, (this.h - BASE_VIEW_H) / (z || 1));
    return extra > 0 ? Math.min(Math.max(0, vh - bh), extra) / 2 : 0;
  }
  /**
   * 흔들림·반동 스프링·줌 연출·연출 구도를 dt 만큼 진행하고 화면 위치를 다시 계산한다.
   * 월드를 멈추는 오버레이(보스 등장·대화·컷인)도 호출해서, 떠 있는 동안 시작된 흔들림·연출이 제때 재생되게 한다
   */
  tick(dt = 1 / 60) {
    if (!(dt > 0)) dt = 0;
    this.time += dt;
    // 반동 스프링 (반암시적 오일러, 큰 dt 는 쪼갬)
    let left = Math.min(dt, 0.1);
    while (left > 1e-6) {
      const h = Math.min(left, 1 / 120);
      this.kvx += (-KICK_K * this.kickX - KICK_C * this.kvx) * h; this.kickX += this.kvx * h;
      this.kvy += (-KICK_K * this.kickY - KICK_C * this.kvy) * h; this.kickY += this.kvy * h;
      left -= h;
    }
    if (Math.abs(this.kickX) < 0.01 && Math.abs(this.kvx) < 0.5) { this.kickX = 0; this.kvx = 0; }
    if (Math.abs(this.kickY) < 0.01 && Math.abs(this.kvy) < 0.5) { this.kickY = 0; this.kvy = 0; }
    // 트라우마
    if (this.traumaHold > 0) { this.traumaHold -= dt; this.trauma = Math.max(this.trauma - TRAUMA_DECAY * dt, this.traumaFloor); if (this.traumaHold <= 0) this.traumaFloor = 0; }
    else this.trauma = Math.max(0, this.trauma - TRAUMA_DECAY * dt);
    // 줌 연출
    if (this.punch) { this.punch.t += dt; if (this.punch.t > this.punch.hold + PUNCH_OUT) this.punch = null; }
    if (this.pulse) { this.pulse.t += dt; const p = this.pulse; if (p.t > p.tin + p.hold + p.tout) this.pulse = null; }
    // 연출 구도 가중치
    const c = this._cine;
    if (c) {
      c.t += dt;
      const k = clamp(c.t / c.dur, 0, 1);
      c.w = lerp(c.from, c.to, c.to > c.from ? ease.outCubic(k) : ease.inOutCubic(k));
      if (k >= 1) { c.w = c.to; if (c.to <= 0) this._cine = null; }
      this.cineTarget();
    }
    this.compose();
  }
  /** 옛 이름 (overlays.js·dialogue.js 가 월드가 멈춘 동안 부른다) */
  tickShake(dt) { this.tick(dt); }
  /** 추적 중심 + 줌 연출 + 연출 구도 → x/y/zoom, 흔들림 오프셋·회전 */
  compose() {
    const pm = this.punchMul(), qm = this.pulseMul();
    let z = this.baseZoom * (qm >= 1 ? Math.max(pm, qm) : pm * qm);
    let cx = this.cx, cy = this.cy;
    const c = this._cine;
    if (c && c.w > 0) { cx = lerp(cx, c.x, c.w); cy = lerp(cy, c.y, c.w); z = lerp(z, c.z, c.w); }
    this._zoom = clamp(z, 0.3, 3);
    this.x = cx - this.w / this._zoom / 2;
    this.y = cy - this.h / this._zoom / 2;
    this.clamp();
    const k = shakeK(), tr = this.trauma * this.trauma, n = this.time * NOISE_HZ;
    const amp = SHAKE_PX * tr * k;
    this.shakeX = amp * vnoise(n, 1) + this.kickX;
    this.shakeY = amp * vnoise(n, 2) + this.kickY;
    this.rot = rotOK() ? SHAKE_ROT * tr * k * vnoise(n, 3) + clamp(this.roll || 0, -ROLL_MAX, ROLL_MAX) : 0;
  }
  clamp() {
    const b = this.bounds;
    if (!b) return;
    const vw = this.vw, vh = this.vh;
    const y0 = this.y;
    if (b.w <= vw) this.x = b.x + (b.w - vw) / 2;
    else this.x = clamp(this.x, b.x - this.ovL, b.x + b.w - vw + this.ovR);   // [P05] 터치: 방 밖으로 넘겨 보기 (기본 0)
    if (b.h <= vh) this.y = b.y + b.h - vh + this.padLift(b.h, vh, this._zoom); // 방이 화면보다 낮으면 바닥에 맞춤 (세로 확장 시야는 가운데)
    else this.y = clamp(this.y, b.y, b.y + b.h - vh);
    const lim = this.arenaLowLimit(b, vh);
    if (lim != null) this.y = Math.max(this.y, Math.min(y0, lim));
  }
  /**
   * [hudfix] 터치(게임 화면 위 패드) 보스 경기장에서 화면 위쪽 끝(y)이 내려갈 수 있는 한계, 아니면 null.
   * 방 경계 맞춤은 바닥을 화면 88–95 % (조작 줄 아래)에 두었다 → 바닥을 arenaFloorK 높이까지 올리도록 방 아래를 조금 더 보여 준다:
   * 방이 화면보다 낮으면 방 위 끝이 화면 위 끝에 닿을 때까지, 높으면 방 아래로 화면의 20 % 까지
   */
  arenaLowLimit(b, vh) {
    if (this.floorY == null || !(arenaFloorK() > ARENA_FLOOR)) return null;
    return b.h <= vh ? b.y : b.y + b.h - vh + vh * 0.2;
  }
  /** 월드 그리기 직전에 호출 (기울기는 뷰 중심 기준) */
  apply(ctx) {
    if (this.rot) { const hx = this.w / 2, hy = this.h / 2; ctx.translate(hx, hy); ctx.rotate(this.rot); ctx.translate(-hx, -hy); }
    ctx.scale(this._zoom, this._zoom);
    ctx.translate(-Math.round((this.x + this.shakeX) * 2) / 2, -Math.round((this.y + this.shakeY) * 2) / 2);
  }
  toScreen(wx, wy) { return { x: (wx - this.x) * this._zoom, y: (wy - this.y) * this._zoom }; }
  visible(x, y, w, h, margin = 64) {
    return x + w > this.x - margin && x < this.x + this.vw + margin && y + h > this.y - margin && y < this.y + this.vh + margin;
  }
}
