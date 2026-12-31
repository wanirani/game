// tools/career/old_missions.mjs — 시험판 7 의 미션 표로 잠깐 되돌린다 (견주는 시험에서만). 담당 tools.
//   const back = asTrial7({ MATCH_MISSIONS, MISSION_SKIP, SPECIALS, SPECIAL_SKIP });  … 견준다 …  back();
// 시험판 8 은 필살기가 생겨 사람이 훨씬 자주 해내게 된 미션의 수준과 횟수를 다시 맞췄다 (CAREER_SPEC 6.5). 그래서 같은 저장을 이어 뛰면 뽑히는 셋과 보너스가 시험판 7 과 달라진다.
// 옛 발자취와 견주는 시험(league_proof)은 '표 말고는 아무것도 달라지지 않았다' 를 보아야 하므로, 달라진 줄만 옛 값으로 두고 견준다.
const ROWS = {
  N06: { at: { FW: [1], MF: [2] } }, N07: { at: { FW: [2, 2], MF: [1, 1, 1] } }, N15: { at: { FW: [2, 3], MF: [1, 3], DF: [1, 2] } },
  N62: { at: { DF: [2, 6] } }, N62b: { at: { DF: [3, 7, 10] } }, N21b: { at: { MF: [3], DF: [3] } }, N22: { at: { FW: [1, 3], MF: [2, 4], DF: [1] } },
  N24: { at: { FW: [2, 1, 2], MF: [2, 2, 3], DF: [2] } }, N57: { at: { DF: [2] } }, N58b: { at: { DF: [3, 2] } }, N59: { at: { DF: [3] } }, N60: { at: { DF: [3] }, even: false }, N60b: { at: {} }, N61: { at: { DF: [3] } },
  N08: { at: { FW: [1, 2], MF: [3, 2] } }, N20: { at: { FW: [2, 2, 4], MF: [1, 3], DF: [1, 2, 3] } }, N20b: { at: { DF: [3, 5, 7] } }, N26: { at: { FW: [2, 2], MF: [1, 2], DF: [1] } }, N27: { at: { FW: [3, 2, 3], MF: [2, 3], DF: [1] } },
  N32: { at: { FW: [2, 10, 11], MF: [2, 9, 11], DF: [2, 9, 11], GK: [2, 9, 11] } }, N41: { wide: undefined }, N46b: { at: {} }, N50: { even: false },
  N70: { at: {} }, N71: { at: {} }, N22b: { at: { MF: [3, 5], DF: [2, 2] } }, N33b: { at: { FW: [3, 2, 3], MF: [3, 2], DF: [3, 2], GK: [3, 2] } }, N45: { long: [3, 4] }, N48: { wide: undefined }, N56: { scale: true, long: undefined },          // 시험판 9.1: 흘린 공 (도전 모드)
  N28: { at: { FW: [2, 2, 2], MF: [2, 2], DF: [3, 1, 1] } }, N47: { at: { FW: [1, 3], MF: [1, 3, 4], DF: [2, 1, 1] } },
};
const BY = {
  S06: { DF: { need: [['st', 1], ['beat', 1]], hand: true, txt: 'df' } }, S10: { DF: { n: 1 } }, S11: { DF: { need: [['st.h1', '=']], n: 1, long: [2, 2], txt: 'h1' } },
  S15: { FW: { need: [['p.key', '=']], n: 3, txt: 'fw' } }, S18: { FW: { sum: ['g', 3], txt: 'fw' }, MF: { sum: ['sh.on', 6], hand: true, txt: 'mf' } },
};
export function asTrial7({ MATCH_MISSIONS, MISSION_SKIP, SPECIALS, SPECIAL_SKIP }) {
  const undo = [], put = (o, k, v) => { const had = k in o, was = o[k]; o[k] = v; undo.push(() => { if (had) o[k] = was; else delete o[k]; }); };
  for (const [id, x] of Object.entries(ROWS)) { const m = MATCH_MISSIONS.find((q) => q.id === id); for (const [k, v] of Object.entries(x)) put(m, k, v); }
  for (const [id, x] of Object.entries(BY)) { const m = SPECIALS.find((q) => q.id === id); put(m, 'by', { ...m.by, ...x }); }
  put(SPECIALS.find((q) => q.id === 'S13'), 'most', ['o.sh', 1]);
  for (const list of [MISSION_SKIP[0], MISSION_SKIP[1], ...Object.values(SPECIAL_SKIP)].flatMap((t) => Object.values(t))) { const was = list.splice(0); undo.push(() => list.push(...was)); }
  return () => { while (undo.length) undo.pop()(); };
}
