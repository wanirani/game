// src/ui/screens/vs.js — VS 화면 (GDD 16.1 "옵션 → VS → 경기"). 담당 ui.
//# allFunctionsCalledOnLoad
// 화면 가득 두 주장이 흰 선을 사이에 두고 마주 보고(../clash.js), 선 위에 VS 가 떨어져 꽂힌다. 아래 띠에 두 팀의 문장 · 이름 · 주장, 가운데에 경기장 · 시간 · 난이도.
// 띠 위의 두 색 줄이 가운데로 줄어드는 5초 뒤에, 또는 아무 데나 누르면 시작한다.
// chips 면 띠 위에 작은 단추 넷(내 팀 · 상대 · 경기장 · 설정)이 얹힌다: 그것만 바꾸고 돌아온다. 화면 전체 단추의 안이 아니라 그 위의 형제다 — 넷을 누를 때 경기가 시작되지 않는다.
// params = { intent, auto = true, chips = false, n, total } → 'go' | 'team' | 'foe' | 'pitch' | 'opts' | '' (뒤로: 경기 설정으로, 메뉴에서 바로 왔으면 메뉴로)

import { BALANCE } from '../../data/balance.js';
import { t, clean } from '../text.js';
import { el, px, anim, stillMode, calmMode } from '../stagekit.js';
import { Clash, facesOf, markOf, fitText } from '../clash.js';
import { sidesOf } from '../sides.js';
import { halfLabel } from './pitchselect.js';
import { nameParts } from './teamselect.js';
import '../text_front.js';

export { sideOf, sidesOf } from '../sides.js';

const AUTO_MS = 5000;
const CHIPS = ['team', 'foe', 'pitch', 'opts'];
const DEMO = { home: 'kor', away: 'fra', pitch: 'grass', halfSeconds: 120, difficulty: 'normal', humans: [{ team: 0 }] };

export default function vs(ui, params = {}) {
  const data = ui.ctx.data, intent = params.intent || {}, cfg = intent.config || DEMO;
  const two = [cfg.home, cfg.away], sides = sidesOf(data, cfg), faces = facesOf(data, two);
  const human = (cfg.humans || []).map((h) => h.team);
  const ground = intent.context && intent.context.venue;                    // 도전 모드의 구장 이름
  let pitch = String(cfg.pitch);
  try { pitch = (ground && ground.name) || clean(data.getPitch(cfg.pitch).name); } catch { /* 이름 그대로 */ }
  const diff = Array.isArray(cfg.difficulty) ? cfg.difficulty[human.includes(1) ? 0 : 1] : cfg.difficulty;
  const diffName = (BALANCE.ai.difficulty[diff] && BALANCE.ai.difficulty[diff].name) || diff;
  const half = halfLabel(cfg.halfSeconds || 120);

  /** 주장 → [이름, 칭호] */
  const lead = (c) => {
    if (!c) return ['', ''];
    if (typeof c === 'object') return [clean(c.name || ''), ''];
    try { const h = data.getHero(c); return [clean(h.name), clean(h.title || '')]; } catch { return [String(c), '']; }
  };
  const who = (i) => {
    const c = sides[i].captain;
    if (c && typeof c === 'object') return { face: faces[i], shirt: { kit: { colors: [sides[i].colors.primary, sides[i].colors.secondary], pattern: 0 }, name: clean(c.name || ''), no: c.no ?? '' } };
    return { face: faces[i], captain: c || sides[i].lineup[0] };
  };

  let clash = null, word = null, fuse = null, go = null, chips = null;
  return ui.screen({
    k2: 'picture', name: 'vs', cls: 'k2-vs', back: '', focusKey: 'go',
    // 아무 글쇠로도 넘어가지 않게: 확인과 뒤로만 듣는다. 화살표는 작은 단추 넷 사이만 오간다 (아래 · 옆 = 넷으로, 위 = 다시 경기 시작)
    onNav: (dir, kit) => {
      if (!['left', 'right', 'up', 'down'].includes(dir)) return false;
      if (!chips) return true;
      const k = chips.items.indexOf(kit.at);
      if (dir === 'up') { if (k >= 0) kit.focusOn(go); return true; }
      if (k < 0) kit.focusOn(chips.items[dir === 'left' ? CHIPS.length - 1 : 0]);
      else if (dir !== 'down') kit.focusOn(chips.items[(k + (dir === 'left' ? CHIPS.length - 1 : 1)) % CHIPS.length]);
      return true;
    },
    shown: (how, kit) => {
      if (how !== 'cut') clash.enter(300);
      const hit = () => {
        clash.hit();
        kit.sfx('cutin_clash');
        kit.sfx('crowd_swell');
        if (!calmMode(ui.ctx)) { const d = px(6 * kit.U); anim(clash.el, [{ translate: '0 0' }, { translate: `${d} -${d}` }, { translate: `-${d} ${d}` }, { translate: `${d} 0` }, { translate: '0 0' }], { duration: 90, easing: 'linear' }); }
      };
      anim(word, [{ scale: 2.6, opacity: 0 }, { scale: 1, opacity: 1 }], { duration: 170, delay: 120 });
      kit.after(stillMode() ? 0 : 270, hit);
      if (params.auto === false) return;
      for (const f of fuse) anim(f, [{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration: AUTO_MS, easing: 'linear', fill: 'both' });
      kit.after(AUTO_MS, () => { if (kit.alive()) { kit.sfx('ui_start'); kit.close('go'); } });
    },
    build: (s, kit) => {
      // 화면 전체가 '경기 시작' 단추다. 오른쪽 위의 글자가 그 이름이다
      const all = el('button', 'k2-vs-all', s);
      clash = new Clash(kit, s, { size: 1.5, eye: 0.33, off: 10 });
      kit.bar('', { note: params.n ? t('pick.step', { n: params.n, total: params.total || params.n }) : '' });
      const name = el('span', 'k2-vs-go k2-cut', all, t('vs.go'));
      name.setAttribute('aria-hidden', 'true');
      all.setAttribute('aria-label', t('vs.go'));
      go = kit.item(all, { key: 'go', value: 'go', sfx: 'ui_start' });
      word = el('div', 'k2-vs-word k2-cut', s, 'VS');

      const band = el('div', 'k2-vs-band', s);
      const team = sides.map((x, i) => {
        const d = el('div', 'k2-vs-team k2-vs-team' + i, band), mark = el('span', 'k2-vs-mark', d), n = el('div', null, d);
        markOf(ui, mark, two[i], faces[i]);
        const top = el('div', 'k2-vs-name', n), name = el('b', 'k2-cut', top, nameParts(x.name)[0]), tag = el('span', null, top, human.includes(i) ? t('vs.you') : t('vs.cpu'));
        const [c, title] = lead(x.captain);
        return { box: d, mark, name, tag, sub: el('div', 'k2-vs-sub', n), c, title };
      });
      const mid = el('div', 'k2-vs-mid', band);
      el('b', 'k2-cut', mid, pitch);
      el('span', null, mid, human.length ? t('vs.info', { half, diff: t('vs.diff', { name: diffName }) }) : half);
      // 양 팀에 같은 영웅이 있어도 된다 (ARCHITECTURE 4.x 드림팀 규칙): 헷갈리지 않게 알린다
      if (sides[0].lineup.some((id) => sides[1].lineup.includes(id))) el('p', null, mid, t('vs.sameHero'));
      fuse = [0, 1].map((i) => el('i', 'k2-vs-fuse k2-vs-fuse' + i, band));
      if (params.chips) {
        const n = el('div', 'k2-vs-chips', s);
        chips = kit.group(n, { axis: 'x' });
        for (const k of CHIPS) kit.item(el('button', 'k2-sub', n, t('vs.chip.' + k)), { group: chips, key: k, value: k });
        kit.enter(n, 'up');
      }

      const lay = () => {
        for (const i of [0, 1]) clash.side(i, who(i), true);
        for (const x of team) {
          const room = (band.offsetWidth - mid.offsetWidth) / 2 - parseFloat(getComputedStyle(band).paddingLeft) - x.mark.offsetWidth - 50 * kit.U;
          fitText(x.name, room - x.tag.offsetWidth - 8 * kit.U, 18);
          x.sub.textContent = x.title ? t('vs.captain', { name: x.c, title: x.title }) : x.c;
          if (x.sub.scrollWidth > room && x.title) { x.sub.textContent = ''; el('span', null, x.sub, x.c); el('span', null, x.sub, x.title); }
        }
      };
      kit.onLay(lay);
      if (document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(() => { if (kit.live) lay(); });
    },
  });
}
