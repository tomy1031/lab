# ocean.py — what all models of the coral course share: the house builder of the Battambang course (lib.py) plus soft shapes from
# sculpt.py, meshes that follow a formula, and light far versions. Axes as in the game: +y up, +z front, metres, feet on y = 0.
# In models for the reef material (js/courses/coral/reef.js) the `metal` channel says how much a vertex moves (sway, lid, tail …).
import os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '..', 'battambang'), os.path.join(HERE, '..', '..')]
import sculpt as sc
import lib
from lib import Builder, write_glb, rgb, mixc, hash01

# cells of assets/courses/coral/skin.webp (textures.py)
lib.SURF.update(flat=0, polyps=1, brain=2, stars=3, pores=4, ribs=5, crust=6, marble=7, hide=8, scales=9, grain=10, patina=11)
TAU = np.pi * 2
cl = lambda x: np.clip(x, 0, 1)
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(cl((x - a) / (b - a)))


def nz(P, f, s=0): return sc.noise(np.asarray(P, np.float32) * 1.0, f, s) if len(P) else np.zeros(0)     # −1 … 1, f waves per metre
def ramp(t, *cols):
    """t 0…1 (n,) through colours"""
    t = cl(np.asarray(t, float)) * (len(cols) - 1); i = np.minimum(t.astype(int), len(cols) - 2); C = np.array([rgb(c) for c in cols]); f = (t - i)[:, None]
    return C[i] * (1 - f) + C[i + 1] * f


class Sea(Builder):
    def soft(self, sdf, h, tris, col, surf='flat', relax=2, keep=None, **k):
        """a soft shape: SDF → about `tris` triangles"""
        V, F = sc.mesh_sdf(sdf, h, tris, relax, keep); return self.raw(V, sc.norm(sc.grad(sdf, V, h * 0.5)), F, col, surf, **k)

    def sheet(self, fn, nu, nv, col, surf='flat', toward=None, both=False, **k):
        """a surface p = fn(u, v), u and v 0…1; toward: which way its outside looks on the whole; both: seen from both sides"""
        u, v = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1)); u, v = u.ravel(), v.ravel(); e = 1e-3
        c = lambda x: np.clip(x, 0, 1); P = fn(u, v); du = fn(c(u + e), v) - fn(c(u - e), v); dv = fn(u, c(v + e)) - fn(u, c(v - e)); N = np.cross(du, dv); l = np.linalg.norm(N, axis=1, keepdims=True); N = N / np.maximum(l, 1e-12)
        if toward is not None and (N @ np.asarray(toward, float)).mean() < 0: N = -N
        i = (np.arange(nv)[:, None] * (nu + 1) + np.arange(nu)).ravel(); w = nu + 1; F = np.concatenate([np.stack([i, i + 1, i + w + 1], 1), np.stack([i, i + w + 1, i + w], 1)])
        C = (lambda V, Q: col(u, v)) if callable(col) and col.__code__.co_varnames[0] == 'u' else col   # colour by (u, v) or by (P, N)
        if np.ndim(k.get('metal', 0)): raise ValueError
        self.raw(P, N, F, C, surf, **k)
        if both: self.raw(P - N * 0.004, -N, F[:, ::-1], C, surf, **k)
        return self

    def move(self, weight):
        """weight(V in the parent's space) → 0…1 for everything added so far in this builder"""
        for V, S in zip(self.V, self.S): S[:, 2] = cl(weight(V))
        return self


def far(b, tris):
    """a light version of a finished builder: fewer triangles, colours from the nearest point"""
    import fast_simplification as fs
    from scipy.spatial import cKDTree
    V, N, C, S, F = b.out; q, inv = np.unique(np.round(V, 4), axis=0, return_inverse=True); G = inv.ravel()[F]; G = G[(G[:, 0] != G[:, 1]) & (G[:, 1] != G[:, 2]) & (G[:, 0] != G[:, 2])]
    v, f = fs.simplify(q.astype(np.float32), G.astype(np.int32), target_count=int(tris), agg=6); used, f2 = np.unique(f, return_inverse=True); v = v[used]; f2 = f2.reshape(-1, 3)
    _, i = cKDTree(V).query(v, k=4); w = N[i].sum(1); w /= np.maximum(np.linalg.norm(w, axis=1, keepdims=True), 1e-6); o = Sea(1)
    o.out = (v.astype(np.float32), w.astype(np.float32), C[i].mean(1).round().astype(np.uint8), S[i[:, 0]], f2.astype(np.uint32)); return o


def save(path, models, fars=None):
    """models: {name: finished}; fars: {name: triangles} adds name_far"""
    out = {}
    for n, b in models.items():
        out[n] = b
        if fars and n in fars: out[n + '_far'] = far(b, fars[n])
    write_glb(path, out)


def book(argv):
    """@model(name, far triangles, …finish) for the scripts: python x.py out.glb [names, comma]"""
    M, FAR, only = {}, {}, set(argv[2].split(',')) if len(argv) > 2 else None
    def model(name, far_tris=0, ao=0.6, reach=2.0, ground=True, **k):
        def dec(fn):
            if only and name not in only: return fn
            b = Sea(0); fn(b); M[name] = b.finish(ao=ao, reach=reach, ground=ground, **k)
            if far_tris: FAR[name] = far_tris
            return fn
        return dec
    return model, lambda: save(argv[1], M, FAR)


def scallop(b, w, h, col, surf='marble', ribs=9, thick=0.16, dome=0.18, span=2.5, seg=3, **k):
    """a fan shell standing on its hinge at the origin, its face to +z"""
    def f(u, v, back=0.0):
        a = (u - 0.5) * span; r = v * (1 - 0.10 * (a / (span / 2)) ** 2) * (1 + 0.045 * np.cos(u * TAU * ribs) * v); x = np.sin(a) * r * w / (2 * np.sin(min(span / 2, 1.57))); y = np.cos(a) * r * h
        return np.stack([x, y - np.cos(span / 2) * 0, dome * w * np.sin(np.pi * cl(v)) ** 0.8 * 0.5 + 0.055 * w / ribs * 3 * np.cos(u * TAU * ribs) * v - back], 1)
    b.sheet(lambda u, v: f(u, v), ribs * seg, 5, col, surf, toward=(0, 0, 1), **k); b.sheet(lambda u, v: f(u, v, thick), ribs * seg, 4, col, surf, toward=(0, 0, -1), **k)
    b.sheet(lambda u, v: np.where(v[:, None] < 0.5, f(u, np.ones_like(u)), f(u, np.ones_like(u), thick)), ribs * seg, 1, col, surf, toward=(0, 1, 0), **k)
    return b


def wave(b, x, y, z, s, col, surf='marble', flip=1, ry=0.0, **k):
    """one breaker of the running wave pattern, s wide, lying on a wall that looks to +z"""
    t = np.linspace(0, 1, 11); a = 3.6 * np.pi * 0.62 * t; r = 0.40 * (1 - 0.80 * t); P = np.stack([flip * (0.12 - np.cos(a) * r) * s, (0.42 + np.sin(a) * r) * s, 0 * t], 1); P = np.concatenate([[[flip * -0.55 * s, 0.0, 0], [flip * -0.38 * s, 0.16 * s, 0]], P])
    with b.at((x, y, z), ry=ry): b.tube(P, np.linspace(0.085, 0.045, len(P)) * s, col, seg=4, surf=surf, **k)
    return b
