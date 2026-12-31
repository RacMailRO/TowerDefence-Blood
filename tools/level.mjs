// Flattens the readable level + balance files into the shape game/level.blood decodes.
import fs from "node:fs";
const read = f => JSON.parse(fs.readFileSync(new URL(`../levels/${f}`, import.meta.url)));
/** The main road, then each branch in `routes`: it leaves the main road at point `from` (or comes in on its own when that is null), runs through `via` and returns at point `to`. */
export const ways = l => [{ path: l.path, wave: 1 }, ...(l.routes ?? []).map(r => ({ path: [...(r.from === null ? [] : l.path.slice(0, r.from + 1)), ...r.via, ...l.path.slice(r.to)], wave: r.wave }))];
/** Every way, roads first, then the lanes of the aircraft in `air` and those of the ships in `naval`. */
export const lanes = l => [...ways(l).map(r => ({ ...r, air: 0 })), ...(l.air ?? []).map(r => ({ ...r, air: 1 })), ...(l.naval ?? []).map(r => ({ ...r, air: 2 }))];
/** What `storms` in a level can say, wave by wave, in the order game/weather.blood numbers it. */
const WEATHER = ["", "ceata", "ploaie", "nisip", "viscol", "cenusa"];
/** What the road keeps tracks in: 1 earth, 2 sand, 3 snow. */
const GROUND = { sat: 1, toamna: 1, mlastina: 1, jungla: 1, desert: 2, rosu: 2, iarna: 3, fiord: 3 };
const AREA = [1, 4, 7, 8, 12], round10 = n => Math.round(n / 10) * 10;
/** Levels 5 and 6 of each direction, worked out from its level 4: `n` is 1 or 2. They cost a lot and need no numbers of their own in balans.json. */
function master(t, kind, v, n) {
  const up = [1, 1.45, 2.1][n], way = v >> 1, o = {};   // way: 1, 2 or 3
  for (const f of ["splash", "pierce", "stun", "slow", "power", "interval"]) o[f] = t[f][v];
  o.cost = round10(t.cost[v] * [1, 1.7, 2.8][n]); o.work = Math.round(t.work[v] * [1, 1.4, 1.9][n]); o.range = Math.round(t.range[v] * (1 + .04 * n)); o.damage = Math.round(t.damage[v] * up);
  if (AREA.includes(kind)) o.splash = Math.round(o.splash * (1 + .08 * n));
  if (kind === 0 && way === 3 || kind === 6) o.power = Math.round(o.power * up);
  if (kind === 6 && way < 3) o.splash = +(o.splash * up).toFixed(2);
  if (kind === 2) { o.slow = +(o.slow * (1 - .1 * n)).toFixed(2); if (o.stun) o.stun = +(o.stun + .2 * n).toFixed(1); if (way === 2) o.power = +(o.power + .2 * n).toFixed(1); if (way === 3) { o.power += n; o.splash += 8 * n; } }
  if (kind === 5 && way < 3 || kind === 4 && way === 1) o.power += n;
  if (kind === 8 && way === 3) o.power = +(o.power + .3 * n).toFixed(1);
  if (kind === 9) for (const f of ["power", "splash", "stun"]) o[f] = +(o[f] * (1 + .2 * n)).toFixed(3);
  if (kind === 11) { for (const f of ["power", "splash"]) o[f] = +(o[f] * (1 + .2 * n)).toFixed(3); o.stun = Math.round(o.stun * up); }
  if (kind === 12) { o.power += 2 * n; if (o.stun) o.stun = +(o.stun + .25 * n).toFixed(2); }
  if (kind === 13) { if (way === 1) o.power += n; if (way === 2) o.splash += 8 * n; }
  return o;
}
/** The weapons with all 14 variants: 8 from balans.json, then levels 5 and 6 of the three directions. */
export const arsenal = b => b.towers.map((t, kind) => { const out = structuredClone(t); for (const v of [3, 5, 7]) for (const n of [1, 2]) for (const [f, x] of Object.entries(master(t, kind, v, n))) out[f].push(x); return out; });
export function levelJson(name) {
  const l = read(`${name}.json`), b = read("balans.json");
  let land = { cell: 20, cols: 0, blocked: "" }; try { land = read(`${name}.teren.json`); } catch { /* flat map */ }
  return {
    open: !!l.open, w: l.w, h: l.h, seed: l.seed, money: l.money, lives: l.lives, road_half: l.road_half, top: l.top, bottom: l.bottom, hp_growth: l.hp_growth, armor_growth: l.armor_growth ?? b.armor_growth, pace: l.pace ?? 1, tunnels: (l.tunnels ?? []).map(([[x, y], [tx, ty]]) => ({ x, y, tx, ty })), ground: GROUND[l.theme] ?? 0, par: l.par, silver: l.silver,
    routes: lanes(l).map(({ path, wave, air }) => ({ wave, air, px: path.map(p => p[0]), py: path.map(p => p[1]) })),
    cell: land.cell, cols: land.cols, blocked: [...land.blocked].map(Number),
    // a tree blocks its trunk area, not its whole crown
    circles: l.circles.map(({ k, x, y, r }) => ({ x, y, r: ["tree", "palm", "pine"].includes(k) ? r * (k === "palm" ? 0.35 : 0.55) : r })),
    rects: l.rects.map(({ x, y, w, h, rot }) => ({ x, y, w, h, rot })),
    waves: l.waves.map(w => w.map(([kind, count, gap, start]) => ({ kind, count, gap, start }))),
    weather: l.waves.map((_, i) => WEATHER.indexOf(l.storms?.[i + 1] ?? "")),
    towers: arsenal(b), enemies: b.enemies,
  };
}
