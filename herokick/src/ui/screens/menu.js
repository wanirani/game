// src/ui/screens/menu.js — 메인 메뉴 (GDD 16.1 의 모드 차례). 담당 ui.
// 빠른 대전 · 컵 대회(이어 하기) · 드림팀 · 수련 · 관전 · 설정 · 조작법 · 타이틀로. 왼쪽에 세로 목록 하나, 오른쪽에 고른 모드의 큰 그림 · 설명 · 내 기록.
// 기록은 모드 화면과 같은 검사를 거친다: 저장이 있을 때만 그 모드의 로직(tournament · practice · dreamteam)을 import() 로 받아
// loadCup · loadPracticeRecords · listDreams 로 읽는다(타이틀까지의 양은 그대로). → 고른 이름 | 'title' (뒤로)

import { t, clean } from '../text.js';
import { BALANCE } from '../../data/index.js';

const DRILL_COUNT = 10;

/** 저장소 → 메뉴의 기록 줄 { wins, losses, cups, cup: { team, round } | null, drills, dreams }. 모드 화면이 버리는 저장은 세지 않는다 */
export async function menuRecords(ctx) {
  const save = ctx.save;
  const out = { wins: 0, losses: 0, cups: 0, cup: null, drills: 0, dreams: 0 };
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
    out.cup = { team, round: cup.champion ? rounds[rounds.length - 1] : (rounds[cup.round] || rounds[rounds.length - 1]) };
  }
  if (P) out.drills = P.practiceDoneCount(save);
  if (D) out.dreams = D.listDreams(save).filter(Boolean).length;
  return out;
}

export default async function menu(ui, params = {}) {
  const r = await menuRecords(ui.ctx);
  const items = [
    ['quick', 'menu.quick'],
    ['cup', r.cup ? 'menu.cupResume' : 'menu.cup'],
    ['dream', 'menu.dream'],
    ['practice', 'menu.practice'],
    ['watch', 'menu.watch'],
    ['settings', 'menu.settings'],
    ['help', 'menu.help'],
    ['title', 'menu.toTitle'],
  ];
  const K = ui.kx;
  return ui.screen({
    name: 'menu',
    cls: 'ui-menu',
    title: t('menu.title'),
    back: 'title',
    focusKey: params.focus,
    build: (panel, kit) => {
      // 왼쪽: 모드 목록 하나. 줄 수(--n)와 차례(--i)로 CSS 가 줄 높이와 비스듬한 줄 맞춤을 정한다 — 모드가 늘면 줄이 낮아지고, 더 늘면 굴러간다
      const list = kit.el('div', 'ui-list ui-menu-list', panel);
      list.style.setProperty('--n', String(items.length));
      // 오른쪽: 고른 모드의 큰 그림(ui/bg_<모드>.webp) 아래에 이름 · 한 줄 설명 · 내 기록
      const side = kit.el('div', 'ui-menu-side', kit.root);
      const nameEl = kit.el('div', 'ui-menu-name', side);
      const descEl = kit.el('div', 'ui-menu-desc', side);
      const recs = kit.el('div', 'ui-menu-recs', side);
      const line = (txt) => kit.el('span', 'ui-menu-rec', recs, txt);
      line(t('menu.rec.wl', { w: r.wins, l: r.losses }));
      line(t('menu.rec.cups', { n: r.cups }));
      if (r.cup) line(t('menu.rec.cupNow', { team: r.cup.team, round: r.cup.round }));
      line(t('menu.rec.practice', { n: r.drills, total: DRILL_COUNT }));
      line(t('menu.rec.dreams', { n: r.dreams }));
      items.forEach(([value, key], i) => {
        kit.row(list, {
          kind: 'button', key: value, label: t(key), value, main: value === 'quick',
          sfx: value === 'title' ? 'ui_back' : 'ui_ok',
          onFocus: () => {
            nameEl.textContent = t(key);
            descEl.textContent = t('menu.desc.' + (value === 'title' ? 'toTitle' : value));
            if (K) K.art(ui.ctx, kit.root, value === 'title' ? '' : value);
          },
        });
        list.lastChild.style.setProperty('--i', String(i));
      });
    },
  });
}
