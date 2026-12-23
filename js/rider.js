// Parametrische renner: anatomisch lichaamsmodel (botlengte, spier en vet los van elkaar) + inverse kinematica op de fiets, of staand.
// De huid is het open MakeHuman-net (CC0); de maten komen uit een model op ANSUR II (zie build/lijf in LEESMIJ).
import * as T from 'three';
import { RAD } from './fit.js';
import { huidMateriaal, stofMateriaal, NC } from './huid.js';
import { helmMateriaal, haarMateriaal, maakHaar, pasHelm, pasBril, oogMateriaal } from './uitrusting.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const Xas = V(1, 0, 0), Yas = V(0, 1, 0), Zas = V(0, 0, 1);
const q = () => new T.Quaternion();
const asHoek = (a, h) => q().setFromAxisAngle(a, h);
const loodrecht = (v, d) => v.clone().addScaledVector(d, -v.dot(d)).normalize();
const st = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t, klem = (x, a, b) => Math.min(b, Math.max(a, x));

function draai(d0, p0, d1, p1) { // rotatie die (richting, hulprichting) op (richting, hulprichting) legt
  const a0 = d0.clone().normalize(), b0 = loodrecht(p0, a0), c0 = a0.clone().cross(b0);
  const a1 = d1.clone().normalize(), b1 = loodrecht(p1, a1), c1 = a1.clone().cross(b1);
  const M0 = new T.Matrix4().makeBasis(a0, b0, c0), M1 = new T.Matrix4().makeBasis(a1, b1, c1);
  return q().setFromRotationMatrix(M1.multiply(M0.transpose()));
}
function plek(xs, x) { let i = 0; while (i < xs.length - 2 && x > xs[i + 1]) i++; return [i, (x - xs[i]) / (xs[i + 1] - xs[i])]; }

// ---------- lichaamssamenstelling ----------
export class Lijfdata {
  constructor(meta, buf, sm, sb) { // sm, sb: spierreliëf, vetpatroon en spiergroep per punt
    const m = this.meta = meta, a = (C, [o, n]) => new C(buf, o, n); this.a = a;
    this.nu = m.nu; this.ns = m.ns; this.van = a(Uint16Array, m.van); const ix = a(Uint16Array, m.index), nt = ix.length;
    this.triU = new Uint16Array(nt); for (let i = 0; i < nt; i++) this.triU[i] = this.van[ix[i]];
    this.bi = a(Uint8Array, m.bi); this.bw = a(Uint8Array, m.bw); const reg = a(Int16Array, m.reg), ref = a(Int16Array, m.ref);
    const f32 = (n, v) => { const x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = v[i]; return x; };
    this.reg = f32(this.ns * 2, reg).map(v => v / 4000); this.ref = f32(this.ns * 3, ref).map(v => v / 30000);
    this.attr = { skinIndex: new T.BufferAttribute(this.bi, 4), skinWeight: new T.BufferAttribute(this.bw, 4, true), uv: new T.BufferAttribute(a(Uint16Array, m.uv), 2, true), aReg: new T.BufferAttribute(this.reg, 2), aRef: new T.BufferAttribute(this.ref, 3) };
    this.index = new T.BufferAttribute(ix, 1);
    { const n = this.nu; this.sp = { ...sm, grofMm: sm.grof, grof: new Int8Array(sb, 0, n), v: [new Uint8Array(sb, n, n), new Uint8Array(sb, 2 * n, n)], groep: new Uint8Array(sb, 3 * n, n), masker: new Uint8Array(sb, 4 * n, n) }; const g = new Float32Array(this.ns); for (let i = 0; i < this.ns; i++) g[i] = this.sp.groep[this.van[i]]; this.attr.aGroep = new T.BufferAttribute(g, 1); }
    // stof: alleen driehoeken die onder kleding kunnen vallen
    const R = this.reg, F = this.ref, kan = i => R[i * 2] < 1.98 && R[i * 2 + 1] < 2.05 && F[i * 3 + 1] < .90, s = []; this.kandidaat = new Uint8Array(this.nu);
    for (let i = 0; i < nt; i += 3) if (kan(ix[i]) || kan(ix[i + 1]) || kan(ix[i + 2])) { s.push(ix[i], ix[i + 1], ix[i + 2]); for (let j = 0; j < 3; j++) this.kandidaat[this.triU[i + j]] = 1; }
    this.stofIndex = new T.BufferAttribute(new Uint16Array(s), 1);
    // buren van elk punt, om de stof strak over holtes te spannen
    const b = Array.from({ length: this.nu }, () => new Set()), t = this.triU; for (let i = 0; i < nt; i += 3) for (let j = 0; j < 3; j++) { const p = t[i + j], r = t[i + (j + 1) % 3]; b[p].add(r); b[r].add(p); }
    this.bs = new Uint32Array(this.nu + 1); const l = []; for (let i = 0; i < this.nu; i++) { if (this.kandidaat[i]) l.push(...b[i]); this.bs[i + 1] = l.length; } this.bl = new Uint16Array(l);
    this.sexe = {}; for (const g in m.sexe) { const S = m.sexe[g], n = S.delen.reduce((x, d) => x + d.n, 0) * 3; this.sexe[g] = { ...S, gem: a(Int16Array, S.gem), haarGem: a(Int16Array, S.haarGem), comp: S.comp.map(c => ({ b: a(Int8Array, c.b), h: a(Int8Array, c.h), f: c.f, fh: c.fh })), relief: { b: a(Int8Array, S.relief.b), f: S.relief.f }, delen: S.delen.map(d => ({ ...d, uv: a(Uint16Array, d.uv), index: a(Uint16Array, d.index) })), nh: n }; }
  }
  sx(g) { return this.meta.sexe[g === 'v' ? 'female' : 'male']; }
  // Gemiddeld vetpercentage bij dit postuur (ANSUR II, met de omtrekformule van de Amerikaanse marine)
  vetGemiddeld(g, lengte, gewicht) { const [a, b] = this.sx(g).vetBMI, bmi = gewicht / (lengte / 100) ** 2, r = this.vetGrens(g, lengte, gewicht); return klem(Math.round(a * Math.log(bmi) + b), r[0], r[1]); }
  // Wat lichamelijk kan: essentieel vet als ondergrens, en een vetvrije massa tussen heel tenger en zeer gespierd
  vetGrens(g, lengte, gewicht) { const v = g === 'v', bmi = gewicht / (lengte / 100) ** 2, mx = v ? 22 : 28.5, mn = v ? 11.8 : 14.5; return [Math.max(v ? 11 : 4, Math.ceil((1 - mx / bmi) * 100)), Math.min(v ? 58 : 52, Math.max(v ? 14 : 7, Math.floor((1 - mn / bmi) * 100)))]; }
  samenstelling(g, lengte, gewicht, vet) {
    const L = lengte / 100, vm = gewicht * vet / 100, vv = gewicht - vm, ffmi = vv / L / L, fmi = vm / L / L, bmi = ffmi + fmi, [c0, c1] = this.sx(g).vetBMI, g0 = c0 * Math.log(bmi) + c1, e = klem(g0 + (this.meta.demping ?? .55) * (vet - g0), 3, 60) / 100, x = [1, L - 1.7, bmi * (1 - e), bmi * e], M = this.sx(g).maten, o = {}; for (const k in M) o[k] = 100 * L * Math.sqrt(Math.max(1e-6, M[k].reduce((s, c, i) => s + c * x[i], 0)));
    return { bmi, vm, vv, ffmi, fmi, nek: o.neckcircumference, borst: o.chestcircumference, taille: o.waistcircumference, heup: o.buttockcircumference, dij: o.thighcircumference, kuit: o.calfcircumference, arm: o.bicepscircumferenceflexed };
  }
}
export const vetKlasse = (g, v) => { const t = g === 'v' ? [[14, 'essentieel vet'], [21, 'topsporter'], [25, 'getraind'], [32, 'gemiddeld'], [99, 'hoog']] : [[6, 'essentieel vet'], [14, 'topsporter'], [18, 'getraind'], [25, 'gemiddeld'], [99, 'hoog']]; return t.find(x => v < x[0])[1]; };

export class Rider {
  constructor(data, tex, van = null) { // van: andere renner waarvan de materialen worden gedeeld
    const D = this.data = data, m = this.meta = data.meta; this.tex = tex; this.nb = m.bones.length; this.b = Object.fromEntries(m.bones.map((n, i) => [n, i]));
    this.bi = D.bi; this.pu = new Float32Array(D.nu * 3); this.nuN = new Float32Array(D.nu * 3); this.qu = new Float32Array(D.nu * 3); this.pos = new Float32Array(D.ns * 3); this.sharePos = new Float32Array(D.ns * 3);
    this.vetAttr = new T.BufferAttribute(new Float32Array(D.ns * 2), 2);
    const mk = (pos, index) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(D.ns * 3), 3)); for (const k in D.attr) g.setAttribute(k, D.attr[k]); g.setAttribute('aVet', this.vetAttr); g.setIndex(index); return g; };
    this.geo = mk(this.pos, D.index); this.geoStof = mk(this.sharePos, D.stofIndex);
    this.bones = m.bones.map(() => { const b = new T.Bone(); b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; return b; }); this.inv = m.bones.map(() => new T.Matrix4()); this.skel = new T.Skeleton(this.bones, this.inv);
    this.deelt = van; this.kleur = van?.kleur || { trui: { value: new T.Color('#f0ede4') }, accent: { value: new T.Color('#2f9be0') }, broek: { value: new T.Color('#17191c') }, huid: { value: new T.Color('#ffffff') }, iris: { value: new T.Color('#64757a') }, mouw: { value: .5 }, stof: { value: 0 }, vrouw: { value: 0 }, kraag: { value: .860 }, spier: { value: 1 }, ader: { value: 0 }, weergave: { value: 0 }, blos: { value: .0 }, plooi: { value: 1 }, kies: { value: 0 }, tt: { value: 0 }, haarLang: { value: .016 }, haarRand: { value: 0 }, kegel: { value: Array.from({ length: NC * 2 }, () => new T.Vector4()) }, kegels: { value: 0 } };
    this.mesh = new T.SkinnedMesh(this.geo, van ? van.mesh.material : huidMateriaal(this.kleur, tex)); this.stof = new T.SkinnedMesh(this.geoStof, van ? van.stof.material : stofMateriaal(this.kleur, tex));
    this.groep = new T.Group(); for (const x of [this.mesh, this.stof]) { x.bindMode = 'detached'; x.frustumCulled = false; x.castShadow = x === this.mesh; x.receiveShadow = true; x.bind(this.skel, new T.Matrix4()); this.groep.add(x); }
    this.Q = this.bones.map(() => q()); this.P = this.bones.map(() => V()); this.schoenen = {}; this.staand = false; this.maakUitrusting();
  }

  setStof(naam) { this.kleur.stof.value = this.kleur.weergave.value > .5 ? 2 : naam === 'sport' ? 1 : 0; }

  // ---------- lichaam ----------
  setLichaam({ geslacht, lengte, gewicht, vet }) {
    const D = this.data, m = this.meta, g = geslacht === 'v' ? 'female' : 'male', S = D.sexe[g], L = lengte / 100; if (vet === undefined) vet = D.vetGemiddeld(geslacht, lengte, gewicht);
    const fmi = gewicht * vet / 100 / L / L, ffmi = gewicht / L / L - fmi, F = m.FFMI[g], M = m.FMI[g], K = m.K;
    const [a, ta] = plek(m.L, klem(L, 1.4, 2.12)), [b, tb] = plek(F, klem(ffmi, F[0] - 1, F[F.length - 1] + 1)), [c, tc] = plek(M, klem(fmi, M[0] * .6, M[M.length - 1] + 3)), co = new Float64Array(K);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) for (let k = 0; k < 2; k++) { const w = (i ? ta : 1 - ta) * (j ? tb : 1 - tb) * (k ? tc : 1 - tc), v = S.coef[a + i][b + j][c + k]; for (let n = 0; n < K; n++) co[n] += w * v[n]; }
    const man = g === 'male', p = this.pu, Q = m.q, G = S.gem, n3 = p.length; for (let i = 0; i < n3; i++) p[i] = G[i] * Q;
    for (let k = 0; k < K; k++) { const f = co[k] * S.comp[k].f, B = S.comp[k].b; for (let i = 0; i < n3; i++) p[i] += f * B[i]; } for (let i = 0; i < n3; i++) p[i] *= L;
    const j = S.jGem.map((v, i) => { for (let k = 0; k < K; k++) v += co[k] * S.jComp[k][i]; return v * L; }), J = i => V(j[i * 3], j[i * 3 + 1], j[i * 3 + 2]); this.rest = m.bones.map((_, i) => J(i * 2)); this.eind = m.bones.map((_, i) => J(i * 2 + 1)); const ex = m.bones.length * 2;
    this.schaal = L / 1.75; this.lengte = L; this.gewicht = gewicht; this.geslacht = geslacht; this.vet = vet; if (!this.deelt) { this.kleur.vrouw.value = man ? 0 : 1; const t = this.tex[g]; if (this.mesh.material.map !== t) { this.mesh.material.map = t; } }
    this.normalen(p, this.nuN); this.spierEnVet(p, man, ffmi, F, L); if (!man) this.effen(p); this.normalen(p, this.nuN); this.spreid(p, this.nuN, this.geo); this.span();
    this.rest.forEach((r, i) => this.inv[i].makeTranslation(-r.x, -r.y, -r.z)); this.meet();
    this.maakHoofd(S, g, co, L, [J(ex), J(ex + 1)]); this.pasUitrusting();
  }
  // Spierreliëf en onderhuids vet. De vetlaag per plek volgt een vast patroon per geslacht (huidplooi- en echometingen); de totale dikte volgt uit de massabalans:
  // onderhuids vet = 80 % (man) of 86 % (vrouw) van het vet boven het essentiële deel, verdeeld over het huidoppervlak.
  spierEnVet(p, man, ffmi, F, L) {
    const sp = this.data.sp, n = this.nuN, N = this.data.nu, t = this.data.triU; let A = 0; for (let i = 0; i < t.length; i += 3) { const a = t[i] * 3, b = t[i + 1] * 3, c = t[i + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2]; A += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2; }
    const vm = this.gewicht * this.vet / 100, sat = Math.max(.35, (man ? .80 : .86) * (vm - (man ? .015 : .05) * this.gewicht)), pat = sp.v[man ? 0 : 1], f = sat / (.92 * A) / sp.gem[man ? 0 : 1], w = this.kleur.weergave.value, kr = klem((ffmi - F[0]) / (F[4] - F[0]), 0, 1.3), ks = (man ? .72 : .58) + (man ? .42 : .34) * kr; // mm per mm patroon
    this.huidOpp = A; this.sat = sat; this.vetSchaal = f; if (!this.deelt) { this.kleur.spier.value = ks; this.kleur.ader.value = man ? klem((17 - this.vet) / 9, 0, 1.15) : klem((23 - this.vet) / 10, 0, 1) * .7; }
    const d = this.vetDikte = this.vetDikte || new Float32Array(N), h = this.hoogte = this.hoogte || new Float32Array(N), eenh = sp.vet / 255, gs = sp.grofMm / 127 * L / 1.72;
    for (let i = 0; i < N; i++) { const v = d[i] = Math.max(.8, pat[i] * eenh * f), o = i * 3, a = w === 1 ? 1.05 : ks * 1.06 * Math.exp(-((v / 11.5) ** 1.7)), g = h[i] = sp.grof[i] * gs * a, s = (g - (w === 1 ? Math.min(v, 14) * .8 * sp.masker[i] / 255 : 0)) * .001; p[o] += n[o] * s; p[o + 1] += n[o + 1] * s; p[o + 2] += n[o + 2] * s; }
    const q = this.vetAttr.array, van = this.data.van; for (let i = 0; i < van.length; i++) { q[i * 2] = d[van[i]]; q[i * 2 + 1] = h[van[i]]; } this.vetAttr.needsUpdate = true;
  }
  // Borsten van de vrouw glad afronden: een vloeiend vlak door de omtrek rond het voorste punt links en rechts
  effen(p) {
    const D = this.data, N = D.nu, rf = this.refU || (this.refU = (() => { const r = new Float32Array(N * 3), v = D.van; for (let i = 0; i < v.length; i++) for (let j = 0; j < 3; j++) r[v[i] * 3 + j] = D.ref[i * 3 + j]; return r; })()), bs = D.bs, bl = D.bl;
    for (const k of [1, -1]) { let c = -1, mx = -9; for (let i = 0; i < N; i++) { const y = rf[i * 3 + 1], z = rf[i * 3 + 2] * k; if (D.kandidaat[i] && y > .69 && y < .78 && z > .022 && z < .085 && p[i * 3] > mx) { mx = p[i * 3]; c = i; } } if (c < 0) continue;
      const f = this.schaal, y0 = p[c * 3 + 1] + .004 * f, z0 = p[c * 3 + 2], R = .056 * f, bin = [], x0 = new Map(); // vlies door de rand, met daarop een ronde koepel
      for (let i = 0; i < N; i++) { if (!D.kandidaat[i] || p[i * 3] < p[c * 3] - .07 * f) continue; const d = Math.hypot(p[i * 3 + 1] - y0, p[i * 3 + 2] - z0) / R; if (d < 1) { bin.push([i, d]); x0.set(i, p[i * 3]); } }
      for (let r = 0; r < 400; r++) for (const [i] of bin) { let t = 0; for (let j = bs[i]; j < bs[i + 1]; j++) t += p[bl[j] * 3]; p[i * 3] = t / (bs[i + 1] - bs[i]); }
      const top = Math.max(0, x0.get(c) - p[c * 3] - .004 * f) * .80; for (const [i, d] of bin) { const n = p[i * 3] + top * (1 - d * d) ** 1.6; p[i * 3] = n + (x0.get(i) - n) * st(.72, 1, d); } }
  }
  plekDikte() { const o = {}; for (const k in this.data.sp.plekken) o[k] = this.vetDikte[this.data.sp.plekken[k]]; return o; }
  normalen(p, n) { n.fill(0); const t = this.data.triU; for (let i = 0; i < t.length; i += 3) { const a = t[i] * 3, b = t[i + 1] * 3, c = t[i + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; n[a] += x; n[a + 1] += y; n[a + 2] += z; n[b] += x; n[b + 1] += y; n[b + 2] += z; n[c] += x; n[c + 1] += y; n[c + 2] += z; } for (let i = 0; i < n.length; i += 3) { const l = 1 / (Math.hypot(n[i], n[i + 1], n[i + 2]) || 1); n[i] *= l; n[i + 1] *= l; n[i + 2] *= l; } }
  spreid(p, n, geo) { const P = geo.attributes.position, N = geo.attributes.normal, A = P.array, B = N.array, v = this.data.van; for (let i = 0; i < v.length; i++) { const u = v[i] * 3, o = i * 3; A[o] = p[u]; A[o + 1] = p[u + 1]; A[o + 2] = p[u + 2]; B[o] = n[u]; B[o + 1] = n[u + 1]; B[o + 2] = n[u + 2]; } P.needsUpdate = N.needsUpdate = true; }
  span() { // stof: net boven de huid, en strak over holtes heen
    const D = this.data, p = this.pu, n = this.nuN, k = D.kandidaat, bs = D.bs, bl = D.bl, N = D.nu; let a = Float32Array.from(p), b = Float32Array.from(p);
    for (let r = 0; r < 22; r++) { for (let i = 0; i < N; i++) { if (!k[i]) continue; const s = bs[i], e = bs[i + 1], w = .7 / (e - s); let x = 0, y = 0, z = 0; for (let j = s; j < e; j++) { const o = bl[j] * 3; x += a[o]; y += a[o + 1]; z += a[o + 2]; } const o = i * 3; b[o] = a[o] * .3 + x * w; b[o + 1] = a[o + 1] * .3 + y * w; b[o + 2] = a[o + 2] * .3 + z * w; } [a, b] = [b, a]; }
    const d = new Float32Array(N), d2 = new Float32Array(N); for (let i = 0; i < N; i++) if (k[i]) { const o = i * 3; d[i] = Math.min(.03, Math.max(0, (a[o] - p[o]) * n[o] + (a[o + 1] - p[o + 1]) * n[o + 1] + (a[o + 2] - p[o + 2]) * n[o + 2])); }
    for (let i = 0; i < N; i++) if (k[i]) { let s = d[i], c = 1; for (let j = bs[i]; j < bs[i + 1]; j++) { s += d[bl[j]]; c++; } d2[i] = Math.max(d[i], s / c); }
    const q2 = this.qu; for (let i = 0; i < N; i++) { const o = i * 3, h = k[i] ? d2[i] + .0026 : 0; q2[o] = p[o] + n[o] * h; q2[o + 1] = p[o + 1] + n[o + 1] * h; q2[o + 2] = p[o + 2] + n[o + 2] * h; }
    const nn = new Float32Array(N * 3); this.normalen(q2, nn); this.spreid(q2, nn, this.geoStof);
  }

  // Haar, wenkbrauwen, wimpers en ogen: vast aan het hoofd
  maakHoofd(S, g, co, L, ogen) {
    const h = this.rest[this.b.head], n = S.nh, p = new Float32Array(n), G = S.haarGem, Q = this.meta.q, K = this.meta.K; for (let i = 0; i < n; i++) p[i] = G[i] * Q; for (let k = 0; k < K; k++) { const f = co[k] * S.comp[k].fh, B = S.comp[k].h; for (let i = 0; i < n; i++) p[i] += f * B[i]; }
    for (let i = 0; i < n; i += 3) { p[i] = p[i] * L - h.x; p[i + 1] = p[i + 1] * L - h.y; p[i + 2] = p[i + 2] * L - h.z; }
    let o = 0; S.delen.forEach((d, i) => { const m = this.pluk[i], geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(p.slice(o, o + d.n * 3), 3)); geo.setAttribute('uv', new T.BufferAttribute(d.uv, 2, true)); geo.setIndex(new T.BufferAttribute(d.index, 1)); geo.computeVertexNormals(); m.geometry.dispose(); m.geometry = geo; o += d.n * 3; }); if (!this.deelt) this.pluk[0].material.map = this.tex['haar_' + g];
    ogen.forEach((c, i) => { this.oog[i].position.copy(c).sub(h); this.oog[i].scale.setScalar(S.oogR * L * .97); });
  }

  meet() { // maten uit het net: voeten, hoofd en dikte van elk lichaamsdeel (voor de stromingssimulatie)
    const p = this.pos, R = this.rest, b = this.b, n0 = this.data.ns, rg = this.data.reg; this.voet = {};
    for (const [z, k] of [['L', -1], ['R', 1]]) {
      const an = R[b['foot.' + z]]; let mn = 9, mx = -9, so = 9, pts = [];
      for (let i = 0; i < n0; i += 2) if (rg[i * 2 + 1] > 1.6 && p[i * 3 + 2] * k > 0 && p[i * 3 + 1] < an.y - .01) pts.push(V(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]).sub(an));
      let sx = 0, sz = 0; for (const v of pts) if (v.x > .05) { sx += v.x; sz += v.z; } // richting van de voet: hoofdas in het grondvlak
      const d = V(sx, 0, sz).normalize(), zij = V(0, 1, 0).cross(d).negate(); let zm = 0;
      for (const v of pts) { const t = v.dot(d); mn = Math.min(mn, t); mx = Math.max(mx, t); so = Math.min(so, v.y); zm += v.dot(zij); }
      this.voet[z] = { d, zij, hiel: mn, teen: mx, zool: so, midden: zm / pts.length, pts, bal: mn + .71 * (mx - mn) };
    }
    const hd = R[b.head]; let mi = V(9, 9, 9), ma = V(-9, -9, -9); for (let i = 0; i < n0; i++) if (p[i * 3 + 1] > hd.y + .02 && Math.abs(p[i * 3 + 2]) < .14 * this.schaal) { mi.x = Math.min(mi.x, p[i * 3]); ma.x = Math.max(ma.x, p[i * 3]); mi.y = Math.min(mi.y, p[i * 3 + 1]); ma.y = Math.max(ma.y, p[i * 3 + 1]); mi.z = Math.min(mi.z, p[i * 3 + 2]); ma.z = Math.max(ma.z, p[i * 3 + 2]); }
    this.hoofd = { min: mi.sub(hd), max: ma.sub(hd) };
    const dik = (namen, a, c) => { const ids = new Set(namen.map(n => b[n])), A = R[a], D = R[c].clone().sub(A), LL = D.lengthSq(); let s = 0, n = 0; const w = V(); for (let i = 0; i < n0; i++) if (ids.has(this.bi[i * 4])) { w.set(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]).sub(A); const t = klem(w.dot(D) / LL, 0, 1); s += w.addScaledVector(D, -t).length(); n++; } return s / n; }; // gemiddelde afstand tot de as
    this.dik = {
      dij: dik(['upperleg01.R', 'upperleg02.R'], b['upperleg01.R'], b['lowerleg01.R']), kuit: dik(['lowerleg01.R', 'lowerleg02.R'], b['lowerleg01.R'], b['foot.R']),
      boven: dik(['upperarm01.R', 'upperarm02.R'], b['upperarm01.R'], b['lowerarm01.R']), onder: dik(['lowerarm01.R', 'lowerarm02.R'], b['lowerarm01.R'], b['wrist.R']),
      romp: dik(['spine01', 'spine02', 'spine03', 'spine04'], b.spine05, b.neck01), bekken: dik(['root', 'spine05', 'pelvis.R', 'pelvis.L'], b.root, b.spine04),
    };
    this.breed = { heup: 0, borst: 0 }; const L = this.lengte, rf = this.data.ref; for (let i = 0; i < n0; i++) if (rg[i * 2] < -.15) { const y = rf[i * 3 + 1], z = p[i * 3 + 2]; if (y > .50 && y < .62) this.breed.heup = Math.max(this.breed.heup, z); if (y > .62 && y < .74) this.breed.borst = Math.max(this.breed.borst, z); }
    const l = (a, c) => R[b[a]].distanceTo(R[b[c]]); this.maat = { dij: l('upperleg01.R', 'lowerleg01.R'), scheen: l('lowerleg01.R', 'foot.R'), boven: l('upperarm01.R', 'lowerarm01.R'), onder: l('lowerarm01.R', 'wrist.R') };
  }

  // Ontspannen staan, zonder fiets
  sta() {
    const b = this.b, R = this.rest, I = q(), D = this.dik; this.staand = true; this.Q[0].copy(I); this.P[0].copy(R[0]); this.P[0].z = 0;
    for (const n of ['spine05', 'spine04', 'spine03', 'spine02', 'spine01', 'neck01', 'neck02', 'neck03', 'head']) this.zet(b[n], I);
    for (const [s, k] of [['L', -1], ['R', 1]]) {
      const n = x => b[x + '.' + s], h = R[n('upperleg01')], a = R[n('foot')], fi = Math.atan2(k * (a.z - h.z), h.y - a.y), ft = Math.asin(klem((D.dij * 1.05 - Math.abs(h.z)) / (.30 * this.maat.dij), .035, .20)), qb = asHoek(Xas, k * (fi - ft));
      this.zet(n('pelvis'), I); this.zet(n('upperleg01'), I.clone().slerp(qb, .7)); this.zet(n('upperleg02'), qb); this.P[n('upperleg02')].copy(R[n('upperleg02')]).sub(h).applyQuaternion(qb).add(this.P[n('upperleg01')]); this.zet(n('lowerleg01'), qb); this.P[n('lowerleg01')].copy(R[n('lowerleg01')]).sub(h).applyQuaternion(qb).add(this.P[n('upperleg01')]); this.zet(n('lowerleg02'), qb); this.zet(n('foot'), I);
      this.knie = this.knie || {}; this.knie[s] = this.P[n('lowerleg01')];
    }
    const dy = R[b['foot.R']].y - this.P[b['foot.R']].y; for (const p of this.P) p.y += dy; const u = this.maat;
    for (const [s, k] of [['L', -1], ['R', 1]]) {
      const n = x => b[x + '.' + s]; this.zet(n('clavicle'), asHoek(Xas, k * .06)); this.zet(n('shoulder01'), asHoek(Xas, k * .22)); this.zet(n('upperarm01'), this.Q[n('shoulder01')]);
      const S = this.P[n('upperarm01')], LA = u.boven + u.onder, th = Math.asin(klem((Math.max(this.breed.heup + .040, this.breed.borst + .012) - Math.abs(S.z)) / (LA * .92), .10, .62)), W = S.clone().add(V(.055, -Math.cos(th) * LA * .982, k * Math.sin(th) * LA * .982));
      this.arm(s, k, { handen: { [s]: { pols: W, f: V(.16, -1, -k * .02).normalize(), n: V(-.42, -.05, -k).normalize(), krul: [16, 24, 14], duim: [16, 8] } }, pool: V(-1, 0, k * .35) });
    }
    for (const s of ['L', 'R']) { this.schoenen[s].position.copy(this.P[b['foot.' + s]]); this.schoenen[s].quaternion.copy(I); }
    this.schrijf();
  }

  // ---------- voorwaartse kinematica ----------
  zet(i, quat) { this.Q[i].copy(quat); const pa = this.meta.parent[i]; if (pa >= 0) this.P[i].copy(this.rest[i]).sub(this.rest[pa]).applyQuaternion(this.Q[pa]).add(this.P[pa]); }
  bot(n) { return this.P[this.b[n]]; }

  // houding: { heup:Vector3, handen:{L,R:{pols,f,n}}, elleboog(graden buiging), uit(graden), hoofd, krul, protractie, rompMax }
  setHouding(h) {
    this.h = h; this.staand = false; const b = this.b, R = this.rest;
    const romp = f => { // f = romphoek t.o.v. verticaal
      const pf = f * (h.bekken ?? 0.58); this.romphoek = f;
      const Qp = asHoek(Zas, -pf * RAD), mh = R[b['upperleg01.L']].clone().add(R[b['upperleg01.R']]).multiplyScalar(0.5);
      this.Q[0].copy(Qp); this.P[0].copy(R[0]).sub(mh).applyQuaternion(Qp).add(h.heup);
      const bol = (h.bol ?? 1) * Math.min(f, 38); this.borstHoek = f + .34 * bol; // ronde rug: lende loopt over in een steeds vlakkere borstkas
      [['spine05', -.17], ['spine04', -.06], ['spine03', .07], ['spine02', .21], ['spine01', .34]].forEach(([n, k]) => this.zet(b[n], asHoek(Zas, -(f + k * bol) * RAD)));
      for (const [s, k] of [['L', -1], ['R', 1]]) {
        const pr = (h.protractie ?? 14) * RAD * k;
        this.zet(b['pelvis.' + s], Qp); this.zet(b['upperleg01.' + s], Qp);
        const op = k * -(h.optrek ?? 0) * RAD, qc = this.Q[b.spine02].clone().slerp(this.Q[b.spine01], .35).multiply(asHoek(V(0, 1, 0), pr)).multiply(asHoek(Xas, op)); this.zet(b['clavicle.' + s], qc);
        this.zet(b['shoulder01.' + s], qc.clone().multiply(asHoek(V(0, 1, 0), pr * .6))); this.zet(b['upperarm01.' + s], this.Q[b['shoulder01.' + s]]);
      }
    };
    const { boven: a, onder: c } = this.maat, bereik = e => Math.sqrt(a * a + c * c + 2 * a * c * Math.cos(e * RAD));
    const doel = bereik(h.elleboog), afst = () => (this.bot('upperarm01.R').distanceTo(h.handen.R.pols) + this.bot('upperarm01.L').distanceTo(h.handen.L.pols)) / 2;
    let lo = h.rompMin ?? 15, hi = h.rompMax ?? 80;
    if (h.padY !== undefined) { // tijdritfiets: de elleboog rust op de armsteun
      const y = h.padY + this.dik.onder * 1.12, el = () => { const S = this.bot('upperarm01.R'), e = h.handen.R.pols.clone().sub(S), D = Math.min((a + c) * .999, e.length()); e.normalize(); const l = (a * a - c * c + D * D) / (2 * D), o = loodrecht(V(-.15, -Math.cos((h.uit ?? 20) * RAD), Math.sin((h.uit ?? 20) * RAD)), e); return S.y + e.y * l + o.y * Math.sqrt(Math.max(1e-6, a * a - l * l)); };
      lo = 45; hi = 86; for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; romp(m); el() > y ? lo = m : hi = m; }
    } else {
    romp(hi); if (afst() < doel) { for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; romp(m); afst() > doel ? lo = m : hi = m; } }
    }
    const f = this.romphoek, hp = h.hoofd ?? 10;
    const nk = h.optrek ? .10 : 0; [['neck01', .10 - nk], ['neck02', .42 - nk], ['neck03', .74], ['head', 1]].forEach(([n, k]) => this.zet(b[n], asHoek(Zas, -lerp(this.borstHoek, hp, k) * RAD)));
    for (const [s, k] of [['L', -1], ['R', 1]]) this.arm(s, k, h);
  }

  arm(s, k, h) {
    const b = this.b, R = this.rest, H = h.handen[s], n = x => b[x + '.' + s];
    const S = this.P[n('upperarm01')], { boven: a, onder: c } = this.maat, W = H.pols.clone(), e = W.clone().sub(S);
    let D = e.length(); e.normalize(); const mx = (a + c) * .999; if (D > mx) { D = mx; W.copy(S).addScaledVector(e, D); }
    const l = (a * a - c * c + D * D) / (2 * D), hg = Math.sqrt(Math.max(1e-6, a * a - l * l)), u = (h.uit ?? 20) * RAD;
    const o = loodrecht(h.pool || V(-0.15, -Math.cos(u), k * Math.sin(u)), e), E = S.clone().addScaledVector(e, l).addScaledVector(o, hg);
    const s0 = R[n('upperarm01')], e0 = R[n('lowerarm01')], w0 = R[n('wrist')], d0 = e0.clone().sub(s0).normalize(), f0 = w0.clone().sub(e0).normalize();
    const b0 = loodrecht(f0, d0), as0 = d0.clone().cross(b0), d1 = E.clone().sub(S).normalize(), f1 = W.clone().sub(E).normalize(), b1 = loodrecht(o.clone().negate(), d1), as1 = d1.clone().cross(b1);
    const qb = draai(d0, as0, d1, as1), qo = draai(f0, as0, f1, as1), qs = this.Q[n('shoulder01')];
    this.zet(n('upperarm01'), qs.clone().slerp(qb, .75)); this.Q[n('upperarm01')].copy(qs.clone().slerp(qb, .8));
    // posities op de echte lijn houden, ook als de tweede helft net iets anders draait
    this.zet(n('upperarm02'), qb); this.P[n('upperarm02')].copy(R[n('upperarm02')]).sub(s0).applyQuaternion(qb).add(S);
    const g3 = R[n('finger3-1')], hf0 = g3.clone().sub(w0).normalize(), hn0 = loodrecht(this.eind[n('finger3-3')].clone().sub(g3), hf0);
    const qh = draai(hf0, hn0, H.f, H.n), rel = qh.clone().multiply(qo.clone().invert()), pr = f1.dot(V(rel.x, rel.y, rel.z)), tw = new T.Quaternion(f1.x * pr, f1.y * pr, f1.z * pr, rel.w).normalize();
    if (tw.w < 0) tw.set(-tw.x, -tw.y, -tw.z, -tw.w);
    this.Q[n('lowerarm01')].copy(q().slerp(tw, .25).multiply(qo)); this.P[n('lowerarm01')].copy(E);
    this.Q[n('lowerarm02')].copy(q().slerp(tw, .65).multiply(qo)); this.P[n('lowerarm02')].copy(R[n('lowerarm02')]).sub(e0).applyQuaternion(qo).add(E);
    this.Q[n('wrist')].copy(qh); this.P[n('wrist')].copy(W);
    const as = H.f.clone().normalize().cross(loodrecht(H.n, H.f.clone().normalize())), kr = H.krul ?? h.krul ?? [35, 45, 30];
    for (let i = 2; i <= 5; i++) { let t = 0; for (let j = 1; j <= 3; j++) { t += kr[j - 1] * (H.vinger?.[i - 2] ?? 1) * RAD; this.zet(b[`finger${i}-${j}.${s}`], asHoek(as, t).multiply(qh)); } }
    const du = H.duim ?? [25, 10]; let qd = asHoek(H.f.clone().normalize(), -k * du[0] * RAD).multiply(qh), t = 0;
    for (let j = 1; j <= 3; j++) { t += du[1] * RAD; this.zet(b[`finger1-${j}.${s}`], asHoek(as, t).multiply(qd)); }
    this.elleboogP = this.elleboogP || {}; this.elleboogP[s] = E;
  }

  // crank: hoek van de rechtercrank (0 = boven, met de rijrichting mee); trap: { r, breedte, dikte }
  benen(crank, trap) {
    const b = this.b, R = this.rest;
    this.trapHoek = this.trapHoek || {};
    for (const [s, k] of [['R', 1], ['L', -1]]) {
      const th = crank + (s === 'L' ? Math.PI : 0), n = x => b[x + '.' + s];
      const P = V(trap.r * Math.sin(th), trap.r * Math.cos(th), k * trap.breedte), kan = (15 + 9 * Math.cos(th - 4.4)) * RAD;
      const F = this.voet[s], qf = asHoek(Zas, -kan).multiply(draai(F.d, V(0, 1, 0), V(1, 0, k * .05), V(0, 1, 0)));
      const bal = F.d.clone().multiplyScalar(F.bal).addScaledVector(F.zij, F.midden).add(V(0, F.zool, 0)).applyQuaternion(qf);
      const om = V(0, trap.dikte, 0).applyQuaternion(asHoek(Zas, -kan)), A = P.clone().add(om).sub(bal);
      this.trapHoek[s] = kan;
      const H = this.P[n('upperleg01')], e = A.clone().sub(H); let D = e.length(); e.normalize();
      const { dij: a, scheen: c } = this.maat, mx = (a + c) * .9995; if (D > mx) { D = mx; A.copy(H).addScaledVector(e, D); }
      const l = (a * a - c * c + D * D) / (2 * D), hg = Math.sqrt(Math.max(1e-6, a * a - l * l)), o = loodrecht(V(1, .25, k * .03), e), K = H.clone().addScaledVector(e, l).addScaledVector(o, hg);
      const h0 = R[n('upperleg01')], k0 = R[n('lowerleg01')], a0 = R[n('foot')], zij = V(0, 0, 1);
      const qd = draai(k0.clone().sub(h0), zij, K.clone().sub(H), zij), qk = draai(a0.clone().sub(k0), zij, A.clone().sub(K), zij);
      this.Q[n('upperleg01')].copy(this.Q[n('pelvis')].clone().slerp(qd, .72)); this.Q[n('upperleg02')].copy(qd); this.P[n('upperleg02')].copy(R[n('upperleg02')]).sub(h0).applyQuaternion(qd).add(H);
      this.Q[n('lowerleg01')].copy(qk); this.P[n('lowerleg01')].copy(K); this.Q[n('lowerleg02')].copy(qk); this.P[n('lowerleg02')].copy(R[n('lowerleg02')]).sub(k0).applyQuaternion(qk).add(K);
      this.Q[n('foot')].copy(qf); this.P[n('foot')].copy(A);
      const S = this.schoenen[s]; S.position.copy(A); S.quaternion.copy(qf);
      this.knie = this.knie || {}; this.knie[s] = K;
    }
    this.schrijf();
  }
  schrijf() {
    const e = V(1, 1, 1); for (let i = 0; i < this.nb; i++) this.bones[i].matrixWorld.compose(this.P[i], this.Q[i], e);
    if (!this.deelt) { const c = this.capsules(), k = this.kleur.kegel.value; this.kleur.kegels.value = Math.min(NC, c.length); c.slice(0, NC).forEach((o, i) => { k[i * 2].set(o.a.x, o.a.y, o.a.z, o.ra); k[i * 2 + 1].set(o.b.x, o.b.y, o.b.z, o.rb); }); }
    const h = this.b.head; this.kop.position.copy(this.P[h]); this.kop.quaternion.copy(this.Q[h]);
  }

  // Zadelhoogte: knie bijna gestrekt in het onderste dode punt
  zadel(zitas, crank, dikte, knieBuiging = 33, extra = 0) {
    const F = this.voet.R, u = V(zitas[0], zitas[1], 0), P = u.clone().multiplyScalar(-crank), kan = 18 * RAD;
    const qf = asHoek(Zas, -kan), A = P.clone().add(V(0, dikte, 0).applyQuaternion(qf)).sub(V(F.bal, F.zool, 0).applyQuaternion(qf));
    const { dij: a, scheen: c } = this.maat, L = Math.sqrt(a * a + c * c + 2 * a * c * Math.cos(knieBuiging * RAD)), of = V(0.012, 0.088 * this.schaal, 0);
    let lo = .4, hi = 1.1; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; u.clone().multiplyScalar(m).add(of).distanceTo(A) > L ? hi = m : lo = m; }
    lo += extra; return { hoogte: lo, heup: u.clone().multiplyScalar(lo).add(of) };
  }

  // ---------- helm, bril, schoenen ----------
  maakUitrusting() {
    this.kop = new T.Group(); this.groep.add(this.kop);
    this.helmKleur = new T.Color('#f0ede4'); const M_ = (g, m, sch = true) => { const x = new T.Mesh(g || new T.BufferGeometry(), m); x.castShadow = x.receiveShadow = sch; this.kop.add(x); return x; }, V_ = this.deelt;
    this.helmMat = V_?.helmMat || helmMateriaal(this.kleur, this.helmKleur); this.riemMat = V_?.riemMat || new T.MeshPhysicalMaterial({ color: '#141517', roughness: .78, sheen: .4, sheenRoughness: .5, sheenColor: new T.Color('#5a6066'), side: T.DoubleSide }); this.plastic = V_?.plastic || new T.MeshPhysicalMaterial({ color: '#17181a', roughness: .42 });
    this.helm = M_(null, this.helmMat); this.wieg = M_(null, this.plastic); this.riem = M_(null, this.riemMat);
    this.brilMat = V_?.brilMat || new T.MeshPhysicalMaterial({ color: '#0b1116', metalness: .75, roughness: .05, iridescence: 1, iridescenceIOR: 1.9, iridescenceThicknessRange: [180, 420], side: T.DoubleSide, clearcoat: 1, envMapIntensity: 1.6 });
    this.bril = M_(null, this.brilMat, false); this.montuur = M_(null, this.plastic, false);
    this.haarMat = V_?.haarMat || haarMateriaal(this.kleur); this.haar = M_(null, this.haarMat, false); this.haar.receiveShadow = true; this.haar.frustumCulled = false;
    this.schoenMat = this.deelt?.schoenMat || new T.MeshPhysicalMaterial({ vertexColors: true, roughness: .4, clearcoat: .5 });
    for (const s of ['L', 'R']) { const m = this.schoenen[s] = new T.Mesh(new T.BufferGeometry(), this.schoenMat); m.castShadow = true; this.groep.add(m); }
    this.helmType = 'race';
    const A = this.deelt, vel = (map, a) => new T.MeshPhysicalMaterial({ map, alphaTest: a, alphaToCoverage: true, roughness: .55, side: T.DoubleSide, sheen: .4, sheenRoughness: .4, sheenColor: new T.Color('#b08a68') });
    this.pluk = [['haar_male', .42], ['brauw', .35], ['wimper', .22]].map(([t, a], i) => { const m = new T.Mesh(new T.BufferGeometry(), A ? A.pluk[i].material : vel(this.tex[t], a)); m.castShadow = i === 0; m.receiveShadow = true; this.kop.add(m); return m; }); if (!A) { this.pluk[1].material.color.set('#8a6a52'); this.pluk[0].material.color.set('#6d5138'); this.pluk[2].material.color.set('#2a211c'); }
    const og = Rider.oogGeo = Rider.oogGeo || new T.SphereGeometry(1, 28, 20), om = A ? A.oog[0].material : oogMateriaal(this.kleur); this.oog = [0, 1].map(() => { const m = new T.Mesh(og, om); this.kop.add(m); return m; });
  }
  // uitrusting: 'fiets' (helm, bril, schoenen) of 'kaal' (haar, blote voeten)
setDracht({ helm = true, schoenen = true }) { const anat = this.kleur.weergave.value > .5, man = this.geslacht !== 'v'; this.helmOp = helm; if (anat) { helm = false; schoenen = false; }
    this.helm.visible = this.bril.visible = this.riem.visible = helm; this.montuur.visible = helm && this.helmType !== 'tt'; this.wieg.visible = helm && this.helmType !== 'tt'; if (!this.deelt) { this.kleur.haarRand.value = helm ? 1 : 0; this.kleur.haarLang.value = helm ? .007 : man ? .022 : .010; }
    this.haar.visible = !anat && !(helm && this.helmType === 'tt'); this.pluk[0].visible = !helm && !anat && !man; this.pluk[1].visible = false; this.pluk[2].visible = !anat; for (const s of ['L', 'R']) this.schoenen[s].visible = schoenen; }
  setHelm(type) { this.helmType = type; if (this.hoofd) this.pasUitrusting(); }

  pasUitrusting() {
    const U = this.data.uitr, c = new T.Color(), fit = pasHelm(this, U); pasBril(this, U, fit); this.haar.geometry.dispose(); this.haar.geometry = maakHaar(this, U, this.geslacht === 'v' ? 'female' : 'male');
    // schoenen: doorsneden langs de voet
    for (const s of ['L', 'R']) {
      const F = this.voet[s], N = 44, M = 40, sp = [], sc = [], si = [], len = F.teen - F.hiel, licht = this.kleur.trui.value, ac = this.kleur.accent.value, k = s === 'R' ? 1 : -1, f = Math.sqrt(this.schaal);
      const tab = (X, Y, t) => { const [i, u] = plek(X, t), v = u * u * (3 - 2 * u); return Y[i] + (Y[i + 1] - Y[i]) * v; }, TB = [0, .05, .12, .30, .45, .60, .72, .84, .93, .98, 1], BR = [.004, .0175, .0295, .0290, .0335, .0425, .0462, .0405, .0285, .0150, .003], HT = [.024, .062, .077, .078, .066, .055, .0465, .0400, .0345, .0270, .012], V3 = (x, y, z) => F.d.clone().multiplyScalar(x).addScaledVector(F.zij, F.midden + z).add(V(0, F.zool + y, 0));
      for (let i = 0; i <= N; i++) {
        const t = .5 - .5 * Math.cos(i / N * Math.PI), x = F.hiel - .009 + (len + .021) * t, br = tab(TB, BR, t) * f, hz = tab(TB, HT, t) * f, buig = .005 * Math.sin(t * 3.1) * -k, teen = .007 * st(.78, 1, t);
        for (let j = 0; j < M; j++) {
          const a = j / M * 2 * Math.PI, ca = Math.cos(a), sa = Math.sin(a), y = sa > 0 ? hz * sa ** .72 : .0085 * sa, zz = br * Math.sign(ca) * Math.abs(ca) ** (sa > 0 ? .80 : .42) * (sa > 0 ? 1 - .34 * sa * (1 - st(.55, .95, t)) : 1), v = V3(x, y + teen, zz + buig); sp.push(v.x, v.y, v.z);
          c.copy(licht); if (sa < .10) c.set('#0f1012'); else if (t < .16 && sa < .80) c.copy(ac); else if (t > .955) c.set('#26282b'); else if (sa > .90 && t > .20 && t < .70) c.lerp(new T.Color('#9aa0a3'), .55); sc.push(c.r, c.g, c.b);
        }
      }
      for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * M + j, b2 = i * M + (j + 1) % M, d = a + M, e = b2 + M; si.push(a, d, b2, b2, d, e); }
      for (const [t, r, u] of [[.42, .0098, .62], [.60, .0088, .60]]) { // draaisluitingen aan de buitenkant
        const x = F.hiel + len * t, h0 = tab(TB, HT, t) * f, b0 = tab(TB, BR, t) * f, m = V3(x, h0 * .86, k * b0 * u * .80), n = F.zij.clone().multiplyScalar(k * .62).add(V(0, .78, 0)).normalize(), e1 = F.d.clone().addScaledVector(n, -F.d.dot(n)).normalize(), e2 = n.clone().cross(e1), o = sp.length / 3, K = 22;
        for (const [hh, rr, kl] of [[-.004, 1, '#141517'], [.0035, 1, '#1c1e20'], [.0052, .84, '#3a3e41'], [.0056, .30, '#c8cdd0']]) for (let j = 0; j < K; j++) { const a = j / K * 2 * Math.PI, w = m.clone().addScaledVector(n, hh).addScaledVector(e1, Math.cos(a) * r * rr).addScaledVector(e2, Math.sin(a) * r * rr); sp.push(w.x, w.y, w.z); c.set(kl); sc.push(c.r, c.g, c.b); }
        for (let q = 0; q < 3; q++) for (let j = 0; j < K; j++) { const a = o + q * K + j, b2 = o + q * K + (j + 1) % K; si.push(a, b2, a + K, b2, b2 + K, a + K); } for (let j = 1; j < K - 1; j++) si.push(o + 3 * K, o + 3 * K + j, o + 3 * K + j + 1);
      }
      this.zetGeo(this.schoenen[s], sp, sc, si);
    }
  }
  zetGeo(mesh, p, c, i) {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); if (c) g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
    g.setIndex(i); g.computeVertexNormals(); mesh.geometry.dispose(); mesh.geometry = g;
  }

  // Afgeronde kegels die het lichaam benaderen, voor de stromingssimulatie: [ax,ay,az,ra, bx,by,bz,rb, kz]
  capsules() {
    const p = n => this.bot(n), d = this.dik, o = [], c = (a, ra, b, rb, kz = 1, tag = '') => o.push({ a, ra, b, rb, kz, tag });
    c(p('root').clone().lerp(p('spine05'), .5), d.bekken * .92, p('spine03'), d.romp * .82, 1.30, 'romp');
    c(p('spine03'), d.romp * .82, p('spine01').clone().lerp(p('neck01'), .45), d.romp * .86, 1.42, 'romp');
    c(p('neck01'), .055, p('head'), .06, 1, 'hoofd');
    const hd = this.b.head, k = V((this.hoofd.max.x + this.hoofd.min.x) / 2, this.hoofd.max.y * .62, 0).applyQuaternion(this.Q[hd]).add(this.P[hd]);
    const st = this.helmType === 'tt' ? V(-.19, .03, 0) : V(-.03, .02, 0); c(k.clone().add(V(.02, 0, 0).applyQuaternion(this.Q[hd])), .098, k.clone().add(st.applyQuaternion(this.Q[hd])), this.helmType === 'tt' ? .05 : .105, .9, 'hoofd');
    for (const s of ['R', 'L']) {
      c(p('upperarm01.' + s).clone(), d.boven * 1.12, this.elleboogP[s], d.boven * .85, 1, 'arm'); c(this.elleboogP[s], d.onder * 1.1, p('wrist.' + s), d.onder * .78, 1, 'arm');
      c(p('wrist.' + s), .032, p('finger3-2.' + s), .034, 1, 'arm');
      c(p('upperleg02.' + s), d.dij * 1.12, this.knie[s], d.dij * .74, 1, 'been' + s); c(this.knie[s], d.kuit * 1.08, p('foot.' + s), d.kuit * .70, 1, 'been' + s);
      const S = this.schoenen[s], F = this.voet[s]; c(F.d.clone().multiplyScalar(F.hiel + .035).add(V(0, F.zool + .035, 0)).applyQuaternion(S.quaternion).add(S.position), .038, F.d.clone().multiplyScalar(F.teen - .03).add(V(0, F.zool + .022, 0)).applyQuaternion(S.quaternion).add(S.position), .03, 1.2, 'been' + s);
    }
    return o;
  }
}
