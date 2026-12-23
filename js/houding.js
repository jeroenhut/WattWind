// Fietshoudingen. 'greep' verwijst naar een punt op het stuur; hoeken in graden.
// f = richting van de vingers, n = richting van de handpalm; z wordt voor links gespiegeld.
import { Vector3 } from 'three';
export const HOUDINGEN = [
  { id: 'tops', naam: 'Boven op het stuur', kort: 'Bovenop', greep: 'top', elleboog: 16, uit: 38, hoofd: 2, f: [.55, -.80, -.12], n: [-.45, -.60, 0], krul: [30, 62, 40], duim: [40, 14], pols: [-.050, .046, .004], cd: 0, bekken: .70, bol: .9 },
  { id: 'hoods', naam: 'Handen op de remgrepen', kort: 'Remgrepen', greep: 'hood', elleboog: 24, uit: 30, hoofd: 4, f: [.90, -.38, .05], n: [-.22, -.62, -.72], krul: [22, 48, 34], duim: [30, 12], pols: [-.064, .040, .020], bekken: .72, protractie: 16 },
  { id: 'drops', naam: 'Handen in de beugels', kort: 'Beugels', greep: 'drop', elleboog: 34, uit: 26, hoofd: 5, f: [.95, -.05, .10], n: [.12, -.12, -.98], krul: [42, 72, 42], duim: [20, 16], pols: [-.062, .014, .034], bekken: .74, protractie: 16 },
  { id: 'aerohoods', naam: 'Aero op de remgrepen, onderarmen vlak', kort: 'Aero-grepen', greep: 'hood', elleboog: 88, uit: 14, hoofd: 12, f: [.96, .05, -.06], n: [-.05, -.70, -.70], krul: [24, 50, 34], duim: [30, 12], pols: [-.070, .036, .014], bekken: .77, protractie: 22 },
  { id: 'dropslaag', naam: 'Diep in de beugels', kort: 'Diep', greep: 'drop', elleboog: 78, uit: 22, hoofd: 14, f: [.95, -.05, .10], n: [.12, -.12, -.98], krul: [42, 72, 42], duim: [20, 16], pols: [-.062, .014, .034], bekken: .77, protractie: 20 },
  { id: 'opzet', naam: 'Ligstuur (opzetstuur)', kort: 'Ligstuur', greep: 'lig', elleboog: 98, uit: 6, hoofd: 18, f: [.95, .30, .0], n: [.08, -.20, -.95], krul: [55, 80, 45], duim: [10, 6], pols: [-.050, -.008, .020], bekken: .80, protractie: 28, optrek: 8 },
];
const v = (a, k) => new Vector3(a[0], a[1], a[2] * k);
export function maakHouding(def, grepen, heup, bij = {}) {
  const g = grepen[def.greep], hand = k => { const s = k > 0 ? 'R' : 'L'; return [s, { pols: new Vector3(g.x, g.y, g.z * k).add(v(def.pols, k)), f: v(def.f, k).normalize(), n: v(def.n, k).normalize(), krul: def.krul, duim: def.duim }]; };
  return { heup, padY: def.greep !== 'lig' ? undefined : grepen.pad ? grepen.pad.y : grepen.klem.y + .035, handen: Object.fromEntries([hand(1), hand(-1)]), elleboog: Math.max(3, Math.min(125, def.elleboog + (bij.elleboog || 0))), uit: def.uit + (bij.uit || 0), hoofd: def.hoofd + (bij.hoofd || 0), bekken: def.bekken, bol: def.bol, protractie: (def.protractie ?? 14) + .5 * (bij.schouder || 0), optrek: (def.optrek || 0) + (bij.schouder || 0), krul: def.krul };
}
