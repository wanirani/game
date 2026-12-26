// src/data/fieldsize.js — 경기장 크기 한 곳 (FOOTBALL2_SPEC 1.3절 · P6). 다른 모듈을 하나도 읽지 않는 잎 모듈이다.
//# allFunctionsCalledOnLoad
//
// FL · FW 가 BALANCE.field.halfLength · halfWidth 의 정본이다. 크기를 바꿀 때는 이 두 숫자만 고친다:
// balance.js · balance_ai.js · pitches.js 의 좌표 값이 모두 아래 식으로 여기서 나온다(44 × 28 기준으로 쓴 값 → 지금 크기).
//   선 기준   lineAt(x)  골라인까지의 거리 22 − |x| 를 지킨다            (골 · 박스 주변, 크로스 목표, 박스 지킴)
//   중원 비례 midAt(x)   |x| ≤ 14 는 x·kMid, kMid = (FL − 8)/14, 넘으면 선 기준 (출발 자리, 대형 칸, 압박선)
//   폭 비례   wideAt(z)  |z| ≤ 5.5 는 그대로, 넘으면 5.5 + (|z| − 5.5)·kW, kW = (FW − 5.5)/8.5
//   거리      span(d)    대형 앞뒤 거리 같은 길이 ×kMid
// src/data/fieldmap.js 가 같은 식을 BALANCE.field(또는 시험용 f)로 부른다 — 식은 이 파일의 map* 하나뿐이다.
// 기준 크기(44 × 28)에서는 모든 식이 받은 값을 비트까지 그대로 돌려준다(x + 0, x·1 꼴).

export const FL = 24; // 골라인 x = ±FL
export const FW = 15; // 터치라인 z = ±FW

export const BASE_L = 22;
export const BASE_W = 14;
const MID_MAX = 14;    // 중원 비례가 끝나는 |x| (44 m 기준)
const MID_INSET = 8;   // kMid = (L − 8) / 14 — |x| = 14 가 골라인에서 8 m 를 지킨다
const WIDE_CORE = 5.5; // 이 안쪽 |z| 는 크기와 무관

/** 중원 비례 배율 (44 m 에서 1). */
export function mapKMid(L) { return (L - MID_INSET) / MID_MAX; }
/** 폭 비례 배율 (28 m 에서 1). */
export function mapKW(W) { return (W - WIDE_CORE) / (BASE_W - WIDE_CORE); }
/** 44 m 기준 x → 선 기준. */
export function mapLineX(x, L) {
  const dL = L - BASE_L;
  return x > 0 ? x + dL : x < 0 ? x - dL : x;
}
/** 44 m 기준 x → 중원 비례 (|x| > 14 는 선 기준). */
export function mapMidX(x, L) {
  if (Math.abs(x) > MID_MAX) return mapLineX(x, L);
  return x * mapKMid(L);
}
/** 28 m 기준 z → 폭 비례. */
export function mapWideZ(z, W) {
  const a = Math.abs(z);
  if (a <= WIDE_CORE) return z;
  return z + (z > 0 ? 1 : -1) * (a - WIDE_CORE) * (mapKW(W) - 1);
}

// 데이터 파일용 짧은 이름 (FL · FW 고정). 값은 소수 넷째 자리로 반올림해 표가 읽기 쉽게 한다(기준 크기에선 그대로).
const r4 = (v) => Math.round(v * 1e4) / 1e4;
/** 44 m 기준 x → 선 기준 (지금 크기). */
export const lineAt = (x) => r4(mapLineX(x, FL));
/** 44 m 기준 x → 중원 비례 (지금 크기). */
export const midAt = (x) => r4(mapMidX(x, FL));
/** 28 m 기준 z → 폭 비례 (지금 크기). */
export const wideAt = (z) => r4(mapWideZ(z, FW));
/** 44 m 기준 길이 → ×kMid (지금 크기). */
export const span = (d) => r4(d * mapKMid(FL));
