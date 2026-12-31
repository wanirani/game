// src/core/calm.js — 번쩍임과 흔들림을 줄일까 (17.4절). 담당 core. 화면 · 그림이 같은 규칙을 쓴다.
//# allFunctionsCalledOnLoad

/** 기기의 '동작 줄이기' */
export const stillMode = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
/** 설정의 '번쩍임 줄이기' 이거나 기기의 '동작 줄이기' */
export const calmMode = (ctx) => !!(ctx && ctx.settings && ctx.settings.reduceFlash) || stillMode();
