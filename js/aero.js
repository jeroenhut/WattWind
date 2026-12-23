// Rekenmodel: CdA per onderdeel en de vergelijking tussen vermogen en snelheid (naar Martin e.a., 1998).
// Zuivere functies, geen 3D. Snelheden in m/s, vermogens in W.
export const G = 9.80665;

export function luchtdichtheid({ temp = 15, hoogte = 0, vocht = 70, druk = 1013.25 }) {
  const T = temp + 273.15, p = druk * 100 * Math.pow(1 - 2.25577e-5 * hoogte, 5.25588);
  const pv = vocht / 100 * 610.94 * Math.exp(17.625 * temp / (temp + 243.04));
  return (p - pv) / (287.058 * T) + pv / (461.495 * T);
}

// Wielset: CdA (voor + achter, m2) bij een aanstroomhoek. Zonder eigen meting geschat uit de velghoogte.
const HOEK = [0, 5, 10, 15];
export function wielCda(w, graden) {
  const h = Math.min(20, Math.abs(graden)); let t = w.cda;
  if (!t) { const d = Math.min(85, (w.voor * .6 + Math.min(w.achter, 120) * .4)) - 25; t = [.0262 - .00006 * d, .0268 - .00015 * d, .0278 - .00024 * d, .0294 - .00028 * d]; }
  let i = 0; while (i < 2 && h > HOEK[i + 1]) i++;
  const f = Math.min(1.3, (h - HOEK[i]) / 5); return Math.max(.006, t[i] + (t[i + 1] - t[i]) * f);
}

// Cd per houding, geijkt op een referentierenner (zie toelichting in de app)
export function rennerCda({ oppervlak, cd, gewicht, schaal = -0.2 }) { return oppervlak * cd * Math.pow(gewicht / 75, schaal); }

export function onderdelen(s, graden = 0) {
  const h = Math.min(12, Math.abs(graden)), g = Math.min(20, Math.abs(graden));
  return {
    renner: rennerCda(s.renner) * (1 + .004 * g), helm: s.helm || 0, kleding: s.kleding || 0,
    frame: (s.fiets.cda?.frameset ?? .042) + (s.fiets.cda?.perGraad ?? 0) * h, wielen: wielCda(s.wielen, graden), opzet: s.opzet ? .0020 : 0,
  };
}
export const som = o => Object.values(o).reduce((a, b) => a + b, 0);

export function wind(v, w = 0, hoek = 0) { // hoek: 0 = tegenwind, 90 = van opzij, 180 = mee
  const a = hoek * Math.PI / 180, langs = v + w * Math.cos(a), dwars = w * Math.sin(a);
  return { langs, dwars, totaal: Math.hypot(langs, dwars), yaw: Math.atan2(Math.abs(dwars), Math.max(.01, Math.abs(langs))) * 180 / Math.PI };
}

export function krachten(v, s) {
  const o = s.omgeving, W = wind(v, o.wind, o.windhoek), rho = luchtdichtheid(o), d = onderdelen(s, W.yaw), cda = som(d);
  const q = .5 * rho * W.totaal * W.langs, th = Math.atan(o.helling / 100), N = s.massa * G * Math.cos(th);
  return { W, rho, delen: d, cda, lucht: q * cda, druk: q, rol: N * s.crr, klim: s.massa * G * Math.sin(th), lager: .091 + .0087 * v };
}
export function vermogen(v, s) {
  const k = krachten(v, s), wiel = (k.lucht + k.rol + k.klim + k.lager) * v, P = wiel > 0 ? wiel / s.rendement : wiel;
  return { ...k, v, P, P_lucht: k.lucht * v, P_rol: k.rol * v, P_klim: k.klim * v, P_aandrijf: P - (k.lucht + k.rol + k.klim) * v };
}
export function snelheid(P, s) { // bisectie: P(v) stijgt monotoon in het bereik dat ertoe doet
  let lo = 0, hi = 40; if (vermogen(hi, s).P < P) return vermogen(hi, s);
  for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; vermogen(m, s).P < P ? lo = m : hi = m; }
  return vermogen((lo + hi) / 2, s);
}
