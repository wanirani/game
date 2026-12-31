// src/data/ability_show.js — 도전 모드의 기술이 보이고 들리는 법: 기술마다 글자 하나 · 그림 하나 · 소리 한 묶음 · 반응 하나 (docs/SHOP_SPEC.md 4.7). 담당 gfx-fx.
//# allFunctionsCalledOnLoad
//
// 글자와 색은 abilities.js 의 word · color 이고 여기는 '언제 · 어떻게' 만 있다. 그림(gfx/fx/abilityfx.js), 소리(audio/matchfx.js), 알림(ui/notices.js)이 같은 표를 읽는다:
// 그래서 셋이 언제나 같은 틱에 같은 기술을 말한다. sim 은 이 파일을 읽지 않는다 (경기의 결과와 무관하다).
//
//   say    글자가 뜨는 때. 성공했을 때만 뜬다
//            grade  좋음이나 완벽이 정해진 틱 (사건 hit)          aim   골문으로 가는 슛이 발을 떠난 틱 (사건 start)
//            won    공을 뺏은 틱 (hit, 또는 성공한 end)            done  성공으로 끝난 틱 (end)          now  시작한 틱
//   trace  그림 하나: copy 옅은 모습(gfx/chars.js 가 그린다) | bolt 번개 자국 | wind 바람 줄 | ring 발밑을 따라가는 고리 | ball 공의 자국 | feet 발밑의 고리 | fan 부채꼴 자국 | lane 땅 위의 줄 | air 공중의 고리
//   path   공이 간 길의 모양 (gfx/fx/flightpath.js 의 KICK_LOOK 과 같은 칸): w 폭(m), len 꼬리(틱), c1 · c2 색, lead 붓 획, wob 옆으로 떨리는 폭(m), wave 떨림 하나의 길이(m)
//   react  상대의 몸: 틱 수만큼 떨린다 (정지 · 휘청은 sim 이 이미 했다)
//   px · kick 화면의 흔들림 · 한 번 툭 미는 px.  zoom [도, 들어가는 초, 나오는 초].  hap 진동 ms (tier 의 세기로)
//   snd    소리 [{ on 사건의 때, n 이름, … matchfx 의 play 인자, at 틱 뒤 }]. 그 때의 접촉음(kick_perfect · steal …)이 이미 나는 기술은 덧붙일 것만 적는다
//   crowd  관중 { on, k 'gasp' | 'ooh' | 'clap', at 틱 뒤, n 이만큼의 상대를 제쳤을 때부터 }

import { abilityOf } from './abilities.js';

const deepFreeze = (o) => { for (const v of Object.values(o)) if (v && typeof v === 'object') deepFreeze(v); return Object.freeze(o); };

/** 글자: 화면 높이에 대한 크기(좋음은 작게, 한 음절인 '쾅!' · '쿵!' 은 크게: 긴 글자와 같은 덩치라야 세 보인다), 머무는 틱 */
export const AB_WORD = Object.freeze({ size: 0.062, good: 0.05, one: 0.095, ticks: 24 });

export const AB_SHOW = deepFreeze({
  ab_phantom: { say: 'grade', trace: 'copy', react: 14, px: 4, zoom: [-1.4, 0.05, 0.3], hap: 34,
    snd: [{ on: 'start', n: 'touch', gain: 1.6 }, { on: 'start', n: 'touch', gain: 1.4, pitch: 1.18, at: 5 }, { on: 'word', n: 'near_whoosh' }], crowd: { on: 'perfect', k: 'gasp', at: 14 } },
  ab_step: { say: 'grade', trace: 'bolt', react: 14, px: 4, zoom: [-1.4, 0.05, 0.3], hap: 34,
    snd: [{ on: 'start', n: 'whiff', gain: 0.5 }, { on: 'word', n: 'near_whoosh', pitch: 1.12 }] },
  ab_burst: { say: 'now', trace: 'wind', px: 0, hap: 24,
    snd: [{ on: 'start', n: 'touch', gain: 2.2, pitch: 0.86 }, { on: 'start', n: 'edge_riser', gain: 0.5, pitch: 1.35, at: 2 }] },
  ab_roulette: { say: 'grade', trace: 'ring', react: 18, px: 4, zoom: [-1.4, 0.05, 0.3], hap: 34,
    snd: [{ on: 'start', n: 'near_whoosh', pitch: 0.8 }], crowd: { on: 'word', k: 'ooh', n: 2 } },
  ab_cannon: { say: 'aim', trace: 'ball', path: { w: 0.46, len: 45, c1: '#FF5A1F', c2: '#FFC04A', lead: true }, react: 12, px: 9, kick: 12, hap: 60,
    snd: [{ on: 'start', n: 'kick_perfect', gain: 0.8, unless: 'kick_perfect' }, { on: 'start', n: 'sub_thump', gain: 1.25 }] },
  ab_banana: { say: 'aim', trace: 'ball', path: { w: 0.24, len: 60, c1: '#F5B800', c2: '#FFE94D' }, react: 0, hap: 34,
    snd: [{ on: 'start', n: 'curve_whistle', pitch: 1.3, gain: 1 }] },
  ab_knuckle: { say: 'aim', trace: 'ball', path: { w: 0.11, len: 60, c1: '#4FB4F5', c2: '#D6F1FF', wob: 0.34, wave: 3.4 }, react: 0, hap: 34,
    snd: [{ on: 'start', n: 'knuckle_flutter', gain: 1.3 }], crowd: { on: 'start', k: 'gasp', at: 8 } },
  ab_long: { say: 'aim', trace: 'ball', path: { w: 0.26, len: 60, c1: '#F0317A', c2: '#FF9CC4', lead: true }, react: 0, zoom: [2, 0.16, 0.7], hap: 34,
    snd: [{ on: 'start', n: 'edge_riser', gain: 0.8, at: 3 }], crowd: { on: 'start', k: 'ooh', at: 10 } },
  ab_cut: { say: 'won', trace: 'feet', react: 8, px: 4, hap: 34,
    snd: [{ on: 'word', n: 'steal', gain: 0.9, unless: 'steal' }], crowd: { on: 'word', k: 'ooh', at: 4 } },
  ab_clean: { say: 'won', trace: 'fan', react: 10, px: 5, hap: 40,
    snd: [{ on: 'word', n: 'tackle_clean', gain: 1, unless: 'tackle_clean' }], crowd: { on: 'word', k: 'clap', at: 12 } },
  ab_through: { say: 'done', trace: 'lane', react: 10, hap: 24,
    snd: [{ on: 'start', n: 'pass_through', gain: 1, pitch: 1.2, unless: 'kick_pass' }] },
  ab_head: { say: 'now', trace: 'air', path: { w: 0.2, len: 36, c1: '#FF8A24', c2: '#FFD9A0' }, react: 12, px: 6, kick: 6, hap: 40,
    snd: [{ on: 'start', n: 'head_shot', gain: 1, unless: 'header_shot' }], crowd: { on: 'start', k: 'ooh', at: 6 } },
});

const says = (S, ev, match) => {
  switch (S.say) {
    case 'grade': return ev.stage === 'hit' && (ev.grade === 'perfect' || ev.grade === 'good');
    case 'aim': { const s = match.ball && match.ball.shot; return ev.stage === 'start' && !!s && s.by === ev.by && !!s.onTarget; }
    case 'won': return ev.stage === 'hit' || (ev.stage === 'end' && !!ev.ok);
    case 'done': return ev.stage === 'end' && !!ev.ok;
    default: return ev.stage === 'start';
  }
};

const human = (match, id) => { const p = Number.isInteger(id) && id >= 0 ? match.players[id] : null; return !!p && p.ctrl !== -1; };

/**
 * 이 사건이 글자를 띄우는가 → 기술의 줄(abilities.js) | null.
 * 우리 편이 해낸 것과, 사람이 움직이는 선수를 제친 상대의 것만 뜬다. 사람이 없는 경기(관전)에서는 모두 뜬다
 */
export function abilityWord(ev, match) {
  const S = AB_SHOW[ev.id], p = match && match.players ? match.players[ev.by] : null;
  if (!S || !p || !match.teams || !says(S, ev, match)) return null;
  const T = match.teams, mine = T[p.team] && T[p.team].human >= 0, foe = T[1 - p.team] && T[1 - p.team].human >= 0;
  return mine || !foe || (S.say === 'grade' && human(match, ev.victim)) ? abilityOf(ev.id) : null;
}

/** 같은 틱의 사건 가운데 이 선수의 글자가 뜨는 기술이 있는가 (알림이 같은 말을 겹쳐 내지 않게 미리 본다) */
export function abilityWordNow(match, by) {
  const evs = match && match.events;
  if (evs) for (let i = 0; i < evs.length; i++) if (evs[i].type === 'ability' && (by === undefined || evs[i].by === by) && abilityWord(evs[i], match)) return true;
  return false;
}
