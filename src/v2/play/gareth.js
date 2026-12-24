// PIECE 4: captain Gareth in the crimson armour (docs/v2/PIECE4.md, sheet 6). Lane GARETH (round 2) makes his whole fight HERE.
// play/index.js loads this file, so every page and every tool that loads the rules has him. sim.js gets no line for him: what
// he needs beyond the general hooks (armor, floor, onGuard, onHurt, onHaul, onWall, onFall, tick, again, give, snap: PLAY_API 21) goes into
// tools/v2/workflows/piece4/logs/sim_lines.md.
import { registerKind } from './enemies.js';

/** the captain as a body and nothing else (round 1): he stands and takes blows. The real row takes this one's place */
registerKind('gareth', { name: '가레스', model: 'gareth', weapon: 'w_great_axe', height: 2.4, material: 'armor', boss: true, hp: 5200, r: 26, speed: 0, stride: 88, turn: 2.6, weight: 1, stun: 0, poise: true, standoff: 120, poiseMax: 100, poiseHit: 0.3, poiseParry: 40, poiseBell: 12, staggerT: 2, steps: true, dieT: 2.4, attacks: [],
  clips: { idle: 'idle_combat', walk: 'brute_walk', hurt: 'block_hit', stagger: 'stagger', death: 'relieve' } }, (sim, e, dt) => { sim.faceHero(e, dt); sim.setAnim(e, 'idle', dt); });
