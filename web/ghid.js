// The guide: what every weapon does, what it is good against and how it grows, and what every enemy is about.
// `against` rates a weapon by enemy number: 3 very good, 2 good, 1 weak, 0 can't hit it. Measured with equal money, see tools/arme.mjs.
const NOTES = {
  0: { effect: "Trage fără pauză într-o singură țintă. Blindajul scade din fiecare glonț, deci la nivelurile mici tancurile rezistă mult.", use: "Prima apărare a oricărei hărți. Pune-o la curbe, unde vede drumul cât mai mult.", against: [2, 3, 3, 0, 3, 3, 2, 2, 0, 0, 3, 2, 3] },
  8: { effect: "Proiectilele explodează lângă ținte și rănesc tot ce zboară în jur. Nu trage deloc la sol.", use: "Pune-o sub traseul albastru, unde se adună mai multe drumuri de zbor.", against: [0, 0, 0, 3, 0, 0, 0, 0, 3, 3, 0, 0, 0] },
  6: { effect: "Arde tot ce prinde în con. Inamicii mai ard câteva secunde după ce trec.", use: "Lipită de drum, la o curbă strânsă. Lângă un criogen ține inamicii mai mult în foc.", against: [2, 3, 2, 0, 2, 2, 1, 1, 0, 0, 1, 2, 1] },
  3: { effect: "Raza crește în putere cât timp rămâne pe aceeași țintă, apoi pornește de jos la următoarea.", use: "Contra țintelor mari: tancuri, boși, vehicule de bruiaj. Merge și pe sol, și în aer.", against: [2, 3, 3, 2, 3, 3, 3, 3, 3, 1, 3, 3, 2] },
  1: { effect: "Un obuz greu, care rănește și ce e lângă țintă. Pe drum drept, direcția Perforant lovește toată coloana.", use: "Contra grupurilor. Obuzul ajunge cu întârziere, deci preferă inamicii încetiniți.", against: [3, 2, 2, 0, 2, 2, 2, 2, 0, 0, 2, 2, 1] },
  5: { effect: "Fulgerul lovește o țintă și sare la cele de lângă ea. Scuturile primesc daune triple. Două Tesla apropiate se leagă și lovesc mai tare.", use: "Contra purtătorilor de scut și a coloanelor de mașini.", against: [1, 3, 2, 2, 2, 3, 1, 1, 1, 1, 2, 2, 1] },
  4: { effect: "Lansează o salvă, iar fiecare rachetă își urmărește ținta până o ajunge.", use: "Rază mare, bună acolo unde nu ai loc lângă drum. Acoperă și cerul.", against: [2, 2, 2, 1, 2, 2, 2, 2, 2, 1, 2, 2, 2] },
  7: { effect: "Obuzele cad de sus pe o zonă largă, după câteva clipe. Nu poate lovi foarte aproape.", use: "În spate, departe de drum. Una singură ajută mai multe locuri deodată.", against: [3, 3, 3, 0, 3, 3, 2, 2, 0, 0, 3, 3, 1] },
  9: { help: true, effect: "Nu trage. Turelele din raza lui văd mai departe, iar tancurile fantomă care intră în raza lui se văd. Mai multe radare nu se adună: contează cel mai bun.", use: "În mijlocul unui grup de turele puternice. Cu cât sunt mai multe în jur, cu atât merită mai mult.", against: null },
  10: { effect: "O lovitură care trece prin tot ce e pe linia ei, până la capătul razei. Își alege singur direcția în care nimerește cel mai mult.", use: "La capătul unei porțiuni drepte de drum, ca să prindă toată coloana.", against: [2, 2, 3, 2, 3, 3, 3, 3, 3, 2, 3, 3, 2] },
  11: { help: true, effect: "Nu trage. Turelele din raza lui trag mai repede. Se adună cu un radar, dar mai multe generatoare nu se adună între ele: contează cel mai bun.", use: "Între turele scumpe. Direcția Vistierie se plătește singură în câteva valuri, dacă o iei devreme.", against: null },
  12: { effect: "Aruncă mine pe drumul din raza ei până ajunge la numărul maxim, și înainte de val, și între valuri. Mina explodează când calcă ceva pe ea.", use: "Aproape de o curbă, unde ajunge la mai mult drum. Nu vede inamicii, așa că lovește și tancurile fantomă. Când o vinzi, minele dispar.", against: [3, 3, 2, 0, 2, 2, 1, 1, 0, 0, 2, 3, 3] },
  13: { effect: "Trimite drone la inamicii din raza lui. Fiecare dronă își alege altă țintă, se rotește în jurul ei și trage până o distruge, apoi se întoarce.", use: "Departe de drum, unde alte arme nu ajung. Raza mare acoperă mai multe trasee deodată.", against: [2, 3, 2, 2, 3, 3, 3, 3, 3, 2, 3, 3, 1] },
  2: { effect: "Pulsuri de frig care încetinesc tot ce e în rază, pe sol și în aer. Nu produce daune. Îi dă de gol pe tancurile fantomă.", use: "Lângă turelele puternice, ca inamicii să stea mai mult în raza lor. Boșii sunt încetiniți mai puțin.", against: null },
};
const RATES = ["nu lovește", "slabă", "bună", "foarte bună"], RULES = [
  ["Construcția", "Turelele puse înainte de valul 1 sunt gata pe loc. După aceea construcția durează, iar o turelă nu trage cât se îmbunătățește."],
  ["Direcțiile", "Nivelurile 1 și 2 sunt comune. La nivelul 3 alegi una din trei direcții și rămâi cu ea la turela aceea. Nivelurile 5 și 6 costă mult și sunt pentru finalul partidei și pentru Insane. Vânzarea dă înapoi 70% din bani."],
  ["Culorile", "Portocaliu înseamnă sol, albastru înseamnă aer, roșu înseamnă boss. Așa sunt colorate săgețile, harta mică și dungile de pe arme."],
  ["Traseele", "Înainte de primul val și în pauză, harta arată toate traseele din partidă și valul din care se folosește fiecare. Între valuri rămân doar cele ale valului următor."],
  ["Nivelurile", "Culoarea arată nivelul: metal simplu, verde, albastru, auriu, violet, roșu. Forma arată direcția."],
  ["Legăturile", "Două turnuri Tesla se leagă dacă unul e în raza celuilalt: fiecare lovește cu 25% mai tare și sare la încă un inamic. Laserele fac la fel, cu 20%. Contează cel mult două legături de turelă."],
  ["Blindajul", "Scade o parte fixă din fiecare lovitură. Loviturile mari trec mai ușor decât multe lovituri mici."],
  ["Valurile târzii", "De la un val la altul crește viața inamicilor și li se îngroașă blindajul. Ține mouse-ul pe un inamic din valul următor ca să vezi cât are atunci. Lungimea barei de viață arată cât de rezistent e fiecare tip."],
  ["Valul chemat devreme", "Pornește valul înainte de termen și primești bani în plus."],
  ["Stelele", "Bronzul aduce o stea, argintul două, aurul trei. Se numără la fiecare hartă și dificultate, din campanie și din jocul liber. Le cheltui în atelier, iar îmbunătățirile de acolo merg doar în campanie."],
  ["Hărțile", "O victorie pe o hartă o deschide pe următoarea. O hartă deschisă se joacă oricând și separat, la Joc liber."],
];
const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const pic = (src, alt = "") => make("img", { src, alt });
/** `facts(kind, def, variant, format)` gives the numbers of a weapon, as in the turret panel. */
export function createGuide(root, { turrets, enemies, hits, towers, foes, facts }) {
  const f = (n, d = 0) => n.toLocaleString("ro-RO", { maximumFractionDigits: d }), body = root.querySelector("#guide-body"), list = root.querySelector("#guide-list");
  const bars = n => { const s = make("span", { className: "rate" }); s.dataset.n = n; s.append(make("i"), make("i"), make("i")); return s; };
  function weapon(t) {
    const def = towers[t.at], note = NOTES[t.at], cols = [0, 1, 2, 3, 8, 9, 4, 5, 10, 11, 6, 7, 12, 13], all = cols.map(v => facts(t.at, def, v, f)), names = [...new Set(all.flatMap(a => a.map(([n]) => n)))].filter(n => n !== "Lovește");
    const table = make("table"), head = table.createTHead(), groups = head.insertRow(), levels = head.insertRow(), tb = table.createTBody();
    const th = (row, txt, span = 1, ...kids) => { const c = make("th", { colSpan: span, scope: "col" }, ...kids, txt); row.append(c); return c; };
    th(groups, ""); th(groups, "Comun", 2); t.ways.forEach(([n]) => th(groups, n, 4).classList.add("way"));
    th(levels, ""); cols.forEach(v => th(levels, `Nivel ${v < 8 ? v < 2 ? v + 1 : 3 + v % 2 : 5 + v % 2}`, 1, pic(`art/arma-${t.pic}${v}.webp`)));
    const line = (name, values) => { const r = tb.insertRow(); r.append(make("th", { scope: "row", textContent: name })); values.forEach(x => { r.insertCell().textContent = x; }); };
    line("Preț", cols.map(v => f(def.cost[v]))); line("Durată", cols.map(v => `${f(def.work[v])} s`));
    names.forEach(n => line(n, all.map(a => a.find(([m]) => m === n)?.[1] ?? "")));
    const ways = make("dl", { className: "ways" }, ...t.ways.flatMap(([n, d]) => [make("dt", { textContent: n }), make("dd", { textContent: d })]));
    const versus = note.against ? make("ul", { className: "versus", title: "Notele sunt pentru turele îmbunătățite" }, ...note.against.map((n, k) => { const li = make("li", {}, pic(`art/enemy-${k}.webp`), make("span", { textContent: enemies[k].name }), bars(n)); li.title = `${enemies[k].name}: ${RATES[n]}`; li.lastChild.setAttribute("role", "img"); li.lastChild.ariaLabel = RATES[n]; return li; })) : null;
    return [make("header", {}, pic(`art/arma-${t.pic}3.webp`), make("div", {}, make("h2", { textContent: t.name }), make("p", { className: "reach", textContent: note.help ? "Ajută turelele din jur" : `Lovește: ${hits[t.at]}` }))),
      make("p", { textContent: note.effect }), make("p", { textContent: note.use }),
      ...(versus ? [make("h3", { textContent: "Împotriva inamicilor, la aceiași bani" }), versus] : []),
      make("h3", { textContent: "Direcții de la nivelul 3" }), ways, make("h3", { textContent: "Niveluri" }), make("div", { className: "wide-table", tabIndex: 0, role: "region", ariaLabel: "Niveluri" }, table)];
  }
  function enemy(k) {
    const e = enemies[k], d = foes[k], best = turrets.filter(t => NOTES[t.at].against?.[k] === 3), some = best.length ? best : turrets.filter(t => NOTES[t.at].against?.[k] === 2);
    const stats = [["Viață în valul 1", f(d.hp)], ...(d.shield ? [["Scut", f(d.shield)]] : []), ["Blindaj în valul 1", f(d.armor)], ["Viteză", f(d.speed)], ["Vieți pierdute la bază", f(d.lives)], ["Bani", f(d.bounty)]];
    return [make("header", {}, pic(`art/enemy-${k}.webp`), make("div", {}, make("h2", { textContent: e.name }), make("p", { className: "reach", textContent: d.fly ? "Zboară pe traseul aerian" : "Merge pe drum" }))), make("p", { textContent: e.tip }),
      make("dl", { className: "stats" }, ...stats.flatMap(([a, b]) => [make("dt", { textContent: a }), make("dd", { textContent: b })])),
      make("h3", { textContent: "Arme potrivite" }), make("ul", { className: "best" }, ...some.map(t => make("li", {}, pic(`art/shop-${t.pic}.webp`), make("span", { textContent: t.name }))))];
  }
  const PAGES = { arme: { items: turrets.map(t => [t.name, `art/shop-${t.pic}.webp`]), show: i => weapon(turrets[i]) }, inamici: { items: enemies.map((e, k) => [e.name, `art/enemy-${k}.webp`]), show: enemy },
    reguli: { items: [], show: () => [make("dl", { className: "rules" }, ...RULES.flatMap(([a, b]) => [make("dt", { textContent: a }), make("dd", { textContent: b })]))] } };
  let page = "arme"; const at = { arme: 0, inamici: 0, reguli: 0 };
  const show = () => { body.replaceChildren(...PAGES[page].show(at[page])); body.scrollTop = 0; };
  function turn(name) {
    page = name; list.hidden = !PAGES[name].items.length; root.querySelector(`#guide-pages [value=${name}]`).checked = true;
    list.replaceChildren(...PAGES[name].items.map(([n, src], i) => { const r = make("input", { type: "radio", name: "guide-item", checked: i === at[name] }); r.onchange = () => { at[name] = i; show(); }; return make("label", {}, r, pic(src), make("span", { textContent: n })); }));
    show();
  }
  root.querySelectorAll("#guide-pages input").forEach(r => { r.onchange = () => turn(r.value); });
  return { open(kind = -1) { if (kind >= 0) { page = "arme"; at.arme = Math.max(0, turrets.findIndex(t => t.at === kind)); } turn(page); if (!root.open) root.showModal(); } };
}
