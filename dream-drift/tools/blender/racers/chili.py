"""tools/blender/racers/chili.py — Granny Chili, 78, seven times world champion:
a tiny bent figure under an enormous chilli-red bun with two knitting needles, thick round glasses, yellow scarf.
    python tools/blender/racers/chili.py [--draft] [--data] [--out=file.glb]"""
from common import *

m = Model('chili')
RED, RED_D, HAIR, HAIR_D, SKIN, YEL, CREAM, TAN, DARK, STEEL = '#c92a26', '#8e1518', '#e2301c', '#74090c', '#f6c6a2', '#ffd23f', '#ffe9c9', '#b8763a', '#3a2420', '#dfe6f0'
m.mat('skin', rough=0.6, sss=0.8); m.mat('hair', rough=0.55, hair=0.45, sss=0.05, rim=0.5); m.mat('leather', rough=0.38, coat=0.35); m.mat('silk', rough=0.4, cloth=0.6, sss=0.25); m.mat('metal', rough=0.25, metal=0.9)
m.mat('wood', rough=0.5, coat=0.4); m.mat('cloth', rough=0.9, cloth=0.6); m.mat('glass', rough=0.04, coat=1)

b = Body(m, spine=0.06, chest=0.15, neck=0.275, head=0.315, shoulder=(0.125, 0.235, -0.01), arm=(0.27, 0.26), elbow=(0.8, -0.6, 0.0), angle=1.1, lean=0.085, headz=0.045, leg=(0.34, 0.42), hip=(0.085, 0.0, 0.05))
Hc = v3(0, 0.505, 0.175)
# ---------------------------------------------------------------- the face: hamster cheeks, pointed chin, a nose that has seen things
face = ball(Hc, (0.215, 0.195, 0.195)).u(ball(Hc + v3(0.095, -0.075, 0.100), (0.092, 0.080, 0.085)).sym(), 0.05).u(ball(Hc + v3(0, -0.150, 0.125), (0.058, 0.050, 0.058)), 0.05)
face = face.u(cap(Hc + v3(0, -0.010, 0.185), Hc + v3(0, -0.050, 0.240), 0.024, 0.043), 0.030).u(ball((0.212, 0.485, 0.150), (0.028, 0.055, 0.040)).sym(), 0.02).u(cap((0, 0.27, 0.085), (0, 0.40, 0.13), 0.060), 0.04)
def skin_col(P, N):
    c = np.tile(lin(SKIN), (len(P), 1)); q = P - Hc; ax = np.abs(q[:, 0]); y = q[:, 1]
    c = mixc(c, lin('#ff7d6a'), 0.72 * np.exp(-(((ax - 0.128) / 0.050) ** 2 + ((y + 0.068) / 0.036) ** 2)) * (q[:, 2] > 0.06)); c = mixc(c, lin('#ff8068'), 0.6 * np.exp(-((q[:, 0] / 0.038) ** 2 + ((y + 0.050) / 0.034) ** 2)) * (q[:, 2] > 0.2))
    w = np.zeros(len(P))
    for a in (-0.42, 0.0, 0.42): dx = ax - 0.176; dy = y - 0.030; s = dx * math.cos(a) + dy * math.sin(a); t = -dx * math.sin(a) + dy * math.cos(a) + 0.12 * (s - 0.02) ** 2 / 0.02; w = np.maximum(w, sstep(0.0042, 0.0014, np.abs(t)) * sstep(0.004, 0.012, s) * sstep(0.046, 0.030, s))   # crow's feet
    r = np.hypot(ax - 0.020, y + 0.088); w = np.maximum(w, sstep(0.0050, 0.0016, np.abs(r - 0.096)) * sstep(-0.045, -0.062, y) * sstep(-0.150, -0.120, y) * (ax > 0.07))                                                     # from the nose to the mouth
    for h in (0.128, 0.146): w = np.maximum(w, 0.7 * sstep(0.0040, 0.0012, np.abs(y - h - 0.25 * ax * ax + 0.006 * np.sin(ax * 60))) * sstep(0.085, 0.05, ax))                                                           # the forehead
    return mixc(c, lin('#b0523c'), 0.62 * w * (q[:, 2] > 0.02))
m.part('head', face, col=skin_col, mat='skin', role='face', tris=1500, h=0.0075, dens=1.3, w=soft([('head', ball(Hc, 0.2)), ('neck', cap((0, 0.24, 0.08), (0, 0.34, 0.11), 0.07))], 0.02), neps=0.004, ao_tint='#b0553a')
# ---------------------------------------------------------------- the bun: a ball of wool as big as the rest of her
Bc, Br = v3(0, 0.845, -0.085), 0.345
def wind(P): q = norm(P - Bc); a = np.arctan2(q[:, 0], q[:, 1] * 0.8 + q[:, 2] * 0.6); return np.abs(np.sin(a * 4.0 + 5.5 * np.arccos(np.clip(q[:, 2] * 0.8 - q[:, 1] * 0.6, -1, 1))))
hairS = ball(Hc + v3(0, 0.035, -0.035), (0.232, 0.212, 0.215)).cut(ball(Hc + v3(0, -0.075, 0.205), (0.205, 0.178, 0.23)), 0.02).u(ball(Bc, (Br * 1.10, Br * 0.90, Br)).disp(lambda P: 0.020 * wind(P) ** 0.6, 0.03), 0.045)
def hair_col(P, N):
    k = wind(P); q = norm(P - Bc); a = np.arctan2(q[:, 0], q[:, 1] * 0.8 + q[:, 2] * 0.6) * 4.0 + 5.5 * np.arccos(np.clip(q[:, 2] * 0.8 - q[:, 1] * 0.6, -1, 1)); lobe = np.floor(a / math.pi) % 8
    c = mixc(lin(HAIR_D), lin(HAIR), 0.10 + 0.90 * k ** 0.8); c = mixc(c, lin('#ff7a30'), 0.40 * k ** 3 * sstep(0.80, 1.10, P[:, 1])); c = mixc(c, mixc(lin('#c9a59a'), lin('#fff4ea'), k), ((lobe == 2) & (np.linalg.norm(P - Bc, axis=1) > Br * 0.8)).astype(f32)); return c * (0.94 + 0.12 * np.abs(np.sin(a * 5)))[:, None]
m.part('hair', hairS, col=hair_col, mat='hair', w=rigid('head'), tris=1700, h=0.012, far=0.45, ao_tint='#5a0a10', bump=lambda P: 0.002 * np.abs(np.sin(wind(P) * 14)), flow=lambda P: np.cross(norm(P - Bc), v3(0.3, 0.6, 0.7)), dens=0.8)
for i, (a, c_) in enumerate(((0.95, YEL), (-0.86, '#39c6b0'))):
    u = norm(v3(math.sin(a), math.cos(a), -0.12)); p0, p1 = Bc - u * 0.62, Bc + u * 0.66
    m.part(f'needle{i}', None, mesh=join(sweep([p0, p0 + u * 0.05, p1], [0.003, 0.013, 0.0155], 8), revolve([(0, -0.042), (0.027, -0.032), (0.042, -0.006), (0.036, 0.022), (0.018, 0.038), (0, 0.042)], p1, u, 14)), col=lambda P, N, e=p1, k=c_: mixc(lin(STEEL), lin(k), (np.linalg.norm(P - e, axis=1) < 0.046).astype(f32)), mat='metal', w=rigid('head'), far=0.4, dens=0.4)
# ---------------------------------------------------------------- glasses: bottle bottoms
for_x = 0.098; EY = Hc[1] + 0.028; gz = Hc[2] + 0.198
GD = norm(v3(0.16, 0, 1)); gc = v3(for_x, EY, gz); rm = revolve([(0.078, -0.012), (0.094, -0.014), (0.104, -0.004), (0.103, 0.008), (0.094, 0.015), (0.082, 0.012), (0.077, 0.002)], gc, GD, 26)
tmpl = sweep([(0.196, EY + 0.012, gz - 0.030), (0.226, EY + 0.012, gz - 0.090), (0.232, EY - 0.002, Hc[2] - 0.02)], 0.0095, 6, 6); brd = sweep([(-0.022, EY + 0.014, gz + 0.013), (0, EY + 0.024, gz + 0.020), (0.022, EY + 0.014, gz + 0.013)], 0.011, 6, 5)
m.part('glasses', None, mesh=join(rm, flipped(rm), tmpl, flipped(tmpl), brd), col=DARK, mat='wood', w=rigid('head'), far=0.14, dens=0.5)
ln = revolve([(0.080, 0.000), (0.064, 0.012), (0.036, 0.020), (0, 0.023)], gc, GD, 20); m.part('lenses', None, mesh=join(ln, flipped(ln)), col='#d8f0ff', mat='glass', role='glass', w=rigid('head'), far=0, solid=False, dens=0.2)
m.part('earring', cap((0.232, 0.415, 0.150), (0.240, 0.360, 0.160), 0.017, 0.004), col='#ff4a2a', mat='wood', w=rigid('head'), tris=60, h=0.006, far=0, mirror=True, dens=0.4)
# ---------------------------------------------------------------- the jacket with the old patches, scarf
tors = ball((0, 0.150, 0.010), (0.175, 0.165, 0.150)).u(ball((0, 0.235, 0.045), (0.155, 0.070, 0.115)), 0.05); slv = cap(b.S, b.E, 0.066, 0.060).u(cap(b.E, b.W - norm(b.W - b.E) * 0.045, 0.060, 0.050), 0.02)
def jw(P):
    A = v3(-1, 1, 1); t = soft([('t', tors), ('armL', cap(b.S, b.E, 0.065)), ('foreL', cap(b.E, b.W, 0.06)), ('armR', cap(b.S * A, b.E * A, 0.065)), ('foreR', cap(b.E * A, b.W * A, 0.06))], 0.018)(P); x = t.pop('t'); k = sstep(0.05, 0.19, P[:, 1]); t['chest'] = x * k; t['hips'] = x * (1 - k); return t
def jcol(P, N):
    c = np.tile(lin(RED), (len(P), 1)); ax = np.abs(P[:, 0]); front = P[:, 2] > 0.03; c = mixc(c, lin(CREAM), (front & (ax < 0.006)).astype(f32))
    bk = P[:, 2] < -0.03; q = P[:, :2] - v3(0, 0.165); d = np.hypot(q[:, 0], q[:, 1]); c = mixc(c, lin(CREAM), (bk & (d < 0.075)).astype(f32)); c = mixc(c, lin(RED_D), (bk & (np.abs(d - 0.066) < 0.004)).astype(f32))
    pep = cap((-0.03, 0.18, 0), (0.035, 0.145, 0), 0.024, 0.006); c = mixc(c, lin(RED), (bk & (pep(P * v3(1, 1, 0)) < 0)).astype(f32)); s = (np.stack([ax, P[:, 1], P[:, 2]], 1) - b.S) @ norm(b.E - b.S); return mixc(c, lin(CREAM), ((np.abs(s - 0.14) < 0.012) & (ax > 0.17)).astype(f32))
m.part('jacket', tors.u(slv.sym(), 0.025), col=jcol, mat='leather', w=jw, tris=1200, h=0.009, far=0.2, ao_tint='#4a0810')
SC = [v3(-0.04, 0.29, -0.02), v3(-0.22, 0.34, -0.14), v3(-0.38, 0.33, -0.30), v3(-0.50, 0.42, -0.46), v3(-0.64, 0.40, -0.60)]
for i in range(4): m.bone(f'scarf{i}', 'chest' if i == 0 else f'scarf{i - 1}', SC[i])
m.part('scarf', tube(SC, [0.045, 0.065, 0.080, 0.088, 0.070], n=26, flat=0.22, up=(0.25, 1, 0.25)), col=lambda P, N: mixc(lin(YEL), lin('#ff8a1e'), ((np.linalg.norm(P - SC[4], axis=1) < 0.085)).astype(f32)), mat='silk', w=strand(['scarf0', 'scarf1', 'scarf2', 'scarf3'], SC, root=None), tris=460, h=0.009, far=0.3, dens=0.6)
m.part('scarf ring', ring((0, 0.300, 0.075), 0.088, 0.042, norm(v3(0, 0.92, 0.38)), 0.9).disp(lambda P: 0.006 * np.sin(np.arctan2(P[:, 0], P[:, 2] - 0.07) * 7 + P[:, 1] * 60), 0.01), col=YEL, mat='silk', w=soft([('chest', half((0, 0.30, 0), (0, 1, 0))), ('neck', half((0, 0.32, 0), (0, -1, 0)))], 0.05), tris=460, h=0.009, far=0.14, dens=0.6)
lg = cap(b.H, b.K, 0.068, 0.060).u(cap(b.K, b.A, 0.058, 0.050), 0.02)
m.part('trousers', lg, col=DARK, mat='cloth', w=b.leg_w(), tris=260, h=0.011, far=0.16, mirror=True, dens=0.4)
up_, so_, BR = boot(b, 0.88, tall=0.08); m.part('boot', up_ | so_, col=lambda P, N: mixc(lin(TAN), lin(CREAM), (((P - b.A) @ BR)[:, 1] < -0.055).astype(f32)), mat='leather', w=rigid('footL'), tris=300, h=0.009, far=0.18, mirror=True, dens=0.4)
hands(m, b, 'leather', TAN, k=0.86, tris=480, open_tris=320, dens=0.7)

m.extras.update(offset=[0, 0.075, 0.0], glass=dict(opacity=0.10, env=0.9), top=[0, 1.34, -0.05], portrait=dict(y=0.30, dist=3.2),
    face=dict(kind='eyes', eye=dict(x=for_x, y=float(EY - b.head[1]), rx=0.071, ry=0.073, iris='#7c3a12', iris2='#f0a040', ring='#36120a', pupil='#1a0a08', line='#54201a', white='#fffaf0', lash=0.35, size=0.80, shine=1.3, pup=1.1), brow=dict(y=0.106, len=0.056, w=0.028, color='#fff3e4', taper=0.35),
              mouth=dict(y=float(Hc[1] - 0.118 - b.head[1]), w=0.070, line='#9a3a2c', inside='#7a1626', teeth='#fff8e4', tooth=1.1, gap=0.0), skin=SKIN, lid='#eeb08e',
              moods=dict(smug=dict(tl=0.92, tr=0.80, b=0.70, cut=0.78, slant=-0.05, bl=0.0, br=0.65, bt=0.30, m=0.75, ot=0.0, ob=0.42, te=1, sk=0.55, w=1.05, bu=0.4), laugh=dict(ob=1.05))),
    chains=[dict(bones=['scarf0', 'scarf1', 'scarf2', 'scarf3'], k=38, c=4.0, inertia=0.45, wind=0.10, flutter=0.16, sway=0.07)], style='chili')

if __name__ == '__main__': finish(m)
