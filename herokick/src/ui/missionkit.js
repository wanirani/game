// src/ui/missionkit.js — 미션의 글자를 화면마다 같게 만드는 곳 (경기 전 · 경기 화면 · 일시정지 · 경기 뒤). 담당 ui.
//# allFunctionsCalledOnLoad
// 규칙은 career/missions.js · quest.js, 글자는 data/career/text_missions.js. 여기는 열쇠를 글로 바꾸기만 한다.

import { t, addText, keyDevice } from './text.js';
import { TEXT_CAREER } from '../data/career/text_career.js';
import { TEXT_MISSIONS } from '../data/career/text_missions.js';
import { TEXT_LOOP } from '../data/career/loop.js';
import { gearOf, gearName } from '../data/career/gear.js';
import { capTable } from './screens/help_body.js';

addText(TEXT_CAREER);
addText(TEXT_MISSIONS);
addText(TEXT_LOOP);          // 모자 사냥(S21)의 글

/** 형편 { have, need, state } → 짧은 글: '1/2' · '1/2까지' · '성공 중' · '성공'. run = 지금 이어지고 있는 수(이어 가기 미션만, 아니면 null): 공을 잃으면 0 으로 떨어진다 */
export function nowText(now, show, run = null) {
  if (!now) return '';
  if (now.state === 'done') return t('career.mis.done');
  if (now.state === 'fail') return t('career.mis.fail');
  if (run !== null && now.state === 'run') return t('career.mis.count', { have: run, need: now.need });
  if (show === 'count' && now.state === 'run') return now.have >= now.need ? t('career.mis.win') : t('career.mis.count', { have: Math.max(0, now.have), need: now.need });      // 다 채웠는데 아직이면 이기는 일만 남았다
  if (show === 'most') return t('career.mis.most', { have: now.have, need: now.need });
  return t(now.state === 'ok' ? 'career.mis.ok' : 'career.mis.yet');
}

/** 이어 가기 미션에서 지금보다 길게 이은 적이 있으면 그 수: '최고 9'. 아니면 '' */
export const bestText = (now, run) => (now && now.state === 'run' && run !== null && run !== undefined && now.have > run ? t('career.mis.best', { n: now.have }) : '');

/** 미션이 말하는 상대 에이스: '15번 김승윤' */
export const aceText = (a) => (a && a.name ? t('career.mis.aceWho', a) : '');

/** 하는 법 한 줄. 지금 쓰는 장치의 단추 이름으로 채운다. 그 장치에 없는 단추면 '' */
export function howText(ctx, info) {
  if (!info || !info.how) return '';
  const dev = keyDevice(ctx);
  if (dev === 'touch' || (dev === 'kb' && typeof matchMedia === 'function' && matchMedia('(hover: none) and (pointer: coarse)').matches)) return t(info.how);
  const inp = ctx.input || {}, caps = capTable(inp.scheme === 'football' ? 'football' : 'classic', dev, inp.bindings);
  let whole = true;
  const s = t(info.how.replace(/\.h$/, '.k')).replace(/\{(\w+)\}/g, (_, k) => { const c = caps[k]; if (!c || !c.length) whole = false; return c && c.length ? c[0] : ''; });
  return whole ? s : '';
}

/** 해낸 순간의 소리 (name = 'mission.done' | 'mission.special') */
export function missionCue(ctx, name) {
  const A = ctx.audio;
  if (A && typeof A.play === 'function') A.play(name, { ui: true });
}

/** 스페셜의 상 → 글 조각들. 앞의 것이 가장 자랑할 만한 것 */
export function prizeTexts(p) {
  const out = [];
  if (p.boots !== null && p.boots !== undefined) out.push(`${t('career.special.p.boots' + p.boots)} (${t('career.special.p.bootsNote')})`);
  if (p.gear) out.push(t('career.special.prize.gear', { name: gearName(gearOf(p.gear)) }));      // 모자 사냥의 밀짚모자
  if (p.coupon) out.push(`${t('career.special.p.coupon' + p.coupon.off)} (${t('career.special.p.couponMax', { n: p.coupon.max })})`);
  if (p.coin) out.push(t('career.special.p.coin', { n: p.coin }));
  if (p.pop) out.push(t(p.pop >= 2 ? 'career.special.p.pop' : 'career.special.p.popN', { n: p.pop }));
  if (p.train) out.push(t('career.special.p.train', { n: p.train }));
  return out;
}
