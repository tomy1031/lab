"""tools/blender/courses/angkor/textures.py — the stone of Angkor: assets/courses/angkor/stone.webp. Plain numpy, no Blender needed.
Four cells side by side in a 2×2 sheet, each a seamless piece of 4 × 4 m: sandstone blocks | carved bands / roof tiles | laterite.
rg: normal (up is up), b: value around 0.5 — joints and hollows dark, every block a little different.
"""
import os
import numpy as np
from PIL import Image
from scipy import ndimage

HERE = os.path.dirname(os.path.abspath(__file__)); DEST = os.path.abspath(HERE + '/../../../../assets/courses/angkor/stone.webp')
N = 640; PX = N / 4.0                                    # pixels per metre
rnd = np.random.default_rng(11)
Y, X = np.mgrid[0:N, 0:N].astype(float)                  # rows run downwards
blur = lambda a, s: ndimage.gaussian_filter(a, s, mode='wrap')
def noise(cells, seed):
    g = np.random.default_rng(seed).random((cells, cells)); z = N / cells; return ndimage.map_coordinates(g, [Y / z, X / z], order=3, mode='grid-wrap')
def fbm(cells, seed, o=4): return sum(noise(min(N, cells * 2 ** i), seed + i) * .5 ** i for i in range(o)) / sum(.5 ** i for i in range(o))
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def samp(a, dx, dy): return ndimage.map_coordinates(a, [Y + dy, X + dx], order=1, mode='grid-wrap')


def masonry(rows, per, joint, seed, warp=3.0):
    """→ distance to the nearest joint in pixels, a random number and a tilt per block"""
    r = np.random.default_rng(seed); wx, wy = (fbm(9, seed) - .5) * warp * 2, (fbm(9, seed + 9) - .5) * warp * 2
    x, y = (X + wx) % N, (Y + wy) % N; h = r.uniform(.8, 1.2, rows); ys = np.r_[0, np.cumsum(h) / h.sum() * N]; d = np.full((N, N), 1e9); num = np.zeros((N, N)); tx = np.zeros((N, N)); ty = np.zeros((N, N))
    for i in range(rows):
        m = (y >= ys[i]) & (y < ys[i + 1]); w = r.uniform(.55, 1.45, per); xs = np.cumsum(w) / w.sum() * N; off = r.uniform(0, N); xx = (x - off) % N
        for j in range(per):
            a, b = (xs[j - 1] if j else 0), xs[j]; q = m & (xx >= a) & (xx < b); dd = np.minimum(np.minimum(xx - a, b - xx), np.minimum(y - ys[i], ys[i + 1] - y)); d[q] = dd[q]
            num[q] = r.random(); tx[q] = ((xx - (a + b) / 2) / PX * r.normal(0, .035))[q]; ty[q] = ((y - (ys[i] + ys[i + 1]) / 2) / PX * r.normal(0, .035))[q]
    return d, num, tx + ty


def cells(n, seed):
    r = np.random.default_rng(seed); p = r.random((n, 2)) * N; best = np.full((N, N), 1e9)
    for q in p:
        dx = np.abs(X - q[0]); dy = np.abs(Y - q[1]); dx = np.minimum(dx, N - dx); dy = np.minimum(dy, N - dy); best = np.minimum(best, dx * dx + dy * dy)
    return np.sqrt(best)


def cell(height, value, k=1.0):
    """height in metres → normal; value 0…1"""
    gx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * PX / 2 * k; gy = (np.roll(height, 1, 0) - np.roll(height, -1, 0)) * PX / 2 * k
    n = 1 / np.sqrt(1 + gx * gx + gy * gy); return np.dstack([.5 - gx * n * .5, .5 - gy * n * .5, np.clip(value, 0, 1)])


def stone_noise(s): return (fbm(14, s, 5) - .5) * .05 + (fbm(90, s + 20, 3) - .5) * .014


def blocks():
    d, num, tilt = masonry(8, 4, 2, 21); j = ss(0.6, 5.5, d + (fbm(60, 5) - .5) * 5); chip = ss(4, 14, d + (fbm(24, 6) - .5) * 26)
    pits = ss(2.0, 5.5, cells(150, 3) + (fbm(80, 8) - .5) * 5); h = -.045 * (1 - j) - .02 * (1 - chip) + (num - .5) * .03 + tilt + stone_noise(30) - .02 * (1 - pits)
    v = .52 + (num - .5) * .24 + (fbm(12, 40, 5) - .5) * .5 + (blur(h, 1) - blur(h, 7)) * 6; return cell(h, v * (.32 + .68 * j) * (.75 + .25 * pits), 1.0)


def carved():
    """bands of half a metre: petals, scrolls in rings, little figures in niches, mouldings — worn soft"""
    B = N // 8; h = np.zeros((N, N)); band = (Y // B).astype(int); y = (Y % B) / B; rnd = np.random.default_rng(2)
    def rep(n): u = (X / N * n) % 1; return u - .5
    kinds = [0, 1, 3, 2, 1, 0, 3, 1]
    for i, k in enumerate(kinds):
        m = band == i; q = np.zeros((N, N))
        if k == 0:      # a row of pointed petals
            u = rep(16); w = .46 * np.sqrt(np.clip(1 - (1 - y) ** 1.6 * .9, 0, 1)) * (1 - np.clip(.5 - y, 0, 1) ** 2 * 1.4); a = np.abs(u) / np.maximum(w, .02); q = np.sqrt(np.clip(1 - a * a, 0, 1)) * .75 - .3 * np.exp(-(u / .05) ** 2)
        elif k == 1:    # rings with a flower, leaves between
            u = rep(8); vv = (y - .5) * 1.0; r = np.hypot(u, vv); an = np.arctan2(vv, u); q = np.exp(-((r - .4) / .05) ** 2) * .9 + np.exp(-((r - .17) / .09) ** 2) * (.55 + .45 * np.cos(an * 6)) + .7 * np.exp(-(r / .07) ** 2)
            u2 = ((X / N * 8 + .5) % 1) - .5; q = np.maximum(q, .7 * np.exp(-((np.abs(u2) - .10) / .05) ** 2) * (np.abs(vv) > .12) * (.6 + .4 * np.cos(vv * 40)))
        elif k == 2:    # small figures under pointed arches
            u = rep(10); arch = .44 - .5 * np.clip(.38 - y, 0, 1); a = np.abs(u) - arch; q = np.exp(-(a / .06) ** 2) * .9; body = np.maximum(1 - np.hypot(u / .085, (y - .30) / .10), 1 - np.hypot(u / (.10 + .06 * np.abs(np.sin(y * 7))), (y - .68) / .32)); q = np.maximum(q, np.sqrt(np.clip(body, 0, 1)) * .95)
        else:           # mouldings
            q = .55 + .45 * np.cos(y * 2 * np.pi * 3) + .22 * np.cos(rep(40) * 2 * np.pi) * (np.abs(y - .5) < .17)
        edge = np.minimum(y, 1 - y); q = q * ss(0, .07, edge) + (1 - ss(0, .05, edge)) * .8; h[m] = q[m]
    h = blur(h, 1.1); wear = ss(.40, .66, fbm(7, 60, 4)); h = h * (.55 + .45 * wear)
    d, num, tilt = masonry(8, 4, 2, 21); j = ss(.6, 4.5, d + (fbm(60, 5) - .5) * 5); hh = h * .035 - .035 * (1 - j) + stone_noise(70) * .7 + tilt * .6
    v = .40 + h * .24 + (num - .5) * .16 + (fbm(12, 41, 5) - .5) * .4; return cell(hh, v * (.35 + .65 * j), 1.0)


def tiles():
    """stone roofs cut to look like tiles: half-round ribs running down the slope, a lip every half metre"""
    ribs = 18; u = (X / N * ribs) % 1 - .5; rib = np.sqrt(np.clip(1 - (u / .5) ** 2, 0, 1)); rows = 8; y = (Y / N * rows) % 1; r = np.random.default_rng(5).random((rows, ribs))
    id_ = r[(Y / N * rows).astype(int) % rows, (X / N * ribs).astype(int) % ribs]; lip = ss(.0, .10, y) ; worn = ss(.35, .62, fbm(6, 80, 4))
    h = rib * .055 * (.45 + .55 * worn) + (1 - y) * .025 - .03 * (1 - lip) + (id_ - .5) * .012 + stone_noise(90) * .8
    v = .30 + rib * .28 + (id_ - .5) * .2 + (fbm(9, 43, 5) - .5) * .5; return cell(h, v * (.5 + .5 * lip), 1.0)


def laterite():
    d, num, tilt = masonry(10, 5, 2, 31, 5); j = ss(.5, 6, d + (fbm(50, 7) - .5) * 7); c1, c2 = cells(1500, 12), cells(420, 13)
    p = ss(1.5, 5, c1 + (fbm(100, 14) - .5) * 4) * (.5 + .5 * ss(2, 9, c2 + (fbm(70, 15) - .5) * 8)); h = -.05 * (1 - j) + (num - .5) * .03 + tilt - .03 * (1 - p) + stone_noise(95)
    v = .52 + (num - .5) * .25 + (fbm(10, 45, 5) - .5) * .45; return cell(h, v * (.4 + .6 * j) * (.55 + .45 * p), .9)


if __name__ == '__main__':
    sheet = np.vstack([np.hstack([blocks(), carved()]), np.hstack([tiles(), laterite()])]); os.makedirs(os.path.dirname(DEST), exist_ok=True)
    Image.fromarray((np.clip(sheet, 0, 1) * 255 + .5).astype(np.uint8)).save(DEST, quality=80, method=6); print(DEST, sheet.shape, os.path.getsize(DEST) // 1024, 'KB')
