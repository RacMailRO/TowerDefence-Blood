"""What shines at night: street lamps, windows, lava. Writes harti/<map>/night.webp, and with --stalpi also draws the lamp posts and
the roof windows into the tree-top picture (once, right after harti.py made it).
usage: noapte.py dist_dir [--stalpi] name=level.json..."""
import sys, os, json, math, re
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter, zoom
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from terrain import ways, walk
Image.MAX_IMAGE_PIXELS = None
TOP = 3.0   # the picture holds sqrt(light / TOP); web/render.js undoes it
LAMP, WINDOW, COOL, FIRE = (1., .76, .44), (1., .62, .26), (.72, .86, 1.), (1., .42, .12)
# The parts of each house that have windows, as fractions of its box: middle, size, and whether its pitched roof has windows too.
HOUSES = {"farm": [(-.17, .18, .62, .50, 1), (-.30, -.16, .24, .50, 0)], "barn": [(0, 0, .90, .80, 1)], "cabin": [(-.04, .06, .78, .66, 1)], "block": [(0, 0, 1, 1, 0)], "hall": [(0, 0, 1, 1, 0)],
    "adobe": [(-.20, .06, .56, .80, 0), (.28, .20, .40, .52, 0), (.24, -.27, .30, .36, 0)], "radar": [(-.14, 0, .70, .90, 0), (.36, 0, .24, .46, 0)], "villa": [(-.06, .12, .80, .56, 1), (.14, -.20, .30, .50, 0)], "dome": [(-.16, 0, .62, .84, 0), (.28, -.10, .36, .60, 0)], "bunker": [(0, 0, 1, 1, 0)]}

def lamps(LV):
    """Along every road, by turns left and right: those the picture already has, and new ones between them. Gives (foot, head, new)."""
    R, W, H = LV["road_half"], LV["w"], LV["h"]; roads = [walk(p) for p in ways(LV)]; seg = np.concatenate(roads); tang = np.concatenate([np.gradient(r, axis=0) for r in roads]); tang /= np.hypot(*tang.T)[:, None]
    out = []; spot = lambda i, s: ((seg[i] + np.array([-tang[i, 1], tang[i, 0]]) * s * (R + 20)), (seg[i] + np.array([-tang[i, 1], tang[i, 0]]) * s * (R - 14)))
    for p, off in LV["lamps"]: out.append((*spot(int(np.argmin(np.hypot(*(seg - np.array(p)).T))), off), False))
    main = roads[0]; dark = np.zeros(len(main), bool)
    for t in LV.get("tunnels", []): a, b = sorted(int(np.argmin(np.hypot(*(main - np.array(p)).T))) for p in t); dark[max(0, a - 12):b + 12] = True
    hidden = main[dark]; gap = 420 if LV.get("theme") in ("desert", "vulcan") else 330
    boxes = [(r["x"], r["y"], math.hypot(r["w"], r["h"]) / 2) for r in LV["rects"]] + [(c["x"], c["y"], c["r"] * .8) for c in LV["circles"]]
    at = 0; side = 1
    for r in roads:
        arc = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(r, axis=0).T))]); u = 150
        while u < arc[-1]:
            i = at + int(np.searchsorted(arc, u)); u += 30
            for s in (side, -side):
                foot, head = spot(i, s)
                if not (30 < foot[0] < W - 30 and 30 < foot[1] < H - 30): continue
                if len(hidden) and np.hypot(*(hidden - seg[i]).T).min() < R + 20: continue
                if np.hypot(*(seg - foot).T).min() < R + 12: continue   # never on another road
                if any(math.hypot(foot[0] - x, foot[1] - y) < k * .8 + 6 for x, y, k in boxes): continue
                if any(math.hypot(*(head - q[1])) < gap * .78 for q in out): continue
                out.append((foot, head, True)); side = -s; u += gap - 30; break
        at += len(r)
    return out

def houses(LV, rnd):
    """Every lit window as (x, y, direction it faces, width), and every window in a roof as (x, y, turn)."""
    out, roof = [], []
    for r in LV["rects"]:
        k = "dome" if r["k"] == "villa" and r.get("c") == 1 else r["k"]
        if k not in HOUSES: continue
        co, si = math.cos(r["rot"]), math.sin(r["rot"]); place = lambda u, v: (r["x"] + u * co - v * si, r["y"] + u * si + v * co)
        for pu, pv, pw, ph, pitched in HOUSES[k]:
            cu, cv, a, b = pu * r["w"], -pv * r["h"], pw * r["w"] / 2, ph * r["h"] / 2; over = 8 if pitched or k == "farm" else 1
            for ax, L, far in ((0, a, b), (1, b, a)):
                n = max(1, int(L * 2 / (46 if k != "bunker" else 90)))
                for s in (-1, 1):
                    for i in range(n):
                        if rnd.random() > (.72 if k not in ("bunker", "hall") else .4): continue
                        t = ((i + .5) / n - .5) * 2 * L * .84; u, v = (t, s * (far + over)) if ax == 0 else (s * (far + over), t)
                        x, y = place(cu + u, cv + v); out.append((x, y, r["rot"] + (math.pi / 2 * s if ax == 0 else (0 if s > 0 else math.pi)), 11))
            if pitched:
                for s in (-1, 1):
                    n = max(1, int(a / 34))
                    for i in range(n):
                        if rnd.random() < .7: roof.append((*place(cu + ((i + .5) / n - .5) * 1.5 * a, cv + s * b * .5), r["rot"]))
            if k == "block":
                for u in (0, .22): roof.append((*place(u * r["w"], -.2 * r["h"]), r["rot"]))
    return out, roof

def night(LV, D, posts, wins, roof):
    W, H = LV["w"], LV["h"]; q = max(2, W / 1920); w, h = int(W / q), int(H / q); L = np.zeros((h, w, 3), np.float32); cold = LV.get("theme") in ("iarna", "munte")
    def patch(x, y, r):
        x0, x1, y0, y1 = max(0, int((x - r) / q)), min(w, int((x + r) / q) + 1), max(0, int((y - r) / q)), min(h, int((y + r) / q) + 1)
        if x1 <= x0 or y1 <= y0: return None
        yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32) * q; return slice(y0, y1), slice(x0, x1), xx - x, yy - y
    def pool(x, y, r, core, power, ink, walls=()):
        g = patch(x, y, r)
        if g is None: return
        ys, xs, dx, dy = g; d = np.hypot(dx, dy); a = power / (1 + (d / core) ** 2) ** 1.25 * np.clip(1 - d / r, 0, 1) ** .7
        for b in walls:   # a house keeps the light from what is behind it
            if math.hypot(b["x"] - x, b["y"] - y) > r + math.hypot(b["w"], b["h"]) / 2: continue
            co, si = math.cos(b["rot"]), math.sin(b["rot"]); lx, ly = x - b["x"], y - b["y"]; ou, ov = lx * co + ly * si, -lx * si + ly * co; du, dv = dx * co + dy * si, -dx * si + dy * co; hu, hv = b["w"] * .44, b["h"] * .40
            with np.errstate(divide="ignore", invalid="ignore"):
                t1, t2, t3, t4 = (-hu - ou) / du, (hu - ou) / du, (-hv - ov) / dv, (hv - ov) / dv
            near = np.maximum(np.minimum(t1, t2), np.minimum(t3, t4)); off = np.minimum(np.maximum(t1, t2), np.maximum(t3, t4)); hit = (near < off) & (off > 0) & (near < 1)
            a = a * (1 - .78 * gaussian_filter(hit.astype(np.float32), 5 / q))
        L[ys, xs] += a[..., None] * np.array(ink, np.float32)
    solid = [r for r in LV["rects"] if r["k"] in HOUSES or r["k"] == "cont"]
    for foot, head, _ in posts: pool(*head, 250, 74, 1.25, COOL if LV.get("theme") == "uzina" else LAMP, solid); pool(*head, 16, 5, 3.6, (1., .92, .75))
    for x, y, a, wide in wins:   # light falls out of a window and spreads
        g = patch(x, y, 100)
        if g is None: continue
        ys, xs, dx, dy = g; out = dx * math.cos(a) + dy * math.sin(a); side = -dx * math.sin(a) + dy * math.cos(a); k = wide * .5 + np.clip(out, 0, None) * .42
        spill = np.exp(-(side / k) ** 4) * np.clip(1 - out / 88, 0, 1) ** 1.6 * np.clip(out / 3 + 1, 0, 1) * 1.6 * (wide * .5 / k) ** .45
        pane = (np.abs(out) < 2.4) & (np.abs(side) < wide * .5); L[ys, xs] += (spill + pane * 1.6)[..., None] * np.array(WINDOW, np.float32)
    for x, y, a in roof:
        g = patch(x, y, 26); 
        if g is None: continue
        ys, xs, dx, dy = g; u, v = np.abs(dx * math.cos(a) + dy * math.sin(a)), np.abs(-dx * math.sin(a) + dy * math.cos(a)); pane = np.clip(7.5 - u, 0, 1) * np.clip(5.5 - v, 0, 1) * (np.clip(u - .4, 0, 1) * .5 + .5)
        L[ys, xs] += (pane * 2.5 + .28 * np.exp(-(dx * dx + dy * dy) / 150))[..., None] * np.array(WINDOW, np.float32)
    for r in LV["rects"]:
        co, si = math.cos(r["rot"]), math.sin(r["rot"])
        if r["k"] == "tent": pool(r["x"], r["y"], 120, 40, 1.0, WINDOW)
        elif r["k"] == "kiosk": pool(r["x"], r["y"], 130, 46, .9, LAMP)
        elif r["k"] == "temple": [pool(r["x"] + (u * co - v * si) * .42, r["y"] + (u * si + v * co) * .42, 130, 26, 1.6, FIRE) for u, v in ((r["w"], r["h"]), (-r["w"], -r["h"]))]
        elif r["k"] == "hall": u, v = r["w"] * .22, r["h"] * .12; pool(r["x"] + u * co - v * si, r["y"] + u * si + v * co, 90, 30, 1.9, FIRE)
        elif r["k"] in ("port", "poarta"):   # floodlights at the corners and at the way in, red lamps on the towers
            at = lambda u, v: (r["x"] + u * r["w"] * co - v * r["h"] * si, r["y"] + u * r["w"] * si + v * r["h"] * co); big = r["k"] == "port"
            for v in (-.42, 0, .42) if big else (-.3, .3): pool(*at(-.62 if big else -.9, v), 170, 46, 1.4, COOL)
            for u, v in ((.1, .3), (.1, -.3)) if big else (): pool(*at(u, v), 130, 40, .8, COOL)
            for u, v in ((-.48, -.47), (-.48, .47), (.48, -.47), (.48, .47)) if big else (): pool(*at(u, v), 60, 12, 2.2, (1., .10, .05))
        elif r["k"] == "quay" and r["c"] in (0, 2): pool(r["x"], r["y"], 130, 30, 1.0, COOL)
        elif r["k"] == "boat": pool(r["x"], r["y"], 60, 12, .9, LAMP)
        elif r["k"] == "pier": [pool(r["x"] + s * r["w"] * .4 * co, r["y"] + s * r["w"] * .4 * si, 110, 24, 1.1, LAMP) for s in (-1, 1)]
    for c in LV["circles"]:
        if c["k"] == "light": pool(c["x"], c["y"], 520, 90, 1.7, (1., .93, .75)); pool(c["x"], c["y"], 30, 12, 4, (1., .95, .8))
    if LV.get("theme") == "vulcan":   # lava shines by itself and on its banks
        m = np.asarray(Image.open(f"{D}/map-mic.webp").convert("RGB").resize((w, h), Image.BOX)).astype(np.float32) / 255; hot = np.clip((m[..., 0] - .5) * 3, 0, 1) * np.clip((m[..., 0] - m[..., 2] - .42) * 4, 0, 1)
        hot = gaussian_filter(hot, 1.2) * (gaussian_filter(hot, 14 / q * 2) > .16); L += (hot * 1.5)[..., None] * np.array((1., .95, .9), np.float32) + (np.clip(gaussian_filter(hot, 50 / q) * 1.3, 0, 1) * .8 + gaussian_filter(hot, 130 / q) * .4)[..., None] * np.array(FIRE, np.float32)
    a = np.sqrt(np.clip(L / TOP, 0, 1)); Image.fromarray((a * 255 + .5).astype(np.uint8)).save(f"{D}/night.webp", quality=82, method=6)

def draw_posts(LV, D, posts, roof):
    c = Image.open(f"{D}/canopy.webp").convert("RGBA"); k = c.width / LV["w"]; S = 3
    def stamp(x, y, r, paint):
        n = int(2 * r * k); x0, y0 = int(x * k) - n // 2, int(y * k) - n // 2; t = Image.new("RGBA", (n * S, n * S)); g = ImageDraw.Draw(t); f = lambda X, Y: ((X * k - x0) * S, (Y * k - y0) * S); paint(g, f, k * S)
        t = t.resize((n, n), Image.LANCZOS); bx = (max(0, x0), max(0, y0), min(c.width, x0 + n), min(c.height, y0 + n)); t = t.crop((bx[0] - x0, bx[1] - y0, bx[2] - x0, bx[3] - y0)); c.alpha_composite(t, bx[:2])
    for x, y, a in roof:
        def pane(g, f, s):
            at = lambda u, v: f(x + u * math.cos(a) - v * math.sin(a), y + u * math.sin(a) + v * math.cos(a)); quad = lambda u, v: [at(-u, -v), at(u, -v), at(u, v), at(-u, v)]
            g.polygon(quad(9.2, 7.2), fill=(196, 188, 170, 255)); g.polygon(quad(7.5, 5.5), fill=(44, 60, 74, 255)); g.line([at(0, -5.5), at(0, 5.5)], fill=(196, 188, 170, 255), width=int(1.2 * s)); g.polygon([at(-6.5, -4.5), at(-2.5, -4.5), at(-5, 4.5), at(-6.5, 4.5)], fill=(120, 146, 162, 255))
        stamp(x, y, 16, pane)
    for foot, head, new in posts:
        if not new: continue
        def post(g, f, s):
            d = np.array((92., 72.)); arm = head - foot; n = arm / np.hypot(*arm); m = np.array((-n[1], n[0]))
            g.line([f(*foot), f(*(foot + d))], fill=(0, 0, 0, 92), width=int(3 * s)); g.line([f(*(foot + d)), f(*(head + d))], fill=(0, 0, 0, 80), width=int(2.4 * s))
            for q, r, i in ((foot, 5.2, (74, 74, 70)), (foot, 3.2, (128, 130, 126))): X, Y = f(*q); g.ellipse([X - r * s, Y - r * s, X + r * s, Y + r * s], fill=(*i, 255))
            g.line([f(*foot), f(*head)], fill=(88, 92, 90, 255), width=int(2.6 * s)); g.line([f(*(foot - m * .7)), f(*(head - m * .7))], fill=(150, 153, 148, 255), width=int(1 * s))
            g.polygon([f(*(head + n * u + m * v)) for u, v in ((-7, -3.2), (6, -3.2), (6, 3.2), (-7, 3.2))], fill=(112, 116, 114, 255)); g.polygon([f(*(head + n * u + m * v)) for u, v in ((-5, -2), (4, -2), (4, 1), (-5, 1))], fill=(186, 188, 180, 255))
        stamp(*foot, 150, post)
    c.save(f"{D}/canopy.webp", quality=88, method=6); w = min(c.width * 3 // 4, 3840); c.resize((w, w * c.height // c.width), 1).save(f"{D}/canopy-mic.webp", quality=82, method=6)

args = [a for a in sys.argv[2:] if a != "--stalpi"]
for name, file in (a.split("=") for a in args):
    LV = json.load(open(file)); D = f"{sys.argv[1]}/harti/{name}"; LV.setdefault("rects", []); rnd = np.random.default_rng(LV["seed"]); posts = lamps(LV); wins, roof = houses(LV, rnd)
    night(LV, D, posts, wins, roof)
    if "--stalpi" in sys.argv: draw_posts(LV, D, posts, roof)
    print(name, len(posts), "lamps,", len(wins), "windows,", len(roof), "roof windows,", os.path.getsize(f"{D}/night.webp") // 1024, "KB", flush=True)
