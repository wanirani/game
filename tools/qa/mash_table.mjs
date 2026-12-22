// 연타표 (owner: FIX4-RULES) — 대시와 공격을 함께 두드릴 때 피해가 공격만 두드릴 때의 몇 배인가, 공격 가운데 대시 공격이 몇 % 인가.
//   node tools/qa/mash_table.mjs [--root TREE] [--heroes kael,lia] [--secs 10] [--seeds 3] [--rates 4,6,8] [--cls 2차직업] [--total] [--json FILE] [--check] [--why]
//   브라우저 없이 Node 에서 진짜 Player.update · input · combat 을 1/60초씩 돌린다 (tools/qa/lib/asc_arena.mjs 의 가짜 월드, 약 30초).
//   세기(rates) = 공격 단추를 1초에 누르는 수. 대시는 그 사이사이에 같은 수만큼 누른다 (두 엄지로 함께 두드리는 모양).
//     --total: 두 단추를 합쳐 그 수만큼 누른다 (공격 누름이 절반 — 느리게 두드리면 누르지 않은 만큼 피해가 준다. 참고용)
//   모양: turns = 공격·대시 번갈아 · random = 칸마다 둘 중 하나를 아무렇게나.
//   과녁: near = 늘 닿는 곳 (보스처럼 밀리지 않는다) · away = 맞으면 밀려나고 띄워지고, 서면 다시 걸어오는 좀비 (초당 90px). 영웅은 닿을 때까지 그쪽을 누르고, 닿지 않는 동안 공격은 누르지 않는다 (공격만 할 때도).
//   열: 배율 = 피해 ÷ (같은 세기로 공격만) · 대% = 대시 공격 ÷ 모든 공격 · 초당 = 1초에 나간 공격
//   --why: 기술마다 몇 번 나갔고 그 뒤로 준 피해가 얼마인가 (다음 기술이 시작될 때까지, 투사체 포함)
//   --check: 배율이 0.9–1.1 밖이거나 대시 공격이 1/3 을 넘거나 대시 공격 사이가 0.7초보다 짧으면 끝 코드 1
import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const flag = (k) => argv.includes('--' + k);
const ROOT = path.resolve(String(opt('root', path.resolve(import.meta.dirname, '../..'))));
const load = (f) => import(pathToFileURL(path.join(ROOT, f)).href);
const A = await load('tools/qa/lib/asc_arena.mjs');
const { input } = await load('src/core/input.js');
const { Player } = await load('src/game/player.js');
const { Enemy } = await load('src/game/enemy.js');
const { IMPACT_DEBUG } = await load('src/game/impact.js');
const { CHARACTERS } = await load('src/data/characters.js');

const HEROES = String(opt('heroes', 'kael,sera,victor,bran,lia,azel,isolde')).split(',');
const RATES = String(opt('rates', '4,6,8')).split(',').map(Number);
const SECS = Number(opt('secs', 10)), SEEDS = Number(opt('seeds', 3)), TOTAL = flag('total');
// 빅터 2차는 처형인: 팬텀 스나이퍼는 '대시 뒤 1초간 피해 2배' 라 대시를 섞기만 해도 배율이 크다 (1.2–2.4; --cls victor_phantom 으로 따로 본다)
const T1 = { kael: 'kael_crusader', sera: 'sera_priestess', victor: 'victor_deadeye', bran: 'bran_paladin', lia: 'lia_ninja', azel: 'azel_vampire', isolde: 'isolde_dragoon' };
const T2 = { kael: 'kael_templar', sera: 'sera_saint', victor: 'victor_executioner', bran: 'bran_guardian', lia: 'lia_bladedancer', azel: 'azel_nosferatu', isolde: 'isolde_stormlord' };
if (opt('cls', null)) T2[opt('cls').split('_')[0]] = opt('cls');
const REACH = { whip: 110, sword: 70, greatsword: 80, dagger: 45, gun: 300, spear: 120, staff: 90 };
const DT = 1 / 60, TILE = 48, WALK = 90;

function run({ char, cls, target, pattern, rate, seed }) {
  const real = Math.random;
  try {
    const { state, hero } = A.buildHero(char, cls, null, cls === T1[char] ? 20 : 40, seed);
    IMPACT_DEBUG.useHitfx(A.noop({}));
    Math.random = A.seeded(seed * 7717 + rate);
    const w = A.makeWorld(state, 40);
    w.freezeEnemies = target === 'away';
    globalThis.__game = { world: w };
    const p = new Player(w, state, hero);
    w.player = p; w.entities.push(p);
    p.facing = 1; p.x = 20 * TILE; p.y = A.FLOOR_Y - p.h; p.onGround = true; p.hp = p.stats.hp;
    const reach = REACH[CHARACTERS[char].weaponType], gap = A.GAP[CHARACTERS[char].weaponType];
    const e = new Enemy('zombie', p.x + p.w + gap + 20, A.FLOOR_Y, { level: 40, diff: w.diff, facing: -1 });
    e.stats.weak = []; e.stats.resist = []; e.stats.immune = []; e.harmless = true; e.onGround = true; e.awake = true;
    e.hp = e.stats.hp = e.stats.maxHp = 1e9;
    // away: AI 대신 — 제 발로 설 수 있으면 영웅에게 걸어온다 (게임의 적처럼)
    if (target === 'away') { const u = e.update.bind(e); e.update = (dt, ww) => { u(dt, ww); const d = p.cx - e.cx; if (e.onGround && !(e.stun > 0) && !(e.down > 0) && !(e.wakeInv > 0) && Math.abs(d) > reach * 0.7) e.x += Math.sign(d) * WALK * dt; }; }
    if (target === 'near') { e.wclass = 'FIXED'; e.update = function (dt) { this.t += dt; this.stun = 0; }; }
    w.add(e);
    const moves = [], why = {}; let dmg = 0; const th = e.takeHit.bind(e);
    e.takeHit = (d, atk, ww, info) => { const h = e.hp, r = th(d, atk, ww, info); dmg += h - e.hp; if (moves.length) (why[moves.at(-1)] ??= [0, 0])[1] += h - e.hp; e.hp = 1e9; return r; };
    const n = { all: 0, dash: 0 }; let lastDash = -9, minGap = 99;
    const sm = p.startMove;
    p.startMove = function (ww, mv, kind) { if (mv) { n.all++; if (kind === 'dash') { n.dash++; minGap = Math.min(minGap, w.rt - lastDash); lastDash = w.rt; } moves.push(mv.id); (why[mv.id] ??= [0, 0])[0]++; } return sm.call(this, ww, mv, kind); };
    // 누름표: 한 칸 = 1/slots 초, 앞 절반 누르고 뒤 절반 뗀다
    const slots = pattern === 'attack' ? rate : TOTAL ? rate : rate * 2, per = 60 / slots, rnd = A.seeded(seed * 31 + rate * 7);
    const plan = Array.from({ length: Math.ceil(SECS * slots) + 1 }, (_, i) => (pattern === 'attack' ? 'attack' : pattern === 'turns' ? (i % 2 ? 'dash' : 'attack') : rnd() < 0.5 ? 'attack' : 'dash'));
    input.update(DT); for (const k in input.sources.key) input.sources.key[k] = false; input.update(DT); input.flush();   // (input 은 단추표를 읽으며 sources.key 를 새 객체로 바꾼다 → 틱마다 다시 집는다)
    for (const a of ['attack', 'dash', 'jump']) input.consumed[a] = true;
    for (let f = 0; f < SECS * 60; f++) {
      const K = input.sources.key, i = Math.floor(f / per), on = f - i * per < per / 2;
      const dx = e.cx - p.cx;
      K.attack = on && plan[i] === 'attack' && !(target === 'away' && Math.abs(dx) > reach * 1.15); K.dash = on && plan[i] === 'dash';
      K.left = K.right = false;
      if (target === 'away' && (Math.abs(dx) > reach || dx * p.facing < 0)) K[dx > 0 ? 'right' : 'left'] = true;
      input.update(DT); w.rt += DT; w.game.time += DT;
      if (w.hitstop > 0) { w.hitstop -= DT; w.frozenRecent += DT; continue; }
      w.time += DT; w.frozenRecent = Math.max(0, w.frozenRecent - DT);
      p.hp = p.stats.hp; p.mp = p.stats.mp;
      p.update(DT, w);
      if (target === 'near') { e.x = p.facing > 0 ? p.x + p.w + gap : p.x - gap - e.w; e.y = A.FLOOR_Y - e.h; }
      for (const o of [...w.entities]) if (o !== p && !o.dead) o.update(DT, w);
      w.entities = w.entities.filter((o) => { if (o.dead && o !== p) { o.onRemove?.(w); return false; } return true; });
      // 방 끝에 닿지 않게 모두 함께 옮긴다
      const sh = p.x > 30 * TILE ? -12 * TILE : p.x < 12 * TILE ? 12 * TILE : 0;
      if (sh) for (const o of w.entities) o.x += sh;
      if (w.combo.n > 0) { w.combo.t -= DT; if (w.combo.t <= 0) w.endCombo(); }
      w.killPend.length = 0;
    }
    return { dmg, ...n, minGap, moves, why };
  } finally { Math.random = real; IMPACT_DEBUG.useHitfx(null); globalThis.__game = undefined; }
}
const many = (o) => { const R = Array.from({ length: SEEDS }, (_, i) => run({ ...o, seed: i + 1 })); const s = (k) => R.reduce((a, r) => a + r[k], 0) / SEEDS; return { dmg: s('dmg'), all: s('all'), dash: s('dash'), minGap: Math.min(...R.map((r) => r.minGap)), moves: R[0].moves, why: R[0].why }; };

const out = [], bad = [];
const pad = (s, k) => String(s).padStart(k);
console.log(`${ROOT}  ${SECS}초 × 시드 ${SEEDS} · 세기 = ${TOTAL ? '두 단추 합쳐' : '공격 단추'} 초당 ${RATES.join('/')}번`);
console.log(`영웅    전직 과녁  공격만(초당 피해·공격 수)      ${['번갈아', '아무렇게나'].map((x) => x + ' 배율(대%)').join('                ')}`);
for (const char of HEROES) for (const cls of [T1[char], T2[char]]) for (const target of ['near', 'away']) {
  const base = RATES.map((rate) => many({ char, cls, target, pattern: 'attack', rate }));
  const cells = ['turns', 'random'].map((pattern) => RATES.map((rate, i) => {
    const m = many({ char, cls, target, pattern, rate }), k = m.dmg / base[i].dmg, sh = m.dash / m.all;
    out.push({ char, cls, target, pattern, rate, ratio: +k.toFixed(3), dashShare: +sh.toFixed(3), perSec: +(m.all / SECS).toFixed(2), basePerSec: +(base[i].all / SECS).toFixed(2), baseDps: Math.round(base[i].dmg / SECS), minGap: +m.minGap.toFixed(3) });
    if (k < 0.895 || k > 1.105 || sh > 0.334 || m.minGap < 0.68) bad.push(`${char} ${cls} ${target} ${pattern} ${rate}/s: ×${k.toFixed(2)}, 대시 ${Math.round(sh * 100)}%, 간격 ${m.minGap.toFixed(2)}`);
    if (flag('moves')) console.log('   ', pattern, rate, m.moves.slice(0, 40).join(' '));
    if (flag('why')) console.log('   ', cls, target, pattern, rate, k.toFixed(2), Object.entries(m.why).map(([a, [c, d]]) => `${a} ${c}번 ${Math.round(d / Math.max(1, c))}`).join(' · '), '| 공격만', Object.entries(base[i].why).map(([a, [c, d]]) => `${a} ${c}번 ${Math.round(d / Math.max(1, c))}`).join(' · '));
    return `${k.toFixed(2)}(${pad(Math.round(sh * 100), 2)})`;
  }).join(' '));
  console.log(char.padEnd(7), cls === T1[char] ? '1차' : '2차', target.padEnd(5), base.map((b) => `${pad(Math.round(b.dmg / SECS), 5)}·${(b.all / SECS).toFixed(1)}`).join(' '), ' | ', cells.join('  |  '));
}
if (opt('json', null)) fs.writeFileSync(opt('json', null), JSON.stringify(out));
console.log(`띠(배율 0.9–1.1 · 대시 공격 ≤ 1/3 · 간격 ≥ 0.7초) 밖: ${bad.length}/${out.length}`);
if (flag('check') && bad.length) { for (const b of bad) console.log('  ' + b); process.exit(1); }
process.exit(0);
