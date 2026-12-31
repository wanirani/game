// src/gfx/chars/idle.js — 메뉴에서 쉬는 동안 다음 경기의 동작과 얼굴을 미리 마련한다 (ARCHITECTURE 12.8 · 17.7절). 담당 gfx-chars.
//# allFunctionsCalledOnLoad
//   ahead(chars, gap, squads)      gap(ms) = 그림 사이에 남는 틈을 기다린다 (scenes/warm.js). 경기를 열기 시작하면 false → 그 자리에서 멈춘다
// 여기서 하는 것은 모두 막 뒤에서 하는 일(chars.js 의 _prebake · _airBake · prepare, generic.js 의 genericModel)의 앞부분이다: 하다 말아도, 하지 않아도 경기는 그대로다.
// 일반 선수는 모두 한 뼈대라 빈 몸(bareMan)에 구운 것을 열 사람이 그대로 쓴다. 영웅은 저마다 뼈대가 달라 클립을 풀어 두기만 한다.

import { aheadOf } from './stock.js';
import { packOf } from './lightact.js';
import { readRig } from './procanim.js';
import { loadGeneric, bareMan, headJoints } from './generic.js';
import { normLook } from './generic_paint.js';
import { castOf } from './casting.js';
import { fetchMan, warmMan, SHEET } from './men.js';

export async function ahead(chars, gap, squads) {
  const { lib, src } = chars, assets = chars.ctx.assets, names = aheadOf(src, lib.names('joy2'), squads, chars._special);
  const man = squads && await loadGeneric(assets) ? bareMan() : null, rig = man && readRig(man);
  if (!(await gap())) return;
  if (man) chars.manRig = { sig: rig.sig };      // 일반 선수가 없는 경기가 먼저 열리면 그때 내려놓는다 (_evict)
  for (const n of names.map(src.pick)) {
    if (!(await gap())) return;
    if (!man) { if (!n.startsWith('proc:')) lib.open(n); continue; }
    const m = lib.meta(n);
    if (!m || !(m.cup || m.cam)) packOf(n.startsWith('proc:') ? src.proc.clip(n.slice(5), rig) : lib.clip(n, man));      // 손에 드는 것이 있는 클립은 그 몸에서
  }
  if (man) for (const def of squads.flat()) {      // 얼굴: 그림은 바이트만 받고, 번호마다 한 번 하는 일은 해 둔다
    if (!def || !(await gap())) continue;
    const pick = castOf(def, normLook(def.look)), sheet = def.kind === 'custom' ? SHEET.own : SHEET.lite;
    if (await fetchMan(assets, pick, sheet) && await gap(8)) warmMan(pick, headJoints(), sheet);
  }
}
