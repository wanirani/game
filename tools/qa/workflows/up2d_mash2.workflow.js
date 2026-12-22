// 2D 개선판: 대시+공격 연타를 마저 해결 (네 가지 가운데 '나아졌지만 해결은 아님'으로 남은 하나) → 짧은 독립 검수
export const meta = {
  name: 'up2d-mash2',
  description: '2D edition: finish the one of the four flaws that is only better - dash and attack mashed - by turning to the enemy after a dash, a step that keeps contact, and a rest for one trait; then a short independent check',
  phases: [{ title: 'Fix' }, { title: 'Verify' }],
}
const DIR = '/home/user/game/tools/qa/workflows/up2d/'
phase('Fix')
const built = await agent('Read these two files whole before anything else - together they are your complete brief: ' + DIR + 'common.txt (the project, the rules; its lane list is of an earlier round) and ' + DIR + 'fix4_mash2.txt . Then do the work, in the order given, and end with the report.', { label: 'FIX4-MASH2', phase: 'Fix', effort: 'high' })
phase('Verify')
const verdict = await agent('Read ' + DIR + 'common.txt and ' + DIR + 'fix4_mash2.txt whole. You are an independent verifier of that lane (time box 20 minutes; log /tmp/claude-0/up2d/fix4_mash2_verify.md; small safe fixes allowed). 1. Your own runs of tools/qa/mash_table.mjs and tools/qa/mash_live.mjs with other seeds or enemies: table per hero against the aims. 2. By hand-made scripts: an attack after a dash past an enemy turns to him only without a held direction; the longer step never carries a hero over a ledge, through a wall or into a boss, and looks like a step in a frame strip (Lia, Isolde); a single dash attack has its old damage; attack-only on a still target is unchanged to the number; Phantom Sniper: first dash doubled, not renewed by mashing. 3. Regression, parts side by side: feel_test M, C, X, A quick, move_table --check, contact_check, body_check, autoplay, mount, trials quick, perks, balance --check, integration of ten stages and town, smoke on three stages. 4. TMPDIR=/dev/shm node tools/deploy/build_web.mjs --target v1 and tools/qa/platform_load.mjs --dist. Verdict SOLVED / BETTER BUT NOT SOLVED / NOT SOLVED and PASS / FAIL for the whole tree, what is left, three plain Korean sentences for the owner. THE LANE REPORT (do not trust it; null = it died):\n' + String(built).slice(0, 7000), { label: 'MASH2-VERIFY', phase: 'Verify', effort: 'high' })
return { built, verdict }
