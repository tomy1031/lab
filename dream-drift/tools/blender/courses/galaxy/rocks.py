#!/usr/bin/env python3
# rocks.py — cratered rocks about 10 m in radius (rock_a…d) and pieces of the ring's ice about 1.5 m (ice_a…c), each near / middle / far
from common import *


def rock(seed, stretch, n, sharp=1.0):
    rng = np.random.default_rng(seed); st = np.array(stretch, np.float32); D = rng.normal(size=(n, 3)); D /= np.linalg.norm(D, axis=1, keepdims=True); R = (.16 + .5 * rng.random(n) ** 2.2) * 1.0
    core = sc.union(sc.ball((0, 0, 0), tuple(st * 8.6)), *[sc.ball(tuple(rng.normal(size=3) * st * 3.4), tuple(st * (4.6 + 2.6 * rng.random()))) for _ in range(4)], k=2.4)
    def crater(P):
        q = P / st; l = np.linalg.norm(q, axis=1, keepdims=True); u = q / np.maximum(l, 1e-6); z = np.zeros(len(P)); pit = np.zeros(len(P)); rim = np.zeros(len(P))
        for d, r in zip(D, R):
            x = np.arccos(np.clip(u @ d, -1, 1)) / r; f = x < 1.5
            if not f.any(): continue
            z[f] += np.where(x[f] < 1, (x[f] ** 2 - 1) * r * 3.0, 0) + np.exp(-((x[f] - 1.05) / .17) ** 2) * r * 1.25; pit = np.maximum(pit, np.clip(1.15 - x, 0, 1)); rim = np.maximum(rim, np.exp(-((x - 1.03) / .14) ** 2) * min(1, r * 3))
        return z, pit, rim
    f = lambda P: crater(P)[0] + (sc.fbm(P, .22, 4, seed) - .5) * 2.6 * sharp + (np.abs(sc.fbm(P, .1, 3, seed + 5) - .5)) * -3.2 * sharp
    return core.disp(f, 3.0), crater


def rock_model(name, seed, stretch, n, tones, tris=(1700, 420, 90)):
    s, crater = rock(seed, stretch, n); out = {}
    def col(V, N):
        _, pit, rim = crater(V); m = sc.fbm(V.astype(np.float32), .16, 3, seed + 9)[:, None]; c = rgb(tones[0]) * (1 - m) + rgb(tones[1]) * m; c = c * (1 - .38 * pit[:, None]) * (1 + .42 * rim[:, None])
        v = np.exp(-(np.abs(sc.fbm(V.astype(np.float32), .09, 3, seed + 3) - .5) / .012) ** 2)[:, None] * .75; return c * (1 - v) + rgb(tones[2]) * v      # a thin seam of something precious
    for i, (t, h) in enumerate(zip(tris, (.55, .85, 1.5))):
        b = Builder(0); V, F = sc.mesh_sdf(s, h, t); b.raw(V, sc._vnorm(V, F), F, col, 'rock', gloss=.12); out[name + ('', '_mid', '_far')[i]] = b.finish(ao=.7, reach=9, ground=False)
    return out


def split(V, F, deg=26):
    """normals that stay sharp between faces that meet at more than deg degrees (broken ice)"""
    n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); fn = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9); at = [[] for _ in V]; c = math.cos(math.radians(deg))
    for i, f in enumerate(F): [at[v].append(i) for v in f]
    key, P, Q, G = {}, [], [], []
    for i, f in enumerate(F):
        t = []
        for v in f:
            m = sum(n[j] for j in at[v] if fn[j] @ fn[i] > c); m = m / np.linalg.norm(m); k = (int(v), *np.round(m, 1).tolist())
            if k not in key: key[k] = len(P); P.append(V[v]); Q.append(m)
            t.append(key[k])
        G.append(t)
    return np.array(P), np.array(Q), np.array(G)


def ice_model(name, seed, stretch, cuts, tris=(420, 120, 36)):
    rng = np.random.default_rng(seed); st = np.array(stretch, np.float32); D = rng.normal(size=(cuts, 3)); D /= np.linalg.norm(D, axis=1, keepdims=True); D = D.astype(np.float32); O = (.72 + .36 * rng.random(cuts)).astype(np.float32)
    def f(P):
        q = P / st; d = np.stack([(q @ n) - o for n, o in zip(D, O)]); k = .018; m = d.max(0); return ((k * np.log(np.exp(np.clip((d - m) / k, -40, 0)).sum(0)) + m) * st.min() + (sc.fbm(P, 1.4, 3, seed) - .5) * .05).astype(np.float32)
    s = sc.S(f, -st * 1.5, st * 1.5); out = {}
    def col(V, N):
        m = sc.fbm(V.astype(np.float32), .9, 3, seed + 1)[:, None]; e = np.clip(np.linalg.norm(V / st, axis=1, keepdims=True) - .75, 0, 1); c = rgb('#6fa8e8') * (1 - m) + rgb('#e6fbff') * m; c = c * (.75 + .9 * e)
        d = (sc.fbm(V.astype(np.float32), .5, 2, seed + 7) > .60)[:, None] * .45; return np.clip(c * (1 - d) + rgb('#8f84b8') * d, 0, 1)       # dust frozen in
    for i, (t, h) in enumerate(zip(tris, (.10, .16, .28))):
        b = Builder(0); V, F = sc.mesh_sdf(s, h, t); b.raw(*split(V, F), col, 'smooth', gloss=.72); out[name + ('', '_mid', '_far')[i]] = b.finish(ao=.5, reach=1.5, ground=False)
    return out


A, B, C = ('#7f78c0', '#d2c6ea', '#ffc65c'), ('#6d79b8', '#bfcdf0', '#8fefff'), ('#9a74b4', '#eccfd8', '#ff9a7a')
main('rocks', {**rock_model('rock_a', 1, (1.0, .82, .92), 26, A), **rock_model('rock_b', 2, (1.35, .66, .85), 30, B), **rock_model('rock_c', 5, (.72, 1.25, .74), 24, C), **rock_model('rock_d', 9, (.95, .95, 1.1), 40, A),
               **ice_model('ice_a', 3, (1.5, 1.0, 1.15), 15), **ice_model('ice_b', 4, (1.0, 1.35, .9), 13), **ice_model('ice_c', 6, (1.8, .8, 1.0), 17)})
