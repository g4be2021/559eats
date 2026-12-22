"""Make the small card/popup versions of every photo in img/trucks.
Run after adding photos: python3 scripts/photo-sizes.py  -> img/trucks/s/<name>-<width>.webp"""
import os
from PIL import Image, ImageFilter
SRC, OUT = 'img/trucks', 'img/trucks/s'
os.makedirs(OUT, exist_ok=True)
for f in sorted(os.listdir(SRC)):
    if not f.endswith('.jpg'): continue
    out = {w: f'{OUT}/{f[:-4]}-{w}.webp' for w in (160, 320, 640)}
    if all(os.path.exists(p) for p in out.values()): continue
    im = Image.open(f'{SRC}/{f}').convert('RGB')
    for w, p in out.items():
        i = im.resize((w, round(w * im.height / im.width)), Image.LANCZOS)
        i.filter(ImageFilter.UnsharpMask(0.7, 60, 2)).save(p, quality=84, method=5)
