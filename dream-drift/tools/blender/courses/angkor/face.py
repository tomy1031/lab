"""tools/blender/courses/angkor/face.py — the great smiling face of the Bayon and the city gates, as a relief z(x, y).
Unit = half the width of the face; the eyes lie at y = 0, chin at -1.66, the band of the diadem from 0.93. Measured on a photograph of a
Bayon tower: square head, eyes nearly closed at mid height, broad nose, wide mouth whose corners rise a little, long ears."""
from stonework import *


def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def bump(x, y, cx, cy, rx, ry, p=2.0): return np.exp(-(np.abs((x - cx) / rx) ** p + np.abs((y - cy) / ry) ** p))
def dome(x, y, cx, cy, rx, ry): return np.sqrt(np.clip(1 - ((x - cx) / rx) ** 2 - ((y - cy) / ry) ** 2, 0, 1))
def smax(a, b, k): h = np.clip(.5 + .5 * (a - b) / k, 0, 1); return b + (a - b) * h + k * h * (1 - h)


def relief(X, Y, smile=1.0, crown=True, angry=0.0):
    """angry 1: an asura — brows drawn down to the nose, round staring eyes, corners of the mouth down"""
    x = np.abs(X); y = Y
    # the block of the head: broad, square jaw, full cheeks
    w = 1.0 - .30 * ss(-.55, -1.45, y) * 1.0 - .06 * ss(.6, 1.0, y); chin = np.sqrt(np.clip(1 - np.clip((-y - .95) / .74, 0, 1) ** 2.4, 0, 1)); head = .74 * np.clip(1 - (x / w) ** 3.2, 0, 1) ** .50 * chin
    z = head + .10 * bump(x, y, .56, -.52, .34, .40) + .05 * bump(x, y, 0, .62, .8, .35)
    # brows: one sweeping line that nearly meets over the nose
    yb = .19 + .25 * np.sin(np.clip((x - .06) / .92, 0, 1) * pi * .86) ** .9 * (1 - .2 * angry) + angry * (.16 * x - .10 * np.exp(-(x / .3) ** 2)); z += (.085 + .10 * angry) * np.exp(-((y - yb) / (.055 + .04 * angry)) ** 2) * ss(1.0, .86, x) * ss(-.02, .10, x)
    z -= .15 * bump(x, y, .52, .12, .40, .17, 2.4) + .09 * bump(x, y, .20, .06, .13, .22)
    # eyes: a full lid over the ball, the gaze goes down
    z += .15 * dome(x, y, .54, -.01, .37, .215) ** .8; yl = -.105 + .20 * ((x - .50) / .40) ** 2 * np.where(x > .5, .62, .42); on = ss(.15, .22, x) * ss(.93, .85, x)
    z -= .075 * np.exp(-((y - yl) / .026) ** 2) * on; z += .040 * np.exp(-((y - yl - .062) / .03) ** 2) * on + .035 * np.exp(-((y - yl + .055) / .03) ** 2) * on
    if angry: z += angry * (.16 * dome(x, y, .50, -.03, .27, .22) - .05 * np.exp(-((np.hypot((x - .50) / .27, (y + .03) / .22) - .95) / .12) ** 2) - .05 * bump(x, y, .50, -.03, .07, .07) + .05 * np.exp(-((y + .55 - .5 * x + .5 * x * x) / .05) ** 2) * ss(.25, .4, x) * ss(.95, .8, x))
    # nose: straight ridge, broad wings, cut off sharply underneath
    t = ss(.30, -.52, y); under = ss(-.735, -.66, y); nw = .105 + .11 * t; ridge = (.07 + .30 * t) * np.exp(-(x / nw) ** 2.6) * ss(.46, .16, y)
    tip = .10 * bump(x, y, 0, -.54, .17, .15) + .20 * bump(x, y, .205, -.60, .115, .115, 2.6); z += (ridge + tip) * under; z -= .05 * bump(x, y, .12, -.70, .05, .035)
    # mouth
    q = np.clip(x / .62, 0, 1.4); ym = -.985 + (.115 * smile - .20 * angry) * q ** 2.2; up = .150 * (1 - q ** 2.4) - .030 * np.exp(-(x / .07) ** 2); lo = .205 * (1 - q ** 2.2); lip = ss(.62, .52, x)
    a = np.clip((y - ym) / np.maximum(up, .012), 0, 1.3); b = np.clip((ym - y) / np.maximum(lo, .012), 0, 1.3); z += .095 * bump(x, y, 0, -.98, .55, .30, 2.6)
    z += lip * np.where(y > ym, .13 * np.sqrt(np.clip(1 - (a * 1.02 - .32) ** 2 / .5, 0, 1)) * (a < 1.03), .155 * np.sqrt(np.clip(1 - (b - .42) ** 2 / .42, 0, 1)) * (b < 1.06))
    z -= .085 * np.exp(-((y - ym) / .022) ** 2) * ss(.66, .56, x); z += .024 * np.exp(-((y - ym - up - .045) / .022) ** 2) * ss(.64, .5, x) + .024 * np.exp(-((ym - lo - .04 - y) / .022) ** 2) * ss(.6, .4, x)
    z -= .075 * bump(x, y, .665, -.885, .06, .08) + .05 * bump(x, y, 0, -1.285, .30, .05) + .02 * bump(x, y, 0, -.80, .045, .07); z += .10 * dome(x, y, 0, -1.43, .36, .22)
    z += .02 * np.exp(-((np.hypot((x - .30) / .55, (y + .72) / .55) - 1) / .05) ** 2) * ss(.25, .5, x) * ss(-.95, -.7, y)
    # neck and collar below the chin
    if crown: z = np.maximum(z, np.where(y < -1.3, .16 + .10 * ss(-1.72, -1.86, y) * (1 + .5 * np.cos(x * 22)) * .8, 0) * ss(1.25, 1.05, x))
    # ears with long lobes and pendants
    ex = (x - 1.10) / .155; ear = .30 * np.sqrt(np.clip(1 - np.abs(ex) ** 3, 0, 1)) * ss(.50, .36, y) * ss(-1.34, -1.22, y); ear -= .10 * np.exp(-((np.hypot((x - 1.10) / .075, (y - .02) / .26) - .55) / .30) ** 2) * (y > -.35) + .09 * np.exp(-(ex / .28) ** 2) * ss(-.36, -.44, y) * ss(-.92, -.84, y)
    ear += .06 * dome(x, y, 1.10, -1.06, .13, .15); z = np.maximum(z, ear)
    if crown:   # diadem: a rosette band, a string of beads, a row of leaves; above it the hair in petals
        yd = y + .30 * np.clip(x, 0, 1.3) ** 2.2; k = ss(1.34, 1.2, x); z0 = .62 * np.clip(1 - (x / 1.28) ** 3.2, 0, 1) ** .45
        dia = z0 + .13 * ss(.90, .94, yd) - .03 * np.exp(-((yd - 1.02) / .018) ** 2) + .04 * (np.hypot(((X * 3.6) % 1 - .5) / 1.0, (yd - 1.17) * 3.4) < .36) + .035 * np.exp(-((yd - 1.36) / .03) ** 2)
        lf = (np.abs((X * 3.0) % 1 - .5) * 2); dia -= .10 * ss(1.42, 1.46, yd) ; dia += .09 * ss(1.40, 1.46, yd) * ss(1.08, .72, lf + np.clip((yd - 1.45) / .42, 0, 1) ** 1.6)
        z = np.where(yd > .90, np.maximum(dia * k, np.where(yd < .96, z, -1)), z)
    else: z = np.where((head <= 1e-3) & (ear <= 1e-3), -.9, z)   # a head in the round: nothing beside the jaw
    return z


def face(s=1.0, tris=1500, smile=1.0, crown=True, y0=-1.86, y1=1.86, back=-.55, tone=.52, kind=BLOCK, angry=0.0):
    """→ M, half width s metres (ears stand out to 1.27 s), z = 0 is the wall"""
    nx, ny = 150, 200; x = np.linspace(-1.36, 1.36, nx); y = np.linspace(y0, y1, ny); X, Y = np.meshgrid(x, y); Z = relief(X, Y, smile, crown, angry); Z[:, [0, -1]] = back; Z[[0, -1], :] = back
    V = np.stack([X, Y, Z], -1).reshape(-1, 3).astype(f32); i = np.arange(nx * ny).reshape(ny, nx); a, b, c, d = i[:-1, :-1].ravel(), i[:-1, 1:].ravel(), i[1:, 1:].ravel(), i[1:, :-1].ravel()
    F = np.concatenate([np.stack([a, b, c], 1), np.stack([a, c, d], 1)]).astype(np.int32)
    if tris: V, F = decimate(V, F, tris)
    e = .014; g = lambda dx, dy: relief(V[:, 0] + dx, V[:, 1] + dy, smile, crown, angry); N = np.stack([(g(-e, 0) - g(e, 0)) / (2 * e), (g(0, -e) - g(0, e)) / (2 * e), np.ones(len(V))], 1); N /= np.linalg.norm(N, axis=1, keepdims=True)
    rim = (np.abs(V[:, 0]) > 1.33) | (V[:, 1] < y0 + .03) | (V[:, 1] > y1 - .03) | (V[:, 2] < back * .5); N[rim] = 0
    from scipy import ndimage                    # grooves darker, ridges paler: lids and lips still read from far away
    d = ndimage.gaussian_filter(Z[1:-1, 1:-1], 1.2) - ndimage.gaussian_filter(Z[1:-1, 1:-1], 7); cav = ndimage.map_coordinates(d, [(V[:, 1] - y0) / (y1 - y0) * (ny - 1) - 1, (V[:, 0] + 1.36) / 2.72 * (nx - 1) - 1], order=1, mode='nearest')
    return M().add(V * s, F, kind, np.clip(tone + cav * 2.6, .2, .72), N)


if __name__ == '__main__':
    finish('face_test', {'near': face(2.35, 1600), 'mid': face(2.35, 400).put(M().box((0, 0, 0), (.1, .1, .1)), (0, 0, 0))}, dist=1.5, samples=64, ground=None, boost=.8, out=f'{ROOT}/assets/courses/angkor/_face.glb')
