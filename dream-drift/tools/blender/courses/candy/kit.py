# kit.py — how every model of the candy course is made: the builder of battambang/lib.py with our own surfaces (sweets.webp), jelly in
# place of metal, soft shapes from sculpt.py, piped cream, and a part number per vertex for things that move.
import os, sys, struct, json
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '..', 'battambang'), os.path.join(HERE, '..', '..')]
import sculpt as sc
import lib
from lib import rgb, mixc, hash01, mat
lib.SURF.clear(); lib.SURF.update({n: i for i, n in enumerate(['smooth', 'sponge', 'biscuit', 'waffle', 'icing', 'piping', 'choc', 'sugar', 'cookie', 'shingle', 'weave', 'blocks'])})
lib.SURF.update(plaster=0, tiles=9, wood=2, concrete=2, bark=2, cloth=10)      # names lib.py uses by itself

CREAM, IVORY, ROSE, MINT, CARAMEL, SKY = '#fff2df', '#ffe6c4', '#f3a0ae', '#a9dcc0', '#c9803a', '#8fcbe6'
CHOC, COCOA, HONEY, BERRY, BISCUIT, WAFER, GOLD, LEMON, LILAC = '#5a2e1b', '#7c4a2e', '#e9b368', '#d23a55', '#d99a55', '#e2ab66', '#f2b23c', '#ffd76a', '#c9b2e8'
TAU = 2 * np.pi


class B(lib.Builder):
    def raw(self, V, N, F, c, surf='smooth', gloss=0.0, metal=0.0, glow=0.0, jelly=0.0):
        super().raw(V, N, F, c, surf, gloss, .5 + metal * .5 if metal else jelly * .5, glow); return self

    def surface(self, fn, nu, nv, c, wrap=True, **k):
        """a surface given by fn(u, v) → (n, 3), u and v 0…1; u runs round (wrap), v upwards"""
        nu, nv = (nu, nv) if self.near else (max(5, nu // 3), max(2, nv // 3)); u, v = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1)); u, v = u.ravel(), v.ravel()
        P, e = fn(u, v), 1e-3; N = np.cross(fn(u + e, v) - fn(u - e, v), fn(u, np.clip(v + e, 0, 1)) - fn(u, np.clip(v - e, 0, 1))); l = np.linalg.norm(N, axis=1, keepdims=True); N = N / np.maximum(l, 1e-12)
        bad = l[:, 0] < 1e-10; N[bad] = (0, 1, 0); i = (np.arange(nv)[:, None] * (nu + 1) + np.arange(nu)).ravel(); w = nu + 1
        return self.raw(P, N, np.concatenate([np.stack([i, i + 1, i + w + 1], 1), np.stack([i, i + w + 1, i + w], 1)]), (lambda V, M: c(V, M, u, v)) if callable(c) and c.__code__.co_argcount == 4 else c, **k)

    def blob(self, s, t, c, h=.03, far=.22, **k):
        """a shape from sculpt.py with about t triangles"""
        V, F = sc.mesh_sdf(s, h if self.near else h * 1.7, max(24, int(t * (1 if self.near else far)))); return self.raw(V, sc._vnorm(V, F), F, c, **{'surf': 'smooth', **k})

    def cream(self, pts, r, c=CREAM, twist=9.0, ribs=6, seg=None, taper=True, **k):
        """piped cream: a ribbed rope along pts that twists; taper: ends in a point"""
        P = sc.spline(np.array(pts, float), len(pts) * (5 if self.near else 2)); n = len(P); T = np.gradient(P, axis=0); T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9); up = np.array([0, 1., 0]); up = np.array([1., 0, 0]) if abs(T[0] @ up) > .9 else up
        A, Q = [], []
        for t in T: s = np.cross(up, t); s /= max(np.linalg.norm(s), 1e-9); up = np.cross(t, s); A.append(s); Q.append(up)
        A, Q = np.array(A), np.array(Q); R = np.interp(np.linspace(0, 1, n), np.linspace(0, 1, np.size(r)), np.atleast_1d(r)); R = R * (np.clip((1 - np.linspace(0, 1, n)) * 4, .02, 1) ** .6 if taper else 1); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
        def fn(u, v):
            f = np.clip(v, 0, 1) * (n - 1); i = np.minimum(f.astype(int), n - 2); f = (f - i)[:, None]; g = lambda a: a[i] * (1 - f) + a[i + 1] * f; a = u * TAU; rr = g(R[:, None]) * (1 + .20 * np.cos(ribs * a + twist * g(L[:, None])[:, 0]))[:, None]
            return g(P) + (g(A) * np.cos(a)[:, None] + g(Q) * np.sin(a)[:, None]) * rr
        return self.surface(fn, seg or ribs * 3, n - 1, c, **{'gloss': .15, 'jelly': .15, **k})

    def kiss(self, x, y, z, r, h=None, c=CREAM, ribs=7, turns=.45, seg=None, nv=6, **k):
        """a rosette of piped cream, h high"""
        h = h or r * 1.5
        def fn(u, v): a = u * TAU; q = (1 - v ** 1.35) * (1 + .13 * np.sin(np.minimum(v * 3.0, 1) * np.pi)); w = r * q * (1 + .15 * np.cos(ribs * (a + turns * TAU * v)) * (1 - v * .6)); return np.stack([x + np.cos(-a) * w, y + v * h, z + np.sin(-a) * w], 1)
        return self.surface(fn, seg or ribs * 2, nv, c, **{'gloss': .15, 'jelly': .15, **k})

    def rows(self, x0, x1, y, z, r, gap=None, c=CREAM, **k):
        """rosettes side by side along x"""
        n = max(1, int(round(abs(x1 - x0) / (gap or r * 1.7)))); 
        for i in range(n): self.kiss(x0 + (i + .5) * (x1 - x0) / n, y, z, r, c=c, **k)
        return self

    def drips(self, pts, y, c=CREAM, r=.16, lo=.3, hi=1.1, seed=1., gap=.42, out=(0, 0, 1), **k):
        """icing that has run down from an edge pts[0] → pts[1] at height y"""
        a, b = np.array(pts[0], float), np.array(pts[1], float); L = np.linalg.norm(b - a); n = max(1, int(L / gap)) if self.near else max(1, int(L / gap / 2)); o = np.array(out, float)
        for i in range(n):
            t = (i + .5 + .3 * (hash01(i, seed) - .5)) / n; p = a + (b - a) * t; l = lo + (hi - lo) * hash01(i * 1.7, seed + 3) ** 2; w = r * (1.1 if self.near else 2.1) * (.8 + .5 * hash01(i, seed + 7))
            self.tube([(p[0], y + .06, p[2]), (p[0] + o[0] * .02, y - l * .6, p[2] + o[2] * .02), (p[0] + o[0] * .03, y - l, p[2] + o[2] * .03), (p[0] + o[0] * .02, y - l - w * .7, p[2] + o[2] * .02)], [w, w * .82, w * 1.0, w * .2], c, 6 if self.near else 4, **{'gloss': .4, 'jelly': .1, **k})
        return self

    def part(self, n):
        """everything added from here on belongs to moving part n"""
        self.parts = getattr(self, 'parts', []); self.parts.append((len(self.V), n)); return self

    def finish(self, fine=2.4, **k):
        """fine: no edge of a near model longer than this (m), so that shade in a corner stays in the corner"""
        if self.near and fine: self.V, self.N, self.C, self.S, self.F = [[a] for a in split(*(np.concatenate(q) for q in (self.V, self.N, self.C, self.S, self.F)), fine, self)]
        V, N, C, S = (np.concatenate(q) for q in (self.V, self.N, self.C, self.S)); pid = getattr(self, 'vp', None)
        if pid is None and hasattr(self, 'parts'): pid = np.zeros(len(V), int); at = np.cumsum([0] + [len(v) for v in self.V]); [pid.__setitem__(slice(at[i], None), n) for i, n in self.parts]
        super().finish(**k); from scipy.spatial import cKDTree; V1, N1, C1, S1, F1 = self.out; i = cKDTree(np.concatenate([V, N * .05], 1)).query(np.concatenate([V1, N1 * .05], 1))[1]
        lit = S1[:, 3] < 180; C1[lit] = np.clip(np.round(C[i[lit]] * 255), 0, 255)                                                  # what shines has no shade on it
        if pid is not None: self.pid = pid[i]
        return self


def split(V, N, C, S, F, L, b):
    """halve edges longer than L until none is left; neighbours stay joined because the edge alone decides"""
    pid = None
    if hasattr(b, 'parts'): pid = np.zeros(len(V), int); at = np.cumsum([0] + [len(v) for v in b.V]); [pid.__setitem__(slice(at[i], None), n) for i, n in b.parts]
    for _ in range(5):
        E = np.stack([F, F[:, [1, 2, 0]]], 2); l = np.linalg.norm(V[E[..., 0]] - V[E[..., 1]], axis=2); cut = l > L
        if not cut.any(): break
        q = np.sort(E, 2)[cut]; U, inv = np.unique(q, axis=0, return_inverse=True); inv = inv.ravel(); M = np.full(F.shape, -1); M[cut] = inv + len(V); mid = lambda A: (A[U[:, 0]] + A[U[:, 1]]) / 2; n = mid(N); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
        V, N, C, S = np.concatenate([V, mid(V)]), np.concatenate([N, n]), np.concatenate([C, mid(C)]), np.concatenate([S, S[U[:, 0]]]); pid = None if pid is None else np.concatenate([pid, pid[U[:, 0]]]); out = [F[~cut.any(1)]]
        for r in range(3):
            f, m = np.roll(F, -r, 1), np.roll(M, -r, 1); a, B, c = m[:, 0] >= 0, m[:, 1] >= 0, m[:, 2] >= 0
            i = a & ~B & ~c; out += [np.stack([f[i, 0], m[i, 0], f[i, 2]], 1), np.stack([m[i, 0], f[i, 1], f[i, 2]], 1)]
            i = a & B & ~c; out += [np.stack([m[i, 0], f[i, 1], m[i, 1]], 1), np.stack([f[i, 0], m[i, 0], f[i, 2]], 1), np.stack([m[i, 0], m[i, 1], f[i, 2]], 1)]
            if r == 0: i = a & B & c; out += [np.stack([f[i, 0], m[i, 0], m[i, 2]], 1), np.stack([m[i, 0], f[i, 1], m[i, 1]], 1), np.stack([m[i, 1], f[i, 2], m[i, 2]], 1), m[i]]
        F = np.concatenate(out)
    if pid is not None: b.vp = pid; del b.parts
    return V, N, C, S, F


def write(path, models, ao=None):
    """models { name: fn(b) } → GLB with a near and a far version of each; ao { name: options of finish }"""
    out = {}
    for n, f in models.items():
        for lod in (0, 1):
            b = B(lod); f(b); b.finish(**{'ao': .75, 'reach': 3.0, 'rays': 24, **((ao or {}).get(n, {}))}); out[n + ('_far' if lod else '')] = b
    lib.write_glb(path, out)
    if any(hasattr(b, 'pid') for b in out.values()):  # part numbers go into the alpha of _COL: 255 - part
        d = bytearray(open(path, 'rb').read()); jl = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + jl]); base = 20 + jl + 8
        for m in j['meshes']:
            b = out[m['name']]
            if hasattr(b, 'pid'): v = j['bufferViews'][j['accessors'][m['primitives'][0]['attributes']['_COL']]['bufferView']]; o = base + v['byteOffset']; a = np.frombuffer(d, np.uint8, v['byteLength'], o).copy().reshape(-1, 4); a[:, 3] = 255 - b.pid; d[o:o + v['byteLength']] = a.tobytes()
        open(path, 'wb').write(d)


def run(models, ao=None):
    """python x.py raw.glb [names]"""
    names = sys.argv[2:]; write(sys.argv[1], {k: v for k, v in models.items() if not names or k in names}, ao)
