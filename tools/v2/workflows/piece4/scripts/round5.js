export const meta = {
  name: 'v2-piece4-round5',
  description: 'Round 5 of the chapter of Bran (piece 4), the last before owner app 2: four lanes beside each other in the live tree (BALANCE, AUDIT, HAND, DRESS), 90 minutes each',
  phases: [{ title: 'Polish', detail: 'BALANCE, AUDIT, HAND, DRESS, 90 minutes each' }],
}
const D = '/home/user/game/tools/v2/workflows/piece4'
const START = 'Working folder: /home/user/game (begin every command with cd /home/user/game). You are one lane of the last polishing round of a new chapter of a Korean 3D action game that runs in a browser engine of our own. Look at the clock now (date -u +%H:%M:%S) and stop 90 minutes later, with your report written. Read ' + D + '/build_common.txt completely, then ' + D + '/round5.txt completely, then your own brief '
const TAIL = ' and the files it names. Three other lanes work on other files of the same tree at the same time, and the main session is at work too: keep to your own files, and read a line again right before you edit it. You have nobody to ask: decide the smallest good thing yourself and write it down. Never wait for anybody. No command may run longer than 170 seconds in the foreground; the machine has 4 processors and is shared: at most one browser at a time. Keep your log up to date after every step (it is what goes on if you are cut off). Your final answer is the REPORT that round5.txt describes.'
phase('Polish')
const lanes = [['BALANCE', 'balance'], ['AUDIT', 'audit'], ['HAND', 'hand'], ['DRESS', 'dress']]
const reports = await parallel(lanes.map(([n, f]) => () => agent(START + D + '/' + f + '.txt (you are lane ' + n + ', your log is ' + D + '/logs/' + f + '5.md)' + TAIL, { label: 'R5 ' + n, phase: 'Polish', effort: 'high' })))
return lanes.map(([n, f], i) => ({ lane: n, report: reports[i] || 'NO REPORT: read ' + D + '/logs/' + f + '5.md' }))
