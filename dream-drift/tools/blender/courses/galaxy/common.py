# common.py — what the model scripts of 星海 share: the builder of tools/blender/courses/battambang/lib.py (vertex colour with baked shade, a
# surface of the kit, gloss, metal, glow; +x right, +y up, +z front, metres), shapes from formulas (sculpt.py), and running from the command line.
#   . blend/bin/activate && python tools/blender/courses/galaxy/<name>.py [raw folder]   → raw/<name>.glb → packed into assets/courses/galaxy/<name>.glb
import sys, os, subprocess, math
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..', '..'))
import bpy  # brings mathutils
sys.path[:0] = [os.path.join(HERE, '..', 'battambang'), os.path.join(HERE, '..', '..')]
import sculpt as sc
from lib import Builder as _B, write_glb, rgb, mixc, hash01, mat


class Builder(_B):
    def finish(self, ao=.8, reach=5.0, rays=28, ground=False, **k):
        """as in lib.py, but the rays start clear of coarse round bars (ours are large and have few sides)"""
        super().finish(ao=0, ground=False, **k); V, N, C, S, F = self.out; ao = ao * (1 if self.near else .55)
        if ao <= .02: return self
        from mathutils.bvhtree import BVHTree
        from mathutils import Vector
        tree = BVHTree.FromPolygons([tuple(v) for v in V.tolist()], F.tolist(), all_triangles=True); e = np.zeros(len(V)); fc = V[F].mean(1); cen = np.zeros(V.shape); cnt = np.zeros(len(V))
        for i in range(3): np.add.at(cen, F[:, i], fc); np.add.at(cnt, F[:, i], 1)
        d = cen / np.maximum(cnt, 1)[:, None] - V; l = np.linalg.norm(d, axis=1, keepdims=True); d = d / np.maximum(l, 1e-6) * np.minimum(l * .3, .012 * reach); O = V + d + N * (np.maximum(0, -(d * N).sum(1, keepdims=True)) * 1.6 + .004 * reach)
        q = np.arange(rays) + .5; ph = np.pi * (1 + 5 ** .5) * q; r = np.sqrt(q / rays); D = np.stack([r * np.cos(ph), r * np.sin(ph), np.sqrt(1 - q / rays)], 1); up = np.where(np.abs(N[:, 1:2]) < .9, np.array([[0, 1., 0]]), np.array([[1., 0, 0]])); T = np.cross(up, N); T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9); B = np.cross(N, T); occ = np.zeros(len(V))
        for i in range(len(V)):
            for w in T[i] * D[:, :1] + B[i] * D[:, 1:2] + N[i] * D[:, 2:3]:
                t = tree.ray_cast(Vector(O[i]), Vector(w), reach)[3]
                if t is not None: occ[i] += 1 - (t / reach) ** 1.5
        f = np.clip(1 - ao * occ / rays, .15, 1)[:, None]; g = 1 - S[:, 3:4] / 255.; f = f * (1 - np.clip(g * 3, 0, 1)) + np.clip(g * 3, 0, 1)          # what glows is not darkened
        self.out = (V, N, np.clip(np.round(C * f * (1 + (1 - f) * np.array([[.06, .0, .02]]))), 0, 255).astype(np.uint8), S, F); return self


HULL, HULL2, NAVY, INK, GOLD, CORAL, ICE, VIOLET, ULTRA, DARK = '#eef0ff', '#c3caee', '#2b3478', '#161a44', '#ffc65c', '#ff7f6a', '#8fefff', '#8a6cff', '#3a55e0', '#0f1236'
P_HULL, P_PAINT, P_METAL, P_GLASS = dict(surf='smooth', gloss=.62), dict(surf='smooth', gloss=.7), dict(surf='sheet', gloss=.5, metal=.45), dict(surf='smooth', gloss=.95, metal=.2)
glow = lambda k=1.0: dict(surf='smooth', gloss=.3, glow=k)


def blob(b, sdf, h, tris, col, **k):
    """a shape from a formula into the builder: fewer triangles in the far version"""
    n = 1 if b.near else k.pop('far', .2); k.pop('far', None)
    V, F = sc.mesh_sdf(sdf, h if b.near else h * 1.7, max(40, int(tris * n))); return b.raw(V, sc._vnorm(V, F), F, col, **k)


def two(fn, step=1.4, levels=(0, 1), **fin):
    """{name: near, name_far: far} from fn(builder)"""
    out = {}
    for l in levels:
        b = Builder(l, step); fn(b); out[fn.__name__ + ('' if l == 0 else '_far')] = b.finish(**{'ground': False, 'ao': .8, 'reach': 5, **fin})
    return out


def main(name, models):
    raw = sys.argv[1] if len(sys.argv) > 1 else '/tmp'; os.makedirs(raw, exist_ok=True); p = os.path.join(raw, f'galaxy_{name}.glb'); write_glb(p, models)
    subprocess.run(['node', os.path.join(HERE, '..', 'battambang', 'pack.mjs'), p, os.path.join(ROOT, 'assets/courses/galaxy', name + '.glb')], check=True)


def skin(b, prof, x0, x1, col, flip=False, nx=1, crease=.6, **k):
    """a strip pushed along x: prof = [(z, y) …]; its outside is to the left when you walk along prof (flip: to the right)"""
    p = np.array(prof, float); d = np.diff(p, axis=0); d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-9); fn = np.stack([-d[:, 1], d[:, 0]], 1) * (-1 if flip else 1); xs = np.linspace(x0, x1, nx + 1 if b.near else 2)
    for i in range(len(d)):
        n0 = n1 = fn[i]
        if i > 0 and fn[i] @ fn[i - 1] > crease: n0 = fn[i] + fn[i - 1]
        if i + 1 < len(d) and fn[i] @ fn[i + 1] > crease: n1 = fn[i] + fn[i + 1]
        n0, n1 = n0 / np.linalg.norm(n0), n1 / np.linalg.norm(n1); V, N, F = [], [], []
        for x in xs: V += [(x, p[i][1], p[i][0]), (x, p[i + 1][1], p[i + 1][0])]; N += [(0, n0[1], n0[0]), (0, n1[1], n1[0])]
        for j in range(len(xs) - 1): o = j * 2; F += [[o, o + 1, o + 3], [o, o + 3, o + 2]]
        b.raw(V, N, F, col, **k)
    return b


class Hull:
    """a ship's body along z: tables [(z, half width, height above, depth below, middle y)], e: 2 = ellipse, larger = boxier"""
    def __init__(self, table, e=2.4, seg=28): self.t = np.array(table, float); self.e, self.seg = e, seg

    def pt(self, z, a):
        t = self.t; w, u, d, m = (np.interp(z, t[:, 0], t[:, i]) for i in (1, 2, 3, 4)); c, s = np.cos(a), np.sin(a); k = 2 / self.e
        return np.stack([np.sign(c) * np.abs(c) ** k * w, m + np.where(s > 0, np.abs(s) ** k * u, -np.abs(s) ** k * d), z * np.ones_like(c * w)], -1)

    def draw(self, b, col, nz=26, **k):
        from scipy.interpolate import PchipInterpolator as Pc
        t = self.t; z0, z1 = t[0, 0], t[-1, 0]; f = [Pc(t[:, 0], t[:, i]) for i in (1, 2, 3, 4)]; g = np.linspace(-1, 1, nz + 1 if b.near else 11); zz = np.unique(np.concatenate([(z0 + z1) / 2 + (z1 - z0) / 2 * np.sin(g * np.pi / 2)])); self.t = np.stack([zz, *[q(zz) for q in f]], 1)
        n = self.seg if b.near else 10; a = np.linspace(0, 2 * np.pi, n + 1); V = np.stack([self.pt(z, a) for z in zz]); du = np.gradient(V, axis=1); du[:, 0] = du[:, -1] = V[:, 1] - V[:, -2]; dv = np.gradient(V, axis=0); N = np.cross(du, dv); N /= np.maximum(np.linalg.norm(N, axis=2, keepdims=True), 1e-9)
        c = V - V.mean(1, keepdims=True); N[(N * c).sum(2) < 0] *= -1; F = []
        for i in range(len(zz) - 1):
            for j in range(n): o = i * (n + 1) + j; F += [[o, o + 1, o + n + 2], [o, o + n + 2, o + n + 1]]
        b.raw(V, N, F, col, **k)
        for i, s in ((0, -1), (-1, 1)):
            if self.t[i, 1] > .02: b.poly(V[i][:-1] if s > 0 else V[i][:-1][::-1], col if not callable(col) else NAVY, 'smooth', gloss=.4)
        return self

    def frame(self, z, a):
        p = self.pt(z, np.array(a)); u = self.pt(z, np.array(a + .02)) - p; v = self.pt(z + .05, np.array(a)) - p; u /= np.linalg.norm(u); v /= np.linalg.norm(v); n = np.cross(u, v); n /= np.linalg.norm(n); o = p - np.array([0, np.interp(z, self.t[:, 0], self.t[:, 4]), z])
        return p, u, v, (n if n @ o > 0 else -n)

    def patch(self, b, z, a, w, h, col, out=.05, r=.3, **k):
        """a rounded pane on the skin (windows, doors): w along the ship, h around it"""
        p, u, v, n = self.frame(z, a); q = []
        for cx, cy in ((1, -1), (1, 1), (-1, 1), (-1, -1)):
            q += [v * cx * w / 2 * (1 - r * (cy == s)) + u * cy * h / 2 * (1 - r * (cy != s)) for s in ((-1, 1) if cx * cy < 0 else (1, -1))] if b.near else [v * cx * w / 2 + u * cy * h / 2]
        P = np.array([p + n * out + x for x in q]); m = P.mean(0); g = np.cross(P[1] - P[0], P[2] - P[0]) @ n; P = P if g > 0 else P[::-1]; P = np.array(sorted(P.tolist(), key=lambda x: math.atan2((np.array(x) - m) @ u, (np.array(x) - m) @ v))); P = P if np.cross(P[0] - m, P[1] - m) @ n > 0 else P[::-1]
        b.raw(P, np.tile(n, (len(P), 1)), [[0, i, i + 1] for i in range(1, len(P) - 1)], col, **k)


def star(b, r, c, z=.2, col=GOLD, **k):
    """a thick five-pointed star facing +z"""
    a = np.arange(10) * np.pi / 5 + np.pi / 2; q = [(np.cos(t) * r * (1 if i % 2 == 0 else .52), np.sin(t) * r * (1 if i % 2 == 0 else .52)) for i, t in enumerate(a)]; k = {**dict(surf='smooth', gloss=.7, metal=.3), **k}
    with b.at(c):
        for i in range(10):
            p, s = q[i], q[(i + 1) % 10]
            b.poly([(0, 0, z), (*p, 0), (*s, 0)], col, **k); b.poly([(0, 0, -z), (*s, 0), (*p, 0)], col, **k)
    return b
