// src/ui/screens/pitchselect.js — 경기장 고르기 (ARCHITECTURE 1.10 · 3.2절, GDD 15 · 16.1). 담당 ui.
//# allFunctionsCalledOnLoad
// 고른 경기장이 화면을 가득 채운다. 왼쪽 아래에 이름 · 설명 · 놀이 요령, 오른쪽 아래에 공과 발밑의 성질 네 가지, 맨 아래의 띠에서 여덟 경기장과 무작위를 고른다.
// params = { pick, dreams, n, total }. pick.pitch 를 그 자리에서 고친다. → 'next' | '' (뒤로). 경기 시간 · 난이도 같은 설정은 다음 화면(matchoptions).

import { t, clean } from '../text.js';
import { el, px, anim, stillMode, fetchPic, hasPic } from '../stagekit.js';
import { groundPath, src } from '../menupics.js';
import { teamInfo, nameParts } from './teamselect.js';
import { facesOf, markOf } from '../clash.js';
import '../text_front.js';

export function halfLabel(s) {
  return s % 60 === 0 ? t('opt.halfValue', { m: s / 60 }) : t('opt.halfSec', { s });
}

/** 고르기 값('kor' · 'dream0' · 'random') → 규칙이 아는 팀 (나라 id | 드림팀 | null = 무작위) */
export function teamOfPick(v, dreams) {
  if (typeof v !== 'string') return v || null;
  if (v === 'random') return null;
  const m = /^dream(\d)$/.exec(v);
  return m ? (dreams && dreams[Number(m[1])]) || null : v;
}

/** 두 팀을 한눈에: 문장 · VS · 문장, names 면 그 밑에 이름 (경기장 고르기의 오른쪽 위 · 경기 설정) */
export function pairEl(ui, parent, home, away, dreams, cls, names = false) {
  const two = [home, away].map((v) => teamOfPick(v, dreams)), faces = facesOf(ui.ctx.data, two);
  const box = el('div', cls, parent);
  const out = two.map((v, i) => {
    const d = el('div', 'k2-pair-team', box);
    markOf(ui, el('span', 'k2-pair-mark', d), v, faces[i]);
    const n = names ? el('b', 'k2-cut', d, nameParts(teamInfo(ui.ctx.data, [home, away][i], dreams).name)[0]) : null;
    if (!i) el('span', 'k2-pair-vs k2-cut', box, 'VS');
    return n;
  });
  return { el: box, names: out, faces };
}

/** 경기장의 성질 → [이름표, 값] 넷. 숫자를 세 낱말로 */
function facts(p) {
  const f = p.physics || {}, word = (v, [a, b]) => (v < a ? 0 : v < b ? 1 : 2);
  const hazards = (p.hazards || []).map((h) => t('pitch.h.' + h.type));
  return [
    [t('pitch.f.roll'), t('pitch.f.roll.' + word(f.ballFriction, [2.5, 4.5]))],
    [t('pitch.f.bounce'), t('pitch.f.bounce.' + word(f.ballBounce, [0.52, 0.66]))],
    [t('pitch.f.grip'), t('pitch.f.grip.' + word(f.traction, [0.65, 0.9]))],
    [t('pitch.f.hazard'), hazards.join(', ') || t('pitch.f.none')],
  ];
}

export default function pitchselect(ui, params = {}) {
  const { ctx } = ui, pick = params.pick || {};
  const list = [...ctx.data.listPitches().map((x) => ctx.data.getPitch(x.id)), null];                   // null = 무작위
  const idOf = (p) => (p ? p.id : 'random');
  const pathOf = (p) => (p ? `ui/pitch_${p.id}.webp` : groundPath('night'));
  let at = list.findIndex((p) => idOf(p) === pick.pitch);
  if (at < 0) at = 0;
  pick.pitch = idOf(list[at]);

  return ui.screen({
    k2: 'picture', name: 'pitchselect', cls: 'k2-pitch', back: '', tint: pick.home ? facesOf(ctx.data, [teamOfPick(pick.home, params.dreams), null])[0].pair[0] : 'kor',
    shown: (how, kit) => kit.after(300, () => [1, -1, 2].reduce((q, d) => q.then(() => fetchPic(ctx, pathOf(list[(at + d + list.length) % list.length]))), Promise.resolve()).then(() => ui.warmMatch({}))),
    build: (s, kit) => {
      const bg = kit.bg(null), layers = [el('i', null, bg), el('i', null, bg)];
      const bar = kit.bar(t('pitch.title'), { note: params.n ? t('pick.step', { n: params.n, total: params.total || params.n }) : '' });
      if (pick.home && pick.away) pairEl(ui, bar.end(), pick.home, pick.away, params.dreams, 'k2-pair k2-pitch-pair');
      const info = el('div', 'k2-pitch-info', s), name = el('b', 'k2-cut', info), desc = el('p', null, info), tip = el('p', 'k2-pitch-tip', info);
      const grid = el('div', 'k2-pitch-facts', s);

      /** 큰 그림: 새 그림이 옛 그림 위로 조금 당겨지며 떠오른다. 아직 받지 못했으면 옛 그림을 그대로 둔다 */
      const paint = (p, quiet) => {
        const path = pathOf(p), url = src(ctx, path);
        const put = () => {
          if (pathOf(list[at]) !== path) return;
          layers.reverse();
          const [top] = layers;
          top.style.backgroundImage = url ? `url("${url}")` : '';
          bg.append(top);
          if (!quiet && !stillMode()) anim(top, [{ scale: 1.06, opacity: 0.2 }, { scale: 1, opacity: 1 }], { duration: 220 });
        };
        if (!kit.alive() || hasPic(path) || !url) put(); else fetchPic(ctx, path).then(put);
        if (!kit.alive()) kit.waitFor(fetchPic(ctx, path));
      };
      const show = (i, quiet) => {
        at = i;
        const p = list[i];
        pick.pitch = idOf(p);
        name.textContent = p ? clean(p.name) : t('pitch.random');
        desc.textContent = p ? clean(p.desc) : t('pitch.randomDesc');
        tip.textContent = p && p.tip ? clean(p.tip) : '';
        grid.textContent = '';
        if (p) for (const [a, b] of facts(p)) { const r = el('div', null, grid); el('span', null, r, a); el('b', null, r, b); }
        paint(p, quiet);
        if (quiet) return;
        anim(info, [{ translate: px(-40 * kit.U), opacity: 0.3 }, { translate: '0px', opacity: 1 }], { duration: 170 });
        anim(grid, [{ translate: px(40 * kit.U), opacity: 0.3 }, { translate: '0px', opacity: 1 }], { duration: 170 });
        for (const d of [1, -1]) fetchPic(ctx, pathOf(list[(i + d + list.length) % list.length]));
      };
      kit.strip(list.map((p) => ({
        key: idOf(p), label: p ? t('pitch.s.' + p.id) : t('pitch.random'),
        paint: (c) => { if (p) kit.pic(c, `ui/pitch_${p.id}_s.webp`, 'k2-pitch-thumb'); else el('b', 'k2-cut k2-team-q', c, '?'); },
      })), at, show);
      kit.act(t('pick.select'), { value: 'next' });
      kit.enter(info, 'left');
      kit.enter(grid, 'right');
    },
  });
}
