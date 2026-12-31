// The waves of a map made in the editor: the same kinds of attack as on the maps of the game, more crowded with each step of difficulty.
import { dice } from "./pictor.js";
/** What each step of difficulty means: how crowded the waves are, how fast health grows, and money at the start. */
/** What the player starts with, and how fast the enemies toughen, for a map that isn't in the campaign. */
export const purseOf = p => p.open ? 2300 - 250 * p.hard + 400 * p.side.length : STEPS[p.hard][3] + 350 * p.side.length, growthOf = p => STEPS[p.hard][2];
export const STEPS = [["Foarte ușoară", .55, .02, 1500], ["Ușoară", .8, .05, 1300], ["Medie", .95, .09, 1100], ["Grea", 1.15, .13, 1050], ["Foarte grea", 1.4, .18, 850]];
export function makeWaves({ n, hard, open, air, sea, seed }) {
  const r = dice(seed), k = STEPS[hard][1] * (open ? .85 : 1), C = x => Math.max(1, Math.round(x * k)), r1 = x => Math.round(x * 100) / 100, pick = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const bosses = pick(air ? [6, 7, 8] : [6, 7]), pool = [
    q => [[2, C(3 + q * 14), 4.2 - q * 2.3, 0], [0, C(30 + q * 30), .33, 3]], q => [[17, C(4 + q * 12), 1.4, 0], [1, C(10 + q * 26), 1 - q * .5, 4]], q => [[5, C(3 + q * 7), 3.5 - q * 1.2, 0], [0, C(36 + q * 40), .3, 3], [18, C(1 + q * 5), 3, 6]],
    q => [[2, C(4 + q * 12), 2.6, 0], [4, C(1 + q * 4), 4.5, 4], [12, C(1 + q * 6), 2.4, 7]], q => [[1, C(16 + q * 40), .7 - q * .35, 0], [11, C(2 + q * 5), 2.8, 5], [20, C(3 + q * 10), 1.1, 7]], q => [[0, C(60 + q * 110), .24 - q * .11, 0], [5, C(4 + q * 7), 2.6, 4], [10, C(1 + q * 3), 4, 7]],
    q => [[22, C(3 + q * 12), 1.6, 0], [21, C(3 + q * 8), 1.5, 3], [2, C(3 + q * 9), 2.6, 6]], q => [[12, C(2 + q * 6), 2.3, 0], [1, C(14 + q * 34), .5, 4], [19, C(2 + q * 6), 2.4, 6]],
    ...(air ? [q => [[3, C(7 + q * 20), 1.6 - q * .8, 0], [0, C(24 + q * 30), .4, 3]], q => [[9, C(10 + q * 20), .36, 0], [2, C(3 + q * 9), 2.6, 5]]] : [])];
  let bag = [], boss = 0, boats = 0; const out = [];
  for (let i = 0; i < n; i++) {
    const q = n > 1 ? i / (n - 1) : 0, ease = k > 1 ? 1 / k + (1 - 1 / k) * Math.min(1, i / 10) : 1; let w;
    if (i < 2) w = [[0, C(16 + 14 * i), .75 - .25 * i, 0]];
    else if (i === 2) w = [[1, C(9), 1.3, 0], [0, C(16), .55, 4]];
    else if (i === n - 1) w = [...bosses.map((b, j) => [b, 1, 1, j * 11]), ...(sea ? [[16, 1, 1, 6]] : []), [2, C(14), 2, 5], [5, C(6), 2.6, 9], ...(air ? [[3, C(12), 1.2, 15]] : [[22, C(9), 1.5, 15]])];
    else if (i >= 7 && (i - 7) % 5 === 0) { const b = sea && boss % 3 === 2 ? 16 : bosses[boss % bosses.length]; boss++; w = [[b, 1, 1, 0], ...pool[Math.floor(r() * pool.length)](q * .8).slice(0, 2)]; w.slice(1).forEach((g, j) => { g[3] += 4 + j; }); }
    else { if (!bag.length) bag = pick(pool.map((_, j) => j)); w = pool[bag.pop()](Math.max(0, q - .1)); }
    if (sea && i > 1 && i < n - 1 && ![6, 7, 8, 16].includes(w[0][0])) { boats++; const kind = i > 5 ? [13, 14, 13, 15][boats % 4] : 13; w = [[kind, Math.max(1, Math.round({ 13: 3 + 17 * q, 14: .5 + 5 * q, 15: .8 + 2 * q }[kind] * k)), { 13: 1.8 - q, 14: 3.2, 15: 8 }[kind], 0], ...w.slice(0, 2).map(([a, b, c, d]) => [a, Math.max(1, Math.round(b * (.3 + .35 * q))), c, d + 3])]; }
    out.push(w.map(([a, b, c, d]) => [a, b > 1 ? Math.max(1, Math.round(b * ease)) : 1, r1(c), d]));
  }
  return out;
}
/** Bad weather on a few of the waves, of the kinds that fit the landscape. */
export function makeStorms(theme, n, seed) { const kinds = { desert: ["nisip"], iarna: ["viscol", "ceata"], vulcan: ["cenusa"] }[theme] ?? ["ploaie", "ceata"], r = dice(seed + 5), o = {}; for (let i = 5 + Math.floor(r() * 2); i < n; i += 5 + Math.floor(r() * 2)) o[i] = kinds[Math.floor(r() * kinds.length)]; return o; }
