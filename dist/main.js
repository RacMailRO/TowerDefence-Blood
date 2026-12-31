import { num } from "./numere.js"; import { WORKSHOP, createCampaign } from "./campanie.js"; import { createGuide } from "./ghid.js";
import { createRenderer } from "./render.js";
import { createCamera } from "./camera.js";
import { createSound, S } from "./sound.js"; import { marks } from "./repere.js";
import { createStats } from "./statistici.js"; import { darkness, daylight, lampsAt } from "./zi.js"; import { WEATHER, bearing, createStorm } from "./vreme.js";
import { createNotes } from "./anunturi.js"; import { blank, download, lacks, mine, newId, SKIES, store, THEMES, tidy } from "./harti.js"; import { deckOf, levelOf, paint } from "./pictor.js"; import { createEditor } from "./editor.js";
import { installed, offerInstall } from "./install.js";

const $ = id => document.getElementById(id);
// `at` is the weapon's number in game/arms.blood; the shop shows them in this order, cheapest first.
const TURRETS = [
  { at: 0, pic: "mg", name: "Mitralieră", hint: "Trage repede. Slabă contra blindajului. Lovește pe sol și pe apă, nu în aer.", ways: [["Rotativă", "Cu cât trage mai mult, cu atât trage mai repede."], ["Calibru greu", "Gloanțe grele care trec prin blindaj, rază mare."], ["Gloanțe incendiare", "Ținta arde câteva secunde, iar focul trece de blindaj."]] },
  { at: 2, pic: "cryo", name: "Criogen", hint: "Încetinește tot ce e în rază, pe sol, pe apă și în aer. Nu produce daune.", ways: [["Îngheț total", "La fiecare al treilea puls oprește inamicii pe loc."], ["Ger casant", "Inamicii răciți primesc mai multe daune de la toate armele."], ["Câmp de gheață", "Lasă gheață pe drum, care încetinește tot ce calcă pe ea."]] },
  { at: 8, pic: "flak", name: "Antiaeriană", hint: "Schije care lovesc doar avioane, elicoptere și drone. Nu trage la sol.", ways: [["Tir rapid", "Multe proiectile mici. Curăță roiurile de drone."], ["Calibru mare", "Explozii largi și grele. Pentru elicoptere și Vulturul."], ["Proiectile ghidate", "Rachete care urmăresc aeronavele mari. Daune duble și mai mult la boși."]] },
  { at: 6, pic: "flame", name: "Aruncător de flăcări", short: "Flăcări", hint: "Rază mică. Arde grupuri întregi. Lovește pe sol și pe apă, nu în aer.", ways: [["Napalm", "Lasă drumul în flăcări câteva secunde."], ["Flacără albastră", "Topește definitiv blindajul."], ["Gaz toxic", "Trece și de blindaj, și de scut."]] },
  { at: 3, pic: "laser", name: "Laser", hint: "Rază continuă, tot mai puternică pe aceeași țintă. Două lasere apropiate se întăresc.", ways: [["Rază focalizată", "Se încălzește mult mai tare. Pentru tancuri."], ["Prismă", "Se împarte pe mai multe ținte deodată."], ["Pulsuri", "Lovituri rare și grele, de foarte departe."]] },
  { at: 1, pic: "cannon", name: "Tun", hint: "Lovește greu și în jurul țintei. Lovește pe sol și pe apă, nu în aer.", ways: [["Perforant", "Proiectilul trece prin blindaj și lovește și ce e în spate."], ["Obuz de șoc", "Explozie mare care oprește inamicii o clipă."], ["Mitralii", "Aproape de drum, lovește tot ce e într-un con larg."]] },
  { at: 5, pic: "tesla", name: "Tesla", hint: "Fulgerul sare de la un inamic la altul. Bun contra scuturilor. Două Tesla apropiate se leagă și lovesc mai tare.", ways: [["Lanț lung", "Sare la mult mai mulți inamici."], ["Supraîncărcare", "Mai puține salturi, dar fiecare oprește ținta."], ["Descărcare", "Lovește deodată tot ce e în rază."]] },
  { at: 4, pic: "rocket", name: "Rachete", hint: "Salvă care își caută singură țintele, pe sol, pe apă și în aer.", ways: [["Roi", "Multe rachete mici, fiecare cu ținta ei."], ["Rachetă grea", "Lovitură uriașă în cel mai puternic inamic."], ["Croazieră", "Rachete puține, dar bat mai departe decât orice altceva."]] },
  { at: 7, pic: "arty", name: "Artilerie", hint: "Bate foarte departe, dar nu aproape. Lovește pe sol și pe apă, nu în aer.", ways: [["Baraj", "Trei obuze pe salvă, pe o zonă largă."], ["Bombă grea", "Un singur obuz cu explozie uriașă."], ["Mine", "Lasă mine pe drum, în fața inamicilor."]] },
  { at: 9, pic: "radar", name: "Radar", hint: "Nu trage. Mărește raza turelelor din jur și dă de gol inamicii ascunși.", ways: [["Supraveghere", "Ajunge mai departe și mărește raza mult mai mult."], ["Dirijarea focului", "Turelele din jur lovesc și mai tare."], ["Contrabruiaj", "Turelele din jur trag mai repede și nu mai pot fi bruiate."]] },
  { at: 12, pic: "miner", name: "Mine", hint: "Pune mine pe drumul din raza ei, și între valuri. Lovește pe sol și pe apă, nu în aer.", ways: [["Antitanc", "Mine puține și grele, care trec prin blindaj."], ["Câmp dens", "Multe mine mici, puse repede la loc."], ["Electromagnetice", "Explozia oprește pe loc tot ce prinde."]] },
  { at: 11, pic: "generator", name: "Generator", hint: "Nu trage. Turelele din raza lui trag mai repede.", ways: [["Supraalimentare", "Rază mai mare și viteză de tragere mult mai mare pentru vecini."], ["Atelier", "Construcția și îmbunătățirile din jur merg mult mai repede."], ["Vistierie", "Aduce bani cât timp sunt inamici pe hartă."]] },
  { at: 13, pic: "hangar", name: "Hangar cu drone", short: "Hangar", hint: "Dronele lui zboară la inamicii din rază, pe sol, pe apă și în aer, și îi urmăresc.", ways: [["Roi", "Tot mai multe drone mici, fiecare cu ținta ei."], ["Bombardiere", "Drone lente care lasă bombe. Lovește pe sol și pe apă, nu în aer."], ["Interceptoare", "Drone foarte rapide. Caută întâi aeronavele și le lovesc dublu."]] },
  { at: 10, pic: "rail", name: "Tun electromagnetic", short: "Tun magnetic", hint: "Bate departe și străpunge tot ce e pe linie, pe sol, pe apă și în aer. Trage rar.", ways: [["Străpungere", "Lovitură uriașă, care ignoră blindajul, de foarte departe."], ["Condensatori", "Trage de două ori mai des."], ["Supratensiune", "Oprește pe loc tot ce atinge."]] },
];
// In the order of `enemies` in levels/balans.json.
const ENEMIES = [
  { name: "Soldați", tip: "Mulți și slabi." }, { name: "Mașini", tip: "Rapide." }, { name: "Tancuri", tip: "Blindate." },
  { name: "Elicoptere", tip: "Zboară pe traseul lor. Folosește antiaeriana, laserul, Tesla sau rachetele." },
  { name: "Vehicul de reparații", tip: "Îi repară pe cei din jur. Distruge-l primul." },
  { name: "Purtător de scut", tip: "Scutul oprește loviturile și revine. Tesla îl sparge de trei ori mai repede." },
  { name: "Mastodontul", tip: "Boss. Lasă soldați în urma lui." },
  { name: "Bastionul", tip: "Boss. Are un scut mare, care revine. Folosește Tesla." },
  { name: "Vulturul", tip: "Boss aerian. Cheamă elicoptere. Antiaeriana de calibru mare îl doare cel mai tare." },
  { name: "Drone", tip: "Mici, rapide, vin în roi pe traseul aerian. Antiaeriana cu tir rapid le curăță." },
  { name: "Vehicul de bruiaj", tip: "Oprește turelele din jur câteva secunde. Lovește-l de departe." },
  { name: "Transportor blindat", tip: "Când e distrus, ies soldați din el." },
  { name: "Tanc fantomă", tip: "Nu se vede până nu ajunge lângă o turelă. Criogenul și exploziile îl dau de gol." },
  { name: "Șalupe", tip: "Rapide, vin în grup pe apă. Ce lovește la sol le lovește și pe ele." },
  { name: "Submarin", tip: "Coboară și iese din nou la suprafață. Sub apă îl vede doar radarul, dar minele și exploziile îl lovesc." },
  { name: "Distrugător", tip: "Blindat. Tunul lui scoate din luptă, pentru câteva secunde, cea mai apropiată turelă." },
  { name: "Portavionul", tip: "Boss pe apă. Lansează drone. Pune și antiaeriene lângă mal." },
  { name: "Scutieri", tip: "Scutul de oțel oprește gloanțele mici. Tunurile, flăcările și Tesla trec de el." },
  { name: "Sanitari", tip: "Îi vindecă pe cei din jur. Merită loviți primii." },
  { name: "Lansatori de rachete", tip: "Din când în când scot din luptă, pentru o clipă, cea mai apropiată turelă." },
  { name: "Motocicliști", tip: "Rari și foarte rapizi. Încetinește-i cu criogenul." },
  { name: "Motocicletă cu ataș", tip: "Rapidă și mai rezistentă. Când e distrusă, un soldat scapă pe jos." },
  { name: "Soldați în armură", tip: "Lenți, dar plini de oțel. Lovește-i cu artilerie, mine sau tunul magnetic." },
];
const isBoss = k => k >= 6 && k <= 8 || k === 16, INSANE = 3;
const HITS = ["terestru și naval", "terestru și naval", "terestru, naval și aerian", "terestru, naval și aerian", "terestru, naval și aerian", "terestru, naval și aerian", "terestru și naval", "terestru și naval", "aerian", "nimic", "terestru, naval și aerian", "nimic", "terestru și naval", "terestru, naval și aerian"], AIRBORNE = [3, 8, 9], AFLOAT = [13, 14, 15, 16];   // what each weapon hits: see hits_air and hits_ground in game/arms.blood; which enemies fly and which swim
const KEYS = "123456789qergy", wayOf = v => v < 2 ? 0 : v < 8 ? v >> 1 : (v - 6) >> 1, TOP = 5, nextOf = (level, way) => level === 1 ? 2 * way : level === 3 ? 2 * way + 6 : level < 2 ? level + 1 : 2 * way + (level < 4 ? level - 1 : level + 3);   // the variants as numbered in game/sim.blood
const FENCE = { at: 100, name: "Baricadă", get hint() { return LEVEL?.open ? "Se pune oriunde, de-a curmezișul drumului pe care vin. Inamicii o ocolesc sau o sparg, după ce e mai scurt." : "Se pune pe drum. Inamicii o ocolesc dacă au pe unde, altfel se opresc și trag în ea. Nu oprește aeronave și nave."; } }, FENCES = ["Saci și bușteni", "Beton și sârmă ghimpată", "Plăci de oțel", "Zid fortificat"], placed = () => placing === FENCE.at ? FENCE : TURRETS[placing];
const weapon = at => TURRETS.find(t => t.at === at);
const HUD = 48, SMALL = 64, RADAR = 700 * 3, LIST = 8000 * 12, SPEEDS = [1, 2, 4], STEP = 1 / 60, SYNTH = 44100 * 7;
const text = (el, v) => { if (el.textContent !== v) el.textContent = v; };
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const touch = matchMedia("(pointer: coarse)").matches, small = matchMedia("(pointer: coarse) and (max-height: 540px), (pointer: coarse) and (max-width: 700px)");   // the same tests as in style.css

// ---- the Blood module and the data next to it ----
const load = async f => { const r = await fetch(f); if (!r.ok) throw new Error(`${f}: ${r.status}`); return r; };
const [module, DATA] = await Promise.all([load("td.wasm").then(r => r.arrayBuffer()).then(b => WebAssembly.compile(b)), load("date/joc.json").then(r => r.json())]);
const MAPS = DATA.maps, HARD = ["Ușor", "Normal", "Greu", "Insane"], painted = new Map(), pictures = id => painted.get(id) ?? Object.fromEntries(["map", "canopy", "shadow", "water", "night", "thumb"].map(n => [n, `harti/${id}/${n}${touch && (n === "map" || n === "canopy") ? "-mic" : ""}.webp`]));   // phones get smaller pictures
let BASE, tour = false;   // BASE: the level as loaded; tour: this match belongs to the campaign
let HERE = null;   // the entry of the map that is loaded
let game, handle, listPtr, hudPtr, soundPtr, radarPtr, smallPtr, savePtr = 0, LEVEL, current = -1, hard = 1, playedAt = 1;
const fresh = async () => { const e = (await WebAssembly.instantiate(module, {})).exports; e.__wasm_call_ctors?.(); return e; };
async function open() {
  game = await fresh(); savePtr = 0;
  const bytes = new TextEncoder().encode(JSON.stringify(LEVEL)), p = game.blood_alloc(bytes.length, 16) >>> 0;
  new Uint8Array(game.memory.buffer, p, bytes.length).set(bytes);
  handle = game.td_open(p, bytes.length, playedAt); game.blood_free(p, bytes.length);
  if (!handle) throw new Error("level");
  listPtr = game.blood_alloc(LIST * 4, 16) >>> 0; hudPtr = game.blood_alloc(HUD * 4, 16) >>> 0; soundPtr = game.blood_alloc(768, 16) >>> 0; radarPtr = game.blood_alloc(RADAR * 4, 16) >>> 0; smallPtr = game.blood_alloc(SMALL * 4, 16) >>> 0;
}
/** Wave `n`, from 1: how many of each kind. In the endless mode the module makes up the ones past the map's own. */
function wavePlan(n) { const sum = new Map(), c = game.td_plan(handle, n, smallPtr, SMALL), f = floats(smallPtr, c * 2); for (let i = 0; i < c; i++) sum.set(f[i * 2], (sum.get(f[i * 2]) ?? 0) + f[i * 2 + 1]); return sum; }
function entriesOf(n) { const c = game.td_entries(handle, n, smallPtr, SMALL), f = floats(smallPtr, c * 3); return Array.from({ length: c }, (_, i) => [f[i * 3], f[i * 3 + 1], f[i * 3 + 2]]); }
/** What the wind can't bend: houses, and the rock over tunnels. */
const rigid = l => [...l.rects, ...(l.tunnels || []).map(t => ({ x: (t.x + t.tx) / 2, y: (t.y + t.ty) / 2, w: Math.hypot(t.tx - t.x, t.ty - t.y) + 60, h: l.road_half * 2 + 130, rot: Math.atan2(t.ty - t.y, t.tx - t.x) }))];
/** What wave `n` sends along each of the level's routes: 0 nothing, 1 ground, 2 air, 3 a boss, 4 water. */
function waysOf(n) { const c = game.td_ways(handle, n, smallPtr, SMALL); return [...floats(smallPtr, c)]; }
const floats = (p, n) => new Float32Array(game.memory.buffer, p, n);   // memory can grow, so never keep a view

const view = $("view"), camera = createCamera(view), size = touch ? "-mic" : "", makeRenderer = () => createRenderer(view, { atlas: `art/atlas${size}.webp`, normals: `art/normals${size}.webp`, uv: DATA.atlas }, LIST);
let renderer = await makeRenderer(), lost = false;
view.addEventListener("webglcontextlost", e => { e.preventDefault(); lost = true; });   // phones take the graphics away from a page in the background
view.addEventListener("webglcontextrestored", async () => { try { renderer = await makeRenderer(); renderer.sharpness = touch ? SHARP[sharp] : 9; renderer.coarse = touch ? 1 : COARSE[sharp]; if (LEVEL) await renderer.setMap(pictures(HERE.id), [LEVEL.w, LEVEL.h], HERE.weather, rigid(LEVEL)); lost = false; } catch (err) { console.error(err); location.reload(); } });
let lab, labPtr;   // the sounds come from their own instance, so its scratch memory never touches a match
const sound = createSound((kind, take, rate) => { const n = lab.td_synth(kind, take, rate, labPtr, SYNTH); return new Float32Array(lab.memory.buffer, labPtr, n).slice(); }, (kind, rate) => { const n = lab.td_voice(kind, rate, labPtr, SYNTH); return new Float32Array(lab.memory.buffer, labPtr, n).slice(); });
lab = await fresh(); labPtr = lab.blood_alloc(SYNTH * 4, 16) >>> 0;

// ---- state the page owns ----
let paused = false, speed = 0, placing = -1, mouse = null, over = true, playing = false;
const notes = createNotes($("notes"), () => small.matches ? 1 : 3), say = (m, ms) => notes.say(m, ms);   // at the side, never over the weapons or the small map
const deny = m => { say(m); sound.play(S.denied); };

// ---- results, kept in this browser ----
const MEDALS = [["", ""], ["bronze", "Bronz"], ["silver", "Argint"], ["gold", "Aur"]], KEY = "td-rezultate", slot = (id, h) => `${id}:${h}`;
const clock = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`, count = n => num(n);
const disc = m => { const i = document.createElement("i"); i.className = `medal ${MEDALS[m][0]}`; i.setAttribute("role", "img"); i.setAttribute("aria-label", `Medalie de ${MEDALS[m][1].toLowerCase()}`); return i; };
let results = {}; try { results = JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { /* no saved results */ }
/** Merges a finished match into the map's best and says what was beaten. */
function record(id, m) {
  const o = results[id] ?? { score: 0, medal: 0, lives: 0, time: 0, wins: 0, plays: 0 }, first = !o.plays;
  if (m.redone) { results[id] = { ...o, medal: Math.max(o.medal, m.medal), plays: o.plays + 1 }; try { localStorage.setItem(KEY, JSON.stringify(results)); } catch { /* this match only */ } return {}; }   // a match with a second try opens the next map, but beats no record
  const news = { score: m.score > o.score && !first, wave: m.wave > (o.wave ?? 0) && !first, time: m.won && o.wins > 0 && m.time < o.time };
  results[id] = { score: Math.max(o.score, m.score), medal: Math.max(o.medal, m.medal), lives: Math.max(o.lives, m.won ? m.lives : 0), wave: Math.max(o.wave ?? 0, m.wave), time: m.won ? (o.wins ? Math.min(o.time, m.time) : m.time) : o.time, wins: o.wins + m.won, plays: o.plays + 1 };
  try { localStorage.setItem(KEY, JSON.stringify(results)); } catch { /* this match only */ }
  return news;
}
const campaign = createCampaign(MAPS.slice(), results);   // before the player's own maps join the list
const entryOf = p => ({ id: p.id, name: p.name, about: `${THEMES[p.theme]}, ${p.open ? "câmp deschis" : p.side.length ? `${p.side.length + 1} drumuri` : "un drum"}`, waves: p.waves.length, weather: SKIES[p.theme] ?? "", set: "mele", plan: p });
MAPS.push(...mine().map(entryOf));
const rows = (el, list) => el.replaceChildren(...list.flatMap(([a, b, hot]) => { const t = document.createElement("dt"), d = document.createElement("dd"); t.textContent = a; d.textContent = b; if (hot) d.className = "new"; return [t, d]; }));

// ---- the match under way, kept in this browser so it can go on after the page was closed ----
const SAVED = "td-partida", ROOM = 2 << 20; let savedAt = 0;
// a map whose roads were laid out again has a higher `drawn`: a match from before no longer fits it
const kept = () => { try { const k = JSON.parse(localStorage.getItem(SAVED)); return k?.data && MAPS.some(m => m.id === k.map && (m.drawn ?? 1) === (k.drawn ?? 1)) && k.hard in HARD ? k : null; } catch { return null; } };
const forget = () => { try { localStorage.removeItem(SAVED); } catch { /* nothing was kept */ } };
/** An unfinished match gives way to a new one only when that one's first wave starts. */
function keep() {
  if (!playing || over || lost) return; const s = floats(hudPtr, HUD), wave = s[2]; if (s[4] !== 1) return; savedAt = performance.now();
  try {
    savePtr ||= game.blood_alloc(ROOM, 16) >>> 0; const n = game.td_save(handle, savePtr, ROOM); if (!n) return;
    localStorage.setItem(SAVED, JSON.stringify({ map: HERE.id, drawn: HERE.drawn, hard: playedAt, tour, free, redone, id: marks.id, wave, data: new TextDecoder().decode(new Uint8Array(game.memory.buffer, savePtr, n)) }));
  } catch (err) { console.warn("Partida nu s-a putut salva", err); }
}
function restore(k) { const b = new TextEncoder().encode(k.data), p = game.blood_alloc(b.length, 16) >>> 0; new Uint8Array(game.memory.buffer, p, b.length).set(b); const ok = game.td_restore(handle, p, b.length); game.blood_free(p, b.length); return !!ok; }
addEventListener("pagehide", keep);
/** Keeps how things stood before the wave that has just set off. */
let marked = 0, redone = false;   // redone: this match went back to an earlier wave
function mark(wave) {
  if (wave === marked) return; marked = wave; if (!playing || !wave) return;
  savePtr ||= game.blood_alloc(ROOM, 16) >>> 0; const n = game.td_mark(handle, savePtr, ROOM); if (n) marks.put(wave, new TextDecoder().decode(new Uint8Array(game.memory.buffer, savePtr, n)));
}
/** After a defeat: the waves the match can go on from, the last one first. */
function offerRedo(lost) {
  const all = [...marks.at].sort((a, b) => b[0] - a[0]); $("redo").hidden = !lost || !all.length; if ($("redo").hidden) return;
  $("redo-wave").replaceChildren(...all.map(([n, data]) => { const k = JSON.parse(data); return new Option(`valul ${n}: ${k.lives} ${k.lives === 1 ? "viață" : "vieți"}, ${count(k.money)} bani`, n); }));
}
$("redo-go").onclick = () => { const n = +$("redo-wave").value, data = marks.at.get(n); $("end").close(); marks.cut(n); choose(current, playedAt, tour, { data, free, redone: true, id: marks.id, from: n }); };

// ---- maps ----
const SETS = { drum: ["Drumuri", "Inamicii țin drumul, iar tu construiești lângă el."], deschis: ["Câmp deschis", "Nu e drum: inamicii ocolesc sau sparg ce pui, iar armele se repară pe bani."] };
const cardOf = l => {
  const b = document.createElement("button"), img = new Image(), n = document.createElement("b"), d = document.createElement("span");
  img.src = l.plan ? l.plan.thumb || "art/icon-512.png" : pictures(l.id).thumb; img.alt = ""; n.textContent = l.name; d.className = "about";
  const r = document.createElement("span"); b.append(img, n, d, r); b.onclick = () => choose(MAPS.indexOf(l)); return b;
};
let cards = MAPS.filter(l => !l.plan).map(cardOf); const BUILT = cards.length;
for (const [set, [name, about]] of Object.entries(SETS)) { const h = document.createElement("h2"), p = document.createElement("span"); p.textContent = about; h.append(name, p); $("list").append(h, ...cards.filter((_, i) => MAPS[i].set === set)); }
// ---- the player's own maps, made in the editor ----
const own = document.createElement("div"); own.id = "own"; $("list").append(own);
const keepOwn = () => store(MAPS.slice(BUILT).map(m => m.plan));
function showOwn() {
  const h = document.createElement("h2"), p = document.createElement("span"), make = document.createElement("button"), load_ = document.createElement("button"), top = document.createElement("div"); p.textContent = "Desenezi drumurile, apa și decorul, alegi valurile, apoi le joci. Se păstrează în acest browser."; h.append("Hărțile tale", p);
  make.textContent = "Creează o hartă"; make.className = "make"; make.onclick = () => edit(blank()); load_.textContent = "Adaugă din fișier"; load_.className = "quiet"; load_.onclick = () => $("own-file").click(); top.className = "own-top"; top.append(make, load_);
  cards = [...cards.slice(0, BUILT), ...MAPS.slice(BUILT).map(cardOf)];
  own.replaceChildren(h, top, ...cards.slice(BUILT).map((card, i) => {
    const m = MAPS[BUILT + i], box = document.createElement("div"), row = document.createElement("div"), act = (label, f) => { const b = document.createElement("button"); b.textContent = label; b.setAttribute("aria-label", `${label}: ${m.name}`); b.onclick = () => f(b); row.append(b); }; row.className = "own-do"; box.className = "own";
    act("Editează", () => edit(m.plan)); act("Copiază", () => { MAPS.splice(MAPS.indexOf(m) + 1, 0, entryOf({ ...structuredClone(m.plan), id: newId(), name: `${m.name} 2`.slice(0, 40) })); follow(); if (!keepOwn()) alertRoom(); showOwn(); showResults(); }); act("Descarcă", () => download(m.plan));
    act("Șterge", b => { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = "Sigur?"; setTimeout(() => { delete b.dataset.sure; b.textContent = "Șterge"; }, 3000); return; } MAPS.splice(MAPS.indexOf(m), 1); painted.delete(m.id); follow(); if (LEVEL && playedId === m.id) { over = true; playing = false; current = -1; $("back").hidden = true; } keepOwn(); showOwn(); showResults(); }); box.append(card, row); return box;
  }));
}
let playedId = ""; const follow = () => { if (playedId) current = MAPS.findIndex(m => m.id === playedId); }, alertRoom = () => say("Browserul nu mai are loc pentru hărți. Descarcă-le ca fișiere și șterge din ele.");
$("own-file").onchange = async e => { const f = e.target.files[0]; e.target.value = ""; if (!f) return; let p = null; try { if (f.size < 3e6) p = tidy(JSON.parse(await f.text())); } catch { /* not JSON */ } if (!p) return say("Fișierul nu este o hartă făcută aici."); if (MAPS.some(m => m.id === p.id)) p.id = newId(); MAPS.push(entryOf(p)); if (!keepOwn()) alertRoom(); showOwn(); showResults(); };
let editor = null;
function edit(plan) {
  editor ??= createEditor($("editor"), { enemies: ENEMIES.map(e => e.name), flies: [...AIRBORNE], swims: AFLOAT,
    onsave(p) { let i = MAPS.findIndex(m => m.id === p.id); if (i < 0) { if (!p.main.length && !p.lakes.length) return true; MAPS.push(entryOf(p)); return keepOwn(); }
      const bare = m => JSON.stringify({ ...m, thumb: "", name: "" }), same = bare(MAPS[i].plan) === bare(p); MAPS[i] = entryOf(p); if (same) return keepOwn();
      painted.delete(p.id); stale = p.id; if (kept()?.map === p.id) forget(); return keepOwn(); },
    onplay(p) { showOwn(); showResults(); choose(MAPS.findIndex(m => m.id === p.id)); }, onclose() { if (stale === playedId && playing) { over = true; playing = false; } showOwn(); menu(); } });
  $("menu").close(); editor.open(structuredClone(plan)); 
}
let stale = "";   // a map that has changed since it was last loaded
/** The level of map `i`, and for the player's own ones the pictures too. */
async function levelAt(i) {
  const m = MAPS[i]; if (!m.plan) return load(`date/${m.id}.json`).then(r => r.json());
  const lack = lacks(m.plan); if (lack) throw new Error(lack); const deck = await deckOf(m.plan.theme); if (!painted.has(m.id)) { painted.clear(); painted.set(m.id, paint(m.plan, deck, touch ? 1 : 1.5)); } return levelOf(m.plan, deck, DATA);
}
showOwn();
try { const h = +(localStorage.getItem("td-dificultate") ?? 1); if (h in HARD) hard = h; } catch { /* default */ }
$("hard").append(...HARD.map((name, i) => {
  const l = document.createElement("label"), r = document.createElement("input"); r.type = "radio"; r.name = "hard"; r.checked = i === hard; l.append(r, name);
  r.onchange = () => { hard = i; showResults(); try { localStorage.setItem("td-dificultate", i); } catch { /* not saved */ } }; return l;
}));
let mode = "campanie"; try { mode = localStorage.getItem("td-mod") === "liber" ? "liber" : mode; } catch { /* default */ }
document.querySelectorAll("#mode input").forEach(r => { r.checked = r.value === mode; r.onchange = () => { mode = r.value; showResults(); try { localStorage.setItem("td-mod", mode); } catch { /* not saved */ } }; });
const stars = (n, of = 3) => { const s = document.createElement("span"); s.className = "stars"; s.setAttribute("role", "img"); s.setAttribute("aria-label", `${n} din ${of} stele`); s.append("★".repeat(n), Object.assign(document.createElement("i"), { textContent: "★".repeat(of - n) })); return s; };
async function choose(i, difficulty = hard, own = mode === "campanie", from = null) {
  sound.start(); $("menu").close(); notes.clear(); playing = false; over = false; playedAt = difficulty; tour = own && !MAPS[i].plan;
  try {
    if (current !== i || stale === MAPS[i].id) { say("Se încarcă harta…"); await new Promise(r => setTimeout(r, 30)); const level = await levelAt(i); await renderer.setMap(pictures(MAPS[i].id), [level.w, level.h], MAPS[i].weather, rigid(level)); BASE = level; LEVEL = level; current = i; HERE = MAPS[i]; playedId = MAPS[i].id; stale = ""; }
    sound.begin();
    LEVEL = tour ? campaign.equip(BASE) : BASE;
    await open();
  } catch (err) { console.error(err); over = true; current = -1; finish("Harta nu s-a încărcat", "Verifică dacă serverul mai rulează, apoi alege din nou harta.", "Încearcă din nou"); $("again").onclick = () => { $("end").close(); again(i); }; return; }
  hud(); camera.open(LEVEL.w, LEVEL.h, entry[0], entry[1]); smallMap();
  if (!from) marks.begin(); else if (!from.from) await marks.find(from.id);
  const back = from && restore(from); redone = !!back && !!from.redone; marked = floats(hudPtr, HUD)[2]; if (back) { game.td_hud(handle, hudPtr, HUD); marked = floats(hudPtr, HUD)[2]; } else if (from) marks.begin();
  if (back && from.from) game.td_regroup(handle, 20); setFree(!!back && from.free); told = "";
  aimStrike(false); pick(-1); setPaused(!!back); owed = 0; playing = true; hud(); savedAt = performance.now();
  if (from && !back) forget();
  say(back && from.from ? `Înapoi la valul ${from.from}. Schimbă apărarea, apoi apasă ${touch ? "Continuă" : "Continuă sau Spațiu"}.` : back ? `Partida continuă de unde ai rămas. Apasă ${touch ? "Continuă" : "Continuă sau Spațiu"}.` : from ? "Partida salvată nu se mai potrivește cu harta, așa că începe una nouă." : LEVEL.open ? "Aici nu e drum. Inamicii ocolesc ce pui, iar săgețile arată pe unde vin. Cei cu săgeți roșii vor să spargă ce e încercuit." : "Săgețile arată toate traseele. Pune turelele lângă ele.", 6000); awake();
}
const again = (i = current) => { $("again").onclick = () => { $("end").close(); again(); }; choose(i, playedAt, tour); };
function showResults() {
  MAPS.forEach((l, i) => {
    const card = cards[i], el = card.lastChild, free_ = mode !== "campanie" || !!l.plan, o = results[(!free_ ? "c:" : "") + slot(l.id, hard)], open = campaign.open(i);
    text(card.querySelector(".about"), `${l.about}. ${hard === INSANE ? `${l.waves} valuri, apoi fără sfârșit` : `${lab.td_waves(l.waves, hard)} valuri`}`);
    card.disabled = !open;
    if (!open) el.textContent = `Câștigă „${MAPS[i - 1].name}” ca să se deschidă`;
    else if (l.plan && lacks(l.plan)) { el.textContent = "Neterminată"; card.disabled = true; }
    else if (!free_) el.replaceChildren(stars(campaign.medal(l.id, hard)), ` ${HARD[hard]}, ${campaign.mapStars(l.id)} din 12 pe hartă`);
    else if (!o) el.textContent = hard === INSANE ? "Nejucată. Valuri fără sfârșit" : "Nejucată";
    else if (hard === INSANE) el.replaceChildren(...(o.medal ? [disc(o.medal), " "] : []), `Ai rezistat ${o.wave} valuri, record ${count(o.score)} puncte`);
    else if (!o.wins && o.medal) el.replaceChildren(disc(o.medal), " Bronz, câștigată după reluare");
    else if (!o.wins) el.textContent = `Fără medalie, record ${count(o.score)} puncte`;
    else el.replaceChildren(disc(o.medal), ` ${MEDALS[o.medal][1]}, record ${count(o.score)} puncte, ${o.lives} vieți, ${clock(o.time)}`);
  });
  $("purse").hidden = mode !== "campanie"; const left = campaign.left(); $("stars").replaceChildren(Object.assign(document.createElement("b"), { textContent: `★ ${campaign.stars()}` }), ` din ${campaign.most} stele${left ? `, ${left} de cheltuit` : ""}`); $("to-shop").classList.toggle("ready", WORKSHOP.some(u => u.cost[campaign.level(u.id)] <= left));
}
// ---- the workshop, where stars become lasting upgrades ----
function showWorkshop() {
  const left = campaign.left(); text($("workshop-stars"), left === 1 ? "Ai o stea de cheltuit. Îmbunătățirile merg în toate partidele din campanie." : `Ai ${left} stele de cheltuit. Îmbunătățirile merg în toate partidele din campanie.`);
  $("upgrades").replaceChildren(...WORKSHOP.map(u => {
    const n = campaign.level(u.id), full = n === u.cost.length, li = document.createElement("li"), b = document.createElement("button"), [name, what, steps] = ["b", "span", "span"].map(t => document.createElement(t));
    name.textContent = u.name; what.textContent = n && !full ? `${u.text(n)}. Apoi ${u.text(n + 1)}` : u.text(Math.max(n, 1)); steps.className = "steps"; steps.setAttribute("role", "img"); steps.setAttribute("aria-label", `Treapta ${n} din ${u.cost.length}`); steps.append(...u.cost.map((_, i) => Object.assign(document.createElement("i"), { className: i < n ? "on" : "" })));
    b.textContent = full ? "Complet" : `Cumpără ${u.cost[n]} ★`; b.disabled = full || u.cost[n] > left; b.setAttribute("aria-label", `${u.name}: ${b.textContent}`);
    b.onclick = () => { if (campaign.buy(u)) { showWorkshop(); const next = $("upgrades").children[WORKSHOP.indexOf(u)].lastChild; (next.disabled ? $("workshop-close") : next).focus(); } }; li.append(name, what, steps, b); return li;
  }));
  $("workshop-reset").disabled = !campaign.spent();
}
$("to-shop").onclick = () => { showWorkshop(); $("workshop").showModal(); };
$("workshop-close").onclick = () => $("workshop").close(); $("workshop-reset").onclick = () => { campaign.reset(); showWorkshop(); $("workshop-close").focus(); }; $("workshop").onclose = showResults;
// ---- the guide; it stops the match while it is open ----
let guide = null, ran = false;
function help(kind = -1, variant = 0) { guide ??= createGuide($("guide"), { turrets: TURRETS, enemies: ENEMIES, hits: HITS, towers: DATA.towers, foes: DATA.enemies, notes: DATA.notes, facts }); ran = playing && !over && !paused && !$("menu").open; if (ran) setPaused(true); guide.open(kind, variant); }
$("help").onclick = () => { const s = playing ? floats(hudPtr, HUD) : []; placing >= 0 && placing !== FENCE.at ? help(TURRETS[placing].at) : help(s[10] ?? -1, s[22]); }; $("to-guide").onclick = () => help(); $("guide-close").onclick = () => $("guide").close();
$("guide").onclose = () => { if (ran) setPaused(false); ran = false; };
$("version").textContent = `Versiunea ${DATA.version}`;
// ---- what every version changed; tools/build.mjs takes it from CHANGELOG.md ----
$("version").onclick = async () => {
  const body = $("news-body"); $("news").showModal(); if (body.childElementCount) return;
  try {
    const day = new Intl.DateTimeFormat("ro", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
    for (const v of await load("date/noutati.json").then(r => r.json())) {
      const h = document.createElement("h2"), t = document.createElement("time"), ul = document.createElement("ul"); t.dateTime = v.date; t.textContent = day.format(new Date(v.date)); h.append(v.version, t);
      ul.append(...v.changes.map(c => { const li = document.createElement("li"); li.textContent = c; return li; })); body.append(h, ul);
    }
    body.focus();
  } catch { body.textContent = "Lista nu s-a încărcat. Verifică dacă serverul mai rulează, apoi încearcă din nou."; }
};
$("news-close").onclick = () => $("news").close();
function menu() { showResults(); if (playing && !over) setPaused(true); $("back").hidden = !playing || over; const k = $("back").hidden ? kept() : null; $("resume").hidden = !k; if (k) { const m = MAPS.findIndex(x => x.id === k.map); text($("resume-what"), `${MAPS[m].name}, ${HARD[k.hard]}, valul ${k.wave}${k.hard === INSANE ? "" : ` din ${MAPS[m].waves}`}`); $("resume").onclick = () => choose(m, k.hard, k.tour, k); } if (!$("menu").open) $("menu").showModal(); (k ? $("resume") : $("hard").querySelector(":checked")).focus({ focusVisible: false }); }
$("maps").onclick = () => { halted = false; $("options").close(); menu(); };   // the match stays paused under the menu
 $("back").onclick = () => { $("menu").close(); setPaused(false); };
$("menu").oncancel = e => { if ($("back").hidden) e.preventDefault(); else setPaused(false); };
$("other").onclick = () => { $("end").close(); menu(); };

$("shop").append(...TURRETS.map((t, i) => {
  const b = document.createElement("button"), img = new Image(), n = document.createElement("span"), c = document.createElement("span");
  img.src = `art/shop-${t.pic}.webp`; img.alt = ""; n.className = "name"; n.textContent = t.short ?? t.name; c.className = "cost"; c.textContent = DATA.towers[t.at].cost[0];
  b.dataset.reach = HITS[t.at]; const marks = document.createElement("span"); marks.className = "marks"; marks.append(...["terestru", "naval", "aerian"].filter(m => HITS[t.at].includes(m)).map(m => { const i = document.createElement("i"); i.dataset.on = m; return i; })); b.title = `${t.name}. ${t.hint} Tasta ${KEYS[i].toUpperCase()}`; b.dataset.key = KEYS[i].toUpperCase(); b.append(img, n, c, marks); b.onclick = () => pick(placing === i ? -1 : i); return b;
}));
const shop = [...$("shop").children];
// ---- the arrows that shrink the two bars; the choice is kept ----
{ const b = document.createElement("button"); b.id = "shop-size"; b.className = "size"; $("shop").append(b); }
for (const [id, what] of [["status", "situația"], ["shop", "armele"]]) {
  const bar = $(id), b = $(`${id}-size`), key = `td-mic-${id}`; b.innerHTML = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 4l4 4 4-4"/></svg>';
  const set = on => { bar.classList.toggle("mini", on); b.setAttribute("aria-expanded", !on); b.setAttribute("aria-label", b.title = `${on ? "Mărește" : "Micșorează"} ${what}`); };
  let on = false; try { on = localStorage.getItem(key) === "1"; } catch { /* default */ } set(on);
  b.onclick = () => { set(on = !on); try { localStorage.setItem(key, on ? "1" : "0"); } catch { /* this visit only */ } };
}

function pick(i) {
  if (striking && i >= 0) aimStrike(false);
  placing = i; shop.forEach((b, k) => b.setAttribute("aria-pressed", k === i)); $("fence").setAttribute("aria-pressed", i === FENCE.at); const t = placed();
  $("view").classList.toggle("placing", i >= 0 || striking);
  if (i >= 0) { sound.start(); game.td_select(handle, -999, -999); say(touch || t === FENCE ? `${t.name}. ${t.hint}` : t.hint, t === FENCE ? 5000 : undefined); }
  aim = touch && i >= 0 ? aim ?? camera.toMap(camera.w / 2, camera.h / 2) : null; $("place").hidden = !aim; if (aim) text($("drop"), `Construiește ${free ? "" : t === FENCE ? fences()[14] : DATA.towers[t.at].cost[0]}`.trim());
  ghost();
}
let aim = null;   // touch: where the turret waits for its button
const ghost = () => { const at = aim ? aim : mouse && !drag?.moved ? camera.toMap(...mouse) : [-500, -500]; game.td_ghost(handle, placing < 0 ? 99 : placed().at, ...at); };

// ---- barricades ----
const fences = () => { game.td_wall(handle, smallPtr, 16); return [...floats(smallPtr, 16)]; };
$("fence").onclick = () => { if (playing && !over) pick(placing === FENCE.at ? -1 : FENCE.at); };
/** 0 = repair, 1 = strengthen, 2 = take away. */
const fence = what => { if (game.td_wall_work(handle, what) === 2) deny(`Nu ai destui bani pentru ${what ? "întărire" : "reparație"}.`); };
/** Repairs what is selected: a barricade, or on an open map a weapon. */
const mend = () => { if (fences()[0] >= 0) return fence(0); if (game.td_mend(handle) === 2) deny("Nu ai destui bani pentru reparație."); };
$("mend").onclick = mend;
let fallen = 0;
/** The button with its price, the warning when one falls, and the panel of the selected one. */
function showFences(f, money) {
  const b = $("fence"), note = `${f[11]}/${f[12]}`; b.classList.toggle("ready", f[11] < f[12] && (free || money >= f[14])); if (b.dataset.left !== note) { b.dataset.left = note; b.title = `${FENCE.name}, ${f[14]} bani. ${FENCE.hint} Cel mult ${f[12]} deodată. Tasta C`; b.setAttribute("aria-label", FENCE.name); }
  if (f[13] > fallen) say(LEVEL.open ? "O armă sau o baricadă a fost distrusă." : "O baricadă a căzut."); fallen = f[13];
  if (f[0] < 0) return false;
  const [level, hp, full, due, mend, up, back, , , round, more] = f, n = x => num(x, 0);
  text($("p-name"), FENCE.name); text($("p-way"), `${FENCES[level]}, nivel ${level + 1}`);
  const shown = [["Rezistență", `${n(Math.max(hp, 0))} din ${n(full)}${more ? ` \u2192 ${n(more)}` : ""}`]], key = JSON.stringify(shown); if ($("p-stats").dataset.key !== key) { $("p-stats").dataset.key = key; rows($("p-stats"), shown); }
  text($("p-help"), due ? "Se lucrează la ea." : LEVEL.open ? "Săgețile arată pe unde o ocolesc." : round ? "Se poate ocoli: cei mai mulți vor lua celălalt drum." : "Nu are ocol: inamicii se opresc și trag în ea."); $("p-help").hidden = false; $("p-aim").hidden = $("ways").hidden = true;
  $("mend").hidden = !mend; text($("mend"), `Repară ${mend}`); $("mend").disabled = !free && money < mend; $("mend").title = "Tasta X";
  $("upgrade").hidden = false; $("upgrade").disabled = !up || (!free && money < up); $("upgrade").style.setProperty("--done", "0%"); text($("upgrade"), up ? `Întărește ${up}` : "Nivel maxim"); $("upgrade").title = "Tasta U"; text($("sell"), `Demontează ${back}`);
  return true;
}

// ---- the powers, which charge while waves run ----
const POWERS = [["Lovitură aeriană", "Șapte bombe de-a lungul drumului. Lovește pe sol și pe apă, nu în aer."], ["Înghețare", "Oprește tot ce e pe hartă 3 secunde, boșii mai puțin."], ["Reparația bazei", "Dă înapoi două vieți. Nu ajută la medalie."]], powers = [...$("powers").querySelectorAll("button:not(#fence)")]; let striking = false;
function aimStrike(on) { striking = on; game.td_aim(handle, on && !touch ? 1 : 0); powers[0].setAttribute("aria-pressed", on); $("view").classList.toggle("placing", on || placing >= 0); }
function power(i, at = [0, 0]) {
  sound.start(); if (!playing || over) return;
  if (i === 0 && !striking) { const f = floats(smallPtr, 6); game.td_charge(handle, smallPtr, 6); if (f[0] <= 0 && floats(hudPtr, HUD)[4] === 1) { pick(-1); aimStrike(true); return say(`${touch ? "Atinge" : "Alege"} locul de pe drum unde să cadă bombele.`, 4000); } }
  if (i === 0 && striking && !at[0]) return aimStrike(false);
  const r = game.td_power(handle, i, ...at); aimStrike(false);
  if (r === 1) deny(`${POWERS[i][0]} încă se încarcă.`); else if (r === 2) deny(floats(hudPtr, HUD)[4] !== 1 ? "Abilitățile se folosesc după ce pornește primul val." : i === 2 ? "Baza are toate viețile." : "Nu e niciun inamic pe hartă."); else if (paused) say("Se întâmplă după ce continui partida.");
}
powers.forEach((b, i) => { b.onclick = () => power(i); b.setAttribute("aria-label", POWERS[i][0]); });
function showPowers() {
  const n = game.td_charge(handle, smallPtr, 6), f = [...floats(smallPtr, 6)], idle = floats(hudPtr, HUD)[4] !== 1; if (!n) return;
  powers.forEach((b, i) => { const left = Math.ceil(f[i * 2]); b.style.setProperty("--full", (1 - f[i * 2] / f[i * 2 + 1]).toFixed(2)); b.classList.toggle("ready", !left && !idle); const t = left ? `${left}` : b.dataset.key; if (b.dataset.left !== t) { b.dataset.left = t; b.title = `${POWERS[i][0]}. ${POWERS[i][1]} ${left ? `Gata în ${left} s de luptă.` : "Gata."} Tasta ${b.dataset.key}`; } });
}

// ---- pointer: a click acts, a drag moves the map ----
let drag = null;
const spot = e => { const r = view.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
const fingers = new Map(), REACH = 56;
/** Two fingers move and scale the map together. */
function pinch(e) {
  const [a, b] = [...fingers.values()], id = fingers.get(e.pointerId), other = id === a ? b : a, now = spot(e), was = Math.hypot(id[0] - other[0], id[1] - other[1]), is = Math.hypot(now[0] - other[0], now[1] - other[1]);
  camera.pinch(is / Math.max(was, 1), (now[0] + other[0]) / 2, (now[1] + other[1]) / 2, (now[0] - id[0]) / 2, (now[1] - id[1]) / 2);
}
/** A fingertip is wider than a turret seen from afar, so the nearest one within reach counts. */
function selectNear(p) {
  for (const r of [0, 12, 24]) for (let q = 0; q < (r ? 8 : 1); q++) if (game.td_select(handle, ...camera.toMap(p[0] + r * Math.cos(q * Math.PI / 4), p[1] + r * Math.sin(q * Math.PI / 4)))) return;
}
function build(at, keep) {
  const wall = placing === FENCE.at, r = game.td_build(handle, placed().at, ...at);
  if (r === 0) { if (!keep) { aim = null; pick(-1); } }
  else if (wall) deny(r === 1 ? "Baricada se pune pe drum, nu lângă intrare, bază, tunel sau altă baricadă." : r === 5 ? "Ai deja toate baricadele. Demontează una sau întărește-le." : "Nu ai destui bani pentru baricadă.");
  else deny(r === 1 ? (LEVEL.open ? "Aici nu încape. Alege teren liber, departe de intrări și de bază." : "Aici nu încape. Alege teren liber, lângă drum.") : "Nu ai destui bani pentru turela asta.");
}
$("drop").onclick = () => { if (aim && playing && !over) build(aim, false); }; $("cancel").onclick = () => { aim = null; pick(-1); };
view.onpointerdown = e => {
  sound.start(); if (e.pointerType === "touch") { fingers.set(e.pointerId, spot(e)); if (fingers.size === 2 && drag) { drag.moved = true; drag.carry = null; } }
  if (drag) return; view.setPointerCapture(e.pointerId); mouse = spot(e); drag = { id: e.pointerId, button: e.button, from: mouse, moved: false };
  if (aim) { const [x, y] = camera.toScreen(...aim); if (Math.hypot(x - mouse[0], y - mouse[1]) < REACH) drag.carry = [x - mouse[0], y - mouse[1]]; }   // a finger on the waiting turret carries it
  if (e.button === 1) e.preventDefault();
};
view.onpointermove = e => {
  const p = spot(e);
  if (fingers.has(e.pointerId)) { if (fingers.size === 2) { pinch(e); fingers.set(e.pointerId, p); mouse = p; return; } fingers.set(e.pointerId, p); if (fingers.size > 2) return; }
  if (drag?.id === e.pointerId && drag.carry) { aim = camera.toMap(p[0] + drag.carry[0], p[1] + drag.carry[1]); drag.moved = true; }
  else if (drag?.id === e.pointerId) {
    if (!drag.moved && Math.hypot(p[0] - drag.from[0], p[1] - drag.from[1]) > (touch ? 10 : 6)) { drag.moved = true; view.classList.add("dragging"); camera.pan(p[0] - drag.from[0], p[1] - drag.from[1]); }
    else if (drag.moved) camera.pan(p[0] - mouse[0], p[1] - mouse[1]);
  }
  mouse = p;
};
view.onpointerup = e => {
  fingers.delete(e.pointerId);
  if (drag && fingers.has(drag.id)) mouse = fingers.get(drag.id);   // the finger that stays carries on from where it is
  if (drag?.id !== e.pointerId) return;
  const { button, moved } = drag; drag = null; view.classList.remove("dragging"); mouse = spot(e);
  if (moved || !playing || over) return;
  if (button === 2) { aimStrike(false); return pick(-1); }
  if (button) return;
  const at = camera.toMap(...mouse);
  if (striking) return power(0, at);
  if (placing < 0) return void (touch ? selectNear(mouse) : game.td_select(handle, ...at));
  if (aim) { aim = at; return; }
  build(at, e.shiftKey);
};
view.onpointercancel = e => { fingers.delete(e.pointerId); if (drag?.id === e.pointerId) drag = null; view.classList.remove("dragging"); };
view.onpointerleave = () => { if (!drag) mouse = null; };
view.oncontextmenu = e => e.preventDefault();
view.addEventListener("wheel", e => { e.preventDefault(); const px = e.deltaY * [1, 33, 400][e.deltaMode]; camera.zoomBy(Math.exp(-Math.max(-240, Math.min(240, px)) * .0016), ...spot(e)); }, { passive: false });
$("in").onclick = () => camera.zoomBy(1.35); $("out").onclick = () => camera.zoomBy(1 / 1.35);

// ---- options ----
try { sound.dance = localStorage.getItem("td-stil") !== "orchestra"; } catch { /* default */ }
const setting = (name, now, use) => document.querySelectorAll(`#${name} input`).forEach(r => { r.checked = r.value === now; r.onchange = () => { use(r.value); try { localStorage.setItem({ clarity: "td-claritate", style: "td-stil", shake: "td-tremur" }[name], r.value); } catch { /* this visit only */ } }; });
let clear = false; try { clear = localStorage.getItem("td-claritate") === "max"; } catch { /* default */ } setting("clarity", clear ? "max" : "auto", v => { clear = v === "max"; fullDetail(); }); setting("style", sound.dance ? "edm" : "orchestra", v => { sound.dance = v === "edm"; });
/** Big blasts shake the picture, less from afar and not at all where the system asks for calm. */
let shaky = true; try { shaky = localStorage.getItem("td-tremur") !== "nu"; } catch { /* default */ } setting("shake", shaky ? "da" : "nu", v => { shaky = v === "da"; });
let jolt = 0; const shaken = Object.create(camera);
function shake(now, dt) {
  jolt *= Math.exp(-dt * 7); if (jolt < .15) jolt = 0;
  if (game.td_jolt(handle, smallPtr, 3) && shaky && !calm.matches) { const [k, x, y] = floats(smallPtr, 3), [px, py] = camera.toScreen(x, y), off = Math.hypot(Math.max(-px, 0, px - camera.w), Math.max(-py, 0, py - camera.h)); jolt = Math.max(jolt, Math.min(Math.max(k - .75, 0) * 8, 11) * Math.min(1, .45 + camera.zoom * .5) * Math.max(0, 1 - off / 500)); }
  const sx = jolt * Math.sin(now * .071) + jolt * .4 * Math.sin(now * .173), sy = jolt * Math.sin(now * .089 + 1.3); shaken.toMap = (a, b) => camera.toMap(a + sx, b + sy); return jolt ? shaken : camera;
}
let halted = false;
function options() { halted = playing && !over && !paused && !$("menu").open; if (halted) setPaused(true); $("maps").hidden = !playing || $("menu").open; $("options").showModal(); }
$("options-open").onclick = $("to-options").onclick = options; $("options-close").onclick = () => $("options").close(); $("options").onclose = () => { if (halted) setPaused(false); halted = false; };
$("volume").value = sound.volume; $("music").value = sound.music; let before = [sound.volume || .7, sound.music || .6];
$("skip").onclick = () => { sound.start(); sound.skip(); text($("skip"), sound.music ? "Pornește" : "Muzica e oprită"); setTimeout(() => text($("skip"), "Altă piesă"), 1500); };
$("music").oninput = e => { sound.start(); sound.music = +e.target.value; showLevels(); };
$("volume").oninput = e => { sound.start(); sound.volume = +e.target.value; showLevels(); }; $("volume").onchange = () => sound.play(S.cannon);
const showLevels = () => { for (const [id, v] of [["music", sound.music], ["volume", sound.volume]]) { $(id).value = v; text($(`${id}-now`), v ? `${Math.round(v * 100)}%` : "oprit"); } }; showLevels();
/** The M key silences both or brings both back. */
function mute() {
  sound.start(); const on = sound.volume || sound.music;
  if (on) { if (sound.volume) before[0] = sound.volume; if (sound.music) before[1] = sound.music; }
  sound.volume = on ? 0 : before[0]; sound.music = on ? 0 : before[1]; showLevels(); say(`Sunet ${on ? "oprit" : "pornit"}`);
}

function setPaused(v) { if (v && !paused) keep(); paused = v; $("pause").setAttribute("aria-pressed", v); text($("pause"), v ? "Continuă" : "Pauză"); awake(); }
// Phones: keep the screen on during a match, and offer the whole screen where the browser can give it.
let lock = null;
async function awake() { const on = playing && !paused && !over && !document.hidden; try { if (on && !lock) { lock = await navigator.wakeLock?.request("screen") ?? null; lock?.addEventListener("release", () => { lock = null; }); } else if (!on && lock) await lock.release(); } catch { lock = null; } }
$("full").hidden = !touch || !document.fullscreenEnabled || installed();
$("full").onclick = async () => { try { if (document.fullscreenElement) await document.exitFullscreen(); else { await document.documentElement.requestFullscreen({ navigationUI: "hide" }); await screen.orientation?.lock?.("landscape"); } } catch { /* the phone keeps its own orientation */ } };
document.addEventListener("fullscreenchange", () => text($("full"), document.fullscreenElement ? "Micșorează" : "Ecran complet"));
$("pause").onclick = () => setPaused(!paused);
$("speed").onclick = () => { speed = (speed + 1) % 3; text($("speed"), SPEEDS[speed] + "x"); };
$("next").onclick = () => { if (game.td_next_wave(handle)) setPaused(false); };
const upgrade = way => { if (fences()[0] >= 0) return fence(1); const r = game.td_upgrade(handle, way); if (r === 2) deny("Nu ai destui bani pentru îmbunătățire."); else if (r === 4) say("Alege una dintre cele trei direcții."); };
$("upgrade").onclick = () => upgrade(0);
const ways = [1, 2, 3].map(w => { const b = document.createElement("button"); b.append(...["b", "i", "span"].map(t => document.createElement(t))); b.onclick = () => upgrade(w); b.title = `Tasta ${"ZXC"[w - 1]}`; return b; }); $("ways").append(...ways);
$("sell").onclick = () => fences()[0] >= 0 ? fence(2) : game.td_sell(handle);
$("again").onclick = () => { $("end").close(); again(); };
let free = false, entry = [0, 0];
function setFree(v) { free = v; if (handle) game.td_free(handle, v ? 1 : 0); $("test").setAttribute("aria-pressed", v); }
$("test").onclick = () => { if (!playing || over) return; setFree(!free); say(free ? "Totul e gratis. Partida asta nu mai intră la recorduri." : "Construiești din nou pe bani."); };
$("end").oncancel = e => e.preventDefault();
const ARROWS = { arrowleft: [1, 0], arrowright: [-1, 0], arrowup: [0, 1], arrowdown: [0, -1], a: [1, 0], d: [-1, 0], w: [0, 1], s: [0, -1] }, held = new Set();
addEventListener("keyup", e => held.delete(e.key.toLowerCase())); addEventListener("blur", () => held.clear());
addEventListener("keydown", e => {
  if (!playing || over || $("menu").open || $("editor").open || $("guide").open || $("options").open || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase(), i = KEYS.indexOf(k);
  if (ARROWS[k] && e.target.type !== "range") { e.preventDefault(); held.add(k); return; }
  if (k === "+" || k === "=") return camera.zoomBy(1.2);
  if (k === "-") return camera.zoomBy(1 / 1.2);
  if (e.repeat) return;
  if (k === "m") mute(); else if (k === "t") $("test").click(); else if (k === "0") camera.whole(); else if (k === "h") $("help").click(); else if (k === "i") showStats(); else if (k === "p") options(); else if (k === "b") $("mini-show").click();
  else if (k === "x" && !$("panel").hidden && !$("mend").hidden) mend(); else if (k === "c" && ($("panel").hidden || $("ways").hidden)) $("fence").click();
  else if (i >= 0) pick(placing === i ? -1 : i);
  else if ("jkl".includes(k)) power("jkl".indexOf(k));
  else if (k === "escape") { aimStrike(false); pick(-1); game.td_select(handle, -999, -999); }
  else if (k === " ") { e.preventDefault(); document.activeElement.blur(); setPaused(!paused); }
  else if (k === "n") $("next").click(); else if (k === "f") $("speed").click();
  else if (k === "o" && !$("panel").hidden && !$("p-aim").hidden) { order.selectedIndex = (order.selectedIndex + 1) % order.options.length; order.onchange(); }
  else if (k === "u" && !$("panel").hidden) upgrade(0); else if ("zxc".includes(k) && !$("ways").hidden) upgrade("zxc".indexOf(k) + 1); else if (k === "v" && !$("panel").hidden) $("sell").click();
});
document.addEventListener("visibilitychange", () => { held.clear(); fingers.clear(); drag = null; if (document.hidden && playing && !over) { setPaused(true); keep(); } });

function finish(title, body, button) { over = true; $("onward").hidden = true; $("again").classList.remove("quiet"); $("end-medal").replaceChildren(); $("end-stats").replaceChildren(); $("work").hidden = $("redo").hidden = true; text($("end-title"), title); text($("end-text"), body); text($("again"), button); if (!$("end").open) $("end").showModal(); }

/** The numbers worth comparing for a weapon at one variant. */
function facts(kind, d, v, f) {
  const way = wayOf(v), rate = f(1 / d.interval[v], 1), out = [], pierce = d.pierce[v] ? [["Trece de blindaj", f(d.pierce[v] * 100) + "%"]] : [];
  if (kind === 0) out.push(["Daune", f(d.damage[v])], ["Focuri pe secundă", way === 1 ? `${rate}-${f(d.power[v] / d.interval[v], 1)}` : rate], ...(way === 3 ? [["Ardere pe secundă", f(d.power[v])]] : []));
  if (kind === 1) out.push(["Daune", f(d.damage[v])], ["Focuri pe secundă", f(1 / d.interval[v], 2)], way === 1 ? ["Lovește în spate", f(d.power[v])] : way === 3 ? ["Ținte", "tot conul"] : ["Explozie", f(d.splash[v])]);
  if (kind === 2) { out.push(["Încetinire", f(100 - d.slow[v] * 100) + "%"]); if (d.stun[v]) out.push(["Îngheț", f(d.stun[v], 1) + " s"]); if (way === 2) out.push(["Daune primite", "+" + f(d.power[v] * 100 - 100) + "%"]); if (way === 3) out.push(["Gheață pe drum", f(d.power[v]) + " s"]); }
  if (kind === 3 && way === 3) out.push(["Daune", f(d.damage[v])], ["Puls la", f(d.interval[v], 1) + " s"]);
  else if (kind === 3) out.push(["Daune pe secundă", `${f(d.damage[v])}-${f(d.damage[v] * d.power[v])}`], ["Ținte", f(d.splash[v])]);
  if (kind === 4) out.push(["Daune", f(d.damage[v])], ["Rachete pe salvă", f(d.power[v])], ["Salvă la", f(d.interval[v], 1) + " s"], ["Explozie", f(d.splash[v])]);
  if (kind === 5) out.push(["Daune", f(d.damage[v])], ["Ținte", way === 3 ? "tot ce e în rază" : f(d.power[v])]);
  if (kind === 6) { out.push(["Daune pe secundă", f(d.damage[v])], ["Ardere pe secundă", f(d.power[v])]); if (way === 1) out.push(["Drum în flăcări", f(d.splash[v]) + "/s"]); }
  if (kind === 7) out.push(["Daune", f(d.damage[v])], [way === 3 ? "Mine pe salvă" : "Obuze pe salvă", f(d.power[v])], ["Salvă la", f(d.interval[v], 1) + " s"], ["Explozie", f(d.splash[v])]);
  if (kind === 8) out.push(["Daune", f(d.damage[v])], ["Focuri pe secundă", rate], ["Explozie", f(d.splash[v])], ...(way === 3 ? [["Daune la boși", `x${f(d.power[v], 1)}`]] : []));
  if (kind === 9) { out.push(["Raza vecinilor", `+${f(d.power[v] * 100)}%`]); if (d.splash[v]) out.push(["Daunele vecinilor", `+${f(d.splash[v] * 100)}%`]); if (d.stun[v]) out.push(["Viteza de tragere a vecinilor", `+${f(d.stun[v] * 100)}%`]); }
  if (kind === 10) out.push(["Daune", f(d.damage[v])], ["Foc la", f(d.interval[v], 1) + " s"], ["Ținte", "tot ce e pe linie"]);
  if (kind === 11) { out.push(["Viteza de tragere a vecinilor", `+${f(d.power[v] * 100)}%`]); if (way === 2) out.push(["Viteza lucrărilor", `+${f(d.splash[v] * 100)}%`]); if (way === 3) out.push(["Bani", `${f(d.stun[v])} la ${f(d.interval[v])} s`]); }
  if (kind === 12) out.push(["Daune", f(d.damage[v])], ["Mine pe drum", f(d.power[v])], ["O mină la", f(d.interval[v], 1) + " s"], ["Explozie", f(d.splash[v])]);
  if (kind === 13) out.push([way === 2 ? "Daune pe bombă" : "Daune", f(d.damage[v])], ["Drone", f(d.power[v])], way === 2 ? ["Bombă la", f(d.interval[v], 1) + " s"] : ["Focuri pe secundă, fiecare", rate], ...(way === 2 ? [["Explozie", f(d.splash[v])]] : way === 3 ? [["Daune la aeronave", "x2"]] : []));
  if (d.stun[v] && kind !== 2 && kind !== 9 && kind !== 11) out.push(["Oprește ținta", f(d.stun[v], 2) + " s"]);
  return [...out, ...pierce, ["Rază", f(d.range[v])], ...(kind === 9 || kind === 11 ? [] : [["Lovește", kind === 13 && way === 2 ? "terestru și naval" : HITS[kind]]])];
}

// ---- whom the selected turret goes for first ----
const ORDERS = ["Primul de pe drum", "Cel mai puternic", "Cel mai apropiat", "Cel mai slab", "Aeronavele întâi"], order = $("order"); let offered = "";
function orders() {
  game.td_turret(handle, smallPtr, 9); const [now, own, , , ...can] = floats(smallPtr, 9), key = `${own}${can}`;
  $("p-aim").hidden = !can.some(Boolean); if ($("p-aim").hidden) return;
  if (key !== offered) { offered = key; order.replaceChildren(new Option(`Automat: ${ORDERS[own].toLowerCase()}`, 0), ...ORDERS.map((n, i) => new Option(n, i + 1)).filter((_, i) => can[i])); }
  if (order.value !== String(now)) order.value = now;
}
order.onchange = () => { game.td_order(handle, +order.value); order.blur(); };

/** At the end: every turret by the damage it did, the best six in sight and the others folded. */
function report() {
  const n = game.td_report(handle, radarPtr, RADAR), f = floats(radarPtr, n * 6), f1 = x => num(x, 1);
  const all = Array.from({ length: n }, (_, i) => { const [kind, level, way, spent, dealt, kills] = f.slice(i * 6, i * 6 + 6); return { kind, level, way, spent, dealt, kills }; }).sort((a, b) => b.dealt - a.dealt || b.spent - a.spent);
  const did = all.filter(t => t.dealt >= 1), idle = all.filter(t => t.dealt < 1), sum = did.reduce((a, t) => a + t.dealt, 0), paid = did.filter(t => t.spent > 0 && t.kind >= 0), best = paid.length > 1 ? paid.reduce((a, t) => t.dealt / t.spent > a.dealt / a.spent ? t : a) : null;
  $("work").hidden = !did.length; if (!did.length) return;
  const row = t => {
    const li = document.createElement("li"), img = new Image(), [name, bar, dealt, kills] = ["b", "i", "span", "span"].map(x => document.createElement(x)), w = weapon(t.kind), v = t.level < 2 ? t.level : 2 * t.way + (t.level < 4 ? t.level - 2 : t.level + 2);
    img.alt = ""; if (w) img.src = `art/arma-${w.pic}${v}.webp`; else img.hidden = true;
    name.textContent = w ? `${w.short ?? w.name} ${t.level + 1}` : POWERS[0][0]; bar.style.setProperty("--part", t.dealt / did[0].dealt);
    dealt.textContent = t.dealt < 1 ? ([2, 9, 11].includes(t.kind) ? "sprijin" : "0") : count(Math.round(t.dealt)); kills.textContent = t.dealt < 1 ? "" : count(t.kills); kills.className = "kills";
    li.title = [w ? `${w.name}${t.way ? `, ${w.ways[t.way - 1][0]}` : ""}, nivel ${t.level + 1}` : POWERS[0][0], t.dealt < 1 ? ([2, 9, 11].includes(t.kind) ? "îi ajută pe vecini" : "nu a produs daune") : `${f1(t.dealt / sum * 100)}% din toate daunele`, t.kills ? `${count(t.kills)} inamici distruși` : "", t.spent ? `a costat ${count(t.spent)}${t.dealt >= 1 ? `, adică ${f1(t.dealt / t.spent)} daune pentru fiecare ban` : ""}` : ""].filter(Boolean).join("\n");
    if (t === best) { li.className = "best"; const s = document.createElement("em"); s.textContent = "cea mai rentabilă"; name.append(" ", s); }
    li.append(img, name, bar, dealt, kills); return li;
  };
  const rest = [...did.slice(6), ...idle]; $("work-top").replaceChildren(...did.slice(0, 6).map(row)); $("work-rest").replaceChildren(...rest.map(row));
  $("work-more").hidden = !rest.length; $("work-more").open = false; text($("work-more").firstElementChild, rest.length === 1 ? "Încă una" : `Încă ${rest.length}`);
}

function hud() {
  game.td_hud(handle, hudPtr, HUD); const s = [...floats(hudPtr, HUD)]; entry = [s[28], s[29]];
  mark(s[2]); climate(s);
  const endless = playedAt === INSANE, [money, lives, wave, waves, state, countdown, , kills, canCall, bonus] = s;
  text($("money"), free ? "∞" : String(money)); text($("wave"), endless ? String(wave) : `${wave}/${waves}`); text($("lives"), String(lives)); text($("score"), count(s[23])); $("lives").classList.toggle("low", lives <= 5);
  shop.forEach((b, i) => b.classList.toggle("poor", !free && money < LEVEL.towers[TURRETS[i].at].cost[0]));
  $("next").disabled = !canCall;
  text($("next-label"), !endless && wave >= waves ? "Ultimul val" : canCall ? `Pornește valul ${wave + 1}` : `Valul ${wave} sosește`);
  text($("next-note"), canCall && countdown > 0 ? `în ${Math.ceil(countdown)} s, acum +${bonus} bani` : "");
  pointAt(canCall && state < 2 ? wave + 1 : 0); foresee(canCall && state < 2 ? wave : -1); meet(wave); boss(s);
  const [least, most] = camera.limits(); $("out").disabled = least; $("in").disabled = most;
  const f = fences(), fenced = showFences(f, money);
  let [kind, level, up, back, x, y, dmg, range, gap, slow, work, total] = s.slice(10), raising = s[26] > 0;
  $("panel").hidden = (kind < 0 && !fenced) || state >= 2; if (fenced) { x = f[7]; y = f[8]; }
  if (!$("panel").hidden && !fenced) {
    const def = LEVEL.towers[kind], now = weapon(kind), v = s[22], way = s[31], choose = level === 1, next = level === TOP || choose ? -1 : nextOf(level, way);
    text($("p-name"), now.name); text($("p-way"), `${way ? `${now.ways[way - 1][0]}, ` : ""}nivel ${level + 1}`);
    const f = (n, d = 0) => num(n, d), list = facts(kind, def, v, f), then = next < 0 ? list : facts(kind, def, next, f);
    const tough = game.td_strength(handle, smallPtr, 5) ? [...floats(smallPtr, 5)] : null, fix = tough?.[3] ?? 0;   // on open maps weapons can be shot to pieces
    $("mend").hidden = !tough; if (tough) { text($("mend"), fix ? `Repară ${fix}` : tough[2] ? "Se repară" : "Fără avarii"); $("mend").disabled = !fix || (!free && money < fix); $("mend").title = "Tasta X"; }
    const shown = [...(tough ? [["Rezistență", `${f(tough[0])} din ${f(tough[1])}${tough[4] ? ` \u2192 ${f(tough[4])}` : ""}`]] : []), ...list.map(([a, b], i) => [a, then[i][1] !== b ? `${b} \u2192 ${then[i][1]}` : b])], key = JSON.stringify(shown);
    if ($("p-stats").dataset.key !== key) { $("p-stats").dataset.key = key; rows($("p-stats"), shown); }
    const pct = x => `${f(x * 100)}%`, help = [s[36] ? `Legătură cu ${s[36] > 1 ? "alte două turele" : "încă o turelă"}: +${pct(s[36] * (kind === 5 ? .25 : .2))} daune` : "", ...[[37, "rază"], [38, "daune"], [39, "viteză de tragere"]].filter(([i]) => s[i] > .001).map(([i, what]) => `Radar: +${pct(s[i])} ${what}`), ...[[45, "viteză de tragere"], [46, "viteza lucrărilor"]].filter(([i]) => s[i] > .001).map(([i, what]) => `Generator: +${pct(s[i])} ${what}`), ...(sky && game.td_air(handle, smallPtr, 3) ? bearing(sky, [...floats(smallPtr, 3)]) : [])].filter(Boolean).join("\n");
    text($("p-help"), help); $("p-help").hidden = !help; orders();
    const busy = work > 0, done = busy ? `${100 - work / total * 100}%` : "0%";
    $("ways").hidden = !choose || busy; $("upgrade").hidden = choose && !busy;
    if (choose && !busy) ways.forEach((b, i) => {
      const to = 2 + i * 2, cost = [up, s[30], s[40]][i], [n, t, c] = b.children; b.disabled = !free && money < cost;
      text(n, now.ways[i][0]); text(c, `${cost}, ${f(def.work[to])} s`); text(t, now.ways[i][1]);
    });
    $("upgrade").disabled = !up || busy || (!free && money < up); $("upgrade").style.setProperty("--done", done);
    text($("upgrade"), busy ? `${raising ? "Se construiește" : "Se îmbunătățește"}, ${Math.ceil(work)} s` : up ? `Îmbunătățește ${up}` : "Nivel maxim");
    $("upgrade").title = busy ? "Turela nu trage până termină." : up ? `Durează ${num(total)} s, timp în care turela nu trage. Tasta U` : "";
    text($("sell"), `Vinde ${back}`);
  }
  if (!$("panel").hidden) {
    const [px, py] = camera.toScreen(x, y), P = $("panel").style, w = $("panel").offsetWidth, h = $("panel").offsetHeight, gapPx = 58 * camera.zoom, u = parseFloat(getComputedStyle($("panel")).fontSize);
    const left = px + gapPx + w > camera.w - 8 || (fenced && f[15] < -.3 && px - gapPx - w > 8) ? px - gapPx - w : px + gapPx;
    if (small.matches) {   // docked, on the side or edge away from the turret
      const tall = camera.h > camera.w; P.left = P.top = ""; $("panel").classList.toggle("right", !tall && px <= camera.w / 2); $("panel").classList.toggle("low", tall && py < camera.h / 2);
    } else { P.left = `${Math.min(Math.max(left, 8), camera.w - w - 8)}px`; P.top = `${Math.min(Math.max(py - h / 2, u * 5), camera.h - h - u * 7.5)}px`; }
  }
  if (!over && state >= 2) {
    forget();
    const won = state === 2, score = s[23], medal = redone ? (endless ? 0 : Math.min(s[24], 1)) : s[24], time = s[25], tested = s[27] > 0, id = (tour ? "c:" : "") + slot(HERE.id, playedAt), had = campaign.stars(), wasOpen = MAPS.map((_, i) => campaign.open(i)), all = lives >= LEVEL.lives, held = Math.max(wave - 1, 0), own = LEVEL.waves.length, news = tested || (redone && !medal) ? {} : record(id, { redone, won, score, medal, lives, time, wave: held });
    finish(won ? "Baza a rezistat" : "Baza a căzut", tested ? "Partidă de test cu bani nelimitați: nu intră la recorduri și medalii." : won && redone ? "Medalie de bronz: partida a fost reluată de la un val, deci nu intră la recorduri." : won ? (all ? "Medalie de aur: nu ai pierdut nicio viață." : `Medalie de ${MEDALS[medal][1].toLowerCase()}. Pentru ${medal === 1 ? `argint păstrează cel puțin ${LEVEL.silver} vieți` : "aur nu pierde nicio viață"}.`) : `Ai ajuns la valul ${wave} din ${waves}.`, won ? "Joacă din nou" : "Încearcă din nou");
    offerRedo(!won);
    if (endless && !tested) {
      const next = medal === 3 ? "" : medal === 2 ? ` Pentru aur rezistă ${own * 2} valuri.` : medal === 1 ? ` Pentru argint rezistă ${own + Math.floor(own / 2)}.` : ` Pentru bronz rezistă ${own}.`;
      text($("end-title"), held === 1 ? "Ai rezistat un val" : `Ai rezistat ${held} valuri`); text($("end-text"), `Baza a căzut în valul ${wave}.${next}`);
    }
    $("end-medal").replaceChildren(...(medal ? [disc(medal)] : []));
    const best = results[id], gain = campaign.stars() - had, fresh = MAPS.findIndex((_, i) => !wasOpen[i] && campaign.open(i)), next = MAPS[current + 1]?.set === HERE.set && campaign.open(current + 1) && (won || medal) ? current + 1 : -1;
    $("onward").hidden = !tour || next < 0; if (next >= 0) { text($("onward"), `Mai departe: ${MAPS[next].name}`); $("onward").onclick = () => { $("end").close(); again(next); }; if (!$("onward").hidden) $("onward").focus(); }
    $("again").classList.toggle("quiet", !$("onward").hidden);
    rows($("end-stats"), [...(gain ? [["Stele câștigate", `+${gain}`, true]] : []), ...(fresh >= 0 ? [["Hartă nouă", MAPS[fresh].name, true]] : []), ["Puncte", count(score) + (news.score ? ", record nou" : ""), news.score], ["Dificultate", HARD[playedAt]], ...(best ? [["Recordul hărții", count(best.score)]] : []), endless ? ["Cele mai multe valuri", String(best?.wave ?? held) + (news.wave ? ", record nou" : ""), news.wave] : ["Vieți rămase", `${lives} din ${LEVEL.lives}`], ["Durată", clock(time) + (news.time ? ", cel mai bun timp" : ""), news.time], ["Inamici distruși", count(kills)]]); report();
  }
}

// ---- the small map, for the maps that don't fit on screen ----
const mini = $("mini"), pen = mini.getContext("2d"), INKS = ["#ffc44d", "#ff3b22", "#ff8fe0", "#ff3b22", "#ff3b2288"], WAYS = ["", "#ffa829", "#52c7ff", "#ff3329", "#33ffa0"]; let thumb, miniAt = 0;
function smallMap() {
  box.hidden = LEVEL.w <= 2000; if (box.hidden) return; dockMini();
  mini.width = 480; mini.height = Math.round(480 * LEVEL.h / LEVEL.w); thumb = new Image(); thumb.src = pictures(HERE.id).thumb;
}
/** Where it stands: the corner the player chose, or else the one that hides the least road on this map. */
const box = $("mini-box"), CORNERS = ["dj", "sj", "ss", "ds"]; let corner = "", folded = false;
try { corner = localStorage.getItem("td-colt") ?? ""; folded = localStorage.getItem("td-harta-mica") === "0"; } catch { /* default */ }
function quiet() {
  const w = LEVEL.w, h = LEVEL.h, near = 520, tally = { dj: 0, sj: 0, ss: 0, ds: 0 };
  LEVEL.routes.forEach(({ px, py }) => { for (let i = 0; i + 1 < px.length; i++) for (let k = 0; k < 12; k++) { const x = px[i] + (px[i + 1] - px[i]) * k / 12, y = py[i] + (py[i + 1] - py[i]) * k / 12, at = (y > h / 2 ? (x > w / 2 ? "dj" : "sj") : x > w / 2 ? "ds" : "ss"), dx = Math.min(x, w - x), dy = Math.min(y, h - y); if (x >= 0 && x <= w && y >= 0 && y <= h && dx < near && dy < near * .7) tally[at]++; } });
  const corners = (x, y) => { if (Math.min(y, h - y) < near * .7 && Math.min(x, w - x) < near) tally[y > h / 2 ? (x > w / 2 ? "dj" : "sj") : x > w / 2 ? "ds" : "ss"] += 60; };
  LEVEL.routes.forEach(({ px, py }) => { corners(px[0], py[0]); corners(px.at(-1), py.at(-1)); });   // where they come in and the base weigh the most
  return CORNERS.reduce((a, b) => tally[b] < tally[a] ? b : a);
}
function dockMini() {
  const at = small.matches ? "ss" : corner || quiet(); box.dataset.at = at; mini.hidden = folded; $("mini-move").hidden = folded || small.matches; text($("mini-show"), folded ? "Harta" : "Ascunde"); $("mini-show").title = `${folded ? "Arată" : "Ascunde"} harta mică. Tasta B`;
  if (at === "dj") $("dock").prepend(box); else if (box.parentElement !== $("stage")) $("dock").before(box);
}
$("mini-move").onclick = () => { corner = CORNERS[(CORNERS.indexOf(box.dataset.at) + 1) % 4]; dockMini(); $("mini-move").focus(); try { localStorage.setItem("td-colt", corner); } catch { /* this visit only */ } };
$("mini-show").onclick = () => { folded = !folded; dockMini(); try { localStorage.setItem("td-harta-mica", folded ? "0" : "1"); } catch { /* this visit only */ } };
small.addEventListener("change", () => { if (LEVEL && !box.hidden) dockMini(); });
function drawMini(now) {
  if (now - miniAt < 90) return; miniAt = now; placeNotes(); if (box.hidden || mini.hidden) return;
  const k = mini.width / LEVEL.w; pen.globalAlpha = 1; if (thumb.complete && thumb.naturalWidth) pen.drawImage(thumb, 0, 0, mini.width, mini.height); pen.fillStyle = "#0005"; pen.fillRect(0, 0, mini.width, mini.height);
  using.map((what, i) => [what, i]).sort((a, b) => a[0] - b[0]).forEach(([what, i]) => {   // the roads and lanes of the coming wave, a boss on top
    if (!what) return; let { px, py, air } = LEVEL.routes[i]; if (LEVEL.open && !air) { const n = game.td_way(handle, i, radarPtr, RADAR), at = [...floats(radarPtr, n * 2)]; px = at.filter((_, j) => j % 2 === 0); py = at.filter((_, j) => j % 2); } pen.beginPath(); px.forEach((x, j) => pen.lineTo(x * k, py[j] * k)); pen.lineJoin = "round";
    pen.setLineDash(air === 1 ? [10, 7] : []); pen.strokeStyle = "#000a"; pen.lineWidth = 7; pen.stroke(); pen.strokeStyle = WAYS[what]; pen.lineWidth = 4; pen.stroke();
  }); pen.setLineDash([]);
  const n = game.td_radar(handle, radarPtr, RADAR), dots = floats(radarPtr, n * 3);
  for (let i = 0; i < n; i++) { const what = dots[i * 3 + 2], r = [5, 4, 5, 10, 4][what]; pen.fillStyle = "#000"; pen.fillRect(dots[i * 3] * k - r / 2 - 1, dots[i * 3 + 1] * k - r / 2 - 1, r + 2, r + 2); pen.fillStyle = INKS[what]; pen.fillRect(dots[i * 3] * k - r / 2, dots[i * 3 + 1] * k - r / 2, r, r); }
  const [x0, y0] = camera.toMap(0, 0), [x1, y1] = camera.toMap(camera.w, camera.h); pen.strokeStyle = "#fff"; pen.lineWidth = 3; pen.strokeRect(x0 * k, y0 * k, (x1 - x0) * k, (y1 - y0) * k);
}
const jump = e => { const r = mini.getBoundingClientRect(); camera.go((e.clientX - r.left) / r.width * LEVEL.w, (e.clientY - r.top) / r.height * LEVEL.h); };
mini.onpointerdown = e => { mini.setPointerCapture(e.pointerId); jump(e); }; mini.onpointermove = e => { if (mini.hasPointerCapture(e.pointerId)) jump(e); };

/** Keeps the messages clear of whatever stands in the upper right corner. */
let clearAt = ""; function placeNotes() {
  if (small.matches) return; const s = view.getBoundingClientRect(); let y = 0;
  for (const el of [$("tools"), $("stats"), box]) { if (el.hidden) continue; const r = el.getBoundingClientRect(); if (r.height && r.right > s.right - 40 && r.top - s.top < s.height * .35) y = Math.max(y, r.bottom - s.top); }
  const v = `${Math.round(y + 8)}px`; if (v !== clearAt) $("notes").style.setProperty("--clear", clearAt = v);
}

/** What the next wave brings, by picture and number; hidden with -1. */
let foreseen = "";
function foresee(i) {
  const key = i < 0 ? "" : `${current}:${playedAt}:${i}`; if (key === foreseen) return;
  foreseen = key; $("coming").hidden = i < 0; if (i < 0) return;
  const sum = wavePlan(i + 1), sky = WEATHER[game.td_weather(handle, i + 1)];
  const cloud = document.createElement("span"); if (sky) { cloud.className = "weather"; cloud.innerHTML = sky.icon; cloud.append(sky.name); cloud.title = `${sky.short} ${sky.ready}`; }
  $("coming").replaceChildren(...(sky ? [cloud] : []), ...[...sum].sort((a, b) => isBoss(b[0]) - isBoss(a[0]) || b[0] - a[0]).map(([k, n]) => {
    const el = document.createElement("span"), img = new Image(), b = document.createElement("b"); img.src = `art/enemy-${k}.webp`; img.alt = ENEMIES[k].name; b.textContent = isBoss(k) ? (n > 1 ? `${n} boși` : "Boss") : n;
    game.td_foe(handle, k, i + 1, smallPtr, 3); const [hp, shield, armor] = floats(smallPtr, 3); el.title = `${ENEMIES[k].name}. Viață ${count(Math.round(hp))}${shield ? `, scut ${count(Math.round(shield))}` : ""}, blindaj ${num(armor, 1)}. ${ENEMIES[k].tip}`; el.classList.toggle("boss", isBoss(k)); el.classList.toggle("air", AIRBORNE.includes(k)); el.classList.toggle("sea", AFLOAT.includes(k)); el.append(img, b); return el;
  }));
}

/** The weather of the wave under way: in the bar at the top, over the map and in the sound. */
let sky = 0, shownSky = -1; const storm = createStorm(() => { if (sky === 2 && !paused && !over) sound.thunder(); });
function climate(s) {
  sky = s[4] === 1 ? game.td_weather(handle, 0) : 0; sound.weather(paused || over ? 0 : sky);
  if (sky === shownSky) return; shownSky = sky; $("sky").hidden = !sky; if (!sky) return;
  $("sky").lastElementChild.innerHTML = WEATHER[sky].icon; const name = document.createElement("i"); name.textContent = WEATHER[sky].name; $("sky").lastElementChild.append(name); $("sky").title = WEATHER[sky].short;
}
$("sky").onclick = () => { if (sky) say(`${WEATHER[sky].name}. ${WEATHER[sky].short}`, 6000); };

/** The first time in a match that a new kind of enemy arrives, says what is special about it. */
let met = new Set(), metWave = 0;
function meet(wave) {
  if (wave < metWave) { met = new Set(); metWave = 0; }
  if (wave === metWave || !wave) return;
  metWave = wave; const news = [...wavePlan(wave).keys()].filter(k => k > 2 && !met.has(k)).sort((a, b) => isBoss(b) - isBoss(a) || b - a);
  news.forEach(k => met.add(k)); if (news.length) say(`${ENEMIES[news[0]].name}: ${ENEMIES[news[0]].tip}`, 6500);
}

function boss(s) {
  const on = s[32] >= 0 && s[4] < 2; $("boss").hidden = !on; if (!on) return;
  text($("boss-name"), ENEMIES[s[32]].name); $("boss-hp").style.scale = `${s[33]} 1`; $("boss-shield").parentElement.hidden = s[34] < 0; $("boss-shield").style.scale = `${Math.max(s[34], 0)} 1`;
}

/** While wave `n` can be called, an arrow at the edge for each way in that is off screen. A road used for the first time is announced. */
const arrows = [$("from")]; let ins = [], insFor = "", using = [], told = "";
/** Before the first wave and while the match is paused, every way of the whole match shows, with the wave it is first used in. */
function survey() {
  const c = game.td_survey(handle, smallPtr, SMALL), f = [...floats(smallPtr, c * 4)], all = LEVEL.routes.map(() => 0);
  for (let n = 1; n <= game.td_waves(LEVEL.waves.length, playedAt) + (playedAt === INSANE ? 6 : 0); n++) waysOf(n).forEach((u, r) => { if (u) all[r] = [1, 2, 4][LEVEL.routes[r].air]; });
  return [Array.from({ length: c }, (_, i) => f.slice(i * 4, i * 4 + 4)), all];
}
function pointAt(n) {
  const scouting = playing && !over && (paused || n === 1), key = scouting ? `${current}:${playedAt}:tot` : n ? `${current}:${playedAt}:${n}` : "";
  game.td_scout(handle, scouting ? 1 : 0);
  if (key !== insFor) {
    insFor = key; if (scouting) [ins, using] = survey(); else ins = n ? entriesOf(n) : [];
    while (arrows.length < ins.length) { const el = arrows[0].cloneNode(true); el.removeAttribute("id"); el.classList.add("from"); $("stage").append(el); arrows.push(el); }
    if (!scouting) using = n ? waysOf(n) : [];
    const lane = (m, on) => waysOf(m).some((u, r) => u && LEVEL.routes[r].air === on), first = on => lane(n, on) && !Array.from({ length: n - 1 }, (_, i) => i + 1).some(m => lane(m, on)), fresh = air => LEVEL.routes.some((r, i) => r.wave === n && r.air === air && using[i]);
    if (!n || scouting && n > 1) notes.wave();
    else if (!scouting && told !== key) {   // the card of the coming wave: what it is made of, what is new about it, and the weather
      const sky = WEATHER[game.td_weather(handle, n)], kinds = [[0, "sol"], [1, "aer"], [2, "apa"]].filter(([a]) => lane(n, a)).map(k => k[1]), lines = [];
      if (first(2)) lines.push("Navele merg pe apă. Ce lovește la sol lovește și pe apă."); else if (n > 1 && fresh(2)) lines.push("Navele vin și pe o rută nouă.");
      if (first(1)) lines.push("Pregătește antiaeriene, laser, Tesla sau rachete."); else if (n > 1 && fresh(1)) lines.push("Aeronavele vin și dintr-o direcție nouă.");
      if (n > 1 && fresh(0)) lines.push("S-a deschis un drum nou."); if (sky) lines.push(`${sky.name}: ${sky.short}`);
      notes.wave(`Urmează valul ${n}`, [...wavePlan(n).keys()].some(isBoss) ? [...kinds, "boss"] : kinds, lines);
    }
    if (!scouting && n) told = key;
  }
  arrows.forEach((el, i) => {
    const [x, y] = ins[i] ? camera.toScreen(...ins[i]) : [0, 0], out = ins[i] && playing && !over && (x < -20 || y < -20 || x > camera.w + 20 || y > camera.h + 20);
    const here = scouting && ins[i] && !out; el.classList.toggle("here", !!here); el.hidden = !out && !here; if (el.hidden) return;
    const what = ins[i][2]; el.dataset.what = what; text(el.lastElementChild, scouting ? `${what === 2 ? "Pe sus" : what === 4 ? "Pe apă" : "Pe sol"}, din valul ${ins[i][3]}` : what === 3 ? "De aici vine un boss" : what === 2 ? "De aici vin aeronave" : what === 4 ? "De aici vin nave" : "De aici vin pe sol");
    const u = parseFloat(getComputedStyle(el).fontSize), w = el.offsetWidth / 2, h = el.offsetHeight / 2, px = Math.min(Math.max(x, w + u), camera.w - w - u), stand = view.getBoundingClientRect(); let py = Math.min(Math.max(y, h + u * 4.5), camera.h - h - u * 6);
    const low = $("coming").getBoundingClientRect().top - view.getBoundingClientRect().top - h - 6; if (low > 0 && px + w > camera.w - $("coming").offsetWidth - u && py > low) py = low;   // clear of the buttons and of the small map
    for (const it of [box, $("stats")]) if (!it.hidden) { const r = it.getBoundingClientRect(), s = view.getBoundingClientRect(), up = r.top - s.top - h - 6, down = r.bottom - s.top + h + 6; if (px - w < r.right - s.left && px + w > r.left - s.left && py > up && py < down) py = r.top - s.top > camera.h / 2 ? up : down; }
    const p = $("powers").getBoundingClientRect(), t = $("shop").getBoundingClientRect(); let ax = px; if (px + w < t.right - stand.left + 6) py = Math.min(py, t.top - stand.top - h - 6);   // off the weapons, and beside the powers
    if (px - w < p.right - stand.left && p.left < stand.left + 60 && py + h > p.top - stand.top && py - h < p.bottom - stand.top) ax = p.right - stand.left + w + 6;
    el.style.translate = `${ax - w}px ${py - h}px`; el.firstElementChild.style.rotate = `${Math.atan2(y - py, x - px)}rad`;
  });
}

function hear() {
  const n = game.td_sounds(handle, soundPtr, 192), list = floats(soundPtr, n * 3);
  for (let i = 0; i < n; i++) {
    const [x, y] = camera.toScreen(list[i * 3 + 1], list[i * 3 + 2]), side = (x / camera.w) * 2 - 1, up = (y / camera.h) * 2 - 1;
    const away = Math.max(0, Math.hypot(Math.max(Math.abs(side) - 1, 0), Math.max(Math.abs(up) - 1, 0)));   // 0 while on screen
    sound.play(list[i * 3], side, Math.min(1, .55 + .45 * camera.zoom) / (1 + away * 2.5));
  }
}

let last = performance.now(), owed = 0, drawn = 0;
const stats = createStats($("stats"), () => { const s = floats(hudPtr, HUD); return { sprites: drawn, enemies: s[6], towers: s[41], shells: s[42], particles: s[43], effects: s[44], calls: renderer.calls, memory: game.memory.buffer.byteLength, beat: 1 / beat, width: view.width, height: view.height }; });
function showStats() { const on = stats.toggle(); $("stats-open").setAttribute("aria-pressed", on); try { localStorage.setItem("td-statistici", on ? "1" : ""); } catch { /* this visit only */ } }
$("stats-open").onclick = showStats; try { if (localStorage.getItem("td-statistici")) showStats(); } catch { /* closed */ }
/** Draws fewer pixels while frames come late: on a phone down to one per CSS pixel, elsewhere down to three quarters of the screen's own. How fast the screen can go is measured while nothing is drawn, in the menu. */
const SHARP = [2, 1.5, 1.2, 1], COARSE = [1, .87, .75]; let sharp = 0, late = 0, beat = 1 / 60, times = [], heavy = 0, slowest = 0, helpless = false;
function fullDetail() { sharp = heavy = late = 0; helpless = false; times = []; renderer.sharpness = touch ? SHARP[0] : 9; renderer.coarse = 1; } if (touch) renderer.sharpness = SHARP[0];
function ease(dt, idle) {
  if (touch) { if (idle || clear || sharp === SHARP.length - 1) return; late = Math.max(0, late + (dt > .024 ? 1 : -1)); if (late > 90) { late = 0; renderer.sharpness = SHARP[++sharp]; } return; }
  if (document.hidden || dt <= 0) return; times.push(dt); if (times.length < 90) return;
  const mid = times.sort((a, b) => a - b)[45]; times = []; if (idle) { beat = Math.max(Math.min(beat, mid), 1 / 360); return; }
  if (clear || helpless) return; if (mid < beat * 1.35) { heavy = 0; return; }
  if (++heavy < 2) return; heavy = 0;
  if (sharp === COARSE.length - 1) { if (mid > slowest * .85) { fullDetail(); helpless = true; } return; }   // fewer pixels didn't help: something else holds it back
  if (!sharp) slowest = mid; renderer.coarse = COARSE[++sharp];
}
/** The daylight and the lamps, from how long the match has been played. The sun moves a little even while the clock jumps, as when a match is resumed. */
let hours = "ciclu", dark = 0, darkAt = 0; try { hours = localStorage.getItem("td-lumina") ?? hours; } catch { /* default */ }
document.querySelectorAll("#hours input").forEach(r => { r.checked = r.value === hours; r.onchange = () => { hours = r.value; try { localStorage.setItem("td-lumina", hours); } catch { /* this visit only */ } }; });
function light() {
  const goal = darkness(floats(hudPtr, HUD)[25], hours), now = performance.now(), most = (now - darkAt) / 1500; dark = now - darkAt > 1000 ? goal : dark + Math.max(-most, Math.min(most, goal - dark)); darkAt = now;
  return [daylight(dark, HERE.weather === "ash"), lampsAt(dark)];
}
function frame(now) {
  const dt = Math.min(Math.max((now - last) / 1000, 0), .1); last = now;   // the first frame can be stamped before `last`
  if (!playing) ease(dt, true);
  if (playing && !lost) try {
    for (const k of held) camera.pan(ARROWS[k][0] * dt * 900, ARROWS[k][1] * dt * 900);
    ease(dt, false); camera.update(dt, calm.matches); ghost();
    if (!paused && !over) owed += dt * SPEEDS[speed];
    const n = Math.min(Math.floor(owed / STEP), 24); owed = n === 24 ? 0 : owed - n * STEP;
    const began = performance.now(); if (n) game.td_step(handle, n); const moved = performance.now();
    hear();
    const c = game.td_draw(handle, listPtr, LIST) >>> 0;
    renderer.draw(shake(now, dt), floats(listPtr, LIST), c & 0xffff, c >>> 16, calm.matches ? 0 : now / 1000, sky, storm.flash(now, sky, paused || over || calm.matches), ...light()); hud(); showPowers(); drawMini(now); if (now - savedAt > 5000 && !paused) keep();
    drawn = c >>> 16; stats.frame(now, moved - began, performance.now() - moved);
  } catch (err) {   // after a trap the module refuses calls: a fresh one is the only way on
    playing = false; console.error(err); finish("Jocul s-a oprit", kept() ? "A apărut o eroare internă. Din „Alege altă hartă” poți continua de la ultima salvare." : "A apărut o eroare internă. Partida trebuie începută din nou.", "Începe din nou");
  }
  sound.play_on(playing && !over && !lost ? floats(hudPtr, HUD)[47] : 0, playing && !over && paused);
  requestAnimationFrame(frame);
}
menu(); if (touch) offerInstall();
requestAnimationFrame(frame);
