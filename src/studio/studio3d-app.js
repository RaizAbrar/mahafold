/**
 * 3D Studio — Interactive Fold Rig Editor & Live 3D Preview
 * Works with any registered built-in/custom STUDIO_BLUEPRINT (including Sausage Box v3),
 * Blueprint Studio live handoff, or uploaded JSON blueprint.
 */

import {
  initRegistry,
  allBoxes,
  getBox
} from '../registry.js';
import { getEditableParamDefs } from './blueprint.js';
import { extractBlueprintFromCode } from './codegen.js';
import { PACKAGE_FORMAT, validateTemplatePackage } from '../template-package.js';
import { buildBlueprintRig } from '../viewer3d/blueprint-rig.js';
import {
  mountViewer3D,
  updateCarton3DFromRig,
  setFoldProgress3D,
  toggleFoldAnimation,
  fitCameraToCarton,
  updateBoardColor3D,
  notifyThemeChanged3D
} from '../viewer3d/viewer3d.js';
import {
  getFold3DConfig,
  saveFold3DConfig,
  deleteFold3DConfig,
  saveStudio3DHandoff,
  loadStudio3DHandoff
} from '../viewer3d/fold3d-store.js';
import { setLang, getLang, extendDict, applyI18n, t } from '../i18n.js';

extendDict({
  en: {
    's3d.modCode': 'MOD-05 / FOLD RIG',
    's3d.title': '3D STUDIO',
    's3d.loadJson': 'Load .js / JSON',
    's3d.loadFileTip': 'Load a Blueprint .js or JSON file',
    's3d.saveCatalog': 'Save 3D to Catalog',
    's3d.saveLocal': 'Save Local 3D',
    's3d.copyJson': 'Copy fold3d JSON',
    's3d.resetAll': 'Reset',
    's3d.treeTitle': 'Hinge Tree',
    's3d.panels': 'Panels',
    's3d.flaps': 'Flaps',
    's3d.slits': 'Slits',
    's3d.spliced': 'Notched',
    's3d.play': 'Play',
    's3d.pause': 'Pause',
    's3d.fit': 'Fit',
    's3d.liveDims': 'Test Dims (mm)',
    's3d.inspectorTitle': 'Fold Inspector',
    's3d.globalSec': 'Global Rig Config',
    's3d.rootPanel': 'Root Panel (Stationary)',
    's3d.orientation': '3D Orientation',
    's3d.orientFlat': 'Flat Base (Tray / Mailer)',
    's3d.orientUpright': 'Upright Stand (Tubular / Bag)',
    's3d.selectNode': 'Select a Node',
    's3d.selectHint': 'Click any panel or flap in the Hinge Tree to tune its fold angle, stage timing, and Z-layer offset.',
    's3d.foldEnabled': 'Enable Fold',
    's3d.maxAngle': 'Fold Angle (°)',
    's3d.stageStart': 'Stage Start',
    's3d.stageEnd': 'Stage End',
    's3d.zOffset': 'Z-Layer Offset (mm)',
    's3d.skipClash': 'Ignore Clash Check',
    's3d.resetNode': 'Reset Node to Auto',
    's3d.savedToast': 'LOCAL 3D CONFIG SAVED ■',
    's3d.copiedToast': 'FOLD3D JSON COPIED ■',
    's3d.resetToast': 'RESET TO AUTO-RIG ■',
    's3d.loadedToast': 'BLUEPRINT LOADED ■',
    's3d.clashClear': 'SPEC CLEAR ■',
    's3d.clashWarn': 'CLASH DETECTED'
  },
  id: {
    's3d.modCode': 'MOD-05 / RIG LIPAT',
    's3d.title': '3D STUDIO',
    's3d.loadJson': 'Muat .js / JSON',
    's3d.loadFileTip': 'Muat file Blueprint .js atau JSON',
    's3d.saveCatalog': 'Simpan 3D ke Katalog',
    's3d.saveLocal': 'Simpan 3D Lokal',
    's3d.copyJson': 'Salin JSON fold3d',
    's3d.resetAll': 'Reset',
    's3d.treeTitle': 'Pohon Engsel',
    's3d.panels': 'Panel',
    's3d.flaps': 'Flap',
    's3d.slits': 'Slit',
    's3d.spliced': 'Notch',
    's3d.play': 'Putar',
    's3d.pause': 'Jeda',
    's3d.fit': 'Pas',
    's3d.liveDims': 'Ukuran Uji (mm)',
    's3d.inspectorTitle': 'Inspektor Lipat',
    's3d.globalSec': 'Konfigurasi Rig Global',
    's3d.rootPanel': 'Panel Induk (Diam)',
    's3d.orientation': 'Orientasi 3D',
    's3d.orientFlat': 'Alas Datar (Tray / Mailer)',
    's3d.orientUpright': 'Berdiri Tegak (Karton / Tas)',
    's3d.selectNode': 'Pilih Node',
    's3d.selectHint': 'Klik panel atau flap di Pohon Engsel untuk mengatur sudut lipat, timing stage, dan Z-offset.',
    's3d.foldEnabled': 'Aktifkan Lipatan',
    's3d.maxAngle': 'Sudut Lipat (°)',
    's3d.stageStart': 'Mulai Stage',
    's3d.stageEnd': 'Akhir Stage',
    's3d.zOffset': 'Z-Layer Offset (mm)',
    's3d.skipClash': 'Abaikan Cek Tabrakan',
    's3d.resetNode': 'Reset Node ke Otomatis',
    's3d.savedToast': 'KONFIGURASI 3D LOKAL DISIMPAN ■',
    's3d.copiedToast': 'JSON FOLD3D DISALIN ■',
    's3d.resetToast': 'DIRESET KE AUTO-RIG ■',
    's3d.loadedToast': 'BLUEPRINT DIMUAT ■',
    's3d.clashClear': 'SPEK AMAN ■',
    's3d.clashWarn': 'TABRAKAN TERDETEKSI'
  }
});

let currentModelId = 'rtebox';
let currentSelectionKey = 'rtebox';
let currentBlueprint = null;
let currentValues = {};
let currentCaliper = 0.5;
let currentFillColor = '#E1D5C9';
let currentFoldProgress = 0.88;
let currentFold3d = { rootPanelId: '', orientation: '', overrides: {} };
let currentRig = null;
let selectedNodeId = null;
let nodeIndex = new Map();
let toastTimer = null;

function showToast(msg) {
  const el = document.getElementById('s3d-toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('is-hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('is-hidden'), 2200);
}

function getDefaultValuesForBlueprint(bp) {
  const defs = getEditableParamDefs(bp);
  const vals = {};
  for (const d of defs) {
    vals[d.key] = Number.isFinite(Number(d.def)) ? Number(d.def) : 100;
  }
  return vals;
}

function populateModelSelector() {
  const sel = document.getElementById('sel-s3d-model');
  if (!sel) return;
  const prevVal = sel.value || currentSelectionKey;
  sel.innerHTML = '';

  const handoff = loadStudio3DHandoff();
  if (handoff && handoff.blueprint) {
    const optHandoff = document.createElement('option');
    optHandoff.value = '__handoff__';
    optHandoff.textContent = `↗ Studio Draft: ${handoff.blueprint.label || handoff.blueprint.id || 'Blueprint'}`;
    sel.appendChild(optHandoff);
  }

  const boxes = allBoxes().filter(b => b && b.blueprint);
  for (const b of boxes) {
    const opt = document.createElement('option');
    opt.value = b.id;
    opt.textContent = `${b.code || b.id} — ${b.label}`;
    sel.appendChild(opt);
  }

  if (prevVal && Array.from(sel.options).some(o => o.value === prevVal)) {
    sel.value = prevVal;
  }
}

function attachWheelGuard(inp) {
  if (!inp || inp.dataset.wheelGuard === '1') return;
  inp.dataset.wheelGuard = '1';
  inp.addEventListener('wheel', (e) => {
    if (document.activeElement === inp) {
      e.preventDefault();
      inp.blur();
    }
  }, { passive: false });
}

function renderDimInputs() {
  const host = document.getElementById('s3d-dim-inputs');
  if (!host || !currentBlueprint) return;
  host.innerHTML = '';
  const defs = getEditableParamDefs(currentBlueprint).slice(0, 5);
  for (const d of defs) {
    const lbl = document.createElement('label');
    lbl.className = 's3d-dim-chip';
    lbl.textContent = `${d.key} `;
    const inp = document.createElement('input');
    inp.type = 'number';
    inp.className = 's3d-dim-inp';
    inp.value = String(currentValues[d.key] ?? d.def ?? 100);
    inp.min = String(d.min ?? 5);
    inp.max = String(d.max ?? 2000);
    inp.step = String(d.step ?? 1);
    attachWheelGuard(inp);
    inp.addEventListener('change', () => {
      const n = Number(inp.value);
      if (Number.isFinite(n) && n > 0) {
        currentValues[d.key] = n;
        rebuild3D(false);
      }
    });
    lbl.appendChild(inp);
    host.appendChild(lbl);
  }
}

function renderRootPanelOptions() {
  const sel = document.getElementById('sel-s3d-root');
  if (!sel || !currentRig?.rigData) return;
  sel.innerHTML = '';
  for (const p of currentRig.rigData.panels) {
    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = `${p.name || p.id} (${p.id})`;
    sel.appendChild(opt);
  }
  sel.value = currentFold3d.rootPanelId || currentRig.diagnostics.rootId || '';
}

function renderTree() {
  const host = document.getElementById('s3d-tree-list');
  const countEl = document.getElementById('s3d-tree-count');
  if (!host || !currentRig?.root) return;

  host.innerHTML = '';
  nodeIndex.clear();

  let count = 0;
  function appendNode(node, depth) {
    count++;
    nodeIndex.set(node.id, node);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 's3d-node-btn';
    if (node.id === selectedNodeId) btn.classList.add('is-active');
    if (currentFold3d.overrides && currentFold3d.overrides[node.id]) btn.classList.add('is-modified');
    btn.style.paddingLeft = `${8 + depth * 14}px`;

    const nameSpan = document.createElement('span');
    nameSpan.className = 's3d-node-name';
    nameSpan.textContent = `${node.kind === 'flap' ? '↳ ' : ''}${node.label || node.id}`;

    const metaSpan = document.createElement('span');
    metaSpan.className = 's3d-node-meta';
    const nodeOv = currentFold3d.overrides && currentFold3d.overrides[node.id];
    if (node.id === currentRig.root.id) {
      metaSpan.textContent = 'ROOT';
    } else if (nodeOv && nodeOv.enabled === false) {
      metaSpan.textContent = 'OFF';
    } else if (!node.maxAngleDeg) {
      metaSpan.textContent = 'RIGID';
    } else {
      metaSpan.textContent = `${node.maxAngleDeg}°`;
    }

    btn.appendChild(nameSpan);
    btn.appendChild(metaSpan);
    btn.addEventListener('click', () => {
      selectedNodeId = node.id;
      renderTree();
      renderNodeInspector();
    });
    host.appendChild(btn);

    for (const ch of node.children || []) {
      appendNode(ch, depth + 1);
    }
  }

  appendNode(currentRig.root, 0);
  if (countEl) countEl.textContent = `${count} NODES`;
}

function renderNodeInspector() {
  const emptyEl = document.getElementById('s3d-node-empty');
  const ctrlEl = document.getElementById('s3d-node-controls');
  const titleEl = document.getElementById('s3d-sel-title');
  const kindEl = document.getElementById('s3d-sel-kind');
  const idChip = document.getElementById('s3d-active-id');

  const node = selectedNodeId ? nodeIndex.get(selectedNodeId) : null;
  if (!node) {
    if (emptyEl) emptyEl.hidden = false;
    if (ctrlEl) ctrlEl.hidden = true;
    if (titleEl) titleEl.textContent = t('s3d.selectNode');
    if (kindEl) kindEl.textContent = '—';
    if (idChip) idChip.textContent = '—';
    return;
  }

  if (emptyEl) emptyEl.hidden = true;
  if (ctrlEl) ctrlEl.hidden = false;
  if (titleEl) titleEl.textContent = node.label || node.id;
  if (kindEl) kindEl.textContent = (node.kind || 'panel').toUpperCase();
  if (idChip) idChip.textContent = node.id;

  const isRoot = node.id === currentRig?.root?.id;
  const ov = (currentFold3d.overrides && currentFold3d.overrides[node.id]) || {};

  const chkEnabled = document.getElementById('chk-node-enabled');
  const rngAngle = document.getElementById('rng-node-angle');
  const inpAngle = document.getElementById('inp-node-angle');
  const lblAngle = document.getElementById('lbl-node-angle');
  const inpT0 = document.getElementById('inp-node-t0');
  const inpT1 = document.getElementById('inp-node-t1');
  const inpZoff = document.getElementById('inp-node-zoff');
  const chkSkip = document.getElementById('chk-node-skipclash');

  const enabled = ov.enabled !== false && !isRoot;
  const controlsDisabled = isRoot || !enabled;
  const ang = Number.isFinite(ov.angleDeg) ? ov.angleDeg : (node.maxAngleDeg || 0);
  const st = Array.isArray(ov.stage) ? ov.stage : (node.stage || [0, 1]);
  const zoff = Number.isFinite(ov.zOffset) ? ov.zOffset : (node.zOffset || 0);

  if (chkEnabled) {
    chkEnabled.checked = enabled;
    chkEnabled.disabled = isRoot;
  }
  if (rngAngle) { rngAngle.value = String(ang); rngAngle.disabled = controlsDisabled; }
  if (inpAngle) { inpAngle.value = String(ang); inpAngle.disabled = controlsDisabled; }
  if (lblAngle) lblAngle.textContent = enabled ? `${ang}°` : 'OFF';
  document.querySelectorAll('[data-quick-angle]').forEach(btn => { btn.disabled = controlsDisabled; });
  if (inpT0) { inpT0.value = String(st[0]); inpT0.disabled = controlsDisabled; }
  if (inpT1) { inpT1.value = String(st[1]); inpT1.disabled = controlsDisabled; }
  if (inpZoff) { inpZoff.value = String(zoff); inpZoff.disabled = controlsDisabled; }
  if (chkSkip) chkSkip.checked = Boolean(ov.skipClash ?? node.skipClash);
}

function updateNodeOverride(patch) {
  if (!selectedNodeId || selectedNodeId === currentRig?.root?.id) return;
  if (!currentFold3d.overrides) currentFold3d.overrides = {};
  currentFold3d.overrides[selectedNodeId] = {
    ...(currentFold3d.overrides[selectedNodeId] || {}),
    ...patch
  };
  rebuild3D(false);
}

function rebuild3D(forceFit = false) {
  if (!currentBlueprint) return;
  try {
    currentRig = buildBlueprintRig(currentBlueprint, currentValues, currentCaliper, {
      fold3d: currentFold3d
    });
  } catch (err) {
    showToast(`ERR: ${err.message}`);
    return;
  }

  const d = currentRig.diagnostics;
  document.getElementById('diag-panels').textContent = String(d.panelCount);
  document.getElementById('diag-flaps').textContent = String(d.flapCount);
  document.getElementById('diag-slits').textContent = String(d.slitsCount);
  document.getElementById('diag-spliced').textContent = String(d.rigidSplicedCount);
  document.getElementById('s3d-source-pill').textContent =
    `AUTO-RIG · ${(d.topology || 'tray').toUpperCase()} · ${(d.orientation || 'flat').toUpperCase()}`;

  const orientSel = document.getElementById('sel-s3d-orient');
  if (orientSel) orientSel.value = currentFold3d.orientation || d.orientation || 'flat';

  renderRootPanelOptions();
  renderTree();
  renderNodeInspector();

  updateCarton3DFromRig(currentRig, {
    rigKey: `${currentModelId}:${forceFit ? Date.now() : 'live'}`,
    caliper: currentCaliper,
    fillColor: currentFillColor,
    foldProgress: currentFoldProgress,
    forceFit
  });
}

function loadModelById(id) {
  currentSelectionKey = id;
  currentModelId = id;
  selectedNodeId = null;

  if (id === '__handoff__') {
    const h = loadStudio3DHandoff();
    if (!h?.blueprint) return;
    currentBlueprint = structuredClone(h.blueprint);
    currentModelId = currentBlueprint.id || '__handoff__';
    currentValues = { ...getDefaultValuesForBlueprint(currentBlueprint), ...(h.values || {}) };
  } else {
    const desc = getBox(id);
    if (!desc?.blueprint) return;
    currentBlueprint = structuredClone(desc.blueprint);
    if (desc.fold3d && typeof desc.fold3d === 'object' && !currentBlueprint.fold3d) {
      currentBlueprint.fold3d = structuredClone(desc.fold3d);
    }
    currentValues = getDefaultValuesForBlueprint(currentBlueprint);
  }

  const saved = getFold3DConfig(currentModelId);
  const descNow = getBox(currentModelId);
  const baseFold = (descNow?.fold3d && typeof descNow.fold3d === 'object')
    ? descNow.fold3d
    : (currentBlueprint.fold3d && typeof currentBlueprint.fold3d === 'object' ? currentBlueprint.fold3d : {});
  currentFold3d = {
    rigMode: saved?.rigMode || baseFold.rigMode || undefined,
    rootPanelId: saved?.rootPanelId || baseFold.rootPanelId || '',
    orientation: saved?.orientation || baseFold.orientation || '',
    overrides: structuredClone(saved?.overrides || baseFold.overrides || {})
  };

  renderDimInputs();
  rebuild3D(true);
}

function handle3DState(st) {
  const pill = document.getElementById('s3d-clash-pill');
  const txt = document.getElementById('s3d-clash-text');
  const playBtn = document.getElementById('btn-s3d-play');
  const rng = document.getElementById('inp-s3d-fold');
  const lbl = document.getElementById('lbl-s3d-fold');

  if (typeof st?.progress === 'number') {
    currentFoldProgress = st.progress;
    const pct = Math.round(st.progress * 100);
    if (rng) rng.value = String(pct);
    if (lbl) lbl.textContent = `${pct}%`;
  }
  if (playBtn && typeof st?.isPlaying === 'boolean') {
    playBtn.textContent = st.isPlaying ? t('s3d.pause') : t('s3d.play');
  }
  if (pill && txt && st?.clash) {
    if (st.clash.hasCollision) {
      pill.setAttribute('data-state', 'clash');
      txt.textContent = st.clash.messages?.[0] || t('s3d.clashWarn');
    } else {
      pill.setAttribute('data-state', 'clear');
      txt.textContent = t('s3d.clashClear');
    }
  }
}

function bindEvents() {
  const selModel = document.getElementById('sel-s3d-model');
  selModel?.addEventListener('change', () => loadModelById(selModel.value));

  document.getElementById('inp-s3d-file')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const extracted = extractBlueprintFromCode(text);
      if (!extracted.ok || !extracted.blueprint) {
        throw new Error(extracted.error || 'Invalid blueprint file');
      }
      currentBlueprint = extracted.blueprint;
      currentSelectionKey = '__file__';
      currentModelId = currentBlueprint.id || file.name.replace(/\.(json|mjs|js)$/i, '');
      currentValues = getDefaultValuesForBlueprint(currentBlueprint);
      currentFold3d = structuredClone(currentBlueprint.fold3d || { rootPanelId: '', orientation: '', overrides: {} });
      renderDimInputs();
      rebuild3D(true);
      showToast(t('s3d.loadedToast'));
    } catch (err) {
      showToast(`FILE ERR: ${err.message}`);
    }
    e.target.value = '';
  });

  document.querySelectorAll('input[type="number"]').forEach(attachWheelGuard);

  document.getElementById('btn-s3d-play')?.addEventListener('click', () => {
    toggleFoldAnimation();
  });
  document.getElementById('btn-s3d-fit')?.addEventListener('click', () => fitCameraToCarton());

  const foldRng = document.getElementById('inp-s3d-fold');
  foldRng?.addEventListener('input', () => {
    const p = Number(foldRng.value) / 100;
    setFoldProgress3D(p);
  });

  document.getElementById('inp-s3d-caliper')?.addEventListener('change', (e) => {
    const v = Number(e.target.value);
    if (Number.isFinite(v) && v >= 0.2 && v <= 5) {
      currentCaliper = v;
      rebuild3D(false);
    }
  });

  document.querySelectorAll('#s3d-swatches .color-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#s3d-swatches .color-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentFillColor = btn.dataset.hex || '#E1D5C9';
      updateBoardColor3D(currentFillColor);
    });
  });

  document.getElementById('sel-s3d-root')?.addEventListener('change', (e) => {
    currentFold3d.rootPanelId = e.target.value;
    rebuild3D(true);
  });
  document.getElementById('sel-s3d-orient')?.addEventListener('change', (e) => {
    currentFold3d.orientation = e.target.value;
    rebuild3D(true);
  });

  document.getElementById('chk-node-enabled')?.addEventListener('change', (e) => {
    updateNodeOverride({ enabled: e.target.checked });
  });
  const syncAngle = (val) => {
    const n = Math.max(-180, Math.min(180, Number(val) || 0));
    const rng = document.getElementById('rng-node-angle');
    const inp = document.getElementById('inp-node-angle');
    const lbl = document.getElementById('lbl-node-angle');
    if (rng) rng.value = String(n);
    if (inp) inp.value = String(n);
    if (lbl) lbl.textContent = `${n}°`;
    updateNodeOverride({ angleDeg: n });
  };
  document.getElementById('rng-node-angle')?.addEventListener('input', (e) => syncAngle(e.target.value));
  document.getElementById('inp-node-angle')?.addEventListener('change', (e) => syncAngle(e.target.value));
  document.querySelectorAll('[data-quick-angle]').forEach(btn => {
    btn.addEventListener('click', () => syncAngle(btn.dataset.quickAngle));
  });

  const syncStage = () => {
    const t0 = Math.max(0, Math.min(0.95, Number(document.getElementById('inp-node-t0')?.value) || 0));
    const t1 = Math.max(t0 + 0.05, Math.min(1, Number(document.getElementById('inp-node-t1')?.value) || 1));
    updateNodeOverride({ stage: [Number(t0.toFixed(2)), Number(t1.toFixed(2))] });
  };
  document.getElementById('inp-node-t0')?.addEventListener('change', syncStage);
  document.getElementById('inp-node-t1')?.addEventListener('change', syncStage);

  document.getElementById('inp-node-zoff')?.addEventListener('change', (e) => {
    const z = Number(e.target.value);
    if (Number.isFinite(z)) updateNodeOverride({ zOffset: z });
  });
  document.getElementById('chk-node-skipclash')?.addEventListener('change', (e) => {
    updateNodeOverride({ skipClash: e.target.checked });
  });
  document.getElementById('btn-node-reset')?.addEventListener('click', () => {
    if (!selectedNodeId || !currentFold3d.overrides) return;
    delete currentFold3d.overrides[selectedNodeId];
    rebuild3D(false);
  });

  document.getElementById('btn-s3d-save')?.addEventListener('click', async () => {
    const saveBtn = document.getElementById('btn-s3d-save');
    const existing = getFold3DConfig(currentModelId) || getBox(currentModelId)?.fold3d || {};
    const payload = {
      ...(existing.rigMode ? { rigMode: existing.rigMode } : {}),
      rigMode: currentFold3d.rigMode || existing.rigMode || 'auto',
      ...(currentFold3d.rootPanelId ? { rootPanelId: currentFold3d.rootPanelId } : {}),
      ...(currentFold3d.orientation ? { orientation: currentFold3d.orientation } : {}),
      ...(currentFold3d.overrides && Object.keys(currentFold3d.overrides).length > 0
        ? { overrides: currentFold3d.overrides }
        : {})
    };

    // Always embed into Studio handoff blueprint if editing a draft handoff
    if (currentSelectionKey === '__handoff__' && currentBlueprint) {
      currentBlueprint.fold3d = structuredClone(payload);
      saveStudio3DHandoff(currentBlueprint, currentValues);
    }

    saveFold3DConfig(currentModelId, payload);
    showToast(t('s3d.savedToast'));
  });

  document.getElementById('btn-s3d-copy-json')?.addEventListener('click', async () => {
    const payload = {
      rootPanelId: currentFold3d.rootPanelId || currentRig?.diagnostics?.rootId,
      orientation: currentFold3d.orientation || currentRig?.diagnostics?.orientation,
      overrides: currentFold3d.overrides || {}
    };
    const text = JSON.stringify(payload, null, 2);
    try {
      await navigator.clipboard.writeText(text);
      showToast(t('s3d.copiedToast'));
    } catch {
      window.prompt('fold3d JSON:', text);
    }
  });

  document.getElementById('btn-s3d-reset-all')?.addEventListener('click', async () => {
    deleteFold3DConfig(currentModelId);
    if (currentBlueprint) delete currentBlueprint.fold3d;
    if (currentSelectionKey === '__handoff__' && currentBlueprint) {
      saveStudio3DHandoff(currentBlueprint, currentValues);
    }
    currentFold3d = { rootPanelId: '', orientation: '', overrides: {} };
    rebuild3D(true);
    showToast(t('s3d.resetToast'));
  });

  document.querySelectorAll('[data-lang-btn]').forEach(btn => {
    btn.addEventListener('click', () => {
      setLang(btn.dataset.langBtn);
      syncLangButtons();
      applyI18n(document);
      renderNodeInspector();
    });
  });

  document.getElementById('btn-s3d-theme')?.addEventListener('click', () => {
    const cur = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    const next = cur === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try { localStorage.setItem('mahafold_theme', next); } catch { /* ignore */ }
    notifyThemeChanged3D();
  });
}

function syncLangButtons() {
  const lang = getLang();
  document.querySelectorAll('[data-lang-btn]').forEach(b => {
    const active = b.dataset.langBtn === lang;
    b.classList.toggle('is-active', active);
    b.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
}

async function boot() {
  initRegistry();
  syncLangButtons();
  applyI18n(document);
  populateModelSelector();
  bindEvents();



  const params = new URLSearchParams(window.location.search);
  const reqBox = params.get('box');
  const fromStudio = params.get('from') === 'studio';
  const backBtn = document.getElementById('btn-s3d-back');
  if (backBtn) {
    if (fromStudio) {
      backBtn.href = '/tools/studio.html';
      backBtn.title = 'Back to Blueprint Studio';
    } else if (reqBox) {
      backBtn.href = '/#/3d-manager';
      backBtn.title = 'Back to 3D Manager';
    }
  }

  const pickInitialModelId = () => {
    if (fromStudio && loadStudio3DHandoff()) return '__handoff__';
    if (reqBox && getBox(reqBox)?.blueprint) return reqBox;
    if (getBox('rtebox')?.blueprint) return 'rtebox';
    const firstBp = allBoxes().find(b => b && b.blueprint);
    return firstBp ? firstBp.id : '';
  };

  let viewerMounted = false;
  const unlockAndMount = async () => {
    if (!viewerMounted) {
      const host = document.getElementById('s3d-canvas-host');
      await mountViewer3D(host, handle3DState);
      viewerMounted = true;
    }
    populateModelSelector();
    const initial = pickInitialModelId();
    const sel = document.getElementById('sel-s3d-model');
    if (sel && initial) sel.value = initial;
    if (initial) loadModelById(initial);
  };

  await unlockAndMount();
}

boot();
