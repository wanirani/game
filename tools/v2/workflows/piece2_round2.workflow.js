// 3D 2장 「장미 수녀원」 2차 — 움직이는 세계 · 수녀원 앞쪽 · 신부의 규칙 (1차 검수 뒤에)
export const meta = {
  name: 'piece2-round2',
  description: '3D 2장 「장미 수녀원」 2차: 움직이는 세계 · 수녀원 앞쪽 · 신부의 규칙 → 독립 검수',
  phases: [
    { title: 'Build', detail: 'ENGINE ‖ CONVENT-A ‖ BRIDE ‖ HILL-2 ‖ CAST-A' },
    { title: 'Verify', detail: '독립 검수 2: 직접 해 보고, 그림을 보고, 작은 것은 고치고, 나쁜 것 열 가지를 적는다' },
  ],
}
const DIR = '/home/user/game/tools/v2/workflows/piece2/'
const brief = (id) => 'Read these three files whole before anything else - together they are your brief: ' + DIR + 'build_common.txt (the project, the rules, the measures), ' + DIR + 'round2.txt (who runs beside you, who owns which file, what is handed over when), ' + DIR + id + '.txt (your own part). Then do the work, in the order given, and end with the report they ask for.'
const cut = (r) => r == null ? 'null' : String(r).slice(0, 6000)

phase('Build')
const LANES = [['engine', 'ENGINE'], ['convent_a', 'CONVENT-A'], ['bride', 'BRIDE'], ['hill2', 'HILL-2'], ['cast_a', 'CAST-A']]
const NAMES = LANES.map((l) => l[1])
const R = await parallel(LANES.map(([id, name]) => () => agent(brief(id), { label: name, phase: 'Build', effort: 'high' })))

phase('Verify')
const verdict = await agent(brief('verify2') + "\n\nTHE LANES' REPORTS (do not trust them; null = the lane died: read its log and the tree, and say what is missing):\n" + NAMES.map((name, i) => '=== ' + name + ' ===\n' + cut(R[i])).join('\n\n'), { label: 'VERIFY-2', phase: 'Verify', effort: 'high' })

return { lanes: NAMES.map((name, i) => ({ name, report: R[i] })), verdict }
