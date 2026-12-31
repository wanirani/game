// src/ui/screens/pause.js — 일시정지 메뉴 (ARCHITECTURE 12.8 · 20.8절). 담당 ui.
//# allFunctionsCalledOnLoad
// → 'resume' | 'restart' | 'quit'. 단추 소리를 내지 않는다(20.8절). 시점(대각 · 중계 · 근접)과 카메라 거리(가까이 · 기본 · 멀리)는 여기서도 바꾼다(곧바로 저장하고 뒤의 경기에 바로 보인다).
// 멈춘 경기와 점수판은 오른쪽에 그대로 보인다.
// 조작법과 설정(소리 묶음부터)은 경기 위의 덮개로 보여 주고 다시 이 메뉴로.
// 컵 대회의 사람 경기: "처음부터" 는 없고(지는 경기를 다시 하지 않게), "메뉴로" 는 기권패라 한 번 묻는다 (tournament.js 의 규칙).

import { t } from '../text.js';
import { el } from '../stagekit.js';
import { facesOf } from '../clash.js';
import '../text_front.js';
import { again } from '../../core/retry.js';

const SOUND = 2;             // 설정의 '소리' 묶음 (settings.js GROUPS 의 차례)
export const VIEWS = Object.freeze(['diagonal', 'broadcast', 'close']);
export const SIZES = Object.freeze(['near', 'normal', 'far']);

/** 지금 경기가 사람이 하는 컵 경기인가 */
function cupMatch(ctx) {
  const cfg = ctx.match && ctx.match.cfg;
  return !!cfg && (cfg.mode === 'cup' || cfg.mode === 'career') && Array.isArray(cfg.humans) && cfg.humans.length > 0;
}

/** 어둠에 점수판 자리만큼 구멍을 낸다: 멈춘 동안에도 점수와 시간은 밝게 읽힌다 */
function keepScore(shade) {
  const n = document.querySelector('#hk-hud .hud-score'), b = n && n.getBoundingClientRect(), a = shade.getBoundingClientRect();
  if (n) n.classList.add('k2-pause-keep');
  if (!b || !b.width || !a.width) { shade.style.clipPath = ''; return; }
  const [x, y, r, d] = [b.left - a.left, b.top - a.top, b.right - a.left, b.bottom - a.top].map((v) => `${v.toFixed(1)}px`);
  shade.style.clipPath = `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${x} ${y}, ${x} ${d}, ${r} ${d}, ${r} ${y}, ${x} ${y})`;
}

/** 도전 모드의 경기: 고른 미션과 스페셜 미션이 지금 어디까지 왔나 (misline.js 가 센 것) */
async function missionBox(ui, root) {
  const S = ui.mission;
  if (!S) return;
  const { nowText, bestText, howText, aceText } = await again(() => import('../missionkit.js'));
  if (!root.isConnected) return;
  const box = el('div', 'k2-pause-mis', root);
  for (const r of S.rows) {
    const b = el('div', r.special ? 'k2-pause-sp' : null, box);
    el('span', null, b, t(r.special ? 'career.special.tag' : 'career.pre.mission'));
    el('b', null, b, r.text);
    const n = el('i', null, b, nowText(r.now, r.info.show, r.run)), best = bestText(r.now, r.run);
    if (best) el('small', null, n, best);
    n.dataset.s = r.now ? r.now.state : '';
    const how = r.info.star ? aceText(S.ace) : howText(ui.ctx, r.info);
    if (how) el('em', r.info.star ? 'k2-ace' : null, b, how);
  }
}

export default async function pause(ui, { drill = null } = {}) {
  const ctx = ui.ctx, cfg = (ctx.match && ctx.match.cfg) || null;
  const cup = cupMatch(ctx), career = cup && cfg.mode === 'career';
  let at = 'resume';      // 조작법이나 물음에서 돌아오면 그 줄에
  for (;;) {
    const v = await ui.screen({
      k2: 'dense', name: 'pause', cls: 'k2-pause', silent: true, overlay: true, back: 'resume', focusKey: at,
      build: (root, kit) => {
        const shade = kit.bg(null);
        for (const n of ctx.dom ? [ctx.dom.hud, ctx.dom.touch] : []) if (n) { n.classList.add('k2-pause-on'); kit.onClose(() => n.classList.remove('k2-pause-on')); }      // HUD 는 점수판만 남고 터치 패드는 숨는다
        kit.onLay(() => keepScore(shade));
        if (cfg && cfg.home && cfg.away) {
          const me = cfg.humans && cfg.humans.length ? cfg.humans[0].team : 0;
          kit.tint(facesOf(ctx.data, [cfg.home, cfg.away])[me].pair[0]);
        }
        const S = ctx.settings || {}, view = VIEWS.includes(S.cameraView) ? S.cameraView : 'diagonal', size = SIZES.includes(S.camera) ? S.camera : 'normal';
        el('h1', 'k2-pause-title', root, t('pause.title'));
        const list = kit.list('k2-pause-list', { go: true });
        const go = (label, value) => kit.row(list, { label: t(label), key: value, value });
        go('pause.resume', 'resume');
        if (!cup) go('pause.restart', 'restart');
        kit.row(list, {
          label: t('pause.view'), key: 'view',
          choice: { options: VIEWS.map((x) => ({ value: x, label: t('set.view.' + x) })), at: VIEWS.indexOf(view), onChange: (x) => { if (ctx.save) ctx.save.setSetting('cameraView', x); } },
        });
        kit.row(list, {
          label: t('set.camera'), key: 'camera',
          choice: { options: SIZES.map((x) => ({ value: x, label: t('set.camera.' + x) })), at: SIZES.indexOf(size), onChange: (x) => { if (ctx.save) ctx.save.setSetting('camera', x); } },
        });
        go('pause.help', 'help');
        go('set.title', 'settings');
        if (drill && drill.menu) kit.row(list, { label: t('drill.quit'), note: t('drill.quit.say'), key: 'quit', value: 'quit' }); else go(career ? 'career.forfeit' : cup ? 'pause.forfeit' : 'pause.quit', 'quit');
        if (career) missionBox(ui, root);
      },
    });
    at = v;
    if (v === 'quit' && cup) {
      const yes = await ui.confirm({ title: t('pause.forfeitAsk'), body: career ? t('pause.forfeitBodyCareer') + (ui.mission && ui.mission.rows.some((r) => r.special) ? ' ' + t('career.special.forfeit') : '') : t('pause.forfeitBody'), yes: t('pause.forfeitYes'), no: t('pause.forfeitNo'), overlay: true });
      if (!yes) continue;
      return 'quit';
    }
    if (v !== 'help' && v !== 'settings') return v || 'resume';
    await ui.show(v, { overlay: true, silent: true, tab: v === 'settings' ? SOUND : 0 });      // 경기 중에 찾는 설정은 거의 소리 크기다
  }
}
