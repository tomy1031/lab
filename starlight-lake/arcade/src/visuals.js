import * as THREE from 'three';

// Shaders for the arcade's objects. The bubbles carry the contrast stimulus: a luminance
// grating in the bubble's own colour (lighter and darker bands of one hue), computed in linear
// light and dithered, like the Gabor patches in Starlight Lake. Everything decorative stays
// outside the striped disc.

// colours written straight to the framebuffer (these shaders do no colour-space conversion)
const raw = (hex) => new THREE.Color().setHex(hex, THREE.LinearSRGBColorSpace);

const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const ENC = /* glsl */`
vec3 encodeSRGB(vec3 c){ c = clamp(c, 0.0, 1.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }`;

// linear colours, scaled so the brightest stripe still fits the display at full contrast
export const BUBBLE_COLORS = [
  [0.52, 0.2, 0.32], [0.2, 0.36, 0.52], [0.2, 0.46, 0.32], [0.5, 0.42, 0.14], [0.36, 0.26, 0.52],
];

const DISC = 0.335;   // radius of the striped disc, in quad units; the glass goes on to about 0.46

export class Bubble {
  constructor(color, golden = false) {
    this.uniforms = {
      uColor: { value: new THREE.Vector3(...color) }, uContrast: { value: 0 }, uCycles: { value: 4 }, uSigma: { value: 0.15 },
      uOrient: { value: 0 }, uPhase: { value: Math.random() * 6.28 }, uOpacity: { value: 1 }, uTime: { value: 0 }, uHover: { value: 0 },
      uGold: { value: golden ? 1 : 0 }, uSeed: { value: Math.random() * 10 }, uWobble: { value: 0.6 }, uPop: { value: 0 }, uHole: { value: new THREE.Vector2() },
    };
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, premultipliedAlpha: true,
      vertexShader: VS,
      fragmentShader: /* glsl */`
        uniform vec3 uColor; uniform float uContrast, uCycles, uSigma, uOrient, uPhase, uOpacity, uTime, uHover, uGold, uSeed, uWobble, uPop; uniform vec2 uHole;
        varying vec2 vUv;
        ${ENC}
        void main(){
          vec2 p = vUv - 0.5;
          float r = length(p);
          float a = atan(p.y, p.x);
          float s = sin(uOrient), c = cos(uOrient);
          float x = c * p.x + s * p.y;
          float ph = 6.2831853 * uCycles * x + uPhase;
          // fade stripes only as they approach the pixel limit (~3 px per cycle)
          float aa = smoothstep(2.8, 1.6, fwidth(ph));
          float R = ${DISC};
          // broad envelope so the stripes fill most of the bubble, tapered to the edge
          float env = exp(-(r * r) / (2.0 * uSigma * uSigma)) * smoothstep(R, R * 0.7568, r);
          vec3 col = encodeSRGB(uColor * (1.0 + uContrast * aa * env * sin(ph)));
          col += (hash12(gl_FragCoord.xy + fract(uTime * 7.0) * 113.0) - 0.5) / 255.0;
          float disc = smoothstep(R, R * 0.9595, r);
          // The glass around the striped disc: the film curves away, thins to clear and gathers its
          // colours at a trembling edge. Up to R nothing here is added to the stripes.
          float edge = 0.462 + 0.0085 * uWobble * (sin(a * 2.0 + uTime * 2.6 + uSeed) + 0.7 * sin(a * 3.0 - uTime * 3.7 + uSeed * 2.0)) + 0.008 * uHover;
          float px = fwidth(r), t = clamp((r - R) / (edge - R), 0.0, 1.0);
          float shell = (1.0 - disc) * smoothstep(edge + px, edge - px, r);
          vec2 g = p / max(r, 1e-4);
          vec3 film = encodeSRGB(uColor), deep = film * film * 0.8;
          vec3 irid = 0.62 + 0.38 * cos(vec3(0.0, 2.1, 4.2) + t * 4.2 + a + uTime * 0.7 + uSeed);
          vec3 gold = mix(vec3(1.0, 0.72, 0.2), vec3(1.0, 0.93, 0.6), 0.5 + 0.5 * sin(a * 5.0 - uTime * 3.0));
          vec3 rimC = mix(irid, gold, uGold * 0.85);
          float lit = dot(g, vec2(-0.6, 0.8));
          vec3 body = mix(film * (1.03 + 0.1 * lit), rimC, smoothstep(0.35, 0.85, t));
          body = mix(body, deep, 0.7 * smoothstep(0.9, 1.0, t)) + vec3(0.22) * uHover;           // a dark line so it stands out on clouds
          float see = mix(1.0, 0.5, smoothstep(0.0, 0.5, t)) + 0.5 * smoothstep(0.55, 0.95, t) + 0.3 * uGold;
          // window light: a long glint at the upper left, its echo at the lower right
          float glint = smoothstep(0.8, 0.88, lit) * smoothstep(0.17, 0.27, t) * smoothstep(0.66, 0.56, t);
          float echo = smoothstep(0.85, 0.97, dot(g, vec2(0.6, -0.8))) * smoothstep(0.3, 0.45, t) * smoothstep(0.68, 0.5, t) * 0.75;
          float dotg = smoothstep(0.024, 0.016, length(p - vec2(-0.385, 0.045)));
          float white = clamp(glint + echo + dotg, 0.0, 1.0);
          body = mix(clamp(body, 0.0, 1.0), vec3(1.0), white);
          float sa = shell * clamp(max(see, white), 0.0, 1.0);
          vec3 outc = col * disc + body * sa; float outa = disc + sa;
          if (uPop > 0.0) {
            // popped: a hole tears open from where it was touched, its lip bright
            float ragged = 0.035 * sin(atan(p.y - uHole.y, p.x - uHole.x) * 7.0 + uSeed) + 0.02 * sin(a * 11.0);
            float h = length(p - uHole) + ragged - uPop * 0.95;
            float keep = smoothstep(0.0, 0.02, h);
            outc = mix(outc, vec3(1.0) * outa, exp(-pow(abs(h) / 0.045, 2.0))) * keep; outa *= keep;
          }
          gl_FragColor = vec4(outc, outa) * uOpacity;
        }`,
    }));
    this.mesh.renderOrder = 20;
  }
  /** sf cycles/deg, contrast, ori deg, discDeg = visual size of the striped disc, dist metres. */
  set({ sf, contrast, ori, discDeg, dist }) {
    const quadDeg = discDeg / (2 * DISC);
    this.uniforms.uCycles.value = sf * quadDeg;
    this.uniforms.uSigma.value = DISC / 1.9;
    this.uniforms.uContrast.value = contrast;
    this.uniforms.uOrient.value = THREE.MathUtils.degToRad(ori);
    const size = 2 * dist * Math.tan(THREE.MathUtils.degToRad(quadDeg) / 2);
    this.mesh.scale.set(size, size, 1);
    this.radiusM = size * DISC * 1.189;                  // to the outer rim: what a finger touches
  }
}

/**
 * Ring Rush target: a dark Landolt C on a white board. The C is always 0.4 of `size` across; that
 * is what is being read, and `fit` never changes it. The board around it is a thick coloured rim
 * with a soft shade behind it (so it stands off white clouds), and far away a ring of light in the
 * lane's colour shows where to look.
 */
export class TargetDisc {
  constructor(color) {
    this.uniforms = { uGap: { value: 0 }, uColor: { value: raw(color) }, uOpacity: { value: 1 }, uFlash: { value: 0 }, uFlashColor: { value: raw(0x7dffb0) }, uTime: { value: 0 }, uGold: { value: 0 }, uHover: { value: 0 }, uSpan: { value: 1.6 }, uFind: { value: 0 } };
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, premultipliedAlpha: true,
      vertexShader: VS,
      fragmentShader: /* glsl */`
        uniform float uGap, uOpacity, uFlash, uTime, uGold, uHover, uSpan, uFind; uniform vec3 uColor, uFlashColor; varying vec2 vUv;
        void main(){
          vec2 p = (vUv - 0.5) * uSpan; float r = length(p); float px = fwidth(r), a = atan(p.y, p.x);     // 1 = the board's size
          float face = smoothstep(0.31 + px, 0.31 - px, r);
          float board = smoothstep(0.47 + px, 0.47 - px, r);
          float Ro = 0.2, g = Ro * 2.0 / 5.0, Ri = Ro - g;
          float ring = smoothstep(Ro + px, Ro - px, r) * smoothstep(Ri - px, Ri + px, r);
          float ang = uGap * 1.5707963; vec2 d = vec2(cos(ang), sin(ang));
          float gap = smoothstep(g * 0.5 + px, g * 0.5 - px, abs(dot(p, vec2(-d.y, d.x)))) * step(0.0, dot(p, d));
          vec3 rimC = mix(uColor, vec3(1.0, 0.74, 0.2), uGold);
          vec3 col = mix(vec3(1.0), vec3(0.07, 0.09, 0.2), ring * (1.0 - gap));
          col = mix(col, uFlashColor, uFlash * 0.5);
          // the rim: a rounded tyre, lit from above, with a white seam and a dark outer edge
          float s = clamp((r - 0.31) / 0.16 * 2.0 - 1.0, -1.0, 1.0), nz = sqrt(1.0 - s * s), up = p.y / max(r, 1e-4) * s;
          vec3 tyre = rimC * (0.76 + 0.26 * nz + 0.24 * up) * (1.0 + 0.35 * uHover) + vec3(1.0) * pow(clamp(0.72 * nz + 0.7 * up, 0.0, 1.0), 14.0) * 0.8;
          tyre += vec3(1.0, 0.95, 0.7) * uGold * pow(0.5 + 0.5 * sin(a * 6.0 - uTime * 6.0), 6.0) * 0.7;
          tyre = mix(tyre, vec3(0.1, 0.12, 0.28), smoothstep(0.445 - px, 0.445 + px, r));
          tyre = mix(tyre, uFlashColor, uFlash * 0.5);
          vec3 outc = mix(tyre, col, face) * board; float alpha = board;
          // shade behind the board, and a glow that grows when it is the one your flick will reach
          float o = max(r - 0.47, 0.0), rest = (1.0 - board) * smoothstep(uSpan * 0.5, uSpan * 0.4, r);
          float shade = exp(-o * o * 60.0) * 0.38 * rest, glow = exp(-o * (11.0 - 4.0 * uHover)) * (0.5 + 0.5 * uHover) * rest;
          outc += vec3(0.2, 0.24, 0.5) * shade * (1.0 - glow) + mix(rimC, vec3(1.0), 0.15) * glow; alpha += shade * (1.0 - glow) + glow;
          // far off: the finder ring, about 3 degrees across whatever the size of the board
          float fr = uSpan * 0.44, fw = uSpan * 0.022, beat = 0.75 + 0.25 * sin(uTime * 5.0);
          float find = (smoothstep(fw + px, fw - px, abs(r - fr)) + 0.3 * smoothstep(fr, fr * 0.75, r) * smoothstep(0.5, 1.0, r / fr)) * uFind * beat * (1.0 - board);
          outc = outc * (1.0 - find) + rimC * find; alpha = alpha * (1.0 - find) + find;
          gl_FragColor = vec4(outc, min(alpha, 1.0)) * uOpacity;
        }`,
    }));
    this.mesh.renderOrder = 15;
  }
  /** size: metres, as before (the C is 0.4 of it); dist: metres to the eye. */
  fit(size, dist) {
    const far = 2 * dist * Math.tan(THREE.MathUtils.degToRad(1.75));      // room for the finder ring
    const span = Math.max(1.6, far / size);
    this.uniforms.uSpan.value = span;
    this.uniforms.uFind.value = THREE.MathUtils.smoothstep(span, 1.65, 2.6) * 0.8;
    this.mesh.scale.setScalar(size * span);
  }
}

/** A lane for Ring Rush: a soft ribbon over the clouds with light running along it toward you. */
export function laneMaterial(color, uTime) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: raw(color) }, uTime }, transparent: true, depthWrite: false, premultipliedAlpha: true, side: THREE.DoubleSide,
    vertexShader: VS,
    fragmentShader: /* glsl */`
      uniform vec3 uColor; uniform float uTime; varying vec2 vUv;
      void main(){
        float x = abs(vUv.x - 0.5) * 2.0;
        float side = smoothstep(1.0, 0.9, x), edge = smoothstep(0.72, 0.86, x) * side;
        float run = pow(0.5 + 0.5 * sin((vUv.y * 9.0 + uTime * 0.9) * 6.2831853), 10.0) * smoothstep(0.75, 0.3, x);
        float a = (0.2 * side + 0.6 * edge + 0.4 * run) * smoothstep(0.0, 0.12, vUv.y) * smoothstep(1.0, 0.9, vUv.y);
        gl_FragColor = vec4(mix(uColor, vec3(1.0), run * 0.6) * a, a);
      }`,
  });
}

/** Flash Count's window: a pane of quiet night behind the stars, so they are not lost among the clouds. */
export class NightPane {
  constructor(color) {
    this.uniforms = { uColor: { value: raw(color) }, uTime: { value: 0 }, uA: { value: 0 }, uLit: { value: 0 }, uAspect: { value: 1.45 } };
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, premultipliedAlpha: true,
      vertexShader: VS,
      fragmentShader: /* glsl */`
        uniform vec3 uColor; uniform float uTime, uA, uLit, uAspect; varying vec2 vUv;
        void main(){
          vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0) * 2.4, b = vec2(uAspect, 1.0) - 0.5;
          float d = length(max(abs(p) - b, 0.0)) - 0.5, px = fwidth(p.y);             // rounded pane, 0 on its edge
          float pane = smoothstep(px, -px, d);
          vec3 c = mix(vec3(0.05, 0.07, 0.24), vec3(0.17, 0.15, 0.42), smoothstep(1.0, -1.0, p.y));
          float s = clamp((d + 0.045) / 0.045, -1.0, 1.0), frame = smoothstep(px, -px, abs(d + 0.045) - 0.045);
          vec3 rim = uColor * (0.75 + 0.3 * sqrt(1.0 - s * s)) + vec3(0.45) * pow(max(0.0, 1.0 - abs(s + 0.2) * 1.4), 3.0) + vec3(0.35) * uLit;
          c = mix(c + uColor * uLit * 0.12, rim, frame);
          float shade = exp(-max(d, 0.0) * 14.0) * smoothstep(0.2, 0.0, d) * 0.35 * (1.0 - pane);
          gl_FragColor = vec4(c * pane + vec3(0.25, 0.25, 0.55) * shade, pane + shade) * uA;
        }`,
    }));
    this.mesh.renderOrder = 12;
  }
}

/** Depth Order ball: one flat colour and a white rim, the same for every ball but the colour. */
export class FlatBall {
  constructor(color) {
    this.uniforms = { uColor: { value: raw(color) }, uOpacity: { value: 1 }, uFlash: { value: 0 }, uHover: { value: 0 } };
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, premultipliedAlpha: true,
      vertexShader: VS,
      fragmentShader: /* glsl */`
        uniform vec3 uColor; uniform float uOpacity, uFlash, uHover; varying vec2 vUv;
        void main(){
          vec2 p = vUv - 0.5; float r = length(p); float px = fwidth(r);
          float disc = smoothstep(0.42 + px, 0.42 - px, r);
          float rim = smoothstep(0.42 + px, 0.42 - px, r) - smoothstep(0.37 + px, 0.37 - px, r);
          vec3 c = mix(uColor, vec3(1.0), rim * (0.8 + 0.2 * uHover));
          c = mix(c, vec3(1.0), uFlash * 0.6);
          float halo = exp(-pow(max(r - 0.42, 0.0) * 18.0, 2.0)) * (1.0 - disc) * (0.15 + 0.5 * uHover + uFlash);
          gl_FragColor = vec4(c * disc + vec3(1.0) * halo, disc) * uOpacity;
        }`,
    }));
    this.mesh.renderOrder = 16;
  }
}

/** A five-pointed star with a soft glow. */
export class Star {
  constructor(color = 0xffd45e) {
    this.uniforms = { uColor: { value: raw(color) }, uOpacity: { value: 1 }, uSpin: { value: 0 } };
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, premultipliedAlpha: true,
      vertexShader: VS,
      fragmentShader: /* glsl */`
        uniform vec3 uColor; uniform float uOpacity, uSpin; varying vec2 vUv;
        void main(){
          vec2 p = (vUv - 0.5) * 2.0; float r = length(p); float a = atan(p.y, p.x) + uSpin;
          float k = 0.62 + 0.38 * cos(5.0 * a);              // star radius by angle
          float edge = 0.62 * (0.55 + 0.45 * pow(0.5 + 0.5 * cos(5.0 * a), 2.0));
          float px = fwidth(r) * 1.5;
          float body = smoothstep(edge + px, edge - px, r);
          float line = smoothstep(edge * 1.18 + px, edge * 1.18 - px, r) - body;    // dark outline
          vec3 c = mix(uColor, vec3(1.0), smoothstep(edge * 0.6, 0.0, r) * 0.6);
          gl_FragColor = vec4(c * body + vec3(0.12, 0.15, 0.3) * line, body + line) * uOpacity;
        }`,
    }));
    this.mesh.renderOrder = 18;
  }
}

/** Side Catch's buddy: a round friend with one big eye. Blue = go, red with frowning brows = stop. */
export class Buddy {
  constructor() {
    this.uniforms = { uBlink: { value: 0 }, uAngry: { value: 0 }, uLook: { value: new THREE.Vector2() }, uOpacity: { value: 1 }, uTime: { value: 0 } };
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, premultipliedAlpha: true,
      vertexShader: VS,
      fragmentShader: /* glsl */`
        uniform float uBlink, uAngry, uOpacity, uTime; uniform vec2 uLook; varying vec2 vUv;
        float circ(vec2 p, float r, float px){ return smoothstep(r + px, r - px, length(p)); }
        void main(){
          vec2 p = (vUv - 0.5) * 2.0; float px = fwidth(p.x) * 1.5;
          p.y += 0.03 * sin(uTime * 2.0);
          vec3 bodyC = mix(vec3(0.33, 0.62, 1.0), vec3(1.0, 0.32, 0.36), uAngry);
          float body = circ(p, 0.86, px);
          float shadeB = 0.85 + 0.15 * smoothstep(0.9, -0.6, p.y);
          vec3 c = bodyC * shadeB;
          vec2 e = p - vec2(0.0, 0.05);
          float white = circ(e, 0.5, px);
          vec2 ip = e - uLook * 0.14;
          float iris = circ(ip, 0.26, px), pupil = circ(ip, 0.12, px), shine = circ(ip - vec2(-0.08, 0.1), 0.06, px);
          vec3 eyeC = mix(vec3(1.0), mix(vec3(0.1, 0.3, 0.75), vec3(0.6, 0.1, 0.1), uAngry), iris);
          eyeC = mix(eyeC, vec3(0.03), pupil); eyeC = mix(eyeC, vec3(1.0), shine);
          float lid = step(0.5 * (1.0 - uBlink), abs(e.y)) * white;    // eyelids close from both sides
          c = mix(c, eyeC, white * (1.0 - lid));
          // frowning brows when red
          vec2 b1 = p - vec2(-0.28, 0.66), b2 = p - vec2(0.28, 0.66);
          float brow = uAngry * (smoothstep(0.06 + px, 0.06 - px, abs(b1.y + b1.x * 0.5)) * step(abs(b1.x), 0.22)
                              + smoothstep(0.06 + px, 0.06 - px, abs(b2.y - b2.x * 0.5)) * step(abs(b2.x), 0.22));
          c = mix(c, vec3(0.25, 0.05, 0.08), brow);
          float halo = exp(-pow(max(length(p) - 0.86, 0.0) * 6.0, 2.0)) * (1.0 - body) * 0.5;
          gl_FragColor = vec4(c * body + bodyC * halo, body) * uOpacity;
        }`,
    }));
    this.mesh.renderOrder = 19;
  }
}
