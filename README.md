# WattWind

Statische webapp (HTML, CSS, JavaScript-modules, Three.js r180). Geen bouwstap nodig: zet de map achter een webserver, bijvoorbeeld `python -m http.server`, en open `index.html`.

## Fietsen en wielen toevoegen

1. **In de app**: knop "Fiets toevoegen" of "Wielset toevoegen". Je vult de geometrietabel van de fabrikant in. Het frame wordt naar die maten gevormd.
2. **In de code**: voeg een record toe aan `data/fietsen.json` of `data/wielen.json`. Alle maten in mm, hoeken in graden, gewicht van een fiets in kg en van een wielset in gram.
3. **Met een eigen 3D-frame**: maak het frame in 3D Builds in maat 56, exporteer als GLB met de onderdelen `frame`, `fork`, `cockpit`, `tape`, `levers`, `leverblades`, `seatpost` en `clamp` (meters, x vooruit, y omhoog, z rechts, trapas in de oorsprong). Zet het bestand in `assets/` (als `.glb`, of als base64-tekst met de naam `.glb.txt`) en voeg een regel toe aan `data/modellen.json`, met de grijppunten op het stuur.

`cda.frameset` is de bijdrage van frame, stuur en onderdelen in m² met renner erop, `cda.perGraad` de verandering per graad aanstroomhoek. Een wielset zonder `cda` krijgt een schatting uit de velghoogte; met meetwaarden geef je `"cda": [bij 0°, 5°, 10°, 15°]`.

## Indeling

| Bestand | Doet |
| --- | --- |
| `js/app.js` | toestand, panelen, hoofdlus |
| `js/aero.js` | CdA per onderdeel, vermogen en snelheid (zonder 3D, los te testen) |
| `js/flow.js` | luchtstroming op de videokaart, rooklijnen, druk, zog |
| `js/rider.js`, `js/houding.js` | lichaam, inverse kinematica, houdingen |
| `js/huid.js` | materialen van huid en kleding: spierreliëf, aders, poriën, licht dat in de huid doordringt, omgevingsschaduw |
| `js/uitrusting.js` | helm, riemen, bril, vizier, haar en ogen, passend gemaakt op elk hoofd |
| `js/bike.js`, `js/fit.js` | fiets opbouwen, wielen, geometrie en maatkeuze |
| `js/stage.js` | studio, camera, meting van het frontale oppervlak |
| `js/opslag.js`, `js/vensters.js` | bewaren, dialogen |
| `js/mobiel.js`, `css/mobiel.css` | indeling tot 980 px breed: paneel, tabbladen onderin, vermogensbalk |
| `data/ijking.json` | vormfactor per houding |

## Lichaam

`assets/lichaam.json` en `assets/lichaam.bin.txt` bevatten per geslacht een gemiddelde vorm en 10 hoofdcomponenten, met een tabel van gewichten per lengte, vetvrije massa en vetmassa (beide gedeeld door lengte in het kwadraat). De tabel is gemaakt door botlengtes, spieren en vet van het MakeHuman-net (CC0) aan te passen aan de maten uit ANSUR II (4.082 mannen, 1.986 vrouwen) en aan het volume dat bij het gewicht hoort. `Lijfdata` in `js/rider.js` rekent maten en grenzen uit, `Rider` maakt de vorm, de kleding en de houding.

### Spieren en vet

`assets/spier.json` en `assets/spier.bin.txt`: per punt van het net het grove spierreliëf (Int8, ±8 mm), het vetpatroon voor man en vrouw (Uint8, 0 tot 32 mm), de spiergroep en een masker. `assets/relief.webp` bevat het fijne reliëf als helling per texel (R, G) en de aders (B). `assets/ecorche.webp` is de spierkaart. Het vetpatroon wordt geschaald tot het onderhuidse vet klopt met de massabalans (`Rider.spierEnVet`).

### Helm

`assets/helm.json` en `assets/helm.bin.txt`: drie helmen, de achterhoofdband en de riemen in het hoofdassenstelsel van een referentiehoofd. `pasHelm` schaalt ze naar schedellengte, -breedte en kruinhoogte; de riemen volgen het gezicht punt voor punt. `assets/haardicht.bin.txt` geeft de haardichtheid per punt.

## Fietsen: eigen vorm

`assets/frame/<id>.txt` bevat per fiets het frame, de voorvork en de zadelpen, plus de maten waarin ze zijn getekend, de kleurvlakken en de plek van de bidonbouten. Het veld `vorm` in `data/fietsen.json` wijst dat bestand aan; zonder `vorm` gebruikt de app de `vorm` uit `data/modellen.json` die bij `model` hoort. `kleurVork` is optioneel.

De bestanden komen uit `gereedschap/frames/`: `vormen.py` heeft per fiets de buisdieptes, de hoogte van de achterbrug en de kleuren, `frame.py` bouwt de vorm als afstandsveld uit de geometrietabel. Nieuwe fiets: regel in `vormen.py`, dan `python3 frame.py <id>`. `js/lak.js` verzorgt lak, bandprofiel en korrel.

Bronnen van de vormen: geometrie zoals vermeld bij `bron`; buisvorm en kleur afgelezen van productfoto's van fabrikanten, winkels en testbladen via Bing Afbeeldingen. De foto's zelf en logo's zitten niet in dit project. Merk- en modelnamen zijn van hun eigenaren.

## Fietsen: extra velden

`accessoires` is een lijst met `spatborden`, `drager`, `verlichting` en `standaard`. `trefwoorden` zijn extra zoekwoorden voor het zoekveld.


`soort` bepaalt de groep in de lijst (Aero, Allround, Licht, Endurance, Gravel, Tijdrit, Klassiek). Optioneel: `wielstraal` (m) en `bandbreedte` (mm) voor brede banden, `rem: "velg"` zonder remschijven. `data/modellen.json` heeft per frame-vorm `geometrie` (de maten waarin de vorm is getekend), en optioneel `kleuren` en `ligstuur`. Een foto voor de keuzekaart staat in `assets/foto/<id>.jpg`; ontbreekt die bij een zelf toegevoegde fiets, dan maakt de app hem zelf.

Huid, haar en basisnet: MakeHuman, CC0. Three.js: MIT.

Spierkaart, reliëf en aders zijn afgeleid van BodyParts3D (© The Database Center for Life Science, CC BY 4.0) en Z-Anatomy (Gauthier Kervyn, CC BY-SA 4.0), via het project Écorché (https://github.com/Charleeh/ecorche). `relief.webp`, `ecorche.webp`, `spier.json` en `spier.bin.txt` vallen daarom onder CC BY-SA 4.0. Aanpassingen: overgezet op het MakeHuman-net, gefilterd, versterkt per spiergroep en voorzien van vezelstrepen en extra adertakken.

Geometrie van een deel van de fietsen: https://github.com/dorianprill/dataset-bicycle-geometry (MIT), gegevens van geometrics.mtb-news.de.

## Taal

De app schrijft Nederlands. `js/taal.js` vertaalt alles wat in de pagina verschijnt; voeg nieuwe teksten daar toe als `Nederlands|English`. De uitleg heeft een eigen Engelse versie in `js/uitleg-en.js`.

## Repo

`gereedschap/` bevat de scripts waarmee de data, frames, helmen, lichamen en kaartfoto's zijn gemaakt en de tests (`klik.py`, `taal.py`). Ze verwachten de mappen zoals tijdens de bouw en zijn niet nodig om de app te draaien.
