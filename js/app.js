// Koppelt alles: toestand -> renner + fiets -> meting -> rekenmodel -> stroming en schermen.
import * as T from 'three';
import { Stage, STANDEN, STAAND } from './stage.js';
import { Flow, RASTERS } from './flow.js';
import { Rider, Lijfdata, vetKlasse } from './rider.js';
import { isEn, getal, bijTaal } from './taal.js';
import { explain } from './uitleg-en.js';
import { Uitrusting } from './uitrusting.js';
import { Bike, Modellen, haalBinair } from './bike.js';
import { HOUDINGEN, maakHouding } from './houding.js';
import { framePunten, kiesMaat } from './fit.js';
import { snelheid, vermogen, som, wielCda } from './aero.js';
import { Opslag } from './opslag.js';
import { formFiets, formWiel, uitleg } from './vensters.js';
import { Mobiel, ICOON } from './mobiel.js';

const $ = id => document.getElementById(id), nl = (x, d = 0) => (Object.is(Math.round(x * 10 ** d), -0) ? 0 : x).toLocaleString(getal(), { minimumFractionDigits: d, maximumFractionDigits: d }), kmu = v => v * 3.6;
const teken = (x, d) => (x > 0 ? '+' : x < 0 ? '−' : '') + nl(Math.abs(x), d);
function h(tag, a = {}, ...kind) { const e = document.createElement(tag); for (const k in a) { if (k.startsWith('on')) e.addEventListener(k.slice(2), a[k]); else if (k === 'class') e.className = a[k]; else if (a[k] !== undefined && a[k] !== false) e.setAttribute(k, a[k] === true ? '' : a[k]); } e.append(...kind.filter(k => k !== null && k !== undefined)); return e; }
const vul = e => { const a = +e.min, b = +e.max; e.style.setProperty('--p', (100 * (e.value - a) / (b - a)).toFixed(1) + '%'); };
const laad = (k, t) => { $('laadbalk').style.width = k + '%'; $('laadtekst').textContent = t; };

const BEGIN = { fiets: 'cube-attain-c62-slx-2025', wielen: '', band: '', maat: 'auto', geslacht: 'm', lengte: 178, gewicht: 77, vet: 0, helm: 'race', kleding: 'race', houding: 'hoods', elleboog: 0, hoofd: 0, uit: 0, schouder: 0, stuur: 0, spacers: 0, pen: 0, zadel: 0, watt: 250, doel: 'watt', snel: 35, wind: 0, windhoek: 0, temp: 15, hoogte: 0, helling: 0, wegdek: 'normaal', extra: 2, trap: 90 };
const S = { ...BEGIN }, B = { rook: true, kam: 'raster', kamZ: .02, druk: false, snede: false, snedeX: -1.0, tab: 'fiets', stand: 'schuin', raster: null, modus: 'fiets', dracht: 'sport', weergave: 'huid' };
let mob; // indeling voor telefoon
let D, stage, flow, renner, fiets, modellen, opslag, snede, uit, meting, ref = null, bezig = 0, crank = .9, wielH = 0, grepenNu, oudeCaps = null, klaar = false, foto = {}, lijf, rijtje = [];
const vind = (l, id) => l.find(x => x.id === id) || l[0];
const vetNu = (s = S) => { if (!s.vet) return lijf.vetGemiddeld(s.geslacht, s.lengte, s.gewicht); const [a, b] = lijf.vetGrens(s.geslacht, s.lengte, s.gewicht); return Math.min(b, Math.max(a, s.vet)); }; // 0 = gemiddeld bij dit postuur
const nu = () => { const f = vind(D.fietsen, S.fiets); return { f, w: vind(D.wielen, S.wielen || f.wielen), b: vind(D.uit.banden, S.band || f.band), maat: S.maat !== 'auto' && f.maten[S.maat] ? S.maat : kiesMaat(f, S.lengte) }; };

// ---------- rekenen ----------
// Vormfactor van de renner. Tussen gestrekte armen en vlakke onderarmen loopt de CdA lineair met de onderarmhoek (Li e.a., 2025 en 2026);
// het hoofd laten zakken verkleint het oppervlak maar verslechtert de stroming over de rug (Barry e.a., 2014).
const ARMEN = { hoods: ['hoods', 24, 'aerohoods', 88], aerohoods: ['hoods', 24, 'aerohoods', 88], drops: ['drops', 34, 'dropslaag', 78], dropslaag: ['drops', 34, 'dropslaag', 78] };
function vormfactor(s) {
  const c = D.ijking.cd, a = ARMEN[s.houding]; let cd = c[s.houding]; if (a && s.elleboog) { const e = HOUDINGEN.find(x => x.id === s.houding).elleboog + s.elleboog, t = Math.max(-.35, Math.min(1.15, (e - a[1]) / (a[3] - a[1]))); cd = c[a[0]] + (c[a[2]] - c[a[0]]) * t; }
  return cd * (1 + .0034 * Math.max(-10, s.hoofd)) * (1 - .0008 * s.schouder);
}
function invoer(s = S, m = meting) {
  const f = vind(D.fietsen, s.fiets), w = vind(D.wielen, s.wielen || f.wielen), b = vind(D.uit.banden, s.band || f.band), basisW = vind(D.wielen, f.wielen), wg = vind(D.uit.wegdek, s.wegdek);
  return { renner: { oppervlak: m.renner, cd: vormfactor(s), gewicht: s.gewicht, schaal: D.ijking.schaal }, helm: vind(D.uit.helmen, s.helm).dcda, kleding: vind(D.uit.kleding, s.kleding).dcda, opzet: s.houding === 'opzet' && !D.modellen[f.model]?.ligstuur, fiets: f, wielen: w, massa: s.gewicht + f.gewicht + (w.gewicht - basisW.gewicht) / 1000 + s.extra, crr: b.crr * wg.factor, rendement: .975, omgeving: { temp: s.temp, hoogte: s.hoogte, wind: s.wind / 3.6, windhoek: s.windhoek, helling: s.helling } };
}
function reken() {
  if (!meting) return; const I = invoer();
  uit = S.doel === 'watt' ? snelheid(S.watt, I) : vermogen(S.snel / 3.6, I); uit.I = I;
  const W = uit.W, U = Math.max(.3, W.totaal), sg = W.dwars / U; flow.U0.set(-Math.max(.35, W.langs / U), 0, Math.max(-.55, Math.min(.55, sg)));
  toonResultaat();
}

// ---------- opbouw van renner en fiets ----------
async function opbouw() {
  const id = ++bezig; renner.kleur.weergave.value = 0; vorm = 0; renner.setDracht({}); const { f, w, maat } = nu(), p = framePunten(f.maten[maat], f.wielstraal);
  renner.setStof('fiets'); renner.setLichaam({ geslacht: S.geslacht, lengte: S.lengte, gewicht: S.gewicht, vet: vetNu() }); if (renner.helmType !== S.helm) renner.setHelm(S.helm);
  const kl = vind(D.uit.kleding, S.kleding); renner.kleur.mouw.value = kl.mouw; renner.kleur.accent.value.set(f.kleur); renner.pasUitrusting();
  const z = renner.zadel(p.zitas, p.crank, .024, 33, S.zadel / 1000), basis = vind(D.fietsen, D.modellen[f.model].basis);
  await fiets.zet({ fiets: f, maat, basisFiets: basis, wielen: w, zadel: z.hoogte, opzet: S.houding === 'opzet', afstel: { spacers: S.spacers / 1000, pen: S.pen / 1000, breed: S.stuur / 1000 } }); if (id !== bezig) return;
  renner.heupPunt = z.heup; renner.groep.position.y = p.bbHoogte; renner.crankLen = p.crank; grepenNu = fiets.grepen(); document.documentElement.style.setProperty('--accent', accent(f.kleur)); zetHouding(); meet(); flow.vers = flow.t < 2;
  reken(); if (B.tab === 'houding') positiecijfers(); samenvatting(maat, z.hoogte); toonRenner(); lijfmaten();
}
const accent = k => { const c = new T.Color(k), o = {}; c.getHSL(o); c.setHSL(o.h, Math.min(1, o.s * (o.s < .12 ? 1 : 1.05)), Math.max(.58, Math.min(.74, o.l))); return '#' + c.getHexString(); };
function zetHouding() { const d = HOUDINGEN.find(x => x.id === S.houding); renner.setHouding(maakHouding(d, grepenNu, renner.heupPunt, { elleboog: S.elleboog, hoofd: S.hoofd, uit: S.uit, schouder: S.schouder })); benen(); oudeCaps = null; if (S.houding === 'opzet') for (const [z, k] of [['R', 1], ['L', -1]]) fiets.steun(k, renner.elleboogP[z].clone().lerp(renner.bot('wrist.' + z), .20).add(new T.Vector3(0, -renner.dik.onder * 1.12, 0))); }
// Op de fiets, staand, of hetzelfde lichaam met verschillende vetpercentages naast elkaar
const VETRIJ = { m: [8, 15, 22, 30, 38], v: [15, 22, 29, 36, 44] };
let vorm = 0; // welke lichaamsvorm nu in het net staat: 0 = huid, 1 = spieren (vetlaag eraf)
function zetWeergave() {
  const w = ['huid', 'spier', 'vet'].indexOf(B.weergave), n = w === 1 ? 1 : 0; renner.kleur.weergave.value = w; renner.kleur.kies.value = 0; if (vorm !== n) { vorm = n; renner.setLichaam({ geslacht: S.geslacht, lengte: S.lengte, gewicht: S.gewicht, vet: vetNu() }); if (B.modus === 'fiets') zetHouding(); }
}
function toonRenner() {
  zetWeergave();
  const m = B.modus, op = m === 'fiets', vrij = !op && B.dracht === 'sport'; renner.setStof(vrij ? 'sport' : 'fiets'); fiets.groep.visible = op; stage.weg.visible = op; stage.lat.visible = !op; stage.schaduw(m === 'rij' ? 2.7 : 1.6);
  renner.groep.visible = m !== 'rij'; renner.setDracht({ helm: op, schoenen: !vrij }); renner.groep.position.set(0, op ? fiets.p.bbHoogte : 0, 0); if (!op) renner.sta(); else if (renner.staand) zetHouding();
  if (m === 'rij') { const [a, b] = lijf.vetGrens(S.geslacht, S.lengte, S.gewicht); let L = VETRIJ[S.geslacht].filter(v => v >= a && v <= b); if (L.length < 3) L = [0, .25, .5, .75, 1].map(t => Math.round(a + (b - a) * t));
    while (rijtje.length < 5) { const r = new Rider(lijf, renner.tex, renner); stage.s.add(r.groep); rijtje.push(r); }
    rijtje.forEach((r, i) => { r.groep.visible = i < L.length; if (i >= L.length) return; r.setLichaam({ geslacht: S.geslacht, lengte: S.lengte, gewicht: S.gewicht, vet: L[i] }); r.setDracht({ helm: false, schoenen: !vrij }); r.sta(); r.groep.position.set(0, 0, -(i - (L.length - 1) / 2) * .92); });
    $('rijlabels').replaceChildren(...L.map(v => { const q = lijf.samenstelling(S.geslacht, S.lengte, S.gewicht, v); return h('div', {}, h('b', {}, v + '% vet'), h('span', {}, `taille ${nl(q.taille)} cm`)); }));
  } else { rijtje.forEach(r => { r.groep.visible = false; }); $('rijlabels').replaceChildren(); }
  $('toneel').dataset.modus = m; flow.rook.visible = stage.kamGroep.visible = op && B.rook; snede.visible = op && B.snede; flow.dU.uDrukMix.value = op && B.druk ? 1 : 0;
}
function zetModus(m) { B.modus = m; stage.nodig = m === 'staand' ? .60 : m === 'rij' ? 1.42 : 1.36; stage.bw = 0; const s = m === 'fiets' ? 'schuin' : m === 'rij' ? 'rij' : 'staandschuin'; B.stand = s; toonRenner(); beeldknoppen(); lagen(); stage.zetStand(s); samenvatting(nu().maat, 0); if (m !== 'fiets' && B.tab !== 'renner') { B.tab = 'renner'; tabs(); $('paneel').scrollTop = 0; } if (B.tab === 'renner') paneel(); }
function lijfmaten() { const d = document.getElementById('lijfmaten'); if (!d) return; const v = vetNu(), q = lijf.samenstelling(S.geslacht, S.lengte, S.gewicht, v); d.replaceChildren(...[['BMI', nl(q.bmi, 1)], ['Vetmassa', nl(q.vm, 1) + ' kg'], ['Vetvrije massa', nl(q.vv, 1) + ' kg'], ['Taille', nl(q.taille) + ' cm'], ['Heupen', nl(q.heup) + ' cm'], ['Borst', nl(q.borst) + ' cm'], ['Bovenbeen', nl(q.dij) + ' cm'], ['Kuit', nl(q.kuit) + ' cm'], ['Bovenarm', nl(q.arm) + ' cm']].map(([a, b]) => h('div', {}, h('dt', {}, a), h('dd', {}, b)))); $('vetnoot').textContent = `${v}% valt bij een ${S.geslacht === 'v' ? 'vrouw' : 'man'} onder: ${vetKlasse(S.geslacht, v)}.`; }
function benen() { renner.benen(crank, { r: renner.crankLen, breedte: .117, dikte: .024 }); fiets.beweeg(crank, wielH); fiets.pedaalHoek(renner.trapHoek); }
function meet() { // gemiddelde over zes crankstanden
  const c0 = crank; let a = 0; for (let i = 0; i < 6; i++) { crank = .9 + i * Math.PI / 6; benen(); a += stage.meetVoor(renner.groep).renner; } crank = c0; benen(); const m = stage.meetVoor(renner.groep, fiets.groep); meting = { renner: a / 6, totaal: m.totaal + (a / 6 - m.renner) }; tekenSilhouet(m);
}
function tekenSilhouet({ W, H, px }) {
  let hoog = H - 1; zoek: for (; hoog > 60; hoog--) for (let i = 0; i < W; i++) { const s = (hoog * W + i) * 4; if (px[s] > 127 || px[s + 1] > 127) break zoek; } H = Math.min(H, hoog + 4); // alleen het gevulde deel tonen
  const c = $('silhouet'); c.height = H; const x = c.getContext('2d'), im = x.createImageData(W, H), a = new T.Color(getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#2f9be0').convertLinearToSRGB(), kleur = [a.r * 255, a.g * 255, a.b * 255];
  for (let y = 0; y < H; y++) for (let i = 0; i < W; i++) { const s = ((H - 1 - y) * W + i) * 4, d = (y * W + i) * 4, r = px[s] > 127, g = px[s + 1] > 127; if (r) { im.data[d] = kleur[0]; im.data[d + 1] = kleur[1]; im.data[d + 2] = kleur[2]; im.data[d + 3] = 255; } else if (g) { im.data[d] = 150; im.data[d + 1] = 158; im.data[d + 2] = 160; im.data[d + 3] = 255; } } x.putImageData(im, 0, 0);
}
let tijd; const plan = (ms = 60) => { clearTimeout(tijd); tijd = setTimeout(opbouw, ms); };
function wijzig(o, soort = 'bouw') { if (mob) { if ('watt' in o || 'snel' in o) mob.stopVerschil(); else mob.voor(uit); } Object.assign(S, o); bewaarSessie(); if (terug) terug = null; herstelknoppen(); if (soort === 'bouw') plan(); else if (soort === 'houding') { if (vorm) { renner.kleur.weergave.value = vorm = 0; renner.setLichaam({ geslacht: S.geslacht, lengte: S.lengte, gewicht: S.gewicht, vet: vetNu() }); } renner.setStof('fiets'); renner.setDracht({}); renner.groep.position.set(0, fiets.p.bbHoogte, 0); zetHouding(); meet(); reken(); positiecijfers(); toonRenner(); } else reken(); }

// ---------- resultaten ----------
function samenvatting(maat, zh) { const { f, w } = nu(), d = HOUDINGEN.find(x => x.id === S.houding); const wie = `${S.geslacht === 'v' ? 'Vrouw' : 'Man'}, ${S.lengte} cm, ${S.gewicht} kg`; $('samenvatting').textContent = B.modus === 'staand' ? `${wie}, ${vetNu()}% vet` : B.modus === 'rij' ? `${wie}. Zelfde gewicht, ander vetpercentage` : mob?.aan ? `${f.merk} ${f.naam}, maat ${maat}` : `${f.merk} ${f.naam}, maat ${maat}. ${w.naam}. ${d.naam}.`; if (zh) $('samenvatting').dataset.zadel = zh.toFixed(3); }
function toonResultaat() {
  const u = uit, v = kmu(u.v), act = document.activeElement;
  if (act !== $('watt')) $('watt').value = Math.round(S.doel === 'watt' ? S.watt : u.P); if (act !== $('snel')) $('snel').value = nl(S.doel === 'snel' ? S.snel : v, 1); $('wattschuif').value = S.doel === 'watt' ? S.watt : u.P; $('snelschuif').value = v; vul($('wattschuif')); vul($('snelschuif'));
  $('cdawaarde').textContent = nl(u.cda, 3); const R = ref && refUit(); $('cdadelta').replaceChildren();
  if (R) { const dw = vermogen(u.v, R.I).P - u.P; $('cdadelta').append(h('b', {}, teken(u.cda - R.u.cda, 3) + ' m²'), ` ten opzichte van de bewaarde ${ref.naam}. `, Math.abs(dw) < .5 ? 'Kost evenveel vermogen.' : `Bij ${nl(v, 1)} km/u scheelt dat ${nl(Math.abs(dw))} W ${dw > 0 ? 'in je voordeel' : 'in je nadeel'}.`); } else if (u.W.yaw > 1) $('cdadelta').textContent = `Bij een aanstroomhoek van ${nl(u.W.yaw)}°`;
  $('vlakmaten').replaceChildren(...[['Frontaal oppervlak', nl(meting.totaal, 3) + ' m²'], ['Waarvan renner', nl(meting.renner, 3) + ' m²'], ['Cd (vormfactor)', nl(u.cda / meting.totaal, 2)], ['Luchtweerstand', nl(u.lucht, 1) + ' N']].map(([a, b]) => h('div', {}, h('dt', {}, a), h('dd', {}, b))));
  const q = u.druk * u.v, d = u.delen, P = [['Renner', (d.renner + d.helm + d.kleding) * q, 1], ['Frame, stuur en onderdelen', (d.frame + d.opzet) * q, 1], ['Wielen', d.wielen * q, 1], ['Rolweerstand', u.P_rol], u.P_klim > .5 ? ['Klimmen', u.P_klim] : null, ['Ketting en lagers', u.P_aandrijf]].filter(Boolean), mx = Math.max(...P.map(p => p[1]), 1);
  $('verdeelkop').textContent = `Waar je ${nl(u.P)} watt blijft`; if (u.P_klim < -.5) P.push(['Zwaartekracht duwt mee', u.P_klim]);
  $('stapel').replaceChildren(...P.map(([n, w, l]) => { const e = h('div', { class: 'post' + (l ? ' lucht' : '') }, h('span', {}, n), h('b', {}, nl(w) + ' W'), h('i')); e.style.setProperty('--b', Math.max(0, w / mx * 100) + '%'); return e; }));
  grafiek(); lijst(); mob?.resultaat(u, teken);
}
function refUit() { const I = invoer(ref.S, ref.meting); I.omgeving = uit.I.omgeving; return { I, u: snelheid(uit.P, I) }; }
function grafiek() {
  const s = $('grafiek'), W = s.clientWidth || 280, H = s.clientHeight || 190, l = 30, b = 24, r = 8, t = 12, wm = 500, X = w => l + (W - l - r) * w / wm, I = uit.I, pt = i => { const a = []; for (let w = 50; w <= wm; w += 15) a.push([w, kmu(snelheid(w, i).v)]); return a; }, A = pt(I), C = ref ? pt(refUit().I) : null, al = A.concat(C || []).map(q => q[1]), y0 = Math.max(0, Math.floor(Math.min(...al) / 10) * 10), y1 = Math.ceil(Math.max(...al) / 10) * 10, Y = v => H - b - (H - b - t) * (v - y0) / (y1 - y0), lijn = a => a.map((q, i) => (i ? 'L' : 'M') + X(q[0]).toFixed(1) + ',' + Y(q[1]).toFixed(1)).join('');
  let o = ''; const st = y1 - y0 > 40 ? 20 : 10; for (let v = y0; v <= y1; v += st) o += `<line x1="${l}" x2="${W - r}" y1="${Y(v)}" y2="${Y(v)}" stroke="#33383b"/><text x="${l - 6}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`; for (const w of [100, 200, 300, 400, 500]) if (w !== 400) o += `<text x="${X(w)}" y="${H - 6}" text-anchor="${w === 500 ? 'end' : 'middle'}">${w}${w === 500 ? ' W' : ''}</text>`;
  if (C) o += `<path d="${lijn(C)}" fill="none" stroke="#a9b0b1" stroke-width="2"/>`; o += `<path d="${lijn(A)}" fill="none" stroke="var(--accent)" stroke-width="2.5"/>`; const px = Math.min(wm, Math.max(50, uit.P)), pv = kmu(snelheid(px, I).v), links = X(px) > W * .62; o += `<line x1="${X(px)}" x2="${X(px)}" y1="${Y(pv)}" y2="${H - b}" stroke="var(--accent)" stroke-dasharray="2 3"/><circle cx="${X(px)}" cy="${Y(pv)}" r="5" fill="var(--accent)" stroke="var(--vlak)" stroke-width="2"/><text x="${X(px) + (links ? -10 : 10)}" y="${Y(pv) + (links ? -8 : 18)}" text-anchor="${links ? 'end' : 'start'}" style="fill:var(--ink);font-weight:600;font-size:14px">${nl(pv, 1)} km/u</text>`;
  s.setAttribute('viewBox', `0 0 ${W} ${H}`); s.innerHTML = o; $('grafieksleutel').hidden = !ref;
}
const labelVan = s => { const f = vind(D.fietsen, s.fiets), w = vind(D.wielen, s.wielen || f.wielen); return { naam: f.naam, onder: `${w.naam}, ${HOUDINGEN.find(x => x.id === s.houding).kort.toLowerCase()}${s.geslacht === 'v' ? ', vrouw' : ', man'} ${s.lengte} cm ${s.gewicht} kg${s.vet ? `, ${s.vet}% vet` : ''}` }; };
function lijst() {
  const doos = $('opstellingen'), L = opslag.opstellingen, om = uit.I.omgeving, P = Math.max(20, uit.P), rij = (o, isNu) => { const I = isNu ? uit.I : invoer(o.S, o.meting); I.omgeving = om; return { o, isNu, u: snelheid(P, I), ...(isNu ? { ...labelVan(S), naam: 'Nu: ' + labelVan(S).naam } : labelVan(o.S)) }; };
  if (!L.length) { doos.replaceChildren(h('p', { class: 'noot' }, 'Bewaar een opstelling en verander daarna iets. Je ziet dan bij gelijk vermogen wat het verschil is.')); return; }
  const R = [rij(null, true), ...L.map(o => rij(o))], mx = Math.max(...R.map(r => r.u.v)), mn = Math.min(...R.map(r => r.u.v)) * .9, v0 = R[0].u.v;
  doos.replaceChildren(...R.map(r => {
    const t = r.isNu ? null : 40000 / r.u.v - 40000 / v0, e = h('div', { class: 'ops' + (r.isNu ? ' nu' : '') }, r.isNu ? h('span', { class: 'naam', style: 'font:600 15px/1.3 var(--smal)' }, r.naam) : h('button', { type: 'button', class: 'naam', title: 'Deze opstelling laden', onclick: () => laadOpstelling(r.o) }, r.naam), h('b', {}, nl(kmu(r.u.v), 1) + ' km/u'), r.isNu ? h('span') : h('button', { type: 'button', class: 'weg', 'aria-label': `Verwijder ${r.naam}`, onclick: () => { opslag.wis('opstellingen', r.o.id); if (ref?.id === r.o.id) ref = null; reken(); } }, '×'), h('i'), h('small', {}, r.onder + (t === null ? '' : t === 0 ? '' : `. ${Math.abs(t) < 1 ? 'Even snel' : `${duur(Math.abs(t))} ${t > 0 ? 'langzamer' : 'sneller'}`} over 40 km`))); e.style.setProperty('--b', ((r.u.v - mn) / (mx - mn) * 100).toFixed(1) + '%'); return e;
  }));
}
const duur = s => { const m = Math.floor(s / 60), r = Math.round(s % 60); return m ? `${m} min ${r} s` : `${r} s`; };
function laadOpstelling(o) { Object.assign(S, BEGIN, o.S); paneel(); opbouw(); bewaarSessie(); }

// ---------- bedieningspanelen ----------
const TABS = [['fiets', 'Fiets'], ['wielen', 'Wielen'], ['renner', 'Renner'], ['houding', 'Houding'], ['weer', 'Weer']];
function tabs() {
  if (mob?.aan) { mob.volgTab(); $('tabs').replaceChildren(...[...TABS, ['uitkomst', 'Uitkomst']].map(([id, n]) => { const b = h('button', { type: 'button', role: 'tab', id: 'tab-' + id, 'aria-selected': String(mob.stand !== 'dicht' && mob.tab === id), onclick: () => mob.kies(id) }); b.innerHTML = ICOON[id]; b.append(h('span', {}, n)); return b; })); return; }
  $('tabs').replaceChildren(...TABS.map(([id, n]) => h('button', { type: 'button', role: 'tab', id: 'tab-' + id, 'aria-selected': String(B.tab === id), onclick: () => { B.tab = id; tabs(); paneel(); $('paneel').scrollTop = 0; } }, n))); }
function schuif({ id, naam, min, max, step = 1, waarde, toon, op }) { const o = h('output', { for: id }, toon(waarde)), i = h('input', { type: 'range', id, min, max, step }); i.value = waarde; vul(i); i.addEventListener('input', () => { o.textContent = toon(+i.value); vul(i); op(+i.value); });
  const stapje = (d, t) => { let w; const zet = () => { const v = +i.value; i.value = v + d * step; if (+i.value !== v) i.dispatchEvent(new Event('input')); }, stop = () => clearTimeout(w), door = () => { zet(); w = setTimeout(door, 75); }; return h('button', { type: 'button', class: 'stapje', 'aria-label': `${naam} ${d > 0 ? 'hoger' : 'lager'}`, onclick: zet, onpointerdown: () => { w = setTimeout(door, 420); }, onpointerup: stop, onpointerleave: stop, onpointercancel: stop, oncontextmenu: e => e.preventDefault() }, t); };
  return h('div', {}, h('label', { class: 'kopje', for: id }, naam, o), h('span', { class: 'schuifrij' }, stapje(-1, '−'), i, stapje(1, '+'))); }
function seg(naam, opties, waarde, op) { const g = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': naam }, ...opties.map(([v, n]) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(v === waarde), onclick: () => { op(v); paneel(); } }, n))); return h('div', {}, h('div', { class: 'kopje' }, naam), g); }
function keuze(id, naam, opties, waarde, op, noot) { const s = h('select', { id }, ...opties.map(o => h('option', { value: o.id }, o.naam))); s.value = waarde; s.addEventListener('change', () => op(s.value)); return h('div', {}, h('label', { class: 'kopje', for: id }, naam), s, noot ? h('p', { class: 'noot', style: 'margin-top:6px' }, noot) : null); }
function wegknop(soort, x) { return x.eigen ? h('button', { type: 'button', class: 'weg', 'aria-label': `Verwijder ${x.naam}`, onclick: e => { e.stopPropagation(); opslag.wis(soort, x.id); } }, '×') : null; }

function wielTekening(w) { const R = 26, b = 2.6, v = Math.min(w.achter, 300) / 341 * R, d = w.voor / 341 * R, ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'); s.setAttribute('viewBox', '-28 -28 56 56'); s.setAttribute('aria-hidden', 'true'); const r1 = R - b, dicht = w.achter > 200; s.innerHTML = `<circle r="${R - b / 2}" fill="none" stroke="#5b6265" stroke-width="${b}"/><circle r="${r1 - d / 2}" fill="none" stroke="#eef0ee" stroke-width="${Number(d)}"/>` + (dicht ? '<path d="M0,-21 A21,21 0 0 1 0,21 Z" fill="#eef0ee"/>' : '') + Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6; return `<line x1="${2 * Math.cos(a)}" y1="${2 * Math.sin(a)}" x2="${(r1 - d) * Math.cos(a)}" y2="${(r1 - d) * Math.sin(a)}" stroke="#7d8588" stroke-width=".6"/>`; }).join('') + '<circle r="2.4" fill="#7d8588"/>'; return s; }

function paneel() {
  const P = $('paneel'), { f, w, b, maat } = nu(), t = B.tab; let k = [];
  if (t === 'fiets') {
    const kaart = x => h('div', { style: 'position:relative' }, h('button', { type: 'button', role: 'radio', class: 'kaart fiets', 'aria-checked': String(x.id === f.id), onclick: () => { const o = { fiets: x.id, wielen: '', band: '', maat: 'auto' }, tt = D.modellen[x.model]?.ligstuur, was = D.modellen[f.model]?.ligstuur; if (tt && S.houding !== 'opzet') Object.assign(o, { houding: 'opzet', elleboog: 0, hoofd: 0 }); else if (!tt && was && S.houding === 'opzet') o.houding = 'hoods'; if (B.modus !== 'fiets') zetModus('fiets'); wijzig(o); paneel(); mob?.naKeuze(); } }, h('img', { src: foto[x.id] || LEEG, alt: '', loading: 'lazy', 'data-foto': x.id }), h('span', {}, h('small', {}, x.merk), h('b', {}, x.naam))), wegknop('fietsen', x));
    const soorten = ['Aero', 'Allround', 'Licht', 'Endurance', 'Gravel', 'Tijdrit', 'Klassiek'], titel = { Allround: 'Allround met aeroprofiel', Licht: 'Lichte racefietsen', Tijdrit: 'Tijdrit en triatlon' }, eigen = D.fietsen.filter(x => x.eigen || !soorten.includes(x.soort));
    // zoeken op merk, naam, type, jaar of groep; elk woord moet ergens voorkomen
    const kaal = q => String(q ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), tekst = x => kaal([x.merk, x.naam, x.jaar, x.type, titel[x.soort] || x.soort, x.soort, x.groep, ...(x.trefwoorden || [])].join(' ')), merken = [...new Set(D.fietsen.map(x => x.merk))].sort((a, b) => a.localeCompare(b, 'nl')), lijst = h('div', { role: 'radiogroup', 'aria-label': 'Fiets', class: 'fietslijst' }), tel = h('p', { class: 'noot', role: 'status' });
    const vulLijst = () => { const w = kaal(B.zoek || '').split(/\s+/).filter(Boolean), raak = D.fietsen.filter(x => (!B.merk || x.merk === B.merk) && (!mob?.aan || !B.soort || x.soort === B.soort) && w.every(q => tekst(x).includes(q))), gefilterd = w.length || B.merk || mob?.aan && B.soort; lijst.replaceChildren(...soorten.map(n => [n, raak.filter(x => x.soort === n && !x.eigen)]).concat([['Zelf toegevoegd', raak.filter(x => eigen.includes(x))]]).filter(q => q[1].length).map(([n, l]) => h('section', {}, h('h3', { class: 'kopje' }, titel[n] || n), h('div', { class: 'keus fietsen' }, ...l.map(kaart))))); tel.textContent = !raak.length ? 'Geen fiets gevonden. Zoek op een ander merk of type, of voeg de fiets hieronder zelf toe.' : gefilterd ? `${raak.length} van ${D.fietsen.length} fietsen` : `${D.fietsen.length} fietsen`; wis.hidden = !B.zoek; P.classList.toggle('gefilterd', !!gefilterd); };
    const veld = h('input', { type: 'search', id: 'zoekfiets', placeholder: mob?.aan ? 'Zoek een fiets' : 'Zoek op merk, naam of type', 'aria-label': 'Zoek een fiets', autocomplete: 'off', spellcheck: 'false', enterkeyhint: 'search', onfocus: () => { if (mob?.aan) mob.zet('vol'); }, onkeydown: e => { if (e.key === 'Enter') veld.blur(); }, oninput: () => { B.zoek = veld.value; vulLijst(); } }), wis = h('button', { type: 'button', 'aria-label': 'Zoekopdracht wissen', onclick: () => { B.zoek = veld.value = ''; vulLijst(); veld.focus(); } }, '×'), mk = h('select', { id: 'merk', 'aria-label': 'Merk' }, ...['', ...merken].map(m => h('option', { value: m }, m ? `${m} (${D.fietsen.filter(x => x.merk === m).length})` : 'Alle merken')));
    mk.value = B.merk || ''; mk.addEventListener('change', () => { B.merk = mk.value; vulLijst(); });
    veld.value = B.zoek || ''; vulLijst();
    const toevoegen = h('button', { type: 'button', class: 'knop', onclick: () => formFiets({ D, h, venster, basis: f, klaar: x => { opslag.zet('fietsen', x); } }) }, 'Fiets toevoegen'), maatkeuze = keuze('maat', 'Framemaat', [{ id: 'auto', naam: `Past bij lengte (maat ${kiesMaat(f, S.lengte)})` }, ...Object.keys(f.maten).map(m => ({ id: m, naam: `Maat ${m}` }))], S.maat, v => { wijzig({ maat: v }); paneel(); }, `Stack ${nl(f.maten[maat].stack)} mm, reach ${nl(f.maten[maat].reach)} mm, stuurpen ${nl(f.maten[maat].stuurpen)} mm`), info = h('p', { class: 'noot' }, `${f.merk} ${f.naam}, ${f.jaar}, ${f.type.toLowerCase()}, ${nl(f.gewicht, 1)} kg.`), bron = h('p', { class: 'noot' }, [f.groep, f.bron].filter(Boolean).join('. '));
    if (mob?.aan) { // telefoon: zoeken en soort blijven bovenaan staan, de gekozen fiets met zijn maat staat voor de lijst
      const chips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Soort fiets' }), tekenChips = () => chips.replaceChildren(...['', ...soorten].map(n => h('button', { type: 'button', 'aria-pressed': String((B.soort || '') === n), onclick: () => { B.soort = n; for (const [i, c] of [...chips.children].entries()) c.setAttribute('aria-pressed', String(['', ...soorten][i] === n)); vulLijst(); P.scrollTop = 0; } }, n || 'Alle'))), zoek = h('div', { class: 'zoekkop' }, h('div', { class: 'zoekrij' }, h('div', { class: 'zoekveld' }, veld, wis), mk), chips); tekenChips(); requestAnimationFrame(() => { const c = chips.querySelector('[aria-pressed=true]'); if (c) chips.scrollLeft = c.offsetLeft - 70; });
      k = [zoek, h('div', { class: 'gekozen' }, h('img', { src: foto[f.id] || LEEG, alt: '', 'data-foto': f.id }), h('div', {}, h('small', {}, `${f.merk}, ${f.jaar}`), h('b', {}, f.naam), h('small', {}, `${f.type}, ${nl(f.gewicht, 1)} kg`)), maatkeuze), tel, lijst, toevoegen, bron];
    } else k = [h('div', { class: 'zoekveld' }, veld, wis), h('div', { class: 'merkkeuze' }, mk, tel), lijst, toevoegen, maatkeuze, info, bron];
  } else if (t === 'wielen') {
    k = [h('div', { class: 'keus', role: 'radiogroup', 'aria-label': 'Wielset' }, ...D.wielen.map(x => h('div', { style: 'position:relative' }, h('button', { type: 'button', role: 'radio', class: 'kaart wiel', 'aria-checked': String(x.id === w.id), onclick: () => { if (B.modus !== 'fiets') zetModus('fiets'); wijzig({ wielen: x.id }); paneel(); mob?.naKeuze(); } }, wielTekening(x), h('b', {}, x.naam), h('small', {}, `${x.voor === x.achter ? x.voor : `${x.voor} / ${x.achter > 200 ? 'dicht' : x.achter}`}${x.achter > 200 ? '' : ' mm'} hoog, ${nl(x.breedte, x.breedte % 1 ? 1 : 0)} mm breed, ${nl(x.gewicht)} g${x.id === f.wielen ? '. Standaard op deze fiets' : ''}`)), wegknop('wielen', x)))),
      h('button', { type: 'button', class: 'knop', onclick: () => formWiel({ D, h, venster, klaar: x => { opslag.zet('wielen', x); } }) }, 'Wielset toevoegen'),
      keuze('band', 'Banden', D.uit.banden, b.id, v => { wijzig({ band: v }, 'reken'); paneel(); }, `Crr ${nl(b.crr, 4)} op de rol. ${b.bron}.`), h('p', { class: 'noot' }, w.bron || '')];
  } else if (t === 'renner') {
    const lim = (l, g = S.geslacht) => [Math.ceil(16.2 * (l / 100) ** 2), Math.min(150, Math.floor((g === 'v' ? 44 : 43) * (l / 100) ** 2))], gr = lim(S.lengte), vg = lijf.vetGrens(S.geslacht, S.lengte, S.gewicht);
    const bij = () => { const [a, b] = lijf.vetGrens(S.geslacht, S.lengte, S.gewicht), i = $('vet'); if (!i) return; i.min = a; i.max = b; i.value = vetNu(); vul(i); i.closest('div').querySelector('output').textContent = vetTekst(); knopVet(); lijfmaten(); }, vetTekst = () => vetNu() + ' %', knopVet = () => { const e = $('vetauto'); e.setAttribute('aria-pressed', String(!S.vet)); e.textContent = S.vet ? `Zet op gemiddeld (${lijf.vetGemiddeld(S.geslacht, S.lengte, S.gewicht)}%)` : 'Gemiddeld bij dit postuur'; };
    k = [seg('Weergave', [['fiets', 'Op de fiets'], ['staand', 'Staand'], ['rij', 'Vergelijk']], B.modus, v => zetModus(v)), seg('Laag', [['huid', 'Huid'], ['spier', 'Spieren'], ['vet', 'Vetlaag']], B.weergave, v => { B.weergave = v; toonRenner(); lagen(); beeldknoppen(); }),
      seg('Renner', [['m', 'Man'], ['v', 'Vrouw']], S.geslacht, v => { const o = { geslacht: v, vet: 0 }; if (v === 'v' && S.lengte === 178 && S.gewicht === 77) Object.assign(o, { lengte: 168, gewicht: 62 }); else if (v === 'm' && S.lengte === 168 && S.gewicht === 62) Object.assign(o, { lengte: 178, gewicht: 77 }); wijzig(o); }),
      schuif({ id: 'lengte', naam: 'Lengte', min: 145, max: 205, waarde: S.lengte, toon: v => v + ' cm', op: v => { const [a, z] = lim(v), w = Math.min(z, Math.max(a, S.gewicht)); wijzig({ lengte: v, gewicht: w }); const i = $('gewicht'); i.min = a; i.max = z; i.value = w; vul(i); i.closest('div').querySelector('output').textContent = w + ' kg'; bij(); } }),
      schuif({ id: 'gewicht', naam: 'Gewicht', min: gr[0], max: gr[1], waarde: S.gewicht, toon: v => v + ' kg', op: v => { wijzig({ gewicht: v }); bij(); } }),
      h('div', {}, schuif({ id: 'vet', naam: 'Vetpercentage', min: vg[0], max: vg[1], waarde: vetNu(), toon: v => v + ' %', op: v => { wijzig({ vet: v }); knopVet(); lijfmaten(); } }), h('button', { type: 'button', id: 'vetauto', class: 'link klein', onclick: () => { wijzig({ vet: 0 }); bij(); } }), h('p', { class: 'noot', id: 'vetnoot' })),
      h('dl', { id: 'lijfmaten', class: 'maatlijst' }),
      keuze('helm', 'Helm', D.uit.helmen, S.helm, v => wijzig({ helm: v })), keuze('kleding', 'Kleding', D.uit.kleding, S.kleding, v => wijzig({ kleding: v })),
      schuif({ id: 'trap', naam: 'Trapfrequentie', min: 50, max: 120, waarde: S.trap, toon: v => v + ' omw/min', op: v => wijzig({ trap: v }, 'reken') }), schuif({ id: 'extra', naam: 'Kleding, bidons en gereedschap', min: 0, max: 8, step: .5, waarde: S.extra, toon: v => nl(v, 1) + ' kg', op: v => wijzig({ extra: v }, 'reken') })];
  } else if (t === 'houding') {
    k = [h('div', { class: 'houdingen', role: 'radiogroup', 'aria-label': 'Fietshouding' }, ...HOUDINGEN.map(d => h('button', { type: 'button', role: 'radio', class: 'kaart', 'aria-checked': String(d.id === S.houding), title: d.naam, onclick: () => { const o = { houding: d.id, elleboog: 0, hoofd: 0, uit: 0, schouder: 0 }, lig = (d.id === 'opzet') !== (S.houding === 'opzet'); if (B.modus !== 'fiets') zetModus('fiets'); wijzig(o, lig ? 'bouw' : 'houding'); samenvatting(maat, 0); paneel(); mob?.naKeuze(); } }, schets(d), h('b', {}, d.kort)))),
      h('h3', {}, 'Lichaam'), schuif({ id: 'elleboog', naam: 'Ellebogen buigen', min: -20, max: 40, waarde: S.elleboog, toon: v => v === 0 ? 'standaard' : v > 0 ? `${v}° dieper` : `${-v}° rechter`, op: v => wijzig({ elleboog: v }, 'houding') }), schuif({ id: 'uit', naam: 'Stand van de ellebogen', min: -30, max: 30, waarde: S.uit, toon: v => v === 0 ? 'standaard' : v > 0 ? `${v}° naar buiten` : `${-v}° naar binnen`, op: v => wijzig({ uit: v }, 'houding') }),
      schuif({ id: 'hoofd', naam: 'Hoofd', min: -10, max: 30, waarde: S.hoofd, toon: v => v === 0 ? 'standaard' : v > 0 ? `${v}° omlaag` : `${-v}° omhoog`, op: v => wijzig({ hoofd: v }, 'houding') }), schuif({ id: 'schouder', naam: 'Schouders optrekken', min: 0, max: 20, waarde: S.schouder, toon: v => v === 0 ? 'ontspannen' : `${v}°`, op: v => wijzig({ schouder: v }, 'houding') }),
      h('h3', {}, 'Afstelling van de fiets'), schuif({ id: 'zadel', naam: 'Zadelhoogte', min: -30, max: 20, waarde: S.zadel, toon: v => `${nl((fiets.zadelH ?? .74) * 100, 1)} cm${v ? ` (${v > 0 ? '+' : '−'}${Math.abs(v)} mm)` : ''}`, op: v => wijzig({ zadel: v }) }), schuif({ id: 'spacers', naam: 'Spacers onder de stuurpen', min: 0, max: 40, step: 5, waarde: S.spacers, toon: v => v + ' mm', op: v => wijzig({ spacers: v }) }),
      schuif({ id: 'pen', naam: 'Stuurpen', min: -30, max: 40, step: 10, waarde: S.pen, toon: v => `${Math.round((fiets.p?.stuurpen ?? .1) * 1000 - (fiets.afstel?.pen || 0) * 1000 + v)} mm`, op: v => wijzig({ pen: v }) }), schuif({ id: 'stuur', naam: 'Stuurbreedte', min: -60, max: 40, step: 10, waarde: S.stuur, toon: v => `${nl(40 + v / 10)} cm`, op: v => wijzig({ stuur: v }) }),
      h('dl', { id: 'positie', class: 'maatlijst twee' }), h('p', { class: 'noot' }, 'De romp volgt uit fiets en houding: een lager of verder stuur en meer gebogen armen geven een vlakkere rug. Een lager hoofd scheelt oppervlak, maar in de windtunnel nam de weerstand daardoor niet af.')];
  } else {
    k = [schuif({ id: 'wind', naam: 'Wind', min: 0, max: 50, waarde: S.wind, toon: v => v + ' km/u', op: v => wijzig({ wind: v }, 'reken') }), schuif({ id: 'windhoek', naam: 'Windrichting', min: 0, max: 180, step: 5, waarde: S.windhoek, toon: v => v < 15 ? 'tegen' : v > 165 ? 'mee' : v < 75 ? `schuin tegen, ${v}°` : v <= 105 ? `van opzij, ${v}°` : `schuin mee, ${v}°`, op: v => wijzig({ windhoek: v }, 'reken') }),
      schuif({ id: 'helling', naam: 'Helling', min: -10, max: 15, step: .5, waarde: S.helling, toon: v => nl(v, 1) + ' %', op: v => wijzig({ helling: v }, 'reken') }), schuif({ id: 'temp', naam: 'Temperatuur', min: -5, max: 40, waarde: S.temp, toon: v => v + ' °C', op: v => wijzig({ temp: v }, 'reken') }), schuif({ id: 'hoogte', naam: 'Hoogte boven zee', min: 0, max: 2500, step: 50, waarde: S.hoogte, toon: v => nl(v) + ' m', op: v => wijzig({ hoogte: v }, 'reken') }),
      keuze('wegdek', 'Wegdek', D.uit.wegdek, S.wegdek, v => wijzig({ wegdek: v }, 'reken'))];
  }
  if (mob?.aan) k.push(h('button', { type: 'button', class: 'knop', id: 'allesherstel', onclick: () => herstel(Object.keys(BEGIN), 'Alles') }, 'Alles herstellen'));
  P.replaceChildren(...k); positiecijfers(); if (t === 'renner') { lijfmaten(); const e = $('vetauto'); e.setAttribute('aria-pressed', String(!S.vet)); e.textContent = S.vet ? `Zet op gemiddeld (${lijf.vetGemiddeld(S.geslacht, S.lengte, S.gewicht)}%)` : 'Gemiddeld bij dit postuur'; }
  herstelknoppen();
}

// Hoeken van de houding, zoals een bikefitter ze meet
function positiecijfers() {
  const e = $('positie'); if (!e || !renner?.h) return; if (renner.staand) zetHouding(); const g = (a, b, c) => { const u = a.clone().sub(b).normalize(), v = c.clone().sub(b).normalize(); return Math.acos(Math.max(-1, Math.min(1, u.dot(v)))) * 180 / Math.PI; }, c0 = crank;
  crank = Math.PI; benen(); const p = n => renner.bot(n), knie = 180 - g(p('upperleg01.R'), renner.knie.R, p('foot.R')); crank = 0; benen(); const heup = g(p('spine01'), p('upperleg01.R'), renner.knie.R); crank = c0; benen();
  const sch = p('upperarm01.R').clone().add(p('upperarm01.L')).multiplyScalar(.5), hp = p('upperleg01.R').clone().add(p('upperleg01.L')).multiplyScalar(.5), rug = Math.atan2(sch.y - hp.y, sch.x - hp.x) * 180 / Math.PI, arm = 180 - g(p('upperarm01.R'), renner.elleboogP.R, p('wrist.R')), ond = Math.atan2(renner.elleboogP.R.y - p('wrist.R').y, Math.hypot(p('wrist.R').x - renner.elleboogP.R.x, .001)) * 180 / Math.PI, drop = (renner.heupPunt.y - .088 * renner.schaal - (grepenNu.hood?.y ?? grepenNu.klem.y)) * 100;
  e.replaceChildren(...[['Rug boven horizontaal', nl(rug) + '°'], ['Elleboog gebogen', nl(arm) + '°'], ['Onderarm boven horizontaal', nl(ond) + '°'], ['Knie onderin gebogen', nl(knie) + '°'], ['Heuphoek boven in de slag', nl(heup) + '°'], ['Zadel boven de grepen', nl(drop, 1) + ' cm']].map(([a, b]) => h('div', {}, h('dt', {}, a), h('dd', {}, b)))); if (B.modus !== 'fiets') toonRenner();
}

// ---------- herstellen ----------
const PERTAB = { fiets: ['fiets', 'wielen', 'band', 'maat'], wielen: ['wielen', 'band'], renner: ['geslacht', 'lengte', 'gewicht', 'vet', 'helm', 'kleding', 'trap', 'extra'], houding: ['houding', 'elleboog', 'hoofd', 'uit', 'schouder', 'stuur', 'spacers', 'pen', 'zadel'], weer: ['wind', 'windhoek', 'helling', 'temp', 'hoogte', 'wegdek'] };
let terug = null, terugTijd;
function herstel(velden, naam) { const oud = Object.fromEntries(velden.map(v => [v, S[v]])), o = Object.fromEntries(velden.map(v => [v, BEGIN[v]])); if (velden.includes('fiets') && !velden.includes('houding') && S.houding === 'opzet' && D.modellen[nu().f.model]?.ligstuur) { oud.houding = S.houding; o.houding = 'hoods'; } if (velden.includes('houding') && D.modellen[vind(D.fietsen, o.fiets || S.fiets).model]?.ligstuur) o.houding = 'opzet'; wijzig(o); terug = { oud, naam }; clearTimeout(terugTijd); terugTijd = setTimeout(() => { terug = null; herstelknoppen(); }, 12000); paneel(); }
function herstelknoppen() {
  const t = TABS.find(x => x[0] === B.tab), anders = l => l.some(v => S[v] !== BEGIN[v]);
  if (terug) { $('herstel').replaceChildren(h('span', {}, `${terug.naam} hersteld`), h('button', { type: 'button', onclick: () => { const o = terug.oud; terug = null; wijzig(o); paneel(); } }, 'Ongedaan maken')); return; }
  if (mob?.aan) { const a = $('allesherstel'); if (a) a.disabled = !anders(Object.keys(BEGIN)); $('herstel').replaceChildren(...(anders(PERTAB[B.tab]) ? [h('button', { type: 'button', 'aria-label': `${t[1]} herstellen`, onclick: () => herstel(PERTAB[B.tab], t[1]) }, 'Herstel')] : [])); return; }
  $('herstel').replaceChildren(h('button', { type: 'button', disabled: !anders(PERTAB[B.tab]), onclick: () => herstel(PERTAB[B.tab], t[1]) }, `${t[1]} herstellen`), h('button', { type: 'button', disabled: !anders(Object.keys(BEGIN)), onclick: () => herstel(Object.keys(BEGIN), 'Alles') }, 'Alles herstellen'));
}
const LEEG = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 8.6"/%3E';

// Schets van een houding uit het echte skelet
function schets(d) {
  const ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'); s.setAttribute('viewBox', '-0.86 -1.60 1.84 1.46'); s.setAttribute('aria-hidden', 'true'); if (!grepenNu) return s;
  const c0 = crank; crank = 1.9; renner.setHouding(maakHouding(d, grepenNu, renner.heupPunt)); renner.benen(crank, { r: renner.crankLen, breedte: .117, dikte: .024 });
  const p = n => renner.bot(n), q = v => `${v.x.toFixed(3)},${(-v.y).toFixed(3)}`, R = 'R', hd = p('head').clone().add(new T.Vector3(.02, .075, 0).applyQuaternion(renner.Q[renner.b.head])), lijn = (a, w, k = 'currentColor') => `<polyline points="${a.map(q).join(' ')}" fill="none" stroke="${k}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`, g = grepenNu;
  s.innerHTML = `<g color="#eef0ee">` + lijn([g.klem, g.hood, g.tip], .022, '#7d8588') + lijn([g.hood, g.drop, new T.Vector3(g.drop.x - .10, g.drop.y - .05, 0)], .022, '#7d8588') + lijn([p('root'), p('spine04'), p('spine02'), p('spine01'), p('neck01')], .15) + lijn([p('upperleg02.' + R), renner.knie.R, p('foot.' + R)], .085, '#9aa2a4') + lijn([p('upperarm01.' + R), renner.elleboogP.R, p('wrist.' + R)], .062, 'var(--accent)') + `<circle cx="${hd.x.toFixed(3)}" cy="${(-hd.y).toFixed(3)}" r=".092" fill="currentColor"/></g>`; crank = c0; zetHouding(); if (B.modus !== 'fiets') toonRenner(); return s;
}

// ---------- beeldlagen ----------
function beeldknoppen() {
  $('modus').replaceChildren(...[['fiets', 'Op de fiets'], ['staand', 'Staand'], ['rij', 'Vet vergelijken']].map(([m, n]) => h('button', { type: 'button', 'aria-pressed': String(B.modus === m), onclick: () => zetModus(m) }, n)));
  $('standen').replaceChildren(...Object.entries(B.modus === 'fiets' ? STANDEN : STAAND[B.modus]).map(([id, x]) => h('button', { type: 'button', 'aria-pressed': String(B.stand === id), onclick: () => { B.stand = id; stage.zetStand(id); beeldknoppen(); mob?.beeld(null); } }, x.naam)));
  if (B.modus !== 'fiets') { $('lagen').replaceChildren(...[['sport', 'Sportkleding'], ['fiets', 'Fietskleding']].map(([k, n]) => h('button', { type: 'button', 'aria-pressed': String(B.dracht === k), onclick: () => { B.dracht = k; toonRenner(); beeldknoppen(); } }, n))); $('laagregel').replaceChildren(); $('legenda').replaceChildren(); marge(); return; }
  $('lagen').replaceChildren(...[['rook', 'Rooklijnen'], ['druk', 'Druk'], ['snede', 'Zog']].map(([k, n]) => h('button', { type: 'button', 'aria-pressed': String(B[k]), onclick: () => { B[k] = !B[k]; lagen(); beeldknoppen(); } }, n)));
  const r = []; if (B.rook) { const z = h('input', { type: 'range', id: 'kamz', min: -45, max: 45, step: 1, 'aria-label': 'Plaats van het rookvlak' }); z.value = B.kam === 'vlak' ? B.kamZ * 100 : 0; vul(z); z.addEventListener('input', () => { B.kam = 'vlak'; B.kamZ = z.value / 100; vul(z); lagen(); $('kamalles').setAttribute('aria-pressed', 'false'); }); r.push(h('label', { for: 'kamz' }, 'Eén rookvlak', z, h('button', { type: 'button', id: 'kamalles', class: 'link', 'aria-pressed': String(B.kam === 'raster'), onclick: () => { B.kam = 'raster'; lagen(); beeldknoppen(); } }, 'hele rookkam'))); }
  if (B.snede) { const z = h('input', { type: 'range', id: 'snedex', min: -230, max: 120, step: 2 }); z.value = B.snedeX * 100; vul(z); z.addEventListener('input', () => { B.snedeX = z.value / 100; vul(z); lagen(); }); r.push(h('label', { for: 'snedex' }, 'Doorsnede', z)); }
  $('laagregel').replaceChildren(...r); marge();
}
function marge() { if (mob?.aan) { mob.zet(mob.stand, true); return; } const b = $('beeld').offsetHeight, k = $('kop').offsetHeight; stage.marge = { l: 0, r: 0, o: Math.min(70, k * .7), b: Math.max(0, b * (B.modus === 'fiets' ? .72 : 1.08)) }; stage.bw = 0; }
// Wijs een plek op het lichaam aan: naam van de spier of dikte van het onderhuidse vet
function wijsAan(e) {
  const t = $('aanwijzer'); if (B.weergave === 'huid' || B.modus === 'rij' || !renner) { t.hidden = true; return; }
  const r = $('doek').getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top, L = renner.data, nu = L.nu, p = renner.pu, bi = L.bi, bw = L.bw, van = L.van, M = renner.bones.map((b, i) => new T.Matrix4().multiplyMatrices(b.matrixWorld, renner.inv[i]).elements), vp = new T.Matrix4().multiplyMatrices(stage.cam.projectionMatrix, stage.cam.matrixWorldInverse).elements, gy = renner.groep.position.y; if (!wijsAan.eerste) { wijsAan.eerste = new Uint16Array(nu); for (let i = van.length - 1; i >= 0; i--) wijsAan.eerste[van[i]] = i; } let best = -1, bz = 9, bd = 1e9;
  for (let i = 0; i < nu; i++) { const s = wijsAan.eerste[i] * 4, x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2]; let X = 0, Y = 0, Z = 0; for (let j = 0; j < 4; j++) { const w = bw[s + j] / 255; if (!w) continue; const m = M[bi[s + j]]; X += w * (m[0] * x + m[4] * y + m[8] * z + m[12]); Y += w * (m[1] * x + m[5] * y + m[9] * z + m[13]); Z += w * (m[2] * x + m[6] * y + m[10] * z + m[14]); } Y += gy; const W = vp[3] * X + vp[7] * Y + vp[11] * Z + vp[15], sx = ((vp[0] * X + vp[4] * Y + vp[8] * Z + vp[12]) / W + 1) / 2 * r.width, sy = (1 - (vp[1] * X + vp[5] * Y + vp[9] * Z + vp[13]) / W) / 2 * r.height, d = Math.hypot(sx - mx, sy - my); if (d > 13) continue; const sc = W + d * .0025; if (sc < bz) { bz = sc; best = i; bd = d; } }
  const g = best < 0 ? 0 : L.sp.groep[best], naam = L.sp.namen[g]; if (best < 0 || (B.weergave === 'spier' && !naam)) { t.hidden = true; renner.kleur.kies.value = 0; return; }
  if (B.weergave === 'spier') { renner.kleur.kies.value = g; t.textContent = naam; } else t.textContent = `${nl(renner.vetDikte[best], renner.vetDikte[best] < 10 ? 1 : 0)} mm vet`; t.hidden = false; t.style.transform = `translate(${Math.min(r.width - 190, mx + 14)}px,${Math.max(6, my - 34)}px)`;
}
function lagen() {
  if (B.weergave !== 'huid' && !(B.modus === 'fiets' && B.druk)) { const v = B.weergave === 'vet'; $('legenda').replaceChildren(h('div', {}, v ? 'Dikte van het onderhuidse vet' : 'Spieren, pezen en bot onder de huid'), ...(v ? [h('i', { style: 'background:linear-gradient(90deg,#3f5a80,#5aadc3,#adda9f 32%,#fbdb82 62%,#e76f50)' }), h('span', {}, h('span', { style: 'width:auto;margin:0' }, '1 mm'), h('span', { style: 'width:auto;margin:0' }, '26 mm of meer'))] : []), h('div', {}, 'Wijs een plek aan')); if (B.modus !== 'fiets') return; }
  else if (B.modus !== 'fiets') { $('legenda').replaceChildren(); return; }
  flow.rook.visible = stage.kamGroep.visible = B.rook; flow.setKam(B.kam, B.kamZ); stage.zetKam(B.kam, B.kamZ); flow.dU.uDrukMix.value = B.druk ? 1 : 0; snede.visible = B.snede; snede.position.x = B.snedeX;
  const g = B.druk ? ['Druk op het oppervlak', 'linear-gradient(90deg,#2a63e6,#4fc3e4,#cfd2cd,#ffab4b,#ee3024)', 'zuiging', 'stuwdruk'] : B.rook || B.snede && B.weergave === 'huid' ? ['Luchtsnelheid langs de renner', 'linear-gradient(90deg,#ff482a,#ffb36b,#dbeef0,#38c7eb)', 'traag', 'snel'] : null; if (B.weergave === 'huid' || B.druk) $('legenda').replaceChildren(...(g ? [h('div', {}, g[0]), h('i', { style: `background:${g[1]}` }), h('span', {}, h('span', { style: 'width:auto;margin:0' }, g[2]), h('span', { style: 'width:auto;margin:0' }, g[3]))] : []));
}
function venster(titel, inhoud) { const v = $('venster'); v.replaceChildren(h('div', { class: 'dkop' }, h('h2', {}, titel), h('button', { type: 'button', 'aria-label': 'Sluiten', onclick: () => v.close() }, '×')), h('div', { class: 'dlijf' }, ...inhoud)); if (!v.open) v.showModal(); return v; }

// Kleine studiofoto van elke fiets voor de keuzekaarten
async function maakFotos(alles = false) {
  if (!alles && !D.fietsen.some(f => f.eigen && !foto[f.id])) return;
  const W = 480, H = 258, rt = new T.WebGLRenderTarget(W, H, { samples: 4, colorSpace: T.SRGBColorSpace }), cam = new T.PerspectiveCamera(13.2, W / H, .1, 30), sc = new T.Scene(), b = new Bike(modellen), px = new Uint8Array(W * H * 4), c = document.createElement('canvas'); c.width = W; c.height = H; sc.background = new T.Color('#2a2e31'); sc.environment = stage.s.environment; sc.environmentIntensity = .75; const l = new T.DirectionalLight('#fff', 2.4); l.position.set(1, 4, 5); sc.add(l, new T.HemisphereLight('#fff', '#333', .5), b.groep); cam.position.set(.5, .72, 5.2); cam.lookAt(.095, .50, 0);
  for (const f of D.fietsen) { if (foto[f.id] || (!f.eigen && !alles)) continue; const maat = kiesMaat(f, 178); try { await b.zet({ fiets: f, maat, basisFiets: vind(D.fietsen, D.modellen[f.model].basis), wielen: vind(D.wielen, f.wielen), zadel: .745 }); } catch (e) { console.warn('foto', f.id, e); continue; } b.beweeg(1.75, .3); const r = stage.r, tm = r.toneMapping; r.setRenderTarget(rt); r.render(sc, cam); r.readRenderTargetPixels(rt, 0, 0, W, H, px); r.setRenderTarget(null); const x = c.getContext('2d'), im = x.createImageData(W, H); for (let y = 0; y < H; y++) im.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4); x.putImageData(im, 0, 0); foto[f.id] = c.toDataURL('image/jpeg', .86); document.querySelectorAll(`[data-foto="${CSS.escape(f.id)}"]`).forEach(i => i.src = foto[f.id]); }
  rt.dispose();
}

// ---------- hoofdlus ----------
const stil = matchMedia('(prefers-reduced-motion:reduce)').matches; let vorig = 0, som60 = 0, n60 = 0, sprong = 1;
function capsules() { const o = fiets.p.bbHoogte, v = new T.Vector3(0, o, 0), L = [...renner.capsules(), ...fiets.capsules()].map(c => ({ ...c, a: c.a.clone().add(v), b: c.b.clone().add(v) })); return L; }
function beeld(t) {
  requestAnimationFrame(beeld); if (!klaar || document.hidden) return; const dt = Math.min(.1, (t - vorig) / 1000 || .016); vorig = t; stap(dt);
  som60 += dt; if (++n60 >= 50) { const ms = som60 / n60 * 1000; som60 = n60 = 0; B.ms = ms; if (!B.vastRaster) { if (ms > 36 && flow.raster !== 'licht') { flow.setRaster('licht'); } else if (ms > 40 && (stage.dpr || 9) > 1) { stage.dpr = 1; } else if (ms > 45 && sprong < 2) sprong = 2; else if (ms < 17.5 && flow.raster === 'normaal' && !B.geprobeerd && flow.t > 240) { B.geprobeerd = true; flow.setRaster('fijn'); } } }
}
function labels() { const L = $('rijlabels').children; if (!L.length) return; const c = $('toneel'), W = c.clientWidth, H = c.clientHeight, v = new T.Vector3(); rijtje.forEach((r, i) => { if (!L[i]) return; v.set(0, W < 640 ? r.lengte + .24 : -.045, r.groep.position.z).project(stage.cam); L[i].style.transform = `translate(${((v.x + 1) / 2 * W).toFixed(1)}px,${((1 - v.y) / 2 * H).toFixed(1)}px) translateX(-50%)`; }); }
let tegoed = 0, tempo = 60; // stromingsstappen per seconde, gemeten
function stap(dt) {
  if (B.modus !== 'fiets') { const l = stage.lat, d = new T.Vector3().subVectors(stage.cam.position, stage.o.target).setY(0).normalize(), R = B.modus === 'rij' ? 2.5 : Math.max(.52, renner.breed.heup + .34); l.position.set(-d.z * R, 0, d.x * R); l.rotation.y = Math.atan2(stage.cam.position.x - l.position.x, stage.cam.position.z - l.position.z); stage.teken(dt); labels(); return; }
  const v = Math.max(1, uit?.v || 8), stroom = B.rook || B.druk || B.snede, U = Math.max(2, uit?.W.totaal || 8); let doe = false;
  if (stroom) { tegoed = Math.min(2 / 60, tegoed + dt); if (tegoed >= (sprong - .1) / 60) { tegoed = Math.max(0, tegoed - sprong / 60); doe = true; } tempo += ((doe ? 1 / dt : 0) - tempo) * Math.min(1, dt * 1.5); }
  const dtF = stroom ? Math.min(dt, flow.dt * flow.h / U * dt * Math.min(60, tempo)) : dt; B.vertraging = dt / Math.max(1e-6, dtF); // met stroming loopt alles in dezelfde slow motion
  if (!stil && uit?.P > 1) crank += S.trap / 60 * 2 * Math.PI * dtF; wielH += v / .341 * dtF; stage.bandTex.offset.x += v * dtF; crank %= Math.PI * 2; benen();
  if (doe) {
    const C = capsules(), T1 = flow.dt * flow.h / U; if (oudeCaps?.length === C.length) for (let i = 0; i < C.length; i++) if (C[i].tag.startsWith('been')) { const k = 1 / T1 / U; C[i].va = C[i].a.clone().sub(oudeCaps[i].a).multiplyScalar(k).clampLength(0, .5); C[i].vb = C[i].b.clone().sub(oudeCaps[i].b).multiplyScalar(k).clampLength(0, .5); } oudeCaps = C;
    flow.setObstakels(C, fiets.wielObstakels()); flow.stap(); flow.dU.uPm.value = flow.pm.texture;
  }
  flow.rookMat.uniforms.uPx.value = stage.pxPerM || .001; stage.teken(dt);
}

// ---------- start ----------
function bewaarSessie() { try { localStorage.setItem('fietswindtunnel', JSON.stringify(S)); } catch { } }
function koppelVelden() {
  const w = $('watt'), ws = $('wattschuif'), s = $('snel'), ss = $('snelschuif'); const zw = v => wijzig({ watt: Math.max(0, Math.min(1200, v || 0)), doel: 'watt' }, 'reken'), zs = v => wijzig({ snel: Math.max(0, Math.min(110, v || 0)), doel: 'snel' }, 'reken');
  const lees = e => parseFloat(e.value.replace(',', '.')); w.addEventListener('input', () => zw(lees(w))); ws.addEventListener('input', () => zw(+ws.value)); s.addEventListener('input', () => zs(lees(s))); ss.addEventListener('input', () => zs(+ss.value)); for (const e of [w, s]) { e.addEventListener('keydown', k => { if (k.key === 'Enter') e.blur(); }); e.addEventListener('blur', toonResultaat); }
  bijTaal(() => { if (!klaar) return; $('venster').close(); tabs(); paneel(); beeldknoppen(); lagen(); reken(); samenvatting(nu().maat, 0); toonRenner(); });
  $('bewaar').addEventListener('click', () => { const o = { id: 'o' + Date.now().toString(36), S: { ...S }, meting: { ...meting }, naam: labelVan(S).naam }; ref = o; opslag.zet('opstellingen', o); reken(); });
  { let t0 = 0; const op = e => { if (B.weergave === 'huid' || performance.now() - t0 < 45 || e.buttons) return; t0 = performance.now(); wijsAan(e); }; $('doek').addEventListener('pointermove', op); $('doek').addEventListener('pointerup', e => { if (B.weergave !== 'huid') wijsAan({ clientX: e.clientX, clientY: e.clientY }); }); $('doek').addEventListener('pointerleave', () => { $('aanwijzer').hidden = true; renner.kleur.kies.value = 0; }); }
  $('hoe').addEventListener('click', () => (isEn() ? explain : uitleg)({ D, h, venster, nl, uit, meting, S, flow, wielCda }));
}
async function start() {
  const j = f => fetch(f).then(r => { if (!r.ok) throw new Error(f + ' ' + r.status); return r.json(); });
  const [fi, wi, ui, mo, ij, me] = await Promise.all(['data/fietsen.json', 'data/wielen.json', 'data/uitrusting.json', 'data/modellen.json', 'data/ijking.json', 'assets/lichaam.json'].map(j)); laad(18, 'Renner laden');
  D = { fietsen: fi, wielen: wi, uit: ui, modellen: mo, ijking: ij, vast: { fietsen: fi, wielen: wi } };
  try { const s = JSON.parse(localStorage.getItem('fietswindtunnel') || 'null'); if (s && typeof s === 'object') for (const k in BEGIN) if (typeof s[k] === typeof BEGIN[k]) S[k] = s[k]; } catch { }
  lijf = new Lijfdata(me, await haalBinair('assets/lichaam.bin.txt'), await j('assets/spier.json'), await haalBinair('assets/spier.bin.txt')); lijf.uitr = new Uitrusting(await j('assets/helm.json'), await haalBinair('assets/helm.bin.txt'), await haalBinair('assets/haardicht.bin.txt')); const tl = new T.TextureLoader(), tex = {}; await Promise.all([['male', 'huid_male'], ['female', 'huid_female'], ['haar_male', 'haar_male'], ['haar_female', 'haar_female'], ['brauw', 'brauw'], ['wimper', 'wimper'], ['relief', 'relief'], ['porie', 'porie'], ['tricot', 'tricot'], ['plooi', 'plooi'], ['ecorche', 'ecorche']].map(async ([k, f]) => { const t = tex[k] = await tl.loadAsync(`assets/${f}.webp`); t.colorSpace = ['relief', 'porie', 'tricot', 'plooi', 'ecorche'].includes(k) ? T.NoColorSpace : T.SRGBColorSpace; t.anisotropy = 8; })); for (const f of fi) foto[f.id] = `assets/foto/${f.id}.jpg`; laad(45, 'Studio inrichten');
  stage = new Stage($('doek')); const Q = new URLSearchParams(location.search); B.raster = Q.get('raster'); B.vastRaster = !!B.raster; flow = new Flow(stage.r, B.raster || 'normaal'); const dU = flow.drukUniforms();
  renner = new Rider(lijf, tex); for (const m of [renner.mesh.material, renner.stof.material, renner.helmMat, renner.brilMat, renner.schoenMat]) flow.drukOp(m, dU);
  modellen = new Modellen(mo); fiets = new Bike(modellen, m => flow.drukOp(m, dU)); snede = flow.maakDoorsnede(); snede.rotation.y = Math.PI / 2; snede.position.set(B.snedeX, .975, 0); stage.s.add(renner.groep, fiets.groep, flow.rook, snede);
  laad(65, 'Fietsen laden'); await modellen.haal('common');
  opslag = new Opslag(); opslag.op = soort => { if (soort !== 'opstellingen') { D[soort] = [...D.vast[soort], ...opslag[soort]]; if (!D[soort].some(x => x.id === S[soort === 'fietsen' ? 'fiets' : 'wielen']) && (soort === 'fietsen' || S.wielen)) { wijzig(soort === 'fietsen' ? { fiets: D.fietsen[0].id } : { wielen: '' }); } if (['fiets', 'wielen'].includes(B.tab)) paneel(); if (soort === 'fietsen') maakFotos(); } else if (uit) lijst(); };
  mob = new Mobiel({ h, B, S, stage: () => stage, paneel, tabs, zetModus, kiesDoel: k => wijzig(k === 'watt' ? { doel: 'watt', watt: Math.round(uit.P) } : { doel: 'snel', snel: Math.round(kmu(uit.v) * 10) / 10 }, 'reken'), opTonen: () => { if (uit) grafiek(); }, bediening: () => { beeldknoppen(); lagen(); if (uit) { reken(); samenvatting(nu().maat, 0); } }, margeWeg: () => { marge(); stage.bw = 0; }, naam: id => id === 'uitkomst' ? 'Uitkomst' : TABS.find(t => t[0] === id)?.[1] || '' }); tabs(); beeldknoppen(); lagen(); koppelVelden(); await opbouw(); laad(90, 'Lucht op gang brengen'); paneel(); stage.maat();
  opslag.start(); klaar = true; window.__w = { mob, S, B, stage, flow, renner, fiets, stap, opbouw, wijzig, paneel, lagen, meet: () => meting, D, uit: () => uit, invoer, beeldknoppen, maakFotos, foto, zetModus, lijf, rijtje, tabs, zetCrank: c => { crank = c; benen(); } };
  if (!Q.has('stil')) requestAnimationFrame(beeld); $('laden').classList.add('klaar'); setTimeout(() => maakFotos(), 900); new ResizeObserver(() => { marge(); stage.maat(); if (uit) grafiek(); }).observe($('toneel')); if (!Q.has('stil')) return; window.__ready = true;
}
start().catch(e => { console.error(e); $('laden').querySelector('p').textContent = 'De windtunnel start niet'; $('laadtekst').textContent = /webgl/i.test(String(e)) ? 'Deze browser geeft geen toegang tot WebGL 2. Zet hardwareversnelling aan of probeer een andere browser.' : String(e.message || e); });
