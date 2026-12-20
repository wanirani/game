// src/ui/screens/dream.js — 드림팀 편성 (GDD 16.1 팀 편성). 담당 ui.
// 처음 열 때 flow.js 가 import() 로 받는다. 규칙 · 저장(herokick.dream.0-2)은 dreamteam.js, 이 파일은 화면과 흐름:
//   runDream(ui)        : 편성 화면 ↔ 영웅 고르기. 저장 · 지우기(묻고) · "이 팀으로 경기"(저장 뒤 상대 고르기부터) → Intent | null
//   default(ui, params) : 한 화면. params.mode = 'edit' (기본) | 'pick'. uilab 은 1번 칸의 새 편성으로 띄운다.
// 편성 화면: 저장 칸 · 팀 이름(좌우로 이름 보기, 정하기로 직접 입력) · 유니폼 · 다섯 칸 카드(GK DF MF FW FW) · 주장 · 막는 이유.
// 영웅 고르기: 그 칸에 설 수 있는 영웅(GK 칸은 골키퍼 8명, 필드 칸은 32명)의 초상 · 능력치 · 필살기 이름.

import { t, clean } from '../text.js';
import * as D from '../dreamteam.js';
import * as K from '../kitart.js';
import { pickMatch } from '../flow.js';

const STATS = ['speed', 'power', 'shot', 'pass', 'defense', 'tech'];
const KINDS = ['shot', 'dribble', 'defense', 'save', 'ultimate'];
const SLOT_LABEL = ['GK', 'DF', 'MF', 'FW', 'FW'];
const NAME_PRESETS = 8;

function heroOf(data, id) { try { return data.getHero(id); } catch { return null; } }

/** 첫째 막는 이유의 글자 (없으면 '') */
export function firstError(dream) {
  const v = D.validateDream(dream);
  if (v.ok) return '';
  const e = v.errors[0];
  return t(D.dreamErrorKey(e), { slot: SLOT_LABEL[e.slot] || '' });
}

// ── 편성 화면 ────────────────────────────────────────────────────────────────

function editScreen(ui, st) {
  const ctx = ui.ctx;
  const data = ctx.data;
  const dreams = D.listDreams(ctx.save);
  let errEl = null, perkEl = null, bandEl = null, nameInput = null;
  const refresh = () => {
    const err = firstError(st.dream);
    if (errEl) { errEl.textContent = err || st.msg || t('dream.ready'); errEl.classList.toggle('ui-bad', !!err); }
    if (perkEl) {
      const perk = D.captainPerk(st.dream);
      let ult = '';
      if (perk.ultimate) { try { ult = clean(data.getSpecial(perk.ultimate).name); } catch { ult = ''; } }
      perkEl.textContent = perk.ultimate ? t('dream.perkUlt', { name: ult }) : t('dream.perkNone');
    }
    if (bandEl) bandEl.style.background = `linear-gradient(90deg, ${st.dream.colors.primary} 0 64%, ${st.dream.colors.secondary} 64% 88%, ${st.dream.colors.accent} 88%)`;
  };
  const presetNames = [t('dream.defaultName', { n: st.slot + 1 })];
  for (let i = 0; i < NAME_PRESETS; i++) presetNames.push(t('dream.namePreset.' + i));
  return ui.screen({
    name: 'dream',
    cls: 'ui-wide ui-dream',
    title: t('dream.title'),
    back: { act: 'back' },
    focusKey: st.focus,
    build: (panel, kit) => {
      const top = kit.el('div', 'ui-dream-top', panel);
      // 저장 칸
      kit.row(top, {
        kind: 'choice', key: 'slot', label: t('dream.slotLabel'), value: st.slot,
        options: [0, 1, 2].map((i) => ({ value: i, label: dreams[i] ? t('dream.slot', { n: i + 1 }) : t('dream.slotNew', { n: i + 1 }) })),
        onChange: (v) => { kit.close({ act: 'slotTo', slot: v }); },
      });
      // 팀 이름: 좌우로 이름 보기, 정하기(누름)로 직접 입력
      const nameRow = kit.el('div', 'ui-row ui-choice ui-name-row', top);
      kit.el('span', 'ui-row-label', nameRow, t('dream.name'));
      const ctl = kit.el('span', 'ui-row-ctl', nameRow);
      const left = kit.el('button', 'ui-arrow', ctl, '<');
      nameInput = kit.el('input', 'ui-input', ctl);
      const right = kit.el('button', 'ui-arrow', ctl, '>');
      left.type = 'button'; right.type = 'button';
      nameInput.type = 'text';
      nameInput.maxLength = D.NAME_MAX;
      nameInput.value = st.dream.name;
      nameInput.setAttribute('aria-label', t('dream.nameEdit'));
      nameInput.spellcheck = false;
      let presetAt = Math.max(0, presetNames.indexOf(st.dream.name));
      const commit = () => {
        st.dream = D.setLook(st.dream, { name: nameInput.value });
        nameInput.value = st.dream.name;
        st.msg = '';
        refresh();
      };
      const cycle = (dir) => {
        presetAt = (presetAt + dir + presetNames.length) % presetNames.length;
        nameInput.value = presetNames[presetAt];
        commit();
        kit.sfx('ui_move');
      };
      const nameIdx = kit.item(nameRow, { key: 'name', change: cycle, onActivate: () => { nameInput.focus(); nameInput.select(); return undefined; } });
      left.addEventListener('click', (ev) => { ev.stopPropagation(); kit.focus(nameIdx); cycle(-1); });
      right.addEventListener('click', (ev) => { ev.stopPropagation(); kit.focus(nameIdx); cycle(1); });
      nameInput.addEventListener('click', (ev) => { ev.stopPropagation(); kit.focus(nameIdx); });
      nameInput.addEventListener('change', commit);
      nameInput.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter' || ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); nameInput.blur(); }
      });
      nameInput.addEventListener('blur', commit);
      // 유니폼
      const kitIdx = Math.max(0, D.DREAM_KITS.findIndex((k) => k.primary === st.dream.colors.primary && k.secondary === st.dream.colors.secondary));
      kit.row(top, {
        kind: 'choice', key: 'kit', label: t('dream.kit'), value: kitIdx,
        options: D.DREAM_KITS.map((k, i) => ({ value: i, label: t('dream.kit.' + i) })),
        onChange: (v) => { st.dream = D.setLook(st.dream, { colors: D.DREAM_KITS[v] }); st.msg = ''; refresh(); },
      });
      bandEl = kit.el('div', 'ui-dream-band', panel);
      // 다섯 칸
      const cards = kit.el('div', 'ui-dream-slots', panel);
      st.dream.lineup.forEach((id, i) => {
        const hero = heroOf(data, id);
        const card = kit.el('div', 'ui-card ui-dream-card', cards);
        const head = kit.el('div', 'ui-dream-cardhead', card);
        kit.el('span', 'ui-tag ui-tag-role', head, t('role.' + SLOT_LABEL[i]));
        if (id && id === st.dream.captain) kit.el('span', 'ui-tag ui-tag-captain', head, t('dream.captain'));
        if (hero) {
          card.appendChild(ui.portrait(hero.id, 72, { colors: st.dream.colors }, SLOT_LABEL[i]));   // 띠는 칸의 역할 (칩과 같게)
          kit.el('div', 'ui-dream-name', card, clean(hero.name));
          kit.el('div', 'ui-dream-from', card, clean(data.getTeam(hero.team).name));
        } else {
          kit.el('div', 'ui-dream-empty', card, '?');
          kit.el('div', 'ui-dream-name', card, t('dream.empty'));
        }
        kit.item(card, { key: 'slot' + i, value: { act: 'pick', index: i }, sfx: 'ui_ok' });
      });
      // 주장 · 막는 이유
      const capRow = kit.el('div', 'ui-dream-cap', panel);
      const members = st.dream.lineup.filter(Boolean);
      kit.row(capRow, {
        kind: 'choice', key: 'captain', label: t('dream.captain'), value: st.dream.captain,
        options: members.map((id) => ({ value: id, label: clean((heroOf(data, id) || { name: id }).name) })),
        onChange: (v) => { st.dream = D.setCaptain(st.dream, v); st.msg = ''; kit.close({ act: 'redraw', focus: 'captain' }); },
      });
      perkEl = kit.el('div', 'ui-dream-perk', capRow);
      errEl = kit.el('div', 'ui-dream-msg', panel);
      const buttons = kit.el('div', 'ui-btnrow ui-btnrow-center', panel);
      kit.row(buttons, { kind: 'button', key: 'save', label: t('dream.save'), value: { act: 'save' }, main: true });
      kit.row(buttons, { kind: 'button', key: 'play', label: t('dream.play'), value: { act: 'play' }, cls: 'ui-btn-go', sfx: 'ui_start' });
      kit.row(buttons, { kind: 'button', key: 'delete', label: t('dream.delete'), value: { act: 'delete' }, cls: 'ui-btn-danger', disabled: !dreams[st.slot] });
      kit.row(buttons, { kind: 'button', key: 'back', label: t('common.back'), value: { act: 'back' }, sfx: 'ui_back' });
      refresh();
    },
  });
}

// ── 영웅 고르기 ──────────────────────────────────────────────────────────────

function renderHero(kit, box, ui, c, slotIndex) {
  const data = ui.ctx.data;
  const hero = c.hero;
  box.textContent = '';
  const head = kit.el('div', 'ui-pick-head', box);
  head.appendChild(ui.portrait(hero.id, 88));
  const col = kit.el('div', 'ui-pick-id', head);
  kit.el('div', 'ui-detail-name', col, clean(hero.name));
  if (hero.title) kit.el('div', 'ui-roster-title', col, clean(hero.title));
  const tags = kit.el('div', 'ui-roster-tags', col);
  kit.el('span', 'ui-tag', tags, clean(data.getTeam(hero.team).name));
  kit.el('span', 'ui-tag ui-tag-role', tags, t('role.' + hero.role));
  if (c.at >= 0 && c.at !== slotIndex) kit.el('span', 'ui-tag ui-tag-inteam', tags, t('dream.inTeam', { slot: SLOT_LABEL[c.at] }));
  const stats = kit.el('div', 'ui-stat-grid', box);
  for (const k of STATS) {
    const v = Math.max(0, Math.min(10, Number(hero.stats && hero.stats[k]) || 0));
    kit.el('span', 'ui-stat-name', stats, t('hero.stat.' + k));
    const bar = kit.el('span', 'ui-stat-bar', stats);
    kit.el('span', 'ui-stat-fill', bar).style.width = `${v * 10}%`;
    kit.el('span', 'ui-stat-num', stats, String(v));
  }
  const sp = kit.el('div', 'ui-sp-list', box);
  let specials = {};
  try { specials = data.heroSpecials(hero.id) || {}; } catch { specials = {}; }
  for (const k of KINDS) {
    const s = specials[k];
    if (!s) continue;
    const row = kit.el('div', 'ui-sp-row', sp);
    kit.el('span', 'ui-sp-kind', row, t('cutin.kind.' + k));
    if (s.element) K.elem(ui.ctx, s.element, row);
    kit.el('span', 'ui-sp-name', row, clean(s.name));
  }
  if (!c.ok) kit.el('div', 'ui-dream-msg ui-bad', box, t('dream.err.' + c.code, { slot: SLOT_LABEL[slotIndex] }));
}

function pickScreen(ui, st) {
  const slotIndex = st.index;
  const cands = D.slotCandidates(st.dream, slotIndex);
  const currentId = st.dream.lineup[slotIndex];
  return ui.screen({
    name: 'dream',
    cls: 'ui-wide ui-dream-pick',
    title: t('dream.pickTitle', { slot: SLOT_LABEL[slotIndex] }),
    back: '',
    focusKey: currentId || (cands.find((c) => c.ok) || cands[0]).hero.id,
    build: (panel, kit) => {
      const cols = kit.el('div', 'ui-cols', panel);
      const grid = kit.el('div', 'ui-grid ui-hero-grid' + (cands.length <= 8 ? ' ui-hero-grid-few' : ''), cols);
      const detail = kit.el('div', 'ui-detail ui-pick-detail', cols);
      for (const c of cands) {
        const card = kit.el('div', 'ui-card ui-hero-card' + (c.at >= 0 ? ' ui-hero-in' : ''), grid);
        card.appendChild(ui.portrait(c.hero.id, 44));
        kit.el('div', 'ui-hero-name', card, clean(c.hero.name));
        kit.item(card, {
          key: c.hero.id, value: c.hero.id, disabled: !c.ok, focusable: true, tapFirst: true, sfx: 'ui_ok',
          onFocus: () => renderHero(kit, detail, ui, c, slotIndex),
        });
      }
      const buttons = kit.el('div', 'ui-btnrow', panel);
      kit.row(buttons, { kind: 'button', label: t('common.back'), value: '', sfx: 'ui_back' });
    },
  });
}

// ── 화면 · 흐름 ──────────────────────────────────────────────────────────────

/** 한 화면. params = { mode: 'edit'|'pick', slot, dream, index } (없으면 1번 칸의 새 편성) */
export default function dream(ui, params = {}) {
  const st = { slot: params.slot ?? 0, dream: params.dream || D.newDream(params.slot ?? 0), msg: params.msg || '', focus: params.focus, index: params.index ?? 1 };
  return params.mode === 'pick' ? pickScreen(ui, st) : editScreen(ui, st);
}

/** 메뉴의 "드림팀" → Intent | null */
export async function runDream(ui) {
  const ctx = ui.ctx;
  const saved = D.listDreams(ctx.save);
  const first = Math.max(0, saved.findIndex(Boolean));
  const st = { slot: first, dream: saved[first] || D.newDream(first), msg: '', focus: 'slot0' };
  // 저장한 모습(없으면 새 팀) — 이것과 다르면 저장하지 않은 편성이 있다
  let base = JSON.stringify(st.dream);
  const dirty = () => JSON.stringify(st.dream) !== base;
  const leaveOk = () => ui.confirm({ title: t('dream.leaveAsk'), body: t('dream.leaveBody'), yes: t('dream.leaveYes'), no: t('dream.leaveNo') });
  for (;;) {
    const a = (await editScreen(ui, st)) || { act: 'back' };
    st.focus = a.act;
    if ((a.act === 'back' || a.act === 'slotTo') && dirty() && !(await leaveOk())) { st.focus = a.act === 'back' ? 'back' : 'slot'; continue; }
    if (a.act === 'back') return null;
    if (a.act === 'redraw') { st.focus = a.focus; continue; }
    if (a.act === 'slotTo') {
      st.slot = a.slot;
      st.dream = D.loadDream(ctx.save, a.slot) || D.newDream(a.slot);
      base = JSON.stringify(st.dream);
      st.msg = '';
      st.focus = 'slot';
    } else if (a.act === 'pick') {
      const id = await pickScreen(ui, { dream: st.dream, index: a.index });
      if (id) st.dream = D.setSlot(st.dream, a.index, id);
      if (id && !st.dream.captain) st.dream = D.setCaptain(st.dream, id);
      st.msg = '';
      st.focus = 'slot' + a.index;
    } else if (a.act === 'save' || a.act === 'play') {
      const res = D.saveDream(ctx.save, st.slot, st.dream);
      if (!res.ok) { st.msg = ''; continue; }
      st.dream = res.dream;
      base = JSON.stringify(st.dream);
      st.msg = t(res.persisted ? 'dream.saved' : 'dream.savedTemp', { n: st.slot + 1 });
      if (a.act === 'play') {
        const intent = await pickMatch(ui, false, 1, { home: 'dream' + st.slot });
        if (intent) return intent;
        st.focus = 'play';
      }
    } else if (a.act === 'delete') {
      const yes = await ui.confirm({ title: t('dream.deleteAsk', { n: st.slot + 1 }), body: t('dream.deleteBody'), yes: t('dream.delete'), no: t('common.back') });
      if (yes) {
        D.deleteDream(ctx.save, st.slot);
        st.dream = D.newDream(st.slot);
        base = JSON.stringify(st.dream);
        st.msg = t('dream.deleted', { n: st.slot + 1 });
      }
      st.focus = 'slot';
    }
  }
}
