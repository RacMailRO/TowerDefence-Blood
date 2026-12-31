"""Pieces for the map editor: for each landscape a tile of ground, a strip of road and a sheet of props with their shadows.
usage: decor.py work_dir dist_dir [theme... | index]   writes dist_dir/decor/<theme>/{sol,drum,piese,coroane}.webp and dist_dir/decor/decor.json"""
import sys, os, json, math, subprocess
import numpy as np
from PIL import Image, ImageEnhance
HERE = os.path.dirname(os.path.abspath(__file__)); K = 1.5   # picture pixels per map unit
B = lambda k, w, h: (k, w, h); R = lambda k, *r: (k, r)
COMMON = [B("bunker", 120, 86), B("wreck", 96, 48), B("cont", 110, 46)]
SETS = {
 "sat": [B("farm", 200, 150), B("barn", 220, 150), B("hay", 90, 50), B("tractor", 90, 60), R("tree", 50, 60, 70), R("rock", 24, 32, 40)],
 "desert": [B("adobe", 170, 130), B("tent", 100, 70), B("radar", 220, 160), R("palm", 46, 54), R("cactus", 20, 25), R("rock", 24, 34, 46)],
 "iarna": [B("cabin", 170, 125), B("radar", 220, 160), B("logs", 100, 50), R("pine", 34, 42, 50), R("rock", 24, 34, 44)],
 "coasta": [B("villa", 180, 130), B("kiosk", 90, 70), R("umbrella", 18, 20), R("palm", 46, 54), R("tree", 50, 62), R("rock", 24, 34)],
 "toamna": [B("cabin", 170, 125), B("barn", 210, 145), B("logs", 100, 50), R("tree", 48, 58, 64, 70), R("pine", 34, 44), R("rock", 24, 34)],
 "jungla": [B("temple", 230, 170), B("tent", 100, 70), B("logs", 100, 50), R("palm", 46, 56), R("tree", 50, 60, 72), R("rock", 24, 36)],
 "vulcan": [B("radar", 220, 160), B("block", 180, 130), R("tank", 40, 48), R("pine", 34, 44), R("rock", 26, 36, 50)],
 "uzina": [B("hall", 260, 170), B("block", 180, 130), R("tank", 42, 50), R("tree", 46, 56, 64), R("rock", 24, 36)],
}
TURNS = 4   # a house comes in four directions, because its shadow can't turn with it
def level(theme, W, H, path, **x): return {"name": theme, "theme": theme, "w": W, "h": H, "seed": 77, "road_half": 48, "path": path, "routes": [], "tunnels": [], "hills": [], "rolling": 0, "burns": [], "barriers": [], "lamps": [], "gate": [W + 900, path[-1][1]], "rects": [], "circles": [], **x}
def grade(im):   # the same as art/harti.py
    a = np.asarray(im.convert("RGB")).astype(np.float32) / 255; a = a + (a * a * (3 - 2 * a) - a) * .45; return ImageEnhance.Color(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8))).enhance(1.14)
def wrap(a, n, axis):
    """Cuts `a` to a tile whose end runs into its start: the last pixels fade into those before the tile."""
    a = np.moveaxis(a, axis, 0); size = a.shape[0] - n; out = a[n:].copy(); t = np.linspace(0, 1, n).reshape(-1, *[1] * (a.ndim - 1)); t = t * t * (3 - 2 * t); out[-n:] = out[-n:] * (1 - t) + a[:n] * t; return np.moveaxis(out, 0, axis)
def run(lv, out, width, mode): os.makedirs(out, exist_ok=True); f = f"{out}/nivel.json"; json.dump(lv, open(f, "w")); subprocess.run([sys.executable, f"{HERE}/mapgen.py", f, out, str(width), "12", mode], check=True, stdout=subprocess.DEVNULL, stderr=open(f"{out}/err.txt", "w"))
def make(theme, work, dist):
    D = f"{dist}/decor/{theme}"; os.makedirs(D, exist_ok=True); o = f"{work}/{theme}"
    S = 1440; run(level(theme, S, S, [[-400, 1290], [300, 1290], [900, 1290], [S + 400, 1290]]), o + "-sol", int(S * K), "map")
    im = np.asarray(grade(Image.open(o + "-sol/map.png"))).astype(np.float32); n = int(96 * K); q = lambda v: int(v * K)
    sol = wrap(wrap(im[q(20):q(20 + 1024) + n, q(20):q(20 + 1024) + n], n, 0), n, 1); Image.fromarray(sol.astype(np.uint8)).save(f"{D}/sol.webp", quality=84, method=6)
    half = 80; band = wrap(im[q(1290 - half):q(1290 + half), q(100):q(100 + 1024) + n], n, 1); Image.fromarray(band.astype(np.uint8)).save(f"{D}/drum.webp", quality=86, method=6)
    # the sheet: every prop in a cell of its own, with room for its shadow
    W, pad, sh, x, y, row = 2400, 16, 120, 0, 0, 0; rects, circles, cells = [], [], []
    def cell(a, b):
        nonlocal x, y, row
        if x + a + sh + pad > W: x = 0; y += row; row = 0
        at = (x, y); x += a + sh + pad; row = max(row, b + sh + pad); return at
    for p in SETS[theme] + [c for c in COMMON]:
        if len(p) == 3:
            k, w, h = p
            for t in range(1 if k == "bunker" else TURNS):
                rot = t * math.pi / TURNS; d = [abs(w * math.cos(rot)) + abs(h * math.sin(rot)), abs(w * math.sin(rot)) + abs(h * math.cos(rot))]; a, b = (int(v) + 24 for v in d); at = cell(a, b); cx, cy = at[0] + pad + a / 2, at[1] + pad + b / 2
                rects.append({"k": k, "x": cx, "y": cy, "w": w, "h": h, "rot": rot, "c": t % 3}); cells.append({"k": k, "w": w, "h": h, "rot": round(rot, 4), "at": at, "to": (at[0] + a + sh, at[1] + b + sh), "c": (cx, cy)})
        else:
            for r in p[1]: a = int(r * 2.4) + 16; at = cell(a, a); cx, cy = at[0] + pad + a / 2, at[1] + pad + a / 2; circles.append({"k": p[0], "x": cx, "y": cy, "r": r}); cells.append({"k": p[0], "r": r, "at": at, "to": (at[0] + a + sh, at[1] + a + sh), "c": (cx, cy)})
    H = y + row + pad; W, H = int(W) // 4 * 4, int(H + 3) // 4 * 4
    run(level(theme, W, H, [[-400, -900], [300, -900], [900, -900], [W + 400, -900]], rects=rects, circles=circles), o + "-piese", int(W * K), "piese")
    P, C = (Image.open(f"{o}-piese/{f}.png").convert("RGBA") for f in ("piese", "coroane")); out = []
    # packed again without the empty ground
    parts = []
    for c in cells:
        box = [int(v * K) for v in (*c["at"], *c["to"])]; i = P.crop(box); al = i.getchannel("A").point(lambda v: 255 if v > 5 else 0); bb = al.getbbox(); parts.append((c, i.crop(bb), C.crop(box).crop(bb), (c["c"][0] * K - box[0] - bb[0], c["c"][1] * K - box[1] - bb[1])))
    parts.sort(key=lambda p: -p[1].height); AW = 2048; x = y = row = 0; spots = []
    for c, i, t, o_ in parts:
        if x + i.width + 4 > AW: x = 0; y += row + 4; row = 0
        spots.append((x, y)); x += i.width + 4; row = max(row, i.height)
    sheet, tops = Image.new("RGBA", (AW, y + row)), Image.new("RGBA", (AW, y + row))
    for (c, i, t, o_), at in zip(parts, spots):
        sheet.paste(i, at); tops.paste(t, at); it = {f: c[f] for f in ("k", "w", "h", "rot", "r") if f in c} | {"at": [*at, i.width, i.height], "o": [round(v, 1) for v in o_]}
        if t.getchannel("A").getextrema()[1] > 60: it["top"] = 1
        out.append(it)
    def shine(a): g = grade(a); g.putalpha(a.getchannel("A")); return g
    shine(sheet).save(f"{D}/piese.webp", quality=86, method=6); shine(tops).save(f"{D}/coroane.webp", quality=84, method=6)
    json.dump(out, open(f"{D}/piese.json", "w")); print(theme, sheet.size, len(out), "pieces", sum(os.path.getsize(f"{D}/{f}.webp") for f in ("sol", "drum", "piese", "coroane")) // 1024, "KB", flush=True)
work, dist = sys.argv[1:3]
for t in [] if sys.argv[3:] == ["index"] else sys.argv[3:] or SETS: make(t, work, dist)
sys.path.insert(0, HERE); from themes import THEMES
def srgb(c): v = np.clip(np.array(c, float), 0, 1); v = np.where(v < .0031308, v * 12.92, 1.055 * v ** (1 / 2.4) - .055); return [int(x) for x in np.asarray(grade(Image.fromarray((v * 255).astype(np.uint8).reshape(1, 1, 3))))[0, 0]]
def water(t):
    q = THEMES[t]; w = {"deep": srgb(q.get("deep", (.02, .08, .10))), "shallow": srgb(q.get("shallow", (.11, .20, .18))), "bank": srgb([v * .8 for v in q["soil"][0]])}
    if q.get("beach"): w["beach"] = srgb(q["beach"])
    if q.get("lava"): w["still"] = "lava"
    elif q.get("snow"): w["still"] = "gheata"
    return w
index = {t: {"water": water(t), "pieces": json.load(open(f"{dist}/decor/{t}/piese.json"))} for t in SETS if os.path.exists(f"{dist}/decor/{t}/piese.json")}
json.dump({"scale": K, "tile": 1024, "band": 160, "road": 48, "themes": index}, open(f"{dist}/decor/decor.json", "w"))
