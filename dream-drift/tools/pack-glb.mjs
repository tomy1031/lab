#!/usr/bin/env node
// tools/pack-glb.mjs — make a GLB small for the web: duplicate and unused data out, vertices welded, attributes
// quantized, meshes compressed with meshopt (engine/assets.js has the decoder) and textures as webp.
//   node tools/pack-glb.mjs in.glb out.glb [--tex=1024] [--q=85] [--keep=name,…] [--ratio=0.4] [--error=0.01]
// --tex: longest side of a texture; --q: webp quality; --ratio: simplify to this share of the triangles (for a
// far-away version); node names, empties, skins, morph targets and extras are kept.
import fs from 'node:fs';
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, weld, simplify, textureCompress, meshopt, resample, inspect } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';

const [src, out, ...rest] = process.argv.slice(2);
if (!src || !out) { console.error('usage: node tools/pack-glb.mjs in.glb out.glb [--tex=1024] [--q=85] [--ratio=1]'); process.exit(2); }
const opt = Object.fromEntries(rest.map((a) => a.replace(/^--/, '').split('=')));
const tex = Number(opt.tex || 1024), q = Number(opt.q || 85), ratio = Number(opt.ratio || 1), error = Number(opt.error || 0.01);
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(src);
await doc.transform(
  dedup(),
  resample(),
  prune({ keepLeaves: true, keepAttributes: false, keepExtras: true }), // empties mark places (exhausts, wheels): keep them
  weld(),
  ...(ratio < 1 ? [simplify({ simplifier: MeshoptSimplifier, ratio, error })] : []),
  textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [tex, tex], quality: q }),
  meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
);
fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
await io.write(out, doc);
const info = inspect(doc);
const tris = info.meshes.properties.reduce((a, m) => a + m.glPrimitives, 0);
console.log(`${out}: ${(fs.statSync(out).size / 1024).toFixed(0)} KB (was ${(fs.statSync(src).size / 1024).toFixed(0)}), ${tris} triangles, ${info.meshes.properties.length} meshes, ${info.materials.properties.length} materials, ${info.textures.properties.map((t) => t.resolution).join(' ') || 'no textures'}`);
