"""Models every unit from code and renders colour + normal sprites (facing +X)."""
import bpy, sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bmesh, kit
from kit import *
OUT = sys.argv[1]; ONLY = sys.argv[2].split(",") if len(sys.argv) > 2 and sys.argv[2] else None; SPP = int(sys.argv[3]) if len(sys.argv) > 3 else 48
os.makedirs(OUT, exist_ok=True)
reset()
M = dict(
    steel=paint("steel", (.10, .11, .12), .45, .5), dark=paint("dark", (.035, .037, .04), .6, .3),
    gun=paint("gun", (.06, .065, .07), .35, .8, .8), conc=paint("conc", (.30, .28, .25), .9, 0, .3, (.45, .43, .40), 2),
    sand=paint("sand", (.42, .33, .20), .6, .1), rust=paint("rust", (.45, .16, .05), .6, .2),
    brass=paint("brass", (.62, .40, .12), .35, .8, .3), hazard=paint("hazard", (.75, .42, .04), .5, .1, .8),
    white=paint("white", (.52, .53, .52), .45, .2), olive=paint("olive", (.16, .19, .08), .7, .1), camo=paint("camo", (.23, .22, .12), .75, .1, .6, dirt=.7, scale=1.6), orange=paint("orange", (.55, .20, .03), .55, .1),
    copperpaint=paint("copperpaint", (.20, .24, .30), .5, .3), copper=paint("copper", (.60, .25, .09), .3, .9, .2), chrome=paint("chrome", (.55, .57, .60), .18, .95, .1), crystal=paint("crystal", (.45, .80, .95), .2, 0, .9, (.9, .97, 1), dirt=.3),
    beam=paint("beam", (1, .10, .06), emit=2.2), spark=paint("spark", (.55, .70, 1), emit=3), coal=paint("coal", (1, .35, .05), emit=2.2), bluefire=paint("bluefire", (.15, .5, 1), emit=2.6),
    ice=paint("ice", (.10, .42, .55), .4, .4), glow=paint("glow", (.25, .85, 1), emit=2.5),
    enemy=paint("enemy", (.20, .23, .10), .7, .1, .5, (.36, .34, .25)), enemy2=paint("enemy2", (.145, .165, .085), .7, .1, .5, (.34, .32, .24)),
    red=paint("red", (.45, .035, .02), .6, .1), tyre=paint("tyre", (.02, .02, .02), .9, 0, 0), glass=paint("glass", (.03, .06, .08), .1, .3, 0),
    gas=paint("gas", (.16, .34, .05), .45, .2, .5), toxic=paint("toxic", (.35, 1, .08), emit=2),
    canvas=paint("canvas", (.30, .27, .15), .95, 0, 0, scale=6), skin=paint("skin", (.5, .3, .2), .8, 0, 0))

def camo(m, *tones, scale=.55):
    """Turns the grime of a painted material into blotches of several tones."""
    r = next(n for n in m.node_tree.nodes if n.type == "VALTORGB"); t = r.inputs[0].links[0].from_node; t.inputs["Scale"].default_value = scale; t.inputs["Detail"].default_value = 3; e = r.color_ramp; e.interpolation = "CONSTANT"
    while len(e.elements) < len(tones): e.elements.new(.5)
    for i, c in enumerate(tones): e.elements[i].position = 0 if i == 0 else .40 + .28 * i / len(tones); e.elements[i].color = (*c, 1)
camo(M["enemy"], (.125, .15, .06), (.20, .235, .10), (.30, .265, .155)); camo(M["enemy2"], (.085, .10, .048), (.15, .17, .085), (.21, .19, .115))
FANCY = set()   # paints whose large plates get seams, a raised panel and bolts
_box = kit.box
def box(x, y, z, sx, sy, sz, mat, rot=0, bevel=0.04, tilt=0):
    o = _box(x, y, z, sx, sy, sz, mat, rot, bevel, tilt)
    if mat.name.split(".")[0] in FANCY and not tilt and sx > .95 and sy > .75:
        t = z + sz; c, q = math.cos(rot), math.sin(rot); _box(x, y, t - .03, sx * .80, sy * .74, .045, M["dark"], rot, 0); _box(x, y, t - .03, sx * .80 - .11, sy * .74 - .11, .07, mat, rot, .02)
        if sx > 1.8: _box(x + c * sx * .12, y + q * sx * .12, t - .02, .07, sy * .70, .062, M["dark"], rot, 0)
        for u in (-1, 1):
            for v in (-1, 1): a, b = u * (sx / 2 - .17), v * (sy / 2 - .15); cyl(x + a * c - b * q, y + a * q + b * c, t - .02, .065, .07, M["steel"], 6, 0)
    return o
FANCY |= {"enemy", "enemy2", "white", "sand", "rust", "olive", "camo", "orange", "ice", "copperpaint", "canvas"}

# ---- turrets (unit = metre-ish, sprite window 10 wide) ----
# The silhouette tells the kind; the paint and the glowing trim tell the level: own colour, green, blue, gold.
RANK = [None, (.075, .20, .06), (.04, .115, .29), (.46, .285, .045)]   # muted, so that plates and bolts show; the glowing trim is what shines
GLOW = [None, (.25, 1, .18), (.12, .45, 1), (1, .62, .08)]
BODY = [None] + [paint(f"body{i}", RANK[i], .4, .25 + .15 * i, .7, dirt=.35) for i in (1, 2, 3)]; FANCY |= {"body1", "body2", "body3"}
TRIM = [M["steel"]] + [paint(f"trim{i}", GLOW[i], emit=.85) for i in (1, 2, 3)]
def body(lv, own): return BODY[lv] or M[own]

def wedge(a, r0, r1, w0, w1, z, h, m):
    """A slab between two radii, w0 wide inside and w1 outside, turned by a."""
    bm = bmesh.new(); f = [bm.verts.new((r, v, zz)) for zz in (0, h) for r, v in ((r0, -w0 / 2), (r1, -w1 / 2), (r1, w1 / 2), (r0, w0 / 2))]
    for q in ((3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)): bm.faces.new([f[i] for i in q])
    return kit._add(bm, m, (0, 0, z), Euler((0, 0, a)).to_quaternion(), .07)
def base(lv, br=0):
    """The platform. From level 3 on its outline tells the direction: 1 = a star of armour blades, 2 = a square fort, 3 = three round pods. Level 4 stands for the two highest."""
    c3 = min(lv, 3); P, G = BODY[c3], TRIM[c3]; top = lv >= 4
    cyl(0, 0, 0, 4.3 if br == 0 else 4.0, .5, M["conc"], 12, .12); cyl(0, 0, .5, 3.6, .35, M["dark"], 48, .08); torus(0, 0, .87, 3.1, .16 if br == 0 else .12, G); cyl(0, 0, .85, 2.3, .3, M["steel"], 48, .06)
    for i in range(24): a = i * math.tau / 24; box(math.cos(a) * 2.72, math.sin(a) * 2.72, .84, .34, .08, .05, M["steel"], a, 0)   # a tread plate around the turntable
    if br == 0:
        for i in range(12): a = i * math.tau / 12 + .13; cyl(math.cos(a) * 3.85, math.sin(a) * 3.85, .5, .17, .22, M["steel"], 6, .03)
        for i in range(6):
            a = i * math.tau / 6; c, q = math.cos(a), math.sin(a)
            if lv == 0: box(c * 3.35, q * 3.35, .85, .9, .5, .12, M["hazard"], a, .03)
            else: box(c * 3.75, q * 3.75, .5, 1.0, 1.35, .65, M["steel"], a, .1); box(c * 3.72, q * 3.72, 1.1, .7, 1.0, .12, P, a, .04); box(c * 4.0, q * 4.0, 1.2, .14, .7, .05, G, a, 0)
        return
    if br == 1:
        n = 8
        for i in range(n):
            a = (i + .5) * math.tau / n; wedge(a, 3.05, 4.95, 1.75, .28, .4, .75 + .1 * c3, M["steel"]); wedge(a, 3.3, 4.55, 1.05, .30, 1.1 + .1 * c3, .14, P); wedge(a, 3.45, 4.2, .2, .1, 1.22 + .1 * c3, .08, G)
            if lv >= 3: b = i * math.tau / n; cyl(math.cos(b) * 3.85, math.sin(b) * 3.85, .5, .26, .7, M["gun"], 8, .05, .1)
            if top: b = i * math.tau / n; wedge(b, 3.5, 4.6, .5, .12, .5, 1.0, P); cyl(math.cos(b) * 4.0, math.sin(b) * 4.0, 1.45, .13, .16, G, 10, 0)
    elif br == 2:
        for i in range(4):
            a = i * math.tau / 4 + math.tau / 8; c, q = math.cos(a), math.sin(a); box(c * 4.0, q * 4.0, .1, 2.0, 2.9, 1.1 + .1 * c3, M["conc"], a, .3); box(c * 3.95, q * 3.95, 1.1 + .1 * c3, 1.35, 2.1, .22, P, a, .08); box(c * 4.45, q * 4.45, 1.3 + .1 * c3, .16, 1.5, .08, G, a, 0)
            a = i * math.tau / 4; c, q = math.cos(a), math.sin(a); box(c * 3.75, q * 3.75, .4, .9, 2.0, .8, M["steel"], a, .12)
            for v in (-.55, 0, .55): cyl(c * 3.8 - q * v, q * 3.8 + c * v, 1.2, .15, .14, M["dark"], 6, .02)
            if lv >= 3: box(c * 4.15, q * 4.15, 1.0, .5, 1.2, .5, P, a, .1)
            if top: box(c * 4.3, q * 4.3, 1.45, .14, .9, .08, G, a, 0); a += math.tau / 8; cyl(math.cos(a) * 3.7, math.sin(a) * 3.7, 1.6, .42, .5, M["gun"], 12, .06); cyl(math.cos(a) * 3.7, math.sin(a) * 3.7, 2.1, .2, .1, G, 12, 0)
    else:
        for i in range(3):
            a = i * math.tau / 3 + math.pi / 2; c, q = math.cos(a), math.sin(a); cyl(c * 3.45, q * 3.45, .1, 1.45, 1.2, M["steel"], 32, .15); cyl(c * 3.5, q * 3.5, 1.3, 1.05, .25, P, 32, .08); cyl(c * 3.5, q * 3.5, 1.55, .52 + .06 * c3, .16, G, 24, .03); torus(c * 3.5, q * 3.5, 1.5, .82, .06, M["dark"], 32, 6)
            for k in range(-2, 3): b = a + math.tau / 6 + k * .17; box(math.cos(b) * 3.85, math.sin(b) * 3.85, .5, .55, .34, .55 + .1 * (k % 2), M["dark"], b, .05)
            for r_ in (3.98, 4.16) if lv >= 3 else (4.0,):
                for k in range(7): b0, b1 = a + .45 + k * .17, a + .45 + (k + 1) * .17; rod((math.cos(b0) * r_, math.sin(b0) * r_, 1.05), (math.cos(b1) * r_, math.sin(b1) * r_, 1.05), .08, M["copper"], 8)
            if top: b = a + math.tau / 6; cyl(math.cos(b) * 4.05, math.sin(b) * 4.05, .5, .6, 1.0, P, 24, .08); cyl(math.cos(b) * 4.05, math.sin(b) * 4.05, 1.5, .3, .12, G, 16, .02)

def stripes(lv, x, y, L):   # glowing marks in the level's colour on both sides
    for s in (-1, 1): box(x, s * y, 2.62, L, .13, .08, TRIM[lv] if lv else M["hazard"], 0, 0)

# Every turret takes (level, branch): branch 0 for the first two levels, then 1 or 2 for the direction chosen.
def mg(lv, br):
    P = body(lv, "sand"); cyl(0, 0, 1.2, 1.6 + .12 * lv, .5, M["steel"], 24, .08); box(-.4, 0, 1.6, 2.6, 1.7 + .15 * lv, 1.0, P, 0, .15); box(-1.3, 0, 2.6, .8, 1.1, .3, M["steel"], 0, .06)
    if br == 0:
        box(.2, 0, 2.6, .5, .5, .35, M["glass"], 0, .06)
        for y, z in [(-.45, 0), (.45, 0)] if lv == 0 else [(-.6, 0), (0, .25), (.6, 0)]:
            L = 3.6 + .4 * lv; rod((.7, y, 2.1 + z), (L, y, 2.1 + z), .15, M["gun"]); rod((.9, y, 2.1 + z), (2.2, y, 2.1 + z), .23, M["dark"]); rod((L - .5, y, 2.1 + z), (L, y, 2.1 + z), .21, M["gun"])
    elif br == 1:   # rotary: bundles of thin barrels
        for y in ([0] if lv == 2 else [-.85, .85]):
            R = .62 if lv == 2 else .55; rod((.7, y, 2.2), (1.7, y, 2.2), R + .2, P, 24, .06); rod((4.05, y, 2.2), (4.25, y, 2.2), R + .14, M["dark"], 24); rod((2.7, y, 2.2), (2.85, y, 2.2), R + .16, TRIM[lv], 24)
            for k in range(7): a = k * math.tau / 7; rod((1.6, y + math.cos(a) * R * .72, 2.2 + math.sin(a) * R * .72), (4.6, y + math.cos(a) * R * .72, 2.2 + math.sin(a) * R * .72), .14, M["gun"], 10)
    else:   # heavy calibre: two long guns behind a shield
        for y in (-.62, .62):
            L = 4.5 + .25 * (lv - 2); rod((.7, y, 2.2), (L, y, 2.2), .22, M["gun"]); rod((.9, y, 2.2), (2.6, y, 2.2), .36, M["steel"]); box(L - .35, y, 1.9, .7, .72, .6, M["dark"], 0, .08); rod((3.0, y, 2.2), (3.2, y, 2.2), .31, TRIM[lv])
        for s in (-1, 1): box(1.35, s * 1.25, 1.5, .3, 1.5 + .3 * (lv - 2), 1.6, P, s * -.28, .08)
        box(-.2, 0, 2.6, 1.0, .5, .4, M["glass"], 0, .06)
    for s in (-1, 1):
        box(-.6, s * 1.45, 1.7, 1.5 + .2 * lv, .8, .8, P if lv else M["steel"], 0, .1)
        for k in range(5 + lv): rod((-1.2 + k * .22, s * .85, 2.62), (-1.2 + k * .22, s * 1.35, 2.5), .08, M["brass"], 10)
        if lv >= 1: box(-.4, s * .62, 2.6, 1.5, .12, .06, TRIM[lv], 0, 0)
        if lv >= 2: box(-.6, s * 2.0, 1.8, 1.2, .45, .65, M["steel"], 0, .08)
        if lv >= 3: box(-1.5, s * 2.1, 1.8, 1.0, .9, .9, P, s * .4, .12)

def cannon(lv, br):
    P = body(lv, "rust"); w = [1.9, 2.2, 2.5, 2.9][lv]; cyl(0, 0, 1.2, 1.9 + .1 * lv, .5, M["steel"], 8, .1); box(-.5, 0, 1.6, 3.0, w, 1.2, P, 0, .3); box(.9, 0, 1.6, .9, w * .72, 1.0, M["steel"], 0, .15); box(-1.5, 0, 2.8, .8, w * .6, .22, M["steel"], 0, .05); cyl(-.4, w * .2, 2.8, .38, .22, M["dark"], 20, .04)
    if br == 1:   # piercing: one very long barrel between rails
        rod((.9, 0, 2.2), (4.9, 0, 2.2), .24, M["gun"], 24)
        for s in (-1, 1): box(2.6, s * .42, 2.0, 3.4 + .5 * (lv - 2), .2, .42, P, 0, .04); [box(1.4 + k * .75, s * .42, 2.42, .3, .24, .06, TRIM[lv], 0, 0) for k in range(4 + lv - 2)]
        box(4.6, 0, 1.95, .5, .8, .5, M["dark"], 0, .06)
        if lv == 3: [box(-1.7, s * 1.5, 1.7, 1.6, .7, 1.1, M["steel"], s * .3, .1) for s in (-1, 1)]
    else:
        ys = [0] if lv < 3 else [-.72, .72]; r, L = [(.30, 4.0), (.38, 4.4), (.72, 3.5), (.62, 3.6)][lv]
        for y in ys:
            rod((.9, y, 2.2), (L, y, 2.2), r, M["gun"], 24); rod((1.1, y, 2.2), (2.3, y, 2.2), r * (1.45 if lv < 2 else 1.2), P if lv else M["steel"], 24)
            if lv >= 1: rod((L - .75, y, 2.2), (L, y, 2.2), r * (1.55 if lv < 2 else 1.22), M["dark"], 24); rod((L - .5, y, 2.2), (L - .35, y, 2.2), r * (1.7 if lv < 2 else 1.3), TRIM[lv], 24)
            if lv >= 2: rod((L - .04, y, 2.2), (L + .03, y, 2.2), r * .8, M["tyre"], 24)
        if br == 2: [cyl(-1.9 + (k % 2) * .5, (k - 1.5) * .55, 2.3, .22, .75, M["brass"], 14, .04, .1) for k in range(4)]
    for s in (-1, 1):
        if lv >= 1: box(-.7, s * w * .36, 2.8, 1.7, .13, .07, TRIM[lv], 0, 0)
        else: box(-1.0, s * w * .33, 2.8, .7, .12, .08, M["hazard"], 0, 0)
        if lv >= 2: box(-.6, s * (w / 2 + .2), 1.7, 2.3, .42, .95, P, 0, .08)

def cryo(lv, br):
    P = body(lv, "ice"); cyl(0, 0, 1.2, 1.9 + .1 * lv, .4, M["steel"], 6, .1); cyl(0, 0, 1.6, 1.25, .9, P, 24, .12); cyl(0, 0, 2.5, .62 + .06 * lv, .35, M["glow"], 24, .05)
    torus(0, 0, 2.55, 1.0, .1 + .03 * min(lv, 1), TRIM[lv]); torus(0, 0, 2.2, 1.28, .14, M["gun"])
    if br == 1:   # deep freeze: a crown of ice crystals
        n = 6 + 2 * (lv - 2)
        for i in range(n):
            a = i * math.tau / n; c, s = math.cos(a), math.sin(a); big = i % 2 == 0; L = 3.5 if big else 2.7
            rod((c * 1.1, s * 1.1, 1.9), (c * 1.9, s * 1.9, 1.9), .42, P, 6, .04); cone((c * 1.7, s * 1.7, 1.9), (c * L, s * L, 2.2), .46 if big else .34, M["crystal"])
            if big: cone((c * 1.8, s * 1.8, 2.0), (c * 2.6 - s * .7, s * 2.6 + c * .7, 2.3), .24, M["crystal"]); cone((c * 1.8, s * 1.8, 2.0), (c * 2.6 + s * .7, s * 2.6 - c * .7, 2.3), .24, M["crystal"])
        return
    n = 3 + lv if br == 0 else 4 + 2 * (lv - 2); R = 2.45 + .15 * lv
    for i in range(n):
        a = i * math.tau / n; c, s = math.cos(a), math.sin(a)
        rod((c * 1.1, s * 1.1, 2.0), (c * R, s * R, 1.7), .2 + .03 * lv, M["steel"]); cyl(c * R, s * R, 1.1, .5 + .04 * lv, 1.2, P, 20, .1); cyl(c * R, s * R, 2.3, .26, .14, M["glow"], 16, .02); torus(c * R, s * R, 2.3, .42, .06, TRIM[lv])
        if br == 2: rod((c * (R + .3), s * (R + .3), 1.8), (c * (R + 1.05), s * (R + 1.05), 1.7), .3, M["dark"], 16); rod((c * (R + 1.0), s * (R + 1.0), 1.7), (c * (R + 1.2), s * (R + 1.2), 1.7), .4, P, 16)   # nozzles that blow brittle cold

def cone(a, b, r, m):
    a, b = Vector(a), Vector(b); d = b - a; bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=r, radius2=.02, depth=d.length); return kit._add(bm, m, (a + b) / 2, d.to_track_quat('Z', 'Y'))

def laser(lv, br):
    P = body(lv, "white"); cyl(0, 0, 1.2, 1.7 + .1 * lv, .5, M["steel"], 32, .08); box(-.7, 0, 1.6, 2.4, 1.7 + .12 * lv, 1.0, P, 0, .25); box(-1.7, 0, 1.8, .8, 1.3, .9, M["dark"], 0, .08)
    for k in range(5): box(-1.95 + k * .16, 0, 2.7, .07, 1.2, .07, M["steel"], 0, 0)
    red = M["beam"]
    if br == 2:   # prism: one crystal feeds three heads
        cyl(.7, 0, 1.6, .95, .9, M["gun"], 6, .08); cyl(.7, 0, 2.5, .62, .5, red, 6, .02, .1)
        for a in (-.55, 0, .55) if lv == 2 else (-.8, -.4, 0, .4, .8): c, q = math.cos(a), math.sin(a); rod((.7 + c * .7, q * .7, 2.1), (.7 + c * 3.0, q * 3.0, 2.1), .2, M["gun"], 16); rod((.7 + c * 2.5, q * 2.5, 2.1), (.7 + c * 3.2, q * 3.2, 2.1), .34, P, 16); rod((.7 + c * 3.18, q * 3.18, 2.1), (.7 + c * 3.28, q * 3.28, 2.1), .24, red, 16)
    else:
        r = [.26, .32, .42, .55][lv]; L = [3.7, 4.0, 4.4, 4.6][lv]; rod((.3, 0, 2.2), (L, 0, 2.2), r, M["gun"], 24)
        for k in range(3 + lv): x = 1.0 + k * (L - 1.7) / (2 + lv); rod((x, 0, 2.2), (x + .22, 0, 2.2), r * 1.75, P if k % 2 else M["steel"], 24)
        rod((L - .02, 0, 2.2), (L + .12, 0, 2.2), r * .85, red, 24); rod((L - .35, 0, 2.2), (L, 0, 2.2), r * 1.45, M["dark"], 24)
        if br == 1: [rod((.2, s * 1.0, 2.0), (3.0 + .5 * (lv - 2), s * .62, 2.1), .17, M["brass"], 14) for s in (-1, 1)]; [ball(.2, s * 1.05, 2.0, .42, red) for s in (-1, 1)]
    box(-.6, 0, 2.6, 1.1, .3, .1, red, 0, 0); stripes(lv, -.6, .68, 1.6)
    if lv >= 2: [box(-.7, s * 1.35, 1.7, 1.9, .5, .8, M["steel"], 0, .1) for s in (-1, 1)]

def rocket(lv, br):
    P = body(lv, "olive"); cyl(0, 0, 1.2, 1.8 + .1 * lv, .5, M["steel"], 24, .08); box(-.9, 0, 1.6, 1.5, 1.5, .9, P, 0, .15)
    def missile(x, y, z, L, r): rod((x, y, z), (x + L, y, z), r, M["white"], 16); cone((x + L, y, z), (x + L + r * 2.6, y, z), r, M["red"]); [box(x + .15, y, z + s * r - .03, .45, r * 3.2 if s > 0 else .06, .06, M["red"], 0, 0) for s in (1,)]
    if br == 2:   # one or two heavy missiles on rails
        for y in ([0] if lv == 2 else [-.95, .95]): box(.5, y, 2.0, 5.0, .9, .35, M["steel"], 0, .06); box(-1.9, y, 1.9, .5, 1.3, .9, P, 0, .1); missile(-1.7, y, 2.75, 4.6, .46 if lv == 2 else .42); rod((.4, y, 2.75), (.65, y, 2.75), .49, TRIM[lv])
    else:
        n, m = [(1, 2), (1, 3), (2, 4), (2, 5)][lv]; gy = 1.9 + .2 * lv if br else 1.5 + .3 * lv; W = gy / (m / 2) * .5
        for s in (-1, 1):
            y0 = s * (.55 + gy * .5) if lv >= 2 else s * .95; half = gy * .5 if lv >= 2 else .62 + .1 * lv; k = m if lv >= 2 else 2 + (lv > 0)
            box(.3, y0, 1.7, 3.3 + .3 * lv, half * 2, 1.2 + .15 * lv, P, 0, .12); box(.6, y0, 2.9 + .15 * lv, .3, half * 2.02, .07, TRIM[lv] if lv else M["hazard"], 0, 0)
            [cyl(-.75 + 1.0 * p_, y0 + (q - (k - 1) / 2) * half * 2 / k, 2.85 + .15 * lv, half / k * .72, .1, M["dark"], 18, .02) for q in range(k) for p_ in range(3) if br == 1]
            for q in range(k): yy = y0 + (q - (k - 1) / 2) * half * 2 / k; rod((1.9 + .15 * lv, yy, 2.35), (2.05 + .15 * lv, yy, 2.35), half / k * .85, M["dark"], 14); cone((1.95 + .15 * lv, yy, 2.35), (2.6 + .15 * lv, yy, 2.35), half / k * .7, M["red"])
    cyl(-1.0, 0, 2.5, .5, .25, M["dark"], 20, .04); stripes(lv, -1.0, .6, 1.0)

def tesla(lv, br):
    P = body(lv, "copperpaint"); cyl(0, 0, 1.2, 2.0 + .1 * lv, .4, M["dark"], 32, .08); el = M["spark"]
    for k in range(4 + lv): torus(0, 0, 1.75 + k * .22, 1.35 - k * .09, .15, M["copper"], 40, 8)
    top = 2.7 + lv * .22; ball(0, 0, top, .72 + .08 * lv, M["chrome"], 1, 1, .7); cyl(0, 0, top + .42, .3, .12, el, 20, .02); torus(0, 0, top - .1, 1.05 + .08 * lv, .11, TRIM[lv] if lv else M["steel"])
    n = [3, 4, 6, 8][lv] if br != 2 else [0, 0, 3, 4][lv]
    for i in range(n):
        a = i * math.tau / n; c, s = math.cos(a), math.sin(a)
        if br == 2: box(c * 2.6, s * 2.6, 1.2, 1.7, 1.5, 1.2, P, a, .12); cyl(c * 2.6, s * 2.6, 2.4, .5, .6, M["chrome"], 20, .08); cyl(c * 2.6, s * 2.6, 3.0, .24, .08, el, 14, 0); rod((c * 1.2, s * 1.2, 2.2), (c * 2.4, s * 2.4, 2.6), .16, M["copper"])   # big capacitors
        else: rod((c * 1.5, s * 1.5, 1.5), (c * 2.9, s * 2.9, 2.0), .14, M["steel"], 12); ball(c * 3.0, s * 3.0, 2.1, .32 + .03 * lv, M["chrome"]); box(c * 2.1, s * 2.1, 1.5, .8, .4, .35, P, a, .06); cyl(c * 3.0, s * 3.0, 2.38, .14, .07, el, 12, 0)

def flame(lv, br):
    P = body(lv, "orange"); cyl(0, 0, 1.2, 1.8 + .1 * lv, .5, M["steel"], 24, .08); box(-.2, 0, 1.6, 2.2, 1.6, .9, P, 0, .15); hot = M["coal"] if br != 2 else M["bluefire"]
    for s in (-1, 1): r = .55 + .09 * lv; rod((-2.3 - .1 * lv, s * (.75 + .06 * lv), 2.2), (-.5, s * (.75 + .06 * lv), 2.2), r, M["red"] if not lv else P, 24, .12); rod((-1.6, s * (.75 + .06 * lv), 2.2), (-1.4, s * (.75 + .06 * lv), 2.2), r * 1.06, TRIM[lv] if lv else M["hazard"], 24)
    if br == 1:   # napalm: two wide mouths
        for y in (-.6, .6): rod((.7, y, 2.2), (3.0, y, 2.2), .27, M["gun"], 20); cylx(2.8, 3.9 + .2 * (lv - 2), y, 2.2, .3, .62, M["dark"]); rod((3.86 + .2 * (lv - 2), y, 2.2), (3.95 + .2 * (lv - 2), y, 2.2), .44, hot, 20)
        if lv == 3: cyl(-.2, 0, 2.5, .7, .8, M["steel"], 24, .1); torus(-.2, 0, 3.2, .7, .08, TRIM[lv])
    else:
        L = [3.3, 3.6, 4.2, 4.5][lv]; rod((.7, 0, 2.2), (L, 0, 2.2), .26 + .04 * lv, M["gun"], 20); cylx(L - .7, L, 0, 2.2, .3, .5 + .05 * lv if br == 0 else .42, M["dark"]); rod((L - .04, 0, 2.2), (L + .05, 0, 2.2), .33, hot, 20)
        if br == 2: [torus_x(1.2 + k * .5, 0, 2.2, .5, .09, TRIM[lv]) for k in range(3 + lv)]
    for s in (-1, 1): rod((-.4, s * .5, 2.7), (1.6, s * .22, 2.45), .1, M["brass"], 10)
def cylx(x0, x1, y, z, r0, r1, m):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=24, radius1=r0, radius2=r1, depth=x1 - x0); kit._add(bm, m, ((x0 + x1) / 2, y, z), Vector((1, 0, 0)).to_track_quat('Z', 'Y'), .03)
def torus_x(x, y, z, R, r, m): rod((x - r, y, z), (x + r, y, z), R, m, 24)

def arty(lv, br):
    P = body(lv, "camo"); cyl(0, 0, 1.2, 2.3 + .05 * lv, .45, M["steel"], 12, .1)
    for s in (-1, 1): box(-1.9, s * 1.5, 1.2, 2.8, .5, .5, M["steel"], s * -.45, .08); box(-3.0, s * 2.05, 1.0, .5, 1.0, .5, M["dark"], s * -.45, .06)
    ys = [-.95, 0, .95] if br == 1 else [0]; r, L = [(.36, 4.4), (.42, 4.6), (.34, 4.6), (.38, 4.8)][lv] if br != 2 else [0, 0, (.82, 4.3), (.98, 4.5)][lv]
    box(-.6, 0, 1.6, 2.6, 1.7 + (1.3 if br == 1 else .25 * lv), 1.1, P, 0, .2)
    for y in ys:
        rod((-.4, y, 2.3), (L, y, 2.5), r, M["gun"], 24); rod((-1.0, y, 2.25), (1.4, y, 2.37), r * 1.45, P, 24, .05); rod((1.9, y, 2.4), (2.2, y, 2.41), r * 1.25, TRIM[lv] if lv else M["hazard"], 24)
        if br == 2: rod((L - .05, y, 2.5), (L + .04, y, 2.5), r * .78, M["tyre"], 24); rod((L - .6, y, 2.5), (L, y, 2.5), r * 1.14, M["dark"], 24)
        else: box(L - .3, y, 2.2, .7, r * 3.4, .6, M["dark"], 0, .06)
    for s in (-1, 1): rod((0, s * .55, 2.75), (2.0, s * .4, 2.75), .14, M["steel"], 12); box(-1.4, s * (1.1 + (.6 if br == 1 else .1 * lv)), 1.7, 1.2, .3, 1.0, P, 0, .06)
    if lv >= 2: [box(.55, s * (1.5 + (.5 if br == 1 else .2)), 1.5, .3, 1.3, 1.7, P, s * -.2, .08) for s in (-1, 1)]
    for k in range(2 + lv): cyl(-2.2, (k - (1 + lv) / 2) * .5, 1.7, .2, .8, M["brass"], 12, .03, .08)

# ---- enemies (window sizes differ) ----
paint_green, spark_green = paint("cross", (.02, .38, .09), .5), paint("sparkgreen", (.15, 1, .3), emit=2)
violet = paint("violet", (.45, .12, 1), .5, emit=2.5)
def wheel(x, y, r=.55, w=.45):
    rod((x, y - w / 2, r), (x, y + w / 2, r), r, M["tyre"], 20); rod((x, y - w / 2 - .02, r), (x, y + w / 2 + .02, r), r * .5, M["steel"], 12)

def buggy():
    for x in (-1.6, 1.6):
        for y in (-1.15, 1.15): wheel(x, y)
    box(0, 0, .5, 5.0, 1.9, .55, M["enemy"], 0, .12)
    box(1.65, 0, 1.0, 1.6, 1.7, .35, M["enemy"], 0, .15)
    for y in (-1.1, 1.1):
        for x in (-1.6, 1.6): box(x, y, 1.05, 1.4, .55, .14, M["enemy2"], 0, .05)
    box(.75, 0, 1.3, .14, 1.6, .55, M["glass"], 0, .03, tilt=-.4)
    box(-.05, 0, 1.0, 1.2, 1.7, .25, M["dark"], 0, .05)
    for y in (-.42, .42): box(-.15, y, 1.2, .6, .6, .2, M["canvas"], 0, .08); ball(-.1, y, 1.75, .27, M["enemy2"])
    box(-1.65, 0, 1.0, 1.5, 1.7, .45, M["canvas"], 0, .18)
    for y in (-.4, .4): rod((-2.3, y, 1.55), (-1.0, y, 1.55), .17, M["enemy2"])
    rod((-.7, 0, 1.9), (1.2, 0, 2.0), .07, M["gun"]); box(-.7, 0, 1.6, .5, .35, .35, M["dark"], 0, .04)
    for y in (-.6, .6): cyl(2.5, y, .85, .16, .15, M["brass"], 12, 0)
    box(1.7, 0, 1.44, .5, .5, .03, M["red"], .78, 0)
    for y in (-.92, .92): rod((-.75, y, 1.1), (-.75, y, 2.0), .06, M["gun"], 8); rod((.65, y, 1.3), (-.75, y, 2.0), .06, M["gun"], 8)
    rod((-.75, -.92, 2.0), (-.75, .92, 2.0), .07, M["gun"], 8); rod((2.62, -.8, .9), (2.62, .8, .9), .1, M["steel"], 10); box(-2.62, .35, .95, .3, .6, .6, M["rust"], 0, .06); rod((-2.65, -.45, 1.25), (-2.45, -.45, 1.25), .42, M["tyre"], 18); rod((-2.2, .8, 1.4), (-3.0, .95, 2.9), .03, M["gun"], 6)

def tank():
    for s in (-1, 1):
        box(0, s * 1.75, .1, 7.0, .95, 1.1, M["tyre"], 0, .3)
        for k in range(17): box(-3.3 + k * .41, s * 1.75, 1.15, .24, .98, .1, M["gun"], 0, .02)
        box(-.1, s * 1.62, 1.28, 6.2, .62, .12, M["enemy2"], 0, .04)
        for k in range(3): box(-2.2 + k * 1.5, s * 1.65, 1.4, .9, .5, .28, M["enemy"], 0, .07)
    box(0, 0, .5, 6.3, 2.6, 1.0, M["enemy"], 0, .22)
    box(2.7, 0, .9, 1.0, 2.4, .45, M["enemy2"], 0, .1, tilt=.35)
    for k in range(6): box(-2.75 + k * .2, 0, 1.5, .09, 1.7, .08, M["dark"], 0, 0)
    cyl(.1, 0, 1.5, 1.45, .85, M["enemy"], 10, .22, 1.15); box(-1.1, 0, 1.6, 1.0, 1.7, .6, M["enemy2"], 0, .12)
    rod((1.1, 0, 1.95), (4.6, 0, 1.95), .17, M["enemy2"]); rod((4.1, 0, 1.95), (4.6, 0, 1.95), .27, M["dark"]); rod((1.0, 0, 1.95), (2.0, 0, 1.95), .3, M["enemy"])
    cyl(-.2, .45, 2.35, .36, .16, M["enemy2"], 18, .04); cyl(-.2, -.45, 2.35, .3, .12, M["dark"], 18, .04)
    rod((-.2, .45, 2.65), (.9, .55, 2.7), .06, M["gun"]); box(-1.1, 0, 2.28, .55, .55, .03, M["red"], .78, 0)
    for s in (-1, 1):   # tool boxes, tow cable, smoke launchers, bricks of extra armour
        for k in range(5): box(.55 + math.cos(s * (.35 + k * .32)) * 1.28, math.sin(s * (.35 + k * .32)) * 1.28, 1.85, .34, .34, .3, M["enemy2"], s * (.35 + k * .32), .05)
        for k in range(3): rod((.9 - k * .02, s * (1.05 + k * .2), 1.75), (1.35 - k * .1, s * (1.2 + k * .22), 1.95), .08, M["gun"], 8)
        rod((-3.1, s * 1.05, 1.58), (1.6, s * 1.12, 1.58), .06, M["rust"], 8); rod((3.15, s * .85, 1.35), (3.3, s * .85, 1.35), .15, M["brass"], 12); box(-3.25, s * .7, .9, .4, .9, .6, M["canvas"], 0, .08)
    rod((-3.35, -.75, 1.5), (-3.35, .75, 1.5), .2, M["enemy2"], 14); rod((-1.4, -.6, 2.2), (-2.2, -.9, 3.6), .03, M["gun"], 6)

def soldier(f, job=0):
    """A man on foot. job: 0 = rifle, 1 = steel shield, 2 = medic, 3 = rocket launcher, 4 = heavy armour."""
    p = math.sin(f / 6 * math.tau); suit, dark = M["enemy"], M["enemy2"]
    for s in (-1, 1):
        x = p * s * .5; rod((0, s * .17, .95), (x * .6, s * .19, .5), .17, dark, 10); rod((x * .6, s * .19, .5), (x, s * .19, .1), .14, dark, 10); box(x + .1, s * .19, 0, .46, .22, .18, M["dark"], 0, .05); ball(x * .6 + .06, s * .19, .52, .12, M["canvas"])
    ball(0, 0, 1.25, .38, suit, .8, 1.15, 1.1); _box(.02, 0, 1.12, .42, .62, .42, M["canvas"], 0, .1)   # vest
    for v in (-.2, 0, .2): _box(.25, v, 1.12, .14, .15, .24, dark, 0, .03)
    for s in (-1, 1): ball(0, s * .42, 1.5, .17, dark)
    if job == 2:
        _box(-.36, 0, 1.0, .36, .66, .72, M["white"], 0, .08); cross(-.36, 0, 1.73, .25, paint_green)
    else: _box(-.36, 0, 1.0, .3, .56, .62, M["canvas"], 0, .08); rod((-.38, -.3, 1.68), (-.38, .3, 1.68), .1, dark, 10)
    ball(.05, 0, 1.85, .25, dark); torus(.06, 0, 1.80, .235, .045, dark, 24, 6); ball(.15, 0, 1.76, .18, M["skin"]); _box(.2, 0, 1.86, .07, .26, .08, M["glass"], 0, .02)
    if job == 4:   # steel from helmet to shins and a heavy machine gun
        _box(.12, 0, 1.0, .52, .74, .62, M["steel"], 0, .12); _box(.40, 0, 1.12, .06, .40, .34, M["dark"], 0, .02); _box(-.40, 0, 1.0, .40, .68, .80, M["dark"], 0, .08); _box(-.40, 0, 1.80, .24, .44, .05, M["hazard"], 0, 0)
        for s in (-1, 1): ball(-.02, s * .52, 1.55, .27, M["chrome"], 1.25, 1, .8); _box(-.02, s * .53, 1.76, .32, .10, .04, M["red"], 0, 0); _box(p * s * .4 + .1, s * .19, .3, .16, .26, .42, M["steel"], 0, .04)
        ball(.06, 0, 1.92, .30, M["enemy"], 1.05, 1, .95); _box(.29, 0, 1.90, .10, .34, .10, M["glass"], 0, .02); _box(-.02, 0, 2.18, .40, .07, .06, M["dark"], 0, .02)
        for s in (-1, 1): rod((0, s * .46, 1.45), (.55, s * .12 - .1, 1.25), .12, M["steel"], 10); ball(.56, s * .1 - .1, 1.25, .10, M["dark"])
        rod((.1, -.12, 1.32), (1.12, -.02, 1.32), .10, M["gun"], 12); rod((1.06, -.02, 1.32), (1.24, 0, 1.32), .14, M["dark"], 12); _box(.35, -.12, 1.15, .55, .24, .28, M["dark"], 0, .03); _box(.4, .16, 1.1, .3, .26, .28, M["olive"], 0, .03)
    elif job == 1:   # hides behind a plate as wide as he is
        for s in (-1, 1): rod((0, s * .42, 1.5), (.5, s * .25, 1.35), .1, suit, 10)
        o = _box(.68, 0, .2, .13, 1.30, 1.75, M["steel"], 0, .05); _box(.76, 0, 1.45, .06, .5, .2, M["glass"], 0, .02); _box(.70, 0, 1.93, .10, 1.1, .06, M["hazard"], 0, 0); rod((.55, .42, 1.55), (1.15, .42, 1.55), .05, M["gun"], 8)
        for v in (-.5, .5): _box(.60, v, .3, .16, .16, 1.55, M["dark"], 0, .03)
    elif job == 3:
        for s in (-1, 1): rod((0, s * .42, 1.5), (.42, s * .12 - .2, 1.6), .1, suit, 10); ball(.44, s * .1 - .2, 1.62, .09, M["skin"])
        rod((-.85, -.3, 1.85), (.95, -.3, 1.85), .13, M["olive"], 14); rod((-.95, -.3, 1.85), (-.80, -.3, 1.85), .19, M["dark"], 14); cone((.95, -.3, 1.85), (1.38, -.3, 1.85), .19, M["red"]); _box(.2, -.44, 1.92, .22, .08, .14, M["dark"], 0, .02)
    else:
        for s in (-1, 1): rod((0, s * .42, 1.5), (.48, s * .16, 1.3), .1, suit, 10); ball(.5, s * .15, 1.3, .09, M["skin"])
        if job == 0: rod((.1, -.16, 1.32), (1.15, .06, 1.32), .055, M["gun"], 8); _box(.42, -.08, 1.2, .1, .1, .22, M["dark"], .2, .02); rod((-.1, -.2, 1.32), (.12, -.15, 1.32), .08, M["wood"] if "wood" in M else M["rust"], 8)
        else: _box(.62, 0, 1.05, .3, .42, .26, M["white"], 0, .05); cross(.62, 0, 1.32, .13, paint_green)
def rider(x, y, z, lean=.35, gun=False):
    suit, dark = M["enemy"], M["enemy2"]
    for s in (-1, 1): rod((x - .1, y + s * .2, z), (x + .45, y + s * .34, z - .15), .16, dark, 10); rod((x + .45, y + s * .34, z - .15), (x + .25, y + s * .36, z - .6), .13, dark, 10)
    ball(x + .05, y, z + .35, .36, suit, 1.15, 1.05, 1); _box(x - .2, y, z + .2, .34, .52, .5, M["canvas"], .1, .08)
    for s in (-1, 1): ball(x + .12, y + s * .36, z + .5, .15, dark); rod((x + .12, y + s * .38, z + .5), (x + .72, y + s * .42, z + .3), .1, suit, 10); ball(x + .74, y + s * .42, z + .3, .1, M["dark"])
    _box(x + .1, y, z + .12, .5, .60, .44, M["steel"], 0, .1)
    for s in (-1, 1): ball(x + .08, y + s * .40, z + .56, .21, M["steel"], 1.2, 1, .8)   # plates over chest and shoulders
    ball(x + lean, y, z + .8, .26, dark, 1.1, 1, 1); _box(x + lean + .16, y, z + .8, .13, .34, .14, M["glass"], 0, .03); _box(x + lean - .02, y, z + 1.04, .3, .07, .04, M["red"], 0, 0)
def bike(y=0):
    for x in (-1.25, 1.25): wheel(x, y, .62, .26); _box(x, y, 1.18, .85, .34, .07, M["enemy"], 0, .03)
    _box(-.1, y, .5, 1.5, .42, .55, M["gun"], 0, .08); ball(.35, y, 1.2, .42, M["enemy"], 1.35, .72, .6); _box(-.55, y, 1.15, 1.05, .42, .16, M["dark"], 0, .07)
    for s in (-1, 1):
        rod((1.25, y + s * .2, .65), (.88, y + s * .2, 1.45), .06, M["chrome"], 8); rod((.86, y, 1.5), (.72, y + s * .55, 1.5), .06, M["gun"], 8); rod((-.2, y + s * .3, .5), (-1.75, y + s * .32, .62), .09, M["chrome"], 10); _box(-1.15, y + s * .42, .85, .75, .3, .5, M["canvas"], 0, .08); rod((0, y + s * .2, .75), (0, y + s * .52, .75), .16, M["steel"], 12)
    rod((1.2, y, 1.42), (1.42, y, 1.42), .2, M["brass"], 14); rod((1.42, y, 1.42), (1.44, y, 1.42), .16, M["white"], 14); _box(-1.62, y, 1.25, .1, .3, .12, M["red"], 0, .02)
def moto(): bike(); rider(-.35, 0, 1.35)
def sidecar():   # a gunner rides beside the driver
    bike(.55); rider(-.35, .55, 1.35); wheel(-.35, -1.45, .55, .24); _box(-.35, -1.45, 1.05, .8, .32, .07, M["enemy"], 0, .03); rod((-.3, .3, .6), (-.3, -1.4, .6), .08, M["gun"], 8); rod((.7, .3, .7), (.6, -.6, .7), .07, M["gun"], 8)
    ball(.35, -.72, .85, .62, M["enemy"], 1.7, .82, .75); _box(-.35, -.72, .5, 1.5, .98, .7, M["enemy"], 0, .2); _box(-.3, -.72, 1.18, .85, .66, .06, M["dark"], 0, .04); _box(-1.2, -.72, .8, .4, .8, .5, M["canvas"], 0, .08)
    ball(-.3, -.72, 1.45, .32, M["enemy2"]); ball(-.2, -.72, 1.85, .25, M["enemy2"]); _box(-.05, -.72, 1.85, .1, .3, .12, M["glass"], 0, .02); rod((.1, -.72, 1.62), (1.75, -.72, 1.6), .075, M["gun"], 10); _box(.35, -.72, 1.45, .5, .24, .26, M["dark"], 0, .04); _box(.3, -.98, 1.4, .3, .24, .22, M["olive"], 0, .03)

def wall(lv):
    """A barricade across the road (along y); what marches comes from -x. Sandbags and logs, concrete, steel plates, a fortified wall."""
    wood = M["wood"] if "wood" in M else M["rust"]
    if lv == 0:
        for row in range(3):
            for k in range(8 - row % 2): ball(-.1 + .12 * math.sin(k * 5 + row), -2.95 + (k + .5 * (row % 2)) * .84, row * .42 + .25, .44, M["canvas"], .95, 1.08, .62)
        for s in (-1, 1):
            rod((.55, s * 2.9, .3), (.55, s * .1, 1.35), .15, wood, 10)
            for v in (2.6, 1.0): rod((-.62, s * v, .15), (-1.25, s * v, .9), .10, wood, 8)
        _box(.62, 0, .9, .16, 5.9, .24, wood, 0, .03)
    elif lv == 1:
        for k in range(3):
            y = (k - 1) * 2.02; _box(0, y, 0, 1.25, 1.92, .5, M["conc"], 0, .12); _box(0, y, .45, .62, 1.90, .85, M["conc"], 0, .1); _box(-.33, y, .75, .05, 1.3, .22, M["hazard"], 0, 0); _box(0, y, 1.3, .3, .5, .06, M["dark"], 0, 0)
        for k in range(16): torus(0, -3.0 + k * .4, 1.52, .26, .03, M["steel"], 14, 5)
        for s in (-1, 1):
            for v in (2.4, 1.5): ball(-.9, s * v, .25, .4, M["canvas"], 1, 1.3, .6)
    else:
        for k in range(4):
            y = (k - 1.5) * 1.55; _box(.05, y, 0, .75 + .3 * (lv == 3), 1.48, 1.5, M["steel"], 0, .1); _box(.05, y, 1.5, .42, 1.1, .1, M["dark"] if lv == 2 else BODY[3], 0, .03)
            for v in (-.5, .5): cyl(-.28, y + v, 1.52, .07, .06, M["chrome"], 6, 0); cyl(.38, y + v, 1.52, .07, .06, M["chrome"], 6, 0)
            rod((.4, y, 1.1), (1.35, y, .1), .11, M["gun"], 8)
        for k in range(4 if lv == 2 else 5):   # hedgehogs or ram spikes towards the enemy
            y = (k - (1.5 if lv == 2 else 2)) * (1.55 if lv == 2 else 1.3)
            if lv == 2:
                for a in (0, 2.09, 4.19): rod((-1.05 - .5 * math.cos(a), y - .5 * math.sin(a), .08), (-1.05 + .5 * math.cos(a), y + .5 * math.sin(a), .85), .09, M["rust"], 6)
            else: cone((-.5, y, .7), (-1.75, y, .5), .24, M["chrome"]); _box(-.62, y, .4, .3, .6, .6, M["dark"], 0, .05)
        _box(-.40 if lv == 2 else -.52, 0, 1.0, .06, 5.9, .3, M["hazard"], 0, 0)
        if lv == 3:
            for s in (-1, 1): cyl(.05, s * 2.95, 0, .72, 1.9, M["conc"], 20, .1); cyl(.05, s * 2.95, 1.9, .5, .16, BODY[3], 20, .04); cyl(.05, s * 2.95, 2.05, .2, .1, TRIM[3], 14, 0)
            _box(.05, 0, 1.62, .1, 4.6, .06, TRIM[3], 0, 0)

def cross(x, y, z, r, m):
    box(x, y, z, r * 2, r * .62, .04, m, 0, 0); box(x, y, z + .01, r * .62, r * 2, .04, m, 0, 0)

# Rotors are drawn by the game, so they can spin: art/pack.py makes the blades, game/draw.blood knows where the hubs are.
def heli():
    ball(1.5, 0, 1.6, 1.15, M["enemy"], 1.7, .95, .9); box(-.3, 0, .9, 2.6, 1.75, 1.5, M["enemy"], 0, .3)
    ball(2.5, 0, 1.9, .82, M["glass"], 1.25, .92, .85); box(2.35, 0, 2.55, .1, 1.2, .1, M["enemy2"], 0, .02)
    rod((-1.4, 0, 1.9), (-4.3, 0, 2.1), .34, M["enemy"]); rod((-1.2, 0, 1.9), (-2.4, 0, 2.0), .55, M["enemy2"])
    box(-4.35, 0, 1.9, .9, .16, 1.2, M["enemy2"], 0, .04); box(-3.7, 0, 2.1, .55, 1.9, .1, M["enemy2"], 0, .03); rod((-4.4, .15, 2.7), (-4.4, .4, 2.7), .5, M["dark"], 20)
    for s in (-1, 1):
        box(-.1, s * 1.45, 1.35, 1.1, 1.5, .16, M["enemy2"], 0, .04)
        rod((-.7, s * 1.9, 1.2), (.9, s * 1.9, 1.2), .3, M["gun"]); rod((.9, s * 1.9, 1.2), (1.0, s * 1.9, 1.2), .24, M["red"])
        rod((-1.3, s * .5, 2.35), (.5, s * .5, 2.35), .34, M["dark"])
    cyl(.9, 0, 2.4, .42, .5, M["steel"], 20, .05); box(-1.0, 0, 2.42, .5, .5, .03, M["red"], .78, 0)

def repair():
    for x in (-2.3, -.8, 2.1):
        for y in (-1.35, 1.35): wheel(x, y, .62, .5)
    box(0, 0, .6, 6.6, 2.3, .6, M["enemy"], 0, .12); box(2.4, 0, 1.2, 1.6, 2.4, 1.1, M["enemy"], 0, .25); box(2.75, 0, 2.0, .5, 1.9, .4, M["glass"], 0, .05, tilt=-.4)
    box(-1.0, 0, 1.2, 4.4, 2.5, 1.2, M["white"], 0, .18); cross(-1.75, 0, 2.41, .85, paint_green)
    box(.75, .0, 2.4, .7, 2.1, .2, M["steel"], 0, .04)
    cyl(.3, .75, 2.4, .45, .3, M["hazard"], 20, .05); rod((.3, .75, 2.8), (-1.9, 1.05, 3.2), .15, M["hazard"]); rod((-1.9, 1.05, 3.2), (-3.4, .6, 2.9), .11, M["steel"]); ball(-3.4, .6, 2.9, .2, spark_green)
    for y in (-.7, .7): cyl(2.2, y, 2.3, .15, .15, spark_green, 12, 0)

def guard():
    for s in (-1, 1):
        box(0, s * 1.75, .1, 6.2, .9, 1.0, M["tyre"], 0, .28)
        for k in range(15): box(-2.9 + k * .41, s * 1.75, 1.05, .24, .93, .1, M["gun"], 0, .02)
    box(0, 0, .5, 5.8, 2.7, 1.0, M["enemy"], 0, .25); box(2.3, 0, 1.0, 1.0, 2.2, .7, M["enemy2"], 0, .2); box(2.55, 0, 1.6, .3, 1.5, .2, M["glass"], 0, .03)
    cyl(-.5, 0, 1.5, 1.6, .4, M["dark"], 32, .08); torus(-.5, 0, 1.95, 1.35, .15, M["glow"]); ball(-.5, 0, 2.1, .82, M["copperpaint"]); ball(-.5, 0, 2.75, .33, M["glow"])
    for k in range(4):
        a = k * math.tau / 4 + math.tau / 8; c, q = math.cos(a), math.sin(a); rod((-.5 + c * 1.5, q * 1.5, 1.6), (-.5 + c * .95, q * .95, 3.0), .13, M["steel"]); ball(-.5 + c * .95, q * .95, 3.0, .2, M["glow"])

def mastodon():   # four tracks, a turret with two guns and a troop bay behind
    for s in (-1, 1):
        for x in (-3.0, 2.6):
            box(x, s * 2.75, .1, 5.0, 1.5, 1.5, M["tyre"], 0, .35)
            for k in range(12): box(x - 2.25 + k * .41, s * 2.75, 1.55, .24, 1.54, .1, M["gun"], 0, .02)
            box(x, s * 2.62, 1.72, 3.9, 1.0, .16, M["enemy2"], 0, .05)
        for k in range(4): box(-3.9 + k * 2.4, s * 2.0, 1.9, 1.5, .5, .45, M["enemy"], 0, .08)
        cyl(4.2, s * 1.2, 2.1, .3, .25, M["brass"], 14, 0)
    box(-.2, 0, .8, 10.2, 3.8, 1.5, M["enemy"], 0, .35); box(4.6, 0, 1.3, 1.5, 3.6, .7, M["enemy2"], 0, .15, tilt=.35)
    for k in range(5): box(5.3, -1.5 + k * .75, 1.2, .5, .3, .6, M["rust"], 0, .05)
    box(-3.7, 0, 2.3, 2.7, 3.0, .6, M["enemy2"], 0, .15)
    for y in (-.8, .8): box(-3.7, y, 2.9, 1.8, 1.0, .08, M["dark"], 0, .02); box(-3.7, y, 2.98, 1.4, .1, .05, M["hazard"], 0, 0)
    cyl(.5, 0, 2.3, 2.15, 1.2, M["enemy"], 12, .28, 1.75); box(-1.4, 0, 2.5, 1.2, 2.6, .9, M["enemy2"], 0, .16)
    for y in (-.75, .75):
        rod((1.9, y, 2.95), (6.7, y, 2.95), .24, M["enemy2"]); rod((6.0, y, 2.95), (6.8, y, 2.95), .37, M["dark"]); rod((1.8, y, 2.95), (3.4, y, 2.95), .42, M["enemy"])
    cyl(.1, .95, 3.5, .5, .2, M["enemy2"], 20, .05); cyl(.1, -.95, 3.5, .42, .15, M["dark"], 20, .04); rod((.1, .95, 3.9), (1.6, 1.15, 3.95), .09, M["gun"])
    box(-.9, 0, 3.42, 1.1, 1.1, .03, M["red"], .78, 0); box(-.9, 0, 3.45, .6, .6, .03, M["white"], .78, 0)

def bastion():   # a rolling fort around a shield generator
    for s in (-1, 1):
        for x in (-3.9, -1.3, 1.3, 3.9): wheel(x, s * 2.9, 1.05, .9)
    cyl(0, 0, .8, 4.9, 1.2, M["enemy"], 8, .3); cyl(0, 0, 2.0, 4.1, .5, M["enemy2"], 8, .15)
    for k in range(8):
        a = k * math.tau / 8; c, q = math.cos(a), math.sin(a); box(c * 3.95, q * 3.95, 1.9, .9, 1.9, 1.0, M["copperpaint"], a, .15); box(c * 4.42, q * 4.42, 2.2, .08, 1.0, .3, M["glow"], a, 0)
    cyl(0, 0, 2.5, 2.5, .5, M["dark"], 40, .1); torus(0, 0, 3.05, 2.15, .2, M["glow"]); ball(0, 0, 3.0, 1.45, M["copperpaint"]); torus(0, 0, 4.0, .75, .13, M["glow"]); ball(0, 0, 4.35, .42, M["glow"])
    for k in range(4):
        a = k * math.tau / 4 + math.tau / 8; c, q = math.cos(a), math.sin(a); rod((c * 2.9, q * 2.9, 2.6), (c * 1.8, q * 1.8, 4.5), .2, M["steel"]); ball(c * 1.8, q * 1.8, 4.5, .3, M["glow"])
    box(5.0, 0, 1.1, 1.6, 2.6, .9, M["enemy2"], 0, .25); box(5.45, 0, 1.95, .5, 1.8, .15, M["glass"], 0, .03)
    for y in (-.8, .8): rod((4.9, y, 1.9), (6.6, y, 1.9), .17, M["gun"])
    for y in (-.5, .5): box(-5.1, y, 1.2, 1.0, .7, .9, M["rust"], 0, .1)

def gunship():   # hubs at x .6, y +-4.27
    ball(2.6, 0, 2.0, 1.7, M["enemy"], 1.9, 1.0, .85); box(-.6, 0, 1.0, 6.6, 3.1, 2.2, M["enemy"], 0, .5); ball(4.4, 0, 2.5, 1.05, M["glass"], 1.4, 1.0, .75)
    rod((-3.4, 0, 2.2), (-6.2, 0, 2.5), .75, M["enemy2"]); box(-6.0, 0, 2.2, 1.3, .25, 1.7, M["enemy2"], 0, .06); box(-5.7, 0, 2.6, 1.0, 4.2, .16, M["enemy2"], 0, .05)
    for s in (-1, 1):
        box(-5.7, s * 2.1, 2.2, 1.2, .16, 1.1, M["enemy"], 0, .04); box(.5, s * 2.6, 2.1, 1.9, 3.0, .35, M["enemy2"], 0, .1)
        cyl(.6, s * 4.27, 1.7, .95, 1.1, M["enemy"], 24, .2); cyl(.6, s * 4.27, 2.8, .45, .5, M["steel"], 20, .06); torus(.6, s * 4.27, 2.35, 3.55, .13, M["dark"])
        for x in (-2.4, 0): rod((x, s * 2.3, 1.3), (x + 1.9, s * 2.3, 1.3), .38, M["gun"]); rod((x + 1.9, s * 2.3, 1.3), (x + 2.0, s * 2.3, 1.3), .3, M["red"])
        rod((-3.2, s * .9, 3.0), (-.6, s * .9, 3.0), .5, M["dark"])
    cyl(5.0, 0, .9, .5, .4, M["dark"], 16, .05); rod((5.0, 0, 1.0), (6.7, 0, .9), .18, M["gun"])
    box(-1.6, 0, 3.2, 1.2, 1.2, .04, M["red"], .78, 0); box(-1.6, 0, 3.24, .65, .65, .04, M["white"], .78, 0)

def drone():   # the game draws the four rotors
    for k in range(4):
        a = math.tau * (k + .5) / 4; c, q = math.cos(a) * 1.7, math.sin(a) * 1.7; rod((0, 0, 1.0), (c, q, 1.1), .13, M["dark"]); cyl(c, q, .95, .26, .4, M["steel"], 16, .04); torus(c, q, 1.15, 1.08, .06, M["enemy2"])
    box(0, 0, .75, 1.7, .95, .55, M["enemy"], 0, .16); ball(.85, 0, .9, .3, M["glass"]); box(-.35, 0, 1.3, .55, .4, .1, M["red"], 0, .03); rod((.1, 0, .6), (1.25, 0, .55), .13, M["gun"])

def jammer():   # a dish on a van, with coils that glow violet
    for x in (-2.2, 2.0):
        for y in (-1.3, 1.3): wheel(x, y, .62, .5)
    box(0, 0, .6, 6.4, 2.3, .6, M["enemy2"], 0, .12); box(2.35, 0, 1.2, 1.5, 2.3, 1.0, M["enemy2"], 0, .25); box(2.75, 0, 1.95, .45, 1.8, .35, M["glass"], 0, .05, tilt=-.4)
    box(-.95, 0, 1.2, 4.3, 2.4, .7, M["dark"], 0, .15); cyl(-.95, 0, 1.9, .5, .6, M["steel"], 20, .05); cyl(-.95, 0, 2.5, .45, .45, M["enemy"], 32, .05, r2=1.35)
    torus(-.95, 0, 2.95, 1.3, .11, violet); torus(-.95, 0, 2.85, .8, .07, violet); rod((-.95, 0, 2.6), (-.95, 0, 3.7), .09, M["steel"]); ball(-.95, 0, 3.8, .24, violet)
    for x in (-2.75, .85):
        for y in (-.85, .85): cyl(x, y, 1.9, .24, .7, M["copperpaint"], 16, .03); ball(x, y, 2.75, .2, violet)

def carrier():   # eight wheels, a wedge nose, hatches for the men inside
    for x in (-2.5, -.95, .7, 2.2):
        for y in (-1.5, 1.5): wheel(x, y, .6, .5)
    box(-.2, 0, .6, 6.4, 2.6, 1.2, M["enemy"], 0, .3); box(2.7, 0, .75, 1.4, 2.2, .8, M["enemy"], 0, .25, tilt=.35); box(2.05, 0, 1.8, .5, 1.7, .14, M["glass"], 0, .03)
    for s in (-1, 1):
        box(-.4, s * 1.32, 1.25, 5.0, .22, .5, M["enemy2"], 0, .05); [box(-2.3 + k * 1.25, s * .62, 1.8, 1.0, .85, .12, M["enemy2"], 0, .05) for k in range(3)]; [box(-2.3 + k * 1.25, s * .62, 1.92, .3, .3, .05, M["hazard"], 0, .01) for k in range(3)]
    cyl(1.0, 0, 1.8, .62, .45, M["dark"], 24, .08); rod((1.3, 0, 2.1), (3.1, 0, 2.1), .11, M["gun"])

def ghost():   # a low faceted tank, nearly black, with a cold blue seam
    for s in (-1, 1): box(0, s * 1.6, .1, 6.2, .9, .9, M["tyre"], 0, .28); box(0, s * 1.55, 1.0, 5.6, 1.05, .16, M["dark"], 0, .05)
    box(-.2, 0, .5, 6.0, 2.4, .8, M["dark"], 0, .3); box(2.4, 0, .9, 1.6, 2.2, .3, M["dark"], 0, .1, tilt=.25)
    cyl(-.5, 0, 1.3, 1.75, .75, M["dark"], 6, .06, r2=.95); cyl(-.5, 0, 2.05, .5, .1, M["gun"], 6, .02); rod((.6, 0, 1.7), (3.7, 0, 1.7), .16, M["gun"]); box(3.4, 0, 1.52, .6, .42, .36, M["dark"], 0, .05)
    for s in (-1, 1): box(-.7, s * 1.02, 1.32, 3.4, .1, .07, M["glow"], 0, 0); box(-2.9, s * .6, 1.3, .5, .5, .06, M["glow"], 0, 0)

def flak(lv, br):   # long thin barrels around a tracking dish
    P = body(lv, "olive"); cyl(0, 0, 1.2, 1.9 + .1 * lv, .45, M["steel"], 32, .08); box(-.7, 0, 1.6, 2.2, 1.5, .9, P, 0, .18)
    for s in (-1, 1): box(-.2, s * 1.25, 1.6, 2.6 + .15 * lv, .55, 1.5, P, 0, .14); cyl(-.4, s * 1.62, 1.9, .45, .3, M["steel"], 20, .05)
    if br == 1: ys, L, r = [-1.35, -.95, -.55, .55, .95, 1.35] if lv == 2 else [-1.55, -1.2, -.85, -.5, .5, .85, 1.2, 1.55], 4.1 + .2 * (lv - 2), .13
    elif br == 2: ys, L, r = [-.75, .75], 4.6 + .3 * (lv - 2), .3 + .05 * (lv - 2)
    else: ys, L, r = ([-1.15, 1.15] if lv == 0 else [-1.35, -.85, .85, 1.35]), 4.0 + .3 * lv, .16
    for k, y in enumerate(ys):
        z = 2.5 + (.3 if br == 1 and k % 2 else 0); rod((.6, y, z), (L, y, z), r, M["gun"], 14); rod((.6, y, z), (1.9, y, z), r * 1.6, M["steel"], 14)
        rod((L - .45, y, z), (L, y, z), r * 1.9, M["dark"], 14); rod((2.5, y, z), (2.7, y, z), r * 1.7, TRIM[lv], 14)
    box(1.15, 0, 2.1, .3, 3.0, .5, M["steel"], 0, .06)
    cyl(-1.3, 0, 2.5, .22, .5, M["steel"], 16, .04); cyl(-1.3, 0, 3.0, .35, .3, M["white"], 32, .03, r2=1.0 + .1 * lv); ball(-1.3, 0, 3.4, .2, M["red"]); torus(-1.3, 0, 3.32, 1.0 + .1 * lv, .07, TRIM[lv])
    for s in (-1, 1):
        cyl(-1.6, s * 1.75, 1.4, .55, .8, M["dark"], 24, .06); cyl(-1.6, s * 1.75, 2.2, .3, .08, M["brass"], 18, .02)
        if lv >= 2: box(-.3, s * 2.05, 1.5, 1.7, .4, .9 + .2 * lv, P, 0, .1); box(-.3, s * 2.05, 2.4 + .2 * lv, 1.2, .12, .05, TRIM[lv], 0, 0)

# The third direction of each weapon, levels 3 and 4.
def missile(x, y, z, L, r, m="white", tip="red"):
    rod((x, y, z), (x + L, y, z), r, M[m], 16); cone((x + L, y, z), (x + L + r * 2.8, y, z), r, M[tip]); box(x + .2, y, z + r - .02, .5, r * 3.4, .06, M[tip], 0, 0)

def mg3(lv):   # incendiary: two short fat barrels with glowing mouths, fed from a fuel drum
    P = BODY[lv]; cyl(0, 0, 1.2, 1.85, .5, M["steel"], 24, .08); box(-.2, 0, 1.6, 2.4, 1.9, 1.0, P, 0, .15); cyl(-1.5, 0, 1.6, 1.05, 1.1, M["red"], 28, .12); torus(-1.5, 0, 2.7, .7, .1, TRIM[lv]); cyl(-1.5, 0, 2.7, .3, .2, M["brass"], 16, .03)
    for y in ([-.5, .5] if lv == 2 else [-.85, 0, .85]):
        rod((.8, y, 2.2), (3.9 + .25 * (lv - 2), y, 2.2), .2, M["gun"], 18); rod((1.0, y, 2.2), (2.4, y, 2.2), .33, P, 18); cylx(3.2 + .25 * (lv - 2), 4.0 + .25 * (lv - 2), y, 2.2, .24, .38, M["dark"]); rod((3.96 + .25 * (lv - 2), y, 2.2), (4.06 + .25 * (lv - 2), y, 2.2), .27, M["coal"], 18); rod((2.5, y, 2.2), (2.65, y, 2.2), .35, TRIM[lv], 18)
    for s in (-1, 1): rod((-1.2, s * .9, 2.4), (.6, s * .75, 2.5), .12, M["brass"], 12); box(-.1, s * 1.3, 1.7, 1.5, .5, .8, P, 0, .1); box(-.1, s * 1.3, 2.5, 1.2, .12, .05, TRIM[lv], 0, 0)

def cannon3(lv):   # canister: a wide mouth that sprays shot
    P = BODY[lv]; cyl(0, 0, 1.2, 2.1, .5, M["steel"], 8, .1); box(-.6, 0, 1.6, 2.8, 2.7, 1.2, P, 0, .3); box(.9, 0, 1.6, .8, 2.3, 1.1, M["steel"], 0, .15)
    for y in ([0] if lv == 2 else [-.95, .95]):
        r = .75 if lv == 2 else .62; rod((1.0, y, 2.2), (2.6, y, 2.2), r, M["gun"], 28); cylx(2.4, 3.6, y, 2.2, r, r * 1.6, P); rod((3.55, y, 2.2), (3.65, y, 2.2), r * 1.42, M["tyre"], 28); rod((2.3, y, 2.2), (2.5, y, 2.2), r * 1.15, TRIM[lv], 28)
        [ball(3.68, y + r * .85 * math.cos(k * math.tau / 5), 2.2 + r * .85 * math.sin(k * math.tau / 5), .16, M["brass"]) for k in range(5)]
    for k in range(5): cyl(-1.6, (k - 2) * .5, 2.7, .2, .5, M["brass"], 14, .03, .16)
    for s in (-1, 1): box(-.6, s * 1.6, 1.7, 2.2, .45, .9, P, 0, .08); box(-.6, s * 1.0, 2.8, 1.7, .13, .07, TRIM[lv], 0, 0)

def cryo3(lv):   # ice field: a snowflake of spray arms
    P = BODY[lv]; cyl(0, 0, 1.2, 2.1, .4, M["steel"], 6, .1); cyl(0, 0, 1.6, 1.4, .8, P, 6, .12); cyl(0, 0, 2.4, .8, .3, M["glow"], 6, .05); torus(0, 0, 2.5, 1.1, .13, TRIM[lv])
    for i in range(6):
        a = i * math.tau / 6; c, s = math.cos(a), math.sin(a); R = 3.5 + .3 * (lv - 2)
        rod((c * 1.0, s * 1.0, 2.0), (c * R, s * R, 1.9), .19, M["crystal"], 6); ball(c * R, s * R, 1.95, .3, M["glow"])
        for q, L in ((2.0, .95), (2.8, .7)) if lv == 3 else ((2.3, .85),):
            for t in (-1, 1): b = a + t * 1.05; rod((c * q, s * q, 2.0), (c * q + math.cos(b) * L, s * q + math.sin(b) * L, 1.95), .14, M["crystal"], 6)

def laser3(lv):   # pulse: a long barrel in rings, with a big lens
    P = BODY[lv]; cyl(0, 0, 1.2, 1.9, .5, M["steel"], 32, .08); box(-.9, 0, 1.6, 2.4, 1.9, 1.1, P, 0, .25); rod((.2, 0, 2.2), (4.7, 0, 2.2), .24, M["gun"], 24)
    for k in range(4 + lv): x = .7 + k * .62; rod((x, 0, 2.2), (x + .16, 0, 2.2), .66 - .04 * k, P if k % 2 else M["chrome"], 24)
    rod((4.5, 0, 2.2), (4.75, 0, 2.2), .62, M["dark"], 28); rod((4.74, 0, 2.2), (4.84, 0, 2.2), .46, M["beam"], 24)
    for s in (-1, 1): cyl(-1.0, s * 1.35, 1.6, .5, 1.1, M["chrome"], 24, .08); cyl(-1.0, s * 1.35, 2.7, .28, .1, M["beam"], 16, 0); torus(-1.0, s * 1.35, 2.72, .42, .06, TRIM[lv]); lv == 3 and (cyl(-2.1, s * .9, 1.6, .45, .9, M["chrome"], 24, .08), cyl(-2.1, s * .9, 2.5, .25, .1, M["beam"], 16, 0))
    box(-.7, 0, 2.7, 1.3, .3, .1, M["beam"], 0, 0); stripes(lv, -.7, .7, 1.4)

def tesla3(lv):   # discharge: one great sphere inside a halo
    P = BODY[lv]; cyl(0, 0, 1.2, 2.2, .4, M["dark"], 32, .08); [torus(0, 0, 1.7 + k * .2, 1.6 - k * .1, .15, M["copper"], 40, 8) for k in range(4)]; ball(0, 0, 2.8, 1.25 + .15 * (lv - 2), M["chrome"], 1, 1, .6); cyl(0, 0, 3.5, .4, .14, M["spark"], 24, .02)
    R = 3.0 + .15 * (lv - 2); torus(0, 0, 2.2, R, .2, P, 64); torus(0, 0, 2.42, R, .07, TRIM[lv], 64)
    for i in range(6 if lv == 2 else 8): a = i * math.tau / (6 if lv == 2 else 8); c, s = math.cos(a), math.sin(a); rod((c * 1.2, s * 1.2, 1.8), (c * R, s * R, 2.1), .13, M["steel"], 12); cone((c * R, s * R, 2.25), (c * (R + .9), s * (R + .9), 2.3), .22, M["copper"]); cyl(c * R, s * R, 2.4, .2, .12, M["spark"], 14, 0)

def rocket3(lv):   # long range: slim missiles side by side, a small dish behind
    P = BODY[lv]; cyl(0, 0, 1.2, 2.0, .5, M["steel"], 24, .08); box(-1.4, 0, 1.6, 1.4, 1.6, .9, P, 0, .15); n = 3 if lv == 2 else 4
    for k in range(n): y = (k - (n - 1) / 2) * .98; box(.3, y, 1.8, 4.6, .74, .35, P, 0, .06); missile(-1.6, y, 2.55, 4.6, .27); rod((.3, y, 2.55), (.5, y, 2.55), .31, TRIM[lv], 16)
    cyl(-2.3, 0, 2.3, .3, .5, M["steel"], 16, .03); cyl(-2.3, 0, 2.8, .25, .2, M["white"], 28, .03, r2=.85); torus(-2.3, 0, 3.0, .85, .06, TRIM[lv])

def arty3(lv):   # mine layer: a short mortar and racks of mines
    P = BODY[lv]; cyl(0, 0, 1.2, 2.4, .45, M["steel"], 12, .1); box(-.5, 0, 1.6, 2.2, 1.7, 1.1, P, 0, .2); rod((-.2, 0, 2.3), (3.5, 0, 2.5), .62, M["gun"], 24); rod((-.6, 0, 2.25), (1.3, 0, 2.38), .85, P, 24, .05); rod((3.0, 0, 2.47), (3.55, 0, 2.5), .78, M["dark"], 24); rod((3.52, 0, 2.5), (3.62, 0, 2.5), .55, M["tyre"], 24); rod((1.7, 0, 2.4), (1.95, 0, 2.41), .75, TRIM[lv], 24)
    for s in (-1, 1):
        box(-.6, s * 1.85, 1.3, 3.6, 1.25, .4, M["steel"], 0, .08)
        for k in range(3): x = -1.8 + k * 1.2; cyl(x, s * 1.85, 1.7, .52, .3, M["olive"], 20, .06); cyl(x, s * 1.85, 2.0, .2, .12, M["coal"], 14, .02); lv == 3 and torus(x, s * 1.85, 2.0, .42, .05, TRIM[lv])
        box(.55, s * 1.05, 1.5, .3, .6, 1.5, P, 0, .08)

def flame3(lv):   # toxic gas: green tanks and a wide nozzle
    P = BODY[lv]; cyl(0, 0, 1.2, 2.0, .5, M["steel"], 24, .08); box(-.1, 0, 1.6, 2.0, 1.6, .9, P, 0, .15); g = M["toxic"]
    for s in (-1, 1): rod((-2.4, s * .85, 2.2), (-.6, s * .85, 2.2), .72, M["gas"], 28, .16); rod((-2.0, s * .85, 2.2), (-1.8, s * .85, 2.2), .76, TRIM[lv], 28); rod((-1.2, s * .85, 2.2), (-1.0, s * .85, 2.2), .76, M["hazard"], 28); rod((-.5, s * .7, 2.6), (1.6, s * .3, 2.4), .13, g, 12)
    rod((.8, 0, 2.2), (2.8, 0, 2.2), .34, M["gun"], 20); L = 3.8 + .3 * (lv - 2); cylx(2.6, L, 0, 2.2, .4, 1.05 + .15 * (lv - 2), M["dark"]); rod((L - .06, 0, 2.2), (L + .04, 0, 2.2), .86 + .12 * (lv - 2), g, 24); rod((2.4, 0, 2.2), (2.6, 0, 2.2), .55, TRIM[lv], 24)

def flak3(lv):   # guided: missiles on two rails and a tracking dish
    P = BODY[lv]; cyl(0, 0, 1.2, 1.95, .5, M["steel"], 24, .08); box(-.6, 0, 1.6, 1.8, 1.6, 1.0, P, 0, .15)
    for s in (-1, 1):
        for y in ([1.15] if lv == 2 else [.85, 1.75]): box(.6, s * y, 1.9, 4.4, .3, .3, M["steel"], 0, .05); missile(-1.2, s * y, 2.5, 4.4, .26, "chrome"); rod((1.6, s * y, 2.5), (1.8, s * y, 2.5), .3, TRIM[lv], 16); box(.4, s * y, 2.45, .8, 1.0 if lv == 2 else .7, .06, M["steel"], 0, 0)
        box(-1.0, s * 1.2, 1.6, 1.2, 1.2, .6, P, 0, .1)
    cyl(-.5, 0, 2.6, .25, .4, M["steel"], 16, .03); cyl(-.5, 0, 2.95, .3, .25, M["white"], 32, .03, r2=.95); ball(-.5, 0, 3.3, .17, M["red"]); torus(-.5, 0, 3.2, .95, .07, TRIM[lv])
THIRD = dict(mg=mg3, cannon=cannon3, cryo=cryo3, laser=laser3, tesla=tesla3, rocket=rocket3, arty=arty3, flame=flame3, flak=flak3)

def dish(x, y, z, R, lv):   # a bowl turned up to the sky, with its feed held in front of it
    cyl(x, y, z - .4, .5, .5, M["steel"], 16, .04); cyl(x, y, z, R * .3, .7, M["white"], 40, .03, r2=R); torus(x, y, z + .7, R, .1, TRIM[lv] if lv else M["steel"], 48)
    for k in range(8): a = k * math.tau / 8 + .39; rod((x + math.cos(a) * R * .3, y + math.sin(a) * R * .3, z + .74), (x + math.cos(a) * R * .96, y + math.sin(a) * R * .96, z + .74), .035, M["steel"], 6)
    rod((x, y, z + .75), (x + R * 1.45, y, z + 1.0), .1, M["dark"], 10); ball(x + R * 1.45, y, z + 1.0, .24, M["red"]); cyl(x, y, z + .7, .3, .25, M["red"], 16, .03)

def radar(lv, br):
    P = body(lv, "olive"); cyl(0, 0, 1.2, 1.7 + .1 * lv, .5, M["steel"], 24, .08); cyl(0, 0, 1.7, 1.1, .7, P, 24, .1); box(-1.2, 0, 1.7, 1.2, 1.4, .9, P, 0, .12); box(-1.2, 0, 2.6, .8, 1.0, .1, M["glass"], 0, .02)
    if br == 1: dish(.5, 0, 2.6, 2.3 + .2 * (lv - 2), lv); [dish(-2.3, y, 2.3, .8, lv) for y in ([0] if lv == 2 else [-1.7, 1.7])]
    elif br == 2:   # fire control: a flat panel of emitters
        box(1.2, 0, 1.9, .5, 4.4 + .8 * (lv - 2), 1.3, P, 0, .08); n = 7 + 2 * (lv - 2); [box(1.5, (k - (n - 1) / 2) * .58, 2.3, .12, .4, .75, M["beam"] if k % 2 else M["chrome"], 0, .02) for k in range(n)]; box(1.2, 0, 3.2, .16, 4.2 + .8 * (lv - 2), .06, TRIM[lv], 0, 0); [rod((0, s * .4, 2.2), (1.1, s * 1.7, 2.4), .13, M["steel"], 10) for s in (-1, 1)]; box(2.4, 0, 2.0, 2.0, .16, .16, M["steel"], 0, 0); ball(3.4, 0, 2.1, .25, M["beam"])
    elif br == 3:   # jammer: spikes around a glowing core
        cyl(0, 0, 2.4, .8, .6, M["glow"], 24, .1); torus(0, 0, 2.7, 1.3, .14, TRIM[lv]); n = 5 + (lv - 2) * 2
        for i in range(n): a = i * math.tau / n; c, s = math.cos(a), math.sin(a); rod((c * 1.1, s * 1.1, 2.2), (c * 3.4, s * 3.4, 2.4), .15, M["steel"], 12); [torus_a(c * q, s * q, 2.2 + q * .06, .42 - .06 * k, a, M["copper"] if k % 2 else P) for k, q in enumerate((1.8, 2.3, 2.8, 3.3))]
    else: dish(.5, 0, 2.6, 1.6 + .3 * lv, lv)
def torus_a(x, y, z, R, a, m): c, s = math.cos(a) * .08, math.sin(a) * .08; rod((x - c, y - s, z), (x + c, y + s, z), R, m, 20)

def rail(lv, br):
    P = body(lv, "copperpaint"); el = M["bluefire"]; cyl(0, 0, 1.2, 2.0 + .06 * lv, .5, M["steel"], 8, .1); box(-1.0, 0, 1.6, 2.6, 2.0 + .12 * lv, 1.2, P, 0, .2); L = [4.1, 4.4, 4.7, 4.9][lv] if br != 2 else 4.0 + .2 * (lv - 2); gap = .42 if br != 3 else .62
    for y0 in ([0] if br != 2 or lv < 3 else [-.95, .95]):
        for s in (-1, 1): box((L + .2) / 2, y0 + s * gap, 1.95, L - .2, .36 + (.12 if br == 1 else 0), .6, M["gun"], 0, .05); box(L - .3, y0 + s * gap, 1.9, .5, .55, .75, M["dark"], 0, .05); box((L + .4) / 2, y0 + s * (gap + .02), 2.56, L - 1.0, .1, .05, TRIM[lv] if lv else M["hazard"], 0, 0)
        box((L + .3) / 2, y0, 2.0, L - .5, .34, .28, el, 0, 0); [box(1.0 + k * (L - 1.8) / (2 + lv), y0, 1.85, .3, gap * 2 + .75, .85, P, 0, .05) for k in range(3 + lv)]
    if br == 2: [(cyl(-1.7 + .95 * k, s * 1.75, 1.5, .45, 1.2, M["copper"], 20, .06), cyl(-1.7 + .95 * k, s * 1.75, 2.7, .25, .08, el, 14, 0)) for s in (-1, 1) for k in range(lv)]
    elif br == 3: [(rod((.4, s * 1.2, 2.2), (3.0, s * 1.35, 2.3), .14, M["copper"], 12), ball(3.2, s * 1.35, 2.3, .42, M["chrome"]), cyl(3.2, s * 1.35, 2.68, .2, .08, M["spark"], 14, 0), torus(-1.0, s * .55, 2.85, .4, .1, M["copper"])) for s in (-1, 1)]
    elif br == 1: [box(-.9, s * 1.45, 1.6, 2.6, .6, 1.0, M["steel"], 0, .1) for s in (-1, 1)]; [box(-.9 + k * .5, 0, 2.8, .22, 1.7, .18, M["dark"], 0, .02) for k in range(-2, 3)]
    box(-1.0, 0, 2.8, 1.3, .3, .1, el, 0, 0); stripes(lv, -1.0, .75, 1.6)

def generator(lv, br):   # a turning dynamo in a ring of coils; the core tells the direction
    P = body(lv, "copperpaint"); cyl(0, 0, 1.2, 2.3 + .08 * lv, .45, M["steel"], 32, .08); n = 6 + (lv > 1) * 2; core = M["bluefire"] if br < 2 else M["spark"] if br == 2 else M["coal"]
    for i in range(n): a = i * math.tau / n; c, s = math.cos(a), math.sin(a); box(c * 2.35, s * 2.35, 1.5, .95, .7, .75 + .1 * lv, P, a, .1); rod((c * 1.95, s * 1.95, 1.95), (c * 2.8, s * 2.8, 1.95), .42, M["copper"], 18); lv > 1 and cyl(c * 3.1, s * 3.1, 1.4, .18, .9, M["chrome"], 12, .03)
    torus(0, 0, 2.3 + .1 * lv, 2.35, .1, TRIM[lv] if lv else M["steel"], 56)
    if br < 2:   # the rotor: more, wider blades with each level
        k = 3 + lv; [box(math.cos(i * math.tau / k) * .95, math.sin(i * math.tau / k) * .95, 2.0, 1.3, .42 + .05 * lv, .3, M["chrome"], i * math.tau / k + .35, .05) for i in range(k)]; cyl(0, 0, 1.7, .75 + .08 * lv, .9 + .1 * lv, core, 28, .1); torus(0, 0, 2.6 + .1 * lv, .85 + .08 * lv, .12, P, 32)
        if br == 1: [ball(math.cos(a) * 3.55, math.sin(a) * 3.55, 2.0, .34, M["spark"]) for a in [i * math.tau / (4 if lv == 2 else 8) + .39 for i in range(4 if lv == 2 else 8)]]
    elif br == 2:   # workshop: a gear and robot arms
        cyl(0, 0, 1.7, 1.15, .6, M["steel"], 28, .06); [box(math.cos(i * math.tau / 10) * 1.3, math.sin(i * math.tau / 10) * 1.3, 1.75, .5, .34, .5, M["steel"], i * math.tau / 10, .04) for i in range(10)]; cyl(0, 0, 2.3, .55, .35, core, 20, .05)
        for i in range(2 if lv == 2 else 4): a = i * math.tau / (2 if lv == 2 else 4) + .4; c, s = math.cos(a), math.sin(a); ball(c * 1.5, s * 1.5, 2.6, .38, M["hazard"]); rod((c * 1.5, s * 1.5, 2.6), (c * 3.1 - s * .7, s * 3.1 + c * .7, 3.1), .24, M["hazard"], 14); ball(c * 3.1 - s * .7, s * 3.1 + c * .7, 3.1, .3, M["dark"]); rod((c * 3.1 - s * .7, s * 3.1 + c * .7, 3.1), (c * 4.1, s * 4.1, 2.5), .17, M["hazard"], 12); ball(c * 4.1, s * 4.1, 2.5, .2, M["spark"])
    else:   # mint: stacks of coins around a glowing furnace
        cyl(0, 0, 1.7, 1.0, .8, M["dark"], 24, .08); cyl(0, 0, 2.5, .75, .12, core, 24, .03); m = 5 if lv == 2 else 8
        for i in range(m):
            a = i * math.tau / m; c, s = math.cos(a), math.sin(a)
            for h in range(2 + (i * 5) % 3 + (lv - 2)): cyl(c * 1.62 + (h % 2) * .06, s * 1.62, 1.75 + h * .2, .48, .17, M["brass"], 22, .03)

def miner(lv, br):   # a carousel of mines with a short tube that throws them
    P = body(lv, "olive"); cyl(0, 0, 1.2, 2.5 + .08 * lv, .4, M["steel"], 32, .08); n = (6 + lv) if br != 1 else 4 + (lv - 2); R = 2.05; size = (.55 if br != 1 else .95) - (.1 if br == 2 else 0); cap = [M["red"], M["red"], M["coal"], M["glow"]][br] if br else M["red"]; hull = M["olive"] if br != 3 else M["copperpaint"]
    if br == 2: n = 10 + 2 * (lv - 2); R = 2.25
    for i in range(n):
        a = i * math.tau / n + math.pi / n; x, y = math.cos(a) * R, math.sin(a) * R
        if abs(a - math.tau) < .3 or a < .3: continue
        cyl(x, y, 1.6, size, .38, hull, 22, .07); torus(x, y, 1.97, size * .72, .05, TRIM[lv] if lv else M["steel"], 24); cyl(x, y, 1.98, size * .34, .16, cap, 14, .02)
        if br == 1: [rod((x + math.cos(b) * size, y + math.sin(b) * size, 1.8), (x + math.cos(b) * (size + .22), y + math.sin(b) * (size + .22), 1.8), .09, M["steel"], 8) for b in [k * math.tau / 6 for k in range(6)]]
        if br == 3: [rod((x - .5, y + q, 2.02), (x + .5, y + q, 2.02), .05, M["copper"], 8) for q in (-.2, .2)]
    box(-.35, 0, 1.6, 2.0, 1.4 + .1 * lv, 1.0, P, 0, .15); cyl(-.4, 0, 2.6, .55, .22, M["dark"], 20, .04)
    for y in ([0] if br != 2 else ([-.45, .45] if lv == 2 else [-.7, 0, .7])):
        r = .72 if br == 1 else .55 if br != 2 else .34; L = 3.5 + .15 * lv; rod((.2, y, 2.3), (L, y, 2.55), r, M["gun"], 24); rod((.4, y, 2.3), (1.7, y, 2.42), r * 1.25, P, 24, .05); rod((L - .45, y, 2.52), (L, y, 2.55), r * 1.2, M["dark"], 24); rod((L - .04, y, 2.55), (L + .05, y, 2.55), r * .85, M["tyre"], 24); rod((2.1, y, 2.45), (2.3, y, 2.46), r * 1.18, TRIM[lv] if lv else M["hazard"], 24)
    if br == 3: [torus_a(q, 0, 2.45 + q * .03, .9, 0, M["copper"]) for q in ((1.9, 2.7) if lv == 2 else (1.8, 2.4, 3.0))]
    stripes(lv, -.5, .45, 1.2)

def hangar(lv, br):   # a landing deck with a shed at the back
    P = body(lv, "camo"); cyl(0, 0, 1.2, 3.15 + .06 * lv, .3, M["dark"], 8, .06); torus(0, 0, 1.52, 2.85, .09, TRIM[lv] if lv else M["hazard"], 48)
    for i in range(12): a = i * math.tau / 12; box(math.cos(a) * 2.5, math.sin(a) * 2.5, 1.5, .4, .1, .03, M["white"], a, 0)
    box(.35, 0, 1.5, .16, 1.4, .04, M["white"], 0, 0); [box(.35, s * .7, 1.5, 1.4, .16, .04, M["white"], 0, 0) for s in (-1, 1)]
    box(-2.25, 0, 1.5, 1.4, 3.2 + .3 * lv, .9 + .1 * lv, P, 0, .2); box(-1.52, 0, 1.5, .1, 2.5, .7, M["gun"], 0, .02); box(-2.3, 0, 2.4 + .1 * lv, .7, 2.6 + .3 * lv, .07, TRIM[lv] if lv else M["steel"], 0, 0)
    for s in (-1, 1): cyl(-2.4, s * (1.9 + .15 * lv), 1.5, .28, 1.5, M["steel"], 14, .03); ball(-2.4, s * (1.9 + .15 * lv), 3.05, .2, M["red"])
    if lv > 0: [cyl(2.2, s * 2.0, 1.5, .42, .8, M["red"], 18, .05) for s in (-1, 1)]
    if br == 1: [(torus(math.cos(a) * 3.3, math.sin(a) * 3.3, 1.6, .75, .1, TRIM[lv], 28), cyl(math.cos(a) * 3.3, math.sin(a) * 3.3, 1.3, .75, .25, M["gun"], 24, .03)) for a in ((-.8, .8) if lv == 2 else (-1.5, -.5, .5, 1.5))]
    elif br == 2: [(rod((1.1 + k * .75, s * 2.35, 1.9), (1.1 + k * .75, s * 3.15, 1.9), .3, M["olive"], 16), cone((1.1 + k * .75, s * 3.15, 1.9), (1.1 + k * .75, s * 3.65, 1.9), .3, M["hazard"])) for s in (-1, 1) for k in range(2 + lv - 2)]
    elif br == 3: [(box(1.2, s * 2.9, 1.4, 5.0, .85, .25, M["gun"], 0, .04), box(1.2, s * 2.9, 1.66, 4.6, .12, .05, TRIM[lv], 0, 0), box(-1.0, s * 2.9, 1.6, .5, 1.0, .7, P, .0, .08)) for s in ((-1, 1) if lv == 3 else (1,))]

def hull(L, B, z, h, m, bow=.34, stern=.8):
    """A ship's body seen from above: pointed at +X, a little narrower aft, flared towards the deck."""
    side = [(-L / 2, stern), (-L * .3, .98), (0, 1), (L * (.5 - bow), .92), (L * (.5 - bow * .45), .58), (L / 2 - .02 * L, .10)]
    ring = [(x, b * B / 2) for x, b in side] + [(x, -b * B / 2) for x, b in reversed(side)]
    bm = bmesh.new(); lo = [bm.verts.new((x * .96, y * .82, z)) for x, y in ring]; hi = [bm.verts.new((x, y, z + h)) for x, y in ring]; n = len(ring)
    bm.faces.new(hi); bm.faces.new(lo[::-1]); [bm.faces.new((lo[i], lo[(i + 1) % n], hi[(i + 1) % n], hi[i])) for i in range(n)]; bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = kit._add(bm, m, (0, 0, 0)); return o

def speedboat():   # two engines, a gun in front of the wheelhouse
    hull(7.0, 2.5, 0, .9, M["enemy"]); hull(6.2, 1.9, .9, .1, M["enemy2"]); box(-1.7, 0, .8, 2.4, 1.5, .35, M["dark"], 0, .1)
    box(.1, 0, .95, 1.5, 1.5, .75, M["enemy"], 0, .2); box(.95, 0, 1.0, .3, 1.35, .6, M["glass"], 0, .04, tilt=.4); box(.1, 0, 1.7, .5, .5, .02, M["red"], .78, 0)
    cyl(1.9, 0, .95, .38, .3, M["steel"], 18, .04); rod((1.9, 0, 1.4), (3.3, 0, 1.45), .09, M["gun"])
    for y in (-.5, .5): box(-3.4, y, .5, .8, .42, .8, M["dark"], 0, .12); box(-3.2, y, 1.3, .4, .3, .05, M["hazard"], 0, 0)
    for s in (-1, 1): rod((-1.2, s * .95, 1.25), (1.8, s * .8, 1.25), .04, M["steel"])

def submarine():   # a long round body, a tower with periscopes, planes and a screw
    rod((-4.0, 0, .3), (3.2, 0, .3), .92, M["steel"], 36, .1); ball(3.2, 0, .3, .92, M["steel"], 1.5, 1, 1); cone((-4.0, 0, .3), (-6.0, 0, .3), .9, M["steel"])
    box(-.3, 0, 1.1, 7.0, .8, .14, M["gun"], 0, .05); [box(-3.2 + k * .9, 0, 1.25, .5, .42, .03, M["steel"], 0, 0) for k in range(3)]; [box(2.0 + k * .7, 0, 1.2, .4, .42, .03, M["steel"], 0, 0) for k in range(2)]
    box(.6, 0, 1.1, 1.9, .72, 1.1, M["enemy2"], 0, .28); box(.75, 0, 2.2, .7, .35, .12, M["dark"], 0, .04); cyl(.35, 0, 2.2, .1, .6, M["steel"], 10, 0); cyl(.05, .1, 2.2, .07, .8, M["steel"], 10, 0); box(1.3, 0, 2.21, .28, .28, .02, M["red"], .78, 0)
    for s in (-1, 1): box(.7, s * .85, 1.75, .7, 1.1, .1, M["dark"], 0, .04); box(-5.1, s * .9, .3, .8, 1.3, .12, M["dark"], 0, .04)
    box(-5.2, 0, .3, .9, .14, 1.4, M["enemy2"], 0, .04); torus_x(-6.0, 0, .3, .5, .09, M["brass"])

def gunhouse(x, y, z, k, a=0, guns=2):   # a ship's turret, turned by a
    c, s = math.cos(a), math.sin(a); cyl(x, y, z, .75 * k, .18, M["steel"], 24, .03); box(x, y, z + .15, 1.5 * k, 1.15 * k, .62 * k, M["enemy"], a, .16)
    for g in range(guns): q = (g - (guns - 1) / 2) * .42 * k; rod((x + c * .5 * k - s * q, y + s * .5 * k + c * q, z + .5 * k), (x + c * 1.95 * k - s * q, y + s * 1.95 * k + c * q, z + .55 * k), .1 * k, M["gun"], 12)

def destroyer():   # two gun houses, missile cells, a mast and a pad aft
    hull(15.0, 3.3, 0, 1.2, M["enemy"], .3, .86); hull(14.2, 2.8, 1.2, .08, M["enemy2"], .3, .86)
    gunhouse(4.3, 0, 1.25, 1.0); gunhouse(-4.1, 0, 1.6, .85, math.pi); box(-3.6, 0, 1.2, 2.2, 2.0, .4, M["enemy2"], 0, .1)
    box(2.5, 0, 1.25, 1.1, 1.8, .25, M["dark"], 0, .04); [box(2.2 + i * .3, -.6 + j * .3, 1.5, .2, .2, .03, M["steel"], 0, 0) for i in range(3) for j in range(5)]
    box(.7, 0, 1.25, 2.2, 2.2, 1.0, M["enemy"], 0, .18); box(1.75, 0, 1.9, .25, 1.9, .4, M["glass"], 0, .03, tilt=.3); box(.5, 0, 2.25, 1.3, 1.4, .6, M["enemy2"], 0, .14); box(.4, 0, 2.86, .6, .6, .02, M["red"], .78, 0)
    cyl(-.6, 0, 2.2, .14, 1.4, M["steel"], 12, 0, r2=.06); box(-.6, 0, 3.2, .1, 1.5, .1, M["steel"], 0, 0); cyl(-1.7, 0, 1.25, .62, 1.2, M["dark"], 24, .06, r2=.5); cyl(-1.7, 0, 2.46, .4, .02, M["tyre"], 20, 0)
    for s in (-1, 1): box(-.2, s * 1.35, 1.3, 1.3, .3, .3, M["canvas"], 0, .1); cyl(-2.7, s * .9, 1.65, .26, .3, M["white"], 20, .04)
    box(-6.0, 0, 1.28, 2.2, 2.2, .05, M["dark"], 0, 0); torus(-6.0, 0, 1.34, .75, .05, M["white"], 32); box(-6.0, 0, 1.34, .7, .12, .02, M["white"], 0, 0); [box(-6.0, s * .3, 1.34, .12, .6, .02, M["white"], math.pi / 2, 0) for s in (-1, 1)]

def flattop():   # an angled flight deck with drones on it, an island on the right side
    hull(23.0, 5.0, 0, 1.6, M["enemy"], .22, .9); D = 1.9
    box(-.6, 0, 1.6, 20.6, 6.0, .32, M["dark"], 0, .12); box(10.1, .1, 1.6, 2.6, 4.2, .29, M["dark"], 0, .12); box(-3.2, 1.9, 1.6, 13.0, 4.2, .345, M["dark"], .11, .12)
    for k in range(9): box(-8.6 + k * 2.1, -.7, D + .03, 1.1, .12, .02, M["white"], 0, 0)
    for k in range(7): c, s = math.cos(.11), math.sin(.11); t = -6 + k * 1.9; box(-3.2 + c * t, 1.9 + s * t, D + .03, 1.0, .12, .02, M["hazard"], .11, 0)
    for s in (-1, 1): box(-3.2 - s * 1.55 * math.sin(.11), 1.9 + s * 1.55, D + .03, 12.4, .08, .02, M["white"], .11, 0); box(8.0, s * 1.0, D + .03, 4.6, .14, .02, M["steel"], 0, 0)
    for x in (-7.4, 5.0): box(x, -2.05, D + .02, 2.0, 1.5, .03, M["steel"], 0, .02)
    box(.8, -2.75, D, 3.2, 1.1, 1.3, M["enemy"], 0, .18); box(1.2, -2.75, D + 1.3, 1.7, .9, .7, M["enemy2"], 0, .12); box(2.1, -2.75, D + 1.4, .2, .85, .4, M["glass"], 0, .02); cyl(.0, -2.75, D + 1.3, .3, .8, M["dark"], 18, .04); cyl(1.0, -2.75, D + 2.0, .08, 1.2, M["steel"], 10, 0); box(1.0, -2.75, D + 2.9, .1, 1.3, .1, M["steel"], .5, 0); box(1.5, -2.75, D + 2.02, .5, .5, .02, M["red"], .78, 0)
    for x, y, a in ((-8.2, 1.2, .5), (-6.6, 2.6, .5), (3.6, 2.4, -.4), (5.6, 1.9, -.4), (-5.2, -2.2, .2), (-3.6, -2.2, .2)):   # drones waiting to take off
        c, s = math.cos(a), math.sin(a); rod((x - c * .7, y - s * .7, D + .3), (x + c * .8, y + s * .8, D + .3), .19, M["enemy2"], 12, .05); box(x - c * .1, y - s * .1, D + .28, .55, 1.7, .08, M["enemy"], a, .03); box(x - c * .65, y - s * .65, D + .28, .3, .8, .07, M["red"], a, .02)
    for x, y in ((9.4, -1.9), (-10.2, -2.3), (-10.2, 2.4)): cyl(x, y, D, .4, .3, M["steel"], 18, .04); rod((x, y, D + .4), (x + .9, y, D + .5), .08, M["gun"])

def craft(kind):   # our own drones, painted white and blue so nobody takes them for the enemy's
    if kind == 2:   # interceptor: a small delta wing
        rod((-1.9, 0, 1.0), (1.3, 0, 1.0), .42, M["white"], 20, .1); cone((1.3, 0, 1.0), (2.6, 0, 1.0), .42, M["bluefire"]); box(.6, 0, 1.35, .9, .4, .25, M["glass"], 0, .1)
        for s in (-1, 1): box(-.7, s * 1.15, .95, 1.5, 1.7, .12, M["white"], s * -.45, .04); box(-1.1, s * 1.95, 1.0, 1.0, .25, .2, M["glow"], 0, .03); box(-1.8, s * .5, 1.0, .7, .12, .7, M["bluefire"], 0, .02)
        rod((-2.1, 0, 1.0), (-1.85, 0, 1.0), .3, M["glow"], 16); return
    big = kind == 1; R = 1.75
    box(0, 0, .8, 2.0 if big else 1.6, 1.3 if big else .85, .6, M["white"], 0, .25); box(.55, 0, 1.4, .5, .5, .1, M["glass"], 0, .03); box(-.35, 0, 1.4, .5, .9 if big else .55, .08, M["glow"], 0, 0)
    for i in range(4): a = math.pi / 4 + i * math.pi / 2; c, s = math.cos(a), math.sin(a); rod((c * .5, s * .5, 1.0), (c * R, s * R, 1.0), .16 if big else .12, M["dark"], 10); cyl(c * R, s * R, .9, .28, .35, M["bluefire"], 14, .04); torus(c * R, s * R, 1.0, .82, .07, M["white"], 28)
    if big: [cyl(q, 0, .5, .3, .4, M["hazard"], 14, .05) for q in (-.4, .4)]; [box(0, s * .75, .85, 1.7, .22, .3, M["hazard"], 0, .05) for s in (-1, 1)]
    else: rod((.7, 0, .8), (1.5, 0, .8), .12, M["gun"], 10)

JOBS = {}
KINDS = ["mg", "cannon", "cryo", "laser", "rocket", "tesla", "flame", "arty", "flak", "radar", "rail", "generator", "miner", "hangar"]
VARIANTS = [(0, 0), (1, 0), (2, 1), (3, 1), (2, 2), (3, 2), (2, 3), (3, 3)]   # (level, branch) in the order game/sim.blood numbers them
for i in range(4): JOBS[f"base{i}"] = (10, 256, lambda i=i: base(i))
for k in KINDS:
    for v, (lv, br) in enumerate(VARIANTS): JOBS[f"{k}{v}"] = (10.4, 256, lambda k=k, lv=lv, br=br: THIRD[k](lv) if br == 3 and k in THIRD else globals()[k](lv, br))
for lv in (2, 3, 4):
    for br in (1, 2, 3): JOBS[f"base{lv}b{br}"] = (10.8, 256, lambda lv=lv, br=br: base(lv, br))
JOBS["buggy"] = (6, 192, buggy); JOBS["tank"] = (10, 256, tank)
for k, win, px, f in (("heli", 10.4, 288, heli), ("repair", 8.4, 240, repair), ("guard", 8.2, 240, guard), ("mastodon", 14.4, 448, mastodon), ("bastion", 14, 448, bastion), ("gunship", 16.5, 560, gunship), ("drone", 6.2, 160, drone), ("jammer", 8.4, 240, jammer), ("carrier", 8.2, 240, carrier), ("ghost", 8.8, 240, ghost), ("speedboat", 8.0, 208, speedboat), ("submarine", 13.4, 288, submarine), ("destroyer", 16.4, 400, destroyer), ("flattop", 24.4, 640, flattop)): JOBS[k] = (win, px, f)
for i in range(3): JOBS[f"craft{i}"] = (5.6, 128, lambda i=i: craft(i))
for f in range(6): JOBS[f"soldier{f}"] = (2.8, 80, lambda f=f: soldier(f))
for n, j in (("shieldman", 1), ("medic", 2), ("launcher", 3), ("armored", 4)):
    for f in range(6): JOBS[f"{n}{f}"] = (2.9, 80, lambda f=f, j=j: soldier(f, j))
for i in range(4): JOBS[f"wall{i}"] = (7.4, 256, lambda i=i: wall(i))
JOBS["moto"] = (4.6, 128, moto); JOBS["sidecar"] = (4.6, 128, sidecar)
setup(48)
world((.75, .82, 1), .75)
NM = normal_material()
for name, (win, px, fn) in JOBS.items():
    if ONLY and name not in ONLY: continue
    clear_objects(); fn(); camera(0, 0, win, px, px); sun(math.radians(75), math.radians(120), 1.6, 40)
    s = bpy.context.scene; vl = bpy.context.view_layer
    s.cycles.samples = SPP; s.view_settings.view_transform = 'Standard'; vl.material_override = None; render(f"{OUT}/{name}.png")
    s.cycles.samples = 8; s.view_settings.view_transform = 'Raw'; vl.material_override = NM; render(f"{OUT}/{name}_n.png")
