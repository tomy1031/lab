#!/usr/bin/env python3
# town.py — the buildings of the old town: station, Phsar Nat, residence, old bridge, shophouses (docs/cambodia/battambang.md §2).
#   . blend/bin/activate && python tools/blender/courses/battambang/town.py raw.glb [names…]   then   node …/pack.mjs raw.glb assets/courses/battambang/town.glb
# Every model comes twice: `name` for close by and `name_far`. Front = +z, standing on y = 0, middle of the plan at 0, 0.
import sys, os
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import Builder, write_glb, rgb, mixc, hash01

WHITE, TEAL, STONE, DARK = '#EFECE0', '#2FA39B', '#8F846C', '#2b2622'
NAVY, YELLOW, RED = '#1f2f72', '#e0a21c', '#b32c26'     # the station since the railway came back


def leaf(b, x0, x1, y0, y1, z, col, slats=True, frame=None, rise=0):
    """a shutter or door leaf in the plane z looking to +z: frame, slats"""
    w, h = x1 - x0, y1 - y0; b.box((x0 + x1) / 2, y0, z, w, h - rise, 0.05, frame or col, 'wood', faces='xXyYZ')
    if b.near and slats:
        n = max(3, int((h - rise) / 0.16)); m = 0.07
        for i in range(n): y = y0 + m + (h - rise - 2 * m) * i / n; b.quad((x0 + m, y, z + 0.055), (x1 - m, y, z + 0.055), (x1 - m, y + (h - rise - 2 * m) / n * 0.8, z + 0.028), (x0 + m, y + (h - rise - 2 * m) / n * 0.8, z + 0.028), mixc(col, '#000000', 0.12), 'wood', step=9)


def paint(b, x0, x1, top, z, holes, depth):
    """today's colours of a ground floor (photo of December 2024): a red foot, a yellow band, navy above"""
    for y0, y1, c in ((0, 0.98, RED), (0.98, 1.3, YELLOW), (1.3, top, NAVY)):
        b.wall(x0, x1, y0, y1, z, c, holes=[(h[0], h[1], max(h[2], y0), min(h[3], y1)) for h in holes if h[2] < y1 and h[3] > y0], depth=depth, bands=True)


def station(lod):
    b = Builder(lod, 1.5); H, HW, D, DW = 7.5, 4.5, 13.0, 11.0; zf, zw = D / 2, D / 2 - 1.0; near = b.near; L0, L1 = 5.0, 6.3
    # ---- centre block: louvre groups in one row, a clock in the middle of it, two wide openings with ring screens
    holes = [(s * 4.6 - 1.9, s * 4.6 + 1.9, 0, 3.0) for s in (-1, 1)] + [(-0.75, 0.75, 0, 2.6)]
    lou = [(s * (1.35 + i * 1.5), s * (1.35 + i * 1.5 + 1.0)) for s in (-1, 1) for i in range(6)]; lou = [(min(a), max(a)) for a in lou]
    paint(b, -11, 11, 4.05, zf, holes, 0.3); b.wall(-11, 11, 4.05, H, zf, WHITE, holes=[(a, c, L0, L1) for a, c in lou], depth=0.3)
    for a, c in lou:
        if near:
            b.quad((a, L0, zf - 0.28), (c, L0, zf - 0.28), (c, L1, zf - 0.28), (a, L1, zf - 0.28), '#26221e', step=9)
            for k in range(5): b.box((a + c) / 2, L0 + 0.05 + k * 0.255, zf - 0.13, c - a, 0.075, 0.24, WHITE)
        else: b.quad((a, L0, zf - 0.1), (c, L0, zf - 0.1), (c, L1, zf - 0.1), (a, L1, zf - 0.1), '#77736a')
    b.box(0, 0, 0, 21.98, H, D - 0.02, WHITE, faces='xXYz')
    for z, w in ((zf, 22), (-zf, 22)): b.box(0, H - 0.0, z - np.sign(z) * 0.12, w, 0.28, 0.24, '#e3dfd2')
    for s in (-1, 1): b.box(s * 10.88, H, 0, 0.24, 0.28, D - 0.5, '#e3dfd2')
    # the clock is gone: only the ring it left in the plaster
    with b.at((0, 6.78, zf), rx=np.pi / 2): b.lathe([(0.62, 0), (0.62, 0.02), (0.575, 0.02), (0.575, 0)], '#cfcabd', (0, 0, 0), 32 if near else 14, cap=False, smooth=False)
    # openings: folding gates pushed half aside, dark hall behind, ring screens
    for s in (-1, 1):
        x = s * 4.6; b.quad((x - 1.9, 0, zf - 1.6), (x + 1.9, 0, zf - 1.6), (x + 1.9, 3, zf - 1.6), (x - 1.9, 3, zf - 1.6), '#4a4540')
        if near:
            for i in range(9): gx = x - 1.85 + i * 0.13 * (1 if i < 5 else 1) + (0 if i < 5 else 2.55); b.box(gx, 0.02, zf - 0.22, 0.035, 2.85, 0.05, '#1c2236', 'smooth', gloss=0.35, faces='xXZ')
            for sx in (-1.55, 1.55):
                for k in range(7): b.tube([(x + sx - 0.3, 0.2 + k * 0.38, zf - 0.2), (x + sx + 0.3, 0.58 + k * 0.38, zf - 0.2)], 0.014, '#1c2236', 4); b.tube([(x + sx + 0.3, 0.2 + k * 0.38, zf - 0.2), (x + sx - 0.3, 0.58 + k * 0.38, zf - 0.2)], 0.014, '#1c2236', 4)
        else: b.quad((x - 1.9, 0, zf - 0.2), (x - 1.1, 0, zf - 0.2), (x - 1.1, 2.9, zf - 0.2), (x - 1.9, 2.9, zf - 0.2), '#2a3148')
        for sx in (-1, 1): # rings of concrete, four wide, ten high
            cx = x + sx * 2.75
            if abs(cx) > 1.5 and near:
                b.box(cx, 0.0, zf + 0.02, 1.25, 3.2, 0.06, '#11151f', faces='Z')
                for j in range(10):
                    for i in range(4):
                        with b.at((cx - 0.45 + i * 0.3, 0.3 + j * 0.3, zf + 0.04), rx=np.pi / 2): b.lathe([(0.15, 0), (0.15, 0.09), (0.105, 0.09), (0.105, 0)], '#2c3868', (0, 0, 0), 10, cap=False, smooth=False)
            elif abs(cx) > 1.5: b.box(cx, 0, zf + 0.02, 1.25, 3.2, 0.06, '#28304f', faces='Z')
    b.box(0, 0, zf - 0.25, 1.3, 2.5, 0.08, '#25305c', 'wood', faces='Z')
    # ---- wings
    for s in (-1, 1):
        cx = s * 19.5; o = [(-7.0, 'w'), (-4.2, 'd'), (-1.2, 'w'), (1.6, 'w'), (4.6, 'd'), (7.2, 'w')]; hs = [(cx + ox - (0.55 if t == 'w' else 0.6), cx + ox + (0.55 if t == 'w' else 0.6), 1.1 if t == 'w' else 0.02, 2.55) for ox, t in o]
        paint(b, cx - 8.5, cx + 8.5, 3.0, zw, hs, 0.22); b.wall(cx - 8.5, cx + 8.5, 3.0, HW, zw, WHITE)
        for (a, c, y0, y1), (_, t) in zip(hs, o):
            m = (a + c) / 2; g = '#2b3a78' if t == 'd' or hash01(a, 2) < .4 else '#b9c0c4'
            leaf(b, a + 0.02, m - 0.01, y0, y1, zw - 0.16, g); leaf(b, m + 0.01, c - 0.02, y0, y1, zw - 0.16, g)
            if near: b.box(m, y1 + 0.02, zw + 0.03, c - a + 0.3, 0.09, 0.1, '#dcd8ca')
            for q in (-0.32, 0.0, 0.32) if near else (): b.box(m + q, 3.85, zw + 0.004, 0.17, 0.17, 0.02, '#3a3631', faces='Z')
        b.box(cx, 0, zw - DW / 2, 17, HW, DW - 0.02, WHITE, faces=('xYz' if s < 0 else 'XYz')); b.box(cx, HW, zw - 0.12, 17, 0.25, 0.24, '#e3dfd2'); b.box(cx + s * 8.38, HW, zw - DW / 2, 0.24, 0.25, DW - 0.5, '#e3dfd2')
        # the coloured band runs on along the wing as a thin sun shade
        b.box(cx + s * 0.02, 3.05, zw + 0.42, 17.1, 0.09, 0.84, '#e6e2d6', faces='xXyY'); b.box(cx + s * 0.02, 3.0, zw + 0.86, 17.1, 0.26, 0.06, NAVY, 'smooth', gloss=0.2)
    # ---- canopy on quarter arches
    b.box(0, 4.0, zf + 1.25, 24, 0.14, 2.5, '#e9e5d9', bevel=0.02); b.box(0, 3.93, zf + 2.53, 24.12, 0.35, 0.08, NAVY, 'smooth', gloss=0.2)
    for s in (-1, 1): b.box(s * 12.03, 3.93, zf + 1.25, 0.08, 0.35, 2.55, NAVY, 'smooth', gloss=0.2)
    for x in (-10.4, -7.45, -1.72, 1.72, 7.45, 10.4):
        t = np.linspace(0, np.pi / 2, 7 if near else 4); arc = [(2.15 * np.sin(a) + 0.0, 4.0 - 2.1 * (1 - (1 - np.cos(a)) ** 0.8) * 1.0) for a in t]
        P = [(0.0, 1.75)] + [(2.2 * (1 - np.cos(a)), 1.75 + 2.25 * np.sin(a) ** 0.9) for a in t[1:]]  # out along the wall, then under the slab
        for i in range(len(P) - 1):
            (d0, y0), (d1, y1) = P[i], P[i + 1]
            for sx in (-0.11, 0.11): q = [(x + sx, y0, zf + d0), (x + sx, y1, zf + d1), (x + sx, 4.0, zf + d1), (x + sx, 4.0, zf + d0)]; b.quad(*(q if sx < 0 else q[::-1]), WHITE)
            b.quad((x - 0.11, y0, zf + d0), (x + 0.11, y0, zf + d0), (x + 0.11, y1, zf + d1), (x - 0.11, y1, zf + d1), '#d9d5c8')
        del arc
    b.box(0, 0, zf + 1.3, 25, 0.16, 3.4, '#a79c8c', 'concrete', bevel=0.02)   # step along the front
    for i in range(26 if near else 0): b.box(-12.5 + i + 0.0, 0.0, zf + 3.04, 0.5, 0.165, 0.1, '#b8322c', 'concrete')
    # ---- the board on the canopy, in front of the louvres (letters: a picture)
    b.box(0, 4.16, zf + 0.42, 4.62, 1.26, 0.07, '#e9e6dc', 'smooth', bevel=0.01); b.box(0, 4.22, zf + 0.47, 4.5, 1.14, 0.03, NAVY, 'smooth', gloss=0.3)
    for s in (-1, 1): b.box(s * 1.6, 4.1, zf + 0.2, 0.06, 1.0, 0.4, '#6e6a62')
    # ---- the platform side: roof on Y posts
    b.box(0, 0, -zf - 3.4, 58, 0.75, 6.8, '#a89f90', 'concrete')
    b.box(0, 4.6, -zf - 3.6, 52, 0.16, 6.2, '#cfcabd', 'concrete')
    for i in range(9):
        x = -24 + i * 6; b.box(x, 0.75, -zf - 3.6, 0.26, 2.4, 0.26, WHITE, faces='xXzZ')
        for s in (-1, 1): b.tube([(x, 3.1, -zf - 3.6), (x, 4.62, -zf - 3.6 + s * 2.2)], 0.11, WHITE, 5)
    return b


MODELS = {'station': station}


# ---- Phsar Nat: a long hall, at its front end a stepped pyramid of five tiers and the free white tower -------------------------
YEL, SLAB, LOUV, ROOFM, FASC, TOWER = '#E3BE5A', '#C9B68C', '#4E3A2C', '#A89A84', '#8C959E', '#F2ECE1'


def market(lod):
    b = Builder(lod, 1.8); near = b.near; W, zf, BASE = 24.0, 26.8, 4.0
    TW = [1.0, .84, .68, .50, .26]; hs = [1.55, 1.75, 1.75, 1.75, 2.4]; ylev = [BASE + sum(hs[:i]) for i in range(5)]; top = ylev[4]   # both ends step up like a pyramid
    GG, GD = '#dbe5d8', '#a9b6ab'      # the lean-to: pale grey-green sheet
    def tier(w, y, h, z, depth, n, back_end=False):
        """one storey of the end wall: yellow band, louvres in groups of three between posts, thin projecting slab round the corners"""
        b.box(0, y, z - depth / 2, w, 0.5, depth, YEL, faces='xXZ'); pw = w / n
        for i in range(n):
            x0 = -w / 2 + i * pw
            for q in range(3): a = x0 + 0.16 + q * (pw - 0.32) / 3; c = a + (pw - 0.32) / 3 - 0.09; b.louvre(a, c, y + 0.5, y + h - 0.12, z - 0.10, LOUV, pitch=0.27 if not back_end else 0.45, depth=0.1, back=0.12)
            b.box(x0, y + 0.5, z - 0.12, 0.34, h - 0.62, 0.24, YEL, faces='xXZ')
            if near and not back_end:
                for q in (1, 2): b.box(x0 + 0.115 + q * (pw - 0.32) / 3 , y + 0.5, z - 0.10, 0.10, h - 0.62, 0.12, '#cfa94e', faces='xXZ')
        b.box(w / 2, y + 0.5, z - 0.12, 0.34, h - 0.62, 0.24, YEL, faces='xXZ')
        for s in (-1, 1): b.box(s * (w / 2 - 0.1), y + 0.5, z - depth / 2 - 0.1, 0.2, h - 0.62, depth - 0.1, YEL, faces='xX')
        b.box(0, y + h - 0.12, z - depth / 2 + 0.65, w + 2.6, 0.12, depth + 1.3, SLAB, 'concrete', faces='xXyYZ')
        if near: b.box(0, y + h - 0.17, z + 1.27, w + 2.62, 0.17, 0.05, '#b6a47c', 'concrete', faces='xXYZ')
    for turn in (0, np.pi):
        with b.at((0, 0, 0), ry=turn):
            for i in range(4): tier(W * TW[i], ylev[i], hs[i], zf - 1.3 * i, 6 + i, [8, 7, 5, 4][i] if near or not turn else 2, turn > 0)
            w, y, z = W * TW[4], top, zf - 5.2      # the box on top: taller, one window in four parts
            b.box(0, y, z - z / 2, w, 2.5, z, YEL, faces='xXZ')
            for q in (-1, 1): b.louvre(q * 0.72 - 0.62, q * 0.72 + 0.62, y + 0.55, y + 1.95, z + 0.02, LOUV, pitch=0.2, back=0.01); b.box(q * 1.42, y + .5, z + .03, .12, 1.5, .1, '#f1e2b4', faces='xXZ')
            b.box(0, y + .5, z + .03, .16, 1.5, .1, '#f1e2b4', faces='xXZ'); b.box(0, y + 1.2, z + .04, 2.7, .1, .1, '#f1e2b4', faces='yYZ'); b.box(0, y + 2.5, z / 2 + .5, w + 1.6, .14, z + 1, SLAB, 'concrete')
    # ---- the long body: clerestory, shallow sheet roofs, yellow band
    z1 = zf - 8.5; z0 = -z1
    for s in (-1, 1):
        x = s * W * .26 / 2; n = 26 if near else 9; dz = (z1 - z0) / n
        with b.at((x, 0, 0), ry=s * np.pi / 2):
            for i in range(n): a = z0 + i * dz; b.louvre(a + 0.18, a + dz - 0.18, top + 0.5, top + 2.0, 0.04, LOUV, pitch=0.36, back=0.02)
        xe = s * (W / 2 + 0.7); ye = BASE + 2.6; yr = top - 0.1; P = [(x, yr, z1 + 1), (xe, ye, z1 + 1), (xe, ye, z0 - 1), (x, yr, z0 - 1)]   # corrugated sheet with patches of rust
        patch = lambda V, N: np.where((hash01(np.round(V[:, 2] / 3.1), np.round(V[:, 0] / 3.4)) > .8)[:, None], rgb('#a5775a')[None], rgb(ROOFM)[None] * (0.9 + 0.2 * hash01(np.round(V[:, 2] / 2.2), 4.0))[:, None])
        b.quad(*P[::-1], patch, 'sheet', n=np.array([s * np.sin(np.radians(17)), np.cos(np.radians(17)), 0]))
        b.box(s * W / 2, BASE, 0, 0.3, 2.6, z1 - z0 + 1, YEL, faces='xX')
        with b.at((s * (W / 2 + .16), 0, 0), ry=s * np.pi / 2):
            for i in range(n if near else 0): a = z0 + i * dz; b.louvre(a + 0.2, a + dz - 0.2, BASE + 1.0, BASE + 2.2, 0.02, LOUV, pitch=0.36, back=0.01)
    # ---- the first ring of stalls: ONE regular lean-to round the whole hall, one height, cut corners, a straight fascia; patched
    # tarpaulins, rusty sheets and tables stand in front of it
    X, Z, CH, Y0, Y1 = W / 2 + 5.8, zf + 4.8, 3.2, 3.3, 4.05; ix, iz = W / 2 + .1, zf + .1; dark = '#3b3029'
    ring = [((-X + CH, Z), (X - CH, Z), (ix, iz), (-ix, iz)), ((X - CH, Z), (X, Z - CH), (ix, iz), None), ((X, Z - CH), (X, -Z + CH), (ix, -iz), (ix, iz)), ((X, -Z + CH), (X - CH, -Z), (ix, -iz), None),
            ((X - CH, -Z), (-X + CH, -Z), (-ix, -iz), (ix, -iz)), ((-X + CH, -Z), (-X, -Z + CH), (-ix, -iz), None), ((-X, -Z + CH), (-X, Z - CH), (-ix, iz), (-ix, -iz)), ((-X, Z - CH), (-X + CH, Z), (-ix, iz), None)]
    tarps = ['#2f6fb8', '#3f86c4', '#8d8a82', '#b9b0a0', '#a5553a', '#c9b48a', '#4f8f6a', '#c8452f']
    for e, (p, q, i1, i0) in enumerate(ring):
        L = np.hypot(q[0] - p[0], q[1] - p[1]); ry = np.arctan2(-(q[1] - p[1]), q[0] - p[0]); mid = ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2); up = lambda c: (c[0], Y1, c[1]); lo = lambda c: (c[0], Y0 + .05, c[1])
        tint = lambda V, N: rgb(GG)[None] * (.93 + .12 * hash01(np.round((V[:, 0] + V[:, 2]) / 2.4), 3.0))[:, None]
        if i0: b.quad(lo(p), lo(q), up(i1), up(i0), tint, 'sheet', n=np.array([0, 1.0, 0]))
        else: b.poly([lo(p), lo(q), up(i1)], GG, 'sheet')
        with b.at((mid[0], 0, mid[1]), ry=ry):   # local x along the edge, +z outwards
            b.box(0, Y0 - .55, 0, L + .05, .95, .06, GG, 'sheet', faces='zZyY'); b.box(0, Y0 - .57, .03, L + .06, .07, .05, GD, 'sheet', faces='yYZ'); b.box(0, Y0 + .36, .03, L + .06, .06, .05, GD, 'sheet', faces='yYZ')
            n = max(1, round(L / 3.0)); w = L / n; b.quad((-L / 2 - .6, 0, -3.3), (L / 2 + .6, 0, -3.3), (L / 2 + .6, Y0 + .4, -3.3), (-L / 2 - .6, Y0 + .4, -3.3), dark, step=9)
            for i in range(n):
                a = -L / 2 + i * w; m = a + w / 2; h = lambda *k: hash01(e, i, *k); b.box(a, 0, -.12, .12, Y0 - .5, .12, '#8b958c', faces='xXzZ')
                g = ['#6F8A2C', '#e08a2a', '#b8402e', '#d9b24a', '#7a9a4a', '#e0762a', '#e0d6c0'][int(h(9) * 7)]; b.box(m, 0, -.9, w * .86, .78, 1.3, ['#8a6a48', '#2A62B8', '#6a7a80'][i % 3], 'wood', faces='xXYZ')
                if near:
                    for k in range(4): x = a + (k + .6) * w / 4.4; b.lathe([(.36, 0), (.42, .16), (.30, .3), (.12, .42), (0, .45)], g if k % 2 else mixc(g, '#e8d9a0', .35), (x, .78, -.85 + .25 * (k % 2)), 8, 'smooth')
                    for k in range(3): x = a + (k + .7) * w / 3.6; b.box(x, 1.85, -.4, .16, .6, .1, ['#8a3a2a', '#d8a04a', '#c85a7a'][(i + k) % 3], 'cloth')
                if h(4) > .34:   # an awning of whatever there was, on crooked poles
                    d = 1.3 + .7 * h(3); h1 = 2.05 + .25 * h(1); h0 = 2.68; x0, x1 = a + .1 + .3 * h(2), a + w - .1 - .3 * h(6); c = tarps[int(h(5) * 8)]; sf = 'sheet' if c in ('#8d8a82', '#b9b0a0', '#a5553a') else 'cloth'; sag = -.12 if sf == 'cloth' else 0; xm = (x0 + x1) / 2
                    for u, v, su, sv in ((x0, xm, 0, sag), (xm, x1, sag, 0)):
                        b.quad((u, h1 + su, d), (v, h1 + sv, d), (v, h0 + sv * .6, .06), (u, h0 + su * .6, .06), c, sf, step=9, n=np.array([0, .9, .4])); b.quad((v, h1 + sv - .03, d), (u, h1 + su - .03, d), (u, h0 + su * .6 - .03, .06), (v, h0 + sv * .6 - .03, .06), mixc(c, '#201810', .5), sf, step=9, n=np.array([0, -.9, -.4]))
                    for x in (x0 + .05, x1 - .05): b.box(x, 0, d - .06, .07, h1, .07, '#7a6a58', 'wood', faces='xXzZ')
                    if near and h(7) > .45: b.box(xm, 0, d - .75, w * .55, .5, .8, '#9a7a52', 'wood', faces='xXYZ'); [b.lathe([(.3, 0), (.36, .14), (.22, .3), (0, .36)], ['#e8892c', '#7f9a34', '#d8b23a'][int(h(8) * 3)], (xm + (k - 1) * .62, .5, d - .72), 8, 'smooth') for k in range(3)]
    # ---- the clock tower: a wide lower half that grows out of the middle of the stepped gable, a step at the ridge, the slim upper half; twelve strokes, no hands
    T0, T1, YR, H = 3.95, 3.0, top + 2.95, 24.4; zt = zf + .95 - T0 / 2; slot, line = '#26221e', '#ddd6c8'
    with b.at((0, 0, zt)):
        b.box(0, 0, 0, T0, YR, T0, TOWER, faces='xXzZ'); b.box(0, YR, 0, T0 + .24, .2, T0 + .24, '#efe9dc', 'concrete', bevel=.02); b.box(0, YR + .2, 0, T0 - .4, .3, T0 - .4, TOWER); b.box(0, YR + .5, 0, T1, H - YR - .5, T1, TOWER, faces='xXzZ')
        for f in range(4):
            with b.at((0, 0, 0), ry=f * np.pi / 2):
                z = T0 / 2 + .012
                for lv in range(6):
                    y = BASE + 1.1 + lv * 1.72
                    if y > YR - 1.3 or (f % 2 and y < top - 1): continue
                    for q in (-1, 0, 1): b.box(q * .92, y, z - .02, .40, .95, .04, slot, 'smooth', faces='Z')
                    if near: b.box(0, y - .22, z, T0, .07, .05, line)
                z = T1 / 2 + .012; ys = YR + 1.0; hh = H - 4.3 - ys
                for q in (-1, 0, 1): b.box(q * .74, ys, z - .02, .40, hh, .04, slot, 'smooth', faces='Z')
                for q in (-.37, .37, -1.12, 1.12) if near else (): b.box(q, ys - .3, z + .05, .15, hh + .6, .12, TOWER, faces='xXZY')
                for i in range(12):
                    a = i / 12 * 2 * np.pi
                    with b.at((np.sin(a) * 1.02, H - 1.75 + np.cos(a) * 1.02, z), rz=-a): b.box(0, -.20, 0, .13, .38 if i % 3 else .48, .05, '#1c1b1a', 'smooth', faces='xXyYZ')
                if near: b.box(0, H - 3.35, z, T1, .09, .06, line)
        b.box(0, H, 0, T1 + 1.5, .2, T1 + 1.5, '#efe9dc', 'concrete', bevel=.02)
        for r, y, h in ((1.35, .2, .75), (.95, .95, .55), (.5, 1.5, .4)): b.lathe([(r, 0), (r, h), (0, h)], TOWER if h > .5 else '#d9d2c2', (0, H + y, 0), 8, smooth=False)
        b.tube([(0, H + 1.8, 0), (0, H + 7.0, 0)], [.09, .035], '#cfcac0', 6)
    return b


# ---- the residence: hipped orange roof, projecting middle, arches, grey-blue shutters ----------------------------------------------
def residence(lod):
    b = Builder(lod, 1.7); near = b.near; W, D, E, wall, trim, shut, tile = 34.0, 16.0, 10.6, '#F2E3B0', '#FBF8EE', '#849BAB', '#D07A4C'; zf = D / 2 - 1.2; zc = zf + 2.2; cw = 9.6
    def window(x, y, h, z, w=1.25):
        leaf(b, x - w / 2 + .02, x - .01, y, y + h, z - .14, shut); leaf(b, x + .01, x + w / 2 - .02, y, y + h, z - .14, shut)
        if near:
            for s in (-1, 1): b.box(x + s * (w / 2 + .1), y, z + .03, .16, h, .08, trim, faces='xXZ')
            b.box(x, y + h, z + .05, w + .6, .2, .14, trim, bevel=.02); b.box(x, y - .16, z + .05, w + .5, .14, .16, trim)
    for s in (-1, 1):
        xs = [s * (cw / 2 + 2.05 + i * 3.55) for i in range(3)]; x0, x1 = sorted((s * cw / 2, s * W / 2)); hs = [(x - .63, x + .63, y, y + h) for x in xs for y, h in ((1.4, 2.7), (6.3, 2.9))]
        b.wall(x0, x1, 0, E, zf, wall, holes=hs, depth=.2)
        for x in xs: window(x, 1.4, 2.7, zf); window(x, 6.3, 2.9, zf)
        for i in range(4): x = s * (cw / 2 + .28 + i * 3.55 + (.0 if i else .1)); b.box(x, .9, zf + .06, .5, E - 1.3, .14, trim, faces='xXZ')
        with b.at((s * W / 2, 0, (zf - D / 2 - 1) / 2 - 1), ry=s * np.pi / 2): # the ends
            L = D + 0.0; ex = [-4.6, 0, 4.6]; b.wall(-L / 2 + .6, L / 2 - .6 + 1.2, 0, E, 0, wall, holes=[(x - .63, x + .63, y, y + h) for x in ex for y, h in ((1.4, 2.7), (6.3, 2.9))], depth=.2)
            for x in ex: window(x, 1.4, 2.7, 0); window(x, 6.3, 2.9, 0)
    with b.at((0, 0, zf - 15.4), ry=np.pi):   # the back, seen across the fields
        ex = [-14.6 + i * 3.65 for i in range(9)]; b.wall(-W / 2, W / 2, 0, E, 0, wall, holes=[(x - .63, x + .63, y, y + h) for x in ex for y, h in ((1.4, 2.7), (6.3, 2.9))], depth=.2)
        for x in ex: window(x, 1.4, 2.7, 0); window(x, 6.3, 2.9, 0)
        b.box(0, 4.8, .08, W, .28, .22, trim, faces='yYZ'); b.box(0, 0, .08, W, .9, .2, '#cfc2a0', 'blocks', faces='YZ')
    # the middle: three arches below, balcony, three arched windows above
    for y, h, rise, ac in ((.5, 3.9, .95, 0), (5.9, 3.5, .95, 1)):
        hs = [(x - .95, x + .95, y, y + h, rise) for x in (-2.75, 0, 2.75)]; b.wall(-cw / 2, cw / 2, 0 if not ac else 5.0, 5.0 if not ac else E, zc, wall, holes=hs, depth=.55, reveal='#e9dcb0')
        for x in (-2.75, 0, 2.75):
            b.quad((x - .95, y, zc - .54), (x + .95, y, zc - .54), (x + .95, y + h, zc - .54), (x - .95, y + h, zc - .54), '#5a4a3a' if not ac else '#8fa3b0', 'wood', step=9)
            if near:
                if ac:
                    for sx in (-1, 1): leaf(b, x + sx * .47 - .45, x + sx * .47 + .45, y, y + h - .95, zc - .5, shut)
                t = np.linspace(np.pi, 0, 11)
                for i in range(10): a0, a1 = t[i], t[i + 1]; yy = y + h - rise; r0, r1 = .97, 1.17; b.quad((x + np.cos(a0) * r0, yy + np.sin(a0) * r0, zc + .05), (x + np.cos(a1) * r0, yy + np.sin(a1) * r0, zc + .05), (x + np.cos(a1) * r1, yy + np.sin(a1) * r1, zc + .05), (x + np.cos(a0) * r1, yy + np.sin(a0) * r1, zc + .05), trim)
    for s in (-1, 1): b.box(s * cw / 2, 0, (zc + zf) / 2, .02, E, zc - zf, wall, faces='xX')
    for x in (-cw / 2 + .2, -1.38, 1.38, cw / 2 - .2): b.box(x, .5, zc + .07, .42, E - .6, .16, trim, faces='xXZ')
    b.box(0, 4.86, zc + .55, cw + .4, .22, 1.3, trim, 'concrete', bevel=.02); b.at((0, 0, 0)); b.rail(-cw / 2, cw / 2, 5.08, zc + 1.1, .85, trim, .26, .06, .1)
    b.box(0, 4.8, zf + .08, W, .28, .22, trim, faces='xXyYZ'); b.box(0, E - .35, zf + .16, W + .3, .35, .4, trim, faces='xXyYZ'); b.box(0, 0, zf + .08, W + .1, .9, .24, '#cfc2a0', 'blocks', faces='xXYZ'); b.box(0, E - .35, zc + .16, cw + .3, .35, .4, trim, faces='xXyYZ')
    b.box(0, 0, zc + 1.0, 7.4, .17, 2.4, '#b9ad98', 'concrete'); b.box(0, .17, zc + .75, 7.0, .17, 1.8, '#c3b7a2', 'concrete'); b.box(0, .34, zc + .5, 6.6, .17, 1.2, '#c9bda8', 'concrete')
    # roof
    zr = zf - 7.8 + .6; rc = lambda V, N: rgb(tile)[None] * (0.88 + .22 * hash01(np.round(V[:, 0] * .7), np.round(V[:, 1] * 1.6), np.round(V[:, 2] * .7)))[:, None]
    b.hip(0, E, zr, W, 14.8, 5.0, rc, over=.9, ridge=20)
    for a, c in (((-10, E + 5, zr), (10, E + 5, zr)), *(((s * 10, E + 5, zr), (s * (W / 2 + .9), E, zr + t * 8.3)) for s in (-1, 1) for t in (-1, 1))): b.tube([a, c], .17, trim, 6, 'plaster')
    if near:
        for i in range(26): b.box(-9.6 + i * .77, E + 5.1, zr, .12, .34, .06, trim)
    for s in (-1, 1): b.lathe([(.2, 0), (.1, .35), (.2, .6), (.03, 1.5)], trim, (s * 10, E + 5, zr), 8)
    # pediment over the middle with leaf scrolls, its own little roof running back into the big one
    pw, ph = cw + .8, 3.5; b.poly([(-pw / 2, E, zc + .25), (pw / 2, E, zc + .25), (0, E + ph, zc + .25)], trim)
    for s in (-1, 1):
        e = (s * (pw / 2 + .25), E - .05, zc + .5); r = (0, E + ph + .15, zc + .5); e1 = (e[0], e[1], zr + 2); r1 = (0, r[1], zr + .8); q = (e, r, r1, e1) if s < 0 else (r, e, e1, r1); b.quad(*(q[::-1] if s < 0 else q[::-1]), rc, 'tiles', n=np.array([s * .55, .83, 0])); b.tube([e, r], .14, trim, 5, 'plaster')
        b.lathe([(.22, 0), (.12, .4), (.2, .7), (.02, 1.7)], trim, (s * pw / 2, E + .1, zc + .4), 8)
        if near:
            for k, (x, y, r) in enumerate(((1.0, .8, .62), (2.3, .6, .48), (3.4, .42, .34), (.45, 1.9, .42))):
                t = np.linspace(0, 4.6, 12); b.tube([(s * (x + np.cos(a + k) * r * (1 - a / 6)), E + y + np.sin(a + k) * r * (1 - a / 6), zc + .3) for a in t], .06, '#d9cfae', 4, 'plaster')
    b.lathe([(.26, 0), (.14, .5), (.24, .8), (.02, 2.0)], trim, (0, E + ph + .1, zc + .4), 8)
    return b


def gate(lod):
    """the residence's fence: yellow posts with white bands and balls, dark green ironwork, a double gate under iron scrolls; 34 m"""
    b = Builder(lod, 3); G, Y, WH = '#0E433F', '#D3C56F', '#F6F2E4'; xs = [s * (2.4 + i * 2.9) for s in (-1, 1) for i in range(6)]
    for x in xs:
        big = abs(x) < 3; h = 3.0 if big else 2.0; w = .7 if big else .46; b.box(x, 0, 0, w, h, w, Y, bevel=.03); b.box(x, h - .5, 0, w + .1, .1, w + .1, WH, bevel=.02); b.box(x, 0, 0, w + .1, .3, w + .1, WH, bevel=.02); b.box(x, h, 0, w + .16, .12, w + .16, WH, bevel=.02); b.ball((x, h + .12 + w * .4, 0), w * .42, WH, 10, 'plaster')
    for s in (-1, 1):
        for i in range(5):
            a, c = sorted((s * (2.4 + i * 2.9), s * (2.4 + (i + 1) * 2.9))); b.box((a + c) / 2, 0, 0, c - a, .55, .26, Y, faces='YzZ')
            if b.near:
                for k in range(9): b.box(a + .4 + k * (c - a - .8) / 8, .55, 0, .035, 1.15, .035, G, 'smooth', faces='xXzZ')
                for y in (.72, 1.5): b.box((a + c) / 2, y, 0, c - a - .4, .05, .05, G, 'smooth')
            else: b.quad((a, .55, 0), (c, .55, 0), (c, 1.5, 0), (a, 1.5, 0), mixc(G, '#c9c4a0', .55), 'smooth')
        for k in range(9): b.box(s * (.12 + k * .235), .12, .1, .04, 2.1 + .35 * np.sin(k / 8 * 1.5), .04, G, 'smooth', faces='xXzZ')
        for y in (.2, 1.1, 2.0): b.box(s * 1.05, y, .1, 2.0, .07, .05, G, 'smooth')
        for k in range(4): t = np.linspace(0, 5.2, 10); cx = s * (.35 + k * .5); b.tube([(cx + np.cos(a) * .24 * (1 - a / 7), 3.25 + .28 * np.cos(cx * .6) + np.sin(a) * .24 * (1 - a / 7), 0) for a in t], .025, G, 4)
        b.box(s * 4.6, 0, 1.6, .5, .34, 1.0, '#8a8378', 'concrete', bevel=.03); b.tube([(s * 4.6, .52, .9), (s * 4.6, .72, 2.9)], [.2, .13], '#23282a', 10, 'smooth', gloss=.4, metal=.3)   # old cannons
    t = np.linspace(-1, 1, 13); b.tube([(u * 2.1, 3.0 + .75 * np.sqrt(max(0, 1 - u * u)), 0) for u in t], .045, G, 5)
    return b


# ---- the old bridge: three open concrete arches, cream-yellow posts, two pipes; 68 m along z --------------------------------------
def bridge(lod):
    b = Builder(lod, 3); C, P, OC = '#C9D3D6', '#EBDDA0', '#c9a868'; L = 68.0; y = lambda z: 3.1 + .55 * (1 - (z / (L / 2)) ** 2); near = b.near; n = 34 if near else 12; zs = np.linspace(-L / 2, L / 2, n + 1)
    for a, c in zip(zs, zs[1:]):
        b.quad((-3, y(a), a), (-3, y(c), c), (3, y(c), c), (3, y(a), a), '#8f8a82', 'concrete'); b.quad((-3, y(a) - .35, a), (3, y(a) - .35, a), (3, y(c) - .35, c), (-3, y(c) - .35, c), C, 'concrete')
        for s in (-1, 1): q = [(s * 3, y(a) - .35, a), (s * 3, y(c) - .35, c), (s * 3, y(c) + .08, c), (s * 3, y(a) + .08, a)]; b.quad(*(q if s < 0 else q[::-1]), OC, 'plaster')
    for s in (-1, 1):
        for i in range(24): z = -L / 2 + 1 + i * (L - 2) / 23; b.box(s * 2.85, y(z), z, .28, 1.05, .28, P, bevel=.02); b.box(s * 2.85, y(z) + 1.05, z, .38, .08, .38, P)
        for h in (.45, .85): b.tube([(s * 2.85, y(z) + h, z) for z in zs[::2]], .035, '#b9b6a8', 5)
    span = 20.0
    for k in (-1, 0, 1):   # ribs, posts and struts of the arches
        z0 = k * 21.0
        for s in (-1, 1):
            x = s * 2.5; t = np.linspace(-1, 1, 15 if near else 7); arc = lambda u: (x, y(z0 + u * span / 2) - .5 - 3.4 * u * u, z0 + u * span / 2); b.tube([arc(u) for u in t], .24, C, 5, 'concrete')
            for u in (-.86, -.68, -.5, .5, .68, .86): p = arc(u); b.box(x, p[1], p[2], .2, y(p[2]) - .3 - p[1], .2, C, 'concrete', faces='xXzZ')
            if near:
                for u, v in ((-.86, -.68), (-.68, -.5), (.86, .68), (.68, .5)): p = arc(u); q = arc(v); b.tube([(x, p[1], p[2]), (x, y(q[2]) - .35, q[2])], .07, C, 4, 'concrete')
        if near:
            for u in np.linspace(-.8, .8, 6): p = arc(u); b.box(0, p[1] - .1, p[2], 5, .2, .2, C, 'concrete', faces='yYzZ')
    for z in (-31.5, -10.5, 10.5, 31.5): b.box(0, -4, z, 6.4, 4.3, 1.5, C, 'concrete', bevel=.05); b.box(0, -4, z, 7.4, 2.2, 2.1, '#6b5a48', 'wood', bevel=.05)
    return b


# ---- one bay of Street 1; four kinds -------------------------------------------------------------------------------------------------
def bay(kind):
    wall, shut, sh2, fas = [('#DDBB4F', '#226542', 'arch', '#a8342c'), ('#E9D9A8', '#6B3A34', 'twin', '#2f5fa8'), ('#D9A94A', '#2c6e62', 'twin', '#2f7d4a'), ('#CFE0D2', '#226542', 'arch', '#c98a2e'), ('#E2C46A', '#6B3A34', 'balcony', '#8a3a5a')][kind]
    def f(lod):
        b = Builder(lod, 1.6); near = b.near; W = 4.28; WH = '#F4F0E2'; H = 7.0
        up = {'arch': [(-1.15, 1.15, 4.35, 6.3, 1.0)], 'twin': [(-1.6, -.45, 4.35, 6.2, .55), (.45, 1.6, 4.35, 6.2, .55)], 'balcony': [(-1.0, 1.0, 4.0, 6.25, .8)]}[sh2]
        b.wall(-W / 2, W / 2, 0, H, 0, wall, holes=[(-1.85, 1.85, 0, 2.9)] + up, depth=.35)
        for a, c, y0, y1, r in up:
            m = (a + c) / 2; b.quad((a, y0, -.3), (c, y0, -.3), (c, y1, -.3), (a, y1, -.3), mixc(shut, '#000000', .35), 'wood', step=9); open_ = hash01(kind, a) > .4
            if near:
                for s in (-1, 1): leaf(b, m + (.01 if s > 0 else -(c - a) / 2), m + ((c - a) / 2 if s > 0 else -.01), y0, y1 - r, -.27, shut)
                t = np.linspace(np.pi, 0, 11); R = (c - a) / 2
                for i in range(10):
                    p = [(m + np.cos(q) * R * k, y1 - r + np.sin(q) * r * k, z) for q, k, z in ((t[i], 1.02, .06), (t[i + 1], 1.02, .06), (t[i + 1], 1.02 + .16 / R, .06), (t[i], 1.02 + .16 / R, .06))]; b.quad(*p, WH)
                for s in (-1, 1): b.box(m + s * (R + .08), y0, .03, .16, y1 - r - y0, .06, WH, faces='xXZ')
                b.box(m, y0 - .14, .08, c - a + .5, .14, .2, WH)
        if sh2 == 'balcony': b.box(0, 3.75, .5, 3.4, .16, 1.0, WH, 'concrete', bevel=.02); b.rail(-1.65, 1.65, 3.91, .93, .85, WH, .24, .07, .1)
        if near:
            with b.at((0, 6.68, .02), rx=np.pi / 2): b.lathe([(.24, 0), (.24, .05), (.14, .05), (.14, 0)], WH, seg=12, cap=False)
            b.box(0, 6.68, .0, .2, .02, .02, '#4a3f33')
        b.box(0, 3.3, .05, W, .16, .14, WH, faces='yYZ'); b.box(0, 6.86, .1, W, .16, .3, WH, faces='yYZ')
        # shop: dark room, counter, half of a folding gate; sheet awning; goods under a blue cloth
        b.quad((-1.85, 0, -2.2), (1.85, 0, -2.2), (1.85, 2.9, -2.2), (-1.85, 2.9, -2.2), '#5a4b3e'); b.quad((-1.85, 0, -.35), (1.85, 0, -.35), (1.85, 0, -2.2), (-1.85, 0, -2.2), '#8a7a68', 'tiles')
        for s in (-1, 1): q = [(s * 1.85, 0, -.35), (s * 1.85, 0, -2.2), (s * 1.85, 2.9, -2.2), (s * 1.85, 2.9, -.35)]; b.quad(*(q if s < 0 else q[::-1]), '#7a6a58')
        if near:
            for i in range(7): b.box(-1.8 + i * .12, 0, -.2, .03, 2.85, .05, '#77838a', 'smooth', metal=.4, gloss=.4, faces='xXZ')
            g = ['#c84a3a', '#e0b23c', '#4a8fb8', '#7aa04a', '#e8e0d0'][kind]
            for i in range(4): b.box(-1.2 + i * .85, .0, -1.0 + .3 * (i % 2), .7, .8 + .25 * (i % 3), .6, mixc(g, '#8a6a48', .3 * (i % 2)), 'wood'); b.box(-1.2 + i * .85, .85 + .25 * (i % 3), -1.0, .5, .3, .4, g, 'smooth')
            for i in range(3): b.box(-.9 + i * 1.0, 1.6, -2.1, .8, .9, .3, ['#e8d9b0', g, '#8fb0c0'][i], 'smooth')
        aw = ['#e6dfcc', '#c9c4b6', '#8fa6b4', '#d9cfb8', '#a8664a'][kind]; b.quad((-W / 2 + .05, 2.72, 2.3), (W / 2 - .05, 2.72, 2.3), (W / 2 - .05, 3.28, .05), (-W / 2 + .05, 3.28, .05), aw, 'sheet'); b.quad((W / 2 - .05, 2.70, 2.3), (-W / 2 + .05, 2.70, 2.3), (-W / 2 + .05, 3.26, .05), (W / 2 - .05, 3.26, .05), '#6d665c', 'sheet')
        b.quad((-W / 2 + .05, 2.46, 2.31), (W / 2 - .05, 2.46, 2.31), (W / 2 - .05, 2.74, 2.31), (-W / 2 + .05, 2.74, 2.31), fas, 'cloth')
        for s in (-1, 1): b.tube([(s * 1.9, 0, 2.15), (s * 1.9, 2.72, 2.15)], .035, '#8b8f90', 5)
        # party wall with its little pillar and urn, tiled roof
        b.box(-W / 2, 0, -6, .24, H, 12.02, '#d8c48c', faces='xXzZ')
        rf = lambda V, N: np.where((hash01(np.round(V[:, 0] * .8), np.round(V[:, 2] * .9), kind) > .86)[:, None], rgb('#9a7a64')[None], mixc('#D05B41', '#DE8255', .35)[None] * (.86 + .24 * hash01(np.round(V[:, 0] * 1.1), np.round(V[:, 2] * 1.3), kind + 2.))[:, None])
        b.gable(0, H, -5.2, W - .2, 10.4, 2.6, rf, over=.45, side=-.02, thick=.09)
        with b.at((-W / 2, 0, -5.2)):
            pr = [(5.75, 7.0), (5.75, 7.35), (0, 10.25), (-5.75, 7.35), (-5.75, 7.0)]; w = .13
            for s in (-1, 1): q = [(s * w, p[1], p[0]) for p in pr]; b.poly(q[::-1] if s > 0 else q, '#cbbd9a')
            for i in range(1, 3): p, q = pr[i], pr[i + 1]; b.quad((-w, p[1], p[0]), (w, p[1], p[0]), (w, q[1], q[0]), (-w, q[1], q[0]), '#a59a82')
            b.box(0, 7.0, 5.5, .42, .75, .42, WH, bevel=.02); b.lathe([(.12, 0), (.1, .08), (.24, .28), (.2, .44), (.1, .5), (.14, .56), (.02, .72)], WH, (0, 7.75, 5.5), 10)
        b.box(0, 0, -11.9, W, H, .2, '#cdb98a', faces='z')
        with b.at((0, 0, -12.0), ry=np.pi):   # behind: kitchen under a sheet roof, two shuttered windows, a water tank
            b.box(-.5, 0, .9, 3.0, 2.3, 1.8, '#b9a47c', faces='xXZ'); b.quad((-2.1, 2.3, 2.1), (1.15, 2.3, 2.1), (1.15, 2.9, 0), (-2.1, 2.9, 0), '#8d8f90', 'sheet', n=np.array([0, .96, .27])); b.box(-.9, 0, 1.83, .85, 1.95, .04, '#4b6f63', 'wood', faces='Z')
            for x in (-1.05, 1.0): b.box(x, 4.0, .03, 1.0, 1.35, .06, shut, 'wood', faces='xXYZ'); b.box(x, 5.35, .1, 1.3, .1, .3, WH, faces='yYZxX')
            if near: b.lathe([(.42, 0), (.42, 1.0), (.1, 1.1)], '#a9b4bb', (1.6, 0, .6), 12, gloss=.5, metal=.4)
        return b
    return f


MODELS.update(market=market, residence=residence, gate=gate, bridge=bridge, **{f'bay{i}': bay(i) for i in range(5)})


if __name__ == '__main__':
    out, names = sys.argv[1], sys.argv[2:] or list(MODELS); done = {}
    for n in names:
        done[n] = MODELS[n](0).finish(dirt=0.35, streak=0.25); done[n + '_far'] = MODELS[n](1).finish(rays=20)
    write_glb(out, done)
