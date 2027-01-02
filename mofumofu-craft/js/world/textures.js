// js/world/textures.js — Tactile "Mofumofu" plush fleece, shaggy grass, warm wood, pastel stone,
// true tangent-space RGB Normal Maps, 3D Multi-Shell Fur generator & velvet Fresnel sheen shader.
import * as THREE from 'three';

function makeCanvas(size = 256) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  return c;
}

function seededRand(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Convert a grayscale heightfield canvas into a true tangent-space RGB Normal Map Texture!
 * Gives every plush block, grass tuft, and sculpted stone real directional micro-lighting.
 */
function buildNormalMapFromHeight(heightCanvas, strength = 2.6) {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const src = heightCanvas.getContext('2d').getImageData(0, 0, w, h).data;
  const outCanvas = makeCanvas(w);
  const outCtx = outCanvas.getContext('2d');
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;

  const sample = (x, y) => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, dz);

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  outCtx.putImageData(outImg, 0, 0);
  const tex = new THREE.CanvasTexture(outCanvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Dense shaggy teddy-bear / sherpa fleece pattern (2,400+ layered curved fur tufts + soft cushion AO).
 */
function drawShaggyPlush(ctx, size, baseHex, lightHex, darkHex, seed = 1, downwardBias = false) {
  const rand = seededRand(seed);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  // Soft wool cluster blotches for plush depth
  for (let i = 0; i < 130; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 8 + rand() * 18;
    const g = ctx.createRadialGradient(x, y, 1, x, y, r);
    g.addColorStop(0, i % 2 === 0 ? lightHex : darkHex);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Dense multi-layered curved plush fur tufts (gives authentic fuzzy fleece read!)
  ctx.lineCap = 'round';
  for (let i = 0; i < 2400; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const ang = downwardBias
      ? (Math.PI * 0.5) + (rand() - 0.5) * 1.1
      : rand() * Math.PI * 2;
    const len = 4.5 + rand() * 8.5;
    const bend = (rand() - 0.5) * 5.2;
    const layer = i % 3;
    ctx.strokeStyle = layer === 0 ? darkHex : lightHex;
    ctx.lineWidth = layer === 0 ? 1.8 + rand() * 1.6 : 1.0 + rand() * 1.3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(
      x + Math.cos(ang) * len * 0.5 - Math.sin(ang) * bend,
      y + Math.sin(ang) * len * 0.5 + Math.cos(ang) * bend,
      x + Math.cos(ang) * len,
      y + Math.sin(ang) * len,
    );
    ctx.stroke();
  }

  // Cozy pillow-seam edge ambient occlusion so stacked plush blocks feel stuffed & soft
  const vig = ctx.createRadialGradient(size * 0.5, size * 0.48, size * 0.28, size * 0.5, size * 0.5, size * 0.76);
  vig.addColorStop(0, 'rgba(255,255,255,0.12)');
  vig.addColorStop(0.78, 'rgba(255,255,255,0.0)');
  vig.addColorStop(1, 'rgba(130,96,120,0.13)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, size, size);
}

/**
 * Velvet / Subsurface-feel Mofumofu shader patch:
 * Adds luminous fuzzy rim glow + warm pastel backscatter so surfaces feel like backlit plush fur!
 */
export function applyPlushFresnel(material, rimHex = '#FFF6FA', power = 2.0, strength = 0.34) {
  const rimCol = new THREE.Color(rimHex);
  material.userData.rim = strength; // read by plush.js when it bakes this material into vertices
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uRimColor = { value: rimCol };
    shader.uniforms.uRimPower = { value: power };
    shader.uniforms.uRimStrength = { value: strength };
    shader.fragmentShader =
      `uniform vec3 uRimColor;\nuniform float uRimPower;\nuniform float uRimStrength;\n` +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
        vec3 nView = normalize(vNormal);
        vec3 vDir = normalize(vViewPosition);
        float ndv = clamp(abs(dot(nView, vDir)), 0.0, 1.0);
        float fresnel = pow(1.0 - ndv, uRimPower);
        // Subtle velvet peach-cream edge scatter + top sunlit fluff glow
        float topBoost = clamp(nView.y * 0.5 + 0.5, 0.25, 1.0);
        outgoingLight += uRimColor * fresnel * uRimStrength * (0.72 + 0.30 * topBoost);
        #include <opaque_fragment>
        `,
      );
  };
  material.customProgramCacheKey = () => `mofu_velvet_${rimHex}_${power}_${strength}`;
  return material;
}

/**
 * Build a crisp 3D Multi-Shell Fur alpha texture (dense fine hair dots that taper per shell).
 */
export function createFurShellTexture(density = 0.55, seed = 77) {
  const c = makeCanvas(128);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  const rand = seededRand(seed);
  const count = Math.floor(2600 * density);
  for (let i = 0; i < count; i++) {
    const x = rand() * 128;
    const y = rand() * 128;
    const r = 0.8 + rand() * 1.45;
    ctx.fillStyle = `rgba(255,255,255,${0.55 + rand() * 0.45})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.needsUpdate = true;
  return tex;
}

const _furShellTexCache = [];
function getFurShellTex(layerIdx) {
  if (!_furShellTexCache[layerIdx]) {
    const densities = [0.85, 0.55, 0.32];
    _furShellTexCache[layerIdx] = createFurShellTexture(densities[layerIdx] || 0.35, 70 + layerIdx * 19);
  }
  return _furShellTexCache[layerIdx];
}

/**
 * Attach real-time 3D Multi-Shell Fur layers onto any plush mesh (held block, plush paws, residents!).
 * Creates genuine fuzzy 3D silhouette hairs sticking softly out from the surface (matching image.png & image_4.png!).
 */
export function addFurShells(baseMesh, colorHex = '#FFFFFF', mapTex = null, layers = 3, maxOffset = 0.055) {
  for (let i = 0; i < layers; i++) {
    const t = (i + 1) / layers;
    const scale = 1.0 + maxOffset * t;
    let mat;
    if (Array.isArray(mapTex)) {
      mat = mapTex.map((faceTex, idx) => new THREE.MeshStandardMaterial({
        color: faceTex ? 0xffffff : colorHex,
        map: faceTex || null,
        alphaMap: getFurShellTex(i),
        alphaTest: 0.25 + t * 0.2,
        transparent: false,
        roughness: 0.92,
        emissive: new THREE.Color(idx === 3 ? '#FFF2E4' : (colorHex || '#FFF4FA')),
        emissiveIntensity: 0.08 + t * 0.14,
      }));
    } else {
      mat = new THREE.MeshStandardMaterial({
        color: mapTex ? 0xffffff : colorHex,
        map: mapTex || null,
        alphaMap: getFurShellTex(i),
        alphaTest: 0.25 + t * 0.2,
        transparent: false,
        roughness: 0.92,
        emissive: new THREE.Color(colorHex || '#FFF4FA'),
        emissiveIntensity: 0.08 + t * 0.14, // bright fuzzy tips catch the sunlight!
      });
    }
    const shell = new THREE.Mesh(baseMesh.geometry, mat);
    shell.scale.setScalar(scale);
    shell.castShadow = false;
    shell.receiveShadow = false;
    baseMesh.add(shell);
  }
}

/** Cloud emblem on the wristband watch. */
export function drawWatchFace() {
  const c = makeCanvas(128);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#6DC4FF';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#E0FAFF';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 112, 112);
  ctx.fillStyle = '#FFFFFF';
  for (const [cx, cy, r] of [[44, 72, 18], [64, 58, 23], [86, 72, 17], [56, 76, 16], [74, 76, 16]]) {
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  }
  return c;
}

export function createBlockTextures() {
  const cache = {};
  const wrapTex = (canvas, isColor = true) => {
    const t = new THREE.CanvasTexture(canvas);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (isColor) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
  };

  // Shared 256x256 shaggy fleece heightfield -> velvety RGB Tangent-Space Normal Map!
  {
    const c = makeCanvas(256);
    const ctx = c.getContext('2d');
    drawShaggyPlush(ctx, 256, '#808080', 'rgba(255,255,255,0.34)', 'rgba(30,30,30,0.34)', 42, true);
    cache.plushBump = wrapTex(c, false);
    cache.plushNormal = buildNormalMapFromHeight(c, 0.85);
  }

  // Dedicated shaggy grass-blade Normal Map!
  {
    const c = makeCanvas(256);
    const ctx = c.getContext('2d');
    drawShaggyPlush(ctx, 256, '#808080', 'rgba(255,255,255,0.38)', 'rgba(28,28,28,0.36)', 89, false);
    cache.grassNormal = buildNormalMapFromHeight(c, 1.0);
  }

  // 1. Neutral luminous sherpa fleece (tinted per block / dye color)
  {
    const c = makeCanvas(256);
    const ctx = c.getContext('2d');
    drawShaggyPlush(ctx, 256, '#FCF7F2', 'rgba(255,255,255,0.48)', 'rgba(188,162,175,0.22)', 11, true);
    cache.plush = wrapTex(c);
  }

  // 2. Signature Two-Tone Sakura / Cream Shaggy Plush (image.png!)
  // Top face: 100% shaggy sakura pink; 4 side faces: wavy pink top + warm cream bottom!
  {
    const ct = makeCanvas(256);
    const ctxt = ct.getContext('2d');
    drawShaggyPlush(ctxt, 256, '#FFB9D4', 'rgba(255,240,248,0.52)', 'rgba(214,110,152,0.30)', 17, false);
    cache.plush_pink_top = wrapTex(ct);

    const cb = makeCanvas(256);
    const ctxb = cb.getContext('2d');
    drawShaggyPlush(ctxb, 256, '#FFF2E2', 'rgba(255,255,255,0.52)', 'rgba(216,174,142,0.26)', 23, false);
    cache.plush_cream_bottom = wrapTex(cb);

    const c = makeCanvas(256);
    const ctx = c.getContext('2d');
    drawShaggyPlush(ctx, 256, '#FFB9D4', 'rgba(255,240,248,0.52)', 'rgba(214,110,152,0.30)', 19, true);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, 142);
    for (let x = 0; x <= 256; x += 6) {
      ctx.lineTo(x, 142 + Math.sin(x * 0.065) * 15 + Math.cos(x * 0.16) * 6);
    }
    ctx.lineTo(256, 256);
    ctx.lineTo(0, 256);
    ctx.closePath();
    ctx.clip();
    drawShaggyPlush(ctx, 256, '#FFF2E2', 'rgba(255,255,255,0.52)', 'rgba(216,174,142,0.26)', 27, true);
    ctx.restore();
    cache.plush_two_tone = wrapTex(c);
  }

  // 3. Velvety Grass Block (thick overhanging shaggy lime-mint grass + golden-peach fleece soil like image.png!)
  {
    const c = makeCanvas(256);
    const ctx = c.getContext('2d');
    drawShaggyPlush(ctx, 256, '#E8BE8E', 'rgba(255,244,224,0.44)', 'rgba(182,126,76,0.32)', 33, true);
    // Soft plush shadow directly beneath overhanging turf fringe
    ctx.fillStyle = 'rgba(136,96,68,0.22)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(256, 0);
    ctx.lineTo(256, 108);
    for (let x = 256; x >= 0; x -= 6) {
      ctx.lineTo(x, 100 + Math.sin(x * 0.09) * 14 + Math.cos(x * 0.22) * 6);
    }
    ctx.closePath();
    ctx.fill();

    // Thick shaggy grass overhang
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(256, 0);
    ctx.lineTo(256, 94);
    for (let x = 256; x >= 0; x -= 6) {
      ctx.lineTo(x, 86 + Math.sin(x * 0.09) * 14 + Math.cos(x * 0.22) * 6);
    }
    ctx.closePath();
    ctx.clip();
    drawShaggyPlush(ctx, 256, '#9EE35C', 'rgba(242,255,192,0.54)', 'rgba(72,158,52,0.28)', 37, true);
    ctx.restore();
    cache.grass = wrapTex(c);

    // Top velvety meadow turf (luminous sunlit spring-lime green matching bg.jpg!)
    const ct = makeCanvas(256);
    const ctxt = ct.getContext('2d');
    drawShaggyPlush(ctxt, 256, '#A2E55E', 'rgba(244,255,196,0.54)', 'rgba(72,158,50,0.26)', 41, false);
    const rand = seededRand(44);
    for (let i = 0; i < 28; i++) {
      const fx = 16 + rand() * 224;
      const fy = 16 + rand() * 224;
      ctxt.fillStyle = i % 3 === 0 ? '#FFFDF8' : i % 3 === 1 ? '#FFD6EA' : '#FFF4A8';
      ctxt.beginPath();
      ctxt.arc(fx, fy, 3.2 + rand() * 1.4, 0, Math.PI * 2);
      ctxt.fill();
    }
    cache.grassTop = wrapTex(ct);
  }

  // 4. Warm Cozy Hand-Carved Wood Planks + Normal Map
  {
    const c = makeCanvas(256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#EBC08E';
    ctx.fillRect(0, 0, 256, 256);
    const rand = seededRand(51);
    for (let row = 0; row < 4; row++) {
      const y = row * 64;
      const grad = ctx.createLinearGradient(0, y, 0, y + 64);
      grad.addColorStop(0, row % 2 === 0 ? '#F5D1A6' : '#EFC494');
      grad.addColorStop(0.84, row % 2 === 0 ? '#E4B580' : '#DCAA74');
      grad.addColorStop(1, '#BC8654');
      ctx.fillStyle = grad;
      ctx.fillRect(0, y, 256, 63);
      for (let g = 0; g < 12; g++) {
        ctx.strokeStyle = 'rgba(162,108,64,0.18)';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        const gy = y + 6 + rand() * 48;
        ctx.moveTo(0, gy);
        ctx.bezierCurveTo(84, gy + (rand() - 0.5) * 9, 172, gy + (rand() - 0.5) * 9, 256, gy);
        ctx.stroke();
      }
      const splitX = row % 2 === 0 ? 128 : 64;
      ctx.fillStyle = 'rgba(130,86,50,0.36)';
      ctx.fillRect(splitX, y, 3, 62);
    }
    cache.wood = wrapTex(c);
    cache.woodNormal = buildNormalMapFromHeight(c, 0.72);
  }

  // 5. Matte Chalky Pastel Stone (image_4.png bottom-right!) + Soft Pillowy Normal Map
  {
    const c = makeCanvas(256);
    const ctx = c.getContext('2d');
    drawShaggyPlush(ctx, 256, '#DDD7EA', 'rgba(255,255,255,0.40)', 'rgba(140,132,172,0.22)', 63, false);
    const stones = [
      [10, 10, 112, 110], [132, 10, 114, 110],
      [10, 132, 74, 114], [94, 132, 152, 114],
    ];
    for (const [bx, by, bw, bh] of stones) {
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.beginPath(); ctx.roundRect(bx + 3, by + 3, bw - 6, bh - 6, 22); ctx.fill();
      ctx.strokeStyle = 'rgba(134,124,166,0.28)';
      ctx.lineWidth = 4.0;
      ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 24); ctx.stroke();
    }
    cache.stone = wrapTex(c);

    // Smooth pillowy rounded-brick heightfield for stone normal map (never noisy!)
    const hc = makeCanvas(256);
    const hctx = hc.getContext('2d');
    hctx.fillStyle = '#555555';
    hctx.fillRect(0, 0, 256, 256);
    for (const [bx, by, bw, bh] of stones) {
      hctx.fillStyle = '#CFCFCF';
      hctx.beginPath(); hctx.roundRect(bx + 4, by + 4, bw - 8, bh - 8, 22); hctx.fill();
    }
    cache.stoneNormal = buildNormalMapFromHeight(hc, 0.65);
  }

  // 6. Billowing Fluffy Cloud Block
  {
    const c = makeCanvas(256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#F7FAFF';
    ctx.fillRect(0, 0, 256, 256);
    const rand = seededRand(71);
    for (let i = 0; i < 44; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      const r = 28 + rand() * 38;
      const g = ctx.createRadialGradient(x - 6, y - 6, 4, x, y, r);
      g.addColorStop(0, 'rgba(255,255,255,0.98)');
      g.addColorStop(0.68, 'rgba(236,244,255,0.52)');
      g.addColorStop(1, 'rgba(202,216,246,0.0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    cache.cloud = wrapTex(c);
  }

  // 7. Pastel Flower Meadow Block
  {
    const c = makeCanvas(256);
    const ctx = c.getContext('2d');
    drawShaggyPlush(ctx, 256, '#AEE686', 'rgba(238,255,198,0.48)', 'rgba(92,168,72,0.24)', 83, false);
    const rand = seededRand(88);
    const petals = ['#FFFDF9', '#FFC2DC', '#FFF0A0', '#D4C4FF', '#B7E6FF'];
    for (let i = 0; i < 24; i++) {
      const fx = 22 + rand() * 212;
      const fy = 22 + rand() * 212;
      ctx.fillStyle = petals[i % petals.length];
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(fx + Math.cos(a) * 9, fy + Math.sin(a) * 9, 6.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#FFE06A';
      ctx.beginPath();
      ctx.arc(fx, fy, 5.2, 0, Math.PI * 2);
      ctx.fill();
    }
    cache.flower = wrapTex(c);
  }

  // 8. Alternating Pastel Sky & Cream Bridge Plush
  {
    const c = makeCanvas(256);
    const ctx = c.getContext('2d');
    drawShaggyPlush(ctx, 256, '#A2D6FA', 'rgba(255,255,255,0.5)', 'rgba(92,150,205,0.26)', 91, true);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(14, 14, 228, 104, 24);
    ctx.clip();
    drawShaggyPlush(ctx, 256, '#FFF5E8', 'rgba(255,255,255,0.54)', 'rgba(205,172,145,0.24)', 95, true);
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.68)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(8, 8, 240, 240, 26);
    ctx.stroke();
    cache.bridge = wrapTex(c);
  }

  // 9. Sparkling Translucent Crystal Block (image_3.png!)
  {
    const c = makeCanvas(256);
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 256, 256);
    g.addColorStop(0, '#D8FBFF');
    g.addColorStop(0.45, '#7DE4FF');
    g.addColorStop(1, '#D5BFFF');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = 'rgba(255,255,255,0.52)';
    ctx.beginPath(); ctx.moveTo(20, 20); ctx.lineTo(156, 32); ctx.lineTo(76, 148); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(146, 98); ctx.lineTo(238, 134); ctx.lineTo(128, 232); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(128, 56); ctx.quadraticCurveTo(135, 121, 200, 128);
    ctx.quadraticCurveTo(135, 135, 128, 200); ctx.quadraticCurveTo(121, 135, 56, 128);
    ctx.quadraticCurveTo(121, 121, 128, 56);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.88)';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 240, 240);
    cache.crystal = wrapTex(c);
  }

  // 10. Starlight Block
  {
    const c = makeCanvas(256);
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(128, 128, 18, 128, 128, 170);
    g.addColorStop(0, '#FFFFF4');
    g.addColorStop(0.5, '#FFEB98');
    g.addColorStop(1, '#D6C0FF');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(128, 38); ctx.quadraticCurveTo(138, 118, 218, 128);
    ctx.quadraticCurveTo(138, 138, 128, 218); ctx.quadraticCurveTo(118, 138, 38, 128);
    ctx.quadraticCurveTo(118, 118, 128, 38);
    ctx.fill();
    cache.star = wrapTex(c);
  }

  // 11. Fluffy Tilled Farm Soil
  {
    const c = makeCanvas(256);
    const ctx = c.getContext('2d');
    drawShaggyPlush(ctx, 256, '#C9956C', 'rgba(240,200,162,0.36)', 'rgba(116,72,42,0.34)', 107, false);
    for (let y = 26; y < 256; y += 52) {
      ctx.fillStyle = 'rgba(108,65,38,0.38)';
      ctx.beginPath();
      ctx.roundRect(12, y, 232, 20, 10);
      ctx.fill();
    }
    cache.farm = wrapTex(c);
  }

  // 12. Pastel Striped Awning Texture
  {
    const c = makeCanvas(256);
    const ctx = c.getContext('2d');
    const stripes = ['#FFB7D1', '#FFF9F4', '#9BD8FF', '#FFF9F4', '#FFE79E', '#FFF9F4'];
    const sw = 256 / stripes.length;
    stripes.forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.fillRect(i * sw, 0, sw + 1, 256);
    });
    cache.awning = wrapTex(c);
  }

  // 13. Holographic Ghost Placement Preview Face Texture (image.png!)
  {
    const c = makeCanvas(256);
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 256, 256);
    const g = ctx.createRadialGradient(128, 128, 12, 128, 128, 145);
    g.addColorStop(0, 'rgba(130,235,255,0.34)');
    g.addColorStop(0.75, 'rgba(110,210,255,0.16)');
    g.addColorStop(1, 'rgba(175,245,255,0.48)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = 'rgba(215,252,255,0.95)';
    ctx.lineWidth = 8;
    ctx.setLineDash([22, 14]);
    ctx.beginPath();
    ctx.roundRect(10, 10, 236, 236, 26);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = 'rgba(255,255,255,0.96)';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(128, 96); ctx.lineTo(128, 160);
    ctx.moveTo(96, 128); ctx.lineTo(160, 128);
    ctx.stroke();

    cache.ghostFace = wrapTex(c);
  }

  return cache;
}

export function createRoundedBoxGeometry(size = 0.996, radius = 0.15, segments = 1) {
  const geo = new THREE.BoxGeometry(size, size, size, segments * 2 + 1, segments * 2 + 1, segments * 2 + 1);
  const pos = geo.attributes.position;
  const half = size * 0.5;
  const inner = half - radius;
  const v = new THREE.Vector3();
  const c = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    c.set(
      Math.max(-inner, Math.min(inner, v.x)),
      Math.max(-inner, Math.min(inner, v.y)),
      Math.max(-inner, Math.min(inner, v.z)),
    );
    const diff = v.clone().sub(c);
    const len = diff.length();
    if (len > 1e-5) {
      diff.multiplyScalar(radius / len);
      v.copy(c).add(diff);
      const puff = 1.0 + 0.016 * (1.0 - Math.min(1.0, len / radius));
      pos.setXYZ(i, v.x * puff, v.y * puff, v.z * puff);
    }
  }
  geo.computeVertexNormals();
  geo.userData.low = new THREE.BoxGeometry(size, size, size);
  return geo;
}
