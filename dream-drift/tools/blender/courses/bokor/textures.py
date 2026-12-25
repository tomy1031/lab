"""tools/blender/courses/bokor/textures.py — the pictures of the Bokor course, all computed (no photo goes in):
    python textures.py [clouds] [canopy] [lowland] [stone]      (default: all)
clouds.webp   eight banks of cloud, 512 x 256 each: r = light of the sun, g = light of the sky, alpha
canopy.webp   the forest from above, tiling (colour), canopy_n.webp its bumps
lowland.webp  forest, coastal plain, salt pans, beach and gulf below the cliff; 4096 m square; alpha 0.4 = forest, 0.6 = fields, 1 = sea
stone_c.webp, stone_n.webp   the walls and roofs of the landmarks, 512 px cells (see CELLS)
"""
import os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from scipy.spatial import cKDTree

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../../assets/courses/bokor')
RNG = np.random.default_rng(7)
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
mix = lambda a, b, t: a + (b - a) * t
rgb = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255
def save(name, a, q=85, **k):
    im = Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)); f = os.path.join(OUT, name); im.save(f, quality=q, method=6, **k); print(name, im.size, os.path.getsize(f) // 1024, 'KB')

def tile_noise(n, f, octaves=4, seed=1, gain=0.5):
    """smooth noise 0..1 that repeats at the edges"""
    r = np.random.default_rng(seed); out = np.zeros((n, n), np.float32); a = 1; tot = 0
    for _ in range(octaves):
        g = r.random((f, f), np.float32); y, x = np.mgrid[0:n, 0:n] * (f / n)
        out += a * nd.map_coordinates(g, [y, x], order=3, mode='grid-wrap'); tot += a; a *= gain; f *= 2
    out /= tot; return (out - out.min()) / (out.max() - out.min())

def cells(n, pts):
    """tiling Worley: distance to the nearest and second nearest point and who it is; pts in 0..1"""
    m = len(pts); P = np.concatenate([pts + [i, j] for i in (-1, 0, 1) for j in (-1, 0, 1)])
    y, x = (np.mgrid[0:n, 0:n] + 0.5) / n; d, i = cKDTree(P).query(np.stack([x.ravel(), y.ravel()], 1), k=3)
    return d[:, 0].reshape(n, n), d[:, 1].reshape(n, n), (i[:, 0] % m).reshape(n, n), i.reshape(n, n, 3), P

def normals(h, k):
    """height (in pixels) → normal map, y up in the picture"""
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 0.5 * k; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 0.5 * k
    l = 1 / np.sqrt(dx * dx + dy * dy + 1); return np.stack([-dx * l, dy * l, l], -1) * 0.5 + 0.5

# ---------------------------------------------------------------------------------------------------------------
def clouds():
    W, H, D = 512, 256, 144; N3 = 64
    base = [np.random.default_rng(40 + i).random((N3,) * 3, np.float32) for i in range(2)]
    def noise(x, y, z, f, i): return nd.map_coordinates(base[i], [y * f, x * f, z * f], order=1, mode='grid-wrap')
    y, x, z = np.meshgrid(np.linspace(1, 0, H, dtype=np.float32), np.linspace(-1, 1, W, dtype=np.float32), np.linspace(-0.56, 0.56, D, dtype=np.float32), indexing='ij')
    sheet = np.zeros((H * 4, W * 2, 4), np.float32); r = np.random.default_rng(11)
    for s in range(8):
        wisp = s >= 6; o = r.random(3) * 40
        sdf = np.full(x.shape, -1.0, np.float32)
        for i in range(9 if wisp else 9 + s % 3 * 2): # heaps: big ones in the middle, small ones to the sides
            t = r.uniform(-1, 1); cx = t * (0.6 if wisp else 0.66); R = (0.27 if wisp else 0.30) * (1 - 0.55 * abs(t)) * r.uniform(0.75, 1.2); cz = r.uniform(-0.2, 0.2); cy = 0.42 + r.uniform(-0.12, 0.16) if wisp else 0.2 + R * r.uniform(0.45, 1.0)
            d = np.sqrt(((x - cx) / (2.2 if wisp else 1.25)) ** 2 + ((y - cy) * (1.5 if wisp else 1)) ** 2 + (z - cz) ** 2); sdf = np.maximum(sdf, R - d)
        n = noise(x + o[0], y + o[1], z + o[2], 9, 0) * 0.55 + noise(x + o[1], y + o[2], z + o[0], 21, 1) * 0.28 + noise(x + o[2], y + o[0], z + o[1], 47, 0) * 0.17
        q = sdf / 0.2 + (n - 0.55) * (2.0 if wisp else 1.75)
        den = np.clip(q * (1.1 if wisp else 3.2), 0, 1) * sm(0.02, 0.34, y) * (1 - sm(0.7, 0.98, np.abs(x))) * (1 - sm(0.42, 0.56, np.abs(z))) * (0.045 if wisp else 0.2)
        # light from above left and a little behind the viewer, in half resolution
        lo = den[::2, ::2, ::2]; tr = np.zeros_like(lo); sh = lo.copy()
        for k in range(1, 26): sh = nd.shift(lo, [2.1 * k, 1.1 * k, -0.7 * k], order=1, mode='constant'); tr += sh * (1 - k / 27)
        sun = nd.zoom(0.62 * np.exp(-tr * 1.0) + 0.38 * np.exp(-tr * 0.16), 2, order=1); beer = sun * (0.75 + 0.25 * (1 - np.exp(-den * 14)))
        up = np.exp(-nd.zoom(np.cumsum(lo[:, :, :], axis=0), 2, order=1) * 0.12)
        a = 1 - np.exp(-den * 1.6); T = np.cumprod(1 - a, axis=2); T = np.concatenate([np.ones_like(T[:, :, :1]), T[:, :, :-1]], 2); w = T * a
        A = w.sum(2); L = (w * beer).sum(2) / np.maximum(A, 1e-4); G = (w * up).sum(2) / np.maximum(A, 1e-4)
        # colours go on under the transparent rim, or it would turn dark
        solid = A > 0.02; idx = nd.distance_transform_edt(~solid, return_distances=False, return_indices=True); L, G = L[tuple(idx)], G[tuple(idx)]
        j, i = s // 2, s % 2; sheet[j * H:(j + 1) * H, i * W:(i + 1) * W] = np.stack([L, G, np.zeros_like(L), A], -1)
        print('cloud', s, float(A.max()), float(L.mean()))
    save('clouds.webp', sheet, 80, exact=True)

def crowns(n, seed, count):
    """domes of tree crowns seen from above: height 0..1, who, how far from the middle"""
    r = np.random.default_rng(seed); pts = r.random((count, 2)); keep = []
    gap = 0.62 / np.sqrt(count)
    for p in pts: # not too close to each other
        if all(np.hypot(*((np.abs(p - q) + 0.5) % 1 - 0.5)) > gap for q in keep): keep.append(p)
    pts = np.array(keep); m = len(pts); size = r.uniform(0.75, 1.25, m)
    d0, d1, who, i, P = cells(n, pts); y, x = (np.mgrid[0:n, 0:n] + 0.5) / n
    best = np.full((n, n), -9.0); own = who.copy(); R0 = 0.95 / np.sqrt(m)
    for k in range(3):
        j = i[..., k]; w = j % m; dd = np.hypot(x - P[j][..., 0], y - P[j][..., 1]) / (R0 * size[w]); h = np.sqrt(np.clip(1 - dd * dd * 0.8, 0, 1)) * size[w]; t = h > best; best = np.where(t, h, best); own = np.where(t, w, own)
    return best, own, m

def canopy():
    n = 1024; h, who, m = crowns(n, 5, 520); r = np.random.default_rng(3)
    clump = tile_noise(n, 90, 3, 9); leaf = tile_noise(n, 230, 2, 12); big = tile_noise(n, 5, 3, 2)
    H = h ** 1.5 * 40 + (clump - 0.5) * 9 + (leaf - 0.5) * 2.5
    ao = np.clip(1 - (nd.gaussian_filter(H, 10, mode='wrap') - H) / 14, 0.1, 1.2)
    tone = r.uniform(0, 1, m)[who]; hue = r.uniform(0, 1, m)[who]
    c = mix(rgb('#2b4a34'), rgb('#6f8a4e'), (tone * 0.55 + big * 0.45)[..., None]); c = mix(c, rgb('#4f7a6c'), (hue[..., None] > 0.7) * 0.25); c = np.where((hue[..., None] > 0.97), mix(c, rgb('#98a05c'), 0.4), c)
    c = c * (ao ** 1.3)[..., None] * (0.8 + 0.4 * clump[..., None])
    small = lambda a, s=512: np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).resize((s, s), Image.LANCZOS), np.float32) / 255
    save('canopy.webp', small(c), 76); save('canopy_n.webp', small(normals(H, 0.62)), 74)

def lowland():
    n = 2048; M = 4096.0; X0, Z0 = -1848.0, -1248.0 # the picture covers x X0..X0+M, z Z0..Z0+M
    z, x = np.mgrid[0:n, 0:n].astype(np.float32) * (M / n); x += X0; z += Z0
    N = lambda f, o, s: tile_noise(n, f, o, s)
    warp = (N(6, 5, 21) - 0.5); w2 = N(24, 5, 22) - 0.5
    # the coast: a wide bay in the south, a headland to the south-west, the river mouth in the east
    coast = 830 + 170 * np.sin(x / 420 + 0.4) + 90 * np.sin(x / 190 + 2) + 330 * sm(700, 1700, x) * -1 + warp * 420 + w2 * 60 - 260 * np.exp(-((x - 420) / 230) ** 2)
    sea = z - coast; r0 = np.hypot(x - 10, (z - 30) * 0.95)
    c = np.ones((n, n, 3), np.float32) * rgb('#5a7058')
    ftone = N(40, 4, 23)[..., None]; c = mix(rgb('#3f5a48'), rgb('#76896a'), ftone * 0.75 + 0.25 * N(9, 3, 24)[..., None])
    # fields and hamlets on the plain between the forest and the sea: strips of different greens and straw
    a = 0.42; u, v = x * np.cos(a) + z * np.sin(a) + warp * 160, -x * np.sin(a) + z * np.cos(a) + warp * 120
    cu, cv = np.floor(u / 46), np.floor(v / 30); hsh = np.modf(np.abs(np.sin(cu * 127.1 + cv * 311.7) * 43758.5453))[0]; pal = np.stack([rgb(q) for q in ('#8d9a5e', '#b9ac78', '#a3a468', '#cbbd90', '#7f9462', '#99a274', '#d3c69c')]); f = pal[(hsh * 6.99).astype(int)]
    edge = np.minimum(np.abs(u / 46 - cu - 0.5), np.abs(v / 30 - cv - 0.5)); f = f * (0.92 + 0.16 * N(120, 2, 25)[..., None]); f = np.where((np.maximum(np.abs(u / 46 - cu - 0.5), np.abs(v / 30 - cv - 0.5)) > 0.46)[..., None], mix(f, rgb('#6f7d55'), 0.7), f); del edge
    trees = N(70, 4, 26); f = mix(f, rgb('#566c4c'), sm(0.55, 0.66, trees)[..., None])
    plain = sm(330, 480, r0 + warp * 420 + w2 * 160) * sm(-560, -380, sea + w2 * 160); plain = np.maximum(plain, 0.0); c = mix(c, f, (plain * 0.92)[..., None])
    # salt pans behind the beach
    pu, pv = u / 30, v / 22; ph = np.modf(np.abs(np.sin(np.floor(pu) * 17.3 + np.floor(pv) * 71.7) * 9173.3))[0]; pan = np.where(((pu % 1 < 0.1) | (pv % 1 < 0.13))[..., None], rgb('#8d7f6a'), np.stack([rgb('#b9d3e2'), rgb('#dfe9ee'), rgb('#9fbfd4'), rgb('#cfc9b8')])[(ph * 3.99).astype(int)])
    salt = sm(-250, -215, sea) * (1 - sm(-46, -30, sea)) * sm(0.5, 0.53, N(5, 3, 31)); c = mix(c, pan, salt[..., None])
    mang = sm(-60, -40, sea + w2 * 60) * (1 - sm(-8, 0, sea)) * sm(0.35, 0.5, N(12, 3, 32)); c = mix(c, rgb('#4c6a4a'), mang[..., None])
    for off, wd in ((-330, 5), (-120, 4)): c = mix(c, rgb('#c9bba0'), (np.abs(sea - off + 40 * np.sin(x / 300)) < wd)[..., None] * plain[..., None] * 0.8) # roads
    beach = sm(-16, -6, sea) * (1 - sm(2, 14, sea)); c = mix(c, rgb('#e6dcc0'), (beach * (1 - mang))[..., None])
    # the gulf: green shallows, then the pale morning blue with long streaks of current
    st = nd.gaussian_filter1d(N(60, 4, 33), 14, axis=1, mode='wrap'); s = mix(rgb('#a9d0c4'), rgb('#86b6cc'), sm(0, 110, sea + w2 * 120)[..., None]); s = mix(s, rgb('#8fbbd6'), sm(100, 700, sea)[..., None]); s = s * (0.97 + 0.08 * st[..., None])
    c = mix(c, s, sm(-2, 6, sea)[..., None])
    for _ in range(70): # fishing boats' wakes and a few boats
        i = RNG.integers(0, n, 2)
        if sea[i[1] % n, i[0] % n] > 60: c[i[1] - 1:i[1] + 1, i[0]:i[0] + 5] = 0.95
    shade = N(9, 4, 41); c = c * (1 - 0.17 * sm(0.5, 0.75, shade)[..., None]) # shadows of clouds
    save('lowland.webp', np.concatenate([c, np.maximum(0.4 + 0.2 * np.clip(plain * 1.2, 0, 1), sm(-2, 6, sea))[..., None]], -1), 80, exact=True)

# ---------------------------------------------------------------------------------------------------------------
# walls, roofs and rock of the landmarks: 512 px cells; js/courses/bokor/stone.js knows the order and the size in metres
CELLS = ['plaster', 'rubble', 'blocks', 'scales', 'concrete', 'sandstone', 'ruin', 'render', 'pierced', 'paving', 'carved', 'planks']
S = 512
def spread(count, seed, jitter=0.36): # points on a loose grid: stones of a similar size
    r = np.random.default_rng(seed); k = int(round(np.sqrt(count))); g = np.stack(np.meshgrid(np.arange(k), np.arange(k)), -1).reshape(-1, 2) + 0.5; return ((g + r.uniform(-jitter, jitter, g.shape)) / k) % 1
def stones(count, seed, joint, squash=1.0):
    """irregular stones: (0..1 in from the joint, who, joint mask)"""
    pts = spread(count, seed); d0, d1, who, i, P = cells(S, pts); y, x = (np.mgrid[0:S, 0:S] + 0.5) / S
    a, b = P[i[..., 0]], P[i[..., 1]]; m = (a + b) / 2; n = b - a; l = np.maximum(np.hypot(n[..., 0], n[..., 1]), 1e-6); e = np.abs((x - m[..., 0]) * n[..., 0] + (y - m[..., 1]) * n[..., 1]) / l
    e = e * np.sqrt(count) + (tile_noise(S, 40, 3, seed + 1) - 0.5) * 0.1; return np.clip(e / 0.5, 0, 1), who, 1 - sm(joint * 0.6, joint, e)
def pick(who, cols, seed): r = np.random.default_rng(seed); c = np.stack([rgb(q) for q in cols]); w = r.dirichlet(np.ones(len(cols)) * 0.7, who.max() + 1); return (w @ c)[who]
def bond(rows, cols, seed, joint, stagger=0.5):
    """courses of blocks or bricks: (edge distance in px, who)"""
    y, x = np.mgrid[0:S, 0:S].astype(np.float32); ry = y / (S / rows); r = np.floor(ry).astype(int); cx = (x / (S / cols) + (r % 2) * stagger) % cols; c = np.floor(cx).astype(int)
    e = np.minimum(np.minimum(ry - r, 1 - (ry - r)) * S / rows, np.minimum(cx - c, 1 - (cx - c)) * S / cols); return e, r * cols + c, ry - r, cx - c

def stone():
    out, nrm = [], []; add = lambda c, h, k=1.0: (out.append(np.clip(c, 0, 1)), nrm.append(normals(h, k)))
    fine, mid, big = tile_noise(S, 128, 2, 50), tile_noise(S, 24, 4, 51), tile_noise(S, 4, 4, 52); f, m, b = fine[..., None], mid[..., None], big[..., None]
    drip = nd.gaussian_filter1d(tile_noise(S, 90, 2, 53), 46, axis=0, mode='wrap'); drip = (drip - drip.min()) / (drip.max() - drip.min()); d = drip[..., None]
    # plaster: nearly white, for tinting; a little uneven, faint run-off
    add(np.array([0.93, 0.93, 0.91]) * (0.86 + 0.1 * b + 0.05 * m) * (1 - 0.13 * sm(0.55, 0.9, d)), mid * 1.6 + fine * 0.9)
    # the church: rubble in thick raised mortar ribs, orange lichen
    e, who, j = stones(64, 3, 0.13); c = pick(who, ['#4a2a18', '#9B5B31', '#B07C52', '#87502d', '#6f4a35', '#a86a3c'], 4) * (0.78 + 0.4 * m); c = mix(c, rgb('#C7622c'), sm(0.55, 0.72, m * 0.6 + b * 0.5) * 0.45); c = mix(c, rgb('#C9C2B4'), sm(0.80, 0.88, tile_noise(S, 34, 3, 60))[..., None] * 0.6)
    c = mix(c, rgb('#776a5e') * (0.8 + 0.4 * f), (j * 0.88)[..., None]); add(c, sm(0, 0.35, e) * 3 + j * 5.5 + mid * 5 + fine * 1.5, 0.8)
    # the old temple hall: irregular dark stones, pale joints
    e, who, j = stones(49, 9, 0.075); c = pick(who, ['#2A231F', '#473D31', '#887258', '#5a4a3a', '#6d5f4b'], 6) * (0.8 + 0.45 * m); c = mix(c, rgb('#964739'), sm(0.66, 0.8, m * 0.5 + b * 0.6) * 0.45); c = mix(c, rgb('#a89c86') * (0.7 + 0.5 * f), (j * 0.8)[..., None]); add(c, sm(0, 0.4, e) * 6 + mid * 5 + fine * 1.6 - j * 1, 0.8)
    # fish-scale tiles, 12 x 12 to the cell, neutral
    n = 12; y, x = np.mgrid[0:S, 0:S].astype(np.float32) / (S / n); h = np.full((S, S), -1.0); own = np.zeros((S, S), int)
    for r in range(n, -3, -1): # from the eaves up: every row lies over the one below it
        off = 0.5 * (r % 2); cx = np.floor(x - off) + 0.5 + off; u = np.abs(x - cx) * 2; v = y - r; top = (v >= 0) & (v < 1.05 + 0.85 * np.sqrt(np.clip(1 - u * u, 0, 1)))
        own = np.where(top, (r % n) * n + (np.floor(x - off).astype(int) % n), own); h = np.where(top, v * 0.42 + (1 - u * u) * 0.1, h)
    r = np.random.default_rng(8); tone = r.uniform(0.62, 1.05, n * n)[own]; edge = np.clip(nd.gaussian_filter(h, 2.2, mode='wrap') - h, -0.2, 0.2)
    c = np.array([0.86, 0.85, 0.83]) * (tone * (0.85 + 0.3 * mid) * (1 - np.clip(edge, 0, 1) * 3.4))[..., None]; add(c, h * 11 + mid * 2, 1.0)
    # concrete: boards of the shuttering, stains
    y = np.mgrid[0:S, 0:S][0]; board = np.abs(((y / S * 8) % 1) - 0.5) > 0.487; c = np.array([0.80, 0.80, 0.78]) * (0.78 + 0.22 * m) * (1 - 0.42 * sm(0.45, 0.85, d * 0.6 + b * 0.45)); c = mix(c, rgb('#b9713c'), sm(0.80, 0.9, tile_noise(S, 30, 4, 66))[..., None] * 0.55); add(c * (1 - 0.18 * board[..., None]), mid * 3 + fine * 1.6 - board * 1.5, 0.8)
    # sandstone in beds
    w = tile_noise(S, 5, 4, 70); yy = np.mgrid[0:S, 0:S][0] / S; t = (yy * 7 + (w - 0.5) * 1.1); layer = np.floor(t).astype(int) % 7; ft = t - np.floor(t); tone = np.array([0.72, 0.9, 0.66, 0.98, 0.8, 0.88, 0.7])[layer]; crack = sm(0.86, 1.0, ft) + (1 - sm(0, 0.05, ft)); grain = nd.gaussian_filter1d(tile_noise(S, 110, 3, 71), 7, axis=1, mode='wrap')
    c = np.array([0.80, 0.755, 0.70]) * (tone * (0.72 + 0.5 * grain) * (1 - 0.62 * np.clip(crack, 0, 1)))[..., None]; c = mix(c, rgb('#5c6350'), sm(0.62, 0.78, m * 0.5 + b * 0.55) * 0.5); add(c, tone * 9 - np.clip(crack, 0, 1) * 8 + grain * 8 + mid * 4, 0.75)
    # the ruin: grey render under sheets of orange lichen
    li = sm(0.47, 0.6, mid * 0.45 + big * 0.6); sp = sm(0.6, 0.7, tile_noise(S, 60, 3, 75)); c = mix(rgb('#5d5759'), rgb('#8a8384'), m) * (1 - 0.4 * sm(0.5, 0.9, d)); c = mix(c, mix(rgb('#8a4a24'), rgb('#D38D5D'), tile_noise(S, 40, 4, 76)[..., None]), np.clip(li * 0.9 + sp * 0.25, 0, 1)[..., None]); add(c, mid * 4 + fine * 2 + li * 2, 0.8)
    # old render falling off brick
    e, who, v, u = bond(16, 6, 3, 2); r = np.random.default_rng(12); br = np.array([rgb('#6b4028'), rgb('#8a5638'), rgb('#54301f')])[r.integers(0, 3, who.max() + 1)][who] * (0.8 + 0.4 * f); br = mix(rgb('#6d6152'), br, sm(1.5, 3.2, e)[..., None]); off = sm(0.52, 0.56, mid * 0.5 + big * 0.5); c = mix(mix(rgb('#6B5540'), rgb('#8d775d'), m) * (1 - 0.35 * sm(0.5, 0.9, d)), br, off[..., None]); add(c, (1 - off) * 5 + off * sm(1.5, 4, e) * 3 + mid * 2 + fine, 0.8)
    # the pierced rail of the palace: rows of overlapping rings; the holes are holes (alpha)
    y, x = np.mgrid[0:S, 0:S].astype(np.float32) / S * 4; ring = np.full((S, S), 9.0)
    for r in range(-1, 10):
        for c in range(-1, 6): ring = np.minimum(ring, np.abs(np.hypot(x - c - 0.5 * (r % 2), y - r * 0.5) - 0.5) + (y - r * 0.5 > 0.06) * 9)
    solid = 1 - sm(0.075, 0.095, ring); alpha = [np.ones((S, S), np.float32)] * 8 + [solid]; add(np.array([0.93, 0.93, 0.91]) * (0.84 + 0.14 * m), nd.gaussian_filter(solid, 5, mode='wrap') * 14)
    # crazy paving
    e, who, j = stones(36, 21, 0.05); c = pick(who, ['#857A60', '#B5A88A', '#a59a84', '#c5b9a2', '#94876c'], 22) * (0.82 + 0.35 * m); c = mix(c, rgb('#5f574a'), (j * 0.8)[..., None]); add(c, sm(0, 0.25, e) * 4 + mid * 3 + fine * 1.5, 0.8); alpha.append(alpha[0])
    # carved panel: scrolls of leaves in rows, neutral, for gilding
    y, x = np.mgrid[0:S, 0:S].astype(np.float32) / S; h = np.zeros((S, S), np.float32)
    for r in range(4):
        for c in range(4):
            u, v = x * 4 - c - 0.5, y * 4 - r - 0.5; u = u - np.round(u / 4) * 4; v = v - np.round(v / 4) * 4; q = np.hypot(u, v); a = np.arctan2(v, u) * (1 if (r + c) % 2 else -1); h = np.maximum(h, (0.5 + 0.5 * np.sin(a * 1 + q * 21)) * (1 - sm(0.40, 0.5, q)) * (0.6 + 0.4 * (1 - q * 2))); h = np.maximum(h, 0.7 * (1 - sm(0.08, 0.12, np.abs(np.hypot(np.abs(u) - 0.5, np.abs(v) - 0.5) - 0.06))))
    add(np.array([0.95, 0.93, 0.88]) * (0.42 + 0.62 * h * (0.8 + 0.3 * mid))[..., None], h * 14 + mid, 0.9); alpha.append(alpha[0])
    # old planks, standing
    x = np.mgrid[0:S, 0:S][1] / S * 8; k = np.floor(x).astype(int); r = np.random.default_rng(31); t = r.uniform(0.7, 1.05, 8)[k]; gr = nd.gaussian_filter1d(tile_noise(S, 150, 2, 77), 40, axis=0, mode='wrap'); gr = (gr - gr.min()) / (gr.max() - gr.min()); gap = np.minimum(x - k, 1 - (x - k)); add(np.array([0.9, 0.88, 0.85]) * (t * (0.72 + 0.42 * gr) * (0.35 + 0.65 * sm(0.01, 0.05, gap)))[..., None], gr * 5 + sm(0.01, 0.06, gap) * 6, 0.8); alpha.append(alpha[0])
    lay = lambda q: np.concatenate([np.concatenate(q[i:i + 4], 1) for i in (0, 4, 8)], 0)
    save('stone_c.webp', np.concatenate([lay(out), lay(alpha)[..., None]], -1), 78, exact=True); save('stone_n.webp', lay(nrm), 50)

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); want = sys.argv[1:] or ['clouds', 'canopy', 'lowland', 'stone']
    for w in want: globals()[w]()
