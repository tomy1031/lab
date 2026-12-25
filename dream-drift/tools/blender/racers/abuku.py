"""tools/blender/racers/abuku.py — Captain Abuku: a tiny goldfish with a captain's
cap drives a big old diving suit from inside its helmet. The bone 'head' IS the fish, so every look, nod and jolt moves the fish.
    python tools/blender/racers/abuku.py [--draft] [--data] [--out=file.glb]"""
from common import *

m = Model('abuku')
CANVAS, CANVAS_D, COPPER, COPPER_D, CORAL, CORAL_L, NAVY, GOLD, RUB, TEAL = '#f3ead6', '#cdb98e', '#e0954a', '#8a4a20', '#f23a00', '#ffd27a', '#22336b', '#ffcf4a', '#5a4638', '#3fc4c0'
m.mat('canvas', rough=0.9, cloth=0.7); m.mat('copper', rough=0.30, metal=0.85, coat=0.3); m.mat('fish', rough=0.32, sss=0.5, coat=0.35, glow=0.26); m.mat('rubber', rough=0.7); m.mat('glass', rough=0.03, coat=1.0); m.mat('water', rough=0.05, coat=0.6, sss=0.5); m.mat('cap', rough=0.8, cloth=0.5, glow=0.18); m.mat('lens', rough=0.05, coat=1)

GC, GR = v3(0, 0.900, 0.010), 0.385                                                      # the globe
b = Body(m, spine=0.12, chest=0.27, neck=0.56, head=GC[1] - 0.03, z=0.0, shoulder=(0.265, 0.425, 0.0), arm=(0.31, 0.29), elbow=(1.0, -0.4, -0.15), angle=1.2, wrist=(-0.015, 0.07, 0.12), hip=(0.14, 0.0, 0.06), leg=(0.36, 0.40), knee=(0.3, 1, 0.1))
b.head = m.bpos('head')
# ---------------------------------------------------------------- the suit: padded canvas with rubber joints
tors = ball((0, 0.215, -0.02), (0.350, 0.270, 0.300)).u(ball((0, 0.40, 0.0), (0.300, 0.140, 0.240)), 0.08)
puff = lambda s0, d, L=0.105: (lambda P: 0.016 * np.abs(np.sin(((P - s0) @ d) * math.pi / L)) ** 0.6)
aL, wL = norm(b.E - b.S), norm(b.W - b.E)
slv = cap(b.S, b.E, 0.118, 0.110).disp(puff(b.S, aL), 0.02).u(cap(b.E, b.W - wL * 0.07, 0.110, 0.088).disp(puff(b.E, wL), 0.02), 0.02)
def ccol(P, N):
    c = lin(CANVAS) * (0.92 + 0.10 * noise(P, 70)[:, None]); ax = np.abs(P[:, 0]); y = P[:, 1]; seam = (np.abs(y - 0.19) < 0.004) & (ax < 0.36) & (tors(P) < 0.03); c = mixc(c, lin(CANVAS_D), seam.astype(f32)); dash = (np.abs(np.abs(y - 0.19) - 0.013) < 0.0026) & (((np.arctan2(P[:, 0], P[:, 2]) * 13) % 1) < 0.55) & (ax < 0.36); return mixc(c, lin(COPPER_D), 0.7 * dash)
def bw(P):
    A = v3(-1, 1, 1); t = soft([('t', tors), ('armL', cap(b.S, b.E, 0.11)), ('foreL', cap(b.E, b.W, 0.1)), ('armR', cap(b.S * A, b.E * A, 0.11)), ('foreR', cap(b.E * A, b.W * A, 0.1))], 0.028)(P); x = t.pop('t'); y = P[:, 1]; k = sstep(0.12, 0.36, y); h = sstep(0.16, 0.03, y); t['chest'] = x * k; t['hips'] = x * (1 - k) * h; t['spine'] = x * (1 - k) * (1 - h); return t
m.part('suit', tors.disp(lambda P: 0.012 * np.abs(np.sin(P[:, 1] * 17)) ** 0.7, 0.02).u(slv.sym(), 0.05), col=ccol, mat='canvas', w=bw, tris=1400, h=0.013, far=0.16, ao_tint='#9a7a4a', dens=0.8)
m.part('cuffs', ring(b.W - wL * 0.062, 0.082, 0.026, wL, 1.2), col=RUB, mat='rubber', w=rigid('foreL'), tris=200, h=0.009, far=0.15, mirror=True, dens=0.4)
m.part('belt', ring((0, 0.085, -0.02), 0.318, 0.026, flat=1.7).at(scale=1), col=RUB, mat='rubber', w=rigid('hips'), tris=300, h=0.011, far=0.15, dens=0.4)
m.part('weights', union(box((0.14, 0.085, 0.300), (0.052, 0.044, 0.026), 0.014, (0, 0.42, 0)), box((0.300, 0.085, 0.150), (0.052, 0.044, 0.026), 0.014, (0, 1.15, 0))).sym(), col=COPPER, mat='copper', w=rigid('hips'), tris=300, h=0.010, far=0.1, dens=0.4)
# ---------------------------------------------------------------- collar, helmet frame, glass, water
bolts = lambda R, y, n, r: union(*[ball((R * math.sin(a), y, R * math.cos(a) + 0.01), r) for a in np.arange(n) * 2 * math.pi / n])
col_ = lathe([(0.225, 0.470), (0.340, 0.470), (0.352, 0.500), (0.330, 0.535), (0.300, 0.580), (0.292, 0.615), (0.250, 0.615), (0.230, 0.54)], (0, 0, 0.0), rnd=0.008).u(bolts(0.318, 0.528, 10, 0.019), 0.004)
hz = norm(v3(0, -0.12, -0.99))                                                      # a copper frame: one hoop over the ears, one from front to back behind the crown, a band low round the globe
hoop = ring(GC, GR + 0.006, 0.019, norm(v3(0, 0.0, 1.0)), 1.5).u(ring(GC, GR + 0.006, 0.017, (1, 0, 0), 1.5) & half(GC + v3(0, 0, -0.02), (0, 0, 1)), 0.01).u(lathe([(0.300, -0.246), (0.322, -0.246), (0.352, -0.190), (0.346, -0.176), (0.322, -0.200)], GC, rnd=0.006), 0.006)
valve = cyl(GC + v3(0, GR - 0.01, -0.03), GC + v3(0, GR + 0.055, -0.035), 0.062, 0.052, 0.012).u(cyl(GC + v3(0, GR + 0.05, -0.035), GC + v3(0, GR + 0.075, -0.035), 0.080, 0.080, 0.010), 0.004)
knobs = union(*[ball(GC + v3(sx * (GR + 0.022), 0.0, 0), (0.026, 0.046, 0.046)) for sx in (1, -1)])
def cop(P, N): n = fbm(P, 11, 3, 2); c = mixc(lin(COPPER), lin(COPPER_D), 0.55 * sstep(0.55, 0.8, n)); return mixc(c, lin('#5fae9a'), 0.45 * sstep(0.66, 0.85, fbm(P, 15, 3, 8)))
hw = lambda P: {'chest': np.ones(len(P), f32)}
m.part('collar', col_, col=cop, mat='copper', w=hw, tris=760, h=0.010, far=0.16, dens=0.6)
m.part('helmet', hoop.u(valve, 0.015).u(knobs, 0.01), col=cop, mat='copper', w=hw, tris=1050, h=0.0105, far=0.18, dens=0.6, ao=0.8)
m.part('globe', ball(GC, GR - 0.002), col='#cfeeff', mat='glass', role='glass', w=hw, tris=560, h=0.022, far=0, solid=False, nmap=False, dens=0.12, keep=lambda C: C[:, 1] > GC[1] - 0.27)
m.bone('water', 'chest', GC); WL = GC[1] - 0.085
circ = lambda r, n=28: np.stack([np.cos(np.arange(n) * 2 * math.pi / n), np.sin(np.arange(n) * 2 * math.pi / n)], 1).astype(f32) * r
WR = GR - 0.024; wy = [-0.96, -0.86, -0.68, -0.46, (WL - GC[1]) / WR]; wat = loft([circ(WR * math.sqrt(1 - y * y)) for y in wy] + [circ(WR * 0.86), circ(WR * 0.5)], [WR * y for y in wy] + [WL - GC[1] - 0.006, WL - GC[1] - 0.008], GC, axis=(0, 1, 0), up=(0, 0, 1))
m.part('water', None, mesh=wat, col=lambda P, N: mixc(lin(TEAL), lin('#e8ffff'), (P[:, 1] > WL - 0.012) * (0.30 + 0.70 * sstep(WR * 0.86, WR * 0.94, np.hypot(P[:, 0] - GC[0], P[:, 2] - GC[2])))), mat='water', role='glass', w=lambda P: {'water': sstep(-0.30, -0.10, P[:, 1] - GC[1]), 'chest': 1 - sstep(-0.30, -0.10, P[:, 1] - GC[1])}, far=0, solid=False, nmap=False, dens=0.3)
# ---------------------------------------------------------------- the captain
F = v3(0, GC[1] + 0.005, 0.065)
fish = ball(F, (0.205, 0.190, 0.200)).u(ball(F + v3(0, -0.050, 0.120), (0.130, 0.092, 0.098)), 0.06).u(ball(F + v3(0, -0.005, -0.15), (0.105, 0.125, 0.12)), 0.07).u(ball(F + v3(0.098, 0.050, 0.120), (0.082, 0.090, 0.066)).sym(), 0.04)
scale_ = lambda P: seams(P * v3(1, 1.1, 1), 17, 3)
def fcol(P, N):
    q = P - F; back_ = sstep(0.06, -0.04, q[:, 2]); c = mixc(lin(CORAL), lin('#ff6a10'), sstep(0.10, -0.06, q[:, 1])); c = mixc(c, lin('#fff0cf'), 0.95 * sstep(0.135, 0.085, np.hypot(q[:, 0], (q[:, 1] + 0.085) * 1.15)) * sstep(0.05, 0.10, q[:, 2]))
    c = mixc(c, lin('#ff8a2a'), 0.45 * sstep(0.10, 0.45, scale_(P)) * back_); c = mixc(c, lin('#c42a06'), 0.55 * sstep(0.07, 0.01, scale_(P)) * back_)          # scales on the back only
    c = mixc(c, lin('#fff4e2'), sstep(0.050, 0.038, np.hypot(q[:, 0] - 0.09, q[:, 2] + 0.12) * 0.8) * (q[:, 1] > 0.02)); return mixc(c, lin('#ff6f7e'), 0.85 * np.exp(-(((np.abs(q[:, 0]) - 0.150) / 0.036) ** 2 + ((q[:, 1] + 0.052) / 0.026) ** 2)) * (q[:, 2] > 0.04))
m.part('fish', fish, col=fcol, mat='fish', role='face', w=rigid('head'), tris=1200, h=0.009, dens=1.1, ao=0.25)
m.bone('tail0', 'head', F + v3(0, 0.0, -0.20)); m.bone('tail1', 'tail0', F + v3(0, 0.02, -0.27)); m.bone('finL', 'head', F + v3(0.18, -0.04, 0.02)); m.bone('finR', 'head', F + v3(-0.18, -0.04, 0.02))
rays_ = lambda A: 0.5 + 0.5 * np.sin(A[:, 3] * 2 * math.pi * 7)
finc = lambda P, N, A: mixc(mixc(lin(CORAL), lin('#ffb43c'), sstep(0.25, 0.75, A[:, 0])), lin('#fff2d0'), 0.75 * sstep(0.62, 1.0, A[:, 0]) + 0.10 * rays_(A))
sail = lambda pts, r, up_, **kw: Strand([F + v3(p) for p in pts], r, flat=0.20, up=up_, lobes=5, deep=0.22, per=2, **kw)
tail = Locks(*[sail(q, [0.03, 0.062, 0.070, 0.040, 0.0], (1, 0, 0), n=8) for q in ([(0, 0.0, -0.17), (0, 0.055, -0.225), (0.01, 0.130, -0.255), (0.02, 0.200, -0.235), (0.02, 0.240, -0.195)], [(0, 0.0, -0.17), (0.02, -0.045, -0.230), (0.05, -0.095, -0.265), (0.08, -0.150, -0.265), (0.10, -0.190, -0.240)], [(0, 0.0, -0.17), (-0.02, -0.040, -0.230), (-0.06, -0.080, -0.265), (-0.10, -0.130, -0.265), (-0.13, -0.165, -0.235)])])
m.part('tail', None, **tail.part, col=finc, mat='fish', w=lambda P, A: strand(['tail0', 'tail1'], [F + v3(0, 0, -0.18), F + v3(0, 0, -0.30)], root='head')(P), far=0.4, dens=0.5, ao=0.2)
fin = sail([(0.150, -0.045, 0.045), (0.215, -0.070, 0.050), (0.275, -0.075, 0.030), (0.315, -0.045, 0.000)], [0.022, 0.060, 0.058, 0.0], (0, 0.4, 1), n=7)
m.part('fin', None, **fin.part, col=finc, mat='fish', w=lambda P, A: rigid('finL')(P), far=0.4, mirror=True, dens=0.5, ao=0.2)
wh = tube([F + v3(0.030, -0.070, 0.214), F + v3(0.088, -0.052, 0.222), F + v3(0.150, -0.082, 0.190), F + v3(0.196, -0.052, 0.160), F + v3(0.196, -0.018, 0.152)], [0.017, 0.022, 0.017, 0.012, 0.007], n=14)       # a captain's moustache
m.part('barbel', wh, col='#a82a08', mat='fish', w=rigid('head'), tris=150, h=0.0065, far=0, mirror=True, dens=0.4, ao=0.2)
CP = F + v3(0.020, 0.196, 0.030); cR = euler(-0.16, 0, -0.14); K = 1.42
cap_ = cyl((0, -0.022 * K, 0), (0, 0.022 * K, 0), 0.080 * K, 0.082 * K, 0.006).u(ball((0, 0.045 * K, -0.005), (0.116 * K, 0.034 * K, 0.108 * K)), 0.015).at(CP, cR)
peak_ = (ball((0, -0.020 * K, 0.070 * K), (0.080 * K, 0.015 * K, 0.068 * K)) & half((0, 0, 0.040 * K), (0, 0, -1))).at(CP, cR)
m.part('cap', cap_ | peak_, col=lambda P, N: _cap(P), mat='cap', w=rigid('head'), tris=460, h=0.007, far=0.3, dens=0.9, ao=0.3)
def _cap(P):
    q = (P - CP) @ cR / K; c = np.tile(lin('#ffffff'), (len(P), 1)); c = mixc(c, lin(NAVY), (q[:, 1] < 0.020).astype(f32)); c = mixc(c, lin(GOLD), (np.abs(q[:, 1] - 0.018) < 0.0045).astype(f32)); u = np.stack([q[:, 0], q[:, 1] - 0.046], 1)
    an = np.minimum(np.minimum(np.maximum(np.abs(u[:, 0]) - 0.0032, np.abs(u[:, 1]) - 0.017), np.maximum(np.abs(u[:, 0]) - 0.010, np.abs(u[:, 1] - 0.008) - 0.003)), np.maximum(np.abs(np.hypot(u[:, 0], u[:, 1] + 0.002) - 0.0145) - 0.0035, u[:, 1] + 0.004)); an = np.minimum(an, np.abs(np.hypot(u[:, 0], u[:, 1] - 0.020) - 0.005) - 0.002)
    return mixc(c, lin('#d89a1c'), ((an < 0) & (q[:, 2] > 0.04)).astype(f32))                                          # an anchor
# ---------------------------------------------------------------- periscope, boots, gloves
PS = [v3(-0.300, 0.50, -0.130), v3(-0.415, 0.72, -0.150), v3(-0.430, 1.05, -0.150), v3(-0.430, 1.36, -0.145), v3(-0.430, 1.445, -0.085), v3(-0.430, 1.450, 0.030)]
per = tube(PS, [0.034, 0.034, 0.034, 0.034, 0.038, 0.046], n=30).u(cyl((-0.430, 1.450, -0.01), (-0.430, 1.450, 0.075), 0.060, 0.066, 0.010), 0.006).u(ring((-0.430, 1.02, -0.150), 0.036, 0.016), 0.004)
m.part('periscope', per, col=lambda P, N: mixc(cop(P, N), lin(GOLD), (np.abs(P[:, 1] - 1.02) < 0.02).astype(f32)), mat='copper', w=rigid('chest'), tris=560, h=0.010, far=0.3, dens=0.45)
m.part('scope lens', ball((-0.430, 1.450, 0.070), (0.050, 0.050, 0.020)), col='#59e0ff', mat='lens', w=rigid('chest'), tris=70, h=0.009, far=0.3, dens=0.4)
lg = cap(b.H, b.K, 0.125, 0.112).u(cap(b.K, b.A, 0.112, 0.095), 0.03).disp(lambda P: 0.012 * np.abs(np.sin(P[:, 2] * 20)), 0.02)
m.part('leg', lg, col=ccol, mat='canvas', w=b.leg_w(), tris=320, h=0.014, far=0.16, mirror=True, dens=0.4)
up_, so_, BR = boot(b, 1.42, tall=0.05); m.part('boot', up_ | so_, col=lambda P, N: mixc(lin(RUB), lin(COPPER), ((((P - b.A) @ BR)[:, 2] > 0.15) | (((P - b.A) @ BR)[:, 1] < -0.095)).astype(f32)), mat='rubber', w=rigid('footL'), tris=340, h=0.012, far=0.18, mirror=True, dens=0.4)
hands(m, b, 'rubber', '#8a5a3a', k=1.22, finger=0.027, fingers=3, thick=1.1, tris=520, open_tris=340, h=0.0065, dens=0.6)

m.extras.update(top=[0, 1.45, 0], portrait=dict(y=0.05, dist=3.8),
    glass=dict(opacity=0.07, env=0.6),
    face=dict(kind='eyes', eye=dict(x=0.100, y=float(F[1] + 0.052 - b.head[1]), rx=0.068, ry=0.078, iris='#2a62d8', iris2='#8fe4ff', ring='#10206a', pupil='#0c1030', line='#7a1c08', lash=0.0, size=0.86, shine=1.2, pup=1.1), brow=dict(y=0.094, len=0.046, w=0.022, color='#a82a08', taper=0.2),
              mouth=dict(y=float(F[1] - 0.098 - b.head[1]), w=0.050, line='#9a2c14', inside='#7a1626', teeth='#ffffff'), skin=CORAL, lid='#ff8a4a', moods=dict(normal=dict(m=0.55, sk=0.3, bt=0.45, br=0.5, tl=0.95, tr=0.95, cut=0.95, slant=0.08), sad=dict(ts=0.6))),
    chains=[dict(bones=['tail0', 'tail1'], k=40, c=3.0, inertia=0.8, wind=0, flutter=0.35, sway=0.25), dict(bones=['finL'], k=60, c=4, inertia=0.7, wind=0, flutter=0.4, sway=0.3), dict(bones=['finR'], k=60, c=4, inertia=0.7, wind=0, flutter=0.4, sway=0.3), dict(bones=['water'], k=50, c=2.2, inertia=0.5, wind=0, flutter=0.02, sway=0.02, max=0.42, up=True)], style='abuku')

if __name__ == '__main__': finish(m)
