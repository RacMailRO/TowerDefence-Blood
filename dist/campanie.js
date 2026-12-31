// The campaign: maps open one after the other, medals are worth stars, stars buy lasting upgrades.
// Everything is worked out from the saved results, so there is nothing to keep in step.
const KEY = "td-campanie", LEVELS = [0, 1, 2, 3];
const pct = v => `${Math.round(v * 100)}%`;
/** `cost` is the price in stars of each step. `text(n)` says what n steps bring, `apply(l, n)` puts them into a level as td_open reads it. */
const weapons = (l, kinds, f) => kinds.forEach(k => f(l.towers[k]));
const stronger = by => (l, n, kinds) => weapons(l, kinds, t => { t.damage = t.damage.map(d => d * (1 + by * n)); });
export const WORKSHOP = [
  { id: "bani", name: "Fonduri", cost: [1, 2, 3], text: n => `+${pct(.05 * n)} bani la început`, apply: (l, n) => { l.money = Math.round(l.money * (1 + .05 * n) / 10) * 10; } },
  { id: "vieti", name: "Fortificații", cost: [1, 2, 3], text: n => `+${n} ${n > 1 ? "vieți" : "viață"} la bază`, apply: (l, n) => { l.lives += n; l.silver += n; } },
  { id: "ingineri", name: "Ingineri", cost: [1, 2, 3], text: n => `Construcția și îmbunătățirea durează cu ${pct(.1 * n)} mai puțin`, apply: (l, n) => l.towers.forEach(t => { t.work = t.work.map(s => s * (1 - .1 * n)); }) },
  { id: "optica", name: "Optică", cost: [2, 3, 4], text: n => `+${pct(.02 * n)} rază la toate turelele`, apply: (l, n) => l.towers.forEach(t => { t.range = t.range.map(r => r * (1 + .02 * n)); }) },
  { id: "munitie", name: "Muniție grea", cost: [2, 3, 4], text: n => `+${pct(.04 * n)} daune la mitralieră, tun, flăcări, artilerie, mine și tunul electromagnetic`, apply: (l, n) => { stronger(.04)(l, n, [0, 1, 6, 7, 10, 12]); weapons(l, [6], t => { t.power = t.power.map(p => p * (1 + .04 * n)); }); } },
  { id: "energie", name: "Generatoare", cost: [2, 3, 4], text: n => `+${pct(.04 * n)} daune la laser și Tesla, criogenul ține cu ${pct(.1 * n)} mai mult`, apply: (l, n) => { stronger(.04)(l, n, [3, 5]); l.towers[2].slow_time *= 1 + .1 * n; } },
  { id: "aer", name: "Apărare aeriană", cost: [2, 3, 4], text: n => `+${pct(.04 * n)} daune la antiaeriană, rachete și drone`, apply: (l, n) => stronger(.04)(l, n, [4, 8, 13]) },
];
export function createCampaign(maps, results) {
  let owned = {}; try { owned = JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { /* nothing saved */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(owned)); } catch { /* this visit only */ } };
  const all = new URLSearchParams(location.search).has("toate");   // for testing: every map open
  const c = {
    /** The best medal of a map at a difficulty, from either kind of match: 0 none ... 3 gold. Each step is a star. */
    medal: (id, h) => Math.max(results[`${id}:${h}`]?.medal ?? 0, results[`c:${id}:${h}`]?.medal ?? 0),
    mapStars: id => LEVELS.reduce((n, h) => n + c.medal(id, h), 0),
    stars: () => maps.reduce((n, m) => n + c.mapStars(m.id), 0),
    most: maps.length * LEVELS.length * 3,
    level: id => owned[id] ?? 0,
    spent: () => WORKSHOP.reduce((n, u) => n + u.cost.slice(0, c.level(u.id)).reduce((a, b) => a + b, 0), 0),
    left: () => c.stars() - c.spent(),
    /** Open: the first map of each set, the ones after a won map, and the ones already played. */
    open: i => all || !maps[i] || maps[i - 1]?.set !== maps[i].set || c.mapStars(maps[i - 1].id) > 0 || LEVELS.some(h => results[`${maps[i].id}:${h}`] || results[`c:${maps[i].id}:${h}`]),
    buy(u) { const n = c.level(u.id); if (n >= u.cost.length || u.cost[n] > c.left()) return false; owned[u.id] = n + 1; save(); return true; },
    reset() { owned = {}; save(); },
    /** A copy of the level with everything that was bought. */
    equip(level) { const l = structuredClone(level); WORKSHOP.forEach(u => { if (c.level(u.id)) u.apply(l, c.level(u.id)); }); return l; },
  };
  if (c.spent() > c.stars()) c.reset();   // the results were cleared
  return c;
}
