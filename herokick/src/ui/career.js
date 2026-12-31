// src/ui/career.js — 도전 모드의 흐름 (docs/CAREER_SPEC.md 2.4 · 2.6 · 13.4 · 13.5). 담당 ui.
//# allFunctionsCalledOnLoad
// 자세한 말: docs/career/WHY.md 70

import { t, addText } from './text.js';
import { TEXT_CAREER, TEXT_LOOK } from '../data/career/text_career.js';
import { TEXT_SCREENS } from '../data/career/text_screens.js';
import { TEXT_MISSIONS } from '../data/career/text_missions.js';
import { MATCH_MISSIONS } from '../data/career/missions.js';
import { TEXT_CUP } from '../data/career/text_cup.js';
import { TEXT_TOP } from '../data/career/text_top.js';
import { TEXT_GEAR, gearOf } from '../data/career/gear.js';
import { TEXT_LOOP, SHIP } from '../data/career/loop.js';
import { TEXT_ABIL, abilityOf } from '../data/abilities.js';
import { styleOf } from '../data/career/styles.js';
import { TEXT_SHOP } from './text_shop.js';
import { TEXT_BODY } from './text_body.js';
import { loadSheets } from '../core/sheets.js';
import { breathe } from '../core/slice.js';
import { gameStore } from '../core/store_wire.js';
import { slotSummary } from '../core/store_migrate.js';
import { runFlow, modeModule, freshSeed, humanDevice, matchPrefs } from './flow.js';
import { toast, saveSign, clearLayer } from './toast.js';      // 저장 표시와 알림 띠
import { createCareer, migrate, setLook, setName, nameOpen } from '../career/state.js';
import { kickoff, setMission, setOption, applySummary, applyForfeit, finishEarly, skipRound } from '../career/match.js';
import { restCup, dayOf } from '../career/cup.js';
import { settleMedals, spWaits } from '../career/loop.js';
import { swapMission, specialOf } from '../career/quest.js';
import { joinClub, acceptOffer, setNumber, cardsOf, wishesOf } from '../career/transfer.js';
import { spendAp, resetAp, recommendAp, setDrill, buyTraining, buyBoots } from '../career/growth.js';
import { seasonOver, initLeagues } from '../career/season.js';
import { playerBars } from '../career/attrs.js';
import { myDef, squadOf, MY_SLOT } from '../career/gen.js';
import { venueName } from '../data/career/venues.js';
import { hash } from '../career/rng.js';
import { LEAGUES } from '../data/career/leagues.js';
import { attrName, myClub, num } from './career_view.js';
import { clubArt } from './career_art.js';
import { wantAll, sawAny, NEWS12 } from '../career/gear.js';
import { trialIntent, drillIntent, DRILLS, loadPracticeRecords, medalOf } from './practice.js';
import { coachLine, SAID } from './coach.js';
import { bookOf } from '../career/book.js';
import { spDef, spMaster, spTop, spPend } from '../career/ability.js';
import careerSlots from './screens/career_slots.js';
import careerCreate, { careerName, clubStep } from './screens/career_create.js';
import careerHub, { careerOptions, careerCall } from './screens/career_hub.js';
import careerPrematch from './screens/career_prematch.js';
import careerPost, { careerSkip } from './screens/career_post.js';
import careerPlayer, { careerLook } from './screens/career_player.js';
import careerBody from './screens/career_body.js';
import careerBook from './screens/career_book.js';
import careerLeague from './screens/career_league.js';
import careerStyle from './screens/career_style.js';
import careerGear from './screens/career_gear.js';
import careerAbil from './screens/career_abil.js';
import careerSpon from './screens/career_spon.js';
import { TABS as SHOP_TABS, freshIn } from './screens/career_shop.js';
import careerSeasonEnd from './screens/career_season_end.js';
import careerSign from './screens/career_sign.js';
import careerNews from './screens/career_news.js';
import { ask, briefLine, slotMenu, keepFile, loadFile, loaded } from './screens/career_save.js';
import { askHost } from './screens/career_file.js';

const cupScreens = () => import('./screens/career_cup.js');      // 늦게 받는다 (TOP_SPEC 18.1). 다른 화면은 이 파일을 바로 부르지 않는다
const drillScreens = () => import('./screens/drill.js');         // 훈련장을 누를 때 처음 받는다 (GROW_SPEC 4.10)
const idOf = (slot) => 'career.' + slot;
const BAK_EVERY = 3;                               // 이만큼 경기를 할 때마다 사본(.bak)을 새로 남긴다
const bakNow = (s) => (s.season.round % BAK_EVERY === 0 ? 'season' : '');
const envs = new WeakMap();                        // ctx → { box, store, slot, state, live, askAuto(자동 배분을 한 번 물어볼 참), told(저장되지 않는 곳임을 알렸다), why(바로 전에 보인 진 까닭), last(마지막 경기의 기록), tell(알림의 시계), warm, paper(방금 읽은 기사) }

/** 화면을 그리기 전에 필요한 것을 모두 받는다. 두 번째부터는 바로 돌아온다 */
async function open(ui) {
  addText(TEXT_CAREER);
  addText(TEXT_SCREENS);
  addText(TEXT_LOOK);
  addText(TEXT_MISSIONS);
  for (const x of [TEXT_CUP, TEXT_TOP, TEXT_GEAR, TEXT_LOOP, TEXT_ABIL, TEXT_SHOP, TEXT_BODY]) addText(x);
  await Promise.all([loadSheets('menu'), loadSheets('career')]);
  askHost();                                             // 저장 파일을 내줄 수 있는지 뒤에서 물어 둔다
  let env = envs.get(ui.ctx);
  if (!env) {
    const box = await gameStore(ui.ctx);
    const { store } = box;
    for (const c of box.carried.splice(0)) toast(ui, t(c.full ? 'career.save.carry.full' : 'career.save.in.done', c), c.full ? 'bad' : 'good');      // 파일에 담아 온 저장
    env = { box, store, slot: 0, state: null, live: false, askAuto: false, told: false };
    store.on('status', (s, info) => { if (env.live && !(info && info.read)) saveSign(ui, s); });      // 읽기만 하다 막힌 것은 저장 실패가 아니다: 그 칸이 스스로 알린다
    envs.set(ui.ctx, env);
  }
  ui.clubArt = clubArt;                                  // 로딩 화면과 HUD 의 구단 문장
  env.live = true;
  return env;
}

function leave(ui, env) { env.live = false; clearTimeout(env.tell); clearTimeout(env.warm); env.warm = 0; clearLayer(ui); }

const TELL_MS = 2600;                              // 알림 띠 하나가 서 있는 동안 (toast.js 의 TOAST_MS)
/** 한 번만 뜨는 알림들 [글, 색]: 하나씩 이어서 */
function tell(ui, env, [now, ...rest]) { clearTimeout(env.tell); if (!now) return; toast(ui, ...now); env.tell = setTimeout(tell, TELL_MS, ui, env, rest); }
/** 연습장의 메달: 여기서 세어 규칙에 넘긴다 */
const medals = (save) => Object.fromEntries(Object.entries(loadPracticeRecords(save)).map(([id, x]) => [id, { m: medalOf(id, x), at: x.at }]));
const medalSay = (x) => [t(x.n > 1 ? 'career.medal.got' : 'career.medal.one', { n: x.n, m: num(x.coin) }), 'good'];

/** 소리에게 지금 자리를 알린다 … (WHY cacf) */
const placeAt = (ui, env, place, result) => { const S = env.state; if (ui.ctx.bus) ui.ctx.bus.emit('audio:place', { place: S && S.club ? place : null, tier: S && S.club ? S.club.tier : 0, result }); };

// ── 저장 ──

/** 저장이 막혔을 때의 창 (HOOKUP.md S-0 의 표). → { ok, doc } */
async function trouble(ui, env, id, r, retry) {
  for (;;) {
    const err = r.err;
    if (err === 'conflict' || err === 'choose') {
      const v = await ask(ui, { title: t('career.save.' + err), body: `${t('career.save.mine')}: ${briefLine(r.mine)} / ${t('career.save.theirs')}: ${briefLine(r.theirs)}`, rows: [['mine', 'career.save.useMine', true], ['theirs', 'career.save.useTheirs']] });
      const got = await env.store.resolve(id, v === 'theirs' ? 'theirs' : 'mine');
      if (got.ok) return { ok: true, doc: got.doc || null, theirs: v === 'theirs' };
      if (got.err === err) return { ok: false };
      r = got;
      continue;
    }
    if (['unread', 'match', 'id', 'json'].includes(err)) { console.warn('[hk:ui] 저장 순서가 어긋남:', id, err); return { ok: false }; }
    if (err === 'newer') { await ask(ui, { title: t('career.save.newer'), body: '', rows: [['ok', 'common.ok']], back: 'ok' }); return { ok: false }; }
    const broken = err === 'broken' || err === 'migrate';
    const mine = retry.write ? env.state : null;                       // 쓰지 못한 것이 있으면 그것까지 파일에 담는다
    const rows = broken ? [['in', 'career.load.title', true], ['clear', 'career.save.clear']] : [['retry', 'career.save.retry', true]];
    if (mine || env.store.exportText(id)) rows.push(['keep', 'career.keep.file']);
    if (!broken && (err === 'timeout' || err === 'read')) rows.push(['local', 'career.save.local']);
    rows.push(['later', 'career.save.later']);
    const v = await ask(ui, { title: t('career.save.' + (broken ? 'broken' : ['space', 'nolocal', 'read', 'write'].includes(err) ? err : retry.write ? 'write' : 'read')), body: '', rows, back: 'later' });
    const n = Number(id.slice(-1));
    if (v === 'keep') { await keepFile(ui, env.box, { slot: n, doc: mine, err }); continue; }
    if (v === 'in') {
      const x = await loadFile(ui, env.box, { slot: n });
      if (x && x.n === n) { const got = await env.store.read(id); if (got.ok) return { ok: true, doc: got.doc || null }; r = got; }
      continue;
    }
    if (v === 'clear') {
      if (await ui.confirm({ title: t('career.slot.delete'), body: t('career.save.clear.body'), yes: t('career.slot.delete.yes'), no: t('career.slot.delete.no') })) { await env.store.remove(id); return { ok: true, doc: null }; }
      continue;
    }
    if (v === 'later' || v === null) return { ok: false };
    r = v === 'local' ? await env.store.keepLocal(id) : await retry();
    if (r.ok) return { ok: true, doc: r.doc || null };
  }
}

/** 문서 하나를 쓴다. (WHY vvkn) */
async function save(ui, env, state, how = '') {
  env.state = state;
  const id = idOf(env.slot);
  const put = () => (how === 'season' ? env.store.writeSeason(id, state) : env.store.write(id, state, how === 'kickoff' ? { kickoff: true } : undefined));
  put.write = true;
  const r = await put();
  if (r.ok) return true;
  const x = await trouble(ui, env, id, r, Object.assign(() => put(), { write: true }));
  if (x.ok && x.theirs && x.doc) { const m = migrate(x.doc); if (m.ok) { env.state = m.doc; return 'moved'; } }
  return x.ok;
}
/** 화면을 멈추지 않는 저장. (WHY zcpm) */
function saveSoft(ui, env, state, o) { env.state = state; env.store.write(idOf(env.slot), state, o).catch((e) => console.warn('[hk:ui] 저장 실패', e)); }

/** 이미 세 경기를 뛴 사람에게는 첫 경기 안내를 … (WHY qgmd) */
function veteran(ui, state) {
  const S = ui.ctx.save, T = S && S.settings && S.settings.tips, b = T && !T.intro && !T.again ? bookOf(state) : null;
  if (b && (b.games >= 3 || !b.whole)) S.setSetting('tips.intro', true);
}

/** 칸을 연다 → state | null … (WHY hjvh) */
async function load(ui, env, slot) {
  const id = idOf(slot), read = () => env.store.read(id);
  env.slot = slot;
  env.askAuto = false;
  let r = await read(), m;
  for (;;) {
    if (!r.ok || (!r.doc && r.err)) r = await trouble(ui, env, id, r, read);
    if (!r.ok || !r.doc) return null;
    m = migrate(r.doc);
    if (m.ok) break;
    if (m.code === 'newer') { await ask(ui, { title: t('career.save.newer'), body: '', rows: [['ok', 'common.ok']], back: 'ok' }); return null; }
    r = await env.store.salvage(id, (d) => migrate(d).ok);
  }
  const say = [], add = (ok, key, tone = 'good', v) => { if (ok) say.push([t(key, v), tone]); }, had = (k) => (m.fixed || []).includes(k);
  add(r.recovered, 'career.save.from.' + r.recovered, 'warn');
  const was = say.length, pay = settleMedals(m.doc, medals(ui.ctx.save)); // 연습장은 메뉴에 있다: 돌아오면 언제나 이 길이다
  add(had('style') || had('gear'), had('style') ? 'career.style.fixed' : 'career.gear.fixed', 'warn');
  add((m.opened || []).length, 'career.open.new', 'good', { league: (m.opened || []).map((id) => LEAGUES.find((l) => l.id === id).short).join(', ') + ' 리그' });
  add(m.note, m.note === 'cup' ? 'career.cup.open' : 'career.cup.nextyear');
  if (pay.n) say.push(medalSay(pay));
  env.state = pay.state; env.paper = '';
  veteran(ui, env.state);
  if (say.length > was) saveSoft(ui, env, env.state); // 먼저 써 두고 알린다
  tell(ui, env, say);
  return env.state;
}

// ── 만들기 ──

/** 처음 들어갈 수 있는 팀들 [{ id, rank: 지난 시즌의 순위 }] */
const firstClubs = ({ kr_l6: low }) => low.clubs.map((id) => ({ id, rank: low.last.indexOf(id) + 1 }));

/** 새 선수 → 첫 팀 → 서명 → 전단 → true | 'open'(그 칸에 있던 선수로) | false(그만둠) */
async function create(ui, env, slot, fixed) {
  const id = idOf(slot);
  let got = await env.store.read(id);                    // 읽은 칸에만 쓸 수 있다
  if (!got.ok) { got = await trouble(ui, env, id, got, () => env.store.read(id)); if (!got.ok) return false; }
  if (got.doc) {                                         // 그 사이 다른 창이 선수를 만들었다: 덮어쓰지 않고 묻는다
    const v = await ask(ui, { title: t('career.slot.found', { n: slot }), body: briefLine(slotSummary(got.doc)), rows: [['open', 'career.slot.go', true], ['new', 'career.slot.new'], ['back', 'common.back']], back: 'back' });
    if (v === 'open') return 'open';
    if (v !== 'new' || !(await ui.confirm({ title: t('career.slot.delete'), body: t('career.slot.delete.body', { name: got.doc.me.name }), yes: t('career.slot.delete.yes'), no: t('career.slot.delete.no') }))) return false;
    const gone = await env.store.remove(id);
    if (!gone.ok) { toast(ui, t('career.save.write'), 'bad'); return false; }
  }
  env.slot = slot;
  const seed = `${fixed || freshSeed()}.${slot}`;
  const clubs = firstClubs(initLeagues(hash('career', seed)));
  let from = null;
  for (;;) {
    const made = await careerCreate(ui, { seed, clubs, from });
    if (!made) return false;
    const x = joinClub(createCareer(made.draft, seed, Date.now()), made.club), old = sawAny(x.state, NEWS12); if (old.ok) x.state = old.state;      // 새 선수에게 '새로 바뀐 점' 은 없다
    let wrote = null;
    const v = await careerSign(ui, { me: x.state.me, sign: x.sign, canBack: true, onStamp: () => { wrote = save(ui, env, x.state, 'season'); } });
    if (v !== 'ok') { from = made; continue; }
    await wrote;
    env.askAuto = !!made.quick;
    await careerNews(ui, { article: x.article, me: x.state.me, spon: x.state.spon.id });
    return true;
  }
}

/** 선수는 있는데 구단이 없는 저장 … (WHY numg) */
async function firstClub(ui, env) {
  const st = env.state;
  for (let pick = null; ;) {
    const v = await clubStep(ui, st.me, firstClubs(st.leagues), pick);
    if (!v || v.go !== 'next') return false;
    pick = v.club;
    const x = joinClub(st, pick);
    let wrote = null;
    if ((await careerSign(ui, { me: x.state.me, sign: x.sign, canBack: true, onStamp: () => { wrote = save(ui, env, x.state, 'season'); } })) !== 'ok') continue;
    await wrote;
    await careerNews(ui, { article: x.article, me: x.state.me, spon: x.state.spon.id });
    return true;
  }
}

// ── 한 바퀴 ──

/** 구단 화면의 상점 카드가 '새 필살기 수업' 이나 '필살기 고르기' 를 말하는 때와 같은 조건 */
const spCall = (st) => spPend(st).length > 0 || (!seasonOver(st) && spWaits(st));
/** 어느 탭부터 보일까: 기다리는 필살기 수업 → 새로 열린 기술이나 칸 → 살 수 있는 목표 → 꾸미기 (SHOP_SPEC 5.2) */
function shopTab(st) {
  if (spCall(st)) return 'abil';
  if (st.gear && !st.gear.first) return 'gear';
  if (freshIn(st, 'abil')) return 'abil';
  const w = wantAll(st);
  return abilityOf(w) ? 'abil' : gearOf(w) ? 'gear' : styleOf(w) ? 'style' : 'gear';
}
/** 상점: 탭을 옮겨 다니다가 돌아가면 끝난다. → null | 써 보기 경기의 Intent */
async function shop(ui, env, tab = '', focus = '') {
  placeAt(ui, env, 'shop');
  let at = tab || shopTab(env.state);
  if (!tab && at === 'abil' && spCall(env.state)) focus = 'sp';      // 구단 화면의 '새 필살기 수업' 을 누르면 그 줄 앞에 선다
  if (at !== 'spon' && !SHOP_TABS.includes(at)) at = 'style';
  for (;;) {
    const v = await { gear: careerGear, abil: careerAbil, style: careerStyle, spon: careerSpon }[at](ui, { state: env.state, save: (x) => saveSoft(ui, env, x), focus });
    focus = '';
    if (v && v.try) return tryOut(ui, env, v.try);
    if (typeof v !== 'string' || !v.startsWith('shop.')) return null;
    at = v.slice(5);
  }
}

/** 30초 써 보기 (SHOP_SPEC 4.13). (WHY tbgp) */
async function tryOut(ui, env, id) {
  const ctx = ui.ctx, st = env.state, S = ctx.settings || {}, prefs = matchPrefs(S);
  const { intent } = kickoff(seasonOver(st) ? { ...st, season: { ...st.season, round: 0 } } : st, { device: humanDevice(ctx), cutin: prefs.cutin, ball: S.ball, controlScheme: S.controlScheme, intro: false, plain: true });      // 돌아온 문서는 버린다. plain: 컵의 날이어도 리그의 연습 설정이다
  delete intent.config.options.foeStyle;                 // 연습에서는 상대의 색깔이 없다
  leave(ui, env);
  return trialIntent(id, intent.config, { career: st.seed, slot: env.slot, venue: intent.context.venue, pow: id.startsWith('ab_') ? 0 : spTop(st, id) });
}

/** 써 보기가 끝났다 → 상점의 그 기술로. 30초 해 보기였으면 경기 기록으로 */
export async function afterTry(ui, intent, toMenu = () => runFlow(ui, 'menu')) {
  const env = await open(ui), c = intent.context.trial;
  if (!env.state || env.state.seed !== c.career) await load(ui, env, c.slot || 1);
  if (!env.state) return (await runCareer(ui)) || toMenu();
  if (c.drill) {                                         // 그 사이 창을 새로 열어 기록이 없으면 다음 경기 앞으로
    const L = env.last && env.last.seed === c.career ? env.last : null;
    return (await (L ? record(ui, env, L, true) : play(ui, env, 'pre'))) || (await runCareer(ui)) || toMenu();
  }
  return (await shop(ui, env, 'abil', c.id)) || (await play(ui, env, 'hub')) || (await runCareer(ui)) || toMenu();
}

/** 진 까닭의 과제를 30초 해 본다 (POLISH_SPEC 7.2 · 7.5). 저장에는 적지 않는다 */
function drillOut(ui, env, id) {
  const ctx = ui.ctx, st = env.state, S = ctx.settings || {}, prefs = matchPrefs(S);
  const { config } = kickoff(seasonOver(st) ? { ...st, season: { ...st.season, round: 0 } } : st, { device: humanDevice(ctx), intro: false, plain: true }).intent;      // 돌아온 문서는 버린다. 과제의 설정에는 상대의 색깔이 없다
  const me = config.options.mySlot;
  leave(ui, env);
  return drillIntent(id, { team: config.home, away: config.away, pitch: config.pitch, mySlot: me, device: humanDevice(ctx), cutin: prefs.cutin, ball: S.ball, back: { me, career: st.seed, slot: env.slot }, short: true });
}

/** 훈련장 (GROW_SPEC 4장): 고른 종목의 Intent … (WHY wsay) */
async function yard(ui, env, focus = '') {
  const x = await (await drillScreens()).careerDrill(ui, { state: env.state, back: { me: MY_SLOT[env.state.me.role], career: env.state.seed, slot: env.slot }, focus, base: () => yardBase(ui, env), save: (s) => saveSoft(ui, env, s, { kickoff: true }) });
  if (x.state && x.state !== env.state) saveSoft(ui, env, x.state);
  if (x.intent) leave(ui, env);
  return x.intent || null;
}
/** 훈련장 경기의 바탕 { config, venue }: 우리 구장, 우리 옷, 오늘의 상대. 돌아온 문서는 버린다 */
function yardBase(ui, env) {
  const ctx = ui.ctx, st = env.state, S = ctx.settings || {}, prefs = matchPrefs(S);
  const { intent } = kickoff(seasonOver(st) ? { ...st, season: { ...st.season, round: 0 } } : st, { device: humanDevice(ctx), cutin: prefs.cutin, ball: S.ball, controlScheme: S.controlScheme, intro: false, plain: true });
  delete intent.config.options.foeStyle;
  return { config: intent.config, venue: { tier: st.club.tier, crowd: intent.context.venue.crowd, club: st.club.id, name: venueName(st.club.tier, myClub(st)) } };
}
/** 훈련장의 경기가 끝났거나 그만두었다 … (WHY ehqg) */
export async function afterYard(ui, intent, toMenu = () => runFlow(ui, 'menu')) {
  const env = await open(ui), c = intent.context.back;
  if (!env.state || env.state.seed !== c.career) await load(ui, env, c.slot || 1);
  if (!env.state) return (await runCareer(ui)) || toMenu();
  return (await yard(ui, env, intent.context.drill.id)) || (await play(ui, env, 'player')) || (await runCareer(ui)) || toMenu();
}

/** 경기 기록 화면, 그리고 거기서 고른 곳으로 → Intent | null. L = env.last { seed, report, coach } */
async function record(ui, env, L, again = false) {
  const r = L.report, on = r.ended ? 'end' : 'pre';
  placeAt(ui, env, 'result', { W: 'win', D: 'draw' }[r.res] || 'loss');
  await breathe(0);
  const v = await careerPost(ui, { state: env.state, report: r, level: setLevel(ui, env), coach: L.coach, rise: L.rise, again });
  if (v && v.act === 'drill') return drillOut(ui, env, v.id);
  if (env.store.backend === 'memory' && !env.told) await tellTemp(ui, env);
  const cup = r.cup && r.cup.end === 'win' && !again, all = env.state.news, made = all.findLast((a) => a.kind === (r.news || 'special')) || (v === 'news' && all[all.length - 1]); // 이번 경기가 만든 기사
  if (cup) await (await cupScreens()).careerCupWin(ui, { state: env.state, report: r }); // 우승컵, 그리고 1면. 저장은 이미 했다
  if (made && (cup || v === 'news')) await paper(ui, env, made, r.ended ? 'career.hub.toEnd' : v === 'hub' ? 'career.post.hub' : 'career.post.next');
  if (v === 'abil') return (await shop(ui, env, 'abil', r.teach.done || r.teach.sp)) || play(ui, env, on);      // 방금 배운 기술이나 고를 필살기 앞에 선다
  if (v === 'spend') return (await autoAsk(ui, env)) ? play(ui, env, on) : play(ui, env, 'player', on);
  return play(ui, env, v === 'news' ? on : v === 'next' ? 'pre' : v === 'end' ? 'end' : 'hub');
}

/** 방금 생긴 기사 한 장. 시즌 끝에서 같은 것을 또 펴지 않는다 */
function paper(ui, env, article, next) { env.paper = article.s + article.kind; return careerNews(ui, { article, me: env.state.me, next, spon: env.state.spon.id }); }
const board = async (ui, env) => (await cupScreens()).careerCup(ui, { state: env.state });

/** 진 까닭 한 줄 (ui/coach.js): 보일 때 한 번만 고르고 … (WHY afgq) */
function coachOf(env, summary, c, { mission, special }) {
  const st = env.state, ace = c.aceWho ? c.aceWho.name : '', asks = (x) => /"(t\.)?st\b/.test(JSON.stringify([x.need, (x.by || {})[c.role]]));      // 뺏기를 세는 미션인가
  const stole = [[mission, (id) => MATCH_MISSIONS.find((x) => x.id === id)], [special, specialOf]].some(([m, of]) => m && m.done && asks(of(m.id) || {}));
  const at = `${st.seed}.${st.season.n}`, last = env.why && env.why.at === at ? env.why.key : '';
  let got;
  return () => {
    if (got === undefined) {
      const x = coachLine(summary, 0, !spDef(st), { last, ace, mem: SAID, stole });
      got = x && x.text ? { text: x.text, drill: DRILLS.some((d) => d.id === 'guard') && DRILLS.some((d) => d.id === x.drill) ? x.drill : '' } : null;      // 30초 해 보기(7.5)는 과제 'guard' 와 함께 들어온다. 그때까지는 글만 보인다
      if (got) env.why = { at, key: x.key };
    }
    return got;
  };
}

/** 한 번만 보이는 표시(gear.fresh)를 지운다: 사람이 닫을 때 화면이 부른다 → 지금의 state */
const saw = (ui, env) => (...ids) => {
  const s = ids.reduce((x, id) => { const r = sawAny(x, id); return r.ok ? r.state : x; }, env.state);
  if (s !== env.state) saveSoft(ui, env, s);
  return s;
};
/** 같은 구단에 남았는데 동료가 달라졌는가 (GROW_SPEC 6.3): 새 표의 이름은 새 시즌부터다 */
const newFaces = (was, now) => SHIP.names && was.club.id === now.club.id && [was, now].map((s) => squadOf(s, s.club.id).filter((d, i) => i !== MY_SLOT[s.me.role]).map((d) => d.name).join()).reduce((a, b) => a !== b);
/** 이름표: 이름과 등 번호 */
async function rename(ui, env) {
  const st = env.state, x = await careerName(ui, { state: st, club: myClub(st), open: nameOpen(st) });
  if (!x) return;
  const a = setNumber(st, x.no), b = nameOpen(st) ? setName(a.state, x.name, x.nameEn) : a;
  if (b.ok) { saveSoft(ui, env, b.state); toast(ui, t('career.me.name.done'), 'good'); }
}

const options = (ui, env) => careerOptions(ui, { state: env.state, set: (k, x) => saveSoft(ui, env, setOption(env.state, k, x)) });
/** 난이도의 칸을 바꾼다 (-1 | 'soft' | 0 | 1) … (WHY upar) */
const setLevel = (ui, env) => (v) => { saveSoft(ui, env, setOption(env.state, 'level', v)); return env.state; };

/** 허브에서 경기까지. (WHY zbcb) */
async function play(ui, env, at, then = null) {
  let page = 'table';
  let focus = null;
  let fresh = true;                                    // 시즌 끝 화면을 처음 보는가 (순위가 구르는 연출)
  let told = null;                                     // 방금 한 일을 선수 탭에 보인다: { was: 쓰기 전의 능력치, bars: [전, 뒤] } | { train }
  const tab = (v) => (typeof v === 'string' && v.startsWith('tab.') ? { home: 'hub', player: 'player', league: 'league' }[v.slice(4)] : null);
  for (;;) {
    const st = env.state;
    placeAt(ui, env, 'hub');
    if (at === 'pre' && seasonOver(st)) at = 'end';
    if (at === 'hub') {
      if (!env.warm) env.warm = setTimeout(() => cupScreens().catch(() => {}), 1500);
      const v = await careerHub(ui, { state: st, memory: env.store.backend === 'memory', level: setLevel(ui, env), saw: saw(ui, env) });
      if (v === 'play') at = 'pre';
      else if (v === 'end') at = 'end';
      else if (v === 'options') await options(ui, env);
      else if (v === 'yard') { const x = await yard(ui, env); if (x) return x; }
      else if (v === 'shop' || (typeof v === 'string' && v.startsWith('shop.'))) { const x = await shop(ui, env, v.slice(5)); if (x) return x; }
      else if (v === 'call') {
        if ((await careerCall(ui, { state: st })) !== 'now') continue;
        const r = finishEarly(env.state);
        if (!r.ok) continue;
        if ((await save(ui, env, r.state, 'season')) === 'moved') continue;
        const res = r.report.games.map((g) => Math.sign(g.score[0] - g.score[1])), of = (x) => res.filter((y) => y === x).length;
        toast(ui, t('career.call.done', { n: res.length, w: of(1), d: of(0), l: of(-1), c: num(r.report.coin) }), 'good');
        fresh = true;
        at = 'end';
      }
      else if (v === 'keep') await keepFile(ui, env.box, { slot: env.slot, doc: env.state });
      else if (v === 'news' && st.news.length) await careerNews(ui, { article: st.news[st.news.length - 1], me: st.me, spon: st.spon.id, view: true });      // 가장 새 기사 (지난 것은 리그 탭에 모여 있다)
      else if (v === 'news') { at = 'league'; page = 'news'; }
      else if (v && v.act === 'board') await board(ui, env);
      else if (v && v.act === 'drill') { const x = await (await modeModule('practice', ui)).runPractice(ui, { focus: v.id }); if (x) { leave(ui, env); return x; } const got = settleMedals(env.state, medals(ui.ctx.save)); if (got.n) { saveSoft(ui, env, got.state); tell(ui, env, [medalSay(got)]); } } // 못 딴 메달 (1.5)
      else if (tab(v)) at = tab(v);
      else return null;
    } else if (at === 'pre') {
      const v = await careerPrematch(ui, { state: st, level: setLevel(ui, env), saw: saw(ui, env), swap: (i) => { const r = swapMission(env.state, i); if (r.ok) saveSoft(ui, env, r.state); return r.ok ? r.state : null; } });      // 바꾼 것은 보이기 전에 저장한다: 껐다 켜도 그대로다
      if (v && v.act === 'options') { await options(ui, env); continue; }
      if (v && v.act === 'board') { await board(ui, env); continue; }
      if (v && v.act === 'sp') { const x = await shop(ui, env, 'abil', 'sp'); if (x) return x; continue; }      // 필살기를 바꾸고 이 경기 앞으로 돌아온다
      if (v && v.act === 'rest') { const r = restCup(env.state); if (r.ok) await save(ui, env, r.state); at = 'hub'; continue; } // 이번 컵은 쉬기: 묻는 일은 화면이 했다
      if (v && v.act === 'skip') { // 결과만 보기: 저장이 먼저
        const r = skipRound(env.state);
        if (r.ok && (await save(ui, env, r.state, bakNow(r.state))) !== 'moved') { await careerSkip(ui, { state: r.state, report: r.report }); if (r.report.ended) { fresh = true; at = 'end'; continue; } }
        at = 'hub';
        continue;
      }
      if (!v || v.act !== 'go') { if (v && v.act === 'back') { at = 'hub'; continue; } return null; }
      const ctx = ui.ctx;
      const S = ctx.settings || {};
      const prefs = matchPrefs(S);
      const day = dayOf(env.state), cup = day && day.kind === 'cup'; // 컵의 날: 리그의 미션은 그대로 기다린다
      const k = kickoff(cup ? env.state : setMission(env.state, v.mission), { device: humanDevice(ctx), cutin: prefs.cutin, autoSwitch: prefs.autoSwitch, ball: S.ball, controlScheme: S.controlScheme, intro: !!cup || st.season.round === 0 });
      const w = await save(ui, env, k.state, 'kickoff');
      if (w === 'moved') { at = 'hub'; continue; }
      k.intent.context.career.slot = env.slot;
      if (k.intent.config.options) k.intent.config.options.replay = prefs.replay;
      leave(ui, env);
      return k.intent;
    } else if (at === 'player') {
      const v = await careerPlayer(ui, { state: st, focus, told, next: !!then, onDrill: (id) => saveSoft(ui, env, setDrill(env.state, id)), saw: saw(ui, env) });
      focus = null; told = null;
      if (tab(v)) { at = tab(v); then = null; continue; }
      if (v === 'back') { at = 'hub'; then = null; continue; }
      if (!v) return null;
      if (v.act === 'onward') { at = then || (seasonOver(st) ? 'end' : 'pre'); then = null; continue; }
      const cur = env.state;                               // 화면 위에서 저장한 것(자동 훈련의 종목, 본 소식)까지 든 지금의 것
      if (v.act === 'spend') {
        const r = spendAp(cur, v.pts);
        if (r.ok) { saveSoft(ui, env, r.state); told = { was: cur.me.attr, bars: [playerBars(myDef(cur)), playerBars(myDef(r.state))] }; focus = r.state.me.ap ? null : 'onward'; }      // 무엇이 얼마나 올랐는지 보고 나서 떠난다
      } else if (v.act === 'reset') { const r = resetAp(cur); if (r.ok) { saveSoft(ui, env, r.state); toast(ui, t('career.me.back', { n: r.back })); } else toast(ui, t(r.code === 'poor' ? 'career.me.poor' : 'career.me.empty'), 'bad'); }
      else if (v.act === 'train') {
        const r = buyTraining(cur);
        focus = 'train';
        if (r.ok) { saveSoft(ui, env, r.state); told = { train: r.train }; }
      } else if (v.act === 'name') { focus = 'name'; await rename(ui, env); } else if (v.act === 'yard') { focus = 'yard'; const x = await yard(ui, env); if (x) return x; }
      else if (v.act === 'rebuild') { focus = 'look'; const x = await careerBody(ui, { state: cur }); if (x && x.ok) { saveSoft(ui, env, x.state); toast(ui, t('career.rebuild.done'), 'good'); } }
      else if (v.act === 'style') { focus = 'style'; const x = await shop(ui, env, 'style'); if (x) return x; }
      else if (v.act === 'book') { focus = 'book'; await careerBook(ui, { state: st }); }
      else if (v.act === 'look') {
        let x = await careerLook(ui, { state: cur });
        while (x && x.act === 'name') { await rename(ui, env); x = await careerLook(ui, { state: env.state, draft: x.look }); }      // 고르던 외형을 들고 다녀온다
        focus = 'look';
        if (x) {
          const s = env.state, b = x.look.boots !== s.me.look.boots ? buyBoots(s, x.look.boots) : { ok: true, state: s };
          if (b.ok) saveSoft(ui, env, setLook(b.state, x.look));
        }
      }
    } else if (at === 'league') {
      const v = await careerLeague(ui, { state: st, page });
      page = 'table';
      if (tab(v)) { at = tab(v); continue; }
      if (v === 'back') { at = 'hub'; continue; }
      if (v && v.act === 'board') { await board(ui, env); continue; }
      if (v === 'play' || v === 'end') { at = v === 'end' ? 'end' : 'pre'; continue; }
      if (!v) return null;
      if (v.act === 'news') { page = 'news'; await careerNews(ui, { article: st.news[v.index], me: st.me, spon: st.spon.id, view: true }); }
    } else if (at === 'end') {
      const title = fresh && st.season.end.champ ? st.news.findLast((a) => a.s === st.season.n && (a.kind === 'champ' || a.kind === 'double')) : null;
      if (title && env.paper !== title.s + title.kind) await paper(ui, env, title, 'career.hub.toEnd');      // 우승: 기사 한 장이 먼저다
      const v = await careerSeasonEnd(ui, { state: st, fresh });
      fresh = false;
      if (!v) return null;
      if (v === 'hub') { at = 'hub'; continue; }
      let x = acceptOffer(st, v.index), wrote = null;
      const o = st.season.end.offers[v.index]; // 약속이나 카드를 골랐으면 도장이 찍힐 때 그것으로 다시 받는다 (TOP_SPEC 16.3)
      const s = await careerSign(ui, { me: x.state.me, sign: x.sign, cards: cardsOf(o), wishes: wishesOf(st, o), prev: st.club.card, canBack: true, onStamp: (sel) => { if (sel) x = acceptOffer(st, v.index, sel); wrote = save(ui, env, x.state, 'season'); } });
      if (s !== 'ok' && !(s && s.v === 'ok')) { if (s === 'back') continue; return null; }
      if ((await wrote) === 'moved') { at = 'hub'; continue; }
      if (Number.isInteger(s.say)) { // 기자 회견: 계약은 이미 저장했다. 대답만 그 기사에 적는다
        x.article = { ...x.article, slots: { ...x.article.slots, say: s.say } };
        saveSoft(ui, env, { ...x.state, news: [...x.state.news.slice(0, -1), x.article] });
      }
      if (x.bank && x.bank.levels.length) toast(ui, t('career.note.bank'), 'good');
      await careerNews(ui, { article: x.article, me: x.state.me, spon: x.state.spon.id });
      tell(ui, env, [x.state.me.freeReset && x.state.me.apUsed.some((n) => n > 0) && [t('career.note.free')], newFaces(st, x.state) && [t('career.names.note'), 'good']].filter(Boolean));
      fresh = true;
      at = 'pre';
    } else return null;
  }
}

/** 메뉴의 "도전 모드" → Intent | null. seed = 시험대가 새 선수의 시드를 정할 때 */
export async function runCareer(ui, { seed = null } = {}) {
  const env = await open(ui);
  for (;;) {
    if (loaded.slot) { env.slot = loaded.slot; loaded.slot = 0; }     // 방금 불러온 선수에 선다
    placeAt(ui, env, null);
    const seen = await env.store.survey({ quick: true });     // 요약이 없거나 이상하면 문서를 직접 보고 그린다: 선수는 그대로 있다
    const slots = {}, bad = {};
    for (const n of [1, 2, 3]) {
      const { sum, err } = seen[n];
      slots[n] = sum;
      if (!sum && err) bad[n] = err;
    }
    const first = [1, 2, 3].filter((n) => slots[n]).sort((a, b) => (slots[b].updatedAt || 0) - (slots[a].updatedAt || 0))[0] || [1, 2, 3].find((n) => bad[n]) || 1;      // 마지막에 뛴 선수
    const v = await careerSlots(ui, { slots, bad, more: Object.values(slots).some(Boolean) ? env.store.survey() : null, backend: env.store.backend, focus: env.slot || first, last: env.store.savedAt() || (slots[first] ? slots[first].updatedAt : 0) });      // 등 번호는 요약에 없어 문서에서 뒤따라 온다
    if (!v || v.act === 'back') { leave(ui, env); return null; }
    let at = 'hub';
    if (v.act === 'more') { env.slot = v.slot; await slotMenu(ui, env.box, v.slot); continue; }
    if (v.act === 'keep') { await keepFile(ui, env.box); continue; }
    if (v.act === 'load') { const r = await loadFile(ui, env.box, { slot: v.slot }); if (r && r.n) env.slot = r.n; else if (v.slot) env.slot = v.slot; continue; }
    let act = v.act;
    if (act === 'new') {
      const made = await create(ui, env, v.slot, seed);
      if (!made) continue;
      if (made === 'open') act = 'open'; else at = 'pre';
    }
    if (act === 'open' && !(await load(ui, env, v.slot))) continue;
    if (act === 'open' && !env.state.club) { if (!(await firstClub(ui, env))) continue; at = 'pre'; }
    const intent = await play(ui, env, at);
    if (intent) return intent;
  }
}

/** 빠른 시작한 선수에게 한 번만 묻는다 … (WHY jdew) */
async function autoAsk(ui, env) {
  if (!env.askAuto || env.state.opts.autoAp) return false;
  env.askAuto = false;
  const v = await ask(ui, { title: t('career.me.how'), body: t('career.me.how.body'), rows: [['own', 'career.me.how.own', true], ['auto', 'career.me.how.auto']], back: 'own' });
  if (v !== 'auto') return false;
  const s = setOption(env.state, 'autoAp', true);
  const pts = recommendAp(s);
  const r = spendAp(s, pts);
  await save(ui, env, r.state);
  toast(ui, t('career.me.spent', { n: pts.reduce((a, b) => a + b, 0) }), 'good');
  return r.ok;
}

/** 이 경기에서 새 단계에 오른 필살기 [id, 단계] | null. 결과 보고에는 없는 것이라 경기 앞뒤의 저장을 견준다. 둘이면 높은 쪽 */
function spUp(was, now) {
  const sp = now.me.sp, at = (st, k) => (st.me.sp && st.me.sp.known ? spMaster(st, k) : 1);
  if (!sp || !sp.known) return null;
  const [id] = ['first', 'second', 'third'].map((k) => sp.slots[k]).filter((x) => x && at(now, x) > at(was, x)).sort((a, b) => at(now, b) - at(now, a));
  return id ? [id, at(now, id)] : null;
}

/** 저장되지 않는 곳에서 첫 경기를 마쳤다: 한 번만, 바로 파일을 받을 수 있게 알린다 */
async function tellTemp(ui, env) {
  env.told = true;
  const v = await ask(ui, { title: t('career.memory.title'), body: t('career.memory.body'), rows: [['keep', 'career.keep.title', true], ['later', 'career.save.later']], back: 'later' });
  if (v === 'keep') await keepFile(ui, env.box, { slot: env.slot, doc: env.state });
}

/** 도전 모드의 경기가 끝난 뒤 (flow.afterMatch) → Intent. toMenu = 도전 모드를 떠날 때 가는 곳 */
export async function afterCareer(ui, summary, intent, toMenu = () => runFlow(ui, 'menu')) {
  const env = await open(ui);
  const c = intent && intent.context && intent.context.career;
  if (c && (!env.state || env.state.seed !== c.seed)) await load(ui, env, c.slot || env.slot || 1);
  let next = null;
  if (c && env.state && env.state.seed === c.seed) {
    const was = env.state, r = summary ? applySummary(env.state, summary, c) : applyForfeit(env.state, c);
    if (r.ok) {
      const w = await save(ui, env, r.state, bakNow(r.state));   // 화면보다 먼저. 여기서 창을 닫아도 결과가 남는다
      if (w !== 'moved') {
        for (const n of r.report.notes) if (n.vars && n.vars.attr) n.vars.attr = attrName(n.vars.attr);
        env.last = { seed: c.seed, report: r.report, coach: summary ? coachOf(env, summary, c, r.report) : null, rise: spUp(was, r.state) };
        return (await record(ui, env, env.last)) || (await runCareer(ui)) || toMenu();
      }
    }
    next = await play(ui, env, 'hub');
  }
  return next || (await runCareer(ui)) || toMenu();
}

/** 지금 열린 선수의 문서 (시험대가 읽는다) */
export function careerState(ctx) { const env = envs.get(ctx); return env ? env.state : null; }
