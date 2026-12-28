// js/hand.js — your hands in VR: warm knitted gloves whose fingers close when you squeeze.
// Built in WebXR grip space for the right hand (-y: where the fingers point, +x: the back of the hand,
// -z: the thumb's side); the left one is its mirror image.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const WOOL = '#f1dcc0', SHADE = '#d9b993', CUFF = '#c4553d', BUTTON = '#f0c060', SLEEVE = '#4a4f8c';
function part(g, color, m) {
  if (m) g.applyMatrix4(m);
  const n = g.attributes.position.count, c = new THREE.Color(color), a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  g.deleteAttribute('uv');
  return g;
}
const at = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
const FINGERS = [[-0.031, 0.036, 0.029], [-0.0105, 0.041, 0.032], [0.0105, 0.038, 0.03], [0.031, 0.03, 0.024]]; // z, first and second bone
let shared = null;
function geometries() {
  if (shared) return shared;
  const palm = [
    part(new THREE.SphereGeometry(1, 14, 10), WOOL, at(0, -0.006, 0, 0, 0, 0, 0.0185, 0.05, 0.043)),
    part(new THREE.SphereGeometry(1, 10, 8), SHADE, at(-0.009, 0.012, -0.022, 0, 0, 0, 0.016, 0.03, 0.02)),
    part(new THREE.CapsuleGeometry(0.0115, 0.036, 3, 8), WOOL, at(-0.014, -0.012, -0.05, -0.75, 0, -0.3)),
    part(new THREE.CylinderGeometry(0.0315, 0.0335, 0.026, 14, 1, true), CUFF, at(0.002, 0.05, 0, 0, 0, 0, 0.8, 1, 1)),
    part(new THREE.TorusGeometry(0.0325, 0.0055, 6, 16), WOOL, at(0.002, 0.063, 0, Math.PI / 2, 0, 0, 0.8, 1, 1)),
    part(new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), SLEEVE, at(0.002, 0.06, 0, 0, 0, 0, 0.025, 0.075, 0.031)), // the sleeve, rounded off
    part(new THREE.SphereGeometry(0.0065, 8, 6), BUTTON, at(0.0275, 0.05, 0)),
  ];
  const f1 = [], f2 = [];
  for (const [z, a, b] of FINGERS) {
    f1.push(part(new THREE.CapsuleGeometry(0.0108, a, 3, 8), WOOL, at(0, -a / 2, z)));
    f2.push(part(new THREE.CapsuleGeometry(0.0098, b, 3, 8), WOOL, at(0, -b / 2 - (a - 0.037), z)));
  }
  shared = { palm: mergeGeometries(palm), f1: mergeGeometries(f1), f2: mergeGeometries(f2), mat: new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x2c1a12 }) };
  return shared;
}
export class Hand {
  constructor(side) {
    const { palm, f1, f2, mat } = geometries();
    this.group = new THREE.Group();
    this.group.position.x = side === 'left' ? -0.012 : 0.012;
    this.group.scale.x = side === 'left' ? -1 : 1;
    this.f1 = new THREE.Mesh(f1, mat); this.f1.position.set(0.004, -0.045, 0);
    this.f2 = new THREE.Mesh(f2, mat); this.f2.position.y = -0.037;
    this.f1.add(this.f2);
    this.group.add(new THREE.Mesh(palm, mat), this.f1);
    this.curl = 0.3;
  }
  setSide(side) { const s = side === 'left' ? -1 : 1; this.group.scale.x = s; this.group.position.x = 0.012 * s; }
  update(dt, want) {
    this.curl += (want - this.curl) * Math.min(1, dt * 16);
    this.f1.rotation.z = -this.curl * 1.35; this.f2.rotation.z = -this.curl * 1.5;
  }
}
