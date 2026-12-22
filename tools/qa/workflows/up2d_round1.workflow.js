// 2D판 개선 1차 (2026-12-22, 소유자: "타격감, 움직임, 게임 밸런스, 그래픽 등 모든 부분을 개선해줘"): 타격감 ‖ 그래픽 ‖ 밸런스 → 합친 나무의 독립 검수.
// 지시서는 tools/qa/workflows/up2d/*.txt 에 있다 (공통 + 갈래별).
export const meta = {
  name: 'up2d-round1',
  description: '2D edition, improvement round 1: the feel of a hit, graphics of the terrain and framing, and the balance numbers in three lanes side by side, then one independent check of the merged tree',
  phases: [
    { title: 'Build', detail: 'HIT, LOOK and BALANCE lanes side by side' },
    { title: 'Verify', detail: 'one verifier on the merged tree' },
  ],
}
const DIR = '/home/user/game/tools/qa/workflows/up2d/'
const brief = (id) => 'Read these two files whole before anything else - together they are your complete brief: ' + DIR + 'common.txt and ' + DIR + id + '.txt . Then do the work they describe, in the order given, and end with the report they ask for.'
const cut = (r) => String(r).slice(0, 7000)

phase('Build')
const built = await parallel([
  () => agent(brief('hit'), { label: 'HIT', phase: 'Build', effort: 'high' }),
  () => agent(brief('look'), { label: 'LOOK', phase: 'Build', effort: 'high' }),
  () => agent(brief('balance'), { label: 'BALANCE', phase: 'Build', effort: 'high' }),
])
phase('Verify')
const verdict = await agent(brief('verify1') + '\n\nTHE LANES\' REPORTS (null = the lane died: read its progress log and the tree instead).\n=== HIT ===\n' + cut(built[0]) + '\n=== LOOK ===\n' + cut(built[1]) + '\n=== BALANCE ===\n' + cut(built[2]), { label: 'VERIFY-1', phase: 'Verify', effort: 'high' })
return { hit: built[0], look: built[1], balance: built[2], verdict }
