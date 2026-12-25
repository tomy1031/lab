#!/usr/bin/env node
// pack.mjs in.glb out.glb — tools/pack-glb.mjs for buildings: no textures, hard faces, tens of metres. Places to 1/4096 of the
// size, normals to 8 bits, colours to 5 bits a channel, triangles in the order that packs best: a quarter smaller.
import fs from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { dedup, prune, quantize, reorder, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

const [src, out] = process.argv.slice(2); await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder }), doc = await io.read(src);
for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) { const c = p.getAttribute('COLOR_0'); if (!c) continue; const v = []; for (let i = 0; i < c.getCount(); i++) { c.getElement(i, v); for (let k = 0; k < 3; k++) v[k] = Math.round(v[k] * 32) / 32; if (v.length > 3) v[3] = 1; c.setElement(i, v); } }
await doc.transform(dedup(), prune({ keepLeaves: true, keepAttributes: false, keepExtras: true }), weld(), reorder({ encoder: MeshoptEncoder, target: 'size' }), quantize({ quantizePosition: 12, quantizeNormal: 8, quantizeColor: 8 }));
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
fs.writeFileSync(out, await io.writeBinary(doc)); const n = (f) => Math.round(fs.statSync(f).size / 1024); console.log(`${out}: ${n(out)} KB (was ${n(src)})`);
