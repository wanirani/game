// src/gfx/chars/gear.js — 꾸밈의 그림: 칠하기 · 조각 붙이기 · 머리카락 누르기 · 날아가는 모자 (docs/SHOP_SPEC.md 3.3–3.7). 담당 gfx-chars.
//# allFunctionsCalledOnLoad
//
// 지금은 껍데기다(SHELL): 아무 파일도 이것을 들이지 않고 아무것도 그리지 않는다. 차림(def.gear)이 있는 선수가 나올 때만 받을 파일이다.
// 물건 · 색 · 로고 · 문신의 그림과 움직임의 수는 data/career/gear.js 에 있다. 채우는 묶음은 G 이고, 다 채우면 SHELL 줄을 지운다.

export const SHELL = true;

/** assets/chars/gear.glb 의 조각들 { 이름: 도형 } | null (아직 없거나 받지 못함: 칠만 한다) */
export const loadGear = async () => null;
/** 512×256 질감에 옷 · 문신 · 신발을 덧칠한다 → 칠했는가 */
export const paintGear = (/* g, cells, def, kit */) => false;
/** 몸에 합칠 조각과 눌린 머리카락 → { parts, ranges } | null */
export const fuseGear = (/* parts, def, look */) => null;
/** 그 배우가 지금 쓴 모자 → { id, node } | null */
export const capAt = (/* actor */) => null;

/** 날아가는 모자들. 사건을 듣고(on) worldDt 로 움직인다(update) */
export class CapFly {
  on(/* event */) {}
  update(/* worldDt */) {}
  dispose() {}
}
