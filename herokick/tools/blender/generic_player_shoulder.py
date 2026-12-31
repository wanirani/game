"""Which bone the cloth of the shoulder follows (generic_player_mesh.py): shares of (chest, collar bone, half joint, arm).

stand / settle: the same shoulder in numbers, to give every point of the shirt the normal that is right when the arm moves.

The numbers are fitted, not drawn. MakeHuman's CC0 body with its own weights was put into nineteen poses (arm 0 - 165 degrees to
the side, forward, across, backward, between), with the collar bone going along as src/gfx/chars/shoulder.js lets it go.
For every point of the shirt the move of the nearest point of that body is the aim, and the four shares are the least squares
answer (none below 0, together 1, neighbours a centimetre apart pull twelve times as hard as the aim, the collar stays with the
neck). Our shoulder joint lies nearer to the top of the shirt than a human's: points of the shirt that lie further in than the
human ones give up that difference while the arm goes up, else the shoulder is wrung thin there. The top of the cap counts three times.
The half joint swings three quarters as far as the arm, twists half as far and swells by up to a half while the arm goes up: the
fit reckons with all that, so the shares belong to GIRDLE and halfTurn in shoulder.js. In sixteen more poses, at a fifth of the
weight, the arm also twists by 70 degrees: the shoulder must not wring. The body of slim and big men uses the same shares.
A change of the rings or of halfTurn makes the numbers stale: fit again, then look at tools/career/shoulder_check.mjs shape,live.
"""
import math
import numpy as np

#   the two columns beside the middle, front and back, follow only this much of the fit: the number and the name are printed there,
#   and the middle column stays with the chest. With the fitted shares a 7 on the chest folded into a y when both arms went up.
PRINT = (0.2, 0.65)
#   the cloth of the back carries the name (between rows 6 and 7, out to column 7). A point there lies further in than the shoulder joint, so the half joint and the arm
#   press row 7 DOWN while the arm goes up, and row 6 comes up: at both ends the name was squeezed to 0.3 - 0.5 of its height. These shares stand in for the fitted ones
#   of columns 7, 8, 9 (and for PRINT there): rows 7 and 8 ride up with the collar bone, columns 8 and 9 leave the arm alone. Searched for the tallest name with both
#   arms up in three real poses, while the web between arm and trunk stays small in all three builds; giving column 7 less of the arm
#   still tears a tent there (240 cm2), and more of the collar bone in row 7 puts a corner on the back of a big man who holds his arm forward (57 degrees)
BACK = {
    5: ((0.649, 0.048, 0.106, 0.197), (0.811, 0.053, 0.053, 0.083), (0.81, 0.162, 0.012, 0.016)),
    6: ((0.525, 0.168, 0.137, 0.17), (0.785, 0.208, 0.003, 0.004), (0.786, 0.199, 0.008, 0.007)),
    7: ((0.484, 0.198, 0.177, 0.141), (0.504, 0.49, 0.004, 0.002), (0.623, 0.36, 0.01, 0.007)),
    8: ((0.456, 0.259, 0.149, 0.136), (0.503, 0.401, 0.055, 0.041), (0.619, 0.36, 0.013, 0.008)),
}
#   row of the shirt (TORSO in generic_player_mesh.py): columns 1 ... 9, front to back; None = the armhole, below
SHIRT = {
    3: ((0.928, 0, 0.072, 0), (0.923, 0, 0.077, 0), (0.917, 0, 0.083, 0), (0.912, 0, 0.088, 0), (0.906, 0, 0.086, 0.008), (0.906, 0, 0.082, 0.012), (0.909, 0, 0.077, 0.014), (0.915, 0, 0.068, 0.017), (0.92, 0, 0.061, 0.019)),
    4: ((0.906, 0.002, 0.092, 0), (0.895, 0, 0.105, 0), (0.874, 0, 0.112, 0.014), (0.85, 0, 0.111, 0.039), (0.829, 0, 0.103, 0.068), (0.837, 0, 0.09, 0.073), (0.847, 0.007, 0.077, 0.069), (0.864, 0.009, 0.067, 0.06), (0.882, 0.01, 0.058, 0.05)),
    5: ((0.887, 0.008, 0.105, 0), (0.842, 0.019, 0.135, 0.004), (0.761, 0.032, 0.173, 0.034), None, None, None, (0.641, 0.048, 0.109, 0.202), (0.755, 0.035, 0.082, 0.128), (0.836, 0.027, 0.059, 0.078)),
    6: ((0.917, 0, 0.083, 0), (0.862, 0.003, 0.135, 0), (0.73, 0.038, 0.231, 0.001), None, (0.281, 0.183, 0.369, 0.167), None, (0.643, 0.05, 0.137, 0.17), (0.822, 0.033, 0.07, 0.075), (0.892, 0.029, 0.042, 0.037)),
    7: ((0.883, 0, 0.089, 0.028), (0.784, 0, 0.125, 0.091), (0.572, 0.082, 0.15, 0.196), None, (0, 0.066, 0.666, 0.268), None, (0.624, 0.058, 0.177, 0.141), (0.775, 0.06, 0.102, 0.063), (0.863, 0.051, 0.052, 0.034)),
    8: ((0.874, 0, 0.075, 0.051), (0.81, 0, 0.095, 0.095), (0.716, 0, 0.123, 0.161), None, None, None, (0.551, 0.164, 0.149, 0.136), (0.68, 0.145, 0.1, 0.075), (0.776, 0.117, 0.065, 0.042)),
    9: ((0.869, 0, 0.074, 0.057), (0.83, 0, 0.088, 0.082), (0.774, 0, 0.107, 0.119), (0.663, 0.06, 0.117, 0.16), (0.534, 0.153, 0.117, 0.196), (0.488, 0.28, 0.047, 0.185), (0.62, 0.22, 0.064, 0.096), (0.701, 0.17, 0.062, 0.067), (0.758, 0.138, 0.055, 0.049)),
}
#   ring of the sleeve, 0 = the armhole: ten points, 0 = armpit, 1 - 4 front, 5 = top, 6 - 9 back
SLEEVE = (
    ((0.224, 0.11, 0.222, 0.444), (0.219, 0.176, 0.222, 0.383), (0.26, 0.16, 0.289, 0.291), (0.227, 0.13, 0.261, 0.382), (0.293, 0.095, 0.221, 0.391), (0, 0.215, 0.345, 0.44), (0.264, 0.093, 0.253, 0.39), (0.437, 0.043, 0.244, 0.276), (0.328, 0.082, 0.223, 0.367), (0.209, 0.1, 0.184, 0.507)),
    ((0.179, 0.097, 0.182, 0.542), (0.183, 0.151, 0.191, 0.475), (0.192, 0.141, 0.243, 0.424), (0.141, 0.135, 0.243, 0.481), (0.14, 0.043, 0.392, 0.425), (0, 0, 0.794, 0.206), (0.196, 0.093, 0.288, 0.423), (0.27, 0.057, 0.251, 0.422), (0.2, 0.097, 0.208, 0.495), (0.136, 0.097, 0.164, 0.603)),
    ((0.126, 0.078, 0.148, 0.648), (0.118, 0.115, 0.154, 0.613), (0.098, 0.124, 0.176, 0.602), (0.068, 0.125, 0.2, 0.607), (0.034, 0.099, 0.326, 0.541), (0.058, 0, 0.552, 0.39), (0.116, 0.115, 0.231, 0.538), (0.143, 0.078, 0.206, 0.573), (0.11, 0.096, 0.168, 0.626), (0.091, 0.083, 0.141, 0.685)),
    ((0.089, 0.057, 0.119, 0.735), (0.077, 0.08, 0.121, 0.722), (0.056, 0.083, 0.126, 0.735), (0.035, 0.086, 0.138, 0.741), (0.021, 0.064, 0.179, 0.736), (0.012, 0.041, 0.249, 0.698), (0.042, 0.077, 0.152, 0.729), (0.061, 0.064, 0.138, 0.737), (0.058, 0.068, 0.121, 0.753), (0.056, 0.062, 0.115, 0.767)),
    ((0, 0, 0.04, 0.96), (0, 0, 0.04, 0.96), (0, 0, 0.04, 0.96), (0, 0, 0.04, 0.96), (0, 0, 0.04, 0.96), (0, 0, 0.04, 0.96), (0, 0, 0.04, 0.96), (0, 0, 0.04, 0.96), (0, 0, 0.04, 0.96), (0, 0, 0.04, 0.96)),
    ((0, 0, 0, 1),) * 10,
)


def shirt(r, jj):
    """Shares of row r, column jj 1 ... 9 of the shirt."""
    if jj >= 7 and r in BACK: return BACK[r][jj - 7]
    c, s, h, a = SHIRT[r][jj - 1]; i = min(jj, 10 - jj); k = PRINT[i - 1] if i <= len(PRINT) else 1.0
    return 1 - k * (1 - c), k * s, k * h, k * a


# ---------------------------------------------------------------- the shoulder in numbers (left side; the same sums as shoulder.js halfTurn and tools/career/shoulder_body.mjs raise)
REF = np.array([0.9315, 0.2329, 0.2794]); REF /= np.linalg.norm(REF)
WAY = {'side': (1, 0, 0), 'fwd': (0, 0, 1), 'scap': (0.766, 0, 0.643), 'cross': (-0.5, 0, 0.866), 'back': (0.17, 0, -0.985)}
#   lift, way, how much it counts. Hanging and running arms are what is seen most, but there the normals are nearly right by themselves; raised arms count enough
#   that the haze goes, and no more: at ten times as much instead of four the chest beside a hanging arm began to look flat
MOVES = ((8, 'side', 3), (22, 'side', 3), (38, 'side', 3), (25, 'fwd', 2), (25, 'back', 2), (50, 'back', 1.5), (60, 'side', 1.5), (60, 'fwd', 1.5), (60, 'cross', 1),
         (90, 'side', 3), (90, 'fwd', 3), (90, 'scap', 2), (125, 'side', 6), (125, 'fwd', 4), (125, 'scap', 4), (150, 'side', 6), (150, 'fwd', 4), (150, 'scap', 4))


def _turn(v, a):
    n = np.linalg.norm(v)
    if n < 1e-9: return np.eye(3)
    x, y, z = np.asarray(v, float) / n; K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]]); return np.eye(3) + math.sin(a) * K + (1 - math.cos(a)) * K @ K


def _arc(a, b):
    c = np.cross(a, b); return _turn(c, math.atan2(np.linalg.norm(c), float(a @ b)))


def _part(R, k):
    """k of a rotation."""
    a = math.acos(max(-1.0, min(1.0, (np.trace(R) - 1) / 2))); return _turn((R[2, 1] - R[1, 2], R[0, 2] - R[2, 0], R[1, 0] - R[0, 1]), a * k)


def stand(lift, way, clav, arm, fore):
    """The left arm lifted that way, the collar bone along with it -> {bone: (3x3, joint at rest, joint now)}; clav, arm, fore = joints at rest."""
    a = math.radians(lift); w = np.array(WAY[way], float); w /= np.linalg.norm(w); d0 = (fore - arm) / np.linalg.norm(fore - arm); aim = w * math.sin(a) - np.array([0, math.cos(a), 0])
    up = max(0.0, min(30.0, (lift - 30) * 0.19)); fw = 17 * math.sin(math.radians(min(90, lift))) * w[2]
    S = _turn((0, 1, 0), -math.radians(fw)) @ _turn((0, 0, 1), math.radians(up)); at = clav + S @ (arm - clav); W = _arc(d0, aim)
    D = S.T @ W; d = D @ d0; F = _arc(REF, d) @ _arc(REF, d0).T; T = F.T @ D                    # in the collar bone: the swing, then what is left of the turn
    u = min(1.0, max(0.0, (d[1] + 0.9) / 1.5)); H = _part(F, 0.75) @ _part(T, 0.5) * (1 + 0.5 * u * u * (3 - 2 * u))
    return {'LeftShoulder': (S, clav, clav), 'LeftArmHalf': (S @ H, arm, at), 'LeftArm': (W, arm, at)}


def settle(P, W, N, normals, joints, most=30.0, rounds=400):
    """Normals at rest that stay right when the arm moves. A normal turns with the shares of its point, the cloth between two points does not: with both arms up the
    front of the shoulder looked at the sky, took the light from above and stood there like white haze on a dark shirt. P (n, 3) left side, W = weights, N = normals at
    rest, normals(P) = the true ones of a posed mesh. The answer leans the resting normal by `most` degrees at the outside; points that follow the chest alone keep theirs."""
    move = [i for i, w in enumerate(W) if any(k in w for k in ('LeftShoulder', 'LeftArmHalf', 'LeftArm')) and P[i][0] > 0 and np.linalg.norm(N[i]) > 0.5]
    A, T, Q = [], [], []
    for lift, way, much in MOVES:
        B = stand(lift, way, *joints); M = np.tile(np.eye(3), (len(P), 1, 1)); p = P.copy()
        for i, w in enumerate(W):
            for side in ('Left', 'Right'):
                f = np.array([1.0 if side == 'Left' else -1.0, 1, 1]); q = P[i] * f; k = 0.0; o = np.zeros(3); m = np.zeros((3, 3))
                for b, (R, j0, j1) in B.items():
                    v = w.get(side + b[4:], 0.0)
                    if v: k += v; o += v * (j1 + R @ (q - j0)); m += v * R
                if k: p[i] = (o + (1 - k) * q) * f; M[i] = m + (1 - k) * np.eye(3)
        A.append(M[move]); T.append(normals(p)[move]); Q.append(much)
    A = np.array(A); T = np.array(T); Q = np.array(Q)[:, None, None]; n0 = N[move]; n = n0.copy(); c = math.cos(math.radians(most)); s = math.sin(math.radians(most))
    for _ in range(rounds):
        v = np.einsum('pvij,vj->pvi', A, n); l = np.linalg.norm(v, axis=2)[:, :, None] + 1e-9; v /= l
        n = n + 0.5 * (np.einsum('pvij,pvi->pvj', A, (T - (T * v).sum(2)[:, :, None] * v) / l * Q)).sum(0) / Q.sum(); n /= np.linalg.norm(n, axis=1)[:, None]
        k = (n * n0).sum(1); far = k < c; g = n - k[:, None] * n0; g /= np.linalg.norm(g, axis=1)[:, None] + 1e-9; n[far] = (n0 * c + g * s)[far]
    return dict(zip(move, n))
