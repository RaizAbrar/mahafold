/**
 * MAHAFOLD — Studio Generator v2 Controller
 * Compact 100dvh Figma/CAD-style visual packaging dieline studio.
 */

import { clamp, round3 } from '../primitives.js';
import {
  ALLOWED_FUNCS,
  normalizeRule,
  evalRule,
  validateRule
} from './expr.js';
import {
  evaluateBlueprint,
  validateBlueprintGeometry,
  createStarterBlueprint,
  buildEvaluationScope,
  getBaseEdgeSpecs,
  walkBlueprintPanels,
  getEditableParamDefs,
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
  getBox,
  getCustomBox,
  saveCustomBox,
  updateCustomBox
} from '../registry.js';
import { bindLangSwitchers } from '../i18n.js';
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

const EDGE_TYPE_SHORT = {
  none: 'Lurus',
  arch_flap: 'Busur',
  glue: 'Lem',
  tuck_end: 'Tuck',
  dust_stepped: 'Dust',
  dust_tapered: 'Miring',
  rect_flap: 'Persegi',
  custom: 'Custom'
};

const SIDE_LABELS_ID = {
  top: 'Atas',
  bottom: 'Bawah',
  left: 'Kiri',
  right: 'Kanan',
  outer: 'Luar'
};

const SHAPE_LABELS_ID = {
  rect: 'Persegi',
  trapezoid: 'Trapesium',
  triangle: 'Limas',
  polygon: 'Poligon'
};

function getSideLabel(edgeKey) {
  if (SIDE_LABELS_ID[edgeKey]) return SIDE_LABELS_ID[edgeKey];
  if (typeof edgeKey === 'string' && /^e\d+$/.test(edgeKey)) {
    return `Sisi ${Number(edgeKey.slice(1)) + 1}`;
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
let newPanelInitShape = 'rect'; // 'rect' | 'trapezoid' | 'triangle'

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

const undoStack = [];
const redoStack = [];
const MAX_HISTORY = 40;

let activeFxBinding = null;
let lastPopoverTrigger = null;
let uidCounter = 1;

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
  const btnUndo = document.getElementById('btn-undo');
  const btnRedo = document.getElementById('btn-redo');
  if (btnUndo) btnUndo.setAttribute('aria-disabled', String(undoStack.length === 0));
  if (btnRedo) btnRedo.setAttribute('aria-disabled', String(redoStack.length === 0));
}

function showToast(msg) {
  const el = document.getElementById('studio-toast');
  if (el) el.textContent = msg;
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
    const nextLabel = isDark ? 'Ganti ke Tema Terang (Light)' : 'Ganti ke Tema Gelap (Dark)';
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
    showToast(nextTheme === 'dark' ? 'Tema Gelap (Dark) aktif' : 'Tema Terang (Light) aktif');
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
    for (const tab of tabs) {
      const isSelected = tab === targetTab;
      tab.setAttribute('aria-selected', String(isSelected));
      tab.tabIndex = isSelected ? 0 : -1;
      const panel = document.getElementById(tab.dataset.panel);
      if (panel) {
        panel.hidden = isSelected ? false : 'until-found';
      }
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

function computePolygonSampleOffset(svgRoot, pathD, bleedDist) {
  if (!bleedDist || bleedDist <= 0 || !pathD) return '';
  const tempPath = document.createElementNS(SVG_NS, 'path');
  tempPath.setAttribute('d', pathD);
  svgRoot.appendChild(tempPath);
  const totalLen = tempPath.getTotalLength();
  if (!Number.isFinite(totalLen) || totalLen <= 1) {
    tempPath.remove();
    return '';
  }

  const samples = Math.min(240, Math.max(64, Math.ceil(totalLen / 4)));
  const pts = [];
  for (let i = 0; i < samples; i++) {
    const p = tempPath.getPointAtLength((i / samples) * totalLen);
    pts.push([p.x, p.y]);
  }
  tempPath.remove();

  let area2 = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    area2 += x1 * y2 - x2 * y1;
  }
  const sign = area2 >= 0 ? 1 : -1;

  const outPts = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const pPrev = pts[(i - 1 + n) % n];
    const pCur = pts[i];
    const pNext = pts[(i + 1) % n];

    const dx1 = pCur[0] - pPrev[0];
    const dy1 = pCur[1] - pPrev[1];
    const l1 = Math.hypot(dx1, dy1) || 1;
    const nx1 = sign * (dy1 / l1);
    const ny1 = sign * (-dx1 / l1);

    const dx2 = pNext[0] - pCur[0];
    const dy2 = pNext[1] - pCur[1];
    const l2 = Math.hypot(dx2, dy2) || 1;
    const nx2 = sign * (dy2 / l2);
    const ny2 = sign * (-dx2 / l2);

    let bx = nx1 + nx2;
    let by = ny1 + ny2;
    const bLen = Math.hypot(bx, by);
    if (bLen < 1e-4) {
      outPts.push([round3(pCur[0] + nx1 * bleedDist), round3(pCur[1] + ny1 * bleedDist)]);
    } else {
      bx /= bLen;
      by /= bLen;
      const dot = Math.max(0.45, bx * nx1 + by * ny1);
      const miter = Math.min(bleedDist * 1.8, bleedDist / dot);
      outPts.push([round3(pCur[0] + bx * miter), round3(pCur[1] + by * miter)]);
    }
  }

  return outPts.map((pt, idx) => `${idx === 0 ? 'M' : 'L'}${pt[0]} ${pt[1]}`).join(' ') + ' Z';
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

      const nested = document.createElementNS(SVG_NS, 'svg');
      nested.setAttribute('x', String(round3(cx - rw / 2)));
      nested.setAttribute('y', String(round3(cy - rh / 2)));
      nested.setAttribute('width', String(round3(rw)));
      nested.setAttribute('height', String(round3(rh)));
      nested.setAttribute('viewBox', `${vx} ${vy} ${rw} ${rh}`);
      nested.setAttribute('opacity', String(refOverlayOpacity));
      nested.style.pointerEvents = 'none';
      Array.from(srcSvg.childNodes).forEach(ch => {
        nested.appendChild(document.importNode(ch, true));
      });
      gRoot.appendChild(nested);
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
      const bleedD = computePolygonSampleOffset(svg, outlinePaths[0], bleed);
      if (bleedD) {
        const bp = document.createElementNS(SVG_NS, 'path');
        bp.setAttribute('d', bleedD);
        bp.setAttribute('class', 'st-bleed');
        gRoot.appendChild(bp);
      }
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
      title.textContent = `Pilih Panel ${ph.name}`;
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
        showToast(`Panel: ${ph.name}`);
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
      title.textContent = `Edit ${eh.panelName} — Sisi ${getSideLabel(eh.edgeKey)}`;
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
        showToast(`${eh.panelName} — Sisi ${getSideLabel(eh.edgeKey)}`);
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

  applyCanvasTransform();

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
    lblInp.setAttribute('aria-label', `Nama uji ukuran ${idx + 1}`);
    lblInp.value = item.label || `Uji #${idx + 1}`;
    lblInp.addEventListener('input', () => {
      const list = ensureEditableStressCases();
      if (list[idx]) list[idx].label = lblInp.value;
    });

    const applyBtn = document.createElement('button');
    applyBtn.type = 'button';
    applyBtn.className = 'st-icon-btn st-icon-btn--outlined';
    applyBtn.style.minBlockSize = '24px';
    applyBtn.style.padding = '0 6px';
    applyBtn.title = 'Terapkan ukuran ini ke Kanvas Utama';
    applyBtn.textContent = 'Pakai';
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
      showToast(`Ukuran "${item.label || `Uji #${idx + 1}`}" diterapkan ke Kanvas`);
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
      delBtn.title = 'Hapus kartu uji ini';
      delBtn.setAttribute('aria-label', `Hapus ${item.label}`);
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
      inp.className = 'stress-dim-inp';
      inp.min = String(pMin);
      inp.max = String(pMax);
      inp.step = String(pStep);
      inp.setAttribute('aria-label', `${k} untuk ${item.label}`);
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
        ? `<span class="c-sec-title" style="color:var(--st-ok);">GEOMETRI VALID · ${escHtml(openTxt)}</span>`
        : `<span class="c-sec-title" style="color:var(--st-danger);">${escHtml(nextItem.issues.join('; '))}</span>`;

      let guardHtml = '';
      if ((blueprint.constraints?.length || 0) > 0) {
        if (nextItem.constraintErrors?.length > 0) {
          guardHtml = `<span class="c-sec-title" style="color:var(--st-danger);">GUARDRAIL DITOLAK: ${escHtml(nextItem.constraintErrors.join(' · '))}</span>`;
        } else if (nextItem.constraintWarnings?.length > 0) {
          guardHtml = `<span class="c-sec-title" style="color:var(--st-warn);">PERINGATAN: ${escHtml(nextItem.constraintWarnings.join(' · '))}</span>`;
        } else {
          guardHtml = `<span class="c-sec-title" style="color:var(--st-ok);">GUARDRAIL LOLOS</span>`;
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
  if (toggleBtn) toggleBtn.textContent = isTiers ? 'Mode Rumus' : 'Mode Tabel';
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
      ['min(a,b)', 'max(a,b)', 'atand(x)', 'tand(x)', 'sqrt(x)', 'PI'].forEach(fn => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'pop-chip';
        b.textContent = fn;
        b.addEventListener('click', () => {
          pushHistory();
          const curRule = normalizeRule(getRule(), 0);
          const curTxt = curRule.mode === 'fixed' ? String(curRule.value) : curRule.expr;
          const insert = fn.replace('a,b', `${curTxt || '0'}, `).replace('(x)', `(${curTxt || '0'})`);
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
    selRow.innerHTML = `<label for="${selId}" class="c-sec-title">Patokan:</label>`;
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
        <button type="button" class="st-icon-btn" title="Hapus baris">${STUDIO_ICONS.trash}</button>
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
    addBtn.textContent = '+ Tambah Baris Ukuran';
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
      <label for="${elseId}" class="c-sec-title">Ukuran Lebih Besar &rarr;</label>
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
  fxBtn.setAttribute('aria-label', `Asisten rumus untuk ${label}`);
  fxBtn.title = `Buka asisten rumus, variabel & batas Min/Maks (${label})`;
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
      showToast(`Rumus "${label}": ${vRes.error}`);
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
  showToast(`Panel "${child.name}" ditambahkan ke ${entry.name} · ${edgeLabel}`);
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
    titleEl.textContent = targetEntry ? `Tambah dari ${targetEntry.name}` : 'Tambah Panel';
  }

  const renderPopBody = () => {
    bodyEl.innerHTML = '';

    // Initial shape quick selector
    const shapeWrap = document.createElement('div');
    shapeWrap.style.display = 'flex';
    shapeWrap.style.flexDirection = 'column';
    shapeWrap.style.gap = '4px';
    shapeWrap.innerHTML = `<span class="c-sec-title">Bentuk Awal Panel</span>`;
    const shapeBar = document.createElement('div');
    shapeBar.className = 'dir-icon-bar';
    shapeBar.style.gridTemplateColumns = 'repeat(3, minmax(0, 1fr))';
    [
      { key: 'rect', label: 'Persegi' },
      { key: 'trapezoid', label: 'Trapesium' },
      { key: 'triangle', label: 'Limas' }
    ].forEach(sh => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'dir-icon-btn';
      b.setAttribute('aria-pressed', String(newPanelInitShape === sh.key));
      b.textContent = sh.label;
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
        primBtn.textContent = `+ Tempel di Sisi ${selSpec.label} (Terpilih)`;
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
      stripBtn.textContent = '+ Panel Strip Baru (Urutan Kanan)';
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
        showToast(`Panel "${newPanel.name}" ditambahkan ke strip`);
      });
      bodyEl.appendChild(stripBtn);
    }

    // Attach child panel to any free edge of the selected panel
    if (targetEntry && targetEntry.freeEdgeSpecs.length > 0) {
      const lbl = document.createElement('span');
      lbl.className = 'c-sec-title';
      lbl.textContent = `Tempel Panel Anak pada ${targetEntry.name}`;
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
        if (isOccupied) {
          btn.setAttribute('aria-disabled', 'true');
          btn.innerHTML = `<span>Sisi ${escHtml(spec.label)}</span><span class="tree-tag">Terisi: ${escHtml(existing.name || existing.id || '')}</span>`;
        } else {
          btn.innerHTML = `<span>+ Tempel di Sisi ${escHtml(spec.label)}</span><span class="tree-tag">Kosong</span>`;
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
  if (ws) {
    ws.classList.toggle('is-left-collapsed', isLeftCollapsed);
    ws.classList.toggle('is-right-collapsed', isRightCollapsed);
  }
  const reopenBtn = document.getElementById('btn-expand-right');
  if (reopenBtn) {
    reopenBtn.hidden = !isRightCollapsed;
  }
}

function setLeftSection(section, toggleCollapseIfSame = true) {
  if (activeRailSection === section && toggleCollapseIfSame) {
    isLeftCollapsed = !isLeftCollapsed;
  } else {
    activeRailSection = section;
    isLeftCollapsed = false;
  }

  document.querySelectorAll('#left-icon-rail .st-rail-btn').forEach(btn => {
    const isAct = !isLeftCollapsed && btn.dataset.section === activeRailSection;
    btn.setAttribute('aria-pressed', String(isAct));
  });

  syncWorkspaceCollapseClasses();
  renderLeftDrawer();
  if (!isLeftCollapsed) animateStudioDrawerChange();
}

function openRightInspectorIfCollapsed() {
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
    if (titleEl) titleEl.textContent = 'Panel & Sisi';
    if (addBtn) {
      addBtn.hidden = false;
      addBtn.setAttribute('aria-label', 'Tambah Panel Baru');
      addBtn.title = 'Tambah Panel Baru dari Panel Terpilih';
      addBtn.onclick = () => openAddPanelPopover(addBtn);
    }

    // Topology Compact Switcher
    const topoRow = document.createElement('div');
    topoRow.style.display = 'grid';
    topoRow.style.gridTemplateColumns = '1fr 1fr';
    topoRow.style.gap = '4px';
    [
      { key: 'strip', label: 'Strip', icon: STUDIO_ICONS.strip },
      { key: 'tray', label: 'Tray', icon: STUDIO_ICONS.tray }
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
          label: 'Tinggi Strip',
          getRule: () => blueprint.stripHeightRule ?? 'H',
          setRule: r => { blueprint.stripHeightRule = r; },
          scope
        })
      );
    }

    // Recursive Panel Tree Outliner
    const allEntries = walkBlueprintPanels(blueprint);
    const allEdges = listAllEditableEdges();

    const renderTreeNode = (entry) => {
      const grp = document.createElement('div');
      grp.className = 'tree-group';

      const pRow = document.createElement('div');
      pRow.className = 'tree-panel-row';

      const pBtn = document.createElement('button');
      pBtn.type = 'button';
      const pSel = selectedTarget.kind === 'panel' && selectedTarget.panelId === entry.id;
      pBtn.className = `tree-panel-btn ${pSel ? 'is-selected' : ''}`;

      let tagTxt = '';
      const shapeKey = entry.node?.shape || 'rect';
      if (entry.role === 'base') {
        tagTxt = shapeKey === 'polygon'
          ? `${clamp(Math.round(Number(entry.node?.sides) || 6), 3, 12)} Sisi`
          : (SHAPE_LABELS_ID[shapeKey] || 'Alas');
      } else if (entry.role === 'strip') {
        const wVal = round3(evalRule(entry.node?.wRule, scope, 80));
        tagTxt = shapeKey !== 'rect' ? `${wVal} · ${SHAPE_LABELS_ID[shapeKey] || shapeKey}` : `${wVal}`;
      } else {
        const dVal = round3(evalRule(entry.node?.depthRule ?? 'H', scope, scope.H || 50));
        tagTxt = shapeKey !== 'rect' ? `${dVal} · ${SHAPE_LABELS_ID[shapeKey] || shapeKey}` : `${dVal}`;
      }

      pBtn.innerHTML = `<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escHtml(entry.name)}</span><span class="tree-tag ${pSel ? 'tree-tag--active' : ''}">${escHtml(tagTxt)}</span>`;
      pBtn.addEventListener('click', () => {
        selectedTarget = { kind: 'panel', panelId: entry.id, edgeKey: null, cutoutId: null, seamId: null, seamLabel: '' };
        openRightInspectorIfCollapsed();
        renderLeftDrawer();
        renderRightInspector();
        refreshOutputsOnly();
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
        delB.setAttribute('aria-label', `Hapus ${entry.name}`);
        delB.title = `Hapus ${entry.name}`;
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

      const panelEdges = allEdges.filter(e => e.panelId === entry.id);
      panelEdges.forEach(item => {
        const eBtn = document.createElement('button');
        eBtn.type = 'button';
        const isSel = selectedTarget.kind === 'edge' && selectedTarget.panelId === item.panelId && selectedTarget.edgeKey === item.edgeKey;
        eBtn.className = `tree-edge-btn ${isSel ? 'is-selected' : ''}`;
        const tKey = item.edgeObj?.type || 'none';
        const sideLabel = item.edgeLabel || getSideLabel(item.edgeKey);
        eBtn.innerHTML = `
          <span>Sisi ${escHtml(sideLabel)}</span>
          <span class="tree-tag ${tKey !== 'none' ? 'tree-tag--active' : ''}">${escHtml(EDGE_TYPE_SHORT[tKey] || tKey)}</span>
        `;
        eBtn.addEventListener('click', () => {
          selectedTarget = { kind: 'edge', panelId: item.panelId, edgeKey: item.edgeKey, cutoutId: null, seamId: null, seamLabel: '' };
          openRightInspectorIfCollapsed();
          renderLeftDrawer();
          renderRightInspector();
          refreshOutputsOnly();
        });
        grp.appendChild(eBtn);
      });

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
    if (titleEl) titleEl.textContent = 'Lipatan & Dalam';
    if (addBtn) addBtn.hidden = true;

    const previewGeom = evaluateBlueprint(blueprint, liveValues, { includeHitMap: true });
    const seamFolds = previewGeom?.hitMap?.seamFolds || [];

    const seamSec = document.createElement('div');
    seamSec.className = 'tree-group';
    seamSec.innerHTML = `<div class="tree-panel-row"><span class="c-sec-title">Garis Lipat Antar Panel</span></div>`;
    if (seamFolds.length === 0) {
      const p = document.createElement('p');
      p.className = 'c-hint';
      p.style.padding = '6px';
      p.textContent = 'Belum ada garis sambungan antar panel.';
      seamSec.appendChild(p);
    } else {
      seamFolds.forEach(sf => {
        const b = document.createElement('button');
        b.type = 'button';
        const isSel = selectedTarget.kind === 'seamFold' && selectedTarget.seamId === sf.id;
        b.className = `tree-edge-btn ${isSel ? 'is-selected' : ''}`;
        const tag = !sf.enabled ? 'Mati' : (sf.mode === 'cut' ? 'Potong' : 'Lipat');
        b.innerHTML = `<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escHtml(sf.label)}</span><span class="tree-tag">${tag}</span>`;
        b.addEventListener('click', () => {
          selectedTarget = { kind: 'seamFold', panelId: null, edgeKey: null, cutoutId: null, seamId: sf.id, seamLabel: sf.label };
          openRightInspectorIfCollapsed();
          renderLeftDrawer();
          renderRightInspector();
          refreshOutputsOnly();
        });
        seamSec.appendChild(b);
      });
    }
    body.appendChild(seamSec);

    if (!Array.isArray(blueprint.cutouts)) blueprint.cutouts = [];
    const cutSec = document.createElement('div');
    cutSec.className = 'tree-group';
    cutSec.innerHTML = `<div class="tree-panel-row"><span class="c-sec-title">Garis &amp; Lubang Dalam</span></div>`;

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
      btn.textContent = cItem.name || `Item #${idx + 1}`;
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
      delB.setAttribute('aria-label', `Hapus ${cItem.name}`);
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
      { shape: 'line', layer: 'fold', title: '+ Lipat' },
      { shape: 'line', layer: 'cut', title: '+ Slit' },
      { shape: 'rect', layer: 'cut', title: '+ Kotak' },
      { shape: 'stadium', layer: 'cut', title: '+ Handle' },
      { shape: 'circle', layer: 'cut', title: '+ Lubang' }
    ].forEach(preset => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'st-icon-btn st-icon-btn--outlined';
      b.textContent = preset.title;
      b.addEventListener('click', () => {
        pushHistory();
        const cid = `cut_${Date.now().toString(36).slice(-4)}`;
        blueprint.cutouts.push({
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
          radiusRule: { mode: 'fixed', value: 4 }
        });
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
    if (titleEl) titleEl.textContent = 'Parameter & fx';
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
    paramSec.innerHTML = `<div class="c-sec-head"><span class="c-sec-title">Parameter Input Ukuran</span><button type="button" class="st-icon-btn" id="btn-add-param" title="Tambah parameter input baru selain L, W, H">${STUDIO_ICONS.plus}</button></div>`;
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
        label: `Ukuran ${idx}`,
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
      showToast(`Parameter input "${newKey}" ditambahkan.`);
    });

    const coreHint = document.createElement('p');
    coreHint.className = 'c-hint';
    coreHint.textContent = 'L, W, H selalu tersedia. Klik + untuk menambah input ukuran tambahan (mis. L_atas, rim, sudut).';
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
          <button type="button" class="st-icon-btn" style="min-inline-size:22px;min-block-size:22px;padding:0;" aria-label="Hapus parameter ${escHtml(pItem.key)}" title="Hapus parameter">${STUDIO_ICONS.trash}</button>
        </div>
        <input type="text" id="${plId}" class="c-input" value="${escHtml(pItem.label || pItem.key)}" aria-label="Label tampilan" placeholder="Label tampilan (mis. Lebar Atas)">
        <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;">
          <div>
            <label for="${pdId}" class="c-sec-title">Default</label>
            <input type="number" id="${pdId}" class="c-input" step="any" value="${Number.isFinite(Number(pItem.def)) ? Number(pItem.def) : 30}">
          </div>
          <div>
            <label for="${pminId}" class="c-sec-title">Min</label>
            <input type="number" id="${pminId}" class="c-input" step="any" value="${Number.isFinite(Number(pItem.min)) ? Number(pItem.min) : 0}">
          </div>
          <div>
            <label for="${pmaxId}" class="c-sec-title">Maks</label>
            <input type="number" id="${pmaxId}" class="c-input" step="any" value="${Number.isFinite(Number(pItem.max)) ? Number(pItem.max) : 2000}">
          </div>
        </div>
      `;

      pCard.querySelector(`#${pkId}`).addEventListener('change', (e) => {
        const clean = e.target.value.replace(/[^a-zA-Z0-9_]/g, '');
        if (!clean || /^[0-9]/.test(clean) || RESERVED_KEYS.has(clean)) {
          e.target.value = pItem.key;
          showToast('Nama parameter tidak valid atau bentrok dengan kata cadangan.');
          return;
        }
        if (clean === pItem.key) return;
        const dup = blueprint.params.some(p => p !== pItem && p?.key === clean) ||
          blueprint.variables.some(v => v?.key === clean);
        if (dup) {
          e.target.value = pItem.key;
          showToast(`Nama "${clean}" sudah dipakai.`);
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
    varSec.innerHTML = `<div class="c-sec-head"><span class="c-sec-title">Variabel Rumus Bantu (fx)</span><button type="button" class="st-icon-btn" id="btn-add-fx-var" title="Tambah variabel rumus bantu">${STUDIO_ICONS.plus}</button></div>`;
    varSec.querySelector('#btn-add-fx-var').addEventListener('click', () => {
      pushHistory();
      const n = (blueprint.variables?.length || 0) + 1;
      blueprint.variables.push({
        key: `var${n}`,
        label: `Variabel ${n}`,
        rule: { mode: 'formula', expr: '0.5 * W', minExpr: '', maxExpr: '' }
      });
      renderAllPanels();
    });

    if (blueprint.variables.length === 0) {
      const hint = document.createElement('p');
      hint.className = 'c-hint';
      hint.textContent = 'Klik + untuk membuat variabel rumus turunan (mis. dustH, lidT).';
      varSec.appendChild(hint);
    }

    blueprint.variables.forEach((vItem, idx) => {
      const card = document.createElement('div');
      card.className = 'rule-card';
      const kId = nextUid('vk');
      card.innerHTML = `
        <div class="c-sec-head">
          <input type="text" id="${kId}" class="c-input" style="max-width:110px;font-family:var(--f-mono);font-weight:600;" autocorrect="off" autocapitalize="none" spellcheck="false" value="${escHtml(vItem.key)}" aria-label="Nama variabel">
          <button type="button" class="st-icon-btn" style="min-inline-size:22px;min-block-size:22px;padding:0;" aria-label="Hapus variabel ${escHtml(vItem.key)}" title="Hapus variabel">${STUDIO_ICONS.trash}</button>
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
          label: 'Nilai',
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
  if (titleEl) titleEl.textContent = 'Info & Batas';
  if (addBtn) addBtn.hidden = true;

  const metaCard = document.createElement('div');
  metaCard.className = 'c-sec';
  metaCard.innerHTML = `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:5px;">
      <div>
        <label for="inp-meta-label" class="c-sec-title">Name (EN)</label>
        <input type="text" id="inp-meta-label" class="c-input" value="${escHtml(blueprint.label || '')}">
      </div>
      <div>
        <label for="inp-meta-label-id" class="c-sec-title">Nama (ID)</label>
        <input type="text" id="inp-meta-label-id" class="c-input" placeholder="Bahasa Indonesia" value="${escHtml(blueprint.labelId || '')}">
      </div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:5px;">
      <div>
        <label for="inp-meta-role" class="c-sec-title">Type (EN)</label>
        <input type="text" id="inp-meta-role" class="c-input" value="${escHtml(blueprint.role || 'STUDIO / CARTON')}">
      </div>
      <div>
        <label for="inp-meta-role-id" class="c-sec-title">Tipe (ID)</label>
        <input type="text" id="inp-meta-role-id" class="c-input" placeholder="KARTON / STUDIO" value="${escHtml(blueprint.roleId || '')}">
      </div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:5px;">
      <div>
        <label for="inp-meta-id" class="c-sec-title">ID (.js)</label>
        <input type="text" id="inp-meta-id" class="c-input" autocorrect="off" autocapitalize="none" spellcheck="false" value="${escHtml(blueprint.id || '')}" ${editBoxId ? 'readonly' : ''}>
      </div>
      <div>
        <label for="inp-meta-code" class="c-sec-title">Kode</label>
        <input type="text" id="inp-meta-code" class="c-input" autocorrect="off" autocapitalize="none" spellcheck="false" value="${escHtml(blueprint.code || 'DL-STU-001')}">
      </div>
    </div>
    <div>
      <label for="sel-meta-bleed" class="c-sec-title">Mode Bleed</label>
      <select id="sel-meta-bleed" class="c-select">
        <option value="offset" ${blueprint.bleedMode !== 'bbox' ? 'selected' : ''}>Ikuti Kontur (Offset)</option>
        <option value="bbox" ${blueprint.bleedMode === 'bbox' ? 'selected' : ''}>Kotak Luar (BBox)</option>
      </select>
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
  metaCard.querySelector('#sel-meta-bleed').addEventListener('change', (e) => {
    blueprint.bleedMode = e.target.value;
    refreshOutputsOnly();
  });
  body.appendChild(metaCard);

  if (!Array.isArray(blueprint.constraints)) blueprint.constraints = [];
  else blueprint.constraints = normalizeRules(blueprint.constraints);

  const rulesCard = document.createElement('div');
  rulesCard.className = 'c-sec';
  rulesCard.innerHTML = `<div class="c-sec-head"><span class="c-sec-title">Aturan Batas / Guardrail (${blueprint.constraints.length})</span><button type="button" class="st-icon-btn" id="btn-add-rule" title="Tambah aturan guardrail (mis. W >= 2 × H)">${STUDIO_ICONS.plus}</button></div>`;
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
    emptyHint.textContent = 'Klik + untuk menambah guardrail (mis. W >= 2 × H).';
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
      <select class="c-select" aria-label="Jenis guardrail ${idx + 1}">
        <option value="rel" ${m.kind === 'rel' ? 'selected' : ''}>Relasi 2 Ukuran</option>
        <option value="bound" ${m.kind === 'bound' ? 'selected' : ''}>Batas Angka</option>
      </select>
      <select class="c-select" aria-label="Tingkat batas ${idx + 1}">
        <option value="error" ${rule.severity !== 'warn' ? 'selected' : ''}>Error</option>
        <option value="warn" ${rule.severity === 'warn' ? 'selected' : ''}>Warn</option>
      </select>
      <button type="button" class="st-icon-btn" style="min-inline-size:22px;min-block-size:22px;padding:0;" title="Hapus aturan">${STUDIO_ICONS.trash}</button>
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
    msgInp.setAttribute('aria-label', `Pesan aturan batas ${idx + 1}`);
    msgInp.value = rule.message || '';
    const syncMsgPlaceholder = () => {
      msgInp.placeholder = describeConstraint(rule) || 'Pesan batas...';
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
        <input type="number" class="c-input" step="any" value="${m.factor}" aria-label="Faktor pengali" style="text-align:center;">
        <span class="c-sec-title" style="text-align:center;">&times;</span>
        <select class="c-select" aria-label="Parameter pembanding">${pOpts(m.p2)}</select>
      `;
      const [p1Sel, opSel, facInp, , p2Sel] = exprRow.children;
      const offRow = document.createElement('div');
      offRow.style.display = 'grid';
      offRow.style.gridTemplateColumns = 'auto 1fr';
      offRow.style.gap = '4px';
      offRow.style.alignItems = 'center';
      offRow.innerHTML = `
        <span class="c-sec-title">+ Offset (mm)</span>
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

// ---------- Right Contextual Inspector ----------
function renderEdgeFoldSubTab(body, att, scope) {
  const card = document.createElement('div');
  card.className = 'c-sec';
  const chkBase = nextUid('flap-base-crease');
  card.innerHTML = `
    <label class="c-check-row" for="${chkBase}">
      <input type="checkbox" class="st-check" id="${chkBase}" ${att.hasCrease !== false ? 'checked' : ''}>
      <span>Garis Lipat Merah Pangkal Sisi</span>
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
        label: 'Lengkungan (+ / −)',
        getRule: () => att.creaseBulgeRule ?? 0,
        setRule: r => { att.creaseBulgeRule = r; },
        scope,
        extraVars: ['edgeLen']
      })
    );
    card.appendChild(
      createSmartRuleRow({
        label: 'Mundur Awal',
        getRule: () => att.creaseStartInset ?? 0,
        setRule: r => { att.creaseStartInset = r; },
        scope,
        extraVars: ['edgeLen']
      })
    );
    card.appendChild(
      createSmartRuleRow({
        label: 'Mundur Akhir',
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
  headBar.className = 'c-sec-head';
  headBar.innerHTML = `<span class="c-sec-title">Garis Tambahan Flap (${att.extraFolds.length})</span>`;

  const btnGroup = document.createElement('div');
  btnGroup.style.display = 'flex';
  btnGroup.style.gap = '4px';

  const btnAcross = document.createElement('button');
  btnAcross.type = 'button';
  btnAcross.className = 'st-icon-btn st-icon-btn--outlined';
  btnAcross.style.minBlockSize = '24px';
  btnAcross.textContent = '+ Melintang';
  btnAcross.addEventListener('click', () => {
    pushHistory();
    att.extraFolds.push({
      kind: 'across',
      layer: 'fold',
      dRule: { mode: 'fixed', value: 15 },
      startInsetRule: { mode: 'fixed', value: 0 },
      endInsetRule: { mode: 'fixed', value: 0 },
      bulgeRule: { mode: 'fixed', value: 0 }
    });
    expandedExtraFoldIdx = att.extraFolds.length - 1;
    renderRightInspector();
    refreshOutputsOnly();
  });

  const btnDiag = document.createElement('button');
  btnDiag.type = 'button';
  btnDiag.className = 'st-icon-btn st-icon-btn--outlined';
  btnDiag.style.minBlockSize = '24px';
  btnDiag.textContent = '+ Miring';
  btnDiag.addEventListener('click', () => {
    pushHistory();
    att.extraFolds.push({
      kind: 'segment',
      segMode: 'angle',
      layer: 'fold',
      mirror: false,
      s1Rule: { mode: 'fixed', value: 0 },
      d1Rule: { mode: 'fixed', value: 0 },
      lengthRule: { mode: 'fixed', value: 25 },
      angleRule: { mode: 'fixed', value: 45 },
      bulgeRule: { mode: 'fixed', value: 0 }
    });
    expandedExtraFoldIdx = att.extraFolds.length - 1;
    renderRightInspector();
    refreshOutputsOnly();
  });

  btnGroup.appendChild(btnAcross);
  btnGroup.appendChild(btnDiag);
  headBar.appendChild(btnGroup);
  body.appendChild(headBar);

  att.extraFolds.forEach((ef, idx) => {
    const isOpen = expandedExtraFoldIdx === idx;
    const item = document.createElement('div');
    item.className = `step-item ${isOpen ? 'is-open' : ''}`;

    const summary = document.createElement('div');
    summary.className = 'step-summary';
    const sumBtn = document.createElement('button');
    sumBtn.type = 'button';
    sumBtn.className = 'step-summary-btn';
    const kindLabel = (ef.kind || 'across') === 'across' ? 'Melintang' : 'Miring';
    const layerLabel = ef.layer === 'cut' ? 'Potong' : 'Lipat';
    sumBtn.textContent = `#${idx + 1} ${kindLabel} · ${layerLabel}`;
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
    delB.setAttribute('aria-label', `Hapus garis flap #${idx + 1}`);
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
        <select id="${kId}" class="c-select" aria-label="Bentuk garis">
          <option value="across" ${(ef.kind || 'across') === 'across' ? 'selected' : ''}>Melintang</option>
          <option value="segment" ${ef.kind === 'segment' ? 'selected' : ''}>Bebas / Miring</option>
        </select>
        <select id="${lId}" class="c-select" aria-label="Jenis pisau">
          <option value="fold" ${ef.layer !== 'cut' ? 'selected' : ''}>Lipat (Merah)</option>
          <option value="cut" ${ef.layer === 'cut' ? 'selected' : ''}>Potong (Biru)</option>
        </select>
      `;
      topGrid.querySelector(`#${kId}`).addEventListener('change', (e) => {
        pushHistory();
        ef.kind = e.target.value;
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

      if ((ef.kind || 'across') === 'across') {
        sBody.appendChild(createSmartRuleRow({ label: 'Jarak Keluar', getRule: () => ef.dRule ?? 15, setRule: r => { ef.dRule = r; }, scope, extraVars: ['edgeLen'] }));
        sBody.appendChild(createSmartRuleRow({ label: 'Mundur Awal', getRule: () => ef.startInsetRule ?? 0, setRule: r => { ef.startInsetRule = r; }, scope, extraVars: ['edgeLen'] }));
        sBody.appendChild(createSmartRuleRow({ label: 'Mundur Akhir', getRule: () => ef.endInsetRule ?? 0, setRule: r => { ef.endInsetRule = r; }, scope, extraVars: ['edgeLen'] }));
      } else {
        const mirId = nextUid('ef-mir');
        const smId = nextUid('ef-sm');
        const optRow = document.createElement('div');
        optRow.style.display = 'flex';
        optRow.style.alignItems = 'center';
        optRow.style.justifyContent = 'space-between';
        optRow.style.gap = '6px';
        optRow.innerHTML = `
          <select id="${smId}" class="c-select" style="flex:1;" aria-label="Mode ujung">
            <option value="angle" ${ef.segMode !== 'points' ? 'selected' : ''}>Panjang + Sudut</option>
            <option value="points" ${ef.segMode === 'points' ? 'selected' : ''}>Titik (s2, d2)</option>
          </select>
          <label class="c-check-row" for="${mirId}">
            <input type="checkbox" class="st-check" id="${mirId}" ${ef.mirror ? 'checked' : ''}>
            <span>Mirror</span>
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

        sBody.appendChild(createSmartRuleRow({ label: 'Mulai s1', getRule: () => ef.s1Rule ?? 0, setRule: r => { ef.s1Rule = r; }, scope, extraVars: ['edgeLen'] }));
        sBody.appendChild(createSmartRuleRow({ label: 'Mulai d1', getRule: () => ef.d1Rule ?? 0, setRule: r => { ef.d1Rule = r; }, scope, extraVars: ['edgeLen'] }));
        if (ef.segMode === 'points') {
          sBody.appendChild(createSmartRuleRow({ label: 'Tujuan s2', getRule: () => ef.s2Rule ?? 'edgeLen', setRule: r => { ef.s2Rule = r; }, scope, extraVars: ['edgeLen'] }));
          sBody.appendChild(createSmartRuleRow({ label: 'Tujuan d2', getRule: () => ef.d2Rule ?? 20, setRule: r => { ef.d2Rule = r; }, scope, extraVars: ['edgeLen'] }));
        } else {
          sBody.appendChild(createSmartRuleRow({ label: 'Panjang', getRule: () => ef.lengthRule ?? 20, setRule: r => { ef.lengthRule = r; }, scope, extraVars: ['edgeLen'] }));
          sBody.appendChild(createSmartRuleRow({ label: 'Sudut', getRule: () => ef.angleRule ?? 45, setRule: r => { ef.angleRule = r; }, scope, extraVars: ['edgeLen'], unit: '°' }));
        }
      }

      sBody.appendChild(createSmartRuleRow({ label: 'Lengkungan', getRule: () => ef.bulgeRule ?? 0, setRule: r => { ef.bulgeRule = r; }, scope, extraVars: ['edgeLen'] }));
      item.appendChild(sBody);
    }

    body.appendChild(item);
  });
}

function describeCustomStepSummary(seg, idx, scope) {
  const kind = seg.kind || 'dir';
  const rVal = round3(evalRule(seg.radius ?? 0, scope, 0));
  const rTxt = rVal > 0 ? ` · r${rVal}` : '';
  if (kind === 'dir') {
    const dirChar = { out: '↑', forward: '→', in: '↓', back: '←' }[seg.dir || 'out'] || '↑';
    const lenVal = round3(evalRule(seg.length ?? 20, scope, 20));
    return `#${idx + 1} ${dirChar} ${lenVal}${rTxt}`;
  }
  if (kind === 'angle') {
    const angVal = round3(evalRule(seg.angle ?? 15, scope, 15));
    const spanVal = round3(evalRule(seg.span ?? seg.length ?? 20, scope, 20));
    return `#${idx + 1} ↗ ${angVal}° · ${spanVal}${rTxt}`;
  }
  if (kind === 'delta') {
    const dsVal = round3(evalRule(seg.ds ?? 0, scope, 0));
    const ddVal = round3(evalRule(seg.dd ?? 0, scope, 0));
    return `#${idx + 1} Δ(${dsVal}, ${ddVal})${rTxt}`;
  }
  return `#${idx + 1} Patokan ${seg.anchorRef || 'end'}${rTxt}`;
}

function renderPanelShapeControls(body, node, scope) {
  const shapeCard = document.createElement('div');
  shapeCard.className = 'c-sec';
  const shId = nextUid('pn-sh');
  const curShape = node.shape || 'rect';
  shapeCard.innerHTML = `
    <label for="${shId}" class="c-sec-title">Bentuk Panel</label>
    <select id="${shId}" class="c-select" aria-label="Bentuk panel">
      <option value="rect" ${curShape === 'rect' ? 'selected' : ''}>Persegi Panjang</option>
      <option value="trapezoid" ${curShape === 'trapezoid' ? 'selected' : ''}>Trapesium (Mengerucut / Melebar)</option>
      <option value="triangle" ${curShape === 'triangle' ? 'selected' : ''}>Segitiga (Limas)</option>
    </select>
  `;
  shapeCard.querySelector(`#${shId}`).addEventListener('change', (e) => {
    pushHistory();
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
    tmSel.setAttribute('aria-label', 'Mode ukuran trapesium');
    tmSel.innerHTML = `
      <option value="outer_width" ${taperMode !== 'angles' ? 'selected' : ''}>Berdasarkan Lebar Ujung</option>
      <option value="angles" ${taperMode === 'angles' ? 'selected' : ''}>Berdasarkan Sudut Miring (&deg;)</option>
    `;
    tmSel.addEventListener('change', (e) => {
      pushHistory();
      node.taperMode = e.target.value;
      renderRightInspector();
      refreshOutputsOnly();
    });
    shapeCard.appendChild(tmSel);

    if (taperMode === 'angles') {
      shapeCard.appendChild(createSmartRuleRow({ label: 'Sudut Kiri', getRule: () => node.angleLeftRule ?? 0, setRule: r => { node.angleLeftRule = r; }, scope, extraVars: ['baseLen', 'edgeLen'], unit: '°' }));
      shapeCard.appendChild(createSmartRuleRow({ label: 'Sudut Kanan', getRule: () => node.angleRightRule ?? 0, setRule: r => { node.angleRightRule = r; }, scope, extraVars: ['baseLen', 'edgeLen'], unit: '°' }));
      const hint = document.createElement('p');
      hint.className = 'c-hint';
      hint.textContent = 'Positif = melebar keluar, Negatif = mengerucut masuk.';
      shapeCard.appendChild(hint);
    } else {
      shapeCard.appendChild(createSmartRuleRow({ label: 'Lebar Ujung', getRule: () => node.outerWidthRule ?? 'baseLen', setRule: r => { node.outerWidthRule = r; }, scope, extraVars: ['baseLen', 'edgeLen'] }));
      shapeCard.appendChild(createSmartRuleRow({ label: 'Geser Ujung', getRule: () => node.topShiftRule ?? 0, setRule: r => { node.topShiftRule = r; }, scope, extraVars: ['baseLen', 'edgeLen'] }));
    }
  } else if (curShape === 'triangle') {
    shapeCard.appendChild(createSmartRuleRow({ label: 'Geser Puncak', getRule: () => node.apexOffsetRule ?? 0, setRule: r => { node.apexOffsetRule = r; }, scope, extraVars: ['baseLen', 'edgeLen'] }));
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
        <span>Tampilkan Garis Sambungan Ini</span>
      </label>
      <select id="${selMode}" class="c-select" aria-label="Jenis garis sambungan">
        <option value="fold" ${cfg.mode !== 'cut' ? 'selected' : ''}>Garis Lipat (Merah Putus-Putus)</option>
        <option value="cut" ${cfg.mode === 'cut' ? 'selected' : ''}>Garis Potong / Slit (Biru)</option>
      </select>
      <button type="button" class="st-icon-btn st-icon-btn--outlined" id="btn-reset-seam">${STUDIO_ICONS.reset}<span>Reset Bawaan</span></button>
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
    rulesSec.appendChild(createSmartRuleRow({ label: 'Geser (Offset)', getRule: () => cfg.offsetRule ?? 0, setRule: r => { cfg.offsetRule = r; }, scope, extraVars: ['seamLen'] }));
    rulesSec.appendChild(createSmartRuleRow({ label: 'Lengkungan', getRule: () => cfg.bulgeRule ?? 0, setRule: r => { cfg.bulgeRule = r; }, scope, extraVars: ['seamLen'] }));
    rulesSec.appendChild(createSmartRuleRow({ label: 'Mundur Awal', getRule: () => cfg.startInsetRule ?? 0, setRule: r => { cfg.startInsetRule = r; }, scope, extraVars: ['seamLen'] }));
    rulesSec.appendChild(createSmartRuleRow({ label: 'Mundur Akhir', getRule: () => cfg.endInsetRule ?? 0, setRule: r => { cfg.endInsetRule = r; }, scope, extraVars: ['seamLen'] }));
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
          <label for="${nId}" class="c-sec-title">Nama Alas</label>
          <input type="text" id="${nId}" class="c-input" value="${escHtml(node.name || 'ALAS BAWAH')}">
        </div>
        <div>
          <label for="${shId}" class="c-sec-title">Bentuk Alas</label>
          <select id="${shId}" class="c-select" aria-label="Bentuk alas tray">
            <option value="rect" ${curShape === 'rect' ? 'selected' : ''}>Persegi Panjang</option>
            <option value="trapezoid" ${curShape === 'trapezoid' ? 'selected' : ''}>Trapesium</option>
            <option value="polygon" ${curShape === 'polygon' ? 'selected' : ''}>Poligon Segi-N (Limas / Heksagon)</option>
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
        const ns = e.target.value;
        node.shape = ns;
        if (ns === 'trapezoid') {
          if (node.topWRule === undefined) node.topWRule = { mode: 'formula', expr: '0.75 * L', minExpr: '8', maxExpr: '' };
          if (node.topShiftRule === undefined) node.topShiftRule = { mode: 'fixed', value: 0 };
        } else if (ns === 'polygon') {
          if (!node.sides) node.sides = 6;
          if (!node.sizeMode) node.sizeMode = 'side';
          if (node.sideLenRule === undefined) node.sideLenRule = { mode: 'formula', expr: 'L', minExpr: '8', maxExpr: '' };
          if (node.radiusRule === undefined) node.radiusRule = { mode: 'formula', expr: '0.6 * L', minExpr: '8', maxExpr: '' };
          if (node.rotationRule === undefined) node.rotationRule = { mode: 'fixed', value: 0 };
        }
        ensureValidSelection();
        renderAllPanels();
      });

      if (curShape === 'polygon') {
        const sidesId = nextUid('bs-sides');
        const smId = nextUid('bs-sm');
        const polyGrid = document.createElement('div');
        polyGrid.style.display = 'grid';
        polyGrid.style.gridTemplateColumns = '90px minmax(0, 1fr)';
        polyGrid.style.gap = '4px';
        polyGrid.innerHTML = `
          <div>
            <label for="${sidesId}" class="c-sec-title">Jumlah Sisi</label>
            <input type="number" id="${sidesId}" class="c-input" min="3" max="12" step="1" value="${Math.max(3, Math.min(12, Math.round(Number(node.sides) || 6)))}">
          </div>
          <div>
            <label for="${smId}" class="c-sec-title">Mode Ukuran</label>
            <select id="${smId}" class="c-select">
              <option value="side" ${node.sizeMode !== 'radius' ? 'selected' : ''}>Panjang Sisi</option>
              <option value="radius" ${node.sizeMode === 'radius' ? 'selected' : ''}>Jari-jari Luar</option>
            </select>
          </div>
        `;
        polyGrid.querySelector(`#${sidesId}`).addEventListener('input', (e) => {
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
          card.appendChild(createSmartRuleRow({ label: 'Radius Alas', getRule: () => node.radiusRule ?? '0.6 * L', setRule: r => { node.radiusRule = r; }, scope }));
        } else {
          card.appendChild(createSmartRuleRow({ label: 'Panjang Sisi', getRule: () => node.sideLenRule ?? 'L', setRule: r => { node.sideLenRule = r; }, scope }));
        }
        card.appendChild(createSmartRuleRow({ label: 'Rotasi Alas', getRule: () => node.rotationRule ?? 0, setRule: r => { node.rotationRule = r; }, scope, unit: '°' }));
      } else {
        card.appendChild(createSmartRuleRow({ label: curShape === 'trapezoid' ? 'Lebar Bawah' : 'Lebar Alas', getRule: () => node.wRule ?? 'L', setRule: r => { node.wRule = r; }, scope }));
        if (curShape === 'trapezoid') {
          card.appendChild(createSmartRuleRow({ label: 'Lebar Atas', getRule: () => node.topWRule ?? '0.75 * L', setRule: r => { node.topWRule = r; }, scope }));
          card.appendChild(createSmartRuleRow({ label: 'Geser Atas', getRule: () => node.topShiftRule ?? 0, setRule: r => { node.topShiftRule = r; }, scope }));
        }
        card.appendChild(createSmartRuleRow({ label: 'Tinggi Alas', getRule: () => node.hRule ?? 'W', setRule: r => { node.hRule = r; }, scope }));
      }
      body.appendChild(card);

      const actCard = document.createElement('div');
      actCard.className = 'c-sec';
      const addChildBtn = document.createElement('button');
      addChildBtn.type = 'button';
      addChildBtn.className = 'st-icon-btn st-icon-btn--accent';
      addChildBtn.innerHTML = `${STUDIO_ICONS.plus}<span>Tambah Panel Dinding...</span>`;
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
          <label for="${nId}" class="c-sec-title">Nama Panel</label>
          <input type="text" id="${nId}" class="c-input" value="${escHtml(entry.name)}">
        </div>
      `;
      card.querySelector(`#${nId}`).addEventListener('input', (e) => {
        node.name = e.target.value;
        if (titleEl) titleEl.textContent = node.name;
        renderLeftDrawer();
        refreshOutputsOnly();
      });
      card.appendChild(createSmartRuleRow({ label: 'Tinggi Panel', getRule: () => node.depthRule ?? 'H', setRule: r => { node.depthRule = r; }, scope, extraVars: ['baseLen', 'edgeLen', 'parentEdgeLen'], onAfterChange: () => renderLeftDrawer() }));
      body.appendChild(card);

      const attachCard = document.createElement('div');
      attachCard.className = 'c-sec';
      const amId = nextUid('ch-am');
      const curAttachMode = node.attachMode || 'inset';
      attachCard.innerHTML = `
        <label for="${amId}" class="c-sec-title">Pangkal Penempelan</label>
        <select id="${amId}" class="c-select" aria-label="Mode pangkal panel">
          <option value="inset" ${curAttachMode !== 'width' ? 'selected' : ''}>Penuh / Inset Kiri-Kanan</option>
          <option value="width" ${curAttachMode === 'width' ? 'selected' : ''}>Lebar Pangkal Khusus</option>
        </select>
      `;
      attachCard.querySelector(`#${amId}`).addEventListener('change', (e) => {
        pushHistory();
        node.attachMode = e.target.value;
        if (node.attachMode === 'width' && node.attachWidthRule === undefined) {
          node.attachWidthRule = { mode: 'formula', expr: '0.6 * parentEdgeLen', minExpr: '4', maxExpr: '' };
          node.attachAlign = node.attachAlign || 'center';
        }
        renderRightInspector();
        refreshOutputsOnly();
      });
      if (curAttachMode === 'width') {
        attachCard.appendChild(createSmartRuleRow({ label: 'Lebar Pangkal', getRule: () => node.attachWidthRule ?? 'parentEdgeLen', setRule: r => { node.attachWidthRule = r; }, scope, extraVars: ['edgeLen', 'parentEdgeLen'] }));
        const alId = nextUid('ch-al');
        const alSel = document.createElement('select');
        alSel.id = alId;
        alSel.className = 'c-select';
        alSel.setAttribute('aria-label', 'Perataan pangkal');
        alSel.innerHTML = `
          <option value="center" ${(!node.attachAlign || node.attachAlign === 'center') ? 'selected' : ''}>Rata Tengah</option>
          <option value="start" ${node.attachAlign === 'start' ? 'selected' : ''}>Rata Awal (Kiri)</option>
          <option value="end" ${node.attachAlign === 'end' ? 'selected' : ''}>Rata Akhir (Kanan)</option>
        `;
        alSel.addEventListener('change', (e) => {
          pushHistory();
          node.attachAlign = e.target.value;
          refreshOutputsOnly();
        });
        attachCard.appendChild(alSel);
      } else {
        attachCard.appendChild(createSmartRuleRow({ label: 'Inset Awal', getRule: () => node.insetStartRule ?? 0, setRule: r => { node.insetStartRule = r; }, scope, extraVars: ['edgeLen', 'parentEdgeLen'] }));
        attachCard.appendChild(createSmartRuleRow({ label: 'Inset Akhir', getRule: () => node.insetEndRule ?? 0, setRule: r => { node.insetEndRule = r; }, scope, extraVars: ['edgeLen', 'parentEdgeLen'] }));
      }
      body.appendChild(attachCard);

      renderPanelShapeControls(body, node, scope);

      const actCard = document.createElement('div');
      actCard.className = 'c-sec';
      const addChildBtn = document.createElement('button');
      addChildBtn.type = 'button';
      addChildBtn.className = 'st-icon-btn st-icon-btn--accent';
      addChildBtn.innerHTML = `${STUDIO_ICONS.plus}<span>Tambah Panel Anak...</span>`;
      addChildBtn.addEventListener('click', () => openAddPanelPopover(document.getElementById('btn-left-add') || addChildBtn));

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'st-icon-btn st-icon-btn--outlined';
      delBtn.innerHTML = `${STUDIO_ICONS.trash}<span>Hapus Panel Ini</span>`;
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
        <label for="${nId}" class="c-sec-title">Nama Panel</label>
        <input type="text" id="${nId}" class="c-input" value="${escHtml(node.name)}">
      </div>
    `;
    card.querySelector(`#${nId}`).addEventListener('input', (e) => {
      node.name = e.target.value;
      if (titleEl) titleEl.textContent = node.name;
      renderLeftDrawer();
      refreshOutputsOnly();
    });
    card.appendChild(createSmartRuleRow({ label: 'Lebar Dasar', getRule: () => node.wRule, setRule: r => { node.wRule = r; }, scope, onAfterChange: () => renderLeftDrawer() }));

    const hToggle = document.createElement('label');
    hToggle.className = 'c-check-row';
    hToggle.htmlFor = chkHId;
    hToggle.innerHTML = `<input type="checkbox" class="st-check" id="${chkHId}" ${hasCustomH ? 'checked' : ''}><span>Tinggi Khusus Panel Ini</span>`;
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
      card.appendChild(createSmartRuleRow({ label: 'Tinggi Panel', getRule: () => node.hRule ?? 'H', setRule: r => { node.hRule = r; }, scope }));
    }
    card.appendChild(createSmartRuleRow({ label: 'Top Inset', getRule: () => node.topInsetRule ?? 0, setRule: r => { node.topInsetRule = r; }, scope }));
    card.appendChild(createSmartRuleRow({ label: 'Bottom Inset', getRule: () => node.bottomInsetRule ?? 0, setRule: r => { node.bottomInsetRule = r; }, scope }));
    body.appendChild(card);

    renderPanelShapeControls(body, node, scope);

    const actCard = document.createElement('div');
    actCard.className = 'c-sec';
    const addChildBtn = document.createElement('button');
    addChildBtn.type = 'button';
    addChildBtn.className = 'st-icon-btn st-icon-btn--accent';
    addChildBtn.innerHTML = `${STUDIO_ICONS.plus}<span>Tambah Panel Anak / Strip...</span>`;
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
    if (titleEl) titleEl.textContent = item.name || 'Elemen Dalam';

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
        <select id="${lyId}" class="c-select" aria-label="Jenis garis">
          <option value="cut" ${item.layer !== 'fold' ? 'selected' : ''}>Potong (Biru)</option>
          <option value="fold" ${item.layer === 'fold' ? 'selected' : ''}>Lipat (Merah)</option>
        </select>
      </div>
      <select id="${shId}" class="c-select" aria-label="Bentuk elemen">
        <option value="line" ${item.shape === 'line' ? 'selected' : ''}>Garis Lurus / Miring</option>
        <option value="rect" ${item.shape === 'rect' ? 'selected' : ''}>Kotak / Jendela</option>
        <option value="circle" ${item.shape === 'circle' ? 'selected' : ''}>Lingkaran</option>
        <option value="stadium" ${item.shape === 'stadium' ? 'selected' : ''}>Kapsul / Handle</option>
      </select>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;">
        <select id="${axId}" class="c-select" aria-label="Patokan X">
          <option value="left" ${item.anchorX === 'left' ? 'selected' : ''}>X: Kiri</option>
          <option value="center" ${(!item.anchorX || item.anchorX === 'center') ? 'selected' : ''}>X: Tengah</option>
          <option value="right" ${item.anchorX === 'right' ? 'selected' : ''}>X: Kanan</option>
        </select>
        <select id="${ayId}" class="c-select" aria-label="Patokan Y">
          <option value="top" ${item.anchorY === 'top' ? 'selected' : ''}>Y: Atas</option>
          <option value="center" ${(!item.anchorY || item.anchorY === 'center') ? 'selected' : ''}>Y: Tengah</option>
          <option value="bottom" ${item.anchorY === 'bottom' ? 'selected' : ''}>Y: Bawah</option>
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
    cfg.querySelector(`#${shId}`).addEventListener('change', (e) => { pushHistory(); item.shape = e.target.value; renderRightInspector(); refreshOutputsOnly(); });
    cfg.querySelector(`#${axId}`).addEventListener('change', (e) => { item.anchorX = e.target.value; refreshOutputsOnly(); });
    cfg.querySelector(`#${ayId}`).addEventListener('change', (e) => { item.anchorY = e.target.value; refreshOutputsOnly(); });
    body.appendChild(cfg);

    const dimSec = document.createElement('div');
    dimSec.className = 'c-sec';
    dimSec.appendChild(createSmartRuleRow({ label: 'Geser X', getRule: () => item.offsetXRule ?? 0, setRule: r => { item.offsetXRule = r; }, scope, extraVars: ['panelW', 'panelH'] }));
    dimSec.appendChild(createSmartRuleRow({ label: 'Geser Y', getRule: () => item.offsetYRule ?? 0, setRule: r => { item.offsetYRule = r; }, scope, extraVars: ['panelW', 'panelH'] }));

    if (item.shape === 'line') {
      const lmId = nextUid('c-lm');
      const lmSel = document.createElement('select');
      lmSel.id = lmId;
      lmSel.className = 'c-select';
      lmSel.innerHTML = `
        <option value="angle" ${item.lineMode !== 'delta' ? 'selected' : ''}>Panjang + Sudut (°)</option>
        <option value="delta" ${item.lineMode === 'delta' ? 'selected' : ''}>Geser (ΔX, ΔY)</option>
      `;
      lmSel.addEventListener('change', (e) => { pushHistory(); item.lineMode = e.target.value; renderRightInspector(); refreshOutputsOnly(); });
      dimSec.appendChild(lmSel);

      if (item.lineMode === 'delta') {
        dimSec.appendChild(createSmartRuleRow({ label: 'ΔX', getRule: () => item.dxRule ?? 25, setRule: r => { item.dxRule = r; }, scope, extraVars: ['panelW', 'panelH'] }));
        dimSec.appendChild(createSmartRuleRow({ label: 'ΔY', getRule: () => item.dyRule ?? 0, setRule: r => { item.dyRule = r; }, scope, extraVars: ['panelW', 'panelH'] }));
      } else {
        dimSec.appendChild(createSmartRuleRow({ label: 'Panjang', getRule: () => item.lengthRule ?? 30, setRule: r => { item.lengthRule = r; }, scope, extraVars: ['panelW', 'panelH'] }));
        dimSec.appendChild(createSmartRuleRow({ label: 'Sudut', getRule: () => item.angleRule ?? 0, setRule: r => { item.angleRule = r; }, scope, extraVars: ['panelW', 'panelH'], unit: '°' }));
      }
      dimSec.appendChild(createSmartRuleRow({ label: 'Lengkungan', getRule: () => item.bulgeRule ?? 0, setRule: r => { item.bulgeRule = r; }, scope, extraVars: ['panelW', 'panelH'] }));
    } else if (item.shape === 'circle') {
      dimSec.appendChild(createSmartRuleRow({ label: 'Diameter', getRule: () => item.diameterRule ?? 16, setRule: r => { item.diameterRule = r; }, scope }));
    } else {
      dimSec.appendChild(createSmartRuleRow({ label: 'Lebar', getRule: () => item.wRule ?? 40, setRule: r => { item.wRule = r; }, scope, extraVars: ['panelW', 'panelH'] }));
      dimSec.appendChild(createSmartRuleRow({ label: 'Tinggi', getRule: () => item.hRule ?? 25, setRule: r => { item.hRule = r; }, scope, extraVars: ['panelW', 'panelH'] }));
      if (item.shape === 'rect') {
        dimSec.appendChild(createSmartRuleRow({ label: 'Radius r', getRule: () => item.radiusRule ?? 3, setRule: r => { item.radiusRule = r; }, scope }));
      }
    }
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
  const att = targetEdge.ownerEdges[targetEdge.edgeKey];

  if (titleEl) titleEl.textContent = `${targetEdge.panelName} · ${getSideLabel(targetEdge.edgeKey)}`;
  if (copyBtn) {
    copyBtn.hidden = false;
    copyBtn.onclick = () => openCopyEdgeModal(targetEdge);
  }
  if (edgeTabs) edgeTabs.hidden = false;

  // Mode Selector always visible at top of Edge Inspector
  const modeCard = document.createElement('div');
  modeCard.className = 'c-sec';
  const modeId = nextUid('ed-mode');
  modeCard.innerHTML = `
    <select id="${modeId}" class="c-select" aria-label="Mode bentuk sisi">
      <option value="none" ${(!att.type || att.type === 'none') ? 'selected' : ''}>Potong Lurus (Tanpa Flap)</option>
      <option value="custom" ${att.type === 'custom' ? 'selected' : ''}>Buat Garis Sendiri (Custom)</option>
      <option value="arch_flap" ${att.type === 'arch_flap' ? 'selected' : ''}>Preset: Busur Lengkung (Box Kebab)</option>
      <option value="tuck_end" ${att.type === 'tuck_end' ? 'selected' : ''}>Preset: Tuck Lid + Lidah</option>
      <option value="dust_stepped" ${att.type === 'dust_stepped' ? 'selected' : ''}>Preset: Dust Flap Stepped</option>
      <option value="dust_tapered" ${att.type === 'dust_tapered' ? 'selected' : ''}>Preset: Dust Flap Miring</option>
      <option value="glue" ${att.type === 'glue' ? 'selected' : ''}>Preset: Glue Flap (Lem)</option>
      <option value="rect_flap" ${att.type === 'rect_flap' ? 'selected' : ''}>Preset: Flap Persegi</option>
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
    targetEdge.ownerEdges[targetEdge.edgeKey] = nextAtt;
    renderLeftDrawer();
    renderRightInspector();
    refreshOutputsOnly();
  });
  body.appendChild(modeCard);

  if (!att.type || att.type === 'none') {
    const empty = document.createElement('p');
    empty.className = 'c-hint';
    empty.textContent = 'Sisi berupa garis potong lurus. Pilih mode di atas untuk menambah flap atau gambar garis custom.';
    body.appendChild(empty);
    return;
  }

  // SUB-TAB: GARIS LIPAT
  if (inspectorEdgeTab === 'fold') {
    renderEdgeFoldSubTab(body, att, scope);
    return;
  }

  // SUB-TAB: GARIS POTONG (LUAR)
  if (att.type === 'arch_flap') {
    const sec = document.createElement('div');
    sec.className = 'c-sec';
    sec.appendChild(createSmartRuleRow({ label: 'Tinggi Busur', getRule: () => att.heightRule ?? '0.5 * H', setRule: r => { att.heightRule = r; }, scope, extraVars: ['edgeLen'] }));
    sec.appendChild(createSmartRuleRow({ label: 'Mundur Pangkal', getRule: () => att.insetRule ?? 0, setRule: r => { att.insetRule = r; }, scope, extraVars: ['edgeLen'] }));
    body.appendChild(sec);
    return;
  }

  if (att.type === 'glue' || att.type === 'rect_flap') {
    const isGlue = att.type === 'glue';
    const sec = document.createElement('div');
    sec.className = 'c-sec';
    sec.appendChild(
      createSmartRuleRow({
        label: isGlue ? 'Lebar Lem' : 'Tinggi Flap',
        getRule: () => (isGlue ? (att.widthRule ?? 15) : (att.heightRule ?? 25)),
        setRule: r => { if (isGlue) att.widthRule = r; else att.heightRule = r; },
        scope,
        extraVars: ['edgeLen']
      })
    );
    sec.appendChild(
      createSmartRuleRow({
        label: 'Sudut Miring',
        getRule: () => (isGlue ? (att.angleRule ?? 15) : (att.taperAngleRule ?? 0)),
        setRule: r => { if (isGlue) att.angleRule = r; else att.taperAngleRule = r; },
        scope,
        unit: '°'
      })
    );
    sec.appendChild(createSmartRuleRow({ label: 'Radius r', getRule: () => att.cornerRadiusRule ?? 0, setRule: r => { att.cornerRadiusRule = r; }, scope }));
    body.appendChild(sec);
    return;
  }

  if (att.type === 'tuck_end') {
    const sec = document.createElement('div');
    sec.className = 'c-sec';
    sec.appendChild(createSmartRuleRow({ label: 'Tutup (Lid)', getRule: () => att.lidDepthRule ?? 'W - 0.75', setRule: r => { att.lidDepthRule = r; }, scope, extraVars: ['edgeLen'] }));
    sec.appendChild(createSmartRuleRow({ label: 'Lidah (T)', getRule: () => att.tongueDepthRule ?? 16, setRule: r => { att.tongueDepthRule = r; }, scope, extraVars: ['edgeLen'] }));
    sec.appendChild(createSmartRuleRow({ label: 'Radius Lidah', getRule: () => att.tongueRadiusRule ?? 8, setRule: r => { att.tongueRadiusRule = r; }, scope }));
    sec.appendChild(createSmartRuleRow({ label: 'Clearance', getRule: () => att.boardClearanceRule ?? 'board', setRule: r => { att.boardClearanceRule = r; }, scope }));

    const chkS = nextUid('tk-slit');
    const chkN = nextUid('tk-ntc');
    const optDiv = document.createElement('div');
    optDiv.style.display = 'flex';
    optDiv.style.flexDirection = 'column';
    optDiv.style.gap = '4px';
    optDiv.innerHTML = `
      <label class="c-check-row" for="${chkS}"><input type="checkbox" class="st-check" id="${chkS}" ${att.hasLockSlits ? 'checked' : ''}><span>Sobekan Lock Slit</span></label>
      <label class="c-check-row" for="${chkN}"><input type="checkbox" class="st-check" id="${chkN}" ${att.hasThumbNotch ? 'checked' : ''}><span>Cekungan Thumb Notch</span></label>
    `;
    optDiv.querySelector(`#${chkS}`).addEventListener('change', (e) => { pushHistory(); att.hasLockSlits = e.target.checked; renderRightInspector(); refreshOutputsOnly(); });
    optDiv.querySelector(`#${chkN}`).addEventListener('change', (e) => { pushHistory(); att.hasThumbNotch = e.target.checked; renderRightInspector(); refreshOutputsOnly(); });
    sec.appendChild(optDiv);

    if (att.hasLockSlits) {
      sec.appendChild(createSmartRuleRow({ label: 'Panjang Slit', getRule: () => att.slitLenRule ?? 8, setRule: r => { att.slitLenRule = r; }, scope }));
    }
    if (att.hasThumbNotch) {
      sec.appendChild(createSmartRuleRow({ label: 'Radius Notch', getRule: () => att.notchRadiusRule ?? 8, setRule: r => { att.notchRadiusRule = r; }, scope }));
    }
    body.appendChild(sec);
    return;
  }

  if (att.type === 'dust_stepped' || att.type === 'dust_tapered') {
    const sec = document.createElement('div');
    sec.className = 'c-sec';
    const oId = nextUid('d-ori');
    sec.innerHTML = `
      <select id="${oId}" class="c-select" aria-label="Arah hadap kuping">
        <option value="left_inner" ${att.orientation === 'left_inner' ? 'selected' : ''}>Hadap Kiri</option>
        <option value="right_inner" ${att.orientation === 'right_inner' ? 'selected' : ''}>Hadap Kanan</option>
        <option value="symmetric" ${att.orientation === 'symmetric' ? 'selected' : ''}>Simetris</option>
      </select>
    `;
    sec.querySelector(`#${oId}`).addEventListener('change', (e) => { pushHistory(); att.orientation = e.target.value; refreshOutputsOnly(); });
    sec.appendChild(createSmartRuleRow({ label: 'Tinggi Kuping', getRule: () => att.heightRule ?? '0.5 * W', setRule: r => { att.heightRule = r; }, scope, extraVars: ['edgeLen'] }));
    sec.appendChild(createSmartRuleRow({ label: 'Radius r', getRule: () => att.cornerRadiusRule ?? 5, setRule: r => { att.cornerRadiusRule = r; }, scope }));
    if (att.type === 'dust_stepped') {
      sec.appendChild(createSmartRuleRow({ label: 'Pundak Step', getRule: () => att.stepRule ?? 6, setRule: r => { att.stepRule = r; }, scope }));
      sec.appendChild(createSmartRuleRow({ label: 'Sudut Luar', getRule: () => att.slopeAngleRule ?? 77, setRule: r => { att.slopeAngleRule = r; }, scope, unit: '°' }));
    } else {
      sec.appendChild(createSmartRuleRow({ label: 'Sudut Miring', getRule: () => att.angleRule ?? 13, setRule: r => { att.angleRule = r; }, scope, unit: '°' }));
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
  mirBtn.title = 'Mirror Simetris Kiri & Kanan';
  mirBtn.innerHTML = `${STUDIO_ICONS.mirror}<span>Mirror</span>`;
  mirBtn.addEventListener('click', () => {
    pushHistory();
    att.mirror = !att.mirror;
    renderRightInspector();
    refreshOutputsOnly();
  });

  const addSegBtn = document.createElement('button');
  addSegBtn.type = 'button';
  addSegBtn.className = 'st-icon-btn st-icon-btn--accent';
  addSegBtn.innerHTML = `${STUDIO_ICONS.plus}<span>Langkah</span>`;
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
  barSec.appendChild(createSmartRuleRow({ label: 'Start Inset', getRule: () => att.startInset ?? 0, setRule: r => { att.startInset = r; }, scope, extraVars: ['edgeLen'] }));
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
    sumBtn.textContent = describeCustomStepSummary(seg, sIdx, scope);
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
    upB.title = 'Naik';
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
    dnB.title = 'Turun';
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
    delB.setAttribute('aria-label', `Hapus langkah #${sIdx + 1}`);
    delB.title = 'Hapus langkah';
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
      kSel.setAttribute('aria-label', 'Cara menentukan arah garis');
      kSel.innerHTML = `
        <option value="dir" ${(!seg.kind || seg.kind === 'dir') ? 'selected' : ''}>Arah Lurus (&uarr; &rarr; &darr; &larr;)</option>
        <option value="angle" ${seg.kind === 'angle' ? 'selected' : ''}>Garis Miring (Sudut &deg;)</option>
        <option value="delta" ${seg.kind === 'delta' ? 'selected' : ''}>Geser (&Delta;s, &Delta;d)</option>
        <option value="anchor" ${seg.kind === 'anchor' ? 'selected' : ''}>Titik Patokan Sisi</option>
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
          { key: 'out', title: 'Keluar Panel', icon: STUDIO_ICONS.dirOut },
          { key: 'forward', title: 'Maju / Kanan', icon: STUDIO_ICONS.dirFwd },
          { key: 'in', title: 'Masuk Panel', icon: STUDIO_ICONS.dirIn },
          { key: 'back', title: 'Mundur / Kiri', icon: STUDIO_ICONS.dirBack }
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
        sBody.appendChild(createSmartRuleRow({ label: 'Panjang', getRule: () => seg.length ?? 20, setRule: r => { seg.length = r; }, scope, extraVars: ['edgeLen'], onAfterChange: () => { sumBtn.textContent = describeCustomStepSummary(seg, sIdx, scope); } }));
      } else if (kind === 'angle') {
        const g2 = document.createElement('div');
        g2.style.display = 'grid';
        g2.style.gridTemplateColumns = '1fr 1fr';
        g2.style.gap = '4px';
        g2.innerHTML = `
          <select class="c-select" aria-label="Arah tegak">
            <option value="out" ${seg.dirOut !== 'in' ? 'selected' : ''}>Keluar</option>
            <option value="in" ${seg.dirOut === 'in' ? 'selected' : ''}>Masuk</option>
          </select>
          <select class="c-select" aria-label="Arah samping">
            <option value="forward" ${seg.dirAlong !== 'back' ? 'selected' : ''}>Kanan</option>
            <option value="back" ${seg.dirAlong === 'back' ? 'selected' : ''}>Kiri</option>
          </select>
        `;
        const [selOut, selAl] = g2.querySelectorAll('select');
        selOut.addEventListener('change', (e) => { pushHistory(); seg.dirOut = e.target.value; refreshOutputsOnly(); });
        selAl.addEventListener('change', (e) => { pushHistory(); seg.dirAlong = e.target.value; refreshOutputsOnly(); });
        sBody.appendChild(g2);

        const refSel = document.createElement('select');
        refSel.className = 'c-select';
        refSel.setAttribute('aria-label', 'Patokan sudut');
        refSel.innerHTML = `
          <option value="normal" ${seg.angleRef !== 'crease' ? 'selected' : ''}>Ukur dari Tegak (15° lem)</option>
          <option value="crease" ${seg.angleRef === 'crease' ? 'selected' : ''}>Ukur dari Lipat (77° kuping)</option>
        `;
        refSel.addEventListener('change', (e) => { pushHistory(); seg.angleRef = e.target.value; refreshOutputsOnly(); });
        sBody.appendChild(refSel);

        sBody.appendChild(createSmartRuleRow({ label: 'Sudut', getRule: () => seg.angle ?? 15, setRule: r => { seg.angle = r; }, scope, unit: '°' }));
        sBody.appendChild(createSmartRuleRow({ label: 'Tinggi Jarak', getRule: () => seg.span ?? seg.length ?? 20, setRule: r => { seg.span = r; }, scope, extraVars: ['edgeLen'] }));
      } else if (kind === 'delta') {
        sBody.appendChild(createSmartRuleRow({ label: 'Geser Δs', getRule: () => seg.ds ?? 10, setRule: r => { seg.ds = r; }, scope, extraVars: ['edgeLen'] }));
        sBody.appendChild(createSmartRuleRow({ label: 'Keluar Δd', getRule: () => seg.dd ?? 15, setRule: r => { seg.dd = r; }, scope, extraVars: ['edgeLen'] }));
      } else if (kind === 'anchor') {
        const aSel = document.createElement('select');
        aSel.className = 'c-select';
        aSel.setAttribute('aria-label', 'Titik patokan');
        aSel.innerHTML = `
          <option value="start" ${seg.anchorRef === 'start' ? 'selected' : ''}>Awal (0%)</option>
          <option value="center" ${seg.anchorRef === 'center' ? 'selected' : ''}>Tengah (50%)</option>
          <option value="end" ${(!seg.anchorRef || seg.anchorRef === 'end') ? 'selected' : ''}>Akhir (100%)</option>
        `;
        aSel.addEventListener('change', (e) => { pushHistory(); seg.anchorRef = e.target.value; refreshOutputsOnly(); });
        sBody.appendChild(aSel);
        sBody.appendChild(createSmartRuleRow({ label: 'Geser ±s', getRule: () => seg.offsetS ?? 0, setRule: r => { seg.offsetS = r; }, scope, extraVars: ['edgeLen'] }));
        sBody.appendChild(createSmartRuleRow({ label: 'Tinggi d', getRule: () => seg.targetD ?? 0, setRule: r => { seg.targetD = r; }, scope, extraVars: ['edgeLen'] }));
      }

      sBody.appendChild(createSmartRuleRow({ label: 'Radius r', getRule: () => seg.radius ?? 0, setRule: r => { seg.radius = r; }, scope }));
      item.appendChild(sBody);
    }

    body.appendChild(item);
  });
}

// ---------- Floating Bottom Compact L · W · H · t · Bleed Pill ----------
function renderFloatingDimensionsPill() {
  const bar = document.getElementById('live-sliders-bar');
  if (!bar) return;
  bar.innerHTML = '';

  const fields = [
    ...getEditableParamDefs(blueprint).map(p => ({
      key: p.key,
      label: p.key,
      step: Number.isFinite(Number(p.step)) && Number(p.step) > 0 ? Number(p.step) : 1,
      min: Number.isFinite(Number(p.min)) ? Number(p.min) : 0,
      max: Number.isFinite(Number(p.max)) ? Number(p.max) : 2000,
      narrow: !['L', 'W', 'H'].includes(p.key)
    })),
    { key: 'board', label: 't', step: 0.1, min: 0, max: 10, narrow: true },
    { key: 'bleed', label: 'Bleed', step: 0.5, min: 0, max: 20, narrow: true }
  ];

  fields.forEach(f => {
    const wrap = document.createElement('div');
    wrap.className = 'dim-pill-field';
    const id = `pill-dim-${f.key}`;
    const val = Number(liveValues[f.key] ?? 0);
    wrap.innerHTML = `
      <label for="${id}">${escHtml(f.label)}</label>
      <input type="number" id="${id}" class="dim-pill-input ${f.narrow ? 'dim-pill-input--narrow' : ''}" step="${f.step}" min="${f.min}" max="${f.max}" value="${val}">
    `;
    const inp = wrap.querySelector('input');
    inp.addEventListener('input', () => {
      const parsed = Number(inp.value);
      if (Number.isFinite(parsed) && parsed >= f.min && parsed <= f.max) {
        liveValues[f.key] = parsed;
        if (f.key === 'board') blueprint.boardDefault = parsed;
        refreshOutputsOnly();
      }
    });
    inp.addEventListener('wheel', e => {
      e.preventDefault();
      e.stopPropagation();
      const cur = Number.isFinite(Number(inp.value)) ? Number(inp.value) : Number(liveValues[f.key] ?? 0);
      const dir = e.deltaY < 0 ? 1 : -1;
      const next = Math.min(f.max, Math.max(f.min, Number((cur + dir * f.step).toFixed(2))));
      inp.value = next;
      liveValues[f.key] = next;
      if (f.key === 'board') blueprint.boardDefault = next;
      refreshOutputsOnly();
    }, { passive: false });
    bar.appendChild(wrap);
  });
}

// ---------- Output Refresh ----------
function refreshOutputsOnly() {
  const chip = document.getElementById('hdr-box-chip');
  if (chip) chip.textContent = blueprint.code || blueprint.id || 'STUDIO';

  const geom = evaluateBlueprint(blueprint, liveValues, { includeHitMap: true });
  renderMainCanvas(geom);

  const report = validateBlueprintGeometry(blueprint);
  const pill = document.getElementById('health-pill');
  const healthTxt = document.getElementById('health-text');
  if (pill && healthTxt) {
    const passCount = report.results.filter(r => r.ok).length;
    pill.dataset.health = report.ok ? 'ok' : 'error';
    healthTxt.textContent = `${passCount}/${report.results.length}`;
  }

  renderStressMatrix(report);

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
      gBanner.textContent = `GUARDRAIL: ${cLive.errors.map(e => e.message).join(' · ')}`;
    } else if (cLive.warnings.length > 0) {
      gBanner.hidden = false;
      gBanner.dataset.level = 'warn';
      gBanner.textContent = `PERINGATAN: ${cLive.warnings.map(w => w.message).join(' · ')}`;
    } else {
      gBanner.hidden = true;
      gBanner.textContent = '';
    }
  }

  const codeEl = document.getElementById('code-preview-el');
  if (codeEl) {
    codeEl.textContent = generateStudioDescriptorCode(blueprint);
  }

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
    desc.textContent = `Salin bentuk "${sourceEdge.panelName} · Sisi ${getSideLabel(sourceEdge.edgeKey)}" ke:`;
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
      <span>${escHtml(e.panelName)} &middot; ${escHtml(getSideLabel(e.edgeKey))} (${escHtml(EDGE_TYPE_SHORT[e.edgeObj?.type || 'none'])})</span>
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
  showToast(`Berhasil mengunduh "${safeId}.js"`);
}

function saveToCatalog() {
  const safeId = editBoxId || slugifyId(blueprint.id || blueprint.label || 'custom_carton');
  blueprint.id = safeId;
  const label = (blueprint.label || '').trim() || safeId;
  blueprint.label = label;

  const report = validateBlueprintGeometry(blueprint);
  if (!report.ok) {
    showToast('Masih ada rumus yang belum valid. Cek tab 6 Uji.');
    return;
  }

  const recordPayload = {
    id: safeId,
    label,
    labelId: (blueprint.labelId || '').trim() || '',
    code: (blueprint.code || '').trim() || undefined,
    role: (blueprint.role || '').trim() || 'STUDIO / CARTON',
    roleId: (blueprint.roleId || '').trim() || '',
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
      showToast(`Tersimpan ke Katalog Lokal MAHAFOLD ("${label}").`);
    } else {
      showToast('Gagal menyimpan ke localStorage browser.');
    }
  } finally {
    if (btnSave) btnSave.removeAttribute('aria-disabled');
  }
}

// ---------- Interactive Pan & Wheel Zoom ----------
function initCanvasPanZoom() {
  const vp = document.getElementById('studio-viewport');
  if (!vp) return;

  let dragging = false;
  let startX = 0;
  let startY = 0;
  let origPanX = 0;
  let origPanY = 0;

  vp.addEventListener('wheel', (e) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.1 : 0.9;
    const next = Math.max(0.25, Math.min(4.0, viewOpts.zoom * factor));
    viewOpts.zoom = Math.round(next * 100) / 100;
    applyCanvasTransform();
  }, { passive: false });

  vp.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.button !== 1) return;
    if (e.target.closest('.edge-hit-line, .fold-hit-line')) return;
    dragging = true;
    startX = e.clientX;
    startY = e.clientY;
    origPanX = viewOpts.panX;
    origPanY = viewOpts.panY;
    vp.classList.add('is-panning');
    vp.setPointerCapture?.(e.pointerId);
  });

  vp.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    viewOpts.panX = origPanX + (e.clientX - startX);
    viewOpts.panY = origPanY + (e.clientY - startY);
    applyCanvasTransform();
  });

  const endPan = () => {
    dragging = false;
    vp.classList.remove('is-panning');
  };
  vp.addEventListener('pointerup', endPan);
  vp.addEventListener('pointercancel', endPan);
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

  // Left Vertical Icon Rail
  document.querySelectorAll('#left-icon-rail .st-rail-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      setLeftSection(btn.dataset.section || 'structure', true);
    });
  });

  document.getElementById('btn-collapse-left')?.addEventListener('click', () => {
    isLeftCollapsed = true;
    document.querySelectorAll('#left-icon-rail .st-rail-btn').forEach(b => b.setAttribute('aria-pressed', 'false'));
    syncWorkspaceCollapseClasses();
  });

  document.getElementById('btn-collapse-right')?.addEventListener('click', () => {
    isRightCollapsed = true;
    syncWorkspaceCollapseClasses();
  });
  document.getElementById('btn-expand-right')?.addEventListener('click', () => {
    isRightCollapsed = false;
    syncWorkspaceCollapseClasses();
  });

  bindLangSwitchers(document);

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
      syncLiveDefaultsFromBlueprint();
      ensureValidSelection();
      renderAllPanels();
      fitCanvasToViewport();
      showToast(`Mode Edit: "${blueprint.label}"`);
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
      showToast(`Template Studio dimuat: "${builtin.label}"`);
      return true;
    }
    return false;
  };

  syncLiveDefaultsFromBlueprint();
  if (requestedEditId) tryLoadEditRecord(requestedEditId);
  renderAllPanels();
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
    showToast('Undo');
  };
  const doRedo = () => {
    if (redoStack.length === 0) return;
    undoStack.push(cloneDeep(blueprint));
    blueprint = redoStack.pop();
    renderAllPanels();
    showToast('Redo');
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
    if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) doRedo();
      else doUndo();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
      e.preventDefault();
      doRedo();
    }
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
      showToast(`Template "${blueprint.label}" dimuat.`);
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
      label: `Uji #${list.length + 1}`,
      values: vals
    });
    const grid = document.getElementById('stress-grid-container');
    if (grid) grid.dataset.cardSignature = '';
    refreshOutputsOnly();
    showToast('Kartu ukuran uji baru ditambahkan.');
  });
  document.getElementById('btn-reset-stress-cases')?.addEventListener('click', () => {
    pushHistory();
    delete blueprint.stressCases;
    const grid = document.getElementById('stress-grid-container');
    if (grid) grid.dataset.cardSignature = '';
    refreshOutputsOnly();
    showToast('Ukuran 6 Uji direset ke standar.');
  });

  // Reference SVG Overlay
  const refInp = document.getElementById('inp-ref-svg');
  const clearRefBtn = document.getElementById('btn-clear-ref');
  document.getElementById('btn-ref-svg')?.addEventListener('click', () => refInp?.click());
  refInp?.addEventListener('change', async () => {
    const file = refInp.files?.[0];
    if (!file) return;
    refOverlaySvgMarkup = await file.text();
    if (clearRefBtn) clearRefBtn.hidden = false;
    refreshOutputsOnly();
    showToast(`Overlay "${file.name}" dimuat.`);
  });
  clearRefBtn?.addEventListener('click', () => {
    refOverlaySvgMarkup = '';
    if (refInp) refInp.value = '';
    clearRefBtn.hidden = true;
    refreshOutputsOnly();
  });

  // Actions
  document.getElementById('btn-download-js')?.addEventListener('click', downloadJsDescriptor);
  document.getElementById('btn-download-code-tab')?.addEventListener('click', downloadJsDescriptor);
  document.getElementById('btn-save-catalog')?.addEventListener('click', () => {
    if (document.getElementById('btn-save-catalog')?.getAttribute('aria-disabled') === 'true') return;
    saveToCatalog();
  });

  document.getElementById('btn-copy-code')?.addEventListener('click', async () => {
    const code = generateStudioDescriptorCode(blueprint);
    try {
      await navigator.clipboard.writeText(code);
      showToast('Kode .js disalin ke clipboard');
    } catch {
      showToast('Silakan salin kode secara manual.');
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
    const res = extractBlueprintFromCode(importTxt?.value || '');
    if (!res.ok) {
      if (importErr) importErr.textContent = res.error;
      return;
    }
    pushHistory();
    editBoxId = null;
    blueprint = res.blueprint;
    syncLiveDefaultsFromBlueprint();
    ensureValidSelection();
    renderAllPanels();
    fitCanvasToViewport();
    animateStudioPlot();
    importDlg?.close();
    showToast(`Membuka "${blueprint.label}"`);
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
    if (checks.length > 0) {
      pushHistory();
      checks.forEach(chk => {
        const dest = all.find(e => e.panelId === chk.dataset.panel && e.edgeKey === chk.dataset.edge);
        if (dest) dest.ownerEdges[dest.edgeKey] = cloneDeep(srcEdge.edgeObj);
      });
      renderLeftDrawer();
      refreshOutputsOnly();
      showToast(`Disalin ke ${checks.length} sisi`);
    }
    copyDlg?.close();
  });
}

initStudio();
