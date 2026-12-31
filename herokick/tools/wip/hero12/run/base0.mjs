// base.mjs — 커리어를 그 리그까지 올리고 한 시즌을 뛰며 경기 설정을 적는다 (real_sim.mjs 의 risen · play 와 같은 길). node base.mjs --tier 1 --role FW --careers 100 --from 0 --tag a
import fs from 'node:fs';
import { P, ROOT, load, play, gz, cfgFile, CB } from './lib.mjs';
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; };
const tier = +arg('tier', 1), role = arg('role', 'FW'), N = +arg('careers', 4), from = +arg('from', 0), tag = arg('tag', 'a');
const [S, T, M, GR, SE, R, C, G] = await Promise.all(['state', 'transfer', 'match', 'growth', 'season', 'rng', 'cup', 'gen'].map((x) => load(`src/career/${x}.js`)));
const L = await load('src/data/career/leagues.js'), AB = await load('src/career/ability.js');
process.argv.push('--root', ROOT);
const { playSeason } = await import(ROOT + '/tools/career/bot.mjs');
const PRESETS = { FW: ['striker', 'winger'], MF: ['passer', 'allround'], DF: ['stopper'], GK: ['keeper'] }, clubs = L.clubsOf('kr_l6');
async function risen(k) {
  const d = S.presetDraft(PRESETS[role][k % PRESETS[role].length]); d.name = '가온'; d.nameEn = 'GAON';
  let s = T.joinClub(S.createCareer(d, `real.${role}.${k}`), clubs[k % clubs.length]).state;
  for (let g = 0; tier > s.club.tier && g < Math.max(12, 4 * tier); g++) {
    s = await playSeason(s, 'good', R.hashRng('real-climb', role, k, g), { spend: true, goal: tier });
    const e = s.season.end, up = e.offers.filter((o) => o.tier <= tier && o.tier > s.club.tier).sort((a, b) => b.tier - a.tier)[0];
    s = T.acceptOffer(s, up && e.offers[e.pick].tier !== up.tier ? e.offers.indexOf(up) : e.offers[e.pick].tier > tier ? e.offers.findIndex((o) => o.tier <= tier) : e.pick).state;
  }
  if (tier === 0) { s = await playSeason(s, arg('lvl', 'good'), R.hashRng('real-climb', role, k, 99), { spend: true, goal: 0 }); const e = s.season.end, i = e.offers.findIndex((o) => o.tier === 0); if (i < 0) return null; s = T.acceptOffer(s, i).state; }
  if (s.club.tier !== tier) throw new Error(`${role}.${k}: ${tier}단계에 닿지 못했다`);
  return s;
}
const bare = (d) => { const { abil, abilHand, spPow, kiMul, ...o } = d; return spPow ? { ...o, specials: Object.fromEntries(Object.entries(o.specials).map(([x, v]) => [x, x in spPow ? null : v])) } : o; };
/** real_sim 의 --abil gift: 산 기술 없이 첫 필살기만 */
function gift(cfg, state, my) {
  const home = cfg.home.lineup.map(bare), away = cfg.away.lineup.map(bare), s = structuredClone(state); s.me.lv = Math.max(6, s.me.lv);
  const sp = AB.spDef(s); if (sp) home[my] = { ...home[my], specials: { ...home[my].specials, ...sp.specials }, spPow: sp.spPow };
  return { ...cfg, home: { ...cfg.home, lineup: home }, away: { ...cfg.away, lineup: away } };
}
const { abilitiesOf } = await load('src/data/abilities.js'), CATS = ['drib', 'shot', 'play'];
/** real_sim 의 --abil full: 기술 셋을 3단계로, 필살기를 가장 센 단계로. 상대의 에이스도 제 기술과 필살기를 쓴다 */
function full(cfg, state, my, ace, k) {
  const home = cfg.home.lineup.map(bare), away = cfg.away.lineup.map(bare), s = structuredClone(state), a = s.me.abil, at0 = ace - 5; s.me.lv = Math.max(6, s.me.lv); a.own = {};
  CATS.forEach((c, i) => { const l = abilitiesOf(c), id = l[(k + i * (1 + Math.floor(k / l.length))) % l.length].id; a.own[id] = [3, 0]; a.wear[c] = id; });
  for (const id of Object.values((AB.spDef(s) || { specials: {} }).specials)) s.me.sp.known[id.split('@')[0]] = 99;
  const mine = AB.abilDef(s), foe = AB.foeAbil(s, cfg.away.id, at0), put = (d, sp) => (sp ? { ...d, specials: { ...d.specials, ...sp.specials }, spPow: sp.spPow, ...(sp.kiMul ? { kiMul: sp.kiMul } : null) } : d);
  home[my] = { ...home[my], abil: mine.abil }; foe.forEach((x, i) => { if (x) away[i] = { ...away[i], abil: x }; });
  home[my] = put(home[my], AB.spDef(s)); const at = AB.spSeat(s, cfg.away.id, at0); away[at] = put(away[at], AB.foeSp(s, cfg.away.id, at0));
  return { ...cfg, home: { ...cfg.home, lineup: home }, away: { ...cfg.away, lineup: away } };
}
const FULL = process.argv.includes('--full'), outF = [];
const out = [], rows = [];
for (let k = from; k < from + N; k++) {
  let s = await risen(k); if (!s) continue;
  while (!SE.seasonOver(s)) {
    s = C.restCup(s).state;
    const pre = M.preview(s), ko = M.kickoff(s), ctx = ko.intent.context.career, cfg = gift(ko.intent.config, ko.state, ctx.mySlot), x = { id: `${tier}.${role}.${k}.${pre.round}`, t: tier, my: ctx.mySlot, half: ctx.half, ace: ctx.ace, lv: s.me.lv, eff: Math.round(100 * G.aceOf(s)) / 100 };
    const { raw, ...q } = play(cfg, x, true);
    if (FULL) outF.push(JSON.stringify({ ...x, cfg: full(ko.intent.config, ko.state, ctx.mySlot, ctx.ace, k) }));
    out.push(JSON.stringify({ ...x, cfg })); rows.push(JSON.stringify({ arm: 'base', id: x.id, t: tier, r: role, ...q }));
    const r = M.applySummary(ko.state, raw, ctx);
    if (!r.ok) throw new Error('summary refused');
    s = r.state; if (s.me.ap > 0) s = GR.spendAp(s, GR.recommendAp(s)).state;
  }
}
fs.writeFileSync(cfgFile(tier, role, `${tag}.${from}`), gz(out.join('\n') + '\n'));
if (FULL) fs.writeFileSync(cfgFile(tier, role, `${tag}F.${from}`), gz(outF.join('\n') + '\n'));
fs.appendFileSync(`${P}/out/base.${tag}.T${tier}.${role}.${from}.jsonl`, rows.join('\n') + '\n');
