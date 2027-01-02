import {
  curType, zoomLevel, panX, panY, isDragging, dragStart,
  setZoomLevel, setPanX, setPanY, setIsDragging, setDragStart,
  opts, fillColor, setFillColor, isHandleActive, setIsHandleActive,
  savedState, setCurType, ensureSavedState, removeSavedState,
  viewMode, foldProgress, boardCaliper, setViewMode, setFoldProgress, setBoardCaliper
} from './state.js';
import { SCALE, TB_WIDTH, updateCanvasFillColor } from './svg-utils.js';
import {
  exportSVG, exportPDF, copySVGToClipboard,
  autoFillExportFields, buildFilename, isExportBlockedByConstraints
} from './export.js';
import { regen } from './generators/index.js';
import {
  getBoxCutouts,
  setBoxCutouts,
  addBoxCutout,
  updateBoxCutout,
  duplicateBoxCutout,
  deleteBoxCutout,
  clearBoxCutouts,
  findPanelAtPoint,
  computeSnapOffset,
  evaluateWorkspaceCutouts,
  SNAP_THRESHOLD_MM
} from './cutouts.js';
import { getLastRenderContext, setSelectedCutoutOverlayState } from './render.js';
import { checkConstraints, rangeFor, snapToValidRange } from './constraints.js';
import {
  getBox, allBoxes, getCustomBox, deleteCustomBox,
  getDeletedBuiltinIds, restoreAllBuiltinBoxes, resetAllLocalCatalogData,
  updateBoxMeta, resetBoxMeta, getDefaultBoxMeta,
  updateBoxIcon, resetBoxIcon, getDefaultBoxIcon,
  getBoxCategoryGroup, DEFAULT_FILING_META
} from './registry.js';
import { normalizeThemeIconSvg } from './icon-utils.js';
import { bindHoldConfirm } from './hold-confirm.js';
import { generateStudioDescriptorCode } from './studio/codegen.js';
import { downloadTemplatePackage, importTemplatePackage } from './template-package.js';
import { initManager3D } from './studio/manager3d.js';
import {
  t, getLang, applyI18n, bindLangSwitchers,
  getLocalizedBoxLabel, getLocalizedBoxRole, DEFAULT_BOX_I18N
} from './i18n.js';
import {
  upgradeLegacyQueryRoute, parseRoute, navigate, onRouteChange
} from './router.js';
import {
  initDraftingCrosshair,
  bindInteractiveRuler,
  initRightClickGestures,
  initCommandPalette
} from './precision-ux.js';
import {
  animateHubEntrance,
  pulseMahaBrand,
  animateCatalogWorkspaceIn,
  animateDielinePlot,
  animateRecordSwitch,
  animateNumberReadout,
  animateViewModeSwitch,
  animateDialogIn,
  animateCatalogFilter
} from './motion.js';

let bootRevealComplete = false;
let animateNextInfoNums = false;
export function markBootRevealComplete() {
  bootRevealComplete = true;
}

export const TB_NATIVE_W = 1705.206;
export const TB_NATIVE_H = 142.135;

const SVG_NS = 'http://www.w3.org/2000/svg';

const MAHAFOLD_LOGO_PATHS = [
  'M 4 20 L 18 6 H 34 V 80 L 20 94 H 4 Z',
  'M 34 20 L 48 6 H 62 V 36 L 48 50 H 34 Z',
  'M 62 20 L 76 6 H 92 V 80 L 78 94 H 62 Z'
];

const HATCH_OFFSETS = [
  [8.404, 0, 0, 8.403],
  [16.807, 0, 0, 16.807],
  [25.210, 0, 0, 25.210],
  [33.614, 0, 0, 33.614],
  [42.017, 0, 0, 42.017],
  [45.547, 4.874, 4.937, 45.484],
  [45.547, 13.277, 13.341, 45.484],
  [45.547, 21.681, 21.744, 45.484],
  [45.547, 30.084, 30.148, 45.484],
  [45.547, 38.488, 38.551, 45.484]
];

function svgEl(tag, attrs = {}, textContent = null) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v !== undefined && v !== null) el.setAttribute(k, String(v));
  }
  if (textContent !== null) el.textContent = textContent;
  return el;
}

function drawMahafoldLogo(parent) {
  const logoGroup = svgEl('g', { id: 'TB_Logo', transform: 'translate(8, 2) scale(0.46)' });
  MAHAFOLD_LOGO_PATHS.forEach(d => {
    logoGroup.appendChild(svgEl('path', { d, class: 'tb-logo' }));
  });
  parent.appendChild(logoGroup);
}

let lastAutoSizeKey = '';
let lastComputedAutoSizeText = '';

function syncTbOverrideBadge() {
  const sizeInput = document.getElementById('inp-tb-size');
  const wrap = document.getElementById('tb-size-override-wrap');
  if (!sizeInput || !wrap) return;
  const overridden = sizeInput.dataset.userEdited === 'true';
  wrap.classList.toggle('is-hidden', !overridden);
}

export function updateInfo(w, h, infoText) {
  const bleed = Math.max(0, getVal('inp-bleed', 3));
  const grossW = Math.round((w + bleed * 2) * 10) / 10;
  const grossH = Math.round((h + bleed * 2) * 10) / 10;

  const sheetWEl = document.getElementById('sheet-w');
  const sheetHEl = document.getElementById('sheet-h');
  if (animateNextInfoNums) {
    animateNextInfoNums = false;
    animateNumberReadout(sheetWEl, w);
    animateNumberReadout(sheetHEl, h);
  } else {
    if (sheetWEl) sheetWEl.textContent = w;
    if (sheetHEl) sheetHEl.textContent = h;
  }

  const desc = getBox(curType);
  const dimsMatch = String(infoText || '').split('·')[1]?.trim() || '';
  const localName = getLocalizedBoxLabel(desc) || desc?.label || curType;
  const localizedInfo = dimsMatch ? `${localName} · ${dimsMatch}` : localName;

  const infoEl = document.getElementById('canvas-info');
  if (infoEl) infoEl.textContent = localizedInfo;

  const grossEl = document.getElementById('sheet-gross');
  if (grossEl) {
    grossEl.textContent = bleed > 0 ? `· ${t('editor.gross')} ${grossW} × ${grossH} mm (+2×${bleed})` : '';
  }

  const dimsOverlay = document.getElementById('dims-overlay');
  if (dimsOverlay) {
    dimsOverlay.title = `Net Knife-to-Knife: ${w} × ${h} mm | Gross w/ Bleed (${bleed} mm): ${grossW} × ${grossH} mm`;
  }

  const exportSummaryEl = document.getElementById('export-sheet-summary');
  if (exportSummaryEl) {
    exportSummaryEl.textContent = bleed > 0
      ? `${t('editor.netOpen')}: ${w} × ${h} mm · ${t('editor.gross')}: ${grossW} × ${grossH} mm`
      : `${t('editor.netOpen')}: ${w} × ${h} mm`;
  }

  const sizeInput = document.getElementById('inp-tb-size');
  if (dimsMatch) {
    lastComputedAutoSizeText = `Close: ${dimsMatch}\nOpen: ${w} × ${h} mm`;
  }
  const autoSizeKey = `${dimsMatch}|${w}x${h}`;
  if (
    dimsMatch &&
    sizeInput &&
    document.activeElement !== sizeInput &&
    (sizeInput.dataset.userEdited !== 'true' || !sizeInput.value.trim()) &&
    (autoSizeKey !== lastAutoSizeKey || !sizeInput.value.trim())
  ) {
    sizeInput.value = lastComputedAutoSizeText;
    lastAutoSizeKey = autoSizeKey;
  }
  syncTbOverrideBadge();
  refreshExportFilenamePreview();
}

export function getTitleBlockVals() {
  const swatches = [];
  for (let i = 1; i <= 6; i++) {
    const enEl = document.getElementById(`inp-tb-swatch-en-${i}`);
    const colEl = document.getElementById(`inp-tb-swatch-col-${i}`);
    const nameEl = document.getElementById(`inp-tb-swatch-name-${i}`);
    const active = Boolean(enEl?.checked);
    const color = colEl?.value || '#b3262a';
    const rawName = (nameEl?.value ?? '').trim();
    const label = active ? (rawName || color.toUpperCase()) : '-';
    swatches.push({ active, color, label });
  }

  return {
    item: document.getElementById('inp-tb-item')?.value ?? '',
    brand: document.getElementById('inp-tb-brand')?.value ?? '',
    material: document.getElementById('inp-tb-material')?.value ?? '',
    size: document.getElementById('inp-tb-size')?.value ?? '',
    color: (document.getElementById('inp-tb-color')?.value ?? '').trim() || '-',
    finishing: document.getElementById('inp-tb-finishing')?.value ?? '',
    qty: (document.getElementById('inp-tb-qty')?.value ?? '').trim() || '-',
    drawing: document.getElementById('inp-tb-drawing')?.value ?? '',
    date: document.getElementById('inp-tb-date')?.value ?? '',
    swatches
  };
}

function wrapCellText(rawVal, colW) {
  const rawStr = String(rawVal ?? '').trim() || '-';
  const maxChars = Math.max(8, Math.floor((colW - 14) / 5.4));
  const lines = [];

  const rawLines = rawStr.split(/\r?\n|\\n/);
  rawLines.forEach(rl => {
    const trimmed = rl.trim();
    if (!trimmed) return;
    const words = trimmed.split(/\s+/);
    let currentLine = '';
    words.forEach(word => {
      const candidate = currentLine ? `${currentLine} ${word}` : word;
      if (candidate.length > maxChars && currentLine) {
        lines.push(currentLine);
        currentLine = word;
      } else {
        currentLine = candidate;
      }
    });
    if (currentLine) lines.push(currentLine);
  });

  if (lines.length === 0) return ['-'];
  if (lines.length > 4) {
    const capped = lines.slice(0, 4);
    capped[3] = `${capped[3].slice(0, Math.max(1, maxChars - 1))}…`;
    return capped;
  }
  return lines;
}

export function genTitleBlock(parent, startX, startY, overrides = null) {
  if (!overrides && !opts.titleblock) return;

  const base = getTitleBlockVals();
  const v = overrides ? { ...base, ...overrides } : base;
  const swatches = Array.isArray(v.swatches) ? v.swatches : [];

  const scale = TB_WIDTH / TB_NATIVE_W;
  const tbGroup = svgEl('g', {
    id: 'KepalaGambar',
    transform: `translate(${Number(startX).toFixed(3)}, ${Number(startY).toFixed(3)}) scale(${scale.toFixed(6)})`
  });

  drawMahafoldLogo(tbGroup);
  tbGroup.appendChild(svgEl('text', {
    x: '116.066',
    y: '21.101',
    class: 'tb-title',
    'text-anchor': 'start'
  }, 'Technical Drawing'));

  tbGroup.appendChild(svgEl('rect', {
    x: '0.494',
    y: '59.875',
    width: '1144.073',
    height: '81.766',
    class: 'tb-line'
  }));

  const cols = [
    { label: 'Item', val: v.item, x: 0.494, w: 114.560, lx: 6.795 },
    { label: 'Brand', val: v.brand, x: 115.054, w: 114.603, lx: 121.356 },
    { label: 'Material', val: v.material, x: 229.657, w: 147.334, lx: 235.959 },
    { label: 'Size', val: v.size, x: 376.991, w: 144.078, lx: 383.293 },
    { label: 'Color', val: v.color, x: 521.069, w: 117.881, lx: 527.371 },
    { label: 'Finishing', val: v.finishing, x: 638.950, w: 201.894, lx: 645.251 },
    { label: 'Quantity', val: v.qty, x: 840.844, w: 97.228, lx: 847.146 },
    { label: 'Drawing By', val: v.drawing, x: 938.072, w: 99.434, lx: 944.373 },
    { label: 'Date', val: v.date, x: 1037.506, w: 107.061, lx: 1043.809 }
  ];

  cols.forEach((col, i) => {
    if (i > 0) {
      tbGroup.appendChild(svgEl('line', {
        x1: col.x,
        y1: '59.875',
        x2: col.x,
        y2: '141.641',
        class: 'tb-line'
      }));
    }

    tbGroup.appendChild(svgEl('text', {
      x: col.lx,
      y: '68.518',
      class: 'tb-label',
      'text-anchor': 'start'
    }, col.label));

    const lines = wrapCellText(col.val, col.w);
    const longestLen = Math.max(...lines.map(l => l.length), 1);
    const fontSize = Math.min(10.462, Math.max(7.2, (col.w - 12) / (longestLen * 0.58)));
    const lineHeight = fontSize * 1.15;
    const baseCenterY = lines.length >= 4 ? 108.5 : 106.538;
    const cx = col.x + col.w / 2;

    lines.forEach((lineText, li) => {
      const yPos = baseCenterY + (li - (lines.length - 1) / 2) * lineHeight;
      tbGroup.appendChild(svgEl('text', {
        x: cx.toFixed(3),
        y: yPos.toFixed(3),
        class: 'tb-val',
        'font-size': fontSize.toFixed(3)
      }, lineText));
    });
  });

  tbGroup.appendChild(svgEl('rect', {
    x: '1144.567',
    y: '59.875',
    width: '273.282',
    height: '81.766',
    class: 'tb-line--dark'
  }));

  const SWATCH_X0 = 1144.567;
  const SWATCH_Y = 59.875;
  const SWATCH_W = 45.547;
  const SWATCH_H = 45.484;

  for (let i = 0; i < 6; i++) {
    const slot = swatches[i] || { active: false, color: '#b3262a', label: '-' };
    const sx = SWATCH_X0 + i * SWATCH_W;

    if (slot.active) {
      tbGroup.appendChild(svgEl('rect', {
        x: sx.toFixed(3),
        y: SWATCH_Y,
        width: SWATCH_W,
        height: SWATCH_H,
        fill: slot.color || '#b3262a',
        class: 'tb-swatch-rect'
      }));
    } else {
      tbGroup.appendChild(svgEl('rect', {
        x: sx.toFixed(3),
        y: SWATCH_Y,
        width: SWATCH_W,
        height: SWATCH_H,
        class: 'tb-empty-slot'
      }));
      const hatchGrp = svgEl('g', { class: 'tb-hatch' });
      HATCH_OFFSETS.forEach(([dx1, dy1, dx2, dy2]) => {
        hatchGrp.appendChild(svgEl('line', {
          x1: (sx + dx1).toFixed(3),
          y1: (SWATCH_Y + dy1).toFixed(3),
          x2: (sx + dx2).toFixed(3),
          y2: (SWATCH_Y + dy2).toFixed(3),
          class: 'tb-hatch-line'
        }));
      });
      tbGroup.appendChild(hatchGrp);
    }

    const labelStr = (slot.active ? (slot.label || '-') : '-').trim() || '-';
    const lblFontSize = Math.min(10.462, Math.max(6.2, 40 / Math.max(1, labelStr.length * 0.58)));
    tbGroup.appendChild(svgEl('text', {
      x: (sx + SWATCH_W / 2).toFixed(3),
      y: '123.504',
      class: 'tb-val',
      'font-size': lblFontSize.toFixed(3)
    }, labelStr));
  }

  const approvals = [
    { x: 1417.849, lx: 1424.151, title: 'Approved by Sales' },
    { x: 1561.297, lx: 1567.598, title: 'Approved by QC' }
  ];

  approvals.forEach(ap => {
    tbGroup.appendChild(svgEl('rect', {
      x: ap.x,
      y: '59.875',
      width: '143.448',
      height: '81.766',
      class: 'tb-line--dark'
    }));
    tbGroup.appendChild(svgEl('text', {
      x: ap.lx,
      y: '68.518',
      class: 'tb-label',
      'text-anchor': 'start'
    }, ap.title));
    tbGroup.appendChild(svgEl('text', {
      x: ap.lx,
      y: '131.439',
      class: 'tb-label',
      'text-anchor': 'start'
    }, 'Date'));
  });

  parent.appendChild(tbGroup);
  return tbGroup;
}

const DEFAULT_CUSTOM_ICON = `
  <svg class="bt-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
    <rect x="4" y="4" width="16" height="16" />
    <line x1="4" y1="12" x2="20" y2="12" stroke-dasharray="2 2" />
    <line x1="12" y1="4" x2="12" y2="20" stroke-dasharray="2 2" />
  </svg>
`;

function sanitizeIconSvg(rawSvg) {
  const res = normalizeThemeIconSvg(String(rawSvg || DEFAULT_CUSTOM_ICON));
  return res.ok ? res.svg : DEFAULT_CUSTOM_ICON;
}

function getFilingMeta(id) {
  const desc = getBox(id);
  const def = DEFAULT_FILING_META[id];
  const slug = String(id || 'REC').replace(/[^a-zA-Z0-9]/g, '').slice(0, 3).toUpperCase() || 'REC';
  return {
    code: desc?.code || def?.code || `DL-${slug}-C`,
    customId: desc?.customId || id || 'rec',
    role: getLocalizedBoxRole(desc) || desc?.role || def?.role || 'CUSTOM / SPEC'
  };
}

const SWATCH_COLORS = {
  kraft: '#E1D5C9',
  paper: '#F6F4EF',
  carbon: '#151515',
  accent: '#0B6670',
  stone: '#D4CFC5'
};

let statusTimer = null;
export function showStatus(msg) {
  const el = document.getElementById('status');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  if (statusTimer) clearTimeout(statusTimer);
  statusTimer = setTimeout(() => el.classList.remove('show'), 2300);
}

export function getVal(id, fallback = 0) {
  const el = document.getElementById(id);
  if (!el) return fallback;
  const raw = String(el.value ?? '').trim();
  if (!raw) return fallback;
  const n = parseFloat(raw);
  return Number.isFinite(n) ? n : fallback;
}

const BUILTIN_STATIC_PARAM_KEYS = new Set([
  'L', 'W', 'H', 'bleed', 'vent', 'topfold', 'rim', 'hw', 'hh', 'size', 'caliper'
]);

export function getExtraParamDefs(desc) {
  if (!Array.isArray(desc?.params)) return [];
  return desc.params.filter(p => p && p.key && !BUILTIN_STATIC_PARAM_KEYS.has(p.key));
}

function attachWheelGuard(inp) {
  if (!inp || inp.dataset.wheelGuard === '1') return;
  inp.dataset.wheelGuard = '1';
  inp.addEventListener('wheel', e => {
    if (document.activeElement === inp) {
      e.preventDefault();
      inp.blur();
    }
  }, { passive: false });
}

let activeExportFormat = 'svg';
function refreshExportFilenamePreview() {
  const fnEl = document.getElementById('export-filename-preview');
  if (fnEl) {
    fnEl.textContent = buildFilename(activeExportFormat);
  }
}

export function updateConstraintsUI() {
  const desc = getBox(curType);
  const msgEl = document.getElementById('constraint-msg');
  const btnCopySvg = document.getElementById('btn-copy-svg');
  const btnExportConfirm = document.getElementById('btn-export-confirm');
  const exportBanner = document.getElementById('export-constraint-banner');
  const extraDefs = getExtraParamDefs(desc);

  ['L', 'W', 'H', 'rim', ...extraDefs.map(p => p.key)].forEach(k => {
    const hintEl = document.getElementById(`hint-${k}`);
    const inputEl = document.getElementById(`inp-${k}`);
    if (hintEl) hintEl.textContent = '';
    if (inputEl) {
      inputEl.classList.remove('field-input--invalid', 'field-input--warning');
    }
  });

  if (!desc) {
    if (msgEl) {
      msgEl.className = 'constraint-msg is-hidden';
      msgEl.textContent = '';
    }
    if (btnCopySvg) btnCopySvg.disabled = false;
    if (btnExportConfirm) btnExportConfirm.disabled = false;
    if (exportBanner) exportBanner.classList.add('is-hidden');
    return;
  }

  const rawInputs = {
    L: getVal('inp-L', NaN),
    W: getVal('inp-W', NaN),
    H: getVal('inp-H', NaN),
    rim: getVal('inp-rim', NaN),
    bleed: getVal('inp-bleed', NaN)
  };

  const values = {
    L: Number.isFinite(rawInputs.L) ? rawInputs.L : (savedState[curType]?.L ?? 120),
    W: Number.isFinite(rawInputs.W) ? rawInputs.W : (savedState[curType]?.W ?? 150),
    H: Number.isFinite(rawInputs.H) ? rawInputs.H : (savedState[curType]?.H ?? 60),
    rim: Number.isFinite(rawInputs.rim) ? rawInputs.rim : (savedState[curType]?.rim ?? 7),
    bleed: Number.isFinite(rawInputs.bleed) ? rawInputs.bleed : (savedState[curType]?.bleed ?? 3)
  };

  extraDefs.forEach(p => {
    const raw = getVal(`inp-${p.key}`, NaN);
    rawInputs[p.key] = raw;
    values[p.key] = Number.isFinite(raw) ? raw : (savedState[curType]?.[p.key] ?? Number(p.def ?? 0));
  });

  const rules = Array.isArray(desc.constraints) ? desc.constraints : [];
  const hardRules = rules.filter(r => r.severity !== 'warn');
  const boundErrors = [];
  const paramKeys = new Set(Array.isArray(desc.params) ? desc.params.map(p => p?.key).filter(Boolean) : []);
  const hasExplicitParams = paramKeys.size > 0;
  const baseParamsToCheck = hasExplicitParams
    ? ['L', 'W', 'H', 'rim'].filter(k => paramKeys.has(k))
    : (curType === 'sleeve'
      ? ['L', 'W']
      : (curType === 'trayhollowwall' ? ['L', 'W', 'H', 'rim'] : ['L', 'W', 'H']));
  const paramsToCheck = [...baseParamsToCheck, ...extraDefs.map(p => p.key)];

  paramsToCheck.forEach(param => {
    const rawDef = desc.params?.find(p => p.key === param) || {};
    const pDef = {
      ...rawDef,
      min: Number.isFinite(Number(rawDef.min)) ? Number(rawDef.min) : 10,
      max: Number.isFinite(Number(rawDef.max)) ? Number(rawDef.max) : 2000
    };
    const unitStr = rawDef.unit || 'mm';
    const inp = document.getElementById(`inp-${param}`);
    if (inp) {
      if (Number.isFinite(pDef.min)) inp.min = String(pDef.min);
      if (Number.isFinite(pDef.max)) inp.max = String(pDef.max);
    }

    const rHard = rangeFor(param, hardRules, values, pDef);
    const rAll = rangeFor(param, rules, values, pDef);
    const rDisplay = rAll.empty ? rHard : rAll;
    const hintEl = document.getElementById(`hint-${param}`);
    if (hintEl) {
      if (rHard.empty) {
        hintEl.textContent = 'No valid range';
        if (inp) inp.classList.add('field-input--invalid');
      } else if (rules.length > 0 || desc.isCustom || rDisplay.min > pDef.min || rDisplay.max < pDef.max) {
        const minStr = Number.isFinite(rDisplay.min) ? `${Math.round(rDisplay.min * 10) / 10}` : '0';
        const maxStr = Number.isFinite(rDisplay.max) ? `${Math.round(rDisplay.max * 10) / 10}` : '∞';
        hintEl.textContent = `${minStr}–${maxStr} ${unitStr}`;
      }
    }

    const rawVal = rawInputs[param];
    if (!Number.isFinite(rawVal)) {
      if (inp) inp.classList.add('field-input--invalid');
      boundErrors.push({
        severity: 'error',
        params: [param],
        message: `${param} is required (${pDef.min}–${pDef.max} ${unitStr}).`
      });
    } else if (rawVal < pDef.min - 1e-6 || rawVal > pDef.max + 1e-6) {
      if (inp) inp.classList.add('field-input--invalid');
      boundErrors.push({
        severity: 'error',
        params: [param],
        message: `${param} (${rawVal} ${unitStr}) must be between ${pDef.min} and ${pDef.max} ${unitStr}.`
      });
    }
  });

  const inpBleed = document.getElementById('inp-bleed');
  if (inpBleed) inpBleed.classList.remove('field-input--invalid');
  if (!Number.isFinite(rawInputs.bleed) || rawInputs.bleed < 0 || rawInputs.bleed > 20) {
    if (inpBleed) inpBleed.classList.add('field-input--invalid');
    boundErrors.push({
      severity: 'error',
      params: ['bleed'],
      message: 'Bleed must be between 0 and 20 mm.'
    });
  }

  const ruleViolations = rules.length > 0 ? checkConstraints(rules, values) : [];
  const allViolations = [...boundErrors, ...ruleViolations];

  allViolations.forEach(v => {
    const cls = v.severity === 'warn' ? 'field-input--warning' : 'field-input--invalid';
    (v.params || []).forEach(p => {
      const inp = document.getElementById(`inp-${p}`);
      if (inp) {
        if (cls === 'field-input--invalid') {
          inp.classList.remove('field-input--warning');
          inp.classList.add('field-input--invalid');
        } else if (!inp.classList.contains('field-input--invalid')) {
          inp.classList.add('field-input--warning');
        }
      }
    });
  });

  const hasHardError = allViolations.some(v => v.severity !== 'warn');

  if (msgEl) {
    if (allViolations.length === 0) {
      msgEl.className = 'constraint-msg is-hidden';
      msgEl.innerHTML = '';
    } else {
      msgEl.className = `constraint-msg ${hasHardError ? 'constraint-msg--error' : 'constraint-msg--warn'}`;
      msgEl.innerHTML = '';
      const list = document.createElement('div');
      list.className = 'constraint-msg-list';
      allViolations.forEach(v => {
        const item = document.createElement('div');
        item.textContent = v.message;
        list.appendChild(item);
      });
      msgEl.appendChild(list);

      if (hasHardError) {
        const snapBtn = document.createElement('button');
        snapBtn.type = 'button';
        snapBtn.className = 'k-btn constraint-snap-btn';
        snapBtn.textContent = t('editor.snapBtn');
        snapBtn.addEventListener('click', () => {
          const snapped = snapToValidRange(values, hardRules, desc.params);
          paramsToCheck.forEach(k => {
            if (Number.isFinite(snapped[k])) {
              const el = document.getElementById(`inp-${k}`);
              if (el) el.value = String(snapped[k]);
              if (savedState[curType]) savedState[curType][k] = snapped[k];
            }
          });
          if (inpBleed && (!Number.isFinite(rawInputs.bleed) || rawInputs.bleed < 0 || rawInputs.bleed > 20)) {
            const clampedBleed = Math.min(20, Math.max(0, Number.isFinite(rawInputs.bleed) ? rawInputs.bleed : 3));
            inpBleed.value = String(clampedBleed);
            if (savedState[curType]) savedState[curType].bleed = clampedBleed;
          }
          regen();
          updateConstraintsUI();
        });
        msgEl.appendChild(snapBtn);
      }
    }
  }

  if (exportBanner) {
    if (hasHardError) {
      exportBanner.textContent = allViolations.find(v => v.severity !== 'warn')?.message || 'Invalid dimensions';
      exportBanner.classList.remove('is-hidden');
    } else {
      exportBanner.textContent = '';
      exportBanner.classList.add('is-hidden');
    }
  }

  if (btnCopySvg) btnCopySvg.disabled = hasHardError;
  if (btnExportConfirm) btnExportConfirm.disabled = hasHardError;
}

export function applyTransform() {
  const s = document.getElementById('svg-canvas');
  if (!s) return;
  s.style.transform = `translate(${panX}px, ${panY}px) scale(${zoomLevel})`;
  const zv = document.getElementById('zoom-val');
  if (zv) zv.textContent = Math.round(zoomLevel * 100) + '%';
}

export function zoom(delta) {
  setZoomLevel(Math.max(0.15, Math.min(5, zoomLevel + delta)));
  applyTransform();
}

export function resetView() {
  setZoomLevel(1);
  setPanX(0);
  setPanY(0);
  applyTransform();
}

export function fitView() {
  const cw = document.getElementById('canvas-wrap');
  const s = document.getElementById('svg-canvas');
  if (!cw || !s) return;
  const rect = cw.getBoundingClientRect();
  if (rect.width <= 20 || rect.height <= 20) return;

  const padX = 48;
  const padY = 88;
  const availW = Math.max(120, rect.width - padX);
  const availH = Math.max(120, rect.height - padY);

  const svgW = (parseFloat(s.dataset.sheetW) || 200) * SCALE;
  const svgH = (parseFloat(s.dataset.sheetH) || 200) * SCALE;

  const scale = Math.min(availW / svgW, availH / svgH, 2.2);
  setZoomLevel(Math.max(0.15, Number(scale.toFixed(3))));
  setPanX(0);
  setPanY(-14);
  applyTransform();
}

function downloadBoxBackupJs(rec) {
  if (!rec) return;
  const isBlueprint = Boolean(rec.blueprint);
  const content = isBlueprint
    ? generateStudioDescriptorCode(rec)
    : JSON.stringify(rec, null, 2);
  const mime = isBlueprint ? 'text/javascript;charset=utf-8' : 'application/json;charset=utf-8';
  const ext = isBlueprint ? 'backup.js' : 'backup.json';
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.download = `${rec.id || 'dieline'}.${ext}`;
  a.href = url;
  a.click();
  URL.revokeObjectURL(url);
}

export function initEventListeners() {
  bindLangSwitchers(document);

  let activeCatalogCat = 'ALL';
  let activeMgrFilter = 'all';
  let selectedMgrBoxId = 'rtebox';
  let hubAnimatedOnce = false;

  const tbDateInp = document.getElementById('inp-tb-date');
  if (tbDateInp && !tbDateInp.value.trim()) {
    tbDateInp.value = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  // ── Theme Toggles (Synced across all views) ─────────────────────────────
  const syncThemeButtons = () => {
    const root = document.documentElement;
    const isDark = root.getAttribute('data-theme') === 'dark';
    const lbl = isDark ? t('nav.themeDark') : t('nav.themeLight');
    document.querySelectorAll('.js-theme-toggle').forEach(btn => {
      btn.textContent = lbl;
    });
  };
  syncThemeButtons();

  let viewer3dModPromise = null;
  let viewer3dReady = false;
  const loadViewer3D = () => {
    if (!viewer3dModPromise) {
      viewer3dModPromise = import('./viewer3d/viewer3d.js');
    }
    return viewer3dModPromise;
  };

  document.querySelectorAll('.js-theme-toggle').forEach(btn => {
    btn.addEventListener('click', () => {
      const root = document.documentElement;
      const isDark = root.getAttribute('data-theme') === 'dark';
      const nextTheme = isDark ? 'light' : 'dark';
      root.setAttribute('data-theme', nextTheme);
      try {
        localStorage.setItem('mahafold_theme', nextTheme);
      } catch {
        // ignore storage error
      }
      syncThemeButtons();
      updateCanvasFillColor(fillColor);
      if (viewer3dReady && viewMode === '3d') {
        loadViewer3D().then(v3d => v3d.notifyThemeChanged3D());
      }
    });
  });

  // ── Hub Launcher Actions ────────────────────────────────────────────────
  document.getElementById('hub-card-dieline')?.addEventListener('click', () => {
    navigate('#/dieline');
  });

  document.getElementById('hub-card-studio')?.addEventListener('click', () => {
    window.location.href = '/studio';
  });

  document.getElementById('hub-card-manager')?.addEventListener('click', () => {
    navigate('#/manager');
  });

  // ── Page 3: Dieline Catalog Grid, Search, Category Filter & Scroll-Ruler ─
  const catalogGrid = document.getElementById('catalog-grid');
  const catalogSearchInp = document.getElementById('inp-search-dieline');
  const catalogScrollPane = document.getElementById('catalog-scroll-pane');
  const rulerCarriage = document.getElementById('ruler-carriage');
  const rulerTrack = document.getElementById('ruler-track');

  const syncRulerCarriage = () => {
    if (!catalogScrollPane || !rulerCarriage || !rulerTrack) return;
    const maxScroll = Math.max(0, catalogScrollPane.scrollHeight - catalogScrollPane.clientHeight);
    const ratio = maxScroll > 0 ? Math.min(1, Math.max(0, catalogScrollPane.scrollTop / maxScroll)) : 0;
    const maxY = Math.max(0, rulerTrack.clientHeight - rulerCarriage.offsetHeight);
    rulerCarriage.style.transform = `translateY(${Math.round(ratio * maxY)}px)`;
  };

  const applyCatalogFilter = () => {
    if (!catalogGrid) return;
    const q = (catalogSearchInp?.value || '').trim().toLowerCase();
    let visibleCount = 0;

    catalogGrid.querySelectorAll('.cat-card').forEach(card => {
      const catMatch = activeCatalogCat === 'ALL' || card.dataset.cat === activeCatalogCat;
      const qMatch = !q || (card.dataset.searchText || '').includes(q);
      const visible = catMatch && qMatch;
      card.classList.toggle('is-hidden', !visible);
      if (visible) visibleCount++;
    });

    const countEl = document.getElementById('catalog-count');
    if (countEl) countEl.textContent = t('catalog.count', { count: visibleCount });
    document.getElementById('catalog-empty')?.classList.toggle('is-hidden', visibleCount > 0);
    requestAnimationFrame(syncRulerCarriage);
  };

  const CAT_SORT_ORDER = { CARTON: 0, TRAY: 1, GABLE: 2, CARRIER: 3, CUSTOM: 4 };
  const catalogSortSel = document.getElementById('sel-catalog-sort');

  const renderCatalogGrid = () => {
    if (!catalogGrid) return;
    const sortMode = catalogSortSel?.value || 'default';
    const rawBoxes = allBoxes();
    const boxes = rawBoxes.map((b, idx) => ({ b, idx })).sort((a, z) => {
      if (sortMode === 'updated') {
        const ta = Number(a.b.updatedAt || a.b.createdAt || 0);
        const tz = Number(z.b.updatedAt || z.b.createdAt || 0);
        if (tz !== ta) return tz - ta;
        return a.idx - z.idx;
      }
      if (sortMode === 'az' || sortMode === 'za') {
        const na = getLocalizedBoxLabel(a.b);
        const nz = getLocalizedBoxLabel(z.b);
        const cmp = na.localeCompare(nz, undefined, { sensitivity: 'base', numeric: true });
        return sortMode === 'az' ? cmp : -cmp;
      }
      if (sortMode === 'category') {
        const ca = CAT_SORT_ORDER[getBoxCategoryGroup(a.b)] ?? 99;
        const cz = CAT_SORT_ORDER[getBoxCategoryGroup(z.b)] ?? 99;
        if (ca !== cz) return ca - cz;
        return getLocalizedBoxLabel(a.b).localeCompare(getLocalizedBoxLabel(z.b), undefined, { sensitivity: 'base', numeric: true });
      }
      return a.idx - z.idx;
    }).map(x => x.b);
    catalogGrid.innerHTML = '';

    boxes.forEach(desc => {
      const nameLocal = getLocalizedBoxLabel(desc);
      const roleLocal = getLocalizedBoxRole(desc);
      const meta = getFilingMeta(desc.id);
      const cat = getBoxCategoryGroup(desc);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cat-card';
      btn.dataset.type = desc.id;
      btn.dataset.cat = cat;
      btn.dataset.searchText = [
        desc.label, desc.labelId, DEFAULT_BOX_I18N[desc.id]?.labelId || '',
        desc.role, desc.roleId, DEFAULT_BOX_I18N[desc.id]?.roleId || '',
        meta.code, meta.customId, desc.id, cat
      ].join(' ').toLowerCase();

      const stage = document.createElement('span');
      stage.className = 'cat-card-stage';
      stage.setAttribute('aria-hidden', 'true');
      stage.innerHTML = sanitizeIconSvg(desc.icon);

      const metaBox = document.createElement('span');
      metaBox.className = 'cat-card-meta';

      const nameEl = document.createElement('span');
      nameEl.className = 'cat-card-name';
      nameEl.textContent = nameLocal;

      const idEl = document.createElement('span');
      idEl.className = 'cat-card-id';
      idEl.textContent = meta.code;

      const typeEl = document.createElement('span');
      typeEl.className = 'cat-card-type';
      typeEl.textContent = roleLocal;

      metaBox.appendChild(nameEl);
      metaBox.appendChild(idEl);
      metaBox.appendChild(typeEl);

      btn.appendChild(stage);
      btn.appendChild(metaBox);

      btn.addEventListener('click', () => {
        navigate(`#/dieline/${encodeURIComponent(desc.id)}`);
      });

      catalogGrid.appendChild(btn);
    });

    applyCatalogFilter();
  };

  const setCatalogCategory = (cat) => {
    activeCatalogCat = cat || 'ALL';
    document.querySelectorAll('.cat-chip').forEach(c => {
      c.classList.toggle('is-active', c.dataset.cat === activeCatalogCat);
    });
    document.querySelectorAll('.ruler-stop').forEach(s => {
      s.classList.toggle('is-active', s.dataset.rulerCat === activeCatalogCat);
    });
    if (catalogScrollPane) catalogScrollPane.scrollTop = 0;
    applyCatalogFilter();
    if (bootRevealComplete) animateCatalogFilter();
  };

  document.querySelectorAll('.cat-chip').forEach(chip => {
    chip.addEventListener('click', () => setCatalogCategory(chip.dataset.cat));
  });
  catalogSortSel?.addEventListener('change', () => {
    renderCatalogGrid();
    if (bootRevealComplete) animateCatalogFilter();
  });
  document.querySelectorAll('.ruler-stop').forEach(stop => {
    stop.addEventListener('click', () => setCatalogCategory(stop.dataset.rulerCat));
  });

  catalogSearchInp?.addEventListener('input', () => {
    applyCatalogFilter();
    if (bootRevealComplete) animateCatalogFilter();
  });

  // Interactive Vertical Scroll-Ruler Scrubber (Drag + Vernier Hover + Wheel)
  const catalogRuler = bindInteractiveRuler({
    trackEl: rulerTrack,
    scrollPaneEl: catalogScrollPane,
    carriageEl: rulerCarriage
  });
  // Keep syncRulerCarriage pointing cleanly at the interactive ruler
  const syncCatalogRulerNow = () => catalogRuler.syncCarriage();

  // Replay MAHA logo animation on brand lockup hover / click
  const hubBrandEl = document.getElementById('hub-brand');
  let lastBrandPulse = 0;
  const triggerBrandPulse = () => {
    const now = Date.now();
    if (now - lastBrandPulse < 450) return;
    lastBrandPulse = now;
    pulseMahaBrand(hubBrandEl);
  };
  hubBrandEl?.addEventListener('mouseenter', triggerBrandPulse);
  hubBrandEl?.addEventListener('click', triggerBrandPulse);

  // ── Page 4: Generator Workspace, Quick-Switcher, 2D/3D & Sidebar Tool ───
  const quickSwitchBtn = document.getElementById('btn-quick-switch');
  const quickSwitchPop = document.getElementById('quick-switch-popover');

  const closeQuickSwitch = () => {
    quickSwitchPop?.classList.add('is-hidden');
    quickSwitchBtn?.setAttribute('aria-expanded', 'false');
  };

  const renderQuickSwitchPopover = () => {
    if (!quickSwitchPop) return;
    quickSwitchPop.innerHTML = '';
    allBoxes().forEach(desc => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `qs-item ${desc.id === curType ? 'is-active' : ''}`;
      btn.setAttribute('role', 'option');
      btn.setAttribute('aria-selected', String(desc.id === curType));

      const nameSpan = document.createElement('span');
      nameSpan.textContent = getLocalizedBoxLabel(desc);

      const codeSpan = document.createElement('span');
      codeSpan.className = 'qs-code';
      codeSpan.textContent = getFilingMeta(desc.id).code;

      btn.appendChild(nameSpan);
      btn.appendChild(codeSpan);
      btn.addEventListener('click', () => {
        closeQuickSwitch();
        navigate(`#/dieline/${encodeURIComponent(desc.id)}`);
      });
      quickSwitchPop.appendChild(btn);
    });
  };

  quickSwitchBtn?.addEventListener('click', e => {
    e.stopPropagation();
    const isHidden = quickSwitchPop?.classList.contains('is-hidden');
    if (isHidden) {
      renderQuickSwitchPopover();
      quickSwitchPop?.classList.remove('is-hidden');
      quickSwitchBtn.setAttribute('aria-expanded', 'true');
    } else {
      closeQuickSwitch();
    }
  });

  document.addEventListener('click', e => {
    if (!e.target.closest('#editor-title-wrap') && !e.target.closest('.editor-title-wrap')) {
      closeQuickSwitch();
    }
  });

  // Right Sidebar Collapse (Desktop) & Drawer (Mobile)
  const editorWorkspace = document.getElementById('editor-workspace');
  const editorSidebar = document.getElementById('editor-sidebar');
  const mobileOverlay = document.getElementById('mobile-overlay');
  const btnToggleSidebar = document.getElementById('btn-toggle-sidebar');

  const closeMobileDrawer = () => {
    editorSidebar?.classList.remove('mobile-open');
    mobileOverlay?.classList.remove('active');
  };

  btnToggleSidebar?.addEventListener('click', () => {
    if (window.innerWidth <= 960) {
      const willOpen = !editorSidebar?.classList.contains('mobile-open');
      editorSidebar?.classList.toggle('mobile-open', willOpen);
      mobileOverlay?.classList.toggle('active', willOpen);
    } else {
      const collapsed = editorWorkspace?.classList.toggle('is-sidebar-collapsed');
      btnToggleSidebar.setAttribute('aria-expanded', String(!collapsed));
      requestAnimationFrame(() => {
        if (viewMode === '2d') fitView();
      });
    }
  });

  mobileOverlay?.addEventListener('click', closeMobileDrawer);
  document.getElementById('btn-close-right-drawer')?.addEventListener('click', closeMobileDrawer);

  window.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      closeQuickSwitch();
      closeMobileDrawer();
    }
  });

  // Context-Aware 2D vs 3D Mode Switching
  const getCurrentBoxValues = () => {
    const base = {
      L: getVal('inp-L', 120),
      W: getVal('inp-W', 150),
      H: getVal('inp-H', 60),
      rim: getVal('inp-rim', 7),
      bleed: getVal('inp-bleed', 3),
      topfold: getVal('inp-topfold', 40),
      handle: isHandleActive,
      hw: getVal('inp-hw', 80),
      hh: getVal('inp-hh', 25)
    };
    const desc = getBox(curType);
    getExtraParamDefs(desc).forEach(p => {
      const defVal = Number.isFinite(Number(p.def)) ? Number(p.def) : 0;
      base[p.key] = getVal('inp-' + p.key, defVal);
    });
    return base;
  };

  const handle3DStateUpdate = (st) => {
    const playBtn = document.getElementById('btn-fold-play');
    const clashBadge = document.getElementById('clash-badge');
    const clashText = document.getElementById('clash-badge-text');
    const foldInp = document.getElementById('inp-fold-progress');
    const foldValEl = document.getElementById('fold-val');

    if (typeof st?.progress === 'number') {
      const pct = Math.round(st.progress * 100);
      setFoldProgress(st.progress);
      if (foldInp) foldInp.value = String(pct);
      if (foldValEl) foldValEl.textContent = `${pct}%`;
    }
    if (playBtn && typeof st?.isPlaying === 'boolean') {
      playBtn.textContent = st.isPlaying ? '❚❚ Pause' : '▶ Play';
    }
    if (clashBadge && clashText && st?.clash) {
      if (st.clash.hasCollision) {
        clashBadge.setAttribute('data-state', 'clash');
        clashText.textContent = st.clash.messages[0] || 'Flap Clash Detected';
      } else {
        clashBadge.setAttribute('data-state', 'clear');
        clashText.textContent = t('editor.clashClear');
      }
    }
  };

  let selectedCutoutId = null;
  let cutoutDrag = null;
  let cutoutDragRaf = 0;

  const updateCutoutWarningEl = (item) => {
    const warnEl = document.getElementById('cutout-warning');
    if (!warnEl) return;
    if (!item || item.status === 'ok') {
      warnEl.textContent = '';
      warnEl.classList.add('is-hidden');
      warnEl.classList.remove('is-overflow');
      return;
    }
    warnEl.classList.remove('is-hidden');
    warnEl.classList.toggle('is-overflow', item.status === 'overflow');
    const mmStr = Number(item.minClearance).toFixed(1);
    warnEl.textContent = item.status === 'overflow'
      ? t('editor.cutWarnOverflow', { panel: item.panel?.name || 'PANEL', mm: mmStr })
      : t('editor.cutWarnNear', { mm: mmStr });
  };

  const formatCutoutSummary = (c) => {
    const base = c.shape === 'circle'
      ? `Ø${c.diameter}`
      : (c.shape === 'rounded_rect' ? `${c.w}×${c.h} r${c.r}` : `${c.w}×${c.h}`);
    const rot = c.rotation === 90 && c.shape !== 'circle' ? ' 90°' : '';
    const arr = (c.cols > 1 || c.rows > 1) ? ` · ${c.cols}×${c.rows}` : '';
    return `${base}${rot}${arr}`;
  };

  const syncCutoutsPanelUI = () => {
    const ctx = getLastRenderContext();
    const panels = ctx?.panels || [];
    const items = ctx?.evaluatedCutouts || [];

    if (selectedCutoutId && !items.some(it => it.cutout.id === selectedCutoutId)) {
      selectedCutoutId = null;
      setSelectedCutoutOverlayState({ selectedId: null, snapGuides: null });
    }

    const countEl = document.getElementById('cutouts-count');
    const clearBtn = document.getElementById('btn-cutout-clear');
    const emptyEl = document.getElementById('cutout-empty');
    const listEl = document.getElementById('cutout-list');
    const editorEl = document.getElementById('cutout-editor');

    if (countEl) countEl.textContent = String(items.length);
    if (clearBtn) clearBtn.classList.toggle('is-hidden', items.length === 0);
    if (emptyEl) emptyEl.classList.toggle('is-hidden', items.length > 0);

    if (listEl) {
      listEl.innerHTML = '';
      items.forEach((item, idx) => {
        const c = item.cutout;
        const row = document.createElement('div');
        row.className = 'cutout-item'
          + (c.id === selectedCutoutId ? ' is-selected' : '')
          + (item.status === 'warn' ? ' is-warn' : '')
          + (item.status === 'overflow' ? ' is-overflow' : '');
        row.setAttribute('role', 'listitem');

        const main = document.createElement('div');
        main.className = 'cutout-item-main';
        const title = document.createElement('div');
        title.className = 'cutout-item-title';
        title.textContent = `#${idx + 1} · ${formatCutoutSummary(c)}`;
        const meta = document.createElement('div');
        meta.className = 'cutout-item-meta';
        const pSpan = document.createElement('span');
        pSpan.textContent = item.panel?.name || 'FREE';
        meta.appendChild(pSpan);
        if (item.status !== 'ok') {
          const wSpan = document.createElement('span');
          wSpan.className = 'cutout-item-warn-tag';
          wSpan.textContent = item.status === 'overflow' ? 'OUT' : `${Number(item.minClearance).toFixed(1)}mm`;
          meta.appendChild(wSpan);
        }
        main.appendChild(title);
        main.appendChild(meta);

        const actions = document.createElement('div');
        actions.className = 'cutout-item-actions';

        const dupBtn = document.createElement('button');
        dupBtn.type = 'button';
        dupBtn.className = 'cutout-mini-btn';
        dupBtn.textContent = 'Dup';
        dupBtn.title = t('editor.cutDup');
        dupBtn.addEventListener('click', e => {
          e.stopPropagation();
          const copy = duplicateBoxCutout(curType, c.id);
          if (copy) selectedCutoutId = copy.id;
          setSelectedCutoutOverlayState({ selectedId: selectedCutoutId, snapGuides: null });
          regen();
          syncCutoutsPanelUI();
          if (viewMode === '3d') sync3DIfActive();
        });

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'cutout-mini-btn';
        delBtn.textContent = '×';
        delBtn.title = t('editor.cutDel');
        delBtn.addEventListener('click', e => {
          e.stopPropagation();
          deleteBoxCutout(curType, c.id);
          if (selectedCutoutId === c.id) selectedCutoutId = null;
          setSelectedCutoutOverlayState({ selectedId: selectedCutoutId, snapGuides: null });
          regen();
          syncCutoutsPanelUI();
          if (viewMode === '3d') sync3DIfActive();
        });

        actions.appendChild(dupBtn);
        actions.appendChild(delBtn);
        row.appendChild(main);
        row.appendChild(actions);

        row.addEventListener('click', () => {
          selectedCutoutId = selectedCutoutId === c.id ? null : c.id;
          setSelectedCutoutOverlayState({ selectedId: selectedCutoutId, snapGuides: null });
          regen();
          syncCutoutsPanelUI();
        });

        listEl.appendChild(row);
      });
    }

    const selItem = items.find(it => it.cutout.id === selectedCutoutId) || null;
    if (!editorEl) return;
    if (!selItem) {
      editorEl.classList.add('is-hidden');
      updateCutoutWarningEl(null);
      return;
    }
    editorEl.classList.remove('is-hidden');

    const c = selItem.cutout;
    const isCircle = c.shape === 'circle';
    const isRoundRect = c.shape === 'rounded_rect';

    document.getElementById('cut-dims-circle')?.classList.toggle('is-hidden', !isCircle);
    document.getElementById('cut-dims-box')?.classList.toggle('is-hidden', isCircle);
    document.getElementById('row-cut-r')?.classList.toggle('is-hidden', !isRoundRect);
    document.getElementById('row-cut-rot')?.classList.toggle('is-hidden', isCircle);

    const shapeSel = document.getElementById('cut-shape');
    if (shapeSel && document.activeElement !== shapeSel) shapeSel.value = c.shape;

    const panelSel = document.getElementById('cut-panel');
    if (panelSel) {
      const targetVal = selItem.panel?.id || c.panelId || 'free';
      panelSel.innerHTML = '';
      panels.forEach(p => {
        const opt = document.createElement('option');
        opt.value = p.id;
        opt.textContent = p.isFree ? p.name : `${p.name} (${Math.round(p.w)}×${Math.round(p.h)})`;
        panelSel.appendChild(opt);
      });
      if (document.activeElement !== panelSel) panelSel.value = targetVal;
    }

    const setField = (id, val) => {
      const el = document.getElementById(id);
      if (el && document.activeElement !== el) {
        el.value = String(val);
      }
    };

    setField('inp-cut-dia', c.diameter);
    setField('inp-cut-w', c.w);
    setField('inp-cut-h', c.h);
    setField('inp-cut-r', c.r);
    setField('inp-cut-ox', c.offsetX);
    setField('inp-cut-oy', c.offsetY);
    setField('inp-cut-cols', c.cols);
    setField('inp-cut-rows', c.rows);
    setField('inp-cut-gapx', c.gapX);
    setField('inp-cut-gapy', c.gapY);

    const rotBtn = document.getElementById('btn-cut-rotate');
    if (rotBtn) {
      rotBtn.classList.toggle('is-active', c.rotation === 90);
      rotBtn.textContent = c.rotation === 90 ? '90° (V)' : '0° (H)';
    }

    updateCutoutWarningEl(selItem);
  };

  const applyCutoutMutation = (patch, { skipUiSync = false } = {}) => {
    if (!selectedCutoutId) return;
    updateBoxCutout(curType, selectedCutoutId, patch);
    setSelectedCutoutOverlayState({ selectedId: selectedCutoutId, snapGuides: null });
    regen();
    if (!skipUiSync) syncCutoutsPanelUI();
    else {
      const ctx = getLastRenderContext();
      const selItem = ctx?.evaluatedCutouts?.find(it => it.cutout.id === selectedCutoutId);
      updateCutoutWarningEl(selItem || null);
    }
    if (viewMode === '3d') sync3DIfActive();
  };

  const sync3DIfActive = async (opts3d = {}) => {
    if (viewMode !== '3d') return;
    try {
      const v3d = await loadViewer3D();
      const hostEl = document.getElementById('canvas-3d-host');
      const unsupEl = document.getElementById('canvas-3d-unsupported');
      const hudEl = document.getElementById('fold-hud');
      if (!hostEl) return;

      if (!viewer3dReady) {
        await v3d.mountViewer3D(hostEl, handle3DStateUpdate);
        viewer3dReady = true;
      }

      if (!v3d.supports3DFold(curType)) {
        unsupEl?.classList.remove('is-hidden');
        hudEl?.classList.add('is-hidden');
        v3d.updateCarton3D(curType, getCurrentBoxValues(), { caliper: boardCaliper, fillColor });
        return;
      }

      const vals = getCurrentBoxValues();
      const desc = getBox(curType);
      const geom = desc?.geometry?.(vals);
      const customCutouts = desc && geom
        ? evaluateWorkspaceCutouts(desc, vals, geom, getBoxCutouts(curType)).items
        : [];

      unsupEl?.classList.add('is-hidden');
      hudEl?.classList.remove('is-hidden');
      v3d.updateCarton3D(curType, vals, {
        caliper: boardCaliper,
        fillColor,
        foldProgress,
        forceFit: Boolean(opts3d.forceFit),
        customCutouts
      });
    } catch (err) {
      console.error('3D Preview Error:', err);
      showStatus('Failed to initialize 3D preview');
    }
  };

  const syncInspectorModeContext = () => {
    const is3D = viewMode === '3d';
    document.getElementById('sec-3d-material')?.classList.toggle('is-hidden', !is3D);
    document.getElementById('display-layers-2d')?.classList.toggle('is-hidden', is3D);
    document.getElementById('viewport-hud-2d')?.classList.toggle('is-hidden', is3D);
    document.getElementById('fold-hud')?.classList.toggle('is-hidden', !is3D);
  };

  const switchViewMode = async (mode) => {
    const nextMode = mode === '3d' ? '3d' : '2d';
    setViewMode(nextMode);
    const is3D = nextMode === '3d';

    const btn2D = document.getElementById('btn-mode-2d');
    const btn3D = document.getElementById('btn-mode-3d');
    const stage3D = document.getElementById('canvas-3d-stage');
    const svgCanvas = document.getElementById('svg-canvas');

    btn2D?.classList.toggle('is-active', !is3D);
    btn3D?.classList.toggle('is-active', is3D);
    btn2D?.setAttribute('aria-pressed', String(!is3D));
    btn3D?.setAttribute('aria-pressed', String(is3D));

    stage3D?.classList.toggle('is-hidden', !is3D);
    svgCanvas?.classList.toggle('is-hidden', is3D);
    syncInspectorModeContext();

    if (is3D) {
      showStatus(t('status.mode3d'));
      await sync3DIfActive({ forceFit: true });
      animateViewModeSwitch('3d');
    } else {
      if (viewer3dReady) {
        const v3d = await loadViewer3D();
        v3d.suspendViewer3D();
      }
      fitView();
      animateViewModeSwitch('2d');
      showStatus(t('status.mode2d'));
    }
  };

  document.getElementById('btn-mode-2d')?.addEventListener('click', () => switchViewMode('2d'));
  document.getElementById('btn-mode-3d')?.addEventListener('click', () => switchViewMode('3d'));
  document.getElementById('btn-3d-back-2d')?.addEventListener('click', () => switchViewMode('2d'));

  document.getElementById('inp-fold-progress')?.addEventListener('input', async e => {
    const p = Math.max(0, Math.min(100, Number(e.target.value) || 0)) / 100;
    setFoldProgress(p);
    const foldValEl = document.getElementById('fold-val');
    if (foldValEl) foldValEl.textContent = `${Math.round(p * 100)}%`;
    if (viewer3dReady) {
      const v3d = await loadViewer3D();
      v3d.stopFoldAnimation();
      const playBtn = document.getElementById('btn-fold-play');
      if (playBtn) playBtn.textContent = '▶ Play';
      v3d.setFoldProgress3D(p);
    }
  });
  document.getElementById('btn-fold-flat')?.addEventListener('click', async () => {
    if (!viewer3dReady) return;
    const v3d = await loadViewer3D();
    v3d.stopFoldAnimation();
    v3d.setFoldProgress3D(0);
  });
  document.getElementById('btn-fold-closed')?.addEventListener('click', async () => {
    if (!viewer3dReady) return;
    const v3d = await loadViewer3D();
    v3d.stopFoldAnimation();
    v3d.setFoldProgress3D(1);
  });
  document.getElementById('btn-3d-reset-cam')?.addEventListener('click', async () => {
    if (!viewer3dReady) return;
    const v3d = await loadViewer3D();
    v3d.fitCameraToCarton();
  });
  document.getElementById('btn-fold-play')?.addEventListener('click', async () => {
    if (!viewer3dReady) return;
    const v3d = await loadViewer3D();
    const playing = v3d.toggleFoldAnimation();
    const playBtn = document.getElementById('btn-fold-play');
    if (playBtn) playBtn.textContent = playing ? '❚❚ Pause' : '▶ Play';
  });

  // Update Editor Header
  const updateEditorHeader = (type) => {
    const desc = getBox(type);
    const meta = getFilingMeta(type);
    const nameEl = document.getElementById('record-namebar');
    const codeEl = document.getElementById('record-idchip');
    const exportCodeEl = document.getElementById('export-modal-code');

    if (nameEl) nameEl.textContent = getLocalizedBoxLabel(desc) || type;
    if (codeEl) codeEl.textContent = meta.code;
    if (exportCodeEl) exportCodeEl.textContent = meta.code;
  };

  window.selectBoxType = (type) => {
    const desc = getBox(type);
    if (!desc) return;
    setCurType(desc.id);
    const boxId = desc.id;

    ['row-L', 'row-W', 'row-H', 'row-topfold', 'row-rim', 'paperbag-options', 'handle-dims'].forEach(id => {
      document.getElementById(id)?.classList.add('is-hidden');
    });
    document.getElementById('grid-bleed')?.classList.remove('is-hidden');
    document.getElementById('row-bleed')?.classList.remove('is-hidden');

    ensureSavedState(boxId, desc);

    document.getElementById('dims-variable')?.classList.remove('is-hidden');
    const pKeys = new Set(Array.isArray(desc.params) ? desc.params.map(p => p?.key).filter(Boolean) : []);
    const hasH = pKeys.size > 0 ? pKeys.has('H') : boxId !== 'sleeve';
    const hasRim = pKeys.size > 0 ? pKeys.has('rim') : boxId === 'trayhollowwall';
    const hasTopfold = pKeys.size > 0 ? pKeys.has('topfold') : boxId === 'paperbag';
    const hasHandle = pKeys.size > 0 ? (pKeys.has('hw') || pKeys.has('hh')) : boxId === 'paperbag';

    document.getElementById('row-L')?.classList.remove('is-hidden');
    document.getElementById('row-W')?.classList.remove('is-hidden');
    if (savedState[boxId].L !== undefined) document.getElementById('inp-L').value = savedState[boxId].L;
    if (savedState[boxId].W !== undefined) document.getElementById('inp-W').value = savedState[boxId].W;

    if (hasH) {
      document.getElementById('row-H')?.classList.remove('is-hidden');
      if (savedState[boxId].H !== undefined) document.getElementById('inp-H').value = savedState[boxId].H;
    }

    if (savedState[boxId].bleed !== undefined) {
      document.getElementById('inp-bleed').value = savedState[boxId].bleed;
    }

    if (hasRim) {
      document.getElementById('row-rim')?.classList.remove('is-hidden');
      if (savedState[boxId].rim !== undefined) document.getElementById('inp-rim').value = savedState[boxId].rim;
    }
    if (hasTopfold) {
      document.getElementById('row-topfold')?.classList.remove('is-hidden');
      if (savedState[boxId].topfold !== undefined) document.getElementById('inp-topfold').value = savedState[boxId].topfold;
    }
    if (hasHandle) {
      document.getElementById('paperbag-options')?.classList.remove('is-hidden');
      setIsHandleActive(Boolean(savedState[boxId].handle));
      const togHandle = document.getElementById('tog-handle');
      if (togHandle) {
        togHandle.classList.toggle('on', isHandleActive);
        togHandle.setAttribute('aria-pressed', String(isHandleActive));
      }
      document.getElementById('handle-dims')?.classList.toggle('is-hidden', !isHandleActive);
      document.getElementById('row-hw')?.classList.remove('is-hidden');
      document.getElementById('row-hh')?.classList.remove('is-hidden');
      if (savedState[boxId].hw !== undefined) document.getElementById('inp-hw').value = savedState[boxId].hw;
      if (savedState[boxId].hh !== undefined) document.getElementById('inp-hh').value = savedState[boxId].hh;
    }

    // Render dynamic extra parameters with proper .field-range-hint AND scroll-wheel guard
    const customHost = document.getElementById('dims-custom-params');
    if (customHost) {
      customHost.innerHTML = '';
      let customDebounceTimer;
      getExtraParamDefs(desc).forEach(p => {
          const row = document.createElement('div');
          row.className = 'field-row';
          row.id = `row-${p.key}`;

          const label = document.createElement('label');
          label.className = 'field-label k-micro';
          label.setAttribute('for', `inp-${p.key}`);

          const nameWrap = document.createElement('span');
          nameWrap.textContent = `${p.label || p.key} `;
          const unitSpan = document.createElement('span');
          unitSpan.className = 'field-unit';
          unitSpan.textContent = p.unit || 'mm';
          nameWrap.appendChild(unitSpan);

          const hintSpan = document.createElement('span');
          hintSpan.className = 'field-range-hint';
          hintSpan.id = `hint-${p.key}`;

          label.appendChild(nameWrap);
          label.appendChild(hintSpan);

          const inp = document.createElement('input');
          inp.className = 'field-input';
          inp.type = 'number';
          inp.id = `inp-${p.key}`;
          const minNum = Number(p.min);
          const maxNum = Number(p.max);
          const stepNum = Number(p.step);
          const defNum = Number(p.def);
          inp.min = String(Number.isFinite(minNum) ? minNum : 0);
          inp.max = String(Number.isFinite(maxNum) ? maxNum : 2000);
          inp.step = String(Number.isFinite(stepNum) && stepNum > 0 ? stepNum : 1);
          const savedVal = savedState[boxId]?.[p.key];
          const initVal = savedVal !== undefined ? savedVal : (Number.isFinite(defNum) ? defNum : 0);
          inp.value = String(initVal);

          attachWheelGuard(inp);

          inp.addEventListener('input', () => {
            updateConstraintsUI();
            clearTimeout(customDebounceTimer);
            customDebounceTimer = setTimeout(() => {
              const rawStr = inp.value.trim();
              if (rawStr !== '') {
                const parsed = parseFloat(rawStr);
                if (Number.isFinite(parsed) && savedState[boxId]) {
                  savedState[boxId][p.key] = parsed;
                }
              }
              regen();
              updateConstraintsUI();
              syncCutoutsPanelUI();
              if (viewMode === '3d') sync3DIfActive();
            }, 100);
          });

          row.appendChild(label);
          row.appendChild(inp);
          customHost.appendChild(row);
        });
    }

    autoFillExportFields(boxId);
    const sizeInput = document.getElementById('inp-tb-size');
    if (sizeInput) delete sizeInput.dataset.userEdited;
    syncTbOverrideBadge();

    selectedCutoutId = null;
    setSelectedCutoutOverlayState({ selectedId: null, snapGuides: null });

    if (bootRevealComplete) animateNextInfoNums = true;
    regen();
    updateEditorHeader(boxId);
    updateConstraintsUI();
    syncCutoutsPanelUI();

    if (viewMode === '3d') {
      const defCal = boxId === 'mailerbox' ? 1.5 : (boxId === 'paperbag' ? 0.35 : 0.5);
      setBoardCaliper(defCal);
      const calInp = document.getElementById('inp-caliper');
      if (calInp) calInp.value = String(defCal);
      sync3DIfActive({ forceFit: true });
    } else {
      requestAnimationFrame(() => fitView());
    }

    if (bootRevealComplete && viewMode !== '3d') {
      animateDielinePlot(document.getElementById('svg-canvas'));
    }
    if (typeof window.__mahaResetWsBaseline === 'function') {
      window.__mahaResetWsBaseline();
    }
    closeMobileDrawer();
  };

  // ── 2D Workspace Undo / Redo (per boxId, no snapshots) ───────────────────
  const WS_MAX_HISTORY = 35;
  const wsHistory = new Map();
  let wsLastBaselineJson = '';
  let wsHistoryTimer = null;
  const cloneObj = (o) => {
    try { return JSON.parse(JSON.stringify(o)); } catch { return o; }
  };
  const getWsHistory = (boxId = curType) => {
    if (!wsHistory.has(boxId)) wsHistory.set(boxId, { undo: [], redo: [] });
    return wsHistory.get(boxId);
  };
  const captureWsState = (boxId = curType) => ({
    saved: cloneObj(savedState[boxId] || {}),
    cutouts: cloneObj(getBoxCutouts(boxId) || []),
    fillColor,
    boardCaliper
  });
  const syncWsUndoRedoButtons = () => {
    const h = getWsHistory(curType);
    const uBtn = document.getElementById('btn-ws-undo');
    const rBtn = document.getElementById('btn-ws-redo');
    if (uBtn) uBtn.disabled = h.undo.length === 0;
    if (rBtn) rBtn.disabled = h.redo.length === 0;
  };
  const resetWsBaseline = () => {
    wsLastBaselineJson = JSON.stringify(captureWsState(curType));
    syncWsUndoRedoButtons();
  };
  window.__mahaResetWsBaseline = resetWsBaseline;

  const commitWsHistoryIfChanged = () => {
    const curJson = JSON.stringify(captureWsState(curType));
    if (!wsLastBaselineJson) {
      wsLastBaselineJson = curJson;
      return;
    }
    if (curJson === wsLastBaselineJson) return;
    const h = getWsHistory(curType);
    h.undo.push(JSON.parse(wsLastBaselineJson));
    if (h.undo.length > WS_MAX_HISTORY) h.undo.shift();
    h.redo.length = 0;
    wsLastBaselineJson = curJson;
    syncWsUndoRedoButtons();
  };
  const scheduleWsHistoryCommit = () => {
    if (wsHistoryTimer) clearTimeout(wsHistoryTimer);
    wsHistoryTimer = setTimeout(commitWsHistoryIfChanged, 280);
  };

  const applyWsState = (snap, toastMsg = '') => {
    if (!snap || typeof snap !== 'object') return;
    if (snap.saved && typeof snap.saved === 'object') {
      savedState[curType] = cloneObj(snap.saved);
      const s = savedState[curType];
      ['L', 'W', 'H', 'bleed', 'vent', 'topfold', 'rim', 'hw', 'hh'].forEach(k => {
        const el = document.getElementById(`inp-${k}`);
        if (el && s[k] !== undefined) el.value = String(s[k]);
      });
      if (s.size && document.getElementById('inp-size')) {
        document.getElementById('inp-size').value = String(s.size);
      }
      if (s.handle !== undefined) setIsHandleActive(Boolean(s.handle));
      const desc = getBox(curType);
      (desc?.params || []).forEach(p => {
        const el = document.getElementById(`inp-${p.key}`);
        if (el && s[p.key] !== undefined) el.value = String(s[p.key]);
      });
    }
    if (Array.isArray(snap.cutouts)) {
      setBoxCutouts(curType, snap.cutouts);
      selectedCutoutId = snap.cutouts[0]?.id || null;
      setSelectedCutoutOverlayState({ selectedId: selectedCutoutId, snapGuides: null });
    }
    if (typeof snap.fillColor === 'string' && snap.fillColor) {
      setFillColor(snap.fillColor);
      updateCanvasFillColor(snap.fillColor);
    }
    if (Number.isFinite(Number(snap.boardCaliper))) {
      setBoardCaliper(Number(snap.boardCaliper));
      const calEl = document.getElementById('inp-caliper');
      if (calEl) calEl.value = String(Number(snap.boardCaliper));
    }
    regen();
    updateConstraintsUI();
    syncCutoutsPanelUI();
    if (viewMode === '3d') sync3DIfActive();
    wsLastBaselineJson = JSON.stringify(captureWsState(curType));
    syncWsUndoRedoButtons();
    if (toastMsg) showStatus(toastMsg);
  };

  const doWsUndo = () => {
    const h = getWsHistory(curType);
    if (h.undo.length === 0) return;
    h.redo.push(captureWsState(curType));
    applyWsState(h.undo.pop(), 'Undo');
  };
  const doWsRedo = () => {
    const h = getWsHistory(curType);
    if (h.redo.length === 0) return;
    h.undo.push(captureWsState(curType));
    applyWsState(h.redo.pop(), 'Redo');
  };

  document.getElementById('btn-ws-undo')?.addEventListener('click', doWsUndo);
  document.getElementById('btn-ws-redo')?.addEventListener('click', doWsRedo);
  const viewEditorForHistory = document.getElementById('view-editor');
  viewEditorForHistory?.addEventListener('change', scheduleWsHistoryCommit);
  viewEditorForHistory?.addEventListener('input', scheduleWsHistoryCommit);
  viewEditorForHistory?.addEventListener('click', (e) => {
    if (e.target?.closest?.('[data-cutout-action], #btn-add-cutout, #btn-clear-cutouts, [data-fill-swatch]')) {
      scheduleWsHistoryCommit();
    }
  });
  document.addEventListener('keydown', (e) => {
    if (!viewEditorForHistory || viewEditorForHistory.hidden) return;
    if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) doWsRedo();
      else doWsUndo();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
      e.preventDefault();
      doWsRedo();
    }
  });

  // ── Page 4 & 5: COPY SVG & Export Modal Two-Way Sync ────────────────────
  let copyResetTimer = null;
  document.getElementById('btn-copy-svg')?.addEventListener('click', async () => {
    const ok = await copySVGToClipboard();
    if (ok) {
      const lbl = document.getElementById('lbl-copy-svg');
      if (lbl) {
        lbl.textContent = t('editor.copiedSvg');
        if (copyResetTimer) clearTimeout(copyResetTimer);
        copyResetTimer = setTimeout(() => {
          lbl.textContent = t('editor.copySvg');
        }, 1600);
      }
    }
  });

  const exportDialog = document.getElementById('export-dialog');
  const setExportFormat = (fmt) => {
    activeExportFormat = fmt === 'pdf' ? 'pdf' : 'svg';
    const isPdf = activeExportFormat === 'pdf';
    document.getElementById('btn-fmt-svg')?.classList.toggle('is-active', !isPdf);
    document.getElementById('btn-fmt-svg')?.setAttribute('aria-pressed', String(!isPdf));
    document.getElementById('btn-fmt-pdf')?.classList.toggle('is-active', isPdf);
    document.getElementById('btn-fmt-pdf')?.setAttribute('aria-pressed', String(isPdf));

    const ctaLbl = document.getElementById('lbl-export-confirm');
    if (ctaLbl) {
      ctaLbl.setAttribute('data-i18n', isPdf ? 'export.downloadPdf' : 'export.downloadSvg');
      ctaLbl.textContent = t(isPdf ? 'export.downloadPdf' : 'export.downloadSvg');
    }
    refreshExportFilenamePreview();
  };

  document.getElementById('btn-fmt-svg')?.addEventListener('click', () => setExportFormat('svg'));
  document.getElementById('btn-fmt-pdf')?.addEventListener('click', () => setExportFormat('pdf'));

  const openExportDialog = () => {
    if (!exportDialog) return;
    updateConstraintsUI();
    refreshExportFilenamePreview();
    if (!exportDialog.open) exportDialog.showModal();
    animateDialogIn(exportDialog);
  };
  const closeExportDialog = () => {
    if (exportDialog?.open) exportDialog.close();
  };

  document.getElementById('btn-open-export')?.addEventListener('click', openExportDialog);
  document.getElementById('btn-export-close')?.addEventListener('click', closeExportDialog);
  document.getElementById('btn-export-cancel')?.addEventListener('click', closeExportDialog);
  exportDialog?.addEventListener('click', e => {
    if (e.target === exportDialog) closeExportDialog();
  });

  document.getElementById('btn-export-confirm')?.addEventListener('click', async () => {
    const blocked = isExportBlockedByConstraints();
    if (blocked) {
      showStatus(`Export blocked: ${blocked.message}`);
      return;
    }
    if (activeExportFormat === 'pdf') {
      const ok = await exportPDF();
      if (ok) closeExportDialog();
    } else {
      const ok = exportSVG();
      if (ok) closeExportDialog();
    }
  });

  // Two-way Display Option Toggles (Workspace Sidebar <-> Export Modal)
  const syncAllOptToggles = () => {
    document.querySelectorAll('.js-opt-toggle').forEach(btn => {
      const k = btn.dataset.opt;
      if (k && k in opts) {
        btn.classList.toggle('on', Boolean(opts[k]));
        btn.setAttribute('aria-pressed', String(Boolean(opts[k])));
      }
    });
  };

  document.querySelectorAll('.js-opt-toggle').forEach(btn => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.opt;
      if (!key || !(key in opts)) return;
      opts[key] = !opts[key];
      syncAllOptToggles();
      regen();
    });
  });

  // Paper Bag Handle Toggle
  document.getElementById('tog-handle')?.addEventListener('click', e => {
    const btn = e.currentTarget;
    setIsHandleActive(!isHandleActive);
    btn.classList.toggle('on', isHandleActive);
    btn.setAttribute('aria-pressed', String(isHandleActive));
    if (savedState.paperbag) savedState.paperbag.handle = isHandleActive;
    document.getElementById('handle-dims')?.classList.toggle('is-hidden', !isHandleActive);
    regen();
    if (viewMode === '3d') sync3DIfActive();
  });

  // Board Preview Swatches & Smooth 60Hz Custom Color Scrubbing
  document.querySelectorAll('.color-btn:not(.color-btn--custom)').forEach(b => {
    const swatchKey = b.dataset.swatch;
    if (swatchKey && SWATCH_COLORS[swatchKey]) {
      b.dataset.col = SWATCH_COLORS[swatchKey];
      b.style.backgroundColor = SWATCH_COLORS[swatchKey];
    }
    b.addEventListener('click', e => {
      document.querySelectorAll('.color-btn').forEach(btn => btn.classList.remove('active'));
      e.currentTarget.classList.add('active');
      const col = e.currentTarget.dataset.col || SWATCH_COLORS[e.currentTarget.dataset.swatch];
      if (col) {
        setFillColor(col);
        const customInp = document.getElementById('inp-custom-color');
        if (customInp) customInp.value = col;
        updateCanvasFillColor(col);
        if (viewer3dReady && viewMode === '3d') {
          loadViewer3D().then(v3d => v3d.updateBoardColor3D(col));
        }
      }
    });
  });

  const customColorInp = document.getElementById('inp-custom-color');
  if (customColorInp) {
    customColorInp.value = fillColor;
    customColorInp.addEventListener('input', e => {
      document.querySelectorAll('.color-btn').forEach(btn => btn.classList.remove('active'));
      document.getElementById('lbl-custom-color')?.classList.add('active');
      setFillColor(e.target.value);
      updateCanvasFillColor(e.target.value);
      if (viewer3dReady && viewMode === '3d') {
        loadViewer3D().then(v3d => v3d.updateBoardColor3D(e.target.value));
      }
    });
  }

  // Title Block Override Badge & Reset Button
  const tbSizeInput = document.getElementById('inp-tb-size');
  tbSizeInput?.addEventListener('input', () => {
    tbSizeInput.dataset.userEdited = 'true';
    syncTbOverrideBadge();
    regen();
  });

  document.getElementById('btn-tb-size-reset')?.addEventListener('click', () => {
    if (!tbSizeInput) return;
    delete tbSizeInput.dataset.userEdited;
    if (lastComputedAutoSizeText) {
      tbSizeInput.value = lastComputedAutoSizeText;
    }
    syncTbOverrideBadge();
    regen();
  });

  // Title Block Text & Ink Swatches
  ['inp-tb-item', 'inp-tb-brand', 'inp-tb-material', 'inp-tb-color', 'inp-tb-qty', 'inp-tb-finishing', 'inp-tb-drawing', 'inp-tb-date'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', () => {
      refreshExportFilenamePreview();
      regen();
    });
  });

  for (let i = 1; i <= 6; i++) {
    const enEl = document.getElementById(`inp-tb-swatch-en-${i}`);
    const colEl = document.getElementById(`inp-tb-swatch-col-${i}`);
    const nameEl = document.getElementById(`inp-tb-swatch-name-${i}`);
    enEl?.addEventListener('change', () => regen());
    colEl?.addEventListener('input', () => {
      if (enEl && !enEl.checked) enEl.checked = true;
      regen();
    });
    nameEl?.addEventListener('input', () => {
      if (enEl && nameEl.value.trim() && !enEl.checked) enEl.checked = true;
      regen();
    });
  }

  const applySwatchPreset = (colorText, slots) => {
    const colorInp = document.getElementById('inp-tb-color');
    if (colorInp) colorInp.value = colorText;
    for (let i = 1; i <= 6; i++) {
      const cfg = slots[i - 1];
      const enEl = document.getElementById(`inp-tb-swatch-en-${i}`);
      const colEl = document.getElementById(`inp-tb-swatch-col-${i}`);
      const nameEl = document.getElementById(`inp-tb-swatch-name-${i}`);
      if (enEl) enEl.checked = Boolean(cfg?.active);
      if (colEl && cfg?.color) colEl.value = cfg.color;
      if (nameEl) nameEl.value = cfg?.active ? (cfg.label || '') : '';
    }
    regen();
  };

  document.getElementById('btn-tb-preset-spot')?.addEventListener('click', () => {
    applySwatchPreset('1/0\nSpot Red', [{ active: true, color: '#b3262a', label: 'Spot Red' }]);
  });
  document.getElementById('btn-tb-preset-cmyk')?.addEventListener('click', () => {
    applySwatchPreset('4/0\nCMYK', [
      { active: true, color: '#00AEEF', label: 'Cyan' },
      { active: true, color: '#EC008C', label: 'Magenta' },
      { active: true, color: '#FFF200', label: 'Yellow' },
      { active: true, color: '#231F20', label: 'Black' }
    ]);
  });
  document.getElementById('btn-tb-preset-clear')?.addEventListener('click', () => {
    applySwatchPreset('-', []);
  });

  // Static Dimension Field Listeners & Wheel Guard
  document.querySelectorAll('#editor-sidebar input[type="number"].field-input').forEach(attachWheelGuard);

  const saveSafeNumber = (inpId, stateKey) => {
    const el = document.getElementById(inpId);
    if (!el || el.value.trim() === '') return;
    const parsed = parseFloat(el.value);
    if (Number.isFinite(parsed) && savedState[curType]) {
      savedState[curType][stateKey] = parsed;
    }
  };

  let debounceTimer;
  document.querySelectorAll('#editor-sidebar .field-input').forEach(inp => {
    const handleFieldChange = () => {
      updateConstraintsUI();
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        if (inp.id === 'inp-L') saveSafeNumber('inp-L', 'L');
        if (inp.id === 'inp-W') saveSafeNumber('inp-W', 'W');
        if (inp.id === 'inp-H') saveSafeNumber('inp-H', 'H');
        if (inp.id === 'inp-bleed') saveSafeNumber('inp-bleed', 'bleed');
        if (inp.id === 'inp-topfold') saveSafeNumber('inp-topfold', 'topfold');
        if (inp.id === 'inp-rim') saveSafeNumber('inp-rim', 'rim');
        if (inp.id === 'inp-hw') saveSafeNumber('inp-hw', 'hw');
        if (inp.id === 'inp-hh') saveSafeNumber('inp-hh', 'hh');
        if (inp.id === 'inp-caliper') {
          const cal = getVal('inp-caliper', 0.5);
          if (Number.isFinite(cal) && cal >= 0.2 && cal <= 5) {
            setBoardCaliper(cal);
          }
        }

        regen();
        updateConstraintsUI();
        syncCutoutsPanelUI();
        if (viewMode === '3d') sync3DIfActive();
      }, 100);
    };

    inp.addEventListener('input', handleFieldChange);
    if (inp.tagName === 'SELECT') {
      inp.addEventListener('change', handleFieldChange);
    }
  });

  // Workspace Cutouts Sidebar Controls
  document.querySelectorAll('[data-add-cutout]').forEach(btn => {
    btn.addEventListener('click', () => {
      const shape = btn.getAttribute('data-add-cutout') || 'rounded_rect';
      const ctx = getLastRenderContext();
      const created = addBoxCutout(curType, shape, ctx?.panels || []);
      selectedCutoutId = created.id;
      setSelectedCutoutOverlayState({ selectedId: selectedCutoutId, snapGuides: null });
      regen();
      syncCutoutsPanelUI();
      if (viewMode === '3d') sync3DIfActive();
    });
  });

  document.getElementById('btn-cutout-clear')?.addEventListener('click', () => {
    clearBoxCutouts(curType);
    selectedCutoutId = null;
    setSelectedCutoutOverlayState({ selectedId: null, snapGuides: null });
    regen();
    syncCutoutsPanelUI();
    if (viewMode === '3d') sync3DIfActive();
  });

  document.getElementById('cut-shape')?.addEventListener('change', e => {
    applyCutoutMutation({ shape: e.target.value });
  });

  document.getElementById('cut-panel')?.addEventListener('change', e => {
    applyCutoutMutation({ panelId: e.target.value, offsetX: 0, offsetY: 0 });
  });

  document.getElementById('btn-cut-rotate')?.addEventListener('click', () => {
    const cur = getBoxCutouts(curType).find(c => c.id === selectedCutoutId);
    if (!cur) return;
    applyCutoutMutation({ rotation: cur.rotation === 90 ? 0 : 90 });
  });

  document.getElementById('btn-cut-cx')?.addEventListener('click', () => applyCutoutMutation({ offsetX: 0 }));
  document.getElementById('btn-cut-cy')?.addEventListener('click', () => applyCutoutMutation({ offsetY: 0 }));
  document.getElementById('btn-cut-call')?.addEventListener('click', () => applyCutoutMutation({ offsetX: 0, offsetY: 0 }));

  const bindCutoutNum = (inpId, key, { min = -2000, max = 2000, integer = false } = {}) => {
    const el = document.getElementById(inpId);
    if (!el) return;
    attachWheelGuard(el);
    el.addEventListener('input', () => {
      const raw = el.value.trim();
      if (raw === '' || raw === '-') return;
      let val = parseFloat(raw);
      if (!Number.isFinite(val)) return;
      if (integer) val = Math.round(val);
      val = Math.max(min, Math.min(max, val));
      applyCutoutMutation({ [key]: val }, { skipUiSync: true });
      const row = document.getElementById('cutout-list');
      if (row) {
        const ctx = getLastRenderContext();
        const items = ctx?.evaluatedCutouts || [];
        const selIdx = items.findIndex(it => it.cutout.id === selectedCutoutId);
        const card = selIdx >= 0 ? row.children[selIdx] : null;
        if (card) {
          const titleEl = card.querySelector('.cutout-item-title');
          if (titleEl) titleEl.textContent = `#${selIdx + 1} · ${formatCutoutSummary(items[selIdx].cutout)}`;
        }
      }
    });
    el.addEventListener('change', () => syncCutoutsPanelUI());
  };

  bindCutoutNum('inp-cut-dia', 'diameter', { min: 2, max: 1000 });
  bindCutoutNum('inp-cut-w', 'w', { min: 2, max: 2000 });
  bindCutoutNum('inp-cut-h', 'h', { min: 2, max: 2000 });
  bindCutoutNum('inp-cut-r', 'r', { min: 0, max: 500 });
  bindCutoutNum('inp-cut-ox', 'offsetX', { min: -2000, max: 2000 });
  bindCutoutNum('inp-cut-oy', 'offsetY', { min: -2000, max: 2000 });
  bindCutoutNum('inp-cut-cols', 'cols', { min: 1, max: 20, integer: true });
  bindCutoutNum('inp-cut-rows', 'rows', { min: 1, max: 20, integer: true });
  bindCutoutNum('inp-cut-gapx', 'gapX', { min: 1, max: 500 });
  bindCutoutNum('inp-cut-gapy', 'gapY', { min: 1, max: 500 });

  // 2D Canvas Pan, Cutout Drag, Wheel Zoom & Touch Pinch
  document.getElementById('btn-zoom-out')?.addEventListener('click', () => zoom(-0.15));
  document.getElementById('btn-zoom-in')?.addEventListener('click', () => zoom(0.15));
  document.getElementById('btn-fit-view')?.addEventListener('click', fitView);
  document.getElementById('btn-reset-view')?.addEventListener('click', resetView);

  let canvasDownPt = null;
  const cw = document.getElementById('canvas-wrap');
  cw?.addEventListener('mousedown', e => {
    if (viewMode === '3d' || e.target.closest('.canvas-3d-stage') || e.button !== 0) return;

    const hitEl = e.target.closest?.('[data-cutout-id]');
    if (hitEl) {
      const hitId = hitEl.getAttribute('data-cutout-id');
      const ctx = getLastRenderContext();
      const hitItem = ctx?.evaluatedCutouts?.find(it => it.cutout.id === hitId);
      if (hitItem) {
        e.preventDefault();
        e.stopPropagation();
        selectedCutoutId = hitId;
        cutoutDrag = {
          cutoutId: hitId,
          panel: hitItem.panel,
          startClientX: e.clientX,
          startClientY: e.clientY,
          startOx: hitItem.cutout.offsetX,
          startOy: hitItem.cutout.offsetY,
          moved: false
        };
        setSelectedCutoutOverlayState({ selectedId: selectedCutoutId, snapGuides: null });
        regen();
        syncCutoutsPanelUI();
        return;
      }
    }

    canvasDownPt = { x: e.clientX, y: e.clientY };
    setIsDragging(true);
    setDragStart({ x: e.clientX - panX, y: e.clientY - panY });
  });
  window.addEventListener('mousemove', e => {
    if (cutoutDrag && viewMode !== '3d') {
      const dxPx = e.clientX - cutoutDrag.startClientX;
      const dyPx = e.clientY - cutoutDrag.startClientY;
      if (Math.hypot(dxPx, dyPx) > 2) cutoutDrag.moved = true;
      const mmPerPx = 1 / (SCALE * zoomLevel);
      const rawOx = cutoutDrag.startOx + dxPx * mmPerPx;
      const rawOy = cutoutDrag.startOy + dyPx * mmPerPx;
      const snapped = computeSnapOffset(cutoutDrag.panel, rawOx, rawOy, SNAP_THRESHOLD_MM, e.shiftKey);

      updateBoxCutout(curType, cutoutDrag.cutoutId, {
        offsetX: snapped.offsetX,
        offsetY: snapped.offsetY
      });
      setSelectedCutoutOverlayState({
        selectedId: cutoutDrag.cutoutId,
        snapGuides: (snapped.snapX || snapped.snapY)
          ? { panel: cutoutDrag.panel, snapX: snapped.snapX, snapY: snapped.snapY }
          : null
      });

      const oxInp = document.getElementById('inp-cut-ox');
      const oyInp = document.getElementById('inp-cut-oy');
      if (oxInp) oxInp.value = String(snapped.offsetX);
      if (oyInp) oyInp.value = String(snapped.offsetY);

      if (!cutoutDragRaf) {
        cutoutDragRaf = requestAnimationFrame(() => {
          cutoutDragRaf = 0;
          regen();
          const selItem = getLastRenderContext()?.evaluatedCutouts?.find(it => it.cutout.id === cutoutDrag?.cutoutId);
          updateCutoutWarningEl(selItem || null);
        });
      }
      return;
    }

    if (!isDragging || viewMode === '3d') return;
    setPanX(e.clientX - dragStart.x);
    setPanY(e.clientY - dragStart.y);
    applyTransform();
  });
  window.addEventListener('mouseup', e => {
    if (cutoutDrag) {
      const dragInfo = cutoutDrag;
      cutoutDrag = null;
      if (cutoutDragRaf) {
        cancelAnimationFrame(cutoutDragRaf);
        cutoutDragRaf = 0;
      }

      if (dragInfo.moved) {
        const ctx = getLastRenderContext();
        const curItem = ctx?.evaluatedCutouts?.find(it => it.cutout.id === dragInfo.cutoutId);
        if (curItem && ctx?.panels) {
          const gx = curItem.bbox.cx;
          const gy = curItem.bbox.cy;
          const nextPanel = findPanelAtPoint(ctx.panels, gx, gy);
          if (nextPanel && nextPanel.id !== curItem.cutout.panelId) {
            updateBoxCutout(curType, dragInfo.cutoutId, {
              panelId: nextPanel.id,
              offsetX: Number((gx - nextPanel.cx).toFixed(3)),
              offsetY: Number((gy - nextPanel.cy).toFixed(3))
            });
          }
        }
        if (viewMode === '3d') sync3DIfActive();
      }
      setSelectedCutoutOverlayState({ selectedId: selectedCutoutId, snapGuides: null });
      regen();
      syncCutoutsPanelUI();
      return;
    }

    if (canvasDownPt && isDragging) {
      const movedDist = Math.hypot(e.clientX - canvasDownPt.x, e.clientY - canvasDownPt.y);
      canvasDownPt = null;
      if (movedDist < 3 && selectedCutoutId) {
        selectedCutoutId = null;
        setSelectedCutoutOverlayState({ selectedId: null, snapGuides: null });
        regen();
        syncCutoutsPanelUI();
      }
    } else {
      canvasDownPt = null;
    }
    setIsDragging(false);
  });
  cw?.addEventListener('wheel', e => {
    if (viewMode === '3d' || e.target.closest('.canvas-3d-stage')) return;
    e.preventDefault();
    zoom(e.deltaY > 0 ? -0.1 : 0.1);
  }, { passive: false });

  let lastPinchDist = null;
  cw?.addEventListener('touchstart', e => {
    if (viewMode === '3d' || e.target.closest('.canvas-3d-stage')) return;
    if (e.touches.length === 1) {
      setIsDragging(true);
      setDragStart({ x: e.touches[0].clientX - panX, y: e.touches[0].clientY - panY });
    } else if (e.touches.length === 2) {
      setIsDragging(false);
      lastPinchDist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
    }
  }, { passive: true });

  cw?.addEventListener('touchmove', e => {
    if (viewMode === '3d') return;
    if (e.touches.length === 1 && isDragging) {
      e.preventDefault();
      setPanX(e.touches[0].clientX - dragStart.x);
      setPanY(e.touches[0].clientY - dragStart.y);
      applyTransform();
    } else if (e.touches.length === 2 && lastPinchDist !== null) {
      e.preventDefault();
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      const delta = (dist - lastPinchDist) * 0.005;
      if (Math.abs(delta) > 0.01) {
        zoom(delta);
        lastPinchDist = dist;
      }
    }
  }, { passive: false });

  cw?.addEventListener('touchend', e => {
    if (e.touches.length < 2) lastPinchDist = null;
    if (e.touches.length === 0) setIsDragging(false);
  });

  window.addEventListener('resize', () => {
    if (parseRoute().view === 'editor' && viewMode === '2d') {
      fitView();
    } else if (parseRoute().view === 'catalog') {
      syncRulerCarriage();
    }
  });

  // ── View 4 (#/manager): Packaging Metadata Manager + Icon + Delete ──────
  const mgrListEl = document.getElementById('mgr-list');
  const mgrSearchInp = document.getElementById('inp-mgr-search');
  const mgrRestoreBtn = document.getElementById('btn-restore-builtins');
  const mgrResetSandboxBtn = document.getElementById('btn-reset-sandbox');

  const syncRestoreBuiltinsBtn = () => {
    if (!mgrRestoreBtn) return;
    const deletedCount = getDeletedBuiltinIds().length;
    mgrRestoreBtn.classList.toggle('is-hidden', deletedCount === 0);
    if (deletedCount > 0) {
      mgrRestoreBtn.textContent = t('mgr.restoreBtn', { count: deletedCount });
    }
  };

  const populateMgrDetail = (id) => {
    const desc = getBox(id) || allBoxes()[0];
    if (!desc) return;
    selectedMgrBoxId = desc.id;

    const defaultIdName = DEFAULT_BOX_I18N[desc.id]?.labelId || '';
    const defaultIdRole = DEFAULT_BOX_I18N[desc.id]?.roleId || '';
    const meta = getFilingMeta(desc.id);

    const iconSvg = sanitizeIconSvg(desc.icon);
    const detailIconEl = document.getElementById('mgr-detail-icon');
    const previewBoxEl = document.getElementById('mgr-icon-preview-box');
    if (detailIconEl) detailIconEl.innerHTML = iconSvg;
    if (previewBoxEl) previewBoxEl.innerHTML = iconSvg;

    const badgeOrigin = document.getElementById('mgr-badge-origin');
    if (badgeOrigin) {
      badgeOrigin.textContent = desc.isCustom ? t('mgr.badgeCustom') : t('mgr.badgeBuiltin');
    }
    const badgeKey = document.getElementById('mgr-badge-key');
    if (badgeKey) badgeKey.textContent = desc.id;

    const headingEl = document.getElementById('mgr-detail-heading');
    if (headingEl) headingEl.textContent = getLocalizedBoxLabel(desc);

    document.getElementById('inp-mgr-name-en').value = desc.label || '';
    document.getElementById('inp-mgr-name-id').value = desc.labelId || defaultIdName;
    document.getElementById('inp-mgr-type-en').value = desc.role || meta.role || '';
    document.getElementById('inp-mgr-type-id').value = desc.roleId || defaultIdRole;
    document.getElementById('inp-mgr-code').value = meta.code || '';
    document.getElementById('inp-mgr-id').value = desc.customId || desc.id || '';

    const editGeomBtn = document.getElementById('btn-mgr-edit-geom');
    if (editGeomBtn) {
      editGeomBtn.classList.toggle('is-hidden', !(desc.isCustom || Boolean(desc.blueprint)));
    }

    const resetIconBtn = document.getElementById('btn-mgr-reset-icon');
    if (resetIconBtn) {
      const defIcon = getDefaultBoxIcon(desc.id);
      const hasCustomIcon = Boolean(defIcon && (desc.icon || '').trim() !== defIcon.trim());
      resetIconBtn.classList.toggle('is-hidden', !hasCustomIcon);
    }

    mgrListEl?.querySelectorAll('.mgr-item').forEach(btn => {
      btn.classList.toggle('is-active', btn.dataset.id === selectedMgrBoxId);
    });
  };

  const renderMgrList = () => {
    if (!mgrListEl) return;
    const boxes = allBoxes();
    const q = (mgrSearchInp?.value || '').trim().toLowerCase();
    mgrListEl.innerHTML = '';

    if (!boxes.some(b => b.id === selectedMgrBoxId) && boxes.length > 0) {
      selectedMgrBoxId = boxes[0].id;
    }

    boxes.forEach(desc => {
      if (activeMgrFilter === 'builtin' && desc.isCustom) return;
      if (activeMgrFilter === 'custom' && !desc.isCustom) return;

      const labelIdVal = desc.labelId || DEFAULT_BOX_I18N[desc.id]?.labelId || '';
      const roleIdVal = desc.roleId || DEFAULT_BOX_I18N[desc.id]?.roleId || '';
      const meta = getFilingMeta(desc.id);
      const haystack = `${desc.label} ${labelIdVal} ${desc.role} ${roleIdVal} ${meta.code} ${desc.customId || desc.id}`.toLowerCase();
      if (q && !haystack.includes(q)) return;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `mgr-item ${desc.id === selectedMgrBoxId ? 'is-active' : ''}`;
      btn.dataset.id = desc.id;

      const iconWrap = document.createElement('span');
      iconWrap.className = 'mgr-item-icon';
      iconWrap.innerHTML = sanitizeIconSvg(desc.icon);

      const textWrap = document.createElement('span');
      const titleDiv = document.createElement('div');
      titleDiv.className = 'mgr-item-title';
      titleDiv.textContent = desc.label;

      const idLangDiv = document.createElement('div');
      idLangDiv.className = 'mgr-item-id-lang';
      idLangDiv.textContent = labelIdVal ? `ID: ${labelIdVal}` : 'ID: —';

      const subDiv = document.createElement('div');
      subDiv.className = 'mgr-item-sub';
      subDiv.textContent = `${meta.code} · ${desc.customId || desc.id}`;

      textWrap.appendChild(titleDiv);
      textWrap.appendChild(idLangDiv);
      textWrap.appendChild(subDiv);

      btn.appendChild(iconWrap);
      btn.appendChild(textWrap);
      btn.addEventListener('click', () => {
        populateMgrDetail(desc.id);
        if (window.matchMedia('(max-width: 900px)').matches) {
          document.getElementById('view-studio-catalog')?.classList.add('is-mobile-detail-open');
          const pane = document.getElementById('mgr-detail-pane');
          if (pane) pane.scrollTop = 0;
        }
      });
      mgrListEl.appendChild(btn);
    });

    syncRestoreBuiltinsBtn();
    populateMgrDetail(selectedMgrBoxId);
  };

  mgrSearchInp?.addEventListener('input', renderMgrList);
  document.getElementById('btn-mgr-mobile-back')?.addEventListener('click', () => {
    document.getElementById('view-studio-catalog')?.classList.remove('is-mobile-detail-open');
  });
  document.addEventListener('keydown', (e) => {
    const mgrView = document.getElementById('view-studio-catalog');
    if (e.key === 'Escape' && mgrView && !mgrView.hidden && mgrView.classList.contains('is-mobile-detail-open')) {
      mgrView.classList.remove('is-mobile-detail-open');
    }
  });
  document.querySelectorAll('[data-mgr-filter]').forEach(btn => {
    btn.addEventListener('click', () => {
      activeMgrFilter = btn.getAttribute('data-mgr-filter') || 'all';
      document.querySelectorAll('[data-mgr-filter]').forEach(b => {
        b.classList.toggle('is-active', b.getAttribute('data-mgr-filter') === activeMgrFilter);
      });
      renderMgrList();
    });
  });

  document.getElementById('btn-mgr-open-gen')?.addEventListener('click', () => {
    if (selectedMgrBoxId) {
      navigate(`#/dieline/${encodeURIComponent(selectedMgrBoxId)}`);
    }
  });

  document.getElementById('btn-mgr-export-pkg')?.addEventListener('click', () => {
    const desc = getBox(selectedMgrBoxId);
    if (!desc) return;
    try {
      const pkg = downloadTemplatePackage(desc);
      showStatus(t('pkg.exported', { id: pkg.id }));
    } catch (err) {
      showStatus(err?.message || 'Failed to export template package.');
    }
  });

  const pkgFileInput = document.getElementById('inp-catalog-import-pkg');
  const pkgDropOverlay = document.getElementById('pkg-drop-overlay');
  const pkgBanner = document.getElementById('pkg-import-banner');
  const pkgBannerText = document.getElementById('pkg-import-banner-text');
  const pkgOpenBtn = document.getElementById('btn-pkg-open-imported');
  let lastImportedPkgId = '';

  const showImportBanner = (message, { openId = '', warn = false } = {}) => {
    if (!pkgBanner || !pkgBannerText) {
      showStatus(message);
      return;
    }
    pkgBannerText.textContent = message;
    pkgBanner.classList.toggle('is-warn', Boolean(warn));
    pkgBanner.classList.remove('is-hidden');
    lastImportedPkgId = openId || '';
    pkgOpenBtn?.classList.toggle('is-hidden', !openId);
    showStatus(message);
  };

  pkgOpenBtn?.addEventListener('click', () => {
    if (lastImportedPkgId) {
      navigate(`#/dieline/${encodeURIComponent(lastImportedPkgId)}`);
    }
  });
  document.getElementById('btn-pkg-banner-close')?.addEventListener('click', () => {
    pkgBanner?.classList.add('is-hidden');
  });

  const promptPackageConflict = ({ id, existingLabel, label }, showApplyAll = false) => {
    const dlg = document.getElementById('pkg-import-conflict-dialog');
    const descEl = document.getElementById('pkg-conflict-desc');
    const applyWrap = document.getElementById('pkg-conflict-apply-wrap');
    const applyChk = document.getElementById('chk-pkg-conflict-all');
    if (!dlg || typeof dlg.showModal !== 'function') {
      return Promise.resolve({ action: 'overwrite', applyAll: false });
    }
    if (descEl) {
      descEl.textContent = t('pkg.conflictDesc', {
        id,
        existing: existingLabel || id,
        label: label || id
      });
    }
    if (applyWrap) applyWrap.classList.toggle('is-hidden', !showApplyAll);
    if (applyChk) applyChk.checked = false;

    return new Promise(resolve => {
      const btnSkip = document.getElementById('btn-pkg-conflict-skip');
      const btnRename = document.getElementById('btn-pkg-conflict-rename');
      const btnOverwrite = document.getElementById('btn-pkg-conflict-overwrite');
      let settled = false;

      const finish = (action) => {
        if (settled) return;
        settled = true;
        btnSkip?.removeEventListener('click', onSkip);
        btnRename?.removeEventListener('click', onRename);
        btnOverwrite?.removeEventListener('click', onOverwrite);
        dlg.removeEventListener('cancel', onCancel);
        if (dlg.open) dlg.close();
        resolve({ action, applyAll: Boolean(applyChk?.checked) });
      };

      const onSkip = () => finish('skip');
      const onRename = () => finish('rename');
      const onOverwrite = () => finish('overwrite');
      const onCancel = (e) => { e.preventDefault(); finish('skip'); };

      btnSkip?.addEventListener('click', onSkip);
      btnRename?.addEventListener('click', onRename);
      btnOverwrite?.addEventListener('click', onOverwrite);
      dlg.addEventListener('cancel', onCancel);
      dlg.showModal();
    });
  };

  const handlePackageFilesImport = async (fileList) => {
    const files = Array.from(fileList || []).filter(f => f && /\.json$/i.test(f.name));
    if (files.length === 0) {
      showStatus(t('pkg.noJsonDropped'));
      return;
    }

    const imported = [];
    const skipped = [];
    const failed = [];
    let batchConflictPolicy = null;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      try {
        const text = await file.text();
        let res = importTemplatePackage(text, { onConflict: batchConflictPolicy || 'ask' });
        if (res.conflict) {
          const decision = await promptPackageConflict(res, i < files.length - 1);
          if (decision.applyAll) batchConflictPolicy = decision.action;
          res = importTemplatePackage(text, { onConflict: decision.action });
        }
        if (res.ok) imported.push(res);
        else if (res.skipped) skipped.push(res);
        else failed.push({ file: file.name, error: res.error || 'Import failed.' });
      } catch (err) {
        failed.push({ file: file.name, error: err?.message || 'Read error.' });
      }
    }

    if (imported.length > 0) {
      renderCatalogGrid();
      if (typeof renderMgrList === 'function') {
        selectedMgrBoxId = imported[imported.length - 1].id;
        renderMgrList();
      }
    }

    if (files.length === 1 && imported.length === 1) {
      const item = imported[0];
      showImportBanner(t('pkg.imported', { label: item.label, id: item.id }), { openId: item.id });
    } else if (files.length === 1 && failed.length === 1) {
      showImportBanner(`${failed[0].file}: ${failed[0].error}`, { warn: true });
    } else if (failed.length === 0 && skipped.length === 0) {
      showImportBanner(t('pkg.batchDone', { count: imported.length }), {
        openId: imported.length === 1 ? imported[0].id : ''
      });
    } else {
      const msg = t('pkg.batchPartial', {
        ok: imported.length,
        total: files.length,
        skipped: skipped.length,
        failed: failed.length
      });
      const detail = failed.length > 0 ? ` — ${failed[0].file}: ${failed[0].error}` : '';
      showImportBanner(msg + detail, { warn: failed.length > 0 });
    }
  };

  document.getElementById('btn-catalog-import-pkg')?.addEventListener('click', () => {
    if (pkgFileInput) { pkgFileInput.value = ''; pkgFileInput.click(); }
  });
  document.getElementById('btn-mgr-import-pkg')?.addEventListener('click', () => {
    if (pkgFileInput) { pkgFileInput.value = ''; pkgFileInput.click(); }
  });
  pkgFileInput?.addEventListener('change', async () => {
    if (pkgFileInput.files?.length) await handlePackageFilesImport(pkgFileInput.files);
  });

  const bindDropTarget = (el) => {
    if (!el) return;
    let dragDepth = 0;
    const hideOverlay = () => {
      dragDepth = 0;
      pkgDropOverlay?.classList.add('is-hidden');
    };
    el.addEventListener('dragenter', e => {
      if (!e.dataTransfer?.types?.includes('Files')) return;
      e.preventDefault();
      dragDepth++;
      pkgDropOverlay?.classList.remove('is-hidden');
    });
    el.addEventListener('dragover', e => {
      if (!e.dataTransfer?.types?.includes('Files')) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
    });
    el.addEventListener('dragleave', () => {
      dragDepth = Math.max(0, dragDepth - 1);
      if (dragDepth === 0) pkgDropOverlay?.classList.add('is-hidden');
    });
    el.addEventListener('drop', async e => {
      hideOverlay();
      if (!e.dataTransfer?.files?.length) return;
      e.preventDefault();
      await handlePackageFilesImport(e.dataTransfer.files);
    });
  };
  bindDropTarget(document.getElementById('view-catalog'));
  bindDropTarget(document.getElementById('view-studio-catalog'));

  document.getElementById('btn-mgr-edit-geom')?.addEventListener('click', () => {
    const desc = getBox(selectedMgrBoxId);
    if (!desc || !desc.blueprint) return;
    window.location.href = `/studio?edit=${encodeURIComponent(desc.id)}`;
  });

  document.getElementById('form-mgr-meta')?.addEventListener('submit', e => {
    e.preventDefault();
    if (!selectedMgrBoxId) return;

    const payload = {
      label: document.getElementById('inp-mgr-name-en')?.value.trim() || '',
      labelId: document.getElementById('inp-mgr-name-id')?.value.trim() || '',
      role: document.getElementById('inp-mgr-type-en')?.value.trim() || '',
      roleId: document.getElementById('inp-mgr-type-id')?.value.trim() || '',
      code: document.getElementById('inp-mgr-code')?.value.trim() || '',
      customId: document.getElementById('inp-mgr-id')?.value.trim() || ''
    };

    if (!payload.label || !payload.role || !payload.code || !payload.customId) {
      showStatus('EN Name, EN Type, Code, and ID are required.');
      return;
    }

    updateBoxMeta(selectedMgrBoxId, payload);
    renderCatalogGrid();
    renderMgrList();
    if (curType === selectedMgrBoxId) updateEditorHeader(curType);
    showStatus(t('mgr.savedToast'));
  });

  document.getElementById('btn-mgr-reset')?.addEventListener('click', () => {
    if (!selectedMgrBoxId) return;
    resetBoxMeta(selectedMgrBoxId);
    renderCatalogGrid();
    renderMgrList();
    if (curType === selectedMgrBoxId) updateEditorHeader(curType);
    showStatus(t('mgr.resetToast'));
  });

  mgrRestoreBtn?.addEventListener('click', () => {
    restoreAllBuiltinBoxes();
    renderCatalogGrid();
    renderMgrList();
    showStatus(t('status.restored'));
  });

  mgrResetSandboxBtn?.addEventListener('click', () => {
    if (!window.confirm(t('mgr.resetSandboxConfirm'))) return;
    resetAllLocalCatalogData();
    try {
      localStorage.removeItem('mahafold_workspace_cutouts_v1');
    } catch {
      // ignore storage error
    }
    const remaining = allBoxes();
    if (remaining.length > 0) {
      setCurType(remaining[0].id);
      selectedMgrBoxId = remaining[0].id;
    }
    renderCatalogGrid();
    renderMgrList();
    showStatus(t('mgr.resetSandboxToast'));
  });

  // ── Icon Update Dialog (Triggered from Packaging Manager) ────────────────
  const iconDialog = document.getElementById('icon-dieline-dialog');
  const iconTextarea = document.getElementById('inp-icon-svg');
  const iconErrorEl = document.getElementById('icon-error-msg');
  let pendingIconBoxId = null;

  const renderIconDialogPreview = (rawSvg) => {
    const res = normalizeThemeIconSvg(String(rawSvg || ''));
    const saveBtn = document.getElementById('btn-icon-save');
    if (!res.ok) {
      if (iconErrorEl) {
        iconErrorEl.textContent = res.error || 'Invalid SVG markup';
        iconErrorEl.classList.remove('is-hidden');
      }
      if (saveBtn) saveBtn.disabled = true;
      return;
    }
    if (iconErrorEl) iconErrorEl.classList.add('is-hidden');
    if (saveBtn) saveBtn.disabled = false;
    const prevDef = document.getElementById('icon-preview-default');
    const prevAct = document.getElementById('icon-preview-active');
    if (prevDef) prevDef.innerHTML = res.svg;
    if (prevAct) prevAct.innerHTML = res.svg;
  };

  const openIconDialog = (boxId) => {
    if (!iconDialog) return;
    const desc = getBox(boxId);
    if (!desc) return;
    pendingIconBoxId = desc.id;

    document.getElementById('icon-box-id').textContent = getFilingMeta(desc.id).code;
    document.getElementById('icon-box-label').textContent = getLocalizedBoxLabel(desc);
    document.getElementById('icon-prev-name-default').textContent = getLocalizedBoxLabel(desc);
    document.getElementById('icon-prev-name-active').textContent = getLocalizedBoxLabel(desc);
    document.getElementById('icon-prev-code-default').textContent = getFilingMeta(desc.id).code;
    document.getElementById('icon-prev-code-active').textContent = getFilingMeta(desc.id).code;

    const defIcon = getDefaultBoxIcon(desc.id);
    document.getElementById('btn-icon-reset')?.classList.toggle(
      'is-hidden',
      !defIcon || (desc.icon || '').trim() === defIcon.trim()
    );

    const normalized = sanitizeIconSvg(desc.icon);
    if (iconTextarea) iconTextarea.value = normalized;
    renderIconDialogPreview(normalized);

    if (!iconDialog.open) iconDialog.showModal();
    animateDialogIn(iconDialog);
  };

  const closeIconDialog = () => {
    if (iconDialog?.open) iconDialog.close();
    pendingIconBoxId = null;
  };

  document.getElementById('btn-mgr-change-icon')?.addEventListener('click', () => {
    if (selectedMgrBoxId) openIconDialog(selectedMgrBoxId);
  });

  document.getElementById('btn-mgr-reset-icon')?.addEventListener('click', () => {
    if (!selectedMgrBoxId) return;
    resetBoxIcon(selectedMgrBoxId);
    renderCatalogGrid();
    renderMgrList();
    showStatus('Default icon restored.');
  });

  iconTextarea?.addEventListener('input', () => renderIconDialogPreview(iconTextarea.value));

  document.getElementById('inp-icon-file')?.addEventListener('change', async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    if (iconTextarea) iconTextarea.value = text;
    renderIconDialogPreview(text);
    e.target.value = '';
  });

  const iconDropzone = document.getElementById('icon-dropzone');
  iconDropzone?.addEventListener('dragover', e => {
    e.preventDefault();
    iconDropzone.classList.add('is-dragover');
  });
  iconDropzone?.addEventListener('dragleave', () => iconDropzone.classList.remove('is-dragover'));
  iconDropzone?.addEventListener('drop', async e => {
    e.preventDefault();
    iconDropzone.classList.remove('is-dragover');
    const file = e.dataTransfer?.files?.[0];
    if (!file) return;
    const text = await file.text();
    if (iconTextarea) iconTextarea.value = text;
    renderIconDialogPreview(text);
  });

  document.getElementById('btn-icon-save')?.addEventListener('click', () => {
    if (!pendingIconBoxId || !iconTextarea) return;
    const resNorm = normalizeThemeIconSvg(iconTextarea.value);
    if (!resNorm.ok) return;

    updateBoxIcon(pendingIconBoxId, resNorm.svg);
    closeIconDialog();
    renderCatalogGrid();
    renderMgrList();
    showStatus('SVG icon updated.');
  });

  document.getElementById('btn-icon-reset')?.addEventListener('click', () => {
    if (!pendingIconBoxId) return;
    resetBoxIcon(pendingIconBoxId);
    closeIconDialog();
    renderCatalogGrid();
    renderMgrList();
    showStatus('Default icon restored.');
  });

  document.getElementById('btn-icon-close')?.addEventListener('click', closeIconDialog);
  document.getElementById('btn-icon-cancel')?.addEventListener('click', closeIconDialog);
  iconDialog?.addEventListener('click', e => {
    if (e.target === iconDialog) closeIconDialog();
  });

  // ── Delete Packaging Dialog (1.5s Hold-to-Confirm) ───────────────────────
  const deleteDialog = document.getElementById('delete-dieline-dialog');
  const delHoldMeterBar = document.getElementById('del-hold-meter-bar');
  const delHoldStatusText = document.getElementById('del-hold-status-text');
  const btnDelHold = document.getElementById('btn-del-hold');
  let pendingDeleteId = null;
  let holdBinding = null;

  const closeDeleteDialog = () => {
    if (holdBinding) holdBinding.reset();
    if (btnDelHold) btnDelHold.style.setProperty('--hold-progress', '0%');
    if (delHoldMeterBar) delHoldMeterBar.style.width = '0%';
    if (delHoldStatusText) delHoldStatusText.textContent = 'Hold progress: 0%';
    if (deleteDialog?.open) deleteDialog.close();
    pendingDeleteId = null;
  };

  const openDeleteDialog = (id) => {
    if (!deleteDialog) return;
    const rec = getCustomBox(id) || getBox(id);
    if (!rec) return;
    pendingDeleteId = rec.id;

    document.getElementById('del-box-label').textContent = getLocalizedBoxLabel(rec);
    document.getElementById('del-box-id').textContent = getFilingMeta(rec.id).code;
    document.getElementById('del-box-meta').textContent = rec.isCustom ? 'Custom Dieline' : 'Built-in Template';
    document.getElementById('btn-del-backup')?.classList.toggle('is-hidden', !rec.isCustom);

    if (!deleteDialog.open) deleteDialog.showModal();
    animateDialogIn(deleteDialog);
  };

  document.getElementById('btn-mgr-delete')?.addEventListener('click', () => {
    if (selectedMgrBoxId) openDeleteDialog(selectedMgrBoxId);
  });
  document.getElementById('btn-del-backup')?.addEventListener('click', () => {
    if (!pendingDeleteId) return;
    const rec = getCustomBox(pendingDeleteId);
    if (rec) downloadBoxBackupJs(rec);
  });
  document.getElementById('btn-del-close')?.addEventListener('click', closeDeleteDialog);
  document.getElementById('btn-del-cancel')?.addEventListener('click', closeDeleteDialog);
  deleteDialog?.addEventListener('click', e => {
    if (e.target === deleteDialog) closeDeleteDialog();
  });

  if (btnDelHold) {
    holdBinding = bindHoldConfirm(btnDelHold, {
      durationMs: 1500,
      onProgress: (pct) => {
        const pctRound = Math.round(pct * 100);
        btnDelHold.style.setProperty('--hold-progress', `${pctRound}%`);
        if (delHoldMeterBar) delHoldMeterBar.style.width = `${pctRound}%`;
        if (delHoldStatusText) delHoldStatusText.textContent = `Hold progress: ${pctRound}%`;
      },
      onConfirm: () => {
        if (!pendingDeleteId) return;
        const targetId = pendingDeleteId;
        deleteCustomBox(targetId);
        removeSavedState(targetId);
        closeDeleteDialog();

        const remaining = allBoxes();
        if (curType === targetId && remaining.length > 0) {
          setCurType(remaining[0].id);
        }
        selectedMgrBoxId = remaining[0]?.id || '';
        renderCatalogGrid();
        renderMgrList();
        showStatus('Packaging removed from catalog.');
      }
    });
  }

  // ── Language Switcher Reactive Hook ──────────────────────────────────────
  window.addEventListener('maha:lang-changed', () => {
    syncThemeButtons();
    setExportFormat(activeExportFormat);
    renderCatalogGrid();
    updateEditorHeader(curType);
    autoFillExportFields(curType);
    regen();
    syncCutoutsPanelUI();
    mgr3dController.refresh();
    if (parseRoute().view === 'manager') {
      renderMgrList();
    }
  });

  // ── SPA View Router ──────────────────────────────────────────────────────
  const mgr3dController = initManager3D({ showStatus });
  const views = {
    hub: document.getElementById('view-hub'),
    catalog: document.getElementById('view-catalog'),
    editor: document.getElementById('view-editor'),
    manager: document.getElementById('view-studio-catalog'),
    manager3d: document.getElementById('view-studio-3d')
  };

  const handleRemotePackageImport = async (rawUrl) => {
    if (!rawUrl) {
      navigate('#/dieline', { replace: true });
      return;
    }
    let parsed;
    try {
      parsed = new URL(rawUrl);
    } catch {
      showImportBanner(t('pkg.remoteInvalidUrl'), { warn: true });
      navigate('#/dieline', { replace: true });
      return;
    }
    const isLocalHttp = parsed.protocol === 'http:' && (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1');
    if (parsed.protocol !== 'https:' && !isLocalHttp) {
      showImportBanner(t('pkg.remoteInvalidUrl'), { warn: true });
      navigate('#/dieline', { replace: true });
      return;
    }

    const dlg = document.getElementById('pkg-remote-import-dialog');
    const descEl = document.getElementById('pkg-remote-desc');
    if (descEl) descEl.textContent = t('pkg.remoteDesc', { origin: parsed.origin });

    const approved = !dlg || typeof dlg.showModal !== 'function'
      ? false
      : await new Promise(resolve => {
        const btnCancel = document.getElementById('btn-pkg-remote-cancel');
        const btnConfirm = document.getElementById('btn-pkg-remote-confirm');
        let done = false;
        const finish = (ok) => {
          if (done) return;
          done = true;
          btnCancel?.removeEventListener('click', onCancel);
          btnConfirm?.removeEventListener('click', onConfirm);
          dlg.removeEventListener('cancel', onDlgCancel);
          if (dlg.open) dlg.close();
          resolve(ok);
        };
        const onCancel = () => finish(false);
        const onConfirm = () => finish(true);
        const onDlgCancel = (e) => { e.preventDefault(); finish(false); };
        btnCancel?.addEventListener('click', onCancel);
        btnConfirm?.addEventListener('click', onConfirm);
        dlg.addEventListener('cancel', onDlgCancel);
        dlg.showModal();
      });

    navigate('#/dieline', { replace: true });
    if (!approved) return;

    try {
      showImportBanner(`Downloading package from ${parsed.hostname}...`);
      const resp = await fetch(parsed.href, { mode: 'cors' });
      if (!resp.ok) {
        showImportBanner(t('pkg.remoteFetchFail', { status: resp.status }), { warn: true });
        return;
      }
      const text = await resp.text();
      let res = importTemplatePackage(text, { onConflict: 'ask' });
      if (res.conflict) {
        const decision = await promptPackageConflict(res, false);
        res = importTemplatePackage(text, { onConflict: decision.action });
      }
      if (res.ok) {
        renderCatalogGrid();
        if (typeof renderMgrList === 'function') {
          selectedMgrBoxId = res.id;
          renderMgrList();
        }
        showImportBanner(t('pkg.imported', { label: res.label, id: res.id }), { openId: res.id });
      } else if (res.skipped) {
        showImportBanner(t('pkg.batchPartial', { ok: 0, total: 1, skipped: 1, failed: 0 }));
      } else {
        showImportBanner(res.error || 'Failed to import template package.', { warn: true });
      }
    } catch (err) {
      showImportBanner(err?.message || t('pkg.remoteFetchFail', { status: 'network' }), { warn: true });
    }
  };

  const applyActiveRoute = (route = parseRoute()) => {
    // Close any open modal dialog (e.g. Export modal) when navigating between SPA views
    document.querySelectorAll('dialog[open]').forEach(dlg => {
      try { dlg.close(); } catch { /* ignore */ }
    });
    const effectiveView = route.view === 'import' ? 'catalog' : route.view;
    Object.entries(views).forEach(([key, sec]) => {
      if (!sec) return;
      sec.hidden = key !== effectiveView;
    });
    document.body.classList.toggle('is-editor-view', effectiveView === 'editor');
    if (effectiveView === 'editor') {
      document.getElementById('maha-crosshair')?.classList.add('is-hidden');
    }

    if (route.view === 'import') {
      renderCatalogGrid();
      requestAnimationFrame(() => syncRulerCarriage());
      handleRemotePackageImport(route.pkgUrl);
      return;
    }

    if (route.view === 'hub') {
      if (!hubAnimatedOnce) {
        hubAnimatedOnce = true;
        animateHubEntrance();
      }
    } else if (route.view === 'catalog') {
      renderCatalogGrid();
      requestAnimationFrame(() => {
        syncRulerCarriage();
        if (bootRevealComplete) animateCatalogWorkspaceIn();
      });
    } else if (route.view === 'editor') {
      const targetBox = getBox(route.boxId) || allBoxes()[0];
      if (!targetBox) {
        navigate('#/dieline', { replace: true });
        return;
      }
      if (route.boxId !== targetBox.id) {
        navigate(`#/dieline/${encodeURIComponent(targetBox.id)}`, { replace: true });
        return;
      }
      syncInspectorModeContext();
      window.selectBoxType(targetBox.id);
    } else if (route.view === 'manager') {
      renderMgrList();
    } else if (route.view === 'manager3d') {
      mgr3dController.refresh();
    }
  };

  // ── Precision UX: Drafting Crosshair, Experimental RMB Gestures, Ctrl+K ─
  const crosshair = initDraftingCrosshair();

  initRightClickGestures({
    showStatus,
    getRadialSectors: () => {
      const route = parseRoute();
      return [
        { lines: ['DIELINE', 'GENERATOR'], isCurrent: route.view === 'catalog', onSelect: () => navigate('#/dieline') },
        { lines: ['STUDIO', 'GENERATOR'], isCurrent: false, onSelect: () => { window.location.href = '/studio'; } },
        { lines: ['PACKAGING', 'MANAGER'], isCurrent: route.view === 'manager', onSelect: () => navigate('#/manager') },
        { lines: ['3D', 'STUDIO'], isCurrent: false, onSelect: () => { window.location.href = 'tools/studio3d.html'; } },
        { lines: ['← HOME'], isCurrent: route.view === 'hub', onSelect: () => navigate('#/') }
      ];
    },
    getActiveListItems: () => {
      const route = parseRoute();
      if (route.view === 'catalog') {
        const cards = Array.from(document.querySelectorAll('#catalog-grid .cat-card:not(.is-hidden)'));
        return cards.map(card => ({
          label: card.querySelector('.cat-card-name')?.textContent || card.dataset.boxId || 'Template',
          sub: card.querySelector('.cat-card-id')?.textContent || '',
          onSelect: () => card.click()
        }));
      }
      if (route.view === 'manager') {
        const rows = Array.from(document.querySelectorAll('#mgr-list .mgr-item'));
        return rows.map(row => ({
          label: row.querySelector('.mgr-item-title')?.textContent || row.dataset.id || 'Item',
          sub: row.querySelector('.mgr-item-sub')?.textContent || '',
          onSelect: () => row.click()
        }));
      }
      return [];
    }
  });

  initCommandPalette({
    getCommandItems: () => {
      const items = [
        { title: 'MAHAFOLD Hub', meta: 'MODULE · #/', keywords: 'home launcher', onSelect: () => navigate('#/') },
        { title: 'Dieline Generator', meta: 'MODULE · #/dieline', keywords: 'catalog packaging box', onSelect: () => navigate('#/dieline') },
        { title: 'Studio Generator', meta: 'MODULE · /studio', keywords: 'cad blueprint builder', onSelect: () => { window.location.href = '/studio'; } },
        { title: 'Packaging Manager', meta: 'MODULE · #/manager', keywords: 'metadata icons registry', onSelect: () => navigate('#/manager') }
      ];
      allBoxes().forEach(desc => {
        items.push({
          title: getLocalizedBoxLabel(desc),
          meta: `DIELINE · ${desc.code || desc.id}`,
          keywords: `${desc.id} ${desc.label} ${desc.role || ''}`,
          onSelect: () => navigate(`#/dieline/${encodeURIComponent(desc.id)}`)
        });
      });
      return items;
    }
  });

  void crosshair;
  void syncCatalogRulerNow;

  upgradeLegacyQueryRoute();
  renderCatalogGrid();
  syncAllOptToggles();
  applyI18n(document);

  onRouteChange(route => {
    applyActiveRoute(route);
  });

  applyActiveRoute(parseRoute());
  return Promise.resolve();
}
