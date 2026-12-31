"""Compresses rendered maps for the page. usage: harti.py dist_dir name=map_dir..."""
import sys, os
import numpy as np
from PIL import Image, ImageEnhance
from scipy.ndimage import gaussian_filter
Image.MAX_IMAGE_PIXELS = None
MAPS = f"{sys.argv[1]}/harti"
def grade(im):
    a = np.asarray(im.convert("RGB")).astype(np.float32) / 255; a = a + (a * a * (3 - 2 * a) - a) * .45; return ImageEnhance.Color(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8))).enhance(1.14)
def small(D):
    """The phone's copies: about one picture pixel per map unit, at most 3840 wide."""
    for n in ("map", "canopy"): i = Image.open(f"{D}/{n}.webp"); w = min(i.width * 3 // 4, 3840); i.resize((w, w * i.height // i.width), 1).save(f"{D}/{n}-mic.webp", quality=80, method=6)
for name, MP in (a.split("=") for a in sys.argv[2:]):
    D = f"{MAPS}/{name}"; os.makedirs(D, exist_ok=True); m = grade(Image.open(f"{MP}/map.png")); m.save(f"{D}/map.webp", quality=86, method=6); m.resize((640, 360), 1).save(f"{D}/thumb.webp", quality=82)
    c = Image.open(f"{MP}/canopy.png").convert("RGBA"); g = grade(c); g.putalpha(c.getchannel("A")); g.save(f"{D}/canopy.webp", quality=86, method=6)
    small(D)
    s = np.asarray(Image.open(f"{MP}/shadow.png").convert("L")).astype(np.float32); s = np.clip(gaussian_filter(s, 1) / np.percentile(s, 90), 0, 1); Image.fromarray((s * 255).astype(np.uint8)).save(f"{D}/shadow.webp", quality=90); Image.open(f"{MP}/water.png").save(f"{D}/water.webp", quality=80)
