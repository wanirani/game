// src/career/loop.js — 놀이 고리의 규칙: 후원금 · 수업 · 칭호 · 가장 가까운 목표 (docs/SHOP_SPEC.md 4.12 · 6.2 · 7.4–7.7 · 8장). 담당 career.
//# allFunctionsCalledOnLoad
//
// 지금은 껍데기다(SHELL): 함수의 이름과 돌려주는 모양만 약속하고, 모두 '아직 아무것도 없음' 을 돌려준다. 아무 때나 불러도 되고 받은 state 를 바꾸지 않는다.
// 표와 글자는 data/career/loop.js. 채우는 묶음은 R 이고, 다 채우면 SHELL 줄을 지운다.
//
//   고치는 함수는 모두 새 state 를 돌려준다: { ok, code, state }.  code 'off' = 이 판에는 없다
//   sponList(st)                      → 내 포지션에 제안하는 상표들 [{ id, gift, key, coin, half, txt, on }]
//   sponPay(ctx, mis, role, W)        → { coin, parts: [[까닭, 코인] …] }      ctx 는 킥오프 때 적은 경기 맥락이다. 저장을 보지 않는다
//   lessonList(st)                    → [{ id, abil, a 센 수, b 필요한 수, done, best }]        lessonNow(st) → { id, a, b } | null
//   nearest(st, report)               → { key, vars } | null           titleOf(st) → 글 열쇠 | null
//   repairTeach · repairSpon · repairCall(doc) → 고쳤는가 (제자리에서)

export const SHELL = true;

const same = (state) => ({ ok: false, code: 'off', state });

export const sponList = (/* st */) => [];
export const signSpon = (state /* , id */) => same(state);
export const sponPay = (/* ctx, mis, role, W */) => ({ coin: 0, parts: [] });
export const lessonList = (/* st */) => [];
export const setLesson = (state /* , id */) => same(state);
export const lessonNow = (/* st */) => null;
export const nearest = (/* st, report */) => null;
export const titleOf = (/* st */) => null;
export const repairTeach = (/* doc */) => false;
export const repairSpon = (/* doc */) => false;
export const repairCall = (/* doc */) => false;
