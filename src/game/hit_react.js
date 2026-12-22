// 맞은 대상의 그림 반응 (owner: HIT, 그림만 — 피해·경직·넉백 규칙은 enemy.js·impact.js). import 없음: 적·보스·채색 렌더러가 함께 쓴다.
//   markHit(t, world, info)      맞은 순간을 적는다 (game.time = 히트스톱 중에도 흐르는 시계)
//   hitFlash(t, world) → 0~1     1 = 온통 하얀 섬광(그린 프레임 두 장), 그 뒤 0.5 → 0 으로 여섯 프레임쯤 따뜻한 빛이 스러진다
//   hitShakeX(t, world) → px     히트스톱 동안만 좌우 떨림 (3~5px, 줄어듦). 때린 쪽은 떨지 않는다
//   hitPush(t, world) → 0~1      타격 방향으로 밀린 정도: 맞은 틱에 1, 히트스톱이 풀리면 0.1초에 걸쳐 0
const WHITE = 2.4 / 60, WARM = 7 / 60;
let _rt = NaN, _n = 0;
/** 그린 프레임마다 뒤집히는 ±1 (30fps 로 그려도 떨린다: game.realTime 은 rAF 마다 바뀐다) */
function parity(g) {
  const rt = g?.realTime;
  if (typeof rt !== 'number') return (g?.frame ?? 0) & 1 ? 1 : -1;
  if (rt !== _rt) { _rt = rt; _n ^= 1; }
  return _n ? 1 : -1;
}
const clockOf = (world) => world?.game?.time ?? world?.time ?? 0;
export function markHit(t, world, info = null) {
  const now = clockOf(world);
  // 잔타(다단 히트·연사·필살 연타)는 하얀 섬광을 되풀이하지 않는다: 직전 섬광이 0.12초 안이면 따뜻한 빛부터
  const soft = !!info?.cont || info?.cls === 'U' || info?.cls === 'hurt' || now - (t.hitT0 ?? -9) < 0.12;
  t.hitT0 = now; t.hitSoft = soft;
}
export function hitFlash(t, world) {
  if (!(t.hitT0 >= 0)) return 0;
  const a = clockOf(world) - t.hitT0 + (t.hitSoft ? WHITE : 0);
  if (a < 0) return 0;
  if (a < WHITE) return 1;
  const u = (a - WHITE) / WARM;
  return u < 1 ? 0.5 * (1 - u) : 0;
}
/** heavy: 큰 몸일수록 덜 떤다 (LIGHT 1 · MEDIUM 0.85 · HEAVY 0.6 · FIXED·BOSS 0.5) */
const HEFT = { LIGHT: 1, MEDIUM: 0.85, HEAVY: 0.6, FIXED: 0.5, BOSS: 0.5 };
export function hitShakeX(t, world) {
  const hs = world?.hitstop ?? 0;
  if (!(hs > 0) || !(t.hsShake > 0)) return 0;
  const amp = Math.min(5, 3 + 0.7 * (t.hsCls ?? 0)) * (HEFT[t.kind === 'boss' ? 'BOSS' : t.wclass] ?? 1);
  return parity(world.game) * amp * (0.35 + 0.65 * Math.min(1, hs / t.hsShake));
}
