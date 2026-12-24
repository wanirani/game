export const meta = {
  name: 'v2-piece4-round4',
  description: 'Round 4 of the chapter of Bran (piece 4), in a tree of its own beside the last checks of the first app: Bran is played (BRAN-SWAP) and his great blow becomes a picture (DAWN)',
  phases: [{ title: 'Build', detail: 'BRAN-SWAP 120 minutes, DAWN 100 minutes' }],
}
const D = '/home/user/game/tools/v2/workflows/piece4'
const T = '/tmp/claude-0/v4/round4_tree'
const START = 'You are one lane of a build round of a Korean 3D action game. Your tree is ' + T + ' (a git worktree of its own, node_modules linked): begin every command with cd ' + T + '. The live tree /home/user/game is used by others: never write there except your own log file under ' + D + '/logs. Read ' + D + '/build_common.txt completely (where it says /home/user/game, read ' + T + '), then ' + D + '/round4.txt, then your brief ' + D + '/'
const TAIL = '.txt, then do it. One other lane works in the same tree at the same time: keep to your own files. You have nobody to ask; decide the smallest good thing yourself and write it down. Keep your log file up to date after every step. Read your brief once more after 40 minutes and once more before your last 20 minutes. Commit your own files in your tree every 20 minutes as round4.txt says. Your final answer is the REPORT that build_common.txt describes (English, at most 5,000 characters, then three plain Korean sentences for the owner).'
phase('Build')
const lanes = [['BRAN-SWAP', 'bran_swap'], ['DAWN', 'dawn']]
const reports = await parallel(lanes.map(([n, f]) => () => agent(START + f + TAIL, { label: n, phase: 'Build', effort: 'high' })))
return lanes.map(([n], i) => ({ lane: n, report: reports[i] || 'NO REPORT: read the log in ' + D + '/logs' }))
