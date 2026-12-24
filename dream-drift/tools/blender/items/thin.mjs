// tools/blender/items/thin.mjs — fewer triangles for the game, seen by the same eyes: meshoptimizer's simplifier with
// normals, colours and surface values as guides, so colour borders and silhouettes stay where they are.
//   node thin.mjs in.glb out.glb '{"rocket":1800,…}'   (triangles per mesh; meshes not named stay as they are)
import { NodeIO } from '@gltf-transform/core';
import { MeshoptSimplifier } from 'meshoptimizer';
const [src, out, json] = process.argv.slice(2), want = JSON.parse(json);
await MeshoptSimplifier.ready;
MeshoptSimplifier.useExperimentalFeatures = true;
const io = new NodeIO(), doc = await io.read(src), buf = doc.getRoot().listBuffers()[0];
for (const mesh of doc.getRoot().listMeshes()) {
  const n = want[mesh.getName()], p = mesh.listPrimitives()[0], idx = new Uint32Array(p.getIndices().getArray());
  if (!n || idx.length / 3 <= n) continue;
  const pos = new Float32Array(p.getAttribute('POSITION').getArray()), nor = p.getAttribute('NORMAL').getArray(), col = p.getAttribute('COLOR_0').getArray(), pbr = p.getAttribute('_PBR').getArray();
  const V = pos.length / 3, A = 10, at = new Float32Array(V * A);
  for (let i = 0; i < V; i++) { at.set(nor.subarray(i * 3, i * 3 + 3), i * A); at.set(col.subarray(i * 4, i * 4 + 3), i * A + 3); at.set(pbr.subarray(i * 4, i * 4 + 4), i * A + 6); }
  const w = [0.35, 0.35, 0.35, 1, 1, 1, 0.5, 0.5, 0.5, 0.2];
  const [res, err] = MeshoptSimplifier.simplifyWithAttributes(idx, pos, 3, at, A, w, null, n * 3, 0.2, []);
  // only the vertices still in use
  const map = new Map(), order = [], ni = new Uint32Array(res.length);
  res.forEach((v, i) => { let m = map.get(v); if (m === undefined) { m = order.length; map.set(v, m); order.push(v); } ni[i] = m; });
  for (const s of p.listSemantics()) {
    const a = p.getAttribute(s), k = a.getElementSize(), src = a.getArray(), dst = new Float32Array(order.length * k);
    order.forEach((v, i) => { for (let j = 0; j < k; j++) dst[i * k + j] = src[v * k + j]; });
    p.setAttribute(s, doc.createAccessor().setType(a.getType()).setArray(dst).setBuffer(buf));
  }
  p.setIndices(doc.createAccessor().setType('SCALAR').setArray(ni).setBuffer(buf));
  console.log(mesh.getName().padEnd(14), idx.length / 3, '→', res.length / 3, 'error', err.toFixed(4));
}
await io.write(out, doc);
