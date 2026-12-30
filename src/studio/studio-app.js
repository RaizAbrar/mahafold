/**
 * MAHAFOLD — Generator Studio v2 Controller
 * Compact 100dvh Figma/CAD-style visual packaging dieline studio.
 */

import { clamp, round3 } from '../primitives.js';
import { getOffsetPath } from '../offset-path.js';
import {
  saveStudio3DHandoff,
  loadStudio3DHandoff,
  STUDIO3D_HANDOFF_KEY
} from '../viewer3d/fold3d-store.js';
import {
  ALLOWED_FUNCS,
  normalizeRule,
  evalRule,
  evalCondition,
  validateRule,
  validateCondition
} from './expr.js';
import {
  evaluateBlueprint,
  resolveEdgeAttachment,
  validateBlueprintGeometry,
  createStarterBlueprint,
  buildEvaluationScope,
  getBaseEdgeSpecs,
  walkBlueprintPanels,
  getEditableParamDefs,
  convertExtraFoldPresetToPath,
  convertCutoutPresetToPath,
  STRESS_TEST_CASES,
  DEFAULT_STUDIO_ICON
} from './blueprint.js';
import {
  check as checkConstraintsLive,
  normalizeRules,
  describe as describeConstraint
} from '../constraints.js';
import {
  generateStudioDescriptorCode,
  extractBlueprintFromCode
} from './codegen.js';
import {
  PACKAGE_FORMAT,
  downloadTemplatePackage,
  validateTemplatePackage
} from '../template-package.js';
import {
  getBox,
  getCustomBox,
  saveCustomBox,
  updateCustomBox
} from '../registry.js';
import { bindLangSwitchers, t, getLang } from '../i18n.js';
import { registerStudioI18n } from './studio-i18n.js';
registerStudioI18n();
import {
  animateStudioWorkspaceIn,
  animateStudioPlot,
  animateStudioTabChange,
  animateStudioDrawerChange
} from '../motion.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const PX_PER_MM = 2.0;

// ---------- Bespoke Technical CAD SVG Icons (Zero stock icons, zero emojis) ----------
const STUDIO_ICONS = {
  sun: `<circle cx="10" cy="10" r="3.5"/><path d="M10 2v2M10 16v2M2 10h2M16 10h2M4.3 4.3l1.4 1.4M14.3 14.3l1.4 1.4M15.7 4.3l-1.4 1.4M5.7 14.3l-1.4 1.4"/>`,
  eclipse: `<path d="M14.5 12.2A5.5 5.5 0 0 1 7.8 5.5a5.5 5.5 0 1 0 6.7 6.7z"/>`,
  fx: `<svg width="13" height="13" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M9 4.5C7.8 4.5 7 5.3 7 6.8v7.7c0 1-.6 1.8-1.8 1.8M4.5 9.5h4.5M11.5 9.5l4.2 5.2M15.7 9.5l-4.2 5.2"/></svg>`,
  mirror: `<svg width="13" height="13" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M10 3v14" stroke-dasharray="2 1.5"/><path d="M7.5 6L3.5 10l4 4zM12.5 6l4 4-4 4z"/></svg>`,
  plus: `<svg width="12" height="12" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M10 4v12M4 10h12"/></svg>`,
  trash: `<svg width="12" height="12" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15"/></svg>`,
  moveUp: `<svg width="11" height="11" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M5 12l5-5 5 5"/></svg>`,
  moveDown: `<svg width="11" height="11" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M5 8l5 5 5-5"/></svg>`,
  dirOut: `<svg width="13" height="13" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M10 16V4M6 8l4-4 4 4"/></svg>`,
  dirFwd: `<svg width="13" height="13" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M4 10h12M12 6l4 4-4 4"/></svg>`,
  dirIn: `<svg width="13" height="13" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M10 4v12M6 12l4 4 4-4"/></svg>`,
  dirBack: `<svg width="13" height="13" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M16 10H4M8 6l-4 4 4 4"/></svg>`,
  strip: `<svg width="13" height="13" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="2" y="6" width="4" height="8"/><rect x="6" y="6" width="5" height="8"/><rect x="11" y="6" width="4" height="8"/><rect x="15" y="6" width="3" height="8"/></svg>`,
  tray: `<svg width="13" height="13" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="6.5" y="6.5" width="7" height="7"/><path d="M6.5 6.5V3h7v3.5M6.5 13.5V17h7v-3.5M6.5 6.5H3v7h3.5M13.5 6.5H17v7h-3.5"/></svg>`,
  reset: `<svg width="12" height="12" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M4 10a6 6 0 1 0 1.8-4.2L4 7.5"/><path d="M4 3.5v4h4"/></svg>`
};

function getEdgeTypeShort(typeKey) {
  const k = typeKey || 'none';
  return t(`st.edgeType.${k}`);
}

function getSideLabel(edgeKey) {
  if (
    edgeKey === 'top' || edgeKey === 'bottom' || edgeKey === 'left' || edgeKey === 'right' ||
    edgeKey === 'top_l' || edgeKey === 'top_r' || edgeKey === 'bot_l' || edgeKey === 'bot_r'
  ) {
    return t(`st.side.${edgeKey}`);
  }
  if (edgeKey === 'outer') {
    return getLang() === 'id' ? 'Luar' : 'Outer';
  }
  if (typeof edgeKey === 'string' && /^e\d+$/.test(edgeKey)) {
    return t('st.side.edge', { idx: Number(edgeKey.slice(1)) + 1 });
  }
  return edgeKey || '';
}

// ---------- Application State ----------
let blueprint = createStarterBlueprint('rte_carton');
let liveValues = { L: 120, W: 60, H: 160, bleed: 3, board: 0.5 };
let editBoxId = null;

let activeRailSection = 'structure'; // 'structure' | 'folds' | 'vars' | 'meta'
let isLeftCollapsed = false;
let isRightCollapsed = false;
let mobileSheet = 'none'; // 'none' | 'left' | 'right'
const mqMobileStudio = window.matchMedia('(max-width: 960px)');
let newPanelInitShape = 'rect'; // 'rect' | 'trapezoid' | 'triangle' | 'hexagon' | 'octagon'

let selectedTarget = {
  kind: 'edge', // 'edge' | 'panel' | 'cutout' | 'seamFold'
  panelId: 'p1',
  edgeKey: 'top',
  cutoutId: null,
  seamId: null,
  seamLabel: ''
};

let inspectorEdgeTab = 'cut'; // 'cut' | 'fold'
let expandedStepIdx = 0;
let expandedExtraFoldIdx = 0;
let expandedPathStepKey = '';

let viewOpts = {
  cut: true,
  fold: true,
  bleed: true,
  labels: true,
  dims: true,
  zoom: 1.0,
  panX: 0,
  panY: 0
};

let refOverlaySvgMarkup = '';
let refOverlayOpacity = 0.4;
let refOverlayCalib = {
  scaleMode: 'mm', // 'mm' | 'pt' | 'custom'
  customScale: 1,
  offsetX: 0,
  offsetY: 0,
  rotate: 0,
  flipX: false,
  opacity: 0.4
};

const STUDIO_DRAFT_PREFIX = 'mahafold_studio_draft_v1::';
let isDirty = false;
let savedSnapshotJson = '';
let draftSaveTimer = null;
let lazyValidationTimer = null;
let lastValidationReport = null;
let activeCenterTabId = 'view-tab-canvas';
let stressTabDirty = true;
let codeTabDirty = true;

function getDraftStorageKey() {
  return `${STUDIO_DRAFT_PREFIX}${editBoxId || 'new'}`;
}

function syncDirtyUi() {
  const dot = document.getElementById('hdr-dirty-dot');
  if (dot) dot.hidden = !isDirty;
}

function markBaselineSaved() {
  savedSnapshotJson = JSON.stringify(blueprint);
  isDirty = false;
  syncDirtyUi();
}

function clearActiveDraft() {
  try { localStorage.removeItem(getDraftStorageKey()); } catch { /* ignore */ }
}

function scheduleDraftSave() {
  if (draftSaveTimer) clearTimeout(draftSaveTimer);
  draftSaveTimer = setTimeout(() => {
    draftSaveTimer = null;
    if (!isDirty) return;
    try {
      localStorage.setItem(getDraftStorageKey(), JSON.stringify({
        savedAt: Date.now(),
        editBoxId: editBoxId || null,
        blueprint
      }));
    } catch { /* quota full or disabled */ }
  }, 450);
}

function checkDirtyAgainstBaseline() {
  const curJson = JSON.stringify(blueprint);
  const nextDirty = Boolean(savedSnapshotJson && curJson !== savedSnapshotJson);
  if (nextDirty !== isDirty) {
    isDirty = nextDirty;
    syncDirtyUi();
  }
  if (isDirty) scheduleDraftSave();
}

function showDraftRecoveryIfExists() {
  const banner = document.getElementById('draft-recovery-banner');
  const textEl = document.getElementById('draft-recovery-text');
  if (!banner) return;
  try {
    const raw = localStorage.getItem(getDraftStorageKey());
    if (!raw) { banner.hidden = true; return; }
    const parsed = JSON.parse(raw);
    if (!parsed?.blueprint || typeof parsed.blueprint !== 'object') {
      banner.hidden = true;
      return;
    }
    const when = parsed.savedAt ? new Date(parsed.savedAt).toLocaleTimeString(getLang() === 'id' ? 'id-ID' : 'en-US', { hour: '2-digit', minute: '2-digit' }) : '';
    const name = parsed.blueprint.label || parsed.blueprint.id || 'Draft';
    if (textEl) {
      textEl.textContent = t('st.draft.found', { name, when: when ? ` (${when})` : '' });
    }
    banner.hidden = false;
  } catch {
    banner.hidden = true;
  }
}

function generateCatalogIconSvgFromGeom(geom) {
  if (!geom || !Array.isArray(geom.outlines) || !geom.outlines[0]) return DEFAULT_STUDIO_ICON;
  const vbSize = 32;
  const pad = 3.5;
  const gw = Math.max(1, Number(geom.w) || 100);
  const gh = Math.max(1, Number(geom.h) || 100);
  const scale = Math.min((vbSize - pad * 2) / gw, (vbSize - pad * 2) / gh);
  const cx = vbSize / 2;
  const cy = vbSize / 2;

  const fmt = (n) => Number(n.toFixed(2));
  const mapCmds = (cmds) => {
    if (!Array.isArray(cmds)) return '';
    return cmds.map(c => {
      if (!Array.isArray(c) || c.length === 0) return '';
      const t = c[0];
      if (t === 'Z' || t === 'z') return 'Z';
      const coords = [];
      for (let i = 1; i + 1 < c.length; i += 2) {
        coords.push(fmt(cx + c[i] * scale), fmt(cy + c[i + 1] * scale));
      }
      return `${t}${coords.join(' ')}`;
    }).join('');
  };

  const outD = mapCmds(geom.outlines[0]);
  const cutDs = (geom.cuts || []).slice(0, 12).map(c => {
    const d = mapCmds(c);
    return d ? `<path d="${d}" stroke="currentColor" stroke-width="0.9" fill="none"/>` : '';
  }).join('');
  const foldDs = (geom.folds || []).slice(0, 24).map(f => {
    if (Array.isArray(f) && typeof f[0] === 'number' && f.length >= 4) {
      return `<line x1="${fmt(cx + f[0] * scale)}" y1="${fmt(cy + f[1] * scale)}" x2="${fmt(cx + f[2] * scale)}" y2="${fmt(cy + f[3] * scale)}" stroke="currentColor" stroke-width="0.8" stroke-dasharray="1.8 1.5" opacity="0.72"/>`;
    }
    const d = mapCmds(f);
    return d ? `<path d="${d}" stroke="currentColor" stroke-width="0.8" stroke-dasharray="1.8 1.5" fill="none" opacity="0.72"/>` : '';
  }).join('');

  return `<svg class="bt-icon" viewBox="0 0 ${vbSize} ${vbSize}" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"><path d="${outD}"/>${foldDs}${cutDs}</svg>`;
}

function mirrorEdgeObjAlongS(edgeObj) {
  const cloned = cloneDeep(edgeObj || { type: 'none' });
  const flipRule = (val) => {
    if (val === undefined || val === null) return val;
    if (typeof val === 'number') return { mode: 'formula', expr: `edgeLen - (${val})` };
    if (typeof val === 'string') return { mode: 'formula', expr: `edgeLen - (${val})` };
    if (val && typeof val === 'object') {
      if (val.mode === 'fixed' && Number.isFinite(Number(val.value))) {
        return { mode: 'formula', expr: `edgeLen - (${Number(val.value)})` };
      }
      if (val.mode === 'formula' && val.expr) {
        return { ...val, expr: `edgeLen - (${val.expr})` };
      }
    }
    return val;
  };
  const flipSingle = (att) => {
    if (!att || typeof att !== 'object') return;
    if (att.creaseStartInset !== undefined || att.creaseEndInset !== undefined) {
      const s0 = att.creaseStartInset;
      att.creaseStartInset = att.creaseEndInset;
      att.creaseEndInset = s0;
    }
    if (Array.isArray(att.extraFolds)) {
      att.extraFolds.forEach(ef => {
        if (!ef || typeof ef !== 'object') return;
        if (ef.sRule !== undefined) ef.sRule = flipRule(ef.sRule);
        if (ef.s1Rule !== undefined) ef.s1Rule = flipRule(ef.s1Rule);
        if (ef.s2Rule !== undefined) ef.s2Rule = flipRule(ef.s2Rule);
        if (ef.startSRule !== undefined) ef.startSRule = flipRule(ef.startSRule);
      });
    }
    if (Array.isArray(att.cases)) {
      att.cases.forEach(c => flipSingle(c?.edge));
    }
  };
  flipSingle(cloned);
  return cloned;
}

const undoStack = [];
const redoStack = [];
const MAX_HISTORY = 40;

let activeFxBinding = null;
let lastPopoverTrigger = null;
let uidCounter = 1;
let lastEvalGeom = null;
let selectedEdgeBranch = {
  panelId: null,
  edgeKey: null,
  caseId: null // null = ELSE (Default)
};

// ---------- UI State: Collapsible Tree, Mobile Focus Zoom & Desktop Measure Tool ----------
let toastHideTimer = null;
const expandedPanelIds = new Set();
let hasSeededExpandedPanel = false;
let seamFoldsExpanded = false;
let preSheetView = null;
let prevMobileSheet = 'none';

let measureActive = false;
let measurePtA = null; // { x, y, snapped }
let measurePtB = null;
let measureHoverPt = null;
let lastCanvasOrigin = { cx: 0, cy: 0, totalW: 200, totalH: 200 };

function capturePreSheetView() {
  if (!preSheetView) {
    preSheetView = {
      zoom: viewOpts.zoom,
      panX: viewOpts.panX,
      panY: viewOpts.panY
    };
  }
}

function restorePreSheetView() {
  if (preSheetView) {
    viewOpts.zoom = preSheetView.zoom;
    viewOpts.panX = preSheetView.panX;
    viewOpts.panY = preSheetView.panY;
    preSheetView = null;
    applyCanvasTransform();
  }
}

function getSelectedTargetBoundsMM(geom) {
  if (!geom?.hitMap) return null;
  if (selectedTarget.kind === 'edge') {
    const eh = geom.hitMap.edges?.find(e => e.panelId === selectedTarget.panelId && e.edgeKey === selectedTarget.edgeKey);
    if (eh) {
      return {
        minX: Math.min(eh.x1, eh.x2), maxX: Math.max(eh.x1, eh.x2),
        minY: Math.min(eh.y1, eh.y2), maxY: Math.max(eh.y1, eh.y2)
      };
    }
  } else if (selectedTarget.kind === 'seamFold') {
    const sf = geom.hitMap.seamFolds?.find(s => s.id === selectedTarget.seamId);
    if (sf) {
      return {
        minX: Math.min(sf.x1, sf.x2), maxX: Math.max(sf.x1, sf.x2),
        minY: Math.min(sf.y1, sf.y2), maxY: Math.max(sf.y1, sf.y2)
      };
    }
  } else if (selectedTarget.kind === 'cutout') {
    const hc = geom.hitMap.cutouts?.find(c => c.id === selectedTarget.cutoutId);
    if (hc && Array.isArray(hc.cmds)) {
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      hc.cmds.forEach(cmd => {
        if (!Array.isArray(cmd)) return;
        for (let i = 1; i + 1 < cmd.length; i += 2) {
          if (cmd[i] < minX) minX = cmd[i];
          if (cmd[i] > maxX) maxX = cmd[i];
          if (cmd[i + 1] < minY) minY = cmd[i + 1];
          if (cmd[i + 1] > maxY) maxY = cmd[i + 1];
        }
      });
      if (Number.isFinite(minX)) return { minX, maxX, minY, maxY };
    }
  } else if (selectedTarget.kind === 'panel') {
    const ph = geom.hitMap.panels?.find(p => p.id === selectedTarget.panelId);
    if (ph) {
      return { minX: ph.xL, maxX: ph.xR, minY: ph.yT, maxY: ph.yB };
    }
  }
  return null;
}

function focusCanvasOnSelectedTarget() {
  if (!mqMobileStudio.matches || mobileSheet === 'none') return;
  const vp = document.getElementById('studio-viewport');
  if (!vp || !lastEvalGeom) return;
  const b = getSelectedTargetBoundsMM(lastEvalGeom);
  if (!b) return;

  const vw = vp.clientWidth || 360;
  const vh = vp.clientHeight || 640;
  const sheetH = Math.round(window.innerHeight * 0.58);
  const topVisH = Math.max(120, vh - sheetH);
  const targetCenterY = topVisH * 0.52;

  const objW = Math.max(32, (b.maxX - b.minX) + 54);
  const objH = Math.max(32, (b.maxY - b.minY) + 54);
  const fitZoom = Math.min(
    (vw - 44) / (objW * PX_PER_MM),
    (topVisH - 36) / (objH * PX_PER_MM)
  );
  const nextZoom = Math.max(0.55, Math.min(2.6, Math.round(fitZoom * 20) / 20));
  const midX = (b.minX + b.maxX) / 2;
  const midY = (b.minY + b.maxY) / 2;

  viewOpts.zoom = nextZoom;
  viewOpts.panX = -midX * PX_PER_MM * nextZoom;
  viewOpts.panY = (targetCenterY - vh / 2) - midY * PX_PER_MM * nextZoom;
  applyCanvasTransform();
}

function extractSnapVertices(geom) {
  const pts = [];
  const pushPt = (x, y) => {
    if (Number.isFinite(x) && Number.isFinite(y)) pts.push({ x, y });
  };
  const scanCmds = (cmds) => {
    if (!Array.isArray(cmds)) return;
    cmds.forEach(c => {
      if (!Array.isArray(c) || c.length < 3) return;
      const t = c[0];
      if (t === 'M' || t === 'L') pushPt(c[1], c[2]);
      else if (t === 'C' && c.length >= 7) pushPt(c[5], c[6]);
      else if (t === 'Q' && c.length >= 5) pushPt(c[3], c[4]);
    });
  };
  (geom?.outlines || []).forEach(scanCmds);
  (geom?.cuts || []).forEach(scanCmds);
  (geom?.folds || []).forEach(f => {
    if (Array.isArray(f) && typeof f[0] === 'number' && f.length >= 4) {
      pushPt(f[0], f[1]);
      pushPt(f[2], f[3]);
    } else {
      scanCmds(f);
    }
  });
  return pts;
}

function clientToCanvasMM(clientX, clientY) {
  const svg = document.getElementById('studio-svg');
  if (!svg) return null;
  const rect = svg.getBoundingClientRect();
  if (!rect.width || !rect.height) return null;
  const vx = ((clientX - rect.left) / rect.width) * lastCanvasOrigin.totalW;
  const vy = ((clientY - rect.top) / rect.height) * lastCanvasOrigin.totalH;
  return { x: vx - lastCanvasOrigin.cx, y: vy - lastCanvasOrigin.cy };
}

function snapMeasurePoint(mmPt, bypassSnap = false, anchorPt = null, lockAxis = false) {
  if (!mmPt) return null;
  let pt = { x: round3(mmPt.x), y: round3(mmPt.y), snapped: false };
  if (!bypassSnap && lastEvalGeom) {
    const tolMM = Math.max(2, 10 / Math.max(0.3, viewOpts.zoom * PX_PER_MM));
    let best = null;
    let bestD = tolMM;
    const verts = extractSnapVertices(lastEvalGeom);
    for (let i = 0; i < verts.length; i++) {
      const d = Math.hypot(verts[i].x - mmPt.x, verts[i].y - mmPt.y);
      if (d < bestD) {
        bestD = d;
        best = verts[i];
      }
    }
    if (best) pt = { x: round3(best.x), y: round3(best.y), snapped: true };
  }
  if (lockAxis && anchorPt) {
    const dx = Math.abs(pt.x - anchorPt.x);
    const dy = Math.abs(pt.y - anchorPt.y);
    if (dx >= dy) pt.y = anchorPt.y;
    else pt.x = anchorPt.x;
  }
  return pt;
}

function renderMeasureOverlay() {
  const svg = document.getElementById('studio-svg');
  const readout = document.getElementById('measure-readout');
  if (!svg) return;
  svg.querySelector('#measure-overlay-layer')?.remove();

  if (!measureActive) {
    if (readout) readout.hidden = true;
    return;
  }

  const g = document.createElementNS(SVG_NS, 'g');
  g.setAttribute('id', 'measure-overlay-layer');
  g.style.pointerEvents = 'none';

  const { cx, cy } = lastCanvasOrigin;
  const dotR = Math.max(1.2, 3.6 / Math.max(0.35, viewOpts.zoom * PX_PER_MM));
  const addDot = (p) => {
    const c = document.createElementNS(SVG_NS, 'circle');
    c.setAttribute('cx', String(round3(cx + p.x)));
    c.setAttribute('cy', String(round3(cy + p.y)));
    c.setAttribute('r', String(round3(dotR)));
    c.setAttribute('class', 'measure-snap-dot');
    g.appendChild(c);
  };

  const endPt = measurePtB || measureHoverPt;
  if (measurePtA) addDot(measurePtA);
  if (endPt) {
    if (measurePtA) {
      const ln = document.createElementNS(SVG_NS, 'line');
      ln.setAttribute('x1', String(round3(cx + measurePtA.x)));
      ln.setAttribute('y1', String(round3(cy + measurePtA.y)));
      ln.setAttribute('x2', String(round3(cx + endPt.x)));
      ln.setAttribute('y2', String(round3(cy + endPt.y)));
      ln.setAttribute('class', 'measure-line');
      g.appendChild(ln);
    }
    if (endPt.snapped || measurePtB) addDot(endPt);
  }
  svg.appendChild(g);

  if (readout) {
    if (measurePtA && endPt) {
      const dx = endPt.x - measurePtA.x;
      const dy = endPt.y - measurePtA.y;
      const dist = Math.hypot(dx, dy);
      const ang = (Math.atan2(dy, dx) * 180) / Math.PI;
      readout.textContent = `${dist.toFixed(2)} mm · ΔX ${Math.abs(dx).toFixed(2)} · ΔY ${Math.abs(dy).toFixed(2)} · ${ang.toFixed(1)}°`;
      readout.hidden = false;
    } else {
      readout.textContent = t('st.measure.hint');
      readout.hidden = false;
    }
  }
}

function setMeasureToolActive(active) {
  measureActive = Boolean(active) && !mqMobileStudio.matches;
  const btn = document.getElementById('btn-measure-tool');
  const vp = document.getElementById('studio-viewport');
  if (btn) btn.setAttribute('aria-pressed', String(measureActive));
  if (vp) vp.classList.toggle('is-measuring', measureActive);
  if (!measureActive) {
    measurePtA = null;
    measurePtB = null;
    measureHoverPt = null;
  }
  renderMeasureOverlay();
}

function nextUid(prefix = 'u') {
  return `${prefix}-${uidCounter++}`;
}

function cloneDeep(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function escHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function slugifyId(raw) {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'custom_carton';
}

function pushHistory() {
  undoStack.push(cloneDeep(blueprint));
  if (undoStack.length > MAX_HISTORY) undoStack.shift();
  redoStack.length = 0;
  syncHistoryButtons();
}

function syncHistoryButtons() {
  const undoDisabled = String(undoStack.length === 0);
  const redoDisabled = String(redoStack.length === 0);
  const btnUndo = document.getElementById('btn-undo');
  const btnRedo = document.getElementById('btn-redo');
  const btnMobUndo = document.getElementById('btn-mob-undo');
  const btnMobRedo = document.getElementById('btn-mob-redo');
  if (btnUndo) btnUndo.setAttribute('aria-disabled', undoDisabled);
  if (btnRedo) btnRedo.setAttribute('aria-disabled', redoDisabled);
  if (btnMobUndo) btnMobUndo.setAttribute('aria-disabled', undoDisabled);
  if (btnMobRedo) btnMobRedo.setAttribute('aria-disabled', redoDisabled);
}

function showToast(msg) {
  const el = document.getElementById('studio-toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('is-visible');
  if (toastHideTimer) clearTimeout(toastHideTimer);
  toastHideTimer = setTimeout(() => {
    el.classList.remove('is-visible');
  }, 2600);
}

function syncLiveDefaultsFromBlueprint() {
  const next = {
    L: 120,
    W: 60,
    H: 160,
    bleed: 3,
    board: Number.isFinite(Number(blueprint.boardDefault)) ? Number(blueprint.boardDefault) : 0.5
  };
  for (const p of blueprint.params || []) {
    if (p?.key && Number.isFinite(Number(p.def))) {
      next[p.key] = Number(p.def);
    }
  }
  liveValues = next;
}

function ensureValidSelection() {
  if (selectedTarget.kind === 'seamFold' && selectedTarget.seamId) return;
  const allPanels = walkBlueprintPanels(blueprint);
  if (selectedTarget.kind === 'cutout') {
    const exists = (blueprint.cutouts || []).some(c => c.id === selectedTarget.cutoutId);
    if (exists) return;
  }
  if (allPanels.length === 0) return;

  const entry = allPanels.find(p => p.id === selectedTarget.panelId);
  if (!entry) {
    const firstEdges = listAllEditableEdges();
    if (firstEdges.length > 0) {
      selectedTarget = {
        kind: 'edge',
        panelId: firstEdges[0].panelId,
        edgeKey: firstEdges[0].edgeKey,
        cutoutId: null,
        seamId: null,
        seamLabel: ''
      };
    } else {
      selectedTarget = {
        kind: 'panel',
        panelId: allPanels[0].id,
        edgeKey: null,
        cutoutId: null,
        seamId: null,
        seamLabel: ''
      };
    }
    return;
  }

  if (selectedTarget.kind === 'edge') {
    const editableEdges = listAllEditableEdges().filter(e => e.panelId === entry.id);
    if (editableEdges.length === 0) {
      selectedTarget = {
        kind: 'panel',
        panelId: entry.id,
        edgeKey: null,
        cutoutId: null,
        seamId: null,
        seamLabel: ''
      };
    } else if (!editableEdges.some(e => e.edgeKey === selectedTarget.edgeKey)) {
      selectedTarget.edgeKey = editableEdges[0].edgeKey;
    }
  }
}

// ---------- Theme Switcher (Light / Dark) ----------
function isDarkThemeActive() {
  const dt = document.documentElement.getAttribute('data-theme');
  if (dt === 'dark') return true;
  if (dt === 'light') return false;
  return Boolean(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
}

function syncThemeToggleUI() {
  const isDark = isDarkThemeActive();
  const iconSvg = document.getElementById('theme-icon-svg');
  const btn = document.getElementById('btn-theme-toggle');
  if (iconSvg) {
    iconSvg.innerHTML = isDark ? STUDIO_ICONS.sun : STUDIO_ICONS.eclipse;
  }
  if (btn) {
    const nextLabel = isDark ? t('st.act.themeLight') : t('st.act.themeDark');
    btn.setAttribute('aria-label', nextLabel);
    btn.setAttribute('title', nextLabel);
  }
}

function initThemeSwitcher() {
  syncThemeToggleUI();
  document.getElementById('btn-theme-toggle')?.addEventListener('click', () => {
    const nextTheme = isDarkThemeActive() ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', nextTheme);
    try {
      localStorage.setItem('mahafold_theme', nextTheme);
    } catch {}
    syncThemeToggleUI();
    refreshOutputsOnly();
    showToast(nextTheme === 'dark' ? t('st.toast.themeDark') : t('st.toast.themeLight'));
  });
}

// ---------- Accessible Toolbar Roving Tabindex Fallback & Tabs ----------
function initToolbarFallback(toolbarEl) {
  if (!toolbarEl || 'focusGroup' in HTMLElement.prototype) return;
  const items = Array.from(toolbarEl.querySelectorAll('button, a[href]'));
  if (items.length === 0) return;

  items.forEach((el, i) => {
    el.tabIndex = i === 0 ? 0 : -1;
  });

  toolbarEl.addEventListener('focusin', ({ target }) => {
    if (items.includes(target)) {
      items.forEach(el => {
        el.tabIndex = el === target ? 0 : -1;
      });
    }
  });

  toolbarEl.addEventListener('keydown', (e) => {
    const curIdx = items.indexOf(document.activeElement);
    if (curIdx === -1) return;
    const vertical = toolbarEl.getAttribute('aria-orientation') === 'vertical';
    const nextKey = vertical ? 'ArrowDown' : 'ArrowRight';
    const prevKey = vertical ? 'ArrowUp' : 'ArrowLeft';

    let nextIdx = -1;
    if (e.key === nextKey) nextIdx = (curIdx + 1) % items.length;
    else if (e.key === prevKey) nextIdx = (curIdx - 1 + items.length) % items.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = items.length - 1;

    if (nextIdx !== -1) {
      e.preventDefault();
      items[nextIdx].focus();
    }
  });
}

function initCenterTabs() {
  const tablist = document.getElementById('center-tablist');
  if (!tablist) return { activateTab: () => {} };

  const tabs = Array.from(tablist.querySelectorAll('[role="tab"]'));
  const panels = tabs.map(t => document.getElementById(t.dataset.panel)).filter(Boolean);

  function activateTab(targetTab, focusIt = false) {
    if (!targetTab) return;
    activeCenterTabId = targetTab.id;
    for (const tab of tabs) {
      const isSelected = tab === targetTab;
      tab.setAttribute('aria-selected', String(isSelected));
      tab.tabIndex = isSelected ? 0 : -1;
      const panel = document.getElementById(tab.dataset.panel);
      if (panel) {
        panel.hidden = isSelected ? false : 'until-found';
      }
    }
    if (targetTab.id === 'view-tab-stress' && stressTabDirty) {
      const report = lastValidationReport || validateBlueprintGeometry(blueprint);
      lastValidationReport = report;
      renderStressMatrix(report);
      stressTabDirty = false;
    } else if (targetTab.id === 'view-tab-code' && codeTabDirty) {
      const codeEl = document.getElementById('code-preview-el');
      if (codeEl) codeEl.textContent = generateStudioDescriptorCode(blueprint);
      codeTabDirty = false;
    }
    if (focusIt) targetTab.focus();
    if (typeof targetTab.scrollIntoView === 'function') {
      targetTab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
    animateStudioTabChange(targetTab.dataset.panel);
  }

  tabs.forEach((tab, idx) => {
    tab.addEventListener('click', () => activateTab(tab, false));
    tab.addEventListener('keydown', (e) => {
      let nextIdx = -1;
      if (e.key === 'ArrowRight') nextIdx = (idx + 1) % tabs.length;
      else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + tabs.length) % tabs.length;
      else if (e.key === 'Home') nextIdx = 0;
      else if (e.key === 'End') nextIdx = tabs.length - 1;
      if (nextIdx !== -1) {
        e.preventDefault();
        activateTab(tabs[nextIdx], true);
      }
    });
  });

  panels.forEach(panel => {
    panel.addEventListener('beforematch', () => {
      const owner = tabs.find(t => t.dataset.panel === panel.id);
      if (owner) activateTab(owner, false);
    });
  });

  return { activateTab: id => activateTab(tabs.find(t => t.id === id), false) };
}

function initSubTabs() {
  const tablist = document.getElementById('insp-edge-tablist');
  if (!tablist) return;
  const tabs = Array.from(tablist.querySelectorAll('[role="tab"]'));

  const sync = () => {
    tabs.forEach(t => {
      const sel = t.dataset.sub === inspectorEdgeTab;
      t.setAttribute('aria-selected', String(sel));
      t.tabIndex = sel ? 0 : -1;
    });
  };

  tabs.forEach((t, idx) => {
    t.addEventListener('click', () => {
      inspectorEdgeTab = t.dataset.sub === 'fold' ? 'fold' : 'cut';
      sync();
      renderRightInspector();
    });
    t.addEventListener('keydown', (e) => {
      let nextIdx = -1;
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') nextIdx = (idx + 1) % tabs.length;
      if (nextIdx !== -1) {
        e.preventDefault();
        inspectorEdgeTab = tabs[nextIdx].dataset.sub === 'fold' ? 'fold' : 'cut';
        sync();
        tabs[nextIdx].focus();
        renderRightInspector();
      }
    });
  });

  sync();
}

// ---------- SVG Rendering & Pan/Zoom ----------
function cmdsToPathD(cmds) {
  if (typeof cmds === 'string') return cmds;
  if (!Array.isArray(cmds)) return '';
  return cmds
    .map(c => {
      if (typeof c === 'string') return c;
      if (!Array.isArray(c) || c.length === 0) return '';
      const t = c[0];
      const nums = c.slice(1).map(n => (typeof n === 'number' ? round3(n) : n));
      return `${t}${nums.join(' ')}`;
    })
    .join(' ');
}

function shiftCmdsToD(cmds, dx, dy) {
  if (!Array.isArray(cmds)) return '';
  return cmds
    .map(c => {
      if (!Array.isArray(c) || c.length === 0) return '';
      const t = c[0];
      if (t === 'Z' || t === 'z') return 'Z';
      const coords = [];
      for (let i = 1; i + 1 < c.length; i += 2) {
        coords.push(round3(c[i] + dx), round3(c[i + 1] + dy));
      }
      return `${t}${coords.join(' ')}`;
    })
    .join(' ');
}

function applyCanvasTransform() {
  const svg = document.getElementById('studio-svg');
  if (svg) {
    svg.style.transform = `translate(calc(-50% + ${round3(viewOpts.panX)}px), calc(-50% + ${round3(viewOpts.panY)}px)) scale(${viewOpts.zoom})`;
  }
  const resetBtn = document.getElementById('btn-zoom-reset');
  if (resetBtn) {
    resetBtn.textContent = `${Math.round(viewOpts.zoom * 100)}%`;
  }
}

function fitCanvasToViewport() {
  const vp = document.getElementById('studio-viewport');
  const svg = document.getElementById('studio-svg');
  if (!vp || !svg) return;
  const wAttr = Number(svg.getAttribute('width')) || 400;
  const hAttr = Number(svg.getAttribute('height')) || 300;
  const availW = Math.max(180, vp.clientWidth - 48);
  const availH = Math.max(180, vp.clientHeight - 108);
  const scale = Math.max(0.3, Math.min(2.4, Math.min(availW / wAttr, availH / hAttr)));
  viewOpts.zoom = Math.round(scale * 20) / 20;
  viewOpts.panX = 0;
  viewOpts.panY = 0;
  applyCanvasTransform();
}

function renderMainCanvas(geom) {
  const svg = document.getElementById('studio-svg');
  if (!svg || !geom) return;

  const bleed = Math.max(0, Number(liveValues.bleed ?? 3));
  const pad = bleed + 26;
  const totalW = Math.max(80, geom.w + pad * 2);
  const totalH = Math.max(80, geom.h + pad * 2);
  const cx = totalW / 2;
  const cy = totalH / 2;
  lastCanvasOrigin = { cx, cy, totalW, totalH };

  svg.setAttribute('viewBox', `0 0 ${round3(totalW)} ${round3(totalH)}`);
  svg.setAttribute('width', String(Math.round(totalW * PX_PER_MM)));
  svg.setAttribute('height', String(Math.round(totalH * PX_PER_MM)));
  svg.innerHTML = '';

  const defs = document.createElementNS(SVG_NS, 'defs');
  defs.innerHTML = `
    <style>
      .st-panel { fill: var(--st-paper-fill); stroke: none; }
      .st-bleed { stroke: var(--st-bleed); stroke-width: 0.55; stroke-dasharray: 3 1.5; fill: none; stroke-linejoin: round; }
      .st-fold  { stroke: var(--st-fold); stroke-width: 0.6; stroke-dasharray: 2.2 1.8; fill: none; }
      .st-cut   { stroke: var(--st-cut); stroke-width: 0.65; fill: none; stroke-linecap: round; stroke-linejoin: round; }
      .st-lbl   { fill: var(--st-paper-lbl); stroke: var(--st-paper-halo); stroke-width: 1.4px; paint-order: stroke fill; font-family: "Inter", monospace; font-size: 5.8px; font-weight: 600; text-anchor: middle; dominant-baseline: middle; }
      .st-dim   { stroke: var(--st-paper-dim); stroke-width: 0.4; fill: none; }
      .st-dimt  { fill: var(--st-paper-dim); font-family: "Inter", monospace; font-size: 5.2px; font-weight: 600; text-anchor: middle; dominant-baseline: middle; }
    </style>
  `;
  svg.appendChild(defs);

  const gRoot = document.createElementNS(SVG_NS, 'g');
  svg.appendChild(gRoot);

  const outlinePaths = (geom.outlines || []).map(o => shiftCmdsToD(o, cx, cy));
  outlinePaths.forEach(d => {
    const p = document.createElementNS(SVG_NS, 'path');
    p.setAttribute('d', d);
    p.setAttribute('class', 'st-panel');
    gRoot.appendChild(p);
  });

  if (refOverlaySvgMarkup) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(refOverlaySvgMarkup, 'image/svg+xml');
    const srcSvg = doc.querySelector('svg');
    if (srcSvg) {
      srcSvg.querySelectorAll('script').forEach(s => s.remove());
      const vb = (srcSvg.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
      const rw = vb.length === 4 && Number.isFinite(vb[2]) ? vb[2] : geom.w;
      const rh = vb.length === 4 && Number.isFinite(vb[3]) ? vb[3] : geom.h;
      const vx = vb.length === 4 && Number.isFinite(vb[0]) ? vb[0] : 0;
      const vy = vb.length === 4 && Number.isFinite(vb[1]) ? vb[1] : 0;

      const scaleFactor = refOverlayCalib.scaleMode === 'pt'
        ? (25.4 / 72)
        : (refOverlayCalib.scaleMode === 'custom' ? Math.max(0.01, Number(refOverlayCalib.customScale) || 1) : 1);
      const ox = Number(refOverlayCalib.offsetX) || 0;
      const oy = Number(refOverlayCalib.offsetY) || 0;
      const rot = Number(refOverlayCalib.rotate) || 0;
      const fx = refOverlayCalib.flipX ? -1 : 1;

      const wrapG = document.createElementNS(SVG_NS, 'g');
      wrapG.setAttribute('transform', `translate(${round3(cx + ox)} ${round3(cy + oy)}) rotate(${rot}) scale(${round3(scaleFactor * fx)} ${round3(scaleFactor)})`);
      wrapG.setAttribute('opacity', String(refOverlayCalib.opacity ?? refOverlayOpacity));
      wrapG.style.pointerEvents = 'none';

      const nested = document.createElementNS(SVG_NS, 'svg');
      nested.setAttribute('x', String(round3(-rw / 2)));
      nested.setAttribute('y', String(round3(-rh / 2)));
      nested.setAttribute('width', String(round3(rw)));
      nested.setAttribute('height', String(round3(rh)));
      nested.setAttribute('viewBox', `${vx} ${vy} ${rw} ${rh}`);
      nested.style.pointerEvents = 'none';
      Array.from(srcSvg.childNodes).forEach(ch => {
        nested.appendChild(document.importNode(ch, true));
      });
      wrapG.appendChild(nested);
      gRoot.appendChild(wrapG);
    }
  }

  if (viewOpts.bleed && bleed > 0 && outlinePaths.length > 0) {
    if (blueprint.bleedMode === 'bbox') {
      const r = document.createElementNS(SVG_NS, 'rect');
      r.setAttribute('x', String(round3(cx - geom.w / 2 - bleed)));
      r.setAttribute('y', String(round3(cy - geom.h / 2 - bleed)));
      r.setAttribute('width', String(round3(geom.w + bleed * 2)));
      r.setAttribute('height', String(round3(geom.h + bleed * 2)));
      r.setAttribute('class', 'st-bleed');
      gRoot.appendChild(r);
    } else {
      outlinePaths.forEach(d => {
        const bleedD = getOffsetPath(d, bleed);
        if (bleedD) {
          const bp = document.createElementNS(SVG_NS, 'path');
          bp.setAttribute('d', bleedD);
          bp.setAttribute('class', 'st-bleed');
          gRoot.appendChild(bp);
        }
      });
    }
  }

  if (viewOpts.fold && Array.isArray(geom.folds)) {
    geom.folds.forEach(f => {
      if (Array.isArray(f) && typeof f[0] === 'number' && f.length >= 4) {
        const ln = document.createElementNS(SVG_NS, 'line');
        ln.setAttribute('x1', String(round3(cx + f[0])));
        ln.setAttribute('y1', String(round3(cy + f[1])));
        ln.setAttribute('x2', String(round3(cx + f[2])));
        ln.setAttribute('y2', String(round3(cy + f[3])));
        ln.setAttribute('class', 'st-fold');
        gRoot.appendChild(ln);
      } else if (Array.isArray(f)) {
        const fp = document.createElementNS(SVG_NS, 'path');
        fp.setAttribute('d', shiftCmdsToD(f, cx, cy));
        fp.setAttribute('class', 'st-fold');
        gRoot.appendChild(fp);
      }
    });
  }

  if (viewOpts.cut) {
    outlinePaths.forEach(d => {
      const p = document.createElementNS(SVG_NS, 'path');
      p.setAttribute('d', d);
      p.setAttribute('class', 'st-cut');
      gRoot.appendChild(p);
    });
    (geom.cuts || []).forEach(c => {
      const p = document.createElementNS(SVG_NS, 'path');
      p.setAttribute('d', Array.isArray(c) ? shiftCmdsToD(c, cx, cy) : cmdsToPathD(c));
      p.setAttribute('class', 'st-cut');
      gRoot.appendChild(p);
    });
  }

  if (viewOpts.labels && Array.isArray(geom.labels)) {
    geom.labels.forEach(lbl => {
      const t = document.createElementNS(SVG_NS, 'text');
      t.setAttribute('x', String(round3(cx + lbl.x)));
      t.setAttribute('y', String(round3(cy + lbl.y)));
      t.setAttribute('class', 'st-lbl');
      t.textContent = lbl.t;
      gRoot.appendChild(t);
    });
  }

  if (viewOpts.dims && Array.isArray(geom.dims)) {
    geom.dims.forEach(dm => {
      const x1 = round3(cx + dm.x1);
      const y1 = round3(cy + dm.y1);
      const x2 = round3(cx + dm.x2);
      const y2 = round3(cy + dm.y2);
      const ln = document.createElementNS(SVG_NS, 'line');
      ln.setAttribute('x1', String(x1));
      ln.setAttribute('y1', String(y1));
      ln.setAttribute('x2', String(x2));
      ln.setAttribute('y2', String(y2));
      ln.setAttribute('class', 'st-dim');
      gRoot.appendChild(ln);

      const tx = document.createElementNS(SVG_NS, 'text');
      const mx = (x1 + x2) / 2;
      const my = (y1 + y2) / 2;
      tx.setAttribute('x', String(dm.horiz ? mx : mx - 4));
      tx.setAttribute('y', String(dm.horiz ? my - 3 : my));
      tx.setAttribute('class', 'st-dimt');
      if (!dm.horiz) {
        tx.setAttribute('transform', `rotate(-90, ${dm.horiz ? mx : mx - 4}, ${dm.horiz ? my - 3 : my})`);
      }
      tx.textContent = dm.t;
      gRoot.appendChild(tx);
    });
  }

  if (geom.hitMap && Array.isArray(geom.hitMap.panels)) {
    geom.hitMap.panels.forEach(ph => {
      const pts = Array.isArray(ph.polygon) && ph.polygon.length >= 3
        ? ph.polygon.map(([px, py]) => `${round3(cx + px)},${round3(cy + py)}`).join(' ')
        : `${round3(cx + ph.xL)},${round3(cy + ph.yT)} ${round3(cx + ph.xR)},${round3(cy + ph.yT)} ${round3(cx + ph.xR)},${round3(cy + ph.yB)} ${round3(cx + ph.xL)},${round3(cy + ph.yB)}`;

      const isSel = selectedTarget.kind === 'panel' && selectedTarget.panelId === ph.id;
      if (isSel) {
        const hi = document.createElementNS(SVG_NS, 'polygon');
        hi.setAttribute('points', pts);
        hi.setAttribute('class', 'panel-selected-highlight');
        gRoot.appendChild(hi);
      }

      const hit = document.createElementNS(SVG_NS, 'polygon');
      hit.setAttribute('points', pts);
      hit.setAttribute('class', 'panel-hit-poly');
      const title = document.createElementNS(SVG_NS, 'title');
      title.textContent = t('st.edge.selectPanel', { name: ph.name });
      hit.appendChild(title);

      let downX = 0;
      let downY = 0;
      hit.addEventListener('pointerdown', (e) => {
        downX = e.clientX;
        downY = e.clientY;
      });
      hit.addEventListener('click', (e) => {
        if (Math.hypot(e.clientX - downX, e.clientY - downY) >= 5) return;
        selectedTarget = {
          kind: 'panel',
          panelId: ph.id,
          edgeKey: null,
          cutoutId: null,
          seamId: null,
          seamLabel: ''
        };
        setLeftSection('structure', false);
        openRightInspectorIfCollapsed();
        renderLeftDrawer();
        renderRightInspector();
        refreshOutputsOnly();
        showToast(t('st.toast.panel', { name: ph.name }));
      });
      gRoot.appendChild(hit);
    });
  }

  if (geom.hitMap && Array.isArray(geom.hitMap.edges)) {
    geom.hitMap.edges.forEach(eh => {
      const x1 = round3(cx + eh.x1);
      const y1 = round3(cy + eh.y1);
      const x2 = round3(cx + eh.x2);
      const y2 = round3(cy + eh.y2);

      const isSel =
        selectedTarget.kind === 'edge' &&
        selectedTarget.panelId === eh.panelId &&
        selectedTarget.edgeKey === eh.edgeKey;

      if (isSel) {
        const hi = document.createElementNS(SVG_NS, 'line');
        hi.setAttribute('x1', String(x1));
        hi.setAttribute('y1', String(y1));
        hi.setAttribute('x2', String(x2));
        hi.setAttribute('y2', String(y2));
        hi.setAttribute('class', 'edge-selected-highlight');
        gRoot.appendChild(hi);
      }

      const hit = document.createElementNS(SVG_NS, 'line');
      hit.setAttribute('x1', String(x1));
      hit.setAttribute('y1', String(y1));
      hit.setAttribute('x2', String(x2));
      hit.setAttribute('y2', String(y2));
      hit.setAttribute('class', 'edge-hit-line');
      const title = document.createElementNS(SVG_NS, 'title');
      title.textContent = t('st.edge.editEdge', { panel: eh.panelName, side: getSideLabel(eh.edgeKey) });
      hit.appendChild(title);
      hit.addEventListener('click', () => {
        selectedTarget = {
          kind: 'edge',
          panelId: eh.panelId,
          edgeKey: eh.edgeKey,
          cutoutId: null,
          seamId: null,
          seamLabel: ''
        };
        setLeftSection('structure', false);
        openRightInspectorIfCollapsed();
        renderLeftDrawer();
        renderRightInspector();
        refreshOutputsOnly();
        showToast(t('st.toast.edge', { panel: eh.panelName, side: getSideLabel(eh.edgeKey) }));
      });
      gRoot.appendChild(hit);
    });
  }

  if (geom.hitMap && Array.isArray(geom.hitMap.seamFolds)) {
    geom.hitMap.seamFolds.forEach(sf => {
      const x1 = round3(cx + sf.x1);
      const y1 = round3(cy + sf.y1);
      const x2 = round3(cx + sf.x2);
      const y2 = round3(cy + sf.y2);

      const isSel = selectedTarget.kind === 'seamFold' && selectedTarget.seamId === sf.id;
      if (isSel) {
        const hi = document.createElementNS(SVG_NS, 'line');
        hi.setAttribute('x1', String(x1));
        hi.setAttribute('y1', String(y1));
        hi.setAttribute('x2', String(x2));
        hi.setAttribute('y2', String(y2));
        hi.setAttribute('class', 'fold-selected-highlight');
        gRoot.appendChild(hi);
      }

      const hit = document.createElementNS(SVG_NS, 'line');
      hit.setAttribute('x1', String(x1));
      hit.setAttribute('y1', String(y1));
      hit.setAttribute('x2', String(x2));
      hit.setAttribute('y2', String(y2));
      hit.setAttribute('class', 'fold-hit-line');
      const title = document.createElementNS(SVG_NS, 'title');
      title.textContent = `Edit ${sf.label}`;
      hit.appendChild(title);
      hit.addEventListener('click', () => {
        selectedTarget = {
          kind: 'seamFold',
          panelId: null,
          edgeKey: null,
          cutoutId: null,
          seamId: sf.id,
          seamLabel: sf.label
        };
        setLeftSection('folds', false);
        openRightInspectorIfCollapsed();
        renderLeftDrawer();
        renderRightInspector();
        refreshOutputsOnly();
        showToast(sf.label);
      });
      gRoot.appendChild(hit);
    });
  }

  if (geom.hitMap && Array.isArray(geom.hitMap.cutouts)) {
    geom.hitMap.cutouts.forEach(hc => {
      const d = shiftCmdsToD(hc.cmds, cx, cy);
      if (!d) return;
      const isSel = selectedTarget.kind === 'cutout' && selectedTarget.cutoutId === hc.id;
      if (isSel) {
        const hi = document.createElementNS(SVG_NS, 'path');
        hi.setAttribute('d', d);
        hi.setAttribute('class', 'cutout-selected-highlight');
        gRoot.appendChild(hi);
      }
      const hit = document.createElementNS(SVG_NS, 'path');
      hit.setAttribute('d', d);
      hit.setAttribute('class', 'cutout-hit-path');
      const title = document.createElementNS(SVG_NS, 'title');
      title.textContent = t('st.edge.editCutout', { name: hc.name || hc.id });
      hit.appendChild(title);
      hit.addEventListener('click', (e) => {
        e.stopPropagation();
        selectedTarget = {
          kind: 'cutout',
          panelId: hc.panelId || null,
          edgeKey: null,
          cutoutId: hc.id,
          seamId: null,
          seamLabel: ''
        };
        setLeftSection('folds', false);
        openRightInspectorIfCollapsed();
        renderLeftDrawer();
        renderRightInspector();
        refreshOutputsOnly();
        showToast(t('st.toast.cutout', { name: hc.name || hc.id }));
      });
      gRoot.appendChild(hit);
    });
  }

  applyCanvasTransform();
  renderMeasureOverlay();

  const metricsEl = document.getElementById('sheet-metrics');
  if (metricsEl) {
    metricsEl.textContent = `${Math.round(geom.w)}×${Math.round(geom.h)}`;
  }
}

function renderMiniSvg(geom) {
  if (!geom || !geom.outlines?.[0]) return '<svg viewBox="0 0 100 60"></svg>';
  const pad = 12;
  const w = Math.max(20, geom.w + pad * 2);
  const h = Math.max(20, geom.h + pad * 2);
  const cx = w / 2;
  const cy = h / 2;

  const outD = shiftCmdsToD(geom.outlines[0], cx, cy);
  const foldLines = (geom.folds || [])
    .map(f => {
      if (Array.isArray(f) && typeof f[0] === 'number') {
        return `<line x1="${round3(cx + f[0])}" y1="${round3(cy + f[1])}" x2="${round3(cx + f[2])}" y2="${round3(cy + f[3])}" stroke="var(--st-fold)" stroke-width="0.8" stroke-dasharray="2.5 2"/>`;
      }
      if (Array.isArray(f)) {
        return `<path d="${shiftCmdsToD(f, cx, cy)}" stroke="var(--st-fold)" stroke-width="0.8" stroke-dasharray="2.5 2" fill="none"/>`;
      }
      return '';
    })
    .join('');

  const cutPaths = (geom.cuts || [])
    .map(c => (Array.isArray(c) ? `<path d="${shiftCmdsToD(c, cx, cy)}" stroke="var(--st-cut)" stroke-width="0.8" fill="none"/>` : ''))
    .join('');

  return `<svg viewBox="0 0 ${round3(w)} ${round3(h)}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="${outD}" fill="var(--st-paper-fill)" stroke="var(--st-cut)" stroke-width="0.9" stroke-linejoin="round"/>
    ${foldLines}
    ${cutPaths}
  </svg>`;
}

function ensureEditableStressCases() {
  const dimDefs = getEditableParamDefs(blueprint);
  const defScope = buildEvaluationScope(blueprint, {});
  if (!Array.isArray(blueprint.stressCases) || blueprint.stressCases.length === 0) {
    blueprint.stressCases = STRESS_TEST_CASES.map(tc => {
      const vals = {};
      dimDefs.forEach(p => {
        vals[p.key] = tc.values && tc.values[p.key] !== undefined
          ? tc.values[p.key]
          : (Number.isFinite(Number(defScope[p.key])) ? Number(defScope[p.key]) : Number(p.def ?? 0));
      });
      return {
        id: tc.id,
        label: tc.label.replace(/\s*\([^)]*\)\s*$/, ''),
        values: vals
      };
    });
  } else {
    blueprint.stressCases.forEach(tc => {
      if (!tc.values || typeof tc.values !== 'object') tc.values = {};
      dimDefs.forEach(p => {
        if (tc.values[p.key] === undefined) {
          tc.values[p.key] = Number.isFinite(Number(defScope[p.key])) ? Number(defScope[p.key]) : Number(p.def ?? 0);
        }
      });
    });
  }
  return blueprint.stressCases;
}

function renderStressMatrix(validationReport) {
  const container = document.getElementById('stress-grid-container');
  if (!container) return;

  const dimDefs = getEditableParamDefs(blueprint);
  const dimKeys = dimDefs.map(p => p.key);
  const signature = `${dimKeys.join(',')}::${validationReport.results.map(r => r.id).join('|')}`;
  const existingCards = Array.from(container.children);
  const canReuse =
    container.dataset.cardSignature === signature &&
    existingCards.length === validationReport.results.length &&
    existingCards.every(c => typeof c._updateResult === 'function');

  if (canReuse) {
    validationReport.results.forEach((item, idx) => existingCards[idx]._updateResult(item));
    return;
  }

  container.innerHTML = '';
  container.dataset.cardSignature = signature;

  validationReport.results.forEach((item, idx) => {
    const card = document.createElement('div');
    card.className = 'stress-card';

    const head = document.createElement('div');
    head.style.display = 'flex';
    head.style.alignItems = 'center';
    head.style.gap = '4px';

    const lblInp = document.createElement('input');
    lblInp.type = 'text';
    lblInp.className = 'c-input';
    lblInp.style.fontWeight = '600';
    lblInp.style.fontSize = '11.5px';
    lblInp.style.padding = '3px 5px';
    lblInp.setAttribute('aria-label', t('st.stress.cardNameAria', { idx: idx + 1 }));
    lblInp.value = item.label || t('st.stress.defaultLabel', { idx: idx + 1 });
    lblInp.addEventListener('input', () => {
      const list = ensureEditableStressCases();
      if (list[idx]) list[idx].label = lblInp.value;
    });

    const applyBtn = document.createElement('button');
    applyBtn.type = 'button';
    applyBtn.className = 'st-icon-btn st-icon-btn--outlined';
    applyBtn.style.minBlockSize = '24px';
    applyBtn.style.padding = '0 6px';
    applyBtn.title = t('st.stress.applyTitle');
    applyBtn.textContent = t('st.stress.applyBtn');
    applyBtn.addEventListener('click', () => {
      const curVals = (Array.isArray(blueprint.stressCases) && blueprint.stressCases[idx]?.values) || item.values;
      if (!curVals) return;
      dimKeys.forEach(k => {
        if (Number.isFinite(Number(curVals[k]))) {
          liveValues[k] = Number(curVals[k]);
        }
      });
      renderFloatingDimensionsPill();
      refreshOutputsOnly();
      showToast(t('st.toast.stressApplied', { name: item.label || t('st.stress.defaultLabel', { idx: idx + 1 }) }));
    });

    head.appendChild(lblInp);
    head.appendChild(applyBtn);

    if (validationReport.results.length > 1) {
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'st-icon-btn';
      delBtn.style.flex = 'none';
      delBtn.style.minInlineSize = '24px';
      delBtn.style.minBlockSize = '24px';
      delBtn.style.padding = '0';
      delBtn.title = t('st.stress.delTitle');
      delBtn.setAttribute('aria-label', t('st.stress.delAria', { name: item.label }));
      delBtn.innerHTML = STUDIO_ICONS.trash;
      delBtn.addEventListener('click', () => {
        pushHistory();
        const list = ensureEditableStressCases();
        list.splice(idx, 1);
        container.dataset.cardSignature = '';
        refreshOutputsOnly();
      });
      head.appendChild(delBtn);
    }

    const dimsRow = document.createElement('div');
    dimsRow.className = 'stress-dims-row';
    const dimInputs = {};
    dimDefs.forEach(pDef => {
      const k = pDef.key;
      const pMin = Number.isFinite(Number(pDef.min)) ? Number(pDef.min) : 0;
      const pMax = Number.isFinite(Number(pDef.max)) ? Number(pDef.max) : 2000;
      const pStep = Number.isFinite(Number(pDef.step)) && Number(pDef.step) > 0 ? Number(pDef.step) : 1;
      const wrap = document.createElement('label');
      wrap.className = 'stress-dim-field';
      wrap.title = pDef.label || k;
      wrap.innerHTML = `<span>${escHtml(k)}</span>`;
      const inp = document.createElement('input');
      inp.type = 'number';
      inp.inputMode = 'decimal';
      inp.className = 'stress-dim-inp';
      inp.min = String(pMin);
      inp.max = String(pMax);
      inp.step = String(pStep);
      inp.setAttribute('aria-label', t('st.stress.paramAria', { param: k, name: item.label }));
      inp.value = String(item.values?.[k] ?? pDef.def ?? 0);
      inp.addEventListener('input', () => {
        const parsed = Number(inp.value);
        if (Number.isFinite(parsed) && parsed >= pMin && parsed <= pMax) {
          const list = ensureEditableStressCases();
          if (list[idx]) {
            list[idx].values = { ...(list[idx].values || {}), [k]: parsed };
            refreshOutputsOnly();
          }
        }
      });
      inp.addEventListener('wheel', e => {
        e.preventDefault();
        e.stopPropagation();
        const step = e.shiftKey ? pStep * 5 : pStep;
        const cur = Number.isFinite(Number(inp.value)) ? Number(inp.value) : Number(pDef.def ?? 0);
        const next = Math.max(pMin, Math.min(pMax, Number((cur + (e.deltaY < 0 ? step : -step)).toFixed(2))));
        inp.value = String(next);
        const list = ensureEditableStressCases();
        if (list[idx]) {
          list[idx].values = { ...(list[idx].values || {}), [k]: next };
          refreshOutputsOnly();
        }
      }, { passive: false });
      wrap.appendChild(inp);
      dimsRow.appendChild(wrap);
      dimInputs[k] = inp;
    });

    const svgWrap = document.createElement('div');
    svgWrap.className = 'stress-svg-wrap';
    const statusWrap = document.createElement('div');
    statusWrap.style.display = 'flex';
    statusWrap.style.flexDirection = 'column';
    statusWrap.style.gap = '2px';

    card.appendChild(head);
    card.appendChild(dimsRow);
    card.appendChild(svgWrap);
    card.appendChild(statusWrap);

    card._updateResult = (nextItem) => {
      if (document.activeElement !== lblInp) {
        lblInp.value = nextItem.label || '';
      }
      dimKeys.forEach(k => {
        if (document.activeElement !== dimInputs[k] && nextItem.values?.[k] !== undefined) {
          dimInputs[k].value = String(nextItem.values[k]);
        }
      });
      svgWrap.innerHTML = renderMiniSvg(nextItem.geom);

      const openTxt = nextItem.geom ? `${Math.round(nextItem.geom.w)}×${Math.round(nextItem.geom.h)} mm` : '-';
      const geomHtml = nextItem.ok
        ? `<span class="c-sec-title" style="color:var(--st-ok);">${escHtml(t('st.stress.geomValid', { size: openTxt }))}</span>`
        : `<span class="c-sec-title" style="color:var(--st-danger);">${escHtml(nextItem.issues.join('; '))}</span>`;

      let guardHtml = '';
      if ((blueprint.constraints?.length || 0) > 0) {
        if (nextItem.constraintErrors?.length > 0) {
          guardHtml = `<span class="c-sec-title" style="color:var(--st-danger);">${escHtml(t('st.stress.guardFail', { msg: nextItem.constraintErrors.join(' · ') }))}</span>`;
        } else if (nextItem.constraintWarnings?.length > 0) {
          guardHtml = `<span class="c-sec-title" style="color:var(--st-warn);">${escHtml(t('st.stress.guardWarn', { msg: nextItem.constraintWarnings.join(' · ') }))}</span>`;
        } else {
          guardHtml = `<span class="c-sec-title" style="color:var(--st-ok);">${escHtml(t('st.stress.guardPass'))}</span>`;
        }
      }

      statusWrap.innerHTML = geomHtml + guardHtml;
    };

    card._updateResult(item);
    container.appendChild(card);
  });
}

// ---------- Available Variable Names ----------
function getAvailableVarNames(extraLocal = []) {
  const list = ['L', 'W', 'H', 'board'];
  for (const p of blueprint.params || []) {
    if (p?.key && !list.includes(p.key) && p.key !== 'bleed') list.push(p.key);
  }
  for (const v of blueprint.variables || []) {
    if (v?.key && !list.includes(v.key)) list.push(v.key);
  }
  for (const ex of extraLocal) {
    if (ex && !list.includes(ex)) list.push(ex);
  }
  return list;
}

// ---------- Shared #fx-popover Position & Controller ----------
function positionAnchoredPopoverFallback(popEl, triggerEl) {
  if (!popEl || !triggerEl || CSS.supports('position-area', 'block-end')) return;
  const tRect = triggerEl.getBoundingClientRect();
  const pRect = popEl.getBoundingClientRect();
  const pw = pRect.width || 260;
  const ph = pRect.height || 220;
  const top = tRect.bottom + ph + 8 <= window.innerHeight
    ? tRect.bottom + 4
    : Math.max(8, tRect.top - ph - 4);
  const left = Math.max(8, Math.min(tRect.right - pw, window.innerWidth - pw - 8));
  popEl.style.top = `${Math.round(top)}px`;
  popEl.style.left = `${Math.round(left)}px`;
}

function renderFxPopoverContent() {
  if (!activeFxBinding) return;
  const { label, getRule, setRule, extraVars, inputEl, badgeEl, onStructureRebuild } = activeFxBinding;
  const norm = normalizeRule(getRule(), 0);
  const allowedVars = getAvailableVarNames(extraVars);

  const titleEl = document.getElementById('fx-pop-title');
  const toggleBtn = document.getElementById('fx-pop-toggle-tiers');
  const formulaView = document.getElementById('fx-pop-formula-view');
  const tiersView = document.getElementById('fx-pop-tiers-view');
  const varsEl = document.getElementById('fx-pop-vars');
  const funcsEl = document.getElementById('fx-pop-funcs');
  const minInp = document.getElementById('fx-pop-min');
  const maxInp = document.getElementById('fx-pop-max');

  if (titleEl) titleEl.textContent = label;
  const isTiers = norm.mode === 'tiers';
  if (toggleBtn) toggleBtn.textContent = isTiers ? t('st.fx.toFormula') : t('st.fx.toTable');
  if (formulaView) formulaView.hidden = isTiers;
  if (tiersView) tiersView.hidden = !isTiers;

  if (!isTiers) {
    if (varsEl) {
      varsEl.innerHTML = '';
      allowedVars.forEach(vName => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'pop-chip';
        b.textContent = `+ ${vName}`;
        b.addEventListener('click', () => {
          pushHistory();
          const curRule = normalizeRule(getRule(), 0);
          const curTxt = curRule.mode === 'fixed' ? String(curRule.value) : curRule.expr;
          const nextTxt = !curTxt || curTxt === '0' || /[+\-*/(,]$/.test(curTxt.trim())
            ? `${curTxt === '0' ? '' : curTxt}${vName}`
            : `${curTxt} + ${vName}`;
          const nextRule = {
            mode: 'formula',
            expr: nextTxt,
            minExpr: curRule.minExpr || '',
            maxExpr: curRule.maxExpr || ''
          };
          setRule(nextRule);
          if (inputEl) inputEl.value = nextTxt;
          if (badgeEl) badgeEl._refreshLive?.();
          refreshOutputsOnly();
        });
        varsEl.appendChild(b);
      });
    }

    if (funcsEl) {
      funcsEl.innerHTML = '';
      ['min(a,b)', 'max(a,b)', 'ifge(a,b,t,f)', 'ifle(a,b,t,f)', 'ifgt(a,b,t,f)', 'iflt(a,b,t,f)', 'atand(x)', 'tand(x)', 'sqrt(x)', 'PI'].forEach(fn => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'pop-chip';
        b.textContent = fn;
        b.addEventListener('click', () => {
          pushHistory();
          const curRule = normalizeRule(getRule(), 0);
          const curTxt = curRule.mode === 'fixed' ? String(curRule.value) : curRule.expr;
          const insert = fn
            .replace('a,b,t,f', `L, 100, ${curTxt || '15'}, 10`)
            .replace('a,b', `${curTxt || '0'}, `)
            .replace('(x)', `(${curTxt || '0'})`);
          const nextRule = {
            mode: 'formula',
            expr: insert,
            minExpr: curRule.minExpr || '',
            maxExpr: curRule.maxExpr || ''
          };
          setRule(nextRule);
          if (inputEl) inputEl.value = insert;
          if (badgeEl) badgeEl._refreshLive?.();
          refreshOutputsOnly();
        });
        funcsEl.appendChild(b);
      });
    }

    if (minInp) {
      minInp.value = norm.minExpr || '';
      minInp.oninput = () => {
        const curRule = normalizeRule(getRule(), 0);
        const expr = curRule.mode === 'fixed' ? String(curRule.value) : curRule.expr;
        const nextRule = { mode: 'formula', expr, minExpr: minInp.value, maxExpr: curRule.maxExpr || '' };
        const res = validateRule(nextRule, [...allowedVars, 'parentEdgeLen', 'baseLen', 'seamLen', 'panelW', 'panelH']);
        if (res.ok) {
          setRule(nextRule);
          if (badgeEl) badgeEl._refreshLive?.();
          refreshOutputsOnly();
        }
      };
    }
    if (maxInp) {
      maxInp.value = norm.maxExpr || '';
      maxInp.oninput = () => {
        const curRule = normalizeRule(getRule(), 0);
        const expr = curRule.mode === 'fixed' ? String(curRule.value) : curRule.expr;
        const nextRule = { mode: 'formula', expr, minExpr: curRule.minExpr || '', maxExpr: maxInp.value };
        const res = validateRule(nextRule, [...allowedVars, 'parentEdgeLen', 'baseLen', 'seamLen', 'panelW', 'panelH']);
        if (res.ok) {
          setRule(nextRule);
          if (badgeEl) badgeEl._refreshLive?.();
          refreshOutputsOnly();
        }
      };
    }
  } else if (tiersView) {
    tiersView.innerHTML = '';
    const selRow = document.createElement('div');
    selRow.style.display = 'flex';
    selRow.style.alignItems = 'center';
    selRow.style.gap = '6px';
    const selId = nextUid('fx-tier-p');
    selRow.innerHTML = `<label for="${selId}" class="c-sec-title">${escHtml(t('st.fx.refParam'))}</label>`;
    const sel = document.createElement('select');
    sel.id = selId;
    sel.className = 'c-select';
    sel.style.maxWidth = '80px';
    getEditableParamDefs(blueprint).map(p => p.key).forEach(pk => {
      const o = document.createElement('option');
      o.value = pk;
      o.textContent = pk;
      o.selected = norm.param === pk;
      sel.appendChild(o);
    });
    sel.addEventListener('change', () => {
      pushHistory();
      norm.param = sel.value;
      setRule({ ...norm });
      if (inputEl) inputEl.value = `[Tabel ${norm.param}]`;
      if (badgeEl) badgeEl._refreshLive?.();
      refreshOutputsOnly();
    });
    selRow.appendChild(sel);
    tiersView.appendChild(selRow);

    norm.tiers.forEach((tier, tIdx) => {
      const row = document.createElement('div');
      row.className = 'tier-row';
      row.innerHTML = `
        <span>&le;</span>
        <input type="number" class="c-input" value="${escHtml(tier.max)}">
        <span>&rarr;</span>
        <input type="text" class="c-input" autocorrect="off" autocapitalize="none" spellcheck="false" value="${escHtml(tier.expr)}">
        <button type="button" class="st-icon-btn" title="${escHtml(t('st.fx.delRowTitle'))}">${STUDIO_ICONS.trash}</button>
      `;
      const [mInp, vInp] = row.querySelectorAll('input');
      mInp.addEventListener('input', () => {
        const mv = Number(mInp.value);
        if (Number.isFinite(mv)) {
          tier.max = mv;
          setRule({ ...norm });
          if (badgeEl) badgeEl._refreshLive?.();
          refreshOutputsOnly();
        }
      });
      vInp.addEventListener('input', () => {
        tier.expr = vInp.value;
        setRule({ ...norm });
        if (badgeEl) badgeEl._refreshLive?.();
        refreshOutputsOnly();
      });
      row.querySelector('button').addEventListener('click', () => {
        pushHistory();
        norm.tiers.splice(tIdx, 1);
        setRule({ ...norm });
        renderFxPopoverContent();
        if (badgeEl) badgeEl._refreshLive?.();
        refreshOutputsOnly();
      });
      tiersView.appendChild(row);
    });

    const addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.className = 'st-icon-btn st-icon-btn--outlined';
    addBtn.textContent = t('st.fx.addRow');
    addBtn.addEventListener('click', () => {
      pushHistory();
      const lastM = norm.tiers.length ? norm.tiers[norm.tiers.length - 1].max + 50 : 100;
      norm.tiers.push({ max: lastM, expr: norm.elseExpr || '15' });
      setRule({ ...norm });
      renderFxPopoverContent();
      refreshOutputsOnly();
    });
    tiersView.appendChild(addBtn);

    const elseRow = document.createElement('div');
    const elseId = nextUid('fx-else');
    elseRow.innerHTML = `
      <label for="${elseId}" class="c-sec-title">${escHtml(t('st.fx.elseLbl'))}</label>
      <input type="text" id="${elseId}" class="c-input" autocorrect="off" autocapitalize="none" spellcheck="false" value="${escHtml(norm.elseExpr)}">
    `;
    elseRow.querySelector('input').addEventListener('input', (e) => {
      norm.elseExpr = e.target.value;
      setRule({ ...norm });
      if (badgeEl) badgeEl._refreshLive?.();
      refreshOutputsOnly();
    });
    tiersView.appendChild(elseRow);
  }

  if (toggleBtn) {
    toggleBtn.onclick = () => {
      pushHistory();
      const cur = normalizeRule(getRule(), 0);
      const curVal = round3(evalRule(cur, buildEvaluationScope(blueprint, liveValues), 10));
      if (cur.mode === 'tiers') {
        const nextR = { mode: 'formula', expr: String(curVal), minExpr: '', maxExpr: '' };
        setRule(nextR);
        if (inputEl) inputEl.value = String(curVal);
      } else {
        const nextR = {
          mode: 'tiers',
          param: 'L',
          tiers: [{ max: 100, expr: String(curVal) }],
          elseExpr: String(Math.round(curVal * 1.25)),
          minExpr: '',
          maxExpr: ''
        };
        setRule(nextR);
        if (inputEl) inputEl.value = '[Tabel L]';
      }
      renderFxPopoverContent();
      if (badgeEl) badgeEl._refreshLive?.();
      if (onStructureRebuild) onStructureRebuild();
      refreshOutputsOnly();
    };
  }
}

// ---------- Smart 1-Line Rule Row (Angka + Rumus Otomatis + Tombol fx) ----------
function createSmartRuleRow({
  label,
  getRule,
  setRule,
  scope,
  extraVars = [],
  unit = 'mm',
  onAfterChange = null
}) {
  let currentRule = normalizeRule(getRule(), 0);
  const row = document.createElement('div');
  row.className = 'smart-row';

  const inpId = nextUid('sm');
  const lblEl = document.createElement('label');
  lblEl.className = 'smart-lbl';
  lblEl.htmlFor = inpId;
  lblEl.title = label;
  lblEl.textContent = label;

  const ctrl = document.createElement('div');
  ctrl.className = 'smart-ctrl';

  const inp = document.createElement('input');
  inp.type = 'text';
  inp.id = inpId;
  inp.name = inpId;
  inp.className = 'smart-inp';
  inp.setAttribute('autocorrect', 'off');
  inp.setAttribute('autocapitalize', 'none');
  inp.setAttribute('spellcheck', 'false');

  const syncInputDisplay = (ruleObj) => {
    if (ruleObj.mode === 'fixed') inp.value = String(ruleObj.value);
    else if (ruleObj.mode === 'tiers') inp.value = `[Tabel ${ruleObj.param}]`;
    else inp.value = ruleObj.expr;
  };
  syncInputDisplay(currentRule);

  const badge = document.createElement('span');
  badge.className = 'smart-eval';
  badge.dataset.role = 'live-eval';

  const fxBtn = document.createElement('button');
  fxBtn.type = 'button';
  fxBtn.className = 'fx-btn';
  fxBtn.setAttribute('aria-label', t('st.fx.btnAria', { label }));
  fxBtn.title = t('st.fx.btnTitle', { label });
  fxBtn.innerHTML = STUDIO_ICONS.fx;

  const refreshBadge = () => {
    const r = normalizeRule(getRule(), 0);
    const freshScope = buildEvaluationScope(blueprint, liveValues);
    if (extraVars.includes('edgeLen')) freshScope.edgeLen = scope.edgeLen || 100;
    if (extraVars.includes('seamLen')) freshScope.seamLen = scope.seamLen || 100;
    const val = round3(evalRule(r, freshScope, 0));
    const showEval = r.mode !== 'fixed';
    badge.textContent = showEval ? `=${val}${unit === '°' ? '°' : ''}` : '';
    fxBtn.classList.toggle('has-rule', r.mode !== 'fixed' || Boolean(r.minExpr || r.maxExpr));
  };
  badge._refreshLive = refreshBadge;
  refreshBadge();

  const allowedVars = [...getAvailableVarNames(extraVars), 'parentEdgeLen', 'baseLen', 'seamLen', 'panelW', 'panelH'];

  inp.addEventListener('focus', () => {
    pushHistory();
  }, { once: true });

  inp.addEventListener('click', () => {
    const r = normalizeRule(getRule(), 0);
    if (r.mode === 'tiers') {
      fxBtn.click();
    }
  });

  inp.addEventListener('input', () => {
    const raw = inp.value.trim();
    const prev = normalizeRule(getRule(), 0);
    if (prev.mode === 'tiers' && raw.startsWith('[Tabel')) return;

    let candidate;
    if (/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(raw) && !prev.minExpr && !prev.maxExpr) {
      candidate = { mode: 'fixed', value: Number(raw) };
    } else {
      candidate = {
        mode: 'formula',
        expr: raw,
        minExpr: prev.minExpr || '',
        maxExpr: prev.maxExpr || ''
      };
    }

    const vRes = validateRule(candidate, allowedVars);
    if (vRes.ok) {
      ctrl.classList.remove('is-invalid');
      inp.removeAttribute('aria-invalid');
      currentRule = candidate;
      setRule(candidate);
      refreshBadge();
      refreshOutputsOnly();
      if (onAfterChange) onAfterChange(false);
    }
  });

  inp.addEventListener('blur', () => {
    const r = normalizeRule(getRule(), 0);
    if (r.mode === 'tiers') return;
    const raw = inp.value.trim();
    const candidate = /^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(raw) && !r.minExpr && !r.maxExpr
      ? { mode: 'fixed', value: Number(raw) }
      : { mode: 'formula', expr: raw, minExpr: r.minExpr || '', maxExpr: r.maxExpr || '' };
    const vRes = validateRule(candidate, allowedVars);
    if (!vRes.ok) {
      ctrl.classList.add('is-invalid');
      inp.setAttribute('aria-invalid', 'true');
      showToast(t('st.toast.formulaErr', { label, err: vRes.error }));
    } else {
      ctrl.classList.remove('is-invalid');
      inp.removeAttribute('aria-invalid');
    }
  });

  fxBtn.addEventListener('click', () => {
    const fxPop = document.getElementById('fx-popover');
    if (!fxPop) return;
    activeFxBinding = {
      label,
      getRule,
      setRule,
      extraVars,
      inputEl: inp,
      badgeEl: badge,
      onStructureRebuild: onAfterChange ? () => onAfterChange(true) : null
    };
    renderFxPopoverContent();
    lastPopoverTrigger = fxBtn;

    if (CSS.supports('anchor-name', '--a') && CSS.supports('position-area', 'block-end')) {
      document.querySelectorAll('[data-fx-anchored]').forEach(el => {
        el.style.anchorName = '';
        el.removeAttribute('data-fx-anchored');
      });
      fxBtn.style.anchorName = '--active-fx-btn';
      fxBtn.setAttribute('data-fx-anchored', '1');
      fxPop.style.positionAnchor = '--active-fx-btn';
    }

    if (typeof fxPop.showPopover === 'function') {
      try {
        fxPop.showPopover();
      } catch {
        fxPop.setAttribute('open', '');
      }
    } else {
      fxPop.classList.add(':popover-open');
    }
    positionAnchoredPopoverFallback(fxPop, fxBtn);
  });

  ctrl.appendChild(inp);
  ctrl.appendChild(badge);
  ctrl.appendChild(fxBtn);
  row.appendChild(lblEl);
  row.appendChild(ctrl);
  return row;
}

function getEdgeLiveLen(panelId, edgeKey) {
  const geom = lastEvalGeom || evaluateBlueprint(blueprint, liveValues, { includeHitMap: true });
  const hit = geom?.hitMap?.edges?.find(e => e.panelId === panelId && e.edgeKey === edgeKey);
  if (!hit) return 100;
  if (Number.isFinite(hit.edgeLen) && hit.edgeLen > 0) return hit.edgeLen;
  return Math.max(1, round3(Math.hypot((hit.x2 || 0) - (hit.x1 || 0), (hit.y2 || 0) - (hit.y1 || 0))));
}

function getPanelLiveDims(panelId) {
  const geom = lastEvalGeom || evaluateBlueprint(blueprint, liveValues, { includeHitMap: true });
  const hit = geom?.hitMap?.panels?.find(p => p.id === panelId);
  if (!hit) return { panelW: liveValues.L || 120, panelH: liveValues.H || 100 };
  return {
    panelW: Math.max(1, round3((hit.xR || 0) - (hit.xL || 0))),
    panelH: Math.max(1, round3((hit.yB || 0) - (hit.yT || 0)))
  };
}

function cloneEdgeWithoutCases(edgeObj) {
  const copy = cloneDeep(edgeObj && typeof edgeObj === 'object' ? edgeObj : { type: 'none' });
  delete copy.cases;
  return copy;
}

function createConditionRow({
  label,
  getCond,
  setCond,
  getScope,
  extraVars = [],
  placeholder = 'mis. edgeLen >= 100',
  onAfterChange = null
}) {
  const row = document.createElement('div');
  row.className = 'cond-row';

  const inpId = nextUid('cnd');
  const lblEl = document.createElement('label');
  lblEl.className = 'smart-lbl';
  lblEl.htmlFor = inpId;
  lblEl.title = label;
  lblEl.textContent = label;

  const ctrl = document.createElement('div');
  ctrl.className = 'smart-ctrl';

  const inp = document.createElement('input');
  inp.type = 'text';
  inp.id = inpId;
  inp.name = inpId;
  inp.className = 'smart-inp';
  inp.placeholder = placeholder;
  inp.setAttribute('autocorrect', 'off');
  inp.setAttribute('autocapitalize', 'none');
  inp.setAttribute('spellcheck', 'false');
  inp.value = String(getCond() ?? '');

  const badge = document.createElement('span');
  badge.className = 'cond-badge';
  badge.dataset.role = 'live-eval';

  const allowedVars = [...getAvailableVarNames(extraVars), 'parentEdgeLen', 'baseLen', 'seamLen', 'panelW', 'panelH'];

  const refreshBadge = () => {
    const raw = inp.value.trim();
    if (!raw) {
      badge.textContent = 'ALL';
      badge.className = 'cond-badge';
      ctrl.classList.remove('is-invalid');
      inp.removeAttribute('aria-invalid');
      return;
    }
    const vRes = validateCondition(raw, allowedVars);
    if (!vRes.ok) {
      badge.textContent = 'ERR';
      badge.className = 'cond-badge is-err';
      ctrl.classList.add('is-invalid');
      inp.setAttribute('aria-invalid', 'true');
      return;
    }
    ctrl.classList.remove('is-invalid');
    inp.removeAttribute('aria-invalid');
    const ok = evalCondition(raw, getScope ? getScope() : buildEvaluationScope(blueprint, liveValues));
    badge.textContent = ok ? 'TRUE' : 'FALSE';
    badge.className = `cond-badge ${ok ? 'is-true' : 'is-false'}`;
  };
  badge._refreshLive = refreshBadge;
  refreshBadge();

  inp.addEventListener('focus', () => {
    pushHistory();
  }, { once: true });

  inp.addEventListener('input', () => {
    const raw = inp.value.trim();
    const vRes = raw ? validateCondition(raw, allowedVars) : { ok: true };
    if (vRes.ok) {
      setCond(raw);
      refreshBadge();
      refreshOutputsOnly();
      if (onAfterChange) onAfterChange(false);
    } else {
      refreshBadge();
    }
  });

  inp.addEventListener('blur', () => {
    const raw = inp.value.trim();
    const vRes = raw ? validateCondition(raw, allowedVars) : { ok: true };
    if (!vRes.ok) {
      showToast(t('st.toast.condErr', { label, err: vRes.error }));
    }
  });

  ctrl.appendChild(inp);
  ctrl.appendChild(badge);
  row.appendChild(lblEl);
  row.appendChild(ctrl);
  return row;
}

// ---------- Enumerate All Editable Panel Edges ----------
function listAllEditableEdges() {
  const list = [];
  const allPanels = walkBlueprintPanels(blueprint);
  for (const entry of allPanels) {
    const node = entry.node;
    if (!node.edges || typeof node.edges !== 'object') node.edges = {};
    const childrenMap = entry.role === 'base'
      ? (blueprint.walls && typeof blueprint.walls === 'object' ? blueprint.walls : {})
      : (node.children && typeof node.children === 'object' ? node.children : {});
    for (const spec of entry.freeEdgeSpecs) {
      const ch = childrenMap[spec.key] || (entry.role === 'base' ? node.children?.[spec.key] : null);
      if (ch && ch.enabled !== false) continue;
      list.push({
        panelId: entry.id,
        panelName: entry.name,
        edgeKey: spec.key,
        edgeLabel: spec.label,
        edgeObj: node.edges[spec.key] || { type: 'none' },
        ownerEdges: node.edges
      });
    }
  }
  return list;
}

function createChildPanelObject(edgeLabel, shape = 'rect') {
  const uid = `p_${Date.now().toString(36).slice(-4)}${Math.floor(Math.random() * 90 + 10)}`;
  const cleanLabel = String(edgeLabel || 'PANEL').toUpperCase();
  const baseObj = {
    id: uid,
    enabled: true,
    name: `PANEL ${cleanLabel}`,
    shape,
    depthRule: { mode: 'formula', expr: 'H', minExpr: '', maxExpr: '' },
    attachMode: 'inset',
    insetStartRule: { mode: 'fixed', value: 0 },
    insetEndRule: { mode: 'fixed', value: 0 },
    edges: {
      left: { type: 'none' },
      outer: { type: 'none' },
      right: { type: 'none' }
    },
    children: {}
  };
  if (shape === 'trapezoid') {
    baseObj.taperMode = 'outer_width';
    baseObj.outerWidthRule = { mode: 'formula', expr: '0.75 * baseLen', minExpr: '4', maxExpr: '' };
    baseObj.topShiftRule = { mode: 'fixed', value: 0 };
    baseObj.angleLeftRule = { mode: 'fixed', value: -12 };
    baseObj.angleRightRule = { mode: 'fixed', value: -12 };
  } else if (shape === 'triangle') {
    baseObj.apexOffsetRule = { mode: 'fixed', value: 0 };
  } else if (shape === 'hexagon' || shape === 'octagon') {
    baseObj.propMode = 'regular';
  }
  return baseObj;
}

function createStripPanelObject(idxNum, shape = 'rect') {
  const uid = `p${Date.now().toString(36).slice(-4)}${Math.floor(Math.random() * 90 + 10)}`;
  const obj = {
    id: uid,
    name: `PANEL ${idxNum}`,
    shape,
    wRule: { mode: 'formula', expr: idxNum % 2 === 1 ? 'L' : 'W', minExpr: '', maxExpr: '' },
    topInsetRule: { mode: 'fixed', value: 0 },
    bottomInsetRule: { mode: 'fixed', value: 0 },
    edges: { top: { type: 'none' }, bottom: { type: 'none' }, left: { type: 'none' }, right: { type: 'none' } },
    children: {}
  };
  if (shape === 'trapezoid') {
    obj.taperMode = 'outer_width';
    obj.outerWidthRule = { mode: 'formula', expr: '0.75 * baseLen', minExpr: '4', maxExpr: '' };
    obj.topShiftRule = { mode: 'fixed', value: 0 };
    obj.angleLeftRule = { mode: 'fixed', value: -12 };
    obj.angleRightRule = { mode: 'fixed', value: -12 };
  } else if (shape === 'triangle') {
    obj.apexOffsetRule = { mode: 'fixed', value: 0 };
  } else if (shape === 'hexagon' || shape === 'octagon') {
    obj.chamferRule = { mode: 'formula', expr: shape === 'hexagon' ? '0.25 * H' : '0.2 * min(L, H)', minExpr: '2', maxExpr: '' };
    if (shape === 'hexagon') obj.apexOffsetRule = { mode: 'fixed', value: 0 };
  }
  return obj;
}

function attachChildPanelToEntry(entry, edgeKey, edgeLabel, shape) {
  if (!entry) return;
  pushHistory();
  const child = createChildPanelObject(edgeLabel, shape);
  if (entry.role === 'base') {
    if (!blueprint.walls || typeof blueprint.walls !== 'object') blueprint.walls = {};
    blueprint.walls[edgeKey] = child;
  } else {
    if (!entry.node.children || typeof entry.node.children !== 'object') entry.node.children = {};
    entry.node.children[edgeKey] = child;
  }
  selectedTarget = {
    kind: 'panel',
    panelId: child.id,
    edgeKey: null,
    cutoutId: null,
    seamId: null,
    seamLabel: ''
  };
  document.getElementById('add-panel-popover')?.hidePopover?.();
  openRightInspectorIfCollapsed();
  renderAllPanels();
  showToast(t('st.toast.panelAddedChild', { child: child.name, parent: entry.name, edge: getSideLabel(edgeKey) || edgeLabel }));
}

function openAddPanelPopover(anchorEl) {
  const pop = document.getElementById('add-panel-popover');
  const titleEl = document.getElementById('add-panel-pop-title');
  const bodyEl = document.getElementById('add-panel-pop-body');
  if (!pop || !bodyEl) return;

  const allEntries = walkBlueprintPanels(blueprint);
  let targetEntry = allEntries.find(e => e.id === selectedTarget.panelId);
  if (!targetEntry && allEntries.length > 0) targetEntry = allEntries[0];

  if (titleEl) {
    titleEl.textContent = targetEntry ? t('st.addPop.from', { name: targetEntry.name }) : t('st.addPop.title');
  }

  const renderPopBody = () => {
    bodyEl.innerHTML = '';

    // Initial shape quick selector
    const shapeWrap = document.createElement('div');
    shapeWrap.style.display = 'flex';
    shapeWrap.style.flexDirection = 'column';
    shapeWrap.style.gap = '4px';
    shapeWrap.innerHTML = `<span class="c-sec-title">${escHtml(t('st.addPop.shapeHead'))}</span>`;
    const shapeBar = document.createElement('div');
    shapeBar.className = 'dir-icon-bar';
    shapeBar.style.display = 'grid';
    shapeBar.style.gridTemplateColumns = 'repeat(2, minmax(0, 1fr))';
    [
      { key: 'rect', label: t('st.addPop.shapeRect'), icon: '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="2.5" y="3.5" width="11" height="9"/></svg>' },
      { key: 'trapezoid', label: t('st.addPop.shapeTrap'), icon: '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><polygon points="4.5,3.5 11.5,3.5 14,12.5 2,12.5"/></svg>' },
      { key: 'triangle', label: t('st.addPop.shapeTri'), icon: '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><polygon points="8,2.5 14,13 2,13"/></svg>' },
      { key: 'hexagon', label: t('st.addPop.shapeHex'), icon: '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><polygon points="5.2,2.5 10.8,2.5 14,8 10.8,13.5 5.2,13.5 2,8"/></svg>' },
      { key: 'octagon', label: t('st.addPop.shapeOct'), icon: '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><polygon points="5.5,2 10.5,2 14,5.5 14,10.5 10.5,14 5.5,14 2,10.5 2,5.5"/></svg>' }
    ].forEach((sh, shIdx) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'dir-icon-btn';
      if (shIdx === 4) b.style.gridColumn = '1 / -1';
      b.setAttribute('aria-pressed', String(newPanelInitShape === sh.key));
      b.innerHTML = `${sh.icon}<span>${escHtml(sh.label)}</span>`;
      b.addEventListener('click', () => {
        newPanelInitShape = sh.key;
        renderPopBody();
      });
      shapeBar.appendChild(b);
    });
    shapeWrap.appendChild(shapeBar);
    bodyEl.appendChild(shapeWrap);

    // Quick primary action if an empty edge is currently selected
    if (selectedTarget.kind === 'edge' && targetEntry) {
      const selSpec = targetEntry.freeEdgeSpecs.find(s => s.key === selectedTarget.edgeKey);
      const container = targetEntry.role === 'base'
        ? (blueprint.walls || {})
        : (targetEntry.node.children || {});
      const existing = container[selectedTarget.edgeKey];
      if (selSpec && !(existing && existing.enabled !== false)) {
        const primBtn = document.createElement('button');
        primBtn.type = 'button';
        primBtn.className = 'st-icon-btn st-icon-btn--accent';
        primBtn.style.justifyContent = 'flex-start';
        primBtn.textContent = t('st.addPop.attachSel', { edge: getSideLabel(selSpec.key) || selSpec.label });
        primBtn.addEventListener('click', () => {
          attachChildPanelToEntry(targetEntry, selSpec.key, selSpec.label, newPanelInitShape);
        });
        bodyEl.appendChild(primBtn);
      }
    }

    // Strip mode: append / insert next strip panel
    if (blueprint.topology !== 'tray') {
      const stripBtn = document.createElement('button');
      stripBtn.type = 'button';
      stripBtn.className = 'st-icon-btn st-icon-btn--outlined';
      stripBtn.style.justifyContent = 'flex-start';
      stripBtn.textContent = t('st.addPop.newStrip');
      stripBtn.addEventListener('click', () => {
        pushHistory();
        if (!Array.isArray(blueprint.panels)) blueprint.panels = [];
        const newPanel = createStripPanelObject(blueprint.panels.length + 1, newPanelInitShape);
        const curRootId = targetEntry?.role === 'strip' ? targetEntry.id : null;
        const curIdx = curRootId ? blueprint.panels.findIndex(p => p.id === curRootId) : -1;
        if (curIdx >= 0 && curIdx < blueprint.panels.length - 1) {
          blueprint.panels.splice(curIdx + 1, 0, newPanel);
        } else {
          blueprint.panels.push(newPanel);
        }
        selectedTarget = { kind: 'panel', panelId: newPanel.id, edgeKey: null, cutoutId: null, seamId: null, seamLabel: '' };
        pop.hidePopover?.();
        openRightInspectorIfCollapsed();
        renderAllPanels();
        showToast(t('st.toast.panelAddedStrip', { name: newPanel.name }));
      });
      bodyEl.appendChild(stripBtn);
    }

    // Attach child panel to any free edge of the selected panel
    if (targetEntry && targetEntry.freeEdgeSpecs.length > 0) {
      const lbl = document.createElement('span');
      lbl.className = 'c-sec-title';
      lbl.textContent = t('st.addPop.attachChildHead', { name: targetEntry.name });
      bodyEl.appendChild(lbl);

      const container = targetEntry.role === 'base'
        ? (blueprint.walls || {})
        : (targetEntry.node.children || {});

      targetEntry.freeEdgeSpecs.forEach(spec => {
        const existing = container[spec.key] || (targetEntry.role === 'base' ? targetEntry.node.children?.[spec.key] : null);
        const isOccupied = Boolean(existing && existing.enabled !== false);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'st-icon-btn st-icon-btn--outlined';
        btn.style.justifyContent = 'space-between';
        const sLbl = getSideLabel(spec.key) || spec.label;
        if (isOccupied) {
          btn.setAttribute('aria-disabled', 'true');
          btn.innerHTML = `<span>${escHtml(t('st.addPop.edgeOccupied', { edge: sLbl }))}</span><span class="tree-tag">${escHtml(t('st.addPop.occupiedTag', { name: existing.name || existing.id || '' }))}</span>`;
        } else {
          btn.innerHTML = `<span>${escHtml(t('st.addPop.edgeEmpty', { edge: sLbl }))}</span><span class="tree-tag">${escHtml(t('st.addPop.emptyTag'))}</span>`;
          btn.addEventListener('click', () => {
            attachChildPanelToEntry(targetEntry, spec.key, spec.label, newPanelInitShape);
          });
        }
        bodyEl.appendChild(btn);
      });
    }
  };

  renderPopBody();
  lastPopoverTrigger = anchorEl;

  if (anchorEl && CSS.supports('anchor-name', '--a') && CSS.supports('position-area', 'block-end')) {
    document.querySelectorAll('[data-add-anchored]').forEach(el => {
      el.style.anchorName = '';
      el.removeAttribute('data-add-anchored');
    });
    anchorEl.style.anchorName = '--active-add-btn';
    anchorEl.setAttribute('data-add-anchored', '1');
    pop.style.positionAnchor = '--active-add-btn';
  }

  if (typeof pop.showPopover === 'function') {
    try {
      pop.showPopover();
    } catch {
      pop.setAttribute('open', '');
    }
  } else {
    pop.classList.add(':popover-open');
  }
  positionAnchoredPopoverFallback(pop, anchorEl);
}

// ---------- Left Rail & Collapsible Drawer ----------
function syncWorkspaceCollapseClasses() {
  const ws = document.getElementById('st-workspace');
  const leftDrawer = document.getElementById('st-left-drawer');
  const rightInsp = document.getElementById('st-right-inspector');
  const centerMain = document.querySelector('.st-center');
  const scrim = document.getElementById('st-mobile-scrim');
  const reopenBtn = document.getElementById('btn-expand-right');
  const editPill = document.getElementById('btn-mobile-edit-sel');

  if (mqMobileStudio.matches) {
    const enteringSheet = prevMobileSheet === 'none' && mobileSheet !== 'none';
    const leavingSheet = prevMobileSheet !== 'none' && mobileSheet === 'none';
    if (enteringSheet) capturePreSheetView();
    prevMobileSheet = mobileSheet;

    if (ws) {
      ws.classList.remove('is-left-collapsed', 'is-right-collapsed');
      ws.classList.toggle('is-mobile-left-open', mobileSheet === 'left');
      ws.classList.toggle('is-mobile-right-open', mobileSheet === 'right');
    }
    if (scrim) scrim.hidden = mobileSheet === 'none';
    if (leftDrawer) {
      leftDrawer.inert = mobileSheet !== 'left';
      if (mobileSheet === 'left') {
        leftDrawer.setAttribute('role', 'dialog');
        leftDrawer.setAttribute('aria-modal', 'true');
      } else {
        leftDrawer.removeAttribute('role');
        leftDrawer.removeAttribute('aria-modal');
      }
    }
    if (rightInsp) {
      rightInsp.inert = mobileSheet !== 'right';
      if (mobileSheet === 'right') {
        rightInsp.setAttribute('role', 'dialog');
        rightInsp.setAttribute('aria-modal', 'true');
      } else {
        rightInsp.removeAttribute('role');
        rightInsp.removeAttribute('aria-modal');
      }
    }
    if (centerMain) centerMain.inert = mobileSheet !== 'none';
    if (reopenBtn) reopenBtn.hidden = true;
    if (editPill && mobileSheet === 'right') editPill.hidden = true;
    document.querySelectorAll('#left-icon-rail .st-rail-btn').forEach(btn => {
      const sec = btn.dataset.section;
      const isAct = sec === 'inspector'
        ? mobileSheet === 'right'
        : (mobileSheet === 'left' && sec === activeRailSection);
      btn.setAttribute('aria-pressed', String(isAct));
    });
    if (enteringSheet) {
      requestAnimationFrame(() => focusCanvasOnSelectedTarget());
    } else if (leavingSheet) {
      restorePreSheetView();
      updateMobileEditSelectionPill();
    }
  } else {
    mobileSheet = 'none';
    prevMobileSheet = 'none';
    preSheetView = null;
    if (ws) {
      ws.classList.remove('is-mobile-left-open', 'is-mobile-right-open');
      ws.classList.toggle('is-left-collapsed', isLeftCollapsed);
      ws.classList.toggle('is-right-collapsed', isRightCollapsed);
    }
    if (scrim) scrim.hidden = true;
    if (leftDrawer) {
      leftDrawer.inert = isLeftCollapsed;
      leftDrawer.removeAttribute('role');
      leftDrawer.removeAttribute('aria-modal');
    }
    if (rightInsp) {
      rightInsp.inert = isRightCollapsed;
      rightInsp.removeAttribute('role');
      rightInsp.removeAttribute('aria-modal');
    }
    if (centerMain) centerMain.inert = false;
    if (reopenBtn) reopenBtn.hidden = true;
    if (editPill) editPill.hidden = true;
    document.querySelectorAll('#left-icon-rail .st-rail-btn').forEach(btn => {
      const sec = btn.dataset.section;
      const isAct = sec === 'inspector'
        ? !isRightCollapsed
        : (!isLeftCollapsed && sec === activeRailSection);
      btn.setAttribute('aria-pressed', String(isAct));
    });
  }
}

function setLeftSection(section, toggleCollapseIfSame = true) {
  if (section === 'inspector') {
    if (mqMobileStudio.matches) {
      mobileSheet = (mobileSheet === 'right' && toggleCollapseIfSame) ? 'none' : 'right';
      syncWorkspaceCollapseClasses();
      if (mobileSheet === 'right') {
        renderRightInspector();
        animateStudioDrawerChange();
      }
      return;
    }
    isRightCollapsed = toggleCollapseIfSame ? !isRightCollapsed : false;
    syncWorkspaceCollapseClasses();
    if (!isRightCollapsed) {
      renderRightInspector();
      animateStudioDrawerChange();
    }
    return;
  }

  if (mqMobileStudio.matches) {
    if (mobileSheet === 'left' && activeRailSection === section && toggleCollapseIfSame) {
      mobileSheet = 'none';
    } else {
      activeRailSection = section;
      mobileSheet = 'left';
    }
    syncWorkspaceCollapseClasses();
    renderLeftDrawer();
    if (mobileSheet === 'left') animateStudioDrawerChange();
    return;
  }

  if (activeRailSection === section && toggleCollapseIfSame) {
    isLeftCollapsed = !isLeftCollapsed;
  } else {
    activeRailSection = section;
    isLeftCollapsed = false;
  }

  syncWorkspaceCollapseClasses();
  renderLeftDrawer();
  if (!isLeftCollapsed) animateStudioDrawerChange();
}

function updateMobileEditSelectionPill() {
  const pill = document.getElementById('btn-mobile-edit-sel');
  const lbl = document.getElementById('mobile-edit-sel-label');
  if (!pill || !lbl) return;
  if (!mqMobileStudio.matches || mobileSheet !== 'none') {
    pill.hidden = true;
    return;
  }
  const allPanels = walkBlueprintPanels(blueprint);
  const pName = allPanels.find(p => p.id === selectedTarget.panelId)?.name || '';
  if (selectedTarget.kind === 'edge') {
    const sLbl = getSideLabel(selectedTarget.edgeKey);
    lbl.textContent = pName ? t('st.mobileEdit.edge', { panel: pName, side: sLbl }) : t('st.mobileEdit.edgeOnly', { side: sLbl });
  } else if (selectedTarget.kind === 'seamFold') {
    lbl.textContent = selectedTarget.seamLabel ? t('st.mobileEdit.seam', { label: selectedTarget.seamLabel }) : t('st.mobileEdit.seamDefault');
  } else if (selectedTarget.kind === 'cutout') {
    const cName = (blueprint.cutouts || []).find(c => c.id === selectedTarget.cutoutId)?.name || '';
    lbl.textContent = cName ? t('st.mobileEdit.cutout', { name: cName }) : t('st.mobileEdit.cutoutDefault');
  } else {
    lbl.textContent = pName ? t('st.mobileEdit.panel', { name: pName }) : t('st.mobileEdit.panelDefault');
  }
  pill.hidden = false;
}

function openRightInspectorIfCollapsed(autoOpenOnMobile = false) {
  if (mqMobileStudio.matches) {
    if (autoOpenOnMobile) {
      mobileSheet = 'right';
      syncWorkspaceCollapseClasses();
      requestAnimationFrame(() => focusCanvasOnSelectedTarget());
      return;
    }
    updateMobileEditSelectionPill();
    return;
  }
  if (isRightCollapsed) {
    isRightCollapsed = false;
    syncWorkspaceCollapseClasses();
  }
}

function renderLeftDrawer() {
  const titleEl = document.getElementById('left-drawer-title');
  const addBtn = document.getElementById('btn-left-add');
  const body = document.getElementById('left-drawer-body');
  if (!body) return;
  body.innerHTML = '';

  const scope = buildEvaluationScope(blueprint, liveValues);

  if (activeRailSection === 'structure') {
    if (titleEl) titleEl.textContent = t('st.drawer.titleStructure');
    if (addBtn) {
      addBtn.hidden = false;
      addBtn.setAttribute('aria-label', t('st.struct.addPanelAria'));
      addBtn.title = t('st.struct.addPanelTitle');
      addBtn.onclick = () => openAddPanelPopover(addBtn);
    }

    // Topology Compact Switcher
    const topoRow = document.createElement('div');
    topoRow.style.display = 'grid';
    topoRow.style.gridTemplateColumns = '1fr 1fr';
    topoRow.style.gap = '4px';
    [
      { key: 'strip', label: t('st.struct.modeStrip'), icon: STUDIO_ICONS.strip },
      { key: 'tray', label: t('st.struct.modeTray'), icon: STUDIO_ICONS.tray }
    ].forEach(opt => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'dir-icon-btn';
      b.setAttribute('aria-pressed', String((blueprint.topology || 'strip') === opt.key));
      b.innerHTML = `${opt.icon}<span>${opt.label}</span>`;
      b.addEventListener('click', () => {
        if ((blueprint.topology || 'strip') === opt.key) return;
        pushHistory();
        blueprint.topology = opt.key;
        if (opt.key === 'tray' && !blueprint.base) {
          const sample = createStarterBlueprint('mailer_tray');
          blueprint.base = sample.base;
          blueprint.walls = sample.walls;
        } else if (opt.key === 'tray' && (!blueprint.walls || Object.keys(blueprint.walls).length === 0)) {
          const sample = createStarterBlueprint('mailer_tray');
          blueprint.walls = sample.walls;
        } else if (opt.key === 'strip' && (!Array.isArray(blueprint.panels) || blueprint.panels.length === 0)) {
          const sample = createStarterBlueprint('blank_strip');
          blueprint.panels = sample.panels;
        }
        ensureValidSelection();
        renderAllPanels();
      });
      topoRow.appendChild(b);
    });
    body.appendChild(topoRow);

    if (blueprint.topology !== 'tray') {
      body.appendChild(
        createSmartRuleRow({
          label: t('st.struct.stripHeight'),
          getRule: () => blueprint.stripHeightRule ?? 'H',
          setRule: r => { blueprint.stripHeightRule = r; },
          scope
        })
      );
    }

    // Recursive Collapsible Panel Tree Outliner
    const allEntries = walkBlueprintPanels(blueprint);
    const allEdges = listAllEditableEdges();

    if (!hasSeededExpandedPanel && allEntries.length > 0) {
      const seedId = selectedTarget.panelId || allEntries[0].id;
      expandedPanelIds.add(seedId);
      hasSeededExpandedPanel = true;
    }

    const renderTreeNode = (entry) => {
      const isExpanded = expandedPanelIds.has(entry.id);
      const grp = document.createElement('div');
      grp.className = `tree-group ${isExpanded ? '' : 'is-collapsed'}`;

      const pRow = document.createElement('div');
      pRow.className = 'tree-panel-row tree-panel-row--collapsible';

      const togBtn = document.createElement('button');
      togBtn.type = 'button';
      togBtn.className = 'tree-group-toggle';
      togBtn.setAttribute('aria-expanded', String(isExpanded));
      togBtn.setAttribute('aria-label', isExpanded ? t('st.common.collapse', { name: entry.name }) : t('st.common.expand', { name: entry.name }));
      togBtn.innerHTML = `<span class="tree-chev" aria-hidden="true">&#9662;</span>`;
      togBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (expandedPanelIds.has(entry.id)) expandedPanelIds.delete(entry.id);
        else expandedPanelIds.add(entry.id);
        renderLeftDrawer();
      });
      pRow.appendChild(togBtn);

      const pBtn = document.createElement('button');
      pBtn.type = 'button';
      const pSel = selectedTarget.kind === 'panel' && selectedTarget.panelId === entry.id;
      pBtn.className = `tree-panel-btn ${pSel ? 'is-selected' : ''}`;

      let tagTxt = '';
      const shapeKey = entry.node?.shape || 'rect';
      const shapeLabel = (sk) => {
        if (sk === 'trapezoid') return t('st.addPop.shapeTrap');
        if (sk === 'triangle') return t('st.addPop.shapeTri');
        if (sk === 'hexagon') return t('st.addPop.shapeHex');
        if (sk === 'octagon') return t('st.addPop.shapeOct');
        return t('st.addPop.shapeRect');
      };
      if (entry.role === 'base') {
        tagTxt = shapeKey === 'polygon'
          ? `${clamp(Math.round(Number(entry.node?.sides) || 6), 3, 12)} ${getLang() === 'id' ? 'Sisi' : 'Sides'}`
          : (shapeKey === 'rect' ? (getLang() === 'id' ? 'Alas' : 'Base') : shapeLabel(shapeKey));
      } else if (entry.role === 'strip') {
        const wVal = round3(evalRule(entry.node?.wRule, scope, 80));
        tagTxt = shapeKey !== 'rect' ? `${wVal} · ${shapeLabel(shapeKey)}` : `${wVal}`;
      } else {
        const isRegPoly = (shapeKey === 'hexagon' || shapeKey === 'octagon') && entry.node?.propMode !== 'custom';
        if (isRegPoly) {
          const hit = lastEvalGeom?.hitMap?.panels?.find(p => p.id === entry.id);
          let polyH = null;
          if (hit && Array.isArray(hit.polygon) && hit.polygon.length >= 2) {
            const p0 = hit.polygon[0];
            const pLast = hit.polygon[hit.polygon.length - 1];
            const edgeLen = Math.hypot(pLast[0] - p0[0], pLast[1] - p0[1]);
            polyH = round3(edgeLen * (shapeKey === 'hexagon' ? Math.sqrt(3) : (1 + Math.SQRT2)));
          }
          tagTxt = polyH !== null ? `${polyH} · ${shapeLabel(shapeKey)}` : `${shapeLabel(shapeKey)} · AUTO`;
        } else {
          const dVal = round3(evalRule(entry.node?.depthRule ?? 'H', scope, scope.H || 50));
          tagTxt = shapeKey !== 'rect' ? `${dVal} · ${shapeLabel(shapeKey)}` : `${dVal}`;
        }
      }

      pBtn.innerHTML = `<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escHtml(entry.name)}</span><span class="tree-tag ${pSel ? 'tree-tag--active' : ''}">${escHtml(tagTxt)}</span>`;
      pBtn.addEventListener('click', () => {
        expandedPanelIds.add(entry.id);
        selectedTarget = { kind: 'panel', panelId: entry.id, edgeKey: null, cutoutId: null, seamId: null, seamLabel: '' };
        openRightInspectorIfCollapsed(true);
        renderLeftDrawer();
        renderRightInspector();
        refreshOutputsOnly();
        focusCanvasOnSelectedTarget();
      });
      pRow.appendChild(pBtn);

      const canDelete = entry.role === 'child' || (entry.role === 'strip' && (blueprint.panels?.length || 0) > 1);
      if (canDelete) {
        const delB = document.createElement('button');
        delB.type = 'button';
        delB.className = 'st-icon-btn';
        delB.style.minInlineSize = '22px';
        delB.style.minBlockSize = '22px';
        delB.style.padding = '0';
        delB.setAttribute('aria-label', t('st.common.delNamed', { name: entry.name }));
        delB.title = t('st.common.delNamed', { name: entry.name });
        delB.innerHTML = STUDIO_ICONS.trash;
        delB.addEventListener('click', () => {
          pushHistory();
          if (entry.role === 'strip') {
            const idx = (blueprint.panels || []).findIndex((p, i) => (p.id || `p${i + 1}`) === entry.id);
            if (idx >= 0) blueprint.panels.splice(idx, 1);
          } else if (entry.parentChildrenContainer && entry.attachEdgeKey) {
            delete entry.parentChildrenContainer[entry.attachEdgeKey];
          }
          ensureValidSelection();
          renderAllPanels();
        });
        pRow.appendChild(delB);
      }

      grp.appendChild(pRow);

      const edgesBody = document.createElement('div');
      edgesBody.className = 'tree-group-body';
      const panelEdges = allEdges.filter(e => e.panelId === entry.id);
      panelEdges.forEach(item => {
        const eBtn = document.createElement('button');
        eBtn.type = 'button';
        const isSel = selectedTarget.kind === 'edge' && selectedTarget.panelId === item.panelId && selectedTarget.edgeKey === item.edgeKey;
        eBtn.className = `tree-edge-btn ${isSel ? 'is-selected' : ''}`;
        const tKey = item.edgeObj?.type || 'none';
        const hasCases = Array.isArray(item.edgeObj?.cases) && item.edgeObj.cases.length > 0;
        const tagLabel = hasCases
          ? `IF · ${getEdgeTypeShort(tKey)}`
          : getEdgeTypeShort(tKey);
        const sideLabel = getSideLabel(item.edgeKey) || item.edgeLabel;
        eBtn.innerHTML = `
          <span>${escHtml(t('st.common.edgeLabel', { side: sideLabel }))}</span>
          <span class="tree-tag ${(tKey !== 'none' || hasCases) ? 'tree-tag--active' : ''}">${escHtml(tagLabel)}</span>
        `;
        eBtn.addEventListener('click', () => {
          expandedPanelIds.add(item.panelId);
          selectedTarget = { kind: 'edge', panelId: item.panelId, edgeKey: item.edgeKey, cutoutId: null, seamId: null, seamLabel: '' };
          openRightInspectorIfCollapsed(true);
          renderLeftDrawer();
          renderRightInspector();
          refreshOutputsOnly();
          focusCanvasOnSelectedTarget();
        });
        edgesBody.appendChild(eBtn);
      });
      grp.appendChild(edgesBody);

      const directChildren = allEntries.filter(c => c.parentId === entry.id);
      if (directChildren.length > 0) {
        const childWrap = document.createElement('div');
        childWrap.className = 'tree-children';
        directChildren.forEach(ch => childWrap.appendChild(renderTreeNode(ch)));
        grp.appendChild(childWrap);
      }

      return grp;
    };

    const roots = allEntries.filter(e => e.depth === 0);
    roots.forEach(rootEntry => body.appendChild(renderTreeNode(rootEntry)));
    return;
  }

  if (activeRailSection === 'folds') {
    if (titleEl) titleEl.textContent = t('st.drawer.titleFolds');
    if (addBtn) addBtn.hidden = true;

    const previewGeom = evaluateBlueprint(blueprint, liveValues, { includeHitMap: true });
    const seamFolds = previewGeom?.hitMap?.seamFolds || [];

    const seamSec = document.createElement('div');
    seamSec.className = `tree-group ${seamFoldsExpanded ? '' : 'is-collapsed'}`;
    const seamHead = document.createElement('div');
    seamHead.className = 'tree-panel-row tree-panel-row--collapsible';
    const seamToggleBtn = document.createElement('button');
    seamToggleBtn.type = 'button';
    seamToggleBtn.className = 'tree-seam-head-btn';
    seamToggleBtn.setAttribute('aria-expanded', String(seamFoldsExpanded));
    seamToggleBtn.innerHTML = `<span style="display:inline-flex;align-items:center;gap:5px;"><span class="tree-chev" aria-hidden="true">&#9662;</span><span class="c-sec-title">${escHtml(t('st.folds.seamsHead'))}</span></span><span class="tree-tag">${seamFolds.length}</span>`;
    seamToggleBtn.addEventListener('click', () => {
      seamFoldsExpanded = !seamFoldsExpanded;
      renderLeftDrawer();
    });
    seamHead.appendChild(seamToggleBtn);
    seamSec.appendChild(seamHead);

    const seamBody = document.createElement('div');
    seamBody.className = 'tree-group-body';
    if (seamFolds.length === 0) {
      const p = document.createElement('p');
      p.className = 'c-hint';
      p.style.padding = '6px';
      p.textContent = t('st.folds.noSeams');
      seamBody.appendChild(p);
    } else {
      seamFolds.forEach(sf => {
        const b = document.createElement('button');
        b.type = 'button';
        const isSel = selectedTarget.kind === 'seamFold' && selectedTarget.seamId === sf.id;
        b.className = `tree-edge-btn ${isSel ? 'is-selected' : ''}`;
        const tag = !sf.enabled ? (getLang() === 'id' ? 'Mati' : 'Off') : (sf.mode === 'cut' ? (getLang() === 'id' ? 'Potong' : 'Cut') : (getLang() === 'id' ? 'Lipat' : 'Fold'));
        b.innerHTML = `<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escHtml(sf.label)}</span><span class="tree-tag">${tag}</span>`;
        b.addEventListener('click', () => {
          selectedTarget = { kind: 'seamFold', panelId: null, edgeKey: null, cutoutId: null, seamId: sf.id, seamLabel: sf.label };
          openRightInspectorIfCollapsed(true);
          renderLeftDrawer();
          renderRightInspector();
          refreshOutputsOnly();
          focusCanvasOnSelectedTarget();
        });
        seamBody.appendChild(b);
      });
    }
    seamSec.appendChild(seamBody);
    body.appendChild(seamSec);

    if (!Array.isArray(blueprint.cutouts)) blueprint.cutouts = [];
    const cutSec = document.createElement('div');
    cutSec.className = 'tree-group';
    cutSec.innerHTML = `<div class="tree-panel-row"><span class="c-sec-title">${escHtml(t('st.folds.cutoutsHead'))}</span></div>`;

    blueprint.cutouts.forEach((cItem, idx) => {
      const row = document.createElement('div');
      row.className = 'tree-edge-btn';
      row.style.padding = '3px 6px 3px 10px';
      const isSel = selectedTarget.kind === 'cutout' && selectedTarget.cutoutId === cItem.id;
      if (isSel) row.classList.add('is-selected');

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.style.flex = '1';
      btn.style.border = '0';
      btn.style.background = 'transparent';
      btn.style.color = 'inherit';
      btn.style.textAlign = 'left';
      btn.style.font = 'inherit';
      btn.style.cursor = 'pointer';
      btn.textContent = cItem.name || t('st.folds.itemDefault', { idx: idx + 1 });
      btn.addEventListener('click', () => {
        selectedTarget = { kind: 'cutout', panelId: cItem.panelId, edgeKey: null, cutoutId: cItem.id, seamId: null, seamLabel: '' };
        openRightInspectorIfCollapsed();
        renderLeftDrawer();
        renderRightInspector();
      });

      const delB = document.createElement('button');
      delB.type = 'button';
      delB.className = 'st-icon-btn';
      delB.style.minInlineSize = '22px';
      delB.style.minBlockSize = '22px';
      delB.style.padding = '0';
      delB.setAttribute('aria-label', t('st.common.delNamed', { name: cItem.name }));
      delB.innerHTML = STUDIO_ICONS.trash;
      delB.addEventListener('click', () => {
        pushHistory();
        blueprint.cutouts.splice(idx, 1);
        ensureValidSelection();
        renderAllPanels();
      });

      row.appendChild(btn);
      row.appendChild(delB);
      cutSec.appendChild(row);
    });
    body.appendChild(cutSec);

    const defaultPanelId = blueprint.topology === 'tray' ? 'base' : (blueprint.panels?.[0]?.id || 'p1');
    const addBar = document.createElement('div');
    addBar.style.display = 'grid';
    addBar.style.gridTemplateColumns = '1fr 1fr';
    addBar.style.gap = '4px';
    [
      { shape: 'line', layer: 'fold', title: getLang() === 'id' ? '+ Lipat' : '+ Fold' },
      { shape: 'line', layer: 'cut', title: '+ Slit' },
      { shape: 'path', layer: 'cut', title: t('st.ef.addPath') },
      { shape: 'hook_tab', layer: 'cut', title: getLang() === 'id' ? '+ Kait' : '+ Hook' },
      { shape: 'lock_slot', layer: 'cut', title: getLang() === 'id' ? '+ Slot' : '+ Slot' },
      { shape: 'u_cut', layer: 'cut', title: '+ U-Cut' },
      { shape: 'rect', layer: 'cut', title: getLang() === 'id' ? '+ Kotak' : '+ Rect' },
      { shape: 'stadium', layer: 'cut', title: '+ Handle' },
      { shape: 'circle', layer: 'cut', title: getLang() === 'id' ? '+ Lubang' : '+ Hole' }
    ].forEach(preset => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'st-icon-btn st-icon-btn--outlined';
      b.textContent = preset.title;
      b.addEventListener('click', () => {
        pushHistory();
        const cid = `cut_${Date.now().toString(36).slice(-4)}`;
        const baseItem = {
          id: cid,
          name: preset.title.replace(/^\+\s*/, ''),
          panelId: defaultPanelId,
          shape: preset.shape,
          layer: preset.layer,
          anchorX: 'center',
          offsetXRule: { mode: 'fixed', value: 0 },
          anchorY: 'center',
          offsetYRule: { mode: 'fixed', value: 0 },
          lineMode: 'angle',
          lengthRule: { mode: 'fixed', value: 30 },
          angleRule: { mode: 'fixed', value: preset.layer === 'fold' ? 45 : 0 },
          dxRule: { mode: 'fixed', value: 25 },
          dyRule: { mode: 'fixed', value: 0 },
          bulgeRule: { mode: 'fixed', value: 0 },
          wRule: { mode: 'fixed', value: 50 },
          hRule: { mode: 'fixed', value: 22 },
          diameterRule: { mode: 'fixed', value: 18 },
          radiusRule: { mode: 'fixed', value: preset.shape === 'u_cut' ? 11 : (preset.shape === 'hook_tab' ? 7.5 : (preset.shape === 'lock_slot' ? 2 : 4)) }
        };
        if (preset.shape === 'path') {
          baseItem.close = false;
          baseItem.mirrorX = false;
          baseItem.startRadiusRule = { mode: 'fixed', value: 0 };
          baseItem.segments = [
            { kind: 'dir', dir: 'in', length: { mode: 'fixed', value: 14 }, radius: { mode: 'fixed', value: 4 }, bulge: { mode: 'fixed', value: 0 } },
            { kind: 'dir', dir: 'forward', length: { mode: 'fixed', value: 24 }, radius: { mode: 'fixed', value: 4 }, bulge: { mode: 'fixed', value: 0 } },
            { kind: 'dir', dir: 'out', length: { mode: 'fixed', value: 14 }, radius: { mode: 'fixed', value: 0 }, bulge: { mode: 'fixed', value: 0 } }
          ];
        } else if (preset.shape === 'hook_tab') {
          baseItem.orient = 'down';
          baseItem.mirrorX = false;
          baseItem.widthRule = { mode: 'fixed', value: 24 };
          baseItem.depthRule = { mode: 'fixed', value: 22 };
          baseItem.bevelRule = { mode: 'fixed', value: 2 };
        } else if (preset.shape === 'lock_slot') {
          baseItem.orient = 'left';
          baseItem.mirrorX = false;
          baseItem.spanRule = { mode: 'fixed', value: 25 };
          baseItem.depthRule = { mode: 'fixed', value: 3 };
          baseItem.bevelRule = { mode: 'fixed', value: 3 };
        } else if (preset.shape === 'u_cut') {
          baseItem.orient = 'down';
          baseItem.mirrorX = false;
          baseItem.widthRule = { mode: 'fixed', value: 22 };
          baseItem.depthRule = { mode: 'fixed', value: 14 };
        }
        blueprint.cutouts.push(baseItem);
        selectedTarget = { kind: 'cutout', panelId: defaultPanelId, edgeKey: null, cutoutId: cid, seamId: null, seamLabel: '' };
        openRightInspectorIfCollapsed();
        renderAllPanels();
      });
      addBar.appendChild(b);
    });
    body.appendChild(addBar);
    return;
  }

  if (activeRailSection === 'vars') {
    if (titleEl) titleEl.textContent = t('st.drawer.titleVars');
    if (addBtn) addBtn.hidden = true;

    if (!Array.isArray(blueprint.params) || blueprint.params.length === 0) {
      blueprint.params = [
        { key: 'L', label: 'Length (L)', unit: 'mm', def: 120, min: 10, max: 2000, step: 1, type: 'number' },
        { key: 'W', label: 'Width (W)', unit: 'mm', def: 80, min: 10, max: 2000, step: 1, type: 'number' },
        { key: 'H', label: 'Height (H)', unit: 'mm', def: 100, min: 10, max: 2000, step: 1, type: 'number' },
        { key: 'bleed', label: 'Bleed', unit: 'mm', def: 3, min: 0, max: 20, step: 0.5, type: 'number' }
      ];
    }
    if (!Array.isArray(blueprint.variables)) blueprint.variables = [];

    const RESERVED_KEYS = new Set([
      'L', 'W', 'H', 'board', 'bleed', 'edgeLen', 'parentEdgeLen',
      'baseLen', 'seamLen', 'panelW', 'panelH', 'PI', 'pi',
      ...Object.keys(ALLOWED_FUNCS)
    ]);

    // Section 1: User-Editable Input Parameters (beyond L, W, H)
    const paramSec = document.createElement('div');
    paramSec.className = 'c-sec';
    paramSec.innerHTML = `<div class="c-sec-head"><span class="c-sec-title">${escHtml(t('st.vars.paramsHead'))}</span><button type="button" class="st-icon-btn" id="btn-add-param" title="${escHtml(t('st.vars.addParamTitle'))}">${STUDIO_ICONS.plus}</button></div>`;
    paramSec.querySelector('#btn-add-param').addEventListener('click', () => {
      pushHistory();
      const usedKeys = new Set([
        ...RESERVED_KEYS,
        ...(blueprint.params || []).map(p => p?.key),
        ...(blueprint.variables || []).map(v => v?.key)
      ]);
      let idx = 1;
      while (usedKeys.has(`param${idx}`)) idx++;
      const newKey = `param${idx}`;
      const newParam = {
        key: newKey,
        label: t('st.vars.defaultLabel', { idx }),
        unit: 'mm',
        def: 30,
        min: 0,
        max: 2000,
        step: 1,
        type: 'number'
      };
      const bleedIdx = blueprint.params.findIndex(p => p?.key === 'bleed');
      if (bleedIdx >= 0) blueprint.params.splice(bleedIdx, 0, newParam);
      else blueprint.params.push(newParam);

      liveValues[newKey] = 30;
      if (Array.isArray(blueprint.stressCases)) {
        blueprint.stressCases.forEach(tc => {
          if (tc && typeof tc === 'object') {
            tc.values = { ...(tc.values || {}), [newKey]: 30 };
          }
        });
      }
      const grid = document.getElementById('stress-grid-container');
      if (grid) grid.dataset.cardSignature = '';
      renderAllPanels();
      showToast(t('st.toast.paramAdded', { key: newKey }));
    });

    const coreHint = document.createElement('p');
    coreHint.className = 'c-hint';
    coreHint.textContent = t('st.vars.coreHint');
    paramSec.appendChild(coreHint);

    const extraParams = blueprint.params.filter(p => p && p.key && !['L', 'W', 'H', 'bleed'].includes(p.key));
    extraParams.forEach((pItem) => {
      const pCard = document.createElement('div');
      pCard.className = 'rule-card';
      const pkId = nextUid('pk');
      const puId = nextUid('pu');
      const plId = nextUid('pl');
      const pdId = nextUid('pd');
      const pminId = nextUid('pmin');
      const pmaxId = nextUid('pmax');
      pCard.innerHTML = `
        <div style="display:grid;grid-template-columns:1fr 52px auto;gap:4px;align-items:center;">
          <input type="text" id="${pkId}" class="c-input" style="font-family:var(--f-mono);font-weight:600;" autocorrect="off" autocapitalize="none" spellcheck="false" value="${escHtml(pItem.key)}" aria-label="Kode parameter" title="Kode variabel untuk rumus & guardrail">
          <input type="text" id="${puId}" class="c-input" style="text-align:center;" value="${escHtml(pItem.unit || 'mm')}" aria-label="Satuan" title="Satuan (mm / deg)">
          <button type="button" class="st-icon-btn" style="min-inline-size:22px;min-block-size:22px;padding:0;" aria-label="${escHtml(t('st.vars.delParamAria', { key: pItem.key }))}" title="${escHtml(t('st.vars.delParamTitle'))}">${STUDIO_ICONS.trash}</button>
        </div>
        <input type="text" id="${plId}" class="c-input" value="${escHtml(pItem.label || pItem.key)}" aria-label="${escHtml(pItem.key)}" placeholder="Label">
        <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;">
          <div>
            <label for="${pdId}" class="c-sec-title">${escHtml(t('st.common.default'))}</label>
            <input type="number" id="${pdId}" class="c-input" step="any" value="${Number.isFinite(Number(pItem.def)) ? Number(pItem.def) : 30}">
          </div>
          <div>
            <label for="${pminId}" class="c-sec-title">${escHtml(t('st.common.min'))}</label>
            <input type="number" id="${pminId}" class="c-input" step="any" value="${Number.isFinite(Number(pItem.min)) ? Number(pItem.min) : 0}">
          </div>
          <div>
            <label for="${pmaxId}" class="c-sec-title">${escHtml(t('st.common.max'))}</label>
            <input type="number" id="${pmaxId}" class="c-input" step="any" value="${Number.isFinite(Number(pItem.max)) ? Number(pItem.max) : 2000}">
          </div>
        </div>
      `;

      pCard.querySelector(`#${pkId}`).addEventListener('change', (e) => {
        const clean = e.target.value.replace(/[^a-zA-Z0-9_]/g, '');
        if (!clean || /^[0-9]/.test(clean) || RESERVED_KEYS.has(clean)) {
          e.target.value = pItem.key;
          showToast(t('st.toast.paramInvalid'));
          return;
        }
        if (clean === pItem.key) return;
        const dup = blueprint.params.some(p => p !== pItem && p?.key === clean) ||
          blueprint.variables.some(v => v?.key === clean);
        if (dup) {
          e.target.value = pItem.key;
          showToast(t('st.toast.paramDuplicate', { name: clean }));
          return;
        }
        pushHistory();
        const oldKey = pItem.key;
        pItem.key = clean;
        if (liveValues[oldKey] !== undefined) {
          liveValues[clean] = liveValues[oldKey];
          delete liveValues[oldKey];
        } else {
          liveValues[clean] = Number(pItem.def ?? 30);
        }
        if (Array.isArray(blueprint.stressCases)) {
          blueprint.stressCases.forEach(tc => {
            if (tc?.values && tc.values[oldKey] !== undefined) {
              tc.values[clean] = tc.values[oldKey];
              delete tc.values[oldKey];
            }
          });
        }
        if (Array.isArray(blueprint.constraints)) {
          blueprint.constraints.forEach(r => {
            if (r?.terms && r.terms[oldKey] !== undefined) {
              r.terms[clean] = r.terms[oldKey];
              delete r.terms[oldKey];
            }
          });
        }
        const grid = document.getElementById('stress-grid-container');
        if (grid) grid.dataset.cardSignature = '';
        renderAllPanels();
      });

      pCard.querySelector(`#${puId}`).addEventListener('input', (e) => {
        pItem.unit = e.target.value;
        refreshOutputsOnly();
      });

      pCard.querySelector(`#${plId}`).addEventListener('input', (e) => {
        pItem.label = e.target.value;
        refreshOutputsOnly();
      });

      pCard.querySelector(`#${pdId}`).addEventListener('input', (e) => {
        const val = Number(e.target.value);
        if (Number.isFinite(val)) {
          pItem.def = val;
          liveValues[pItem.key] = val;
          renderFloatingDimensionsPill();
          refreshOutputsOnly();
        }
      });

      pCard.querySelector(`#${pminId}`).addEventListener('input', (e) => {
        const val = Number(e.target.value);
        if (Number.isFinite(val)) {
          pItem.min = val;
          renderFloatingDimensionsPill();
          refreshOutputsOnly();
        }
      });

      pCard.querySelector(`#${pmaxId}`).addEventListener('input', (e) => {
        const val = Number(e.target.value);
        if (Number.isFinite(val)) {
          pItem.max = val;
          renderFloatingDimensionsPill();
          refreshOutputsOnly();
        }
      });

      pCard.querySelector('button').addEventListener('click', () => {
        pushHistory();
        const delKey = pItem.key;
        const idx = blueprint.params.indexOf(pItem);
        if (idx >= 0) blueprint.params.splice(idx, 1);
        delete liveValues[delKey];
        if (Array.isArray(blueprint.stressCases)) {
          blueprint.stressCases.forEach(tc => {
            if (tc?.values) delete tc.values[delKey];
          });
        }
        const grid = document.getElementById('stress-grid-container');
        if (grid) grid.dataset.cardSignature = '';
        renderAllPanels();
      });

      paramSec.appendChild(pCard);
    });
    body.appendChild(paramSec);

    // Section 2: Derived Formula Helper Variables (fx)
    const varSec = document.createElement('div');
    varSec.className = 'c-sec';
    varSec.innerHTML = `<div class="c-sec-head"><span class="c-sec-title">${escHtml(t('st.vars.fxHead'))}</span><button type="button" class="st-icon-btn" id="btn-add-fx-var" title="${escHtml(t('st.vars.addFxTitle'))}">${STUDIO_ICONS.plus}</button></div>`;
    varSec.querySelector('#btn-add-fx-var').addEventListener('click', () => {
      pushHistory();
      const n = (blueprint.variables?.length || 0) + 1;
      blueprint.variables.push({
        key: `var${n}`,
        label: t('st.vars.fxDefaultLabel', { idx: n }),
        rule: { mode: 'formula', expr: '0.5 * W', minExpr: '', maxExpr: '' }
      });
      renderAllPanels();
    });

    if (blueprint.variables.length === 0) {
      const hint = document.createElement('p');
      hint.className = 'c-hint';
      hint.textContent = t('st.vars.fxHint');
      varSec.appendChild(hint);
    }

    blueprint.variables.forEach((vItem, idx) => {
      const card = document.createElement('div');
      card.className = 'rule-card';
      const kId = nextUid('vk');
      card.innerHTML = `
        <div class="c-sec-head">
          <input type="text" id="${kId}" class="c-input" style="max-width:110px;font-family:var(--f-mono);font-weight:600;" autocorrect="off" autocapitalize="none" spellcheck="false" value="${escHtml(vItem.key)}" aria-label="${escHtml(vItem.key)}">
          <button type="button" class="st-icon-btn" style="min-inline-size:22px;min-block-size:22px;padding:0;" aria-label="${escHtml(t('st.vars.delFxAria', { key: vItem.key }))}" title="${escHtml(t('st.vars.delFxTitle'))}">${STUDIO_ICONS.trash}</button>
        </div>
      `;
      card.querySelector(`#${kId}`).addEventListener('change', (e) => {
        const clean = e.target.value.replace(/[^a-zA-Z0-9_]/g, '');
        if (clean && !RESERVED_KEYS.has(clean)) {
          vItem.key = clean;
          renderAllPanels();
        } else {
          e.target.value = vItem.key;
        }
      });
      card.querySelector('button').addEventListener('click', () => {
        pushHistory();
        blueprint.variables.splice(idx, 1);
        renderAllPanels();
      });
      card.appendChild(
        createSmartRuleRow({
          label: t('st.common.value'),
          getRule: () => vItem.rule,
          setRule: r => { vItem.rule = r; },
          scope
        })
      );
      varSec.appendChild(card);
    });
    body.appendChild(varSec);
    return;
  }

  // activeRailSection === 'meta'
  if (titleEl) titleEl.textContent = t('st.drawer.titleMeta');
  if (addBtn) addBtn.hidden = true;

  const metaCard = document.createElement('div');
  metaCard.className = 'c-sec';
  metaCard.innerHTML = `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:5px;">
      <div>
        <label for="inp-meta-label" class="c-sec-title">${escHtml(t('st.meta.nameEn'))}</label>
        <input type="text" id="inp-meta-label" class="c-input" value="${escHtml(blueprint.label || '')}">
      </div>
      <div>
        <label for="inp-meta-label-id" class="c-sec-title">${escHtml(t('st.meta.nameId'))}</label>
        <input type="text" id="inp-meta-label-id" class="c-input" placeholder="Bahasa Indonesia" value="${escHtml(blueprint.labelId || '')}">
      </div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:5px;">
      <div>
        <label for="inp-meta-role" class="c-sec-title">${escHtml(t('st.meta.typeEn'))}</label>
        <input type="text" id="inp-meta-role" class="c-input" value="${escHtml(blueprint.role || 'STUDIO / CARTON')}">
      </div>
      <div>
        <label for="inp-meta-role-id" class="c-sec-title">${escHtml(t('st.meta.typeId'))}</label>
        <input type="text" id="inp-meta-role-id" class="c-input" placeholder="KARTON / STUDIO" value="${escHtml(blueprint.roleId || '')}">
      </div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:5px;">
      <div>
        <label for="inp-meta-id" class="c-sec-title">${escHtml(t('st.meta.id'))}</label>
        <input type="text" id="inp-meta-id" class="c-input" autocorrect="off" autocapitalize="none" spellcheck="false" value="${escHtml(blueprint.id || '')}" ${editBoxId ? 'readonly' : ''}>
      </div>
      <div>
        <label for="inp-meta-code" class="c-sec-title">${escHtml(t('st.meta.code'))}</label>
        <input type="text" id="inp-meta-code" class="c-input" autocorrect="off" autocapitalize="none" spellcheck="false" value="${escHtml(blueprint.code || 'DL-STU-001')}">
      </div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:5px;">
      <div>
        <label for="sel-meta-category" class="c-sec-title">${escHtml(t('st.meta.category'))}</label>
        <select id="sel-meta-category" class="c-select">
          <option value="CUSTOM" ${(!blueprint.category || blueprint.category === 'CUSTOM') ? 'selected' : ''}>Custom</option>
          <option value="CARTON" ${blueprint.category === 'CARTON' ? 'selected' : ''}>Carton</option>
          <option value="TRAY" ${blueprint.category === 'TRAY' ? 'selected' : ''}>Tray</option>
          <option value="GABLE" ${blueprint.category === 'GABLE' ? 'selected' : ''}>Gable</option>
          <option value="CARRIER" ${blueprint.category === 'CARRIER' ? 'selected' : ''}>Carrier</option>
        </select>
      </div>
      <div>
        <label for="sel-meta-bleed" class="c-sec-title">${escHtml(t('st.meta.bleedMode'))}</label>
        <select id="sel-meta-bleed" class="c-select">
          <option value="offset" ${blueprint.bleedMode !== 'bbox' ? 'selected' : ''}>${escHtml(t('st.meta.bleedOffset'))}</option>
          <option value="bbox" ${blueprint.bleedMode === 'bbox' ? 'selected' : ''}>${escHtml(t('st.meta.bleedBbox'))}</option>
        </select>
      </div>
    </div>
  `;
  metaCard.querySelector('#inp-meta-label').addEventListener('input', (e) => {
    blueprint.label = e.target.value;
    if (!editBoxId) {
      blueprint.id = slugifyId(e.target.value);
      const idEl = metaCard.querySelector('#inp-meta-id');
      if (idEl) idEl.value = blueprint.id;
    }
    refreshOutputsOnly();
  });
  metaCard.querySelector('#inp-meta-label-id').addEventListener('input', (e) => {
    blueprint.labelId = e.target.value;
    refreshOutputsOnly();
  });
  metaCard.querySelector('#inp-meta-id').addEventListener('input', (e) => {
    if (!editBoxId) {
      blueprint.id = slugifyId(e.target.value);
      refreshOutputsOnly();
    }
  });
  metaCard.querySelector('#inp-meta-code').addEventListener('input', (e) => {
    blueprint.code = e.target.value;
    refreshOutputsOnly();
  });
  metaCard.querySelector('#inp-meta-role').addEventListener('input', (e) => {
    blueprint.role = e.target.value;
    refreshOutputsOnly();
  });
  metaCard.querySelector('#inp-meta-role-id').addEventListener('input', (e) => {
    blueprint.roleId = e.target.value;
    refreshOutputsOnly();
  });
  metaCard.querySelector('#sel-meta-category')?.addEventListener('change', (e) => {
    blueprint.category = e.target.value;
    refreshOutputsOnly();
  });
  metaCard.querySelector('#sel-meta-bleed').addEventListener('change', (e) => {
    blueprint.bleedMode = e.target.value;
    refreshOutputsOnly();
  });
  body.appendChild(metaCard);

  // Auto-generate catalog icon card
  const iconCard = document.createElement('div');
  iconCard.className = 'c-sec';
  iconCard.innerHTML = `
    <div class="c-sec-head"><span class="c-sec-title">${escHtml(t('st.meta.iconHead'))}</span></div>
    <div style="display:flex;align-items:center;gap:8px;">
      <span class="st-icon-preview-box" id="meta-icon-preview">${blueprint.icon || DEFAULT_STUDIO_ICON}</span>
      <div style="display:flex;flex-direction:column;gap:4px;flex:1;min-width:0;">
        <button type="button" class="st-icon-btn st-icon-btn--outlined" id="btn-gen-icon" style="justify-content:center;">${escHtml(t('st.meta.genIcon'))}</button>
        <button type="button" class="st-icon-btn" id="btn-reset-icon" style="justify-content:center;font-size:10px;">${escHtml(t('st.meta.resetIcon'))}</button>
      </div>
    </div>
  `;
  iconCard.querySelector('#btn-gen-icon')?.addEventListener('click', () => {
    pushHistory();
    const g = lastEvalGeom || evaluateBlueprint(blueprint, liveValues, { includeHitMap: false });
    blueprint.icon = generateCatalogIconSvgFromGeom(g);
    const pv = iconCard.querySelector('#meta-icon-preview');
    if (pv) pv.innerHTML = blueprint.icon;
    checkDirtyAgainstBaseline();
    showToast(t('st.toast.iconGenerated'));
  });
  iconCard.querySelector('#btn-reset-icon')?.addEventListener('click', () => {
    pushHistory();
    blueprint.icon = DEFAULT_STUDIO_ICON;
    const pv = iconCard.querySelector('#meta-icon-preview');
    if (pv) pv.innerHTML = blueprint.icon;
    checkDirtyAgainstBaseline();
    showToast(t('st.toast.iconReset'));
  });
  body.appendChild(iconCard);

  if (!Array.isArray(blueprint.constraints)) blueprint.constraints = [];
  else blueprint.constraints = normalizeRules(blueprint.constraints);

  const rulesCard = document.createElement('div');
  rulesCard.className = 'c-sec';
  rulesCard.innerHTML = `<div class="c-sec-head"><span class="c-sec-title">${escHtml(t('st.meta.rulesHead', { count: blueprint.constraints.length }))}</span><button type="button" class="st-icon-btn" id="btn-add-rule" title="W >= 2 × H">${STUDIO_ICONS.plus}</button></div>`;
  rulesCard.querySelector('#btn-add-rule').addEventListener('click', () => {
    pushHistory();
    blueprint.constraints.push({
      id: `guard_${Date.now().toString(36).slice(-4)}`,
      terms: { W: 1, H: -2 },
      op: '>=',
      rhs: 0,
      severity: 'error',
      message: ''
    });
    renderLeftDrawer();
    refreshOutputsOnly();
  });

  if (blueprint.constraints.length === 0) {
    const emptyHint = document.createElement('p');
    emptyHint.className = 'c-hint';
    emptyHint.textContent = t('st.meta.rulesEmpty');
    rulesCard.appendChild(emptyHint);
  }

  const paramKeys = getEditableParamDefs(blueprint).map(p => p.key);
  const availParams = paramKeys.length >= 2 ? paramKeys : ['L', 'W', 'H'];

  const inspectRuleModel = (r) => {
    const entries = Object.entries(r.terms || {}).filter(([, c]) => Math.abs(Number(c)) > 1e-6);
    if (entries.length >= 2) {
      const [p1] = entries[0];
      const [p2, c2] = entries[1];
      return {
        kind: 'rel',
        p1,
        op: r.op === '<=' ? '<=' : '>=',
        factor: Number((-Number(c2)).toFixed(4)),
        p2,
        offset: Number(r.rhs ?? 0)
      };
    }
    const p1 = entries[0]?.[0] || availParams[0] || 'W';
    return {
      kind: 'bound',
      p1,
      op: r.op === '<=' ? '<=' : '>=',
      factor: 2,
      p2: availParams.find(k => k !== p1) || 'H',
      offset: Number(r.rhs ?? 0)
    };
  };

  const writeRuleFromModel = (r, m) => {
    r.op = m.op === '<=' ? '<=' : '>=';
    if (m.kind === 'rel') {
      const f = Number.isFinite(Number(m.factor)) ? Number(m.factor) : 1;
      const p2 = m.p2 === m.p1 ? (availParams.find(k => k !== m.p1) || 'H') : m.p2;
      r.terms = { [m.p1]: 1, [p2]: -f };
      r.rhs = Number.isFinite(Number(m.offset)) ? Number(m.offset) : 0;
    } else {
      r.terms = { [m.p1]: 1 };
      r.rhs = Number.isFinite(Number(m.offset)) ? Number(m.offset) : 0;
    }
  };

  blueprint.constraints.forEach((rule, idx) => {
    const m = inspectRuleModel(rule);
    const card = document.createElement('div');
    card.className = 'rule-card';

    const topRow = document.createElement('div');
    topRow.style.display = 'grid';
    topRow.style.gridTemplateColumns = '1fr 86px auto';
    topRow.style.gap = '4px';
    topRow.style.alignItems = 'center';
    topRow.innerHTML = `
      <select class="c-select" aria-label="${escHtml(t('st.meta.rulesHead', { count: idx + 1 }))}">
        <option value="rel" ${m.kind === 'rel' ? 'selected' : ''}>${escHtml(t('st.meta.ruleRel'))}</option>
        <option value="bound" ${m.kind === 'bound' ? 'selected' : ''}>${escHtml(t('st.meta.ruleBound'))}</option>
      </select>
      <select class="c-select" aria-label="Severity ${idx + 1}">
        <option value="error" ${rule.severity !== 'warn' ? 'selected' : ''}>${escHtml(t('st.meta.ruleErr'))}</option>
        <option value="warn" ${rule.severity === 'warn' ? 'selected' : ''}>${escHtml(t('st.meta.ruleWarn'))}</option>
      </select>
      <button type="button" class="st-icon-btn" style="min-inline-size:22px;min-block-size:22px;padding:0;" title="${escHtml(t('st.meta.delRuleTitle'))}">${STUDIO_ICONS.trash}</button>
    `;
    const [kindSel, sevSel, delBtn] = topRow.children;
    kindSel.addEventListener('change', (e) => {
      pushHistory();
      m.kind = e.target.value;
      if (m.kind === 'rel' && m.p2 === m.p1) {
        m.p2 = availParams.find(k => k !== m.p1) || 'H';
      }
      if (m.kind === 'bound' && m.offset === 0) m.offset = 30;
      writeRuleFromModel(rule, m);
      renderLeftDrawer();
      refreshOutputsOnly();
    });
    sevSel.addEventListener('change', (e) => {
      pushHistory();
      rule.severity = e.target.value === 'warn' ? 'warn' : 'error';
      refreshOutputsOnly();
    });
    delBtn.addEventListener('click', () => {
      pushHistory();
      blueprint.constraints.splice(idx, 1);
      renderLeftDrawer();
      refreshOutputsOnly();
    });
    card.appendChild(topRow);

    const msgInp = document.createElement('input');
    msgInp.type = 'text';
    msgInp.className = 'c-input';
    msgInp.setAttribute('aria-label', t('st.meta.ruleMsgAria', { idx: idx + 1 }));
    msgInp.value = rule.message || '';
    const syncMsgPlaceholder = () => {
      msgInp.placeholder = describeConstraint(rule) || t('st.meta.ruleMsgPh');
    };
    syncMsgPlaceholder();

    if (m.kind === 'rel') {
      const exprRow = document.createElement('div');
      exprRow.style.display = 'grid';
      exprRow.style.gridTemplateColumns = '48px 46px 46px auto 48px';
      exprRow.style.gap = '3px';
      exprRow.style.alignItems = 'center';
      const pOpts = (selKey) => availParams.map(k => `<option value="${escHtml(k)}" ${k === selKey ? 'selected' : ''}>${escHtml(k)}</option>`).join('');
      exprRow.innerHTML = `
        <select class="c-select" aria-label="Parameter kiri">${pOpts(m.p1)}</select>
        <select class="c-select" aria-label="Operator">${['>=', '<='].map(op => `<option value="${op}" ${m.op === op ? 'selected' : ''}>${op}</option>`).join('')}</select>
        <input type="number" class="c-input" step="any" value="${m.factor}" aria-label="Factor" style="text-align:center;">
        <span class="c-sec-title" style="text-align:center;">&times;</span>
        <select class="c-select" aria-label="Param 2">${pOpts(m.p2)}</select>
      `;
      const [p1Sel, opSel, facInp, , p2Sel] = exprRow.children;
      const offRow = document.createElement('div');
      offRow.style.display = 'grid';
      offRow.style.gridTemplateColumns = 'auto 1fr';
      offRow.style.gap = '4px';
      offRow.style.alignItems = 'center';
      offRow.innerHTML = `
        <span class="c-sec-title">${escHtml(t('st.meta.offsetMm'))}</span>
        <input type="number" class="c-input" step="any" value="${m.offset}" aria-label="Offset mm">
      `;
      const offInp = offRow.querySelector('input');

      const commitRel = (rebuild = false) => {
        if (m.p2 === m.p1) {
          m.p2 = availParams.find(k => k !== m.p1) || 'H';
        }
        writeRuleFromModel(rule, m);
        syncMsgPlaceholder();
        if (rebuild) renderLeftDrawer();
        refreshOutputsOnly();
      };
      p1Sel.addEventListener('change', (e) => { pushHistory(); m.p1 = e.target.value; commitRel(true); });
      opSel.addEventListener('change', (e) => { pushHistory(); m.op = e.target.value; commitRel(false); });
      facInp.addEventListener('input', (e) => { m.factor = Number(e.target.value); commitRel(false); });
      p2Sel.addEventListener('change', (e) => { pushHistory(); m.p2 = e.target.value; commitRel(true); });
      offInp.addEventListener('input', (e) => { m.offset = Number(e.target.value); commitRel(false); });

      card.appendChild(exprRow);
      card.appendChild(offRow);
    } else {
      const bRow = document.createElement('div');
      bRow.style.display = 'grid';
      bRow.style.gridTemplateColumns = '52px 48px 1fr auto';
      bRow.style.gap = '4px';
      bRow.style.alignItems = 'center';
      const pOpts = availParams.map(k => `<option value="${escHtml(k)}" ${k === m.p1 ? 'selected' : ''}>${escHtml(k)}</option>`).join('');
      bRow.innerHTML = `
        <select class="c-select" aria-label="Parameter">${pOpts}</select>
        <select class="c-select" aria-label="Operator">${['>=', '<='].map(op => `<option value="${op}" ${m.op === op ? 'selected' : ''}>${op}</option>`).join('')}</select>
        <input type="number" class="c-input" step="any" value="${m.offset}" aria-label="Nilai batas mm">
        <span class="c-sec-title">mm</span>
      `;
      const [p1Sel, opSel, valInp] = bRow.children;
      const commitBound = () => {
        writeRuleFromModel(rule, m);
        syncMsgPlaceholder();
        refreshOutputsOnly();
      };
      p1Sel.addEventListener('change', (e) => { pushHistory(); m.p1 = e.target.value; commitBound(); });
      opSel.addEventListener('change', (e) => { pushHistory(); m.op = e.target.value; commitBound(); });
      valInp.addEventListener('input', (e) => { m.offset = Number(e.target.value); commitBound(); });
      card.appendChild(bRow);
    }

    msgInp.addEventListener('input', (e) => {
      rule.message = e.target.value;
      refreshOutputsOnly();
    });
    card.appendChild(msgInp);
    rulesCard.appendChild(card);
  });
  body.appendChild(rulesCard);
}

function renderCustomPathStepsEditor({
  container,
  segments,
  scope,
  extraVars = [],
  allowAnchor = false,
  axisBUp = true,
  keyPrefix = 'path',
  onAfterChange = null
}) {
  const head = document.createElement('div');
  head.className = 'c-sec-head';
  head.innerHTML = `<span class="c-sec-title">${escHtml(t('st.step.head', { count: segments.length }))}</span>`;

  const addBtn = document.createElement('button');
  addBtn.type = 'button';
  addBtn.className = 'st-icon-btn st-icon-btn--outlined';
  addBtn.style.minBlockSize = '22px';
  addBtn.textContent = t('st.step.add');
  addBtn.addEventListener('click', () => {
    pushHistory();
    segments.push({
      kind: 'dir',
      dir: segments.length === 0 ? (axisBUp ? 'in' : 'forward') : 'forward',
      length: { mode: 'fixed', value: 15 },
      radius: { mode: 'fixed', value: 0 },
      bulge: { mode: 'fixed', value: 0 }
    });
    expandedPathStepKey = `${keyPrefix}:${segments.length - 1}`;
    renderRightInspector();
    refreshOutputsOnly();
  });
  head.appendChild(addBtn);
  container.appendChild(head);

  const list = document.createElement('div');
  list.className = 'sub-step-list';

  segments.forEach((seg, sIdx) => {
    const stepKey = `${keyPrefix}:${sIdx}`;
    const isOpen = expandedPathStepKey === stepKey;
    const item = document.createElement('div');
    item.className = `sub-step-item ${isOpen ? 'is-open' : ''}`;

    const summary = document.createElement('div');
    summary.className = 'step-summary';
    const sumBtn = document.createElement('button');
    sumBtn.type = 'button';
    sumBtn.className = 'step-summary-btn';
    const updateSumText = () => {
      const bVal = round3(evalRule(seg.bulge ?? seg.bulgeRule ?? 0, scope, 0));
      const bTxt = Math.abs(bVal) >= 0.05 ? ` · ◠${bVal}` : '';
      sumBtn.textContent = `${describeCustomStepSummary(seg, sIdx, scope)}${bTxt}`;
    };
    updateSumText();
    sumBtn.addEventListener('click', () => {
      expandedPathStepKey = isOpen ? '' : stepKey;
      renderRightInspector();
    });

    const actWrap = document.createElement('div');
    actWrap.style.display = 'flex';
    actWrap.style.gap = '2px';

    const upB = document.createElement('button');
    upB.type = 'button';
    upB.className = 'st-icon-btn';
    upB.style.minInlineSize = '20px';
    upB.style.minBlockSize = '20px';
    upB.style.padding = '0';
    upB.setAttribute('aria-disabled', String(sIdx === 0));
    upB.title = t('st.common.up');
    upB.innerHTML = STUDIO_ICONS.moveUp;
    upB.addEventListener('click', () => {
      if (sIdx === 0) return;
      pushHistory();
      [segments[sIdx - 1], segments[sIdx]] = [segments[sIdx], segments[sIdx - 1]];
      expandedPathStepKey = `${keyPrefix}:${sIdx - 1}`;
      renderRightInspector();
      refreshOutputsOnly();
    });

    const dnB = document.createElement('button');
    dnB.type = 'button';
    dnB.className = 'st-icon-btn';
    dnB.style.minInlineSize = '20px';
    dnB.style.minBlockSize = '20px';
    dnB.style.padding = '0';
    dnB.setAttribute('aria-disabled', String(sIdx === segments.length - 1));
    dnB.title = t('st.common.down');
    dnB.innerHTML = STUDIO_ICONS.moveDown;
    dnB.addEventListener('click', () => {
      if (sIdx === segments.length - 1) return;
      pushHistory();
      [segments[sIdx + 1], segments[sIdx]] = [segments[sIdx], segments[sIdx + 1]];
      expandedPathStepKey = `${keyPrefix}:${sIdx + 1}`;
      renderRightInspector();
      refreshOutputsOnly();
    });

    const delB = document.createElement('button');
    delB.type = 'button';
    delB.className = 'st-icon-btn';
    delB.style.minInlineSize = '20px';
    delB.style.minBlockSize = '20px';
    delB.style.padding = '0';
    delB.setAttribute('aria-label', t('st.step.delAria', { idx: sIdx + 1 }));
    delB.innerHTML = STUDIO_ICONS.trash;
    delB.addEventListener('click', () => {
      pushHistory();
      segments.splice(sIdx, 1);
      expandedPathStepKey = segments.length > 0 ? `${keyPrefix}:${Math.min(sIdx, segments.length - 1)}` : '';
      renderRightInspector();
      refreshOutputsOnly();
    });

    actWrap.appendChild(upB);
    actWrap.appendChild(dnB);
    actWrap.appendChild(delB);
    summary.appendChild(sumBtn);
    summary.appendChild(actWrap);
    item.appendChild(summary);

    if (isOpen) {
      const sBody = document.createElement('div');
      sBody.className = 'sub-step-body';

      const kSel = document.createElement('select');
      kSel.className = 'c-select';
      kSel.setAttribute('aria-label', t('st.step.kindAria'));
      kSel.innerHTML = `
        <option value="dir" ${(!seg.kind || seg.kind === 'dir') ? 'selected' : ''}>${escHtml(t('st.step.kindDir'))}</option>
        <option value="angle" ${seg.kind === 'angle' ? 'selected' : ''}>${escHtml(t('st.step.kindAngle'))}</option>
        <option value="delta" ${seg.kind === 'delta' ? 'selected' : ''}>${escHtml(t('st.step.kindDelta', { axes: axisBUp ? 'Δs, Δd' : 'ΔX, ΔY' }))}</option>
        ${allowAnchor ? `<option value="anchor" ${seg.kind === 'anchor' ? 'selected' : ''}>${escHtml(t('st.step.kindAnchor'))}</option>` : ''}
      `;
      kSel.addEventListener('change', (e) => {
        pushHistory();
        const nk = e.target.value;
        seg.kind = nk;
        if (nk === 'dir' && !seg.dir) {
          seg.dir = 'forward';
          seg.length = seg.length || { mode: 'fixed', value: 15 };
        } else if (nk === 'angle') {
          seg.dirOut = seg.dirOut || 'out';
          seg.dirAlong = seg.dirAlong || 'forward';
          seg.angleRef = seg.angleRef || 'normal';
          seg.driveBy = seg.driveBy || 'out';
          seg.angle = seg.angle || { mode: 'fixed', value: 15 };
          seg.span = seg.span || { mode: 'fixed', value: 15 };
        } else if (nk === 'delta') {
          seg.ds = seg.ds || { mode: 'fixed', value: 10 };
          seg.dd = seg.dd || { mode: 'fixed', value: 10 };
        } else if (nk === 'anchor') {
          seg.anchorRef = seg.anchorRef || 'center';
          seg.offsetS = seg.offsetS || { mode: 'fixed', value: 0 };
          seg.targetD = seg.targetD || { mode: 'fixed', value: 15 };
        }
        renderRightInspector();
        refreshOutputsOnly();
      });
      sBody.appendChild(kSel);

      const kind = seg.kind || 'dir';
      if (kind === 'dir') {
        const dirBar = document.createElement('div');
        dirBar.className = 'dir-icon-bar';
        [
          { key: 'out', title: axisBUp ? t('st.step.out') : t('st.step.up'), icon: STUDIO_ICONS.dirOut },
          { key: 'forward', title: t('st.step.right'), icon: STUDIO_ICONS.dirFwd },
          { key: 'in', title: axisBUp ? t('st.step.in') : t('st.step.down'), icon: STUDIO_ICONS.dirIn },
          { key: 'back', title: t('st.step.left'), icon: STUDIO_ICONS.dirBack }
        ].forEach(d => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'dir-icon-btn';
          b.setAttribute('aria-pressed', String((seg.dir || 'out') === d.key));
          b.title = d.title;
          b.innerHTML = d.icon;
          b.addEventListener('click', () => {
            pushHistory();
            seg.dir = d.key;
            renderRightInspector();
            refreshOutputsOnly();
          });
          dirBar.appendChild(b);
        });
        sBody.appendChild(dirBar);
        sBody.appendChild(createSmartRuleRow({ label: t('st.step.length'), getRule: () => seg.length ?? 15, setRule: r => { seg.length = r; }, scope, extraVars, onAfterChange: () => { updateSumText(); onAfterChange?.(); } }));
      } else if (kind === 'angle') {
        const g2 = document.createElement('div');
        g2.style.display = 'grid';
        g2.style.gridTemplateColumns = '1fr 1fr';
        g2.style.gap = '4px';
        g2.innerHTML = `
          <select class="c-select" aria-label="Out/In">
            <option value="out" ${seg.dirOut !== 'in' ? 'selected' : ''}>${escHtml(axisBUp ? t('st.step.out') : t('st.step.up'))}</option>
            <option value="in" ${seg.dirOut === 'in' ? 'selected' : ''}>${escHtml(axisBUp ? t('st.step.in') : t('st.step.down'))}</option>
          </select>
          <select class="c-select" aria-label="Left/Right">
            <option value="forward" ${seg.dirAlong !== 'back' ? 'selected' : ''}>${escHtml(t('st.step.right'))}</option>
            <option value="back" ${seg.dirAlong === 'back' ? 'selected' : ''}>${escHtml(t('st.step.left'))}</option>
          </select>
        `;
        const [selOut, selAl] = g2.querySelectorAll('select');
        selOut.addEventListener('change', (e) => { pushHistory(); seg.dirOut = e.target.value; refreshOutputsOnly(); });
        selAl.addEventListener('change', (e) => { pushHistory(); seg.dirAlong = e.target.value; refreshOutputsOnly(); });
        sBody.appendChild(g2);

        const refSel = document.createElement('select');
        refSel.className = 'c-select';
        refSel.setAttribute('aria-label', t('st.step.angleRefAria'));
        refSel.innerHTML = `
          <option value="normal" ${seg.angleRef !== 'crease' ? 'selected' : ''}>${escHtml(t('st.step.refNormal'))}</option>
          <option value="crease" ${seg.angleRef === 'crease' ? 'selected' : ''}>${escHtml(t('st.step.refCrease'))}</option>
        `;
        refSel.addEventListener('change', (e) => { pushHistory(); seg.angleRef = e.target.value; refreshOutputsOnly(); });
        sBody.appendChild(refSel);
        sBody.appendChild(createSmartRuleRow({ label: t('st.step.angle'), getRule: () => seg.angle ?? 15, setRule: r => { seg.angle = r; }, scope, extraVars, unit: '°', onAfterChange: () => { updateSumText(); onAfterChange?.(); } }));
        sBody.appendChild(createSmartRuleRow({ label: t('st.step.span'), getRule: () => seg.span ?? seg.length ?? 15, setRule: r => { seg.span = r; }, scope, extraVars, onAfterChange: () => { updateSumText(); onAfterChange?.(); } }));
      } else if (kind === 'delta') {
        sBody.appendChild(createSmartRuleRow({ label: axisBUp ? t('st.step.ds') : 'ΔX', getRule: () => seg.ds ?? seg.dx ?? 10, setRule: r => { seg.ds = r; delete seg.dx; }, scope, extraVars, onAfterChange: () => { updateSumText(); onAfterChange?.(); } }));
        sBody.appendChild(createSmartRuleRow({ label: axisBUp ? t('st.step.dd') : 'ΔY', getRule: () => seg.dd ?? seg.dy ?? 10, setRule: r => { seg.dd = r; delete seg.dy; }, scope, extraVars, onAfterChange: () => { updateSumText(); onAfterChange?.(); } }));
      } else if (kind === 'anchor') {
        const aSel = document.createElement('select');
        aSel.className = 'c-select';
        aSel.setAttribute('aria-label', t('st.step.anchorAria'));
        aSel.innerHTML = `
          <option value="start" ${seg.anchorRef === 'start' ? 'selected' : ''}>${escHtml(t('st.step.anchorStart'))}</option>
          <option value="center" ${seg.anchorRef === 'center' ? 'selected' : ''}>${escHtml(t('st.step.anchorCenter'))}</option>
          <option value="end" ${(!seg.anchorRef || seg.anchorRef === 'end') ? 'selected' : ''}>${escHtml(t('st.step.anchorEnd'))}</option>
        `;
        aSel.addEventListener('change', (e) => { pushHistory(); seg.anchorRef = e.target.value; refreshOutputsOnly(); });
        sBody.appendChild(aSel);
        sBody.appendChild(createSmartRuleRow({ label: t('st.step.offsetS'), getRule: () => seg.offsetS ?? 0, setRule: r => { seg.offsetS = r; }, scope, extraVars, onAfterChange: () => { updateSumText(); onAfterChange?.(); } }));
        sBody.appendChild(createSmartRuleRow({ label: t('st.step.targetD'), getRule: () => seg.targetD ?? 0, setRule: r => { seg.targetD = r; }, scope, extraVars, onAfterChange: () => { updateSumText(); onAfterChange?.(); } }));
      }

      sBody.appendChild(createSmartRuleRow({ label: t('st.step.radiusR'), getRule: () => seg.radius ?? 0, setRule: r => { seg.radius = r; }, scope, extraVars, onAfterChange: () => { updateSumText(); onAfterChange?.(); } }));
      sBody.appendChild(createSmartRuleRow({ label: t('st.step.bulge'), getRule: () => seg.bulge ?? seg.bulgeRule ?? 0, setRule: r => { seg.bulge = r; delete seg.bulgeRule; }, scope, extraVars, onAfterChange: () => { updateSumText(); onAfterChange?.(); } }));
      sBody.appendChild(createConditionRow({
        label: t('st.common.activeIf'),
        getCond: () => seg.enabledWhen || '',
        setCond: v => {
          if (v) seg.enabledWhen = v;
          else delete seg.enabledWhen;
        },
        getScope: () => scope,
        extraVars,
        placeholder: getLang() === 'id' ? 'opsional' : 'optional',
        onAfterChange: () => { updateSumText(); onAfterChange?.(); }
      }));
      item.appendChild(sBody);
    }

    list.appendChild(item);
  });

  container.appendChild(list);
}

function renderPolylinePointsEditor({
  container,
  points,
  scope,
  extraVars = [],
  xKey = 'sRule',
  yKey = 'dRule',
  xLabel = 'Posisi s',
  yLabel = 'Jarak d'
}) {
  const head = document.createElement('div');
  head.className = 'c-sec-head';
  head.innerHTML = `<span class="c-sec-title">${escHtml(t('st.pts.head', { count: points.length }))}</span>`;

  const addBtn = document.createElement('button');
  addBtn.type = 'button';
  addBtn.className = 'st-icon-btn st-icon-btn--outlined';
  addBtn.style.minBlockSize = '22px';
  addBtn.textContent = t('st.pts.add');
  addBtn.addEventListener('click', () => {
    pushHistory();
    const prev = points[points.length - 1] || {};
    const prevX = evalRule(prev[xKey] ?? prev.s ?? prev.x ?? 10, scope, 10);
    const prevY = evalRule(prev[yKey] ?? prev.d ?? prev.y ?? 10, scope, 10);
    points.push({
      [xKey]: { mode: 'fixed', value: round3(prevX + 10) },
      [yKey]: { mode: 'fixed', value: round3(prevY) },
      rRule: { mode: 'fixed', value: 0 }
    });
    renderRightInspector();
    refreshOutputsOnly();
  });
  head.appendChild(addBtn);
  container.appendChild(head);

  const list = document.createElement('div');
  list.className = 'sub-step-list';

  points.forEach((pt, pIdx) => {
    const card = document.createElement('div');
    card.className = 'sub-step-item';
    const top = document.createElement('div');
    top.className = 'step-summary';
    top.innerHTML = `<span class="c-sec-title">${escHtml(t('st.pts.item', { idx: pIdx + 1 }))}</span>`;
    const acts = document.createElement('div');
    acts.style.display = 'flex';
    acts.style.gap = '2px';

    const upB = document.createElement('button');
    upB.type = 'button';
    upB.className = 'st-icon-btn';
    upB.style.minInlineSize = '20px';
    upB.style.minBlockSize = '20px';
    upB.style.padding = '0';
    upB.setAttribute('aria-disabled', String(pIdx === 0));
    upB.innerHTML = STUDIO_ICONS.moveUp;
    upB.addEventListener('click', () => {
      if (pIdx === 0) return;
      pushHistory();
      [points[pIdx - 1], points[pIdx]] = [points[pIdx], points[pIdx - 1]];
      renderRightInspector();
      refreshOutputsOnly();
    });

    const delB = document.createElement('button');
    delB.type = 'button';
    delB.className = 'st-icon-btn';
    delB.style.minInlineSize = '20px';
    delB.style.minBlockSize = '20px';
    delB.style.padding = '0';
    delB.setAttribute('aria-disabled', String(points.length <= 2));
    delB.innerHTML = STUDIO_ICONS.trash;
    delB.addEventListener('click', () => {
      if (points.length <= 2) return;
      pushHistory();
      points.splice(pIdx, 1);
      renderRightInspector();
      refreshOutputsOnly();
    });

    acts.appendChild(upB);
    acts.appendChild(delB);
    top.appendChild(acts);
    card.appendChild(top);

    const pBody = document.createElement('div');
    pBody.className = 'sub-step-body';
    const rawXFallback = xKey === 'sRule' ? pt.s : pt.x;
    const rawYFallback = yKey === 'dRule' ? pt.d : pt.y;
    pBody.appendChild(createSmartRuleRow({ label: xLabel, getRule: () => pt[xKey] ?? rawXFallback ?? 0, setRule: r => { pt[xKey] = r; }, scope, extraVars }));
    pBody.appendChild(createSmartRuleRow({ label: yLabel, getRule: () => pt[yKey] ?? rawYFallback ?? 0, setRule: r => { pt[yKey] = r; }, scope, extraVars }));
    pBody.appendChild(createSmartRuleRow({ label: t('st.pts.radius'), getRule: () => pt.rRule ?? pt.r ?? 0, setRule: r => { pt.rRule = r; }, scope, extraVars }));
    card.appendChild(pBody);
    list.appendChild(card);
  });

  container.appendChild(list);
}

// ---------- Right Contextual Inspector ----------
function renderEdgeFoldSubTab(body, att, scope, getEdgeScope = () => scope) {
  const card = document.createElement('div');
  card.className = 'c-sec';
  const chkBase = nextUid('flap-base-crease');
  card.innerHTML = `
    <label class="c-check-row" for="${chkBase}">
      <input type="checkbox" class="st-check" id="${chkBase}" ${att.hasCrease !== false ? 'checked' : ''}>
      <span>${escHtml(t('st.ef.baseFold'))}</span>
    </label>
  `;
  card.querySelector(`#${chkBase}`).addEventListener('change', (e) => {
    pushHistory();
    att.hasCrease = e.target.checked;
    renderRightInspector();
    refreshOutputsOnly();
  });

  if (att.hasCrease !== false) {
    card.appendChild(
      createSmartRuleRow({
        label: t('st.ef.curve'),
        getRule: () => att.creaseBulgeRule ?? 0,
        setRule: r => { att.creaseBulgeRule = r; },
        scope,
        extraVars: ['edgeLen']
      })
    );
    card.appendChild(
      createSmartRuleRow({
        label: t('st.ef.startInset'),
        getRule: () => att.creaseStartInset ?? 0,
        setRule: r => { att.creaseStartInset = r; },
        scope,
        extraVars: ['edgeLen']
      })
    );
    card.appendChild(
      createSmartRuleRow({
        label: t('st.ef.endInset'),
        getRule: () => att.creaseEndInset ?? 0,
        setRule: r => { att.creaseEndInset = r; },
        scope,
        extraVars: ['edgeLen']
      })
    );
  }
  body.appendChild(card);

  if (!Array.isArray(att.extraFolds)) att.extraFolds = [];
  const headBar = document.createElement('div');
  headBar.className = 'c-sec';
  headBar.innerHTML = `<div class="c-sec-head"><span class="c-sec-title">${escHtml(t('st.ef.head', { count: att.extraFolds.length }))}</span></div>`;

  const btnGrid = document.createElement('div');
  btnGrid.className = 'ef-add-grid';

  const addExtraFoldItem = (obj) => {
    pushHistory();
    att.extraFolds.push(obj);
    expandedExtraFoldIdx = att.extraFolds.length - 1;
    renderRightInspector();
    refreshOutputsOnly();
  };

  [
    {
      label: t('st.ef.addPath'),
      make: () => ({
        kind: 'path',
        layer: 'cut',
        mirror: false,
        close: false,
        startSRule: { mode: 'fixed', value: 15 },
        startDRule: { mode: 'fixed', value: 25 },
        startRadiusRule: { mode: 'fixed', value: 0 },
        segments: [
          { kind: 'dir', dir: 'in', length: { mode: 'fixed', value: 12 }, radius: { mode: 'fixed', value: 4 }, bulge: { mode: 'fixed', value: 0 } },
          { kind: 'dir', dir: 'forward', length: { mode: 'fixed', value: 20 }, radius: { mode: 'fixed', value: 4 }, bulge: { mode: 'fixed', value: 0 } },
          { kind: 'dir', dir: 'out', length: { mode: 'fixed', value: 12 }, radius: { mode: 'fixed', value: 0 }, bulge: { mode: 'fixed', value: 0 } }
        ]
      })
    },
    {
      label: t('st.ef.addSeg'),
      make: () => ({
        kind: 'segment',
        segMode: 'angle',
        layer: 'fold',
        mirror: false,
        s1Rule: { mode: 'fixed', value: 0 },
        d1Rule: { mode: 'fixed', value: 0 },
        lengthRule: { mode: 'fixed', value: 25 },
        angleRule: { mode: 'fixed', value: 45 },
        bulgeRule: { mode: 'fixed', value: 0 }
      })
    },
    {
      label: t('st.ef.addAcross'),
      make: () => ({
        kind: 'across',
        layer: 'fold',
        dRule: { mode: 'fixed', value: 15 },
        startInsetRule: { mode: 'fixed', value: 0 },
        endInsetRule: { mode: 'fixed', value: 0 },
        bulgeRule: { mode: 'fixed', value: 0 }
      })
    },
    {
      label: t('st.ef.addHook'),
      make: () => ({
        kind: 'hook_tab',
        layer: 'cut',
        mirror: false,
        pointDir: 'in',
        sRule: { mode: 'fixed', value: 15 },
        dRule: { mode: 'formula', expr: 'max(10, H - 13)', minExpr: '', maxExpr: '' },
        widthRule: { mode: 'fixed', value: 24 },
        depthRule: { mode: 'fixed', value: 22 },
        bevelRule: { mode: 'fixed', value: 2 },
        radiusRule: { mode: 'fixed', value: 7.5 }
      })
    },
    {
      label: t('st.ef.addSlot'),
      make: () => ({
        kind: 'lock_slot',
        layer: 'cut',
        mirror: false,
        bulgeDir: 'back',
        sRule: { mode: 'fixed', value: 18 },
        dRule: { mode: 'fixed', value: 15 },
        spanRule: { mode: 'fixed', value: 25 },
        depthRule: { mode: 'fixed', value: 3 },
        bevelRule: { mode: 'fixed', value: 3 },
        radiusRule: { mode: 'fixed', value: 2 }
      })
    },
    {
      label: t('st.ef.addUCut'),
      make: () => ({
        kind: 'u_cut',
        layer: 'cut',
        mirror: false,
        pointDir: 'in',
        sRule: { mode: 'formula', expr: '0.5 * edgeLen', minExpr: '', maxExpr: '' },
        dRule: { mode: 'fixed', value: 20 },
        widthRule: { mode: 'fixed', value: 22 },
        depthRule: { mode: 'fixed', value: 14 },
        radiusRule: { mode: 'fixed', value: 11 }
      })
    }
  ].forEach(preset => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'st-icon-btn st-icon-btn--outlined';
    b.style.minBlockSize = '24px';
    b.textContent = preset.label;
    b.addEventListener('click', () => addExtraFoldItem(preset.make()));
    btnGrid.appendChild(b);
  });

  headBar.appendChild(btnGrid);
  body.appendChild(headBar);

  const EF_KIND_LABELS = {
    across: t('st.ef.kindAcross'),
    segment: t('st.ef.kindSeg'),
    path: t('st.ef.kindPath'),
    polyline: t('st.ef.kindPoly'),
    hook_tab: t('st.ef.kindHook'),
    lock_slot: t('st.ef.kindSlot'),
    u_cut: t('st.ef.kindUCut')
  };

  att.extraFolds.forEach((ef, idx) => {
    const isOpen = expandedExtraFoldIdx === idx;
    const efKind = ef.kind || 'across';
    const item = document.createElement('div');
    item.className = `step-item ${isOpen ? 'is-open' : ''}`;

    const summary = document.createElement('div');
    summary.className = 'step-summary';
    const sumBtn = document.createElement('button');
    sumBtn.type = 'button';
    sumBtn.className = 'step-summary-btn';
    const kindLabel = EF_KIND_LABELS[efKind] || efKind;
    const layerLabel = ef.layer === 'cut' ? (getLang() === 'id' ? 'Potong' : 'Cut') : (getLang() === 'id' ? 'Lipat' : 'Fold');
    const condBadge = String(ef.enabledWhen || '').trim() ? ' [IF]' : '';
    sumBtn.textContent = `#${idx + 1} ${kindLabel} · ${layerLabel}${condBadge}`;
    sumBtn.addEventListener('click', () => {
      expandedExtraFoldIdx = isOpen ? -1 : idx;
      renderRightInspector();
    });

    const delB = document.createElement('button');
    delB.type = 'button';
    delB.className = 'st-icon-btn';
    delB.style.minInlineSize = '22px';
    delB.style.minBlockSize = '22px';
    delB.style.padding = '0';
    delB.setAttribute('aria-label', t('st.ef.delAria', { idx: idx + 1 }));
    delB.innerHTML = STUDIO_ICONS.trash;
    delB.addEventListener('click', () => {
      pushHistory();
      att.extraFolds.splice(idx, 1);
      expandedExtraFoldIdx = Math.max(0, Math.min(expandedExtraFoldIdx, att.extraFolds.length - 1));
      renderRightInspector();
      refreshOutputsOnly();
    });

    summary.appendChild(sumBtn);
    summary.appendChild(delB);
    item.appendChild(summary);

    if (isOpen) {
      const sBody = document.createElement('div');
      sBody.className = 'step-body';

      const kId = nextUid('ef-k');
      const lId = nextUid('ef-l');
      const topGrid = document.createElement('div');
      topGrid.style.display = 'grid';
      topGrid.style.gridTemplateColumns = '1fr 1fr';
      topGrid.style.gap = '4px';
      topGrid.innerHTML = `
        <select id="${kId}" class="c-select" aria-label="Shape">
          <option value="across" ${efKind === 'across' ? 'selected' : ''}>${escHtml(t('st.ef.kindAcross'))}</option>
          <option value="segment" ${efKind === 'segment' ? 'selected' : ''}>${escHtml(t('st.ef.kindSeg'))}</option>
          <option value="path" ${efKind === 'path' ? 'selected' : ''}>${escHtml(t('st.ef.kindPath'))}</option>
          <option value="polyline" ${efKind === 'polyline' ? 'selected' : ''}>${escHtml(t('st.ef.kindPoly'))}</option>
          <option value="hook_tab" ${efKind === 'hook_tab' ? 'selected' : ''}>${escHtml(t('st.ef.kindHook'))}</option>
          <option value="lock_slot" ${efKind === 'lock_slot' ? 'selected' : ''}>${escHtml(t('st.ef.kindSlot'))}</option>
          <option value="u_cut" ${efKind === 'u_cut' ? 'selected' : ''}>${escHtml(t('st.ef.kindUCut'))}</option>
        </select>
        <select id="${lId}" class="c-select" aria-label="Layer">
          <option value="fold" ${ef.layer !== 'cut' ? 'selected' : ''}>${escHtml(t('st.ef.layerFold'))}</option>
          <option value="cut" ${ef.layer === 'cut' ? 'selected' : ''}>${escHtml(t('st.ef.layerCut'))}</option>
        </select>
      `;
      topGrid.querySelector(`#${kId}`).addEventListener('change', (e) => {
        pushHistory();
        const nk = e.target.value;
        ef.kind = nk;
        if (nk === 'path' && !Array.isArray(ef.segments)) {
          ef.startSRule = ef.startSRule ?? { mode: 'fixed', value: 15 };
          ef.startDRule = ef.startDRule ?? { mode: 'fixed', value: 25 };
          ef.segments = [
            { kind: 'dir', dir: 'in', length: { mode: 'fixed', value: 12 }, radius: { mode: 'fixed', value: 4 }, bulge: { mode: 'fixed', value: 0 } },
            { kind: 'dir', dir: 'forward', length: { mode: 'fixed', value: 20 }, radius: { mode: 'fixed', value: 4 }, bulge: { mode: 'fixed', value: 0 } },
            { kind: 'dir', dir: 'out', length: { mode: 'fixed', value: 12 }, radius: { mode: 'fixed', value: 0 }, bulge: { mode: 'fixed', value: 0 } }
          ];
        } else if (nk === 'polyline' && !Array.isArray(ef.points)) {
          ef.points = [
            { sRule: { mode: 'fixed', value: 15 }, dRule: { mode: 'fixed', value: 15 }, rRule: { mode: 'fixed', value: 0 } },
            { sRule: { mode: 'fixed', value: 35 }, dRule: { mode: 'fixed', value: 15 }, rRule: { mode: 'fixed', value: 4 } },
            { sRule: { mode: 'fixed', value: 35 }, dRule: { mode: 'fixed', value: 30 }, rRule: { mode: 'fixed', value: 0 } }
          ];
        }
        renderRightInspector();
        refreshOutputsOnly();
      });
      topGrid.querySelector(`#${lId}`).addEventListener('change', (e) => {
        pushHistory();
        ef.layer = e.target.value;
        renderRightInspector();
        refreshOutputsOnly();
      });
      sBody.appendChild(topGrid);

      if (efKind === 'across') {
        sBody.appendChild(createSmartRuleRow({ label: t('st.ef.outDist'), getRule: () => ef.dRule ?? 15, setRule: r => { ef.dRule = r; }, scope, extraVars: ['edgeLen'] }));
        sBody.appendChild(createSmartRuleRow({ label: t('st.ef.startInset'), getRule: () => ef.startInsetRule ?? 0, setRule: r => { ef.startInsetRule = r; }, scope, extraVars: ['edgeLen'] }));
        sBody.appendChild(createSmartRuleRow({ label: t('st.ef.endInset'), getRule: () => ef.endInsetRule ?? 0, setRule: r => { ef.endInsetRule = r; }, scope, extraVars: ['edgeLen'] }));
        sBody.appendChild(createSmartRuleRow({ label: t('st.step.bulge'), getRule: () => ef.bulgeRule ?? 0, setRule: r => { ef.bulgeRule = r; }, scope, extraVars: ['edgeLen'] }));
      } else if (efKind === 'segment') {
        const mirId = nextUid('ef-mir');
        const smId = nextUid('ef-sm');
        const optRow = document.createElement('div');
        optRow.style.display = 'flex';
        optRow.style.alignItems = 'center';
        optRow.style.justifyContent = 'space-between';
        optRow.style.gap = '6px';
        optRow.innerHTML = `
          <select id="${smId}" class="c-select" style="flex:1;" aria-label="Mode">
            <option value="angle" ${ef.segMode !== 'points' ? 'selected' : ''}>${escHtml(t('st.ef.segModeAngle'))}</option>
            <option value="points" ${ef.segMode === 'points' ? 'selected' : ''}>${escHtml(t('st.ef.segModePoints'))}</option>
          </select>
          <label class="c-check-row" for="${mirId}">
            <input type="checkbox" class="st-check" id="${mirId}" ${ef.mirror ? 'checked' : ''}>
            <span>${escHtml(t('st.common.mirror'))}</span>
          </label>
        `;
        optRow.querySelector(`#${smId}`).addEventListener('change', (e) => {
          pushHistory();
          ef.segMode = e.target.value;
          renderRightInspector();
          refreshOutputsOnly();
        });
        optRow.querySelector(`#${mirId}`).addEventListener('change', (e) => {
          pushHistory();
          ef.mirror = e.target.checked;
          refreshOutputsOnly();
        });
        sBody.appendChild(optRow);

        sBody.appendChild(createSmartRuleRow({ label: t('st.ef.s1'), getRule: () => ef.s1Rule ?? 0, setRule: r => { ef.s1Rule = r; }, scope, extraVars: ['edgeLen'] }));
        sBody.appendChild(createSmartRuleRow({ label: t('st.ef.d1'), getRule: () => ef.d1Rule ?? 0, setRule: r => { ef.d1Rule = r; }, scope, extraVars: ['edgeLen'] }));
        if (ef.segMode === 'points') {
          sBody.appendChild(createSmartRuleRow({ label: t('st.ef.s2'), getRule: () => ef.s2Rule ?? 'edgeLen', setRule: r => { ef.s2Rule = r; }, scope, extraVars: ['edgeLen'] }));
          sBody.appendChild(createSmartRuleRow({ label: t('st.ef.d2'), getRule: () => ef.d2Rule ?? 20, setRule: r => { ef.d2Rule = r; }, scope, extraVars: ['edgeLen'] }));
        } else {
          sBody.appendChild(createSmartRuleRow({ label: t('st.step.length'), getRule: () => ef.lengthRule ?? 20, setRule: r => { ef.lengthRule = r; }, scope, extraVars: ['edgeLen'] }));
          sBody.appendChild(createSmartRuleRow({ label: t('st.step.angle'), getRule: () => ef.angleRule ?? 45, setRule: r => { ef.angleRule = r; }, scope, extraVars: ['edgeLen'], unit: '°' }));
        }
        sBody.appendChild(createSmartRuleRow({ label: t('st.step.bulge'), getRule: () => ef.bulgeRule ?? 0, setRule: r => { ef.bulgeRule = r; }, scope, extraVars: ['edgeLen'] }));
      } else if (efKind === 'path') {
        const clsId = nextUid('ef-cls');
        const mirId = nextUid('ef-mir');
        const chkRow = document.createElement('div');
        chkRow.style.display = 'flex';
        chkRow.style.gap = '12px';
        chkRow.innerHTML = `
          <label class="c-check-row" for="${clsId}">
            <input type="checkbox" class="st-check" id="${clsId}" ${ef.close ? 'checked' : ''}>
            <span>${escHtml(t('st.common.closePath'))}</span>
          </label>
          <label class="c-check-row" for="${mirId}">
            <input type="checkbox" class="st-check" id="${mirId}" ${ef.mirror ? 'checked' : ''}>
            <span>${escHtml(t('st.common.mirror'))}</span>
          </label>
        `;
        chkRow.querySelector(`#${clsId}`).addEventListener('change', (e) => { pushHistory(); ef.close = e.target.checked; refreshOutputsOnly(); });
        chkRow.querySelector(`#${mirId}`).addEventListener('change', (e) => { pushHistory(); ef.mirror = e.target.checked; refreshOutputsOnly(); });
        sBody.appendChild(chkRow);
        sBody.appendChild(createSmartRuleRow({ label: t('st.ef.startS'), getRule: () => ef.startSRule ?? 15, setRule: r => { ef.startSRule = r; }, scope, extraVars: ['edgeLen'] }));
        sBody.appendChild(createSmartRuleRow({ label: t('st.ef.startD'), getRule: () => ef.startDRule ?? 15, setRule: r => { ef.startDRule = r; }, scope, extraVars: ['edgeLen'] }));
        if (ef.close) {
          sBody.appendChild(createSmartRuleRow({ label: t('st.ef.startR'), getRule: () => ef.startRadiusRule ?? 0, setRule: r => { ef.startRadiusRule = r; }, scope, extraVars: ['edgeLen'] }));
        }
        if (!Array.isArray(ef.segments)) ef.segments = [];
        renderCustomPathStepsEditor({
          container: sBody,
          segments: ef.segments,
          scope,
          extraVars: ['edgeLen'],
          allowAnchor: true,
          axisBUp: true,
          keyPrefix: `ef:${idx}`
        });
      } else if (efKind === 'polyline') {
        const clsId = nextUid('ef-pcls');
        const mirId = nextUid('ef-pmir');
        const chkRow = document.createElement('div');
        chkRow.style.display = 'flex';
        chkRow.style.gap = '12px';
        chkRow.innerHTML = `
          <label class="c-check-row" for="${clsId}">
            <input type="checkbox" class="st-check" id="${clsId}" ${ef.close ? 'checked' : ''}>
            <span>${escHtml(t('st.common.closePath'))}</span>
          </label>
          <label class="c-check-row" for="${mirId}">
            <input type="checkbox" class="st-check" id="${mirId}" ${ef.mirror ? 'checked' : ''}>
            <span>${escHtml(t('st.common.mirror'))}</span>
          </label>
        `;
        chkRow.querySelector(`#${clsId}`).addEventListener('change', (e) => { pushHistory(); ef.close = e.target.checked; refreshOutputsOnly(); });
        chkRow.querySelector(`#${mirId}`).addEventListener('change', (e) => { pushHistory(); ef.mirror = e.target.checked; refreshOutputsOnly(); });
        sBody.appendChild(chkRow);
        if (!Array.isArray(ef.points)) ef.points = [];
        renderPolylinePointsEditor({
          container: sBody,
          points: ef.points,
          scope,
          extraVars: ['edgeLen'],
          xKey: 'sRule',
          yKey: 'dRule',
          xLabel: 'Pos s',
          yLabel: 'Dist d'
        });
      } else if (efKind === 'hook_tab' || efKind === 'lock_slot' || efKind === 'u_cut') {
        const dirId = nextUid('ef-pd');
        const mirId = nextUid('ef-pm');
        const optRow = document.createElement('div');
        optRow.style.display = 'flex';
        optRow.style.alignItems = 'center';
        optRow.style.justifyContent = 'space-between';
        optRow.style.gap = '6px';
        if (efKind === 'lock_slot') {
          optRow.innerHTML = `
            <select id="${dirId}" class="c-select" style="flex:1;" aria-label="Slot direction">
              <option value="back" ${ef.bulgeDir !== 'forward' ? 'selected' : ''}>${escHtml(t('st.ef.bulgeLeft'))}</option>
              <option value="forward" ${ef.bulgeDir === 'forward' ? 'selected' : ''}>${escHtml(t('st.ef.bulgeRight'))}</option>
            </select>
            <label class="c-check-row" for="${mirId}">
              <input type="checkbox" class="st-check" id="${mirId}" ${ef.mirror ? 'checked' : ''}>
              <span>${escHtml(t('st.common.mirror'))}</span>
            </label>
          `;
          optRow.querySelector(`#${dirId}`).addEventListener('change', (e) => { pushHistory(); ef.bulgeDir = e.target.value; refreshOutputsOnly(); });
        } else {
          optRow.innerHTML = `
            <select id="${dirId}" class="c-select" style="flex:1;" aria-label="Cut direction">
              <option value="in" ${ef.pointDir !== 'out' ? 'selected' : ''}>${escHtml(t('st.ef.dirIn'))}</option>
              <option value="out" ${ef.pointDir === 'out' ? 'selected' : ''}>${escHtml(t('st.ef.dirOut'))}</option>
            </select>
            <label class="c-check-row" for="${mirId}">
              <input type="checkbox" class="st-check" id="${mirId}" ${ef.mirror ? 'checked' : ''}>
              <span>${escHtml(t('st.common.mirror'))}</span>
            </label>
          `;
          optRow.querySelector(`#${dirId}`).addEventListener('change', (e) => { pushHistory(); ef.pointDir = e.target.value; refreshOutputsOnly(); });
        }
        optRow.querySelector(`#${mirId}`).addEventListener('change', (e) => { pushHistory(); ef.mirror = e.target.checked; refreshOutputsOnly(); });
        sBody.appendChild(optRow);

        if (efKind === 'hook_tab') {
          sBody.appendChild(createSmartRuleRow({ label: t('st.ef.startS'), getRule: () => ef.sRule ?? 15, setRule: r => { ef.sRule = r; }, scope, extraVars: ['edgeLen'] }));
          sBody.appendChild(createSmartRuleRow({ label: t('st.ef.baseD'), getRule: () => ef.dRule ?? 30, setRule: r => { ef.dRule = r; }, scope, extraVars: ['edgeLen'] }));
          sBody.appendChild(createSmartRuleRow({ label: t('st.ef.hookW'), getRule: () => ef.widthRule ?? 20, setRule: r => { ef.widthRule = r; }, scope, extraVars: ['edgeLen'] }));
          sBody.appendChild(createSmartRuleRow({ label: t('st.ef.hookD'), getRule: () => ef.depthRule ?? 22, setRule: r => { ef.depthRule = r; }, scope, extraVars: ['edgeLen'] }));
          sBody.appendChild(createSmartRuleRow({ label: t('st.ef.bevel45'), getRule: () => ef.bevelRule ?? 2, setRule: r => { ef.bevelRule = r; }, scope, extraVars: ['edgeLen'] }));
          sBody.appendChild(createSmartRuleRow({ label: t('st.ef.headR'), getRule: () => ef.radiusRule ?? 7.5, setRule: r => { ef.radiusRule = r; }, scope, extraVars: ['edgeLen'] }));
        } else if (efKind === 'lock_slot') {
          sBody.appendChild(createSmartRuleRow({ label: t('st.ef.slotS'), getRule: () => ef.sRule ?? 18, setRule: r => { ef.sRule = r; }, scope, extraVars: ['edgeLen'] }));
          sBody.appendChild(createSmartRuleRow({ label: t('st.ef.slotStartD'), getRule: () => ef.dRule ?? 15, setRule: r => { ef.dRule = r; }, scope, extraVars: ['edgeLen'] }));
          sBody.appendChild(createSmartRuleRow({ label: t('st.ef.slotLen'), getRule: () => ef.spanRule ?? 25, setRule: r => { ef.spanRule = r; }, scope, extraVars: ['edgeLen'] }));
          sBody.appendChild(createSmartRuleRow({ label: t('st.ef.slotD'), getRule: () => ef.depthRule ?? 3, setRule: r => { ef.depthRule = r; }, scope, extraVars: ['edgeLen'] }));
          sBody.appendChild(createSmartRuleRow({ label: t('st.ef.mouthBevel'), getRule: () => ef.bevelRule ?? 3, setRule: r => { ef.bevelRule = r; }, scope, extraVars: ['edgeLen'] }));
          sBody.appendChild(createSmartRuleRow({ label: t('st.ef.cornerR'), getRule: () => ef.radiusRule ?? 2, setRule: r => { ef.radiusRule = r; }, scope, extraVars: ['edgeLen'] }));
        } else {
          sBody.appendChild(createSmartRuleRow({ label: t('st.ef.centerS'), getRule: () => ef.sRule ?? '0.5 * edgeLen', setRule: r => { ef.sRule = r; }, scope, extraVars: ['edgeLen'] }));
          sBody.appendChild(createSmartRuleRow({ label: t('st.ef.baseD'), getRule: () => ef.dRule ?? 20, setRule: r => { ef.dRule = r; }, scope, extraVars: ['edgeLen'] }));
          sBody.appendChild(createSmartRuleRow({ label: t('st.ef.uW'), getRule: () => ef.widthRule ?? 22, setRule: r => { ef.widthRule = r; }, scope, extraVars: ['edgeLen'] }));
          sBody.appendChild(createSmartRuleRow({ label: t('st.ef.uD'), getRule: () => ef.depthRule ?? 14, setRule: r => { ef.depthRule = r; }, scope, extraVars: ['edgeLen'] }));
          sBody.appendChild(createSmartRuleRow({ label: t('st.ef.uR'), getRule: () => ef.radiusRule ?? 11, setRule: r => { ef.radiusRule = r; }, scope, extraVars: ['edgeLen'] }));
        }

        const convBtn = document.createElement('button');
        convBtn.type = 'button';
        convBtn.className = 'st-icon-btn st-icon-btn--outlined';
        convBtn.textContent = t('st.ef.convertCustom');
        convBtn.addEventListener('click', () => {
          pushHistory();
          att.extraFolds[idx] = convertExtraFoldPresetToPath(ef);
          expandedPathStepKey = `ef:${idx}:0`;
          renderRightInspector();
          refreshOutputsOnly();
        });
        sBody.appendChild(convBtn);
      }

      sBody.appendChild(createConditionRow({
        label: t('st.common.activeIf'),
        getCond: () => ef.enabledWhen || '',
        setCond: v => {
          if (v) ef.enabledWhen = v;
          else delete ef.enabledWhen;
        },
        getScope: getEdgeScope,
        extraVars: ['edgeLen'],
        placeholder: getLang() === 'id' ? 'opsional, mis. edgeLen >= 100' : 'optional, e.g. edgeLen >= 100',
        onAfterChange: () => {
          const condTag = String(ef.enabledWhen || '').trim() ? ' [IF]' : '';
          sumBtn.textContent = `#${idx + 1} ${kindLabel} · ${layerLabel}${condBadge || condTag}`;
        }
      }));
      item.appendChild(sBody);
    }

    body.appendChild(item);
  });
}

function describeCustomStepSummary(seg, idx, scope) {
  const kind = seg.kind || 'dir';
  const rVal = round3(evalRule(seg.radius ?? 0, scope, 0));
  const rTxt = rVal > 0 ? ` · r${rVal}` : '';
  const ifTxt = String(seg.enabledWhen || '').trim() ? ' [IF]' : '';
  if (kind === 'dir') {
    const dirChar = { out: '↑', forward: '→', in: '↓', back: '←' }[seg.dir || 'out'] || '↑';
    const lenVal = round3(evalRule(seg.length ?? 20, scope, 20));
    return `#${idx + 1} ${dirChar} ${lenVal}${rTxt}${ifTxt}`;
  }
  if (kind === 'angle') {
    const angVal = round3(evalRule(seg.angle ?? 15, scope, 15));
    const spanVal = round3(evalRule(seg.span ?? seg.length ?? 20, scope, 20));
    return `#${idx + 1} ↗ ${angVal}° · ${spanVal}${rTxt}${ifTxt}`;
  }
  if (kind === 'delta') {
    const dsVal = round3(evalRule(seg.ds ?? 0, scope, 0));
    const ddVal = round3(evalRule(seg.dd ?? 0, scope, 0));
    return `#${idx + 1} Δ(${dsVal}, ${ddVal})${rTxt}${ifTxt}`;
  }
  return `#${idx + 1} Patokan ${seg.anchorRef || 'end'}${rTxt}${ifTxt}`;
}

function migrateShapeSlots(node, prevShape, nextShape, role) {
  if (!node || prevShape === nextShape) return { moved: 0, orphaned: 0 };

  const getBaseSideMap = (shape, nSides) => {
    if (shape === 'rect' || shape === 'trapezoid') {
      return { top: 'top', right: 'right', bottom: 'bottom', left: 'left' };
    }
    const n = shape === 'hexagon' ? 6 : (shape === 'octagon' ? 8 : clamp(Math.round(Number(nSides) || 6), 3, 12));
    if (n === 6) return { top: 'e0', right: 'e1', bottom: 'e3', left: 'e5' };
    if (n === 8) return { top: 'e0', right: 'e2', bottom: 'e4', left: 'e6' };
    if (n === 4) return { top: 'e0', right: 'e1', bottom: 'e2', left: 'e3' };
    if (n === 3) return { top: 'e0', right: 'e1', left: 'e2' };
    const used = new Set();
    const map = {};
    const anchors = [
      ['top', 0],
      ['right', Math.round(n / 4)],
      ['bottom', Math.round(n / 2)],
      ['left', Math.round((3 * n) / 4)]
    ];
    for (const [k, rawIdx] of anchors) {
      const idx = rawIdx % n;
      if (!used.has(idx)) {
        used.add(idx);
        map[k] = `e${idx}`;
      }
    }
    return map;
  };

  const getChildSideMap = (shape) => {
    if (shape === 'hexagon') return { left: 'e0', outer: 'e2', right: 'e4' };
    if (shape === 'octagon') return { left: 'e0', outer: 'e3', right: 'e6' };
    if (shape === 'triangle') return { left: 'left', right: 'right' };
    return { left: 'left', outer: 'outer', right: 'right' };
  };

  const getStripSideMap = (shape) => {
    if (shape === 'hexagon') return { top: 'top_l', bottom: 'bot_l' };
    if (shape === 'octagon') return { top: 'top', bottom: 'bottom' };
    if (shape === 'triangle') return { bottom: 'bottom' };
    return { top: 'top', bottom: 'bottom' };
  };

  const validKeysFor = (shape, nSides) => {
    if (role === 'base') {
      if (shape === 'rect' || shape === 'trapezoid') return new Set(['top', 'right', 'bottom', 'left']);
      const n = shape === 'hexagon' ? 6 : (shape === 'octagon' ? 8 : clamp(Math.round(Number(nSides) || 6), 3, 12));
      return new Set(Array.from({ length: n }, (_, i) => `e${i}`));
    }
    if (role === 'child') {
      if (shape === 'hexagon') return new Set(['e0', 'e1', 'e2', 'e3', 'e4']);
      if (shape === 'octagon') return new Set(['e0', 'e1', 'e2', 'e3', 'e4', 'e5', 'e6']);
      if (shape === 'triangle') return new Set(['left', 'right']);
      return new Set(['left', 'outer', 'right']);
    }
    if (shape === 'hexagon') return new Set(['left', 'right', 'top_l', 'top_r', 'bot_r', 'bot_l']);
    if (shape === 'octagon') return new Set(['left', 'right', 'top_l', 'top', 'top_r', 'bot_r', 'bottom', 'bot_l']);
    if (shape === 'triangle') return new Set(['left', 'right', 'bottom']);
    return new Set(['left', 'right', 'top', 'bottom']);
  };

  const mapFor = (shape) => {
    if (role === 'base') return getBaseSideMap(shape, node.sides);
    if (role === 'child') return getChildSideMap(shape);
    return getStripSideMap(shape);
  };

  const fromMap = mapFor(prevShape);
  const toMap = mapFor(nextShape);
  const pairs = [];
  for (const canonical of Object.keys(fromMap)) {
    const f = fromMap[canonical];
    const tKey = toMap[canonical];
    if (f && tKey && f !== tKey) pairs.push([f, tKey]);
  }

  const isPopulatedEdge = (val) => val && typeof val === 'object' && val.type && val.type !== 'none';
  const isPopulatedChild = (val) => val && typeof val === 'object' && val.enabled !== false;

  const dicts = role === 'base'
    ? [
        [node.edges, isPopulatedEdge],
        [node.children, isPopulatedChild],
        [blueprint.walls, isPopulatedChild]
      ]
    : [
        [node.edges, isPopulatedEdge],
        [node.children, isPopulatedChild]
      ];

  let moved = 0;
  let orphaned = 0;
  const targetValid = validKeysFor(nextShape, node.sides);

  for (const [dict, isPopulated] of dicts) {
    if (!dict || typeof dict !== 'object') continue;
    // Stage moves so swaps (e.g. e2 <-> e3) never collide
    const staged = [];
    for (const [fromK, toK] of pairs) {
      if (Object.prototype.hasOwnProperty.call(dict, fromK) && isPopulated(dict[fromK])) {
        if (!isPopulated(dict[toK])) {
          staged.push([fromK, toK, dict[fromK]]);
        }
      }
    }
    for (const [fromK] of staged) delete dict[fromK];
    for (const [, toK, val] of staged) {
      dict[toK] = val;
      moved++;
    }
    for (const k of Object.keys(dict)) {
      if (!targetValid.has(k) && isPopulated(dict[k])) {
        orphaned++;
      }
    }
  }

  return { moved, orphaned };
}

function renderPanelShapeControls(body, node, scope, role = 'child') {
  const shapeCard = document.createElement('div');
  shapeCard.className = 'c-sec';
  const shId = nextUid('pn-sh');
  const curShape = node.shape || 'rect';
  shapeCard.innerHTML = `
    <label for="${shId}" class="c-sec-title">${escHtml(t('st.shape.lbl'))}</label>
    <select id="${shId}" class="c-select" aria-label="${escHtml(t('st.shape.lbl'))}">
      <option value="rect" ${curShape === 'rect' ? 'selected' : ''}>${escHtml(t('st.shape.rect'))}</option>
      <option value="trapezoid" ${curShape === 'trapezoid' ? 'selected' : ''}>${escHtml(t('st.shape.trap'))}</option>
      <option value="triangle" ${curShape === 'triangle' ? 'selected' : ''}>${escHtml(t('st.shape.tri'))}</option>
      <option value="hexagon" ${curShape === 'hexagon' ? 'selected' : ''}>${escHtml(t('st.shape.hex'))}</option>
      <option value="octagon" ${curShape === 'octagon' ? 'selected' : ''}>${escHtml(t('st.shape.oct'))}</option>
    </select>
  `;
  shapeCard.querySelector(`#${shId}`).addEventListener('change', (e) => {
    pushHistory();
    const prevShape = node.shape || 'rect';
    const ns = e.target.value;
    node.shape = ns;
    if (ns === 'trapezoid') {
      if (!node.taperMode) node.taperMode = 'outer_width';
      if (node.outerWidthRule === undefined) node.outerWidthRule = { mode: 'formula', expr: '0.75 * baseLen', minExpr: '4', maxExpr: '' };
      if (node.topShiftRule === undefined) node.topShiftRule = { mode: 'fixed', value: 0 };
      if (node.angleLeftRule === undefined) node.angleLeftRule = { mode: 'fixed', value: -12 };
      if (node.angleRightRule === undefined) node.angleRightRule = { mode: 'fixed', value: -12 };
    } else if (ns === 'triangle') {
      if (node.apexOffsetRule === undefined) node.apexOffsetRule = { mode: 'fixed', value: 0 };
    } else if (ns === 'hexagon' || ns === 'octagon') {
      if (!node.propMode) node.propMode = 'regular';
      if (role === 'strip' && node.chamferRule === undefined) {
        node.chamferRule = { mode: 'formula', expr: ns === 'hexagon' ? '0.25 * H' : '0.2 * min(L, H)', minExpr: '2', maxExpr: '' };
      }
      if (role === 'strip' && ns === 'hexagon' && node.apexOffsetRule === undefined) {
        node.apexOffsetRule = { mode: 'fixed', value: 0 };
      }
    }
    const { moved, orphaned } = migrateShapeSlots(node, prevShape, ns, role);
    if (orphaned > 0) {
      showToast(getLang() === 'id'
        ? `Bentuk diubah: ${moved} sisi dipindah, ${orphaned} sisi ekstra disimpan (Ctrl+Z untuk batal).`
        : `Shape changed: ${moved} slot(s) migrated, ${orphaned} extra slot(s) retained (Ctrl+Z to undo).`);
    } else if (moved > 0) {
      showToast(getLang() === 'id'
        ? `Bentuk diubah: ${moved} flap/panel ikut dipindahkan.`
        : `Shape changed: ${moved} flap/panel slot(s) migrated.`);
    }
    ensureValidSelection();
    renderAllPanels();
  });

  if (curShape === 'trapezoid') {
    const tmId = nextUid('pn-tm');
    const taperMode = node.taperMode || 'outer_width';
    const tmSel = document.createElement('select');
    tmSel.id = tmId;
    tmSel.className = 'c-select';
    tmSel.setAttribute('aria-label', t('st.shape.taperModeAria'));
    tmSel.innerHTML = `
      <option value="outer_width" ${taperMode !== 'angles' ? 'selected' : ''}>${escHtml(t('st.shape.taperOuterW'))}</option>
      <option value="angles" ${taperMode === 'angles' ? 'selected' : ''}>${escHtml(t('st.shape.taperAngles'))}</option>
    `;
    tmSel.addEventListener('change', (e) => {
      pushHistory();
      node.taperMode = e.target.value;
      renderRightInspector();
      refreshOutputsOnly();
    });
    shapeCard.appendChild(tmSel);

    if (taperMode === 'angles') {
      shapeCard.appendChild(createSmartRuleRow({ label: t('st.shape.angLeft'), getRule: () => node.angleLeftRule ?? 0, setRule: r => { node.angleLeftRule = r; }, scope, extraVars: ['baseLen', 'edgeLen'], unit: '°' }));
      shapeCard.appendChild(createSmartRuleRow({ label: t('st.shape.angRight'), getRule: () => node.angleRightRule ?? 0, setRule: r => { node.angleRightRule = r; }, scope, extraVars: ['baseLen', 'edgeLen'], unit: '°' }));
      const hint = document.createElement('p');
      hint.className = 'c-hint';
      hint.textContent = t('st.shape.angHint');
      shapeCard.appendChild(hint);
    } else {
      shapeCard.appendChild(createSmartRuleRow({ label: t('st.shape.outerW'), getRule: () => node.outerWidthRule ?? 'baseLen', setRule: r => { node.outerWidthRule = r; }, scope, extraVars: ['baseLen', 'edgeLen'] }));
      shapeCard.appendChild(createSmartRuleRow({ label: t('st.shape.topShift'), getRule: () => node.topShiftRule ?? 0, setRule: r => { node.topShiftRule = r; }, scope, extraVars: ['baseLen', 'edgeLen'] }));
    }
  } else if (curShape === 'triangle') {
    shapeCard.appendChild(createSmartRuleRow({ label: t('st.shape.apexShift'), getRule: () => node.apexOffsetRule ?? 0, setRule: r => { node.apexOffsetRule = r; }, scope, extraVars: ['baseLen', 'edgeLen'] }));
  } else if (curShape === 'hexagon' || curShape === 'octagon') {
    if (role === 'strip') {
      shapeCard.appendChild(createSmartRuleRow({ label: t('st.shape.chamfer'), getRule: () => node.chamferRule ?? (curShape === 'hexagon' ? '0.25 * H' : '0.2 * min(L, H)'), setRule: r => { node.chamferRule = r; }, scope, extraVars: ['baseLen'] }));
      if (curShape === 'hexagon') {
        shapeCard.appendChild(createSmartRuleRow({ label: t('st.shape.apexShift'), getRule: () => node.apexOffsetRule ?? 0, setRule: r => { node.apexOffsetRule = r; }, scope, extraVars: ['baseLen'] }));
      }
    } else {
      const pmId = nextUid('pn-pm');
      const propMode = node.propMode || 'regular';
      const pmSel = document.createElement('select');
      pmSel.id = pmId;
      pmSel.className = 'c-select';
      pmSel.setAttribute('aria-label', t('st.shape.propModeAria'));
      pmSel.innerHTML = `
        <option value="regular" ${propMode !== 'custom' ? 'selected' : ''}>${escHtml(t('st.shape.propRegular'))}</option>
        <option value="custom" ${propMode === 'custom' ? 'selected' : ''}>${escHtml(t('st.shape.propCustom'))}</option>
      `;
      pmSel.addEventListener('change', (e) => {
        pushHistory();
        node.propMode = e.target.value;
        renderRightInspector();
        refreshOutputsOnly();
      });
      shapeCard.appendChild(pmSel);
    }
  }

  body.appendChild(shapeCard);
}

function renderRightInspector() {
  const titleEl = document.getElementById('inspector-title');
  const copyBtn = document.getElementById('btn-insp-copy');
  const edgeTabs = document.getElementById('insp-edge-tablist');
  const body = document.getElementById('inspector-body');
  if (!body) return;
  body.innerHTML = '';

  const scope = buildEvaluationScope(blueprint, liveValues);

  // CASE 0: SEAM FOLD
  if (selectedTarget.kind === 'seamFold' && selectedTarget.seamId) {
    if (copyBtn) copyBtn.hidden = true;
    if (edgeTabs) edgeTabs.hidden = true;

    if (!blueprint.panelFolds || typeof blueprint.panelFolds !== 'object') blueprint.panelFolds = {};
    const sid = selectedTarget.seamId;
    if (!blueprint.panelFolds[sid]) {
      blueprint.panelFolds[sid] = {
        enabled: true,
        mode: 'fold',
        offsetRule: { mode: 'fixed', value: 0 },
        startInsetRule: { mode: 'fixed', value: 0 },
        endInsetRule: { mode: 'fixed', value: 0 },
        bulgeRule: { mode: 'fixed', value: 0 }
      };
    }
    const cfg = blueprint.panelFolds[sid];
    if (titleEl) titleEl.textContent = selectedTarget.seamLabel || sid;

    const topCard = document.createElement('div');
    topCard.className = 'c-sec';
    const chkEn = nextUid('seam-en');
    const selMode = nextUid('seam-mode');
    topCard.innerHTML = `
      <label class="c-check-row" for="${chkEn}">
        <input type="checkbox" class="st-check" id="${chkEn}" ${cfg.enabled !== false ? 'checked' : ''}>
        <span>${escHtml(t('st.seam.show'))}</span>
      </label>
      <select id="${selMode}" class="c-select" aria-label="Seam mode">
        <option value="fold" ${cfg.mode !== 'cut' ? 'selected' : ''}>${escHtml(t('st.seam.fold'))}</option>
        <option value="cut" ${cfg.mode === 'cut' ? 'selected' : ''}>${escHtml(t('st.seam.cut'))}</option>
      </select>
      <button type="button" class="st-icon-btn st-icon-btn--outlined" id="btn-reset-seam">${STUDIO_ICONS.reset}<span>${escHtml(t('st.common.resetDefault'))}</span></button>
    `;
    topCard.querySelector(`#${chkEn}`).addEventListener('change', (e) => {
      pushHistory();
      cfg.enabled = e.target.checked;
      renderLeftDrawer();
      refreshOutputsOnly();
    });
    topCard.querySelector(`#${selMode}`).addEventListener('change', (e) => {
      pushHistory();
      cfg.mode = e.target.value;
      renderLeftDrawer();
      refreshOutputsOnly();
    });
    topCard.querySelector('#btn-reset-seam').addEventListener('click', () => {
      pushHistory();
      delete blueprint.panelFolds[sid];
      renderLeftDrawer();
      renderRightInspector();
      refreshOutputsOnly();
    });
    body.appendChild(topCard);

    const rulesSec = document.createElement('div');
    rulesSec.className = 'c-sec';
    rulesSec.appendChild(createSmartRuleRow({ label: t('st.seam.offset'), getRule: () => cfg.offsetRule ?? 0, setRule: r => { cfg.offsetRule = r; }, scope, extraVars: ['seamLen'] }));
    rulesSec.appendChild(createSmartRuleRow({ label: t('st.step.bulge'), getRule: () => cfg.bulgeRule ?? 0, setRule: r => { cfg.bulgeRule = r; }, scope, extraVars: ['seamLen'] }));
    rulesSec.appendChild(createSmartRuleRow({ label: t('st.ef.startInset'), getRule: () => cfg.startInsetRule ?? 0, setRule: r => { cfg.startInsetRule = r; }, scope, extraVars: ['seamLen'] }));
    rulesSec.appendChild(createSmartRuleRow({ label: t('st.ef.endInset'), getRule: () => cfg.endInsetRule ?? 0, setRule: r => { cfg.endInsetRule = r; }, scope, extraVars: ['seamLen'] }));
    body.appendChild(rulesSec);
    return;
  }

  // CASE 1: PANEL (Base, Strip Root, or Recursive Child Panel)
  if (selectedTarget.kind === 'panel') {
    if (copyBtn) copyBtn.hidden = true;
    if (edgeTabs) edgeTabs.hidden = true;
    const entry = walkBlueprintPanels(blueprint).find(p => p.id === selectedTarget.panelId);
    if (!entry) return;
    const node = entry.node;
    if (titleEl) titleEl.textContent = entry.name;

    if (entry.role === 'base') {
      const card = document.createElement('div');
      card.className = 'c-sec';
      const nId = nextUid('bs-nm');
      const shId = nextUid('bs-sh');
      const curShape = node.shape || 'rect';
      card.innerHTML = `
        <div>
          <label for="${nId}" class="c-sec-title">${escHtml(t('st.base.name'))}</label>
          <input type="text" id="${nId}" class="c-input" value="${escHtml(node.name || 'ALAS BAWAH')}">
        </div>
        <div>
          <label for="${shId}" class="c-sec-title">${escHtml(t('st.base.shape'))}</label>
          <select id="${shId}" class="c-select" aria-label="${escHtml(t('st.base.shape'))}">
            <option value="rect" ${curShape === 'rect' ? 'selected' : ''}>${escHtml(t('st.shape.rect'))}</option>
            <option value="trapezoid" ${curShape === 'trapezoid' ? 'selected' : ''}>${escHtml(t('st.addPop.shapeTrap'))}</option>
            <option value="hexagon" ${curShape === 'hexagon' ? 'selected' : ''}>${escHtml(t('st.shape.hex'))}</option>
            <option value="octagon" ${curShape === 'octagon' ? 'selected' : ''}>${escHtml(t('st.shape.oct'))}</option>
            <option value="polygon" ${curShape === 'polygon' ? 'selected' : ''}>${escHtml(t('st.shape.poly'))}</option>
          </select>
        </div>
      `;
      card.querySelector(`#${nId}`).addEventListener('input', (e) => {
        node.name = e.target.value;
        if (titleEl) titleEl.textContent = node.name;
        renderLeftDrawer();
        refreshOutputsOnly();
      });
      card.querySelector(`#${shId}`).addEventListener('change', (e) => {
        pushHistory();
        const prevShape = node.shape || 'rect';
        const ns = e.target.value;
        node.shape = ns;
        if (ns === 'trapezoid') {
          if (node.topWRule === undefined) node.topWRule = { mode: 'formula', expr: '0.75 * L', minExpr: '8', maxExpr: '' };
          if (node.topShiftRule === undefined) node.topShiftRule = { mode: 'fixed', value: 0 };
        } else if (ns === 'polygon' || ns === 'hexagon' || ns === 'octagon') {
          if (ns === 'hexagon') node.sides = 6;
          else if (ns === 'octagon') node.sides = 8;
          else if (!node.sides) node.sides = 6;
          if (!node.sizeMode) node.sizeMode = 'side';
          if (node.sideLenRule === undefined) node.sideLenRule = { mode: 'formula', expr: 'L', minExpr: '8', maxExpr: '' };
          if (node.radiusRule === undefined) node.radiusRule = { mode: 'formula', expr: '0.6 * L', minExpr: '8', maxExpr: '' };
          if (node.rotationRule === undefined) node.rotationRule = { mode: 'fixed', value: 0 };
        }
        const { moved, orphaned } = migrateShapeSlots(node, prevShape, ns, 'base');
        if (orphaned > 0) {
          showToast(getLang() === 'id'
            ? `Alas diubah: ${moved} sisi dipindah, ${orphaned} sisi ekstra disimpan (Ctrl+Z untuk batal).`
            : `Base shape changed: ${moved} slot(s) migrated, ${orphaned} extra slot(s) retained (Ctrl+Z to undo).`);
        } else if (moved > 0) {
          showToast(getLang() === 'id'
            ? `Alas diubah: ${moved} dinding/flap ikut dipindahkan.`
            : `Base shape changed: ${moved} wall/flap slot(s) migrated.`);
        }
        ensureValidSelection();
        renderAllPanels();
      });

      if (curShape === 'polygon' || curShape === 'hexagon' || curShape === 'octagon') {
        const sidesId = nextUid('bs-sides');
        const smId = nextUid('bs-sm');
        const polyGrid = document.createElement('div');
        polyGrid.style.display = 'grid';
        polyGrid.style.gridTemplateColumns = curShape === 'polygon' ? '90px minmax(0, 1fr)' : 'minmax(0, 1fr)';
        polyGrid.style.gap = '4px';
        polyGrid.innerHTML = `
          ${curShape === 'polygon' ? `<div>
            <label for="${sidesId}" class="c-sec-title">${escHtml(t('st.base.sides'))}</label>
            <input type="number" id="${sidesId}" class="c-input" min="3" max="12" step="1" value="${Math.max(3, Math.min(12, Math.round(Number(node.sides) || 6)))}">
          </div>` : ''}
          <div>
            <label for="${smId}" class="c-sec-title">${escHtml(t('st.base.sizeMode'))}</label>
            <select id="${smId}" class="c-select">
              <option value="side" ${node.sizeMode !== 'radius' ? 'selected' : ''}>${escHtml(t('st.base.sideLen'))}</option>
              <option value="radius" ${node.sizeMode === 'radius' ? 'selected' : ''}>${escHtml(t('st.base.outerRad'))}</option>
            </select>
          </div>
        `;
        polyGrid.querySelector(`#${sidesId}`)?.addEventListener('input', (e) => {
          const val = Math.round(Number(e.target.value));
          if (Number.isFinite(val) && val >= 3 && val <= 12) {
            node.sides = val;
            ensureValidSelection();
            renderLeftDrawer();
            refreshOutputsOnly();
          }
        });
        polyGrid.querySelector(`#${smId}`).addEventListener('change', (e) => {
          pushHistory();
          node.sizeMode = e.target.value;
          renderRightInspector();
          refreshOutputsOnly();
        });
        card.appendChild(polyGrid);

        if (node.sizeMode === 'radius') {
          card.appendChild(createSmartRuleRow({ label: t('st.base.radLbl'), getRule: () => node.radiusRule ?? '0.6 * L', setRule: r => { node.radiusRule = r; }, scope }));
        } else {
          card.appendChild(createSmartRuleRow({ label: t('st.base.sideLen'), getRule: () => node.sideLenRule ?? 'L', setRule: r => { node.sideLenRule = r; }, scope }));
        }
        card.appendChild(createSmartRuleRow({ label: t('st.base.rotLbl'), getRule: () => node.rotationRule ?? 0, setRule: r => { node.rotationRule = r; }, scope, unit: '°' }));
      } else {
        card.appendChild(createSmartRuleRow({ label: curShape === 'trapezoid' ? (getLang() === 'id' ? 'Lebar Bawah' : 'Bottom Width') : (getLang() === 'id' ? 'Lebar Alas' : 'Base Width'), getRule: () => node.wRule ?? 'L', setRule: r => { node.wRule = r; }, scope }));
        if (curShape === 'trapezoid') {
          card.appendChild(createSmartRuleRow({ label: t('st.base.topW'), getRule: () => node.topWRule ?? '0.75 * L', setRule: r => { node.topWRule = r; }, scope }));
          card.appendChild(createSmartRuleRow({ label: t('st.base.topShift'), getRule: () => node.topShiftRule ?? 0, setRule: r => { node.topShiftRule = r; }, scope }));
        }
        card.appendChild(createSmartRuleRow({ label: t('st.base.height'), getRule: () => node.hRule ?? 'W', setRule: r => { node.hRule = r; }, scope }));
      }
      body.appendChild(card);

      const actCard = document.createElement('div');
      actCard.className = 'c-sec';
      const addChildBtn = document.createElement('button');
      addChildBtn.type = 'button';
      addChildBtn.className = 'st-icon-btn st-icon-btn--accent';
      addChildBtn.innerHTML = `${STUDIO_ICONS.plus}<span>${escHtml(t('st.base.addWall'))}</span>`;
      addChildBtn.addEventListener('click', () => openAddPanelPopover(document.getElementById('btn-left-add') || addChildBtn));
      actCard.appendChild(addChildBtn);
      body.appendChild(actCard);
      return;
    }

    if (entry.role === 'child') {
      const card = document.createElement('div');
      card.className = 'c-sec';
      const nId = nextUid('ch-nm');
      card.innerHTML = `
        <div>
          <label for="${nId}" class="c-sec-title">${escHtml(t('st.panel.name'))}</label>
          <input type="text" id="${nId}" class="c-input" value="${escHtml(entry.name)}">
        </div>
      `;
      card.querySelector(`#${nId}`).addEventListener('input', (e) => {
        node.name = e.target.value;
        if (titleEl) titleEl.textContent = node.name;
        renderLeftDrawer();
        refreshOutputsOnly();
      });
      const chShape = node.shape || 'rect';
      const isRegPolyChild = (chShape === 'hexagon' || chShape === 'octagon') && (node.propMode || 'regular') !== 'custom';
      if (isRegPolyChild) {
        const hit = lastEvalGeom?.hitMap?.panels?.find(p => p.id === entry.id);
        let calcTxt = chShape === 'hexagon' ? 'baseLen × √3' : 'baseLen × (1 + √2)';
        if (hit && Array.isArray(hit.polygon) && hit.polygon.length >= 2) {
          const p0 = hit.polygon[0];
          const pLast = hit.polygon[hit.polygon.length - 1];
          const eLen = Math.hypot(pLast[0] - p0[0], pLast[1] - p0[1]);
          const hVal = round3(eLen * (chShape === 'hexagon' ? Math.sqrt(3) : (1 + Math.SQRT2)));
          calcTxt = `${hVal} mm  (${calcTxt})`;
        }
        const roBox = document.createElement('div');
        roBox.innerHTML = `
          <span class="c-sec-title">${escHtml(t('st.panel.height'))} <span class="k-muted">(${escHtml(t('st.insp.heightAutoReg'))})</span></span>
          <div class="c-input" aria-readonly="true" style="opacity:0.78;background:var(--panel);font-variant-numeric:tabular-nums;">${escHtml(calcTxt)}</div>
          <p class="c-hint" style="margin-top:3px;">${escHtml(t('st.insp.heightAutoRegHint'))}</p>
        `;
        card.appendChild(roBox);
      } else {
        card.appendChild(createSmartRuleRow({ label: t('st.panel.height'), getRule: () => node.depthRule ?? 'H', setRule: r => { node.depthRule = r; }, scope, extraVars: ['baseLen', 'edgeLen', 'parentEdgeLen'], onAfterChange: () => renderLeftDrawer() }));
      }
      body.appendChild(card);

      const attachCard = document.createElement('div');
      attachCard.className = 'c-sec';
      const amId = nextUid('ch-am');
      const curAttachMode = node.attachMode || 'inset';
      attachCard.innerHTML = `
        <label for="${amId}" class="c-sec-title">${escHtml(t('st.panel.attachMode'))}</label>
        <select id="${amId}" class="c-select" aria-label="${escHtml(t('st.panel.attachMode'))}">
          <option value="inset" ${curAttachMode !== 'width' ? 'selected' : ''}>${escHtml(t('st.panel.attachInset'))}</option>
          <option value="width" ${curAttachMode === 'width' ? 'selected' : ''}>${escHtml(t('st.panel.attachWidth'))}</option>
        </select>
      `;
      attachCard.querySelector(`#${amId}`).addEventListener('change', (e) => {
        pushHistory();
        node.attachMode = e.target.value;
        if (node.attachMode === 'width' && node.attachWidthRule === undefined) {
          node.attachWidthRule = { mode: 'formula', expr: 'parentEdgeLen + 2 * board', minExpr: '4', maxExpr: '' };
          node.attachAlign = node.attachAlign || 'center';
        }
        renderRightInspector();
        refreshOutputsOnly();
      });
      if (curAttachMode === 'width') {
        attachCard.appendChild(createSmartRuleRow({ label: t('st.panel.attachWidthLbl'), getRule: () => node.attachWidthRule ?? 'parentEdgeLen', setRule: r => { node.attachWidthRule = r; }, scope, extraVars: ['board', 'edgeLen', 'parentEdgeLen'] }));
        const alId = nextUid('ch-al');
        const alSel = document.createElement('select');
        alSel.id = alId;
        alSel.className = 'c-select';
        alSel.setAttribute('aria-label', t('st.panel.alignAria'));
        alSel.innerHTML = `
          <option value="center" ${(!node.attachAlign || node.attachAlign === 'center') ? 'selected' : ''}>${escHtml(t('st.panel.alignCenter'))}</option>
          <option value="start" ${node.attachAlign === 'start' ? 'selected' : ''}>${escHtml(t('st.panel.alignStart'))}</option>
          <option value="end" ${node.attachAlign === 'end' ? 'selected' : ''}>${escHtml(t('st.panel.alignEnd'))}</option>
        `;
        alSel.addEventListener('change', (e) => {
          pushHistory();
          node.attachAlign = e.target.value;
          refreshOutputsOnly();
        });
        attachCard.appendChild(alSel);
      } else {
        attachCard.appendChild(createSmartRuleRow({ label: t('st.panel.insetStart'), getRule: () => node.insetStartRule ?? 0, setRule: r => { node.insetStartRule = r; }, scope, extraVars: ['board', 'edgeLen', 'parentEdgeLen'] }));
        attachCard.appendChild(createSmartRuleRow({ label: t('st.panel.insetEnd'), getRule: () => node.insetEndRule ?? 0, setRule: r => { node.insetEndRule = r; }, scope, extraVars: ['board', 'edgeLen', 'parentEdgeLen'] }));
      }
      const wHint = document.createElement('p');
      wHint.className = 'c-hint';
      wHint.textContent = t('st.panel.widthHint');
      attachCard.appendChild(wHint);
      body.appendChild(attachCard);

      renderPanelShapeControls(body, node, scope, 'child');

      const actCard = document.createElement('div');
      actCard.className = 'c-sec';
      const addChildBtn = document.createElement('button');
      addChildBtn.type = 'button';
      addChildBtn.className = 'st-icon-btn st-icon-btn--accent';
      addChildBtn.innerHTML = `${STUDIO_ICONS.plus}<span>${escHtml(t('st.panel.addChild'))}</span>`;
      addChildBtn.addEventListener('click', () => openAddPanelPopover(document.getElementById('btn-left-add') || addChildBtn));

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'st-icon-btn st-icon-btn--outlined';
      delBtn.innerHTML = `${STUDIO_ICONS.trash}<span>${escHtml(t('st.panel.delete'))}</span>`;
      delBtn.addEventListener('click', () => {
        pushHistory();
        if (entry.parentChildrenContainer && entry.attachEdgeKey) {
          delete entry.parentChildrenContainer[entry.attachEdgeKey];
        }
        ensureValidSelection();
        renderAllPanels();
      });
      actCard.appendChild(addChildBtn);
      actCard.appendChild(delBtn);
      body.appendChild(actCard);
      return;
    }

    // Root Strip Panel
    const card = document.createElement('div');
    card.className = 'c-sec';
    const nId = nextUid('pn-nm');
    const chkHId = nextUid('pn-chkh');
    const hasCustomH = node.hRule !== undefined && node.hRule !== '' && node.hRule !== null;
    card.innerHTML = `
      <div>
        <label for="${nId}" class="c-sec-title">${escHtml(t('st.panel.name'))}</label>
        <input type="text" id="${nId}" class="c-input" value="${escHtml(node.name)}">
      </div>
    `;
    card.querySelector(`#${nId}`).addEventListener('input', (e) => {
      node.name = e.target.value;
      if (titleEl) titleEl.textContent = node.name;
      renderLeftDrawer();
      refreshOutputsOnly();
    });
    card.appendChild(createSmartRuleRow({ label: t('st.strip.baseW'), getRule: () => node.wRule, setRule: r => { node.wRule = r; }, scope, onAfterChange: () => renderLeftDrawer() }));

    const hToggle = document.createElement('label');
    hToggle.className = 'c-check-row';
    hToggle.htmlFor = chkHId;
    hToggle.innerHTML = `<input type="checkbox" class="st-check" id="${chkHId}" ${hasCustomH ? 'checked' : ''}><span>${escHtml(t('st.strip.customH'))}</span>`;
    hToggle.querySelector('input').addEventListener('change', (e) => {
      pushHistory();
      if (e.target.checked) {
        node.hRule = blueprint.stripHeightRule ? cloneDeep(blueprint.stripHeightRule) : { mode: 'formula', expr: 'H', minExpr: '', maxExpr: '' };
      } else {
        delete node.hRule;
      }
      renderRightInspector();
      refreshOutputsOnly();
    });
    card.appendChild(hToggle);
    if (hasCustomH) {
      card.appendChild(createSmartRuleRow({ label: t('st.panel.height'), getRule: () => node.hRule ?? 'H', setRule: r => { node.hRule = r; }, scope }));
    }
    card.appendChild(createSmartRuleRow({ label: t('st.strip.topInset'), getRule: () => node.topInsetRule ?? 0, setRule: r => { node.topInsetRule = r; }, scope }));
    card.appendChild(createSmartRuleRow({ label: t('st.strip.bottomInset'), getRule: () => node.bottomInsetRule ?? 0, setRule: r => { node.bottomInsetRule = r; }, scope }));
    body.appendChild(card);

    renderPanelShapeControls(body, node, scope, 'strip');

    const actCard = document.createElement('div');
    actCard.className = 'c-sec';
    const addChildBtn = document.createElement('button');
    addChildBtn.type = 'button';
    addChildBtn.className = 'st-icon-btn st-icon-btn--accent';
    addChildBtn.innerHTML = `${STUDIO_ICONS.plus}<span>${escHtml(t('st.strip.addChild'))}</span>`;
    addChildBtn.addEventListener('click', () => openAddPanelPopover(document.getElementById('btn-left-add') || addChildBtn));
    actCard.appendChild(addChildBtn);
    body.appendChild(actCard);
    return;
  }

  // CASE 2: INTERNAL CUTOUT / LINE
  if (selectedTarget.kind === 'cutout') {
    if (copyBtn) copyBtn.hidden = true;
    if (edgeTabs) edgeTabs.hidden = true;
    const item = (blueprint.cutouts || []).find(c => c.id === selectedTarget.cutoutId);
    if (!item) return;
    if (titleEl) titleEl.textContent = item.name || t('st.cutout.defaultName');

    const allPanelOpts = walkBlueprintPanels(blueprint).map(p => ({ id: p.id, name: p.name }));

    const cfg = document.createElement('div');
    cfg.className = 'c-sec';
    const nmId = nextUid('c-nm');
    const pnId = nextUid('c-pn');
    const shId = nextUid('c-sh');
    const lyId = nextUid('c-ly');
    const axId = nextUid('c-ax');
    const ayId = nextUid('c-ay');

    cfg.innerHTML = `
      <input type="text" id="${nmId}" class="c-input" value="${escHtml(item.name || '')}" aria-label="Nama elemen">
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;">
        <select id="${pnId}" class="c-select" aria-label="Panel target">
          ${allPanelOpts.map(p => `<option value="${escHtml(p.id)}" ${item.panelId === p.id ? 'selected' : ''}>${escHtml(p.name)}</option>`).join('')}
        </select>
        <select id="${lyId}" class="c-select" aria-label="Layer">
          <option value="cut" ${item.layer !== 'fold' ? 'selected' : ''}>${escHtml(t('st.ef.layerCut'))}</option>
          <option value="fold" ${item.layer === 'fold' ? 'selected' : ''}>${escHtml(t('st.ef.layerFold'))}</option>
        </select>
      </div>
      <select id="${shId}" class="c-select" aria-label="Shape">
        <option value="line" ${item.shape === 'line' ? 'selected' : ''}>${escHtml(t('st.cutout.shapeLine'))}</option>
        <option value="path" ${item.shape === 'path' ? 'selected' : ''}>${escHtml(t('st.ef.kindPath'))}</option>
        <option value="polyline" ${item.shape === 'polyline' ? 'selected' : ''}>${escHtml(t('st.ef.kindPoly'))}</option>
        <option value="hook_tab" ${item.shape === 'hook_tab' ? 'selected' : ''}>${escHtml(t('st.ef.kindHook'))}</option>
        <option value="lock_slot" ${item.shape === 'lock_slot' ? 'selected' : ''}>${escHtml(t('st.ef.kindSlot'))}</option>
        <option value="u_cut" ${item.shape === 'u_cut' ? 'selected' : ''}>${escHtml(t('st.ef.kindUCut'))}</option>
        <option value="rect" ${item.shape === 'rect' ? 'selected' : ''}>${escHtml(t('st.cutout.shapeRect'))}</option>
        <option value="circle" ${item.shape === 'circle' ? 'selected' : ''}>${escHtml(t('st.cutout.shapeCircle'))}</option>
        <option value="stadium" ${item.shape === 'stadium' ? 'selected' : ''}>${escHtml(t('st.cutout.shapeStadium'))}</option>
      </select>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;">
        <select id="${axId}" class="c-select" aria-label="Anchor X">
          <option value="left" ${item.anchorX === 'left' ? 'selected' : ''}>${escHtml(t('st.cutout.xLeft'))}</option>
          <option value="center" ${(!item.anchorX || item.anchorX === 'center') ? 'selected' : ''}>${escHtml(t('st.cutout.xCenter'))}</option>
          <option value="right" ${item.anchorX === 'right' ? 'selected' : ''}>${escHtml(t('st.cutout.xRight'))}</option>
        </select>
        <select id="${ayId}" class="c-select" aria-label="Anchor Y">
          <option value="top" ${item.anchorY === 'top' ? 'selected' : ''}>${escHtml(t('st.cutout.yTop'))}</option>
          <option value="center" ${(!item.anchorY || item.anchorY === 'center') ? 'selected' : ''}>${escHtml(t('st.cutout.yCenter'))}</option>
          <option value="bottom" ${item.anchorY === 'bottom' ? 'selected' : ''}>${escHtml(t('st.cutout.yBottom'))}</option>
        </select>
      </div>
    `;
    cfg.querySelector(`#${nmId}`).addEventListener('input', (e) => {
      item.name = e.target.value;
      if (titleEl) titleEl.textContent = item.name;
      renderLeftDrawer();
    });
    cfg.querySelector(`#${pnId}`).addEventListener('change', (e) => { item.panelId = e.target.value; refreshOutputsOnly(); });
    cfg.querySelector(`#${lyId}`).addEventListener('change', (e) => { item.layer = e.target.value; refreshOutputsOnly(); });
    cfg.querySelector(`#${shId}`).addEventListener('change', (e) => {
      pushHistory();
      const ns = e.target.value;
      item.shape = ns;
      if (ns === 'path' && !Array.isArray(item.segments)) {
        item.segments = [
          { kind: 'dir', dir: 'in', length: { mode: 'fixed', value: 14 }, radius: { mode: 'fixed', value: 4 }, bulge: { mode: 'fixed', value: 0 } },
          { kind: 'dir', dir: 'forward', length: { mode: 'fixed', value: 24 }, radius: { mode: 'fixed', value: 4 }, bulge: { mode: 'fixed', value: 0 } },
          { kind: 'dir', dir: 'out', length: { mode: 'fixed', value: 14 }, radius: { mode: 'fixed', value: 0 }, bulge: { mode: 'fixed', value: 0 } }
        ];
      } else if (ns === 'polyline' && !Array.isArray(item.points)) {
        item.points = [
          { xRule: { mode: 'fixed', value: -12 }, yRule: { mode: 'fixed', value: 0 }, rRule: { mode: 'fixed', value: 0 } },
          { xRule: { mode: 'fixed', value: -12 }, yRule: { mode: 'fixed', value: 14 }, rRule: { mode: 'fixed', value: 5 } },
          { xRule: { mode: 'fixed', value: 12 }, yRule: { mode: 'fixed', value: 14 }, rRule: { mode: 'fixed', value: 5 } },
          { xRule: { mode: 'fixed', value: 12 }, yRule: { mode: 'fixed', value: 0 }, rRule: { mode: 'fixed', value: 0 } }
        ];
      }
      renderRightInspector();
      refreshOutputsOnly();
    });
    cfg.querySelector(`#${axId}`).addEventListener('change', (e) => { item.anchorX = e.target.value; refreshOutputsOnly(); });
    cfg.querySelector(`#${ayId}`).addEventListener('change', (e) => { item.anchorY = e.target.value; refreshOutputsOnly(); });
    body.appendChild(cfg);

    const dimSec = document.createElement('div');
    dimSec.className = 'c-sec';
    dimSec.appendChild(createSmartRuleRow({ label: t('st.cutout.offX'), getRule: () => item.offsetXRule ?? 0, setRule: r => { item.offsetXRule = r; }, scope, extraVars: ['panelW', 'panelH'] }));
    dimSec.appendChild(createSmartRuleRow({ label: t('st.cutout.offY'), getRule: () => item.offsetYRule ?? 0, setRule: r => { item.offsetYRule = r; }, scope, extraVars: ['panelW', 'panelH'] }));

    if (item.shape === 'line') {
      const lmId = nextUid('c-lm');
      const lmSel = document.createElement('select');
      lmSel.id = lmId;
      lmSel.className = 'c-select';
      lmSel.innerHTML = `
        <option value="angle" ${item.lineMode !== 'delta' ? 'selected' : ''}>${escHtml(t('st.cutout.lineAngle'))}</option>
        <option value="delta" ${item.lineMode === 'delta' ? 'selected' : ''}>${escHtml(t('st.cutout.lineDelta'))}</option>
      `;
      lmSel.addEventListener('change', (e) => { pushHistory(); item.lineMode = e.target.value; renderRightInspector(); refreshOutputsOnly(); });
      dimSec.appendChild(lmSel);

      if (item.lineMode === 'delta') {
        dimSec.appendChild(createSmartRuleRow({ label: 'ΔX', getRule: () => item.dxRule ?? 25, setRule: r => { item.dxRule = r; }, scope, extraVars: ['panelW', 'panelH'] }));
        dimSec.appendChild(createSmartRuleRow({ label: 'ΔY', getRule: () => item.dyRule ?? 0, setRule: r => { item.dyRule = r; }, scope, extraVars: ['panelW', 'panelH'] }));
      } else {
        dimSec.appendChild(createSmartRuleRow({ label: t('st.step.length'), getRule: () => item.lengthRule ?? 30, setRule: r => { item.lengthRule = r; }, scope, extraVars: ['panelW', 'panelH'] }));
        dimSec.appendChild(createSmartRuleRow({ label: t('st.step.angle'), getRule: () => item.angleRule ?? 0, setRule: r => { item.angleRule = r; }, scope, extraVars: ['panelW', 'panelH'], unit: '°' }));
      }
      dimSec.appendChild(createSmartRuleRow({ label: t('st.step.bulge'), getRule: () => item.bulgeRule ?? 0, setRule: r => { item.bulgeRule = r; }, scope, extraVars: ['panelW', 'panelH'] }));
    } else if (item.shape === 'path') {
      const clsId = nextUid('c-cls');
      const mirId = nextUid('c-mir');
      const chkRow = document.createElement('div');
      chkRow.style.display = 'flex';
      chkRow.style.gap = '12px';
      chkRow.innerHTML = `
        <label class="c-check-row" for="${clsId}">
          <input type="checkbox" class="st-check" id="${clsId}" ${item.close ? 'checked' : ''}>
          <span>${escHtml(t('st.common.closePath'))}</span>
        </label>
        <label class="c-check-row" for="${mirId}">
          <input type="checkbox" class="st-check" id="${mirId}" ${item.mirrorX ? 'checked' : ''}>
          <span>${escHtml(t('st.common.mirrorLR'))}</span>
        </label>
      `;
      chkRow.querySelector(`#${clsId}`).addEventListener('change', (e) => { pushHistory(); item.close = e.target.checked; refreshOutputsOnly(); });
      chkRow.querySelector(`#${mirId}`).addEventListener('change', (e) => { pushHistory(); item.mirrorX = e.target.checked; refreshOutputsOnly(); });
      dimSec.appendChild(chkRow);
      if (item.close) {
        dimSec.appendChild(createSmartRuleRow({ label: t('st.ef.startR'), getRule: () => item.startRadiusRule ?? 0, setRule: r => { item.startRadiusRule = r; }, scope, extraVars: ['panelW', 'panelH'] }));
      }
      if (!Array.isArray(item.segments)) item.segments = [];
      renderCustomPathStepsEditor({
        container: dimSec,
        segments: item.segments,
        scope,
        extraVars: ['panelW', 'panelH'],
        allowAnchor: false,
        axisBUp: false,
        keyPrefix: `cut:${item.id}`
      });
    } else if (item.shape === 'polyline') {
      const clsId = nextUid('c-pcls');
      const mirId = nextUid('c-pmir');
      const chkRow = document.createElement('div');
      chkRow.style.display = 'flex';
      chkRow.style.gap = '12px';
      chkRow.innerHTML = `
        <label class="c-check-row" for="${clsId}">
          <input type="checkbox" class="st-check" id="${clsId}" ${item.close ? 'checked' : ''}>
          <span>${escHtml(t('st.common.closePath'))}</span>
        </label>
        <label class="c-check-row" for="${mirId}">
          <input type="checkbox" class="st-check" id="${mirId}" ${item.mirrorX ? 'checked' : ''}>
          <span>${escHtml(t('st.common.mirrorLR'))}</span>
        </label>
      `;
      chkRow.querySelector(`#${clsId}`).addEventListener('change', (e) => { pushHistory(); item.close = e.target.checked; refreshOutputsOnly(); });
      chkRow.querySelector(`#${mirId}`).addEventListener('change', (e) => { pushHistory(); item.mirrorX = e.target.checked; refreshOutputsOnly(); });
      dimSec.appendChild(chkRow);
      if (!Array.isArray(item.points)) item.points = [];
      renderPolylinePointsEditor({
        container: dimSec,
        points: item.points,
        scope,
        extraVars: ['panelW', 'panelH'],
        xKey: 'xRule',
        yKey: 'yRule',
        xLabel: 'X',
        yLabel: 'Y'
      });
    } else if (item.shape === 'hook_tab' || item.shape === 'lock_slot' || item.shape === 'u_cut') {
      const orId = nextUid('c-or');
      const mirId = nextUid('c-pmir');
      const curOrient = item.orient || (item.shape === 'lock_slot' ? 'left' : 'down');
      const optRow = document.createElement('div');
      optRow.style.display = 'flex';
      optRow.style.alignItems = 'center';
      optRow.style.justifyContent = 'space-between';
      optRow.style.gap = '6px';
      optRow.innerHTML = `
        <select id="${orId}" class="c-select" style="flex:1;" aria-label="Orientation">
          <option value="down" ${curOrient === 'down' ? 'selected' : ''}>${escHtml(t('st.cutout.orientDown'))}</option>
          <option value="up" ${curOrient === 'up' ? 'selected' : ''}>${escHtml(t('st.cutout.orientUp'))}</option>
          <option value="left" ${curOrient === 'left' ? 'selected' : ''}>${escHtml(t('st.cutout.orientLeft'))}</option>
          <option value="right" ${curOrient === 'right' ? 'selected' : ''}>${escHtml(t('st.cutout.orientRight'))}</option>
        </select>
        <label class="c-check-row" for="${mirId}">
          <input type="checkbox" class="st-check" id="${mirId}" ${item.mirrorX ? 'checked' : ''}>
          <span>${escHtml(t('st.common.mirrorX'))}</span>
        </label>
      `;
      optRow.querySelector(`#${orId}`).addEventListener('change', (e) => { pushHistory(); item.orient = e.target.value; refreshOutputsOnly(); });
      optRow.querySelector(`#${mirId}`).addEventListener('change', (e) => { pushHistory(); item.mirrorX = e.target.checked; refreshOutputsOnly(); });
      dimSec.appendChild(optRow);

      if (item.shape === 'hook_tab') {
        dimSec.appendChild(createSmartRuleRow({ label: t('st.ef.hookW'), getRule: () => item.widthRule ?? 20, setRule: r => { item.widthRule = r; }, scope, extraVars: ['panelW', 'panelH'] }));
        dimSec.appendChild(createSmartRuleRow({ label: t('st.ef.hookD'), getRule: () => item.depthRule ?? 22, setRule: r => { item.depthRule = r; }, scope, extraVars: ['panelW', 'panelH'] }));
        dimSec.appendChild(createSmartRuleRow({ label: t('st.ef.bevel45'), getRule: () => item.bevelRule ?? 2, setRule: r => { item.bevelRule = r; }, scope, extraVars: ['panelW', 'panelH'] }));
        dimSec.appendChild(createSmartRuleRow({ label: t('st.ef.headR'), getRule: () => item.radiusRule ?? 7.5, setRule: r => { item.radiusRule = r; }, scope, extraVars: ['panelW', 'panelH'] }));
      } else if (item.shape === 'lock_slot') {
        dimSec.appendChild(createSmartRuleRow({ label: t('st.ef.slotLen'), getRule: () => item.spanRule ?? 25, setRule: r => { item.spanRule = r; }, scope, extraVars: ['panelW', 'panelH'] }));
        dimSec.appendChild(createSmartRuleRow({ label: t('st.ef.slotD'), getRule: () => item.depthRule ?? 3, setRule: r => { item.depthRule = r; }, scope, extraVars: ['panelW', 'panelH'] }));
        dimSec.appendChild(createSmartRuleRow({ label: t('st.ef.mouthBevel'), getRule: () => item.bevelRule ?? 3, setRule: r => { item.bevelRule = r; }, scope, extraVars: ['panelW', 'panelH'] }));
        dimSec.appendChild(createSmartRuleRow({ label: t('st.ef.cornerR'), getRule: () => item.radiusRule ?? 2, setRule: r => { item.radiusRule = r; }, scope, extraVars: ['panelW', 'panelH'] }));
      } else {
        dimSec.appendChild(createSmartRuleRow({ label: t('st.ef.uW'), getRule: () => item.widthRule ?? 22, setRule: r => { item.widthRule = r; }, scope, extraVars: ['panelW', 'panelH'] }));
        dimSec.appendChild(createSmartRuleRow({ label: t('st.ef.uD'), getRule: () => item.depthRule ?? 14, setRule: r => { item.depthRule = r; }, scope, extraVars: ['panelW', 'panelH'] }));
        dimSec.appendChild(createSmartRuleRow({ label: t('st.ef.uR'), getRule: () => item.radiusRule ?? 11, setRule: r => { item.radiusRule = r; }, scope, extraVars: ['panelW', 'panelH'] }));
      }

      const convBtn = document.createElement('button');
      convBtn.type = 'button';
      convBtn.className = 'st-icon-btn st-icon-btn--outlined';
      convBtn.textContent = t('st.ef.convertCustom');
      convBtn.addEventListener('click', () => {
        pushHistory();
        const cIdx = (blueprint.cutouts || []).findIndex(c => c.id === item.id);
        if (cIdx >= 0) {
          blueprint.cutouts[cIdx] = convertCutoutPresetToPath(item);
          expandedPathStepKey = `cut:${item.id}:0`;
          renderRightInspector();
          refreshOutputsOnly();
        }
      });
      dimSec.appendChild(convBtn);
    } else if (item.shape === 'circle') {
      dimSec.appendChild(createSmartRuleRow({ label: t('st.cutout.dia'), getRule: () => item.diameterRule ?? 16, setRule: r => { item.diameterRule = r; }, scope }));
    } else {
      dimSec.appendChild(createSmartRuleRow({ label: t('st.cutout.w'), getRule: () => item.wRule ?? 40, setRule: r => { item.wRule = r; }, scope, extraVars: ['panelW', 'panelH'] }));
      dimSec.appendChild(createSmartRuleRow({ label: t('st.cutout.h'), getRule: () => item.hRule ?? 25, setRule: r => { item.hRule = r; }, scope, extraVars: ['panelW', 'panelH'] }));
      if (item.shape === 'rect') {
        dimSec.appendChild(createSmartRuleRow({ label: t('st.pts.radius'), getRule: () => item.radiusRule ?? 3, setRule: r => { item.radiusRule = r; }, scope }));
      }
    }
    const getCutoutScope = () => ({ ...buildEvaluationScope(blueprint, liveValues), ...getPanelLiveDims(item.panelId) });
    dimSec.appendChild(createConditionRow({
      label: t('st.common.activeIf'),
      getCond: () => item.enabledWhen || '',
      setCond: v => {
        if (v) item.enabledWhen = v;
        else delete item.enabledWhen;
      },
      getScope: getCutoutScope,
      extraVars: ['panelW', 'panelH'],
      placeholder: getLang() === 'id' ? 'opsional, mis. L >= 120' : 'optional, e.g. L >= 120'
    }));
    body.appendChild(dimSec);
    return;
  }

  // CASE 3: EDGE / FLAP (With Garis Potong vs Garis Lipat Sub-Tabs)
  const allEdges = listAllEditableEdges();
  const targetEdge = allEdges.find(e => e.panelId === selectedTarget.panelId && e.edgeKey === selectedTarget.edgeKey) || allEdges[0];
  if (!targetEdge) return;

  if (!targetEdge.ownerEdges[targetEdge.edgeKey]) {
    targetEdge.ownerEdges[targetEdge.edgeKey] = { type: 'none' };
  }
  const baseAtt = targetEdge.ownerEdges[targetEdge.edgeKey];
  if (selectedEdgeBranch.panelId !== targetEdge.panelId || selectedEdgeBranch.edgeKey !== targetEdge.edgeKey) {
    selectedEdgeBranch = { panelId: targetEdge.panelId, edgeKey: targetEdge.edgeKey, caseId: null };
  }
  const casesList = Array.isArray(baseAtt.cases) ? baseAtt.cases : [];
  if (selectedEdgeBranch.caseId && !casesList.some((c, idx) => (c.id || `case_${idx}`) === selectedEdgeBranch.caseId)) {
    selectedEdgeBranch.caseId = null;
  }

  const getEdgeScope = () => ({
    ...buildEvaluationScope(blueprint, liveValues),
    edgeLen: getEdgeLiveLen(targetEdge.panelId, targetEdge.edgeKey)
  });
  const edgeScope = getEdgeScope();
  const activeCase = selectedEdgeBranch.caseId
    ? casesList.find((c, idx) => (c.id || `case_${idx}`) === selectedEdgeBranch.caseId) || null
    : null;
  const att = activeCase ? activeCase.edge : baseAtt;

  if (titleEl) titleEl.textContent = `${targetEdge.panelName} · ${getSideLabel(targetEdge.edgeKey)}`;
  if (copyBtn) {
    copyBtn.hidden = false;
    copyBtn.onclick = () => openCopyEdgeModal(targetEdge);
  }
  if (edgeTabs) edgeTabs.hidden = false;

  // Conditional Branch Switcher (IF / ELSE)
  const branchCard = document.createElement('div');
  branchCard.className = 'c-sec';
  const branchHead = document.createElement('div');
  branchHead.className = 'c-sec-head';
  branchHead.innerHTML = `<span class="c-sec-title">${escHtml(t('st.branch.head'))}</span>`;
  const addBranchBtn = document.createElement('button');
  addBranchBtn.type = 'button';
  addBranchBtn.className = 'st-icon-btn st-icon-btn--outlined';
  addBranchBtn.style.minBlockSize = '22px';
  addBranchBtn.innerHTML = `${STUDIO_ICONS.plus}<span>${escHtml(t('st.branch.add'))}</span>`;
  addBranchBtn.addEventListener('click', () => {
    pushHistory();
    if (!Array.isArray(baseAtt.cases)) baseAtt.cases = [];
    const newCase = {
      id: nextUid('case'),
      name: t('st.branch.defaultName', { idx: baseAtt.cases.length + 1 }),
      when: 'edgeLen >= 100',
      edge: cloneEdgeWithoutCases(baseAtt)
    };
    baseAtt.cases.push(newCase);
    selectedEdgeBranch = { panelId: targetEdge.panelId, edgeKey: targetEdge.edgeKey, caseId: newCase.id };
    expandedStepIdx = 0;
    renderLeftDrawer();
    renderRightInspector();
    refreshOutputsOnly();
  });
  branchHead.appendChild(addBranchBtn);
  branchCard.appendChild(branchHead);

  if (casesList.length > 0) {
    const bList = document.createElement('div');
    bList.className = 'branch-list';

    casesList.forEach((cItem, cIdx) => {
      const cId = cItem.id || `case_${cIdx}`;
      if (!cItem.id) cItem.id = cId;
      const isEditing = selectedEdgeBranch.caseId === cId;

      const row = document.createElement('div');
      row.className = `branch-row ${isEditing ? 'is-editing' : ''}`;

      const selBtn = document.createElement('button');
      selBtn.type = 'button';
      selBtn.className = 'branch-select-btn';
      selBtn.innerHTML = `
        <span class="branch-tag">IF</span>
        <span class="branch-select-text">
          <span class="branch-name">${escHtml(cItem.name || t('st.branch.defaultName', { idx: cIdx + 1 }))}</span>
          <span class="branch-cond">${escHtml(cItem.when || t('st.common.empty'))}</span>
        </span>
      `;
      selBtn.addEventListener('click', () => {
        selectedEdgeBranch = { panelId: targetEdge.panelId, edgeKey: targetEdge.edgeKey, caseId: cId };
        expandedStepIdx = 0;
        renderRightInspector();
      });

      const liveSpan = document.createElement('span');
      liveSpan.className = 'branch-live';
      liveSpan.dataset.role = 'live-eval';
      liveSpan._refreshLive = () => {
        const res = resolveEdgeAttachment(baseAtt, getEdgeScope());
        const activeNow = res.matchedCaseId === cId;
        liveSpan.textContent = activeNow ? t('st.common.active') : '—';
        liveSpan.classList.toggle('is-active', activeNow);
      };
      liveSpan._refreshLive();

      const upB = document.createElement('button');
      upB.type = 'button';
      upB.className = 'st-icon-btn';
      upB.style.minInlineSize = '20px';
      upB.style.minBlockSize = '20px';
      upB.style.padding = '0';
      upB.setAttribute('aria-disabled', String(cIdx === 0));
      upB.title = t('st.common.up');
      upB.innerHTML = STUDIO_ICONS.moveUp;
      upB.addEventListener('click', () => {
        if (cIdx === 0) return;
        pushHistory();
        [baseAtt.cases[cIdx - 1], baseAtt.cases[cIdx]] = [baseAtt.cases[cIdx], baseAtt.cases[cIdx - 1]];
        renderRightInspector();
        refreshOutputsOnly();
      });

      const dnB = document.createElement('button');
      dnB.type = 'button';
      dnB.className = 'st-icon-btn';
      dnB.style.minInlineSize = '20px';
      dnB.style.minBlockSize = '20px';
      dnB.style.padding = '0';
      dnB.setAttribute('aria-disabled', String(cIdx === casesList.length - 1));
      dnB.title = t('st.common.down');
      dnB.innerHTML = STUDIO_ICONS.moveDown;
      dnB.addEventListener('click', () => {
        if (cIdx === casesList.length - 1) return;
        pushHistory();
        [baseAtt.cases[cIdx + 1], baseAtt.cases[cIdx]] = [baseAtt.cases[cIdx], baseAtt.cases[cIdx + 1]];
        renderRightInspector();
        refreshOutputsOnly();
      });

      const delB = document.createElement('button');
      delB.type = 'button';
      delB.className = 'st-icon-btn';
      delB.style.minInlineSize = '20px';
      delB.style.minBlockSize = '20px';
      delB.style.padding = '0';
      delB.title = t('st.branch.delTitle');
      delB.innerHTML = STUDIO_ICONS.trash;
      delB.addEventListener('click', () => {
        pushHistory();
        baseAtt.cases.splice(cIdx, 1);
        if (baseAtt.cases.length === 0) delete baseAtt.cases;
        if (selectedEdgeBranch.caseId === cId) {
          selectedEdgeBranch.caseId = null;
        }
        renderLeftDrawer();
        renderRightInspector();
        refreshOutputsOnly();
      });

      row.appendChild(selBtn);
      row.appendChild(liveSpan);
      row.appendChild(upB);
      row.appendChild(dnB);
      row.appendChild(delB);
      bList.appendChild(row);
    });

    // ELSE (Default) row
    const elseRow = document.createElement('div');
    elseRow.className = `branch-row ${!activeCase ? 'is-editing' : ''}`;
    const elseBtn = document.createElement('button');
    elseBtn.type = 'button';
    elseBtn.className = 'branch-select-btn';
    elseBtn.innerHTML = `
      <span class="branch-tag">ELSE</span>
      <span class="branch-select-text">
        <span class="branch-name">${escHtml(t('st.branch.elseName'))}</span>
        <span class="branch-cond">${escHtml(getEdgeTypeShort(baseAtt.type || 'none'))}</span>
      </span>
    `;
    elseBtn.addEventListener('click', () => {
      selectedEdgeBranch = { panelId: targetEdge.panelId, edgeKey: targetEdge.edgeKey, caseId: null };
      expandedStepIdx = 0;
      renderRightInspector();
    });

    const elseLive = document.createElement('span');
    elseLive.className = 'branch-live';
    elseLive.dataset.role = 'live-eval';
    elseLive._refreshLive = () => {
      const res = resolveEdgeAttachment(baseAtt, getEdgeScope());
      const activeNow = res.matchedCaseId === null && !res.disabled;
      elseLive.textContent = activeNow ? t('st.common.active') : '—';
      elseLive.classList.toggle('is-active', activeNow);
    };
    elseLive._refreshLive();

    elseRow.appendChild(elseBtn);
    elseRow.appendChild(elseLive);
    bList.appendChild(elseRow);
    branchCard.appendChild(bList);

    if (activeCase) {
      const cNameId = nextUid('case-nm');
      const nameRow = document.createElement('div');
      nameRow.className = 'cond-row';
      nameRow.innerHTML = `
        <label for="${cNameId}" class="smart-lbl">${escHtml(t('st.branch.nameLbl'))}</label>
        <input type="text" id="${cNameId}" class="c-input" value="${escHtml(activeCase.name || '')}" placeholder="e.g. 2 Hooks (Large)">
      `;
      nameRow.querySelector('input').addEventListener('input', (e) => {
        activeCase.name = e.target.value;
        const editingBtn = branchCard.querySelector('.branch-row.is-editing .branch-name');
        if (editingBtn) editingBtn.textContent = activeCase.name || t('st.branch.nameDefault');
      });
      branchCard.appendChild(nameRow);

      branchCard.appendChild(createConditionRow({
        label: t('st.branch.whenLbl'),
        getCond: () => activeCase.when ?? '',
        setCond: v => {
          activeCase.when = v;
          const editingCond = branchCard.querySelector('.branch-row.is-editing .branch-cond');
          if (editingCond) editingCond.textContent = v || t('st.common.empty');
        },
        getScope: getEdgeScope,
        extraVars: ['edgeLen'],
        placeholder: 'e.g. edgeLen >= 100'
      }));
    }
  } else {
    const bHint = document.createElement('p');
    bHint.className = 'c-hint';
    bHint.textContent = t('st.branch.hint');
    branchCard.appendChild(bHint);
  }
  body.appendChild(branchCard);

  // Mode Selector always visible at top of active branch
  const modeCard = document.createElement('div');
  modeCard.className = 'c-sec';
  const modeId = nextUid('ed-mode');
  modeCard.innerHTML = `
    <select id="${modeId}" class="c-select" aria-label="Edge mode">
      <option value="none" ${(!att.type || att.type === 'none') ? 'selected' : ''}>${escHtml(t('st.edgeOpt.none'))}</option>
      <option value="custom" ${att.type === 'custom' ? 'selected' : ''}>${escHtml(t('st.edgeOpt.custom'))}</option>
      <option value="arch_flap" ${att.type === 'arch_flap' ? 'selected' : ''}>${escHtml(t('st.edgeOpt.arch_flap'))}</option>
      <option value="tuck_end" ${att.type === 'tuck_end' ? 'selected' : ''}>${escHtml(t('st.edgeOpt.tuck_end'))}</option>
      <option value="dust_stepped" ${att.type === 'dust_stepped' ? 'selected' : ''}>${escHtml(t('st.edgeOpt.dust_stepped'))}</option>
      <option value="dust_tapered" ${att.type === 'dust_tapered' ? 'selected' : ''}>${escHtml(t('st.edgeOpt.dust_tapered'))}</option>
      <option value="glue" ${att.type === 'glue' ? 'selected' : ''}>${escHtml(t('st.edgeOpt.glue'))}</option>
      <option value="rect_flap" ${att.type === 'rect_flap' ? 'selected' : ''}>${escHtml(t('st.edgeOpt.rect_flap'))}</option>
    </select>
  `;
  modeCard.querySelector(`#${modeId}`).addEventListener('change', (e) => {
    pushHistory();
    const nt = e.target.value;
    let nextAtt = { type: nt };
    if (nt === 'custom') {
      nextAtt = {
        type: 'custom',
        hasCrease: true,
        mirror: true,
        startInset: { mode: 'fixed', value: 0 },
        endInset: { mode: 'fixed', value: 0 },
        segments: [
          {
            kind: 'angle',
            angleRef: 'normal',
            driveBy: 'out',
            dirOut: 'out',
            dirAlong: 'forward',
            angle: { mode: 'fixed', value: 14 },
            span: { mode: 'formula', expr: '0.5 * W', minExpr: '12', maxExpr: '0.5 * L' },
            radius: { mode: 'fixed', value: 5 }
          }
        ]
      };
      expandedStepIdx = 0;
    } else if (nt === 'arch_flap') {
      nextAtt = {
        type: 'arch_flap',
        heightRule: normalizeRule('0.5 * H'),
        insetRule: normalizeRule(0),
        hasCrease: true,
        creaseBulgeRule: normalizeRule('-0.5 * H')
      };
    } else if (nt === 'tuck_end') {
      nextAtt = {
        type: 'tuck_end',
        lidDepthRule: normalizeRule('W - 0.75'),
        tongueDepthRule: normalizeRule(16),
        tongueRadiusRule: normalizeRule(8),
        boardClearanceRule: normalizeRule('board'),
        hasLockSlits: true,
        slitLenRule: normalizeRule(8),
        hasThumbNotch: false,
        notchRadiusRule: normalizeRule(8)
      };
    } else if (nt === 'dust_stepped') {
      nextAtt = {
        type: 'dust_stepped',
        orientation: 'left_inner',
        heightRule: { mode: 'formula', expr: '0.5 * W + 7.5', minExpr: '10', maxExpr: '0.5 * L' },
        stepRule: normalizeRule(6),
        bevelRule: normalizeRule(3),
        slopeAngleRule: normalizeRule(77),
        cornerRadiusRule: normalizeRule(6),
        insetRule: normalizeRule(0.3),
        notchRule: normalizeRule(3.5)
      };
    } else if (nt === 'dust_tapered') {
      nextAtt = {
        type: 'dust_tapered',
        orientation: 'symmetric',
        heightRule: { mode: 'formula', expr: '0.5 * W', minExpr: '10', maxExpr: '0.5 * L' },
        angleRule: normalizeRule(13),
        notchRule: normalizeRule(3.4),
        insetRule: normalizeRule(0.25),
        cornerRadiusRule: normalizeRule(3)
      };
    } else if (nt === 'glue') {
      nextAtt = {
        type: 'glue',
        widthRule: normalizeRule(15),
        angleRule: normalizeRule(15),
        cornerRadiusRule: normalizeRule(0),
        insetRule: normalizeRule(0)
      };
    } else if (nt === 'rect_flap') {
      nextAtt = {
        type: 'rect_flap',
        heightRule: normalizeRule(25),
        taperAngleRule: normalizeRule(0),
        cornerRadiusRule: normalizeRule(2),
        insetRule: normalizeRule(0)
      };
    }
    if (activeCase) {
      activeCase.edge = nextAtt;
    } else {
      if (Array.isArray(baseAtt.cases) && baseAtt.cases.length > 0) {
        nextAtt.cases = baseAtt.cases;
      }
      targetEdge.ownerEdges[targetEdge.edgeKey] = nextAtt;
    }
    renderLeftDrawer();
    renderRightInspector();
    refreshOutputsOnly();
  });
  body.appendChild(modeCard);

  if (!att.type || att.type === 'none') {
    const empty = document.createElement('p');
    empty.className = 'c-hint';
    empty.textContent = t('st.edge.emptyHint');
    body.appendChild(empty);
    return;
  }

  // SUB-TAB: GARIS LIPAT
  if (inspectorEdgeTab === 'fold') {
    renderEdgeFoldSubTab(body, att, edgeScope, getEdgeScope);
    return;
  }

  // SUB-TAB: GARIS POTONG (LUAR)
  if (att.type === 'arch_flap') {
    const sec = document.createElement('div');
    sec.className = 'c-sec';
    sec.appendChild(createSmartRuleRow({ label: t('st.edge.archH'), getRule: () => att.heightRule ?? '0.5 * H', setRule: r => { att.heightRule = r; }, scope: edgeScope, extraVars: ['edgeLen'] }));
    sec.appendChild(createSmartRuleRow({ label: t('st.edge.archInset'), getRule: () => att.insetRule ?? 0, setRule: r => { att.insetRule = r; }, scope: edgeScope, extraVars: ['edgeLen'] }));
    body.appendChild(sec);
    return;
  }

  if (att.type === 'glue' || att.type === 'rect_flap') {
    const isGlue = att.type === 'glue';
    const sec = document.createElement('div');
    sec.className = 'c-sec';
    sec.appendChild(
      createSmartRuleRow({
        label: isGlue ? (getLang() === 'id' ? 'Lebar Lem' : 'Glue Width') : (getLang() === 'id' ? 'Tinggi Flap' : 'Flap Height'),
        getRule: () => (isGlue ? (att.widthRule ?? 15) : (att.heightRule ?? 25)),
        setRule: r => { if (isGlue) att.widthRule = r; else att.heightRule = r; },
        scope: edgeScope,
        extraVars: ['edgeLen']
      })
    );
    sec.appendChild(
      createSmartRuleRow({
        label: t('st.edge.slopeAngle'),
        getRule: () => (isGlue ? (att.angleRule ?? 15) : (att.taperAngleRule ?? 0)),
        setRule: r => { if (isGlue) att.angleRule = r; else att.taperAngleRule = r; },
        scope: edgeScope,
        unit: '°'
      })
    );
    sec.appendChild(createSmartRuleRow({ label: t('st.pts.radius'), getRule: () => att.cornerRadiusRule ?? 0, setRule: r => { att.cornerRadiusRule = r; }, scope: edgeScope }));
    body.appendChild(sec);
    return;
  }

  if (att.type === 'tuck_end') {
    const sec = document.createElement('div');
    sec.className = 'c-sec';
    sec.appendChild(createSmartRuleRow({ label: t('st.edge.lidDepth'), getRule: () => att.lidDepthRule ?? 'W - 0.75', setRule: r => { att.lidDepthRule = r; }, scope: edgeScope, extraVars: ['edgeLen'] }));
    sec.appendChild(createSmartRuleRow({ label: t('st.edge.tongueDepth'), getRule: () => att.tongueDepthRule ?? 16, setRule: r => { att.tongueDepthRule = r; }, scope: edgeScope, extraVars: ['edgeLen'] }));
    sec.appendChild(createSmartRuleRow({ label: t('st.edge.tongueR'), getRule: () => att.tongueRadiusRule ?? 8, setRule: r => { att.tongueRadiusRule = r; }, scope: edgeScope }));
    sec.appendChild(createSmartRuleRow({ label: t('st.edge.clearance'), getRule: () => att.boardClearanceRule ?? 'board', setRule: r => { att.boardClearanceRule = r; }, scope: edgeScope }));

    const chkS = nextUid('tk-slit');
    const chkN = nextUid('tk-ntc');
    const optDiv = document.createElement('div');
    optDiv.style.display = 'flex';
    optDiv.style.flexDirection = 'column';
    optDiv.style.gap = '4px';
    optDiv.innerHTML = `
      <label class="c-check-row" for="${chkS}"><input type="checkbox" class="st-check" id="${chkS}" ${att.hasLockSlits ? 'checked' : ''}><span>${escHtml(t('st.edge.lockSlits'))}</span></label>
      <label class="c-check-row" for="${chkN}"><input type="checkbox" class="st-check" id="${chkN}" ${att.hasThumbNotch ? 'checked' : ''}><span>${escHtml(t('st.edge.thumbNotch'))}</span></label>
    `;
    optDiv.querySelector(`#${chkS}`).addEventListener('change', (e) => { pushHistory(); att.hasLockSlits = e.target.checked; renderRightInspector(); refreshOutputsOnly(); });
    optDiv.querySelector(`#${chkN}`).addEventListener('change', (e) => { pushHistory(); att.hasThumbNotch = e.target.checked; renderRightInspector(); refreshOutputsOnly(); });
    sec.appendChild(optDiv);

    if (att.hasLockSlits) {
      sec.appendChild(createSmartRuleRow({ label: t('st.edge.slitLen'), getRule: () => att.slitLenRule ?? 8, setRule: r => { att.slitLenRule = r; }, scope: edgeScope }));
    }
    if (att.hasThumbNotch) {
      sec.appendChild(createSmartRuleRow({ label: t('st.edge.notchR'), getRule: () => att.notchRadiusRule ?? 8, setRule: r => { att.notchRadiusRule = r; }, scope: edgeScope }));
    }
    body.appendChild(sec);
    return;
  }

  if (att.type === 'dust_stepped' || att.type === 'dust_tapered') {
    const sec = document.createElement('div');
    sec.className = 'c-sec';
    const oId = nextUid('d-ori');
    sec.innerHTML = `
      <select id="${oId}" class="c-select" aria-label="Orientation">
        <option value="left_inner" ${att.orientation === 'left_inner' ? 'selected' : ''}>${escHtml(t('st.edge.faceLeft'))}</option>
        <option value="right_inner" ${att.orientation === 'right_inner' ? 'selected' : ''}>${escHtml(t('st.edge.faceRight'))}</option>
        <option value="symmetric" ${att.orientation === 'symmetric' ? 'selected' : ''}>${escHtml(t('st.edge.symmetric'))}</option>
      </select>
    `;
    sec.querySelector(`#${oId}`).addEventListener('change', (e) => { pushHistory(); att.orientation = e.target.value; refreshOutputsOnly(); });
    sec.appendChild(createSmartRuleRow({ label: t('st.edge.earH'), getRule: () => att.heightRule ?? '0.5 * W', setRule: r => { att.heightRule = r; }, scope: edgeScope, extraVars: ['edgeLen'] }));
    sec.appendChild(createSmartRuleRow({ label: t('st.pts.radius'), getRule: () => att.cornerRadiusRule ?? 5, setRule: r => { att.cornerRadiusRule = r; }, scope: edgeScope }));
    if (att.type === 'dust_stepped') {
      sec.appendChild(createSmartRuleRow({ label: t('st.edge.stepShoulder'), getRule: () => att.stepRule ?? 6, setRule: r => { att.stepRule = r; }, scope: edgeScope }));
      sec.appendChild(createSmartRuleRow({ label: t('st.edge.outerAngle'), getRule: () => att.slopeAngleRule ?? 77, setRule: r => { att.slopeAngleRule = r; }, scope: edgeScope, unit: '°' }));
    } else {
      sec.appendChild(createSmartRuleRow({ label: t('st.edge.slopeAngle'), getRule: () => att.angleRule ?? 13, setRule: r => { att.angleRule = r; }, scope: edgeScope, unit: '°' }));
    }
    body.appendChild(sec);
    return;
  }

  // CUSTOM LINE-BY-LINE BUILDER ('custom')
  if (!Array.isArray(att.segments)) att.segments = [];
  const barSec = document.createElement('div');
  barSec.className = 'c-sec';
  const topBar = document.createElement('div');
  topBar.style.display = 'flex';
  topBar.style.alignItems = 'center';
  topBar.style.justifyContent = 'space-between';
  topBar.style.gap = '4px';

  const mirBtn = document.createElement('button');
  mirBtn.type = 'button';
  mirBtn.className = 'st-icon-btn st-icon-btn--outlined';
  mirBtn.setAttribute('aria-pressed', String(Boolean(att.mirror)));
  mirBtn.title = t('st.edge.mirrorSymTitle');
  mirBtn.innerHTML = `${STUDIO_ICONS.mirror}<span>${escHtml(t('st.common.mirror'))}</span>`;
  mirBtn.addEventListener('click', () => {
    pushHistory();
    att.mirror = !att.mirror;
    renderRightInspector();
    refreshOutputsOnly();
  });

  const addSegBtn = document.createElement('button');
  addSegBtn.type = 'button';
  addSegBtn.className = 'st-icon-btn st-icon-btn--accent';
  addSegBtn.innerHTML = `${STUDIO_ICONS.plus}<span>${escHtml(t('st.edge.addStep'))}</span>`;
  addSegBtn.addEventListener('click', () => {
    pushHistory();
    att.segments.push({
      kind: 'dir',
      dir: att.segments.length === 0 ? 'out' : 'forward',
      length: { mode: 'fixed', value: 15 },
      radius: { mode: 'fixed', value: 0 }
    });
    expandedStepIdx = att.segments.length - 1;
    renderRightInspector();
    refreshOutputsOnly();
  });

  topBar.appendChild(mirBtn);
  topBar.appendChild(addSegBtn);
  barSec.appendChild(topBar);

  // Origin direction toggle: A -> B (default) or B <- A (end)
  const originRow = document.createElement('div');
  originRow.style.display = 'flex';
  originRow.style.alignItems = 'center';
  originRow.style.justifyContent = 'space-between';
  originRow.style.gap = '6px';
  const originLbl = document.createElement('span');
  originLbl.className = 'c-sec-title';
  originLbl.textContent = t('st.edge.originLbl');
  const originSeg = document.createElement('div');
  originSeg.className = 'k-seg';
  originSeg.setAttribute('role', 'group');
  originSeg.setAttribute('aria-label', t('st.edge.originAria'));
  const isEnd = att.origin === 'end';
  const mkOriginBtn = (val, label, title) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `k-seg-btn ${(val === 'end') === isEnd ? 'is-active' : ''}`;
    b.setAttribute('aria-pressed', String((val === 'end') === isEnd));
    b.style.padding = '3px 8px';
    b.style.fontSize = '10.5px';
    b.title = title;
    b.textContent = label;
    b.addEventListener('click', () => {
      if ((val === 'end') === isEnd) return;
      pushHistory();
      if (val === 'end') att.origin = 'end';
      else delete att.origin;
      renderRightInspector();
      refreshOutputsOnly();
      showToast(val === 'end' ? t('st.toast.originEnd') : t('st.toast.originStart'));
    });
    return b;
  };
  originSeg.appendChild(mkOriginBtn('start', 'A → B', 's = 0'));
  originSeg.appendChild(mkOriginBtn('end', 'B ← A', 's = edgeLen'));
  originRow.appendChild(originLbl);
  originRow.appendChild(originSeg);
  barSec.appendChild(originRow);

  barSec.appendChild(createSmartRuleRow({ label: isEnd ? t('st.edge.insetFromB') : t('st.ef.startInset'), getRule: () => att.startInset ?? 0, setRule: r => { att.startInset = r; }, scope: edgeScope, extraVars: ['edgeLen'] }));
  body.appendChild(barSec);

  att.segments.forEach((seg, sIdx) => {
    const isOpen = expandedStepIdx === sIdx;
    const item = document.createElement('div');
    item.className = `step-item ${isOpen ? 'is-open' : ''}`;

    const summary = document.createElement('div');
    summary.className = 'step-summary';

    const sumBtn = document.createElement('button');
    sumBtn.type = 'button';
    sumBtn.className = 'step-summary-btn';
    sumBtn.textContent = describeCustomStepSummary(seg, sIdx, edgeScope);
    sumBtn.addEventListener('click', () => {
      expandedStepIdx = isOpen ? -1 : sIdx;
      renderRightInspector();
    });

    const actWrap = document.createElement('div');
    actWrap.style.display = 'flex';
    actWrap.style.gap = '2px';

    const upB = document.createElement('button');
    upB.type = 'button';
    upB.className = 'st-icon-btn';
    upB.style.minInlineSize = '22px';
    upB.style.minBlockSize = '22px';
    upB.style.padding = '0';
    upB.setAttribute('aria-disabled', String(sIdx === 0));
    upB.title = t('st.common.up');
    upB.innerHTML = STUDIO_ICONS.moveUp;
    upB.addEventListener('click', () => {
      if (sIdx === 0) return;
      pushHistory();
      [att.segments[sIdx - 1], att.segments[sIdx]] = [att.segments[sIdx], att.segments[sIdx - 1]];
      expandedStepIdx = sIdx - 1;
      renderRightInspector();
      refreshOutputsOnly();
    });

    const dnB = document.createElement('button');
    dnB.type = 'button';
    dnB.className = 'st-icon-btn';
    dnB.style.minInlineSize = '22px';
    dnB.style.minBlockSize = '22px';
    dnB.style.padding = '0';
    dnB.setAttribute('aria-disabled', String(sIdx === att.segments.length - 1));
    dnB.title = t('st.common.down');
    dnB.innerHTML = STUDIO_ICONS.moveDown;
    dnB.addEventListener('click', () => {
      if (sIdx === att.segments.length - 1) return;
      pushHistory();
      [att.segments[sIdx + 1], att.segments[sIdx]] = [att.segments[sIdx], att.segments[sIdx + 1]];
      expandedStepIdx = sIdx + 1;
      renderRightInspector();
      refreshOutputsOnly();
    });

    const delB = document.createElement('button');
    delB.type = 'button';
    delB.className = 'st-icon-btn';
    delB.style.minInlineSize = '22px';
    delB.style.minBlockSize = '22px';
    delB.style.padding = '0';
    delB.setAttribute('aria-label', t('st.step.delAria', { idx: sIdx + 1 }));
    delB.title = t('st.step.delTitle');
    delB.innerHTML = STUDIO_ICONS.trash;
    delB.addEventListener('click', () => {
      pushHistory();
      att.segments.splice(sIdx, 1);
      expandedStepIdx = Math.max(0, Math.min(expandedStepIdx, att.segments.length - 1));
      renderRightInspector();
      refreshOutputsOnly();
    });

    actWrap.appendChild(upB);
    actWrap.appendChild(dnB);
    actWrap.appendChild(delB);
    summary.appendChild(sumBtn);
    summary.appendChild(actWrap);
    item.appendChild(summary);

    if (isOpen) {
      const sBody = document.createElement('div');
      sBody.className = 'step-body';

      const kId = nextUid('seg-k');
      const kSel = document.createElement('select');
      kSel.id = kId;
      kSel.className = 'c-select';
      kSel.setAttribute('aria-label', t('st.step.kindAria'));
      kSel.innerHTML = `
        <option value="dir" ${(!seg.kind || seg.kind === 'dir') ? 'selected' : ''}>${escHtml(t('st.step.kindDir'))}</option>
        <option value="angle" ${seg.kind === 'angle' ? 'selected' : ''}>${escHtml(t('st.step.kindAngle'))}</option>
        <option value="delta" ${seg.kind === 'delta' ? 'selected' : ''}>${escHtml(t('st.step.kindDelta', { axes: 'Δs, Δd' }))}</option>
        <option value="anchor" ${seg.kind === 'anchor' ? 'selected' : ''}>${escHtml(t('st.step.kindAnchor'))}</option>
      `;
      kSel.addEventListener('change', (e) => {
        pushHistory();
        const nk = e.target.value;
        seg.kind = nk;
        if (nk === 'dir' && !seg.dir) {
          seg.dir = 'out';
          seg.length = seg.length || { mode: 'fixed', value: 20 };
        } else if (nk === 'angle') {
          seg.dirOut = seg.dirOut || 'out';
          seg.dirAlong = seg.dirAlong || 'forward';
          seg.angleRef = seg.angleRef || 'normal';
          seg.driveBy = seg.driveBy || 'out';
          seg.angle = seg.angle || { mode: 'fixed', value: 15 };
          seg.span = seg.span || { mode: 'fixed', value: 20 };
        } else if (nk === 'delta') {
          seg.ds = seg.ds || { mode: 'fixed', value: 15 };
          seg.dd = seg.dd || { mode: 'fixed', value: 15 };
        } else if (nk === 'anchor') {
          seg.anchorRef = seg.anchorRef || 'center';
          seg.offsetS = seg.offsetS || { mode: 'fixed', value: 0 };
          seg.targetD = seg.targetD || { mode: 'fixed', value: 20 };
        }
        renderRightInspector();
        refreshOutputsOnly();
      });
      sBody.appendChild(kSel);

      const kind = seg.kind || 'dir';
      if (kind === 'dir') {
        const dirBar = document.createElement('div');
        dirBar.className = 'dir-icon-bar';
        [
          { key: 'out', title: t('st.step.out'), icon: STUDIO_ICONS.dirOut },
          { key: 'forward', title: t('st.step.right'), icon: STUDIO_ICONS.dirFwd },
          { key: 'in', title: t('st.step.in'), icon: STUDIO_ICONS.dirIn },
          { key: 'back', title: t('st.step.left'), icon: STUDIO_ICONS.dirBack }
        ].forEach(d => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'dir-icon-btn';
          b.setAttribute('aria-pressed', String((seg.dir || 'out') === d.key));
          b.setAttribute('aria-label', d.title);
          b.title = d.title;
          b.innerHTML = d.icon;
          b.addEventListener('click', () => {
            pushHistory();
            seg.dir = d.key;
            renderRightInspector();
            refreshOutputsOnly();
          });
          dirBar.appendChild(b);
        });
        sBody.appendChild(dirBar);
        sBody.appendChild(createSmartRuleRow({ label: t('st.step.length'), getRule: () => seg.length ?? 20, setRule: r => { seg.length = r; }, scope: edgeScope, extraVars: ['edgeLen'], onAfterChange: () => { sumBtn.textContent = describeCustomStepSummary(seg, sIdx, getEdgeScope()); } }));
      } else if (kind === 'angle') {
        const g2 = document.createElement('div');
        g2.style.display = 'grid';
        g2.style.gridTemplateColumns = '1fr 1fr';
        g2.style.gap = '4px';
        g2.innerHTML = `
          <select class="c-select" aria-label="Out/In">
            <option value="out" ${seg.dirOut !== 'in' ? 'selected' : ''}>${escHtml(t('st.step.out'))}</option>
            <option value="in" ${seg.dirOut === 'in' ? 'selected' : ''}>${escHtml(t('st.step.in'))}</option>
          </select>
          <select class="c-select" aria-label="Left/Right">
            <option value="forward" ${seg.dirAlong !== 'back' ? 'selected' : ''}>${escHtml(t('st.step.right'))}</option>
            <option value="back" ${seg.dirAlong === 'back' ? 'selected' : ''}>${escHtml(t('st.step.left'))}</option>
          </select>
        `;
        const [selOut, selAl] = g2.querySelectorAll('select');
        selOut.addEventListener('change', (e) => { pushHistory(); seg.dirOut = e.target.value; refreshOutputsOnly(); });
        selAl.addEventListener('change', (e) => { pushHistory(); seg.dirAlong = e.target.value; refreshOutputsOnly(); });
        sBody.appendChild(g2);

        const refSel = document.createElement('select');
        refSel.className = 'c-select';
        refSel.setAttribute('aria-label', t('st.step.angleRefAria'));
        refSel.innerHTML = `
          <option value="normal" ${seg.angleRef !== 'crease' ? 'selected' : ''}>${escHtml(t('st.step.refNormalGlue'))}</option>
          <option value="crease" ${seg.angleRef === 'crease' ? 'selected' : ''}>${escHtml(t('st.step.refCreaseEar'))}</option>
        `;
        refSel.addEventListener('change', (e) => { pushHistory(); seg.angleRef = e.target.value; refreshOutputsOnly(); });
        sBody.appendChild(refSel);

        sBody.appendChild(createSmartRuleRow({ label: t('st.step.angle'), getRule: () => seg.angle ?? 15, setRule: r => { seg.angle = r; }, scope: edgeScope, unit: '°' }));
        sBody.appendChild(createSmartRuleRow({ label: t('st.step.span'), getRule: () => seg.span ?? seg.length ?? 20, setRule: r => { seg.span = r; }, scope: edgeScope, extraVars: ['edgeLen'] }));
      } else if (kind === 'delta') {
        sBody.appendChild(createSmartRuleRow({ label: t('st.step.ds'), getRule: () => seg.ds ?? 10, setRule: r => { seg.ds = r; }, scope: edgeScope, extraVars: ['edgeLen'] }));
        sBody.appendChild(createSmartRuleRow({ label: t('st.step.dd'), getRule: () => seg.dd ?? 15, setRule: r => { seg.dd = r; }, scope: edgeScope, extraVars: ['edgeLen'] }));
      } else if (kind === 'anchor') {
        const aSel = document.createElement('select');
        aSel.className = 'c-select';
        aSel.setAttribute('aria-label', t('st.step.anchorAria'));
        aSel.innerHTML = `
          <option value="start" ${seg.anchorRef === 'start' ? 'selected' : ''}>${escHtml(t('st.step.anchorStart'))}</option>
          <option value="center" ${seg.anchorRef === 'center' ? 'selected' : ''}>${escHtml(t('st.step.anchorCenter'))}</option>
          <option value="end" ${(!seg.anchorRef || seg.anchorRef === 'end') ? 'selected' : ''}>${escHtml(t('st.step.anchorEnd'))}</option>
        `;
        aSel.addEventListener('change', (e) => { pushHistory(); seg.anchorRef = e.target.value; refreshOutputsOnly(); });
        sBody.appendChild(aSel);
        sBody.appendChild(createSmartRuleRow({ label: t('st.step.offsetS'), getRule: () => seg.offsetS ?? 0, setRule: r => { seg.offsetS = r; }, scope: edgeScope, extraVars: ['edgeLen'] }));
        sBody.appendChild(createSmartRuleRow({ label: t('st.step.targetD'), getRule: () => seg.targetD ?? 0, setRule: r => { seg.targetD = r; }, scope: edgeScope, extraVars: ['edgeLen'] }));
      }

      sBody.appendChild(createSmartRuleRow({ label: t('st.pts.radius'), getRule: () => seg.radius ?? 0, setRule: r => { seg.radius = r; }, scope: edgeScope }));
      sBody.appendChild(createConditionRow({
        label: t('st.common.activeIf'),
        getCond: () => seg.enabledWhen || '',
        setCond: v => {
          if (v) seg.enabledWhen = v;
          else delete seg.enabledWhen;
        },
        getScope: getEdgeScope,
        extraVars: ['edgeLen'],
        placeholder: getLang() === 'id' ? 'opsional, mis. edgeLen >= 100' : 'optional, e.g. edgeLen >= 100',
        onAfterChange: () => {
          sumBtn.textContent = describeCustomStepSummary(seg, sIdx, getEdgeScope());
        }
      }));
      item.appendChild(sBody);
    }

    body.appendChild(item);
  });
}

// ---------- Floating Bottom 2-Row Table Bar (LENGTH × WIDTH × HEIGHT | THICKNESS | BLEED) ----------
function renderFloatingDimensionsPill() {
  const bar = document.getElementById('live-sliders-bar');
  if (!bar) return;
  bar.classList.add('dim-table-bar');
  bar.innerHTML = '';

  const LONG_LABELS = { L: 'LENGTH', W: 'WIDTH', H: 'HEIGHT', board: 'THICKNESS', bleed: 'BLEED' };
  const SHORT_LABELS = { L: 'L', W: 'W', H: 'H', board: 'T', bleed: 'BLEED' };

  const allParams = getEditableParamDefs(blueprint).map(p => ({
    key: p.key,
    fullLabel: LONG_LABELS[p.key] || p.key.toUpperCase(),
    shortLabel: SHORT_LABELS[p.key] || p.key.toUpperCase(),
    step: Number.isFinite(Number(p.step)) && Number(p.step) > 0 ? Number(p.step) : 1,
    min: Number.isFinite(Number(p.min)) ? Number(p.min) : 0,
    max: Number.isFinite(Number(p.max)) ? Number(p.max) : 2000
  }));

  const primaryGroup = allParams.filter(p => ['L', 'W', 'H'].includes(p.key));
  const extraParams = allParams.filter(p => !['L', 'W', 'H'].includes(p.key));
  const boardField = { key: 'board', fullLabel: 'THICKNESS', shortLabel: 'T', step: 0.1, min: 0, max: 10 };
  const bleedField = { key: 'bleed', fullLabel: 'BLEED', shortLabel: 'BLEED', step: 0.5, min: 0, max: 20 };

  const groups = [];
  if (primaryGroup.length > 0) groups.push({ fields: primaryGroup, showCross: true });
  extraParams.forEach(ep => groups.push({ fields: [ep], showCross: false }));
  groups.push({ fields: [boardField], showCross: false });
  groups.push({ fields: [bleedField], showCross: false });

  groups.forEach(grp => {
    const grpEl = document.createElement('div');
    grpEl.className = 'dim-table-group';

    const headRow = document.createElement('div');
    headRow.className = 'dim-table-heads';
    const inpRow = document.createElement('div');
    inpRow.className = 'dim-table-inputs';

    grp.fields.forEach((f, idx) => {
      if (grp.showCross && idx > 0) {
        const sepH = document.createElement('span');
        sepH.className = 'dim-table-head--sep';
        sepH.setAttribute('aria-hidden', 'true');
        sepH.textContent = '×';
        headRow.appendChild(sepH);
        const sepC = document.createElement('span');
        sepC.className = 'dim-table-cell--spacer';
        sepC.setAttribute('aria-hidden', 'true');
        inpRow.appendChild(sepC);
      }

      const id = `pill-dim-${f.key}`;
      const lbl = document.createElement('label');
      lbl.className = 'dim-table-head';
      lbl.htmlFor = id;
      lbl.innerHTML = `<span class="dim-table-lbl-full">${escHtml(f.fullLabel)}</span><span class="dim-table-lbl-short">${escHtml(f.shortLabel)}</span>`;
      headRow.appendChild(lbl);

      const cell = document.createElement('div');
      cell.className = 'dim-table-cell';
      const val = Number(liveValues[f.key] ?? 0);
      const inp = document.createElement('input');
      inp.type = 'number';
      inp.inputMode = 'decimal';
      inp.id = id;
      inp.className = 'dim-pill-input';
      inp.step = String(f.step);
      inp.min = String(f.min);
      inp.max = String(f.max);
      inp.value = String(val);

      inp.addEventListener('input', () => {
        const parsed = Number(inp.value);
        if (Number.isFinite(parsed) && parsed >= f.min && parsed <= f.max) {
          liveValues[f.key] = parsed;
          if (f.key === 'board') blueprint.boardDefault = parsed;
          refreshOutputsOnly();
        }
      });
      // Focused-only wheel guard: prevents accidental mutation when wheel-zooming canvas
      inp.addEventListener('wheel', e => {
        if (document.activeElement !== inp) return;
        e.preventDefault();
        e.stopPropagation();
        const cur = Number.isFinite(Number(inp.value)) ? Number(inp.value) : Number(liveValues[f.key] ?? 0);
        const dir = e.deltaY < 0 ? 1 : -1;
        const next = Math.min(f.max, Math.max(f.min, Number((cur + dir * f.step).toFixed(2))));
        inp.value = String(next);
        liveValues[f.key] = next;
        if (f.key === 'board') blueprint.boardDefault = next;
        refreshOutputsOnly();
      }, { passive: false });

      cell.appendChild(inp);
      inpRow.appendChild(cell);
    });

    grpEl.appendChild(headRow);
    grpEl.appendChild(inpRow);
    bar.appendChild(grpEl);
  });
}

// ---------- Output Refresh ----------
function refreshOutputsOnly() {
  const chip = document.getElementById('hdr-box-chip');
  if (chip) chip.textContent = blueprint.code || blueprint.id || 'STUDIO';

  const geom = evaluateBlueprint(blueprint, liveValues, { includeHitMap: true });
  lastEvalGeom = geom;
  renderMainCanvas(geom);

  stressTabDirty = true;
  codeTabDirty = true;

  const isStressVisible = activeCenterTabId === 'view-tab-stress';
  const isCodeVisible = activeCenterTabId === 'view-tab-code';

  const applyValidationReport = (report) => {
    lastValidationReport = report;
    const pill = document.getElementById('health-pill');
    const healthTxt = document.getElementById('health-text');
    if (pill && healthTxt) {
      const passCount = report.results.filter(r => r.ok).length;
      pill.dataset.health = report.ok ? 'ok' : 'error';
      healthTxt.textContent = `${passCount}/${report.results.length}`;
    }
    if (isStressVisible) {
      renderStressMatrix(report);
      stressTabDirty = false;
    }
  };

  if (isStressVisible) {
    if (lazyValidationTimer) { clearTimeout(lazyValidationTimer); lazyValidationTimer = null; }
    applyValidationReport(validateBlueprintGeometry(blueprint));
  } else {
    if (lazyValidationTimer) clearTimeout(lazyValidationTimer);
    lazyValidationTimer = setTimeout(() => {
      lazyValidationTimer = null;
      applyValidationReport(validateBlueprintGeometry(blueprint));
    }, 180);
  }

  const cLive = checkConstraintsLive(liveValues, blueprint.constraints || []);
  const errParams = new Set(cLive.errors.flatMap(e => e.params || []));
  const warnParams = new Set(cLive.warnings.flatMap(w => w.params || []));
  for (const p of getEditableParamDefs(blueprint)) {
    const k = p.key;
    const inp = document.getElementById(`pill-dim-${k}`);
    if (!inp) continue;
    inp.classList.toggle('is-guardrail-err', errParams.has(k));
    inp.classList.toggle('is-guardrail-warn', !errParams.has(k) && warnParams.has(k));
  }
  const gBanner = document.getElementById('live-guardrail-banner');
  if (gBanner) {
    if (cLive.errors.length > 0) {
      gBanner.hidden = false;
      gBanner.dataset.level = 'error';
      gBanner.textContent = t('st.banner.guardErr', { msg: cLive.errors.map(e => e.message).join(' · ') });
    } else if (cLive.warnings.length > 0) {
      gBanner.hidden = false;
      gBanner.dataset.level = 'warn';
      gBanner.textContent = t('st.banner.guardWarn', { msg: cLive.warnings.map(w => w.message).join(' · ') });
    } else {
      gBanner.hidden = true;
      gBanner.textContent = '';
    }
  }

  if (isCodeVisible) {
    const codeEl = document.getElementById('code-preview-el');
    if (codeEl) {
      codeEl.textContent = generateStudioDescriptorCode(blueprint);
    }
    codeTabDirty = false;
  }

  checkDirtyAgainstBaseline();

  document.querySelectorAll('[data-role="live-eval"]').forEach(el => {
    if (typeof el._refreshLive === 'function') el._refreshLive();
  });
}

function renderAllPanels() {
  ensureValidSelection();
  renderLeftDrawer();
  renderRightInspector();
  renderFloatingDimensionsPill();
  refreshOutputsOnly();
  syncHistoryButtons();
}

// ---------- Modals, Export & Save ----------
function openCopyEdgeModal(sourceEdge) {
  const dlg = document.getElementById('copy-edge-dialog');
  const desc = document.getElementById('copy-edge-source-desc');
  const listEl = document.getElementById('copy-edge-targets');
  if (!dlg || !listEl) return;

  if (desc) {
    desc.textContent = t('st.copy.desc', { panel: sourceEdge.panelName, side: getSideLabel(sourceEdge.edgeKey) });
  }
  listEl.innerHTML = '';

  const all = listAllEditableEdges().filter(
    e => !(e.panelId === sourceEdge.panelId && e.edgeKey === sourceEdge.edgeKey)
  );

  all.forEach((e, idx) => {
    const cId = `cpy-target-${idx}`;
    const row = document.createElement('label');
    row.className = 'c-check-row';
    row.htmlFor = cId;
    row.innerHTML = `
      <input type="checkbox" class="st-check" id="${cId}" data-panel="${escHtml(e.panelId)}" data-edge="${escHtml(e.edgeKey)}">
      <span>${escHtml(e.panelName)} &middot; ${escHtml(getSideLabel(e.edgeKey))} (${escHtml(getEdgeTypeShort(e.edgeObj?.type || 'none'))})</span>
    `;
    listEl.appendChild(row);
  });

  dlg.showModal();
}

function downloadJsDescriptor() {
  const safeId = slugifyId(blueprint.id || blueprint.label || 'custom_carton');
  blueprint.id = safeId;
  const code = generateStudioDescriptorCode(blueprint);
  const blob = new Blob([code], { type: 'text/javascript;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeId}.js`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  showToast(t('st.toast.downloaded', { id: safeId }));
}

function syncFold3DFromHandoffIfMatching() {
  const handoff = loadStudio3DHandoff();
  if (!handoff?.blueprint?.fold3d) return false;
  const hId = handoff.blueprint.id || '';
  const curId = blueprint?.id || '';
  if (hId && curId && hId === curId) {
    blueprint.fold3d = cloneDeep(handoff.blueprint.fold3d);
    return true;
  }
  return false;
}

async function saveToCatalog() {
  syncFold3DFromHandoffIfMatching();
  const safeId = editBoxId || slugifyId(blueprint.id || blueprint.label || 'custom_carton');
  blueprint.id = safeId;
  const label = (blueprint.label || '').trim() || safeId;
  blueprint.label = label;

  const report = validateBlueprintGeometry(blueprint);
  if (!report.ok) {
    showToast(t('st.toast.invalidFormulas'));
    return;
  }

  const recordPayload = {
    id: safeId,
    label,
    labelId: (blueprint.labelId || '').trim() || '',
    code: (blueprint.code || '').trim() || undefined,
    role: (blueprint.role || '').trim() || 'STUDIO / CARTON',
    roleId: (blueprint.roleId || '').trim() || '',
    category: blueprint.category || 'CUSTOM',
    keywords: blueprint.keywords || '',
    icon: blueprint.icon || DEFAULT_STUDIO_ICON,
    bleedMode: blueprint.bleedMode === 'bbox' ? 'bbox' : 'offset',
    params: blueprint.params,
    features: blueprint.features || [],
    constraints: blueprint.constraints || [],
    blueprint: cloneDeep(blueprint)
  };

  const btnSave = document.getElementById('btn-save-catalog');
  if (btnSave) btnSave.setAttribute('aria-disabled', 'true');

  try {
    const ok = editBoxId
      ? updateCustomBox(safeId, recordPayload) || saveCustomBox(recordPayload)
      : saveCustomBox(recordPayload);
    if (ok) {
      editBoxId = safeId;
      clearActiveDraft();
      markBaselineSaved();
      showToast(t('st.toast.savedCatalog', { label }));
    } else {
      showToast(t('st.toast.saveLocalFail'));
    }
  } finally {
    if (btnSave) btnSave.removeAttribute('aria-disabled');
  }
}

// ---------- Interactive Multi-Pointer Pan & Midpoint Pinch-Zoom ----------
function initCanvasPanZoom() {
  const vp = document.getElementById('studio-viewport');
  if (!vp) return;

  const pointers = new Map();
  let pinch = null;
  let origPanX = 0;
  let origPanY = 0;
  let startX = 0;
  let startY = 0;

  const getPinchInfo = () => {
    const pts = [...pointers.values()];
    if (pts.length < 2) return null;
    const rect = vp.getBoundingClientRect();
    return {
      dist: Math.max(1, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y)),
      midX: (pts[0].x + pts[1].x) / 2 - rect.left,
      midY: (pts[0].y + pts[1].y) / 2 - rect.top
    };
  };

  vp.addEventListener('wheel', (e) => {
    e.preventDefault();
    const rect = vp.getBoundingClientRect();
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const curX = e.clientX - rect.left - cx;
    const curY = e.clientY - rect.top - cy;
    const prevZoom = viewOpts.zoom;
    const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
    const nextZoom = Math.max(0.25, Math.min(4.0, prevZoom * factor));
    const ratio = nextZoom / prevZoom;
    viewOpts.panX = curX - (curX - viewOpts.panX) * ratio;
    viewOpts.panY = curY - (curY - viewOpts.panY) * ratio;
    viewOpts.zoom = Math.round(nextZoom * 100) / 100;
    applyCanvasTransform();
  }, { passive: false });

  vp.addEventListener('pointerdown', (e) => {
    if (measureActive) return;
    if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 1) return;
    if (e.target.closest('.edge-hit-line, .fold-hit-line, .cutout-hit-path')) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try { vp.setPointerCapture?.(e.pointerId); } catch { /* ignore */ }
    if (pointers.size === 1) {
      startX = e.clientX;
      startY = e.clientY;
      origPanX = viewOpts.panX;
      origPanY = viewOpts.panY;
      pinch = null;
      vp.classList.add('is-panning');
    } else if (pointers.size === 2) {
      pinch = getPinchInfo();
      vp.classList.add('is-panning');
    }
  });

  vp.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointers.size >= 2 && pinch) {
      const next = getPinchInfo();
      if (!next) return;
      const rect = vp.getBoundingClientRect();
      const cx = rect.width / 2;
      const cy = rect.height / 2;
      const prevZoom = viewOpts.zoom;
      const ratio = next.dist / pinch.dist;
      const nextZoom = Math.max(0.25, Math.min(4.0, prevZoom * (Number.isFinite(ratio) ? ratio : 1)));
      const scaleFactor = nextZoom / prevZoom;
      const midOffX = next.midX - cx;
      const midOffY = next.midY - cy;
      viewOpts.panX = midOffX - (midOffX - viewOpts.panX) * scaleFactor + (next.midX - pinch.midX);
      viewOpts.panY = midOffY - (midOffY - viewOpts.panY) * scaleFactor + (next.midY - pinch.midY);
      viewOpts.zoom = nextZoom;
      pinch = next;
      applyCanvasTransform();
      return;
    }

    if (pointers.size === 1) {
      viewOpts.panX = origPanX + (e.clientX - startX);
      viewOpts.panY = origPanY + (e.clientY - startY);
      applyCanvasTransform();
    }
  });

  const endPan = (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    try { vp.releasePointerCapture?.(e.pointerId); } catch { /* ignore */ }
    if (pointers.size === 1) {
      pinch = null;
      const [rem] = pointers.values();
      startX = rem.x;
      startY = rem.y;
      origPanX = viewOpts.panX;
      origPanY = viewOpts.panY;
      return;
    }
    pinch = null;
    if (pointers.size === 0) {
      vp.classList.remove('is-panning');
    }
  };
  vp.addEventListener('pointerup', endPan);
  vp.addEventListener('pointercancel', endPan);
  vp.addEventListener('lostpointercapture', endPan);
}

// ---------- Boot ----------
function initStudio() {
  initThemeSwitcher();
  initCenterTabs();
  initSubTabs();
  initCanvasPanZoom();

  initToolbarFallback(document.getElementById('top-action-toolbar'));
  initToolbarFallback(document.getElementById('left-icon-rail'));
  initToolbarFallback(document.getElementById('canvas-layer-toolbar'));

  // Left Vertical Icon Rail (desktop) / Bottom 5-Tab Bar (mobile)
  document.querySelectorAll('#left-icon-rail .st-rail-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      setLeftSection(btn.dataset.section || 'structure', true);
    });
  });

  document.getElementById('btn-collapse-left')?.addEventListener('click', () => {
    if (mqMobileStudio.matches) {
      mobileSheet = 'none';
      syncWorkspaceCollapseClasses();
      return;
    }
    isLeftCollapsed = true;
    syncWorkspaceCollapseClasses();
  });

  document.getElementById('btn-collapse-right')?.addEventListener('click', () => {
    if (mqMobileStudio.matches) {
      mobileSheet = 'none';
      syncWorkspaceCollapseClasses();
      return;
    }
    isRightCollapsed = true;
    syncWorkspaceCollapseClasses();
  });
  document.getElementById('btn-expand-right')?.addEventListener('click', () => {
    isRightCollapsed = false;
    syncWorkspaceCollapseClasses();
  });

  document.getElementById('st-mobile-scrim')?.addEventListener('click', () => {
    mobileSheet = 'none';
    syncWorkspaceCollapseClasses();
  });

  document.getElementById('btn-mobile-edit-sel')?.addEventListener('click', () => {
    mobileSheet = 'right';
    syncWorkspaceCollapseClasses();
    renderRightInspector();
    animateStudioDrawerChange();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && mqMobileStudio.matches && mobileSheet !== 'none') {
      const returnId = mobileSheet === 'right' ? 'rail-btn-inspector' : `rail-btn-${activeRailSection}`;
      mobileSheet = 'none';
      syncWorkspaceCollapseClasses();
      document.getElementById(returnId)?.focus();
    }
  });

  mqMobileStudio.addEventListener?.('change', syncWorkspaceCollapseClasses);
  syncWorkspaceCollapseClasses();

  // Mobile overflow actions popover delegates
  const mobActionsPop = document.getElementById('st-mobile-actions-popover');
  const closeMobActions = () => {
    try { mobActionsPop?.hidePopover?.(); } catch { /* ignore */ }
  };
  document.getElementById('btn-mob-undo')?.addEventListener('click', () => {
    document.getElementById('btn-undo')?.click();
    closeMobActions();
  });
  document.getElementById('btn-mob-redo')?.addEventListener('click', () => {
    document.getElementById('btn-redo')?.click();
    closeMobActions();
  });
  document.getElementById('btn-mob-open')?.addEventListener('click', () => {
    closeMobActions();
    document.getElementById('btn-open-import')?.click();
  });
  document.getElementById('btn-mob-download')?.addEventListener('click', () => {
    closeMobActions();
    document.getElementById('btn-download-js')?.click();
  });
  document.getElementById('btn-mob-3d-studio')?.addEventListener('click', () => {
    closeMobActions();
    document.getElementById('btn-open-3d-studio')?.click();
  });
  document.getElementById('btn-mob-theme')?.addEventListener('click', () => {
    document.getElementById('btn-theme-toggle')?.click();
  });

  bindLangSwitchers(document);
  window.addEventListener('maha:lang-changed', () => {
    syncThemeToggleUI();
    renderAllPanels();
    updateMobileEditSelectionPill();
    renderMeasureOverlay();
    const grid = document.getElementById('stress-grid-container');
    if (grid) {
      grid.dataset.cardSignature = '';
      if (activeCenterTabId === 'view-tab-stress' && lastValidationReport) {
        renderStressMatrix(lastValidationReport);
      }
    }
    const draftBanner = document.getElementById('draft-recovery-banner');
    if (draftBanner && !draftBanner.hidden) showDraftRecoveryIfExists();
  });

  // Check ?edit=<id>
  const params = new URLSearchParams(window.location.search);
  const requestedEditId = params.get('edit');
  const tryLoadEditRecord = (id) => {
    const rec = getCustomBox(id);
    if (rec && rec.blueprint) {
      editBoxId = rec.id;
      blueprint = cloneDeep(rec.blueprint);
      blueprint.id = rec.id;
      blueprint.label = rec.label || blueprint.label;
      blueprint.labelId = rec.labelId || blueprint.labelId || '';
      blueprint.code = rec.code || blueprint.code;
      blueprint.role = rec.role || blueprint.role;
      blueprint.roleId = rec.roleId || blueprint.roleId || '';
      blueprint.category = rec.category || blueprint.category || 'CUSTOM';
      syncLiveDefaultsFromBlueprint();
      ensureValidSelection();
      renderAllPanels();
      fitCanvasToViewport();
      showToast(t('st.toast.editMode', { name: blueprint.label }));
      return true;
    }
    const builtin = getBox(id);
    if (builtin && builtin.blueprint) {
      editBoxId = null;
      blueprint = cloneDeep(builtin.blueprint);
      blueprint.id = `${builtin.id}_custom`;
      blueprint.label = `${builtin.label} (Custom)`;
      syncLiveDefaultsFromBlueprint();
      ensureValidSelection();
      renderAllPanels();
      fitCanvasToViewport();
      showToast(t('st.toast.studioTplLoaded', { name: builtin.label }));
      return true;
    }
    return false;
  };

  syncLiveDefaultsFromBlueprint();
  if (requestedEditId) tryLoadEditRecord(requestedEditId);
  markBaselineSaved();
  renderAllPanels();
  showDraftRecoveryIfExists();
  requestAnimationFrame(() => fitCanvasToViewport());

  requestAnimationFrame(() => {
    fitCanvasToViewport();
    animateStudioWorkspaceIn();
    animateStudioPlot();
  });

  // Undo / Redo + Shortcuts
  const doUndo = () => {
    if (undoStack.length === 0) return;
    redoStack.push(cloneDeep(blueprint));
    blueprint = undoStack.pop();
    renderAllPanels();
    showToast(t('st.toast.undo'));
  };
  const doRedo = () => {
    if (redoStack.length === 0) return;
    undoStack.push(cloneDeep(blueprint));
    blueprint = redoStack.pop();
    renderAllPanels();
    showToast(t('st.toast.redo'));
  };

  document.getElementById('btn-undo')?.addEventListener('click', () => {
    if (document.getElementById('btn-undo')?.getAttribute('aria-disabled') === 'true') return;
    doUndo();
  });
  document.getElementById('btn-redo')?.addEventListener('click', () => {
    if (document.getElementById('btn-redo')?.getAttribute('aria-disabled') === 'true') return;
    doRedo();
  });

  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      if (document.getElementById('btn-save-catalog')?.getAttribute('aria-disabled') !== 'true') {
        saveToCatalog();
      }
      return;
    }
    if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
    if (e.key === 'Escape' && measureActive) {
      if (measurePtA) {
        measurePtA = null;
        measurePtB = null;
        renderMeasureOverlay();
      } else {
        setMeasureToolActive(false);
      }
      return;
    }
    if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 'm' && !mqMobileStudio.matches) {
      e.preventDefault();
      setMeasureToolActive(!measureActive);
      showToast(measureActive ? t('st.measure.on') : t('st.measure.off'));
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) doRedo();
      else doUndo();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
      e.preventDefault();
      doRedo();
    }
  });

  window.addEventListener('beforeunload', (e) => {
    if (isDirty) {
      e.preventDefault();
      e.returnValue = '';
    }
  });

  // Draft recovery actions
  document.getElementById('btn-restore-draft')?.addEventListener('click', () => {
    try {
      const raw = localStorage.getItem(getDraftStorageKey());
      const parsed = raw ? JSON.parse(raw) : null;
      if (parsed?.blueprint) {
        pushHistory();
        blueprint = parsed.blueprint;
        syncLiveDefaultsFromBlueprint();
        ensureValidSelection();
        renderAllPanels();
        fitCanvasToViewport();
        showToast(t('st.draft.restored'));
      }
    } catch { /* ignore */ }
    const b = document.getElementById('draft-recovery-banner');
    if (b) b.hidden = true;
  });
  document.getElementById('btn-discard-draft')?.addEventListener('click', () => {
    clearActiveDraft();
    const b = document.getElementById('draft-recovery-banner');
    if (b) b.hidden = true;
    showToast(t('st.draft.discarded'));
  });

  // Template Popover
  const tplPop = document.getElementById('tpl-popover');
  const tplBtn = document.getElementById('btn-tpl-trigger');
  tplPop?.addEventListener('toggle', (e) => {
    if (e.newState === 'open' && tplBtn) {
      positionAnchoredPopoverFallback(tplPop, tplBtn);
    }
  });
  tplPop?.querySelectorAll('[data-tpl]').forEach(btn => {
    btn.addEventListener('click', () => {
      const tplId = btn.dataset.tpl || 'rte_carton';
      pushHistory();
      editBoxId = null;
      blueprint = createStarterBlueprint(tplId);
      syncLiveDefaultsFromBlueprint();
      selectedTarget = {
        kind: 'edge',
        panelId: blueprint.topology === 'tray' ? 'wall_top' : (blueprint.panels?.[0]?.id || 'p1'),
        edgeKey: blueprint.topology === 'tray' ? 'outer' : 'top',
        cutoutId: null,
        seamId: null,
        seamLabel: ''
      };
      tplPop.hidePopover?.();
      renderAllPanels();
      fitCanvasToViewport();
      animateStudioPlot();
      showToast(t('st.toast.tplLoaded', { name: blueprint.label }));
    });
  });

  // Fx & Add-Panel Popovers Fallback Positioning
  const fxPop = document.getElementById('fx-popover');
  fxPop?.addEventListener('toggle', (e) => {
    if (e.newState === 'open' && lastPopoverTrigger) {
      positionAnchoredPopoverFallback(fxPop, lastPopoverTrigger);
    }
  });
  const addPanelPop = document.getElementById('add-panel-popover');
  addPanelPop?.addEventListener('toggle', (e) => {
    if (e.newState === 'open' && lastPopoverTrigger) {
      positionAnchoredPopoverFallback(addPanelPop, lastPopoverTrigger);
    }
  });
  const gearPop = document.getElementById('canvas-gear-popover');
  const gearBtn = document.getElementById('btn-gear-trigger');
  gearPop?.addEventListener('toggle', (e) => {
    if (e.newState === 'open' && gearBtn) {
      positionAnchoredPopoverFallback(gearPop, gearBtn);
    }
  });

  // Desktop Point-to-Point Measure Tool
  document.getElementById('btn-measure-tool')?.addEventListener('click', () => {
    setMeasureToolActive(!measureActive);
    showToast(measureActive ? t('st.measure.onShort') : t('st.measure.off'));
  });
  const measureVp = document.getElementById('studio-viewport');
  measureVp?.addEventListener('pointermove', (e) => {
    if (!measureActive || measurePtB) return;
    const raw = clientToCanvasMM(e.clientX, e.clientY);
    measureHoverPt = snapMeasurePoint(raw, e.altKey, measurePtA, e.shiftKey);
    renderMeasureOverlay();
  });
  measureVp?.addEventListener('click', (e) => {
    if (!measureActive) return;
    e.stopPropagation();
    const raw = clientToCanvasMM(e.clientX, e.clientY);
    const pt = snapMeasurePoint(raw, e.altKey, measurePtA, e.shiftKey);
    if (!pt) return;
    if (!measurePtA || (measurePtA && measurePtB)) {
      measurePtA = pt;
      measurePtB = null;
      measureHoverPt = pt;
    } else {
      measurePtB = pt;
    }
    renderMeasureOverlay();
  }, true);

  // Layer toggles & Zoom buttons
  [
    ['cut', 'btn-layer-cut'],
    ['fold', 'btn-layer-fold'],
    ['bleed', 'btn-layer-bleed'],
    ['labels', 'btn-layer-labels'],
    ['dims', 'btn-layer-dims']
  ].forEach(([key, btnId]) => {
    const btn = document.getElementById(btnId);
    btn?.addEventListener('click', () => {
      viewOpts[key] = !viewOpts[key];
      btn.setAttribute('aria-pressed', String(viewOpts[key]));
      refreshOutputsOnly();
    });
  });

  document.getElementById('btn-zoom-in')?.addEventListener('click', () => {
    viewOpts.zoom = Math.min(4.0, Math.round((viewOpts.zoom + 0.15) * 100) / 100);
    applyCanvasTransform();
  });
  document.getElementById('btn-zoom-out')?.addEventListener('click', () => {
    viewOpts.zoom = Math.max(0.25, Math.round((viewOpts.zoom - 0.15) * 100) / 100);
    applyCanvasTransform();
  });
  document.getElementById('btn-zoom-reset')?.addEventListener('click', () => {
    viewOpts.zoom = 1.0;
    viewOpts.panX = 0;
    viewOpts.panY = 0;
    applyCanvasTransform();
  });
  document.getElementById('btn-zoom-fit')?.addEventListener('click', fitCanvasToViewport);

  // Editable 6 Uji Stress Matrix Toolbar
  document.getElementById('btn-add-stress-case')?.addEventListener('click', () => {
    pushHistory();
    const list = ensureEditableStressCases();
    const vals = {};
    getEditableParamDefs(blueprint).forEach(p => {
      vals[p.key] = Number.isFinite(Number(liveValues[p.key])) ? Number(liveValues[p.key]) : Number(p.def ?? 0);
    });
    list.push({
      id: `custom_${Date.now().toString(36).slice(-4)}`,
      label: t('st.stress.defaultLabel', { idx: list.length + 1 }),
      values: vals
    });
    const grid = document.getElementById('stress-grid-container');
    if (grid) grid.dataset.cardSignature = '';
    refreshOutputsOnly();
    showToast(t('st.toast.stressAdded'));
  });
  document.getElementById('btn-reset-stress-cases')?.addEventListener('click', () => {
    pushHistory();
    delete blueprint.stressCases;
    const grid = document.getElementById('stress-grid-container');
    if (grid) grid.dataset.cardSignature = '';
    refreshOutputsOnly();
    showToast(t('st.toast.stressReset'));
  });

  // Reference SVG Overlay & Calibration Bar
  const refInp = document.getElementById('inp-ref-svg');
  const clearRefBtn = document.getElementById('btn-clear-ref');
  const refCalibBar = document.getElementById('ref-calib-bar');
  const selRefScale = document.getElementById('sel-ref-scale');
  const inpRefScale = document.getElementById('inp-ref-scale');
  const inpRefOx = document.getElementById('inp-ref-ox');
  const inpRefOy = document.getElementById('inp-ref-oy');
  const btnRefRot = document.getElementById('btn-ref-rot');
  const btnRefFlip = document.getElementById('btn-ref-flip');
  const inpRefOpacity = document.getElementById('inp-ref-opacity');
  const btnRefReset = document.getElementById('btn-ref-reset');

  const syncRefCalibUI = () => {
    if (selRefScale) selRefScale.value = refOverlayCalib.scaleMode;
    if (inpRefScale) {
      inpRefScale.hidden = refOverlayCalib.scaleMode !== 'custom';
      inpRefScale.value = String(refOverlayCalib.customScale);
    }
    if (inpRefOx) inpRefOx.value = String(refOverlayCalib.offsetX);
    if (inpRefOy) inpRefOy.value = String(refOverlayCalib.offsetY);
    if (btnRefFlip) btnRefFlip.setAttribute('aria-pressed', String(refOverlayCalib.flipX));
    if (inpRefOpacity) inpRefOpacity.value = String(refOverlayCalib.opacity);
  };

  selRefScale?.addEventListener('change', () => {
    refOverlayCalib.scaleMode = selRefScale.value;
    syncRefCalibUI();
    refreshOutputsOnly();
  });
  inpRefScale?.addEventListener('input', () => {
    const v = Number(inpRefScale.value);
    if (Number.isFinite(v) && v > 0) {
      refOverlayCalib.customScale = v;
      refreshOutputsOnly();
    }
  });
  inpRefOx?.addEventListener('input', () => {
    refOverlayCalib.offsetX = Number(inpRefOx.value) || 0;
    refreshOutputsOnly();
  });
  inpRefOy?.addEventListener('input', () => {
    refOverlayCalib.offsetY = Number(inpRefOy.value) || 0;
    refreshOutputsOnly();
  });
  btnRefRot?.addEventListener('click', () => {
    refOverlayCalib.rotate = (refOverlayCalib.rotate + 90) % 360;
    refreshOutputsOnly();
  });
  btnRefFlip?.addEventListener('click', () => {
    refOverlayCalib.flipX = !refOverlayCalib.flipX;
    syncRefCalibUI();
    refreshOutputsOnly();
  });
  inpRefOpacity?.addEventListener('input', () => {
    const op = Math.max(0.1, Math.min(1, Number(inpRefOpacity.value) || 0.4));
    refOverlayCalib.opacity = op;
    refOverlayOpacity = op;
    refreshOutputsOnly();
  });
  btnRefReset?.addEventListener('click', () => {
    refOverlayCalib = { scaleMode: 'mm', customScale: 1, offsetX: 0, offsetY: 0, rotate: 0, flipX: false, opacity: 0.4 };
    refOverlayOpacity = 0.4;
    syncRefCalibUI();
    refreshOutputsOnly();
  });

  document.getElementById('btn-ref-svg')?.addEventListener('click', () => refInp?.click());
  refInp?.addEventListener('change', async () => {
    const file = refInp.files?.[0];
    if (!file) return;
    refOverlaySvgMarkup = await file.text();
    if (clearRefBtn) clearRefBtn.hidden = false;
    if (refCalibBar) refCalibBar.hidden = false;
    syncRefCalibUI();
    refreshOutputsOnly();
    showToast(t('st.toast.overlayLoaded', { name: file.name }));
  });
  clearRefBtn?.addEventListener('click', () => {
    refOverlaySvgMarkup = '';
    if (refInp) refInp.value = '';
    clearRefBtn.hidden = true;
    if (refCalibBar) refCalibBar.hidden = true;
    refreshOutputsOnly();
  });

  // Actions
  const handleExportPackage = () => {
    syncFold3DFromHandoffIfMatching();
    const safeId = slugifyId(blueprint.id || blueprint.label || 'custom_carton');
    blueprint.id = safeId;
    try {
      const pkg = downloadTemplatePackage(blueprint);
      showToast(t('st.toast.downloadedPkg', { id: pkg.id }));
    } catch (err) {
      showToast(err?.message || 'Failed to export template package.');
    }
  };
  document.getElementById('btn-download-pkg')?.addEventListener('click', handleExportPackage);
  document.getElementById('btn-mob-download-pkg')?.addEventListener('click', () => {
    document.getElementById('mobile-actions-popover')?.hidePopover?.();
    handleExportPackage();
  });
  document.getElementById('btn-download-js')?.addEventListener('click', downloadJsDescriptor);
  document.getElementById('btn-download-code-tab')?.addEventListener('click', downloadJsDescriptor);
  document.getElementById('btn-open-3d-studio')?.addEventListener('click', () => {
    saveStudio3DHandoff(blueprint, liveValues);
    window.open('/tools/studio3d.html?from=studio', '_blank');
  });
  window.addEventListener('focus', syncFold3DFromHandoffIfMatching);
  window.addEventListener('storage', (e) => {
    if (e.key === STUDIO3D_HANDOFF_KEY) syncFold3DFromHandoffIfMatching();
  });

  document.getElementById('btn-save-catalog')?.addEventListener('click', () => {
    if (document.getElementById('btn-save-catalog')?.getAttribute('aria-disabled') === 'true') return;
    saveToCatalog();
  });

  document.getElementById('btn-copy-code')?.addEventListener('click', async () => {
    const code = generateStudioDescriptorCode(blueprint);
    try {
      await navigator.clipboard.writeText(code);
      showToast(t('st.toast.codeCopied'));
    } catch {
      showToast(t('st.toast.codeCopyManual'));
    }
  });

  // Import Dialog
  const importDlg = document.getElementById('import-dialog');
  const importFileInp = document.getElementById('inp-import-file');
  const importTxt = document.getElementById('txt-import-code');
  const importErr = document.getElementById('import-error-msg');
  importDlg?.addEventListener('close', () => { importDlg.returnValue = ''; });

  document.getElementById('btn-open-import')?.addEventListener('click', () => {
    if (importErr) importErr.textContent = '';
    if (importFileInp) importFileInp.value = '';
    if (importTxt) importTxt.value = '';
    importDlg?.showModal();
  });
  importFileInp?.addEventListener('change', async () => {
    const f = importFileInp.files?.[0];
    if (!f || !importTxt) return;
    importTxt.value = await f.text();
    if (importErr) importErr.textContent = '';
  });
  document.getElementById('btn-confirm-import')?.addEventListener('click', () => {
    const rawText = importTxt?.value || '';
    let nextBlueprint = null;
    try {
      const trimmed = rawText.trim();
      if (trimmed.startsWith('{')) {
        const parsed = JSON.parse(trimmed);
        if (parsed && parsed.format === PACKAGE_FORMAT) {
          const pkgRes = validateTemplatePackage(parsed);
          if (!pkgRes.ok) {
            if (importErr) importErr.textContent = pkgRes.error;
            return;
          }
          nextBlueprint = cloneDeep(pkgRes.pkg.blueprint);
          nextBlueprint.id = pkgRes.pkg.id;
          nextBlueprint.label = pkgRes.pkg.label;
          if (pkgRes.pkg.labelId) nextBlueprint.labelId = pkgRes.pkg.labelId;
          if (pkgRes.pkg.code) nextBlueprint.code = pkgRes.pkg.code;
          if (pkgRes.pkg.category) nextBlueprint.category = pkgRes.pkg.category;
          if (pkgRes.pkg.icon) nextBlueprint.icon = pkgRes.pkg.icon;
        }
      }
    } catch {
      // Fall through to extractBlueprintFromCode for JS or invalid JSON reporting
    }

    if (!nextBlueprint) {
      const res = extractBlueprintFromCode(rawText);
      if (!res.ok) {
        if (importErr) importErr.textContent = res.error;
        return;
      }
      nextBlueprint = res.blueprint;
    }

    pushHistory();
    editBoxId = null;
    blueprint = nextBlueprint;
    syncLiveDefaultsFromBlueprint();
    ensureValidSelection();
    renderAllPanels();
    fitCanvasToViewport();
    animateStudioPlot();
    importDlg?.close();
    showToast(t('st.toast.opening', { name: blueprint.label }));
  });

  // Copy Edge Dialog
  const copyDlg = document.getElementById('copy-edge-dialog');
  copyDlg?.addEventListener('close', () => { copyDlg.returnValue = ''; });
  document.getElementById('btn-confirm-copy-edge')?.addEventListener('click', () => {
    const all = listAllEditableEdges();
    const srcEdge = all.find(e => e.panelId === selectedTarget.panelId && e.edgeKey === selectedTarget.edgeKey);
    if (!srcEdge) {
      copyDlg?.close();
      return;
    }
    const checks = Array.from(document.querySelectorAll('#copy-edge-targets input[type="checkbox"]:checked'));
    const doMirror = Boolean(document.getElementById('chk-copy-mirror-s')?.checked);
    if (checks.length > 0) {
      pushHistory();
      checks.forEach(chk => {
        const dest = all.find(e => e.panelId === chk.dataset.panel && e.edgeKey === chk.dataset.edge);
        if (dest) {
          dest.ownerEdges[dest.edgeKey] = doMirror
            ? mirrorEdgeObjAlongS(srcEdge.edgeObj)
            : cloneDeep(srcEdge.edgeObj);
        }
      });
      renderLeftDrawer();
      refreshOutputsOnly();
      showToast(t('st.toast.copiedEdges', { mirror: doMirror ? t('st.toast.copiedMirrorSuffix') : '', count: checks.length }));
    }
    const mirChk = document.getElementById('chk-copy-mirror-s');
    if (mirChk) mirChk.checked = false;
    copyDlg?.close();
  });
}

initStudio();
