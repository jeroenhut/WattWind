// Fiets opbouwen: 3D-modellen (uit 3D Builds) vervormen naar de geometrie van elke maat, met instelbare wielen.
import * as T from 'three';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { framePunten, WIEL_R, RAD } from './fit.js';
import { lakSchil, bandProfiel, korrel } from './lak.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);

// 2D thin-plate-spline: buigt het frame soepel mee met de ankerpunten van een andere maat
function tps(van, naar) {
  const n = van.length, N = n + 3, A = Array.from({ length: N }, () => new Float64Array(N + 2)), U = r2 => r2 > 1e-12 ? r2 * Math.log(r2) : 0;
  for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) A[i][j] = U((van[i][0] - van[j][0]) ** 2 + (van[i][1] - van[j][1]) ** 2); A[i][n] = 1; A[i][n + 1] = van[i][0]; A[i][n + 2] = van[i][1]; A[n][i] = 1; A[n + 1][i] = van[i][0]; A[n + 2][i] = van[i][1]; A[i][N] = naar[i][0] - van[i][0]; A[i][N + 1] = naar[i][1] - van[i][1]; }
  for (let c = 0; c < N; c++) { let p = c; for (let r = c + 1; r < N; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r; [A[c], A[p]] = [A[p], A[c]]; const d = A[c][c]; for (let k = c; k < N + 2; k++) A[c][k] /= d; for (let r = 0; r < N; r++) if (r !== c) { const f = A[r][c]; if (f) for (let k = c; k < N + 2; k++) A[r][k] -= f * A[c][k]; } }
  return (x, y) => { let dx = A[n][N] + A[n + 1][N] * x + A[n + 2][N] * y, dy = A[n][N + 1] + A[n + 1][N + 1] * x + A[n + 2][N + 1] * y; for (let i = 0; i < n; i++) { const u = U((x - van[i][0]) ** 2 + (y - van[i][1]) ** 2); dx += A[i][N] * u; dy += A[i][N + 1] * u; } return [x + dx, y + dy]; };
}
function ankers(p) { // ankerpunten van een frame, met richting zodat buizen niet knikken
  const o = [], rond = (c, r) => o.push([c[0] + r, c[1]], [c[0] - r, c[1]], [c[0], c[1] + r], [c[0], c[1] - r]);
  rond([0, 0], .045); rond(p.achteras, .03);
  const h = [p.top[0] - p.onder[0], p.top[1] - p.onder[1]], l = Math.hypot(...h), nx = h[1] / l, ny = -h[0] / l;
  for (const c of [p.top, p.onder]) for (const s of [-.04, .04]) o.push([c[0] + nx * s, c[1] + ny * s]);
  const z = p.zitas; for (const [t, s] of [[1, .025], [1, -.025], [.72, .02], [.72, -.02], [.42, 0]]) o.push([p.zitTop[0] * t + z[1] * s, p.zitTop[1] * t - z[0] * s]);
  return o;
}

// Binaire bestanden staan als base64-tekst in assets/, zodat ze ook bij een gedeelde link laden. Een gewone .glb of .bin mag ook.
export async function haalBinair(pad) {
  const r = await fetch(pad); if (!r.ok) throw new Error(`${pad} ${r.status}`); if (!pad.endsWith('.txt')) return r.arrayBuffer();
  const t = atob((await r.text()).trim()), u = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) u[i] = t.charCodeAt(i); return u.buffer;
}

export class Modellen {
  constructor(lijst) { this.lijst = lijst; this.cache = {}; this.laad = new GLTFLoader(); }
  // Eigen frame, voorvork en zadelpen per fiets: assets/frame/<id>.txt, onderdelen: assets/onderdelen.txt
  haalDelen(pad) {
    return this.cache[pad] = this.cache[pad] || haalBinair(pad).then(b => {
      const n = new Uint32Array(b, 0, 1)[0], kop = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), d = b.slice(4 + n), delen = {};
      for (const [naam, e] of Object.entries(kop.delen)) { const P = new Uint16Array(d, e.p, e.n * 4), Q = new Int8Array(d, e.q, e.n * 4), p = new Float32Array(e.n * 3), q = new Float32Array(e.n * 3); for (let i = 0; i < e.n; i++) for (let k = 0; k < 3; k++) { p[i * 3 + k] = P[i * 4 + k] * e.s[k] + e.lo[k]; q[i * 3 + k] = Q[i * 4 + k] / 127; } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(q, 3)); g.setIndex(new T.BufferAttribute(e.w === 2 ? new Uint16Array(d, e.i, e.t * 3) : new Uint32Array(d, e.i, e.t * 3), 1)); delen[naam] = g; }
      return { kop, delen };
    }).catch(e => { delete this.cache[pad]; throw e; });
  }
  async haal(id) {
    if (this.cache[id]) return this.cache[id];
    const bestand = id === 'common' ? 'assets/common.glb.txt' : this.lijst[id].bestand, g = await this.laad.parseAsync(await haalBinair(bestand), ''), uit = {};
    g.scene.updateMatrixWorld(true);
    g.scene.traverse(m => { if (!m.isMesh) return; uit[m.name] = bak(m); });
    return this.cache[id] = uit;
  }
}
function bak(m) { // naar gewone meters in wereldcoordinaten
  const a = m.geometry.attributes.position, p = new Float32Array(a.count * 3), v = V(); for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld); p.set([v.x, v.y, v.z], i * 3); }
  const n = m.geometry.attributes.normal, q = new Float32Array(a.count * 3), M = new T.Matrix3().getNormalMatrix(m.matrixWorld); for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(n, i).applyMatrix3(M).normalize(); q.set([v.x, v.y, v.z], i * 3); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(q, 3)); g.setIndex(m.geometry.index); return g;
}

export class Bike {
  constructor(modellen, koppel) {
    this.modellen = modellen; this.groep = new T.Group(); this.koppel = koppel || (() => { });
    const M = (o, K = T.MeshStandardMaterial, basis, sleutel) => { const m = new K(o); if (basis) { m.userData.basis = basis; m.onBeforeCompile = s => basis(s); m.customProgramCacheKey = () => sleutel; } this.koppel(m); return m; }; this.vlakU = lakSchil.uniforms(); this.vorkU = lakSchil.uniforms(); this.bandU = { uNop: { value: 0 }, uBandR: { value: .015 } };
    const lakO = { color: '#2f9be0', roughness: .26, metalness: .35, clearcoat: 1, clearcoatRoughness: .06, iridescence: 0, iridescenceIOR: 1.9, iridescenceThicknessRange: [180, 520] };
    this.mat = {
      lak: M(lakO, T.MeshPhysicalMaterial, lakSchil(this.vlakU), 'lak'), lakV: M(lakO, T.MeshPhysicalMaterial, lakSchil(this.vorkU), 'lak'), blad: M({ color: '#ffffff', roughness: .3, metalness: .85, vertexColors: true }), staal: M({ color: '#b4b9bd', roughness: .28, metalness: 1 }),
      carbon: M({ color: '#1b1d20', roughness: .46, metalness: .15 }), stuur: M({ color: '#1b1d20', roughness: .46, metalness: .15 }), pen: M({ color: '#1b1d20', roughness: .46, metalness: .15 }), zadel: M({ color: '#191a1c', roughness: .78, metalness: 0 }), tape: M({ color: '#141517', roughness: .84 }, T.MeshStandardMaterial, korrel(.0032, .00022), 'k1'), rubber: M({ color: '#1b1c1e', roughness: .72 }, T.MeshStandardMaterial, korrel(.0021, .00012), 'k2'), alu: M({ color: '#c3c8cc', roughness: .3, metalness: .95 }),
      donker: M({ color: '#2b2e33', roughness: .34, metalness: .8 }), ketting: M({ color: '#8d9296', roughness: .38, metalness: .9 }), band: M({ color: '#17181a', roughness: .8, vertexColors: true }, T.MeshStandardMaterial, bandProfiel(this.bandU), 'band'), velg: M({ color: '#141517', roughness: .38, metalness: .25, clearcoat: .6, clearcoatRoughness: .3 }, T.MeshPhysicalMaterial), spaak: M({ color: '#1c1e20', roughness: .35, metalness: .8 }),
    };
    this.stof0 = Object.fromEntries(['stuur', 'tape', 'pen', 'zadel'].map(k => [k, { color: '#' + this.mat[k].color.getHexString(), metalness: this.mat[k].metalness, roughness: this.mat[k].roughness }]));
    this.wielV = new T.Group(); this.wielA = new T.Group(); this.draaiV = new T.Group(); this.draaiA = new T.Group(); this.wielV.add(this.draaiV); this.wielA.add(this.draaiA);
    this.crank = new T.Group(); this.pedalen = { R: new T.Group(), L: new T.Group() }; this.vast = new T.Group(); this.lig = new T.Group(); this.kett = new T.Group();
    this.groep.add(this.wielV, this.wielA, this.crank, this.vast, this.lig, this.kett, this.pedalen.R, this.pedalen.L);
  }
  mesh(geo, mat, ouder = this.vast) { const m = new T.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; ouder.add(m); return m; }
  leeg(g) { for (const c of [...g.children]) { g.remove(c); c.userData.eigen && c.geometry?.dispose(); if (c.isGroup) this.leeg(c); } }

  // fiets: record uit fietsen.json; zadel: hoogte van de zitplek langs de zitbuis (m)
  async zet({ fiets, maat, basisFiets, wielen, zadel, opzet, afstel }) {
    const def = this.modellen.lijst[fiets.model], vorm = fiets.vorm || def.vorm, [A, C, E, O] = await Promise.all([this.modellen.haal(fiets.model), this.modellen.haal('common').catch(() => ({})), vorm ? this.modellen.haalDelen(`assets/frame/${vorm}.txt`).catch(() => null) : null, this.modellen.haalDelen('assets/onderdelen.txt').then(o => o.delen).catch(() => ({}))]);
    const p = this.p = framePunten(fiets.maten[maat], fiets.wielstraal), b = framePunten(def.geometrie || basisFiets.maten[def.basismaat]), kl = def.kleuren || {}, schijfrem = fiets.rem !== 'velg'; this.def = def; this.fiets = fiets; this.afstel = afstel || {}; p.stuurpen += this.afstel.pen || 0;
    for (const [m, k] of [['stuur', kl.cockpit], ['tape', kl.tape], ['pen', kl.zadelpen], ['zadel', kl.zadel]]) { const S = this.stof0[m]; this.mat[m].color.set(k || S.color); const blank = k && (m === 'stuur' || m === 'pen'); this.mat[m].metalness = blank ? .92 : S.metalness; this.mat[m].roughness = blank ? .28 : S.roughness; }
    for (const [lak, kleur] of [[this.mat.lak, fiets.kleur], [this.mat.lakV, fiets.kleurVork || fiets.kleur]]) { lak.color.set(kleur); const pr = fiets.lak === 'prisma', gl = fiets.lak === 'glans'; lak.iridescence = pr ? 1 : 0; lak.metalness = pr ? .30 : gl ? .08 : .12; lak.roughness = pr ? .24 : gl ? .32 : .40; lak.clearcoat = pr || gl ? 1 : .35; lak.clearcoatRoughness = pr || gl ? .05 : .35; lak.needsUpdate = true; }
    const eigenVorm = E && fiets.vorm; lakSchil.zet(this.vlakU, eigenVorm ? E.kop.vlakken : [], fiets.lak); lakSchil.zet(this.vorkU, [], fiets.lak);
    this.leeg(this.vast); this.leeg(this.crank); this.leeg(this.lig); this.leeg(this.kett); this.leeg(this.pedalen.R); this.leeg(this.pedalen.L);
    const eigen = (geo, f, glad) => {
      if (glad) { // vloeiende vervorming in het zijvlak: normalen meedraaien met de inverse van de lokale vervorming, zodat het oppervlak glad blijft
        const g = geo.clone(), a = geo.attributes.position, m = geo.attributes.normal, P = new Float32Array(a.count * 3), Q = new Float32Array(a.count * 3), h = 1e-4;
        for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), o = f(x, y), u = f(x + h, y), v = f(x, y + h), A = (u[0] - o[0]) / h, B = (v[0] - o[0]) / h, C = (u[1] - o[1]) / h, D = (v[1] - o[1]) / h, d = A * D - B * C || 1, nx = m.getX(i), ny = m.getY(i), nz = m.getZ(i), qx = (D * nx - C * ny) / d, qy = (A * ny - B * nx) / d, l = Math.hypot(qx, qy, nz) || 1; P.set([o[0], o[1], a.getZ(i)], i * 3); Q.set([qx / l, qy / l, nz / l], i * 3); }
        g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(Q, 3)); return g;
      } const g = geo.clone(), a = g.attributes.position; g.setAttribute('position', new T.BufferAttribute(new Float32Array(a.array), 3)); const q = g.attributes.position; for (let i = 0; i < q.count; i++) { const r = f(q.getX(i), q.getY(i), q.getZ(i)); q.setXYZ(i, r[0], r[1], r[2] ?? q.getZ(i)); } g.computeVertexNormals(); return g; };
    const op = (naam, geo, f, mat, glad) => { if (!geo) return; const m = this.mesh(f ? eigen(geo, f, glad) : geo, mat); m.userData.eigen = !!f; m.name = naam; return m; };
    // frame
    const e = E ? framePunten(E.kop.geometrie, E.kop.R) : b, W = tps(ankers(e), ankers(p)), zelfde = ['top', 'onder', 'achteras', 'zitTop'].every(k => Math.hypot(p[k][0] - e[k][0], p[k][1] - e[k][1]) < 1e-4);
    // eigen vorm: normalen blijven die van het gladde model zolang de maat gelijk is; 'rust' bewaart de plek voor de kleurvlakken
    const metRust = g => { if (!g.attributes.rust) { const a = g.attributes.position, q = new Float32Array(a.count * 2); for (let i = 0; i < a.count; i++) { q[i * 2] = a.getX(i); q[i * 2 + 1] = a.getY(i); } g.setAttribute('rust', new T.BufferAttribute(q, 2)); } return g; };
    op('frame', metRust(E ? E.delen.frame : A.frame), zelfde ? null : (x, y) => W(x, y), this.mat.lak, !!E);
    // voorvork: draait om de onderkant van het balhoofd zodat de as op de juiste plek komt
    const hk = (q) => Math.atan2(q.vooras[1] - q.onder[1], q.vooras[0] - q.onder[0]), la = q => Math.hypot(q.vooras[1] - q.onder[1], q.vooras[0] - q.onder[0]), dr = hk(p) - hk(e), sc = la(p) / la(e), c = Math.cos(dr) * sc, s = Math.sin(dr) * sc;
    op('vork', metRust(E ? E.delen.vork : A.fork), (x, y) => { const u = x - e.onder[0], v = y - e.onder[1]; return [p.onder[0] + c * u - s * v, p.onder[1] + s * u + c * v]; }, this.mat.lakV, !!E);
    // cockpit: verschuift met het balhoofd, stuurpen rekt mee
    const ds = p.stuurpen - def.stuurpen / 1000, rh = p.ha - b.ha, ch = Math.cos(rh), sh = Math.sin(rh), L = def.stuurpen / 1000;
    const sp = this.afstel?.spacers || 0, br = this.afstel?.breed || 0, zb = z => { const a = Math.abs(z); return z + Math.sign(z) * br / 2 * Math.min(1, Math.max(0, (a - .03) / .09)); }; // spacers onder de stuurpen, stuurbreedte
    const kop = (x, y, z) => { let u = x - b.top[0], v = y - b.top[1]; v += sp * Math.min(1, Math.max(0, (v + .004) / .008)) * (Math.abs(z ?? 0) < .5 ? 1 : 1); const t = Math.min(1, Math.max(0, (u - .02) / (L - .045))); u += ds * t * t * (3 - 2 * t); return [p.top[0] + ch * u - sh * v, p.top[1] + sh * u + ch * v, z === undefined ? undefined : zb(z)]; };
    op('cockpit', A.cockpit, kop, this.mat.stuur); this.pads0 = op('armsteunen', A.pads, kop, this.mat.zadel); op('tape', A.tape, kop, this.mat.tape); op('grepen', A.levers, kop, this.mat.rubber); op('hendels', A.leverblades, kop, this.mat.donker);
    this.kop = kop; if (sp > .002) { const g = new T.CylinderGeometry(.0188, .0188, sp, 28), m = this.mesh(g, this.mat.pen); m.userData.eigen = true; m.name = 'spacers'; m.rotation.z = p.ha - Math.PI / 2; m.position.set(p.top[0] - Math.cos(p.ha) * sp / 2, p.top[1] + Math.sin(p.ha) * sp / 2, 0); }
    if (fiets.accessoires) this.accessoires(fiets, p);
    // zitbuis, zadelpen, zadel
    const zk = E ? E.kop.klem : def.zadelklem ? [def.zadelklem[0] / 1000, def.zadelklem[2] / 1000] : [b.zitas[0] * .75, b.zitas[1] * .75], d = zadel - .052 - (zk[0] * e.zitas[0] + zk[1] * e.zitas[1]), r = p.sa - e.sa, cr = Math.cos(r), sr = Math.sin(r), pen = (x, y) => { x += e.zitas[0] * d; y += e.zitas[1] * d; return [cr * x - sr * y, sr * x + cr * y]; }, klem = pen(...zk);
    const lz = Math.hypot(...e.zitTop) - .035, inkort = (x, y) => { const s = (x + e.zitas[0] * d) * e.zitas[0] + (y + e.zitas[1] * d) * e.zitas[1], h = Math.max(0, lz - s); return pen(x + e.zitas[0] * h, y + e.zitas[1] * h); }; // het deel in de zitbuis valt weg
    op('zadelpen', E ? E.delen.pen : A.seatpost, E ? inkort : pen, this.mat.pen);
    if (!E) op('klem', A.clamp, zelfde ? null : (x, y) => W(x, y), this.mat.carbon);
    const los = (naam, geo, mat, x, y, ouder = this.vast) => { if (!geo) return; const m = this.mesh(geo, mat, ouder); m.position.set(x, y, 0); m.name = naam; return m; };
    los('zadel', C.saddle, this.mat.zadel, klem[0], klem[1]);
    los('achterderailleur', C.rd, this.mat.donker, ...p.achteras); const fd = los('voorderailleur', C.fd, this.mat.donker, 0, 0); if (fd) fd.rotation.z = p.sa - 73.5 * RAD;
    if (schijfrem) los('remvoor', C.caliper_front, this.mat.donker, ...p.vooras); if (schijfrem) los('remachter', C.caliper_rear, this.mat.donker, ...p.achteras);
    // crank
    los('crankarmen', O.crank || C.crank, this.mat.donker, 0, 0, this.crank)?.scale.set(p.crank / .1725, p.crank / .1725, 1); los('kettingbladen', tandKleur(C.chainrings), this.mat.blad, 0, 0, this.crank);
    for (const [k, z] of [['R', 1], ['L', -1]]) if (C.pedal) { const m = this.mesh(C.pedal, this.mat.donker, this.pedalen[k]); m.scale.z = z; if (z < 0) { m.geometry = spiegel(C.pedal); m.scale.z = 1; } }
this.maakKetting(p); this.details(p, E, W, klem, schijfrem, fiets);
    const bd = (fiets.bandbreedte || 30) / 1000; this.maakWiel(this.draaiV, wielen, 'voor', C, fiets.wangkleur, bd, schijfrem); this.maakWiel(this.draaiA, wielen, 'achter', C, fiets.wangkleur, bd, schijfrem);
    this.wielV.position.set(p.vooras[0], p.vooras[1], 0); this.wielA.position.set(p.achteras[0], p.achteras[1], 0);
    this.w = wielen; this.zadelH = zadel; this.maakLig(p, opzet); this.groep.position.y = p.bbHoogte; return p;
  }

  // Schakelketting: pad om kettingblad, tandwiel en de twee wieltjes van de derailleur; afwisselend buiten- en binnenschakels
  maakKetting(p) {
    const ax = p.achteras, C = [[0, 0, .1008, -1], [ax[0] + .049, ax[1] - .172, .0262, -1], [ax[0] + .0325, ax[1] - .0785, .0262, 1], [ax[0], ax[1], .0372, -1]], Z = [.0482, .0476, .0476, .0476], n = C.length, raak = [];
    for (let i = 0; i < n; i++) { const a = C[i], b = C[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), h = Math.atan2(dy, dx) - Math.asin((b[3] * b[2] - a[3] * a[2]) / l), w = [Math.sin(h), -Math.cos(h)]; raak.push({ h, van: [a[0] + a[3] * a[2] * w[0], a[1] + a[3] * a[2] * w[1], Z[i]], naar: [b[0] + b[3] * b[2] * w[0], b[1] + b[3] * b[2] * w[1], Z[(i + 1) % n]] }); }
    const P = []; for (let i = 0; i < n; i++) { const c = C[i], in_ = raak[(i + n - 1) % n], uit = raak[i]; let d = uit.h - in_.h; while (d * c[3] < 0) d += c[3] * 2 * Math.PI; while (Math.abs(d) > 2 * Math.PI) d -= c[3] * 2 * Math.PI; const m = Math.max(2, Math.ceil(Math.abs(d) * c[2] / .003)); for (let k = 0; k < m; k++) { const h = in_.h + d * k / m; P.push([c[0] + c[3] * c[2] * Math.sin(h), c[1] - c[3] * c[2] * Math.cos(h), Z[i]]); } P.push(uit.van); P.push(uit.naar); }
    const S = [0]; for (let i = 1; i <= P.length; i++) { const a = P[i - 1], b = P[i % P.length]; S.push(S[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])); }
    const L = S.at(-1), paren = Math.round(L / .0254), st = L / paren / 2, plaat = (z, d, r) => { const s = new T.Shape(), h = .00635, k = r * .62; s.absarc(-h, 0, r, Math.PI * .32, Math.PI * 1.68, false); s.quadraticCurveTo(0, -k, h + r * Math.cos(Math.PI * 1.32), r * Math.sin(Math.PI * 1.32)); s.absarc(h, 0, r, Math.PI * 1.32, Math.PI * 2.68, false); s.quadraticCurveTo(0, k, -h + r * Math.cos(Math.PI * .32), r * Math.sin(Math.PI * .32)); const g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 7 }); g.translate(0, 0, z - d / 2); return g; }, rol = (x, r, l) => new T.CylinderGeometry(r, r, l, 10).rotateX(Math.PI / 2).translate(x, 0, 0).toNonIndexed();
    const mk = d => { const G = samen(d), m = new T.InstancedMesh(G, this.mat.ketting, paren); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.userData.eigen = true; m.name = 'ketting'; this.kett.add(m); return m; };
    this.ket = { P, S, L, st, r: .1008, buiten: mk([plaat(.00245, .0009, .0040), plaat(-.00245, .0009, .0040), rol(-.00635, .0017, .0062), rol(.00635, .0017, .0062)]), binnen: mk([plaat(.0015, .0008, .0040), plaat(-.0015, .0008, .0040), rol(-.00635, .0036, .0022), rol(.00635, .0036, .0022)]) }; this.zetKetting(0);
  }
  zetKetting(hoek) {
    const k = this.ket; if (!k) return; const { P, S, L, st } = k, M = new T.Matrix4(), Q = new T.Quaternion(), e = V(1, 1, 1), z = V(0, 0, 1), n = P.length, off = ((hoek * k.r) % (2 * st) + 2 * st) % (2 * st); let j = 0;
    const op = s => { s = ((s % L) + L) % L; if (s < S[j]) j = 0; while (S[j + 1] < s) j++; const t = (s - S[j]) / (S[j + 1] - S[j] || 1), a = P[j], b = P[(j + 1) % n]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
    let a = op(off); const N = k.buiten.count * 2; for (let i = 0; i < N; i++) { const b = op(off + (i + 1) * st); Q.setFromAxisAngle(z, Math.atan2(b[1] - a[1], b[0] - a[0])); M.compose(V((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), Q, e); (i % 2 ? k.binnen : k.buiten).setMatrixAt(i >> 1, M); a = b; }
    k.buiten.instanceMatrix.needsUpdate = k.binnen.instanceMatrix.needsUpdate = true;
  }

  // Kleine onderdelen: steekassen, bouten, zadelklem en remleidingen
  details(p, E, W, klem, schijf, f) {
    const m = this.mat, zet = (g, mat, x, y, z) => { const o = this.mesh(g, mat); o.userData.eigen = true; o.position.set(x, y, z || 0); return o; }, as = (r, l, n = 24) => new T.CylinderGeometry(r, r, l, n).rotateX(Math.PI / 2);
    if (schijf) for (const [a, z] of [[p.achteras, .0745], [p.vooras, .0595]]) for (const k of [1, -1]) { zet(as(.0072, .0022), m.donker, a[0], a[1], k * z); zet(as(.0034, .0026, 6), m.staal, a[0], a[1], k * z); }
    else for (const [a, z] of [[p.achteras, .070], [p.vooras, .057]]) { for (const k of [1, -1]) zet(as(.0095, .010), m.alu, a[0], a[1], k * z); const h = zet(new T.CapsuleGeometry(.0042, .040, 5, 12), m.alu, a[0] - .020, a[1] + .012, -z - .010); h.rotation.z = 1.0; }
    for (const k of [1, -1]) { zet(as(.0212, .0050, 40), m.donker, 0, 0, k * .0452); }
    if (E?.kop.bidon) for (const [x, y, g] of E.kop.bidon) { const q = W(x, y), c = Math.cos(g * RAD), s = Math.sin(g * RAD), o = zet(new T.CylinderGeometry(.0042, .0046, .0024, 18), m.staal, q[0] + c * .0006, q[1] + s * .0006, 0); o.rotation.z = g * RAD - Math.PI / 2; const i = zet(new T.CylinderGeometry(.0021, .0021, .0004, 6), m.rubber, q[0] + c * .0019, q[1] + s * .0019, 0); i.rotation.z = o.rotation.z; }
    if (E) { const h = -.04; for (const [dy, d] of [[-.0048, .0058], [.0052, .0048]]) { const o = zet(new T.BoxGeometry(.034, d, .054, 1, 1, 1), m.donker, klem[0], klem[1] + dy, 0); o.rotation.z = h; } for (const x of [-.011, .011]) zet(new T.CylinderGeometry(.0030, .0030, .006, 12), m.staal, klem[0] + x, klem[1] + .0088, 0); }
    if (schijf) { const buis = (P, r = .0021) => zet(new T.TubeGeometry(new T.CatmullRomCurve3(P.map(q => V(...q))), 28, r, 8), m.rubber, 0, 0, 0), v = p.vooras, a = p.achteras, l = [p.onder[0] - v[0], p.onder[1] - v[1]], n = Math.hypot(...l), u = [l[0] / n, l[1] / n];
      buis([[v[0] + u[0] * .175 - .004, v[1] + u[1] * .175, -.0485], [v[0] + u[0] * .135 - .020, v[1] + u[1] * .135, -.0520], [v[0] + u[0] * .098 - .026, v[1] + u[1] * .098, -.0470], [v[0] + u[0] * .078 - .024, v[1] + u[1] * .078, -.0420]]);
      buis([[a[0] + .150, a[1] - .020, -.0610], [a[0] + .128, a[1] + .004, -.0640], [a[0] + .108, a[1] + .020, -.0600], [a[0] + .094, a[1] + .034, -.0560]]); }
  }

  maakWiel(g, w, kant, C, wang, bd = .030, rem = true) {
    this.leeg(g); const R0 = .3110, D = w[kant] / 1000, dicht = D > .2, B = w.breedte / 2000, bt = bd / 2 + .0002;
    this.bandU.uNop.value = bd > .037 ? 1 : 0; this.bandU.uBandR.value = bt; this.mat.velg.color.set(w.kleur || '#141517'); this.mat.velg.roughness = w.ruwheid ?? .4;
    const lat = (prof, seg, mat, kleur) => { const geo = new T.LatheGeometry(prof.map(q => new T.Vector2(q[0], q[1])), seg); geo.rotateX(Math.PI / 2); if (kleur) { const c = [], a = geo.attributes.position; for (let i = 0; i < a.count; i++) { const k = kleur(Math.hypot(a.getX(i), a.getY(i)), a.getZ(i)); c.push(k.r, k.g, k.b); } geo.setAttribute('color', new T.Float32BufferAttribute(c, 3)); } const m = this.mesh(geo, mat, g); m.userData.eigen = true; return m; };
    // band
    const bp = [], cw = new T.Color(wang || '#17181a').multiplyScalar(wang && wang !== '#17181a' ? .72 : 1), cl = new T.Color('#1a1b1d'), rc = .3116 + bt; for (let i = 0; i <= 28; i++) { const a = -2.35 + 4.7 * i / 28; bp.push([rc + bt * Math.cos(a) * .98, bt * Math.sin(a)]); }
    this.mat.band.color.set('#ffffff'); lat(bp, 120, this.mat.band, (r, z) => { const h = (r - rc) / bt; return h > .42 || h < -.55 ? cl : cw; });
    // velg: van velgrand naar spaakzijde, met afgeronde punt
    const rb = R0 + .006, ri = dicht ? .024 : R0 + .004 - D, vp = []; const br = t => dicht ? B * (1 - .45 * t) + .002 : t < .32 ? B * (.93 + .07 * Math.sin(t / .32 * Math.PI / 2)) : B * Math.sqrt(Math.max(0, 1 - ((t - .32) / .68) ** 2.4)) * (1 - .10 * (t - .32)) + .0016;
    const st = 26; for (let i = 0; i <= st; i++) { const t = i / st; vp.push([rb - (rb - ri) * t, br(t)]); } for (let i = st; i >= 0; i--) { const t = i / st; vp.push([rb - (rb - ri) * t, -br(t)]); } vp.push([rb, br(0)]);
    lat(vp, 120, this.mat.velg);
    // naaf en spaken
    const fl = kant === 'voor' ? .031 : .029, hub = C[kant === 'voor' ? 'hub_front' : 'hub_rear'];
    if (hub) this.mesh(hub, this.mat.donker, g); else lat([[.004, -.05], [.012, -.05], [.012, -.036], [.022, -.034], [.022, -.028], [.012, -.024], [.012, .024], [.022, .028], [.022, .034], [.012, .036], [.012, .05], [.004, .05]], 40, this.mat.donker);
    if (!dicht) {
      const n = w.spaken || 24, len = ri + .004 - .02, m = new T.InstancedMesh(new T.BoxGeometry(len, .0021, .0010), this.mat.spaak, n), M = new T.Matrix4(); m.userData.eigen = true; m.castShadow = true; m.frustumCulled = false;
      for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI, zij = i % 2 ? 1 : -1, kr = (Math.floor(i / 2) % 2 ? 1 : -1) * .30, p0 = V(.021 * Math.cos(a + kr * 3.2), .021 * Math.sin(a + kr * 3.2), zij * fl), p1 = V((ri + .003) * Math.cos(a), (ri + .003) * Math.sin(a), zij * .0015), d = p1.clone().sub(p0), l = d.length(); d.normalize(); const z = V(0, 0, 1).addScaledVector(d, -d.z).normalize(), y = z.clone().cross(d); M.makeBasis(d.multiplyScalar(l / len), y, z); M.setPosition(p0.add(p1).multiplyScalar(.5)); m.setMatrixAt(i, M); }
      g.add(m);
      const vt = new T.Mesh(new T.CylinderGeometry(.0024, .0024, .034, 8), this.mat.donker); vt.position.set(0, ri - .012, 0); vt.userData.eigen = true; g.add(vt);
    }
    const schijf = kant === 'achter' && C.rotor_rear || C.rotor; if (schijf && rem) this.mesh(schijf, this.mat.alu, g); if (kant === 'achter' && C.cassette) this.mesh(C.cassette, this.mat.alu, g);
  }

  // Spatborden, bagagedrager, verlichting en standaard
  accessoires(f, p) {
    const m = this.mat, R = p.R, heeft = n => f.accessoires.includes(n), zet = (g, mat) => { const o = this.mesh(g, mat); o.userData.eigen = true; return o; }, staaf = (a, b, r, mat = m.donker) => { const A = V(...a), B = V(...b), d = B.clone().sub(A), o = zet(new T.CylinderGeometry(r, r, d.length(), 10), mat); o.position.copy(A).add(B).multiplyScalar(.5); o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return o; };
    const boog = (as, a0, a1, br) => { const n = 64, k = 12, P = [], I = [], r0 = R + .013; for (let i = 0; i <= n; i++) { const a = (a0 + (a1 - a0) * i / n) * RAD; for (let j = 0; j <= k; j++) { const u = j / k * 2 - 1, r = r0 + .006 * (1 - u * u) - (Math.abs(u) > .85 ? .004 : 0); P.push(as[0] + r * Math.cos(a), as[1] + r * Math.sin(a), u * br / 2); } } for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const q = i * (k + 1) + j; I.push(q, q + 1, q + k + 1, q + 1, q + k + 2, q + k + 1); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const mat = this.spatMat = this.spatMat || new T.MeshPhysicalMaterial({ color: '#17181a', roughness: .5, side: T.DoubleSide }); zet(g, mat); };
    const pt = (as, a, z, r = R + .016) => [as[0] + r * Math.cos(a * RAD), as[1] + r * Math.sin(a * RAD), z], br = Math.max(.052, (f.bandbreedte || 40) / 1000 + .012);
    if (heeft('spatborden')) { boog(p.achteras, 14, 208, br); boog(p.vooras, 62, 212, br); for (const k of [1, -1]) { for (const a of [196, 142]) staaf([p.achteras[0] - .012, p.achteras[1] + .02, k * .068], pt(p.achteras, a, k * br / 2), .0017); staaf([p.vooras[0] - .010, p.vooras[1] + .03, k * .056], pt(p.vooras, 198, k * br / 2), .0017); } }
    const y = p.achteras[1] + R + .052, x0 = p.achteras[0] - .175, x1 = p.achteras[0] + .150;
    if (heeft('drager')) { for (const k of [1, -1]) { staaf([x0, y, k * .050], [x1, y, k * .050], .0052); staaf([p.achteras[0] - .012, p.achteras[1] + .035, k * .072], [p.achteras[0] - .085, y - .004, k * .062], .0048); staaf([p.achteras[0] - .006, p.achteras[1] + .035, k * .072], [p.achteras[0] + .045, y - .004, k * .062], .0048); staaf([x0 + .02, y - .085, k * .066], [x1 - .06, y - .085, k * .066], .0040); staaf([x1, y, k * .050], [p.zitTop[0] * .92 - .012, p.zitTop[1] * .90, k * .018], .0040); } for (const x of [x0, x0 + .11, x0 + .215, x1]) staaf([x, y, -.050], [x, y, .050], .0044); }
    if (heeft('verlichting')) { const rood = this.roodLicht = this.roodLicht || new T.MeshStandardMaterial({ color: '#5a0d0a', emissive: '#ff2a18', emissiveIntensity: 2.2, roughness: .3 }), wit = this.witLicht = this.witLicht || new T.MeshStandardMaterial({ color: '#dfe8ee', emissive: '#fff4de', emissiveIntensity: 2.4, roughness: .15 }); const a = zet(new T.BoxGeometry(.014, .026, .062), rood); a.position.set(x0 - .008, y - .012, 0); const lx = p.onder[0] + .066, ly = p.onder[1] + .040, b = zet(new T.CapsuleGeometry(.017, .026, 6, 18).rotateZ(Math.PI / 2), m.donker); b.position.set(lx, ly, 0); const c = zet(new T.CylinderGeometry(.0155, .0155, .004, 24).rotateZ(Math.PI / 2), wit); c.position.set(lx + .029, ly, 0); staaf([p.onder[0] + .014, p.onder[1] + .004, 0], [lx, ly - .010, 0], .005); }
    if (heeft('standaard')) { const z = -.078; staaf([p.achteras[0] + .055, p.achteras[1] - .022, z], [p.achteras[0] - .215, p.achteras[1] - .010, z - .012], .0075); const v = zet(new T.BoxGeometry(.050, .026, .018), m.donker); v.position.set(p.achteras[0] + .052, p.achteras[1] - .018, z + .006); }
  }
  maakLig(p, aan) { // opzetstuur met armsteunen
    this.lig.visible = !!aan && !this.def.ligstuur; this.pads = {}; if (this.def.ligstuur) return; const s = this.grepen(true), m = this.mat, buis = (a, b, r, mat) => { const d = b.clone().sub(a), g = new T.CylinderGeometry(r, r, d.length(), 16); const o = this.mesh(g, mat, this.lig); o.userData.eigen = true; o.position.copy(a).add(b).multiplyScalar(.5); o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return o; };
    for (const k of [1, -1]) {
      const b = V(s.klem.x - .01, s.klem.y + .035, k * .052), e = V(s.lig.x - .035, s.lig.y - .055, k * .046), t = V(s.lig.x + .035, s.lig.y + .045, k * .045);
      buis(b, e, .0111, m.carbon); buis(e, t, .0111, m.carbon); buis(e.clone().lerp(t, .25), t, .0145, m.tape); const bol = this.mesh(new T.SphereGeometry(.0112, 16, 12), m.carbon, this.lig); bol.position.copy(e); bol.userData.eigen = true;
      buis(V(s.klem.x, s.klem.y, k * .052), V(b.x + .012, b.y + .004, b.z), .013, m.donker);
      const pad = this.mesh(new T.CapsuleGeometry(.036, .035, 6, 20), m.tape, this.lig); pad.userData.eigen = true; pad.scale.set(1, .22, 1); pad.rotation.set(0, 0, 0); pad.position.set(s.klem.x - .055, s.klem.y + .060, k * .085); pad.geometry.rotateX(Math.PI / 2); this.pads[k] = { pad, poot: buis(V(0, -.5, 0), V(0, .5, 0), .008, m.donker), voet: V(s.klem.x - .02, s.klem.y + .030, k * .055) };
    }
  }

  steun(k, p) { // armsteun onder de onderarm zetten
    if (this.def.ligstuur) return;
    const q = this.pads?.[k]; if (!q) return; q.pad.position.copy(p); const a = q.voet, b = p, d = b.clone().sub(a); q.poot.position.copy(a).add(b).multiplyScalar(.5); q.poot.scale.set(1, d.length(), 1); q.poot.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
  }

  // Grijppunten op het stuur, in fietscoordinaten (rechterkant)
  grepen() {
    const G = this.def.grepen, k = q => { const r = this.kop(q[0] / 1000, q[2] / 1000, -q[1] / 1000); return V(r[0], r[1], r[2] ?? -q[1] / 1000); };
    const o = { hood: k(G.hood_right), tip: k(G.hood_tip_right), drop: k(G.drop_right), top: k(G.top_right), klem: k(G.stem_center) };
    for (const n of ['hood', 'tip', 'drop', 'top']) o[n].z = Math.abs(o[n].z); o.klem.z = 0; o.lig = G.ext_right ? k(G.ext_right) : V(o.klem.x + .255, o.klem.y + .085, .046); o.lig.z = Math.abs(o.lig.z); if (G.pad_right) { o.pad = k(G.pad_right); o.pad.z = Math.abs(o.pad.z); } return o;
  }

  beweeg(crank, wiel) {
    const p = this.p; this.crank.rotation.z = Math.PI / 2 - crank; this.zetKetting(crank); this.draaiV.rotation.z = this.draaiA.rotation.z = -wiel;
    for (const [k, d, z] of [['R', 0, 1], ['L', Math.PI, -1]]) this.pedalen[k].position.set(p.crank * Math.sin(crank + d), p.crank * Math.cos(crank + d), z * .108);
  }
  pedaalHoek(h) { for (const k of ['R', 'L']) this.pedalen[k].rotation.z = -h[k]; }

  capsules() { // grove vorm voor de stromingssimulatie
    const p = this.p, f = this.def.frontaal, o = [], v = (a, z = 0) => V(a[0], a[1], z), c = (a, ra, b, rb, dicht = 1) => o.push({ a, ra, b, rb, kz: 1, dicht, tag: 'fiets' });
    c(v([p.onder[0] - .01, p.onder[1] + .01]), f.onderbuis, v([0, .01]), f.onderbuis * 1.15); c(v([p.zitTop[0], p.zitTop[1]]), f.zitbuis, v([0, .02]), f.zitbuis * 1.2); c(v([p.top[0] - .01, p.top[1] - .02]), .018, v(p.zitTop), .013); c(v(p.top), f.balhoofd, v(p.onder), f.balhoofd * 1.1);
    c(v([p.zitTop[0], p.zitTop[1]]), .012, v([p.zitas[0] * this.zadelH, p.zitas[1] * this.zadelH - .03]), .013);
    for (const k of [1, -1]) { c(v(p.onder, k * .028), f.vork, v(p.vooras, k * .052), f.vork * .8); c(v([p.zitTop[0] * .8, p.zitTop[1] * .8], k * .015), .007, v(p.achteras, k * .062), .008); }
    const g = this.grepen(); c(V(g.klem.x, g.klem.y, -g.hood.z), .012, V(g.klem.x, g.klem.y, g.hood.z), .012); for (const k of [1, -1]) c(V(g.klem.x + .02, g.klem.y, g.hood.z * k), .014, V(g.tip.x, g.tip.y, g.tip.z * k), .018);
    c(V(0, .03, .044), .03, V(0, -.03, .044), .03); return o;
  }
  wielObstakels() { const p = this.p, w = this.w, por = d => d > 200 ? 1 : .05; return [[p.achteras, w.achter], [p.vooras, w.voor]].map(([a, d]) => ({ x: a[0], y: this.p.R, diepte: Math.min(d / 1000, .3), breedte: Math.max(w.breedte, 30) / 1000, poreus: por(d) })); }
}
function spiegel(geo) { const g = geo.clone(), p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { p.setZ(i, -p.getZ(i)); n.setZ(i, -n.getZ(i)); } const ix = g.index.clone(); for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i + 1); ix.setX(i + 1, ix.getX(i + 2)); ix.setX(i + 2, a); } g.setIndex(ix); return g; }

function samen(L) { // losse geometrieen zonder index tot een geheel
  const G = L.map(g => g.index ? g.toNonIndexed() : g), n = G.reduce((a, g) => a + g.attributes.position.count, 0), p = new Float32Array(n * 3), q = new Float32Array(n * 3); let o = 0;
  for (const g of G) { p.set(g.attributes.position.array, o); q.set(g.attributes.normal.array, o); o += g.attributes.position.array.length; } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(q, 3)); return g;
}
function tandKleur(g) { if (!g || g.attributes.color) return g; const a = g.attributes.position, c = new Float32Array(a.count * 3), t = new T.Color('#8f959a'), d = new T.Color('#24262a'); for (let i = 0; i < a.count; i++) { const r = Math.hypot(a.getX(i), a.getY(i)), k = r > .0965 || (a.getZ(i) < .044 && r > .066) ? t : d; c.set([k.r, k.g, k.b], i * 3); } g.setAttribute('color', new T.BufferAttribute(c, 3)); return g; }
