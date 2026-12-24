export const meta = {
  name: 'v2-piece4-forge-b',
  description: 'Round 3 of the chapter of Bran (piece 4): FORGE-B (the lower forge: fire corridor, cooling room, the hall of the captain, the great forge of 1697)',
  phases: [{ title: 'Build', detail: 'FORGE-B, 120 minutes' }],
}
const D = '/home/user/game/tools/v2/workflows/piece4'
const START = 'Working folder: /home/user/game (use cd /home/user/game in your commands). You are one lane of a build round of a Korean 3D action game. Read ' + D + '/build_common.txt completely, then ' + D + '/round3.txt, then your brief ' + D + '/'
const TAIL = '.txt, then do it. Other lanes work in the same tree at the same time: keep to your own files. You have nobody to ask; decide the smallest good thing yourself and write it down. Keep your log file up to date after every step. Read your brief once more after 40 minutes and once more before your last 20 minutes. Your final answer is the REPORT that build_common.txt describes (English, at most 5,000 characters, then three plain Korean sentences for the owner).'
phase('Build')
const report = await agent(START + 'forge_b' + TAIL, { label: 'FORGE-B', phase: 'Build', effort: 'high' })
return [{ lane: 'FORGE-B', report: report || 'NO REPORT: read the log in ' + D + '/logs' }]
