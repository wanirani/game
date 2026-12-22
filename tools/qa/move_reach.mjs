// 새 몸놀림으로 닿는 자리가 줄지 않았나 (owner: MOVE) — 27장의 모든 방에서, 방 입구부터 설 수 있는 칸을 길찾기 모델(lib/nav.mjs = 게임과 같은 moveBody)로
// 모두 퍼뜨려 보고, 예전 나무의 모델·수치로 닿던 칸과 견준다. 봇의 운(이동 발판 박자)과 상관없는 결정적인 비교다.
//   node tools/qa/move_reach.mjs --old /dev/shm/move_base [--heroes kael,bran] [--stages s01,s02] [--snap FILE] [--verbose]
//   --snap: 방 스냅숏을 이 파일에 두고 다시 쓴다 (첫 실행만 브라우저를 연다)
// 끝 코드 1 = 예전에는 닿던 출구·문·경기장이 닿지 않는 방이 있다
import fs from 'node:fs';
import path from 'node:path';
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const OLD = path.resolve(opt('old', '/dev/shm/move_base')), NEW = path.resolve(import.meta.dirname, '../..');
const { STAGES, STAGE_ORDER } = await import(path.join(NEW, 'src/data/stages.js'));
const HEROES = String(opt('heroes', 'kael,sera,victor,bran,lia,azel,isolde')).split(','), STG = opt('stages', null)?.split(',') ?? STAGE_ORDER, SNAP = opt('snap', '/tmp/claude-0/up2d/move/rooms.json');
let snaps = fs.existsSync(SNAP) ? JSON.parse(fs.readFileSync(SNAP, 'utf8')) : null;
if (!snaps) {
  const { launchBrowser, startStatic } = await import('./lib/server.mjs');
  const srv = await startStatic(NEW, { brotli: false }), br = await launchBrowser(['--mute-audio']), page = await br.newPage({ viewport: { width: 960, height: 540 } });
  snaps = {};
  for (const sid of STAGE_ORDER) {
    await page.goto(`${srv.origin}/index.html?scene=practice&stage=${sid}&preset=3&char=kael&diff=normal&nosw`);
    await page.waitForFunction(() => { const g = window.__game; return !!g?.world?.player && g.scenesReady !== false; }, null, { timeout: 90000, polling: 100 });
    snaps[sid] = await page.evaluate((rooms) => {
      const g = window.__game, out = {}; g._pageHidden = true;
      for (const id of rooms) {
        const w = g.world; w.gotoRoom(id); for (let i = 0; i < 40; i++) { try { g.tick(1 / 60); } catch { /* */ } }
        const W = g.world, m = W.map, p = W.player; if (W.roomId !== id) { out[id] = null; continue; }
        p.buffs.invincible = 9999; const wind = W.gimmickOf?.('wind');
        const doors = W.entities.filter((e) => e.constructor?.name === 'Door' || (e.kind === 'prop' && 'target' in e && e.h === 96 && e.w === 48)).map((d) => ({ tx: Math.round(d.x / 48), ty: Math.round((d.y + d.h) / 48) - 1 }));
        out[id] = { w: m.w, h: m.h, tiles: Array.from(m.tiles), openL: m.openLeft, openR: m.openRight, liquid: W.liquid, deep: !!W.gimmickOf?.('deep'), updraft: wind ? [...(wind.updraft || [])] : [], arenaX: W.room?.boss ? W.arenaX ?? null : null, doors,
          at: { x: p.cx, bottom: p.bottom }, plats: (W.platforms || []).filter((q) => !q.dead).map((q) => ('state' in q ? { kind: 'F', x: q.ox, y: q.oy, w: q.w, h: q.h, ox: q.ox, oy: q.oy, state: 'idle', st: 0, fallV: 0 }
            : { kind: q.vertical ? 'V' : 'M', x: q.x, y: q.y, w: q.w, h: q.h, ox: q.ox, oy: q.oy, range: q.range, speed: q.speed, dir: q.dir, vertical: !!q.vertical, vx: 0, vy: 0 })) };
      }
      return out;
    }, Object.keys(STAGES[sid].rooms));
  }
  fs.writeFileSync(SNAP, JSON.stringify(snaps)); await br.close(); srv.close?.();
}
const lib = async (root) => ({ nav: await import(path.join(root, 'tools/qa/lib/nav.mjs')), CH: (await import(path.join(root, 'src/data/characters.js'))).CHARACTERS });
const A = await lib(OLD), B = await lib(NEW);
const plan = (L, h, sn, room) => {
  const c = L.CH[h], hero = L.nav.heroModel({ w: c.size.w, h: c.size.h, speed: c.move.speed, jump: c.move.jump, airJumps: c.move.airJumps, wallJump: c.move.wallJump });
  const grid = new L.nav.Grid(sn), goal = { exits: { R: !!room.exitRight, L: !!room.exitLeft, U: !!room.exitUp, D: !!room.exitDown }, door: null, arenaTx: sn.arenaX != null ? Math.floor(sn.arenaX / 48) : null };
  const n = new L.nav.RoomNav(grid, hero, goal, { plats: sn.plats, god: true, budgetMs: 60000 }); n.budgetMs = 60000;
  const st = { x: sn.at.x - hero.w / 2, y: sn.at.bottom - hero.h, w: hero.w, h: hero.h, onGround: true }, s0 = n.nodeOf(st);
  if (s0 == null) return null;
  const cost = n.plan(s0), exits = new Set(); for (const k of n.reached) for (const e of n.out(k)) if (e.to === 'EXIT') exits.add(e.exit);
  for (const [i, d] of sn.doors.entries()) if (n.reached.has(n.key(d.tx, d.ty + 1))) exits.add('door' + i);
  if (goal.arenaTx != null && [...n.reached].some((k) => n.isGoal(k))) exits.add('arena');
  return { cost, reached: n.reached, exits, n };
};
let bad = 0, rooms = 0; const tot = {};
for (const h of HEROES) { const T = (tot[h] = { old: 0, neu: 0, lost: 0, gained: 0, exits: 0, lostExits: 0, same: 0 });
  for (const sid of STG) for (const [rid, room] of Object.entries(STAGES[sid].rooms)) {
    const sn = snaps[sid]?.[rid]; if (!sn) continue; rooms++;
    const o = plan(A, h, sn, room), n = plan(B, h, sn, room); if (!o || !n) continue;
    const lost = [...o.reached].filter((k) => !n.reached.has(k)), gain = [...n.reached].filter((k) => !o.reached.has(k)), le = [...o.exits].filter((e) => !n.exits.has(e));
    T.old += o.reached.size; T.neu += n.reached.size; T.lost += lost.length; T.gained += gain.length; T.exits += o.exits.size; T.lostExits += le.length;
    if (le.length) { bad++; console.log(`  잃은 출구 ${h} ${sid} ${rid}: ${le.join(',')}`); }
    if (lost.length && argv.includes('--verbose')) console.log(`  ${h} ${sid} ${rid}: 잃은 칸 ${lost.map((k) => (typeof k === 'string' ? k : `${n.n.decode(k).tx},${n.n.decode(k).fy}`)).slice(0, 12).join(' ')} (${lost.length}/${o.reached.size})`);
  }
  console.log(`${h.padEnd(7)} 닿는 칸 예전 ${T.old} → 지금 ${T.neu} (잃음 ${T.lost}, 얻음 ${T.gained}) · 출구·문·경기장 ${T.exits} 중 잃음 ${T.lostExits}`);
}
process.exitCode = bad ? 1 : 0;
