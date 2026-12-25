#!/usr/bin/env python3
# cave.py — the asteroid with the crystal cave: a cratered rock some 130 m long, a hall along the road (its line from line.json) with a flat
# floor just under the road, a window in the roof through which the sun falls in. Where the crystals stand is chosen here, because the rock
# round them carries their light: js/courses/galaxy/crystals.js = [x, y, z, direction x, y, z, size, colour] (written by this script)
from common import *
import json
from scipy.spatial import cKDTree
L = json.load(open(os.environ.get('LINE', '/tmp/claude-0/s/008863198220/scratchpad/tmp/galaxy/line.json'))); P = np.array(L['P'], np.float32); T = np.array(L['T'], np.float32); R = np.array(L['R'], np.float32); N = len(P)
K0, K1 = int(.462 * N), int(.552 * N); mid = (K0 + K1) // 2; ks = np.arange(K0 - 26, K1 + 27); tree = cKDTree(P[ks][:, [0, 2]]); C = P[mid] + R[mid] * -4 + np.array([0, 2, 0]); SUNV = np.array([-.66, .46, .34]); SUNV /= np.linalg.norm(SUNV)
print('cave from', round(K0 / N, 3), 'to', round(K1 / N, 3), 'middle', P[mid].round(1).tolist())
ax = P[K1] - P[K0]; ax[1] = 0; HL = np.linalg.norm(ax) / 2; ax /= np.linalg.norm(ax); sx = np.array([ax[2], 0, -ax[0]], np.float32); M0 = (P[K0] + P[K1]) / 2; M0[1] = P[mid][1] + 1
rng = np.random.default_rng(12); D = rng.normal(size=(34, 3)); D /= np.linalg.norm(D, axis=1, keepdims=True); CR = .13 + .42 * rng.random(34) ** 2.4


def local(Q): return np.stack([(Q - M0) @ sx, Q[:, 1] - M0[1], (Q - M0) @ ax], 1)
def road(Q):
    _, i = tree.query(Q[:, [0, 2]], workers=-1); k = ks[i]; d = Q - P[k]; r = R[k] * np.array([1, 0, 1]); r = r / np.linalg.norm(r, axis=1, keepdims=True); return (d * r).sum(1), d[:, 1] - 0.0, k
ST = np.array([46, 37, HL + 9])
def craters(Q):
    q = local(Q) / ST; u = q / np.maximum(np.linalg.norm(q, axis=1, keepdims=True), 1e-6); z = np.zeros(len(Q)); pit = np.zeros(len(Q)); rim = np.zeros(len(Q))
    for d, r in zip(D, CR):
        x = np.arccos(np.clip(u @ d, -1, 1)) / r; z += np.where(x < 1, (x ** 2 - 1) * r * 17, 0) + np.exp(-((x - 1.05) / .16) ** 2) * r * 6.5; pit = np.maximum(pit, np.clip(1.1 - x, 0, 1)); rim = np.maximum(rim, np.exp(-((x - 1.03) / .13) ** 2) * min(1, r * 4))
    return z, pit, rim
def hall(Q):
    """< 0 inside the hall"""
    d, h, k = road(Q); w = 19.5 + 3.5 * np.sin(k * .16 + np.sign(d)); q = Q.astype(np.float32); r = np.hypot(d / w, (h - 2.5) / 15.5); return ((r - 1) * 15 + (sc.fbm(q, .13, 3, 2) - .5) * 7.0 + (np.abs(sc.fbm(q, .30, 2, 8) - .5)) * -3.0)
win = P[mid] + np.array([0, 8, 0])
def f(Q):
    q = local(Q); n = np.linalg.norm(q / ST, axis=1); out = (n - 1) * 36 + (sc.fbm(Q.astype(np.float32), .045, 4, 1) - .5) * -22 + (np.abs(sc.fbm(Q.astype(np.float32), .11, 3, 6) - .5)) * 6 - craters(Q)[0]
    inn = hall(Q); t = np.clip((Q - win) @ SUNV, 0, 90); hole = np.linalg.norm(Q - win - t[:, None] * SUNV, axis=1) - 8.5 + (sc.fbm(Q.astype(np.float32), .2, 2, 3) - .5) * 5
    inn = np.minimum(inn, hole); s = np.maximum(out, -inn); d, h, k = road(Q); fl = h + .75 + (sc.fbm(Q.astype(np.float32), .35, 2, 5) - .5) * .5 * np.clip((np.abs(d) - 13.5) / 4, 0, 1) - np.clip(np.abs(d) - 15, 0, 9) * .16
    far = np.hypot(Q[:, 0] - P[k][:, 0], Q[:, 2] - P[k][:, 2]) - 27; along = np.abs(q[:, 2]) - HL + 2; slab = np.maximum(fl, np.maximum(np.maximum(-h - 9, far), along)); return np.minimum(s, slab)                     # the floor
A = sc.S(f, M0 - 86, M0 + 86); V, F = sc.mesh_sdf(A, 1.2, 21000); VN = sc._vnorm(V, F); print('rock', len(V), len(F), 'box', V.min(0).round(), V.max(0).round())

d, h, k = road(V); hi = hall(V); inner = (np.abs(hi) < 2.0) | ((h < .2) & (np.abs(d) < 26) & (h > -3)); lz = np.abs(local(V)[:, 2])
# crystals: on the walls and the roof of the hall, clear of the road; some outside on the rock
cr = []
def hue(p):
    """the hall goes from ice through violet to coral"""
    t = ((p - M0) @ ax + HL) / (2 * HL) * 2.6 - .3 + rng.normal() * .28; return int(np.clip(round(float(t)), 0, 2)) if rng.random() < .88 else int(rng.integers(3))
def take(mask, gap, size, limit, clear=True):
    n0 = len(cr); I = np.flatnonzero(mask); rng.shuffle(I)
    for i in I:
        if len(cr) - n0 >= limit: break
        p, n = V[i], VN[i]; s = size[0] + (size[1] - size[0]) * rng.random() ** 1.6
        if any(np.linalg.norm(p - np.array(c[:3])) < gap * (.5 + .5 * (s + c[6]) / size[1] / 2 + .3) for c in cr): continue
        if clear:
            tip = p + n * s * 1.25; dd, hh, _ = road(tip[None]); 
            if abs(dd[0]) - s * .55 < 14.6 and hh[0] < 10.5: continue
        cr.append([*[round(float(x), 1) for x in p], *[round(float(x), 2) for x in n], round(float(s), 1), hue(p)])
deep = lz < HL - 3
take(inner & deep & (h > -1) & (h < 6) & (np.abs(d) > 15.5) & (np.abs(VN[:, 1]) < .9), 5.4, (2.4, 6.4), 44); take(inner & deep & (h > 9) & (VN[:, 1] < -.2), 8.5, (2.6, 5.6), 24); take((~inner) & (hi > 9) & (V[:, 1] > -8), 17, (2.4, 6.0), 26, False)
print('crystals', len(cr)); CC = np.array(cr); HUE = [rgb('#2fc4ff'), rgb('#8a4dff'), rgb('#ff5f86')]
open(os.path.join(ROOT, 'js/courses/galaxy/crystals.js'), 'w').write('// written by tools/blender/courses/galaxy/cave.py: [x, y, z, direction x, y, z, size, colour (0 ice, 1 violet, 2 coral)]\nexport const CRYSTALS = [\n' + '\n'.join('  ' + ', '.join(json.dumps(c, separators=(',', ' ')) for c in cr[i:i + 6]) + ',' for i in range(0, len(cr), 6)) + '\n];\nexport const CAVE = ' + json.dumps(dict(k0=round(K0 / N, 4), k1=round(K1 / N, 4), mid=[round(float(x), 1) for x in P[mid]], win=[round(float(x), 1) for x in win])) + ';\n')


def paint(V, VN):
    d, h, k = road(V); hi = hall(V); _, pit, rim = craters(V); q = V.astype(np.float32); m = sc.fbm(q, .07, 4, 9)[:, None]; m2 = sc.fbm(q, .25, 3, 4)[:, None]; ins = np.clip(1 - (hi - 1.0) / 2.5, 0, 1)[:, None]; ins = np.maximum(ins, ((h < .3) & (np.abs(d) < 26) & (h > -2.5))[:, None] * 1.0) * (np.abs(local(V)[:, 2]) < HL + 7)[:, None]
    out = (rgb('#8a80c8') * (1 - m) + rgb('#d9cbea') * m) * (1 - .35 * pit[:, None]) * (1 + .3 * rim[:, None]) * (.85 + .3 * m2); inn = (rgb('#2b2360') * (1 - m2) + rgb('#5a4a9c') * m2); c = out * (1 - ins) + inn * ins; seam = np.exp(-(np.abs(sc.fbm(q, .06, 3, 14) - .5) / .010) ** 2)[:, None] * .6; c = c * (1 - seam) + rgb('#ffcf7a') * seam
    g = np.zeros(len(V)); G = np.zeros((len(V), 3))
    for x in CC:
        t = x[:3] + x[3:6] * x[6] * .55; dv = t - V; r = np.linalg.norm(dv, axis=1); l = np.clip((dv * VN).sum(1) / np.maximum(r, .01) * .75 + .35, 0, 1) * (x[6] ** 1.5) / (r * r * .16 + 3.5); g += l; G += l[:, None] * HUE[int(x[7])]
    gl = np.clip(g * .13, 0, .34) * (.25 + .75 * ins[:, 0]); G /= np.maximum(g, 1e-4)[:, None]; w = (np.clip(gl / .30, 0, 1) ** .8)[:, None]; return np.clip(c * (1 - w * .85) + G * (.30 + .75 * m2) * w * .85, 0, 1), gl
def rock(b, tris):
    v, fc = (V, F) if tris is None else sc.mesh_sdf(A, 2.6, tris); n = sc._vnorm(v, fc); c, gl = paint(v, n)
    b.raw(v, n, fc, c, 'rock', gloss=.18); b.S[-1][:, 3] = 1 - gl
out = {}
for name, t in (('asteroid', None), ('asteroid_far', 2600)): b = Builder(0); rock(b, t); out[name] = b.finish(ao=.62, reach=11, ground=False)
main('cave', out)
