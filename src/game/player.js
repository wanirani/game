// 플레이어 컨트롤러: 이동(가속/코요테/점프버퍼/이단점프/벽차기/대시), 콤보 공격, 모아베기, 보조무기, 스킬, 필살기, 피격/사망
import { Entity } from './entity.js';
import { input } from '../core/input.js';
import { moveBody, lineOfSight, touchesType, T, VerletChain, isSolidType, GRAVITY, MAX_FALL } from '../core/physics.js';
import { TILE } from '../core/game.js';
import { approach, clamp, rand, TAU } from '../core/math.js';
import { audio } from '../core/audio.js';
import { bus } from '../core/events.js';
import { CHARACTERS } from '../data/characters.js';
import { MOVESETS } from '../data/movesets.js';
import { SUBWEAPONS } from '../data/subweapons.js';
import { POWERUPS } from '../data/powerups.js';
import { computeStats, composeLook, addStats } from './stats.js';
import { playerStrike, GHOST } from './combat.js';
import { castSkill, castUltimate, castTechnique, SKILL_IMPL } from './skills.js';
import { SKILLS } from '../data/skills.js';
import { DOCS } from '../data/lore.js';
import { drawHero } from '../render/hero.js';
import { Hitbox } from './projectiles.js';
import { initFeel, updateGait, onJump, onLand, dashFx, squashSpring, chaseJump, takeChaseStall, pivotCommit, resetMoveFeel } from './feel_move.js';   // [hook:feel]
import { SPRINT, PACE, PRESS, DASH, DASH_ATK, DASH_TURN, STEP_IN, GAIT } from '../data/feel_move.js';
import { handleUltInput } from './awaken.js';   // [hook:awaken]
import { perksOf, firePerks, perkMul, perkAny, perkHurt, perkPound } from './class_perks.js';   // 직업 특성 훅 (classes_t3 §3.4)

const COYOTE = 0.1;
const PRESSES = ['attack', 'jump', 'dash'];
/** 착지 충격파(groundPound) 내려찍기 뒤 다시 내리꽂기까지 (초) — handleAttackInput 의 재급강하 막기 */
const POUND_REDIVE = 0.35;
const ZERO = Object.freeze({ dx: 0, dy: 0 });   // [hook:cmp] 탑승하지 않을 때의 공격 판정 보정 (riderLift)
const FACE_RING_T = 1;   // [hook:plat] 방향 전환 기록 보관 시간(초) — facingAt(t)
const SHADOW_FADE = 200;   // 발밑 그림자: 이 높이(px) 위로 뛰면 사라진다 (drawBacking)
/** 히트스톱으로 멈춰 있던 시간만큼 입력 버퍼를 늘린다 (최대 0.3초; world.frozenRecent 는 WORLD-CAM) */
const bufWin = (world, base) => base + Math.min(0.3, world.frozenRecent ?? 0);   // [hook:feel]

/** [FIX4] 보스 술법의 피해 배율 (data/bosses_*.js spell { k, mv }): 속성이 있거나 날아가는 공격, 또는 배율이 mv 에 있는 지대. 접촉·베기와 spell 이 없는 보스는 1 */
export function spellMul(attack) {
  const sp = attack?.owner?.def?.spell;
  if (!sp || attack.flat || attack.tags?.includes('contact')) return 1;
  return attack.element || attack.tags?.includes('projectile') || sp.mv?.includes(attack.mv) ? sp.k : 1;
}

export class Player extends Entity {
  constructor(world, state, hero) {
    const ch = CHARACTERS[hero.charId];
    super(0, 0, ch.size.w, ch.size.h);
    this.kind = 'player';
    this.world = world; this.game = world.game;
    this.state = state; this.hero = hero; this.ch = ch;
    this.z = 10;
    this.buffs = {};
    this.refreshStats();
    const run = world.run;
    this.hp = run.hp ?? this.stats.hp;
    this.mp = run.mp ?? this.stats.mp;
    this.hpGhost = this.hp;
    this.coyote = 0; this.airJumpsLeft = 0; this.jumpHeld = false; this.jumpCut = false;
    this.dashT = 0; this.dashCool = 0; this.airDashUsed = false;
    this.move = null; this.moveT = 0; this.moveHitDone = false; this.chain = 0; this.chainKind = null; this.hitId = 0;
    this.moveHits = 0;
    this.holdT = 0; this.charging = 0;
    this.subCool = 0;
    this.skillCd = {};
    this.iframes = 0; this.hurtT = 0; this.blinkT = 0;
    this.dead = false; this.deathT = 0;
    this.crouch = false;
    this.anim = 'idle'; this.animT = 0;
    this.wallSlide = 0;
    this.landT = 0;
    this.lastHitEnemy = null;
    this.skillPage = 0;
    this.rig = {}; // 렌더러 전용 상태 (망토/머리카락 체인 등)
    this.auraT = 0;
    // 걸음·발소리는 feel_move.js (initFeel: gait, gaitPh, moveFx, moveFxT, sprinting, feel{sq, sqV, accLean}) — 예전 stepT 발소리 타이머는 없앴다
    // ── 확장 훅 필드 (MASTER_PLAN §1.7 #1) ──
    //  mount: MountRider | null (CompanionSystem 이 붙임) · superArmor > 0: 피해는 받되 경직·넉백 없음 (설정한 쪽이 해제)
    //  awakenHoldK: 각성 길게 누르기 진행도 0..1 (awaken.js) · lastDashEnd: 대시가 자연 종료된 this.t (대시 연계 질주)
    this.faceRing = []; this.faceNoted = this.facing; this.faceHoldT = 0;   // [hook:plat] 방향 전환 기록 (facingAt) · 커맨드 기술로 돌아선 뒤 방향 유지 시간
    this.dashAtkT = -99; this.comboNext = 0; this.comboTill = -99; this.comboByDash = false; this.dashLink = false;   // [FIX4] 대시 공격이 시작된 this.t · 대시 중에 누르면 이어질 콤보 타와 그 기한 · 대시 공격이 연 콤보인가 · 지금 대시가 그 콤보를 끊었나
    this.dashX0 = 0; this.dashDir = 0; this.dashSeen = -99; this.hitFoe = null; this.hitFoeT = -99; this.hitFoeD = 0; this.stepFoe = null; this.stepLeft = 0; this.stepOn = false;   // [FIX4] 대시를 시작한 cx·방향·마지막으로 대시 중이던 this.t (turnBack) · 근접 콤보로 마지막에 맞힌 적과 그때, 지금 따라붙는 적과 남은 px (stepIn)
    this.lockAt = -99; this.lockSeen = -99; this.moveAir = false;   // [MOVE] 동작·경직이 시작된 시각 / 마지막으로 걸려 있던 시각 (input.time) · 공중에서 시작한 동작인가
    this.apexY = undefined;   // [hook:feel] 공중 최고점 y (착지 시 낙하 거리 fallPx)
    initFeel?.(this); this.mount = null; this.superArmor = 0; this.awakenHoldK = 0; this.lastDashEnd = -9;   // [hook:feel] [hook:cmp] [hook:awaken]
  }

  // ── 능력치 ──
  refreshStats() {
    this.stats = computeStats(this.state, this.hero);
    if (this.mount?.riding) addStats(this.stats, this.mount.rideStats());   // [hook:cmp] 탑승 보너스
    this.look = composeLook(this.state, this.hero);
    this.perks = perksOf(this.hero);   // 직업 특성 목록 (heroKey 메모; 특성이 없으면 훅 배열 없음 → 훅 자리 비용 0)
    const b = this.buffs;
    if (b.whipup) this.stats.reach = (this.stats.reach ?? 0) + 25;
    this.moveSet = MOVESETS[this.stats.weaponType] || MOVESETS[this.ch.weaponType];
    if (this.hp > this.stats.hp) this.hp = this.stats.hp;
    if (this.mp > this.stats.mp) this.mp = this.stats.mp;
    this.mount?.refresh(this); this.world?.companions?.onStatsChanged?.();   // [hook:cmp]
  }
  get run() { return this.world.run; }
  get invuln() {
    return this.iframes > 0 || this.buffs.invincible > 0 || (this.dashT > 0 && this.dashInvuln) || this.dead || this.world.cutscene
      || this.mount?.invulnT > 0 || this.world?.companions?.shieldT > 0;   // [hook:cmp] 탑승 돌진 무적·수호 결계 (깜빡임 없음)
  }
  get speedMul() { return (1 + (this.stats.moveSpd ?? 0) / 100) * (this.buffs.haste ? 1.4 : 1) * (this.perks?.speedMul ? perkMul(this.perks.speedMul, this) : 1); }
  get atkSpeedMul() { return (1 + (this.stats.atkSpd ?? 0) / 100) * (this.buffs.haste ? 1.3 : 1) * (this.perks?.atkSpdMul ? perkMul(this.perks.atkSpdMul, this) : 1); }
  get dmgMul() {
    let m = this.buffs.rage ? 2 : 1;
    // 직업 특성(일부): 광전사 계열 저체력 보너스
    if (this.hero.classId?.startsWith('bran_berserk') || this.hero.classId === 'bran_warlord' || this.hero.classId === 'bran_bloodrage') m *= 1 + 0.4 * (1 - this.hp / this.stats.hp);
    if (this.hero.classId === 'kael_bloodhunter' && this.hp < this.stats.hp * 0.5) m *= 1.3;
    if (this.perks?.dmgMul) m *= perkMul(this.perks.dmgMul, this, this.world);
    return m;
  }
  hurtbox() {
    if (this.mount?.riding) return this.mount.hurtbox(this);   // [hook:cmp]
    if (this.crouch) return { x: this.x + 3, y: this.y + this.h * 0.4, w: this.w - 6, h: this.h * 0.6 };
    return { x: this.x + 3, y: this.y + 6, w: this.w - 6, h: this.h - 6 };
  }
  maxAirJumps() { return (this.ch.move.airJumps ?? 1) + (this.stats.airJumps ?? 0); }

  /**
   * 단일 이동 프로필 (MASTER_PLAN §1.7 #5, companions §12.3 #4, world2 §3.3 #6) — 이동·점프 수치의 유일한 출처.
   * gait: FEEL-MOVE updateGait() 의 반환값, null 이면 오늘의 수치 그대로.
   *   { mul?: B 배율 (걷기 0.5 · 달리기 1 · 질주 k), accel?, decel?, airAccel?, airDecel? } — 모두 선택
   * 탑승 중에는 mount.profile(this) 가 통째로 대신한다 (null 이면 일반 프로필).
   * 반환 { speed, accel, decel, airAccel, airDecel, jump, airJumps, wallJump }
   */
  moveProfile(gait = null) {
    if (this.mount?.riding) { const mp = this.mount.profile(this); if (mp) return mp; }   // [hook:cmp]
    const B = this.ch.move.speed * this.speedMul;
    return {
      speed: B * (gait?.mul ?? 1) * (this.world?.gimmick?.speedMul ?? 1),   // [hook:feel] [hook:gimmick]
      accel: gait?.accel ?? 3200, decel: gait?.decel ?? 3600,
      airAccel: gait?.airAccel ?? GAIT.air.accel, airDecel: gait?.airDecel ?? GAIT.air.decel,
      jump: this.jumpVel(), airJumps: this.maxAirJumps(), wallJump: !!this.ch.move.wallJump,
    };
  }

  // ── 방향 전환 기록 (MASTER_PLAN §1.21) ──
  /** 이번 스텝의 facing 변화를 input.time 기준으로 기록 (1초 보관) */
  noteFacing() {
    const f = this.facing, ring = this.faceRing;
    if (f !== this.faceNoted) {
      ring.push({ t: input.time, prev: this.faceNoted, f });
      this.faceNoted = f;
    }
    while (ring.length && (input.time - ring[0].t > FACE_RING_T || ring.length > 64)) ring.shift();
  }
  /**
   * t (input.time 기준) 에 읽힌 입력을 받았을 때 영웅이 바라보던 방향 (±1).
   * 같은 스텝에서 그 입력 때문에 돌아선 것은 포함하지 않는다 (돌아서기 "전" 방향) — input.command 의 f/b 판정용.
   */
  facingAt(t) {
    const ring = this.faceRing;
    let f = this.faceNoted ?? this.facing;
    for (let i = ring.length - 1; i >= 0; i--) {
      if (ring[i].t < t) return ring[i].f;
      f = ring[i].prev;
    }
    return f;
  }

  // ── 누름 지키기 (MOVE, docs/specs/feel.md §3.9) ──
  /**
   * 아직 답하지 않은 누름이 있나: PRESS.buf 초 안(히트스톱으로 멈춘 만큼 연장)에 누른 것, 또는 지금(방금 끝난) 동작·피격 경직 중에 누른 것.
   * 공격을 누른 채 있으면(모으기) 동작 중에 누른 것도 buf 초만 지킨다.
   */
  wants(world, a) {
    if (input.buffered(a, bufWin(world, PRESS.buf))) return true;
    if (input.consumed[a] || this.mount?.riding || input.time - this.lockSeen > 0.03) return false;
    if (a === 'attack' && input.heldFor(a) > PRESS.chargeHold) return false;
    return input.pressTime[a] >= this.lockAt - 1e-6;
  }
  /** 이 누름에 답했다: 그보다 먼저 누른 다른 누름은 버린다 (가장 새 누름이 이긴다). 나중에 누른 것은 남는다 */
  took(a) {
    input.consume(a);
    if (this.mount?.riding) return;
    for (const b of PRESSES) if (b !== a && !input.consumed[b] && input.pressTime[b] < input.pressTime[a] - 1e-6) input.consume(b);
  }
  /** a 보다 나중에 누른 b 를 아직 지키고 있나 */
  newer(world, b, a) { return input.pressTime[b] > input.pressTime[a] + 1e-6 && this.wants(world, b); }
  /** 휘두르기의 판정이 끝났나 (이번 틱에는 더 맞히지 않는다) → 대시·점프가 남은 회수를 끊는다. 스킬 자세는 제 cancel 을 따른다 */
  recovered(dt = 0) {
    const mv = this.move;
    return !!mv && !mv.skill && this.moveHitDone && (this.moveT + dt) * this.atkSpeedMul > mv.hit[1];
  }
  /** 지금 공격을 누르면 나가나 (대시와 점프 중 무엇을 먼저 할지 정할 때) */
  canAttack() {
    if (!this.move) return true;
    return !!this.chainKind && !this.move.finisher && !!this.moveSet[this.chainKind]?.[this.chain + 1] && this.moveT * this.atkSpeedMul >= (this.move.cancel ?? this.move.dur);
  }
  /** 질주 공격이 되는 질주인가 (땅 위에서만, 오래 달려 저절로 시작한 질주는 아니다) */
  sprintAtk() { return this.sprinting && this.onGround && this.fm?.sprintBy !== 'hold'; }
  /** [FIX4] 지금 대시·질주에서 누른 공격이 대시 공격인가: DASH_ATK.again 초에 한 번. 대시 공격이 연 콤보를 이 대시가 끊었으면 그 콤보를 마저 잇는다 */
  dashAtkReady() {
    if (!(this.dashT > 0 || this.sprintAtk()) || !this.moveSet.dash || this.mount?.riding || this.t - this.dashAtkT < DASH_ATK.again) return false;
    return !(this.dashT > 0 && this.dashLink && this.t <= this.comboTill);
  }
  canJump() { return this.onGround || this.coyote > 0 || this.airJumpsLeft > 0; }

  // ── 메인 업데이트 ──
  update(dt, world) {
    this.t += dt; this.animT += dt;
    if (this.dead) { this.updateDeath(dt, world); return; }
    const inp = world.cutscene || world.inputLock ? null : input;
    this.tickTimers(dt, world);
    this.mount?.tick(dt, world, this, inp);   // [hook:cmp] 소환/하차 입력, 타이머, 자동 재탑승
    if (this.move || this.hurtT > 0) this.lockSeen = input.time;   // [MOVE] wants()
    if (!inp) this.lockAt = input.time;   // 연출·입력 잠금 중에 누른 것은 끝난 뒤에 나가지 않는다
    const onGround = this.onGround;
    if (onGround) { this.coyote = COYOTE; this.airJumpsLeft = this.maxAirJumps(); this.airDashUsed = false; }
    else this.coyote -= dt;

    // 피격 경직
    if (this.hurtT > 0) {
      this.hurtT -= dt;
      this.physics(dt, world);
      this.setAnim(this.mount?.riding ? 'ride_hurt' : 'hurt');   // [hook:cmp] 탑승 중 강타: 안장에 앉은 채 움찔 (companions §11.4)
      this.noteFacing?.();   // [hook:plat]
      return;
    }

    const ax = inp ? input.axisX : 0;
    const down = inp && input.down('down');
    const up = inp && input.down('up');
    this.crouch = !this.mount?.riding && onGround && down && !this.move && this.dashT <= 0;   // [hook:cmp] 탑승 중엔 웅크리기 없음

    // ── 대시 ── (탑승 중에는 탈것 돌진이 대신한다)
    if (this.mount?.riding) {   // [hook:cmp]
      this.dashT = 0;
      if (inp && input.pressed('dash')) { this.mount.tryCharge(world, this, ax, input.axisY); input.consume('dash'); }   // [hook:cmp] (내린 뒤 대시로 다시 나가지 않게)
      if (this.mount.chargeT > 0) this.mount.updateCharge(dt, world, this);   // [hook:cmp]
    } else if (this.dashT > 0) {
      this.dashT -= dt; this.dashSeen = this.t;
      this.vx = this.facing * this.dashVel();
      this.vy = this.dashAir ? 0 : this.vy;
      dashFx?.(this, world, 'step');   // [hook:feel] 잔상(0.035초, 품질별 상한)·속도선은 feel_move.js
      if (this.dashT <= 0) { this.endDashVel(ax); this.lastDashEnd = this.t; dashFx?.(this, world, 'end'); if (this.perks?.onDashEnd) firePerks(this.perks.onDashEnd, this, world); }   // [hook:feel]
    } else if (inp && this.dashCool <= 0 && (onGround || !this.airDashUsed) && this.wants(world, 'dash') && (!this.moveLocked() || this.recovered(dt))
      && !(this.canAttack() && this.newer(world, 'attack', 'dash')) && !(this.canJump() && this.newer(world, 'jump', 'dash'))) {
      this.took('dash');
      this.startDash(ax, world);
    }

    // ── 공격 입력 ──
    if (inp) this.handleAttackInput(dt, world, { ax, up, down });

    // ── 이동 ──
    const gait = updateGait?.(this, world, dt, inp) ?? null;   // [hook:feel] 걷기·달리기·질주 (탑승 중 null)
    const prof = this.moveProfile(gait);   // [hook:feel] [hook:cmp] [hook:gimmick]
    const moving = this.move && !this.move.canMove;
    if (this.dashT <= 0 && !(this.mount?.chargeT > 0)) {   // [hook:cmp] 돌진 중에는 돌진이 vx 를 쥔다
      const maxSp = prof.speed;
      if (!moving && !this.crouch) {
        if (ax !== 0) {
          const acc = onGround ? prof.accel : prof.airAccel;
          this.vx = approach(this.vx, ax * maxSp, acc * dt);
          if (!this.move && !(this.faceHoldT > 0) && !gait?.holdFace) this.facing = ax;   // [hook:plat] [hook:feel] 커맨드 기술로 돌아선 직후엔 뒤로 누른 방향으로 바로 되돌지 않는다 · 방향 전환(pivot)은 절반 지나서 돈다
        } else {
          this.vx = approach(this.vx, 0, (onGround ? prof.decel : prof.airDecel) * dt);
        }
      } else {
        // 공격 중: 전진(lunge) 감속
        this.vx = approach(this.vx, 0, (onGround ? 2600 : 500) * dt);
        if (this.stepFoe) this.stepIn(dt, world, ax);   // [FIX4] 밀려난 적에게 따라붙는 걸음
      }
    }
    this.faceLock(world, ax);   // [auto] 대상 고정: 좌우를 누르지 않고 서 있으면 대상 쪽으로
    this.noteFacing?.();   // [hook:plat] 방향 전환 기록 → facingAt(t)

    // ── 점프 ──
    if (inp) this.handleJump(dt, world, { down, ax, wallJump: prof.wallJump });   // [hook:cmp] 벽차기 여부도 이동 프로필 (탑승 중엔 탈것)

    // 공중 공격 체공
    this.gravity = 1;
    const stall = this.move ? Math.max(this.move.airStall ?? 0, this.moveStall ?? 0) : 0;   // [hook:feel] 추격 점프 뒤 첫 공중 공격은 체공 0.5
    if (stall && !onGround && this.moveT < this.move.dur * stall && this.vy > -50) {
      this.gravity = 0.25; if (this.vy > 120) this.vy = 120;
    }
    if (this.dashT > 0 && this.dashAir) this.gravity = 0;
    // 벽 미끄러짐 (벽차기 가능 캐릭터)
    this.wallSlide = 0;
    if (prof.wallJump && !onGround && this.hitWallDir && ax === this.hitWallDir && this.vy > 0) {   // [hook:cmp] 탑승 중엔 탈것 프로필
      this.wallSlide = this.hitWallDir;
      if (this.vy > 160) this.vy = 160;
    }

    this.physics(dt, world);
    this.updateMove(dt, world);
    this.updateAnim(dt, world, ax);
  }

  moveLocked() { return this.move && this.moveT < (this.move.cancel ?? this.move.dur) / this.atkSpeedMul; }

  /** [auto] 대상 고정 (world.lockTarget, game/autoplay.js): 살아 있는 고정 대상이면 그 엔티티 | null */
  lockOn(world = this.world) {
    const e = world?.lockTarget;
    return e && !e.dead && !(e.dying > 0) && !e.hidden ? e : null;
  }
  /** [auto] 좌우 입력 없이 서 있거나(공격·대시·경직 아님) 탈것 위에서 쉬는 중이면 고정 대상 쪽으로 돌아선다 */
  faceLock(world, ax) {
    const e = ax === 0 && !this.move && !(this.dashT > 0) && !(this.faceHoldT > 0) ? this.lockOn(world) : null;
    if (!e) return;
    const dx = e.cx - this.cx;
    if (Math.abs(dx) > 16) this.facing = dx > 0 ? 1 : -1;
  }

  tickTimers(dt, world) {
    const s = this.stats;
    if (this.dashCool > 0) this.dashCool -= dt;
    if (this.subCool > 0) this.subCool -= dt;
    if (this.iframes > 0) this.iframes -= dt;
    if (this.faceHoldT > 0) this.faceHoldT -= dt;   // [hook:plat]
    for (const k in this.skillCd) if (this.skillCd[k] > 0) this.skillCd[k] -= dt * (1 + (s.cdr ?? 0) / 100);
    // 버프 시간
    for (const k in this.buffs) {
      if (this.buffs[k] > 0 && this.buffs[k] < 9000) {
        this.buffs[k] -= dt;
        if (this.buffs[k] <= 0) { delete this.buffs[k]; this.game.toast(`${POWERUPS[k]?.name ?? k} 효과 종료`, '#9d8f80', 1.4); }
      }
    }
    // 재생
    if (this.hp < s.hp && s.hpRegen > 0 && !world.gimmick?.noRegen) this.hp = Math.min(s.hp, this.hp + s.hpRegen * dt);   // [hook:gimmick] 역병 상태: 재생 없음
    if (this.mp < s.mp) this.mp = Math.min(s.mp, this.mp + (s.mpRegen ?? 1) * dt);
    this.hpGhost = this.hpGhost > this.hp ? Math.max(this.hp, this.hpGhost - s.hp * 0.6 * dt) : this.hp;
    // 성광의 오라
    if (this.buffs.holyaura) {
      this.auraT -= dt;
      if (this.auraT <= 0) {
        this.auraT = 0.35;
        playerStrike(world, { x: this.cx - 110, y: this.cy - 110, w: 220, h: 220 }, { owner: this, stats: this.stats, team: 'player', mv: 0.35, type: 'mag', element: 'holy', hitId: 'aura' + Math.floor(this.t * 3), kb: [60, -40], hitstop: 0, shake: 0, tags: ['skill'] });
      }
    }
    if (this.perks?.tick) firePerks(this.perks.tick, this, world, dt);
  }

  /**
   * moveBody 를 세로로 k 배 빠르게 (data/feel_move.js PACE): 속도 k · 중력 k² · 최고 낙하 k 배로 옮기고 되돌린다 → 같은 포물선을 1/k 의 시간에.
   * fix: 60Hz 로 끊어 더하는 방식은 빠를수록 꼭짓점이 조금(약 0.8px) 낮아진다 → 그 몫을 더해 2026-09 와 같은 높이로 만든다.
   * 탈것·중력 없는 연출(noGravity)은 그대로.
   */
  moveScaled(dt, world) {
    const k = this.mount?.riding || this.noGravity ? 1 : PACE.k;
    if (k === 1) { moveBody(this, dt, world.map, world.platforms); return; }
    const g0 = this.gravity, mf0 = this.maxFall, fix = GRAVITY * (g0 ?? 1) * k * (k - 1) * dt * 0.5;
    this.gravity = (g0 ?? 1) * k * k; this.maxFall = (mf0 ?? MAX_FALL) * k; this.vy = this.vy * k - fix;
    moveBody(this, dt, world.map, world.platforms);
    this.gravity = g0; this.maxFall = mf0;
    if (this.vy !== 0) this.vy = Math.min(mf0 ?? MAX_FALL, (this.vy + fix) / k);
  }

  physics(dt, world) {
    world.gimmick?.prePhysics?.(this, dt);   // [hook:gimmick]
    const vyBefore = this.vy;
    if (!(Math.abs(this.y - (this.physY ?? this.y)) <= 64)) this.apexY = this.y;   // [hook:feel] 방 이동·낙사 복귀·순간이동 뒤엔 예전 최고점을 버린다 (fallPx)
    this.moveScaled(dt, world);
    this.physY = this.y;   // [hook:feel]
    this.hitWallDir = this.hitWall;
    this.mount?.afterPhysics(dt, world, this, vyBefore);   // [hook:cmp] 착지 충격, 끼임 해소, 천장 제한
    if (!this.onGround && !(this.apexY <= this.y)) this.apexY = this.y;   // [hook:feel] 공중 최고점
    if (this.landed) {
      this.landT = 0.12;
      this.landSlam = !!(this.move && (this.move.groundPound || this.move.id?.endsWith('Down') || this.move.anim === 'plunge' || this.move.anim === 'dive_kick'));   // [hook:feel] 내려찍기 착지는 무거운 착지 연출 없음
      world.fx.burst('dust', this.cx, this.bottom, 6, { angle: -Math.PI / 2, spread: 1.4, speed: 80 });
      audio.sfx('land', { vol: 0.4 });
      if (this.move?.groundPound) { this.groundPound(world, this.move.groundPound); this.poundT = this.t; }
      if (this.move && (this.move.id?.endsWith('Down') || this.move.anim === 'plunge' || this.move.anim === 'dive_kick')) { this.endMove(); }
      if (!this.mount?.riding) onLand?.(this, world, vyBefore, Math.max(0, this.y - (this.apexY ?? this.y)));   // [hook:feel] [hook:cmp] 탑승 중엔 탈것이 처리
      if (!this.mount?.riding && this.perks?.onLand) firePerks(this.perks.onLand, this, world, Math.max(0, this.y - (this.apexY ?? this.y)));
    }
    if (this.onGround) this.apexY = this.y;   // [hook:feel]
    this.dropThrough = false;
    // 가시
    if (touchesType(this, world.map, T.SPIKE, 6) && !this.invuln) {
      if (!(this.mount?.riding && this.mount.hazard('spike', this, world))) {   // [hook:cmp]
        this.takeHit(Math.ceil(this.stats.hp * 0.12), { team: 'enemy', dir: -this.facing, kb: [200, -520], flat: 1 }, world, {});
      }
    }
    // 액체
    const inLiquid = touchesType(this, world.map, T.LIQUID, 10);
    if (inLiquid) {
      const liq = world.liquid ?? world.stage.liquid ?? 'water';   // [hook:gimmick] 방마다 다른 액체 (room.liquid)
      if (!this.inLiquid) { world.fx.burst('water', this.cx, this.bottom - 10, 12); audio.sfx('splash'); }
      if (liq === 'deep') {   // [hook:gimmick] 깊은 물: 수영은 gimmicks.js 가 처리 (물 감속 없음)
        if (this.mount?.riding) this.mount.hazard('deep', this, world);   // [hook:cmp] 탈것은 깊은 물에서 하차
      } else if (liq === 'lava' || liq === 'poison' || liq === 'blood') {
        if (!this.invuln && !(this.mount?.riding && this.mount.hazard(liq, this, world))) this.takeHit(Math.ceil(this.stats.hp * 0.1), { team: 'enemy', dir: -this.facing, kb: [0, -720], flat: 1, element: liq === 'lava' ? 'fire' : null }, world, {});   // [hook:cmp]
      } else if (!(this.mount?.riding && this.mount.hazard(liq, this, world))) {   // [hook:cmp] 헤엄치는 탈것은 스스로 처리
        this.vx *= 0.9; if (this.vy > 180) this.vy = 180;
      }
    }
    this.inLiquid = inLiquid;
    world.gimmick?.postPhysics?.(this, dt); squashSpring?.(this, dt);   // [hook:gimmick] [hook:feel]
    // 낙사 복귀 지점: 양발 바깥쪽까지 단단한 땅을 딛고 선 마지막 위치 (발판·가장자리·가시·액체 제외)
    if (this.onGround && !this.platform && !inLiquid && !this.dead) {
      const m = world.map, gy = Math.floor((this.bottom + 2) / TILE);
      if (isSolidType(m.typeAt(Math.floor((this.x - 10) / TILE), gy)) && isSolidType(m.typeAt(Math.floor((this.x + this.w + 10) / TILE), gy)) && !touchesType(this, m, T.SPIKE, 0)) {
        const s = (this.safeSpot ??= {});
        s.roomId = world.roomId; s.x = this.x; s.y = this.y;
      }
    }
    // 낙사
    if (this.y > world.map.pxH + 60) world.onPlayerFell(this);
  }

  startDash(ax, world) {
    this.lastDashT = this.t;
    if (this.t - (this.ghostT ?? -99) >= GHOST.t + GHOST.rest) this.ghostT = this.t;   // [FIX4] 팬텀 스나이퍼의 2배 (combat.js)
    this.dashLink = !!this.move && this.chainKind === 'ground' && this.comboByDash && this.comboNext > 1;   // [FIX4]
    if (ax) this.facing = ax;
    this.dashX0 = this.cx; this.dashDir = this.facing; this.dashSeen = this.t;   // [FIX4] turnBack()
    const type = this.ch.move.dash;
    this.dashT = this.dashDur = type === 'blink' ? 0.14 : type === 'mist' ? 0.24 : 0.2;
    this.dashSpeed = (this.ch.move.dashSpeed ?? 650) * (type === 'blink' ? 1.3 : 1) * (this.buffs.haste ? 1.2 : 1);
    if (this.perks?.dashMul) this.dashSpeed *= perkMul(this.perks.dashMul, this);
    this.dashAir = !this.onGround;
    if (this.dashAir) this.airDashUsed = true;
    this.dashCool = 0.34;
    this.dashInvuln = type !== 'dash' || true;
    if (this.move) this.endMove();   // [MOVE] 회수를 끊고 나간다
    this.vx = this.facing * this.dashVel(); if (this.dashAir) this.vy = 0;   // [MOVE] 누른 틱에 바로
    audio.sfx(type === 'mist' ? 'mist' : 'dash', { vol: 0.6 });
    world.fx.burst('dust', this.cx, this.bottom, 8, { angle: this.facing > 0 ? Math.PI : 0, spread: 0.6, speed: 160 });
    if (type === 'mist') world.fx.burst('dark', this.cx, this.cy, 12, { speed: 100, color: '#8a0a1e' });
    if (type === 'blink') { world.fx.burst('holy', this.cx, this.cy, 12, { speed: 120 }); }
    dashFx?.(this, world, 'start');   // [hook:feel]
    if (this.perks?.onDash) firePerks(this.perks.onDash, this, world);
  }

  /** 대시의 지금 속도: 처음이 가장 빠르고 끝으로 갈수록 준다 (DASH.k0 → k1) */
  dashVel() { return this.dashSpeed * (DASH.k1 + (DASH.k0 - DASH.k1) * clamp(this.dashT / this.dashDur, 0, 1)); }
  /** 대시 끝: 속도를 절반으로. 가던 쪽을 누르고 있으면 달리기 속도까지만 (끊기지 않고 달리기·질주로 이어진다) */
  endDashVel(ax) {
    const v = Math.abs(this.vx), keep = ax === this.facing ? Math.min(v, this.ch.move.speed * this.speedMul) : 0;
    this.vx = this.facing * Math.max(v * DASH.exit, keep);
  }

  handleJump(dt, world, { down, ax, wallJump = this.ch.move.wallJump }) {
    if (this.mount?.riding && this.mount.handleJump(world, this, dt)) return;   // [hook:cmp] 탈것 점프·비행·활공
    if (world.gimmick?.onJumpInput?.(this)) return;   // [hook:gimmick] 깊은 물: 헤엄치기
    const onGround = this.onGround;
    if (this.wants(world, 'jump')) {   // [hook:feel] 히트스톱 보정 · [MOVE] 동작 중에 누른 것도 지킨다
      if (onGround && down && this.onOneWay(world)) {
        this.cutForJump(dt);
        this.dropThrough = true; this.y += 2; this.took('jump');
      } else if (onGround || this.coyote > 0) {
        this.cutForJump(dt);
        if (!chaseJump?.(this, world)) this.doJump(world, false);   // [hook:feel] 띄우기 적중 0.35초 안이면 추격 점프 '추격!'
        this.took('jump');
      } else if (this.wallSlide || (wallJump && this.hitWallDir && !onGround)) {   // [hook:cmp] moveProfile().wallJump
        const dir = -(this.wallSlide || this.hitWallDir);
        this.cutForJump(dt);
        this.vx = dir * 420 * PACE.k; this.facing = dir;
        this.vy = -this.jumpVel() * 0.92; this.jumpCut = true;
        this.airJumpsLeft = Math.max(this.airJumpsLeft, 1);
        audio.sfx('jump'); this.took('jump');
        world.fx.burst('dust', this.cx - dir * 14, this.cy, 8, { speed: 90 });
        onJump?.(this, world, 'wall');   // [hook:feel] air: false | true | 'wall'
        if (this.perks?.onJump) firePerks(this.perks.onJump, this, world, 'wall');
      } else if (this.airJumpsLeft > 0) {
        this.airJumpsLeft--;
        this.cutForJump(dt);
        this.doJump(world, true); this.took('jump');
      }
    }
    // 가변 점프
    if (!input.down('jump') && this.vy < 0 && !this.jumpCut && !this.move?.vy) {
      this.vy *= 0.5; this.jumpCut = true;
    }
  }
  /** [MOVE] 점프가 끊는 것: 판정이 끝난 휘두르기의 회수, 공중 대시 (대시가 세로 속도를 0 으로 눌러 점프를 삼키지 않게) */
  cutForJump(dt) {
    if (this.recovered(dt)) this.endMove();
    if (this.dashT > 0 && this.dashAir) { this.dashT = 0; this.vx = this.facing * Math.min(Math.abs(this.vx), this.ch.move.speed * this.speedMul); }
  }
  jumpVel() { return this.ch.move.jump * (1 + (this.stats.jumpPow ?? 0) / 100); }
  doJump(world, air) {
    this.vy = -this.jumpVel() * (air ? 0.9 : 1);
    this.coyote = 0; this.jumpCut = false;
    this.onGround = false;
    this.flipT = air ? 0.35 : 0;
    if (air) {
      audio.sfx('double_jump');
      world.fx.ring(this.cx, this.bottom, { color: '#c8e0ff', r0: 6, r1: 40, life: 0.25, width: 3 });
      world.fx.burst('magic', this.cx, this.bottom, 6, { color: '#c8e0ff', speed: 90 });
    } else {
      audio.sfx('jump');
      world.fx.burst('dust', this.cx, this.bottom, 5, { angle: -Math.PI / 2, spread: 1.2, speed: 70 });
    }
    onJump?.(this, world, air);   // [hook:feel]
    if (this.perks?.onJump) firePerks(this.perks.onJump, this, world, air);
  }
  onOneWay(world) {
    const map = world.map;
    const ty = Math.floor((this.bottom + 2) / 48);
    const l = Math.floor(this.x / 48), r = Math.floor((this.x + this.w - 1) / 48);
    for (let tx = l; tx <= r; tx++) { const t = map.typeAt(tx, ty); if (t !== T.ONEWAY && t !== T.EMPTY) return false; }
    return true;
  }

  // ── 공격 ──
  handleAttackInput(dt, world, { ax, up, down }) {
    // 필살기 · 각성기 (길게 누르기 판정은 awaken.js)
    if (handleUltInput(this, world)) return;   // [hook:awaken]
    // 스킬
    for (const [k, i] of [['skill1', 0], ['skill2', 1]]) {
      if (input.pressed(k)) this.trySkill(world, this.hero.slots?.[this.skillPage * 2 + i]);
    }
    if (input.pressed('swap')) {
      // [playb] P04 첫 쪽인데 2쪽(3·4번 칸)이 비어 있으면 넘기지 않고 이유 한 줄 (터치 넘김 버튼은 자물쇠로 그린다)
      const sl = this.hero.slots ?? [];
      if (this.skillPage === 0 && !sl[2] && !sl[3]) { this.game?.toast?.('2쪽에 장착한 스킬이 없습니다 — 메뉴 › 스킬', '#9d8f80', 1.6); audio.sfx('menu_cancel', { vol: 0.3 }); }
      else { this.skillPage = 1 - this.skillPage; audio.sfx('menu_move'); }
    }
    // 보조무기
    if (input.pressed('sub')) this.useSub(world);
    // 모아베기
    if (input.down('attack')) this.holdT += dt; else {
      if (this.charging >= 0.55 && !this.move) { this.startMove(world, this.moveSet.charge, 'charge'); this.charging = 0; this.holdT = 0; return; }
      this.holdT = 0; this.charging = 0;
    }
    if (this.holdT > 0.28 && !this.move) {
      const before = this.charging;
      this.charging += dt;
      if (before < 0.55 && this.charging >= 0.55) { audio.sfx('charge_ready'); world.fx.ring(this.cx, this.cy, { color: '#fff', r0: 50, r1: 8, life: 0.25 }); }
      if (Math.random() < 0.5) world.fx.emit('magic', this.cx + rand(-30, 30), this.cy + rand(-30, 30), { speed: 40, color: this.charging >= 0.55 ? '#fff2b0' : '#8ac8ff' });
    }
    if (!this.wants(world, 'attack')) return;   // [hook:feel] 히트스톱 보정 · [MOVE] 동작 중에 누른 것도 지킨다
    if (this.canAttack() && this.canJump() && !this.mount?.riding && this.newer(world, 'jump', 'attack')) { input.consume('attack'); return; }   // [MOVE] 나중에 누른 점프가 이긴다
    // 비전서 커맨드 기술 — f/b 는 커맨드 첫 방향을 넣던 순간의 방향 기준 (MASTER_PLAN §1.21)
    // faceFn: 새 input.command(seq, facingAt, within) → {ok, facing} 에는 함수로, 구 버전(숫자 facing) 에는 valueOf 로 현재 방향을 준다
    const faceFn = (this._faceFn ??= Object.assign((t) => this.facingAt(t), { valueOf: () => this.facing }));   // [hook:plat]
    const pick = this.pickTechnique(faceFn);
    if (pick) {
      const { tech, r } = pick;
      input.consume('attack');
      const f0 = this.facing;
      if (r.facing === 1 || r.facing === -1) this.facing = r.facing;   // [hook:plat] 커맨드를 시작한 쪽으로 돌아서서 시전
      if (castTechnique(this, world, tech)) { if (this.facing !== f0) this.faceHoldT = 0.2; return; }   // [hook:plat] 같은 스텝의 이동 처리가 (아직 뒤로 누른) 방향으로 되돌리지 않게
      this.facing = f0;
    }
    if (this.mount?.riding && down && this.mount.trySpecial(world, this)) { input.consume('attack'); return; }   // [hook:cmp] 탑승 특수기 (↓+공격)
    const ms = this.moveSet;
    if (this.move) {
      // 콤보 연결
      const t = this.moveT * this.atkSpeedMul;
      if (t >= (this.move.cancel ?? this.move.dur) && this.chainKind && ms[this.chainKind]?.[this.chain + 1] && !this.move.finisher) {
        this.took('attack');
        this.chain++;
        if (ax && ax !== this.facing && !(this.faceHoldT > 0) && !this.mount?.riding) this.facing = ax;   // [MOVE] 반대쪽을 누르고 있으면 돌아서며 잇는다
        else if (!ax) this.turnBack(world, ms[this.chainKind][this.chain]);   // [FIX4]
        this.startMove(world, ms[this.chainKind][this.chain], this.chainKind);
      }
      return;
    }
    // 급강하 포고(아래로 vy 를 주는 ↓ 기술 — 창)로 튀어 오르는 동안(꼭짓점 전)은 다시 내리꽂지 않는다: 입력은 버퍼에 남는다.
    // 막지 않으면 포고(위로 600) 바로 다음 프레임의 급강하(아래로 980)가 되돌려 같은 적을 초당 십수 번 찌른다 (보스 위 무한 포고)
    if (!this.onGround && down && ms.down?.pogo && ms.down.vy > 0 && this.vy < 0 && this.t - (this.pogoT ?? -9) < 0.6 && !this.dashAtkReady() && !this.mount?.riding) return;
    // 착지 충격파 내려찍기(대검·지팡이·창)도 착지 뒤 POUND_REDIVE 초 안에는 다시 내리꽂지 않는다 (입력은 버퍼에 남는다). 막지 않으면 제자리 점프 →
    // ↓+공격이 초당 10번 넘게 충격파를 내 보스에게 지상 콤보의 5~8배 피해 (POLISH-1 측정). 한 번 내리꽂기의 피해·연출·착지 뒤 행동은 그대로
    if (!this.onGround && down && ms.down?.groundPound && this.t - (this.poundT ?? -9) < POUND_REDIVE && !this.dashAtkReady() && !this.mount?.riding) return;
    this.took('attack');
    // [FIX4] 대시 중에 누른 공격: 누른 방향 쪽으로, 방향이 없으면 앞이 비었을 때 방금 지나친 적 쪽으로
    if (ax && this.dashT > 0 && !(this.faceHoldT > 0) && !this.mount?.riding) this.facing = ax;
    else if (!ax) this.turnBack(world, this.dashAtkReady() ? ms.dash : !this.onGround ? (down && ms.down) || (up && ms.up) || ms.air[0] : ms.ground[0]);
    if (this.dashAtkReady()) { this.dashT = 0; this.startMove(world, ms.dash.mvRe && this.t - this.dashAtkT < DASH_ATK.fresh ? { ...ms.dash, mv: ms.dash.mvRe, again: true } : ms.dash, 'dash'); return; }   // [hook:feel] [hook:cmp] 질주 공격 = 대시 공격 (땅 위에서만: 질주 점프 중엔 공중 공격·내려찍기)
    // [FIX4] 방금 대시 공격을 했다: 대시를 끊고 콤보의 다음 타로 (공중이면 아래 공중 공격의 다음 타)
    const follow = !this.mount?.riding && (this.dashT > 0 || this.sprintAtk());
    if (follow) { this.dashT = 0; this.vx = this.facing * Math.min(Math.abs(this.vx), this.ch.move.speed * this.speedMul); }
    if (!this.onGround) {
      if (down && ms.down && !this.mount?.riding) { this.startMove(world, ms.down, 'down'); return; }   // [hook:cmp]
      if (up && ms.up && !this.usedAirUp) { this.usedAirUp = true; this.startMove(world, ms.up, 'up'); return; }
      const idx = this.lastAirChain !== undefined && this.t - this.lastAirT < 0.5 ? Math.min(this.lastAirChain + 1, ms.air.length - 1) : 0;
      this.chain = idx; this.startMove(world, ms.air[idx], 'air'); return;
    }
    this.usedAirUp = false;
    if (follow && this.comboNext > 0 && this.t <= this.comboTill && ms.ground[this.comboNext]) {
      if (ax && ax !== this.facing && !(this.faceHoldT > 0)) this.facing = ax;
      this.chain = this.comboNext; this.startMove(world, ms.ground[this.chain], 'ground'); return;
    }
    if (up && ms.up) { this.startMove(world, ms.up, 'up'); return; }
    if (down && ms.crouch && !this.mount?.riding) { this.startMove(world, ms.crouch, 'crouch'); return; }   // [hook:cmp]
    this.chain = 0;
    this.startMove(world, ms.ground[0], 'ground');
  }

  /**
   * 비전서 커맨드 기술 고르기 (MASTER_PLAN §1.21, R1-REQ-347/360). 배운 기술을 모두 입력 이력에 대 보고
   * ① 방향 수가 가장 많은 커맨드 ② 같으면 첫 방향이 가장 최근인 (가장 촘촘한) 매치 ③ 그래도 같으면 먼저 배운 기술.
   * (예전엔 배운 순서대로 처음 맞는 기술이 이겨서, 긴 커맨드의 부분열인 짧은 기술이 긴 기술을 가렸다: d13→백보신권, d19→천뢰…)
   * input.command 는 성공하면 이력을 비우므로 후보마다 이력을 되돌려 놓고 판정하고, 고른 기술이 있을 때만 이력을 비운다.
   * 터치 기술 메뉴(input.queueCommand)로 고른 기술은 그대로 우선한다. → { tech, r } | null
   */
  pickTechnique(faceFn) {
    const docs = this.state.progress?.docs;
    if (!docs?.length) return null;
    const lateSprint = this.sprinting && input.time - (this.fm?.sprintAt ?? -9) > SPRINT.cmdWindow;
    const techs = [];
    for (const d of docs) {
      const tech = DOCS[d]?.tech;
      if (!tech?.cmd) continue;
      if (lateSprint && tech.cmd[0] === 'f' && tech.cmd[1] === 'f') continue;   // [hook:feel] →→ 뒤 0.25초가 지나면 질주 공격이 먼저 (MASTER_PLAN §1.4)
      techs.push(tech);
    }
    if (!techs.length) return null;
    const tryCmd = (tech) => {
      const r = input.command(tech.cmd, faceFn, tech.window ?? 0.6);   // [hook:plat]
      return r === true || r?.ok ? r : null;   // [hook:plat]
    };
    const q = input._queuedCmd;
    if (q && input.time - q.t <= 0.5) {
      const qt = techs.find((t) => t.cmd.join(',') === q.key);
      const r = qt && tryCmd(qt);
      if (r) return { tech: qt, r };
    }
    const hist = Array.isArray(input.history) ? input.history : null;
    const saved = hist ? hist.slice() : null;
    const restore = () => { if (saved && hist.length !== saved.length) { hist.length = 0; for (const e of saved) hist.push(e); } };
    const touchWin = input.mode === 'touch' ? 0.8 : 0;   // input.js CMD_TOUCH_WINDOW
    let best = null;
    for (let i = 0; i < techs.length; i++) {
      const tech = techs[i];
      restore();
      const r = tryCmd(tech);
      if (!r) continue;
      const dirs = tech.cmd.reduce((n, s) => n + (String(s).startsWith('btn:') ? 0 : 1), 0);
      restore();
      const F = r.facing === -1 ? -1 : 1;
      const m = typeof input._match === 'function' ? input._match(tech.cmd, F, Math.max(tech.window ?? 0.6, touchWin)) : null;
      const t0 = m?.t0 ?? -Infinity;
      if (!best || dirs > best.dirs || (dirs === best.dirs && t0 > best.t0)) best = { tech, r, dirs, t0 };
    }
    if (best && hist) hist.length = 0;   // input.command 가 성공했을 때처럼 이력을 비운다 (같은 입력으로 다시 나가지 않게)
    return best ? { tech: best.tech, r: best.r } : null;
  }

  startMove(world, mv, kind) {
    if (!mv) return;
    if (this.mount?.riding) mv = this.mount.adaptMove(mv);   // [hook:cmp] 탑승 중: 돌진·체공·반동 제거, canMove
    else { pivotCommit?.(this); if (this.onGround) this.sprinting = false; }   // [hook:feel] 방향 전환 중이면 새 방향으로 치고, 지상 공격은 질주를 끝낸다
    { const lk = input.axisX === 0 ? this.lockOn(world) : null; if (lk && Math.abs(lk.cx - this.cx) > 12) this.facing = lk.cx > this.cx ? 1 : -1; }   // [auto] 고정 대상 쪽으로 휘두른다 (좌우를 누르고 있으면 그 방향)
    this.moveStall = takeChaseStall?.(this) ?? 0;   // [hook:feel]
    this.move = mv; this.moveT = 0; this.moveHitDone = false; this.moveHits = 0;
    if (kind === 'dash') { this.dashAtkT = this.t; this.chain = 0; this.comboByDash = true; } else if (kind !== 'ground' || this.chain === 0) this.comboByDash = false;   // [FIX4] 대시 공격 = 콤보의 1타: 2타로 이어지고, again 초 동안 다시 나오지 않는다
    this.chainKind = kind === 'ground' || kind === 'air' ? kind : kind === 'dash' ? (this.onGround ? 'ground' : 'air') : null;
    // 대시가 끊은 콤보는 대시 없이 이어 칠 수 있던 동안만 이어진다 (늦으면 여느 때처럼 1타부터). 대시 공격 다음의 2타는 again 초 내내
    if (this.chainKind === 'ground') { this.comboNext = mv.finisher ? 0 : this.chain + 1; this.comboTill = this.t + (kind === 'dash' ? DASH_ATK.again : mv.dur / this.atkSpeedMul); }
    this.lockAt = this.lockSeen = input.time; this.moveAir = !this.onGround && !mv.skill && kind !== 'charge';   // [MOVE]
    if (this.chainKind === 'air') { this.lastAirChain = this.chain; this.lastAirT = this.t; }
    this.hitId++;
    this.curHitId = 'pl' + this.hitId;
    if (mv.lunge) this.vx = this.facing * mv.lunge * (this.onGround ? 1 : 0.6);
    if (mv.vy) { this.vy = mv.vy; this.jumpCut = true; }
    if (mv.vx) this.vx = this.facing * mv.vx * (mv.vy && !this.mount?.riding ? PACE.k : 1);   // [MOVE] 비스듬히 내리꽂는 각도 그대로
    this.aimStep(world, mv, kind);   // [FIX4]
    this.setAnim(mv.anim);
    if (mv.finisher) { world.camera.punchZoom(1.05, 0.2); }
    this.shotsFired = 0;
  }
  endMove() { this.move = null; this.moveT = 0; this.stepFoe = null; }

  /** [FIX4] 대시로 스쳐 지난 적에게 돌아서기 (DASH_TURN). 좌우를 누르지 않은 공격만, 이 기술이 앞에서 닿을 적이 없을 때만 부른다 */
  turnBack(world, mv) {
    if (!mv || this.t - this.dashSeen > DASH_TURN.win || this.facing !== this.dashDir || this.faceHoldT > 0 || this.mount?.riding || this.lockOn(world)) return;
    const f = this.facing, reach = mv.box ? this.boxReach(mv.box) + 10 : DASH_TURN.gun;
    let back = false;
    for (const e of world.enemies()) {
      if (e.invuln || Math.abs(e.cy - this.cy) > (e.h + this.h) / 2 + 20) continue;
      const near = (e.cx - this.cx) * f - e.w / 2, far = near + e.w;   // 앞(+)으로 잰 몸의 가까운 끝·먼 끝
      if (far > 6 && near < reach) return;
      if (far <= 6 && (e.cx - this.dashX0) * f > -DASH_TURN.slack) back = true;
    }
    if (back) this.facing = -f;
  }
  /** 근접 판정의 앞 끝이 발 가운데에서 몇 px 인가 (updateMove 와 같은 셈) */
  boxReach(b) { return b.x + b.w * (b.x >= 0 ? 1 + (this.stats.reach ?? 0) / 100 : 1); }
  /** [FIX4] 지금 기술의 판정이 e 의 몸에 bite 만큼 들어가려면 몇 px 더 가야 하나 (이미 닿으면 0 이하). 높이가 어긋나면 null */
  stepNeed(e, mv) {
    const hb = e.hurtbox ? e.hurtbox() : e, y = this.bottom + mv.box.y;
    if (y >= hb.y + hb.h || y + mv.box.h <= hb.y) return null;
    return (this.facing > 0 ? hb.x - this.cx : this.cx - hb.x - hb.w) + STEP_IN.bite - this.boxReach(mv.box);
  }
  /** [FIX4] 이번 틱에 맞힌 적 가운데 앞에서 가장 가까운 것 (combat 이 lastImpact.t 를 적는다) */
  noteHitFoe(world) {
    let best = null, bd = 1e9;
    for (const e of world.enemies()) { const d = (e.cx - this.cx) * this.facing; if (e.lastImpact?.t === world.time && d > 0 && d < bd) { bd = d; best = e; } }
    if (best) { this.hitFoe = best; this.hitFoeT = this.t; this.hitFoeD = bd; }
  }
  /** [FIX4] 콤보의 다음 타를 시작할 때: 방금 맞힌 적이 앞에서 조금 모자라게 밀려나 있으면 따라붙는다 */
  aimStep(world, mv, kind) {
    this.stepFoe = null; this.stepOn = false;
    const e = this.hitFoe;
    if (kind !== 'ground' || !mv.box || !e || e.dead || e.dying > 0 || e.hidden || !this.onGround || this.mount?.riding || this.t - this.hitFoeT > STEP_IN.mem) return;
    if ((e.cx - this.cx) * this.facing <= 0 || input.axisX === -this.facing) return;
    if ((e.cx - this.cx) * this.facing < this.hitFoeD + STEP_IN.pushed) return;   // 밀려나지 않은 적(보스·벽 앞)에게는 여느 때의 걸음 그대로
    const need = this.stepNeed(e, mv);
    if (need !== null && need > STEP_IN.gap || !lineOfSight(world.map, this.cx, this.cy, e.cx, e.cy)) return;
    this.stepFoe = e; this.stepLeft = STEP_IN.max;
  }
  /** [FIX4] 따라붙는 걸음 한 틱: 판정이 끝나기 전, 아직 못 맞혔을 때만. 빠르기 = 그 무기의 대시 공격이 내딛는 빠르기 */
  stepIn(dt, world, ax) {
    const e = this.stepFoe, mv = this.move, f = this.facing;
    const need = !mv?.box || this.moveHits > 0 || this.moveT * this.atkSpeedMul > mv.hit[1] || e.dead || ax === -f || !this.onGround ? 0 : this.stepNeed(e, mv);
    const d = Math.min(need ?? 0, this.stepLeft, (this.moveSet.dash?.lunge ?? 400) * dt);
    if (d > 0.5 && d > this.vx * f * dt) {
      // 낭떠러지까지 한 칸은 남긴다 (끝까지 따라붙으면 다음 타의 여느 걸음이 그 너머로 데려갔다)
      const ground = (m) => { const t = world.map.typeAt(Math.floor((f > 0 ? this.x + this.w + d + m : this.x - d - m) / TILE), Math.floor((this.bottom + 2) / TILE)); return isSolidType(t) || t === T.ONEWAY; };
      if (ground(6) && ground(TILE)) { this.vx = f * d / dt; this.stepLeft -= d; this.stepOn = true; return; }
      this.stepFoe = null;
    }
    if (this.stepOn) { this.vx = f * clamp(this.vx * f, 0, 60); this.stepOn = false; }   // 다 왔으면 미끄러지지 않고 선다
    if (this.stepLeft <= 0.5 || this.moveHits > 0) this.stepFoe = null;
  }

  updateMove(dt, world) {
    const mv = this.move;
    if (!mv) return;
    const spd = this.atkSpeedMul;
    this.moveT += dt;
    const t = this.moveT * spd;
    const [h0, h1] = mv.hit;
    // 휘두르는 소리/궤적 (판정 시작 시 1회)
    if (t >= h0 && !this.moveHitDone) {
      this.moveHitDone = true;
      audio.sfx(mv.sfx ?? 'slash', { pitch: rand(0.95, 1.05) });
      this.spawnMoveFx(world, mv);
      if (mv.proj) this.fireMoveProjectiles(world, mv);
      if (mv.recoil) this.vx = -this.facing * mv.recoil;
      if (mv.recoilY) this.vy = mv.recoilY;
      if (mv.pillar) this.spawnPillar(world, mv);
      if (mv.nova) this.spawnNova(world, mv);
      if (this.buffs.gunmode) this.gunmodeShot(world);
      this.classOnSwing(world, mv);
    }
    // 연사 (dash shot 등)
    if (mv.multiShot && t >= h0 && t <= h1 && mv.proj) {
      const every = (h1 - h0) / mv.multiShot;
      const want = Math.min(mv.multiShot, Math.floor((t - h0) / every) + 1);
      while (this.shotsFired < want) { this.fireMoveProjectiles(world, mv); }
    }
    // 근접 판정
    if (mv.box && t >= h0 && t <= h1) {
      const reach = 1 + (this.stats.reach ?? 0) / 100;
      const b = mv.box;
      const riding = !!this.mount?.riding, L = riding ? this.mount.riderLift() : ZERO;   // [hook:cmp] 안장 높이만큼 판정 이동
      const w = b.w * (b.x >= 0 ? reach : 1) * (riding ? 1.15 : 1), x = b.x;   // [hook:cmp] 탑승 사거리 +15%
      const rect = this.relRect(x + L.dx, b.y + L.dy, w, b.h);   // [hook:cmp]
      const atk = this.makeAttack(mv);
      if (mv.rehit) atk.hitId = this.curHitId + ':' + Math.floor((t - h0) / mv.rehit);
      const n = playerStrike(world, rect, atk);
      if (n > 0) {
        this.moveHits += n;
        if (this.chainKind === 'ground') this.noteHitFoe(world);   // [FIX4]
        if (mv.pogo) { this.vy = -mv.pogo; this.airJumpsLeft = Math.max(this.airJumpsLeft, 1); this.airDashUsed = false; if (mv.vy > 0) this.pogoT = this.t; if (!mv.rehit) this.endMove(); return; }
      }
      if (world.game.debug) world.debugRects.push(rect);
    }
    // [MOVE] 공중에서 휘두른 채 내려앉으면 판정이 끝난 동작은 거기서 끝난다 (착지가 공격·달리기를 막지 않게)
    if (t >= mv.dur || (this.moveAir && this.onGround && t > h1 && !this.mount?.riding)) this.endMove();
  }

  makeAttack(mv, extra = {}) {
    const el = mv.element ?? this.stats.element ?? (this.buffs.whipup ? 'fire' : null);
    return {
      owner: this, team: 'player', stats: this.stats, mv: mv.mv ?? 1, type: mv.type ?? 'phys', element: el,
      dir: this.facing, kb: mv.kb ?? [160, -60], hitstop: mv.hitstop ?? 0.05, shake: mv.shake ?? 2,
      hitId: this.curHitId, launch: !!mv.launch, stun: mv.stun, mult: this.dmgMul, tags: ['melee'], crit: 0,
      moveId: mv.id,   // [hook:feel] 타격감 판정 (impact.js)
      ...extra,
    };
  }

  fireMoveProjectiles(world, mv) {
    const P = mv.proj;
    this.shotsFired++;
    const n = P.count ?? 1;
    let base = P.angle !== undefined ? (this.facing > 0 ? P.angle : Math.PI - P.angle) : (this.facing > 0 ? 0 : Math.PI);
    const L = this.mount?.riding ? this.mount.riderLift() : ZERO;   // [hook:cmp]
    const ox = this.cx + this.facing * ((P.offX ?? 30) + L.dx), oy = this.bottom + (P.offY ?? -60) + L.dy;   // [hook:cmp]
    const lk = P.angle === undefined ? this.lockOn(world) : null;   // [auto] 곧게 나가는 탄은 고정 대상 쪽으로 ±35° 까지 기운다
    if (lk && (lk.cx - ox) * this.facing > 20) {
      const a = Math.atan2(lk.cy - oy, Math.abs(lk.cx - ox)), k = Math.max(-0.61, Math.min(0.61, a));
      base = this.facing > 0 ? k : Math.PI - k;
    }
    const bx = P.angle === undefined && !this.mount?.riding ? this.pointBlank(world, ox, oy, P) : ox;   // [FIX4]
    for (let i = 0; i < n; i++) {
      const a = base + (i - (n - 1) / 2) * (P.spread ?? 0) + (n > 1 ? rand(-0.03, 0.03) : 0);
      world.spawnProjectile({
        x: Math.abs(i - (n - 1) / 2) > 1 ? ox : bx, y: oy, vx: Math.cos(a) * P.speed, vy: Math.sin(a) * P.speed, w: P.w ?? 14, h: P.h ?? 8,
        render: P.render ?? 'bullet', color: P.color ?? '#fff0b0', life: P.life ?? 0.6, pierce: P.pierce ?? 1, scale: P.scale ?? 1,
        behavior: P.homing ? 'homing' : P.behavior ?? 'straight', speed: P.speed, homingTurn: 5, trail: P.trail ?? null,
        owner: this, light: P.render === 'bullet' ? null : { r: 70, color: P.color ?? '#fff', i: 0.7 },
        attack: this.makeAttack(mv, { mv: (P.mv ?? mv.mv ?? 1), tags: ['projectile'], hitId: undefined }),
      });
    }
    if (mv.fx === 'shot') {
      world.fx.flash(ox, oy, { color: '#ffd070', size: 46, life: 0.08 });
      world.fx.burst('spark', ox, oy, 4, { angle: base, spread: 0.4, color: '#ffe0a0' });
      world.fx.burst('smoke', ox, oy, 2, { speed: 30 });
      world.lighting.add(ox, oy, 120, '#ffc060', 1);
      this.muzzleT = 0.06;
      world.camera.shake(1.5, 0.05);
    }
  }

  /** [FIX4] 몸이 닿을 만큼 붙은 적은 총구(offX)보다 안쪽에 있어 탄이 그 너머에서 생겨 빗나갔다 → 그런 적이 있으면 첫 틱에 그 몸을 지나도록 뒤에서 쏜다.
   *  산탄(gn4)은 가운데 세 알만: 바깥 두 알은 몸 옆으로 퍼져 나간다 → 붙어서 쏜 피해가 보통 거리(다섯 알 가운데 셋쯤 맞는다)와 같다 */
  pointBlank(world, ox, oy, P) {
    const f = this.facing, step = P.speed / 60, hw = (P.w ?? 14) / 2, hh = (P.h ?? 8) / 2;
    let x = ox;
    for (const e of world.hittables()) {
      if (e.invuln || e.hitParts) continue;
      const hb = e.hurtbox ? e.hurtbox() : e;
      if (oy + hh <= hb.y || oy - hh >= hb.y + hb.h) continue;
      const near = f > 0 ? hb.x : hb.x + hb.w, far = f > 0 ? hb.x + hb.w : hb.x;
      if ((far - this.cx) * f <= 0 || (ox + f * (step - hw) - far) * f < 0) continue;   // 등 뒤이거나, 총구에서 쏴도 닿는다
      const c = (near - this.cx) * f > 0 ? near : this.cx, s = c - f * step;
      if ((s - x) * f < 0) x = s;
    }
    return x;
  }

  spawnMoveFx(world, mv) {
    const fx = world.fx;
    if (mv.slash) {
      const s = mv.slash;
      const reach = 1 + (this.stats.reach ?? 0) / 100;
      const ang = this.facing > 0 ? s.angle ?? 0 : Math.PI - (s.angle ?? 0);
      const col = s.color ?? (this.stats.element ? { fire: '#ffb070', ice: '#c0f0ff', holy: '#fff2b0', dark: '#d0a0ff', thunder: '#d0ecff' }[this.stats.element] : '#e8f0ff');
      const L = this.mount?.riding ? this.mount.riderLift() : ZERO;   // [hook:cmp]
      fx.slash(this.cx + this.facing * (10 + L.dx), this.bottom - 58 + L.dy, ang, { radius: s.r * reach, arc: s.arc, width: s.width, color: col, life: mv.finisher ? 0.2 : 0.13 });   // [hook:cmp]
    }
    if (mv.fx === 'heavy') { world.camera.shake(2, 0.1); }
  }

  spawnPillar(world, mv) {
    const x = this.cx + this.facing * 45;
    world.add(new Hitbox({ x: x - 35, y: this.bottom - 260, w: 70, h: 260, life: 0.36, attack: this.makeAttack(mv, { rehit: mv.rehit ?? 0.1, hitId: this.curHitId }),
      light: { r: 160, color: '#fff2b0', i: 1 },
      render(ctx, hb, w) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const k = Math.min(1, hb.t * 8) * Math.min(1, hb.life * 6);
        const g = ctx.createLinearGradient(hb.x, 0, hb.x + hb.w, 0);
        g.addColorStop(0, 'rgba(255,240,180,0)'); g.addColorStop(0.5, `rgba(255,250,220,${0.85 * k})`); g.addColorStop(1, 'rgba(255,240,180,0)');
        ctx.fillStyle = g; ctx.fillRect(hb.x, hb.y, hb.w, hb.h);
        ctx.restore();
      } }));
    world.fx.burst('holy', x, this.bottom - 20, 20, { angle: -Math.PI / 2, spread: 0.3, speed: 420 });
  }
  spawnNova(world, mv) {
    world.fx.ring(this.cx, this.cy, { color: '#fff2b0', r0: 20, r1: 180, life: 0.5, width: 10 });
    world.fx.burst('holy', this.cx, this.cy, 40, { speed: 380 });
    world.game.flash('#fff8e0', 0.35, 4);
  }
  groundPound(world, r) {
    const pk = SKILL_IMPL.__onPound?.(this, world, r, this.move) ?? null;   // 직업 특성: 충격파 반경·속성 (이졸데 용기사 계열; skills.js)
    const fall = Math.max(0, this.y - (this.apexY ?? this.y)); const pk2 = this.perks?.onPound ? perkPound(this.perks.onPound, this, world, pk?.r > 0 ? pk.r : r, fall, pk) : pk;
    if (pk2?.r > 0) r = pk2.r;
    const k = Math.min(1, r / 110);   // 작은 충격파(창의 급강하 찌르기 72)는 파편·흔들림·소리를 줄인다 — 대검·지팡이(110 이상)는 그대로
    world.fx.ring(this.cx, this.bottom, { color: pk2?.color ?? '#ffd8a0', r0: 10, r1: r * 1.6, life: 0.35, width: 8 * k });
    world.fx.burst('shard', this.cx, this.bottom - 4, Math.round(16 * k), { angle: -Math.PI / 2, spread: 1.2, speed: 360, color: '#8a7a6a' });
    world.fx.burst('dust', this.cx, this.bottom, Math.round(14 * k), { speed: 200 });
    world.camera.shake(10 * k, 0.3);
    audio.sfx('explode', { vol: 0.7 * k });
    playerStrike(world, { x: this.cx - r, y: this.bottom - 60, w: r * 2, h: 64 }, this.makeAttack(this.move || { mv: 1.5 }, { mv: (this.move?.mv ?? 1.5) * 0.8, hitId: this.curHitId + 'gp', kb: [340, -520], launch: true, ...(pk2?.element ? { element: pk2.element } : {}) }));
  }
  gunmodeShot(world) {
    for (const dy of [-8, 8]) {
      world.spawnProjectile({ x: this.cx + this.facing * 30, y: this.cy - 10 + dy, vx: this.facing * 1600, vy: dy * 6, w: 16, h: 8, render: 'bullet', life: 0.5, owner: this,
        attack: this.makeAttack({ mv: 0.5 }, { tags: ['projectile'], hitId: undefined }) });
    }
    audio.sfx('gun', { vol: 0.5, pitch: 1.2 });
  }
  /** 직업별 휘두르기 부가 효과 (간단 구현; 스킬 담당이 확장) */
  classOnSwing(world, mv) {
    const c = this.hero.classId;
    if ((c === 'azel_dawnbringer' || c === 'bran_crusader') && mv.finisher) {
      world.spawnProjectile({ x: this.cx + this.facing * 40, y: this.bottom - 60, vx: this.facing * 900, vy: 0, w: 50, h: 80, render: 'wave', color: '#fff2b0', life: 0.5, pierce: 99, owner: this,
        attack: this.makeAttack(mv, { mv: 1.2, element: 'holy', tags: ['skill'], hitId: undefined }) });
    }
    SKILL_IMPL.__onSwing?.(this, world, mv);
    if (this.perks?.onSwing) firePerks(this.perks.onSwing, this, world, mv);
  }

  // ── 보조무기 ──
  useSub(world) {
    if (world.rules?.noSub) { if (!this._noSubT || world.time - this._noSubT > 1.5) { this._noSubT = world.time; this.game?.toast?.(`${world.rules?.label ?? '오늘의 도전 규칙'}: 보조 무기를 쓸 수 없다`, '#ffb070', 1.4); } audio.sfx('menu_cancel', { vol: 0.4 }); return; }   // [hook:plat] docs/specs/online.md §2.5
    const id = this.run.sub;
    const sw = SUBWEAPONS[id];
    // [playb] P04 조용한 누름 없음: 보조 무기가 없거나 하트가 모자라면 이유 한 줄 (1.5초에 한 번)
    const why = (msg) => { if (!this._subWhyT || world.time - this._subWhyT > 1.5) { this._subWhyT = world.time; this.game?.toast?.(msg, '#c8b8a0', 1.4); } };
    if (!sw) { why('보조 무기가 없다 — 촛대를 부수면 얻을 수 있다'); audio.sfx('menu_cancel', { vol: 0.3 }); return; }
    if (this.subCool > 0) return;
    const free = id === 'pistol' && this.hero.charId === 'victor';
    if (!free && this.run.hearts < sw.cost) { why(`하트가 모자라다 (${this.run.hearts ?? 0}/${sw.cost})`); audio.sfx('menu_cancel', { vol: 0.4 }); return; }
    if (!free) this.run.hearts -= sw.cost;
    this.subCool = sw.cd / this.atkSpeedMul;
    const n = this.buffs.triple ? 3 : this.buffs.double ? 2 : 1;
    sw.fire(this, world, n);
    this.setAnim('throw');
    this.throwT = 0.2;
  }

  // ── 스킬 ──
  trySkill(world, skillId) {
    if (!skillId) { this.game.toast('스킬 슬롯이 비어 있습니다 — 메뉴 > 스킬에서 장착', '#9d8f80', 1.6); return; }
    const sk = SKILLS[skillId];
    const lv = this.hero.skills?.[skillId] ?? 0;
    if (!sk || !lv) return;
    if (sk.reqAsc && this.hero.asc !== sk.reqAsc) { this.game.toast('비전 직업일 때만 쓸 수 있다', '#c8a0ff', 1.4); return; }
    if ((this.skillCd[skillId] ?? 0) > 0) { audio.sfx('menu_cancel', { vol: 0.3 }); return; }
    const cost = sk.cost ?? 10;
    if (this.mp < cost) { this.game.toast('MP가 부족하다', '#5aa8ff', 1); audio.sfx('menu_cancel', { vol: 0.3 }); return; }
    if (castSkill(this, world, skillId, lv)) {
      this.mp -= cost;
      this.skillCd[skillId] = sk.cd ?? 3;
      this.setAnim('cast');
      this.castT = 0.3;
      if (this.perks?.onSkill) firePerks(this.perks.onSkill, this, world, skillId);
    }
  }

  // ── 피격 ──
  takeHit(dmg, attack, world, info) {
    { const k = spellMul(attack); if (k !== 1) dmg = Math.max(1, Math.round(dmg * k)); }   // [FIX4] 11·12장 보스의 술법 (data/bosses_b.js spell)
    if (this.invuln) return false;
    let armorPk = false; const ph = this.perks?.onHurt ? perkHurt(this.perks.onHurt, this, dmg, attack, world) : null; if (ph === false) return false; if (ph) { dmg = ph.dmg; armorPk = !!ph.armor; }
    // 환영 회피 (카게로우)
    if (this.hero.classId === 'lia_kunoichi' && Math.random() < 0.25) {
      this.iframes = 0.5; world.fx.text(this.cx, this.y - 10, '회피!', { color: '#ffb0c0', size: 18 });
      this.ghostTrail(world, '#ff7a9a');
      if (this.perks?.onDodge) firePerks(this.perks.onDodge, this, world, attack);
      return false;
    }
    const mr = world.companions?.incoming?.(this, dmg, attack) ?? null;   // [hook:cmp] 수호 방벽·탈것이 먼저 받는다
    if (mr?.cancel) return false;   // [hook:cmp]
    if (mr && Number.isFinite(mr.dmg)) dmg = Math.max(0, mr.dmg);   // [hook:cmp] (dmg 가 빠진 응답은 원래 피해 그대로 — HP 가 NaN 이 되지 않게)
    const armored = this.superArmor > 0 || !!(mr?.mounted && mr.noStagger) || armorPk;   // [hook:awaken] [hook:cmp] 슈퍼아머: 경직·넉백 없음 (직업 특성 armor 포함)
    const heavyMounted = !!(mr?.mounted && !mr.noStagger);   // [hook:cmp] 탑승 중 강타: 짧은 경직, 넉백 절반
    this.hp -= dmg;
    if (armored) {
      this.iframes = 0.6;   // [hook:awaken] [hook:cmp]
    } else {
      this.iframes = heavyMounted ? 1.0 : 1.1;
      this.hurtT = heavyMounted ? 0.2 : 0.28; this.lockAt = this.lockSeen = input.time;   // [MOVE] 경직 중에 누른 것은 끝나는 틱에
      this.endMove(); this.dashT = 0; this.charging = 0; this.holdT = 0;
      resetMoveFeel?.(this, world);   // [hook:feel] 경직: 질주·미끄러짐 끝
      const dir = attack.dir || (Math.sign(this.cx - (attack.owner?.cx ?? this.cx)) || -this.facing);
      const kb = attack.kb || [240, -360];
      const km = heavyMounted ? 0.5 : 1;   // [hook:cmp]
      this.vx = dir * Math.max(180, Math.abs(kb[0])) * km;
      this.vy = Math.min(-280, kb[1]) * km;
      this.onGround = false;
    }
    audio.sfx('hurt');
    world.onPlayerHurt(dmg);
    bus.emit('playerHurt', { amount: dmg, attack }); if (this.perks?.afterHurt) firePerks(this.perks.afterHurt, this, dmg, attack, world);
    if (this.hp <= 0) {
      if (this.perks?.onLethal && perkAny(this.perks.onLethal, this, attack, world)) return true;
      // 성녀: 치명상 1회 무효
      if (this.hero.classId === 'sera_saint' && !this.run.saintUsed) {
        this.run.saintUsed = true; this.hp = Math.ceil(this.stats.hp * 0.3); this.iframes = 2;
        world.game.flash('#fff8d0', 0.8); world.game.toast('성녀의 기적 — 죽음을 거부했다!', '#fff2b0');
        return true;
      }
      this.hp = 0; this.die(world, attack);   // [hook:plat] 사망 원인 (core/telemetry.js)
    }
    return true;
  }
  heal(amount, showText = true) {
    if (amount > 0) amount *= this.world?.gimmick?.healMul?.() ?? 1;   // [hook:gimmick] 역병: 회복량 감소
    if (amount > 0 && this.perks?.healMul) amount *= perkMul(this.perks.healMul, this);
    const before = this.hp;
    this.hp = Math.min(this.stats.hp, this.hp + amount);
    const got = Math.round(this.hp - before);
    if (this.perks?.onOverheal && amount - (this.hp - before) > 0.5) firePerks(this.perks.onOverheal, this, amount - (this.hp - before), this.world);
    if (got > 0 && showText) this.world.fx.text(this.cx, this.y - 10, '+' + got, { color: '#7ee07e', size: 20 });
    return got;
  }
  /** cause: 맞은 attack 객체 | 'fall' | 'hazard' | null — 버스 'playerDied' 로 넘긴다 (익명 통계의 사망 원인) */
  die(world, cause = null) {
    this.mount?.dismount(world, this, 'death');   // [hook:cmp]
    resetMoveFeel?.(this, world);   // [hook:feel]
    this.dead = true; this.deathT = 0;
    this.vx = -this.facing * 200; this.vy = -500;
    audio.sfx('death');
    world.game.flash('#ff0020', 0.5, 2);
    world.camera.shake(8, 0.4);
    world.slowmo = 0.8;
    bus.emit('playerDied', { cause });
  }
  updateDeath(dt, world) {
    this.deathT += dt;
    this.setAnim('death');
    moveBody(this, dt, world.map, world.platforms);
    this.vx *= 0.95;
    if (this.deathT > 2.0 && !this.deathHandled) { this.deathHandled = true; world.onPlayerDeath(); }
  }

  // ── 애니메이션 ──
  setAnim(a) { if (this.anim !== a) { this.anim = a; this.animT = 0; } }
  updateAnim(dt, world, ax) {
    if (this.flipT > 0) this.flipT -= dt;
    if (this.landT > 0) this.landT -= dt;
    if (this.throwT > 0) this.throwT -= dt;
    if (this.castT > 0) this.castT -= dt;
    if (this.muzzleT > 0) this.muzzleT -= dt;
    if (this.mount?.riding) {   // [hook:cmp] 탑승: 탈것 애니메이션 + 기수 자세 (공격·투척·시전 중엔 그 자세 유지)
      this.mount.updateAnim(dt, world, this);   // [hook:cmp]
      if (!this.move && !(this.throwT > 0) && !(this.castT > 0)) this.setAnim(this.mount.riderAnim(this));   // [hook:cmp]
      return;
    }
    // 이동 손맛 우선순위 (FEEL-MOVE): move > throw > cast > dash > air > land_heavy > skid > pivot > crouch > charge > run_start > walk/run/sprint > land > idle
    // 발소리는 걸음 위상(p.gaitPh)의 발 접지 순간에 feel_move.js 가 낸다 (예전 stepT 타이머 블록은 없앴다)
    if (this.move) { this.setAnim(this.move.anim); return; }
    if (this.throwT > 0) { this.setAnim('throw'); return; }
    if (this.castT > 0) { this.setAnim('cast'); return; }
    if (this.dashT > 0) { this.setAnim('dash'); return; }
    if (!this.onGround) {
      if (this.wallSlide) this.setAnim('wall');
      else if (this.flipT > 0) this.setAnim('flip');
      else this.setAnim(this.vy < 0 ? 'jump' : 'fall');
      return;
    }
    const mfx = this.moveFx;   // [hook:feel]
    if (mfx === 'land_heavy' || mfx === 'skid' || mfx === 'pivot') { this.setAnim(mfx); return; }   // [hook:feel]
    if (this.crouch) { this.setAnim('crouch'); return; }
    if (this.charging > 0.1) { this.setAnim('charge'); return; }
    if (mfx === 'run_start') { this.setAnim('run_start'); return; }   // [hook:feel]
    if (Math.abs(this.vx) > 30) { this.setAnim(this.gait === 'sprint' ? 'sprint' : this.gait === 'walk' ? 'walk' : 'run'); return; }   // [hook:feel]
    this.setAnim(this.landT > 0 ? 'land' : 'idle');
  }

  ghostTrail(world, color = '#8ac8ff', life = 0.22) {
    if (this.mount?.riding) return this.mount.ghost(world, this, color);   // [hook:cmp] 기수+탈것 잔상
    const snap = this.snapshot();
    world.fx.ghost((ctx, a) => drawHero(ctx, snap, world, { alpha: a, tint: color }), life);   // [hook:feel] 대시 잔상 수명 (feel_move DASH_FX.ghostLife)
  }
  snapshot() {
    const rv = this.mount?.riding ? this.mount.riderView?.(this)?.ride : null;   // [hook:cmp] 탑승 중 스킬 잔상은 안장에 앉은 기수로
    return {
      x: this.x, y: this.y, w: this.w, h: this.h, cx: this.cx, bottom: this.bottom, facing: this.facing,
      anim: this.anim, animT: this.animT, move: this.move, moveT: this.moveT, look: this.look, ch: this.ch,
      vx: this.vx, vy: this.vy, onGround: this.onGround, rig: null, t: this.t, stats: this.stats, snapshot: true,
      gaitPh: this.gaitPh, gait: this.gait, feel: this.feel ? { sq: this.feel.sq } : null,   // [hook:feel] 걸음 위상·찌그러짐
      ride: rv ? { ...rv } : null,   // [hook:cmp]
    };
  }

  lights(L) {
    this.mount?.lights(L, this);   // [hook:cmp]
    L.add(this.cx, this.cy - 10, 320, '#ffe0c0', 0.85, false);
    const aura = this.look?.aura;
    if (aura) L.add(this.cx, this.cy, 110, aura.color, 0.5);
    if (this.buffs.holyaura) L.add(this.cx, this.cy, 180, '#fff2b0', 0.8);
    if (this.buffs.rage) L.add(this.cx, this.cy, 100, '#ff3020', 0.6);
    if ((this.stats.weaponLevel ?? 0) >= 10) L.add(this.cx + this.facing * 30, this.cy - 10, 80, '#ff8a3a', 0.5);
  }

  /** 영웅 몸 뒤 받침 (2026-10 벤치마크 1 — 배경에서 영웅 떼어 보이기): 몸 뒤 옅은 어둠 원(테마별 세기·원경 밝기로 조절, background.js
   *  drawHalo / THEMES.halo; 마을은 끔) + 발밑 그림자(마을 NPC 와 같은 타원, hub.js drawNpc). 그림자는 서 있으면 발밑, 공중이면 바로 아래
   *  바닥(타일 5칸 안)에 높이만큼 작고 옅게; 탈것을 타면 탈것이 제 그림자를 그린다. 퍼펫 윤곽 빛은 건드리지 않는다 (PUPPET_PIPELINE.md).
   *  draw 가 맨 먼저 부른다 (피격 깜빡임에도 남음). world.backingLayer 가 켜져 있으면 world.render 가 적·투사체보다 먼저 따로 부르고
   *  draw 는 건너뛴다 (z 10 에서 그리면 영웅 곁의 적·탄도 같이 어두워진다 — requests_f.md hero-vis). visual_review --contrast 는 영웅
   *  몸만 뺀 화면을 이것으로 그린다 */
  drawBacking(ctx, world) {
    const riding = !!this.mount?.riding;   // [hook:cmp]
    world.bg?.drawHalo?.(ctx, this, riding ? this.h * 0.4 : 0);   // 타면 기수가 안장 높이로 올라간다
    if (riding) return;
    let gy = this.bottom, k = 1;
    if (!this.onGround) {
      const map = world.map, tx = Math.floor(this.cx / TILE);
      gy = Infinity;
      for (let ty = Math.floor(this.bottom / TILE), n = 0; n < 5 && map?.typeAt; ty++, n++) {
        const t = map.typeAt(tx, ty);
        if ((isSolidType(t) || t === T.ONEWAY) && ty * TILE >= this.bottom - 1) { gy = ty * TILE; break; }
      }
      k = 1 - (gy - this.bottom) / SHADOW_FADE;
      if (!(k > 0.05)) return;
    }
    const a0 = ctx.globalAlpha;
    ctx.globalAlpha = a0 * Math.min(1, k);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(this.cx, gy - 1, this.w * (0.45 + 0.27 * k), 4.5, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = a0;
  }

  draw(ctx, world) {
    if (!world.backingLayer) this.drawBacking(ctx, world);
    if (this.iframes > 0 && !this.dead && Math.floor(this.iframes * 20) % 2 === 0) return;
    if (this.mount?.riding) {   // [hook:cmp] 탈것 뒤층 → 기수 → 탈것 앞층
      this.mount.draw(ctx, world, this, 'back');   // [hook:cmp]
      drawHero(ctx, this.mount.riderView(this), world, {});   // [hook:cmp]
      this.mount.draw(ctx, world, this, 'front');   // [hook:cmp]
    } else drawHero(ctx, this, world, {});
    if (this.buffs.invincible) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = `hsla(${(world.time * 400) % 360},90%,65%,0.8)`; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(this.cx, this.cy, this.w, this.h * 0.65, 0, 0, TAU); ctx.stroke();
      ctx.restore();
    }
    if (this.buffs.holyaura) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(255,240,180,0.35)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(this.cx, this.cy, 100 + Math.sin(world.time * 6) * 6, 0, TAU); ctx.stroke();
      ctx.restore();
    }
  }
}
