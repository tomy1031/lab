"""tools/blender/racers/doron.py — Doron, the magician who vanished: a towering
bent top hat, a floating mask, white gloves and a cape with a high collar. Nobody inside: arms and head do not exist.
    python tools/blender/racers/doron.py [--draft] [--data] [--out=file.glb]"""
from common import *

m = Model('doron')
VIO, VIO_D, VIO_L, GOLD, LIN, WHITE, RED = '#5a35b4', '#1d1240', '#8a63e8', '#ffcf4a', '#ffb82e', '#ffffff', '#ee3560'
m.mat('velvet', rough=0.8, cloth=1.0); m.mat('silk', rough=0.35, cloth=0.3, coat=0.3); m.mat('mask', rough=0.22, coat=1.0, sss=0.3); m.mat('gold', rough=0.25, metal=0.85); m.mat('glove', rough=0.75, cloth=0.5); m.mat('void', rough=1.0); m.mat('shoe', rough=0.18, coat=1)

b = Body(m, spine=0.12, chest=0.30, neck=0.60, head=0.68, shoulder=(0.165, 0.47, 0.0), arm=(0.34, 0.33), elbow=(0.9, -0.2, -0.3), angle=1.05, lean=-0.02, hip=(0.09, 0, 0.05), leg=(0.42, 0.44))
MC = v3(0, 0.875, 0.140)
# ---------------------------------------------------------------- the mask: a smooth white shell that floats
back = ball(MC + v3(0, 0, -0.165), (0.222, 0.246, 0.222))
shell_ = (ball(MC + v3(0, 0.002, -0.10), (0.234, 0.242, 0.212)).u(ball(MC + v3(0.100, -0.076, 0.026), (0.104, 0.088, 0.084)).sym(), 0.05).u(ball(MC + v3(0, -0.168, 0.004), (0.092, 0.066, 0.084)), 0.07)
          .u(ball(MC + v3(0, -0.022, 0.110), (0.022, 0.018, 0.024)), 0.022)).cut(back, 0.008)
def shell_edge(P): return (P[:, 2] - (MC[2] - 0.090)) * 0.9
def mcol(P, N):
    """warm white, round pink cheeks, a gold rim, and a violet star where other clowns would have a tear"""
    q = P - MC; c = np.tile(lin('#fff7ea'), (len(P), 1)); fr = q[:, 2] > -0.08; r = np.hypot(np.abs(q[:, 0]) - 0.150, q[:, 1] + 0.060)
    c = mixc(c, lin('#ff8d96'), 0.75 * sstep(0.046, 0.018, r) * fr * (q[:, 0] > 0)); d = poly2(star(0.038, 0.5, rot=0.2))(np.stack([q[:, 0] + 0.152, q[:, 1] + 0.056], 1))
    c = mixc(c, lin(VIO), ((d < 0) & fr).astype(f32)); c = mixc(c, lin(GOLD), ((np.abs(d - 0.004) < 0.0028) & fr).astype(f32)); c = mixc(c, lin('#ff9aa0'), 0.35 * np.exp(-((q[:, 0] / 0.022) ** 2 + ((q[:, 1] + 0.024) / 0.018) ** 2)) * (q[:, 2] > 0.1))
    c = mixc(c, lin(GOLD), (np.abs(shell_edge(P)) < 0.013).astype(f32)); 
    # behind the mask nobody: a piece of night sky, with a moon that smiles as he does
    u = q[:, :2]; sky = mixc(lin('#4a2fc0'), lin('#1a1048'), sstep(0.10, -0.16, u[:, 1])); s_ = np.min([poly2([(x + a, y + b_) for a, b_ in star(r, 0.45, rot=x * 9)])(u) for x, y, r in ((0.120, 0.030, 0.036), (-0.135, -0.055, 0.030), (0.040, -0.150, 0.026), (-0.080, 0.125, 0.030), (0.150, -0.095, 0.018), (0.055, 0.140, 0.018))], 0)
    moon = np.maximum(np.hypot(u[:, 0] + 0.010, u[:, 1] - 0.005) - 0.080, 0.066 - np.hypot(u[:, 0] - 0.018, u[:, 1] - 0.028)); sky = mixc(sky, lin(GOLD), (np.minimum(s_, moon) < 0).astype(f32))
    return mixc(c, sky, ((N[:, 2] < -0.05) | ((back(P) < 0.004) & (q[:, 2] < 0.06))).astype(f32))
m.part('mask', shell_, col=mcol, mat='mask', role='face', w=rigid('head'), tris=1100, h=0.007, dens=1.4, neps=0.004, ao=0.4, ao_tint='#c9b4e8')
# ---------------------------------------------------------------- the hat, bent like a chimney in the wind; a chain, so it lags behind
HB = v3(0, 1.092, 0.02); tq = euler(-0.16, 0, 0.10)
HP = [HB, HB + v3(0.015, 0.20, -0.025), HB + v3(0.075, 0.42, -0.050), HB + v3(0.185, 0.61, -0.055), HB + v3(0.225, 0.755, -0.030)]
HP = [v3(p) for p in HP]
for i in range(3): m.bone(f'hat{i}', 'head' if i == 0 else f'hat{i - 1}', HP[i])
crown = tube(HP, [0.165, 0.160, 0.165, 0.178, 0.190], n=22, k=0.0) & half(HP[4] + v3(0.004, 0.01, 0), norm(HP[4] - HP[3])) ; crown = crown & half(HB + v3(0, -0.005, 0), (0, -1, 0))
brim = lathe([(0.0, -0.012), (0.300, -0.012), (0.325, 0.006), (0.300, 0.022), (0.0, 0.022)], (0, 0, 0), rnd=0.008).bend(lambda P: P - np.stack([0 * P[:, 0], 0.55 * P[:, 0] ** 2 - 0.35 * P[:, 2] ** 2, 0 * P[:, 0]], 1), 0.06).at(HB, tq)
hC = spline(HP, 30)
def crease(P):
    """the hat has been sat on: folds inside the bend"""
    s, d = along(P, hC); k = np.exp(-(((s - 0.50) / 0.17) ** 2)) * sstep(-0.05, 0.12, HP[2][0] - P[:, 0] + 0.04); return -0.011 * k * (0.5 + 0.5 * np.cos(s * 2 * math.pi / 0.085))
def hcol(P, N):
    s, d = along(P, hC); c = mixc(lin(VIO) * 0.86, lin(VIO_L), 0.30 * sstep(0.0, 1.0, s) + 0.10 * noise(P, 60)); up = P[:, 1] > HB[1] + 0.03; c = c * (1 - 0.35 * np.clip(-crease(P) / 0.011, 0, 1))[:, None]
    j = np.clip((s * 29).astype(int), 0, 28); a = np.arctan2(P[:, 0] - hC[j, 0], P[:, 2] - hC[j, 2]); u, v = a / (2 * math.pi) * 5, (s - 0.20) * 6.2; row = np.floor(v); u = u + 0.5 * (row % 2); st = poly2(star(0.23, 0.42, rot=0.3))(np.stack([(u % 1 - 0.5) * 1.35, v % 1 - 0.5], 1)); c = mixc(c, lin(GOLD), (up & (st < 0) & (v > 0) & (s < 0.93)).astype(f32))
    c = mixc(c, lin(GOLD), (up & ((s > 0.03) & (s < 0.140) | (s > 0.972))).astype(f32)); c = mixc(c, lin(RED), (up & (s > 0.045) & (s < 0.125)).astype(f32)); e = np.hypot(P[:, 0] - HB[0], (P[:, 2] - HB[2])); return mixc(c, lin(GOLD), (~up & (e > 0.296)).astype(f32))
m.part('hat', crown.disp(crease, 0.02).u(brim, 0.012), col=hcol, mat='velvet', w=strand(['hat0', 'hat1', 'hat2'], hC, root='head'), tris=1500, h=0.011, far=0.5, ao_tint='#0c0626', dens=0.95)
cd = box((0, 0, 0), (0.046, 0.066, 0.004), 0.004).at(HB + v3(-0.135, 0.135, 0.105), (-0.12, -0.80, 0.22)); cq = lambda P: (P - HB - v3(-0.135, 0.135, 0.105)) @ euler(-0.12, -0.80, 0.22)
m.part('card', cd, col=lambda P, N: mixc(lin('#fffaf0'), lin(RED), (poly2(star(0.026, 0.5))(cq(P)[:, :2] - v3(0, 0.012)) < 0).astype(f32)), mat='silk', w=rigid('hat0'), tris=60, h=0.004, far=0.4, dens=0.8, nmap=False)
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
    face=dict(kind='eyes', eye=dict(x=0.100, y=float(MC[1] + 0.036 - b.head[1]), rx=0.064, ry=0.074, turn=0.10, iris='#ffc02e', iris2='#fff2a8', ring='#ff8a1e', pupil='#3a1a6a', white='#43258c', line='#2f1866', lash=0.0, size=0.78, glow=0.45, shine=1.25, pup=1.05),
              brow=dict(y=0.092, len=0.045, w=0.017, color='#4a2a9a', taper=0.7), mouth=dict(y=float(MC[1] - 0.112 - b.head[1]), w=0.082, line='#4a2272', line_w=0.0125, inside='#2a1048', teeth='#fffaf0', tongue='#ee3560'), skin='#fff7ea', lid='#fff3e2',
              moods=dict(all=dict(b=-0.20, sk=0.1), normal=dict(b=0.28, tl=0.9, tr=0.9, m=1.05, sk=0.55, bl=0.1, br=0.7), happy=dict(b=-0.30, tl=0.62, tr=0.62), laugh=dict(b=-0.30, tl=0.62, tr=0.62), grin=dict(b=-0.15, tl=1.0, tr=1.0, cut=2, m=0.9, ob=0.75), smug=dict(b=0.1, sk=0.8, m=1.1), sad=dict(b=0.9), sleepy=dict(b=0.9))),
    chains=[dict(bones=['hat0', 'hat1', 'hat2'], k=75, c=5.0, inertia=0.55, wind=0.12, flutter=0.03, sway=0.05, gain=0.7)], style='doron')

if __name__ == '__main__': finish(m)
