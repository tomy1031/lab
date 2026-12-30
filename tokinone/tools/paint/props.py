"""小物の 絵（Poly Haven の 写真）を 手描き風に する。元の 写真の 絵は git の 1つ前の 版に ある。 python props.py <元の絵の フォルダ> assets/prop"""
import sys, numpy as np, cv2; from PIL import Image
S, O = sys.argv[1:3]
for n, rad, con in (('big', 4, 1.0), ('gear', 3, 1.05), ('in', 4, 1.0), ('out', 4, 1.0), ('rock', 7, .8)):
    a = np.asarray(Image.open(f'{S}/{n}.webp').convert('RGB')); b = cv2.xphoto.oilPainting(cv2.bilateralFilter(a, 9, 45, 9), rad, 1).astype(np.float32)/255; b = cv2.GaussianBlur(b, (0, 0), .7); l = b@np.array([.3, .6, .1], np.float32); e = cv2.GaussianBlur(l, (0, 0), 1.3)-cv2.GaussianBlur(l, (0, 0), 6); L = l+np.clip(e, 0, 1)*1.0-np.clip(-e, 0, 1)*.6; lo = cv2.GaussianBlur(l, (0, 0), 40); L = lo+(L-lo)*con; L = L*1.10+.035; c = b*(L/np.maximum(l, .02))[..., None]; g = c@np.array([.3, .6, .1], np.float32); c = g[..., None]+(c-g[..., None])*1.18; Image.fromarray((np.clip(c, 0, 1)*255).astype(np.uint8)).save(f'{O}/{n}.webp', quality=84, method=6); print(n)
