// 안는 두 사람의 팔: 클립은 몸과 머리만 맡고, 두 손은 상대의 진짜 등(폭 · 두께 · 키)에 얹는다. 골 장면에서 안는 동안(약 1초) 두 사람만 셈한다
//# allFunctionsCalledOnLoad
import * as THREE from '../three.js';

const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const _s = V(), _t = V(), _u = V(), _n = V(), _p = V(), _f = V(), _x = V(), _y = V(), _z = V(), _c = V(), _m0 = V(), _r = new THREE.Matrix4();
const _q = Q(), _qa = Q(), _qw = Q(), _q0 = Q(), _q1 = Q(), _q2 = Q(), _i = Q();
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** wide 가슴의 반 폭 (기준 몸) · skin 손목이 등에서 뜨는 거리 · palm 손목이 등 한가운데에서 이만큼 옆 (손바닥이 가운데에 오게) · reach 팔을 이만큼까지만 편다 · over/under 상대의 가슴 마디에서 잰 두 손의 높이 · gap/room 두 몸의 사이(가슴의 두께 + room) · turn/bend 아래팔을 비트는 · 손목을 꺾는 한도 (도) */
const E = Object.freeze({ wide: 0.165, skin: 0.038, palm: 0.1, reach: 0.975, gap: [0.3, 0.54], room: 0.055, over: [0.09, 0.12], under: [-0.13, -0.06], turn: 80, bend: 62 });

function rotate(bone, q) { bone.parent.getWorldQuaternion(_qa); _q.copy(_qa).invert().multiply(q).multiply(_qa); bone.quaternion.premultiply(_q); bone.updateMatrixWorld(true); }

/** a 의 한 팔(왼쪽 1 · 오른쪽 −1)을 b 의 등에 */
function arm(mo, b, s, over, w) {
  const B = mo.rig.bones, k = s > 0 ? 'L' : 'R', A = B['arm' + k], F = B['forearm' + k], H = B['hand' + k], C = b.rig && b.rig.bones.spine2, K = b.ct.skin, M = B.spine2;
  if (!A || !F || !H || !C || !K || !M) return;
  _q0.copy(A.bone.quaternion); _q1.copy(F.bone.quaternion); _q2.copy(H.bone.quaternion);
  const sc = mo.actor.root.scale.y || 1, sb = (b.actor.root.scale.y || 1), kb = sb * (b.rig.hipY / 1.05), ka = sc * (mo.rig.hipY / 1.05);
  C.bone.getWorldPosition(_c); M.bone.getWorldPosition(_m0);
  const fx = Math.sin(b.yawV), fz = Math.cos(b.yawV), lx = Math.cos(mo.yawV) * s, lz = -Math.sin(mo.yawV) * s;                    // f 상대의 앞 · l 내 이 팔의 바깥쪽
  const h = over ? E.over : E.under, y = Math.min(_c.y + h[0] * kb, _m0.y + h[1] * ka), wide = E.wide * kb + E.skin, deep = K.rear * sb + E.skin;
  A.bone.getWorldPosition(_s); F.bone.getWorldPosition(_t); H.bone.getWorldPosition(_u);
  const len = (_s.distanceTo(_t) + _t.distanceTo(_u)) * E.reach;
  let a = Math.acos(Math.min(0.9, (E.palm * ka) / wide));                                                                 // 상대의 옆구리(0)에서 등 한가운데(π/2)까지: 팔이 닿는 데까지 돌아간다
  for (; a > 0.15; a -= 0.1) { _p.set(_c.x + lx * wide * Math.cos(a) - fx * deep * Math.sin(a), y, _c.z + lz * wide * Math.cos(a) - fz * deep * Math.sin(a)); if (_p.distanceTo(_s) <= len) break; }
  _n.set(-lx * Math.cos(a) / wide + fx * Math.sin(a) / deep, 0, -lz * Math.cos(a) / wide + fz * Math.sin(a) / deep).normalize();                     // 손바닥이 볼 쪽 = 상대의 몸 안쪽
  _f.set(-lx * Math.sin(a) * wide - fx * Math.cos(a) * deep, 0, -lz * Math.sin(a) * wide - fz * Math.cos(a) * deep).normalize(); _f.y = over ? -0.45 : 0.15; _f.normalize();      // 손끝: 등을 따라 가운데로
  mo.actor.root.worldToLocal(_t.copy(_p)); const px = _t.x * sc, py = _t.y * sc, pz = _t.z * sc, ky = over ? -0.35 : -0.8; mo._limb(A, F, H, px, py, pz, s, ky, 0.1, sc);
  if (mo.gd && mo.gd.late(s > 0 ? 0 : 1, w)) { B['shoulder' + k].bone.updateMatrixWorld(true); mo._limb(A, F, H, px, py, pz, s, ky, 0.1, sc); }      // 등에 얹으며 오른 팔에 어깨뼈가 따라 오르고, 손은 그 자리에 다시 (shoulder.js)
  // 손바닥: 아래팔을 비틀고 → 손목을 꺾는다 (둘 다 사람의 한도 안)
  H.bone.quaternion.copy(H.Lrest); H.bone.updateMatrixWorld(true);
  F.bone.getWorldPosition(_t); H.bone.getWorldPosition(_u); _u.sub(_t).normalize();
  H.bone.getWorldQuaternion(_qw); _qw.multiply(_i.copy(H.W).invert()); _x.set(-s, 0, 0).applyQuaternion(_qw);
  _y.copy(_x).addScaledVector(_u, -_x.dot(_u)).normalize(); _z.copy(_n).addScaledVector(_u, -_n.dot(_u)).normalize();
  const lim = (E.turn * Math.PI) / 180, sn = _x.crossVectors(_y, _z).dot(_u), th = Math.max(-lim, Math.min(lim, Math.atan2(sn, _y.dot(_z))));
  rotate(F.bone, _qw.setFromAxisAngle(_u, th));
  _y.copy(_f).negate(); _x.copy(_n).multiplyScalar(-s).addScaledVector(_y, s * _n.dot(_y)).normalize(); _z.crossVectors(_x, _y).normalize();
  _qw.setFromRotationMatrix(_r.makeBasis(_x, _y, _z)).multiply(H.W); F.bone.getWorldQuaternion(_qa); _qw.premultiply(_qa.invert());
  const ang = H.Lrest.angleTo(_qw), top = (E.bend * Math.PI) / 180; H.bone.quaternion.copy(H.Lrest).slerp(_qw, ang > top ? top / ang : 1);
  if (w < 1) { A.bone.quaternion.slerp(_q0, 1 - w); F.bone.quaternion.slerp(_q1, 1 - w); H.bone.quaternion.slerp(_q2, 1 - w); }
}

/** 안는 두 사람 (둘 다 자세를 잡은 뒤에 부른다). 가슴이 맞닿을 만큼 다가서게 하고, 네 팔을 서로의 등에 얹는다. 어깨 위로 가는 팔은 클립과 같은 쪽 */
export function embrace(a, b, p, q) {
  const w = p.cheer === 'hug' ? smooth(2, 14, p.cheerT) : 1 - smooth(0, 12, p.cheerT);
  if (w < 0.01 || !a.rig || !b.rig || !a.ct || !b.ct || !a.ct.skin || !b.ct.skin) return;
  const A = a.actor.root, C = b.actor.root, dx = C.position.x - A.position.x, dz = C.position.z - A.position.z, d = Math.hypot(dx, dz);
  if (d < 0.05 || d > 1.2) return;
  const want = Math.max(E.gap[0], Math.min(E.gap[1], a.ct.skin.front * A.scale.y + b.ct.skin.front * C.scale.y + E.room)), k = ((d - want) * 0.5 * w * (1 - smooth(0.5, 1, d))) / d;
  A.position.x += dx * k; A.position.z += dz * k; C.position.x -= dx * k; C.position.z -= dz * k; A.updateMatrixWorld(true); C.updateMatrixWorld(true);
  const s = /_l$/.test(p.cheerV) ? 1 : -1, r = /_l$/.test(q.cheerV) ? 1 : -1;
  arm(a, b, s, true, w); arm(a, b, -s, false, w); arm(b, a, r, true, w); arm(b, a, -r, false, w);
  A.updateMatrixWorld(true); C.updateMatrixWorld(true);
}
