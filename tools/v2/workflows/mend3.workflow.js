// 3D 개선판 앱 4 의 고침 차례: 두 번째 비평이 찾은 것을 여섯 갈래로 고치고, 둘이 따로 확인한다 (안내 글은 본 작업에서 고친다)
export const meta = {
  name: 'mend3',
  description: '3D 개선판 앱 4: 두 번째 비평에서 나온 보스의 맞는 몸 · 식탁과 의자 · 배경 · 장면의 흠을 여섯 갈래로 고치고 둘이 확인',
  phases: [
    { title: 'Mend', detail: 'BODIES · PICTURE · PLACES-1 · PLACES-2 · PEOPLE · SCENES' },
    { title: 'Verify', detail: '그림을 보는 눈 하나, 해 보고 재는 손 하나' },
  ],
}
const DIR = '/home/user/game/tools/v2/workflows/piece2/'
const brief = (name) => 'You are the lane ' + name + '. Read these files whole before anything else - together they are your brief: ' + DIR + 'build_common.txt (the project, the rules, the measures), ' + DIR + 'mend3.txt (this round: what changed, who owns what, how to look, and your own list under "' + name + '"), and of ' + DIR + 'logs/critics2.md and ' + DIR + 'logs/critics2_ranked.md the parts your list names. Then work through your list in its order until 05:40 UTC (date -u), small complete steps, and end with the report the brief asks for. You are a builder with an eye: look at every result large, compare with the picture before, and do not call a thing done that a stranger would still find odd.'
const cut = (r) => r == null ? 'null' : String(r).slice(0, 5000)
phase('Mend')
const LANES = ['BODIES', 'PICTURE', 'PLACES-1', 'PLACES-2', 'PEOPLE', 'SCENES']
const R = await parallel(LANES.map((n) => () => agent(brief(n), { label: n, phase: 'Mend', effort: 'high' })))
phase('Verify')
const reports = "\n\nTHE LANES' REPORTS (do not trust them; null = the lane died: read its log and the tree, and say what is missing):\n" + LANES.map((n, i) => '=== ' + n + ' ===\n' + cut(R[i])).join('\n\n')
const vb = (name) => 'You are ' + name + '. Read these files whole before anything else: ' + DIR + 'build_common.txt, ' + DIR + 'mend3.txt (this round; your own part is the last section, "VERIFY-LOOK and VERIFY-PLAY"), ' + DIR + 'logs/critics2.md and ' + DIR + 'logs/critics2_ranked.md (what was wrong before). Your time box is 45 minutes from your first look at the clock (date -u). Your first line is the verdict.' + reports
const V = await parallel(['VERIFY-LOOK', 'VERIFY-PLAY'].map((n) => () => agent(vb(n), { label: n, phase: 'Verify', effort: 'high' })))
return { lanes: LANES.map((n, i) => ({ name: n, report: R[i] })), look: V[0], play: V[1] }
