"""The lie of the land, shared by plan.py (what may stand where) and mapgen.py (how it looks).
Everything here comes from the level file and its seed, so both always agree."""
import json, math, os
import numpy as np
from PIL import Image, ImageDraw
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter, distance_transform_edt

S = float(os.environ.get("TD_S", 4 / 3))   # texture pixels per map pixel
CELL = 20   # size of a cell in the grid of places where nothing can be built

def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

# same Catmull-Rom sampling as the Blood code (game/path.blood)
def spline(P, n=24):
    out = []
    for i in range(len(P) - 1):
        p0, p1, p2, p3 = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)]
        for k in range(n):
            t = k / n
            out.append([.5 * (2 * p1[a] + (p2[a] - p0[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t * t + (3 * p1[a] - p0[a] - 3 * p2[a] + p3[a]) * t ** 3) for a in (0, 1)])
    return np.array(out + [P[-1]], float)

def ways(LV):
    """The main road and its branches, as lists of control points: see `ways` in tools/level.mjs."""
    return [LV["path"]] + [([] if r["from"] is None else LV["path"][:r["from"] + 1]) + r["via"] + LV["path"][r["to"]:] for r in LV.get("routes", [])]
def walk(points):
    path = spline(points); return np.concatenate([np.linspace(path[i], path[i + 1], 12, endpoint=False) for i in range(len(path) - 1)])

class Open:
    """The road without its tunnels: distances and indexes as if the covered stretches weren't there."""
    def __init__(s, seg, keep): s.i = np.nonzero(keep)[0]; s.t = cKDTree(seg[keep])
    def query(s, p, **k): d, i = s.t.query(p, **k); return d, s.i[i]

class Land:
    """Distances to the road and to water, height in units of 10 px, slope and the no-build grid."""
    def __init__(s, file):
        LV = s.LV = json.load(open(file)); W, H = s.W, s.H = LV["w"], LV["h"]; s.theme = LV.get("theme", "uzina"); R = s.R = LV["road_half"]
        s.TX, s.TY = int(W * S), int(H * S); s.rng = np.random.default_rng(LV["seed"])
        # every road as one list of points; `arc` keeps growing from one road to the next, `main` is where the first one ends
        roads = [walk(p) for p in ways(LV)]; s.seg = seg = np.concatenate(roads); s.main = len(roads[0]); arcs, off = [], 0
        for r in roads: a = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(r, axis=0).T))]) + off; arcs.append(a); off = a[-1] + 1
        s.arc = np.concatenate(arcs)
        s.tunnels = [sorted(int(np.argmin(np.hypot(*(roads[0] - np.array(p)).T))) for p in t) for t in LV.get("tunnels", [])]; keep = np.ones(len(seg), bool)   # each one as the first and last index in seg
        known, at = roads[0], s.main
        for r in roads[1:]: keep[at:at + len(r)] = cKDTree(known).query(r)[0] > 5; known = np.concatenate([known, r]); at += len(r)   # a shared stretch is painted once
        for a, b in s.tunnels: keep[a + 1:b] = False
        s.keep = keep
        s.tree = Open(seg, keep)
        s.tang = np.concatenate([np.gradient(r, axis=0) for r in roads]); s.tang /= np.hypot(*s.tang.T)[:, None]
        s.yy, s.xx = np.mgrid[0:s.TY, 0:s.TX].astype(np.float32) / S; xx, yy = s.xx, s.yy
        s.wob = (s.fbm(40, 3) - .5) * 14; far = (s.fbm(9, 3) - .5) * 110
        d, idx = s.tree.query(np.stack([xx.ravel(), yy.ravel()], 1), workers=-1); s.d = d = d.reshape(s.TY, s.TX).astype(np.float32); s.idx = idx.reshape(s.TY, s.TX)
        s.lat = (xx - seg[s.idx, 0]) * -s.tang[s.idx, 1] + (yy - seg[s.idx, 1]) * s.tang[s.idx, 0]
        s.shore = s._shore()   # > 0 in the water, by how far
        E = np.zeros_like(d)
        for h in LV.get("hills", []): E = np.maximum(E, h["h"] * ss(0, h.get("run", 36), h["r"] - np.hypot(xx - h["x"], yy - h["y"]) + far + s.wob * 1.5))
        E *= ss(R + 12, R + 62, d + s.wob)
        E += LV.get("rolling", 0) * (s.fbm(5, 3) - .3) * ss(R + 10, R + 190, d)
        if LV.get("dunes"):
            t = np.mod((xx * .82 + yy * .57 + (s.fbm(3, 3) - .5) * 700) / 210, 1); crest = np.where(t < .74, ss(0, .74, t), 1 - ss(.74, 1, t))
            s.crest = crest * ss(.35, .65, s.fbm(4, 2)) * ss(R + 16, R + 130, d); E += LV["dunes"] * s.crest
        for r in LV["rects"]:
            if r["k"] in AFLOAT: continue
            m = s.rectmask(r, 26, 12); E = E * (1 - m) + s.at(E, r["x"], r["y"]) * m
        if LV.get("water"):
            w = LV["water"]; bank = ss(-w.get("bank", 30), 6, s.shore); s.over = ss(-8, 2, s.shore)   # the road runs level over the water, on a bridge
            E = E * (1 - bank) - w.get("drop", 2.5) * bank * (1 - (1 - ss(R - 1, R + 4, d)))
        else: s.over = np.zeros_like(d)
        gy, gx = np.gradient(gaussian_filter(E, 4)); s.slope = np.hypot(gx, gy) * S * 10
        craggy = ss(.55, 1.2, s.slope) * (LV.get("water") is None or 1 - ss(-60, -30, s.shore)); s.crag = craggy
        s.E = E + (np.abs(s.fbm(34, 4) - .5) * 3 - .7) * craggy * 1.3
        bad = (s.slope > .75) | (s.shore > -14); k = int(CELL * S)
        near = distance_transform_edt(~bad[::4, ::4]) * 4 / S < 26
        s.cols, s.rows = W // CELL, H // CELL
        s.blocked = np.array([[near[min(near.shape[0] - 1, int((j + .5) * CELL * S / 4)), min(near.shape[1] - 1, int((i + .5) * CELL * S / 4))] for i in range(s.cols)] for j in range(s.rows)])

    def fbm(s, freq, octv=5, gain=.55):
        """Cloudy noise in 0..1; freq counts blobs per 1920 px, so detail stays the same size on bigger maps."""
        a = np.zeros((s.TY, s.TX), np.float32); amp = 1; tot = 0; freq = freq * s.W / 1920
        for o in range(octv):
            f = freq * 2 ** o; g = s.rng.random((int(f * s.TY / s.TX) + 3, int(f) + 3)).astype(np.float32)
            a += amp * np.asarray(Image.fromarray(g).resize((s.TX, s.TY), Image.BICUBIC)); tot += amp; amp *= gain
        a /= tot; return np.clip((a - .5) * 2.2 + .5, 0, 1)

    def _shore(s):
        w = s.LV.get("water")
        if not w: return np.full((s.TY, s.TX), -1e4, np.float32)
        q = 4; M = 240; im = Image.new("L", ((s.W + 2 * M) // q, (s.H + 2 * M) // q)); dr = ImageDraw.Draw(im); at = lambda p: ((p[0] + M) / q, (p[1] + M) / q)
        for poly in w.get("areas", []): dr.polygon([at(p) for p in poly], fill=255)
        for x, y, rx, ry in w.get("ponds", []): dr.ellipse([*at((x - rx, y - ry)), *at((x + rx, y + ry))], fill=255)
        for r in w.get("rivers", []):
            for x, y in spline(r["path"], 60): h = r["half"]; dr.ellipse([*at((x - h, y - h)), *at((x + h, y + h))], fill=255)
        for x, y, rx, ry in w.get("islands", []): dr.ellipse([*at((x - rx, y - ry)), *at((x + rx, y + ry))], fill=0)
        a = np.asarray(im) > 0; sd = gaussian_filter((distance_transform_edt(a) - distance_transform_edt(~a)) * q, 5).astype(np.float32)
        sd = Image.fromarray(sd).crop((M // q, M // q, (s.W + M) // q, (s.H + M) // q)).resize((s.TX, s.TY), Image.BICUBIC)
        return np.asarray(sd) + (s.fbm(16, 3) - .5) * 26

    def rectmask(s, r, pad, soft):
        dx, dy = s.xx - r["x"], s.yy - r["y"]; co, si = math.cos(r["rot"]), math.sin(r["rot"])
        u, v = np.abs(dx * co + dy * si) - r["w"] / 2 - pad, np.abs(-dx * si + dy * co) - r["h"] / 2 - pad
        return 1 - ss(-soft, soft, np.maximum(u, v) + s.wob)

    def at(s, a, x, y): return a[min(s.TY - 1, max(0, int(y * S))), min(s.TX - 1, max(0, int(x * S)))]

AFLOAT = ("boat", "pier")   # stand in the water
