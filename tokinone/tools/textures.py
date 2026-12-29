#!/usr/bin/env python3
"""地面・建物の 質感と 空を ゲーム用に 書き出す。 python3 textures.py <ph> <assets>"""
import sys, os, json, numpy as np
from PIL import Image
PH, OUT = sys.argv[1:3]; os.makedirs(f'{OUT}/tex', exist_ok=True); os.makedirs(f'{OUT}/sky', exist_ok=True)
# 名前: (Poly Haven の 名前, 大きさ, 凹凸も 使うか)
T = dict(grass=('leafy_grass', 1024, 0), dry=('withered_grass', 512, 0), leaf=('forest_leaves_03', 512, 0), path=('grass_path_2', 512, 0), rock=('rock_face_03', 1024, 0), mossrock=('aerial_rocks_02', 1024, 0), sand=('coast_sand_01', 512, 0), snow=('snow_02', 512, 0), ash=('burned_ground_01', 512, 0),
 stone=('medieval_blocks_02', 1024, 1), slate=('castle_wall_slates', 1024, 1), brick=('castle_brick_07', 512, 0), cobble=('cobblestone_floor_08', 1024, 1), plaster=('medieval_wall_01', 512, 1), timber=('medieval_wood', 512, 0), plank=('weathered_brown_planks', 512, 1), floor=('wood_floor_worn', 512, 0), tile=('clay_roof_tiles_02', 1024, 1), shingle=('roof_slates_02', 1024, 1), thatch=('thatch_roof_angled', 512, 1), marble=('marble_01', 1024, 0), bark=('bark_brown_02', 512, 0))
info = {}
for k, (s, n, nor) in T.items():
    a = Image.open(f'{PH}/textures/{s}/diff.jpg').convert('RGB').resize((n, n), Image.LANCZOS); v = np.asarray(a).astype(np.float64)/255; lin = np.where(v <= .04045, v/12.92, ((v+.055)/1.055)**2.4); info[k] = dict(avg=[round(float(x), 4) for x in lin.mean((0, 1))], n=nor, src=s)
    a.save(f'{OUT}/tex/{k}.webp', quality=80, method=6)
    if nor: Image.open(f'{PH}/textures/{s}/nor.jpg').convert('RGB').resize((n//2, n//2) if n > 512 else (512, 512), Image.LANCZOS).save(f'{OUT}/tex/{k}_n.webp', quality=82, method=6)
json.dump(info, open(f'{OUT}/tex/tex.json', 'w'))
def hdr(p):
    b = open(p, 'rb').read(); i = b.index(b'\n\n')+2; e = b.index(b'\n', i); d = b[i:e].split(); h, w = int(d[1]), int(d[3]); q = np.frombuffer(b, np.uint8, offset=e+1); o = 0; out = np.empty((h, w, 4), np.uint8)
    for y in range(h):
        assert q[o] == 2 and q[o+1] == 2; o += 4
        for c in range(4):
            x = 0
            while x < w:
                n = q[o]
                if n > 128: n = int(n)-128; out[y, x:x+n, c] = q[o+1]; o += 2
                else: n = int(n); out[y, x:x+n, c] = q[o+1:o+1+n]; o += 1+n
                x += n
    return out[..., :3].astype(np.float32)*np.ldexp(1., out[..., 3].astype(int)-136)[..., None].astype(np.float32)
SKY = dict(now='kloofendal_48d_partly_cloudy_puresky', war='belfast_sunset_puresky', dawn='qwantani_dawn_puresky', gray='kloofendal_overcast_puresky', morning='qwantani_sunrise_puresky', stars='rogland_clear_night', dusk='industrial_sunset_puresky', sunny='sunflowers_puresky')
si = {}
for k, s in SKY.items():
    a = hdr(f'{PH}/hdris/{s}/sky.hdr'); h, w, _ = a.shape; lum = a@[.21, .72, .07]; up = a[:h//2]; th = (np.arange(h//2)+.5)/h*np.pi; W = np.sin(th)[:, None]; cap = np.minimum(up, np.percentile(lum[:h//2], 99.5)*3); amb = (cap*W[..., None]*np.cos(th)[:, None, None]).sum((0, 1))/(W*np.cos(th)[:, None]).sum()/w; y, x = np.unravel_index(np.argmax(np.asarray(Image.fromarray(lum[:h//2]).resize((w//8, h//16), Image.BOX))), (h//16, w//8)); phi = (x+.5)/(w//8)*2*np.pi; t = (y+.5)/(h//2//8)*np.pi/2; sun = [float(np.sin(t)*-np.cos(phi)), float(np.cos(t)), float(np.sin(t)*-np.sin(phi))]
    ex = .62/np.percentile(lum[:int(h*.47)], 60); z = a[:int(h*.53)]*ex; z = z*(1+z/9)/(1+z); z = np.clip(z, 0, 1); g = np.where(z <= .0031308, z*12.92, 1.055*z**(1/2.4)-.055); im = Image.fromarray((g*255).astype(np.uint8)); hz = a[int(h*.485):int(h*.5)].mean((0, 1))*ex; hz = hz*(1+hz/9)/(1+hz)
    im.save(f'{OUT}/sky/{k}.webp', quality=82, method=6); si[k] = dict(src=s, sun=[round(v, 4) for v in sun], amb=[round(float(v), 4) for v in amb*ex], horizon=[round(float(v), 4) for v in hz], frac=.53); print(k, s, im.size, si[k])
json.dump(si, open(f'{OUT}/sky/sky.json', 'w'))
