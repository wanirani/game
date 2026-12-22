// 2D 개선판: 소유자가 "이거 해결"이라고 한 네 가지 (카엘 코트 · 세라 3타의 빛 · 대시+공격 연타 · 11·12장 보스 마법) → 고침 두 갈래 → 독립 검수
export const meta = {
  name: 'up2d-fix4',
  description: '2D edition: the four known flaws the owner asked to solve - Kael\'s stiff coat, Sera\'s blinding third hit, dash-attack mashing, the boss magic of chapters 11 and 12 - in two lanes, then one independent check',
  phases: [{ title: 'Fix', detail: 'LOOK and RULES lanes side by side' }, { title: 'Verify', detail: 'each of the four judged on its own' }],
}
const DIR = '/home/user/game/tools/qa/workflows/up2d/'
const brief = (id) => 'Read these two files whole before anything else - together they are your complete brief: ' + DIR + 'common.txt (the project, the rules; its lane list is of an earlier round) and ' + DIR + id + '.txt . Then do the work they describe, in the order given, and end with the report they ask for.'
phase('Fix')
const built = await parallel([
  () => agent(brief('fix4_look'), { label: 'FIX4-LOOK', phase: 'Fix', effort: 'high' }),
  () => agent(brief('fix4_rules'), { label: 'FIX4-RULES', phase: 'Fix', effort: 'high' }),
])
phase('Verify')
const verdict = await agent(brief('fix4_verify') + '\n\nTHE LANES\' REPORTS (do not trust them; null = the lane died):\n=== LOOK ===\n' + String(built[0]).slice(0, 6000) + '\n=== RULES ===\n' + String(built[1]).slice(0, 6000), { label: 'FIX4-VERIFY', phase: 'Verify', effort: 'high' })
return { look: built[0], rules: built[1], verdict }
