"""tools/blender/courses/angkor/ruins.py — the smaller monuments round the lap → ruins.glb. Front = +z.
suorprat: one of the twelve laterite towers on the royal square · prasat: Thommanon / Chau Say Tevoda (tower with its hall) ·
baksei: Baksei Chamkrong · takeo: the unfinished pyramid · baphuon: a long stepped hill of grey stone · landing: the platform of Srah Srang"""
from khmer import *


def suorprat():
    m = M(); m.box((0, -.3, 0), (7.4, 1.2, 7.4), LATERITE, .46); m.box((0, .9, 0), (5.6, 5.4, 5.6), LATERITE, .52)
    for y, w, h in ((6.3, 6.1, .45), (6.75, 4.7, 2.0), (8.75, 5.1, .35), (9.1, 3.7, 1.5), (10.6, 4.1, .3), (10.9, 2.6, .8)): m.box((0, y, 0), (w, h, w), LATERITE, .5, taper=.03)
    for k in range(4):
        a = k * pi / 2; c, s = math.sin(a), math.cos(a); opening(m, c * 2.8, 1.0 if k == 0 else 2.0, s * 2.8, 1.35, 3.0 if k == 0 else 1.9, a, 0 if k == 0 else 3, .24, .62, door=k == 0); opening(m, c * 2.35, 7.1, s * 2.35, .8, 1.2, a, 0, .15, .6)
        if k == 0: pediment(m, 0, 4.4, 2.9, 1.5, 2.2, 0, .6)
    return m


def prasat(lod=1):
    """a tower like a bud over a small body with false doors, a hall in front"""
    m = M(); terrace(m, 4.2, 4.2, 0, 1.3, .7, 0, -4.0); terrace(m, 2.9, 5.6, 0, 1.2, .6, 0, 5.0); w = 2.2; y = 1.3
    m.loft([(redent(w * f, 1.10) + np.array([0, -4], f32), y + v) for f, v in ((1.1, 0), (1.1, .4), (1, .6), (1, 3.4), (1.12, 3.7), (1.12, 4.1))], CARVED, .52); tower(m, 0, y + 4.1, -4, w * 1.0, 6.2, 5, 1.06, 2.2, seed=12, lod=2, tone=.53)
    for k in range(4): a = k * pi / 2; porch(m, math.sin(a) * w, y, -4 + math.cos(a) * w, a, 1.15, 2.9, 1.2, .2, 1, steps=1, cols=False)
    m.box((0, 1.2, 4.6), (3.2, 2.9, 8.2), CARVED, .5); roof(m, [(0, 8.9), (0, -1)], 1.85, 4.1, 1.7); pediment(m, 0, 4.0, 8.9, 1.9, 3.0, 0); porch(m, 0, 1.2, 8.6, 0, 1.3, 2.6, 1.8, .2, 1, steps=1); stairs(m, 0, 10.4, 0, 1.2, 1.7, 1.6, 0, 5)
    for q in (-1, 1): [opening(m, q * 1.6, 2.1, z, 1.0, 1.3, q * pi / 2, 3, .15) for z in (2.4, 5.0, 7.2)]
    return m


def baksei():
    m = M(); y = 0; w = 7.2
    for h, d in ((1.7, 1.15), (1.5, 1.05), (1.3, .95), (1.1, .9)):
        m.sweep([(.25, y), (.25, y + .25), (0, y + .4), (0, y + h - .3), (.2, y + h - .2), (.2, y + h), (-d, y + h)], rect(w, w), LATERITE, .54, closed=True); y += h; w -= d
    m.box((0, y - .2, 0), (2 * w, .25, 2 * w), LATERITE, .5)
    for k in range(4): a = k * pi / 2; stairs(m, math.sin(a) * w, math.cos(a) * w, 0, y, 1.6, 4.4, a, 12, .4)
    w = 1.7; m.loft([(redent(w * 1.1, 1.05, False), y), (redent(w, 1.05, False), y + .5), (redent(w, 1.05, False), y + 2.3), (redent(w * 1.12, 1.05, False), y + 2.7)], LATERITE, .60); tower(m, 0, y + 2.7, 0, 1.6, 3.4, 4, 1.03, 1.8, seed=3, broken=.75, knob=False, tone=.56); opening(m, 0, y + .4, 1.8, .8, 1.6, 0, 0, .18, .6, door=True); return m


def takeo():
    m = M(); y = 0
    for i, (a, b, h, kind) in enumerate(((20, 18, 2.2, LATERITE), (17.2, 15.2, 2.6, LATERITE), (13.6, 12.2, 2.3, BLOCK), (11.4, 10.2, 2.1, BLOCK), (9.4, 8.4, 1.9, BLOCK))):
        m.sweep([(.5, y), (.5, y + .3), (.15, y + .5), (.15, y + h * .4), (.35, y + h * .5), (.15, y + h * .6), (.15, y + h - .45), (.45, y + h - .3), (.45, y + h), (-3.4, y + h)], rect(a, b), kind, .5, closed=True); y += h
    m.box((0, y - .25, 0), (18.8, .3, 16.8), BLOCK, .5)
    for k in range(4): a = k * pi / 2; d = 9.4 if k % 2 else 8.4; stairs(m, math.sin(a) * d, math.cos(a) * d, 4.8, y - 4.8, 3.0, 5.2, a, 12, .7); stairs(m, math.sin(a) * (d + 8), math.cos(a) * (d + 8), 0, 4.8, 3.4, 3.2, a, 6, .7)
    for x, z, w, h, b, s in ((-6.6, -5.6, 1.75, 6.5, .62, 1), (6.6, -5.6, 1.75, 6.2, .70, 2), (-6.6, 5.6, 1.75, 6.4, .66, 3), (6.6, 5.6, 1.75, 6.6, .55, 4), (0, 0, 2.4, 8.6, .68, 5)):     # like broken teeth
        by = y + (1.4 if x == 0 else 0); m.box((x, y, z), (w * 2.5, by - y + .01, w * 2.5), BLOCK, .5); m.loft([(redent(w * f, 1.14, False) + np.array([x, z], f32), by + v) for f, v in ((1.05, 0), (1.05, 1.9 if x else 2.6), (1.16, 2.1 if x else 2.9), (1.16, 2.4 if x else 3.2))], BLOCK, .52)
        tower(m, x, by + (2.4 if x else 3.2), z, w, h, 5, 1.1, 1.8, seed=s, broken=b, knob=False, tone=.5)
        for k in range(4): a = k * pi / 2; opening(m, x + math.sin(a) * w * 1.2, by, z + math.cos(a) * w * 1.2, .8, 1.5, a, 0, .2, door=True)
    for i in range(4):                            # low halls round the second terrace, most of them without a roof
        for x, z, ry in along(rect(16, 14)[i], rect(16, 14)[(i + 1) % 4], 3.0, 2): m.bar((x - math.sin(ry), 4.8, z - math.cos(ry)), (1.6, 1.9 if (x * 7 + z) % 3 > 1 else 1.3, .8), BLOCK, .5, ry, top=True)
    return m


def baphuon():
    m = M(); y = 0
    for a, b, h in ((24, 20, 3.2), (19, 15.5, 3.0), (14.5, 11.5, 2.8)):
        terrace(m, a, b, y, h, .7, n=2); m.sweep([(-.8, y + h), (-.8, y + h + 1.7), (-.6, y + h + 1.8), (-1.4, y + h + 2.6), (-2.2, y + h + 1.8), (-2.2, y + h)], rect(a, b), CARVED, .5, closed=True); y += h
        for k in range(4): an = k * pi / 2; d = a if k % 2 else b; m.box((math.sin(an) * (d - 1.6), y, math.cos(an) * (d - 1.6)), (4, 3.0, 4), CARVED, .5); pediment(m, math.sin(an) * (d + .4), y + 2.9, math.cos(an) * (d + .4), 1.8, 2.4, an); stairs(m, math.sin(an) * d, math.cos(an) * d, y - h, h, 3, 2.6, an, 7)
    m.loft([(redent(4.4, 1.05, False), y), (redent(4.2, 1.05, False), y + 2.0), (redent(3.4, 1.05, False), y + 2.3), (redent(3.1, 1.05, False), y + 3.6)], BLOCK, .5); return m


def kravan():
    """Prasat Kravan: five brick towers in one row on one low platform, only the middle one still high"""
    m = M(); terrace(m, 13.4, 3.6, 0, 1.0, .5, 0, 0); stairs(m, 0, 4.0, 0, 1.0, 2.0, 1.4, 0, 4)
    for x, w, n, broken in ((0, 2.25, 5, .92), (-5.3, 1.85, 5, .34), (5.3, 1.85, 5, .42), (-10.2, 1.75, 5, .22), (10.2, 1.75, 5, .30)):
        o = np.array([x, 0], f32); h = 3.9 if x == 0 else 3.3; m.loft([(redent(w * f, 1.08, False) + o, 1.0 + v) for f, v in ((1.12, 0), (1.12, .35), (1, .55), (1, h - .5), (1.12, h - .3), (1.14, h))], LATERITE, .56)
        tower(m, x, 1.0 + h, 0, w * 1.0, 7.2 if x == 0 else 6.0, n, 1.04, 1.7, seed=int(20 + x), broken=broken, knob=False, tone=.55, few=True)
        opening(m, x, 1.25, w * 1.10, 1.0, 2.1, 0, 0, .3, .62, door=True); pediment(m, x, 3.5, w * 1.14, 1.05, 1.5, 0, .6)
        for q in (-1, 1): m.box((x + q * w * .74, 1.5, w * 1.05), (.5, 1.9, .16), LATERITE, .64)
    return m


def landing():
    """the platform of Srah Srang: two terraces going down to the water. z = 0 at the road side, the water at +z"""
    m = M(); m.box((0, -4, 5.0), (15, 4.5, 10), BLOCK, .56); m.sweep([(.0, -.6), (.3, -.4), (.3, -.1), (.12, 0), (.12, .3), (.32, .42), (.32, .56), (0, .56)], rect(7.5, 5, 0, 5), CARVED, .55, closed=True); m.box((0, -4, 11.2), (10, 4.05, 3.4), BLOCK, .54); m.box((0, -4, 13.4), (8.5, 3.4, 2.4), BLOCK, .52); stairs(m, 0, 14.4, -2.6, 2.2, 6, 3.0, 0, 6, .7); return m


if __name__ == '__main__':
    finish('ruins', {'suorprat': suorprat(), 'thommanon': prasat(), 'baksei': baksei(), 'takeo': takeo(), 'landing': landing(), 'kravan': kravan()}, dist=4, samples=48, wear=.05, boost=.65); finish('baphuon', {'half': baphuon()}, dist=4, samples=48, wear=.04, boost=.65, half=True)
