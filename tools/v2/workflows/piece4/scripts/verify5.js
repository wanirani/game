export const meta = {
  name: 'v2-piece4-verify5',
  description: 'The last check before owner app 2 of the chapter of Bran (piece 4): PLAY (Bran played, saves, fights) and LOOK (pictures, motion, words), 45 minutes each on a frozen tree',
  phases: [{ title: 'Verify', detail: 'PLAY and LOOK, 45 minutes each' }],
}
const D = '/home/user/game/tools/v2/workflows/piece4'
const T = '/tmp/claude-0/v4/verify5_tree'
const START = 'You check a new chapter of a Korean 3D action game. Your tree is the FROZEN COPY ' + T + ' (node_modules linked; begin every command with cd ' + T + '); never edit or run tools in the live tree /home/user/game, only read there and write your own log files under ' + D + '/logs. Look at the clock now (date -u +%H:%M:%S) and stop 45 minutes later. Read ' + D + '/build_common.txt completely, then ' + D + '/round5.txt, then ' + D + '/verify5.txt, and do it for '
const TAIL = ' Notes: the reports of the lanes whose work you check stand at the end of their logs in ' + D + '/logs: read them, trust none of them. The machine has 4 processors: at most one browser each, no foreground command longer than 170 seconds, a time measured above load 5 is no finding. Scratch files under /tmp/claude-0/v4/verify5. Write findings with exact edits into your log AS THEY COME, worst first. Your final answer is what verify5.txt asks for at its end.'
phase('Verify')
const names = ['PLAY', 'LOOK']
const reports = await parallel(names.map((n) => () => agent(START + n + '. Your log: ' + D + '/logs/verify5_' + n.toLowerCase() + '.md.' + TAIL, { label: 'VERIFY5 ' + n, phase: 'Verify', effort: 'high' })))
return names.map((n, i) => ({ lane: n, report: reports[i] || 'NO REPORT: read the log in ' + D + '/logs' }))
