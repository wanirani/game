// src/ui/career.js — 도전 모드의 흐름 (docs/CAREER_SPEC.md 2.4 · 2.6 · 13.4 · 13.5). 담당 ui.
//   runCareer(ui)                     메뉴의 '도전 모드' → 저장 칸 → (만들기 | 허브) → 경기 Intent | null(메뉴로)
//   afterCareer(ui, summary, intent)  경기 뒤 → 저장 → 경기 기록 → 다음 경기 Intent. summary 가 null 이면 기권
// 규칙은 src/career/**, 화면은 screens/career_*.js, 저장은 core/store.js. 여기는 무엇 다음에 무엇이 오는지와 언제 저장하는지만 정한다.
// 결정 횟수(2.6): 경기 뒤 → 다음 킥오프 2번(다음 경기로 · 킥오프), 시즌 끝 → 새 시즌 킥오프 2번(제안 · 킥오프). 서명과 기사는 저절로 흐른다.
// 저장하는 때: 도장이 찍힐 때, 경기 결과를 계산한 바로 뒤(화면보다 먼저), 킥오프 직전, 포인트 · 훈련 · 외형 · 선택지를 바꿀 때.

import { t, addText } from './text.js';
import { TEXT_CAREER } from '../data/career/text_career.js';
import { TEXT_SCREENS } from '../data/career/text_screens.js';
import { loadSheets } from '../core/sheets.js';
import { gameStore } from '../core/store_wire.js';
import { runFlow, freshSeed, humanDevice, matchPrefs } from './flow.js';
import { careerSheet, toast, saveSign, clearLayer } from './kitx.js';
import { createCareer, migrate, setLook } from '../career/state.js';
import { kickoff, setMission, setOption, applySummary, applyForfeit } from '../career/match.js';
import { joinClub, acceptOffer } from '../career/transfer.js';
import { spendAp, resetAp, setDrill, buyTraining, buyBoots } from '../career/growth.js';
import { seasonOver, initLeagues } from '../career/season.js';
import { hash } from '../career/rng.js';
import { attrName } from './career_view.js';
import careerSlots from './screens/career_slots.js';
import careerCreate from './screens/career_create.js';
import careerHub, { careerOptions } from './screens/career_hub.js';
import careerPrematch from './screens/career_prematch.js';
import careerPost from './screens/career_post.js';
import careerPlayer, { careerLook } from './screens/career_player.js';
import careerLeague from './screens/career_league.js';
import careerSeasonEnd from './screens/career_season_end.js';
import careerSign from './screens/career_sign.js';
import careerNews from './screens/career_news.js';

const idOf = (slot) => 'career.' + slot;
const envs = new WeakMap();                        // ctx → 이 실행의 도전 모드 { store, slot, state, live }

/** 화면을 그리기 전에 필요한 것을 모두 받는다. 두 번째부터는 바로 돌아온다 */
async function open(ui) {
  addText(TEXT_CAREER);
  addText(TEXT_SCREENS);
  const [kx] = await Promise.all([ui.kx || import('./screens/bodies.js'), loadSheets('menu').then(careerSheet)]);
  ui.kx = kx;
  let env = envs.get(ui.ctx);
  if (!env) {
    const { store } = await gameStore(ui.ctx);
    env = { store, slot: 0, state: null, live: false };
    store.on('status', (s) => { if (env.live) saveSign(ui, s); });
    envs.set(ui.ctx, env);
  }
  env.live = true;
  return env;
}

function leave(ui, env) { env.live = false; clearLayer(ui); }

// ── 저장 ─────────────────────────────────────────────────────────────────────

/** 단추 몇 개로 묻는 창 → 고른 값. 뒤로는 back 값(없으면 뒤로가 없다) */
function ask(ui, { title, body, rows, back = null }) {
  return ui.screen({
    name: 'career_ask', cls: 'ui-confirm cr-ask', title, sub: body, back,
    rows: rows.map(([value, key, main, danger], i) => ({ kind: 'button', key: value, label: t(key), value, main: !!main || (i === 0 && !rows.some((r) => r[2])), cls: danger ? 'ui-btn-danger' : '' })),
  });
}

/** 코드를 글 상자에 보인다: 복사하기 · 닫기 */
function codeScreen(ui, text) {
  return ui.screen({
    name: 'career_code', cls: 'ui-confirm cr-ask', title: t('career.save.code'), sub: t('career.save.code.note'), back: 'close',
    build(panel, kit) {
      const box = kit.el('textarea', 'cr-code', panel);
      box.readOnly = true; box.value = text; box.tabIndex = -1;
      box.setAttribute('aria-label', t('career.save.code'));
      box.addEventListener('focus', () => box.select());
      const row = kit.el('div', 'ui-btnrow ui-btnrow-center', panel);
      kit.row(row, {
        kind: 'button', key: 'copy', main: true, label: t('career.save.copy'),
        onActivate: () => {
          const ok = () => toast(ui, t('career.save.copied'), 'good');
          box.select();
          try { navigator.clipboard.writeText(text).then(ok, () => box.focus()); } catch { box.focus(); }
          return undefined;
        },
      });
      kit.row(row, { kind: 'button', key: 'close', label: t('common.back'), value: 'close', sfx: 'ui_back' });
    },
  });
}

const briefLine = (b) => (b ? t('career.save.brief', { name: b.name || '', season: b.season || 1, lv: b.lv || 1 }) : t('career.slot.empty'));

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
    const code = env.store.exportText(id);
    const rows = broken ? [['clear', 'career.save.clear', false, true]] : [['retry', 'career.save.retry', true]];
    if (code) rows.push(['code', 'career.save.code']);
    if (!broken && (err === 'timeout' || err === 'read')) rows.push(['local', 'career.save.local']);
    rows.push(['later', 'career.save.later', broken]);
    const v = await ask(ui, { title: t('career.save.' + (broken ? 'broken' : ['space', 'nolocal', 'read', 'write'].includes(err) ? err : retry.write ? 'write' : 'read')), body: '', rows, back: 'later' });
    if (v === 'code') { await codeScreen(ui, code); continue; }
    if (v === 'clear') {
      if (await ui.confirm({ title: t('career.slot.delete'), body: t('career.save.clear.body'), yes: t('career.slot.delete.yes'), no: t('career.slot.delete.no') })) { await env.store.remove(id); return { ok: true, doc: null }; }
      continue;
    }
    if (v === 'later' || v === null) return { ok: false };
    r = v === 'local' ? await env.store.keepLocal(id) : await retry();
    if (r.ok) return { ok: true, doc: r.doc || null };
  }
}

/** 문서 하나를 쓴다. how: '' | 'season'(백업 먼저) | 'kickoff'. 막히면 묻고, 다른 기기의 것을 고르면 그 문서로 바꾼다 */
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
/** 화면을 멈추지 않는 저장. 막히면 붉은 표시가 남고, 다음 저장 때 묻는다 */
function saveSoft(ui, env, state) { env.state = state; env.store.write(idOf(env.slot), state).catch((e) => console.warn('[hk:ui] 저장 실패', e)); }

/** 칸을 연다 → state | null */
async function load(ui, env, slot) {
  const id = idOf(slot);
  env.slot = slot;
  let r = await env.store.read(id);
  if (!r.ok || (!r.doc && r.err)) r = await trouble(ui, env, id, r, () => env.store.read(id));
  if (r.err === 'newer') await ask(ui, { title: t('career.save.newer'), body: '', rows: [['ok', 'common.ok']], back: 'ok' });
  if (!r.ok || !r.doc) return null;
  const m = migrate(r.doc);
  if (!m.ok) { await ask(ui, { title: t('career.save.broken'), body: '', rows: [['ok', 'common.ok']], back: 'ok' }); return null; }
  if (r.recovered) toast(ui, t('career.save.from.' + r.recovered), 'warn');
  env.state = m.doc;
  return env.state;
}

// ── 만들기 ────────────────────────────────────────────────────────────────────

/** 새 선수 → 첫 팀 → 서명 → 전단 → true | false(그만둠) */
async function create(ui, env, slot, fixed) {
  const got = await env.store.read(idOf(slot));          // 읽은 칸에만 쓸 수 있다
  if (!got.ok) { const x = await trouble(ui, env, idOf(slot), got, () => env.store.read(idOf(slot))); if (!x.ok) return false; }
  env.slot = slot;
  const seed = `${fixed || freshSeed()}.${slot}`;
  const low = initLeagues(hash('career', seed)).kr_l6;
  const clubs = low.clubs.map((id) => ({ id, rank: low.last.indexOf(id) + 1 }));
  let from = null;
  for (;;) {
    const made = await careerCreate(ui, { seed, clubs, from });
    if (!made) return false;
    const x = joinClub(createCareer(made.draft, seed), made.club);
    let wrote = null;
    const v = await careerSign(ui, { me: x.state.me, sign: x.sign, canBack: true, stop: false, onStamp: () => { wrote = save(ui, env, x.state); } });
    if (v !== 'ok') { from = made; continue; }
    await wrote;
    await careerNews(ui, { article: x.article, me: x.state.me });
    return true;
  }
}

// ── 한 바퀴 ───────────────────────────────────────────────────────────────────

/** 허브에서 경기까지. at = 'hub' | 'pre' | 'end' | 'player' | 'league' → Intent | null(칸 고르기로) */
async function play(ui, env, at) {
  let page = 'table';
  let focus = null;
  let fresh = true;                                    // 시즌 끝 화면을 처음 보는가 (순위가 구르는 연출)
  const tab = (v) => (typeof v === 'string' && v.startsWith('tab.') ? { home: 'hub', player: 'player', league: 'league' }[v.slice(4)] : null);
  for (;;) {
    const st = env.state;
    if (at === 'pre' && seasonOver(st)) at = 'end';
    if (at === 'hub') {
      const v = await careerHub(ui, { state: st, memory: env.store.backend === 'memory' });
      if (v === 'play') at = 'pre';
      else if (v === 'end') at = 'end';
      else if (v === 'options') await careerOptions(ui, { state: st, set: (k, x) => saveSoft(ui, env, setOption(env.state, k, x)) });
      else if (tab(v)) at = tab(v);
      else return null;
    } else if (at === 'pre') {
      const v = await careerPrematch(ui, { state: st });
      if (!v || v.act !== 'go') { if (v && v.act === 'back') { at = 'hub'; continue; } return null; }
      const ctx = ui.ctx;
      const S = ctx.settings || {};
      const prefs = matchPrefs(S);
      const k = kickoff(setMission(st, v.mission), { device: humanDevice(ctx), cutin: prefs.cutin, autoSwitch: prefs.autoSwitch, ball: S.ball, controlScheme: S.controlScheme, intro: st.season.round === 0 });
      const w = await save(ui, env, k.state, 'kickoff');
      if (w === 'moved') { at = 'hub'; continue; }
      k.intent.context.career.slot = env.slot;
      if (k.intent.config.options) k.intent.config.options.replay = prefs.replay;
      leave(ui, env);
      return k.intent;
    } else if (at === 'player') {
      const v = await careerPlayer(ui, { state: st, focus, onDrill: (id) => saveSoft(ui, env, setDrill(env.state, id)) });
      focus = null;
      if (tab(v)) { at = tab(v); continue; }
      if (v === 'back') { at = 'hub'; continue; }
      if (!v) return null;
      if (v.act === 'spend') { const r = spendAp(st, v.pts); if (r.ok) { saveSoft(ui, env, r.state); toast(ui, t('career.me.spent', { n: v.pts.reduce((a, b) => a + b, 0) }), 'good'); } }
      else if (v.act === 'reset') { const r = resetAp(st); if (r.ok) { saveSoft(ui, env, r.state); toast(ui, t('career.me.back', { n: r.back })); } else toast(ui, t(r.code === 'poor' ? 'career.me.poor' : 'career.me.empty'), 'bad'); }
      else if (v.act === 'train') {
        const r = buyTraining(st);
        focus = 'train';
        if (r.ok) { saveSoft(ui, env, r.state); const up = r.train.filter((x) => x.up); toast(ui, up.length ? up.map((x) => t('career.note.attr', { attr: attrName(x.attr) })).join(', ') : t('career.me.trained'), 'good'); }
      } else if (v.act === 'look') {
        const x = await careerLook(ui, { state: st });
        focus = 'look';
        if (x) {
          const b = x.look.boots !== st.me.look.boots ? buyBoots(st, x.look.boots) : { ok: true, state: st };
          if (b.ok) saveSoft(ui, env, setLook(b.state, x.look));
        }
      }
    } else if (at === 'league') {
      const v = await careerLeague(ui, { state: st, page });
      page = 'table';
      if (tab(v)) { at = tab(v); continue; }
      if (v === 'back') { at = 'hub'; continue; }
      if (!v) return null;
      if (v.act === 'news') { page = 'news'; await careerNews(ui, { article: st.news[v.index], me: st.me, view: true }); }
    } else if (at === 'end') {
      const v = await careerSeasonEnd(ui, { state: st, fresh });
      fresh = false;
      if (!v) return null;
      if (v === 'hub') { at = 'hub'; continue; }
      const x = acceptOffer(st, v.index);
      const stop = !!st.opts.stopNews;
      let wrote = null;
      const s = await careerSign(ui, { me: x.state.me, sign: x.sign, canBack: true, stop, onStamp: () => { wrote = save(ui, env, x.state, 'season'); } });
      if (s !== 'ok') { if (s === 'back') continue; return null; }
      await wrote;
      if (x.bank && x.bank.levels.length) toast(ui, t('career.note.bank'), 'good');
      await careerNews(ui, { article: x.article, me: x.state.me, stop });
      fresh = true;
      at = 'pre';
    } else return null;
  }
}

/** 메뉴의 "도전 모드" → Intent | null. seed = 시험대가 새 선수의 시드를 정할 때 */
export async function runCareer(ui, { seed = null } = {}) {
  const env = await open(ui);
  for (;;) {
    const slots = env.store.slots();
    const looks = {};
    for (const n of [1, 2, 3]) {
      if (!slots[n]) continue;
      const r = await env.store.read(idOf(n));                // 칸의 얼굴. 못 읽어도 요약은 보인다
      if (r.ok && r.doc && r.doc.me) looks[n] = { look: r.doc.me.look, h: r.doc.me.h, w: r.doc.me.w };
    }
    const first = [1, 2, 3].find((n) => slots[n]) || 1;
    const v = await careerSlots(ui, { slots, looks, backend: env.store.backend, focus: env.slot && slots[env.slot] ? env.slot : first });
    if (!v || v.act === 'back') { leave(ui, env); return null; }
    let at = 'hub';
    if (v.act === 'delete') {
      const yes = await ui.confirm({ title: t('career.slot.delete'), body: t('career.slot.delete.body', { name: slots[v.slot].name }), yes: t('career.slot.delete.yes'), no: t('career.slot.delete.no') });
      if (yes) await env.store.remove(idOf(v.slot));
      continue;
    }
    if (v.act === 'new') { if (!(await create(ui, env, v.slot, seed))) continue; at = 'pre'; } else if (!(await load(ui, env, v.slot))) continue;
    const intent = await play(ui, env, at);
    if (intent) return intent;
  }
}

/** 도전 모드의 경기가 끝난 뒤 (flow.afterMatch) → Intent. toMenu = 도전 모드를 떠날 때 가는 곳 */
export async function afterCareer(ui, summary, intent, toMenu = () => runFlow(ui, 'menu')) {
  const env = await open(ui);
  const c = intent && intent.context && intent.context.career;
  if (c && (!env.state || env.state.seed !== c.seed)) await load(ui, env, c.slot || env.slot || 1);
  let next = null;
  if (c && env.state && env.state.seed === c.seed) {
    const r = summary ? applySummary(env.state, summary, c) : applyForfeit(env.state, c);
    let at = 'hub';
    if (r.ok) {
      const w = await save(ui, env, r.state);                 // 화면보다 먼저. 여기서 창을 닫아도 결과가 남는다
      if (w !== 'moved') {
        for (const n of r.report.notes) if (n.vars && n.vars.attr) n.vars.attr = attrName(n.vars.attr);
        const v = await careerPost(ui, { state: env.state, report: r.report });
        at = v === 'next' ? 'pre' : v === 'end' ? 'end' : 'hub';
      }
    }
    next = await play(ui, env, at);
  }
  return next || (await runCareer(ui)) || toMenu();
}

/** 지금 열린 선수의 문서 (시험대가 읽는다) */
export function careerState(ctx) { const env = envs.get(ctx); return env ? env.state : null; }
