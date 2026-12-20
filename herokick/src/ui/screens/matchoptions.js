// src/ui/screens/matchoptions.js — 경기 설정 (GDD 16.2). 담당 ui.
// 경기 시간 · 난이도 · 해저드 · 기력 속도 · 기력 가득 시작 · 관전. 고른 줄의 설명을 아래에 보여 준다.
// params = { pick, dreams, n, total }. pick 을 그 자리에서 고친다. → 'next' | '' (뒤로)

import { t, clean as cleanText } from '../text.js';
import { BALANCE } from '../../data/index.js';
import { halfLabel, matchupEl } from './pitchselect.js';

const HALVES = (BALANCE.match.halfOptions || [60, 120, 180]).slice();

export default async function matchoptions(ui, params = {}) {
  const bp = await import('./ballpick.js');
  const data = ui.ctx.data;
  const pick = params.pick || {};
  const diffs = Object.keys(BALANCE.ai.difficulty);
  if (!HALVES.includes(pick.half)) pick.half = BALANCE.modes.quick.defaultHalfSeconds;
  if (!diffs.includes(pick.diff)) pick.diff = BALANCE.modes.quick.defaultDifficulty;
  const onOff = [{ value: true, label: t('common.on') }, { value: false, label: t('common.off') }];
  let descEl = null;
  const desc = (key) => () => { if (descEl) descEl.textContent = t(key); };
  const spec = {
    name: 'matchoptions',
    cls: 'ui-wide ui-options-screen',
    step: params.n ? t('pick.step', { n: params.n, total: params.total || params.n }) : null,
    title: t('opt.headline'),
    back: '',
  };
  spec.build = (panel, kit) => {
    if (pick.home && pick.away) {
      const line = matchupEl(kit, panel, ui, pick.home, pick.away, params.dreams);
      if (pick.pitch) {
        let name = t('pitch.random');
        if (pick.pitch !== 'random') { try { name = cleanText(data.getPitch(pick.pitch).name); } catch { name = pick.pitch; } }
        kit.el('span', 'ui-chip ui-chip-pitch', line, name);
      }
    }
    const list = kit.el('div', 'ui-list ui-optlist', panel);
    kit.row(list, {
      kind: 'choice', label: t('opt.half'), value: pick.half, options: HALVES.map((s) => ({ value: s, label: halfLabel(s) })),
      onChange: (v) => { pick.half = v; }, onFocus: desc('opt.desc.half'),
    });
    kit.row(list, {
      kind: 'choice', label: t('opt.diff'), value: pick.diff, options: diffs.map((d) => ({ value: d, label: BALANCE.ai.difficulty[d].name || d })),
      onChange: (v) => { pick.diff = v; }, onFocus: desc('opt.desc.diff'),
    });
    bp.ballRow(kit, list, ui, pick, desc('opt.desc.ball'));
    kit.row(list, { kind: 'choice', label: t('opt.hazards'), value: pick.hazards !== false, options: onOff, onChange: (v) => { pick.hazards = v; }, onFocus: desc('opt.desc.hazards') });
    kit.row(list, {
      kind: 'choice', label: t('opt.kiSpeed'), value: pick.kiSpeed === 'fast' ? 'fast' : 'normal',
      options: ['normal', 'fast'].map((v) => ({ value: v, label: t('opt.kiSpeed.' + v) })), onChange: (v) => { pick.kiSpeed = v; }, onFocus: desc('opt.desc.kiSpeed'),
    });
    kit.row(list, { kind: 'choice', label: t('opt.kiFull'), value: !!pick.kiFull, options: onOff, onChange: (v) => { pick.kiFull = v; }, onFocus: desc('opt.desc.kiFull') });
    kit.row(list, { kind: 'choice', label: t('menu.watch'), value: !!pick.watch, options: onOff, onChange: (v) => { pick.watch = v; }, onFocus: desc('menu.desc.watch') });
    descEl = kit.el('div', 'ui-desc', panel, t('opt.desc.half'));
    const buttons = kit.el('div', 'ui-btnrow', panel);
    kit.row(buttons, { kind: 'button', label: t('common.back'), value: '', sfx: 'ui_back' });
    // 처음 고르는 칸은 '다음' — 정하기(J · Enter · A)를 거듭 눌러 넘어가는 사람이 고르기 줄의 값을 모르고 바꾸지 않게 (pitchselect · 컵 설정과 같다)
    kit.row(buttons, { kind: 'button', label: t('common.next'), value: 'next', main: true, cls: 'ui-btn-go' });
  };
  return ui.screen(spec);
}
