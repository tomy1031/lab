// js/ui/hud.js — Complete Bilingual (JA / EN) Pastel Glassmorphic HUD, Hotbar with Friendship Hearts,
// Live-3D JA/EN Illustrated Title Modals, 5-Tab Wrist Menu (with Story Journal), Story Dialogue & World Export.
import { ITEMS, RECIPES, DYE_COLORS, ISLANDS, QUESTS, STORY_CHAPTERS, RESIDENTS_DATA } from '../core/constants.js';
import { t, L } from '../core/i18n.js';
import { canCraft, craftRecipe } from '../systems/crafting.js';
import { SKY_BRIDGES } from '../world/bridges.js';
import { renderItemIconSvg } from './icons.js';

export class HudUI {
  constructor(state, audio, callbacks) {
    this.state = state;
    this.audio = audio;
    this.cb = callbacks;

    this.menuOpen = false;
    this.prologueOpen = false;
    this.activeTab = 'build';
    this.titleModalKind = null; // null | 'howto' | 'settings' | 'info'
    this.currentIslandId = 'village';
    this._toastTimer = null;
    this._clearTimer = null;
    this._storyQueue = [];
    this._currentStoryBridgeId = null;
    this._guideBridgeIslandId = null;

    this.el = {
      hud: document.getElementById('hud'),
      hotbar: document.getElementById('hotbar'),
      heartsBar: document.getElementById('hearts-bar'),
      questCard: document.getElementById('quest-card'),
      questStepPill: document.getElementById('quest-step-pill'),
      questTitle: document.getElementById('quest-title'),
      questDesc: document.getElementById('quest-desc'),
      questBar: document.getElementById('quest-bar-fill'),
      questNextBridge: document.getElementById('quest-next-bridge'),
      blueprintPanel: document.getElementById('blueprint-panel'),
      starShardsBadge: document.getElementById('star-shards-badge'),
      islandBadge: document.getElementById('island-badge'),
      guideBanner: document.getElementById('guide-banner'),
      guideStep: document.getElementById('guide-step'),
      guideArrow: document.getElementById('guide-arrow'),
      guideDist: document.getElementById('guide-dist'),
      guideText: document.getElementById('guide-text'),
      guideProgress: document.getElementById('guide-progress'),
      btnGuideBridge: document.getElementById('btn-guide-bridge'),
      moveHint: document.getElementById('move-hint'),
      clearBanner: document.getElementById('episode-clear-banner'),
      controlsStrip: document.getElementById('controls-strip'),
      modeChips: document.getElementById('mode-chips'),
      contextHint: document.getElementById('context-hint'),
      holdRing: document.getElementById('hold-ring'),
      holdCircle: document.getElementById('hold-ring-circle'),
      craftCeleb: document.getElementById('craft-celebration'),
      craftCelebTag: document.getElementById('craft-celeb-tag'),
      craftCelebIcon: document.getElementById('craft-celeb-icon'),
      craftCelebName: document.getElementById('craft-celeb-name'),
      toast: document.getElementById('toast'),
      storyDialog: document.getElementById('story-dialog'),
      storySpeaker: document.getElementById('story-dialog-speaker'),
      storyEp: document.getElementById('story-dialog-ep'),
      storyBridgeBanner: document.getElementById('story-bridge-banner'),
      storyText: document.getElementById('story-dialog-text'),
      btnStoryVisitBridge: document.getElementById('btn-story-visit-bridge'),
      btnStoryNext: document.getElementById('btn-story-next'),
      prologueModal: document.getElementById('prologue-modal'),
      prologueHeading: document.getElementById('prologue-heading'),
      prologueBody: document.getElementById('prologue-body'),
      menuModal: document.getElementById('wrist-modal'),
      menuBody: document.getElementById('wrist-body'),
      menuTabs: document.querySelectorAll('#wrist-tabs button'),
      btnCloseMenu: document.getElementById('btn-close-wrist'),
      btnOpenMenu: document.getElementById('btn-open-wrist'),
      btnLangTitle: document.getElementById('btn-lang-title'),
      btnLangHud: document.getElementById('btn-lang-hud'),
      importInput: document.getElementById('island-import-input'),
      titleModal: document.getElementById('title-modal'),
      titleModalHeading: document.getElementById('title-modal-heading'),
      titleModalBody: document.getElementById('title-modal-body'),
      btnCloseTitleModal: document.getElementById('btn-close-title-modal'),
      btnTitleHowto: document.getElementById('btn-title-howto'),
      btnTitleSettings: document.getElementById('btn-title-settings'),
      btnTitleInfo: document.getElementById('btn-title-info'),
      imgTitleLogo: document.getElementById('img-title-logo'),
      imgTitleBanner: document.getElementById('img-title-banner'),
      imgBtnStart: document.getElementById('img-btn-start'),
      imgBtnHowto: document.getElementById('img-btn-howto'),
      imgBtnSettings: document.getElementById('img-btn-settings'),
      imgBtnInfo: document.getElementById('img-btn-info'),
    };

    this._bindEvents();
    this.state.onChange(() => this.refresh());
    this.refresh();
  }

  get lang() {
    return this.state.settings.lang || 'ja';
  }

  _toggleLanguage() {
    const next = this.lang === 'ja' ? 'en' : 'ja';
    this.state.updateSetting('lang', next);
    this.audio?.playUiClick();
  }

  _bindEvents() {
    this.el.menuTabs.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeTab = btn.dataset.tab;
        this.el.menuTabs.forEach((b) => b.classList.toggle('active', b === btn));
        this.renderMenuBody();
        this.audio?.playUiClick();
      });
    });

    this.el.btnCloseMenu?.addEventListener('click', () => this.setMenuOpen(false));
    this.el.btnOpenMenu?.addEventListener('click', () => {
      if (!this.menuOpen && this.state.isCraftQuestReady()) {
        this.activeTab = 'craft';
      }
      this.setMenuOpen(!this.menuOpen);
    });
    this.el.btnLangTitle?.addEventListener('click', () => this._toggleLanguage());
    this.el.btnLangHud?.addEventListener('click', () => this._toggleLanguage());
    this.el.btnStoryNext?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.advanceStoryDialog();
    });
    this.el.storyDialog?.addEventListener('click', (e) => {
      if (e.target.closest('#btn-story-visit-bridge')) return;
      this.advanceStoryDialog();
    });
    this.el.btnStoryVisitBridge?.addEventListener('click', (e) => {
      e.stopPropagation();
      const targetId = this._currentStoryBridgeId;
      this.advanceStoryDialog();
      if (targetId) this.cb?.onGoToBridge?.(targetId);
    });
    this.el.btnGuideBridge?.addEventListener('click', () => {
      if (this._guideBridgeIslandId) {
        this.audio?.playUiClick();
        this.cb?.onGoToBridge?.(this._guideBridgeIslandId);
      }
    });
    this.el.questCard?.addEventListener('click', () => {
      this.audio?.playUiClick();
      this.cb?.onQuestCardClick?.();
    });

    this.el.btnTitleHowto?.addEventListener('click', () => this.openTitleModal('howto'));
    this.el.btnTitleSettings?.addEventListener('click', () => this.openTitleModal('settings'));
    this.el.btnTitleInfo?.addEventListener('click', () => this.openTitleModal('info'));
    this.el.btnCloseTitleModal?.addEventListener('click', () => this.closeTitleModal());
    this.el.titleModal?.addEventListener('click', (e) => {
      if (e.target === this.el.titleModal) this.closeTitleModal();
    });
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && this.titleModalKind) this.closeTitleModal();
    });

    this.el.importInput?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const data = JSON.parse(text);
        this.cb?.onImportIsland?.(data);
        this.toast(t(this.lang, 'toastImportOk'));
      } catch {
        this.toast(t(this.lang, 'toastImportErr'));
      }
      e.target.value = '';
    });
  }

  openPrologue() {
    if (!this.el.prologueModal || !this.el.prologueBody) return;
    this.prologueOpen = true;
    const lang = this.lang;
    if (this.el.prologueHeading) this.el.prologueHeading.textContent = t(lang, 'prologueTitle');
    this.el.prologueBody.innerHTML = `
      <div class="guide-illus-wrap">
        <img src="img/guide/world.jpg" alt="${t(lang, 'prologueTitle')}" class="guide-illus" draggable="false">
      </div>
      <p class="info-lead">${t(lang, 'prologueLead')}</p>
      <div class="prologue-steps">
        <div class="prologue-step"><b>${t(lang, 'prologueStep1Title')}</b><span>${t(lang, 'prologueStep1Desc')}</span></div>
        <div class="prologue-step"><b>${t(lang, 'prologueStep2Title')}</b><span>${t(lang, 'prologueStep2Desc')}</span></div>
        <div class="prologue-step"><b>${t(lang, 'prologueStep3Title')}</b><span>${t(lang, 'prologueStep3Desc')}</span></div>
      </div>
      <div class="prologue-goal-box">${t(lang, 'prologueFirstGoal')}</div>
      <div class="prologue-cta-row">
        <button type="button" id="btn-prologue-start" class="prologue-start-btn">${t(lang, 'prologueStartBtn')}</button>
      </div>
    `;
    this.el.prologueBody.querySelector('#btn-prologue-start')?.addEventListener('click', () => {
      this.closePrologue();
      this.cb?.onPrologueDone?.();
    });
    this.el.prologueModal.classList.remove('hidden');
  }

  closePrologue() {
    this.prologueOpen = false;
    this.el.prologueModal?.classList.add('hidden');
  }

  openTitleModal(kind) {
    this.titleModalKind = kind;
    this.el.titleModal?.classList.remove('hidden');
    this.audio?.playUiClick();
    this.renderTitleModal();
  }

  closeTitleModal() {
    this.titleModalKind = null;
    this.el.titleModal?.classList.add('hidden');
  }

  showEpisodeClearBanner(label) {
    const el = this.el.clearBanner;
    if (!el || !label) return;
    el.textContent = label;
    el.classList.add('hidden');
    void el.offsetWidth; // restart keyframe animation cleanly
    el.classList.remove('hidden');
    clearTimeout(this._clearTimer);
    this._clearTimer = setTimeout(() => el.classList.add('hidden'), 3650);
  }

  showStoryDialog(speakerName, epLabel, text, bridgeInfo = null) {
    if (!this.el.storyDialog || !text) return;
    this._storyQueue.push({ speakerName, epLabel, text, bridgeInfo });
    if (this.el.storyDialog.classList.contains('hidden')) {
      this._renderNextStoryItem();
    }
  }

  _renderNextStoryItem() {
    if (!this.el.storyDialog) return;
    const item = this._storyQueue.shift();
    if (!item) {
      this.el.storyDialog.classList.add('hidden');
      this._currentStoryBridgeId = null;
      return;
    }
    if (this.el.storySpeaker) this.el.storySpeaker.textContent = item.speakerName;
    if (this.el.storyEp) this.el.storyEp.textContent = item.epLabel;
    if (this.el.storyText) this.el.storyText.textContent = item.text;
    if (this.el.btnStoryNext) this.el.btnStoryNext.textContent = t(this.lang, 'storyNextKey');

    if (item.bridgeInfo && this.el.storyBridgeBanner && this.el.btnStoryVisitBridge) {
      this.el.storyBridgeBanner.textContent = t(this.lang, 'bridgeUnlockedBanner', {
        from: item.bridgeInfo.fromName,
        to: item.bridgeInfo.toName,
      });
      this.el.storyBridgeBanner.classList.remove('hidden');
      this.el.btnStoryVisitBridge.textContent = t(this.lang, 'btnVisitBridge');
      this.el.btnStoryVisitBridge.classList.remove('hidden');
      this._currentStoryBridgeId = item.bridgeInfo.islandId;
    } else {
      this.el.storyBridgeBanner?.classList.add('hidden');
      this.el.btnStoryVisitBridge?.classList.add('hidden');
      this._currentStoryBridgeId = null;
    }

    this.el.storyDialog.classList.remove('hidden');
  }

  /** Entering VR: the headset shows the story in its own bubble. */
  closeStoryDialog() {
    this._storyQueue.length = 0;
    this.el.storyDialog?.classList.add('hidden');
    this._currentStoryBridgeId = null;
  }

  isStoryDialogOpen() {
    return !!this.el.storyDialog && !this.el.storyDialog.classList.contains('hidden');
  }

  advanceStoryDialog() {
    this.audio?.playUiClick();
    this._renderNextStoryItem();
  }

  setMenuOpen(open) {
    this.menuOpen = !!open;
    this.el.menuModal?.classList.toggle('hidden', !this.menuOpen);
    if (this.menuOpen) {
      if (document.pointerLockElement) document.exitPointerLock?.();
      const stage = this.state.getUnlockStage();
      // Stage <= 2: single-focus Craft sheet so first-time users aren't overwhelmed by 5 tabs!
      if (stage <= 2) this.activeTab = 'craft';
      this.el.menuTabs.forEach((b) => {
        const showTab = stage >= 3 || b.dataset.tab === 'craft';
        b.classList.toggle('hidden', !showTab);
        b.classList.toggle('active', b.dataset.tab === this.activeTab);
      });
      this.renderMenuBody();
    }
    this.cb?.onMenuToggle?.(this.menuOpen);
  }

  setIslandById(islandId) {
    this.currentIslandId = islandId;
    const isl = ISLANDS.find((i) => i.id === islandId) || ISLANDS[0];
    if (this.el.islandBadge) this.el.islandBadge.textContent = `☁️ ${L(isl, 'name', this.lang)}`;
  }

  setIslandName(name) {
    if (this.el.islandBadge) this.el.islandBadge.textContent = `☁️ ${name}`;
  }

  setContextHint(text) {
    if (!this.el.contextHint) return;
    if (this.el.contextHint.textContent !== text) {
      this.el.contextHint.textContent = text || '';
      this.el.contextHint.classList.toggle('hidden', !text);
    }
  }

  setHoldProgress(progress) {
    if (!this.el.holdRing || !this.el.holdCircle) return;
    const active = progress > 0.01;
    this.el.holdRing.classList.toggle('hidden', !active);
    if (active) {
      const circ = 2 * Math.PI * 20;
      this.el.holdCircle.style.strokeDasharray = `${circ}`;
      this.el.holdCircle.style.strokeDashoffset = `${circ * (1 - progress)}`;
    }
  }

  toast(msg, duration = 3400) {
    this.cb?.onToast?.(msg, duration);
    if (!this.el.toast) return;
    this.el.toast.textContent = msg;
    this.el.toast.classList.remove('hidden');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => {
      this.el.toast.classList.add('hidden');
    }, duration);
  }

  /** Play joyful starburst pop-out animation whenever the player crafts an item! */
  showCraftCelebration(item, count = 1, onDone = null) {
    const el = this.el.craftCeleb;
    if (!el || !item) {
      onDone?.();
      return;
    }
    const lang = this.lang;
    if (this.el.craftCelebTag) this.el.craftCelebTag.textContent = t(lang, 'craftCelebTag');
    if (this.el.craftCelebIcon) this.el.craftCelebIcon.innerHTML = renderItemIconSvg(item.id);
    if (this.el.craftCelebName) this.el.craftCelebName.textContent = `${L(item, 'name', lang)} ×${count}`;

    el.classList.add('hidden');
    void el.offsetWidth; // restart CSS keyframe animations cleanly!
    el.classList.remove('hidden');

    clearTimeout(this._craftCelebTimer);
    this._craftCelebTimer = setTimeout(() => {
      el.classList.add('hidden');
      onDone?.();
    }, 1180);
  }

  applyStaticLanguage() {
    const lang = this.lang;
    document.documentElement.lang = lang;
    document.title = t(lang, 'titlePage');

    const setText = (id, key) => {
      const el = document.getElementById(id);
      if (el) el.textContent = t(lang, key);
    };

    // Swap all 6 illustrated title UI PNGs between JA and EN!
    const prefix = lang === 'en' ? 'img/title/en/' : 'img/title/';
    if (this.el.imgTitleLogo) {
      this.el.imgTitleLogo.src = `${prefix}logo.png`;
      this.el.imgTitleLogo.alt = lang === 'en' ? 'MOFUMOFU CRAFT VR' : 'もふもふクラフト VR';
    }
    if (this.el.imgTitleBanner) {
      this.el.imgTitleBanner.src = `${prefix}banner.png`;
      this.el.imgTitleBanner.alt = lang === 'en' ? 'Build a Cozy Cloud Island Sandbox.' : '雲の島をつくる、やさしいサンドボックス。';
    }
    if (this.el.imgBtnStart) {
      this.el.imgBtnStart.src = `${prefix}btn-start.png`;
      this.el.imgBtnStart.alt = lang === 'en' ? 'START' : 'はじめる';
    }
    if (this.el.imgBtnHowto) {
      this.el.imgBtnHowto.src = `${prefix}btn-howto.png`;
      this.el.imgBtnHowto.alt = lang === 'en' ? 'HOW TO PLAY' : 'あそびかた';
    }
    if (this.el.imgBtnSettings) {
      this.el.imgBtnSettings.src = `${prefix}btn-settings.png`;
      this.el.imgBtnSettings.alt = lang === 'en' ? 'SETTINGS' : 'せってい';
    }
    if (this.el.imgBtnInfo) {
      this.el.imgBtnInfo.src = `${prefix}btn-info.png`;
      this.el.imgBtnInfo.alt = lang === 'en' ? 'INFO' : 'くわしい情報';
    }
    document.getElementById('btn-pc')?.setAttribute('aria-label', lang === 'en' ? 'Start game' : 'はじめる');
    this.el.btnTitleHowto?.setAttribute('aria-label', lang === 'en' ? 'How to Play' : 'あそびかた');
    this.el.btnTitleSettings?.setAttribute('aria-label', lang === 'en' ? 'Settings' : 'せってい');
    this.el.btnTitleInfo?.setAttribute('aria-label', lang === 'en' ? 'More Info' : 'くわしい情報');

    const offBadge = document.getElementById('offline-status');
    if (offBadge) offBadge.textContent = t(lang, window.MOFUMOFU_BUILD ? 'offlineReady' : 'offlineDefault');

    setText('t-btn-vr', 'btnVr');
    setText('t-btn-vr-hero', 'btnVr');
    setText('t-bgm-credit', 'bgmCredit');
    setText('btn-open-wrist', 'btnMenu');
    setText('btn-close-wrist', 'btnClose');
    setText('btn-close-title-modal', 'btnClose');
    setText('btn-story-next', 'storyNextKey');
    if (this.el.moveHint) this.el.moveHint.innerHTML = t(lang, 'moveHint');
    setText('t-place', 'touchPlace');
    setText('t-remove', 'touchRemove');
    setText('t-jump', 'touchJump');

    const backPill = document.getElementById('t-back-lab-pill');
    if (backPill) backPill.textContent = lang === 'ja' ? '← lab にもどる' : '← Back to lab';

    if (this.el.btnLangTitle) this.el.btnLangTitle.textContent = lang === 'ja' ? '🌐 English' : '🌐 日本語';
    if (this.el.btnLangHud) this.el.btnLangHud.textContent = lang === 'ja' ? '🌐 EN' : '🌐 日本語';

    document.getElementById('hud')?.setAttribute('aria-label', lang === 'ja' ? 'ゲーム画面HUD' : 'Game HUD');
    this.el.heartsBar?.setAttribute('aria-label', lang === 'ja' ? 'なかよしハート' : 'Friendship Hearts');
    this.el.hotbar?.setAttribute('aria-label', lang === 'ja' ? 'クイックスロット' : 'Quick Hotbar');

    const tabKeys = { build: 'tabBuild', craft: 'tabCraft', tools: 'tabTools', story: 'tabStory', village: 'tabVillage' };
    this.el.menuTabs.forEach((b) => {
      const k = tabKeys[b.dataset.tab];
      if (k) b.textContent = t(lang, k);
    });

    this.setIslandById(this.currentIslandId);
  }

  /**
   * Progressive Disclosure (Stage 1 -> 5): reveal UI elements one step at a time so
   * first-time players see an uncluttered, cozy sky world with a single unmistakable goal.
   */
  applyUnlockStage() {
    const stage = this.state.getUnlockStage();
    const showHotbar = stage >= 3;
    const showHearts = stage >= 4;
    const showFullHud = stage >= 5;
    const showMenuBtn = showFullHud || !!this.state.quests.q3_house?.done;
    const craftReady = this.state.isCraftQuestReady();

    this.el.islandBadge?.classList.toggle('hidden', stage < 2);
    this.el.questCard?.classList.toggle('hidden', !showFullHud);
    if (this.el.btnOpenMenu) {
      this.el.btnOpenMenu.classList.toggle('hidden', !showMenuBtn);
      this.el.btnOpenMenu.classList.toggle('craft-ready-pulse', craftReady);
      this.el.btnOpenMenu.textContent = t(this.lang, craftReady ? 'btnOpenCraftReady' : 'btnMenu');
    }
    this.el.modeChips?.classList.toggle('hidden', !showFullHud);
    this.el.controlsStrip?.classList.toggle('hidden', !showFullHud);
    this.el.heartsBar?.classList.toggle('hidden', !showHearts);
    this.el.hotbar?.classList.toggle('hidden', !showHotbar);
    this.el.moveHint?.classList.toggle('hidden', stage !== 1 || !!this.state.stats.hasMoved);
  }

  refresh() {
    document.body.classList.toggle('large-text', this.state.settings.textSize === 'large');
    this.applyStaticLanguage();
    this.applyUnlockStage();
    this.renderHearts();
    this.renderHotbar();
    this.renderQuest();
    this.renderModeChips();
    if (this.menuOpen) this.renderMenuBody();
    if (this.titleModalKind) this.renderTitleModal();
  }

  renderTitleModal() {
    const body = this.el.titleModalBody;
    const head = this.el.titleModalHeading;
    if (!body || !head || !this.titleModalKind) return;
    const lang = this.lang;

    if (this.titleModalKind === 'howto') {
      head.textContent = t(lang, 'modalHowto');
      body.innerHTML = `
        <div class="guide-illus-wrap">
          <img src="img/guide/howto.jpg" alt="${t(lang, 'modalHowto')}" class="guide-illus" draggable="false">
        </div>
        <div class="pillars">
          <div class="pillar"><b>${t(lang, 'pillar1Title')}</b><span>${t(lang, 'pillar1Desc')}</span></div>
          <div class="pillar"><b>${t(lang, 'pillar2Title')}</b><span>${t(lang, 'pillar2Desc')}</span></div>
          <div class="pillar"><b>${t(lang, 'pillar3Title')}</b><span>${t(lang, 'pillar3Desc')}</span></div>
          <div class="pillar"><b>${t(lang, 'pillar4Title')}</b><span>${t(lang, 'pillar4Desc')}</span></div>
        </div>
        <div class="howto-box">
          <h3>${t(lang, 'howtoTitle')}</h3>
          <div>${t(lang, 'howtoPc')}</div>
          <div style="margin-top:6px">${t(lang, 'howtoVr')}</div>
        </div>
      `;
    } else if (this.titleModalKind === 'settings') {
      const s = this.state.settings;
      head.textContent = t(lang, 'modalSettings');
      body.innerHTML = `
        <div class="settings-grid">
          <label>${t(lang, 'setLang')}
            <select id="tset-lang">
              <option value="ja" ${lang === 'ja' ? 'selected' : ''}>日本語 (Japanese)</option>
              <option value="en" ${lang === 'en' ? 'selected' : ''}>English (英語)</option>
            </select>
          </label>
          <label>${t(lang, 'setBgmTrack')}
            <select id="tset-bgm-track">
              <option value="auto" ${(s.bgmTrack || 'auto') === 'auto' ? 'selected' : ''}>${t(lang, 'bgmAuto')}</option>
              <option value="pokapoka" ${s.bgmTrack === 'pokapoka' ? 'selected' : ''}>${t(lang, 'bgmPokapoka')}</option>
              <option value="sweetcandy" ${s.bgmTrack === 'sweetcandy' ? 'selected' : ''}>${t(lang, 'bgmSweetcandy')}</option>
              <option value="nightglow" ${s.bgmTrack === 'nightglow' ? 'selected' : ''}>${t(lang, 'bgmNightglow')}</option>
            </select>
          </label>
          <label>${t(lang, 'setVol')}
            <input id="tset-vol" type="range" min="0" max="1" step="0.05" value="${s.volume}">
          </label>
          <label>${t(lang, 'setTime')}
            <select id="tset-time">
              <option value="day" ${s.timeOfDay === 'day' ? 'selected' : ''}>${t(lang, 'timeDayFull')}</option>
              <option value="sunset" ${s.timeOfDay === 'sunset' ? 'selected' : ''}>${t(lang, 'timeSunsetFull')}</option>
              <option value="night" ${s.timeOfDay === 'night' ? 'selected' : ''}>${t(lang, 'timeNightFull')}</option>
            </select>
          </label>
          <label>${t(lang, 'setLoco')}
            <select id="tset-loco">
              <option value="teleport" ${s.locomotion === 'teleport' ? 'selected' : ''}>${t(lang, 'locoTeleport')}</option>
              <option value="smooth" ${s.locomotion === 'smooth' ? 'selected' : ''}>${t(lang, 'locoSmooth')}</option>
            </select>
          </label>
          <label>${t(lang, 'setSnap')}
            <select id="tset-snap">
              <option value="45" ${s.snapTurn === 45 ? 'selected' : ''}>${t(lang, 'snap45')}</option>
              <option value="30" ${s.snapTurn === 30 ? 'selected' : ''}>${t(lang, 'snap30')}</option>
              <option value="0" ${s.snapTurn === 0 ? 'selected' : ''}>${t(lang, 'snap0')}</option>
            </select>
          </label>
          <label>${t(lang, 'setHand')}
            <select id="tset-hand">
              <option value="right" ${s.handedness === 'right' ? 'selected' : ''}>${t(lang, 'handRight')}</option>
              <option value="left" ${s.handedness === 'left' ? 'selected' : ''}>${t(lang, 'handLeft')}</option>
            </select>
          </label>
          <label>${t(lang, 'setText')}
            <select id="tset-text">
              <option value="normal" ${s.textSize === 'normal' ? 'selected' : ''}>${t(lang, 'textNormal')}</option>
              <option value="large" ${s.textSize === 'large' ? 'selected' : ''}>${t(lang, 'textLarge')}</option>
            </select>
          </label>
          <label class="tog"><input id="tset-bgm" type="checkbox" ${s.bgm ? 'checked' : ''}> ${t(lang, 'setBgm')}</label>
          <label class="tog"><input id="tset-seated" type="checkbox" ${s.seated ? 'checked' : ''}> ${t(lang, 'setSeated')}</label>
          <label class="tog"><input id="tset-creative" type="checkbox" ${s.creative ? 'checked' : ''}> ${t(lang, 'setCreative')}</label>
        </div>
      `;
      body.querySelector('#tset-lang')?.addEventListener('change', (e) => this.state.updateSetting('lang', e.target.value));
      body.querySelector('#tset-bgm-track')?.addEventListener('change', (e) => {
        this.state.updateSetting('bgmTrack', e.target.value);
        this.audio?.unlock?.();
        this.audio?.setBgmTrack(e.target.value);
      });
      body.querySelector('#tset-vol')?.addEventListener('input', (e) => {
        const v = Number(e.target.value);
        this.state.updateSetting('volume', v);
        this.audio?.setVolume(v);
      });
      body.querySelector('#tset-time')?.addEventListener('change', (e) => {
        this.state.updateSetting('timeOfDay', e.target.value);
        this.cb?.onSetTime?.(e.target.value);
      });
      body.querySelector('#tset-loco')?.addEventListener('change', (e) => this.state.updateSetting('locomotion', e.target.value));
      body.querySelector('#tset-snap')?.addEventListener('change', (e) => this.state.updateSetting('snapTurn', Number(e.target.value)));
      body.querySelector('#tset-hand')?.addEventListener('change', (e) => this.state.updateSetting('handedness', e.target.value));
      body.querySelector('#tset-text')?.addEventListener('change', (e) => this.state.updateSetting('textSize', e.target.value));
      body.querySelector('#tset-bgm')?.addEventListener('change', (e) => {
        this.state.updateSetting('bgm', e.target.checked);
        this.audio?.unlock?.();
        this.audio?.setBgm(e.target.checked);
      });
      body.querySelector('#tset-seated')?.addEventListener('change', (e) => this.state.updateSetting('seated', e.target.checked));
      body.querySelector('#tset-creative')?.addEventListener('change', (e) => this.state.updateSetting('creative', e.target.checked));
    } else if (this.titleModalKind === 'info') {
      head.textContent = t(lang, 'modalInfo');
      body.innerHTML = `
        <div class="guide-illus-wrap">
          <img src="img/guide/world.jpg" alt="${t(lang, 'modalInfo')}" class="guide-illus" draggable="false">
        </div>
        <p class="info-lead">${t(lang, 'lead')}</p>
        <h3 class="sec-h">${t(lang, 'infoStoryTitle')} — ${t(lang, 'storyTitle')}</h3>
        <div class="info-tag-grid">
          ${STORY_CHAPTERS.map((ch) => `<span class="info-tag">★ ${L(ch, 'title', lang)}</span>`).join('')}
        </div>
        <h3 class="sec-h">${t(lang, 'infoIslandsTitle')}</h3>
        <div class="info-tag-grid">
          ${ISLANDS.map((isl) => `<span class="info-tag">☁️ ${L(isl, 'name', lang)}</span>`).join('')}
        </div>
        <h3 class="sec-h">${t(lang, 'infoResidentsTitle')}</h3>
        <div class="info-tag-grid">
          ${RESIDENTS_DATA.map((r) => `<span class="info-tag">${L(r, 'name', lang)}（${L(r, 'role', lang)}）</span>`).join('')}
        </div>
        <h3 class="sec-h">${t(lang, 'infoCreditsTitle')}</h3>
        <p class="info-lead" style="margin-bottom:6px">
          <a href="https://fai-music.com/contents" target="_blank" rel="noopener noreferrer" style="color:var(--sky-deep);font-weight:800;">${t(lang, 'bgmCredit')}</a>
          （ぽかぽか日和 / すうぃーときゃんでぃ / NightGlow）
        </p>
        <div class="info-links-row">
          <a class="info-link-btn" href="docs/DESIGN.md">📄 ${t(lang, 'designLink')}</a>
          <a class="info-link-btn" href="../">🏠 ${t(lang, 'backToLab')}</a>
        </div>
      `;
    }
  }

  renderHearts() {
    if (!this.el.heartsBar) return;
    const filled = this.state.getTotalFriendshipHearts();
    let html = '';
    for (let i = 0; i < 5; i++) {
      html += `<span class="heart-ico ${i < filled ? 'on' : ''}" aria-hidden="true">♥</span>`;
    }
    this.el.heartsBar.innerHTML = html;
  }

  renderHotbar() {
    if (!this.el.hotbar) return;
    const lang = this.lang;
    const visibleBar = this.state.getVisibleHotbar();
    const activeQ = this.state.getActiveQuest();
    const activeIdx = Math.min(this.state.hotbarIndex, Math.max(0, visibleBar.length - 1));

    // Decide which slot should gently pulse gold to guide the next onboarding step
    let pulseId = null;
    if (activeQ?.id === 'q3_house') {
      if (!this.state.houseBlueprintOrigin) {
        pulseId = 'house_blueprint';
      } else {
        const layers = this.state.stats.ep3LayerStats;
        const activeLayer = Array.isArray(layers) ? layers.find((l) => !l.complete) : null;
        pulseId = activeLayer?.itemId || 'cream_plush';
      }
    } else if (activeQ?.action === 'build_site') {
      pulseId = this.state.siteLayer?.stats.find((l) => !l.complete)?.itemId;
    } else if (activeQ?.id === 'q5_farm') {
      pulseId = this.state.getSelectedItemId() === 'watering_can' ? 'watering_can' : 'seed';
    }

    this.el.hotbar.innerHTML = '';
    visibleBar.forEach((itemId, idx) => {
      const it = ITEMS[itemId];
      if (!it) return;
      const btn = document.createElement('button');
      btn.type = 'button';
      const isPulse = pulseId === itemId;
      btn.className = 'slot' + (idx === activeIdx ? ' active' : '') + (isPulse ? ' slot-pulse' : '');
      const cnt = it.kind === 'tool' ? '' : (this.state.settings.creative ? '∞' : this.state.getCount(itemId));
      const shortLabel = L(it, 'short', lang) || L(it, 'name', lang);
      btn.innerHTML = `
        <span class="slot-key">${idx + 1}</span>
        <span class="slot-swatch">${renderItemIconSvg(itemId)}</span>
        <span class="slot-name">${shortLabel}</span>
        ${cnt !== '' ? `<span class="slot-cnt">${cnt}</span>` : ''}
      `;
      btn.addEventListener('click', () => {
        this.state.selectHotbar(idx);
        this.audio?.playUiClick();
      });
      this.el.hotbar.appendChild(btn);
    });
  }

  renderBlueprintPanel(q) {
    const el = this.el.blueprintPanel;
    if (!el) return;
    const site = q?.action === 'build_site' && this.state.siteLayer?.id === q.id ? this.state.siteLayer.stats : null;
    const show = !!site || (!!q && q.id === 'q3_house' && !!this.state.houseBlueprintOrigin);
    el.classList.toggle('hidden', !show);
    if (!show) return;

    const lang = this.lang;
    const stats = site || this.state.stats.ep3LayerStats || [
      { id: 'wall_low', itemId: 'cream_plush', placed: 0, total: 7, complete: false },
      { id: 'wall_high', itemId: 'pink_plush', placed: 0, total: 7, complete: false },
      { id: 'roof', itemId: 'roof_block', placed: 0, total: 9, complete: false },
      { id: 'lantern', itemId: 'lantern', placed: 0, total: 1, complete: false },
    ];
    const stepKeys = ['bpStep1', 'bpStep2', 'bpStep3', 'bpStep4'];
    const activeIdx = stats.findIndex((l) => !l.complete);

    el.innerHTML = `
      <div class="bp-head">
        <span>${site ? L(q, 'buildName', lang) : t(lang, 'bpCardTitle')}</span>
        <span class="bp-total">${q.progress}/${q.target}</span>
      </div>
      ${stats.map((l, i) => {
        const cls = l.complete ? 'done' : i === activeIdx ? 'active' : '';
        const cntLabel = l.complete ? '✅' : `${l.placed}/${l.total}`;
        return `
          <div class="bp-row ${cls}">
            <span class="bp-row-left">
              <span class="bp-ico">${renderItemIconSvg(l.itemId)}</span>
              <span>${site ? L(ITEMS[l.itemId], 'name', lang) : t(lang, stepKeys[i] || 'bpStep1')}</span>
            </span>
            <span class="bp-cnt">${cntLabel}</span>
          </div>
        `;
      }).join('')}
    `;
  }

  renderQuest() {
    const lang = this.lang;
    const q = this.state.getActiveQuest();
    if (this.el.starShardsBadge) {
      const shards = this.state.getEarnedStarShards();
      this.el.starShardsBadge.textContent = '★'.repeat(shards) + '☆'.repeat(5 - shards);
    }
    if (this.el.controlsStrip) {
      this.el.controlsStrip.innerHTML = lang === 'en'
        ? '<kbd>WASD</kbd> Move · <kbd>Click</kbd> Talk/Place · <kbd>Hold Right</kbd> Remove · <kbd>E</kbd> Menu · <kbd>T</kbd> Sky · <kbd>M</kbd> BGM'
        : '<kbd>WASD</kbd> 移動 · <kbd>クリック</kbd> 話す/置く · <kbd>右長押し</kbd> 撤去 · <kbd>E</kbd> メニュー · <kbd>T</kbd> 空 · <kbd>M</kbd> BGM';
    }
    if (this.el.questCard) {
      this.el.questCard.title = t(lang, 'questCardTip');
    }
    this.renderBlueprintPanel(q);
    if (!this.el.questTitle) return;

    if (!q) {
      if (this.el.questStepPill) this.el.questStepPill.textContent = t(lang, 'stepBadge', { ep: QUESTS.length, total: QUESTS.length });
      this.el.questTitle.textContent = t(lang, 'questAllDoneTitle');
      this.el.questDesc.textContent = t(lang, 'questAllDoneDesc');
      if (this.el.questBar) this.el.questBar.style.width = '100%';
      if (this.el.questNextBridge) this.el.questNextBridge.textContent = t(lang, 'nextBridgeDoneChip');
      this.el.guideBanner?.classList.add('hidden');
      return;
    }

    const bpPlaced = !!this.state.houseBlueprintOrigin;
    const bpLayers = this.state.stats.ep3LayerStats;
    const activeLayer = Array.isArray(bpLayers) ? bpLayers.find((l) => !l.complete) : null;
    const isCraftItemQ = q.action === 'craft_item' && q.targetItem;
    const craftReady = isCraftItemQ && this.state.isCraftQuestReady(q);
    const gatherItemDef = q.gatherItem ? ITEMS[q.gatherItem] : null;
    const targetItemDef = q.targetItem ? ITEMS[q.targetItem] : null;
    const gatherHave = q.gatherItem ? Math.min(q.gatherNeed || 1, this.state.getCount(q.gatherItem)) : 0;
    const gatherNeed = q.gatherNeed || 1;

    let progressLabel = `${q.progress}/${q.target}`;
    if (q.id === 'q3_house') {
      progressLabel = bpPlaced ? `🏠 ${q.progress}/${q.target}` : '📜 0/1';
    } else if (q.action === 'build_site') {
      progressLabel = `🧱 ${q.progress}/${q.target}`;
    } else if (isCraftItemQ) {
      progressLabel = craftReady
        ? '🔨 OK!'
        : (gatherItemDef ? `${gatherItemDef.icon} ${gatherHave}/${gatherNeed}` : `${q.progress}/${q.target}`);
    } else if (q.action === 'gather_item' && targetItemDef) {
      progressLabel = `${targetItemDef.icon} ${q.progress}/${q.target}`;
    }

    if (this.el.questStepPill) {
      this.el.questStepPill.textContent = t(lang, 'stepBadge', { ep: q.ep, total: QUESTS.length });
    }
    this.el.questTitle.textContent = L(q, 'title', lang);
    this.el.questDesc.textContent = `${L(q, 'desc', lang)} (${progressLabel})`;
    if (this.el.questBar) {
      this.el.questBar.style.width = `${Math.round((q.progress / q.target) * 100)}%`;
    }

    if (this.el.questNextBridge) {
      const nextBrQ = this.state.getNextBridgeQuest();
      const brIsland = nextBrQ ? ISLANDS.find((i) => i.id === nextBrQ.unlocksIsland) : null;
      this.el.questNextBridge.textContent = brIsland
        ? t(lang, 'nextBridgeChip', { name: L(brIsland, 'name', lang), ep: nextBrQ.ep })
        : t(lang, 'nextBridgeDoneChip');
    }

    if (this.el.guideBanner) {
      this.el.guideBanner.classList.remove('hidden');
      if (this.el.guideStep) this.el.guideStep.textContent = t(lang, 'stepShort', { ep: q.ep });
      if (this.el.guideProgress) this.el.guideProgress.textContent = progressLabel;
      if (this.el.guideText) {
        if (q.id === 'q3_house') {
          if (!bpPlaced) {
            this.el.guideText.textContent = t(lang, 'ep3HintLay');
          } else if (!activeLayer || activeLayer.id === 'wall_low') {
            this.el.guideText.textContent = t(lang, 'ep3HintWallLow', { left: activeLayer ? activeLayer.remaining : 7 });
          } else if (activeLayer.id === 'wall_high') {
            this.el.guideText.textContent = t(lang, 'ep3HintWallHigh', { left: activeLayer.remaining });
          } else if (activeLayer.id === 'roof') {
            this.el.guideText.textContent = t(lang, 'ep3HintRoof', { left: activeLayer.remaining });
          } else {
            this.el.guideText.textContent = t(lang, 'ep3HintLantern');
          }
        } else if (isCraftItemQ && targetItemDef) {
          if (craftReady) {
            this.el.guideText.textContent = t(lang, 'craftReadyPhaseHint', { target: L(targetItemDef, 'name', lang) });
          } else if (gatherItemDef) {
            const isl = ISLANDS.find((i) => i.id === q.targetIsland) || ISLANDS[0];
            this.el.guideText.textContent = t(lang, 'craftGatherPhaseHint', {
              island: L(isl, 'name', lang),
              icon: gatherItemDef.icon,
              mat: L(gatherItemDef, 'name', lang),
              have: gatherHave,
              need: gatherNeed,
              target: L(targetItemDef, 'name', lang),
            });
          } else {
            this.el.guideText.textContent = L(q, 'stepHint', lang) || L(q, 'desc', lang);
          }
        } else {
          this.el.guideText.textContent = L(q, 'stepHint', lang) || L(q, 'desc', lang);
        }
      }
      // Show quick "Go to Bridge" helper when target resource is on another unlocked island and still gathering!
      const needIslandBridge = q.targetIsland && q.targetIsland !== 'village' && q.targetIsland !== this.currentIslandId && !craftReady;
      const showBridgeBtn = !!needIslandBridge && this.state.isIslandUnlocked(q.targetIsland);
      this._guideBridgeIslandId = showBridgeBtn ? q.targetIsland : null;
      if (this.el.btnGuideBridge) {
        this.el.btnGuideBridge.textContent = t(lang, 'btnGuideBridge');
        this.el.btnGuideBridge.classList.toggle('hidden', !showBridgeBtn);
      }
    }
  }

  updateCompass(info) {
    if (!this.el.guideBanner || !info) return;
    if (this.el.guideArrow) this.el.guideArrow.textContent = info.arrow;
    if (this.el.guideDist) this.el.guideDist.textContent = `${info.dist}m`;
  }

  _renderSkyMapSvg(lang) {
    const unlocked = new Set(this.state.getUnlockedIslands());
    const visited = new Set(this.state.stats.visitedIslands);
    const activeQ = this.state.getActiveQuest();
    const targetIslandId = activeQ?.targetIsland || (activeQ?.guide?.id && ISLANDS.some((i) => i.id === activeQ.guide.id) ? activeQ.guide.id : null);

    // Map XZ world coords (-52..50, -58..38) to SVG (0..540, 0..240)
    const toSvg = (x, z) => [
      Math.round(((x + 54) / 106) * 490 + 25),
      Math.round(((z + 60) / 102) * 206 + 18),
    ];
    const islMap = new Map(ISLANDS.map((i) => [i.id, i]));

    const bridgeLines = SKY_BRIDGES.map((br) => {
      const a = islMap.get(br.fromIsland);
      const b = islMap.get(br.toIsland);
      if (!a || !b) return '';
      const [x1, y1] = toSvg(a.center.x, a.center.z);
      const [x2, y2] = toSvg(b.center.x, b.center.z);
      const open = unlocked.has(br.toIsland);
      return open
        ? `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${br.color || '#FF9EC4'}" stroke-width="4" stroke-linecap="round" opacity="0.92"/>`
        : `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#b9c6df" stroke-width="2" stroke-dasharray="5 5" opacity="0.55"/>`;
    }).join('');

    const nodes = ISLANDS.map((isl) => {
      const [cx, cy] = toSvg(isl.center.x, isl.center.z);
      const isOpen = unlocked.has(isl.id);
      const isHere = this.currentIslandId === isl.id;
      const isTarget = targetIslandId === isl.id;
      const isVis = visited.has(isl.id);
      const fill = isHere ? '#FFD34E' : isOpen ? (isVis ? '#82D1FF' : '#FFB5D6') : '#CFD7E6';
      const stroke = isTarget ? '#FF7FB6' : '#FFFFFF';
      const label = L(isl, 'name', lang).slice(0, lang === 'en' ? 11 : 6);
      return `
        <g class="sky-map-node ${isOpen ? '' : 'locked'}" data-map-warp="${isl.id}" data-locked="${isOpen ? '0' : '1'}">
          ${isTarget ? `<circle cx="${cx}" cy="${cy}" r="14" fill="none" stroke="#FF8AC2" stroke-width="2.5" opacity="0.85"/>` : ''}
          <circle cx="${cx}" cy="${cy}" r="${isHere ? 9.5 : 7.5}" fill="${fill}" stroke="${stroke}" stroke-width="2.4"/>
          <text x="${cx}" y="${cy + 17}" text-anchor="middle" font-size="9.5" font-weight="800" fill="${isOpen ? '#3C314C' : '#85809A'}">${isOpen ? '' : '🔒'}${label}</text>
        </g>
      `;
    }).join('');

    return `
      <div class="sky-map-wrap">
        <svg class="sky-map-svg" viewBox="0 0 540 242" role="img" aria-label="${t(lang, 'secIslands')}">
          ${bridgeLines}
          ${nodes}
        </svg>
      </div>
    `;
  }

  renderModeChips() {
    if (!this.el.modeChips) return;
    const lang = this.lang;
    const dye = this.state.getCurrentDye();
    const timeKey = this.state.settings.timeOfDay === 'day' ? 'timeDay' : this.state.settings.timeOfDay === 'sunset' ? 'timeSunset' : 'timeNight';
    const trackMeta = this.audio?.getCurrentTrackMeta?.();
    const bgmLabel = this.state.settings.bgm && trackMeta
      ? t(lang, 'chipBgmOn', { title: L(trackMeta, 'title', lang) })
      : t(lang, 'chipBgmOff');
    this.el.modeChips.innerHTML = `
      <span class="chip">${t(lang, 'chipRot', { deg: this.state.rotation * 90 })} <kbd>R</kbd></span>
      <span class="chip ${this.state.lineMode ? 'on' : ''}">${t(lang, this.state.lineMode ? 'chipLineOn' : 'chipLineOff')} <kbd>L</kbd></span>
      <span class="chip"><i class="dot" style="background:${dye.hex}"></i>${t(lang, 'chipColor', { name: L(dye, 'name', lang) })} <kbd>C</kbd></span>
      <span class="chip">${t(lang, timeKey)} <kbd>T</kbd></span>
      <span class="chip ${this.state.settings.bgm ? 'on' : ''}">${bgmLabel} <kbd>M</kbd></span>
      ${this.state.settings.creative ? `<span class="chip on">${t(lang, 'chipCreative')}</span>` : ''}
    `;
  }

  renderMenuBody() {
    const body = this.el.menuBody;
    if (!body) return;
    const lang = this.lang;

    if (this.activeTab === 'build') {
      const list = Object.values(ITEMS).filter((it) => it.kind === 'block' || it.kind === 'prop');
      body.innerHTML = `
        <p class="menu-lead">${t(lang, 'buildLead', { count: list.length })}</p>
        <div class="card-grid">
          ${list.map((it) => {
            const cnt = this.state.settings.creative ? '∞' : this.state.getCount(it.id);
            const active = this.state.getSelectedItemId() === it.id ? 'active' : '';
            return `
              <button type="button" class="item-card ${active}" data-equip="${it.id}">
                <span class="ic-swatch">${renderItemIconSvg(it.id)}</span>
                <b>${L(it, 'name', lang)}</b>
                <small>${L(it, 'desc', lang)}</small>
                <span class="ic-cnt ${cnt === 0 ? 'zero' : ''}">${t(lang, 'owned', { count: cnt })}</span>
              </button>
            `;
          }).join('')}
        </div>
      `;
      body.querySelectorAll('[data-equip]').forEach((b) => {
        b.addEventListener('click', () => {
          this.state.assignHotbar(this.state.hotbarIndex, b.dataset.equip);
          this.audio?.playUiClick();
          this.toast(t(lang, 'toastEquipped', { name: L(ITEMS[b.dataset.equip], 'name', lang) }));
        });
      });
    } else if (this.activeTab === 'craft') {
      const stage = this.state.getUnlockStage();
      const activeQ = this.state.getActiveQuest();
      const missionOutId = activeQ?.action === 'craft_item' ? activeQ.targetItem : null;
      const STARTER_IDS = ['r_cream_plush', 'r_pink_plush', 'r_lantern'];
      const baseRecipes = stage <= 2
        ? RECIPES.filter((r) => STARTER_IDS.includes(r.id))
        : RECIPES;
      // Pin active mission recipe to #1, followed by currently craftable recipes!
      const recipes = [...baseRecipes].sort((a, b) => {
        const am = a.out === missionOutId ? 2 : canCraft(this.state, a) ? 1 : 0;
        const bm = b.out === missionOutId ? 2 : canCraft(this.state, b) ? 1 : 0;
        return bm - am;
      });
      body.innerHTML = `
        <p class="menu-lead">${t(lang, stage <= 2 ? 'craftStage2Lead' : 'craftLead')}</p>
        <div class="recipe-grid">
          ${recipes.map((r) => {
            const ok = canCraft(this.state, r);
            const isMission = r.out === missionOutId;
            const isRec = isMission || (stage <= 2 && r.id === 'r_cream_plush');
            const badgeText = isMission ? t(lang, 'craftMissionBadge') : t(lang, 'recommendedBadge');
            const out = ITEMS[r.out];
            const mats = Object.entries(r.in).map(([mid, need]) => {
              const m = ITEMS[mid];
              const have = this.state.getCount(mid);
              const enough = this.state.settings.creative || have >= need;
              return `<span class="mat-pill ${enough ? 'ok' : 'ng'}">${m.icon}${L(m, 'name', lang)} ${this.state.settings.creative ? '∞' : have}/${need}</span>`;
            }).join('');
            return `
              <div class="recipe-card ${ok ? 'ok' : 'ng'} ${isRec ? 'recommended' : ''}">
                <div class="rc-mats">${mats}</div>
                <div class="rc-arrow">→</div>
                <div class="rc-out">
                  <span class="ic-swatch">${renderItemIconSvg(out.id)}</span>
                  <div>
                    <b>${L(out, 'name', lang)} ×${r.count}${isRec ? `<span class="rc-rec-badge">${badgeText}</span>` : ''}</b>
                    <small>${L(out, 'desc', lang)}</small>
                  </div>
                </div>
                <button type="button" class="btn-craft ${ok ? '' : 'disabled'}" data-craft="${r.id}" ${ok ? '' : 'disabled'}>
                  ${t(lang, ok ? 'craftDo' : 'craftLack')}
                </button>
              </div>
            `;
          }).join('')}
        </div>
      `;
      body.querySelectorAll('[data-craft]').forEach((b) => {
        b.addEventListener('click', () => {
          const wasStage2 = this.state.getUnlockStage() <= 2;
          const res = craftRecipe(this.state, b.dataset.craft, this.audio);
          if (res.ok) {
            const unlockedHouseStep = wasStage2 && this.state.getUnlockStage() >= 3;
            this.cb?.onCraftDone?.(res.item, res.recipe.count, unlockedHouseStep);
            if (unlockedHouseStep) {
              // Play the celebratory pop-out animation first, then close modal & pan camera to the House Plot!
              this.showCraftCelebration(res.item, res.recipe.count, () => {
                this.setMenuOpen(false);
                this.cb?.onFirstCraftRevealHouse?.();
              });
            } else {
              this.showCraftCelebration(res.item, res.recipe.count);
              this.renderMenuBody();
            }
          }
        });
      });
    } else if (this.activeTab === 'tools') {
      const tools = Object.values(ITEMS).filter((it) => it.kind === 'tool' || it.kind === 'seed');
      const mats = Object.values(ITEMS).filter((it) => it.kind === 'material');
      body.innerHTML = `
        <h3 class="sec-h">${t(lang, 'secTools')}</h3>
        <div class="card-grid compact">
          ${tools.map((it) => `
            <button type="button" class="item-card ${this.state.getSelectedItemId() === it.id ? 'active' : ''}" data-equip="${it.id}">
              <span class="ic-swatch">${renderItemIconSvg(it.id)}</span>
              <b>${L(it, 'name', lang)}</b>
              <small>${L(it, 'desc', lang)}</small>
              ${it.kind === 'seed' ? `<span class="ic-cnt">${t(lang, 'owned', { count: this.state.getCount(it.id) })}</span>` : ''}
            </button>
          `).join('')}
        </div>
        <h3 class="sec-h">${t(lang, 'secDye')}</h3>
        <div class="dye-row">
          ${DYE_COLORS.map((d, idx) => `
            <button type="button" class="dye-btn ${this.state.dyeIndex === idx ? 'active' : ''}" data-dye="${idx}" style="background:${d.hex}">
              ${L(d, 'name', lang)}
            </button>
          `).join('')}
        </div>
        <h3 class="sec-h">${t(lang, 'secBag')}</h3>
        <div class="mat-bag">
          ${mats.map((m) => `
            <div class="bag-chip">
              <span>${m.icon} ${L(m, 'name', lang)}</span>
              <b>${this.state.settings.creative ? '∞' : this.state.getCount(m.id)}</b>
            </div>
          `).join('')}
        </div>
      `;
      body.querySelectorAll('[data-equip]').forEach((b) => {
        b.addEventListener('click', () => {
          this.state.assignHotbar(this.state.hotbarIndex, b.dataset.equip);
          this.audio?.playUiClick();
        });
      });
      body.querySelectorAll('[data-dye]').forEach((b) => {
        b.addEventListener('click', () => {
          this.state.dyeIndex = Number(b.dataset.dye);
          this.state.assignHotbar(this.state.hotbarIndex, 'dye_brush');
          this.audio?.playUiClick();
          this.toast(t(lang, 'toastDyePick', { name: L(this.state.getCurrentDye(), 'name', lang) }));
          this.renderMenuBody();
        });
      });
    } else if (this.activeTab === 'story') {
      const shards = this.state.getEarnedStarShards();
      const doneCnt = this.state.getCompletedQuestCount();
      body.innerHTML = `
        <div class="guide-illus-wrap">
          <img src="img/guide/world.jpg" alt="${t(lang, 'storyTitle')}" class="guide-illus" draggable="false">
        </div>
        <div class="story-summary-bar">
          <span>📖 ${t(lang, 'storyTitle')}</span>
          <span class="shard-stars">${'★'.repeat(shards)}${'☆'.repeat(5 - shards)}</span>
          <span>${t(lang, 'storyEpisodesDone', { done: doneCnt, total: QUESTS.length })}</span>
        </div>
        <p class="menu-lead">${t(lang, 'storyLead')}</p>
        ${STORY_CHAPTERS.map((ch) => {
          const eps = QUESTS.filter((q) => q.chapter === ch.id);
          const chDone = eps.every((q) => this.state.quests[q.id]?.done);
          return `
            <div class="chapter-card ${chDone ? 'cleared' : ''}">
              <div class="chapter-head">
                <b>${chDone ? '🌟' : '📘'} ${L(ch, 'title', lang)}</b>
                <span class="chapter-shard-pill ${chDone ? 'on' : ''}">${chDone ? '★' : '☆'} ${L(ch, 'shardName', lang)}</span>
              </div>
              <p class="chapter-desc">${L(ch, 'subtitle', lang)}</p>
              <div class="quest-list">
                ${eps.map((q) => {
                  const st = this.state.quests[q.id] || { progress: 0, done: false };
                  return `<div class="ql-item ${st.done ? 'done' : ''}">
                    <span>${st.done ? '✅' : '🌱'} <b>${L(q, 'title', lang)}</b> — ${L(q, 'desc', lang)} (${st.progress}/${q.target})</span>
                    <small>${t(lang, 'questReward', { text: L(q, 'rewardText', lang) })}</small>
                  </div>`;
                }).join('')}
              </div>
            </div>
          `;
        }).join('')}
      `;
    } else {
      const s = this.state.settings;
      const unlocked = new Set(this.state.getUnlockedIslands());
      body.innerHTML = `
        <h3 class="sec-h">${t(lang, 'secIslands')} (${unlocked.size}/${ISLANDS.length})</h3>
        ${this._renderSkyMapSvg(lang)}
        <div class="island-grid">
          ${ISLANDS.map((isl) => {
            const isOpen = unlocked.has(isl.id);
            const visited = this.state.stats.visitedIslands.includes(isl.id);
            const isHere = this.currentIslandId === isl.id;
            const unlockEp = this.state.getIslandUnlockEpisode(isl.id);
            const statusText = !isOpen && unlockEp
              ? t(lang, 'islandLockedHint', { ep: unlockEp.ep })
              : visited ? t(lang, 'islandVisitedTag') : t(lang, 'islandUnlockedTag');
            return `
              <button type="button" class="island-btn ${isOpen ? '' : 'locked'} ${isHere ? 'current-island' : ''}" data-warp="${isl.id}" ${isOpen ? '' : 'disabled'}>
                <b>${!isOpen ? '🔒' : visited ? '✨' : '🌈'} ${L(isl, 'name', lang)}</b>
                <small>${L(isl, 'subtitle', lang)}</small>
                <span class="island-status-tag">${statusText}</span>
              </button>
            `;
          }).join('')}
        </div>

        <h3 class="sec-h">${t(lang, 'secSettings')}</h3>
        <div class="settings-grid">
          <label>${t(lang, 'setLang')}
            <select id="set-lang">
              <option value="ja" ${lang === 'ja' ? 'selected' : ''}>日本語 (Japanese)</option>
              <option value="en" ${lang === 'en' ? 'selected' : ''}>English (英語)</option>
            </select>
          </label>
          <label>${t(lang, 'setLoco')}
            <select id="set-loco">
              <option value="teleport" ${s.locomotion === 'teleport' ? 'selected' : ''}>${t(lang, 'locoTeleport')}</option>
              <option value="smooth" ${s.locomotion === 'smooth' ? 'selected' : ''}>${t(lang, 'locoSmooth')}</option>
            </select>
          </label>
          <label>${t(lang, 'setSnap')}
            <select id="set-snap">
              <option value="45" ${s.snapTurn === 45 ? 'selected' : ''}>${t(lang, 'snap45')}</option>
              <option value="30" ${s.snapTurn === 30 ? 'selected' : ''}>${t(lang, 'snap30')}</option>
              <option value="0" ${s.snapTurn === 0 ? 'selected' : ''}>${t(lang, 'snap0')}</option>
            </select>
          </label>
          <label>${t(lang, 'setHand')}
            <select id="set-hand">
              <option value="right" ${s.handedness === 'right' ? 'selected' : ''}>${t(lang, 'handRight')}</option>
              <option value="left" ${s.handedness === 'left' ? 'selected' : ''}>${t(lang, 'handLeft')}</option>
            </select>
          </label>
          <label>${t(lang, 'setTime')}
            <select id="set-time">
              <option value="day" ${s.timeOfDay === 'day' ? 'selected' : ''}>${t(lang, 'timeDayFull')}</option>
              <option value="sunset" ${s.timeOfDay === 'sunset' ? 'selected' : ''}>${t(lang, 'timeSunsetFull')}</option>
              <option value="night" ${s.timeOfDay === 'night' ? 'selected' : ''}>${t(lang, 'timeNightFull')}</option>
            </select>
          </label>
          <label>${t(lang, 'setText')}
            <select id="set-text">
              <option value="normal" ${s.textSize === 'normal' ? 'selected' : ''}>${t(lang, 'textNormal')}</option>
              <option value="large" ${s.textSize === 'large' ? 'selected' : ''}>${t(lang, 'textLarge')}</option>
            </select>
          </label>
          <label>${t(lang, 'setBgmTrack')}
            <select id="set-bgm-track">
              <option value="auto" ${(s.bgmTrack || 'auto') === 'auto' ? 'selected' : ''}>${t(lang, 'bgmAuto')}</option>
              <option value="pokapoka" ${s.bgmTrack === 'pokapoka' ? 'selected' : ''}>${t(lang, 'bgmPokapoka')}</option>
              <option value="sweetcandy" ${s.bgmTrack === 'sweetcandy' ? 'selected' : ''}>${t(lang, 'bgmSweetcandy')}</option>
              <option value="nightglow" ${s.bgmTrack === 'nightglow' ? 'selected' : ''}>${t(lang, 'bgmNightglow')}</option>
            </select>
          </label>
          <label>${t(lang, 'setVol')}
            <input id="set-vol" type="range" min="0" max="1" step="0.05" value="${s.volume}">
          </label>
          <label class="tog"><input id="set-seated" type="checkbox" ${s.seated ? 'checked' : ''}> ${t(lang, 'setSeated')}</label>
          <label class="tog"><input id="set-bgm" type="checkbox" ${s.bgm ? 'checked' : ''}> ${t(lang, 'setBgm')}</label>
          <label class="tog"><input id="set-creative" type="checkbox" ${s.creative ? 'checked' : ''}> ${t(lang, 'setCreative')}</label>
        </div>
        <p class="menu-lead" style="margin-top:8px;font-size:12px;">
          <a href="https://fai-music.com/contents" target="_blank" rel="noopener noreferrer" style="color:inherit;font-weight:700;">${t(lang, 'bgmCredit')}</a>
          （ぽかぽか日和 / すうぃーときゃんでぃ / NightGlow）
        </p>

        <h3 class="sec-h">${t(lang, 'secSave')}</h3>
        <div class="action-row">
          <button type="button" class="act-btn primary" id="btn-save-now">${t(lang, 'btnSave')}</button>
          <button type="button" class="act-btn" id="btn-photo-now">${t(lang, 'btnPhoto')}</button>
          <button type="button" class="act-btn" id="btn-export-island">${t(lang, 'btnExport')}</button>
          <button type="button" class="act-btn" id="btn-import-island">${t(lang, 'btnImport')}</button>
          <button type="button" class="act-btn danger" id="btn-reset-world">${t(lang, 'btnReset')}</button>
        </div>
      `;

      body.querySelectorAll('[data-warp]').forEach((b) => {
        b.addEventListener('click', () => {
          if (!this.state.isIslandUnlocked(b.dataset.warp)) return;
          this.cb?.onTeleportIsland?.(b.dataset.warp);
          this.setMenuOpen(false);
        });
      });
      body.querySelectorAll('[data-map-warp]').forEach((g) => {
        g.addEventListener('click', () => {
          const id = g.dataset.mapWarp;
          if (!id || !this.state.isIslandUnlocked(id)) return;
          this.cb?.onTeleportIsland?.(id);
          this.setMenuOpen(false);
        });
      });
      body.querySelector('#set-lang')?.addEventListener('change', (e) => this.state.updateSetting('lang', e.target.value));
      body.querySelector('#set-loco')?.addEventListener('change', (e) => this.state.updateSetting('locomotion', e.target.value));
      body.querySelector('#set-snap')?.addEventListener('change', (e) => this.state.updateSetting('snapTurn', Number(e.target.value)));
      body.querySelector('#set-hand')?.addEventListener('change', (e) => this.state.updateSetting('handedness', e.target.value));
      body.querySelector('#set-time')?.addEventListener('change', (e) => {
        this.state.updateSetting('timeOfDay', e.target.value);
        this.cb?.onSetTime?.(e.target.value);
      });
      body.querySelector('#set-text')?.addEventListener('change', (e) => this.state.updateSetting('textSize', e.target.value));
      body.querySelector('#set-bgm-track')?.addEventListener('change', (e) => {
        this.state.updateSetting('bgmTrack', e.target.value);
        this.audio?.unlock?.();
        this.audio?.setBgmTrack(e.target.value);
        this.renderModeChips();
      });
      body.querySelector('#set-vol')?.addEventListener('input', (e) => {
        const v = Number(e.target.value);
        this.state.updateSetting('volume', v);
        this.audio?.setVolume(v);
      });
      body.querySelector('#set-seated')?.addEventListener('change', (e) => this.state.updateSetting('seated', e.target.checked));
      body.querySelector('#set-bgm')?.addEventListener('change', (e) => {
        this.state.updateSetting('bgm', e.target.checked);
        this.audio?.unlock?.();
        this.audio?.setBgm(e.target.checked);
        this.renderModeChips();
      });
      body.querySelector('#set-creative')?.addEventListener('change', (e) => this.state.updateSetting('creative', e.target.checked));
      body.querySelector('#btn-save-now')?.addEventListener('click', () => this.cb?.onSave?.());
      body.querySelector('#btn-photo-now')?.addEventListener('click', () => { this.setMenuOpen(false); this.cb?.onPhoto?.(); });
      body.querySelector('#btn-export-island')?.addEventListener('click', () => this.cb?.onExportIsland?.());
      body.querySelector('#btn-import-island')?.addEventListener('click', () => this.el.importInput?.click());
      body.querySelector('#btn-reset-world')?.addEventListener('click', () => {
        if (confirm(t(lang, 'confirmReset'))) {
          this.cb?.onResetWorld?.();
          this.setMenuOpen(false);
        }
      });
    }
  }
}
