// src/ui/screens/career_sign.js — 서명 장면 (docs/CAREER_SPEC.md 6.7). 담당 ui.
//# allFunctionsCalledOnLoad
// 책상 위의 계약서: 서명은 내가 한다. [꾹 눌러 서명] 을 0.8초 누르고 있는 동안 종이 위에 이름이 쓰이고, 다 쓰면 도장이 떨어진다. 놓으면 처음으로 돌아간다. 그때까지는 뒤로 갈 수 있다.
// 도장 뒤에는 새 유니폼이 날아 들어오고 기사로 간다(결정 = 바로). 저장은 도장이 찍힐 때 한 번: onStamp(). params = { me, sign, canBack, onStamp } → 'ok' | 'back'

import { t } from '../text.js';
import { el, num, clubName, crest, tint, pf, shirtOf, reel, gate, holdOn, strike, cue, anim, stillMode, calmMode } from './career_parts.js';
import { signature, s as svg } from '../career_art.js';
import { fz } from '../../core/textzoom.js';
import { getClub, leagueOfTier, clubShort } from '../../data/career/leagues.js';
import { CB } from '../../data/career/career_balance.js';

export const HOLD_MS = 800;
const PAPER = [400, 470];
/** 책상 그림에서 맨 위 종이의 네 모서리 (그림 너비 · 높이의 몫) */
const CORNERS = [[0.456, 0.266], [0.670, 0.359], [0.546, 0.704], [0.301, 0.592]];

/** w × h 판을 네 점에 얹는 matrix3d */
function quad(w, h, [a, b, c, d]) {
  const x1 = b[0] - c[0], x2 = d[0] - c[0], sx = a[0] - b[0] + c[0] - d[0], y1 = b[1] - c[1], y2 = d[1] - c[1], sy = a[1] - b[1] + c[1] - d[1];
  const z = x1 * y2 - x2 * y1, g = (sx * y2 - x2 * sy) / z, k = (x1 * sy - sx * y1) / z;
  return `matrix3d(${[(b[0] - a[0] + g * b[0]) / w, (b[1] - a[1] + g * b[1]) / w, 0, g / w, (d[0] - a[0] + k * d[0]) / h, (d[1] - a[1] + k * d[1]) / h, 0, k / h, 0, 0, 1, 0, a[0], a[1], 0, 1].map((v) => +v.toFixed(7)).join(',')})`;
}

/** 붉은 도장: 두 겹 테 안에 별명 */
export function seal(text) {
  const g = svg('svg', { viewBox: '0 0 120 120', class: 'cr-art-seal', 'aria-hidden': 'true' });
  svg('circle', { cx: 60, cy: 60, r: 54, fill: 'none', stroke: 'currentColor', 'stroke-width': 6 }, g);
  svg('circle', { cx: 60, cy: 60, r: 45, fill: 'none', stroke: 'currentColor', 'stroke-width': 2 }, g);
  const w = [...text];
  const lines = w.length > 3 ? [w.slice(0, 2).join(''), w.slice(2).join('')] : [text];
  lines.forEach((x, i) => { const n = svg('text', { x: 60, y: lines.length > 1 ? 55 + i * 30 : 71, 'text-anchor': 'middle', 'font-size': fz(lines.length > 1 ? 27 : 32), fill: 'currentColor', class: 'cr-art-back' }, g); n.textContent = x; });
  return g;
}

export default function careerSign(ui, { me, sign, canBack = true, onStamp }) {
  const club = getClub(sign.club);
  const league = leagueOfTier(sign.tier)[0];               // 구단 표의 리그는 처음 자리다. 승격한 팀은 계약서의 단계로 본다
  const open = gate(400);
  let stamped = false, hello = false, ended = false;
  return ui.screen({
    k2: 'dense', name: 'career_sign', cls: 'cr-sign', back: null, focusKey: 'ok',
    onBack: canBack ? (kit) => { if (stamped || ended) return undefined; ended = true; cue(kit, 'move'); return 'back'; } : undefined,
    build(s, kit) {
      const desk = kit.bg('desk');
      desk.classList.add('cr-desk');
      tint(s, club);
      const bar = kit.bar(t('career.sign.' + sign.kind));
      const back = bar.querySelector('.k2-back');
      if (back) back.classList.add('cr-back');

      // 종이
      const paper = el('div', 'cr-contract', s);
      paper.appendChild(crest(club, 'cr-contract-crest'));
      el('b', 'k2-cut', paper, clubName(club));
      el('span', null, paper, t('career.sign.' + sign.kind));
      const ink = el('div', 'cr-ink', paper), sig = signature(me.name);
      ink.appendChild(sig.svg);
      const stampBox = el('div', 'cr-seal cr-wait', paper);
      stampBox.appendChild(seal(club.name ? clubShort(club) : club.nick));
      kit.onLay(() => {
        const W = s.clientWidth || innerWidth, S = (s.clientHeight || innerHeight) / 609, w = 1500 * S, h = w * 9 / 16, x0 = Math.max(-356 * S, W - w), y0 = -108 * S;
        desk.style.backgroundSize = `${w.toFixed(1)}px ${h.toFixed(1)}px`;
        desk.style.backgroundPosition = `${x0.toFixed(1)}px ${y0.toFixed(1)}px`;
        paper.style.transform = quad(...PAPER, CORNERS.map(([a, b]) => [x0 + a * w, y0 + b * h]));
      });

      // 조건
      const T = el('div', 'cr-terms', s);
      el('b', 'k2-cut cr-terms-club', T, clubName(club));
      el('p', 'k2-sm', T, league.ko);
      const box = el('div', 'cr-terms-list', T);
      const rows = [
        [t('career.sign.wage'), t('career.hub.coin', { n: num(sign.wage * sign.games) })],
        [t('career.look.each'), t('career.hub.coin', { n: num(sign.wage) })],
        [t('career.look.fee'), sign.fee ? t('career.hub.coin', { n: num(sign.fee) }) : t('career.look.nofee')],
        [t('career.sign.no'), t('career.sign.no.v', { n: sign.no })],
        [t('career.sign.term'), `${t('career.sign.term.v')}, ${t('career.look.games', { n: sign.games })}`],
        [t('career.look.cap'), t('career.hub.lv', { n: CB.tiers[sign.tier].lvCap })],
      ].map(([k, v]) => { const b = pf(box, k, v); b.row.classList.add('cr-wait'); return b.row; });

      // 새 유니폼: 도장 다음에 나온다
      const H = el('div', 'cr-hello cr-wait', s);
      shirtOf(kit, H, { club, name: me.name, no: sign.no, w: kit.phone ? 210 : 300 });
      const hi = t(sign.kind === 'renew' || sign.kind === 'up' ? 'career.sign.again' : 'career.sign.hello', { name: me.name });
      el('p', null, H, hi);
      el('p', 'k2-sm', H, league.ko);

      const tip = el('p', 'cr-sign-tip cr-wait', s, t('career.sign.hold.tip'));
      const later = canBack ? kit.subs([{ label: t('career.sign.back'), key: 'later', press: () => { kit.goBack(); return undefined; } }]) : null;
      if (later) later.items[0].el.classList.add('cr-sign-back');
      const rl = reel(kit);
      const finish = () => { if (ended) return; ended = true; kit.close('ok'); };

      let part = 0;                                          // 지금까지 쓴 이름 0 … 1
      /** 이름을 p 만큼 쓴다. 획은 차례대로 */
      const write = (p) => {
        const n = sig.strokes.length, k0 = Math.floor(part * n), k1 = Math.floor(p * n);
        sig.strokes.forEach((x, i) => {
          const k = Math.max(0, Math.min(1, p * n - i));
          if (x.classList.contains('cr-sign-latin')) x.style.clipPath = `inset(-20% ${100 - 100 * k}% -20% 0)`;
          else { x.style.strokeDashoffset = String(1 - k); x.style.opacity = k > 0 ? '1' : '0'; }
        });
        if (p > part && k1 !== k0 && k1 % 3 === 1) cue(kit, 'pen');
        part = p;
      };
      write(0);
      const doStamp = () => {
        if (stamped) return;
        stamped = true;
        rl.skip();
        if (later) later.el.classList.add('cr-wait');
        if (back) back.classList.add('cr-wait');
        ink.classList.add('cr-ink-done');
        tip.classList.add('cr-wait');
        stampBox.classList.remove('cr-wait');
        cue(kit, 'stamp');
        if (!stillMode() && !calmMode(kit.ctx)) {
          anim(stampBox, [{ scale: '2.6', opacity: 0 }, { scale: '.94', opacity: 1, offset: 0.6 }, { scale: '1', opacity: 1 }], { duration: 190 });
          anim(desk, [{ translate: '0 0' }, { translate: '0 7px' }, { translate: '0 -3px' }, { translate: '0 0' }], { duration: 190, delay: 110 });
          anim(paper, [{ translate: '0 0' }, { translate: '0 7px' }, { translate: '0 -3px' }, { translate: '0 0' }], { duration: 190, delay: 110 });
        }
        if (onStamp) onStamp();
        kit.after(420, () => {
          hello = true;
          s.classList.add('cr-signed');
          H.classList.remove('cr-wait');
          kit.play(H, 'pic');
          cue(kit, 'cheer');
          strike(kit, clubName(club), hi, 820);
          act.set({ label: t('career.sign.toNews') });
          act.el.classList.remove('cr-act-wait');
        });
        act.el.classList.add('cr-act-wait');
        kit.after(stillMode() ? 4400 : 3000, finish);
      };
      const act = kit.act(t('career.sign.hold'), { key: 'ok', wide: true, press: () => press(), sfx: '' });
      act.el.classList.add('cr-btn-main', 'cr-sign-ok');
      const press = holdOn(kit, act.el, {
        ms: HOLD_MS, ready: () => { if (stamped) { if (hello) finish(); return false; } return open() && !ended; },
        start: () => { rl.skip(); tip.classList.add('cr-wait'); cue(kit, 'pen'); },
        step: write, done: doStamp,
        tap: () => { if (!stamped) { tip.classList.remove('cr-wait'); cue(kit, 'move'); } },
      });
      s.addEventListener('pointerdown', (ev) => { if (ev.target.closest('button') || !open()) return; if (hello) finish(); else rl.skip(); });
      kit.enter(paper, 'fade');
      rl.at(0, () => cue(kit, 'paper'));
      rows.forEach((r, i) => rl.at(260 + i * 90, (fast) => { r.classList.remove('cr-wait'); if (!fast) { cue(kit, 'tick'); kit.play(r, 'right'); } }));
    },
  });
}
