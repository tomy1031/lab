"""build.py — makes the buildings of the Phnom Penh course: python tools/blender/courses/phnompenh/build.py [name …]
Each builder (palace.py, monuments.py, city.py …) registers functions (a: Arch) that are run twice: near (all details) and far."""
import importlib, os, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..', '..')); sys.path.insert(0, HERE)
import bl_path  # noqa
import bl
from arch import Arch
MODELS = {}
def model(name, far=True, **o):
    def reg(fn): MODELS[name] = (fn, far, o); return fn
    return reg

if __name__ == '__main__':
    sys.modules['build'] = sys.modules['__main__']
    for f in sorted(os.listdir(HERE)):
        if f.endswith('.py') and f not in ('arch.py', 'build.py', 'bl_path.py'): importlib.import_module(f[:-3])
    args = sys.argv[1:]; want = [a for a in args if not a.startswith('--')] or list(MODELS)
    out = os.path.join(ROOT, 'assets', 'courses', 'phnompenh'); tmp = os.environ.get('TMPDIR', '/tmp'); os.makedirs(out, exist_ok=True)
    for n in want:
        fn, far, o = MODELS[n]; bl.reset(); obs = []
        for lod in ('near', 'far') if far else ('near',):
            a = Arch(near=lod == 'near', cut=o.get('cut', 1.7)); fn(a); obs += (a.object(lod, **{k: v for k, v in o.items() if k != 'cut'}))
        raw = os.path.join(tmp, n + '-raw.glb'); bl.export_glb(raw, obs)
        subprocess.run(['node', os.path.join(HERE, 'pack.mjs'), raw, os.path.join(out, n + '.glb')], check=True)
