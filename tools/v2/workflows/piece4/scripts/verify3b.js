export const meta = {
  name: 'v2-piece4-verify3b',
  description: 'Verify 3 part B of the chapter of Bran (piece 4): the last look before the first owner app (PLAY on foot and every fight, LOOK at pictures, motion, words)',
  phases: [
    { title: 'Verify', detail: 'PLAY and LOOK, 45 minutes each' },
  ],
}
const D = '/home/user/game/tools/v2/workflows/piece4'
const T = '/tmp/claude-0/v4/verify3b_tree'
const START = 'You check a new chapter of a Korean 3D action game. Your tree is the FROZEN COPY ' + T + ' (node_modules linked; begin every command with cd ' + T + '); never edit or run tools in the live tree /home/user/game, only read there and write your own log files under ' + D + '/logs. Read ' + D + '/build_common.txt completely, then ' + D + '/round3.txt, ' + D + '/verify1.txt, then ' + D + '/verify3.txt and do PART B of it for '
const TAIL = ' Notes. (1) The reports of the lanes whose work you check stand at the end of their logs in ' + D + '/logs (forge_a, forge_b, fire_rules, gareth, engine, hold, stage, ui, cast_fx, sound, main_inn, and the logs mend_*): read their REPORT parts, trust none of them. (2) Several lanes share this machine with 4 processors: run uptime first, give tools time, and a time measured above load 5 is no finding. (3) Save scratch files under /tmp/claude-0/v4/verify3b. (4) Write findings with exact edits into your log AS THEY COME, worst first. Your final answer is what verify3.txt asks for at its end (English, at most 4,000 characters, then the plain Korean sentences for the owner).'
phase('Verify')
const names = ['PLAY', 'LOOK']
const reports = await parallel([
  () => agent(START + 'PLAY. You are PLAY. Your log: ' + D + '/logs/verify3b_play.md.' + TAIL, { label: 'VERIFY3B PLAY', phase: 'Verify', effort: 'high' }),
  () => agent(START + 'LOOK. You are LOOK. Your log: ' + D + '/logs/verify3b_look.md; at minute 38 you join both logs into ' + D + '/logs/verify3b.md with the VERDICT for owner app 1 (YES or NO) in its first line.' + TAIL, { label: 'VERIFY3B LOOK', phase: 'Verify', effort: 'high' }),
])
return names.map((n, i) => ({ lane: n, report: reports[i] || 'NO REPORT: read the log in ' + D + '/logs' }))
