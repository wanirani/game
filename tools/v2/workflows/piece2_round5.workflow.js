// 3D 2장 「장미 수녀원」 5차 — 세라로 바꾸기 · 꾸밈과 거울 · 전체 점검 (이 차례 뒤에 소유자 앱 2)
export const meta = {
  name: 'piece2-round5',
  description: '3D 2장 「장미 수녀원」 5차: 세라로 바꾸기 · 꾸밈과 거울 · 전체 점검 → 독립 검수',
  phases: [
    { title: 'Build', detail: 'SERA-SWAP ‖ DRESS ‖ AUDIT' },
    { title: 'Verify', detail: '독립 검수 5: 직접 해 보고, 그림을 보고, 작은 것은 고치고, 나쁜 것 열 가지를 적는다' },
  ],
}
const DIR = '/home/user/game/tools/v2/workflows/piece2/'
const brief = (id) => 'Read these three files whole before anything else - together they are your brief: ' + DIR + 'build_common.txt (the project, the rules, the measures), ' + DIR + 'round5.txt (who runs beside you, who owns which file, what is handed over when), ' + DIR + id + '.txt (your own part). Then do the work, in the order given, and end with the report they ask for.'
const cut = (r) => r == null ? 'null' : String(r).slice(0, 6000)

phase('Build')
const LANES = [['sera_swap', 'SERA-SWAP'], ['dress', 'DRESS'], ['audit', 'AUDIT']]
const NAMES = LANES.map((l) => l[1])
const R = await parallel(LANES.map(([id, name]) => () => agent(brief(id), { label: name, phase: 'Build', effort: 'high' })))

phase('Verify')
const verdict = await agent(brief('verify5') + "\n\nTHE LANES' REPORTS (do not trust them; null = the lane died: read its log and the tree, and say what is missing):\n" + NAMES.map((name, i) => '=== ' + name + ' ===\n' + cut(R[i])).join('\n\n'), { label: 'VERIFY-5', phase: 'Verify', effort: 'high' })

return { lanes: NAMES.map((name, i) => ({ name, report: R[i] })), verdict }
