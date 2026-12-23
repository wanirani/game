// ── 컵 대진표 ── 세 단이 왼쪽에서 오른쪽으로 좁아지고, 끝에 컵이 서 있다
function cup(root) {
  const s = $('section', 'scr cup', root); bg(s, 'night', 'deep'); s.style.setProperty('--c', SLAB.kor[0]); bar(s, t('cup.title'), '4강, 상대는 프랑스');
  const R = [['8강', '한빛 경기장', [['kor', 3, 'jpn', 1], ['egy', 1, 'fra', 2, '골든골'], ['chn', 0, 'eng', 2], ['ita', 1, 'gre', 3]]], ['4강', '궁궐 돌마당', [['kor', '', 'fra', ''], ['eng', '', 'gre', '']]], ['결승', '한빛 경기장', [[null, '', null, '']]]];
  const g = $('div', 'brk', s); R.forEach(([n, p, F], ri) => { const c = $('div', 'col k' + ri, g), h = $('div', 'rh', c); $('b', 'cut', h, n); $('span', 'sm', h, p); const w = $('div', 'fx', c); F.forEach((f, k) => { const cur = ri === 1 && !k, b = $('div', 'fix rowin' + (cur ? ' now' : '') + (ri === 2 ? ' tbd' : ''), w); for (const [id, v, o] of [[f[0], f[1], f[3]], [f[2], f[3], f[1]]]) { const r = $('div', 'ft' + (id === 'kor' ? ' mine' : '') + (v !== '' && v < o ? ' out' : ''), b), cr = $('span', 'cr', r); if (id) teamCrest(cr, id); $('span', 'nm', r, id ? TEAM[id].name.replace(/\(.+\)$/, '') : t('cup.tbd')); if (f[4] && v > o) $('em', null, r, f[4]); $('b', 'num', r, v === '' ? '' : String(v)); } }); });
  const ln = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); ln.setAttribute('class', 'join'); s.insertBefore(ln, g); s.lay = () => { ln.textContent = ''; const cs = [...g.children].map((c) => [...c.querySelectorAll('.fix')].map((f) => f.getBoundingClientRect())); cs.slice(0, -1).forEach((c, i) => c.forEach((r, k) => { const n = cs[i + 1][k >> 1], p = document.createElementNS('http://www.w3.org/2000/svg', 'path'), x = (r.right + n.left) / 2; p.setAttribute('d', `M${r.right} ${(r.top + r.bottom) / 2}H${x}V${(n.top + n.bottom) / 2}H${n.left}`); ln.appendChild(p); })); }; s.lay();
  img(s, 'assets/ui/trophy.webp', 'cupart fade'); act(s, t('cup.play'), 'vs'); subs(s, [[t('cup.toMenu'), 'main'], [t('cup.abandon'), null]]); s.next = () => 'vs'; return s;
}
// ── 드림팀 ── 위에는 고른 다섯의 칸, 아래에는 마흔 명의 벽
function dream(root) {
  const s = $('section', 'scr dream', root), D = LIST[8], SL = ['GK', 'DF', 'MF', 'FW', 'FW']; s.style.setProperty('--c', '#ffc93c'); s.style.setProperty('--on', '#0b0c10');
  const st = $('div', 'dst', s), cs = D.line.map((h, i) => { const b = $('button', 'bl dc', st), n = $('div', 'in', b); $('div', 'paint', n).style.backgroundImage = `url(art/night_${HEROES[h].team}.webp)`; img(n, `assets/portraits/${h}.webp`, 'pt'); return b; }), nm = D.line.map((h, i) => { const d = $('div', 'dn', s); $('span', 'sm', d, SL[i] + (h === D.cap ? ' ' + t('team.captain') : '')); $('b', 'cut', d, HEROES[h].name); return d; });
  bar(s, '청룡', '저장 1번'); const pr = $('div', 'dperk', s); [['궁극기', '승리의 검'], ['유니폼', '황금']].forEach(([a, b]) => { const d = $('div', null, pr); $('span', 'sm', d, a); $('b', null, d, b); });
  const wall = $('div', 'dwall', s), all = TEAMS.flatMap((x) => x.line); let slot = 3; const cells = all.map((h) => { const b = $('button', 'dw' + (D.line.includes(h) ? ' in' : ''), wall); img(b, D.line.includes(h) ? `assets/portraits/${h}.webp` : `art/gray/${h}.webp`); $('span', null, b, HEROES[h].role); b._h = h; b.onclick = () => pick(cells.indexOf(b)); return b; });
  const ds = $('div', 'dsel', s); act(s, t('dream.save'), 'main'); subs(s, [[t('dream.play'), 'team'], [t('dream.delete'), null]]); let at = 0;
  function pick(i) { at = (i + 40) % 40; cells.forEach((c, k) => c.classList.toggle('on', k === at)); const h = HEROES[all[at]]; ds.textContent = ''; $('b', 'cut', ds, h.name); $('span', 'sm', ds, `${TEAM[h.team].name} ${h.role}`); STATS.forEach(([k, l]) => { const d = $('span', 'ds', ds); $('i', null, d, l); $('b', 'num', d, String(h.s[k])); }); }
  const lay = () => { const sh = st.offsetHeight, w = (W + K * sh) / 5; cs.forEach((b, i) => { const x = i * w - K * sh; b.style.setProperty('--x', px(x)); b.style.width = px(w + 1); const m = b.querySelector('.pt'), g = sh * 1.24, gy = .4 * sh; Object.assign(m.style, { width: px(g), height: px(g), top: px(gy - .33 * g), left: px(K * (sh - gy) + w / 2 - .5 * g) }); nm[i].style.left = px(Math.max(x + K * 40 * U + 22 * U, 22 * U)); }); cs.forEach((b, i) => b.classList.toggle('on', i === slot)); nm.forEach((b, i) => b.classList.toggle('on', i === slot)); };
  s.lay = lay; lay(); pick(+(q.get('i') || 18)); const per = PHONE ? 14 : 20; s.key = (k) => pick(at + ({ left: -1, right: 1, up: -per, down: per }[k] || 0)); return s;
}
// ── 수련 ──
function practice(root) {
  const s = $('section', 'scr practice', root); bg(s, 'training'); s.style.setProperty('--c', SLAB.kor[0]); bar(s, t('practice.title'), t('practice.doneCount', { done: 7, total: 10 }));
  const L = $('div', 'left tight', s), R = $('div', 'right', s), best = [21.4, 38.0, 44.2, 61.7, 72.5, 18.9, 47.3]; const all = [...DRILLS, { id: 'free', goals: [] }], NEED = { run: '40 m', sprint: '20 m', cutback: 2, short: 5, long: 3, charged: 3, perfect: 2, goal: 2, curve: 3, curveGoal: 1, header: 2, volley: 2, combo: 3, tackle: 3, barge: 2, dodge: 3, counter: 2, spShot: 1, spDribble: 1, spDefense: 1, save: 2 };
  const rows = all.map((d, i) => { const b = $('button', 'line pickrow', L); $('span', 'num ix', b, i < 10 ? String(i + 1) : ''); $('span', 'lb', b, d.id === 'free' ? t('practice.free') : t('practice.drill.' + d.id)); $('span', 'sm', b, i < 7 ? `${best[i].toFixed(1)}초` : ''); $('i', 'done' + (i < 7 ? ' f' : ''), b).hidden = i > 9; return { el: b }; });
  const nm = $('b', 'cut rt', R), d = $('p', null, R), g = $('div', 'goals', R), m = $('div', 'sm2', R); act(s, t('practice.start'), 'hud'); subs(s, [[t('practice.demo'), 'hud']]);
  lister(s, rows, (i) => { const x = all[i], free = x.id === 'free'; nm.textContent = free ? t('practice.free') : t('practice.drill.' + x.id); d.textContent = ''; const txt = free ? t('practice.freeDesc').split('. ')[0] + '.' : (T[`practice.drill.${x.id}.desc.touch.football`] || T[`practice.drill.${x.id}.desc.touch`] || T[`practice.drill.${x.id}.desc`]); caps(d, txt); g.textContent = ''; x.goals.forEach((k) => { const r = $('div', 'pf', g); $('span', null, r, t(`practice.goal.${x.id}.${k}`)); $('b', 'num', r, String(NEED[k] || 1)); }); m.textContent = free ? '' : i < 7 ? t('practice.best', { s: best[i].toFixed(1), n: 2 }) : t('practice.noRecord'); })(+(q.get('i') || 7)); s.next = () => 'hud'; return s;
}
const CAP = { A: 'A', B: 'B', C: 'C', S: 'S', ULT: '궁극기', LOB: 'A', THR: 'A', HIT: 'B', SLIDE: 'A', CURL: 'B', CHIP: 'B', MOVE: '왼쪽 스틱', RUN: '달리기', RUN1: '달리기', SW: '전환', VIEW: '', PAUSE: '' };
function caps(p, txt) { for (const x of txt.split(/(\{\w+\})/)) { const m = /^\{(\w+)\}$/.exec(x); if (m) $('span', 'keyc', p, CAP[m[1]] ?? m[1]); else if (x) p.appendChild(document.createTextNode(x)); } }
// ── 설정 ──
const OO = [t('common.on'), t('common.off')], PCT = Array.from({ length: 11 }, (_, i) => i * 10 + '%'), so = (id, l) => l.map((v) => t(`set.${id}.${v}`));
const SETS = [
  ['control', 'napoleon', [['scheme', ['football', 'classic'], 0], ['autoSwitch', ['always', 'assist', 'off'], 1], ['stickFrame', ['camera', 'world'], 0], ['recvAssist', ['full', 'soft', 'off'], 0], ['haptics', OO, 0], ['touchSize', PCT, 10], ['touchOpacity', PCT, 7]]],
  ['screen', 'leonardo_da_vinci', [['quality', ['auto', 'low', 'mid', 'high', 'ultra'], 0], ['view', ['diagonal', 'broadcast', 'close'], 0], ['camera', ['near', 'normal', 'far'], 1], ['shake', ['0', '0.5', '1', '1.5'], 2], ['reduceFlash', OO, 1], ['introVideo', OO, 0]]],
  ['sound', 'guan_yu', [['music', PCT, 7], ['sfx', PCT, 9], ['crowd', PCT, 8], ['voice', PCT, 10]]],
  ['match', 'zhuge_liang', [['flightSlow', ['long', 'normal', 'short'], 1], ['cutin', ['full', 'short', 'off'], 0], ['replay', ['goal', 'goalSave', 'off'], 0], ['popupSize', ['small', 'normal', 'big'], 1], ['radar', OO, 0], ['commentary', OO, 0]]],
  ['save', 'alexander', [['save1'], ['save2'], ['save3']]],
];
function settings(root) {
  const s = $('section', 'scr settings', root); bg(s, 'night', 'deep'); const hs = heroSlab(s, PHONE ? 612 : 616, { size: 1.2, eye: .32, nudge: 6 }); let tab = 0;
  const h = bar(s, t('set.title')), tb = tabs(h, SETS.map((x) => t('set.tab.' + x[0])), 0, (i) => open(i)), L = $('div', 'left', s), dc = $('p', 'sdesc', s);
  function open(i, quiet) { tab = (i + 5) % 5; const [id, hero, list] = SETS[tab]; tb.forEach((b, k) => b.classList.toggle('on', k === tab)); hs.set(hero, null, quiet); L.textContent = '';
    const rows = list.map(([k, o, v], n) => { const e = $('div', 'line', L); if (id === 'save') { $('span', 'lb', e, `${n + 1}번 칸`); $('span', 'sm sv', e, n ? '비어 있음' : '최범준, 1시즌 4라운드'); const c = $('div', 'cells', e); (n ? ['가져오기'] : ['내보내기', '가져오기', '지우기']).forEach((x) => $('button', 'cell', c, x)); return { el: e }; } $('span', 'lb', e, t('set.' + k)); const opts = typeof o[0] === 'string' && T[`set.${k}.${o[0]}`] ? so(k, o) : o; let c; c = choice(e, opts, v, (x) => { list[n][2] = x; tell(n); }); return { el: e, step: c.step }; });
    const tell = (n) => { const [k, o, v] = list[n]; dc.textContent = id === 'save' ? t('set.desc.saveAt') : T[`set.desc.${k}.${o[v]}`] || T['set.desc.' + k] || T['set.desc.vol.' + k] || ''; };
    lister(s, rows, tell)(+(q.get('r') || 0)); if (!quiet) L.querySelectorAll('.line').forEach((e, n) => anim(e, [{ translate: px(-40 * U), opacity: 0 }, { translate: '0px', opacity: 1 }], { duration: 160, delay: 14 * n })); }
  s.tab = (d) => open(tab + d); s.lay = () => hs.lay(); open(+(q.get('i') || 1), true); return s;
}
// ── 조작법 ──
const HP = [['attack', 'alexander', ['move', 'run', 'pass', 'lob', 'through', 'shoot', 'spin']], ['defense', 'yi_sunsin', ['switch', 'hit', 'barge', 'slide', 'dodge', 'counter', 'air']], ['shots', 'jeanne_darc', ['drive', 'low', 'curl', 'chip', 'aerial', 'overhead', 'diving']], ['special', 'guan_yu', ['spShot', 'spDribble', 'spDefense', 'spSave', 'clash', 'ult', 'ki']], ['switch', 'zhuge_liang', ['switch', 'view', 'pause', 'gauge', 'stamina', 'ring', 'radar']]];
function help(root) {
  const s = $('section', 'scr help', root); bg(s, 'training', 'deep'); const hs = heroSlab(s, PHONE ? 700 : 742, { size: 1.12, eye: .3, nudge: 20 }), h = bar(s, t('help.title')); let tab = 0;
  const tb = tabs(h, HP.map((x) => t('help.tab.' + x[0])), 0, (i) => open(i)), L = $('div', 'left hl', s); const dv = $('div', 'hdev', s); $('span', 'sm', dv, t('help.viewScheme')); choice(dv, ['터치', '키보드', '패드'], 0);
  const g = (k, x) => T[`${k}.${x}.touch.football`] || T[`${k}.${x}.touch`] || T[`${k}.${x}.football`] || T[`${k}.${x}`] || '';
  function open(i, quiet) { tab = (i + 5) % 5; const [, hero, list] = HP[tab]; tb.forEach((b, k) => b.classList.toggle('on', k === tab)); hs.set(hero, null, quiet); L.textContent = ''; list.forEach((x) => { const e = $('div', 'hr rowin', L); $('b', null, e, g('help.n', x)); const k = $('span', 'hk', e); caps(k, g('help.r', x)); caps($('span', 'hd', e), g('help.d', x)); }); }
  s.tab = (d) => open(tab + d); s.key = (k) => { if (k === 'tab-' || k === 'left') open(tab - 1); else if (k === 'tab+' || k === 'right') open(tab + 1); }; s.lay = () => hs.lay(); open(+(q.get('i') || 0), true); return s;
}
