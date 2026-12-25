"""tools/blender/courses/angkor/bayon.py — the Bayon at about 1:2.2 → bayon.glb: half, far_half (the terraces and the shaft in the middle), and prasat.glb:
a, b, far_a, far_b (a tower with four faces, 1.9 m half width; the game sets 24 of them on the terraces, see landmarks.js, and one on the gate of Ta Prohm). A bunch of blunt cones close together, stepping up to one fat tower; round the
foot rows of bare square pillars whose roof has gone. Every face looks to one of the four winds."""
import random, sys
from khmer import *
from face import face

F1, F0 = None, None


def tower4(w, lod, faces=(0, 1, 2, 3), tiers=3, seed=1, foot=1.6, top=1.0):
    """a tower with faces: foot, the faces on its flat sides, tiers, lotus crown. w: half width; the face is about as wide as the tower"""
    global F1, F0
    if F1 is None: F1, F0 = face(1.0, 420), face(1.0, 110)
    r = random.Random(seed); m = M(); s = w * .86; hf = 3.55 * s; y1 = foot + hf
    m.loft([(redent(w * 1.12, 1.03, False), 0), (redent(w * 1.12, 1.03, False), foot * .6), (redent(w * 1.2, 1.03, False), foot * .8), (redent(w * 1.2, 1.03, False), foot), (redent(w * .92, 1.0, False), foot + .02), (redent(w * .90, 1.0, False), y1), (redent(w * 1.02, 1.03, False), y1 + .15), (redent(w * 1.02, 1.03, False), y1 + .4)], CARVED, .48)
    for k in faces: a = k * pi / 2; m.put(F1 if lod else F0, (math.sin(a) * w * .74, foot + 1.72 * s, math.cos(a) * w * .74), a, s, tone=r.uniform(-.05, .05))
    if lod:
        for k in range(4): a = k * pi / 2 + pi / 4; m.box((math.sin(a) * w * 1.16, foot, math.cos(a) * w * 1.16), (w * .34, hf * .96, w * .34), CARVED, .5, a)   # little pillars between the faces
    tower(m, 0, y1 + .4, 0, w * .98, w * 2.0 * top, tiers, 1.03, 1.5, seed=seed, lod=lod, tone=.5, knob=True, few=True); return m


def build(lod):
    m = M(); r = random.Random(4); A, B = 30.0, 35.0
    # outer gallery: a low terrace, two rows of pillars, a few lintels left, the wall with the reliefs
    terrace(m, A + 1.4, B + 1.4, 0, 1.3, .8, lod=lod)
    R = rect(A, B); step = 2.3 if lod else 4.6
    for i in range(4):
        for j, (x, z, ry) in enumerate(along(R[i], R[(i + 1) % 4], step, .5)):
            o = np.array([math.sin(ry), math.cos(ry)]); whole = r.random() < .86; h = 3.0 if whole else r.choice([1.2, 2.1]); post(m, x, 1.3, z, h, .62, .55)
            if lod: post(m, x - o[0] * 1.9, 1.3, z - o[1] * 1.9, 3.0, .56, .5)
            if whole and r.random() < .88: m.box((x + math.cos(ry) * step * .12, 4.3, z - math.sin(ry) * step * .12), (step * (1.25 if r.random() < .8 else .7), .55, .72), CARVED, .53, ry)
    m.sweep([(-4.2, 1.3), (-4.2, 5.0), (-4.0, 5.0), (-4.0, 5.4), (-4.9, 5.4), (-4.9, 1.3)], R, BLOCK, .42, closed=True)
    for an, d in ((0, B), (pi, B), (pi / 2, A), (-pi / 2, A)):
        c, s = math.sin(an), math.cos(an); m.box((c * (d - 1), 1.3, s * (d - 1)), (6.5 if c == 0 else 6, 4.2, 6 if c == 0 else 6.5), CARVED, .47); stairs(m, c * (d + 2.0), s * (d + 2.0), 0, 1.3, 4.0, 2.2, an, 4, lod=lod); opening(m, c * (d + 2.02), 1.4, s * (d + 2.02), 1.7, 3.1, an, 0, .3, door=True); pediment(m, c * (d + 2), 5.5, s * (d + 2), 2.6, 3.2, an, lod=lod)
    # second and third levels
    terrace(m, 20, 22, 1.0, 5.0, 1.2, n=2, lod=lod); m.sweep([(-1.2, 6), (-1.2, 8.8), (-1.0, 8.8), (-1.0, 9.2), (-3.2, 9.4), (-3.4, 6)], rect(20, 22), CARVED, .47, closed=True); terrace(m, 13, 14, 6.0, 4.4, 1.0, n=2, lod=lod)
    c = [(math.cos(i * pi / 8 + pi / 16), math.sin(i * pi / 8 + pi / 16)) for i in range(16)][::-1]; ring = lambda q: np.array([(a * q, b * q) for a, b in c], f32)
    m.loft([(ring(9.8), 10.2), (ring(9.6), 12.0), (ring(9.0), 12.3), (ring(8.6), 14.6), (ring(8.9), 14.9)], CARVED, .47)
    # the great tower: a fat round shaft with a crown of porches, faces near its top, a ragged tip
    m.loft([(redent(5.4, 1.08, lod > 0), 14.6), (redent(5.2, 1.08, lod > 0), 17.2), (redent(5.5, 1.08, lod > 0), 17.6), (redent(4.5, 1.05, lod > 0), 17.9), (redent(4.2, 1.05, lod > 0), 20.0), (redent(4.5, 1.05, lod > 0), 20.3), (redent(3.2, 1.05, lod > 0), 20.6)], CARVED, .5)
    if lod:
        for i in range(8): a = i * pi / 4; opening(m, math.sin(a) * 5.5 * (1 if i % 2 == 0 else .88), 14.9, math.cos(a) * 5.5 * (1 if i % 2 == 0 else .88), 1.0, 1.9, a, 0, .2, door=True)
    return m


if __name__ == '__main__':
    finish('bayon', {'half': build(1), 'far_half': build(0)}, dist=5, samples=48, wear=.04, boost=.62, half=True); finish('prasat', {'a': tower4(1.9, 1, seed=5), 'b': tower4(1.9, 1, tiers=4, seed=8, foot=2.2, top=1.15), 'far_a': tower4(1.9, 0, seed=5), 'far_b': tower4(1.9, 0, tiers=4, seed=8, foot=2.2, top=1.15)}, dist=3, samples=48, wear=.03, boost=.7)
