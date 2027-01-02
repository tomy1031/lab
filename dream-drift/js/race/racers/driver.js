// race/racers/driver.js — one racer's body in one kart: the model from assets/racers/<id>.glb, its skeleton, its own
// materials and face. What it does is anim.js; the numbers about it (seat, chains, face, motion style) come with the
// GLB (tools/blender/racers/<id>.py → m.extras).
//
//   buildDriver(c, seat) → D: { group, bones, rest, data, M, face, setLod(0|1), look({…}), … }
// Every bone rests without a rotation, in the kart's axes: +x the racer's left, +y up, +z forward.
import * as THREE from 'three';
import { cloneModel, model, has } from '../../engine/assets.js';
import { racerMaterials, setLook } from './mats.js';
import { makeFace } from './face.js';

export const driverFile = (id) => `racers/${id}.glb`;
export const hasDriver = (id) => has(driverFile(id));

const SPHERE = new THREE.Sphere(new THREE.Vector3(0, 0.55, 0), 1.9); // generous: arms, hair and hats swing about

export function buildDriver(c, seat) {
  const file = driverFile(c.id), gltf = model(file), scene = cloneModel(file);
  const rigNode = scene.getObjectByName('rig'), data = rigNode.userData.racer || {};
  const M = racerMaterials(gltf, data), face = makeFace(M.src.face, data, { kinds: M.kinds, look: M.look });
  M.face = face ? face.mat : null;
  const bones = {}, meshes = {};
  rigNode.traverse((o) => { if (o !== rigNode) bones[o.name] = o; });
  scene.traverse((o) => { if (o.isMesh) meshes[o.name] = o; });
  // where each bone rests, from its parent and from the hips
  const rest = {}, at = {};
  for (const [n, b] of Object.entries(bones)) {
    rest[n] = b.position.clone();
    const p = new THREE.Vector3(); for (let o = b; o && o !== rigNode; o = o.parent) p.add(o.position); at[n] = p;
  }
  for (const [role, m] of Object.entries(meshes)) {
    m.material = role === 'body_far' ? M.far : role === 'glass' ? M.glass : role === 'fluff' ? M.fluff : role === 'face' ? M.face || M.body : M.body;
    m.boundingSphere = SPHERE.clone(); // (three.js would skin every vertex on the CPU to find it)
    m.castShadow = role === 'body' || role === 'body_far' || role === 'face';
    if (role === 'glass' || role === 'fluff') m.renderOrder = 3;
  }
  if (meshes.body_far) meshes.body_far.visible = false;
  for (const n of ['openL', 'openR']) if (bones[n]) bones[n].scale.setScalar(0.0001);

  const group = new THREE.Group(); group.name = 'driver';
  const place = new THREE.Group(); group.add(place); place.add(scene); // place = the hip point on this kart's seat
  const D = { c, group, place, scene, bones, rest, at, data, M, face, meshes, lod: 0, seat: null };
  D.setSeat = (s) => { D.seat = s; place.position.copy(s.hips); if (data.offset) place.position.add(new THREE.Vector3(...data.offset)); };
  D.setSeat(seat);
  D.setLod = (l) => {
    l = l ? 1 : 0; if (l === D.lod || !meshes.body_far) return; D.lod = l;
    meshes.body.visible = !l; meshes.body_far.visible = !!l;
  };
  D.look = (o) => { setLook(M, o, performance.now() / 1000); };
  D.dispose = () => { for (const m of [M.body, M.far, M.face, M.glass, M.fluff]) m?.dispose(); face?.dispose?.(); scene.traverse((o) => o.skeleton?.dispose()); };
  return D;
}
