// Plays whole matches without a browser and prints how each simple strategy ends.
// usage: [ABILITATI=1] node tools/bot.mjs [harta1 ... harta20] [0 usor | 1 normal | 2 greu | 3 insane] [3,5,7]
import fs from "node:fs";
import { levelJson } from "./level.mjs"; import { WORKSHOP } from "../web/campanie.js";
const powers = +(process.env.ABILITATI ?? 0);   // ABILITATI=1: uses the powers as soon as they help
const fences = +(process.env.BARICADE ?? 0);   // BARICADE=2: keeps that many barricades in front of its first turrets
const bought = +(process.env.ATELIER ?? 0);   // ATELIER=3: with every campaign upgrade at step 3
const mod = await WebAssembly.compile(fs.readFileSync("dist/td.wasm"));
const maps = process.argv[2] ? [process.argv[2]] : Array.from({ length: 20 }, (_, i) => "harta" + (i + 1)), hard = +(process.argv[3] ?? 1);
const road = (L, only) => { const o = []; for (const R of only) { for (let i = 0; i + 1 < R.px.length; i++) for (let k = 0; k < 24; k++) { const c = P => { const a = P[Math.max(i - 1, 0)], b = P[i], d = P[i + 1], e = P[Math.min(i + 2, P.length - 1)], t = k / 24; return .5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t ** 3); }; o.push([c(R.px), c(R.py)]); } } const hid = []; for (const t of L.tunnels) { const at = (x, y) => o.reduce((m, p, i) => Math.hypot(p[0] - x, p[1] - y) < Math.hypot(o[m][0] - x, o[m][1] - y) ? i : m, 0), a = at(t.x, t.y), b = at(t.tx, t.ty); hid.push([a, b]); } return o.filter((_, i) => !hid.some(([a, b]) => i >= a && i < b)); };
async function play(name, plan, map) {
  const L = map.endsWith(".json") ? JSON.parse(fs.readFileSync(map)) : levelJson(map); if (bought) WORKSHOP.forEach(u => u.apply(L, bought));
  const R = road(L, L.routes.filter(r => r.air !== 1)), A = road({ ...L, tunnels: [] }, L.routes.filter(r => r.air === 1)), e = (await WebAssembly.instantiate(mod, {})).exports; e.__wasm_call_ctors?.();
  const bytes = new TextEncoder().encode(JSON.stringify(L)), p = e.blood_alloc(bytes.length, 16) >>> 0;
  new Uint8Array(e.memory.buffer, p, bytes.length).set(bytes);
  const h = e.td_open(p, bytes.length, hard); if (!h) throw new Error("level rejected");
  const hp = e.blood_alloc(192, 16) >>> 0, dp = e.blood_alloc(8000 * 48, 16) >>> 0, cp = e.blood_alloc(24, 16) >>> 0, rp = e.blood_alloc(2100 * 4, 16) >>> 0; const used = [0, 0, 0];
  const hud = () => { e.td_hud(h, hp, 48); return new Float32Array(e.memory.buffer, hp, 48); };
  // spots that watch the most road first, away from the exit's last stretch
  const wet = L.routes.some(r => r.air === 2) && road(L, L.routes.filter(r => r.air === 2)), dry = road(L, L.routes.filter(r => r.air === 0)); let turn = 0;   // where there are ships, every other turret goes by the water
  if (wet) { const first = plan.filter(([a]) => a === "b").slice(0, 8); plan = [...first, ...plan.filter(q => !first.includes(q))]; }   // two fronts need more turrets before better ones
  const watch = R => { const spots = []; for (let x = 60; x < L.w; x += 40) for (let y = 60; y < L.h; y += 40) { const n = R.filter(q => Math.hypot(q[0] - x, q[1] - y) < 185).length / R.length; if (n > 0) spots.push([x, y, n]); } const kept = L.open ? spots.filter(q => dry.every(o => Math.hypot(o[0] - q[0], o[1] - q[1]) > 78)) : spots; return kept.sort((a, b) => b[2] - a[2]); };   // on open ground it leaves the way free
  // open ground: each weapon goes where it helps the way that is watched least, those that open later counting less
  const lands = L.open ? L.routes.filter(r => !r.air).map(r => ({ wave: r.wave, at: road(L, [r]) })) : [], sites = [], guard = lands.map(() => 0);
  if (L.open) for (let x = 60; x < L.w; x += 40) for (let y = 60; y < L.h; y += 40) { if (dry.some(o => Math.hypot(o[0] - x, o[1] - y) < 78)) continue; const see = lands.map(r => r.at.filter(q => Math.hypot(q[0] - x, q[1] - y) < 185).length); if (see.some(n => n)) sites.push([x, y, see]); }
  const next = n => { const worth = q => q[2].reduce((t, c, r) => t + c * (lands[r].wave <= n + 2 ? 1 : .35) / (20 + guard[r]), 0); sites.sort((a, b) => worth(b) - worth(a)); return sites; };
  // several ways: the same care on the usual maps, by land and by water (PAZA=0 goes back to the spots that watch the most of everything)
  const front = air => { const ws = L.routes.filter(r => r.air === air).map(r => ({ wave: r.wave, at: road(L, [r]) })), g = ws.map(() => 0), all = []; if (L.open || +(process.env.PAZA ?? 1) === 0 || !ws.length) return null;
    for (let x = 60; x < L.w; x += 40) for (let y = 60; y < L.h; y += 40) { const see = ws.map(r => r.at.filter(q => Math.hypot(q[0] - x, q[1] - y) < 185).length); if (see.some(n => n)) all.push([x, y, see]); }
    return { all, g, sort(n) { const worth = q => q[2].reduce((t, c, r) => t + c * (ws[r].wave <= n + 2 ? 1 : .1) / (20 + g[r]), 0); all.sort((a, b) => worth(b) - worth(a)); return all; } }; }, fronts = [front(0), front(2)];
  const spots = watch(wet ? dry : R), shore = wet ? watch(wet) : spots;
  // the anti-aircraft guns stand where they see the most of both lanes
  const high = []; for (let x = 60; x < L.w; x += 40) for (let y = 60; y < L.h; y += 40) { const n = A.filter(q => Math.hypot(q[0] - x, q[1] - y) < 280).length; if (n > 0) high.push([x, y, n]); } high.sort((a, b) => b[2] - a[2]);
  let onWalls = 0; const posts = [], bad = new Set(), built = []; let i = 0, ticks = 0, slow = 0, sprites = 0, prev = 0; const lives = [];
  while (ticks < 60 * 3600) {
    let s = hud(); if (s[4] >= 2) break;
    if (ticks % 30 === 0 && i < plan.length) {
      const [act, k, way] = plan[i];
      if (act === "b") { const f = fronts[wet ? turn++ % 2 ? 1 : 0 : 0], from = k === 8 ? high : L.open ? next(s[2]) : f ? f.sort(s[2]) : (wet ? turn : turn++) % 2 ? spots : shore; let r = 1; while (r === 1 && from.length) { r = e.td_build(h, k, from[0][0], from[0][1]); if (r === 0) { const q = from.shift(); built.push(q); if (from === sites) q[2].forEach((c, r) => { guard[r] += c; }); else if (f && from === f.all) q[2].forEach((c, r) => { f.g[r] += c; }); } else if (r === 1) from.shift(); } if (r === 0 || !from.length) i++; }
      else if (!built[k]) i++;
      else { e.td_select(h, built[k][0], built[k][1]); const r = e.td_upgrade(h, way); if (r < 2) i++; }
    }
    if (fences && ticks % 60 === 0 && s[4] < 2 && built.length > 3) {   // repairs before it strengthens, and spends about a sixth of its money on them
      const wp = rp, look = () => { e.td_wall(h, wp, 16); return [...new Float32Array(e.memory.buffer, wp, 16)]; };
      for (const [n, at] of posts.entries()) { e.td_select(h, ...at); const f = look(), money = Math.min(hud()[0], i * 20 - onWalls); if (f[0] >= 0) { if (f[4] && f[1] < f[2] * .5 && money >= f[4]) { e.td_wall_work(h, 0); onWalls += f[4]; } else if (f[5] && !f[3] && money > f[5]) { e.td_wall_work(h, 1); onWalls += f[5]; } } else if (n < fences && f[11] < fences && money > 70 && e.td_build(h, 100, ...at) === 0) onWalls += 70; }
      if (posts.length < fences && Math.min(hud()[0], i * 20 - onWalls) >= 70) {   // where most of its turrets reach, 300 apart
        const free = dry.filter(q => !bad.has(q) && posts.every(o => Math.hypot(o[0] - q[0], o[1] - q[1]) > 300)), seen = q => built.filter(t => Math.hypot(t[0] - q[0], t[1] - q[1]) < 190).length;
        if (free.length) { const at = free.reduce((a, q) => seen(q) > seen(a) ? q : a), r = e.td_build(h, 100, ...at); e.td_select(h, ...at); if (r === 0 && look()[9]) { e.td_wall_work(h, 2); bad.add(at); } else if (r === 0) { posts.push([at[0], at[1]]); onWalls += 70; } else if (r === 1) dry.filter(q => Math.hypot(q[0] - at[0], q[1] - at[1]) < 60).forEach(q => bad.add(q)); }
      }
    }
    if (L.open && ticks % 60 === 30 && built.length && s[0] > 150) for (const at of built) { e.td_select(h, ...at); e.td_mend(h); }
    if (ticks === 120) e.td_next_wave(h);
    if (powers && ticks % 30 === 0 && s[4] === 1) {
      e.td_charge(h, cp, 6); const left = [...new Float32Array(e.memory.buffer, cp, 6)], n = e.td_radar(h, rp, 2100), spots = [...new Float32Array(e.memory.buffer, rp, n * 3)], at = []; let foes = 0;   // what: 0 turret, 1 on the ground, 2 in the air, 3 boss, 4 in a tunnel
      for (let k = 0; k < n; k++) { const what = spots[k * 3 + 2]; if (what) foes++; if (what === 1 || what === 3) at.push([spots[k * 3], spots[k * 3 + 1]]); }
      if (at.length >= 6 && left[0] <= 0) { const crowd = p => at.filter(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 130).length, best = at.reduce((a, b) => crowd(b) > crowd(a) ? b : a); if (e.td_power(h, 0, ...best) === 0) used[0]++; }
      if (foes >= 10 && left[1] <= 0 && e.td_power(h, 1, 0, 0) === 0) used[1]++;
      if (s[1] < L.lives && left[2] <= 0 && e.td_power(h, 2, 0, 0) === 0) used[2]++;
    }
    const a = performance.now(); e.td_step(h, 1); slow = Math.max(slow, performance.now() - a); ticks++;
    if (ticks % 60 === 0) sprites = Math.max(sprites, e.td_draw(h, dp, 96000) >>> 16);
    s = hud(); if (s[2] !== prev) { lives.push(s[1]); prev = s[2]; }
  }
  const s = hud();
  console.log(map, "UNGI"[hard], name.padEnd(23), ["?", "?", "WON ", "LOST"][s[4]], `wave ${s[2]}/${s[3]} lives ${s[1]} medal ${s[24]} score ${s[23]} clock ${s[25].toFixed(0)} money ${s[0]} ${(ticks / 60).toFixed(0)}s built ${built.length} walls ${(e.td_wall(h, rp, 16), new Float32Array(e.memory.buffer, rp, 16)[11])}+${new Float32Array(e.memory.buffer, rp, 16)[13]} plan ${i}/${plan.length}${powers ? ` powers ${used}` : ""} | ${lives.join(",")} | step ${slow.toFixed(1)}ms sprites ${sprites}`);
}
const b = k => ["b", k], u = (n, way = 1) => ["u", n, way], all = (n, k) => [...Array(n)].map(() => b(k));
/** Places `kinds` (weapon, direction) in groups of four and takes each group to the top before the next. */
const plan = (few, ups = 3) => { const kinds = [...few, ...few]; const o = []; for (let g = 0; g < kinds.length; g += 4) { const part = kinds.slice(g, g + 4); part.forEach(([k]) => o.push(b(k))); for (let l = 0; l < ups; l++) part.forEach(([, way], i) => o.push(u(g + i, way))); } return o; };
const PLANS = {
  "nothing": [], "only MG, no upgrades": all(40, 0), "mixed, no upgrades": [...Array(40)].map((_, i) => b([0, 6, 8, 1, 2, 3, 5, 4][i % 8])),
  "MG rotary + cannon AP": plan([[0, 1], [0, 1], [8, 1], [2, 1], [1, 1], [0, 1], [8, 1], [0, 1], [1, 1], [0, 1], [8, 1], [0, 1]]),
  "MG heavy + shock shell": plan([[0, 2], [0, 2], [8, 2], [2, 2], [1, 2], [0, 2], [8, 2], [0, 2], [1, 2], [0, 2], [8, 2], [0, 2]]),
  "flame A + laser A": plan([[6, 1], [0, 1], [8, 1], [2, 1], [3, 1], [6, 1], [8, 1], [6, 1], [3, 1], [6, 1], [8, 1], [6, 1]]),
  "flame B + laser B": plan([[6, 2], [0, 2], [8, 2], [2, 2], [3, 2], [6, 2], [8, 2], [6, 2], [3, 2], [6, 2], [8, 2], [6, 2]]),
  "tesla A + rockets B": plan([[0, 1], [5, 1], [4, 2], [8, 2], [5, 1], [4, 2], [5, 1], [4, 2], [5, 1], [4, 2], [5, 1], [4, 2]]),
  "tesla B + rockets A": plan([[0, 2], [5, 2], [4, 1], [8, 1], [5, 2], [4, 1], [5, 2], [4, 1], [5, 2], [4, 1], [5, 2], [4, 1]]),
  "artillery A + MG": plan([[0, 1], [0, 1], [8, 1], [2, 1], [7, 1], [0, 1], [8, 1], [0, 1], [7, 1], [0, 1], [8, 1], [0, 1]]),
  "artillery B + MG": plan([[0, 2], [0, 2], [8, 2], [2, 2], [7, 2], [0, 2], [8, 2], [0, 2], [7, 2], [0, 2], [8, 2], [0, 2]]),
  "radar + rail A + tesla C": plan([[0, 3], [5, 3], [8, 3], [9, 1], [10, 1], [5, 3], [8, 3], [10, 1], [10, 1], [5, 3], [8, 3], [10, 1]]),
  "third ways": plan([[0, 3], [1, 3], [8, 3], [2, 3], [6, 3], [3, 3], [8, 3], [7, 3], [4, 3], [3, 3], [8, 3], [6, 3]]),
  "to level 6": plan([[0, 2], [5, 1], [8, 2], [3, 1], [5, 1], [3, 1], [8, 2], [9, 1], [10, 1], [7, 2], [8, 2], [3, 1]], 5),
  "hangar A + mines A + generator A": plan([[0, 1], [12, 1], [8, 1], [13, 1], [11, 1], [0, 1], [8, 1], [13, 1], [13, 1], [12, 1], [8, 1], [13, 1]]),
  "hangar B + mines B + generator C": plan([[0, 2], [12, 2], [8, 2], [11, 3], [13, 2], [0, 2], [8, 2], [13, 2], [13, 2], [12, 2], [8, 2], [13, 2]]),
  "hangar C + mines C + generator B": plan([[0, 3], [12, 3], [13, 3], [8, 2], [5, 1], [11, 2], [8, 2], [13, 3], [5, 1], [12, 3], [8, 2], [13, 3]]),
};
const some = process.argv[4]?.split(",").map(Number);   // which plans, by number
for (const m of maps) for (const [name, p] of Object.entries(PLANS).filter((_, i) => !some || some.includes(i))) await play(name, p, m);
