// ── 경기장 고르기 ── 고른 경기장이 화면 전체를 채운다
const HZ = { tide: '밀물', meteor: '운석', vent: '불기둥', gust: '모래바람', bumper: '석등', bumpy: '울퉁불퉁한 땅', softSand: '푹신한 모래', lowGravity: '낮은 중력', slide: '미끄러운 바닥' };
const PLIST = [...PITCHES, { id: 'random', name: t('pitch.random'), surface: t('pitch.random'), desc: t('pitch.randomDesc'), hz: [] }];
const SURF = { grass: '잔디', dirt: '흙', beach: '바닷가', moon: '달', ice: '얼음', volcano: '화산', palace: '돌마당', desert: '사막' };
function pitch(root) {
  const s = $('section', 'scr pitch', root), a = bg(s, 'assets/ui/pitch_grass.webp', 'low'); bar(s, t('pitch.title'), t('pick.step', { n: 3, total: 5 }));
  const f = $('div', 'pinfo fade', s), nm = $('b', 'cut', f), d = $('p', null, f), g = $('div', 'pfacts fade', s);
  const tiles = strip(s, PLIST.map((p) => ({ name: SURF[p.id] || p.name, paint: (c) => (p.ph ? img(c, `assets/ui/pitch_${p.id}_s.webp`, 'thumb') : $('span', 'thumb cut', c, '?')) })), (i) => pick(i)); act(s, t('pick.select'), 'options');
  let at = -1; const wd = (v, l) => (v < l[0] ? 0 : v < l[1] ? 1 : 2);
  function pick(i, quiet) { at = (i + 9) % 9; const p = PLIST[at]; tiles.forEach((b, k) => b.classList.toggle('on', k === at)); a.style.backgroundImage = p.ph ? `url(assets/ui/pitch_${p.id}.webp)` : 'url(art/key_night.webp)'; nm.textContent = p.name; d.textContent = p.desc; g.textContent = '';
    if (p.ph) for (const [l, v] of [['공 구르기', ['길게', '보통', '짧게'][wd(p.ph.ballFriction, [2.5, 4.5])]], ['공 튀기', ['낮게', '보통', '높게'][wd(p.ph.ballBounce, [.52, .66])]], ['발밑', ['미끄러움', '조금 무름', '단단함'][wd(p.ph.traction, [.65, .9])]], ['위험 요소', p.hz.map((h) => HZ[h]).join(', ') || '없음']]) { const r = $('div', 'pf', g); $('span', null, r, l); $('b', null, r, v); }
    if (!quiet) { anim(a, [{ scale: 1.06, opacity: .4 }, { scale: 1, opacity: 1 }], { duration: 220 }); anim(f, [{ translate: px(-40 * U), opacity: 0 }, { translate: '0px', opacity: 1 }], { duration: 170 }); } }
  pick(+(q.get('i') || 0), true); s.key = (k) => { if (k === 'right') pick(at + 1); else if (k === 'left') pick(at - 1); }; s.next = () => 'options'; return s;
}
// ── 경기 설정 ──
const vsMini = (p, a, b) => { const m = $('div', 'mini', p); [a, b].forEach((id, i) => { const d = $('div', 'mt', m); const c = $('span', 'cr', d); teamCrest(c, id); $('b', 'cut', d, (TM(id) ? TM(id).name : CLUBS[id].nick).replace(/\(.+\)$/, '')); if (!i) $('span', 'cut vv', m, 'VS'); }); return m; };
function options(root) {
  const s = $('section', 'scr options', root); bg(s, 'assets/ui/pitch_grass.webp', 'deep'); bar(s, t('opt.headline'), t('pick.step', { n: 4, total: 5 }));
  const L = $('div', 'left', s), R = $('div', 'right', s), on = [t('common.on'), t('common.off')], desc = ['half', 'diff', 'ball', 'hazards', 'kiSpeed', 'kiFull', 'watch'];
  const rows = [['경기 시간', ['1분', '2분', '3분'], 1], [t('opt.diff'), ['쉬움', '보통', '어려움', '전설'], 1], [t('opt.ball'), BALLS.map((b) => b.name.replace('2022·2026', '2026')), 0], [t('opt.hazards'), on, 0], [t('opt.kiSpeed'), [t('opt.kiSpeed.normal'), t('opt.kiSpeed.fast')], 0], [t('opt.kiFull'), on, 1], [t('menu.watch'), on, 1]].map(([l, o, v], i) => { const e = $('div', 'line', L); $('span', 'lb', e, l); let ic = null; if (i === 2) ic = img(e, 'assets/balls/classic_icon.webp', 'bic'); const c = choice(e, o, v, (k) => { if (ic) ic.src = `assets/balls/${BALLS[k].id}_icon.webp`; }); return { el: e, step: c.step }; });
  vsMini(R, 'kor', 'fra'); const p = $('div', 'pcard', R); img(p, 'assets/ui/pitch_grass_s.webp'); $('b', null, p, PITCHES[0].name); const d = $('p', 'odesc', R); act(s, t('common.start'), 'vs'); s.style.setProperty('--c', SLAB.kor[0]);
  lister(s, rows, (i) => { d.textContent = i === 6 ? t('menu.desc.watch') : t('opt.desc.' + desc[i]).split('. ')[0].replace(/\.?$/, '.'); })(+(q.get('i') || 1)); s.next = () => 'vs'; return s;
}
// ── 로딩 ── 통로 끝의 경기장. 막대는 화면 맨 아래 한 줄
function loading(root) {
  const s = $('section', 'scr loading', root); bg(s, 'tunnel', 'low'); s.style.setProperty('--c', SLAB.kor[0]);
  const b = $('div', 'ltop fade', s); vsMini(b, 'kor', 'fra');
  const f = $('div', 'lfoot', s), l = $('div', null, f); $('b', 'cut', l, PITCHES[0].name); const p = $('p', 'tip', l); const tip = T['loading.tip.2'].split('. '); p.textContent = tip.join('. ').replace(/\{\w+\}/g, '');
  const n = $('div', 'num pct', s, '72'); $('small', null, n, '%'); const m = $('div', 'lbar', s); $('i', null, m).style.width = '72%'; s.next = () => 'hud'; return s;
}
// ── 일시정지 ── 경기는 오른쪽에 그대로 보인다
function pause(root) {
  const s = $('section', 'scr pause', root); bg(s, 'art/match.webp', 'side'); scorebug(s); s.style.setProperty('--c', SLAB.kor[0]);
  const L = $('div', 'plist', s); $('div', 'sm', L, t('pause.title')); const rows = ['resume', 'restart', 'view', 'help', 'quit'].map((k) => { const b = $(k === 'view' ? 'div' : 'button', 'line pickrow', L); $('span', 'lb cut', b, t('pause.' + k)); let c = null; if (k === 'view') c = choice(b, ['diagonal', 'broadcast', 'close'].map((x) => t('set.view.' + x)), 0); if (k === 'help') b._to = 'help'; if (k === 'quit') b._to = 'main'; if (k === 'resume') b._to = 'hud'; if (k === 'restart') b._to = 'loading'; return { el: b, step: c && c.step }; });
  lister(s, rows)(+(q.get('i') || 0)); s.next = () => rows[s.at()].el._to; return s;
}
// ── 결과 ── 이긴 쪽의 최우수 선수가 화면 절반을 차지한다
function result(root) {
  const lose = q.has('lose'), A = TM('kor'), B = TM('fra'), mvp = lose ? 'napoleon' : 'gwanggaeto', s = $('section', 'scr result', root); bg(s, 'night', 'deep');
  const hs = heroSlab(s, PHONE ? 470 : 512, { size: 1.24, eye: .3, nudge: 10 }); hs.set(mvp, null, true); s.lay = hs.lay;
  $('div', 'word cut fade', s, t(lose ? 'result.lose' : 'result.win')); const sc = $('div', 'rs fade', s); [A, B].forEach((x, i) => { const d = $('div', 'rt r' + i, sc); const c = $('span', 'cr', d); teamCrest(c, x.id); $('span', null, d, x.name); }); $('b', 'num', sc, lose ? '1' : '3'); $('i', null, sc, ':'); $('b', 'num', sc, lose ? '2' : '2');
  const tb = $('div', 'rstat', s); [['슛', 9, 7], ['유효 슛', 6, 4], ['패스 성공', '81%', '76%'], ['공 뺏기', 12, 9], ['필살기', 5, 4], ['선방', 2, 3], ['점유율', '54%', '46%']].forEach(([l, a, b]) => { const r = $('div', 'rl rowin', tb), va = parseFloat(a), vb = parseFloat(b); $('b', 'num' + (va < vb ? ' lo' : ''), r, a); const m1 = $('div', 'mb', r); $('i', null, m1).style.width = va / (va + vb) * 100 + '%'; $('span', null, r, l); const m2 = $('div', 'mb', r); $('i', null, m2).style.width = vb / (va + vb) * 100 + '%'; $('b', 'num' + (vb < va ? ' lo' : ''), r, b); });
  s.style.setProperty('--c0', SLAB.kor[0]); s.style.setProperty('--c1', SLAB.fra[0]);
  const m = $('div', 'mvp', s); $('span', 'sm', m, t('result.mvp')); $('b', 'cut', m, HEROES[mvp].name); $('span', null, m, lose ? '2골' : '2골 도움 1개'); $('span', 'best', m, `${t('result.arcade.speed')} 141 km/h`);
  act(s, t(lose ? 'result.again.lose' : 'result.again'), 'loading'); subs(s, [[t('result.menu'), 'main']]); s.next = () => 'loading'; return s;
}
