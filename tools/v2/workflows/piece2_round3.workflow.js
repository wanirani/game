// 3D 2장 「장미 수녀원」 3차 — 뒤쪽 방과 길 · 인물 · 마법과 소리 (생성 묶음 1 · 2 가 있어야 한다)
export const meta = {
  name: 'piece2-round3',
  description: '3D 2장 「장미 수녀원」 3차: 뒤쪽 방과 길 · 인물 · 마법과 소리 → 독립 검수',
  phases: [
    { title: 'Build', detail: 'CONVENT-B → ROAD ‖ CAST ‖ MAGIC' },
    { title: 'Verify', detail: '독립 검수 3: 직접 해 보고, 그림을 보고, 작은 것은 고치고, 나쁜 것 열 가지를 적는다' },
  ],
}
const DIR = '/home/user/game/tools/v2/workflows/piece2/'
const brief = (id) => 'Read these three files whole before anything else - together they are your brief: ' + DIR + 'build_common.txt (the project, the rules, the measures), ' + DIR + 'round3.txt (who runs beside you, who owns which file, what is handed over when), ' + DIR + id + '.txt (your own part). Then do the work, in the order given, and end with the report they ask for.'
const cut = (r) => r == null ? 'null' : String(r).slice(0, 6000)

phase('Build')
// 첫 줄은 두 사람이 이어서 쓴다: 방을 다 지은 다음에 길을 걷는다
const rooms = async () => {
  const convent = await agent(brief('convent_b'), { label: 'CONVENT-B', phase: 'Build', effort: 'high' })
  const road = await agent(brief('road') + "\n\nTHE REPORT OF CONVENT-B, who worked on your track before you (null = the lane died: read its log and the tree):\n" + cut(convent), { label: 'ROAD', phase: 'Build', effort: 'high' })
  return [convent, road]
}
const [track, cast, magic] = await parallel([
  rooms,
  () => agent(brief('cast'), { label: 'CAST', phase: 'Build', effort: 'high' }),
  () => agent(brief('magic'), { label: 'MAGIC', phase: 'Build', effort: 'high' }),
])
const NAMES = ['CONVENT-B', 'ROAD', 'CAST', 'MAGIC']
const R = [track ? track[0] : null, track ? track[1] : null, cast, magic]

phase('Verify')
const verdict = await agent(brief('verify3') + "\n\nTHE LANES' REPORTS (do not trust them; null = the lane died: read its log and the tree, and say what is missing):\n" + NAMES.map((name, i) => '=== ' + name + ' ===\n' + cut(R[i])).join('\n\n'), { label: 'VERIFY-3', phase: 'Verify', effort: 'high' })

return { lanes: NAMES.map((name, i) => ({ name, report: R[i] })), verdict }
