// js/world/wonder.js — 幻想の見せ場：空をゆく風の鯨、夜の湖をおよぐ光の魚、浮かぶ小島と滝、目に見える風、目ざめた塔の光。
// どれも形は手続きで作り、動きは頂点シェーダー（CPU はほとんど使わない）。
import * as THREE from 'three';
import { U, sharedUniforms } from './art.js';
import { part, merge, G } from './geo.js';
import { structMaterial } from './landmarks/common.js';
import { LAKE_C } from './layout.js';

const V = THREE.Vector3, FOG = 'float fade(vec3 p){ return exp(-length(p-cameraPosition)*uFade); }';
const add = (o) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, ...o });
const smooth = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

// ── 風の鯨 ──
function whaleGeo() {
  const P = [], N = [], A = [], ix = [], R = 34, S = 20, L = 78;          // 頭 z=-L*.42 → 尾 z=+L*.58
  const wid = (s) => 8.6 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.012 + s * 1.0)), 0.56) * (1 - smooth(0.5, 1, s) * 0.86), hei = (s) => wid(s) * (0.9 - 0.25 * s);
  for (let i = 0; i <= R; i++) for (let j = 0; j <= S; j++) {
    const s = i / R, a = j / S * Math.PI * 2, w = i === 0 || i === R ? 0.02 : wid(s), h = i === 0 || i === R ? 0.02 : hei(s), x = Math.sin(a) * w, c = Math.cos(a), y = c * h * (c < 0 ? 1.12 - 0.3 * smooth(0.3, 0.7, s) : 0.88) + 1.6 * Math.sin(s * 2.6) - 1.4 * (1 - s);
    P.push(x, y, (s - 0.42) * L); N.push(Math.sin(a), c, 0); A.push(s, a / 6.2832, 0);
    if (i < R && j < S) { const b = i * (S + 1) + j; ix.push(b, b + 1, b + S + 1, b + 1, b + S + 2, b + S + 1); }
  }
  // ひれ（胸 2・尾 2・背 1）：うすい板。A.z = はばたきの量
  const fin = (o, tip, back, sweep, n, s0, seg = 12) => { const base = P.length / 3; for (let i = 0; i <= seg; i++) { const k = i / seg, w = Math.sin(Math.min(1, 0.22 + k * 0.78) * Math.PI) * 0.9 + 0.1 * (1 - k); for (const e of [-1, 1]) { P.push(o[0] + tip[0] * k, o[1] + tip[1] * k - (n[1] ? 1.6 * k * k : 0), o[2] + tip[2] * k + sweep * k * k + e * back * w * 0.5); N.push(...n); A.push(s0, 0.25 + e * 0.12, k * (n[1] ? 1 : 0)); } if (i < seg) { const b = base + i * 2; ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } } };
  for (const d of [-1, 1]) { fin([d * 6.4, -3.4, -L * 0.17], [d * 23, -3, 4], 8.6, 11, [0, 1, 0], 0.26); fin([d * 0.6, 2.2, L * 0.555], [d * 14.5, 0.8, 2], 8.4, 6.5, [0, 1, 0], 0.98); }
  fin([0, 5.4, L * 0.2], [0, 5.4, 3], 6.4, 4, [1, 0, 0], 0.62, 6);
  // ひれと尾から長くたなびく光の帯（A.x > 1）
  for (const [x, y, z, w, len] of [[-28, -8, 3, 1.4, 96], [28, -8, 3, 1.4, 96], [-12, 2.6, L * 0.62, 2.2, 84], [12, 2.6, L * 0.62, 2.2, 84], [0, 2, L * 0.6, 1.4, 118]]) { const base = P.length / 3, n = 34; for (let i = 0; i <= n; i++) { const k = i / n; for (const e of [-1, 1]) { P.push(x * (1 + k * 0.16), y + e * w * 0.5 * (1 - k * 0.55), z + k * len); N.push(1, 0, 0); A.push(1.001 + k, 0.5 + e * 0.5, Math.abs(x) > 20 ? 1 : 0); } if (i < n) { const b = base + i * 2; ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(A, 3)); g.setIndex(ix); return g;
}
const whaleMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: true, side: THREE.DoubleSide,
  uniforms: { ...sharedUniforms(['uTime', 'uSunCol', 'uSkyCol', 'uFogCol']), uNight: { value: 0 }, uFade: { value: 0.0011 }, uSeed: { value: 0 } },
  vertexShader: `attribute vec3 aS; uniform float uTime, uSeed; varying vec3 vN, vW, vS, vL;
    void main(){ vec3 p=position; float s=min(aS.x,1.), t=uTime*.62+uSeed, r=max(0.,aS.x-1.); float k=s*s;
      float w=sin(t-s*2.7)*k; p.y+=w*7.5; p.x+=sin(t*.5-s*1.8)*k*2.4;
      if(aS.z>0.) p.y+=sin(t*.9-aS.z*1.1)*aS.z*aS.z*(aS.x<.6||aS.x>1.?7.5:1.5);
      if(r>0.){ p.y+=sin(uTime*.8-r*7.+position.x)*r*6.; p.x+=sin(uTime*.55-r*5.+position.x*.3)*r*7.; }
      vN=normalize(mat3(modelMatrix)*normal); vS=aS; vL=position; vec4 wp=modelMatrix*vec4(p,1.); vW=wp.xyz; gl_Position=projectionMatrix*viewMatrix*wp; }`,
  fragmentShader: `uniform float uTime,uNight,uFade; uniform vec3 uSunCol,uSkyCol,uFogCol; varying vec3 vN,vW,vS,vL; ${FOG}
    float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); }
    void main(){ vec3 v=normalize(cameraPosition-vW); float f=1.-abs(dot(normalize(vN),v)); float d=fade(vW);
      float up=vN.y*.5+.5, belly=smoothstep(.45,.0,up);
      if(vS.x>1.){ float r=vS.x-1.; float e=1.-abs(vS.y-.5)*2.; gl_FragColor=vec4(mix(vec3(.75,1.25,1.5),vec3(.6,.8,1.5),r),(1.-r)*(1.-r)*e*(.24+.4*uNight)*d); return; }
      vec3 c=mix(vec3(.2,.42,.78),vec3(.09,.2,.5),uNight); c=mix(c,mix(vec3(.96,.98,1.),vec3(.42,.8,1.),uNight),belly*.85);
      float gr=smoothstep(.82,1.,sin(vS.y*150.))*smoothstep(.62,.8,1.-up)*smoothstep(.02,.1,vS.x)*smoothstep(.55,.4,vS.x); c*=1.-.25*gr;
      c*=.55+.45*up; c=c*(uSkyCol*1.15+uSunCol*.55*max(up,.25)+.1)+vec3(.1,.22,.45)*uNight;
      // からだの星：ゆっくりまたたく点と、背をながれる光の筋
      vec2 q=vec2(vL.z*.42,vS.y*46.), ce=floor(q); float st=h(ce), tw=.5+.5*sin(uTime*(1.+st*2.)+st*40.); float dot1=smoothstep(.32,.0,length(fract(q)-.5))*step(.86,st)*tw;
      float line=pow(max(0.,1.-abs(sin(vS.y*18.8+sin(vL.z*.13+uTime*.25)*.9))*3.2),2.)*smoothstep(.1,.4,vS.x)*up*smoothstep(1.,.7,vS.x);
      float g=.25+uNight; c+=vec3(.65,1.35,1.6)*(dot1*1.7+line*.5)*g; c+=vec3(.5,1.,1.3)*pow(f,2.6)*(.35+.9*uNight);
      vec2 ey=vec2(vL.z+24.6,vL.y+2.1); float e2=length(ey); if(vS.x<.25&&vS.z<=0.){ c=mix(vec3(.02,.03,.08),c,smoothstep(.62,.78,e2)); c+=vec3(1.,1.2,1.3)*smoothstep(.2,.1,length(ey-vec2(-.2,.22)))*1.2; }
      c=mix(uFogCol,c,max(d,.72)); gl_FragColor=vec4(c,(vS.z>0.?.82:.94)*smoothstep(.0,.12,d)); }` });

// ── 夜の湖をおよぐ光の魚 ──
function fishSchool(rng, n, cx, cz, rx, rz, y) {
  const g = new THREE.InstancedBufferGeometry(); const p = [0, 0, -0.62, 0.16, 0.02, -0.1, 0, 0.26, -0.05, 0, 0, -0.62, 0, 0.26, -0.05, -0.16, 0.02, -0.1, 0, 0, -0.62, 0, -0.2, -0.05, 0.16, 0.02, -0.1, 0, 0, -0.62, -0.16, 0.02, -0.1, 0, -0.2, -0.05, 0.16, 0.02, -0.1, 0, 0, 0.5, 0, 0.26, -0.05, -0.16, 0.02, -0.1, 0, 0.26, -0.05, 0, 0, 0.5, 0.16, 0.02, -0.1, 0, -0.2, -0.05, 0, 0, 0.5, -0.16, 0.02, -0.1, 0, 0, 0.5, 0, -0.2, -0.05, 0, 0, 0.44, 0, 0.34, 0.95, 0, 0.05, 0.74, 0, 0, 0.44, 0, 0.05, 0.74, 0, -0.3, 0.92];
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); const a = new Float32Array(n * 4), b = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { const k = i / n; a[i * 4] = Math.floor(k * 3) * 2.09 + rng.range(0, 0.62) * (0.4 + rng.next()); a[i * 4 + 1] = rng.range(-7, 7); a[i * 4 + 2] = rng.range(-3.2, 3.6); a[i * 4 + 3] = rng.range(0.6, 1.5) * (rng.next() < 0.06 ? 1.6 : 1); b.set([rng.next(), rng.range(0.9, 1.1), rng.range(0, 6.28), rng.next()], i * 4); }
  g.setAttribute('aA', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aB', new THREE.InstancedBufferAttribute(b, 4)); g.instanceCount = n;
  const m = new THREE.Mesh(g, add({ uniforms: { ...sharedUniforms(['uTime']), uAmt: { value: 0 }, uC: { value: new THREE.Vector4(cx, y, cz, 0) }, uR: { value: new THREE.Vector2(rx, rz) }, uFade: { value: 0.0045 } },
    vertexShader: `attribute vec4 aA,aB; uniform float uTime; uniform vec4 uC; uniform vec2 uR; varying vec3 vW; varying float vK,vH; vec3 at(float u){ return vec3(sin(u)*(uR.x+aA.y),sin(u*2.+1.)*5.+sin(u*5.+aB.z)*1.1+aA.z,cos(u)*(uR.y+aA.y)); }
      void main(){ float u=aA.x+uTime*.052*aB.y; vec3 c=at(u), d=normalize(at(u+.02)-c), r=normalize(cross(d,vec3(0,1,0))), up=cross(r,d); vec3 p=position*aA.w; float w=sin(uTime*7.*aB.y+aB.z-position.z*3.2); p.x+=w*(position.z+.62)*.17*aA.w; vec3 q=uC.xyz+c+r*p.x+up*p.y-d*p.z; vW=q; vK=.6+.4*sin(uTime*1.4+aB.z); vH=aB.x; gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); }`,
    fragmentShader: `uniform float uAmt,uFade; varying vec3 vW; varying float vK,vH; ${FOG} void main(){ vec3 c=mix(vec3(.35,1.15,1.35),vec3(.95,.8,1.5),smoothstep(.55,.95,vH)); c=mix(c,vec3(1.5,1.2,.6),step(.93,vH)); gl_FragColor=vec4(c*vK*uAmt*.85*fade(vW),1.); }` }));
  m.frustumCulled = false; m.name = 'glow-fish'; return m;
}

// ── 浮かぶ小島と滝 ──
const ISLES = [[-150, 138, 322, 26, 3], [96, 172, 250, 17, 1], [214, 150, 372, 31, 4], [-330, 160, 196, 24, 2], [-372, 188, -178, 30, 3], [322, 178, -148, 34, 4], [168, 205, -238, 18, 1], [-118, 224, -296, 27, 2], [420, 142, 196, 20, 2], [-250, 206, 40, 13, 1]];
function isles(rng) {
  const P = [], falls = { p: [], u: [], ix: [] };
  const grass = (p, n) => { const k = 0.82 + 0.18 * Math.sin(p.x * 0.33 + p.z * 0.21); return n.y > 0.5 ? [0.25 * k, 0.56 * k, 0.2 * k] : n.y > 0.05 ? [0.3 * k, 0.42 * k, 0.2 * k] : [0.44 * k, 0.4 * k, 0.37 * k]; };
  const stone = (p, n) => { const s = 0.72 + 0.2 * Math.sin(p.y * 0.62 + p.x * 0.05) + 0.14 * n.y; return [0.66 * s, 0.56 * s, 0.48 * s + 0.05]; };
  for (const [x, y, z, r, nf] of ISLES) {
    P.push(part(G.cyl(r, r * 0.93, r * 0.16, 13), { pos: [x, y, z], color: grass, jitter: r * 0.055, jitterY: 0.5 }));
    // 下から見ても緑が見えるように、ふちから草とつるを垂らす
    for (let i = 0, n = 15; i < n; i++) { const b = i / n * 6.283 + rng.range(-0.12, 0.12), l = r * rng.range(0.14, 0.42), w = r * rng.range(0.16, 0.25); P.push(part(G.cone(w, l, 5, true), { pos: [x + Math.sin(b) * r * 0.93, y - l * 0.42, z + Math.cos(b) * r * 0.93], rot: [Math.PI, b, 0], scale: [1, 1, 1], color: (p, nn) => { const k = 0.74 + 0.2 * Math.sin(p.x * 0.5 + p.y * 0.7) + 0.12 * nn.y; return [0.27 * k, 0.56 * k, 0.2 * k]; }, jitter: r * 0.02 })); }
    P.push(part(G.ico(r * 0.42, 1), { pos: [x + r * 0.3, y + r * 0.04, z - r * 0.28], scale: [1.2, 0.5, 1.1], color: grass, jitter: r * 0.03 }));
    P.push(part(new THREE.CylinderGeometry(r * 0.93, r * 0.42, r * 0.66, 11, 2), { pos: [x, y - r * 0.4, z], color: stone, jitter: r * 0.1 }), part(G.cone(r * 0.46, r * 0.95, 8, true), { pos: [x + r * 0.05, y - r * 1.16, z], rot: [Math.PI, 0.4, 0.06], color: stone, jitter: r * 0.07 }));
    for (let i = 0; i < 4; i++) { const a = rng.range(0, 6.28), q = rng.range(0.25, 0.7) * r, h = rng.range(0.25, 0.55) * r; P.push(part(G.cone(r * 0.13, h, 6, true), { pos: [x + Math.sin(a) * q, y - r * 0.72 - h * 0.3, z + Math.cos(a) * q], rot: [Math.PI, a, 0], color: stone, jitter: r * 0.02 })); }
    for (let i = 0; i < 2; i++) { const a = rng.range(0, 6.28), q = rng.range(0.2, 0.5) * r; P.push(part(G.octa(r * 0.09), { pos: [x + Math.sin(a) * q, y - r * (0.95 + 0.2 * i), z + Math.cos(a) * q], scale: [0.7, 2.6, 0.7], rot: [0.2, a, 0.15], color: [0.45, 0.85, 1], glow: 1 })); }
    // 木と、花の色の茂み
    for (let i = 0, n = Math.round(r / 4.2); i < n; i++) { const a = rng.range(0, 6.28), q = Math.sqrt(rng.next()) * r * 0.76, tx = x + Math.sin(a) * q, tz = z + Math.cos(a) * q, h = rng.range(3.2, 6.6), pink = rng.next() < 0.36, C = new V(tx, y + r * 0.07 + h, tz); P.push(part(G.cyl(0.2, 0.42, h, 5), { pos: [tx, y + r * 0.07 + h / 2, tz], color: 0x6d4c34 })); for (let j = 0; j < 3; j++) { const b = j * 2.1 + a, w = h * rng.range(0.3, 0.44); P.push(part(G.ico(w, 1), { pos: [C.x + Math.sin(b) * w * 0.6, C.y + j * w * 0.24, C.z + Math.cos(b) * w * 0.6], scale: [1.15, 0.8, 1.15], smooth: C, color: (p, nn) => { const k = 0.7 + 0.4 * Math.max(0, nn.y); return pink ? [0.95 * k, 0.55 * k, 0.68 * k] : [0.28 * k, 0.58 * k, 0.24 * k]; }, jitter: w * 0.1 })); } }
    // くずれた石のアーチ
    if (r > 25) { const a = rng.range(0, 6.28), q = r * 0.35, ax = x + Math.sin(a) * q, az = z + Math.cos(a) * q, yy = y + r * 0.08; P.push(part(G.torus(4.2, 0.72, 5, 12, Math.PI * 0.82), { pos: [ax, yy + 3.4, az], rot: [0, a, 0], color: 0xcfc6b4, jitter: 0.12 }), part(G.box(1.5, 3.6, 1.6), { pos: [ax + Math.cos(a) * 4.2, yy + 1.8, az - Math.sin(a) * 4.2], rot: [0, a, 0], color: 0xc4baa7, jitter: 0.1 }), part(G.box(1.5, 2.2, 1.6), { pos: [ax - Math.cos(a) * 4.2, yy + 1.1, az + Math.sin(a) * 4.2], rot: [0.05, a, 0.06], color: 0xc4baa7, jitter: 0.1 })); }
    for (let f = 0; f < Math.min(2, nf); f++) { const a = Math.atan2(-x, 540 - z) + (f ? 1.2 : -0.35) + rng.range(-0.3, 0.3), w = r * rng.range(0.13, 0.2), H = r * rng.range(2.6, 3.8), sx = Math.cos(a), sz = -Math.sin(a), b0 = falls.p.length / 3; for (let i = 0; i <= 16; i++) { const k = i / 16, o = r * 0.95 + Math.sqrt(k) * r * 0.16; for (const e of [-1, 1]) { const ww = w * (0.5 + k * 0.55) * e; falls.p.push(x + Math.sin(a) * o + sx * ww, y + r * 0.07 - k * k * H * 0.5 - k * H * 0.5, z + Math.cos(a) * o + sz * ww); falls.u.push(e * 0.5 + 0.5, k * H); } if (i < 16) { const b = b0 + i * 2; falls.ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } } }
  }
  const land = new THREE.Mesh(merge(P), structMaterial({ glow: 0x8fe4ff, amt: 0.4, night: 0.75, fogMul: 0.42, rim: 0.4 })); land.name = 'isles'; land.frustumCulled = false;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(falls.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(falls.u, 2)); g.setIndex(falls.ix);
  const water = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...sharedUniforms(['uTime', 'uSunCol', 'uSkyCol', 'uFogCol']), uFade: { value: 0.0014 }, uNight: { value: 0 } },
    vertexShader: 'varying vec2 u; varying vec3 vW; void main(){ u=uv; vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float uTime,uFade,uNight; uniform vec3 uSunCol,uSkyCol,uFogCol; varying vec2 u; varying vec3 vW; ${FOG} float h(vec2 p){ return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){ float k=u.y, e=1.-pow(abs(u.x-.5)*2.,2.); float s=n(vec2(u.x*9.,k*.16-uTime*1.5))*.6+n(vec2(u.x*22.,k*.5-uTime*3.4))*.4; float a=e*smoothstep(.12,.7,s+.28)*exp(-k*.016)*smoothstep(0.,1.5,k); vec3 c=vec3(.93,.98,1.)*(uSkyCol*.95+uSunCol*.55+.06)+vec3(.1,.3,.4)*uNight; float d=fade(vW); gl_FragColor=vec4(mix(uFogCol,c,max(.4,d)),a*.85*smoothstep(.05,.3,d)); }` }));
  water.name = 'glow-falls'; water.frustumCulled = false; water.renderOrder = 2; return { land, water };
}

// ── 目に見える風：すっと走って、くるりと輪をえがく ──
function windLines(n) {
  const g = new THREE.InstancedBufferGeometry(), p = [], ix = [], M = 64; for (let i = 0; i <= M; i++) { p.push(i / M, -1, 0, i / M, 1, 0); if (i < M) { const b = i * 2; ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); const A = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), B = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); A.setUsage(THREE.DynamicDrawUsage); B.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aA', A); g.setAttribute('aB', B); g.instanceCount = n;
  const m = new THREE.Mesh(g, add({ uniforms: { uT: { value: 0 }, uCol: { value: new THREE.Color(1, 1, 1) } },
    vertexShader: `attribute vec4 aA,aB; uniform float uT; varying float vA,vS; const float P=6.28318;
      vec3 at(float u){ vec3 d=vec3(aB.x,0.,aB.y); float L=aB.z, r=L*.062, k=clamp((u-.5)/.16,0.,1.), a=k*P; float x=u<.5?u:u<.66?.5:u-.16; vec3 q=aA.xyz+d*(x*L)+vec3(0.,sin(u*7.+aB.w*9.)*L*.018,0.)+vec3(d.z,0.,-d.x)*sin(u*4.+aB.w*20.)*L*.035; if(aB.w>.45) q+=d*sin(a)*r+vec3(0.,(1.-cos(a))*r,0.); return q; }
      void main(){ float u=position.x, t=(uT-aA.w)/2.9; vec3 a=at(u), b=at(u+.006), T=normalize(b-a), v=cameraPosition-a; float D=length(v); vec3 s=normalize(cross(T,v/D)); float h=t*1.42; vA=smoothstep(h-.42,h-.05,u)*smoothstep(h,h-.03,u)*smoothstep(0.,.08,u)*smoothstep(1.,.82,u)*step(0.,t)*step(t,1.)*smoothstep(1.2,4.,D)*smoothstep(75.,35.,D); vS=position.y; gl_Position=projectionMatrix*viewMatrix*vec4(a+s*position.y*(.012+D*.0011)*(.3+.7*vA),1.); }`,
    fragmentShader: 'uniform vec3 uCol; varying float vA,vS; void main(){ gl_FragColor=vec4(uCol*vA*(1.-vS*vS)*.62,1.); }' }));
  m.frustumCulled = false; m.name = 'glow-wind'; return { mesh: m, A, B, n, end: new Float32Array(n) };
}

export function createWonder(env, ctx, world) {
  const group = new THREE.Group(); group.name = 'aw-wonder'; const rng = env.fork('wonder');
  const wg = whaleGeo(), whales = [1, 0.36, 0.3].map((s, i) => { const m = new THREE.Mesh(wg, whaleMat()); m.scale.setScalar(s); m.frustumCulled = false; m.renderOrder = 1; m.name = 'glow-whale'; m.material.uniforms.uSeed.value = i * 2.1; group.add(m); return m; });
  const fish = [fishSchool(rng, 150, LAKE_C.x, LAKE_C.z, 96, 158, 39), fishSchool(rng, 60, -430, 330, 60, 80, 34)]; group.add(...fish);
  const I = isles(rng); group.add(I.land, I.water); const W = windLines(14); group.add(W.mesh);
  // 目ざめた塔の光の柱と、島をわたる風の輪
  const beamG = new THREE.CylinderGeometry(1, 0.42, 1, 20, 1, true).translate(0, 0.5, 0), beams = [];
  const beamM = () => add({ uniforms: { ...sharedUniforms(['uTime']), uAmt: { value: 0 }, uFade: { value: 0.0012 } }, vertexShader: 'varying vec2 u; varying vec3 vW; varying float f; void main(){ u=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vec3 n=normalize(vec3(normal.x,0.,normal.z)); f=abs(dot(n,normalize(cameraPosition-vW))); gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform float uTime,uAmt,uFade; varying vec2 u; varying vec3 vW; varying float f; ${FOG} void main(){ float s=.62+.38*sin(u.x*12.566+u.y*22.-uTime*1.1), k=.7+.3*sin(u.x*31.4-u.y*40.+uTime*1.7); vec3 c=mix(vec3(1.5,1.1,.55),vec3(.55,1.2,1.4),smoothstep(.0,.5,u.y)); gl_FragColor=vec4(c*f*f*s*k*pow(1.-u.y,1.5)*smoothstep(0.,.02,u.y)*uAmt*max(.25,fade(vW)),1.); }` });
  for (const id of ['tower_meadow', 'tower_forest', 'tower_canyon', 'tower_peaks']) { const L = world.landmarks?.[id]; if (!L) continue; const m = new THREE.Mesh(beamG, beamM()); m.name = 'glow-beam'; m.frustumCulled = false; m.visible = false; m.scale.set(7, 330, 7); m.position.set(L.x, (L.y ?? world.heightAt(L.x, L.z)) + 24, L.z); group.add(m); beams.push({ r: id.slice(6), m, k: 0 }); }
  const waveG = new THREE.CylinderGeometry(1, 1, 1, 96, 1, true).translate(0, 0.5, 0), wave = new THREE.Mesh(waveG, add({ uniforms: { uK: { value: 0 }, uT: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform float uK,uT; varying vec2 u; void main(){ float s=.5+.5*sin(u.x*400.+u.y*9.+uT*6.), s2=.5+.5*sin(u.x*151.-u.y*5.-uT*3.); float a=pow(1.-u.y,2.2)*(1.-uK)*smoothstep(0.,.06,uK)*(.35+.65*s*s2); gl_FragColor=vec4(mix(vec3(.6,1.25,1.4),vec3(1.5,1.2,.7),1.-u.y)*a,1.); }' })); wave.visible = false; wave.frustumCulled = false; wave.name = 'glow-wave'; group.add(wave);
  let wT = -1, wPass = false; const P0 = new V();
  ctx.events?.on?.('tower:awake', (p) => { const b = beams.find((x) => 'tower_' + x.r === p.id || x.r === p.id); if (!b) return; wT = 0; wPass = false; wave.visible = true; wave.position.copy(b.m.position); });

  const p = new V(), q = new V(), cam = new V(); let t = 0, quality = 0, night = 0, seen = false, lookT = 0, towers = 0, pollT = 0;
  const path = (a, out) => out.set(LAKE_C.x + Math.sin(a) * 318, 176 + 15 * Math.sin(a * 3 + 0.6), LAKE_C.z + Math.cos(a) * 318);
  function update(view) {
    const dt = view.dt || 0; t += dt; night = view.st.night; const e = ctx.camera.matrixWorld.elements; cam.set(e[12], e[13], e[14]);
    const room = !!world.room; group.visible = !room; if (room) return;
    // 鯨の親子
    for (let i = 0; i < 3; i++) { const m = whales[i], a = -0.62 + t * 0.0125 - (i ? 0.1 + i * 0.045 : 0); path(a, p); path(a + 0.02, q); if (i) { p.y -= 13 - i * 9 + Math.sin(t * 0.31 + i) * 5; p.x += (i === 1 ? 26 : -20); q.y = p.y + Math.cos(t * 0.31 + i) * 0.4; q.x += (i === 1 ? 26 : -20); } m.position.copy(p); m.up.set(0, 1, 0); m.lookAt(p.x * 2 - q.x, p.y * 2 - q.y, p.z * 2 - q.z); m.rotateY(0); m.rotateZ(0.1 + 0.05 * Math.sin(t * 0.2)); m.material.uniforms.uNight.value = night; m.visible = i === 0 || quality < 2; }
    if (!seen && (lookT -= dt) <= 0) { lookT = 0.5; p.copy(whales[0].position).sub(cam); const d = p.length(); p.divideScalar(d); const f = -(p.x * e[8] + p.y * e[9] + p.z * e[10]); if (d < 420 && f > 0.86 && !ctx.game?.cine?.active) { seen = true; ctx.events?.emit?.('sky:whale', { pos: whales[0].position }); } }
    // 光の魚
    for (const f of fish) { const a = f.material.uniforms.uAmt; a.value += ((night > 0.3 ? night : 0) - a.value) * Math.min(1, dt * 0.8 + (view.jump ? 1 : 0)); f.visible = a.value > 0.02 && quality < 3; }
    I.water.material.uniforms.uNight.value = night;
    // 塔の光
    if ((pollT -= dt) <= 0) { pollT = 0.7; const T = ctx.game?.quest?.towers; towers = 0; for (const b of beams) { b.on = !!(T && T[b.r]); if (b.on) towers++; } }
    for (const b of beams) { b.k += ((b.on ? 1 : 0) - b.k) * Math.min(1, dt * 0.9 + (view.jump ? 1 : 0)); b.m.visible = b.k > 0.01; b.m.material.uniforms.uAmt.value = b.k * (0.32 + 0.6 * night); }
    if (wT >= 0) { wT += dt; const k = wT / 5.2, R = 6 + 460 * k * (0.5 + 0.5 * k); wave.scale.set(R, 60 - 22 * k, R); wave.position.y = -30 + (world.heightAt(cam.x, cam.z) || 0); wave.material.uniforms.uK.value = k; wave.material.uniforms.uT.value = wT; const D = Math.hypot(cam.x - wave.position.x, cam.z - wave.position.z); if (!wPass && R > D) { wPass = true; for (let i = 0; i < 5; i++) world.fx?.emit?.('petal', P0.set(cam.x + (Math.random() - 0.5) * 12, cam.y + Math.random() * 3, cam.z + (Math.random() - 0.5) * 12), { count: 18, speed: 6, life: 4 }); ctx.audio?.play?.('gust', { gain: 0.9 }); } if (k >= 1) { wT = -1; wave.visible = false; } }
    // 風：塔が目ざめるほど、よく見えるようになる
    const L = Math.min(W.n, quality > 1 ? 3 : 3 + towers * 2 + (ctx.player?.gliding ? 3 : 0)), wd = U.uWind.value, base = Math.atan2(wd.x, wd.y); W.mesh.material.uniforms.uT.value = t; W.mesh.material.uniforms.uCol.value.setRGB(0.55 + 0.4 * (1 - night), 0.85 + 0.12 * (1 - night), 1); let dirty = false;
    for (let i = 0; i < W.n; i++) if (t > W.end[i]) { W.end[i] = t + 2.9 + Math.random() * 2.4; if (i >= L) { W.A.setW(i, -99); dirty = true; continue; } const a = Math.random() * 6.283, r = 6 + Math.random() * 26, x = cam.x + Math.sin(a) * r, z = cam.z + Math.cos(a) * r, d = base + (Math.random() - 0.5) * 0.5, len = 15 + Math.random() * 17; const y = Math.max(world.heightAt(x, z) + 0.9, cam.y - 1.4) + Math.random() * 4.6; W.A.setXYZW(i, x - Math.sin(d) * len * 0.5, y, z - Math.cos(d) * len * 0.5, t + Math.random() * 0.8); W.B.setXYZW(i, Math.sin(d), Math.cos(d), len, Math.random()); dirty = true; }
    if (dirty) W.A.needsUpdate = W.B.needsUpdate = true;
  }
  return { group, update, whales, setQuality(l) { quality = l; } };
}
