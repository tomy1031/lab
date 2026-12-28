// js/sky.js — the sky dome (a gradient that deepens as you climb), the sun, haze that thins with altitude,
// and a few soft clouds around you.
import * as THREE from 'three';
import { CloudBatch } from './clouds.js';

const WRAP = 60000; // m: the size of the repeating cloud field
export const SUN_DIR = new THREE.Vector3(-0.45, 0.62, 0.64).normalize(); // from the south-west, mid-afternoon

export class Sky {
  constructor(scene) {
    this.scene = scene;
    this.uniforms = {
      uZenith: { value: new THREE.Color(0x2f6fd0) },
      uHorizon: { value: new THREE.Color(0xc9def0) },
      uGround: { value: new THREE.Color(0x8aa2b4) },
      uSun: { value: SUN_DIR.clone() },
      uAlt: { value: 0 },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: false,
      fog: false,
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          gl_Position = p.xyww;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uZenith, uHorizon, uGround, uSun;
        uniform float uAlt;
        varying vec3 vDir;
        void main() {
          vec3 d = normalize(vDir);
          float h = d.y;
          // the horizon dips as you climb
          float dip = -min(0.12, uAlt / 120000.0);
          float t = clamp((h - dip) / 0.45, 0.0, 1.0);
          vec3 zen = mix(uZenith, vec3(0.05, 0.16, 0.42), clamp(uAlt / 25000.0, 0.0, 1.0));
          vec3 col = mix(uHorizon, zen, pow(t, 0.55));
          if (h < dip) col = mix(uHorizon, uGround, clamp((dip - h) / 0.2, 0.0, 1.0));
          float s = max(dot(d, normalize(uSun)), 0.0);
          col += vec3(1.0, 0.92, 0.75) * (pow(s, 900.0) * 3.0 + pow(s, 12.0) * 0.25);
          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1000, 32, 16), mat);
    this.dome.renderOrder = -10;
    this.dome.frustumCulled = false;
    scene.add(this.dome);
    scene.fog = new THREE.Fog(this.uniforms.uHorizon.value.clone(), 1000, 60000);
    this.clouds = this.makeClouds();
    scene.add(this.clouds.mesh);
  }

  makeClouds() {
    const list = [];
    for (let i = 0; i < 15; i++) {
      const x = (Math.random() - 0.5) * WRAP, z = (Math.random() - 0.5) * WRAP, y = 1900 + Math.random() * 2600, w = 1700 + Math.random() * 2300;
      list.push({ x, y, z, w, h: w * 0.62 });
      if (i % 2) list.push({ x: x + w * (0.45 + Math.random() * 0.3), y: y - w * 0.06, z: z + (Math.random() - 0.5) * w, w: w * 0.6, h: w * 0.36 });
    }
    return new CloudBatch(list, { wrap: WRAP, opacity: 0.92 });
  }

  // camera world position, height above the sea
  update(cam, dt, showClouds = true) {
    this.dome.position.copy(cam);
    const alt = Math.max(0, cam.y);
    this.uniforms.uAlt.value = alt;
    // haze: close in near the ground, far away from high up
    const f = this.scene.fog;
    f.far = Math.min(450000, 45000 + alt * 22);
    f.near = f.far * 0.04;
    // the cloud field repeats around you, so you never fly out of it; a slow drift
    this.clouds.mesh.visible = showClouds;
    this.clouds.uniforms.uDrift.value = (this.clouds.uniforms.uDrift.value + dt * 4) % WRAP;
    this.clouds.update(cam);
  }

  dispose() {
    this.dome.geometry.dispose();
    this.dome.material.dispose();
    this.dome.removeFromParent();
    this.clouds.dispose();
  }
}
