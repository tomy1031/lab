"""tools/blender/racers/doron.py — BLOCKOUT (final proportions, pose, colours). Doron, the magician who vanished: a towering
bent top hat, a floating mask, white gloves and a cape with a high collar. Nobody inside: arms and head do not exist.
    python tools/blender/racers/doron.py [--draft] [--data] [--out=file.glb]"""
from common import *

m = Model('doron', normal=512, ss=1)
VIO, VIO_D, GOLD, LIN, WHITE, RED = '#4a2f92', '#1d1240', '#ffcf4a', '#ffb82e', '#ffffff', '#e8305a'
m.mat('velvet', rough=0.8, cloth=1.0); m.mat('silk', rough=0.35, cloth=0.3, coat=0.3); m.mat('mask', rough=0.22, coat=1.0, sss=0.3); m.mat('gold', rough=0.25, metal=0.85); m.mat('glove', rough=0.75, cloth=0.5); m.mat('void', rough=1.0); m.mat('shoe', rough=0.18, coat=1)

b = Body(m, spine=0.12, chest=0.30, neck=0.60, head=0.68, shoulder=(0.165, 0.47, 0.0), arm=(0.34, 0.33), elbow=(0.9, -0.2, -0.3), angle=1.05, lean=-0.02, hip=(0.09, 0, 0.05), leg=(0.42, 0.44))
MC = v3(0, 0.875, 0.140)
# ---------------------------------------------------------------- the mask: a smooth white shell that floats
shell_ = (ball(MC + v3(0, 0, -0.10), (0.182, 0.225, 0.200)).u(ball(MC + v3(0, -0.13, -0.02), (0.085, 0.10, 0.10)), 0.06).u(cap(MC + v3(0, 0.02, 0.092), MC + v3(0, -0.035, 0.112), 0.014, 0.022), 0.03)).cut(ball(MC + v3(0, 0, -0.165), (0.175, 0.225, 0.215)), 0.008)
def mcol(P, N):
    q = P - MC; c = np.tile(lin('#fffdf8'), (len(P), 1)); ax = np.abs(q[:, 0]); c = mixc(c, lin(RED), 0.85 * (np.hypot((ax - 0.118) / 0.9, q[:, 1] + 0.052) < 0.019) * (q[:, 2] > -0.08)); d = np.maximum(np.abs(q[:, 0] - 0.0) - 0.5, 0)
    dia = np.abs(q[:, 0] + 0.078) / 0.026 + np.abs(q[:, 1] - 0.045) / 0.105; c = mixc(c, lin(VIO), ((dia < 1) & (q[:, 2] > -0.1)).astype(f32) * 0.92); c = mixc(c, lin(GOLD), (np.abs(shell_edge(P)) < 0.010).astype(f32)); return mixc(c, lin(VIO_D), ((N[:, 2] < -0.05) | ((ball(MC + v3(0, 0, -0.165), (0.175, 0.225, 0.215))(P) < 0.004) & (q[:, 2] < 0.06))).astype(f32))
def shell_edge(P): return (P[:, 2] - (MC[2] - 0.090)) * 0.9
m.part('mask', shell_, col=mcol, mat='mask', role='face', w=rigid('head'), tris=1100, h=0.007, dens=1.4, neps=0.004, ao=0.5)
# ---------------------------------------------------------------- the hat, bent like a chimney in the wind; a chain, so it lags behind
HB = v3(0, 1.075, 0.02); tq = euler(-0.16, 0, 0.10)
HP = [HB, HB + v3(0.015, 0.20, -0.025), HB + v3(0.075, 0.42, -0.050), HB + v3(0.185, 0.61, -0.055), HB + v3(0.225, 0.755, -0.030)]
HP = [v3(p) for p in HP]
for i in range(3): m.bone(f'hat{i}', 'head' if i == 0 else f'hat{i - 1}', HP[i])
crown = tube(HP, [0.165, 0.160, 0.165, 0.178, 0.190], n=22, k=0.0) & half(HP[4] + v3(0.004, 0.01, 0), norm(HP[4] - HP[3])) ; crown = crown & half(HB + v3(0, -0.005, 0), (0, -1, 0))
brim = lathe([(0.0, -0.012), (0.300, -0.012), (0.325, 0.006), (0.300, 0.022), (0.0, 0.022)], (0, 0, 0), rnd=0.008).bend(lambda P: P - np.stack([0 * P[:, 0], 0.55 * P[:, 0] ** 2 - 0.35 * P[:, 2] ** 2, 0 * P[:, 0]], 1), 0.06).at(HB, tq)
hC = spline(HP, 30)
def hcol(P, N):
    s, d = along(P, hC); c = lin(VIO) * (0.85 + 0.2 * noise(P, 60)[:, None]); up = P[:, 1] > HB[1] + 0.03; c = mixc(c, lin(GOLD), (up & (s > 0.03) & (s < 0.135)).astype(f32)); c = mixc(c, lin(RED), (up & (s > 0.045) & (s < 0.12)).astype(f32)); return c
m.part('hat', crown.u(brim, 0.012), col=hcol, mat='velvet', w=strand(['hat0', 'hat1', 'hat2'], hC, root='head'), tris=1300, h=0.012, far=0.25, ao_tint='#0c0626', dens=0.8)
m.part('hat star', plate(star(0.075, 0.5), HB + v3(0.005, 0.070, 0.165), (0, 0.05, 1), 0.026, 0.006, dome=0.3), col=GOLD, mat='gold', w=rigid('hat0'), tris=170, h=0.006, far=0.2, dens=0.6)
# ---------------------------------------------------------------- the cape and its collar like two wings
def cape(P):   # folds running down
    return 0.016 * np.sin(np.arctan2(P[:, 0], P[:, 2]) * 11) * sstep(0.50, 0.15, P[:, 1])
cs = ball((0, 0.18, -0.03), (0.300, 0.34, 0.250)).u(ball((0, 0.43, -0.02), (0.235, 0.12, 0.170)), 0.08).disp(cape, 0.02)
cs = cs.cut(ball((0, 0.26, 0.31), (0.115, 0.40, 0.26)), 0.02).cut(half((0, -0.06, 0), (0, 1, 0)), 0.01)
m.part('cape', cs, col=lambda P, N: mixc(lin(VIO) * (0.8 + 0.25 * noise(P, 50)[:, None]), lin(GOLD), (np.abs(ball((0, 0.26, 0.31), (0.115, 0.40, 0.26))(P)) < 0.017).astype(f32)), mat='velvet', w=lambda P: _cw(P), tris=1300, h=0.013, far=0.22, ao_tint='#0c0626', dens=0.7)
def _cw(P): y = P[:, 1]; k = sstep(0.12, 0.36, y); h = sstep(0.16, 0.02, y); return {'chest': k, 'hips': (1 - k) * h, 'spine': (1 - k) * (1 - h)}
def collar_f(P):
    """a sheet bent round the neck: high at both sides, low at the front, points outwards"""
    a = np.abs(np.arctan2(P[:, 0], -(P[:, 2] - 0.0))); y = P[:, 1] - 0.47; top = 0.300 + 0.140 * np.exp(-((a - 1.05) / 0.38) ** 2) - 0.10 * np.exp(-((a / 0.5) ** 2)); r = np.hypot(P[:, 0], P[:, 2]); R = 0.150 + 0.72 * y * np.clip(y + 0.42, 0, 1) + 0.05 * y
    d = np.abs(r - R) * 0.80 - 0.0085; return np.maximum(np.maximum(d, (y - top * 1.0) * 0.8), np.maximum(-y - 0.01, (a - 2.05) * r))
collar = S(collar_f, (-0.50, 0.44, -0.46), (0.50, 0.95, 0.24))
def clcol(P, N):
    r = np.hypot(P[:, 0], P[:, 2]); y = P[:, 1] - 0.47; R = 0.150 + 0.72 * y * np.clip(y + 0.42, 0, 1) + 0.05 * y; inn = r < R; c = np.where(inn[:, None], lin(LIN), lin(VIO)); st = cells(P, 11, 5); c = mixc(c, lin('#fff6c8'), (inn & (st[0] < 0.22)).astype(f32)); a = np.abs(np.arctan2(P[:, 0], -P[:, 2])); top = 0.300 + 0.140 * np.exp(-((a - 1.05) / 0.38) ** 2) - 0.10 * np.exp(-((a / 0.5) ** 2)); return mixc(c, lin(GOLD), ((y > top - 0.020) | (a > 1.99)).astype(f32))
m.part('collar', collar, col=clcol, mat='velvet', w=soft([('chest', half((0, 0.60, 0), (0, 1, 0))), ('neck', half((0, 0.60, 0), (0, -1, 0)))], 0.4), tris=1000, h=0.0085, far=0.25, neps=0.004, relax=2, ao_tint='#2a1250', dens=0.8)
m.part('void', ball((0, 0.40, 0.0), (0.150, 0.16, 0.135)), col='#080412', mat='void', w=rigid('chest'), tris=120, h=0.016, far=0.3, dens=0.15, ao=0)
bow = union(tube([(0.0, 0.0, 0), (0.055, 0.012, 0.004), (0.100, 0.0, 0)], [0.018, 0.034, 0.044], n=9, flat=0.6, up=(0, 0, 1)).sym(), ball((0, 0, 0.008), (0.024, 0.026, 0.024))).at((0, 0.565, 0.165), (-0.2, 0, 0))
m.part('bow tie', bow, col=lambda P, N: mixc(lin(RED), lin(GOLD), (np.hypot(P[:, 0], P[:, 1] - 0.567) < 0.026).astype(f32)), mat='silk', w=rigid('chest'), tris=280, h=0.008, far=0.12, dens=0.6)
# ---------------------------------------------------------------- gloves with cuffs, floating; pointed shoes
wL = norm(b.W - b.E); m.part('cuff', lathe([(0.040, -0.075), (0.064, -0.075), (0.056, -0.012), (0.036, -0.012)], b.W, wL, 0.004), col=lambda P, N: mixc(lin(WHITE), lin(GOLD), (np.linalg.norm(P - (b.W - wL * 0.045 + frame(wL)[:, 1] * 0.06), axis=1) < 0.018).astype(f32)), mat='silk', w=rigid('handL'), tris=200, h=0.007, far=0.2, mirror=True, dens=0.5)
hands(m, b, 'glove', WHITE, k=1.10, finger=0.022, tris=560, open_tris=380, dens=0.7, ao_tint='#8a86c0')
shoe = tube([b.A + v3(0, 0.03, -0.02), b.A + v3(0, -0.035, 0.06), b.A + v3(0.004, 0.0, 0.17), b.A + v3(0.004, 0.075, 0.235)], [0.050, 0.055, 0.040, 0.012], n=12).u(ball(b.A + v3(0.004, 0.085, 0.235), 0.020), 0.004)
m.part('shoe', shoe, col=lambda P, N: mixc(lin(VIO_D), lin(GOLD), (np.linalg.norm(P - b.A - v3(0.004, 0.085, 0.235), axis=1) < 0.024).astype(f32)), mat='shoe', w=rigid('footL'), tris=280, h=0.009, far=0.2, mirror=True, dens=0.4)

m.extras.update(top=[0.1, 1.85, 0], portrait=dict(y=0.42, dist=4.6),
    face=dict(kind='eyes', eye=dict(x=0.076, y=float(MC[1] + 0.045 - b.head[1]), rx=0.046, ry=0.050, turn=0.18, iris='#ffcf4a', iris2='#fff3b0', ring='#d8801c', pupil='#3a1a6a', white='#1a0f38', line='#1a0f38', lash=0.35, size=0.62, glow=0.5, shine=0.5),
              brow=dict(y=0.082, len=0.042, w=0.010, color='#2a1a5a', taper=0.75), mouth=dict(y=float(MC[1] - 0.088 - b.head[1]), w=0.074, line='#2a1a5a', inside='#1a0f38', teeth='#ffffff', tongue='#e8305a'), skin='#ffffff', lid='#ded8f0', moods=dict(normal=dict(m=1.2, bl=0.3, br=0.6), all=dict(sk=0.1))),
    chains=[dict(bones=['hat0', 'hat1', 'hat2'], k=75, c=5.0, inertia=0.55, wind=0.12, flutter=0.03, sway=0.05, gain=0.7)], style='doron')

if __name__ == '__main__': finish(m)
