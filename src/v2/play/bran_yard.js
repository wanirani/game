// v2 play - BRAN'S TEST YARD (PIECE 4): who stands in it, for the running game (?piece=4&hero=bran&area=lab2: src/v2/game/duo.js) and for Node (tools/v2/bran_rules_test.mjs). Nothing of the shipped game names these.
//   yard_captain   a stand-in for the captain: his body, one blow - the CHARGE (1.10 s of tell, 760 px/s, 700 px long, `charge: true`) - and the hook that lets a shield meet it
import { registerKind, KINDS } from './enemies.js';
import { attackRow } from './bosskit.js';
import { meetCharge } from './bran.js';

export const CHARGE = attackRow({ id: 'charge', label: '돌진', charge: true, clip: 'shield_push', range: [150, 640], windup: 1.1, strike: 700 / 760, recover: 1.3, dmg: 24, lunge: 700, track: 2.2, staggerT: 1.5, cd: [1.4, 2.2], weapon: 'blunt', str: 'F', knock: 420,
  box: { f0: -6, f1: 46, side: 40, y0: 0, y1: 130 } });
export function yardKinds() {
  if (KINDS.yard_captain === undefined) registerKind('yard_captain', { name: '훈련 단장', model: 'gareth', weapon: 'w_great_axe', height: 2.4, material: 'armor', ai: 'melee', boss: true, hp: 2600, r: 26, speed: 62, stride: 88, turn: 2.6, weight: 0.9, stun: 0, poise: true, standoff: 120,
    poiseMax: 100, poiseHit: 0.3, poiseParry: 40, poiseBell: 12, staggerT: 2, attacks: [CHARGE], onGuard: meetCharge, meetGap: 62, steps: true, dieT: 2, clips: { idle: 'idle_combat', walk: 'brute_walk', hurt: 'block_hit', stagger: 'stagger', death: 'knockdown', meet: 'push' } });
}
/** where they stand, from where he stands */
export const YARD = Object.freeze([Object.freeze({ kind: 'skeleton_soldier', dx: 260, dz: 40 }), Object.freeze({ kind: 'skeleton_soldier', dx: 320, dz: -50 }), Object.freeze({ kind: 'gravekeeper_armor', dx: 620, dz: 60 }), Object.freeze({ kind: 'yard_captain', dx: 900, dz: 0 })]);
