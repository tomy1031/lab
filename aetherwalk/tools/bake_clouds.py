#!/usr/bin/env python3
"""積雲の絵を前もって計算する（img/sky/cloud_a.webp・cloud_b.webp を作る）。

雲のかたまりを立体の濃さとして作り、6 方向（右・左・上・下・手前・奥）から来る光がどれだけ届くかを計算して、
見る面へ重ね合わせる。ゲームはこの 6 方向の光を太陽の向きで混ぜるので、朝も昼も夕方も同じ絵で正しく照らされる。
  A: R 右から G 上から B 奥から（逆光） A 形    B: R 左から G 下から B 手前から
使い方: python3 tools/bake_clouds.py   （numpy と Pillow が必要。1 分ほど）
"""
import os
import sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image

W, H, D = 512, 320, 224
T = 128
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'img', 'sky')


def worley(freq, seed):
    """継ぎ目のない立体のセル模様。1 = 粒の中心、0 = 粒のさかい"""
    rng = np.random.default_rng(seed)
    pts = rng.random((freq, freq, freq, 3)).astype(np.float32)
    g = (np.arange(T, dtype=np.float32) + 0.5) / T * freq
    X, Y, Z = np.meshgrid(g, g, g, indexing='ij')
    ix, iy, iz = X.astype(int), Y.astype(int), Z.astype(int)
    fx, fy, fz = X - ix, Y - iy, Z - iz
    best = np.full(X.shape, 9.0, np.float32)
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            for c in (-1, 0, 1):
                p = pts[(ix + a) % freq, (iy + b) % freq, (iz + c) % freq]
                d = (p[..., 0] + a - fx) ** 2 + (p[..., 1] + b - fy) ** 2 + (p[..., 2] + c - fz) ** 2
                np.minimum(best, d, out=best)
    return 1.0 - np.sqrt(np.minimum(best, 1.0))


def noise_volume():
    return (worley(3, 1) * 0.5 + worley(6, 2) * 0.27 + worley(12, 3) * 0.15 + worley(24, 4) * 0.08).astype(np.float32)


def shape(i):
    """雲 1 つの玉の集まり。幅 1、底は y = 0。種類ごとに、低く長い雲から高くそびえる雲まで"""
    rng = np.random.default_rng(900 + i * 17)
    tall = [0.3, 0.42, 0.24, 0.52, 0.34, 0.2, 0.46, 0.28][i]
    wide = [0.36, 0.3, 0.38, 0.27, 0.33, 0.37, 0.32, 0.36][i]
    b = []
    n = 9
    for k in range(n):
        x = (k / (n - 1) - 0.5) * 2
        r = (0.075 + 0.075 * (1 - x * x)) * rng.uniform(0.8, 1.2)
        b.append((0.5 + x * wide, r * 0.55, rng.uniform(-0.06, 0.06), r))
    for k in range(15):
        x = rng.normal(0, 0.45)
        x = max(-0.9, min(0.9, x))
        top = tall * (1 - x * x) ** 1.1 * rng.uniform(0.35, 1.0)
        r = rng.uniform(0.05, 0.1) * (1.15 - 0.5 * top / tall)
        b.append((0.5 + x * wide * 0.85, max(top - r * 0.4, r * 0.5), rng.uniform(-0.1, 0.1), r))
    if tall > 0.4:
        for k in range(5):
            b.append((0.5 + rng.uniform(-0.08, 0.1), tall * (0.35 + 0.14 * k), rng.uniform(-0.04, 0.04), 0.105 - 0.008 * k))
    return b


def blur(a, r, axis):
    c = np.cumsum(np.insert(a, 0, 0, axis=axis), axis=axis)
    n = a.shape[axis]
    lo = np.clip(np.arange(n) - r, 0, n)
    hi = np.clip(np.arange(n) + r + 1, 0, n)
    return (np.take(c, hi, axis=axis) - np.take(c, lo, axis=axis)) / (2 * r + 1)


def bake(i):
    noise = np.load(os.path.join('/tmp', 'aw_cloud_noise.npy'), mmap_mode='r')
    x = (np.arange(W, dtype=np.float32) + 0.5) / W
    y = ((np.arange(H, dtype=np.float32) + 0.5) / H - 0.1) * H / W
    z = ((np.arange(D, dtype=np.float32) + 0.5) / D - 0.5) * D / W
    sd = np.full((W, H, D), 9.0, np.float32)
    k = 38.0
    acc = np.zeros((W, H, D), np.float32)
    for cx, cy, cz, r in shape(i):
        d = np.sqrt((x[:, None, None] - cx) ** 2 + (y[None, :, None] - cy) ** 2 * 1.15 + (z[None, None, :] - cz) ** 2) - r
        acc += np.exp(-k * np.minimum(d, 1.0))
    sd = -np.log(acc + 1e-12) / k
    o = np.random.default_rng(i).integers(0, T, 3)
    n = noise[np.ix_((np.arange(W) + o[0]) % T, (np.arange(H) + o[1]) % T, (np.arange(D) + o[2]) % T)]
    up = np.clip(y / 0.12, 0.25, 1.0)[None, :, None]
    d = sd - (n - 0.33) * 0.125 * up
    base = np.clip((y[None, :, None] + 0.012 + (n - 0.4) * 0.03) / 0.03, 0, 1)
    rho = np.clip(-d / 0.022, 0, 1) * base
    del acc, sd, d, n
    dx = 1.0 / W
    s = 120.0 * dx
    soft = blur(blur(blur(rho, 5, 0), 5, 1), 5, 2)
    mix = 0.45 * rho + 0.55 * soft

    def light(axis, rev):
        a = np.flip(mix, axis) if rev else mix
        t = np.cumsum(a, axis=axis) * s
        if rev:
            t = np.flip(t, axis)
        # 1 回だけ散った光（くっきり）と、何度も散った光（ふんわり奥まで届く）
        return 0.62 * np.exp(-t * 0.55) + 0.38 * np.exp(-t * 0.1)
    tz = np.cumsum(rho, axis=2) * s
    trans = np.exp(-(tz - rho * s) * 1.6)
    w = trans * (1 - np.exp(-rho * s * 1.6))
    ws = w.sum(2) + 1e-5
    ch = {}
    for name, axis, rev in (('right', 0, True), ('left', 0, False), ('top', 1, True), ('bottom', 1, False), ('front', 2, False), ('back', 2, True)):
        ch[name] = (w * light(axis, rev)).sum(2) / ws
    alpha = 1 - np.exp(-tz[:, :, -1] * 1.6)
    ed = np.minimum(np.minimum(x, 1 - x)[:, None], np.minimum(np.arange(H) + 0.5, H - np.arange(H) - 0.5)[None, :] / W) / 0.02
    alpha = alpha * np.clip(ed, 0, 1)
    img = lambda a: np.flipud(np.clip(a, 0, 1).T)
    return i, [img(ch[n]) for n in ('right', 'top', 'back')] + [img(alpha)], [img(ch[n]) for n in ('left', 'bottom', 'front')]


def spread(c, a):
    """形の外がわの色を、すぐ内がわの色で埋める（縮小したときに縁が黒くならない）"""
    c = c * a
    k = a.copy()
    for r in (2, 4, 8, 16, 32):
        c2 = blur(blur(c, r, 0), r, 1)
        k2 = blur(blur(k, r, 0), r, 1)
        m = k < 0.02
        c = np.where(m, c2, c)
        k = np.where(m, k2, k)
    return np.where(k > 1e-4, c / np.maximum(k, 1e-4), 0.6)


def main():
    np.save('/tmp/aw_cloud_noise.npy', noise_volume())
    A = np.zeros((H * 4, W * 2, 4), np.float32)
    B = np.zeros((H * 4, W * 2, 3), np.float32)
    with ProcessPoolExecutor(3) as ex:
        for i, a, b in ex.map(bake, range(8)):
            r, c = i // 2, i % 2
            sl = (slice(r * H, r * H + H), slice(c * W, c * W + W))
            for q in range(3):
                A[sl + (q,)] = spread(a[q], a[3])
                B[sl + (q,)] = spread(b[q], a[3])
            A[sl + (3,)] = a[3]
            print('cloud', i, 'cover %.2f' % a[3].mean(), flush=True)
    os.makedirs(OUT, exist_ok=True)
    u8 = lambda a: np.round(np.clip(a, 0, 1) * 255).astype(np.uint8)
    # 形は B の 4 つ目にも入れず、A だけに持つ。透明な所の色も残す（exact）
    Image.fromarray(u8(A), 'RGBA').resize((1024, 1024), Image.LANCZOS).save(os.path.join(OUT, 'cloud_a.webp'), quality=88, method=6, exact=True)
    Image.fromarray(u8(B), 'RGB').resize((1024, 1024), Image.LANCZOS).save(os.path.join(OUT, 'cloud_b.webp'), quality=84, method=6)
    if len(sys.argv) > 1:
        lit = A[..., 0] * 0.35 + A[..., 1] * 0.55 + B[..., 2] * 0.3
        a = A[..., 3:4]
        sky = np.array([0.32, 0.55, 0.85])
        col = lit[..., None] * np.array([1.0, 0.97, 0.9]) + A[..., 1:2] * np.array([0.12, 0.17, 0.25])
        Image.fromarray(u8(col * a + sky * (1 - a))).save(sys.argv[1], quality=90)
    os.remove('/tmp/aw_cloud_noise.npy')


if __name__ == '__main__':
    main()
