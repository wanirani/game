// src/core/retry.js — 받기를 몇 번 더 해 본다 (ARCHITECTURE 13.1절). 담당 core.
//# allFunctionsCalledOnLoad
// 달리는 차 안의 태블릿은 1, 2초씩 끊긴다: 그 한 번에 화면이 막히거나 오류 창이 뜨지 않게 한다.

export const WAITS = Object.freeze([600, 2000]);       // 실패한 뒤 쉬는 시간(ms) — 모두 세 번
export const rest = (ms) => new Promise((ok) => { setTimeout(ok, ms); });

/** again(() => import('./x.js')) → 그 값. 다 실패하면 마지막 오류를 던진다. import( ) 는 부르는 쪽에 글자 그대로 둔다 (크롬은 받지 못한 모듈을 다시 부르면 다시 받는다) */
export async function again(run, waits = WAITS) {
  for (let i = 0; ; i++) {
    try { return await run(); } catch (err) {
      if (i >= waits.length) throw err;
      await rest(waits[i]);
    }
  }
}
