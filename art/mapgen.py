"""Paints the ground with numpy and builds + renders the whole map in Blender. Run plan.py on the level first.
usage: mapgen.py level.json outdir width samples [map]   (with a fifth argument only map.png is rendered)"""
import sys, os, re, math, random
import numpy as np
from PIL import Image, ImageDraw, ImageChops
Image.MAX_IMAGE_PIXELS = None
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from terrain import Land, S, AFLOAT, ss
from themes import THEMES
OUT = sys.argv[2]; RX = int(sys.argv[3]); SPP = int(sys.argv[4]); os.makedirs(OUT, exist_ok=True)
A = Land(sys.argv[1]); LV, W, H, TX, TY, R, rng, fbm = A.LV, A.W, A.H, A.TX, A.TY, A.R, A.rng, A.fbm; T = dict(THEMES[A.theme]); RY = RX * H // W; random.seed(LV["seed"])
A.idx, A.lat = A.idx.astype(np.int32), A.lat.astype(np.float32); xx, yy, d, idx, lat, wob, seg, arc, tang, shore = A.xx, A.yy, A.d, A.idx, A.lat, A.wob, A.seg, A.arc, A.tang, A.shore; AREA = W * H / (1920 * 1080)
MODE = sys.argv[5] if len(sys.argv) > 5 else ""
if MODE and "decor" in sys.argv[2]: T["fields"] = False   # a tile for the editor repeats, a patchwork of crops doesn't

BIG = 3 * TX * TY   # bytes: arrays that cover the whole map
def tidy(mark):
    """Drops the big arrays that nothing after `mark` uses and halves the rest: on the largest map they add up to gigabytes."""
    rest = re.sub(r"(?m)^(spent_ =|for k_ in).*$", "", open(__file__).read().split(f'tidy("{mark}")', 1)[1]); rest = set(re.findall(r"\w+", rest)); G_ = globals()
    for k in [k for k, v in G_.items() if isinstance(v, np.ndarray) and v.nbytes > BIG]:
        if k not in rest: del G_[k]
        elif G_[k].dtype in (np.float64, np.int64) and G_[k].nbytes > BIG: G_[k] = G_[k].astype(np.float32 if G_[k].dtype == np.float64 else np.int32)

# ---------- ground texture ----------
def mixc(c, col, m): return c + (np.asarray(col, np.float32) - c) * m[..., None]
def worley(n, seed, warp=26):
    """Distance between the two nearest of n random points per screen: 0 along the cracks. Also the nearest point."""
    p = np.random.default_rng(seed).random((int(n * AREA), 2)) * [W, H]; wx, wy = (fbm(30, 3) - .5) * warp, (fbm(30, 3) - .5) * warp
    q, i = cKDTree(p).query(np.stack([(xx + wx).ravel(), (yy + wy).ravel()], 1), k=2, workers=-1); return (q[:, 1] - q[:, 0]).reshape(TY, TX).astype(np.float32), i[:, 0].reshape(TY, TX)
big, mid, fine, grain = fbm(5, 4), fbm(18, 5), fbm(90, 4), rng.random((TY, TX)).astype(np.float32)
soil, grass = T["soil"], T["grass"]; dry = 1 - A.over
c = np.zeros((TY, TX, 3), np.float32) + np.array(soil[0], np.float32)
c = mixc(c, soil[1], ss(.35, .7, mid)); c = mixc(c, soil[2], ss(.55, .85, fine) * .7)
if T.get("beach"): c = mixc(c, T["beach"], ss(-210, -95, shore + wob * 3) * .95)
a, b = T["cover"]; G = ss(a, b, big * .55 + mid * .45) * ss(8, 60, d - R + wob * 1.5) * (1 - ss(-170, -95, shore + wob * 3) if T.get("beach") else 1 - ss(-22, -6, shore))
if T.get("green_shore"): G = np.maximum(G, ss(-120, -50, shore + wob * 2) * (1 - ss(-18, -6, shore)) * ss(.2, .5, mid))
c = mixc(c, grass[0], G * .85); c = mixc(c, grass[1], G * ss(.45, .75, fine) * .6)
hgt = mid * .5 + fine * .35 + grain * .15
if T.get("green_shore"): c = mixc(c, (.13, .17, .05), G * ss(-130, -60, shore + wob * 2) * .8)
if T.get("ripples"):   # wind ripples in the sand, cracked clay in the hollows
    ph = (xx * .82 + yy * .57 + (fbm(6, 2) - .5) * 60 + (fbm(30, 2) - .5) * 9) / 9.5; rip = .5 + .5 * np.sin(ph * math.tau); q = ss(.42, .6, fbm(7, 3)) * (1 - G); hgt = hgt + rip * q * .22; c = c * (1 + (rip - .5) * q * .10)[..., None]
    ck0, _ = worley(1900, 9, 14); q = ss(.62, .72, fbm(5, 3)) * (1 - ss(.02, .2, A.slope)) * (1 - G); c = mixc(c, (.56, .44, .29), q * .55); c = mixc(c, (.20, .12, .06), q * (1 - ss(0, 3, ck0)) * .8); hgt = hgt - q * (1 - ss(0, 3, ck0)) * .5
    c = c * (1 + .16 * (np.asarray(getattr(A, "crest", 0.)) - .4))[..., None]
if T.get("snow"):   # drifts, bare earth and dead grass showing through
    ph = (xx * .5 + yy * .86 + (fbm(6, 3) - .5) * 330) / 46; hgt = hgt * .5 + (.5 + .5 * np.sin(ph * math.tau)) * ss(.3, .7, mid) * .3; q = ss(.76, .88, fbm(15, 5) * .8 + fine * .2); c = mixc(c, (.25, .215, .165), q * .8); hgt = hgt - q * .3
field = np.zeros((TY, TX), np.float32)
if T.get("fields"):   # a patchwork of crops between the roads
    q = ss(-.02, .02, 0 * d); u, v = (xx * .97 + yy * .24 + (fbm(3, 2) - .5) * 60) / 430, (-xx * .24 + yy * .97 + (fbm(3, 2) - .5) * 60) / 290; iu, iv = np.floor(u).astype(int), np.floor(v).astype(int)
    kind = np.random.default_rng(5).integers(0, 7, (64, 64))[iu % 64, iv % 64]; edge = np.minimum(np.minimum(u - iu, iu + 1 - u) * 430, np.minimum(v - iv, iv + 1 - v) * 290)
    ok = ss(14, 20, edge + wob * .3) * ss(R + 58, R + 66, d + wob * .4) * (1 - ss(-62, -52, shore)) * (1 - ss(.5, .7, A.slope))
    for r in LV["rects"]: ok = ok * (1 - A.rectmask(r, 26, 4))
    rowx, rowy = (-xx * .24 + yy * .97), (xx * .97 + yy * .24)
    for k, across, step, crop, ground, lift in ((0, rowx, 9, (.46, .315, .085), (.34, .22, .06), .5), (1, rowx, 15, (.215, .13, .07), (.115, .068, .037), .9), (2, rowy, 20, (.085, .19, .03), (.20, .135, .075), .9), (3, rowx, 12, (.55, .43, .035), (.20, .24, .04), .5), (4, rowx, 26, (.13, .23, .05), (.17, .13, .06), .8)):
        m = ok * (kind == k); row = .5 + .5 * np.cos((across + (wob * .12)) / step * math.tau); c = c * (1 - m[..., None]) + (np.array(ground, np.float32) + (np.array(crop, np.float32) - np.array(ground, np.float32)) * ss(.2, .75, row + (fine - .5) * .5)[..., None]) * (.86 + .28 * mid[..., None]) * m[..., None]; hgt = hgt * (1 - m) + (row * lift + grain * .2 + fine * .2) * m; field = np.maximum(field, m)
    hedge = (1 - ss(5, 12, np.abs(edge + wob * .3))) * ss(R + 60, R + 80, d) * (kind < 5) * (1 - ss(-70, -50, shore)); c = mixc(c, (.07, .11, .025), hedge * .5); G = G * (1 - field)
tidy("fields")
NP = int(26000 * AREA); _pp = rng.random((NP, 2)) * [W, H]; _pr = 1.0 + 2.6 * rng.random(NP) ** 3   # pebbles painted into colour and relief
_pd, _pi = cKDTree(_pp).query(np.stack([(xx + wob * .1).ravel(), (yy + wob * .1).ravel()], 1), workers=-1)
peb = (1 - ss(.7, 1.0, (_pd / _pr[_pi]).reshape(TY, TX))) * ss(.35, .6, mid) * (1 - field) * (.35 if T.get("snow") else 1); tone = (.75 + .5 * rng.random(NP))[_pi].reshape(TY, TX)
c = c + (np.array(T["pebble"], np.float32) * tone[..., None] - c) * (peb * .9)[..., None]; hgt = hgt + peb * .35
if T.get("litter"):   # fallen leaves gather under the trees
    q = np.zeros((TY, TX), np.float32)
    for t in LV["circles"]:
        if t["k"] == "tree": q = np.maximum(q, 1 - ss(t["r"] * .8, t["r"] * 2.1, np.hypot(xx - t["x"], yy - t["y"])))
    c = mixc(c, T["litter"], ss(.52, .6, fbm(170, 2)) * (q * .8 + .10)); c = mixc(c, (.55, .33, .05), ss(.60, .66, fbm(180, 2)) * (q * .8 + .06))
tidy("rock")
# rock wherever it is too steep for soil
crag = np.clip(ss(.62, .95, A.slope + (fine - .5) * .5), 0, 1) * (1 - ss(-70, -40, shore)); cc = T["crag"]
band = .5 + .5 * np.sin(A.E * 4.2 + mid * 4); rockc = np.array(cc[0], np.float32) * (.75 + .5 * fine[..., None]); rockc = mixc(rockc, cc[1], ss(.55, .9, band) * .8)
if len(cc) > 2: rockc = mixc(rockc, cc[2], ss(.62, .85, fbm(30, 4)) * .7)
if T.get("snow"): rockc = mixc(rockc, soil[1], ss(.52, .66, fbm(34, 4)))
c = c * (1 - crag[..., None]) + rockc * crag[..., None]; G = G * (1 - crag); hgt = hgt + crag * (np.abs(fbm(50, 4) - .5) * 1.6 - .3)
cr, _ = worley(900, 3); slab = np.zeros((TY, TX), np.float32)
for r in LV["rects"]:
    if r["k"] in ("hall", "block", "bunker", "farm", "barn", "adobe", "temple", "villa", "radar", "cabin", "port", "poarta", "zid", "quay"): slab = np.maximum(slab, A.rectmask(r, 34 if A.theme in ("uzina", "ruine") else 15, 5))
conc = np.array(T["slab"], np.float32) * (0.75 + .5 * mid[..., None]); cm = slab * (1 - .55 * ss(.6, .8, fine)); c = c + (conc - c) * cm[..., None]; G = G * (1 - slab)
if A.theme in ("uzina", "ruine"): c = mixc(c, (.07, .06, .05), slab * (1 - ss(0, 2.2, cr))); hgt = hgt - slab * (1 - ss(0, 2.5, cr)) * .5

tidy("water")
# water: colour by depth, foam along the shore
if LV.get("water"):
    w = ss(-3, 2, shore); depth = ss(4, LV["water"].get("deep", 150), shore + (mid - .5) * 40); wc = np.array(T["shallow"], np.float32) * (1 - depth[..., None]) + np.array(T["deep"], np.float32) * depth[..., None]
    if T.get("snow") and not T.get("thaw"):   # frozen over
        ice, _ = worley(110, 21, 60); ic2, _ = worley(420, 22, 40); wc = mixc(wc, (.70, .78, .84), (1 - ss(0, 3.2, ice)) * .85); wc = mixc(wc, (.55, .66, .74), (1 - ss(0, 1.8, ic2)) * .5); wc = mixc(wc, soil[1], ss(.52, .68, big * .4 + mid * .6) * .85); wave = ss(.5, .7, mid) * .5
    elif T.get("lava"):   # dark plates drifting on what glows between them, hottest in the middle
        pl, _ = worley(520, 21, 60); p2, _ = worley(2600, 22, 30); hot = 1 - ss(1, 13 + 10 * mid, pl); wc = mixc(wc, (.035, .022, .02), ss(3, 12, pl) * (1 - depth * .55) * .93); wc = mixc(wc, (1, .33, .03), (1 - ss(0, 5, p2)) * .35 + hot * .5); wc = mixc(wc, (1, .62, .13), hot ** 3 * (.35 + .5 * depth)); wave = ss(3, 12, pl) * .8
    else:
        wx = (xx * .35 + yy * .94 + (fbm(14, 3) - .5) * 120) / 24; wave = (.5 + .5 * np.sin(wx * math.tau)) * .35 + fbm(60, 3) * .65; wc = wc * (.86 + .3 * wave[..., None]); caust, _ = worley(1500, 23, 40); wc = mixc(wc, np.array(T["shallow"]) * 1.7, (1 - ss(0, 6, caust)) * (1 - depth) * .30)
        sea = 1 if T.get("beach") else .35
        for at, wide, much in ((3, 5, .85), (20, 4, .5), (42, 3.5, .28)): wc = mixc(wc, (.72, .76, .76), np.exp(-((shore + (fbm(24, 3) - .5) * 26 - at) / wide) ** 2) * much * sea * ss(.25, .6, fine * .5 + mid * .5))
    wet = ss(-34, -4, shore + wob) * (1 - w); c = c * (1 - .42 * wet[..., None] * (0 if T.get("snow") else 1)); c = mixc(c, (.62, .10, .012), np.exp(-((shore + 9 + wob * .8) / 9) ** 2) * (1 - w) * .75) if T.get("lava") else c; c = c * (1 - w[..., None]) + wc * w[..., None]; hgt = hgt * (1 - w) + wave * .6 * w; G = G * (1 - w)

# road
verge = (1 - ss(R + 4, R + 26, d + wob)) * dry; road = 1 - ss(R - 5, R + 1, d + wob * (.55 if T["road"] not in ("cobble",) else .12)); ruts = np.exp(-((np.abs(lat + wob * .5) - 24) / 9) ** 2); kind = T["road"]; along = arc[np.minimum(idx, len(arc) - 1)]
c = mixc(c, T["verge"], verge * (.55 + .45 * grain) * (.8 if kind != "ploughed" else 1)); relief = .55 + grain * .12 + fine * .1
if kind in ("asphalt", "ploughed"):
    rc = np.array([.115, .118, .122], np.float32) * (.72 + .5 * mid + .25 * (grain - .5) + .2 * fine)[..., None]; rc = mixc(rc, (.20, .195, .18), ss(.6, .85, big) * .5); rc = mixc(rc, (.05, .05, .05), ruts * .45 * (.5 + mid))
    dash = (np.mod(along, 70) < 34) & (np.abs(lat) < 2.2); rc = mixc(rc, (.50, .46, .34), dash * ss(.35, .6, fine) * .75); rc = mixc(rc, (.42, .40, .34), (np.abs(np.abs(lat) - 45) < 1.4) * ss(.45, .7, fine) * .5)
    crk, _ = worley(420, 5); ck = (1 - ss(0, 2.4, crk)) * ss(.35, .6, mid); rc = mixc(rc, (.02, .02, .02), ck * .85); rc = mixc(rc, (.075, .077, .08), ss(.70, .74, fbm(12, 2)) * .8); rc = mixc(rc, (.03, .03, .032), ss(.74, .9, fbm(26, 3)) * .6); relief = relief - ck * .6
    if kind == "asphalt": rc = mixc(rc, (.27, .22, .14), ss(R - 24, R, d) * ss(.35, .65, fine) * .7)
    else:   # wet tracks between packed snow and slush
        q = np.clip(1 - ruts * 1.25 + (fine - .5) * .9 + (mid - .5) * .7, 0, 1); q = ss(.38, .8, q); rc = mixc(rc * .75, (.50, .54, .60), q * .92); relief = relief + q * .45
elif kind == "dirt":
    rc = np.array([.30, .205, .115], np.float32) * (.74 + .42 * mid + .25 * fine)[..., None]; rc = mixc(rc, (.17, .11, .06), ruts * (.45 + .5 * mid)); rc = mixc(rc, (.42, .32, .20), ss(.55, .8, fine) * (1 - ruts) * .4); q = (1 - ss(5, 13, np.abs(lat + wob))) * ss(.35, .6, mid); rc = mixc(rc, (.13, .17, .04), q * .8)
    pud = ss(.74, .80, fbm(20, 3)) * ruts; rc = mixc(rc, (.10, .12, .13), pud * .8); relief = relief - ruts * .45 + q * .2
elif kind == "track":
    rc = np.array([.245, .145, .085], np.float32) * (.78 + .4 * mid + .2 * fine)[..., None]; rc = mixc(rc, (.15, .085, .048), ruts * .6); tread = (np.mod(along, 7) < 3.2) * ruts * ss(.4, .65, mid); rc = mixc(rc, (.10, .058, .033), tread * .5); rc = mixc(rc, soil[0], np.maximum(ss(.60, .85, fbm(14, 5)) * .55, ss(R - 16, R + 2, d + wob) * .6)); crk, _ = worley(700, 5, 18); ck = (1 - ss(0, 2.4, crk)) * ss(.5, .7, mid) * (1 - ruts); rc = mixc(rc, (.15, .08, .04), ck * .7); relief = relief - ruts * .4 - ck * .4
else:   # cobbles in curved rows, with a kerb
    u = lat / 9.5; row = np.floor(u + .5); vv = along / 12 + (row % 2) * .5; fu, fv = np.abs(u - row), np.abs(vv - np.floor(vv) - .5); stone = (1 - ss(.36, .48, fu)) * (1 - ss(.38, .48, fv)); hsh = np.random.default_rng(8).random((97, 211))[(row.astype(int)) % 97, np.floor(vv).astype(int) % 211]
    base = np.array([.33, .30, .255], np.float32) * (.66 + .62 * hsh + .2 * (fine - .5))[..., None]; rc = np.array([.12, .10, .075], np.float32) * (1 - stone[..., None]) + base * stone[..., None]; rc = mixc(rc, (.15, .135, .12), ruts * .4); rc = mixc(rc, soil[0], ss(.62, .8, mid) * .5); kerb = ss(R - 9, R - 7, d); rc = mixc(rc, np.array([.48, .44, .36]) * 1.0, kerb * (np.mod(along, 26) > 1.6) * .85); relief = .3 + stone * .45 + kerb * .3 + grain * .08
tidy("planks")
if LV.get("water"):   # planks where the road crosses water
    n = np.floor(along / 9.5); f = np.mod(along / 9.5, 1); pt = np.random.default_rng(6).random(4096)[n.astype(int) % 4096]; seam = 1 - ss(.03, .10, np.minimum(f, 1 - f)); pc = np.array([.30, .205, .12], np.float32) * (.65 + .6 * pt + .35 * (fbm(120, 2) - .5))[..., None]; pc = mixc(pc, (.03, .022, .015), seam * .9); pc = mixc(pc, (.14, .095, .06), ruts * .45)
    q = ss(-34, -31, shore - wob * 0); rc = rc * (1 - q[..., None]) + pc * q[..., None]; relief = relief * (1 - q) + (.7 - seam * .6 + pt * .15) * q; road = np.where(q > .5, 1 - ss(R - 2, R, d), road)
tidy("road")
c = c * (1 - road[..., None]) + rc * road[..., None]
if T.get("snow"): bank = np.exp(-((d + wob * .8 - R - 9) / 7.5) ** 2) * dry; c = mixc(c, (.70, .73, .78), bank * .8); hgt = hgt + bank * 1.1
for t in A.tunnels:   # the light fails on the way into a tunnel
    for i in t: q = np.hypot(xx - seg[i, 0], yy - seg[i, 1]); c = mixc(c, (.012, .012, .014), (1 - ss(20, 95, q)) * road * .93)
for x, y in LV["burns"]:
    q = np.hypot(xx - x, yy - y) + wob * 1.6; c = mixc(c, (.035, .03, .025), (1 - ss(6, 34, q)) * .8); hgt = hgt - (1 - ss(0, 22, q)) * .8
hgt = hgt * (1 - road) + road * relief + verge * (1 - road) * grain * .5; G = G * (1 - road)
tidy("colour")
srgb = np.clip(c, 0, 1); srgb = np.where(srgb < .0031308, srgb * 12.92, 1.055 * srgb ** (1 / 2.4) - .055)
Image.fromarray((srgb * 255).astype(np.uint8)).save(f"{OUT}/ground.png")
Image.fromarray((np.clip(hgt * .6 + .2, 0, 1) * 65535).astype(np.uint16)).save(f"{OUT}/height.png")
Image.fromarray((ss(-3, 3, shore) * (1 - road) * (0 if T.get("snow") and not T.get("thaw") or T.get("lava") else 255)).astype(np.uint8)).resize((W // 4, H // 4), 1).save(f"{OUT}/water.png")   # where the page lets waves glint
if "ground" in sys.argv: sys.exit()
spent_ = {"xx", "yy", "d", "idx", "lat", "wob", "mid", "fine", "grain", "big", "hgt", "srgb", "rc", "rockc", "wc", "pc", "along", "ruts", "verge", "peb", "tone", "_pp", "_pd", "_pi", "conc", "cm", "cr", "band", "wave", "caust", "wx", "depth", "wet", "crk", "ck", "ck0", "patch", "ph", "rip", "row", "rowx", "rowy", "u", "v", "iu", "iv", "edge", "ok", "kind", "stone", "hsh", "base", "fu", "fv", "vv", "seam", "pt", "tread", "dash", "q", "m", "n", "f"}
for k_ in spent_: globals().pop(k_, None)   # the big maps need the memory for the scene
for k_ in ("xx", "yy", "d", "idx", "lat", "wob", "over"): delattr(A, k_)

# ---------- scene (1 unit = 10 px, y up) ----------
import bpy, bmesh, kit, props
from kit import *
reset(); props.shared(); M = props.M
props.SNOWY[0] = bool(T.get("snow"))
if A.theme == "vulcan": M["snow"] = props.mat("ash", (.10, .09, .085), .97, 0, .3, scale=2)
if A.theme in ("munte", "toamna", "jungla", "mlastina"): M["snow"] = props.mat("moss", (.10, .15, .05), .95, 0, .5, edge=(.20, .25, .09), scale=4)   # what lies on the roofs
def P(x, y): return x / 10, (H - y) / 10
def sample(a, x, y): return A.at(a, x, y)
step = 5; nx, ny = W // step + 1, H // step + 1; gx, gy = np.meshgrid(np.linspace(0, W, nx), np.linspace(0, H, ny)); jx, jy = np.clip((gx * S).astype(int), 0, TX - 1), np.clip((gy * S).astype(int), 0, TY - 1)
me = bpy.data.meshes.new("ground"); me.vertices.add(nx * ny); me.vertices.foreach_set("co", np.stack([gx / 10, (H - gy) / 10, gaussian_filter(A.E, 1.5)[jy, jx]], -1).astype(np.float32).ravel())
i = np.arange(nx * ny).reshape(ny, nx); F = np.stack([i[1:, :-1], i[1:, 1:], i[:-1, 1:], i[:-1, :-1]], -1).reshape(-1, 4); me.loops.add(F.size); me.loops.foreach_set("vertex_index", F.astype(np.int32).ravel()); me.polygons.add(len(F)); me.polygons.foreach_set("loop_start", np.arange(0, F.size, 4, dtype=np.int32)); me.polygons.foreach_set("use_smooth", np.ones(len(F), bool)); me.update(calc_edges=True)
me.uv_layers.new(name="uv").data.foreach_set("uv", np.stack([gx.ravel()[F.ravel()] / W, 1 - gy.ravel()[F.ravel()] / H], -1).astype(np.float32).ravel()); g = bpy.data.objects.new("ground", me); bpy.context.collection.objects.link(g)
m = bpy.data.materials.new("ground"); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; b = N["Principled BSDF"]; b.inputs["Roughness"].default_value = .95; b.inputs["Specular IOR Level"].default_value = .15
def tex(f, cs):
    n = N.new("ShaderNodeTexImage"); n.image = bpy.data.images.load(os.path.abspath(f)); n.image.colorspace_settings.name = cs; n.extension = 'EXTEND'; return n
L.new(tex(f"{OUT}/ground.png", "sRGB").outputs[0], b.inputs["Base Color"])
bp = N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = .8; bp.inputs["Distance"].default_value = .9
L.new(tex(f"{OUT}/height.png", "Non-Color").outputs[0], bp.inputs["Height"]); L.new(bp.outputs[0], b.inputs["Normal"]); g.data.materials.append(m)

def soup(name, quads, cols, rough=.8):
    """One mesh from (n,k,3) polygons with a colour each."""
    n, k, _ = quads.shape; me = bpy.data.meshes.new(name)
    me.vertices.add(n * k); me.vertices.foreach_set("co", quads.astype(np.float32).ravel())
    me.loops.add(n * k); me.loops.foreach_set("vertex_index", np.arange(n * k, dtype=np.int32))
    me.polygons.add(n); me.polygons.foreach_set("loop_start", np.arange(0, n * k, k, dtype=np.int32))
    me.update(calc_edges=True)
    a = me.color_attributes.new("Col", 'FLOAT_COLOR', 'POINT'); a.data.foreach_set("color", np.repeat(np.concatenate([cols, np.ones((n, 1))], 1), k, 0).astype(np.float32).ravel())
    mt = bpy.data.materials.new(name); mt.use_nodes = True; nt = mt.node_tree; at = nt.nodes.new("ShaderNodeAttribute"); at.attribute_name = "Col"
    bs = nt.nodes["Principled BSDF"]; bs.inputs["Roughness"].default_value = rough; bs.inputs["Specular IOR Level"].default_value = .2; nt.links.new(at.outputs["Color"], bs.inputs["Base Color"])
    me.materials.append(mt); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); return o


# grass blades where the ground is grassy, taller ones on the crops
K = int(90000 * AREA); gx, gy = rng.random(K) * W, rng.random(K) * H; ix, iy = np.minimum((gx * S).astype(int), TX - 1), np.minimum((gy * S).astype(int), TY - 1)
keep = rng.random(K) < np.maximum(G[iy, ix] ** 1.5 * (.5 if T.get("snow") or T.get("ripples") else 1), field[iy, ix] * .55); gx, gy = gx[keep], gy[keep]; n = len(gx); B = 5
gx, gy, f0 = np.repeat(gx, B) / 10, H / 10 - np.repeat(gy, B) / 10, np.repeat(field[iy, ix][keep] > .5, B); n *= B
a = rng.random(n) * math.tau; ln = .35 + rng.random(n) * .65; lean = .35 + rng.random(n) * .6; w = .07
bx, by = gx + rng.normal(0, .16, n), gy + rng.normal(0, .16, n); ca, sa = np.cos(a), np.sin(a); jy, jx = np.clip(((H - by * 10) * S).astype(int), 0, TY - 1), np.clip((bx * 10 * S).astype(int), 0, TX - 1); gz = A.E[jy, jx]
q = np.stack([np.stack([bx - sa * w, by + ca * w, gz], 1), np.stack([bx + sa * w, by - ca * w, gz], 1), np.stack([bx + ca * ln * lean, by + sa * ln * lean, gz + ln * .8], 1)], 1)
t = rng.random((n, 1)); gc = np.array(T["blades"][0]) * (1 - t) + np.array(T["blades"][1]) * t; gc = np.where(f0[:, None], c[jy, jx] * 1.15, gc)
if n: soup("grass", q, gc * (.7 + .5 * rng.random((n, 1))))

def leaves(cx, cy, z, R, n, base, alt, size, blobs):
    P0 = []; 
    for _ in range(blobs):
        ang, rr = rng.random() * math.tau, R * .72 * math.sqrt(rng.random()); P0.append((math.cos(ang) * rr, math.sin(ang) * rr, (1 - (rr / R) ** 2) * R * .55, R * (.28 + .16 * rng.random())))
    P0 = np.array(P0); k = rng.integers(0, blobs, n); v = rng.normal(size=(n, 3)); v /= np.linalg.norm(v, axis=1)[:, None]; v[:, 2] = np.abs(v[:, 2]) * 1.0 - .15
    c0 = P0[k, :3] + v * (P0[k, 3] * (.75 + .3 * rng.random(n)))[:, None] + [cx, cy, z]
    nr = v + rng.normal(0, .45, (n, 3)); nr /= np.linalg.norm(nr, axis=1)[:, None]; u = np.cross(nr, rng.normal(size=(n, 3))); u /= np.linalg.norm(u, axis=1)[:, None]; w2 = np.cross(nr, u)
    s = (size * (.7 + .6 * rng.random(n)))[:, None]; quad = np.stack([c0 - u * s, c0 + w2 * s * .5, c0 + u * s, c0 - w2 * s * .5], 1)
    t = np.clip(rng.random((n, 1)) * .7 + (k[:, None] % 3) * .15, 0, 1); return quad, (np.array(base) * (1 - t) + np.array(alt) * t) * (.75 + .5 * rng.random((n, 1)))
def fan(cx, cy, z, dirs, lift, L, width, droop, n, base, alt):
    """Feathered fronds or boughs: n pairs of leaflets along each direction."""
    a = np.repeat(np.asarray(dirs), n * 2); t = np.tile(np.repeat((np.arange(n) + .6) / n, 2), len(dirs)); side = np.tile([1, -1], n * len(dirs)); LL = np.repeat(np.broadcast_to(L, len(dirs)), n * 2)
    r = LL * t; x, y, h = cx + np.cos(a) * r, cy + np.sin(a) * r, z + lift * np.sin(t * 2.2) - droop * t ** 2; wd = width * (np.sin(np.clip(t * .9 + .12, 0, 1) * math.pi) ** .7) * (.85 + .3 * rng.random(len(a))); b = a + side * (1.05 - .35 * t); ex, ey = x + np.cos(b) * wd, y + np.sin(b) * wd; k = LL / n * .62
    q = np.stack([np.stack([x - np.cos(a) * k, y - np.sin(a) * k, h], 1), np.stack([x + np.cos(a) * k, y + np.sin(a) * k, h], 1), np.stack([ex + np.cos(a) * k * .5, ey + np.sin(a) * k * .5, h - wd * .35], 1), np.stack([ex, ey, h - wd * .4], 1)], 1)
    u = np.clip(rng.random((len(a), 1)) * .8 + .2 * t[:, None], 0, 1); return q, (np.array(base) * (1 - u) + np.array(alt) * u) * (.75 + .5 * rng.random((len(a), 1)))
trees = []; PAL = T["leaves"]; bark = paint("bark", (.12, .08, .05), .95, 0, 0); palmbark = paint("palmbark", (.30, .21, .13), .95, 0, .4, scale=6)
for i, t in enumerate(x for x in LV["circles"] if x["k"] in ("tree", "palm", "pine")):
    x, y = P(t["x"], t["y"]); r = t["r"] / 10; kit.Z = z0 = float(sample(A.E, t["x"], t["y"]))
    if t["k"] == "tree": q, cl = leaves(x, y, z0 + r * .75, r, int(330 * r * r), *PAL[[0, 1, 0, 2, 1, 3][i % 6] % len(PAL)], .24, 16); trees.append(soup(f"tree{i}", q, cl)); rod((x, y, 0), (x + .2, y, r), .45, bark)
    elif t["k"] == "palm":
        lean_ = rng.random() * math.tau; px = [(x + math.cos(lean_) * 1.6 * (1 - k / 4) ** 2, y + math.sin(lean_) * 1.6 * (1 - k / 4) ** 2, k * 2.1) for k in range(5)]
        for k in range(4): rod(px[k], px[k + 1], .42 - k * .05, palmbark, seg=12)
        n = 13; parts = [fan(x, y, z0 + 8.4 + o, np.arange(n) * math.tau / n + rng.normal(0, .12, n) + o, 1.1, r * k * (.88 + .24 * rng.random(n)), .85, dr, 22, bs, al) for o, k, dr, bs, al in ((0, 1, 3.4, (.055, .12, .03), (.17, .25, .06)), (.25, .72, 1.4, (.08, .16, .035), (.24, .32, .09)))]
        trees.append(soup(f"tree{i}", np.concatenate([p[0] for p in parts]), np.concatenate([p[1] for p in parts])))
        for k in range(5): ball(x + rng.normal(0, .3), y + rng.normal(0, .3), 8, .26, M["wood"])
    else:
        parts = []; hi = r * 2.6; rod((x, y, 0), (x, y, hi * .5), .4, bark); lay = 9
        for k in range(lay):
            f = k / lay; n = int(15 - 8 * f); q, cl = fan(x, y, z0 + 1 + hi * f, np.arange(n) * math.tau / n + rng.random() * 6, .25, r * (1 - f) ** .85 * (.85 + .3 * rng.random(n)), .75 * (1 - f * .6), 1.0 * (1 - f * .5), 12, *PAL[0]); snowy = np.zeros((len(q), 1), bool) if not T.get("snow") else np.repeat(rng.random(len(q) // 4 + 1), 4)[:len(q), None] < .42 + .3 * f; parts.append((q, np.where(snowy, np.array([.66, .70, .77]) * (.85 + .2 * rng.random((len(q), 1))), cl)))
        trees.append(soup(f"tree{i}", np.concatenate([p[0] for p in parts]), np.concatenate([p[1] for p in parts])))
bq, bc = [], []   # bushes hug walls and road edges
for _ in range(int({"sat": 210, "desert": 260, "iarna": 170, "coasta": 230, "jungla": 420, "mlastina": 300, "rosu": 230, "fiord": 170, "toamna": 190}.get(A.theme, 150) * AREA)):
    x, y = rng.random() * W, rng.random() * H
    if A.tree.query([x, y])[0] < R + 22 or sample(field, x, y) > .1 or sample(shore, x, y) > -45 or sample(slab, x, y) > .3 or sample(crag, x, y) > .3: continue
    if sample(G, x, y) < .35 and not (A.theme in ("desert", "iarna", "rosu", "fiord", "ruine") and rng.random() < .4): continue
    px_, py_ = P(x, y); q, cl = leaves(px_, py_, float(sample(A.E, x, y)) + .1, .6 + rng.random() * .9, 240, *T["bush"][int(rng.integers(0, len(T["bush"])))], .16, 5); bq.append(q); bc.append(cl)
if T.get("fields"):   # hedgerows between the fields
    hy, hx = np.nonzero((hedge > .9)); pick = rng.choice(len(hx), int(420 * AREA))
    for x, y in zip(hx[pick] / S, hy[pick] / S):
        if sample(slab, x, y) > .1 or sample(A.slope, x, y) > .6 or any(math.hypot(x - o["x"], y - o["y"]) < o["r"] for o in LV["circles"]): continue
        px_, py_ = P(x, y); q, cl = leaves(px_, py_, float(sample(A.E, x, y)) + .1, .6 + rng.random() * .6, 170, *T["bush"][0], .16, 4); bq.append(q); bc.append(cl)
if bq: soup("bush", np.concatenate(bq), np.concatenate(bc))

# rocks: displaced icospheres
rk = paint("rock", T["rock"], .95, 0, .5, tuple(min(1, v * 1.5) for v in T["rock"]), 1.2, .6)
def rock(x, y, r, z=0, cap=False):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=3 if r > .5 else 1, radius=r); o = kit._add(bm, None, (x, y, z))
    f = rng.normal(size=(7, 3)); f /= np.linalg.norm(f, axis=1)[:, None]; cut = .62 + .3 * rng.random(7)
    for v in o.data.vertices:
        c_ = np.array(v.co) / r
        for nn, k in zip(f, cut):
            e = c_ @ nn - k
            if e > 0: c_ = c_ - nn * e
        v.co = c_ * r
    o.scale = (1, .75 + .4 * rng.random(), .7); o.rotation_euler = (0, 0, rng.random() * 6); o.data.materials.append(rk)
    if cap: b = ball(x + r * .05, y + r * .05, z + r * .2, r * .74, M["snow"], 1, .85, .62)
def ground(x, y): kit.Z = float(sample(A.E, x, y))
for c_ in LV["circles"]:
    if c_["k"] != "rock": continue
    x, y = P(c_["x"], c_["y"]); r = c_["r"] / 10; ground(c_["x"], c_["y"]); rock(x, y, r * .8, r * .2, T.get("snow"))
    for _ in range(16): a = rng.random() * math.tau; e = r * (.7 + rng.random() * .7); rock(x + math.cos(a) * e, y + math.sin(a) * e, .15 + rng.random() * .5)
for _ in range(int(420 * arc[-1] / 4300)):   # rubble along the verge
    i = int(rng.integers(0, len(seg))); s = (R + 6 + abs(rng.normal(0, 14))) * random.choice((-1, 1)); x, y = seg[i, 0] - tang[i, 1] * s, seg[i, 1] + tang[i, 0] * s
    if 0 < x < W and 0 < y < H and A.tree.query([x, y])[0] > R + 3 and sample(shore, x, y) < -30: ground(x, y); rock(*P(x, y), .08 + rng.random() ** 3 * .45)
cy, cx = np.nonzero(crag[::6, ::6] > .6)   # scree at the foot of the cliffs
for i in rng.choice(len(cx), min(len(cx), int(260 * AREA)), replace=False) if len(cx) else ():
    x, y = cx[i] * 6 / S + rng.normal(0, 12), cy[i] * 6 / S + rng.normal(0, 12)
    if 0 < x < W and 0 < y < H and A.tree.query([x, y])[0] > R + 10: ground(x, y); rock(*P(x, y), .2 + rng.random() ** 2 * 1.0)

# ---------- buildings ----------
for r in LV["rects"]:
    if r["k"] in AFLOAT: kit.Z = -LV["water"].get("drop", 2.5) + (.6 if r["k"] == "boat" else 1.5)
    elif r["k"] in ("port", "quay"): kit.Z = 0   # half on land, half in the water
    else: ground(r["x"], r["y"])
    props.RECTS[r["k"]](props.Site(*P(r["x"], r["y"]), -r["rot"], r["w"] / 10, r["h"] / 10, r), rng)
for c_ in LV["circles"]:
    if c_["k"] in props.ROUND: ground(c_["x"], c_["y"]); props.ROUND[c_["k"]](*P(c_["x"], c_["y"]), c_["r"] / 10, rng)
kit.Z = 0; wall, metal, haz, wood = M["wall"], M["metal"], M["hazard"], M["wood"]
def along_(i, off): return P(seg[i, 0] - tang[i, 1] * off, seg[i, 1] + tang[i, 0] * off)
def ati(x, y): return int(A.tree.query([x, y])[1])
for a0, a1, s in LV["barriers"]:
    i0, i1 = sorted((ati(*a0), ati(*a1)))
    u = arc[i0]
    while u < arc[i1]:
        i = int(np.searchsorted(arc, u)); x, y = along_(i, s * (R + 10)); an = -math.atan2(tang[i, 1], tang[i, 0]); u += 31
        if rng.random() < .13: continue
        box(x, y, 0, 2.8, .8, .5, wall, an + rng.normal(0, .04), .1); box(x, y, .5, 2.8, .4, .8, wall, an, .08)
if LV.get("water"):   # railings and piles where the road is a bridge
    u = 0; prev = None
    while u < arc[-1]:
        i = int(np.searchsorted(arc, u)); u += 24; x, y = seg[i]
        if not (0 < x < W and 0 < y < H) or sample(shore, x, y) < -36 or not A.keep[i]: prev = None; continue
        now = [along_(i, q * (R + 1)) for q in (-1, 1)]
        for k, q in enumerate(now):
            rod((*q, -3), (*q, 1.5), .22, wood, seg=10)
            if prev: [rod((*prev[k], h_), (*q, h_), .11, wood, seg=8) for h_ in (.8, 1.4)]; rod((*prev[k], -.1), (*q, -.1), .3, wood, seg=8)
        prev = now
for px_, off in LV["lamps"]:   # lamp posts: long shadows
    i = ati(*px_); x, y = along_(i, off * (R + 20)); x2, y2 = along_(i, off * (R - 14)); cyl(x, y, 0, .4, .5, wall, 8); rod((x, y, 0), (x, y, 13), .16, metal); rod((x, y, 13), (x2, y2, 13.4), .11, metal); box(x2, y2, 13.2, 1.1, .5, .22, metal, 0)
for t in A.tunnels:   # portals: walls beside the last stretch of road, a facade, and a concrete roof that runs into the mountain
    for i, way in zip(t, (1, -1)):
        tx, ty = tang[i] * way; an = -math.atan2(ty, tx); x0, y0 = seg[i]; at_ = lambda f, l: P(x0 + tx * f - ty * l, y0 + ty * f + tx * l)
        box(*at_(62, 0), 7.2, 12.8, (R + 34) / 5, 1.2, wall, an, .15); box(*at_(8, 0), 8.0, 2.6, (R + 44) / 5, 1.5, wall, an, .2); box(*at_(8, 0), 9.5, 1.5, (R + 38) / 5, .12, metal, an, .03)
        for k in range(-3, 4): box(*at_(8, k * 25), 9.62, 1.5, 1.2, .06, haz if k % 2 else M["dark"], an, 0)
        for k in range(4): box(*at_(32 + k * 26, 0), 8.4, .5, (R + 30) / 5, .35, wall, an, .08)
        for l in (-1, 1):
            box(*at_(62, l * (R + 26)), 0, 12.8, 1.8, 8, wall, an, .12); box(*at_(8, l * (R + 32)), 0, 3.4, 3.2, 10.4, wall, an, .25)
            for k in range(4): box(*at_(-24 - k * 30, l * (R + 20)), 0, 3.0, 1.3, 6.6 - k * 1.45, wall, an, .12)
            cyl(*at_(8, l * (R + 32)), 10.4, .55, .5, M["hazard"], 16)
i = ati(*LV["gate"])   # gate the player defends
trees += props.ROOFED
for s in () if any(r["k"] in ("port", "poarta") for r in LV["rects"]) else (-1, 1): x, y = along_(i, s * (R + 20)); box(x, y, 0, 4.2, 3.4, 9, wall, 0, .3); box(x, y, 9, 3, 2.3, .4, M["snow"] if T.get("snow") else metal, 0, .1); [box(x + d_, y, 9.4, .5, 2.2, .05, haz, .5) for d_ in (-.8, .3)]

# ---------- renders ----------
SUN = (math.radians(38), math.radians(142))   # light from upper left, shadows to lower right
setup(SPP, False); world(*T["sky"]); sun(*SUN, T["sun"][0], .6, T["sun"][1]); camera(W / 20, H / 20, W / 10, RX, RY); s = bpy.context.scene; s.cycles.max_bounces = 3

def tiled(path):
    """Renders the frame in 2560-wide pieces and joins them."""
    r = s.render; nx, ny = math.ceil(RX / 2560), math.ceil(RY / 1440)
    if nx * ny == 1: return render(path)
    full = Image.new("RGBA", (RX, RY)); r.use_border = r.use_crop_to_border = True
    for j in range(ny):
        for i in range(nx):
            r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = i / nx, (i + 1) / nx, 1 - (j + 1) / ny, 1 - j / ny
            render(f"{path}.part.png"); full.paste(Image.open(f"{path}.part.png"), (RX * i // nx, RY * j // ny)); print("tile", path, i, j, flush=True)
    r.use_border = r.use_crop_to_border = False; os.remove(f"{path}.part.png"); full.save(path)
for bag in (globals(), A.__dict__):   # the painting arrays are no longer needed and take gigabytes on big maps
    for k in [k for k, v in bag.items() if isinstance(v, np.ndarray) and v.nbytes > 2e7]: del bag[k]
if MODE == "piese":   # for the editor: props alone, with the shadows they throw on bare ground
    for o in bpy.data.objects:
        if o.name.startswith(("grass", "bush")): o.hide_render = True
    g.is_shadow_catcher = True; s.render.film_transparent = True; tiled(f"{OUT}/piese.png"); g.hide_render = True
    for o in bpy.data.objects:
        if o.type == 'MESH' and o not in trees: o.visible_camera = False
    tiled(f"{OUT}/coroane.png"); sys.exit()
tiled(f"{OUT}/map.png")
if len(sys.argv) <= 5:
    for o in bpy.data.objects:
        if o.type == 'MESH' and o not in trees: o.visible_camera = False
    s.render.film_transparent = True; tiled(f"{OUT}/canopy.png")
    for o in bpy.data.objects: 
        if o.type == 'MESH': o.visible_camera = o is g
    for o in bpy.data.objects:
        if o.name.startswith(("grass", "bush")): o.hide_render = True
    wm = bpy.data.materials.new("white"); g.data.materials.clear(); g.data.materials.append(wm); s.world.node_tree.nodes[0].inputs[1].default_value = 0
    for n_ in s.world.node_tree.nodes:
        if n_.type == 'BACKGROUND': n_.inputs[1].default_value = 0
    s.render.film_transparent = False; s.view_settings.view_transform = 'Raw'; s.render.resolution_x, s.render.resolution_y = W // 4, H // 4; s.cycles.samples = 16; render(f"{OUT}/shadow.png")
    if A.tunnels:   # whatever drives through is covered by the picture of the mountain itself
        k = RX / W; top = Image.open(f"{OUT}/canopy.png").convert("RGBA"); base = Image.open(f"{OUT}/map.png").convert("RGB"); mask = Image.new("L", top.size)
        dr = ImageDraw.Draw(mask)
        for a, b in A.tunnels:
            ln = seg[a:b + 1]; left = np.stack([ln[:, 0] - tang[a:b + 1, 1] * (R + 30), ln[:, 1] + tang[a:b + 1, 0] * (R + 30)], 1); right = 2 * ln - left
            for q in range(len(ln) - 1): dr.polygon([tuple(p * k) for p in (left[q], left[q + 1], right[q + 1], right[q])], fill=255, outline=255)
        al = top.getchannel("A"); top = Image.composite(base, top.convert("RGB"), mask).convert("RGBA"); top.putalpha(ImageChops.lighter(al, mask)); top.save(f"{OUT}/canopy.png")
