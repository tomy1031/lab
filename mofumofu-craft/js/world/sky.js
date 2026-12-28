// js/world/sky.js — Luminous pastel sky dome (Day / Sunset / Starlight Night) with sun halo,
// soft real-time shadows, smooth pastel rainbow, billowing pink/cream cloud sea, detailed hot-air balloon,
// distant fairy castle island with glowing sky halo (02_浮遊島の村.jpg), waterfalls & drifting sakura petals.
import * as THREE from 'three';
import { buildWaterfalls } from './fx.js';
import { plushKit } from './plush.js';

const TIME_PRESETS = {
  day: {
    zenith: new THREE.Color('#5686E8'),
    horizon: new THREE.Color('#A4D0FF'),
    bottom: new THREE.Color('#F0EEFF'),
    fog: new THREE.Color('#C0DEFF'),
    sunColor: new THREE.Color('#FFF7DF'),
    sunIntensity: 2.45,
    hemiSky: new THREE.Color('#9EDBFF'),
    hemiGround: new THREE.Color('#E8DCFA'),
    hemiIntensity: 1.12,
    starsOpacity: 0.0,
    rainbowOpacity: 0.84,
    haloOpacity: 0.95,
    sunbeamOpacity: 0.34,
    sparkleOpacity: 0.92,
  },
  sunset: {
    zenith: new THREE.Color('#6F76D8'),
    horizon: new THREE.Color('#FFBDD8'),
    bottom: new THREE.Color('#FFE5B4'),
    fog: new THREE.Color('#FFD4E2'),
    sunColor: new THREE.Color('#FFCA88'),
    sunIntensity: 1.52,
    hemiSky: new THREE.Color('#FFD0E8'),
    hemiGround: new THREE.Color('#CCAEEB'),
    hemiIntensity: 1.12,
    starsOpacity: 0.42,
    rainbowOpacity: 0.34,
    haloOpacity: 0.95,
    sunbeamOpacity: 0.18,
    sparkleOpacity: 0.9,
  },
  night: {
    zenith: new THREE.Color('#242766'),
    horizon: new THREE.Color('#645AA6'),
    bottom: new THREE.Color('#3E3B7D'),
    fog: new THREE.Color('#534B92'),
    sunColor: new THREE.Color('#D6E8FF'),
    sunIntensity: 0.85,
    hemiSky: new THREE.Color('#9E98F0'),
    hemiGround: new THREE.Color('#6E5EA0'),
    hemiIntensity: 0.92,
    starsOpacity: 1.0,
    rainbowOpacity: 0.12,
    haloOpacity: 0.55,
    sunbeamOpacity: 0.04,
    sparkleOpacity: 1.0,
  },
};

function makeGlowSpriteTexture(innerColor, midColor) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, innerColor);
  g.addColorStop(0.35, midColor);
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeStarGlintTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 52);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.28, 'rgba(255,248,216,0.75)');
  g.addColorStop(1, 'rgba(255,240,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(64, 12); ctx.quadraticCurveTo(66, 62, 116, 64);
  ctx.quadraticCurveTo(66, 66, 64, 116); ctx.quadraticCurveTo(62, 66, 12, 64);
  ctx.quadraticCurveTo(62, 62, 64, 12);
  ctx.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class SkyEnvironment {
  constructor(scene, { onSunMoved = null } = {}) {
    this.scene = scene;
    this.kit = plushKit();
    this.onSunMoved = onSunMoved; // the shadow map covers another place now: draw it again
    this.timeMode = 'day';
    this._t = 0;

    // 1. Radiant Pastel Sunlight + Rosy-Lavender Bounce Lighting (matches bg.jpg!)
    this.hemi = new THREE.HemisphereLight(0x9edbff, 0xe8dcfa, 1.12);
    scene.add(this.hemi);

    this.sun = new THREE.DirectionalLight(0xfff7df, 2.45);
    this.sun.position.set(28, 44, 18);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.width = 2048;
    this.sun.shadow.mapSize.height = 2048;
    this.sun.shadow.camera.near = 6;
    this.sun.shadow.camera.far = 130;
    const d = 34;
    this.sun.shadow.camera.left = -d;
    this.sun.shadow.camera.right = d;
    this.sun.shadow.camera.top = d;
    this.sun.shadow.camera.bottom = -d;
    this.sun.shadow.bias = -0.0007;
    this.sun.shadow.normalBias = 0.04;
    scene.add(this.sun);
    scene.add(this.sun.target);

    // Gentle pastel lavender-pink rim fill light so shadow sides stay bright and soft
    this.fill = new THREE.DirectionalLight(0xffdff0, 0.55);
    this.fill.position.set(-26, 20, -24);
    scene.add(this.fill);

    // Crisp airy sky mist spanning the 16-island sky archipelago (keeps distant colors vivid!)
    scene.fog = new THREE.FogExp2(0xa8dcff, 0.0024);

    // 2. Radiant Cerulean Sky Dome Shader (matches bg.jpg azure gradient!)
    this.skyUniforms = {
      uZenith: { value: TIME_PRESETS.day.zenith.clone() },
      uHorizon: { value: TIME_PRESETS.day.horizon.clone() },
      uBottom: { value: TIME_PRESETS.day.bottom.clone() },
      uSunDir: { value: new THREE.Vector3(28, 44, 18).normalize() },
    };
    const skyGeo = new THREE.SphereGeometry(320, 32, 20);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: this.skyUniforms,
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uZenith;
        uniform vec3 uHorizon;
        uniform vec3 uBottom;
        uniform vec3 uSunDir;
        varying vec3 vDir;
        void main() {
          float h = vDir.y;
          vec3 col = h >= 0.0
            ? mix(uHorizon, uZenith, pow(clamp(h, 0.0, 1.0), 0.58))
            : mix(uHorizon, uBottom, pow(clamp(-h * 2.2, 0.0, 1.0), 0.62));
          float sunDot = max(dot(normalize(vDir), uSunDir), 0.0);
          col += vec3(1.0, 0.97, 0.88) * pow(sunDot, 9.0) * 0.36;
          col += vec3(0.92, 0.97, 1.0) * pow(1.0 - abs(h), 4.5) * 0.10;
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    scene.add(new THREE.Mesh(skyGeo, skyMat));

    // Glowing Sun Halo Sprite (upper-right golden warmth like bg.jpg!)
    const sunTex = makeGlowSpriteTexture('rgba(255,255,248,1)', 'rgba(255,235,186,0.55)');
    this.sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: sunTex,
      transparent: true,
      opacity: 0.95,
      fog: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }));
    this.sunHalo.position.set(66, 54, -92);
    this.sunHalo.scale.set(78, 78, 1);
    scene.add(this.sunHalo);

    // 3. Stars, Pastel Rainbow, Diagonal Sunbeams, Sky Sparkles, Clouds, Twin Hot-Air Balloons & Waterfalls
    this._starTex = makeStarGlintTexture();
    this._buildStars();
    this._buildRainbow();
    this._buildSunbeams();
    this._buildSkySparkles();
    this.driftingClouds = [];
    this._cm = new THREE.Matrix4();
    this._buildClouds();
    this.balloon = this.kit.bake(this._buildBalloon(), { cast: false });
    this.balloon.position.set(17, 13.5, -16);
    scene.add(this.balloon);
    this.balloonLeft = new THREE.Mesh(this.balloon.geometry, this.kit.material);
    this.balloonLeft.scale.setScalar(0.74);
    this.balloonLeft.position.set(-22, 14.5, -24);
    scene.add(this.balloonLeft);
    this._buildDistantIslands();

    this._buildSakuraPetals();
    this.setTimeOfDay('day', true);
  }

  _buildStars() {
    const count = 320;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(0.12 + Math.random() * 0.88);
      const r = 170;
      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.cos(phi);
      pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.starsMat = new THREE.PointsMaterial({
      color: 0xfff8cc,
      map: this._starTex,
      size: 4.8,
      transparent: true,
      opacity: 0,
      fog: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.stars = new THREE.Points(geo, this.starsMat);
    this.scene.add(this.stars);
  }

  _buildRainbow() {
    const bands = ['#FFAEC4', '#FFD6A2', '#FFF4AE', '#B6F2C8', '#9CD7FF', '#D1BCFF'];
    const pos = [], col = [], index = [], c = new THREE.Color(), n = 64;
    bands.forEach((hex, b) => {
      c.set(hex);
      const o = pos.length / 3, r = 64.7 - b * 1.4;
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI, cx = Math.cos(a), sy = Math.sin(a);
        pos.push(cx * r, sy * r, 0, cx * (r - 1.42), sy * (r - 1.42), 0);
        const lift = Math.min(1, Math.min(i, n - i) / 9); // both feet melt into the clouds
        for (let k = 0; k < 2; k++) col.push(c.r, c.g, c.b, lift);
        if (i < n) { const p = o + i * 2; index.push(p, p + 1, p + 2, p + 1, p + 3, p + 2); }
      }
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
    geo.setIndex(index);
    this.rainbowMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.52, fog: false, depthWrite: false, side: THREE.DoubleSide });
    const bow = new THREE.Mesh(geo, this.rainbowMat);
    bow.position.set(6, -1, -76);
    bow.rotation.y = -0.18;
    this.scene.add(bow);
  }

  _buildSunbeams() {
    // Diagonal radiant golden-white sunbeams streaming from upper-right sky (signature bg.jpg glow!)
    const c = document.createElement('canvas');
    c.width = 128; c.height = 256;
    const ctx = c.getContext('2d');
    const gx = ctx.createLinearGradient(0, 0, 128, 0);
    gx.addColorStop(0, 'rgba(255,250,224,0)');
    gx.addColorStop(0.5, 'rgba(255,252,235,0.92)');
    gx.addColorStop(1, 'rgba(255,250,224,0)');
    ctx.fillStyle = gx;
    ctx.fillRect(0, 0, 128, 256);
    const gy = ctx.createLinearGradient(0, 0, 0, 256);
    gy.addColorStop(0, 'rgba(255,255,255,1)');
    gy.addColorStop(0.75, 'rgba(255,255,255,0.35)');
    gy.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.globalCompositeOperation = 'destination-in';
    ctx.fillStyle = gy;
    ctx.fillRect(0, 0, 128, 256);
    const beamTex = new THREE.CanvasTexture(c);
    beamTex.colorSpace = THREE.SRGBColorSpace;

    this.sunbeamMat = new THREE.MeshBasicMaterial({
      map: beamTex, transparent: true, opacity: 0.24, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    });
    const pos = [], uv = [], index = [], v = new THREE.Vector3(), e = new THREE.Euler(), q = new THREE.Quaternion();
    const specs = [
      [34, 24, -22, 13, 62, -0.58],
      [44, 26, -34, 16, 70, -0.54],
      [24, 22, -46, 11, 56, -0.62],
      [54, 25, -16, 14, 60, -0.52],
    ];
    for (const [bx, by, bz, bw, bh, rz] of specs) {
      const o = pos.length / 3;
      q.setFromEuler(e.set(0.12, -0.22, rz));
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        v.set((x * bw) / 2, (y * bh) / 2, 0).applyQuaternion(q);
        pos.push(v.x + bx, v.y + by, v.z + bz);
        uv.push((x + 1) / 2, (y + 1) / 2);
      }
      index.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(index);
    this.scene.add(new THREE.Mesh(geo, this.sunbeamMat));
  }

  _buildSkySparkles() {
    // Twinkling daytime sky star-glints (just like bg.jpg's magical sparkling sky!)
    const count = 160;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 18 + Math.random() * 125;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = 8 + Math.random() * 44;
      pos[i * 3 + 2] = Math.sin(a) * r - 12;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.sparkleMat = new THREE.PointsMaterial({
      size: 1.9,
      map: this._starTex,
      color: '#FFFDF5',
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      fog: false,
      blending: THREE.AdditiveBlending,
    });
    this.sparkles = new THREE.Points(geo, this.sparkleMat);
    this.scene.add(this.sparkles);
  }

  _makeCloudCluster(scale = 1, tint = 0xffffff) {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({
      color: tint,
      roughness: 0.9,
      emissive: new THREE.Color('#F4EEFF'),
      emissiveIntensity: 0.36,
    });
    const puffGeo = new THREE.SphereGeometry(1, 14, 10);
    const offsets = [
      [0, 0, 0, 1.38],
      [-1.15, -0.18, 0.2, 1.02],
      [1.18, -0.14, -0.1, 1.08],
      [0.32, 0.56, 0.15, 0.94],
      [-0.52, 0.42, -0.32, 0.86],
      [0.85, 0.34, 0.35, 0.78],
    ];
    for (const [ox, oy, oz, s] of offsets) {
      const m = new THREE.Mesh(puffGeo, mat);
      m.position.set(ox, oy, oz);
      m.scale.set(s * 1.15, s * 0.8, s);
      g.add(m);
    }
    g.scale.setScalar(scale);
    return g;
  }

  _buildClouds() {
    // Rich multi-tiered pastel cream & cotton-candy cloud sea spanning all 16 islands!
    // Only the tops are ever seen, so the spheres have no underside.
    const puffGeo = new THREE.SphereGeometry(1, 14, 6, 0, Math.PI * 2, 0, Math.PI * 0.56);
    const seaMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.92,
      emissive: new THREE.Color('#FFEDF7'),
      emissiveIntensity: 0.28,
    });
    const count = 240, sectors = 6;
    const col = new THREE.Color(), m = new THREE.Matrix4(), v = new THREE.Vector3(), sc = new THREE.Vector3(), q0 = new THREE.Quaternion();
    const tints = ['#FFFFFF', '#FFF5FA', '#FFE9F5', '#EEF8FF'];
    const parts = Array.from({ length: sectors }, () => []);
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + (i % 7) * 0.41;
      const dist = 12 + ((i * 29) % 165);
      const y = -10.5 - (i % 5) * 2.1 + Math.sin(angle * 3) * 1.8;
      const x = Math.cos(angle) * dist, z = Math.sin(angle) * dist - 14;
      parts[Math.floor(((Math.atan2(z + 14, x) / (Math.PI * 2) + 1) % 1) * sectors)].push({ i, x, y, z, sx: 8.5 + (i % 7) * 2.5, sy: 3.5 + (i % 4) * 1.1, sz: 7.8 + ((i * 3) % 6) * 2.2 });
    }
    for (const list of parts) { // slices of the sea, so what is behind you is not drawn
      const sea = new THREE.InstancedMesh(puffGeo, seaMat, list.length);
      list.forEach((c, k) => {
        sea.setMatrixAt(k, m.compose(v.set(c.x, c.y, c.z), q0, sc.set(c.sx, c.sy, c.sz)));
        sea.setColorAt(k, col.set(tints[c.i % tints.length]));
      });
      sea.computeBoundingSphere();
      this.scene.add(sea);
    }

    // Upper sky drifting fluffy clouds (framed cleanly around the distant Fairy Castle)
    const positions = [
      [-18, 22, -46, 3.6], [24, 24, -48, 4.2], [46, 19, -22, 3.6],
      [-52, 18, 12, 4.1], [36, 22, 28, 3.5], [-18, 27, 36, 3.8],
      [4, 29, -66, 4.8], [-48, 26, -12, 3.4], [30, 17, 6, 2.8],
    ];
    const shape = this.kit.bake(this._makeCloudCluster(1));
    this.clouds = new THREE.InstancedMesh(shape.geometry, this.kit.material, positions.length);
    this.clouds.frustumCulled = false;
    positions.forEach(([x, y, z, s], idx) => {
      this.clouds.setColorAt(idx, col.set(idx % 2 === 0 ? 0xffffff : 0xffedf5));
      this.driftingClouds.push({ x, y, z, s, speed: 0.24 + (idx % 3) * 0.12, phase: idx * 1.1 });
    });
    this.scene.add(this.clouds);
  }

  _buildBalloon() {
    const g = new THREE.Group();
    const envGeo = new THREE.SphereGeometry(2.7, 18, 14);
    const envMat = new THREE.MeshStandardMaterial({ color: '#FFC3DD', roughness: 0.72 });
    const env = new THREE.Mesh(envGeo, envMat);
    env.scale.set(1, 1.2, 1);
    env.position.y = 3.4;
    g.add(env);

    // Cream & sky-blue pastel bands
    const band1 = new THREE.Mesh(
      new THREE.TorusGeometry(2.68, 0.34, 8, 24),
      new THREE.MeshStandardMaterial({ color: '#FFF8ED', roughness: 0.7 }),
    );
    band1.rotation.x = Math.PI / 2; band1.position.y = 3.4;
    const band2 = new THREE.Mesh(
      new THREE.TorusGeometry(2.28, 0.3, 8, 24),
      new THREE.MeshStandardMaterial({ color: '#9BD7FF', roughness: 0.7 }),
    );
    band2.rotation.x = Math.PI / 2; band2.position.y = 4.75;
    const band3 = new THREE.Mesh(
      new THREE.TorusGeometry(2.2, 0.28, 8, 24),
      new THREE.MeshStandardMaterial({ color: '#FFE8A3', roughness: 0.7 }),
    );
    band3.rotation.x = Math.PI / 2; band3.position.y = 2.05;
    g.add(band1, band2, band3);

    // 4 delicate suspension ropes
    const ropeMat = new THREE.MeshBasicMaterial({ color: '#D8B48A' });
    for (const [rx, rz] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) {
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.6, 4), ropeMat);
      rope.position.set(rx * 0.9, 0.65, rz * 0.9);
      g.add(rope);
    }

    // Woven basket + cheerful yellow chick waving inside!
    const basket = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 0.95, 1.2),
      new THREE.MeshStandardMaterial({ color: '#DCA876', roughness: 0.85 }),
    );
    basket.position.y = -0.35;
    const chick = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 10, 8),
      new THREE.MeshStandardMaterial({ color: '#FFE066', roughness: 0.8 }),
    );
    chick.position.y = 0.38;
    g.add(basket, chick);
    return g;
  }

  _buildDistantIslands() {
    // 1. Grand Fairy Castle Sky Island with glowing cyan halo ring (straight from 02_浮遊島の村.jpg!)
    const castle = new THREE.Group();
    const rockMat = new THREE.MeshStandardMaterial({ color: '#CFC9DF', roughness: 0.88 });
    const grassMat = new THREE.MeshStandardMaterial({ color: '#A4E07C', roughness: 0.85 });
    const wallMat = new THREE.MeshStandardMaterial({ color: '#FFF7EE', roughness: 0.8 });
    const roofMat = new THREE.MeshStandardMaterial({ color: '#7FC5F6', roughness: 0.72 });
    const goldMat = new THREE.MeshStandardMaterial({ color: '#FFE482', emissive: '#FFCC55', emissiveIntensity: 0.6 });

    const base = new THREE.Mesh(new THREE.ConeGeometry(11.5, 14, 9), rockMat);
    base.rotation.x = Math.PI; base.position.y = -7;
    const top = new THREE.Mesh(new THREE.CylinderGeometry(11.8, 11.0, 1.8, 12), grassMat);
    castle.add(base, top);

    const towers = [
      [0, 5.5, 0, 2.5, 10.0],
      [-4.2, 3.6, 1.2, 1.6, 6.4],
      [4.2, 3.6, -1.0, 1.6, 6.4],
      [-2.2, 4.2, -2.5, 1.35, 7.6],
      [2.2, 4.2, 2.3, 1.35, 7.6],
    ];
    for (const [tx, ty, tz, r, h] of towers) {
      const t = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.06, h, 10), wallMat);
      t.position.set(tx, ty, tz);
      const rf = new THREE.Mesh(new THREE.ConeGeometry(r * 1.38, r * 2.0, 10), roofMat);
      rf.position.set(tx, ty + h * 0.5 + r * 0.95, tz);
      const finial = new THREE.Mesh(new THREE.SphereGeometry(r * 0.2, 8, 6), goldMat);
      finial.position.set(tx, ty + h * 0.5 + r * 2.0, tz);
      castle.add(t, rf, finial);
    }

    // Glowing sky-blue halo arc behind the castle spire!
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(9.5, 0.34, 8, 42, Math.PI * 1.15),
      new THREE.MeshBasicMaterial({ color: '#8AEFFF' }),
    );
    halo.position.set(0, 6.5, -2.0);
    halo.rotation.z = -0.22;
    castle.add(halo);

    // Distant waterfall spilling off castle island + soft cloud base wrap
    this.farFall = { x: 59.5, y: 18.4, z: -67.3, height: 17 };
    const baseCloud = this._makeCloudCluster(5.8, 0xffffff);
    baseCloud.position.set(0, -6.5, 0);
    castle.add(baseCloud);

    const far = new THREE.Group();
    castle.position.set(58, 18, -78);
    far.add(castle);

    // 2. Distant Sakura Blossom Islet (East-South horizon)
    const islet = new THREE.Group();
    const ib = new THREE.Mesh(new THREE.ConeGeometry(6.5, 8, 8), rockMat);
    ib.rotation.x = Math.PI; ib.position.y = -4;
    const it = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 6.2, 1.3, 9), grassMat);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.9, 3.2, 7), new THREE.MeshStandardMaterial({ color: '#C9966B' }));
    trunk.position.y = 2.0;
    const blossomMat = new THREE.MeshStandardMaterial({ color: '#FFC3DD', roughness: 0.85 });
    for (const [bx, by, bz, br] of [[0, 4.6, 0, 3.4], [-2.0, 4.0, 0.8, 2.2], [2.1, 4.1, -0.6, 2.3]]) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(br, 10, 8), blossomMat);
      b.position.set(bx, by, bz);
      islet.add(b);
    }
    islet.add(ib, it, trunk);
    // Well clear of the islands one can stand on: up close they are only rough shapes.
    islet.position.set(82, 12, 38);
    islet.scale.setScalar(1.5);
    far.add(islet);

    // 3. Distant Windmill Islet (West-North horizon)
    const wmIsl = new THREE.Group();
    const wb = new THREE.Mesh(new THREE.ConeGeometry(5.5, 6.5, 7), rockMat);
    wb.rotation.x = Math.PI; wb.position.y = -3.2;
    const wt = new THREE.Mesh(new THREE.CylinderGeometry(5.7, 5.2, 1.1, 8), grassMat);
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.6, 4.2, 8), wallMat);
    tower.position.y = 2.4;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(1.4, 1.4, 8), new THREE.MeshStandardMaterial({ color: '#FFB8D2' }));
    cap.position.y = 5.1;
    wmIsl.add(wb, wt, tower, cap);
    wmIsl.position.set(-88, 14, 28);
    wmIsl.scale.setScalar(1.5);
    far.add(wmIsl);
    const still = (o) => { const m = this.kit.bake(o, { world: true, cast: false }); m.receiveShadow = false; this.scene.add(m); };
    [castle, islet, wmIsl].forEach(still);
  }

  /** Curtains of water for every fall in the world (the foam shares the renderer's puffs). */
  addWaterfalls(landmarks, puffs) {
    const falls = landmarks.filter((l) => l.kind === 'waterfall').map((l) => ({ x: l.x, y: l.y, z: l.z, height: l.height || 14 }));
    buildWaterfalls(this.scene, [...falls, this.farFall], puffs, puffs.time);
  }

  _buildSakuraPetals() {
    // Gentle floating pastel pink petals & golden sunlit dust motes!
    const count = 90;
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const cPink = new THREE.Color('#FFC6DF');
    const cGold = new THREE.Color('#FFF4B8');
    const cWhite = new THREE.Color('#FFFFFF');
    this._petalVel = [];

    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 62;
      pos[i * 3 + 1] = 1 + Math.random() * 14;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 56 - 6;
      const c = i % 3 === 0 ? cPink : i % 3 === 1 ? cGold : cWhite;
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
      this._petalVel.push({
        vx: 0.35 + Math.random() * 0.4,
        vy: -0.25 - Math.random() * 0.25,
        phase: Math.random() * Math.PI * 2,
      });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const petalTex = makeGlowSpriteTexture('rgba(255,255,255,0.95)', 'rgba(255,230,244,0.45)');
    const mat = new THREE.PointsMaterial({
      size: 0.42,
      map: petalTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.82,
      alphaTest: 0.04,
      depthWrite: false,
    });
    this.petals = new THREE.Points(geo, mat);
    this.scene.add(this.petals);
  }

  setTimeOfDay(mode, immediate = false) {
    if (!TIME_PRESETS[mode]) return;
    this.timeMode = mode;
    if (immediate) this._applyPreset(TIME_PRESETS[mode], 1.0);
  }

  _applyPreset(p, alpha) {
    this.skyUniforms.uZenith.value.lerp(p.zenith, alpha);
    this.skyUniforms.uHorizon.value.lerp(p.horizon, alpha);
    this.skyUniforms.uBottom.value.lerp(p.bottom, alpha);
    this.scene.fog.color.lerp(p.fog, alpha);
    this.sun.color.lerp(p.sunColor, alpha);
    this.sun.intensity += (p.sunIntensity - this.sun.intensity) * alpha;
    this.hemi.color.lerp(p.hemiSky, alpha);
    this.hemi.groundColor.lerp(p.hemiGround, alpha);
    this.hemi.intensity += (p.hemiIntensity - this.hemi.intensity) * alpha;
    this.starsMat.opacity += (p.starsOpacity - this.starsMat.opacity) * alpha;
    this.sunHalo.material.opacity += (p.haloOpacity * (this.glare ?? 1) - this.sunHalo.material.opacity) * alpha;
    this.stars.visible = this.starsMat.opacity > 0.01;
    this.rainbowMat.opacity += (p.rainbowOpacity - this.rainbowMat.opacity) * alpha;
    this.sunbeamMat.opacity += (p.sunbeamOpacity * (this.glare ?? 1) - this.sunbeamMat.opacity) * alpha;
    this.sparkleMat.opacity += (p.sparkleOpacity - this.sparkleMat.opacity) * alpha;
  }

  update(dt, focusPos = null, vr = false) {
    this._t += dt;
    this.glare = vr ? 0.4 : 1; // light added straight onto the headset's picture counts for more
    const p = TIME_PRESETS[this.timeMode] || TIME_PRESETS.day;
    this._applyPreset(p, Math.min(1, dt * 2.4));

    // The sun's shadows are drawn once and stay; they follow only when the player has walked on a few metres.
    const c = this.sun.target.position;
    if (focusPos && (!this._sunPlaced || Math.hypot(focusPos.x - c.x, focusPos.z - c.z) > 8 || Math.abs(focusPos.y - c.y) > 4)) {
      this._sunPlaced = true;
      c.set(Math.round(focusPos.x), Math.round(focusPos.y), Math.round(focusPos.z));
      this.sun.position.set(c.x + 28, c.y + 44, c.z + 18);
      this.onSunMoved?.();
    }

    // Bob both pastel hot-air balloons gracefully
    this.balloon.position.y = 13.5 + Math.sin(this._t * 0.55) * 1.1;
    this.balloon.position.x = 17 + Math.cos(this._t * 0.12) * 2.5;
    this.balloon.rotation.y = Math.sin(this._t * 0.3) * 0.25;
    {
      this.balloonLeft.position.y = 14.5 + Math.cos(this._t * 0.48) * 0.9;
      this.balloonLeft.position.x = -22 + Math.sin(this._t * 0.11) * 2.2;
      this.balloonLeft.rotation.y = Math.cos(this._t * 0.28) * 0.25;
    }

    // Gentle sparkle twinkle in the sky
    if (this.sparkles) {
      this.sparkles.rotation.y = this._t * 0.008;
    }

    // Drift sky clouds
    this.driftingClouds.forEach((c, i) => {
      this._cm.makeScale(c.s, c.s, c.s).setPosition(c.x + Math.sin(this._t * 0.08 * c.speed + c.phase) * 7.5, c.y, c.z);
      this.clouds.setMatrixAt(i, this._cm);
    });
    this.clouds.instanceMatrix.needsUpdate = true;

    // Drift sakura petals & golden sunlit motes
    const posAttr = this.petals.geometry.attributes.position;
    for (let i = 0; i < this._petalVel.length; i++) {
      const v = this._petalVel[i];
      let x = posAttr.getX(i) + (v.vx + Math.sin(this._t * 1.4 + v.phase) * 0.22) * dt;
      let y = posAttr.getY(i) + v.vy * dt;
      let z = posAttr.getZ(i) + Math.cos(this._t * 1.1 + v.phase) * 0.18 * dt;
      if (y < 0.2) { y = 14.5; x = (Math.random() - 0.5) * 58; }
      if (x > 34) x = -34;
      posAttr.setXYZ(i, x, y, z);
    }
    posAttr.needsUpdate = true;
  }
}
