// src/ui/screens/career_sign.js — 서명 장면 (docs/CAREER_SPEC.md 6.7). 담당 ui.
// 벤치에 놓인 회원 장부 · 볼펜: 종이가 떨어지고(0.8초) 조건 세 줄(1.2초), 펜이 이름을 긋고(1초) 도장(0.4초), 새 유니폼을 든 선수(2초).
// 서명은 내가 한다: [꾹 눌러 서명] 을 0.8초 누르고 있는 동안 펜이 이름을 쓰고, 다 쓰면 도장이 떨어진다. 놓으면 처음으로 돌아간다. 그때까지는 뒤로 갈 수 있다.
// 도장 뒤에는 새 유니폼을 든 선수가 잠깐 나오고 기사로 간다(결정 = 바로). 저장은 도장이 찍힐 때 한 번: onStamp(). params = { me, sign, canBack, onStamp } → 'ok' | 'back'

import { t } from '../text.js';
import { el, soft, clubName, paintClub, cue, num, timeline, gate, navKeys, holdButton, still } from '../kitx.js';
import { face, crest, kitOf, shirt, signature, s } from '../career_art.js';
import { getClub, leagueOfTier } from '../../data/career/leagues.js';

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

const HOLD_MS = 800;

export default function careerSign(ui, { me, sign, canBack = true, onStamp }) {
  const club = getClub(sign.club);
  const league = leagueOfTier(sign.tier)[0];               // 구단 표의 리그는 처음 자리다. 승격한 팀은 계약서의 단계로 본다
  const open = gate(400);
  let stamped = false;
  let line = null;
  let ended = false;
  let part = 0;                                          // 지금까지 쓴 이름 0 … 1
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
      pic.appendChild(face(ui, me, null));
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
      fig.appendChild(face(ui, me, null));
      const sh = el('div', 'cr-hello-shirt', fig);
      sh.appendChild(shirt(kitOf(club), { name: me.nameEn, no: sign.no, hands: me.look.skin }));
      const say = el('div', 'cr-hello-say', who);
      el('div', 'cr-hello-club', say, `${clubName(club)}, ${league.short}`);
      el('div', 'cr-hello-text', say, t(sign.kind === 'renew' || sign.kind === 'up' ? 'career.sign.again' : 'career.sign.hello', { name: me.name }));

      const foot = el('div', 'cr-sign-foot', panel);
      const back = canBack ? soft(ui, foot, 'back', t('career.sign.back'), 'cr-sign-back') : null;
      const okb = el('button', 'cr-btn cr-btn-main cr-sign-ok cr-btn-hold', foot);
      okb.type = 'button';
      el('i', 'cr-hold-fill', okb);
      const okt = el('span', 'cr-btn-label', okb, t('career.sign.hold'));
      const tip = el('div', 'cr-sign-tip cr-hold', sg, t('career.sign.hold.tip'));
      const finish = () => { if (ended) return; ended = true; kit.close('ok'); };

      const doStamp = () => {
        if (stamped) return;
        stamped = true;
        if (back) back.classList.add('ui-hidden');
        ink.classList.add('cr-ink-done');
        tip.classList.add('cr-hold');
        sealBox.classList.remove('cr-hold');
        sealBox.classList.add('cr-stamp-hit');
        paper.classList.add('cr-shake');
        okb.classList.add('cr-btn-wait');
        cue(ui, 'stamp');
        if (onStamp) onStamp();
        // 도장 다음: 새 유니폼을 든 선수
        timeline(kit, [
          [420, () => { desk.classList.add('cr-desk-hello'); who.classList.remove('cr-hold'); cue(ui, 'cheer'); }],
          [700, () => { okb.classList.remove('cr-btn-hold', 'cr-btn-wait'); okt.textContent = t('career.sign.toNews'); }],
          [2900, () => { setTimeout(finish, still() ? 1500 : 0); }],
        ]);
      };
      /** 이름을 p(0 … 1)만큼 쓴다. 획은 차례대로, 펜은 쓰는 자리를 따라간다 */
      const write = (p) => {
        const n = sig.strokes.length;
        ink.classList.toggle('cr-ink-hand', p > 0);
        ink.style.setProperty('--p', p.toFixed(3));
        const k0 = Math.floor(part * n), k1 = Math.floor(p * n);
        sig.strokes.forEach((x, i) => {
          const k = Math.max(0, Math.min(1, p * n - i));
          if (x.classList.contains('cr-sign-latin')) x.style.clipPath = `inset(-20% ${100 - 100 * k}% -20% 0)`;
          else { x.style.strokeDashoffset = String(1 - k); x.style.opacity = k > 0 ? '1' : '0'; }
        });
        if (p > part && k1 !== k0 && k1 % 3 === 1) cue(ui, 'pen');
        part = p;
      };
      holdButton(ui, kit, okb, {
        key: 'ok', ms: HOLD_MS, ready: () => { if (stamped) { if (desk.classList.contains('cr-desk-hello')) finish(); return false; } return open(); },
        start: () => { line.skip(); tip.classList.add('cr-hold'); cue(ui, 'pen'); },
        step: write, done: doStamp,
        tap: () => { if (!stamped) { tip.classList.remove('cr-hold'); cue(ui, 'move'); } },
      });
      kit.root.addEventListener('pointerdown', (ev) => { if (ev.target.closest('button') || !open()) return; if (stamped) finish(); else line.skip(); });
      line = timeline(kit, [
        [0, () => { desk.classList.add('cr-desk-on'); cue(ui, 'paper'); }],
        ...rows.map((r, i) => [800 + i * 380, () => { r.classList.remove('cr-hold'); cue(ui, 'tick'); }]),
      ]);
      navKeys(ui, kit, { back: () => { if (canBack && !stamped) { ended = true; line.stop(); cue(ui, 'move'); kit.close('back'); } } });
    },
  });
}
