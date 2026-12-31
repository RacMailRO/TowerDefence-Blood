// Maps made in the editor: turns the drawing (a "plan") into the level the game reads and paints its pictures from the pieces in decor/.
// A plan: { id, name, theme, w, h, open, hard, main: [[x, y]...], side: [{ pts, join: [x, y], wave }], air and sea: [{ pts, wave }], lakes: [[x, y, r]...], props: [{ p, x, y }], waves, storms }.
import { growthOf, purseOf } from "./valuri.js";
export const ROAD = 48, SHIP = 80, CELL = 20;
const image = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(src)); i.src = src; });
const canvas = (w, h) => Object.assign(document.createElement("canvas"), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });
const clamp = (v, a, b) => Math.min(Math.max(v, a), b), ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** The same numbers every time for the same seed. */
export const dice = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const pieceKey = c => `${c.k}:${c.r ?? Math.round(c.rot * 4 / Math.PI)}`;

// ---- the pieces, loaded once for each landscape ----
let book = null; const decks = {};
export const decorBook = () => book ??= fetch("decor/decor.json").then(r => { if (!r.ok) throw new Error("decor"); return r.json(); }).catch(e => { book = null; throw e; });
export const deckOf = theme => decks[theme] ??= (async () => {
  const b = await decorBook(), at = n => image(`decor/${theme}/${n}.webp`), [sol, drum, sheet, tops] = await Promise.all(["sol", "drum", "piese", "coroane"].map(at)), look = b.themes[theme], pieces = new Map(look.pieces.map(c => [pieceKey(c), c]));
  // the strip of road twice: with its soft verge, and only the part that is driven on, for the crossroads
  const strip = (out, full) => { const c = canvas(drum.width, drum.height), g = c.getContext("2d"), m = g.createLinearGradient(0, 0, 0, c.height), at = v => .5 + v / b.band; g.drawImage(drum, 0, 0); for (const s of [-1, 1]) for (const [v, a] of [[out, 0], [full, 1]]) m.addColorStop(clamp(at(s * v), 0, 1), `rgba(0,0,0,${a})`); g.globalCompositeOperation = "destination-in"; g.fillStyle = m; g.fillRect(0, 0, c.width, c.height); return c; };
  return { ...look, scale: b.scale, tile: b.tile, band: b.band, sol, sheet, tops, pieces, wide: strip(79, 60), core: strip(51, 45) };
})().catch(e => { delete decks[theme]; throw e; });

// ---- roads: the same curve as game/path.blood ----
export function curve(P, steps = 24) {
  const o = [], c = (a, b, d, e, t) => .5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t ** 3), n = P.length - 1;
  for (let i = 0; i < n; i++) { const a = P[Math.max(i - 1, 0)], b = P[i], d = P[i + 1], e = P[Math.min(i + 2, n)]; for (let k = 0; k < steps; k++) o.push([c(a[0], b[0], d[0], e[0], k / steps), c(a[1], b[1], d[1], e[1], k / steps)]); }
  if (n >= 0) o.push([...P[n]]); return o;
}
export const lengthOf = c => c.reduce((s, p, i) => i ? s + Math.hypot(p[0] - c[i - 1][0], p[1] - c[i - 1][1]) : 0, 0);
export const joinAt = (plan, r) => plan.main.reduce((m, p, i) => Math.hypot(p[0] - r.join[0], p[1] - r.join[1]) < Math.hypot(plan.main[m][0] - r.join[0], plan.main[m][1] - r.join[1]) ? i : m, 0);
/** Every way on the ground, as control points from where it comes in to the base. */
export const waysOf = plan => [plan.main, ...plan.side.map(r => [...r.pts, ...plan.main.slice(joinAt(plan, r))])];
/** The painted stretches: the main road, and each side road only up to where it joins. */
const stretches = plan => [curve(plan.main), ...plan.side.map(r => curve([...r.pts, ...plan.main.slice(joinAt(plan, r))]).slice(0, r.pts.length * 24 + 1))].filter(c => c.length > 1);
export const airOf = (plan, r) => [...r.pts, plan.main.at(-1)].filter(Boolean);
/** Distance from a point to the closest road. */
export function roadGauge(plan) { const segs = stretches(plan).map(c => c.filter((_, i) => i % 3 === 0 || i === c.length - 1)); return (x, y) => { let best = 1e9; for (const c of segs) for (let i = 1; i < c.length; i++) { const [ax, ay] = c[i - 1], dx = c[i][0] - ax, dy = c[i][1] - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / Math.max(dx * dx + dy * dy, .001), 0, 1), d = Math.hypot(ax + dx * t - x, ay + dy * t - y); if (d < best) best = d; } return best; }; }

// ---- water: how far each spot is from the shore, positive in the water ----
function noise(w, h, cells, rnd) { const c = canvas(cells + 2, cells + 2), g = c.getContext("2d"), d = g.createImageData(c.width, c.height); for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = rnd() * 255; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); const o = canvas(w, h), f = o.getContext("2d", { willReadFrequently: true }); f.imageSmoothingQuality = "high"; f.drawImage(c, .5, .5, cells + 1, (cells + 1) * h / w, 0, 0, w, h); return o; }
const dry = plan => !plan.lakes.length && !plan.sea.some(r => r.pts.length > 1);
/** `q` is how many map units a cell of the grid is wide. */
export function shoreOf(plan, q) {
  const w = Math.round(plan.w / q), h = Math.round(plan.h / q); if (dry(plan)) return { w, h, q, d: null, at: () => -1e4 };
  const M = Math.ceil(200 / q), c = canvas(w + 2 * M, h + 2 * M), g = c.getContext("2d", { willReadFrequently: true }), W = c.width, H = c.height; g.setTransform(1 / q, 0, 0, 1 / q, M, M); g.fillStyle = g.strokeStyle = "#fff"; g.lineCap = g.lineJoin = "round";
  for (const [x, y, r] of plan.lakes) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  g.lineWidth = SHIP * 2; for (const r of plan.sea) if (r.pts.length > 1) { g.beginPath(); curve(r.pts).forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.stroke(); }
  const px = g.getImageData(0, 0, W, H).data, inside = new Float32Array(W * H), outside = new Float32Array(W * H); for (let i = 0; i < W * H; i++) { const wet = px[i * 4 + 3] > 127; inside[i] = wet ? 1e4 : 0; outside[i] = wet ? 0 : 1e4; }
  const sweep = t => {   // two passes with steps of 1 and 1.41
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; let v = t[i]; if (x) v = Math.min(v, t[i - 1] + 1); if (y) { v = Math.min(v, t[i - W] + 1); if (x) v = Math.min(v, t[i - W - 1] + 1.414); if (x < W - 1) v = Math.min(v, t[i - W + 1] + 1.414); } t[i] = v; }
    for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) { const i = y * W + x; let v = t[i]; if (x < W - 1) v = Math.min(v, t[i + 1] + 1); if (y < H - 1) { v = Math.min(v, t[i + W] + 1); if (x < W - 1) v = Math.min(v, t[i + W + 1] + 1.414); if (x) v = Math.min(v, t[i + W - 1] + 1.414); } t[i] = v; }
  };
  sweep(inside); sweep(outside);
  const rnd = dice(plan.w + 7), wob = noise(w, h, Math.round(plan.w / 120), rnd).getContext("2d").getImageData(0, 0, w, h).data, d = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y + M) * W + x + M; d[y * w + x] = (inside[i] - outside[i]) * q + (wob[(y * w + x) * 4] / 255 - .5) * 34; }
  return { w, h, q, d, at: (x, y) => d[clamp(Math.floor(y / q), 0, h - 1) * w + clamp(Math.floor(x / q), 0, w - 1)] };
}

// ---- what stands on the map ----
const radius = c => c.r ?? Math.hypot(c.w, c.h) / 2, isTree = k => k === "tree" || k === "palm" || k === "pine";
/** True where a piece leaves the roads free and keeps its feet dry. */
export function fits(piece, x, y, gauge, shore) { const r = radius(piece); return gauge(x, y) > ROAD + (piece.r ? r * (isTree(piece.k) ? .55 : 1) + 8 : Math.min(piece.w, piece.h) / 2 + 22) && shore.at(x, y) < -(piece.r ? r * .6 + 8 : r * .75); }
/** The bunker by the base stands where it is farthest from the roads. */
function bunkerOf(plan, gauge, shore) {
  if (!plan.main.length) return null; const e = plan.main.at(-1), bx = clamp(e[0], 40, plan.w - 40), by = clamp(e[1], 40, plan.h - 40); let best = null;
  for (let a = 0; a < 16; a++) { const x = bx + Math.cos(a * Math.PI / 8) * 165, y = by + Math.sin(a * Math.PI / 8) * 165; if (x < 80 || y < 80 || x > plan.w - 80 || y > plan.h - 80) continue; const v = Math.min(gauge(x, y), 200) - (shore.at(x, y) > -70 ? 400 : 0); if (!best || v > best[0]) best = [v, x, y]; }
  return best && best[0] > ROAD + 45 ? { p: "bunker:0", x: Math.round(best[1]), y: Math.round(best[2]) } : null;
}
/** The pieces that are really there: those a road or a lake has covered since are left out. */
export function standing(plan, deck, gauge = roadGauge(plan), shore = shoreOf(plan, 10)) {
  const b = bunkerOf(plan, gauge, shore), of = p => deck.pieces.get(p.p), near = p => b && Math.hypot(p.x - b.x, p.y - b.y) < radius(of(p)) + 70;
  return [...plan.props.filter(p => of(p) && fits(of(p), p.x, p.y, gauge, shore) && !near(p)), ...(b ? [b] : [])];
}
/** Scatters pieces over free ground; `much` from 0 to 1. */
export function scatter(plan, deck, much, rnd = Math.random) {
  const gauge = roadGauge(plan), shore = shoreOf(plan, 10), all = [...deck.pieces.values()].filter(c => c.k !== "bunker"), out = [], area = plan.w * plan.h / (1920 * 1080), taken = standing({ ...plan, props: [] }, deck, gauge, shore).map(p => [p.x, p.y, 90]);
  const lay = (list, n, free) => { for (let made = 0, t = 0; made < n && t < n * 60; t++) { const c = list[Math.floor(rnd() * list.length)], r = radius(c), x = Math.round(30 + rnd() * (plan.w - 60)), y = Math.round(30 + rnd() * (plan.h - 60)); if (!fits(c, x, y, gauge, shore) || taken.some(q => Math.hypot(q[0] - x, q[1] - y) < (q[2] + r) * free + (c.r ? 0 : 18))) continue; taken.push([x, y, r]); out.push({ p: pieceKey(c), x, y }); made++; } };
  const big = all.filter(c => c.w > 140), little = all.filter(c => c.w <= 140), trees = all.filter(c => isTree(c.k)), other = all.filter(c => c.r && !isTree(c.k)); const n = k => Math.round(k * area * much * (plan.open ? .6 : 1));
  if (big.length) lay(big, n(9), 1); if (little.length) lay(little, n(13), 1); if (trees.length) lay(trees, n(48), .8); if (other.length) lay(other, n(22), 1); return out;
}

// ---- the level as game/level.blood reads it ----
const GROUND = { sat: 1, toamna: 1, jungla: 1, desert: 2, iarna: 3 }, STORMS = ["", "ceata", "ploaie", "nisip", "viscol", "cenusa"];
export function levelOf(plan, deck, { towers, enemies, armor }) {
  const gauge = roadGauge(plan), shore = shoreOf(plan, 5), cols = Math.floor(plan.w / CELL), rows = Math.floor(plan.h / CELL), blocked = [], route = air => r => ({ wave: r.wave, air, px: r.at.map(p => p[0]), py: r.at.map(p => p[1]) });
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) blocked.push(shore.at((x + .5) * CELL, (y + .5) * CELL) > -38 ? 1 : 0);
  const all = standing(plan, deck, gauge, shore).map(p => ({ ...deck.pieces.get(p.p), x: p.x, y: p.y })), n = plan.waves.length, long = lengthOf(curve(plan.main));
  return {
    open: plan.open, w: plan.w, h: plan.h, seed: 7, money: purseOf(plan), lives: 20, road_half: ROAD, top: 64, bottom: plan.h - 100, hp_growth: growthOf(plan), armor_growth: armor, pace: clamp(long / 3600, .85, 1.25), par: 620 + 40 * (n - 14), silver: 12, tunnels: [], ground: GROUND[plan.theme] ?? 0,
    routes: [...waysOf(plan).map((at, i) => ({ at, wave: i ? plan.side[i - 1].wave : 1 })).map(route(0)), ...plan.air.map(r => ({ at: airOf(plan, r), wave: r.wave })).map(route(1)), ...plan.sea.map(r => ({ at: r.pts, wave: r.wave })).map(route(2))],
    cell: CELL, cols, blocked, circles: all.filter(c => c.r).map(({ k, x, y, r }) => ({ x, y, r: isTree(k) ? r * (k === "palm" ? .35 : .55) : r })), rects: all.filter(c => !c.r).map(({ x, y, w, h, rot }) => ({ x, y, w, h, rot })),
    waves: plan.waves.map(w => w.map(([kind, count, gap, start]) => ({ kind, count, gap, start }))), weather: plan.waves.map((_, i) => Math.max(0, STORMS.indexOf(plan.storms[i + 1] ?? ""))), towers, enemies,
  };
}

// ---- the pictures ----
const rgb = (c, a = 1) => `rgba(${c.map(v => Math.round(v)).join(",")},${a})`;
function paintWater(plan, deck, shore) {
  const { w, h, q, d } = shore, c = canvas(w, h), g = c.getContext("2d"), im = g.createImageData(w, h), o = im.data, rnd = dice(31), a = noise(w, h, Math.round(plan.w / 26), rnd).getContext("2d").getImageData(0, 0, w, h).data, b = noise(w, h, Math.round(plan.w / 70), rnd).getContext("2d").getImageData(0, 0, w, h).data, { deep, shallow, bank, beach, still } = deck.water, lava = still === "lava", ice = still === "gheata", wide = beach ? 150 : 34;
  for (let i = 0; i < w * h; i++) {
    const s = d[i], n1 = a[i * 4] / 255, n2 = b[i * 4] / 255, k = i * 4;
    if (s < -wide - 20) continue;
    if (s < 0) { const t = beach ? ss(-wide - 16, -wide * .55, s + (n2 - .5) * 50) * .92 : ss(-wide, -6, s + (n1 - .5) * 12) * .85, wet = lava ? 0 : ss(-26, -4, s); const col = beach ?? bank; for (let j = 0; j < 3; j++) o[k + j] = lava ? bank[j] * (.6 + .5 * n1) + [190, 60, 0][j] * ss(-16, -1, s) : col[j] * (.9 + .2 * n1) * (1 - .32 * wet * (ice ? 0 : 1)); o[k + 3] = t * 255; continue; }
    const t = ss(4, lava ? 130 : 95, s + (n2 - .5) * 44);
    for (let j = 0; j < 3; j++) {
      let v = shallow[j] * (1 - t) + deep[j] * t; if (lava) { const crust = ss(.42, .62, n1 * .6 + n2 * .4) * .8; v = v * (1 - crust) + 34 * crust; } else if (ice) v = v * (.94 + .1 * n2) + (n1 > .8 ? 14 : 0); else { v *= .88 + .24 * (n1 * .5 + n2 * .5); for (const [at, wd, m] of [[4, 4, .75], [19, 4, .38], [38, 4, .2]]) v += (205 - v) * Math.exp(-(((s + (n2 - .5) * 20 - at) / wd) ** 2)) * m * (beach ? 1 : .45) * ss(.25, .6, n1); }
      o[k + j] = v;
    }
    o[k + 3] = 255 * ss(0, q * 1.2, s);
  }
  g.putImageData(im, 0, 0); return c;
}
function alongPath(c, step, f) { let left = 0, at = 0; for (let i = 1; i < c.length; i++) { const [ax, ay] = c[i - 1], dx = c[i][0] - ax, dy = c[i][1] - ay, l = Math.hypot(dx, dy); if (l < .001) continue; for (; left < l; left += step) f(ax + dx * left / l, ay + dy * left / l, dx / l, dy / l, at + left); left -= l; at += l; } }
const inside = (plan, x, y, m = 120) => x > -m && y > -m && x < plan.w + m && y < plan.h + m;
function paintRoads(g, k, plan, deck, shore) {
  const cs = stretches(plan).reverse(), s = deck.scale, step = 4, half = deck.band / 2, long = deck.wide.width;   // the main road last, over the ends of the others
  const lay = (img, x, y, dx, dy, d) => { if (!inside(plan, x, y) || shore.at(x, y) > -14) return; g.setTransform(dx * k, dy * k, -dy * k, dx * k, x * k, y * k); const u = d * s % long, w = Math.min((step + 1.5) * s, long - u); g.drawImage(img, u, 0, w, img.height, -.7, -half, w / s, deck.band); };
  for (const img of [deck.wide, deck.core]) for (const c of cs) alongPath(c, step, (...p) => lay(img, ...p));
  if (shore.d) for (const c of cs) {   // bridges: planks, then the railings with their shadow
    const wet = (x, y) => inside(plan, x, y) && shore.at(x, y) > -26, R = ROAD, rnd = dice(5);
    alongPath(c, 9.5, (x, y, dx, dy) => { const v = .75 + rnd() * .5; if (!wet(x, y)) return; g.setTransform(dx * k, dy * k, -dy * k, dx * k, x * k, y * k); g.fillStyle = "#0006"; g.fillRect(3, -R + 9, 10, R * 2 + 6); g.fillStyle = "#1d150c"; g.fillRect(-.6, -R, 10.8, R * 2); g.fillStyle = rgb([148 * v, 118 * v, 86 * v]); g.fillRect(0, -R, 8.6, R * 2); g.fillStyle = "#0002"; g.fillRect(0, -30, 8.6, 13); g.fillRect(0, 17, 8.6, 13); });
    alongPath(c, 4, (x, y, dx, dy) => { if (!wet(x, y)) return; g.setTransform(dx * k, dy * k, -dy * k, dx * k, x * k, y * k); for (const e of [-1, 1]) { g.fillStyle = "#0005"; g.fillRect(4, e * R + 3, 5, 4); g.fillStyle = "#9a7a55"; g.fillRect(0, e * R - 2, 4.8, 4); g.fillStyle = "#c9a578"; g.fillRect(0, e * R - 2, 4.8, 1.3); } });
    alongPath(c, 26, (x, y, dx, dy) => { if (!wet(x, y)) return; g.setTransform(dx * k, dy * k, -dy * k, dx * k, x * k, y * k); for (const e of [-1, 1]) { g.fillStyle = "#4a3520"; g.fillRect(-3, e * R - 4, 6, 8); g.fillStyle = "#b48d62"; g.fillRect(-2.4, e * R - 3.4, 3.6, 5); } });
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
}
/** Two concrete blocks and a painted line where the base begins. */
function paintGate(g, k, plan) {
  if (plan.main.length < 2) return; const c = curve(plan.main); let i = c.length - 1; while (i > 1 && (c[i][0] < 70 || c[i][1] < 70 || c[i][0] > plan.w - 70 || c[i][1] > plan.h - 70)) i--; const [x, y] = c[i], a = Math.atan2(y - c[i - 1][1], x - c[i - 1][0]);
  g.setTransform(Math.cos(a) * k, Math.sin(a) * k, -Math.sin(a) * k, Math.cos(a) * k, x * k, y * k); for (let j = 0; j < 12; j++) { g.fillStyle = j % 2 ? "#17160fcc" : "#e0a526cc"; g.fillRect(-4, -ROAD + 4 + j * (ROAD * 2 - 8) / 12, 8, (ROAD * 2 - 8) / 12); }
  g.setTransform(k, 0, 0, k, x * k, y * k); for (const e of [-1, 1]) { const px = -Math.sin(a) * e * (ROAD + 20), py = Math.cos(a) * e * (ROAD + 20); g.fillStyle = "#0006"; g.beginPath(); g.moveTo(px - 17, py + 15); g.lineTo(px + 17, py - 15); g.lineTo(px + 55, py + 14); g.lineTo(px + 55, py + 44); g.lineTo(px + 22, py + 44); g.fill(); g.fillStyle = "#7d7b72"; g.fillRect(px - 18, py - 16, 36, 32); g.fillStyle = "#a5a297"; g.fillRect(px - 18, py - 16, 34, 30); g.fillStyle = "#565650"; g.fillRect(px - 11, py - 9, 21, 17); g.fillStyle = "#d9a42a"; g.fillRect(px - 8, py - 6, 5, 11); g.fillRect(px + 2, py - 6, 5, 11); }
  g.setTransform(1, 0, 0, 1, 0, 0);
}
/** Lamp posts along the roads: [foot, head] by turns left and right, away from houses and water. */
function postsOf(plan, all, deck, shore) {
  const out = []; let side = 1, seen = [];
  for (const c of stretches(plan)) alongPath(c, 330, (x, y, dx, dy, d) => { side = -side; if (d < 100) return; const at = v => [x - dy * v * side, y + dx * v * side], foot = at(ROAD + 20); if (!inside(plan, ...foot, -20) || shore.at(...foot) > -30 || seen.some(q => Math.hypot(q[0] - x, q[1] - y) < 230) || all.some(p => { const o = deck.pieces.get(p.p); return Math.hypot(p.x - foot[0], p.y - foot[1]) < radius(o) * .8; })) return; seen.push([x, y]); out.push([foot, at(ROAD - 14)]); }); return out;
}
/** Everything in one go. `k` is picture pixels per map unit; `whole` false stops at the ground picture, for the editor. */
export function paint(plan, deck, k, whole = true, shore = shoreOf(plan, whole ? 2 : 8)) {
  const W = plan.w * k, H = plan.h * k, map = canvas(W, H), g = map.getContext("2d"), s = k / deck.scale; g.imageSmoothingQuality = "high";
  const tile = g.createPattern(deck.sol, "repeat"); tile.setTransform(new DOMMatrix([s, 0, 0, s, 0, 0])); g.fillStyle = tile; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = "soft-light"; g.globalAlpha = .55; g.drawImage(noise(256, Math.round(256 * plan.h / plan.w), 9, dice(plan.h + 3)), 0, 0, W, H); g.globalAlpha = 1; g.globalCompositeOperation = "source-over";   // so the tile isn't seen to repeat
  if (shore.d) g.drawImage(paintWater(plan, deck, shore), 0, 0, W, H);
  paintRoads(g, k, plan, deck, shore); paintGate(g, k, plan);
  const all = standing(plan, deck, roadGauge(plan), shore).sort((a, b) => a.y - b.y), put = (c, z, sheet, p) => { const o = deck.pieces.get(p.p), [x, y, w, h] = o.at; c.drawImage(sheet, x, y, w, h, p.x * z - o.o[0] * z / deck.scale, p.y * z - o.o[1] * z / deck.scale, w * z / deck.scale, h * z / deck.scale); };
  for (const p of all) put(g, k, deck.sheet, p); if (!whole) return { map };
  const canopy = canvas(W, H), t = canopy.getContext("2d"), posts = postsOf(plan, all, deck, shore); t.imageSmoothingQuality = "high"; for (const p of all) if (deck.pieces.get(p.p).top) put(t, k, deck.tops, p);
  for (const [[x, y], [a, b]] of posts) {
    const line = (x0, y0, x1, y1, w, col) => { t.strokeStyle = col; t.lineWidth = w * k; t.beginPath(); t.moveTo(x0 * k, y0 * k); t.lineTo(x1 * k, y1 * k); t.stroke(); }, dot = (x0, y0, r, col) => { t.fillStyle = col; t.beginPath(); t.arc(x0 * k, y0 * k, r * k, 0, 7); t.fill(); };
    line(x, y, x + 92, y + 72, 3, "#0005"); line(x + 92, y + 72, a + 92, b + 72, 2.4, "#0005"); dot(x, y, 5.2, "#4a4a46"); dot(x, y, 3.2, "#80827e"); line(x, y, a, b, 2.8, "#585c5a"); dot(a, b, 4.4, "#70746f"); dot(a, b, 2.6, "#bbbcb2");
  }
  const z = .25, small = () => canvas(plan.w * z, plan.h * z), shadow = small(), sh = shadow.getContext("2d"); for (const p of all) put(sh, z, deck.sheet, p); sh.globalCompositeOperation = "source-in"; sh.fillStyle = "#000"; sh.fillRect(0, 0, shadow.width, shadow.height); sh.globalCompositeOperation = "destination-over"; sh.fillStyle = "#fff"; sh.fillRect(0, 0, shadow.width, shadow.height);
  const flows = !deck.water.still, water = small(), night = small(), wg = water.getContext("2d"), ng = night.getContext("2d"); wg.fillStyle = ng.fillStyle = "#000"; wg.fillRect(0, 0, water.width, water.height); ng.fillRect(0, 0, night.width, night.height);
  if (shore.d && (flows || deck.water.still === "lava")) {
    const c = canvas(shore.w, shore.h), f = c.getContext("2d"), im = f.createImageData(c.width, c.height); for (let i = 0; i < shore.d.length; i++) { im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = 255; im.data[i * 4 + 3] = 255 * ss(-3, 3, shore.d[i]); } f.putImageData(im, 0, 0);
    if (flows) { wg.drawImage(c, 0, 0, water.width, water.height); }
    else { f.globalCompositeOperation = "source-in"; f.fillStyle = "#a04410"; f.fillRect(0, 0, c.width, c.height); ng.drawImage(c, 0, 0, night.width, night.height); }
    const over = flows ? wg : ng; over.strokeStyle = "#000"; over.lineWidth = ROAD * 2 * z; for (const r of stretches(plan)) { over.beginPath(); r.forEach((p, i) => i ? over.lineTo(p[0] * z, p[1] * z) : over.moveTo(p[0] * z, p[1] * z)); over.stroke(); }   // the bridges stay dry
  }
  ng.globalCompositeOperation = "lighter"; const glow = (x, y, r, col, a) => { const f = ng.createRadialGradient(x * z, y * z, 0, x * z, y * z, r * z); f.addColorStop(0, rgb(col, a)); f.addColorStop(.45, rgb(col, a * .55)); f.addColorStop(1, rgb(col, 0)); ng.fillStyle = f; ng.fillRect((x - r) * z, (y - r) * z, 2 * r * z, 2 * r * z); };
  for (const [, [a, b]] of posts) glow(a, b, 165, [255, 222, 169], .62);
  const rnd = dice(19); for (const p of all) { const o = deck.pieces.get(p.p); if (o.r || o.w < 120) continue; for (let i = 0; i < 3; i++) { const u = (rnd() - .5) * o.w * .8, v = (rnd() < .5 ? -.38 : .38) * o.h; glow(p.x + u * Math.cos(o.rot) - v * Math.sin(o.rot), p.y + u * Math.sin(o.rot) + v * Math.cos(o.rot), 36, [255, 200, 130], .8); } }
  const thumb = canvas(640, 360), tg = thumb.getContext("2d"); tg.imageSmoothingQuality = "high"; tg.drawImage(map, 0, 0, 640, 360);
  return { map, canopy, shadow, water, night, thumb: thumb.toDataURL("image/jpeg", .8) };
}
