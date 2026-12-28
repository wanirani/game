// src/ui/screens/matchoptions.js — 경기 설정 (GDD 16.2). 담당 ui.
//# allFunctionsCalledOnLoad
// 왼쪽에 일곱 줄: 경기 시간 · 난이도 · 경기 공 · 위험 요소 · 기력 속도 · 기력 가득 시작 · 관전. 오른쪽에 두 팀 · 경기장 · 고른 줄의 설명 한 마디.
// 좌우로 값을 바꾸고, 정하기(Enter · J · A)는 어느 줄에서나 다음으로 간다: 거듭 눌러 넘어가는 사람이 값을 모르고 바꾸지 않는다.
// params = { pick, dreams, n, total, alone(대결 화면에서 이것만 열었다) }. pick 을 그 자리에서 고친다. → 'next' | '' (뒤로)

import { again } from '../../core/retry.js';
import { t, clean } from '../text.js';
import { BALANCE } from '../../data/index.js';
import { el } from '../stagekit.js';
import { groundPath } from '../menupics.js';
import { fitText } from '../clash.js';
import { pairEl } from './pitchselect.js';
import '../text_front.js';

const HALVES = (BALANCE.match.halfOptions || [60, 120, 180]).slice();

export default async function matchoptions(ui, params = {}) {
  const bp = await again(() => import('./ballpick.js'));
  const { data } = ui.ctx, pick = params.pick || {};
  const diffs = Object.keys(BALANCE.ai.difficulty);
  if (!HALVES.includes(pick.half)) pick.half = BALANCE.modes.quick.defaultHalfSeconds;
  if (!diffs.includes(pick.diff)) pick.diff = BALANCE.modes.quick.defaultDifficulty;
  let ground = null;
  try { ground = pick.pitch && pick.pitch !== 'random' ? data.getPitch(pick.pitch) : null; } catch { ground = null; }
  const onOff = [{ value: true, label: t('common.on') }, { value: false, label: t('common.off') }];

  return ui.screen({
    k2: 'dense', name: 'matchoptions', cls: 'k2-opt', back: '', focusKey: 'diff',
    build: (s, kit) => {
      kit.bg(ground ? `ui/pitch_${ground.id}.webp` : 'night', 'deep');
      kit.bar(t('opt.headline'), { note: params.n ? t('pick.step', { n: params.n, total: params.total || params.n }) : '' });

      const side = el('div', 'k2-opt-side', s);
      if (pick.home && pick.away) {
        const pair = pairEl(ui, side, pick.home, pick.away, params.dreams, 'k2-pair k2-opt-pair', true);
        kit.tint(pair.faces[0].pair[0]);
        kit.onLay(() => pair.names.forEach((n) => fitText(n, n.parentNode.clientWidth)));
      }
      const card = el('div', 'k2-opt-ground', side);
      kit.pic(card, ground ? `ui/pitch_${ground.id}.webp` : groundPath('night'));
      el('b', null, card, ground ? clean(ground.name) : t('pitch.random'));
      const desc = el('p', null, side), more = el('p', 'k2-opt-more', side);
      const say = (a, b = '') => { desc.textContent = a; more.textContent = b; };

      const list = kit.list('k2-opt-list');
      const row = (key, label, value, options, set, help) => kit.row(list, { key, label, onFocus: () => say(t(help)), choice: { options, at: Math.max(0, options.findIndex((o) => o.value === value)), onChange: set, as: 'cells' } });
      row('half', t('opt.half'), pick.half, HALVES.map((v) => ({ value: v, label: v % 60 ? t('opt.half.s', { s: v }) : t('opt.half.m', { m: v / 60 }) })), (v) => { pick.half = v; }, 'opt.desc.half');
      row('diff', t('opt.diff'), pick.diff, diffs.map((d) => ({ value: d, label: BALANCE.ai.difficulty[d].name || d })), (v) => { pick.diff = v; }, 'opt.desc.diff');
      bp.ballRow(kit, list, ui, pick, (ball) => say(clean(ball.desc), t('opt.desc.ball')));
      row('hazards', t('opt.hazards'), pick.hazards !== false, onOff, (v) => { pick.hazards = v; }, 'opt.desc.hazards');
      row('kiSpeed', t('opt.kiSpeed'), pick.kiSpeed === 'fast' ? 'fast' : 'normal', ['normal', 'fast'].map((v) => ({ value: v, label: t('opt.kiSpeed.' + v) })), (v) => { pick.kiSpeed = v; }, 'opt.desc.kiSpeed');
      row('kiFull', t('opt.kiFull'), !!pick.kiFull, onOff, (v) => { pick.kiFull = v; }, 'opt.desc.kiFull');
      row('watch', t('menu.watch'), !!pick.watch, onOff, (v) => { pick.watch = v; }, 'menu.desc.watch');
      kit.act(t(params.alone ? 'pick.select' : 'common.start'), { value: 'next' });
      kit.enter(side, 'right');
    },
  });
}
