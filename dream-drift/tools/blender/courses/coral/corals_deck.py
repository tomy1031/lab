# corals_deck.py — small corals planted on a surface: on heads of coral, on the arch, on the back of the whale
from ocean import *

def tree(seed, levels, L, spread, r0, up=0.55, shrink=0.74, kids=(2, 3)):
    """a branching skeleton: [(a, b, ra, rb)], tips"""
    g = np.random.default_rng(seed); seg, tips = [], []
    def grow(p, d, l, r, n):
        q = p + d * l; mid = p + d * l * 0.5 + g.normal(0, 0.06, 3) * l; r1 = r * 0.8; seg.append((p, mid, r, (r + r1) / 2)); seg.append((mid, q, (r + r1) / 2, r1))
        if n == 0: tips.append(q); return
        k = g.integers(kids[0], kids[1] + 1); a0 = g.random() * TAU
        for i in range(k):
            a = a0 + i * TAU / k + g.normal(0, 0.25); s = np.array([np.cos(a), 0, np.sin(a)]) * spread * g.uniform(0.7, 1.25); e = d * 0.75 + s + np.array([0, up, 0]); grow(q, e / np.linalg.norm(e), l * shrink * g.uniform(0.8, 1.15), r1 * 0.94, n - 1)
    return seg, tips, grow


def caps(seg, k=0.03): return sc.union(*[sc.cap(a, b, ra, rb) for a, b, ra, rb in seg], k=k)
def tipness(P, tips, r): return np.exp(-(np.min(np.linalg.norm(P[:, None] - np.array(tips)[None], axis=2), axis=1) / r) ** 2)


def deck(b, s, seeds, n, size, cols, top=0.25, ymin=0.5):
    """corals that grow on a rock: put on its surface where it looks up; cols: the reef's colours"""
    g = np.random.default_rng(seeds); V, F = sc.mesh_sdf(s, 0.25, 2500, 1); N = sc.norm(sc.grad(s, V, 0.1)); idx = [i for i in g.permutation(len(V)) if N[i, 1] > top and V[i, 1] > ymin]; used = []
    for i in idx:
        if len(used) >= n: break
        if any(np.linalg.norm(V[i] - u) < size * 1.15 for u in used): continue
        used.append(V[i]); kind = g.integers(0, 6); c = cols[g.integers(len(cols))]; z = size * g.uniform(0.7, 1.3); up = N[i] * 0.5 + np.array([0, 0.6, 0]); up /= np.linalg.norm(up); ry = g.random() * TAU
        T = lambda k0, k1: (lambda P, N2: ramp(k0 + k1 * cl(P[:, 1] / z), mixc(c, '#40324a', 0.45), c, mixc(c, '#ffffff', 0.55)))
        with b.at(tuple(V[i] - N[i] * 0.06), ry=ry, rx=up[2] * 0.5, rz=-up[0] * 0.5):
            if kind == 0:      # dome
                b.soft(sc.ball((0, z * 0.15, 0), (z * 0.62, z * 0.46, z * 0.62)).disp(lambda P: 0.05 * z * nz(P, 2 / z, 3), 0.06 * z), z * 0.10, 84, T(0.3, 0.9), 'brain', keep=lambda P: P[:, 1] > -0.1 * z)
            elif kind in (1, 2):    # branches
                seg, tips, grow = tree(int(g.integers(999)), 2, 0.4 * z, 0.9, 0.085 * z)
                for j in range(4): a = j * TAU / 4; d = np.array([np.cos(a) * 0.7, 1, np.sin(a) * 0.7]); grow(np.zeros(3), d / np.linalg.norm(d), 0.42 * z, 0.09 * z, 1)
                b.soft(caps(seg, 0.02 * z), z * 0.055, 210, lambda P, N2: ramp(0.25 + 0.3 * cl(P[:, 1] / z) + 0.6 * tipness(P, tips, 0.14 * z), mixc(c, '#40324a', 0.45), c, mixc(c, '#ffffff', 0.6)), 'polyps')
            elif kind == 3:    # table
                b.lathe([(0.16 * z, -0.1 * z), (0.12 * z, 0.4 * z), (0.5 * z, 0.52 * z), (0.92 * z, 0.62 * z), (0.95 * z, 0.67 * z), (0.5 * z, 0.62 * z), (0, 0.58 * z)], T(0.2, 1.0), seg=11, surf='polyps', cap=False)
            elif kind == 4:    # tubes
                for j in range(4):
                    a = j * 2.4; h = z * g.uniform(0.7, 1.25)
                    with b.at((np.cos(a) * 0.17 * z, 0, np.sin(a) * 0.17 * z), rx=np.sin(a) * 0.25, rz=-np.cos(a) * 0.25): b.lathe([(0.11 * z, -0.1), (0.13 * z, h * 0.9), (0.15 * z, h), (0.1 * z, h * 0.98), (0.08 * z, h * 0.6)], T(0.3, 0.7), seg=8, surf='pores', cap=False)
            else:              # fingers
                b.soft(caps([(np.array([np.cos(q * 2.4) * 0.12 * np.sqrt(q) * z, 0, np.sin(q * 2.4) * 0.12 * np.sqrt(q) * z]), np.array([np.cos(q * 2.4) * 0.19 * np.sqrt(q) * z, z * g.uniform(0.5, 0.95), np.sin(q * 2.4) * 0.19 * np.sqrt(q) * z]), 0.09 * z, 0.1 * z) for q in range(8)], 0.05 * z), z * 0.065, 170, T(0.15, 0.9), 'polyps')

REEF = ['#ff6f7d', '#ffb43c', '#9a6bdc', '#ff8fb8', '#39c6b8', '#f6e06a', '#ff8a4c', '#c86be0']
