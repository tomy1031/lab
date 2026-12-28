// js/xr/wristMenu.js — Bilingual (JA / EN) 3D world-space VR Wrist Menu with 7-island warp & language switch.
import * as THREE from 'three';
import { ITEMS, RECIPES, DYE_COLORS, ISLANDS } from '../core/constants.js';
import { t, L } from '../core/i18n.js';
import { canCraft, craftRecipe } from '../systems/crafting.js';

const W = 1024;
const H = 640;

export class VRWristMenu {
  constructor(state, audio, callbacks) {
    this.state = state;
    this.audio = audio;
    this.cb = callbacks;

    this.visible = false;
    this.tab = 'build';
    this.page = 0;
    this.hoveredId = null;
    this.hitZones = [];

    this.canvas = document.createElement('canvas');
    this.canvas.width = W;
    this.canvas.height = H;
    this.ctx = this.canvas.getContext('2d');

    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;

    this.group = new THREE.Group();
    this.group.visible = false;

    const geo = new THREE.PlaneGeometry(0.68, 0.425);
    const mat = new THREE.MeshBasicMaterial({
      map: this.texture,
      transparent: true,
      toneMapped: false,
      fog: false,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.group.add(this.mesh);

    this.redraw();
  }

  get lang() {
    return this.state.settings.lang || 'ja';
  }

  toggle(force = null) {
    this.visible = force === null ? !this.visible : !!force;
    this.group.visible = this.visible;
    if (this.visible) this.redraw();
    if (this.audio) this.audio.playUiClick();
  }

  followWrist(handWorldPos, headWorldPos) {
    if (!this.visible) return;
    const target = handWorldPos.clone();
    target.y += 0.22;
    this.group.position.lerp(target, 0.22);
    this.group.lookAt(headWorldPos);
  }

  raycast(rayOrigin, rayDir) {
    if (!this.visible) return null;
    const raycaster = new THREE.Raycaster(rayOrigin, rayDir, 0.05, 4.0);
    const hits = raycaster.intersectObject(this.mesh, false);
    if (hits.length === 0) {
      if (this.hoveredId !== null) {
        this.hoveredId = null;
        this.redraw();
      }
      return null;
    }
    const uv = hits[0].uv;
    const cx = uv.x * W;
    const cy = (1 - uv.y) * H;
    let found = null;
    for (const z of this.hitZones) {
      if (cx >= z.x && cx <= z.x + z.w && cy >= z.y && cy <= z.y + z.h) {
        found = z;
        break;
      }
    }
    const nextHover = found ? found.id : null;
    if (nextHover !== this.hoveredId) {
      this.hoveredId = nextHover;
      this.redraw();
    }
    return { hitPoint: hits[0].point, zone: found };
  }

  click(zone) {
    if (!zone || !zone.action) return false;
    zone.action();
    this.redraw();
    return true;
  }

  _addBtn(id, x, y, w, h, action) {
    this.hitZones.push({ id, x, y, w, h, action });
  }

  redraw() {
    const ctx = this.ctx;
    const lang = this.lang;
    this.hitZones.length = 0;
    ctx.clearRect(0, 0, W, H);

    ctx.fillStyle = 'rgba(34, 48, 86, 0.88)';
    ctx.strokeStyle = 'rgba(176, 232, 255, 0.92)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(10, 10, W - 20, H - 20, 36);
    ctx.fill();
    ctx.stroke();

    const tabs = [
      { id: 'build', label: t(lang, 'vrTabBuild') },
      { id: 'craft', label: t(lang, 'vrTabCraft') },
      { id: 'tools', label: t(lang, 'vrTabTools') },
      { id: 'village', label: t(lang, 'vrTabVillage') },
    ];
    tabs.forEach((tab, i) => {
      const bx = 28; const by = 40 + i * 116; const bw = 186; const bh = 96;
      const active = this.tab === tab.id;
      const hover = this.hoveredId === `tab_${tab.id}`;
      ctx.fillStyle = active ? '#73B8EC' : hover ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.1)';
      ctx.strokeStyle = active ? '#FFF9F4' : 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 22); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 25px "Hiragino Maru Gothic ProN", "Noto Sans JP", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tab.label, bx + bw / 2, by + bh / 2);
      this._addBtn(`tab_${tab.id}`, bx, by, bw, bh, () => {
        this.tab = tab.id;
        this.page = 0;
        if (this.audio) this.audio.playUiClick();
      });
    });

    {
      const bx = 28; const by = 524; const bw = 186; const bh = 74;
      ctx.fillStyle = this.hoveredId === 'close' ? '#FF9AC0' : 'rgba(255,190,215,0.35)';
      ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 20); ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 23px sans-serif';
      ctx.fillText(t(lang, 'btnClose'), bx + bw / 2, by + bh / 2);
      this._addBtn('close', bx, by, bw, bh, () => this.toggle(false));
    }

    // Top Current-Goal golden ribbon (always lets VR players check what to do next!)
    const activeQ = this.state.getActiveQuest();
    if (activeQ) {
      const prog = activeQ.id === 'q3_house'
        ? (this.state.houseBlueprintOrigin ? `🏠${activeQ.progress}/${activeQ.target}` : '📜0/1')
        : `${activeQ.progress}/${activeQ.target}`;
      ctx.fillStyle = 'rgba(255, 241, 188, 0.94)';
      ctx.strokeStyle = '#FFD35C';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(236, 24, 756, 44, 16); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#4B3258';
      ctx.font = 'bold 20px "Hiragino Maru Gothic ProN", "Noto Sans JP", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const goalTxt = `★ ${t(lang, 'stepShort', { ep: activeQ.ep })}  ${L(activeQ, 'title', lang).replace(/^\d+-\d+\.\s*/, '')}`;
      ctx.fillText(goalTxt, 252, 46, 480);
      ctx.fillStyle = this.hoveredId === 'goal' ? '#FF86B2' : '#FFFFFF';
      ctx.beginPath(); ctx.roundRect(744, 29, 170, 34, 14); ctx.fill();
      ctx.fillStyle = this.hoveredId === 'goal' ? '#FFFFFF' : '#8C5800';
      ctx.font = 'bold 17px "Hiragino Maru Gothic ProN", "Noto Sans JP", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(t(lang, 'vrGoalRead'), 829, 47);
      ctx.font = 'bold 20px "Hiragino Maru Gothic ProN", "Noto Sans JP", sans-serif';
      this._addBtn('goal', 236, 24, 756, 44, () => { this.toggle(false); this.cb?.onReadStory?.(); });
      ctx.textAlign = 'right';
      ctx.fillStyle = '#8C5800';
      ctx.fillText(prog, 976, 46);
    }

    if (this.tab === 'build') this._drawBuildTab(ctx, lang);
    else if (this.tab === 'craft') this._drawCraftTab(ctx, lang);
    else if (this.tab === 'tools') this._drawToolsTab(ctx, lang);
    else this._drawVillageTab(ctx, lang);

    const actions = [
      { id: 'act_rot', label: t(lang, 'vrActRot', { deg: this.state.rotation * 90 }), fn: () => { this.state.rotate90(); if (this.audio) this.audio.playUiClick(); } },
      { id: 'act_line', label: t(lang, this.state.lineMode ? 'vrActLineOn' : 'vrActLineOff'), fn: () => { this.state.toggleLineMode(); if (this.audio) this.audio.playUiClick(); } },
      { id: 'act_undo', label: t(lang, 'vrActUndo'), fn: () => this.cb?.onUndo?.() },
      { id: 'act_time', label: t(lang, 'vrActTime'), fn: () => this.cb?.onToggleTime?.() },
    ];
    actions.forEach((a, i) => {
      const bx = 236 + i * 190; const by = 528; const bw = 178; const bh = 68;
      ctx.fillStyle = this.hoveredId === a.id ? '#FFD7E5' : 'rgba(255,255,255,0.14)';
      ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 18); ctx.fill();
      ctx.fillStyle = this.hoveredId === a.id ? '#3B2B4A' : '#FFFFFF';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(a.label, bx + bw / 2, by + bh / 2);
      this._addBtn(a.id, bx, by, bw, bh, a.fn);
    });

    this.texture.needsUpdate = true;
  }

  _drawBuildTab(ctx, lang) {
    const placeables = Object.values(ITEMS).filter((it) => it.kind === 'block' || it.kind === 'prop');
    const perPage = 12;
    const totalPages = Math.max(1, Math.ceil(placeables.length / perPage));
    this.page = ((this.page % totalPages) + totalPages) % totalPages;
    const slice = placeables.slice(this.page * perPage, this.page * perPage + perPage);

    ctx.fillStyle = '#FFE4F0';
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(t(lang, 'vrBuildHead', { page: this.page + 1, total: totalPages }), 244, 92);
    this._drawPager(ctx, totalPages);

    slice.forEach((it, idx) => {
      const col = idx % 4; const row = Math.floor(idx / 4);
      const bx = 240 + col * 188; const by = 114 + row * 130; const bw = 176; const bh = 118;
      const sel = this.state.getSelectedItemId() === it.id;
      const hov = this.hoveredId === `item_${it.id}`;
      const cnt = this.state.getCount(it.id);

      ctx.fillStyle = sel ? 'rgba(115,184,236,0.65)' : hov ? 'rgba(255,255,255,0.24)' : 'rgba(255,255,255,0.11)';
      ctx.strokeStyle = sel ? '#FFF9F4' : 'rgba(255,255,255,0.22)';
      ctx.lineWidth = sel ? 4 : 2;
      ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 20); ctx.fill(); ctx.stroke();

      ctx.fillStyle = it.color || '#FFF';
      ctx.beginPath(); ctx.arc(bx + 36, by + 38, 17, 0, Math.PI * 2); ctx.fill();
      ctx.font = '30px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(it.icon, bx + bw / 2 + 12, by + 42);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 17px sans-serif';
      ctx.fillText(L(it, 'short', lang) || L(it, 'name', lang), bx + bw / 2, by + 80);

      ctx.fillStyle = cnt > 0 ? '#B8F6FF' : '#FFB0C6';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText(this.state.settings.creative ? '∞' : t(lang, 'vrOwned', { count: cnt }), bx + bw / 2, by + 104);

      this._addBtn(`item_${it.id}`, bx, by, bw, bh, () => {
        this.state.assignHotbar(this.state.hotbarIndex, it.id);
        if (this.audio) this.audio.playUiClick();
      });
    });
  }

  _drawCraftTab(ctx, lang) {
    const stage = this.state.getUnlockStage();
    const STARTER_IDS = ['r_cream_plush', 'r_pink_plush', 'r_lantern'];
    const pool = stage <= 2 ? RECIPES.filter((r) => STARTER_IDS.includes(r.id)) : RECIPES;
    const perPage = 6;
    const totalPages = Math.max(1, Math.ceil(pool.length / perPage));
    this.page = ((this.page % totalPages) + totalPages) % totalPages;
    const slice = pool.slice(this.page * perPage, this.page * perPage + perPage);

    ctx.fillStyle = '#FFE4F0';
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(t(lang, 'vrCraftHead', { page: this.page + 1, total: totalPages }), 244, 92);
    this._drawPager(ctx, totalPages);

    slice.forEach((r, idx) => {
      const col = idx % 2; const row = Math.floor(idx / 2);
      const bx = 240 + col * 376; const by = 114 + row * 130; const bw = 362; const bh = 118;
      const ok = canCraft(this.state, r);
      const isRec = stage <= 2 && r.id === 'r_cream_plush';
      const hov = this.hoveredId === `rec_${r.id}`;
      const outItem = ITEMS[r.out];

      ctx.fillStyle = hov ? 'rgba(255,215,229,0.32)' : isRec ? 'rgba(255, 232, 160, 0.2)' : 'rgba(255,255,255,0.11)';
      ctx.strokeStyle = isRec ? '#FFD55E' : ok ? '#9EDB74' : 'rgba(255,180,196,0.45)';
      ctx.lineWidth = isRec ? 4 : 3;
      ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 20); ctx.fill(); ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 21px sans-serif';
      const recTag = isRec ? ` ${t(lang, 'recommendedBadge')}` : '';
      ctx.fillText(`${outItem.icon} ${L(outItem, 'name', lang)} ×${r.count}${recTag}`, bx + 18, by + 34);

      const mats = Object.entries(r.in)
        .map(([k, n]) => `${ITEMS[k]?.icon || ''}${L(ITEMS[k], 'name', lang)} ${this.state.getCount(k)}/${n}`)
        .join('  ');
      ctx.fillStyle = '#DCEEFF';
      ctx.font = '16px sans-serif';
      ctx.fillText(mats, bx + 18, by + 68);

      ctx.fillStyle = ok ? '#87D65B' : 'rgba(255,150,175,0.45)';
      ctx.beginPath(); ctx.roundRect(bx + 18, by + 84, 138, 26, 12); ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(t(lang, ok ? 'vrCraftOk' : 'vrCraftNo'), bx + 87, by + 97);

      this._addBtn(`rec_${r.id}`, bx, by, bw, bh, () => {
        if (ok) {
          const wasStage2 = this.state.getUnlockStage() <= 2;
          const res = craftRecipe(this.state, r.id, this.audio);
          if (res?.ok) {
            this.state.assignHotbar(this.state.hotbarIndex, r.out);
            const unlockedHouse = wasStage2 && this.state.getUnlockStage() >= 3;
            this.cb?.onCraftDone?.(res.item, res.recipe.count, unlockedHouse);
            if (unlockedHouse) this.toggle(false);
          }
        }
      });
    });
  }

  _drawToolsTab(ctx, lang) {
    ctx.fillStyle = '#FFE4F0';
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(t(lang, 'vrToolsHead'), 244, 92);

    const tools = ['axe', 'pickaxe', 'watering_can', 'dye_brush', 'seed'];
    tools.forEach((id, idx) => {
      const it = ITEMS[id];
      const bx = 240 + idx * 150; const by = 114; const bw = 138; const bh = 128;
      const sel = this.state.getSelectedItemId() === id;
      ctx.fillStyle = sel ? 'rgba(115,184,236,0.7)' : 'rgba(255,255,255,0.12)';
      ctx.strokeStyle = sel ? '#FFFFFF' : 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 20); ctx.fill(); ctx.stroke();

      ctx.textAlign = 'center';
      ctx.font = '38px sans-serif';
      ctx.fillText(it.icon, bx + bw / 2, by + 48);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText(L(it, 'short', lang) || L(it, 'name', lang), bx + bw / 2, by + 96);

      this._addBtn(`tool_${id}`, bx, by, bw, bh, () => {
        this.state.assignHotbar(this.state.hotbarIndex, id);
        if (this.audio) this.audio.playUiClick();
      });
    });

    ctx.textAlign = 'left';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(t(lang, 'vrDyeHead'), 244, 280);

    DYE_COLORS.forEach((d, i) => {
      const bx = 240 + i * 124; const by = 304; const bw = 114; const bh = 98;
      const sel = this.state.dyeIndex === i;
      ctx.fillStyle = d.hex;
      ctx.strokeStyle = sel ? '#FFFFFF' : 'rgba(60,50,80,0.35)';
      ctx.lineWidth = sel ? 6 : 2;
      ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 20); ctx.fill(); ctx.stroke();

      ctx.fillStyle = '#3D304D';
      ctx.font = 'bold 17px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(L(d, 'name', lang), bx + bw / 2, by + bh / 2);

      this._addBtn(`dye_${d.id}`, bx, by, bw, bh, () => {
        this.state.dyeIndex = i;
        this.state.assignHotbar(this.state.hotbarIndex, 'dye_brush');
        if (this.audio) this.audio.playUiClick();
      });
    });
  }

  _drawVillageTab(ctx, lang) {
    const perPage = 8;
    const totalPages = Math.max(1, Math.ceil(ISLANDS.length / perPage));
    this.page = ((this.page % totalPages) + totalPages) % totalPages;
    const slice = ISLANDS.slice(this.page * perPage, this.page * perPage + perPage);

    ctx.fillStyle = '#FFE4F0';
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${t(lang, 'vrVillageHead')} (${this.page + 1}/${totalPages})`, 244, 92);
    this._drawPager(ctx, totalPages);

    // Compact 8-island-per-page warp grid (4 x 2 cards) respecting progressive Rainbow Sky Bridge unlocks!
    slice.forEach((isl, i) => {
      const col = i % 4;
      const row = Math.floor(i / 4);
      const bx = 240 + col * 188;
      const by = 114 + row * 98;
      const bw = 178;
      const bh = 86;
      const isOpen = this.state.isIslandUnlocked(isl.id);
      ctx.fillStyle = !isOpen
        ? 'rgba(40,48,74,0.35)'
        : this.hoveredId === `isl_${isl.id}` ? 'rgba(115,184,236,0.6)' : 'rgba(255,255,255,0.13)';
      ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 18); ctx.fill();
      ctx.fillStyle = isOpen ? '#FFFFFF' : '#B6BED8';
      ctx.font = 'bold 17px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${isOpen ? '☁️' : '🔒'} ${L(isl, 'name', lang)}`, bx + bw / 2, by + 44);

      if (isOpen) {
        this._addBtn(`isl_${isl.id}`, bx, by, bw, bh, () => {
          this.cb?.onTeleportIsland?.(isl.id);
          this.toggle(false);
        });
      }
    });

    const toggles = [
      { id: 'tog_loco', label: t(lang, this.state.settings.locomotion === 'teleport' ? 'vrTogLocoTp' : 'vrTogLocoSm'), fn: () => this.state.updateSetting('locomotion', this.state.settings.locomotion === 'teleport' ? 'smooth' : 'teleport') },
      { id: 'tog_seat', label: t(lang, 'vrTogSeat', { v: this.state.settings.seated ? 'ON' : 'OFF' }), fn: () => this.state.updateSetting('seated', !this.state.settings.seated) },
      { id: 'tog_crea', label: t(lang, 'vrTogCrea', { v: this.state.settings.creative ? 'ON' : 'OFF' }), fn: () => this.state.updateSetting('creative', !this.state.settings.creative) },
      { id: 'tog_lang', label: t(lang, 'vrTogLang'), fn: () => this.state.updateSetting('lang', lang === 'ja' ? 'en' : 'ja') },
    ];
    toggles.forEach((tg, i) => {
      const col = i % 2; const row = Math.floor(i / 2);
      const bx = 240 + col * 376; const by = 328 + row * 92; const bw = 362; const bh = 78;
      ctx.fillStyle = this.hoveredId === tg.id ? '#FFD7E5' : 'rgba(255,255,255,0.14)';
      ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 18); ctx.fill();
      ctx.fillStyle = this.hoveredId === tg.id ? '#3B2B4A' : '#FFFFFF';
      ctx.font = 'bold 21px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(tg.label, bx + bw / 2, by + bh / 2);
      this._addBtn(tg.id, bx, by, bw, bh, () => {
        tg.fn();
        if (this.audio) this.audio.playUiClick();
      });
    });
  }

  _drawPager(ctx, totalPages) {
    if (totalPages <= 1) return;
    const drawP = (id, label, x, delta) => {
      ctx.fillStyle = this.hoveredId === id ? '#FFD7E5' : 'rgba(255,255,255,0.18)';
      ctx.beginPath(); ctx.roundRect(x, 74, 88, 32, 12); ctx.fill();
      ctx.fillStyle = this.hoveredId === id ? '#3B2B4A' : '#FFFFFF';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, x + 44, 90);
      this._addBtn(id, x, 74, 88, 32, () => {
        this.page += delta;
        if (this.audio) this.audio.playUiClick();
      });
    };
    drawP('pg_prev', '◀', 796, -1);
    drawP('pg_next', '▶', 896, 1);
  }
}
