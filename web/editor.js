// The map editor: roads, water, scenery and waves, drawn over the same picture the match will have.
import { airOf, curve, deckOf, fits, joinAt, lengthOf, paint, pieceKey, roadGauge, scatter, shoreOf, waysOf } from "./pictor.js";
import { STEPS, makeStorms, makeWaves } from "./valuri.js"; import { SIZES, STORMS, THEMES, lacks, tidy } from "./harti.js"; import { num } from "./numere.js";
const TOOLS = [
  ["muta", "Mută", "Trage un punct, o clădire sau un copac. Atinge-l ca să-l alegi: R îl rotește, Delete îl șterge. Tras pe loc gol, muți harta.", "M12 2l4 4h-3v5h5V8l4 4-4 4v-3h-5v5h3l-4 4-4-4h3v-5H6v3l-4-4 4-4v3h5V6H8z"],
  ["drum", "Drum", "", "M8 2h8l5 20H3zM11 4v3h2V4zM10.800 9.500v4h2.400v-4zM10.500 16v4h3v-4z"],
  ["aer", "Aer", "", "M12 2l1.8 6.500L22 13v2l-8.200-2-.6 5 2.800 2v1.500L12 20.500 8 21.500V20l2.800-2-.6-5L2 15v-2l8.200-4.500z"],
  ["apa", "Apă", "Trage ca să sapi un lac sau un râu. Unde drumul trece peste apă apare singur un pod.", "M12 2c4 5 7 8.500 7 12.500a7 7 0 0 1-14 0C5 10.500 8 7 12 2z"],
  ["nave", "Nave", "", "M11 3h2v3l5 2v4l3 1-3 7c-2 1-4 1-6 0-2 1-4 1-6 0l-3-7 3-1V8l5-2z"],
  ["decor", "Decor", "Alege o piesă din listă, apoi atinge harta. R o rotește.", "M12 2l6 8h-3l4 6h-5v6h-4v-6H5l4-6H6z"],
  ["sterge", "Șterge", "Trage peste ce vrei să dispară: decor, apă, puncte de drum.", "M9 2h6l1 2h5v3H3V4h5zM5 9h14l-1 13H6z"],
];
const KINDS = { farm: "Fermă", barn: "Hambar", hay: "Baloți", tractor: "Tractor", tree: "Copac", rock: "Stâncă", adobe: "Casă de lut", tent: "Cort", radar: "Stație radar", palm: "Palmier", cactus: "Cactus", cabin: "Cabană", logs: "Bușteni", pine: "Brad", villa: "Vilă", kiosk: "Chioșc", umbrella: "Umbrelă", temple: "Templu", block: "Bloc", tank: "Rezervor", hall: "Hală", wreck: "Epavă", cont: "Container" };
const INK = { main: "#ffa829", side: "#ffa829", air: "#52c7ff", sea: "#33ffa0" }, WAYS = ["main", "side", "air", "sea"], MOST = { side: 4, air: 4, sea: 3 }, SNAP = 34;
const el = (tag, props = {}, ...kids) => { const { data, ...rest } = props, e = Object.assign(document.createElement(tag), rest); Object.assign(e.dataset, data ?? {}); e.append(...kids); return e; };
const icon = d => { const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"), p = document.createElementNS(s.namespaceURI, "path"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true"); p.setAttribute("d", d); p.setAttribute("fill-rule", "evenodd"); s.append(p); return s; };

/** `root` is a dialog; `enemies` their names; `flies` and `swims` list the kinds that do. `onsave(plan)` keeps it, `onplay(plan)` starts a match, `onclose()` goes back to the menu. */
export function createEditor(root, { enemies, flies, swims, onsave, onplay, onclose }) {
  let plan, deck, tool = "drum", past = [], ahead = [], view = { x: 0, y: 0, z: .4 }, base = null, shore = null, wetKey = "", busy = false, again = false, line = null, chosen = null, piece = null, brush = 80, mouse = null, act = null, dirty = 0, much = .6, opened = false;
  const pics = new Map(), fingers = new Map(), touch = matchMedia("(pointer: coarse)").matches;
  // ---- the page ----
  const canvas = el("canvas", { tabIndex: 0 }), g = canvas.getContext("2d"), hint = el("p", { className: "ed-hint" }), note = el("p", { className: "ed-note" }); canvas.setAttribute("aria-label", "Harta pe care o desenezi"); note.setAttribute("role", "status");
  const name = el("input", { type: "text", maxLength: 40, className: "ed-name" }); name.setAttribute("aria-label", "Numele hărții");
  const undo = el("button", { textContent: "Înapoi", title: "Ctrl+Z" }), redo = el("button", { textContent: "Refă", title: "Ctrl+Y" }), wavesGo = el("button", { textContent: "Valuri" }), setup = el("button", { textContent: "Hartă" }), play = el("button", { textContent: "Joacă", className: "ed-play" }), leave = el("button", { textContent: "Închide" });
  const bar = el("div", { className: "ed-top" }, name, undo, redo, setup, wavesGo, play, leave), tools = el("div", { className: "ed-tools" }), side = el("div", { className: "ed-side" }), extra = el("div", { className: "ed-extra" }), done = el("button", { textContent: "Gata", className: "ed-done" }), drop = el("button", { textContent: "Renunță", className: "ed-drop" });
  tools.setAttribute("role", "toolbar"); tools.setAttribute("aria-label", "Unelte"); const buttons = TOOLS.map(([id, label, , d], i) => { const b = el("button", { title: `Tasta ${i + 1}` }, icon(d), el("span", { textContent: label })); b.onclick = () => use(id); tools.append(b); return b; });
  root.replaceChildren(canvas, bar, tools, side, el("div", { className: "ed-foot" }, note, hint, extra)); extra.append(done, drop);
  // ---- changes ----
  const snap = () => JSON.stringify(plan, (k, v) => k === "thumb" ? undefined : v);
  const marks = () => { undo.disabled = !past.length; redo.disabled = !ahead.length; const m = lacks(plan); play.classList.toggle("ready", !m); play.title = m; };
  /** Runs a change that can be undone. */
  function change(f) { const before = snap(); f(); if (snap() === before) return; past.push(before); if (past.length > 80) past.shift(); ahead = []; changed(); }
  function changed() { dirty++; if (!plan.own) deal(); marks(); refresh(); save(); }
  let timer = 0; const save = () => { clearTimeout(timer); timer = setTimeout(flush, 500); };
  function flush() { clearTimeout(timer); timer = 0; if (!plan) return; if (base) { const c = el("canvas", { width: 480, height: 270 }), f = c.getContext("2d"); f.imageSmoothingQuality = "high"; f.drawImage(base, 0, 0, 480, 270); plan.thumb = c.toDataURL("image/jpeg", .75); } tell(onsave(plan) ? "" : "Browserul nu mai are loc. Descarcă harta ca fișier, ca să nu o pierzi."); }
  const back = (from, to) => { if (!from.length) return; to.push(snap()); const t = plan.thumb; plan = tidy(JSON.parse(from.pop())); plan.thumb = t; line = null; chosen = null; dirty++; name.value = plan.name; fresh().then(() => { marks(); show(); save(); }); };
  undo.onclick = () => line ? stop() : back(past, ahead); redo.onclick = () => back(ahead, past);
  name.onchange = () => change(() => { plan.name = name.value.trim() || "Harta mea"; name.value = plan.name; });
  /** Waves and money follow the difficulty until the player edits the waves. */
  function deal() { plan.waves = makeWaves({ n: plan.count, hard: plan.hard, open: plan.open, air: plan.air.length > 0, sea: plan.sea.length > 0, seed: plan.seed }); plan.storms = makeStorms(plan.theme, plan.count, plan.seed); }
  const tell = m => { note.textContent = m; note.hidden = !m; };
  // ---- the picture under the drawing, painted again after each change ----
  async function fresh() { try { deck = await deckOf(plan.theme); } catch { return tell("Peisajul nu s-a încărcat. Verifică dacă serverul mai rulează."); } piece = [...deck.pieces.values()].find(c => pieceKey(c) === (piece && pieceKey(piece))) ?? [...deck.pieces.values()].find(c => c.k !== "bunker"); wetKey = ""; refresh(); }
  function refresh() {
    if (busy) { again = true; return; } busy = true;
    requestAnimationFrame(() => { try { if (deck && plan) { const key = JSON.stringify([plan.w, plan.lakes, plan.sea]); if (key !== wetKey) { shore = shoreOf(plan, 8); wetKey = key; } base = paint(plan, deck, plan.w > 2560 ? .5 : .6, false, shore).map; draw(); } } finally { busy = false; if (again) { again = false; refresh(); } } });
  }
  // ---- drawing over it ----
  const toMap = (x, y) => [(x - canvas.clientWidth / 2) / view.z + view.x, (y - canvas.clientHeight / 2) / view.z + view.y];
  function fitView() { view = { x: plan.w / 2, y: plan.h / 2, z: Math.min(canvas.clientWidth / (plan.w + 260), canvas.clientHeight / (plan.h + 420)) }; if (canvas.clientWidth < 700) view.z = canvas.clientWidth / (plan.w * .75); }
  const hold = () => { view.x = Math.min(Math.max(view.x, 0), plan.w); view.y = Math.min(Math.max(view.y, 0), plan.h); };   // the middle of the window stays on the map
  const zoom = (k, x, y) => { const [mx, my] = toMap(x, y); view.z = Math.min(Math.max(view.z * k, .1), 2); view.x = mx - (x - canvas.clientWidth / 2) / view.z; view.y = my - (y - canvas.clientHeight / 2) / view.z; hold(); draw(); };
  const lists = () => [["main", plan.main, 0], ...plan.side.map((r, i) => ["side", r.pts, i]), ...plan.air.map((r, i) => ["air", r.pts, i]), ...plan.sea.map((r, i) => ["sea", r.pts, i])];
  const fullWay = (what, pts, i) => what === "side" ? [...pts, ...plan.main.slice(joinAt(plan, plan.side[i]))] : what === "air" ? airOf(plan, plan.air[i]) : pts;
  function draw() {
    if (!plan || !root.open) return; const r = Math.min(devicePixelRatio, 2), w = canvas.clientWidth, h = canvas.clientHeight; if (canvas.width !== Math.round(w * r) || canvas.height !== Math.round(h * r)) { canvas.width = Math.round(w * r); canvas.height = Math.round(h * r); }
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = "#14160d"; g.fillRect(0, 0, canvas.width, canvas.height); g.setTransform(view.z * r, 0, 0, view.z * r, (w / 2 - view.x * view.z) * r, (h / 2 - view.y * view.z) * r); g.imageSmoothingQuality = "high"; if (base) g.drawImage(base, 0, 0, plan.w, plan.h);
    const u = 1 / view.z, trace = c => { g.beginPath(); c.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); }, stroke = (c, col, wide = 3, dash = []) => { g.setLineDash(dash.map(v => v * u)); trace(c); g.strokeStyle = "#000a"; g.lineWidth = (wide + 3) * u; g.stroke(); trace(c); g.strokeStyle = col; g.lineWidth = wide * u; g.stroke(); g.setLineDash([]); };
    const dot = (x, y, col, big) => { g.beginPath(); g.arc(x, y, (big ? 9 : touch ? 8 : 6.500) * u, 0, 7); g.fillStyle = col; g.fill(); g.strokeStyle = "#15170e"; g.lineWidth = 2 * u; g.stroke(); };
    const arrow = (c, col) => { if (c.length < 2) return; let i = 0; while (i < c.length - 2 && (c[i][0] < 0 || c[i][1] < 0 || c[i][0] > plan.w || c[i][1] > plan.h)) i++; const [x, y] = c[Math.min(i + 3, c.length - 2)], n = c[Math.min(i + 4, c.length - 1)], a = Math.atan2(n[1] - y, n[0] - x); g.save(); g.translate(x, y); g.rotate(a); g.scale(u, u); g.beginPath(); g.moveTo(16, 0); g.lineTo(-9, -12); g.lineTo(-4, 0); g.lineTo(-9, 12); g.closePath(); g.fillStyle = col; g.strokeStyle = "#15170e"; g.lineWidth = 2.500; g.fill(); g.stroke(); g.restore(); };
    for (const [what, pts, i] of lists()) { if (what === "main" && line?.what === "main") continue; const all = curve(fullWay(what, pts, i)), c = what === "side" ? all.slice(0, pts.length * 24 + 1) : all;   // a second road is drawn up to where it joins
      if (c.length > 1) { stroke(c, INK[what], 2.500, what === "air" ? [10, 7] : []); arrow(c, INK[what]); } if (tool !== "decor" && tool !== "apa") pts.forEach(p => dot(...p, INK[what], chosen?.pts === pts && chosen.p === p)); }
    if (plan.main.length > 1 && line?.what !== "main") { const [x, y] = plan.main.at(-1), bx = Math.min(Math.max(x, 0), plan.w), by = Math.min(Math.max(y, 0), plan.h); g.font = `700 ${15 * u}px "Saira Condensed", sans-serif`; g.textAlign = bx > plan.w - 90 ? "right" : bx < 90 ? "left" : "center"; g.lineWidth = 4 * u; g.strokeStyle = "#15170e"; g.fillStyle = "#fff"; g.strokeText("BAZA", bx, by - 16 * u); g.fillText("BAZA", bx, by - 16 * u); }
    if (line) { const pts = mouse && !touch ? [...line.pts, mouse] : line.pts, c = curve(pts); if (c.length > 1) stroke(c, INK[line.what], 3, line.what === "air" ? [10, 7] : []); line.pts.forEach(p => dot(...p, INK[line.what])); }
    if (chosen?.prop) { const o = deck?.pieces.get(chosen.prop.p); if (o) { g.beginPath(); g.arc(chosen.prop.x, chosen.prop.y, (o.r ?? Math.hypot(o.w, o.h) / 2) + 8, 0, 7); g.strokeStyle = "#fff"; g.lineWidth = 2.500 * u; g.stroke(); } }
    if (mouse && !touch && tool === "decor" && piece && deck) { const s = 1 / deck.scale, [x, y, a, b] = piece.at; g.globalAlpha = free(piece, ...mouse) ? .8 : .3; g.drawImage(deck.sheet, x, y, a, b, mouse[0] - piece.o[0] * s, mouse[1] - piece.o[1] * s, a * s, b * s); g.globalAlpha = 1; }
    if (mouse && !touch && (tool === "apa" || tool === "sterge")) { g.beginPath(); g.arc(...mouse, tool === "apa" ? brush : 40, 0, 7); g.strokeStyle = "#fff"; g.lineWidth = 2 * u; g.stroke(); }
  }
  let gaugeAt = -1, gauge = null; const free = (c, x, y) => { if (gaugeAt !== dirty) { gauge = roadGauge(plan); gaugeAt = dirty; } return x > 0 && y > 0 && x < plan.w && y < plan.h && fits(c, x, y, gauge, shore ?? shoreOf(plan, 10)); };
  // ---- the lines: roads, lanes for aircraft and for ships ----
  /** A line starts off the map, on the side closest to its first point. */
  const outside = ([x, y]) => { const d = [x, plan.w - x, y, plan.h - y], m = d.indexOf(Math.min(...d)); return m === 0 ? [-90, y] : m === 1 ? [plan.w + 90, y] : m === 2 ? [x, -90] : [x, plan.h + 90]; }, nearEdge = ([x, y]) => Math.min(x, y, plan.w - x, plan.h - y) < 110;
  const what = () => tool === "aer" ? "air" : tool === "nave" ? "sea" : plan.main.length < 2 ? "main" : "side";
  function closest(p, far = SNAP / view.z) {   // the closest spot on the main road
    const c = curve(plan.main); let best = null; c.forEach((q, i) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < far && (!best || d < best.d)) best = { d, i, q }; }); return best;
  }
  function lay(p) {
    p = p.map(Math.round); const w = what();
    if (!line) {
      if (w !== "main" && w !== "side" && plan.main.length < 2) return tell("Desenează întâi drumul principal: el hotărăște unde e baza."); if (w !== "main" && plan[w].length >= MOST[w]) return tell(`Cel mult ${MOST[w]} de felul acesta. Șterge unul ca să pui altul.`);
      line = { what: w, pts: nearEdge(p) ? [outside(p)] : [outside(p), p] }; tell("");
    } else {
      const last = line.pts.at(-1); if (Math.hypot(p[0] - last[0], p[1] - last[1]) < 14 / view.z) return end();
      if (Math.hypot(p[0] - last[0], p[1] - last[1]) < 60) return tell("Prea aproape de punctul dinainte. Lasă mai mult loc între ele."); if (line.pts.length > 38) return end();
      if (w === "side" && closest(p)) return end(p); if (w === "air") { const b = plan.main.at(-1); if (Math.hypot(b[0] - p[0], b[1] - p[1]) < 120) return end(); } line.pts.push(p); tell("");
      if (w !== "side" && w !== "air" && nearEdge(p) && line.pts.length > 2) { line.pts[line.pts.length - 1] = outside(p); return end(); }
    }
    tips(); draw();
  }
  const stop = () => { line = null; tips(); draw(); };
  function end(at) {
    if (!line) return; const l = line; if (l.pts.length < (l.what === "air" ? 1 : 2)) return tell("Mai pune cel puțin un punct.");
    line = null; const wave = 1 + (l.what === "air" ? 0 : 3) * (plan[l.what]?.length + 1) + (l.what === "air" && plan.air.length ? 5 * plan.air.length : 0);
    change(() => {
      if (l.what === "main") plan.main = l.pts;
      else if (l.what === "side") {   // where it meets the main road that one gets a point
        const hit = closest(at ?? l.pts.at(-1), 1e9), near = plan.main.findIndex(q => Math.hypot(q[0] - hit.q[0], q[1] - hit.q[1]) < 90), join = near > 0 ? plan.main[near] : hit.q.map(Math.round); if (near <= 0) plan.main.splice(Math.floor(hit.i / 24) + 1, 0, join); plan.side.push({ pts: l.pts, join: [...join], wave: Math.min(wave, plan.count) });
      } else plan[l.what].push({ pts: l.pts, wave: l.what === "sea" ? (plan.sea.length ? 6 : 1) : Math.min(wave, plan.count) });
    });
    const long = l.what === "main" ? lengthOf(curve(plan.main)) : 0; tell(long && long < 1500 ? "Drumul e scurt, deci partida va fi grea. Trage de puncte ca să-l lungești." : ""); tips(); show();
  }
  done.onclick = () => end(); drop.onclick = stop;
  // ---- picking things up ----
  function under(p) {
    const far = (touch ? 22 : 13) / view.z; let best = null; if (tool !== "decor") for (const [w, pts, i] of lists()) for (const q of pts) { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < far && (!best || d < best.d)) best = { d, pts, p: q, what: w, i }; } if (best) return best;
    for (let i = plan.props.length - 1; i >= 0; i--) { const q = plan.props[i], o = deck?.pieces.get(q.p); if (o && Math.hypot(q.x - p[0], q.y - p[1]) < Math.max((o.r ?? Math.min(o.w, o.h) / 2 + 8), 12 / view.z)) return { prop: q }; } return null;
  }
  function wipe(p) {
    const hit = under(p); if (hit) remove(hit); const n = plan.lakes.length; plan.lakes = plan.lakes.filter(l => Math.hypot(l[0] - p[0], l[1] - p[1]) > Math.max(l[2] * .8, 40)); return hit || n !== plan.lakes.length;
  }
  function remove(h) {
    if (h.prop) plan.props = plan.props.filter(q => q !== h.prop);
    else if (h.what === "main") { if (plan.main.length <= 2) { plan.main = []; plan.side = []; } else { const i = plan.main.indexOf(h.p); plan.main.splice(i, 1); for (const r of plan.side) if (r.join[0] === h.p[0] && r.join[1] === h.p[1]) r.join = [...plan.main[Math.min(Math.max(i, 1), plan.main.length - 1)]]; } }
    else { const r = plan[h.what].find(q => q.pts === h.pts); if (!r) return; r.pts.splice(r.pts.indexOf(h.p), 1); if (r.pts.length < (h.what === "sea" ? 2 : 1)) plan[h.what] = plan[h.what].filter(q => q !== r); } chosen = null;
  }
  function turn() {
    const c = chosen?.prop ? deck.pieces.get(chosen.prop.p) : tool === "decor" ? piece : null; if (!c) return; const all = [...deck.pieces.values()].filter(q => q.k === c.k), n = all[(all.indexOf(c) + 1) % all.length];
    if (chosen?.prop) change(() => { chosen.prop.p = pieceKey(n); }); else { piece = n; show(); draw(); }
  }
  // ---- pointer ----
  const at = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  canvas.onpointerdown = e => {
    canvas.focus({ preventScroll: true }); try { canvas.setPointerCapture(e.pointerId); } catch { /* already up */ } const s = at(e), p = toMap(...s); fingers.set(e.pointerId, s);
    if (fingers.size === 2) { if (act?.before) { plan = Object.assign(plan, JSON.parse(act.before)); chosen = null; changed(); } act = { kind: "pinch" }; return; } if (fingers.size > 2) return;
    if (e.button === 1 || e.button === 2) { act = { kind: "pan", s }; return; }
    if (tool === "muta") { chosen = under(p); act = chosen ? { kind: "drag", s, moved: false, before: snap() } : { kind: "pan", s }; tips(); draw(); }
    else if (tool === "apa") { act = { kind: "wet", last: p, before: snap() }; plan.lakes.push([...p.map(Math.round), brush]); refresh(); }
    else if (tool === "sterge") { act = { kind: "wipe", before: snap() }; if (wipe(p)) { dirty++; refresh(); } }
    else act = { kind: "tap", s, p };
  };
  canvas.onpointermove = e => {
    const s = at(e), p = toMap(...s), old = fingers.get(e.pointerId); mouse = p;
    if (act?.kind === "pinch" && old) { const o = [...fingers].find(([id]) => id !== e.pointerId)?.[1]; if (o) { const m = q => [(q[0] + o[0]) / 2, (q[1] + o[1]) / 2], d = q => Math.hypot(q[0] - o[0], q[1] - o[1]), a = m(old), b = m(s); view.x -= (b[0] - a[0]) / view.z; view.y -= (b[1] - a[1]) / view.z; zoom(d(s) / Math.max(d(old), 1), ...b); } fingers.set(e.pointerId, s); return; }
    if (old) fingers.set(e.pointerId, s);
    if (act?.kind === "pan") { view.x -= (s[0] - act.s[0]) / view.z; view.y -= (s[1] - act.s[1]) / view.z; act.s = s; hold(); }
    else if (act?.kind === "tap" && Math.hypot(s[0] - act.s[0], s[1] - act.s[1]) > 12) act = { kind: "pan", s };
    else if (act?.kind === "drag") {
      if (!act.moved && Math.hypot(s[0] - act.s[0], s[1] - act.s[1]) < 5) return; act.moved = true; const q = p.map(Math.round);
      if (chosen.prop) [chosen.prop.x, chosen.prop.y] = q; else { const c = chosen.p, edge = chosen.pts[0] === c || (chosen.pts.at(-1) === c && (chosen.what === "main" || chosen.what === "sea")), to = edge && nearEdge(q) ? outside(q) : q; for (const r of plan.side) if (chosen.what === "main" && r.join[0] === c[0] && r.join[1] === c[1]) r.join = [...to]; [c[0], c[1]] = to; } dirty++; refresh();
    }
    else if (act?.kind === "wet") { if (Math.hypot(p[0] - act.last[0], p[1] - act.last[1]) > brush * .45 && plan.lakes.length < 1500) { plan.lakes.push([...p.map(Math.round), brush]); act.last = p; dirty++; refresh(); } }
    else if (act?.kind === "wipe") { if (wipe(p)) { dirty++; refresh(); } }
    draw();
  };
  const up = e => {
    const had = fingers.delete(e.pointerId), a = act; if (!had) return; if (a?.kind === "pinch") { if (!fingers.size) act = null; return; } act = null;
    if (a?.before && a.before !== snap()) { past.push(a.before); ahead = []; changed(); }
    if (a?.kind === "tap" && e.type === "pointerup") {
      if (tool === "decor") { if (!piece) return; const p = a.p.map(Math.round); if (!free(piece, ...p)) return tell("Aici nu are loc: prea aproape de drum sau de apă."); if (plan.props.length >= 900) return tell("Harta e plină de decor."); tell(""); change(() => plan.props.push({ p: pieceKey(piece), x: p[0], y: p[1] })); }
      else lay(a.p);
    }
    if (e.pointerType === "touch") mouse = null; draw();
  };
  canvas.onpointerup = canvas.onpointercancel = up; canvas.onpointerleave = () => { mouse = null; draw(); }; canvas.oncontextmenu = e => e.preventDefault(); canvas.ondblclick = () => { if (line) end(); };
  canvas.addEventListener("wheel", e => { e.preventDefault(); zoom(Math.exp(-e.deltaY * .0014), ...at(e)); }, { passive: false }); new ResizeObserver(() => draw()).observe(canvas);
  document.addEventListener("keydown", e => {
    if (!root.open) return;
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return; const k = e.key.toLowerCase(), c = e.ctrlKey || e.metaKey;
    if (c && k === "z" && !e.shiftKey) { e.preventDefault(); undo.onclick(); } else if (c && (k === "y" || k === "z")) { e.preventDefault(); redo.onclick(); } else if (c || e.altKey) return;
    else if (k === "enter" && line && e.target.tagName !== "BUTTON") end(); else if (k === "r") turn(); else if ((k === "delete" || k === "backspace") && chosen) { const h = chosen; change(() => remove(h)); tips(); } else if (k >= "1" && k <= "7") use(TOOLS[k - 1][0]); else if (k === "+" || k === "=") zoom(1.2, canvas.clientWidth / 2, canvas.clientHeight / 2); else if (k === "-") zoom(1 / 1.2, canvas.clientWidth / 2, canvas.clientHeight / 2);
  });
  root.oncancel = e => { e.preventDefault(); if (line) stop(); else if (chosen) { chosen = null; tips(); draw(); } else if (panel !== "" && panel !== "decor") { panel = ""; show(); } };
  // ---- the panel at the side ----
  let panel = "";
  function use(t) { tool = t; line = null; chosen = null; tell(""); panel = t === "decor" || t === "apa" ? t : ""; tips(); show(); draw(); }
  function tips() {
    buttons.forEach((b, i) => b.setAttribute("aria-pressed", TOOLS[i][0] === tool)); const w = what(), go = touch ? "Atinge" : "Clic";
    hint.textContent = line ? { main: `${go} ca să adaugi puncte. Baza e la ultimul punct, la margine sau în mijlocul hărții. Apoi apasă Gata.`, side: `${go} pe drumul principal ca să-l unești cu el.`, air: `Aeronavele zboară singure până la bază. Apasă Gata când ai pus destule puncte.`, sea: `${go} ca să adaugi puncte. Canalul se sapă singur. Apasă Gata la capăt.` }[line.what]
      : tool === "drum" ? (w === "main" ? `${go} la marginea hărții, de unde vin inamicii, apoi continuă punct cu punct până la bază.` : `Încă un drum: ${go.toLowerCase()} la margine, apoi până la drumul principal.`) : tool === "aer" ? `${go} la marginea de unde vin aeronavele.` : tool === "nave" ? `${go} la marginea de unde vin navele. Capătul canalului e locul unde atacă baza.` : chosen?.prop ? "Piesa e aleasă. R o rotește, Delete o șterge." : chosen ? "Punctul e ales. Delete îl șterge." : TOOLS.find(q => q[0] === tool)[2]; if (touch) hint.textContent = hint.textContent.replace(": R îl rotește, Delete îl șterge", "").replace(/ (R o rotește|Delete îl șterge)[^.]*\./, " Butoanele de mai jos o rotesc sau o șterg.").replace("Punctul e ales. Butoanele de mai jos o rotesc sau o șterg.", "Punctul e ales.").replace("Trage ca să", "Trage cu degetul ca să");
    const spin = tool === "decor" || chosen?.prop; extra.replaceChildren(...(line ? [done, drop] : []), ...(spin ? [el("button", { textContent: "Rotește", onclick: turn })] : []), ...(chosen ? [el("button", { textContent: "Șterge", onclick: () => { const h = chosen; change(() => remove(h)); tips(); } })] : []));
  }
  const pickOne = (legend, name_, options, now, f) => { const s = el("fieldset", { className: "pick" }, el("legend", { textContent: legend })); for (const [v, label] of options) { const r = el("input", { type: "radio", name: name_, checked: v === now }); r.onchange = () => f(v); s.append(el("label", {}, r, label)); } return s; };
  const slide = (label, min, max, step, value, f, words = String) => { const o = el("output", { textContent: words(value) }), i = el("input", { type: "range", min, max, step }); i.value = value; i.oninput = () => { o.textContent = words(+i.value); }; i.onchange = () => f(+i.value); return el("label", { className: "ed-slide" }, el("span", { textContent: label }), i, o); };
  function show() {
    side.hidden = !panel; setup.setAttribute("aria-pressed", panel === "harta"); wavesGo.setAttribute("aria-pressed", panel === "valuri"); side.classList.toggle("wide", panel === "valuri"); const top = side.scrollTop; side.replaceChildren(...({ harta: mapPanel, valuri: wavePanel, decor: decorPanel, apa: waterPanel }[panel]?.() ?? [])); side.scrollTop = top;
  }
  const waterPanel = () => [slide("Pensula", 40, 200, 10, brush, v => { brush = v; }, v => `${v * 2} px`)];
  function mapPanel() {
    const size = Object.entries(SIZES).find(([, s]) => s[1] === plan.w)?.[0], ways = plan.main.length > 1 ? waysOf(plan).map(w => lengthOf(curve(w))) : [];
    return [
      pickOne("Felul hărții", "ed-open", [[false, "Cu drumuri"], [true, "Câmp deschis"]], plan.open, v => { change(() => { plan.open = v; }); show(); }),
      pickOne("Peisaj", "ed-theme", Object.entries(THEMES), plan.theme, v => { change(() => { plan.theme = v; plan.props = []; }); fresh().then(() => { change(() => { plan.props = scatter(plan, deck, much); }); show(); }); }),
      pickOne("Mărime", "ed-size", Object.entries(SIZES).map(([k, s]) => [k, s[0]]), size, v => { change(() => { const [, w, h] = SIZES[v], a = w / plan.w, z = p => { const x = p[0] < 0 ? p[0] : p[0] > plan.w ? w + p[0] - plan.w : p[0] * a, y = p[1] < 0 ? p[1] : p[1] > plan.h ? h + p[1] - plan.h : p[1] * a; p[0] = Math.round(x); p[1] = Math.round(y); }; [plan.main, ...["side", "air", "sea"].flatMap(k => plan[k].map(r => r.pts)), plan.lakes, plan.side.map(r => r.join)].forEach(l => l.forEach(z)); plan.props.forEach(q => { q.x = Math.round(q.x * a); q.y = Math.round(q.y * a); }); plan.w = w; plan.h = h; }); fitView(); show(); }),
      slide("Cât decor", 0, 1, .1, much, v => { much = v; }, v => `${Math.round(v * 100)}%`),
      el("button", { textContent: "Împrăștie decorul din nou", onclick: () => change(() => { plan.props = scatter(plan, deck, much); }) }),
      ...(ways.length > 1 ? [el("p", { textContent: `Lungimea drumurilor: ${ways.map(l => num(Math.round(l / 10) * 10)).join(", ")} px. E bine să fie apropiate.` })] : []),
      ...["side", "air", "sea"].flatMap(k => plan[k].map((r, i) => slide(`${{ side: "Drumul", air: "Ruta aeriană", sea: "Ruta navală" }[k]} ${k === "side" ? i + 2 : i + 1}, din valul`, 1, plan.count, 1, Math.min(r.wave, plan.count), v => change(() => { plan[k][i].wave = v; })))),
    ];
  }
  function wavePanel() {
    const own = f => { change(() => { plan.own = true; f(); }); show(); }, used = kind => flies.includes(kind) ? plan.air.length : swims.includes(kind) ? plan.sea.length : true;
    return [
      slide("Valuri", 5, 30, 1, plan.count, v => { change(() => { plan.count = v; plan.own = false; }); show(); }), slide("Dificultate", 0, STEPS.length - 1, 1, plan.hard, v => { change(() => { plan.hard = v; plan.own = false; }); show(); }, v => STEPS[v][0]),
      el("p", { textContent: plan.own ? "Ai schimbat valurile. Dacă miști un cursor sau apeși butonul, se fac din nou." : "Valurile se fac singure după cursoare. Le poți schimba mai jos, unul câte unul." }), el("button", { textContent: "Alte valuri", onclick: () => { change(() => { plan.seed = Math.floor(Math.random() * 1e6); plan.own = false; deal(); }); show(); } }),
      el("ol", { className: "ed-waves" }, ...plan.waves.map((w, i) => {
        const add = el("select", { className: "more", title: "Adaugă un inamic" }, new Option("+", ""), ...enemies.map((n, k) => [n, k]).filter(([, k]) => used(k)).map(([n, k]) => new Option(n, k))); add.setAttribute("aria-label", `Adaugă un inamic în valul ${i + 1}`); add.onchange = () => { const k = +add.value; own(() => plan.waves[i].push([k, k >= 6 && k <= 8 || k === 16 ? 1 : 5, 1.5, 3])); }; add.hidden = w.length > 5;
        const sky = el("select", { className: "sky" }, ...Object.entries(STORMS).map(([v, n]) => new Option(n, v))); sky.value = plan.storms[i + 1] ?? ""; sky.setAttribute("aria-label", `Vremea din valul ${i + 1}`); sky.onchange = () => own(() => { if (sky.value) plan.storms[i + 1] = sky.value; else delete plan.storms[i + 1]; });
        return el("li", {}, el("b", { textContent: i + 1 }), ...w.map((h, j) => { const n = el("input", { type: "number", min: 0, max: 300, value: h[1] }); n.setAttribute("aria-label", `${enemies[h[0]]}, câți în valul ${i + 1}. 0 îi scoate`); n.onchange = () => own(() => { const v = Math.round(Math.min(Math.max(+n.value || 0, 0), 300)); if (v) plan.waves[i][j][1] = v; else if (plan.waves[i].length > 1) plan.waves[i].splice(j, 1); }); return el("span", { className: used(h[0]) ? "grup" : "grup lost", title: used(h[0]) ? enemies[h[0]] : `${enemies[h[0]]}: nu au pe unde veni` }, el("img", { src: `art/enemy-${h[0]}.webp`, alt: "" }), n); }), add, sky);
      })),
    ];
  }
  function decorPanel() {
    if (!deck) return []; const kinds = new Map(); for (const c of deck.pieces.values()) if (c.k !== "bunker" && !kinds.has(c.k)) kinds.set(c.k, c);
    return [el("div", { className: "ed-pieces" }, ...[...kinds.values()].map(first => {
      const c = piece?.k === first.k ? piece : first, key = plan.theme + pieceKey(c); if (!pics.has(key)) { const i = el("canvas", { width: 96, height: 72 }), f = i.getContext("2d"), [x, y, w, h] = c.at, s = Math.min(92 / w, 68 / h); f.imageSmoothingQuality = "high"; f.drawImage(deck.sheet, x, y, w, h, 48 - w * s / 2, 36 - h * s / 2, w * s, h * s); pics.set(key, i.toDataURL()); }
      const b = el("button", {}, el("img", { src: pics.get(key), alt: "" }), el("span", { textContent: KINDS[c.k] ?? c.k })); b.setAttribute("aria-pressed", c === piece); b.onclick = () => { piece = c; show(); }; return b;
    }))];
  }
  setup.onclick = () => { panel = panel === "harta" ? "" : "harta"; show(); }; wavesGo.onclick = () => { panel = panel === "valuri" ? "" : "valuri"; show(); };
  function shut() { flush(); opened = false; root.close(); }
  leave.onclick = () => { if (line) line = null; shut(); onclose(); };
  play.onclick = () => { if (line) end(); const m = lacks(plan); if (m) return tell(m); shut(); onplay(plan); };
  return {
    async open(p) {
      plan = p; past = []; ahead = []; line = chosen = null; base = null; shore = null; wetKey = ""; dirty++; name.value = plan.name; if (!plan.waves.length) deal(); panel = ""; opened = true; if (!root.open) root.showModal(); fitView(); marks(); use(plan.main.length ? "muta" : "drum"); canvas.focus({ preventScroll: true });
      tell("Se încarcă peisajul…"); await fresh(); if (deck && opened) tell(""); show(); if (!plan.main.length && !plan.props.length && deck) { plan.props = scatter(plan, deck, much); refresh(); }
    },
  };
}
