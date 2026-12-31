// src/gfx/lookroom.js — 외형을 고르는 화면에 서는 진짜 선수 (docs/CAREER_SPEC.md 8.1 · 14장). 담당 gfx-chars.
//# allFunctionsCalledOnLoad
//   openLookRoom(ctx) → { el: <canvas>, show(def, o), play(고른 것 | null), turn(도), fling(도), close() }      화면(ui)은 chars.js 가 거는 ctx.portraits.lookRoom() 으로 부른다
//   play({ shelf: 'cele' | 'shot' | 'drib', id, kick, onKick }) 스타일 상점의 미리 보기: 그 동작을 되풀이한다 (아래 createShow). play(null) = 다시 서 있는다
//     shelf 'abil' = 도전 모드의 기술 (drib 넷 · 가로채기 slide · 태클 slide · 낚싯줄 pass · 떡메 header. 슛 넷은 shot 선반의 그 슛). 방의 abil 이 참이면 이 선반이 있다
//   match({ slot, id } | null) '경기에서 보기': 경기의 카메라 거리로 물러난다 (lookmatch.js). kt 다섯 명 · hd 한 번 넘어져 모자가 날아간다 · bt 한 번 차서 조각이 튄다. null = 방으로
//   show 의 view: 'body' | 'head' | 'arm'(side 'L' 이면 왼팔) | 'feet' | 'shoe'(뒤꿈치의 상표까지 보이는 옆모습) | 'tall'
//   warmLookRoom(ctx) 몸의 파일을 미리 받아 둔다 (앞 걸음을 고르는 동안)
// 경기의 그 몸(chars/generic.js)을 경기의 렌더러로 화면 밖 렌더 타깃에 그려 2D 캔버스로 옮긴다. 늘 돌지 않는다: 바뀔 때, 돌릴 때, 다가갈 때만 그린다 (play 하는 동안은 초당 30장).
// 방은 앱에 하나다. 걸음을 넘기면 캔버스만 새것이고 몸은 그대로 쓴다. 닫히고 잠깐 뒤에 몸과 렌더 타깃을 치운다 — 경기에 들고 가지 않는다.

import * as THREE from './three.js';
import { breathe } from '../core/slice.js';
import '../data/playerdef.js';
import { BALANCE } from '../data/index.js';
import { getClub } from '../data/career/leagues.js';
import { genericModel, genericKey, loadGeneric } from './chars/generic.js';
import { loadMen, doneMen } from './chars/men.js';
import { styleMove, styleClips } from './chars/stylemove.js';
import { IN, joyOf, newWay, layWay, onWay } from './chars/joy.js';
import { BallView } from './chars/ball.js';
import { capAt } from './chars/gear.js';

const DEG = Math.PI / 180, FOV = 22, KEEP_MS = 2500, QUIET_MS = 220;
/** 보는 자리: 가운데의 높이(m, 키 180 기준), 화면에 담는 높이(m), 몸을 돌린 각. 머리와 발은 키를 따라 움직인다 */
const VIEWS = Object.freeze({
  body: { y: 0.93, h: 2.06, yaw: -20 },
  head: { y: 1.615, h: 0.58, yaw: -24, scale: true },
  feet: { y: 0.33, h: 0.94, yaw: -38, x: -0.06 },
  shoe: { y: 0.2, h: 0.62, yaw: -112, x: 0 },
  arm: { y: 1.16, h: 0.98, yaw: 62, x: -0.16, scale: true },
  armL: { y: 1.16, h: 0.98, yaw: -62, x: 0.16, scale: true },
  tall: { y: 1.0, h: 2.2, yaw: 0, x: 0.17 },
});
/** 서 있는 자세: 팔을 내리고 한쪽에 조금 기대선다. [뼈, x, y, z] (라디안) */
const POSE = [
  ['armL', 0.06, 0, -0.6], ['armR', 0.06, 0, 0.6], ['forearmL', -0.3, 0, 0.02], ['forearmR', -0.3, 0, -0.02], ['neck', 0.02, 0.05, 0], ['head', -0.01, 0.08, 0.02],
  ['uplegL', -0.05, 0.08, -0.11], ['uplegR', 0.03, 0, 0.07], ['legL', 0.09, 0, 0], ['legR', 0.02, 0, 0], ['footL', -0.04, 0.12, 0.1], ['footR', -0.05, -0.04, -0.06],
];

/** 미리 보기에서 보는 자리 (키 180 기준) · 정한 크기와 빠르기 (STYLE_SPEC 4.4) */
const STAGES = Object.freeze({ cele: { y: 1.02, h: 2.5, yaw: -12 }, shot: { y: 1.0, h: 2.36, yaw: -52 }, drib: { y: 0.92, h: 2.14, yaw: -30 }, abil: { y: 1.04, h: 2.5, yaw: -30 }, match: { y: 0.95, h: 2, yaw: 50 } });
const PLAY = Object.freeze({ w: 600, h: 660, far: 1000, fps: [30, 20], slowMs: 20, small: 0.75 });
/** 되풀이의 마디: [이름, 틱] */
const BEATS = Object.freeze({
  cele: [['stand', 24], ['cele', 144 + IN], ['stand', 24]],      // 달려 들어오는 몇 걸음부터
  shot: [['jog', 36], ['charge', 42], ['kick', 24], ['stand', 36]],
  first: [['jog', 36], ['wait', 14], ['kick', 20], ['stand', 36]],
  drib: [['run', 120], ['feint', 34], ['stop', 72]],
  // 기술: 달리다 → 그 순간 → 이어 달린다 (docs/SHOP_SPEC.md 5.4 의 끝)
  trick: [['run', 66], ['trick', 0], ['run', 46], ['stop', 40]],
  slide: [['go', 54], ['slide', 47], ['stand', 34]],
  pass: [['run', 50], ['pass', 17], ['stand', 46]],
  header: [['go', 46], ['header', 40], ['stand', 40]],
  // 경기에서 보기
  view: [['go', 150], ['stand', 50]],
  fall: [['go', 74], ['fall', 0], ['up', 0], ['go', 60], ['stand', 40]],
});
const TRICK_LEN = Object.freeze({ ab_phantom: 18, ab_step: 20, ab_roulette: 26, ab_burst: 8 }), DOWN = BALANCE.combat.knockdown;
const LIE = 84;      // 넘어져 있는 틱 (마지막 36틱은 일어나는 몸짓)
const ABIL = Object.freeze({ ab_phantom: 'trick', ab_step: 'trick', ab_roulette: 'trick', ab_burst: 'trick', ab_cut: 'slide', ab_clean: 'slide', ab_through: 'pass', ab_head: 'header' });
const ABIL_SHOT = Object.freeze({ ab_cannon: 'firm', ab_banana: 'curl', ab_knuckle: 'knuckle', ab_long: 'firm' });
const NONE = Object.freeze([]);
const KICKS = ['firm', 'curl', 'knuckle', 'first'], T = 1 / 60, R = BALANCE.ball.radius, HALF = BALANCE.field.halfLength;

/**
 * 미리 보기의 무대: 가짜 선수 한 명과 가짜 경기를 60 Hz 로 움직여 **경기의 동작 층을 그대로** 태운다 (Chars._syncActor → Motion.sync · post).
 * 그래서 걸음 섞임 · 슛 폼 · 드리블의 덧입힘이 경기와 같다. 선수는 +x 로 정말 달려가고, 그리는 쪽(spin)이 그만큼 되돌려 제자리에서 뛰는 것으로 보인다
 */
function createShow(C) {
  const side = (id, team) => ({ id, team, slot: 'FW', role: 'FW', isGK: false, d: { height: 1.8, runSpeed: 5.4, foot: null }, x: 0, y: 0, z: 0, px: 0, py: 0, pz: 0, vx: 0, vy: 0, vz: 0, yaw: Math.PI / 2, pyaw: Math.PI / 2,
    tp: false, grounded: true, speed: 0, moveX: 0, moveZ: 0, sprinting: false, stride: 0, cutback: 0, scripted: false, state: 'idle', sub: null, stateTick: 0, stateLen: 0, act: null, ts: 1, hitStop: 0, inv: false,
    hasBall: false, exhausted: false, cheer: null, ctrl: 0, protect: 0, shield: 0, call: 0, ki: 0 });
  const p = side(0, 0), foe = side(1, 1);
  const b = { x: 0, y: R, z: 0, px: 0, py: R, pz: 0, vx: 0, vy: 0, vz: 0, tp: false, mode: 'free', owner: -1, r: R };
  const toy = { players: [p, foe], ball: b, phase: 'play', tick: 0, phaseTick: 0, teams: [{ dir: 1 }, { dir: -1 }], goal: { team: 0, scorer: 0 }, clash: null, core: null, simTick: 0, cine: null };
  const trick = { ab: '', side: 1, grade: 'perfect' }, slide = { startup: 5, active: 24, recovery: 18 }, trip = { cause: 'slide', total: LIE + DOWN.getupTicks };
  const lead = { lead: true }, charge = { max: 54 }, kick = { foot: 'R', contact: 5, done: false, tx: 0, tz: 0, goal: true, oneTouch: false, curl: 0, knuckle: false };
  const frame = { dt: 0, rawDt: 0, worldDt: 0 }, B = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
  const way = newWay();
  const S = { p, b, shelf: '', id: '', row: null, lane: false, wx: 0, wz: 0, beats: null, i: 0, n: 0, turn: 0, hold: 0, roll: 0, ball: false, style: null, onKick: null, fixed: null, ex: 0, ez: 0, out: null, crew: [], len: 0 };      // out = 경기에서 보기의 사건을 듣는 곳, crew = 함께 뛰는 동료 [{ actor, p }]

  const enter = (state, sub = null, act = null, at = 0) => { p.state = state; p.sub = sub; p.act = act; p.stateTick = at - 1; };
  const go = (want, k) => { p.speed += (want - p.speed) * k; if (p.speed < 0.02) p.speed = 0; };
  const roam = () => { if (p.state !== 'move' && p.state !== 'idle') enter(p.speed > 0.3 ? 'move' : 'idle'); else if ((p.state === 'move') !== (p.speed > 0.3)) enter(p.speed > 0.3 ? 'move' : 'idle'); };
  /** 공을 몬다: 앞으로 톡 치고 따라간다 (경기의 공이 가는 폭) */
  const dribble = () => { const u = (S.roll = (S.roll + p.speed / 128) % 1), far = p.speed / 4.8; b.x = p.x + 0.49 + 0.2 * Math.sin(Math.PI * Math.pow(u, 0.7)) * Math.min(1, far); b.y = R; b.z = 0; };
  const own = (on) => { p.hasBall = on; b.mode = on ? 'owned' : 'free'; b.owner = on ? 0 : -1; };

  function beat(name) {
    if (name === 'cele') {
      S.row = styleMove(S.id, 'cele', C.src.has); S.actor.animator.view.cele = S.row;
      const J = S.row && joyOf(S.row.clip);
      S.lane = !!J;
      if (J) layWay(way, S.row.clip, ((S.actor.rig ? S.actor.rig.hipY : 1.05) / 1.05) * S.actor.root.scale.y, 0, 0, Math.PI / 2 + (J.far ? 0.7 : 0), J.far ? 0 : -0.3);      // 경기와 같은 길 (joy.js)
      S.wx = p.x - way.x[0]; S.wz = p.z - way.z[0];
      if (S.row) enter('emote', 'celebrate1', lead, S.from - (J ? IN : 0));
    } else if (name === 'jog') {
      const k = S.fixed || KICKS[S.turn % KICKS.length];
      S.kick = k; S.turn += 1; S.beats = k === 'first' ? BEATS.first : BEATS.shot;
      own(false); b.vx = b.vy = b.vz = 0;
      if (S.onKick) S.onKick(k);
    } else if (name === 'charge') { own(true); enter('charge', 'shot', charge); }
    else if (name === 'kick') {
      kick.curl = S.kick === 'curl' ? 1 : 0; kick.knuckle = S.kick === 'knuckle'; kick.oneTouch = S.kick === 'first'; kick.contact = kick.oneTouch ? 1 : kick.curl ? 4 : 5; kick.done = false; kick.tx = p.x + HALF; kick.tz = 1;
      p.stateLen = kick.contact + 14; enter('kick', 'shot', kick); S.hold = 0;
    } else if (name === 'run') own(true);
    else if (name === 'go') own(false);
    else if (name === 'trick') {
      own(true); const m = S.turn++ % 2 ? -1 : 1, id = S.id;
      S.len = p.stateLen = TRICK_LEN[id]; trick.ab = id; trick.side = m; trick.grade = 'perfect';
      if (id === 'ab_burst') { own(false); b.vx = 8.6; b.vy = 0; b.vz = 0; }
      enter('spin', m > 0 ? 'L' : 'R', trick);
      if (S.onKick) S.onKick(id);
    } else if (name === 'slide') { p.stateLen = 47; enter('slide', null, slide); if (S.onKick) S.onKick(S.id); }
    else if (name === 'pass') { own(true); kick.curl = 0; kick.knuckle = false; kick.oneTouch = false; kick.contact = 4; kick.done = false; kick.tx = p.x + 14; kick.tz = 0; p.stateLen = 17; enter('kick', 'ground', kick); if (S.onKick) S.onKick(S.id); }
    else if (name === 'header') { p.stateLen = 34; kick.contact = 12; kick.done = false; enter('aerial', 'header', kick); if (S.onKick) S.onKick(S.id); }
    else if (name === 'fall') { S.len = p.stateLen = LIE; enter('down', 'normal', trip); if (S.out) S.out({ type: 'knockdown', victim: 0, by: -1 }); }
    else if (name === 'up') { S.len = p.stateLen = DOWN.getupTicks; enter('getup'); if (S.out) S.out({ type: 'getup', by: 0 }); }
    else if (name === 'feint') { foe.x = p.x + 2.6; foe.z = S.turn++ % 2 ? 0.7 : -0.7; }
    if (name === 'stand') { if (S.shelf === 'abil') own(false); p.yaw = Math.PI / 2; if (S.shelf !== 'shot') S.actor.animator.view.cele = null; }
  }

  /** 한 틱 */
  function step() {
    let B0 = S.beats[S.i];
    if (S.n === 0) { beat(B0[0]); B0 = S.beats[S.i]; }
    const name = B0[0], u = S.n;
    p.px = p.x; p.pyaw = p.yaw; b.px = b.x; b.py = b.y; b.pz = b.z;
    toy.tick += 1; toy.simTick = toy.tick;
    if (S.hold > 0) S.hold -= 1;                                   // 맞는 순간의 멈춤 (경기의 히트스톱처럼 발이 공에 닿은 그림이 보인다)
    else {
      p.stateTick += 1;
      if (name === 'run' || name === 'feint' || name === 'go') { go(4.8, 0.16); roam(); }
      else if (name === 'trick') { if (S.id !== 'ab_burst') go(6.4, 0.3); else go(6.2, 0.2); }
      else if (name === 'slide') go(u < 6 ? 9 : u < 30 ? 5.5 : 0, u < 30 ? 0.3 : 0.14);
      else if (name === 'pass' || name === 'header') go(name === 'pass' ? 1.2 : 2.4, 0.12);
      else if (name === 'fall' || name === 'up') go(0, 0.12);
      else if (name === 'jog') { go(4.4, 0.16); roam(); }
      else if (name === 'charge') go(2.63, 0.4);
      else if (name === 'wait') { go(1.6, 0.12); roam(); }
      else if (name === 'kick') go(0, 0.15);
      else if (name === 'cele') go(0, 0.2);
      else { go(0, 0.2); roam(); }
      if (name === 'kick' && p.stateTick > p.stateLen) roam();
      p.vx = p.speed * Math.sin(p.yaw); p.vz = p.speed * Math.cos(p.yaw); p.moveX = p.speed > 0.3 ? Math.sin(p.yaw) : 0; p.moveZ = p.speed > 0.3 ? Math.cos(p.yaw) : 0;
      if (name === 'cele' && S.lane) onWay(p, way, u, S.wx, S.wz); else p.cheer = null;      // 달려와 서고, 미끄러지고, 걷는다
      if (name === 'trick') { if (S.id === 'ab_roulette') p.yaw = Math.PI / 2 + trick.side * -2 * Math.PI * Math.min(1, u / S.len); else if (S.id !== 'ab_burst') { const h = u / S.len; p.vz = -trick.side * (S.id === 'ab_step' && h < 0.3 ? -1.2 : h > 0.12 && h < 0.8 ? 4.4 : 0.8); } p.vx = p.speed; }
      else if (S.shelf === 'abil' && Math.abs(p.z) > 0.01 && (name === 'run' || name === 'stop')) p.vz = -p.z * 1.4;      // 옆으로 빠진 만큼 천천히 제 길로
      p.x += p.vx * T; p.z += p.vz * T; if (!p.cheer) p.stride = (p.stride + (p.speed * T) / 2.4) % 1;
      if (S.shelf === 'cele' || (S.shelf === 'match' && S.id !== 'bt')) { b.x = p.x + 6; b.z = p.z; }        // 공은 없다 (고개는 앞을 본다)
      else if (S.shelf === 'abil' && (name === 'slide' || (name === 'go' && S.mode === 'slide'))) { if (!(b.vx > 0)) b.x = p.x + (name === 'go' ? 0.9 + (54 - u) * 0.05 : Math.max(0.55, 0.9 - u * 0.04)); b.y = R; b.z = p.z + 0.12; b.vx = 0; }
      else if (S.shelf === 'abil' && S.mode === 'header' && (name === 'go' || (name === 'header' && !kick.done))) { const left = name === 'go' ? 46 - u + 12 : 12 - u; b.x = p.x + 0.34 + left * 0.07; b.y = 1.98 + left * 0.012; b.z = 0; b.vx = 0; }
      else if (name === 'trick' && p.hasBall) { const h = Math.min(1, u / S.len); b.x = p.x + 0.42 + 0.1 * Math.sin(Math.PI * h); b.y = R; b.z = p.z - (S.id === 'ab_phantom' ? trick.side * 0.34 * Math.sin(Math.PI * Math.min(1, u / 9)) : 0); }
      else if (p.hasBall) dribble();
      else if (b.vx > 0) { b.vy -= 20 * T; b.x += b.vx * T; b.z += b.vz * T; b.y = Math.max(R, b.y + b.vy * T); if (S.kick === 'curl') b.vz += 11 * T; }
      if (name === 'feint' && u > 2) foe.x = p.x + 60;
      if (name === 'kick' && !kick.done) {
        if (p.stateTick >= kick.contact && S.shelf === 'match') S.out({ type: 'shot', by: 0, kind: 'firm', perfect: true, charge: 1, x: p.x, z: p.z, tx: p.x + 20, tz: 0 });
        if (p.stateTick >= kick.contact) { kick.done = true; own(false); const c = kick.curl; b.vx = c ? 18 : 22; b.vy = kick.knuckle ? 4 : c ? 5.5 : 4.6; b.vz = c ? -4.5 : 0; S.hold = 4; }
      } else if ((name === 'pass' || name === 'header') && !kick.done && p.stateTick >= kick.contact) {
        kick.done = true; own(false); S.hold = name === 'header' ? 4 : 2; b.vx = name === 'pass' ? 15 : 19; b.vy = name === 'pass' ? 0 : -1; b.vz = 0;
      } else if ((S.shelf === 'shot' || (S.shelf === 'match' && S.id === 'bt')) && !p.hasBall && (name === 'jog' || name === 'wait')) {
        // 다음 공이 앞에서 굴러와 발 앞에 이른다: 남은 틱에 맞춰 거리를 줄인다 (논스톱은 구르는 채로 찬다). 찬 공은 날아가 사라진 채로 둔다
        const wait = BEATS.first[1][1], left = name === 'wait' ? wait - u : BEATS.shot[0][1] - u + (S.kick === 'first' ? wait : 0);
        b.x = p.x + 0.5 + Math.max(0, left) * 0.055; b.y = R; b.z = 0;
      }
    }
    // 보는 자리는 그를 조금 늦게 따라간다 (미끄러지는 것이 보이게). 공이 있는 선반에서는 꼭 붙어 간다
    const lag = S.shelf === 'cele' ? 0.05 : 1, m = 0.5;
    S.ex += (p.x - S.ex) * lag; S.ez += (p.z - S.ez) * lag; S.ex = Math.max(p.x - m, Math.min(p.x + m, S.ex)); S.ez = Math.max(p.z - m, Math.min(p.z + m, S.ez));
    toy.teams[0].dir = (p.x + HALF) / HALF;                      // 골대는 늘 그만큼 앞에 있다 (제자리에서 뛰는 것으로 보이므로)
    if (++S.n >= (B0[1] || S.len)) { S.n = 0; S.i = (S.i + 1) % S.beats.length; }
  }

  return Object.assign(S, {
    toy, at: B,
    /** 고른 것을 처음부터. 자세는 하던 동작에서 이어진다 */
    pick(actor, shelf, id, fixed, onKick) {
      const fresh = S.actor !== actor;
      Object.assign(S, { actor, shelf, id, fixed: KICKS.includes(fixed) ? fixed : null, onKick, turn: 0, i: 0, n: 0, hold: 0, mode: shelf === 'abil' ? ABIL[id] : '', beats: BEATS[shelf] || BEATS[shelf === 'abil' ? ABIL[id] : id === 'hd' ? 'fall' : id === 'bt' ? 'shot' : 'view'], ball: shelf !== 'cele' && (shelf !== 'match' || id === 'bt'), from: CELE_FROM });
      if (shelf === 'match') S.fixed = 'firm'; else { S.out = null; S.crew = NONE; }
      actor.st = { cele: [id, id, id], shot: shelf === 'shot' ? id : 'sh_basic', drib: shelf === 'drib' ? id : 'dr_basic' };
      actor.animator.view.cele = null;
      toy.phase = shelf === 'cele' ? 'goal' : 'play';
      p.z = 0; S.ex = p.x; S.ez = p.z; p.yaw = Math.PI / 2; p.act = null; own(false); b.vx = b.vz = 0; foe.x = p.x + 60;
      if (p.state !== 'idle' && p.state !== 'move') enter('idle');
      if (fresh) { actor.animator.reset(); if (actor.animator.mo) actor.animator.mo.reset(); }
      S.fresh = fresh;
    },
    /** n 틱을 나아가 자세를 고친다 */
    run(n, ball) {
      const x0 = b.x;
      for (let i = 0; i < n; i++) step();
      frame.dt = frame.rawDt = frame.worldDt = n * T;
      B.set(b.x, b.y, b.z);
      C._syncActor(S.actor, p, toy, frame, 1, B, S.fresh);
      for (const m of S.crew) {                                      // 함께 뛰는 동료: 같은 길을 제 자리에서, 발은 저마다 다르게
        const q = m.p;
        for (const k of ['vx', 'vy', 'vz', 'yaw', 'pyaw', 'speed', 'moveX', 'moveZ', 'state', 'stateTick']) q[k] = p[k];
        q.px = p.px + m.at[0]; q.x = p.x + m.at[0]; q.pz = p.pz + m.at[1]; q.z = p.z + m.at[1]; q.stride = (p.stride + m.at[2]) % 1;
        C._syncActor(m.actor, q, toy, frame, 1, B, m.fresh); m.fresh = false; m.actor.root.visible = true;
      }
      S.fresh = false;
      S.actor.root.visible = true;
      if (ball) { ball.object.position.copy(B); ball.object.visible = S.ball && Math.abs(b.x - p.x) < 6; ball.spinGroup.rotateOnWorldAxis(Z, -Math.min(0.9, Math.max(-0.9, (b.x - x0) / R))); }
    },
  });
}
/** 경기에서 넣은 선수의 축하가 시작되는 시계 (chars/animmap.js 의 CELEBRATE_WAIT): 그 앞은 공이 그물에 박히는 것을 보는 시간이라 건너뛴다 */
const CELE_FROM = (BALANCE.match.goal ? BALANCE.match.goal.netCamTicks : 40) + 24;

let room = null;

function createRoom(ctx) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(FOV, 0.6, 0.1, 30);
  // 탈의실: 앞 왼쪽 위의 따뜻한 등 하나, 뒤 오른쪽의 찬 테두리 빛, 바닥에서 올라오는 옅은 빛
  const key = new THREE.DirectionalLight(0xfff0dc, 2.7), back = new THREE.DirectionalLight(0xbcd2ff, 2.2), sky = new THREE.HemisphereLight(0xdfe8ff, 0x6d5c50, 1.15);
  key.position.set(-1.9, 2.7, 3); back.position.set(2.4, 2.2, -2.2);
  scene.add(key, back, sky);
  const old = { c: new THREE.Color() }, v = new THREE.Vector3();
  let rt = null, px = null, img = null, W = 0, H = 0;
  let actor = null, have = '', want = null, busy = false, bin = 0;
  let face = null;                       // 지금 그림을 받는 손잡이
  let raf = 0, last = 0, cw = 0, ch = 0;
  let quiet = 0, fits = 0, still = false;      // 크기가 바뀐 뒤 (refit)
  const cur = { y: 0, h: 0, x: 0, yaw: 0, tall: 1 }, goal = { ...cur };
  // 미리 보기 (play): spin = 달려간 만큼 되돌리고 손가락으로 돌린 각을 거는 손잡이
  const spin = new THREE.Group();
  let show = null, on = null, live = false, ball = null, ballP = null, ballN = 0, acc = 0, drew = 0, reading = false, plain = false, slow = 0, cost = 0, seen = 0, first = false, out = null, outP = null, mates = [], mateKey = '', mateJob = 0;      // out = 경기에서 보기 (lookmatch.js), mates = 유니폼을 같이 입은 넷. on = 부탁받은 것 { shelf, id, kick, onKick }, live = 움직이는 중
  scene.add(spin);

  const renderer = () => { const r = ctx.stage && ctx.stage.renderer; return r && !r.getContext().isContextLost() ? r : null; };

  function size(el) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cw = el.clientWidth; ch = el.clientHeight;
    if (!cw) return false;
    // 되풀이해 그리는 동안은 작게 (느린 기계에서는 더 작게). 비율은 그대로라 화면이 알아서 키운다
    const far = away(), k = on ? Math.min(dpr, (far ? PLAY.far : PLAY.w) / cw, (far ? PLAY.far : PLAY.h) / ch) * (slow > 0 ? PLAY.small : 1) : Math.min(dpr, 900 / cw, 1200 / ch), w = Math.max(64, Math.round(cw * k)), h = Math.max(64, Math.round(ch * k));
    if (rt && w === W && h === H) return true;
    if (rt) rt.dispose();
    W = w; H = h;
    rt = new THREE.WebGLRenderTarget(W, H, { samples: 4, colorSpace: THREE.SRGBColorSpace, generateMipmaps: false });
    px = new Uint8Array(W * H * 4);
    img = new ImageData(W, H);
    return true;
  }

  const away = () => live && !!out && !!show && show.shelf === 'match';      // 지금 그리는 것이 '경기에서 보기' 인가

  function place() {
    actor.root.scale.setScalar(cur.tall);
    if (away()) out.lens(cam, Math.min(1, face.el.clientHeight / Math.max(1, window.innerHeight)), W / H, H);
    else {
      const d = cur.h / 2 / Math.tan((FOV / 2) * DEG), pitch = 2.5 * DEG;
      cam.fov = FOV; cam.near = 0.1; cam.far = 30; cam.aspect = W / H;
      cam.position.set(cur.x, cur.y + Math.sin(pitch) * d, Math.cos(pitch) * d);
      cam.lookAt(cur.x, cur.y, 0);
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld(true);
    }
    if (live) {                                                      // 선수는 +x 를 보고 달려간다: 그만큼 되돌리고 보는 각으로 돌린다
      const a = cur.yaw * DEG - Math.PI / 2, x = show.ex, z = show.ez, c = Math.cos(a), s = Math.sin(a);
      spin.position.set(-(x * c + z * s), 0, x * s - z * c); spin.rotation.set(0, a, 0);
    } else { spin.position.set(0, 0, 0); spin.rotation.set(0, 0, 0); actor.root.position.set(0, 0, 0); actor.root.rotation.set(0, cur.yaw * DEG, 0); }
    spin.updateMatrixWorld(true);
  }

  /** 렌더러를 빌려 한 장. 상태는 모두 되돌린다 (portrait.js expose 와 같다) */
  function draw() {
    const r = renderer();
    if (!r || !face || !actor || (still && have !== want.key) || !size(face.el)) return;
    place();
    const a = r.getClearAlpha(), auto = r.autoClear, sh = r.shadowMap.autoUpdate, was = r.getRenderTarget(), info = { ...r.info.render };
    r.getClearColor(old.c);
    r.shadowMap.autoUpdate = false; r.autoClear = true;
    r.setClearColor(0x000000, 0);
    r.setRenderTarget(rt);
    r.clear();
    r.render(scene, cam);
    const later = !plain && !!r.readRenderTargetPixelsAsync;
    if (later) {                                                     // 그림을 기다리지 않고 받는다: 기다리면 칩이 다 그릴 때까지 메뉴가 멈춘다. 받는 동안 다음 장을 그리지 않는다
      const to = face, w = W, h = H, key = have;
      reading = true;
      const got = (ok) => { reading = false; if (ok && face === to && actor && have === key && rt && w === W && h === H) paint(); };
      r.readRenderTargetPixelsAsync(rt, 0, 0, W, H, px).then(() => got(true), () => { plain = true; got(false); wake(); });
    } else r.readRenderTargetPixels(rt, 0, 0, W, H, px);
    r.setRenderTarget(was);
    r.setClearColor(old.c, a); r.autoClear = auto; r.shadowMap.autoUpdate = sh;
    for (const k of ['calls', 'triangles', 'points', 'lines']) r.info.render[k] = info[k];
    if (!later) paint();
  }

  /** 받은 화소를 화면의 캔버스로 */
  function paint() {
    const row = W * 4, el = face.el;
    if (el.width !== W || el.height !== H) { el.width = W; el.height = H; }      // 새 그림을 넣는 그 순간에 바꾼다 (크기를 바꾸면 캔버스가 비워진다)
    for (let y = 0; y < H; y++) img.data.set(px.subarray((H - 1 - y) * row, (H - y) * row), y * row);
    const g = face.el.getContext('2d');
    g.putImageData(img, 0, 0);
    g.globalCompositeOperation = 'destination-over';
    if (!away()) ground(g);
    if (face.o.ruler) ruler(g, face.o.ruler);
    g.globalCompositeOperation = 'source-over';
    face.el.dataset.shown = have; face.cw = cw; face.ch = ch;
    face.el.dataset.play = live && on ? on.id : '';
  }

  const at = (x, y, z) => { v.set(x, y, z).project(cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; };
  /** 발밑의 그늘 (공의 그늘은 작게) */
  function ground(g) {
    shade(g, 0, 0, 0.42);
    if (!live || !ball || !ball.object.visible) return;
    v.set(ball.object.position.x, 0, ball.object.position.z).applyMatrix4(spin.matrixWorld);
    shade(g, v.x, v.z, 0.17 / (1 + 1.5 * Math.max(0, ball.object.position.y - R)));
  }
  function shade(g, gx, gz, size) {
    const [x, y] = at(gx, 0, gz), rx = (at(gx + size, 0, gz)[0] - x), ry = rx * 0.2;
    if (y - ry > H || !(rx > 0)) return;
    g.save();
    g.translate(x, y); g.scale(1, ry / rx);
    const f = g.createRadialGradient(0, 0, 0, 0, 0, rx);
    f.addColorStop(0, 'rgba(0,0,0,.72)'); f.addColorStop(0.55, 'rgba(0,0,0,.4)'); f.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = f; g.fillRect(-rx, -rx, rx * 2, rx * 2);
    g.restore();
  }
  /** 키 눈금: 10 cm 마다 금, 지금의 키에 팀 색 줄 */
  function ruler(g, o) {
    const u = W / 300, line = (x0, y0, x1, y1, w, c) => { g.strokeStyle = c; g.lineWidth = w * u; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
    const X = 0.62, soft = 'rgba(255,255,255,.62)';
    const [mx, my] = at(0, goal.tall * 1.8, 0);
    line(mx - 46 * u, my, at(X, goal.tall * 1.8, 0)[0], my, 2, o.color || '#ff6a3d');
    g.fillStyle = 'rgba(255,255,255,.85)'; g.font = `400 ${15 * u}px ${o.font || 'sans-serif'}`; g.textAlign = 'right'; g.textBaseline = 'middle';
    for (let cm = 100; cm <= 200; cm += 10) {
      const [x, y] = at(X, cm / 100, 0), long = cm % 50 === 0;
      line(x - (long ? 18 : 9) * u, y, x, y, long ? 2.2 : 1.3, soft);
      if (cm >= 160 && cm % 20 === 0) g.fillText(String(cm), x - 13 * u, y);
    }
    line(...at(X, 1, 0), ...at(X, 2, 0), 1.6, soft);
  }

  function tick(now) {
    raf = 0;
    if (!face || !actor) return;
    if (reading || (live && now - drew < 1000 / PLAY.fps[slow > 1 ? 1 : 0] - 6)) { raf = requestAnimationFrame(tick); return; }
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000)), k = face.o.calm ? 1 : 1 - Math.exp(-dt * 11);
    last = now;
    let left = 0;
    for (const n of ['y', 'h', 'x', 'yaw', 'tall']) {
      const d = goal[n] - cur[n];
      if (Math.abs(d) < (n === 'yaw' ? 0.25 : 0.002)) cur[n] = goal[n]; else { cur[n] += d * k; left += 1; }
    }
    if (live) {
      const t0 = performance.now();
      acc = Math.min(6, acc + (drew ? now - drew : 17) * 0.06);
      const n = Math.max(1, Math.floor(acc));
      acc = Math.max(0, acc - n); drew = now;
      spin.position.set(0, 0, 0); spin.rotation.set(0, 0, 0); spin.updateMatrix(); spin.matrixWorld.identity();      // 동작 층은 세계 자리로 셈한다 (발 붙들기): 손잡이를 놓고 셈한 뒤 place() 가 다시 건다
      show.run(n, ball);
      if (away()) out.after(n * T, show.toy, show.at);
      if (first) { first = false; raf = requestAnimationFrame(tick); return; }      // 첫 셈은 걸음의 클립을 묶느라 길다: 그리기는 다음 그림에
      draw();
      cost = cost * 0.85 + (performance.now() - t0) * 0.15;
      if (++seen > 24 && cost > PLAY.slowMs && slow < 2) { slow += 1; seen = 0; cost = 0; }
    } else draw();
    if (left || live) raf = requestAnimationFrame(tick);
  }
  const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };

  /**
   * 화면이 돌아가거나 펴져서 캔버스의 크기가 바뀌면, 서 있는 그림은 옛 크기로 받은 것이 늘어난 채 남는다: 크기가 조용해지면 다시 받는다.
   * 방은 하나라서 앞의 손잡이(견주는 두 몸의 왼쪽)부터 한 장씩, 지금의 손잡이가 마지막. 움직이는 미리 보기는 장마다 크기를 보므로 그대로 둔다
   */
  const hands = new Set(), stale = (h) => !!h.def && h.el.clientWidth > 0 && (h.cw !== h.el.clientWidth || h.ch !== h.el.clientHeight);
  const eye = typeof ResizeObserver === 'function' ? new ResizeObserver(() => { clearTimeout(quiet); quiet = setTimeout(refit, QUIET_MS); }) : null;
  async function refit() {
    const n = ++fits, top = [...hands].pop(), old = [...hands].filter((h) => h !== top && h.cw && stale(h));
    still = false;
    if (!top || !top.def || !hands.has(face) || live) return;
    if (face === top) { top.yaw = goal.yaw; if (!old.length) { if (have === want.key && stale(top)) wake(); return; } }
    still = true;                                                    // 옛 몸을 남의 캔버스에 그리지 않는다
    for (const h of old) {
      goal.yaw = VIEWS[h.name].yaw;
      h.show(h.def, h.o); Object.assign(cur, goal); wake();
      for (let k = 0; k < 90 && n === fits && face === h && stale(h); k++) await new Promise((ok) => { setTimeout(ok, 40); });
      if (n !== fits || face !== h) return;                          // 그사이 크기가 또 바뀌었거나 화면이 닫혔다: 뒤의 것이 처음부터 다시 한다
    }
    goal.yaw = top.yaw; top.show(top.def, top.o); Object.assign(cur, goal); wake();
  }

  function drop() { live = false; if (out) out.drop(); if (actor) { spin.remove(actor.root); actor.dispose(); actor = null; have = ''; } }

  /** 서 있는 자세 */
  function stand(a) {
    a.skinned.skeleton.pose();
    for (const [k, x, y, z] of POSE) { const b = a.bones.get(k); if (b) b.rotation.set(x, y, z); }
  }

  /**
   * 렌더 타깃에 맞춰 셰이더를 미리 짜고, 다 짜진 것의 이름표를 읽고, 그림을 칩에 올린다 (gfx/warmup.js 와 같은 차례). 한 번에 하면 화면을 여는 그 순간에
   * 한 덩이로 걸린다: 물체 하나, 셰이더 하나, 그림 하나마다 자리를 내준다. o 는 아직 어디에도 걸지 않은 것이라 그사이 다른 그림에 끼지 않는다
   */
  async function compile(o) {
    let r = renderer();
    if (!r || !r.compile || !face || !size(face.el)) return;
    const was = r.info.programs ? r.info.programs.length : 0, L = [], pics = new Set(), until = performance.now() + 1500;
    o.traverse((x) => { if ((x.isMesh || x.isPoints) && x.material) L.push(x); });
    for (const x of L) {
      if (!(r = renderer()) || !rt) return;
      const to = r.getRenderTarget(), kids = x.children;
      x.children = NONE;                                              // 이 물체만: three 는 그 아래까지 한꺼번에 짠다
      r.setRenderTarget(rt);
      try { r.compile(x, cam, scene); } finally { x.children = kids; r.setRenderTarget(to); }
      for (const m of [].concat(x.material)) for (const k in m) if (m[k] && m[k].isTexture && !m[k].isRenderTargetTexture && m[k].image) pics.add(m[k]);
      await breathe();
    }
    for (const p of (r.info.programs || []).slice(was)) {
      try { while (!p.isReady() && performance.now() < until) await new Promise((k) => { setTimeout(k, 8); }); p.getUniforms(); p.getAttributes(); } catch { /* 처음 그릴 때 읽는다 */ }
      await breathe();
    }
    for (const t of pics) { if (!(r = renderer())) return; try { r.initTexture(t); } catch { /* 처음 그릴 때 올린다 */ } await breathe(); }
  }

  /** 미리 보기의 공: 방에 하나. 방을 치울 때 함께 치운다 */
  const loadBall = () => (ballP = ballP || (async () => {
    const o = new BallView(ctx), n = ballN;
    try { await o.load([]); } catch { /* 그려 낸 공 */ }
    o.caster.visible = false; o.object.visible = false;
    await compile(o.object);
    if (n !== ballN) { o.dispose(); return; }                        // 그사이 방을 치웠다
    ball = o; spin.add(o.object);
  })());

  /** 고른 동작을 시작한다. 클립 묶음 · 공이 오는 동안에는 서 있는다 */
  async function begin() {
    const w = on, C = ctx.chars;
    if (!w || !actor || !C) return;
    await C.ensureLib();
    if (w.shelf === 'cele') await C.loadParty(); else if (w.shelf !== 'match' || w.id === 'bt') await loadBall();
    if (w.shelf === 'match') await loadOut();
    if (on !== w || !actor || !face) return;
    const a = actor, late = async () => { await breathe(); return on !== w || actor !== a || !face; };      // 준비를 토막으로 나눈다. 그사이 다른 것을 골랐으면 그쪽이 다시 시작한다
    if (await late()) return;
    if (a.animator.src !== C.src) { a.animator.dispose(); a.animator = new a.animator.constructor(a, C.src, { warn: (m) => C.warn(m), special: C._special }); }
    C._motion(a);
    a.ballView = ball;
    if (await late()) return;
    for (const n of w.shelf === 'cele' ? styleClips({ cele: [w.id] }) : []) if (C.src.has(n) || n.startsWith('proc:')) { a.animator._action(C.src.pick(n), 0); if (await late()) return; }
    if (!show || show.actor !== a) {                                   // 새 몸의 첫 셈이 걸음의 클립을 한 그림에 몰아서 재지 않게 (Motion.warm). 재는 동안 뼈가 움직이므로 토막마다 서 있는 자세로 돌려놓는다
      a.root.scale.setScalar(cur.tall);
      const mo = a.animator.mo;
      for (const job of mo && mo.warm ? mo.warm() : []) { void job; stand(a); if (await late()) return; }
      stand(a);
    }
    show = show || createShow(C);
    outside(w.shelf === 'match', w.id === 'kt');
    show.pick(a, w.shelf, w.id, w.kick, w.onKick);
    if (w.shelf === 'match') { out.start(a); show.out = (ev) => out.on(ev); show.crew = w.id === 'kt' ? mates : NONE; if (w.id === 'kt') crew(w).catch((e) => console.warn('[hk:chars] look room mates: ' + (e && e.message ? e.message : e))); }
    if (!live) { live = true; first = true; acc = 0; drew = 0; }
    wake();
  }

  /** 경기에서 보기의 땅 · 모자 · 조각 */
  const loadOut = () => (outP = outP || import('./lookmatch.js').then(async (M) => {
    const o = new M.Outdoor(), n = ballN;
    o.root.visible = true; o.glow.points.visible = o.dust.points.visible = true;
    await compile(o.root);
    o.root.visible = o.glow.points.visible = o.dust.points.visible = false;
    if (n !== ballN) { o.dispose(); return; }
    o.M = M; out = o; spin.add(o.root);
  }));
  /** 밖에서는 경기처럼 테두리와 발밑의 그늘이 있다 */
  function outside(yes, all) {
    for (const a of yes ? [actor, ...mates.map((m) => m.actor)] : [actor]) { if (!a) continue; if (a.outline) a.outline.visible = yes; if (a.blob) a.blob.visible = yes; a.uniforms.uRim.value = yes ? 0.12 : 0.22; }
    if (!yes && out) out.stop();
    if (!all) for (const m of mates) m.actor.root.visible = false;
  }
  /** 같은 유니폼을 입은 동료 넷: 한 사람씩 지어 다 되는 대로 나온다. 유니폼이 바뀌면 다시 짓는다 */
  async function crew(w) {
    const job = ++mateJob, key = have;
    if (mateKey === key && mates.length === 4) return;
    for (const m of mates) { spin.remove(m.actor.root); m.actor.dispose(); }
    mates.length = 0; mateKey = key;
    const defs = out.M.mateDefs(want.def), C = ctx.chars, stop = () => on !== w || job !== mateJob || !actor || have !== key || !face;
    for (let i = 0; i < defs.length; i++) {
      await breathe(); if (stop()) return;
      const built = await genericModel(defs[i], { assets: ctx.assets, colors: want.colors, slotRole: 'FIELD', warn: () => {} });
      await breathe(); if (stop() || !built) return;
      const a = C._makeActor(built, defs[i], want.colors, -1);
      a.root.scale.setScalar(defs[i].height / 1.8 * (a.tall || 1)); a.root.visible = false; a.st = null;
      if (a.animator.src !== C.src) { a.animator.dispose(); a.animator = new a.animator.constructor(a, C.src, { warn: (m) => C.warn(m), special: C._special }); }
      C._motion(a); a.animator.reset(); spin.add(a.root);
      mates.push({ actor: a, p: Object.assign({}, show.p, { id: 1, slot: 'MF', act: null, sub: null }), at: [out.M.WEDGE[i][0], out.M.WEDGE[i][1], 0.21 * (i + 1)], fresh: true });
      outside(true, true);
    }
  }

  /** 미리 보기의 보는 자리. turn = 물건을 바꿨다: 정한 각으로 돌아온다 */
  function frameUp(turn) {
    const V = STAGES[on.shelf], k = Math.max(1, goal.tall);
    goal.y = V.y * k; goal.h = V.h * k; const over = (hatTop() + 0.04) * goal.tall - (goal.y + goal.h / 2); if (over > 0) { goal.y += over / 2; goal.h += over; } goal.x = 0;
    if (turn) goal.yaw = V.yaw + 360 * Math.round((cur.yaw - V.yaw) / 360);
  }

  /** 쓴 모자의 꼭대기 (m, 키 180 기준). 없으면 0 */
  const hatTop = () => { const c = actor && capAt(actor); return c ? 1.786 + c.top : 0; };
  /** 고른 자리에 맞춘 높이와 크기. 큰 키와 솟은 머리, 높은 모자도 잘리지 않게 (몸을 지은 다음 한 번 더 부른다) */
  function aim(h) {
    const V = VIEWS[h.name], k = h.tall, top = Math.max(1.95, hatTop() + 0.04);
    goal.y = V.y * (V.scale ? k : 1); goal.h = V.h * (V.scale ? k : 1);
    if (V === VIEWS.body && k * top > goal.h - 0.1) { goal.h = k * top + 0.1; goal.y = goal.h / 2 - 0.1; }
    if (V === VIEWS.head && k * top > goal.y + goal.h / 2) { const low = goal.y - goal.h / 2; goal.h = k * top - low; goal.y = low + goal.h / 2; }
    goal.x = V.x || 0; goal.tall = k;
  }

  /** 마지막에 부탁받은 몸을 짓는다. 짓는 동안 더 부탁받으면 가운데 것은 건너뛴다 */
  async function build() {
    if (busy) return;
    busy = true;
    try {
      while (want && want.key !== have) {
        const w = want, r = renderer(), warn = (m) => console.warn('[hk:chars] ' + m);
        if (!r || !ctx.chars) break;
        const built = await genericModel(w.def, { assets: ctx.assets, colors: w.colors, slotRole: w.role, warn });
        if (!built) break;
        await breathe();
        const next = ctx.chars._makeActor(built, w.def, w.colors, -1);
        stand(next);
        next.uniforms.uRim.value = 0.22; next.uniforms.uRimColor.value.set(0.82, 0.9, 1);
        if (next.outline) next.outline.visible = false;
        if (next.blob) next.blob.visible = false;
        next.root.position.set(0, 0, 0);
        if (!actor) { await breathe(); await compile(next.root); }     // 처음 한 번: 셰이더가 다 될 때까지 다른 일을 막지 않는다
        drop();
        actor = next; have = w.key;
        spin.add(actor.root);
        if (face) { aim(face); if (on) frameUp(false); }
        if (!face) { if (!bin) bin = setTimeout(clear, KEEP_MS); break; }
        wake();
        if (on) begin().catch((e) => warn('look room play: ' + (e && e.message ? e.message : e)));
      }
    } finally { busy = false; }
  }

  function clear() {
    clearTimeout(bin); bin = 0;
    if (face) return;
    want = null;
    for (const m of mates) { spin.remove(m.actor.root); m.actor.dispose(); }
    mates.length = 0; mateKey = ''; mateJob += 1;
    if (out) out.dispose();
    out = null; outP = null;
    drop();
    show = null; ballP = null; ballN += 1;
    if (ball) { ball.dispose(); ball = null; }
    if (rt) { rt.dispose(); rt = null; px = null; img = null; }
  }

  /** 새 화면의 캔버스. 앞의 손잡이는 마지막 그림을 단 채 남는다 (사라지는 화면) */
  function open() {
    clearTimeout(bin); bin = 0; still = false;
    const el = document.createElement('canvas');
    el.width = el.height = 1;                                   // 모양(클래스)은 부른 화면이 붙인다
    const h = {
      el, o: {}, view: '', def: null, cw: 0, ch: 0, yaw: 0,
      /** def = { look, build, height(m), role, no, nameEn, club }, o = { view: 'body' | 'head' | 'feet' | 'shoe' | 'tall', calm, ruler: { color, font } | null } */
      show(def, o = {}) {
        face = h; h.o = o; h.def = def;
        const fresh = !actor || !h.view;
        h.name = o.view === 'arm' && o.side === 'L' ? 'armL' : VIEWS[o.view] ? o.view : 'body'; h.tall = (def.height || 1.8) / 1.8;
        aim(h);
        const V = VIEWS[h.name];
        if (h.view !== h.name) goal.yaw = V.yaw + 360 * Math.round((cur.yaw - V.yaw) / 360);
        h.view = h.name;
        if (fresh) Object.assign(cur, goal, { yaw: goal.yaw - (o.calm ? 0 : 50) });      // 들어설 때 몸을 돌려 앞을 본다
        if (on) frameUp(fresh);
        const club = def.club ? getClub(def.club) : null, colors = club ? { primary: club.colors[0], secondary: club.colors[1], accent: club.colors[1] } : { primary: '#F2F2F2', secondary: '#8FA3C8' };
        const role = def.role === 'GK' ? 'GK' : 'FIELD';
        if (role === 'GK' && ctx.data.keeperColor) { const c = ctx.data.keeperColor(def.club || '', [colors.primary], [colors.secondary]); if (c) colors.keeper = c; }
        want = { key: genericKey(def, colors, role), def, colors, role };
        // 보는 자리가 그대로면 옛 몸을 한 장 더 그리지 않는다: 그 그림을 받는 동안 새 몸이 기다린다 (build 가 끝나면 스스로 깨운다)
        if (want.key === have) wake(); else { if (actor && ['y', 'h', 'x', 'yaw', 'tall'].some((n) => goal[n] !== cur[n])) wake(); build().catch((e) => console.warn('[hk:chars] look room: ' + (e && e.message ? e.message : e))); }
      },
      /** 스타일 상점의 미리 보기 (STYLE_SPEC 4.4): 고른 동작을 되풀이한다. o = { shelf, id, kick: 한 가지 슛만 | null, onKick(종류) } · null = 멈추고 서 있는다 */
      play(o) {
        if (face !== h) return;
        if (o && o.shelf === 'abil' && !ABIL[o.id]) o = ABIL_SHOT[o.id] ? { shelf: 'shot', id: 'sh_basic', kick: ABIL_SHOT[o.id], onKick: o.onKick } : null;
        if (!o || !STAGES[o.shelf]) {
          if (!on) return;
          on = null; live = false; slow = 0; cost = 0; seen = 0; outside(false);
          if (actor) { stand(actor); actor.st = null; }
          if (ball) ball.object.visible = false;
          wake();
          return;
        }
        const turned = !on || on.id !== o.id || on.shelf !== o.shelf;
        on = { shelf: o.shelf, id: o.id, kick: o.kick || null, onKick: o.onKick || null };
        frameUp(turned);
        if (ctx.chars) { ctx.chars.ensureLib(); loadBall(); }                 // 무엇을 고르든 다음 것이 바로 나오게 함께 받아 둔다
        if (actor && have === (want && want.key)) begin().catch((e) => console.warn('[hk:chars] look room play: ' + (e && e.message ? e.message : e)));
      },
      abil: true,
      /** '경기에서 보기'. o = { slot, id } | null */
      match(o) { h.play(o ? { shelf: 'match', id: { kt: 'kt', hd: 'hd', bt: 'bt' }[o.slot] || 'me' } : null); },
      turn(deg) { if (face !== h) return; goal.yaw += deg; cur.yaw = goal.yaw; wake(); },
      /** 손을 뗀 뒤 조금 더 돈다 */
      fling(deg) { if (face !== h || h.o.calm) return; goal.yaw += Math.max(-120, Math.min(120, deg)); wake(); },
      close() { hands.delete(h); if (eye) eye.unobserve(el); if (face !== h) return; face = null; on = null; live = false; if (actor) actor.st = null; cancelAnimationFrame(raf); raf = 0; clearTimeout(bin); bin = setTimeout(clear, KEEP_MS); },
    };
    hands.add(h); if (eye) eye.observe(el);
    return h;
  }
  return { open, info: () => ({ actor: !!actor, rt: !!rt, face: !!face }) };
}

export function openLookRoom(ctx) { room = room || createRoom(ctx); return room.open(); }
export const warmLookRoom = (ctx) => Promise.all([loadGeneric(ctx.assets), loadMen(ctx.assets, []).finally(doneMen)]).then(([ok]) => ok);
export const lookRoomInfo = () => (room ? room.info() : null);
