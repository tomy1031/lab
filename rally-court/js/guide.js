// js/guide.js — the first minutes in VR: a small board that stands in front of you (low, so the court stays open)
// and shows with two pictures how to serve and how to get to the ball. It goes away once you have done it a few
// times, and comes back if you stand holding the ball for a while. What you have learned is remembered on the device.
import * as THREE from 'three';
import { CanvasPanel, FONT, rr } from './hud.js';

const KEY = 'rally-court:learned';
const MINT = '#7fffd4', GOLD = '#ffd23f', DIM = '#8ea0bd';

/** how often you have done a thing (kept in localStorage) */
export class Learned {
  constructor() { this.v = {}; try { this.v = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { /* private mode */ } }
  get(k) { return this.v[k] | 0; }
  add(k) { if (this.get(k) > 9) return; this.v[k] = this.get(k) + 1; try { localStorage.setItem(KEY, JSON.stringify(this.v)); } catch { /* ignore */ } }
}

export const MOVE_HINT = {
  step: 'その場で足踏みすると、緑の輪まで走る',
  auto: '緑の輪までは 自動で走る。ねらって振るだけ',
  dpad: 'スティックを倒して、緑の輪まで走る',
};

export class Guide {
  constructor(scene) {
    this.panel = new CanvasPanel(1024, 600, 1.28, 0.75, { transparent: true });
    this.mesh = this.panel.mesh;
    this.mesh.renderOrder = 9;
    this.mesh.visible = false;
    this.a = 0;
    this.kind = null;
    scene.add(this.mesh);
  }

  /** kind: null | 'toss' | 'hit' (the two steps of the serve) | 'move'; text: { off: 左/右 (the tossing hand), move } */
  update(dt, kind, camera, body, text) {
    if (kind) {
      if (this.a <= 0) {
        // stand it in front of you, toward the net
        const s = 1.95;
        this.mesh.position.set(body.x, 0.98, body.z - s);
        this.mesh.rotation.set(-0.22, 0, 0, 'YXZ');
      }
      this.kind = kind;
      this.panel.draw(`${kind}|${text.off}|${text.move}`, (g, w, h) => this.paint(g, w, h, kind, text));
    }
    this.a = Math.max(0, Math.min(1, this.a + (kind ? dt / 0.25 : -dt / 0.3)));
    this.mesh.visible = this.a > 0;
    this.mesh.material.opacity = this.a;
  }

  paint(g, w, h, kind, text) {
    g.clearRect(0, 0, w, h);
    rr(g, 6, 6, w - 12, h - 12, 40); g.fillStyle = 'rgba(8,16,30,0.86)'; g.fill();
    g.lineWidth = 4; g.strokeStyle = 'rgba(127,255,212,0.55)'; g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (kind === 'move') {
      runner(g, w / 2, 190, 1.5, text.key);
      g.fillStyle = '#ffffff'; g.font = `800 50px ${FONT}`;
      const [a, b] = split(text.move);
      g.fillText(a, w / 2, b ? 420 : 460, w - 80);
      if (b) g.fillText(b, w / 2, 500, w - 80);
      return;
    }
    const cell = (x, on, n, pic, l1, l2) => {
      const cw = 470, ch = 440;
      rr(g, x, 34, cw, ch, 28); g.fillStyle = on ? 'rgba(127,255,212,0.13)' : 'rgba(255,255,255,0.04)'; g.fill();
      if (on) { g.lineWidth = 6; g.strokeStyle = MINT; g.stroke(); }
      g.globalAlpha = on ? 1 : 0.55;
      g.fillStyle = on ? MINT : DIM; g.beginPath(); g.arc(x + 52, 86, 30, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#0a1422'; g.font = `900 40px ${FONT}`; g.fillText(n, x + 52, 88);
      pic(g, x + cw / 2 + 10, 200);
      g.fillStyle = '#ffffff'; g.font = `800 44px ${FONT}`;
      g.fillText(l1, x + cw / 2, 366, cw - 36); g.fillText(l2, x + cw / 2, 426, cw - 36);
      g.globalAlpha = 1;
    };
    cell(34, kind === 'toss', '1', toss, `${text.off}手のトリガーを`, 'にぎって はなす');
    cell(520, kind === 'hit', '2', hit, '落ちてきた球を', '高いところで打つ');
    g.fillStyle = GOLD; g.font = `700 36px ${FONT}`;
    g.fillText(text.move, w / 2, 526, w - 80);
  }
}

function split(s) { const i = s.indexOf('、') >= 0 ? s.indexOf('、') + 1 : s.indexOf('。') + 1; return i > 0 ? [s.slice(0, i), s.slice(i).trim()] : [s, '']; }
function ball(g, x, y, r) { g.fillStyle = '#d7ec3a'; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#ffffff'; g.lineWidth = 3; g.beginPath(); g.arc(x - r * 0.95, y, r * 0.9, -0.8, 0.8); g.stroke(); }
function arrow(g, x, y0, y1, col) {
  const s = Math.sign(y1 - y0); g.strokeStyle = g.fillStyle = col; g.lineWidth = 9; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y1 - s * 18); g.stroke();
  g.beginPath(); g.moveTo(x, y1); g.lineTo(x - 17, y1 - s * 26); g.lineTo(x + 17, y1 - s * 26); g.fill();
}
/** an open hand and the ball going up from it */
function toss(g, x, y) {
  g.strokeStyle = '#e8b48e'; g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = 34;
  g.beginPath(); g.moveTo(x - 118, y + 108); g.lineTo(x - 44, y + 74); g.stroke();
  g.lineWidth = 46; g.beginPath(); g.moveTo(x - 40, y + 76); g.lineTo(x + 26, y + 76); g.stroke();
  g.lineWidth = 17; for (const [a, b] of [[58, 66], [72, 54], [84, 38]]) { g.beginPath(); g.moveTo(x + 24, y + 74); g.lineTo(x + a, y + b); g.stroke(); }
  g.beginPath(); g.moveTo(x - 24, y + 62); g.lineTo(x - 42, y + 30); g.stroke();
  arrow(g, x + 8, y + 26, y - 62, '#ffffff');
  ball(g, x + 8, y - 96, 28);
}
/** a racket reaching up to a falling ball */
function hit(g, x, y) {
  g.save(); g.translate(x - 26, y + 26); g.rotate(0.42);
  g.strokeStyle = '#dfe8f5'; g.lineWidth = 3;
  for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i * 15, -104); g.lineTo(i * 15, -8); g.moveTo(-40, -56 + i * 18); g.lineTo(40, -56 + i * 18); g.stroke(); }
  g.strokeStyle = '#3d7fd6'; g.lineWidth = 11; g.beginPath(); g.ellipse(0, -56, 43, 56, 0, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.moveTo(-18, -4); g.lineTo(0, 30); g.lineTo(18, -4); g.stroke();
  g.strokeStyle = '#f2f2ee'; g.lineWidth = 17; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 34); g.lineTo(0, 92); g.stroke();
  g.restore();
  ball(g, x + 88, y - 42, 28); arrow(g, x + 88, y - 118, y - 78, '#ffffff');
}
/** a running figure and the ring on the court */
function runner(g, x, y, s, key) {
  g.save(); g.translate(x, y); g.scale(s, s);
  g.strokeStyle = MINT; g.lineWidth = 9; g.beginPath(); g.ellipse(74, 82, 62, 17, 0, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = '#ffffff'; g.fillStyle = '#ffffff'; g.lineWidth = 17; g.lineCap = g.lineJoin = 'round';
  g.beginPath(); g.arc(-38, -76, 18, 0, Math.PI * 2); g.fill();
  const line = (...p) => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
  line(-46, -40, -56, 14); line(-46, -36, -14, -20, 2, -38); line(-46, -36, -80, -20, -92, 4);
  line(-56, 14, -22, 28, -28, 70); line(-56, 14, -76, 48, -110, 52);
  if (key === 'step') { g.strokeStyle = GOLD; g.lineWidth = 7; line(-134, 20, -134, 62); line(-150, 34, -150, 62); }
  g.restore();
}
