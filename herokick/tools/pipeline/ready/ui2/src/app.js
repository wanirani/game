// ── 화면 바꾸기 · 손 · 자판 ─────────────────────────────
const SCREENS = { main, team1, team, pitch, options, vs, loading, pause, result, cup, dream, practice, settings, help, slots, career, player, league, create, look: createLook, keys: keysPad, dialog, sign, news, season, post, hud, hud2: (r) => hud(r, true) };
const BACK = { team1: 'main', team: 'team1', pitch: 'team', options: 'pitch', vs: 'options', loading: 'hud', pause: 'hud', result: 'main', cup: 'main', dream: 'main', practice: 'main', settings: 'main', help: 'main', slots: 'main', career: 'main', player: 'career', league: 'career', create: 'career', look: "create", keys: "create", dialog: "cup", sign: 'season', news: 'career', season: 'career', post: 'career', hud: 'pause', hud2: 'pause' };
const app = document.getElementById('app'); measure();
let now = null, scr0 = q.get('s') || 'main';
function show(n) { const old = now; now = SCREENS[n](app); scr0 = n; if (old) old.remove(); return now; }
const wipe = $('div', 'wipe', document.body), wA = $('i', null, wipe), wB = $('i', null, wipe), wP = $('b', null, wB); wipe.hidden = true;
const fly = (e, dx, delay, d) => anim(e, [{ translate: `${px(dx * U)} 0px` }, { translate: '0px 0px' }], { duration: d, delay });
/** 들머리: 그림은 오른쪽에서 꽂히고, 줄은 왼쪽에서 차례로, 아래 단추는 밑에서. 모두 0.26초 안 */
function enter(s) {
  const all = (x) => s.querySelectorAll(x);
  all('.deck > .bl:not([hidden]), .scr > .slab, .scr > .hero').forEach((e, i) => fly(e, 420, i * 10, 210));
  all('.m0').forEach((e, i) => fly(e, -300, i * 14, 190)); all('.m1').forEach((e, i) => fly(e, 300, (3 - i) * 14, 190)); all('.c0').forEach((e) => fly(e, -520, 20, 210)); all('.c1').forEach((e) => fly(e, 520, 20, 210));
  all('.flash2').forEach((f) => anim(f, [{ opacity: 0 }, { opacity: 0, offset: .55 }, { opacity: .9, offset: .56 }, { opacity: 0 }], { duration: 260, easing: 'linear' }));
  all('.row, .line, .rowin').forEach((e, i) => { fly(e, -90, i * 9, 170); anim(e, [{ opacity: 0 }, { opacity: 1 }], { duration: 60, delay: i * 9, easing: 'linear' }); });
  all('.cur, .info, .right, .fade').forEach((e) => anim(e, [{ opacity: 0 }, { opacity: 1 }], { duration: 100, delay: 70, easing: 'linear' }));
  all('.act, .subs, .strip, .plateb').forEach((e) => anim(e, [{ translate: '0px 100%' }, { translate: '0px 0px' }], { duration: 170, delay: 30 }));
  all('.faces, .sb').forEach((e) => anim(e, [{ translate: '0px -120%' }, { translate: '0px 0px' }], { duration: 200 })); all('.pc, .map, .pad, .stick').forEach((e) => anim(e, [{ translate: '0px 130%' }, { translate: '0px 0px' }], { duration: 200 }));
  const w = s.querySelector('.vsword'); if (w) anim(w, [{ scale: 2.6, opacity: 0 }, { scale: 1, opacity: 1 }], { duration: 170, delay: 120, easing: 'cubic-bezier(.5,0,.8,.4)' });
}
/** 앞으로: 결정의 번쩍임과 칼날 두 장 0.21초. 메인 메뉴에서 모드로 들어갈 때는 영웅의 일격이 먼저 (모두 0.33초). 뒤로: 칼날이 거꾸로 0.19초.
    뒤 칼날에는 그 팀 색의 밤 경기장이 있다. 화면을 짓는 동안에도 까만 빈 화면은 없다 */
function go(n, back) {
  if (go.busy || !SCREENS[n]) return; go.busy = true;
  const c = getComputedStyle(now).getPropertyValue('--c').trim(), far = 100 * (1 + K * H / W) + 6, a = (el, fr, o) => el.animate(fr, { fill: 'both', ...o }), at = (v) => ({ transform: `translateX(${v}vw) skewX(-16.699deg)` });
  wA.style.background = /^#(fff|ffffff)$/i.test(c) ? '#434958' : c; const tm = Object.keys(SLAB).find((k) => SLAB[k][0] === c); wP.style.backgroundImage = `linear-gradient(rgba(11,12,16,.34), rgba(11,12,16,.34)), url(${tm && tm !== 'dream' ? `art/night_${tm}.webp` : 'art/key_night.webp'})`;
  const hit = back ? null : now.strike && now.strike(); let pre = 0, st = null;
  if (hit) { // 영웅의 일격: 하얀 판이 띠로 열리고, 영웅은 오른쪽에서, 이름은 왼쪽에서 (0.13초 + 머묾)
    pre = 120; st = $('div', 'strike', document.body); st.style.setProperty('--c', c); const bd = $('div', 'band', st), wd = $('div', 'wedge', st), m = img(st, `art/big/${hit.hero}.webp`), b = $('b', 'cut', st, hit.name);
    a(bd, [{ transform: 'scaleY(.16)' }, { transform: 'none' }], { duration: 80, easing: SNAP }); a(wd, [{ transform: 'translateX(100%)' }, { transform: 'none' }], { duration: 90, easing: SNAP }); a(m, [{ transform: `translateX(${px(420 * U)}) scale(1.12)` }, { transform: 'none' }], { duration: 105, easing: SNAP }); a(b, [{ transform: `translate(${px(-300 * U)}, -50%)` }, { transform: 'translate(0,-50%)' }], { duration: 95, easing: SNAP });
  } else if (!back) { const f = $('div', 'hit', document.body); a(f, [{ opacity: .9 }, { opacity: 0 }], { duration: 100, easing: 'ease-out' }).finished.then(() => f.remove()); }
  const D = 85, s0 = back ? -far : far, cut = (el, d) => a(el, [at(s0), at(0)], { duration: D, delay: pre + d, easing: 'cubic-bezier(.5,0,.2,1)' });
  cut(wA, 0); const mid = cut(wB, back ? 8 : 18); wipe.hidden = false;
  mid.finished.then(() => { if (st) st.remove(); show(n); enter(now); const off = (el, d) => a(el, [at(0), at(-s0)], { duration: D, delay: d, easing: 'cubic-bezier(.6,0,.2,1)' }); off(wB, 0); return off(wA, back ? 8 : 14).finished; }).then(() => { wipe.hidden = true; go.busy = false; });
}
function press(k) {
  if (k === 'ok') { const n = now.next ? now.next() : now.querySelector('.act')?._to; if (n) go(n); } else if (k === 'back') { const n = BACK[scr0]; if (n) go(n, true); } else if (now.key) now.key(k);
}
const KEY = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'ok', ' ': 'ok', Escape: 'back', q: 'tab-', e: 'tab+' };
addEventListener('keydown', (e) => { const k = KEY[e.key]; if (k) { e.preventDefault(); press(k); } });
document.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.classList.contains('back')) press('back'); else if (b._to) go(b._to); });
addEventListener('resize', () => { measure(); if (now.lay) now.lay(); else show(scr0); });
window.__c = { go, show, press, enter, get now() { return now; }, SCREENS };
document.fonts.ready.then(() => { measure(); show(scr0); if (!STILL) enter(now); document.documentElement.dataset.ready = '1'; });
