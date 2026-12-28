// js/matrixEnv.js — The Construct: serene minimalist architectural void (luminous pearl-white / deep cosmos night)
// Zero noisy green rain — only pure spatial clarity, hairline horizon grid, subtle depth motes, and smooth polarity shifts.
import * as THREE from 'three';

const FLOOR_VERT = /* glsl */ `
uniform vec4 uGravity;
uniform float uInversion;
varying vec3 vWorld;
varying float vDepth;
void main() {
  vec3 p = position;
  vec4 wp = modelMatrix * vec4(p, 1.0);
  float depth = 0.0;
  if (uGravity.w > 0.001) {
    float r = length(wp.xz - uGravity.xz);
    depth = -(uGravity.w * 2.6) / (r * r + 0.65);
    wp.y += max(depth, -4.2);
  }
  // Subtle conformal sphere bend during Noos inversion
  if (uInversion > 0.001) {
    float r2 = dot(wp.xz, wp.xz);
    wp.y += uInversion * min(5.5, r2 * 0.045);
  }
  vWorld = wp.xyz;
  vDepth = depth;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const FLOOR_FRAG = /* glsl */ `
uniform float uSimTime;
uniform float uDark;
uniform float uContract;
uniform float uTransition;
uniform vec3 uAccent;
varying vec3 vWorld;
varying float vDepth;

void main() {
  vec2 coord = vWorld.xz;
  coord.y /= max(0.14, uContract);
  float dist = length(vWorld.xz);
  float fade = smoothstep(32.0, 1.5, dist);

  // Ultra-fine architectural hairline grid
  vec2 g1 = abs(fract(coord * 1.0 - 0.5) - 0.5) / fwidth(coord * 1.0);
  float fine = 1.0 - min(min(g1.x, g1.y), 1.0);
  vec2 g2 = abs(fract(coord * 0.25 - 0.5) - 0.5) / fwidth(coord * 0.25);
  float major = 1.0 - min(min(g2.x, g2.y), 1.0);

  // Subtle spatial pulse ripple on transition or gentle breath
  float pulse = smoothstep(0.18, 0.0, abs(fract(dist * 0.14 - uSimTime * 0.16) - 0.5));
  float tWave = uTransition * smoothstep(2.4, 0.0, abs(dist - (1.0 - uTransition) * 16.0));

  vec3 lightLine = mix(vec3(0.58, 0.64, 0.72), uAccent, 0.28 + tWave * 0.6);
  vec3 darkLine  = mix(vec3(0.18, 0.34, 0.52), uAccent, 0.55 + tWave * 0.45);
  vec3 lineCol = mix(lightLine, darkLine, uDark);

  // Warm crimson accent deep in gravity well
  float gravGlow = smoothstep(-0.35, -2.8, vDepth);
  lineCol = mix(lineCol, vec3(0.92, 0.26, 0.24), gravGlow * 0.7);

  float alpha = (fine * 0.16 + major * 0.36 + pulse * 0.07 + tWave * 0.45 + gravGlow * 0.28) * fade;
  gl_FragColor = vec4(lineCol, clamp(alpha, 0.0, 0.85));
}
`;

const SKY_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const SKY_FRAG = /* glsl */ `
uniform float uDark;
uniform float uDoppler;
uniform vec3 uDopplerDir;
uniform vec3 uSkyHorizon;
uniform vec3 uSkyZenith;
varying vec3 vDir;

void main() {
  float h = clamp(vDir.y * 0.5 + 0.5, 0.0, 1.0);
  // Crisp alabaster Construct gradient (light) vs serene obsidian-indigo cosmos (dark)
  vec3 lightCol = mix(uSkyHorizon, uSkyZenith, pow(h, 0.75));
  vec3 darkCol  = mix(vec3(0.03, 0.05, 0.10), vec3(0.01, 0.015, 0.035), pow(h, 0.8));
  vec3 col = mix(lightCol, darkCol, uDark);

  // sky colour when running near light speed: bluer ahead, redder and darker behind (a tint, not a spectrum)
  if (abs(uDoppler) > 0.01) {
    float ahead = dot(normalize(vDir), uDopplerDir) * sign(uDoppler);
    float fwd = smoothstep(0.0, 0.9, ahead);
    float bwd = smoothstep(0.0, 0.9, -ahead);
    col = mix(col, vec3(0.62, 0.80, 1.0), fwd * abs(uDoppler) * 0.75);
    col = mix(col, vec3(0.30, 0.09, 0.08), bwd * abs(uDoppler) * 0.8);
  }
  gl_FragColor = vec4(col, 1.0);
}
`;

export class ConstructEnvironment {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    scene.add(this.group);

    this.bgColor = new THREE.Color('#edf1f6');
    this.darkColor = new THREE.Color('#050914');
    scene.background = this.bgColor.clone();
    this.fog = new THREE.FogExp2('#edf1f6', 0.022);
    scene.fog = this.fog;

    // Clean gallery studio lighting
    this.hemi = new THREE.HemisphereLight('#ffffff', '#c8d4e3', 1.15);
    this.keyLight = new THREE.DirectionalLight('#fffbf2', 1.25);
    this.keyLight.position.set(5, 11, 6);
    this.rimLight = new THREE.DirectionalLight('#8ec5fc', 0.55);
    this.rimLight.position.set(-6, 4, -7);
    scene.add(this.hemi, this.keyLight, this.rimLight);

    this.simTime = 0;
    this.realTime = 0;

    this.state = {
      timeScale: 1.0,
      darkTarget: 0.0, // 0 = bright white Construct, 1 = deep obsidian cosmos
      dark: 0.0,
      doppler: 0.0,
      dopplerDir: new THREE.Vector3(0, 0, -1),
      contract: 1.0,
      gravityCenter: new THREE.Vector3(0, 1.4, -3.0),
      gravityStrength: 0.0,
      inversion: 0.0,
      floorVisible: true,
      transition: 0.0,
      accent: new THREE.Color('#0284c7'),
      skyHorizon: new THREE.Color('#f4f7fa'),
      skyZenith: new THREE.Color('#dce6f2'),
    };

    this._buildSky();
    this._buildFloor();
    this._buildMotes();
  }

  _buildSky() {
    this.skyUniforms = {
      uDark: { value: 0 },
      uDoppler: { value: 0 },
      uDopplerDir: { value: this.state.dopplerDir },
      uSkyHorizon: { value: this.state.skyHorizon.clone() },
      uSkyZenith: { value: this.state.skyZenith.clone() },
    };
    const mat = new THREE.ShaderMaterial({
      vertexShader: SKY_VERT,
      fragmentShader: SKY_FRAG,
      uniforms: this.skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(85, 32, 20), mat);
    this.sky.frustumCulled = false;
    this.group.add(this.sky);
  }

  _buildFloor() {
    const geom = new THREE.PlaneGeometry(68, 68, 96, 96);
    geom.rotateX(-Math.PI / 2);
    this.floorUniforms = {
      uSimTime: { value: 0 },
      uDark: { value: 0 },
      uContract: { value: 1 },
      uTransition: { value: 0 },
      uGravity: { value: new THREE.Vector4(0, 0, -3.0, 0) },
      uInversion: { value: 0 },
      uAccent: { value: new THREE.Color('#0284c7') },
    };
    const mat = new THREE.ShaderMaterial({
      vertexShader: FLOOR_VERT,
      fragmentShader: FLOOR_FRAG,
      uniforms: this.floorUniforms,
      transparent: true,
      depthWrite: false,
    });
    this.floorMesh = new THREE.Mesh(geom, mat);
    this.floorMesh.position.y = 0;
    this.group.add(this.floorMesh);
  }

  _buildMotes() {
    // Minimal sparse floating dust pearls to give gentle stereoscopic depth in VR without visual noise
    const N = 160;
    const pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const r = 2.2 + Math.random() * 14;
      const a = Math.random() * Math.PI * 2;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = 0.3 + Math.random() * 6.5;
      pos[i * 3 + 2] = Math.sin(a) * r;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.motesMat = new THREE.PointsMaterial({
      color: '#64748b',
      size: 0.032,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    });
    this.motes = new THREE.Points(g, this.motesMat);
    this.group.add(this.motes);
  }

  triggerTransition() {
    this.state.transition = 1.0;
  }

  resetPhysics() {
    this.state.timeScale = 1.0;
    this.state.darkTarget = 0.0;
    this.state.doppler = 0.0;
    this.state.contract = 1.0;
    this.state.gravityStrength = 0.0;
    this.state.inversion = 0.0;
    this.state.floorVisible = true;
    this.state.accent.set('#0284c7');
    this.state.skyHorizon.set('#f4f7fa');
    this.state.skyZenith.set('#dbe5f0');
  }

  update(dt) {
    this.realTime += dt;
    this.simTime += dt * this.state.timeScale;
    this.state.transition = Math.max(0, this.state.transition - dt * 1.6);
    this.state.dark = THREE.MathUtils.lerp(this.state.dark, this.state.darkTarget, Math.min(1, dt * 3.8));

    const d = this.state.dark;
    this.skyUniforms.uDark.value = d;
    this.skyUniforms.uDoppler.value = this.state.doppler;
    this.skyUniforms.uSkyHorizon.value.copy(this.state.skyHorizon);
    this.skyUniforms.uSkyZenith.value.copy(this.state.skyZenith);

    const curBg = this.state.skyHorizon.clone().lerp(this.darkColor, d);
    this.scene.background.copy(curBg);
    this.fog.color.copy(curBg);
    this.fog.density = THREE.MathUtils.lerp(0.02, 0.018, d);

    this.hemi.intensity = THREE.MathUtils.lerp(1.2, 0.55, d);
    this.keyLight.intensity = THREE.MathUtils.lerp(1.25, 0.95, d);

    this.floorMesh.visible = this.state.floorVisible;
    const fu = this.floorUniforms;
    fu.uSimTime.value = this.simTime;
    fu.uDark.value = d;
    fu.uContract.value = this.state.contract;
    fu.uTransition.value = this.state.transition;
    fu.uGravity.value.set(
      this.state.gravityCenter.x,
      0,
      this.state.gravityCenter.z,
      this.state.gravityStrength
    );
    fu.uInversion.value = this.state.inversion;
    fu.uAccent.value.copy(this.state.accent);

    this.motesMat.color.set(d > 0.5 ? '#94d2ff' : '#64748b');
    this.motesMat.opacity = THREE.MathUtils.lerp(0.28, 0.45, d);
    this.motes.rotation.y += dt * 0.012 * this.state.timeScale;
  }
}
