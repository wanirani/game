export const meta = {
  name: 'v2-piece4-mend',
  description: 'Mending round of the chapter of Bran (piece 4) before the first owner app: four lanes by file group, repairs only',
  phases: [{ title: 'Mend', detail: 'PLACES, STORY, RULES, LOOK, 75 minutes each' }],
}
const D = '/home/user/game/tools/v2/workflows/piece4'
const START = 'Working folder: /home/user/game (use cd /home/user/game in your commands). You are one lane of the mending round of a new chapter of a Korean 3D action game. Read ' + D + '/build_common.txt completely, then ' + D + '/round3.txt (who owned which files), then ' + D + '/mend.txt, then ' + D + '/logs/verify3_worst.md and the two logs verify3_play.md and verify3_look.md, then do what mend.txt says for the lane '
const TAIL = '. Three other lanes mend other files of the same tree at the same time: keep to your own files. You have nobody to ask; decide the smallest good thing yourself and write it down. Keep your log file up to date after every step. Your final answer is the REPORT that mend.txt describes (English, at most 4,000 characters, then two plain Korean sentences for the owner).'
phase('Mend')
const names = ['MEND-PLACES', 'MEND-STORY', 'MEND-RULES', 'MEND-LOOK']
const reports = await parallel(names.map((n) => () => agent(START + n + TAIL, { label: n, phase: 'Mend', effort: 'high' })))
return names.map((n, i) => ({ lane: n, report: reports[i] || 'NO REPORT: read the log in ' + D + '/logs' }))
