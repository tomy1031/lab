"""野の花と 葉を 描く。8×2 マス（1マス 256）。 python tools/paint/flowers.py assets"""
import sys, math, numpy as np; from PIL import Image, ImageDraw
OUT = sys.argv[1]; S = 1024; r = np.random.default_rng(11)
def rgb(h, k=1.): return tuple(int(min(255, int(h[i:i+2], 16)*k)) for i in (0, 2, 4))+(255,)
def curve(a, b, c, n=24): return [((1-t)**2*a[0]+2*t*(1-t)*b[0]+t*t*c[0], (1-t)**2*a[1]+2*t*(1-t)*b[1]+t*t*c[1]) for t in np.linspace(0, 1, n)]
def stem(d, a, b, c, w0, w1, col):
    p = curve(a, b, c); n = len(p)
    for i in range(n-1): w = w0+(w1-w0)*i/n; d.line([p[i], p[i+1]], fill=col, width=max(1, int(w))); d.ellipse([p[i+1][0]-w/2, p[i+1][1]-w/2, p[i+1][0]+w/2, p[i+1][1]+w/2], fill=col)
def leaf(d, a, ang, L, w, col, bend=.25):
    ax, ay = math.cos(ang), -math.sin(ang); nx, ny = -ay, ax; P, Q, M = [], [], []
    for t in np.linspace(0, 1, 22): k = math.sin(math.pi*min(1, t**.8))*w*(1-t*.25); x = a[0]+ax*L*t; y = a[1]+ay*L*t+bend*L*t*t; P.append((x+nx*k, y+ny*k)); Q.append((x-nx*k, y-ny*k)); M.append((x, y))
    d.polygon(P+Q[::-1], fill=rgb(col, .78)); d.polygon(P+M[::-1] if ny < 0 else Q+M[::-1], fill=rgb(col, 1.10)); d.line(M, fill=rgb(col, .62), width=3)
def blossom(d, c, R, n, col, core, tilt=.72, rot=0., wid=.36, notch=0):
    for k in (1, 0):
        for i in range(n):
            a = rot+i/n*2*math.pi; P = []
            for t in np.linspace(0, 2*math.pi, 18): q = math.cos(t)*.5+.55; w = math.sin(t)*wid*(.55+.6*q); x = (math.cos(a)*q-math.sin(a)*w)*R; y = (math.sin(a)*q+math.cos(a)*w)*R*tilt; P.append((c[0]+x, c[1]+y+(R*.10 if k else 0)))
            d.polygon(P, fill=rgb(col, (.74 if k else (1.06 if math.sin(a) < .2 else .93))))
    q = R*.27; d.ellipse([c[0]-q, c[1]-q*tilt+R*.03, c[0]+q, c[1]+q*tilt+R*.03], fill=rgb(core, .78)); d.ellipse([c[0]-q*.92, c[1]-q*tilt, c[0]+q*.8, c[1]+q*tilt*.7], fill=rgb(core, 1.08))
def patch(n, col, core, petals=8, R=(62, 92), h=(.42, .92), g='5f9a44', wid=.30, spread=.40, tilt=(.62, .92)):
    im = Image.new('RGBA', (S, S)); d = ImageDraw.Draw(im); base = (S*.5, S*.995); F = []
    for i in range(9): a = math.radians(90+r.uniform(-72, 72)); leaf(d, (base[0]+r.uniform(-120, 120), base[1]), a, S*r.uniform(.20, .38), S*r.uniform(.020, .034), g, .18)
    for i in range(n): x = S*(.5+spread*(i/(n-1)*2-1)*.92+r.uniform(-.04, .04)); y = S*(1-r.uniform(*h)); F.append((y, x))
    for y, x in sorted(F): c0 = (S*.5+(x-S*.5)*.35, base[1]); stem(d, c0, ((c0[0]+x)/2+r.uniform(-40, 40), (base[1]+y)/2), (x, y), 9, 5, rgb(g, .86)); r.random() < .7 and leaf(d, ((c0[0]*.5+x*.5), (base[1]*.55+y*.45)), math.radians(90+r.choice([-1, 1])*r.uniform(35, 60)), S*.11, S*.016, g)
    for y, x in sorted(F): blossom(d, (x, y), r.uniform(*R), petals, col[r.integers(len(col))], core, r.uniform(*tilt), r.uniform(0, 6), wid)
    return im
def spike(n, col, g='5f9a44'):      # ラベンダー・ルピナス
    im = Image.new('RGBA', (S, S)); d = ImageDraw.Draw(im)
    for i in range(8): leaf(d, (S*.5+r.uniform(-140, 140), S*.995), math.radians(90+r.uniform(-60, 60)), S*r.uniform(.2, .34), S*.018, g, .15)
    for i in range(n):
        x = S*(.5+.36*(i/(n-1)*2-1)+r.uniform(-.03, .03)); y = S*(1-r.uniform(.62, .95)); c0 = (S*.5+(x-S*.5)*.5, S*.995); m = ((c0[0]+x)/2, S*.6); stem(d, c0, m, (x, y), 9, 6, rgb(g, .86)); p = curve(c0, m, (x, y), 60)[26:]
        for j, q in enumerate(p[::2]):
            k = 1-j/len(p[::2])*.62
            for s in (-1, 1, 0): w = 21*k; X = q[0]+s*w*.95; Y = q[1]+r.uniform(-5, 5); c = col[r.integers(len(col))]; d.ellipse([X-w, Y-w*.8, X+w, Y+w*.9], fill=rgb(c, .80)); d.ellipse([X-w*.85, Y-w*.85, X+w*.7, Y+w*.4], fill=rgb(c, 1.10))
    return im
def bush(n, g, L=(.26, .46), w=.036, lo=-78):
    im = Image.new('RGBA', (S, S)); d = ImageDraw.Draw(im)
    for i in range(n): t = i/(n-1); a = math.radians(90+(lo+(-2*lo)*r.random())*(1-.35*t)); leaf(d, (S*.5+r.uniform(-90, 90), S*(.995-.10*t)), a, S*r.uniform(*L)*(1+.5*t), S*w*r.uniform(.8, 1.2), g if r.random() < .6 else '7fb556', .22)
    return im
def seed(n, g='b9b46a', top='dcc27a'):
    im = Image.new('RGBA', (S, S)); d = ImageDraw.Draw(im)
    for i in range(n):
        x = S*(.5+r.uniform(-.36, .36)); y = S*(1-r.uniform(.6, .95)); c0 = (S*.5+(x-S*.5)*.3, S*.995); m = ((c0[0]+x)/2, S*.55); stem(d, c0, m, (x, y), 8, 4, rgb('86a052')); p = curve(c0, m, (x, y), 40)[28:]
        for q in p:
            for s in (-1, 1): d.ellipse([q[0]+s*11-9, q[1]-15, q[0]+s*11+9, q[1]+13], fill=rgb(top, r.uniform(.8, 1.12)))
    return im
def clover():
    im = Image.new('RGBA', (S, S)); d = ImageDraw.Draw(im)
    for i in range(26):
        x, y = S*(.5+r.uniform(-.42, .42)), S*(1-r.uniform(.08, .34)); stem(d, (S*.5+(x-S*.5)*.7, S*.995), (x, S*.95), (x, y), 6, 4, rgb('5f9a44'))
        for a in (90, 210, 330): q = 34; X = x+math.cos(math.radians(a))*q*.8; Y = y-math.sin(math.radians(a))*q*.5; d.ellipse([X-q, Y-q*.7, X+q, Y+q*.7], fill=rgb('5d9a44', .82)); d.ellipse([X-q*.9, Y-q*.72, X+q*.75, Y+q*.4], fill=rgb('7fc25a'))
    for i in range(5): x, y = S*(.5+r.uniform(-.36, .36)), S*(1-r.uniform(.30, .46)); [d.ellipse([x+math.cos(a)*24-15, y+math.sin(a)*20-15, x+math.cos(a)*24+15, y+math.sin(a)*20+15], fill=rgb('fff4f8', r.uniform(.86, 1))) for a in np.linspace(0, 6.2, 9)]; d.ellipse([x-22, y-22, x+22, y+20], fill=rgb('ffffff'))
    return im
C = [seed(7), seed(5), bush(16, '6aa84a'), bush(12, '5d9a48', (.3, .5), .05), bush(20, '6fae4c', (.24, .42), .040), bush(14, '62a04a', (.30, .52), .060), clover(), seed(9),
     patch(9, ['ffffff', 'f6f3ff'], 'ffc93c', 10), patch(10, ['ffd84a', 'ffc62e'], 'e88a1e', 6, (54, 80), wid=.40), patch(8, ['ff9ec4', 'ff7fb0', 'ffc4da'], 'ffd24a', 7, (70, 100), wid=.44), spike(9, ['8f7ae8', 'a892f4', '7a66d6']), patch(8, ['ff6a4a', 'ff8456'], '4a2a30', 5, (72, 104), wid=.56), patch(12, ['8fc4ff', '6fa8f6'], 'fff3b0', 6, (44, 64), (.35, .85), wid=.42), spike(7, ['ffb0cc', 'ffd0e0', 'ff94ba']), patch(13, ['ffffff', 'ffe9a8', 'ffc0d8'], 'ffb93c', 8, (42, 62), (.3, .8))]
A = np.zeros((512, 2048, 4), np.float32)
for i, im in enumerate(C):
    a = np.asarray(im).astype(np.float32)/255; a[..., :3] *= a[..., 3:]; a = a.reshape(256, 4, 256, 4, 4).mean((1, 3)); q = a[..., :3]/np.maximum(a[..., 3:], 1e-3); al = a[..., 3]; f, m = a[..., :3].copy(), al.copy()      # 透明な 所にも 近くの 色を のばす
    for s in (2, 4, 8, 16, 32, 64): 
        k = np.asarray(Image.fromarray((np.clip(m, 0, 1)*255).astype(np.uint8)).resize((256//s, 256//s), Image.BOX).resize((256, 256), Image.BILINEAR)).astype(np.float32)/255; cc = np.stack([np.asarray(Image.fromarray(f[..., j]).resize((256//s, 256//s), Image.BOX).resize((256, 256), Image.BILINEAR)) for j in range(3)], -1); w = np.clip(1-m, 0, 1)[..., None]; f += cc*w; m = m+k*(1-np.clip(m, 0, 1))
    q = np.where(al[..., None] > .3, q, f/np.maximum(m, 1e-3)[..., None]); y, x = i//8*256, i % 8*256; A[y:y+256, x:x+256, :3] = np.clip(q, 0, 1); A[y:y+256, x:x+256, 3] = al
Image.fromarray((A*255).round().astype(np.uint8), 'RGBA').save(f'{OUT}/tree/plants.webp', quality=88, method=6, exact=True)
