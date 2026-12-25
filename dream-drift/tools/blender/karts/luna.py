"""luna — "Moonhopper": a plump raspberry and pearl roadster that carries a crescent moon on its tail.
    python tools/blender/karts/luna.py"""
from lib import *
from lib_parts import *
from lib_paint import dist_poly, noise3

PINK, PEARL, MOON, CREAM, GOLD = '#ee3c7c', '#fff3ec', '#ffdb8e', '#ffe9d2', '#ffc861'
k = Kart('luna')
pink, pearl, moon = M('paint', PINK), M('paint', PEARL), M('glow', MOON)
chrome, dark, gold = M('chrome'), M('dark'), M('gold')
FW, RW = (.80, .39, .90), (.79, .44, -.80)

# ---- body: one plump torpedo
ST = [(-1.24, .58, .42, .17, .20, 2.5, 2.6), (-0.92, .575, .53, .25, .26, 2.6, 2.8), (-.30, .56, .56, .30, .30, 2.6, 3.2),
      (.35, .56, .55, .34, .30, 2.5, 3.2), (.85, .54, .50, .30, .27, 2.3, 2.8), (1.20, .51, .39, .22, .22, 2.2, 2.4)]
body = loft(ST, pink, n=32, rows=11, cap=(.14, .20)); shell = bvh(body)
hole = [(x, z - .14) for x, z in superring(.405, .56, .50, 2.6, 3.0, 30)]
c = plate(hole, 1.0, M('dark', '#2b2030'), 0); move(c, rot=(90, 0, 0)); move(c, (0, .90, 0))
for v in c.data.vertices:
    if v.co.y < .5: v.co.x *= .86; v.co.z = -.14 + (v.co.z + .14) * .88
cut(body, c); drop_faces(body, lambda c, n: c.y < .34 and n.y < -.8)
k.add(body, 'body', sym=True, far=.30, angle=42, density=1.15)
P = project(shell, [(x, 1.5, z - .14) for x, z in superring(.42, .575, .515, 2.6, 3.0, 28)], (0, -1, 0), .004)
k.add(tube(P, .036, M('leather', CREAM, tex=False), n=6, closed=True), 'coaming', far=.35)

# the tub inside, a pearl dashboard with a round moon gauge
k.add(rbox((.72, .05, .92), M('dark', '#3a2a3c'), 0, at=(0, .42, -.12)), 'floor', far=1)
k.add(loft([(.24, .74, .36, .10, .12, 2.4, 3), (.42, .78, .40, .10, .14, 2.4, 3)], pearl, n=16, rows=2, cap=(.05, 0), cap_rings=2), 'dash', sym=True, far=0, density=.5)
k.add([lamp(.052, 'accent', chrome, depth=.03, seg=12, dome=.2, glow=M('accent', '#ffe08a')), move(lamp(.034, 'accent', chrome, depth=.03, seg=8, dome=.2, glow=M('accent', '#9fe8ff')), (.13, -.012, 0)), move(lamp(.034, 'accent', chrome, depth=.03, seg=8, dome=.2, glow=M('accent', '#ff9fc4')), (-.13, -.012, 0))], 'gauges', at=(0, .80, .185), rot=(-12, 180, 0), far=0)

# ---- fenders: four fat pontoons that grow out of the body, hollowed out for the wheels
def fender(st, wheel, R, low):
    f = loft(st, pink, n=20, rows=8, cap=(.13, .13), cap_rings=3); move(f, (wheel[0] - .02, 0, 0))
    cy = lathe([(-.40, 0), (-.40, R + .05), (.6, R + .05), (.6, 0)], M('dark', '#2a1c26'), 24, axis='x'); move(cy, wheel)
    cut(f, cy, rbox((1.2, .8, 4), M('dark', '#2a1c26'), 0, at=(wheel[0], low - .40, 0)))
    return drop_faces(f, lambda c, n: c.x < .36)
ff = fender([(.40, .50, .20, .16, .16), (.66, .55, .26, .30, .16), (.98, .57, .27, .32, .16), (1.20, .56, .22, .24, .14)], FW, .39, .47)
fr = fender([(-1.20, .60, .24, .24, .16), (-.95, .62, .28, .33, .16), (-.62, .60, .28, .34, .16), (-.34, .54, .22, .20, .16)], RW, .44, .50)
k.add(ff, 'fenderF', mirror=True, far=.33, angle=42); k.add(fr, 'fenderR', mirror=True, far=.33, angle=42)
for nm, sf, wh, R, t0, t1 in (('lipF', ff, FW, .445, 16, 166), ('lipR', fr, RW, .497, 10, 172)):   # rolled edges
    pts = [(wh[0] + 1, wh[1] + R * math.sin(a), wh[2] + R * math.cos(a)) for a in np.radians(np.linspace(t0, t1, 13))]
    k.add(tube(project(sf, pts, (-1, 0, 0), .0), .017, chrome, n=5), nm, mirror=True, far=.4)

# ---- wheels: white-wall tyres, golden star hub caps
for ax, at, R, W in (('F', FW, .39, .34), ('R', RW, .44, .42)):
    r = R * .60
    k.wheel(ax, [(tyre(R, W, r, white=PEARL, round_=.26), dict(name=f'tyre{ax}', far=.26, density=.9)), (rim(r, W, 'star', gold, None, chrome, seg=20), dict(name=f'rim{ax}', far=.3))], at, R, W)
k.suspension('F', (.40, .40, .90), spring=((.50, .68, .90), .5)); k.suspension('R', (.42, .43, -.80), r=.024)

# ---- the moon on the tail: a slim crescent lying on its back, open enough to see who drives
def crescent(R, thick, open_deg, depth, n=21, m=10):
    """a plump moon: a round section that runs along the crescent, fat in the middle, to nothing at the horns"""
    P = crescent_outline(R, thick, open_deg, n); O, I = np.array(P[:n]), np.array([P[0]] + P[n:][::-1] + [P[n - 1]]); vs = []
    for o, i in zip(O, I):
        c, u = (o + i) / 2, (o - i) / 2; h = np.linalg.norm(u) / (thick / 2)
        for q in np.linspace(0, 2 * math.pi, m, endpoint=False): vs.append((*(c + u * math.cos(q)), depth / 2 * h ** .7 * math.sin(q)))
    o = ob(vs, [(a * m + b, a * m + (b + 1) % m, a * m + m + (b + 1) % m, a * m + m + b) for a in range(n - 1) for b in range(m)], moon); clean(o); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); return o
mn = crescent(.63, .30, 96, .20); MM = (0, 1.26, -1.13), (-12, 0, -17)                          # tilted, as it hangs in the sky
for v in mn.data.vertices: v.co.z -= .11 * (v.co.x / .63) ** 2; v.co.x *= 1.05
k.bone('moon', (0, .74, -1.02)); k.info['live'] = {'moon': ['sway', 3.0, .10, .003, .004], 'star': ['sway', 1.4, .06, -.012, -.022]}
tip = max((v.co.copy() for v in mn.data.vertices), key=lambda q: q.y - q.x * .3); move(mn, *MM); k.add(mn, 'moon', bone='moon', far=.45, angle=80, density=.9)
tip = Euler([rad(a) for a in MM[1]]).to_matrix() @ tip + V(MM[0]); tip = (tip.x + .045, tip.y - .035, tip.z); k.bone('star', (tip[0], tip[1] - .74, tip[2] + 1.02), parent='moon')   # a star hangs from the upper horn
st = plate(smooth_outline(star_outline(.105, .052), .014, 2), .045, chrome, .014, 1, crown=.02); k.add([move(st, (0, -.20, 0)), tube([(0, .02, 0), (0, -.11, 0)], .008, chrome, n=4)], 'star', at=tip, bone='star', far=.5)
k.add([tube([(.20, .70, -.92), (.24, .86, -1.10)], .034, chrome, n=6)], 'moonFoot', mirror=True, far=.6)

# ---- comet tail pipes: a fat glowing head, three fins that run out into the tail
pts = [(.27, .52, -.62), (.275, .46, -.95), (.28, .45, -1.24), (.285, .47, -1.45)]
pp, m, d = exhaust(pts, [.075, .10, .13, .125], chrome, gold, flare=1.36, n=12, seg=5, tip_len=.15, band=M('plastic', PINK, rough=.3), bore=.2)
fins = []
for a in (90, 210, 330):
    f = plate([(0, 0), (.30, .055), (.36, .05), (.36, 0)], .022, gold, .006, 1); move(f, rot=(0, 90, 0)); move(f, (0, .118, -1.06)); move(f, rot=(0, 0, a - 90)); move(f, (.28, .455, 0)); fins.append(f)
k.add([pp] + fins, 'pipe', mirror=True, far=.35)
k.empty('exhaust.L', m, r=.15); k.empty('exhaust.R', (-m[0], m[1], m[2]), r=.15)

# ---- lamps: big eyes with a bold brow, rocket tail lamps
k.add([lamp(.135, 'head', chrome, seg=18, lens=True), brow(.135, pink, (2, 178), .12, 14)], 'headlamp', at=(.78, .60, 1.345), rot=(-8, 0, 0), mirror=True, far=.3, density=.8)
k.add(lamp(.125, 'tail', chrome, seg=18, dome=.55, segments=chrome), 'taillamp', at=(.78, .68, -1.345), rot=(6, 180, 0), mirror=True, far=.4)

# ---- the grin: a chrome half-moon grille
sm = [(.27 * math.cos(a), .055 + .20 * math.sin(a) * (1.0 if math.sin(a) < 0 else .16)) for a in np.linspace(0, 2 * math.pi, 18, endpoint=False)]
g = grille(sm, chrome, chrome, depth=.01, n=7, r=.012, frame_r=.024); k.add(wrap(g, shell, (0, .05, -1), at=(0, .47, 1.3)), 'grin', far=.35)

# bumpers, plate, mirrors, windscreen, spear, sills
k.add([tube([(-.56, .27, 1.26), (-.36, .25, 1.44), (0, .245, 1.49), (.36, .25, 1.44), (.56, .27, 1.26)], .045, chrome, n=7, seg=11)], 'bumperF', far=.4)
k.add([tube([(-.52, .285, -1.22), (-.30, .275, -1.40), (0, .27, -1.44), (.30, .275, -1.40), (.52, .285, -1.22)], .040, chrome, n=7, seg=9)], 'bumperR', far=.4)
fpl, face = number_plate(.27, .115); k.add(fpl, 'plateF', at=(0, .335, -1.475), rot=(0, 0, 0), far=0); k.add(face, 'plate', at=(0, .335, -1.475), far=0, density=1.2)
k.add(mirror((.10, .11), .058), 'mirror', at=(.42, .81, .42), mirror=True, far=0)
ws = [(x, .86 + .02 * math.cos(x * 3), .45 - .5 * x * x) for x in np.linspace(-.40, .40, 9)]
top = [(x * .86, y + .19 * (1 - (x / .44) ** 4 * .75), z - .10) for x, y, z in ws]
k.add(ob(ws + top, [(i, i + 1, i + 10, i + 9) for i in range(8)], M('glass', '#ffd6ea')), 'screen', far=0)
k.add([tube([ws[0]] + top + [ws[-1]], .013, chrome, n=5), tube(ws, .017, chrome, n=5)], 'screenFrame', far=.3)
spear = lambda z: .60 - .06 * (z + .1) ** 2
k.add(tube(project(shell, [(1.5, spear(z), z) for z in np.linspace(-.30, .46, 6)], (-1, 0, 0), .002), .014, chrome, n=5), 'spear', mirror=True, far=.4)
k.add(loft([(-.40, .335, .11, .055, .05, 3, 3), (.06, .335, .13, .06, .05, 3, 3), (.50, .335, .11, .055, .05, 3, 3)], pearl, n=12, rows=4, cap=(.04, .04), cap_rings=2), 'sill', at=(.60, 0, 0), mirror=True, far=.4, density=.7)

# ---- seat, steering wheel, driver's place
k.add(bucket_seat(.62, .48, .46, -13, M('leather', CREAM), M('leather', PINK, tex=False), gold, M('plastic', '#c22f66', rough=.35), bolster=.085), 'seat', at=(0, .60, -.46), far=.25, density=.75)
k.steer(steering_wheel(.19, M('leather', '#f7e3cf', tex=False), chrome, gold, seg=20), (0, .98, .16), .19, 38)
k.seat((0, .62, -.38), -.23, (.15, .52, .42), .50)

# ---- stickers: roundels on the flanks and the bonnet, a star on the moon
disc = [(x, y) for x, y in superring(.115, .115, .115, 2, 2, 20)]
for s in (1, -1): k.add(sticker(shell, (s * .5, .55, .08), (-s, 0, 0), (0, 1, 0), disc, M('enamel', PEARL), rings=1), f'number{"LR"[s < 0]}', far=0, density=1.5)
k.add(sticker(shell, (0, .8, .92), (0, -1, 0), (0, 0, 1), [(x * 1.25, y * 1.25) for x, y in disc], M('enamel', PEARL)), 'badge', far=.6, density=1.4)


def moonstar(p, m, x, y, r, back, fg):
    """the emblem: a crescent holding a star"""
    p.fill(m, back, 1, np.hypot(x, y) - r * .88); p.fill(m, '#ffffff', 1, np.abs(np.hypot(x, y) - r * .78) - r * .025)
    a = np.hypot(x + r * .08, y) - r * .58; b = np.hypot(x - r * .20, y - r * .08) - r * .50
    p.fill(m, fg, 1, np.maximum(a, -b)); p.fill(m, '#ffffff', 1, dist_poly(np.c_[x, y], [(px * r + r * .26, py * r + r * .10) for px, py in star_outline(.27, .13, 5, 80)]))


def paint(p):
    b = p.on('body'); ff, fr = p.on('fenderF'), p.on('fenderR'); pn = p.kind('paint')
    p.fill(b & pn, PEARL, 1, p.y - spear(p.z))                                            # pearl below the spear
    for m, z0, z1 in ((b & (p.y > .6), .40, 2), (b & (p.y > .6), -3, -.7)):                # twin stripes over bonnet and boot
        p.stripe(m & pn & (p.z > z0) & (p.z < z1), np.abs(p.x) - .165, .034, PEARL); p.stripe(m & pn & (p.z > z0) & (p.z < z1), np.abs(p.x) - .200, .010, PEARL)
    bon = [(x, z + .90) for x, z in superring(.37, .36, .40, 3, 3, 36)]
    p.line(b & pn & (p.y > .60), p.outline(b, 'xz', bon)); p.line(b & pn & (p.y > .60), p.outline(b, 'xz', [(x, z - 1.00) for x, z in superring(.34, .20, .28, 3, 3, 36)]))
    for z0 in (-.34, .24): p.line(b & pn & (p.y > .34) & (np.abs(p.x) > .3), p.z - z0 - .06 * (p.y - .5))
    p.stripe(ff & pn, p.y - .66, .020, PEARL); p.stripe(fr & pn, p.y - .69, .020, PEARL)
    # the moon: craters, a warmer rim, a paler belly
    m = p.on('moon'); mc, ms = math.cos(rad(17)), math.sin(rad(17)); mx, my = p.x * mc - (p.y - 1.26) * ms, p.x * ms + (p.y - 1.26) * mc
    p.fill(m, '#fff1c8', .8 * np.clip(1 - np.abs(np.hypot(mx, my) - .50) / .10, 0, 1))
    for x, y, r in ((.20, -.44, .062), (.36, -.36, .036), (.30, -.50, .024), (-.12, -.53, .034), (-.36, -.30, .058), (-.25, -.42, .026), (.50, -.12, .032)):
        d = np.hypot(mx - x, my - y) - r; p.fill(m, '#eec27e', .75, d); p.h += m * (-.012 * np.clip(-d / r, 0, 1) ** .5 * (d < 0) + .005 * np.exp(-(d / .012) ** 2))
    s = p.on('seat') & p.kind('leather'); v = np.where(p.N[:, 1] > .7, p.z, p.y); p.quilt(s, p.x, v, .125, .010, '#e98fb0')
    for n in ('numberL', 'numberR', 'badge'):
        q = p.on(n); moonstar(p, q, p.uv[:, 0], p.uv[:, 1], .144 if n == 'badge' else .115, PINK, '#ffd977')
    p.number('plate', 'MOON-7', '#b32560')
    for a in 'FR': p.tyre(f'tyre{a}', ['DREAM DRIFT', 'MOONHOPPER'], PINK, 'moon', size=.36)


if __name__ == '__main__': k.build(paint)
