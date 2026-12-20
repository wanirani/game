// src/ui/screens/vs.js — VS 화면 (GDD 16.1 "옵션 → VS → 경기"). 담당 ui.
// 팀 색 두 쪽 위에 두 팀의 문장 · 이름 · 주장 흉상 · 다섯 영웅(초상 · 역할 · 주장), 아래에 경기장 · 난이도 · 경기 시간. 잠시 뒤 저절로 시작한다(막대가 줄어든다).
// params = { intent, auto = true, n, total } → 'go' | '' (뒤로: 경기 설정으로)

import { t, clean as cleanText } from '../text.js';
import { BALANCE } from '../../data/index.js';
import { halfLabel } from './pitchselect.js';

const AUTO_MS = 5000;
const ROLES = ['GK', 'DF', 'MF', 'FW', 'FW'];

/** config 의 home · away (나라 id 또는 CustomLineup) → { name, colors, lineup, captain } */
export function sideOf(data, side) {
  try {
    const r = data.resolveTeam(side);
    return { name: cleanText(r.name), colors: r.colors, lineup: r.slots.map((s) => s.heroId), captain: r.captain };
  } catch {
    return { name: String(side && side.name ? side.name : side), colors: { primary: '#888', secondary: '#444', accent: '#fff' }, lineup: [], captain: null };
  }
}

/** 한 팀: 주장 흉상(금박 틀) · 문장 · 이름 판 · 주장 이름(붓글씨 — 영웅은 금박) · 다섯 영웅. id = 나라 id | null (드림팀) */
function teamPanel(kit, parent, ui, info, tag, right, id) {
  const K = ui.kx;
  const box = kit.el('div', 'ui-vs-team' + (right ? ' ui-vs-right' : ''), parent);
  const top = kit.el('div', 'ui-vs-top', box);
  if (K) K.bust(ui, info.captain, info.colors, top);
  const idBox = kit.el('div', 'ui-vs-id', top);
  if (K) K.crest(ui.ctx, id, info.colors, idBox, true);
  const head = kit.el('div', 'ui-vs-head', idBox);
  kit.el('span', 'ui-vs-name', head, info.name);
  if (tag) kit.el('span', 'ui-tag', head, tag);
  const nameOf = (hid) => { try { return cleanText(ui.ctx.data.getHero(hid).name); } catch { return hid; } };
  if (info.captain) kit.el('div', 'ui-vs-cap', idBox, nameOf(info.captain));
  const row = kit.el('div', 'ui-vs-heroes', box);
  info.lineup.forEach((hid, i) => {
    const cell = kit.el('div', 'ui-vs-hero', row);
    cell.appendChild(ui.portrait(hid, 56, { colors: info.colors }, ROLES[i]));
    kit.el('div', 'ui-vs-hname', cell, nameOf(hid));
    const tags = kit.el('div', 'ui-vs-tags', cell);
    kit.el('span', 'ui-tag ui-tag-role', tags, t('role.' + ROLES[i]));
    if (hid === info.captain) kit.el('span', 'ui-tag ui-tag-captain', tags, t('team.captain'));
  });
}

export default function vs(ui, params = {}) {
  const data = ui.ctx.data;
  const cfg = (params.intent && params.intent.config) || { home: 'kor', away: 'fra', pitch: 'grass', halfSeconds: 120, difficulty: 'normal', humans: [{ team: 0 }] };
  const home = sideOf(data, cfg.home);
  const away = sideOf(data, cfg.away);
  const humanTeams = (cfg.humans || []).map((h) => h.team);
  const tagOf = (i) => (humanTeams.includes(i) ? t('vs.you') : t('vs.cpu'));
  let pitchName = cfg.pitch;
  try { pitchName = cleanText(data.getPitch(cfg.pitch).name); } catch { pitchName = String(cfg.pitch); }
  const diff = Array.isArray(cfg.difficulty) ? cfg.difficulty[humanTeams.includes(1) ? 0 : 1] : cfg.difficulty;
  const diffName = (BALANCE.ai.difficulty[diff] && BALANCE.ai.difficulty[diff].name) || diff;
  let timer = 0;
  let raf = 0;
  const spec = {
    name: 'vs',
    cls: 'ui-vs',
    step: params.n ? t('pick.step', { n: params.n, total: params.total || params.n }) : null,
    back: '',
    focusKey: 'go',
  };
  spec.build = (panel, kit) => {
    // 뒤: ui/bg_vs.webp 위에 팀 색 두 쪽 (번개를 따라 62% → 38% 로 비스듬히 가른다 — css)
    if (ui.kx) ui.kx.art(ui.ctx, kit.root, 'vs');
    for (const [i, s] of [home, away].entries()) kit.el('div', 'ui-vs-half' + (i ? ' ui-vs-half-r' : ''), kit.root).style.setProperty('--c1', s.colors.primary);
    const idOf = (v) => (typeof v === 'string' ? v : null);
    const stage = kit.el('div', 'ui-vs-stage', panel);
    teamPanel(kit, stage, ui, home, tagOf(0), false, idOf(cfg.home));
    kit.el('div', 'ui-vs-mark', stage, 'VS');
    teamPanel(kit, stage, ui, away, tagOf(1), true, idOf(cfg.away));
    const info = kit.el('div', 'ui-vs-info', panel);
    kit.el('span', 'ui-chip', info, t('vs.pitch', { name: pitchName }));
    if (humanTeams.length) kit.el('span', 'ui-chip', info, t('vs.diff', { name: diffName }));
    kit.el('span', 'ui-chip', info, halfLabel(cfg.halfSeconds || 120));
    // 양 팀에 같은 영웅이 있어도 된다 (ARCHITECTURE 4.x 드림팀 규칙) — 헷갈리지 않게 그 규칙을 알린다
    if (home.lineup.some((id) => away.lineup.includes(id))) kit.el('div', 'ui-note ui-vs-same', panel, t('vs.sameHero'));
    const bar = kit.el('div', 'ui-bar ui-vs-bar', panel);
    const fill = kit.el('div', 'ui-bar-fill', bar);
    const buttons = kit.el('div', 'ui-btnrow ui-btnrow-center', panel);
    kit.row(buttons, { kind: 'button', key: 'back', label: t('common.back'), value: '', sfx: 'ui_back' });
    kit.row(buttons, { kind: 'button', key: 'go', label: t('vs.go'), value: 'go', main: true, cls: 'ui-btn-go', sfx: 'ui_start' });
    if (params.auto === false || typeof requestAnimationFrame !== 'function') { fill.style.transform = 'scaleX(1)'; return; }
    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const tickBar = () => {
      if (!kit.alive()) return;
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      fill.style.transform = `scaleX(${Math.max(0, 1 - (now - t0) / AUTO_MS).toFixed(3)})`;
      raf = requestAnimationFrame(tickBar);
    };
    raf = requestAnimationFrame(tickBar);
    timer = setTimeout(() => { if (kit.alive()) { kit.sfx('ui_start'); kit.close('go'); } }, AUTO_MS);
  };
  return ui.screen(spec).finally(() => { clearTimeout(timer); if (raf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(raf); });
}
