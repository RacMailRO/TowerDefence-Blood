// Flattens the readable level + balance files into the shape game/level.blood decodes.
import fs from "node:fs";
const read = f => JSON.parse(fs.readFileSync(new URL(`../levels/${f}`, import.meta.url)));
/** The main road, then each branch in `routes`: it leaves the main road at point `from` (or comes in on its own when that is null), runs through `via` and returns at point `to`. */
export const ways = l => [{ path: l.path, wave: 1 }, ...(l.routes ?? []).map(r => ({ path: [...(r.from === null ? [] : l.path.slice(0, r.from + 1)), ...r.via, ...l.path.slice(r.to)], wave: r.wave }))];
/** Every way, roads first, then the lanes of the aircraft in `air`. */
export const lanes = l => [...ways(l).map(r => ({ ...r, air: 0 })), ...(l.air ?? []).map(r => ({ ...r, air: 1 }))];
export function levelJson(name) {
  const l = read(`${name}.json`), b = read("balans.json");
  let land = { cell: 20, cols: 0, blocked: "" }; try { land = read(`${name}.teren.json`); } catch { /* flat map */ }
  return {
    w: l.w, h: l.h, seed: l.seed, money: l.money, lives: l.lives, road_half: l.road_half, top: l.top, bottom: l.bottom, hp_growth: l.hp_growth, armor_growth: l.armor_growth ?? b.armor_growth, pace: l.pace ?? 1, tunnels: (l.tunnels ?? []).map(([[x, y], [tx, ty]]) => ({ x, y, tx, ty })), par: l.par, silver: l.silver,
    routes: lanes(l).map(({ path, wave, air }) => ({ wave, air, px: path.map(p => p[0]), py: path.map(p => p[1]) })),
    cell: land.cell, cols: land.cols, blocked: [...land.blocked].map(Number),
    // a tree blocks its trunk area, not its whole crown
    circles: l.circles.map(({ k, x, y, r }) => ({ x, y, r: ["tree", "palm", "pine"].includes(k) ? r * (k === "palm" ? 0.35 : 0.55) : r })),
    rects: l.rects.map(({ x, y, w, h, rot }) => ({ x, y, w, h, rot })),
    waves: l.waves.map(w => w.map(([kind, count, gap, start]) => ({ kind, count, gap, start }))),
    towers: b.towers, enemies: b.enemies,
  };
}
