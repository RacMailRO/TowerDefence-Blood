"""Packs sprites and drawn particles into one atlas and compresses the map. usage: pack.py sprites_dir dist_dir name=map_dir..."""
import sys, json, os
import numpy as np
from PIL import Image, ImageEnhance
from scipy.ndimage import gaussian_filter
Image.MAX_IMAGE_PIXELS = None
SP, DIST = sys.argv[1:3]; OUT, MAPS = f"{DIST}/art", f"{DIST}/harti"; os.makedirs(OUT, exist_ok=True); rng = np.random.default_rng(4)
names = ["base0"] + [f"{k}{i}" for k in ("mg", "cannon", "cryo", "laser", "rocket", "tesla", "flame", "arty") for i in range(6)] + ["buggy", "tank"] + [f"soldier{i}" for i in range(6)]
def grid(n): y, x = np.mgrid[0:n, 0:n]; x = (x + .5) / n * 2 - 1; y = (y + .5) / n * 2 - 1; return x, y, np.hypot(x, y)
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def cloud(n, o=5):
    a = np.zeros((n, n)); amp = 1
    for k in range(o): f = 3 * 2 ** k; a += amp * np.asarray(Image.fromarray(rng.random((f + 2, f + 2)).astype(np.float32)).resize((n, n), 3)); amp *= .6
    return (a - a.min()) / (a.max() - a.min())
def img(l, a): l = np.broadcast_to(l, a.shape); return Image.fromarray((np.clip(np.stack([l, l, l, a], -1), 0, 1) * 255).astype(np.uint8))
fx = []
for _ in range(2):   # smoke: lit from the upper left like the map
    x, y, r = grid(192); c = cloud(192); d = ss(.0, .75, 1 - r + (c - .5) * .9); gy, gx = np.gradient(gaussian_filter(c * d, 3)); fx.append(img(np.clip(.8 + (gx + gy) * 16, .35, 1), d * (.45 + .55 * c)))
for _ in range(2):   # fire: broken, bright core
    x, y, r = grid(192); c = cloud(192); d = ss(.05, .5, 1 - r + (c - .55) * 1.3); fx.append(img(np.clip(.45 + c * .8 + (1 - r) * .3, 0, 1), d))
x, y, r = grid(128); fx.append(img(1, ss(0, 1, 1 - r) ** 2))                                   # glow
x, y, r = grid(256); fx.append(img(1, np.exp(-((r - .88) / .05) ** 2) + .25 * ss(.3, .88, r) * (r < .88)))   # ring
x, y, r = grid(128); fx.append(img(1, np.exp(-(y / .35) ** 2 * 2) * ss(-1, -.2, x) * (1 - ss(.85, 1, x))))    # streak
x, y, r = grid(128); a = np.arctan2(y, x + .75); q = np.hypot(x + .75, y); fx.append(img(1, np.clip(np.exp(-(a / .28) ** 2) * (1 - ss(.7, 1.6, q)) + np.exp(-(q / .3) ** 2), 0, 1)))   # flash
x, y, r = grid(128); c = cloud(128); fx.append(img(1, ss(.15, .75, 1 - r + (c - .5) * .8)))    # scorch
fx.append(img(1, np.ones((16, 16))))                                                          # white
x, y, r = grid(640); fx.append(img(1, np.exp(-((r - .985) / .005) ** 2) + .10 * (r < .985)))   # range circle
S = [Image.open(f"{SP}/{n}.png").convert("RGBA") for n in names]; NR = [Image.open(f"{SP}/{n}_n.png").convert("RGBA") for n in names + [f"base{i}" for i in (1, 2, 3)]]
x, y, r = grid(160); arrow = img(1, 1 - ss(.27, .33, np.abs(x + np.abs(y) * .85 - .30) * (np.abs(y) < .86) + 9 * (np.abs(y) >= .86)))   # chevron pointing right
extra = [f"base{i}" for i in (1, 2, 3)]   # after the particles, so older sprite numbers stay put
late = ["heli", "repair", "guard", "mastodon", "bastion", "gunship"]; load = lambda ns, end="": [Image.open(f"{SP}/{n}{end}.png").convert("RGBA") for n in ns]
x, y, r = grid(288); a = np.arctan2(y, x); blade = np.zeros_like(r)
for q in range(4): d = (a - q * np.pi / 2 + np.pi) % (2 * np.pi) - np.pi; blade = np.maximum(blade, np.where(d < 0, np.exp(d / .3) * .5, 0) + (np.abs(d) * r < .035) * 1.0)   # each blade drags a blur behind it
rotor = img(1, np.clip(blade * (r > .05) + .13, 0, 1) * (1 - ss(.94, .98, r)))
ES = load(extra); newer = ["drone", "jammer", "carrier", "ghost"]; heads = [f"flak{v}" for v in range(6)] + [f"{k}{v}" for k in ("mg", "cannon", "cryo", "laser", "rocket", "tesla", "flame", "arty", "flak") for v in (6, 7)] + [f"{k}{v}" for k in ("radar", "rail", "generator", "miner", "hangar") for v in range(8)] + [f"craft{i}" for i in range(3)]; allv = S + fx + ES + [arrow] + load(late) + [rotor] + load(newer + heads); bumps = dict(enumerate(NR[:len(S)])) | {len(S) + len(fx) + i: n for i, n in enumerate(NR[len(S):])} | {len(S) + len(fx) + len(ES) + 1 + i: n for i, n in enumerate(load(late, "_n"))} | {len(S) + len(fx) + len(ES) + 2 + len(late) + i: n for i, n in enumerate(load(newer + heads, "_n"))}
W, H, PAD = 4096, 4096, 8; col = Image.new("RGBA", (W, H)); nor = Image.new("RGB", (W, H), (128, 128, 255)); uv = [None] * len(allv)
x = y = rowh = 0
for i in sorted(range(len(allv)), key=lambda i: -allv[i].height):
    im = allv[i]; w, h = im.size
    if x + w + PAD > W: x = 0; y += rowh + PAD; rowh = 0
    col.paste(im, (x, y)); rowh = max(rowh, h); ins = 5 if w == 16 else 0
    if i in bumps: nor.paste(bumps[i].convert("RGB"), (x, y), bumps[i].getchannel("A").point(lambda v: 255 if v > 30 else 0))
    uv[i] = [x + ins, y + ins, x + w - ins, y + h - ins]; x += w + PAD
used = min(H, (y + rowh + 63) // 64 * 64); assert y + rowh <= H
col.crop((0, 0, W, used)).save(f"{OUT}/atlas.webp", quality=93, method=6, exact=True); nor.crop((0, 0, W, used)).save(f"{OUT}/normals.webp", quality=92, method=6)
for n in ("atlas", "normals"): i_ = Image.open(f"{OUT}/{n}.webp"); i_.resize((W // 2, used // 2), 1).save(f"{OUT}/{n}-mic.webp", quality=92, method=6, exact=True)   # for phones
icon = Image.new("RGB", (512, 512), (61, 66, 41)); b = Image.open(f"{SP}/base3.png").convert("RGBA"); b.alpha_composite(Image.open(f"{SP}/cannon3.png").convert("RGBA").rotate(45, 3)); b = b.crop(b.getbbox()); b.thumbnail((400, 400), 1); b = b.resize((400, 400 * b.height // b.width), 1); icon.paste(b, ((512 - b.width) // 2, (512 - b.height) // 2), b)
for q in (192, 512): icon.resize((q, q), 1).save(f"{OUT}/icon-{q}.png", optimize=True)
json.dump({"w": W, "h": used, "uv": uv}, open(f"{OUT}/atlas.json", "w"))
def grade(im):
    a = np.asarray(im.convert("RGB")).astype(np.float32) / 255; a = a + (a * a * (3 - 2 * a) - a) * .45; return ImageEnhance.Color(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8))).enhance(1.14)
def small(D):
    """The phone's copies: about one picture pixel per map unit, at most 3840 wide."""
    for n in ("map", "canopy"): i = Image.open(f"{D}/{n}.webp"); w = min(i.width * 3 // 4, 3840); i.resize((w, w * i.height // i.width), 1).save(f"{D}/{n}-mic.webp", quality=80, method=6)
for name, MP in (a.split("=") for a in sys.argv[3:]):
    D = f"{MAPS}/{name}"; os.makedirs(D, exist_ok=True); m = grade(Image.open(f"{MP}/map.png")); m.save(f"{D}/map.webp", quality=86, method=6); m.resize((640, 360), 1).save(f"{D}/thumb.webp", quality=82)
    c = Image.open(f"{MP}/canopy.png").convert("RGBA"); g = grade(c); g.putalpha(c.getchannel("A")); g.save(f"{D}/canopy.webp", quality=86, method=6)
    small(D)
    s = np.asarray(Image.open(f"{MP}/shadow.png").convert("L")).astype(np.float32); s = np.clip(gaussian_filter(s, 1) / np.percentile(s, 90), 0, 1); Image.fromarray((s * 255).astype(np.uint8)).save(f"{D}/shadow.webp", quality=90); Image.open(f"{MP}/water.png").save(f"{D}/water.webp", quality=80)
for n in (k + "0" for k in ("mg", "cannon", "cryo", "laser", "rocket", "tesla", "flame", "arty", "flak", "radar", "rail", "generator", "miner", "hangar")):   # shop pictures: base + head pointing up
    b = Image.open(f"{SP}/base0.png").convert("RGBA"); t = Image.open(f"{SP}/{n}.png").convert("RGBA").rotate(90, 3); b.alpha_composite(t); b.crop(b.getbbox()).resize((160, 160), 1).save(f"{OUT}/shop-{n[:-1]}.webp", quality=90)
DYE = [None, (.62, .24, 1.0), (1.0, .13, .09)]
def dye(im, n):
    """Gold to violet or red, the way the sprite shader in web/render.js does it for levels 5 and 6."""
    a = np.asarray(im).astype(np.float32) / 255; r, g, b = a[..., 0], a[..., 1], a[..., 2]; top = a[..., :3].max(-1) + 1e-4; k = g / (r + 1e-4)
    m = (ss(.25, .5, 1 - b / top) * ss(.5, .6, k) * (1 - ss(1.02, 1.12, k)))[..., None]; a[..., :3] = a[..., :3] * (1 - m) + top[..., None] * np.array(DYE[n]) * 1.05 * m; return Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8))
for n in ("mg", "cannon", "cryo", "laser", "rocket", "tesla", "flame", "arty", "flak", "radar", "rail", "generator", "miner", "hangar"):   # every variant, for the guide
    for v in range(14):
        m = v if v < 8 else 3 + (v - 8) // 2 * 2; b = Image.open(f"{SP}/base{m if m < 2 else 2 + m % 2}.png").convert("RGBA"); t = Image.open(f"{SP}/{n}{m}.png").convert("RGBA").rotate(90, 3); b.alpha_composite(t)
        if v >= 8: b = dye(b, 1 + v % 2)
        b.crop((8, 8, 248, 248)).resize((144, 144), 1).save(f"{OUT}/arma-{n}{v}.webp", quality=88)
for k, n in enumerate(["soldier0", "buggy", "tank"] + late + newer):   # pictures for the list of what the next wave brings
    b = load([n])[0]
    if n in ("heli", "gunship", "drone"):
        for hx, hy, d in ([(.5 + .9 / 10.4, .5, 88 / 104)] if n == "heli" else [(.5 + .25 * a_, .5 + .25 * b_, .4) for a_ in (-1, 1) for b_ in (-1, 1)] if n == "drone" else [(.5 + .6 / 16.5, .5 + s * 4.27 / 16.5, 96 / 220) for s in (-1, 1)]):
            q = rotor.resize((round(d * b.width),) * 2, 1); q = Image.merge("RGBA", (*[Image.new("L", q.size, 40)] * 3, q.getchannel("A"))); b.alpha_composite(q, (max(0, round(hx * b.width - q.width / 2)), max(0, round(hy * b.height - q.height / 2))))
    b = b.crop(b.getbbox()); m = max(b.size); c = Image.new("RGBA", (m, m)); c.paste(b, ((m - b.width) // 2, (m - b.height) // 2)); c.resize((96, 96), 1).save(f"{OUT}/enemy-{k}.webp", quality=90)
