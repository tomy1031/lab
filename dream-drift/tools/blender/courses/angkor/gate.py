"""tools/blender/courses/angkor/gate.py — a gate of Angkor Thom (South Gate; the Victory Gate is the same building) → gate.glb
nodes: half, far_half (the gate, x >= 0), wall (10 m of the laterite city wall). The road runs along z, 10.4 m wide between the piers: wider
than the real 3.5 m, so the slit is drawn out upwards until it reads as the tall, narrow opening everybody knows.
Order from the ground as on the photographs: moulded foot · three-headed elephants at the corners whose trunks are pillars · tall corbelled
slit · row of praying figures under a cornice · the face right above the slit, side towers with a face to the side · tiers and a lotus knob."""
from khmer import *
from face import face
import sculpt as sc

A, TOP, H, CHIN = 5.25, 19.0, 36.6, 19.9        # half opening, top of the body, tip, chin of the great face


def slit(n=12):
    """the opening's edge, from the foot to the tip: straight, then stepping inwards"""
    y0, y1 = 11.0, 18.5; p = [(A, 0), (A, y0)]
    for i in range(1, n + 1): t = i / n; y = y0 + (y1 - y0) * t; x = (A * (1 - t) ** .95 * .92 + .42) if i < n else 0; p += [(x, p[-1][1]), (x, y)]
    return p


def elephant(tris, h=6.6):
    """one head with its trunk hanging to the ground like a pillar; y = 0 the ground, looks to +z"""
    b = sc.ball((0, h, 0), (.80, .95, .80)).u(sc.ball((0, h + .62, -.10), (.62, .55, .60)), .25).u(sc.ball((0, h - .55, .42), (.50, .60, .45)), .3)
    b = b.u(sc.tube([(0, h - .3, .62), (0, h - 1.3, 1.02), (0, h - 2.8, 1.12), (0, 2.2, 1.05), (0, 1.0, 1.08), (0, .75, 1.35)], [.42, .37, .33, .30, .27, .20]), .18).u(sc.ball((0, .62, 1.05), (.62, .62, .55)), .15)
    for q in (-1, 1):
        b = b.u(sc.ball((q * .88, h - .10, -.25), (.14, .85, .62)), .10).u(sc.tube([(q * .34, h - .85, .75), (q * .40, h - 1.35, 1.12), (q * .36, h - 1.45, 1.45)], [.13, .10, .05]), .04).u(sc.ball((q * .42, h + .18, .66), (.13, .10, .10)), .05)
    return sculpted(b.u(sc.box((0, h + .2, -.9), (.8, 1.3, .5), .2), .2), .09, tris, BLOCK, .55)


def figure(m, x, y, z, ry, s, lod):
    """a praying figure cut out of the wall: head with a pointed crown, shoulders, folded hands"""
    f = M(); f.lathe([(.42, 0), (.50, .25), (.36, .62), (.46, .95), (.40, 1.12), (.15, 1.2)], 8, CARVED, .54); f.lathe([(.17, 0), (.25, .18), (.24, .36), (.27, .42), (.17, .52), (.10, .78), (0, 1.0)], 8, CARVED, .54, (0, 1.12, 0)); f.leaf((0, .62, .34), .22, .5, 0, CARVED, .56, t=.5)
    m.put(f, (x, y, z), ry, s)


def build(lod):
    m = M(); fine = lod > 0; e = slit(14 if fine else 7)
    # the block with its slit, and in front of it on both sides the frame of the slit, one step narrower each time
    for z, x1, top, t in ((4.4, 11.0, TOP, .48), (5.3, 9.6, TOP - .5, .52), (6.0, 7.7, TOP - 1.2, .55)):
        for q in (-1, 1):
            f = e if z < 5 else [p for p in e if p[1] < top - .5]                                             # the tip of the slit runs out through the top of the two front frames
            o = [(q * x, y) for x, y in f] + ([(0, top + .6), (q * x1, top + .6)] if z < 5 else [(q * f[-1][0], top), (q * x1, top)]) + [(q * x1, 0)]
            m.plate(o if q > 0 else o[::-1], -z, z, BLOCK if z < 5 else CARVED, t)
    for q in (-1, 1):
        for s in (-1, 1):
            # moulded foot and shoulders, outside only: the road needs the full width
            P = [(q * A, s * 6.15), (q * 7.6, s * 6.15), (q * 7.6, s * 5.4), (q * 9.7, s * 5.4), (q * 9.7, s * 4.5), (q * 11.1, s * 4.5), (q * 11.1, 0)]; P = P if q * s > 0 else P[::-1]
            m.sweep([(o, v) for o, v in mould(1.7, .55, lod=lod)] + [(0, 1.7)], P, CARVED, .52)
            for yy, oo in ((TOP - 1.0, .55), (TOP - 3.4, .30), (9.6, .35)): m.sweep([(0, yy), (oo * .6, yy + .15), (oo, yy + .35), (oo, yy + .6), (oo * .5, yy + .75), (0, yy + .95)], P, CARVED, .54)
            # elephants at the corner: the middle one looks out diagonally
            el = elephant(520 if fine else 130)
            for dx, dz, a, k in ((8.65, 5.6, 0, 1.16), (10.45, 5.05, .80, 1.22), (11.1, 3.3, pi / 2, 1.16)):
                if fine or a == .80 or a == 0: m.put(el, (q * dx, 0, s * dz), a * q if s > 0 else pi - a * q, k)
            if fine:
                for i in range(4): figure(m, q * (8.0 + i * .95), TOP - 2.45, s * (5.25 if i < 2 else 4.5), 0 if s > 0 else pi, 1.05, lod)
                for i in range(4): figure(m, q * 11.05, TOP - 2.45, s * (.8 + i * 1.1), q * pi / 2, 1.05, lod)
                for i in range(2): figure(m, q * (6.0 + i * .95), 14.6 - i * .3, s * 5.95, 0 if s > 0 else pi, 1.15, lod)
                opening(m, q * 9.2, 11.2, s * 5.35, .9, 1.9, 0 if s > 0 else pi, 0, .22, door=True)
    m.box((0, TOP - .2, 0), (21.4, .7, 9.2), CARVED, .5)
    # great tower: the face looks out and in
    B = TOP + .4; w = 2.75; m.loft([(redent(w * 1.12, 1.05, False), B), (redent(w * 1.12, 1.05, False), B + .5), (redent(w, 1.05, False), B + .8), (redent(w * .96, 1.05, False), 26.2), (redent(w * 1.06, 1.05, False), 26.6), (redent(w * 1.06, 1.05, False), 27.0)], CARVED, .5)
    s = 2.1; eye = CHIN + 1.66 * s; f = face(s, 1700 if fine else 420)
    for a in (0, pi): m.put(f, (0, eye, 2.35 if a == 0 else -2.35), a)
    for q in (-1, 1):
        for a in (0, pi):
            sg = 1 if a == 0 else -1
            if fine: m.loft([(square(.42, .5) + np.array([q * 3.0, sg * 2.5], f32), B), (square(.40, .45) + np.array([q * 3.0, sg * 2.5], f32), 26.0)], CARVED, .54); m.leaf((q * 3.0, 26.0, sg * 2.7), 1.0, 1.5, a, CARVED, .54)
    tower(m, 0, 26.9, 0, 2.72, H - 26.9, 6, 1.06, 1.45, seed=7, lod=2 if fine else 0, tone=.52)
    # side towers, their tops broken
    f2 = face(1.85, 1100 if fine else 300)
    for q in (-1, 1):
        x = q * 6.9; W = 2.35; m.loft([(redent(W * 1.15, 1.06, False) + np.array([x, 0], f32), B), (redent(W * 1.15, 1.06, False) + np.array([x, 0], f32), B + .5), (redent(W, 1.06, False) + np.array([x, 0], f32), B + .8), (redent(W * .97, 1.06, False) + np.array([x, 0], f32), 25.2), (redent(W * 1.07, 1.06, False) + np.array([x, 0], f32), 29.2), (redent(W * 1.07, 1.06, False) + np.array([x, 0], f32), 26.0)], CARVED, .49)
        m.put(f2, (x + q * 1.95, CHIN + 1.66 * 1.85, 0), q * pi / 2); tower(m, x, 25.8, 0, 2.25, 7.4, 5, 1.04, 1.7, seed=3 + q, broken=.86, lod=lod, tone=.56, knob=False)
        if fine:
            for a in (0, pi):
                sg = 1 if a == 0 else -1; opening(m, x, B + 1.6, sg * 2.45, .8, 1.9, a, 0, .2, door=True); pediment(m, x, B + 3.9, sg * 2.6, 1.5, 2.6, a, .54); [figure(m, x + d, B + .8, sg * 2.6, a, 1.1, lod) for d in (-1.3, 1.3)]
    # what is left of the side halls: a low wing with a broken roof
    for q in (-1, 1):
        m.box((q * 13.4, 0, 0), (5.2, 8.6, 6.4), BLOCK, .47); m.sweep([(o, v) for o, v in mould(1.5, .5, lod=lod)] + [(0, 1.5)], [(q * 11, 3.2), (q * 16, 3.2), (q * 16, -3.2), (q * 11, -3.2)][::1 if q > 0 else -1], CARVED, .5)
        roof(m, [(q * 11.0, 0), (q * 14.6, 0)], 3.2, 8.6, 2.5, lod=lod); m.box((q * 15.4, 8.6, .8), (1.6, .8, 3.0), BLOCK, .46, .1)
        if fine: [opening(m, q * 13.6, 2.6, sg * 3.2, 1.1, 2.0, 0 if sg > 0 else pi, 3, .2) for sg in (-1, 1)]
    return m


def wall():
    """10 m of the city wall: laterite, 8 m high, a moulded coping, uneven"""
    m = M(); m.box((0, -2, 0), (10, 9.4, 2.6), LATERITE, .5); m.box((0, 7.4, 0), (10, .5, 3.2), LATERITE, .5); m.box((0, 7.9, 0), (10, .45, 2.5), LATERITE, .46)
    for i, (x, w, h) in enumerate([(-4.4, 1.1, .7), (-2.6, 1.0, .45), (-.6, 1.4, .8), (1.5, 1.1, .5), (3.6, 1.3, .75)]): m.box((x, 8.3, 0), (w, h, 1.3), LATERITE, .5, taper=.15)
    m.box((0, -2, 0), (10, 2.9, 3.6), LATERITE, .46); return m


if __name__ == '__main__':
    finish('gate', {'half': build(1), 'far_half': build(0)}, dist=5, samples=64, wear=.04, boost=.62, half=True)
    finish('wall', {'wall': wall()}, dist=4, samples=48, wear=.03, boost=.7)
