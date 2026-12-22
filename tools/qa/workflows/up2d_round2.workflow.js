// 2D판 개선 2차 (2026-12-22): 움직임(속도 · 이어 쓰기 · 공중) → 출시 전 마지막 검수. 지시서는 tools/qa/workflows/up2d/*.txt
export const meta = {
  name: 'up2d-round2',
  description: '2D edition, improvement round 2: movement (speed, cancels, air time with the jump reach kept), then the last independent check of the whole game before a build',
  phases: [{ title: 'Build', detail: 'MOVE lane' }, { title: 'Verify', detail: 'whole-game check' }],
}
const DIR = '/home/user/game/tools/qa/workflows/up2d/'
const brief = (id) => 'Read these two files whole before anything else - together they are your complete brief: ' + DIR + 'common.txt and ' + DIR + id + '.txt . Then do the work they describe, in the order given, and end with the report they ask for.'
phase('Build')
const move = await agent(brief('move'), { label: 'MOVE', phase: 'Build', effort: 'high' })
phase('Verify')
const verdict = await agent(brief('verify2') + '\n\nTHE MOVE LANE\'S REPORT (null = it died: read its progress log and the tree):\n' + String(move).slice(0, 8000), { label: 'VERIFY-2', phase: 'Verify', effort: 'high' })
return { move, verdict }
