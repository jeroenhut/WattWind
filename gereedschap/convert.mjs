// STL -> compacte GLB per model, met decimatie en harde randen
import fs from 'fs'; import path from 'path';
import { Document, NodeIO } from '@gltf-transform/core'; import { KHRMeshQuantization } from '@gltf-transform/extensions'; import { quantize } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer'; await MeshoptSimplifier.ready;
const SRC = '/home/claude/cad-export', DST = '/home/claude/app/assets';
function stl(f) { const b = fs.readFileSync(f), n = b.readUInt32LE(80), p = new Float32Array(n * 9); for (let i = 0; i < n; i++) for (let k = 0; k < 9; k++) p[i * 9 + k] = b.readFloatLE(84 + i * 50 + 12 + k * 4); return p; }
function weld(p, tol = 0.002) { const m = new Map(), v = [], ix = new Uint32Array(p.length / 3); for (let i = 0; i < p.length; i += 3) { const k = Math.round(p[i] / tol) + ',' + Math.round(p[i + 1] / tol) + ',' + Math.round(p[i + 2] / tol); let j = m.get(k); if (j === undefined) { j = v.length / 3; m.set(k, j); v.push(p[i], p[i + 1], p[i + 2]); } ix[i / 3] = j; } return [new Float32Array(v), ix.filter((_, i) => { const t = i - i % 3; return ix[t] !== ix[t + 1] && ix[t + 1] !== ix[t + 2] && ix[t] !== ix[t + 2]; })]; }
function crease(v, ix, deg) { // splits punten bij scherpe hoeken
  const nT = ix.length / 3, fn = new Float32Array(nT * 3), adj = Array.from({ length: v.length / 3 }, () => []);
  for (let t = 0; t < nT; t++) { const [a, b, c] = [ix[t * 3] * 3, ix[t * 3 + 1] * 3, ix[t * 3 + 2] * 3]; const e = [0, 1, 2].map(k => v[b + k] - v[a + k]), f = [0, 1, 2].map(k => v[c + k] - v[a + k]); fn[t * 3] = e[1] * f[2] - e[2] * f[1]; fn[t * 3 + 1] = e[2] * f[0] - e[0] * f[2]; fn[t * 3 + 2] = e[0] * f[1] - e[1] * f[0]; for (let k = 0; k < 3; k++) adj[ix[t * 3 + k]].push(t); }
  const cos = Math.cos(deg * Math.PI / 180), out = [], nor = [], idx = new Uint32Array(ix.length), len = t => Math.hypot(fn[t * 3], fn[t * 3 + 1], fn[t * 3 + 2]) || 1e-9;
  for (let i = 0; i < adj.length; i++) { const gr = []; for (const t of adj[i]) { let g = gr.find(g => g.some(s => (fn[t * 3] * fn[s * 3] + fn[t * 3 + 1] * fn[s * 3 + 1] + fn[t * 3 + 2] * fn[s * 3 + 2]) / len(t) / len(s) > cos)); g ? g.push(t) : gr.push([t]); }
    for (const g of gr) { const n = [0, 0, 0]; for (const t of g) for (let k = 0; k < 3; k++) n[k] += fn[t * 3 + k]; const l = Math.hypot(...n) || 1; const j = out.length / 3; out.push(v[i * 3], v[i * 3 + 1], v[i * 3 + 2]); nor.push(n[0] / l, n[1] / l, n[2] / l); for (const t of g) for (let k = 0; k < 3; k++) if (ix[t * 3 + k] === i) idx[t * 3 + k] = j; } }
  return [new Float32Array(out), new Float32Array(nor), idx];
}
const cfg = { frame: [42000, 50], fork: [14000, 50], cockpit: [12000, 45], tape: [6000, 45], levers: [9000, 45], leverblades: [2400, 45], seatpost: [2600, 45], clamp: [1600, 40], saddle: [7000, 50], crank: [9000, 40], chainrings: [9000, 35], cassette: [12000, 35], rd: [9000, 38], fd: [2600, 38], caliper_front: [2600, 38], caliper_rear: [2600, 38], rotor: [4200, 35], rotor_rear: [4200, 35], chain: [9000, 40], pedal: [2400, 38], hub_front: [2400, 35], hub_rear: [2800, 35] };
const io = new NodeIO().registerExtensions([KHRMeshQuantization]);
const licht = { frame: [20000, 50], fork: [7000, 50], cockpit: [8000, 45], tape: [4200, 45], levers: [5000, 45], leverblades: [1800, 45], seatpost: [2200, 45], clamp: [1200, 40], pads: [2600, 45] };
for (const g of process.argv.slice(2).length ? process.argv.slice(2) : ['agree', 'attain', 'common']) { if (!['agree', 'attain', 'common'].includes(g)) Object.assign(cfg, licht);
  const doc = new Document(), buf = doc.createBuffer(), sc = doc.createScene(g); let any = false;
  for (const f of fs.existsSync(`${SRC}/${g}`) ? fs.readdirSync(`${SRC}/${g}`) : []) { const k = path.basename(f, '.stl'); if (!f.endsWith('.stl') || !cfg[k]) continue; any = true;
    let [v, ix] = weld(stl(`${SRC}/${g}/${f}`)); const t0 = ix.length / 3; const doel = cfg[k][0] * 3;
    if (ix.length > doel) { const [s, err] = MeshoptSimplifier.simplify(ix, v, 3, doel, .004, []); ix = s; [v, ix] = weld(Float32Array.from(ix, (_, i) => 0) && (() => { const p = new Float32Array(ix.length * 3); ix.forEach((j, i) => { p[i * 3] = v[j * 3]; p[i * 3 + 1] = v[j * 3 + 1]; p[i * 3 + 2] = v[j * 3 + 2]; }); return p; })()); }
    const [p, n, idx] = crease(v, ix, cfg[k][1]);
    // CAD (x voor, y links, z omhoog, mm) -> app (x voor, y omhoog, z rechts, m)
    const A = a => { const o = new Float32Array(a.length); for (let i = 0; i < a.length; i += 3) { o[i] = a[i]; o[i + 1] = a[i + 2]; o[i + 2] = -a[i + 1]; } return o; };
    const P = A(p).map(x => x / 1000), N = A(n);
    const pr = doc.createPrimitive().setIndices(doc.createAccessor().setType('SCALAR').setArray(P.length / 3 < 65536 ? Uint16Array.from(idx) : idx).setBuffer(buf)).setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(P).setBuffer(buf)).setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(N).setBuffer(buf));
    sc.addChild(doc.createNode(k).setMesh(doc.createMesh(k).addPrimitive(pr))); console.log(g, k, t0, '->', idx.length / 3, 'punten', P.length / 3);
  }
  if (!any) continue; doc.createExtension(KHRMeshQuantization).setRequired(true); await doc.transform(quantize({ quantizePosition: 15, quantizeNormal: 10 }));
  const glb = await io.writeBinary(doc); fs.writeFileSync(`${DST}/${g}.glb.txt`, Buffer.from(glb).toString('base64')); console.log(g, (glb.length / 1024).toFixed(0), 'kB');
}
