// js/hud.js — what is written in the stadium: the big scoreboard behind the CPU, the speed gun's board by the
// net (your last shot), the line calls above the net, and a small panel on your free wrist (move mode, speed, cadence, the
// last shot, tips). Canvas textures, redrawn only when something changed.
import * as THREE from 'three';
import { COURT } from './physics.js';

export const FONT = '"Hiragino Sans","Noto Sans JP","Noto Sans CJK JP","Yu Gothic",system-ui,sans-serif';

export class CanvasPanel {
  constructor(w, h, mw, mh, opt = {}) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = w; this.canvas.height = h;
    this.g = this.canvas.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 4;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(mw, mh), new THREE.MeshBasicMaterial({ map: this.tex, transparent: !!opt.transparent, depthWrite: !opt.transparent, toneMapped: false, side: opt.double ? THREE.DoubleSide : THREE.FrontSide }));
    this.key = '';
  }
  /** redraw only if key changed */
  draw(key, fn) {
    if (key === this.key) return;
    this.key = key;
    fn(this.g, this.canvas.width, this.canvas.height);
    this.tex.needsUpdate = true;
  }
}

export function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); }

export class Hud {
  constructor(scene) {
    this.scene = scene;
    // big scoreboard above the far windscreen
    this.board = new CanvasPanel(1024, 512, 9.6, 4.8);
    this.board.mesh.position.set(0, 6.2, -COURT.fenceZ - 3.2);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(10.1, 5.3, 0.4), new THREE.MeshLambertMaterial({ color: 0xf0f5f9 }));
    frame.position.set(0, 6.2, -COURT.fenceZ - 3.45);
    scene.add(frame, this.board.mesh);
    // courtside board by the net post on your right
    this.side = new CanvasPanel(640, 384, 2.0, 1.2);
    this.side.mesh.position.set(COURT.netEndX + 1.4, 1.42, 0.6);
    this.side.mesh.rotation.y = -0.6;
    const sframe = new THREE.Mesh(new THREE.BoxGeometry(2.14, 1.34, 0.12), frame.material);
    sframe.position.copy(this.side.mesh.position); sframe.rotation.y = -0.6; sframe.translateZ(-0.07);
    const sleg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.8, 0.12), frame.material);
    sleg.position.set(this.side.mesh.position.x, 0.4, this.side.mesh.position.z);
    scene.add(sframe, sleg, this.side.mesh);
    // calls above the net
    this.call = new CanvasPanel(1024, 256, 6.4, 1.6, { transparent: true });
    this.call.mesh.position.set(0, 5.4, -1);
    this.call.mesh.renderOrder = 10;
    this.call.mesh.material.depthTest = false;
    scene.add(this.call.mesh);
    this.callT = 0;
    // wrist panel (attached by the game to your free hand)
    this.wrist = new CanvasPanel(512, 320, 0.135, 0.084, { transparent: true });
    this.wrist.mesh.renderOrder = 11;
    this.tip = '';
    this.welcome();
  }

  /** before the first ball */
  welcome() {
    this.board.draw('welcome', (g, w, h) => {
      const bg = g.createLinearGradient(0, 0, w, h); bg.addColorStop(0, '#0f4c8a'); bg.addColorStop(0.6, '#1279a8'); bg.addColorStop(1, '#1fb7a6');
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
      // a ball flying in from the left
      for (let i = 0; i < 9; i++) { g.fillStyle = `rgba(255,255,255,${0.03 + i * 0.018})`; g.beginPath(); g.arc(40 + i * 16, 330 - i * 15, 52 + i * 4, 0, Math.PI * 2); g.fill(); }
      bigBall(g, 196, 196, 96);
      g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = '#ffffff';
      g.font = `900 132px "Arial Black","Helvetica Neue",Arial,sans-serif`;
      g.fillText('RALLY', 340, 160, 620); g.fillText('COURT', 340, 292, 620);
      g.textAlign = 'center'; g.fillStyle = 'rgba(8,24,48,0.45)'; g.fillRect(0, 402, w, 110);
      g.fillStyle = '#ffe27a'; g.font = `800 58px ${FONT}`; g.fillText('きょうも いいラリーを', w / 2, 458, w - 80);
    });
    this.speed(0, 0, '');
  }

  /** the speed gun by the net */
  speed(kmh, rpm, note) {
    this.side.draw(`${kmh}|${rpm}|${note}`, (g, w, h) => {
      const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#0f3f73'); bg.addColorStop(1, '#0b2747');
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
      g.fillStyle = '#1fb7a6'; g.fillRect(0, 0, w, 74);
      g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = '#ffffff'; g.font = `800 50px ${FONT}`;
      g.fillText('あなたのショット', 28, 40, w - 60);
      g.textAlign = 'right'; g.fillStyle = kmh ? '#ffffff' : '#6f8fb5'; g.font = '900 210px "Arial Black","Helvetica Neue",Arial,sans-serif';
      g.fillText(kmh ? String(kmh) : '--', 450, 194, 420);
      g.textAlign = 'left'; g.font = `800 64px ${FONT}`; g.fillText('km/h', 466, 240, 160);
      g.textAlign = 'center'; g.font = `700 52px ${FONT}`; g.fillStyle = note ? '#ff9a7a' : '#ffe27a';
      g.fillText(note || (rpm ? `回転 ${rpm} rpm` : ''), w / 2, 334, w - 50);
    });
  }

  showCall(ja, sub = '', color = '#ffffff', t = 2.2) {
    this.callT = t;
    this.call.draw(ja + '|' + sub + '|' + color + Math.random(), (g, w, h) => {
      g.clearRect(0, 0, w, h);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `700 58px ${FONT}`; const sw = sub ? g.measureText(sub).width : 0;
      g.font = `900 116px ${FONT}`; const jw = g.measureText(ja).width;
      // a dark plate as wide as the words, so they read against the crowd and the sky
      const pw = Math.min(w - 8, Math.max(jw, sw) + 110), ph = sub ? 246 : 168;
      rr(g, (w - pw) / 2, (h - ph) / 2, pw, ph, 44); g.fillStyle = 'rgba(8,20,40,0.72)'; g.fill();
      g.fillStyle = color; g.fillText(ja, w / 2, sub ? 92 : 132, w - 90);
      if (sub) { g.font = `700 58px ${FONT}`; g.fillStyle = '#e8f1ff'; g.fillText(sub, w / 2, 194, w - 90); }
    });
    this.call.mesh.material.opacity = 1;
    this.call.mesh.visible = true;
  }
  tick(dt) {
    if (this.callT > 0) {
      this.callT -= dt;
      this.call.mesh.material.opacity = Math.min(1, this.callT / 0.4);
      if (this.callT <= 0) this.call.mesh.visible = false;
    }
  }

  /** the scoreboard. mode, snap (match score) or stats (practice) */
  scoreboard(mode, snap, stats) {
    const key = JSON.stringify([mode, snap, stats && [stats.rally, stats.bestRally, stats.serves, stats.servesIn, Math.round(stats.topServe), stats.shots, stats.returnsIn, Math.round(stats.topKmh)]]);
    this.board.draw(key, (g, w, h) => {
      const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#0e3866'); bg.addColorStop(1, '#0a2340');
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
      g.textBaseline = 'middle';
      const head = (right) => {
        g.fillStyle = '#1fb7a6'; g.fillRect(0, 0, w, 82);
        bigBall(g, 50, 41, 25);
        g.textAlign = 'left'; g.fillStyle = '#ffffff'; g.font = '900 46px "Arial Black","Helvetica Neue",Arial,sans-serif'; g.fillText('RALLY COURT', 94, 44, 460);
        g.textAlign = 'right'; g.font = `800 40px ${FONT}`; g.fillText(right, w - 30, 44, 420);
      };
      if (mode === 'match' && snap) {
        head(snap.over ? 'ゲームセット' : snap.tb ? 'タイブレーク' : `第${snap.sets.length + 1}セット`);
        const cols = snap.sets.length, gx = 520 + cols * 100;
        ['p', 'c'].forEach((who, r) => {
          const y = 174 + r * 142;
          g.fillStyle = who === 'p' ? 'rgba(61,140,230,0.22)' : 'rgba(228,84,58,0.2)'; g.fillRect(24, y - 62, w - 48, 124);
          g.fillStyle = who === 'p' ? '#3d8ce6' : '#e4543a'; g.fillRect(24, y - 62, 16, 124);
          g.textAlign = 'left'; g.font = `900 92px ${FONT}`; g.fillStyle = '#ffffff';
          g.fillText(who === 'p' ? 'YOU' : 'CPU', 66, y + 4);
          if (snap.server === who && !snap.over) bigBall(g, 344, y, 28);
          g.textAlign = 'center';
          snap.sets.forEach((st, i) => {
            g.font = `800 76px ${FONT}`; g.fillStyle = st[who] > st[who === 'p' ? 'c' : 'p'] ? '#ffffff' : '#7f9cc2';
            g.fillText(String(st[who]), 440 + i * 100, y + 4);
            if (st.tb) { g.font = `600 30px ${FONT}`; g.fillText(String(st.tb[who]), 480 + i * 100, y - 32); }
          });
          g.font = `900 100px ${FONT}`; g.fillStyle = '#ffd23f';
          g.fillText(String(snap.games[who]), gx - 40, y + 4);
          rr(g, 762, y - 52, 214, 104, 16); g.fillStyle = '#ffffff'; g.fill();
          g.fillStyle = '#0a2340'; g.font = `900 96px ${FONT}`;
          g.fillText(snap.tb ? String(snap.points[who]) : pointLabel(snap, who), 869, y + 6);
        });
        g.textAlign = 'center'; g.font = `800 50px ${FONT}`; g.fillStyle = '#cfe6ff';
        g.fillText(snap.over ? (snap.winner === 'p' ? 'あなたの勝ち！' : 'CPU の勝ち') : snap.text, w / 2, 452, w - 60);
      } else if (stats) {
        head({ rally: 'ラリー練習', machine: '球出し', serve: 'サーブ練習' }[mode] || '');
        const [big, unit, sub] = mode === 'serve' ? [`${stats.servesIn}/${stats.serves}`, '入った', `最速 ${Math.round(stats.topServe)} km/h`]
          : mode === 'rally' ? [String(stats.rally), '回 つづいた', `最長 ${Math.max(stats.bestRally, stats.rally)} 回　　最速 ${Math.round(stats.topKmh)} km/h`]
            : [`${stats.returnsIn}/${stats.shots}`, '入った', `最速 ${Math.round(stats.topKmh)} km/h`];
        g.fillStyle = '#ffd23f'; g.font = `900 230px ${FONT}`; g.textAlign = 'right';
        g.fillText(big, 560, 246, 500);
        g.textAlign = 'left'; g.fillStyle = '#ffffff'; g.font = `800 72px ${FONT}`; g.fillText(unit, 590, 286, 400);
        g.textAlign = 'center'; g.fillStyle = '#cfe6ff'; g.font = `800 54px ${FONT}`; g.fillText(sub, w / 2, 440, w - 60);
      }
    });
  }

  /** wrist panel lines */
  wristInfo(lines) {
    const key = lines.join('|');
    this.wrist.draw(key, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      rr(g, 4, 4, w - 8, h - 8, 28); g.fillStyle = 'rgba(10,18,32,0.82)'; g.fill();
      g.strokeStyle = 'rgba(127,255,212,0.5)'; g.lineWidth = 3; g.stroke();
      g.textAlign = 'left'; g.textBaseline = 'middle';
      lines.forEach((l, i) => {
        g.font = `${i === 0 ? 800 : 600} ${i === 0 ? 40 : 34}px ${FONT}`;
        g.fillStyle = i === 0 ? '#7fffd4' : i === lines.length - 1 ? '#ffd23f' : '#e8f1ff';
        g.fillText(l, 26, 46 + i * 56, w - 40);
      });
    });
  }
}

function bigBall(g, x, y, r) {
  const gr = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r); gr.addColorStop(0, '#f1ff7a'); gr.addColorStop(1, '#c3dc2c');
  g.save(); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); g.clip();
  g.strokeStyle = '#ffffff'; g.lineWidth = r * 0.12;
  for (const s of [-1, 1]) { g.beginPath(); g.arc(x + s * r * 1.2, y + s * r * 0.35, r * 0.95, 0, Math.PI * 2); g.stroke(); }
  g.restore();
}

function pointLabel(snap, who) {
  const a = snap.points[who], b = snap.points[who === 'p' ? 'c' : 'p'];
  if (a >= 3 && b >= 3) return a > b ? 'AD' : a === b ? '40' : '';
  return ['0', '15', '30', '40'][Math.min(a, 3)];
}
