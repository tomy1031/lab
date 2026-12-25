"""tools/blender/racers/goro.py — Goro, the stone guardian: mossy blocks with
round edges, jade light in the gaps, ferns on a shoulder, a small bird in a nest on his head who does all the panicking.
    python tools/blender/racers/goro.py [--draft] [--data] [--out=file.glb]"""
from common import *

m = Model('goro', normal=512)
STONE, STONE_D, STONE_L, MOSS, MOSS_D, JADE, TWIG, BIRD, FERN = '#a79b86', '#5c5142', '#d9ceb2', '#86bb3a', '#3f7a2c', '#5cf0c0', '#9a6a3a', '#ff8a5c', '#4fa83c'
m.mat('stone', rough=0.92); m.mat('jade', rough=0.3, glow=1.5); m.mat('moss', rough=1.0, cloth=0.9); m.mat('fern', rough=0.6, sss=0.5); m.mat('twig', rough=0.9); m.mat('bird', rough=0.85, cloth=0.8, sss=0.3); m.mat('beak', rough=0.4)

b = Body(m, spine=0.15, chest=0.36, neck=0.68, head=0.72, shoulder=(0.455, 0.550, 0.03), arm=(0.36, 0.34), elbow=(1.0, -0.6, -0.1), angle=1.2, wrist=(-0.015, 0.10, 0.145), lean=0.03, headz=0.10, hip=(0.24, 0.0, 0.08), leg=(0.36, 0.38), knee=(0.45, 1, 0.1))
def rough_(k=1.0, seed=0):
    """weathered: broad hollows, chipped, with fine pits"""
    return lambda P: k * (0.016 * (fbm(P, 5.5, 2, seed) - 0.5) - 0.010 * sstep(0.24, 0.10, cells(P, 7, seed + 3)[0]))
def block(c, h, r=0.09, rot=(0, 0, 0), seed=0, k=1.0): return box(c, h, r, rot).disp(rough_(k, seed), 0.02)
def cracks(P): return sstep(0.050, 0.012, seams(P + 0.03 * noise(P, 12)[:, None], 3.6, 31)) * sstep(0.35, 0.6, fbm(P, 5, 2, 40))
def stone_col(P, N, seed=0):
    """sandstone: warm grey in broad washes, light on the worn edges, dark in the cracks; moss only lies on top, with a clean edge"""
    n = fbm(P, 6, 2, 1); c = mixc(lin(STONE), lin(STONE_L), 0.75 * sstep(0.42, 0.70, n)); c = mixc(c, lin('#8d8a86'), 0.45 * sstep(0.45, 0.25, fbm(P, 9, 2, 6))); c = c * (0.93 + 0.14 * noise(P, 90)[:, None])
    edge = sstep(0.93, 0.76, np.abs(N).max(1)); c = mixc(c, lin('#efe6cc'), 0.55 * edge); c = mixc(c, lin(STONE_D) * 0.8, 0.8 * cracks(P)); d = cells(P, 11, 21); c = mixc(c, lin('#d9d3a4'), 0.7 * ((d[0] < 0.17) & (d[1] > 0.62)))
    m_ = N[:, 1] + 0.42 * (fbm(P, 7, 3, 12) - 0.5); g = sstep(0.79, 0.83, m_); c = mixc(c, c * 0.62, sstep(0.70, 0.79, m_) * (1 - g)); return mixc(c, mixc(lin(MOSS_D), lin(MOSS), sstep(0.80, 1.0, m_) * 0.6 + 0.4 * noise(P, 45)), g)
bump = lambda P: 0.0028 * fbm(P, 45, 2, 3) - 0.003 * sstep(0.20, 0.08, cells(P, 24, 5)[0]) - 0.007 * cracks(P)
kw = dict(col=stone_col, mat='stone', bump=bump, ao=0.55, ao_tint='#4a4636', neps=0.006)
# ---------------------------------------------------------------- body: three courses of stone with light between them
m.part('chest', block((0, 0.455, 0.0), (0.440, 0.205, 0.315), 0.115, (0.06, 0, 0)), w=rigid('chest'), tris=900, h=0.016, far=0.2, dens=0.7, **kw)
m.part('belly', block((0, 0.160, 0.0), (0.385, 0.100, 0.290), 0.080, (0, 0.04, 0.02), 3), w=rigid('spine'), tris=480, h=0.016, far=0.2, dens=0.55, **kw)
m.part('hip block', block((0, -0.020, 0.0), (0.340, 0.075, 0.270), 0.065, (0, -0.05, 0), 5), w=rigid('hips'), tris=300, h=0.018, far=0.3, dens=0.45, **kw)
m.part('jade core', union(box((0, 0.255, 0.0), (0.345, 0.030, 0.255), 0.02), box((0, 0.055, 0), (0.310, 0.022, 0.235), 0.02)), col=JADE, mat='jade', w=soft([('chest', half((0, 0.24, 0), (0, 1, 0))), ('spine', ball((0, 0.12, 0), 0.05))], 0.1), tris=200, h=0.014, far=0.3, dens=0.15, ao=0.2)
# a carved spiral on the chest, front and back, in jade
def spiral(c, face_, r, up=(0, 1, 0)):
    R = frame(face_, up); return tube([v3(c) + R @ v3(r * (1 - 0.82 * t) * math.cos(t * 11.5), r * (1 - 0.82 * t) * math.sin(t * 11.5), 0) for t in np.linspace(0, 1, 26)], 0.016, n=52)
m.part('sign', spiral((0, 0.465, 0.310), (0, 0.06, 1), 0.105).u(spiral((0, 0.470, -0.310), (0, 0.06, -1), 0.135), 0.0), col=JADE, mat='jade', w=rigid('chest'), tris=560, h=0.010, far=0.18, dens=0.2, ao=0.2)
# ---------------------------------------------------------------- shoulders and arms
aL, wL = norm(b.E - b.S), norm(b.W - b.E)
m.part('shoulder L', block(b.S + v3(0.105, 0.060, -0.03), (0.215, 0.185, 0.220), 0.100, (0.05, 0.1, -0.16), 8), w=rigid('armL'), tris=560, h=0.016, far=0.22, dens=0.65, **kw)
s2, w2 = right(block(b.S + v3(0.075, 0.020, -0.02), (0.190, 0.160, 0.200), 0.095, (0.02, -0.1, -0.30), 11), rigid('armL')); m.part('shoulder R', s2, w=w2, tris=520, h=0.016, far=0.22, dens=0.65, **kw)
Rf = frame(wL); m.part('forearm', block((b.E + b.W) / 2 - wL * 0.015, (0.110, 0.105, 0.135), 0.060, Rf, 14, 0.7), w=rigid('foreL'), tris=400, h=0.013, far=0.2, mirror=True, dens=0.5, **kw)
m.part('jade joints', union(ball(b.E, 0.080), ball(b.W, 0.060), cap(b.S, b.E, 0.070)), col=JADE, mat='jade', w=soft([('armL', cap(b.S, b.E, 0.05)), ('foreL', cap(b.E, b.W, 0.04))], 0.02), tris=260, h=0.014, far=0.2, mirror=True, dens=0.12, ao=0.2)
# ---------------------------------------------------------------- the head: one low boulder with a heavy brow
HC = v3(0, 0.840, 0.175)
hd = box(HC, (0.265, 0.190, 0.220), 0.105).u(box(HC + v3(0, 0.070, 0.180), (0.215, 0.046, 0.062), 0.040, (0.12, 0, 0)), 0.03).u(box(HC + v3(0, -0.130, 0.125), (0.185, 0.062, 0.115), 0.052), 0.05).u(box(HC + v3(0, -0.018, 0.225), (0.044, 0.058, 0.040), 0.026), 0.02)
hd = hd.cut(ball(HC + v3(0.108, 0.002, 0.250), (0.070, 0.050, 0.055)).sym(), 0.02).disp(rough_(0.55, 17), 0.02)
def hcol(P, N): c = stone_col(P, N); q = P - HC; return mixc(c, lin(STONE_D) * 0.5, 0.75 * (np.hypot((np.abs(q[:, 0]) - 0.108) / 0.074, (q[:, 1] - 0.004) / 0.050) < 1) * (q[:, 2] > 0.1))
m.part('head', hd, col=hcol, mat='stone', role='face', w=rigid('head'), tris=1300, h=0.0125, dens=0.95, bump=bump, ao=0.55, ao_tint='#4a4636', neps=0.006)
# ---------------------------------------------------------------- the nest and its owner
NC = HC + v3(-0.02, 0.215, -0.035)
tw = lambda P: 0.016 * np.abs(np.sin(np.arctan2(P[:, 0] - NC[0], P[:, 2] - NC[2]) * 7 + P[:, 1] * 150)) + 0.010 * noise(P, 40)
m.part('nest', ring(NC, 0.135, 0.046, flat=1.0).disp(tw, 0.03).u(union(*[cap(NC + v3(0.17 * math.sin(a), 0.0, 0.17 * math.cos(a)), NC + v3(0.235 * math.sin(a + 0.35), 0.055 * math.cos(a * 3), 0.235 * math.cos(a + 0.35)), 0.009, 0.005) for a in np.arange(7) * 0.9]), 0.005), col=lambda P, N: mixc(lin('#5a3a1c'), lin('#d8a860'), np.clip(tw(P) / 0.022, 0, 1)), mat='twig', w=rigid('head'), tris=620, h=0.0095, far=0.18, dens=0.5)
m.bone('bird', 'head', NC + v3(0, 0.01, 0)); m.bone('wingL', 'bird', NC + v3(0.09, 0.10, 0)); m.bone('wingR', 'bird', NC + v3(-0.09, 0.10, 0)); BC = NC + v3(0, 0.100, 0.005)
bird = ball(BC, (0.105, 0.100, 0.112)).u(ball(BC + v3(0, 0.095, 0.035), (0.080, 0.076, 0.078)), 0.03).u(tube([BC + v3(0, 0.02, -0.08), BC + v3(0, 0.055, -0.16), BC + v3(0, 0.10, -0.215)], [0.030, 0.034, 0.018], n=8, flat=0.5), 0.02).u(union(*[lock([BC + v3(0, 0.155, 0.02), BC + v3(dx, 0.205, 0.0), BC + v3(dx * 2.2, 0.245, -0.03)], 0.017, 0.8) for dx in (-0.015, 0.005, 0.025)]), 0.008)
def bcol(P, N):
    q = P - BC; c = mixc(lin(BIRD), lin('#fff0c8'), sstep(0.075, 0.045, np.hypot(q[:, 0], q[:, 1] - 0.005)) * (q[:, 2] > 0.03)); e = np.hypot(np.abs(q[:, 0]) - 0.040, q[:, 1] - 0.112); f = q[:, 2] > 0.05; c = mixc(c, lin('#ffffff'), ((e < 0.024) & f).astype(f32)); return mixc(c, lin('#20140e'), ((e < 0.014) & f).astype(f32))
m.part('bird', bird, col=bcol, mat='bird', w=rigid('bird'), tris=700, h=0.0075, far=0.25, dens=1.0, nmap=False)
m.part('beak', cap(BC + v3(0, 0.092, 0.105), BC + v3(0, 0.082, 0.150), 0.020, 0.004), col='#ffd23a', mat='beak', w=rigid('bird'), tris=70, h=0.006, far=0, dens=0.5)
m.part('wing', tube([BC + v3(0.088, 0.030, 0.03), BC + v3(0.118, 0.005, -0.03), BC + v3(0.105, -0.010, -0.10)], [0.020, 0.044, 0.010], n=8, flat=0.4, up=(1, 0.2, 0)), col='#e0603c', mat='bird', w=rigid('wingL'), tris=130, h=0.008, far=0, mirror=True, dens=0.5)
# ---------------------------------------------------------------- ferns on the left shoulder
fr = []; FO = b.S + v3(0.09, 0.225, -0.03)
for i, (a, L, u) in enumerate(((0.2, 0.30, 0.20), (1.25, 0.28, 0.16), (2.3, 0.32, 0.22), (3.35, 0.27, 0.25), (4.4, 0.29, 0.17), (5.4, 0.25, 0.23), (0.9, 0.16, 0.30))):
    o = v3(math.sin(a), 0, math.cos(a)); ts = [FO, FO + o * L * 0.30 + v3(0, u * 0.80, 0), FO + o * L * 0.75 + v3(0, u * 1.0, 0), FO + o * L * 1.20 + v3(0, u * 0.62, 0), FO + o * L * 1.42 + v3(0, u * 0.18, 0)]
    fr.append(Strand(ts, [0.012, 0.050, 0.064, 0.040, 0.0], flat=0.16, up=[(0, 1, 0), v3(0, 1, 0) - o * 0.6, (0, 1, 0), v3(0, 1, 0) + o * 0.6, v3(0, 1, 0) + o], lobes=2, deep=0.30, per=3, n=9, id=i))
FN = Locks(*fr)
def fern_col(P, N, A):
    """leaflets left and right of a pale rib"""
    x = np.cos(A[:, 3] * 2 * math.pi); lf = np.abs(np.sin((A[:, 0] * 11 - np.abs(x) * 0.8) * math.pi)); c = mixc(lin('#1f6a2c'), lin('#8fdc48'), sstep(0.15, 0.8, lf) * (0.55 + 0.45 * A[:, 0])); return mixc(c, lin('#d8f08a'), 0.8 * (np.abs(x) < 0.10))
m.bone('fern', 'armL', FO); m.part('ferns', None, **FN.part, col=fern_col, mat='fern', w=lambda P, A: rigid('fern')(P), far=0.35, dens=0.45, ao=0.6)
# ---------------------------------------------------------------- legs, feet, hands
m.part('thigh', block((b.H + b.K) / 2, (0.125, 0.125, 0.150), 0.065, frame(b.K - b.H), 21, 0.7), w=rigid('legL'), tris=240, h=0.016, far=0.2, mirror=True, dens=0.4, **kw)
m.part('shin', block((b.K + b.A) / 2 + v3(0, 0.0, 0.0), (0.115, 0.115, 0.140), 0.060, frame(b.A - b.K), 23, 0.7), w=rigid('shinL'), tris=240, h=0.016, far=0.2, mirror=True, dens=0.4, **kw)
m.part('knee', ball(b.K, 0.075).u(cap(b.H, b.A, 0.04), 0.01), col=JADE, mat='jade', w=rigid('shinL'), tris=100, h=0.016, far=0, mirror=True, dens=0.1, ao=0.2)
up_, so_, BR = boot(b, 1.55, tall=0.02); m.part('foot', up_.disp(rough_(0.6, 31), 0.02), w=rigid('footL'), tris=260, h=0.015, far=0.2, mirror=True, dens=0.4, **kw)
hands(m, b, 'stone', lambda P, N: stone_col(P, N * v3(1, 0.72, 1)), k=1.72, finger=0.030, fingers=3, thick=1.05, cuff=0.056, tris=560, open_tris=380, h=0.009, dens=0.6, bump=bump, ao=0.55, ao_tint='#4a4636')

m.extras.update(top=[0, 1.50, 0], portrait=dict(y=0.26, dist=4.4),
    face=dict(kind='eyes', eye=dict(x=0.108, y=float(HC[1] + 0.002 - b.head[1]), rx=0.050, ry=0.036, iris=JADE, iris2='#d8fff0', ring='#1f9a78', pupil='#0a3a33', white='#0c2a24', line='#2c2a22', lash=0.0, size=1.0, glow=0.75, shine=0.8, pup=0.75), brow=dict(y=0.08, len=0.05, w=0.0),
              mouth=dict(y=float(HC[1] - 0.128 - b.head[1]), w=0.105, line='#2c2a22', inside='#1c3a30', teeth='#d8d0b8', tongue='#5cbf9a', tooth=0.8), skin=STONE, lid='#8f8876', moods=dict(normal=dict(m=-0.05), happy=dict(ob=0.4, ot=0.0, m=0.7), laugh=dict(ob=0.7), all=dict(bu=0))),
    chains=[dict(bones=['bird'], k=90, c=3.5, inertia=0.7, wind=0.12, flutter=0.10, sway=0.08), dict(bones=['wingL'], k=120, c=3, inertia=1.0, wind=0, flutter=0.55, sway=0.1), dict(bones=['wingR'], k=120, c=3, inertia=1.0, wind=0, flutter=0.55, sway=0.1), dict(bones=['fern'], k=70, c=4, inertia=0.5, wind=0.14, flutter=0.08, sway=0.05)], style='goro')

if __name__ == '__main__': finish(m, q=78)
