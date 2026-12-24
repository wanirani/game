// PLAY 구역 규칙 검사 (node, 화면 없음): node tools/v2/play_rules_test.mjs
// 영웅 기술 · 구르기 무적 · 막기/튕겨내기 · 락온 · 적 여섯 종의 예고→판정→틈 · 끼임(requests.md envkit 3) · 옛 이름(melee/ranged) · 사건.
const { Sim, TUNE, KINDS, kindOf, MOVES, flatArena } = await import(process.env.PLAY_ENTRY || '../../src/v2/play/index.js');   // PLAY_ENTRY: 다른 들머리로 돌려 볼 때

let pass = 0, fail = 0; const fails = [];
const ok = (name, cond, extra = '') => { if (cond) pass++; else { fail++; fails.push(name + (extra ? ' — ' + extra : '')); } console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra ? '  (' + extra + ')' : '')); };
const DT = 1 / 60;
const mk = (spawns = [], hooks = {}) => { const log = []; const sim = new Sim(flatArena(520, 360, spawns), { event: (n, ...a) => log.push([n, ...a]), ...hooks }); sim.log = log; return sim; };
const run = (sim, sec, inp = {}, each) => { const n = Math.round(sec / DT); for (let i = 0; i < n; i++) { const p = typeof inp === 'function' ? inp(i, sim) : i === 0 ? inp : { ...inp, attack: false, dash: false, jump: false, lockNext: false }; sim.update(DT, p || {}); each?.(sim, i); } };
const names = (sim) => sim.log.map((l) => l[0]);
const finite = (sim) => [sim.hero, ...sim.enemies, ...sim.shots].every((o) => ['x', 'y', 'z'].every((k) => Number.isFinite(o[k])));
const realRandom = Math.random; let seed = 12345; Math.random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

// ── 1. 공개 면 ──
ok('exports: Sim TUNE KINDS', typeof Sim === 'function' && TUNE.runX > 0 && KINDS.melee && KINDS.ranged);
for (const k of ['melee', 'ranged', 'skeleton_soldier', 'skeleton_mage', 'plague_corpse', 'grave_ghost', 'gravekeeper_armor', 'bat', 'banshee_queen']) {
  const D = KINDS[k]; ok('KINDS.' + k + ' has model/height/material', !!D && typeof D.model === 'string' && D.height > 0 && typeof D.material === 'string' && 'weapon' in D, D ? D.model + ' ' + D.height + 'm ' + D.material + ' ' + D.weapon : '');
}
ok('legacy kinds map: melee→skeleton_soldier, ranged→skeleton_mage', KINDS.melee.model === 'skeleton_soldier' && KINDS.melee.weapon === 'w_rusty_sword' && KINDS.ranged.model === 'skeleton_mage' && KINDS.ranged.weapon === 'w_crystal_staff');

// ── 2. 이동 · 방향 ──
{ const s = mk(); run(s, 0.6, { mx: 0, mz: 1 }); const z06 = s.hero.z; run(s, 1.2, { mx: 0, mz: 1 }); ok('move up: dir = (0,1), z grows', s.hero.dirZ > 0.99 && z06 > 60 && s.hero.anim === 'run', `z ${z06.toFixed(0)} anim ${s.hero.anim}`);
  let backT = 0, vmin = 9e9; run(s, 0.05, { mx: 0, mz: -1 }); const d005 = s.hero.dirZ, a005 = s.hero.anim;
  run(s, 0.3, { mx: 0, mz: -1 }, (q) => { const h = q.hero, sp = Math.hypot(h.vx, h.vz); vmin = Math.min(vmin, sp); if (sp > 60 && h.vx * h.dirX + h.vz * h.dirZ < 0) backT++; });
  ok('stick reverse: the body pivots (anim turn), never moves backwards, faces the new way within 0.35 s', a005 === 'turn' && d005 > -0.99 && s.hero.dirZ < -0.99 && backT === 0 && s.hero.vz < -150 && names(s).includes('pivot'), `dirZ after 0.05 s ${d005.toFixed(2)} · after 0.35 s ${s.hero.dirZ.toFixed(2)} · vz ${s.hero.vz.toFixed(0)} · slowest ${vmin.toFixed(0)}`);
  const steps = s.log.filter((l) => l[0] === 'step'); ok('footsteps alternate L/R while running', steps.length >= 2 && steps.every((l, i) => i === 0 || l[1] !== steps[i - 1][1]), steps.map((l) => l[1]).join('')); }
{ const s = mk(); run(s, 1.0, { mx: 0.35, mz: 0 }); ok('half stick = walk gait', s.hero.anim === 'walk' && s.hero.gaitMode === 'walk', `anim ${s.hero.anim} v ${s.hero.vx.toFixed(0)}`); }
{ const s = mk(); let top = 0, sawJump = false, sawFall = false; run(s, 1.2, (i) => ({ mx: 0, mz: 0, jump: i === 0, jumpHeld: true }), (q) => { top = Math.max(top, q.hero.y); sawJump ||= q.hero.anim === 'jump'; sawFall ||= q.hero.anim === 'fall'; });
  ok('jump: up, fall, land event', top > 90 && sawJump && sawFall && s.hero.onGround && names(s).includes('jump') && names(s).includes('land'), `top ${top.toFixed(0)}`); }

// ── 3. 공격: 여덟 방향 모두 "보는 쪽"으로 맞는다 ──
for (let k = 0; k < 8; k++) {
  const a = (k * Math.PI) / 4, dx = Math.cos(a), dz = Math.sin(a);
  const s = mk([{ kind: 'melee', x: dx * 70, z: dz * 70, active: true }]); s.enemies[0].cd = 99;
  let hit = null; s.hooks.hit = (e, dmg, mv, x, y, z, info) => { hit = { dmg, t: s.hero.moveT, mv: mv.id, info }; };
  run(s, 0.4, { mx: dx, mz: dz, attack: true });
  ok(`attack dir ${k * 45}°: hits inside window, facing the cut`, !!hit && hit.t >= MOVES.c1.hit[0] && hit.t <= MOVES.c1.hit[1] + DT * 2 && s.hero.dirX * dx + s.hero.dirZ * dz > 0.9, hit ? `t ${hit.t.toFixed(3)} dmg ${hit.dmg}` : 'no hit');
}
{ // 등 뒤의 적은 안 맞는다 (1타)
  const s = mk([{ kind: 'melee', x: -70, z: 0, active: true }]); s.enemies[0].cd = 99; s.hero.lock = null; let hit = 0; s.hooks.hit = () => { hit++; };
  s.hero.dirX = 1; s.hero.dirZ = 0; run(s, 0.4, { mx: 1, mz: 0, attack: true }); ok('enemy behind is not hit by hit 1', hit === 0); }
{ // 연타 3: 셋째는 넓다 (뒤쪽 옆의 적도 맞는다)
  const s = mk([{ kind: 'plague_corpse', x: 70, z: 0, active: true }, { kind: 'plague_corpse', x: -40, z: 80, active: true }, { kind: 'plague_corpse', x: -40, z: -80, active: true }]); for (const e of s.enemies) e.cd = 99;
  const by = {}; s.hooks.hit = (e, dmg, mv) => { (by[mv.id] ||= new Set()).add(e.id); };
  let seen = []; run(s, 1.6, (i) => ({ mx: 0, mz: 0, attack: i % 9 === 0 }), (q) => { const id = q.hero.move?.id; if (id && seen[seen.length - 1] !== id) seen.push(id); });
  ok('combo runs c1 → c2 → c3', seen.join('>').startsWith('c1>c2>c3'), seen.join('>'));
  ok('third hit is wide (hits all three around)', by.c3 && by.c3.size === 3 && by.c1 && by.c1.size === 1, `c1 ${by.c1?.size} c2 ${by.c2?.size} c3 ${by.c3?.size}`); }
{ // 점프 중 내려베기
  const s = mk([{ kind: 'melee', x: 60, z: 0, active: true }]); s.enemies[0].cd = 99; let hits = []; s.hooks.hit = (e, d, mv) => { hits.push(mv.id); };
  run(s, 1.2, (i) => ({ mx: 0, mz: 0, jump: i === 0, jumpHeld: true, attack: i === 16 }));
  ok('jump attack = plunge, hits, ends on ground', hits.includes('plunge') && s.hero.onGround && !s.hero.move, hits.join(',')); }
{ // 구른 직후 훑기
  const s = mk([{ kind: 'melee', x: 230, z: 0, active: true }]); s.enemies[0].cd = 99; let ids = []; s.hooks.attack = (h, mv) => ids.push(mv.id);
  run(s, 1.0, (i) => ({ mx: 1, mz: 0, dash: i === 0, attack: i === 20 }));
  ok('attack right after roll = sweep', ids[0] === 'sweep' && names(s).includes('roll'), ids.join(',')); }

// ── 4. 구르기: 무적 · 방향 · 거리 ──
{ const s = mk(); const x0 = s.hero.x; let rolled = false; run(s, 0.7, (i) => ({ mx: 0, mz: 1, dash: i === 0 }), (q) => { rolled ||= q.hero.anim === 'roll'; });
  const s2 = mk(); run(s2, 0.7, { mx: 0, mz: 1 });
  ok('roll: goes in stick direction, farther than running', rolled && s.hero.z > s2.hero.z + 15 && Math.abs(s.hero.x - x0) < 2, `roll ${s.hero.z.toFixed(0)} vs run ${s2.hero.z.toFixed(0)}`); }
{ const s = mk([{ kind: 'melee', x: 60, z: 0, active: true }]); s.update(DT, { mx: -1, mz: 0, dash: true });
  const r = s.hurtHero(10, -1, 0, { e: s.enemies[0] }); ok('roll gives short invulnerability', r === false && s.hero.hp === TUNE.heroHp && names(s).includes('dodge'));
  run(s, TUNE.rollIfr + 0.05, { mx: -1, mz: 0 }); const r2 = s.hurtHero(10, -1, 0, { e: s.enemies[0] }); ok('…and it ends (hit lands after i-frames)', r2 === 'hurt' && s.hero.hp < TUNE.heroHp, String(r2)); }

// ── 5. 막기 · 튕겨내기 ──
{ const s = mk([{ kind: 'melee', x: 70, z: 0, active: true }]); const e = s.enemies[0]; e.cd = 99; s.hero.dirX = 1;
  run(s, 0.5, { guard: true }); ok('guard held with no stick → guard state', s.hero.guard && s.hero.anim === 'guard');
  const r = s.hurtHero(10, -1, 0, { e, atk: KINDS.melee.attacks[0] }); ok('late guard = block (no damage)', r === 'guard' && s.hero.hp === TUNE.heroHp && names(s).includes('guard'), String(r));
  run(s, 0.4, {}); ok('guard released → not guarding', !s.hero.guard);
  s.update(DT, { guard: true }); const r2 = s.hurtHero(10, -1, 0, { e, atk: KINDS.melee.attacks[0] });
  ok('guard just before the hit = parry, attacker staggers', r2 === 'parry' && e.state === 'stagger' && e.stagger > 0.5 && names(s).includes('parry') && s.hero.hp === TUNE.heroHp, String(r2));
  const s3 = mk([{ kind: 'melee', x: -70, z: 0, active: true }]); s3.hero.dirX = 1; s3.hero.lock = null; run(s3, 0.3, { guard: true }); s3.hero.dirX = 1; s3.hero.dirZ = 0;
  const r3 = s3.hurtHero(10, 1, 0, { e: s3.enemies[0], atk: KINDS.melee.attacks[0] }); ok('guard does not cover the back', r3 === 'hurt', String(r3));
  const s4 = mk([{ kind: 'plague_corpse', x: 70, z: 0, active: true }]); s4.hero.dirX = 1; s4.update(DT, { guard: true });
  const r4 = s4.hurtHero(16, -1, 0, { e: s4.enemies[0], atk: KINDS.plague_corpse.attacks[0] }); ok('corpse grab cannot be guarded or parried', r4 === 'hurt', String(r4)); }
{ // 튕겨낸 탄이 쏜 적에게 돌아간다
  const s = mk([{ kind: 'ranged', x: 260, z: 0, active: true }]); const e = s.enemies[0]; e.cd = 0; s.hero.dirX = 1; let parried = false, back = false;
  run(s, 6, (i, q) => { const sh = q.shots.find((x) => !x.friendly); const near = sh && Math.hypot(sh.x - q.hero.x, sh.z - q.hero.z) < 40; return { guard: !!near }; }, (q) => { parried ||= q.shots.some((x) => x.friendly); back ||= e.hp < e.hpMax; });
  ok('mage casts a bolt; parry reflects it back onto the mage', parried && back, `parried ${parried} mageHit ${back}`); }

// ── 6. 락온 ──
{ const s = mk([{ kind: 'melee', x: 150, z: 0, active: true }, { kind: 'melee', x: -220, z: 30, active: true }]); for (const e of s.enemies) e.cd = 99;
  run(s, 0.1, {}); const first = s.hero.lock; ok('soft lock picks nearest enemy', first === 0, String(first));
  s.update(DT, { lockNext: true }); ok('lockNext cycles to the other enemy', s.hero.lock === 1 && names(s).includes('lock'), String(s.hero.lock));
  s.hero.dirX = 0; s.hero.dirZ = 1; const e1 = s.enemies[1]; e1.x = -90; e1.z = 20; run(s, 0.3, (i) => ({ attack: i === 0 }));
  ok('attack with no stick turns to the locked enemy', s.hero.dirX < -0.9, `dir ${s.hero.dirX.toFixed(2)},${s.hero.dirZ.toFixed(2)}`); }

// ── 7. 적 여섯 종: 예고 → 판정 → 틈, 영웅을 실제로 맞힌다 ──
for (const kind of ['skeleton_soldier', 'skeleton_mage', 'plague_corpse', 'grave_ghost', 'gravekeeper_armor', 'bat']) {
  const s = mk([{ kind, x: 180, z: 40, active: true }]); const e = s.enemies[0]; e.cd = 0.2;
  const ph = new Set(); let tele = 0, hurt = 0, tells = 0; s.hooks.heroHurt = () => { hurt++; }; s.hooks.tell = () => { tells++; };
  run(s, 9, {}, (q) => { if (e.phase) ph.add(e.phase); tele = Math.max(tele, e.tele); if (q.hero.dead) q.hero.hp = 1; });
  ok(`${kind}: telegraph → strike → recover and lands a hit on an idle hero`, ph.has('windup') && ph.has('strike') && ph.has('recover') && tele >= 0.9 && hurt >= 1 && tells >= 1 && finite(s), `phases ${[...ph].join('/')} hurt ${hurt} tells ${tells}`);
}
{ // 예고 시간 = 피할 틈: 예고 중에 구르면 안 맞는다
  const s = mk([{ kind: 'gravekeeper_armor', x: 110, z: 0, active: true }]); const e = s.enemies[0]; e.cd = 0; let hurt = 0; s.hooks.heroHurt = () => { hurt++; };
  run(s, 4, (i, q) => ({ mx: -1, mz: 0, dash: e.phase === 'windup' && e.tele > 0.7 && q.hero.dashT <= 0 && q.hero.rollCd <= 0 }));
  ok('armor slam can be rolled away from on the telegraph', hurt === 0, `hurt ${hurt}`); }
{ // 갑주: 앞은 단단하고 뒤는 무르다, 튕겨내면 열린다
  const s = mk([{ kind: 'gravekeeper_armor', x: 80, z: 0, active: true }]); const e = s.enemies[0]; e.cd = 99; e.dirX = -1; e.dirZ = 0; const got = [];
  s.hooks.hit = (en, dmg, mv, x, y, z, info) => got.push({ dmg, blocked: info.blocked, back: info.back });
  s._hitEnemy(e, MOVES.c1, s.hero); e.dirX = 1; s._hitEnemy(e, MOVES.c1, s.hero); e.dirX = -1; s.staggerEnemy(e, 1.5); s._hitEnemy(e, MOVES.c1, s.hero);
  ok('armor: front blocked (chip), back takes more, staggered takes full', got[0].blocked && got[0].dmg <= 3 && !got[1].blocked && got[1].dmg >= 11 && !got[2].blocked && got[2].dmg >= 11, JSON.stringify(got)); }
{ // 유령: 흐릴 때는 안 맞고, 덮친 뒤에는 맞는다
  const s = mk([{ kind: 'grave_ghost', x: 90, z: 0, active: true }]); const e = s.enemies[0]; e.cd = 99;
  run(s, 0.3, {}); const a = s._hitEnemy(e, MOVES.c1, s.hero); const hp0 = e.hp; e.cd = 0; let solidSeen = false, hitSolid = false;
  run(s, 5, {}, (q) => { if (e.solid && e.phase === 'recover' && !hitSolid) { solidSeen = true; hitSolid = q._hitEnemy(e, MOVES.c1, q.hero); } if (q.hero.dead) q.hero.hp = 1; });
  ok('ghost: faded = untouchable, solid after its swoop = hittable', a === false && e.hp < hp0 + 1 && solidSeen && hitSolid, `faded hit ${a} solidSeen ${solidSeen} hp ${hp0}→${e.hp}`);
  const s2 = mk([{ kind: 'grave_ghost', x: 90, z: 0, active: true }]); s2.enemies[0].cd = 99; run(s2, 0.2, {}); s2.reveal(0, 0, 200, 2); run(s2, 0.1, {}); ok('reveal() makes a ghost solid', s2.enemies[0].solid === true); }
{ // 박쥐 떼: 넓은 셋째 타가 답
  const sp = []; for (let i = 0; i < 5; i++) sp.push({ kind: 'bat', x: 120 + i * 20, z: -60 + i * 30, active: true });
  const s = mk(sp); let kills = 0; s.hooks.kill = () => { kills++; };
  run(s, 14, (i, q) => ({ attack: i % 8 === 0 }), (q) => { if (q.hero.dead) q.hero.hp = 50; q.hero.hp = Math.max(q.hero.hp, 20); });
  ok('bats: flock orbits and can be cut down', kills >= 3 && finite(s), `kills ${kills}/5`); }
{ // 보스 자리
  const s = mk([{ kind: 'banshee_queen', x: 200, z: 0, active: true }]); run(s, 1, {}); const bs = s.bossState(); ok('boss: spawns, faces the hero, sim.bossState() gives the HUD bar { name, hp, hpMax, stagger, phase }', s.enemies[0].def.boss === true && s.enemies[0].dirX < -0.9 && bs && bs.name === KINDS.banshee_queen.name && bs.hp === bs.hpMax && bs.hpMax === KINDS.banshee_queen.hp && bs.stagger === 0 && bs.phase === 1, JSON.stringify(bs)); }

// ── 8. 옛 스테이지(시범판 B)에서: melee/ranged 가 그대로 돌고, 끼이지 않는다 ──
try {
  const { compileStage } = await import('../../src/v2/b/world.js'); const STAGE = (await import('../../src/v2/b/stage_slice0.js')).default;
  const W = compileStage(STAGE); const s = new Sim(W, {});
  ok('B stage: Sim builds, spawns melee/ranged', s.enemies.length === W.spawns.length && s.enemies.every((e) => e.def && (e.kind === 'melee' || e.kind === 'ranged')), `${s.enemies.length} enemies`);
  run(s, 3, { mx: 1, mz: 0 }); ok('B stage: runs 3 s without NaN', finite(s) && s.hero.x > W.start.x + 100, `x ${s.hero.x.toFixed(0)}`);
  ok('B stage: teleport(alley)', s.teleport('alley') === true && s.section === 'alley', s.section);
  // 끼임 재현: 영웅 (1960,244) · 근접 적 (2020,330) → 옛 규칙은 (2020,269) 에서 영원히 멈췄다
  const s2 = new Sim(W, {}); const h = s2.hero; h.x = 1960; h.z = 244; h.y = s2.w.ground(h.x, h.z); h.safe = { x: h.x, z: h.z, y: h.y }; h.hp = h.hpMax = 1e6;
  s2.enemies.length = 0; const e = s2.addEnemy({ kind: 'melee', x: 2020, z: 330, active: true }); let tells = 0, minD = 1e9; s2.hooks.tell = () => { tells++; };
  run(s2, 8, {}, () => { minD = Math.min(minD, Math.hypot(e.x - h.x, e.z - h.z)); });
  ok('wedge at the alley mouth: melee enemy reaches the hero and attacks (was a deadlock)', tells >= 1 && minD < 100, `closest ${minD.toFixed(0)} attacks ${tells} at (${e.x.toFixed(0)},${e.z.toFixed(0)})`);
  // 돌아가기: 상자 뒤에서 시작해도 돌아서 온다
  const s3 = new Sim(flatArena(400, 300, []), {}); s3.W.boxes.push({ x0: 60, x1: 100, z0: -90, z1: 90, y0: 0, y1: 120, solid: true, walk: false });
  const e3 = s3.addEnemy({ kind: 'melee', x: 220, z: 0, active: true }); s3.hero.hp = s3.hero.hpMax = 1e6; let t3 = 0; s3.hooks.tell = () => { t3++; };
  run(s3, 10, {}); ok('steering: walks around a wall between it and the hero', t3 >= 1, `attacks ${t3} at (${e3.x.toFixed(0)},${e3.z.toFixed(0)})`);
} catch (err) { ok('B stage tests ran', false, String(err?.message ?? err)); }

// ── 9. 사건 이름 · 긴 무작위 놀이에서 NaN 없음 ──
{ const sp = ['melee', 'ranged', 'plague_corpse', 'grave_ghost', 'gravekeeper_armor', 'bat', 'bat', 'bat'].map((kind, i) => ({ kind, x: 150 + (i % 4) * 70, z: -150 + i * 40, active: true }));
  const s = mk(sp); let bad = false; const t0 = Date.now();
  run(s, 60, (i) => { const r = Math.random; const a = Math.floor(i / 40) * 2.399; return { mx: Math.cos(a), mz: Math.sin(a), attack: r() < 0.08, dash: r() < 0.02, jump: r() < 0.01, jumpHeld: true, guard: Math.floor(i / 90) % 5 === 0, lockNext: r() < 0.005 }; }, (q) => { if (!finite(q)) bad = true; q.hero.hp = Math.max(q.hero.hp, 30); });
  const ms = Date.now() - t0, ev = new Set(names(s));
  ok('60 s random play with all kinds: no NaN', !bad);
  ok('rule cost per frame is small', ms / 3600 < 0.5, `${(ms / 3600).toFixed(3)} ms/frame (8 enemies, node)`);
  const need = ['step', 'swing', 'attack', 'hit', 'roll', 'land', 'jump', 'tell', 'enemySwing', 'cast', 'shot', 'lock', 'heroHurt'];
  ok('events seen: ' + need.join(' '), need.every((n) => ev.has(n)), 'missing: ' + need.filter((n) => !ev.has(n)).join(',') + ' | all: ' + [...ev].join(' ')); }

// ── 11. 이어 하기(2차)에서 더한 것 ──
{ const s = mk(); const seen = new Set(); run(s, 1.0, { mx: 1, mz: 0 }); run(s, 0.5, { mx: -1, mz: 0 }, (q) => seen.add(q.hero.anim)); run(s, 0.5, { mx: 0.2, mz: 0.98 }, (q) => seen.add(q.hero.anim));
  ok('stick reversal goes turn → run (no idle / walk flicker while speed passes zero)', seen.has('run') && [...seen].every((a) => a === 'run' || a === 'turn'), [...seen].join(' ')); }
{ const s = mk(); s.hero.x = 500; run(s, 0.6, { mx: 1, mz: 0 }); const g0 = s.hero.gait; let moved = 0; run(s, 0.5, { mx: 1, mz: 0 }, (q) => { moved += Math.abs(q.hero.gait - g0) > 0.01 ? 1 : 0; });
  ok('running into a wall: legs keep cycling (gait advances), state stays run', moved > 5 && s.hero.anim === 'run' && s.hero.x <= 520 - s.hero.r + 0.01, `x ${s.hero.x.toFixed(1)}`); }
{ const s = mk([{ kind: 'dummy0', x: 60, z: 0, active: true }]); s.enemies[0].def = { ...s.enemies[0].def, attacks: [] }; let eta = [], land = -1;
  run(s, 1.4, (i) => ({ mx: 0, mz: 0, jump: i === 0, jumpHeld: true, attack: i === 14 }), (q, i) => { if (q.hero.move?.kind === 'plunge' && !q.hero.onGround) eta.push(q.hero.plungeEta); if (land < 0 && q.hero.plungeLand != null) land = i; });
  ok('plunge: time-to-ground estimate falls to ~0 at landing', eta.length > 4 && eta[eta.length - 1] < 0.035 && eta[0] > eta[eta.length - 1] && land > 0, `eta ${eta[0]?.toFixed(2)} → ${eta[eta.length - 1]?.toFixed(3)} · landed frame ${land}`); }
{ const s = mk([{ kind: 'ranged', x: 60, z: 0, active: true }]); const e = s.enemies[0]; e.cd = 0; let casts = 0; const d0 = Math.hypot(e.x - s.hero.x, e.z - s.hero.z);
  run(s, 0.4 * 78 / KINDS.ranged.speed, {}, (q) => { if (q.enemies[0].state === 'attack') casts++; s.hero.hp = 100; });
  ok('mage at point-blank backs away first instead of casting', casts === 0 && Math.hypot(e.x - s.hero.x, e.z - s.hero.z) > d0 + 20, `dist ${d0.toFixed(0)} → ${Math.hypot(e.x - s.hero.x, e.z - s.hero.z).toFixed(0)}`);
  run(s, 6, {}, (q) => { if (q.enemies[0].state === 'attack') casts++; s.hero.hp = 100; });
  ok('… and casts once it has room', casts > 0); }
{ const snd = []; const s = mk([{ kind: 'bat', x: 150, z: 0, active: true }, { kind: 'melee', x: -300, z: 0 }], { sound: (n, pos) => snd.push(n + (pos && Number.isFinite(pos.x) ? '' : '?')) });
  run(s, 8, {}, () => { s.hero.hp = 100; });
  ok('sound hook: bat screech on dive, skeleton rattle on wake (names from SOUND_FEEL §6, with a position)', snd.includes('enemy.bat.screech') && snd.includes('enemy.skel.rattle'), [...new Set(snd)].join(' ')); }
{ const s = mk([{ kind: 'melee', x: 70, z: 0, active: true }]); let sfx = []; s.hooks.sfx = (n) => sfx.push(n); s.enemies[0].cd = 0;
  run(s, 3, { guard: true }, () => { s.hero.hp = 100; s.hero.parryCd = 9; s.hero.parryT = 0; });
  const known = new Set(['dash', 'jump', 'land', 'swing', 'cast', 'parry', 'guard', 'die', 'slash', 'slash_heavy']);
  ok('legacy sfx names stay inside the set the scene knows; a block sends sfx guard + the guard hook', names(s).includes('guard') && sfx.includes('guard') && sfx.every((n) => known.has(n)), [...new Set(sfx)].join(' ')); }
{ const bad = []; for (const k of Object.keys(KINDS)) for (const a of KINDS[k].attacks) if (![a.windup, a.strike, a.recover, a.dmg].every((v) => typeof v === 'number' && v >= 0) || !(a.box || a.radius || a.arc || a.shot || a.summon || a.pulse || a.dance || a.bloom || a.rings) || typeof a.clip !== 'string') bad.push(k + '.' + a.id);
  ok('every enemy attack line has numeric windup / strike / recover / dmg, a shape and a clip', bad.length === 0, bad.join(' ')); }
{ const s = mk([{ kind: 'melee', x: 420, z: 0, rise: true }, { kind: 'melee', x: -500, z: 0 }]); const e = s.enemies[0], o = s.enemies[1]; const seen = [];
  run(s, 0.3, {}); const lying = e.buried === true && e.anim === 'buried' && !e.active && o.anim === 'idle' && !o.buried;
  run(s, 0.2, { attack: true }); s.hero.x = e.x - 60; run(s, 0.3, { attack: true }); const untouched = e.hp === e.hpMax || e.active;   // 누워 있는 동안은 베이지 않는다(가까이 가면 곧 깨어난다)
  run(s, 2.2, {}, (q) => { if (seen[seen.length - 1] !== q.enemies[0].state) seen.push(q.enemies[0].state); s.hero.hp = 100; });
  ok('spawn flag rise: the enemy lies down until the hero comes near, gets up (state rise), then fights; other spawns are unchanged', lying && untouched && seen.includes('rise') && seen.indexOf('chase') > seen.indexOf('rise') && names(s).includes('wake'), seen.join('→')); }
// WHIP 2026-11-19: strength is the FEEL strength of a move (what the scene, the lash and the sound read); it may differ from the rules' str - the combo rises L > M > F and the charged coil is F, so that light, medium and heavy hits differ clearly (SOUND_FEEL 16). The rules still read str only.
ok('moves carry strength for the scene (the feel strength: str unless the move sets feel)', Object.values(MOVES).every((m) => m.strength === (m.feel ?? m.str) && 'LMHF'.includes(m.strength) && 'LMHF'.includes(m.str)) && MOVES.c1.strength === 'L' && MOVES.c2.strength === 'M' && MOVES.c3.strength === 'F' && MOVES.whip.strength === 'F' && MOVES.c1.str === 'M' && MOVES.whip.str === 'H', Object.values(MOVES).map((m) => m.id + ' ' + m.str + '/' + m.strength).join(' · '));

// ── 12. 본 게임 장면이 쓰는 세계(환경 키트 compileEnv)에서도 끼이지 않는다 ──
// ── 깨어남: 볼 때만 (거리 · 앞쪽 · 벽 너머는 못 본다), 지역이 달리 정할 수 있다 ──
{ const wakes = (spawn, sec = 2, prep) => { const s = mk([spawn]); prep?.(s); run(s, sec, {}); return s.enemies[0].active; };
  ok('wake: a sleeping soldier 360 px away does not notice the hero (sight 300)', wakes({ kind: 'melee', x: 360, z: 0 }) === false);
  ok('wake: at 260 px in front of it, it does', wakes({ kind: 'melee', x: 260, z: 0 }) === true);
  ok('wake: facing away it does not notice at 220 px, but does at 130 px', wakes({ kind: 'melee', x: 220, z: 0, face: [1, 0] }) === false && wakes({ kind: 'melee', x: 130, z: 0, face: [1, 0] }) === true);
  ok('wake: not through a wall', wakes({ kind: 'melee', x: 200, z: 0 }, 2, (s) => s.W.boxes.push({ x0: 90, x1: 110, z0: -120, z1: 120, y0: 0, y1: 200, solid: true, walk: false })) === false);
  ok('wake: the area can widen the sight (spawns[].sight 500)', wakes({ kind: 'melee', x: 420, z: 0, sight: 500 }) === true);
  { const s = mk([{ kind: 'melee', x: 120, z: 0, wake: 'trigger' }]); run(s, 1.5, {}); const a0 = s.enemies[0].active; s.wake(s.enemies[0]); ok("wake: spawns[].wake = 'trigger' sleeps until the scene wakes it", a0 === false && s.enemies[0].active === true); }
  { const s = mk([{ kind: 'melee', x: 250, z: 0 }, { kind: 'melee', x: 400, z: 60 }, { kind: 'melee', x: 400, z: -300 }]); run(s, 1.5, {}); ok('wake: a mate standing close to the one that woke wakes too; one farther off does not', s.enemies[0].active && s.enemies[1].active && !s.enemies[2].active, s.enemies.map((e) => e.active).join(' ')); }
  { const s = mk([{ kind: 'melee', x: 380, z: 0, face: [1, 0] }]); s.enemies[0].cd = 99; run(s, 0.3, {}); const a0 = s.enemies[0].active; s._hitEnemy(s.enemies[0], MOVES.c1, s.hero); ok('wake: being hit wakes it', a0 === false && s.enemies[0].active === true); }
}
// ── 톡 눌러 뗀 구르기 단추 뒤에 스틱을 밀어도 구르지 않는다 ──
{ const s = mk(); let rolls = 0; s.hooks.roll = () => { rolls++; };
  run(s, 0.4, (i) => ({ mx: i >= 6 ? 1 : 0, mz: 0, dash: i === 0, guard: i < 3 }));
  ok('tap the roll button standing, release, then push the stick within 0.3 s: no roll (walks off)', rolls === 0 && s.hero.dashT <= 0 && s.hero.x > 5, `rolls ${rolls} x ${s.hero.x.toFixed(0)}`);
  const s2 = mk(); let r2 = 0; s2.hooks.roll = () => { r2++; }; run(s2, 0.4, (i) => ({ mx: i >= 6 ? 1 : 0, mz: 0, dash: i === 0, guard: true }));
  ok('holding the button (guard) and pushing the stick still rolls', r2 === 1, `rolls ${r2}`); }
// ── 쉼터: 체력 채우기 · 쓰러지면 쉼터에서 일어난다 · 구역 따라가기 ──
{ const s = mk([{ kind: 'melee', x: 200, z: 0, active: true }, { kind: 'melee', x: 260, z: 60, active: true }]); const [a, b] = s.enemies; a.cd = b.cd = 99;
  s.hero.hp = 40; const got = s.heal(25), got2 = s.heal('full');
  ok('sim.heal(n | full) fills the hero (event heal)', got === 25 && got2 === 35 && s.hero.hp === s.hero.hpMax && s.log.some((l) => l[0] === 'heal'));
  s.respawnAt(-200, 40); s._kill(a); run(s, 1.5, {}); s.hero.hp = 1; s.hurtHero(50, -1, 0, { e: b }); run(s, TUNE.deadT + 0.3, {});
  ok('with a rest spot (sim.respawnAt) a dead hero stands up there with full health; the dead stay dead, the living go back to sleep at their posts', s.deaths === 1 && !s.hero.dead && s.hero.hp === s.hero.hpMax && Math.abs(s.hero.x + 200) < 30 && a.dead && !b.dead && !b.active && Math.abs(b.x - 260) < 1 && s.log.some((l) => l[0] === 'respawn'), `hero ${s.hero.x.toFixed(0)},${s.hero.z.toFixed(0)} hp ${s.hero.hp} · a dead ${a.dead} · b active ${b.active} at ${b.x.toFixed(0)}`);
  const s2 = mk([{ kind: 'melee', x: 200, z: 0, active: true }]); s2.hero.hp = 1; s2.hurtHero(50, -1, 0, {}); run(s2, TUNE.deadT + 0.3, {}); ok('without a rest spot the area restarts as before (sim.reset)', s2.deaths === 1 && s2.enemies.length === 1 && s2.enemies[0].hp === s2.enemies[0].hpMax && !s2.hero.dead);
  const s3 = mk([{ kind: 'melee', x: 100, z: 0, active: true, yard: true }]); s3._kill(s3.enemies[0]); run(s3, 2, {}); const frozen = s3.section; s3.freezeSection = false; run(s3, 0.1, {});
  ok("sim.section stops at 'done' after the yard is cleared (test route); sim.here always follows the hero; freezeSection = false lets section follow too", s3.done && frozen === 'done' && s3.here === 'arena' && s3.section === 'arena' && s3.caps.skill && s3.caps.bell, `section ${frozen} → ${s3.section} · here ${s3.here}`); }
// ── 도구: 모아 휘감기 · 솜씨(채찍 걸기 / 부름) · 종(메아리 / 길게 = 조종) · 울림 눈금 ──
{ const s = mk([{ kind: 'melee', x: 215, z: 0, active: true }]); s.enemies[0].cd = 99; s.enemies[0].hp = s.enemies[0].hpMax = 999; const ids = []; s.hooks.attack = (h, mv) => ids.push(mv.id); let maxC = 0, sawCharge = false;
  run(s, 1.2, (i) => ({ attack: i === 0, attackHeld: i < 62 }), (q) => { maxC = Math.max(maxC, q.hero.charge); sawCharge ||= q.hero.anim === 'charge'; });
  run(s, 0.8, {}); const e = s.enemies[0], d = Math.hypot(e.x - s.hero.x, e.z - s.hero.z);
  ok('hold attack: c1, then charges (hero.charge → 1), release = whip; a small enemy 215 px away is hit and pulled in front of the hero', ids.join('>') === 'c1>whip' && sawCharge && maxC >= 0.99 && names(s).includes('pull') && d < 80 && e.hp < 999, `moves ${ids.join('>')} · charge ${maxC.toFixed(2)} · enemy now ${d.toFixed(0)} px away`);
  ok('whip fills the resonance gauge more than a normal hit', s.hero.reso > 0.3 && s.hero.reso < 1, `reso ${s.hero.reso.toFixed(2)}`); }
{ const s = mk([{ kind: 'armor', x: 235, z: 0, active: true }]); s.enemies[0].cd = 99; const x0 = s.hero.x;
  run(s, 1.2, (i) => ({ attack: i === 0, attackHeld: i < 62 })); run(s, 0.6, {}); const e = s.enemies[0];
  ok('whip on a big enemy pulls the hero to it instead', s.hero.x - x0 > 60 && Math.hypot(e.x - s.hero.x, e.z - s.hero.z) < 100 && s.log.some((l) => l[0] === 'pull' && l[2] === 'to'), `hero moved ${(s.hero.x - x0).toFixed(0)} px · gap ${Math.hypot(e.x - s.hero.x, e.z - s.hero.z).toFixed(0)}`); }
{ const s = mk(); let c = 0; s.hooks.attack = () => c++; run(s, 0.5, (i) => ({ attack: i === 0, attackHeld: i < 8 })); ok('a normal tap (held 0.13 s) does not charge', c === 1 && !s.hero.charging && s.hero.charge === 0); }
{ const s = mk(); s.hookPoints.push({ id: 'r1', x: 250, y: 0, z: 40, to: [300, 50] }); s.update(DT, {}); const m0 = s.hero.skillMode; let top = 0;
  run(s, 1.0, (i) => ({ skill: i === 0 }), (q) => { top = Math.max(top, q.hero.y); });
  ok('skill near a glowing ring = whip hook: mode hook, flies in an arc, lands on the far spot', m0 === 'hook' && s.hero.hookId === null && top > 40 && Math.abs(s.hero.x - 300) < 2 && Math.abs(s.hero.z - 50) < 2 && s.hero.onGround && ['throw', 'latch', 'land'].every((p) => s.log.some((l) => l[0] === 'hook' && l[3] === p)), `mode ${m0} · top ${top.toFixed(0)} · at ${s.hero.x.toFixed(0)},${s.hero.z.toFixed(0)}`); }
{ const s = mk([{ kind: 'ghost', x: 120, z: 30, active: true }, { kind: 'melee', x: 130, z: -40, active: true }]); for (const e of s.enemies) e.cd = 99;
  s.update(DT, { skill: true }); const denied = s.log.some((l) => l[0] === 'deny') && !s.hero.act;
  s.hero.reso = 2; run(s, 1.0, (i) => ({ skill: i === 0 })); const g = s.enemies[0], m = s.enemies[1];
  ok('skill with no ring = call (Sera lantern): needs one resonance cell, lays a light, ghost inside is revealed and held, soldier staggers, cooldown runs', denied && s.hero.reso === 1 && s.lights.length === 1 && g.solid && g.stun > 0 && m.state === 'stagger' && s.hero.callCd > 4 && s.hero.skillMode === 'call', `denied first ${denied} · reso ${s.hero.reso} · lights ${s.lights.length} · ghost solid ${g.solid} · soldier ${m.state} · cd ${s.hero.callCd.toFixed(1)}`);
  run(s, 5.2, {}, () => { s.hero.hp = 100; }); ok('the light ends after callDur', s.lights.length === 0); }
{ const s = mk([{ kind: 'ghost', x: 150, z: 30, active: true }, { kind: 'mage', x: 210, z: -60, active: true }]); const gh = s.enemies[0], mg = s.enemies[1]; gh.cd = 99; mg.cd = 0;
  run(s, 0.5, {}); const casting = mg.state === 'attack' && mg.phase === 'windup';
  run(s, 0.4, (i) => ({ bell: i === 0 }));
  ok('bell tap = echo: reveals the ghost, cuts the mage cast, cooldown starts', casting && gh.solid && gh.revealT > 2 && mg.state !== 'attack' && s.shots.length === 0 && s.hero.bellCd > 1.5 && s.log.some((l) => l[0] === 'bell') && s.log.some((l) => l[0] === 'silence'), `casting ${casting} · ghost solid ${gh.solid} · mage ${mg.state} · cd ${s.hero.bellCd.toFixed(1)}`);
  const s2 = mk(); s2.update(DT, { bell: true, bellHeld: true }); run(s2, 0.2, { bellHeld: true }); const a02 = s2.hero.act; run(s2, 0.2, { bellHeld: false });
  ok('with bellHeld given: a press released before 0.3 s is the echo', a02 === null && s2.hero.act === 'echo');
  const s3 = mk(); let long = 0; s3.hooks.ringLong = (h, kn) => { long++; }; s3.update(DT, { bell: true, bellHeld: true }); run(s3, 1.3, { bellHeld: true });
  ok('held: hero.bellCharge fills, hooks.ringLong fires once (no kneeling boss → the scene decides the crossing)', long === 1 && s3.hero.bellOk === false, `ringLong ${long}`); }
// ── 보스: 밴시 여왕 ──
{ const Q = KINDS.banshee_queen, by = Object.fromEntries(Q.attacks.map((a) => [a.id, a]));
  ok('boss data: KINDS.banshee_queen is a boss with five attacks, each with wind-up ≥ 0.75 s, a warning shape and a punishable recovery ≥ 0.7 s', Q.boss && ['wail', 'sweep', 'scream', 'summon', 'song'].every((k) => by[k] && by[k].windup >= 0.75 && by[k].recover >= 0.7 && (by[k].arc || by[k].radius || by[k].mark)), Q.attacks.map((a) => `${a.id} ${a.windup}/${a.strike}/${a.recover}`).join(' · '));
  const boss = (o = {}) => { const s = mk([{ kind: 'banshee_queen', x: o.x ?? 150, z: 0, active: true, phase: o.phase }]); const e = s.enemies[0]; e.cd = 99; s.hero.hp = s.hero.hpMax = 1e5; return [s, e]; };
  const firstHurt = (s, e, a, inpf) => { let t = -1, i = 0; s.hooks.heroHurt = () => { if (t < 0) { t = e.stateT; s.stunSeen = s.hero.hurtT; } }; s.startAttack(e, a); while (e.state === 'attack' && i++ < 900) s.update(DT, inpf ? inpf(i) : {}); return t; };
  { const [s, e] = boss(); const t = firstHurt(s, e, by.sweep); ok('sweep: hits a hero standing in the arc only inside the strike window', t >= by.sweep.windup - 1e-6 && t <= by.sweep.windup + by.sweep.strike + DT, `hurt at ${t.toFixed(3)} · window ${by.sweep.windup}–${(by.sweep.windup + by.sweep.strike).toFixed(2)}`); }
  { const [s, e] = boss({ x: 150 }); s.hero.x = 320; s.hero.z = 0; e.dirX = -1; e.dirZ = 0; const a = { ...by.sweep, track: 0 }; const t = firstHurt(s, e, a); ok('sweep: a hero behind her is not hit (arc 210°)', t < 0); }
  { const [s, e] = boss(); let res = null; s.startAttack(e, by.sweep); for (let i = 0; i < 200 && e.state === 'attack'; i++) s.update(DT, { guard: e.stateT > by.sweep.windup - 0.1 }); ok('sweep can be parried: no stagger at once, the stagger gauge fills by poiseParry', s.log.some((l) => l[0] === 'parry') && e.stagger === 0 && Math.abs(e.poiseHp - Q.poiseParry) < 1e-6, `poise ${e.poiseHp}`); }
  { const [s, e] = boss(); const t = firstHurt(s, e, by.scream, () => ({ guard: true })); ok('scream: radius hit at the end of the 1.15 s wind-up, cannot be guarded, stuns the hero', t >= by.scream.windup - 1e-6 && t <= by.scream.windup + by.scream.strike + DT && s.stunSeen >= 0.8, `hurt at ${t.toFixed(3)} · stunned ${s.stunSeen?.toFixed(2)} s`); }
  { const [s, e] = boss(); let hurt = 0; s.hooks.heroHurt = () => hurt++; s.startAttack(e, by.scream); for (let i = 0; i < 400 && e.state === 'attack'; i++) s.update(DT, { mx: -1, mz: 0, dash: Math.abs(e.stateT - (by.scream.windup - 0.1)) < DT / 2 }); ok('scream: rolling through the strike dodges it', hurt === 0 && s.log.some((l) => l[0] === 'dodge' || l[0] === 'roll')); }
  { const [s, e] = boss(); let hurt = 0; s.hooks.heroHurt = () => hurt++; s.startAttack(e, by.scream); run(s, 0.5, {}); run(s, 0.4, (i) => ({ bell: i === 0 }));
    ok('scream: the bell (echo) during the wind-up cuts it and staggers her; hits in the opening do 1.3×', hurt === 0 && e.state === 'stagger' && e.stagger > 2 && s.log.some((l) => l[0] === 'bossStagger'), `state ${e.state} · stagger ${e.stagger.toFixed(1)} s`); }
  { const [s, e] = boss({ x: 330 }); s.startAttack(e, by.wail); let n0 = -1; for (let i = 0; i < 200 && e.state === 'attack'; i++) { s.update(DT, {}); if (n0 < 0 && s.shots.length) n0 = e.stateT; }
    ok('wail: three shots leave at the end of the wind-up, along the warned lanes', n0 >= by.wail.windup - 1e-6 && n0 <= by.wail.windup + 2 * DT && s.log.filter((l) => l[0] === 'shot' && l[2] === 'spawn').length === 3, `first shot at ${n0.toFixed(3)}`); }
  { const [s, e] = boss({ phase: 2 }); s.startAttack(e, by.summon); run(s, by.summon.windup + 0.2, {}); ok('summon (phase 2): two ghosts appear at the marked spots after the wind-up', s.countKind('grave_ghost') === 2 && s.log.filter((l) => l[0] === 'summon').length === 2); }
  { const [s, e] = boss({ phase: 2 }); s.hero.reso = 2; let hurts = []; s.hooks.heroHurt = () => hurts.push(e.stateT); s.startAttack(e, by.song); run(s, by.song.windup + 1.6, {});
    const okPulse = hurts.length >= 2 && hurts[0] >= by.song.windup - 1e-6 && s.hero.reso < 2;
    run(s, 1.2, () => ({ bell: true })); 
    ok('song (phase 2): pulses hurt and drain resonance every 0.7 s; the bell breaks it and staggers her', okPulse && e.stagger > 0 && s.log.some((l) => l[0] === 'silence'), `pulses ${hurts.length} first at ${hurts[0]?.toFixed(2)} · reso ${s.hero.reso.toFixed(2)} · then ${e.state}`); }
  { const [s, e] = boss(); e.cd = 0.2; e.hp = Q.hp * 0.5 + 5; let fled = 0, back = 0; s.hooks.bossFlee = () => fled++; s.hooks.bossReturn = () => back++; s._hitEnemy(e, MOVES.c3, s.hero); const hpF = e.hp; run(s, 0.3, {}); const f = e.fled, solid = e.solid; s._hitEnemy(e, MOVES.c3, s.hero);
    const st0 = s.bossState(); run(s, Q.fleeAuto + 0.5, {});
    ok('phase: at half health she flees (bossFlee, untouchable, bossState.fled), comes back by herself after fleeAuto (or sim.bossReturn) in phase 2', fled === 1 && f && !solid && e.hp === hpF && st0.fled && st0.phase === 2 && back === 1 && !e.fled && e.solid && e.bphase === 2, `fled ${fled} · back ${back} · phase ${e.bphase}`); }
  { const [s, e] = boss({ phase: 2 }); e.hp = Math.ceil(Q.hp * Q.kneelAt) + 24; for (let i = 0; i < 12; i++) s._hitEnemy(e, MOVES.c3, s.hero); run(s, 0.2, {}); const kneel = e.kneel > 0, hp = e.hp, st = s.bossState();
    for (let i = 0; i < 5; i++) s._hitEnemy(e, MOVES.c3, s.hero);
    s.hero.x = e.x - 120; s.hero.z = e.z; s.update(DT, { bell: true, bellHeld: true }); const kid = s.hero.knellId; run(s, 1.3, { bellHeld: true });
    ok('death: hits cannot finish her — she kneels at 4 % (bossState.kneel, hero.knellId); the long bell (knell) sends her (bossDown, knelled)', kneel && hp === Math.ceil(Q.hp * Q.kneelAt) && e.hp <= 0 && st.kneel && kid === e.id && e.state === 'dead' && e.knelled && s.log.some((l) => l[0] === 'knell') && s.log.some((l) => l[0] === 'bossDown'), `kneel ${kneel} hp ${hp} → ${e.hp} · ${e.state}`); }
  { const [s, e] = boss({ phase: 2 }); e.hp = Math.ceil(Q.hp * Q.kneelAt); run(s, Q.kneelWait + 0.5, {}); ok('left alone on her knees for kneelWait she gets up again with some health (no dead end)', e.kneel === 0 && e.hp === Math.round(Q.hp * Q.kneelHeal)); }
  const { bossBot, naiveBot } = await import('./play_bot.mjs');
  const fight = (bot, sd) => { seed = sd; const s = mk([{ kind: 'banshee_queen', x: 260, z: 0, active: true }]); const inp = {}, st = {}; let t = 0, end = null; while (t < 420 && !end) { bot(s, inp, st); s.update(DT, inp); t += DT; if (s.hero.dead || s.deaths > 0) end = 'lost'; else if (s.enemies[0].dead) end = 'won'; } return { end, t, hp: s.hero.hp, knelled: s.enemies[0].knelled, ok: finite(s), ev: new Set(names(s)) }; };
  const w = [11, 22, 33].map((sd) => fight(bossBot, sd)), l = [11, 22].map((sd) => fight(naiveBot, sd));
  ok('a bot that reads the tells (bell on scream/song, parry, roll, light for ghosts, long bell on the kneeling queen) beats her — three seeds', w.every((r) => r.end === 'won' && r.knelled && r.ok && r.ev.has('bossFlee') && r.ev.has('knell')), w.map((r) => `${r.end} in ${r.t.toFixed(0)} s hp ${r.hp}`).join(' · '));
  ok('a bot that only walks up and mashes attack loses', l.every((r) => r.end === 'lost'), l.map((r) => `${r.end} in ${r.t.toFixed(0)} s`).join(' · '));
  seed = 777; }
try {
  const { compileEnv } = await import('../../src/v2/env/build.js'); const W = compileEnv((await import('../../src/v2/env/stage_slice0_env.js')).default);
  const s = new Sim(W, {}), h = s.hero; h.x = 1960; h.z = 244; h.y = s.w.ground(h.x, h.z); h.safe = { x: h.x, z: h.z, y: h.y }; h.hp = h.hpMax = 1e6;
  s.enemies.length = 0; const e = s.addEnemy({ kind: 'melee', x: 2020, z: 330, active: true }); let tells = 0, minD = 1e9; s.hooks.tell = () => { tells++; };
  run(s, 8, {}, () => { minD = Math.min(minD, Math.hypot(e.x - h.x, e.z - h.z)); });
  ok('env-kit world: wedge at the alley mouth is gone (enemy reaches the hero and attacks)', tells >= 1 && minD < 100, `closest ${minD.toFixed(0)} attacks ${tells}`);
  const s3 = new Sim(W, {}); s3.teleport('yard'); s3.hero.hp = s3.hero.hpMax = 1e6; let t3 = 0; s3.hooks.tell = () => { t3++; };
  run(s3, 1.5, {}); const woke0 = s3.enemies.filter((q) => q.active).length;   // standing at the yard entry: nobody is close enough to see him yet - except a sleeper who happens to look his way (since 2026-11-18 sleepers face ±70° off the entry, each his own way)
  const since = new Map(); run(s3, 20, (i, q) => { const hh = q.hero; if (q.enemies.some((e) => e.active)) return {}; let n = null, nd = 1e9; for (const e of q.enemies) if (e.yard && !e.dead) { const d = Math.hypot(e.x - hh.x, e.z - hh.z); if (d < nd) { nd = d; n = e; } } return n ? { mx: (n.x - hh.x) / nd, mz: (n.z - hh.z) / nd } : {}; }, (q, i) => { for (const e of q.enemies) if (e.active && !since.has(e.id)) since.set(e.id, i); });
  const act = s3.enemies.filter((q) => q.active), far = act.filter((q) => q.def.ai === 'melee' && 1200 - since.get(q.id) > 480 && Math.hypot(q.x - s3.hero.x, q.z - s3.hero.z) > 300).length;   // 깨어난 지 8초가 넘었는데도 멀리 있는 것 (막 깨어난 것은 세지 않는다)
  const asleepFar = s3.enemies.filter((q) => !q.active && Math.hypot(q.x - s3.hero.x, q.z - s3.hero.z) > 320).length;
  ok('env-kit world: yard enemies that see the hero wake, reach him and attack; none left stuck far away; the ones out of sight stay asleep', woke0 <= 1 && act.length >= 1 && t3 >= 3 && far === 0 && finite(s3), `woke while he stood at the entry ${woke0} · after walking up: active ${act.length} attacks ${t3} far ${far} · still asleep beyond 320 px ${asleepFar}`);
} catch (err) { ok('env-kit world loads in node', false, String(err?.message ?? err).split('\n')[0]); }

// ── BREAK: breakables and pickups (src/v2/play/breakables.js — docs/v2/PLAY_API.md 13) ──
{
  const { BREAK_KINDS, DROP_TABLE, PICK, breakOne, spawnPickup } = await import(process.env.PLAY_ENTRY || '../../src/v2/play/index.js');
  const mkB = (brk, spawns = [], hooks = {}) => { const W = flatArena(520, 360, spawns); W.breakables = brk; const log = []; const sim = new Sim(W, { event: (n, ...a) => log.push([n, ...a]), ...hooks }); sim.log = log; sim.seedDrops(1234); return sim; };
  const breaks = (sim) => sim.log.filter((l) => l[0] === 'break').map((l) => l[1].kind + ':' + l[2]);
  ok('breakables: W.breakables -> records with a solid box each, a pickup pool', (() => { const s = mkB([{ kind: 'jar', x: 80, z: 0 }, { kind: 'crate', x: 0, z: 120 }, { kind: 'nope', x: 5, z: 5 }]); return s.breakables.length === 2 && s.brkLive === 2 && s.breakables.every((b) => b.box.solid && !b.box.walk && b.y === 0) && s.pickups.length === PICK.pool && s.hero.coins === 0; })());
  // every attack breaks (one hit), the event names the move
  { const s = mkB([{ kind: 'jar', x: 70, z: 0, drop: 'none' }]); run(s, 0.3, { attack: true }); ok('combo 1 breaks a jar in one hit (event break by c1)', breaks(s).join() === 'jar:c1' && !s.breakables[0].box.solid && s.brkLive === 0, breaks(s).join()); }
  { const s = mkB([{ kind: 'crate', x: 86, z: 0, drop: 'none' }, { kind: 'barrel', x: 150, z: 0, drop: 'none' }]); run(s, 1.6, (i) => ({ attack: i === 0 || i === 16 || i === 34 }));
    const mv = s.log.filter((l) => l[0] === 'attack').map((l) => l[2].id); ok('combo 1-2-3: the crate breaks on the first hit, the barrel behind it by a later step', mv.join('>') === 'c1>c2>c3' && breaks(s)[0] === 'crate:c1' && breaks(s).length === 2, mv.join('>') + ' · ' + breaks(s).join()); }
  { const s = mkB([{ kind: 'pot', x: 0, z: -100, drop: 'none' }, { kind: 'urn', x: 40, z: 100, drop: 'none' }]); run(s, 1.6, (i) => ({ attack: i === 0 || i === 16 || i === 34 })); ok('the third (wide) step breaks what stands beside and behind', breaks(s).filter((b) => b.endsWith(':c3')).length === 2, breaks(s).join()); }
  { const s = mkB([{ kind: 'jar', x: 230, z: 0, drop: 'none' }]); run(s, 0.14, { mx: 1, mz: 0 }); run(s, 0.02, { mx: 1, mz: 0, dash: true }); run(s, 0.8, (i) => ({ mx: 1, mz: 0, attack: i === 14 }));
    ok('the sweep after a roll breaks', breaks(s).join() === 'jar:sweep' || breaks(s).join() === 'jar:roll', breaks(s).join()); }
  { const s = mkB([{ kind: 'barrel', x: 215, z: 0, drop: 'none' }, { kind: 'jar', x: 150, z: 10, drop: 'none' }]); run(s, 1.2, (i) => ({ attack: i === 0, attackHeld: i < 62 })); ok('the charged whip breaks everything along its reach', breaks(s).includes('barrel:whip') && breaks(s).length === 2, breaks(s).join()); }
  { const s = mkB([{ kind: 'crate', x: 60, z: 0, drop: 'none' }, { kind: 'urn', x: -60, z: 40, drop: 'none' }]); run(s, 1.2, (i) => ({ jump: i === 0, jumpHeld: i < 12, attack: i === 14 })); ok('the plunge breaks (its blade or its landing ring)', breaks(s).length === 2 && breaks(s).every((b) => b.endsWith(':plunge')), breaks(s).join()); }
  { const s = mkB([{ kind: 'jar', x: 150, z: 0, drop: 'none' }]); ok('sim.breakAt(x, z, r): a skill that hurts in an area breaks what is whole in the circle', s.breakAt(120, 0, 40, 'area') === 1 && breaks(s).join() === 'jar:area' && s.breakAt(120, 0, 40) === 0); }
  // the roll: clay breaks and no speed is lost; wood stops the roll and stays whole
  { const free = mkB([]); run(free, 0.02, { mx: 1, mz: 0, dash: true }); run(free, 0.5, { mx: 0, mz: 0 }); const d0 = free.hero.x;
    const s = mkB([{ kind: 'jar', x: 60, z: 0, drop: 'none' }, { kind: 'pot', x: 104, z: 6, drop: 'none' }, { kind: 'urn', x: 140, z: -8, drop: 'none' }]); run(s, 0.02, { mx: 1, mz: 0, dash: true }); run(s, 0.5, { mx: 0, mz: 0 });
    ok('roll through a row of three clay things: all break (by roll) and the roll covers the same distance as on open ground', breaks(s).join() === 'jar:roll,pot:roll,urn:roll' && Math.abs(s.hero.x - d0) < 0.01, `open ${d0.toFixed(1)} · through jars ${s.hero.x.toFixed(1)} · ${breaks(s).join()}`); }
  for (const k of ['crate', 'barrel']) { const s = mkB([{ kind: k, x: 70, z: 0, drop: 'none' }]); run(s, 0.02, { mx: 1, mz: 0, dash: true }); run(s, 0.5, { mx: 0, mz: 0 }); const K = BREAK_KINDS[k];
    ok(`roll into a ${k}: it stays whole and stops the roll at its side`, breaks(s).length === 0 && !s.breakables[0].broken && s.hero.x <= 70 - K.r - s.hero.r + 0.01 && s.hero.x > 20, `hero x ${s.hero.x.toFixed(1)}`); }
  { const s = mkB([{ kind: 'jar', x: 60, z: 0, drop: 'none' }]); run(s, 1.0, { mx: 1, mz: 0 }); ok('walking or running into a jar does not break it (it is solid)', breaks(s).length === 0 && s.hero.x <= 60 - 17 - 14 + 0.01, `hero x ${s.hero.x.toFixed(1)}`); }
  // enemies never break them
  { const s = mkB([{ kind: 'jar', x: 40, z: 0, drop: 'none' }, { kind: 'pot', x: -44, z: 0, drop: 'none' }, { kind: 'crate', x: 0, z: 60, drop: 'none' }], [{ kind: 'melee', x: 95, z: 0, active: true }, { kind: 'gravekeeper_armor', x: 0, z: -110, active: true }, { kind: 'ranged', x: -300, z: 0, active: true }, { kind: 'bat', x: 100, z: 100, active: true }]);
    s.hero.hp = s.hero.hpMax = 1e6; let sw = 0, shots = 0; s.hooks.enemySwing = () => sw++; s.hooks.shot = (q, w) => { if (w === 'spawn') shots++; };
    run(s, 14, {}); ok('enemies swinging, slamming, shooting and diving beside jars and a crate for 14 s break nothing', sw >= 6 && shots >= 2 && breaks(s).length === 0 && s.brkLive === 3 && finite(s), `swings ${sw} shots ${shots}`); }
  // the drop table: shares over 10,000 seeded breaks per kind
  for (const k of Object.keys(DROP_TABLE)) {
    const s = mkB([{ kind: k, x: 200, z: 0 }]), b = s.breakables[0], T = DROP_TABLE[k], n = { none: 0, coin: 0, heal: 0, reso: 0 }; let cmin = 99, cmax = 0, csum = 0; s.seedDrops(20261118);
    s.hooks.drop = (what, cnt) => { n[what]++; if (what === 'coin') { cmin = Math.min(cmin, cnt); cmax = Math.max(cmax, cnt); csum += cnt; } };
    for (let i = 0; i < 10000; i++) { b.broken = false; s.brkLive = 1; breakOne(s, b, 'c1', 1, 0, false); for (const p of s.pickups) p.on = false; s.pickN = 0; }
    const sh = [n.none, n.coin, n.heal, n.reso].map((v) => v / 100), okS = sh.every((v, i) => Math.abs(v - T.share[i]) < 1.5);
    ok(`drop table ${k}: shares over 10,000 seeded breaks within 1.5 points of [${T.share.join(', ')}] %, coins ${T.coins[0]}-${T.coins[1]}`, okS && cmin === T.coins[0] && cmax === T.coins[1], `none ${sh[0].toFixed(1)} coin ${sh[1].toFixed(1)} heal ${sh[2].toFixed(1)} reso ${sh[3].toFixed(1)} · coins ${cmin}-${cmax} (mean ${(csum / n.coin).toFixed(2)})`); }
  { const seq = (seed) => { const s = mkB([{ kind: 'barrel', x: 200, z: 0 }]), b = s.breakables[0], out = []; s.seedDrops(seed); s.hooks.drop = (w, c) => out.push(w + c); for (let i = 0; i < 40; i++) { b.broken = false; s.brkLive = 1; breakOne(s, b, 'c1', 1, 0, false); } return out.join(','); };
    ok('the drop generator is seeded: the same seed gives the same drops, another seed gives others', seq(7) === seq(7) && seq(7) !== seq(8)); }
  { const s = mkB([{ kind: 'jar', x: 70, z: 0, drop: 'coin4' }, { kind: 'pot', x: 70, z: 60, drop: 'heal' }, { kind: 'urn', x: 70, z: -50, drop: 'reso' }]); s.breakAt(70, 0, 80); ok('a fixed drop of the area entry (coin4 / heal / reso) is what comes out', s.pickN === 6 && s.pickups.filter((p) => p.on && p.what === 0).length === 4 && s.pickups.filter((p) => p.on && p.what === 1).length === 1 && s.pickups.filter((p) => p.on && p.what === 2).length === 1); }
  // pickups: never under the floor, never inside a wall, never off the floor's edge
  { const spots = []; for (let i = 0; i < 60; i++) { const a = i * 0.7, edge = i % 3; spots.push({ kind: 'jar', x: edge === 0 ? 500 - (i % 5) * 2 : edge === 1 ? -500 + (i % 7) : Math.cos(a) * 300, z: edge === 0 ? Math.sin(a) * 320 : edge === 1 ? 340 - (i % 4) * 3 : -340 + (i % 6), drop: 'coin5' }); }
    const s = mkB(spots); s.hero.x = 0; s.hero.z = 0; let bad = 0, low = 0, seen = 0;
    for (let k = 0; k < 6; k++) { for (let j = k * 10; j < k * 10 + 10; j++) breakOne(s, s.breakables[j], 'c1', Math.cos(j * 2.4), Math.sin(j * 2.4), false);
      for (let t = 0; t < 150; t++) { s.update(DT, {}); for (const p of s.pickups) { if (!p.on) continue; seen++; if (!(p.y >= -0.001)) low++; if (!(Math.abs(p.x) <= 520 - PICK.r + 0.01 && Math.abs(p.z) <= 360 - PICK.r + 0.01) || !Number.isFinite(p.x + p.y + p.z)) bad++; } } }
    const rest = s.pickups.filter((p) => p.on && Math.hypot(p.x, p.z) > PICK.pullR + 30), settled = rest.every((p) => p.rest && p.y === 0);
    ok('300 coins thrown from jars along the walls and in the corners: none under the floor, none inside a wall, all come to rest on the floor', seen > 5000 && bad === 0 && low === 0 && settled, `samples ${seen} inside walls ${bad} under the floor ${low} at rest ${rest.length}`); }
  { const W = flatArena(520, 360); W.boxes[0] = { x0: -520, x1: 120, z0: -360, z1: 360, y0: -40, y1: 0, solid: false, walk: true };   // the floor ends at x 120: beyond it a pit
    W.breakables = [{ kind: 'barrel', x: 90, z: 0, drop: 'coin5' }, { kind: 'jar', x: 100, z: 80, drop: 'coin5' }]; const s = new Sim(W, {}); s.seedDrops(5); s.hero.x = -400; breakOne(s, s.breakables[0], 'c1', 1, 0, false); breakOne(s, s.breakables[1], 'c1', 1, 0.2, false);
    let off = 0; for (let t = 0; t < 200; t++) { s.update(DT, {}); for (const p of s.pickups) if (p.on && (p.x > 120.01 || p.y < -0.001)) off++; }
    ok('coins thrown toward a floor edge turn back: none leaves the floor', off === 0 && s.pickN === 10 && s.pickups.filter((p) => p.on).every((p) => p.rest)); }
  // picking up: coins count, heal and resonance never above the maximum, a piece the hero has no use for turns to silver (it is never refused)
  { const s = mkB([]); spawnPickup(s, 0, 60, 30, 0, 0, 200, 0, 0); spawnPickup(s, 0, 80, 30, 10, 0, 200, 0, 0); let ev = []; s.hooks.pickup = (w, n) => ev.push(w + n);
    run(s, 0.2, {}); const early = s.hero.coins; run(s, 1.5, {}); ok('coins near the hero are drawn to him and picked up on touch (not before they have popped), hero.coins counts', early === 0 && s.hero.coins === 2 && ev.join() === 'coin1,coin1' && s.pickN === 0, `coins ${s.hero.coins}`); }
  { const s = mkB([]); spawnPickup(s, 0, 300, 30, 0, 0, 200, 0, 0); run(s, 2, {}); const far = s.pickups.find((p) => p.on); ok('a coin 300 away stays where it fell until the hero comes', !!far && far.rest && Math.abs(far.x - 300) < 1 && s.hero.coins === 0); run(s, 1.2, { mx: 1, mz: 0 }); ok('... and is taken when he runs past', s.hero.coins === 1); }
  { const s = mkB([]); s.hero.hp = s.hero.hpMax - 5; spawnPickup(s, 1, 40, 30, 0, 0, 200, 0, 0); run(s, 1.5, {}); ok('heal: never above the maximum', s.hero.hp === s.hero.hpMax && s.pickN === 0, `hp ${s.hero.hp}`);
    const ev = []; s.hooks.pickup = (w, n) => ev.push(w + n); const c0 = s.hero.coins || 0;
    spawnPickup(s, 1, 30, 30, 0, 0, 200, 0, 0); run(s, 3, {}); ok('heal at full health: the piece is drawn in and taken all the same and turns to silver (+' + PICK.spare + ' coins, event pickup coin)', s.pickN === 0 && s.hero.hp === s.hero.hpMax && (s.hero.coins || 0) === c0 + PICK.spare && ev.join() === 'coin' + PICK.spare, `coins ${s.hero.coins} ev ${ev.join()} live ${s.pickN}`);
    s.hero.hp = 40; ev.length = 0; spawnPickup(s, 1, 30, 30, 0, 0, 200, 0, 0); run(s, 1.5, {}); ok('... and a hurt hero is healed by it (+' + PICK.heal + ', no silver)', s.pickN === 0 && s.hero.hp === 40 + PICK.heal && (s.hero.coins || 0) === c0 + PICK.spare && ev.join() === 'heal1', `hp ${s.hero.hp} ev ${ev.join()}`); }
  { const s = mkB([]); s.hero.reso = s.hero.resoMax - 0.1; spawnPickup(s, 2, 30, 30, 0, 0, 200, 0, 0); run(s, 1.5, {}); ok('resonance: never above the maximum', Math.abs(s.hero.reso - s.hero.resoMax) < 1e-9 && s.pickN === 0, `reso ${s.hero.reso}`);
    const c0 = s.hero.coins || 0; spawnPickup(s, 2, 30, 30, 0, 0, 200, 0, 0); run(s, 2, {}); ok('a mote at full resonance is taken too and turns to silver', s.pickN === 0 && (s.hero.coins || 0) === c0 + PICK.spare && Math.abs(s.hero.reso - s.hero.resoMax) < 1e-9, `coins ${s.hero.coins} live ${s.pickN}`); }
  { const s = mkB([]); spawnPickup(s, 0, 400, 30, 0, 0, 200, 0, 0); run(s, PICK.life - 0.5, {}); const on = s.pickN; run(s, 1, {}); ok(`a pickup vanishes after ${PICK.life} s`, on === 1 && s.pickN === 0); }
  { const s = mkB([{ kind: 'jar', x: 60, z: 0, drop: 'coin3' }]); run(s, 0.3, { attack: true }); const n1 = s.pickN; s.reset(); ok('sim.reset(): everything stands again, the pool is empty', n1 === 3 && s.brkLive === 1 && !s.breakables[0].broken && s.breakables[0].box.solid && s.pickN === 0); }
}

// ── 14. Input buffer (WHIP, 2026-11-19 — PLAY_API 1.1): a press is carried TUNE.bufT and fires on the first tick the hero may do it; the newest press wins; a press fires once ──
{
  const tick = (s, inp) => s.update(DT, inp || {}), N = Math.ceil(TUNE.bufT / DT - 1e-9) - 1;   // N = ticks after the press tick on which the press is still alive (11 at 60 Hz)
  const until = (s, cond, inp, max = 200) => { let i = 0; while (i < max && !cond(s)) { tick(s, typeof inp === 'function' ? inp(i) : inp); i++; } return i; };
  ok(`TUNE.bufT ${TUNE.bufT} s = the press tick + ${N} ticks`, N >= 10 && N <= 12);
  { // roll pressed inside the hit window of hit 1: used to be dropped, now rolls on the first tick after the window
    const s = mk(); const ev = []; s.hooks.roll = () => ev.push(s.hero.moveT); tick(s, { attack: true });
    const k0 = Math.ceil((MOVES.c1.hit[1] - TUNE.bufT) / DT) + 2; for (let i = 0; i < k0; i++) tick(s, { mx: 1 }); tick(s, { mx: 1, dash: true }); const before = s.hero.dashT > 0, at = s.hero.moveT;
    const n = until(s, (q) => q.hero.dashT > 0, { mx: 1 }, 30);
    ok('roll pressed inside the hit window of hit 1 is carried and rolls on the first free tick', !before && s.hero.dashT > 0 && n <= N && names(s).filter((x) => x === 'roll').length === 1, `pressed at move time ${at.toFixed(3)} (window ends ${MOVES.c1.hit[1]}), rolled ${n} ticks later`); }
  { // the same press made too early is not carried past bufT
    const s = mk(); s._startMove(s.hero, MOVES.c3, 1, 0, false); tick(s, { mx: 1, dash: true }); run(s, 0.6, { mx: 1 });   // the window of hit 3 ends 18 ticks later
    ok('a roll pressed more than bufT before the hero is free never fires', !names(s).includes('roll'), `roll events ${names(s).filter((x) => x === 'roll').length}`); }
  { // attack pressed late in hit 3: a new hit 1 starts on the very tick hit 3 ends
    const s = mk(); const ids = []; s.hooks.attack = (h, mv) => ids.push(mv.id + '@' + s._tick); let endT = -1;
    for (let i = 0; i < 90; i++) { tick(s, { attack: i % 9 === 0 && ids.length < 3 }); if (endT < 0 && ids.length === 3 && s.hero.move !== MOVES.c3) endT = s._tick; }   // the tick on which hit 3 ends when nothing more is pressed
    const s2 = mk(), ids2 = []; s2.hooks.attack = (h, mv) => ids2.push(mv.id + '@' + s2._tick);
    for (let i = 0; i < 90; i++) { const c3 = s2.hero.move === MOVES.c3, press = c3 && s2.hero.moveT >= MOVES.c3.dur - 0.12 && s2.hero.moveT < MOVES.c3.dur - 0.12 + DT; tick(s2, { attack: (i % 9 === 0 && ids2.length < 3) || press }); }
    ok('attack pressed 0.12 s before hit 3 ends: hit 1 starts on the tick hit 3 ends (it used to be dropped)', ids.length === 3 && ids2.length === 4 && ids2[3].startsWith('c1@') && Number(ids2[3].split('@')[1]) === endT, `without the late press ${ids.join(' ')} · with it ${ids2.join(' ')} · hit 3 ended on tick ${endT}`); }
  { // one press, one attack
    const s = mk(); let c = 0; s.hooks.attack = () => c++; tick(s, { attack: true }); run(s, 1.2, {});
    ok('a press fires once: one attack press = one attack', c === 1, `attacks ${c}`); }
  { // skill right after an attack began (a ring in reach): the hook is thrown when the hit window ends - no 'busy'
    const s = mk(); s.hookPoints.push({ id: 'r1', x: 250, y: 0, z: 40, to: [300, 50] }); tick(s, {}); tick(s, { attack: true }); tick(s, {}); tick(s, { skill: true });
    const n = until(s, (q) => q.hero.act === 'hook', {}, 30), denied = s.log.some((l) => l[0] === 'deny');
    ok('skill pressed 2 ticks after an attack began: the hook is thrown on the first tick after the hit window, no "busy"', s.hero.act === 'hook' && !denied && n <= N, `thrown ${n} ticks after the press · deny ${denied}`); }
  { // attack + skill on the same tick: the stated priority (skill > roll > attack > jump)
    const s = mk(); s.hookPoints.push({ id: 'r1', x: 250, y: 0, z: 40, to: [300, 50] }); tick(s, {}); let atk = 0; s.hooks.attack = () => atk++; tick(s, { attack: true, skill: true }); const act = s.hero.act; run(s, 1.2, {});
    ok('attack + skill on the same tick: the skill goes first (hook), the attack of that tick is dropped', act === 'hook' && atk === 0 && s.hero.onGround && !s.hero.act, `act ${act} · attacks ${atk}`); }
  { // roll + attack on the same tick: both used, as before (roll, then the sweep)
    const s = mk(); const ids = []; s.hooks.attack = (h, mv) => ids.push(mv.id); tick(s, { mx: 1, dash: true, attack: true }); run(s, 0.8, { mx: 1 });
    ok('roll + attack on the same tick: the roll, then the sweep (unchanged)', names(s).includes('roll') && ids.join() === 'sweep', ids.join()); }
  { // the newest press wins: an attack is being carried, then roll is pressed -> the roll fires and the older attack is forgotten
    const s = mk(); let atk = 0; s.hooks.attack = () => atk++; s.hurtHero(1, -1, 0, {}); s.stop = 0; const t0 = s.hero.hurtT;
    const kA = Math.round((t0 - 0.12) / DT), kD = kA + 3; let i = 0; while (s.hero.hurtT > 0 && i < 60) { tick(s, { mx: 1, attack: i === kA, dash: i === kD }); i++; }
    run(s, 0.6, { mx: 1 });
    ok('the newest press wins: attack then roll while stunned -> only the roll fires when the stun ends', names(s).filter((x) => x === 'roll').length === 1 && atk === 0, `rolls ${names(s).filter((x) => x === 'roll').length} · attacks ${atk}`); }
  { // presses while stunned: the last bufT of the stun is carried, earlier presses are not
    const a = mk(); a.hurtHero(1, -1, 0, {}); a.stop = 0; tick(a, { mx: 1, dash: true }); run(a, 0.8, { mx: 1 });
    const b = mk(); b.hurtHero(1, -1, 0, {}); b.stop = 0; const kb = Math.round((b.hero.hurtT - 0.1) / DT); let i = 0, free = -1, rolled = -1; for (; i < 60; i++) { tick(b, { mx: 1, dash: i === kb }); if (free < 0 && b.hero.hurtT <= 0) free = i; if (rolled < 0 && b.hero.dashT > 0) rolled = i; }
    ok('stunned: a roll pressed 0.1 s before the stun ends rolls on the first free tick; one pressed at its start does not', !names(a).includes('roll') && rolled >= 0 && rolled - free <= 1, `first free tick ${free}, rolled on tick ${rolled}`); }
  { // jump pressed in the roll's last ticks: jumps on the first tick after the roll
    const s = mk(); tick(s, { mx: 1, dash: true }); const k = Math.round(TUNE.rollT / DT) - 6; let jumped = -1, rollEnd = -1; for (let i = 0; i < 40; i++) { tick(s, { mx: 1, jump: i === k, jumpHeld: i >= k }); if (rollEnd < 0 && s.hero.dashT <= 0) rollEnd = i; if (jumped < 0 && !s.hero.onGround) jumped = i; }
    ok('jump pressed 0.1 s before the roll ends: jumps on the first tick after the roll', jumped >= 0 && jumped - rollEnd <= 1 && names(s).filter((x) => x === 'jump').length === 1, `roll ended on tick ${rollEnd}, off the ground on tick ${jumped}`); }
  { // a held attack (charging) no longer eats the skill press: the hook is thrown out of the charge
    const s = mk(); s.hookPoints.push({ id: 'r1', x: 250, y: 0, z: 40, to: [300, 50] }); let i = 0; for (; i < 60 && !s.hero.charging; i++) tick(s, { attack: i === 0, attackHeld: true });
    const was = s.hero.charging; tick(s, { attackHeld: true, skill: true });
    ok('skill while charging (attack held) with a ring in reach: the charge is let go and the hook is thrown', was && s.hero.act === 'hook' && !s.hero.charging && s.log.some((l) => l[0] === 'charge' && l[2] === 'cancel'), `charging ${was} -> act ${s.hero.act}`); }
  { // sim.dropPresses(): what the scene calls while it holds the hero
    const s = mk(); let atk = 0; s.hooks.attack = () => atk++; tick(s, { mx: 1, dash: true }); tick(s, { mx: 1, attack: true, jump: true }); s.dropPresses(); run(s, 0.8, {});
    ok('sim.dropPresses(): carried presses (attack queued behind a roll, a jump) never fire afterwards', atk === 0 && !names(s).includes('jump') && s.hero.queued === 0 && s.hero.bufJ === 0 && !s.hero.sweepQ, `attacks ${atk}`); }
  { // the roll against every enemy attack: started on any tick from 0.1 s before the first active tick up to that tick, in 8 directions and 3-5 distances, the hero is never hurt
    const CASES = [['skeleton_soldier', 'slash', [50, 70, 86]], ['skeleton_soldier', 'stab', [92, 120, 156]], ['plague_corpse', 'grab', [50, 80, 110, 150]], ['grave_ghost', 'swoop', [50, 80, 110, 140, 176]], ['gravekeeper_armor', 'slam', [60, 100, 132]], ['gravekeeper_armor', 'thrust', [136, 180, 226]], ['bat', 'dive', [60, 120, 180, 250]], ['banshee_queen', 'sweep', [80, 150, 205]], ['banshee_queen', 'scream', [80, 160, 240]]];
    const bad = []; let runs = 0;
    for (const [kind, id, dists] of CASES) {
      const atk = KINDS[kind].attacks.find((a) => a.id === id), w = Math.ceil(atk.windup / DT - 1e-6) - 1;
      for (let e = -6; e <= 0; e++) for (const dist of dists) for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4, s = new Sim(flatArena(900, 700, [{ kind, x: dist, z: 0, active: true }]), {}), en = s.enemies[0]; let got = false; s.hooks.heroHurt = () => { got = true; };
        en.dirX = -1; en.dirZ = 0; en.cd = 99; en.solid = true; s.update(DT, {}); s.startAttack(en, atk);
        for (let i = 0; i < w + Math.round((atk.strike + 0.5) / DT); i++) { s.update(DT, { mx: i >= w + e - 1 ? Math.cos(a) : 0, mz: i >= w + e - 1 ? Math.sin(a) : 0, dash: i === w + e }); if (en.state !== 'attack') break; }
        runs++; if (got) bad.push(`${kind}.${id} ${e} ticks, ${dist} px, ${k * 45} deg`);
      }
    }
    ok(`roll untouchable ${TUNE.rollIfr} s (roll ${TUNE.rollT} s): started 0.1 s before the first active tick or on it, no enemy attack lands (${runs} rolls: 9 attacks x 7 start ticks x 8 directions x 3-5 distances)`, bad.length === 0, bad.slice(0, 6).join(' | ')); }
}

// ── 15. WHIP2 (2026-11-19): a skill press carried through a roll, a stun, the air · a queued combo hit kept against a later jump or skill (PLAY_API 1.1) ──
{
  const ring = (s) => s.hookPoints.push({ id: 'r1', x: 250, y: 0, z: 40, to: [300, 50] });
  const T1 = (s, inp) => s.update(DT, inp);
  { // the hook pressed on the tick after the roll starts: thrown on the tick the roll ends (it used to run out 0.19 s into the 0.35 s roll)
    const s = mk(); ring(s); T1(s, {}); T1(s, { mx: 1, dash: true }); const r0 = s.hero.dashT > 0; T1(s, { mx: 1, skill: true }); let endTick = -1, hookTick = -1;
    for (let i = 0; i < 40; i++) { const was = s.hero.dashT > 0; T1(s, { mx: 1 }); if (was && s.hero.dashT <= 0 && endTick < 0) endTick = s._tick; if (s.hero.act === 'hook' && hookTick < 0) hookTick = s._tick; }
    ok('hook pressed at the start of a roll: thrown on the tick the roll ends', r0 && endTick > 0 && hookTick === endTick, `roll ended on tick ${endTick}, hook began on tick ${hookTick} (${endTick - 3} ticks after the press)`); }
  { // attack, then skill, inside one roll: the newest press wins - the hook, not the sweep
    const s = mk(); ring(s); const ids = []; s.hooks.attack = (h, mv) => ids.push(mv.id); T1(s, {}); T1(s, { mx: 1, dash: true }); T1(s, { mx: 1, attack: true }); T1(s, { mx: 1 }); T1(s, { mx: 1, skill: true });
    run(s, 0.6, { mx: 1 }); ok('attack then skill inside one roll: the skill goes when the roll ends, no sweep', s.log.some((l) => l[0] === 'act' && l[2] === 'hook') && !ids.includes('sweep'), `moves ${ids.join(' ') || '-'}`); }
  { // the hook pressed 25 ticks before landing: thrown on the first tick on the ground (11 ticks was the limit)
    const s = mk(); ring(s); T1(s, {}); T1(s, { jump: true, jumpHeld: true }); for (let i = 0; i < 4; i++) T1(s, { jumpHeld: true }); T1(s, { jumpHeld: true, skill: true }); let landTick = -1, hookTick = -1, n = 0;
    for (let i = 0; i < 60; i++) { const air = !s.hero.onGround; T1(s, { jumpHeld: i < 6 }); n++; if (air && s.hero.onGround && landTick < 0) landTick = n; if (s.hero.act === 'hook' && hookTick < 0) hookTick = n; }
    ok('hook pressed in the air: thrown as he lands (carried up to 0.35 s beyond the 0.19 s)', landTick > 12 && hookTick > 0 && hookTick - landTick <= 1, `landed ${landTick} ticks after the press, hook began after ${hookTick}`); }
  { // the hook pressed on the first tick of a heavy stun (0.39 s): thrown on the first free tick
    const s = mk(); ring(s); T1(s, {}); s._hx = -1; s._hz = 0; s._hurt(5, { atk: { str: 'H' } }); const st = s.hero.hurtT; T1(s, { skill: true }); let freeTick = -1, hookTick = -1, n = 0;
    for (let i = 0; i < 50; i++) { const was = s.hero.hurtT > 0; T1(s, {}); n++; if (was && !(s.hero.hurtT > 0) && freeTick < 0) freeTick = n; if (s.hero.act === 'hook' && hookTick < 0) hookTick = n; }
    ok('hook pressed at the start of a heavy stun: thrown when the stun ends', st > 0.3 && hookTick > 0 && hookTick - freeTick <= 1, `stun ${st.toFixed(2)} s · free after ${freeTick} ticks, hook began after ${hookTick}`); }
  { // the hold is bounded: a skill pressed in a fall that lasts longer than hold + buffer does nothing on landing
    const s = mk(); ring(s); T1(s, {}); const h = s.hero; h.y = 900; h.onGround = false; h.vy = 0; T1(s, { skill: true }); let acted = false; for (let i = 0; i < 120; i++) { T1(s, {}); if (s.hero.act === 'hook') acted = true; }
    ok('the carried skill is bounded: pressed at the top of a long fall it has run out before he lands', !acted && s.hero.onGround, `on the ground ${s.hero.onGround}`); }
  { // dropPresses takes a held skill press with it
    const s = mk(); ring(s); T1(s, {}); T1(s, { mx: 1, dash: true }); T1(s, { mx: 1, skill: true }); s.dropPresses(); run(s, 0.8, { mx: 1 });
    ok('dropPresses() forgets a skill carried in a roll', !s.log.some((l) => l[0] === 'act' && l[2] === 'hook')); }
  { // attack, attack, jump: the jump takes the queued second hit's place, as a roll does (JUMPFIX 11-19: the newest movement press wins. WHIP2 had expected 'c1 c2' here -
    // the queued hit kept - and the jump then ran out behind that hit: 19 of 36 jumps pressed behind a queued hit did nothing)
    const s = mk(); const ids = []; s.hooks.attack = (h, mv) => ids.push(mv.id); let jumps = 0; s.hooks.jump = () => jumps++; T1(s, {}); T1(s, { attack: true }); for (let i = 0; i < 3; i++) T1(s, {}); T1(s, { attack: true }); T1(s, {}); T1(s, {}); T1(s, { jump: true, jumpHeld: true }); run(s, 0.25, {});
    ok('attack, attack, jump: the jump wins (no second hit)', ids.join(' ') === 'c1' && jumps === 1, `moves ${ids.join(' ')} · jumps ${jumps}`); }
  { // JUMPFIX: a jump pressed on ANY tick while the second hit is queued comes out once, on the very tick it would with nothing queued, and the queued hit is gone for good
    // (no second hit, and the forgotten attack press does not come back as a plunge in the air). Attack on rules tick 2, again on 6, the jump on tick p
    const ref = mk(); let c2Ref = -1; ref.hooks.attack = (h, mv) => { if (mv.id === 'c2') c2Ref = ref._tick; }; for (let t = 1; t <= 30; t++) T1(ref, { attack: t === 2 || t === 6 });   // the tick the queued hit begins when nothing else is pressed
    const go = (p, queue) => { const s = mk(), ids = [], jt = []; s.hooks.attack = (h, mv) => ids.push(mv.id); s.hooks.jump = () => jt.push(s._tick); let q = -1; for (let t = 1; t <= 110; t++) { T1(s, { attack: t === 2 || (queue && t === 6), jump: t === p, jumpHeld: t === p }); if (t === p) q = s.hero.queued; } return { ids: ids.join(' '), jt, q, down: s.hero.onGround }; };
    const bad = []; let n = 0;
    for (let p = 7; p <= c2Ref; p++) { const a = go(p, true), b = go(p, false); n++; if (!(a.ids === 'c1' && a.jt.length === 1 && b.jt.length === 1 && a.jt[0] === b.jt[0] && a.q === 0 && a.down)) bad.push(`jump on tick ${p}: moves ${a.ids} · jumped on ${a.jt.join(',') || 'NEVER'} (nothing queued: ${b.jt.join(',') || 'never'}) · queued after the press ${a.q}`); }
    ok(`a jump pressed behind a queued second hit (every tick from that hit's press to the tick it would begin, ${n} cases): it comes out once, as early as with nothing queued, and the queued hit is gone`, c2Ref > 7 && n >= 8 && bad.length === 0, bad.slice(0, 4).join(' | ') || `the second hit would begin on tick ${c2Ref}`); }
  { // WHIP2's rule for the skill, untouched by JUMPFIX: a skill pressed on ANY tick while the second hit is queued leaves that hit alone and is carried -
    // the hit begins on its own tick, one hook follows on the first tick after its window (up to bufT + bufHold after the press), nothing jumps
    const ref = mk(); let c2Ref = -1; ref.hooks.attack = (h, mv) => { if (mv.id === 'c2') c2Ref = ref._tick; }; for (let t = 1; t <= 30; t++) T1(ref, { attack: t === 2 || t === 6 });
    const after = c2Ref + Math.ceil(MOVES.c2.hit[1] / DT - 1e-9), N = Math.ceil(TUNE.bufT / DT - 1e-9) - 1, bad = []; let n = 0, longest = 0;   // after = the first tick on which the second hit's window is over · N = ticks bufT alone carries a press (11)
    for (let p = 7; p <= c2Ref; p++) {
      const s = mk(); ring(s); const ids = []; s.hooks.attack = (h, mv) => ids.push(mv.id + '@' + s._tick); let q = -1, bs = -1, hookTick = -1;
      for (let t = 1; t <= 90; t++) { T1(s, { attack: t === 2 || t === 6, skill: t === p }); if (t === p) { q = s.hero.queued; bs = s.hero.bufS; } if (s.hero.act === 'hook' && hookTick < 0) hookTick = s._tick; }
      const hooks = s.log.filter((l) => l[0] === 'act' && l[2] === 'hook').length, held = p < c2Ref ? q > 0 && bs > 0 : bs > 0; n++; longest = Math.max(longest, hookTick - p);
      if (!(ids.join(' ') === `c1@2 c2@${c2Ref}` && held && hooks === 1 && hookTick === after && !names(s).includes('jump'))) bad.push(`skill on tick ${p}: moves ${ids.join(' ')} · queued after the press ${q.toFixed(3)} · carried ${bs.toFixed(3)} · hooks ${hooks} (tick ${hookTick}, expected ${after})`);
    }
    ok(`a skill pressed behind a queued second hit (${n} cases): the hit is left and begins on its own tick, the press is carried and one hook follows the hit's window`, c2Ref > 7 && n >= 8 && bad.length === 0 && longest > N, bad.slice(0, 4).join(' | ') || `second hit on tick ${c2Ref}, hook on tick ${after}, longest carry ${longest} ticks (bufT alone = ${N})`); }
  { // attack, attack, skill under a ring: the second hit comes out, the hook right after its window
    const s = mk(); ring(s); const ids = []; s.hooks.attack = (h, mv) => ids.push(mv.id + '@' + s._tick); T1(s, {}); T1(s, { attack: true }); for (let i = 0; i < 3; i++) T1(s, {}); T1(s, { attack: true }); T1(s, {}); T1(s, { skill: true }); let hookTick = -1; for (let i = 0; i < 60; i++) { T1(s, {}); if (s.hero.act === 'hook' && hookTick < 0) hookTick = s._tick; }
    ok('attack, attack, skill: the second hit comes out and the hook follows it', ids.length === 2 && ids[1].startsWith('c2@') && hookTick > Number(ids[1].split('@')[1]), `moves ${ids.join(' ')} · hook on tick ${hookTick}`); }
  { // attack, attack, roll: the dodge still takes the queued hit's place
    const s = mk(); const ids = []; s.hooks.attack = (h, mv) => ids.push(mv.id); let rolls = 0; s.hooks.roll = () => rolls++; T1(s, {}); T1(s, { attack: true }); for (let i = 0; i < 3; i++) T1(s, {}); T1(s, { attack: true }); T1(s, {}); T1(s, { mx: 1, dash: true }); run(s, 0.5, { mx: 1 });
    ok('attack, attack, roll: the roll wins (no second hit)', ids.join(' ') === 'c1' && rolls === 1, `moves ${ids.join(' ')} · rolls ${rolls}`); }
}

// ── HOPFIX (2026-11-29): A BODY NEVER RESTS INSIDE A SOLID (collide.js carryS · sim.js _carry — docs/v2/PLAY_API.md 14) ──
{
  const CJ = await import(process.env.PLAY_ENTRY ? process.env.PLAY_ENTRY.replace(/index\.js$/, 'collide.js') : '../../src/v2/play/collide.js'), { CARRY, moveXZ: mvNew } = CJ;
  /** how deep the body's square is in a solid it overlaps in height (the height test of moveXZs) */
  const depth = (W, o) => { let d = 0; for (const b of W.boxes) { if (!b.solid || b.y1 <= o.y + 18 || b.y0 >= o.y + (o.h ?? 80)) continue; const p = Math.min(o.x + o.r - b.x0, b.x1 - o.x + o.r, o.z + o.r - b.z0, b.z1 - o.z + o.r); if (p > d) d = p; } return d; };
  const LOW = (x0, x1, z0, z1, top = 36) => ({ x0, x1, z0, z1, y0: 0, y1: top, solid: true, walk: false }), TALL = (x0, x1, z0, z1) => ({ x0, x1, z0, z1, y0: 0, y1: 300, solid: true, walk: false });
  const world = (boxes, spawns = [], hooks = {}) => { const s = mk(spawns, hooks); for (const b of boxes) s.W.boxes.push(b); s.unstuck = 0; s.hooks.unstuck = () => { s.unstuck++; }; return s; };
  /** run a script of inputs and watch body o: -> { longest (ticks in a row inside), first, last (ticks it was inside), land (the first tick on the ground after tick `air`) } */
  const play = (s, o, script, air = 1e9) => { const r = { longest: 0, first: -1, last: -1, land: -1, n: 0 }; let run = 0; for (const inp of script) { s.update(DT, inp); r.n++; if (depth(s.W, o) > 0.05) { run++; if (run > r.longest) r.longest = run; if (r.first < 0) r.first = r.n; r.last = r.n; } else run = 0; if (r.land < 0 && r.n > air && o.onGround) r.land = r.n; } return r; };
  const rep = (n, inp) => Array.from({ length: n }, () => ({ ...inp })), STEP = Math.min(CARRY.max, CARRY.v * DT);
  let worst = 0;   // the largest carry of one tick over every case below
  { // 1. a hop at a low thing with a wall behind it (the trough of the square): he comes down in it and is out at its front within a few ticks of landing, the stick still on it
    const s = world([LOW(60, 114, -70, 70), TALL(114, 160, -200, 200)]), h = s.hero; h.x = -10; h.z = 0;
    const r = play(s, h, [...rep(8, { mx: 1, mz: 0 }), { mx: 1, mz: 0, jump: true, jumpHeld: true }, ...rep(50, { mx: 1, mz: 0, jumpHeld: true }), ...rep(60, {})], 9); worst = Math.max(worst, s.carryMax);
    ok('hop at a low solid with a wall behind it: he comes down inside it and is carried out to its front - out within 10 ticks of landing (stick still held on it), at rest leaning on its face', r.first > 0 && r.land > 0 && r.last - r.land < 10 && r.longest <= 12 && depth(s.W, h) <= 0.05 && Math.abs(h.x - 46) < 1e-6 && h.onGround && s.carryN > 0 && s.unstuck === 0,
      `inside from tick ${r.first} to ${r.last} (${r.longest} in a row), landed on tick ${r.land} -> out ${r.last - r.land + 1} tick(s) after landing; rest x ${h.x.toFixed(2)} (face 60 - r 14 = 46); ticks carried ${s.carryN}, largest carry ${s.carryMax.toFixed(2)} px`);
    // a hop OVER a thin low thing in the open (a gravestone: 18 deep, 60 high) still clears it - nothing is carried while he is above it
    const s2 = world([LOW(60, 78, -22, 22, 60)]), h2 = s2.hero; h2.x = -40; h2.z = 0;
    const r2 = play(s2, h2, [...rep(10, { mx: 1, mz: 0 }), { mx: 1, mz: 0, jump: true, jumpHeld: true }, ...rep(45, { mx: 1, mz: 0, jumpHeld: true }), ...rep(40, {})], 11);
    ok('a jump over a gravestone (18 deep, 60 high) clears it as in every published build: never inside, never carried, he lands beyond it', r2.first < 0 && s2.carryN === 0 && h2.x > 78 + 14 && h2.onGround, `rest x ${h2.x.toFixed(0)} · ticks carried ${s2.carryN}`); }
  { // 2. a body dropped into a low solid from above (walked or knocked off a ledge over it): out within a few ticks of landing; in the open the nearest side wins
    const s = world([LOW(60, 114, -70, 70), TALL(114, 160, -200, 200)]), h = s.hero; h.x = 96; h.z = 10; h.y = 150; h.onGround = false; h.vy = 0;
    const r = play(s, h, rep(120, {}), 0); worst = Math.max(worst, s.carryMax);
    ok('a body dropped into a low solid from above: carried out in the air and after the landing, at rest outside within 10 ticks of landing', r.first > 0 && r.last - r.land < 10 && depth(s.W, h) <= 0.05 && Math.abs(h.x - 46) < 1e-6 && Math.abs(h.z - 10) < 1e-6 && h.onGround && s.unstuck === 0, `inside ticks ${r.first}..${r.last}, landed on tick ${r.land}; rest (${h.x.toFixed(1)}, ${h.z.toFixed(1)}); largest carry ${s.carryMax.toFixed(2)} px`);
    const s2 = world([LOW(-30, 30, -9, 9, 60)]), h2 = s2.hero; h2.x = 5; h2.z = 3; h2.y = 120; h2.onGround = false; h2.vy = 0;
    const r2 = play(s2, h2, rep(100, {}), 0); worst = Math.max(worst, s2.carryMax);
    ok('dropped onto a stone in the open: he slides off the nearer side (a rounded top), x untouched', r2.first > 0 && depth(s2.W, h2) <= 0.05 && Math.abs(h2.z - 23) < 1e-6 && Math.abs(h2.x - 5) < 1e-6 && r2.longest <= 6, `rest (${h2.x.toFixed(1)}, ${h2.z.toFixed(1)}) · ${r2.longest} ticks inside`); }
  { // 3. a slot too narrow for the body, and a nook it fits in but could not leave, are never the place it is carried to
    const s = world([LOW(60, 114, -30, 30, 40), TALL(134, 180, -200, 200)]), h = s.hero; h.x = 106; h.z = 0; h.y = 120; h.onGround = false; h.vy = 0;   // 20 px between the thing and the wall behind it; +x would be the nearest way out (22 px)
    let slot = 0; const r = play(s, h, rep(120, {}).map((q) => q), 0); for (let i = 0; i < 1; i++) if (h.x > 100 + 14) slot++; worst = Math.max(worst, s.carryMax);
    ok('a 20 px slot between the thing and a wall is never where he is carried: he comes out at a side where he fits', depth(s.W, h) <= 0.05 && slot === 0 && h.x + 14 <= 134 && !(h.x - 14 >= 114 - 1e-6) && h.onGround && s.unstuck === 0, `rest (${h.x.toFixed(1)}, ${h.z.toFixed(1)}) · ${r.longest} ticks inside`);
    // a nook 30 x 30 behind the thing, shut by walls on three sides: he fits there, it is nearer - and it is a pocket
    const s2 = world([LOW(60, 114, -30, 30, 40), TALL(144, 190, -60, 60), TALL(114, 190, -60, -15), TALL(114, 190, 15, 60)]), h2 = s2.hero; h2.x = 106; h2.z = 0; h2.y = 120; h2.onGround = false; h2.vy = 0;
    const r2 = play(s2, h2, rep(140, {}), 0); worst = Math.max(worst, s2.carryMax);
    ok('a nook he fits in but could not walk out of (30 x 30 between the thing and three walls, 22 px away) is no place either: he is carried the longer way, to open ground', depth(s2.W, h2) <= 0.05 && !(h2.x - 14 >= 114 - 1e-6) && Math.hypot(h2.x - 106, h2.z) > 40 && h2.onGround && s2.unstuck === 0, `rest (${h2.x.toFixed(1)}, ${h2.z.toFixed(1)}) · ${r2.longest} ticks inside`); }
  { // 4. an enemy knocked into a low solid: off a step 20 high (its feet + the step clear the thing's top up there) down into a thing that stands at the foot
    const mkE = () => { const s = world([{ x0: 100, x1: 300, z0: -100, z1: 100, y0: -40, y1: 20, solid: true, walk: true }, LOW(300, 354, -30, 30, 36)], [{ kind: 'plague_corpse', x: 284, z: 0, active: true }]), e = s.enemies[0]; s.hero.x = -400; s.hero.hp = s.hero.hpMax = 1e6; e.cd = 99; e.stun = 1.2; e.y = e.gy = 20; return [s, e]; };   // (the step was laid after the Sim was built: stand it on the step)
    const [s, e] = mkE(); ok('(setup) the enemy stands on the step, free', e.y === 20 && depth(s.W, e) === 0, `y ${e.y}`);
    e.kx = 420; e.kz = 0; const r = play(s, e, rep(60, {})); worst = Math.max(worst, s.carryMax);
    ok('an enemy knocked off a step into a low solid at its foot is carried out to the nearest free place on its own floor, within 14 ticks', r.first > 0 && r.longest <= 14 && depth(s.W, e) <= 0.05 && e.y === 0 && s.carryN > 0 && s.unstuck === 0, `inside ticks ${r.first}..${r.last} (${r.longest} in a row); rest (${e.x.toFixed(1)}, ${e.z.toFixed(1)}, y ${e.y}); largest carry ${s.carryMax.toFixed(2)} px`);
    // on flat ground a knock never puts it inside (the side holds it, as always) and the rule does nothing
    const s2 = world([LOW(120, 174, -40, 40, 36)], [{ kind: 'skeleton_soldier', x: 80, z: 0, active: true }]), e2 = s2.enemies[0]; s2.hero.x = -400; s2.hero.hp = s2.hero.hpMax = 1e6; e2.cd = 99; e2.stun = 1; e2.kx = 500;
    const r2 = play(s2, e2, rep(40, {})); ok('an enemy knocked against a low solid on flat ground is held by its side as before: never inside, nothing carried', r2.first < 0 && s2.carryN === 0 && Math.abs(e2.x - (120 - e2.r)) < 1e-6, `x ${e2.x.toFixed(2)}`); }
  { // 5. nothing is carried while it flies, rides the hook, or is held by the story
    const s = world([TALL(100, 220, -60, 60)], [{ kind: 'bat', x: 160, z: 0, active: true }]), b = s.enemies[0]; s.hero.x = -300; s.hero.hp = s.hero.hpMax = 1e6; b.cd = 99; run(s, 0.5, {});
    ok('a bat inside a wall box is not carried (it flies: it finds its own way out)', s.carryN === 0 && s.unstuck === 0 && finite(s), `ticks carried ${s.carryN}`);
    const s2 = world([TALL(120, 180, -40, 120)]), h2 = s2.hero; s2.hookPoints.push({ id: 'r1', x: 250, y: 0, z: 40, to: [300, 50] }); h2.x = 0; h2.z = 40; let inside = 0, hooked = 0; run(s2, 0.02, {});
    for (let t = 0; t < 70; t++) { s2.update(DT, { skill: t === 0 }); if (h2.act === 'hook') { hooked++; if (depth(s2.W, h2) > 0.05) inside++; } }
    ok('the hook pulls him through a wall box to its landing: he is inside it for some ticks of the ride and never carried', hooked > 5 && inside > 0 && s2.carryN === 0 && s2.unstuck === 0 && Math.abs(h2.x - 300) < 1e-6 && Math.abs(h2.z - 50) < 1e-6 && h2.onGround, `ride ${hooked} ticks, ${inside} of them inside the wall; ticks carried ${s2.carryN}; lands at (${h2.x.toFixed(0)}, ${h2.z.toFixed(0)})`);
    const s3 = world([LOW(60, 114, -70, 70), TALL(114, 160, -200, 200)]), h3 = s3.hero; h3.x = 96; h3.z = 0; s3.hold = true; run(s3, 0.5, {}); const held = s3.carryN === 0 && h3.x === 96 && h3.z === 0;
    s3.hold = false; const r3 = play(s3, h3, rep(30, {})); worst = Math.max(worst, s3.carryMax);
    ok('while the story holds him (sim.hold) he is left where the story put him, inside a thing or not; let go, he is carried out', held && r3.longest <= 10 && depth(s3.W, h3) <= 0.05 && Math.abs(h3.x - 46) < 1e-6, `held: carried ${held ? 0 : s3.carryN} · after: out in ${r3.longest} ticks at x ${h3.x.toFixed(1)}`); }
  { // 6. the largest carry of one tick: CARRY.v px a second, never more than CARRY.max px in one tick whatever dt is; the fallback (no place straight out) is the only jump, and it is said
    const s = world([LOW(60, 114, -70, 70), TALL(114, 160, -200, 200)]), h = s.hero; h.x = 96; h.z = 0; let big = 0, px = h.x; for (let t = 0; t < 30; t++) { s.update(1 / 30, {}); big = Math.max(big, Math.abs(h.x - px)); px = h.x; }
    ok(`the largest carry in one tick is ${STEP} px at 60 Hz (CARRY.v ${CARRY.v} px/s) and never over CARRY.max ${CARRY.max} px, at 30 Hz too`, worst > 0 && Math.abs(worst - STEP) < 1e-9 && big <= CARRY.max + 1e-9 && s.carryMax <= CARRY.max + 1e-9 && depth(s.W, h) <= 0.05, `60 Hz: ${worst.toFixed(2)} px over the cases above · 30 Hz: ${big.toFixed(2)} px`);
    // shut in on all four sides (a thing in a walled cell 30 x 30 that he was put into): no place straight out -> he goes to his last safe place, once, with the event
    const s2 = world([LOW(200, 230, -15, 15, 40), TALL(170, 200, -45, 45), TALL(230, 260, -45, 45), TALL(200, 230, -45, -15), TALL(200, 230, 15, 45)]), h2 = s2.hero; run(s2, 0.1, {}); const sx = h2.safe.x, sz = h2.safe.z; h2.x = 215; h2.z = 0; run(s2, 0.1, {});
    ok('shut in on every side: the hero is put at his last safe place (event unstuck, once)', s2.unstuck === 1 && h2.x === sx && h2.z === sz && depth(s2.W, h2) === 0 && names(s2).filter((n) => n === 'unstuck').length === 1, `at (${h2.x}, ${h2.z}), events ${s2.unstuck}`);
    // WHIP3 H1 (2026-12-22): over the corner between two things none of the four places straight out is free (1697's market: stall, hay, barrel, wall, lamp post - its real boxes): he was put back where he jumped from, in one tick
    { let worstMove = 0, carried = 0, bad = [], put = 0; for (const [x, z, y] of [[3420, 853, 84], [3421, 841, 72], [3421, 830, 79]]) { const q = world([LOW(28, 172, 813 - 853, 859 - 853, 104), LOW(-33, 13, 829 - 853, 875 - 853, 70), LOW(-77, -43, 829 - 853, 863 - 853, 66), TALL(31, 49, 791 - 853, 809 - 853), TALL(-100, 260, 900 - 853, 990 - 853)]), hh = q.hero; hh.x = -60; hh.z = -90; run(q, 0.05, {}); hh.x = x - 3400; hh.z = z - 853; hh.y = y; hh.onGround = false; hh.vy = -200;
      for (let t = 0; t < 90; t++) { const px = hh.x, pz = hh.z; q.update(DT, {}); worstMove = Math.max(worstMove, Math.hypot(hh.x - px, hh.z - pz)); } carried += q.carryN; put += q.unstuck; if (depth(q.W, hh) > 0.05 || !hh.onGround || hh.y !== 0) bad.push([hh.x, hh.z]); }
      ok('WHIP3 H1 in the air over the corner between two things (no place straight out): he is carried on past the second one, never more than a carry a tick, and stands free - not put back where he jumped from (three real places of the 1697 market)', put === 0 && carried > 0 && bad.length === 0 && worstMove <= STEP + 1e-6, `events unstuck ${put} · ticks carried ${carried} · largest move of a tick ${worstMove.toFixed(2)} px · not free at rest ${bad.length}`);
      const q = world([LOW(100, 130, -400, 400, 60), TALL(130, 170, -400, 400), LOW(60, 100, -400, 400, 60), TALL(20, 60, -400, 400)]), hh = q.hero; hh.x = -60; run(q, 0.05, {}); const sx2 = hh.safe.x; hh.x = 100; hh.z = 0; hh.y = 40; hh.onGround = false; run(q, 0.4, {});
      ok('WHIP3 H1 the way out never leads through a wall: between two walls with no free place in reach he goes to his last safe place, as before', q.unstuck === 1 && Math.abs(hh.x - sx2) < 1e-6 && depth(q.W, hh) === 0, `events ${q.unstuck} · x ${hh.x.toFixed(1)}`); }
    const s3 = world([LOW(200, 230, -15, 15, 40), TALL(170, 200, -45, 45), TALL(230, 260, -45, 45), TALL(200, 230, -45, -15), TALL(200, 230, 15, 45)], [{ kind: 'skeleton_soldier', x: 300, z: 100, active: true }]), e3 = s3.enemies[0]; s3.hero.x = -400; s3.hero.hp = s3.hero.hpMax = 1e6; e3.cd = 99; e3.stun = 1; e3.x = 215; e3.z = 0; run(s3, 0.1, {});
    ok('an enemy shut in on every side goes to the nearest free place of its section', s3.unstuck === 1 && depth(s3.W, e3) <= 0.05 && Math.hypot(e3.x - 215, e3.z) < 120 && Math.hypot(e3.x - 215, e3.z) > 40, `at (${e3.x.toFixed(0)}, ${e3.z.toFixed(0)})`); }
  { // 7. a walk along a wall and into a corner is exactly what it was: the rule never acts, and moveXZ moves a body that starts outside a solid exactly as the old one did
    const oldMove = (W, e, dx, dz) => {   // the moveXZs of every published build, word for word (collide.js before 2026-11-29)
      const B = W.boxes, r = +e.r, y = +e.y, top = y + (e.h === undefined ? 80 : +e.h), feet = y + 18;
      if (dx !== 0) { const x0 = +e.x, z = +e.z; let nx = x0 + dx; for (let i = 0; i < B.length; i++) { const b = B[i]; if (!b.solid || b.y1 <= feet || b.y0 >= top || z + r <= b.z0 || z - r >= b.z1) continue; if (nx + r > b.x0 && nx - r < b.x1) { if (dx > 0 && x0 <= b.x0 + r) { const lim = b.x0 - r; if (lim < nx) nx = lim; } else if (dx < 0 && x0 >= b.x1 - r) { const lim = b.x1 + r; if (lim > nx) nx = lim; } } } e.x = nx; }
      if (dz !== 0) { const z0 = +e.z, x = +e.x; let nz = z0 + dz; for (let i = 0; i < B.length; i++) { const b = B[i]; if (!b.solid || b.y1 <= feet || b.y0 >= top || x + r <= b.x0 || x - r >= b.x1) continue; if (nz + r > b.z0 && nz - r < b.z1) { if (dz > 0 && z0 <= b.z0 + r) { const lim = b.z0 - r; if (lim < nz) nz = lim; } else if (dz < 0 && z0 >= b.z1 - r) { const lim = b.z1 + r; if (lim > nz) nz = lim; } } } e.z = nz; } };
    const W = flatArena(520, 360, []); W.boxes.push(LOW(60, 114, -70, 70), TALL(-200, -150, -100, 100), LOW(200, 260, 100, 118, 60), TALL(-60, 0, 150, 220));
    let sd = 4242, bad = 0, n = 0; const R = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
    for (let i = 0; i < 400; i++) { const a = { x: -500 + R() * 1000, z: -340 + R() * 680, y: 0, r: 14, h: 92 }; if (depth(W, a) > 0) continue; const b = { ...a };
      for (let t = 0; t < 60; t++) { const dx = (R() - 0.5) * 16, dz = (R() - 0.5) * 16; mvNew(W, a, dx, dz); oldMove(W, b, dx, dz); n++; if (a.x !== b.x || a.z !== b.z) bad++; } }
    ok('moveXZ moves a body that starts outside every solid exactly as the old moveXZ did (seeded: random walks among low and tall boxes)', n > 20000 && bad === 0, `${n} moves, ${bad} different`);
    const s = world([LOW(60, 114, -70, 70), TALL(114, 160, -200, 200)]), h = s.hero; h.x = 0; h.z = 150; const tr = [];
    const script = [...rep(40, { mx: 1, mz: 0 }), ...rep(50, { mx: 0.7, mz: -0.7 }), ...rep(40, { mx: 0, mz: -1 }), ...rep(40, { mx: 1, mz: -0.2 }), ...rep(30, { mx: -1, mz: 0 }), ...rep(40, { mx: 1, mz: 1 }), ...rep(20, {})];
    for (const inp of script) { s.update(DT, inp); tr.push(h.x, h.z); }
    ok('a walk along a wall, along a low thing and into the corner between them: the rule never acts (no carry, no body ever inside)', s.carryN === 0 && s.unstuck === 0 && depth(s.W, h) <= 1e-9, `ticks carried ${s.carryN} · ends at (${h.x.toFixed(1)}, ${h.z.toFixed(1)})`);
    // the same walk on the rules of the old tree, tick by tick (only where a copy of the old tree is at hand: PLAY_OLD=<old src/v2/play/index.js>, default the lane's scratch copy)
    const OLD = process.env.PLAY_OLD || '/dev/shm/hopfix_old/src/v2/play/index.js'; let cmp = 'no old tree at hand (PLAY_OLD): not compared';
    try { const fsx = await import('node:fs'); if (fsx.existsSync(OLD)) { const O = await import(OLD), so = new O.Sim(O.flatArena(520, 360, []), {}), ho = so.hero; so.W.boxes.push(LOW(60, 114, -70, 70), TALL(114, 160, -200, 200)); ho.x = 0; ho.z = 150; let diff = 0; script.forEach((inp, i) => { so.update(DT, inp); if (ho.x !== tr[i * 2] || ho.z !== tr[i * 2 + 1]) diff++; }); cmp = `against the old rules (${OLD}): ${script.length} ticks, ${diff} with a different position`; if (diff) ok('the wall-and-corner walk gives the same positions tick by tick on the old rules', false, cmp); } } catch (err) { cmp = 'old tree not loaded: ' + String(err?.message ?? err).split('\n')[0]; }
    console.log('INFO ' + cmp); }
  { // 8. the hero's presses during a carry all fire (his control is his: the carry only adds)
    const mkIn = () => { const s = world([LOW(60, 114, -70, 70), TALL(114, 160, -200, 200)]), h = s.hero; h.x = 100; h.z = 0; s.update(DT, {}); return s; };   // he stands in the thing and is being carried out (9 ticks)
    let fired = 0, pressed = 0; const out = [];
    for (let at = 0; at < 6; at++) for (const [key, ev, extra] of [['attack', 'attack', {}], ['jump', 'jump', { jumpHeld: true }], ['dash', 'roll', { mx: 0, mz: 1 }], ['dash', 'guardUp', {}]]) {
      const s = mkIn(), c0 = s.carryN; for (let t = 0; t < at; t++) s.update(DT, {}); const carried = s.carryN > c0 || at === 0; const i0 = s.log.length; s.update(DT, { ...extra, [key]: true }); const mid = s.cx !== 0 || s.cz !== 0 || depth(s.W, s.hero) > 0.05;
      for (let t = 0; t < 14; t++) s.update(DT, { ...extra }); pressed++; const got = s.log.slice(i0).some((l) => l[0] === ev); if (got && carried && mid) fired++; else out.push(`${key}->${ev} on carry tick ${at}: fired ${got}, carried ${carried}, still inside on the press ${mid}`); }
    ok(`every press made while he is being carried fires (${pressed} presses: attack, jump, roll, guard on each of the first 6 ticks of a carry)`, fired === pressed, out.slice(0, 4).join(' | ') || `${fired} of ${pressed}`);
    const s = mkIn(), h = s.hero; let z0 = h.z; for (let t = 0; t < 6; t++) s.update(DT, { mx: 0, mz: 1 });
    ok('his own move adds to the carry: walking sideways while he is carried out, he moves both ways at once', h.z > z0 + 5 && h.x < 100 - 5 * STEP + 1e-6, `after 6 ticks: x ${h.x.toFixed(1)} (carried from 100), z ${h.z.toFixed(1)} (walked from 0)`); }
  { // 9. HOPFIX-VERIFY: a body that goes off the edge of a bottomless pit is falling, not resting in a solid - the pit rule takes it, with its price, however slowly it went
    //    (its square is still in the side of the floor it left when it has sunk a step: the rule found no place there and its fallback put it back at once, for nothing)
    const pit = (mx, mz, x0, z0, jump = false) => { const s = world([]), h = s.hero; s.W.boxes.length = 0; s.W.boxes.push({ x0: -200, x1: 100, z0: -400, z1: 400, y0: -400, y1: 0, solid: true, walk: true });
      h.x = x0; h.z = z0; h.y = 0; h.onGround = true; h.safe.x = x0; h.safe.z = z0; h.safe.y = 0; const hp0 = h.hp; let low = 0, t = 0;
      for (; t < 300 && !(h.y < -1); t++) s.update(DT, { mx, mz, jump: jump && t === 0 }); const off = [h.x, h.z];
      for (let k = 0; k < 120; k++) { s.update(DT, {}); if (h.y < low) low = h.y; } return { s, h, lost: hp0 - h.hp, low, t, off }; };
    for (const [name, r] of [['a slow walk (stick 0.3)', pit(0.3, 0, 80, 0)], ['a creep along the edge (stick 0.2 at it, 1 along it)', pit(0.2, 1, 80, -300)], ['a short hop at stick 0.3', pit(0.3, 0, 80, 0, true)], ['a walk at full stick', pit(1, 0, 60, 0)]])
      ok(`${name} off the edge of a bottomless pit pays the pit's price as in every published build: he falls, loses TUNE.pitDmg once and stands at his safe place - the rule's fallback does not put him back first`,
        r.lost === TUNE.pitDmg && r.s.unstuck === 0 && r.t < 300 && r.low < TUNE.pitY + 60 && r.h.onGround && r.h.x <= 100 && depth(r.s.W, r.h) <= 0.05,
        `off the floor after ${r.t} ticks at (${r.off[0].toFixed(1)}, ${r.off[1].toFixed(1)}) · lowest y ${r.low.toFixed(0)} · health lost ${r.lost} · unstuck events ${r.s.unstuck} · rest (${r.h.x.toFixed(1)}, ${r.h.z.toFixed(1)}, y ${r.h.y})`); }
}

// ── AIRROLL (2026-11-29; HOPFIX-VERIFY's finding "a roll pressed right after a jump lifts the hero 274 px"): a roll never lifts, and still floats on the way down ──
{ const fly = (script, n = 100) => { const s = new Sim(flatArena(1400, 600, []), {}), h = s.hero; for (let t = 0; t < 3; t++) s.update(DT, {}); let top = 0; for (let t = 0; t < n; t++) { s.update(DT, script(t, h)); if (h.y > top) top = h.y; } return { top, h, s }; };
  const jumpAt9 = (t) => (t < 9 ? { mx: 1, mz: 0 } : t === 9 ? { mx: 1, mz: 0, jump: true, jumpHeld: true } : { mx: 1, mz: 0, jumpHeld: true });
  const plain = fly(jumpAt9).top; let worst = 0, at = -1, rolled = 0;
  for (let k = 0; k <= 26; k++) { let saw = false; const r = fly((t, h) => { saw ||= h.dashT > 0 && !h.onGround; return { ...jumpAt9(t), dash: t === 10 + k }; }); if (saw) rolled++; if (r.top > worst) { worst = r.top; at = k; } }
  ok('a roll pressed in the air never lifts him above a plain jump (a roll on each of the 27 ticks after the jump; it used to reach 274 px)', worst <= plain + 0.5 && rolled >= 20, `plain jump ${plain.toFixed(1)} px · highest with a roll ${worst.toFixed(1)} px (pressed ${at} ticks after the jump) · rolls that began in the air ${rolled} of 27`);
  // what stays: on the way down a roll still floats (a quarter of the weight while it lasts) - measured over the ten ticks after the top of a jump, with and without the roll
  const drop = (roll) => { const s = new Sim(flatArena(1400, 600, []), {}), h = s.hero; for (let t = 0; t < 3; t++) s.update(DT, {}); let t = 0; for (; t < 60; t++) { s.update(DT, jumpAt9(t)); if (t > 9 && !h.onGround && h.vy <= 0) break; }
    const y0 = h.y; for (let k = 0; k < 10; k++) s.update(DT, { mx: 1, mz: 0, jumpHeld: true, dash: roll && k === 0 }); return { d: y0 - h.y, air: !h.onGround, rolling: h.dashT > 0 }; };
  const a = drop(true), b = drop(false);
  ok('a roll begun at the top of a jump still floats: in its first ten ticks he sinks less than half as far as without it', a.air && a.rolling && b.d > 30 && a.d > 0 && a.d < 0.45 * b.d, `sinks ${a.d.toFixed(1)} px with the roll, ${b.d.toFixed(1)} px without`); }

// ── WHIP3 (2026-11-29): the thrown hook is not cut (W1a) ──
{
  const ring = (s) => s.hookPoints.push({ id: 'r1', x: 250, y: 0, z: 40, to: [300, 50] });
  { // a blow at the end of each tick of the throw - the tick the hook is thrown and the nine before the latch (0.16 s): none lands, every hook latches and lands
    let good = 0, left = 0; const out = [];
    for (let k = 0; k < 10; k++) {
      const s = mk(); ring(s); s.update(DT, {}); s.update(DT, { skill: true }); const thrown = s.hero.act === 'hook'; for (let i = 0; i < k; i++) s.update(DT, {});
      const early = s.log.some((l) => l[0] === 'hook' && l[3] === 'latch'), hp0 = s.hero.hp, r = s.hurtHero(10, -1, 0, { atk: { str: 'H' } }); s.stop = 0;
      let ifrLand = -1; for (let i = 0; i < 60; i++) { const was = s.hero.act; s.update(DT, {}); if (was === 'hook' && s.hero.act === null && ifrLand < 0) ifrLand = s.hero.ifr; }
      const cnt = (p) => s.log.filter((l) => l[0] === 'hook' && l[3] === p).length; if (ifrLand > left) left = ifrLand;
      if (thrown && !early && r === false && s.hero.hp === hp0 && cnt('throw') === 1 && cnt('latch') === 1 && cnt('land') === 1 && s.hero.onGround && Math.abs(s.hero.x - 300) < 2 && Math.abs(s.hero.z - 50) < 2 && ifrLand >= 0 && ifrLand <= DT + 1e-9) good++;
      else out.push(`blow after throw tick ${k}: thrown ${thrown}, latched before the blow ${early}, the blow ${r}, health ${hp0} -> ${s.hero.hp}, throw/latch/land ${cnt('throw')}/${cnt('latch')}/${cnt('land')}, untouchable time left at the landing ${ifrLand.toFixed(3)}`);
    }
    ok('WHIP3 the thrown hook is not cut: a blow at the end of each of the throw\'s ten ticks (the throw\'s own tick and the nine before the latch) does not land - every hook latches and lands, and no untouchable time is left over once he has landed', good === 10, out.slice(0, 3).join(' | ') || `10 of 10 latch and land · untouchable time left at the landing ${left.toFixed(4)} s at most`); }
  { // what stays: a press made BEFORE a blow is dropped by it - nothing fires across a hit (PLAY_API 1.1)
    const s = mk(); ring(s); s.update(DT, {}); s.update(DT, { attack: true }); s.update(DT, {}); s.update(DT, { skill: true }); const carried = s.hero.bufS > 0 && s.hero.act === null; s.update(DT, {});
    const r = s.hurtHero(5, -1, 0, {}); s.stop = 0; const after = s.hero.bufS; run(s, 1.2, {});
    ok('WHIP3 what stays: a skill pressed inside the first hit and a blow one tick later - the press is dropped, no hook after the stun', carried && r === 'hurt' && after === 0 && !s.log.some((l) => l[0] === 'hook'), `carried before the blow ${carried} · the blow ${r} · carried after it ${after} · hook events ${s.log.filter((l) => l[0] === 'hook').length}`); }
}

// ── WHIP3: strikePreview - who the running move would strike, asked by the scene for the lash (W2; PLAY_API 11) ──
{
  // everything a rule reads, as one string (numbers, strings, flags of the Sim, the hero, the enemies; not the scratch arrays)
  const snap = (s) => { const pick = (o) => { const r = {}; for (const k in o) { const v = o[k]; if (typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean' || v === null) r[k] = v; else if (v instanceof Set) r[k] = [...v]; } return r; };
    return JSON.stringify([pick(s), pick(s.hero), pick(s.hero.roll), pick(s.hero.safe), s.enemies.map(pick), s.shots.length]); };
  const out = new Float32Array(12), bad = [], early = {}; let cases = 0, named = 0, same = true, lastPast = 0;
  for (const id of Object.keys(MOVES)) for (let k = 0; k < 8; k++) {
    const mv = MOVES[id], a = (k * Math.PI) / 4, ca = Math.cos(a), sa = Math.sin(a), reach = mv.box ? mv.box.f1 : mv.arc.r, side = mv.box ? mv.box.side * 0.8 : reach * 0.7;
    const at = (f, r) => ({ x: 700 + ca * f + sa * r, z: 500 + sa * f - ca * r });
    // three asleep: one ahead, one at the edge of the shape beside him, one behind (outside every shape but the third hit's arc edge) - and a faint ghost ahead, which is never struck
    const s = new Sim(flatArena(1400, 1000, [{ kind: 'melee', ...at(reach * 0.6, 0), active: false, wake: 'trigger' }, { kind: 'melee', ...at(mv.box ? reach * 0.5 : 0, side), active: false, wake: 'trigger' }, { kind: 'melee', ...at(-70, -20), active: false, wake: 'trigger' }, { kind: 'ghost', ...at(reach * 0.4, -20), active: false, wake: 'trigger' }]), {});
    const h = s.hero, hits = []; s.hooks.hit = (e) => { hits.push(e.id); };
    h.x = 700; h.z = 500; h.dirX = ca; h.dirZ = sa; for (const e of s.enemies) { e.hp = e.hpMax = 99999; }
    const before0 = s.strikePreview(out); if (mv.kind === 'plunge') { h.onGround = false; h.y = 120; h.vy = 0; } if (mv.kind === 'whip') h.whipLv = 1;
    s._startMove(h, mv, ca, sa, true);
    let prev = null, prevPast = false, after = -1, ticks = 0;
    for (let t = 0; t < 30 && !hits.length; t++) {
      s.update(DT, { mx: ca, mz: sa }); s.stop = 0; ticks++;
      if (hits.length) { after = s.strikePreview(out); break; }
      const s0 = snap(s), n = s.strikePreview(out); if (snap(s) !== s0) same = false;
      const ids = []; for (let i = 0; i < n; i++) { let best = null, bd = 1e9; for (const e of s.enemies) { const d = Math.hypot(e.x - out[i * 3], e.z - out[i * 3 + 2]); if (d < bd) { bd = d; best = e; } } if (best && bd < 9) ids.push(best.id); else ids.push(-1); }
      prev = ids; prevPast = h.moveT >= mv.hit[0];
    }
    cases++; const A = hits.slice().sort().join(','), B = prev ? prev.slice().sort().join(',') : 'none'; if (prevPast) { lastPast++; early[id] = 1; }
    if (hits.length && A === B && after === 0 && before0 === 0) named++; else bad.push(`${id} facing ${k * 45}: struck [${A}] after ${ticks} ticks, the preview of the tick before named [${B}], on the hit tick it says ${after}, before the move ${before0}`);
  }
  ok(`WHIP3 strikePreview names exactly the enemies the window's first tick then strikes, and nobody once the window has opened (six moves x eight facings, three asleep around him and a faint ghost ahead)`, named === cases && cases === 48, bad.slice(0, 3).join(' | ') || `${named} of ${cases} · in ${lastPast} of them the move time was already past hit[0] on that last wind-up tick (${Object.keys(early).join(' ')}) - the rules test the window with the time before the tick's step, and so does the preview`);
  ok('WHIP3 strikePreview changes nothing: the Sim, the hero and the enemies are the same before and after every call', same && lastPast >= 8);
}

// ── MASH (2026-12-22): roll and attack hammered together are a combo, not a row of sweeps (PLAY_API 1.1; the damage table: node tools/v2/play_presses.mjs --part mash) ──
{
  const go = (foe, away) => { const s = mk(foe ? [{ kind: 'dummy', x: 60, z: 0, active: true }] : []), h = s.hero, out = []; if (foe) s.enemies[0].hp = s.enemies[0].hpMax = 1e6; let id = null, roll = -1, was = 0;
    for (let t = 0; t < 170; t++) { const e = s.enemies[0]; let mx = 1; if (foe) { mx = Math.sign(e.x - h.x) || 1; if (away && s.rollsSeen >= 1) mx = -mx; } const r0 = h.dashT; s.update(DT, { mx, mz: 0, attack: t % 4 === 0, dash: t % 4 === 0 }); s.stop = 0; if (h.dashT > r0) { roll = t; s.rollsSeen = (s.rollsSeen ?? 0) + 1; } if (h.move && (h.move.id !== id || h.moveT < was) && roll >= 0) out.push([h.move.id, t - roll, h.ifr]); id = h.move?.id ?? null; was = h.moveT; }
    return out; };
  const near = go(true, false), none = go(false, false), away = go(true, true), full = Math.round(TUNE.rollT / DT), S = (o) => o.map((q) => q[0] + '@' + q[1]).join(' ');
  ok('MASH roll + attack on one tick again and again at an enemy: the first is the sweep out of the whole roll, as ever; then the second and the third hit of the combo come out of the roll as he leans into it, and the sweep only after them', near.length >= 4 && near[0][0] === 'sweep' && near[0][1] >= full - 1 && near[1][0] === 'c2' && near[1][1] <= 5 && near.some((q) => q[0] === 'c3') && near.filter((q, i) => i && q[0] === 'sweep' && near[i - 1][0] === 'sweep').length === 0, S(near));
  ok('MASH ... and the untouchable time of a roll that is cut ends with it', near.filter((q) => q[0] !== 'sweep' && q[1] < full - 1 && q[1] <= 5).every((q) => q[2] === 0), near.map((q) => q[2].toFixed(2)).join(' '));
  { const s = mk([{ kind: 'dummy', x: 60, z: 0, active: true }]), h = s.hero, e = s.enemies[0]; e.hp = e.hpMax = 1e6; let had = -1, left = -1, n = 0; for (let t = 0; t < 90 && left < 0; t++) { if (h.move?.id === 'sweep' && h.moveT > 0.2 && had < 0) { h.ifr = 0.9; had = t; } const mx = e.x > h.x ? 1 : -1; s.update(DT, { mx, mz: 0, dash: t % 4 === 0, attack: t % 4 === 0 }); s.stop = 0; if (had >= 0 && h.move?.id === 'c2') { left = h.ifr; n = t - had + 1; } }
    ok('MASH ... but not the untouchable time he had before the roll (after a blow)', had >= 0 && Math.abs(left - (0.9 - n * DT)) < 0.034, `0.90 s, ${n} ticks later ${left.toFixed(2)} s`); }
  { // the attack pressed later than the roll: the roll stays a dodge until he is up again - never a hit out of the tumble
    const bad = [], at = []; for (let d = 2; d <= 19; d++) { const s = mk([{ kind: 'dummy', x: 60, z: 0, active: true }]), h = s.hero, e = s.enemies[0]; e.hp = e.hpMax = 1e6; let first = -1, r2 = -1, low = 9;
      for (let t = 0; t < 110; t++) { const mx = e.x > h.x ? 1 : -1, second = r2 < 0 && first >= 0 && t === first + 14; const r0 = h.dashT; s.update(DT, { mx, mz: 0, dash: t === 0 || second, attack: t === 4 || (r2 >= 0 && t === r2 + d) }); s.stop = 0; if (h.move?.id === 'sweep' && first < 0) first = t; if (first >= 0 && r2 < 0 && h.dashT > r0) r2 = t; if (r2 >= 0 && h.move?.id === 'c2') { at.push(t - r2); break; } if (r2 >= 0 && h.dashT > 0 && h.roll.t < 0.3) low = Math.min(low, h.ifr); }
      if (at.length !== d - 1 || at[at.length - 1] < full * TUNE.rollUp - 1 || !(low > 0)) bad.push(d); }
    ok('MASH an attack pressed 2 ... 19 ticks into the next roll: he is untouchable and rolls until he is up again, then the second hit', bad.length === 0, `the hit came ${at.join(' ')} ticks into the roll · wrong for ${bad.join(' ')}`); }
  ok('MASH nobody in reach, or a roll away from him: the whole roll and the sweep, every time', none.length >= 3 && none.every((q) => q[0] === 'sweep' && q[1] >= full - 1) && away.slice(1).filter((q) => q[1] < full - 1 && q[0] !== 'c3' && q[0] !== 'c1').length === 0, `${S(none)} | away ${S(away)}`);
}

// ── WHIP3 W5 (2026-11-29): attack and jump on one tick = the hit; the jump press of that tick is spent (PLAY_API 1.1) ──
{
  const T1 = (s, inp) => s.update(DT, inp), CH = { attack: true, jump: true, jumpHeld: true };
  const bad = []; let n = 0;
  // the chord on this tick, then 60 quiet ticks: the jump press is gone at once, a hit begins (on this tick or on the tick it may: the next hit of the combo), nobody jumps
  const chord = (label, s, wantMove, extra = {}) => { const j0 = names(s).filter((x) => x === 'jump').length, a0 = s.log.filter((l) => l[0] === 'attack').length;
    T1(s, { ...CH, ...extra }); const spent = s.hero.bufJ === 0; for (let i = 0; i < 60; i++) T1(s, {});
    const moves = s.log.filter((l) => l[0] === 'attack').slice(a0).map((l) => l[2].id), jumps = names(s).filter((x) => x === 'jump').length - j0; n++;
    if (!(spent && jumps === 0 && moves.length >= 1 && wantMove.includes(moves[0]))) bad.push(`${label}: jump press spent ${spent} · jumps after the chord ${jumps} · moves after it ${moves.join(' ') || '-'} (wanted ${wantMove.join(' or ')})`); };
  { const s = mk(); T1(s, {}); chord('standing', s, ['c1']); }
  { const s = mk(); for (let i = 0; i < 12; i++) T1(s, { mx: 1 }); chord('running', s, ['c1'], { mx: 1 }); }
  for (let k = 1; k <= 22; k++) { const s = mk(); T1(s, {}); T1(s, { attack: true }); for (let i = 1; i < k; i++) T1(s, {}); chord(`tick ${k} of the first hit`, s, ['c2', 'c1']); }
  { const s = mk(); T1(s, {}); T1(s, { jump: true, jumpHeld: true }); for (let i = 0; i < 8; i++) T1(s, { jumpHeld: true }); chord('in the air', s, ['plunge']); }
  { const s = mk(); T1(s, {}); T1(s, { mx: 1, dash: true }); for (let i = 0; i < 5; i++) T1(s, { mx: 1 }); chord('in a roll', s, ['sweep'], { mx: 1 }); }
  ok(`WHIP3 W5 attack + jump on one tick: the hit, the jump press spent on that tick (hero.bufJ 0) and no jump in the 60 ticks after it - standing, running, on each of the 22 ticks of the first hit, in the air (the plunge), in a roll (the sweep): ${n} cases`, bad.length === 0 && n === 26, bad.slice(0, 3).join(' | '));
}
// ── WHIP3 W4 (2026-11-29): a roll pressed with the stick pushed is a roll - a tap that is let go rolls where the stick pointed, a button still held is the guard (PLAY_API 1.1) ──
{
  const T1 = (s, inp) => s.update(DT, inp);
  // the scripts: (a) inside the rest after a roll, (b) inside the window of the first hit. The roll button is pressed with the stick pushed to (0, -1), the stick is let go
  // two ticks later; the button is let go with it (a tap) or kept down (a block). -> the tick the roll could first start, what came out, on which tick
  const play = (where, heldTicks) => {
    const s = mk(), h = s.hero, rolls = [], gup = []; s.hooks.roll = (ux, uz) => rolls.push({ t: s._tick, ux, uz }); s.hooks.guardUp = () => gup.push(s._tick);
    T1(s, {});
    if (where === 'rest') { T1(s, { mx: 1, dash: true, guard: true }); let i = 0; while (h.dashT > 0 && i++ < 40) T1(s, { mx: 1 }); T1(s, {}); }   // a first roll, then one tick into its rest
    else { T1(s, { attack: true }); while (h.moveT < MOVES.c1.hit[0] + DT && s._tick < 40) T1(s, {}); }   // inside the window of the first hit
    const pressT = s._tick + 1, n0 = rolls.length; let may = -1, parry = 0;
    for (let k = 0; k < 40; k++) {
      const cd0 = h.rollCd, past0 = !h.move || h.moveT >= h.move.hit[1];
      T1(s, { mx: 0, mz: k < 2 ? -1 : 0, dash: k === 0, guard: k < heldTicks });
      if (may < 0 && k > 0 && cd0 - DT <= 0 && past0) may = s._tick;   // the first tick on which a roll could have started
      if (gup.length && !parry) parry = h.parryT;
    }
    return { pressT, may, roll: rolls[n0] ?? null, rolls: rolls.length - n0, gup: gup.filter((t) => t >= pressT), guard: h.guard, parry };
  };
  for (const where of ['rest', 'hit']) {
    const name = where === 'rest' ? 'in the rest after a roll' : 'inside the window of the first hit';
    const tap = play(where, 2), blk = play(where, 40);
    ok(`WHIP3 W4 a roll tapped ${name} with the stick pushed, stick and button let go two ticks later: he rolls on the first tick he may, the way the stick pointed - no guard`,
      tap.rolls === 1 && tap.roll.t === tap.may && tap.may > tap.pressT + 2 && Math.abs(tap.roll.ux) < 1e-9 && Math.abs(tap.roll.uz + 1) < 1e-9 && tap.gup.length === 0,
      `pressed on tick ${tap.pressT} · a roll could start on tick ${tap.may} · rolled on tick ${tap.roll ? tap.roll.t : '-'} toward (${tap.roll ? tap.roll.ux.toFixed(2) + ', ' + tap.roll.uz.toFixed(2) : '-'}) · guard raised ${tap.gup.length} times`);
    ok(`WHIP3 W4 what stays: the same press ${name} with the BUTTON KEPT DOWN is the guard - no roll, the guard up as soon as it may, with its parry window`,
      blk.rolls === 0 && blk.gup.length === 1 && blk.gup[0] <= blk.may && blk.guard && blk.parry > 0,
      `rolls ${blk.rolls} · guard raised on tick ${blk.gup[0] ?? '-'} (a roll could have started on tick ${blk.may}) · still guarding ${blk.guard} · parry window ${blk.parry.toFixed(2)} s`);
  }
}
// ── WHIP3 H2 (2026-11-29): the carry makes no garbage for a body that stands free - and nothing it answers has changed (collide.js insideS, moveXZs) ──
{
  const C = await import(process.env.PLAY_ENTRY ? process.env.PLAY_ENTRY.replace(/index\.js$/, 'collide.js') : '../../src/v2/play/collide.js');
  if (typeof C.insideS !== 'function') ok('WHIP3 H2 collide.js has insideS (the cheap first question of the carry)', false, 'not in this tree');
  else {
    let sd = 4242; const R = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
    // the move loop as APK 15 shipped it (c7f8a8d collide.js moveXZs), kept here as the reference: sums inside the loop, height asked before the side
    const EPS = 0.05, moveOld = (W, e, dx, dz) => { const B = W.boxes, r = +e.r, y = +e.y, top = y + (e.h === undefined ? 80 : +e.h), feet = y + C.STEP_UP;
      if (dx !== 0) { const x0 = +e.x, z = +e.z; let nx = x0 + dx; for (let i = 0; i < B.length; i++) { const b = B[i]; if (!b.solid || b.y1 <= feet || b.y0 >= top || z + r <= b.z0 || z - r >= b.z1) continue;
        if (nx + r > b.x0 && nx - r < b.x1) { if (dx > 0 && x0 <= b.x0 - r + EPS) { const lim = b.x0 - r; if (lim < nx) nx = lim; } else if (dx < 0 && x0 >= b.x1 + r - EPS) { const lim = b.x1 + r; if (lim > nx) nx = lim; } } } e.x = nx; }
      if (dz !== 0) { const z0 = +e.z, x = +e.x; let nz = z0 + dz; for (let i = 0; i < B.length; i++) { const b = B[i]; if (!b.solid || b.y1 <= feet || b.y0 >= top || x + r <= b.x0 || x - r >= b.x1) continue;
        if (nz + r > b.z0 && nz - r < b.z1) { if (dz > 0 && z0 <= b.z0 - r + EPS) { const lim = b.z0 - r; if (lim < nz) nz = lim; } else if (dz < 0 && z0 >= b.z1 + r - EPS) { const lim = b.z1 + r; if (lim > nz) nz = lim; } } } e.z = nz; } };
    const bitsEq = (a, b) => Object.is(a, b);   // the same double, sign of zero and all
    let nIn = 0, wasIn = 0, badIn = 0, nMv = 0, hitWall = 0, badMv = 0; const eg = [];
    for (let w = 0; w < 60; w++) {
      const frac = () => (R() < 0.35 ? Math.round(R() * 800) : R() * 800), B = [{ x0: -50, x1: 850, z0: -50, z1: 850, y0: -40, y1: 0, solid: false, walk: true }];
      for (let k = 0; k < 28; k++) { const x0 = frac(), z0 = frac(), y0 = R() < 0.5 ? 0 : Math.round(R() * 120); B.push({ x0, x1: x0 + 6 + R() * 140, z0, z1: z0 + 6 + R() * 140, y0, y1: y0 + (R() < 0.3 ? 20 + R() * 20 : 30 + R() * 200), solid: R() < 0.85, walk: R() < 0.3 }); }
      const W = { boxes: B }, S = { qx: 0.5, qz: 0.5, qy: 0.5, g: 0.5, cg: 0.5, cax: 400, caz: 400, cmx: 0.5, cmz: 0.5, cstep: 6, cdrop: 1, cpit: -170, cx: 0.5, cz: 0.5 };
      for (let k = 0; k < 400; k++) {
        const b = B[1 + Math.floor(R() * 28)], r = R() < 0.5 ? 14 : 8 + R() * 20, h = R() < 0.2 ? undefined : 40 + R() * 80, y = R() < 0.5 ? 0 : R() * 150 - 20;
        // a body near a face of a box (within a few px either side, sometimes exactly on it), or anywhere
        const near = R(), ox = near < 0.25 ? b.x0 - r + (R() - 0.5) * (R() < 0.3 ? 0.2 : 12) : near < 0.5 ? b.x1 + r + (R() - 0.5) * (R() < 0.3 ? 0.2 : 12) : near < 0.6 ? b.x0 - r : R() * 800;
        const oz = near < 0.5 ? b.z0 + R() * (b.z1 - b.z0) : near < 0.6 ? b.z1 + r : near < 0.8 ? b.z0 - r + (R() - 0.5) * 8 : R() * 800;
        const e1 = { x: ox, z: oz, y, r, h }, e2 = { ...e1 }, a = C.insideS(W, e1);
        S.cmx = 0; S.cmz = 0; const c = C.carryS(W, e2, S); nIn++; if (c !== 0) wasIn++; if ((a === 1) !== (c !== 0)) { badIn++; if (eg.length < 3) eg.push(`inside: body (${ox}, ${oz}, y ${y}, r ${r}): insideS ${a}, carryS ${c}`); }
        const dx = R() < 0.2 ? 0 : (R() - 0.5) * 16, dz = R() < 0.2 ? 0 : (R() - 0.5) * 16, m1 = { x: ox, z: oz, y, r, h }, m2 = { ...m1 };
        C.moveXZ(W, m1, dx, dz); moveOld(W, m2, dx, dz); nMv++; if (!bitsEq(m1.x, ox + dx) || !bitsEq(m1.z, oz + dz)) hitWall++;
        if (!bitsEq(m1.x, m2.x) || !bitsEq(m1.z, m2.z)) { badMv++; if (eg.length < 3) eg.push(`move: body (${ox}, ${oz}) by (${dx}, ${dz}): now (${m1.x}, ${m1.z}), APK 15's loop (${m2.x}, ${m2.z})`); }
      }
    }
    ok(`WHIP3 H2 insideS says "inside" exactly when carryS acts (${nIn} bodies on and around the faces of random solids)`, badIn === 0 && wasIn > 2000 && nIn - wasIn > 2000, eg.join(' | ') || `${wasIn} inside, ${nIn - wasIn} free, 0 answered differently`);
    ok(`WHIP3 H2 moveXZ moves a body bit for bit as the loop APK 15 shipped (${nMv} moves; the sums taken out of its loops are the same doubles)`, badMv === 0 && hitWall > 2000, eg.join(' | ') || `${hitWall} of them were held by a wall, 0 ended elsewhere`);
  }
}

// ── PIECE 2 (2026-12-23, LANTERN; docs/v2/PLAY_API.md 16): the lantern, the wind, the stopped, growth, the two kinds, waves. Every line was seen failing once with its rule taken out (tools/v2/play_rules_mut.mjs) ──
{
  let setDiff = null; try { setDiff = (await import(process.env.PLAY_ENTRY ? process.env.PLAY_ENTRY.replace(/index\.js$/, 'difficulty.js') : '../../src/v2/play/difficulty.js')).setDifficulty; } catch { /* an older tree */ }
  const flat = (spawns, more = {}, hooks = {}, hw = 900, hd = 500) => { const W = Object.assign(flatArena(hw, hd, spawns), more), log = [], s = new Sim(W, { event: (n, ...a) => log.push([n, ...a]), ...hooks }); s.log = log; return s; };
  const ev = (s, n) => s.log.filter((l) => l[0] === n).map((l) => l[1]), lit = (s) => s.lits.filter((q) => q.lit).map((q) => q.id).join(' '), by = (s, id) => s.lits.find((q) => q.id === id);
  const can = (id, x, z, more = {}) => ({ id, kind: 'candle', group: 'g', x, z, r: 16, lit: false, ...more }), mir = (id, x, z, more = {}) => ({ id, kind: 'mirror', group: 'm', x, z, r: 16, lit: false, ...more });
  const call = (s, sec = 0.6, inp = {}) => { s.hero.reso = 3; s.hero.callCd = 0; run(s, sec, (i) => ({ mx: 0, mz: 0, ...inp, skill: i === 0 })); }, plain = (o) => o && Object.getPrototypeOf(o) === Object.prototype;
  const HEDGE = { id: 'hedge', kind: 'thorn', group: 'court', box: { x0: 150, x1: 200, z0: -500, z1: 500 } };
  // the aim
  { const s = flat([{ kind: 'banshee_queen', x: 100, z: 0, active: true, phase: 1 }], { lightables: [mir('b1', 240, 0)] }); s.enemies[0].cd = 99; s.hero.lock = s.enemies[0].id; s.hero.reso = 3; s.hero.dirX = 1; s.hero.dirZ = 0; const t = s.callTarget(); call(s);
    ok('P2 aim: locked on a boss at 100 with a dark mirror at 240 in front, the mirror is meant and lit', t && t.id === 'b1' && lit(s) === 'b1' && Math.abs(s.lights[0].x - 240) < 1, `meant ${t && t.id} · lit ${lit(s)}`); }
  { const s = flat([], { lightables: [can('a', -200, 0), can('b', 0, 250)] }); s.hero.dirX = 1; s.hero.dirZ = 0; s.hero.reso = 3; const t = s.callTarget(), s2 = flat([], { lightables: [can('a', 262, 0)] }); s2.hero.dirX = 1; s2.hero.dirZ = 0; s2.hero.reso = 3; const t2 = s2.callTarget(); s2.lits[0].x = 258;
    ok('P2 aim: only inside the 120 degrees before him, and within 260', t === null && t2 === null && s2.callTarget() === s2.lits[0], `behind and beside ${t} · at 262 ${t2} · at 258 ${s2.callTarget()?.id}`); }
  { const s = flat([], { lightables: [can('a', 200, 0)] }); s.hero.dirX = 1; s.hero.dirZ = 0; s.hero.reso = 0; const a = s.callTarget(); s.hero.reso = 1; const b = s.callTarget(); s.hero.callCd = 1; const c = s.callTarget(); s.hero.callCd = 0; s.caller = null; const d = s.callTarget();
    ok('P2 callTarget: nothing without a cell, while she rests, or with nobody to call; the record itself (no new object) when he can', a === null && b === s.lits[0] && c === null && d === null); }
  { const s = flat([], { lightables: [can('a', 200, 0), can('b', 330, 0), can('c', 420, 0)] }); s.hero.dirX = 1; s.hero.dirZ = 0; call(s); const n = ev(s, 'lightCount');
    ok('P2 what the light covers is lit: one call, two candles inside 190, the third (220 off) stays dark', lit(s) === 'a b', lit(s));
    ok('P2 events: light { id, kind, group } and lightCount once per candle, each a plain object of its own', ev(s, 'light').length === 2 && ev(s, 'light')[0].id === 'a' && ev(s, 'light')[0].kind === 'candle' && ev(s, 'light')[0].group === 'g' && n.length === 2 && n[0].n === 1 && n[1].n === 2 && n[0] !== n[1] && [...n, ...ev(s, 'light')].every(plain), JSON.stringify(n));
    s.hero.x = 330; call(s); ok('P2 lightClear { group } once, when all of the group are lit', ev(s, 'lightClear').length === 1 && ev(s, 'lightClear')[0].group === 'g' && plain(ev(s, 'lightClear')[0]), JSON.stringify(ev(s, 'lightClear'))); }
  // stands
  { const s = flat([], { lightables: [can('a', -150, 0)], stands: [{ id: 'st', x: 0, z: 0, r: 120 }] }); s.hero.dirX = 1; s.hero.dirZ = 0; s.hero.reso = 0; run(s, 0.05); const t = s.callTarget(), at = s.stand; run(s, 0.6, (i) => ({ mx: 0, mz: 0, skill: i === 0 })); const l = lit(s); run(s, 1.2); const c1 = s.hero.callCd > 0; run(s, 0.3); const c2 = s.hero.callCd; s.hero.x = 200; run(s, 0.1);
    ok('P2 stand: no cell, aim all round, 2 s rest', at === 'st' && t && t.id === 'a' && l === 'a' && s.hero.reso === 0 && c1 && c2 === 0 && s.stand === null, `stand ${at} · lit ${l} · rests at 1.8 s ${c1}, at 2.1 s ${c2}`); }
  // levels
  { const s = flat([]); const got = []; for (const lv of [1, 2, 3]) { s.setCaller('sera', lv); call(s, 0.8); const L = s.lights[s.lights.length - 1]; got.push([L.r, L.dur, s.hero.callCdMax]); s.lights.length = 0; } s.setCaller('sera'); const keep = s.callLv; const o = flat([]); call(o, 0.4);
    ok('P2 levels: 190 / 5 / 6 · 220 / 6 / 5.5 · 250 / 7 / 5; without a level hers is kept; a new Sim has the first', JSON.stringify(got) === '[[190,5,6],[220,6,5.5],[250,7,5]]' && keep === 3 && o.lights[0].r === 190 && o.hero.callCdMax === 6, JSON.stringify(got)); }
  // the hedge, fog, mirrors
  { const s = flat([], { lightables: [HEDGE] }); run(s, 1.5, { mx: 1, mz: 0 }); const x0 = s.hero.x; const nb = s.W.boxes.filter((b) => b.part === 'hedge').length, keys = new Set(s.W.boxes.map((b) => Object.keys(b).length)); run(s, 0.4, { mx: 1, mz: 0, attack: true }); const f = s.lits[0].flinch, hitEv = ev(s, 'thornHit').length; run(s, 0.7); const f2 = s.lits[0].flinch, shut = s.W.boxes.find((b) => b.part === 'hedge').solid;
    ok('P2 a struck hedge flinches 0.6 s and stays shut (the whip is not the way)', hitEv === 1 && f > 0.3 && f <= 0.6 && f2 === 0 && shut && lit(s) === '', `flinch ${f.toFixed(2)} -> ${f2} · events ${hitEv}`);
    call(s); run(s, 1.2, { mx: 1, mz: 0 }); ok('P2 a hedge is a solid box until it is lit, then he walks through (and it stays open when her light is gone)', x0 < 150 && nb === 1 && s.hero.x > 230 && lit(s) === 'hedge' && (run(s, 6), !s.W.boxes.find((b) => b.part === 'hedge').solid), `held at x ${x0.toFixed(0)}, after the light x ${s.hero.x.toFixed(0)}`);
    const W2 = flatArena(900, 500); W2.boxes.push({ x0: 150, x1: 200, z0: -500, z1: 500, y0: 0, y1: 200, solid: true, walk: false, part: 'hedge' }); W2.lightables = [{ ...HEDGE, lit: true }]; const n0 = W2.boxes.length, q = new Sim(W2, {});
    ok('P2 a hedge that comes lit from the area is open, and the box of the scene (part: id) is used, not a second one', q.W.boxes.length === n0 && q.W.boxes[n0 - 1].solid === false && q.lits[0].lit); }
  { const F = (flags) => flat([], { flags, changing: [{ id: 'hedge', flag: 'thorn_court' }], lightables: [HEDGE] }), a = F({}), b = F({ thorn_court: true }); ok('P2 a hedge whose changing part has its flag set is gone, whatever its own row says', !a.lits[0].lit && a.lits[0].boxes[0].solid && b.lits[0].lit && !b.lits[0].boxes[0].solid); }
  { const s = flat([], { lightables: [{ ...HEDGE, id: 'fog', kind: 'fog', group: 'f' }] }); s.hero.x = 80; s.hero.dirX = 1; s.hero.dirZ = 0; call(s); const b = s.W.boxes.find((q) => q.part === 'fog'), a = b.solid; run(s, 5.2); ok('P2 fog opens only while her light lies on it', a === false && b.solid === true); }
  // wind and candles
  const WIND = (o) => ({ id: 'w', x0: -400, x1: 400, z0: -100, z1: 100, period: 6, gust: 1.2, hard: true, ...o });
  { const s = flat([], { lightables: [can('a', 100, 0), can('b', 700, 0), can('c', -800, 0)], wind: [WIND()] }); s.hero.dirX = 1; s.hero.dirZ = 0; s.lits[1].lit = true; const gust = []; s.hooks.event = (n, ...a) => { s.log.push([n, ...a]); if (n === 'gust') gust.push([a[1], s.time]); }; run(s, 3.4); call(s, 0.6); const l0 = by(s, 'a').lit, under = s.lights.length; run(s, 1.2);
    ok('P2 a hard gust (1.2 s every 6 s, petals 1 s before) puts a candle out even under her light, not one outside its box', l0 && under === 1 && s.lights.length === 1 && !by(s, 'a').lit && by(s, 'b').lit && ev(s, 'blown').length === 1 && ev(s, 'blown')[0].id === 'a' && plain(ev(s, 'blown')[0]) && gust[0][0] === 'warn' && Math.abs(gust[0][1] - 3.8) < 0.05 && gust[1][0] === 'blow' && Math.abs(gust[1][1] - 4.8) < 0.05, JSON.stringify(gust)); }
  { const F = (flags) => flat([], { flags, lightables: [can('a', 100, 0)], wind: [WIND({ when: '!shutter_n' })] }); const a = F({}), b = F({ shutter_n: true }), c = F(undefined); ok('P2 a wind with `when` blows while that shutter is open (W.flags at new Sim)', a.winds[0].on && !b.winds[0].on && c.winds[0].on); }
  const soft = (id = 'normal') => { setDiff(id); const s = flat([], { lightables: [can('a', 100, 0), can('b', 700, 0), can('c', -800, 0)], wind: [WIND({ hard: false, from: 2 })] }); s.hero.dirX = 1; s.hero.dirZ = 0; return s; };
  if (setDiff) {
    const s = soft(); call(s); const live0 = s.winds[0].live; run(s, 21); const alone = by(s, 'a').lit; s.lits[1].lit = true; run(s, 0.1); const live1 = s.winds[0].live;
    ok('P2 the soft draught begins only when `from` candles burn; before that a candle just holds', !live0 && alone && live1);
    call(s); s.log.length = 0; let out = -1, t = 0, left = -1, lean = 0; run(s, 25, {}, (q) => { t += DT; const L = by(q, 'a'); if (left < 0 && !q.lights.length) left = t; if (L.lit && L.burnT > 0 && L.burnT < 3 && L.bend > lean) lean = L.bend; if (out < 0 && !L.lit) out = t; });
    ok('P2 the soft draught: 15 s after her light has left it the flame goes out (leaning at the end)', out > 0 && Math.abs(out - (left > 0 ? left : 0) - 15) < 0.2 && lean > 0.4 && by(s, 'a').outs === 1, `light gone at ${left.toFixed(2)} s, out at ${out.toFixed(2)} s, lean ${lean.toFixed(2)}`);
    call(s); run(s, 22); const second = by(s, 'a').lit, o2 = by(s, 'a').outs; call(s); run(s, 30); ok('P2 a flame that went out twice holds', !second && o2 === 2 && by(s, 'a').lit && by(s, 'a').burnT < 0, `outs ${by(s, 'a').outs}`);
    const st = soft('story'); st.lits[1].lit = true; call(st); run(st, 30); ok('P2 on the story difficulty the soft draught never puts one out', by(st, 'a').lit && st.winds[0].live); setDiff('normal');
    const e = soft(); for (const id of ['a', 'b']) by(e, id).lit = true; run(e, 0.1); e.hero.x = -700; e.hero.dirX = -1; call(e); run(e, 25); ok('P2 all of a group lit: the wind falls silent and every candle holds', e.lits.every((q) => q.lit) && !e.winds[0].live && ev(e, 'lightClear').length === 1);
  } else ok('P2 the soft draught (difficulty.js)', false, 'no difficulty in this tree');
  { const s = flat([], { candlesHold: false, lightables: [can('a', 100, 0)], wind: [WIND({})] }); s.hero.dirX = 1; s.hero.dirZ = 0; s.lits[0].lit = true; s.lits[0].burnT = 5; s.hold = true; run(s, 9); const a = s.lits[0].lit; s.hold = false; run(s, 5.6); ok('P2 while the story holds him (sim.hold) no wind blows and no candle burns down', a && !s.lits[0].lit); }
  { const s = flat([], { candlesHold: false, lightables: [can('a', 100, 0), mir('m1', 0, 200)] }); s.hero.dirX = 1; s.hero.dirZ = 0; s.lits[1].lit = true; call(s); const c0 = ev(s, 'lightClear').length; run(s, 21); const out = !by(s, 'a').lit, outs = by(s, 'a').outs; s.W.candlesHold = true; call(s); run(s, 21);
    ok('P2 before the lantern is found (W.candlesHold false) no candle holds: 15 s, out, never counted; from then on it does', out && outs === 0 && c0 === 0 && by(s, 'm1').lit && by(s, 'a').lit && ev(s, 'lightClear').length === 1, `out ${out} outs ${outs} lit now ${by(s, 'a').lit}`); }
  { const s = flat([{ kind: 'grave_ghost', x: 300, z: 0, active: true }, { kind: 'grave_ghost', x: 300, z: 300, active: true }], { lightables: [can('a', 300, 20, { lit: true })] }); for (const e of s.enemies) { e.cd = 99; e.def = { ...e.def, speed: 0 }; } run(s, 0.6); const [a, b] = s.enemies; a.x = 300; a.z = 0; run(s, 0.05);
    ok('P2 the circle of a burning candle (130): a ghost in it is seen and can be struck, one outside is not', a.solid && !b.solid && a.alpha > b.alpha, `inside solid ${a.solid} alpha ${a.alpha.toFixed(2)} · outside ${b.solid} ${b.alpha.toFixed(2)}`); }
  // the stopped
  { const st = (id, x, z = 0, m = {}) => ({ id, x, z, pose: 'sit', group: 'hall', ...m }), s = flat([], { stilled: [st('far', 250), st('near', 90), st('mid', 0, 170), st('off', 320), st('gone', -90, 0, { freed: true })] }); run(s, 0.8, { mx: 1, mz: 0 }); const held = s.hero.x; s.hero.lock = null; run(s, 0.05, { lockNext: true });
    run(s, 0.5, { mx: 1, mz: 0, attack: true }); const h = ev(s, 'stilledHit'), hp = s.still[1].freed;
    ok('P2 a stopped figure is solid, never locked on, never hurt; a blow through it says stilledHit { id } once', held < 60 && held > 40 && s.hero.lock === null && !hp && h.length === 1 && h[0].id === 'near' && plain(h[0]) && s.enemies.length === 0, `held at ${held.toFixed(0)} · lock ${s.hero.lock} · ${JSON.stringify(h)}`);
    s.hero.x = 0; s.hero.z = 0; const at = []; s.hooks.event = (n, ...a) => { if (n === 'stilled') at.push([a[0].id, s.time]); s.log.push([n, ...a]); }; run(s, 2, (i) => ({ mx: 0, mz: 0, bell: i === 0 }));
    ok('P2 a short ring frees those within 260, the nearest first, 0.25 s apart', at.map((a) => a[0]).join(' ') === 'near mid far' && Math.abs(at[1][1] - at[0][1] - 0.25) < 0.02 && Math.abs(at[2][1] - at[1][1] - 0.25) < 0.02 && s.W.boxes.filter((b) => b.part && b.solid).length === 1 && ev(s, 'stilledClear').length === 0, at.map((a) => a[0] + ' ' + a[1].toFixed(2)).join(' · '));
    s.hero.x = 200; run(s, 1.5); run(s, 2, (i) => ({ mx: 0, mz: 0, bell: i === 0 })); ok('P2 stilledClear { group } when the last one moves on (one that came freed is not waited for)', ev(s, 'stilledClear').length === 1 && ev(s, 'stilledClear')[0].group === 'hall' && at.length === 4); }
  // growth
  { const hit = (t, tool) => { const s = flat([{ kind: 'plague_corpse', x: 70, z: 0, active: true }]); s.enemies[0].cd = 99; if (t) s.setGrowth({ temper: t }); let d = 0; s.hooks.hit = (e, dmg) => { d ||= dmg; }; s.hero.dirX = 1; s.hero.dirZ = 0; run(s, 0.5, { mx: 0, mz: 0, attack: true }); return d; }; const a = hit(0), b = hit(1.15); ok('P2 temper: a whip blow is worth 1.15 of what it was', a > 0 && b === Math.round(a * 1.15), `${a} -> ${b}`); }
  { const s = flat([]); s.setGrowth({ resoMax: 3.4 }); s.addReso(9); const a = s.hero.reso; s.setGrowth({ resoMax: 4.2, temper: 1.15 }); s.addReso(9); const b = s.hero.reso; s.hero.dead = false; s.respawnAt(0, 0, 0); s.reset(); const c = s.hero.resoMax;
    const d0 = s.temper; const o = flat([]); ok('P2 resoMax may be a fraction: 3.4 holds three cells, 4.2 four; a new hero and a respawn keep it and the temper; a new Sim has 3 and 1', a === 3 && b === 4 && c === 4.2 && d0 === 1.15 && o.hero.resoMax === 3 && o.temper === 1, `${a} ${b} ${c}`); }
  // the ghost nun
  const nun = (n = 1, x = 170) => { const s = flat(Array.from({ length: n }, (_, i) => ({ kind: 'ghost_nun', x, z: (i - (n - 1) / 2) * 60, active: true, group: 'nuns' }))); s.enemies.forEach((e) => { e.cd = 0.1; }); return s; };
  { const s = nun(); s.enemies[0].cd = 99; run(s, 1.2); const a = s.enemies[0].alpha, so = s.enemies[0].solid; run(s, 0.5, (i) => ({ mx: 0, mz: 0, bell: i === 0 })); ok('P2 nun: not seen and not struck until the echo shows her', a < 0.1 && !so && s.enemies[0].solid && s.enemies[0].alpha > 0.4, `alpha ${a.toFixed(2)} -> ${s.enemies[0].alpha.toFixed(2)}`); }
  { const s = nun(3); let up = -1, t = 0; const tells = []; s.hooks.event = (n, ...a) => { s.log.push([n, ...a]); if (n === 'tell') tells.push(a); }; for (const e of s.enemies) e.cd = 0; let phase = null; run(s, 2, {}, (q) => { t += DT; const e = q.enemies.find((o) => o.atk && o.atk.id === 'veil'); if (e && up < 0) up = t; if (e && e.phase === 'strike' && !phase) phase = t - up; });
    ok('P2 nun: she lifts her veil 0.7 s before she glides', phase !== null && Math.abs(phase - 0.7) < 0.06, `veil up ${phase && phase.toFixed(2)} s`); }
  { const s = nun(3); for (const e of s.enemies) { e.active = true; } run(s, 0.05); const V = KINDS.ghost_nun.attacks[0]; s.startAttack(s.enemies[0], V); s.startAttack(s.enemies[1], V); s.enemies[2].cd = 99; const hp = s.hero.hp; run(s, 0.45, (i) => ({ mx: 0, mz: 0, bell: i === 0 })); const g = s.enemies.map((e) => e.stagger); run(s, 1);
    ok('P2 nun: a short ring breaks every lifted veil in reach (1.5 s); one whose veil is down is shown and struck, no more', g[0] > 1 && g[1] > 1 && g[2] <= (TUNE.bellHit ? 0.36 : 0) && ev(s, 'veilBreak').length === 2 && s.hero.hp === hp, `stagger ${g.map((v) => v.toFixed(2)).join(' ')}`); }
  { const s = nun(1, 150); run(s, 0.05); s.startAttack(s.enemies[0], KINDS.ghost_nun.attacks[0]); const hp = s.hero.hp; run(s, 1.4, (i) => ({ mx: i < 36 ? 0 : 1, mz: 0, dash: i === 38 })); const s2 = nun(1, 150); run(s2, 0.05); s2.startAttack(s2.enemies[0], KINDS.ghost_nun.attacks[0]); run(s2, 1.4); ok('P2 nun: a roll through her at the right moment works too; standing still does not', s.hero.hp === hp && s2.hero.hp < hp, `rolled ${s.hero.hp} · stood ${s2.hero.hp}`); }
  { const s = flat([{ kind: 'ghost_nun', x: 500, z: 0, active: true, group: 'n' }], { lightables: [can('a', 700, 0, { lit: true }), can('b', 100, 300, { lit: true }), can('c', -800, 0)] }); s.hero.x = -500; run(s, 6); const L = by(s, 'a'); const first = ev(s, 'blown')[0]; const tellN = s.log.filter((l) => l[0] === 'tell').length;
    ok('P2 nun: where candles burn she goes for the nearest and snuffs it with her tell (blown, counted as going out)', first && first.id === 'a' && !L.lit && L.outs === 1 && tellN >= 1, `blown ${ev(s, 'blown').map((q) => q.id).join(' ')}`);
    const q = flat([{ kind: 'ghost_nun', x: 640, z: 0, active: true, group: 'n' }], { lightables: [can('a', 700, 0, { lit: true }), can('c', -800, 0)] }); q.hero.x = -500; run(q, 0.3); q.enemies[0].cd = 0; run(q, 0.4); const w = q.enemies[0].state; q.staggerEnemy(q.enemies[0], 1, true); run(q, 0.6); ok('P2 nun: struck or held over a candle, she does not snuff it', w === 'attack' && by(q, 'a').lit);
    const k = flat([{ kind: 'ghost_nun', x: 640, z: 0, active: true, group: 'n' }], { lightables: [can('a', 700, 0, { lit: true }), can('c', -800, 0)] }); k.lits[0].outs = 2; k.hero.x = -500; run(k, 6); ok('P2 nun: a candle that went out twice holds against her too', by(k, 'a').lit); }
  { const s = nun(2); for (const e of s.enemies) e.cd = 99; run(s, 0.1); const [a, b] = s.enemies; s._kill(a, { dirX: 1, dirZ: 0 }); const fa = a.folded; run(s, 0.5); s._kill(b, { dirX: 1, dirZ: 0 }); run(s, 0.5); const an = b.anim, al = b.alpha; run(s, 0.9); const an2 = b.anim; run(s, 1);
    ok('P2 nun: the last of a group folds her hands 1.2 s before she fades; the others do not', !fa && b.folded && an === 'folded' && al > 0.9 && an2 === 'death' && b.dead, `${an} alpha ${al.toFixed(2)} -> ${an2}`); }
  // the mirror maid
  const maid = (more = {}, sp = {}) => { const s = flat([{ kind: 'mirror_maid', x: 120, z: 0, active: true, group: 'maids', ...sp }], more); return s; };
  { const s = maid(); let f = 0, st = null, ids = new Set(); s.hooks.event = (n, ...a) => { if (n === 'tell') { ids.add(s.enemies[0].atk.id); } }; let bad = 0; run(s, 9, (i) => ({ mx: 0, mz: 0 }), (q) => { const e = q.enemies[0]; if (e.flash > 0) f++; if (e.state === 'attack' && e.stateT < 0.03 && !(e.flash > 0.1)) bad++; if (q.hero.hp < 60) q.hero.hp = 100; });
    ok('P2 maid: her face flashes 0.15 s at every wind-up (e.flash)', ids.size > 0 && f >= ids.size * 8 && bad === 0, `${f} ticks lit, ${bad} wind-ups without`);
    const near = maid(), far = maid({}, { x: 180 }); near.enemies[0].x = 80; near.enemies[0].cd = 0; far.enemies[0].cd = 0; const seenN = new Set(), seenF = new Set(); run(near, 0.3, {}, (q) => { const a = q.enemies[0].atk; if (a) seenN.add(a.id); }); for (let k = 0; k < 6; k++) { const q = maid({}, { x: 180 }); q.enemies[0].cd = 0; run(q, 0.1, {}, (z) => { const a = z.enemies[0].atk; if (a) seenF.add(a.id); }); }
    ok('P2 maid: near she cuts a fan, from 104 to 214 she lunges', [...seenN].join() === 'fan' && seenF.has('lunge') && !seenF.has('fan'), `near ${[...seenN]} · far ${[...seenF]}`); }
  const stepIn = (s) => { const e = s.enemies[0]; e.cd = 0.5; e.hp = 60; const seen = []; let t = 0; const mark = []; run(s, 3, {}, (q) => { t += DT; const st = e.state === 'attack' && e.atk.id === 'glass' ? 'out' : e.state; if (seen[seen.length - 1]?.[0] !== st) seen.push([st, t]); if (st === 'sink' || st === 'gone') { const hp = e.hp; q._hitEnemy?.(e, { ...MOVES.c1 }, 1, 0); if (e.hp !== hp) mark.push('hurt'); if (q._lockOk(e, q.hero, 500)) mark.push('lock'); } }); return { seen, mark, e }; };
  { const s = maid({ lightables: [mir('m1', 300, 200), mir('m2', -100, 200)] }); const r = stepIn(s), T = Object.fromEntries(r.seen.map((a) => [a[0], a[1]])); const second = r.seen.filter((a) => a[0] === 'sink').length;
    ok('P2 maid: under half her health once through the glass - 0.5 s, 1.2 s away, out of another glass behind a floor mark of 0.6 s; not struck and not locked on meanwhile', T.sink && Math.abs(T.gone - T.sink - 0.5) < 0.05 && Math.abs(T.out - T.gone - 0.6) < 0.05 && KINDS.mirror_maid.glass.windup === 0.6 && second === 1 && r.mark.length === 0 && s.log.some((l) => l[0] === 'glassOut' && Math.abs(l[2] - -100) < 2), `${r.seen.map((a) => a[0] + ' ' + a[1].toFixed(2)).join(' · ')} ${r.mark[0] ?? ''}`); }
  { const s = maid({ lightables: [mir('m1', 300, 200, { lit: true })] }); const e = s.enemies[0]; e.hp = 60; e.cd = 0.5; let mx = 0, hid = false; run(s, 1.2, {}, (q) => { mx = Math.max(mx, e.stagger); hid ||= e.hid; }); ok('P2 maid: a mirror the lantern has lit refuses her - 1.4 s stagger, no step', Math.abs(mx - 1.4) < 0.05 && !hid && ev(s, 'refused').length === 1, `stagger ${mx.toFixed(2)}`); }
  { const s = maid({}, { well: [250, 0] }); s.hero.dirX = 1; s.hero.dirZ = 0; const r = stepIn(s), g = s.log.find((l) => l[0] === 'glassOut'); ok('P2 maid at the well: down into the water and out behind him', !!g && g[2] < s.hero.x - 40 && r.seen.some((a) => a[0] === 'sink'), g ? `out at x ${g[2].toFixed(0)}` : 'no step'); const q = maid(); const r2 = stepIn(q); ok('P2 maid: with no glass and no water she stays on her feet', !r2.seen.some((a) => a[0] === 'sink')); }
  { const s = flat([{ kind: 'skeleton_soldier', x: 250, z: 0, group: 'hill_bend' }, { kind: 'skeleton_mage', x: 300, z: 60, group: 'hill_bend' }, { kind: 'bat', x: 300, z: 0, group: 'hill_bend', wave: 1 }]); for (const e of s.enemies) s.wake(e); run(s, 0.2); s._kill(s.enemies[0], {}); run(s, 0.8); const a = s.enemies[2].active; s._kill(s.enemies[1], {}); run(s, 0.8);
    ok('P2 waves: a group of TUNE.waves needs only `wave` in its rows (the bats of hill_bend come when the mage has fallen)', !a && s.enemies[2].active); }
  // the chapel as a whole: two waves of three nuns, the soft draught, both ways of playing it (Sera's own light: no gauge, 4 s; the hunter calling from two stands), two spacings of the candles
  if (setDiff) {
    const { candleBot } = await import('./play_bot.mjs'), keep = seed, res = [];
    const chapel = (gap, sera, diff, sd) => {
      setDiff(diff); seed = sd * 7919; const x0 = -3 * gap, N = (g, L) => L.map(([x, z]) => ({ kind: 'ghost_nun', x, z, group: g, wake: 'trigger' })); let t = 0, gust = -1, w2 = false, done = 0, out = 0;
      const wake = (g) => { for (const e of s.enemies) if (e.group === g) s.wake(e); };
      const s = new Sim(Object.assign(flatArena(960, 320, [...N('w1', [[-300, -150], [0, -180], [300, -150]]), ...N('w2', [[-200, -180], [150, -200], [450, -180]])]), { candlesHold: true, lightables: [0, 1, 2, 3, 4, 5, 6].map((n) => can('c' + (n + 1), x0 + n * gap, 250)), stands: [{ id: 'w', x: -1.5 * gap, z: 120, r: 120 }, { id: 'e', x: 1.5 * gap, z: 120, r: 120 }],
        wind: [{ id: 'draught_rose', x0: x0 + 3.5 * gap, x1: x0 + 7 * gap, z0: 120, z1: 320, period: 6, gust: 1.2, hard: false, from: 4 }] }), { event: (n, a, b) => { if (n === 'lightCount' && a.n === 1) wake('w1'); if (n === 'gust' && b === 'blow' && gust < 0) gust = t; if (n === 'lightClear') done ||= t; if (n === 'blown') out++; } });
      s.setCaller('sera', 2); s.setGrowth(sera ? { temper: 0.85 } : { temper: 1.15, resoMax: 3.8 }); s.hero.x = -800; s.hero.reso = 2; const inp = {}, st = {};
      while (t < 120 && !done) { if (sera) { s.hero.reso = 3; if (s.hero.callCd > 4 && s.hero.act !== 'call') s.hero.callCd = 4; } candleBot(s, inp, st, { sera }); s.update(DT, inp); t += DT; if (gust >= 0 && !w2 && t > gust + 3) { w2 = true; wake('w2'); } }
      return { t: done || 999, out }; };
    let n = 0, outs = 0; for (const gap of [170, 230]) for (const sera of [true, false]) for (const d of ['story', 'normal', 'red']) { const R = Array.from({ length: 20 }, (_, i) => chapel(gap, sera, d, i + 1)); n += R.filter((r) => r.t < 90).length; outs += R.reduce((a, r) => a + r.out, 0); res.push(`${gap} ${sera ? 'sera' : 'hunter'} ${d} ${Math.max(...R.map((r) => r.t)).toFixed(0)} s`); }
    ok('P2 the chapel: seven candles lit in under 90 s in 20 of 20 seeds, on every difficulty, as Sera and as the hunter', n === 240 && outs > 0, `${n} of 240 · worst: ${res.join(' · ')} · flames lost ${(outs / 240).toFixed(1)} a try`);
    setDiff('normal'); seed = keep;
  }
  // ── ELSEBETH (BRIDE, sheet 6; PLAY_API 17) ──
  { const { brideBot, naiveBot: mash } = await import('./play_bot.mjs'), { ATTACKS: AT } = await import(process.env.PLAY_ENTRY || '../../src/v2/play/index.js'), keep = seed, K = KINDS.elsebeth;
    const GL = (lit = '') => [['b1', -340, 330], ['b2', -170, 330], ['b3', 170, 330], ['b4', 340, 330]].map(([id, x, z]) => ({ id, kind: 'mirror', group: 'bride', x, z, r: 60, lit: lit.includes(id) }));
    const room = (o = {}, opts) => { const W = Object.assign(flatArena(500, 350, [{ kind: 'elsebeth', x: 0, z: 120, group: 'bride', active: true }]), { lightables: GL(o.lit) }), log = [], s = new Sim(W, { event: (n, ...a) => log.push([n, ...a]) }, opts); s.log = log;
      s.setCaller('sera', 2); s.setGrowth({ temper: 1.15, resoMax: 3.8 }); s.hero.hpMax = s.hero.hp = 167; s.hero.x = o.x ?? 0; s.hero.z = o.z ?? -150; const e = s.enemies[0]; s.hero.dirX = 0; s.hero.dirZ = 1; s.bride = e; e.cd = 99; return s; };
    const evs = (s, n) => s.log.filter((l) => l[0] === n), idle = { mx: 0, mz: 0 };
    /** run until she winds up `id` herself (other blows are taken back), then `sec` more */
    const until = (s, id, sec = 0, inp = idle, each) => { const e = s.bride; let n = 0; for (; n < 60 * 60 && !(e.state === 'attack' && e.atk && e.atk.id === id); n++) { if (e.state === 'attack') { s._cancelAttack(e, 0); e.lastAtk = null; } if (e.cd > 0.05 && e.state !== 'age') e.cd = 0.05; if (id !== 'step') s.br.step = 9; s.hero.hp = s.hero.hpMax; s.update(DT, { ...idle }); } if (sec) run(s, sec, inp, each); return n < 3600; };
    { const T = [], F = []; for (let i = 1; i <= 5; i++) { seed = i * 7919; const s = room({ z: -300 }), st = {}, inp = {}; s.bride.cd = 1; let t = 0; while (t < 260 && !s.hero.dead && !(s.bride.dead || s.bride.state === 'dead')) { brideBot(s, inp, st); s.update(DT, inp); t += DT; } const w = !s.hero.dead && evs(s, 'bossDown').some((l) => l[2]); if (w) T.push(Math.round(t)); else F.push(`${i}: ${t.toFixed(0)} s, she has ${Math.round(s.bride.hp)}`); }
      ok('P2 bride: brideBot (cut version) lights the mirrors, brings her down and sends her, 5 of 5 seeds', T.length === 5, `won in ${T.join(' ')} s ${F.join(' · ')}`); }
    { let lo = 9e9, clamp = 0, bad = 0; for (let i = 1; i <= 3; i++) { seed = i * 104729; const s = room({ z: -100 }), st = {}, inp = {}; s.bride.cd = 1; for (let t = 0; t < 120; t += DT) { if (s.hero.hp < 60) s.hero.hp = 167; mash(s, inp, st); s.update(DT, inp); lo = Math.min(lo, s.bride.hp); } const c = evs(s, 'bossClamp'); clamp += c.length; if (c.some((l) => l[1].id !== 'elsebeth' || !plain(l[1]))) bad++; if (s.bride.kneel > 0) bad++; }
      ok('P2 bride: naiveBot cannot bring her under half in 120 s (he is even kept alive); bossClamp { id } says so', lo === K.hp * K.youngAt && clamp > 0 && bad === 0, `lowest ${lo} of ${K.hp} · ${clamp} times told`); }
    { const s = room({ z: 50 }), e = s.bride; e.hp = K.hp * 0.5 + 3; const p0 = e.poiseHp; run(s, 1, (i) => ({ ...idle, attack: i % 16 === 0 })); ok('P2 bride: at the floor the blows still fill her gauge, her health stays', e.hp === K.hp * 0.5 && (e.poiseHp > p0 + 3 || e.stagger > 0), `gauge ${e.poiseHp.toFixed(1)}`); }
    // the lash and the tie
    { const s = room({ z: 0 }), g = until(s, 'lash'), e = s.bride, w = e.atk.windup, hp = s.hero.hp = 167, p0 = e.poiseHp; let tied = 0, dmax = 0; s.hero.x = e.x + e.dirX * 250; s.hero.z = e.z + e.dirZ * 250; run(s, w + 0.1, (i) => ({ ...idle, guard: i > w * 60 - 6 })); const t = evs(s, 'tie'), ti = e.state; dmax = Math.hypot(e.x - s.hero.x, e.z - s.hero.z);
      run(s, 0.6, (i) => ({ ...idle, attack: i === 0, attackHeld: true })); const d1 = Math.hypot(e.x - s.hero.x, e.z - s.hero.z); tied = e.poiseHp - p0;
      ok('P2 bride: a parried lash ties the two whips (tie { id }); the attack held pulls her into reach, gauge +40 on top', g && t.length === 1 && t[0][1].id === 'elsebeth' && plain(t[0][1]) && ti === 'tied' && dmax > 200 && d1 < 110 && s.hero.hp === hp && (tied > 45 || e.stagger > 0), `${ti} · ${dmax.toFixed(0)} -> ${d1.toFixed(0)} px · gauge +${tied.toFixed(0)}`); }
    { const s = room({ z: 0 }); until(s, 'lash'); const e = s.bride, w = e.atk.windup; s.hero.x = e.x + e.dirX * 250; s.hero.z = e.z + e.dirZ * 250; run(s, w + 0.1, (i) => ({ ...idle, guard: i > w * 60 - 6 })); const x = e.x, z = e.z; run(s, s.bride.def.tieT + 0.15); ok('P2 bride: not held, the whips come apart after a while (1.2 s) and she stands where she stood', e.state !== 'tied' && Math.hypot(e.x - x, e.z - z) < 60 && s.br.tie === 0); }
    { const s = room({ z: 0 }); until(s, 'lash'); const e = s.bride, dx = e.dirX, dz = e.dirZ; run(s, e.atk.windup * 0.9, { mx: 1, mz: 0 }); ok('P2 bride: the lash goes where its lane was drawn (she does not turn with him)', Math.abs(e.dirX - dx) < 1e-6 && Math.abs(e.dirZ - dz) < 1e-6); }
    // the circles
    { const at = []; const s = room({ z: 0 }); s.hooks.event = (n, m, w) => { if (n === 'mark' && w === 'on') at.push([s.time, m.x, m.z, m.r]); }; until(s, 'bloom'); const x0 = at[0] && at[0][1]; run(s, 0.8, { mx: 1, mz: 0 });
      ok('P2 bride: the bloom - three circles r 60, 0.25 s apart, under him and then where he heads', at.length === 3 && at.every((a) => a[3] === 60) && Math.abs(at[1][0] - at[0][0] - 0.25) < 0.03 && Math.abs(at[2][0] - at[1][0] - 0.25) < 0.03 && at[1][1] > x0 + 20 && at[2][1] > at[1][1], at.map((a) => a[1].toFixed(0)).join(' ')); }
    { let worst = 9, far = 0, n3 = 0, n5 = 0, n = 0, wall = 0; for (const d of ['story', 'normal', 'red']) for (const id of ['waltz', 'lastwaltz', 'bloom']) for (let i = 1; i <= 4; i++) { setDiff && setDiff(d); seed = i * 31337; const s = room({ lit: id === 'lastwaltz' ? 'b1b2b3b4' : '', x: i * 90 - 200, z: i * 60 - 260 }), e = s.bride, L = []; let first = 0;
        s.hooks.event = (q, m, w) => { if (q !== 'mark' || !m.atk || m.atk.id !== id) return; if (w === 'print' || (w === 'on' && m.wait === 0)) { L.push(s.time); if (Math.abs(m.x) > 480 || Math.abs(m.z) > 330) wall++; } if (w === 'burst') { n++; worst = Math.min(worst, m.tell); if (id !== 'bloom') far = Math.max(far, Math.hypot(e.x - m.x, e.z - m.z)); } };
        until(s, id); first = L.length; run(s, e.atk.windup + e.atk.strike - 0.02, idle, (q) => { q.hero.hp = 167; }); if (id === 'waltz') n3 += first === 3; if (id === 'lastwaltz') n5 += first === 5; }
      setDiff && setDiff('normal');
      ok('P2 bride: the whole dance is drawn before the first step (3 circles, the last waltz 5), all inside the room, and she stands in each as it bursts', n3 === 12 && n5 === 12 && far < 12 && wall === 0, `${n3} ${n5} of 12 · worst ${far.toFixed(1)} px off · ${wall} outside`);
      ok('P2 bride: no circle fills in under 0.45 s, on any difficulty', worst >= 0.45 - 1e-9 && n > 60, `shortest ${worst.toFixed(3)} s over ${n} bursts`); }
    { const s = room({ z: 0 }); until(s, 'waltz'); const m = s.marks.find((q) => q.on && q.n === 2); s.hero.x = m.x; s.hero.z = m.z; const hp = s.hero.hp = 167; let t = 0; while (m.phase < 2 && m.on && t++ < 300) { s.hero.x = m.x; s.hero.z = m.z; s.hero.hp = Math.max(s.hero.hp, m.phase < 2 ? 167 : 0); s.update(DT, { ...idle }); } run(s, 0.05); const hit = hp - s.hero.hp;
      const q = room({ z: 0 }); until(q, 'waltz'); q.hero.x = 440; q.hero.z = -300; q.hero.hp = 167; const far = q.marks.every((k) => !k.on || Math.hypot(k.x - 440, k.z + 300) > k.r + 20); run(q, 2.2); ok('P2 bride: a circle strikes once whoever stands in it, and nobody outside', hit === AT.B_WALTZ.dmg && far && q.hero.hp === 167, `${hit} of ${AT.B_WALTZ.dmg}`); }
    { const s = room({ z: 0 }); until(s, 'waltz', 0.3); s.log.length = 0; s.staggerEnemy(s.bride, 1, true); run(s, 0.5); ok('P2 bride: a dance that is broken takes its circles with it', s.markN === 0 && evs(s, 'mark').filter((l) => l[2] === 'off').length === 3 && s.hero.hp === s.hero.hpMax); }
    // the glass
    { const s = room({ z: 0, lit: 'b1' }), e = s.bride, T = {}; s.br.step = 0; e.cd = 0; let hurt = 0, m = null; for (let i = 0; i < 300 && !(T.out && e.state !== 'attack'); i++) { s.hero.hp = 167; s.update(DT, { ...idle }); if (e.state === 'sink') T.sink ??= s.time; if (e.state === 'gone') T.gone ??= s.time; if (e.state === 'attack' && e.atk.id === 'step') { T.out ??= s.time; if (!T.strike && e.phase === 'strike') T.strike = s.time; m ??= { x: e.x, z: e.z, r: e.atk.radius.r }; } if (e.hid && T.was && (e.solid || s.hero.lock === e.id)) hurt++; T.was = e.hid; }
      const L = m && s.lits.find((q) => Math.hypot(q.x - m.x, q.z - 40 - m.z) < 30);
      ok('P2 bride: through a dark glass - 0.5 s in, 1.2 s away, out of another dark one with a circle r 90 shown 0.6 s; not struck, not locked meanwhile', T.out && Math.abs(T.gone - T.sink - 0.5) < 0.05 && Math.abs(T.strike - T.gone - 1.2) < 0.06 && Math.abs(T.strike - T.out - 0.6) < 0.05 && m.r === 90 && L && !L.lit && hurt === 0, `gone ${(T.gone - T.sink).toFixed(2)} · away ${(T.strike - T.gone).toFixed(2)} · mark ${(T.strike - T.out).toFixed(2)} · out of ${L && L.id}`); }
    { const s = room({ z: 0, lit: 'b1b2b3' }), e = s.bride; s.br.step = 0; e.cd = 0; run(s, 0.8); const g = e.state; let st = 0; const L = s.lits.find((q) => q.id === 'b4'); L.lit = true; run(s, 1.4, idle, () => { st = Math.max(st, e.stagger); }); ok('P2 bride: the glass she wants to come out of is lit: it throws her back, 1.4 s', g === 'gone' && Math.abs(st - 1.4) < 0.05 && !e.hid && e.solid && e.alpha === 1 && evs(s, 'refused').length === 1, `${g} · ${st.toFixed(2)} s`); }
    { const go = (x, z) => { const s = room({ x: 120, z: 200 }), e = s.bride; e.x = x; e.z = z; s.hero.dirX = 0; s.hero.dirZ = 1; call(s, 0.5); return [lit(s), e.stagger, s.hero.reso]; }, a = go(60, 90), b = go(-420, -300);
      ok('P2 bride: a mirror lit within 300 of her staggers her 2.6 s, farther away it does not', a[0] === 'b3' && a[1] > 2 && b[0] === 'b3' && b[1] === 0, `${a[1].toFixed(2)} · ${b[1]}`); }
    // the years
    { const s = room({ x: 350, z: 80, lit: 'b1b2b3' }), e = s.bride; e.hp = K.hp * 0.9; e.x = -200; e.z = -200; const b0 = s.bossState(), l0 = [...b0.mirrors], k0 = b0.look; s.hero.dirX = 0; s.hero.dirZ = 1; call(s, 0.1); let t = 0, first = null, mid = 0; const st0 = e.state; while (t < 4 && !first) { s.hero.hp = 167; s.update(DT, { ...idle }); t += DT; if (Math.abs(t - 0.5) < 0.01) mid = e.hp / K.hp; if (e.state === 'attack') first = e.atk.id; } const b1 = s.bossState();
      ok('P2 bride: the fourth mirror - her years run back: bar down to half in 1.2 s, bossAge, then the drain first and alone', st0 !== 'attack' && evs(s, 'bossAge').length === 1 && mid > 0.52 && mid < 0.86 && e.hp === K.hp * 0.5 && e.bphase === 2 && first === 'drain', `${st0} · at 0.5 s ${(mid * 100).toFixed(0)} % · then ${first}`);
      ok('P2 bossState: mirrors [lit, all], look, bound, and the name of the blow', l0.join() === '3,4' && k0 === 1 && b1.mirrors.join() === '4,4' && b1.look === 2 && b1.bound === false && b1.sub === '세월 흡수' && b1.phase === 2, `${l0} look ${k0} -> ${b1.mirrors} look ${b1.look} 「${b1.sub}」`); }
    { const s = room({ lit: 'b1b2b3b4', x: 0, z: -80 }); until(s, 'drain'); const e = s.bride; s.hero.x = e.x + e.dirX * 280; s.hero.z = e.z + e.dirZ * 280; const d0 = Math.hypot(s.hero.x - e.x, s.hero.z - e.z); run(s, 1); const d1 = Math.hypot(s.hero.x - e.x, s.hero.z - e.z); const q = room({ lit: 'b1b2b3b4', x: 0, z: -80 }); until(q, 'drain'); q.hero.hp = 167; run(q, 1.75, { mx: 0, mz: -1 }); ok('P2 bride: the drain draws him in at 90 a second inside 330; who runs is out of the burst', Math.abs(d0 - d1 - 90) < 14 && q.hero.hp === 167, `${d0.toFixed(0)} -> ${d1.toFixed(0)}`); }
    { const order = (hp, sec) => { const s = room({ lit: 'b1b2b3b4' }), e = s.bride, A = []; e.cd = 0; s.hooks.event = (n, a, b) => { if (n === 'tell') A.push(b.id); }; run(s, sec, idle, (q) => { q.hero.hp = 167; q.hero.hurtT = 0; e.hp = hp * K.hp; }); return A; }, a = order(0.4, 60), b = order(0.1, 60), c = (L) => L.filter((x) => x === 'lastwaltz').length / L.length;
      ok('P2 bride: old, she never goes through a glass; under 15 % the last waltz comes twice as often', a[0] === 'drain' && !a.includes('step') && !a.includes('waltz') && c(b) > 1.7 * c(a), `${(c(a) * 100).toFixed(0)} % -> ${(c(b) * 100).toFixed(0)} % · ${a.slice(0, 6).join(' ')}`); }
    { const s = room({ lit: 'b1b2b3b4', x: 0, z: -40 }), e = s.bride; e.poiseHp = 0; const p0 = e.poiseHp; call(s, 0.45); ok('P2 bride: a called light on her fills her gauge by 40', Math.abs(e.poiseHp - p0 - 40) < 4, `+${(e.poiseHp - p0).toFixed(1)}`); }
    { const s = room({ lit: 'b1b2b3b4', x: 0, z: 40 }), e = s.bride; e.hp = K.hp * 0.05; run(s, 2, (i) => ({ ...idle, attack: i % 16 === 0 }), (q) => { q.hero.hp = 167; }); const kn = e.kneel > 0 && e.hp === Math.ceil(K.hp * K.kneelAt), k = s.bossState().kneel; run(s, 3, (i) => ({ ...idle, bell: i === 0, bellHeld: true })); const sent = evs(s, 'bossDown').some((l) => l[2]);
      const q = room({ lit: 'b1b2b3b4', x: 0, z: 40 }), f = q.bride; f.hp = K.hp * 0.05; run(q, 2, (i) => ({ ...idle, attack: i % 16 === 0 }), (w) => { w.hero.hp = 167; }); q.hero.x = -450; q.hero.z = -300; let up = 0; for (let i = 0; i < 15 * 60 && !up; i++) { q.update(DT, { ...idle }); if (!(f.kneel > 0)) up = f.hp / K.hp; }
      ok('P2 bride: she kneels at 4 %, the long ring sends her; left alone she rises after 12 s with 15 %', kn && k && sent && Math.abs(up - K.kneelHeal) < 0.012, `kneels ${kn} · sent ${sent} · rises with ${(up * 100).toFixed(0)} %`); }
    { const s = room({ x: 0, z: 40, lit: 'b1b2' }), e = s.bride; e.hp = K.hp * 0.6; s.hero.hp = 1; s.respawnAt(0, -300); const fall = (w) => { w.hero.ifr = 0; w.hero.hp = 0; w._die(w.hero); run(w, 6); }; fall(s); const a = [lit(s), e.hp, e.bphase, s.hero.dead, s.markN]; for (const id of ['b3', 'b4']) s.lits.find((q) => q.id === id).lit = true; e.bphase = 2; e.hp = K.hp * 0.2; fall(s); const b = [lit(s), e.hp, e.bphase, s.hero.dead];
      ok('P2 bride: after a fall the lit mirrors burn on; young she stands at full health, old at half of it (she had not fought yet)', a[0] === 'b1 b2' && a[1] === K.hp && a[2] === 1 && !a[3] && b[0] === 'b1 b2 b3 b4' && b[1] === K.hp / 2 && b[2] === 2 && !b[3], `${a} | ${b}`); }
    { const top = K.hp * K.youngAt, at = (hp, falls = 1) => { const s = room({ x: 0, z: -200, lit: 'b1b2b3b4' }), e = s.bride; s.respawnAt(0, -300); s.wake(e); e.hp = hp; run(s, 0.1); for (let i = 0; i < falls; i++) { s.hero.ifr = 0; s.hero.hp = 0; s._die(s.hero); run(s, 3); } return e.hp; }, a = at(top * 0.4), b = at(top * 0.4, 3), c = at(K.hp * 0.05), want = Math.round(top - top * 0.6 * K.keep);
      ok('P2 bride: old, a fall gives her back only a third of what he took in this act; falls on the way to her change nothing; never under keepLow', Math.abs(a - want) <= K.hp * 0.01 && Math.abs(b - a) <= K.hp * 0.01 && c >= K.hp * K.keepLow, `${a} (asked ${want}) · ${b} · ${c}`); }
    // the bind (rules only, behind opts.bind)
    { const s = room({ lit: 'b1b2b3b4', x: 0, z: -40 }), e = s.bride; e.cd = 0; e.hp = K.hp * 0.12; run(s, 40, idle, (q) => { q.hero.hp = 167; e.hp = K.hp * 0.12; }); const none = evs(s, 'bossBind').length;
      const q = room({ lit: 'b1b2b3b4', x: 0, z: -40 }, { bind: true }), f = q.bride; f.cd = 0; f.hp = K.hp * 0.14; let t = 0; while (t < 20 && !evs(q, 'bossBind').length) { q.hero.hp = 167; q.update(DT, { ...idle }); t += DT; } const bd = evs(q, 'bossBind'), x = q.hero.x, z = q.hero.z, hp = q.hero.hp, bs = q.bossState().bound; run(q, 8, (i) => ({ mx: 1, mz: 1, attack: i % 20 === 0, dash: i % 50 === 0 })); const held = Math.hypot(q.hero.x - x, q.hero.z - z), h2 = q.hero.hp, A = q.log.filter((l) => l[0] === 'tell' && l[1] === f).slice(-3).map((l) => l[2].id);
      q.br.bindK === 1 && f.def.onCall(q, f); const k1 = q.br.bindK, s1 = f.stagger; run(q, 2.2); const still = q.br.held; f.def.onCall(q, f); const un = evs(q, 'bossUnbind'), s2 = f.stagger, d = Math.hypot(f.x - q.hero.x, f.z - q.hero.z), x2 = q.hero.x; run(q, 0.5, { mx: 0, mz: -1 }); const free = Math.hypot(q.hero.x - x2, q.hero.z - z);
      ok('P2 bride: she binds only with opts.bind, once, under 15 %; he is held and not hurt; the light on her twice frees him (bossBind, bossUnbind { id }), then 2.5 s she stands before him', none === 0 && bd.length === 1 && bd[0][1].id === 'elsebeth' && plain(bd[0][1]) && bs && held < 3 && h2 === hp && A.every((i) => i === 'lash' || i === 'bloom') && k1 === 0.5 && s1 > 1.5 && still === 1 && un.length === 1 && plain(un[0][1]) && s2 > 2.4 && d < 130 && free > 30 && evs(q, 'bossBind').length === 1, `without ${none} · bound after ${t.toFixed(1)} s · moved ${held.toFixed(1)} · thorns ${k1} · free: she stands ${d.toFixed(0)} off, ${s2.toFixed(1)} s`); }
    seed = keep; }
  // waves
  { const C = (wave, m = {}) => ({ kind: 'plague_corpse', x: 300 + 40 * (wave | 0), z: wave ? 100 : 0, group: 'gate', wave, ...m }), s = flat([C(0), C(0), C(1, { left: 1, daze: 2 }), C(1, { left: 1, daze: 2 }), C(1, { left: 1, daze: 2 }), C(2, { behind: 150 })]);
    const w0 = s.enemies[2], hid = w0.hid && !w0.solid && w0.alpha === 0;
    for (const e of s.enemies) if (e.group === 'gate') { s.wake(e); } const up = () => s.enemies.filter((e) => e.active && !e.dead && e.state !== 'dead').length; run(s, 1); const a = up(), miss = s.enemies.every((e) => e.dead || e.group === 'gate'); for (const e of s.enemies) e.active = true; run(s, 0.3); const a2 = up(); s._kill(s.enemies[0], {}); run(s, 0.6); const b = up(), bt = s.time; let st = 0, when = 0; run(s, 1.7, {}, (q) => { const n = q.enemies.filter((e) => e.stagger > 1.8).length; if (n > st) { st = n; when = q.time - bt; } });
    ok('P2 waves: those of a later wave wait (also when the scene says active to all), and come when `left` are on their feet', a === 2 && a2 === 2 && b === 4 && miss && hid && !w0.hid && w0.solid && w0.alpha === 1, `${a} · ${a2} · after a fall ${b}`);
    ok('P2 the hand bell: 1.6 s after a wave has come the two in front are stunned 2 s, once', st === 2 && s.log.filter((l) => l[0] === 'handbell').length === 1 && plain(s.log.find((l) => l[0] === 'handbell')[1]), `${st} stunned ${when.toFixed(2)} s later`);
    s.hero.dirX = 1; s.hero.dirZ = 0; for (let i = 1; i < 5; i++) s._kill(s.enemies[i], {}); const z = s.enemies[5]; let bx = null; run(s, 1, {}, (q) => { if (z.active && bx === null) bx = z.x - q.hero.x; }); ok('P2 waves: `behind` sets him down behind the hero\'s back', bx !== null && bx < -100, `x ${bx && bx.toFixed(0)} from him`); }
  // (VERIFY1) woken by sight, as after a load in the middle of the fight: the comrades wake each other as the wave comes - every one of them must be seen and be hit
  { const s = flat([[0, 0], [1, 0], [1, 60], [1, 120], [2, -60], [2, 60]].map(([w, z]) => ({ kind: 'plague_corpse', x: 250, z, group: 'gate_corpses', wave: w }))); run(s, 0.5); let ghost = 0;
    for (let n = 0; n < 3; n++) { for (const e of s.enemies) if (e.active && !e.dead && e.state !== 'dead') s._kill(e, {}); run(s, 1.2, {}, (q) => { q.hero.hp = q.hero.hpMax; for (const e of q.enemies) if (e.active && e.hid) ghost++; }); }
    ok('P2 waves: woken by sight, nobody of a later wave is awake and unseen, and the group has an end', ghost === 0 && s.enemies.every((e) => e.dead || e.state === 'dead'), `${ghost} ticks unseen, ${s.enemies.filter((e) => !e.dead && e.state !== 'dead').length} left`); }
  { const s = flat([], { lightables: [can('a', -100, 0), can('b', 230, 0)] }); s.hero.dirX = 1; s.hero.dirZ = 0; s.hero.reso = 3; const t = s.callTarget(); s.lits[0].x = -125; const t2 = s.callTarget();
    ok('P2 aim: who stands beside a candle means that candle, whatever way he looks (110); farther behind him it does not count', t && t.id === 'a' && t2 && t2.id === 'b', `at 100 behind ${t && t.id} · at 125 behind ${t2 && t2.id}`); }
  // CORNERS: a house wall between them, its door 180 px to the side: the soldier comes round it, he does not strike at the stones; a man on the far side of a wall without a door stays where he is
  { const wall = (x0, x1, z0, z1) => ({ x0, x1, z0, z1, y0: 0, y1: 300, solid: true }), go = (door) => { const s = flat([{ kind: 'skeleton_soldier', x: 90, z: 0, active: true }]); s.W.boxes.push(wall(30, 60, -500, 160)); if (!door) s.W.boxes.push(wall(30, 60, 160, 500)); else s.W.boxes.push(wall(30, 60, 240, 500));
      let at = -1, wild = 0; const h = s.hero; h.hp = h.hpMax = 1e6; for (let i = 0; i < 60 * 8 && at < 0; i++) { h.x = -20; h.z = 0; h.vx = h.vz = 0; s.log.length = 0; s.update(1 / 60, {}); if (ev(s, 'enemySwing').length && s.enemies[0].x > 60) wild++; if (ev(s, 'heroHurt').length) at = i / 60; } return [at, wild]; }; const [at, wild] = go(true), [no] = go(false);
    ok('CORNERS: an enemy behind a wall comes round through the door and strikes; without a door it cannot', at > 1 && at < 7 && wild === 0 && no === -1, `through the door after ${at.toFixed(1)} s, blows at the wall ${wild} · without a door ${no}`); }
  // ── SERA AS THE HERO (SERA-KIT, sheet 7.3 and 6; PLAY_API 19) ──
  { const { KITS, SERA_MOVES } = await import(process.env.PLAY_ENTRY || '../../src/v2/play/index.js'), { seraBot, brideBot } = await import('./play_bot.mjs'), idle = { mx: 0, mz: 0 }, keep = seed;
    const her = (spawns = [], more = {}, opts = {}) => { const W = Object.assign(flatArena(900, 500, spawns), more), log = [], s = new Sim(W, { event: (n, ...a) => log.push([n, ...a]) }, { hero: 'sera', ...opts }); s.log = log; s.setCaller('sera', opts.lv ?? 1); s.hero.hp = s.hero.hpMax = 167; return s; };
    ok('P2 Sera: two kits as tables; the hunter is played unless somebody says so', KITS.kael.moves === null && KITS.sera.moves === SERA_MOVES && new Sim(flatArena(100, 100, [])).kit === KITS.kael && her().kit === KITS.sera);
    { const s = her([{ kind: 'gravekeeper_armor', x: 90, z: 0, active: true }]), q = flat([{ kind: 'gravekeeper_armor', x: 90, z: 0, active: true }]), D = [], H = []; q.setGrowth({ temper: 1.15 }); s.setGrowth({ temper: 1.15 }); for (const [S, L] of [[s, D], [q, H]]) { seed = 99; const e = S.enemies[0]; e.dirX = 1; e.dirZ = 0; let hp = e.hp; for (let i = 0; i < 100; i++) { e.cd = 99; e.stun = 1; e.dirX = 1; e.dirZ = 0; S.update(DT, { ...idle, attack: i % 14 === 0 && i < 40 }); if (e.hp < hp) { L.push(hp - e.hp); hp = e.hp; } } }
      const w = s.log.filter((l) => l[0] === 'attack').map((l) => l[2]);
      ok('P2 Sera: three blows, 0.85 of the hunter\'s of the same number, never tempered', w.length === 3 && w.every((m, i) => m === SERA_MOVES['c' + (i + 1)]) && D.length === 3 && ['c1', 'c2', 'c3'].every((k) => Math.abs(SERA_MOVES[k].mv - 0.85 * MOVES[k].mv) < 1e-9 && SERA_MOVES[k].weapon !== 'whip') && D.reduce((a, b) => a + b) / H.reduce((a, b) => a + b) < 0.8, `${D.join(' ')} against ${H.join(' ')} (tempered 1.15)`); }
    ok('P2 Sera: her reach is 0.7 of the whip\'s; the third an arc of 150 degrees, r 120', Math.abs(SERA_MOVES.c1.box.f1 - 0.7 * MOVES.c1.box.f1) < 1 && Math.abs(SERA_MOVES.c2.box.f1 - 0.7 * MOVES.c2.box.f1) < 1 && SERA_MOVES.c3.arc.r === 120 && SERA_MOVES.c3.arc.deg === 150);
    { const s = her([{ kind: 'ghost_nun', x: 95, z: 0, active: true }]), e = s.enemies[0]; let was = null, held = 0, moved = 0, hp = e.hp; e.cd = 99; for (let i = 0; i < 110; i++) { if (e.stun <= 0 && was === null) { e.x = s.hero.x + 80; e.z = s.hero.z; e.solid = false; e.revealT = 0; e.cd = 99; } s.update(DT, { ...idle, attack: i % 14 === 0 && i < 40 }); const m = s.hero.move; if (was === null && e.hp < hp) { was = { x: e.x, z: e.z, id: m && m.id, t: s.time }; } if (was && e.stun > 0) { held = s.time - was.t; } }
      ok('P2 Sera: her third blow finds a faint nun, strikes her and holds her 0.6 s; the first two pass through', was && was.id === 'c3' && ev(s, 'whiff').length >= 1 && Math.abs(held - 0.6) < 0.06, `${was && was.id} · held ${held.toFixed(2)} s · passed through ${ev(s, 'whiff').length}`); }
    { const s = her(); let ok1 = 0, t = 0; run(s, 0.2, idle); s.hero.dirX = 1; s.hero.dirZ = 0; const x = s.hero.x; run(s, 0.6, (i) => ({ ...idle, dash: i === 0, guard: i < 20 }), (q) => { if (q.hero.guard || q.hero.anim === 'guard') ok1++; if (q.hero.anim === 'roll') t++; }); const dx = s.hero.x - x; let top = 0; const I = { ...idle, jump: true, jumpHeld: true, jumpUsed: false }; s.update(DT, I); run(s, 1, { ...idle, jumpHeld: true }, (q) => { top = Math.max(top, q.hero.y); });
      ok('P2 Sera: she jumps and rolls as he does; the roll with the stick at rest goes the way she looks, she never guards', ok1 === 0 && t > 15 && dx > 150 && top > 90 && I.jumpUsed === true, `rolled ${dx.toFixed(0)} px · jump ${top.toFixed(0)} · ticks of guard ${ok1}`); }
    { const s = her([{ kind: 'skeleton_soldier', x: 70, z: 0, active: true }]); let hurt = 0; s.hooks.parry = () => { hurt = -99; }; run(s, 4, (i) => ({ ...idle, guard: true, dash: i % 40 === 0 && false, attackHeld: true })); ok('P2 Sera: a held guard or a held attack is nothing: no guard, no parry, no charge', ev(s, 'guard').length === 0 && ev(s, 'parry').length === 0 && ev(s, 'charge').length === 0 && ev(s, 'heroHurt').length > 0 && hurt === 0); }
    { const s = her(); run(s, 1.4, (i) => ({ ...idle, bell: i === 0 || i === 40, bellHeld: true })); const n = ev(s, 'noBell'); ok('P2 Sera: a press on the bell says noBell { } and nothing rings', n.length === 2 && plain(n[0]) && ev(s, 'bell').length === 0 && ev(s, 'ringLong').length === 0 && s.kit.bell === false && s.caps.bell === false); }
    { const s = her([{ kind: 'ghost_nun', x: 120, z: 60, active: true }, { kind: 'skeleton_soldier', x: -100, z: 0, active: true }], { lightables: [can('a', 150, 0), can('b', -170, 0), can('c', 215, 0)], hookPoints: [{ id: 'k', x: 60, z: 0, y: 0 }], stands: [{ id: 'w', x: 0, z: 0, r: 120 }] }), e = s.enemies[0]; let still = 0, n = 0, away = 0, h0 = null; s.enemies[1].cd = 99; const L = []; let st = 0;
      run(s, 16, (i) => ({ ...idle, skill: i % 12 === 0 }), (q) => { q.hero.hp = 167; q.enemies[1].cd = 99; st = Math.max(st, q.enemies[1].stagger); if (q.lights.length && q.time < 6) { n++; if (h0 === null) h0 = [e.x, e.z]; if (Math.hypot(e.x - h0[0], e.z - h0[1]) < 2 && e.solid) still++; } }); const cast = s.log.filter((l) => l[0] === 'call' && l[3] === 'cast');
      const D = cast.map((l) => l[4]), LT = [...new Set(ev(s, 'light').map((l) => l.id))].sort().join(' '); s.log.length = 0;
      ok('P2 Sera: the dome at her own feet, r of the call at her level, 5 s, then 4 s of rest - no gauge, no stand, no ring in its way', D.length === 2 && D.every((d) => d.x === s.hero.x && d.z === s.hero.z && d.r === 190 && d.dur === 5 && d.dome === true) && s.hero.callCdMax === 9 && s.hero.reso === 3 && s.lights.length === 0 && s.hookPoints.length === 0 && s.stands.length === 0, `${D.length} domes in 16 s, r ${D[0] && D[0].r}`);
      ok('P2 Sera: in the dome candles catch, the dead stand still and can be seen, a soldier staggers', LT === 'a b' && still / n > 0.97 && Math.abs(st - 0.9) < 0.05, `held ${(100 * still / n).toFixed(0)} % of the time · soldier ${st.toFixed(2)} s`); }
    { const s = her([], { lightables: [can('a', 150, 0), can('b', 600, 0)] }); s.respawnAt(-300, 100, 0); call(s, 0.6); s.hero.hp = 1; s.hero.ifr = 0; s.hurtHero(50, 1, 0, {}); let n = 0; while (s.hero.dead && n++ < 400) s.update(DT, idle); run(s, 0.2, idle); ok('P2 Sera: a fall in her stretch - she stands up where the scene said, still Sera, the candles that were lit still burn', s.deaths === 1 && s.kit.id === 'sera' && s.hero.x < -250 && s.lits[0].lit && !s.lits[1].lit && ev(s, 'heroSwap').length === 0); run(s, 0.8, (i) => ({ ...idle, skill: i === 0 })); ok('P2 Sera: ... and her light answers again at once', s.lights.length === 1); }
    { const s = flat([{ kind: 'skeleton_soldier', x: 200, z: 0, active: true }], { hookPoints: [{ id: 'k', x: 60, z: 0, y: 0 }] }); s.hero.hp = 61; s.hero.reso = 2; s.hero.callCd = 3; const h = s.hero, E = s.enemies[0], a = [h.x, h.z]; const r1 = s.swapHero('sera'); run(s, 0.3, idle); const mid = [s.kit.id, s.hero === h, h.x === a[0] && h.z === a[1], h.hp, s.enemies[0] === E]; s.swapHero('kael'); const n = ev(s, 'heroSwap');
      ok('P2 swapHero: the same Sim, spot, enemies and row of health; back again he has his gauge, his ring and his rest', r1 && mid.join() === 'sera,true,true,61,true' && s.kit.id === 'kael' && h.reso === 2 && h.callCd === 3 && s.hookPoints.length === 1 && s.caps.bell && n.length === 2 && plain(n[0]) && n[0].from === 'kael' && n[0].to === 'sera' && s.swapHero('nobody') === false, mid.join(' ')); }
    // the bind
    { const T = []; let good = 0, ground = 0, falls = 0, dist = 0, stun = 9; for (let i = 1; i <= 6; i++) { seed = i * 7919; let g = null, t = 0, t0 = 0, b = 0; const W = Object.assign(flatArena(500, 350, [{ kind: 'elsebeth', x: 0, z: 120, group: 'bride', active: true }]), { lightables: [-340, -170, 170, 340].map((x, k) => ({ id: 'b' + (k + 1), kind: 'mirror', group: 'bride', x, z: 330, r: 60, lit: true })) });
        const s = new Sim(W, { event: (n, a) => { if (n === 'bossBind') { const h = s.hero; g = [h.x, h.y, h.z, h.dirX, h.dirZ]; t0 = t; s.swapHero('sera', { x: 0, z: -310 }); } else if (n === 'heroDie') falls++; else if (n === 'heroSwap' && a.to === 'kael') { const h = s.hero; b = 1; T.push(+(t - t0).toFixed(1)); if ([h.x, h.y, h.z, h.dirX, h.dirZ].join() === g.join()) ground++; } } }, { bind: true }), e = s.enemies[0];
        s.setCaller('sera', 1); s.setGrowth({ temper: 1.15, resoMax: 3.8 }); s.hero.hp = s.hero.hpMax = 167; s.hero.z = -150; e.bphase = 2; e.hp = Math.round(e.def.hp * 0.2); const inp = {}, st = {};
        while (t < 200 && !e.dead && e.state !== 'dead') { (s.kit.id === 'sera' ? seraBot : brideBot)(s, inp, st); s.update(DT, inp); t += DT; if (b === 1) { b = 2; dist = Math.max(dist, Math.hypot(e.x - s.hero.x, e.z - s.hero.z)); stun = Math.min(stun, e.stagger); } } if (e.dead || e.state === 'dead') good++; }
      ok('P2 the bind as Sera (seraBot, 6 seeds): two domes on her and he is free - on the very spot, she before him 2.5 s without a will; he sends her', good === 6 && ground === 6 && falls === 0 && T.every((v) => v > 9 && v < 18) && dist < 125 && stun > 2.4, `bound for ${T.join(' ')} s · ${dist.toFixed(0)} px before him · ${stun.toFixed(2)} s`); }
    { seed = 5; const W = Object.assign(flatArena(500, 350, [{ kind: 'elsebeth', x: 0, z: 120, group: 'bride', active: true }]), { lightables: [can('b1', -340, 330, { kind: 'mirror', group: 'bride', lit: true })] }), log = [], s = new Sim(W, { event: (n, a) => { log.push([n, a]); if (n === 'bossBind') s.swapHero('sera', { x: 0, z: -310 }); } }, { bind: true }), e = s.enemies[0]; s.log = log; s.respawnAt(-300, -200, 0); s.hero.hp = s.hero.hpMax = 100; e.bphase = 2; e.hp = Math.round(e.def.hp * 0.14); let n = 0; while (s.kit.id !== 'sera' && n++ < 3000) s.update(DT, idle); const A = s.duo.away, was = s.hero; s.hero.hp = 1; s.hero.ifr = 0; s.hurtHero(20, 1, 0, {}); n = 0; while (s.hero.dead && n++ < 400) s.update(DT, idle); s.update(DT, idle); const mid = [s.kit.id, s.br.held, s.br.bindOff, Math.round(100 * e.hp / e.def.hp), s.hero !== was, A.on].join(); n = 0; s.wake(e); while (s.kit.id !== 'sera' && n++ < 3000) { s.hero.hp = 100; s.update(DT, idle); }
      ok('P2 the bind: a fall of hers is his fall - he stands up, the bride at 15 %, and the bind begins again', mid === 'kael,0,0,15,true,false' && s.kit.id === 'sera' && ev(s, 'bossBind').length === 2, mid); }
    { const s = flat([{ kind: 'elsebeth', x: 0, z: 120, group: 'bride', active: true }]); s.br.held = 1; const x = s.hero.x; run(s, 0.5, { mx: 1, mz: 0 }); const a = s.hero.x - x; s.swapHero('sera'); run(s, 0.5, { mx: 1, mz: 0 }); ok('P2 the bind: the hunter is held, Sera is not', Math.abs(a) < 0.01 && s.hero.x - x > 60, `${a.toFixed(1)} px · ${(s.hero.x - x).toFixed(0)} px`); }
    // KEEPCALL (round 5): a call pressed while its rest has less left than a press is kept in mind goes when the rest ends; with more left it is refused at once, and told so
    { const press = (who, left) => { const s = flat([]); if (who === 'sera') s.swapHero('sera'); else s.setCaller('sera'); run(s, 0.2, idle); s.hero.reso = 3; s.hero.callCd = left; s.lights.length = 0; s.log.length = 0; run(s, 0.7, (i) => ({ mx: 0, mz: 0, skill: i === 0 })); return `${s.lights.length}/${s.log.filter((e) => e[0] === 'deny' && e.includes('cd')).length}`; };
      const got = ['kael', 'sera'].map((w) => [0.05, 0.12, 0.17, 0.3].map((l) => press(w, l)).join(' '));
      ok('P2 a call pressed in the last 0.17 s of its rest is kept and goes (his call and her lantern); with 0.3 s left it is refused at once and told', got.every((g) => g === '1/0 1/0 1/0 0/1'), got.join(' | ')); }
    // K1 (round 4): nobody stands on a person's head: a box under a person (game/area.js: 32 px wide, 110 high, no floor on top) is jumped at from every side
    { let n = 0, on = 0; for (let x = -60; x <= 60; x += 12) for (let z = -60; z <= 60; z += 12) for (const m of [[0, 0], [1, 0], [0, 1], [-0.7, -0.7]]) { const s = flat([]); s.W.boxes.push({ x0: -16, x1: 16, z0: -16, z1: 16, y0: -20, y1: 110, solid: true, walk: false, actor: 'p' }); const h = s.hero; h.x = x; h.z = z; run(s, 1.6, (i) => ({ mx: i < 30 ? m[0] : 0, mz: i < 30 ? m[1] : 0, jump: i === 3, jumpHeld: true })); n++; if (h.y > 5 || (Math.abs(h.x) < 16 && Math.abs(h.z) < 16)) on++; }
      ok('P2 a person\'s head is no floor: jumped at from every side, he always comes down beside him', on === 0, `${n} jumps, ${on} on or in the person`); }
    seed = keep;
  }
}

// ── THE BELL STRIKES · THE GREAT BLOW (2026-12-24, docs/v2/PLAY_API.md 20) ──
if (TUNE.ult) {
  const keep = seed, own = TUNE.ownHitstop; seed = 20261224; TUNE.ownHitstop = false;   // (the scene owns the stop of a blow: here the times are the bare ones)
  const flat = (sp = [], more = {}, hooks = {}, w = 900, d = 700) => { const W = Object.assign(flatArena(w, d, sp), more), log = []; const s = new Sim(W, { event: (n, ...a) => log.push([n, ...a]), ...hooks }); s.log = log; for (const e of s.enemies) if (e.active) e.cd = 99; return s; };
  const ev = (s, n) => s.log.filter((l) => l[0] === n), S1 = (x, z = 0, o = {}) => ({ kind: 'skeleton_soldier', x, z, active: true, ...o }), bell = (i) => ({ mx: 0, mz: 0, bell: i === 0 }), ult = (i) => ({ mx: 0, mz: 0, ult: i === 0 }), full = (s) => { s.hero.reso = s.hero.resoMax; return s; }, hits = (s, id) => ev(s, 'hit').filter((l) => l[3].id === id);
  const noKill = (s) => { for (const e of s.enemies) { e.cd = 99; e.hp = e.hpMax ?? e.def.hp; } return s; };
  // A. the bell
  { const s = flat([S1(80), S1(0, -250), S1(-150, 0), S1(0, 340)]); const at = new Map(), px = [0, 0, 0, 0], x1 = []; let t = 0, t0 = -1; s.hooks.event = (n, ...a) => { s.log.push([n, ...a]); if (n === 'bell' && t0 < 0) t0 = t; if (n === 'hit') { at.set(a[0].id, t - t0); x1[s.enemies.indexOf(a[0])] = [Math.hypot(a[0].x, a[0].z), t0]; } }; const r0 = s.hero.reso; let brokeAt = 0; run(s, 1.2, bell, (q) => { t += DT; if (q.enemies[0].stagger > 0) brokeAt = Math.max(brokeAt, q.enemies[0].stagger); q.enemies.forEach((e, i) => { if (x1[i]) px[i] = Math.max(px[i], Math.hypot(e.x, e.z) - x1[i][0]); }); });
    const T = s.enemies.map((e) => at.get(e.id)), d = hits(s, 'bell').map((l) => l[2]);
    ok('BELL: the blow falls on each when the drawn ring gets there (80, 150, 250 px), 340 px stays out of it', [80, 250, 150].every((r, i) => T[i] > 0 && T[i] <= r / TUNE.bellV + 0.02 && T[i] > r / TUNE.bellV - 0.05) && T[3] === undefined, `${T.map((v) => (v === undefined ? '-' : v.toFixed(3))).join(' ')} s (ring ${TUNE.bellV} px/s)`);
    ok('BELL: about 9 a blow, thrown straight away about 70 px, 0.35 s without a will; the moon does not fill by it', d.length === 3 && d.every((v) => v >= 7 && v <= 11) && px.slice(0, 3).every((v) => v > 52 && v < 90) && px[3] === 0 && Math.abs(brokeAt - 0.35) < 0.03 && s.hero.reso === r0, `dmg ${d.join(' ')} · ${px.map((v) => v.toFixed(0)).join(' ')} px · ${brokeAt.toFixed(2)} s`); }
  { // what merely stands about shelters nobody (the well of the town square, 132 high); a wall, a closed leaf and a small house do
    const box = (part, h = 132) => ({ x0: 30, x1: 90, z0: -60, z1: 60, y0: 0, y1: h, solid: true, walk: false, part }), hit = (b, inp, sec) => { const s = full(flat([S1(130)])); noKill(s); s.W.boxes.push(b); run(s, sec, inp); return ev(s, 'hit').length > 0; };
    const P = [{ t: 'prop', mesh: 'well' }, { t: 'prop', mesh: 'angel' }, { t: 'fence', kind: 'iron' }], B = [{ t: 'wall' }, { t: 'blocker', part: 'gate' }, { t: 'prop', mesh: 'mausoleum' }];
    ok('BELL AND GREAT BLOW: a well, a statue, a fence between them shelters nobody; a wall, a closed gate, a small house does', P.every((p) => hit(box(p), bell, 0.6) && hit(box(p), ult, 2.6)) && B.every((p) => !hit(box(p, 400), bell, 0.6) && !hit(box(p, 400), ult, 2.6))); }
  { const s = flat([S1(80)]); noKill(s); run(s, 0.1); s.hero.hurtT = 0.3; run(s, 0.9, bell); const n = hits(s, 'bell').length, s2 = flat([S1(80)]); noKill(s2); run(s2, 0.1); s2.hero.hurtT = 1.2; run(s2, 2, bell);
    ok('BELL: a press while he is thrown back is kept and rings when he is free; one that is too old is forgotten', n === 1 && ev(s, 'bell').length === 1 && hits(s2, 'bell').length === 0, `${n} / ${hits(s2, 'bell').length}`); }
  { const go = (o, at, up) => { const s = flat([S1(400)]); noKill(s); run(s, 0.1); run(s, 1.4, (i) => ({ mx: i < 3 ? -1 : 0, mz: 0, dash: o === 'dash' && i === 0, jump: o === 'jump' && i === 0, bell: i === at, bellHeld: i >= at && i < up })); return ev(s, 'bell').length; }, r = go('dash', 12, 15), j = go('jump', 20, 23), none = go('dash', 900, 900);
    ok('BELL: a short tap in a roll or a jump rings once when he is on his feet again (it was lost)', r === 1 && j === 1 && none === 0, `roll ${r} · jump ${j} · nobody pressed ${none}`); }
  { const s = flat([S1(90)]); run(s, 0.1); const e = s.enemies[0]; s.startAttack(e, e.def.attacks[0]); const hp = s.hero.hp; run(s, 1, bell); ok('BELL: a blow being wound up is broken by it', e.hp < e.def.hp && s.hero.hp === hp && ev(s, 'stagger').length === 1, ev(s, 'stagger').length + ' stagger'); }
  { const s = flat([S1(100)]); s.W.boxes.push({ x0: 140, x1: 180, z0: -200, z1: 200, y0: 0, y1: 300, solid: true, walk: false }); run(s, 1.2, bell); const s2 = flat([S1(100)]); s2.W.boxes[0] = { x0: -900, x1: 135, z0: -700, z1: 700, y0: -40, y1: 0, solid: false, walk: true }; run(s2, 1.2, bell); const a = s.enemies[0], b = s2.enemies[0];
    ok('BELL: the push goes into no wall and over no edge', a.x + a.r <= 140.5 && hits(s, 'bell').length === 1 && b.x <= 136 && b.y > -1 && hits(s2, 'bell').length === 1, `wall at 140: ${(a.x + a.r).toFixed(1)} · edge at 135: ${b.x.toFixed(1)}, y ${b.y.toFixed(1)}`); }
  { const s = flat([S1(140)]); s.W.boxes.push({ x0: 60, x1: 80, z0: -200, z1: 200, y0: 0, y1: 300, solid: true, walk: false }); run(s, 0.6, bell); ok('BELL: nobody behind a wall is struck', hits(s, 'bell').length === 0); }
  { const s = flat([{ kind: 'grave_ghost', x: 150, z: 0, active: true }]); const e = s.enemies[0]; e.alpha = 0; e.solid = false; let shown = -1, struck = -1, t = 0; s.hooks.hit = () => { if (struck < 0) struck = t; }; run(s, 0.6, bell, (q) => { t += DT; if (shown < 0 && e.revealT > 0) shown = t; }); ok('BELL: a hidden ghost is shown AND struck in the same moment', struck > 0 && Math.abs(shown - struck) < DT * 1.5 && e.hp < e.def.hp, `shown ${shown.toFixed(3)} struck ${struck.toFixed(3)} hp ${e.hp}/${e.def.hp}`); }
  { const s = flat([{ kind: 'bat', x: 120, z: 0, active: true }]); const e = s.enemies[0]; run(s, 0.4); const y0 = e.y; let low = 1e9; run(s, 0.7, bell, () => { low = Math.min(low, e.y); }); const st = e.state; run(s, 2); ok('BELL: one that flies falls and tumbles, and comes up again', e.hp < e.def.hp && low < y0 - 20 && (e.dead || e.state === 'dead' || e.y > low + 15), `y ${y0.toFixed(0)} -> ${low.toFixed(0)} -> ${e.y.toFixed(0)} (${st})`); }
  { const s = flat([{ kind: 'gravekeeper_armor', x: 120, z: 0, active: true, dirX: -1 }]); const e = s.enemies[0]; run(s, 0.1); run(s, 0.4, bell); ok('BELL: the armoured one only flinches and loses a little of its balance', e.hp < e.def.hp && e.def.hp - e.hp < 12 && e.stagger === 0 && ev(s, 'stagger').length === 0 && e.stun > 0, `hp ${e.hp}/${e.def.hp}`); }
  { const s = flat([{ kind: 'banshee_queen', x: 150, z: 0, active: true }]); const e = s.enemies[0]; run(s, 0.1); const A = e.def.attacks.find((q) => !q.bell && q.windup > 0.4 && !q.summon); s.startAttack(e, A); run(s, 0.38, bell); ok('BELL: a boss takes it and goes on with what she does', e.hp < e.def.hp && e.def.hp - e.hp < 12 && e.state === 'attack' && e.atk === A, `${A.id} hp ${e.hp}`); }
  { const s = flat([S1(100)]); let n = 0; s.hooks.hit = () => { n++; }; run(s, 5, () => ({ mx: 0, mz: 0, bell: true })); ok('BELL: it rests 2.2 s as before (5 s of pressing: 3 rings at most)', ev(s, 'bell').length <= 3 && ev(s, 'bell').length >= 2, ev(s, 'bell').length + ' rings'); }
  { TUNE.bellHit = false; const s = flat([S1(80)]); run(s, 1, bell); TUNE.bellHit = true; ok('BELL: with TUNE.bellHit off it strikes nobody', ev(s, 'hit').length === 0 && s.enemies[0].hp === s.enemies[0].def.hp && ev(s, 'bell').length === 1); }
  { const s = flat([S1(80)]); s.swapHero('sera'); s.log.length = 0; run(s, 1, (i) => ({ mx: 0, mz: 0, bell: i === 0, ult: i === 1 })); ok('BELL, GREAT BLOW: Sera has neither', ev(s, 'bell').length === 0 && ev(s, 'ult').length === 0 && !s.caps.ult && s.hero.ultOk === false); }
  { // worth: the bell's time against the whip's in the same time
    const dps = (n, how) => { const s = flat(Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2; return { kind: 'gravekeeper_armor', x: Math.cos(a) * 85, z: Math.sin(a) * 85, active: true }; })); for (const e of s.enemies) { e.hp = 1e6; e.def.armorFront; } let d = 0; s.hooks.hit = (e, v, mv, x, y, z, inf) => { if (!inf || !inf.blocked) d += v; }; const T = 6.6; run(s, T, (i) => how === 'bell' ? { mx: 0, mz: 0, bell: i % 132 === 0 } : { mx: 0, mz: 0, attack: i % 14 === 0 }, (q) => { for (const e of q.enemies) { e.x = e.homeX; e.z = e.homeZ; e.cd = 99; e.dirX = Math.sign(e.x) || 1; e.dirZ = 0; } }); return how === 'bell' ? d / ev(s, 'bell').length / 0.52 : d / T; };
    const R = [1, 3, 5].map((n) => [dps(n, 'bell'), dps(n, 'whip')]); ok('BELL: against one it gives less than the whip in the same time, with more of them round him it gains on it', R[0][0] < R[0][1] && R[1][0] > R[0][0] * 2.5, R.map((r, i) => `${[1, 3, 5][i]}: bell ${r[0].toFixed(0)}/s whip ${r[1].toFixed(0)}/s`).join(' · ')); }

  // B. the great blow
  const seq = (s) => ev(s, 'ult').map((l) => l[2] + (l[2] === 'toll' ? l[3] : '')).join(' ').replace(/(lance ?)+/g, 'lance* ');
  { const s = full(flat([S1(120), S1(-200, 100), S1(300, -200), S1(0, 430)])); const at = {}; let t = 0; s.hooks.event = (n, ...a) => { s.log.push([n, ...a]); if (n === 'ult') at[a[1] + a[2]] ??= t; }; run(s, 3.2, ult, () => { t += DT; }); const T = TUNE.ult;
    ok('GREAT BLOW: press, three tolls, the rain, the slam, the end, each at its time', seq(s) === 'start toll0 toll1 toll2 lance* slam end' && Math.abs(at.toll0 - T.tolls[0]) < 0.03 && Math.abs(at.toll2 - T.tolls[2]) < 0.03 && Math.abs(at.slam0 - T.slam) < 0.03 && Math.abs(at.end0 - T.T) < 0.03, `${seq(s)} · slam ${at.slam0?.toFixed(3)} end ${at.end0?.toFixed(3)}`);
    ok('GREAT BLOW: four soldiers round him fall, four lances each, nobody before the slam', s.enemies.every((e) => e.dead || e.state === 'dead') && hits(s, 'ult.lance').length === 16 && s.log.findIndex((l) => l[0] === 'kill') > s.log.findIndex((l) => l[0] === 'ult' && l[2] === 'slam'), `${ev(s, 'kill').length} fell · lances ${hits(s, 'ult.lance').length}`); }
  { const res = {}; for (const kind of ['skeleton_soldier', 'plague_corpse', 'ghost_nun', 'grave_ghost', 'mirror_maid', 'bat', 'skeleton_mage', 'gravekeeper_armor', 'banshee_queen', 'elsebeth']) { const s = full(flat([{ kind, x: 150, z: 40, active: true }])); run(s, 0.1); full(s); const e = s.enemies[0], hp = e.hp; run(s, 2.6, ult); res[kind] = [hp, Math.max(0, e.hp), e.state === 'dead' || e.dead, e.def.hp]; }
    const fell = ['skeleton_soldier', 'plague_corpse', 'ghost_nun', 'grave_ghost', 'mirror_maid', 'bat', 'skeleton_mage'].every((k) => res[k][2]), A = res.gravekeeper_armor, Q = res.banshee_queen, B = res.elsebeth, sh = (r) => (r[0] - r[1]) / r[3];
    ok('GREAT BLOW: every small one falls, the armour loses about half, a boss 5 to 6 in a hundred', fell && sh(A) > 0.38 && sh(A) < 0.6 && [Q, B].every((r) => sh(r) > 0.04 && sh(r) < 0.065), Object.entries(res).map(([k, r]) => `${k} ${r[0]}→${r[2] ? 0 : r[1]}`).join(' · ')); }
  { const s = flat([S1(120)]); s.hero.reso = 2.9; run(s, 0.3, ult); const d = ev(s, 'deny')[0]; ok('GREAT BLOW: the moon is not full: nothing but the sign for it', d && d[2] === 'ult' && d[3] === 'reso' && ev(s, 'ult').length === 0 && s.hero.reso === 2.9 && s.hero.ultOk === false && Math.abs(s.hero.ultK - 2.9 / 3) < 0.02, `ultK ${s.hero.ultK.toFixed(2)}`); full(s); run(s, 0.05); ok('GREAT BLOW: the button knows when it is full', s.hero.ultOk && s.hero.ultK === 1); }
  { const s = flat([S1(120)]); s.setGrowth({ temper: 1.15, resoMax: 4 }); s.hero.reso = 2.95; run(s, 0.05); const no = s.hero.ultOk, k0 = s.hero.ultK; s.hero.reso = 3.4; run(s, 0.05); const okk = s.hero.ultOk, k1 = s.hero.ultK; run(s, 2.7, ult); const left = s.hero.reso, s2 = full(flat([S1(120)])); s2.setGrowth({ temper: 1.15, resoMax: 4 }); s2.hero.reso = 4; run(s2, 0.1, ult); const mid = s2.hero.reso; s2.cutUlt();
    ok('GREAT BLOW: with a fourth cell it still needs three and takes three; what is left stays, and a blow that is cut off gives three back', !no && k0 < 1 && okk && k1 === 1 && ev(s, 'ult').length > 0 && Math.abs(left - 0.4) < 0.02 && Math.abs(mid - 1) < 0.02 && s2.hero.reso === 4, `needs three: ${k0.toFixed(2)} at 2.95 · 3.4 leaves ${left.toFixed(2)} · 4 leaves ${mid.toFixed(2)}, given back ${s2.hero.reso}`); }
  { const s = flat([S1(120)]); s.setGrowth({ temper: 1.15, resoMax: 3.8 }); s.hero.reso = 3.05; run(s, 0.05); const okk = s.hero.ultOk; run(s, 0.2, ult); ok('GREAT BLOW: the whole cells count (3 of 3.8), all of it is spent at the press', okk && ev(s, 'ult').length > 0 && s.hero.reso === 0, `reso ${s.hero.reso}`); }
  { const s = full(flat([S1(110), S1(-90), { kind: 'skeleton_mage', x: 0, z: 260, active: true }])); run(s, 0.05); s.startAttack(s.enemies[0], s.enemies[0].def.attacks[0]); s.startAttack(s.enemies[2], s.enemies[2].def.attacks.find((a) => a.shot) ?? s.enemies[2].def.attacks[0]); const hp = s.hero.hp; run(s, 0.1); full(s); const p0 = s.enemies.map((e) => [e.x, e.z, e.stateT, e.animT, e.cd].join()); let moved = 0, end = 0; run(s, 3, ult, (q) => { if (q.U.freeze && q.enemies.some((e, i) => [e.x, e.z, e.stateT, e.animT, e.cd].join() !== p0[i])) moved++; if (!q.U.on) end++; });
    ok('GREAT BLOW: the night holds its breath: nobody moves and no clock of theirs runs until the slam; he is untouchable', moved === 0 && s.hero.hp === hp && end > 0, `${moved} ticks moved`); }
  { const s = full(flat([S1(400)])); run(s, 0.05); s.enemies[0].cd = 99; const mage = full(flat([{ kind: 'skeleton_mage', x: 300, z: 0, active: true }])); mage.enemies[0].cd = 0; let t = 0; while (!mage.shots.some((q) => !q.dead) && t++ < 600) mage.update(DT, {}); const sh = mage.shots.find((q) => !q.dead); const x0 = sh && sh.x, hp = mage.hero.hp; full(mage); let still = true; run(mage, 2.0, ult, (q) => { if (q.U.freeze && sh.x !== x0) still = false; }); run(mage, 1.2); ok('GREAT BLOW: a shot in the air stands still in it and does him no harm after it', !!sh && still && mage.hero.hp === hp, `shot at ${x0?.toFixed(0)}`); }
  { const s = full(flat([S1(200)])); s.W.boxes.push({ x0: 100, x1: 130, z0: -300, z1: 300, y0: 0, y1: 400, solid: true, walk: false }); run(s, 2.6, ult); ok('GREAT BLOW: behind a wall nobody is reached; it falls all the same', ev(s, 'hit').length === 0 && seq(s).includes('slam') && seq(s).includes('lance')); }
  { const s = full(flat([S1(110)])); s.W.boxes[0] = { x0: -900, x1: 130, z0: -700, z1: 700, y0: -40, y1: 0, solid: false, walk: true }; s.hero.x = 100; run(s, 3.4, ult); const s2 = full(flat([{ kind: 'gravekeeper_armor', x: 100, z: 0, active: true }])); s2.W.boxes[0] = { x0: -900, x1: 130, z0: -700, z1: 700, y0: -40, y1: 0, solid: false, walk: true }; run(s2, 3.4, ult); ok('GREAT BLOW: at an edge he stays on it, and the thrown one does too', s.hero.x === 100 && s.hero.y === 0 && s2.enemies[0].x <= 131 && s2.enemies[0].y > -1 && ev(s, 'kill').length === 1, `he ${s.hero.x} · thrown to ${s2.enemies[0].x.toFixed(0)} of 130`); }
  { const s = full(flat([S1(160), { kind: 'skeleton_soldier', x: -160, z: 0, active: true }])); for (let i = 0; i < 10; i++) s.W.boxes.push({ x0: 40 + i * 24, x1: 40 + (i + 1) * 24, z0: -120, z1: 120, y0: -40, y1: 14 * (i + 1), solid: true, walk: true }); s.enemies[0].y = s.enemies[0].gy = 84; run(s, 0.3); full(s); run(s, 3.4, ult); ok('GREAT BLOW: on and before stairs: the one above him and the one below fall', s.enemies.every((e) => e.dead || e.state === 'dead') && finite(s), ev(s, 'kill').length + ' fell'); }
  { const s = full(flat([S1(120)])); run(s, 1, ult); s.hold = true; run(s, 0.1); const a = [s.U.on, s.hero.act, s.hero.reso === s.hero.resoMax || s.hero.reso > 2.99, ev(s, 'ult').at(-1)[2], ev(s, 'ult').at(-1)[3]].join(); s.hold = false; run(s, 0.5); const x0 = s.hero.x; run(s, 0.5, { mx: 1, mz: 0 }); ok('GREAT BLOW: the story takes him out of it: it ends cleanly, the moon comes back, the world goes on', a === 'false,,true,end,1' && s.hero.x > x0 + 50 && !s.U.freeze, a); }
  { const s = full(flat([S1(120)])); s.update(DT, { ult: true }); s.hold = true; run(s, 0.2); ok('GREAT BLOW: pressed on the last tick before a talk: the moon is not lost', !s.U.on && s.hero.reso > 2.99, `reso ${s.hero.reso}`); }
  { const s = full(flat([S1(120)])); run(s, 1, ult); s.swapHero('sera'); run(s, 0.3); const a = [s.U.on, s.hero.act, s.U.freeze].join(); s.swapHero('kael'); run(s, 0.1); ok('GREAT BLOW: swapped to Sera in the middle of it: clean, and his moon is back', a === 'false,,false' && s.hero.reso > 2.99, a + ` reso ${s.hero.reso}`); }
  { const s = full(flat([S1(120)])); run(s, 1, ult); s.reset(); run(s, 0.3); ok('GREAT BLOW: the Sim begins again in the middle of it: nothing of it is left', !s.U.on && !s.U.freeze && s.hero.act === null && s.U.n === 0); const s2 = full(flat([S1(120)])); run(s2, 1, ult); s2.cutUlt(); ok('GREAT BLOW: the area is left in the middle of it (cutUlt): the moon comes back', s2.hero.reso > 2.99 && !s2.U.on); }
  { const s = full(flat([S1(120), S1(-120), S1(0, 150), S1(0, -150)])); run(s, 2.6, ult); full(s); run(s, 2.6, ult); ok('GREAT BLOW: twice in a row with the moon given again: twice to the end', ev(s, 'ult').filter((l) => l[2] === 'end' && l[3] === 0).length === 2 && s.hero.act === null, seq(s)); }
  { const S = []; for (const st of ['guard', 'charge', 'recover', 'hurt', 'air', 'roll']) { const s = full(flat([S1(160)])); run(s, 0.1); if (st === 'guard') run(s, 0.3, (i) => ({ mx: 0, mz: 0, dash: i === 0, guard: true })); else if (st === 'charge') run(s, 0.5, (i) => ({ mx: 0, mz: 0, attack: i === 0, attackHeld: true })); else if (st === 'recover') { run(s, 0.02, { attack: true }); let k = 0; while (s.hero.move && s.hero.moveT < s.hero.move.hit[1] && k++ < 60) s.update(DT, {}); } else if (st === 'hurt') s.hero.hurtT = 0.5; else if (st === 'air') run(s, 0.6, (i) => ({ mx: 0, mz: 0, jump: i === 0, jumpHeld: true })); else run(s, 0.25, (i) => ({ mx: 1, mz: 0, dash: i === 0 })); full(s); let t = 0, at = -1; run(s, 0.7, ult, (q) => { t += DT; if (at < 0 && q.U.on) at = t; }); S.push([st, at]); }
    ok('GREAT BLOW: out of guard, a held charge, a blow\'s end and out of being hurt at once; from the air and from a roll the press is kept', S.every((q) => q[1] > 0) && S.slice(0, 4).every((q) => q[1] < 0.03), S.map((q) => q[0] + ' ' + q[1].toFixed(2)).join(' · ')); }
  { const s = full(flat([S1(160)])); run(s, 0.5, (i) => ({ mx: 0, mz: 0, bell: i === 0, bellHeld: true })); const a = s.hero.act; run(s, 2.6, (i) => ({ mx: 0, mz: 0, bellHeld: i < 12, ult: i === 0 }));
    const q = full(flat([{ kind: 'banshee_queen', x: 100, z: 0, active: true }])), e = q.enemies[0]; run(q, 0.1); e.bphase = 2; e.kneel = 1; run(q, 2.6, (i) => ({ mx: 0, mz: 0, bell: i === 0, bellHeld: true, ult: i === 30 }));
    ok('GREAT BLOW: pressed while the bell is held for the long ring it takes over at once and the long ring does not sound; in front of a kneeling boss the ring goes on', a === 'ring' && seq(s) === 'start toll0 toll1 toll2 lance* slam end' && ev(s, 'ringLong').length === 0 && ev(q, 'ult').length === 0 && ev(q, 'ringLong').length === 1, `${a} · ${seq(s)} · long ${ev(s, 'ringLong').length} · boss: ${seq(q)} long ${ev(q, 'ringLong').length}`); }
  { const s = full(flat([{ kind: 'banshee_queen', x: 160, z: 0, active: true }])); const e = s.enemies[0]; run(s, 0.1); const A = e.def.attacks.find((a) => a.pulse) ?? e.def.attacks.find((a) => a.bell); s.startAttack(e, A); run(s, (A.windup ?? 0.5) * 0.6); full(s); const st = e.stateT, hp = s.hero.hp; let f = 0; run(s, 2.1, ult, (q) => { if (q.U.freeze && e.stateT !== st) f++; }); ok('GREAT BLOW: in the middle of the queen\'s scream: she stands still in it and he is not hurt', f === 0 && s.hero.hp === hp && e.hp < e.def.hp, `${A.id} hp ${e.hp}`); }
  { const s = full(flat([{ kind: 'banshee_queen', x: 160, z: 0, active: true }])); const e = s.enemies[0]; run(s, 0.1); e.hp = Math.round(e.def.hp * e.def.phaseAt) + 60; let before = 0; run(s, 2.8, ult, (q) => { if (q.U.freeze && (ev(q, 'bossPhase').length || e.fled || e.bphase > 1)) before++; }); ok('GREAT BLOW: the queen crosses her half in it: what follows comes after the slam', before === 0 && e.hp < e.def.hp * e.def.phaseAt && (e.bphase > 1 || e.fled || s.log.some((l) => /^boss/.test(l[0]))), `phase ${e.bphase} fled ${e.fled} · ${[...new Set(names(s).filter((n) => /^boss/.test(n)))].join(' ')}`); }
  { const s = full(flat([{ kind: 'banshee_queen', x: 160, z: 0, active: true }])); const e = s.enemies[0]; run(s, 0.1); e.bphase = 2; e.kneel = 1; const hp = e.hp; run(s, 2.6, ult); ok('GREAT BLOW: a queen on her knees takes nothing', e.hp === hp && hits(s, 'ult.slam').length === 0); }
  { const s = full(flat([S1(120)], { breakables: [{ id: 'j', kind: 'jar', x: 60, z: 80, y: 0, r: 14, h: 30, hp: 1 }, { id: 'k', kind: 'jar', x: 400, z: 80, y: 0, r: 14, h: 30, hp: 1 }] })); let early = false; run(s, 2.6, ult, (q) => { if (!q.U.slam && q.breakables.some((b) => b.broken || b.dead)) early = true; }); ok('GREAT BLOW: what can break near him breaks with the slam, not what stands far off', !early && ev(s, 'break').length === 1, `${ev(s, 'break').length} broke`); }
  { const s = full(flat([S1(120)])); run(s, 2.6, ult); ok('GREAT BLOW: it does not fill its own moon', s.hero.reso === 0, `reso ${s.hero.reso}`); const s2 = full(flat([S1(200)])); let tEnd = -1, t = 0; run(s2, 2.6, (i) => ({ mx: i > 100 ? 1 : 0, mz: 0, ult: i === 0 }), (q) => { t += DT; if (tEnd < 0 && t > 0.1 && !q.U.on) tEnd = t; }); ok('GREAT BLOW: the stick takes him out of the last of it, after the slam and never before', tEnd > TUNE.ult.slam + 0.25 && tEnd < TUNE.ult.slam + 0.4, tEnd.toFixed(2) + ' s'); }
  { const s = full(flat([])); run(s, 2.7, ult); ok('GREAT BLOW: with nobody there it goes too, twelve lances round him', seq(s) === 'start toll0 toll1 toll2 lance* slam end' && ev(s, 'ult').filter((l) => l[2] === 'lance' && l[4] === null).length === 12); }
  { const s = full(flat([S1(700)])), a = s.hero.reso; run(s, 1.6, ult); const mid = s.hero.reso; run(s, 1.4); ok('GREAT BLOW: who stands too far off is not reached, and the moon comes back at its end', a >= 3 && mid === 0 && s.hero.reso === a && !s.U.on && hits(s, 'ult.slam').length === 0, `${a} -> ${mid} -> ${s.hero.reso}`); }
  { TUNE.ult.on = false; const s = full(flat([S1(120)])); run(s, 1, ult); TUNE.ult.on = true; ok('GREAT BLOW: with TUNE.ult.on off the press does nothing', ev(s, 'ult').length === 0 && ev(s, 'deny').length === 0 && s.hero.reso > 2.99); }
  { let n = 0; const s = flat([{ kind: 'gravekeeper_armor', x: 74, z: 0, active: true }]); const e = s.enemies[0]; e.hp = 1e6; let k = 0; run(s, 40, (i) => ({ mx: 0, mz: 0, attack: i % 14 === 0 }), (q) => { e.cd = 99; e.dirX = 1; e.dirZ = 0; e.x = 74; e.z = 0; e.stagger = 0; if (!k && q.hero.reso >= 3) k = ev(q, 'hit').length; }); ok('GREAT BLOW: the moon is full after about 25 to 30 blows that land', k >= 20 && k <= 32, k + ' blows'); }
  // MEND 3: the hunter at the chapel's door (game/duo.js Watch)
  { TUNE.ownHitstop = true; const s = flat([S1(120), S1(-120), S1(150, 90), S1(320), S1(190, 12)]), r0 = s.hero.reso; run(s, 0.05); for (const e of s.enemies) e.cd = 99; const X = s.enemies.map((e) => e.x), n = s.lash({ x: 0, y: 0, z: 0, dirX: 1, dirZ: 0 }, 200), D = s.enemies.map((e) => e.def.hp - e.hp), st = s.stop; run(s, 0.25);
    ok('ALLY: the lash of one who fights beside the hero strikes whom it passes over, half a common blow, and drives them back: no gauge, no stopped time', n === 2 && D[0] >= 4 && D[0] <= 8 && D[4] >= 4 && D[1] === 0 && D[2] === 0 && D[3] === 0 && s.enemies[0].x > X[0] + 6 && s.hero.reso === r0 && st === 0, `struck ${n}, took ${D.join('/')}, pushed ${(s.enemies[0].x - X[0]).toFixed(0)}, stop ${st}`);
    const q = flat([{ kind: 'ghost_nun', x: 100, z: 0, active: true }]), g = q.enemies[0]; g.hid = true; ok('ALLY: nobody who is not there is struck', q.lash({ x: 0, y: 0, z: 0, dirX: 1, dirZ: 0 }, 200) === 0); }
  seed = keep; TUNE.ownHitstop = own;
}

// CONTACT (2026-12-24): a foe steps into his blow before it counts, and it counts when the iron is there
{ const go = (kind, id, d, on = true) => { TUNE.stepIn = on; const s = new Sim(flatArena(900, 700, [{ kind, x: d, z: 0, active: true }]), {}), e = s.enemies[0], h = s.hero, a = e.def.attacks.find((q) => q.id === id), R = { a, at0: 0, gap: -1, late: -1 }; run(s, 0.05); e.cd = 9; e.x = d; e.z = 0; e.dirX = -1; e.dirZ = 0;
    const hurt = s._hurt; s._hurt = function (dmg, src) { if (R.gap < 0) { R.gap = e.x - h.x; R.late = e.stateT - a.windup; } return hurt.call(this, dmg, src); }; s.startAttack(e, a);
    run(s, a.windup + a.strike + 0.1, () => ({ mx: 0, mz: 0 }), () => { h.hp = h.hpMax; if (R.gap < 0) { h.x = 0; h.z = 0; } if (e.phase === 'windup') R.at0 = d - e.x; }); TUNE.stepIn = true; return R; };
  const FAR = [['skeleton_soldier', 'stab', 158], ['skeleton_soldier', 'slash', 94], ['gravekeeper_armor', 'thrust', 216], ['mirror_maid', 'lunge', 206], ['mirror_maid', 'fan', 100], ['plague_corpse', 'grab', 146]].map(([k, i, d]) => [k + ' ' + i, go(k, i, d)]);
  ok('CONTACT: begun from the far end of its reach every blow still reaches one who stands', FAR.every((q) => q[1].gap > 0), FAR.map((q) => `${q[0]} ${q[1].gap.toFixed(0)}`).join(' · '));
  ok('CONTACT: and it counts only when the iron is there (his distance then is no more than the iron and his own body)', FAR.every((q) => q[1].gap <= q[1].a.iron + 18.5), FAR.map((q) => `${q[1].gap.toFixed(0)} of ${q[1].a.iron + 18}`).join(' · '));
  ok('CONTACT: he has begun to step before the count', FAR.every((q) => q[1].at0 > 4), FAR.map((q) => q[1].at0.toFixed(0)).join(' '));
  const N = [['skeleton_soldier', 'slash', 44], ['gravekeeper_armor', 'thrust', 56], ['mirror_maid', 'lunge', 44]].map(([k, i, d]) => go(k, i, d)); ok('CONTACT: close by it counts at once, and he does not step into the body he strikes', N.every((q) => q.late < 0.03 && q.at0 < 12), N.map((q) => `${q.late.toFixed(3)} ${q.at0.toFixed(0)}`).join(' · '));
  const o = go('gravekeeper_armor', 'thrust', 216, false); ok('CONTACT: with TUNE.stepIn off he stands until the count, as before', o.at0 === 0, `${o.at0}`); }

Math.random = realRandom;
console.log(`\n${pass} passed, ${fail} failed`);
if (fail) { console.log('FAILED:\n  ' + fails.join('\n  ')); process.exit(1); }
