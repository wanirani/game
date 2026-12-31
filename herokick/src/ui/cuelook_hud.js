// src/ui/cuelook_hud.js — 경기 화면 안내(명세 PLAY3 2.9)에만 쓰는 값과, 화면 둘(3D 표시 gfx/chars/markers.js · DOM ui/hudhelp.js)이
//# allFunctionsCalledOnLoad
// 같은 답을 내도록 나눠 쓰는 셈. 경기 길에서만 받는다. hudhelp.js 가 이 모듈을 ctx.cueHud 에 넣고 markers.js 는 거기서 읽는다(gfx 는 ui 를 들여오지 않는다). BALANCE 는 규칙의 값이고 여기 값은 그림에만 쓴다.
// px 은 720 기준이고 화면 높이에 비례한다. 틱은 match.tick(실제 틱)이다. 나중에 src/ui/cuelook.js 와 합친다.

export const CUE_HUD = Object.freeze({
  // 색 하나에 뜻 하나: 파랑 = 패스(터치 A 의 색) · 빨강 = 태클 · 금색 = 지금 누르면 가장 좋다 · 흰 점선 = 공을 만날 자리
  color: Object.freeze({ pass: '#6FD2FF', tackle: '#FF3B2E', gold: '#FFC93C', meet: '#FFFFFF', ink: '#0B0D14' }),
  // 받을 동료: 공을 가진 동안 늘 옅게, 누르는 동안과 공이 가는 동안 진하게. 대상이 바뀌면 moveTicks 에 걸쳐 옮겨 간다
  pass: Object.freeze({
    faint: 0.45, moveTicks: 8, radius: 0.82, ringPx: 2.6,
    markFaint: Object.freeze([16, 12]), markStrong: Object.freeze([26, 21]), markY: 2.35,
    edge: Object.freeze({ px: 26, inset: 34, top: 74, bottom: 40, gap: 26 }),
  }),
  // 만날 자리: 받기 도움(hint.rv)이 이끄는 동안의 점선 고리
  meet: Object.freeze({ radius: 0.62, px: 2.8, dashes: 9, spin: 0.9, fadeTicks: 6, nearCross: 1.6 }),
  // 헤딩 창(hint.hd = 닿기까지 남은 틱): 바깥 고리의 반지름 = base + perTick × 남은 틱. 금색 띠는 hdLo…hdHi 의 반지름
  header: Object.freeze({ showFrom: 40, press: 5, base: 9, perTick: 0.86, touchScale: 1.15, headLift: 0.55, faint: 0.55 }),
  // 태클 거리: 상대 발밑의 붉은 반원과 권하는 단추. tk 1 옅게 · tk 2 진하게.
  tackle: Object.freeze({ radius: 0.86, px: 4, faint: 0.55, fadeTicks: 5, labelY: 2.5 }),
  // 필살기: 켜지는 순간 부푸는 틱 · 거부 까닭을 보이는 틱 · '더 가까이' 를 말해 줄 가장 먼 거리(m) · 깜빡이지 않게 늦추는 틱
  special: Object.freeze({ popTicks: 6, deniedTicks: 90, farMax: 22, farDelay: 20, line: 0.7 }),
  // 슛 게이지: 폭 · 높이 · 발밑에서 떨어지는 거리(u, 새 화면 단위) · 뗀 자리를 보이는 틱 · 사라지는 틱 · 뗀 뒤 의성어 위로 비켜서는 높이(px)와 걸리는 틱 · 금색 칸과 막대의 폭(px)
  gauge: Object.freeze({ width: 140, widthMin: 120, height: 13, heightMin: 12, under: 7, releaseHold: 8, releaseFade: 4, releaseLift: 48, releaseMove: 3, zoneMin: 24, widthMax: 216 }),
  // 거리 표시 (12.1): 글자 크기 · 판의 높이 · 게이지와의 틈(u) · 거리를 다시 묻는 걸음(m) · 필살 슛은 발동 동작이 나아간 만큼 가까이에서 공이 나간다(구석을 노리는 몫 aside m 는 뺀다) · 모으기가 끝난 뒤 남아 있는 틱과 사라지는 틱 · 큰 컷인이 덮는 틱 · 자리를 고를 때 판과 단추에서 떼어 놓는 옆 틈(u, 화면이 흐르는 몫) · 고른 자리를 지키는 틱 · 갈래마다 차는 칸
  range: Object.freeze({ font: 15, fontMin: 13, height: 26, heightMin: 23, pad: 9, gap: 8, step: 0.25, aside: 0.15, hold: 6, fade: 6, wipe: 10, stay: 8, room: 36, fill: Object.freeze({ near: 1, middle: 2 / 3, far: 1 / 3 }) }),
  // 첫 경기 안내 (POLISH_SPEC 5.4): games = 경기마다의 줄, late = 안내를 벌써 끝낸 사람에게 보일 새 줄, max = 한 경기의 줄 수, order = 주소 tips=1 이 늘 차례대로 보이는 열 줄 (시험 도구).
  // show 한 줄을 보이는 틱 · read 읽었다고 칠 틱 · wait 맞는 때를 기다리는 가장 긴 틱 · moved, ran 해냈다고 칠 움직인 틱과 달린 틱 · check 체크가 서 있는 틱(그 가운데 fill 동안 찬다) · hold 체크를 보일 때를 기다리는 틱.
  // ours, theirs = 우리 공 · 상대 공일 때에 꺼낼 줄 (나머지는 아무 때나). 끝내는 사건은 hudhelp.js _tipEvent
  tips: Object.freeze({ show: 240, read: 90, wait: 720, off: 40, moved: 20, ran: 60, check: 24, fill: 14, hold: 90, max: 4, games: Object.freeze([Object.freeze(['move', 'pass', 'shoot', 'tackle']), Object.freeze(['sprint', 'switch', 'cross', 'header']), Object.freeze(['curl', 'through', 'special', 'view'])]), late: Object.freeze(['curl', 'through']),
    ours: Object.freeze(['pass', 'shoot', 'cross', 'curl', 'through']), theirs: Object.freeze(['tackle', 'switch']), order: Object.freeze(['move', 'sprint', 'pass', 'shoot', 'view', 'cross', 'header', 'tackle', 'special', 'switch']) }),
  // 한 화면의 글자 수 (점수판 · 카드 · 단추 안내처럼 늘 있는 판은 빼고)
  texts: Object.freeze({ max: 2 }),
});

const PASS_HOLD = 1;                   // sim/input.js 의 입력 기록: 그 단추의 공격 행동을 누르고 있다
const AIM_KEEP = 90;                   // passAim 을 믿는 틱 (누르고 있는 동안만 읽는다)
const AIM_FRESH = 30;                  // 터치 A 를 누른 채 나간 로빙 · 크로스를 믿는 틱

/** 사람 팀의 번호 (없으면 −1) */
export function humanTeam(m) {
  if (!m || !m.teams) return -1;
  for (let i = 0; i < m.teams.length; i++) if (m.teams[i] && m.teams[i].human >= 0) return i;
  return -1;
}

const PLAIN = new WeakMap();           // match → 팀마다 [필살기를 배운 선수가 하나도 없는가]
/** 이 팀의 누구도 필살기를 배우지 않았는가 (도전 모드의 일반 선수들). 그때는 필살기의 단추 · 안내 · 기력을 보이지 않는다 */
export function plainTeam(m, ti) {
  let a = PLAIN.get(m);
  if (!a) { a = [0, 1].map((t) => m.players.every((p) => p.team !== t || !!(p.d && p.d.sp && !Object.values(p.d.sp).some(Boolean)))); PLAIN.set(m, a); }
  return a[ti] === true;
}

/** 사람 팀의 조종 선수 (없으면 null) */
export function humanPlayer(m) {
  const t = humanTeam(m);
  const id = t >= 0 ? m.teams[t].ctrl : -1;
  return id >= 0 ? m.players[id] || null : null;
}

/** 그 팀 사람의 입력 기록 (sim/input.js core.hx[i]) — 없으면 null */
export function humanRec(m, team) {
  const hs = m && m.cfg && m.cfg.humans;
  const hx = m && m.core && m.core.hx;
  if (!hs || !hx) return null;
  for (let i = 0; i < hs.length; i++) if (hs[i] && hs[i].team === team) return hx[i] || null;
  return null;
}

const NOTES = new WeakMap();           // match → HUD 가 적어 둔 것 { by, to, tick (마지막 passAim), touchA (터치 A 를 누르고 있다) }
function noteOf(m) {
  let a = NOTES.get(m);
  if (!a) { a = { by: -1, to: -1, tick: -1e9, touchA: false }; NOTES.set(m, a); }
  return a;
}

/** HUD 가 passAim 사건을 적어 둔다: 로빙 · 크로스를 누르는 동안의 대상은 hint.passTo 와 다를 수 있다 */
export function notePassAim(m, ev) { const a = noteOf(m); a.by = ev.by; a.to = ev.to; a.tick = m.tick; }

/** 터치 A 는 뗄 때까지 sim 에 보내지 않는다(짧게 = 패스, 길게 = 로빙) → 손가락이 닿아 있음을 HUD 가 적어 둔다 */
export function noteTouchPass(m, on) { noteOf(m).touchA = !!on; }

/** 사람이 지금 누르고 있는 패스: '' | 'a' | 'lob' | 'through' | 'aim' (터치: 방금 나간 로빙 · 크로스) */
export function pressedPass(m, p) {
  if (!p || !p.hasBall) return '';
  const n = NOTES.get(m);
  if (n && n.touchA) return n.by === p.id && m.tick - n.tick <= AIM_FRESH ? 'aim' : 'a';      // 길게 눌러 로빙이 나갔으면 그 대상
  const x = humanRec(m, p.team);
  if (x && x.lob === PASS_HOLD) return 'lob';
  if (x && x.through === PASS_HOLD) return 'through';
  if (m.cfg && m.cfg.controlScheme === 'football') return x && x.a === PASS_HOLD ? 'a' : '';
  return p.hold && p.hold.a > 0 ? 'a' : '';
}

/** 받을 동료 → out { to: 선수 번호(−1 없음), strong: 진하게 }. hint.passTo 와 ball.pass 만 읽는다 */
export function passCue(m, out) {
  out.to = -1; out.strong = false;
  const t = humanTeam(m);
  if (t < 0 || m.phase !== 'play' || m.cine) return out;
  const T = m.teams[t];
  const p = T.ctrl >= 0 ? m.players[T.ctrl] : null;
  if (p && p.hasBall) {
    if (p.state === 'charge' && p.sub === 'shot') return out;            // 슛을 모으는 동안은 게이지만
    const key = pressedPass(m, p);
    const a = NOTES.get(m);
    out.to = T.hint && T.hint.passTo >= 0 ? T.hint.passTo : -1;
    if (key) {
      out.strong = true;
      if (key !== 'a' && a && a.by === p.id && m.tick - a.tick <= AIM_KEEP) out.to = a.to;
    } else if (p.state === 'kick' && p.act && p.act.to >= 0) { out.to = p.act.to; out.strong = true; }
    if (out.to === p.id) out.to = -1;
    return out;
  }
  const b = m.ball;
  const to = b && b.mode === 'free' && b.pass ? b.pass.to : -1;
  if (to >= 0 && m.players[to] && m.players[to].team === t) { out.to = to; out.strong = true; }
  return out;
}

/** 대상이 바뀌면 ticks 에 걸쳐 옮겨 가는 자리. step(tick, id, x, z) → this.x · this.z */
export class Glide {
  constructor(ticks) { this.ticks = ticks; this.id = -1; this.x = 0; this.z = 0; this.fx = 0; this.fz = 0; this.t0 = -1e9; this.last = -1e9; }

  reset() { this.id = -1; this.t0 = -1e9; }

  step(tick, id, x, z) {
    const gap = tick - this.last;
    this.last = tick;
    if (id < 0) { this.id = -1; return; }
    if (id !== this.id) {
      const had = this.id >= 0 && gap >= 0 && gap < this.ticks;      // 화면이 건너뛰었으면 미끄러뜨리지 않는다
      this.fx = had ? this.x : x; this.fz = had ? this.z : z;
      this.t0 = had ? tick : -1e9;
      this.id = id;
    }
    const k = (tick - this.t0) / this.ticks;
    const u = k >= 1 ? 1 : k <= 0 ? 0 : k * k * (3 - 2 * k);
    this.x = this.fx + (x - this.fx) * u;
    this.z = this.fz + (z - this.fz) * u;
  }
}

/** 태클 안내 → out { to: 공 가진 상대(−1 없음), level: 0 · 1 옅게 · 2 진하게, by: slide · strike · barge } */
export function tackleCue(m, out) {
  out.to = -1; out.level = 0; out.by = '';
  const t = humanTeam(m);
  if (t < 0 || m.phase !== 'play' || m.cine) return out;
  const h = m.teams[t].hint;
  if (!h || !h.tk || !h.tkBy || !m.ball || !(m.ball.owner >= 0)) return out;
  const q = m.players[m.ball.owner];
  if (!q || q.team === t) return out;
  out.to = q.id; out.level = h.tk; out.by = h.tkBy;
  return out;
}
