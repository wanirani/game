// src/data/balance_ai.js — BALANCE 의 `ai` · `special` (A 흐름 담당).
//# allFunctionsCalledOnLoad
//
// FOOTBALL2_SPEC 9.2절 0단계에서 balance.js 에서 옮겼다(값과 주석은 그대로). 읽는 쪽은 지금처럼 BALANCE.<키> 로 읽는다 —
// balance.js 가 원래 자리(키 순서 그대로)에 끼워 넣고, BALANCE 객체는 옮기기 전과 깊은 비교로 같다.
// 단위 · 스탯 범위 · 팀 프레임 표기는 balance.js 첫머리를 따른다.

// P6 (FOOTBALL2 1.3 · 1.4절): 경기장 좌표 값은 44 × 28 기준으로 쓴 숫자를 fieldsize.js 의 식으로 옮긴 것이다 —
//   midAt 중원 비례(|x| > 14 는 선 기준) · lineAt 선 기준(골라인까지의 거리 그대로) · wideAt 폭 비례 · span 대형 앞뒤 거리 ×kMid.
// 크기를 바꿀 때는 fieldsize.js 의 FL · FW 만 고친다. 괄호 안 숫자는 44 × 28 기준 값.
import { midAt, lineAt, wideAt, span } from './fieldsize.js';

export const BALANCE_AI = {
  // ───────────────────────────────────────────────────────── 팀 AI
  ai: {
    formation: {
      // 국면별 대형 (GAMEPLAY_SPEC §5.1, 팀 프레임 x' · z'). x' = clamp(공 x' − behind (+ ahead), xMin, xMax).
      // 공격: DF · MF 의 z' = clamp(zFollow·공 z', ±zMax) (MF 는 반대쪽 대각선), 날개 = zWide, 공이 x' > tuckFromX 로 반대쪽 측면에 있으면 먼 쪽 날개는 zTuck(먼 골대).
      // 수비: z' = clamp(zBase + zFollow·공 z', ±zMax) — 공 쪽으로 좁게 모인다.
      attack: {
        DF: { behind: span(10), xMin: midAt(-16), xMax: midAt(-2), zFollow: 0.3, zMax: wideAt(5), switchAbsZ: wideAt(6), switchZ: -1.5 },
        MF: { behind: span(3), xMin: midAt(-10), xMax: midAt(12), zFollow: -0.35, zMax: wideAt(7) },
        FW1: { ahead: span(8.5), xMin: midAt(-2), xMax: midAt(18.5), zWide: wideAt(-11.5), zTuck: wideAt(-5.0) },
        FW2: { ahead: span(8.5), xMin: midAt(-2), xMax: midAt(18.5), zWide: wideAt(11.5), zTuck: wideAt(5.0) },
        tuckFromX: midAt(2), tuckBallZ: wideAt(5),
      },
      defend: {
        DF: { behind: span(7), xMin: midAt(-19), xMax: midAt(0), zBase: 0, zMax: wideAt(6) },
        MF: { behind: span(3.5), xMin: midAt(-15), xMax: midAt(6), zBase: 0, zMax: wideAt(8) },
        FW1: { behind: span(1), xMin: midAt(-8), xMax: midAt(10), zBase: wideAt(-5), zMax: wideAt(9) },
        FW2: { behind: span(1), xMin: midAt(-8), xMax: midAt(10), zBase: wideAt(5), zMax: wideAt(9) },
        zFollow: 0.55,
      },
      arriveRadius: 1.0,
      sprintIfFar: 9.0,
      walkInside: 3.0,
    },
    // 역할별 움직임: 도착 반경 · 이 안이면 걷기 · 이보다 멀면 스프린트 (m). recovery: 공을 잃은 뒤 골문 쪽으로 이만큼 넘게 뒤처지면 스프린트 (GAMEPLAY_SPEC §5.5)
    move: {
      form: [1.0, 3.0, 14.0], formAtt: [1.0, 1.2, 14.0], outlet: [1.0, 3.0, 12.0], support: [1.2, 1.5, 12.0], supportRun: [1.2, 1.5, 5.0], box: [0.8, 1.2, 9.0], boxGo: [0.4, 0.6, 8.0],
      run: [0.8, 1.2, 8.0], cover: [0.8, 2.0, 9.0], mark: [0.6, 2.0, 12.0], last: [0.8, 2.0, 9.0], second: [0.8, 1.5, 5.0],
      press: [0.15, 1.2, 3.0], chase: [0.05, 0.6, 1.5], receive: [0.05, 0.6, 6.0], air: [0.2, 0.6, 1.5], recovery: 8, outletRecovery: 5,
      // 되돌아 뛰기: 상자 지키기(LAST) · 커버는 자리보다 deepRecovery m 넘게 위에 있으면 거리와 상관없이 스프린트 · 흐른 공 쫓기는 상대가
      // chaseContest 틱 안으로 따라붙을 때만 스프린트 (아니면 chaseCalm 거리부터)
      deepRecovery: 6, coverRecovery: 8, chaseContest: 15, chaseCalm: 10,
      followSpeed: 1.8,   // 자리가 이보다 빨리(m/s) 멀어지면 걷기 반경 안에서도 달린다
      reserve: 70,        // 스태미나가 이 아래면 LAST · COVER · PRESS · CHASE · AIR · SECOND · RECEIVE 말고는 스프린트하지 않는다
    },
    // 받아 주기 (§5.2): 공 가진 선수의 0.5초 뒤 자리에서 dist m, 앞 대각선(fwd, 라디안) 또는 앞에 3 m 안 상대가 있으면 옆 · 뒤 대각선(recycle)
    support: {
      dist: [8, 11], fwd: [0.52, 1.05], recycle: [1.92, 2.44], under: [1.92, 2.44], refreshTicks: 15, predictSec: 0.5,
      minSpacing: 6, mateSpacing: 5, laneShift: 2.0, frontPress: 3.0, maxFromCarrier: 20,
    },
    // 상자 안으로 달려 들어가기 (§5.2 의 3): 공 가진 선수가 크로스 구역(x' ≥ triggerX, |z| ≥ triggerAbsZ) 또는 x' ≥ anyX.
    // 점은 팀 프레임 (z 는 공 쪽 = +). 공 가진 선수가 goX 앞이거나 크로스를 준비하면 달려 들어가고, 그 전에는 holdBack m 뒤에서 기다린다.
    box: {
      triggerX: lineAt(0), triggerAbsZ: wideAt(6.5), anyX: lineAt(9), goX: lineAt(3), keepX: lineAt(-4), sideKeepZ: 3,
      near: { x: lineAt(18.0), z: 1.2 }, far: { x: lineAt(17.8), z: -3.0 }, edge: { x: lineAt(16.2), z: -0.5 },
      holdBack: 1.0, jitter: 1.0, gapShift: 1.5, gapRadius: 1.0, refreshTicks: 15,
      bothPosts: true, // PLAY3 2.2: 뒤에 남는 선수가 있고 달려들 공격수가 둘이면 둘 다 골대로
      crossKeep: 60, // PLAY3 2.2: 크로스가 땅에 닿거나 튕긴 뒤 이만큼(틱)은 누가 잡을 때까지 상자 배정을 바꾸지 않는다
    },
    // 뒷공간 침투 (§5.2 의 4): 공 가진 선수가 가운데 3분의 1 에서 freeRadius m 안에 상대가 없으면 먼 쪽 공격수가 마지막 수비 + behindLast 까지
    run: { freeRadius: 3, behindLast: 3, maxX: lineAt(19), maxTicks: 90, cooldownTicks: 120 },
    // 둘째 받아 주기 OFFER-2 (PLAY3 2.2, 사람 팀에만): 공 가진 선수의 0.5초 뒤 자리에서 방위 bearings 개 × dist m 의 후보. 점수에 폭 lane m 의 길이
    // 열려 있으면 +laneScore, +wideW·|z|, 먼저 고른 자리 근처면 +keepBonus. 첫째 받아 주기와 방위가 minBearing(45°) 안이면 감점. every 틱마다 다시 고른다
    support2: { dist: [9, 12, 15], bearings: 12, minBearing: 0.7854, lane: 1.6, laneScore: 2.5, wideW: 0.15, keepBonus: 0.6, every: 15, maxFromCarrier: 24, humanOnly: true,
      // 첫째 받아 주기가 공보다 ahead m 앞에 있지 않고 남는 선수의 제자리가 그만큼 앞이면 제자리를 지킨다 (앞으로 누른 패스의 받을 사람)
      ahead: 3 },
    press: {
      // 가만히 선 공 (PLAY3 2.10): 공 가진 선수의 빠르기가 slow m/s 이하인 틱을 센다(reset m/s 를 넘으면 0). from 틱부터 ramp 틱에 걸쳐 압박 거리를
      // dist m 까지 좁히고, take 틱부터 공으로 곧장 가며, second 틱부터 둘째 수비도 붙는다
      idle: { slow: 1.5, reset: 2.5, from: 75, ramp: 30, dist: 1.1, take: 105, second: 150 },
    },
    utility: {
      // 계약과 다름 (GDD 11.3 의 maxDist 28): 24 m 넘게서는 일반 슛을 하지 않고 x' < minX(우리 진영)에서도 하지 않는다 (§5.9).
      // 중거리: longMin–longMax m · 열린 골문 ≥ longOpen · 슛 ≥ longStat 이면 문턱 longThreshold, 값 + longBonus
      shoot: {
        nearDist: 6, falloff: 22, perShotStat: 0.05, threshold: 0.36, maxDist: 26, minX: midAt(2), blockerWidth: 0.8, // maxDist 24 → 26 (FOOTBALL2 1.4 · 7장, 48 × 30)
        longMin: 12, longMax: 22, longOpen: 0.6, longStat: 7, longThreshold: 0.36, longBonus: 0.08, longPressed: 1.6, longPressedFrom: 14, rangeFree: 3, pierce: 0.9, // longPressedFrom m 넘는 슛은 longPressed m 안에 상대가 있으면 차지 않는다. rangeFree: 난이도의 finish.range 에 더하는 거리 (퍼펙트를 모을 틈이 있을 때)
        // pierce: 퍼펙트를 모을 틈이 있는 컴퓨터는 열린 골문 비율의 바닥을 finish.perfect × pierce 로 올려 본다 — 퍼펙트 슛은 앞을 막은 몸을 뚫는다 (shot.through · N2)
        wary: 0.12, // 사람이 조종하는 상대가 difficulty.wary m 안이면 문턱을 이만큼 낮추고 값에 더한다 — 빼앗기기 전에 일찍 찬다 (PLAY3 2.10)
        aiErrPerM: 0.04, aiErrFrom: 10, // AI 가 찬 일반 슛의 오차 × (1 + aiErrPerM · max(0, 거리 − aiErrFrom)) — actions.shotError (§5.3)
      },
      specialShot: { base: 0.55, perExtraKi: 0.125, trailing: 0.2, gkHasKi: -0.25, maxDist: 26, ultimate: 0.95, chargeFreeRadius: 3.0 },
      // lineBreak: 길이 비고 받는 동료가 상대를 하나 이상 지나 있으면 · recycle: 압박받을 때 4 m 넘게 빈 동료에게 옆 · 뒤로 · short: 5 m 안 패스
      // gk: 우리 골키퍼에게 (우리 3분의 1 에서 압박받고 골키퍼가 비었을 때만 0)
      pass: {
        base: 0.35, progress: 0.45, progressRef: 20, open: 0.25, openRef: 6, laneBlocked: -0.4, lobPenalty: -0.1, pressure: 0.15,
        lineBreak: 0.2, recycle: 0.05, recycleFree: 4, short: -0.10, shortDist: 5, gk: -0.3, backOwnThird: -0.5, backOwnThirdFree: 4,
        backCalm: -0.15, outletCalm: -0.30, outletClose: -0.12,   // 압박 없을 때 뒤 · 옆 패스 감점 (받는 선수가 남는 수비면 outletCalm)
      },
      // 압박 없을 때 패스가 드리블보다 나아야 하는 몫: 앞으로 6 m 넘게 · 길 빈 패스 forward, 나머지 other. 상대가 pressEta 초 안에 닿으면 압박받는 것
      calmMargin: { forward: 0.0, other: 0.10, forwardMin: 6 },
      pressEta: 0.8,
      dribble: {
        base: 0.4, space: 0.25, spaceRef: 8, pressure: -0.3, pressureRadius: 2.5, wary: -0.15, // wary: 사람이 조종하는 상대가 difficulty.wary m 안일 때
        dfMaxX: midAt(-3), dfBeyond: -0.6, corner: -0.3, cornerX: midAt(17), cornerAbsZ: wideAt(6),
        stuckTicks: 240, stuckRadius: 4, cornerStuckTicks: 120, stuck: -1.0, hogTicks: 300, hog: -0.5,
      },
      // 크로스 (§5.3): 크로스 구역에서만. 값 = base + threat·상자 위협 + deep·[x' ≥ deepX] + pressure·[압박] + noRunner·[구역 6 m 안 달리는 동료 없음]
      //   + blocked·[앞 ±45° · 1.5 m 안 상대] + 잡음
      cross: { base: 0.30, threat: 0.30, deep: 0.15, deepX: midAt(13), pressure: 0.15, noRunner: -0.25, blocked: -0.20, runnerNear: 6, minAbsZ: wideAt(7.0),
        // 측면 깊은 곳(공격 3분의 1, |z| > waitAbsZ)에서 waitFree m 안에 상대가 없고 상자 언저리(x′ ≥ waitBoxX)에 동료가 없으면 스틱 waitStick 로 천천히 몬다
        waitAbsZ: wideAt(7), waitFree: 4, waitBoxX: midAt(14), waitStick: 0.45,
        // 받는 자리 쪽 ±blockArc(라디안) 안 blockDist m 안에 상대가 서 있으면 크로스하지 않는다 (차는 순간 몸에 맞는다 — 그보다 먼 수비는
        // actions 의 들어 올리기가 넘긴다). x′ < minX 의 얕은 크로스는 freeShallow m 안에 상대가 없을 때만
        blockArc: 1.0472, blockDist: 2.2, blockLook: 0.4, minX: midAt(11), freeShallow: 4.5 },
      dribbleSpecial: { base: 0.6, minOpponentsAhead: 2, radius: 6 },
      clear: { ownZoneX: midAt(-15), value: 0.7, passBelow: 0.5 },
    },
    // 수비 (§5.4 · 5.6). slide*: 거리 slideMin–slideRange · 자기 빠르기 ≥ slideMinSpeed · 몸 방향과 공 쪽 각 ≤ slideArc ·
    // 공 가진 선수가 보는 쪽과 미끄럼 방향의 cos ≤ slideBehindDot (등 뒤 금지). barge*: 거리 ≤ bargeRange · 빠르기 ≥ bargeMinSpeed ·
    // 상대가 달리는 방향 ±bargeVelAngle 안 · 상대가 보는 쪽과의 cos ≤ bargeBehindDot (옆 · 앞에서만).
    defend: {
      slideRange: 3.8, slideMin: 1.6, slideArc: 0.6981, slideMinSpeed: 2.2, slideBehindDot: 0.3,
      strikeRange: 1.4, bargeRange: 2.5, bargeMinSpeed: 3.0, bargeVelAngle: 0.7854, bargeBehindDot: 0.3,
      coverDist: [4, 6], coverInside: 0.35, coverBehindX: 3, markBallShift: 0.2, markPullMax: 2.5, markFarX: midAt(10), markRefresh: 12, markKeep: 3,
      dfMaxX: midAt(-7), lastX: [midAt(-17), midAt(-14)], lastBehind: 7, lastTriggerX: midAt(4), coverDfSlack: 40, coveredDist: 3, markLead: 0.35, lastBallZ: 0.4, lastBoxX: midAt(-10), lastBoxZ: wideAt(9), lastMaxX: midAt(-12.5),
      // 압박 이력(틱) · 우리 3분의 1 측면(|z| > dfWideZ)의 공 가진 상대에게는 DF 의 도착 시간에 dfWidePenalty 틱을 더한다
      pressKeep: 12, dfWideZ: wideAt(7), dfWidePenalty: 30, dfOwnThirdPenalty: 22, lastKeep: 20, lastDfBonus: 30,
      swarmRadius: 5, separation: 3.0, separationShift: 1.5, showOutside: 0.349, pressGoalSide: 1.5, contain: [1.8, 2.6],
      airRadius: 6, airStep: 0.8, secondBack: 4, humanSlackTicks: 30, humanFar: 5, humanCloseSpeed: 1.5, humanEngaged: 3,
      humanLooseNear: 1.5, // 흐른 공이 사람에게서 이 안이면 사람이 줍는 것으로 본다 (m)
      trapTouchline: 4, trapGoalSide: 2,
      // 상자 지키기를 압박보다 먼저 맡긴다: 공 가진 상대가 상자(x′ < −boxGuardX, |z| < boxGuardZ) 밖일 때. 접지가 lastSlowTraction 아래인
      // 경기장(얼음 · 달)에서는 공 x′ 가 lastTriggerX + lastSlowExtra 부터 (되돌아 뛰기가 느리다)
      boxGuardX: lineAt(12), boxGuardZ: wideAt(8), lastSlowTraction: 0.65, lastSlowExtra: 4, press2MaxTicks: 45, trapMaxTicks: 18, // 둘째 압박은 이 틱 안에 닿을 수 있을 때만: 사람 대신 · 덫 (25 → 18: 뺏은 사람이 빨리 나가 쫓는 수비가 늘어 R27a .72 → .68)
      special: { shockRadius: 3.5, rushRange: 7, rushArc: 0.4363, pullRange: 10, wallRange: 8, wallMinSpeed: 2, freezeRange: 8 },
    },
    // 골키퍼 (§5.7): 크로스 잡기(골라인 claimLine m · 골키퍼 claimRadius m 안 · claimMargin 틱 먼저), 뒷공간 공 줍기(sweepDist m · 공격수보다 sweepMargin 틱 먼저),
    // 던지기는 길이 비었을 때(throwLane m), punt 는 puntAfter 틱부터
    gk: { claimLine: 4.5, claimRadius: 3.0, claimMargin: 4, sweepDist: 12, sweepMargin: 8, throwLane: 1.2, puntAfter: 75 },
    fight: { brawlRadius: 6.0 },
    finishOnly: { perfect: 0, corner: 0.5, free: 3.0, range: 26 }, // 사람이 없는 경기의 마무리 (아래 난이도의 finish 대신, 퍼펙트의 비율은 chargeSkill)
    ally: { defSpecialUse: 0.35 }, // 사람 팀의 AI 동료(나머지는 normal 값)
    // 골문으로 가고 있는 우리 편의 보통 슛을 컴퓨터 동료가 발리 · 헤딩으로 다시 건드리는가: 1 = 그냥 둔다, 0 = 예전처럼 덤빈다 (사람의 퍼펙트 슛 17% 가 이렇게 딴 데로 갔다).
    // 골대에 맞고 나온 공은 전처럼 달려든다. 도전 모드(options.mySlot)에서는 이 값과 상관없이 예전 그대로다: 하던 시즌의 경기가 틱마다 같아야 한다
    ownShotLeave: 1,
    // PLAY3: passReact = 상대가 찬 패스를 알아채기까지의 틱 (2.1). tackle.aiWin = 닿은 태클이 확정 탈취가 되는 비율,
    // chargeReact · chargeScale = 슛을 모으는 사람에게 달려들기 전의 반응(틱)과 그때의 태클 확률 배율 (2.3).
    // INT: 보통의 passReact 18 → 22 (명세 4.5 의 1). 슛까지 가는 공격이 늘어 3번 이상 이어진 소유가 simtest possession 의 하한 35% 아래로 내려갔다: 34.5 → 36.0% (여덟 씨앗, 저마다 36경기)
    // wary = 사람이 조종하는 상대가 이 거리(m) 안이면 압박받는 것으로 보고 일찍 내준다 (0 = 보지 않는다, 2.10).
    // SIM-4: 사람 봇이 보통에서 승점의 90% 를 가져가 보통의 마무리와 골키퍼를 어려움 쪽으로 옮겼다 — aimError · passError 1.0 → .75,
    // chargeSkill .3 → .5, specialUse .7 → .9, gkRead .4 → .5, gkSpecialUse .6 → .85, gkTiming [.1 .4 .5] → [.2 .5 .3], mash .5 → .7, humanKiGainScale 1.0 → .95(어려움도). 뺏는 힘은 올리지 않는다:
    // 사람이 몰다 뺏긴 횟수(G-M7)가 한도에 가까워 aiWin 은 오히려 .55 → .45 (명세 4.5 의 조정 순서).
    // wary 5 → 9: 보통은 판단이 느려 5 m 에서 알아채면 이미 늦다. 9 m 로 넓히니 컴퓨터의 슛이 경기당 4.5 → 5.6번, 골이 1.8 → 2.2 로 늘었다 (72경기씩). 판단이 빠른 어려움 · 전설은 5 그대로
    // decisionTicks 18 → 14, noise .15 → .1: 사람 봇의 승점률 82.5 → 65.8% (120경기씩). 몰다 뺏긴 횟수는 3.19 → 3.27 로 거의 그대로다. aiWin .45 → .5 는 83.3% 로 듣지 않았다
    // gkReactionAdd 도 0 그대로 둔다: −1 이면 구석을 노린 퍼펙트 슛의 61.7%, −2 이면 66.7% 를 막아 한도 60% 를 넘는다 (simtest shots C1, 0 은 56.7%)
    // finish = 땅 슛의 마무리 (N4). perfect 퍼펙트를 노리는 비율 · corner 구석을 지키는 비율(나머지는 골문 안쪽) · free 퍼펙트를 모으는 데 필요한 빈 거리(m) ·
    // range 보통 슛을 차는 거리(m, 틈이 있으면 + utility.shoot.rangeFree). 사람이 없는 경기는 finishOnly. chargeSkill 은 발리 · 헤딩의 '정확' 과 사람이 없는 경기의 퍼펙트에만 쓴다.
    // 고른 까닭 (보통, 사람 봇의 승점률, 120초 하프): 공을 딴 직후의 패스(N1)와 뚫는 슛(N2)을 넣으니 84% (63판). shot.through.keep .85 → .75 와 구석 · 거리로 75% (168판),
    // 골키퍼의 필살 세이브(gkSpecialUse .85 → .95, gkTiming [.2 .5 .3] → [.3 .5 .2])로 71% (252판), 뚫는 슛을 아는 슛 선택(pierce · free 1.6 → 1.2)으로 64% (168판).
    // 마지막으로 gk.readNear 와 shot.through.deflect 까지 넣은 값은 69% (336판, 골 3.2 : 2.5, 몰다 뺏긴 횟수 3.2/분).
    // 어려움 · 전설의 gkReactionAdd −2 → −1 · −3 → −2: 마무리를 고치니 어려움의 승점률이 12% (48판)까지 내려갔고 사람의 퍼펙트 슛이 6.5% 만 들어갔다. −1 이면 25–33% (48판씩)다.
    // 듣지 않은 것: decisionTicks 14 → 12 와 noise .1 → .09 (88%, 뺏긴 횟수 3.7), markDist 1.5 → 1.2 (68%, 같은 씨앗의 66% 와 차이 없음), 돌파 필살기를 아끼기 (70%).
    // 타격감 다듬기: 뺏은 사람이 바로 나가고 멈춤이 줄어 사람 봇의 승점률이 63.8% 에서 75.0% 로 올랐다 (240판씩, 시드 20260 · 777).
    // 보통의 humanKiGainScale .95 → .88 · kiGainScale 1.0 → 1.03 으로 다시 67.1% (68.3 · 65.8). gkReactionAdd −1 은 C1 이 66.1% 로 넘어 쓰지 않았다.
    difficulty: {
      easy: {
        name: '쉬움', reactionTicks: 24, decisionTicks: 30, aimError: 1.6, passError: 1.5, noise: 0.25,
        chargeSkill: 0.1, finish: { perfect: 0.1, corner: 0.5, free: 3.0, range: 26 }, tackleChance: 0.25, comboMax: 1, aggressionPerSec: 0.05,
        dodgeChance: 0.05, perfectDodgeShare: 0.1, specialUse: 0.4, defSpecialUse: 0.3,
        gkReactionAdd: 5, gkRead: 0.2, gkSpecialUse: 0.35, gkTiming: [0.0, 0.2, 0.8], mash: 0.3,
        fooled: 0.9, speedScale: 0.95, kiGainScale: 0.85, humanKiGainScale: 1.2, leadMercyTicks: 8,
        markDist: 2.0, pressers: 1, passReact: 26, wary: 0, tackle: { aiWin: 0.35, chargeReact: 36, chargeScale: 0.5 },
      },
      normal: {
        name: '보통', reactionTicks: 15, decisionTicks: 14, aimError: 0.75, passError: 0.75, noise: 0.1,
        chargeSkill: 0.5, finish: { perfect: 0.8, corner: 1, free: 1.2, range: 13 }, tackleChance: 0.45, comboMax: 2, aggressionPerSec: 0.15,
        dodgeChance: 0.2, perfectDodgeShare: 0.25, specialUse: 0.9, defSpecialUse: 0.7,
        gkReactionAdd: 0, gkRead: 0.5, gkSpecialUse: 0.95, gkTiming: [0.3, 0.5, 0.2], mash: 0.5,
        fooled: 0.7, speedScale: 1.0, kiGainScale: 1.03, humanKiGainScale: 0.88, leadMercyTicks: 4,
        markDist: 1.5, pressers: 1, passReact: 22, wary: 9, tackle: { aiWin: 0.45, chargeReact: 28, chargeScale: 0.5 },
      },
      hard: {
        name: '어려움', reactionTicks: 9, decisionTicks: 10, aimError: 0.7, passError: 0.7, noise: 0.08,
        chargeSkill: 0.55, finish: { perfect: 0.8, corner: 1, free: 1.2, range: 13 }, tackleChance: 0.65, comboMax: 3, aggressionPerSec: 0.3,
        dodgeChance: 0.45, perfectDodgeShare: 0.5, specialUse: 0.9, defSpecialUse: 0.85,
        gkReactionAdd: -1, gkRead: 0.65, gkSpecialUse: 0.95, gkTiming: [0.3, 0.5, 0.2], mash: 0.58,
        fooled: 0.45, speedScale: 1.0, kiGainScale: 1.1, humanKiGainScale: 0.95, leadMercyTicks: 0,
        markDist: 1.1, pressers: 2, passReact: 10, wary: 5, tackle: { aiWin: 0.65, chargeReact: 16, chargeScale: 0.8 },
      },
      legend: {
        name: '전설', reactionTicks: 5, decisionTicks: 6, aimError: 0.45, passError: 0.5, noise: 0.04,
        chargeSkill: 0.8, finish: { perfect: 0.85, corner: 1, free: 1.2, range: 13 }, tackleChance: 0.8, comboMax: 3, aggressionPerSec: 0.4,
        dodgeChance: 0.7, perfectDodgeShare: 0.75, specialUse: 1.0, defSpecialUse: 1.0,
        gkReactionAdd: -2, gkRead: 0.85, gkSpecialUse: 1.0, gkTiming: [0.5, 0.45, 0.05], mash: 0.66,
        fooled: 0.25, speedScale: 1.03, kiGainScale: 1.2, humanKiGainScale: 0.9, leadMercyTicks: 0,
        markDist: 0.9, pressers: 2, passReact: 5, wary: 5, tackle: { aiWin: 0.75, chargeReact: 8, chargeScale: 1.0 },
      },
    },

    // 상대 팀의 색깔 (POLISH_SPEC 3.5): 난이도 줄에 얹는 표. 차례 set → mul → add → styleCap 안으로. play 는 줄에 없는 버릇. 칸의 뜻은 sim/match.js withStyle
    style: {
      press: { mul: { aggressionPerSec: 1.45 }, add: { pressers: 1, markDist: 0.3 }, play: { hunt: 0 } },
      counter: { add: { markDist: -0.3, passReact: -6, finish: { range: -2 } }, play: { sit: 7, sitX: 0, direct: 0.5, directFor: 240 } },
      short: { set: { comboMax: 1 }, mul: { passError: 0.75 }, add: { decisionTicks: -3 }, play: { passNear: 0.45, passRef: 9, support: [6, 8.5] } },
      long: { add: { finish: { range: 6, free: -0.6 } }, play: { far: 0.04 } },
      body: { set: { comboMax: 3 }, mul: { aggressionPerSec: 1.6, dodgeChance: 0.5 } },
      trick: { set: { specialUse: 1 }, mul: { dodgeChance: 2, passError: 1.2 }, play: { dribble: 0.12 } },
    },
    // 섞은 세기 (docs/TOP_SPEC.md 6.1): from 줄에서 to 줄 쪽으로 options.aiMix 의 몫만큼 간다. keep = 섞지 않는 칸(상대의 모양이라 색깔의 몫이다), whole = 섞거나 색깔의 세기(options.stylePow)를 곱한 뒤 반올림하는 칸(틱과 사람 수)
    mix: { from: 'normal', to: 'hard', keep: ['pressers', 'comboMax', 'markDist'], whole: ['reactionTicks', 'decisionTicks', 'gkReactionAdd', 'leadMercyTicks', 'passReact', 'chargeReact', 'pressers', 'comboMax'] },
    styleCap: { tackleChance: [0, 0.95], dodgeChance: [0, 0.95], pressers: [1, 2], markDist: [0.6, 3], passReact: [2, 40], decisionTicks: [4, 40] },
  },

  // ───────────────────────────────────────────────────────── 필살기
  special: {
    // 컷인: 경기를 멈추고 보여 주는 틱. first = 그 경기에서 처음, repeat = 두 번째부터. 설정 '짧게' = short, '끔' = off(그림 없이 숨 한 번).
    // 30틱보다 짧은 그림은 만들지 않는다: 읽기 전에 사라지는 그림은 끊김일 뿐이다.
    // band = 멈추지 않고 가장자리 띠로만 보여 주는 틱 — 상대의 필살기에 맞설 때(날아가는 공을 끊지 않는다)와 두 번째부터의 돌파 · 수비.
    // bandMin = 만남까지 이만큼 남지 않았으면 띠도 띄우지 않는다. 필살 세이브는 언제나 멈추지 않는다 (request.pictureOf)
    cutin: {
      shot: { first: 48, repeat: 30 },
      dribble: { first: 30, repeat: 0 },
      defense: { first: 30, repeat: 0 },
      save: { first: 0, repeat: 0 },
      ultimate: { first: 120, repeat: 48 },
      band: 40, bandMin: 30,
      short: 30,
      off: 6,
    },
    // 앞 필살기가 끝난 뒤 쉬는 틱 (PLAY3 2.7 '한 번에 하나'): human = 사람(결과를 보는 동안), ai = 컴퓨터가 누구의 것이든 그 뒤에, aiOwn = 컴퓨터가 자기 팀이 쓴 뒤에
    calm: { human: 60, ai: 60, aiOwn: 180 },
    // 필살기가 있는 선수의 기력이 차는 빠르기에 더 곱하는 값 (사람 팀은 상대의 난이도로). 도전 모드의 선수는 필살기가 없으므로 언제나 1.
    // 한 번에 하나씩 쓰게 하니(calm) 컴퓨터가 차례를 놓쳐 필살 슛이 경기당 2.8 → 1.8번으로 줄고, 보통에서 사람 봇의 승점률이 60.8 → 72.9% 가 되었다.
    // 보통만 사람 .87 · 컴퓨터 1.15 로 62.1% (240판), 골 3.17 대 2.65 (전 3.16 대 2.71). 컴퓨터의 늘린 몫은 필드 영웅만 받는다 (sim/players.js kiScale):
    // 골키퍼까지 받으면 (.9 와 1.15, 61.2%) 잘 찬 보통 슛을 필살 세이브로 더 막아 퍼펙트의 골이 13.1 → 12.1% 로 줄었다. .9 와 필드 1.15: 66.7%, 1.25: 67.5%
    // 힘겨루기 막대가 곧 결과가 되면서(specials/tug.js) 사람의 필살 슛이 세이브를 뚫는 몫이 6.6 → 65% 가 되었다. 예전 빠르기로는 보통의 승점률이 93.5% 이므로
    // 필살기를 덜 자주, 대신 한 번마다 값지게 나오게 했다: 보통 사람 .5 · 컴퓨터 .96 으로 63.0% (400판), 골 4.0 대 3.3, 필살 슛 경기당 4.0 대 3.3번 (전 7.1 대 2.5).
    // .87 · 1.15: 93.5%, .55 · 1.15: 69.0% (골 4.2 대 3.4), .5 · 1.15: 56.3%, .45 · 1.15: 57.0%. 어려움 .56 · .85 는 29% (전 29), 전설 .6 · .75 는 2% (전 1), 쉬움은 전과 같이 모두 이긴다 (100판씩)
    // 사람이 직접 누른 세이브에 제 몫(gkPrompt.press)을 주고 수비 필살기를 싸게 하니(ki.cost.defenseSpecial .7 → .65) .5 · .96 으로는 70% 를 넘겼다.
    // 그래서 보통은 사람 .485 · 컴퓨터 1.12: 63.0% (400판), 골 3.7 대 3.0. 1.15 와 .5: 68.8%, 1.10 과 .47: 59.8%
    // watch = 사람 없는 경기(구경 · 자동 경기)의 두 팀: 맞출 난이도가 없으니 장면이 숨 쉴 만큼만. .96 이면 경기 1분에 느린 틱 228, .6 이면 162 (한도 152 · 경고 182), 필살기 팀마다 10.3번
    kiGain: { human: { easy: 0.75, normal: 0.485, hard: 0.56, legend: 0.6 }, ai: { easy: 1, normal: 1.12, hard: 0.85, legend: 0.75 }, watch: 0.6 },
    // 필살 슛의 비행과 결과 (PLAY3 2.7). cap = 빠르기 상한 m/s, hidden = 사라짐(vanish)이 숨는 틱, riseTicks = 드롭이 오르는 틱, graze = 스친 상대만 멈추는 틱
    //   way[설정 flightSlow] = 발사에서 만남까지의 실제 틱. 거리와 원형에 상관없이 같다
    //   waySpeed = 그동안 세계 빠르기의 모양: 처음 in(비행의 몫) 동안 inK → 1, 마지막 out 동안 1 → outK, 볼 것이 적은 구간은 free 배, 아래 끝 min
    //   split = 두 필살기가 처음 만날 때 두 영웅의 반반 그림, resultStop = 결과의 멈춤, resultShow = 그 뒤 세계가 resultSlow(막힌 슛은 blockSlow)로 흐르는 틱,
    //   goalSlow = 골이면 그물까지만(골 장면이 이어받는다), resultBack = 그 느린 틱의 마지막 몇 틱 동안 카메라가 경기 그림으로 돌아온다(빠르기가 돌아올 때 내 선수와 공이 벌써 보이게),
    //   skipFrom = 결과가 이만큼 흐른 뒤에는 새로 누른 단추로 건너뛴다(멈춤 12 + 18 = 30틱 뒤) — 그래도 skipBack 틱은 느린 채로 돌아온다,
    //   skipGap = 앞의 누름에서 이 틱 안의 누름은 연타의 이어짐으로 보고 세지 않는다
    flight: { cap: 34, hidden: 12, riseTicks: 40, graze: 6,
      way: { long: 120, normal: 92, short: 60 }, waySpeed: { in: 0.1, inK: 0.5, out: 0.2, outK: 0.35, free: 2.2, min: 0.05 },
      split: { long: 34, normal: 34, short: 30 }, resultStop: 12, resultShow: { long: 60, normal: 60, short: 36 }, resultBack: 30, skipBack: 20, resultSlow: 0.22, blockSlow: 0.3, goalSlow: 16, skipFrom: 18, skipGap: 20 },
    slowGap: 300, // 'defense' · 'shot' 느린 화면은 저마다 이 틱에 한 번만 (PLAY3 2.7)
    // 컴퓨터 팀의 필살 수비 간격 (PLAY3 2.8, 상대가 사람 팀일 때): 난이도별 초에 한 번. 사람이 공을 받은 지 freshTicks 틱이 안 되었으면 쓰지 않는다
    // kickoffTicks: 킥오프 뒤 이만큼은 AI 가 필살기를 쓰지 않는다 (골키퍼의 세이브는 빼고, 2.10)
    ai: { defCap: { easy: 35, normal: 25, hard: 20, legend: 15 }, freshTicks: 45, kickoffTicks: 180 },
    shotZoneMinX: 0, // 팀 프레임 x' > 0 (상대 진영)에서 S = 필살 슛
    ultimateMinX: lineAt(-15), // 궁극기는 자기 골 구역 밖에서만 (P6: 선 기준, 44 m 에서 −15)
    powerGuide: { shot: [60, 85], save: [65, 90], dribble: [50, 80], defense: [50, 80], ultimate: [95, 105] },
    aim: { goalHalf: 2.2, autoSide: 1.8, defaultY: 1.2, startY: 0.6 },
    queuePriority: ['save', 'defense', 'shot', 'ultimate', 'dribble'], // 같은 틱에 겹치면 이 순서로 컷인 (같은 종류끼리는 공에 가까운 쪽 → 난수, ARCHITECTURE 20.4)
    hitCancel: true, // 타격이 맞았을 때 그 동작을 끊고 필살기로 이어 갈 수 있다
    duel: { random: 5, loserStaggerTicks: 30, dashCutTicks: 10, holdTicks: 20, slow: 0.3, slowTicks: 45 }, // 필살 돌파 대 필살 수비: power 비교(동점은 수비 승). holdTicks = 맞붙은 채 멈춤, slow = 승부 뒤의 느린 화면
    // 슛 위력 S = power · f(d) + perShotStat · (슛 - 5) + bonus - 손실 ± random
    power: {
      distRef: 10, distSlope: 0.012, distMin: 0.8, distMax: 1.1, // f = clamp(max - slope·(d - ref), min, max)
      // 멀리서 쏜 필살 슛은 날아가는 동안 힘이 빠진다 (12.1, sim/range.js powerLeft): from m 까지는 그대로, 그 뒤 1 m 마다 perM 씩, min 까지. 남은 몫을 골 확률에
      // 곱하고, 힘겨루기에서는 빠진 몫 × tug 점만큼 뒤에서 시작한다. 궁극기는 1 m 마다 빠지는 몫이 ultKeep 만큼 적다. 위의 f 만으로는 하프라인(24 m)에서 50%,
      // 우리 진영(28 m)에서도 39% 가 들어갔다
      way: { from: 17, perM: 0.0625, min: 0.15, ultKeep: 0.25, tug: 20 },
      perShotStat: 1.5,
      random: 6,
      stopBelow: 25, // 손실로 S 가 이 밑으로 떨어지면 슛이 죽고 공이 흘러나온다
      stopSpeedKeep: 0.3, // 죽은 슛이 물리로 돌아올 때 남는 속도 비율
      chargeMaxTicks: 30, // S 를 누르고 있으면 "기 모으기": 떼는 순간(또는 30틱) 컷인 시작
      chargeBonus: 5, // 끝까지 모으면 S +5 (모으는 동안은 무방비)
      bodyBlockLoss: 10, // 기본: 몸으로 막을 때
    },
    shot: {
      blast: {
        windup: 20, speedBase: 34, speedPerPower: 0.1, startY: 0.6, aimY: 1.2,
        hitRadius: 0.9, poise: 70, knockback: 7.5, knockUp: 4.0, powerLossPerHit: 5,
        telegraphHalfWidth: 0.9,
      },
      curve: {
        windup: 22, speedBase: 27, speedPerPower: 0.08,
        ampFactor: 0.22, ampMin: 2.5, ampMax: 6.0, ampDecay: 0.35, arcHeight: 1.6,
        hitRadius: 0.45, poise: 40, powerLossPerHit: 10, readFactor: 1.0,
      },
      drop: {
        windup: 24, hangTicks: 8, // 오르는 틱은 flight.riseTicks
        apexBase: 9, apexPerPower: 0.03, apexAt: 0.45,
        diveSpeedBase: 40, diveSpeedPerPower: 0.12, targetY: 0.5,
        powerBonus: 6, impactRadius: 2.5, impactPoise: 50, wallBlockDist: 2.5,
      },
      split: {
        windup: 20, count: 3, countHigh: 5, highPower: 85,
        speedBase: 30, speedPerPower: 0.08, spreadZ: 2.2, bulge: 1.2, tellFrom: 0.7,
        hitRadius: 0.4, powerLossPerHit: 10, readFactor: 0.6,
      },
      ground: {
        windup: 24, speedBase: 30, speedPerPower: 0.08, aimY: 0.3,
        halfWidth: 1.6, maxHitY: 1.0, poise: 60, launchUp: 6.5, launchSide: 3.0, powerLossPerHit: 4,
        parryPopUp: 8.0, clashRingRadius: 3.0, clashRingPoise: 25, fissureTicks: 90,
      },
      zigzag: {
        windup: 18, segments: 4, speedBase: 44, speedPerPower: 0.1,
        ampFactor: 0.16, ampMin: 2.0, ampMax: 4.5, pauseTicks: 0, y: 1.0,
        hitRadius: 0.7, stunTicks: 40, poise: 30, powerLossPerHit: 3, interceptLoss: 15, readFactor: 0.9,
      },
      giant: {
        windup: 28, growTicks: 12, radius: 1.1, speedBase: 19, speedPerPower: 0.05,
        hitRadius: 1.4, poise: 80, knockback: 8.0, powerBonus: 12, powerLossPerHit: 3,
        strikeLoss: { jab: 4, hook: 5, roundhouse: 8, slide: 8, barge: 6 }, specialLossFactor: 0.4,
      },
      vanish: {
        windup: 20, visibleFrac: 0.3, visibleMin: 4.0, speedA: 30, fadeTicks: 10, // 숨는 틱은 flight.hidden
        minAimZ: 1.2, fakeZ: 2.0, reappearDist: 5.5, reappearZFactor: 0.5, speedBBase: 38, speedBPerPower: 0.1,
        hitRadius: 0.4, powerLossPerHit: 10, readFactor: 0.7,
      },
    },
    dribble: {
      hitStop: 4, // 제친 상대만 이만큼 선다 (달리는 쪽과 경기는 멈추지 않는다)
      dash: {
        windup: 8, active: 30, recovery: 10, speed: 16, steer: 1.2, // steer rad/s
        hitRadius: 1.0, poise: 45, knockback: 6.0, knockUp: 3.0, wallStagger: 30,
      },
      whirl: {
        windup: 10, active: 48, recovery: 14, moveSpeed: 6,
        pullRadius: 2.6, pullSpeed: 3.0, launchRadius: 1.6, launchUp: 8.0, launchOut: 3.0, poise: 60,
      },
      blink: {
        windup: 6, travelTicks: 4, distance: 7.5, landClear: 0.8, invulnAfter: 10, recovery: 6,
        decoyTicks: 30, decoyFoolTicks: 20,
      },
      ride: {
        windup: 16, active: 75, recovery: 12, speed: 12, turn: 1.6, hitRadius: 1.3,
        poise: 70, knockback: 7.0, knockUp: 4.0, shotSpeedScale: 1.15, autoDismountDist: 6, dismountStagger: 40,
      },
      clone: {
        windup: 8, count: 2, spread: 0.6109, ticks: 90, speedScale: 1.15, recovery: 4, whiffPenaltyTicks: 20,
      },
    },
    // 필살 수비 (PLAY3 2.8). range = 공 가진 상대가 이 거리(m) 안에 있어야 쓴다 — 없으면 기력을 쓰지 않고 거절한다.
    //   아무 데나 눌러도 되게: 사람의 스틱이 상대 쪽에서 stickArc 넘게 벗어났을 때만 스틱을 따른다.
    //   takeDist = 끌려온 공을 시전자가 갖는 거리, slow = 통한 틱(specialResult ok)의 느린 화면(태그 'defense', 팀마다 slowGap 틱에 한 번 — 들어감 · 나옴은 feel.slowRamp),
    //   daze = 컴퓨터인 상대가 필살기가 닿을 때까지 패스 단추를 누르지 못하는 덤 틱 (준비 + 발동 뒤)
    defense: {
      stickArc: 1.7453, takeDist: 1.4, slow: { scale: 0.35, ticks: 22 }, daze: { pull: 24, wall: 30, extra: 6 },
      shock: {
        range: 10, windup: 16, active: 6, recovery: 18, radius: 4.5, approach: 20, approachTo: 2, expandPerTick: 0.75,
        poise: 100, launchUp: 5.5, launchOut: 4.0, airborneImmuneY: 0.6, ballHomeSpeed: 14,
      },
      rush: {
        range: 10, windup: 12, active: 24, recovery: 16, hitRecovery: 6, speed: 20, hitRadius: 1.1, aimArc: 0.5236,
        poiseCarrier: 100, poiseOther: 60, knockback: 6.0,
      },
      pull: {
        windup: 14, active: 36, recovery: 14, range: 12, halfAngle: 0.4363,
        carrierHoldTicks: 12, carrierSlowScale: 0.5,
        ballAccel: 30, ballMaxSpeed: 18, playerDragSpeed: 5, endStaggerRadius: 2.0, endStaggerTicks: 30,
        shotSlowScale: 0.7, specialShotLoss: 8,
      },
      wall: {
        range: 11, windup: 14, recovery: 12, distance: 3.0, width: 7.0, height: 3.2, thickness: 0.6, ticks: 150,
        ballRestitution: 0.5, shotLossFactor: 0.5,
        // 상대의 앞길에 선다: ahead 초 뒤의 자리에서 진행 방향으로 lead m (느리면 시전자 쪽), 상대 쪽으로 advSpeed m/s 로 advMax m 다가간다.
        // 닿은 상대는 쓰러지고(downTicks) 공은 시전자 쪽으로 ballSpeed m/s. missTicks 안에 아무 일도 없으면 빗나감
        // 필살 슛이 준비 · 비행 중이면 그 길 위, 시전자에게 가까운 자리(공에서 shotGap m 넘게)에 선다
        ahead: 0.1, lead: 2.0, shotGap: 3, minSpeed: 2, advSpeed: 7, advMax: 3.5, ballSpeed: 14, ballUp: 1.5, downTicks: 60, reacqTicks: 60, missTicks: 72,
      },
      freeze: {
        range: 11, windup: 14, recovery: 14, radius: 3.5, ahead: 5.0, autoAimRange: 11, autoAimArc: 0.6981, // 겨냥 거리 = range: 받아들인 필살기가 닿지 않는 일이 없게
        bindTicks: 90, bindMinTicks: 45, mashCutTicks: 4, fieldTicks: 60, fieldMoveScale: 0.5,
      },
    },
    save: {
      // 격돌에서 골키퍼 방어력 G 에 더해지는 상성(슛 원형별)
      wall: { matchup: { blast: 8, giant: 8, ground: 8, drop: -8, vanish: -8, curve: -8 }, rebound: [17.6, 7, 13.2], deadDropDist: 2.0, deadDropSpeed: 3 },
      catch: { matchup: { split: 0, giant: -6 }, ignorePosition: true, parryToCatch: 0.5 },
      punch: { powerBonus: 5, reflectSpeed: 26, reflectAngle: 0.4363, reflectHitDist: 10, reflectPoise: 50, perfectDelta: -20, perfectShotPower: 40 },
      time: { stopTicks: 45, goalSpan: 20 }, // Δ > 0 일 때 골 확률 = clamp(Δ / goalSpan, 0, 1)
    },
    // 발동 동작(BRIEF 5.1 의 2박자). lead = 화면에서 걸리는 실제 틱(0.6–1.2초), at = 차는 점 [왼쪽+ · 위 · 앞] m,
    // advance = 선수가 나아가는 거리 m, pre = 앞 동작이 차지하는 비율, pop = 공 띄우기 모양 (ARCHITECTURE 14.5)
    choreo: {
      ultPre: 24, // 궁극기: 발동 동작 앞에 붙는 소환 준비의 실제 틱
      launch: {
        overhead: { lead: 42, at: [0.32, 2.02, -0.28], advance: 0, pre: 0, pop: 'lob' },
        volley: { lead: 42, at: [-0.45, 1.5, 0.65], advance: 0, pre: 0, pop: 'lob' },
        spin: { lead: 44, at: [0.78, 0.95, 0.8], advance: 0, pre: 0, pop: 'spiral' },
        stomp: { lead: 60, at: [0.1, 1.07, 0.72], advance: 0, pre: 0.4, pop: 'bounce' },
        charge: { lead: 60, at: [-0.26, 1.37, 1.05], advance: 0, pre: 0.5, pop: 'hover' },
        heel: { lead: 38, at: [-0.56, 1.46, 0.78], advance: 0, pre: 0, pop: 'lob' },
        flying: { lead: 40, at: [-0.09, 1.55, 1.22], advance: 1.6, pre: 0.3, pop: 'lob' },
        header: { lead: 36, at: [-0.2, 1.63, 0.79], advance: 1.8, pre: 0, pop: 'lob' },
        skyfall: { lead: 54, at: [0.3, 3.2, 0.79], advance: 0.8, pre: 0, pop: 'high' },
        rapid: { lead: 60, at: [0.66, 1.12, 0.79], advance: 0.6, pre: 0, pop: 'pin' },
        summon: { lead: 60, at: [0, 2.0, 1.6], advance: 0, pre: 0.4, pop: 'high' },
      },
    },
    ultimate: {
      windupScale: 1.5, powerBonus: 20, hitRadiusScale: 1.5, blockerLossScale: 0.5, wallLossScale: 0.5,
      readFactorScale: 0.5, summonSweepHalfWidth: 2.5, summonPoise: 100, summonKnockback: 9.0,
    },
    // 격돌: Δ = S - G
    clash: {
      goalFrom: -3, goalSpan: 28, // pGoal  = clamp((Δ - goalFrom) / goalSpan, 0, 1)
      catchFrom: -2, catchSpan: 18, // pCatch = clamp((catchFrom - Δ) / catchSpan, 0, 1);  pParry = 나머지
      struggleTicks: 48, // 필살 슛 대 필살 세이브: 두드리는 시간 (반반 그림은 빼고)
      settleTicks: 16, // 그 뒤 막대가 멈춘 채 서 있는 틱: 누가 이겼는지 읽고 나서 결과 글자가 뜬다. 반반 그림 34 + 48 + 16 (예전에는 40 + 60)
      quickTicks: 24, // 골키퍼가 필살기 없이 버틸 때의 짧은 정지
      trickArchetypes: ['curve', 'split', 'zigzag', 'vanish'], // 골키퍼가 "읽어야" 하는 속임 슛
      mashPerPress: 1, mashMax: 10, // 48틱에 열 번(초에 12번)까지 센다
      // 힘겨루기 막대 (specials/tug.js): 막대가 곧 결과다. 값은 힘의 점수(scale 점 = 막대의 반), tap · startMax · endMin 은 막대의 몫(반이 1)
      //   even = 이만큼 더해 비슷한 힘의 만남을 가운데로 옮긴다 (궁극기는 앞에서 시작), luck = 그날의 운 ±, tap = 한 번 두드릴 때 옮기는 몫,
      //   startMax = 시작의 끝, endMin = 멈춘 막대가 벌어진 최소, toDelta = 막대의 몫 → Δ (잡았는가 쳐냈는가), spread = 컴퓨터의 어림에 쓰는 흩어짐,
      //   지친 골키퍼: 힘겨루기 하나마다 wornCut 점씩(wornMax 번까지) 뒤에서 시작하고 wornTicks(공이 살아 있는 틱)마다 하나씩 풀린다
      tug: { even: { shot: 13, ultimate: -22 }, scale: 60, luck: 18, tap: 0.1, startMax: 0.6, endMin: 0.12, toDelta: 36, spread: 30, wornCut: 4, wornMax: 3, wornTicks: 2400 },
      readFailPenalty: 8, // 속임 슛(curve·split·zigzag·vanish)을 못 읽었을 때 G 감소
      goalCarryGkSpeed: 6.0, goalBallKeep: 0.6, // 골키퍼째 골문으로
      judgeDist: 1.2, // 골라인 앞 이 거리의 면에서 판정
    },
    // 슈퍼세이브 뒤의 다시 보기 창 (options.saveReplay): 골키퍼가 공을 잡고 있으면 waitTicks 뒤(컴퓨터 골키퍼는
    // gk.hold.minTicks 30 부터 던지므로 그보다 짧게), 늦어도 withinTicks 안. skipAfter 부터 아무 버튼이면 끝
    saveReplay: { ticks: 110, waitTicks: 24, withinTicks: 120, skipAfter: 20 },
    gkPrompt: {
      // 사람 팀 골키퍼의 필살 세이브: 타이밍 버튼
      minWindowTicks: 36, slowScale: 0.5, slowLastTicks: 30,
      perfectTicks: 5, goodTicks: 10, okTicks: 16,
      bonus: { perfect: 14, good: 9, ok: 4, miss: -4 },
      press: { perfect: 28, good: 24, ok: 14, miss: -4 }, // 사람이 직접 눌러서 건 세이브의 힘, 보통 필살 슛만. 궁극기 · 컴퓨터의 세이브 · 누르지 않아 골키퍼가 스스로 건 세이브는 bonus
      // 누를 때 (PLAY3 2.8): 공이 골키퍼 앞 reach m 의 면에 닿는 틱. 필살 슛은 화면에서 공이 커 보이므로 early 틱 앞당긴다.
      // 남은 틱이 lock 이하면 고정한다 (고리가 다시 커지지 않게)
      reach: 1.5, early: 8, lock: 4,
      // 사람이 누르지 않으면 골키퍼가 판정면 eta 틱 앞에서 'ok' 등급으로 스스로 막는 확률 (기력이 있을 때, 상대 난이도별)
      auto: { easy: 0.6, normal: 0.35, hard: 0.15, legend: 0, eta: 3 },   // eta 는 실제 틱
      splitRead: { perfect: 1.0, good: 0.6 }, // split 에서 진짜를 고를 확률
      dangerIconSpeed: 20, dangerIconTicks: 30, // 일반 슛에도 필살 세이브를 쓸 수 있는 경고 표시
    },
  },
};
