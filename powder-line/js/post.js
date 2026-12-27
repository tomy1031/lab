// js/post.js — the last step of the picture on a PC or phone (a headset draws straight to its lenses):
// the scene goes to a texture, then to the screen with a radial blur while you boost, darker corners, and,
// if you choose it, the look of a mid-1990s console: 240 lines, big pixels, 15-bit colour with a dither.
import * as THREE from 'three';

export class Post {
  constructor(renderer) {
    this.r = renderer;
    this.retro = false;
    this.rush = 0;
    this.white = 0;
    this.rt = null;
    this.u = { tex: { value: null }, size: { value: new THREE.Vector2(1, 1) }, retro: { value: 0 }, rush: { value: 0 }, vig: { value: 0.3 }, t: { value: 0 } };
    this.scene = new THREE.Scene();
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, uniforms: this.u,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `uniform sampler2D tex; uniform vec2 size; uniform float retro, rush, vig, t; varying vec2 vUv;
        float bayer(vec2 p){ int x = int(mod(p.x, 4.0)), y = int(mod(p.y, 4.0)); int i = x + y * 4;
          float m[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0); return m[i] / 16.0 - 0.47; }
        float hash(float n){ return fract(sin(n * 91.7) * 43758.5); }
        void main(){
          vec2 uv = vUv, d = uv - vec2(0.5, 0.46);
          vec3 c = texture2D(tex, uv).rgb;
          float r = length(d * vec2(size.x / size.y, 1.0));
          if (rush > 0.01) {
            float k = rush * 0.055 * smoothstep(0.18, 0.85, r);
            for (int i = 1; i < 6; i++) c += texture2D(tex, uv - d * k * float(i) * 0.5).rgb;
            c /= 6.0;
            float a = atan(d.y, d.x), ray = hash(floor(a * 38.0) + floor(t * 24.0) * 7.0);
            c += vec3(0.8, 0.95, 1.1) * step(0.86, ray) * smoothstep(0.42, 0.95, r) * rush * 0.45;
          }
          c *= 1.0 - vig * smoothstep(0.45, 1.15, r);
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          if (retro > 0.5) gl_FragColor.rgb = floor(clamp(gl_FragColor.rgb + bayer(floor(vUv * size)) / 31.0, 0.0, 1.0) * 31.0 + 0.5) / 31.0;
        }`,
    }));
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }

  setRetro(on) { if (this.retro === on) return; this.retro = on; this.free(); }
  free() { this.rt?.dispose(); this.rt = null; }

  render(scene, camera, dt, t) {
    const r = this.r, s = r.getDrawingBufferSize(this._s || (this._s = new THREE.Vector2()));
    const h = this.retro ? Math.min(300, Math.max(240, Math.round(s.y / Math.max(2, Math.round(s.y / 270))))) : s.y, w = Math.max(2, Math.round((h * s.x) / s.y));
    if (!this.rt || this.rt.width !== w || this.rt.height !== h) {
      this.free();
      this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: this.retro ? 0 : 4, minFilter: this.retro ? THREE.NearestFilter : THREE.LinearFilter, magFilter: this.retro ? THREE.NearestFilter : THREE.LinearFilter });
    }
    const u = this.u;
    u.tex.value = this.rt.texture; u.size.value.set(w, h); u.retro.value = this.retro ? 1 : 0; u.rush.value = this.rush; u.t.value = t;
    r.setRenderTarget(this.rt);
    r.render(scene, camera);
    r.setRenderTarget(null);
    r.render(this.scene, this.cam);
  }
}
