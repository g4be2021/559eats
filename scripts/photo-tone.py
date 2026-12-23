"""Brightens truck photos that came out dark and leaves the rest alone. Never repaints anything.
python3 scripts/photo-tone.py img/trucks/a.jpg ...   (once per photo, then run photo-sizes.py)"""
import sys, cv2, numpy as np
DARK = 105   # average brightness (0-255) below this gets a lift
def tone(im):
    lab = cv2.cvtColor(im, cv2.COLOR_BGR2LAB); L = lab[..., 0]; mean = float(L.mean())
    if mean >= DARK: return im, mean, 1.0
    hi = max(float(np.percentile(L, 99.5)), 190); x = np.clip(np.arange(256) / hi, 0, 1)
    g = float(np.clip(np.log(.47) / np.log(max(mean / hi, .05)), .6, 1.0))
    lab[..., 0] = cv2.LUT(L, np.clip((x ** g) * min(255, hi * 1.12), 0, 255).astype(np.uint8))
    s = 1 + (1 - g) * .45                                   # lifting shadows washes color out, so give it back
    lab[..., 1:] = cv2.addWeighted(lab[..., 1:], s, lab[..., 1:], 0, 128 * (1 - s))
    return cv2.cvtColor(lab, cv2.COLOR_LAB2BGR), mean, g
if __name__ == '__main__':
    for f in sys.argv[1:]:
        o, m, g = tone(cv2.imread(f))
        if g < .97: cv2.imwrite(f, o, [cv2.IMWRITE_JPEG_QUALITY, 88]); print(f.split('/')[-1], round(m), round(g, 2))
