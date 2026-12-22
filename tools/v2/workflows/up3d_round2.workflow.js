// 3D 개선판 2차 (2026-12-23): 첫 화면 · 저장 · 장면 고르기 → 지도 ‖ 사람의 그림자와 빛 ‖ 바닥과 거리의 세부 → 새 눈의 두 번째 손질 → 합친 게임의 독립 검수
export const meta = {
  name: 'up3d-round2',
  description: '3D edition, improved, round 2: a real title screen with saves and scene start, then the map; shadows and light; floors and street detail, then a second pass by fresh eyes; one independent check of the merged game',
  phases: [{ title: 'Build', detail: 'TITLE then MAP; LIGHT and GROUND side by side, then LOOK2' }, { title: 'Verify', detail: 'the merged game' }],
}
const DIR = '/home/user/game/tools/v2/workflows/up3d/'
const brief = (id) => 'Read these three files whole before anything else - together they are your brief: ' + DIR + 'common.txt (the project and its rules), ' + DIR + 'round2.txt (what is going on now, who owns which files) and ' + DIR + id + '.txt (your lane). Then do the work, in the order given, and end with the report they ask for.'
const cut = (r) => String(r).slice(0, 6000)
const run = (id, extra = '') => agent(brief(id) + extra, { label: id.toUpperCase(), phase: 'Build', effort: 'high' })
phase('Build')
const [ui, look] = await parallel([
  async () => { const title = await run('title'); const map = await run('map', '\n\nTHE REPORT OF TITLE, the lane before you (null = it died: read its log and the tree):\n' + cut(title)); return { title, map } },
  async () => {
    const [light, ground] = await parallel([() => run('light'), () => run('ground')])
    const look2 = await run('look2', '\n\n=== REPORT OF LIGHT (null = died) ===\n' + cut(light) + '\n=== REPORT OF GROUND ===\n' + cut(ground)); return { light, ground, look2 }
  },
])
phase('Verify')
const R = { ...(ui || {}), ...(look || {}) }
const verdict = await agent(brief('verify2') + '\n\nTHE LANES\' REPORTS (do not trust them; null = the lane died: read its log and the tree):\n' + ['title', 'map', 'light', 'ground', 'look2'].map((k) => '=== ' + k.toUpperCase() + ' ===\n' + cut(R[k])).join('\n'), { label: 'VERIFY-3D-2', phase: 'Verify', effort: 'high' })
return { ...R, verdict }
