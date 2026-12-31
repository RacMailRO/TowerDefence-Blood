// Measures how good each weapon is against each enemy, for the guide, and writes levels/note.json.
// Every weapon gets the same money in turrets. The question is how many times tougher the enemies may be while four fifths of them are still stopped.
// usage: node tools/note.mjs            all, in four processes
import fs from "node:fs"; import { spawn } from "node:child_process"; import { fileURLToPath } from "node:url"; import { levelJson } from "./level.mjs";
const WEAPONS = [0, 1, 3, 4, 5, 6, 7, 8, 10, 12, 13], BUDGET = 3000, L = levelJson("harta1");   // cryo, radar and generator do no damage of their own
const CROWD = [[120, .2], [50, .5], [14, 2], [12, 2], [10, 2.5], [12, 2], [2, 12], [2, 12], [2, 12], [60, .35], [8, 3], [10, 3], [10, 2.5], [30, .8], [10, 2.5], [5, 5], [2, 12], [60, .4], [50, .4], [50, .4], [30, .6], [14, 1.5], [30, .8]];
const SPOTS = [[800, 300], [560, 560], [1000, 330], [1180, 590], [760, 830], [420, 420], [1300, 620], [1000, 660], [620, 300], [1560, 480], [900, 420], [1480, 760], [350, 800], [1200, 310], [1650, 700], [180, 330], [500, 830], [1400, 340], [140, 620], [1700, 330], [880, 760], [700, 580], [450, 540], [1100, 700]];
const total = (t, way) => t.cost[0] + t.cost[1] + t.cost[2 * way] + t.cost[2 * way + 1];   // up to level 4 of a direction
async function holds(mod, kind, way, foe, tough) {
  const [count, gap] = CROWD[foe], l = structuredClone(L); l.towers[kind].work = l.towers[kind].work.map(() => .01); l.lives = 1e6; l.hp_growth = l.armor_growth = 0; Object.assign(l, { top: 0, bottom: l.h, circles: [], rects: [], blocked: [], cols: 0 });
  Object.assign(l.enemies[foe], { hp: l.enemies[foe].hp * tough, shield: l.enemies[foe].shield * tough }); l.enemies[foe].stealth = 0; if (foe === 16) l.enemies[foe].brood_count = 0;   // as if a radar saw it, and the aircraft carrier alone, without its drones
  l.waves = [[{ kind: foe, count, gap, start: 0 }]];
  const e = (await WebAssembly.instantiate(mod, {})).exports; e.__wasm_call_ctors?.(); const b = new TextEncoder().encode(JSON.stringify(l)), p = e.blood_alloc(b.length, 16) >>> 0; new Uint8Array(e.memory.buffer, p, b.length).set(b);
  const h = e.td_open(p, b.length, 1), hp = e.blood_alloc(192, 16) >>> 0; e.td_free(h, 1); let left = Math.max(1, Math.round(BUDGET / total(l.towers[kind], way)));
  for (const [x, y] of SPOTS) { if (!left) break; if (e.td_build(h, kind, x, y)) continue; e.td_select(h, x, y); for (let i = 0; i < 3; i++) { e.td_upgrade(h, way); e.td_step(h, 20); } left--; }
  if (kind === 12) for (let i = 0; i < 40; i++) e.td_step(h, 60);   // mines are laid before the wave
  e.td_next_wave(h); const may = .2 * count * l.enemies[foe].lives;
  for (let i = 0; i < 200; i++) { e.td_step(h, 60); e.td_hud(h, hp, 48); const s = new Float32Array(e.memory.buffer, hp, 48); if (1e6 - s[1] > may) return false; if (s[4] === 2) return true; }
  return false;
}
if (process.argv[2] === "parte") {
  const mod = await WebAssembly.compile(fs.readFileSync("dist/td.wasm")), out = {};
  for (const job of process.argv[3].split(",")) {
    const [k, foe] = job.split(":").map(Number), best = [];
    for (const way of [1, 2, 3]) { let lo = -5, hi = 8; if (await holds(mod, k, way, foe, 2 ** lo)) for (let s = 0; s < 6; s++) { const m = (lo + hi) / 2; if (await holds(mod, k, way, foe, 2 ** m)) lo = m; else hi = m; } else lo = hi = -9; best.push(+((lo + hi) / 2).toFixed(2)); }
    out[job] = best;
  }
  console.log(JSON.stringify(out));
} else {
  const jobs = WEAPONS.flatMap(k => CROWD.map((_, e) => `${k}:${e}`)), me = fileURLToPath(import.meta.url);
  const parts = await Promise.all([0, 1, 2, 3].map(i => new Promise(done => { let t = ""; const c = spawn(process.execPath, [me, "parte", jobs.filter((_, j) => j % 4 === i).join()], { stdio: ["ignore", "pipe", "inherit"] }); c.stdout.on("data", d => { t += d; }); c.on("close", () => done(JSON.parse(t))); })));
  const all = Object.assign({}, ...parts), note = {};
  for (const k of WEAPONS) note[k] = CROWD.map((_, e) => all[`${k}:${e}`]);
  fs.writeFileSync("levels/note.json", `{\n${WEAPONS.map(k => `  "${k}": ${JSON.stringify(note[k])}`).join(",\n")}\n}\n`);
}
