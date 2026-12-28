// world/pack.js — many little coloured meshes → one mesh with the colours baked into the vertices. A goat of fifteen
// boxes and cones is fifteen draw calls per eye in a headset; packed it is one.
import * as THREE from 'three';

export const PAINT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 });

/** every mesh below root (that filter lets through) as one non-indexed geometry in root's own space */
export function packGeometry(root, filter = () => true) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert(), m = new THREE.Matrix4(), P = [], N = [], C = [];
  root.traverse((o) => {
    if (!o.isMesh || !filter(o)) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(m.multiplyMatrices(inv, o.matrixWorld));
    if (o.material.flatShading || !g.attributes.normal) g.computeVertexNormals();
    const c = o.material.color, vc = o.material.vertexColors && g.attributes.color, n = g.attributes.position.count;
    for (const v of g.attributes.position.array) P.push(v);
    for (const v of g.attributes.normal.array) N.push(v);
    for (let i = 0; i < n; i++) if (vc) C.push(vc.getX(i) * c.r, vc.getY(i) * c.g, vc.getZ(i) * c.b); else C.push(c.r, c.g, c.b);
    g.dispose();
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  return g;
}

/** the meshes below root that filter lets through are replaced by one packed mesh (added to root) */
export function packMeshes(root, filter = () => true, material = PAINT) {
  const gone = []; root.traverse((o) => { if (o.isMesh && filter(o)) gone.push(o); });
  if (!gone.length) return null;
  const mesh = new THREE.Mesh(packGeometry(root, filter), material);
  mesh.castShadow = gone.some((o) => o.castShadow); mesh.receiveShadow = gone.some((o) => o.receiveShadow);
  for (const o of gone) o.parent.remove(o);
  root.add(mesh);
  return mesh;
}
