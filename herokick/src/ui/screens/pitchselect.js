// src/ui/screens/pitchselect.js — 경기장 고르기 + 경기 설정 (ARCHITECTURE 1.10 · 3.2절, BRIEF 7장). 담당 ui.
// 여덟 경기장(과 무작위) 카드, 고른 경기장의 설명, 경기 시간 · 난이도. params = { pick, watch, n, total }.
// pick 의 pitch · half · diff 를 그 자리에서 고친다. → 'start' | '' (뒤로)

import { t } from '../text.js';
import { BALANCE } from '../../data/index.js';
import { cleanText } from '../hud.js';

const HALVES = (BALANCE.match.halfOptions || [60, 120, 180]).slice();

/** 카드의 작은 그림: 하늘 띠 + 바닥 두 색 + 선 색 */
export function swatchBackground(pitch) {
  const look = pitch.look || {};
  const sky = (look.sky && (look.sky.horizon || look.sky.top)) || '#334';
  const g = (look.ground && look.ground.colors) || ['#3a6', '#295'];
  return `linear-gradient(180deg, ${sky} 0 30%, ${g[0]} 30% 64%, ${g[1] || g[0]} 64% 100%)`;
}

export function halfLabel(s) {
  return s % 60 === 0 ? t('opt.halfValue', { m: s / 60 }) : t('opt.halfSec', { s });
}

function renderDetail(kit, box, pitch) {
  box.textContent = '';
  if (!pitch) {
    kit.el('div', 'ui-detail-head', box).appendChild(kit.el('span', 'ui-detail-name', null, t('pitch.random')));
    kit.el('div', 'ui-detail-desc', box, t('pitch.randomDesc'));
    return;
  }
  const head = kit.el('div', 'ui-detail-head', box);
  head.style.borderLeftColor = (pitch.look && pitch.look.lineColor) || '#fff';
  kit.el('span', 'ui-detail-name', head, cleanText(pitch.name));
  kit.el('span', 'ui-detail-en', head, cleanText(pitch.surface || ''));
  if (pitch.desc) kit.el('div', 'ui-detail-desc', box, cleanText(pitch.desc));
  if (pitch.tip) kit.el('div', 'ui-detail-tip', box, cleanText(pitch.tip));
}

function teamChip(kit, parent, data, id) {
  let team = null;
  try { team = data.getTeam(id); } catch { team = { name: id, colors: {} }; }
  const chip = kit.el('span', 'ui-chip', parent, cleanText(team.name));
  chip.style.borderColor = (team.colors && team.colors.primary) || '#888';
}

export default function pitchselect(ui, params = {}) {
  const data = ui.ctx.data;
  const pick = params.pick || {};
  const pitches = data.listPitches();
  const diffs = Object.keys(BALANCE.ai.difficulty);
  const spec = {
    name: 'pitchselect',
    cls: 'ui-wide ui-pick',
    step: params.n ? t('pick.step', { n: params.n, total: params.total || params.n }) : null,
    title: t('pitch.title'),
    back: '',
  };
  spec.build = (panel, kit) => {
    if (pick.home && pick.away) {
      const vs = kit.el('div', 'ui-matchup', panel);
      teamChip(kit, vs, data, pick.home);
      kit.el('span', 'ui-matchup-vs', vs, 'VS');
      teamChip(kit, vs, data, pick.away);
    }
    const cols = kit.el('div', 'ui-cols', panel);
    const grid = kit.el('div', 'ui-grid ui-grid-3', cols);
    const side = kit.el('div', 'ui-side', cols);
    const detail = kit.el('div', 'ui-detail ui-detail-short', side);
    const choices = [...pitches, null];
    const byId = new Map(choices.map((p) => [p ? p.id : 'random', p]));
    const cards = new Map();
    let startIndex = -1;
    // 카드에 올라가면 설명만 보여 주고(미리 보기), 정하면(Enter · 누름) 그 경기장을 고르고 "경기 시작" 으로 옮겨 간다.
    const markPicked = () => { for (const [id, card] of cards) card.classList.toggle('ui-picked', id === pick.pitch); };
    const showPicked = () => renderDetail(kit, detail, byId.get(pick.pitch) ?? null);
    for (const pitch of choices) {
      const card = kit.el('div', 'ui-card ui-pitch-card', grid);
      const sw = kit.el('div', 'ui-swatch', card);
      if (pitch) sw.style.background = swatchBackground(pitch);
      else sw.classList.add('ui-swatch-random');
      kit.el('div', 'ui-card-name', card, pitch ? cleanText(pitch.name) : t('pitch.random'));
      const id = pitch ? pitch.id : 'random';
      cards.set(id, card);
      const i = kit.item(card, {
        sfx: 'ui_ok',
        onFocus: () => renderDetail(kit, detail, pitch),
        onActivate: () => { pick.pitch = id; markPicked(); kit.sfx('ui_ok'); kit.focus(startIndex); return undefined; },
      });
      if (pick.pitch === id) spec.focus = i;
    }
    if (!byId.has(pick.pitch)) pick.pitch = pitches[0].id;
    markPicked();
    showPicked();
    const opts = kit.el('div', 'ui-list ui-options', side);
    kit.row(opts, {
      kind: 'choice', label: t('opt.half'), value: HALVES.includes(pick.half) ? pick.half : HALVES[1] || HALVES[0],
      options: HALVES.map((s) => ({ value: s, label: halfLabel(s) })), onChange: (v) => { pick.half = v; }, onFocus: showPicked,
    });
    if (!HALVES.includes(pick.half)) pick.half = HALVES[1] || HALVES[0];
    kit.row(opts, {
      kind: 'choice', label: t('opt.diff'), value: diffs.includes(pick.diff) ? pick.diff : 'normal',
      options: diffs.map((d) => ({ value: d, label: BALANCE.ai.difficulty[d].name || d })), onChange: (v) => { pick.diff = v; }, onFocus: showPicked,
    });
    const buttons = kit.el('div', 'ui-btnrow', side);
    // 카드 밖(설정 줄 · 단추)으로 나가면 고른 경기장의 설명으로 돌아간다
    kit.row(buttons, { kind: 'button', label: t('common.back'), value: '', sfx: 'ui_back', onFocus: showPicked });
    startIndex = kit.row(buttons, { kind: 'button', label: t('common.start'), value: 'start', cls: 'ui-btn-go', sfx: 'ui_start', onFocus: showPicked });
  };
  return ui.screen(spec);
}
