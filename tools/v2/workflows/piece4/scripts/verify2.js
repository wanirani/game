export const meta = {
  name: 'v2-piece4-verify2',
  description: 'Verify 2 of the chapter of Bran (piece 4): two independent checkers on a frozen copy, beside round 3 (PLAY on foot and the wrong way, LOOK at pictures, motion, words)',
  phases: [
    { title: 'Verify', detail: 'PLAY and LOOK, 70 minutes each, exact edits written one by one for the lanes that build beside them' },
  ],
}
const D = '/home/user/game/tools/v2/workflows/piece4'
const T = '/tmp/claude-0/v4/verify2_tree'
const START = 'You check round 2 of a new chapter of a Korean 3D action game. Your tree is the FROZEN COPY ' + T + ' (node_modules linked; begin every command with cd ' + T + '); never edit or run tools in the live tree /home/user/game, only read there and write your own log files under ' + D + '/logs. Read ' + D + '/build_common.txt completely, then ' + D + '/round2.txt, ' + D + '/round3.txt and ' + D + '/verify1.txt, then ' + D + '/verify2.txt and do what it says for '
const TAIL = ' Notes. (1) The reports of the lanes whose work you check stand at the end of their logs in ' + D + '/logs (forge_a, fire_rules, gareth, engine, ui, cast_fx, main_inn): read their REPORT parts, trust none of them. (2) Several lanes share this machine with 4 processors: run uptime first, give tools time, and a time measured above load 5 is no finding. (3) Save scratch files under /tmp/claude-0/v4/verify2. (4) Write findings with exact edits into your log AS THEY COME, worst first, because the lanes of round 3 read it every 30 minutes. Your final answer is what verify2.txt asks for at its end (English, at most 4,000 characters, then three plain Korean sentences for the owner).'
phase('Verify')
const names = ['PLAY', 'LOOK']
const reports = await parallel([
  () => agent(START + 'PLAY. You are PLAY. Your log: ' + D + '/logs/verify2_play.md.' + TAIL, { label: 'VERIFY2 PLAY', phase: 'Verify', effort: 'high' }),
  () => agent(START + 'LOOK. You are LOOK. Your log: ' + D + '/logs/verify2_look.md; at minute 60 you join both logs into ' + D + '/logs/verify2_worst.md with the verdict in its first line.' + TAIL, { label: 'VERIFY2 LOOK', phase: 'Verify', effort: 'high' }),
])
return names.map((n, i) => ({ lane: n, report: reports[i] || 'NO REPORT: read the log in ' + D + '/logs' }))
