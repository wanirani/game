// src/sim/events.js — 사건 내기 (ARCHITECTURE 8.4 · 9장) 와 주입 모듈의 연결.
//# allFunctionsCalledOnLoad
//
//   emit(match, type, payload)  → ev. { type, tick, simTick, ...payload } 를 match.events 에 넣는다
//   wire(match, mods)           step · createMatch 가 그 경기를 돌리는 ai · specials 를 적어 둔다
//   modsOf(match)               sim-core 안쪽 함수(startCine 등)가 주입된 모듈을 찾는다
//
// football-2 0단계 C 사건 계약 (FEEL S0 · FOOTBALL2 9.2 · 4.4). 모양은 tools/schema.mjs EVENT_SPEC 이 정본. 사건은 출력일 뿐 sim 이 읽지 않는다.
//   kick.band          'tap'|'half'|'perfect'|'full'|'over'|null  땅 슛(과 걷어내기)의 누른 단계, 그 밖은 null
//   shotCharged.pf/pt  그 선수의 퍼펙트 창 [pf, pt] 틱 (지금 40 · 46)
//   shot.style/grade/band/t/pf/pt/power   style 땅 슛 'drive'(지금 늘) · 공중 null, grade 땅 'weak'|'good'|'perfect'|'over' · 공중 'perfect'|'ok'|'sloppy',
//                      band · t(누른 틱) · pf · pt 는 땅 슛만(공중 null), power = speed / 슛 스탯의 speedMax
//   save.super         bool (지금 늘 false — S6 이 FEEL F-08 대로 채운다), save.kind 에 'block' 자리(지금 내는 곳 없음, S6)
//   specialDenied.reason 에 'kickoff' 자리 (A5 가 낸다)   goal.replayTicks  int (지금 늘 0, P5 F-12)
//   touch{by, x, z, sprint}   드리블 터치마다 (physics.dribble)
//   passAim{by, to, kind}     사람이 공을 가진 채 A 를 누른 틱 + 바뀔 때(4틱에 한 번까지) (actions.passAimWatch)
//   oneTwo{a, b, x, z}        a 가 준 패스를 받은 b 가 2초 안에 a 에게 되돌려 a 가 받음 (actions.trapBall)
//   edge{by, x, y, z}         슛 테두리 예고 — 아래 emitEdge, 부르는 곳은 S6 (shoot.watchShot)
//   nearMiss{by, part, dist, x, y, z, cls:'near_miss'}  아깝게 빗나감 — 아래 emitNearMiss, 부르는 곳은 S6 (shoot.watchShot)
//   beat{by, victim, how}     제침 — 아래 emitBeat, 부르는 곳은 P5 (FOOTBALL2 2장 steal.beaten)
//
// PLAY3 사건 계약 (tools/simtest/PLAY3_SPEC.md 4.2). 최소 발신은 C0, 괄호 안 단계가 정확한 값을 채운다.
//   specialResult{by, team, kind, id, archetype, element, ok, result, victim, x, y, z}   필살기 하나에 정확히 한 번 (specials/common.finish → SIM-3)
//   flight{phase, by, id, archetype, element, ultimate, x, y, z, tx, ty, tz, scale, ticks}   필살 슛의 비행: start 발사 틱 · end 격돌 · 죽음.
//                      scale = 비행 가운데의 세계 빠르기, ticks = 만남까지의 실제 틱(start 에만) (specials/common.emitFlight)
//   special{cutin}.len · band   경기를 멈추고 보여 주는 틱 · 멈추지 않고 가장자리 띠로 보여 주는 틱. 둘 다 0 이면 그림이 없다 (specials/request.pictureOf)
//   clash{start}.split   len 의 앞쪽 가운데 두 영웅의 반반 그림이 서는 틱 (0 = 없음). match.clash.split 도 같다
//   duel{stage, atk, def, atkId, defId, winner, len, split, x, z}   필살 돌파와 필살 수비의 맞대결: start 맞붙은 틱(winner null, split 은 clash 와 같은 뜻) · result 승부 (specials/duel.js)
//   crossAim{by, to, x, z, ticks}   크로스를 찬 틱: 받을 선수(−1 = 빈 자리) · 떨어질 자리 · 닿기까지의 세계 틱 (actions.releaseCross → SIM-2)
//   선택 칸(없어도 된다): tackle.how · deliberate · ang, steal.deliberate (+ how 'strike' · 'barge'), gkPrompt.lock, special{windup}.radius · range,
//                      specialDenied.reason 'range' · 'calm'(앞 필살기를 다 보기 전)
//
// SHOP_SPEC 사건 계약 (9.2): 도전 모드의 기술. 그림 · 소리 · 글자 · 세는 일은 이것만 듣는다
//   ability{by, id, stage, victim, grade, ok, hum, x, z}   아래 emitAbility (ability.js). 한 번의 기술에 start 하나, 판정이 난 상대마다(등급이 없는 기술은 효과가 난 틱에) hit 하나, 끝에 end 하나
//                      grade 는 등급이 있는 기술의 hit · end 에만. ok 는 성공(4.8)이고 end 에만 참이다: 세는 쪽은 stage 'end' 이고 ok 인 것만 센다. hum 은 사람이 움직이는 선수
//
// POLISH_SPEC 사건 계약 (9.2). 모두 없어도 되는 칸이고, 없으면 예전과 같다. 새 사건은 lineClear 하나다
//   gkPrompt.kind 'bare'       기력이 없는 골키퍼의 맨손 고리. match.prompt.kind 도 같다 (specials/prompt.js)
//   clash{result}.bare         줄어든 띠가 골을 쳐내기로 바꿈 (specials/clash.js)
//   save.lone · save.twice     1대1을 막음 · 연속 선방 (keeper.js · specials/save.js). super 가 거짓이어도 붙는다
//   parry.spill                쳐낸 공을 앞이나 옆에 떨어뜨림 (keeper.gkParry)
//   shot.rebound · goal.rebound   'spill' | 'post' | 'block'  튀어나온 공을 다시 참 · 그 슛이 골이 됨. ball.shot 에도 같은 칸 (drama.js)
//   ballPost.why · mine, nearMiss.why · mine   why 'over'|'tap'|'press'|'far'|'late' 슛이 밀려난 까닭, mine 사람이 조종해 찬 슛 (shoot.js · physics.js)
//   trap.press                 등지고 돌려 받음 (actions.trapBall)
//   beat.real                  진짜로 제침. 없으면 참으로 읽는다 (combat.js). 미션과 기록은 이 칸을 보지 않는다
//   clock{kind:'last', team}   마지막 공격이 시작. 끝나는 것은 match.clock.last 가 −1 로 돌아오는 것으로 안다 (rules.js)
//   lineClear{by, team, how, x, y, z}   아래 emitLineClear (drama.watchDrama). how 'body' | 'kick'. cls 는 없다: 그림의 줄은 feel.js 가 고른다
//
// 연결은 경기 객체를 열쇠로 하는 WeakMap 이다 — 경기 상태가 아니고(직렬화되지 않는다) 경기마다 갈라지므로
// 한 프로세스에서 여러 경기를 번갈아 돌려도 섞이지 않는다 (8.3절 7번).

const WIRES = new WeakMap();

const NOOP_SPECIALS = Object.freeze({
  initSpecials() {},
  specialKindFor() { return null; },
  canUseSpecial() { return { ok: false, id: null, reason: 'none' }; },
  requestSpecial(match, p, kind) { emit(match, 'specialDenied', { by: p.id, kind: kind || null, reason: 'none' }); return false; },
  commitSpecialRequests() {},
  interruptSpecial() {},
  updateSpecials() {},
  onCineStart() {},
  onCineTick() {},
  onCineEnd() {},
  promptPress() {},
});
const NOOP_AI = Object.freeze({
  initAI() {},
  thinkAI() {},
  aiClashMash() { return 0; },
  aiGkSpecial() { return { use: false, grade: 'ok' }; },
});
const NOOP_MODS = Object.freeze({ ai: NOOP_AI, specials: NOOP_SPECIALS });

export function emit(match, type, payload) {
  const ev = { type, tick: match.tick, simTick: match.simTick };
  if (payload) Object.assign(ev, payload);
  match.events.push(ev);
  return ev;
}

/** 슛 테두리 예고 (FEEL F-09). 0단계는 모양만 — S6 이 shoot.watchShot 에서 부른다. */
export function emitEdge(match, by, x, y, z) {
  return emit(match, 'edge', { by, x, y, z });
}

/** 아깝게 빗나감 (FEEL F-09). part 'wide' | 'over', dist = 골대 · 크로스바 밖으로 벗어난 거리(m). why = 슛이 밀려난 까닭, mine = 사람이 조종해 찬 슛 (POLISH_SPEC 9.2): 주지 않은 칸은 붙지 않는다. */
export function emitNearMiss(match, by, part, dist, x, y, z, why, mine) {
  return emit(match, 'nearMiss', { by, part, dist, x, y, z, cls: 'near_miss', ...(why ? { why } : null), ...(mine === undefined ? null : { mine }) });
}

/** 제침 (FEEL F-21, FOOTBALL2 2장). how 는 'dribble' | 'spin' | 'feint' | 'knock' 같은 짧은 이름. real 은 정해진 때만 붙인다 (POLISH_SPEC 3.4: 없으면 참으로 읽는다). */
export function emitBeat(match, by, victim, how, real) {
  return emit(match, 'beat', { by, victim, how, ...(real === undefined ? null : { real }) });
}

/** 골라인에서 걷어냄 (POLISH_SPEC 2.5). p = 걷어낸 수비, how 'body' | 'kick', 자리는 공. cls 는 붙이지 않는다. 모양은 여기 한 곳에서만 만든다 */
export function emitLineClear(match, p, how, x, y, z) {
  return emit(match, 'lineClear', { by: p.id, team: p.team, how, x, y, z });
}

/** 도전 모드의 기술 (SHOP_SPEC 9.2). stage 'start' · 'hit' · 'end', victim 이 없으면 −1, grade 'perfect' · 'good' · 'plain' · ''. 모양은 여기 한 곳에서만 만든다 */
export function emitAbility(match, p, id, stage, { victim = -1, grade = '', ok = false, hum = p.ctrl !== -1, x = p.x, z = p.z } = {}) {
  return emit(match, 'ability', { by: p.id, id, stage, victim, grade, ok, hum, x, z });
}

export function wire(match, mods) {
  WIRES.set(match, mods);
}

export function modsOf(match) {
  return WIRES.get(match) || NOOP_MODS;
}
