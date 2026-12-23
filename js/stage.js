// Studio: renderer, licht, vloer met rollende weg, rookkam, camera's en de meting van het frontale oppervlak.
import * as T from 'three';
import { OrbitControls } from '../vendor/OrbitControls.js';

export const STANDEN = {
  schuin: { naam: 'Schuin', p: [3.15, 1.42, 4.05], d: [-.12, .76, 0] }, zij: { naam: 'Zijkant', p: [.02, .92, 5.7], d: [.02, .80, 0] }, voor: { naam: 'Voorkant', p: [5.6, .98, .0], d: [0, .82, 0] },
  achter: { naam: 'Achterkant', p: [-4.3, 1.55, 2.6], d: [-.2, .76, 0] }, boven: { naam: 'Boven', p: [-.12, 6.2, .02], d: [-.10, .5, 0] },
};

// Camera's voor de renner zonder fiets
export const STAAND = {
  staand: { staandschuin: { naam: 'Schuin', p: [4.7, 1.25, 2.6], d: [0, .93, .04] }, staandvoor: { naam: 'Voorkant', p: [5.35, 1.0, 0], d: [0, .93, 0] }, staandzij: { naam: 'Zijkant', p: [0, 1.0, 5.35], d: [0, .93, 0] }, staandachter: { naam: 'Achterkant', p: [-5.2, 1.1, 1.2], d: [0, .93, 0] } },
  rij: { rij: { naam: 'Voorkant', p: [7.4, 1.1, 0], d: [0, .80, 0] }, rijschuin: { naam: 'Schuin', p: [6.2, 1.5, 4.2], d: [0, .80, 0] }, rijachter: { naam: 'Achterkant', p: [-7.4, 1.1, 0], d: [0, .80, 0] } },
};
const ALLES = { ...STANDEN, ...STAAND.staand, ...STAAND.rij };

export class Stage {
  constructor(doek) {
    const r = this.r = new T.WebGLRenderer({ canvas: doek, antialias: true, alpha: true, powerPreference: 'high-performance' }); this.doek = doek;
    r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.02; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.setClearColor('#000000', 0);
    const s = this.s = new T.Scene(); 
    this.cam = new T.PerspectiveCamera(25, 1, .1, 40); this.licht(); this.vloer(); this.kam(); this.meetlat();
    const o = this.o = new OrbitControls(this.cam, doek); o.enableDamping = true; o.dampingFactor = .08; o.minDistance = .9; o.maxDistance = 9; o.maxPolarAngle = Math.PI * .495; o.enablePan = true; o.addEventListener('start', () => { this.reis = null; this.opBeweeg?.(); });
    this.zetStand('schuin', true); this.marge = { l: 0, r: 0, o: 0, b: 0 };
  }

  licht() {
    const s = this.s, e = new T.Scene(), vlak = (w, h, x, y, z, i, c = '#ffffff') => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, .5, 0); e.add(m); };
    e.background = new T.Color('#0b0c0d'); const kamer = new T.Mesh(new T.SphereGeometry(12, 24, 16), new T.MeshBasicMaterial({ color: '#1b1e20', side: T.BackSide })); e.add(kamer);
    vlak(7, 1.6, 0, 6, 1.2, 9); vlak(6, 1.1, 1, 3.4, 5.4, 6.5, '#f3f8ff'); vlak(1.0, 5, 6, 2.2, 3, 5, '#eaf4ff'); vlak(.8, 5, -6, 2.2, 2.5, 4, '#fff2e4'); vlak(6, .6, 0, 3, -6, 5, '#e6f1ff'); vlak(9, 9, 0, -4, 0, .22);
    const g = new T.PMREMGenerator(this.r); s.environment = g.fromScene(e, .02).texture; s.environmentIntensity = .82; g.dispose();
    const k = this.zon = new T.DirectionalLight('#fff3e6', 3.5); k.position.set(1.9, 4.6, 2.9); k.target.position.set(0, .6, 0); k.castShadow = true; k.shadow.mapSize.set(2048, 2048); const c = k.shadow.camera; c.left = -1.6; c.right = 1.6; c.top = 1.6; c.bottom = -1.4; c.near = 1; c.far = 9; k.shadow.bias = -.0004; k.shadow.normalBias = .012; k.shadow.radius = 5;
    const t = new T.DirectionalLight('#bcd8ff', 1.1); t.position.set(-3, 2.4, -3.4); const h = new T.HemisphereLight('#dfe9f0', '#26211d', .30); s.add(k, k.target, t, h);
  }

  vloer() {
    const n = 1024, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), g = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); for (const [t, a] of [[0, .85], [.22, .62], [.45, .30], [.7, .08], [1, 0]]) g.addColorStop(t, `rgba(120,130,136,${a * .62})`); x.fillStyle = g; x.fillRect(0, 0, n, n);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const v = new T.Mesh(new T.CircleGeometry(8, 64), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); v.rotation.x = -Math.PI / 2; v.position.y = -.004; this.s.add(v);
    const sch = new T.Mesh(new T.PlaneGeometry(6, 5), new T.ShadowMaterial({ opacity: .55 })); sch.rotation.x = -Math.PI / 2; sch.position.y = .0015; sch.receiveShadow = true; this.s.add(sch);
    const b = document.createElement('canvas'); b.width = 256; b.height = 64; const y = b.getContext('2d'); y.fillStyle = '#26292b'; y.fillRect(0, 0, 256, 64); y.fillStyle = '#34383a'; for (let i = 0; i < 8; i++) y.fillRect(i * 32, 0, 1.5, 64); y.fillStyle = '#5b6164'; y.fillRect(0, 0, 3, 64); y.fillRect(0, 0, 256, 1.2); y.fillRect(0, 62.8, 256, 1.2);
    const bt = this.bandTex = new T.CanvasTexture(b); bt.wrapS = T.RepeatWrapping; bt.repeat.set(4.6, 1); bt.anisotropy = 8; bt.colorSpace = T.SRGBColorSpace; const m = new T.MeshStandardMaterial({ map: bt, roughness: .82, metalness: .1, transparent: true, alphaMap: this.uitloop() }), w = new T.Mesh(new T.PlaneGeometry(4.6, .62), m); w.rotation.x = -Math.PI / 2; w.position.set(0, .0006, 0); w.receiveShadow = true; this.s.add(w); this.weg = w;
  }
  meetlat() { // lengte-aflezing naast de staande renner
    const c = document.createElement('canvas'); c.width = 160; c.height = 2200; const x = c.getContext('2d'); x.font = '600 34px "Saira Semi Condensed", sans-serif'; x.textBaseline = 'middle'; x.fillStyle = '#c9d0d2'; for (let cm = 0; cm <= 210; cm++) { const y = 2150 - cm * 10, l = cm % 10 === 0 ? 46 : cm % 5 === 0 ? 28 : 14; x.globalAlpha = cm % 10 === 0 ? .95 : .5; x.fillRect(0, y - 1, l, cm % 10 === 0 ? 3 : 2); if (cm % 10 === 0 && cm) x.fillText(String(cm), 58, y); }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; const m = this.lat = new T.Mesh(new T.PlaneGeometry(.16, 2.2), new T.MeshBasicMaterial({ map: t, transparent: true, opacity: .8, depthWrite: false })); m.geometry.translate(.08, 1.05, 0); m.visible = false; this.s.add(m);
  }
  schaduw(r) { const c = this.zon.shadow.camera; if (c.right === r) return; c.left = -r; c.right = r; c.updateProjectionMatrix(); }
  uitloop() { const c = document.createElement('canvas'); c.width = 256; c.height = 4; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 256, 0); g.addColorStop(0, '#000'); g.addColorStop(.16, '#fff'); g.addColorStop(.84, '#fff'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 256, 4); const t = new T.CanvasTexture(c); return t; }

  kam() { // rookkam: dunne vleugelvormige staanders met sproeiers
    const m = new T.MeshStandardMaterial({ color: '#7b8387', roughness: .35, metalness: .85 }), g = new T.CylinderGeometry(.0032, .0032, 1.70, 10); g.scale(3.2, 1, 1); this.staanders = new T.InstancedMesh(g, m, 9); this.staanders.frustumCulled = false; this.kamGroep = new T.Group(); this.kamGroep.add(this.staanders); this.s.add(this.kamGroep); this.zetKam('raster', 0);
  }
  zetKam(soort, z) { const M = new T.Matrix4(), n = soort === 'raster' ? 9 : 1; for (let i = 0; i < n; i++) { const a = i / 8 * 2 - 1; M.makeTranslation(1.455, .86, soort === 'raster' ? Math.sign(a) * Math.abs(a) ** 1.1 * .40 : z); this.staanders.setMatrixAt(i, M); } this.staanders.count = n; this.staanders.instanceMatrix.needsUpdate = true; }

  zetStand(id, direct) { const d = ALLES[id]; const p = new T.Vector3(...d.p), t = new T.Vector3(...d.d); this.stand = id; if (direct || matchMedia('(prefers-reduced-motion:reduce)').matches) { this.cam.position.copy(p); this.o ? this.o.target.copy(t) : 0; this.reis = null; this.o?.update(); } else this.reis = { p0: this.cam.position.clone(), t0: this.o.target.clone(), p1: p, t1: t, k: 0 }; }

  maat() {
    const b = this.doek.parentElement.getBoundingClientRect(), w = Math.max(2, Math.round(b.width)), h = Math.max(2, Math.round(b.height)); if (w === this.bw && h === this.bh && this._dpr === this.dpr) return; this.bw = w; this.bh = h; this._dpr = this.dpr;
    this.r.setPixelRatio(this.dpr || Math.min(devicePixelRatio, 1.75)); this.r.setSize(w, h, false); this.kader();
  }
  kader() { // midden van het beeld naar het vrije vlak tussen de panelen schuiven
    const { l, r, o, b } = this.marge, w = this.bw, h = this.bh, vw = Math.max(200, w - l - r), vh = Math.max(200, h - o - b), a = vw / vh; this.cam.aspect = w / h; const basis = this.basis || 25, nodig = this.nodig || 1.36; let f = a < nodig ? 2 * Math.atan(Math.tan(basis * Math.PI / 360) * nodig / a) * 180 / Math.PI : basis; f = 2 * Math.atan(Math.tan(f * Math.PI / 360) * h / vh) * 180 / Math.PI; this.cam.fov = f;
    this.cam.setViewOffset(w, h, (r - l) / 2, (b - o) / 2, w, h); this.cam.updateProjectionMatrix(); this.pxPerM = 2 * Math.tan(f * Math.PI / 360) / h;
  }

  teken(dt) {
    this.maat(); if (this.reis) { const q = this.reis; q.k = Math.min(1, q.k + dt / .9); const e = q.k < .5 ? 4 * q.k ** 3 : 1 - (-2 * q.k + 2) ** 3 / 2; const a = q.p0.clone().sub(q.t0), b = q.p1.clone().sub(q.t1), sa = new T.Spherical().setFromVector3(a), sb = new T.Spherical().setFromVector3(b); let dth = sb.theta - sa.theta; dth = Math.atan2(Math.sin(dth), Math.cos(dth)); const sp = new T.Spherical(sa.radius + (sb.radius - sa.radius) * e, sa.phi + (sb.phi - sa.phi) * e, sa.theta + dth * e); this.o.target.lerpVectors(q.t0, q.t1, e); this.cam.position.setFromSpherical(sp).add(this.o.target); this.cam.lookAt(this.o.target); if (q.k >= 1) { this.reis = null; } }
    else this.o.update(); this.r.setRenderTarget(null); this.r.info.render.frame++; this.r.render(this.s, this.cam);
  }

  // Frontaal oppervlak: orthografische opname van voren, pixels tellen. Geeft m2 en het beeld.
  meetVoor(renner, fiets) {
    const W = 300, H = 624, bw = 1.02, bh = 2.1216, r = this.r; this.mt = this.mt || new T.WebGLRenderTarget(W, H, { depthBuffer: true }); this.mc = this.mc || Object.assign(new T.OrthographicCamera(-bw / 2, bw / 2, bh, 0, .1, 8)); this.mc.position.set(4, 0, 0); this.mc.up.set(0, 1, 0); this.mc.lookAt(0, 0, 0); this.mc.position.y = .0; this.mc.updateMatrixWorld();
    this.ms = this.ms || new T.Scene(); this.mm = this.mm || [new T.MeshBasicMaterial({ color: '#ff0000', side: T.DoubleSide, toneMapped: false, fog: false }), new T.MeshBasicMaterial({ color: '#00ff00', side: T.DoubleSide, toneMapped: false, fog: false })];
    const px = this.mp = this.mp || new Uint8Array(W * H * 4), ac = r.autoClear, cc = r.getClearColor(new T.Color()).clone(), ca = r.getClearAlpha(), sh = r.shadowMap.autoUpdate; r.info.render.frame++; r.shadowMap.autoUpdate = false; r.setRenderTarget(this.mt); r.setClearColor(0, 0); r.clear(); r.autoClear = false;
    const ze = (o, m) => { const z = o.visible; o.visible = true; this.ms.children = [o]; this.ms.overrideMaterial = m; r.render(this.ms, this.mc); o.visible = z; };
    ze(renner, this.mm[0]); r.readRenderTargetPixels(this.mt, 0, 0, W, H, px); let a = 0; for (let i = 0; i < px.length; i += 4) if (px[i] > 127) a++;
    let b = 0; if (fiets) { ze(fiets, this.mm[1]); r.readRenderTargetPixels(this.mt, 0, 0, W, H, px); for (let i = 0; i < px.length; i += 4) if (px[i] > 127 || px[i + 1] > 127) b++; }
    this.ms.children = []; r.setRenderTarget(null); r.autoClear = ac; r.setClearColor(cc, ca); r.shadowMap.autoUpdate = sh; const m2 = bw * bh / (W * H); return { renner: a * m2, totaal: b * m2, W, H, px };
  }
}
