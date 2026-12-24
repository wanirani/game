// v2 char3d — the motions of ONE body each for the Dawn Oath (PIECE 4, BODIES): Bran, Gareth, the ember knight, Osvin. Made with clips2.js pose2clip when the model is loaded. docs/v2/ANIM_LIBRARY.md 18
import { CPose, applyPose } from './skel.js';
import { pose2clip } from './clips2.js';

const TABLE = {};
/** the motions of this one body: { name: clip } (empty for a body that has none); lib = the clips it already has */
export function oathClips(id, rig, lib) {
  const out = {}, T = TABLE[id]; if (T === undefined) return out;
  for (const k in T) { const c = pose2clip(rig, k, T[k]); if (c) out[k] = c; }
  const P = new CPose(); P.clear(); applyPose(rig, P); return out;
}
