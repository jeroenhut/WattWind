// Live luchtstroming: onsamendrukbare Navier-Stokes op een 3D-raster, volledig op de videokaart (WebGL2).
// Snelheden zijn genormaliseerd: 1 = aanstroomsnelheid. Het 3D-raster ligt als tegels in een platte textuur.
// Dit is een vereenvoudigde simulatie voor het stroombeeld; de watts komen uit aero.js.
import * as T from 'three';

const MAXC = 44;
export const RASTERS = { test: .06, licht: .042, normaal: .031, fijn: .024 };
const DOEL = { x0: -2.55, x1: 1.55, y1: 1.95, z1: .70 };

export const RASTER_GLSL = /* glsl */`
uniform ivec3 uN; uniform int uTX; uniform vec2 uMaat; uniform vec3 uO; uniform float uH;
ivec2 plek(ivec3 c){ c=clamp(c,ivec3(0),uN-1); return ivec2((c.z%uTX)*uN.x+c.x,(c.z/uTX)*uN.y+c.y); }
vec4 haal(sampler2D t,ivec3 c){ return texelFetch(t,plek(c),0); }
vec4 laag(sampler2D t,vec2 xy,int k){ k=clamp(k,0,uN.z-1); vec2 o=vec2(float((k%uTX)*uN.x),float((k/uTX)*uN.y)); return textureLod(t,(o+clamp(xy,vec2(.5),vec2(uN.xy)-.5))/uMaat,0.); }
vec4 mon(sampler2D t,vec3 g){ float z=g.z-.5, k=floor(z); return mix(laag(t,g.xy,int(k)),laag(t,g.xy,int(k)+1),z-k); }
vec3 naarRaster(vec3 w){ return (w-uO)/uH; }`;

const KOP = `precision highp float; precision highp int; precision highp sampler2D; layout(location=0) out vec4 uit;\n` + RASTER_GLSL + `
ivec3 cel(){ ivec2 f=ivec2(gl_FragCoord.xy); ivec2 t=f/uN.xy; return ivec3(f%uN.xy,t.y*uTX+t.x); }
bool buiten(vec3 g){ return g.x<.5||g.x>float(uN.x)-.5||g.y>float(uN.y)-.5||g.z<.5||g.z>float(uN.z)-.5; }
#define C ivec3 c=cel(); if(c.z>=uN.z){uit=vec4(0.);return;}
`;
const P = {
  obstakel: `uniform int uAantal; uniform vec4 uA[${MAXC}],uB[${MAXC}],uVA[${MAXC}],uVB[${MAXC}]; uniform vec4 uWiel[2]; uniform vec4 uWv[2]; 
  void main(){ C vec3 p=uO+(vec3(c)+.5)*uH; float best=0.; vec3 us=vec3(0.);
    for(int i=0;i<uAantal;i++){ vec3 a=uA[i].xyz, ba=uB[i].xyz-a, q=p-a; float t=clamp(dot(q,ba)/max(dot(ba,ba),1e-6),0.,1.); q-=ba*t; q.z/=uVA[i].w;
      float s=clamp(.5-(length(q)-mix(uA[i].w,uB[i].w,t))/uH,0.,1.)*uVB[i].w; if(s>best){best=s;us=mix(uVA[i].xyz,uVB[i].xyz,t);} }
    for(int i=0;i<2;i++){ vec2 q=p.xy-uWiel[i].xy; float r=length(q), R=.341, zz=clamp(.5-(abs(p.z)-uWiel[i].w*.5)/uH,0.,1.);
      float ring=clamp(.5-(r-R)/uH,0.,1.)*clamp(.5-((R-uWiel[i].z)-r)/uH,0.,1.); float s=zz*max(ring, r<R? uWv[i].x:0.);
      if(s>best){best=s;us=vec3(q.y,-q.x,0.)/R*uWv[i].y;} }
    uit=vec4(us,best); }`,
  advectie: `uniform sampler2D uU; uniform vec3 uU0; uniform float uDt; void main(){ C vec3 g=vec3(c)+.5; vec3 u=haal(uU,c).xyz; 
    vec3 h=g-.5*uDt*u; u=mon(uU,h).xyz; vec3 b=g-uDt*u; uit=vec4(buiten(b)?uU0:mon(uU,b).xyz,0.); }`,
  correctie: `uniform sampler2D uU,uV; uniform float uDt; void main(){ C vec3 g=vec3(c)+.5; vec3 u0=haal(uU,c).xyz, a=haal(uV,c).xyz; if(buiten(g-uDt*u0)||buiten(g+uDt*u0)){ uit=vec4(a,0.); return; } vec3 r=mon(uV,g+uDt*u0).xyz; vec3 n=a+.42*(u0-r);
    vec3 b=g-uDt*u0-.5; ivec3 i=ivec3(floor(b)); vec3 mn=vec3(9.),mx=vec3(-9.); for(int k=0;k<8;k++){ vec3 s=haal(uU,i+ivec3(k&1,(k>>1)&1,k>>2)).xyz; mn=min(mn,s);mx=max(mx,s);} uit=vec4(clamp(n,mn,mx),0.); }`,
  rand: `uniform sampler2D uU,uS; uniform vec3 uU0; uniform float uT; float ruis(vec3 p){ return fract(sin(dot(p,vec3(12.99,78.23,37.72)))*43758.55)-.5; }
    void main(){ C vec3 u=haal(uU,c).xyz; vec4 s=haal(uS,c); u=mix(u,s.xyz,s.w);
    if(c.x>=uN.x-2){ u=uU0; u.yz+=.02*vec2(ruis(vec3(c.yz,uT)),ruis(vec3(c.zy,uT+3.))); }
    float zij=float(min(min(c.z,uN.z-1-c.z),uN.y-1-c.y)); u=mix(u,uU0,.25*pow(max(0.,1.-zij/5.),2.));
    float voor=float(uN.x-1-c.x); u=mix(u,uU0,.30*max(0.,1.-voor/7.));
    float uitg=float(c.x); if(uitg<8.){ float k=1.-uitg/8.; u=mix(u,uU0,.12*k); u.x=min(u.x,-.35*k); }
    if(c.y==0) u.y=0.;
    float l=length(u); if(!(l<2.4)) u= l>0.&&l<1e6 ? u*2.4/l : uU0;
    uit=vec4(u,0.); }`,
  divergentie: `uniform sampler2D uU; uniform float uDt; void main(){ C vec3 a=haal(uU,c+ivec3(1,0,0)).xyz,b=haal(uU,c-ivec3(1,0,0)).xyz,d=haal(uU,c+ivec3(0,1,0)).xyz,e=haal(uU,c-ivec3(0,1,0)).xyz,f=haal(uU,c+ivec3(0,0,1)).xyz,g=haal(uU,c-ivec3(0,0,1)).xyz;
    uit=vec4(.5*((a.x-b.x)+(d.y-e.y)+(f.z-g.z))/uDt,0.,0.,0.); }`,
  druk: `uniform sampler2D uP,uD; void main(){ C if(c.x==0||c.y==uN.y-1||c.z==0||c.z==uN.z-1){uit=vec4(0.);return;} float s=haal(uP,c+ivec3(1,0,0)).x+haal(uP,c-ivec3(1,0,0)).x+haal(uP,c+ivec3(0,1,0)).x+haal(uP,c-ivec3(0,1,0)).x+haal(uP,c+ivec3(0,0,1)).x+haal(uP,c-ivec3(0,0,1)).x;
    uit=vec4((s-haal(uD,c).x)/6.,0.,0.,0.); }`,
  projectie: `uniform sampler2D uU,uP,uS; uniform float uDt; void main(){ C vec3 g=.5*vec3(haal(uP,c+ivec3(1,0,0)).x-haal(uP,c-ivec3(1,0,0)).x,haal(uP,c+ivec3(0,1,0)).x-haal(uP,c-ivec3(0,1,0)).x,haal(uP,c+ivec3(0,0,1)).x-haal(uP,c-ivec3(0,0,1)).x);
    vec3 u=haal(uU,c).xyz-uDt*g; vec4 s=haal(uS,c); uit=vec4(mix(u,s.xyz,s.w),0.); }`,
  middel: `uniform sampler2D uP,uM; uniform float uK; void main(){ C uit=mix(haal(uM,c),haal(uP,c),uK); }`,
};

export class Flow {
  constructor(renderer, raster = 'normaal') {
    this.r = renderer; this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.sc = new T.Scene();
    this.quad = new T.Mesh(new T.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.sc.add(this.quad);
    this.E = 416; this.A = 150; this.dt = 1.15; this.t = 0; this.U0 = new T.Vector3(-1, 0, 0);
    this.lijst = []; this.wielen = [{ x: -.41, y: .341, diepte: .05, breedte: .03, poreus: .05 }, { x: .6, y: .341, diepte: .05, breedte: .03, poreus: .05 }];
    this.maakRook(); this.setRaster(raster);
  }

  setRaster(naam) {
    this.raster = naam; const h = RASTERS[naam], n = (l) => Math.round(l / h);
    const N = [n(DOEL.x1 - DOEL.x0), n(DOEL.y1), n(DOEL.z1 * 2)], TX = Math.ceil(Math.sqrt(N[2] * N[1] / N[0])), TY = Math.ceil(N[2] / TX);
    this.h = h; this.N = N; this.cellen = N[0] * N[1] * N[2];
    const zet = { uN: N, uTX: TX, uMaat: new T.Vector2(N[0] * TX, N[1] * TY), uO: new T.Vector3(DOEL.x0, 0, -N[2] * h / 2), uH: h };
    this.g = this.g || {}; for (const k in zet) (this.g[k] = this.g[k] || {}).value = zet[k]; // zelfde objecten, zodat alle materialen meeveranderen
    const rt = f => new T.WebGLRenderTarget(N[0] * TX, N[1] * TY, { type: T.HalfFloatType, format: T.RGBAFormat, minFilter: f ?? T.LinearFilter, magFilter: f ?? T.LinearFilter, depthBuffer: false, generateMipmaps: false });
    for (const k of ['u', 'v', 'w', 'p', 'p2', 'd', 's', 'pm', 'pm2']) { this[k]?.dispose?.(); this[k] = rt(); }
    this.m = {}; const u = (o) => ({ ...this.g, ...o }), t = () => ({ value: null }), f = v => ({ value: v });
    const V4 = () => ({ value: Array.from({ length: MAXC }, () => new T.Vector4()) });
    const mk = (k, o) => this.m[k] = new T.RawShaderMaterial({ glslVersion: T.GLSL3, uniforms: u(o), vertexShader: 'in vec3 position; void main(){ gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: KOP + P[k], depthTest: false, depthWrite: false });
    mk('obstakel', { uAantal: f(0), uA: V4(), uB: V4(), uVA: V4(), uVB: V4(), uWiel: f([new T.Vector4(), new T.Vector4()]), uWv: f([new T.Vector4(), new T.Vector4()]) });
    mk('advectie', { uU: t(), uU0: f(this.U0), uDt: f(this.dt) }); mk('correctie', { uU: t(), uV: t(), uDt: f(this.dt) }); mk('rand', { uU: t(), uS: t(), uU0: f(this.U0), uT: f(0) });
    mk('divergentie', { uU: t(), uDt: f(this.dt) }); mk('druk', { uP: t(), uD: t() }); mk('projectie', { uU: t(), uP: t(), uS: t(), uDt: f(this.dt) }); mk('middel', { uP: t(), uM: t(), uK: f(.06) });
    Object.assign(this.rookMat.uniforms, this.g); Object.assign(this.stapMat.uniforms, this.g);
    this.rookMat.uniforms.uStap.value = 2 * this.dt * h; this.iter = naam === 'fijn' ? 22 : 18; this.vers = true; this.luisteraars?.forEach(l => l());
  }

  pas(k, doel, zet = {}) { const m = this.m[k]; for (const n in zet) m.uniforms[n].value = zet[n]; this.teken(m, doel); }
  teken(mat, doel) { this.quad.material = mat; this.r.setRenderTarget(doel); this.r.render(this.sc, this.cam); }

  setObstakels(lijst, wielen) { this.lijst = lijst; if (wielen) this.wielen = wielen; }

  stap() {
    const r = this.r, oud = r.getRenderTarget(), ac = r.autoClear, sh = r.shadowMap.autoUpdate; r.autoClear = false; r.shadowMap.autoUpdate = false; this.t++;
    const O = this.m.obstakel.uniforms, n = Math.min(MAXC, this.lijst.length); O.uAantal.value = n;
    for (let i = 0; i < n; i++) { const c = this.lijst[i], z = c.va, y = c.vb; O.uA.value[i].set(c.a.x, c.a.y, c.a.z, c.ra); O.uB.value[i].set(c.b.x, c.b.y, c.b.z, c.rb); O.uVA.value[i].set(z?.x || 0, z?.y || 0, z?.z || 0, c.kz || 1); O.uVB.value[i].set(y?.x || 0, y?.y || 0, y?.z || 0, c.dicht ?? 1); }
    this.wielen.forEach((w, i) => { O.uWiel.value[i].set(w.x, w.y, w.diepte + .028, Math.max(w.breedte, this.h * .8)); O.uWv.value[i].set(w.poreus, 1, 0, 0); });
    this.pas('obstakel', this.s);
    if (this.vers) { this.vers = false; for (const k of ['p', 'p2', 'pm', 'pm2']) { r.setRenderTarget(this[k]); r.setClearColor(0, 0); r.clear(); } this.vulU(); }
    this.pas('advectie', this.v, { uU: this.u.texture, uDt: this.dt }); this.pas('correctie', this.w, { uU: this.u.texture, uV: this.v.texture, uDt: this.dt });
    this.pas('rand', this.v, { uU: this.w.texture, uS: this.s.texture, uU0: this.U0, uT: this.t % 977 });
    this.pas('divergentie', this.d, { uU: this.v.texture, uDt: this.dt });
    for (let i = 0; i < this.iter; i++) { this.pas('druk', this.p2, { uP: this.p.texture, uD: this.d.texture }); [this.p, this.p2] = [this.p2, this.p]; }
    this.pas('projectie', this.u, { uU: this.v.texture, uP: this.p.texture, uS: this.s.texture, uDt: this.dt });
    this.pas('middel', this.pm2, { uP: this.p.texture, uM: this.pm.texture }); [this.pm, this.pm2] = [this.pm2, this.pm];
    // rook: elke rij is een leeftijd; alles schuift een rij op
    const q = this.stapMat.uniforms; q.uSt.value = this.r1.texture; q.uU.value = this.u.texture; q.uS.value = this.s.texture; q.uDtM.value = this.dt * this.h; this.teken(this.stapMat, this.r2); [this.r1, this.r2] = [this.r2, this.r1];
    this.rookMat.uniforms.uSt.value = this.r1.texture;
    r.setRenderTarget(oud); r.autoClear = ac; r.shadowMap.autoUpdate = sh;
  }
  vulU() { // begin met vrije aanstroming
    this.m.vul = this.m.vul || new T.RawShaderMaterial({ glslVersion: T.GLSL3, uniforms: { uU0: { value: this.U0 } }, vertexShader: 'in vec3 position; void main(){ gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'precision highp float; uniform vec3 uU0; out vec4 uit; void main(){ uit=vec4(uU0,0.); }', depthTest: false, depthWrite: false });
    this.teken(this.m.vul, this.u);
  }

  // ---------- rooklijnen ----------
  maakRook() {
    const { E, A } = this, rt = () => new T.WebGLRenderTarget(E, A, { type: T.FloatType, format: T.RGBAFormat, minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthBuffer: false });
    this.r1 = rt(); this.r2 = rt();
    this.zaad = new T.DataTexture(new Float32Array(E * 4), E, 1, T.RGBAFormat, T.FloatType); this.setKam('raster', 0);
    this.stapMat = new T.RawShaderMaterial({ glslVersion: T.GLSL3, depthTest: false, depthWrite: false, uniforms: { uSt: { value: null }, uU: { value: null }, uS: { value: null }, uZ: { value: this.zaad }, uDtM: { value: 0 } },
      vertexShader: 'in vec3 position; void main(){ gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: KOP + `uniform sampler2D uSt,uU,uS,uZ; uniform float uDtM; void main(){ ivec2 f=ivec2(gl_FragCoord.xy); if(f.y==0){ vec4 z=texelFetch(uZ,ivec2(f.x,0),0); uit=vec4(z.xyz,z.w>.5?1.:-1.); return; }
        vec4 s=texelFetch(uSt,f-ivec2(0,1),0); if(s.w<=0.){ uit=vec4(s.xyz,-1.); return; }
        vec3 u=mon(uU,naarRaster(s.xyz)).xyz; vec3 m=mon(uU,naarRaster(s.xyz+u*uDtM*.5)).xyz; vec3 p=s.xyz+m*uDtM; vec3 g=naarRaster(p); float d=mon(uS,g).w;
        bool weg=d>.85||g.x<1.||g.y<0.; p.y=max(p.y,.006); uit=vec4(p,weg?-1.:max(1e-4,length(m))); }` });
    const geo = new T.InstancedBufferGeometry(), v = [], ix = [];
    for (let j = 0; j < A; j++) { v.push(j, -1, 0, j, 1, 0); if (j < A - 1) { const a = j * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    geo.setAttribute('position', new T.Float32BufferAttribute(v, 3)); geo.setIndex(ix); geo.instanceCount = E;
    this.rookMat = new T.ShaderMaterial({ glslVersion: T.GLSL3, transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { uSt: { value: null }, uDik: { value: .0030 }, uSterk: { value: .5 }, uPx: { value: .001 }, uStap: { value: .07 } },
      vertexShader: `precision highp sampler2D; uniform sampler2D uSt; uniform float uDik,uPx,uStap; out float vS,vL,vV; out float vE; 
        vec4 st(int j){ return texelFetch(uSt,ivec2(gl_InstanceID,clamp(j,0,${A - 1})),0); }
        void main(){ int j=int(position.x); vec4 a=st(j-1),b=st(j),c=st(j+1); if(c.w<=0.) c=b; if(a.w<=0.) a=b; vS=b.w; vL=float(j)/${A - 1}.; vE=position.y;
          vec3 p=j>0&&c.w>0.? (a.xyz+2.*b.xyz+c.xyz)*.25 : b.xyz; vec4 mv=modelViewMatrix*vec4(p,1.); vec3 d=(modelViewMatrix*vec4(c.xyz-a.xyz,0.)).xyz; vec2 n=length(d.xy)>1e-5?normalize(vec2(-d.y,d.x)):vec2(0.,1.);
          float w=max(uDik*(1.+1.4*vL),-mv.z*uPx*.75); mv.xy+=n*position.y*w; float ln=length(c.xyz-a.xyz)/uStap; vV=(b.w<=0.||st(j+1).w<=0.)?0.:1.-smoothstep(1.25,1.9,ln); gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `in float vS,vL,vV,vE; uniform float uSterk; layout(location=0) out vec4 uit; 
        vec3 pal(float s){ vec3 a=vec3(1.,.28,.16),b=vec3(1.,.70,.42),c=vec3(.86,.93,.94),d=vec3(.22,.78,.92); return s<.55?mix(a,b,s/.55):s<1.?mix(b,c,(s-.55)/.45):mix(c,d,clamp((s-1.)/.32,0.,1.)); }
        void main(){ if(vV<.01||vS<=0.) discard; float e=1.-smoothstep(.35,1.,abs(vE)); float f=smoothstep(0.,.05,vL)*(1.-smoothstep(.55,1.,vL)); uit=vec4(pal(vS),vV*e*f*uSterk*mix(1.25,.7,smoothstep(.5,1.,vS))); if(uit.a<.004) discard; }` });
    this.rook = new T.Mesh(geo, this.rookMat); this.rook.frustumCulled = false; this.rook.renderOrder = 5;
  }
  setKam(soort, z) {
    const d = this.zaad.image.data, E = this.E, x = 1.42;
    if (soort === 'raster') { const nz = 9, ny = 46; for (let i = 0; i < E; i++) { const a = i % nz, b = Math.floor(i / nz); const zz = (a / (nz - 1) * 2 - 1); d.set([x, .05 + 1.55 * (b + .5 * (a % 2)) / ny, Math.sign(zz) * Math.abs(zz) ** 1.1 * .40 + .001, i < nz * ny ? 1 : 0], i * 4); } }
    else for (let i = 0; i < E; i++) { const n = 104, a = Math.floor(i / n), b = i % n; d.set([x, .03 + 1.62 * b / n, z + (a - 1.5) * .010, 1], i * 4); }
    this.zaad.needsUpdate = true;
  }

  // Drukverdeling als kleurlaag op een bestaand materiaal
  drukOp(mat, U) {
    const basis = mat.userData.basis;
    mat.onBeforeCompile = s => {
      basis?.(s); Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nout vec3 vWp; out vec3 vWn;').replace('#include <fog_vertex>', '#include <fog_vertex>\n{ vec4 wq=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwq=instanceMatrix*wq;\n#endif\nvWp=(modelMatrix*wq).xyz; vec3 wn=objectNormal;\n#ifdef USE_INSTANCING\nwn=mat3(instanceMatrix)*wn;\n#endif\nvWn=mat3(modelMatrix)*wn; }');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nin vec3 vWp; in vec3 vWn; uniform sampler2D uPm; uniform float uDrukMix;\n' + RASTER_GLSL + `
        vec3 drukKleur(float c){ vec3 a=vec3(.10,.34,.86),b=vec3(.30,.76,.90),n=vec3(.80,.82,.80),d=vec3(1.,.66,.28),e=vec3(.93,.16,.12); return c<0.?(c<-.45?mix(b,a,clamp((-c-.45)/.55,0.,1.)):mix(n,b,-c/.45)):(c<.4?mix(n,d,c/.4):mix(d,e,clamp((c-.4)/.5,0.,1.))); }`)
        .replace('#include <opaque_fragment>', `if(uDrukMix>.001){ vec3 nn=normalize(vWn); if(!gl_FrontFacing) nn=-nn; float cp=3.4*mon(uPm,naarRaster(vWp+nn*uH*1.15)).x; vec3 k=drukKleur(cp); k*=k; float li=.42+.58*clamp(dot(nn,normalize(vec3(.35,.8,.55)))*.5+.5,0.,1.); outgoingLight=mix(outgoingLight,k*li*.95+outgoingLight*.06,uDrukMix); }\n#include <opaque_fragment>`);
    };
    mat.customProgramCacheKey = () => 'druk' + (basis ? mat.uuid : ''); mat.needsUpdate = true;
  }
  drukUniforms() { this.dU = this.dU || { uPm: { value: null }, uDrukMix: { value: 0 } }; const f = () => Object.assign(this.dU, this.g); f(); return this.dU; }

  // Doorsnede door het snelheidsveld
  maakDoorsnede() {
    const mat = new T.ShaderMaterial({ glslVersion: T.GLSL3, transparent: true, side: T.DoubleSide, depthWrite: false, uniforms: { ...this.g, uU: { value: null } },
      vertexShader: 'out vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: `precision highp sampler2D; in vec3 vW; uniform sampler2D uU; layout(location=0) out vec4 uit;\n` + RASTER_GLSL + `
        vec3 pal(float s){ vec3 z=vec3(.86,.15,.12),a=vec3(1.,.28,.16),b=vec3(1.,.70,.42),c=vec3(.80,.90,.92),d=vec3(.16,.70,.90); return s<.25?mix(z,a,s/.25):s<.6?mix(a,b,(s-.25)/.35):s<1.?mix(b,c,(s-.6)/.4):mix(c,d,clamp((s-1.)/.3,0.,1.)); }
        void main(){ vec3 g=naarRaster(vW); vec3 n=vec3(uN); if(any(lessThan(g,vec3(1.)))||any(greaterThan(g,n-1.))) discard; float s=max(0.,-mon(uU,g).x); float a=smoothstep(.03,.22,abs(s-1.)); float lijn=abs(fract(s*8.)-.5); float rl=1.-smoothstep(0.,1.6,lijn/fwidth(s*8.)); 
          vec3 k=pal(s); uit=vec4(k*k*1.1+rl*.12*a,a*.62); if(uit.a<.01) discard; }` });
    const m = new T.Mesh(new T.PlaneGeometry(1.4, 1.95), mat); m.renderOrder = 4; m.frustumCulled = false; m.onBeforeRender = () => { Object.assign(mat.uniforms, this.g); mat.uniforms.uU.value = this.u.texture; };
    return m;
  }
}
