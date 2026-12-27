// src/career/ability.js — 기술의 규칙: 사기 · 고르기 · 단계 · 첫 필살기 · 동료와 상대가 쓰는 기술 (docs/SHOP_SPEC.md 4.8–4.11 · 8장). 담당 career.
//# allFunctionsCalledOnLoad
//
// 지금은 껍데기다(SHELL): 함수의 이름과 돌려주는 모양만 약속하고, 모두 '아직 아무것도 없음' 을 돌려준다. 아무 때나 불러도 되고 받은 state 를 바꾸지 않는다.
// abilDef · foeAbil 이 null 을 주는 동안 선수 정의에 기술의 칸이 생기지 않으므로 경기는 한 틱도 달라지지 않는다. 채우는 묶음은 R 이고, 다 채우면 SHELL 줄을 지운다.
//
//   고치는 함수는 모두 새 state 를 돌려준다: { ok, code, state }.  code 'off' = 이 판에는 없다
//   abilList(st, slot)       → [{ id, name, price, full, level, uses, state, need, lesson }]      price 는 수업으로 줄어든 값, full 은 정가
//   slotOpen(st, slot)       → 칸이 열렸는가 ('shot' 'drib' 'play' 'sp')
//   abilDef(st)              → { abil: [[id, 단계] …] | null, hand: 같은 모양 | null }      내 선수의 def.abil, 내 팀 필드 동료의 def.abilHand
//   foeAbil(st, clubId)      → 상대 다섯의 def.abil, 없으면 null. hash('abil', …) 만으로 고르고 state.rng 는 쓰지 않는다
//   spChoices(st)            → [{ id, name, desc }] 셋        spDef(st) → { specials, spPow } | null
//   repairAbil(doc)          → 고쳤는가. 읽은 저장에 빠진 칸을 채운다 (제자리에서)

export const SHELL = true;

const same = (state) => ({ ok: false, code: 'off', state });

export const abilList = (/* st, slot */) => [];
export const slotOpen = (/* st, slot */) => false;
export const buyAbil = (state /* , id */) => same(state);
export const wearAbil = (state /* , slot, id */) => same(state);
export const abilDef = (/* st */) => ({ abil: null, hand: null });
export const foeAbil = (/* st, clubId */) => [null, null, null, null, null];
export const spChoices = (/* st */) => [];
export const pickSp = (state /* , id */) => same(state);
export const spDef = (/* st */) => null;
export const repairAbil = (/* doc */) => false;
