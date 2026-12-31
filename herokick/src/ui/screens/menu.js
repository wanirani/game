// src/ui/screens/menu.js — 메인 메뉴 (GDD 16.1 의 모드 차례, 새 모습은 docs/UI_KIT.md). 담당 ui.
//# allFunctionsCalledOnLoad
// 밤의 경기장 앞에 선 영웅 한 사람: 줄을 고르면 그 모드의 영웅이 선 칸이 열리고 나머지 다섯은 흑백 조각으로 접힌다.
// 줄마다 내 기록이 붙는다. 아래의 작은 셋은 설정 · 조작법 · 타이틀로. params.focus = 처음 고를 줄(마지막에 다녀온 모드) → 고른 이름 | 'title' (뒤로)
// 손가락: 누르면 고르고, 누른 채 끌면 훑고, 고른 줄에서 떼면 들어간다. 줄 밖에서 떼면 고르기만 한다. 마우스는 올리면 고르고 누르면 들어간다.

import { t, clean } from '../text.js';
import { BALANCE } from '../../data/index.js';
import { el, px, anim, nameLines, TAN, MAIN_HEROES, grayPath, menuPath, nightPath, warmIdle, warmHero, calmMode } from '../stagekit.js';
import { warmMode } from '../flow.js';
import '../text_menu.js';

/** [돌려줄 이름, 글, 기록을 만드는 함수] */
const MODES = [
  ['quick', 'menu.quick', (r) => (r.wins + r.losses ? t('menu.rec.wl', { w: r.wins, l: r.losses }) : '')],
  ['career', 'menu.career', (r) => (r.season ? t(r.season.end ? 'menu.rec.seasonEnd' : 'menu.rec.season', r.season) : '')],
  ['cup', 'menu.cup', (r) => (r.cup && !r.cup.done ? t('menu.rec.round', r.cup) : r.cups ? t('menu.rec.cups', { n: r.cups }) : '')],
  ['dream', 'menu.dream', (r) => t('menu.rec.of', { n: r.dreams, total: 3 })],
  ['practice', 'menu.practice', (r) => t('menu.rec.of', { n: r.drills, total: DRILL_COUNT })],
  ['watch', 'menu.watch', () => ''],
];
const TOOLS = [['settings', 'menu.settings'], ['help', 'menu.help'], ['title', 'menu.toTitle']];
const DRILL_COUNT = 12;
const N = MODES.length;

/**
 * 저장소 → 줄마다의 기록 { wins, losses, cups, cup: { team, round, done } | null, drills, dreams, season: { n, round, end } | null }.
 * 모드 화면과 같은 검사를 거친다: 저장이 있을 때만 그 모드의 로직(tournament · practice · dreamteam · 도전 모드의 저장소)을 받아 읽고, 그쪽이 버리는 저장은 세지 않는다
 */
export async function menuRecords(ctx) {
  const save = ctx.save;
  const out = { wins: 0, losses: 0, cups: 0, cup: null, drills: 0, dreams: 0, season: null };
  if (!save) return out;
  const nations = new Set(ctx.data ? ctx.data.listTeams().map((x) => x.id) : []);
  const count = (v) => (Number.isInteger(v) && v > 0 && v < 1e6 ? v : 0);
  const rec = save.get('records', null);
  const teams = rec && rec.teams && typeof rec.teams === 'object' && !Array.isArray(rec.teams) ? rec.teams : {};
  for (const [id, r] of Object.entries(teams)) {
    if (!nations.has(id) || !r || typeof r !== 'object') continue;
    out.wins += count(r.w); out.losses += count(r.l); out.cups += count(r.cups);
  }
  const has = (key) => save.get(key, null) !== null;
  const dreamKeys = [0, 1, 2].filter((i) => has('dream.' + i));
  const [T, P, D] = await Promise.all([
    has('cup') ? import('../tournament.js').catch(() => null) : null,
    has('practice') ? import('../practice.js').catch(() => null) : null,
    dreamKeys.length ? import('../dreamteam.js').catch(() => null) : null,
  ]);
  const cup = T ? T.loadCup(save) : null;
  if (cup) {
    let team = cup.human;
    try { team = clean(ctx.data.getTeam(cup.human).name); } catch { team = String(cup.human); }
    const rounds = BALANCE.modes.cup.rounds;
    out.cup = { team, round: cup.champion ? rounds[rounds.length - 1] : (rounds[cup.round] || rounds[rounds.length - 1]), done: !!cup.champion };
  }
  if (P) out.drills = P.practiceDoneCount(save);
  if (D) out.dreams = D.listDreams(save).filter(Boolean).length;
  return out;
}

/** 도전 모드에서 마지막으로 뛴 선수의 시즌 → { n, round, end } | null(칸이 모두 비었다) | undefined(모른다). 칸 요약만 본다 (문서를 여는 것은 그 모드의 일이다) */
async function careerRecord(ctx) {
  try {
    const [{ gameStore }, { goodSummary }, { roundCountOf }] = await Promise.all([import('../../core/store_wire.js'), import('../../core/store_migrate.js'), import('../career_view.js')]);
    const { store } = await gameStore(ctx);
    const slots = Object.values(store.slots());
    if (!slots.some(Boolean)) return null;
    const last = slots.filter(goodSummary).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))[0];
    return last ? { n: last.season, round: last.round + 1, end: last.round >= roundCountOf(last.tier) } : undefined;
  } catch { return undefined; }
}

/**
 * 첫 줄의 안내 (POLISH_SPEC 7.3): 아무 기록도 없으면 빠른 대전에, 빠른 대전만 해 본 사람이면 도전 모드에 한 줄. 아니면 null.
 * r = menuRecords 의 것 + season (도전 모드의 칸: null = 모두 비었다, undefined = 아직 모른다)
 */
export function firstLine(id, r) {
  if (!r || r.season !== null) return null;
  const played = r.wins + r.losses;
  if (id === 'quick' && !played && !r.cups && !r.cup && !r.drills && !r.dreams) return 'menu.first.quick';
  return id === 'career' && played ? 'menu.first.career' : null;
}

export default function menu(ui, params = {}) {
  let draw = null;                                       // 크기가 바뀌면 다시 놓는다
  return ui.screen({
    k2: 'picture', name: 'menu', cls: 'k2-main', back: 'title', tint: 'kor',
    strike: (v) => { const m = MODES.find((x) => x[0] === v); return m ? { hero: MAIN_HEROES[v], name: t(m[1]) } : null; },
    shown: () => warmIdle(ui.ctx, () => !ui.ctx.match, warmMode),
    onNav: (dir, kit) => {                               // 아래의 셋은 옆으로 놓여 있다: 좌우로도 오간다
      const at = kit.rows.at;
      if (at < N || (dir !== 'left' && dir !== 'right')) return false;
      const to = at + (dir === 'left' ? -1 : 1);
      if (to >= N && to < N + TOOLS.length) kit.rows.choose(to);
      return true;
    },
    build(s, kit) {
      const ctx = ui.ctx;
      kit.bg('night');
      // ── 그림: 흑백 조각 여섯 · 열린 칸 · 그 앞의 영웅 · 공 ──
      const deck = el('div', 'k2-main-deck', s);
      const grays = MODES.map(([id]) => { const b = el('div', 'k2-bl k2-gray', deck); kit.pic(el('div', 'k2-in', b), grayPath(MAIN_HEROES[id])); return b; });
      const slab = el('div', 'k2-bl k2-slab', deck), paint = el('div', 'k2-paint', el('div', 'k2-in', slab));
      el('div', 'k2-lit', slab);
      const flash = el('div', 'k2-flash', slab);
      const he = el('div', 'k2-bl k2-hero', deck), inn = el('div', 'k2-in', he), him = el('img', null, inn);
      him.alt = ''; him.draggable = false;
      el('div', 'k2-hero-foot', inn);
      const ball = kit.pic(s, menuPath('ball.webp'), 'k2-main-ball');
      const logo = kit.pic(s, menuPath('logo.webp'), 'k2-main-logo');
      logo.alt = t('title.name');
      const info = el('div', 'k2-main-info', s), who = el('div', 'k2-main-who', info), desc = el('p', null, info);
      // ── 줄 ──
      const list = el('nav', 'k2-main-list', s), cur = el('div', 'k2-main-cur', list);
      el('i', null, cur);
      const tools = el('div', 'k2-main-tools', s);
      const g = kit.rows = kit.group(list, { axis: 'y', follow: true, wrap: true, onPick: (i, it, quiet) => draw(i, quiet) });
      const recs = [];
      const add = (id, key, node) => { node.dataset.label = t(key); return kit.item(node, { group: g, key: id, value: id, manual: true, main: id === 'quick', ...(id === 'title' ? { how: 'back', sfx: 'ui_back' } : null) }); };
      const rows = MODES.map(([id, key]) => { const b = el('button', 'k2-main-row', list); el('span', 'k2-main-lb k2-cut', b, t(key)); recs.push(el('span', 'k2-main-rec', b)); add(id, key, b); return b; });
      const small = TOOLS.map(([id, key]) => { const b = el('button', 'k2-main-tool', tools, t(key)); add(id, key, b); return b; });
      const all = [...rows, ...small];
      // 기록은 화면을 막지 않는다: 새 화면이 보이기 전에 오면 함께, 늦으면 온 대로
      let r = null;
      const fill = () => { MODES.forEach(([, , f], i) => { recs[i].textContent = f(r); }); if (g.at >= 0) tell(g.at); };
      kit.waitFor(menuRecords(ctx).then((x) => { r = { ...x, season: r ? r.season : undefined }; if (kit.live) fill(); }));
      careerRecord(ctx).then((x) => { if (x === undefined) return; if (r) { r.season = x; if (kit.live) fill(); } else r = { season: x }; });

      let open = 0;                                      // 열린 칸 (아래의 셋을 고른 동안에는 마지막 모드의 칸이 어두워져 남는다)
      const tell = (i) => {
        const id = i < N ? MODES[i][0] : TOOLS[i - N][0];
        desc.textContent = id === 'cup' && r && r.cup ? t(r.cup.done ? 'menu.short.cupDone' : 'menu.short.cupNow', r.cup) : t(firstLine(id, r && r.dreams !== undefined ? r : null) || 'menu.short.' + id);
      };
      draw = (i, quiet) => {
        const { U, W, H, phone } = kit;
        const rest = i >= N, first = open;
        if (!rest) open = i;
        if (!rest && !quiet) { warmHero(ctx, MODES[i][0]); warmMode(MODES[i][0]); }
        all.forEach((b, k) => b.classList.toggle('k2-on', k === i));
        s.classList.toggle('k2-main-rest', rest);
        // 조각: 열린 칸은 넓고 나머지는 60u. 자리가 바뀐 조각은 미끄러진다
        const x0 = (phone ? 292 : 268) * U, shut = 60 * U, wide = W - x0 - shut * (N - 1) + 14 * U;
        const G = 1.06 * H, gy = 0.34 * H;
        let x = x0, X = x0;
        grays.forEach((b, k) => {
          const m = b.firstChild.firstChild, old = b._x;
          b._x = x;
          b.style.width = px(shut + 1); b.style.setProperty('--x', px(x));
          Object.assign(m.style, { width: px(G), height: px(G), top: px(gy - 0.34 * G), left: px(TAN * (H - gy) + shut / 2 - 0.5 * G) });
          if (!quiet && old !== undefined && Math.abs(old - x) > 0.5) anim(b, [{ transform: `translateX(${px(old)}) skewX(-16.699deg)` }, { transform: `translateX(${px(x)}) skewX(-16.699deg)` }], { duration: 200 });
          if (k === open) X = x;
          x += k === open ? wide : shut;
        });
        const hero = ctx.data.getHero(MAIN_HEROES[MODES[open][0]]);
        kit.tint(hero.team);
        for (const [b, w] of [[slab, wide], [he, wide + 40 * U]]) { b.style.setProperty('--x', px(X)); b.style.width = px(w); }
        kit.back(paint, nightPath(hero.team));
        const cy = 0.27 * H, l = X + TAN * (H - cy);
        kit.seat(him, hero.id, 1.26 * H, (l + Math.min(l + wide, W)) / 2 - X + 12 * U, cy);
        // 하얀 판: 줄에서는 비스듬한 끝, 아래의 셋에서는 그 글자 뒤에
        const b = all[i], ry = b.offsetTop + (rest ? tools.offsetTop - list.offsetTop : 0), rh = b.offsetHeight;
        const right = rest ? tools.offsetLeft + b.offsetLeft + b.offsetWidth : x0 + TAN * (H - (list.offsetTop + ry + rh));
        const to = `translate(${px(right)}, ${px(ry)})`, from = cur._t;
        cur._t = to;
        cur.style.height = px(rh); cur.style.transform = to; cur.style.setProperty('--w', px(b.offsetWidth));
        cur.classList.toggle('k2-main-tiny', rest);
        if (!quiet && from) anim(cur, [{ transform: from }, { transform: to }], { duration: 120 });
        // 글: 칭호 · 이름 · 한 줄 설명
        info.style.left = px(X + TAN * 110 * U + 26 * U); info.style.width = px(wide - TAN * 110 * U - 44 * U);
        who.textContent = '';
        if (!rest) { el('span', null, who, clean(hero.title)); nameLines(who, 'b', 'k2-cut', clean(hero.name)); }
        tell(i);
        const bx = X + wide - (phone ? 138 : 158) * U;
        ball.style.left = px(bx);
        desc.style.maxWidth = px(Math.min(222 * U, bx + (phone ? 12 : 26) * U - parseFloat(info.style.left)));      // 공 앞에서 줄을 바꾼다
        if (quiet || rest || (first === i && !s.dataset.rest)) { s.dataset.rest = rest ? '1' : ''; return; }
        s.dataset.rest = '';
        if (!calmMode(ctx)) anim(flash, [{ opacity: 1 }, { opacity: 0 }], { duration: 170, easing: 'ease-out' });
        if (him.style.opacity !== '0') anim(him, [{ translate: px(120 * U), scale: 1.06, opacity: 0 }, { opacity: 1, offset: 0.3 }, { translate: '0px', scale: 1 }], { duration: 240, delay: 20 });
        anim(ball, [{ translate: `${px(-150 * U)} ${px(-60 * U)}`, scale: 0.3, rotate: '-160deg' }, { translate: '0px 0px', scale: 1, rotate: '0deg' }], { duration: 260, delay: 60 });
        anim(info, [{ opacity: 0, translate: px(24 * U) }, { opacity: 1, translate: '0px' }], { duration: 180, delay: 70 });
      };
      kit.onLay(() => { if (g.at >= 0) draw(g.at, true); });

      // ── 손가락 · 마우스 ──
      const under = (ev) => { const n = document.elementFromPoint(ev.clientX, ev.clientY); return all.indexOf(n && n.closest('.k2-main-row, .k2-main-tool')); };
      let down = null;
      s.addEventListener('pointerdown', (ev) => { if (ev.button > 0 || down !== null || !kit.alive()) return; const i = under(ev); if (i < 0) return; down = ev.pointerId; g.choose(i); });
      s.addEventListener('pointermove', (ev) => {
        if (!kit.alive()) return;
        if (down === ev.pointerId) { const i = under(ev); if (i >= 0) g.choose(i); return; }
        if (ev.pointerType === 'mouse' && down === null && ui._moved(kit.c, ev)) { const i = under(ev); if (i >= 0 && i !== g.at) g.choose(i); }
      });
      s.addEventListener('pointerup', (ev) => { if (down !== ev.pointerId) return; down = null; if (under(ev) === g.at) kit.fire(g.items[g.at]); });
      s.addEventListener('pointercancel', (ev) => { if (down === ev.pointerId) down = null; });

      // ── 들머리 ──
      [...grays, slab, he].forEach((b, i) => kit.enter(b, 'pic', i));
      rows.forEach((b, i) => kit.enter(b, 'row', i));
      for (const b of [cur, info, tools, logo]) kit.enter(b, 'fade');
      const at = kit.c.items.findIndex((x) => x.key === params.focus);
      g.choose(at >= 0 ? at : 0, true);
    },
  });
}
