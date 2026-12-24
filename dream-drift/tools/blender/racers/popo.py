"""tools/blender/racers/popo.py — BLOCKOUT (final proportions, pose, colours). Popo, the dandelion sprite: a gigantic ball of
fluff with a sleepy little face, a leaf collar and almost no body.
    python tools/blender/racers/popo.py [--draft] [--data] [--out=file.glb]"""
from common import *

m = Model('popo', normal=512, ss=1)
FLUFF, FLUFF_D, BODY, LEAF, LEAF_D, SEED = '#ffffff', '#dfe8ff', '#fff3c4', '#8fd14f', '#4a9a34', '#b98a4a'
m.mat('fluff', rough=1.0, cloth=1.0, sss=1.0); m.mat('skin', rough=0.6, sss=0.9); m.mat('leaf', rough=0.55, sss=0.5, coat=0.15); m.mat('seed', rough=0.8)
OFF = v3(0, 0.10, 0.16)        # sits on a cushion, close to the wheel
b = Body(m, spine=0.05, chest=0.12, neck=0.25, head=0.29, shoulder=(0.105, 0.185, 0.03), arm=(0.22, 0.21), elbow=(0.9, -0.5, 0.0), angle=1.15, legs=False, wheel=dict(WHEEL, center=WHEEL['center'] - OFF))
FC, FR = v3(0, 0.690, -0.045), 0.455
# ---------------------------------------------------------------- the fluff: a soft ball with a hundred little parasols on it
g = (1 + 5 ** 0.5) / 2; n = 150; ii = np.arange(n) + 0.5; ph = np.arccos(1 - 2 * ii / n); th = 2 * math.pi * ii / g; D = np.stack([np.cos(th) * np.sin(ph), np.cos(ph), np.sin(th) * np.sin(ph)], 1).astype(f32)
def tufts(P):
    q = P - FC; u = norm(q); c = (u @ D.T).max(1); a = np.arccos(np.clip(c, -1, 1)) / 0.165; return np.clip(1 - a, 0, 1)
core = ball(FC, FR).disp(lambda P: 0.075 * tufts(P) ** 0.8 - 0.02, 0.08)
hole = ball((0, 0.555, 0.350), (0.255, 0.225, 0.23))
def flcol(P, N):
    t = tufts(P); c = mixc(lin(FLUFF_D), lin(FLUFF), sstep(0.0, 0.55, t)); return mixc(c, lin('#ffe9a0'), 0.35 * sstep(0.35, 0.0, t))
m.part('fluff', core.cut(hole, 0.03), col=flcol, mat='fluff', w=rigid('head'), tris=3300, h=0.014, far=0.2, ao=0.55, ao_tint='#c9d4ff', dens=0.6, neps=0.006, bump=lambda P: 0.003 * np.abs(np.sin(np.arccos(np.clip(norm(P - FC) @ v3(0.3, 0.8, 0.5), -1, 1)) * 90)))
# ---------------------------------------------------------------- the little face
H = v3(0, 0.535, 0.190); face = ball(H, (0.225, 0.198, 0.200)).u(ball(H + v3(0, -0.06, 0.05), (0.170, 0.115, 0.145)), 0.05).u(ball(H + v3(0, -0.030, 0.190), (0.018, 0.014, 0.014)), 0.012)
def fcol(P, N): q = P - H; c = np.tile(lin(BODY), (len(P), 1)); return mixc(c, lin('#ffab8f'), 0.75 * np.exp(-(((np.abs(q[:, 0]) - 0.125) / 0.034) ** 2 + ((q[:, 1] + 0.045) / 0.024) ** 2)) * (q[:, 2] > 0.04))
m.part('face', face, col=fcol, mat='skin', role='face', w=rigid('head'), tris=900, h=0.0085, dens=1.2, ao=0.7, ao_tint='#d8a860')
# ---------------------------------------------------------------- collar of leaves, body, stubby arms and feet
leaves = []
for i in range(9):
    a = i * 2 * math.pi / 9 + 0.2; o = v3(math.sin(a), 0, math.cos(a)); L = 0.20 + 0.03 * (i % 2); leaves.append(tube([v3(0, 0.275, 0.02) + o * 0.05, v3(0, 0.300, 0.02) + o * 0.15, v3(0, 0.262 - 0.02 * (i % 2), 0.02) + o * (0.09 + L)], [0.035, 0.058, 0.006], n=9, flat=0.22, up=(0, 1, 0)))
m.part('leaves', union(*leaves, k=0.0), col=lambda P, N: mixc(lin(LEAF), lin(LEAF_D), 0.8 * (np.abs(((np.arctan2(P[:, 0], P[:, 2] - 0.02) - 0.2) * 9 / (2 * math.pi) + 0.5) % 1 - 0.5) < 0.035) + 0.35 * sstep(0.16, 0.05, np.hypot(P[:, 0], P[:, 2] - 0.02))), mat='leaf', w=soft([('neck', ball((0, 0.28, 0.02), 0.1)), ('chest', ball((0, 0.10, 0), 0.1))], 0.1), tris=1000, h=0.0085, far=0.2, dens=0.7)
bod = ball((0, 0.085, 0.0), (0.145, 0.135, 0.130)).u(ball((0, 0.20, 0.015), (0.105, 0.09, 0.10)), 0.05)
m.part('body', bod, col=lambda P, N: mixc(lin(BODY), lin('#ffe08a'), 0.5 * sstep(0.12, -0.03, P[:, 1])), mat='skin', w=lambda P: {'chest': sstep(0.03, 0.17, P[:, 1]), 'hips': 1 - sstep(0.03, 0.17, P[:, 1])}, tris=420, h=0.011, far=0.2, dens=0.5, ao_tint='#d8a860')
m.part('arm', cap(b.S, b.E, 0.044, 0.042).u(cap(b.E, b.W, 0.042, 0.040), 0.02), col=BODY, mat='skin', w=soft([('chest', bod), ('armL', cap(b.S, b.E, 0.04)), ('foreL', cap(b.E, b.W, 0.04))], 0.02), tris=260, h=0.008, far=0.2, mirror=True, dens=0.4, ao_tint='#d8a860')
m.part('feet', cap((0.075, -0.01, 0.10), (0.095, 0.015, 0.24), 0.045, 0.056), col=LEAF, mat='leaf', w=rigid('hips'), tris=170, h=0.010, far=0.2, mirror=True, dens=0.4)
hands(m, b, 'skin', BODY, k=0.80, finger=0.024, fingers=3, thick=1.15, tris=380, open_tris=280, h=0.0055, dens=0.6, ao_tint='#d8a860')
SP = [v3(0.02, 1.13, -0.05), v3(0.035, 1.21, -0.06), v3(0.02, 1.29, -0.08)]; m.bone('sprig0', 'head', SP[0]); m.bone('sprig1', 'sprig0', SP[1])
spr = union(tube([v3(0.0, 1.08, -0.05), SP[0], SP[1], SP[2]], [0.010, 0.009, 0.008, 0.007], n=10), *[tube([SP[2], SP[2] + v3(math.sin(a) * 0.05, 0.03, math.cos(a) * 0.05), SP[2] + v3(math.sin(a) * 0.115, 0.052, math.cos(a) * 0.115)], [0.006, 0.013, 0.003], n=5) for a in np.arange(7) * 2 * math.pi / 7])
m.part('sprig', spr, col=lambda P, N: mixc(lin(SEED), lin(FLUFF), sstep(1.27, 1.30, P[:, 1])), mat='fluff', w=strand(['sprig0', 'sprig1'], [v3(0, 1.08, -0.05), *SP], root='head'), tris=420, h=0.006, far=0.25, dens=0.4)

m.extras.update(offset=OFF.tolist(), top=[0, 1.30, 0], portrait=dict(y=0.32, dist=3.9),
    face=dict(kind='eyes', eye=dict(x=0.084, y=float(H[1] + 0.018 - b.head[1]), rx=0.054, ry=0.060, iris='#4a3020', iris2='#a87a4a', ring='#2a180e', line='#5a3a24', lash=0.15, size=0.94), brow=dict(y=0.066, len=0.024, w=0.012, color='#d8b468', taper=0.2),
              mouth=dict(y=float(H[1] - 0.068 - b.head[1]), w=0.032, line='#a8583a', inside='#8a2c30', teeth='#ffffff'), skin=BODY, lid='#f3dca0', moods=dict(sleepy=dict(cut=0.22, slant=-0.05, bt=-0.6, m=0.45))),
    chains=[dict(bones=['sprig0', 'sprig1'], k=60, c=2.6, inertia=0.7, wind=0.2, flutter=0.10, sway=0.12)], style='popo')

if __name__ == '__main__': finish(m)
