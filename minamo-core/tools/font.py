# tools/font.py <ZenMaruGothic-Regular.ttf> <ZenMaruGothic-Medium.ttf> — Zen Maru Gothic（SIL OFL 1.1）から 使う 文字だけの 軽い フォントを つくる
#   pip install fonttools brotli  ／ ことばを 直したら もう一度
import pathlib, subprocess, sys
root = pathlib.Path(__file__).resolve().parent.parent
t = ''.join(p.read_text(encoding='utf-8') for p in [root / 'apps.mjs', root / 'tools' / 'app.template.html', *sorted((root / 'js').glob('*.js')), *sorted((root / 'js' / 'data').glob('*.js'))])
chars = set(t) | {chr(c) for r in ((0x20, 0x7f), (0x3041, 0x3097), (0x30a1, 0x30fd)) for c in range(*r)} | set('、。・ー「」！？—’“”…‹›')
f = root / 'tools' / '.chars.txt'; f.write_text(''.join(sorted(c for c in chars if c >= ' ')), encoding='utf-8')
for src, w in ((sys.argv[1], 400), (sys.argv[2], 500)): subprocess.run([sys.executable, '-m', 'fontTools.subset', src, f'--text-file={f}', '--flavor=woff2', f'--output-file={root / "img" / f"maru-{w}.woff2"}', '--layout-features=*'], check=True)
f.unlink()
