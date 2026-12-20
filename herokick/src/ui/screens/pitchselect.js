// src/ui/screens/pitchselect.js — 경기장 고르기 (ARCHITECTURE 1.10 · 3.2절, GDD 15 · 16.1). 담당 ui.
// 여덟 경기장(과 무작위)의 그림 카드와 고른 경기장의 큰 그림 · 설명 · 플레이 팁. params = { pick, n, total }.
// pick.pitch 를 그 자리에서 고친다. → 'next' | '' (뒤로). 경기 시간 · 난이도 같은 설정은 다음 화면(matchoptions).

import { t, clean as cleanText } from '../text.js';
import { teamInfo } from './teamselect.js';

/** 카드의 작은 그림: 하늘 띠 + 바닥 두 색 */
export function swatchBackground(pitch) {
  const look = pitch.look || {};
  const sky = (look.sky && (look.sky.horizon || look.sky.top)) || '#334';
  const g = (look.ground && look.ground.colors) || ['#3a6', '#295'];
  return `linear-gradient(180deg, ${sky} 0 30%, ${g[0]} 30% 64%, ${g[1] || g[0]} 64% 100%)`;
}

export function halfLabel(s) {
  return s % 60 === 0 ? t('opt.halfValue', { m: s / 60 }) : t('opt.halfSec', { s });
}

function renderDetail(kit, box, pitch, ui) {
  box.textContent = '';
  // 큰 그림 한 장 (ui/pitch_<id>.webp). 그림이 없으면 하늘 · 바닥 색 띠가 그대로 보인다
  const view = kit.el('div', 'ui-pitch-view' + (pitch ? '' : ' ui-swatch-random'), box);
  if (pitch) {
    view.style.background = swatchBackground(pitch);
    if (ui.kx) ui.kx.img(ui.ctx, `ui/pitch_${pitch.id}.webp`, 'ui-swatch-img', view);
  }
  const head = kit.el('div', 'ui-detail-head', box);
  if (!pitch) {
    kit.el('span', 'ui-detail-name', head, t('pitch.random'));
    kit.el('div', 'ui-detail-desc', box, t('pitch.randomDesc'));
    return;
  }
  kit.el('span', 'ui-detail-name', head, cleanText(pitch.name));
  kit.el('span', 'ui-detail-en', head, cleanText(pitch.surface || ''));
  if (pitch.desc) kit.el('div', 'ui-detail-desc', box, cleanText(pitch.desc));
  if (pitch.tip) kit.el('div', 'ui-detail-tip', box, cleanText(pitch.tip));
}

/** 두 팀 이름 띠 ("대한민국 VS 프랑스") — 고르기 값(나라 · 드림팀 · 무작위) 그대로 받는다 */
export function matchupEl(kit, parent, ui, home, away, dreams) {
  const vs = kit.el('div', 'ui-matchup', parent);
  for (const [i, v] of [home, away].entries()) {
    const info = teamInfo(ui.ctx.data, v, dreams);
    const chip = kit.el('span', 'ui-chip', vs, info.name);
    if (info.colors) chip.style.borderColor = info.colors.primary;
    if (ui.kx) chip.prepend(ui.kx.crest(ui.ctx, info.kind === 'nation' ? info.value : null, info.colors, null));
    if (i === 0) kit.el('span', 'ui-matchup-vs', vs, 'VS');
  }
  return vs;
}

export default function pitchselect(ui, params = {}) {
  const data = ui.ctx.data;
  const pick = params.pick || { pitch: 'grass' };
  const pitches = data.listPitches();
  const spec = {
    name: 'pitchselect',
    cls: 'ui-wide ui-pick',
    step: params.n ? t('pick.step', { n: params.n, total: params.total || params.n }) : null,
    title: t('pitch.title'),
    back: '',
  };
  spec.build = (panel, kit) => {
    if (pick.home && pick.away) matchupEl(kit, panel, ui, pick.home, pick.away, params.dreams);
    const cols = kit.el('div', 'ui-cols', panel);
    const grid = kit.el('div', 'ui-grid ui-grid-3', cols);
    const detail = kit.el('div', 'ui-detail ui-detail-pitch', cols);
    const choices = [...pitches, null];
    const ids = choices.map((p) => (p ? p.id : 'random'));
    if (!ids.includes(pick.pitch)) pick.pitch = pitches[0].id;
    const cards = [];
    for (const pitch of choices) {
      const id = pitch ? pitch.id : 'random';
      const card = kit.el('div', 'ui-card ui-pitch-card', grid);
      const sw = kit.el('div', 'ui-swatch', card);
      if (pitch) {
        sw.style.background = swatchBackground(pitch);
        if (ui.kx) ui.kx.img(ui.ctx, `ui/pitch_${pitch.id}_s.webp`, 'ui-swatch-img', sw);
      } else sw.classList.add('ui-swatch-random');
      kit.el('div', 'ui-card-name', card, pitch ? cleanText(pitch.name) : t('pitch.random'));
      cards.push(card);
      // 카드에 올라가면 설명을 보여 주고 그 경기장을 고른다. 정하면(Enter · 누름) 다음 화면으로.
      const i = kit.item(card, {
        key: id, tapFirst: true, sfx: 'ui_ok',
        onFocus: () => {
          pick.pitch = id;
          for (const c of cards) c.classList.toggle('ui-picked', c === card);
          renderDetail(kit, detail, pitch, ui);
        },
        onActivate: () => 'next',
      });
      if (pick.pitch === id) spec.focus = i;
    }
    const buttons = kit.el('div', 'ui-btnrow', panel);
    kit.row(buttons, { kind: 'button', label: t('common.back'), value: '', sfx: 'ui_back' });
    kit.row(buttons, { kind: 'button', label: t('common.next'), value: 'next', cls: 'ui-btn-go' });
    renderDetail(kit, detail, pitches.find((p) => p.id === pick.pitch) || null, ui);
  };
  return ui.screen(spec);
}
