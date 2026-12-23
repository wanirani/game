// src/ui/screens/bodies.js — 타이틀 뒤에 받는 화면 몸통: 메인 메뉴 · 팀 고르기 · 경기장 고르기 · VS (스포츠풍 스킨, docs/FABLE_PLAN.md 2.2). 담당 ui.
// flow.js 가 처음부터 가진 화면 파일(menu · teamselect · pitchselect · vs .js)은 다른 화면이 같이 쓰는 작은 함수만 남기고,
// 화면을 그리는 몸통은 여기에 둔다 — index.js 의 show() 가 타이틀 뒤 첫 화면에서 import() 로 받아 ui.kx 에 둔다(타이틀까지 받는 양에 들지 않는다).
// 그림 놓기 · 팀 견주기(kitart.js)도 여기서 다시 내보낸다: ui.kx.crest · ui.kx.art … (로딩 화면이 쓴다).

import { t, clean } from '../text.js';
import { BALANCE } from '../../data/index.js';
import * as K from '../kitart.js';
import { titleKeyFor, teamInfo, lineupOf } from './teamselect.js';
import { halfLabel, matchupEl } from './pitchselect.js';
import { sidesOf } from './vs.js';

export * from '../kitart.js';

// ── 메인 메뉴 (GDD 16.1 의 모드 차례) ─────────────────────────────────────────
// 왼쪽에 세로 목록 하나, 오른쪽에 고른 모드의 큰 그림 · 설명 · 내 기록. → 고른 이름 | 'title' (뒤로)
// 기록은 모드 화면과 같은 검사를 거친다: 저장이 있을 때만 그 모드의 로직(tournament · practice · dreamteam)을 import() 로 받아 읽는다.

const DRILL_COUNT = 10;

/** 저장소 → 메뉴의 기록 줄 { wins, losses, cups, cup: { team, round } | null, drills, dreams }. 모드 화면이 버리는 저장은 세지 않는다 */
export async function menuRecords(ctx) {
  const save = ctx.save;
  const out = { wins: 0, losses: 0, cups: 0, cup: null, drills: 0, dreams: 0 };
  if (!save) return out;
  const nations = new Set(ctx.data ? ctx.data.listTeams().map((x) => x.id) : []);
  const count = (v) => (Number.isInteger(v) && v > 0 && v < 1e6 ? v : 0);
  const rec = save.get('records', null);
  const teams = rec && rec.teams && typeof rec.teams === 'object' && !Array.isArray(rec.teams) ? rec.teams : {};
  for (const [id, r] of Object.entries(teams)) {
    if (!nations.has(id) || !r || typeof r !== 'object') continue;
    out.wins += count(r.w); out.losses += count(r.l); out.cups += count(r.cups);
  }
  const has = (key) => save.get(key, null) !== null;
  const dreamKeys = [0, 1, 2].filter((i) => has('dream.' + i));
  const [T, P, D] = await Promise.all([
    has('cup') ? import('../tournament.js').catch(() => null) : null,
    has('practice') ? import('../practice.js').catch(() => null) : null,
    dreamKeys.length ? import('../dreamteam.js').catch(() => null) : null,
  ]);
  const cup = T ? T.loadCup(save) : null;
  if (cup) {
    let team = cup.human;
    try { team = clean(ctx.data.getTeam(cup.human).name); } catch { team = String(cup.human); }
    const rounds = BALANCE.modes.cup.rounds;
    out.cup = { team, round: cup.champion ? rounds[rounds.length - 1] : (rounds[cup.round] || rounds[rounds.length - 1]) };
  }
  if (P) out.drills = P.practiceDoneCount(save);
  if (D) out.dreams = D.listDreams(save).filter(Boolean).length;
  return out;
}

export async function menuScreen(ui, params = {}) {
  const r = await menuRecords(ui.ctx);
  const items = [
    ['quick', 'menu.quick'],
    ['cup', r.cup ? 'menu.cupResume' : 'menu.cup'],
    ['career', 'menu.career'],
    ['dream', 'menu.dream'],
    ['practice', 'menu.practice'],
    ['watch', 'menu.watch'],
    ['settings', 'menu.settings'],
    ['help', 'menu.help'],
    ['title', 'menu.toTitle'],
  ];
  return ui.screen({
    name: 'menu',
    cls: 'ui-menu',
    title: t('menu.title'),
    back: 'title',
    focusKey: params.focus,
    build: (panel, kit) => {
      // 왼쪽: 모드 목록 하나. 줄 수(--n)와 차례(--i)로 CSS 가 줄 높이와 비스듬한 줄 맞춤을 정한다 — 모드가 늘면 줄이 낮아지고, 더 늘면 굴러간다
      const list = kit.el('div', 'ui-list ui-menu-list', panel);
      panel.style.setProperty('--n', String(items.length));
      // 오른쪽: 고른 모드의 큰 그림(ui/bg_<모드>.webp) 아래에 이름 · 한 줄 설명 · 내 기록
      const side = kit.el('div', 'ui-menu-side', kit.root);
      const nameEl = kit.el('div', 'ui-menu-name', side);
      const descEl = kit.el('div', 'ui-menu-desc', side);
      const recs = kit.el('div', 'ui-menu-recs', side);
      const line = (txt) => kit.el('span', 'ui-menu-rec', recs, txt);
      line(t('menu.rec.wl', { w: r.wins, l: r.losses }));
      line(t('menu.rec.cups', { n: r.cups }));
      if (r.cup) line(t('menu.rec.cupNow', { team: r.cup.team, round: r.cup.round }));
      line(t('menu.rec.practice', { n: r.drills, total: DRILL_COUNT }));
      line(t('menu.rec.dreams', { n: r.dreams }));
      items.forEach(([value, key], i) => {
        kit.row(list, {
          kind: 'button', key: value, label: t(key), value, main: value === 'quick',
          sfx: value === 'title' ? 'ui_back' : 'ui_ok',
          onFocus: () => {
            nameEl.textContent = t(key);
            descEl.textContent = t('menu.desc.' + (value === 'title' ? 'toTitle' : value));
            K.art(ui.ctx, kit.root, value === 'title' ? '' : value);
          },
        });
        list.lastChild.style.setProperty('--i', String(i));
      });
    },
  });
}

// ── 팀 고르기 ───────────────────────────────────────────────────────────────
// 두 팀을 나란히: 왼쪽 = 먼저 고르는 쪽, 오른쪽 = 상대(아직 고르지 않았으면 물음표). 가운데에 능력치 여섯 줄(등 맞대어 견줌)과 다섯 영웅, 아래에 문장 띠.

/** 팀 판의 별 세 갈래: [글자 열쇠, 능력치 평균 → 값] */
const GRADES = [
  ['team.grade.attack', (s) => (s.shot + s.power) / 2],
  ['hero.stat.defense', (s) => s.defense],
  ['hero.stat.speed', (s) => s.speed],
];

export function teamScreen(ui, params = {}) {
  const data = ui.ctx.data;
  const side = params.side === 1 ? 1 : 0;
  const taken = params.taken || null;
  const takenLabel = t(params.watch ? 'team.home' : 'team.you');
  const dreams = params.dreams || [];
  const choices = data.listTeams().map((x) => x.id);
  dreams.forEach((d, i) => { if (d) choices.push('dream' + i); });
  if (params.random) choices.push('random');
  const infos = choices.map((v) => teamInfo(data, v, dreams));
  let current = infos.find((x) => x.value === params.value && x.value !== taken) || infos.find((x) => x.value !== taken);
  let shownTaken = false;
  const spec = {
    name: 'teamselect',
    cls: 'ui-wide ui-pick ui-teams',
    step: params.n ? t('pick.step', { n: params.n, total: params.total || params.n }) : null,
    title: params.title || t(titleKeyFor(side, params.watch)),
    back: '',
  };
  spec.build = (panel, kit) => {
    const stage = kit.el('div', 'ui-ts', panel);
    const boxes = [kit.el('div', 'ui-ts-side', stage), null];
    const mid = kit.el('div', 'ui-ts-mid', stage);
    boxes[1] = kit.el('div', 'ui-ts-side ui-ts-right', stage);
    const cmp = kit.el('div', 'ui-cmp', mid);
    const five = kit.el('div', 'ui-lineup', mid);
    // 이미 고른 쪽(상대 팀을 고를 때의 내 팀)은 왼쪽에 서 있고, 지금 고르는 쪽이 띠를 따라 바뀐다
    const other = taken ? teamInfo(data, taken, dreams) : null;
    const mine = taken ? 1 : 0;
    let msg = null;   // 이미 고른 팀을 보고 있을 때의 알림 (결정이 아무 일도 하지 않는 까닭)
    const say = (on) => { if (msg) msg.textContent = on ? t('team.taken') : ''; };
    const paint = (info, isTaken) => {
      const c = info.colors || {};
      five.textContent = '';
      const s = [null, null];
      s[mine] = K.teamSide(ui, boxes[mine], info, isTaken ? takenLabel : null, mine === 0);
      s[1 - mine] = K.teamSide(ui, boxes[1 - mine], other, other ? takenLabel : null, mine === 1);
      const oc = (other && other.colors && other.colors.primary) || undefined;
      grade(boxes[mine], s[mine]);
      grade(boxes[1 - mine], s[1 - mine]);
      K.compare(cmp, s[0], s[1], mine === 0 ? c.primary : oc, mine === 1 ? c.primary : oc);
      if (info.kind === 'random') kit.el('div', 'ui-detail-desc', five, t('team.randomDesc'));
      else K.lineup(ui, five, lineupOf(data, info), c);
    };
    // 별: 공격(슛과 힘) · 수비 · 속도를 여덟 나라 가운데에서 견준 등급 1-3. 여섯 능력치를 다 더한 평균은 나라마다 6.83-6.93 으로 거의 같아
    // 별 한 줄로는 모두 3.5 였다. 실제 수는 가운데 막대에 그대로 있다
    const nations = data.listTeams().map((x) => K.teamStats(data, data.getTeam(x.id).lineup));
    const grade = (box, st) => {
      const rate = box.querySelector('.ui-ts-rate');
      if (!st || !rate) return;
      const en = rate.querySelector('.ui-ts-en');
      if (en) box.querySelector('.ui-ts-name').appendChild(en);
      rate.textContent = '';
      for (const [key, of] of GRADES) {
        const all = nations.map(of);
        const lo = Math.min(...all), hi = Math.max(...all);
        const v = Math.min(3, Math.max(1, 1 + (2 * (of(st) - lo)) / Math.max(0.01, hi - lo)));
        const cell = kit.el('span', 'ui-ts-grade', rate, t(key));
        kit.el('i', 'ui-stars3', cell).style.setProperty('--v', String(Math.round(v * 2) / 2));
      }
    };
    const strip = kit.el('div', 'ui-strip', panel);
    for (const info of infos) {
      const chip = kit.el('div', 'ui-card ui-strip-chip' + (info.kind !== 'nation' ? ' ui-card-extra' : ''), strip);
      K.crest(ui.ctx, info.kind === 'nation' ? info.value : null, info.colors, chip);
      kit.el('div', 'ui-card-name', chip, info.name);
      const isTaken = info.value === taken;
      if (isTaken) kit.el('div', 'ui-tag ui-card-tag', chip, takenLabel);
      const i = kit.item(chip, {
        key: info.value, value: info.value, disabled: isTaken, focusable: true, tapFirst: true, sfx: 'ui_ok',
        onFocus: () => {
          shownTaken = isTaken;
          if (!isTaken) current = info;
          for (const c of strip.children) c.classList.toggle('ui-picked', c === chip && !isTaken);
          boxes[mine].textContent = '';
          paint(info, isTaken);
          say(isTaken);
        },
      });
      if (current && info.value === current.value) spec.focus = i;
    }
    const buttons = kit.el('div', 'ui-btnrow', panel);
    msg = kit.el('div', 'ui-note ui-pick-msg', buttons, '');
    kit.row(buttons, { kind: 'button', label: t('common.back'), value: '', sfx: 'ui_back' });
    kit.row(buttons, {
      kind: 'button', label: t('pick.select'), cls: 'ui-btn-go',
      onActivate: () => {
        if (current && !shownTaken) return current.value;
        say(true);
        kit.sfx('ui_back');
        return undefined;
      },
    });
    if (current) paint(current, false);
  };
  return ui.screen(spec);
}

// ── 경기장 고르기 ─────────────────────────────────────────────────────────────

/** 카드의 작은 그림: 하늘 띠 + 바닥 두 색 */
function swatchBackground(pitch) {
  const look = pitch.look || {};
  const sky = (look.sky && (look.sky.horizon || look.sky.top)) || '#334';
  const g = (look.ground && look.ground.colors) || ['#3a6', '#295'];
  return `linear-gradient(180deg, ${sky} 0 30%, ${g[0]} 30% 64%, ${g[1] || g[0]} 64% 100%)`;
}

function renderDetail(kit, box, pitch, ui) {
  box.textContent = '';
  // 큰 그림 한 장 (ui/pitch_<id>.webp). 그림이 없으면 하늘 · 바닥 색 띠가 그대로 보인다
  const view = kit.el('div', 'ui-pitch-view' + (pitch ? '' : ' ui-swatch-random'), box);
  if (pitch) {
    view.style.background = swatchBackground(pitch);
    K.img(ui.ctx, `ui/pitch_${pitch.id}.webp`, 'ui-swatch-img', view);
  }
  const head = kit.el('div', 'ui-detail-head', box);
  if (!pitch) {
    kit.el('span', 'ui-detail-name', head, t('pitch.random'));
    kit.el('div', 'ui-detail-desc', box, t('pitch.randomDesc'));
    return;
  }
  kit.el('span', 'ui-detail-name', head, clean(pitch.name));
  kit.el('span', 'ui-detail-en', head, clean(pitch.surface || ''));
  if (pitch.desc) kit.el('div', 'ui-detail-desc', box, clean(pitch.desc));
  if (pitch.tip) kit.el('div', 'ui-detail-tip', box, clean(pitch.tip));
}

export function pitchScreen(ui, params = {}) {
  const data = ui.ctx.data;
  const pick = params.pick || { pitch: 'grass' };
  const pitches = data.listPitches();
  const spec = {
    name: 'pitchselect',
    cls: 'ui-wide ui-pick',
    step: params.n ? t('pick.step', { n: params.n, total: params.total || params.n }) : null,
    title: t('pitch.title'),
    back: '',
  };
  spec.build = (panel, kit) => {
    if (pick.home && pick.away) matchupEl(kit, panel, ui, pick.home, pick.away, params.dreams);
    const cols = kit.el('div', 'ui-cols', panel);
    const grid = kit.el('div', 'ui-grid ui-grid-3', cols);
    const detail = kit.el('div', 'ui-detail ui-detail-pitch', cols);
    const choices = [...pitches, null];
    const ids = choices.map((p) => (p ? p.id : 'random'));
    if (!ids.includes(pick.pitch)) pick.pitch = pitches[0].id;
    const cards = [];
    for (const pitch of choices) {
      const id = pitch ? pitch.id : 'random';
      const card = kit.el('div', 'ui-card ui-pitch-card', grid);
      const sw = kit.el('div', 'ui-swatch', card);
      if (pitch) {
        sw.style.background = swatchBackground(pitch);
        K.img(ui.ctx, `ui/pitch_${pitch.id}_s.webp`, 'ui-swatch-img', sw);
      } else sw.classList.add('ui-swatch-random');
      kit.el('div', 'ui-card-name', card, pitch ? clean(pitch.name) : t('pitch.random'));
      cards.push(card);
      // 카드에 올라가면 설명을 보여 주고 그 경기장을 고른다. 정하면(Enter · 누름) 다음 화면으로.
      const i = kit.item(card, {
        key: id, tapFirst: true, sfx: 'ui_ok',
        onFocus: () => {
          pick.pitch = id;
          for (const c of cards) c.classList.toggle('ui-picked', c === card);
          renderDetail(kit, detail, pitch, ui);
        },
        onActivate: () => 'next',
      });
      if (pick.pitch === id) spec.focus = i;
    }
    const buttons = kit.el('div', 'ui-btnrow', panel);
    kit.row(buttons, { kind: 'button', label: t('common.back'), value: '', sfx: 'ui_back' });
    kit.row(buttons, { kind: 'button', label: t('common.next'), value: 'next', cls: 'ui-btn-go' });
    renderDetail(kit, detail, pitches.find((p) => p.id === pick.pitch) || null, ui);
  };
  return ui.screen(spec);
}

// ── VS ──────────────────────────────────────────────────────────────────────

const AUTO_MS = 5000;
const ROLES = ['GK', 'DF', 'MF', 'FW', 'FW'];

/** 한 팀: 주장 흉상(금박 틀) · 문장 · 이름 판 · 주장 이름(붓글씨 — 영웅은 금박) · 다섯 영웅. id = 나라 id | null (드림팀) */
function teamPanel(kit, parent, ui, info, tag, right, id) {
  const box = kit.el('div', 'ui-vs-team' + (right ? ' ui-vs-right' : ''), parent);
  const top = kit.el('div', 'ui-vs-top', box);
  K.bust(ui, info.captain, info.colors, top, !right);
  const idBox = kit.el('div', 'ui-vs-id', top);
  if (!(ui.clubArt && info.club && ui.clubArt.crest(info.club, idBox, 'cr-vsbig-crest'))) K.crest(ui.ctx, id, info.colors, idBox, true);
  const head = kit.el('div', 'ui-vs-head', idBox);
  kit.el('span', 'ui-vs-name', head, info.name);
  if (tag) kit.el('span', 'ui-tag', head, tag);
  const nameOf = (hid) => { try { return clean(ui.ctx.data.getHero(hid).name); } catch { return hid; } };
  if (info.captain) {
    const cap = kit.el('div', 'ui-vs-cap', idBox, nameOf(info.captain));
    if (typeof info.captain !== 'string') cap.style.fontFamily = 'var(--font-ui)';
  }
  const row = kit.el('div', 'ui-vs-heroes', box);
  info.lineup.forEach((hid, i) => {
    const cell = kit.el('div', 'ui-vs-hero', row);
    cell.appendChild(ui.portrait(hid, 56, { colors: info.colors }, ROLES[i]));
    kit.el('div', 'ui-vs-hname', cell, nameOf(hid));
    const tags = kit.el('div', 'ui-vs-tags', cell);
    kit.el('span', 'ui-tag ui-tag-role', tags, t('role.' + ROLES[i]));
    if (hid === info.captain && typeof hid === 'string') kit.el('span', 'ui-tag ui-tag-captain', tags, t('team.captain'));
  });
}

export function vsScreen(ui, params = {}) {
  const data = ui.ctx.data;
  const cfg = (params.intent && params.intent.config) || { home: 'kor', away: 'fra', pitch: 'grass', halfSeconds: 120, difficulty: 'normal', humans: [{ team: 0 }] };
  const [home, away] = sidesOf(data, cfg);
  const humanTeams = (cfg.humans || []).map((h) => h.team);
  const tagOf = (i) => (humanTeams.includes(i) ? t('vs.you') : t('vs.cpu'));
  let pitchName = cfg.pitch;
  const ground = params.intent && params.intent.context && params.intent.context.venue;     // 도전 모드의 구장 이름
  try { pitchName = (ground && ground.name) || clean(data.getPitch(cfg.pitch).name); } catch { pitchName = String(cfg.pitch); }
  const diff = Array.isArray(cfg.difficulty) ? cfg.difficulty[humanTeams.includes(1) ? 0 : 1] : cfg.difficulty;
  const diffName = (BALANCE.ai.difficulty[diff] && BALANCE.ai.difficulty[diff].name) || diff;
  let timer = 0;
  let raf = 0;
  const spec = {
    name: 'vs',
    cls: 'ui-vs',
    step: params.n ? t('pick.step', { n: params.n, total: params.total || params.n }) : null,
    back: '',
    focusKey: 'go',
  };
  spec.build = (panel, kit) => {
    // 뒤: ui/bg_vs.webp 위에 팀 색 두 쪽 (번개를 따라 62% → 38% 로 비스듬히 가른다 — css)
    K.art(ui.ctx, kit.root, 'vs');
    for (const [i, s] of [home, away].entries()) kit.el('div', 'ui-vs-half' + (i ? ' ui-vs-half-r' : ''), kit.root).style.setProperty('--c1', s.colors.primary);
    const idOf = (v) => (typeof v === 'string' ? v : null);
    const stage = kit.el('div', 'ui-vs-stage', panel);
    teamPanel(kit, stage, ui, home, tagOf(0), false, idOf(cfg.home));
    kit.el('div', 'ui-vs-mark', stage, 'VS');
    teamPanel(kit, stage, ui, away, tagOf(1), true, idOf(cfg.away));
    const info = kit.el('div', 'ui-vs-info', panel);
    kit.el('span', 'ui-chip', info, t('vs.pitch', { name: pitchName }));
    if (humanTeams.length) kit.el('span', 'ui-chip', info, t('vs.diff', { name: diffName }));
    kit.el('span', 'ui-chip', info, halfLabel(cfg.halfSeconds || 120));
    // 양 팀에 같은 영웅이 있어도 된다 (ARCHITECTURE 4.x 드림팀 규칙) — 헷갈리지 않게 그 규칙을 알린다
    if (home.lineup.some((id) => away.lineup.includes(id))) kit.el('div', 'ui-note ui-vs-same', panel, t('vs.sameHero'));
    const bar = kit.el('div', 'ui-bar ui-vs-bar', panel);
    const fill = kit.el('div', 'ui-bar-fill', bar);
    const buttons = kit.el('div', 'ui-btnrow ui-btnrow-center', panel);
    kit.row(buttons, { kind: 'button', key: 'back', label: t('common.back'), value: '', sfx: 'ui_back' });
    kit.row(buttons, { kind: 'button', key: 'go', label: t('vs.go'), value: 'go', main: true, cls: 'ui-btn-go', sfx: 'ui_start' });
    if (params.auto === false || typeof requestAnimationFrame !== 'function') { fill.style.transform = 'scaleX(1)'; return; }
    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const tickBar = () => {
      if (!kit.alive()) return;
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      fill.style.transform = `scaleX(${Math.max(0, 1 - (now - t0) / AUTO_MS).toFixed(3)})`;
      raf = requestAnimationFrame(tickBar);
    };
    raf = requestAnimationFrame(tickBar);
    timer = setTimeout(() => { if (kit.alive()) { kit.sfx('ui_start'); kit.close('go'); } }, AUTO_MS);
  };
  return ui.screen(spec).finally(() => { clearTimeout(timer); if (raf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(raf); });
}
