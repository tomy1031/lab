// engine/renderer.js — the WebGL renderer: quality levels, light from the course's own sky, post-processing
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Post, setGrade } from './post.js';

// pixel: how many pixels per CSS pixel at most · post: the passes of engine/post.js (null = draw straight to the screen)
export const QUALITY = {
  // vr: Quest-class headsets render two eyes at 72 Hz, so no post-processing and no shadow maps
  vr: { pixel: 1, shadows: false, shadowSize: 512, post: null },
  high: { pixel: 1.5, shadows: true, shadowSize: 2048, post: { samples: 4, levels: 6, shafts: true, ao: true, sharpen: 0.55 } },
  mid: { pixel: 1.0, shadows: true, shadowSize: 1024, post: { samples: 4, levels: 5, shafts: false, ao: false, sharpen: 0.45 } },
  low: { pixel: 0.75, shadows: false, shadowSize: 512, post: null },
};

export class Renderer {
  constructor(canvas, quality = 'high') {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false });
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.CustomToneMapping; // our own curve and grade: engine/post.js
    r.toneMappingExposure = 1;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap; // with our own filter: engine/post.js
    r.xr.enabled = true;
    r.info.autoReset = false; // count draw calls over the whole frame, post-processing passes included (render() resets)
    this.pmrem = new THREE.PMREMGenerator(r);
    this.roomEnv = null; // for scenes without a sky of their own
    this.skyEnv = null;
    this.scene = null; this.camera = null; this.postFx = null;
    // what the race asks the picture to do, 0..1 each frame (set by main.js): speed = rush of a boost, hit = a knock,
    // dark = lights out for a moment
    this.post = { speed: 0, hit: 0, dark: 0, time: 0 };
    this.setQuality(quality);
    addEventListener('resize', () => this.resize());
  }

  setQuality(q) {
    const hadShadows = this.q ? this.q.shadows : null;
    this.qname = QUALITY[q] ? q : 'high';
    this.q = QUALITY[this.qname];
    this.r.shadowMap.enabled = this.q.shadows;
    this.postFx?.dispose();
    this.postFx = this.q.post ? new Post(this.r, this.q.post) : null;
    this.applyLook();
    this.resize();
    // recompiling every shader stalls the screen for a moment: only do it when shadows are switched
    if (this.scene && hadShadows !== null && hadShadows !== this.q.shadows) {
      this.scene.traverse((o) => { if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; for (const m of ms) m.needsUpdate = true; } });
    }
    this.onQuality?.(this.q);
  }

  // scene.userData.look / .sky come from track/world.js; `bloom` (the old theme.bloom) only counts for scenes without a look
  setScene(scene, camera, bloom = null) {
    this.scene = scene; this.camera = camera;
    this.look = scene.userData.look?.picture || { bloom: bloom || undefined };
    this.applyLook();
    this.buildEnvironment();
    scene.userData.onSky = () => { if (this.scene === scene) this.buildEnvironment(); };
    this.resize();
  }

  applyLook() {
    if (!this.scene) return;
    const L = this.scene.userData.look;
    if (!L) setGrade();
    this.postFx?.setLook(this.look, L ? new THREE.Vector3(...L.sun.dir).normalize() : null);
  }

  // reflections and soft light all round come from the very sky you see (with a hotter sun, and ground below)
  buildEnvironment() {
    const sky = this.scene.userData.sky, r = this.r;
    let env;
    if (sky) {
      const s = new THREE.Scene(), mat = sky.userData.envMaterial();
      s.add(new THREE.Mesh(sky.geometry, mat));
      const tm = r.toneMapping, xr = r.xr.enabled;
      r.xr.enabled = false;
      const rt = this.pmrem.fromScene(s, 0, 1, 3000);
      r.xr.enabled = xr; r.toneMapping = tm;
      mat.dispose();
      this.skyEnv?.dispose();
      this.skyEnv = rt; env = rt.texture;
    } else {
      this.roomEnv ||= this.pmrem.fromScene(new RoomEnvironment(), 0.04);
      env = this.roomEnv.texture;
    }
    this.scene.environment = env;
  }

  resize() {
    if (this.r.xr.isPresenting) return; // the headset decides the size
    const w = innerWidth, h = innerHeight, px = Math.min(devicePixelRatio || 1, this.q.pixel);
    this.r.setPixelRatio(px);
    this.r.setSize(w, h, false);
    if (this.camera) { this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
    this.postFx?.setSize(Math.max(1, Math.floor(w * px)), Math.max(1, Math.floor(h * px)));
    this.onResize?.(h * px);
  }

  render() {
    if (!this.scene || !this.camera) return;
    this.r.info.reset();
    const viaPost = !!this.postFx && !this.r.xr.isPresenting;
    this.scene.userData.sky?.userData.output(!viaPost);
    if (viaPost) this.postFx.render(this.scene, this.camera, this.post);
    else this.r.render(this.scene, this.camera);
  }
}
