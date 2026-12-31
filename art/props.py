"""Buildings and other things standing on the map, one function per kind. 1 unit = 10 map pixels."""
import math, random
import numpy as np
import bmesh, kit
from kit import *

M = {}
def mat(name, color, rough=.85, metal=0, wear=.3, **k):
    if name not in M: M[name] = paint(name, color, rough, metal, wear, **k)
    return M[name]
def shared():
    mat("roof", (.27, .26, .24), .95, 0, .4, edge=(.5, .48, .44), scale=.5, dirt=.6); mat("wall", (.36, .32, .26), .95, 0, .5, edge=(.5, .47, .4), scale=.6, dirt=.5)
    mat("metal", (.20, .22, .23), .5, .6, .6, scale=1.5); mat("rusty", (.33, .15, .07), .8, .2, .4, scale=.8); mat("dark", (.03, .03, .03), .8, 0, 0); mat("glass", (.05, .11, .13), .15, .2, 0)
    mat("hazard", (.7, .4, .05), .6, 0, .7); mat("wood", (.26, .17, .09), .9, 0, .3); mat("snow", (.66, .69, .74), .9, 0, 0, dirt=.12, scale=.7)
    for i, c in enumerate(((.42, .12, .05), (.07, .20, .28), (.42, .33, .12))): mat(f"c{i}", c, .6, .2, .7, scale=1)

class Site:
    """A rectangle's own axes: u along its width, v along its height."""
    def __init__(s, x, y, a, w, h, r): s.x, s.y, s.a, s.w, s.h, s.r = x, y, a, w, h, r
    def at(s, u, v): c, q = math.cos(s.a), math.sin(s.a); return s.x + u * c - v * q, s.y + u * q + v * c
    def box(s, u, v, z, su, sv, sz, m, rot=0, bevel=.05, tilt=0): return box(*s.at(u, v), z, su, sv, sz, m, s.a + rot, bevel, tilt)
    def rod(s, a, b, r, m, **k): return rod((*s.at(a[0], a[1]), a[2]), (*s.at(b[0], b[1]), b[2]), r, m, **k)
    def cyl(s, u, v, z, r, h, m, *k): return cyl(*s.at(u, v), z, r, h, m, *k)

def gable(s, u0, v0, w, h, z, rise, walls, tiles, over=.7, turn=False, snow=None, row=.95, piece=1.5):
    """Walls and a pitched roof laid in overlapping rows; the ridge runs along w (or along h with turn)."""
    s.box(u0, v0, 0, w, h, z, walls)
    if turn: w, h = h, w
    q = Site(*s.at(u0, v0), s.a + (math.pi / 2 if turn else 0), w, h, None)
    bm = bmesh.new(); p = [bm.verts.new(c) for c in ((-w / 2, -h / 2, z), (-w / 2, h / 2, z), (-w / 2, 0, z + rise), (w / 2, -h / 2, z), (w / 2, h / 2, z), (w / 2, 0, z + rise))]
    for f in ((0, 2, 1), (3, 4, 5), (0, 1, 4, 3), (0, 3, 5, 2), (1, 2, 5, 4)): bm.faces.new([p[i] for i in f])
    kit._add(bm, walls, (q.x, q.y, 0), Euler((0, 0, q.a)).to_quaternion())
    run = h / 2 + over; drop = rise * run / (h / 2); L = math.hypot(run, drop); t = math.atan2(drop, run); n = max(3, round(L / row)); long = w + over * 1.4; k = max(2, round(long / piece))
    for side in (-1, 1):
        for i in range(n):
            f = (i + .5) / n; zc = z + rise - drop * f + .16
            for j in range(k):
                m = tiles[int(random.random() ** 1.6 * len(tiles))]
                q.box(-long / 2 + (j + .5) * long / k, side * run * f, zc - .11, L / n * 1.22, long / k * .985, .2, m, math.pi / 2, 0, side * (t - .07))
        if snow:   # a thick blanket that has slid off here and there
            for j in range(k):
                a = .08 * random.random(); b = 1 - .3 * random.random() ** 2; f = (a + b) / 2
                if random.random() < .93: q.box(-long / 2 + (j + .5) * long / k, side * run * f, z + rise - drop * f + .2, L * (b - a), long / k * 1.05, .5, snow, math.pi / 2, .16, side * t)
    q.box(0, 0, z + rise + .1, long, .55, .3, snow or tiles[0], 0, .1)
    return q

def windows(s, w, h, z, m, step=3.4):
    for side in (-1, 1):
        for i in range(int(w / step)): s.box((i - (int(w / step) - 1) / 2) * step, side * (h / 2 + .02), z, 1.1, .12, 1.3, m)

# ---- factory ----
def block(s, rng):
    w, h, z = s.w, s.h, 9; wall, roof, metal, rusty = M["wall"], M["roof"], M["metal"], M["rusty"]
    s.box(0, 0, 0, w, h, z, wall); s.box(0, 0, z, w - .8, h - .8, .1, roof)
    for q in (-1, 1): s.box(0, q * (h / 2 - .3), z, w, .6, .9, wall); s.box(q * (w / 2 - .3), 0, z, .6, h, .9, wall)
    s.box(-w * .27, h * .16, z, w * .26, h * .34, 3, wall); s.box(-w * .27, h * .16, z + 3, w * .26 - .5, h * .34 - .5, .15, roof)
    for i in range(3): s.box(w * .08 + i * 2.6, -h * .24, z, 1.9, 1.9, 1.2, metal, 0, .12); s.cyl(w * .08 + i * 2.6, -h * .24, z + 1.2, .7, .12, M["dark"], 20, .02)
    for u in (0, w * .22): s.box(u, h * .2, z, w * .15, h * .2, .5, metal); s.box(u, h * .2, z + .5, w * .13, h * .16, .06, M["glass"])
    for i in range(8): s.box(w * .36, -h * .3 + i * h * .08, z, 1.6, .18, .5, rusty)
    s.rod((-w * .05, -h * .4, z + .4), (w * .4, -h * .4, z + .4), .2, rusty); s.rod((w * .42, h * .38, z), (w * .42, h * .38, z + 5), .1, metal)
def hall(s, rng):   # corrugated ruin with holes in the roof
    w, h, z = s.w, s.h, 6; n = int(w / .55); wall, metal, rusty = M["wall"], M["metal"], M["rusty"]; s.box(0, 0, 0, w, h, .15, M["roof"])
    for q in (-1, 1): s.box(0, q * (h / 2 - .25), 0, w, .5, z, wall); s.box(q * (w / 2 - .25), 0, 0, .5, h, z, wall)
    for i in range(5): s.box(0, -h / 2 + (i + .5) * h / 5, z - .5, w, .22, .35, rusty)
    for j in range(4):
        for i in range(n):
            u, v = -w / 2 + (i + .5) * w / n, -h / 2 + (j + .5) * h / 4
            if not (math.hypot(u - w * .22, v + h * .12) + math.sin(i * 1.7) * .7 < h * .27 or rng.random() < .035): s.box(u, v, z + (0 if i % 2 else .14) + j % 2 * .05, w / n * 1.02, h / 4 + .15, .1, metal if (i // 6 + j * 3) % 5 else rusty, 0, .02)
    for _ in range(26): s.box(w * .22 + rng.normal(0, 1.8), -h * .12 + rng.normal(0, 1.4), .1, .5 + rng.random() * 2, .3 + rng.random(), .15 + rng.random(), random.choice((wall, metal, rusty)), rng.random() * 3)
def cont(s, rng):
    w, h, c = s.w, s.h, M[f"c{s.r['c']}"]; s.box(0, 0, 0, w, h, 5, c, 0, .08)
    for i in range(int(w / .5)): s.box(-w / 2 + .4 + i * .5, 0, 5, .24, h - .5, .13, c, 0, .03)
    for q in (-1, 1): s.box(0, q * (h / 2 - .12), 5, w, .24, .25, c, 0, .04)
def bunker(s, rng):
    w, h, wall, metal = s.w, s.h, M["wall"], M["metal"]
    s.box(0, 0, 0, w, h, 3.6, wall, 0, .7); s.box(0, 0, 3.6, w * .72, h * .66, .9, wall, 0, .35); s.box(-w * .1, 0, 4.5, 2.2, 2.2, .3, metal, 0, .08); s.rod((w * .25, h * .15, 4), (w * .25, h * .15, 9), .09, metal)
    s.cyl(w * .22, -h * .12, 4.5, 1.3, .3, metal, 24, .06); s.box(w * .3, 0, 4.5, .5, h * .5, .06, M["hazard"])
def wreck(s, rng):
    w, h, r = s.w, s.h, M["rusty"]; s.box(0, 0, .3, w, h * .85, 1.3, r, 0, .4); s.box(-.4, 0, 1.6, w * .45, h * .72, 1.1, r, 0, .4); s.box(-.4, 0, 2.7, w * .34, h * .58, .05, M["dark"]); s.box(w * .33, 0, 1.6, w * .2, h * .6, .06, M["dark"])
def tank(x, y, r, rng): cyl(x, y, 0, r, 6, M["metal"], 40, .15); cyl(x, y, 6, r * .93, .8, M["rusty"], 40, .1, r * .25); torus(x, y, 4, r + .02, .1, M["rusty"]); box(x + r * .4, y, 6.3, r, .5, .3, M["metal"], .5)

# ---- village ----
def tiles(name, c, n=4, k=.22): return [mat(f"{name}{i}", tuple(min(1, v * (1 + k * (i - (n - 1) / 2))) for v in c), .85, 0, .15, scale=2, dirt=.35) for i in range(n)]
def fence(s, w, h, m, gap=1.5):
    for side in (-1, 1):
        for i in range(int(w / gap)): s.box(-w / 2 + i * gap, side * h / 2, 0, .22, .22, 1.4, m)
        for i in range(int(h / gap)): s.box(side * w / 2, -h / 2 + i * gap, 0, .22, .22, 1.4, m)
        s.box(0, side * h / 2, .9, w, .1, .2, m); s.box(side * w / 2, 0, .9, .1, h, .2, m)
def farm(s, rng):
    w, h = s.w, s.h; plaster = mat("plaster", (.62, .56, .44), .9, 0, .1, dirt=.3); t = tiles("clay", (.40, .12, .05)); L = w * .62
    gable(s, -w * .17, h * .18, L, h * .5, 4.2, 3, plaster, t); gable(s, -w * .3, -h * .16, h * .36, h * .5, 3.8, 2.4, plaster, t, turn=True)
    s.box(-w * .02, h * .24, 6, 1.1, 1.1, 2.8, mat("brick", (.34, .13, .08))); shed = tiles("slate", (.17, .18, .20)); gable(s, w * .34, h * .1, w * .22, h * .56, 3, 1.6, M["wood"], shed, turn=True, over=.5)
    fence(s, w, h, M["wood"]); s.cyl(w * .1, -h * .22, 0, 1.2, 1, M["roof"], 20); s.cyl(w * .1, -h * .22, 1, .9, .05, M["dark"], 20)
    for _ in range(7): s.box(w * (.05 + .4 * rng.random()), -h * (.28 + .16 * rng.random()), 0, 1.2, .8, .7, M["wood"], rng.random() * 3)
def barn(s, rng):
    w, h = s.w, s.h; red = mat("barnred", (.36, .055, .035), .85, 0, .4, edge=(.45, .36, .28)); t = tiles("tin", (.33, .33, .33), 4, .14)
    q = gable(s, 0, 0, w * .9, h * .8, 5.5, 4, red, t, over=.9, row=1.7, piece=1.2)
    for u in (-w * .22, w * .22): s.box(u, 0, 9.2, 1.7, 1.7, 1.5, red); s.box(u, 0, 10.7, 2.1, 2.1, .25, t[0]); 
    s.box(w * .47, 0, 0, w * .06, h * .3, .3, M["wood"]); trim = mat("white", (.62, .60, .55), .8, 0, .1)
    for side in (-1, 1): s.box(side * w * .456, 0, 0, .15, h * .3, 4, trim)
def hay(s, rng):
    for i in range(4):
        for j in range(2):
            u, v = -s.w * .36 + i * s.w * .24, (j - .5) * s.h * .5
            if rng.random() < .9: s.rod((u - 1.25, v + rng.normal(0, .15), 1.2), (u + 1.25, v + rng.normal(0, .15), 1.2), 1.15, straw(), seg=24, bevel=.12)
    if rng.random() < .6: s.rod((-s.w * .12 - 1.25, 0, 3.1), (-s.w * .12 + 1.25, 0, 3.1), 1.15, straw(), seg=24, bevel=.12)
def straw(): return mat("straw", (.50, .35, .11), .95, 0, .5, edge=(.62, .48, .2), scale=5, dirt=.45)
def tractor(s, rng):
    w, h = s.w, s.h; g = mat("green", (.045, .19, .05), .45, 0, .4) if s.r.get("x", 0) % 2 else mat("tred", (.42, .05, .03), .45, 0, .4); d = M["dark"]
    s.box(w * .18, 0, 1.2, w * .46, h * .38, 1.5, g, 0, .15); s.box(-w * .16, 0, 1.4, w * .26, h * .5, 2.6, M["glass"]); s.box(-w * .16, 0, 4, w * .3, h * .56, .3, g, 0, .1); s.rod((w * .28, h * .1, 2.6), (w * .28, h * .1, 4.4), .13, M["metal"])
    for q in (-1, 1): s.rod((-w * .2, q * h * .30, 1.5), (-w * .2, q * h * .48, 1.5), 1.5, d, bevel=.15); s.rod((w * .3, q * h * .24, .9), (w * .3, q * h * .38, .9), .9, d, bevel=.1)
    s.rod((-w * .32, 0, 1), (-w * .5, 0, 1), .15, M["metal"]); s.box(-w * .52, 0, .6, .4, h * .95, .5, M["rusty"])
def silo(x, y, r, rng):
    m = mat("silo", (.46, .47, .47), .35, .7, .3, scale=1.2); cyl(x, y, 0, r, 11, m, 40, .1); cyl(x, y, 11, r * 1.04, 1.7, m, 40, .05, r * .15); cyl(x, y, 12.6, r * .2, .5, M["metal"], 16)
    for k in range(5): torus(x, y, 2 + k * 2, r + .02, .07, m, 40, 6)
    for k in range(12): a = k * math.tau / 12; rod((x + math.cos(a) * r, y + math.sin(a) * r, 11.1), (x + math.cos(a) * r * .18, y + math.sin(a) * r * .18, 12.8), .06, M["metal"], seg=6)

# ---- desert ----
def adobe(s, rng):
    w, h = s.w, s.h; mud = [mat(f"mud{i}", c, .95, 0, .25, edge=(.66, .5, .34), scale=.7, dirt=.35) for i, c in enumerate(((.50, .315, .175), (.58, .39, .23), (.44, .26, .14)))]; top = mat("mudroof", (.52, .37, .23), .95, 0, .1, scale=.8, dirt=.3)
    parts = [(-w * .2, h * .06, w * .56, h * .8, 5), (w * .28, h * .2, w * .4, h * .52, 3.6), (w * .24, -h * .27, w * .3, h * .36, 7)]
    for i, (u, v, a, b, z) in enumerate(parts):
        m = mud[(i + s.r["c"]) % 3]; s.box(u, v, 0, a, b, z, m, 0, .18); s.box(u, v, z, a - .9, b - .9, .06, top)
        for q in (-1, 1): s.box(u, v + q * (b / 2 - .28), z, a, .56, .75, m, 0, .15); s.box(u + q * (a / 2 - .28), v, z, .56, b, .75, m, 0, .15)
        for k in range(int(a / 1.7)): s.rod((u - a / 2 + 1 + k * 1.7, v - b / 2 - .7, z - .6), (u - a / 2 + 1 + k * 1.7, v - b / 2 + .3, z - .6), .16, M["wood"], seg=8)
    if s.r["c"] == 1: ball(*s.at(-w * .22, h * .06), 5, min(w, h) * .24, mat("dome", (.62, .56, .46), .8, 0, .1, dirt=.25))
    else:
        s.box(-w * .3, h * .2, 5, 2.4, 2.4, .5, M["wood"]); s.cyl(-w * .08, -h * .12, 5, .8, 1.3, mud[2], 18)
        for k in range(3): s.box(-w * .34 + k * 1.5, -h * .18, 5.06, 1.2, 2.2, .06, mat(f"rug{k}", ((.40, .05, .04), (.05, .16, .26), (.50, .28, .05))[k], .9))
    cl = mat(f"awn{s.r['c']}", ((.45, .07, .05), (.62, .52, .36), (.07, .22, .28))[s.r["c"]], .9, 0, .1); s.box(w * .28, h * .53, 2.9, w * .34, 2.4, .1, cl)
    for q in (-1, 1): s.rod((w * .28 + q * w * .16, h * .53 + 1.1, 0), (w * .28 + q * w * .16, h * .53 + 1.1, 2.9), .1, M["wood"], seg=8)
    for _ in range(5): s.cyl(w * (rng.random() - .5) * .9, h * .58, 0, .4, .9, mud[2], 14, .1, .28)
def temple(s, rng):   # sandstone ruin
    w, h = s.w, s.h; st = mat("sand0", (.56, .40, .24), .95, 0, .5, edge=(.7, .56, .38), scale=.8, dirt=.4); s.box(0, 0, 0, w, h, .7, st, 0, .15); s.box(0, 0, .7, w * .9, h * .86, .5, st, 0, .12)
    n = 6
    for i in range(n):
        for q in (-1, 1):
            u, v = -w * .4 + i * w * .8 / (n - 1), q * h * .34; z = 6.5 if rng.random() < .55 else 1 + rng.random() * 3; s.box(u, v, 1.2, 1.9, 1.9, .4, st); s.cyl(u, v, 1.6, .75, z, st, 18, .05, .65)
            if z == 6.5: s.box(u, v, 8.1, 1.8, 1.8, .4, st)
            elif rng.random() < .7: a = rng.random() * 6; s.rod((u + 1.5, v, 1.8), (u + 1.5 + 2.4 * math.cos(a), v + 2.4 * math.sin(a), 1.8), .65, st, seg=18)
    for q, a, b in ((1, -.4, .05), (-1, .1, .4)): s.box(w * (a + b) / 2, q * h * .34, 8.5, w * (b - a), 1.7, .9, st, 0, .12)
    s.box(-w * .2, 0, 1.2, w * .3, h * .4, 3.6, st, 0, .2); s.box(-w * .2, 0, 4.8, w * .24, h * .28, .06, M["dark"])
    for _ in range(14): s.box(w * (rng.random() - .5), h * (rng.random() - .5), 1.1, .5 + rng.random(), .5 + rng.random(), .4 + rng.random() * .6, st, rng.random() * 3)
def tent(s, rng):
    w, h = s.w, s.h; c = [mat("cloth0", (.60, .50, .36), .95, 0, .1, dirt=.25), mat("cloth1", (.42, .32, .20), .95, 0, .1, dirt=.25), mat("cloth2", (.42, .08, .05), .95, 0, .1, dirt=.25)]; rise = 2.6; run = h / 2; t = math.atan2(rise, run); n = 8
    for side in (-1, 1):
        for i in range(n): s.box(-w / 2 + (i + .5) * w / n, side * run / 2, 1.2 + rise / 2, math.hypot(run, rise) * 1.03, w / n * 1.01, .1, c[(2 if s.r["c"] == 0 else 1) if i % 2 else 0], math.pi / 2, 0, side * t)
        s.box(0, side * h * .49, 0, w * .98, .1, 1.3, c[1])
        for u in (-w * .5, 0, w * .5): s.rod((u, side * h * .5, 1.2), (u * 1.08, side * h * .74, 0), .05, M["wood"], seg=6)
    for u in (-w * .52, w * .52): s.rod((u, 0, 0), (u, 0, 4.4), .12, M["wood"], seg=8)
    for k in range(4): s.box(w * .62 + rng.normal(0, .5), h * (rng.random() - .5), 0, .9, .9, .8, M["wood"], rng.random() * 3)
def cactus(x, y, r, rng):
    g = mat("cactus", (.085, .20, .07), .8, 0, .9, edge=(.35, .42, .2), scale=4); z = 5 + rng.random() * 3; cyl(x, y, 0, .5, z, g, 12, .1); ball(x, y, z, .5, g)
    for q in (-1, 1):
        a = rng.random() * .8 + (0 if q > 0 else math.pi); L = r * .75; u, v = x + math.cos(a) * L, y + math.sin(a) * L; h0 = 1.5 + rng.random() * 2; rod((x, y, h0), (u, v, h0 + .2), .34, g, seg=12); ball(u, v, h0 + .2, .34, g); rod((u, v, h0 + .2), (u, v, h0 + 2.4), .34, g, seg=12); ball(u, v, h0 + 2.4, .34, g)

# ---- winter ----
def logs(s, rng):
    w = mat("log", (.30, .19, .10), .9, 0, .5, edge=(.5, .38, .24), scale=2)
    for lay, n in ((0, 4), (1, 3), (2, 2)):
        for i in range(n): v = (i - (n - 1) / 2) * 1.15; s.rod((-s.w * .46 + rng.normal(0, .2), v, .6 + lay), (s.w * .46 + rng.normal(0, .2), v, .6 + lay), .57, w, seg=14)
    s.box(-s.w * .1, 0, 3.1, s.w * .6, 1.7, .4, M["snow"], 0, .18); s.box(s.w * .22, 1.6, 2.1, s.w * .35, 1, .3, M["snow"], 0, .14)
def cabin(s, rng):
    w, h = s.w, s.h; log = mat("cabin", (.24, .13, .06), .85, 0, .4, edge=(.42, .28, .16), scale=1.5); t = tiles("shingle", (.13, .085, .06)); gable(s, -w * .04, h * .06, w * .78, h * .66, 3.6, 3.4, log, t, over=1, snow=M["snow"])
    for q in (-1, 1):
        for k in range(4): s.rod((-w * .46, h * .06 + q * h * .33, .45 + k * .9), (w * .38, h * .06 + q * h * .33, .45 + k * .9), .42, log, seg=10)
    s.box(w * .16, h * .2, 4.5, 1.4, 1.4, 4, mat("stone", (.30, .29, .28), .95, 0, .5)); s.box(w * .16, h * .2, 8.5, 1.6, 1.6, .2, M["snow"]); s.box(w * .16, h * .2, 8.6, .8, .8, .14, M["dark"])
    s.box(-w * .04, -h * .4, .5, w * .5, h * .16, .2, M["wood"]); s.box(w * .43, -h * .1, 0, 1.6, 3.4, 1.5, log, 0, .2); s.box(w * .43, -h * .1, 1.5, 1.7, 3.5, .35, M["snow"], 0, .15)
def radar(s, rng):   # weather and radar post
    w, h = s.w, s.h; c = mat("bluewall", (.24, .30, .34), .8, 0, .5, scale=.8); sn, metal = M["snow"], M["metal"]; s.box(-w * .14, 0, 0, w * .7, h * .9, 6, c); s.box(-w * .14, 0, 6, w * .67, h * .86, .35, sn, 0, .15)
    for q in (-1, 1): s.box(-w * .14, q * h * .44, 6, w * .7, .4, .8, c); 
    s.box(-w * .3, h * .16, 6.3, w * .22, h * .4, 2.2, c); s.box(-w * .3, h * .16, 8.5, w * .2, h * .37, .35, sn, 0, .15)
    for i in range(3): s.box(-w * .02, -h * .24 + i * 2.7, 6.3, 1.9, 1.9, 1.1, metal, 0, .1); s.cyl(-w * .02, -h * .24 + i * 2.7, 7.4, .7, .1, M["dark"], 16)
    white = mat("white", (.62, .62, .60), .6, 0, .2); s.box(w * .36, 0, 0, w * .24, h * .46, 3, c); s.box(w * .36, 0, 3, w * .23, h * .44, .3, sn, 0, .1); ball(*s.at(w * .36, 0), 5, min(w, h) * .19, white)
    for i in range(4): s.rod((-w * .42, -h * .36, 6 + i * 1.6), (-w * .42 + .9, -h * .36, 7.6 + i * 1.6), .06, M["hazard"], seg=6)
    s.rod((-w * .42, -h * .36, 6), (-w * .42, -h * .36, 13), .14, M["rusty"]); s.rod((-w * .42 + .9, -h * .36, 6), (-w * .42 + .9, -h * .36, 13), .14, M["rusty"])

# ---- coast ----
def villa(s, rng):
    w, h, c = s.w, s.h, s.r["c"]; white = mat("lime", (.70, .67, .60), .9, 0, .1, dirt=.2); blue = mat("blue", (.03, .16, .36), .6, 0, .3); wood = mat("shutter", (.05, .20, .33), .7)
    if c == 1:   # flat-roofed, with a blue dome and a terrace
        s.box(-w * .16, 0, 0, w * .62, h * .84, 5, white, 0, .15); s.box(w * .28, -h * .1, 0, w * .36, h * .6, 3.4, white, 0, .15)
        for q in (-1, 1): s.box(-w * .16, q * h * .4, 5, w * .62, .5, .7, white); s.box(-w * .16 + q * w * .295, 0, 5, .5, h * .84, .7, white); s.box(w * .28, -h * .1 + q * h * .28, 3.4, w * .36, .4, .7, white)
        s.box(-w * .24, h * .1, 5, h * .46, h * .46, 1.6, white, 0, .15); ball(*s.at(-w * .24, h * .1), 6.6, h * .22, blue); s.box(w * .02, -h * .18, 5.05, 2.6, 2.6, .1, mat("tile1", (.40, .18, .10)))
        pool = mat("pool", (.03, .36, .42), .15, 0, 0, dirt=.1); s.box(w * .3, h * .36, 0, w * .34, h * .22, .35, white); s.box(w * .3, h * .36, .35, w * .3, h * .16, .04, pool)
    else:
        t = tiles("terra", (.50, .17, .07) if c == 0 else (.42, .20, .12)); gable(s, -w * .06, h * .12, w * .8, h * .56, 5, 2.4, white, t); gable(s, w * .14, -h * .2, h * .44, h * .5, 4.2, 2, white, t, turn=True)
        s.box(-w * .22, h * .2, 6, 1, 1, 2.2, white); s.box(-w * .3, -h * .3, 0, w * .3, h * .3, .3, mat("tile1", (.40, .18, .10)))
        for u in (-w * .43, -w * .17): s.rod((u, -h * .43, .3), (u, -h * .43, 3.2), .16, white, seg=10)
        for k in range(6): s.box(-w * .43 + k * w * .052, -h * .3, 3.2, .22, h * .34, .22, wood)
    windows(s, w * .7, h * .84 if c == 1 else h * .8, 2, wood)
def kiosk(s, rng):
    w, h = s.w, s.h; stripe = [mat("white", (.66, .64, .58), .8, 0, .1), (mat("kred", (.50, .05, .04), .8, 0, .1), mat("kblue", (.03, .22, .40), .8, 0, .1), mat("kyel", (.60, .36, .04), .8, 0, .1))[s.r["c"]]]; s.box(0, 0, 0, w * .8, h * .7, 2.8, M["wood"]); n = 9
    for side in (-1, 1):
        for i in range(n): s.box(-w * .48 + (i + .5) * w * .96 / n, side * h * .24, 3.2, h * .52, w * .96 / n * 1.01, .14, stripe[i % 2], math.pi / 2, 0, side * .3)
    for k in range(3): s.box(-w * .3 + k * w * .3, h * .62, 0, 1.6, .9, .8, M["wood"], rng.normal(0, .3))
def umbrella(x, y, r, rng):
    c = ((.52, .05, .04), (.03, .22, .42), (.62, .36, .03), (.04, .30, .22))[int(rng.integers(0, 4))]; a, b = mat("white", (.66, .64, .58)), mat(f"um{c[0]}", c, .85, 0, .05, dirt=.15); rod((x, y, 0), (x, y, 2.4), .08, a, seg=8); t0 = rng.random()
    for i in range(8):
        bm = bmesh.new(); p = [bm.verts.new((0, 0, .55))] + [bm.verts.new((math.cos(t0 + (i + k) * math.tau / 8) * r, math.sin(t0 + (i + k) * math.tau / 8) * r, 0)) for k in (0, 1)]; bm.faces.new(p); kit._add(bm, (a, b)[i % 2], (x, y, 2.1))
    an = rng.random() * 6; box(x + math.cos(an) * r * 1.4, y + math.sin(an) * r * 1.4, 0, 2, .8, .12, (a, b)[int(rng.integers(0, 2))], an + rng.normal(0, .4))
def light(x, y, r, rng):   # lighthouse
    a, b = mat("white", (.66, .64, .58)), mat("lred", (.50, .045, .035), .7, 0, .2); cyl(x, y, 0, r, 1.2, M["wall"], 32, .2); z = 1.2
    for i in range(6): cyl(x, y, z, r * (.62 - i * .035), 2.6, (b, a)[i % 2], 32, .02, r * (.62 - (i + 1) * .035)); z += 2.6
    cyl(x, y, z, r * .62, .4, M["metal"], 32, .05); torus(x, y, z + 1.2, r * .6, .06, M["metal"], 32, 6); cyl(x, y, z + .4, r * .32, 1.7, M["glass"], 20); cyl(x, y, z + 2.1, r * .46, 1.4, b, 24, .03, .1)
    box(x + r * 1.05, y + r * .3, 0, 3, 2.4, 2.4, a, .3); box(x + r * 1.05, y + r * .3, 2.4, 3.4, 2.8, .3, b, .3)
def boat(s, rng):
    w, h = s.w, s.h; hull = (mat("hull0", (.60, .58, .53), .6, 0, .3), mat("hull1", (.035, .13, .27), .6, 0, .5), mat("hull2", (.45, .07, .04), .6, 0, .5))[s.r["c"]]; white = mat("white", (.66, .64, .58)); bm = bmesh.new(); n = 14; ring = []
    prof = lambda t: h / 2 * (1 - max(0, (t - .45) / .55) ** 2.2) * (.82 + .18 * min(1, t / .15))
    for z, k in ((0, .78), (1.7, 1)): ring.append([bm.verts.new((-w / 2 + w * i / n * (1 if z else .97), q * prof(i / n) * k, z)) for q, rg in ((1, range(n + 1)), (-1, range(n - 1, -1, -1))) for i in rg])
    m = len(ring[0])
    for i in range(m): bm.faces.new((ring[0][i], ring[0][(i + 1) % m], ring[1][(i + 1) % m], ring[1][i]))
    bm.faces.new(ring[1]); kit._add(bm, hull, (s.x, s.y, -1.2), Euler((0, 0, s.a)).to_quaternion()); s.box(-w * .1, 0, .5, w * .66, h * .66, .08, M["wood"])
    if w > 12: s.box(-w * .2, 0, .5, w * .3, h * .62, 2.3, white, 0, .15); s.box(-w * .2, 0, 2.8, w * .33, h * .68, .2, hull); s.box(-w * .06, 0, 1.6, .2, h * .5, .8, M["glass"]); s.rod((-w * .2, 0, 3), (-w * .2, 0, 7.5), .09, M["metal"]); s.rod((w * .12, 0, .5), (w * .12, 0, 4.5), .1, M["wood"]); s.box(w * .26, 0, .55, w * .12, h * .3, .5, mat("kyel", (.60, .36, .04)))
    else:
        for u in (-.25, 0, .22): s.box(w * u, 0, .75, .7, h * .72, .12, white)
def pier(s, rng):
    n = int(s.w / .85)
    for i in range(n):
        if rng.random() > .04: s.box(-s.w / 2 + (i + .5) * s.w / n, rng.normal(0, .06), .2, s.w / n * .9, s.h, .2, wood3(rng), rng.normal(0, .012), .02)
    for i in range(int(s.w / 4)):
        for q in (-1, 1): s.rod((-s.w / 2 + 1 + i * 4, q * s.h * .5, -2.5), (-s.w / 2 + 1 + i * 4, q * s.h * .5, 1.3), .26, M["wood"], seg=10)
def wood3(rng): i = int(rng.integers(0, 3)); return mat(f"plank{i}", ((.30, .21, .125), (.36, .26, .16), (.25, .17, .10))[i], .9, 0, .4, scale=2)

# ---- the base: a port with a roof for the ships, quays, a gate over the road, walls. w runs along the way in ----
ROOFED = []   # goes into the tree-top picture, over the units
class roofed:
    def __enter__(s): kit.COVER = ROOFED
    def __exit__(s, *_): kit.COVER = None
def conc(): return mat("bunkerwall", (.33, .33, .31), .92, 0, .5, edge=(.50, .49, .45), scale=.5, dirt=.6), mat("bunkerroof", (.25, .255, .24), .95, 0, .4, edge=(.42, .42, .39), scale=.35, dirt=.7)
def stripes(s, u, v, z, su, n, step, along=False):
    for k in range(n): q = (k - (n - 1) / 2) * step; s.box(u + (q if along else 0), v + (0 if along else q), z, step * .98 if along else su, su if along else step * .98, .1, M["hazard"] if k % 2 else M["dark"], 0, 0)
def gun(s, u, v, z, turn):
    a, r = conc(); s.cyl(u, v, z, 2.3, .8, a, 32, .15); s.cyl(u, v, z + .8, 1.75, .1, M["dark"], 32, .02); q = Site(*s.at(u, v), s.a + turn, 1, 1, None); g = mat("armygreen", (.13, .16, .09), .7, .2, .6)
    q.box(-.2, 0, z + .9, 1.7, 1.5, 1.0, g, 0, .2)
    for k in (-1, 1): q.rod((.4, k * .4, z + 1.6), (3.4, k * .4, z + 2.1), .14, M["metal"], seg=10); q.rod((2.7, k * .4, z + 1.98), (3.5, k * .4, z + 2.12), .22, M["dark"], seg=10)
def port(s, rng):
    w, h = s.w, s.h; a, r = conc(); both = s.r["c"] == 1; sn = M["snow"]; tall = 7
    for q in (-1, 1): s.box(0, q * (h / 2 - 1.3), -2, w, 2.6, tall + 2, a, 0, .2)
    if not both: s.box(w / 2 - 1.2, 0, -2, 2.4, h - 1, tall + 2, a, 0, .2)
    with roofed():
        s.box(0, 0, tall, w + .6, h + .6, 1.3, a, 0, .3); s.box(.4 if not both else 0, 0, tall + 1.3, w * .84, h * .84, .9, r, 0, .35); z = tall + 2.2
        for k in range(6): s.box(-w * .34 + k * w * .136, 0, z, .7, h * .8, .35, a, 0, .1)
        for e in ((-1, 1) if both else (-1,)): stripes(s, e * (w / 2 - .5), 0, tall + 1.3, .9, 14, h / 14); s.box(e * (w / 2 - 1.5), 0, tall + 1.3, .7, h * .96, .8, a, 0, .1)
        s.cyl(w * .16, 0, z + .1, 4.6, .4, r, 48, .1); torus(*s.at(w * .16, 0), z + .52, 3.9, .16, mat("mark", (.62, .56, .40), .8, 0, .5), 48, 6)   # helicopter deck
        for q, L in ((-.95, 0), (.95, 0)): s.box(w * .16 + q, 0, z + .5, .4, 2.8, .06, mat("mark", (.62, .56, .40)), 0, 0)
        s.box(w * .16, 0, z + .5, 1.6, .4, .06, mat("mark", (.62, .56, .40)), 0, 0)
        gun(s, -w * .33, h * .27, z, math.pi * .85); gun(s, -w * .33, -h * .27, z, math.pi * 1.15); 
        s.box(-w * .30, 0, z, 3.4, 4.6, 2.6, a, 0, .2); s.box(-w * .30, 0, z + 2.6, 3.8, 5, .4, r, 0, .12); s.box(-w * .30 - 1.75, 0, z + 1.4, .1, 3.8, .7, M["glass"], 0, 0); s.rod((-w * .27, .8, z + 3), (-w * .27, .8, z + 8), .1, M["metal"]); s.box(-w * .31, -1.2, z + 3, 1.2, 1.2, .5, M["metal"], .4, .1); s.rod((-w * .31 - .9, -2, z + 4.1), (-w * .31 + .9, -.4, z + 4.1), .22, M["metal"], seg=10)
        for i in range(3): s.box(w * .36, (i - 1) * 3.1 + h * .2, z, 2, 2, 1.1, M["metal"], 0, .12); s.cyl(w * .36, (i - 1) * 3.1 + h * .2, z + 1.1, .72, .12, M["dark"], 20, .02)
        for i in range(4): s.box(w * .37, -h * .12 - i * 2.1, z, 1.7, 1.3, .9, mat("crate", (.17, .19, .10), .85, 0, .4), rng.normal(0, .12), .06)
        for u in (-1, 1):
            for v in (-1, 1): s.cyl(u * (w / 2 - .6), v * (h / 2 - .6), 0 if v else 0, 2.9, tall + 3, a, 40, .2); s.cyl(u * (w / 2 - .6), v * (h / 2 - .6), tall + 3, 3.2, .8, r, 40, .15); s.cyl(u * (w / 2 - .6), v * (h / 2 - .6), tall + 3.8, 1.5, .5, M["metal"], 24, .1); s.cyl(u * (w / 2 - .6), v * (h / 2 - .6), tall + 4.3, .4, .5, mat("beacon", (.75, .05, .03), .4), 14, .05)
        if SNOWY[0]:
            for k in range(24): u, v = (rng.random() - .5) * w * .8, (rng.random() - .5) * h * .8; s.cyl(u, v, z - .02, .9 + rng.random() * 1.7, .14 + k * .012, sn, 26, .07)   # each a little thicker: tops at one height come out black
SNOWY = [False]
def quay(s, rng):
    a, r = conc(); w, h, c = s.w, s.h, s.r["c"]; s.box(0, 0, -3, w, h, 3.9, a, 0, .12); s.box(0, h * .3, .9, w * .98, .5, .06, mat("mark", (.62, .56, .40), .8, 0, .5), 0, 0)   # v < 0 is the land side of the edge... the water lies at -v
    for u in (-w * .3, w * .3): s.cyl(u, h * .40, .9, .3, .6, M["metal"], 16, .06); s.cyl(u, h * .40, 1.5, .45, .16, M["metal"], 16, .04)
    for u in (-w * .15, w * .15): torus(*s.at(u, h * .5 + .15), -.3, .6, .24, M["dark"], 20, 8)
    if c == 1: s.box(0, -h * .1, .9, w * .7, 2.1, 2.1, M["c0"], .06, .06); s.box(-.2, -h * .1, 3.0, w * .4, 2.0, 1.9, M["c1"], -.05, .06)
    elif c == 2:   # a crane that reaches over the water
        y = mat("craneyellow", (.62, .36, .04), .6, .1, .5); s.box(0, -h * .1, .9, 2.8, 2.8, 1, M["metal"], 0, .1); s.box(0, -h * .1, 1.9, 1.3, 1.3, 7, y, 0, .06)
        with roofed():
            s.box(0, -h * .1, 8.9, 2, 2.2, 1.6, y, 0, .12); s.box(0, h * .1 + 4.2, 10.0, .24, 11, .24, y, 0, 0); 
            for q in (-1, 1): s.rod((q * .5, -h * .1, 9.2), (q * .16, h * .1 + 9.6, 9.8), .14, y, seg=8)
            for k in range(6): s.rod((-.45 + k * .05, 1.2 + k * 1.5, 9.4), (.45 - k * .05, 1.9 + k * 1.5, 9.5), .08, y, seg=6)
            s.box(0, -h * .1 - 2.2, 9.1, 1.8, 1.8, 1.4, M["dark"], 0, .1); s.box(0, h * .1 + 9.4, 9.2, .7, .7, .7, M["metal"], 0, .08)
    elif c == 3:
        for i in range(5): s.box(-w * .3 + i * 1.0, -h * .15 + rng.normal(0, .2), .9, .9, .9, .8 + (i % 2) * .6, mat("crate", (.17, .19, .10), .85, 0, .4), rng.normal(0, .1), .05)
        for i in range(3): s.cyl(w * .2 + (i % 2) * .9, -h * .2 + i * .55, .9, .45, 1.2, M["rusty"], 18, .05)
def poarta(s, rng):
    w, h = s.w, s.h; a, r = conc(); tall = 8
    for q in (-1, 1):
        s.box(0, q * (h / 2 - 1.7), 0, w + 1, 3.4, tall + 2, a, 0, .25); s.box(0, q * (h / 2 - 1.7), tall + 2, w + 1.6, 4, .7, r, 0, .15); s.box(0, q * (h / 2 - 1.7), tall + 2.7, 1.8, 1.8, .9, M["metal"], 0, .15); s.rod((0, q * (h / 2 - 1.7), tall + 3.3), (-3, q * (h / 2 - 1.7), tall + 3.5), .16, M["metal"], seg=10)
        for k in range(3): s.box(-w / 2 - 1.2, q * (h / 2 - 1.7) + (k - 1) * 1.25, 0, 1, 1.15, .7, mat("sandbag", (.36, .30, .19), .95, 0, .3), rng.normal(0, .1), .25)
    with roofed():
        s.box(0, 0, tall, w, h - 6.4, 1.2, a, 0, .15); s.box(0, 0, tall + 1.2, w - 1.8, h - 6.6, .12, r, 0, 0)
        for e in (-1, 1): s.box(e * (w / 2 - .35), 0, tall + 1.2, .6, h - 6.4, .7, a, 0, .08); stripes(s, e * (w / 2 - .35), 0, tall + 1.9, .62, 9, (h - 6.6) / 9)
        if SNOWY[0]: s.box(.3, 1, tall + 1.3, w * .5, h * .3, .2, M["snow"], .1, .08)
def zid(s, rng):
    a, r = conc(); w, h = s.w, s.h; s.box(0, 0, -1, w + .05, h, 5.4, a, 0, .1); s.box(0, 0, 4.4, w, h * .5, .06, r, 0, 0)
    for q in (-1, 1):
        for k in range(3): s.box(-w / 3 + k * w / 3, q * (h / 2 - .25), 4.4, w / 5, .5, .7, a, 0, .06)
    if SNOWY[0]: s.box(rng.normal(0, .5), 0, 4.45, w * .6, h * .5, .2, M["snow"], 0, .08)
    s.rod((-w / 2, 0, 5.6), (w / 2, 0, 5.6), .06, M["metal"], seg=6)
def turn(x, y, r, rng):
    a, f = conc(); cyl(x, y, -1, r, 8.4, a, 40, .2); cyl(x, y, 7.4, r * 1.1, .7, f, 40, .12); cyl(x, y, 8.1, r * .55, .7, M["metal"], 24, .12); t = rng.random() * 6
    rod((x, y, 8.6), (x + math.cos(t) * r * 1.25, y + math.sin(t) * r * 1.25, 8.9), .16, M["metal"], seg=10)
    for k in range(8): b = k * math.tau / 8; box(x + math.cos(b) * r * .98, y + math.sin(b) * r * .98, 8.1, .5, .9, .6, a, b, .06)
RECTS = {f.__name__: f for f in (block, hall, cont, bunker, wreck, farm, barn, hay, tractor, adobe, temple, tent, logs, cabin, radar, villa, kiosk, boat, pier, port, quay, poarta, zid)}
ROUND = {f.__name__: f for f in (tank, silo, cactus, umbrella, light, turn)}
