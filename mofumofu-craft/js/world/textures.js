// js/world/textures.js — High-craft 256x256 procedural plush fleece, two-tone sakura wool,
// lush clover grass, warm wood, pastel clay stone, sparkling crystal & holographic ghost textures,
// plus velvet Fresnel rim-light material enhancer & cushion-shaded rounded cube geometry.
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

function drawPlushShearling(ctx, size, baseHex, lightHex, darkHex, seed = 1) {
  const rand = seededRand(seed);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  // Soft cloudy woolen mottling (gives depth like real plush fabric!)
  for (let i = 0; i < 90; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 10 + rand() * 24;
    const g = ctx.createRadialGradient(x, y, 1, x, y, r);
    g.addColorStop(0, i % 2 === 0 ? lightHex : darkHex);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft cushion pillow edge vignette (makes stacked blocks have cozy pillowy seams!)
  const vig = ctx.createRadialGradient(size * 0.5, size * 0.48, size * 0.18, size * 0.5, size * 0.5, size * 0.72);
  vig.addColorStop(0, 'rgba(255,255,255,0.2)');
  vig.addColorStop(0.72, 'rgba(255,255,255,0.0)');
  vig.addColorStop(1, 'rgba(120,90,115,0.22)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, size, size);

  // Fine curly plush fleece strands
  ctx.lineCap = 'round';
  for (let i = 0; i < 950; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const ang = rand() * Math.PI * 2;
    const len = 3.5 + rand() * 7.5;
    const bend = (rand() - 0.5) * 4.5;
    ctx.strokeStyle = i % 2 === 0 ? lightHex : darkHex;
    ctx.lineWidth = 1.2 + rand() * 1.8;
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
}

/**
 * Injects a lightweight pastel velvet Fresnel rim glow into any MeshStandardMaterial / MeshLambertMaterial.
 * Gives blocks and plush residents that unmistakable luminous fuzzy silhouette from the concept art!
 */
export function applyPlushFresnel(material, rimHex = '#FFF5FA', power = 2.6, strength = 0.28) {
  const rimCol = new THREE.Color(rimHex);
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uRimColor = { value: rimCol };
    shader.uniforms.uRimPower = { value: power };
    shader.uniforms.uRimStrength = { value: strength };
    shader.fragmentShader =
      `uniform vec3 uRimColor;\nuniform float uRimPower;\nuniform float uRimStrength;\n` +
      shader.fragmentShader.replace(
        '#include <dithering_fragment>',
        `
        vec3 nView = normalize(vNormal);
        vec3 vDir = normalize(vViewPosition);
        float fresnel = pow(1.0 - clamp(abs(dot(nView, vDir)), 0.0, 1.0), uRimPower);
        gl_FragColor.rgb += uRimColor * fresnel * uRimStrength;
        #include <dithering_fragment>
        `,
      );
  };
  material.customProgramCacheKey = () => `plush_fresnel_${rimHex}_${power}_${strength}`;
  return material;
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

  // Shared 256x256 rich fleece bump map
  {
    const c = makeCanvas(256);
    const ctx = c.getContext('2d');
    drawPlushShearling(ctx, 256, '#808080', 'rgba(255,255,255,0.28)', 'rgba(30,30,30,0.28)', 42);
    cache.plushBump = wrapTex(c, false);
  }

  // 1. Neutral luminous plush (tinted per block / dye color)
  {
    const c = makeCanvas(256);
    const ctx = c.getContext('2d');
    drawPlushShearling(ctx, 256, '#FAF5F0', 'rgba(255,255,255,0.42)', 'rgba(180,158,175,0.18)', 11);
    cache.plush = wrapTex(c);
  }

  // 2. Signature Two-Tone Sakura/Cream Plush (04_VRで家を建築.jpg!)
  {
    const c = makeCanvas(256);
    const ctx = c.getContext('2d');
    drawPlushShearling(ctx, 256, '#FFC5DA', 'rgba(255,255,255,0.42)', 'rgba(222,128,168,0.24)', 19);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, 146);
    for (let x = 0; x <= 256; x += 8) {
      ctx.lineTo(x, 146 + Math.sin(x * 0.065) * 14 + Math.cos(x * 0.14) * 5);
    }
    ctx.lineTo(256, 256);
    ctx.lineTo(0, 256);
    ctx.closePath();
    ctx.clip();
    drawPlushShearling(ctx, 256, '#FFF5E8', 'rgba(255,255,255,0.48)', 'rgba(216,184,158,0.2)', 27);
    ctx.restore();
    cache.plush_two_tone = wrapTex(c);
  }

  // 3. Velvety Grass Block (thick overhanging plush turf + golden-peach fleece soil like 04_VRで家を建築.jpg!)
  {
    const c = makeCanvas(256);
    const ctx = c.getContext('2d');
    drawPlushShearling(ctx, 256, '#EFCBA5', 'rgba(255,246,232,0.36)', 'rgba(186,136,96,0.22)', 33);
    // Soft shadow right under overhanging grass lip
    ctx.fillStyle = 'rgba(140,104,78,0.18)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(256, 0);
    ctx.lineTo(256, 108);
    for (let x = 256; x >= 0; x -= 8) {
      ctx.lineTo(x, 102 + Math.sin(x * 0.085) * 13 + Math.cos(x * 0.19) * 5);
    }
    ctx.closePath();
    ctx.fill();

    // Thick lush grass overhang
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(256, 0);
    ctx.lineTo(256, 94);
    for (let x = 256; x >= 0; x -= 8) {
      ctx.lineTo(x, 88 + Math.sin(x * 0.085) * 13 + Math.cos(x * 0.19) * 5);
    }
    ctx.closePath();
    ctx.clip();
    drawPlushShearling(ctx, 256, '#A3DF77', 'rgba(235,255,190,0.46)', 'rgba(90,165,68,0.24)', 37);
    ctx.restore();
    cache.grass = wrapTex(c);

    // Lush meadow grass top with tiny pastel daisies & clover
    const ct = makeCanvas(256);
    const ctxt = ct.getContext('2d');
    drawPlushShearling(ctxt, 256, '#A6E27C', 'rgba(238,255,198,0.48)', 'rgba(92,168,72,0.22)', 41);
    const rand = seededRand(44);
    for (let i = 0; i < 22; i++) {
      const fx = 16 + rand() * 224;
      const fy = 16 + rand() * 224;
      ctxt.fillStyle = i % 3 === 0 ? '#FFFDF8' : i % 3 === 1 ? '#FFE0EE' : '#FFF4B0';
      ctxt.beginPath();
      ctxt.arc(fx, fy, 3.2 + rand() * 1.5, 0, Math.PI * 2);
      ctxt.fill();
    }
    cache.grassTop = wrapTex(ct);
  }

  // 4. Warm Cozy Rounded Wood Planks
  {
    const c = makeCanvas(256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#E8BD8C';
    ctx.fillRect(0, 0, 256, 256);
    const rand = seededRand(51);
    for (let row = 0; row < 4; row++) {
      const y = row * 64;
      const grad = ctx.createLinearGradient(0, y, 0, y + 64);
      grad.addColorStop(0, row % 2 === 0 ? '#F2CCA0' : '#EBC090');
      grad.addColorStop(0.85, row % 2 === 0 ? '#E3B480' : '#DBA973');
      grad.addColorStop(1, '#BE8A58');
      ctx.fillStyle = grad;
      ctx.fillRect(0, y, 256, 63);
      for (let g = 0; g < 10; g++) {
        ctx.strokeStyle = 'rgba(165,112,68,0.16)';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        const gy = y + 8 + rand() * 46;
        ctx.moveTo(0, gy);
        ctx.bezierCurveTo(84, gy + (rand() - 0.5) * 9, 172, gy + (rand() - 0.5) * 9, 256, gy);
        ctx.stroke();
      }
      // Cozy plank nails
      const splitX = row % 2 === 0 ? 128 : 64;
      ctx.fillStyle = 'rgba(130,88,52,0.35)';
      ctx.fillRect(splitX, y, 3, 62);
    }
    cache.wood = wrapTex(c);
  }

  // 5. Soft Rounded Pastel Cobble Stone
  {
    const c = makeCanvas(256);
    const ctx = c.getContext('2d');
    drawPlushShearling(ctx, 256, '#D6D0E4', 'rgba(255,255,255,0.34)', 'rgba(130,122,162,0.22)', 63);
    const stones = [
      [10, 10, 112, 110], [132, 10, 114, 110],
      [10, 132, 74, 114], [94, 132, 152, 114],
    ];
    for (const [bx, by, bw, bh] of stones) {
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.beginPath(); ctx.roundRect(bx + 3, by + 3, bw - 6, bh - 6, 22); ctx.fill();
      ctx.strokeStyle = 'rgba(128,118,158,0.28)';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 24); ctx.stroke();
    }
    cache.stone = wrapTex(c);
  }

  // 6. Billowing Fluffy Cloud Block
  {
    const c = makeCanvas(256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#F5F9FF';
    ctx.fillRect(0, 0, 256, 256);
    const rand = seededRand(71);
    for (let i = 0; i < 40; i++) {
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
    drawPlushShearling(ctx, 256, '#ACE486', 'rgba(232,255,195,0.42)', 'rgba(100,172,80,0.2)', 83);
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

  // 8. Alternating Pastel Sky & Cream Bridge Plush (03_VRで橋を建築.jpg!)
  {
    const c = makeCanvas(256);
    const ctx = c.getContext('2d');
    drawPlushShearling(ctx, 256, '#A6D7F8', 'rgba(255,255,255,0.45)', 'rgba(95,152,205,0.22)', 91);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(14, 14, 228, 104, 24);
    ctx.clip();
    drawPlushShearling(ctx, 256, '#FFF5E8', 'rgba(255,255,255,0.5)', 'rgba(205,175,148,0.2)', 95);
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(8, 8, 240, 240, 26);
    ctx.stroke();
    cache.bridge = wrapTex(c);
  }

  // 9. Sparkling Translucent Crystal Block (06_クラフトと持ち物.jpg!)
  {
    const c = makeCanvas(256);
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 256, 256);
    g.addColorStop(0, '#D4FAFF');
    g.addColorStop(0.45, '#7DE4FF');
    g.addColorStop(1, '#D5BFFF');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = 'rgba(255,255,255,0.48)';
    ctx.beginPath(); ctx.moveTo(20, 20); ctx.lineTo(156, 32); ctx.lineTo(76, 148); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(146, 98); ctx.lineTo(238, 134); ctx.lineTo(128, 232); ctx.closePath(); ctx.fill();
    // Glowing inner star glint
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(128, 64); ctx.quadraticCurveTo(134, 122, 192, 128);
    ctx.quadraticCurveTo(134, 134, 128, 192); ctx.quadraticCurveTo(122, 134, 64, 128);
    ctx.quadraticCurveTo(122, 122, 128, 64);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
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
    drawPlushShearling(ctx, 256, '#C9956C', 'rgba(240,200,162,0.32)', 'rgba(118,74,44,0.32)', 107);
    for (let y = 26; y < 256; y += 52) {
      ctx.fillStyle = 'rgba(108,65,38,0.36)';
      ctx.beginPath();
      ctx.roundRect(12, y, 232, 20, 10);
      ctx.fill();
    }
    cache.farm = wrapTex(c);
  }

  // 12. Pastel Striped Awning Texture (for cozy cottages & market stalls!)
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

  // 13. Holographic Ghost Placement Preview Face Texture (03_VRで橋を建築.jpg & 04_VRで家を建築.jpg!)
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

    // Glowing dashed rounded border
    ctx.strokeStyle = 'rgba(215,252,255,0.95)';
    ctx.lineWidth = 8;
    ctx.setLineDash([22, 14]);
    ctx.beginPath();
    ctx.roundRect(10, 10, 236, 236, 26);
    ctx.stroke();
    ctx.setLineDash([]);

    // Crisp luminous '+' center emblem
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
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

/**
 * Lightweight pillowy rounded-edge cube geometry (1.0 x 1.0 x 1.0, centered at 0)
 * with subtle pillow-cushion ambient occlusion baked into vertex normals & positions.
 */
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
      // Slight gentle pillow puff on face centers!
      const puff = 1.0 + 0.014 * (1.0 - Math.min(1.0, len / radius));
      pos.setXYZ(i, v.x * puff, v.y * puff, v.z * puff);
    }
  }
  geo.computeVertexNormals();
  return geo;
}
