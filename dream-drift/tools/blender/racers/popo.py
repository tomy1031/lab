"""tools/blender/racers/popo.py — Popo, the dandelion sprite: a gigantic ball of
fluff with a sleepy little face, a leaf collar and almost no body.
    python tools/blender/racers/popo.py [--draft] [--data] [--out=file.glb]"""
from common import *

m = Model('popo')
FLUFF, FLUFF_D, BODY, LEAF, LEAF_D, SEED = '#ffffff', '#dfe8ff', '#fff3c4', '#8fd14f', '#4a9a34', '#b98a4a'
m.mat('fluff', rough=1.0, cloth=1.0, sss=1.0); m.mat('skin', rough=0.6, sss=0.9); m.mat('leaf', rough=0.55, sss=0.5, coat=0.15); m.mat('seed', rough=0.8)
OFF = v3(0, 0.10, 0.16)        # sits on a cushion, close to the wheel
b = Body(m, spine=0.05, chest=0.12, neck=0.25, head=0.29, shoulder=(0.105, 0.185, 0.03), arm=(0.22, 0.21), elbow=(0.9, -0.5, 0.0), angle=1.15, legs=False, wheel=dict(WHEEL, center=WHEEL['center'] - OFF))
FC, FR = v3(0, 0.690, -0.045), 0.455
# ---------------------------------------------------------------- the fluff: a soft ball with a hundred little parasols on it
def fib(n, tw=0.0): i = np.arange(n) + 0.5; ph = np.arccos(1 - 2 * i / n); th = 2 * math.pi * i / ((1 + 5 ** 0.5) / 2) + tw; return np.stack([np.cos(th) * np.sin(ph), np.cos(ph), np.sin(th) * np.sin(ph)], 1).astype(f32)
hole = ball((0, 0.545, 0.360), (0.262, 0.232, 0.245)); D0 = fib(120); CR = FR - 0.115                                     # inside a soft round heart, outside two layers of little parasols
def pits(P): u = norm(P - FC); return np.clip(np.arccos(np.clip((u @ D0.T).max(1), -1, 1)) / 0.17, 0, 1)                 # 0 where a stalk stands
def flcol(P, N): t = pits(P); c = mixc(lin('#e8cf93'), lin('#fff6df'), sstep(0.10, 0.75, t)); return mixc(c, lin('#b98a4a'), 0.75 * sstep(0.16, 0.08, t))
m.part('fluff', ball(FC, CR).disp(lambda P: 0.020 * (1 - pits(P)) ** 0.7, 0.03).cut(hole, 0.03), col=flcol, mat='fluff', w=rigid('head'), tris=900, h=0.016, far=0.35, ao=0.5, ao_tint='#d8b888', dens=0.5)
def parasols(D, r, w, seed):
    """flat umbrellas standing on the ball, eight ribs each, a little hollow; per vertex: where it is on the picture of one (u, v), a random number, 0"""
    rn = np.random.default_rng(seed); V, F, A, N, k, o = [], [], [], [], 8, 0
    for d in D:
        c = FC + d * r * rn.uniform(0.97, 1.03)
        if hole((c - d * 0.03)[None])[0] < 0.035: continue
        d1 = norm(d + rn.normal(0, 0.10, 3)); R = frame(d1); ww = w * rn.uniform(0.88, 1.12); a = np.arange(k) * 2 * math.pi / k + rn.uniform(0, 1); x, y = np.cos(a), np.sin(a)
        V.append(np.concatenate([[c - d1 * ww * 0.42], c + (x[:, None] * R[:, 0] + y[:, None] * R[:, 1]) * ww])); A.append(np.concatenate([[[0.5, 0.5]], np.stack([x, y], 1) * 0.5 + 0.5])); A[-1] = np.concatenate([A[-1], np.full((k + 1, 1), rn.random()), np.zeros((k + 1, 1))], 1)
        N.append(np.tile(d, (k + 1, 1))); i = np.arange(k); F.append(np.stack([np.full(k, o), o + 1 + i, o + 1 + (i + 1) % k], 1)); o += k + 1
    return (np.concatenate(V).astype(f32), np.concatenate(F).astype(np.int64), np.concatenate(N).astype(f32)), np.concatenate(A).astype(f32)
for nm, n, r, w, sd in (('inner', 95, FR - 0.050, 0.092, 2), ('outer', 150, FR + 0.022, 0.100, 1)):
    me, at_ = parasols(fib(n, sd), r, w, sd); m.part(nm, None, mesh=me, attr=at_, role='fluff', mat='fluff', w=lambda P, A: rigid('head')(P), flow=lambda P, A: norm(P - FC), solid=False, far=0)
# ---------------------------------------------------------------- the little face
H = v3(0, 0.535, 0.190); face = ball(H, (0.236, 0.200, 0.200)).u(ball(H + v3(0, -0.062, 0.05), (0.198, 0.112, 0.145)), 0.06).u(ball(H + v3(0, -0.044, 0.192), (0.014, 0.011, 0.012)), 0.012)
def fcol(P, N): q = P - H; c = np.tile(lin(BODY), (len(P), 1)); return mixc(c, lin('#ff9a80'), 0.80 * np.exp(-(((np.abs(q[:, 0]) - 0.146) / 0.036) ** 2 + ((q[:, 1] + 0.066) / 0.024) ** 2)) * (q[:, 2] > 0.04))
m.part('face', face, col=fcol, mat='skin', role='face', w=rigid('head'), tris=900, h=0.0085, dens=1.2, ao=0.6, ao_tint='#e2b070')
# ---------------------------------------------------------------- collar of leaves, body, stubby arms and feet
leaves = []
for i in range(9):
    a = i * 2 * math.pi / 9 + 0.2; o = v3(math.sin(a), 0, math.cos(a)); L = 0.20 + 0.03 * (i % 2); leaves.append(tube([v3(0, 0.275, 0.02) + o * 0.05, v3(0, 0.300, 0.02) + o * 0.15, v3(0, 0.262 - 0.02 * (i % 2), 0.02) + o * (0.09 + L)], [0.035, 0.058, 0.006], n=9, flat=0.22, up=(0, 1, 0)))
m.part('leaves', union(*leaves, k=0.0), col=lambda P, N: mixc(lin(LEAF), lin(LEAF_D), 0.8 * (np.abs(((np.arctan2(P[:, 0], P[:, 2] - 0.02) - 0.2) * 9 / (2 * math.pi) + 0.5) % 1 - 0.5) < 0.035) + 0.35 * sstep(0.16, 0.05, np.hypot(P[:, 0], P[:, 2] - 0.02))), mat='leaf', w=soft([('neck', ball((0, 0.28, 0.02), 0.1)), ('chest', ball((0, 0.10, 0), 0.1))], 0.1), tris=1000, h=0.0085, far=0.2, dens=0.7)
bod = ball((0, 0.085, 0.0), (0.145, 0.135, 0.130)).u(ball((0, 0.20, 0.015), (0.105, 0.09, 0.10)), 0.05)
m.part('body', bod, col=lambda P, N: mixc(lin(BODY), lin('#ffe08a'), 0.5 * sstep(0.12, -0.03, P[:, 1])), mat='skin', w=lambda P: {'chest': sstep(0.03, 0.17, P[:, 1]), 'hips': 1 - sstep(0.03, 0.17, P[:, 1])}, tris=420, h=0.011, far=0.2, dens=0.5, ao_tint='#d8a860')
m.part('arm', cap(b.S, b.E, 0.044, 0.042).u(cap(b.E, b.W, 0.042, 0.040), 0.02), col=BODY, mat='skin', w=soft([('chest', bod), ('armL', cap(b.S, b.E, 0.04)), ('foreL', cap(b.E, b.W, 0.04))], 0.02), tris=260, h=0.008, far=0.2, mirror=True, dens=0.4, ao_tint='#d8a860')
m.part('feet', cap((0.075, -0.01, 0.10), (0.095, 0.015, 0.24), 0.045, 0.056), col=LEAF, mat='leaf', w=rigid('hips'), tris=170, h=0.010, far=0.2, mirror=True, dens=0.4)
hands(m, b, 'skin', BODY, k=0.86, finger=0.027, fingers=3, thick=1.15, tris=380, open_tris=280, h=0.0055, dens=0.6, ao_tint='#d8a860')
SP = [v3(0.02, 1.13, -0.05), v3(0.035, 1.21, -0.06), v3(0.02, 1.29, -0.08)]; m.bone('sprig0', 'head', SP[0]); m.bone('sprig1', 'sprig0', SP[1])
spr = union(tube([v3(0.0, 1.08, -0.05), SP[0], SP[1], SP[2]], [0.010, 0.009, 0.008, 0.007], n=10), *[tube([SP[2], SP[2] + v3(math.sin(a) * 0.05, 0.03, math.cos(a) * 0.05), SP[2] + v3(math.sin(a) * 0.115, 0.052, math.cos(a) * 0.115)], [0.006, 0.013, 0.003], n=5) for a in np.arange(7) * 2 * math.pi / 7])
m.part('sprig', spr, col=lambda P, N: mixc(lin(SEED), lin(FLUFF), sstep(1.27, 1.30, P[:, 1])), mat='fluff', w=strand(['sprig0', 'sprig1'], [v3(0, 1.08, -0.05), *SP], root='head'), tris=420, h=0.006, far=0.25, dens=0.4)

m.extras.update(offset=OFF.tolist(), top=[0, 1.30, 0], portrait=dict(y=0.32, dist=3.9),
    face=dict(kind='eyes', eye=dict(x=0.100, y=float(H[1] - 0.006 - b.head[1]), rx=0.056, ry=0.064, iris='#5a3a22', iris2='#c08a50', ring='#2a180e', pupil='#1c100a', line='#6a4426', lash=0.0, size=0.96, shine=1.2, pup=1.2), brow=dict(y=0.080, len=0.018, w=0.013, color='#dcb45a', taper=0.2),
              mouth=dict(y=float(H[1] - 0.078 - b.head[1]), w=0.026, line='#b0603e', inside='#9a3438', tongue='#ff9a94', teeth='#ffffff'), skin=BODY, lid='#ffe9b4',
              moods=dict(sleepy=dict(tl=0.95, tr=0.95, cut=0.10, b=0.90, slant=-0.30, bl=0.7, br=1.1, bt=-0.6, m=0.0, ot=0.30, ob=0.55, w=0.70, bu=0.5), normal=dict(tl=0.95, tr=0.95, cut=0.46, slant=-0.30, b=0.95, bl=0.75, br=0.85, bt=-0.7, m=1.0, w=1.25), focus=dict(slant=-0.12, bl=0.35, br=0.35, bt=-0.45, cut=0.42, m=0.25, w=0.8), happy=dict(w=1.25), blink=dict(m=0.7))),
    chains=[dict(bones=['sprig0', 'sprig1'], k=60, c=2.6, inertia=0.7, wind=0.2, flutter=0.10, sway=0.12)], style='popo')

if __name__ == '__main__': finish(m)
