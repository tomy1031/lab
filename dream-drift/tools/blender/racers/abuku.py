"""tools/blender/racers/abuku.py — BLOCKOUT (final proportions, pose, colours). Captain Abuku: a tiny goldfish with a captain's
cap drives a big old diving suit from inside its helmet. The bone 'head' IS the fish, so every look, nod and jolt moves the fish.
    python tools/blender/racers/abuku.py [--draft] [--data] [--out=file.glb]"""
from common import *

m = Model('abuku', normal=512, ss=1)
CANVAS, CANVAS_D, COPPER, COPPER_D, CORAL, CORAL_L, NAVY, GOLD, RUB, TEAL = '#f3ead6', '#cdb98e', '#e0954a', '#8a4a20', '#ff6a3d', '#ffd9a0', '#22336b', '#ffcf4a', '#5a4638', '#3fc4c0'
m.mat('canvas', rough=0.9, cloth=0.7); m.mat('copper', rough=0.30, metal=0.85, coat=0.3); m.mat('fish', rough=0.32, sss=0.6, coat=0.6); m.mat('rubber', rough=0.7); m.mat('glass', rough=0.03, coat=1.0); m.mat('water', rough=0.05, coat=0.6, sss=0.5); m.mat('cap', rough=0.8, cloth=0.5); m.mat('lens', rough=0.05, coat=1)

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
m.part('suit', tors.disp(lambda P: 0.012 * np.abs(np.sin(P[:, 1] * 17)) ** 0.7, 0.02).u(slv.sym(), 0.05), col=ccol, mat='canvas', w=bw, tris=1700, h=0.013, far=0.16, ao_tint='#9a7a4a', dens=0.8)
m.part('cuffs', ring(b.W - wL * 0.055, 0.074, 0.021, wL, 1.2), col=RUB, mat='rubber', w=rigid('foreL'), tris=200, h=0.009, far=0.15, mirror=True, dens=0.4)
m.part('belt', ring((0, 0.085, -0.02), 0.318, 0.026, flat=1.7).at(scale=1), col=RUB, mat='rubber', w=rigid('hips'), tris=300, h=0.011, far=0.15, dens=0.4)
m.part('weights', union(box((0.14, 0.085, 0.300), (0.052, 0.044, 0.026), 0.014, (0, 0.42, 0)), box((0.300, 0.085, 0.150), (0.052, 0.044, 0.026), 0.014, (0, 1.15, 0))).sym(), col=COPPER, mat='copper', w=rigid('hips'), tris=300, h=0.010, far=0.1, dens=0.4)
# ---------------------------------------------------------------- collar, helmet frame, glass, water
bolts = lambda R, y, n, r: union(*[ball((R * math.sin(a), y, R * math.cos(a) + 0.01), r) for a in np.arange(n) * 2 * math.pi / n])
col_ = lathe([(0.225, 0.470), (0.340, 0.470), (0.352, 0.500), (0.330, 0.535), (0.300, 0.580), (0.292, 0.615), (0.250, 0.615), (0.230, 0.54)], (0, 0, 0.0), rnd=0.008).u(bolts(0.318, 0.528, 10, 0.019), 0.004)
backS = (ball(GC, GR + 0.012) - ball(GC, GR - 0.012)).cut(half(GC + v3(0, 0, -0.09), (0, -0.30, -0.95)), 0.012)
hoop = ring(GC, GR + 0.006, 0.020, (0, 0.95, -0.30) if False else norm(v3(0, -0.30, -0.95))).u(ring(GC + v3(0, 0, 0), GR + 0.004, 0.016, (1, 0, 0)) & half(GC + v3(0, 0.12, 0), (0, -1, 0)), 0.01)
valve = cyl(GC + v3(0, GR - 0.01, -0.03), GC + v3(0, GR + 0.055, -0.035), 0.062, 0.052, 0.012).u(cyl(GC + v3(0, GR + 0.05, -0.035), GC + v3(0, GR + 0.075, -0.035), 0.080, 0.080, 0.010), 0.004)
port = ring(GC + v3(0, 0.02, -(GR + 0.006)), 0.105, 0.020, (0, 0, 1))
def cop(P, N): n = fbm(P, 11, 3, 2); c = mixc(lin(COPPER), lin(COPPER_D), 0.55 * sstep(0.55, 0.8, n)); return mixc(c, lin('#5fae9a'), 0.45 * sstep(0.66, 0.85, fbm(P, 15, 3, 8)))
hw = lambda P: {'chest': np.ones(len(P), f32)}
m.part('collar', col_, col=cop, mat='copper', w=hw, tris=760, h=0.010, far=0.16, dens=0.6)
m.part('helmet', backS.u(hoop, 0.01).u(valve, 0.015).u(port, 0.01), col=cop, mat='copper', w=hw, tris=1350, h=0.0115, far=0.18, dens=0.6, ao=0.8)
m.part('port', ball(GC + v3(0, 0.02, -(GR - 0.005)), (0.10, 0.10, 0.022)), col='#1f6f86', mat='lens', w=hw, tris=90, h=0.012, far=0.3, dens=0.4)
m.part('globe', ball(GC, GR - 0.002), col='#cfeeff', mat='glass', role='glass', w=hw, tris=420, h=0.022, far=0, solid=False, nmap=False, dens=0.12, keep=lambda C: (C - GC) @ norm(v3(0, 0.30, 0.95)) > -0.10)
m.bone('water', 'chest', GC); WL = GC[1] + 0.055
wat = ball(GC, GR - 0.026) & half((0, WL, 0), (0, 1, 0))
m.part('water', wat, col=lambda P, N: mixc(lin(TEAL), lin('#e8ffff'), ((P[:, 1] > WL - 0.006)).astype(f32) * 0.7), mat='water', role='glass', w=lambda P: {'water': sstep(-0.30, 0.02, P[:, 1] - GC[1]), 'chest': 1 - sstep(-0.30, 0.02, P[:, 1] - GC[1])}, tris=420, h=0.022, far=0, solid=False, nmap=False, dens=0.15)
# ---------------------------------------------------------------- the captain
F = v3(0, GC[1] - 0.035, 0.080)
fish = ball(F, (0.158, 0.146, 0.165)).u(ball(F + v3(0, -0.035, 0.105), (0.098, 0.074, 0.080)), 0.05).u(ball(F + v3(0, 0.0, -0.12), (0.085, 0.10, 0.10)), 0.06)
def fcol(P, N):
    q = P - F; c = mixc(lin(CORAL), lin(CORAL_L), sstep(-0.02, -0.10, q[:, 1])); c = mixc(c, lin('#fff4e2'), 0.85 * sstep(0.085, 0.055, np.hypot(q[:, 0], q[:, 1] + 0.045)) * (q[:, 2] > 0.08))
    sc = np.minimum(cells(P * v3(1, 1.1, 1), 24, 3)[0], 1); c = mixc(c, lin('#d83c1c'), 0.45 * sstep(0.55, 0.8, sc) * (q[:, 2] < 0.02)); return mixc(c, lin('#ff8f86'), 0.6 * np.exp(-(((np.abs(q[:, 0]) - 0.105) / 0.03) ** 2 + ((q[:, 1] + 0.045) / 0.022) ** 2)) * (q[:, 2] > 0.04))
m.part('fish', fish, col=fcol, mat='fish', role='face', w=rigid('head'), tris=900, h=0.008, dens=1.1, ao=0.35)
m.bone('tail0', 'head', F + v3(0, 0.0, -0.17)); m.bone('tail1', 'tail0', F + v3(0, 0.02, -0.24)); m.bone('finL', 'head', F + v3(0.14, -0.03, 0.02)); m.bone('finR', 'head', F + v3(-0.14, -0.03, 0.02))
fr = lambda P: 0.004 * np.abs(np.sin(P[:, 1] * 90))
tail = union(tube([F + v3(0, 0, -0.15), F + v3(0, 0.07, -0.22), F + v3(0, 0.135, -0.27)], [0.03, 0.045, 0.012], flat=0.35, up=(1, 0, 0)), tube([F + v3(0, 0, -0.15), F + v3(0, -0.06, -0.22), F + v3(0, -0.115, -0.26)], [0.03, 0.045, 0.012], flat=0.35, up=(1, 0, 0)))
m.part('tail', tail, col=lambda P, N: mixc(lin(CORAL), lin(CORAL_L), sstep(-0.19, -0.27, P[:, 2] - F[2])), mat='fish', w=strand(['tail0', 'tail1'], [F + v3(0, 0, -0.16), F + v3(0, 0, -0.28)], root='head'), tris=240, h=0.007, far=0.0, dens=0.5, ao=0.3)
fin = tube([F + v3(0.13, -0.04, 0.03), F + v3(0.195, -0.055, 0.02), F + v3(0.245, -0.030, -0.01)], [0.020, 0.042, 0.010], flat=0.3, up=(0, 0.4, 1))
m.part('fin', fin, col=lambda P, N: mixc(lin(CORAL), lin(CORAL_L), sstep(0.16, 0.24, P[:, 0])), mat='fish', w=rigid('finL'), tris=130, h=0.007, far=0, mirror=True, dens=0.5, ao=0.3)
wh = tube([F + v3(0.050, -0.050, 0.172), F + v3(0.100, -0.030, 0.185), F + v3(0.145, -0.055, 0.160), F + v3(0.172, -0.020, 0.140)], [0.011, 0.012, 0.009, 0.004], n=12)
m.part('barbel', wh, col='#c2401c', mat='fish', w=rigid('head'), tris=110, h=0.0055, far=0, mirror=True, dens=0.4, ao=0.2)
CP = F + v3(0, 0.150, -0.005); cR = euler(-0.10, 0, -0.16)
cap_ = cyl((0, -0.020, 0), (0, 0.022, 0), 0.078, 0.080, 0.006).u(ball((0, 0.045, -0.005), (0.110, 0.036, 0.104)), 0.015).at(CP, cR)
peak_ = (ball((0, -0.020, 0.070), (0.078, 0.016, 0.062)) & half((0, 0, 0.040), (0, 0, -1))).at(CP, cR)
m.part('cap', cap_ | peak_, col=lambda P, N: _cap(P), mat='cap', w=rigid('head'), tris=460, h=0.006, far=0, dens=0.9, ao=0.4)
def _cap(P):
    q = (P - CP) @ cR; c = np.tile(lin('#ffffff'), (len(P), 1)); c = mixc(c, lin(NAVY), (q[:, 1] < 0.020).astype(f32)); c = mixc(c, lin(GOLD), (np.abs(q[:, 1] - 0.018) < 0.0045).astype(f32)); return mixc(c, lin(GOLD), ((np.hypot(q[:, 0], q[:, 1] - 0.045) < 0.017) & (q[:, 2] > 0.05)).astype(f32))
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
    face=dict(kind='eyes', eye=dict(x=0.076, y=float(F[1] + 0.040 - b.head[1]), rx=0.050, ry=0.056, iris='#2a3f9a', iris2='#5fb8ff', ring='#101a50', line='#6a1c14', lash=0.0, size=0.90), brow=dict(y=0.066, len=0.034, w=0.016, color='#b8330f', taper=0.2),
              mouth=dict(y=float(F[1] - 0.052 - b.head[1]), w=0.042, line='#9a2c14', inside='#7a1626', teeth='#ffffff'), skin=CORAL, lid='#ff8a5a', moods=dict(normal=dict(m=0.2, bt=0.35))),
    chains=[dict(bones=['tail0', 'tail1'], k=40, c=3.0, inertia=0.8, wind=0, flutter=0.35, sway=0.25), dict(bones=['finL'], k=60, c=4, inertia=0.7, wind=0, flutter=0.4, sway=0.3), dict(bones=['finR'], k=60, c=4, inertia=0.7, wind=0, flutter=0.4, sway=0.3), dict(bones=['water'], k=50, c=2.2, inertia=0.5, wind=0, flutter=0.02, sway=0.02, max=0.42, up=True)], style='abuku')

if __name__ == '__main__': finish(m)
