// src/career/gear.js — 꾸밈의 규칙: 사기 · 입기 · 선물 · 세트 · 내 차림과 상대의 차림 (docs/SHOP_SPEC.md 3 · 5 · 8장). 담당 career.
//# allFunctionsCalledOnLoad
//
// 지금은 껍데기다(SHELL): 함수의 이름과 돌려주는 모양만 약속하고, 모두 '아직 아무것도 없음' 을 돌려준다. 아무 때나 불러도 되고 받은 state 를 바꾸지 않는다.
// SHIP(data/career/loop.js)이 꺼져 있는 동안 화면은 이 파일을 부르지 않는다. 채우는 묶음은 R 이고, 다 채우면 SHELL 줄을 지운다.
//
//   고치는 함수는 모두 새 state 를 돌려준다: { ok, code, state }.  code 'off' = 이 판에는 없다
//   goodsList(st, slot)      → [{ id, name, desc, brand, price, state: 'worn'|'own'|'can'|'need'|'coin'|'gift', need, gift, fresh }]
//   setsOf(st)               → [{ brand, kind: 's'|'l', have, need, coin, paid }]
//   gearDef(st)              → 선수 정의의 gear 칸(비어 있지 않은 자리만) | null
//   foeGear(st, clubId)      → 상대 다섯의 gear 칸, 없으면 null. hash('gear', 씨앗, 시즌, 구단) 만으로 고르고 state.rng 는 쓰지 않는다
//   owned(st, id)            → 물건 · 기술 · 신발 색을 가졌는가 (상을 줄 때도 이 하나로 본다)
//   countOwn(st)             → [가진 수, 모두]          wantAll(st) → 상점 전체의 목표 id 하나 | ''
//   repairGear(doc)          → 고쳤는가. 읽은 저장에 빠진 칸을 채운다 (제자리에서)

import { GEAR } from '../data/career/gear.js';

export const SHELL = true;

const same = (state) => ({ ok: false, code: 'off', state });

export const goodsList = (/* st, slot */) => [];
export const buyGear = (state /* , id, cut */) => same(state);
export const wearGear = (state /* , id, at */) => same(state);
export const offGear = (state /* , at */) => same(state);
export const wantAny = (state /* , id */) => same(state);
export const sawAny = (state /* , id */) => same(state);
export const pickFirst = (state /* , id */) => same(state);
export const setsOf = (/* st */) => [];
export const gearDef = (/* st */) => null;
export const foeGear = (/* st, clubId */) => [null, null, null, null, null];
export const owned = (/* st, id */) => false;
export const countOwn = (/* st */) => [0, GEAR.length];
export const wantAll = (/* st */) => '';
export const repairGear = (/* doc */) => false;
