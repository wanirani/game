// src/core/slice.js — 긴 일을 몇 ms 짜리 토막으로 나눈다 (ARCHITECTURE 17.3절). 담당 core.
//# allFunctionsCalledOnLoad
//   for (const x of list) { build(x); await breathe(); }
// 지난 숨 뒤로 budget ms 가 지났을 때만 브라우저에 한 번 자리를 내준다 (그림 · 누름이 그 사이에 지나간다). 아니면 바로 이어 간다.
// 화면이 없는 곳(node 검사)에서는 쉬지 않는다.

const BUDGET = 6;
const NOW = Promise.resolve();
const port = typeof document !== 'undefined' && typeof MessageChannel === 'function' ? new MessageChannel() : null;
const line = [];
let mark = 0;

if (port) port.port1.onmessage = () => { mark = performance.now(); const go = line.shift(); if (go) go(); };

export function breathe(budget = BUDGET) {
  if (!port || performance.now() - mark < budget) return NOW;
  return new Promise((go) => { line.push(go); port.port2.postMessage(0); });
}
