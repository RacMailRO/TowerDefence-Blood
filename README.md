# Tower defence în Blood

Pornește cu dublu clic pe `porneste.cmd`. Are nevoie de [Node](https://nodejs.org) 18 sau mai nou. Fereastra care apare ține serverul local, iar jocul se deschide singur în browser. Închizi fereastra când ai terminat. Pe alte sisteme: `node server.mjs`.

Serverul răspunde doar pe calculatorul tău. E nevoie de un browser cu WebGL2; internetul nu e necesar.

| Tastă | Ce face |
|---|---|
| 1 ... 9, Q, E, R, G, Y | Alege arma (Shift + clic pune mai multe la rând) |
| Clic dreapta, Esc | Renunță |
| N | Pornește valul următor |
| Spațiu, F | Pauză, viteză 1x / 2x / 4x |
| U, V | Îmbunătățește sau vinde turela selectată |
| Z, X, C | Alege prima, a doua sau a treia direcție, la nivelul 2 |
| T | Bani nelimitați, pentru teste |
| Rotiță, + și - | Mărește sau micșorează |
| Tras cu mouse-ul, WASD, săgeți | Deplasează harta |
| 0 | Arată cât mai mult din hartă |
| Clic pe harta mică | Te muți acolo. Stă în colțul care acoperă cel mai puțin drum; „Mută” o pune în alt colț |
| H | Deschide ghidul și oprește partida cât îl citești |
| B | Ascunde sau arată harta mică |
| I | Deschide statisticile: cadre pe secundă, procesor, memorie, obiecte și un grafic pe ultimul minut |
| M | Oprește sau pornește muzica și efectele |

## Campanie și joc liber

- O victorie pe o hartă, la orice dificultate, o deschide pe următoarea. Pe Insane contează de la medalia de bronz în sus. Hărțile jucate deja rămân deschise.
- O hartă deschisă se joacă oricând și separat, la „Joc liber”, cu recordurile ei și fără îmbunătățiri.
- Bronzul aduce o stea, argintul două, aurul trei, la fiecare hartă și dificultate. În total sunt 312, pe 26 de hărți: 20 cu drumuri și 6 de câmp deschis, fiecare set cu prima hartă deschisă de la început.
- În „Atelier” cheltui stelele pe șapte îmbunătățiri permanente, valabile în campanie. Le poți lua înapoi oricând.
- Pentru teste, adresa `http://localhost:4173/?toate` deschide toate hărțile.

## Editorul de hărți

- În lista de hărți, la „Hărțile tale”, „Creează o hartă” deschide editorul: drumuri (cel mult cinci intrări), trasee de avioane și de nave, apă, decor, opt peisaje, trei mărimi, hartă cu drumuri sau câmp deschis.
- Valurile se fac singure după două cursoare, numărul și dificultatea, și se pot schimba unul câte unul, cu vremea lor.
- Hărțile stau în browser. „Descarcă” le salvează ca fișier `.harta.json`, iar „Adaugă din fișier” le aduce pe alt aparat. Se joacă la orice dificultate, cu recorduri, dar nu dau stele.
- Piesele editorului sunt în `dist/decor/` și se fac cu `python art/decor.py <folder de lucru> dist` (Blender). Un nivel scos din editor se poate încerca și cu `node tools/bot.mjs nivel.json`.

## Pe telefon

Jocul se potrivește singur: butoane pentru deget, imagini mai mici și mai puțini pixeli dacă telefonul nu ține pasul.

- Un deget deplasează harta, două o măresc.
- Alegi turela, o tragi la locul ei sau atingi locul, apoi apeși „Construiește”.
- Prima deschidere propune instalarea. Instalat, jocul are iconița lui și ocupă tot ecranul. Instalarea merge doar de pe o adresă `https://`, deci după publicare. Pe iPhone se face din meniul de partajare, iar jocul arată pașii.
- Ca să încerci înainte de publicare, pornește `telefon.cmd` și deschide pe telefon adresa afișată. Telefonul trebuie să fie în aceeași rețea.

## Publicare pe server

1. Completează `FTP_USERNAME` și `FTP_PASSWORD` în `.env`. `FTP_DIR` e folderul de pe server, `public_html/joc` la contul principal cPanel.
2. Pornește `publica.cmd`. Trimite doar ce s-a schimbat și nu șterge nimic de pe server.

`publica.cmd --proba` arată ce ar trimite, fără să trimită. Conexiunea e criptată (FTP cu TLS). Dacă în folder există deja alt site, scriptul se oprește. `.env` nu se publică.

## Reguli

- Turelele puse înainte de valul 1 sunt gata pe loc. După pornirea lui, construcția durează 2-6 secunde, după armă.
- Îmbunătățirea durează mereu, iar turela nu trage în timpul ei.
- Nivelurile 1 și 2 sunt comune. La nivelul 3 alegi o direcție din trei, iar alegerea rămâne pentru turela aceea. Nivelurile 5 și 6 costă mult: sunt pentru finalul partidei și pentru Insane.
- Culoarea arată nivelul: metal simplu, verde, albastru, auriu, violet, roșu. Forma arată direcția.
- Două turnuri Tesla aflate în rază se leagă: fiecare lovește cu 25% mai tare și sare la încă un inamic. Laserele fac la fel, cu 20%. Contează cel mult două legături de turelă.
- Dificultatea schimbă viața și viteza inamicilor, banii și pauza dintre valuri. Pe Normal vin cu un sfert mai multe valuri decât pe Ușor, pe Greu cu jumătate, iar valul final al hărții rămâne ultimul. Fiecare dificultate are recordul și medalia ei.
- Insane nu se termină: după valurile hărții vin altele, tot mai grele, până cade baza. Se păstrează câte valuri ai rezistat. Bronz pentru toate valurile hărții, argint de la o dată și jumătate, aur de la de două ori.
- Hărțile 2-6 și 10-20 au mai multe drumuri pe sol, care se deschid pe parcurs. Au lungimi apropiate, între 73% și 121% din drumul principal. Inamicii se împart între ele.
- Hărțile 10-20 măsoară 4800 pe 2700, iar un drum are acolo între 5600 și 8800. Pe aceeași hartă drumurile diferă cu cel mult 12%, iar traseele aeriene au lungimi apropiate.
- Pe „Ultima redută” baza stă în mijlocul hărții și este atacată din toate părțile.
- Ce zboară are traseele lui, peste orice, din alte margini ale hărții. Poți construi sub ele. Unele valuri sunt doar aeriene, altele doar terestre, altele combinate.
- Pe hărțile „Strâmtoarea”, „Fiordul înghețat”, „Arhipelagul furtunilor” și „Ultima redută” vin și nave, pe una sau două rute pe apă. Ce lovește la sol lovește și navele, iar minele se așază și pe apă. În nivel, rutele lor stau în `naval`, lângă `air`.
- Unele valuri vin cu vreme rea, anunțată înainte lângă lista inamicilor. Nivelul le ține în `storms`, cu numărul valului și felul vremii. Vremea hărții revine și în valurile adăugate de dificultate.
- O rundă de zi și noapte ține nouă minute de joc. Noaptea nu schimbă regulile, doar aspectul. Din Opțiuni se poate alege mereu zi sau mereu noapte.
- Înainte de primul val și în pauză se văd toate traseele din partidă, fiecare cu valul din care se folosește. Cele care nu s-au deschis încă sunt puțin mai șterse.
- Înainte de primul val și în pauză, săgețile arată toate traseele: portocaliu pe sol, albastru în aer, verde pe apă, roșu pe unde vine un boss. În timpul jocului apare doar săgeata de la intrare, iar în dreapta un cartonaș spune ce aduce valul următor. Harta mică arată aceleași trasee.
- O partidă în care ai pornit banii nelimitați nu intră la recorduri și medalii.
- În tunel, vehiculele și soldații nu se văd și nu pot fi loviți. Pe dealul de deasupra poți construi. Aeronavele zboară peste munte. Harta mică arată mai șters ce e în tunel.
- Medalii: aur cu toate viețile, argint cu cel puțin 12 din 20, bronz pentru orice altă victorie.
- Recordurile se păstrează în browserul în care joci.

## Arme

| Armă | Lovește | Direcția 1 | Direcția 2 | Direcția 3 |
|---|---|---|---|---|
| Mitralieră | sol | Rotativă: trage tot mai repede | Calibru greu: trece prin blindaj | Gloanțe incendiare: focul trece de blindaj |
| Criogen | sol și aer | Îngheț total: oprește inamicii | Ger casant: inamicii primesc mai multe daune | Câmp de gheață pe drum |
| Antiaeriană | aer | Tir rapid: contra roiurilor de drone | Calibru mare: explozii largi, contra elicopterelor | Proiectile ghidate: contra Vulturului |
| Aruncător de flăcări | sol | Napalm: lasă drumul în flăcări | Flacără albastră: topește blindajul | Gaz toxic: trece de blindaj și de scut |
| Laser | sol și aer | Rază focalizată: pentru tancuri | Prismă: mai multe ținte | Pulsuri: grele, de foarte departe |
| Tun | sol | Perforant: lovește și în spate | Obuz de șoc: oprește inamicii o clipă | Mitralii: tot ce e într-un con, aproape |
| Tesla | sol și aer | Lanț lung: mulți inamici | Supraîncărcare: oprește ținta | Descărcare: tot ce e în rază |
| Rachete | sol și aer | Roi: multe rachete mici | Rachetă grea: cel mai puternic inamic | Croazieră: raza cea mai mare |
| Artilerie | sol | Baraj: trei obuze | Bombă grea: explozie uriașă | Mine: lăsate pe drum, în fața inamicilor |
| Radar | nu trage | Supraveghere: rază mult mai mare pentru vecini | Dirijarea focului: vecinii lovesc mai tare | Contrabruiaj: vecinii trag mai repede și nu pot fi bruiați |
| Tun electromagnetic | sol și aer | Străpungere: lovitură uriașă | Condensatori: trage des | Supratensiune: oprește inamicii |
| Generator | nu trage | Supraalimentare: vecinii trag mult mai repede | Atelier: lucrările din jur merg mai repede | Vistierie: aduce bani în timpul valurilor |
| Mine | sol | Antitanc: mine grele, trec prin blindaj | Câmp dens: multe mine mici | Electromagnetice: opresc inamicii |
| Hangar cu drone | sol și aer | Roi: multe drone mici | Bombardiere: bombe, doar pe sol | Interceptoare: rapide, lovesc dublu aeronavele |

În lista de arme, dunga portocalie înseamnă sol, cea albastră aer.

## Vreme

| Vreme | Hărți | Ce schimbă |
|---|---|---|
| Ceață | 2, 5, 6, 7, 10 | Raza turelelor scade cu 20%, în afară de cele din raza unui radar |
| Ploaie | 1, 2, 5, 6, 7, 10 | Tesla lovește cu 30% mai tare, flăcările cu 30% mai slab |
| Furtună de nisip | 3, 8 | Laserul pierde 25% din daune, aeronavele zboară cu 20% mai încet |
| Viscol | 4 | Turelele trag cu 10% mai rar, dar ce merge pe sol sau pe apă e cu 15% mai lent |
| Ploaie de cenușă | 9 | Raza turelelor scade cu 10%, flăcările ard cu 30% mai tare |

## Inamici

| Inamic | Ce are special |
|---|---|
| Soldat, mașină, tanc | Mulți, rapizi, respectiv blindați. Viață 38, 180 și 1000 în valul 1 |
| Elicopter | Zboară pe traseul lui. Viață 300 în valul 1 |
| Dronă | Mică și rapidă, zboară în roi |
| Vehicul de bruiaj | Oprește turelele din jur câteva secunde |
| Transportor blindat | Când e distrus, ies șase soldați |
| Tanc fantomă | Nu poate fi lovit până nu ajunge lângă o turelă sau în raza unui radar. Criogenul și exploziile îl dau de gol |
| Șalupă | Rapidă, vine în grup pe apă |
| Submarin | Coboară și iese la suprafață. Sub apă îl vede doar radarul, dar minele și exploziile îl lovesc |
| Distrugător | Blindat. Tunul lui scoate din luptă, pentru câteva secunde, cea mai apropiată turelă |
| Vehicul de reparații | Îi repară pe cei din jur, dar nu pe el. Două vehicule nu repară mai repede decât unul |
| Purtător de scut | Scutul oprește lovituri întregi și revine după o vreme. Tesla îi face daune triple |
| Mastodontul (hărțile 1, 3, 6, 7 și 9) | Boss. Lasă soldați în urma lui |
| Bastionul (hărțile 2, 4, 6, 7, 8, 9 și 10) | Boss cu scut mare, care revine |
| Vulturul (hărțile 5–10) | Boss aerian. Cheamă elicoptere |
| Portavionul (harta 10) | Boss pe apă. Lansează drone |

De la un val la altul crește viața inamicilor și li se îngroașă blindajul, deci spre final contează loviturile grele și armele care trec de blindaj. Ține mouse-ul pe un inamic din valul următor ca să vezi câtă viață și cât blindaj are atunci.

Boșii sunt greu de încetinit și costă 10 vieți dacă ajung la bază. Inamicii chemați de ei nu aduc bani sau puncte.
Deasupra butonului de val apar inamicii care urmează.

## Ce e în folder

- `dist/`: jocul gata făcut. `td.wasm` e logica, `date/` are câte un fișier pentru fiecare hartă și `joc.json` cu armele, `harti/<hartă>/` are imaginile ei, `art/` are turelele și inamicii
- `server.mjs`, `porneste.cmd`: serverul local
- `game/`: logica, în Blood (`arms.blood` are armele), și testele ei
- `game/powers.blood`: abilitățile jucătorului (lovitură aeriană, înghețare, reparația bazei) și încărcarea lor.
- `game/weather.blood`: ce face vremea cu armele și cu inamicii. Numele, anunțurile și sunetele ei sunt în `web/vreme.js`, desenul în `web/render.js`.
- `game/save.blood`: partida începută, scrisă ca JSON; pagina o ține în browser și o reia din meniu.
- `web/`: pagina, interfața, sunetul, muzica (`piese.js` o compune, `music.js` o cântă) și desenarea WebGL2. Sunetele și instrumentele se calculează în `game/sound.blood` și `game/music.blood`, fără înregistrări
- `levels/`: câte un fișier pentru fiecare hartă și `balans.json` cu prețurile și puterea armelor. `hartaN.teren.json` spune unde nu se poate construi
- `art/`: modelele și peisajele 3D, scrise ca scripturi Blender. `art/noapte.py` pune pe hartă felinarele, ferestrele luminate și lava care strălucește (`night.webp`), după `art/harti.py`
- `web/zi.js`: ora din zi și culoarea luminii. Luminile se adună în `web/render.js`
- `tools/`: construirea jocului și partidele de probă

## Versiuni și modificări

Versiunea curentă e în `VERSIUNE` și se vede sus în dreapta, în meniul cu hărți. Ce s-a schimbat în fiecare e în [CHANGELOG.md](CHANGELOG.md).

1. Orice modificare pornește dintr-un [issue](https://github.com/RacMailRO/TowerDefence-Blood/issues/new/choose).
2. Se lucrează pe o ramură separată. `node tools/versiune.mjs nou "Ce s-a schimbat"` crește versiunea și scrie în changelog (`repara` pentru reparații, `mare` pentru schimbări mari), apoi `node tools/build.mjs` reface `dist/`.
3. Se face un pull request care închide issue-ul. GitHub verifică dacă versiunea a crescut și are intrare în changelog.
4. După verificare, pull requestul intră în `main` ca un singur commit, deci fiecare commit are versiunea lui.

## Construire (Linux, Blood 0.0.28, Clang, wasm-ld, Node 22)

```sh
(cd game && blood test)              # testele regulilor
node tools/build.mjs                 # reface codul și datele din dist/
node tools/build.mjs --web-only      # la fel, fără recompilarea codului Blood
node tools/bot.mjs harta1 2          # partide de probă: harta, dificultatea 0, 1, 2 sau 3
ATELIER=3 node tools/bot.mjs harta1 2   # la fel, cu toate îmbunătățirile din campanie
node tools/arme.mjs 2000 tancuri     # compară armele la bani egali
```

Imaginile se refac cu Python 3.13 și `pip install bpy numpy scipy pillow`:

```sh
python art/plan.py levels/harta1.json                       # așază decorul și calculează terenul blocat
python art/mapgen.py levels/harta1.json out/harta1 2560 20  # 5120 pentru harta2 și hărțile de la 7 în sus, 7680 pentru harta6
python art/sprites.py out/sprites
python art/pack.py out/sprites dist harta1=out/harta1 harta2=out/harta2 harta3=out/harta3 harta4=out/harta4 harta5=out/harta5 harta6=out/harta6
python art/harti.py dist harta7=out/harta7                   # doar comprimă o hartă, fără turele și inamici
```

Dacă schimbi drumul sau decorul unei hărți, refă și imaginea ei. Dacă muți drumurile, mărește și `drawn` din nivel, ca o partidă începută pe drumurile vechi să nu mai fie continuată.
Fonturile Saira sunt sub licența OFL, din `web/fonts/`.
- `node tools/note.mjs` măsoară fiecare armă împotriva fiecărui inamic, la aceiași bani, și scrie notele din ghid în `levels/note.json`. Rulează-l după ce schimbi echilibrul.
