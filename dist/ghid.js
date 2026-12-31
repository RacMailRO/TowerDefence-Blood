import { num } from "./numere.js"; import { WEATHER } from "./vreme.js";
// The guide: what every weapon does, what it is good against and how it grows, and what every enemy is about.
// How good each weapon is against each enemy comes from levels/note.json, measured with equal money by tools/note.mjs.
const NOTES = {
  0: { effect: "Trage fără pauză într-o singură țintă. Blindajul scade din fiecare glonț, deci la nivelurile mici tancurile rezistă mult.", use: "Prima apărare a oricărei hărți. Pune-o la curbe, unde vede drumul cât mai mult." },
  8: { effect: "Proiectilele explodează lângă ținte și rănesc tot ce zboară în jur. Nu trage deloc la sol.", use: "Pune-o sub traseul albastru, unde se adună mai multe drumuri de zbor." },
  6: { effect: "Arde tot ce prinde în con. Inamicii mai ard câteva secunde după ce trec.", use: "Lipită de drum, la o curbă strânsă. Lângă un criogen ține inamicii mai mult în foc." },
  3: { effect: "Raza crește în putere cât timp rămâne pe aceeași țintă, apoi pornește de jos la următoarea.", use: "Contra țintelor mari: tancuri, boși, vehicule de bruiaj. Merge pe sol, pe apă și în aer." },
  1: { effect: "Un obuz greu, care rănește și ce e lângă țintă. Pe drum drept, direcția Perforant lovește toată coloana.", use: "Contra grupurilor. Obuzul ajunge cu întârziere, deci preferă inamicii încetiniți." },
  5: { effect: "Fulgerul lovește o țintă și sare la cele de lângă ea. Scuturile primesc daune triple. Două Tesla apropiate se leagă și lovesc mai tare.", use: "Contra purtătorilor de scut și a coloanelor de mașini." },
  4: { effect: "Lansează o salvă, iar fiecare rachetă își urmărește ținta până o ajunge.", use: "Rază mare, bună acolo unde nu ai loc lângă drum. Acoperă și cerul." },
  7: { effect: "Obuzele cad de sus pe o zonă largă, după câteva clipe. Nu poate lovi foarte aproape.", use: "În spate, departe de drum. Una singură ajută mai multe locuri deodată." },
  9: { help: true, effect: "Nu trage. Turelele din raza lui văd mai departe, iar tancurile fantomă și submarinele care intră în raza lui se văd. Mai multe radare nu se adună: contează cel mai bun.", use: "În mijlocul unui grup de turele puternice. Cu cât sunt mai multe în jur, cu atât merită mai mult." },
  10: { effect: "O lovitură care trece prin tot ce e pe linia ei, până la capătul razei. Își alege singur direcția în care nimerește cel mai mult.", use: "La capătul unei porțiuni drepte de drum, ca să prindă toată coloana." },
  11: { help: true, effect: "Nu trage. Turelele din raza lui trag mai repede. Se adună cu un radar, dar mai multe generatoare nu se adună între ele: contează cel mai bun.", use: "Între turele scumpe. Direcția Vistierie se plătește singură în câteva valuri, dacă o iei devreme." },
  12: { effect: "Aruncă mine pe drumul din raza ei până ajunge la numărul maxim, și înainte de val, și între valuri. Merg și pe apă. Mina explodează când calcă ceva pe ea.", use: "Aproape de o curbă, unde ajunge la mai mult drum. Nu vede inamicii, așa că lovește și tancurile fantomă. Când o vinzi, minele dispar." },
  13: { effect: "Trimite drone la inamicii din raza lui. Fiecare dronă își alege altă țintă, se rotește în jurul ei și trage până o distruge, apoi se întoarce.", use: "Departe de drum, unde alte arme nu ajung. Raza mare acoperă mai multe trasee deodată." },
  2: { help: true, reach: "Încetinește pe sol, pe apă și în aer", effect: "Pulsuri de frig care încetinesc tot ce e în rază, pe sol, pe apă și în aer. Nu produce daune. Dă de gol tancurile fantomă și submarinele.", use: "Lângă turelele puternice, ca inamicii să stea mai mult în raza lor. Boșii sunt încetiniți mai puțin." },
};
const RATES = ["nu îl lovește", "foarte slabă", "slabă", "bună", "foarte bună", "excelentă"], RULES = [
  ["Construcția", "Turelele puse înainte de valul 1 sunt gata pe loc. După aceea construcția durează, iar o turelă nu trage cât se îmbunătățește."],
  ["Direcțiile", "Nivelurile 1 și 2 sunt comune. La nivelul 3 alegi una din trei direcții și rămâi cu ea la turela aceea. Nivelurile 5 și 6 costă mult și sunt pentru finalul partidei și pentru Insane. Vânzarea dă înapoi 70% din bani."],
  ["Culorile", "Portocaliu înseamnă sol, albastru înseamnă aer, verde înseamnă apă, roșu înseamnă boss. Așa sunt colorate săgețile și harta mică. Semnul de pe fiecare armă folosește aceleași culori și arată ce poate lovi."],
  ["Pe apă", "Navele merg doar pe apă. Le lovește tot ce lovește la sol, iar minele se așază și pe apă. Submarinul nu poate fi țintit cât e scufundat, dacă nu e în raza unui radar. Distrugătorul scoate din luptă pentru câteva secunde cea mai apropiată turelă. Portavionul lansează drone, deci e nevoie și de antiaeriene."],
  ["Câmpul deschis","Pe hărțile din setul „Câmp deschis” nu e drum. Unde curge un râu se trece doar pe poduri, iar pe pod nu poți construi. Inamicii de pe sol merg spre bază pe calea cea mai scurtă și ocolesc tot ce pui, iar săgețile și harta mică arată pe unde. Când ocolul e lung, inamicii se împart: o parte din soldați și cele mai multe tancuri, transportoare și boși sparg pe drumul scurt, marcat cu săgeți roșii și cu un cerc pe arma vizată, iar ceilalți ocolesc. Dacă ai închis tot, sparg cu toții. Armele au rezistență, crescută de fiecare îmbunătățire. Le repari pe bani (X), iar una distrusă e pierdută."],
  ["Editorul de hărți", "În lista de hărți, la „Hărțile tale”, apasă „Creează o hartă”. Desenezi întâi drumul: începi de la margine și pui puncte până la bază. Un al doilea drum pornește tot de la margine și se termină pe cel dintâi. Apa se sapă trăgând, iar unde drumul trece peste ea apare singur un pod. Aeronavele și navele vin doar dacă le desenezi un traseu. Valurile se fac singure după două cursoare, câte și cât de grele, și le poți schimba apoi unul câte unul. Hărțile stau în browserul acesta: descarcă-le ca fișier ca să le muți pe alt aparat sau să le dai cuiva."],
  ["Baricadele", "Se pun pe drum, cel mult patru deodată (tasta C). Inamicii fără zbor le ocolesc când celălalt drum e mai scurt decât timpul în care le-ar sparge. Altfel se opresc și trag, chiar în bătaia armelor tale. Tancurile și boșii le sparg repede. Le repari (X) și le întărești (U) pe bani, iar una căzută nu mai dă nimic înapoi."],
  ["Ținta", "Alegi o turelă și îi spui pe cine să lovească întâi: primul de pe drum, cel mai puternic, cel mai apropiat, cel mai slab sau aeronavele. Pe Automat, fiecare armă alege singură ce i se potrivește. Tasta O trece la următoarea variantă. Armele care lovesc tot ce e în rază sau pe linie nu au ce alege."],
  ["Reluarea", "Dacă baza cade, poți relua partida de la oricare dintre valurile jucate, cu turelele, banii și viețile de atunci. O victorie după reluare aduce cel mult bronz și nu intră la recorduri, dar deschide harta următoare."],
  ["Raportul", "La sfârșitul partidei vezi ce daune a produs fiecare turelă și câți inamici a distrus, chiar dacă ai vândut-o. Criogenul, radarul și generatorul îi ajută pe vecini, așa că apar ca sprijin."],
  ["Traseele", "Înainte de primul val și în pauză, harta arată toate traseele din partidă și valul din care se folosește fiecare. În timpul jocului apare doar săgeata de la intrarea pe unde vine valul, în culoarea lui. În dreapta, un cartonaș spune ce aduce valul următor: pe sol, pe sus, pe apă sau cu boss."],
  ["Dificultatea", "Schimbă viața și viteza inamicilor, banii, pauza dintre valuri și numărul lor. Față de Ușor, pe Normal vin cu un sfert mai multe valuri, iar pe Greu cu jumătate. Cele în plus vin înaintea valului final al hărții. Insane nu are sfârșit."],
  ["Ziua și noaptea", "Partida începe dimineața. După aproape trei minute de joc se înserează, apoi se aprind felinarele, ferestrele și farurile, iar după încă trei-patru minute se face iar ziuă. Schimbă doar cum arată harta, nu și lupta. Din Opțiuni poți alege mereu zi sau mereu noapte."],
  ["Vremea", `Unele valuri vin cu vreme rea, anunțată înainte lângă lista inamicilor. ${WEATHER.slice(1).map(w => `${w.name}: ${w.short.startsWith("Tesla") ? w.short : w.short[0].toLowerCase() + w.short.slice(1)}`).join(" ")} Vremea ține până pornește valul următor.`],
  ["Nivelurile", "Culoarea arată nivelul: metal simplu, verde, albastru, auriu, violet, roșu. Forma arată direcția."],
  ["Legăturile", "Două turnuri Tesla se leagă dacă unul e în raza celuilalt: fiecare lovește cu 25% mai tare și sare la încă un inamic. Laserele fac la fel, cu 20%. Contează cel mult două legături de turelă."],
  ["Blindajul", "Scade o parte fixă din fiecare lovitură. Loviturile mari trec mai ușor decât multe lovituri mici."],
  ["Valurile târzii", "De la un val la altul crește viața inamicilor și li se îngroașă blindajul. Ține mouse-ul pe un inamic din valul următor ca să vezi cât are atunci. Lungimea barei de viață arată cât de rezistent e fiecare tip."],
  ["Valul chemat devreme", "Pornește valul înainte de termen și primești bani în plus."],
  ["Abilitățile", "Se încarcă singure cât timp vin valurile. Lovitura aeriană (J) lasă șapte bombe de-a lungul drumului și lovește doar la sol. Înghețarea (K) oprește tot ce e pe hartă 3 secunde, boșii mai puțin. Reparația (L) dă înapoi două vieți, dar viețile reparate nu ajută la medalie."],
  ["Stelele", "Bronzul aduce o stea, argintul două, aurul trei. Se numără la fiecare hartă și dificultate, din campanie și din jocul liber. Le cheltui în atelier, iar îmbunătățirile de acolo merg doar în campanie."],
  ["Hărțile", "O victorie pe o hartă o deschide pe următoarea. O hartă deschisă se joacă oricând și separat, la Joc liber."],
];
const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const pic = (src, alt = "") => make("img", { src, alt });
// The variants as numbered in game/sim.blood, in the order the guide shows them: two shared levels, then four of each direction.
const ORDER = [0, 1, 2, 3, 8, 9, 4, 5, 10, 11, 6, 7, 12, 13], levelOf = c => c < 2 ? c + 1 : 3 + (c - 2) % 4, wayAt = c => c < 2 ? 0 : 1 + Math.floor((c - 2) / 4);
const narrow = matchMedia("(pointer: coarse) and (max-width: 700px) and (orientation: portrait)");   // as in style.css
const COSTS = ["Preț", "Durată", "Foc la", "Salvă la", "Puls la", "O mină la", "Bombă la"];   // less is better
/** The number a bar stands for: the most that the text promises. Words such as "tot conul" count as everything. */
const size = v => { const n = (v ?? "").replace(/\.(?=\d{3})/g, "").replaceAll(",", ".").match(/\d+(\.\d+)?/g); return !v ? 0 : n ? +n.at(-1) : Infinity; };
/** `facts(kind, def, variant, format)` gives the numbers of a weapon, as in the turret panel. `notes[weapon][enemy]` holds, for each direction, how tough enemies it holds, in powers of two. */
export function createGuide(root, { turrets, enemies, hits, towers, foes, notes, facts }) {
  const f = (n, d = 0) => num(n, d), body = root.querySelector("#guide-body"), list = root.querySelector("#guide-list"), tip = root.querySelector("#guide-tip");
  const top = enemies.map((_, k) => Math.max(...Object.values(notes).flatMap(n => n[k])));
  /** 0 can't hit it, 1 to 5 by how far it is behind the best weapon against this enemy. */
  const rate = (at, k) => { const n = notes[at]?.[k]; if (!n) return -1; const gap = top[k] - Math.max(...n); return Math.max(...n) < -8 ? 0 : gap <= .8 ? 5 : gap <= 1.6 ? 4 : gap <= 2.4 ? 3 : gap <= 3.4 ? 2 : 1; };
  const bars = n => { const s = make("span", { className: "rate" }, ...[1, 2, 3, 4, 5].map(i => make("i", { className: i <= n ? "on" : "" }))); return s; };
  /** Something whose explanation shows under the pointer, on focus or on a tap. */
  const hint = (el, title, ...lines) => { el.tip = [title, ...lines.filter(Boolean)]; el.classList.add("tip"); el.tabIndex = 0; return el; };
  const bestWay = (t, k) => { const n = notes[t.at][k], m = Math.max(...n); return Math.max(...n) - Math.min(...n) < .4 ? "" : `Cea mai bună direcție: ${t.ways[n.indexOf(m)][0]}.`; };
  function explain(el) {
    tip.hidden = !el; if (!el) return;
    tip.replaceChildren(make("b", { textContent: el.tip[0] }), ...el.tip.slice(1).map(x => make("span", { textContent: x })));
    const r = el.getBoundingClientRect(), g = root.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight, low = r.bottom + 6 + h > g.bottom - 6;
    tip.style.left = `${Math.min(Math.max(r.left + r.width / 2 - w / 2, g.left + 8), g.right - w - 8) - g.left}px`; tip.style.top = `${(low ? r.top - h - 6 : r.bottom + 6) - g.top}px`;
  }
  const over = e => explain(e.target.closest?.(".tip")); root.addEventListener("pointerover", over); root.addEventListener("focusin", over); root.addEventListener("click", over); root.addEventListener("pointerleave", () => explain(null)); body.addEventListener("scroll", () => explain(null));
  let column = 0;
  /** All fourteen variants side by side: a picture on top, a bar for each number below. The chosen one is written out on the right. */
  function matrix(t) {
    const def = towers[t.at], all = ORDER.map(v => [["Preț", f(def.cost[v])], ["Durată", `${f(def.work[v])} s`], ...facts(t.at, def, v, f)]), names = [...new Set(all.flatMap(a => a.map(([n]) => n)))].filter(n => n !== "Lovește" && n !== "Preț" && n !== "Durată").concat("Preț", "Durată");
    const grid = make("div", { className: `matrix${names.length > 8 ? " dense" : ""}` }), cells = ORDER.map(() => []), reads = [], what = make("p", { className: "chosen" });
    const put = (el, c) => { if (c >= 0) { cells[c].push(el); el.dataset.c = c; if (c === 2 || c === 6 || c === 10) el.classList.add("first"); } grid.append(el); return el; };
    grid.append(make("span"), make("b", { className: "common", textContent: "Comun" }), ...t.ways.map(([n, d]) => hint(make("b", { className: "way", textContent: n }), n, d)), make("span"));
    grid.append(make("span"));
    ORDER.forEach((v, c) => { const b = make("button", { ariaLabel: `Nivel ${levelOf(c)}${wayAt(c) ? `, ${t.ways[wayAt(c) - 1][0]}` : ""}` }, pic(`art/arma-${t.pic}${v}.webp`), make("span", { textContent: levelOf(c) })); b.onfocus = b.onclick = () => choose(c); put(b, c); });
    const head = make("b", { className: "read head" }); grid.append(head);
    for (const n of names) {
      const values = all.map(a => a.find(([m]) => m === n)?.[1]), sizes = values.map(size), most = Math.max(...sizes.filter(Number.isFinite), 0) || 1;
      const out = make("b", { className: "read" }); reads.push([out, values]); grid.append(make("span", { className: "name", textContent: n })); if (narrow.matches) grid.append(out);
      sizes.forEach((x, c) => { const i = make("i"); i.style.height = x === Infinity ? "100%" : x ? `${Math.max(6, x / most * 100)}%` : "0"; put(make("span", { className: `cell${COSTS.includes(n) ? " cost" : ""}${x === Infinity ? " every" : ""}` }, i), c); });
      if (!narrow.matches) grid.append(out);
    }
    function choose(c) {
      column = c; cells.forEach((l, i) => l.forEach(el => el.classList.toggle("on", i === c)));
      head.textContent = `Nivel ${levelOf(c)}`; reads.forEach(([el, v]) => { el.textContent = v[c] ?? "nu are"; el.classList.toggle("none", !v[c]); });
      const w = wayAt(c); what.replaceChildren(make("b", { textContent: w ? t.ways[w - 1][0] : "Nivelurile comune" }), w ? t.ways[w - 1][1] : "La nivelul 3 alegi una dintre cele trei direcții.");
    }
    grid.addEventListener("pointerover", e => { const c = e.target.closest("[data-c]")?.dataset.c; if (c) choose(+c); }); choose(column);
    return [what, grid];
  }
  function weapon(t) {
    const note = NOTES[t.at], measured = notes[t.at];
    const versus = measured ? make("ul", { className: "versus" }, ...enemies.map((e, k) => { const n = rate(t.at, k), li = hint(make("li", { className: n ? "" : "never" }, pic(`art/enemy-${k}.webp`, e.name), bars(n)), e.name, `Armă ${RATES[n]}`.replace("Armă nu", "Nu"), n ? bestWay(t, k) : ""); return li; })) : null;
    const more = hint(make("span", { className: "more", textContent: "Cum o folosești" }), t.name, note.effect, note.use);
    return [make("header", {}, pic(`art/arma-${t.pic}3.webp`), make("div", {}, make("h2", { textContent: t.name }), make("p", { className: "reach", textContent: note.reach ?? (note.help ? "Ajută turelele din jur" : `Lovește: ${hits[t.at]}`) }), make("p", { textContent: t.hint })), more), ...(versus ? [versus] : []), ...matrix(t)];
  }
  function enemy(k) {
    const e = enemies[k], d = foes[k], stats = [["Viață", f(d.hp)], ...(d.shield ? [["Scut", f(d.shield)]] : []), ["Blindaj", f(d.armor)], ["Viteză", f(d.speed)], ["Vieți pierdute la bază", f(d.lives)], ["Bani", f(d.bounty)]];
    const rated = turrets.filter(t => notes[t.at]).map(t => [t, rate(t.at, k)]).sort((a, b) => b[1] - a[1] || Math.max(...notes[b[0].at][k]) - Math.max(...notes[a[0].at][k]));
    const card = ([t, n]) => hint(make("li", { className: n ? "" : "never" }, pic(`art/shop-${t.pic}.webp`), make("span", { textContent: t.short ?? t.name }), bars(n)), t.name, `Armă ${RATES[n]} împotriva lui, la aceiași bani.`.replace(/^Armă nu îl lovește.*/, "Nu îl poate lovi."), n ? bestWay(t, k) : "");
    const helper = t => hint(make("li", {}, pic(`art/shop-${t.pic}.webp`), make("span", { textContent: t.short ?? t.name })), t.name, t.hint);
    return [make("header", {}, pic(`art/enemy-${k}.webp`), make("div", {}, make("h2", { textContent: e.name }), make("p", { className: "reach", textContent: ["Merge pe drum", "Zboară pe traseul aerian", "Merge pe apă"][d.fly] }), make("p", { textContent: e.tip }))),
      make("dl", { className: "tiles", title: "Viața și blindajul sunt cele din valul 1 și cresc de la un val la altul" }, ...stats.map(([a, b]) => make("div", {}, make("dt", { textContent: a }), make("dd", { textContent: b })))),
      make("h3", { textContent: "Arme, de la cea mai bună la cea mai slabă" }), make("ul", { className: "best" }, ...rated.map(card)), make("h3", { textContent: "Le ajută pe celelalte" }), make("ul", { className: "best" }, ...turrets.filter(t => !notes[t.at]).map(helper))];
  }
  const PAGES = { arme: { items: turrets.map(t => [t.name, `art/shop-${t.pic}.webp`]), show: i => weapon(turrets[i]) }, inamici: { items: enemies.map((e, k) => [e.name, `art/enemy-${k}.webp`]), show: enemy },
    reguli: { items: [], show: () => [make("dl", { className: "rules" }, ...RULES.flatMap(([a, b]) => [make("dt", { textContent: a }), make("dd", { textContent: b })]))] } };
  let page = "arme"; const at = { arme: 0, inamici: 0, reguli: 0 };
  const show = () => { body.replaceChildren(...PAGES[page].show(at[page])); body.scrollTop = 0; explain(null); };
  function turn(name) {
    page = name; list.hidden = !PAGES[name].items.length; root.querySelector(`#guide-pages [value=${name}]`).checked = true;
    list.replaceChildren(...PAGES[name].items.map(([n, src], i) => { const r = make("input", { type: "radio", name: "guide-item", checked: i === at[name] }); r.onchange = () => { at[name] = i; show(); }; return make("label", {}, r, pic(src), make("span", { textContent: n })); }));
    show();
  }
  root.querySelectorAll("#guide-pages input").forEach(r => { r.onchange = () => turn(r.value); });
  return { open(kind = -1, variant = 0) { if (kind >= 0) { page = "arme"; at.arme = Math.max(0, turrets.findIndex(t => t.at === kind)); column = Math.max(0, ORDER.indexOf(variant)); } turn(page); if (!root.open) root.showModal(); } };
}
