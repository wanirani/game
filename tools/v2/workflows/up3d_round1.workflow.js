// 3D 개선판 1차 (2026-12-22, 소유자: "이번엔 3d버전 완성하자 / 5.6으로 개선판으로 완성해"): 끊긴 채찍 3차 · 효과 3차 이어받기 ‖ 3D 인물의 자세와 걸음 → 합친 게임의 독립 검수
export const meta = {
  name: 'up3d-round1',
  description: '3D edition, improved: finish the two lanes that were cut in November (whip and rules, effects), a new lane for how the 3D people stand and move, then one independent check of the merged game with a list of the ten worst things left',
  phases: [{ title: 'Build', detail: 'WHIP, FX and BODY side by side' }, { title: 'Verify', detail: 'the merged game' }],
}
const DIR = '/home/user/game/tools/v2/workflows/up3d/'
const brief = (id) => 'Read these two files whole before anything else - together they are your brief: ' + DIR + 'common.txt and ' + DIR + id + '.txt (and the older briefs they name). Then do the work, in the order given, and end with the report they ask for.'
const cut = (r) => String(r).slice(0, 6000)
phase('Build')
const b = await parallel([
  () => agent(brief('whip'), { label: 'WHIP', phase: 'Build', effort: 'high' }),
  () => agent(brief('fx'), { label: 'FX', phase: 'Build', effort: 'high' }),
  () => agent(brief('body'), { label: 'BODY', phase: 'Build', effort: 'high' }),
])
phase('Verify')
const verdict = await agent(brief('verify1') + '\n\nTHE LANES\' REPORTS (do not trust them; null = the lane died: read its log and the tree):\n=== WHIP ===\n' + cut(b[0]) + '\n=== FX ===\n' + cut(b[1]) + '\n=== BODY ===\n' + cut(b[2]), { label: 'VERIFY-3D-1', phase: 'Verify', effort: 'high' })
return { whip: b[0], fx: b[1], body: b[2], verdict }
