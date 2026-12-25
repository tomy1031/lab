// tools/blender/karts/pack.mjs — like tools/pack-glb.mjs, tuned for the karts: 8-bit normals, 0.4 mm positions, and a quality for each of the
// two pictures (the normal map also carries the baked shade and shows compression sooner).
//   node tools/blender/karts/pack.mjs in.glb out.glb [--q=86] [--qn=84]
import fs from 'node:fs';
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, weld, textureCompress, meshopt, inspect } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';

const [src, out, ...rest] = process.argv.slice(2);
if (!src || !out) { console.error('usage: node tools/blender/karts/pack.mjs in.glb out.glb [--q=86] [--qn=84]'); process.exit(2); }
const opt = Object.fromEntries(rest.map((a) => a.replace(/^--/, '').split('=')));
await MeshoptEncoder.ready;
const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder }).read(src);
const webp = (slots, quality) => textureCompress({ encoder: sharp, targetFormat: 'webp', slots, quality, effort: 80 });
await doc.transform(
  dedup(), prune({ keepLeaves: true, keepAttributes: false, keepExtras: true }), weld(),
  webp(/^baseColor/, Number(opt.q || 86)), webp(/^normal/, Number(opt.qn || 84)),
  meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizeNormal: 8, quantizePosition: 13, quantizeTexcoord: 12 }),
);
fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder }).write(out, doc);
const info = inspect(doc), tris = info.meshes.properties.reduce((a, m) => a + m.glPrimitives, 0);
console.log(`${path.basename(out)}: ${(fs.statSync(out).size / 1024).toFixed(0)} KB, ${tris} triangles in ${info.meshes.properties.length} meshes`);
