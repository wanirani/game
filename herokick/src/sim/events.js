// src/sim/events.js — 사건 내기 (ARCHITECTURE 8.4 · 9장) 와 주입 모듈의 연결.
//
//   emit(match, type, payload)  → ev. { type, tick, simTick, ...payload } 를 match.events 에 넣는다
//   wire(match, mods)           step · createMatch 가 그 경기를 돌리는 ai · specials 를 적어 둔다
//   modsOf(match)               sim-core 안쪽 함수(startCine 등)가 주입된 모듈을 찾는다
//
// 연결은 경기 객체를 열쇠로 하는 WeakMap 이다 — 경기 상태가 아니고(직렬화되지 않는다) 경기마다 갈라지므로
// 한 프로세스에서 여러 경기를 번갈아 돌려도 섞이지 않는다 (8.3절 7번).

const WIRES = new WeakMap();

const NOOP_SPECIALS = Object.freeze({
  initSpecials() {},
  specialKindFor() { return null; },
  canUseSpecial() { return { ok: false, id: null, reason: 'none' }; },
  requestSpecial(match, p, kind) { emit(match, 'specialDenied', { by: p.id, kind: kind || null, reason: 'none' }); return false; },
  commitSpecialRequests() {},
  interruptSpecial() {},
  updateSpecials() {},
  onCineStart() {},
  onCineTick() {},
  onCineEnd() {},
  promptPress() {},
});
const NOOP_AI = Object.freeze({
  initAI() {},
  thinkAI() {},
  aiClashMash() { return 0; },
  aiGkSpecial() { return { use: false, grade: 'ok' }; },
});
const NOOP_MODS = Object.freeze({ ai: NOOP_AI, specials: NOOP_SPECIALS });

export function emit(match, type, payload) {
  const ev = { type, tick: match.tick, simTick: match.simTick };
  if (payload) Object.assign(ev, payload);
  match.events.push(ev);
  return ev;
}

export function wire(match, mods) {
  WIRES.set(match, mods);
}

export function modsOf(match) {
  return WIRES.get(match) || NOOP_MODS;
}
