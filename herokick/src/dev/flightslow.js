// src/dev/flightslow.js — 필살 슛의 느린 비행을 흉내 내는 개발용 덮개 (PLAY3 2.7). 담당 PRES.
// sim 이 그 규칙(발사 틱부터 'flight' 슬로 · 세계 빠르기 34 m/s 상한 · 골라인 5 m 부터 제 속도)을 스스로 걸기 전에
// 비행의 그림을 미리 맞추고 재려고 쓴다. 진짜 경기 장면(scenes/match.js)은 이 파일을 읽지 않는다:
//   실험실  ?scene=fxlab&special=<id>&_flightslow=1
//   검사    tools/feelprobe/flight.mjs (sim 의 규칙이 없을 때만 끼운다)
// sim 이 'flight' 슬로를 스스로 걸면 아무것도 하지 않는다 (겹쳐 걸지 않는다).

import { BALANCE } from '../data/index.js';

const TAG = 'flight';

/** 규칙의 값: BALANCE.special.flight (없으면 스펙 2.7 의 값) */
function rules() {
  const F = (BALANCE.special && BALANCE.special.flight) || {};
  return { cap: F.cap || 34, scale: (F.scale && F.scale.normal) || 0.4, fastFrom: F.fastFrom || 5 };
}

/** 이번 틱에 걸 배율. null = 걸지 않는다 */
export function flightScale(match, R = rules()) {
  const b = match.ball, sp = b.sp;
  if (!sp || sp.stage !== 'fly' || b.mode !== 'special' || (sp.aux && sp.aux.post)) return null;
  const v = Math.hypot(b.vx || 0, b.vy || 0, b.vz || 0) || (sp.aux && sp.aux.v) || R.cap;
  const cap = Math.min(1, R.cap / Math.max(1, v));
  // 드롭의 오름 · 사라짐의 숨은 구간은 느리게 하지 않는다 (빈 화면을 오래 보지 않게)
  if ((sp.aux && sp.aux.phase === 'rise') || b.hidden) return cap;
  const T = match.teams[sp.team], left = BALANCE.field.halfLength - b.x * (T ? T.dir : 1);
  return left <= R.fastFrom ? cap : R.scale * cap;
}

/** 틱 앞에서 부르는 함수를 만든다: before(match) → 지금 건 배율 | null */
export function createFlightSlow() {
  const R = rules();
  let mine = false, sim = false;
  const drop = (T) => { T.slows = T.slows.filter((s) => s.tag !== TAG); };
  return function before(match) {
    const T = match.time;
    if (!sim && !mine && T.slows.some((s) => s.tag === TAG)) sim = true;       // sim 이 스스로 건다 → 이 덮개는 물러난다
    if (sim) return null;
    const k = flightScale(match, R);
    if (mine) drop(T);
    mine = k !== null;
    if (mine) T.slows.push({ scale: k, ticks: 9999, tag: TAG, except: -1 });
    return k;
  };
}
