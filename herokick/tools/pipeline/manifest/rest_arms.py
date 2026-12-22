"""리깅된 GLB 의 쉬는 팔 자세를 다른 영웅과 같은 A자세로 맞춘다 (크레딧 0).
animlib 은 클립을 '쉬는 자세에서 얼마나 돌았나' 로 입히므로, 쉬는 팔이 낮으면 모든 클립에서 손이 낮아진다.
위팔 · 아래팔 뼈를 목표 각까지 돌리고, 그 자세로 스킨을 구워 새 쉬는 자세(메시 · 역바인드)로 쓴다. 애니메이션 트랙은 그대로.
사용: python3 -I rest_arms.py in.glb out.glb --arm 61 --fore 41   (수평 아래 각도)"""
import sys, json, struct, argparse
import numpy as np
ap = argparse.ArgumentParser(); ap.add_argument('src'); ap.add_argument('dst'); ap.add_argument('--arm', type=float, default=61); ap.add_argument('--fore', type=float, default=41)
a = ap.parse_args()
d = open(a.src, 'rb').read(); jl = struct.unpack('<I', d[12:16])[0]; J = json.loads(d[20:20 + jl]); o = 20 + jl; bl = struct.unpack('<I', d[o:o + 4])[0]; B = bytearray(d[o + 8:o + 8 + bl])
CT = {5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
def acc(i):
    A = J['accessors'][i]; V = J['bufferViews'][A['bufferView']]; n = NC[A['type']]; dt = np.dtype(CT[A['componentType']]); assert V.get('byteStride') in (None, n * dt.itemsize)
    off = V.get('byteOffset', 0) + A.get('byteOffset', 0); return np.frombuffer(bytes(B[off:off + A['count'] * n * dt.itemsize]), dt).reshape(A['count'], n).copy(), off
def put(i, arr):
    x, off = acc(i); b = arr.astype(x.dtype).tobytes(); assert len(b) == x.nbytes; B[off:off + len(b)] = b
def q2m(q):
    x, y, z, w = np.array(q, float) / np.linalg.norm(q)
    return np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])
def m2q(m):
    w = np.sqrt(max(0, 1 + m[0, 0] + m[1, 1] + m[2, 2])) / 2
    if w > 1e-3: q = np.array([(m[2, 1]-m[1, 2])/(4*w), (m[0, 2]-m[2, 0])/(4*w), (m[1, 0]-m[0, 1])/(4*w), w])
    else:
        val, vec = np.linalg.eigh((m + m.T) / 2); v = vec[:, -1]; q = np.array([*v, 0.0])
    return q / np.linalg.norm(q)
N = J['nodes']; par = {c: i for i, n in enumerate(N) for c in n.get('children', [])}; name = {n.get('name'): i for i, n in enumerate(N)}
def loc(n):
    M = np.eye(4); M[:3, :3] = q2m(n.get('rotation', [0, 0, 0, 1])) * np.array(n.get('scale', [1, 1, 1])); M[:3, 3] = n.get('translation', [0, 0, 0]); return M
def world(i): return (world(par[i]) if i in par else np.eye(4)) @ loc(N[i])
def rotOf(M): u, _, v = np.linalg.svd(M[:3, :3]); return u @ v
def between(u, v):
    c = np.cross(u, v); s = np.linalg.norm(c); k = c / s; t = np.arctan2(s, u @ v); K = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]]); return np.eye(3) + np.sin(t) * K + (1 - np.cos(t)) * K @ K
sk = J['skins'][0]; joints = sk['joints']; ibm, _ = acc(sk['inverseBindMatrices']); IBM = ibm.reshape(-1, 4, 4).transpose(0, 2, 1).astype(float)
W0 = {j: world(j) for j in joints}
for s in ('Left', 'Right'):
    ia, ifo, ih = name[s + 'Arm'], name[s + 'ForeArm'], name[s + 'Hand']
    for bone, child, deg in ((ia, ifo, a.arm), (ifo, ih, a.fore)):
        u = W0[child][:3, 3] - W0[bone][:3, 3]; u /= np.linalg.norm(u); h = np.array([u[0], 0, u[2]]); h /= np.linalg.norm(h); t = np.radians(deg); v = h * np.cos(t); v[1] = -np.sin(t)
        R = between(u, v) @ rotOf(W0[bone]); N[bone]['rotation'] = [float(x) for x in m2q(rotOf(world(par[bone])).T @ R)]
        print(N[bone]['name'], f'{np.degrees(np.arcsin(-u[1])):.1f} -> {deg}')
W1 = {j: world(j) for j in joints}
BM = W0[joints[0]] @ IBM[0]; err = max(np.abs(W0[j] @ IBM[k] - BM).max() for k, j in enumerate(joints)); print('bind 어긋남', round(float(err), 6))
P = J['meshes'][0]['primitives'][0]; at = P['attributes']; assert len(J['meshes'][0]['primitives']) == 1
pos, _ = acc(at['POSITION']); jn, _ = acc(at['JOINTS_0']); wt, _ = acc(at['WEIGHTS_0']); wt = wt.astype(float); wt /= wt.sum(1, keepdims=True)
S = np.stack([np.linalg.inv(BM) @ W1[j] @ IBM[k] for k, j in enumerate(joints)]); M = np.einsum('vk,vkab->vab', wt, S[jn])
p1 = np.einsum('vab,vb->va', M[:, :3, :3], pos) + M[:, :3, 3]; put(at['POSITION'], p1); A = J['accessors'][at['POSITION']]; f = p1.astype('<f4'); A['min'], A['max'] = f.min(0).tolist(), f.max(0).tolist()
for k in ('NORMAL', 'TANGENT'):
    if k in at:
        x, _ = acc(at[k]); v = np.einsum('vab,vb->va', M[:, :3, :3], x[:, :3]); v /= np.maximum(np.linalg.norm(v, axis=1, keepdims=True), 1e-9); x[:, :3] = v; put(at[k], x)
put(sk['inverseBindMatrices'], np.stack([np.linalg.inv(W1[j]) @ BM for j in joints]).transpose(0, 2, 1).reshape(-1, 16))
js = json.dumps(J, separators=(',', ':'), ensure_ascii=False).encode(); js += b' ' * (-len(js) % 4); B += b'\0' * (-len(B) % 4)
open(a.dst, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(B)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(B), 0x004E4942) + bytes(B))
print('움직인 점', int((np.abs(p1 - pos).max(1) > 1e-4).sum()), '/', len(pos), '· 상자', A['min'], A['max'])
