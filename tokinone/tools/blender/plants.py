"""草花を 1 枚の絵に描く（1マス 256px、8×2）。 python plants.py <ph> <作業> <assets>"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from phlib import *
from PIL import Image
PH, TMP, OUT = sys.argv[1:4]; info = []
def keyed(p):   # 葉の 絵の 黒い ところは 透明（jpg には 透明が 入らない）
    a = np.asarray(Image.open(p).convert('RGB')).astype(np.float32); al = np.clip((a.max(-1)-9)/16, 0, 1); q = f"{TMP}/key_{os.path.basename(p)[:-4]}.png"; Image.fromarray(np.concatenate([a, al[..., None]*255], -1).astype(np.uint8), 'RGBA').save(q); return q
L = [('grass_medium_01', 'small_a'), ('grass_medium_01', 'mid_b'), ('grass_medium_02', '_a'), ('grass_medium_01', 'tall_b'), ('fern_02', '02_b'), ('fern_02', '02_a'), ('shrub_04', ''), ('shrub_02', '_a'),
     ('flower_gazania', '_e_'), ('flower_gazania', '_h_'), ('flower_ursinia', '_a_'), ('celandine_01', '_a_'), ('dandelion_01', '_a_'), ('periwinkle_plant', '04'), ('searsia_lucida', '_a_'), ('flower_ursinia', '_c_')]
at = Image.new('RGBA', (2048, 512))
for i, (slug, k) in enumerate(L):
    names = []; j = json.load(open(f'{PH}/models/{slug}/{slug}.gltf')); names = [n.get('name') for n in j['nodes'] if 'mesh' in n]; nm = next(n for n in names if k in n)
    parts = load(PH, slug, [nm]); reset(); lo = np.min([p[2].min(0) for p in parts], 0); hi = np.max([p[2].max(0) for p in parts], 0)
    grass = 'grass' in slug
    for a, m, V, uv, F, im in parts: mesh(a, V, F, uv).data.materials.append(material(m, keyed(im['diff']), tint=(1.25, 1.4, .9) if grass else (1.25, 1.3, 1.05)))
    w = max(hi[0]-lo[0], hi[1]-lo[1])*1.03; setup(256, 256, 32); shoot(f'{TMP}/pl{i}.png', ((lo[0]+hi[0])/2, -(lo[2]+hi[2])/2, lo[1]+w/2-.01*w), (w, w)); im = bleed(Image.open(f'{TMP}/pl{i}.png').convert('RGBA')); at.paste(im, (i % 8*256, i//8*256)); info.append(dict(slug=slug, w=round(float(w), 3), h=round(float(hi[1]-lo[1]), 3))); print('PLANT', i, nm, round(float(w), 2))
at.save(f'{OUT}/tree/plants.webp', quality=86, alpha_quality=92, method=6, exact=True); json.dump(info, open(f'{OUT}/tree/plants.json', 'w'))
b = Image.new('RGB', at.size, (150, 180, 205)); b.paste(at, (0, 0), at); b.save(f'{TMP}/plants_view.png')
