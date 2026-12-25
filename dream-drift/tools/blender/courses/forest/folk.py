"""folk.py — who lives here. The hozukin: small round spirits who wear a lantern fruit (hozuki) as a hood and carry light through the
forest. Owls, one of them on the wing. Deer whose antlers shine like twigs full of dew."""
from wood import *

HOODS = {'a': ('#ff9a3c', '#e8552c'), 'b': ('#ff86b4', '#d8487e'), 'c': ('#7fe0a0', '#2fa088')}


def spirit(lod, hood, pose):
    b = Wood(lod); light, deep = HOODS[hood]; k = 1.0
    skin = sc.ball((0, 0.34, 0), (0.27, 0.32, 0.25)).u(sc.ball((0, 0.74, 0.02), (0.33, 0.30, 0.30)), 0.10)
    for q in (-1, 1): skin = skin.u(sc.cap((q * 0.13, 0.12, 0.02), (q * 0.14, 0.05, 0.10), 0.085, 0.08), 0.03)
    arms = {'lamp': [((0.22, 0.44, 0.06), (0.46, 0.66, 0.16)), ((-0.22, 0.44, 0.06), (-0.44, 0.34, 0.16))], 'wave': [((0.22, 0.46, 0.04), (0.50, 0.80, 0.08)), ((-0.22, 0.46, 0.04), (-0.50, 0.80, 0.08))], 'drum': [((0.22, 0.44, 0.06), (0.26, 0.42, 0.36)), ((-0.22, 0.44, 0.06), (-0.26, 0.42, 0.36))]}[pose]
    for u, v in arms: skin = skin.u(sc.cap(u, v, 0.075, 0.07), 0.04)

    def flesh(P, N): t = np.clip(P[:, 1:2] / 0.8, 0, 1); c = rgb('#d9c4f0') * (1 - t) + rgb('#fff2e0') * t; h = np.minimum(np.linalg.norm(P - v3(0.20, 0.665, 0.27), axis=1), np.linalg.norm(P - v3(-0.20, 0.665, 0.27), axis=1))[:, None]; w = np.clip(1.4 - h / 0.065, 0, 1); return c * (1 - w * 0.6) + rgb('#ff8f9c') * w * 0.6
    b.sdf(skin, 1000, 0.035, flesh, 'smooth', glow=0.05, far=0.15)
    # the hood: five ribs, a drawn-out tip, open in front
    ribs = lambda P: 0.030 * np.cos(np.arctan2(P[:, 0], P[:, 2]) * 5) * np.clip((1.30 - P[:, 1]) * 3, 0, 1)
    h = turned([(0, 0.52), (0.30, 0.50), (0.445, 0.62), (0.47, 0.80), (0.40, 1.00), (0.25, 1.18), (0.10, 1.32), (0.03, 1.42), (0, 1.43)], c=(0, 0, 0), rnd=0.01).disp(ribs, 0.05).cut(sc.ball((0, 0.70, 0.50), (0.27, 0.235, 0.36)), 0.03).cut(sc.ball((0, 0.70, 0.02), (0.36, 0.335, 0.34)), 0.02)

    def paper(P, N): a = np.arctan2(P[:, 0], P[:, 2])[:, None]; v = np.clip(np.cos(a * 5) * 1.6 - 0.75, 0, 1); t = np.clip((P[:, 1:2] - 0.5) / 0.9, 0, 1); c = rgb(light) * (1 - 0.35 * t) + rgb(deep) * 0.35 * t; return c * (1 - v * 0.55) + rgb(deep) * v * 0.55
    b.sdf(h, 1300, 0.035, paper, 'smooth', gloss=0.25, glow=0.34, far=0.13)
    b.tube([(0, 1.38, 0), (0.02, 1.52, 0.01), (0.12, 1.60, 0.03), (0.19, 1.53, 0.05), (0.15, 1.48, 0.05)], [0.035, 0.03, 0.028, 0.022, 0.012], '#5fa85a', 6)
    if b.near:
        for i in range(5): a = i / 5 * TAU + 0.3; b.ball((math.sin(a) * 0.09, 1.36, math.cos(a) * 0.09), (0.05, 0.025, 0.05), '#6fbf66', 6)
    for q in (-1, 1):
        b.ball((q * 0.115, 0.735, 0.308), (0.048, 0.066, 0.03), '#231a36', 9 if b.near else 6, gloss=0.9)
        if b.near: b.ball((q * 0.115 + 0.016, 0.76, 0.333), (0.016, 0.02, 0.01), '#ffffff', 6, glow=0.5)
    if b.near: b.tube([(-0.035, 0.665, 0.322), (0, 0.65, 0.328), (0.035, 0.665, 0.322)], 0.009, '#a8506a', 4)
    if pose == 'lamp' and b.near is False: x, y, z = arms[0][1]; b.lathe([(0.03, 0), (0.15, 0.1), (0.15, 0.2), (0.0, 0.36)], LAMP, (x + 0.27, y + 0.2, z + 0.1), 6, 'smooth', cap=False, glow=0.75)
    elif pose == 'lamp': x, y, z = arms[0][1]; b.tube([(x, y - 0.3, z), (x + 0.02, y + 0.35, z + 0.02), (x + 0.12, y + 0.62, z + 0.06), (x + 0.26, y + 0.60, z + 0.10)], 0.018, '#8a6a70', 5); lantern(b, x + 0.27, y + 0.20, z + 0.10, 0.62, 0)
    if pose == 'drum': b.lathe([(0.0, 0.16), (0.20, 0.16), (0.25, 0.28), (0.20, 0.40), (0, 0.40)], lambda P, N: np.where((np.abs(N[:, 1:2]) > 0.8), rgb('#fff0d8'), rgb('#c8503c')), (0, 0, 0.40), 12, 'smooth', cap=False)
    if pose == 'wave':
        for q in (-1, 1): x = q * 0.53; b.tube([(x, 0.74, 0.08), (x * 1.08, 1.02, 0.08)], 0.013, '#8a6a70', 4); b.ball((x * 1.09, 1.08, 0.08), 0.062, ['#ffe08a', '#ffe08a', '#8ffff0'][q + 1], 7, glow=0.8)
    return b.finish(ao=0.45, reach=0.5, rays=18)


def owl(lod, fly=False):
    b = Wood(lod); body = sc.ball((0, 0.52, -0.02), (0.36, 0.50, 0.33)) if not fly else sc.ball((0, 0, -0.18), (0.32, 0.30, 0.58)); hc = v3(0, 1.02, 0.04) if not fly else v3(0, 0.10, 0.50)
    s = body.u(sc.ball(tuple(hc), (0.40, 0.34, 0.34)), 0.10)
    for q in (-1, 1): s = s.u(sc.cap(hc + v3(q * 0.22, 0.22, 0), hc + v3(q * 0.36, 0.50, -0.05), 0.10, 0.03), 0.06)
    def fur(P, N):
        n = fbm(P, 9, 2, 3)[:, None]; c = rgb('#6a5aa0') * (1 - n) + rgb('#9a86cc') * n; q = P - (v3(0, 0.45, 0.30) if not fly else v3(0, -0.25, 0.0)); w = np.clip(1.25 - np.linalg.norm(q / v3(0.24, 0.36, 0.22), axis=1), 0, 1)[:, None]; row = 0.5 + 0.5 * np.sin(P[:, 1:2] * 42 + 2.4 * np.abs(np.sin(P[:, 0:1] * 22)))
        c = c * (1 - np.clip(w * 3, 0, 1)) + (rgb('#f4e6d8') * (0.86 + 0.14 * row)) * np.clip(w * 3, 0, 1); f = np.minimum(*(np.linalg.norm(P - (hc + v3(q * 0.15, 0.02, 0.30)), axis=1) for q in (-1, 1)))[:, None]; k = np.clip((0.21 - f) * 14, 0, 1); return c * (1 - k) + rgb('#ffe9cf') * k
    b.sdf(s, 1500, 0.045, fur, 'cloth', far=0.24)
    for q in (-1, 1):
        e = hc + v3(q * 0.15, 0.03, 0.31)
        with b.at(tuple(map(float, e)), ry=q * 0.18, rx=math.pi / 2): b.lathe([(0.135, -0.06), (0.135, 0.02), (0.115, 0.045), (0, 0.06)], '#ffc648', seg=16 if b.near else 8, cap=False, gloss=0.8, glow=0.5); b.lathe([(0.07, 0.05), (0.05, 0.072), (0, 0.078)], '#1c1430', seg=12 if b.near else 6, cap=False, gloss=0.95)
        if not fly:
            b.ball((q * 0.34, 0.50, -0.05), (0.10, 0.36, 0.25), '#54468c', 9)
            for i in range(3): b.ball((q * 0.13 + (i - 1) * 0.045, 0.03, 0.18), (0.024, 0.045, 0.05), '#ffb45a', 6)
        else:
            # a wing: three rows of rounded feathers
            for r, (l, w, z, c) in enumerate(((0.62, 0.2, 0.0, '#54468c'), (0.95, 0.24, -0.12, '#7a68b4'), (1.30, 0.26, -0.26, '#a898dc'))):
                m = 7 if b.near else 4
                for i in range(m): t = (i + 0.5) / m; a = 1.35 * t; x0 = 0.24 + t * 1.25; b.ball((q * (x0 + math.sin(a) * l * 0.42), 0.12 - r * 0.02 + 0.10 * t, z - math.cos(a) * l * 0.42 + 0.22), (0.11 + 0.10 * math.sin(a) * l, 0.018, 0.09 + l * 0.42 * math.cos(a) + 0.05), c, 8)
    if fly:
        for i in range(5): b.ball(((i - 2) * 0.10, 0.02, -0.88), (0.07, 0.018, 0.30), '#7a68b4', 7)
    nose = hc + v3(0, -0.08, 0.36); b.sdf(sc.cap(nose, nose + v3(0, -0.10, 0.02), 0.045, 0.012), 80, 0.02, '#ffb45a', 'smooth', gloss=0.6)
    return b.finish(ao=0.4, reach=0.4, rays=16)


def deer(lod, graze=False):
    """1.6 m at the shoulder; light in the antlers and in the spots of the back"""
    b = Wood(lod); T = lambda a, c, ra, rb: sc.cap(a, c, ra, rb)
    s = sc.ball((0, 1.42, -0.1), (0.36, 0.40, 0.72)).u(sc.ball((0, 1.50, 0.45), (0.31, 0.40, 0.36)), 0.2).u(sc.ball((0, 1.45, -0.65), (0.33, 0.38, 0.34)), 0.15); L = []
    for q in (-1, 1): L += [limb([(q * 0.19, 1.35, 0.5), (q * 0.20, 0.80, 0.56), (q * 0.19, 0.42, 0.50), (q * 0.19, 0.06, 0.54)], [0.15, 0.085, 0.055, 0.075], 8), limb([(q * 0.20, 1.35, -0.7), (q * 0.22, 0.88, -0.62), (q * 0.20, 0.55, -0.86), (q * 0.20, 0.06, -0.76)], [0.19, 0.11, 0.055, 0.075], 8)]
    H = v3(0, 2.42, 1.02) if not graze else v3(0, 0.62, 1.46); neck = limb([(0, 1.6, 0.55), (0, 2.02, 0.80), tuple(H + v3(0, -0.02, -0.08))] if not graze else [(0, 1.55, 0.6), (0, 1.18, 1.08), tuple(H + v3(0, 0.05, -0.1))], [0.27, 0.17, 0.145], 8)
    nose = H + (v3(0, -0.13, 0.36) if not graze else v3(0, -0.34, 0.14)); s = blend([s, neck] + L, 0.10).u(sc.cap(H, nose, 0.165, 0.085), 0.08).u(sc.ball((0, 1.62, -1.02), (0.09, 0.14, 0.10)), 0.08)
    for q in (-1, 1): s = s.u(sc.cap(H + v3(q * 0.13, 0.09, -0.06), H + v3(q * 0.36, 0.20, -0.12), 0.055, 0.03), 0.04)
    pts = [(q * x, y, z) for q in (-1, 1) for x, y, z in ((0.16, 1.80, 0.3), (0.2, 1.78, 0.0), (0.17, 1.80, -0.28), (0.21, 1.74, -0.55), (0.30, 1.60, 0.14), (0.31, 1.58, -0.14), (0.29, 1.58, -0.44), (0.27, 1.62, -0.75))]
    spots = lambda P: np.clip((0.065 - np.min([np.linalg.norm(P - v3(*p), axis=1) for p in pts], axis=0)) * 60 + 0.5, 0, 1)
    def fur(P, N): t = np.clip((P[:, 1:2] - 0.9) / 0.8, 0, 1); c = rgb('#e8d0c8') * (1 - t) + rgb('#a87a8c') * t; leg = np.clip(1 - P[:, 1:2] / 0.9, 0, 1); c = c * (1 - leg) + rgb('#7a5a78') * leg; k = spots(P)[:, None]; m = np.clip(1.3 - np.linalg.norm(P - nose, axis=1) / 0.09, 0, 1)[:, None]; c = c * (1 - m) + rgb('#4a3450') * m; return c * (1 - k) + rgb('#c8fff0') * k
    b.sdf(s, 2600, 0.05, fur, 'cloth', glow=lambda P, N: spots(P) * 0.6, far=0.24)
    for q in (-1, 1):
        o = H + v3(q * 0.08, 0.12, -0.04); f = 1 if not graze else -0.35; P = lambda x, y, z: tuple(map(float, o + v3(q * x, y if not graze else y * 0.75 + z * 0.2, z if not graze else z * 0.5 + y * 0.75)))
        for pt, r in (([P(0, 0, 0), P(0.18, 0.28, -0.12), P(0.40, 0.55, -0.10), P(0.46, 0.92, 0.04), P(0.36, 1.18, 0.14)], [0.045, 0.04, 0.034, 0.026, 0.012]), ([P(0.12, 0.18, -0.08), P(0.10, 0.36, 0.10), P(0.14, 0.52, 0.22)], [0.032, 0.025, 0.01]), ([P(0.34, 0.48, -0.1), P(0.56, 0.62, -0.02), P(0.68, 0.84, 0.0)], [0.03, 0.024, 0.01]), ([P(0.45, 0.80, 0.0), P(0.62, 1.0, 0.06), P(0.64, 1.2, 0.08)], [0.026, 0.02, 0.01])): b.tube(pt, r, '#a8fff0', 6, glow=0.6)
        if b.near:
            for p in (P(0.36, 1.2, 0.14), P(0.14, 0.55, 0.22), P(0.68, 0.87, 0), P(0.64, 1.23, 0.08), P(0.44, 0.62, -0.06), P(0.24, 0.38, -0.12)): b.ball(p, 0.055, '#eafff8', 6, glow=0.9)
        e = H + (v3(q * 0.135, 0.03, 0.10) if not graze else v3(q * 0.135, -0.08, 0.10)); b.ball(tuple(map(float, e)), (0.03, 0.05, 0.04), '#1c1430', 7, gloss=0.95)
    return b.finish(ao=0.45, reach=0.9, rays=18)


if __name__ == '__main__':
    M = {}
    for n, f in (('lamp', lambda l: spirit(l, 'a', 'lamp')), ('wave', lambda l: spirit(l, 'b', 'wave')), ('drum', lambda l: spirit(l, 'c', 'drum')), ('owl', owl), ('owlfly', lambda l: owl(l, True)), ('deer', deer), ('graze', lambda l: deer(l, True))): M[n], M[n + '_far'] = f(0), f(1)
    pack('folk', M)
