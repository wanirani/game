// tools/career/ability_kit.mjs — 기술의 한 장면을 꾸미는 도구 (ability_proof.mjs · humanplay 의 --try ability 가 같이 쓴다). 담당 sim.
//
//   const K = await loadKit(root)
//   const m = K.match({ abil: [['ab_phantom', 1]], hand, foes: { 9: [[…]] }, slot, seed, scheme, real })   킥오프가 끝난 도전 모드의 경기
//      body = def.body (career/body.js 의 bodyOf): 그 몸을 붙인 만든 선수로 (GROW_SPEC 2장). 적지 않으면 K.body.now, 그것도 null 이면 지금과 같다
//      pitch = 구장의 이름: 적지 않으면 그 단계의 것(T1 은 흙이라 빠르기가 0.97배다)
//   K.act[id] = { mx, mz, a, b, c, sprint }     가짜 AI 가 그 선수에게 주는 명령(처음 뜻의 단추: a 타격 · b 슬라이딩 · c 회피). real: true 면 진짜 AI
//   K.put(m, id, x, z, yaw, v) · K.give(m, id) · K.clear(m, [남길 id]) · K.step(m, cmd)
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const REST = Object.freeze({ mx: 0, mz: 0, a: false, b: false, c: false, s: false, lob: false, through: false, switch: false, sprint: false, mod1: false, mod2: false });

export async function loadKit(root) {
  const load = (p) => import(pathToFileURL(path.join(root, p)).href);
  const D = await load('src/data/index.js');
  await D.loadData();
  const real = await load('src/sim/index.js');
  const { makeSim } = await load('src/sim/core.js');
  const { FallbackAI } = await load('src/sim/fallback.js');
  const specials = await load('src/sim/specials/index.js');
  const act = {};
  const ScriptAI = Object.freeze({
    initAI: FallbackAI.initAI,
    thinkAI(match) {
      for (const p of match.players) {
        if (p.ctrl !== -1) continue;
        const c = p.cmd;
        c.mx = 0; c.mz = 0; c.a = false; c.b = false; c.c = false; c.s = false; c.ult = false; c.sprint = false; c.switch = false; c.gk = null;
        if (c.passTo !== undefined) c.passTo = -1;
        if (act[p.id]) Object.assign(c, act[p.id]);
      }
    },
    aiClashMash: FallbackAI.aiClashMash,
    aiGkSpecial: FallbackAI.aiGkSpecial,
  });
  const script = makeSim({ ai: ScriptAI, specials });
  const { careerConfig } = await load('tools/career/ability_same.mjs');
  const bases = {}, mine = { now: null };
  const simOf = (m) => (m.kitReal ? real : script);

  async function base(tier) { if (!bases[tier]) bases[tier] = await careerConfig(root, tier, 0, 120); return bases[tier]; }
  await base(1);

  function match({ abil = null, hand = null, foes = null, slot = 4, seed = 1, scheme = 'football', device = 'kb', real: useReal = false, headless = true, tier = 1, half = 120, spPow = null, options = {}, body = mine.now, pitch = '' } = {}) {
    const c = JSON.parse(JSON.stringify(bases[tier]));
    if (pitch) c.pitch = pitch;
    c.seed = seed; c.controlScheme = scheme; c.headless = headless; c.halfSeconds = half;
    c.humans = [{ team: 0, device }];
    Object.assign(c.options, { mySlot: slot, hazards: false, autoSwitch: 'off' }, options);
    if (abil) c.home.lineup[slot].abil = abil;
    if (spPow) c.home.lineup[slot].spPow = spPow;
    if (body) Object.assign(c.home.lineup[slot], { kind: 'custom', body: JSON.parse(JSON.stringify(body)) });      // 몸은 만든 선수에게만 붙는다 (playerdef.js 의 checkBody)
    if (hand) c.home.lineup.forEach((d, i) => { if (i !== slot && i > 0) d.abilHand = hand; });
    if (foes) for (const id of Object.keys(foes)) c.away.lineup[id - 5].abil = foes[id];
    for (const k of Object.keys(act)) delete act[k];
    const m = (useReal ? real : script).createMatch(c);
    m.kitReal = useReal;
    for (let i = 0; i < 2000 && m.phase !== 'play'; i++) simOf(m).step(m, [REST]);
    return m;
  }
  const put = (m, id, x, z, yaw = Math.PI / 2, v = 0) => {
    const p = m.players[id];
    p.x = x; p.z = z; p.px = x; p.pz = z; p.yaw = yaw; p.pyaw = yaw;
    p.vx = Math.sin(yaw) * v; p.vz = Math.cos(yaw) * v; p.speed = v; m.core.pl[id].tyaw = yaw;
  };
  const step = (m, cmd) => { simOf(m).step(m, [cmd || REST]); return m.events; };
  const give = (m, id) => { simOf(m).debugScenario(m, { type: 'give', player: id }); };
  /** 남길 선수 말고는 모두 구석으로 (골키퍼는 골문 앞에) */
  const clear = (m, keep = []) => {
    for (const p of m.players) {
      if (keep.includes(p.id)) continue;
      if (p.isGK) put(m, p.id, p.team ? 23 : -23, 0, p.team ? -Math.PI / 2 : Math.PI / 2);
      else put(m, p.id, p.team ? 19 : -19, (p.id % 5) * 0.6 - 13.5, 0);
    }
  };
  /** 제 선수 me 가 공을 몰고 +x 로 v m/s 로 달리는 자리에서 시작한다 */
  const run = (m, me, x, z, v = 6, keep = [], yaw = Math.PI / 2) => {
    clear(m, [me, ...keep]);
    put(m, me, x, z, yaw, v); give(m, me);
    const p = m.players[me];
    step(m, { ...REST, mx: Math.sin(yaw), mz: Math.cos(yaw), sprint: v > 6.2 });
    put(m, me, x, z, yaw, v); p.protect = 0; p.cdSpin = 0;
    m.ball.x = x + Math.sin(yaw) * 0.55; m.ball.z = z + Math.cos(yaw) * 0.55;
  };
  return { D, load, real, script, act, body: mine, match, put, give, clear, step, run, base, config: (tier = 1) => bases[tier], REST };
}
