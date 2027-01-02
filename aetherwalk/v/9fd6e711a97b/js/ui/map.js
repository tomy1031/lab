// js/ui/map.js — BotW-inspired island map & circular mini-map radar showing villages,
// 6 Memory Echo Pillars, Bell Towers, Shrines, Waylights, objective, and player facing.
import { C, text, roundRect } from './text.js';

export function createMapPainter(ctx) {
  const base = document.createElement('canvas');
  let baseKey = '';
  const uv = { u: 0, v: 0 };

  function revealed() {
    // Show full island map topology softly even before ringing all towers (clearer exploration!)
    return { meadow: true, forest: true, canyon: true, peaks: true };
  }
  function toMap(x, z, size, out) {
    const w = ctx.world;
    if (w && typeof w.worldToMap === 'function') {
      try { w.worldToMap(x, z, size, out); if (Number.isFinite(out.u)) return out; } catch (e) { /* fall back */ }
    }
    out.u = (x + 800) / 1600 * size; out.v = (z + 800) / 1600 * size;
    return out;
  }
  function paintBase(size) {
    const r = revealed();
    const key = `${size}|all`;
    if (key === baseKey) return;
    baseKey = key;
    base.width = base.height = size;
    const g = base.getContext('2d');
    const w = ctx.world;
    let ok = false;
    if (w && typeof w.drawMap === 'function') {
      try { w.drawMap(g, size, { revealed: r }); ok = true; } catch (e) { ok = false; }
    }
    if (!ok) {
      g.fillStyle = '#0e2538'; g.fillRect(0, 0, size, size);
      g.fillStyle = '#384c3a'; g.beginPath(); g.arc(size / 2, size / 2, size * 0.41, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#1f556e'; g.beginPath(); g.arc(size / 2, size * 0.475, size * 0.13, 0, Math.PI * 2); g.fill();
    }
    // Subtle dark parchment/Sheikah slate tint for crisp marker contrast
    g.fillStyle = 'rgba(10, 15, 24, 0.28)';
    g.fillRect(0, 0, size, size);
  }

  /** draw the full map into g at (x, y) with side `size` */
  function draw(g, x, y, size, S) {
    paintBase(512);
    g.save();
    roundRect(g, x, y, size, size, 8);
    g.clip();
    g.drawImage(base, x, y, size, size);
    const G = ctx.game;
    const M = (wx, wz) => { toMap(wx, wz, size, uv); uv.u += x; uv.v += y; return uv; };

    // 5 Living Settlements (Villages / Outposts)
    const towns = ctx.world && ctx.world.towns;
    if (towns) {
      for (const t of towns) {
        const p = M(t.x, t.z);
        // Little house roof icon
        g.beginPath();
        g.moveTo(p.u, p.v - 8); g.lineTo(p.u + 8, p.v); g.lineTo(p.u + 6, p.v); g.lineTo(p.u + 6, p.v + 7);
        g.lineTo(p.u - 6, p.v + 7); g.lineTo(p.u - 6, p.v); g.lineTo(p.u - 8, p.v); g.closePath();
        g.fillStyle = '#ffcf78'; g.fill();
        g.lineWidth = 1.8; g.strokeStyle = '#0a0e14'; g.stroke();
        text(g, t.name, p.u, p.v + 20, { size: 13, weight: 700, align: 'center', color: C.white });
      }
    }

    // 6 Wind Memory Echoes (蒼風の記憶)
    const mems = G && G.memories && G.memories.list;
    if (mems) {
      for (const m of mems) {
        const found = G.memories.isFound(m.id);
        const p = M(m.x, m.z);
        g.save(); g.translate(p.u, p.v); g.rotate(Math.PI / 4);
        g.fillStyle = found ? C.cyan : C.goldBright;
        g.fillRect(-5, -5, 10, 10);
        g.lineWidth = 2; g.strokeStyle = '#0a0e14'; g.strokeRect(-5, -5, 10, 10);
        g.restore();
      }
    }

    // Shrines
    for (const s of (G && G.shrines ? G.shrines.shrines : [])) {
      const done = G.quest.shrines[s.id] && G.quest.shrines[s.id].done;
      const p = M(s.x, s.z);
      g.beginPath(); g.arc(p.u, p.v, 5.5, 0, Math.PI * 2);
      g.fillStyle = done ? C.cyan : 'rgba(92,238,255,0.32)'; g.fill();
      g.lineWidth = 1.8; g.strokeStyle = C.cyan; g.stroke();
    }

    // 4 Bell Towers
    for (const t of (G && G.towers ? G.towers.towers : [])) {
      const p = M(t.x, t.z);
      g.beginPath(); g.moveTo(p.u, p.v - 11); g.lineTo(p.u + 8, p.v + 7); g.lineTo(p.u - 8, p.v + 7); g.closePath();
      g.fillStyle = t.awake ? C.cyan : C.gold; g.fill();
      g.lineWidth = 2; g.strokeStyle = '#0a0e14'; g.stroke();
    }

    // Main Quest Objective Beacon
    const o = G && G.quest && G.quest.objective;
    if (o) {
      const p = M(o.x, o.z);
      const pulse = 1 + 0.14 * Math.sin(performance.now() / 220);
      g.beginPath(); g.arc(p.u, p.v, 13 * pulse, 0, Math.PI * 2);
      g.strokeStyle = C.goldBright; g.lineWidth = 2.5; g.stroke();
      star(g, p.u, p.v, 9, C.goldBright);
    }

    // Player Arrow
    const pl = ctx.player;
    if (pl && pl.pos) {
      const p = M(pl.pos.x, pl.pos.z);
      g.save(); g.translate(p.u, p.v); g.rotate(pl.yaw || 0);
      g.beginPath(); g.moveTo(0, -13); g.lineTo(9, 10); g.lineTo(0, 4); g.lineTo(-9, 10); g.closePath();
      g.fillStyle = C.white; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#0a0e14'; g.stroke();
      g.restore();
    }
    g.restore();
    roundRect(g, x, y, size, size, 8);
    g.lineWidth = 2; g.strokeStyle = C.line; g.stroke();
  }

  /** BotW-style bottom-right circular mini-map radar! */
  function drawMini(g, size) {
    paintBase(512);
    const cx = size / 2, cy = size / 2, r = size / 2 - 4;
    const pl = ctx.player;
    const px = pl && pl.pos ? pl.pos.x : 0;
    const pz = pl && pl.pos ? pl.pos.z : 540;
    const yaw = (ctx.input && ctx.input.head && Number.isFinite(ctx.input.head.yaw)) ? ctx.input.head.yaw : (pl?.yaw || 0);

    g.clearRect(0, 0, size, size);
    g.save();
    g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.clip();
    g.fillStyle = '#0b1520'; g.fillRect(0, 0, size, size);

    // Zoomed terrain centered on player (north-up like BotW default)
    const spanWorld = 340; // meters across mini-map diameter
    const scale = size / spanWorld;
    const mapPx = 1600 * scale;
    const ox = cx - (px + 800) * scale;
    const oz = cy - (pz + 800) * scale;
    g.drawImage(base, ox, oz, mapPx, mapPx);

    const toMini = (wx, wz) => [cx + (wx - px) * scale, cy + (wz - pz) * scale];

    // Towns
    for (const t of (ctx.world?.towns || [])) {
      const [mx, my] = toMini(t.x, t.z);
      g.fillStyle = '#ffcf78';
      g.beginPath(); g.arc(mx, my, 4.5, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#0a0e14'; g.lineWidth = 1.5; g.stroke();
    }
    // Memories
    const G = ctx.game;
    for (const m of (G?.memories?.list || [])) {
      const [mx, my] = toMini(m.x, m.z);
      g.save(); g.translate(mx, my); g.rotate(Math.PI / 4);
      g.fillStyle = G.memories.isFound(m.id) ? C.cyan : C.goldBright;
      g.fillRect(-3.5, -3.5, 7, 7);
      g.restore();
    }
    // Nearby NPCs (tiny green/gold dots)
    for (const n of (G?.npcs?.list || [])) {
      if (!n.visible) continue;
      const [mx, my] = toMini(n.x, n.z);
      if (Math.hypot(mx - cx, my - cy) > r) continue;
      g.fillStyle = '#8ef0a8';
      g.beginPath(); g.arc(mx, my, 2.8, 0, Math.PI * 2); g.fill();
    }
    // Objective marker (clamped to rim if far)
    const o = G?.quest?.objective;
    if (o) {
      let dx = (o.x - px) * scale, dz = (o.z - pz) * scale;
      const d = Math.hypot(dx, dz);
      if (d > r - 8) { dx = dx / d * (r - 8); dz = dz / d * (r - 8); }
      g.fillStyle = C.goldBright;
      g.beginPath(); g.arc(cx + dx, cy + dz, 4.5, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#0a0e14'; g.lineWidth = 1.5; g.stroke();
    }
    // Player FOV cone & crisp chevron
    g.save();
    g.translate(cx, cy);
    g.rotate(yaw);
    g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 34, -Math.PI / 2 - 0.55, -Math.PI / 2 + 0.55); g.closePath();
    g.fillStyle = 'rgba(92, 238, 255, 0.22)'; g.fill();
    g.beginPath(); g.moveTo(0, -8); g.lineTo(6, 6); g.lineTo(0, 2); g.lineTo(-6, 6); g.closePath();
    g.fillStyle = C.white; g.fill(); g.lineWidth = 1.8; g.strokeStyle = '#0a0e14'; g.stroke();
    g.restore();
    g.restore();

    // Sleek BotW metallic-gold outer bezel + N marker
    g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2);
    g.strokeStyle = 'rgba(232, 208, 142, 0.55)'; g.lineWidth = 2; g.stroke();
    g.beginPath(); g.arc(cx, cy, r + 2.5, 0, Math.PI * 2);
    g.strokeStyle = 'rgba(8, 11, 17, 0.8)'; g.lineWidth = 2; g.stroke();
    text(g, 'N', cx, 14, { size: 12, weight: 800, align: 'center', color: C.goldBright });
  }

  function star(g, x, y, r, col) {
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2, rr = i % 2 ? r * 0.45 : r;
      g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    g.closePath();
    g.fillStyle = col; g.fill(); g.lineWidth = 2; g.strokeStyle = '#0a0e14'; g.stroke();
  }
  return { draw, drawMini, invalidate() { baseKey = ''; } };
}
