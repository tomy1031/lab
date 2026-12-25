// pack.mjs — our GLBs small for the web: quantized, reordered, meshopt (like battambang/pack.mjs, but the alpha of _COL stays: it names
// the moving part).   node tools/blender/courses/candy/pack.mjs raw.glb assets/courses/candy/x.glb [12]
import fs from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';

const [src, out, st = 8] = process.argv.slice(2), step = +st; // step: colours are rounded to multiples of it
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder }), doc = await io.read(src);
for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) { const a = p.getAttribute('_COL'), v = a.getArray().slice(); for (let i = 0; i < v.length; i++) if (i % 4 < 3) v[i] = Math.min(255, Math.round(v[i] / step) * step); a.setArray(v); }
await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'high', quantizePosition: 12, quantizeNormal: 8 }));
await io.write(out, doc);
console.log(`${out}: ${(fs.statSync(out).size / 1024).toFixed(0)} KB (was ${(fs.statSync(src).size / 1024).toFixed(0)})`);
