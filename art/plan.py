"""Scatters the props a level asks for in "scatter" and writes them into it, with the grid of places too steep or wet to build on.
usage: plan.py level.json"""
import sys, os, json, math, random, re
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from terrain import Land, CELL
F = sys.argv[1]; LV = json.load(open(F))
if "scatter" in LV:
    LV["rects"], LV["circles"] = [dict(r) for r in LV.get("fixed", []) if "w" in r], [dict(r) for r in LV.get("fixed", []) if "r" in r]
    json.dump(LV, open(F, "w"))
L = Land(F); random.seed(LV["seed"]); W, H, R = L.W, L.H, L.R
if "scatter" in LV:
    taken = [(r["x"], r["y"], math.hypot(r["w"], r["h"]) / 2) for r in LV["rects"]] + [(c["x"], c["y"], c["r"]) for c in LV["circles"]]
    for g in LV["scatter"]:
        box = "w" in g; made = 0
        for _ in range(6000):
            if made == g["n"]: break
            k = random.uniform(.9, 1.12) if box else random.uniform(*g["r"]); rad = math.hypot(g["w"], g["h"]) / 2 * k if box else k
            if "near" in g: a, e = random.random() * math.tau, random.uniform(0, g["near"][2]); x, y = g["near"][0] + math.cos(a) * e, g["near"][1] + math.sin(a) * e
            else: x, y = random.uniform(30, W - 30), random.uniform(30, H - 30)
            gap = (min(g["w"], g["h"]) / 2 + 34 if box else rad * .6 + 18) + R
            if L.d[int(y * 4 / 3) % L.TY, int(x * 4 / 3) % L.TX] < max(gap, rad + R + 6 if box else 0): continue
            if L.at(L.shore, x, y) > -(rad * .9 + 24): continue
            if "shore" in g and L.at(L.shore, x, y) < -g["shore"]: continue
            if any(L.at(L.slope, x + math.cos(a) * rad * .8, y + math.sin(a) * rad * .8) > g.get("steep", .6) for a in np.arange(0, 6.2, .8)): continue
            if any(math.hypot(x - q[0], y - q[1]) < (q[2] + rad) * (1 if box else .8) + (14 if box else 0) for q in taken): continue
            taken.append((x, y, rad)); made += 1; it = {"k": random.choice(g["k"]), "x": round(x), "y": round(y)}
            if box:
                i = L.idx[min(L.TY - 1, int(y * 4 / 3)), min(L.TX - 1, int(x * 4 / 3))]; along = math.atan2(L.tang[i, 1], L.tang[i, 0])   # houses line up with the road
                it |= {"w": round(g["w"] * k), "h": round(g["h"] * k), "rot": round((along + math.pi / 2) % math.pi - math.pi / 2 + random.gauss(0, .12), 2), "c": random.randrange(3)}; LV["rects"].append(it)
            else: LV["circles"].append(it | {"r": round(rad)})
        if made < g["n"]: print("only", made, "of", g["n"], g["k"])
else:   # hand-made levels keep their props, except those now under water
    for k in ("rects", "circles"): LV[k] = [p for p in LV[k] if L.at(L.shore, p["x"], p["y"]) < -(p.get("r", 0) * .5 + max(p.get("w", 0), p.get("h", 0)) * .5 + 6)]
txt = re.sub(r"\n {2,}(?=[\]}])", "", json.dumps(LV, ensure_ascii=False, indent=1))   # one prop or point per line
open(F, "w").write(re.sub(r"(?<=[\[{,])\n {3,}", " ", txt).replace("[ ", "[").replace("{ ", "{") + "\n")
json.dump({"cell": CELL, "cols": L.cols, "rows": L.rows, "blocked": "".join("1" if v else "0" for v in L.blocked.ravel())}, open(F.replace(".json", ".teren.json"), "w"))
print(LV["name"], len(LV["rects"]), "buildings,", len(LV["circles"]), "round props,", f"{L.blocked.mean():.0%} too steep or wet, road {L.arc[-1]:.0f} px")
