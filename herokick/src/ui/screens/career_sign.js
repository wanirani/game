// src/ui/screens/career_sign.js — 서명 장면 (docs/CAREER_SPEC.md 6.7). 담당 ui.
// 벤치에 놓인 회원 장부 · 볼펜: 종이가 떨어지고(0.8초) 조건 세 줄(1.2초), 펜이 이름을 긋고(1초) 도장(0.4초), 새 유니폼을 든 선수(2초).
// 저절로 흐른다. 0.4초 뒤부터 결정 = 도장까지 단숨에(내가 서명하는 맛), 도장 뒤의 결정 = 바로 기사로. 도장 전의 뒤로 = 시즌 마무리로.
// 저장은 도장이 찍힐 때 한 번: onStamp(). opts.stop 이면 마지막에 기다린다. params = { me, sign, canBack, stop, onStamp } → 'ok' | 'back'

import { t } from '../text.js';
import { el, soft, clubName, paintClub, cue, num, timeline, gate, navKeys, still } from '../kitx.js';
import { bust, crest, kitOf, shirt, signature, s } from '../career_art.js';
import { getClub, leagueOfTier } from '../../data/career/leagues.js';
import { buildOf } from '../../career/attrs.js';

/** 붉은 도장: 두 겹 테 안에 별명 */
export function seal(text) {
  const g = s('svg', { viewBox: '0 0 120 120', class: 'cr-art-seal', 'aria-hidden': 'true' });
  s('circle', { cx: 60, cy: 60, r: 54, fill: 'none', stroke: 'currentColor', 'stroke-width': 6 }, g);
  s('circle', { cx: 60, cy: 60, r: 45, fill: 'none', stroke: 'currentColor', 'stroke-width': 2 }, g);
  const w = [...text];
  const lines = w.length > 3 ? [w.slice(0, 2).join(''), w.slice(2).join('')] : [text];
  lines.forEach((x, i) => { const n = s('text', { x: 60, y: lines.length > 1 ? 55 + i * 30 : 71, 'text-anchor': 'middle', 'font-size': lines.length > 1 ? 27 : 32, fill: 'currentColor', class: 'cr-art-back' }, g); n.textContent = x; });
  return g;
}

export default function careerSign(ui, { me, sign, canBack = true, stop = false, onStamp }) {
  const club = getClub(sign.club);
  const league = leagueOfTier(sign.tier)[0];               // 구단 표의 리그는 처음 자리다. 승격한 팀은 계약서의 단계로 본다
  const open = gate(400);
  let stamped = false;
  let line = null;
  let ended = false;
  let quick = false;
  const T = { terms: 800, pen: 2000, stamp: 3000 };      // 종이 0.8 · 조건 1.2 · 서명 1.0초, 이어서 도장 0.4 · 환영 2.0초
  return ui.screen({
    name: 'career_sign', cls: 'cr-scr cr-signing cr-sign-t' + Math.min(1, sign.tier), back: null, focusKey: 'ok',
    build(panel, kit) {
      const desk = el('div', 'cr-desk', panel);
      const paper = el('div', 'cr-contract', desk);
      el('div', 'cr-contract-holes', paper);
      const head = el('div', 'cr-contract-head', paper);
      head.appendChild(crest(club, 'cr-contract-crest'));
      const ht = el('div', 'cr-contract-ht', head);
      el('div', 'cr-contract-club', ht, clubName(club));
      el('div', 'cr-contract-title', ht, t('career.sign.' + sign.kind));
      const pic = paintClub(el('div', 'cr-contract-pic', head), club);
      pic.appendChild(bust(me.look, kitOf(null), { build: buildOf(me.h, me.w) }));
      const terms = el('div', 'cr-terms', paper);
      const rows = [
        ['career.sign.wage', t('career.sign.wage.v', { n: num(sign.wage * sign.games), w: num(sign.wage) })],
        ['career.sign.no', t('career.sign.no.v', { n: sign.no })],
        ['career.sign.term', t('career.sign.term.v')],
      ].map(([k, v]) => { const r = el('div', 'cr-term cr-hold', terms); el('span', 'cr-term-l', r, t(k)); el('span', 'cr-term-v', r, v); return r; });
      const sg = el('div', 'cr-sign-line', paper);
      el('span', 'cr-term-l', sg, t('career.sign.name'));
      const ink = el('div', 'cr-ink', sg);
      const sig = signature(me.name);
      ink.appendChild(sig.svg);
      el('div', 'cr-pen', ink);
      const sealBox = el('div', 'cr-seal cr-hold', paper);
      sealBox.appendChild(seal(club.nick));

      const who = paintClub(el('div', 'cr-hello cr-hold', desk), club);
      const fig = el('div', 'cr-hello-fig', who);
      fig.appendChild(bust(me.look, kitOf(null), { build: buildOf(me.h, me.w) }));
      const sh = el('div', 'cr-hello-shirt', fig);
      sh.appendChild(shirt(kitOf(club), { name: me.nameEn, no: sign.no, hands: me.look.skin }));
      const say = el('div', 'cr-hello-say', who);
      el('div', 'cr-hello-club', say, `${clubName(club)}, ${league.short}`);
      el('div', 'cr-hello-text', say, t(sign.kind === 'renew' || sign.kind === 'up' ? 'career.sign.again' : 'career.sign.hello', { name: me.name }));

      const foot = el('div', 'cr-sign-foot', panel);
      const back = canBack ? soft(ui, foot, 'back', t('career.sign.back'), 'cr-sign-back') : null;
      const okb = el('button', 'cr-btn cr-btn-main cr-sign-ok', foot);
      okb.type = 'button';
      const okt = el('span', 'cr-btn-label', okb, t('career.sign.quick'));
      const finish = () => { if (ended) return; ended = true; kit.close('ok'); };
      kit.item(okb, { key: 'ok', main: true, onActivate: () => { press1(); return undefined; } });
      kit.root.addEventListener('pointerdown', (ev) => { if (!ev.target.closest('button')) press1(); });
      const press1 = () => { if (!open()) return; if (stamped) finish(); else { quick = true; line.skip(); } };

      const doStamp = () => {
        if (stamped) return;
        stamped = true;
        if (back) back.classList.add('ui-hidden');
        sealBox.classList.remove('cr-hold');
        sealBox.classList.add('cr-stamp-hit');
        paper.classList.add('cr-shake');
        cue(ui, 'stamp');
        if (onStamp) onStamp();
        // 도장 다음: 새 유니폼을 든 선수. 단숨에 서명했으면 이것도 짧게 지나간다
        timeline(kit, [
          [quick ? 160 : 420, () => { desk.classList.add('cr-desk-hello'); who.classList.remove('cr-hold'); cue(ui, 'cheer'); okt.textContent = t(stop ? 'common.next' : 'career.sign.toNews'); }],
          [quick ? 1100 : 2500, () => { if (!stop) setTimeout(finish, still() ? 1500 : 0); }],
        ]);
      };
      const write = (fast) => {
        ink.classList.add('cr-ink-on');
        if (fast || still()) { ink.classList.add('cr-ink-done'); return; }
        const n = sig.strokes.length;
        const each = 960 / n;
        sig.strokes.forEach((p, i) => { p.style.animationDuration = `${Math.max(60, each * 1.15)}ms`; p.style.animationDelay = `${Math.round(i * each)}ms`; });
        cue(ui, 'pen');
      };
      line = timeline(kit, [
        [0, () => { desk.classList.add('cr-desk-on'); cue(ui, 'paper'); }],
        ...rows.map((r, i) => [T.terms + i * 380, () => { r.classList.remove('cr-hold'); cue(ui, 'tick'); }]),
        [T.pen, write],
        [T.stamp, () => { ink.classList.add('cr-ink-done'); doStamp(); }],
      ]);
      navKeys(ui, kit, { back: () => { if (canBack && !stamped) { ended = true; line.stop(); cue(ui, 'move'); kit.close('back'); } } });
    },
  });
}
