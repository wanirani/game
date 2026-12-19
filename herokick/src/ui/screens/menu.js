// src/ui/screens/menu.js — 메인 메뉴 (GDD 16.1 의 모드 차례). 담당 ui.
// 빠른 대전 · 컵 대회(이어 하기) · 드림팀 · 수련 · 관전 · 설정 · 조작법 · 타이틀로. 오른쪽에 고른 줄의 설명과 내 기록.
// 기록은 저장소를 바로 읽는다(모드 모듈을 받지 않는다 — 타이틀까지의 양). → 고른 이름 | 'title' (뒤로)

import { t, clean } from '../text.js';
import { BALANCE } from '../../data/index.js';

const DRILL_COUNT = 10;

/** 저장소 → 메뉴의 기록 줄 { wins, losses, cups, cup: { team, round } | null, drills, dreams } */
export function menuRecords(ctx) {
  const save = ctx.save;
  const out = { wins: 0, losses: 0, cups: 0, cup: null, drills: 0, dreams: 0 };
  if (!save) return out;
  const rec = save.get('records', null);
  for (const r of Object.values((rec && rec.teams) || {})) {
    if (!r || typeof r !== 'object') continue;
    out.wins += r.w | 0; out.losses += r.l | 0; out.cups += r.cups | 0;
  }
  const cup = save.get('cup', null);
  if (cup && cup.kind === 'cup' && Array.isArray(cup.rounds)) {
    let team = cup.human;
    try { team = clean(ctx.data.getTeam(cup.human).name); } catch { team = String(cup.human); }
    const rounds = BALANCE.modes.cup.rounds;
    out.cup = { team, round: cup.champion ? rounds[rounds.length - 1] : (rounds[cup.round] || rounds[rounds.length - 1]) };
  }
  const pr = save.get('practice', null);
  if (pr && pr.drills && typeof pr.drills === 'object') out.drills = Object.values(pr.drills).filter((d) => d && d.done).length;
  for (let i = 0; i < 3; i++) if (save.get('dream.' + i, null)) out.dreams += 1;
  return out;
}

export default function menu(ui, params = {}) {
  const r = menuRecords(ui.ctx);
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
  let descEl = null;
  return ui.screen({
    name: 'menu',
    cls: 'ui-wide ui-menu',
    title: t('menu.title'),
    back: 'title',
    focusKey: params.focus,
    build: (panel, kit) => {
      const cols = kit.el('div', 'ui-cols', panel);
      const list = kit.el('div', 'ui-list ui-menu-list', cols);
      const side = kit.el('div', 'ui-detail ui-menu-side', cols);
      descEl = kit.el('div', 'ui-detail-desc ui-menu-desc', side);
      const recs = kit.el('div', 'ui-menu-recs', side);
      const line = (txt) => kit.el('div', 'ui-menu-rec', recs, txt);
      line(t('menu.rec.wl', { w: r.wins, l: r.losses }));
      line(t('menu.rec.cups', { n: r.cups }));
      if (r.cup) line(t('menu.rec.cupNow', { team: r.cup.team, round: r.cup.round }));
      line(t('menu.rec.practice', { n: r.drills, total: DRILL_COUNT }));
      line(t('menu.rec.dreams', { n: r.dreams }));
      for (const [value, key] of items) {
        kit.row(list, {
          kind: 'button', key: value, label: t(key), value, main: value === 'quick',
          sfx: value === 'title' ? 'ui_back' : 'ui_ok',
          onFocus: () => { descEl.textContent = t('menu.desc.' + (value === 'title' ? 'toTitle' : value)); },
        });
      }
    },
  });
}
