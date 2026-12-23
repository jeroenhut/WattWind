// Nederlands en Engels. De app schrijft Nederlands; deze module vertaalt alles wat in de pagina verschijnt.
let taal = 'nl'; const opTaal = [];
try { const t = localStorage.getItem('wattwind-taal'); taal = t || (/^nl/i.test(navigator.language || 'nl') ? 'nl' : 'en'); } catch { }
export const isEn = () => taal === 'en', getal = () => taal === 'en' ? 'en-GB' : 'nl-NL', bijTaal = f => opTaal.push(f);

const EN = Object.fromEntries(`
Windtunnel wordt opgebouwd|Building the wind tunnel
Modellen laden|Loading models
Renner laden|Loading rider
Studio inrichten|Setting up the studio
Fietsen laden|Loading bikes
Lucht op gang brengen|Getting the air moving
De windtunnel start niet|The wind tunnel did not start
Deze browser geeft geen toegang tot WebGL 2|This browser does not give access to WebGL 2
Zet hardwareversnelling aan of probeer een andere browser|Turn on hardware acceleration or try another browser
3D-weergave van de renner in de windtunnel|3D view of the rider in the wind tunnel
Weergave|View
Weergave van de renner|Rider view
Lagen|Layers
Opstelling|Setup
Onderdelen van de opstelling|Parts of the setup
Vermogen en snelheid|Power and speed
Vermogen|Power
Snelheid|Speed
km/u|km/h
Resultaat|Result
CdA van deze opstelling|CdA of this setup
Vooraanzicht van renner en fiets|Front view of rider and bike
Waar je vermogen blijft|Where your power goes
Snelheid per vermogen|Speed by power
nu|now
laatst bewaard|last saved
Grafiek van snelheid tegen vermogen|Chart of speed against power
Vergelijken|Compare
Uitkomst|Result
Alle|All
Beeld|Display
Instellingen|Settings
Herstel|Reset
Soort fiets|Type of bike
Paneel groter of kleiner|Make panel larger or smaller
Paneel sluiten|Close panel
Sleep om te draaien, knijp om te zoomen|Drag to rotate, pinch to zoom
Bewaar deze opstelling|Save this setup
Hoe rekent deze windtunnel?|How does this wind tunnel work?
Fiets|Bike
Wielen|Wheels
Renner|Rider
Houding|Position
Weer|Weather
Alles|Everything
Frontaal oppervlak|Frontal area
Waarvan renner|Of which rider
Cd (vormfactor)|Cd (shape factor)
Luchtweerstand|Air resistance
Frame, stuur en onderdelen|Frame, bar and parts
Rolweerstand|Rolling resistance
Klimmen|Climbing
Ketting en lagers|Chain and bearings
Zwaartekracht duwt mee|Gravity is helping
lucht|air
Bewaar een opstelling en verander daarna iets|Save a setup, then change something
Je ziet dan bij gelijk vermogen wat het verschil is|You will see the difference at equal power
Deze opstelling laden|Load this setup
Kost evenveel vermogen|Takes the same power
Even snel over 40 km|Equally fast over 40 km
Kies|Choose
Maat|Size
Merk|Brand
Alle merken|All brands
Klassiek|Classic
Aero|Aero
Allround|All-round
Licht|Light
Licht race|Light race
Lichte racefiets|Light road bike
Lichte racefietsen|Light road bikes
Gravelrace|Gravel race
Gravel, volledig uitgerust|Gravel, fully equipped
Aero, aluminium|Aero, aluminium
Allround / aero|All-round / aero
Allround met aeroprofiel|All-round with aero tubing
Tijdrit|Time trial
Tijdrit en triatlon|Time trial and triathlon
Tijdrit / triatlon|Time trial / triathlon
Zelf toegevoegd|Added by you
Stalen racefiets|Steel road bike
Geen fiets gevonden|No bike found
Zoek op een ander merk of type, of voeg de fiets hieronder zelf toe|Try another brand or type, or add the bike yourself below
Zoek op merk, naam of type|Search brand, name or type
Zoek een fiets|Search for a bike
Zoekopdracht wissen|Clear search
Fiets toevoegen|Add bike
Framemaat|Frame size
Wielset|Wheelset
Wielset toevoegen|Add wheelset
Standaard op deze fiets|Standard on this bike
Banden|Tyres
Gemiddeld bij dit postuur|Average for this build
Op de fiets|On the bike
Staand|Standing
Vergelijk|Compare
Vet vergelijken|Compare body fat
Laag|Layer
Huid|Skin
Spieren|Muscles
Vetlaag|Fat layer
Man|Man
Vrouw|Woman
Geslacht|Sex
Lengte|Height
Gewicht|Weight
Vetpercentage|Body fat
Vetmassa|Fat mass
Vetvrije massa|Fat-free mass
Taille|Waist
Heupen|Hips
Borst|Chest
Bovenbeen|Thigh
Kuit|Calf
Bovenarm|Upper arm
Helm|Helmet
Kleding|Clothing
Trapfrequentie|Cadence
Kleding, bidons en gereedschap|Clothing, bottles and tools
Fietshouding|Riding position
Lichaam|Body
Ellebogen buigen|Elbow bend
Stand van de ellebogen|Elbow direction
Hoofd|Head
Schouders optrekken|Shrugged shoulders
Afstelling van de fiets|Bike fit
Zadelhoogte|Saddle height
Spacers onder de stuurpen|Spacers under the stem
Stuurpen|Stem
Stuurbreedte|Handlebar width
standaard|default
ontspannen|relaxed
De romp volgt uit fiets en houding: een lager of verder stuur en meer gebogen armen geven een vlakkere rug|The torso follows from bike and position: a lower or longer bar and more bent arms give a flatter back
Een lager hoofd scheelt oppervlak, maar in de windtunnel nam de weerstand daardoor niet af|A lower head reduces area, but in the wind tunnel this did not lower drag
Rug boven horizontaal|Back above horizontal
Elleboog gebogen|Elbow bend
Onderarm boven horizontaal|Forearm above horizontal
Knie onderin gebogen|Knee bend at the bottom
Heuphoek boven in de slag|Hip angle at top of stroke
Zadel boven de grepen|Saddle above the hoods
Wind|Wind
Windrichting|Wind direction
tegen|headwind
mee|tailwind
Helling|Gradient
Temperatuur|Temperature
Hoogte boven zee|Altitude
Wegdek|Road surface
Ongedaan maken|Undo
Alles herstellen|Reset everything
Camera|Camera
Schuin|Angled
Zijkant|Side
Voorkant|Front
Achterkant|Rear
Boven|Top
Sportkleding|Sportswear
Fietskleding|Cycling kit
Rooklijnen|Smoke lines
Druk|Pressure
Zog|Wake
Plaats van het rookvlak|Position of the smoke plane
Eén rookvlak|One smoke plane
hele rookkam|full smoke rake
Doorsnede|Cross-section
Dikte van het onderhuidse vet|Thickness of the fat under the skin
Spieren, pezen en bot onder de huid|Muscles, tendons and bone under the skin
26 mm of meer|26 mm or more
Wijs een plek aan|Point at a spot
Druk op het oppervlak|Pressure on the surface
Luchtsnelheid langs de renner|Air speed around the rider
traag|slow
snel|fast
zuiging|suction
stuwdruk|ram pressure
Sluiten|Close
essentieel vet|essential fat
topsporter|elite athlete
getraind|trained
gemiddeld|average
hoog|high
Boven op het stuur|On the tops
Bovenop|Tops
Handen op de remgrepen|Hands on the hoods
Remgrepen|Hoods
Handen in de beugels|Hands in the drops
Beugels|Drops
Aero op de remgrepen, onderarmen vlak|Aero on the hoods, forearms flat
Aero-grepen|Aero hoods
Diep in de beugels|Low in the drops
Diep|Low drops
Ligstuur (opzetstuur)|Aero bars
Ligstuur|Aero bars
Lage aluminium velg 25 mm|Shallow aluminium rim 25 mm
Tijdrit: 80 mm voor, dicht achter|Time trial: 80 mm front, rear disc
Gravelwiel 25 mm|Gravel wheel 25 mm
Stevige trainingsband|Sturdy training tyre
Gravelband 45 mm, fijn profiel|Gravel tyre 45 mm, fine tread
Schatting|Estimate
Commandeurs op de schuine buis|Down tube shifters
Algemeen voorbeeld|Generic example
Algemene lage gravelvelg|Generic shallow gravel rim
Gewicht: richtwaarde|Weight: guide value
Breedte en gewicht: richtwaarde|Width and weight: guide value
Hoogte en spaakaantal: CUBE en Newmen|Depth and spoke count: CUBE and Newmen
Schatting voor glad asfalt|Estimate for smooth tarmac
Racehelm, geventileerd|Road helmet, vented
Aerohelm|Aero helmet
Tijdrithelm met vizier|Time-trial helmet with visor
Los shirt of windjack|Loose jersey or wind jacket
Aansluitend koersshirt|Close-fitting race jersey
Aeropak, lange mouwen|Aero suit, long sleeves
Wielerbaan|Velodrome
Glad asfalt|Smooth tarmac
Normaal asfalt|Normal tarmac
Ruw asfalt of klinkers|Rough tarmac or brick paving
Rechte buikspier|Rectus abdominis
Schuine buikspieren|Obliques
Grote borstspier|Pectoralis major
Voorste zaagspier|Serratus anterior
Monnikskapspier|Trapezius
Brede rugspier|Latissimus dorsi
Rotatorenmanchet en ronde armspieren|Rotator cuff and teres muscles
Ruitvormige spier|Rhomboids
Rugstrekkers|Back extensors
Deltaspier|Deltoid
Biceps|Biceps
Diepe armbuiger|Brachialis
Bovenarm-spaakbeenspier|Brachioradialis
Onderarmbuigers|Forearm flexors
Onderarmstrekkers|Forearm extensors
Grote bilspier|Gluteus maximus
Middelste bilspier|Gluteus medius
Peesplaatspanner|Tensor fasciae latae
Rechte dijspier|Rectus femoris
Buitenste dijspier|Vastus lateralis
Binnenste dijspier|Vastus medialis
Middelste dijspier|Vastus intermedius
Kleermakersspier|Sartorius
Aanvoerders (adductoren)|Adductors
Tweehoofdige dijspier (hamstring)|Biceps femoris (hamstring)
Halfpees- en halfvliezige spier (hamstrings)|Semitendinosus and semimembranosus (hamstrings)
Heupbuiger|Hip flexor
Kuitspier|Gastrocnemius (calf)
Scholspier|Soleus
Achillespees|Achilles tendon
Voorste scheenbeenspier|Tibialis anterior
Kuitbeenspieren|Fibularis muscles
Teenstrekkers|Toe extensors
Schuine halsspier|Sternocleidomastoid
Hals- en nekspieren|Neck muscles
Knieschijf|Kneecap
Scheenbeen|Shin bone
Sleutelbeen|Collarbone
Borstbeen|Breastbone
Bekkenkam|Iliac crest
Ribben|Ribs
Gezichts- en kauwspieren|Facial and chewing muscles
Geometrie: Bike Insights, uit de tabel van de fabrikant|Geometry: Bike Insights, from the manufacturer's chart
Geometrie: cube.eu / Bike Insights|Geometry: cube.eu / Bike Insights
Geometrie: gangbare maten van een stalen racefiets, geen bestaand merk|Geometry: common dimensions of a steel road bike, not an existing brand
Geometrie: tabel van de fabrikant (maat XS tot XL)|Geometry: manufacturer's chart (sizes XS to XL)
Gewicht en onderdelen: productpagina 12GO Biking|Weight and parts: 12GO Biking product page
Gewicht: richtwaarde voor een complete fiets|Weight: guide value for a complete bike
Luchtweerstand: schatting op basis van de framevorm, geen openbare meetwaarde|Drag: estimate based on frame shape, no public measurement
Luchtweerstand: schatting, CUBE publiceert hiervoor geen meetwaarde|Drag: estimate, CUBE publishes no measurement for this
Luchtweerstand: schatting: ronde buizen, losse kabels en smalle velgen|Drag: estimate: round tubes, exposed cables and narrow rims
Vul een naam in|Enter a name
Het gewicht moet tussen 4 en 20 kg liggen|Weight must be between 4 and 20 kg
Elke rij heeft een maat nodig|Every row needs a size
De geometrietabel staat op de site van de fabrikant|You can find the geometry chart on the manufacturer's site
Het frame wordt in 3D naar deze maten gevormd|The 3D frame is shaped to these dimensions
Model|Model
Modeljaar|Model year
Gewicht (kg)|Weight (kg)
Soort|Type
3D-vorm van het frame|3D frame shape
De 3D-vorm is voor deze fiets apart gemaakt: maten uit de tabel, buisvorm en kleur naar productfoto's; een benadering, zonder logo's|The 3D shape was made for this bike: dimensions from the geometry table, tube shapes and colour based on product photos; an approximation, without logos
Luchtweerstand frame|Frame drag
Kleur|Colour
Lak|Paint
Glans|Gloss
Prisma (kleurverloop)|Prism (colour shift)
Satijn|Satin
Geometrie (mm en graden)|Geometry (mm and degrees)
Maat erbij|Add size
Fiets opslaan|Save bike
Eigen|Own
Klassiek, ronde buizen en losse kabels|Classic, round tubes and exposed cables
Licht racefiets, weinig aero|Light road bike, little aero
Aero racefiets, top van de markt|Aero road bike, top end
Tijdritfiets|Time-trial bike
Balhoofd|Head tube
Balhoofdhoek|Head angle
Zitbuishoek|Seat angle
Zitbuis|Seat tube
Achtervork|Chainstay
BB-drop|BB drop
Wielbasis|Wheelbase
Luchtweerstand geschat uit de velghoogte|Drag estimated from rim depth
Velghoogte voor|Front rim depth
Velghoogte achter|Rear rim depth
Velgbreedte|Rim width
Aantal spaken|Number of spokes
Vul alle vier de meetwaarden in, tussen 0,004 en 0,06 m², of laat ze leeg|Fill in all four measurements, between 0.004 and 0.06 m², or leave them empty
Zelf toegevoegd, met eigen meetwaarden|Added by you, with your own measurements
Met spaken|Spoked
Dicht achterwiel|Disc rear wheel
Naam|Name
Velghoogte voor (mm)|Front rim depth (mm)
Velghoogte achter (mm)|Rear rim depth (mm)
Achterwiel|Rear wheel
Velgbreedte buiten (mm)|Outer rim width (mm)
Spaken per wiel|Spokes per wheel
Gewicht set (g)|Set weight (g)
Kleur velg|Rim colour
Eigen meetwaarden (mag leeg blijven)|Own measurements (optional)
CdA van voor- en achterwiel samen in m², bij vier aanstroomhoeken|CdA of front and rear wheel combined in m², at four yaw angles
Zonder meting schat de app de weerstand uit de velghoogte|Without measurements the app estimates drag from rim depth
Wielset opslaan|Save wheelset
`.trim().split('\n').map(r => r.split('|')));
const LAAG = Object.fromEntries(Object.entries(EN).map(([a, b]) => [a.toLowerCase(), b.toLowerCase()]));
const N = '([\\d.,+−-]+)', VORM = { 'aeroframe': 'aero frame', 'allround-aeroframe': 'all-round aero frame', 'enduranceframe': 'endurance frame', 'gravelframe': 'gravel frame', 'licht raceframe': 'light race frame', 'tijdritframe': 'time-trial frame' };
const punt = s => String(s).replace(/(\d),(\d)/g, '$1.$2'), w = v => vert(v) ?? v;
const PATROON = [
  [`${N}%? vet`, (m, a) => m.replace('vet', 'fat')], [`${N} mm vet`, '$1 mm of fat'], [`taille ${N} cm`, 'waist $1 cm'],
  [`(\\d+)% valt bij een (vrouw|man) onder: (.+)`, (m, a, g, k) => `${a}% counts as ${w(k)} for a ${g === 'man' ? 'man' : 'woman'}`],
  [`(Vrouw|Man), (\\d+ cm, .*)`, (m, g, r) => `${w(g)}, ${r.replace('% vet', '% fat')}`], ['Zelfde gewicht, ander vetpercentage', 'Same weight, different body fat'],
  [`(.+), maat (.+)`, (m, a, b) => `${w(a)}, size ${b}`], ['Maat (.+)', 'Size $1'], ['Past bij lengte \\(maat (.+)\\)', 'Fits height (size $1)'],
  [`(.*?)ten opzichte van de bewaarde (.+)`, '$1compared with the saved $2'],
  [`Bij ${N} km/u scheelt dat ${N} W (in je voordeel|in je nadeel)`, (m, v, x, k) => `At ${punt(v)} km/h that is ${x} W ${k === 'in je voordeel' ? 'in your favour' : 'against you'}`],
  [`Bij een aanstroomhoek van ${N}°`, 'At a yaw angle of $1°'], [`Waar je ${N} watt blijft`, 'Where your $1 watts go'], [`${N} km/u`, '$1 km/h'], ['Nu: (.+)', 'Now: $1'],
  ['(.+) (hoger|lager)', (m, a, b) => `${w(a)} ${b === 'hoger' ? 'up' : 'down'}`], ['Verwijder maat (.+)', 'Remove size $1'], ['Verwijder (.+)', 'Remove $1'], ['(.+) (langzamer|sneller) over 40 km', (m, a, b) => `${a} ${b === 'sneller' ? 'faster' : 'slower'} over 40 km`],
  ['(\\d+) van (\\d+) fietsen', '$1 of $2 bikes'], ['(\\d+) fietsen', '$1 bikes'], [`Stack ${N} mm, reach ${N} mm, stuurpen ${N} mm`, 'Stack $1 mm, reach $2 mm, stem $3 mm'],
  [`(.+) hoog, ${N} mm breed, ${N} g`, (m, a, b, g) => `${a.replace('dicht', 'disc')} deep, ${b} mm wide, ${g} g`], [`Crr ${N} op de rol`, 'Crr $1 on the drum'],
  ['Zet op gemiddeld \\((.+)\\)', 'Set to average ($1)'], [`${N} omw/min`, '$1 rpm'], [`${N}° dieper`, '$1° deeper'], [`${N}° rechter`, '$1° straighter'], [`${N}° naar buiten`, '$1° outward'], [`${N}° naar binnen`, '$1° inward'], [`${N}° omlaag`, '$1° down'], [`${N}° omhoog`, '$1° up'],
  [`schuin tegen, ${N}°`, 'angled headwind, $1°'], [`van opzij, ${N}°`, 'crosswind, $1°'], [`schuin mee, ${N}°`, 'angled tailwind, $1°'],
  ['Hoogte, breedte en gewicht: (.+)', 'Depth, width and weight: $1'], ['Hoogte en breedte: (.+)', 'Depth and width: $1'], ['Hoogtes: (.+)', 'Depths: $1'],
  ['(.+) hersteld', (m, a) => `${w(a)} reset`], ['(.+) herstellen', (m, a) => `Reset ${String(w(a)).toLowerCase()}`], ['Bij (\\d+)°', 'At $1°'],
  ['De 3D-vorm is een algemeen (.+) dat naar deze maten is gevormd, niet het exacte model', (m, v) => `The 3D shape is a generic ${VORM[v] || v} fitted to these dimensions, not the exact model`],
  ['Geometrie: geometrics\\.mtb-news\\.de \\(modeljaar (\\d+)\\); de aanbevolen lengte per maat is daaruit geschat', 'Geometry: geometrics.mtb-news.de (model year $1); recommended heights per size are estimated from it'],
  [`Luchtweerstand: afgeleid van (\\d+) watt bij 45 km/h in de windtunnel van TOUR \\((.+)\\)`, (m, a, b) => `Drag: derived from ${a} watts at 45 km/h in the TOUR wind tunnel (${b.replace('model voor de', 'model before the')})`],
  ['Luchtweerstand: schatting, afgeleid van de (.+) watt winst die CUBE claimt ten opzichte van de vorige Agree', 'Drag: estimate, derived from the $1 watt gain CUBE claims over the previous Agree'],
  ['Luchtweerstand: schatting; spatborden, drager, lampen en standaard zijn samen op (.+) m² gezet, zonder openbare meetwaarde', (m, a) => `Drag: estimate; mudguards, rack, lights and kickstand together are set at ${punt(a)} m², without a public measurement`],
  ['Uitvoering volgens CUBE en Rabe Bike: kleur cedar n stone, 10,2 kg, (.+), banden 45-622, vaste spatborden, ACID-drager, verlichting en standaard', 'Specification from CUBE and Rabe Bike: colour cedar n stone, 10.2 kg, $1, tyres 45-622, fixed mudguards, ACID rack, lights and kickstand'],
  ['Bicycle Rolling Resistance, waarde van de Grand Prix TR 28 \\(13,7 W\\)', 'Bicycle Rolling Resistance, value for the Grand Prix TR 28 (13.7 W)'], [`Bicycle Rolling Resistance, ${N} W per band`, (m, a) => `Bicycle Rolling Resistance, ${punt(a)} W per tyre`],
  ['(.+) bij maat (.+) moet tussen (.+) en (.+) liggen', (m, k, s, a, b) => `${w(k)} for size ${s} must be between ${a} and ${b}`], ['(.+) moet tussen (.+) en (.+) liggen', (m, k, a, b) => `${w(k)} must be between ${a} and ${b}`],
  ['(Shimano .+|SRAM .+) of (Shimano .+|SRAM .+|Campagnolo .+)', '$1 or $2'], ['(.+ .+), (\\d{4}), (.+), ([\\d.,]+) kg', (m, a, j, t, k) => `${a}, ${j}, ${LAAG[t] || t}, ${k} kg`],
  ['(.+), ([^,]+), (vrouw|man) (\\d+ cm .+ kg)(, \\d+% vet)?', (m, a, h, g, r, v) => `${w(a)}, ${LAAG[h] || h}, ${LAAG[g]} ${r}${v ? v.replace('vet', 'fat') : ''}`], ['(Reach|Stack|Crank|.+), maat (.+)', (m, a, b) => `${w(a)}, size ${b}`],
].map(([p, r]) => [new RegExp('^' + p + '$'), r]);

function een(s) { if (s in EN) return EN[s]; if (s in LAAG) return LAAG[s]; for (const [p, r] of PATROON) if (p.test(s)) return s.replace(p, r); }
function vert(s) { // hele tekst, anders zin voor zin
  const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s), k = m[2]; if (!/[A-Za-zÀ-ž]{2}/.test(k)) return; const meer = /[^.]{2}\. [A-Z0-9]/.test(k); let v = k in EN ? EN[k] : meer || k.endsWith('.') ? undefined : een(k); if (v === undefined && !meer && k.endsWith('.')) { v = een(k.slice(0, -1)); if (v !== undefined) v += '.'; }
  if (v === undefined && meer) { let raak = false; const d = k.split(/(?<=[^.]{2}\.) (?=[A-Z0-9])/).map(z => { const e = z.endsWith('.'), q = een(e ? z.slice(0, -1) : z); if (q === undefined) return z; raak = true; return q + (e ? '.' : ''); }); if (raak) v = d.join(' '); }
  return v === undefined ? undefined : m[1] + v + m[3];
}

const tekst = new WeakMap(), attr = new WeakMap(), AT = ['aria-label', 'placeholder', 'title'];
function doeTekst(n) { const o = tekst.get(n), v = n.nodeValue; if (o && v === o.en) { if (!isEn()) n.nodeValue = o.nl; return; } if (!isEn()) return; const e = vert(v); if (e !== undefined && e !== v) { tekst.set(n, { nl: v, en: e }); n.nodeValue = e; } }
function doeAttr(e) { for (const a of AT) { const v = e.getAttribute?.(a); if (!v) continue; const s = attr.get(e) || {}, o = s[a]; if (o && v === o.en) { if (!isEn()) e.setAttribute(a, o.nl); continue; } if (!isEn()) continue; const t = vert(v); if (t !== undefined && t !== v) { s[a] = { nl: v, en: t }; attr.set(e, s); e.setAttribute(a, t); } } }
function loop(n) { if (n.nodeType === 3) return doeTekst(n); if (n.nodeType !== 1 || n.hasAttribute('data-geen-taal') || /^(SCRIPT|STYLE)$/.test(n.tagName)) return; doeAttr(n); for (const k of [...n.childNodes]) loop(k); }
export function zetTaal(t) { taal = t; try { localStorage.setItem('wattwind-taal', t); } catch { } document.documentElement.lang = t; for (const b of document.querySelectorAll('#taal button')) b.setAttribute('aria-pressed', String(b.dataset.taal === t)); for (const f of opTaal) f(); loop(document.body); }
new MutationObserver(l => { if (!isEn()) return; for (const m of l) { if (m.target.parentElement?.closest('[data-geen-taal]') || m.target.closest?.('[data-geen-taal]')) continue; if (m.type === 'characterData') doeTekst(m.target); else if (m.type === 'attributes') doeAttr(m.target); else m.addedNodes.forEach(loop); } }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: AT });
for (const b of document.querySelectorAll('#taal button')) b.addEventListener('click', () => zetTaal(b.dataset.taal));
zetTaal(taal);
