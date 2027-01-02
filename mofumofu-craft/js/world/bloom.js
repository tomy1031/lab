// js/world/bloom.js — Lightweight zero-dependency Three.js Radiant Pastel Bloom & Dreamy Glow Pass.
// Reproduces the luminous sunlit halo, cotton-candy highlight bloom & warm pastel vibrancy of bg.jpg!
import * as THREE from 'three';

const FULLSCREEN_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const BRIGHT_FRAG = `
  uniform sampler2D tDiffuse;
  uniform float uThreshold;
  varying vec2 vUv;
  void main() {
    vec4 c = texture2D(tDiffuse, vUv);
    float lum = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
    float soft = smoothstep(uThreshold - 0.1, uThreshold + 0.16, lum);
    // Warm sunlit golden-pearl highlight bloom (never tints the blue sky pink!)
    vec3 bloomCol = c.rgb * soft * vec3(1.03, 1.02, 1.0);
    gl_FragColor = vec4(bloomCol, 1.0);
  }
`;

const BLUR_FRAG = `
  uniform sampler2D tDiffuse;
  uniform vec2 uDir;
  varying vec2 vUv;
  void main() {
    vec4 sum = texture2D(tDiffuse, vUv) * 0.227027;
    sum += texture2D(tDiffuse, vUv + uDir * 1.384615) * 0.316216;
    sum += texture2D(tDiffuse, vUv - uDir * 1.384615) * 0.316216;
    sum += texture2D(tDiffuse, vUv + uDir * 3.230769) * 0.070270;
    sum += texture2D(tDiffuse, vUv - uDir * 3.230769) * 0.070270;
    gl_FragColor = sum;
  }
`;

const COMPOSITE_FRAG = `
  uniform sampler2D tScene;
  uniform sampler2D tBloom;
  uniform float uBloomStrength;
  uniform float uSaturation;
  uniform float uExposure;
  varying vec2 vUv;

  vec3 acesFilm(vec3 x) {
    float a = 2.51;
    float b = 0.03;
    float c = 2.43;
    float d = 0.59;
    float e = 0.14;
    return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
  }

  void main() {
    vec3 base = texture2D(tScene, vUv).rgb;
    vec3 bloom = texture2D(tBloom, vUv).rgb;
    vec3 col = (base + bloom * uBloomStrength) * uExposure;

    // Gentle sunlit upper-right corner glow matching bg.jpg sunbeams
    float sunWash = smoothstep(0.55, 1.35, vUv.x * 0.65 + vUv.y * 0.72);
    col += vec3(1.0, 0.98, 0.92) * sunWash * 0.04;

    // Filmic tone mapping + sRGB gamma encoding + crisp storybook contrast
    col = acesFilm(col);
    col = pow(col, vec3(1.0 / 2.15));

    // Vibrant sunlit pastel saturation (matches bg.jpg's juicy grass, sakura & azure sky!)
    float luma = dot(col, vec3(0.299, 0.587, 0.114));
    col = mix(vec3(luma), col, uSaturation);

    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
  }
`;

export class PastelBloomComposer {
  constructor(renderer, width = null, height = null) {
    this.renderer = renderer;
    this.enabled = true;
    this.bloomStrength = 0.25;

    const sz = renderer.getSize(new THREE.Vector2());
    const dpr = renderer.getPixelRatio();
    const w = Math.max(2, Math.floor((width || sz.x || window.innerWidth || 1280) * dpr));
    const h = Math.max(2, Math.floor((height || sz.y || window.innerHeight || 720) * dpr));

    const supportsHalfFloat = renderer.capabilities.isWebGL2 &&
      (renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float'));
    const rtType = supportsHalfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType;
    const opts = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, type: rtType };
    this.sceneRT = new THREE.WebGLRenderTarget(w, h, { ...opts, depthBuffer: true });
    const bw = Math.max(64, Math.floor(w / 4));
    const bh = Math.max(64, Math.floor(h / 4));
    this.bloomA = new THREE.WebGLRenderTarget(bw, bh, opts);
    this.bloomB = new THREE.WebGLRenderTarget(bw, bh, opts);

    this.orthoCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const quadGeo = new THREE.PlaneGeometry(2, 2);

    this.brightMat = new THREE.ShaderMaterial({
      uniforms: { tDiffuse: { value: null }, uThreshold: { value: 0.84 } },
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: BRIGHT_FRAG,
      depthTest: false,
      depthWrite: false,
    });
    this.blurMat = new THREE.ShaderMaterial({
      uniforms: { tDiffuse: { value: null }, uDir: { value: new THREE.Vector2(1 / bw, 0) } },
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: BLUR_FRAG,
      depthTest: false,
      depthWrite: false,
    });
    this.compMat = new THREE.ShaderMaterial({
      uniforms: {
        tScene: { value: this.sceneRT.texture },
        tBloom: { value: this.bloomA.texture },
        uBloomStrength: { value: 0.34 },
        uSaturation: { value: 1.34 },
        uExposure: { value: 0.98 },
      },
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: COMPOSITE_FRAG,
      depthTest: false,
      depthWrite: false,
    });

    this.quad = new THREE.Mesh(quadGeo, this.compMat);
    this.postScene = new THREE.Scene();
    this.postScene.add(this.quad);

    this._bw = bw;
    this._bh = bh;
  }

  setSize(width, height) {
    const dpr = this.renderer.getPixelRatio();
    const w = Math.max(2, Math.floor(width * dpr));
    const h = Math.max(2, Math.floor(height * dpr));
    this.sceneRT.setSize(w, h);
    this._bw = Math.max(64, Math.floor(w / 4));
    this._bh = Math.max(64, Math.floor(h / 4));
    this.bloomA.setSize(this._bw, this._bh);
    this.bloomB.setSize(this._bw, this._bh);
  }

  render(scene, camera) {
    // WebXR stereo renders directly for full native VR frame rate
    if (!this.enabled || this.renderer.xr.isPresenting) {
      this.renderer.render(scene, camera);
      return;
    }

    const r = this.renderer;
    // 1. Render main 3D scene to linear offscreen target
    r.setRenderTarget(this.sceneRT);
    r.clear();
    r.render(scene, camera);

    // 2. Extract bright sunlit / lantern / starlight highlights
    this.quad.material = this.brightMat;
    this.brightMat.uniforms.tDiffuse.value = this.sceneRT.texture;
    r.setRenderTarget(this.bloomA);
    r.render(this.postScene, this.orthoCam);

    // 3. Two-pass separable Gaussian blur (wide dreamy cotton-candy halo!)
    this.quad.material = this.blurMat;
    for (let pass = 0; pass < 2; pass++) {
      const spread = pass === 0 ? 1.5 : 2.8;
      this.blurMat.uniforms.tDiffuse.value = this.bloomA.texture;
      this.blurMat.uniforms.uDir.value.set(spread / this._bw, 0);
      r.setRenderTarget(this.bloomB);
      r.render(this.postScene, this.orthoCam);

      this.blurMat.uniforms.tDiffuse.value = this.bloomB.texture;
      this.blurMat.uniforms.uDir.value.set(0, spread / this._bh);
      r.setRenderTarget(this.bloomA);
      r.render(this.postScene, this.orthoCam);
    }

    // 4. Composite final sunlit pastel glow onto screen
    this.quad.material = this.compMat;
    this.compMat.uniforms.tScene.value = this.sceneRT.texture;
    this.compMat.uniforms.tBloom.value = this.bloomA.texture;
    r.setRenderTarget(null);
    r.render(this.postScene, this.orthoCam);
  }
}
