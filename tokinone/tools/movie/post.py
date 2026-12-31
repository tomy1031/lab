"""オープニング映像の 仕上げ：光の にじみ・つなぎ・文字・題字・音を 合わせて mp4 に する。
   python post.py <コマの フォルダ> <opening.mp3> <書体の フォルダ> <logo.png> <出力.mp4>"""
import sys, glob, subprocess, math, numpy as np, cv2; from PIL import Image, ImageDraw, ImageFont, ImageFilter
FR, MP3, FO, LOGO, OUT = sys.argv[1:6]; FPS = 24; W, H = 1280, 536; B = .625; r = np.random.default_rng(3)
ORDER = 'a1 a2 a3 b1 b2 b3 b4 c1 c2 c3 c4 c5 c6 c7 c8 c9 c10 c11 c12 d1 d2 d3 d4 d5 e1 e2 e3 e4 e5 f1 f2 f3 f4 g1 h1 i1 j1 z1'.split(); BT = dict(zip(ORDER, [(0, 8), (8, 12), (12, 16), (16, 20), (20, 24), (24, 28), (28, 32), (32, 36), (36, 40), (40, 44), (44, 46), (46, 48), (48, 50), (50, 52), (52, 56), (56, 58), (58, 60), (60, 62), (62, 64), (64, 68), (68, 72), (72, 74), (74, 76), (76, 80), (80, 84), (84, 85), (85, 86), (86, 87), (87, 88), (88, 90), (90, 92), (92, 94), (94, 96), (96, 100), (100, 104), (104, 108), (108, 112), (112, 126)]))
def ss(a, b, x): t = min(1, max(0, (x-a)/(b-a))); return t*t*(3-2*t)
F_ = lambda s: ImageFont.truetype(f'{FO}/KaiseiDecol-Bold.ttf', s)
def label(t, size, sp=4, sub=None, align='c'):      # 文字：白・やわらかい 影
    f = F_(size); w = int(sum(f.getlength(c)+sp for c in t)); h = int(size*1.5)+(size if sub else 0); im = Image.new('L', (w+120, h+80), 0); d = ImageDraw.Draw(im); x = 60
    for c in t: d.text((x, 40), c, font=f, fill=255); x += f.getlength(c)+sp
    if sub: g = F_(int(size*.42)); x = 60+ (0 if align == 'l' else (w-sum(g.getlength(c)+3 for c in sub))/2)
    if sub:
        for c in sub: d.text((x, 40+size*1.45), c, font=g, fill=255); x += g.getlength(c)+3
    a = np.asarray(im).astype(np.float32)/255; sh = np.clip(cv2.GaussianBlur(a, (0, 0), 3)*2.0+cv2.GaussianBlur(a, (0, 0), 14)*2.2, 0, .88); return a, sh
def blit(img, L, x, y, al, dx=0):
    a, sh = L; h, w = a.shape; x, y = int(round(x+dx)), int(round(y)); x0, y0, x1, y1 = max(0, x), max(0, y), min(W, x+w), min(H, y+h)
    if x1 <= x0 or y1 <= y0 or al <= 0: return
    s = (slice(y0, y1), slice(x0, x1)); q = (slice(y0-y, y1-y), slice(x0-x, x1-x)); c = img[s]; c *= (1-sh[q]*al*.9)[..., None]; c += (np.array([1., .975, .90], np.float32)-c)*(a[q]*al)[..., None]
TX = [(1.3, 4.7, '夕方、丘の鐘が鳴る。'), (7.6, 9.85, '「鐘が鳴ったら、帰っておいで」'), (10.5, 12.45, '十八の誕生日。影が、来た。'), (15.2, 17.45, '止まった町で、ただひとり。'), (20.5, 22.45, '六十年まえの、火の村へ。'), (22.9, 24.95, '泣いている女の子に、出会う。'), (42.75, 44.95, '「あしたなんて、来なければいい」'), (50.4, 52.45, 'それでも、鐘を鳴らす。'), (65.3, 67.45, '帰り道を、いっしょに。')]; TX = [(a, b, label(t, 38, 5)) for a, b, t in TX]
ER = [(55.0, 'はじまりの時代', '王国ができる前'), (56.25, '六十年まえ', '王国暦 800年'), (57.5, '今', '王国暦 860年'), (58.75, '鐘の鳴らない未来', '王国暦 801年のまま')]; ER = [(a, label(t, 58, 6, s, 'l')) for a, t, s in ER]
lg = np.asarray(Image.open(LOGO).convert('RGBA')).astype(np.float32)/255; TAG = label('Meta Quest ・ PC ・ スマートフォン', 21, 3)
Y, X = np.mgrid[0:H, 0:W].astype(np.float32); VG = 1-.34*np.clip(np.hypot((X-W/2)/(W*.62), (Y-H/2)/(H*.80))-.62, 0, 1)**1.4
R_ = np.hypot(X-W/2, (Y-H/2)*1.05)+1e-3; TH = np.arctan2(Y-H/2, X-W/2); nz = cv2.resize(r.random((64, 180)).astype(np.float32), (1440, 512), interpolation=cv2.INTER_CUBIC); nz = np.concatenate([nz, nz[:, :4]], 1)
def ringimg(n=900):
    im = Image.new('L', (n, n), 0); d = ImageDraw.Draw(im); c = n/2; [d.ellipse([c-q, c-q, c+q, c+q], outline=255, width=w) for q, w in ((430, 7), (340, 3))]; f = F_(58)
    for i, t in enumerate(['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']): g = Image.new('L', (240, 90), 0); e = ImageDraw.Draw(g); e.text((120, 45), t, font=f, fill=255, anchor='mm'); g = g.rotate(-i*30, expand=True, resample=Image.BICUBIC); a = math.radians(i*30-90); im.paste(255, (int(c+math.cos(a)*385-g.width/2), int(c+math.sin(a)*385-g.height/2)), g)
    return np.asarray(im).astype(np.float32)/255
RI = ringimg()
def warp(k, last):      # 時の 門を くぐる：青い 光の すじと 時計の 輪
    t = k*2.5; v = np.log(R_/40); u = ((TH/(2*np.pi)+.5+t*.03+v*.03) % 1)*1440; w = ((v*120-t*520) % 512); s = cv2.remap(nz, u.astype(np.float32), w.astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP); s2 = cv2.remap(nz, ((u*3) % 1440).astype(np.float32), ((w*1.7) % 512).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP); a = np.clip((s-.52)*3.2, 0, 1)**1.5+np.clip((s2-.66)*4, 0, 1)**2*.8; a *= np.clip(R_/220, .15, 1.2); c = a[..., None]*np.array([.45, .78, 1.], np.float32)+np.array([.03, .07, .22], np.float32); core = np.exp(-(R_/(60+900*max(0, k-.55)**2))**1.2); c += core[..., None]*np.array([.9, .97, 1.])
    for i in range(3):
        z = ((t*.75+i/3) % 1); sc = .10*math.exp(z*4.2); M = cv2.getRotationMatrix2D((450, 450), (t*50+i*40)*(1 if i % 2 else -1), sc); M[0, 2] += W/2-450; M[1, 2] += H/2-450; q = cv2.warpAffine(RI, M, (W, H), flags=cv2.INTER_LINEAR); c += (q*min(1, z*4)*(1-ss(.7, 1, z))*.75)[..., None]*np.array([1., .90, .62])
    if last is not None: q = ss(0, .22, k); s = 1+k*3.2; M = cv2.getRotationMatrix2D((W/2+30, H/2-20), 0, s); c = cv2.warpAffine(last, M, (W, H), borderMode=cv2.BORDER_REFLECT)*(1-q)+c*q
    return c
def load(id, i): f = f'{FR}/{id}_{i:04d}.jpg'; a = cv2.imread(f); return None if a is None else a[..., ::-1].astype(np.float32)/255
def look(c, dark=0): b = np.clip(c-.70, 0, 1)*np.array([1., .92, .80]); s = cv2.resize(b.astype(np.float32), (W//4, H//4), interpolation=cv2.INTER_AREA); g = cv2.GaussianBlur(s, (0, 0), 5)*.55+cv2.GaussianBlur(s, (0, 0), 16)*.75; return c+cv2.resize(g, (W, H))*(1-c*.65)
P = subprocess.Popen(['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '1280x720', '-r', str(FPS), '-i', '-', '-i', MP3, '-c:v', 'libx264', '-preset', 'slow', '-crf', '27', '-tune', 'animation', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-shortest', '-movflags', '+faststart', OUT], stdin=subprocess.PIPE); N = int(126*B*FPS); prev = None; keep = None
for n in range(N):
    t = n/FPS; id = next(k for k in ORDER if BT[k][0]*B <= t+1e-6 < BT[k][1]*B+1e-6); t0, t1 = BT[id][0]*B, BT[id][1]*B; i = int(round((t-t0)*FPS)); k = (t-t0)/(t1-t0)
    if id == 'b4': c = warp(k, keep)
    else:
        c = load(id, i)
        if c is None: c = prev if prev is not None else np.zeros((H, W, 3), np.float32)
        prev = c; keep = c if id == 'b3' else keep; c = look(c)
    c = np.clip(c, 0, 4)*VG[..., None]
    # つなぎ：白・黒
    wh = 0.; bk = 0.; bk = max(bk, 1-ss(0, 1.1, t)); wh = max(wh, ss(19.2, 20.0, t) if t < 20 else 1-ss(20, 20.7, t)); bk = max(bk, 1-ss(40, 40.25, t) if t >= 40 else 0); wh = max(wh, ss(49.55, 50, t) if t < 50 else 1-ss(50, 50.5, t)); wh = max(wh, (1-ss(60, 60.35, t))*.85 if t >= 60 else 0); wh = max(wh, ss(69.2, 70, t) if t < 70 else 1-ss(70, 71.0, t))
    for q in (52.5, 53.125, 53.75, 54.375, 55, 56.25, 57.5, 58.75): wh = max(wh, (1-ss(q, q+.16, t))*.55 if q <= t < q+.2 else 0)
    bk = max(bk, ss(77.6, 78.6, t)); c = np.clip(c, 0, 1); c = c+(1-c)*wh; c = c*(1-bk)
    for a, b, L in TX:
        if a <= t <= b: al = ss(a, a+.45, t)*(1-ss(b-.3, b, t)); blit(c, L, W/2-L[0].shape[1]/2, H-150, al, (1-ss(a, a+.8, t))*10)
    for a, L in ER:
        if a <= t < a+1.25: blit(c, L, 44, H-196, ss(a, a+.15, t), (1-ss(a, a+.5, t))*-26)
    if t >= 70:      # 題字
        al = ss(70.15, 71.0, t); s = .50*(1+.10*(1-ss(70.15, 71.6, t))**2)*(1+.006*(t-70)); h_, w_ = int(lg.shape[0]*s), int(lg.shape[1]*s); q = cv2.resize(lg, (w_, h_), interpolation=cv2.INTER_AREA); x0, y0 = int(W*.345-w_/2), int(H*.475-h_/2); sx0, sy0 = max(0, -x0), max(0, -y0); q = q[sy0:sy0+min(H-max(0, y0), h_-sy0), sx0:sx0+min(W-max(0, x0), w_-sx0)]; yy, xx = max(0, y0), max(0, x0); R2 = c[yy:yy+q.shape[0], xx:xx+q.shape[1]]; a = q[..., 3:]*al; gl = np.exp(-(((np.arange(q.shape[1])[None]+np.arange(q.shape[0])[:, None]*.5)-(t-71.4)*1100)/46.)**2)*.7 if 71.2 < t < 73 else 0; col = np.clip(q[..., :3]+(gl[..., None] if np.ndim(gl) else 0), 0, 1); R2 += (col-R2)*a; blit(c, TAG, W*.345-TAG[0].shape[1]/2, H-92, ss(72.2, 73.0, t))
    f = np.zeros((720, 1280, 3), np.uint8); f[92:92+H] = (np.clip(c+r.normal(0, .006, (H, W, 1)), 0, 1)*255).astype(np.uint8); P.stdin.write(f.tobytes())
P.stdin.close(); P.wait(); print('ok', N)
