// Helm met riemen en achterhoofdband, bril of vizier, haar, ogen en schoenen van de renner.
// De helmen zijn gemodelleerd rond de schedel van het lichaamsmodel: rand twee vingers boven de wenkbrauwen, waterpas, riemen in een V onder de oorlel.
import * as T from 'three';
const st = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export class Uitrusting {
  constructor(meta, buf, haar) { this.m = meta; this.buf = buf; this.haar = haar; const a = (C, [o, n]) => new C(buf, o, n); this.geo = {};
    for (const s of ['race', 'aero', 'tt']) { const m = meta[s], g = new T.BufferGeometry(), p = a(Int16Array, m.p), n = a(Int8Array, m.n), d = a(Uint8Array, m.d); g.setAttribute('position', new T.BufferAttribute(Float32Array.from(p, v => v * 1e-5), 3)); g.setAttribute('normal', new T.BufferAttribute(Float32Array.from(n, v => v / 127), 3)); g.setAttribute('aDiep', new T.BufferAttribute(Float32Array.from(d, v => v * .1), 1)); g.setIndex(new T.BufferAttribute(a(Uint16Array, m.i), 1)); this.geo[s] = g; const r = m.riem; m.r_ = { p: a(Int16Array, r.p), i: a(Uint16Array, r.i), k: a(Uint16Array, r.k), w: a(Uint8Array, r.w), r: a(Int16Array, r.r) }; }
    const w = meta.wieg, g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(Float32Array.from(a(Int16Array, w.p), v => v * 1e-5), 3)); g.setAttribute('normal', new T.BufferAttribute(Float32Array.from(a(Int8Array, w.n), v => v / 127), 3)); g.setIndex(new T.BufferAttribute(a(Uint16Array, w.i), 1)); this.geo.wieg = g;
  }
}

// Schaal: buitenschil glanzend, piepschuim binnenin donker, accentbaan langs de onderrand
export function helmMateriaal(k, helmKleur) {
  const m = new T.MeshPhysicalMaterial({ roughness: .30, clearcoat: .9, clearcoatRoughness: .10 });
  m.userData.basis = s => {
    Object.assign(s.uniforms, { kHelm: { value: helmKleur }, kAccent: k.accent, kTT: k.tt }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aDiep; varying float vD; varying vec3 vH;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvD=aDiep; vH=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vD; varying vec3 vH; uniform vec3 kHelm,kAccent; uniform float kTT; float gS; float ruw(vec3 p){ p=fract(p*vec3(443.9,441.4,437.2)); p+=dot(p,p.yzx+19.2); return fract((p.x+p.y)*p.z); }')
      .replace('#include <color_fragment>', `#include <color_fragment>
        { float w=max(fwidth(vD),.02); gS=1.-smoothstep(1.9-w,1.9+w,vD); vec3 q=vH-vec3(.004,.052,0.); float th=degrees(atan(q.y,q.x)), la=degrees(asin(clamp(q.z/length(q),-1.,1.))); vec3 c=kHelm; float al=abs(la);
          float bw=max(fwidth(vH.y),1e-5); float baan=(1.-kTT)*(smoothstep(47.,48.,al)*(1.-smoothstep(56.5,57.5,al))*smoothstep(-.09,-.075,-vH.x+.0)); c=mix(c,kAccent,baan*.0);
          float laag=smoothstep(.0085,.0070,vH.y-(.052+.030*smoothstep(-.02,.10,vH.x)-.034*smoothstep(-.02,-.075,vH.x)))*(1.-kTT); c=mix(c,kAccent,laag); if(kTT>.5) c=mix(c,kAccent,smoothstep(-.050,-.053,vH.x)*smoothstep(-.074,-.071,vH.x)); 
          vec3 foam=vec3(.020,.021,.023)*(.7+.6*ruw(floor(vH*620.))); diffuseColor.rgb=mix(foam,c,gS); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(.92,roughnessFactor,gS);')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat*=gS;');
  };
  m.onBeforeCompile = s => m.userData.basis(s); return m;
}

// Kort haar in lagen: elke laag tekent dunner wordende haren
const LAGEN = 20;
export function haarMateriaal(k) {
  const m = new T.MeshPhysicalMaterial({ color: '#3b2a1d', roughness: .62, specularIntensity: .45, sheen: .2, sheenRoughness: .35, sheenColor: new T.Color('#c9a27a'), alphaToCoverage: true, side: T.DoubleSide });
  m.userData.basis = s => {
    Object.assign(s.uniforms, { kLang: k.haarLang, kRand: k.haarRand }); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute float aDicht; attribute vec3 aKam; attribute float aLaag; uniform float kLang; varying float vDi,vLa; varying vec2 vUh; varying vec3 vPh;`).replace('#include <begin_vertex>', `vec3 transformed=position; { float h=aLaag, l=kLang*(.35+.65*smoothstep(.1,.9,aDicht)); transformed+=normal*(l*h*(1.-.42*h)+.0004)+aKam*l*h*h*.95; } vDi=aDicht; vLa=aLaag; vUh=uv; vPh=transformed;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vDi,vLa; varying vec2 vUh; varying vec3 vPh; uniform float kRand; vec2 h2(vec2 p){ p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))); return fract(sin(p)*43758.5453); } float gHh;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        { if(vDi<.02) discard; if(kRand>.5){ float r=.046+.030*smoothstep(-.02,.10,vPh.x)-.030*smoothstep(-.02,-.075,vPh.x); if(vPh.y>r) discard; }
          vec2 q=vUh*620.; vec2 c=floor(q), f=fract(q); float best=9., id=0.; for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 g=vec2(float(i),float(j)), o=h2(c+g); float d=length(g+o-f); if(d<best){ best=d; id=h2(c+g+7.7).x; } }
          float lang=.55+.45*h2(c+3.1).y; float r=.62*pow(max(0.,1.-vLa/lang),.55)*smoothstep(.02,.45,vDi+ (id-.5)*.25); float w=max(fwidth(q.x)+fwidth(q.y),.02); float a=smoothstep(r+w*.5,r-w*.5,best); float ver=smoothstep(.7,1.8,w); a=mix(a,clamp(r*1.55,0.,1.),ver); a+=(fract(sin(dot(gl_FragCoord.xy+vLa*37.,vec2(12.9898,78.233)))*43758.5)-.5)*.5*step(.02,a)*(1.-a); if(a<.04) discard; diffuseColor.a=a; gHh=vLa; float pluk=h2(floor(vUh*95.)+1.7).x*.5+h2(floor(vUh*vec2(210.,190.))+5.1).y*.5; diffuseColor.rgb*=(.34+.95*vLa)*(.62+.50*id)*(.72+.56*pluk); }`);
  };
  m.onBeforeCompile = s => m.userData.basis(s); return m;
}
export function maakHaar(rider, U, g) { // kapsel op de hoofdhuid van dit lichaam
  const D = rider.data, nu = D.nu, dich = new Uint8Array(U.haar, g === 'male' ? 0 : nu, nu), h = rider.rest[rider.b.head], P = rider.pos, N = rider.geo.attributes.normal.array, uv = D.attr.uv, ix = D.index.array, van = D.van, kaart = new Map(), p = [], n = [], u = [], d = [], ka = [], id = [], kr = new T.Vector3(-.052, .135, .012).multiplyScalar(rider.schaal), v = new T.Vector3(), w = new T.Vector3();
  for (let i = 0; i < ix.length; i += 3) { if (dich[van[ix[i]]] + dich[van[ix[i + 1]]] + dich[van[ix[i + 2]]] < 6) continue; for (let j = 0; j < 3; j++) { const a = ix[i + j]; let k = kaart.get(a); if (k === undefined) { k = p.length / 3; kaart.set(a, k); v.set(P[a * 3] - h.x, P[a * 3 + 1] - h.y, P[a * 3 + 2] - h.z); p.push(v.x, v.y, v.z); w.set(N[a * 3], N[a * 3 + 1], N[a * 3 + 2]); n.push(w.x, w.y, w.z); u.push(uv.getX(a), uv.getY(a)); d.push(dich[van[a]] / 255); const t = v.clone().sub(kr); t.y -= .02; t.addScaledVector(w, -t.dot(w)).normalize().multiplyScalar(Math.min(1, v.distanceTo(kr) * 30)); ka.push(t.x, t.y, t.z); } id.push(k); } }
  const G = new T.InstancedBufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(p, 3)); G.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); G.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); G.setAttribute('aDicht', new T.Float32BufferAttribute(d, 1)); G.setAttribute('aKam', new T.Float32BufferAttribute(ka, 3)); G.setAttribute('aLaag', new T.InstancedBufferAttribute(Float32Array.from({ length: LAGEN }, (_, i) => (i + .5) / LAGEN), 1)); G.setIndex(id); G.instanceCount = LAGEN; return G;
}

// Helm op het hoofd zetten: schalen naar schedellengte, -breedte en kruinhoogte van deze renner, uitgelijnd op de ogen
export function pasHelm(rider, U) {
  const h = rider.rest[rider.b.head], p = rider.pu, o = rider.oog[0].position, ref = U.m.ref, dy = o.y - ref.oog[1]; let a = 9, b = -9, c = 0, kr = 0; const y0 = .085 * rider.schaal + dy;
  for (let i = 0; i < p.length; i += 3) { const y = p[i + 1] - h.y; if (y < y0 || y > .3) continue; const x = p[i] - h.x, z = Math.abs(p[i + 2]); if (z > .1) continue; if (x < a) a = x; if (x > b) b = x; if (z > c) c = z; if (y > kr) kr = y; }
  const S = new T.Vector3((b - a) / ref.lang, (kr - o.y) / (ref.kruin - ref.oog[1]), 2 * c / ref.breed), t = new T.Vector3((a + b) / 2 - ref.midden * S.x, o.y - ref.oog[1] * S.y, 0);
  for (const m of [rider.helm, rider.wieg]) { m.position.copy(t); m.scale.copy(S); } rider.helm.geometry = U.geo[rider.helmType]; rider.wieg.geometry = U.geo.wieg; rider.kleur.tt.value = rider.helmType === 'tt' ? 1 : 0;
  // riemen volgen het gezicht
  const R = U.m[rider.helmType].r_, n = R.p.length / 3, q = new Float32Array(n * 3); for (let i = 0; i < n; i++) { let x = 0, y = 0, z = 0, s = 0; for (let j = 0; j < 5; j++) { const v = R.k[i * 5 + j] * 3, w = R.w[i * 5 + j], r = (i * 5 + j) * 3; s += w; x += w * (p[v] - h.x - R.r[r] * 1e-5); y += w * (p[v + 1] - h.y - R.r[r + 1] * 1e-5); z += w * (p[v + 2] - h.z - R.r[r + 2] * 1e-5); } q[i * 3] = R.p[i * 3] * 1e-5 + x / s; q[i * 3 + 1] = R.p[i * 3 + 1] * 1e-5 + y / s; q[i * 3 + 2] = R.p[i * 3 + 2] * 1e-5 + z / s; }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(q, 3)); g.setIndex(new T.BufferAttribute(R.i, 1)); g.computeVertexNormals(); rider.riem.geometry.dispose(); rider.riem.geometry = g; return { S, t };
}

const buis = (punten, r, n = 40, m = 8) => new T.TubeGeometry(new T.CatmullRomCurve3(punten.map(p => new T.Vector3(...p))), n, r, m, false);
function voeg(gs) { const p = [], n = [], ix = []; for (const g of gs) { const o = p.length / 3; p.push(...g.attributes.position.array); n.push(...g.attributes.normal.array); for (const i of g.index.array) ix.push(i + o); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setIndex(ix); return g; }
function vlak(f, n, m) { const p = [], i = []; for (let b = 0; b <= m; b++) for (let a = 0; a <= n; a++) p.push(...f(a / n * 2 - 1, b / m)); for (let b = 0; b < m; b++) for (let a = 0; a < n; a++) { const q = b * (n + 1) + a; i.push(q, q + 1, q + n + 1, q + 1, q + n + 2, q + n + 1); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(i); g.computeVertexNormals(); return g; }

// Sportbril: lens 15 mm voor het hoornvlies, bovenrand net onder de helm, veren over de oren
let brilGeo = null, vizierGeo = null;
export function pasBril(rider, U, fit) {
  const E = U.m.ref.oog, ey = E[1], xF = .1215, Rk = .082, F = .985;
  brilGeo = brilGeo || (() => { const lx = a => xF - Rk * (1 - Math.cos(a * F)) - .004 * a * a, lz = a => Rk * Math.sin(a * F) * 1.01, bo = a => ey + .0215 - .0075 * Math.abs(a) ** 2.6, on = a => ey - .0235 + .012 * Math.abs(a) ** 3 + .0165 * Math.exp(-((a / .155) ** 2)) ;
    const lens = vlak((a, v) => { const y = on(a) + (bo(a) - on(a)) * v; return [lx(a) - 5.5 * (y - ey) ** 2 - .05 * (y - ey), y, lz(a)]; }, 44, 10), rand = [], A = 15; for (let i = 0; i <= A; i++) { const a = i / A * 2 - 1, y = bo(a); rand.push([lx(a) - 5.5 * (y - ey) ** 2 - .05 * (y - ey), y, lz(a)]); }
    const veer = k => buis([[lx(1) - .001, ey + .0125, k * lz(1)], [.060, ey + .0125, k * .0765], [.030, ey + .0115, k * .0788], [.004, ey + .0095, k * .0790], [-.012, ey + .003, k * .0780], [-.026, ey - .010, k * .0750]], .0019, 30, 6); const neus = buis([[lx(.17) - .006, ey - .012, -.0105], [lx(0) - .0065, ey + .001, 0], [lx(.17) - .006, ey - .012, .0105]], .0022, 16, 6); return { lens, mont: voeg([buis(rand, .00155, 60, 6), veer(1), veer(-1), neus]) }; })();
  vizierGeo = vizierGeo || (() => { const r = a => { const f = a * 1.36; return [.004 + .1345 * Math.cos(f) ** (Math.cos(f) > 0 ? .96 : 1), .1015 * Math.sin(f)]; }, bov = a => .089 - .052 * st(.35, 1, Math.abs(a)), ond = a => -.004 + .013 * Math.exp(-((a / .10) ** 2)) - .010 * st(.4, .9, Math.abs(a)) + .026 * st(.86, 1, Math.abs(a)); return { lens: vlak((a, v) => { const [x, z] = r(a), y = ond(a) + (bov(a) - ond(a)) * v; return [x - .10 * (y - .04) - 1.2 * (y - .035) ** 2 - .002, y, z * (1 - .25 * Math.max(0, y - .05))]; }, 56, 12), mont: new T.BufferGeometry() }; })();
  const tt = rider.helmType === 'tt', g = tt ? vizierGeo : brilGeo, o = rider.oog[0].position, sz = (Math.abs(rider.oog[0].position.z) / Math.abs(E[2]) + fit.S.z) / 2; rider.bril.geometry = g.lens; rider.montuur.geometry = g.mont; for (const m of [rider.bril, rider.montuur]) { if (tt) { m.position.copy(fit.t); m.scale.copy(fit.S); } else { m.scale.set(1, 1, sz); m.position.set(o.x - E[0], o.y - E[1], 0); } }
}

export function oogMateriaal(k) { const m = new T.MeshPhysicalMaterial({ color: '#fff', roughness: .22, clearcoat: 1, clearcoatRoughness: .03 }); m.onBeforeCompile = s => { s.uniforms.kIris = k.iris; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position; { float h=acos(clamp(normalize(position).x,-1.,1.)); transformed*=1.+.075*smoothstep(.46,.0,h); }'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO; uniform vec3 kIris;').replace('#include <color_fragment>', `float h=acos(clamp(normalize(vO).x,-1.,1.)); float hk=atan(vO.y,vO.z); vec3 wit=mix(vec3(.80,.77,.74),vec3(.66,.42,.36),smoothstep(.55,1.25,h)); float str=.5+.5*sin(hk*47.+3.*sin(hk*9.))*sin(hk*23.+1.); vec3 ir=kIris*(.30+.36*str)*(.70+.65*smoothstep(.36,.18,h)); ir=mix(ir,kIris*vec3(1.35,1.05,.65),smoothstep(.24,.17,h)*.5); ir=mix(ir,vec3(.012),smoothstep(.335,.385,h)*.85); vec3 c=mix(ir,wit,smoothstep(.375,.41,h)); c=mix(vec3(.003),c,smoothstep(.135,.150,h)); c*=mix(.55,1.,smoothstep(.55,.05,vO.y)); diffuseColor.rgb=c;`); }; return m; }
