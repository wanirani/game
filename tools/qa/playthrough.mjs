// 자동 플레이스루: 스테이지 입구에서 보스 방까지 실제 키보드 입력으로 방을 차례로 지나 보스를 쓰러뜨리고 결과 화면까지 간다.
//
//   node tools/qa/playthrough.mjs [--only s03,s14] [--god] [--char kael] [--preset 3|4] [--jobs 2] [--room-timeout 120]
//                                 [--boss-timeout 240] [--room r2] [--wall-cap 15] [--out dir] [--json]
//
// 시작: 아케이드 '스테이지 연습' (?scene=practice&stage=…&preset=…) — 강한 헌터 등급(LEVEL_PRESETS; 2부는 '이계의 순례자' = 4,
//   meta.konami 로 연다), 이야기 대사 없음. 루프는 lib/step.mjs freeze 로 멈추고 한 스텝(1/60초)씩 돌린다 (결정적·빠름).
// 입력: lib/server.mjs KEY 와 같은 키를 page.keyboard(CDP)로 누른다 — input.js 리스너를 거치는 진짜 입력 경로.
// 길찾기: lib/nav.mjs — 방 타일 격자 + moveBody 복제로 점프·낙하 매크로 결과를 굴려 만든 그래프, 목표(다음 방 출구·문·보스 경기장)
//   까지 남은 비용. 실행은 닫힌 고리: 매 착지마다 지금 상태로 다시 굴려 보고(검증) 어긋나면 그 간선에 벌점 → 다시 계획.
// 모드: --god = 매 스텝 무적(buffs.invincible)·체력 채움 (순수 이동·진행 검사). 기본 = 정상 피해, 사망·피해·시간 기록
//   (목숨은 줄면 다시 채워 뒷방을 계속 본다 — 사망 수는 그대로 센다).
// 기믹: 이동·붕괴 발판(표본 노드·예측 검증) · 거울 스위치(길이 없으면 ▲) · 심장 박동(낙관적 계획 + 박자 예측 검증·대기) ·
//   깊은 물(헤엄 칸) · 상승 기류(시뮬레이터) · 바람(돌풍 전 남은 시간 확인·버티기) · 부서지는 벽(옆에서 공격). 보스전은 단순 근접 + 스킬.
// 방 제한 시간(게임 시간)을 넘기면 stuck: 스크린샷·위치·결정 기록(trace) 후 world.gotoRoom(다음 방) 으로 옮겨 나머지를 계속 본다.
//   diagnosis: route-planned = 계획기는 길을 찾았는데 못 지남 (봇 한계 의심 — --room rX --room-timeout 600 으로 길게 확인)
//              no-route = 길을 못 찾음 (맵·기믹 결함 후보) · boss = 보스전이 끝나지 않음.
// 출력: /tmp/claude-0/qa/playthrough/<시각>[-god]/report.json · stuck_*.png · 콘솔 표 · --json 이면 마지막 줄에 요약 JSON.
import fs from 'node:fs';
import path from 'node:path';
import { openEnv, KEY } from './lib/server.mjs';
import { freeze } from './lib/step.mjs';
import { STAGES, STAGE_ORDER } from '../../src/data/stages.js';
import { Grid, heroModel, RoomNav, simulate, macroById, MACROS, platObjects, TILE } from './lib/nav.mjs';

// ── 인자 ──
const argv = process.argv.slice(2);
const flag = (k) => argv.includes('--' + k);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const GOD = flag('god');
const ONLY = opt('only', null)?.split(',').map((s) => s.trim()).filter(Boolean) ?? null;
const CHAR = opt('char', 'kael');
const PRESET_ARG = opt('preset', null);
const ROOM_ARG = opt('room', null);
const JOBS = Math.max(1, +opt('jobs', 2));
const ROOM_TIMEOUT = +opt('room-timeout', 120) * 60;     // 프레임
const BOSS_TIMEOUT = +opt('boss-timeout', 240) * 60;
const VERBOSE = flag('verbose');
const WALL_CAP = +opt('wall-cap', 15) * 60000;   // 스테이지 하나의 실시간 상한 (ms)
const STAMP = new Date().toISOString().replace(/[-:]/g, '').replace(/\..*/, '').replace('T', '-');
const OUT = opt('out', `/tmp/claude-0/qa/playthrough/${STAMP}${GOD ? '-god' : ''}`);
const stages = ONLY ?? STAGE_ORDER;
{
  const bad = stages.filter((s) => !STAGES[s] || !STAGE_ORDER.includes(s));
  if (bad.length) { console.error(`모르는 스테이지: ${bad.join(', ')} (가능: ${STAGE_ORDER.join(',')})`); process.exit(2); }
}
fs.mkdirSync(OUT, { recursive: true });
const log = (...a) => { if (VERBOSE) console.log(...a); };

// ── 방 경로: 시작 방 → 보스 방 (출구·문 그래프 BFS) ──
function roomLinks(stage, rid) {
  const r = stage.rooms[rid], out = [];
  for (const [k, d] of [['exitRight', 'R'], ['exitLeft', 'L'], ['exitUp', 'U'], ['exitDown', 'D']]) if (r[k]) out.push({ to: r[k], via: d });
  const nD = r.map.join('').split('D').length - 1;
  for (let i = 0; i < nD; i++) { const t = r.doors?.[i] ?? r.next; if (t && !String(t).startsWith('scene:')) out.push({ to: t, via: 'door', door: i }); }
  return out;
}
function routeFrom(stage, from) {
  const bossRoom = Object.keys(stage.rooms).find((k) => stage.rooms[k].boss) ?? 'boss';
  const prev = new Map([[from, null]]), q = [from];
  while (q.length) {
    const n = q.shift();
    if (n === bossRoom) break;
    for (const l of roomLinks(stage, n)) if (stage.rooms[l.to] && !prev.has(l.to)) { prev.set(l.to, { n, l }); q.push(l.to); }
  }
  if (!prev.has(bossRoom)) return null;
  const path = [];
  for (let n = bossRoom; n; n = prev.get(n)?.n) path.unshift(n);
  return path;
}
/** 이 방에서 next 로 가는 방법 → {exits:{R..}, door:index|null} */
function linkTo(stage, rid, next) {
  const ls = roomLinks(stage, rid).filter((l) => l.to === next);
  const exits = {}; let doors = [];
  for (const l of ls) { if (l.via === 'door') doors.push(l.door); else exits[l.via] = true; }
  return { exits, doors };
}

// ── 페이지 도우미 (freeze 뒤 설치) ──
function installHelper() {
  const g = window.__game;
  const P = window.__pt = {
    god: false, deaths: 0, wasDead: false, airborne: false, landed: false, lives: 0, hurt: 0,
    gameplay() { const t = g.top?.name; return t === 'practice' || t === 'stage'; },
    refill() {
      const w = g.world, p = w?.player;
      if (!p) return;
      if (P.god) { p.buffs.invincible = 9999; if (!p.dead && p.hp < p.stats.hp) p.hp = p.stats.hp; if (w.gimmickOf?.('deep')) { const d = w.gimmickOf('deep'); d.air = 100; } }
      if (w.run && w.run.lives < 2) { w.run.lives = 3; P.lives++; }
    },
    hb(e) { try { const r = e.hurtbox?.() ?? e; return r ? { x: r.x, y: r.y, w: r.w, h: r.h } : null; } catch { return { x: e.x, y: e.y, w: e.w, h: e.h }; } },
    grid() {
      const w = g.world, m = w.map;
      const wind = w.gimmickOf?.('wind');
      const doors = w.entities.filter((e) => e.constructor?.name === 'Door' || (e.kind === 'prop' && 'target' in e && e.h === 96 && e.w === 48)).map((d) => ({ tx: Math.round(d.x / 48), ty: Math.round((d.y + d.h) / 48) - 1, target: d.target }));
      const switches = w.entities.filter((e) => e.def?.id === 'mirror_switch').map((e) => ({ tx: Math.round(e.x / 48), ty: Math.round((e.y + e.h) / 48) - 1 }));
      return { stage: w.stage.id, room: w.roomId, w: m.w, h: m.h, tiles: Array.from(m.tiles), openL: m.openLeft, openR: m.openRight, version: m.version,
        liquid: w.liquid, deep: !!w.gimmickOf?.('deep'), updraft: wind ? [...(wind.updraft || [])] : [], arenaX: w.room?.boss ? (w.arenaX ?? null) : null,
        doors, switches, gimmicks: (w.gimmick?.members || []).map((x) => x.kind), revealed: m.revealed?.size ?? 0, phase: (m.phaseTiles || []).map((t) => t.idx) };
    },
    plats() {
      return (g.world?.platforms || []).filter((p) => !p.dead).map((p) => p.constructor?.name === 'CrumblePlatform' || 'state' in p
        ? { kind: 'F', x: p.x, y: p.y, w: p.w, h: p.h, ox: p.ox, oy: p.oy, state: p.state, st: p.st, fallV: p.fallV ?? 0 }
        : { kind: p.vertical ? 'V' : 'M', x: p.x, y: p.y, w: p.w, h: p.h, ox: p.ox, oy: p.oy, range: p.range, speed: p.speed, dir: p.dir, vertical: !!p.vertical, vx: p.vx || 0, vy: p.vy || 0 });
    },
    obs(full = false) {
      const w = g.world, p = w?.player, b = w?.boss;
      const o = { f: g.frame, top: g.top?.name ?? null, scenes: g.scenes.map((s) => s.name).join('>'), room: w?.roomId ?? null, stage: w?.stage?.id ?? null,
        trans: !!w?.transitioning || (g.fade?.dir ?? 0) !== 0, cut: !!w?.cutscene, deaths: P.deaths, lives: P.lives, landed: P.landed,
        cleared: !!w?.cleared, arena: !!w?.arena, ver: w?.map?.version ?? 0, revealed: w?.map?.revealed?.size ?? 0,
        dmg: w?.run?.damageTaken ?? 0, rtime: w?.run?.time ?? 0, gt: w?.time ?? 0 };
      if (p) {
        const pi = p.platform ? (w.platforms || []).indexOf(p.platform) : -1;
        o.p = { x: p.x, y: p.y, w: p.w, h: p.h, vx: p.vx, vy: p.vy, og: !!p.onGround, hp: p.hp, mhp: p.stats?.hp, mp: p.mp, dead: !!p.dead, hurt: p.hurtT > 0,
          air: p.airJumpsLeft, facing: p.facing, move: !!p.move, plat: pi, platRef: pi >= 0 ? { ox: p.platform.ox, oy: p.platform.oy, x: p.platform.x, y: p.platform.y } : null,
          sprint: !!p.sprinting, jumpCut: !!p.jumpCut, reach: p.stats?.reach ?? 0 };
      }
      if (b) o.boss = { ...(P.hb(b) || {}), hp: b.hp, mhp: b.stats?.maxHp ?? b.maxHp, dead: !!b.dead, dying: b.dying > 0, pending: !!b.pendingBoss, id: b.def?.id ?? b.id, active: !!w.bossActive };
      const wind = w?.gimmickOf?.('wind');
      // windRem = 돌풍(밀기)까지 남은 시간. 'off' 뒤에는 경고(warn, 밀지 않음)가 한 번 더 있다.
      // auto:false (보스가 돌풍을 부르는 방 — s17 지즈·s21 아르겐 둥지): 'off' 는 남은 시간 0 에 멈춰 있지만 돌풍은 오지 않는다 → 무한대로 본다
      // (0 으로 두면 doMacro 의 wind-wait 가 경기장 앞 점프를 영영 미룬다 — s21 보스방 정지)
      if (wind) {
        const rem = Math.max(0, (wind.dur ?? 0) - (wind.pt ?? 0));
        o.wind = wind.phase; o.windDir = wind.dir;
        o.windRem = wind.phase !== 'off' ? rem : wind.auto === false && !wind.single ? 99 : rem + (+wind.params?.warn || 0);
      }
      const hb = w?.gimmickOf?.('heartbeat');
      if (hb) { o.hb = { rem: Math.max(0, hb.beat - hb.timer), beat: hb.beat, idx: hb.beatIndex }; if (full) o.hb.cells = hb.cells.map((c) => [c.idx, c.even]); }
      if (p && w) {
        const foes = [];
        for (const e of w.entities) {
          if (e.dead || e === b || e.kind !== 'enemy' || e.pendingBoss) continue;
          const r = P.hb(e); if (!r) continue;
          const dx = r.x + r.w / 2 - (p.x + p.w / 2), dy = r.y + r.h / 2 - (p.y + p.h / 2);
          if (Math.abs(dx) < 420 && Math.abs(dy) < 300) foes.push({ ...r, dx, dy, hp: e.hp });
        }
        foes.sort((a, c) => Math.abs(a.dx) - Math.abs(c.dx));
        o.foes = foes.slice(0, 6);
        // 부서지는 벽(B/H/K)
      }
      if (g.top?.name === 'arcadeResults') { const r = g.top.res || {}; o.res = { cleared: !!r.cleared, title: r.title, time: r.time, rank: r.rank, score: r.score }; }
      if (full) o.plats = P.plats();
      return o;
    },
    /** n 스텝. stop: {land, room, scene, dead} 조건이면 일찍 멈춤 */
    run(n, stop = {}) {
      const w0 = g.world, room0 = w0?.roomId;
      P.landed = false;
      let i = 0;
      for (; i < n; i++) {
        P.refill();
        if (g.world?.player?.fm) g.world.player.fm.runHeldT = 0;   // 계속 달리면 저절로 질주가 된다(SPRINT.holdAfter) — 길찾기 모델은 달리기 속도라서 막는다
        window.__qaStep(1, false);
        const w = g.world, p = w?.player;
        if (p) {
          if (p.dead && !P.wasDead) P.deaths++;
          P.wasDead = !!p.dead;
          if (!p.onGround) P.airborne = true;
          else if (P.airborne) { P.airborne = false; P.landed = true; }
        }
        if (stop.room && (g.world !== w0 || g.world?.roomId !== room0)) break;
        if (stop.scene && !P.gameplay()) break;
        if (stop.dead && p?.dead) break;
        if (stop.land && P.landed) break;
        if (stop.trans && (w?.transitioning || (g.fade?.dir ?? 0) !== 0)) break;
      }
      return P.obs(!!stop.full);
    },
    render() { try { g.__qaRender.call(g); } catch (e) { console.error(e); } },
  };
}

// ── 한 스테이지 ──
async function playStage(env, stageId) {
  const stage = STAGES[stageId];
  const preset = PRESET_ARG != null ? +PRESET_ARG : (stage.part === 2 || STAGE_ORDER.indexOf(stageId) >= 13 ? 4 : 3);
  const url = `index.html?scene=practice&stage=${stageId}&preset=${preset}&char=${CHAR}&diff=normal`;
  const rep = { stage: stageId, name: stage.name, mode: GOD ? 'god' : 'normal', preset, char: CHAR, url, rooms: [], deaths: 0, livesRefilled: 0, damage: 0,
    bossTime: null, clear: null, errors: [], botLimits: [], wallMs: 0, gameTime: 0 };
  const t0 = Date.now();
  const s = await env.page({ viewport: { width: 1280, height: 720 } }, url, { settings: { quality: 'low', autoSprint: false, screenShake: false }, storage: { bloodnocturne_meta: { konami: true } } });
  const held = new Set();
  const lastUp = {}, lastDown = {};
  let frame = 0;   // 우리 쪽 프레임 계수 (키 타이밍)
  const keys = async (want) => {
    for (const k of [...held]) if (!want[k]) { await s.page.keyboard.up(KEY[k]); held.delete(k); lastUp[k] = frame; }
    for (const [k, v] of Object.entries(want)) if (v && !held.has(k)) { await s.page.keyboard.down(KEY[k]); held.add(k); lastDown[k] = frame; }
  };
  const setKey = async (k, v) => {
    if (v && !held.has(k)) { await s.page.keyboard.down(KEY[k]); held.add(k); lastDown[k] = frame; }
    else if (!v && held.has(k)) { await s.page.keyboard.up(KEY[k]); held.delete(k); lastUp[k] = frame; }
  };
  const run = async (n, stop = {}) => { const o = await s.eval(([n, stop]) => window.__pt.run(n, stop), [n, stop]); frame = o.f; return o; };
  const tap = async (k, n = 2, after = 2) => { await setKey(k, true); await run(n); await setKey(k, false); return run(after); };
  /** 질주(두 번 톡) 방지: 짧게 누른 방향을 떼고 15 프레임 안에 다시 누르지 않는다 */
  const sprintSafe = async (k) => {
    if (!(k === 'left' || k === 'right') || held.has(k)) return;
    const since = frame - (lastUp[k] ?? -999), dur = (lastUp[k] ?? -999) - (lastDown[k] ?? -999);
    if (since < 16 && dur < 20) await run(16 - since);
  };
  try {
    await s.waitGame('!!g.world?.player && (g.top?.name === "practice" || g.top?.name === "stage")', 90000);
    await freeze(s.page);
    await s.eval(installHelper);
    await s.eval((god) => { window.__pt.god = god; }, GOD);
    let obs = await run(30);
    // --room r2: 그 방부터 (stuck 확인용 — 방 하나를 길게 돌려 본다)
    if (ROOM_ARG && stage.rooms[ROOM_ARG] && obs.room !== ROOM_ARG) { await s.eval((r) => window.__game.world.gotoRoom(r), ROOM_ARG); obs = await run(40); rep.startRoom = ROOM_ARG; }
    const info = await s.eval(() => { const p = window.__game.world.player; return { w: p.w, h: p.h, speed: p.moveProfile(null).speed, jump: p.jumpVel(), airJumps: p.maxAirJumps(), wallJump: !!p.ch.move.wallJump, lv: p.hero.level }; });
    rep.hero = info;
    const hero = heroModel(info);
    let route = routeFrom(stage, obs.room);
    rep.route = route;
    let room = null, R = null, nav = null, gsnap = null, gridVer = -1, nextRoom = null, phaseRoom = false;
    const visited = [];
    let bossStart = null, resultWait = 0, dmgLast = 0;
    const finishRoom = (status, extra = {}) => {
      if (!R || R.status) return;
      R.status = status; R.frames = frame - R.f0; R.time = +(R.frames / 60).toFixed(1);
      R.deaths = obs.deaths - R.d0; R.damage = Math.round((obs.p ? obs.dmg : dmgLast) - R.dmg0);
      Object.assign(R, extra);
      if (R.deaths > 0 && status === 'ok') R.status = 'died';
    };
    const enterRoom = async () => {
      room = obs.room;
      visited.push(room);
      if (!route?.includes(room)) route = routeFrom(stage, room);
      const i = route ? route.indexOf(room) : -1;
      nextRoom = i >= 0 && i < route.length - 1 ? route[i + 1] : null;
      R = { room, next: nextRoom, f0: frame, d0: obs.deaths, dmg0: obs.dmg, status: null, replans: 0, macros: 0, fails: 0, notes: [] };
      rep.rooms.push(R);
      await rebuild();
    };
    let navKey = null;
    const rebuild = async () => {
      gsnap = await s.eval(() => window.__pt.grid());
      gridVer = gsnap.version + ':' + gsnap.revealed;
      const real = new Grid(gsnap);
      // 심장 박동(z/Z)은 저절로 바뀐다 → 계획은 낙관적 합집합 (세로 줄 = 빈칸, 가로 줄 = 발판), 실행 때 지금 격자로 검증하고 기다린다
      let grid = real;
      phaseRoom = gsnap.gimmicks.includes('heartbeat') && gsnap.phase.length > 0;
      if (phaseRoom) {
        grid = new Grid(gsnap);
        const ph = new Set(gsnap.phase), W = gsnap.w;
        for (const i of ph) grid.tiles[i] = ph.has(i - W) || ph.has(i + W) ? 0 : 1;
      }
      const goal = { exits: {}, door: null, arenaTx: null };
      if (stage.rooms[room]?.boss) goal.arenaTx = gsnap.arenaX != null ? Math.floor(gsnap.arenaX / TILE) : null;
      else if (nextRoom) {
        const l = linkTo(stage, room, nextRoom);
        goal.exits = l.exits;
        const d = gsnap.doors.filter((x) => x.target === nextRoom);
        if (d.length) goal.door = d[0];
      }
      const key = `${room}|${grid.hash()}|${JSON.stringify(goal)}`;
      if (nav && navKey === key) { nav.real = real; return; }
      navKey = key;
      const plats = platObjects((await s.eval(() => window.__pt.plats())));
      nav = new RoomNav(grid, hero, goal, { plats, god: GOD });
      nav.real = real;
      nav.liquidHurts = gsnap.liquid !== 'water' && gsnap.liquid !== 'deep';
      R.goal = goal; R.gimmicks = gsnap.gimmicks;
    };
    const trace = (what) => { (R.trace ??= []).push(`${frame - R.f0}:${what}`); if (R.trace.length > 40) R.trace.shift(); };
    const shot = async (name) => { await s.eval(() => window.__pt.render()); const f = path.join(OUT, name); await s.screenshot(f); return f; };
    const stuck = async (reason) => {
      const f = await shot(`stuck_${stageId}_${room}.png`);
      const p = obs.p || {};
      // 진단: 계획기가 목표까지 길을 찾았으면 실행(봇) 한계 의심, 못 찾았으면 맵·기믹 확인 대상 (결함 후보)
      const diagnosis = isBoss(room) ? 'boss' : nav?.goalHit ? 'route-planned' : 'no-route';
      finishRoom('stuck', { reason, pos: { x: Math.round(p.x), y: Math.round(p.y), tx: Math.floor((p.x + p.w / 2) / TILE), fy: Math.round((p.y + p.h) / TILE), og: p.og }, shot: f,
        reached: nav?.reached?.size ?? 0, goalReachable: !!nav?.goalHit, trail: R.trail?.slice(-12), trace: R.trace?.slice(-25), diagnosis, h: nav ? nav.hOf(nav.nodeOf(p, p.plat ?? -1)) : null });
      await keys({});
      if (nextRoom) {
        await s.eval((n) => window.__game.world.gotoRoom(n), nextRoom);
        obs = await run(40);
        return true;
      }
      return false;
    };

    function isBoss(r) { return !!stage.rooms[r]?.boss; }
    const isOverlay = (t) => t && !['practice', 'stage', 'arcadeResults', 'loading'].includes(t);
    let overlayN = 0, fightT = 0, swimT = 0, waitN = 0, noNode = 0, airN = 0, fnav = null, fnavKey = null, fightStall = 0, lastFightX = null;
    const bossTarget = (b, p) => {
      const g = nav.real, side = Math.sign((p.x + p.w / 2) - (b.x + b.w / 2)) || -1;
      for (const off of [b.w / 2 + 40, b.w / 2 + 90, b.w / 2 + 140, -(b.w / 2 + 40)]) {
        const tx = Math.floor((b.x + b.w / 2 + side * off) / TILE);
        for (let fy = Math.max(2, Math.floor((b.y + b.h) / TILE) - 3); fy < g.h; fy++) if (nav.standable(tx, fy)) return { tx, fy };
      }
      return null;
    };
    for (let iter = 0; iter < 400000; iter++) {
      if (Date.now() - t0 > WALL_CAP) { rep.errors.push(`HARNESS 스테이지 실시간 상한 ${WALL_CAP / 60000}분 초과`); if (R && !R.status) await stuck('실시간 상한 초과'); break; }
      // ── 결과 화면 ──
      if (obs.res || obs.top === 'arcadeResults') {
        rep.clear = obs.res;
        if (R && !R.status) finishRoom(obs.res?.cleared ? 'ok' : 'died');
        break;
      }
      // ── 대사·보스 소개·일시정지 등 겹친 장면 ──
      if (isOverlay(obs.top)) {
        overlayN++;
        await keys({});
        const k = obs.top === 'bossIntro' ? 'jump' : obs.top === 'arcadePause' || obs.top === 'pause' ? 'menu' : 'enter';
        await tap(k, 2, 6);
        obs = await run(4);
        if (overlayN > 400) { rep.errors.push(`겹친 장면 '${obs.top}' 이 닫히지 않음`); break; }
        continue;
      }
      if (obs.top === 'loading' || !obs.p) { obs = await run(10); continue; }
      dmgLast = obs.dmg;
      // ── 방 바뀜 ──
      if (obs.room !== room) {
        if (R && !R.status) finishRoom(R.next === obs.room || !R.next ? 'ok' : 'ok', { exitTo: obs.room });
        await keys({});
        await enterRoom();
        noNode = 0; waitN = 0;
        continue;
      }
      if (obs.trans) { obs = await run(6, { room: true }); continue; }
      if (obs.p.dead) { await keys({}); obs = await run(20, { room: true }); continue; }
      rep.gameTime = obs.rtime;
      const isBossRoom = !!stage.rooms[room]?.boss;
      // ── 시간 제한 ──
      const inRoom = frame - R.f0;
      if (isBossRoom && obs.boss && bossStart == null) bossStart = frame;
      if (isBossRoom && obs.cleared) {
        if (rep.bossTime == null && bossStart != null) rep.bossTime = +((frame - bossStart) / 60).toFixed(1);
        await keys({});
        obs = await run(30);
        if (++resultWait > 60) { finishRoom('stuck', { reason: '보스 격파 뒤 결과 화면이 열리지 않음' }); rep.errors.push('NORESULT 보스 격파 후 30초 동안 결과 화면 없음'); break; }
        continue;
      }
      if (isBossRoom && bossStart != null && frame - bossStart > BOSS_TIMEOUT) {
        const b = obs.boss;
        await stuck(`보스전 ${BOSS_TIMEOUT / 60}초 안에 끝나지 않음 (boss=${b?.id} hp=${Math.round(b?.hp)}/${Math.round(b?.mhp)} pending=${b?.pending} active=${b?.active})`);
        break;
      }
      if (!isBossRoom && inRoom > ROOM_TIMEOUT) {
        if (!(await stuck(`방 제한 시간 ${ROOM_TIMEOUT / 60}초 초과`))) break;
        continue;
      }
      if (isBossRoom && bossStart == null && inRoom > ROOM_TIMEOUT) { await stuck('보스 경기장에 닿지 못함'); break; }
      // ── 격자 바뀜 (위상 타일·부서진 벽·드러난 가짜 벽) ──
      if (obs.ver + ':' + obs.revealed !== gridVer) { await rebuild(); }
      // ── 보스전 ──
      if (isBossRoom && (obs.arena || obs.boss)) {
        fightT++;
        const bb = obs.boss, p = obs.p;
        if (bb && bb.active && !bb.pending && !obs.cut && p.og && !bb.dead) {
          const dx = bb.x + bb.w / 2 - (p.x + p.w / 2);
          const reach = 70 + (p.reach || 0) + bb.w / 2;
          if (Math.abs(dx) > reach * 1.1 && (fightStall > 20 || nav.real.solid(Math.floor((p.x + p.w / 2) / TILE) + Math.sign(dx), Math.round((p.y + p.h) / TILE) - 1))) {
            // 보스까지 걸어서 못 감 (기둥·턱): 보스 옆 바닥 칸을 목표로 길찾기
            const tgt = bossTarget(bb, p);
            if (tgt) {
              const key = `${tgt.tx},${tgt.fy}`;
              if (!fnav || fnavKey !== key) { fnav = new RoomNav(nav.grid, hero, { exits: {}, door: { tx: tgt.tx, ty: tgt.fy - 1 }, arenaTx: null }, { god: GOD }); fnav.real = nav.real; fnavKey = key; }
              const fnode = fnav.nodeOf({ ...p, onGround: p.og }, -1);
              if (fnode != null && !fnav.isGoal(fnode)) {
                let hh = fnav.hOf(fnode);
                if (!Number.isFinite(hh) || fnav.dirty) hh = fnav.plan(fnode);
                if (Number.isFinite(hh)) { const sv = nav; nav = fnav; try { obs = await navStep(fnode, hh); } finally { nav = sv; } fightStall = 0; continue; }
              }
            }
          }
          if (Math.abs(dx) > reach && Math.abs(p.x - (lastFightX ?? -1)) < 1) fightStall++; else fightStall = 0;
          lastFightX = p.x;
        }
        obs = await fight(obs);
        continue;
      }
      // ── 적 (정상 모드) ──
      if (!GOD && obs.p.og && obs.foes?.length) {
        const f = obs.foes.find((e) => Math.abs(e.dx) < (e.w / 2 + 70 + (obs.p.reach || 0)) && Math.abs(e.dy) < 90);
        if (f) {
          const dir = Math.sign(f.dx) || obs.p.facing;
          if (dir !== obs.p.facing) { await keys({ [dir > 0 ? 'right' : 'left']: true }); obs = await run(1); }
          await keys({});
          obs = await tap('attack', 2, 6);
          continue;
        }
      }
      // ── 깊은 물: 헤엄 ──
      const node = nav.nodeOf({ ...obs.p, onGround: obs.p.og }, obs.p.plat);
      if (!obs.p.og && !(typeof node === 'string' && node[0] === 'W')) {
        // 공중 (넉백·바람·발판에서 떨어짐): 키를 놓고 착지까지
        trace(`air ${Math.round(obs.p.x)},${Math.round(obs.p.y)} vy=${Math.round(obs.p.vy)}`);
        airN++;
        if (airN > 3) {
          // 오래 떠 있음 (상승 기류 등): 지금 상태에서 가장 좋은 매크로
          const o = await s.eval(() => window.__pt.obs(true));
          let best = null, bc = Infinity;
          for (const mm of MACROS) { const rr = simFrom(mm, o), nn = landNode(rr); if (nn == null) continue; const c = hLand(nn) + rr.frames / 60; if (c < bc) { bc = c; best = mm; } }
          if (best) { trace(`air-mpc ${best.id}`); obs = await execMacro(best); airN = 0; continue; }
        }
        await keys({});
        obs = await run(30, { land: true, room: true, scene: true, dead: true });
        continue;
      }
      if (node == null) {
        // 격자상 설 곳이 아님 (가장자리·발판 끝): 조금씩 움직여 본다
        noNode++;
        await sprintSafe(noNode % 40 < 20 ? 'right' : 'left');
        await keys({ [noNode % 40 < 20 ? 'right' : 'left']: true });
        obs = await run(4, { room: true });
        await keys({});
        if (noNode % 10 === 0) obs = await tap('jump', 12, 20);
        continue;
      }
      noNode = 0; airN = 0;
      (R.trail ??= []);
      if (R.trail[R.trail.length - 1] !== node) { R.trail.push(node); if (R.trail.length > 40) R.trail.shift(); }
      let hNow = nav.hOf(node);
      if (!Number.isFinite(hNow) || !nav.h.size || nav.dirty) {
        hNow = nav.plan(node); R.replans++;
        if (!Number.isFinite(hNow)) {
          // 길 없음: 거울 스위치 · 부서지는 벽 · 기다리기(위상·발판)
          const acted = await unblock(node);
          if (!acted) { obs = await run(30, { room: true }); waitN++; }
          if (waitN > 12 && !R.noteNoPath) { R.noteNoPath = true; R.notes.push(`길 없음 (노드 ${nav.reached?.size}개 닿음)`); }
          continue;
        }
      }
      if (nav.isGoal(node)) {
        if (nav.goal.door) { await keys({}); obs = await tap('up', 3, 20); if (obs.room === room && !obs.trans) { obs = await run(10); R.notes.push('문 앞에서 ▲'); } continue; }
        // 보스 경기장: 오른쪽으로 걸어 들어간다
        await keys({ right: true }); obs = await run(6, { room: true }); continue;
      }
      // 바람: 돌풍 중에는 기다린다 (바람 반대쪽으로 버티기)
      if (obs.wind === 'on') {
        // 돌풍: 바람 반대쪽으로 버틴다 (바람 방향으로 걷는 길이면 그냥 걷는다)
        const bw = nav.best(node);
        if (!(bw?.e.walk != null && !bw.e.macro && Math.sign(bw.e.walk) === Math.sign(obs.windDir))) {
          trace('wind-resist');
          await keys({ [obs.windDir > 0 ? 'left' : 'right']: true }); obs = await run(4, { room: true }); continue;
        }
      }
      obs = await navStep(node, hNow);
    }

    // ── 보조 동작들 (클로저) ──
    async function align(x) {
      for (let k = 0; k < 40; k++) {
        const p = obs.p, dx = x - p.x;
        if (Math.abs(dx) <= 4 && Math.abs(p.vx) < 30) { await keys({}); return true; }
        if (!p.og) return false;
        const key = dx > 0 ? 'right' : 'left';
        if (Math.abs(dx) > 26) { await sprintSafe(key); await keys({ [key]: true }); obs = await run(2, { room: true }); }
        else if (Math.abs(dx) > 4 && Math.abs(p.vx) < 60) { await sprintSafe(key); await keys({ [key]: true }); obs = await run(1, { room: true }); await keys({}); obs = await run(3, { room: true }); }
        else { await keys({}); obs = await run(2, { room: true }); }
        if (obs.room !== room) return false;
      }
      await keys({});
      return false;
    }
    function simFrom(m, o) {
      const p = o.p;
      const st = { x: p.x, y: p.y, w: p.w, h: p.h, vx: p.vx, vy: p.vy, onGround: p.og, air: p.air, jumpCut: true };
      let flips = null;
      if (o.hb?.cells) { const at = []; for (let k = 0; k < 3; k++) at.push(Math.max(1, Math.round((o.hb.rem + k * o.hb.beat) * 60))); flips = { at, cells: o.hb.cells, beat0: o.hb.idx }; }
      return simulate(nav.real ?? nav.grid, hero, st, m, { plats: platObjects(o.plats || []), exits: nav.goal.exits || {}, flips });
    }
    function landNode(r) {
      if (r.end === 'exit') return 'EXIT';
      if (r.end !== 'land' && r.end !== 'swim') return null;
      return nav.nodeOf({ x: r.x, y: r.y, w: hero.w, h: hero.h, onGround: r.end === 'land', platRef: r.platRef }, r.platRef ? 0 : -1);
    }
    function hLand(n) { return n === 'EXIT' ? 0 : nav.hOf(n); }
    async function doMacro(node, e, hNow) {
      const m = macroById(e.macro);
      const onPlat = typeof node === 'string' && node[0] === 'P';
      const toPlat = typeof e.to === 'string' && e.to[0] === 'P';
      const dn = nav.decode(node);
      const crumble = !!dn && (nav.crumbleAt(dn.tx, dn.fy) || (phaseRoom && gsnap.phase.includes(dn.fy * nav.W + dn.tx)));
      if (!onPlat && !crumble && !(typeof node === 'string' && node[0] === 'W')) {
        const a = nav.anchor(node);
        if (!(await align(a.x))) { if (obs.room === room) { R.fails++; nav.penalize(node, e, 0.5); } return obs; }
      }
      // 질주 방지 대기 (정렬 탭 직후 같은 방향으로 출발하지 않게)
      const firstDir = m.events[0].k.right ? 'right' : m.events[0].k.left ? 'left' : null;
      if (firstDir) await sprintSafe(firstDir);
      let o = await s.eval(() => window.__pt.obs(true));
      let r = simFrom(m, o), ln = landNode(r);
      let chosen = m;
      const target = e.to === 'EXIT' ? 0 : nav.hOf(e.to);
      if (!(ln != null && hLand(ln) <= target + 0.35)) {
        // 지금 상태에서 다른 매크로가 더 나은가
        let best = null, bc = hNow - 0.2;
        for (const mm of MACROS) {
          const rr = simFrom(mm, o), nn = landNode(rr);
          if (nn == null || nn === node) continue;
          const c = hLand(nn) + rr.frames / 60;
          if (c < bc) { bc = c; best = mm; }
        }
        if (best) { chosen = best; }
        else {
          // 움직이는 발판을 기다린다
          trace(`verify-fail ${node} ${e.macro}->${e.to} got ${ln}`);
          if (crumble) { chosen = m; }
          else if (toPlat || onPlat || phaseRoom || o.plats?.some((p) => p.kind !== 'F')) { waitN++; obs = await run(3, { room: true }); if (waitN % 120 === 119) { nav.penalize(node, e, 2); nav.plan(node); } return obs; }
          else { R.fails++; nav.penalize(node, e, 3); nav.plan(node); R.replans++; return obs; }
        }
      }
      // 바람: 돌풍 전 남은 시간 안에 끝나지 않으면 기다린다
      if (o.wind && o.wind !== 'on' && !crumble) {
        const need = (r.frames ?? 60) / 60 + 0.15;
        if (o.windRem < need) { trace(`wind-wait ${o.wind} ${o.windRem?.toFixed(2)} need ${need.toFixed(2)}`); await keys({}); obs = await run(6, { room: true }); return obs; }
      }
      waitN = 0;
      trace(`macro ${node} ${chosen.id}->${chosen === m ? e.to : '?'}`);
      // 실행
      obs = await execMacro(chosen);
      await keys({});
      if (obs.room === room && obs.p) {
        const now = nav.nodeOf({ ...obs.p, onGround: obs.p.og }, obs.p.plat);
        const exp = chosen === m ? e.to : null;
        if (exp != null && now !== exp && exp !== 'EXIT') {
          R.fails++;
          if (!(Number.isFinite(nav.hOf(now)) && nav.hOf(now) < hNow)) nav.penalize(node, e, 2);
          nav.plan(now ?? node); R.replans++;
        }
      }
      return obs;
    }
    async function navStep(node, hNow) {
      const b = nav.best(node);
      if (!b) { nav.plan(node); R.replans++; return run(4); }
      const e = b.e;
      if (e.ride) { trace(`ride ${node}`); await keys({}); obs = await run(2, { room: true }); return obs; }
      if (e.swim) { trace(`swim ${node}->${e.to} [${e.swim}]`); obs = await swim(e); return obs; }
      if (e.walk != null && !e.macro) {
        const k = e.walk > 0 ? 'right' : 'left';
        trace(`walk ${node}->${e.to} h=${hNow.toFixed(1)}`);
        if (phaseRoom && e.to !== 'EXIT') {
          const d = nav.decode(e.to);
          const phaseFloor = gsnap.phase.includes(d.fy * nav.W + d.tx);
          if (!nav.real.floor(d.tx, d.fy) || nav.real.solid(d.tx, d.fy - 1) || nav.real.solid(d.tx, d.fy - 2) || (phaseFloor && (obs.hb?.rem ?? 9) < 0.5)) { await keys({}); obs = await run(4, { room: true }); return obs; }
        }
        await sprintSafe(k);
        await keys({ [k]: true });
        obs = await run(3, { room: true, dead: true });
        // 떨어졌거나 제자리면 다음 판단에서 다시 본다
        return obs;
      }
      // 매크로 간선: 정렬 → 검증 → 실행
      return doMacro(node, e, hNow);
    }
    async function execMacro(chosen) {
      R.macros++;
      const evs = chosen.events;
      let f = 0;
      const want = {};
      for (let i = 0; i < evs.length; i++) {
        Object.assign(want, evs[i].k);
        await keys({ ...want });
        const nextF = i + 1 < evs.length ? evs[i + 1].f : null;
        if (nextF == null) break;
        obs = await run(nextF - evs[i].f, { room: true, dead: true, scene: true, land: f > 0 });
        f = nextF;
        if (obs.room !== room || obs.p?.dead || !(obs.top === 'practice' || obs.top === 'stage') || obs.landed) break;
      }
      if (obs.room === room && !obs.p?.dead && !obs.landed) obs = await run(150, { land: true, room: true, dead: true, scene: true });
      await keys({});
      return obs;
    }
    async function swim(e) {
      const p = obs.p;
      const cx = p.x + p.w / 2, by = p.y + p.h;
      const n = e.to;
      let tx, ty;
      if (typeof n === 'string' && n[0] === 'W') { const i = +n.slice(1); tx = (i % nav.W) * TILE + TILE / 2; ty = (Math.floor(i / nav.W) + 0.55) * TILE; }
      else { const d = nav.decode(n); tx = d.tx * TILE + TILE / 2; ty = d.fy * TILE; }
      const want = {};
      if (tx - cx > 8) want.right = true; else if (tx - cx < -8) want.left = true;
      if (ty - by < -6) { if (p.vy > -60) { await keys({ ...want, jump: true }); obs = await run(1); } }
      else if (ty - by > 20) want.down = true;
      await keys(want);
      obs = await run(3, { room: true });
      await setKey('jump', false);
      if (++swimT % 600 === 0) { const cn = nav.nodeOf({ ...obs.p, onGround: obs.p.og }); if (cn != null) { nav.penalize(cn, e, 2); nav.plan(cn); } }
      return obs;
    }
    async function unblock(node) {
      // 거울 스위치: 닿는 노드에 스위치가 있으면 그리로 가서 ▲ (상태가 바뀌면 격자 버전이 바뀌어 다시 계획)
      if (gsnap.switches.length) {
        const sw = gsnap.switches.map((q) => nav.key(q.tx, q.ty + 1)).filter((k) => nav.reached?.has(k));
        if (sw.length) {
          const tgt = sw[(R.swi = (R.swi ?? -1) + 1) % sw.length];
          // 스위치를 목표로 잠시 바꿔서 그리로 간다
          const goal0 = nav.goal;
          nav.goal = { exits: {}, door: { tx: nav.decode(tgt).tx, ty: nav.decode(tgt).fy - 1 }, arenaTx: null };
          nav.edges.clear(); nav.h = new Map();
          let hh = nav.plan(node);
          for (let k = 0; k < 400 && Number.isFinite(hh) && hh > 0; k++) {
            const cur = nav.nodeOf({ ...obs.p, onGround: obs.p.og }, obs.p.plat);
            if (cur == null) { obs = await run(4); continue; }
            if (cur === tgt) break;
            const b = nav.best(cur); if (!b) break;
            if (b.e.walk != null && !b.e.macro) { const kk = b.e.walk > 0 ? 'right' : 'left'; await sprintSafe(kk); await keys({ [kk]: true }); obs = await run(3, { room: true }); }
            else obs = await doMacro(cur, b.e, nav.hOf(cur));
            if (!obs.p?.og) obs = await run(60, { land: true, room: true });
            if (obs.room !== room) break;
          }
          await keys({});
          obs = await tap('up', 3, 10);
          R.notes.push('거울 스위치 사용');
          nav.goal = goal0; nav.edges.clear(); nav.h = new Map();
          await rebuild();
          return true;
        }
      }
      // 부서지는 벽: 닿은 노드 옆의 BREAK 칸을 때린다
      const g = nav.grid;
      for (const n of nav.reached || []) {
        if (typeof n === 'string') continue;
        const { tx, fy } = nav.decode(n);
        for (const d of [-1, 1]) {
          if (g.typeAt(tx + d, fy - 1) === 3 || g.typeAt(tx + d, fy - 2) === 3) {
            const key = `${tx + d},${fy}`;
            if ((R.broke ??= new Set()).has(key)) continue;
            R.broke.add(key);
            // 그 노드로 가서 벽 쪽을 보고 공격
            nav.goal = { ...nav.goal, _tmp: n };
            R.notes.push(`부서지는 벽 (${tx + d},${fy - 1}) 공격 시도`);
            const a = nav.anchor(n);
            if (n !== node) return false;   // 간단화: 지금 서 있는 노드 옆만
            await align(a.x);
            await keys({ [d > 0 ? 'right' : 'left']: true }); obs = await run(1); await keys({});
            for (let k = 0; k < 6; k++) obs = await tap('attack', 2, 14);
            await rebuild();
            return true;
          }
        }
      }
      return false;
    }
    async function fight(o) {
      const p = o.p, b = o.boss;
      if (!b || b.pending || b.dead || !b.active || o.cut) { await keys({}); return run(6, { scene: true }); }
      const pcx = p.x + p.w / 2, bcx = b.x + b.w / 2;
      const dx = bcx - pcx, dy = (b.y + b.h / 2) - (p.y + p.h / 2);
      const dir = Math.sign(dx) || 1;
      const reach = 70 + (p.reach || 0) + b.w / 2;
      const want = {};
      const ft = fightT;
      if (ft % 40 === 0) trace(`fight p=${Math.round(p.x)},${Math.round(p.y)} og=${p.og} b=${Math.round(b.x)},${Math.round(b.y)},${Math.round(b.w)}x${Math.round(b.h)} hp=${Math.round(b.hp)}`);
      if (Math.abs(dx) > reach * 0.85) want[dir > 0 ? 'right' : 'left'] = true;
      else if (p.facing !== dir) want[dir > 0 ? 'right' : 'left'] = true;
      if ((dy < -90 && p.og && ft % 6 === 0) || (!p.og && dy < -60 && p.vy > -100 && p.air > 0 && ft % 4 === 0)) want.jump = true;
      if (ft % 2 === 0 && Math.abs(dx) < reach * 1.4) want.attack = true;
      if (ft % 45 === 10 && p.mp > 30) want.skill1 = true;
      if (ft % 45 === 32 && p.mp > 30) want.skill2 = true;
      if (ft % 30 === 20) want.sub = true;
      await keys(want);
      const r = await run(want.jump ? 10 : 3, { scene: true, room: true });
      await keys({ ...(want.right ? { right: true } : {}), ...(want.left ? { left: true } : {}) });
      return r;
    }
  } catch (e) {
    rep.errors.push('HARNESS ' + (e.stack || e.message).split('\n').slice(0, 3).join(' | '));
  }
  rep.pageErrors = [...new Set(s.errs)];
  rep.deaths = rep.rooms.reduce((a, r) => a + (r.deaths || 0), 0);
  rep.damage = rep.rooms.reduce((a, r) => a + (r.damage || 0), 0);
  try { rep.livesRefilled = await s.eval(() => window.__pt?.lives ?? 0); } catch { /* */ }
  rep.wallMs = Date.now() - t0;
  rep.completed = !!rep.clear?.cleared;
  for (const r of rep.rooms) { delete r.f0; delete r.d0; delete r.dmg0; if (r.trail && r.status === 'ok') delete r.trail; }
  await s.close();
  return rep;
}

// ── 실행 ──
const env = await openEnv();
const results = [];
const queue = stages.slice();
const t0 = Date.now();
async function worker() {
  while (queue.length) {
    const id = queue.shift();
    const r = await playStage(env, id);
    results.push(r);
    const bad = r.rooms.filter((x) => x.status !== 'ok');
    console.log(`${r.completed ? '✓' : '✗'} ${id} ${r.mode} rooms ${r.rooms.length} (${r.rooms.map((x) => `${x.room}:${x.status ?? '?'}`).join(' ')}) boss ${r.bossTime ?? '-'}s deaths ${r.deaths} clear=${r.clear?.cleared ?? '-'} ${Math.round(r.wallMs / 1000)}s${r.pageErrors.length ? ' PAGEERR ' + r.pageErrors.length : ''}${r.errors.length ? ' ERR ' + r.errors[0].slice(0, 120) : ''}`);
    for (const x of bad) console.log(`    ${x.room}: ${x.status} ${x.reason ?? ''} ${x.pos ? JSON.stringify(x.pos) : ''}`);
  }
}
await Promise.all(Array.from({ length: Math.min(JOBS, stages.length) }, worker));
await env.close();
results.sort((a, b) => STAGE_ORDER.indexOf(a.stage) - STAGE_ORDER.indexOf(b.stage));
const summary = {
  mode: GOD ? 'god' : 'normal', out: OUT, stages: results.length, completed: results.filter((r) => r.completed).map((r) => r.stage),
  failed: results.filter((r) => !r.completed).map((r) => r.stage),
  stuck: results.flatMap((r) => r.rooms.filter((x) => x.status === 'stuck').map((x) => `${r.stage}:${x.room}`)),
  died: results.flatMap((r) => r.rooms.filter((x) => x.status === 'died').map((x) => `${r.stage}:${x.room}`)),
  deaths: results.reduce((a, r) => a + r.deaths, 0), pageErrors: results.flatMap((r) => r.pageErrors.map((e) => `${r.stage}: ${e}`)),
  wallSec: Math.round((Date.now() - t0) / 1000),
  // stuck 분류: route-planned = 계획기는 길을 찾았는데 시간 안에 못 지남 (봇 실행 한계 의심) · no-route = 길 없음 (결함 후보) · boss = 보스전
  stuckRoutePlanned: results.flatMap((r) => r.rooms.filter((x) => x.status === 'stuck' && x.diagnosis === 'route-planned').map((x) => `${r.stage}:${x.room}`)),
  stuckNoRoute: results.flatMap((r) => r.rooms.filter((x) => x.status === 'stuck' && x.diagnosis !== 'route-planned').map((x) => `${r.stage}:${x.room}:${x.diagnosis}`)),
  harnessErrors: results.flatMap((r) => r.errors.map((e) => `${r.stage}: ${e}`)),
};
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify({ summary, stages: results }, null, 1));
// 콘솔 표
const pad = (s, n) => String(s).padEnd(n);
console.log('\n' + pad('stage', 6) + pad('mode', 7) + pad('clear', 6) + pad('rooms ok/all', 13) + pad('deaths', 7) + pad('boss s', 7) + pad('game s', 7) + 'problems');
for (const r of results) {
  const ok = r.rooms.filter((x) => x.status === 'ok').length;
  const probs = r.rooms.filter((x) => x.status !== 'ok').map((x) => `${x.room}:${x.status}`).join(' ') + (r.errors.length ? ' ' + r.errors.map((e) => e.slice(0, 60)).join(';') : '');
  console.log(pad(r.stage, 6) + pad(r.mode, 7) + pad(r.completed ? 'yes' : 'NO', 6) + pad(`${ok}/${r.rooms.length}`, 13) + pad(r.deaths, 7) + pad(r.bossTime ?? '-', 7) + pad(Math.round(r.gameTime), 7) + probs);
}
console.log(`\n${summary.completed.length}/${results.length} 스테이지 클리어 · stuck ${summary.stuck.length} · 페이지 오류 ${summary.pageErrors.length} · ${summary.wallSec}s → ${OUT}/report.json`);
if (flag('json')) console.log(JSON.stringify(summary));
