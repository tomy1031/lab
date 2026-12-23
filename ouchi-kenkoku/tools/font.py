# tools/font.py — M PLUS Rounded 1c（SIL OFL 1.1）から、作品で 使う 文字だけの 軽い フォントを つくる。
#   pip install fonttools brotli && python3 tools/font.py <MPLUSRounded1c_800ExtraBold.ttf>
# 文字を ふやしたら（story.js などを 直したら）もう一度 動かす。
import pathlib, subprocess, sys
root = pathlib.Path(__file__).resolve().parent.parent
t = ''.join(p.read_text(encoding='utf-8') for p in [root / 'index.html', *sorted((root / 'js').glob('*.js'))])
chars = set(t) | {chr(c) for r in ((0x20, 0x7f), (0x3041, 0x3097), (0x30a1, 0x30fd)) for c in range(*r)}
f = root / 'tools' / '.chars.txt'; f.write_text(''.join(sorted(c for c in chars if c >= ' ')), encoding='utf-8')
subprocess.run([sys.executable, '-m', 'fontTools.subset', sys.argv[1], f'--text-file={f}', '--flavor=woff2', f'--output-file={root / "img" / "maru.woff2"}', '--layout-features=*'], check=True); f.unlink()
