/**
 * main.js
 * DEV-04 3D 發想星系（Idea Orbit v0.11.0）
 * 完整保留 v0.5.0 三大 3D 模式（立體星芒 / 平面星盤 / 自由浮游）與所有細節功能，
 * 並新增：
 * - 開始首頁（Start Hub）：繼續上次進度、思考模式選擇（模式 01 + 預留模式 02）、範本／Excel(.xlsx)／CSV／Google Sheet 載入
 * - 全系統單語 UI 切換（繁體中文 / English / 日本語）
 * - 動態詞庫語言複選（跟隨上傳檔案之 _Languages 分頁生成）
 * - 分頁群組篩選（多頁 Excel 自動分類標籤）
 * - BYOK Gemini API 詞庫擴充與匯出更新後的 .xlsx 檔案
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  loadLocalWords,
  uploadWordBankFile,
  loadGoogleSheetCSV,
  downloadTemplateXlsx,
  downloadTemplateCsv,
  exportWordBankXlsx,
  exportWordBankCsv,
  expandCategoryWithAI,
  formatItemByLangs,
  localizeLabel,
  saveWorkspaceSession,
  loadWorkspaceSession,
  clearWorkspaceSession,
  loadSavedProjects,
  saveNamedProject,
  deleteSavedProject,
  validateWordBank,
  mergeWordBanks,
} from './dataLoader.js';
import { getUiLang, setUiLang, t, applyUiTranslations } from './i18n.js';
import { bgmEngine } from './bgmEngine.js';

// =============================
// 常數與預設攝影機方向
// =============================
const CAMERA_DIR_3D = new THREE.Vector3(0, 0.34, 0.94).normalize();
const CAMERA_DIR_FLAT = new THREE.Vector3(0, 0.72, 0.69).normalize();
const CAMERA_DIR_FREE = new THREE.Vector3(0, 0.24, 0.97).normalize();
const CAMERA_TARGET_3D = new THREE.Vector3(0, -0.15, 0.4);
const CAMERA_TARGET_FLAT = new THREE.Vector3(0, -0.1, 0.25);
const CAMERA_TARGET_FREE = new THREE.Vector3(0, 0, 0);

const STORAGE_SAVED_KEY = 'idea-orbit-v6-saved';
const STORAGE_AI_KEY = 'idea-orbit-byok-key';
const STORAGE_AI_ENABLED_KEY = 'idea-orbit-ai-enabled';
const STORAGE_SHOW_LEGEND_KEY = 'idea-orbit-show-legend-v1';
const STORAGE_MAX_NODES_KEY = 'idea-orbit-max-nodes-v1';
const ACTIVE_TILT_PRESETS = [0, 24, -24, 44, -44, 14, -14, 34];

// =============================
// DOM 參考：Start Hub & Workspace
// =============================
const startScreen = document.getElementById('start-screen');
const workspaceShell = document.getElementById('workspace-shell');
const continueSessionCard = document.getElementById('continue-session-card');
const continueSessionMeta = document.getElementById('continue-session-meta');
const btnContinueSession = document.getElementById('btn-continue-session');
const btnClearSession = document.getElementById('btn-clear-session');
const startTemplatePresetsEl = document.getElementById('start-template-presets');
const presetPillButtons = Array.from(document.querySelectorAll('.preset-pill-btn'));
const btnStartDefault = document.getElementById('btn-start-default');
const btnStartDownloadTemplate = document.getElementById('btn-start-download-template');
const btnStartDownloadCsv = document.getElementById('btn-start-download-csv');
const btnStartGuide = document.getElementById('btn-start-guide');
const btnWorkspaceGuide = document.getElementById('btn-workspace-guide');
const startFileInput = document.getElementById('start-file-input');
const startSheetInput = document.getElementById('start-sheet-input');
const btnStartSheet = document.getElementById('btn-start-sheet');
const startFeedback = document.getElementById('start-feedback');
const btnGoogleHook = document.getElementById('btn-google-hook');

const btnGoHome = document.getElementById('btn-go-home');
const stageContainer = document.getElementById('scene-container');
const nipponAmbientWash = document.getElementById('nippon-ambient-wash');
const canvas = document.getElementById('orbit-canvas');
const labelsLayer = document.getElementById('labels-layer');
const stageStatus = document.getElementById('stage-status');
const stageTitleEl = document.getElementById('stage-title');
const stageHintEl = document.getElementById('stage-hint');
const ringLegendEl = document.getElementById('ring-legend');

const wordLangSwitcherEl = document.getElementById('word-lang-switcher');
const coreTitleInput = document.getElementById('core-title-input');
const btnClearCore = document.getElementById('btn-clear-core');

const btnToggleSettings = document.getElementById('btn-toggle-settings');
const settingsDrawer = document.getElementById('settings-drawer');
const dockWrapTopic = document.getElementById('dock-wrap-topic');
const btnDockTopic = document.getElementById('btn-dock-topic');
const dockPanelTopic = document.getElementById('dock-panel-topic');
const dockWrapOrbits = document.getElementById('dock-wrap-orbits');
const btnDockOrbits = document.getElementById('btn-dock-orbits');
const dockPanelOrbits = document.getElementById('dock-panel-orbits');
const dockWrapCombos = document.getElementById('dock-wrap-combos');
const btnDockCombos = document.getElementById('btn-dock-combos');
const floatingCombosCard = document.getElementById('floating-combos-card');
const btnCloseCombosPanel = document.getElementById('btn-close-combos-panel');
const dockWrapSettings = document.getElementById('dock-wrap-settings');
const btnDockSpin = document.getElementById('btn-dock-spin');
const toggleNipponCardBtn = document.getElementById('toggle-nippon-card');
const toggleCatPrefixBtn = document.getElementById('toggle-cat-prefix');
const toggleRingLegendBtn = document.getElementById('toggle-ring-legend');
const settingMaxNodesSelect = document.getElementById('setting-max-nodes');
const btnQuickPrefix = document.getElementById('btn-quick-prefix');

const tabLiveBtn = document.getElementById('tab-live');
const tabSavedBtn = document.getElementById('tab-saved');
const savedCountBadge = document.getElementById('saved-count-badge');
const limitSelect = document.getElementById('limit-select');
const ideaCardsList = document.getElementById('idea-cards-list');
const btnExportMd = document.getElementById('btn-export-md');

const orbitsEyebrowEl = document.getElementById('orbits-eyebrow');
const activeRingsBadge = document.getElementById('active-rings-badge');
const categoryGroupTabsEl = document.getElementById('category-group-tabs');
const orbitSearchInput = document.getElementById('orbit-search-input');
const categoryTogglesEl = document.getElementById('category-toggles');
const orbitSlidersEl = document.getElementById('orbit-sliders');
const btnShuffleOrder = document.getElementById('btn-shuffle-order');
const btnSpin = document.getElementById('btn-spin');
const btnSpinLabel = document.getElementById('btn-spin-label');

const freeModeBar = document.getElementById('free-mode-bar');
const freeAnchorStatusEl = document.getElementById('free-anchor-status');
const btnClearAnchor = document.getElementById('btn-clear-anchor');
const freeDriftControlsEl = document.getElementById('free-drift-controls');
const btnPauseDrift = document.getElementById('btn-pause-drift');
const freeSpeedSlider = document.getElementById('free-speed-slider');
const freeSpeedValue = document.getElementById('free-speed-value');
const btnResetView = document.getElementById('btn-reset-view');
const btnProjectorMode = document.getElementById('btn-projector-mode');
const projectorOverlay = document.getElementById('projector-overlay');
const projectorSvg = document.getElementById('projector-svg');
const projectorCallouts = document.getElementById('projector-callouts');
const btnExitProjector = document.getElementById('btn-exit-projector');
const btnProjectorSettings = document.getElementById('btn-projector-settings');
const projectorSettingsPopover = document.getElementById('projector-settings-popover');
const toggleProjCallout = document.getElementById('toggle-proj-callout');
const toggleProjCompact = document.getElementById('toggle-proj-compact');
const projModeSelect = document.getElementById('proj-mode-select');
const projPauseAnim = document.getElementById('proj-pause-anim');
const projSpeedSlider = document.getElementById('proj-speed-slider');
const projSpeedValue = document.getElementById('proj-speed-value');
const projBgSelect = document.getElementById('proj-bg-select');
const projBgmSelect = document.getElementById('proj-bgm-select');
const btnSaveProject = document.getElementById('btn-save-project');
const btnSaveProjectAs = document.getElementById('btn-save-project-as');
const savedProjectsSection = document.getElementById('saved-projects-section');
const savedProjectsList = document.getElementById('saved-projects-list');

const btnBgMenu = document.getElementById('btn-bg-menu');
const bgCurrentLabel = document.getElementById('bg-current-label');
const bgPopover = document.getElementById('bg-popover');
const bgOptionButtons = Array.from(document.querySelectorAll('.bg-option-btn'));
const settingBgSelect = document.getElementById('setting-bg-select');

const btnBgmMenu = document.getElementById('btn-bgm-menu');
const bgmCurrentLabel = document.getElementById('bgm-current-label');
const bgmPopover = document.getElementById('bgm-popover');
const bgmOptionButtons = Array.from(document.querySelectorAll('.bgm-option-btn'));
const bgmVolumeSlider = document.getElementById('bgm-volume-slider');
const settingBgmSelect = document.getElementById('setting-bgm-select');
const btnStartBgmMenu = document.getElementById('btn-start-bgm-menu');
const startBgmCurrentLabel = document.getElementById('start-bgm-current-label');
const startBgmPopover = document.getElementById('start-bgm-popover');
const startBgmVolumeSlider = document.getElementById('start-bgm-volume');

const purposeSelect = document.getElementById('purpose-select');
const btnCopyPrompt = document.getElementById('btn-copy-prompt');
const freeLinkButtons = Array.from(document.querySelectorAll('.free-link-btn'));

const btnOpenSheetModal = document.getElementById('btn-open-sheet-modal');
const sheetModal = document.getElementById('sheet-modal');
const btnCloseSheetModal = document.getElementById('btn-close-sheet-modal');
const sheetModalTabs = document.getElementById('sheet-modal-tabs');
const sheetSearchInput = document.getElementById('sheet-search-input');
const btnSheetAddCol = document.getElementById('btn-sheet-add-col');
const sheetGridTable = document.getElementById('sheet-grid-table');
const btnSheetAddRow = document.getElementById('btn-sheet-add-row');
const btnSheetApply = document.getElementById('btn-sheet-apply');
const btnSheetExportXlsx = document.getElementById('btn-sheet-export-xlsx');
const sheetModalFeedback = document.getElementById('sheet-modal-feedback');

const guideModal = document.getElementById('guide-modal');
const btnCloseGuideModal = document.getElementById('btn-close-guide-modal');
const btnGuideOk = document.getElementById('btn-guide-ok');
const guideModalBody = document.getElementById('guide-modal-body');
const guideTabButtons = Array.from(document.querySelectorAll('.guide-tab-btn'));

const importPickerModal = document.getElementById('import-picker-modal');
const btnClosePickerModal = document.getElementById('btn-close-picker-modal');
const btnPickerCancel = document.getElementById('btn-picker-cancel');
const btnPickerConfirm = document.getElementById('btn-picker-confirm');
const pickerSourceName = document.getElementById('picker-source-name');
const pickerSearchInput = document.getElementById('picker-search-input');
const btnPickerSelectAll = document.getElementById('btn-picker-select-all');
const btnPickerClearAll = document.getElementById('btn-picker-clear-all');
const pickerModeRow = document.getElementById('picker-mode-row');
const pickerModeReplaceBtn = document.getElementById('picker-mode-replace');
const pickerModeMergeBtn = document.getElementById('picker-mode-merge');
const pickerListEl = document.getElementById('picker-list');
const pickerFeedbackEl = document.getElementById('picker-feedback');

const orbitQuickAddEl = document.getElementById('orbit-quick-add');
const quickAddDot = document.getElementById('quick-add-dot');
const quickAddRingName = document.getElementById('quick-add-ring-name');
const btnQuickAddClose = document.getElementById('btn-quick-add-close');
const quickAddInput = document.getElementById('quick-add-input');
const btnQuickAddSubmit = document.getElementById('btn-quick-add-submit');
const btnQuickAddAi = document.getElementById('btn-quick-add-ai');
const quickAddFeedback = document.getElementById('quick-add-feedback');

const nodeContextMenuEl = document.getElementById('node-context-menu');
const btnNodeCtxEdit = document.getElementById('btn-node-ctx-edit');
const btnNodeCtxDelete = document.getElementById('btn-node-ctx-delete');

const nipponSwatchPill = document.getElementById('nippon-swatch-pill');
const nipponSwatchName = document.getElementById('nippon-swatch-name');
const nipponSwatchMeta = document.getElementById('nippon-swatch-meta');
const wordbankMeta = document.getElementById('wordbank-meta');

const btnOpenIoModal = document.getElementById('btn-open-io-modal');
const ioModal = document.getElementById('io-modal');
const btnCloseIoModal = document.getElementById('btn-close-io-modal');

const toggleAiEnabled = document.getElementById('toggle-ai-enabled');
const aiSettingsPanel = document.getElementById('ai-settings-panel');
const aiKeyInput = document.getElementById('ai-key-input');
const btnSaveAiKey = document.getElementById('btn-save-ai-key');
const aiRememberKey = document.getElementById('ai-remember-key');
const aiTargetCategory = document.getElementById('ai-target-category');
const aiCountSelect = document.getElementById('ai-count-select');
const aiNewCategoryInput = document.getElementById('ai-new-category-input');
const aiPromptInput = document.getElementById('ai-prompt-input');
const btnAiExpand = document.getElementById('btn-ai-expand');
const aiFeedback = document.getElementById('ai-feedback');

const workspaceFileInput = document.getElementById('workspace-file-input');
const csvUrlInput = document.getElementById('csv-url-input');
const btnLoadCsv = document.getElementById('btn-load-csv');
const btnDownloadTemplate = document.getElementById('btn-download-template');
const btnDownloadTemplateCsv = document.getElementById('btn-download-template-csv');
const btnExportXlsx = document.getElementById('btn-export-xlsx');
const btnExportCsv = document.getElementById('btn-export-csv');
const btnResetWords = document.getElementById('btn-reset-words');
const importModeReplaceBtn = document.getElementById('import-mode-replace');
const importModeMergeBtn = document.getElementById('import-mode-merge');
const csvFeedback = document.getElementById('csv-feedback');

const uiLangButtons = Array.from(document.querySelectorAll('.ui-lang-btn'));
const structModeButtons = Array.from(document.querySelectorAll('.struct-mode-btn'));

// =============================
// 應用程式狀態
// =============================
const state = {
  inWorkspace: false,
  sceneInitialized: false,
  animationStarted: false,
  wordBank: null,
  coreTitle: '',
  activeLangs: ['ZH', 'JP'],
  selectedGroup: 'ALL',
  activeTab: 'live',
  cardLimit: 3,
  structureMode: '3d', // '3d' | 'flat' | 'free'
  bgMode: 'off', // 'off' | 'nippon' | 'meteor' | 'starry' | 'sakura'
  bgmMode: 'off', // 'off' | 'space' | 'rain' | 'zen' | 'piano'
  projectorMode: false,
  preProjectorStructureMode: '3d',
  projShowCallout: true,
  projCompact: false,
  aiEnabled: false,
  creativePurpose: 'general',
  draggedRingId: null,
  nipponCardEnabled: true,
  showCategoryPrefix: true,
  showRingLegend: (() => {
    try {
      return localStorage.getItem(STORAGE_SHOW_LEGEND_KEY) !== '0';
    } catch {
      return true;
    }
  })(),
  maxNodesPerRing: (() => {
    try {
      const val = Number(localStorage.getItem(STORAGE_MAX_NODES_KEY));
      return [8, 12, 15].includes(val) ? val : 12;
    } catch {
      return 12;
    }
  })(),
  importMode: 'replace', // 'replace' | 'merge'
  rings: [],
  alignedSignature: '',
  savedCombos: [],
  coreLabelEl: null,
  coreLabelTextEl: null,
  axisLabelEl: null,
  cameraTransition: null,
  isSpinning: false,
  targetAmbientColor: new THREE.Color('#A59ACA'),
  currentAmbientColor: new THREE.Color('#A59ACA'),

  // 自由浮游模式狀態
  freeDriftTime: 0,
  freeDriftSpeed: 1, // 0.5 | 1 | 2
  freeDriftPaused: false,
  orbitAnimPlaying: false,
  projAnimate: true,
  freeLinkMode: 'cross', // 'cross' (跨類連線) | 'self' (同類接龍)
  hoveredFreeNode: null,
  lockedFreeNode: null,
  autoFreeNode: null,
  freeConstellationSig: '',
  lastFreeCardUpdateMs: 0,
  activeFreeMembers: new Set(),

  // 試算表彈窗暫存草稿
  sheetDraft: null,
  activeSheetTab: '0',
  selectedTemplatePreset: 'zh',
  orbitSearchQuery: '',
  sheetSearchQuery: '',
  activeGuideTab: 'quick',
  pickerContext: null,
  quickAddRingId: null,
  contextNodeRef: null,
};

// =============================
// 數學與工具函式
// =============================
function normalizeDegrees(rad) {
  const deg = THREE.MathUtils.radToDeg(rad);
  return ((Math.round(deg) % 360) + 360) % 360;
}

function shortestAngleDelta(fromRad, toRad) {
  const tau = Math.PI * 2;
  return ((((toRad - fromRad + Math.PI) % tau) + tau) % tau) - Math.PI;
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function easeOutQuart(t) {
  return 1 - Math.pow(1 - t, 4);
}

function escapeHtml(text) {
  return String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function wrapIndex(idx, len) {
  return ((idx % len) + len) % len;
}

function getEnabledRings() {
  return state.rings.filter((r) => r.enabled);
}

function findRingById(ringId) {
  return state.rings.find((r) => r.config.id === ringId) || null;
}

function buildSessionSnapshot() {
  return {
    wordBank: state.wordBank,
    coreTitle: state.coreTitle,
    activeLangs: state.activeLangs,
    structureMode: state.structureMode,
    bgMode: state.bgMode,
    nipponCardEnabled: state.nipponCardEnabled,
    showCategoryPrefix: state.showCategoryPrefix,
    ringOrderIds: state.rings.map((r) => r.config.id),
    enabledIds: state.rings.filter((r) => r.enabled).map((r) => r.config.id),
    lockedIds: state.rings.filter((r) => r.locked).map((r) => r.config.id),
    ringAngles: Object.fromEntries(
      state.rings.map((r) => [r.config.id, r.spinGroup.rotation.y])
    ),
    savedCount: state.savedCombos.length,
    updatedAt: new Date().toISOString(),
  };
}

function persistSessionSnapshot() {
  if (!state.inWorkspace || !state.wordBank) return;
  saveWorkspaceSession(buildSessionSnapshot());
}

const BUILTIN_RING_I18N = {
  motif: { zh: '物象靈感', ja: 'モチーフ', en: 'Motif' },
  scene: { zh: '使用情境', ja: 'シーン', en: 'Scene' },
  action: { zh: '互動動作', ja: 'アクション', en: 'Action' },
  craft: { zh: '質感工藝', ja: 'クラフト', en: 'Craft' },
  mood: { zh: '情緒風格', ja: 'ムード', en: 'Mood' },
  '物象靈感': { zh: '物象靈感', ja: 'モチーフ', en: 'Motif' },
  '使用情境': { zh: '使用情境', ja: 'シーン', en: 'Scene' },
  '互動動作': { zh: '互動動作', ja: 'アクション', en: 'Action' },
  '質感工藝': { zh: '質感工藝', ja: 'クラフト', en: 'Craft' },
  '情緒風格': { zh: '情緒風格', ja: 'ムード', en: 'Mood' },
};

function getActiveBankLangSlot(uiLang = getUiLang()) {
  const uiMappedCode = uiLang === 'ja' ? 'JP' : uiLang === 'en' ? 'EN' : 'ZH';
  const active = Array.isArray(state.activeLangs) && state.activeLangs.length > 0 ? state.activeLangs : [uiMappedCode];
  const chosenCode = active.includes(uiMappedCode) ? uiMappedCode : active[0];
  const upper = String(chosenCode || 'ZH').toUpperCase();
  const bankLangs = state.wordBank?.languages || [];
  const idx = bankLangs.findIndex((l) => String(l.code || '').toUpperCase() === upper);
  return { code: upper, idx };
}

function getLocalizedRingLabel(ringConfigOrName, uiLang = getUiLang()) {
  const raw =
    typeof ringConfigOrName === 'string'
      ? ringConfigOrName
      : ringConfigOrName?.shortName || ringConfigOrName?.name || '';
  const { code, idx } = getActiveBankLangSlot(uiLang);

  if (raw.includes('/') || raw.includes('|') || raw.includes('｜')) {
    const parts = raw.split(/\s*[\/|｜]\s*/).map((p) => p.trim()).filter(Boolean);
    if (idx >= 0 && parts[idx]) return parts[idx];
    const pseudoUi = code === 'JP' ? 'ja' : code === 'EN' ? 'en' : 'zh';
    return localizeLabel(raw, pseudoUi);
  }
  const pseudoUi = code === 'JP' ? 'ja' : code === 'EN' ? 'en' : 'zh';
  const idKey = typeof ringConfigOrName === 'object' ? ringConfigOrName?.id : null;
  const entry = (idKey && BUILTIN_RING_I18N[idKey]) || BUILTIN_RING_I18N[raw.trim()];
  if (entry) return entry[pseudoUi] || entry.zh;
  return localizeLabel(raw, uiLang);
}

// =============================
// Three.js 場景初始化
// =============================
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x060b1d, 0.01);

const camera = new THREE.PerspectiveCamera(44, 1, 0.1, 240);
camera.position.copy(CAMERA_DIR_3D).multiplyScalar(34);

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.enablePan = false;
controls.minDistance = 8;
controls.maxDistance = 64;
controls.maxPolarAngle = Math.PI * 0.92;
controls.target.copy(CAMERA_TARGET_3D);

const ambientLight = new THREE.AmbientLight(0xdce8ff, 0.85);
scene.add(ambientLight);

const keyLight = new THREE.DirectionalLight(0xffffff, 1.55);
keyLight.position.set(12, 18, 16);
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0xa59aca, 0.9);
rimLight.position.set(-14, -6, -12);
scene.add(rimLight);

const corePointLight = new THREE.PointLight(0xe2e8f0, 2.0, 28, 1.5);
corePointLight.position.set(0, 0.2, 0);
scene.add(corePointLight);

const polarGrid = new THREE.PolarGridHelper(11.6, 12, 5, 96, 0x243b61, 0x162244);
polarGrid.position.y = -0.35;
polarGrid.material.transparent = true;
polarGrid.material.opacity = 0.26;
polarGrid.visible = false;
scene.add(polarGrid);

// Himmeli 銀色立體星芒核心
const himmeliGroup = new THREE.Group();
scene.add(himmeliGroup);
const himmeliOuterStar = new THREE.Group();
himmeliGroup.add(himmeliOuterStar);

function addStrut(parent, pA, pB, radius, material) {
  const dir = new THREE.Vector3().subVectors(pB, pA);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(radius, radius, len, 6, 1, false);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.copy(pA).add(pB).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  parent.add(mesh);
}

function buildStellaOctangula(parent, halfSize, strutRadius, material, pearlMat) {
  const s = halfSize;
  const tetA = [
    new THREE.Vector3(s, s, s),
    new THREE.Vector3(s, -s, -s),
    new THREE.Vector3(-s, s, -s),
    new THREE.Vector3(-s, -s, s),
  ];
  const tetB = [
    new THREE.Vector3(-s, -s, -s),
    new THREE.Vector3(-s, s, s),
    new THREE.Vector3(s, -s, s),
    new THREE.Vector3(s, s, -s),
  ];
  const pairs = [
    [0, 1], [0, 2], [0, 3],
    [1, 2], [1, 3], [2, 3],
  ];
  for (const [i, j] of pairs) {
    addStrut(parent, tetA[i], tetA[j], strutRadius, material);
    addStrut(parent, tetB[i], tetB[j], strutRadius, material);
  }
  const pearlGeo = new THREE.SphereGeometry(strutRadius * 2.1, 8, 8);
  [...tetA, ...tetB].forEach((pt) => {
    const bead = new THREE.Mesh(pearlGeo, pearlMat);
    bead.position.copy(pt);
    parent.add(bead);
  });
}

function buildHimmeliCore() {
  const coreGeo = new THREE.OctahedronGeometry(0.98, 0);
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xdbeafe,
    emissive: 0x3b82f6,
    emissiveIntensity: 0.34,
    flatShading: true,
    transparent: true,
    opacity: 0.52,
    metalness: 0.45,
    roughness: 0.2,
  });
  himmeliGroup.add(new THREE.Mesh(coreGeo, coreMat));

  const silverStrutMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    emissive: 0x64748b,
    emissiveIntensity: 0.38,
    metalness: 0.82,
    roughness: 0.18,
  });
  const pearlMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  buildStellaOctangula(himmeliGroup, 1.5, 0.03, silverStrutMat, pearlMat);

  const outerStrutMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    emissive: 0x475569,
    emissiveIntensity: 0.28,
    metalness: 0.72,
    roughness: 0.25,
    transparent: true,
    opacity: 0.7,
  });
  buildStellaOctangula(himmeliOuterStar, 1.98, 0.02, outerStrutMat, pearlMat);
  himmeliOuterStar.rotation.set(Math.PI / 4, Math.PI / 4, 0);
}

// 背景動畫 1：和風
const nipponSwatchesGroup = new THREE.Group();
nipponSwatchesGroup.visible = false;
scene.add(nipponSwatchesGroup);
const floatingSwatches = [];

function buildNipponSwatches(palette) {
  while (nipponSwatchesGroup.children.length > 0) {
    const child = nipponSwatchesGroup.children[0];
    child.geometry?.dispose();
    child.material?.dispose();
    nipponSwatchesGroup.remove(child);
  }
  floatingSwatches.length = 0;

  const swatchCount = 54;
  const sharedGeo = new THREE.PlaneGeometry(0.98, 0.5);
  for (let i = 0; i < swatchCount; i += 1) {
    const colorSpec = palette[i % palette.length];
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(colorSpec.hex),
      transparent: true,
      opacity: 0.28 + Math.random() * 0.28,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(sharedGeo, mat);
    const scale = 0.65 + Math.random() * 0.95;
    mesh.scale.set(scale, scale, 1);
    nipponSwatchesGroup.add(mesh);
    floatingSwatches.push({
      mesh,
      orbitRadius: 13.5 + Math.random() * 16.0,
      baseAngle: Math.random() * Math.PI * 2,
      baseY: (Math.random() - 0.5) * 15.0,
      angularSpeed: (0.04 + Math.random() * 0.08) * (i % 2 === 0 ? 1 : -1),
      bobAmp: 0.5 + Math.random() * 1.1,
      bobSpeed: 0.38 + Math.random() * 0.65,
      phase: Math.random() * Math.PI * 2,
      rotSpeedX: (Math.random() - 0.5) * 0.5,
      rotSpeedY: (Math.random() - 0.5) * 0.6,
      rotSpeedZ: (Math.random() - 0.5) * 0.35,
    });
  }
}

function updateNipponSwatches(elapsed, delta) {
  const show = state.bgMode === 'nippon';
  nipponSwatchesGroup.visible = show;
  if (!show) return;
  for (const s of floatingSwatches) {
    const angle = s.baseAngle + elapsed * s.angularSpeed;
    const r = s.orbitRadius + Math.sin(elapsed * 0.35 + s.phase) * 0.85;
    s.mesh.position.set(
      Math.cos(angle) * r,
      s.baseY + Math.sin(elapsed * s.bobSpeed + s.phase) * s.bobAmp,
      Math.sin(angle) * r
    );
    s.mesh.rotation.x += delta * s.rotSpeedX;
    s.mesh.rotation.y += delta * s.rotSpeedY;
    s.mesh.rotation.z += delta * s.rotSpeedZ;
  }
}

// 背景動畫 2：流星雨（原宇宙飛掠）
const cosmosGroup = new THREE.Group();
cosmosGroup.visible = false;
scene.add(cosmosGroup);
let cosmosPoints = null;
const cosmosStarVelocities = [];
const cosmosStreaks = [];

function buildCosmosBackground() {
  const count = 720;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const starColors = [
    new THREE.Color(0xffffff),
    new THREE.Color(0xbae6fd),
    new THREE.Color(0xc4b5fd),
    new THREE.Color(0xfef08a),
    new THREE.Color(0x93c5fd),
  ];
  for (let i = 0; i < count; i += 1) {
    positions[i * 3] = (Math.random() - 0.5) * 84;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 58;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 90;
    const c = starColors[i % starColors.length];
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
    cosmosStarVelocities.push({
      vx: (Math.random() - 0.5) * 0.8,
      vy: (Math.random() - 0.5) * 0.5,
      vz: 2.8 + Math.random() * 5.2,
    });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  cosmosPoints = new THREE.Points(
    geo,
    new THREE.PointsMaterial({ size: 0.24, vertexColors: true, transparent: true, opacity: 0.88, depthWrite: false })
  );
  cosmosGroup.add(cosmosPoints);

  const streakColors = [0xe0f2fe, 0xdcd6f7, 0xfef08a, 0x7dd3fc];
  for (let i = 0; i < 26; i += 1) {
    const sGeo = new THREE.CylinderGeometry(0.012, 0.036, 1.8 + Math.random() * 3.4, 5);
    sGeo.rotateX(Math.PI / 2);
    const mesh = new THREE.Mesh(
      sGeo,
      new THREE.MeshBasicMaterial({
        color: streakColors[i % streakColors.length],
        transparent: true,
        opacity: 0.45 + Math.random() * 0.35,
        depthWrite: false,
      })
    );
    const angle = Math.random() * Math.PI * 2;
    const rad = 14 + Math.random() * 24;
    mesh.position.set(Math.cos(angle) * rad, (Math.random() - 0.5) * 28, -55 + Math.random() * 100);
    cosmosGroup.add(mesh);
    cosmosStreaks.push({
      mesh,
      speed: 10 + Math.random() * 14,
      driftX: (Math.random() - 0.5) * 1.6,
      driftY: (Math.random() - 0.5) * 1.1,
    });
  }
}

function updateCosmosBackground(delta) {
  const show = state.bgMode === 'meteor';
  cosmosGroup.visible = show;
  if (!show || !cosmosPoints) return;
  const posAttr = cosmosPoints.geometry.attributes.position;
  for (let i = 0; i < cosmosStarVelocities.length; i += 1) {
    const v = cosmosStarVelocities[i];
    let x = posAttr.getX(i) + v.vx * delta;
    let y = posAttr.getY(i) + v.vy * delta;
    let z = posAttr.getZ(i) + v.vz * delta;
    if (z > 42) {
      z = -48;
      x = (Math.random() - 0.5) * 84;
      y = (Math.random() - 0.5) * 58;
    }
    posAttr.setXYZ(i, x, y, z);
  }
  posAttr.needsUpdate = true;

  for (const st of cosmosStreaks) {
    st.mesh.position.z += st.speed * delta;
    st.mesh.position.x += st.driftX * delta;
    st.mesh.position.y += st.driftY * delta;
    if (st.mesh.position.z > 44) {
      const angle = Math.random() * Math.PI * 2;
      const rad = 14 + Math.random() * 24;
      st.mesh.position.set(Math.cos(angle) * rad, (Math.random() - 0.5) * 28, -56);
    }
  }
}

// 背景動畫 3：靜夜星空（平靜微閃爍星海）
const starryGroup = new THREE.Group();
starryGroup.visible = false;
scene.add(starryGroup);

function buildStarrySky() {
  const starPal = [
    new THREE.Color(0xffffff),
    new THREE.Color(0xe0f2fe),
    new THREE.Color(0xfef9c3),
    new THREE.Color(0xddd6fe),
  ];

  // Layer 1: 1300 顆靜態高清深空星點
  const staticCount = 1300;
  const pos1 = new Float32Array(staticCount * 3);
  const col1 = new Float32Array(staticCount * 3);
  for (let i = 0; i < staticCount; i += 1) {
    const r = 24 + Math.random() * 68;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    pos1[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    pos1[i * 3 + 1] = r * Math.cos(phi);
    pos1[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    const c = starPal[i % starPal.length];
    col1[i * 3] = c.r;
    col1[i * 3 + 1] = c.g;
    col1[i * 3 + 2] = c.b;
  }
  const geo1 = new THREE.BufferGeometry();
  geo1.setAttribute('position', new THREE.BufferAttribute(pos1, 3));
  geo1.setAttribute('color', new THREE.BufferAttribute(col1, 3));
  starryGroup.add(
    new THREE.Points(
      geo1,
      new THREE.PointsMaterial({ size: 0.16, vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false })
    )
  );

  // Layer 2: 500 顆柔和閃爍微星
  const twinkleCount = 500;
  const pos2 = new Float32Array(twinkleCount * 3);
  const col2 = new Float32Array(twinkleCount * 3);
  for (let i = 0; i < twinkleCount; i += 1) {
    const r = 22 + Math.random() * 54;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    pos2[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    pos2[i * 3 + 1] = r * Math.cos(phi);
    pos2[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    const c = starPal[(i + 1) % starPal.length];
    col2[i * 3] = c.r;
    col2[i * 3 + 1] = c.g;
    col2[i * 3 + 2] = c.b;
  }
  const geo2 = new THREE.BufferGeometry();
  geo2.setAttribute('position', new THREE.BufferAttribute(pos2, 3));
  geo2.setAttribute('color', new THREE.BufferAttribute(col2, 3));
  starryGroup.add(
    new THREE.Points(
      geo2,
      new THREE.PointsMaterial({ size: 0.28, vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false })
    )
  );
}

function updateStarrySky(delta, elapsed) {
  const show = state.bgMode === 'starry';
  starryGroup.visible = show;
  if (!show) return;
  starryGroup.rotation.y += delta * 0.005;
  const twinkleMat = starryGroup.children[1]?.material;
  if (twinkleMat) twinkleMat.opacity = 0.48 + Math.sin(elapsed * 0.8) * 0.22;
}

// 背景動畫 4：和風櫻雪（缺口櫻花瓣立體造型＋柔圓金箔微光）
const sakuraGroup = new THREE.Group();
sakuraGroup.visible = false;
scene.add(sakuraGroup);
const sakuraPetals = [];

function createSakuraPetalGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.22);
  shape.bezierCurveTo(0.16, -0.14, 0.22, 0.08, 0.11, 0.24);
  shape.lineTo(0.03, 0.17);
  shape.lineTo(0, 0.22);
  shape.lineTo(-0.03, 0.17);
  shape.lineTo(-0.11, 0.24);
  shape.bezierCurveTo(-0.22, 0.08, -0.16, -0.14, 0, -0.22);
  return new THREE.ShapeGeometry(shape, 10);
}

function buildSakuraBackground() {
  const petalGeo = createSakuraPetalGeometry();
  const bokehGeo = new THREE.CircleGeometry(0.14, 16);
  const colors = [0xfbcfe8, 0xf9a8d4, 0xfef3c7, 0xfde68a];
  for (let i = 0; i < 84; i += 1) {
    const isGold = i % 5 === 0;
    const mat = new THREE.MeshBasicMaterial({
      color: isGold ? colors[2 + (i % 2)] : colors[i % 2],
      transparent: true,
      opacity: isGold ? 0.58 : 0.48,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(isGold ? bokehGeo : petalGeo, mat);
    const scale = isGold ? 0.6 + Math.random() * 0.45 : 0.78 + Math.random() * 0.42;
    mesh.scale.setScalar(scale);
    mesh.position.set(
      (Math.random() - 0.5) * 44,
      (Math.random() - 0.5) * 28,
      (Math.random() - 0.5) * 38
    );
    sakuraGroup.add(mesh);
    sakuraPetals.push({
      mesh,
      isGold,
      fallSpeed: 0.62 + Math.random() * 0.85,
      swayAmp: 0.55 + Math.random() * 0.85,
      swayFreq: 0.65 + Math.random() * 0.75,
      phase: Math.random() * Math.PI * 2,
      spinX: (Math.random() - 0.5) * 1.15,
      spinY: (Math.random() - 0.5) * 1.25,
    });
  }
}

function updateSakuraBackground(delta, elapsed) {
  const show = state.bgMode === 'sakura';
  sakuraGroup.visible = show;
  if (!show) return;
  for (const p of sakuraPetals) {
    p.mesh.position.y -= p.fallSpeed * delta;
    p.mesh.position.x += Math.sin(elapsed * p.swayFreq + p.phase) * p.swayAmp * delta;
    if (p.isGold) {
      p.mesh.quaternion.copy(camera.quaternion);
    } else {
      p.mesh.rotation.x += p.spinX * delta;
      p.mesh.rotation.y += p.spinY * delta;
    }
    if (p.mesh.position.y < -16) {
      p.mesh.position.y = 16;
      p.mesh.position.x = (Math.random() - 0.5) * 44;
    }
  }
}

// 正前方 +Z 對齊軸與主光束
const alignmentGuideGroup = new THREE.Group();
scene.add(alignmentGuideGroup);
const axisMarkerPos = new THREE.Vector3(0, -0.05, 12.2);
let guideLineMesh = null;
let guideConeMesh = null;

function buildAlignmentGuide() {
  const lineGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0, 2.2),
    new THREE.Vector3(0, 0, 11.6),
  ]);
  guideLineMesh = new THREE.Line(
    lineGeo,
    new THREE.LineBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.52 })
  );
  alignmentGuideGroup.add(guideLineMesh);

  const coneGeo = new THREE.ConeGeometry(0.22, 0.54, 4);
  guideConeMesh = new THREE.Mesh(
    coneGeo,
    new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.85 })
  );
  guideConeMesh.rotation.x = Math.PI / 2;
  guideConeMesh.position.set(0, 0, 11.75);
  alignmentGuideGroup.add(guideConeMesh);
}

function updateAlignmentGuideLength(maxRadius) {
  const endZ = maxRadius + 1.05;
  if (guideLineMesh) {
    const attr = guideLineMesh.geometry.attributes.position;
    attr.setXYZ(1, 0, 0, endZ);
    attr.needsUpdate = true;
  }
  if (guideConeMesh) {
    guideConeMesh.position.set(0, 0, endZ + 0.16);
  }
  axisMarkerPos.set(0, -0.1, endZ + 0.72);
}

const primaryBeamGeo = new THREE.BufferGeometry();
primaryBeamGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(48 * 3), 3));
const primaryBeamLine = new THREE.Line(
  primaryBeamGeo,
  new THREE.LineBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.85 })
);
scene.add(primaryBeamLine);

const beamOrb = new THREE.Mesh(
  new THREE.SphereGeometry(0.12, 12, 12),
  new THREE.MeshBasicMaterial({ color: 0xffffff })
);
scene.add(beamOrb);

function updatePrimaryBeam(elapsed) {
  const isOrbitMode = state.structureMode !== 'free';
  const enabled = getEnabledRings();
  if (!isOrbitMode || enabled.length < 2) {
    primaryBeamLine.visible = false;
    beamOrb.visible = false;
    return;
  }
  primaryBeamLine.visible = true;
  beamOrb.visible = true;

  const ctrlPts = [new THREE.Vector3(0, 0, 0)];
  const tmp = new THREE.Vector3();
  enabled.forEach((ring) => {
    const node = ring.nodes[ring.alignedIndex];
    if (node) {
      node.mesh.getWorldPosition(tmp);
      ctrlPts.push(tmp.clone());
    }
  });

  const curve = new THREE.CatmullRomCurve3(ctrlPts);
  const pts = curve.getPoints(47);
  const posAttr = primaryBeamLine.geometry.attributes.position;
  for (let i = 0; i < pts.length; i += 1) {
    posAttr.setXYZ(i, pts[i].x, pts[i].y, pts[i].z);
  }
  posAttr.needsUpdate = true;
  beamOrb.position.copy(curve.getPointAt((elapsed * 0.42) % 1));
}

// 自由浮游連線池
const freeConstellationGroup = new THREE.Group();
freeConstellationGroup.visible = false;
scene.add(freeConstellationGroup);
const MAX_FREE_LINKS = 12;
const freeLinkPool = [];

function initFreeLinkPool() {
  const orbGeo = new THREE.SphereGeometry(0.11, 10, 10);
  for (let i = 0; i < MAX_FREE_LINKS; i += 1) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(20 * 3), 3));
    const line = new THREE.Line(
      geo,
      new THREE.LineBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0.88, depthWrite: false })
    );
    line.visible = false;
    freeConstellationGroup.add(line);

    const orb = new THREE.Mesh(
      orbGeo,
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92 })
    );
    orb.visible = false;
    freeConstellationGroup.add(orb);
    freeLinkPool.push({ line, orb });
  }
}

const ringsRoot = new THREE.Group();
scene.add(ringsRoot);

// =============================
// 2D 浮動標籤與動態詞庫語言按鈕
// =============================
function createStaticLabels() {
  const coreEl = document.createElement('div');
  coreEl.className = 'core-label is-placeholder';
  const coreTag = document.createElement('span');
  coreTag.className = 'core-label-tag';
  coreTag.textContent = 'TOPIC';
  const coreText = document.createElement('span');
  coreText.className = 'core-label-text';
  coreText.textContent = t('corePlaceholderShort');
  coreEl.append(coreTag, coreText);

  coreEl.addEventListener('click', (e) => {
    e.stopPropagation();
    if (coreEl.querySelector('.core-inline-input')) return;
    const inlineInput = document.createElement('input');
    inlineInput.type = 'text';
    inlineInput.maxLength = 40;
    inlineInput.className = 'core-inline-input';
    inlineInput.value = state.coreTitle;
    inlineInput.placeholder = t('corePlaceholderShort');
    coreText.style.display = 'none';
    coreEl.appendChild(inlineInput);
    inlineInput.focus();
    inlineInput.select();

    let finished = false;
    const finishEdit = () => {
      if (finished) return;
      finished = true;
      const nextVal = inlineInput.value;
      if (inlineInput.parentNode) inlineInput.parentNode.removeChild(inlineInput);
      coreText.style.display = '';
      setCoreTitle(nextVal);
      renderCards();
      persistSessionSnapshot();
    };
    inlineInput.addEventListener('input', () => setCoreTitle(inlineInput.value));
    inlineInput.addEventListener('keydown', (ke) => {
      if (ke.key === 'Enter') {
        ke.preventDefault();
        finishEdit();
      } else if (ke.key === 'Escape') {
        inlineInput.value = state.coreTitle;
        finishEdit();
      }
    });
    inlineInput.addEventListener('blur', finishEdit);
  });

  labelsLayer.appendChild(coreEl);
  state.coreLabelEl = coreEl;
  state.coreLabelTextEl = coreText;

  const axisEl = document.createElement('div');
  axisEl.className = 'axis-label';
  axisEl.textContent = 'ALIGN +Z';
  labelsLayer.appendChild(axisEl);
  state.axisLabelEl = axisEl;
}

function renderNodeLabelContent(labelEl, item, isPinnedAnchor = false) {
  labelEl.innerHTML = '';
  const dotEl = document.createElement('span');
  dotEl.className = 'node-dot';
  labelEl.appendChild(dotEl);

  if (isPinnedAnchor) {
    const beaconEl = document.createElement('span');
    beaconEl.className = 'anchor-beacon';
    beaconEl.textContent = '◎';
    labelEl.appendChild(beaconEl);
  }

  if (item?.imageUrl) {
    const imgEl = document.createElement('img');
    imgEl.className = 'node-thumb';
    imgEl.src = item.imageUrl;
    imgEl.alt = '';
    imgEl.loading = 'lazy';
    labelEl.appendChild(imgEl);
  }

  const textEl = document.createElement('span');
  textEl.textContent = formatItemByLangs(item, state.activeLangs, ' · ');
  labelEl.appendChild(textEl);
}

function refreshAllNodeLabelTexts() {
  state.rings.forEach((ring) => {
    ring.nodes.forEach((node, nIdx) => {
      const isPinned =
        state.structureMode === 'free' &&
        state.lockedFreeNode &&
        state.lockedFreeNode.ringId === ring.config.id &&
        state.lockedFreeNode.nodeIndex === nIdx;
      renderNodeLabelContent(node.labelEl, node.item, isPinned);
    });
  });
}

function renderWordLangButtons() {
  const langs = state.wordBank?.languages || [];
  wordLangSwitcherEl.innerHTML = '';
  wordLangSwitcherEl.classList.toggle('is-hidden', langs.length <= 1);

  const validCodes = langs.map((l) => l.code);
  state.activeLangs = state.activeLangs.filter((c) => validCodes.includes(c));
  if (state.activeLangs.length === 0) {
    const defaults = langs.filter((l) => l.defaultOn).map((l) => l.code);
    state.activeLangs = defaults.length > 0 ? defaults : validCodes.slice(0, 1);
  }

  langs.forEach((lang) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    const isOn = state.activeLangs.includes(lang.code);
    btn.className = `lang-btn ${isOn ? 'is-active' : ''}`;
    btn.dataset.lang = lang.code;
    btn.setAttribute('aria-pressed', String(isOn));
    btn.title = lang.label;
    btn.textContent = lang.code;

    btn.addEventListener('click', () => {
      const currentlyOn = state.activeLangs.includes(lang.code);
      if (currentlyOn && state.activeLangs.length <= 1) return;

      if (currentlyOn) {
        state.activeLangs = state.activeLangs.filter((c) => c !== lang.code);
      } else {
        state.activeLangs = validCodes.filter(
          (c) => state.activeLangs.includes(c) || c === lang.code
        );
      }
      renderWordLangButtons();
      refreshAllNodeLabelTexts();
      rebuildGroupFilterTabs();
      rebuildSliderOrderDOM();
      rebuildActiveRingLayout();
      populateAiCategorySelect();
      updateFreeAnchorBarUI();
      renderCards();
      persistSessionSnapshot();
    });

    wordLangSwitcherEl.appendChild(btn);
  });
}

function populateAiCategorySelect() {
  if (!aiTargetCategory) return;
  const uiLang = getUiLang();
  const prev = aiTargetCategory.value;
  aiTargetCategory.innerHTML = '';
  state.rings.forEach((ring) => {
    const opt = document.createElement('option');
    opt.value = ring.config.id;
    const grp = localizeLabel(ring.config.group, uiLang);
    const cat = getLocalizedRingLabel(ring.config, uiLang);
    opt.textContent = `${grp} · ${cat}`;
    aiTargetCategory.appendChild(opt);
  });
  const newOpt = document.createElement('option');
  newOpt.value = '__NEW__';
  newOpt.textContent = t('aiNewCatOption');
  aiTargetCategory.appendChild(newOpt);

  if (prev && Array.from(aiTargetCategory.options).some((o) => o.value === prev)) {
    aiTargetCategory.value = prev;
  }
  aiNewCategoryInput.classList.toggle('is-hidden', aiTargetCategory.value !== '__NEW__');
}

// =============================
// 軌道次序調換、群組分頁篩選與動態軌道建立
// =============================
function moveRingOrder(ring, direction) {
  if (ring.locked) return;
  const enabledList = getEnabledRings();
  const posInEnabled = enabledList.indexOf(ring);
  const targetEnabledIdx = posInEnabled + direction;
  if (targetEnabledIdx < 0 || targetEnabledIdx >= enabledList.length) return;

  const swapTarget = enabledList[targetEnabledIdx];
  if (swapTarget.locked) return;

  const idxA = state.rings.indexOf(ring);
  const idxB = state.rings.indexOf(swapTarget);
  [state.rings[idxA], state.rings[idxB]] = [state.rings[idxB], state.rings[idxA]];

  rebuildSliderOrderDOM();
  rebuildActiveRingLayout();
  persistSessionSnapshot();
}

function shuffleUnlockedRingOrder() {
  if (btnShuffleOrder) {
    btnShuffleOrder.classList.remove('is-shuffling');
    void btnShuffleOrder.offsetWidth;
    btnShuffleOrder.classList.add('is-shuffling');
    setTimeout(() => btnShuffleOrder.classList.remove('is-shuffling'), 520);
  }
  const movableSlots = [];
  state.rings.forEach((ring, idx) => {
    if (ring.enabled && !ring.locked) movableSlots.push(idx);
  });
  if (movableSlots.length < 2) return;

  const itemsToShuffle = movableSlots.map((idx) => state.rings[idx]);
  const originalOrder = [...itemsToShuffle];
  for (let i = itemsToShuffle.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [itemsToShuffle[i], itemsToShuffle[j]] = [itemsToShuffle[j], itemsToShuffle[i]];
  }
  if (itemsToShuffle.every((r, k) => r === originalOrder[k])) {
    [itemsToShuffle[0], itemsToShuffle[1]] = [itemsToShuffle[1], itemsToShuffle[0]];
  }
  movableSlots.forEach((slotIdx, k) => {
    state.rings[slotIdx] = itemsToShuffle[k];
  });

  rebuildSliderOrderDOM();
  rebuildActiveRingLayout();
  persistSessionSnapshot();
}

function rebuildGroupFilterTabs() {
  const groups = Array.from(new Set(state.rings.map((r) => r.config.group || '核心維度')));
  if (groups.length <= 1) {
    state.selectedGroup = 'ALL';
    categoryGroupTabsEl.classList.add('is-hidden');
    categoryGroupTabsEl.innerHTML = '';
    return;
  }

  if (state.selectedGroup !== 'ALL' && !groups.includes(state.selectedGroup)) {
    state.selectedGroup = 'ALL';
  }

  categoryGroupTabsEl.classList.remove('is-hidden');
  categoryGroupTabsEl.innerHTML = '';

  const uiLang = getUiLang();
  const singleBankLang = state.activeLangs.length === 1 ? state.activeLangs[0].toUpperCase() : null;
  const allTabLabel =
    singleBankLang === 'EN'
      ? 'All'
      : singleBankLang === 'JP'
        ? 'すべて'
        : singleBankLang === 'ZH'
          ? '全部分頁'
          : t('allGroups');
  const tabs = [
    { key: 'ALL', label: allTabLabel },
    ...groups.map((g) => ({ key: g, label: getLocalizedRingLabel(g, uiLang) })),
  ];
  tabs.forEach((tab) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `group-tab-btn ${state.selectedGroup === tab.key ? 'is-active' : ''}`;
    btn.textContent = tab.label;
    btn.addEventListener('click', () => {
      state.selectedGroup = tab.key;
      rebuildGroupFilterTabs();
      applyCategoryGroupFilter();
    });
    categoryGroupTabsEl.appendChild(btn);
  });
}

function applyCategoryGroupFilter() {
  const q = state.orbitSearchQuery.trim().toLowerCase();
  const uiLang = getUiLang();
  state.rings.forEach((ring) => {
    if (!ring.toggleBtnEl) return;
    const groupMatch = state.selectedGroup === 'ALL' || ring.config.group === state.selectedGroup;
    let searchMatch = true;
    if (q) {
      const catText = `${ring.config.name || ''} ${getLocalizedRingLabel(ring.config, uiLang)}`.toLowerCase();
      const itemHit = (ring.config.items || []).some((it) =>
        Object.values(it?.texts || {}).some((v) => String(v || '').toLowerCase().includes(q))
      );
      searchMatch = catText.includes(q) || itemHit;
    }
    ring.toggleBtnEl.style.display = groupMatch && searchMatch ? 'inline-flex' : 'none';
  });
}

function rebuildSliderOrderDOM() {
  const uiLang = getUiLang();
  state.rings.forEach((ring) => {
    if (ring.sliderCardEl) {
      orbitSlidersEl.appendChild(ring.sliderCardEl);
      ring.sliderCardEl.draggable = false;
      if (ring.dragHandleEl) {
        ring.dragHandleEl.classList.toggle('is-disabled', ring.locked);
        ring.dragHandleEl.title = t('dragOrderTitle');
      }
      if (ring.sliderNameEl) {
        ring.sliderNameEl.textContent = getLocalizedRingLabel(ring.config, uiLang);
      }
    }
    if (ring.toggleBtnEl) {
      categoryTogglesEl.appendChild(ring.toggleBtnEl);
      const labelSpan = ring.toggleBtnEl.querySelector('.cat-label-text');
      if (labelSpan) {
        labelSpan.textContent = getLocalizedRingLabel(ring.config, uiLang);
      }
    }
  });
  applyCategoryGroupFilter();
}

function clearRings() {
  for (const ring of state.rings) {
    for (const node of ring.nodes) {
      node.labelEl?.remove();
    }
    ring.tiltGroup.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
    ringsRoot.remove(ring.tiltGroup);
  }
  state.rings = [];
  state.alignedSignature = '';
  state.hoveredFreeNode = null;
  state.lockedFreeNode = null;
  state.autoFreeNode = null;
  categoryTogglesEl.innerHTML = '';
  orbitSlidersEl.innerHTML = '';
}

function rebuildActiveRingLayout() {
  const enabled = getEnabledRings();
  const isFree = state.structureMode === 'free';
  let maxRadius = 6.5;
  let activeIdx = 0;

  state.rings.forEach((ring) => {
    ring.tiltGroup.visible = ring.enabled;
    ring.trackMesh.visible = ring.enabled && !isFree;
    if (ring.hitboxMesh) {
      ring.hitboxMesh.visible = ring.enabled && !isFree;
    }
    ring.nodes.forEach((n) => {
      n.labelEl.style.display = ring.enabled ? 'inline-flex' : 'none';
    });
    if (ring.sliderCardEl) {
      ring.sliderCardEl.style.display = ring.enabled && !isFree ? 'flex' : 'none';
    }
    if (ring.toggleBtnEl) {
      ring.toggleBtnEl.classList.toggle('is-enabled', ring.enabled);
    }

    if (ring.enabled) {
      const targetRadius = 4.2 + activeIdx * 1.65;
      ring.currentRadius = targetRadius;
      maxRadius = Math.max(maxRadius, targetRadius);

      const scaleRatio = targetRadius / ring.baseRadius;
      ring.trackMesh.scale.setScalar(scaleRatio);
      if (ring.hitboxMesh) {
        ring.hitboxMesh.scale.setScalar(scaleRatio);
      }
      ring.nodes.forEach((node) => {
        node.orbitTargetLocal.set(
          Math.sin(node.baseAngle) * targetRadius,
          0,
          Math.cos(node.baseAngle) * targetRadius
        );
      });

      const tiltDeg = ACTIVE_TILT_PRESETS[activeIdx % ACTIVE_TILT_PRESETS.length];
      ring.targetTiltRad =
        state.structureMode === '3d' ? THREE.MathUtils.degToRad(tiltDeg) : 0;
      activeIdx += 1;
    }
  });

  if (state.lockedFreeNode) {
    const lockedRing = findRingById(state.lockedFreeNode.ringId);
    if (!lockedRing || !lockedRing.enabled) state.lockedFreeNode = null;
  }
  if (!state.autoFreeNode || !findRingById(state.autoFreeNode.ringId)?.enabled) {
    if (enabled[0]) state.autoFreeNode = { ringId: enabled[0].config.id, nodeIndex: 0 };
  }

  polarGrid.visible = state.structureMode === 'flat';
  alignmentGuideGroup.visible = !isFree;
  freeConstellationGroup.visible = isFree;
  if (state.axisLabelEl) {
    state.axisLabelEl.style.display = isFree ? 'none' : 'block';
  }
  freeModeBar.classList.toggle('is-hidden', !isFree);
  freeDriftControlsEl.classList.remove('is-hidden');
  btnShuffleOrder.classList.toggle('is-hidden', isFree);
  orbitSlidersEl.classList.toggle('is-hidden', isFree);
  orbitsEyebrowEl.textContent = isFree ? t('freeEyebrow') : t('orbitsEyebrow');
  btnSpinLabel.textContent = isFree ? t('spinFreeBtn') : t('spinBtn');
  syncMotionControlUI();

  updateAlignmentGuideLength(maxRadius);
  activeRingsBadge.textContent = t('ringsCountUnit', {
    active: enabled.length,
    total: state.rings.length,
  });

  const uiLang = getUiLang();
  ringLegendEl.innerHTML = enabled
    .map(
      (r) =>
        `<span class="legend-item"><i class="legend-dot" style="background:${escapeHtml(r.config.color)};box-shadow:0 0 8px ${escapeHtml(r.config.color)}"></i>${escapeHtml(getLocalizedRingLabel(r.config, uiLang))}</span>`
    )
    .join('');

  rebuildSliderOrderDOM();
  updateFreeAnchorBarUI();
  refreshAllNodeLabelTexts();
  detectAlignedNodes(true);
  if (isFree) renderCards();
}

function updateRingLockUI(ring) {
  if (!ring.sliderCardEl || !ring.lockBtnEl || !ring.sliderInput) return;
  ring.sliderCardEl.classList.toggle('is-locked', ring.locked);
  ring.lockBtnEl.classList.toggle('is-locked', ring.locked);
  ring.lockBtnEl.textContent = ring.locked ? '🔒' : '🔓';
  ring.sliderInput.disabled = ring.locked;
  ring.nodes.forEach((n) => {
    n.labelEl.classList.toggle('is-locked-ring', ring.locked && state.structureMode !== 'free');
  });
  rebuildSliderOrderDOM();
}

function sampleItemsForRing(items, maxNodes, forceIncludeLast = false) {
  const list = Array.isArray(items) ? items : [];
  if (list.length <= maxNodes) return list;
  const indices = list.map((_, i) => i);
  if (forceIncludeLast && list.length > 0) {
    const lastIdx = list.length - 1;
    const pool = indices.slice(0, lastIdx);
    for (let i = pool.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const picked = [...pool.slice(0, Math.max(0, maxNodes - 1)), lastIdx].sort((a, b) => a - b);
    return picked.map((idx) => list[idx]);
  }
  for (let i = indices.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }
  const picked = indices.slice(0, maxNodes).sort((a, b) => a - b);
  return picked.map((idx) => list[idx]);
}

function populateRingNodes(ringObj, radius = ringObj.baseRadius, forceIncludeLast = false) {
  ringObj.nodes.forEach((n) => {
    ringObj.spinGroup.remove(n.mesh);
    ringObj.spinGroup.remove(n.haloMesh);
    n.mesh.geometry?.dispose?.();
    n.mesh.material?.dispose?.();
    n.haloMesh.geometry?.dispose?.();
    n.haloMesh.material?.dispose?.();
    n.labelEl?.remove();
  });

  const { config: ringConfig, ringIdx = 0, spinGroup } = ringObj;
  const color = new THREE.Color(ringConfig.color);
  const displayItems = sampleItemsForRing(ringConfig.items, state.maxNodesPerRing, forceIncludeLast);
  const count = Math.max(1, displayItems.length);

  ringObj.nodes = displayItems.map((item, nodeIndex) => {
    const baseAngle = (nodeIndex / count) * Math.PI * 2;
    const x = Math.sin(baseAngle) * radius;
    const z = Math.cos(baseAngle) * radius;

    const nodeMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.25, 22, 22),
      new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.36,
        roughness: 0.24,
        metalness: 0.28,
      })
    );
    nodeMesh.position.set(x, 0, z);
    spinGroup.add(nodeMesh);

    const haloMesh = new THREE.Mesh(
      new THREE.TorusGeometry(0.44, 0.024, 12, 32),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.0 })
    );
    haloMesh.rotation.x = Math.PI / 2;
    haloMesh.position.set(x, 0, z);
    spinGroup.add(haloMesh);

    const labelEl = document.createElement('button');
    labelEl.type = 'button';
    labelEl.className = 'node-label';
    labelEl.style.setProperty('--ring-color', ringConfig.color);
    renderNodeLabelContent(labelEl, item, false);

    labelEl.addEventListener('mouseenter', () => {
      if (state.structureMode !== 'free') return;
      state.hoveredFreeNode = { ringId: ringConfig.id, nodeIndex };
      updateFreeAnchorBarUI();
      refreshFreeConstellation(true);
    });
    labelEl.addEventListener('mouseleave', () => {
      if (state.structureMode !== 'free') return;
      if (
        state.hoveredFreeNode &&
        state.hoveredFreeNode.ringId === ringConfig.id &&
        state.hoveredFreeNode.nodeIndex === nodeIndex
      ) {
        state.hoveredFreeNode = null;
        updateFreeAnchorBarUI();
        refreshFreeConstellation(true);
      }
    });
    labelEl.addEventListener('click', (event) => {
      event.stopPropagation();
      if (state.structureMode === 'free') {
        toggleLockFreeAnchor(ringConfig.id, nodeIndex);
      } else {
        alignRingNodeToFront(ringObj, nodeIndex);
      }
    });
    labelEl.addEventListener('contextmenu', (event) => {
      event.preventDefault();
      event.stopPropagation();
      openNodeContextMenu(ringObj, item, event.clientX, event.clientY);
    });
    labelsLayer.appendChild(labelEl);

    const seed = (ringIdx * 11 + nodeIndex * 7 + 1) * 1.6180339;
    return {
      item,
      baseAngle,
      orbitTargetLocal: new THREE.Vector3(x, 0, z),
      mesh: nodeMesh,
      haloMesh,
      labelEl,
      currentScale: 1,
      drift: {
        radius: 5.0 + ((ringIdx * 1.35 + (nodeIndex % 3) * 1.8) % 6.8),
        theta0: (seed * 2.39996) % (Math.PI * 2),
        phi0: 0.45 + ((seed * 1.13) % 2.1),
        speedTheta: (0.14 + (nodeIndex % 4) * 0.045) * ((ringIdx + nodeIndex) % 2 === 0 ? 1 : -1),
        speedPhi: 0.12 + ((ringIdx + 1) % 3) * 0.04,
        radAmp: 1.1 + (nodeIndex % 3) * 0.45,
        radFreq: 0.25 + (ringIdx % 4) * 0.07,
        phase: seed * 3.1,
      },
    };
  });
  ringObj.alignedIndex = 0;
}

function applyWordBank(wordBank, restoredSession = null) {
  clearRings();
  state.wordBank = wordBank;
  state.orbitSearchQuery = '';
  if (orbitSearchInput) orbitSearchInput.value = '';

  buildNipponSwatches(wordBank.nipponPalette);

  if (restoredSession?.activeLangs?.length) {
    state.activeLangs = [...restoredSession.activeLangs];
  } else {
    state.activeLangs = wordBank.languages.filter((l) => l.defaultOn).map((l) => l.code);
  }
  renderWordLangButtons();

  const totalItems = wordBank.rings.reduce((sum, r) => sum + r.items.length, 0);
  wordbankMeta.textContent = `${wordBank.meta.name} · ${wordBank.rings.length} × ${totalItems}`;

  // 若為恢復舊進度，依上次的軌道次序重新排序
  let orderedConfigs = [...wordBank.rings];
  if (restoredSession?.ringOrderIds?.length) {
    const map = new Map(orderedConfigs.map((c) => [c.id, c]));
    const reordered = [];
    restoredSession.ringOrderIds.forEach((id) => {
      if (map.has(id)) {
        reordered.push(map.get(id));
        map.delete(id);
      }
    });
    orderedConfigs = [...reordered, ...map.values()];
  }

  orderedConfigs.forEach((ringConfig, ringIdx) => {
    const tiltGroup = new THREE.Group();
    const spinGroup = new THREE.Group();
    tiltGroup.add(spinGroup);

    const color = new THREE.Color(ringConfig.color);
    const baseRadius = ringConfig.radius;

    const trackMesh = new THREE.Mesh(
      new THREE.TorusGeometry(baseRadius, 0.025, 14, 128),
      new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.45,
        roughness: 0.3,
        metalness: 0.4,
        transparent: true,
        opacity: 0.68,
      })
    );
    trackMesh.rotation.x = Math.PI / 2;
    spinGroup.add(trackMesh);

    const hitboxMesh = new THREE.Mesh(
      new THREE.TorusGeometry(baseRadius, 0.3, 8, 96),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    hitboxMesh.rotation.x = Math.PI / 2;
    hitboxMesh.userData = { isOrbitHitbox: true, ringId: ringConfig.id };
    spinGroup.add(hitboxMesh);

    const isEnabled = restoredSession?.enabledIds
      ? restoredSession.enabledIds.includes(ringConfig.id)
      : ringConfig.enabledByDefault !== false;
    const isLocked = restoredSession?.lockedIds
      ? restoredSession.lockedIds.includes(ringConfig.id)
      : false;

    const ringObj = {
      config: ringConfig,
      ringIdx,
      enabled: isEnabled,
      locked: isLocked,
      baseRadius,
      currentRadius: baseRadius,
      targetTiltRad: 0,
      tiltGroup,
      spinGroup,
      trackMesh,
      hitboxMesh,
      nodes: [],
      alignedIndex: 0,
      animation: null,
      toggleBtnEl: null,
      sliderCardEl: null,
      lockBtnEl: null,
      dragHandleEl: null,
      sliderNameEl: null,
      sliderInput: null,
      sliderDegEl: null,
      sliderWordEl: null,
    };

    populateRingNodes(ringObj, baseRadius);

    const uiLang = getUiLang();
    const localizedShort = getLocalizedRingLabel(ringConfig, uiLang);

    const toggleBtnEl = document.createElement('button');
    toggleBtnEl.type = 'button';
    toggleBtnEl.className = `cat-toggle-pill ${isEnabled ? 'is-enabled' : ''}`;
    toggleBtnEl.style.setProperty('--cat-color', ringConfig.color);
    toggleBtnEl.innerHTML = `<span class="cat-dot"></span><span class="cat-label-text">${escapeHtml(localizedShort)}</span>`;
    toggleBtnEl.addEventListener('click', () => {
      const enabledCount = getEnabledRings().length;
      if (ringObj.enabled && enabledCount <= 2) return;
      if (!ringObj.enabled && enabledCount >= 8) return;
      ringObj.enabled = !ringObj.enabled;
      rebuildActiveRingLayout();
      persistSessionSnapshot();
    });
    categoryTogglesEl.appendChild(toggleBtnEl);
    ringObj.toggleBtnEl = toggleBtnEl;

    const sliderCardEl = document.createElement('div');
    sliderCardEl.className = 'slider-card';
    sliderCardEl.draggable = false;
    sliderCardEl.style.setProperty('--slider-color', ringConfig.color);
    sliderCardEl.innerHTML = `
      <div class="slider-top">
        <div class="slider-title-group">
          <span class="drag-handle ${isLocked ? 'is-disabled' : ''}" title="${escapeHtml(t('dragOrderTitle'))}">⋮⋮</span>
          <button type="button" class="lock-ring-btn">🔓</button>
          <span class="ring-indicator"></span>
          <span class="slider-name">${escapeHtml(localizedShort)}</span>
        </div>
        <div class="slider-right-meta">
          <span class="slider-current-word">—</span>
          <button type="button" class="orbit-quick-add-btn" title="+">+</button>
          <span class="slider-degree">0°</span>
        </div>
      </div>
      <input class="orbit-slider" type="range" min="0" max="359" step="1" value="0" aria-label="${escapeHtml(localizedShort)}" />
    `;
    const dragHandleEl = sliderCardEl.querySelector('.drag-handle');
    const sliderNameEl = sliderCardEl.querySelector('.slider-name');
    const lockBtnEl = sliderCardEl.querySelector('.lock-ring-btn');
    const quickAddBtnEl = sliderCardEl.querySelector('.orbit-quick-add-btn');
    const sliderInput = sliderCardEl.querySelector('.orbit-slider');
    const sliderDegEl = sliderCardEl.querySelector('.slider-degree');
    const sliderWordEl = sliderCardEl.querySelector('.slider-current-word');

    if (quickAddBtnEl) {
      quickAddBtnEl.addEventListener('click', (event) => {
        event.stopPropagation();
        const rect = quickAddBtnEl.getBoundingClientRect();
        openOrbitQuickAdd(ringObj, rect.left, rect.bottom + 8);
      });
    }

    if (dragHandleEl) {
      dragHandleEl.addEventListener('pointerdown', () => {
        if (!ringObj.locked) sliderCardEl.draggable = true;
      });
      dragHandleEl.addEventListener('pointerup', () => {
        sliderCardEl.draggable = false;
      });
      dragHandleEl.addEventListener('mouseleave', () => {
        if (state.draggedRingId !== ringConfig.id) sliderCardEl.draggable = false;
      });
    }

    sliderCardEl.addEventListener('dragstart', (event) => {
      if (ringObj.locked || !sliderCardEl.draggable || event.target.closest('input, button')) {
        event.preventDefault();
        sliderCardEl.draggable = false;
        return;
      }
      state.draggedRingId = ringConfig.id;
      sliderCardEl.classList.add('is-dragging');
      if (event.dataTransfer) {
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', ringConfig.id);
      }
    });
    sliderCardEl.addEventListener('dragover', (event) => {
      if (!state.draggedRingId || state.draggedRingId === ringConfig.id || ringObj.locked) return;
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
      sliderCardEl.classList.add('is-drag-over');
    });
    sliderCardEl.addEventListener('dragleave', () => {
      sliderCardEl.classList.remove('is-drag-over');
    });
    sliderCardEl.addEventListener('drop', (event) => {
      event.preventDefault();
      sliderCardEl.classList.remove('is-drag-over');
      if (!state.draggedRingId || state.draggedRingId === ringConfig.id || ringObj.locked) return;
      const fromIdx = state.rings.findIndex((r) => r.config.id === state.draggedRingId);
      const toIdx = state.rings.indexOf(ringObj);
      if (fromIdx >= 0 && toIdx >= 0 && !state.rings[fromIdx].locked) {
        const [moved] = state.rings.splice(fromIdx, 1);
        state.rings.splice(toIdx, 0, moved);
        rebuildSliderOrderDOM();
        rebuildActiveRingLayout();
        persistSessionSnapshot();
      }
    });
    sliderCardEl.addEventListener('dragend', () => {
      state.draggedRingId = null;
      sliderCardEl.draggable = false;
      state.rings.forEach((r) => {
        if (r.sliderCardEl) r.sliderCardEl.draggable = false;
        r.sliderCardEl?.classList.remove('is-dragging', 'is-drag-over');
      });
    });

    lockBtnEl.addEventListener('click', () => {
      ringObj.locked = !ringObj.locked;
      if (ringObj.locked) ringObj.animation = null;
      updateRingLockUI(ringObj);
      renderCards();
      persistSessionSnapshot();
    });
    sliderInput.addEventListener('input', (event) => {
      if (ringObj.locked) return;
      ringObj.animation = null;
      const deg = Number(event.target.value);
      ringObj.spinGroup.rotation.y = THREE.MathUtils.degToRad(deg);
      sliderDegEl.textContent = `${deg}°`;
      detectAlignedNodes();
      persistSessionSnapshot();
    });

    orbitSlidersEl.appendChild(sliderCardEl);
    ringObj.sliderCardEl = sliderCardEl;
    ringObj.dragHandleEl = dragHandleEl;
    ringObj.sliderNameEl = sliderNameEl;
    ringObj.lockBtnEl = lockBtnEl;
    ringObj.sliderInput = sliderInput;
    ringObj.sliderDegEl = sliderDegEl;
    ringObj.sliderWordEl = sliderWordEl;

    if (restoredSession?.ringAngles?.[ringConfig.id] !== undefined) {
      ringObj.spinGroup.rotation.y = Number(restoredSession.ringAngles[ringConfig.id]) || 0;
    }

    ringsRoot.add(tiltGroup);
    state.rings.push(ringObj);
  });

  rebuildGroupFilterTabs();
  populateAiCategorySelect();
  rebuildActiveRingLayout();
  state.rings.forEach((r) => {
    r.tiltGroup.rotation.z = r.targetTiltRad;
    r.nodes.forEach((n) => {
      n.mesh.position.copy(n.orbitTargetLocal);
      n.haloMesh.position.copy(n.orbitTargetLocal);
    });
    updateRingLockUI(r);
  });
  syncAllSlidersFromRings();
  renderCards();
}

// =============================
// 自由浮游連線演算法
// =============================
function getActiveFreeAnchor() {
  const candidates = [state.hoveredFreeNode, state.lockedFreeNode, state.autoFreeNode];
  for (const ref of candidates) {
    if (!ref) continue;
    const ring = findRingById(ref.ringId);
    if (ring && ring.enabled && ring.nodes[ref.nodeIndex]) return ref;
  }
  const first = getEnabledRings()[0];
  return first ? { ringId: first.config.id, nodeIndex: 0 } : null;
}

function toggleLockFreeAnchor(ringId, nodeIndex) {
  if (
    state.lockedFreeNode &&
    state.lockedFreeNode.ringId === ringId &&
    state.lockedFreeNode.nodeIndex === nodeIndex
  ) {
    state.lockedFreeNode = null;
  } else {
    state.lockedFreeNode = { ringId, nodeIndex };
  }
  updateFreeAnchorBarUI();
  refreshAllNodeLabelTexts();
  refreshFreeConstellation(true);
}

function updateFreeAnchorBarUI() {
  if (state.structureMode !== 'free') return;
  if (state.hoveredFreeNode) {
    const r = findRingById(state.hoveredFreeNode.ringId);
    const word = r
      ? formatItemByLangs(r.nodes[state.hoveredFreeNode.nodeIndex]?.item, state.activeLangs, ' · ')
      : '';
    freeAnchorStatusEl.textContent = t('freeHoverMsg', { word });
  } else if (state.lockedFreeNode) {
    const r = findRingById(state.lockedFreeNode.ringId);
    const word = r
      ? formatItemByLangs(r.nodes[state.lockedFreeNode.nodeIndex]?.item, state.activeLangs, ' · ')
      : '';
    freeAnchorStatusEl.textContent = t('freeLockedMsg', { word });
  } else {
    freeAnchorStatusEl.textContent = t('freeIdleMsg');
  }
  btnClearAnchor.classList.toggle('is-hidden', !state.lockedFreeNode);
}

const _anchorPosTmp = new THREE.Vector3();
const _candPosTmp = new THREE.Vector3();

function computeNearestClusterFor(anchorRef, isLockedByUser = false) {
  const enabled = getEnabledRings();
  const anchorRing = findRingById(anchorRef.ringId);
  if (!anchorRing || !anchorRing.enabled || !anchorRing.nodes[anchorRef.nodeIndex]) return null;

  anchorRing.nodes[anchorRef.nodeIndex].mesh.getWorldPosition(_anchorPosTmp);
  const anchorWorld = _anchorPosTmp.clone();
  const selections = [];
  const neighborLinks = [];

  if (state.freeLinkMode === 'self') {
    // 自由最近模式：不限種類，直接選取空間中距離焦點最近的 4 個詞彙（含同類與跨類）
    selections.push({
      ringId: anchorRing.config.id,
      ringName: anchorRing.config.shortName,
      color: anchorRing.config.color,
      nodeIndex: anchorRef.nodeIndex,
      item: anchorRing.nodes[anchorRef.nodeIndex].item,
      isAnchor: isLockedByUser,
    });

    const candidates = [];
    enabled.forEach((ring) => {
      ring.nodes.forEach((node, idx) => {
        if (ring === anchorRing && idx === anchorRef.nodeIndex) return;
        node.mesh.getWorldPosition(_candPosTmp);
        candidates.push({
          ring,
          nodeIndex: idx,
          item: node.item,
          pos: _candPosTmp.clone(),
          dist: anchorWorld.distanceTo(_candPosTmp),
        });
      });
    });

    candidates.sort((a, b) => a.dist - b.dist);
    candidates.slice(0, Math.max(4, enabled.length - 1)).forEach((cand) => {
      neighborLinks.push({ from: anchorWorld, to: cand.pos, color: cand.ring.config.color });
      selections.push({
        ringId: cand.ring.config.id,
        ringName: cand.ring.config.shortName,
        color: cand.ring.config.color,
        nodeIndex: cand.nodeIndex,
        item: cand.item,
        isAnchor: false,
      });
    });

    return { anchorRef, selections, neighborLinks };
  }

  // 跨類連線模式：配對其他啟用種類中距離焦點最近的詞彙
  enabled.forEach((ring) => {
    if (ring === anchorRing) {
      selections.push({
        ringId: ring.config.id,
        ringName: ring.config.shortName,
        color: ring.config.color,
        nodeIndex: anchorRef.nodeIndex,
        item: ring.nodes[anchorRef.nodeIndex].item,
        isAnchor: isLockedByUser,
      });
      return;
    }

    let bestIdx = 0;
    let bestDist = Infinity;
    let bestPos = null;
    ring.nodes.forEach((node, idx) => {
      node.mesh.getWorldPosition(_candPosTmp);
      const d = anchorWorld.distanceTo(_candPosTmp);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = idx;
        bestPos = _candPosTmp.clone();
      }
    });

    selections.push({
      ringId: ring.config.id,
      ringName: ring.config.shortName,
      color: ring.config.color,
      nodeIndex: bestIdx,
      item: ring.nodes[bestIdx].item,
      isAnchor: false,
    });
    if (bestPos) {
      neighborLinks.push({ from: anchorWorld, to: bestPos, color: ring.config.color });
    }
  });

  return { anchorRef, selections, neighborLinks };
}

function updateFreeConstellationVisuals(elapsed) {
  if (state.structureMode !== 'free') {
    freeLinkPool.forEach((p) => {
      p.line.visible = false;
      p.orb.visible = false;
    });
    return;
  }

  const anchorRef = getActiveFreeAnchor();
  if (!anchorRef) return;
  const isUserLocked = Boolean(
    state.lockedFreeNode &&
    state.lockedFreeNode.ringId === anchorRef.ringId &&
    state.lockedFreeNode.nodeIndex === anchorRef.nodeIndex
  );
  const cluster = computeNearestClusterFor(anchorRef, isUserLocked);
  if (!cluster) return;

  state.activeFreeMembers.clear();
  cluster.selections.forEach((sel) => {
    state.activeFreeMembers.add(`${sel.ringId}:${sel.nodeIndex}`);
  });

  freeLinkPool.forEach((poolItem, idx) => {
    const link = cluster.neighborLinks[idx];
    if (!link) {
      poolItem.line.visible = false;
      poolItem.orb.visible = false;
      return;
    }
    poolItem.line.visible = true;
    poolItem.orb.visible = true;
    poolItem.line.material.color.set(link.color).lerp(new THREE.Color(0xffffff), 0.35);

    const mid = link.from.clone().lerp(link.to, 0.5);
    mid.y += 0.45;
    const curve = new THREE.QuadraticBezierCurve3(link.from, mid, link.to);
    const pts = curve.getPoints(19);
    const posAttr = poolItem.line.geometry.attributes.position;
    for (let k = 0; k < pts.length; k += 1) {
      posAttr.setXYZ(k, pts[k].x, pts[k].y, pts[k].z);
    }
    posAttr.needsUpdate = true;
    poolItem.orb.position.copy(curve.getPointAt((elapsed * 0.55 + idx * 0.22) % 1));
  });

  state.rings.forEach((ring) => {
    if (!ring.enabled) return;
    ring.nodes.forEach((node, idx) => {
      const key = `${ring.config.id}:${idx}`;
      const isLockedAnchor = Boolean(
        state.lockedFreeNode &&
        state.lockedFreeNode.ringId === ring.config.id &&
        state.lockedFreeNode.nodeIndex === idx
      );
      const isConnected = state.activeFreeMembers.has(key);
      node.labelEl.classList.toggle('is-free-anchor', isLockedAnchor);
      node.labelEl.classList.toggle('is-aligned', !isLockedAnchor && isConnected);
    });
  });

  const sig = `${anchorRef.ringId}:${anchorRef.nodeIndex}|` + buildComboKey(cluster.selections);
  const nowMs = performance.now();
  if (sig !== state.freeConstellationSig && nowMs - state.lastFreeCardUpdateMs > 280) {
    state.freeConstellationSig = sig;
    state.lastFreeCardUpdateMs = nowMs;
    if (state.activeTab === 'live') renderCards();
  }
}

function refreshFreeConstellation(immediate = false) {
  if (immediate) {
    state.lastFreeCardUpdateMs = 0;
    state.freeConstellationSig = '';
    if (state.activeTab === 'live') renderCards();
  }
}

function getFreeLiveCombos() {
  const enabled = getEnabledRings();
  if (enabled.length === 0) return [];
  const primaryAnchor = getActiveFreeAnchor();
  if (!primaryAnchor) return [];

  const combos = [];
  const usedIds = new Set();
  const primaryCluster = computeNearestClusterFor(primaryAnchor, Boolean(state.lockedFreeNode));
  if (primaryCluster) {
    const id = buildComboKey(primaryCluster.selections);
    usedIds.add(id);
    const label = state.hoveredFreeNode
      ? t('freeHoverLabel')
      : state.lockedFreeNode
      ? t('freeAnchorLabel')
      : t('freeDriftLabel');
    combos.push({
      id,
      isPrimary: true,
      label,
      core: state.coreTitle.trim(),
      nippon: getNipponForSelection(primaryCluster.selections),
      anchorRef: primaryAnchor,
      selections: primaryCluster.selections,
    });
  }

  const allCandidates = [];
  enabled.forEach((ring) => {
    ring.nodes.forEach((_, idx) => {
      if (ring.config.id === primaryAnchor.ringId && idx === primaryAnchor.nodeIndex) return;
      allCandidates.push({ ringId: ring.config.id, nodeIndex: idx });
    });
  });
  const stride = Math.max(1, Math.floor(allCandidates.length / Math.max(1, state.cardLimit + 1)));
  for (let i = 0; i < allCandidates.length && combos.length < state.cardLimit; i += stride) {
    const ref = allCandidates[i];
    const cluster = computeNearestClusterFor(ref, false);
    if (!cluster) continue;
    const id = buildComboKey(cluster.selections);
    if (usedIds.has(id)) continue;
    usedIds.add(id);
    combos.push({
      id,
      isPrimary: false,
      label: `#${combos.length + 1}`,
      core: state.coreTitle.trim(),
      nippon: getNipponForSelection(cluster.selections),
      anchorRef: ref,
      selections: cluster.selections,
    });
  }
  return combos;
}

// =============================
// 核心主題、和色與卡片渲染
// =============================
function setCoreTitle(title) {
  state.coreTitle = title;
  if (coreTitleInput.value !== title) coreTitleInput.value = title;
  const trimmed = title.trim();
  if (state.coreLabelEl && state.coreLabelTextEl) {
    state.coreLabelEl.classList.toggle('is-placeholder', trimmed.length === 0);
    state.coreLabelTextEl.textContent = trimmed || t('corePlaceholderShort');
  }
  renderCards();
  persistSessionSnapshot();
}

function getNipponForSelection(selections) {
  const palette = state.wordBank?.nipponPalette || [
    { name: '藤紫', romaji: 'Fujimurasaki', hex: '#A59ACA' },
  ];
  const anchorSel = selections.find((s) => s.isAnchor) || selections[0];
  if (anchorSel?.item?.nippon) return anchorSel.item.nippon;
  return palette[(anchorSel?.nodeIndex ?? 0) % palette.length];
}

function updateAmbientNipponColor(overrideNippon = null) {
  let nippon = overrideNippon;
  if (!nippon) {
    const firstRing = getEnabledRings()[0];
    const item = firstRing?.nodes[firstRing.alignedIndex]?.item;
    nippon = item?.nippon || state.wordBank?.nipponPalette?.[0] || {
      name: '藤紫',
      romaji: 'Fujimurasaki',
      hex: '#A59ACA',
    };
  }
  document.documentElement.style.setProperty('--ambient-nippon', nippon.hex);
  state.targetAmbientColor.set(nippon.hex);
  const singleNipponText = getUiLang() === 'en' ? nippon.romaji : nippon.name;
  nipponSwatchName.textContent = singleNipponText;
  nipponSwatchMeta.textContent = nippon.hex;
  nipponSwatchPill.classList.toggle('is-hidden', !state.nipponCardEnabled);

  nipponAmbientWash.classList.toggle('is-off', state.bgMode === 'off' && !state.nipponCardEnabled);
  nipponAmbientWash.classList.toggle('is-dimmed', state.bgMode === 'off' && state.nipponCardEnabled);
}

function loadSavedFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_SAVED_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) state.savedCombos = parsed;
    }
  } catch {
    state.savedCombos = [];
  }
  savedCountBadge.textContent = String(state.savedCombos.length);
}

function saveSavedToStorage() {
  try {
    localStorage.setItem(STORAGE_SAVED_KEY, JSON.stringify(state.savedCombos));
  } catch {
    // ignore
  }
  savedCountBadge.textContent = String(state.savedCombos.length);
}

function buildComboKey(selections) {
  return selections.map((s) => `${s.ringId}:${s.nodeIndex}`).join('|');
}

function getOrbitLiveCombos() {
  const enabled = getEnabledRings();
  if (enabled.length === 0) return [];
  const offsets = [
    [0, 0, 0, 0, 0, 0, 0, 0],
    [1, 2, 1, 3, 2, 1, 2, 1],
    [2, 4, 3, 1, 4, 2, 3, 2],
    [3, 1, 4, 5, 1, 3, 4, 3],
    [4, 3, 2, 4, 3, 4, 1, 4],
    [5, 2, 5, 2, 5, 1, 4, 2],
  ];
  const combos = [];
  for (let c = 0; c < state.cardLimit; c += 1) {
    const row = offsets[c % offsets.length];
    const selections = enabled.map((ring, idx) => {
      const step = ring.locked ? 0 : row[idx % row.length];
      const nodeIndex = wrapIndex(ring.alignedIndex + step, ring.nodes.length);
      return {
        ringId: ring.config.id,
        ringName: ring.config.shortName,
        color: ring.config.color,
        nodeIndex,
        item: ring.nodes[nodeIndex].item,
        isAnchor: false,
      };
    });
    combos.push({
      id: buildComboKey(selections),
      isPrimary: c === 0,
      label: c === 0 ? t('primaryAligned') : `#${c + 1}`,
      core: state.coreTitle.trim(),
      nippon: getNipponForSelection(selections),
      selections,
    });
  }
  return combos;
}

function toggleSaveCombo(combo) {
  const existingIdx = state.savedCombos.findIndex((s) => s.id === combo.id);
  if (existingIdx >= 0) {
    state.savedCombos.splice(existingIdx, 1);
  } else {
    state.savedCombos.unshift({
      id: combo.id,
      core: state.coreTitle.trim(),
      nippon: combo.nippon,
      selections: combo.selections.map((s) => ({ ...s })),
      savedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    });
  }
  saveSavedToStorage();
  renderCards();
  persistSessionSnapshot();
}

function renderCardItem(combo, isSavedTab) {
  const isSaved = state.savedCombos.some((s) => s.id === combo.id);
  const badgeText = isSavedTab ? `★ ${combo.savedAt || ''}` : combo.label;
  const nippon = combo.nippon || getNipponForSelection(combo.selections);
  const uiLang = getUiLang();
  const nipponDisplayName = uiLang === 'en' ? nippon.romaji : nippon.name;

  const nipponBadgeHtml = state.nipponCardEnabled
    ? `
      <span class="card-nippon-badge">
        <i class="card-nippon-swatch"></i>
        <span>${escapeHtml(nipponDisplayName)}</span>
      </span>
    `
    : '';

  const chipsHtml = combo.selections
    .map((sel) => {
      const wordText = formatItemByLangs(sel.item, state.activeLangs, ' · ');
      const ringRef = sel.ringId ? findRingById(sel.ringId)?.config : null;
      const catName = getLocalizedRingLabel(ringRef || sel.ringName, uiLang);
      const prefixHtml = state.showCategoryPrefix
        ? `<span class="combo-chip-cat">${escapeHtml(catName)}</span>`
        : `<span class="combo-chip-dot"></span>`;
      const thumbHtml = sel.item?.imageUrl
        ? `<img class="combo-thumb" src="${escapeHtml(sel.item.imageUrl)}" alt="" loading="lazy" />`
        : '';
      const pinPrefix = sel.isAnchor ? '◎ ' : '';
      return `
        <span class="combo-chip ${sel.isAnchor ? 'is-anchor-chip' : ''}" style="--chip-color:${escapeHtml(sel.color)}" title="${escapeHtml(catName)}">
          ${prefixHtml}
          ${thumbHtml}
          <span>${pinPrefix}${escapeHtml(wordText)}</span>
        </span>
      `;
    })
    .join('');

  const actionBtnHtml = isSavedTab
    ? `<button type="button" class="remove-btn" data-remove="${escapeHtml(combo.id)}">${escapeHtml(t('removeBtn'))}</button>`
    : `<button type="button" class="pin-btn ${isSaved ? 'is-pinned' : ''}" data-save="${escapeHtml(combo.id)}">${escapeHtml(isSaved ? t('savedBtn') : t('saveBtn'))}</button>`;

  const cardClasses = [
    'idea-card',
    combo.isPrimary && !isSavedTab ? 'is-primary' : '',
    state.nipponCardEnabled ? 'has-nippon-theme' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return `
    <article class="${cardClasses}" style="--card-nippon:${escapeHtml(nippon.hex)}" data-combo-id="${escapeHtml(combo.id)}">
      <div class="idea-card-head">
        <div class="idea-role-group">
          <span class="idea-role-badge ${combo.isPrimary && !isSavedTab ? 'is-primary' : ''}">${escapeHtml(badgeText)}</span>
          ${nipponBadgeHtml}
        </div>
        <div class="card-btn-row">${actionBtnHtml}</div>
      </div>
      <div class="idea-chips-wrap">${chipsHtml}</div>
    </article>
  `;
}

function renderCards() {
  state.rings.forEach((ring) => {
    const item = ring.nodes[ring.alignedIndex]?.item;
    if (ring.sliderWordEl && item) {
      ring.sliderWordEl.textContent = formatItemByLangs(item, state.activeLangs, ' · ');
    }
  });

  const isSavedTab = state.activeTab === 'saved';
  if (limitSelect) limitSelect.classList.toggle('is-hidden', isSavedTab);

  if (isSavedTab) {
    if (state.savedCombos.length === 0) {
      ideaCardsList.innerHTML = `<div class="empty-saved-box">${t('emptySaved')}</div>`;
      return;
    }
    ideaCardsList.innerHTML = state.savedCombos.map((c) => renderCardItem(c, true)).join('');
    ideaCardsList.querySelectorAll('.remove-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.dataset.remove;
        state.savedCombos = state.savedCombos.filter((s) => s.id !== id);
        saveSavedToStorage();
        renderCards();
        persistSessionSnapshot();
      });
    });
    ideaCardsList.querySelectorAll('.idea-card').forEach((card) => {
      card.addEventListener('click', (e) => {
        if (e.target.closest('button')) return;
        const found = state.savedCombos.find((s) => s.id === card.dataset.comboId);
        if (!found) return;
        if (state.structureMode === 'free') {
          const firstSel = found.selections[0];
          if (firstSel) toggleLockFreeAnchor(firstSel.ringId, firstSel.nodeIndex);
        } else {
          found.selections.forEach((sel) => {
            const ring = findRingById(sel.ringId);
            if (ring && ring.enabled && !ring.locked) alignRingNodeToFront(ring, sel.nodeIndex);
          });
        }
      });
    });
    return;
  }

  const liveCombos =
    state.structureMode === 'free' ? getFreeLiveCombos() : getOrbitLiveCombos();
  ideaCardsList.innerHTML = liveCombos.map((c) => renderCardItem(c, false)).join('');

  ideaCardsList.querySelectorAll('.pin-btn').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const target = liveCombos.find((c) => c.id === btn.dataset.save);
      if (target) toggleSaveCombo(target);
    });
  });

  ideaCardsList.querySelectorAll('.idea-card').forEach((card) => {
    card.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      const target = liveCombos.find((c) => c.id === card.dataset.comboId);
      if (!target) return;
      if (state.structureMode === 'free') {
        if (target.anchorRef) {
          state.lockedFreeNode = { ...target.anchorRef };
          updateFreeAnchorBarUI();
          refreshAllNodeLabelTexts();
          refreshFreeConstellation(true);
        }
      } else {
        target.selections.forEach((sel) => {
          const ring = findRingById(sel.ringId);
          if (ring) alignRingNodeToFront(ring, sel.nodeIndex);
        });
      }
    });
  });

  updateAmbientNipponColor(liveCombos[0]?.nippon || null);
}

// =============================
// 筆記匯出 / 軌道動畫 / 攝影機
// =============================
function exportNotesToMarkdown() {
  const liveList = state.structureMode === 'free' ? getFreeLiveCombos() : getOrbitLiveCombos();
  const sourceList =
    state.activeTab === 'saved' && state.savedCombos.length > 0
      ? state.savedCombos
      : state.savedCombos.length > 0
      ? state.savedCombos
      : liveList;

  const dateStr = new Date().toISOString().slice(0, 10);
  const titleText = state.coreTitle.trim() || t('corePlaceholderShort');
  const purposeText = purposeSelect?.options[purposeSelect.selectedIndex]?.textContent || '';
  const uiLang = getUiLang();
  const lines = [
    `# Idea Orbit — ${titleText}`,
    `- Date: ${dateStr}`,
    purposeText ? `- Creative Purpose: ${purposeText}` : '',
    `- Languages: ${state.activeLangs.join(' + ')}`,
    '',
  ].filter((l) => l !== '');

  sourceList.forEach((combo, idx) => {
    const nippon = combo.nippon ? ` (${combo.nippon.name} ${combo.nippon.romaji} ${combo.nippon.hex})` : '';
    const label = combo.core ? `${idx + 1}. ${combo.core}${nippon}` : `${idx + 1}. #${idx + 1}${nippon}`;
    lines.push(`## ${label}`);
    combo.selections.forEach((sel) => {
      const ringRef = sel.ringId ? findRingById(sel.ringId)?.config : null;
      lines.push(`- **${getLocalizedRingLabel(ringRef || sel.ringName, uiLang)}**: ${formatItemByLangs(sel.item, state.activeLangs, ' / ')}`);
    });
    lines.push('');
  });

  const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `idea-orbit-notes-${dateStr}.md`;
  a.click();
  URL.revokeObjectURL(url);

  btnExportMd.textContent = t('exportedDone');
  setTimeout(() => {
    btnExportMd.textContent = t('exportNotes');
  }, 1500);
}

function alignRingNodeToFront(ring, nodeIndex) {
  if (!ring || !ring.enabled || ring.locked || !ring.nodes[nodeIndex]) return;
  const targetNode = ring.nodes[nodeIndex];
  const currentAngle = ring.spinGroup.rotation.y;
  const delta = shortestAngleDelta(currentAngle, -targetNode.baseAngle);
  ring.animation = {
    startAngle: currentAngle,
    endAngle: currentAngle + delta,
    startTime: performance.now(),
    duration: 540,
    easing: easeOutCubic,
  };
}

function handleSpinAction() {
  if (state.structureMode === 'free') {
    state.freeDriftTime += 5.5 + Math.random() * 5.0;
    if (!state.lockedFreeNode) {
      const enabled = getEnabledRings();
      if (enabled.length > 0) {
        const randRing = enabled[Math.floor(Math.random() * enabled.length)];
        const randNodeIdx = Math.floor(Math.random() * randRing.nodes.length);
        state.autoFreeNode = { ringId: randRing.config.id, nodeIndex: randNodeIdx };
      }
    }
    refreshFreeConstellation(true);
    return;
  }

  const spinCandidates = getEnabledRings().filter((r) => !r.locked);
  if (spinCandidates.length === 0) return;

  let resampledAny = false;
  spinCandidates.forEach((ring) => {
    if (ring.config.items.length > state.maxNodesPerRing) {
      populateRingNodes(ring, ring.currentRadius);
      resampledAny = true;
    }
  });
  if (resampledAny) {
    rebuildActiveRingLayout();
  }

  const now = performance.now();
  spinCandidates.forEach((ring, orderIdx) => {
    const n = ring.nodes.length;
    let nextIdx = Math.floor(Math.random() * n);
    if (n > 1 && nextIdx === ring.alignedIndex) {
      nextIdx = (nextIdx + 1 + Math.floor(Math.random() * (n - 1))) % n;
    }
    const currentAngle = ring.spinGroup.rotation.y;
    const delta = shortestAngleDelta(currentAngle, -ring.nodes[nextIdx].baseAngle);
    const dir = orderIdx % 2 === 0 ? 1 : -1;
    const extraTurns = (1 + (orderIdx % 2)) * dir;
    ring.animation = {
      startAngle: currentAngle,
      endAngle: currentAngle + delta + extraTurns * Math.PI * 2,
      startTime: now,
      duration: 950 + orderIdx * 210,
      easing: easeOutQuart,
    };
  });

  state.isSpinning = true;
  btnSpin.classList.add('is-spinning');
}

function syncSliderForRing(ring) {
  if (!ring.sliderInput || !ring.sliderDegEl) return;
  const deg = normalizeDegrees(ring.spinGroup.rotation.y);
  ring.sliderInput.value = String(deg);
  ring.sliderDegEl.textContent = `${deg}°`;
}

function syncAllSlidersFromRings() {
  state.rings.forEach(syncSliderForRing);
}

const _nodeWorldPos = new THREE.Vector3();

function detectAlignedNodes(forceUpdate = false) {
  if (state.structureMode === 'free') return;
  const enabled = getEnabledRings();
  if (enabled.length === 0) return;

  const sigParts = [];
  enabled.forEach((ring) => {
    ring.tiltGroup.updateMatrixWorld(true);
    let bestIndex = 0;
    let maxZ = -Infinity;
    ring.nodes.forEach((node, idx) => {
      node.mesh.getWorldPosition(_nodeWorldPos);
      if (_nodeWorldPos.z > maxZ) {
        maxZ = _nodeWorldPos.z;
        bestIndex = idx;
      }
    });
    ring.alignedIndex = bestIndex;
    sigParts.push(`${ring.config.id}:${bestIndex}`);
    ring.nodes.forEach((node, idx) => {
      node.labelEl.classList.remove('is-free-anchor');
      node.labelEl.classList.toggle('is-aligned', idx === bestIndex);
    });
  });

  const signature = sigParts.join('|');
  if (forceUpdate || signature !== state.alignedSignature) {
    state.alignedSignature = signature;
    renderCards();
    persistSessionSnapshot();
  }
}

let viewportWidth = 1;
let viewportHeight = 1;

function getDefaultCameraView() {
  const aspect = viewportWidth / Math.max(1, viewportHeight);
  const enabledCount = Math.max(2, getEnabledRings().length);
  const scaleRatio = (4.2 + (enabledCount - 1) * 1.65) / 10.8;

  if (state.structureMode === 'flat') {
    const dist = THREE.MathUtils.clamp(Math.max(30.5, 36.5 / aspect) * scaleRatio, 24.0, 48.0);
    return {
      pos: CAMERA_DIR_FLAT.clone().multiplyScalar(dist).add(CAMERA_TARGET_FLAT),
      target: CAMERA_TARGET_FLAT.clone(),
    };
  }
  if (state.structureMode === 'free') {
    const dist = THREE.MathUtils.clamp(Math.max(30.0, 35.0 / aspect), 26.0, 46.0);
    return {
      pos: CAMERA_DIR_FREE.clone().multiplyScalar(dist).add(CAMERA_TARGET_FREE),
      target: CAMERA_TARGET_FREE.clone(),
    };
  }
  const dist = THREE.MathUtils.clamp(Math.max(31.5, 37.0 / aspect) * scaleRatio, 25.0, 50.0);
  return {
    pos: CAMERA_DIR_3D.clone().multiplyScalar(dist).add(CAMERA_TARGET_3D),
    target: CAMERA_TARGET_3D.clone(),
  };
}

function transitionToDefaultView() {
  const view = getDefaultCameraView();
  state.cameraTransition = {
    startPos: camera.position.clone(),
    endPos: view.pos,
    startTarget: controls.target.clone(),
    endTarget: view.target,
    startTime: performance.now(),
    duration: 620,
  };
}

const _projVec = new THREE.Vector3();
const _worldPosTmp = new THREE.Vector3();

function projectToScreen(worldVec) {
  _projVec.copy(worldVec).project(camera);
  const visible = _projVec.z >= -1 && _projVec.z <= 1;
  return {
    x: (_projVec.x * 0.5 + 0.5) * viewportWidth,
    y: (-_projVec.y * 0.5 + 0.5) * viewportHeight,
    visible,
  };
}

function updateLabels() {
  if (state.coreLabelEl) {
    const coreScreen = projectToScreen(new THREE.Vector3(0, 2.55, 0));
    state.coreLabelEl.style.opacity = coreScreen.visible ? (state.structureMode === 'free' ? '0.82' : '1') : '0';
    if (coreScreen.visible) {
      state.coreLabelEl.style.transform = `translate3d(${coreScreen.x.toFixed(1)}px, ${coreScreen.y.toFixed(1)}px, 0) translate(-50%, -50%)`;
    }
  }
  if (state.axisLabelEl && state.structureMode !== 'free') {
    const axisScreen = projectToScreen(axisMarkerPos);
    state.axisLabelEl.style.opacity = axisScreen.visible ? '0.88' : '0';
    if (axisScreen.visible) {
      state.axisLabelEl.style.transform = `translate3d(${axisScreen.x.toFixed(1)}px, ${axisScreen.y.toFixed(1)}px, 0) translate(-50%, -50%)`;
    }
  }

  const isFree = state.structureMode === 'free';
  getEnabledRings().forEach((ring) => {
    ring.nodes.forEach((node, idx) => {
      node.mesh.getWorldPosition(_worldPosTmp);
      _worldPosTmp.y += 0.5;
      const screen = projectToScreen(_worldPosTmp);
      const isHighlighted = isFree
        ? state.activeFreeMembers.has(`${ring.config.id}:${idx}`)
        : idx === ring.alignedIndex;
      const isFreeAnchor = node.labelEl.classList.contains('is-free-anchor');

      if (!screen.visible) {
        node.labelEl.style.opacity = '0';
        node.labelEl.style.pointerEvents = 'none';
        return;
      }

      const dist = camera.position.distanceTo(_worldPosTmp);
      const depthFactor = THREE.MathUtils.clamp(1 - (dist - 15) / 40, 0.52, 1.0);
      const scale = isFreeAnchor ? 1.1 : isHighlighted ? 1.04 : 0.78 + depthFactor * 0.16;
      const opacity = isHighlighted ? 1.0 : isFree ? 0.36 + depthFactor * 0.36 : 0.44 + depthFactor * 0.42;

      node.labelEl.style.pointerEvents = 'auto';
      node.labelEl.style.opacity = opacity.toFixed(2);
      node.labelEl.style.transform = `translate3d(${screen.x.toFixed(1)}px, ${screen.y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${scale.toFixed(3)})`;
    });
  });

  if (state.projectorMode) {
    renderProjectorCallouts();
  }
}

function renderProjectorCallouts() {
  if (!projectorSvg || !projectorCallouts) return;
  if (!state.projShowCallout) {
    projectorSvg.innerHTML = '';
    projectorCallouts.innerHTML = '';
    return;
  }

  let cluster = null;
  let anchorNode = null;
  let anchorSel = null;

  if (state.structureMode === 'free') {
    const anchorRef = getActiveFreeAnchor();
    if (!anchorRef) {
      projectorSvg.innerHTML = '';
      projectorCallouts.innerHTML = '';
      return;
    }
    const isUserLocked = Boolean(
      state.lockedFreeNode &&
      state.lockedFreeNode.ringId === anchorRef.ringId &&
      state.lockedFreeNode.nodeIndex === anchorRef.nodeIndex
    );
    cluster = computeNearestClusterFor(anchorRef, isUserLocked);
    if (!cluster || cluster.selections.length === 0) return;
    anchorSel = cluster.selections[0];
    const anchorRing = findRingById(anchorSel.ringId);
    anchorNode = anchorRing?.nodes[anchorSel.nodeIndex];
  } else {
    cluster = getOrbitLiveCombos()[0];
    if (!cluster || cluster.selections.length === 0) {
      projectorSvg.innerHTML = '';
      projectorCallouts.innerHTML = '';
      return;
    }
    anchorSel = cluster.selections[0];
    const anchorRing = findRingById(anchorSel.ringId);
    anchorNode = anchorRing?.nodes[anchorSel.nodeIndex];
  }

  if (!anchorNode) return;

  anchorNode.mesh.getWorldPosition(_worldPosTmp);
  const scr = projectToScreen(_worldPosTmp);
  if (!scr.visible) {
    projectorSvg.innerHTML = '';
    projectorCallouts.innerHTML = '';
    return;
  }

  // 單一主引線設計：從焦點拉出一條乾淨折線至單一整合軌道清單卡片
  const uiLang = getUiLang();
  const placeRight = scr.x < viewportWidth * 0.54;
  const elbowX = THREE.MathUtils.clamp(scr.x + (placeRight ? 68 : -68), 64, viewportWidth - 64);
  const endX = THREE.MathUtils.clamp(
    scr.x + (placeRight ? 156 : -156),
    240,
    viewportWidth - 240
  );
  const endY = THREE.MathUtils.clamp(scr.y - 24, 115, viewportHeight - 135);
  const lineColor = anchorSel.color || '#a59aca';

  projectorSvg.setAttribute('viewBox', `0 0 ${viewportWidth} ${viewportHeight}`);
  projectorSvg.innerHTML =
    `<circle cx="${scr.x.toFixed(1)}" cy="${scr.y.toFixed(1)}" r="5" fill="${escapeHtml(lineColor)}" />` +
    `<polyline points="${scr.x.toFixed(1)},${scr.y.toFixed(1)} ${elbowX.toFixed(1)},${endY.toFixed(1)} ${endX.toFixed(1)},${endY.toFixed(1)}" fill="none" stroke="${escapeHtml(lineColor)}" stroke-width="2" stroke-opacity="0.92" />`;

  const itemsHtml = cluster.selections
    .slice(0, 8)
    .map((sel, idx) => {
      const ringRef = sel.ringId ? findRingById(sel.ringId)?.config : null;
      const catName = getLocalizedRingLabel(ringRef || sel.ringName, uiLang);
      const wordText = formatItemByLangs(sel.item, state.activeLangs, ' · ');
      const thumbHtml = sel.item?.imageUrl
        ? `<img class="node-thumb" src="${escapeHtml(sel.item.imageUrl)}" alt="" />`
        : '';
      const dotColor = sel.color || '#a59aca';
      return `
        <div class="projector-rail-item ${idx === 0 ? 'is-focus' : ''}">
          <span class="projector-rail-dot" style="background:${escapeHtml(dotColor)};box-shadow:0 0 8px ${escapeHtml(dotColor)}"></span>
          ${thumbHtml}
          <div class="projector-callout-meta">
            <span class="projector-callout-cat">${escapeHtml(catName)}</span>
            <span class="projector-callout-word">${idx === 0 && sel.isAnchor ? '◎ ' : ''}${escapeHtml(wordText)}</span>
          </div>
        </div>
      `;
    })
    .join('');

  projectorCallouts.innerHTML = `
    <div class="projector-rail-card ${placeRight ? '' : 'is-left'} ${state.projCompact ? 'is-compact' : ''}" style="left:${endX.toFixed(1)}px;top:${endY.toFixed(1)}px;border-color:${escapeHtml(lineColor)}">
      ${itemsHtml}
    </div>
  `;
}

function resizeRenderer() {
  const rect = stageContainer.getBoundingClientRect();
  viewportWidth = Math.max(1, Math.floor(rect.width));
  viewportHeight = Math.max(1, Math.floor(rect.height));
  camera.aspect = viewportWidth / viewportHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(viewportWidth, viewportHeight, false);
}

const resizeObserver = new ResizeObserver(resizeRenderer);
resizeObserver.observe(stageContainer);
window.addEventListener('resize', resizeRenderer);

// =============================
// Start Hub <-> Workspace 切換與系統 UI i18n
// =============================
function refreshContinueSessionCard() {
  const session = loadWorkspaceSession();
  if (!session) {
    continueSessionCard.classList.add('is-hidden');
    return;
  }
  continueSessionCard.classList.remove('is-hidden');
  const uiLang = getUiLang();
  continueSessionMeta.textContent = t('continueMeta', {
    name: localizeLabel(session.wordBank.meta?.name || 'Idea Orbit', uiLang),
    count: session.enabledIds?.length || session.wordBank.rings.length,
    saved: state.savedCombos.length,
  });
}

function refreshSavedProjectsSection() {
  if (!savedProjectsSection || !savedProjectsList) return;
  const projects = loadSavedProjects();
  if (projects.length === 0) {
    savedProjectsSection.classList.add('is-hidden');
    savedProjectsList.innerHTML = '';
    return;
  }
  savedProjectsSection.classList.remove('is-hidden');
  savedProjectsList.innerHTML = projects
    .map((proj) => {
      const titleText = proj.title || t('corePlaceholderShort');
      const count = proj.snapshot?.enabledIds?.length || proj.snapshot?.wordBank?.rings?.length || 0;
      const savedCount = proj.snapshot?.savedCount || 0;
      const meta = t('savedProjectMeta', { count, saved: savedCount, time: proj.savedLabel || '' });
      return `
        <article class="saved-project-card" data-project-id="${escapeHtml(proj.id)}">
          <div class="saved-project-title">${escapeHtml(titleText)}</div>
          <div class="saved-project-meta">${escapeHtml(meta)}</div>
          <div class="saved-project-actions">
            <button type="button" class="primary-cta-btn" data-open-proj="${escapeHtml(proj.id)}">${escapeHtml(t('savedProjectOpenBtn'))}</button>
            <button type="button" class="mini-ghost-btn" data-del-proj="${escapeHtml(proj.id)}">${escapeHtml(t('removeBtn'))}</button>
          </div>
        </article>
      `;
    })
    .join('');

  savedProjectsList.querySelectorAll('[data-open-proj]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = loadSavedProjects().find((p) => p.id === btn.dataset.openProj);
      if (!target?.snapshot?.wordBank) return;
      try {
        const wb = validateWordBank(target.snapshot.wordBank);
        enterWorkspace(wb, target.snapshot);
      } catch (err) {
        if (startFeedback) startFeedback.textContent = err.message;
      }
    });
  });

  savedProjectsList.querySelectorAll('[data-del-proj]').forEach((btn) => {
    btn.addEventListener('click', () => {
      deleteSavedProject(btn.dataset.delProj);
      refreshSavedProjectsSection();
    });
  });
}

function applySystemUiLanguage(lang) {
  setUiLang(lang);
  uiLangButtons.forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.uiLang === lang);
  });
  applyUiTranslations();
  refreshContinueSessionCard();
  refreshSavedProjectsSection();

  // 更新程式動態文字
  if (state.coreLabelTextEl && !state.coreTitle.trim()) {
    state.coreLabelTextEl.textContent = t('corePlaceholderShort');
  }
  btnPauseDrift.textContent = state.freeDriftPaused ? t('resumeDrift') : t('pauseDrift');
  toggleNipponCardBtn.textContent = state.nipponCardEnabled ? t('onLabel') : t('offLabel');
  toggleCatPrefixBtn.textContent = state.showCategoryPrefix ? t('onLabel') : t('offLabel');
  if (toggleRingLegendBtn) toggleRingLegendBtn.textContent = state.showRingLegend ? t('onLabel') : t('offLabel');
  if (toggleAiEnabled) toggleAiEnabled.textContent = state.aiEnabled ? t('onLabel') : t('offLabel');
  if (toggleProjCallout) toggleProjCallout.textContent = state.projShowCallout ? t('onLabel') : t('offLabel');
  if (toggleProjCompact) toggleProjCompact.textContent = state.projCompact ? t('onLabel') : t('offLabel');
  syncMotionControlUI();
  setStructureMode(state.structureMode, false);
  setBgMode(state.bgMode);
  setBgmMode(state.bgmMode);
  rebuildGroupFilterTabs();
  rebuildSliderOrderDOM();
  populateAiCategorySelect();
  updateFreeAnchorBarUI();
  renderCards();
  if (guideModal && !guideModal.classList.contains('is-hidden')) {
    renderGuideModal();
  }
}

function ensureSceneInitialized() {
  if (state.sceneInitialized) return;
  loadSavedFromStorage();
  buildHimmeliCore();
  buildCosmosBackground();
  buildStarrySky();
  buildSakuraBackground();
  buildAlignmentGuide();
  initFreeLinkPool();
  createStaticLabels();
  state.sceneInitialized = true;
}

function enterWorkspace(wordBank, restoredSession = null) {
  ensureSceneInitialized();

  state.inWorkspace = true;
  startScreen.classList.add('is-hidden');
  workspaceShell.classList.remove('is-hidden');

  if (restoredSession) {
    state.structureMode = restoredSession.structureMode || '3d';
    state.bgMode = restoredSession.bgMode || 'off';
    state.nipponCardEnabled = restoredSession.nipponCardEnabled !== false;
    state.showCategoryPrefix = restoredSession.showCategoryPrefix !== false;
  }

  applyWordBank(wordBank, restoredSession);
  setCoreTitle(restoredSession ? restoredSession.coreTitle || '' : wordBank.core?.defaultTitle || '');
  setBgMode(state.bgMode);
  setNipponCardEnabled(state.nipponCardEnabled);
  setShowCategoryPrefix(state.showCategoryPrefix);
  applyRingLegendVisibility(state.showRingLegend);
  setStructureMode(state.structureMode, true);
  closeAllDockPopovers();
  combosPinned = window.innerWidth >= 1024;
  setCombosCardVisible(combosPinned);
  if (settingMaxNodesSelect) settingMaxNodesSelect.value = String(state.maxNodesPerRing);

  // 關鍵：切換至可見後立刻重算畫布長寬，避免 WebGL Canvas 停在 0x0
  requestAnimationFrame(() => {
    resizeRenderer();
    const view = getDefaultCameraView();
    camera.position.copy(view.pos);
    controls.target.copy(view.target);
    controls.update();
    stageStatus.classList.add('hidden');
  });

  if (!state.animationStarted) {
    state.animationStarted = true;
    requestAnimationFrame(animate);
  }
  persistSessionSnapshot();
}

const START_NIPPON_GLOWS = [
  '#A59ACA', '#33A6B8', '#FFB11B', '#F17C67', '#5DAC81',
  '#7DB9DE', '#E16B8C', '#CA7A2C', '#005CAF', '#B481BB',
];

function hexToRgba(hex, alpha) {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) || 165;
  const g = parseInt(clean.slice(2, 4), 16) || 154;
  const b = parseInt(clean.slice(4, 6), 16) || 202;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function randomizeStartBackdrop() {
  if (!startScreen) return;
  const idxA = Math.floor(Math.random() * START_NIPPON_GLOWS.length);
  let idxB = Math.floor(Math.random() * START_NIPPON_GLOWS.length);
  if (idxB === idxA) idxB = (idxA + 3) % START_NIPPON_GLOWS.length;
  const posAx = 16 + Math.round(Math.random() * 24);
  const posAy = 18 + Math.round(Math.random() * 26);
  const posBx = 62 + Math.round(Math.random() * 24);
  const posBy = 58 + Math.round(Math.random() * 26);
  startScreen.style.setProperty('--start-glow-a', hexToRgba(START_NIPPON_GLOWS[idxA], 0.24));
  startScreen.style.setProperty('--start-glow-b', hexToRgba(START_NIPPON_GLOWS[idxB], 0.2));
  startScreen.style.setProperty('--start-pos-a', `${posAx}% ${posAy}%`);
  startScreen.style.setProperty('--start-pos-b', `${posBx}% ${posBy}%`);
}

function showStartScreen() {
  if (state.projectorMode) exitProjectorMode(false);
  persistSessionSnapshot();
  state.inWorkspace = false;
  workspaceShell.classList.add('is-hidden');
  startScreen.classList.remove('is-hidden');
  randomizeStartBackdrop();
  refreshContinueSessionCard();
  refreshSavedProjectsSection();
}

// =============================
// 事件綁定：Start Hub & Workspace
// =============================
uiLangButtons.forEach((btn) => {
  btn.addEventListener('click', () => applySystemUiLanguage(btn.dataset.uiLang));
});

btnGoogleHook.addEventListener('click', () => {
  startFeedback.textContent = t('googleHookHint');
});

btnContinueSession.addEventListener('click', () => {
  const session = loadWorkspaceSession();
  if (!session) return;
  try {
    const wb = validateWordBank(session.wordBank);
    enterWorkspace(wb, session);
  } catch (err) {
    startFeedback.textContent = err.message;
  }
});

btnClearSession.addEventListener('click', () => {
  clearWorkspaceSession();
  refreshContinueSessionCard();
});

presetPillButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    state.selectedTemplatePreset = btn.dataset.preset || 'zh';
    presetPillButtons.forEach((b) => b.classList.toggle('is-active', b === btn));
  });
});

btnStartDefault.addEventListener('click', async () => {
  startFeedback.textContent = '';
  try {
    const wb = await loadLocalWords('./data/words.json', state.selectedTemplatePreset);
    enterWorkspace(wb, null);
  } catch (err) {
    startFeedback.textContent = err.message;
  }
});

btnStartDownloadTemplate.addEventListener('click', async () => {
  try {
    await downloadTemplateXlsx(undefined, state.selectedTemplatePreset);
  } catch (err) {
    startFeedback.textContent = err.message;
  }
});

if (btnStartDownloadCsv) {
  btnStartDownloadCsv.addEventListener('click', async () => {
    try {
      await downloadTemplateCsv(undefined, state.selectedTemplatePreset);
    } catch (err) {
      startFeedback.textContent = err.message;
    }
  });
}

startFileInput.addEventListener('change', async (event) => {
  const file = event.target.files?.[0];
  event.target.value = '';
  if (!file) return;
  startFeedback.textContent = '…';
  try {
    const wb = await uploadWordBankFile(file);
    startFeedback.textContent = '';
    openImportPicker(wb, { fromStart: true });
  } catch (err) {
    startFeedback.textContent = err.message;
  }
});

btnStartSheet.addEventListener('click', async () => {
  const url = startSheetInput.value.trim();
  startFeedback.textContent = '…';
  try {
    const wb = await loadGoogleSheetCSV(url);
    startFeedback.textContent = '';
    openImportPicker(wb, { fromStart: true });
  } catch (err) {
    startFeedback.textContent = err.message;
  }
});

btnGoHome.addEventListener('click', showStartScreen);

// Workspace 模式與設定
function setStructureMode(mode, moveCamera = true) {
  state.structureMode = mode;
  structModeButtons.forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.mode === mode);
  });
  if (btnProjectorMode) {
    btnProjectorMode.classList.toggle('is-active', Boolean(state.projectorMode));
  }
  if (projModeSelect) {
    projModeSelect.value = mode;
  }

  if (mode === 'free') {
    stageTitleEl.textContent = t('stageTitleFree');
    stageHintEl.textContent = t('stageHintFree');
  } else if (mode === 'flat') {
    stageTitleEl.textContent = t('stageTitleFlat');
    stageHintEl.textContent = t('stageHintOrbit');
  } else {
    stageTitleEl.textContent = t('stageTitle3d');
    stageHintEl.textContent = t('stageHintOrbit');
  }

  state.hoveredFreeNode = null;
  state.rings.forEach(updateRingLockUI);
  rebuildActiveRingLayout();
  if (moveCamera) transitionToDefaultView();
  persistSessionSnapshot();
}

structModeButtons.forEach((btn) => {
  if (!btn.dataset.mode) return;
  btn.addEventListener('click', () => setStructureMode(btn.dataset.mode, true));
});

function syncSpeedDisplay(speed, hitDetent = Math.abs(speed - 1.0) <= 0.01) {
  state.freeDriftSpeed = speed;
  const labelText = `${speed.toFixed(1)}x`;
  if (freeSpeedSlider) freeSpeedSlider.value = String(speed);
  if (freeSpeedValue) {
    freeSpeedValue.textContent = labelText;
    freeSpeedValue.classList.toggle('is-detent', hitDetent);
  }
  if (projSpeedSlider) projSpeedSlider.value = String(speed);
  if (projSpeedValue) {
    projSpeedValue.textContent = labelText;
    projSpeedValue.classList.toggle('is-detent', hitDetent);
  }
}

function syncMotionControlUI() {
  if (btnPauseDrift) {
    if (state.structureMode === 'free') {
      btnPauseDrift.classList.toggle('is-active', state.freeDriftPaused);
      btnPauseDrift.textContent = state.freeDriftPaused ? t('resumeDrift') : t('pauseDrift');
    } else {
      btnPauseDrift.classList.toggle('is-active', !state.orbitAnimPlaying);
      btnPauseDrift.textContent = state.orbitAnimPlaying ? t('pauseAnim') : t('playAnim');
    }
  }
  if (projPauseAnim) {
    projPauseAnim.classList.toggle('is-active', !state.projAnimate);
    projPauseAnim.textContent = state.projAnimate ? t('pauseDrift') : t('resumeDrift');
  }
}

btnPauseDrift.addEventListener('click', () => {
  if (state.structureMode === 'free') {
    state.freeDriftPaused = !state.freeDriftPaused;
    if (!state.freeDriftPaused && state.freeDriftSpeed === 0) {
      syncSpeedDisplay(1.0, true);
    }
  } else {
    state.orbitAnimPlaying = !state.orbitAnimPlaying;
    if (state.orbitAnimPlaying && state.freeDriftSpeed === 0) {
      syncSpeedDisplay(1.0, true);
    }
  }
  syncMotionControlUI();
});

if (freeSpeedSlider) {
  freeSpeedSlider.addEventListener('input', () => {
    let speed = Number(freeSpeedSlider.value);
    const hitDetent = Math.abs(speed - 1.0) <= 0.08;
    if (hitDetent) speed = 1.0;
    syncSpeedDisplay(speed, hitDetent);
    if (speed === 0) {
      if (state.structureMode === 'free') state.freeDriftPaused = true;
      else state.orbitAnimPlaying = false;
    } else if (state.structureMode === 'free') {
      state.freeDriftPaused = false;
    } else {
      state.orbitAnimPlaying = true;
    }
    syncMotionControlUI();
  });
}

btnClearAnchor.addEventListener('click', () => {
  state.lockedFreeNode = null;
  updateFreeAnchorBarUI();
  refreshAllNodeLabelTexts();
  refreshFreeConstellation(true);
});

const BG_KEY_MAP = {
  off: 'bgOff',
  nippon: 'bgNippon',
  meteor: 'bgMeteor',
  starry: 'bgStarry',
  sakura: 'bgSakura',
};

function setBgMode(mode) {
  const normalized = BG_KEY_MAP[mode] ? mode : 'off';
  state.bgMode = normalized;
  bgCurrentLabel.textContent = t(BG_KEY_MAP[normalized]);
  bgOptionButtons.forEach((btn) => btn.classList.toggle('is-active', btn.dataset.bg === normalized));
  if (settingBgSelect) settingBgSelect.value = normalized;
  if (projBgSelect) projBgSelect.value = normalized;
  updateAmbientNipponColor();
  persistSessionSnapshot();
}

btnBgMenu.addEventListener('click', (e) => {
  e.stopPropagation();
  const isOpen = bgPopover.classList.toggle('is-hidden') === false;
  btnBgMenu.setAttribute('aria-expanded', String(isOpen));
});

bgOptionButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    setBgMode(btn.dataset.bg);
    bgPopover.classList.add('is-hidden');
    btnBgMenu.setAttribute('aria-expanded', 'false');
  });
});

if (settingBgSelect) {
  settingBgSelect.addEventListener('change', () => setBgMode(settingBgSelect.value));
}

const BGM_KEY_MAP = {
  off: 'bgmOff',
  library: 'bgmLibrary',
  study: 'bgmStudy',
};

function setBgmMode(mode) {
  const normalized = BGM_KEY_MAP[mode] ? mode : 'off';
  state.bgmMode = normalized;
  if (bgmCurrentLabel) bgmCurrentLabel.textContent = t(BGM_KEY_MAP[normalized]);
  if (startBgmCurrentLabel) startBgmCurrentLabel.textContent = t(BGM_KEY_MAP[normalized]);
  bgmOptionButtons.forEach((btn) => btn.classList.toggle('is-active', btn.dataset.bgm === normalized));
  if (settingBgmSelect) settingBgmSelect.value = normalized;
  if (projBgmSelect) projBgmSelect.value = normalized;
  bgmEngine.setMode(normalized);
}

if (btnBgmMenu && bgmPopover) {
  btnBgmMenu.addEventListener('click', (e) => {
    e.stopPropagation();
    const isOpen = bgmPopover.classList.toggle('is-hidden') === false;
    btnBgmMenu.setAttribute('aria-expanded', String(isOpen));
  });
}

if (btnStartBgmMenu && startBgmPopover) {
  btnStartBgmMenu.addEventListener('click', (e) => {
    e.stopPropagation();
    const isOpen = startBgmPopover.classList.toggle('is-hidden') === false;
    btnStartBgmMenu.setAttribute('aria-expanded', String(isOpen));
  });
}

bgmOptionButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    setBgmMode(btn.dataset.bgm);
    bgmPopover?.classList.add('is-hidden');
    btnBgmMenu?.setAttribute('aria-expanded', 'false');
    startBgmPopover?.classList.add('is-hidden');
    btnStartBgmMenu?.setAttribute('aria-expanded', 'false');
  });
});

if (bgmVolumeSlider) {
  bgmVolumeSlider.addEventListener('input', () => {
    const vol = Number(bgmVolumeSlider.value);
    bgmEngine.setVolume(vol);
    if (startBgmVolumeSlider) startBgmVolumeSlider.value = String(vol);
  });
}

if (startBgmVolumeSlider) {
  startBgmVolumeSlider.addEventListener('input', () => {
    const vol = Number(startBgmVolumeSlider.value);
    bgmEngine.setVolume(vol);
    if (bgmVolumeSlider) bgmVolumeSlider.value = String(vol);
  });
}

if (settingBgmSelect) {
  settingBgmSelect.addEventListener('change', () => setBgmMode(settingBgmSelect.value));
}

if (projBgSelect) {
  projBgSelect.addEventListener('change', () => setBgMode(projBgSelect.value));
}

if (projBgmSelect) {
  projBgmSelect.addEventListener('change', () => setBgmMode(projBgmSelect.value));
}

function enterProjectorMode() {
  if (state.projectorMode) return;
  state.preProjectorStructureMode = state.structureMode;
  state.projectorMode = true;
  document.body.classList.add('is-projector-mode');
  if (projectorOverlay) {
    projectorOverlay.classList.remove('is-hidden');
    projectorOverlay.setAttribute('aria-hidden', 'false');
  }
  if (btnProjectorMode) {
    btnProjectorMode.classList.add('is-active');
  }
  if (projModeSelect) {
    projModeSelect.value = state.structureMode;
  }
  syncSpeedDisplay(state.freeDriftSpeed, Math.abs(state.freeDriftSpeed - 1.0) <= 0.01);
  setStructureMode(state.structureMode, false);
  try {
    document.documentElement.requestFullscreen?.().catch(() => {});
  } catch {
    // ignore headless/non-fullscreen restriction
  }
  requestAnimationFrame(() => {
    resizeRenderer();
    updateLabels();
  });
}

function exitProjectorMode() {
  if (!state.projectorMode) return;
  state.projectorMode = false;
  document.body.classList.remove('is-projector-mode');
  if (btnProjectorMode) {
    btnProjectorMode.classList.remove('is-active');
  }
  if (projectorOverlay) {
    projectorOverlay.classList.add('is-hidden');
    projectorOverlay.setAttribute('aria-hidden', 'true');
  }
  if (projectorSvg) projectorSvg.innerHTML = '';
  if (projectorCallouts) projectorCallouts.innerHTML = '';
  if (document.fullscreenElement) {
    try {
      document.exitFullscreen?.().catch(() => {});
    } catch {
      // ignore
    }
  }
  setStructureMode(state.structureMode, false);
  requestAnimationFrame(resizeRenderer);
}

if (btnProjectorMode) {
  btnProjectorMode.addEventListener('click', () => {
    if (state.projectorMode) exitProjectorMode();
    else enterProjectorMode();
  });
}

if (btnExitProjector) {
  btnExitProjector.addEventListener('click', () => exitProjectorMode());
}

if (projModeSelect) {
  projModeSelect.addEventListener('change', () => {
    setStructureMode(projModeSelect.value, true);
    renderProjectorCallouts();
  });
}

if (projPauseAnim) {
  projPauseAnim.addEventListener('click', () => {
    state.projAnimate = !state.projAnimate;
    if (state.projAnimate && state.freeDriftSpeed === 0) {
      syncSpeedDisplay(1.0, true);
    }
    syncMotionControlUI();
  });
}

if (projSpeedSlider) {
  projSpeedSlider.addEventListener('input', () => {
    let speed = Number(projSpeedSlider.value);
    const hitDetent = Math.abs(speed - 1.0) <= 0.08;
    if (hitDetent) speed = 1.0;
    syncSpeedDisplay(speed, hitDetent);
    state.projAnimate = speed > 0;
    syncMotionControlUI();
  });
}

if (btnProjectorSettings && projectorSettingsPopover) {
  btnProjectorSettings.addEventListener('click', (e) => {
    e.stopPropagation();
    const isOpen = projectorSettingsPopover.classList.toggle('is-hidden') === false;
    btnProjectorSettings.classList.toggle('is-open', isOpen);
    btnProjectorSettings.setAttribute('aria-expanded', String(isOpen));
  });
}

if (toggleProjCallout) {
  toggleProjCallout.addEventListener('click', () => {
    state.projShowCallout = !state.projShowCallout;
    toggleProjCallout.classList.toggle('is-on', state.projShowCallout);
    toggleProjCallout.textContent = state.projShowCallout ? t('onLabel') : t('offLabel');
    toggleProjCallout.setAttribute('aria-pressed', String(state.projShowCallout));
    renderProjectorCallouts();
  });
}

if (toggleProjCompact) {
  toggleProjCompact.addEventListener('click', () => {
    state.projCompact = !state.projCompact;
    toggleProjCompact.classList.toggle('is-on', state.projCompact);
    toggleProjCompact.textContent = state.projCompact ? t('onLabel') : t('offLabel');
    toggleProjCompact.setAttribute('aria-pressed', String(state.projCompact));
    renderProjectorCallouts();
  });
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (nodeContextMenuEl && !nodeContextMenuEl.classList.contains('is-hidden')) {
      closeNodeContextMenu();
    } else if (orbitQuickAddEl && !orbitQuickAddEl.classList.contains('is-hidden')) {
      closeOrbitQuickAdd();
    } else if (guideModal && !guideModal.classList.contains('is-hidden')) {
      closeGuideModal();
    } else if (importPickerModal && !importPickerModal.classList.contains('is-hidden')) {
      closeImportPicker();
    } else if (state.projectorMode) {
      exitProjectorMode(true);
    } else {
      closeAllDockPopovers();
    }
  }
});

document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement && state.projectorMode) {
    exitProjectorMode(true);
  }
});

function buildTailoredPromptText() {
  const uiLang = getUiLang();
  const topic = state.coreTitle.trim() || t('corePlaceholderShort');
  const purpose = purposeSelect?.value || state.creativePurpose || 'general';
  const purposeLabel = purposeSelect?.options[purposeSelect.selectedIndex]?.textContent || purpose;
  const liveList = state.structureMode === 'free' ? getFreeLiveCombos() : getOrbitLiveCombos();
  const activeCombo =
    (state.activeTab === 'saved' && state.savedCombos[0]) || liveList[0] || state.savedCombos[0];
  const kwLines = activeCombo
    ? activeCombo.selections.map((s) => {
        const ringRef = s.ringId ? findRingById(s.ringId)?.config : null;
        return `- ${getLocalizedRingLabel(ringRef || s.ringName, uiLang)}: ${formatItemByLangs(s.item, state.activeLangs, ' / ')}`;
      })
    : [];

  const directionMap = {
    general: '請結合以下主題與跨界靈感詞，發想 2 個獨特且具畫面張力的核心概念，列出亮點與可延伸要素。',
    illustration: '請以「繪畫／插畫創作」為導向，將以下靈感化為 2 套完整構圖提案（主體姿態、環境景深、光源配色、筆觸材質），並附一段英文 AI 生圖 Prompt。',
    story: '請以「故事／世界觀寫作」為導向，設計 2 個短篇開場設定（關鍵衝突、場景氛圍、核心意象物件、敘事懸念）。',
    product: '請以「產品／工業器物設計」為導向，發想 2 個具體方案（核心機能、材質工藝、機構操作手感與使用情境）。',
    planning: '請以「創意企劃／影音互動腳本」為導向，整理 2 個主題企劃方向（Hook 開場、互動流程、視覺風格與受眾體驗）。',
  };

  return [
    `【創作主題】${topic}`,
    `【創作目的】${purposeLabel}`,
    '【靈感關鍵字組合】',
    ...kwLines,
    '',
    directionMap[purpose] || directionMap.general,
  ].join('\n');
}

if (purposeSelect) {
  purposeSelect.addEventListener('change', () => {
    state.creativePurpose = purposeSelect.value;
  });
}

if (btnCopyPrompt) {
  btnCopyPrompt.addEventListener('click', async () => {
    const promptText = buildTailoredPromptText();
    try {
      await navigator.clipboard.writeText(promptText);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = promptText;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    btnCopyPrompt.textContent = t('copiedPromptBtn');
    setTimeout(() => {
      btnCopyPrompt.textContent = t('copyPromptBtn');
    }, 1500);
  });
}

document.addEventListener('click', (e) => {
  if (!e.target.closest('.bg-dropdown-wrap')) {
    bgPopover.classList.add('is-hidden');
    btnBgMenu.setAttribute('aria-expanded', 'false');
  }
  if (bgmPopover && btnBgmMenu && !e.target.closest('.bgm-dropdown-wrap')) {
    bgmPopover.classList.add('is-hidden');
    btnBgmMenu.setAttribute('aria-expanded', 'false');
  }
  if (startBgmPopover && btnStartBgmMenu && !e.target.closest('.start-bgm-wrap')) {
    startBgmPopover.classList.add('is-hidden');
    btnStartBgmMenu.setAttribute('aria-expanded', 'false');
  }
  if (projectorSettingsPopover && btnProjectorSettings && !e.target.closest('.projector-controls-cluster')) {
    projectorSettingsPopover.classList.add('is-hidden');
    btnProjectorSettings.classList.remove('is-open');
    btnProjectorSettings.setAttribute('aria-expanded', 'false');
  }
  if (
    nodeContextMenuEl &&
    !nodeContextMenuEl.classList.contains('is-hidden') &&
    !e.target.closest('#node-context-menu')
  ) {
    closeNodeContextMenu();
  }
  if (!e.target.closest('.hud-top-dock') && !e.target.closest('#orbit-quick-add')) {
    closeAllDockPopovers();
  }
  if (
    orbitQuickAddEl &&
    !orbitQuickAddEl.classList.contains('is-hidden') &&
    !e.target.closest('#orbit-quick-add') &&
    !e.target.closest('.orbit-quick-add-btn')
  ) {
    closeOrbitQuickAdd();
  }
  if (
    window.innerWidth < 1024 &&
    floatingCombosCard &&
    !floatingCombosCard.classList.contains('is-hidden') &&
    !e.target.closest('#floating-combos-card') &&
    !e.target.closest('#dock-wrap-combos')
  ) {
    setCombosCardVisible(false);
  }
});

freeLinkButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    state.freeLinkMode = btn.dataset.linkMode === 'self' ? 'self' : 'cross';
    freeLinkButtons.forEach((b) => b.classList.toggle('is-active', b === btn));
    refreshFreeConstellation(true);
  });
});

// Top Icon Dock controller (hover preview on pointer devices + click pin/toggle on all screens)
const DOCK_POPOVERS = {
  topic: { wrap: dockWrapTopic, btn: btnDockTopic, panel: dockPanelTopic },
  orbits: { wrap: dockWrapOrbits, btn: btnDockOrbits, panel: dockPanelOrbits },
  settings: { wrap: dockWrapSettings, btn: btnToggleSettings, panel: settingsDrawer },
};
let pinnedDockKey = null;
let dockCloseTimer = null;
const supportsHoverPointer =
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(hover: hover) and (pointer: fine)').matches;

function closeAllDockPopovers(exceptKey = null) {
  if (dockCloseTimer) {
    clearTimeout(dockCloseTimer);
    dockCloseTimer = null;
  }
  Object.entries(DOCK_POPOVERS).forEach(([key, entry]) => {
    if (key === exceptKey) return;
    entry.panel?.classList.add('is-hidden');
    entry.btn?.classList.remove('is-open');
    entry.btn?.setAttribute('aria-expanded', 'false');
  });
  if (!exceptKey) pinnedDockKey = null;
  else if (pinnedDockKey && pinnedDockKey !== exceptKey) pinnedDockKey = null;
}

function openDockPopover(key, pin = false) {
  const entry = DOCK_POPOVERS[key];
  if (!entry || !entry.panel || !entry.btn) return;
  if (dockCloseTimer) {
    clearTimeout(dockCloseTimer);
    dockCloseTimer = null;
  }
  closeAllDockPopovers(key);
  entry.panel.classList.remove('is-hidden');
  entry.btn.classList.add('is-open');
  entry.btn.setAttribute('aria-expanded', 'true');
  if (pin) pinnedDockKey = key;
}

Object.entries(DOCK_POPOVERS).forEach(([key, entry]) => {
  if (!entry.btn || !entry.panel || !entry.wrap) return;
  entry.btn.addEventListener('click', (e) => {
    e.stopPropagation();
    const isCurrentlyOpen = !entry.panel.classList.contains('is-hidden');
    if (isCurrentlyOpen && pinnedDockKey === key) {
      closeAllDockPopovers();
    } else {
      openDockPopover(key, true);
    }
  });
  if (supportsHoverPointer) {
    entry.wrap.addEventListener('mouseenter', () => {
      if (dockCloseTimer) {
        clearTimeout(dockCloseTimer);
        dockCloseTimer = null;
      }
      if (!pinnedDockKey || pinnedDockKey === key) {
        openDockPopover(key, pinnedDockKey === key);
      }
    });
    entry.wrap.addEventListener('mouseleave', () => {
      if (pinnedDockKey === key) return;
      dockCloseTimer = setTimeout(() => {
        const activeEl = document.activeElement;
        if (activeEl && entry.panel.contains(activeEl)) return;
        entry.panel.classList.add('is-hidden');
        entry.btn.classList.remove('is-open');
        entry.btn.setAttribute('aria-expanded', 'false');
      }, 240);
    });
  }
});

let combosPinned = window.innerWidth >= 1024;
let combosCloseTimer = null;

function setCombosCardVisible(visible) {
  if (!floatingCombosCard) return;
  if (combosCloseTimer) {
    clearTimeout(combosCloseTimer);
    combosCloseTimer = null;
  }
  floatingCombosCard.classList.toggle('is-hidden', !visible);
  if (btnDockCombos) {
    btnDockCombos.classList.toggle('is-active', visible);
    btnDockCombos.classList.toggle('is-open', visible && combosPinned);
    btnDockCombos.setAttribute('aria-expanded', String(visible));
  }
}

if (btnDockCombos) {
  btnDockCombos.addEventListener('click', (e) => {
    e.stopPropagation();
    const currentlyHidden = floatingCombosCard?.classList.contains('is-hidden');
    if (!currentlyHidden && combosPinned) {
      combosPinned = false;
      setCombosCardVisible(false);
    } else {
      combosPinned = true;
      if (window.innerWidth < 1024) closeAllDockPopovers();
      setCombosCardVisible(true);
    }
  });
}

if (supportsHoverPointer && dockWrapCombos && floatingCombosCard) {
  const showCombosOnHover = () => {
    if (combosCloseTimer) {
      clearTimeout(combosCloseTimer);
      combosCloseTimer = null;
    }
    if (!pinnedDockKey) closeAllDockPopovers();
    setCombosCardVisible(true);
  };
  const scheduleHideCombos = () => {
    if (combosPinned) return;
    if (combosCloseTimer) clearTimeout(combosCloseTimer);
    combosCloseTimer = setTimeout(() => {
      if (combosPinned) return;
      if (dockWrapCombos.matches(':hover') || floatingCombosCard.matches(':hover')) return;
      setCombosCardVisible(false);
    }, 240);
  };
  dockWrapCombos.addEventListener('mouseenter', showCombosOnHover);
  floatingCombosCard.addEventListener('mouseenter', showCombosOnHover);
  dockWrapCombos.addEventListener('mouseleave', scheduleHideCombos);
  floatingCombosCard.addEventListener('mouseleave', scheduleHideCombos);
}

if (btnCloseCombosPanel) {
  btnCloseCombosPanel.addEventListener('click', () => {
    combosPinned = false;
    setCombosCardVisible(false);
  });
}

function applyRingLegendVisibility(show) {
  state.showRingLegend = Boolean(show);
  try {
    localStorage.setItem(STORAGE_SHOW_LEGEND_KEY, state.showRingLegend ? '1' : '0');
  } catch {
    // ignore storage errors
  }
  if (ringLegendEl) {
    ringLegendEl.classList.toggle('is-hidden', !state.showRingLegend);
  }
  if (toggleRingLegendBtn) {
    toggleRingLegendBtn.classList.toggle('is-on', state.showRingLegend);
    toggleRingLegendBtn.textContent = state.showRingLegend ? t('onLabel') : t('offLabel');
    toggleRingLegendBtn.setAttribute('aria-pressed', String(state.showRingLegend));
  }
}

if (toggleRingLegendBtn) {
  toggleRingLegendBtn.addEventListener('click', () => applyRingLegendVisibility(!state.showRingLegend));
}

function setNipponCardEnabled(enabled) {
  state.nipponCardEnabled = enabled;
  toggleNipponCardBtn.classList.toggle('is-on', enabled);
  toggleNipponCardBtn.textContent = enabled ? t('onLabel') : t('offLabel');
  toggleNipponCardBtn.setAttribute('aria-pressed', String(enabled));
  updateAmbientNipponColor();
  renderCards();
  persistSessionSnapshot();
}

toggleNipponCardBtn.addEventListener('click', () => setNipponCardEnabled(!state.nipponCardEnabled));

function setShowCategoryPrefix(show) {
  state.showCategoryPrefix = show;
  toggleCatPrefixBtn.classList.toggle('is-on', show);
  toggleCatPrefixBtn.textContent = show ? t('onLabel') : t('offLabel');
  toggleCatPrefixBtn.setAttribute('aria-pressed', String(show));
  btnQuickPrefix.classList.toggle('is-active', show);
  renderCards();
  persistSessionSnapshot();
}

toggleCatPrefixBtn.addEventListener('click', () => setShowCategoryPrefix(!state.showCategoryPrefix));
btnQuickPrefix.addEventListener('click', () => setShowCategoryPrefix(!state.showCategoryPrefix));

coreTitleInput.addEventListener('input', (event) => setCoreTitle(event.target.value));
btnClearCore.addEventListener('click', () => {
  setCoreTitle('');
  coreTitleInput.focus();
});

tabLiveBtn.addEventListener('click', () => {
  state.activeTab = 'live';
  tabLiveBtn.classList.add('is-active');
  tabSavedBtn.classList.remove('is-active');
  renderCards();
});

tabSavedBtn.addEventListener('click', () => {
  state.activeTab = 'saved';
  tabSavedBtn.classList.add('is-active');
  tabLiveBtn.classList.remove('is-active');
  renderCards();
});

if (limitSelect) {
  limitSelect.addEventListener('change', () => {
    state.cardLimit = Math.max(1, Math.min(6, Number(limitSelect.value) || 3));
    renderCards();
  });
}

if (settingMaxNodesSelect) {
  settingMaxNodesSelect.value = String(state.maxNodesPerRing);
  settingMaxNodesSelect.addEventListener('change', () => {
    const nextMax = Number(settingMaxNodesSelect.value);
    state.maxNodesPerRing = [8, 12, 15].includes(nextMax) ? nextMax : 12;
    try {
      localStorage.setItem(STORAGE_MAX_NODES_KEY, String(state.maxNodesPerRing));
    } catch {
      // ignore
    }
    if (state.wordBank) {
      applyWordBank(state.wordBank, loadWorkspaceSession());
      persistSessionSnapshot();
    }
  });
}

btnShuffleOrder.addEventListener('click', shuffleUnlockedRingOrder);
btnSpin.addEventListener('click', handleSpinAction);
if (btnDockSpin) btnDockSpin.addEventListener('click', handleSpinAction);
btnExportMd.addEventListener('click', exportNotesToMarkdown);
btnResetView.addEventListener('click', transitionToDefaultView);

// AI 詞庫擴充（BYOK 整合於設定區）與顯式儲存 Key
function setAiEnabled(enabled) {
  state.aiEnabled = Boolean(enabled);
  if (toggleAiEnabled) {
    toggleAiEnabled.classList.toggle('is-on', state.aiEnabled);
    toggleAiEnabled.textContent = state.aiEnabled ? t('onLabel') : t('offLabel');
    toggleAiEnabled.setAttribute('aria-pressed', String(state.aiEnabled));
  }
  if (aiSettingsPanel) {
    aiSettingsPanel.classList.toggle('is-hidden', !state.aiEnabled);
  }
  try {
    localStorage.setItem(STORAGE_AI_ENABLED_KEY, state.aiEnabled ? '1' : '0');
  } catch {
    // ignore
  }
}

try {
  const savedAiEnabled = localStorage.getItem(STORAGE_AI_ENABLED_KEY) === '1';
  setAiEnabled(savedAiEnabled);
  const savedAiKey = localStorage.getItem(STORAGE_AI_KEY);
  if (savedAiKey) {
    aiKeyInput.value = savedAiKey;
    aiRememberKey.checked = true;
  }
} catch {
  // ignore
}

if (toggleAiEnabled) {
  toggleAiEnabled.addEventListener('click', () => setAiEnabled(!state.aiEnabled));
}

if (btnSaveAiKey) {
  btnSaveAiKey.addEventListener('click', () => {
    const keyVal = aiKeyInput.value.trim();
    try {
      if (keyVal) {
        localStorage.setItem(STORAGE_AI_KEY, keyVal);
        aiRememberKey.checked = true;
        if (aiFeedback) aiFeedback.textContent = t('aiKeySavedMsg');
      } else {
        localStorage.removeItem(STORAGE_AI_KEY);
        aiRememberKey.checked = false;
        if (aiFeedback) aiFeedback.textContent = '';
      }
    } catch {
      // ignore
    }
  });
}

aiRememberKey.addEventListener('change', () => {
  try {
    if (aiRememberKey.checked && aiKeyInput.value.trim()) {
      localStorage.setItem(STORAGE_AI_KEY, aiKeyInput.value.trim());
    } else if (!aiRememberKey.checked) {
      localStorage.removeItem(STORAGE_AI_KEY);
    }
  } catch {
    // ignore
  }
});

aiTargetCategory.addEventListener('change', () => {
  aiNewCategoryInput.classList.toggle('is-hidden', aiTargetCategory.value !== '__NEW__');
});

btnAiExpand.addEventListener('click', async () => {
  const apiKey = aiKeyInput.value.trim();
  if (aiRememberKey.checked && apiKey) {
    try {
      localStorage.setItem(STORAGE_AI_KEY, apiKey);
    } catch {
      // ignore
    }
  }

  const targetVal = aiTargetCategory.value;
  const isNew = targetVal === '__NEW__';
  const targetRing = isNew ? null : state.wordBank.rings.find((r) => r.config?.id === targetVal || r.id === targetVal);
  const categoryName = isNew
    ? aiNewCategoryInput.value.trim() || 'AI 靈感軌道'
    : targetRing?.name || '新靈感';

  btnAiExpand.disabled = true;
  aiFeedback.textContent = t('aiGenerating');

  try {
    const newItems = await expandCategoryWithAI({
      apiKey,
      categoryName,
      existingItems: targetRing?.items || [],
      languages: state.wordBank.languages,
      prompt: aiPromptInput.value.trim(),
      count: Number(aiCountSelect.value) || 6,
    });

    if (isNew) {
      const idx = state.wordBank.rings.length;
      const paletteColors = ['#A59ACA', '#33A6B8', '#FFB11B', '#F17C67', '#5DAC81', '#7DB9DE', '#E16B8C'];
      state.wordBank.rings.push({
        id: `ai-ring-${Date.now()}`,
        name: categoryName,
        shortName: categoryName,
        group: 'AI 擴充',
        color: paletteColors[idx % paletteColors.length],
        radius: 4.2 + idx * 1.65,
        tiltDeg: ACTIVE_TILT_PRESETS[idx % ACTIVE_TILT_PRESETS.length],
        enabledByDefault: true,
        items: newItems,
      });
    } else if (targetRing) {
      targetRing.items.push(...newItems);
    }

    const prevSession = loadWorkspaceSession();
    applyWordBank(state.wordBank, prevSession);
    aiFeedback.textContent = t('aiSuccess', { count: newItems.length, cat: categoryName });
    persistSessionSnapshot();
  } catch (err) {
    aiFeedback.textContent = err.message;
  } finally {
    btnAiExpand.disabled = false;
  }
});

async function handleExportCurrentXlsx(prefix = 'idea-orbit-wordbank') {
  if (!state.wordBank) return;
  try {
    await exportWordBankXlsx(state.wordBank, prefix);
  } catch (err) {
    if (csvFeedback) csvFeedback.textContent = err.message;
  }
}

if (btnOpenIoModal && ioModal) {
  btnOpenIoModal.addEventListener('click', () => ioModal.classList.remove('is-hidden'));
}
if (btnCloseIoModal && ioModal) {
  btnCloseIoModal.addEventListener('click', () => ioModal.classList.add('is-hidden'));
}
if (ioModal) {
  ioModal.addEventListener('click', (e) => {
    if (e.target === ioModal) ioModal.classList.add('is-hidden');
  });
}

if (btnExportXlsx) btnExportXlsx.addEventListener('click', () => handleExportCurrentXlsx('idea-orbit-wordbank'));
if (btnExportCsv) {
  btnExportCsv.addEventListener('click', async () => {
    if (!state.wordBank) return;
    try {
      await exportWordBankCsv(state.wordBank);
    } catch (err) {
      if (csvFeedback) csvFeedback.textContent = err.message;
    }
  });
}
if (btnDownloadTemplate) {
  btnDownloadTemplate.addEventListener('click', async () => {
    try {
      await downloadTemplateXlsx(undefined, state.selectedTemplatePreset);
    } catch (err) {
      if (csvFeedback) csvFeedback.textContent = err.message;
    }
  });
}
if (btnDownloadTemplateCsv) {
  btnDownloadTemplateCsv.addEventListener('click', async () => {
    try {
      await downloadTemplateCsv(undefined, state.selectedTemplatePreset);
    } catch (err) {
      if (csvFeedback) csvFeedback.textContent = err.message;
    }
  });
}

function setImportMode(mode) {
  state.importMode = mode === 'merge' ? 'merge' : 'replace';
  if (importModeReplaceBtn) importModeReplaceBtn.classList.toggle('is-active', state.importMode === 'replace');
  if (importModeMergeBtn) importModeMergeBtn.classList.toggle('is-active', state.importMode === 'merge');
}

if (importModeReplaceBtn) importModeReplaceBtn.addEventListener('click', () => setImportMode('replace'));
if (importModeMergeBtn) importModeMergeBtn.addEventListener('click', () => setImportMode('merge'));

workspaceFileInput.addEventListener('change', async (event) => {
  const file = event.target.files?.[0];
  event.target.value = '';
  if (!file) return;
  csvFeedback.textContent = '…';
  try {
    const wb = await uploadWordBankFile(file);
    csvFeedback.textContent = '';
    openImportPicker(wb, { fromStart: false });
  } catch (err) {
    csvFeedback.textContent = err.message;
  }
});

btnLoadCsv.addEventListener('click', async () => {
  const url = csvUrlInput.value.trim();
  csvFeedback.textContent = '…';
  try {
    const wb = await loadGoogleSheetCSV(url);
    csvFeedback.textContent = '';
    openImportPicker(wb, { fromStart: false });
  } catch (err) {
    csvFeedback.textContent = err.message;
  }
});

btnResetWords.addEventListener('click', async () => {
  csvUrlInput.value = '';
  const wb = await loadLocalWords('./data/words.json', state.selectedTemplatePreset);
  applyWordBank(wb, null);
  csvFeedback.textContent = t('csvGuide');
  persistSessionSnapshot();
});

controls.addEventListener('start', () => {
  state.cameraTransition = null;
});

// =============================
// 主動畫迴圈
// =============================
const clock = new THREE.Clock();
const _freeTargetWorld = new THREE.Vector3();
const _freeTargetLocal = new THREE.Vector3();

function animate(now) {
  requestAnimationFrame(animate);
  if (!state.inWorkspace) return;

  const delta = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.getElapsedTime();

  state.currentAmbientColor.lerp(state.targetAmbientColor, Math.min(1, delta * 2.5));
  rimLight.color.copy(state.currentAmbientColor);

  himmeliGroup.rotation.y += delta * 0.2;
  himmeliGroup.rotation.x = Math.sin(elapsed * 0.35) * 0.12;
  himmeliOuterStar.rotation.y -= delta * 0.15;
  himmeliOuterStar.rotation.z += delta * 0.09;

  updateNipponSwatches(elapsed, delta);
  updateCosmosBackground(delta);
  updateStarrySky(delta, elapsed);
  updateSakuraBackground(delta, elapsed);

  const isFree = state.structureMode === 'free';
  const freePlaying = state.projectorMode ? state.projAnimate : !state.freeDriftPaused;
  if (isFree && freePlaying) {
    state.freeDriftTime += delta * state.freeDriftSpeed;
  }

  let anyRingAnimating = false;
  state.rings.forEach((ring, rIdx) => {
    if (!ring.enabled) return;

    ring.tiltGroup.rotation.z +=
      (ring.targetTiltRad - ring.tiltGroup.rotation.z) * Math.min(1, delta * 6.5);

    if (!isFree && ring.animation) {
      anyRingAnimating = true;
      const tNorm = Math.min(1, (now - ring.animation.startTime) / ring.animation.duration);
      const eased = ring.animation.easing(tNorm);
      ring.spinGroup.rotation.y =
        ring.animation.startAngle + (ring.animation.endAngle - ring.animation.startAngle) * eased;
      syncSliderForRing(ring);
      if (tNorm >= 1) {
        ring.spinGroup.rotation.y = ring.animation.endAngle;
        ring.animation = null;
        syncSliderForRing(ring);
      }
    } else if (!isFree && !ring.locked) {
      const shouldAutoOrbit = state.projectorMode
        ? state.projAnimate && state.freeDriftSpeed > 0
        : state.orbitAnimPlaying && state.freeDriftSpeed > 0;
      if (shouldAutoOrbit) {
        const dir = rIdx % 2 === 0 ? 1 : -1;
        const baseSpeed = 0.08 + (rIdx % 4) * 0.032;
        ring.spinGroup.rotation.y += delta * dir * baseSpeed * state.freeDriftSpeed;
        syncSliderForRing(ring);
      }
    }

    ring.tiltGroup.updateMatrixWorld(true);
    ring.nodes.forEach((node, nIdx) => {
      if (isFree) {
        const d = node.drift;
        const ft = state.freeDriftTime;
        const theta = d.theta0 + ft * d.speedTheta;
        const phi = 0.55 + Math.sin(d.phi0 + ft * d.speedPhi) * 0.85 + 0.95;
        const r = d.radius + Math.sin(ft * d.radFreq + d.phase) * d.radAmp;
        _freeTargetWorld.set(
          r * Math.sin(phi) * Math.cos(theta),
          r * Math.cos(phi) * 0.78,
          r * Math.sin(phi) * Math.sin(theta)
        );
        _freeTargetLocal.copy(_freeTargetWorld);
        ring.spinGroup.worldToLocal(_freeTargetLocal);
        node.mesh.position.lerp(_freeTargetLocal, Math.min(1, delta * 4.5));
        node.haloMesh.position.copy(node.mesh.position);
      } else {
        node.mesh.position.lerp(node.orbitTargetLocal, Math.min(1, delta * 7.5));
        node.haloMesh.position.copy(node.mesh.position);
      }

      const isFreeAnchor = isFree && node.labelEl.classList.contains('is-free-anchor');
      const isHighlighted = isFree
        ? state.activeFreeMembers.has(`${ring.config.id}:${nIdx}`)
        : nIdx === ring.alignedIndex;

      const targetScale = isFreeAnchor ? 1.62 : isHighlighted ? 1.42 : 1.0;
      node.currentScale += (targetScale - node.currentScale) * Math.min(1, delta * 12);
      node.mesh.scale.setScalar(node.currentScale);

      const targetEmissive = isFreeAnchor ? 1.55 : isHighlighted ? 1.15 : 0.32;
      node.mesh.material.emissiveIntensity +=
        (targetEmissive - node.mesh.material.emissiveIntensity) * Math.min(1, delta * 10);

      const targetHaloOpacity = isHighlighted ? 0.8 + Math.sin(elapsed * 4.5) * 0.16 : 0.0;
      node.haloMesh.material.opacity +=
        (targetHaloOpacity - node.haloMesh.material.opacity) * Math.min(1, delta * 10);
      node.haloMesh.material.color.setHex(isFreeAnchor ? 0xfde68a : 0xffffff);
      const haloScale = isFreeAnchor ? 1.32 + Math.sin(elapsed * 4) * 0.12 : isHighlighted ? 1.12 : 0.75;
      node.haloMesh.scale.setScalar(haloScale);
    });
  });

  if (state.isSpinning && !anyRingAnimating) {
    state.isSpinning = false;
    btnSpin.classList.remove('is-spinning');
  }

  if (state.cameraTransition) {
    const tr = state.cameraTransition;
    const tNorm = Math.min(1, (now - tr.startTime) / tr.duration);
    const eased = easeOutCubic(tNorm);
    camera.position.lerpVectors(tr.startPos, tr.endPos, eased);
    controls.target.lerpVectors(tr.startTarget, tr.endTarget, eased);
    if (tNorm >= 1) state.cameraTransition = null;
  }

  if (isFree) {
    updateFreeConstellationVisuals(elapsed);
  } else {
    detectAlignedNodes();
  }
  updatePrimaryBeam(elapsed);
  controls.update();
  renderer.render(scene, camera);
  updateLabels();
}

// =============================
// 試算表彈窗（Spreadsheet Grid Viewer & Editor — Full CRUD）
// =============================
function openSheetModal() {
  if (!state.wordBank) return;
  state.sheetDraft = JSON.parse(JSON.stringify(state.wordBank));
  const groups = getSheetGroupsFromDraft();
  state.activeSheetTab = groups[0] || '__LANG__';
  state.sheetSearchQuery = '';
  if (sheetSearchInput) sheetSearchInput.value = '';
  sheetModalFeedback.textContent = '';
  renderSheetModal();
  sheetModal.classList.remove('is-hidden');
}

function closeSheetModal() {
  sheetModal.classList.add('is-hidden');
}

function getSheetGroupsFromDraft() {
  const groups = [];
  const seen = new Set();
  (state.sheetDraft?.rings || []).forEach((r) => {
    const g = r.group || '核心維度';
    if (!seen.has(g)) {
      seen.add(g);
      groups.push(g);
    }
  });
  return groups;
}

function insertSheetRowAt(insertIdx = null, focusCol = 0) {
  if (!state.sheetDraft) return;
  if (state.activeSheetTab === '__LANG__') {
    const langs = state.sheetDraft.languages;
    const pos = insertIdx === null ? langs.length : Math.min(Math.max(0, insertIdx), langs.length);
    langs.splice(pos, 0, { code: 'NEW', label: 'New', defaultOn: false });
    renderSheetModal();
    const targetInput = sheetGridTable.querySelector(`input[data-lang-row="${pos}"]`);
    targetInput?.focus();
    return;
  }

  const groupRings = state.sheetDraft.rings.filter((r) => (r.group || '核心維度') === state.activeSheetTab);
  const langCodes = (state.sheetDraft.languages || []).map((l) => l.code);
  const maxRows = Math.max(1, ...groupRings.map((r) => r.items.length));
  const pos = insertIdx === null ? maxRows : Math.min(Math.max(0, insertIdx), maxRows);
  const blankTexts = Object.fromEntries(langCodes.map((c) => [c, '']));

  groupRings.forEach((r, idx) => {
    while (r.items.length < pos) {
      r.items.push({ id: `pad-${Date.now()}-${idx}-${r.items.length}`, texts: { ...blankTexts } });
    }
    r.items.splice(pos, 0, { id: `add-${Date.now()}-${idx}`, texts: { ...blankTexts } });
  });
  renderSheetModal();
  const focusInput =
    sheetGridTable.querySelector(`input[data-row="${pos}"][data-col="${focusCol}"]`) ||
    sheetGridTable.querySelector(`input[data-row="${pos}"]`);
  focusInput?.focus();
}

function deleteSheetRowAt(rowIdx) {
  if (!state.sheetDraft) return;
  if (state.activeSheetTab === '__LANG__') {
    if ((state.sheetDraft.languages || []).length <= 1) return;
    state.sheetDraft.languages.splice(rowIdx, 1);
    renderSheetModal();
    return;
  }
  const groupRings = state.sheetDraft.rings.filter((r) => (r.group || '核心維度') === state.activeSheetTab);
  groupRings.forEach((r) => {
    if (rowIdx >= 0 && rowIdx < r.items.length) {
      r.items.splice(rowIdx, 1);
    }
  });
  renderSheetModal();
}

function addSheetColumn() {
  if (!state.sheetDraft) return;
  const groups = getSheetGroupsFromDraft();
  if (state.activeSheetTab === '__LANG__' || !groups.includes(state.activeSheetTab)) {
    state.activeSheetTab = groups[0] || '詞庫';
  }
  const idx = state.sheetDraft.rings.length;
  const langCodes = (state.sheetDraft.languages || []).map((l) => l.code);
  const blankTexts = Object.fromEntries(langCodes.map((c, i) => [c, i === 0 ? '' : '']));
  const baseName = `${t('sheetNewColName')} ${idx + 1}`;
  const paletteColors = ['#A59ACA', '#33A6B8', '#FFB11B', '#F17C67', '#5DAC81', '#7DB9DE', '#E16B8C', '#CA7A2C'];
  state.sheetDraft.rings.push({
    id: `col-${Date.now()}-${idx}`,
    name: baseName,
    shortName: baseName,
    group: state.activeSheetTab,
    color: paletteColors[idx % paletteColors.length],
    radius: 4.2 + idx * 1.65,
    tiltDeg: ACTIVE_TILT_PRESETS[idx % ACTIVE_TILT_PRESETS.length],
    enabledByDefault: idx < 8,
    items: [{ id: `new-it-${Date.now()}`, texts: blankTexts }],
  });
  renderSheetModal();
  const colInputs = sheetGridTable.querySelectorAll('.sheet-col-name-input');
  const lastCol = colInputs[colInputs.length - 1];
  lastCol?.focus();
  lastCol?.select();
}

function renderSheetModal() {
  if (!state.sheetDraft) return;
  const groups = getSheetGroupsFromDraft();
  const isMultiLang = (state.sheetDraft.languages || []).length > 1;
  if (!isMultiLang && state.activeSheetTab === '__LANG__') {
    state.activeSheetTab = groups[0] || '詞庫';
  }

  sheetModalTabs.innerHTML = '';
  const allTabs = groups.map((g) => ({ id: g, label: g }));
  if (isMultiLang) {
    allTabs.push({ id: '__LANG__', label: `_Languages (${t('sheetLangTab')})` });
  }
  allTabs.forEach((tab) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `sheet-tab-btn ${state.activeSheetTab === tab.id ? 'is-active' : ''}`;
    btn.textContent = tab.label;
    btn.addEventListener('click', () => {
      state.activeSheetTab = tab.id;
      renderSheetModal();
    });
    sheetModalTabs.appendChild(btn);
  });

  if (state.activeSheetTab === '__LANG__') {
    const langs = state.sheetDraft.languages || [];
    let html = '<thead><tr><th class="row-num-col">#</th><th>Code</th><th>Label</th><th>DefaultOn</th></tr></thead><tbody>';
    langs.forEach((lang, rIdx) => {
      html += `<tr data-row-idx="${rIdx}">
        <td class="row-num-col"><span>${rIdx + 1}</span>${langs.length > 1 ? `<button type="button" class="sheet-row-del-btn" data-del-row="${rIdx}" title="${escapeHtml(t('sheetDeleteRowTitle'))}">🗑</button>` : ''}</td>
        <td><input class="sheet-cell-input" data-lang-row="${rIdx}" data-field="code" value="${escapeHtml(lang.code)}" /></td>
        <td><input class="sheet-cell-input" data-lang-row="${rIdx}" data-field="label" value="${escapeHtml(lang.label)}" /></td>
        <td><input class="sheet-cell-input" data-lang-row="${rIdx}" data-field="defaultOn" value="${lang.defaultOn ? 'TRUE' : 'FALSE'}" /></td>
      </tr>`;
    });
    html += `<tr class="sheet-add-ghost-row"><td colspan="4">${escapeHtml(t('sheetDblClickHint'))}</td></tr>`;
    html += '</tbody>';
    sheetGridTable.innerHTML = html;

    sheetGridTable.querySelectorAll('.sheet-cell-input').forEach((inp) => {
      inp.addEventListener('input', () => {
        const idx = Number(inp.dataset.langRow);
        const field = inp.dataset.field;
        if (field === 'defaultOn') {
          state.sheetDraft.languages[idx].defaultOn = inp.value.trim().toUpperCase() === 'TRUE';
        } else if (field === 'code') {
          state.sheetDraft.languages[idx].code = inp.value.trim().toUpperCase();
        } else {
          state.sheetDraft.languages[idx].label = inp.value.trim();
        }
      });
    });
    sheetGridTable.querySelectorAll('.sheet-row-del-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        deleteSheetRowAt(Number(btn.dataset.delRow));
      });
    });
    sheetGridTable.querySelectorAll('tbody tr[data-row-idx]').forEach((tr) => {
      tr.addEventListener('dblclick', () => insertSheetRowAt(Number(tr.dataset.rowIdx) + 1));
    });
    sheetGridTable.querySelector('.sheet-add-ghost-row')?.addEventListener('dblclick', () => insertSheetRowAt(null));
    return;
  }

  // 分類表格
  const groupRings = state.sheetDraft.rings.filter((r) => (r.group || '核心維度') === state.activeSheetTab);
  const langCodes = (state.sheetDraft.languages || []).map((l) => l.code);
  const maxRows = Math.max(1, ...groupRings.map((r) => r.items.length));
  const query = state.sheetSearchQuery.trim().toLowerCase();
  const showAiColBtn = Boolean(state.aiEnabled && aiKeyInput?.value.trim());

  let html = '<thead><tr><th class="row-num-col">#</th>';
  groupRings.forEach((r, colIdx) => {
    const colMatches = query && String(r.name || '').toLowerCase().includes(query);
    const aiColBtnHtml = showAiColBtn
      ? `<button type="button" class="sheet-col-ai-btn" data-col-ai="${colIdx}" title="${escapeHtml(t('sheetColAiTitle'))}">✨</button>`
      : '';
    const delDisabled = state.sheetDraft.rings.length <= 2 ? 'disabled' : '';
    html += `<th class="${colMatches ? 'is-search-match' : ''}">
      <div class="sheet-col-head">
        <input class="sheet-col-name-input" data-col-idx="${colIdx}" value="${escapeHtml(r.name)}" />
        <div class="sheet-col-actions">
          ${aiColBtnHtml}
          <button type="button" class="sheet-col-del-btn" data-col-del="${colIdx}" title="${escapeHtml(t('sheetDeleteColTitle'))}" ${delDisabled}>×</button>
        </div>
      </div>
    </th>`;
  });
  html += '</tr></thead><tbody>';

  for (let rowIdx = 0; rowIdx < maxRows; rowIdx += 1) {
    const rowCells = groupRings.map((r) => {
      const item = r.items[rowIdx];
      let cellVal = item
        ? langCodes.map((c) => item.texts?.[c] || '').filter(Boolean).join(' / ')
        : '';
      if (item?.imageUrl) {
        cellVal = cellVal ? `${cellVal} / IMG:${item.imageUrl}` : `IMG:${item.imageUrl}`;
      }
      return cellVal;
    });
    if (query) {
      const anyCellHit = rowCells.some((val) => val.toLowerCase().includes(query));
      const anyColHit = groupRings.some((r, idx) => String(r.name || '').toLowerCase().includes(query) && rowCells[idx]);
      if (!anyCellHit && !anyColHit) continue;
    }

    html += `<tr data-row-idx="${rowIdx}"><td class="row-num-col"><span>${rowIdx + 1}</span><button type="button" class="sheet-row-del-btn" data-del-row="${rowIdx}" title="${escapeHtml(t('sheetDeleteRowTitle'))}">🗑</button></td>`;
    rowCells.forEach((cellVal, colIdx) => {
      html += `<td><input class="sheet-cell-input" data-col="${colIdx}" data-row="${rowIdx}" value="${escapeHtml(cellVal)}" /></td>`;
    });
    html += '</tr>';
  }
  html += `<tr class="sheet-add-ghost-row"><td colspan="${groupRings.length + 1}">${escapeHtml(t('sheetDblClickHint'))}</td></tr>`;
  html += '</tbody>';
  sheetGridTable.innerHTML = html;

  sheetGridTable.querySelectorAll('.sheet-col-name-input').forEach((inp) => {
    inp.addEventListener('input', () => {
      const targetRing = groupRings[Number(inp.dataset.colIdx)];
      if (!targetRing) return;
      const val = inp.value.trim() || targetRing.name;
      targetRing.name = val;
      targetRing.shortName = val;
    });
  });

  sheetGridTable.querySelectorAll('.sheet-col-del-btn').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (state.sheetDraft.rings.length <= 2) return;
      const targetRing = groupRings[Number(btn.dataset.colDel)];
      if (!targetRing) return;
      state.sheetDraft.rings = state.sheetDraft.rings.filter((r) => r !== targetRing);
      renderSheetModal();
    });
  });

  sheetGridTable.querySelectorAll('.sheet-col-ai-btn').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const targetRing = groupRings[Number(btn.dataset.colAi)];
      const apiKey = aiKeyInput?.value.trim() || '';
      if (!targetRing || !apiKey) return;
      btn.disabled = true;
      sheetModalFeedback.textContent = t('aiGenerating');
      try {
        const newItems = await expandCategoryWithAI({
          apiKey,
          categoryName: targetRing.name,
          existingItems: targetRing.items || [],
          languages: state.sheetDraft.languages,
          prompt: aiPromptInput?.value.trim() || '',
          count: 5,
        });
        targetRing.items.push(...newItems);
        sheetModalFeedback.textContent = t('aiSuccess', { count: newItems.length, cat: targetRing.name });
        renderSheetModal();
      } catch (err) {
        sheetModalFeedback.textContent = err.message;
        btn.disabled = false;
      }
    });
  });

  sheetGridTable.querySelectorAll('.sheet-row-del-btn').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      deleteSheetRowAt(Number(btn.dataset.delRow));
    });
  });

  sheetGridTable.querySelectorAll('.sheet-cell-input').forEach((inp) => {
    inp.addEventListener('input', () => {
      const colIdx = Number(inp.dataset.col);
      const rowIdx = Number(inp.dataset.row);
      const targetRing = groupRings[colIdx];
      if (!targetRing) return;
      const rawParts = inp.value.split(/\s*[\/|｜]\s*/).map((p) => p.trim()).filter(Boolean);
      let imageUrl = '';
      const wordParts = [];
      rawParts.forEach((p) => {
        if (/^IMG\s*:/i.test(p)) imageUrl = p.replace(/^IMG\s*:\s*/i, '').trim();
        else wordParts.push(p);
      });
      const texts = {};
      langCodes.forEach((code, i) => {
        texts[code] = wordParts[i] || wordParts[0] || '';
      });
      if (!targetRing.items[rowIdx]) {
        targetRing.items[rowIdx] = { id: `edit-${Date.now()}-${rowIdx}`, texts };
      } else {
        targetRing.items[rowIdx].texts = texts;
      }
      if (imageUrl) targetRing.items[rowIdx].imageUrl = imageUrl;
      else if (targetRing.items[rowIdx].imageUrl) delete targetRing.items[rowIdx].imageUrl;
    });

    inp.addEventListener('keydown', (ke) => {
      if (ke.key === 'Enter' && Number(inp.dataset.row) === maxRows - 1) {
        ke.preventDefault();
        insertSheetRowAt(maxRows, Number(inp.dataset.col) || 0);
      }
    });
  });

  sheetGridTable.querySelectorAll('tbody tr[data-row-idx]').forEach((tr) => {
    tr.addEventListener('dblclick', () => insertSheetRowAt(Number(tr.dataset.rowIdx) + 1, 0));
  });
  sheetGridTable.querySelector('.sheet-add-ghost-row')?.addEventListener('dblclick', () => insertSheetRowAt(null, 0));
}

btnOpenSheetModal.addEventListener('click', openSheetModal);
btnCloseSheetModal.addEventListener('click', closeSheetModal);
sheetModal.addEventListener('click', (e) => {
  if (e.target === sheetModal) closeSheetModal();
});

if (sheetSearchInput) {
  sheetSearchInput.addEventListener('input', () => {
    state.sheetSearchQuery = sheetSearchInput.value;
    renderSheetModal();
  });
}
if (btnSheetAddCol) {
  btnSheetAddCol.addEventListener('click', addSheetColumn);
}

btnSheetAddRow.addEventListener('click', () => insertSheetRowAt(null, 0));

btnSheetApply.addEventListener('click', () => {
  if (!state.sheetDraft) return;
  try {
    // 移除完全空白的列
    state.sheetDraft.rings.forEach((r) => {
      r.items = r.items.filter((it) => Object.values(it.texts || {}).some((v) => String(v || '').trim()));
    });
    const validated = validateWordBank(state.sheetDraft);
    const prevSession = loadWorkspaceSession();
    applyWordBank(validated, prevSession);
    persistSessionSnapshot();
    sheetModalFeedback.textContent = t('sheetAppliedMsg');
  } catch (err) {
    sheetModalFeedback.textContent = err.message;
  }
});

btnSheetExportXlsx.addEventListener('click', async () => {
  if (!state.sheetDraft) return;
  try {
    await exportWordBankXlsx(state.sheetDraft);
  } catch (err) {
    sheetModalFeedback.textContent = err.message;
  }
});

// =============================
// 軌道搜尋、使用教學彈窗與匯入分類勾選器
// =============================
if (orbitSearchInput) {
  orbitSearchInput.addEventListener('input', () => {
    state.orbitSearchQuery = orbitSearchInput.value;
    applyCategoryGroupFilter();
  });
}

function renderGuideModal() {
  if (!guideModalBody) return;
  guideTabButtons.forEach((b) => b.classList.toggle('is-active', b.dataset.guideTab === state.activeGuideTab));
  const keyMap = { quick: 'guideQuickHtml', format: 'guideFormatHtml', ai: 'guideAiHtml' };
  guideModalBody.innerHTML = t(keyMap[state.activeGuideTab] || 'guideQuickHtml');
}

function openGuideModal(tab = 'quick') {
  state.activeGuideTab = tab;
  renderGuideModal();
  guideModal?.classList.remove('is-hidden');
}

function closeGuideModal() {
  guideModal?.classList.add('is-hidden');
}

if (btnStartGuide) btnStartGuide.addEventListener('click', () => openGuideModal('quick'));
if (btnWorkspaceGuide) btnWorkspaceGuide.addEventListener('click', () => openGuideModal('quick'));
if (btnCloseGuideModal) btnCloseGuideModal.addEventListener('click', closeGuideModal);
if (btnGuideOk) btnGuideOk.addEventListener('click', closeGuideModal);
if (guideModal) {
  guideModal.addEventListener('click', (e) => {
    if (e.target === guideModal) closeGuideModal();
  });
}
guideTabButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    state.activeGuideTab = btn.dataset.guideTab || 'quick';
    renderGuideModal();
  });
});

function setPickerMode(mode) {
  if (!state.pickerContext) return;
  state.pickerContext.mode = mode === 'merge' ? 'merge' : 'replace';
  if (pickerModeReplaceBtn) pickerModeReplaceBtn.classList.toggle('is-active', state.pickerContext.mode === 'replace');
  if (pickerModeMergeBtn) pickerModeMergeBtn.classList.toggle('is-active', state.pickerContext.mode === 'merge');
}

function renderImportPickerList() {
  if (!pickerListEl || !state.pickerContext) return;
  const ctx = state.pickerContext;
  const q = (pickerSearchInput?.value || '').trim().toLowerCase();
  const uiLang = getUiLang();
  const langCodes = (ctx.wordBank.languages || []).map((l) => l.code);

  const visibleRings = ctx.wordBank.rings.filter((r) => {
    if (!q) return true;
    return String(r.name || '').toLowerCase().includes(q) || getLocalizedRingLabel(r, uiLang).toLowerCase().includes(q);
  });

  pickerListEl.innerHTML = '';
  visibleRings.forEach((r) => {
    const checked = ctx.selectedIds.has(r.id);
    const previewWords = (r.items || [])
      .slice(0, 3)
      .map((it) => formatItemByLangs(it, langCodes.slice(0, 1), ' · '))
      .join('、');
    const row = document.createElement('label');
    row.className = `picker-row ${checked ? 'is-checked' : ''}`;
    row.innerHTML = `
      <input type="checkbox" ${checked ? 'checked' : ''} data-ring-id="${escapeHtml(r.id)}" />
      <span class="picker-dot" style="background:${escapeHtml(r.color || '#a59aca')}"></span>
      <span class="picker-main">
        <span class="picker-title">${escapeHtml(getLocalizedRingLabel(r, uiLang))}</span>
        <span class="picker-preview">${escapeHtml(previewWords)}</span>
      </span>
      <span class="picker-count">${escapeHtml(t('pickerWordCount', { count: r.items?.length || 0 }))}</span>
    `;
    const cb = row.querySelector('input[type="checkbox"]');
    cb.addEventListener('change', () => {
      if (cb.checked) ctx.selectedIds.add(r.id);
      else ctx.selectedIds.delete(r.id);
      row.classList.toggle('is-checked', cb.checked);
      if (pickerFeedbackEl) pickerFeedbackEl.textContent = '';
    });
    pickerListEl.appendChild(row);
  });
}

function openImportPicker(wordBank, { fromStart = false } = {}) {
  state.pickerContext = {
    wordBank,
    fromStart,
    mode: fromStart || !state.wordBank ? 'replace' : state.importMode,
    selectedIds: new Set(wordBank.rings.map((r) => r.id)),
  };
  if (pickerSourceName) pickerSourceName.textContent = wordBank.meta?.name || 'Word Bank';
  if (pickerSearchInput) pickerSearchInput.value = '';
  if (pickerFeedbackEl) pickerFeedbackEl.textContent = '';
  if (pickerModeRow) pickerModeRow.classList.toggle('is-hidden', fromStart || !state.wordBank);
  setPickerMode(state.pickerContext.mode);
  renderImportPickerList();
  importPickerModal?.classList.remove('is-hidden');
}

function closeImportPicker() {
  state.pickerContext = null;
  importPickerModal?.classList.add('is-hidden');
}

if (btnClosePickerModal) btnClosePickerModal.addEventListener('click', closeImportPicker);
if (btnPickerCancel) btnPickerCancel.addEventListener('click', closeImportPicker);
if (importPickerModal) {
  importPickerModal.addEventListener('click', (e) => {
    if (e.target === importPickerModal) closeImportPicker();
  });
}
if (pickerSearchInput) pickerSearchInput.addEventListener('input', renderImportPickerList);
if (pickerModeReplaceBtn) pickerModeReplaceBtn.addEventListener('click', () => setPickerMode('replace'));
if (pickerModeMergeBtn) pickerModeMergeBtn.addEventListener('click', () => setPickerMode('merge'));

if (btnPickerSelectAll) {
  btnPickerSelectAll.addEventListener('click', () => {
    if (!state.pickerContext) return;
    state.pickerContext.wordBank.rings.forEach((r) => state.pickerContext.selectedIds.add(r.id));
    renderImportPickerList();
  });
}
if (btnPickerClearAll) {
  btnPickerClearAll.addEventListener('click', () => {
    if (!state.pickerContext) return;
    state.pickerContext.selectedIds.clear();
    renderImportPickerList();
  });
}

if (btnPickerConfirm) {
  btnPickerConfirm.addEventListener('click', () => {
    if (!state.pickerContext) return;
    const ctx = state.pickerContext;
    const pickedRings = ctx.wordBank.rings.filter((r) => ctx.selectedIds.has(r.id));
    const minRequired = ctx.mode === 'merge' ? 1 : 2;
    if (pickedRings.length < minRequired) {
      if (pickerFeedbackEl) {
        pickerFeedbackEl.textContent = t(ctx.mode === 'merge' ? 'pickerMinErrMerge' : 'pickerMinErrReplace');
      }
      return;
    }

    const filteredBank = validateWordBank(
      { ...ctx.wordBank, rings: pickedRings },
      { minRings: minRequired }
    );

    if (ctx.fromStart) {
      closeImportPicker();
      enterWorkspace(filteredBank, null);
      return;
    }

    if (ctx.mode === 'merge' && state.wordBank) {
      const res = mergeWordBanks(state.wordBank, filteredBank);
      applyWordBank(res.wordBank, loadWorkspaceSession());
      if (csvFeedback) csvFeedback.textContent = t('mergeSuccessMsg', { rings: res.addedRings, items: res.addedItems });
    } else {
      applyWordBank(filteredBank, null);
      if (csvFeedback) csvFeedback.textContent = `${filteredBank.meta.name} (${filteredBank.rings.length})`;
    }
    persistSessionSnapshot();
    closeImportPicker();
    if (ioModal) ioModal.classList.add('is-hidden');
  });
}

// =============================
// 3D 軌道雙擊快速新增詞彙（＋ 情境 AI 補詞）
// =============================
const orbitRaycaster = new THREE.Raycaster();
const orbitPointerNdc = new THREE.Vector2();
let hoveredHitboxRingId = null;

function setOrbitPointerFromEvent(event) {
  const rect = canvas.getBoundingClientRect();
  orbitPointerNdc.x = ((event.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
  orbitPointerNdc.y = -((event.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
}

function hitTestOrbitRing(event) {
  if (!state.inWorkspace || state.structureMode === 'free' || !state.rings.length) return null;
  setOrbitPointerFromEvent(event);
  orbitRaycaster.setFromCamera(orbitPointerNdc, camera);
  const hitboxes = state.rings.filter((r) => r.enabled && r.hitboxMesh).map((r) => r.hitboxMesh);
  if (hitboxes.length === 0) return null;
  const hits = orbitRaycaster.intersectObjects(hitboxes, false);
  if (hits.length === 0) return null;
  const ringId = hits[0].object?.userData?.ringId;
  return findRingById(ringId) || null;
}

canvas.addEventListener('pointermove', (event) => {
  const hitRing = hitTestOrbitRing(event);
  const nextId = hitRing ? hitRing.config.id : null;
  if (nextId !== hoveredHitboxRingId) {
    hoveredHitboxRingId = nextId;
    state.rings.forEach((r) => {
      if (r.trackMesh?.material) {
        r.trackMesh.material.emissiveIntensity = r.config.id === nextId ? 0.98 : 0.45;
      }
    });
    canvas.style.cursor = nextId ? 'pointer' : '';
  }
});

canvas.addEventListener('dblclick', (event) => {
  const hitRing = hitTestOrbitRing(event);
  if (!hitRing) return;
  event.preventDefault();
  openOrbitQuickAdd(hitRing, event.clientX, event.clientY);
});

function openOrbitQuickAdd(ringObj, clientX = window.innerWidth / 2, clientY = window.innerHeight / 2) {
  if (!orbitQuickAddEl || !ringObj) return;
  state.quickAddRingId = ringObj.config.id;
  const uiLang = getUiLang();
  if (quickAddDot) {
    quickAddDot.style.background = ringObj.config.color;
    quickAddDot.style.boxShadow = `0 0 8px ${ringObj.config.color}`;
  }
  if (quickAddRingName) {
    quickAddRingName.textContent = getLocalizedRingLabel(ringObj.config, uiLang);
  }
  if (quickAddInput) quickAddInput.value = '';
  if (quickAddFeedback) quickAddFeedback.textContent = '';

  const showAi = Boolean(state.aiEnabled && aiKeyInput?.value.trim());
  if (btnQuickAddAi) btnQuickAddAi.classList.toggle('is-hidden', !showAi);

  orbitQuickAddEl.classList.remove('is-hidden');
  const popW = Math.min(310, window.innerWidth - 24);
  const popH = 152;
  const left = Math.max(12, Math.min(clientX - popW * 0.25, window.innerWidth - popW - 12));
  const top = Math.max(12, Math.min(clientY, window.innerHeight - popH - 12));
  orbitQuickAddEl.style.left = `${Math.round(left)}px`;
  orbitQuickAddEl.style.top = `${Math.round(top)}px`;
  requestAnimationFrame(() => quickAddInput?.focus());
}

function closeOrbitQuickAdd() {
  state.quickAddRingId = null;
  orbitQuickAddEl?.classList.add('is-hidden');
}

function submitOrbitQuickAdd() {
  const ringObj = findRingById(state.quickAddRingId);
  const rawVal = (quickAddInput?.value || '').trim();
  if (!ringObj || !rawVal || !state.wordBank) return;

  const langCodes = (state.wordBank.languages || []).map((l) => l.code);
  const rawParts = rawVal.split(/\s*[\/|｜]\s*/).map((p) => p.trim()).filter(Boolean);
  let imageUrl = '';
  const wordParts = [];
  rawParts.forEach((p) => {
    if (/^IMG\s*:/i.test(p)) imageUrl = p.replace(/^IMG\s*:\s*/i, '').trim();
    else wordParts.push(p);
  });
  if (wordParts.length === 0) return;

  const texts = {};
  langCodes.forEach((code, idx) => {
    texts[code] = wordParts[idx] || wordParts[0];
  });
  const palette = state.wordBank.nipponPalette || [];
  const nippon = palette[ringObj.config.items.length % Math.max(1, palette.length)] || {
    name: '藤紫',
    romaji: 'Fujimurasaki',
    hex: '#A59ACA',
  };
  const newItem = {
    id: `qa-${Date.now()}-${ringObj.config.items.length}`,
    texts,
    nippon,
  };
  if (imageUrl) newItem.imageUrl = imageUrl;

  ringObj.config.items.push(newItem);
  populateRingNodes(ringObj, ringObj.baseRadius, true);
  rebuildActiveRingLayout();
  detectAlignedNodes(true);
  persistSessionSnapshot();

  if (quickAddInput) quickAddInput.value = '';
  if (quickAddFeedback) {
    quickAddFeedback.textContent = t('quickAddAddedMsg', { word: wordParts[0] });
  }
  quickAddInput?.focus();
}

if (btnQuickAddClose) btnQuickAddClose.addEventListener('click', closeOrbitQuickAdd);
if (btnQuickAddSubmit) btnQuickAddSubmit.addEventListener('click', submitOrbitQuickAdd);
if (quickAddInput) {
  quickAddInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      submitOrbitQuickAdd();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      closeOrbitQuickAdd();
    }
  });
}

if (btnQuickAddAi) {
  btnQuickAddAi.addEventListener('click', async () => {
    const ringObj = findRingById(state.quickAddRingId);
    const apiKey = aiKeyInput?.value.trim() || '';
    if (!ringObj || !apiKey || !state.wordBank) return;
    btnQuickAddAi.disabled = true;
    if (quickAddFeedback) quickAddFeedback.textContent = t('aiGenerating');
    try {
      const newItems = await expandCategoryWithAI({
        apiKey,
        categoryName: ringObj.config.name,
        existingItems: ringObj.config.items || [],
        languages: state.wordBank.languages,
        prompt: aiPromptInput?.value.trim() || '',
        count: 5,
      });
      ringObj.config.items.push(...newItems);
      populateRingNodes(ringObj, ringObj.baseRadius, true);
      rebuildActiveRingLayout();
      detectAlignedNodes(true);
      persistSessionSnapshot();
      if (quickAddFeedback) {
        quickAddFeedback.textContent = t('quickAddAiAddedMsg', { count: newItems.length });
      }
    } catch (err) {
      if (quickAddFeedback) quickAddFeedback.textContent = err.message;
    } finally {
      btnQuickAddAi.disabled = false;
    }
  });
}

// =============================
// 3D 詞彙節點右鍵選單（安全編輯 / 刪除）
// =============================
function closeNodeContextMenu() {
  state.contextNodeRef = null;
  nodeContextMenuEl?.classList.add('is-hidden');
}

function openNodeContextMenu(ringObj, item, clientX, clientY) {
  if (!nodeContextMenuEl || !ringObj || !item) return;
  state.contextNodeRef = { ringId: ringObj.config.id, itemId: item.id };
  if (btnNodeCtxDelete) {
    btnNodeCtxDelete.disabled = (ringObj.config.items || []).length <= 1;
  }
  nodeContextMenuEl.classList.remove('is-hidden');
  const menuW = 160;
  const menuH = 88;
  const left = Math.max(8, Math.min(clientX, window.innerWidth - menuW - 8));
  const top = Math.max(8, Math.min(clientY, window.innerHeight - menuH - 8));
  nodeContextMenuEl.style.left = `${Math.round(left)}px`;
  nodeContextMenuEl.style.top = `${Math.round(top)}px`;
}

if (btnNodeCtxEdit) {
  btnNodeCtxEdit.addEventListener('click', () => {
    const ref = state.contextNodeRef;
    closeNodeContextMenu();
    if (!ref || !state.wordBank) return;
    const ringObj = findRingById(ref.ringId);
    const targetItem = ringObj?.config?.items?.find((it) => it.id === ref.itemId);
    if (!ringObj || !targetItem) return;

    const langCodes = (state.wordBank.languages || []).map((l) => l.code);
    const currentStr = langCodes.map((c) => targetItem.texts?.[c] || '').filter(Boolean).join(' / ');
    const edited = window.prompt(t('nodeCtxEditPrompt'), currentStr);
    if (edited === null) return;
    const parts = edited.split(/\s*[\/|｜]\s*/).map((p) => p.trim()).filter(Boolean);
    if (parts.length === 0) return;

    const texts = {};
    langCodes.forEach((code, idx) => {
      texts[code] = parts[idx] || parts[0];
    });
    targetItem.texts = texts;
    refreshAllNodeLabelTexts();
    renderCards();
    persistSessionSnapshot();
  });
}

if (btnNodeCtxDelete) {
  btnNodeCtxDelete.addEventListener('click', () => {
    const ref = state.contextNodeRef;
    closeNodeContextMenu();
    if (!ref) return;
    const ringObj = findRingById(ref.ringId);
    if (!ringObj || (ringObj.config.items || []).length <= 1) return;
    ringObj.config.items = ringObj.config.items.filter((it) => it.id !== ref.itemId);
    populateRingNodes(ringObj, ringObj.baseRadius);
    rebuildActiveRingLayout();
    detectAlignedNodes(true);
    persistSessionSnapshot();
  });
}

// =============================
// 啟動初始化（顯示開始畫面 + 讀取既有收藏與存檔）
// =============================
if (btnSaveProject) {
  btnSaveProject.addEventListener('click', () => {
    if (!state.wordBank) return;
    const rawTitle = state.coreTitle.trim();
    const uiLang = getUiLang();
    const fallbackTitle = localizeLabel(state.wordBank.meta?.name || 'Idea Orbit', uiLang);
    const title = rawTitle || `${fallbackTitle}`;
    const nowLabel = new Date().toLocaleString([], {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
    saveNamedProject(
      {
        id: `proj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title,
        savedLabel: nowLabel,
        snapshot: buildSessionSnapshot(),
      },
      false
    );
    persistSessionSnapshot();
    refreshSavedProjectsSection();
    btnSaveProject.textContent = t('savedTopicFlash');
    setTimeout(() => {
      btnSaveProject.textContent = t('saveTopicBtn');
    }, 1500);
  });
}

if (btnSaveProjectAs) {
  btnSaveProjectAs.addEventListener('click', () => {
    if (!state.wordBank) return;
    const uiLang = getUiLang();
    const fallbackTitle = localizeLabel(state.wordBank.meta?.name || 'Idea Orbit', uiLang);
    const baseTitle = state.coreTitle.trim() || fallbackTitle;
    const suffix = uiLang === 'en' ? ' (Copy)' : ' (副本)';
    const entered = window.prompt(t('saveAsPrompt'), `${baseTitle}${suffix}`);
    if (entered === null) return;
    const finalTitle = entered.trim() || `${baseTitle}${suffix}`;
    setCoreTitle(finalTitle);
    const nowLabel = new Date().toLocaleString([], {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
    saveNamedProject(
      {
        id: `proj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: finalTitle,
        savedLabel: nowLabel,
        snapshot: buildSessionSnapshot(),
      },
      true
    );
    persistSessionSnapshot();
    refreshSavedProjectsSection();
    btnSaveProjectAs.textContent = t('savedTopicFlash');
    setTimeout(() => {
      btnSaveProjectAs.textContent = t('saveTopicAsBtn');
    }, 1500);
  });
}

function bootstrap() {
  randomizeStartBackdrop();
  loadSavedFromStorage();
  applySystemUiLanguage(getUiLang());
  refreshContinueSessionCard();
  refreshSavedProjectsSection();
}

bootstrap();
