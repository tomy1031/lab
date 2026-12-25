"""tools/blender/courses/forest/wood.py — what the models of the glowing forest share: grown shapes (signed distance fields of
sculpt.py) and built things (the Builder of the Battambang course) in one mesh: colour with baked shade in _COL, surface, gloss,
metal and glow in _SURF, no textures. Axes as in the game: +x right, +y up, +z the front. Metres.

    . venv/bin/activate && python tools/blender/courses/forest/<file>.py        writes assets/courses/forest/<file>.glb"""
import math, os, subprocess, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '../../../..'))
sys.path[:0] = [os.path.join(HERE, '../battambang'), os.path.join(HERE, '../..')]
from lib import Builder, write_glb, rgb, mixc, SURF  # noqa: E402
import sculpt as sc  # noqa: E402
from sculpt import S, norm, noise, fbm, sstep, spline, v3  # noqa: E402

TAU = 2 * math.pi
# bark violet-brown, moss, wood of doors, lamp light, moon-teal lichen, blossom
BARK, BARK2, MOSS, MOSS2, PLANK, LAMP, LICHEN, PINK = '#a08aa2', '#66527a', '#4f9a5c', '#7cc06a', '#b98a5e', '#ffb648', '#5fd0c4', '#ff8fc4'


def limb(pts, radii, n=14, m=3.0):
    """a bent tube for trees: exact everywhere near it, so that big soft joints have no seams"""
    C = spline(pts, n); r = np.maximum(spline(np.broadcast_to(radii, (len(pts),)), n)[:, 0], 0.02); A, B = C[:-1], C[1:]; AB = B - A; L2 = np.maximum((AB * AB).sum(1), 1e-9)

    def f(P):
        best = np.full(len(P), 1e9, np.float32)
        for i in range(len(A)):
            q = P - A[i]; t = np.clip(q @ AB[i] / L2[i], 0, 1); best = np.minimum(best, np.linalg.norm(q - t[:, None] * AB[i], axis=1) - (r[i] + (r[i + 1] - r[i]) * t))
        return best
    R = float(r.max()); lo, hi = C.min(0) - R, C.max(0) + R; s = S(sc.near(f, lo, hi, m), lo, hi); s.curve = C; s.radii = r
    return s


def blend(shapes, k):
    """soft union of many"""
    out = shapes[0]
    for q in shapes[1:]: out = out.u(q, k)
    return out


def ridges(amp, count, twist=0.05, seed=0, axis=(0, 0)):
    """furrows of old bark round an upright trunk, wandering and broken up: metres to push out"""
    def f(P):
        a = np.arctan2(P[:, 0] - axis[0], P[:, 2] - axis[1]); w = fbm(P, 0.16, 2, seed) * 2.4
        s = np.sin(a * count + P[:, 1] * twist * count + w * 2.2); s = np.abs(s) ** 0.7 * np.sign(s)
        return (amp * (0.55 * s + 0.75 * (fbm(P, 0.5, 2, seed + 3) - 0.5) * 2)).astype(np.float32)
    return f


def hit(shape, a, y, far=60.0, at=(0, 0)):
    """walk in from outside at angle a (0 = front) and height y until the surface: point, outward normal"""
    d = v3(-math.sin(a), 0, -math.cos(a)); P = (v3(at[0], y, at[1]) - d * far)[None]
    for _ in range(200):
        s = float(shape(P)[0])
        if s < 0.01: break
        P = P + d * max(0.01, min(s * 0.7, 2.0))
    g = norm(sc.grad(shape, P, 0.05))[0]; return P[0].astype(float), g.astype(float)


class Wood(Builder):
    def sdf(self, shape, tris, h, col, surf='bark', gloss=0.0, metal=0.0, glow=0.0, keep=None, far=0.22):
        """mesh a grown shape. col, glow: colour / number, or fn(P, N) → (n,3) / (n,)"""
        if not self.near: tris, h = int(tris * far), h * 1.5
        V, F = sc.mesh_sdf(shape, h, tris, keep=keep); N = norm(sc.grad(shape, V, h * 0.5))
        self.raw(V, N, F, (lambda P, Q: col(P, Q)) if callable(col) else col, surf, gloss, metal, 0.0 if callable(glow) else glow)
        if callable(glow): self.S[-1][:, 3] = 1 - np.clip(glow(V, N), 0, 1)
        return self


def barkcol(moss=0.5, top=6.0, seed=0, base=BARK, dark=BARK2, lichen=0.35, furrow=None, k=1.0):
    """bark: darker in the furrows (furrow: the function that pushed the surface out, metres), moss on the shoulders and near the
    ground, a few plates of glowing lichen. k: size of the pattern (1 = a big tree)"""
    def f(P, N):
        n = np.clip(fbm(P, 0.17 * k, 3, seed)[:, None] * 1.5 - 0.25, 0, 1); g = fbm(P, 0.07 * k, 2, seed + 5)[:, None]
        c = rgb(dark) * (1 - n) + rgb(base) * n; c = c * (0.9 + 0.2 * g)
        if furrow is not None: d = furrow(P)[:, None]; c = c * np.clip(0.95 + d / (np.abs(d).max() + 1e-6) * 0.55, 0.5, 1.4)
        up = np.clip(N[:, 1:2] * 1.3 - 0.1, 0, 1); low = np.clip(1 - P[:, 1:2] / top, 0, 1)
        q = sstep(0.05, 0.95, (up * 1.15 + low * 0.55 + (g - 0.5) * 0.9 - 0.10) * moss * 1.7); c = c * (1 - q) + (rgb('#5aa062') * (1 - n) + rgb(MOSS2) * n) * q
        l = np.clip((noise(P, 0.22 * k, seed + 9)[:, None] - 0.72) * 9, 0, 1) * lichen * (1 - q); return c * (1 - l) + rgb(LICHEN) * l
    return f


def pack(name, models, folder='assets/courses/forest'):
    raw = f'/tmp/{name}-raw.glb'; write_glb(raw, models); out = os.path.join(ROOT, folder, name + '.glb'); os.makedirs(os.path.dirname(out), exist_ok=True)
    print(subprocess.run(['node', os.path.join(HERE, '../battambang/pack.mjs'), raw, out], capture_output=True, text=True, cwd=ROOT).stdout.strip())


# ---- small built parts ---------------------------------------------------------------------------------------------
def lantern(b, x, y, z, s=1.0, hang=0.5, col=LAMP):
    """a paper lantern under a little bark roof, on its cord"""
    with b.at((x, y, z), s=s):
        if hang: b.tube([(0, 0.62, 0), (0, 0.62 + hang, 0)], 0.018, '#5a4660', 4)
        b.lathe([(0.03, 0.02), (0.17, 0.05), (0.25, 0.2), (0.25, 0.32), (0.17, 0.47), (0.05, 0.5)], col, seg=10, glow=0.75, cap=False)
        b.lathe([(0.0, 0.5), (0.27, 0.46), (0.14, 0.58), (0.03, 0.66)], '#6a5064', seg=9, surf='wood', cap=False); b.lathe([(0.0, -0.06), (0.1, -0.02), (0.13, 0.05)], '#6a5064', seg=8, cap=False)


def door(b, r=1.1, col='#c8743c', frame=PLANK):
    """a round door in a carved ring, set on the bark: hinges, a knob, a lit window, two steps. Stands on y = 0, front +z"""
    c = (0, r + 0.12, 0); n = 28 if b.near else 12
    def ring(R0, R1, z0, z1, co, **k):
        t = np.linspace(0, TAU, n + 1)
        for i in range(n):
            a, e = t[i], t[i + 1]; p = lambda R, q, z: (c[0] + math.sin(q) * R, c[1] + math.cos(q) * R, z)
            b.quad(p(R0, a, z1), p(R0, e, z1), p(R1, e, z1), p(R1, a, z1), co, 'wood', step=9, **k); b.quad(p(R1, a, z1), p(R1, e, z1), p(R1, e, z0), p(R1, a, z0), co, 'wood', step=9, **k); b.quad(p(R0, e, z1), p(R0, a, z1), p(R0, a, z0), p(R0, e, z0), co, 'wood', step=9, **k)
    ring(r, r * 1.24, -0.5, 0.26, frame); ring(r * 1.24, r * 1.36, -0.5, 0.14, mixc(frame, '#3a2c44', 0.45))
    if b.near:
        for i in range(12): a = i / 12 * TAU; b.ball((c[0] + math.sin(a) * r * 1.12, c[1] + math.cos(a) * r * 1.12, 0.27), (0.05, 0.05, 0.03), '#ffd98a', 6, metal=0.6, gloss=0.6)
    # the leaf: planks that follow the circle
    m = 7 if b.near else 3
    for i in range(m):
        x0, x1 = -r + 2 * r * i / m + 0.015, -r + 2 * r * (i + 1) / m - 0.015; h0, h1 = (math.sqrt(max(0, r * r - x * x)) * 0.985 for x in (x0, x1)); co = mixc(col, '#5a2c3a', 0.12 + 0.2 * ((i * 7) % 3) / 2)
        b.poly([(x0, c[1] - h0, 0.10), (x1, c[1] - h1, 0.10), (x1, c[1] + h1, 0.10), (x0, c[1] + h0, 0.10)], co, 'wood')
    if b.near:
        for y in (-0.42, 0.42): b.box(-0.14 * r, c[1] + y * r - 0.05, 0.12, 1.15 * r, 0.09, 0.05, '#c09a62', 'smooth', bevel=0.02, metal=0.6, gloss=0.5)
        b.ball((r * 0.62, c[1] - 0.04, 0.2), 0.085, '#ffcf6a', 8, metal=0.8, gloss=0.7)
    window(b, 0, c[1] + r * 0.36, 0.11, r * 0.30, frame)
    for i, (w, d) in enumerate(((r * 2.3, 1.0), (r * 1.8, 0.55))): b.box(0, -0.14 + i * 0.15, d * 0.55 + 0.1, w, 0.18, d, '#8a86a8', 'rock', bevel=0.05)


def window(b, x, y, z, r, frame=PLANK, glow=0.72, box=False):
    n = 16 if b.near else 18
    with b.at((x, y, z), rx=math.pi / 2): b.lathe([(r * 1.36, -1.0), (r * 1.34, 0.05), (r * 1.22, 0.12), (r * 1.02, 0.10), (r * 1.0, 0.02), (0, 0.02)], lambda P, N: np.where((np.hypot(P[:, 0], P[:, 2]) < r * 1.01)[:, None], rgb('#ffc258'), rgb(frame)), seg=n, surf='smooth', cap=False)
    q = b.S[-1]; P = b.C[-1]; lit = P[:, 2] < 0.5; q[lit, 3] = 1 - glow
    if b.near:
        for a in (0, math.pi / 2):
            with b.at((x, y, z + 0.07), rz=a): b.box(0, -0.025, 0, r * 2.05, 0.05, 0.05, frame, 'wood')
    if box and b.near:
        b.box(x, y - r * 1.62, z + 0.2, r * 2.3, 0.26, 0.36, '#9a6a52', 'wood', bevel=0.03)
        for i in range(9): u = (i / 8 - 0.5) * r * 2.1; b.ball((x + u, y - r * 1.62 + 0.34 + 0.05 * (i % 3), z + 0.2 + 0.08 * (i % 2)), (0.13, 0.12, 0.13), [PINK, '#ffd1e8', '#4f9a5c'][i % 3], 6, glow=0.12)


def bracket(b, at, a, s=1.0, col='#7ff0e0', glow=0.5):
    """a shelf fungus that shines"""
    with b.at(at, ry=a, s=s): b.lathe([(0.0, -0.10), (0.55, -0.03), (1.0, 0.05), (1.04, 0.12), (0.7, 0.26), (0.0, 0.34)], lambda P, N: np.where((N[:, 1] < 0)[:, None], rgb(col), rgb('#c8b4e0')), seg=14, cap=False); q = b.S[-1]; q[b.N[-1][:, 1] < -0.2, 3] = 1 - glow


class Joined:
    """several finished builders as one model (parts that must not shade each other)"""
    def __init__(self, *bs):
        n, F = 0, []
        for b in bs: F.append(b.out[4] + n); n += len(b.out[0])
        self.out = tuple(np.concatenate([b.out[i] for b in bs]) for i in range(4)) + (np.concatenate(F).astype(np.uint32),)


def turned(pts, waves=0, amp=0.0, rnd=0.0, c=(0, 0, 0), phase=0.0):
    """a body of revolution from its closed outline [(radius, y) …]; waves: folds round the rim"""
    s = sc.lathe(pts, c=c, rnd=rnd)
    if not waves: return s
    R = max(p[0] for p in pts); return s.disp(lambda P: amp * np.sin(np.arctan2(P[:, 0] - c[0], P[:, 2] - c[2]) * waves + phase) * np.clip(np.hypot(P[:, 0] - c[0], P[:, 2] - c[2]) / R, 0, 1) ** 2, abs(amp) + 0.05)
