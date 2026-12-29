#!/usr/bin/env python3
"""Poly Haven (CC0) の素材を取りよせる。 python3 tools/polyhaven.py <保存先>  — 何を使うかは polyhaven.json"""
import json, os, sys, hashlib, urllib.request, concurrent.futures as cf
here = os.path.dirname(os.path.abspath(__file__)); out = sys.argv[1]
UA = {'User-Agent': 'Tokinone/1.0 (https://github.com/tomy1031/lab; VR game)'}
want = json.load(open(os.path.join(here, 'polyhaven.json')))
def get(u):
    for i in range(4):
        try: return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=90).read()
        except Exception as e: err = e
    raise err
def save(d, name, f):
    p = os.path.normpath(os.path.join(d, name))
    if not p.startswith(os.path.normpath(out) + os.sep): raise ValueError(name)
    if os.path.exists(p) and os.path.getsize(p) == f['size']: return 0
    b = get(f['url'])
    if f.get('md5') and hashlib.md5(b).hexdigest() != f['md5']: raise ValueError('md5 ' + name)
    os.makedirs(os.path.dirname(p), exist_ok=True); open(p, 'wb').write(b); return len(b)
def one(kind, slug):
    try:
        j = json.loads(get('https://api.polyhaven.com/files/' + slug)); d = os.path.join(out, kind, slug); n = 0
        if kind == 'textures':
            for k, o in (('Diffuse', 'diff'), ('nor_gl', 'nor'), ('arm', 'arm')):
                if k in j: n += save(d, o + '.jpg', j[k]['1k']['jpg'])
        elif kind == 'hdris': n += save(d, 'sky.hdr', j['hdri']['4k']['hdr'])
        else:
            g = j['gltf']['1k']['gltf']; n += save(d, slug + '.gltf', g)
            for k, f in g['include'].items(): n += save(d, k, f)
        return slug, n, None
    except Exception as e: return slug, 0, repr(e)
jobs = [(k, s) for k in want for s in want[k]]; tot = 0
with cf.ThreadPoolExecutor(5) as ex:
    for slug, n, e in ex.map(lambda a: one(*a), jobs):
        tot += n
        if e: print('NG', slug, e)
print('OK', len(jobs), 'items', tot // 1000000, 'MB')
