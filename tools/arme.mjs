// Compares the weapons: each variant gets the same money in turrets and faces the same enemies.
// usage: node tools/arme.mjs [budget] [soldati | masini | tancuri | amestec]
import fs from "node:fs"; import { levelJson } from "./level.mjs";
const mod = await WebAssembly.compile(fs.readFileSync("dist/td.wasm")), budget = +(process.argv[2] ?? 2400), L = levelJson("harta1");
const NAMES = ["mitraliera", "tun", "criogen", "laser", "rachete", "tesla", "flacari", "artilerie", "antiaeriana", "radar", "electromagnetic", "generator", "mine", "hangar"], V = ["1", "2", "3A", "4A", "3B", "4B", "3C", "4C"];
const total = (t, v) => t.cost[0] + (v ? t.cost[1] : 0) + (v > 1 ? t.cost[v & ~1] : 0) + (v > 2 && v % 2 ? t.cost[v] : 0);
const WAVES = { soldati: [0, 150, .16], masini: [1, 60, .4], tancuri: [2, 16, 1.6], amestec: null };
async function run(kind, v, wave, tough) {
  const l = structuredClone(L), t = l.towers[kind]; t.work = t.work.map(() => .01); l.lives = 1e6; l.hp_growth = 0; l.enemies.forEach(q => q.hp *= tough); l.top = 0; l.bottom = l.h; l.circles = []; l.rects = []; l.blocked = []; l.cols = 0;
  l.waves = [wave ? [{ kind: wave[0], count: wave[1], gap: wave[2], start: 0 }] : [{ kind: 0, count: 60, gap: .4, start: 0 }, { kind: 1, count: 25, gap: 1, start: 1 }, { kind: 2, count: 6, gap: 4, start: 2 }]];
  const e = (await WebAssembly.instantiate(mod, {})).exports; e.__wasm_call_ctors?.(); const b = new TextEncoder().encode(JSON.stringify(l)), p = e.blood_alloc(b.length, 16) >>> 0; new Uint8Array(e.memory.buffer, p, b.length).set(b);
  const h = e.td_open(p, b.length, 1), hp = e.blood_alloc(192, 16) >>> 0; e.td_free(h, 1);
  const SPOTS = [[800, 300], [560, 560], [1000, 330], [1180, 590], [760, 830], [420, 420], [1300, 620], [1000, 660], [620, 300], [1560, 480], [900, 420], [1480, 760], [350, 800], [1200, 310], [1650, 700], [180, 330], [500, 830], [1400, 340], [140, 620], [1700, 330], [880, 760], [700, 580], [450, 540], [1100, 700]];
  const put = (k, x, y, up, br) => { if (e.td_build(h, k, x, y)) return false; e.td_select(h, x, y); for (let i = 0; i < up; i++) { e.td_upgrade(h, br); e.td_step(h, 20); } return true; };
  const cost = total(t, v), n = Math.max(1, Math.round(budget / cost)); let built = 0;
  for (const [x, y] of SPOTS) { if (built >= n) break; if (put(kind, x, y, v < 2 ? v : 2 + v % 2, v >> 1)) built++; }
  e.td_next_wave(h); let i = 0; const need = l.waves[0].reduce((a, g) => a + g.count, 0) * .8; for (; i < 160; i++) { e.td_step(h, 60); e.td_hud(h, hp, 48); const s = new Float32Array(e.memory.buffer, hp, 48); if (s[4] >= 2 || s[7] >= need || s[6] === 0 && i > 60) break; }
  e.td_hud(h, hp, 48); const s = new Float32Array(e.memory.buffer, hp, 48), all = l.waves[0].reduce((a, g) => a + g.count * l.enemies[g.kind].bounty, 0);
  return [s[7], all, s, built, built * cost];
}
const only = process.argv[3], picked = Object.entries(WAVES).filter(([n]) => !only || n === only);
console.log(`Cu ${budget} bani: de câte ori mai rezistenți pot fi inamicii ca să fie opriți în proporție de 80%.`);
for (let k = 0; k < 14; k++) for (let v = 0; v < 8; v++) {
  if (k === 2 || k === 8 || k === 9 || k === 11) continue;   // cryo deals no damage by itself, flak only hits aircraft, a radar and a generator only help others
  const o = []; let head = ""; for (const [name, w] of picked) {
    let lo = -4, hi = 5; for (let s = 0; s < 6; s++) { const m = (lo + hi) / 2, r = await run(k, v, w, 2 ** m); if (r[0] / (w ? w[1] : 91) >= .8) lo = m; else hi = m; head = `${r[3]} x`; }
    o.push(`${name} ${(2 ** ((lo + hi) / 2)).toFixed(2).padStart(6)}`);
  }
  console.log(NAMES[k].padEnd(11), V[v].padEnd(3), head.padEnd(5), o.join("  "));
}
