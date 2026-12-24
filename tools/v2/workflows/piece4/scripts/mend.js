export const meta = {
  name: 'v2-piece4-mend',
  description: 'Mending round of the chapter of Bran (piece 4) before the first owner app: four lanes by file group, repairs only, 50 minutes',
  phases: [{ title: 'Mend', detail: 'STORY, PLACES, RULES, LOOK, 50 minutes each' }],
}
const D = '/home/user/game/tools/v2/workflows/piece4'
const START = 'Working folder: /home/user/game (begin every command with cd /home/user/game). You are one lane of the mending round of a new chapter of a Korean 3D action game that runs in a browser engine of our own. Look at the clock now (date -u +%H:%M:%S) and stop 50 minutes later. Read ' + D + '/build_common.txt completely, then ' + D + '/mend.txt completely, then ' + D + '/logs/verify3_worst.md and the last section of ' + D + '/logs/main_fixes.md. Then do what mend.txt describes for LANE '
const TAIL = '. Three other lanes mend other files of the same tree at the same time, and the main session is at work too: keep to your own files, and read a file again right before you edit it. You have nobody to ask: decide the smallest good thing yourself and write it down. Never wait for anybody. No command may run longer than 170 seconds in the foreground; the machine has 4 processors and is loaded, so run at most two browser tools at once. Keep your log file up to date after every step. Your final answer is the REPORT that mend.txt describes.'
phase('Mend')
const names = ['STORY', 'PLACES', 'RULES', 'LOOK']
const reports = await parallel(names.map((n) => () => agent(START + n + TAIL, { label: 'MEND-' + n, phase: 'Mend', effort: 'high' })))
return names.map((n, i) => ({ lane: n, report: reports[i] || 'NO REPORT: read the log in ' + D + '/logs' }))
