// src/core/bus.js — 앱 수준 알림 (ARCHITECTURE 11.3절).
//# allFunctionsCalledOnLoad
// 시뮬레이션 사건은 여기로 다니지 않는다. 듣는 쪽이 던져도 다른 듣는 쪽은 계속 받는다.

/** → { on(type, fn) → off(), once(type, fn) → off(), emit(type, payload) } */
export function createBus() {
  const listeners = new Map();

  function on(type, fn) {
    let set = listeners.get(type);
    if (!set) { set = new Set(); listeners.set(type, set); }
    set.add(fn);
    return () => off(type, fn);
  }

  function off(type, fn) {
    const set = listeners.get(type);
    if (set) set.delete(fn);
  }

  function once(type, fn) {
    const offOnce = on(type, (payload) => { offOnce(); fn(payload); });
    return offOnce;
  }

  function emit(type, payload) {
    const set = listeners.get(type);
    if (!set || set.size === 0) return;
    for (const fn of Array.from(set)) {
      try { fn(payload); } catch (err) {
        console.error('[hk:core] bus ' + type + ':', err);
      }
    }
  }

  return { on, once, emit };
}
