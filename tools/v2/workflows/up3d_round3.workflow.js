// 3D 개선판 3차 (2026-12-23): 이야기 장면의 연출 ‖ 세계의 소리 ‖ 난이도 → 그림 · 이야기 · 소리 · 싸움의 독립 검수 (메뉴 · 저장 · 비용은 2차의 VERIFY-3D-2)
export const meta = {
  name: 'up3d-round3',
  description: '3D edition, improved, round 3: a director for every dialogue and the great moments, the sound of the world, a fair chapter with a choice of difficulty; then one independent judge of picture, story, sound and fights on the frozen tree',
  phases: [{ title: 'Build', detail: 'STAGE, AMBIENCE and BALANCE side by side' }, { title: 'Verify', detail: 'the frozen tree rel2, beside VERIFY-3D-2' }],
}
const DIR = '/home/user/game/tools/v2/workflows/up3d/'
const brief = (id) => 'Read these four files whole before anything else - together they are your brief: ' + DIR + 'common.txt (the project and its rules), ' + DIR + 'round2.txt and ' + DIR + 'round3.txt (what is going on now, who owns which files) and ' + DIR + id + '.txt (your lane). Then do the work, in the order given, and end with the report they ask for.'
const cut = (r) => String(r).slice(0, 6000)
phase('Build')
const L = ['stage', 'ambience', 'balance']
const R = await parallel(L.map((id) => () => agent(brief(id), { label: id.toUpperCase(), phase: 'Build', effort: 'high' })))
phase('Verify')
const verdict = await agent(brief('verify3') + '\n\nTHE LANES\' REPORTS (do not trust them; null = the lane died: read its log and the tree):\n' + L.map((k, i) => '=== ' + k.toUpperCase() + ' ===\n' + cut(R[i])).join('\n'), { label: 'VERIFY-3D-3', phase: 'Verify', effort: 'high' })
return { stage: R[0], ambience: R[1], balance: R[2], verdict }
