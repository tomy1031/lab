"""tools/blender/courses/bokor/build.py — the buildings of the Bokor course, to the sizes in docs/cambodia/bokor.md section 2.
    python build.py [palace church tower wat black hotel base bits …] [--rays=56]      → assets/courses/bokor/<name>.glb
Each file holds near and far versions as nodes. The palace has its body and roof twice: look A (restored, 2018) and look C (the ruin).
"""
import os, sys, subprocess, tempfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from masonry import *
ROOT = os.path.abspath(os.path.dirname(os.path.abspath(__file__)) + '/../../../..'); PI = math.pi
opt = dict(a[2:].split('=') for a in sys.argv[1:] if a.startswith('--')); RAYS = int(opt.get('rays', 56))

def pack(name, nodes, **k):
    raw = os.path.join(tempfile.gettempdir(), f'bokor-{name}.glb'); save(raw, nodes, rays=RAYS, **k); out = f'{ROOT}/assets/courses/bokor/{name}.glb'
    subprocess.run(['node', ROOT + '/tools/pack-glb.mjs', raw, out], check=True, cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); print(name, os.path.getsize(out) // 1024, 'KB')

# ---- the old palace hotel -------------------------------------------------------------------------------------------
LOOK = {
    'A': dict(wall=('#bdc0c5', 'plaster'), trim=('#EEF0F2', 'plaster'), base=('#969ca6', 'plaster'), roof=('#dcdee4', 'concrete'), glass=('#1f5e54', 'glass'), frame='#4A2A3C', shut='#ead9d5', rail=('#EEF0F2', 'pierced'), stair=('#d9d6cb', 'concrete')),
    'C': dict(wall=('#cfc6c2', 'ruin'), trim=('#8f8a84', 'ruin'), base=('#a89f9a', 'ruin'), roof=('#6C6A64', 'concrete'), glass=None, frame=None, shut=None, rail=('#6d6862', 'pierced'), stair=('#8d857a', 'concrete')),
}
def palace(look, far=False):
    L = LOOK[look]; b = Build(3.2 if not far else 9); wc, wl = L['wall']; tc, tl = L['trim']; A = look == 'A'
    def pane(b, h, c, l):
        if far: b.quad((h['x0'], h['y0'], .02), (h['x1'], h['y0'], .02), (h['x1'], h['y1'], .02), (h['x0'], h['y1'], .02), '#26302c' if A else '#1A1614', 'smooth', 50); return
        d = .34 if A else .55; reveal(b, h, d, c, l, ('#1c2420', 'smooth') if not A else L['glass'], trim=tc if A or h.get('trim') else None, tl=tl, tw=.13)
        if not A: return
        x0, x1, y0, y1 = h['x0'], h['x1'], h['y0'], h['y1']; z = -d + .05; f = L['frame']; q = lambda a, c, e, g: b.face([(a, e, z), (c, e, z), (c, g, z), (a, g, z)], f, 'smooth'); w = .075; n = 1 if x1 - x0 < 1.2 else 2
        q(x0, x1, y0, y0 + w); q(x0, x1, y1 - w, y1); q(x0, x0 + w, y0, y1); q(x1 - w, x1, y0, y1)
        for i in range(1, n + 1): m = x0 + (x1 - x0) * i / (n + 1); q(m - w / 2, m + w / 2, y0, y1)
        if y1 - y0 > 1.3: q(x0, x1, y1 - (y1 - y0) * .3 - w / 2, y1 - (y1 - y0) * .3 + w / 2)
        if h.get('shut'):
            s = (x1 - x0) / 2 - .02
            for a in (x0 - .16 - s, x1 + .16): b.box(a, a + s, y0 - .02, y1 + .02, .02, .085, L['shut'], 'planks', skip='kb'); [b.face([(a + .06, y, .09), (a + s - .06, y, .09), (a + s - .06, y + .05, .10), (a + .06, y + .05, .10)], '#c9b3ae', 'smooth') for y in (y0 + .12, (y0 + y1) / 2, y1 - .16)]
    H = lambda cx, w, y0, y1, **k: hole(cx, w, y0, y1, pane, **k); cor = 10.9
    def band(x0, x1, z, y, h=.24, p=.13): b.box(x0, x1, y, y + h, z - .05, z + p, tc, tl, skip='k')
    def slab(pts, y, out, h=.2): b.sweep(pts, [(0, y - .42), (out * .45, y - .1), (out, y - .02), (out, y + h)], tc if A else '#77716b', tl, top=True)
    # one wing: x from the recess (7.4) to the end (24.5); built on the right, mirrored to the left
    def wing(left):
        base = [H(x, .9, .75, 1.6) for x in (11.3, 13.4, 15.6, 17.8, 20.0)]; ends = [H(22.4, .7, .75, 1.6), H(23.5, .7, .75, 1.6)] if not far else []
        first = [H(15.65 + (i - 2) * 2.12, .95, 3.25, 5.3, shut=1) for i in range(5)]; second = [H(x, w, 7.55, 9.75, trim=1, shut=w < 1) for x, w in ((11.05, .9), (13.0, 1.75), (15.65, 1.75), (18.3, 1.75), (20.25, .9))]
        b.wall(10.2, 21.1, 0, cor, wc, wl, base + first + second)
        for x0, x1, cx, z in ((21.1, 24.5, 22.8, .32), (7.4, 10.2, 8.8, .32)):
            with b.at(0, 0, z): b.wall(x0, x1, 0, cor, wc, wl, [H(cx, 1.3, 3.2, 5.35, shut=1), H(cx, 1.3, 7.5, 9.8, shut=1), H(cx - .6, .7, .75, 1.6), H(cx + .6, .7, .75, 1.6)])
            for x in (x0, x1): b.quad((x, 0, z if x == x1 else 0), (x, 0, 0 if x == x1 else z), (x, cor, 0 if x == x1 else z), (x, cor, z if x == x1 else 0), wc, wl)
            for y in (2.3, 6.72): band(x0 - .06, x1 + .06, z, y)
        for y in (2.3, 6.72): band(10.2, 21.1, 0, y)
        band(10.6, 20.7, 0, 7.3, .14, .2); band(12.0, 19.3, 0, 3.0, .12, .3)
        if not far:
            for x in (10.32, 20.98): b.box(x - .07, x + .07, .3, cor - .4, 0, .16, '#d9d9d2' if A else '#4c4642', 'smooth', skip='tb') # rain pipes
        # end wall: a shallow bay, below pairs of windows, above a balcony door between two round windows
        with b.at(24.5, 0, 0, PI / 2):
            rnd = lambda b, h, c, l: None if far else (reveal(b, h, .3, c, l, L['glass'] or ('#1c1816', 'smooth')), b.lathe([(.62, 0), (.62, .09), (.46, .09), (.46, 0)], tc, tl, 14) if False else None)
            b.wall(-.32, 13, 0, cor, wc, wl, [H(x, 1.0, 3.25, 5.3, shut=0) for x in (1.6, 3.0, 9.6, 11.0)] + [H(6.3, 1.5, 7.0, 9.6), H(4.3, .95, 7.9, 8.85), H(8.3, .95, 7.9, 8.85), H(1.6, 1.0, 7.55, 9.75), H(11, 1.0, 7.55, 9.75)] + [H(x, .8, .75, 1.6) for x in (2.3, 4.4, 8.4, 10.4)])
            for y in (2.3, 6.72): band(-.32, 13, 0, y)
            b.box(3.3, 9.3, 6.55, 6.8, 0, 1.15, tc, tl, skip='k'); b.quad((3.3, 6.8, 1.1), (9.3, 6.8, 1.1), (9.3, 7.7, 1.1), (3.3, 7.7, 1.1), *L['rail']); b.box(3.25, 9.35, 7.7, 7.82, 1.0, 1.18, tc, tl)
        b.wall_back = None
        with b.at(0, 0, -13, PI): b.wall(-24.5, -8, 0, cor, wc, wl, [H(-10.5 - i * 2.35, 1.1, y, y + 2.1) for i in range(6) for y in (3.25, 7.55)])
        body = [(7.4, .32), (10.2, .32), (10.2, 0), (21.1, 0), (21.1, .32), (24.5, .32), (24.5, -13), (7.4, -13)]; slab(body, cor, .85)
        # the canted bay that turns into the recess: flared cornice, little arched hood, oval medallion
        oct_ = [(7.4, .32), (7.4, .32)]; f0, f1 = np.array([5.0, -1.35]), np.array([6.75, .4]); W = np.hypot(*(f1 - f0)); top = 14.2 if not A else 14.2
        with b.at(f0[0], 0, f0[1], -PI / 4):
            b.wall(0, W, 0, top, wc, wl, [H(W / 2 - .42, .42, 3.4, 5.5, trim=1), H(W / 2 + .42, .42, 3.4, 5.5, trim=1), H(W / 2, 1.1, 11.5, 13.4)])
            if not far:
                pts = [(W / 2 + 1.0 * math.cos(t), 9.35 + 1.0 * math.sin(t)) for t in np.linspace(0, PI, 9)]
                for (xa, ya), (xb, yb) in zip(pts, pts[1:]): b.face([(xa, ya, .05), (xa, ya, .75), (xb, yb, .75), (xb, yb, .05)][::-1], tc, tl); b.face([(xa, ya, .75), (W / 2 + (xa - W / 2) * 1.14, 9.35 + (ya - 9.35) * 1.14, .75), (W / 2 + (xb - W / 2) * 1.14, 9.35 + (yb - 9.35) * 1.14, .75), (xb, yb, .75)], tc, tl); b.face([(W / 2 + (xa - W / 2) * 1.14, 9.35 + (ya - 9.35) * 1.14, .05), (W / 2 + (xb - W / 2) * 1.14, 9.35 + (yb - 9.35) * 1.14, .05), (W / 2 + (xb - W / 2) * 1.14, 9.35 + (yb - 9.35) * 1.14, .75), (W / 2 + (xa - W / 2) * 1.14, 9.35 + (ya - 9.35) * 1.14, .75)][::-1], tc, tl)
                b.face([(W / 2 + .55 * math.cos(t), 9.75 + .33 * math.sin(t), .06) for t in np.linspace(0, 2 * PI, 17)[:-1]], '#e9e9e2' if A else '#b1a8a2', tl)
            for y in (2.3, 6.72, 8.75): band(0, W, 0, y, .2, .1)
        b.quad((5.0, 0, -2.4), (5.0, 0, -1.35), (5.0, top, -1.35), (5.0, top, -2.4), wc, wl); b.quad((6.75, 0, .4), (7.4, 0, .32), (7.4, top, .32), (6.75, top, .4), wc, wl)
        cant = [(5.0, -2.4), (5.0, -1.35), (6.75, .4), (7.4, .4), (7.4, -2.4)]; slab(cant, cor, .7, .16)
        # third storey: the corner tower beside the recess has it in both looks
        with b.at(0, 0, .32): b.wall(7.4, 10.2, cor + .2, 14.0, wc, wl, [H(8.8, 1.3, 11.7, 13.5)])
        b.quad((10.2, cor + .2, .32), (10.2, cor + .2, -8), (10.2, 14, -8), (10.2, 14, .32), wc, wl); tw = [(5.0, -1.35), (6.75, .4), (10.2, .4), (10.2, -8), (5.0, -8)]
        if A:
            slab(tw, 14.1, .8); W3 = [H(11.6 + i * 1.95, 1.05, 11.65, 13.5, shut=0) for i in range(7)]
            with b.at(0, 0, -1.1): b.wall(10.2, 24.0, cor + .2, 14, wc, wl, W3)
            with b.at(24.0, 0, -1.1, PI / 2): b.wall(0, 10.8, cor + .2, 14, wc, wl, [H(x, 1.1, 11.65, 13.5) for x in (2.2, 5.4, 8.6)])
            with b.at(0, 0, -11.9, PI): b.wall(-24.0, -10.2, cor + .2, 14, wc, wl, [H(-12 - i * 2.4, 1.1, 11.65, 13.5) for i in range(5)])
            up = [(10.2, -1.1), (24.0, -1.1), (24.0, -11.9), (10.2, -11.9)]; slab(up, 14.05, 1.0)
            # shallow vault along the wing, closed by a curved gable
            n = 8 if not far else 4; arc = [(-6.5 + 6.2 * math.cos(t), 14.25 + 1.8 * math.sin(t)) for t in np.linspace(0, PI, n + 1)]
            for (za, ya), (zb, yb) in zip(arc, arc[1:]): N = lambda z, y: (0, (y - 14.25) / 1.8 ** 2 + .05, (z + 6.5) / 6.2 ** 2); nn = [np.array(N(z, y)) / np.linalg.norm(N(z, y)) for z, y in ((za, ya), (za, ya), (zb, yb), (zb, yb))]; [b.face([(xa, ya, za), (xb, ya, za), (xb, yb, zb), (xa, yb, zb)], L['roof'][0], L['roof'][1], nn) for xa, xb in ((7.6, 13), (13, 19), (19, 24.6))]
            b.face([(24.6, y, z) for z, y in arc], wc, wl)
            rail = [(10.3, 0), (24.6, 0), (24.6, -13)]
        else:
            slab(tw, 14.0, .95, .16); b.face([(4.2, 14.18, .9), (10.9, 14.18, .9), (8, 15.0, -3.4), (7, 15.0, -3.4)], '#5f5a55', 'concrete'); b.face([(10.9, 14.18, .9), (10.9, 14.18, -8.6), (8, 15.0, -3.4)], '#5f5a55', 'concrete')
            # open corner belvedere at the end of the wing
            for x, z in ((21.4, .1), (24.3, .1), (24.3, -3), (21.4, -3)): b.box(x - .16, x + .16, cor + .2, 13.7, z - .16, z + .16, wc, wl, skip='tb')
            b.box(21.3, 23.0, cor + .2, 13.7, -3.1, -1.6, wc, wl, skip='tb'); bel = rect(21.1, 24.6, -3.3, .4); slab(bel, 13.75, .85, .14); P = offset(bel, .85); [b.face([(P[i][0], 13.89, P[i][1]), (P[(i + 1) % 4][0], 13.89, P[(i + 1) % 4][1]), (22.85, 14.6, -1.45)], '#5f5a55', 'concrete') for i in range(4)]
            if not far:
                for x, z in ((13.2, -6), (18.6, -9)): b.box(x - .45, x + .45, cor, 13.0, z - .45, z + .45, wc, wl, skip='b')
            rail = [(10.3, 0), (21.2, 0)]
        for (xa, za), (xb, zb) in zip(rail, rail[1:]):
            q = np.array([xb - xa, zb - za]); D = np.hypot(*q); o = np.array([-(zb - za), xb - xa]) / D * .25; xa, za, xb, zb = xa + (o[0] if za != zb else 0), za + .3, xb + (o[0] if za != zb else 0), zb + .3
            b.quad((xa, cor + .2, za), (xb, cor + .2, zb), (xb, cor + 1.05, zb), (xa, cor + 1.05, za), *L['rail'], 50); b.quad((xb, cor + .2, zb - .02), (xa, cor + .2, za - .02), (xa, cor + 1.05, za - .02), (xb, cor + 1.05, zb - .02), *L['rail'], 50); b.beam((xa, cor + 1.12, za), (xb, cor + 1.12, zb), .22, .14, tc, tl)
            if not far:
                for i in range(int(D // 3.4) + 1): t = min(1, i * 3.4 / D); b.box(xa + (xb - xa) * t - .14, xa + (xb - xa) * t + .14, cor + .2, cor + 1.25, za + (zb - za) * t - .14, za + (zb - za) * t + .14, tc, tl, skip='b')
        b.face([(x, cor + .22, z) for x, z in [(10.2, 0), (24.5, 0), (24.5, -13), (10.2, -13)]], '#8b8d88' if A else '#5f5b55', 'concrete')
    wing(0)
    with b.at(flip=True): wing(1)
    # the recess: three bays, the middle one a little forward under a low curved pediment
    for s in (0, 1):
        with b.at(0, 0, -2.4, flip=bool(s)): b.wall(2.25, 5.0, 0, 14.2, wc, wl, [H(3.6, 1.15, 3.3, 5.4), H(3.6, 1.15, 7.4, 9.4), H(3.6, 1.05, 11.7, 13.5)]); [band(2.25, 5.0, 0, y, .2, .1) for y in (6.72, cor)]
    with b.at(0, 0, -1.7):
        b.wall(-2.25, 2.25, 0, 14.0, wc, wl, [H(0, 2.3, 2.35, 5.1), H(0, 1.75, 6.95, 9.6, trim=1), H(0, 1.7, 11.45, 13.4, trim=1)]); arc = [(2.25 * math.cos(t), 14.0 + 1.25 * math.sin(t)) for t in np.linspace(0, PI, 13)]; b.face([(x, y, 0) for x, y in arc], wc, wl)
        for (xa, ya), (xb, yb) in zip(arc, arc[1:]): k = 1.1; b.face([(xa * k, 14 + (ya - 14) * k * 1.06, .32), (xa * k, 14 + (ya - 14) * k * 1.06, -1.2), (xb * k, 14 + (yb - 14) * k * 1.06, -1.2), (xb * k, 14 + (yb - 14) * k * 1.06, .32)], tc, tl); b.face([(xa, ya, .32), (xa * k, 14 + (ya - 14) * k * 1.06, .32), (xb * k, 14 + (yb - 14) * k * 1.06, .32), (xb, yb, .32)], tc, tl); b.face([(xa, ya, 0), (xa, ya, .32), (xb, yb, .32), (xb, yb, 0)], tc, tl)
        for x in (-2.25, 2.25): b.quad((x, 0, 0 if x > 0 else -.7), (x, 0, -.7 if x > 0 else 0), (x, 14, -.7 if x > 0 else 0), (x, 14, 0 if x > 0 else -.7), wc, wl)
        b.box(-1.7, 1.7, 11.0, 11.2, 0, .95, tc, tl, skip='k'); b.quad((-1.7, 11.2, .9), (1.7, 11.2, .9), (1.7, 12.0, .9), (-1.7, 12.0, .9), *L['rail'], 50); b.box(-1.75, 1.75, 12.0, 12.12, .82, .98, tc, tl)
        # sloped canopy on two square piers over the door
        for x in (-1.95, 1.95): b.box(x - .28, x + .28, 2.3, 5.5, 1.7, 2.26, tc if A else wc, tl)
        P = [(-2.9, 5.5, 2.9), (2.9, 5.5, 2.9), (2.9, 5.5, 0), (-2.9, 5.5, 0)]; b.box(-2.9, 2.9, 5.5, 5.72, 0, 2.9, tc, tl, skip='t'); b.quad((-2.9, 5.72, 2.9), (2.9, 5.72, 2.9), (2.2, 6.65, .05), (-2.2, 6.65, .05), L['roof'][0], L['roof'][1]); b.face([(2.9, 5.72, 2.9), (2.9, 5.72, 0), (2.2, 6.65, .05)], L['roof'][0], L['roof'][1]); b.face([(-2.9, 5.72, 0), (-2.9, 5.72, 2.9), (-2.2, 6.65, .05)], L['roof'][0], L['roof'][1])
    # the terrace in front of the recess and the flight of steps between blocks that go down
    b.box(-6.7, 6.7, 0, 2.15, -2.4, .9, L['base'][0], L['base'][1], skip='kb', top=L['stair'][0]); b.box(-6.8, -2.6, 2.15, 2.3, .7, 1.0, tc, tl); b.box(2.6, 6.8, 2.15, 2.3, .7, 1.0, tc, tl)
    for s in (-1, 1): a, c = sorted((s * 2.7, s * 6.7)); b.quad((a, 2.3, .85), (c, 2.3, .85), (c, 3.1, .85), (a, 3.1, .85), *L['rail'], 50); b.box(a - .05, c + .05, 3.1, 3.24, .74, .96, tc, tl)
    n = 14 if not far else 4
    for i in range(n): b.box(-2.3, 2.3, 0, 2.3 * (1 - i / n), .9 + i * 4.4 / n, .9 + (i + 1) * 4.4 / n, *L['stair'], skip='kb' + ('' if i < n - 1 else ''))
    for s in (-1, 1):
        for i, (y, z0, z1) in enumerate(((2.75, .7, 2.3), (1.95, 2.3, 3.9), (1.15, 3.9, 5.7))):
            a, c = sorted((s * 2.3, s * 3.05)); b.box(a, c, 0, y, z0, z1, wc, wl, skip='b'); b.box(a - .08, c + .08, y, y + .12, z0 - .02, z1 + .1, tc, tl, skip='b')
            if A and not far: b.lathe([(.07, y + .12), (.07, y + .55), (.12, y + .6)], '#55504a', 'smooth', 6, x=s * 2.68, z=(z0 + z1) / 2); b.lathe([(0, y + .58)] + [(.24 * math.sin(t), y + .82 - .24 * math.cos(t)) for t in np.linspace(.4, PI, 6)], '#ffffff', 'smooth', 10, x=s * 2.68, z=(z0 + z1) / 2)
    # behind the pediment: roof terrace with a pierced rail, a pavilion with two flat roofs
    deck = [(-6.1, -2.4), (6.1, -2.4), (6.1, -13), (-6.1, -13)]; b.plan(deck, cor, 14.2, wc, wl, top=False); slab(deck, 14.2, .45, .16)
    for s in (-1, 1): a, c = sorted((s * 2.6, s * 6.1)); b.quad((a, 14.36, -2.3), (c, 14.36, -2.3), (c, 15.05, -2.3), (a, 15.05, -2.3), *L['rail'], 50); b.box(a, c, 15.05, 15.17, -2.4, -2.2, tc, tl); b.box(c - .15 if s > 0 else a - .15, c + .15 if s > 0 else a + .15, 14.3, 15.3, -2.45, -2.15, tc, tl)
    b.plan([(-4.0, -4.6), (4.0, -4.6), (4.0, -9), (-4.0, -9)], 14.3, 16.3, wc, wl, top=False); slab([(-4.0, -4.6), (4.0, -4.6), (4.0, -9), (-4.0, -9)], 16.3, .8, .13)
    for x in (-2.2, -.75, .75, 2.2): b.box(x - .13, x + .13, 14.3, 16.9, -3.4, -3.14, wc, wl, skip='tb')
    for x in (-2.2, 2.2): b.box(x - .13, x + .13, 14.3, 16.9, -7.0, -6.74, wc, wl, skip='tb')
    b.box(-2.3, 2.3, 16.4, 16.9, -7, -4.6, '#191614', 'smooth', skip='tb'); slab([(-2.4, -3.1), (2.4, -3.1), (2.4, -7.1), (-2.4, -7.1)], 17.05, .75, .15)
    # the stem towards the sea, low rooms with canted ends
    for s in (0, 1):
        with b.at(-8 if s else 8, 0, -13, -PI / 2 if s else PI / 2): u = (-24, 0) if s else (0, 24); b.wall(u[0], u[1], 0, 8.2, wc, wl, [H((-1 if s else 1) * (2.5 + i * 3.2), 1.3, y, y + 2.2) for i in range(7) for y in ((3.2,) if far else (3.2, 5.95))])
    stem = [(-8, -13), (8, -13), (8, -37), (-8, -37)]; b.plan([(8, -13), (8, -37), (11, -40), (11, -44), (6, -48), (-6, -48), (-11, -44), (-11, -40), (-8, -37), (-8, -13)], 7.4, 8.2, wc, wl, top=False, close=False); lowr = [(8, -34), (11, -37), (11, -44), (6, -48), (-6, -48), (-11, -44), (-11, -37), (-8, -34)]; b.plan(lowr, 0, 8.2, wc, wl, top=False, close=False); slab([(8, -13), (8, -34), (11, -37), (11, -44), (6, -48), (-6, -48), (-11, -44), (-11, -37), (-8, -34), (-8, -13)], 8.2, .7)
    if A: # low glass room with a curved roof: behind the left wing, on the sea side
        with b.at(-19.5, 0, -13, PI):
            g = [(3.4 * math.cos(t), 3.4 * math.sin(t)) for t in np.linspace(0, PI, 9)]
            for (xa, za), (xb, zb) in zip(g, g[1:]): b.face([(xb, .6, zb), (xa, .6, za), (xa, 3.0, za), (xb, 3.0, zb)], L['glass'][0], 'glass'); b.face([(xb, 0, zb), (xa, 0, za), (xa, .62, za), (xb, .62, zb)], tc, tl); b.face([(xb, 3.0, zb), (xa, 3.0, za), (xa * .75, 3.8, za * .75), (xb * .75, 3.8, zb * .75)], '#cfd8d6', 'smooth'); b.face([(xb * .75, 3.8, zb * .75), (xa * .75, 3.8, za * .75), (0, 4.2, 0)], '#cfd8d6', 'smooth'); (not far) and b.beam((xa, .6, za), (xa, 3.05, za), .1, .1, tc, tl)
    return b

# ---- the church -------------------------------------------------------------------------------------------------------
def church(far=False):
    b = Build(1.7 if not far else 9); c, l = '#ffffff', 'rubble'; dk = '#d9c4b4'; seg = 9 if not far else 4
    b.m.append(np.diag([-1., 1, 1, 1])) # drawn with the door on the right; the real one has door, steps and annex on the LEFT of the tower front
    win = lambda b, h, c, l: b.quad((h['x0'], h['y0'], .02), (h['x1'], h['y0'], .02), (h['x1'], h['y1'], .02), (h['x0'], h['y1'], .02), '#1c1410', 'smooth') if far else reveal(b, h, .45, c, l, ('#17110d', 'smooth'), arch=True, trim='#8f7a68', tl='concrete', seg=seg, tw=.2, tp=.05)
    blind = lambda b, h, c, l: None if far else reveal(b, h, .16, c, l, ('#c7b0a0', 'rubble'), arch=True, seg=6)
    door = lambda b, h, c, l: reveal(b, h, .7, c, l, ('#120d0a', 'smooth'), arch=True, seg=seg, trim='#8f7a68', tl='concrete', tw=.28, tp=.06)
    blindF = [] if far else None
    def tower_face(b, holes, cross=False):
        b.wall(-2.75, 2.75, 0, 11.3, c, l, holes)
        if far: return
        b.lathe([], c, l)
        for r0, r1, z0, z1, q in ((.44, .62, .07, .07, 0), (.62, .62, .07, 0, 1), (.44, .44, 0, .07, 2)): # the small round window: a raised ring, dark inside
            for i in range(14): t0, t1 = 2 * PI * i / 14, 2 * PI * (i + 1) / 14; b.face([(r0 * math.cos(t0), 9.7 + r0 * math.sin(t0), z0), (r1 * math.cos(t0), 9.7 + r1 * math.sin(t0), z1), (r1 * math.cos(t1), 9.7 + r1 * math.sin(t1), z1), (r0 * math.cos(t1), 9.7 + r0 * math.sin(t1), z0)], '#8f7a68', 'concrete')
        b.face([(.45 * math.cos(t), 9.7 + .45 * math.sin(t), .012) for t in np.linspace(0, 2 * PI, 15)[:-1]], '#17110d', 'smooth')
        if cross: b.box(-.16, .16, 5.9, 8.9, 0, .12, '#a78f7c', 'concrete', skip='k'); b.box(-.95, .95, 7.7, 8.02, 0, .12, '#a78f7c', 'concrete', skip='k')
    # the tower, its plain front to +z; the door with four steps is in its side (+x)
    with b.at(0, 0, 2.75): tower_face(b, [], True)
    with b.at(2.75, 0, 0, PI / 2): tower_face(b, [hole(0, 1.7, .72, 3.9, door)])
    with b.at(-2.75, 0, 0, -PI / 2): tower_face(b, [])
    with b.at(0, 0, -2.75, PI): b.wall(-2.75, 2.75, 7.0, 11.3, c, l)
    sq = rect(-2.75, 2.75, -2.75, 2.75); b.sweep(sq, [(0, 5.55), (.16, 5.62), (.16, 5.85), (0, 5.98)], '#a08a7a', 'concrete', top=False); b.sweep(sq, [(.28, 0), (.28, .55), (0, .7)], dk, l, top=False); b.sweep(sq, [(0, 10.75), (.18, 10.9), (.2, 11.15), (.62, 11.35), (.62, 11.55)], '#8d7767', 'concrete', top=True)
    # spire with a flared foot, stone block, plain cross
    pr = [(3.3, 11.55), (2.55, 12.05), (1.95, 13.0), (1.25, 14.35), (.34, 15.9)]
    for (r0, y0), (r1, y1) in zip(pr, pr[1:]):
        for k in range(4):
            with b.at(0, 0, 0, k * PI / 2): b.quad((-r0, y0, r0), (r0, y0, r0), (r1, y1, r1), (-r1, y1, r1), '#94624c', 'rubble')
    b.box(-.26, .26, 15.85, 16.35, -.26, .26, '#7a6a5c', 'concrete'); b.box(-.07, .07, 16.3, 17.75, -.07, .07, '#3b3430', 'smooth'); b.box(-.45, .45, 17.15, 17.3, -.06, .06, '#3b3430', 'smooth')
    for i in range(4): b.box(2.75 + .3, 2.75 + .35 + (4 - i) * .38, 0, .18 * (i + 1), -1.5 + i * .1, 1.5 - i * .1, '#9a8b79', 'concrete', skip='lb')
    # the nave
    n = 8; z0, z1 = -2.2, -22.2; Ln = 20.0
    for s in (1, -1):
        with b.at(s * 4.25, 0, z0 if s > 0 else z1, s * PI / 2):
            u = lambda i: (i + .5) / n * (Ln - 1.4) + .7
            b.wall(0, Ln, 0, 5.05, c, l, [hole(u(i), .85, 1.75, 4.35, win) for i in range(n) if not (s < 0 and i < 3)]); b.wall(0, Ln, 5.05, 7.3, c, l, [hole(u(i), 1.65, 5.45, 6.9, blind) for i in range(0 if far else n)])
    for z, r in ((z0, 0), (z1, PI)):
        with b.at(0, 0, z, r): b.wall(-4.25, 4.25, 0, 7.3, c, l); b.face([(4.25 * math.cos(t), 7.3 + 3.1 * math.sin(t), 0) for t in np.linspace(0, PI, 13 if not far else 7)], c, l)
    nave = rect(-4.25, 4.25, z1, z0); b.sweep(nave, [(.22, 0), (.22, .45), (0, .6)], dk, l, top=False); b.sweep(nave, [(0, 7.05), (.12, 7.15), (.14, 7.3), (.42, 7.42), (.42, 7.56)], '#8d7767', 'concrete', top=False)
    # the round barrel vault: bare concrete under rust-brown moss, its edge standing out a little over the end walls
    nv = 14 if not far else 6; A = np.linspace(0, PI, nv + 1); V = [(4.45 * math.cos(t), 7.5 + 3.15 * math.sin(t)) for t in A]; NN = [np.array((math.cos(t) / 4.45, math.sin(t) / 3.15, 0)) / np.hypot(math.cos(t) / 4.45, math.sin(t) / 3.15) for t in A]; zz = np.linspace(z0 + .22, z1 - .22, 9 if not far else 3)
    for i in range(nv):
        for j in range(len(zz) - 1):
            moss = .5 + .5 * math.sin(i * 2.3 + j * 1.7 + 1.3 * math.sin(j * 2.9)); b.face([(*V[i], zz[j]), (*V[i], zz[j + 1]), (*V[i + 1], zz[j + 1]), (*V[i + 1], zz[j])], (1 - moss) * lin('#8a5a3c') + moss * lin('#6b3f2a'), 'concrete', [NN[i], NN[i], NN[i + 1], NN[i + 1]])
        if not far:
            for z, q in ((z0 + .22, 1), (z1 - .22, -1)): W_ = [(4.05 / 4.45 * V[k][0], 7.5 + (V[k][1] - 7.5) * .9) for k in (i, i + 1)]; f = [(*V[i], z), (*V[i + 1], z), (*W_[1], z), (*W_[0], z)]; b.face(f if q > 0 else f[::-1], '#7a5644', 'concrete')
    # low annex at the far end of the long side, a lean-to beside it
    ax = rect(4.25, 9.4, z1 + .2, z1 + 6.2); b.plan(ax, 0, 3.3, c, l, top=False); b.sweep(ax, [(0, 3.15), (.35, 3.25), (.35, 3.45)], '#6e5f52', 'concrete'); b.box(4.25, 8.2, 3.35, 3.55, z1 + 6.2, z1 + 9.6, '#5a4a40', 'concrete')
    for z in (z1 + 9.3,): b.box(7.8, 8.1, 0, 3.35, z - .15, z + .15, '#6e5f52', 'concrete', skip='tb')
    b.box(9.38, 9.46, 0, 2.2, z1 + 2.6, z1 + 3.6, '#1a1310', 'smooth', skip='l')
    return b

# ---- the water tower --------------------------------------------------------------------------------------------------
def tower(far=False):
    b = Build(3 if not far else 12); c, l = '#8a8b86', 'concrete'; s = 24 if not far else 12; prof = [(0, 24.2), (2.7, 24.5), (3.15, 24.75), (4.6, 26.3), (6.0, 27.55), (6.0, 27.75), (4.3, 28.9), (1.75, 29.9), (1.75, 30.35), (1.3, 30.7), (0, 31.0)]
    b.lathe(prof[:5], c, l, s); b.lathe(prof[4:6], '#6a6b67', l, s); b.lathe(prof[5:8], c, l, s); b.lathe(prof[7:9], c, l, s); b.lathe(prof[8:], c, l, s)
    R = lambda y: 5.4 + (2.95 - 5.4) * y / 24.6; P = lambda i, y: (R(y) * math.sin(PI / 3 * i), y, R(y) * math.cos(PI / 3 * i))
    for i in range(6):
        b.beam(P(i, -1), P(i, 24.7), .72, .72, c, l, .5, .5)
        for y in (6.2, 12.0, 17.2, 21.6): b.beam(P(i, y), P(i + 1, y), .38, .5, c, l)
    b.sweep(ngon(3.9, 12), [(0, 23.3), (.0, 23.42)], '#6a6b67', l); b.sweep(ngon(1.0, 6), [(0, 0), (0, 24.3)], '#5f605c', l, top=False) if not far else None
    if not far:
        for r in (.62,):
            for i in range(12): t0, t1 = i * PI / 6, (i + 1) * PI / 6; b.beam((3.85 * math.sin(t0), 24.35, 3.85 * math.cos(t0)), (3.85 * math.sin(t1), 24.35, 3.85 * math.cos(t1)), .05, .05, '#4a4b48', 'smooth'); b.beam((3.85 * math.sin(t0), 23.4, 3.85 * math.cos(t0)), (3.85 * math.sin(t0), 24.35, 3.85 * math.cos(t0)), .05, .05, '#4a4b48', 'smooth')
        # the roofless hut
        with b.at(10.5, 0, 4, .4):
            for x0, x1, z0, z1 in ((-1.6, 1.6, 1.3, 1.55), (-1.6, -.5, -1.55, -1.3), (.5, 1.6, -1.55, -1.3), (-1.6, -1.35, -1.55, 1.55), (1.35, 1.6, -1.55, 1.55)): b.box(x0, x1, 0, 2.3, z0, z1, '#6e6d66', l, skip='b')
    return b

# ---- Wat Sampov Pram: the old hall, the stupa, court walls ---------------------------------------------------------------
def chofa(b, x, y, z, ry, h=2.1):
    """the slender curled horn on a ridge end; leans outwards (+z of its place)"""
    with b.at(x, y, z, ry): b.tube([(0, -.25, -.1), (0, .25, .22), (0, .75, .26), (0, 1.2, .02), (0, 1.62, .0), (0, h, .30)], [.15, .15, .12, .085, .055, .012], '#5b5042', 'blocks', 6); b.tube([(0, .2, .2), (0, .42, .52), (0, .62, .6)], [.08, .06, .01], '#5b5042', 'blocks', 5)
def naga(b, x, y, z, ry):
    with b.at(x, y, z, ry): b.tube([(0, -.05, -.35), (0, .02, .1), (0, .28, .42), (0, .68, .42), (0, 1.0, .58)], [.1, .13, .13, .09, .01], '#6b5a3c', 'blocks', 6); b.face([(-.16, .3, .42), (.16, .3, .42), (0, 1.0, .5)], '#8a7440', 'carved'); b.face([(.16, .3, .40), (-.16, .3, .40), (0, 1.0, .48)], '#8a7440', 'carved')
def gable(b, hw, y0, hr, z, back, far):
    """a steep roof piece along z from z to back: tiles with a grey-green border, carved gable with saw-tooth edge"""
    n = 3; k = [0, .55, 1]; prof = [(hw, 0), (hw * .52, hr * .40), (0, hr)]; bd = '#76876d'; fd = '#a8583f'; w = .75
    for s in (1, -1):
        for (xa, ya), (xb, yb) in zip(prof, prof[1:]):
            q = lambda x0, y0_, x1, y1_, za, zb, c: b.quad(*([(s * x0, y0 + y0_, za), (s * x0, y0 + y0_, zb), (s * x1, y0 + y1_, zb), (s * x1, y0 + y1_, za)][::1 if s > 0 else -1]), c, 'scales')
            f = .22 if ya == 0 else 0; g = .26 if yb == hr else 0; mid = lambda t: (xa + (xb - xa) * t, ya + (yb - ya) * t); a, c = mid(f), mid(1 - g)
            if f: q(xa, ya, *a, z, back, bd)
            if g: q(*c, xb, yb, z, back, bd)
            q(*a, *c, z, z - w, bd); q(*a, *c, back + w, back, bd); q(*a, *c, z - w, back + w, fd)
            q2 = [(s * xa, y0 + ya - .14, z), (s * xa, y0 + ya + .1, z + .12), (s * xb, y0 + yb + .1, z + .12), (s * xb, y0 + yb - .14, z)]
        for zz, sg in ((z, 1), (back, -1)): # bargeboard with teeth
            for (xa, ya), (xb, yb) in zip(prof, prof[1:]):
                m = 1 if far else 7 if ya else 6
                for i in range(m):
                    t0, t1 = i / m, (i + 1) / m; p0, p1 = (xa + (xb - xa) * t0, ya + (yb - ya) * t0), (xa + (xb - xa) * t1, ya + (yb - ya) * t1); f = [(s * p0[0], y0 + p0[1] - .22, zz + sg * .1), (s * p0[0] * 1.0, y0 + p0[1] + .12, zz + sg * .1), (s * (p0[0] + .05), y0 + p0[1] + .42, zz + sg * .1), (s * p1[0], y0 + p1[1] + .12, zz + sg * .1), (s * p1[0], y0 + p1[1] - .22, zz + sg * .1)]
                    b.face(f[::-1] if (s * sg) > 0 else f, '#8f7a4a', 'smooth'); b.face(f if (s * sg) > 0 else f[::-1], '#5b4c34', 'smooth')
    for zz, sg in ((z - .35, 1), (back + .35, -1)): f = [(prof[0][0] - .3, y0), (prof[1][0] - .12, y0 + prof[1][1]), (0, y0 + hr - .15), (-prof[1][0] + .12, y0 + prof[1][1]), (-prof[0][0] + .3, y0)]; b.face([(x, y, zz) for x, y in (f if sg > 0 else f[::-1])], '#b98f3e', 'carved')
def wat(far=False):
    b = Build(1.8 if not far else 9); c, l = '#ffffff', 'blocks'; HL, HW = 6.2, 4.2 # half length (x) and half width (z) of the walls; ridge along x
    def win(b, h, c, l):
        x0, x1, y0, y1 = h['x0'], h['x1'], h['y0'], h['y1']; cx = (x0 + x1) / 2
        if far: b.quad((x0, y0, .03), (x1, y0, .03), (x1, y1, .03), (x0, y1, .03), '#2a2024', 'smooth'); return
        reveal(b, h, .28, c, l, ('#2a2226', 'smooth'), trim='#a5803f', tl='smooth', tw=.17, tp=.12); m = .06
        for a in (x0 + .03, cx + .02): b.box(a, a + (x1 - x0) / 2 - .05, y0 + .03, y1 - .03, -.2, -.12, '#6B5560', 'planks', skip='kb')
        O = [(x0 - .3, y1 + .17), (x1 + .3, y1 + .17), (x1 + .22, y1 + .5), (cx + .42, y1 + .72), (cx + .2, y1 + 1.0), (cx, y1 + 1.45), (cx - .2, y1 + 1.0), (cx - .42, y1 + .72), (x0 - .22, y1 + .5)]; b.face([(x, y, .16) for x, y in O], '#a07f42', 'carved')
        for p, q in zip(O, O[1:] + O[:1]): b.face([(p[0], p[1], 0), (q[0], q[1], 0), (q[0], q[1], .16), (p[0], p[1], .16)], '#6e5830', 'smooth')
        b.box(x0 - .3, x1 + .3, y0 - .34, y0 - .15, 0, .2, '#a5803f', 'smooth', skip='k')
    doorh = lambda b, h, c, l: reveal(b, h, .5, c, l, ('#150f0c', 'smooth'), trim='#a5803f', tl='smooth', tw=.2, tp=.12)
    b.sweep(rect(-HL - .5, HL + .5, -HW - .5, HW + .5), [(.35, 0), (.35, .3), (.12, .42), (.12, .7), (.3, .8), (.3, .95)], '#d8d0c4', l, top=True)
    with b.at(0, .9, 0):
        for s in (0, PI):
            with b.at(0, 0, HW if not s else -HW, s): b.wall(-HL, HL, 0, 4.6, c, l, [hole(-4.65 + i * 3.1, 1.15, 1.35, 3.0, win) for i in range(4)]); [b.box(x - .22, x + .22, 0, 4.6, 0, .16, '#cfc6ba', l, skip='kb') for x in ((-6.0, -3.1, 0, 3.1, 6.0) if not far else ())]
        for x, r in ((HL, PI / 2), (-HL, -PI / 2)):
            with b.at(x, 0, 0, r): b.wall(-HW, HW, 0, 4.6, c, l, [hole(-2.1, 1.25, .1, 2.6, doorh), hole(2.1, 1.25, .1, 2.6, doorh)])
        b.sweep(rect(-HL, HL, -HW, HW), [(0, 4.2), (.25, 4.45), (.25, 4.62)], '#8a6d3c', 'smooth', top=False)
        # the low skirt roof on all sides, then three steep pieces: low, high, low
        E = rect(-HL - 1.5, HL + 1.5, -HW - 1.5, HW + 1.5); I = rect(-HL + .5, HL - .5, -HW + 1.0, HW - 1.0); Y0, Y1 = 4.35, 6.1; bw = .16
        for i in range(4):
            j = (i + 1) % 4; e0, e1, i1, i0 = [np.array([*(p)]) for p in (E[i], E[j], I[j], I[i])]; g = lambda u, v: ((e0 * (1 - u) + e1 * u) * (1 - v) + (i0 * (1 - u) + i1 * u) * v); L3 = lambda u, v: (g(u, v)[0], Y0 + (Y1 - Y0) * (v ** 1.15), g(u, v)[1])
            for v0, v1, cc in ((0, .22, '#76876d'), (.22, 1, '#9c5540')): b.quad(L3(0, v0), L3(1, v0), L3(1, v1), L3(0, v1), cc, 'scales')
            b.quad((e0[0], Y0 - .16, e0[1]), (e1[0], Y0 - .16, e1[1]), (e1[0], Y0, e1[1]), (e0[0], Y0, e0[1]), '#6e5830', 'smooth'); b.quad((e1[0], Y0 - .15, e1[1]), (e0[0], Y0 - .15, e0[1]), (i0[0], Y0 + .1, i0[1]), (i1[0], Y0 + .1, i1[1]), '#4a3526', 'planks')
            if not far: naga(b, *[(e0[0]), Y0 + .05, e0[1]], math.atan2(e0[0], e0[1]))
        with b.at(0, 5.6, 0, PI / 2):
            gable(b, 3.35, 0, 4.0, HL + .25, 3.1, far); gable(b, 3.35, 0, 4.0, -3.1, -HL - .25, far); gable(b, 3.75, .3, 4.75, 3.55, -3.55, far)
        for x, y, r in ((HL + .35, 9.65, PI / 2), (-HL - .35, 9.65, -PI / 2), (3.65, 10.7, PI / 2), (-3.65, 10.7, -PI / 2)): chofa(b, x, y, 0, r)
        # the porch at the east end: a lean-to on four square pillars, red floor
        P = 3.3
        for z in (-3.6, -1.2, 1.2, 3.6): b.box(HL + P - .22, HL + P + .22, -.9, 3.2, z - .22, z + .22, '#c9764a', l, skip='tb')
        b.quad((HL + P + .7, 3.15, HW + .6), (HL + P + .7, 3.15, -HW - .6), (HL + .1, 4.45, -HW - .6), (HL + .1, 4.45, HW + .6), '#9c5540', 'scales'); b.quad((HL + P + .7, 3.05, -HW - .6), (HL + P + .7, 3.05, HW + .6), (HL + .1, 4.3, HW + .6), (HL + .1, 4.3, -HW - .6), '#4a3526', 'planks'); b.box(HL + P + .55, HL + P + .72, 2.95, 3.2, -HW - .6, HW + .6, '#6e5830', 'smooth')
        b.box(HL, HL + P + .5, -.9, .02, -HW - .3, HW + .3, '#b0645c', 'paving', skip='lb')
    return b
def stupa(far=False):
    b = Build(3); c, l = '#9b9a8a', 'blocks'; s = 14 if not far else 8; q = lambda r, y0, y1, g=.12, cc=c: b.sweep(redent(r, r, r * .14), [(g, y0), (g, y0 + (y1 - y0) * .3), (0, y0 + (y1 - y0) * .42), (0, y0 + (y1 - y0) * .72), (g, y0 + (y1 - y0) * .85), (g, y1)], cc, l)
    b.sweep(rect(-3.1, 3.1, -3.1, 3.1), [(0, 0), (0, .5)], '#b5a88a', 'paving'); q(2.1, .5, 1.5); q(1.7, 1.5, 2.5); q(1.35, 2.5, 3.3, .1)
    b.lathe([(1.12, 3.3), (1.12, 3.5), (.98, 3.6), (.95, 4.4), (.86, 5.2), (.74, 5.7), (.45, 5.95)], c, l, s); b.sweep(rect(-.5, .5, -.5, .5), [(0, 5.9), (0, 6.35), (.08, 6.4), (.08, 6.5)], c, l)
    y, r = 6.5, .46
    for i in range(8): h = .22 * (1 - i * .05); b.lathe([(r * .62, y), (r, y + h * .45), (r * .62, y + h)], '#7b7a6c', l, s if not far else 6); y += h; r *= .84
    b.lathe([(r * .7, y), (.07, y + .7), (0, y + 1.1)], '#7b7a6c', l, 8); return b
def court():
    """low dark walls round the court, the four stone blocks, the parapet at the edge"""
    b = Build(3); c, l = '#ffffff', 'blocks'
    for x0, x1, z0, z1, h in ((-21, 12, -9.2, -8.7, 1.0), (-21.4, -20.9, -9.2, 4, .75), (12, 12.5, -9.2, 2, .75), (-21, -9, 7.4, 7.9, .5), (-1, 12.5, 7.4, 7.9, .5)): b.box(x0, x1, -.4, h, z0, z1, c, l, skip='b'); b.box(x0 - .06, x1 + .06, h, h + .1, z0 - .06, z1 + .06, '#b9ab93', 'concrete', skip='b')
    for x, z in ((-8.9, 9.9), (-6.9, 10.3), (-8.3, 11.8), (-6.1, 12.1)): b.sweep(rect(x - .42, x + .42, z - .42, z + .42), [(0, 0), (-.14, 1.2), (-.2, 1.28)], '#a7a294', 'blocks')
    return b

# ---- the Black Palace: three low houses, red-brown, in the grass -------------------------------------------------------------
def black(far=False):
    b = Build(2.4 if not far else 9)
    def house(L, W, eave, ridge, holes, openc):
        c, l = '#d8b49a', 'render'; dark = lambda b, h, c, l: reveal(b, h, .4, c, l, ('#120d0a', 'smooth'))
        w = lambda n, s: [hole(-L / 2 + (i + .5) * L / n, s[i % len(s)], .05 if s[i % len(s)] > 1.3 else 1.0, 2.35, dark) for i in range(n)]
        cut = 3.4 if openc else 0
        with b.at(0, 0, W / 2): b.wall(-L / 2, L / 2 - cut, 0, eave, c, l, [h for h in w(holes, (1.1, 2.2, 1.1)) if h['x1'] < L / 2 - cut - .1])
        with b.at(0, 0, -W / 2, PI): b.wall(-L / 2 + 0, L / 2, 0, eave, c, l, w(holes, (1.1, 1.1, 2.0)))
        with b.at(-L / 2, 0, 0, -PI / 2): b.wall(-W / 2, W / 2, 0, eave, c, l, [hole(0, 1.6, .05, 2.35, dark)])
        with b.at(L / 2 - cut, 0, 0, PI / 2): b.wall(-W / 2, W / 2, 0, eave, c, l, [hole(.6, 1.6, .05, 2.35, dark)])
        if cut: [b.box(x - .22, x + .22, 0, eave, z - .22, z + .22, '#c98a68', l, skip='tb') for x, z in ((L / 2 - .3, W / 2 - .3), (L / 2 - .3, -W / 2 + .3), (L / 2 - .3, 0))]
        o = 1.25; y0 = eave - .35; hw = W / 2 + o; XL = L / 2 + 1.0
        for s in (0, 1):
            with b.at(flip=False, ry=PI * s): b.quad((-XL, y0, hw), (XL, y0, hw), (XL, ridge, 0), (-XL, ridge, 0), '#8f5b45', 'scales'); b.quad((XL, y0 - .1, hw), (-XL, y0 - .1, hw), (-XL, ridge - .14, 0), (XL, ridge - .14, 0), '#4a3426', 'planks'); b.quad((-XL, y0 - .12, hw), (XL, y0 - .12, hw), (XL, y0 + .02, hw), (-XL, y0 + .02, hw), '#4a3a2e', 'smooth')
        for x, s in ((L / 2 - (.2 if not cut else .15), 1), (-L / 2 + .2, -1)):
            f = [(x, eave - .1, W / 2), (x, eave - .1, -W / 2), (x, ridge - .25, 0)]; b.face(f if s > 0 else f[::-1], '#d08a5e', 'render')
            for zs in (1, -1): b.beam((s * XL, y0 - .1, zs * hw), (s * XL, ridge + .02, 0), .14, .3, '#5a4a3a', 'smooth')
            if not far: naga(b, s * XL, ridge - .05, 0, s * PI / 2)
        if not far: [naga(b, s * XL, y0 + .1, z * hw, math.atan2(s, z * .4)) for s in (1, -1) for z in (1, -1)]
        b.beam((-XL, ridge + .06, 0), (XL, ridge + .06, 0), .3, .22, '#6b5344', 'smooth'); b.box(-L / 2 - .4, L / 2 + .4, -.5, .12, -W / 2 - .4, W / 2 + .4, '#8d8472', 'concrete', skip='b')
    with b.at(0, 0, 0): house(21, 8, 3.1, 5.6, 7, True)
    with b.at(-7.5, 0, 5.8, PI / 2): house(11, 6.4, 3.0, 5.2, 3, False)
    with b.at(27, 0, -8, .5): house(16, 7, 3.0, 5.2, 5, True)
    with b.at(-31, 0, -5, -.35): house(15, 7, 3.0, 5.0, 5, False)
    return b

# ---- the big yellow hotel, far away ----------------------------------------------------------------------------------------------
def hotel():
    b = Build(40); w, y = '#EDE6CC', '#E3B23A'
    def block(x0, x1, z, floors, d=16):
        H = floors * 3.4 + 1; b.box(x0, x1, 0, H, z - d, z, w, 'plaster', skip='b', top='#b5b2a4'); n = max(1, int((x1 - x0) / 4.4)); p = (x1 - x0) / n
        for f in range(floors): b.quad((x0 + .5, f * 3.4 + 2.0, z + .05), (x1 - .5, f * 3.4 + 2.0, z + .05), (x1 - .5, f * 3.4 + 3.1, z + .05), (x0 + .5, f * 3.4 + 3.1, z + .05), '#8f8a7c', 'smooth'); b.box(x0, x1, f * 3.4 + .95, f * 3.4 + 1.3, z, z + .5, '#f3efdc', 'smooth', skip='kb')
        for i in range(n + 1): b.box(x0 + i * p - .55, x0 + i * p + .55, 0, H, z, z + .7, y, 'smooth', skip='kbt')
        b.box(x0 - .6, x1 + .6, H, H + .7, z - d - .6, z + 1.0, '#f3efdc', 'smooth', skip='b')
    block(-78, -14, 0, 5); block(14, 78, 0, 5); block(-14, 14, 3, 6, 20); block(-7, 7, 4.5, 7, 12); block(-92, -78, 6, 4, 30); block(78, 92, 6, 4, 30); return b

# ---- the blue base of Lok Yeay Mao, in units of the figure's height ---------------------------------------------------------------
def base(far=False):
    b = Build(.12 if not far else 2); c, l = '#79c0f8', 'smooth'; KNEE = .41; b.m.append(T(0, 0, .10)) # half her width across the knees; she sits a little behind the middle
    per = .543 / 3; W = [(KNEE * 1.2, .47), (KNEE * 1.4, .47 + KNEE * .2), (KNEE * 1.6, .47 + KNEE * .4)] # the steps: 1.2, 1.4 and 1.6 times as wide as her knees (measured from above)
    for i, (hx, hz) in enumerate(W):
        nxt = (W[i + 1][0] - hx) if i < 2 else .17; P = redent(hx, hz, .055, 2); t = lambda f: -(i + f) * per; hi, sh, dk = '#c4e8ff', '#5aa8ee', '#3a89d8'
        prof = [(nxt - .012, t(1.0), sh), (nxt * .55, t(.86), sh), (.01, t(.74), c), (-.052, t(.655), c), (-.056, t(.62), sh), (-.030, t(.60), c), (-.024, t(.55), hi), (-.030, t(.50), c), (-.056, t(.48), dk), (-.056, t(.44), dk), (-.032, t(.42), c), (-.026, t(.37), hi), (-.032, t(.32), c), (-.058, t(.30), dk), (-.052, t(.24), sh), (-.018, t(.15), c), (0, t(.10), c), (0, t(.0), hi)]
        b.sweep(P, prof if not far else prof[::3] + [prof[-1]], c, l, top=True)
    y0 = -.543; low = redent(W[2][0] + .165, W[2][1] + .165, .055, 2); b.sweep(low, [(.012, y0 - .055), (0, y0 + .004)], '#6e6455', 'paving', top=True)
    # the gold band with its raised rim (no writing: we cannot read the original), the white altar in front
    f = W[2][1]; za, zb = f + .165, f + .062; ya, yb = -.543 + .006, -.4995
    with b.at(0, 0, 0):
        w = .44; n = np.array([0, zb - za, 0]); q = lambda x0, x1, u0, u1, d, cc: b.quad(*[(x, ya + (yb - ya) * u, za + (zb - za) * u + d) for x, u in ((x0, u0), (x1, u0), (x1, u1), (x0, u1))], cc, 'smooth')
        q(-w, w, .0, 1.0, .012, '#C9A24A'); [q(*r, .017, '#e6c670') for r in ((-w, w, 0, .1), (-w, w, .9, 1), (-w, -w + .008, 0, 1), (w - .008, w, 0, 1))]
    b.box(-.60, .60, y0 - .055, y0 + .002, f + .20, f + .225, '#f1efe8', 'smooth', skip='b'); b.box(-.615, .615, y0 + .002, y0 + .009, f + .193, f + .232, '#ffffff', 'smooth', skip='b')
    return b

# ---- rock: Popokvil's two ledges, the five boats of the temple, balanced blocks by the road, boulders of the heath -------------------
SAND = ['#b9b6b2', '#a09d9a', '#c9c5be', '#8d8a88', '#aea69c']
def falls():
    """x across, z = 0 the foot of the lower drop, behind it (-z) the second; y = 0 the pool. Beds of sandstone that step back"""
    b = Build(8); r = np.random.default_rng(12)
    def drop(y0, H, W, z, n):
        y = y0
        for j in range(n):
            h = H / n * r.uniform(.8, 1.2); h = min(h, y0 + H - y) if j < n - 1 else y0 + H - y; x = -W / 2 - r.uniform(0, 2)
            while x < W / 2 + 1:
                w = r.uniform(2.6, 8.5); side = max(0, abs(x + w / 2) - 8.5); d = r.uniform(2.6, 3.8); zf = z - j * H * .045 + r.uniform(-.7, 1.1) + side * .42
                with b.at(x + w / 2, y + r.uniform(-.2, .12), zf - d / 2, r.uniform(-.24, .24), rz=r.uniform(-.05, .05), rx=r.uniform(-.03, .06)): b.slab(w * 1.14, d, h * r.uniform(1.0, 1.25), SAND[r.integers(5)] if side < 1 else '#9a9180', 'sandstone', r, 9, .16)
                x += w
            y += h
    drop(-1.2, 7.8, 36, 0, 5); drop(6.4, 9.0, 34, -10, 6)
    for x, y, z, w, d, h, ry, rx, rz in ((-6.5, -.8, 4.2, 5.5, 4, 1.3, .3, .12, .2), (7.4, -.9, 4.6, 6.2, 4.4, 1.6, -.5, .2, -.14), (12.4, -.5, 7.6, 4.5, 5.2, 1.4, .8, .1, .1), (-13, -.6, 7, 5.6, 4.6, 1.7, -.2, .16, .08), (1.6, -1.0, 7.2, 3.4, 2.6, .9, .2, .05, -.1), (-4.4, 6.1, -3.6, 4, 2.6, 1.0, .5, .1, 0), (6.0, 6.0, -4.6, 5, 3, 1.1, -.3, .12, .1), (-15.5, -.4, 11, 4, 3.6, 1.5, 1.2, .1, 0), (16.4, -.4, 12, 4.6, 3.6, 1.6, .4, 0, .12)):
        with b.at(x, y, z, ry, rx=rx, rz=rz): b.slab(w, d, h, SAND[r.integers(5)], 'sandstone', r, 9, .2)
    return cull(b, lambda m, n: n[2] > -.25 and n[1] > -.8)
def stack(seed=4):
    """squarish sandstone blocks piled 5 m high, split by joints, one of them leaning over"""
    b = Build(2); r = np.random.default_rng(seed); c = ['#8d7a68', '#a08c78', '#786553', '#b3a08c']
    for x, z, w, hs in ((-1.7, 0, 2.9, (1.7, 1.5, 1.9)), (1.4, .3, 3.0, (2.1, 1.3)), (4.0, -.5, 2.4, (1.5, 1.1)), (-.2, -2.0, 3.2, (2.2, 2.0, 1.6)), (-4.2, .5, 2.2, (1.3,))):
        y = -.4
        for h in hs:
            with b.at(x + r.uniform(-.25, .25), y, z + r.uniform(-.25, .25), r.uniform(-.2, .2), rz=r.uniform(-.05, .05)): b.slab(w * r.uniform(.9, 1.12), w * r.uniform(.85, 1.05), h, c[r.integers(4)], 'sandstone', r, 8, .3, '#cfc4b0')
            y += h * .97
    with b.at(-.6, 5.0, -.7, .5, rz=.10): b.slab(4.4, 3.4, 1.2, '#a08c78', 'sandstone', r, 9, .3, '#cfc4b0')
    return b
def sculpted(shape, tris, c, h=.16, seed=1):
    """a smooth rock from a formula (tools/blender/sculpt.py) as faces of a Build"""
    import sculpt as S; V, F = S.mesh_sdf(shape, h, tris, 2); N = S.norm(S.grad(shape, V, h)); b = Build(); l = CELLS.index('sandstone'); t = S.fbm(V, .9, 3, seed)
    up = np.clip(N[:, 1], 0, 1)
    for f in F: b.tri.append(V[f].astype(float)); b.nrm.append(N[f].astype(float)); q = lin(c) * (.75 + .5 * t[f].mean()); g = up[f].mean() ** 3 * .45 * (t[f].mean() > .45); b.col.append(q * (1 - g) + lin('#cfc8b4') * g); b.lay.append(l)
    return b
def rocks():
    sys.path.insert(0, ROOT + '/tools/blender'); import sculpt as S; dk = '#8f8a84'; out = {}
    beds = lambda a, f, s: (lambda P: a * (np.abs(np.sin(P[:, 1] * f + 1.2 * S.fbm(P, .35, 2, s))) ** 3 * -1 + (S.fbm(P, .55, 3, s) - .5) * 2.6 + (S.fbm(P, 2.2, 2, s + 3) - .5) * .8))
    boat = lambda L, W, H, s, up=.0: ((S.ball((0, H * .55, 0), (L / 2, H * .85, W / 2)).u(S.ball((L * .36, H * .8 + up, 0), (L * .2, H * .42, W * .2)), .8)) & S.box((0, H * .4, 0), (L, H * .62, W), .4)).disp(beds(.13, 3.1, s), .5)
    out['boat0'], out['boat1'] = boat(9, 3.8, 3.1, 1, .5), boat(6.6, 3.4, 2.5, 2, .35)
    out['shroom'] = S.ball((0, .8, 0), (1.9, 1.5, 1.6)).u(S.cap((0, .6, 0), (.1, 3.0, 0), 1.0, .8), .5).u(S.ball((.25, 3.75, 0), (3.1, .95, 2.4)), .35).disp(beds(.11, 4.2, 5), .5)
    out['boulder0'] = S.box((0, .55, 0), (1.25, .95, 1.0), .6, (.1, .3, .08)).disp(beds(.1, 2.2, 6), .4); out['boulder1'] = S.ball((0, .5, 0), (1.5, 1.05, 1.15)).disp(beds(.12, 2.6, 7), .4); out['boulder2'] = S.box((0, .3, 0), (1.9, .55, 1.3), .4, (0, .2, .05)).disp(beds(.1, 3.4, 8), .4)
    # the table's own rock: flat beds with deep joints, dark with age. ledge: the cut beside the road; crag: the towers people walk between ("Heaven Gate")
    def layers(a, f, s, j=.55): # beds that stand out and step back, split by a few upright joints
        def g(P):
            w = S.fbm(P, .4, 2, s); y = P[:, 1] * f + 1.6 * w; n = np.floor(y / PI); bed = (np.sin(n * 12.9898 + s) * 43758.5 % 1) - .5
            up = np.abs(np.sin(P[:, 0] * j + 3 * S.fbm(P * np.float32([1, .1, 1]), .3, 2, s + 9) + n * 1.9)) ** 12 + np.abs(np.sin(P[:, 2] * j * 1.2 + n * 2.3)) ** 14
            return a * (bed * 1.1 - np.abs(np.cos(y)) ** 10 * .9 - up * .55 + (S.fbm(P, .7, 3, s) - .5) * 1.5 + (S.fbm(P, 2.4, 2, s + 3) - .5) * .5)
        return g
    out['ledge0'] = S.box((0, 1.5, 0), (5.6, 2.3, 1.7), .35).u(S.box((-1.7, 4.0, -.6), (3.4, .9, 1.4), .3), .3).u(S.box((3.0, .4, 1.5), (2.0, .9, 1.0), .3), .3).disp(layers(.42, 3.4, 11), 1.0)
    out['ledge1'] = S.box((0, 1.1, 0), (4.4, 1.9, 1.6), .35).u(S.box((1.6, 2.9, -.5), (2.7, .8, 1.3), .3), .3).u(S.box((-2.9, .2, 1.3), (1.6, .8, 1.1), .3), .3).disp(layers(.40, 3.9, 23), 1.0)
    out['crag0'] = S.cap((0, 0, 0), (.3, 4.6, .1), 1.35, 1.0).u(S.box((.3, 4.9, 0), (1.7, .75, 1.3), .35), .3).u(S.box((-.4, 2.6, .2), (1.6, .5, 1.4), .3), .25).disp(layers(.36, 3.6, 31, .8), 1.0)
    out['crag1'] = S.cap((-1.1, 0, 0), (-1.3, 3.4, .2), 1.2, 1.0).u(S.cap((1.5, 0, -.3), (1.2, 5.4, -.2), 1.1, .8), .3).u(S.box((-1.3, 3.8, .1), (1.5, .6, 1.2), .3), .25).u(S.box((1.1, 5.6, -.2), (1.45, .55, 1.15), .3), .25).disp(layers(.34, 3.9, 47, .8), 1.0)
    out['crag2'] = S.box((0, .9, 0), (2.4, 1.3, 1.7), .4).u(S.box((-.5, 2.5, -.2), (1.7, .7, 1.4), .3), .3).u(S.box((.1, 3.6, -.1), (2.0, .5, 1.5), .3), .25).disp(layers(.34, 4.2, 59, .8), 1.0)
    T = dict(boat0=800, boat1=700, shroom=750, boulder0=240, boulder1=240, boulder2=240, ledge0=1050, ledge1=800, crag0=850, crag1=1050, crag2=750); C = dict(boul='#a09a92', ledg='#a39a8e', crag='#968f86')
    return {k: sculpted(v, T[k], C.get(k[:4], dk), .16 if 'boul' not in k else .14, i + 1) for i, (k, v) in enumerate(out.items())}

# ---- small things that come more than once --------------------------------------------------------------------------------------------
def gazebo():
    b = Build(3); s = 14; b.lathe([(3.5, 0), (3.5, .16), (0, .16)], '#a8584c', 'paving', s, smooth=False); b.lathe([(3.7, 2.62), (3.75, 2.85), (3.3, 2.9)], '#f0f0ea', 'plaster', s, smooth=False); b.lathe([(3.85, 2.82), (2.4, 3.25), (1.1, 3.85), (0, 4.5)], '#8d9094', 'planks', s); b.lathe([(0, 2.7), (3.72, 2.64)][::-1], '#7a6a58', 'planks', s)
    for i in range(6): b.lathe([(.19, .1), (.16, 2.7)], '#f0f0ea', 'plaster', 8, x=2.9 * math.sin(i * PI / 3), z=2.9 * math.cos(i * PI / 3))
    b.lathe([(.5, .16), (.12, .22), (.1, .8), (1.2, .84), (1.2, .92), (0, .94)], '#5a3a28', 'planks', 12)
    for i in range(6): a = i * PI / 3 + .5; x, z = 1.75 * math.sin(a), 1.75 * math.cos(a); b.box(x - .24, x + .24, .16, .62, z - .24, z + .24, '#4a2f20', 'planks', skip='b')
    return b
def villa(seed=7):
    """one of the small French houses of the 1920s: roofless concrete walls with empty square windows, broken along the top"""
    b = Build(1.6); c, l = '#cdbb9f', 'plaster'; r = np.random.default_rng(seed); W, D, t = 8.6, 6.2, .34; none = lambda *a: None
    for side, (L, x, z, turn, H, holes) in enumerate(((W, 0, D / 2, 0, (3.5, 3.6, 2.9, 1.7), ((-2.9, 1.1, .95, 2.5), (-.2, 1.2, 0, 2.55), (2.7, .1, .95, 1.0))), (D, W / 2, 0, PI / 2, (1.7, 2.6, 3.9, 3.4), ((-.3, 1.1, .95, 2.4),)), (W, 0, -D / 2, PI, (3.4, 3.5, 3.5, 3.5), ((-2.6, 1.1, .95, 2.5), (0, 1.1, .95, 2.5), (2.6, 1.1, .95, 2.5))), (D, -W / 2, 0, -PI / 2, (3.5, 4.9, 4.7, 3.5), ((.2, 1.3, 1.1, 2.6),)))):
        n = len(H); w = L / n
        with b.at(x, 0, z, turn):
            for i, h in enumerate(H):
                a, e = -L / 2 + i * w, -L / 2 + (i + 1) * w; hs = [hole(cx, ww, y0, min(y1, h - .25), lambda b, q, c, l: reveal(b, q, t, c, l)) for cx, ww, y0, y1 in holes if a + .1 < cx - ww / 2 and cx + ww / 2 < e - .1 or a <= cx < e]; hs = [q for q in hs if q['y1'] > q['y0'] + .3]
                hs = [{**q, 'x0': max(q['x0'], a + .06), 'x1': min(q['x1'], e - .06)} for q in hs]; b.wall(a, e, 0, h, c, l, hs); b.quad((a, h, 0), (e, h, 0), (e, h, -t), (a, h, -t), '#c2b8ac', 'concrete')
                with b.at((a + e) / 2, 0, -t, PI): b.wall(-w / 2, w / 2, 0, h, '#b9a88e', l, [{**q, 'x0': (a + e) / 2 - q['x1'], 'x1': (a + e) / 2 - q['x0'], 'make': none} for q in hs])
                for q, o in ((a, H[i - 1] if i else 0), (e, H[i + 1] if i < n - 1 else 0)):
                    if o < h: P = [(q, o, 0), (q, o, -t), (q, h, -t), (q, h, 0)]; b.face(P if q == e else P[::-1], '#c2b8ac', 'concrete')
    b.box(-W / 2 - .3, W / 2 + .3, -.5, .12, -D / 2 - .3, D / 2 + .3, '#8f8a84', 'concrete', skip='b'); b.box(-1.1, .7, -.4, .06, D / 2 + .3, D / 2 + 1.0, '#8f8a84', 'concrete', skip='b')
    for x, z, h, q in ((2.6, .8, .5, .4), (1.4, -1.2, .35, 1.2), (3.2, 2.6, .4, 2.0), (4.9, 3.6, .35, .7)):
        with b.at(x, .05, z, q, rx=.15, rz=.1): b.slab(1.2, .8, h, '#c4b59c', 'plaster', r, 7, .05)
    return b
def urn():
    b = Build(3); b.lathe([(.34, 0), (.36, .08), (.2, .16), (.15, .32), (.2, .42), (.44, .62), (.52, .9), (.5, 1.02), (.62, 1.12), (.62, 1.18), (.5, 1.16), (0, 1.12)], '#E0951f', 'smooth', 14); b.lathe([(.44, 1.12), (.5, 1.3), (.36, 1.5), (0, 1.6)], '#56772f', 'smooth', 9)
    r = np.random.default_rng(3)
    for i in range(22): a, h = r.uniform(0, 2 * PI), r.uniform(0, 1); rr = .5 * math.cos(h * 1.3); x, y, z = rr * math.sin(a), 1.25 + .38 * math.sin(h * 1.5), rr * math.cos(a); b.lathe([(0, y - .05), (.075, y), (0, y + .06)], ('#ffd23f', '#e8443a', '#ff9fc0', '#ffffff')[i % 4], 'smooth', 5, x=x, z=z)
    return b
def animal(kind):
    """the little statues given to her: horses, an ox, an elephant-free herd in white, black and brown"""
    b = Build(3); c, l = '#ffffff', 'smooth'; S = .7 if kind == 'horse' else .62
    with b.at(s=S):
        b.tube([(0, .62, -.42), (0, .66, -.2), (0, .64, .1), (0, .68, .34)], [.12, .19, .17, .15], c, l, 8); b.box(-.3, .3, 0, .06, -.5, .5, '#c8c0b0', 'concrete', skip='b')
        for x in (-.1, .1): b.tube([(x, .6, -.33), (x, .32, -.38), (x, .05, -.34)], [.085, .05, .045], c, l, 5); b.tube([(x, .6, .26), (x, .32, .28), (x, .05, .26)], [.075, .045, .045], c, l, 5)
        if kind == 'horse': b.tube([(0, .7, .3), (0, .95, .46), (0, 1.12, .52)], [.14, .1, .085], c, l, 7); b.tube([(0, 1.12, .48), (0, 1.08, .66), (0, 1.0, .78)], [.085, .07, .045], c, l, 6); b.tube([(0, 1.24, .46), (0, 1.0, .34), (0, .8, .2)], [.02, .05, .02], '#8a7a6a', l, 4); b.tube([(0, .7, -.42), (0, .6, -.56), (0, .3, -.6)], [.05, .06, .02], '#8a7a6a', l, 5)
        else: b.tube([(0, .72, .32), (0, .82, .5), (0, .74, .68)], [.13, .1, .06], c, l, 7); [b.tube([(x * .4, .88, .5), (x, .96, .52), (x * 1.1, 1.08, .54)], [.03, .022, .005], '#d8d0c0', l, 4) for x in (-.12, .12)]; b.tube([(0, .68, -.42), (0, .4, -.5), (0, .22, -.5)], [.025, .02, .03], c, l, 4)
    return b
def deer():
    b = Build(3); c, l = '#D9A62E', 'smooth'
    b.tube([(0, .95, -.5), (0, 1.0, -.2), (0, .98, .15), (0, 1.02, .4)], [.13, .2, .18, .15], c, l, 8); b.tube([(0, 1.05, .36), (0, 1.35, .52), (0, 1.62, .58)], [.13, .08, .075], c, l, 7); b.tube([(0, 1.62, .54), (0, 1.6, .7), (0, 1.54, .84)], [.085, .065, .035], c, l, 6); b.tube([(0, 1.02, -.56), (0, 1.1, -.66)], [.05, .02], c, l, 5)
    for x in (-.11, .11): b.tube([(x, .95, -.42), (x, .5, -.5), (x, 0, -.44)], [.09, .042, .035], c, l, 5); b.tube([(x, .95, .3), (x, .5, .33), (x, 0, .3)], [.075, .04, .035], c, l, 5); b.tube([(x * .5, 1.7, .56), (x * 1.1, 1.95, .5), (x * 1.6, 2.2, .58)], [.02, .017, .006], c, l, 4); b.tube([(x * 1.1, 1.95, .5), (x * 1.3, 2.02, .66)], [.014, .005], c, l, 4); b.tube([(x * .6, 1.68, .54), (x * 1.8, 1.74, .5)], [.035, .008], c, l, 4)
    return b

WHAT = {
    'palace': lambda: pack('palace', {'near': palace('A'), 'far': palace('A', True)}), 'palace_ruin': lambda: pack('palace_ruin', {'near': palace('C'), 'far': palace('C', True)}),
    'church': lambda: pack('church', {'near': church(), 'far': church(True)}), 'tower': lambda: pack('tower', {'near': tower(), 'far': tower(True)}),
    'wat': lambda: pack('wat', {'hall': wat(), 'hall_far': wat(True), 'stupa': stupa(), 'stupa_far': stupa(True), 'court': court()}),
    'black': lambda: pack('black', {'near': black(), 'far': black(True)}), 'hotel': lambda: pack('hotel', {'far': hotel()}),
    'falls': lambda: pack('falls', {'near': falls()}, dist=4, floor=-1.0), 'rocks': lambda: pack('rocks', {**rocks(), 'stack': stack()}, dist=3), 
    'base': lambda: pack('base', {'near': base(), 'far': base(True)}, dist=.25, floor=-.6), 'bits': lambda: pack('bits', {'gazebo': gazebo(), 'urn': urn(), 'horse': animal('horse'), 'ox': animal('ox'), 'deer': deer(), 'villa': villa()}, dist=1.5),
}
if __name__ == '__main__':
    for w in [a for a in sys.argv[1:] if not a.startswith('--')] or WHAT: WHAT[w]()
